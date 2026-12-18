/*
 * Rotors Rivaux : la simulation (contrat jel-sim du moteur temps réel du site) -> window.JEL_SIM
 *
 * Tout ce qui décide du jeu est ici : arènes, pilotage, tirs, bonus, dangers, manches, missions, robots.
 * Le même code tourne sur l'appareil de chaque joueur, sur le serveur (partie relayée) et dans les
 * contrôles : aucun accès à la page, aucune horloge, hasard tiré de l'état (alea), état ENTIER.
 *
 * REPÈRE
 *   Vue de côté : x vers la droite, y vers le bas, en pixels du monde (px). Dans l'état, les positions et
 *   les vitesses sont en 1/16 de pixel (F = 16). Directions : 0 = manette lâchée, 1 à 64 = angle (d − 1)
 *   sur 64 (0 = vers la droite, 16 = vers le bas ; tables entières du moteur : JEL_TR.cosinus, JEL_TR.sinus, × 1024).
 *
 * L'ARÈNE BÂTIE (cache, hors de l'état) : arene(i) -> A (voir 10-arenes.js) ; elle ne dépend que de i.
 * L'ÉTAT ne contient que ce qui bouge (voir 20-regles.js).
 *
 * Fichiers recopiés à la suite dans le bloc jel-sim par sources/rotors-rivaux/assembler.mjs.
 */
