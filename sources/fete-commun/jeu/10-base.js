/*
 * Jeux de fête (Jardin des Couleurs, Comètes Rebondissantes, Banquise en Miettes) — enveloppe commune.
 * Les fichiers jeu/ de sources/fete-commun/ et de sources/<id>/ sont recopiés à la suite (dans l'ordre de
 * leur numéro) dans le bloc fete-jeu par sources/fete-commun/assembler.mjs. Voir docs/cadrage-jeux-de-fete.md.
 *
 * La simulation (bloc jel-sim) décide de tout. Ici on dessine l'état à une heure d'affichage lissée, on joue
 * les sons et on envoie les ordres du joueur par le moteur temps réel du site (JEL_TR) : seul sur l'appareil
 * contre des robots, ou en ligne jusqu'à 8.
 *
 * Ce qui change d'un jeu à l'autre est dans F.regles (30-regles du jeu), F.scene (20-scene) et F.lecons.
 * Champs d'état communs aux trois simulations : ph (0 compte à rebours, 1 jeu, 2 entre deux manches,
 * 3 fin), man (manche, à partir de 0), nm (nombre de manches), tf et tE (ticks de fin de phase et de manche),
 * n et nc (jardiniers, pingouins ou robots en jeu), nt (équipes), ac, eq (équipe de chaque camp), niv.
 *
 * 10-base : espace commun F (textes, écrans, couleurs, noms, progression gardée par JEL_SAVE).
 */
