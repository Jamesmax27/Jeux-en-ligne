/*
 * Qui a jeté le sort ? : la simulation (contrat jel-sim du moteur temps réel du site) -> window.JEL_SIM
 *
 * Tout ce qui décide du jeu est ici : cartes, déplacements, champ de vision, tâches, sort de grenouille,
 * signalement, cloche, réunion (phrases et vote), sabotages, miroirs, rôles, robots, victoire.
 * Le même code tourne sur l'appareil de chaque joueur, sur le serveur (partie relayée) et dans les
 * contrôles : aucun accès à la page, aucune horloge, hasard tiré de l'état (alea), état ENTIER.
 *
 * REPÈRE
 *   Grille de cases ; x vers l'est, y vers le sud. Une case (cx, cy) a l'indice cy * W + cx.
 *   Positions en 1/256 de case (U = 256). Directions : 0 = arrêt, 1 à 64 = angle (d − 1) sur 64
 *   (tables entières du moteur : JEL_TR.cosinus, JEL_TR.sinus, × 1024).
 *
 * LA CARTE BÂTIE (cache, hors de l'état) : carte(i) -> C (voir 10-cartes.js) ; elle ne dépend que de i.
 * L'ÉTAT ne contient que ce qui bouge (voir 20-regles.js).
 *
 * Fichiers recopiés à la suite dans le bloc jel-sim par sources/qui-a-jete-le-sort/assembler.mjs.
 */
