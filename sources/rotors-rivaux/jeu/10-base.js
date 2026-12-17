/*
 * Rotors Rivaux — le jeu (menus, salon en ligne, partie, bilan, sauvegarde).
 * Les fichiers de jeu/ sont recopiés à la suite dans le bloc rr-jeu par sources/rotors-rivaux/assembler.mjs.
 *
 * La simulation (bloc jel-sim) décide de tout ; ici on dessine l'état, on joue les sons et on envoie les
 * ordres du joueur par le moteur temps réel du site (JEL_TR) : seul sur l'appareil contre des robots, ou en
 * ligne de 2 à 8.
 *
 * 10-base : espace commun RR (textes, écrans, couleurs des hélicos, icônes, progression gardée par JEL_SAVE).
 */
(function () {
  'use strict';
  var RR = window.RR = window.RR || {};
  var I = window.JEL_I18N, SIM = window.JEL_SIM;
  var D = SIM.donnees;
  RR.JEU = 'rotors-rivaux';
  RR.SIM = SIM; RR.D = D; RR.O = SIM.outils; RR.TR = window.JEL_TR;

  function T(cle, v) { return I.t(cle, v); }
  function $(id) { return document.getElementById(id); }
  function montrer(id, oui) { var el = typeof id === 'string' ? $(id) : id; if (el) el.classList.toggle('cache', !oui); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function creer(balise, classe, texte) { var el = document.createElement(balise); if (classe) el.className = classe; if (texte !== undefined) el.textContent = texte; return el; }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  RR.deuxPoints = function () { var l = 'fr'; try { l = I.getLang(); } catch (e) { /* français */ } return l === 'fr' ? ' : ' : ': '; };
  RR.T = T; RR.$ = $; RR.montrer = montrer; RR.borne = borne; RR.creer = creer; RR.vider = vider;
  // Durée en secondes -> « 1:05 ».
  RR.duree = function (s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };

  // Sons : le module 40-son peut manquer ou échouer sans arrêter le jeu.
  RR.jouerSon = function (nom, o) { try { if (RR.son) RR.son.jouer(nom, o); } catch (e) { /* silencieux */ } };
  RR.musique = function (nom) { try { if (RR.son) RR.son.musique(nom); } catch (e) { /* silencieux */ } };
  RR.demarrerSon = function () { try { if (RR.son) RR.son.demarrer(); } catch (e) { /* silencieux */ } };

  // --- Couleurs et noms des hélicos (camp 0 à 7) -------------------------------------------------
  // Le moteur ne transporte pas de pseudo : un hélico se nomme par sa couleur.
  RR.COULEURS = [
    { c: '#ef4b3f', f: '#a8231c', l: '#ff9a8e' },   // rouge
    { c: '#3d8bff', f: '#1d4fb3', l: '#9cc7ff' },   // bleu
    { c: '#ffcc2e', f: '#c08a00', l: '#fff0a6' },   // jaune
    { c: '#38c46a', f: '#1a7d3e', l: '#a5f0bf' },   // vert
    { c: '#a25cff', f: '#5d23b5', l: '#d6b8ff' },   // violet
    { c: '#ff8a2a', f: '#b9520a', l: '#ffc48f' },   // orange
    { c: '#ff6fb5', f: '#b52d70', l: '#ffc0df' },   // rose
    { c: '#22d0cf', f: '#0d8584', l: '#a6f4f2' },   // turquoise
  ];
  RR.CHEF = { c: '#5b6474', f: '#2b313c', l: '#aeb6c4' };
  // Survie : les robots ennemis sont violets (les pilotes de l'équipe : rouge, bleu, jaune, vert), leur chef gris.
  RR.ENNEMI = { c: '#8a5cf0', f: '#4a2a99', l: '#cbb6ff' };
  RR.nomCamp = function (c) { return T('couleur.' + (c % 8)); };
  // Sorte d'un hélico pour ses couleurs et son nom : 1 chef, 'ennemi' robot ennemi de la survie, 0 un camp.
  RR.sorte = function (e, c) { var h = e && e.h ? e.h[c] : null; return !h ? 0 : h.ta ? 1 : h.en ? 'ennemi' : 0; };
  RR.couleur = function (c, k) { return k === 'ennemi' ? RR.ENNEMI : k ? RR.CHEF : RR.COULEURS[(c | 0) % 8]; };
  RR.nomDe = function (c, k) { return k === 'ennemi' ? T('robotEnnemi') : k ? T('chef') : RR.nomCamp(c); };
  // Petite pastille ronde de la couleur d'un hélico (canvas, sans texte).
  RR.pastille = function (c, taille, chef) {
    var cv = creer('canvas', 'pastille'), r = window.devicePixelRatio || 1, t = taille || 18;
    cv.width = cv.height = Math.round(t * r); cv.style.width = cv.style.height = t + 'px';
    try {
      var g = cv.getContext('2d'), co = RR.couleur(c, chef);
      g.scale(r, r);
      g.beginPath(); g.arc(t / 2, t / 2, t / 2 - 1.5, 0, Math.PI * 2);
      g.fillStyle = co.c; g.fill(); g.lineWidth = 2; g.strokeStyle = '#0b1220'; g.stroke();
      g.beginPath(); g.arc(t / 2 - t * 0.12, t / 2 - t * 0.14, t * 0.16, 0, Math.PI * 2); g.fillStyle = 'rgba(255,255,255,.55)'; g.fill();
    } catch (e) { /* rien */ }
    return cv;
  };
  RR.etiquette = function (c, taille, chef) {
    var s = creer('span', 'qui');
    s.appendChild(RR.pastille(c, taille || 16, chef));
    s.appendChild(creer('b', '', RR.nomDe(c, chef)));
    return s;
  };

  // --- Icônes (SVG en ligne, posées par innerHTML) ---------------------------------------------
  var P0 = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">';
  var ICONES = {
    jouer: '<path d="M7 4l13 8-13 8z" fill="currentColor"/>',
    joueurs: '<circle cx="8" cy="8" r="3.2"/><circle cx="16.5" cy="9" r="2.8"/><path d="M2.5 20c.6-4 2.8-6 5.5-6s4.9 2 5.5 6M13.5 15.5c.9-1 1.9-1.5 3-1.5 2.3 0 4 1.6 4.6 5"/>',
    robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4M9 13h.01M15 13h.01M9.5 16.5h5"/><circle cx="12" cy="3.5" r="1.2" fill="currentColor"/>',
    son: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.5 4.5 0 010 6M18 6.5a8 8 0 010 11"/>',
    muet: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    musique: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.6" fill="currentColor"/><circle cx="17.5" cy="16" r="2.6" fill="currentColor"/>',
    vibre: '<rect x="8" y="3.5" width="8" height="17" rx="2"/><path d="M4 8v8M20 8v8"/>',
    retour: '<path d="M15 5l-7 7 7 7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    cadenas: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 018 0v3"/>',
    pause: '<path d="M8.5 5v14M15.5 5v14" stroke-width="3.4"/>',
    maison: '<path d="M4 11.5L12 4.5l8 7M6.5 10v9.5h11V10"/>',
    rejouer: '<path d="M19.5 12a7.5 7.5 0 11-2.2-5.3M19.5 4.5v4.5H15"/>',
    tir: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4"/>',
    roquette: '<path d="M4 15.5l9-9c2.5-2.5 5.5-3 7-3-.1 1.5-.6 4.5-3.1 7l-9 9z" fill="currentColor" stroke-width="1.6"/><path d="M6.5 13l-3.5-.5 2.5-3h3.5M11 17.5l.5 3.5 3-2.5v-3.5" stroke-width="1.8"/>',
    mine: '<circle cx="12" cy="13" r="6" fill="currentColor"/><path d="M12 3.5v3.5M12 19v2M3.5 13h2.5M18 13h2.5M6 7l1.8 1.8M18 7l-1.8 1.8"/>',
    triple: '<path d="M3 12h15M3 12l14-6M3 12l14 6M18 12l-2.5-2.5M18 12l-2.5 2.5"/>',
    bouclier: '<path d="M12 3l7.5 3v5.5c0 5-3.4 8.3-7.5 9.5-4.1-1.2-7.5-4.5-7.5-9.5V6z" fill="currentColor" fill-opacity=".25"/>',
    turbo: '<path d="M13.5 2.5L5 13.5h6l-1.5 8L18 10.5h-6z" fill="currentColor" stroke-width="1.8"/>',
    anneau: '<ellipse cx="13" cy="12" rx="4.2" ry="8.5" stroke-width="2.6"/><path d="M2 12h19M17.5 8.5L21 12l-3.5 3.5"/>',
    ballon: '<ellipse cx="12" cy="9.5" rx="6" ry="7" fill="currentColor" fill-opacity=".3"/><path d="M12 16.5l-1 2.5h2zM12 19c0 1.5-1.5 2-1 3.5"/>',
    couronne: '<path d="M3.5 17.5l-1-10 5.5 4L12 4l4 7.5 5.5-4-1 10z" fill="currentColor" fill-opacity=".3"/><path d="M4 20.5h16"/>',
    cible: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
    sablier: '<path d="M6.5 3h11M6.5 21h11M7.5 3c0 5 9 6 9 9s-9 4-9 9M16.5 3c0 5-9 6-9 9s9 4 9 9"/>',
    chef: '<path d="M2.5 12.5c1.5-3 4.5-4 8-4h4.5c2.5 0 4.5 1.5 6 4-1.5 2.5-3.5 4-6 4H10.5c-3.5 0-6.5-1-8-4z" fill="currentColor" fill-opacity=".3"/><path d="M12 8.5V5.5M5 5.5h14M8 16.5l-1.5 3M16 16.5l1.5 3"/>',
    helico: '<path d="M4.5 13c0-3 3-5 7-5h3c3 0 5.5 2 5.5 4.5S17.5 16 14.5 16h-6C6 16 4.5 15 4.5 13z" fill="currentColor"/><path d="M12 8V5.5M5 5.5h14M2 12h3M9 19.5h8M10 16.5l-1 3M16 16.5l1 3"/>',
    etoile: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/>',
    roche: '<path d="M3 19l3.5-8 4-3 3 2 3-4 4.5 6 1 7z" fill="currentColor" fill-opacity=".35"/>',
    glacon: '<path d="M4 4h16M7 4l2.5 13L12 4M12 4l2 9 2.5-9M16.5 4l1.5 6 1-6"/>',
    eclair: '<path d="M13.5 2.5L5 13.5h6l-1.5 8L18 10.5h-6z" fill="currentColor" stroke-width="1.8"/>',
    feu: '<path d="M12 21.5c-4 0-6.5-2.6-6.5-6 0-4 4-6 3.5-11 3 1.5 6 5 5.5 8.5 1-.6 1.6-1.8 1.8-3 1.4 1.4 2.2 3.4 2.2 5.5 0 3.4-2.5 6-6.5 6z" fill="currentColor" fill-opacity=".35"/>',
  };
  RR.icone = function (nom) { return ICONES[nom] ? P0 + ICONES[nom] + '</svg>' : ''; };
  RR.poserIcones = function (racine) {
    var l = (racine || document).querySelectorAll('[data-icone]');
    for (var i = 0; i < l.length; i++) {
      var el = l[i], s = el.querySelector('.ico');
      if (!s) { s = creer('span', 'ico'); el.insertBefore(s, el.firstChild); }
      s.innerHTML = RR.icone(el.getAttribute('data-icone'));
    }
  };
  // Icône d'un bonus (B_*) et d'un objectif de mission (OB_*).
  RR.ICONE_BONUS = [null, 'roquette', 'mine', 'triple', 'bouclier', 'turbo'];
  RR.ICONE_OBJECTIF = [null, 'anneau', 'ballon', 'couronne', 'cible', 'sablier', 'chef'];

  // --- Toasts --------------------------------------------------------------------------------
  RR.toast = function (texte, classe, ms) {
    var z = $('toasts');
    if (!z) return;
    var d = creer('div', 'toast' + (classe ? ' ' + classe : ''), texte);
    z.appendChild(d);
    while (z.children.length > 3) z.removeChild(z.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, ms || 2600);
  };

  // --- Écrans ----------------------------------------------------------------------------------
  var ECRANS = ['titre', 'missions', 'brief', 'libre', 'ligne', 'creer', 'salon', 'code', 'options', 'pause', 'bilan'];
  RR.ecran = '';
  RR.aller = function (nom) {
    RR.ecran = nom;
    ECRANS.forEach(function (e) { montrer(e, e === nom); });
    var enJeu = nom === 'jeu';
    montrer('hud', enJeu || nom === 'pause');
    document.body.classList.toggle('en-jeu', enJeu);
    if (RR.surEcran) RR.surEcran(nom);
  };

  // --- Progression (gardée par JEL_SAVE : niveau = prochaine mission, score = étoiles) ------------
  var MISSIONS = D.MISSIONS.length;          // 20
  var P = RR.P = {
    mission: 1,                       // prochaine mission (1 à 20 ; 21 = toutes réussies)
    et: [],                           // étoiles de chaque mission (bits 1 = réussie, 2 = défi 1, 4 = défi 2)
    op: { son: true, musique: true, vibre: true },
    lib: { mode: 'melee', carte: '*', niveau: 2 },
    ligne: 'melee',
    niveau: 2,                        // difficulté en ligne (robots : 1 facile, 2 moyen, 3 difficile)
    records: [0, 0, 0, 0],            // survie : meilleure vague atteinte, par difficulté (1 à 3)
    stats: { parties: 0, gagnees: 0, enLigne: 0, abattus: 0 },
  };
  RR.MISSIONS = MISSIONS;
  RR.carriere = false;                // vrai une fois un menu de jeu ouvert : on peut alors écrire la sauvegarde
  RR.charger = function (d) {
    d = d || {};
    var q = d.rr || {};
    P.mission = borne((q.mission || d.niveau || 1) | 0, 1, MISSIONS + 1);
    P.et = [];
    for (var i = 1; i <= MISSIONS; i++) P.et[i] = q.et && q.et[i] ? q.et[i] & 7 : 0;
    Object.keys(P.op).forEach(function (k) { if (q.op && q.op[k] !== undefined) P.op[k] = !!q.op[k]; });
    if (q.lib) {
      if (SIM.modes[q.lib.mode]) P.lib.mode = q.lib.mode;
      if (q.lib.carte === '*' || D.CARTES.indexOf(q.lib.carte) >= 0) P.lib.carte = q.lib.carte;
      if (q.lib.niveau >= 1 && q.lib.niveau <= 3) P.lib.niveau = q.lib.niveau | 0;
    }
    if (SIM.modes[q.ligne]) P.ligne = q.ligne;
    if (q.niveau >= 1 && q.niveau <= 3) P.niveau = q.niveau | 0;
    for (var r = 1; r <= 3; r++) P.records[r] = q.records && q.records[r] > 0 ? Math.min(9999, q.records[r] | 0) : 0;
    Object.keys(P.stats).forEach(function (k) { if (q.stats && q.stats[k] !== undefined) P.stats[k] = q.stats[k] | 0; });
  };
  RR.sauver = function () {
    if (!RR.carriere) return;
    try {
      window.JEL_SAVE.save(RR.JEU, { niveau: Math.min(P.mission, MISSIONS), score: RR.etoilesTotal(), options: { son: P.op.son, musique: P.op.musique },
        rr: { mission: P.mission, et: P.et, op: P.op, lib: P.lib, ligne: P.ligne, niveau: P.niveau, records: P.records, stats: P.stats } });
    } catch (e) { /* sans stockage : la partie continue */ }
  };
  function bits(x) { x = x | 0; return (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1); }
  RR.bits = bits;
  RR.etoilesTotal = function () { var s = 0; for (var i = 1; i <= MISSIONS; i++) s += bits(P.et[i]); return s; };
  RR.etoilesMax = function () { return MISSIONS * 3; };
  RR.toutFait = function () { for (var i = 1; i <= MISSIONS; i++) if (!(P.et[i] & 1)) return false; return true; };

  RR.graineNeuve = function () { return (Math.floor(Math.random() * 4294967295) + 1) >>> 0; };
  RR.vibrer = function (ms) { try { if (P.op.vibre && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* rien */ } };
  RR.reglerSon = function () { try { if (RR.son) RR.son.regler({ son: P.op.son, musique: P.op.musique }); } catch (e) { /* rien */ } };
})();