(function () {
  'use strict';
  var F = window.FETE = window.FETE || {};
  var I = window.JEL_I18N, SIM = window.JEL_SIM;
  F.JEU = document.documentElement.getAttribute('data-jeu') || 'jeu';
  F.SIM = SIM; F.O = SIM.outils; F.TR = window.JEL_TR; F.T3 = window.THREE;
  var O = F.O;

  function T(cle, v) { return I.t(cle, v); }
  function $(id) { return document.getElementById(id); }
  function montrer(id, oui) { var el = typeof id === 'string' ? $(id) : id; if (el) el.classList.toggle('hidden', !oui); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function creer(balise, classe, texte) { var el = document.createElement(balise); if (classe) el.className = classe; if (texte !== undefined) el.textContent = texte; return el; }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  F.T = T; F.$ = $; F.montrer = montrer; F.borne = borne; F.creer = creer; F.vider = vider;
  F.nombre = function (n) { try { return I.nombre ? I.nombre(n) : String(n); } catch (e) { return String(n); } };

  // Sons : le module 40-son peut manquer ou échouer sans arrêter le jeu.
  F.jouerSon = function (nom, o) { try { if (F.son) F.son.jouer(nom, o); } catch (e) { /* silencieux */ } };
  F.musique = function (nom) { try { if (F.son) F.son.musique(nom); } catch (e) { /* silencieux */ } };
  F.demarrerSon = function () { try { if (F.son) F.son.demarrer(); } catch (e) { /* silencieux */ } };

  // --- Couleurs : une par équipe (chacun pour soi : une par joueur) -------------------------------
  F.COULEURS = [0x3d8bff, 0xff4f5e, 0x3fcf5e, 0xffc533, 0xa463f2, 0xff8a2a, 0xff6fcf, 0x22c7c0];
  F.css = function (hex) { return '#' + ('00000' + (hex >>> 0).toString(16)).slice(-6); };
  F.couleur = function (e, c) { return F.COULEURS[e.eq[c] & 7]; };
  F.couleurEquipe = function (t) { return F.COULEURS[t & 7]; };

  // --- Écrans ------------------------------------------------------------------------------------
  var ECRANS = ['titre', 'carriere', 'lecon', 'libre', 'ligne', 'salon', 'code', 'options', 'pause', 'bilan', 'erreur'];
  F.ecran = '';
  F.aller = function (nom) {
    F.ecran = nom;
    ECRANS.forEach(function (e) { montrer(e, e === nom); });
    var enJeu = nom === 'jeu' || nom === 'pause';
    montrer('hud', enJeu);
    montrer('zoneJeu', nom === 'jeu');
    if (!enJeu) { montrer('entracte', false); montrer('choix', false); montrer('clavier', false); }
    document.body.classList.toggle('en-jeu', enJeu);
    if (F.surEcran) F.surEcran(nom);
  };

  // --- Progression (JEL_SAVE : niveau = prochain niveau de la carrière, score = étoiles) ----------
  var NIV = O.NIVEAUX.length;
  F.NIV = NIV;
  var MODES_JEU = F.MODES = O.MODES_MENU || O.MODES;   // modes proposés par les menus
  var MODE0 = MODES_JEU[0];
  var P = F.P = {
    niv: 1,                                   // prochain niveau de la carrière (1 à 20, 21 = tout est fait)
    et: [],                                   // étoiles de chaque niveau (bits 1 victoire, 2 et 4 défis)
    op: { son: true, musique: true, vibre: true },   // et « fleches » si le jeu laisse choisir (45-manette)
    lib: { mode: MODE0, niveau: 2 },
    prive: { mode: MODE0, niveau: 2 },
    vus: {},                                  // conseils déjà montrés
    stats: { parties: 0, gagnees: 0, enLigne: 0, record: 0 },
  };
  F.carriere = false;                         // vrai une fois « Jouer » touché : on peut alors écrire la sauvegarde
  function reglagesSurs(r) {
    r = r || {};
    return { mode: MODES_JEU.indexOf(r.mode) >= 0 ? r.mode : MODE0, niveau: borne((r.niveau | 0) || 2, 1, 3) };
  }
  F.charger = function (d) {
    d = d || {};
    var q = d.fe || {};
    P.niv = borne((q.niv || d.niveau || 1) | 0, 1, NIV + 1);
    P.et = [];
    for (var i = 1; i <= NIV; i++) P.et[i] = q.et && q.et[i] ? q.et[i] & 7 : 0;
    Object.keys(P.op).forEach(function (k) { if (q.op && q.op[k] !== undefined) P.op[k] = !!q.op[k]; });
    P.lib = reglagesSurs(q.lib);
    P.prive = reglagesSurs(q.prive);
    P.vus = q.vus && typeof q.vus === 'object' ? q.vus : {};
    Object.keys(P.stats).forEach(function (k) { if (q.stats && q.stats[k] !== undefined) P.stats[k] = q.stats[k] | 0; });
    if (F.manette) F.manette.reglerCommandes();   // doigt ou flèches : le choix gardé par le joueur
  };
  F.sauver = function () {
    if (!F.carriere) return;
    try {
      window.JEL_SAVE.save(F.JEU, { niveau: Math.min(P.niv, NIV), score: F.etoilesTotal(), options: { son: P.op.son, musique: P.op.musique },
        fe: { niv: P.niv, et: P.et, op: P.op, lib: P.lib, prive: P.prive, vus: P.vus, stats: P.stats } });
    } catch (e) { /* sans stockage : la partie continue */ }
  };
  function bits(x) { x = x | 0; return (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1); }
  F.bits = bits;
  F.etoilesTotal = function () { var s = 0; for (var i = 1; i <= NIV; i++) s += bits(P.et[i]); return s; };
  F.etoilesMax = function () { return NIV * 3; };
  F.toutFait = function () { for (var i = 1; i <= NIV; i++) if (!(P.et[i] & 1)) return false; return true; };

  // --- Noms ----------------------------------------------------------------------------------------
  // Pendant la partie, chacun n'est qu'une couleur (on ne sait pas qui est un robot) ; « Toi » pour soi.
  // En chacun pour soi, la couleur d'un camp est celle de son équipe (une équipe par joueur).
  // Jeu avec pseudos (F.regles.pseudos, jeu/52-noms.js) : le pseudo, ou le prénom inventé d'un robot.
  F.nomCamp = function (e, c, moi) {
    if (c === moi) return T('nom.toi');
    var nm = F.noms && F.noms.actif() ? F.noms.nom(c) : '';
    return nm || T('couleur.' + (e.eq[c] & 7));
  };
  F.nomEquipe = function (e, t) { return e.nt === e.n ? T('couleur.' + (t & 7)) : T('equipe.' + (t & 7)); };
  // Au bilan, on dévoile qui était un robot (en ligne) ou un vrai joueur.
  F.quiEst = function (e, c, moi, enLigne) {
    if (c === moi) return '';
    if (!enLigne) return T('nom.robot');
    return e.ctl && e.ctl[c] > 0 ? T('nom.robot') : T('nom.joueur');
  };

  F.graineNeuve = function () { return (Math.floor(Math.random() * 4294967294) + 1) >>> 0; };
  F.vibrer = function (ms) { try { if (P.op.vibre && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* rien */ } };
  F.reglerSon = function () { try { if (F.son) F.son.regler({ son: P.op.son, musique: P.op.musique }); } catch (e) { /* rien */ } };
  F.duree = function (ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); };
  // Hasard du dessin (jamais celui de la simulation) : stable pour un objet donné.
  F.hash = function (n) { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
  F.lisse = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
})();