(function () {
  'use strict';

  var TR = window.JEL_TR;
  var U = 256;
  var CAMPS = 8;

  // Phases
  var PH_PREP = 0, PH_JEU = 1, PH_REUNION = 2, PH_FIN = 3;
  // Sous-phases d'une réunion
  var RE_ANNONCE = 0, RE_DEBAT = 1, RE_VOTE = 2, RE_VERDICT = 3;

  // Ordres (premier entier)
  var O_ALLER = 1, O_TACHE = 2, O_SORT = 3, O_SIGNALER = 4, O_CLOCHE = 5, O_DIRE = 6, O_VOTER = 7, O_SABOTER = 8,
    O_REPARER = 9, O_MIROIR = 10, O_POUVOIR = 11, O_STYLE = 12, O_REGLER = 13, O_PRET = 14, O_OUTIL = 15, O_VERS = 16;

  // Genres de postes : 1 à 16 = mini-jeux des tâches (TYPES), puis les postes de service.
  var G_CLOCHE = 20, G_PLAN = 21, G_TABLEAUX = 22, G_REGISTRE = 23, G_CANDELABRE = 24, G_PERCHOIR = 25, G_LEVIER_A = 26, G_LEVIER_B = 27;

  // Sabotages
  var S_CHANDELLES = 1, S_CHAUDRON = 2, S_HIBOUX = 3, S_PORTES = 4;

  // Rôles
  var APPRENTI = 0, FARFADET = 1;
  var SP_AUCUN = 0, SP_DEVIN = 1, SP_GARDIEN = 2, SP_METAMORPHE = 3;
  // Vie : 0 vivant, 1 grenouille (devenu esprit), 2 renvoyé (esprit), 3 absent (place non jouée)
  var V_VIVANT = 0, V_GRENOUILLE = 1, V_RENVOYE = 2, V_ABSENT = 3;

  // Événements (pour l'interface : sons, effets, messages). [t, type, a, b, c]
  var EV_ROLES = 1, EV_SORT = 2, EV_BOUCLIER = 3, EV_TACHE = 4, EV_VISIBLE = 5, EV_REUNION = 6, EV_DIT = 7, EV_VOTE = 8,
    EV_VERDICT = 9, EV_SABOTAGE = 10, EV_REPARE = 11, EV_MIROIR = 12, EV_FIN = 13, EV_JEU = 14, EV_DEVIN = 15,
    EV_METAMORPHE = 16, EV_GARDE = 17, EV_PORTES = 18, EV_RUEE = 19, EV_ETAPE = 20;

  // Familles de phrases du débat : [genre du 1er choix, genre du 2e choix] ; 0 rien, 1 couleur, 2 salle, 3 tâche.
  var F_J_ETAIS = 1, F_J_AI_VU = 2, F_SUSPECT = 3, F_INNOCENT = 4, F_ACCUSE_SORT = 5, F_ACCUSE_MIROIR = 6, F_AVEC = 7,
    F_OU_ETAIS = 8, F_CORPS = 9, F_TACHE = 10, F_PERSONNE = 11, F_PASSER = 12, F_VOTE_POUR = 13, F_D_ACCORD = 14,
    F_MENT = 15, F_SUIVAIT = 16, F_PAS_MOI = 17, G_BRAVO = 20, G_OH_NON = 21, G_COURAGE = 22, G_SAVAIS = 23;
  var FAMILLES = [];
  FAMILLES[F_J_ETAIS] = [2, 0]; FAMILLES[F_J_AI_VU] = [1, 2]; FAMILLES[F_SUSPECT] = [1, 0]; FAMILLES[F_INNOCENT] = [1, 0];
  FAMILLES[F_ACCUSE_SORT] = [1, 0]; FAMILLES[F_ACCUSE_MIROIR] = [1, 0]; FAMILLES[F_AVEC] = [1, 0]; FAMILLES[F_OU_ETAIS] = [1, 0];
  FAMILLES[F_CORPS] = [2, 0]; FAMILLES[F_TACHE] = [3, 0]; FAMILLES[F_PERSONNE] = [0, 0]; FAMILLES[F_PASSER] = [0, 0];
  FAMILLES[F_VOTE_POUR] = [1, 0]; FAMILLES[F_D_ACCORD] = [1, 0]; FAMILLES[F_MENT] = [1, 0]; FAMILLES[F_SUIVAIT] = [1, 0];
  FAMILLES[F_PAS_MOI] = [0, 0];
  FAMILLES[G_BRAVO] = [0, 0]; FAMILLES[G_OH_NON] = [0, 0]; FAMILLES[G_COURAGE] = [0, 0]; FAMILLES[G_SAVAIS] = [0, 0];
  var PHRASES_MAX = 5;                 // phrases par personnage et par réunion

  // Mini-jeux des tâches : durée minimale acceptée par la simulation (ticks), durée d'un robot (ticks).
  // L'ordre est celui des écrans de l'interface (jeu/30-taches.js) et des textes « tache.N ».
  var TYPES = [null,
    { id: 'constellation', min: 20, bot: 60 },   // 1 relier les étoiles
    { id: 'baguette', min: 15, bot: 45 },        // 2 tracer le geste
    { id: 'poussiere', min: 15, bot: 50 },       // 3 chasser les moutons de poussière
    { id: 'runes', min: 25, bot: 70 },           // 4 répéter la suite de runes
    { id: 'potion', min: 15, bot: 50 },          // 5 doser la potion
    { id: 'chaudron', min: 25, bot: 60 },        // 6 remuer le chaudron
    { id: 'livres', min: 20, bot: 60 },          // 7 ranger les livres volants
    { id: 'mandragores', min: 30, bot: 60 },     // 8 arroser les mandragores (visible)
    { id: 'hiboux', min: 20, bot: 55 },          // 9 nourrir les hiboux
    { id: 'chandelles', min: 15, bot: 45 },      // 10 allumer les chandelles
    { id: 'miroir', min: 20, bot: 55 },          // 11 frotter le miroir
    { id: 'paires', min: 25, bot: 75 },          // 12 retrouver les paires
    { id: 'etoile', min: 20, bot: 50 },          // 13 lancer l'étoile filante (visible)
    { id: 'cristaux', min: 20, bot: 60 },        // 14 accorder les cristaux
    { id: 'parchemins', min: 15, bot: 45 },      // 15 tamponner les parchemins
    { id: 'clef', min: 15, bot: 45 },            // 16 trouver la bonne clef
  ];
  var VISIBLES = [8, 13];              // tâches dont l'effet se voit de tous (preuve qu'on est apprenti)

  var NB_CHAPEAUX = 12, NB_FAMILIERS = 8;

  // Réglages d'une partie : [identifiant, minimum, maximum, valeur par défaut (partie rapide)]
  var REG = [
    ['carte', 0, 3, 3],        // 0 tour, 1 aile, 2 château, 3 selon le nombre de personnages
    ['mode', 0, 1, 0],         // 0 classique, 1 cache-cache
    ['persos', 4, 8, 8],
    ['farfadets', 0, 3, 0],    // 0 = selon le nombre de personnages
    ['niveau', 1, 3, 2],       // robots
    ['vitesse', 75, 150, 100],
    ['visionA', 50, 150, 100],
    ['visionF', 50, 150, 100],
    ['recharge', 0, 90, 0],    // délai du sort en secondes (0 : auto, selon le nombre de personnages)
    ['communes', 0, 2, 1],
    ['longues', 0, 3, 2],
    ['courtes', 1, 6, 4],
    ['cloches', 0, 3, 1],
    ['debat', 15, 120, 45],
    ['vote', 15, 60, 25],
    ['anonyme', 0, 1, 0],
    ['reveler', 0, 1, 1],
    ['barre', 0, 2, 0],        // 0 toujours, 1 aux réunions, 2 jamais
    ['speciaux', 0, 1, 0],
    ['sabotages', 0, 15, 15],  // bits : 1 chandelles, 2 chaudron, 4 hiboux, 8 portes
    ['miroirs', 0, 1, 1],
  ];
  var R_CARTE = 0, R_MODE = 1, R_PERSOS = 2, R_FARFADETS = 3, R_NIVEAU = 4, R_VITESSE = 5, R_VISION_A = 6, R_VISION_F = 7,
    R_RECHARGE = 8, R_COMMUNES = 9, R_LONGUES = 10, R_COURTES = 11, R_CLOCHES = 12, R_DEBAT = 13, R_VOTE = 14,
    R_ANONYME = 15, R_REVELER = 16, R_BARRE = 17, R_SPECIAUX = 18, R_SABOTAGES = 19, R_MIROIRS = 20;

  // Réglages de mouvement et de portée (en 1/256 de case, en ticks de 100 ms)
  var VITESSE = 100;                   // par tick à 100 %
  var RAYON = 72;                      // demi-largeur d'un personnage
  var PORTEE = 400;                    // poste, grenouille à signaler, miroir
  var PORTEE_SORT = 380;
  var PORTEE_POUVOIR = 640;
  var PARTAGE = 100;                   // % du délai du sort imposé aux autres farfadets quand l'un d'eux jette un sort
  // Cache-cache : dixièmes de seconde laissés au chasseur pour trouver un caché (sablier), par lieu puis par nombre de
  // sorciers (4 à 8). Plus il y a de cachés, plus vite on en croise un : réglé par outils/regler.mjs (parties entre robots).
  var CHERCHE = [[44, 47, 49, 43, 38], [133, 93, 70, 54, 47], [348, 285, 226, 197, 157]];
  var ENTEND = 7 * U;                  // une grenouille coasse : on l'entend de là, même à travers un mur
  var VISION_A = 5 * U + 128, VISION_F = 7 * U, VISION_NOIR = 420, VISION_CHASSE = 4 * U;
  var T_MAX = 8400;                    // 14 minutes : arrêt aux points
  var T_PREP = 60, T_PREP_LOCAL = 15;

  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }
  function copie(x) { return JSON.parse(JSON.stringify(x)); }
  function remplir(n, v) { var l = []; for (var i = 0; i < n; i++) l.push(v); return l; }
  // Mélange une liste avec le hasard donné.
  function melanger(l, alea) {
    for (var i = l.length - 1; i > 0; i--) { var j = alea(i + 1), x = l[i]; l[i] = l[j]; l[j] = x; }
    return l;
  }
  // Direction (1 à 64) la plus proche du vecteur (dx, dy) ; 0 si nul.
  function dirVers(dx, dy) {
    if (!dx && !dy) return 0;
    var m = -2000000000, mi = 0;
    for (var i = 0; i < 64; i++) {
      var p = dx * TR.cosinus(i) + dy * TR.sinus(i);
      if (p > m) { m = p; mi = i; }
    }
    return mi + 1;
  }
  function dist2(x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1; return dx * dx + dy * dy; }
