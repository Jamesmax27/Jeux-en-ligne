/*
 * 60-menus : écran titre, carte des 20 missions, briefing, partie contre des robots, partie en ligne
 * (partie rapide, partie créée ouverte à tous ou privée avec un code, « Rejoindre une partie » sans code,
 * difficulté des robots), salle d'attente, options, pause, bilan de fin de partie (survie comprise).
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D, O = RR.O, T = RR.T, $ = RR.$, montrer = RR.montrer, creer = RR.creer, vider = RR.vider, P = RR.P;
  var TR = RR.TR, SIM = RR.SIM, JEL_SAVE = window.JEL_SAVE, JEU = RR.JEU, MISSIONS = D.MISSIONS, CARTES = D.CARTES, SEC = D.SEC;
  var DEBUG = !!window.JEL_DEBUG;          // mode test (?debug=1 dans l'adresse du lanceur) : toutes les missions ouvertes
  var MODES = ['melee', 'melee4', 'duel', 'survie'];
  var partie = null;
  // La partie en cours ou la dernière jouée (salon : code de la partie créée ; ouvert : ouverte à tous).
  var ctx = { genre: '', mission: 0, mode: 'melee', niveau: 2, salon: null, ouvert: false };
  // Recherche en ligne. sorte : 'rapide', 'creer' (j'ai créé la partie : moi seul la lance), 'code' (j'entre avec
  // le code), 'rejoindre' (j'entre dans la plus ancienne partie ouverte) ; connu : mode et difficulté de la partie
  // connus (une partie où l'on entre prend ceux de son créateur) ; vu : j'ai été admis dans la salle (au moins
  // 2 pilotes) ; retour : on se retrouve dans la même partie après un bilan (« Rejouer ensemble »).
  var recherche = { sorte: 'rapide', salon: null, ouvert: false, retour: false, n: 1, max: 0, reste: 0, mode: 'melee', niveau: 2, connu: true, vu: false, essai: 0 };
  var saisie = '', briefN = 1, retourOptions = 'titre', minuterieBilan = 0, suite = 0;
  function aMode(m) { return typeof m === 'string' && Object.prototype.hasOwnProperty.call(SIM.modes, m) && MODES.indexOf(m) >= 0; }

  function clic(id, f) { $(id).addEventListener('click', function () { RR.demarrerSon(); RR.jouerSon('clic'); f(); }); }
  function ouvrirCarriere() {
    if (RR.carriere) return;
    RR.charger(JEL_SAVE.existe(JEU) ? JEL_SAVE.load(JEU) : { rr: { op: P.op } });
    RR.carriere = true;
  }
  function etoilesTexte(el, bits) {
    vider(el);
    [1, 2, 4].forEach(function (b) {
      if (bits & b) el.appendChild(document.createTextNode('★'));
      else el.appendChild(creer('i', '', '★'));
    });
  }
  function envDe(mi) { return D.ARENES[mi.ar].env; }

  // ------------------------------------------------------------------------------------------------
  // Lancer une partie
  // ------------------------------------------------------------------------------------------------
  function lancerMission(n) {
    var graine = RR.graineNeuve();
    ctx = { genre: 'mission', mission: n };
    partie.local({ graine: graine, config: O.configMission(n), camp: 0 });
  }
  function lancerLibre() {
    var graine = RR.graineNeuve(), choix = { mode: P.lib.mode, niveau: P.lib.niveau };
    if (P.lib.carte !== '*') choix.carte = P.lib.carte;
    ctx = { genre: 'libre', mission: 0, mode: P.lib.mode, niveau: P.lib.niveau, salon: null, ouvert: false };
    partie.local({ graine: graine, config: TR.configMode(SIM, choix, 1, graine), camp: 0 });
  }
  // Recherche en ligne. sorte : 'rapide' (même mode ; la difficulté est celle du premier pilote arrivé), 'creer'
  // (je crée la partie, ouverte à tous si o.ouvert, avec un code tiré ici ; moi seul la lance), 'code' (j'entre dans
  // la partie de ce code ; si son créateur s'en va, le pilote arrivé juste après lui prend la main),
  // 'rejoindre' (j'entre dans la plus ancienne partie ouverte : le serveur remplace le code envoyé par le sien).
  // o : { code, ouvert, retour, mode, niveau } (mode et difficulté : sinon ceux choisis sur l'écran « En ligne »).
  function chercherEnLigne(sorte, o) {
    o = o || {};
    clearTimeout(minuterieBilan);
    var mode = aMode(o.mode) ? o.mode : P.ligne, niveau = o.niveau >= 1 && o.niveau <= 3 ? o.niveau : P.niveau;
    recherche = { sorte: sorte, salon: null, ouvert: !!o.ouvert, retour: !!o.retour, n: 1, max: SIM.modes[mode].equipes.length, reste: 0,
      mode: mode, niveau: niveau, connu: sorte === 'rapide' || sorte === 'creer', vu: false, chef: false, essai: o.essai | 0 };
    var choix = { mode: mode, niveau: niveau };
    if (sorte === 'creer') { recherche.salon = o.code || TR.codeSalon(); choix.salon = recherche.salon; choix.creer = 1; choix.chef = 1; if (o.ouvert) choix.ouvert = 1; }
    else if (sorte === 'code') { recherche.salon = o.code; choix.salon = o.code; }
    else if (sorte === 'rejoindre') { choix.salon = TR.codeSalon(); choix.rejoindre = 1; }
    ctx = { genre: 'ligne', mission: 0, mode: mode, niveau: niveau, salon: recherche.salon, ouvert: recherche.ouvert };
    RR.aller('salon');
    peindreSalle();
    var graine = RR.graineNeuve();
    partie.chercher({ config: choix, repli: { graine: graine, config: TR.configMode(SIM, { mode: mode, niveau: niveau }, 1, graine), camp: 0 } });
  }
  // Salle d'attente : titre, mode et difficulté (partie rapide : le mode seul, la difficulté est celle du premier
  // pilote arrivé), code (créateur, ou partie dont on connaît le code), places, bouton « Lancer » (partie rapide, ou
  // créateur seulement, y compris celui qui a pris la main au départ du créateur ; dès 2 pilotes).
  function peindreSalle() {
    var r = recherche, chef = r.sorte === 'creer' || r.chef, rapide = r.sorte === 'rapide';
    $('salonTitre').textContent = T(rapide ? 'tr.recherche' : chef ? (r.ouvert ? 'tr.salleOuverte' : 'tr.sallePrivee') : 'tr.salle');
    var infos = $('trInfos');
    infos.textContent = !r.connu ? '' : rapide ? T('mode.' + r.mode) : T('mode.' + r.mode) + ' · ' + T('niveau.' + r.niveau);
    montrer(infos, r.connu);
    var code = !rapide && !!r.salon && (chef || r.vu);
    montrer('trCode', code); montrer('trCodeAide', code);
    $('trCode').textContent = code ? r.salon : '';
    $('trCodeAide').textContent = !code ? '' : T(chef ? (r.ouvert ? 'tr.codeAideOuverte' : 'tr.codeAide') : 'tr.codeAideInvite');
    var places = r.max || SIM.modes[r.mode].equipes.length, n = Math.min(r.n, places);
    $('trJoueurs').textContent = T(n > 1 ? 'tr.joueurs' : 'tr.joueur', { n: n, max: places });
    var z = $('trSieges');
    if (z.childElementCount !== places || z.dataset.n !== String(n)) {
      vider(z); z.dataset.n = String(n);
      for (var i = 0; i < places; i++) z.appendChild(creer('i', i < n ? 'pris' : ''));
    }
    var compte = '';
    if (partie && partie.mode === 'connexion') compte = T('tr.connexion');
    else if (rapide) compte = T('tr.compte', { n: Math.ceil(r.reste / 1000) });
    else if (chef && r.sorte !== 'creer') compte = T('tr.chefNouveau');
    else if (chef) compte = T(n > 1 ? 'tr.attenteChef' : 'tr.attenteSeul');
    else if (r.vu) compte = T('tr.attenteLancement');
    else compte = T('tr.connexion');
    $('trCompte').textContent = compte;
    var lancer = (rapide || chef) && n >= 2 && !(partie && partie.mode === 'connexion');
    montrer('trLancer', lancer);
    if (lancer) $('trLancer').textContent = T('tr.lancer', { n: n });
  }
  // Partie créée : le mode, la difficulté, le code de la salle et « tu es le créateur » (aussi quand on prend la main
  // au départ du créateur) arrivent avec l'annonce d'attente du lanceur, que le moteur ne transmet pas au jeu : on
  // les lit au passage (seulement depuis le lanceur, pendant l'attente).
  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent || RR.ecran !== 'salon' || !partie || partie.mode !== 'recherche') return;
    var d = ev.data;
    if (!d || d.type !== 'jel-tr' || d.etat !== 'attente') return;
    if (aMode(d.mode) && d.niveau >= 1 && d.niveau <= 3) { recherche.mode = d.mode; recherche.niveau = d.niveau | 0; recherche.connu = true; }
    if (TR.salonValide(d.salon)) { recherche.salon = d.salon; recherche.ouvert = d.ouvert === true; if (d.chef === true) recherche.chef = true; }
    if (Number.isInteger(d.max) && d.max >= 2) recherche.max = d.max;
    if (Number.isInteger(d.n) && d.n >= 1) { recherche.n = d.n; if (d.n >= 2) recherche.vu = true; }
    ctx.mode = recherche.mode; ctx.niveau = recherche.niveau; ctx.salon = recherche.salon; ctx.ouvert = recherche.ouvert;
    peindreSalle();
  });
  // Écran « En ligne » : mode, difficulté, message (aucune partie ouverte, partie fermée par son créateur).
  function ouvrirLigne(cleMessage, appelCreer) {
    peindreLigne();
    var m = $('trMessage');
    m.textContent = cleMessage ? T(cleMessage) : '';
    montrer(m, !!cleMessage);
    document.querySelectorAll('[data-tr="creer"]').forEach(function (b) { b.classList.toggle('appel', !!appelCreer); });
    RR.aller('ligne');
  }
  function ouvrirCreer() {
    $('creerInfos').textContent = T('mode.' + P.ligne) + ' · ' + T('niveau.' + P.niveau);
    RR.aller('creer');
    try { $('creerOuverte').focus({ preventScroll: true }); } catch (e) { /* rien */ }
  }
  function quitterPartie() {
    clearTimeout(minuterieBilan);
    try { partie.quitter(); } catch (e) { /* déjà arrêtée */ }
    RR.jeu.quitter();
    montrer('reseau', false);
  }

  // ------------------------------------------------------------------------------------------------
  // Événements du moteur temps réel
  // ------------------------------------------------------------------------------------------------
  function surEvenement(e) {
    if (e.type === 'recherche') {
      if (Number.isInteger(e.n) && e.n >= 1) { recherche.n = e.n; if (e.n >= 2) recherche.vu = true; }
      if (Number.isInteger(e.max) && e.max >= 2) recherche.max = e.max;
      recherche.reste = e.reste || 0;
      if (RR.ecran === 'salon') peindreSalle();
    } else if (e.type === 'connexion') {
      if (RR.ecran === 'salon') peindreSalle();
    } else if (e.type === 'debut') {
      clearTimeout(minuterieBilan);
      var enLigne = e.mode !== 'local';
      // Mode et difficulté de la partie qui commence (celle d'un créateur, du premier pilote arrivé en partie rapide,
      // ou la mienne contre des robots).
      var cf = partie.s && partie.s.config, voulu = ctx.niveau;
      if (ctx.genre === 'ligne' && cf && aMode(cf.mode)) { ctx.mode = cf.mode; ctx.niveau = cf.niveau >= 1 && cf.niveau <= 3 ? cf.niveau : 2; }
      RR.jeu.entrer({ genre: ctx.genre, mission: ctx.mission, enLigne: enLigne });
      if (ctx.genre === 'ligne' && enLigne && ctx.niveau !== voulu) RR.toast(T('tr.niveauPartie', { d: T('niveau.' + ctx.niveau) }), 'or', 5000);
      if (ctx.genre === 'ligne' && !enLigne && e.raison !== 'choix') RR.toast(T('tr.personne'), 'or', 5000);
      if (ctx.genre === 'ligne' && enLigne && !window.JEL_APERCU) P.stats.enLigne++;
    } else if (e.type === 'fin') {
      // On laisse voir la dernière explosion, puis le bilan.
      clearTimeout(minuterieBilan);
      var res = e.resultat;
      minuterieBilan = setTimeout(function () { bilan(res); }, 1700);
    } else if (e.type === 'salon') {
      var r = recherche, meme = { code: r.salon, ouvert: r.ouvert, retour: true, mode: r.mode, niveau: r.niveau, essai: r.essai + 1 };
      // « Rejouer ensemble » : entrer, sinon rouvrir ; au-delà de 4 essais (partie complète), on s'arrête.
      if (r.retour && r.essai >= 4) { RR.aller('code'); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = T('tr.codeInconnu'); }
      else if (e.raison === 'pris' && r.sorte === 'creer') {
        if (r.retour) chercherEnLigne('code', meme);                    // un autre l'a déjà rouverte : on y entre
        else chercherEnLigne('creer', { ouvert: r.ouvert });             // code déjà pris : on en tire un autre
      } else if (e.raison === 'inconnu' && r.retour && r.sorte === 'code' && !r.vu) chercherEnLigne('creer', meme);   // le premier revenu rouvre la partie
      else if (r.vu && r.sorte !== 'creer') ouvrirLigne('tr.fermee');      // le créateur est parti
      else if (r.sorte === 'rejoindre') ouvrirLigne('tr.aucune', true);    // aucune partie ouverte
      else { RR.aller('code'); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = T('tr.codeInconnu'); }
    } else if (e.type === 'reseau') {
      if (e.ok) montrer('reseau', false);
      else { $('reseauTexte').textContent = T(e.qui === 'moi' ? (e.fin ? 'reseau.fin' : 'reseau.moi') : 'reseau.autre'); montrer('reseau', true); }
    } else if (e.type === 'info') {
      var M = RR.jeu.M;
      if (e.code === 'coupe') { RR.toast(T('reseau.coupe'), 'or', 5000); if (M) M.info.enLigne = false; }
      else if (e.code === 'reconnecte') { RR.toast(T('reseau.retour'), 'vert'); montrer('reseau', false); if (M) M.info.enLigne = true; }
      else if (e.code === 'reprise') RR.jeu.recaler();
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Missions et briefing
  // ------------------------------------------------------------------------------------------------
  function peindreMissions() {
    var me = $('misEtoiles');
    vider(me);
    var s = creer('span', 'ico'); s.innerHTML = RR.icone('etoile'); s.style.color = 'var(--or)';
    me.appendChild(s);
    me.appendChild(document.createTextNode(T('missions.etoiles', { n: RR.etoilesTotal(), max: RR.etoilesMax() })));
    var z = $('misGrille');
    vider(z);
    MISSIONS.forEach(function (mi, i) {
      var n = i + 1, ouverte = n <= P.mission || DEBUG;
      var b = creer('button', 'mission env' + envDe(mi) + (ouverte ? '' : ' fermee') + (n === P.mission ? ' prochaine' : ''));
      b.appendChild(creer('span', 'num', String(n)));
      var ic = creer('span', 'ico'); ic.innerHTML = RR.icone(ouverte ? RR.ICONE_OBJECTIF[mi.ob] : 'cadenas');
      b.appendChild(ic);
      var et = creer('span', 'et'); etoilesTexte(et, P.et[n] | 0); b.appendChild(et);
      b.setAttribute('aria-label', T('missions.aria', { n: n, nom: T('mission.' + n), e: RR.bits(P.et[n]) }));
      b.disabled = !ouverte;
      if (ouverte) b.addEventListener('click', function () { RR.jouerSon('clic'); ouvrirBrief(n); });
      z.appendChild(b);
    });
    RR.aller('missions');
    var prochaine = z.querySelector('.prochaine');
    if (prochaine) try { prochaine.scrollIntoView({ block: 'center' }); prochaine.focus({ preventScroll: true }); } catch (e) { /* rien */ }
  }

  function defiTexte(d) { return T('defi.' + d[0] + (d[1] === 0 ? '0' : ''), { n: d[1] }); }
  function texteObjectif(mi) {
    var t = RR.duree(mi.du);
    if (mi.ob === D.OB_MANCHE) return T(mi.n === 1 ? 'obj.long.3' : 'obj.long.3n', { n: mi.n, t: t });
    return T('obj.long.' + mi.ob, { n: mi.n, t: t });
  }
  function ouvrirBrief(n) {
    briefN = n;
    var mi = MISSIONS[n - 1], bits = P.et[n] | 0, env = envDe(mi);
    $('briefTitre').textContent = T('brief.titre', { n: n, nom: T('mission.' + n) });
    $('briefLieu').textContent = T('arene.' + CARTES[mi.ar]);
    $('briefBut').textContent = texteObjectif(mi);
    var adv = !mi.rob.length ? T('brief.seul') : mi.chef ? (mi.rob.length > 1 ? T('brief.chefEscorte', { n: mi.rob.length - 1 }) : T('brief.chef')) : T(mi.rob.length > 1 ? 'brief.adv' : 'brief.adv1', { n: mi.rob.length });
    if (mi.vies) adv += ' ' + T('brief.vies', { n: mi.vies });
    if (mi.dz) adv += ' ' + T('brief.dangers.' + env);
    if (mi.cx) adv += ' ' + T('brief.caisses');
    $('briefAdv').textContent = adv;
    var l = $('briefDefis');
    vider(l);
    [[T('defi.reussir'), 1], [defiTexte(mi.e2), 2], [defiTexte(mi.e3), 4]].forEach(function (x) {
      l.appendChild(creer('li', bits & x[1] ? 'fait' : '', x[0]));
    });
    RR.aller('brief');
    try { dessinerBrief(n); } catch (e) { /* aperçu absent */ }
    try { $('briefGo').focus({ preventScroll: true }); } catch (e) { /* rien */ }
  }
  // Aperçu de l'arène : vue d'ensemble, hélicos à leur place de départ, anneaux et ballons.
  function dessinerBrief(n) {
    var cv = $('briefScene'), g = cv.getContext('2d'), W = cv.width, H = cv.height, mi = MISSIONS[n - 1];
    var s = new TR.Simulation(SIM, 1000 + n, O.configMission(n)), e = s.etat;
    var ar = RR.arene.batir(mi.ar), A = ar.A;
    g.setTransform(1, 0, 0, 1, 0, 0);
    RR.arene.fond(g, ar.env, A.W / 2, A.H / 2, W, H, 0.5, 0, A);
    var k = Math.min(W / A.W, H / A.H), ox = (W - A.W * k) / 2, oy = (H - A.H * k) / 2;
    g.save(); g.translate(ox, oy); g.scale(k, k);
    g.drawImage(ar.cv, 0, 0);
    var ob = e.ob, i;
    if (ob && ob.t === D.OB_ANNEAUX) for (i = ob.l.length - 1; i >= 0; i--) RR.objets.anneau(g, ob.l[i][0], ob.l[i][1], 0, i === 0);
    if (ob && ob.t === D.OB_BALLONS) for (i = 0; i < ob.l.length; i++) RR.objets.ballon(g, ob.l[i][0], ob.l[i][1], i, 0);
    g.restore();
    for (var c = e.n - 1; c >= 0; c--) {
      var h = e.h[c];
      g.save(); g.translate(ox + h.x / D.F * k, oy + h.y / D.F * k); g.scale(0.62, 0.62);
      RR.objets.helico(g, 0, 0, { co: RR.couleur(c, h.ta), fa: h.fa, t: 0.3 * c, chef: h.ta });
      g.restore();
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Partie contre des robots (choix libres)
  // ------------------------------------------------------------------------------------------------
  function bouton(texte, choisi, f) {
    var b = creer('button', 'btn' + (choisi ? ' choisi' : ''), texte);
    b.setAttribute('aria-pressed', choisi ? 'true' : 'false');
    b.addEventListener('click', function () { RR.jouerSon('clic'); f(); });
    return b;
  }
  function peindreLibre() {
    var zm = $('libModes'), zc = $('libCartes'), zn = $('libNiveaux');
    vider(zm); vider(zc); vider(zn);
    MODES.forEach(function (m) { zm.appendChild(bouton(T('mode.' + m), P.lib.mode === m, function () { P.lib.mode = m; peindreLibre(); })); });
    ['*'].concat(CARTES).forEach(function (c) { zc.appendChild(bouton(c === '*' ? T('arene.hasard') : T('arene.' + c), P.lib.carte === c, function () { P.lib.carte = c; peindreLibre(); })); });
    [1, 2, 3].forEach(function (v) { zn.appendChild(bouton(T('niveau.' + v), P.lib.niveau === v, function () { P.lib.niveau = v; peindreLibre(); })); });
    $('libNote').textContent = noteMode(P.lib.mode, P.lib.niveau, false);
  }
  // Explication sous les choix : règles du mode, record de survie de cette difficulté.
  function noteMode(mode, niveau, enLigne) {
    if (mode === 'survie') return T(enLigne ? 'tr.noteSurvie' : 'libre.noteSurvie') + (P.records[niveau] ? ' ' + T('tr.record', { n: P.records[niveau] }) : '');
    return enLigne ? T('tr.note') : '';
  }
  function peindreLigne() {
    document.querySelectorAll('[data-act="trMode"]').forEach(function (b) {
      var oui = b.getAttribute('data-v') === P.ligne;
      b.classList.toggle('choisi', oui);
      b.setAttribute('aria-pressed', oui ? 'true' : 'false');
    });
    document.querySelectorAll('[data-act="trNiveau"]').forEach(function (b) {
      var oui = Number(b.getAttribute('data-v')) === P.niveau;
      b.classList.toggle('choisi', oui);
      b.setAttribute('aria-pressed', oui ? 'true' : 'false');
    });
    $('trNote').textContent = noteMode(P.ligne, P.niveau, true);
  }

  // ------------------------------------------------------------------------------------------------
  // Code de salon (pavé de touches, aucun texte libre)
  // ------------------------------------------------------------------------------------------------
  function peindreSaisie() { $('trSaisie').textContent = (saisie + '····').slice(0, 4); }
  function taperCode(c) {
    if (saisie.length >= 4) return;
    RR.jouerSon('clic');
    saisie += c;
    $('trCodeMessage').textContent = '';
    peindreSaisie();
    if (saisie.length === 4) { var code = saisie; setTimeout(function () { chercherEnLigne('code', { code: code }); }, 150); }
  }
  function effacerCode() { saisie = saisie.slice(0, -1); peindreSaisie(); }
  function ouvrirCode() { saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = ''; RR.aller('code'); }

  // ------------------------------------------------------------------------------------------------
  // Options et pause
  // ------------------------------------------------------------------------------------------------
  function peindreOptions() {
    var poser = function (id, cle, oui) {
      var b = $(id), s = b.querySelector('.txt');
      if (!s) { s = creer('span', 'txt'); b.appendChild(s); }
      s.textContent = T(cle) + RR.deuxPoints() + T(oui ? 'oui' : 'non');
      b.setAttribute('aria-pressed', oui ? 'true' : 'false');
    };
    poser('optSon', 'options.son', P.op.son); poser('optMusique', 'options.musique', P.op.musique); poser('optVibre', 'options.vibre', P.op.vibre);
    poser('pauseSon', 'options.son', P.op.son); poser('pauseMusique', 'options.musique', P.op.musique);
    $('optSon').setAttribute('data-icone', P.op.son ? 'son' : 'muet'); $('pauseSon').setAttribute('data-icone', P.op.son ? 'son' : 'muet');
    RR.poserIcones($('options')); RR.poserIcones($('pause'));
    RR.reglerSon();
  }
  function enLigne() { return partie && (partie.mode === 'en-ligne' || partie.mode === 'connexion'); }
  function ouvrirPause() {
    if (!RR.jeu.M || RR.ecran !== 'jeu') return;
    RR.jeu.lacherTout();
    if (!enLigne()) { try { partie.pause(true); } catch (e) { /* rien */ } }
    $('pauseNote').textContent = enLigne() ? T('pause.enLigne') : '';
    peindreOptions();
    RR.aller('pause');
    try { $('b-reprendre').focus({ preventScroll: true }); } catch (e) { /* rien */ }
  }
  function fermerPause() {
    try { partie.pause(false); } catch (e) { /* rien */ }
    RR.aller('jeu');
  }

  // ------------------------------------------------------------------------------------------------
  // Bilan de fin de partie : les robots sont révélés
  // ------------------------------------------------------------------------------------------------
  // Même règle que la simulation (défis des 2e et 3e étoiles).
  function defiReussi(e, d) {
    if (!d) return false;
    var h = e.h[0], v = d[1];
    if (d[0] === 'tps') return e.tf <= v * SEC;
    if (d[0] === 'chu') return h.Mo <= v;
    if (d[0] === 'aba') return h.K >= v;
    if (d[0] === 'roc') return h.roc <= v;
    if (d[0] === 'pv') return h.pv >= v;
    return false;
  }
  function nomDe(e, c, moi) { return c === moi ? T('toi') : RR.nomDe(c, RR.sorte(e, c)); }
  function fiche(e, c, place, moi, statut) {
    var h = e.h[c], d = creer('div', 'fiche' + (c === moi ? ' moi' : ''));
    d.appendChild(creer('span', 'place', String(place)));
    d.appendChild(RR.pastille(c, 26, RR.sorte(e, c)));
    var tx = creer('span', 'txt');
    tx.appendChild(creer('b', '', nomDe(e, c, moi) + (statut ? ' · ' + statut : '')));
    tx.appendChild(document.createTextNode(T('bilan.ligne', { k: h.K, m: h.Mo })));
    d.appendChild(tx);
    d.appendChild(creer('span', 'pts', T('bilan.points', { n: h.P })));
    return d;
  }
  function bilan(res) {
    var M = RR.jeu.M, e = partie.etat;
    if (!M || !e || !res) return;
    RR.jeu.lacherTout();
    var moi = M.camp, n = ctx.genre === 'mission' ? ctx.mission : 0, gagne, bitsPartie = 0, h = e.h[moi], eclat = null;
    var titre = $('bilanTitre'), sous = $('bilanSous'), liste = $('bilanListe'), manches = $('bilanManches'), defis = $('bilanDefis');
    vider(liste); vider(defis); manches.textContent = '';
    if (n) {
      var mi = MISSIONS[n - 1];
      gagne = !!res.reussi;
      if (gagne) bitsPartie = 1 | (defiReussi(e, mi.e2) ? 2 : 0) | (defiReussi(e, mi.e3) ? 4 : 0);
      var avant = P.et[n] | 0;
      P.et[n] = avant | bitsPartie;
      if (gagne && n >= P.mission) P.mission = Math.min(RR.MISSIONS + 1, n + 1);
      titre.textContent = T(gagne ? 'bilan.reussie' : 'bilan.ratee');
      var raison = '';
      if (!gagne) {
        if (!h.ok) raison = T('bilan.raison.vies');
        else if (mi.ob === D.OB_MANCHE) raison = T('bilan.raison.place', { n: mi.n });
        else raison = T('bilan.raison.temps');
      }
      sous.textContent = T('brief.titre', { n: n, nom: T('mission.' + n) }) + (raison ? ' — ' + raison : '');
      montrer('bilanEtoiles', true);
      etoilesTexte($('bilanEtoiles'), bitsPartie);
      [[T('defi.reussir'), 1], [defiTexte(mi.e2), 2], [defiTexte(mi.e3), 4]].forEach(function (x) {
        defis.appendChild(creer('li', bitsPartie & x[1] ? 'fait' : '', x[0]));
      });
      montrer('bilanDefis', true);
      if (e.n > 1) O.classement(e).forEach(function (c, i) { liste.appendChild(fiche(e, c, i + 1, moi, '')); });
      manches.textContent = T('bilan.stats', { t: RR.duree(e.tf / SEC), k: h.K, m: h.Mo, r: h.roc });
      if (bitsPartie && !window.JEL_APERCU) [1, 2, 4].forEach(function (b, i) { if (bitsPartie & b) setTimeout(function () { RR.jouerSon('etoile'); }, 500 + i * 260); });
    } else if (e.sv) {
      // Survie : l'équipe finit toujours par tomber ; la vague atteinte fait le score (record par difficulté).
      var v = Math.max(1, res.vague || e.sv.v), df = res.niveau >= 1 && res.niveau <= 3 ? res.niveau : e.sv.df;
      var record = !window.JEL_APERCU && v > (P.records[df] | 0);
      if (record) P.records[df] = v;
      gagne = false;
      titre.textContent = T('bilan.survie', { n: v });
      sous.textContent = T('bilan.survieSous', { k: res.abattus !== undefined ? res.abattus : e.sv.k, d: T('niveau.' + df) });
      montrer('bilanEtoiles', false); montrer('bilanDefis', false);
      var departS = M.ctlDepart || [];
      (res.classement || O.classement(e)).forEach(function (c, i) {
        var statut = c === moi ? '' : ctx.genre === 'ligne' ? (departS[c] ? T('bilan.robot') : e.ctl[c] ? T('bilan.parti') : T('bilan.joueur')) : T('bilan.allie');
        liste.appendChild(fiche(e, c, i + 1, moi, statut));
      });
      manches.textContent = record ? T('bilan.nouveauRecord') : T('bilan.record', { d: T('niveau.' + df), n: P.records[df] });
      eclat = record;                     // nouveau record : titre doré et fanfare
    } else {
      var cl = res.classement || O.classement(e), rang = cl.indexOf(moi) + 1;
      gagne = res.gagnant >= 0 && h.eq === res.gagnant;
      titre.textContent = T(gagne ? 'bilan.victoire' : res.gagnant < 0 && rang === 1 ? 'bilan.egalite' : 'bilan.place', { n: rang });
      sous.textContent = T('bilan.sur', { n: rang, max: e.n });
      montrer('bilanEtoiles', false); montrer('bilanDefis', false);
      var depart = M.ctlDepart || [];
      cl.forEach(function (c, i) {
        var statut = '';
        if (ctx.genre === 'ligne' && c !== moi) statut = depart[c] ? T('bilan.robot') : e.ctl[c] ? T('bilan.parti') : T('bilan.joueur');
        liste.appendChild(fiche(e, c, i + 1, moi, statut));
      });
      var l = [];
      e.rm.forEach(function (g, i) {
        l.push(T('bilan.manche', { n: i + 1, a: T('arene.' + CARTES[e.ar[i]]), g: g >= 0 ? nomDe(e, g, moi) : T('bilan.mancheEgale') }));
      });
      manches.textContent = l.join(' · ');
    }
    if (eclat === null) eclat = gagne;
    titre.className = eclat ? 'gagne' : 'perdu';
    // Boutons
    $('bilanRejouerTexte').textContent = T(ctx.genre === 'ligne' ? (ctx.salon ? 'bilan.ensemble' : 'bilan.rejouerLigne') : 'bilan.rejouer');
    suite = n && gagne && n < RR.MISSIONS ? n + 1 : 0;
    montrer('bilanSuite', !!n);
    $('bilanSuiteTexte').textContent = T(suite ? 'bilan.suivante' : 'bilan.missions');
    RR.aller('bilan');
    $('bilan').scrollTop = 0;
    RR.jouerSon(eclat ? 'victoire' : 'defaite');
    RR.musique(null);
    if (window.JEL_APERCU) return;
    P.stats.parties++;
    if (gagne) P.stats.gagnees++;
    RR.sauver();
    // Suivi du site : fin de partie, puis « jeu terminé » quand les 20 missions sont réussies.
    var niveau = n || Math.min(P.mission, RR.MISSIONS);
    if (window.FMG) window.FMG.reportEnd({ completed: gagne, level: niveau });
    if (n && gagne && RR.toutFait()) { if (window.FMG) window.FMG.reportComplete({ stars: RR.etoilesTotal(), maxStars: RR.etoilesMax() }); }
    try { $(suite ? 'bilanSuite' : 'bilanRejouer').focus({ preventScroll: true }); } catch (er) { /* rien */ }
  }

  // ------------------------------------------------------------------------------------------------
  // Boutons
  // ------------------------------------------------------------------------------------------------
  function nouvelleCarriere() {
    RR.charger({ rr: { op: P.op } });
    RR.carriere = true;
    RR.sauver();
  }
  clic('bJouer', function () {
    JEL_SAVE.reprise({
      jeu: JEU,
      onContinuer: function (d) { RR.charger(d); RR.carriere = true; peindreOptions(); peindreMissions(); },
      onNouvelle: function () { nouvelleCarriere(); peindreMissions(); },
      // Sauvegarde effacée : on reste à l'écran titre, sans rien réécrire avant le prochain « Jouer ».
      onEffacer: function () { RR.carriere = false; RR.charger({ rr: { op: P.op } }); RR.aller('titre'); },
    });
  });
  clic('bEnLigne', function () { ouvrirCarriere(); ouvrirLigne(); });
  clic('bLibre', function () { ouvrirCarriere(); peindreLibre(); RR.aller('libre'); });
  clic('bOptions', function () { retourOptions = 'titre'; peindreOptions(); RR.aller('options'); });
  clic('misRetour', function () { RR.sauver(); RR.aller('titre'); });
  clic('briefRetour', function () { peindreMissions(); });
  clic('briefGo', function () { lancerMission(briefN); });
  clic('libRetour', function () { RR.sauver(); RR.aller('titre'); });
  clic('libGo', function () { RR.sauver(); lancerLibre(); });
  clic('trRetour', function () { RR.sauver(); RR.aller('titre'); });
  document.querySelectorAll('[data-act="trMode"]').forEach(function (b) {
    b.addEventListener('click', function () { RR.demarrerSon(); RR.jouerSon('clic'); if (aMode(b.getAttribute('data-v'))) P.ligne = b.getAttribute('data-v'); peindreLigne(); RR.sauver(); });
  });
  document.querySelectorAll('[data-act="trNiveau"]').forEach(function (b) {
    b.addEventListener('click', function () { RR.demarrerSon(); RR.jouerSon('clic'); var v = Number(b.getAttribute('data-v')); if (v >= 1 && v <= 3) P.niveau = v; peindreLigne(); RR.sauver(); });
  });
  document.querySelectorAll('[data-tr="chercher"]').forEach(function (b) { b.addEventListener('click', function () { RR.demarrerSon(); chercherEnLigne('rapide'); }); });
  document.querySelectorAll('[data-tr="creer"]').forEach(function (b) { b.addEventListener('click', function () { RR.demarrerSon(); RR.jouerSon('clic'); ouvrirCreer(); }); });
  document.querySelectorAll('[data-tr="entrer"]').forEach(function (b) { b.addEventListener('click', function () { RR.demarrerSon(); chercherEnLigne('rejoindre'); }); });
  document.querySelectorAll('[data-tr="rejoindre"]').forEach(function (b) { b.addEventListener('click', function () { RR.demarrerSon(); RR.jouerSon('clic'); ouvrirCode(); }); });
  clic('creerOuverte', function () { RR.sauver(); chercherEnLigne('creer', { ouvert: true }); });
  clic('creerPrivee', function () { RR.sauver(); chercherEnLigne('creer', { ouvert: false }); });
  clic('creerRetour', function () { ouvrirLigne(); });
  document.querySelectorAll('[data-tr="robot"]').forEach(function (b) { b.addEventListener('click', function () { RR.demarrerSon(); partie.jouerRobot(); }); });
  clic('trLancer', function () { partie.lancer(); });
  clic('trAnnuler', function () { try { partie.quitter(); } catch (e) { /* rien */ } ouvrirLigne(); });
  clic('trEffacer', effacerCode);
  clic('trCodeRetour', function () { ouvrirLigne(); });
  clic('optRetour', function () { RR.sauver(); RR.aller(retourOptions); });
  clic('optSon', function () { P.op.son = !P.op.son; peindreOptions(); RR.sauver(); });
  clic('optMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); RR.sauver(); });
  clic('optVibre', function () { P.op.vibre = !P.op.vibre; peindreOptions(); RR.vibrer(80); RR.sauver(); });
  clic('pauseSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('pauseMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('b-reprendre', fermerPause);
  clic('b-accueil', function () {
    var genre = ctx.genre;
    quitterPartie(); RR.sauver();
    if (genre === 'mission') peindreMissions(); else RR.aller('titre');
  });
  clic('bilanRetour', function () { quitterPartie(); RR.aller('titre'); });
  clic('bilanSuite', function () { quitterPartie(); if (suite) ouvrirBrief(suite); else peindreMissions(); });
  clic('bilanRejouer', function () {
    var c = ctx;
    quitterPartie();
    if (c.genre === 'mission') lancerMission(c.mission);
    else if (c.genre === 'libre') lancerLibre();
    else if (c.salon) chercherEnLigne('code', { code: c.salon, ouvert: c.ouvert, retour: true, mode: c.mode, niveau: c.niveau });
    else chercherEnLigne('rapide');
  });

  // Clavier dans les menus : code de salon, briefing, pause.
  RR.surTouche = function (e) {
    if (RR.ecran === 'code') {
      var k = (e.key || '').toUpperCase();
      if (k.length === 1 && TR.ALPHABET_SALON.indexOf(k) >= 0) { taperCode(k); return true; }
      if (e.code === 'Backspace') { effacerCode(); return true; }
      if (e.code === 'Escape') { ouvrirLigne(); return true; }
      return false;
    }
    if (RR.ecran === 'creer' && e.code === 'Escape') { ouvrirLigne(); return true; }
    if (RR.ecran === 'brief' && (e.code === 'Enter' || e.code === 'Space') && document.activeElement && document.activeElement.id !== 'briefRetour') { RR.demarrerSon(); lancerMission(briefN); return true; }
    if (RR.ecran === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { fermerPause(); return true; }
    return false;
  };
  RR.surEcran = function (nom) {
    if (nom === 'titre' || nom === 'missions' || nom === 'ligne' || nom === 'creer' || nom === 'libre' || nom === 'brief') RR.musique('titre');
  };

  // La page se cache : pause (partie sur l'appareil), sauvegarde de la progression.
  document.addEventListener('visibilitychange', function () { if (document.hidden && RR.ecran === 'jeu' && !enLigne() && !window.JEL_APERCU) ouvrirPause(); });
  JEL_SAVE.surFermeture(function () { if (RR.carriere) RR.sauver(); });

  RR.menus = {
    pause: ouvrirPause, bilan: bilan, peindreOptions: peindreOptions, lancerMission: lancerMission,
    initialiser: function () {
      partie = RR.partie = window.JEL_TR.creer({ sim: SIM, surEvenement: surEvenement });
      if (JEL_SAVE.existe(JEU)) RR.charger(JEL_SAVE.load(JEU));
      JEL_SAVE.boutonEffacer({ jeu: JEU, conteneur: $('optEffacer'), apres: function () { RR.carriere = false; RR.charger({ rr: { op: P.op } }); RR.aller('titre'); } });
      var pave = $('trPave');
      TR.ALPHABET_SALON.split('').forEach(function (c) {
        var b = creer('button', '', c);
        b.setAttribute('data-touche', c);
        b.addEventListener('click', function () { RR.demarrerSon(); taperCode(c); });
        pave.appendChild(b);
      });
      pave.appendChild($('trEffacer'));   // dans la grille : en paysage, il prend les deux cases libres de la dernière rangée
      RR.poserIcones(document);
      peindreOptions();
      return partie;
    },
  };
})();
