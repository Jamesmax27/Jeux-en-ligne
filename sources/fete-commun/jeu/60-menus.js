/*
 * 60-menus : écran titre, carrière (20 niveaux), fiche d'un niveau et leçon animée, partie libre,
 * partie en ligne (rapide, ou privée par code de salon), options, pause, bilan (étoiles, robots dévoilés,
 * suivi du site).
 *
 * Code de salon : la Rencontre du serveur range les joueurs d'un salon par code ET par mode. Le mode d'un
 * salon privé est donc écrit dans la première lettre de son code (rang dans l'alphabet du moteur, modulo le
 * nombre de modes) : celui qui rejoint avec le code arrive dans le bon mode sans rien choisir.
 * Partie rapide et partie privée : le mode choisi sur l'écran « Jouer en ligne » (P.prive.mode, gardé dans la sauvegarde).
 * Le premier mode de la simulation (O.MODES[0], 1 contre 1) est celui du moteur par défaut : caché dans les
 * trois premiers jeux, proposé dans les suivants (dans O.MODES_MENU).
 * Jeu avec pseudos (F.regles.pseudos) : la recherche les demande (noms: 1), le salon montre les joueurs réunis,
 * le bilan dévoile les robots sous leur prénom (jeu/52-noms.js).
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, $ = F.$, montrer = F.montrer, creer = F.creer, vider = F.vider, P = F.P;
  var TR = F.TR, SIM = F.SIM, JEL_SAVE = window.JEL_SAVE, JEU = F.JEU;
  var NIVEAUX = O.NIVEAUX, MODES = F.MODES, NIV = F.NIV;
  var partie = null;
  var ctx = { genre: '', niv: 0, salon: null, graine: 0 };
  var recherche = { salon: null, creer: false, retour: false, hote: false, mode: MODES[0], auto: 0, minuterie: 0, n: 1 };
  var DEPART_AUTO_MS = 30000;
  var saisie = '';
  var leconN = 1, leconAnim = null;
  var libMode = 'libre';                    // 'libre' : partie sur l'appareil ; 'salon' : réglages du salon privé
  var finMinuterie = 0;

  function clic(id, f) { $(id).addEventListener('click', function () { F.demarrerSon(); F.jouerSon('clic'); f(); }); }
  function ouvrirCarriere() {
    if (F.carriere) return;
    F.charger(JEL_SAVE.existe(JEU) ? JEL_SAVE.load(JEU) : { fe: { op: P.op } });
    F.carriere = true;
  }
  function places(mode) { return SIM.modes[mode].equipes.length; }

  // --- Code de salon et mode -------------------------------------------------------------------------
  var ALPHABET = TR.ALPHABET_SALON;
  function modeDuCode(code) { var i = ALPHABET.indexOf(String(code || '').charAt(0)); return MODES[(i < 0 ? 0 : i) % MODES.length]; }
  function codePourMode(mode) {
    for (var i = 0; i < 400; i++) { var c = TR.codeSalon(); if (modeDuCode(c) === mode) return c; }
    return TR.codeSalon();
  }

  // --- Lancer une partie ----------------------------------------------------------------------------
  function configLibre(r, graine) { return TR.configMode(SIM, { mode: r.mode, niveau: r.niveau }, 1, graine); }
  // Carrière : le joueur est le camp 0, les autres sont des robots (leur force vient du niveau).
  function lancerNiveau(n) {
    var L = NIVEAUX[n - 1], ctl = [];
    for (var c = 0; c < L.n; c++) ctl.push(c === 0 ? 0 : 1);
    var graine = F.graineNeuve();
    ctx = { genre: 'carriere', niv: n, salon: null, graine: graine };
    partie.local({ graine: graine, config: { niv: n, camps: L.n, ctl: ctl }, camp: 0 });
  }
  function lancerLibre() {
    var graine = F.graineNeuve();
    ctx = { genre: 'libre', niv: 0, salon: null, graine: graine };
    partie.local({ graine: graine, config: configLibre(P.lib, graine), camp: 0 });
  }
  function arreterDepartAuto() { if (recherche.minuterie) clearInterval(recherche.minuterie); recherche.minuterie = 0; recherche.auto = 0; }
  // Après une partie privée, on se retrouve dans le même salon : départ automatique au bout de 30 s.
  function suivreDepartAuto() {
    if (F.ecran !== 'salon' || !recherche.retour || recherche.n < 2) return;
    if (!recherche.auto) recherche.auto = Date.now() + DEPART_AUTO_MS;
    var s = Math.ceil((recherche.auto - Date.now()) / 1000);
    if (s <= 0) { arreterDepartAuto(); partie.lancer(); return; }
    $('trCompte').textContent = T('tr.compte', { n: s });
    if (!recherche.minuterie) recherche.minuterie = setInterval(suivreDepartAuto, 500);
  }
  // creerSalon : j'ouvre un salon privé (code tiré pour le mode choisi) ; code : je rejoins ce salon ;
  // ni l'un ni l'autre : partie rapide.
  function lancerRecherche(creerSalon, code, retour) {
    arreterDepartAuto();
    if (!retour) recherche.hote = !!creerSalon;
    recherche.creer = !!creerSalon;
    recherche.salon = code || (creerSalon ? codePourMode(P.prive.mode) : null);
    recherche.retour = !!retour;
    recherche.n = 1;
    var prive = !!recherche.salon, hote = prive && recherche.hote;
    var mode = prive ? modeDuCode(recherche.salon) : P.prive.mode;
    recherche.mode = mode;
    // Force des robots : celle de l'hôte (le serveur garde le niveau du premier arrivé) ; sinon moyenne.
    var r = { mode: mode, niveau: hote ? P.prive.niveau : 2 };
    var choix = { mode: mode, niveau: r.niveau };
    if (prive) { choix.salon = recherche.salon; if (creerSalon) choix.creer = 1; }
    if (F.noms.actif()) choix.noms = 1;               // pseudos des joueurs (jeu/52-noms.js)
    F.noms.oublier();
    var graine = F.graineNeuve();
    ctx = { genre: 'ligne', niv: 0, salon: recherche.salon, graine: graine };
    F.aller('salon');
    $('salonTitre').textContent = T(prive ? (hote ? 'tr.salonCree' : 'tr.salonRejoint') : 'tr.recherche');
    montrer('trCode', prive); montrer('trCodeAide', hote);
    $('trCode').textContent = recherche.salon || '';
    $('salonMode').textContent = T('mode.' + mode) + ' · ' + T('mode.' + mode + '.aide');
    peindreSieges(1);
    $('trCompte').textContent = '';
    montrer('trLancer', false);
    if (partie.enPause) partie.pause(false);
    partie.chercher({ config: choix, repli: { graine: graine, config: configLibre(r, graine), camp: 0 } });
  }
  function peindreSieges(n) {
    $('trJoueurs').textContent = T('tr.joueurs', { n: n });
    var z = $('trSieges'); vider(z);
    for (var i = 0; i < places(recherche.mode); i++) z.appendChild(creer('i', i < n ? 'pris' : ''));
    // Jeu avec pseudos : les joueurs réunis, par leur nom (les places libres iront à des robots).
    var l = $('trNoms'), noms = F.noms.salon(n);
    vider(l);
    montrer(l, !!noms);
    if (noms) noms.forEach(function (x, j) { l.appendChild(creer('li', j === n - 1 && j > 0 ? 'arrive' : '', x)); });
  }
  F.noms.surSalon = function () { if (F.ecran === 'salon') peindreSieges(recherche.n); };
  function bandeauReseau(texte) {
    var el = $("reseau");
    $("reseauTexte").textContent = texte || "";
    el.classList.toggle("hidden", !texte); el.classList.toggle("cache", !texte);
  }
  // Problèmes de réseau en cours : le mien (prioritaire) et ceux des autres joueurs, par camp. Le retour
  // d'un autre joueur n'efface pas « Connexion perdue » sur mon appareil.
  var reseau = { moi: false, fin: false, autres: {} };
  function oublierReseau() { reseau = { moi: false, fin: false, autres: {} }; bandeauReseau(''); }
  function peindreReseau() {
    var autres = Object.keys(reseau.autres).length > 0;
    bandeauReseau(reseau.moi ? T(reseau.fin ? 'reseau.fin' : 'reseau.moi') : autres ? T('reseau.autre') : '');
  }
  function quitterPartie() {
    arreterDepartAuto();
    if (finMinuterie) { clearTimeout(finMinuterie); finMinuterie = 0; }
    // Une partie quittée depuis la pause ne doit pas y rester : le moteur garde enPause d'une partie à
    // l'autre, et la manette d'une partie en ligne lancée ensuite resterait muette.
    try { if (partie.enPause) partie.pause(false); partie.quitter(); } catch (e) { /* déjà arrêtée */ }
    F.jeu.quitter();
    oublierReseau();
    F.musique('titre');
  }

  // --- Évènements du moteur temps réel ----------------------------------------------------------------
  function surEvenement(ev) {
    var M = F.jeu.M;
    if (ev.type === 'recherche') {
      var n = ev.n || 1;
      recherche.n = n;
      peindreSieges(n);
      $('trCompte').textContent = !recherche.salon ? T('tr.compte', { n: Math.ceil((ev.reste || 0) / 1000) }) : T('tr.attenteSalon');
      montrer('trLancer', n >= 2);
      $('trLancer').textContent = T('tr.lancer', { n: n });
      suivreDepartAuto();
    } else if (ev.type === 'connexion') { arreterDepartAuto(); $('trCompte').textContent = T('tr.connexion'); montrer('trLancer', false); }
    else if (ev.type === 'debut') {
      var enLigne = ev.mode !== 'local';
      oublierReseau();
      arreterDepartAuto();
      if (finMinuterie) { clearTimeout(finMinuterie); finMinuterie = 0; }
      F.noms.figer(partie.etat, enLigne, ctx.graine);
      F.jeu.entrer({ genre: ctx.genre, niv: ctx.niv, enLigne: enLigne });
      if (ctx.genre === 'ligne' && enLigne) P.stats.enLigne++;
      if (ctx.genre === 'ligne' && !enLigne && ev.raison !== 'choix' && F.jeu.M) {
        F.jeu.M.aideFaite = true;
        F.jeu.coach(T(ev.raison === 'seul' ? 'tr.seul' : 'tr.personne'), 6000);
      }
    } else if (ev.type === 'fin') {
      // On laisse la fin se voir un instant, puis le bilan.
      if (finMinuterie) clearTimeout(finMinuterie);
      var info = M ? M.info : null;
      finMinuterie = setTimeout(function () { finMinuterie = 0; if (F.jeu.M && F.jeu.M.info === info && (F.ecran === 'jeu' || F.ecran === 'pause')) bilan(info); }, 1800);
    } else if (ev.type === 'salon') {
      if (ev.raison === 'pris' && recherche.creer) { if (recherche.retour) lancerRecherche(false, recherche.salon, true); else lancerRecherche(true, codePourMode(modeDuCode(recherche.salon))); }
      else if (ev.raison === 'inconnu' && recherche.retour) lancerRecherche(true, recherche.salon, true);      // le premier revenu rouvre le salon
      else { F.aller('code'); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = T('tr.codeInconnu'); }
    } else if (ev.type === 'reseau') {
      if (ev.qui === 'moi') { reseau.moi = !ev.ok; reseau.fin = !ev.ok && !!ev.fin; }
      else { var cle = Number.isInteger(ev.camp) ? String(ev.camp) : '?'; if (ev.ok) delete reseau.autres[cle]; else reseau.autres[cle] = 1; }
      peindreReseau();
    } else if (ev.type === 'info') {
      if (ev.code === 'coupe') { if (M) { M.info.enLigne = false; F.jeu.coach(T('reseau.coupe'), 5000); } }
      else if (ev.code === 'reconnecte' || ev.code === 'reprise') {
        F.jeu.reprise();
        if (ev.code === 'reconnecte') { reseau.moi = false; reseau.fin = false; peindreReseau(); if (M) { M.info.enLigne = true; F.jeu.coach(T('reseau.retour'), 3000); } }
      }
    }
    // Évènement « controle » (un vrai joueur parti, un robot à sa place) : rien à l'écran, les robots ne se
    // dévoilent qu'au bilan (choix du propriétaire).
  }

  // --- Carrière et fiche d'un niveau ------------------------------------------------------------------
  function etoiles(el, b) {
    vider(el);
    for (var i = 0; i < 3; i++) el.appendChild(b & (1 << i) ? creer('span', '', '★') : document.createTextNode('★'));
  }
  function peindreCarriere() {
    $('carEtoiles').textContent = T('car.etoiles', { n: F.etoilesTotal(), max: F.etoilesMax() });
    var gr = $('carGrille'); vider(gr);
    for (var n = 1; n <= NIV; n++) (function (n) {
      var ferme = n > P.niv;
      var b = creer('button', 'niv' + (ferme ? ' ferme' : '') + (n === P.niv ? ' prochain' : ''));
      b.appendChild(creer('span', 'num', String(n)));
      var et = creer('span', 'et'); etoiles(et, P.et[n] || 0); b.appendChild(et);
      b.setAttribute('aria-label', T('car.niveau', { n: n }) + (ferme ? ' — ' + T('car.ferme') : ' — ' + T('car.etoilesNiveau', { n: F.bits(P.et[n]) })));
      if (ferme) b.disabled = true;
      b.addEventListener('click', function () { F.demarrerSon(); F.jouerSon('clic'); ouvrirLecon(n); });
      gr.appendChild(b);
    })(n);
  }
  function arreterLecon() { if (leconAnim) { try { leconAnim.arreter(); } catch (e) { /* rien */ } leconAnim = null; } }
  function ouvrirLecon(n) {
    leconN = n;
    var L = NIVEAUX[n - 1], b = P.et[n] || 0, d = F.regles.defis(L, n);
    $('leconTitre').textContent = T('car.niveau', { n: n });
    $('leconInfo').textContent = F.regles.infoNiveau(L, n);
    $('leconTexte').textContent = F.regles.texteNiveau(L, n);
    var ul = $('leconDefis'); vider(ul);
    for (var i = 0; i < 3; i++) ul.appendChild(creer('li', b & (1 << i) ? 'fait' : '', d[i]));
    F.aller('lecon');
    $('lecon').scrollTop = 0;
    arreterLecon();
    try { if (F.lecons) leconAnim = F.lecons.jouer($('leconScene'), n); } catch (e) { leconAnim = null; }
  }

  // --- Partie libre et réglages du salon privé ----------------------------------------------------------
  function reglages() { return libMode === 'salon' ? P.prive : P.lib; }
  function choixBoutons(zone, liste, actif, choisir, act) {
    vider(zone);
    liste.forEach(function (x) {
      var b = creer('button', 'btn clair' + (x.v === actif ? ' actif' : ''));
      b.appendChild(creer('span', '', x.t));
      if (x.s) b.appendChild(creer('small', '', x.s));
      b.setAttribute('aria-pressed', x.v === actif ? 'true' : 'false');
      if (act) { b.setAttribute('data-act', act); b.setAttribute('data-v', String(x.v)); }
      b.addEventListener('click', function () { F.demarrerSon(); F.jouerSon('clic'); choisir(x.v); });
      zone.appendChild(b);
    });
  }
  function peindreLibre() {
    var r = reglages();
    $('libTitre').textContent = T(libMode === 'salon' ? 'salon.reglages' : 'libre.titre');
    $('libGo').textContent = T(libMode === 'salon' ? 'salon.ouvrir' : 'libre.go');
    // « Ouvrir le salon » : repère des essais automatiques (scripts/tester-temps-reel.mjs, test 9).
    if (libMode === 'salon') $('libGo').setAttribute('data-tr', 'ouvrir'); else $('libGo').removeAttribute('data-tr');
    choixBoutons($('libModes'), MODES.map(function (m) { return { v: m, t: T('mode.' + m), s: T('mode.places', { n: places(m) }) }; }), r.mode, function (v) { r.mode = v; peindreLibre(); });
    $('libModeAide').textContent = T('mode.' + r.mode + '.aide');
    choixBoutons($('libRobots'), [1, 2, 3].map(function (k) { return { v: k, t: T('robots.' + k) }; }), r.niveau, function (v) { r.niveau = v; peindreLibre(); });
  }

  // Écran « Jouer en ligne » : le mode choisi sert à la partie rapide comme à la partie privée.
  function peindreLigne() {
    choixBoutons($('ligneModes'), MODES.map(function (m) { return { v: m, t: T('mode.' + m), s: T('mode.places', { n: places(m) }) }; }), P.prive.mode, function (v) { P.prive.mode = v; F.sauver(); peindreLigne(); }, 'trMode');
  }

  // --- Code de salon (pavé de touches) ----------------------------------------------------------------
  function peindreSaisie() {
    var cases = $('trSaisie').querySelectorAll('span');
    for (var i = 0; i < cases.length; i++) cases[i].textContent = saisie.charAt(i) || '·';
  }
  function taperCode(c) {
    if (ALPHABET.indexOf(c) < 0 || saisie.length >= 4) return;
    F.demarrerSon(); F.jouerSon('clic');
    saisie += c; peindreSaisie(); $('trCodeMessage').textContent = '';
    if (saisie.length === 4) { var code = saisie; saisie = ''; setTimeout(function () { lancerRecherche(false, code); }, 150); }
  }
  ALPHABET.split('').forEach(function (c) {
    var b = creer('button', 'btn clair', c);
    b.setAttribute('data-touche', c);
    b.addEventListener('click', function () { taperCode(c); });
    $('trPave').appendChild(b);
  });

  // --- Options et pause ----------------------------------------------------------------------------
  function etat(oui) { return T(oui ? 'opt.oui' : 'opt.non'); }
  function peindreOptions() {
    $('optSon').textContent = T('opt.son', { etat: etat(P.op.son) });
    $('optMusique').textContent = T('opt.musique', { etat: etat(P.op.musique) });
    $('optVibre').textContent = T('opt.vibre', { etat: etat(P.op.vibre) });
    $('pauseSon').textContent = $('optSon').textContent;
    $('pauseMusique').textContent = $('optMusique').textContent;
    // Doigt ou flèches : seulement si le jeu laisse choisir (et sur un écran tactile : gabarit, .cmd-tactile).
    ['optCommande', 'pauseCommande'].forEach(function (id) {
      montrer(id, F.manette.choix());
      $(id).textContent = T('opt.commande', { etat: T(P.op.fleches ? 'cmd.fleches' : 'cmd.doigt') });
    });
    F.reglerSon();
  }
  // Passe du doigt aux flèches, ou l'inverse ; en pleine partie, un petit mot dit comment on joue maintenant.
  function changerCommande() {
    P.op.fleches = !P.op.fleches;
    F.manette.reglerCommandes();
    peindreOptions();
    F.sauver();
    if (F.ecran === 'jeu') F.jeu.coach(T(P.op.fleches ? 'cmd.aideFleches' : 'cmd.aideDoigt'), 3000);
  }
  function ouvrirPause() {
    var M = F.jeu.M;
    if (F.ecran !== 'jeu' || !M || !partie.etat || partie.etat.ph === 3) return;
    var local = partie.mode === 'local';
    if (local) partie.pause(true);
    F.manette.lacher();
    $('pauseNote').textContent = local ? '' : T('pause.enLigne');
    peindreOptions();
    F.aller('pause');
  }
  function fermerPause() {
    if (partie.mode === 'local' && partie.enPause) partie.pause(false);
    F.aller('jeu');
  }

  // --- Bilan ---------------------------------------------------------------------------------------
  function bilan(info) {
    var e = partie.etat, res = partie.resultat || (e && SIM.fin(e));
    if (!e || !res) return;
    var moi = F.jeu.M ? F.jeu.M.moi : partie.camp, n = info.genre === 'carriere' ? info.niv : 0;
    var monEq = e.eq[moi], gagne = res.gagnant >= 0 && res.gagnant === monEq, egal = res.gagnant < 0;
    var ti = $('bilanTitre');
    ti.textContent = T(gagne ? 'bilan.gagne' : egal ? 'bilan.egal' : 'bilan.perdu');
    ti.className = gagne ? 'gagne' : egal ? 'egal' : 'perdu';
    var cl = F.regles.classement(e);                     // équipes de la meilleure à la moins bonne
    var rang = 1;
    for (var i = 0; i < cl.length; i++) if (cl[i].t === monEq) { rang = cl[i].rang; break; }
    $('bilanSous').textContent = egal ? T('bilan.egalite') : T(e.nt === e.n ? 'bilan.rang' : 'bilan.rangEquipe', { n: rang, max: cl.length });

    // Étoiles de la carrière, progression.
    var b = 0;
    if (n) {
      b = F.regles.etoiles(e, moi, NIVEAUX[n - 1], gagne);
      P.et[n] = (P.et[n] | 0) | b;
      if (gagne && n >= P.niv) P.niv = Math.min(NIV + 1, n + 1);
      etoiles($('bilanEtoiles'), b);
      montrer('bilanEtoiles', true);
    } else montrer('bilanEtoiles', false);

    // Classement : chaque équipe, ses joueurs ; robots dévoilés.
    var z = $('bilanListe'); vider(z);
    cl.forEach(function (x) {
      var l = creer('div', 'ligne' + (x.t === monEq ? ' moi' : ''));
      l.appendChild(creer('span', 'rang', String(x.rang)));
      var p = creer('span', 'pastille'); p.style.background = F.css(F.couleurEquipe(x.t)); l.appendChild(p);
      var nom = creer('span', 'nom');
      var membres = [];
      for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === x.t) membres.push(c);
      if (e.nt === e.n) {
        var c0 = membres[0];
        nom.appendChild(document.createTextNode(F.nomCamp(e, c0, moi)));
        var q = F.quiEst(e, c0, moi, info.enLigne); if (q) nom.appendChild(creer('small', '', ' · ' + q));
      } else {
        nom.appendChild(document.createTextNode(F.nomEquipe(e, x.t)));
        var noms = membres.map(function (c) { return F.noms.actif() ? F.noms.devoile(e, c, moi, info.enLigne) : c === moi ? T('nom.toi') : F.quiEst(e, c, moi, info.enLigne); });
        nom.appendChild(creer('small', 'membres', noms.join(', ')));
      }
      l.appendChild(nom);
      if (x.detail) l.appendChild(creer('small', 'detail', x.detail));
      l.appendChild(creer('span', 'pts', x.valeur));
      z.appendChild(l);
    });
    var st = $('bilanStats'); vider(st);
    F.regles.stats(e, moi, info).slice(0, 6).forEach(function (x) { var d = creer('div'); d.appendChild(creer('b', '', x[1])); d.appendChild(document.createTextNode(x[0])); st.appendChild(d); });

    P.stats.parties++; if (gagne) P.stats.gagnees++;
    if (F.regles.record) { var r = F.regles.record(e, moi); if (r > P.stats.record) P.stats.record = r; }
    F.sauver();

    var suite = n && gagne && n < NIV;
    montrer('bilanSuite', !!n);
    $('bilanSuite').textContent = T(suite ? 'bilan.suivant' : 'bilan.carriere');
    bilan.suite = suite ? n + 1 : 0;
    $('bilanRejouer').textContent = T(info.genre === 'ligne' ? (ctx.salon ? 'bilan.ensemble' : 'bilan.rejouerLigne') : 'bilan.rejouer');

    montrer('entracte', false); montrer('coach', false);
    F.aller('bilan');
    $('bilan').scrollTop = 0;
    F.musique(null);
    F.jouerSon(gagne ? 'victoire' : egal ? 'egal' : 'defaite');
    if (n && b) setTimeout(function () { F.jouerSon('etoile', { n: F.bits(b) }); }, 700);
    // Suivi du site : fin de partie, puis « jeu terminé » quand les 20 niveaux ont été gagnés.
    if (window.FMG) window.FMG.reportEnd({ completed: gagne, level: n || Math.min(P.niv, NIV) });
    if (n && gagne && F.toutFait()) { if (window.FMG) window.FMG.reportComplete({ stars: F.etoilesTotal(), maxStars: F.etoilesMax() }); }
  }

  // --- Boutons -------------------------------------------------------------------------------------
  function nouvelleCarriere() {
    F.charger({ fe: { op: P.op } });
    F.carriere = true;
    F.sauver();
  }
  clic('bJouer', function () {
    JEL_SAVE.reprise({
      jeu: JEU,
      onContinuer: function (d) { F.charger(d); F.carriere = true; peindreOptions(); peindreCarriere(); F.aller('carriere'); },
      onNouvelle: function () { nouvelleCarriere(); ouvrirLecon(1); },
      // Sauvegarde effacée : on reste à l'écran titre, sans rien réécrire avant le prochain « Jouer ».
      onEffacer: function () { F.carriere = false; F.charger({ fe: { op: P.op } }); F.aller('titre'); },
    });
  });
  clic('bEnLigne', function () { ouvrirCarriere(); peindreLigne(); F.aller('ligne'); });
  clic('bLibre', function () { ouvrirCarriere(); libMode = 'libre'; peindreLibre(); F.aller('libre'); });
  clic('bOptions', function () { peindreOptions(); F.aller('options'); });
  clic('carRetour', function () { F.sauver(); F.aller('titre'); });
  clic('leconRetour', function () { if (P.niv > 1 || F.etoilesTotal() > 0) { peindreCarriere(); F.aller('carriere'); } else F.aller('titre'); });
  clic('leconGo', function () { lancerNiveau(leconN); });
  clic('libRetour', function () { F.sauver(); if (libMode === 'salon') { peindreLigne(); F.aller('ligne'); } else F.aller('titre'); });
  clic('libGo', function () {
    F.sauver();
    if (libMode === 'salon') lancerRecherche(true, null); else lancerLibre();
  });
  clic('trRetour', function () { F.aller('titre'); });
  function surDataTr(nom, f) { document.querySelectorAll('[data-tr="' + nom + '"]').forEach(function (b) { b.addEventListener('click', function () { F.demarrerSon(); F.jouerSon('clic'); f(); }); }); }
  surDataTr('chercher', function () { lancerRecherche(false, null); });
  surDataTr('creer', function () { libMode = 'salon'; peindreLibre(); F.aller('libre'); });
  surDataTr('rejoindre', function () { saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = ''; F.aller('code'); });
  surDataTr('robot', function () { partie.jouerRobot(); });
  clic('trLancer', function () { partie.lancer(); });
  clic('trAnnuler', function () { arreterDepartAuto(); try { partie.quitter(); } catch (e) { /* rien */ } F.aller('ligne'); });
  clic('trEffacer', function () { saisie = saisie.slice(0, -1); peindreSaisie(); $('trCodeMessage').textContent = ''; });
  clic('trCodeRetour', function () { F.aller('ligne'); });
  // Une sauvegarde existe et n'a pas encore été reprise : elle est déjà chargée (initialiser), on y écrit les
  // réglages. Sinon « Continuer » remettrait les anciens.
  clic('optRetour', function () { if (JEL_SAVE.existe(JEU)) F.carriere = true; F.sauver(); F.aller('titre'); });
  clic('optSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('optMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('optVibre', function () { P.op.vibre = !P.op.vibre; peindreOptions(); F.vibrer(80); });
  clic('pauseSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('pauseMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('optCommande', changerCommande);
  clic('pauseCommande', changerCommande);
  clic('b-commande', changerCommande);
  clic('b-pause', function () { ouvrirPause(); });
  clic('b-reprendre', fermerPause);
  clic('b-accueil', function () {
    var genre = ctx.genre;
    quitterPartie(); F.sauver();
    if (genre === 'carriere') { peindreCarriere(); F.aller('carriere'); }
    else if (genre === 'ligne') F.aller('ligne');
    else F.aller('titre');
  });
  clic('bilanRetour', function () { quitterPartie(); F.aller('titre'); });
  clic('bilanSuite', function () {
    quitterPartie();
    if (bilan.suite) ouvrirLecon(bilan.suite); else { peindreCarriere(); F.aller('carriere'); }
  });
  clic('bilanRejouer', function () {
    var c = ctx;
    quitterPartie();
    if (c.genre === 'carriere') lancerNiveau(c.niv);
    else if (c.genre === 'libre') lancerLibre();
    else if (c.salon) lancerRecherche(false, c.salon, true);
    else lancerRecherche(false, null);
  });

  // Clavier dans les menus : Entrée ou Espace lancent le niveau de la fiche ; Échap ou P : pause ;
  // le code d'un salon se tape aussi au clavier.
  document.addEventListener('keydown', function (e) {
    if (F.ecran === 'lecon' && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); F.demarrerSon(); lancerNiveau(leconN); return; }
    if (F.ecran === 'jeu' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); ouvrirPause(); return; }
    if (F.ecran === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { e.preventDefault(); fermerPause(); return; }
    if (F.ecran === 'code') {
      if (e.key === 'Backspace') { saisie = saisie.slice(0, -1); peindreSaisie(); return; }
      var k = String(e.key || '').toUpperCase();
      if (k.length === 1 && ALPHABET.indexOf(k) >= 0) taperCode(k);
    }
  });
  var MENUS_MUSIQUE = { titre: 1, carriere: 1, lecon: 1, libre: 1, ligne: 1, salon: 1, code: 1, options: 1 };
  F.surEcran = function (nom) {
    if (nom !== 'lecon') arreterLecon();
    if (MENUS_MUSIQUE[nom]) F.musique('titre');
  };

  // La page se cache : pause (partie sur l'appareil), sauvegarde de la progression.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && F.ecran === 'jeu' && F.jeu.M && partie && partie.mode === 'local' && !window.JEL_APERCU) ouvrirPause();
    if (document.hidden) F.sauver();
  });
  JEL_SAVE.surFermeture(function () { if (F.carriere) F.sauver(); });

  F.menus = {
    pause: ouvrirPause, bilan: bilan, peindreOptions: peindreOptions, lancerNiveau: lancerNiveau, modeDuCode: modeDuCode, codePourMode: codePourMode,
    initialiser: function () {
      partie = F.partie = window.JEL_TR.creer({ sim: window.JEL_SIM, surEvenement: surEvenement });
      if (JEL_SAVE.existe(JEU)) F.charger(JEL_SAVE.load(JEU));
      JEL_SAVE.boutonEffacer({ jeu: JEU, conteneur: $('optEffacer'), apres: function () { F.carriere = false; F.charger({ fe: { op: P.op } }); F.aller('titre'); } });
      peindreOptions();
      return partie;
    },
  };
})();
