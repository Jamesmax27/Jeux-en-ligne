/*
 * 60-menus : écran titre, carrière (20 niveaux), leçon, partie libre, partie en ligne (rapide en 4 contre 4,
 * privée par code de salon), vestiaire, options, pause, bilan de fin de partie (étoiles, vestiaire débloqué,
 * suivi du site).
 *
 * Code de salon : la Rencontre du serveur range les joueurs d'un salon par code ET par mode. Le mode d'un
 * salon privé est donc écrit dans la première lettre de son code (rang dans l'alphabet du moteur, modulo 6) :
 * celui qui rejoint avec le code arrive dans le bon mode sans rien choisir.
 */
(function () {
  'use strict';
  var TC = window.TC, O = TC.O, S = TC.scene, T = TC.T, $ = TC.$, montrer = TC.montrer, creer = TC.creer, vider = TC.vider, P = TC.P;
  var TR = TC.TR, SIM = TC.SIM, JEL_SAVE = window.JEL_SAVE, JEU = TC.JEU;
  var NIVEAUX = O.NIVEAUX, MODES = O.MODES, NIV = TC.NIV;
  var partie = null;
  var ctx = { genre: '', niv: 0, salon: null };         // la partie en cours ou la dernière jouée
  // creer : j'ouvre ce salon ; retour : on se retrouve dans le même salon après une partie ;
  // hote : j'ai ouvert ce salon (mes réglages de décor et de robots passent d'abord).
  var recherche = { salon: null, creer: false, retour: false, hote: false, mode: 'equipes', auto: 0, minuterie: 0, n: 1 };
  var DEPART_AUTO_MS = 30000;
  var saisie = '';
  var leconN = 1, leconAnim = null;
  var libMode = 'libre';                                // 'libre' : partie sur l'appareil ; 'salon' : réglages du salon privé
  var retourOptions = 'titre';
  var finMinuterie = 0;

  function clic(id, f) { $(id).addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); f(); }); }
  function ouvrirCarriere() {
    if (TC.carriere) return;
    TC.charger(JEL_SAVE.existe(JEU) ? JEL_SAVE.load(JEU) : { tc: { op: P.op } });
    TC.carriere = true;
  }

  // ------------------------------------------------------------------------------------------------
  // Code de salon et mode
  // ------------------------------------------------------------------------------------------------
  var ALPHABET = TR.ALPHABET_SALON;
  function modeDuCode(code) { var i = ALPHABET.indexOf(String(code || '').charAt(0)); return MODES[(i < 0 ? 1 : i) % MODES.length]; }
  function codePourMode(mode) {
    for (var i = 0; i < 400; i++) { var c = TR.codeSalon(); if (modeDuCode(c) === mode) return c; }
    return TR.codeSalon();
  }

  // ------------------------------------------------------------------------------------------------
  // Lancer une partie
  // ------------------------------------------------------------------------------------------------
  function configLibre(r, graine) {
    var cfg = TR.configMode(SIM, { mode: r.mode, carte: r.carte, niveau: r.niveau }, 1, graine);
    cfg.st = P.st.slice();
    return cfg;
  }
  // Carrière : le joueur est le marin 0, les autres sont des robots (leur force vient du niveau).
  function lancerNiveau(n) {
    var graine = TC.graineNeuve();
    ctx = { genre: 'carriere', niv: n, salon: null };
    partie.local({ graine: graine, config: { niv: n, camps: O.CAMPS, ctl: [0, 1, 1, 1, 1, 1, 1, 1], st: P.st.slice() }, camp: 0 });
  }
  function lancerLibre() {
    var graine = TC.graineNeuve();
    ctx = { genre: 'libre', niv: 0, salon: null };
    partie.local({ graine: graine, config: configLibre(P.lib, graine), camp: 0 });
  }
  // creerSalon : j'ouvre un salon privé (code tiré pour le mode choisi) ; code : je rejoins ce salon ;
  // ni l'un ni l'autre : partie rapide en 4 contre 4.
  function arreterDepartAuto() { if (recherche.minuterie) clearInterval(recherche.minuterie); recherche.minuterie = 0; recherche.auto = 0; }
  function suivreDepartAuto() {
    if (TC.ecran !== 'salon' || !recherche.retour || recherche.n < 2) return;
    if (!recherche.auto) recherche.auto = Date.now() + DEPART_AUTO_MS;
    var s = Math.ceil((recherche.auto - Date.now()) / 1000);
    if (s <= 0) { arreterDepartAuto(); partie.lancer(); return; }
    $('trCompte').textContent = T('tr.compte', { n: s });
    if (!recherche.minuterie) recherche.minuterie = setInterval(suivreDepartAuto, 500);
  }
  function lancerRecherche(creerSalon, code, retour) {
    arreterDepartAuto();
    if (!retour) recherche.hote = !!creerSalon;
    recherche.creer = !!creerSalon;
    recherche.salon = code || (creerSalon ? codePourMode(P.prive.mode) : null);
    recherche.retour = !!retour;
    recherche.n = 1;
    var prive = !!recherche.salon, hote = prive && recherche.hote;
    var mode = prive ? modeDuCode(recherche.salon) : 'equipes';
    recherche.mode = mode;
    // Décor et force des robots : ceux de l'hôte (le serveur garde le premier décor choisi et le niveau du
    // premier arrivé) ; les autres laissent le choix (« au hasard », moyen).
    var r = hote ? { mode: mode, carte: P.prive.carte, niveau: P.prive.niveau } : { mode: mode, carte: '*', niveau: 2 };
    var choix = { mode: mode, carte: r.carte, niveau: r.niveau };
    if (prive) { choix.salon = recherche.salon; if (creerSalon) choix.creer = 1; }
    var graine = TC.graineNeuve();
    ctx = { genre: 'ligne', niv: 0, salon: recherche.salon };
    TC.aller('salon');
    $('salonTitre').textContent = T(prive ? (hote ? 'tr.salonCree' : 'tr.salonRejoint') : 'tr.recherche');
    montrer('trCode', prive); montrer('trCodeAide', hote);
    $('trCode').textContent = recherche.salon || '';
    $('salonMode').textContent = T('mode.' + mode) + ' · ' + T('mode.' + mode + '.aide');
    peindreSieges(1);
    $('trCompte').textContent = '';
    montrer('trLancer', false);
    partie.chercher({ config: choix, repli: { graine: graine, config: configLibre(r, graine), camp: 0 } });
  }
  function peindreSieges(n) {
    $('trJoueurs').textContent = T('tr.joueurs', { n: n });
    var z = $('trSieges'); vider(z);
    for (var i = 0; i < O.CAMPS; i++) z.appendChild(creer('i', i < n ? 'pris' : ''));
  }
  function quitterPartie() {
    arreterDepartAuto();
    if (finMinuterie) { clearTimeout(finMinuterie); finMinuterie = 0; }
    try { partie.quitter(); } catch (e) { /* déjà arrêtée */ }
    TC.jeu.quitter();
    montrer('reseau', false); $('reseau').classList.add('cache');
    TC.musique('titre');
  }

  // ------------------------------------------------------------------------------------------------
  // Évènements du moteur temps réel
  // ------------------------------------------------------------------------------------------------
  function surEvenement(ev) {
    var M = TC.jeu.M;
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
      arreterDepartAuto();
      if (finMinuterie) { clearTimeout(finMinuterie); finMinuterie = 0; }
      TC.jeu.entrer({ genre: ctx.genre, niv: ctx.niv, enLigne: enLigne });
      if (ctx.genre === 'ligne' && enLigne) P.stats.enLigne++;
      if (ctx.genre === 'ligne' && !enLigne && ev.raison !== 'choix' && TC.jeu.M) {
        TC.jeu.M.aideFaite = true;
        TC.jeu.coach(T(ev.raison === 'seul' ? 'tr.seul' : 'tr.personne'), 6000);
      }
    } else if (ev.type === 'fin') {
      // On laisse la fin se jouer (la Pieuvre plonge, les marins sautent de joie), puis le bilan.
      if (finMinuterie) clearTimeout(finMinuterie);
      var info = M ? M.info : null;
      finMinuterie = setTimeout(function () { finMinuterie = 0; if (TC.jeu.M && TC.jeu.M.info === info && (TC.ecran === 'jeu' || TC.ecran === 'pause')) bilan(info); }, 2600);
    } else if (ev.type === 'salon') {
      if (ev.raison === 'pris' && recherche.creer) { if (recherche.retour) lancerRecherche(false, recherche.salon, true); else lancerRecherche(true, codePourMode(modeDuCode(recherche.salon))); }
      else if (ev.raison === 'inconnu' && recherche.retour) lancerRecherche(true, recherche.salon, true);      // on se retrouve : le premier revenu rouvre le salon
      else { TC.aller('code'); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = T('tr.codeInconnu'); }
    } else if (ev.type === 'reseau') {
      var b = $('reseau');
      if (ev.ok) { b.classList.add('cache'); montrer(b, false); }
      else { $('reseauTexte').textContent = T(ev.qui === 'moi' ? (ev.fin ? 'reseau.fin' : 'reseau.moi') : 'reseau.autre'); b.classList.remove('cache'); montrer(b, true); }
    } else if (ev.type === 'info') {
      if (ev.code === 'coupe') { if (M) { M.info.enLigne = false; TC.jeu.coach(T('reseau.coupe'), 5000); } }
      else if (ev.code === 'reconnecte' || ev.code === 'reprise') {
        TC.jeu.reprise();
        if (ev.code === 'reconnecte') { $('reseau').classList.add('cache'); montrer('reseau', false); if (M) { M.info.enLigne = true; TC.jeu.coach(T('reseau.retour'), 3000); } }
      }
    } else if (ev.type === 'controle') {
      // Un vrai joueur est parti : un robot prend sa place (ou il revient).
      if (M && M.info.enLigne && ev.camp !== M.moi && TC.ecran === 'jeu') TC.jeu.coach(T(ev.niveau > 0 ? 'tr.parti' : 'tr.revenu', { n: ev.camp + 1 }), 3500);
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Carrière et leçon
  // ------------------------------------------------------------------------------------------------
  function etoiles(el, b) {
    vider(el);
    for (var i = 0; i < 3; i++) el.appendChild(b & (1 << i) ? creer('span', '', '★') : document.createTextNode('★'));
  }
  function peindreCarriere() {
    $('carEtoiles').textContent = T('car.etoiles', { n: TC.etoilesTotal(), max: TC.etoilesMax() });
    var gr = $('carGrille'); vider(gr);
    for (var n = 1; n <= NIV; n++) (function (n) {
      var ferme = n > P.niv;
      var b = creer('button', 'niv' + (ferme ? ' ferme' : '') + (n === P.niv ? ' prochain' : ''));
      b.appendChild(creer('span', 'num', String(n)));
      var et = creer('span', 'et'); etoiles(et, P.et[n] || 0); b.appendChild(et);
      b.setAttribute('aria-label', T('car.niveau', { n: n }) + (ferme ? ' — ' + T('car.ferme') : ' — ' + T('car.etoilesNiveau', { n: TC.bits(P.et[n]) })));
      if (ferme) b.disabled = true;
      b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); ouvrirLecon(n); });
      gr.appendChild(b);
    })(n);
  }
  // Ce que dit la fiche d'un niveau : qui contre qui, décor, nombre de manches.
  function infoNiveau(L) {
    var md = O.FAMILLE[L.m], eq = O.EQUIPES[L.m], n = L.n.length, t;
    var a = 0, b = 0, equipes = {};
    L.n.forEach(function (c) { if (eq[c] === 0) a++; else b++; equipes[eq[c]] = 1; });
    if (md === 0) t = T('info.navires', { a: a, b: b });
    else if (md === 1) t = T('info.chacun', { n: n });
    else if (md === 2) t = T('info.duos', { n: Object.keys(equipes).length });
    else t = T('info.geant', { n: n });
    var de = L.fl & O.F_NUIT ? 2 : NIVEAUX.indexOf(L) % 3 === 2 ? 1 : 0;
    t += ' · ' + T('decor.' + de);
    if (L.ma.length > 1) t += ' · ' + T('info.manches', { n: L.ma.length });
    return t;
  }
  function defiVictoire(L) {
    var md = O.FAMILLE[L.m];
    return T(md === 3 ? 'defi.pieuvre' : md === 1 ? 'defi.premier' : md === 2 ? 'defi.duo' : 'defi.navire');
  }
  function arreterLecon() { if (leconAnim) { try { leconAnim.arreter(); } catch (e) { /* rien */ } leconAnim = null; } }
  function ouvrirLecon(n) {
    leconN = n;
    var L = NIVEAUX[n - 1], b = P.et[n] || 0;
    $('leconTitre').textContent = T('car.niveau', { n: n });
    $('leconInfo').textContent = infoNiveau(L);
    $('leconTexte').textContent = T('lecon.n' + n);
    var ul = $('leconDefis'); vider(ul);
    ul.appendChild(creer('li', b & 1 ? 'fait' : '', defiVictoire(L)));
    ul.appendChild(creer('li', b & 2 ? 'fait' : '', T('defi.precision', { n: L.e[0] })));
    ul.appendChild(creer('li', b & 4 ? 'fait' : '', T('defi.precision', { n: L.e[1] })));
    TC.aller('lecon');
    $('lecon').scrollTop = 0;
    arreterLecon();
    try { if (TC.lecons) leconAnim = TC.lecons.jouer($('leconScene'), n); } catch (e) { leconAnim = null; }
  }

  // ------------------------------------------------------------------------------------------------
  // Partie libre et réglages du salon privé
  // ------------------------------------------------------------------------------------------------
  function reglages() { return libMode === 'salon' ? P.prive : P.lib; }
  function choixBoutons(zone, liste, actif, choisir) {
    vider(zone);
    liste.forEach(function (x) {
      var b = creer('button', 'btn clair' + (x.v === actif ? ' actif' : ''), x.t);
      b.setAttribute('aria-pressed', x.v === actif ? 'true' : 'false');
      if (x.act) { b.setAttribute('data-act', x.act); b.setAttribute('data-v', x.v); }
      b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); choisir(x.v); });
      zone.appendChild(b);
    });
  }
  function peindreLibre() {
    var r = reglages();
    $('libTitre').textContent = T(libMode === 'salon' ? 'salon.reglages' : 'libre.titre');
    $('libGo').textContent = T(libMode === 'salon' ? 'salon.ouvrir' : 'libre.go');
    choixBoutons($('libModes'), MODES.map(function (m) { return { v: m, t: T('mode.' + m), act: 'libMode' }; }), r.mode, function (v) { r.mode = v; peindreLibre(); });
    $('libModeAide').textContent = T('mode.' + r.mode + '.aide');
    var decors = [{ v: '*', t: T('decor.hasard') }].concat(O.CARTES.map(function (c, i) { return { v: c, t: T('decor.' + i) }; }));
    choixBoutons($('libDecors'), decors, r.carte, function (v) { r.carte = v; peindreLibre(); });
    choixBoutons($('libRobots'), [1, 2, 3].map(function (k) { return { v: k, t: T('robots.' + k) }; }), r.niveau, function (v) { r.niveau = v; peindreLibre(); });
  }

  // ------------------------------------------------------------------------------------------------
  // Code de salon (pavé de touches)
  // ------------------------------------------------------------------------------------------------
  function peindreSaisie() {
    var cases = $('trSaisie').querySelectorAll('span');
    for (var i = 0; i < cases.length; i++) cases[i].textContent = saisie.charAt(i) || '·';
  }
  function taperCode(c) {
    if (ALPHABET.indexOf(c) < 0 || saisie.length >= 4) return;
    TC.demarrerSon(); TC.jouerSon('clic');
    saisie += c; peindreSaisie(); $('trCodeMessage').textContent = '';
    if (saisie.length === 4) { var code = saisie; saisie = ''; setTimeout(function () { lancerRecherche(false, code); }, 150); }
  }
  ALPHABET.split('').forEach(function (c) {
    var b = creer('button', 'btn clair', c);
    b.setAttribute('data-touche', c);
    b.addEventListener('click', function () { taperCode(c); });
    $('trPave').appendChild(b);
  });

  // ------------------------------------------------------------------------------------------------
  // Vestiaire
  // ------------------------------------------------------------------------------------------------
  function tenue() { return P.st[0] + 16 * P.st[1] + 256 * P.st[2]; }
  function nomObjet(g, i) { return T((g === 'es' ? 'espece.' : g === 'ch' ? 'chapeau.' : 'rame.') + i); }
  function peindreVestiaire() {
    var tot = TC.etoilesTotal();
    [['es', 'vesEspeces', O.ESPECES, 0], ['ch', 'vesChapeaux', O.CHAPEAUX, 1], ['ra', 'vesRames', O.RAMES, 2]].forEach(function (x) {
      var g = x[0], z = $(x[1]); vider(z);
      for (var i = 0; i < x[2]; i++) (function (i) {
        var ouvert = TC.ouvert(g, i), actif = P.st[x[3]] === i;
        var b = creer('button', 'btn clair' + (actif ? ' actif' : ''), ouvert ? nomObjet(g, i) : '🔒 ' + TC.nombre(TC.SEUILS[g][i]) + ' ★');
        b.setAttribute('aria-pressed', actif ? 'true' : 'false');
        if (!ouvert) { b.disabled = true; b.setAttribute('aria-label', T('ves.ferme', { quoi: nomObjet(g, i), n: TC.SEUILS[g][i] })); }
        b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); P.st[x[3]] = i; peindreVestiaire(); S.essayer(tenue()); });
        z.appendChild(b);
      })(i);
    });
    $('vesNote').textContent = T('ves.note', { n: tot });
  }
  function ouvrirVestiaire() {
    ouvrirCarriere();
    peindreVestiaire();
    S.essayer(tenue());
    S.camera('vestiaire');
    TC.aller('vestiaire');
  }

  // ------------------------------------------------------------------------------------------------
  // Options et pause
  // ------------------------------------------------------------------------------------------------
  function etat(oui) { return T(oui ? 'opt.oui' : 'opt.non'); }
  function peindreOptions() {
    $('optSon').textContent = T('opt.son', { etat: etat(P.op.son) });
    $('optMusique').textContent = T('opt.musique', { etat: etat(P.op.musique) });
    $('optVibre').textContent = T('opt.vibre', { etat: etat(P.op.vibre) });
    $('pauseSon').textContent = $('optSon').textContent;
    $('pauseMusique').textContent = $('optMusique').textContent;
    TC.reglerSon();
  }
  function ouvrirPause() {
    var M = TC.jeu.M;
    if (TC.ecran !== 'jeu' || !M || !partie.etat || partie.etat.ph === 3) return;
    var local = partie.mode === 'local';
    if (local) partie.pause(true);
    $('pauseNote').textContent = local ? '' : T('pause.enLigne');
    peindreOptions();
    TC.aller('pause');
  }
  function fermerPause() {
    if (partie.mode === 'local' && partie.enPause) partie.pause(false);
    TC.aller('jeu');
  }

  // ------------------------------------------------------------------------------------------------
  // Bilan
  // ------------------------------------------------------------------------------------------------
  function bilan(info) {
    var e = partie.etat, res = partie.resultat || (e && SIM.fin(e));
    if (!e || !res) return;
    var moi = TC.jeu.M ? TC.jeu.M.moi : partie.camp, md = e.md, n = info.genre === 'carriere' ? info.niv : 0;
    var gagne = res.gagnant >= 0 && res.gagnant === e.eq[moi];
    var egal = md !== 3 && res.gagnant < 0;
    var ti = $('bilanTitre');
    ti.textContent = T(gagne ? 'bilan.gagne' : egal ? 'bilan.egal' : 'bilan.perdu');
    ti.className = gagne ? 'gagne' : egal ? 'egal' : 'perdu';
    // Phrase : comment la partie s'est jouée.
    var ordre = [], c;
    for (c = 0; c < O.CAMPS; c++) if (e.ac[c]) ordre.push(c);
    ordre.sort(function (a, b) { return e.sc[b] - e.sc[a] || a - b; });
    var sous;
    if (md === 3) sous = T(gagne ? 'fin.fuite' : res.raison === 'coque' ? 'fin.coque' : 'fin.temps');
    else if (md === 1) sous = T('bilan.rang', { n: ordre.indexOf(moi) + 1, max: ordre.length });
    else sous = egal ? T('bilan.egalite') : T('bilan.gagnant', { qui: TC.nomEquipe(md, res.gagnant) });
    $('bilanSous').textContent = sous;

    // Étoiles de la carrière, progression, vestiaire débloqué.
    var avant = TC.etoilesTotal(), cadeau = '';
    var prec = O.note(e, moi), b = 0;
    if (n) {
      var L = NIVEAUX[n - 1];
      if (gagne) { b = 1; if (prec >= L.e[0]) b |= 2; if (prec >= L.e[1]) b |= 4; }
      P.et[n] = (P.et[n] | 0) | b;
      if (gagne && n >= P.niv) P.niv = Math.min(NIV + 1, n + 1);
      etoiles($('bilanEtoiles'), b);
      montrer('bilanEtoiles', true);
      var nouveaux = TC.debloques(avant, TC.etoilesTotal());
      if (nouveaux.length) cadeau = T('bilan.cadeau', { quoi: nouveaux.map(function (x) { return nomObjet(x[0], x[1]); }).join(', ') });
    } else montrer('bilanEtoiles', false);
    $('bilanCadeau').textContent = cadeau;

    // Scores des équipes et des marins, chiffres de la partie.
    TC.peindreClassement(e, moi, info.enLigne, $('bilanEquipes'), $('bilanListe'));
    var st = $('bilanStats'); vider(st);
    var cases = [[T('stat.points'), TC.nombre(e.sc[moi])], [T('stat.precision'), T('stat.pc', { n: prec })], [T('stat.parfaits'), TC.nombre(e.np[moi])], [T('stat.serie'), TC.nombre(e.mx[moi])]];
    if (e.fl & O.F_RENVOI) cases.push([T('stat.renvois'), TC.nombre(e.nv[moi])]);
    if (e.fl & O.F_FIEVRE) cases.push([T('stat.fievres'), TC.nombre(e.nf[moi])]);
    if (e.fl & O.F_CANON) cases.push([T('stat.canons'), TC.nombre(e.nc[moi])]);
    cases.push([T('stat.rates'), TC.nombre(e.nr[moi])]);
    cases.slice(0, 6).forEach(function (x) { var d = creer('div'); d.appendChild(creer('b', '', x[1])); d.appendChild(document.createTextNode(x[0])); st.appendChild(d); });

    // Compteurs gardés.
    P.stats.parties++; if (gagne) P.stats.gagnees++;
    P.stats.parfaits += e.np[moi]; P.stats.renvois += e.nv[moi];
    if (e.sc[moi] > P.stats.record) P.stats.record = e.sc[moi];
    TC.sauver();

    // Boutons.
    var suite = n && gagne && n < NIV;
    montrer('bilanSuite', !!n);
    $('bilanSuite').textContent = T(suite ? 'bilan.suivant' : 'bilan.carriere');
    bilan.suite = suite ? n + 1 : 0;
    $('bilanRejouer').textContent = T(info.genre === 'ligne' ? (ctx.salon ? 'bilan.ensemble' : 'bilan.rejouerLigne') : 'bilan.rejouer');

    montrer('entracte', false); montrer('coach', false);
    TC.aller('bilan');
    $('bilan').scrollTop = 0;
    TC.musique(null);
    TC.jouerSon(gagne ? 'victoire' : egal ? 'egal' : 'defaite');
    if (n && b) setTimeout(function () { TC.jouerSon('etoile', { n: TC.bits(b) }); }, 700);
    if (cadeau) setTimeout(function () { TC.jouerSon('debloque'); }, 1500);
    // Suivi du site : fin de partie, puis « jeu terminé » quand les 20 niveaux ont été gagnés.
    if (window.FMG) window.FMG.reportEnd({ completed: gagne, level: n || Math.min(P.niv, NIV) });
    if (n && gagne && TC.toutFait()) { if (window.FMG) window.FMG.reportComplete({ stars: TC.etoilesTotal(), maxStars: TC.etoilesMax() }); }
  }

  // ------------------------------------------------------------------------------------------------
  // Boutons
  // ------------------------------------------------------------------------------------------------
  function nouvelleCarriere() {
    TC.charger({ tc: { op: P.op } });
    TC.carriere = true;
    TC.sauver();
  }
  clic('bJouer', function () {
    JEL_SAVE.reprise({
      jeu: JEU,
      onContinuer: function (d) { TC.charger(d); TC.carriere = true; peindreOptions(); peindreCarriere(); TC.aller('carriere'); },
      onNouvelle: function () { nouvelleCarriere(); ouvrirLecon(1); },
      // Sauvegarde effacée : on reste à l'écran titre, sans rien réécrire avant le prochain « Jouer ».
      onEffacer: function () { TC.carriere = false; TC.charger({ tc: { op: P.op } }); TC.aller('titre'); },
    });
  });
  clic('bEnLigne', function () { ouvrirCarriere(); TC.aller('ligne'); });
  clic('bLibre', function () { ouvrirCarriere(); libMode = 'libre'; peindreLibre(); TC.aller('libre'); });
  clic('bVestiaire', ouvrirVestiaire);
  clic('bOptions', function () { retourOptions = 'titre'; peindreOptions(); TC.aller('options'); });
  clic('carRetour', function () { TC.sauver(); TC.aller('titre'); });
  clic('leconRetour', function () { if (P.niv > 1 || TC.etoilesTotal() > 0) { peindreCarriere(); TC.aller('carriere'); } else TC.aller('titre'); });
  clic('leconGo', function () { lancerNiveau(leconN); });
  clic('libRetour', function () { TC.sauver(); TC.aller(libMode === 'salon' ? 'ligne' : 'titre'); });
  clic('libGo', function () {
    TC.sauver();
    if (libMode === 'salon') lancerRecherche(true, null); else lancerLibre();
  });
  clic('trRetour', function () { TC.aller('titre'); });
  document.querySelectorAll('[data-tr="chercher"]').forEach(function (b) { b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); lancerRecherche(false, null); }); });
  document.querySelectorAll('[data-tr="creer"]').forEach(function (b) { b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); libMode = 'salon'; peindreLibre(); TC.aller('libre'); }); });
  document.querySelectorAll('[data-tr="rejoindre"]').forEach(function (b) { b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = ''; TC.aller('code'); }); });
  document.querySelectorAll('[data-tr="robot"]').forEach(function (b) { b.addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); partie.jouerRobot(); }); });
  clic('trLancer', function () { partie.lancer(); });
  clic('trAnnuler', function () { arreterDepartAuto(); try { partie.quitter(); } catch (e) { /* rien */ } TC.aller('ligne'); });
  clic('trEffacer', function () { saisie = saisie.slice(0, -1); peindreSaisie(); $('trCodeMessage').textContent = ''; });
  clic('trCodeRetour', function () { TC.aller('ligne'); });
  clic('vesRetour', function () { TC.sauver(); TC.aller('titre'); });
  clic('optRetour', function () { TC.sauver(); TC.aller(retourOptions); });
  clic('optSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('optMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('optVibre', function () { P.op.vibre = !P.op.vibre; peindreOptions(); TC.vibrer(80); });
  clic('pauseSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('pauseMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('b-reprendre', fermerPause);
  clic('b-accueil', function () {
    var genre = ctx.genre;
    quitterPartie(); TC.sauver();
    if (genre === 'carriere') { peindreCarriere(); TC.aller('carriere'); }
    else if (genre === 'ligne') TC.aller('ligne');
    else TC.aller('titre');
  });
  clic('bilanRetour', function () { quitterPartie(); TC.aller('titre'); });
  clic('bilanSuite', function () {
    quitterPartie();
    if (bilan.suite) ouvrirLecon(bilan.suite); else { peindreCarriere(); TC.aller('carriere'); }
  });
  clic('bilanRejouer', function () {
    var c = ctx;
    quitterPartie();
    if (c.genre === 'carriere') lancerNiveau(c.niv);
    else if (c.genre === 'libre') lancerLibre();
    else if (c.salon) lancerRecherche(false, c.salon, true);
    else lancerRecherche(false, null);
  });

  // Clavier dans les menus : Entrée ou Espace lancent le niveau de la leçon ; Échap referme la pause ;
  // le code d'un salon se tape aussi au clavier.
  TC.surTouche = function (e) {
    if (TC.ecran === 'lecon' && (e.code === 'Enter' || e.code === 'Space')) { TC.demarrerSon(); lancerNiveau(leconN); return true; }
    if (TC.ecran === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { fermerPause(); return true; }
    if (TC.ecran === 'code') {
      if (e.key === 'Backspace') { saisie = saisie.slice(0, -1); peindreSaisie(); return true; }
      var k = String(e.key || '').toUpperCase();
      if (k.length === 1 && ALPHABET.indexOf(k) >= 0) { taperCode(k); return true; }
    }
    return false;
  };
  var MENUS_MUSIQUE = { titre: 1, carriere: 1, lecon: 1, libre: 1, ligne: 1, salon: 1, code: 1, vestiaire: 1, options: 1 };
  TC.surEcran = function (nom) {
    if (nom !== 'lecon') arreterLecon();
    if (nom !== 'vestiaire' && S.M && S.M.essai) { S.finEssai(); if (!TC.jeu.M) S.camera('menu'); }
    if (MENUS_MUSIQUE[nom]) TC.musique('titre');
  };

  // La page se cache : pause (partie sur l'appareil), sauvegarde de la progression.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && TC.ecran === 'jeu' && TC.jeu.M && partie && partie.mode === 'local' && !window.JEL_APERCU) ouvrirPause();
  });
  JEL_SAVE.surFermeture(function () { if (TC.carriere) TC.sauver(); });

  TC.menus = {
    pause: ouvrirPause, bilan: bilan, peindreOptions: peindreOptions, lancerNiveau: lancerNiveau, modeDuCode: modeDuCode, codePourMode: codePourMode,
    initialiser: function () {
      partie = TC.partie = window.JEL_TR.creer({ sim: window.JEL_SIM, surEvenement: surEvenement });
      if (JEL_SAVE.existe(JEU)) TC.charger(JEL_SAVE.load(JEU));
      JEL_SAVE.boutonEffacer({ jeu: JEU, conteneur: $('optEffacer'), apres: function () { TC.carriere = false; TC.charger({ tc: { op: P.op } }); TC.aller('titre'); } });
      peindreOptions();
      return partie;
    },
  };
})();