(function () {
  'use strict';

  var TR = window.JEL_TR;
  var F = 16;                          // sous-pixels par pixel du monde
  var CASE = 16;                       // case de la grille de roche (px)
  var NAV = 48;                        // case de la grille de navigation des robots (px) : 3 × 3 cases de roche
  var CAMPS = 8;
  var SEC = 20;                        // ticks par seconde (tick de 50 ms)

  // Environnements
  var ENV_GLACE = 0, ENV_ORAGE = 1, ENV_VOLCAN = 2;

  // Phases
  var PH_INTRO = 0, PH_JEU = 1, PH_ENTRE = 2, PH_FIN = 3;

  // Ordres (premier entier)
  var O_PILOTER = 1, O_TIRER = 2, O_BONUS = 3;

  // Bonus des caisses ; G_ROQUETTE et G_MINE se gardent en réserve (bouton Bonus), les autres agissent aussitôt.
  var B_ROQUETTE = 1, B_MINE = 2, B_TRIPLE = 3, B_BOUCLIER = 4, B_TURBO = 5;
  var NB_BONUS = 5;
  var POIDS_BONUS = [0, 22, 18, 22, 20, 18];   // sur 100

  // Projectiles
  var P_BALLE = 0, P_ROQUETTE = 1;

  // Objectifs des missions
  var OB_ANNEAUX = 1, OB_BALLONS = 2, OB_MANCHE = 3, OB_ABATTRE = 4, OB_SURVIE = 5, OB_CHEF = 6;

  // Causes d'une chute (événement ABATTU)
  var C_TIR = 0, C_ROQUETTE = 1, C_MINE = 2, C_ROCHE = 3, C_STALACTITE = 4, C_ECLAIR = 5, C_GEYSER = 6;

  // Événements (pour l'interface : sons, effets, messages). [tick, type, a, b, c]
  var EV_ABATTU = 1, EV_TOUCHE = 2, EV_ROCHE = 3, EV_BONUS = 4, EV_CAISSE = 5, EV_EXPLOSION = 6, EV_TIR = 7,
    EV_STAL_CHUTE = 8, EV_STAL_BRIS = 9, EV_ECLAIR_ALERTE = 10, EV_ECLAIR = 11, EV_RAFALE_ALERTE = 12, EV_RAFALE = 13,
    EV_GEYSER_ALERTE = 14, EV_GEYSER = 15, EV_MANCHE = 16, EV_FIN_MANCHE = 17, EV_REAPPARITION = 18, EV_SURCHAUFFE = 19,
    EV_BALLON = 20, EV_ANNEAU = 21, EV_FIN = 22, EV_GO = 23, EV_MINE_POSEE = 24, EV_BOUCLIER = 25,
    EV_VAGUE = 26, EV_VAGUE_FIN = 27;

  // --- Réglages du jeu (ticks de 50 ms, px, points de vie) ---------------------------------------
  var PV = 8;                          // points de vie d'un hélico
  var PV_CHEF = 30;
  var R_ROCHE = 13;                    // rayon de contact avec la roche (px)
  var R_TOUCHE = 17;                   // rayon touché par un projectile (px)
  var R_TOUCHE_CHEF = 27;
  var ACC = 26;                        // poussée par tick à pleine manette (sous-pixels)
  var GRAVITE = 2;                     // manette lâchée : l'hélico descend doucement
  var VMAX = 13 * F;                   // vitesse au plus (en plus du freinage 7/8, qui la borne déjà)
  var CADENCE = 3;                     // une balle tous les 3 ticks quand le tir est tenu
  var CHAUFFE_TIR = 10, CHAUFFE_MAX = 100, SURCHAUFFE = 30;
  var V_BALLE = 34 * F, VIE_BALLE = 24;
  var V_ROQUETTE = 20 * F, VIE_ROQUETTE = 45;
  var DEG_BALLE = 1, DEG_ROQUETTE = 4, DEG_SOUFFLE = 2, R_SOUFFLE = 56;
  var DEG_MINE = 5, R_MINE = 70, R_DECLENCHE = 44, ARME_MINE = 20, VIE_MINE = 600, MINES_MAX = 4;
  var DEG_ROCHE = 1, ROCHE_REPOS = 10, CHOC_MIN = 5 * F;
  var MORT = 60;                       // 3 s avant de réapparaître
  var INVULNERABLE = 40;               // 2 s de bouclier à la réapparition
  var CREDIT = 80;                     // une chute (roche, danger) compte pour le dernier tireur depuis moins de 4 s
  var CAISSES_MAX = 3, CAISSE_DELAI = 140, CAISSE_PREMIERE = 100, R_CAISSE = 30;
  var T_TRIPLE = 160, T_BOUCLIER = 160, BOUCLIER = 4, T_TURBO = 120;
  var T_INTRO = 60, T_ENTRE = 120, T_MANCHE = 90 * SEC;
  var MANCHES = 3, BONUS_MANCHE = 3;   // points en plus pour le gagnant d'une manche
  // Dangers
  var STAL_PV = 2, STAL_REPOUSSE = 300, STAL_DEG = 4, STAL_ACC = 3 * F, STAL_VMAX = 26 * F;
  var ECLAIR_DELAI = 220, ECLAIR_ALEA = 120, ECLAIR_ALERTE = 36, ECLAIR_DUREE = 8, ECLAIR_DEG = 4, ECLAIR_LARGE = 26;
  var RAFALE_DELAI = 300, RAFALE_ALEA = 200, RAFALE_ALERTE = 30, RAFALE_DUREE = 80, RAFALE_FORCE = 7;
  var GEYSER_DELAI = 140, GEYSER_ALEA = 160, GEYSER_ALERTE = 30, GEYSER_DUREE = 50, GEYSER_DEG = 3, GEYSER_LARGE = 28, GEYSER_HAUT = 360;
  var COURANT = 5;                     // poussée vers le haut d'un courant chaud (par tick)
  // Survie (mode « survie » : l'équipe contre des vagues de robots)
  //   SV_ENNEMIS places des robots ennemis (en même temps au plus), SV_VIES hélicos de chaque pilote au départ,
  //   +1 par vague gagnée jusqu'à SV_VIES_MAX ; SV_PAUSE ticks entre deux vagues, SV_APPARITION entre deux
  //   arrivées ; un chef toutes les SV_CHEF vagues (SV_BONUS_CHEF points de plus), une autre arène toutes les SV_ARENE.
  var SV_ENNEMIS = 8, SV_VIES = 3, SV_VIES_MAX = 5, SV_PAUSE = 100, SV_APPARITION = 30, SV_CHEF = 5, SV_BONUS_CHEF = 4, SV_ARENE = 3;
  // Missions
  var R_ANNEAU = 38, R_BALLON = 18, BALLONS_MAX = 6;

  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }
  function signe(v) { return v < 0 ? -1 : v > 0 ? 1 : 0; }
  function copie(x) { return JSON.parse(JSON.stringify(x)); }
  function dist2(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; }
  // Direction (1 à 64) la plus proche du vecteur (dx, dy) ; 0 si nul.
  function dirVers(dx, dy) {
    if (!dx && !dy) return 0;
    var m = -Infinity, mi = 0;
    for (var i = 0; i < 64; i++) {
      var p = dx * TR.cosinus(i) + dy * TR.sinus(i);
      if (p > m) { m = p; mi = i; }
    }
    return mi + 1;
  }
  // Écart entre deux angles (0 à 63), de 0 à 32.
  function ecartAngle(a, b) { var d = ((a - b) % 64 + 64) % 64; return d > 32 ? 64 - d : d; }
  // Hachage entier de trois entiers -> 0 à 255 (bruit des arènes : cache, jamais l'état).
  function hache(x, y, s) {
    var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return h & 255;
  }
  // Bruit lissé (valeur de 0 à 255) : interpolation bilinéaire entière d'un réseau haché de pas « pas ».
  function bruit(px, py, s, pas) {
    var gx = Math.floor(px / pas), gy = Math.floor(py / pas), fx = px - gx * pas, fy = py - gy * pas;
    var a = hache(gx, gy, s), b = hache(gx + 1, gy, s), c = hache(gx, gy + 1, s), d = hache(gx + 1, gy + 1, s);
    var h1 = a * (pas - fx) + b * fx, h2 = c * (pas - fx) + d * fx;
    return Math.floor((h1 * (pas - fy) + h2 * fy) / (pas * pas));
  }
