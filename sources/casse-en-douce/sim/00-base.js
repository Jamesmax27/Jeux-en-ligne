/*
 * Casse en Douce : la simulation (contrat jel-sim du moteur temps réel du site) -> window.JEL_SIM
 *
 * Tout ce qui décide du jeu est ici : plans des lieux, bâtisseur (grille, murs, meubles, lumière),
 * voleurs, gardes, caméras, lasers, habitants, chien, portes, objets, alerte, fin de mission.
 * Le même code tourne sur l'appareil de chaque joueur, sur le serveur (partie relayée) et dans les
 * contrôles : aucun accès à la page, aucune horloge, hasard tiré de l'état (alea), nombres à
 * virgule calculés seulement avec + − × ÷ et JEL_TR.flottant (mêmes résultats partout).
 *
 * REPÈRE
 *   Grille de cases d'un mètre, x vers l'est, y vers le sud, étages empilés (HE mètres).
 *   Une case (cx, cy) de l'étage e a l'indice e * n + cy * W + cx (n = W * H).
 *   Les murs sont sur les arêtes : chaque case garde le code de son arête nord et de son arête ouest.
 *   Directions : 0 nord, 1 est, 2 sud, 3 ouest. Angle a (radians) : avant = (cos a, sin a).
 *
 * LE LIEU BÂTI (cache, hors de l'état) : lieuBati(id) -> N (voir 30-batir.js).
 * L'ÉTAT ne contient que ce qui bouge (voir 60-partie.js).
 *
 * Fichiers recopiés à la suite dans le bloc jel-sim par sources/casse-en-douce/assembler.mjs.
 */
(function () {
  'use strict';

  var TR = window.JEL_TR;
  var F = TR.flottant;
  var PI = 3.141592653589793, DEUX_PI = 6.283185307179586, DEMI_PI = 1.5707963267948966;
  var HE = 3.2;                        // hauteur d'un étage (m)
  var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function angleNorm(a) {
    if (!(a === a) || a > 1e6 || a < -1e6) return 0;
    while (a > PI) a -= DEUX_PI;
    while (a < -PI) a += DEUX_PI;
    return a;
  }
  // Tourne l'angle a vers b, d'au plus pas radians.
  function tournerVers(a, b, pas) {
    var d = angleNorm(b - a);
    if (d > pas) d = pas; else if (d < -pas) d = -pas;
    return angleNorm(a + d);
  }
  function dist2(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; }

  // Hasard du bâtisseur (jamais celui de l'état) : suite fixée par une graine entière.
  function Hasard(graine) {
    var a = graine >>> 0;
    return function (n) {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      t = (t ^ (t >>> 14)) >>> 0;
      return n > 1 ? t % n : 0;
    };
  }
  // Graine tirée d'un texte (identifiant d'un lieu, d'une pièce).
  function graineDe(texte) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < texte.length; i++) h = Math.imul(h ^ texte.charCodeAt(i), 16777619) >>> 0;
    return h;
  }

  // Codes des arêtes.
  var A_RIEN = 0, A_MUR = 1, A_VITRE = 2, A_BAS = 3, A_GARDE = 4, A_PORTE = 5, A_HAIE = 6, A_GRILLE = 7, A_FEN = 8, A_MONTEE = 9;
  // Occupation d'une case.
  var O_LIBRE = 0, O_BAS = 1, O_HAUT = 2, O_VIDE = 3, O_EAU = 4, O_RAMPE = 5;
  var PLANS = {};                      // plans des lieux (20-plan-*.js)
