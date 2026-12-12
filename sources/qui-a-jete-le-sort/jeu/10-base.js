/*
 * Qui a jeté le sort ? — le jeu (menus, salon en ligne, partie, réunion, sauvegarde).
 * Les fichiers de jeu/ sont recopiés à la suite dans le bloc qjs-jeu par sources/qui-a-jete-le-sort/assembler.mjs.
 *
 * La simulation (bloc jel-sim) décide de tout ; ici on lit ce que le joueur a le droit de savoir (QJS.vue),
 * on dessine, et on envoie des ordres par le moteur temps réel du site (JEL_TR) : seul sur l'appareil contre
 * des robots, ou en ligne de 2 à 8.
 *
 * 10-base : espace commun QJS (textes, écrans, progression gardée par JEL_SAVE).
 */
(function () {
  'use strict';
  var QJS = window.QJS = window.QJS || {};
  var I = window.JEL_I18N, SIM = window.JEL_SIM;
  var D = SIM.donnees;
  QJS.JEU = 'qui-a-jete-le-sort';
  QJS.SIM = SIM; QJS.D = D; QJS.O = SIM.outils; QJS.TR = window.JEL_TR;

  function T(cle, v) { return I.t(cle, v); }
  function $(id) { return document.getElementById(id); }
  function montrer(id, oui) { var el = typeof id === 'string' ? $(id) : id; if (el) el.classList.toggle('hidden', !oui); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function creer(balise, classe, texte) { var el = document.createElement(balise); if (classe) el.className = classe; if (texte !== undefined) el.textContent = texte; return el; }
  function vider(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  // « Sons : Oui » en français, « Sounds: On » ailleurs (pas d'espace avant les deux-points).
  QJS.deuxPoints = function () { var l = 'fr'; try { l = I.getLang(); } catch (e) { /* français */ } return l === 'fr' ? ' : ' : ': '; };
  QJS.T = T; QJS.$ = $; QJS.montrer = montrer; QJS.borne = borne; QJS.creer = creer; QJS.vider = vider;

  // Sons : le module 40-son peut manquer ou échouer sans arrêter le jeu.
  QJS.jouerSon = function (nom, o) { try { if (QJS.son) QJS.son.jouer(nom, o); } catch (e) { /* silencieux */ } };
  QJS.musique = function (nom) { try { if (QJS.son) QJS.son.musique(nom); } catch (e) { /* silencieux */ } };
  QJS.demarrerSon = function () { try { if (QJS.son) QJS.son.demarrer(); } catch (e) { /* silencieux */ } };

  // Icône SVG d'un bouton (dessinée par 20-dessin).
  QJS.icone = function (nom) { try { return QJS.dessin && QJS.dessin.icone ? QJS.dessin.icone(nom) || '' : ''; } catch (e) { return ''; } };
  QJS.poserIcones = function (racine) {
    var l = (racine || document).querySelectorAll('[data-icone]');
    for (var i = 0; i < l.length; i++) {
      var el = l[i], s = el.querySelector('.ico');
      if (!s) { s = creer('span', 'ico'); el.insertBefore(s, el.firstChild); }
      s.innerHTML = QJS.icone(el.getAttribute('data-icone'));
    }
  };

  // --- Noms ------------------------------------------------------------------------------------
  QJS.nomCouleur = function (co) { return T('couleur.' + co); };
  QJS.nomSalle = function (C, s) { return s > 0 && C.salles[s] ? T('salle.' + C.salles[s].id) : T('salle.couloir'); };
  // Pastille de couleur (emblème dessiné) suivie du nom : pour les phrases, les votes, le bilan.
  QJS.pastille = function (co, taille, o) {
    var cv = creer('canvas', 'pastille'), r = window.devicePixelRatio || 1, t = taille || 22;
    cv.width = cv.height = Math.round(t * r); cv.style.width = cv.style.height = t + 'px';
    try { var g = cv.getContext('2d'); g.scale(r, r); QJS.dessin.embleme(g, t / 2, t / 2, t / 2 - 1.5, co, o || {}); } catch (e) { /* dessin absent */ }
    return cv;
  };
  QJS.etiquette = function (co, taille) {
    var s = creer('span', 'qui');
    s.appendChild(QJS.pastille(co, taille || 20));
    s.appendChild(creer('b', '', QJS.nomCouleur(co)));
    return s;
  };

  // --- Écrans ----------------------------------------------------------------------------------
  var ECRANS = ['titre', 'parcours', 'lecon', 'libre', 'ligne', 'salon', 'code', 'garde', 'options', 'pause', 'bilan'];
  QJS.ecran = '';
  QJS.aller = function (nom) {
    QJS.ecran = nom;
    ECRANS.forEach(function (e) { montrer(e, e === nom); });
    var enJeu = nom === 'jeu';
    montrer('hud', enJeu || nom === 'pause');
    document.body.classList.toggle('en-jeu', enJeu);
    if (QJS.surEcran) QJS.surEcran(nom);
  };

  // --- Progression (gardée par JEL_SAVE : niveau = prochaine mission, score = points d'expérience) ----
  var MISSIONS = D.MISSIONS.length - 1;
  var P = QJS.P = {
    mission: 1,                       // prochaine mission du parcours (1 à 24, 25 = tout est fini)
    xp: 0,
    et: [],                           // étoiles de chaque mission (bits 1, 2, 4)
    op: { son: true, musique: true, vibre: true },
    co: 8, ch: 0, fa: 0,              // couleur préférée (8 = au hasard), chapeau, familier
    vus: {},                          // leçons déjà vues
    lib: null,                        // derniers réglages de la partie libre
    stats: { parties: 0, gagnees: 0, enLigne: 0, sorts: 0, taches: 0, votes: 0 },
  };
  QJS.MISSIONS = MISSIONS;
  QJS.carriere = false;               // vrai une fois « Jouer » touché : on peut alors écrire la sauvegarde
  QJS.charger = function (d) {
    d = d || {};
    var q = d.qjs || {};
    P.mission = borne((q.mission || d.niveau || 1) | 0, 1, MISSIONS + 1);
    P.xp = Math.max(0, (q.xp !== undefined ? q.xp : d.score || 0) | 0);
    P.et = [];
    for (var i = 1; i <= MISSIONS; i++) P.et[i] = q.et && q.et[i] ? q.et[i] & 7 : 0;
    Object.keys(P.op).forEach(function (k) { if (q.op && q.op[k] !== undefined) P.op[k] = !!q.op[k]; });
    P.co = Number.isInteger(q.co) ? borne(q.co, 0, 8) : 8;
    P.ch = Number.isInteger(q.ch) ? borne(q.ch, 0, D.NB_CHAPEAUX - 1) : 0;
    P.fa = Number.isInteger(q.fa) ? borne(q.fa, 0, D.NB_FAMILIERS) : 0;
    P.vus = q.vus || {};
    P.lib = Array.isArray(q.lib) ? q.lib : null;
    Object.keys(P.stats).forEach(function (k) { if (q.stats && q.stats[k] !== undefined) P.stats[k] = q.stats[k] | 0; });
    if (!QJS.objetOuvert('ch', P.ch)) P.ch = 0;
    if (!QJS.objetOuvert('fa', P.fa)) P.fa = 0;
  };
  QJS.sauver = function () {
    if (!QJS.carriere) return;
    try {
      window.JEL_SAVE.save(QJS.JEU, { niveau: Math.min(P.mission, MISSIONS), score: P.xp, options: { son: P.op.son, musique: P.op.musique },
        qjs: { mission: P.mission, xp: P.xp, et: P.et, op: P.op, co: P.co, ch: P.ch, fa: P.fa, vus: P.vus, lib: P.lib, stats: P.stats } });
    } catch (e) { /* sans stockage : la partie continue */ }
  };
  function bits(x) { x = x | 0; return (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1); }
  QJS.bits = bits;
  QJS.etoilesTotal = function () { var s = 0; for (var i = 1; i <= MISSIONS; i++) s += bits(P.et[i]); return s; };
  QJS.etoilesMax = function () { return MISSIONS * 3; };
  QJS.toutFait = function () { for (var i = 1; i <= MISSIONS; i++) if (!(P.et[i] & 1)) return false; return true; };

  // Garde-robe : chapeaux et familiers gagnés avec l'expérience (jamais achetés).
  // Seuils d'expérience ; les trois premiers chapeaux sont offerts.
  var SEUILS = { ch: [0, 0, 0, 150, 400, 700, 1100, 1600, 2200, 2900, 3700, 4600], fa: [0, 250, 550, 900, 1300, 1900, 2500, 3300, 4200] };
  QJS.SEUILS = SEUILS;
  QJS.objetOuvert = function (genre, i) { return P.xp >= (SEUILS[genre][i] || 0); };
  // Objets débloqués en passant de l'expérience a à b : [['ch', 3], …]
  QJS.debloques = function (a, b) {
    var l = [];
    ['ch', 'fa'].forEach(function (g) { SEUILS[g].forEach(function (s, i) { if (s > a && s <= b) l.push([g, i]); }); });
    return l;
  };
  QJS.prochainSeuil = function () {
    var m = 0;
    ['ch', 'fa'].forEach(function (g) { SEUILS[g].forEach(function (s) { if (s > P.xp && (!m || s < m)) m = s; }); });
    return m;
  };

  QJS.graineNeuve = function () { return (Math.floor(Math.random() * 4294967295) + 1) >>> 0; };
  QJS.vibrer = function (ms) { try { if (P.op.vibre && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* rien */ } };
  QJS.reglerSon = function () { try { if (QJS.son) QJS.son.regler({ son: P.op.son, musique: P.op.musique }); } catch (e) { /* rien */ } };
})();
