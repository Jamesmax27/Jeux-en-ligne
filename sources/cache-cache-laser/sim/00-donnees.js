/* Cache-Cache Laser — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere),
   aucun accès à la page. Voir docs/cadrage-jeux-de-fete.md.

   Une arène de tir laser, la nuit : des joueurs casqués se cherchent dans un labyrinthe de cloisons
   fluorescentes. Chacun voit tout autour de lui ce que les cloisons ne cachent pas (ses coéquipiers
   partagent ce qu'ils voient) ; on tire droit devant soi, dans le sens de sa dernière marche. Un tir
   qui touche met le joueur hors jeu jusqu'à la fin de la manche ; le dernier joueur (ou la dernière
   équipe) en jeu gagne la manche. Au bout du temps, les joueurs encore en jeu sont classés par touches. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // joueurs, au plus
  var PR = 340;                      // rayon d'un joueur (1 000 = 1 mètre du dessin)
  var VMAX = 110;                    // vitesse de marche (unités par tick) : 2,2 m/s
  var DIAG = 724;                    // composante d'un pas en diagonale (× 1/1 024)
  var INERTIE = 7;                   // la vitesse rejoint celle voulue de 7/16 à chaque tick
  var RECHARGE = 14;                 // après un tir, le suivant 0,7 s plus tard
  // Tolérance du tir (le joueur ne vise que dans 8 directions) : le rayon touche un adversaire dont le
  // centre passe à moins de LARGEUR de son axe ; et une petite visée assistée accroche un adversaire
  // que le tireur voit, à moins de VISEE (tangente × 1 000 : 22,5°) de l'axe, sans s'écarter de plus de
  // AIDE_MAX sur le côté (loin, il faut donc mieux s'aligner).
  var LARGEUR = 450;
  var VISEE = 414;
  var AIDE_MAX = 1600;
  var CASE = 500;                    // une case de la grille des cloisons : 50 cm
  var PIECE = 4;                     // une pièce du plan (2 m) : 4 cases

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1000;         // en ligne : manches de 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée

  // Modes (ordre du moteur : le premier sert par défaut ; un groupe de 2 est complet). Le duel est
  // proposé dans les menus, comme les autres.
  var MODES = ['duel', 'chacun8', 'chacun4', 'equipes', 'duos'];
  var MODES_MENU = ['chacun8', 'chacun4', 'duel', 'equipes', 'duos'];
  // Les vrais joueurs prennent les camps 0, 1, 2… dans l'ordre d'arrivée (moteur) : rangées ainsi, les
  // équipes les mettent ensemble (2 joueurs en duo : la même équipe ; jusqu'à 4 : la même moitié en 4 contre 4).
  var EQUIPES = {
    duel: [0, 1],
    chacun8: [0, 1, 2, 3, 4, 5, 6, 7],
    chacun4: [0, 1, 2, 3],
    equipes: [0, 0, 0, 0, 1, 1, 1, 1],
    duos: [0, 0, 1, 1, 2, 2, 3, 3],
  };

  // Labyrinthes (cartes du moteur). Un plan est une grille de pièces de 2 m ; les cloisons courent sur les
  // bords des pièces. Coordonnées « doublées » : centre d'une pièce en nombres pairs, poteaux (coins des
  // pièces) en nombres impairs, (0, 0) au centre de l'arène. Chaque plan est donné pour un huitième de
  // l'arène (u ≥ v ≥ 0) puis reproduit par les huit symétries du carré : chaque place de départ voit le même
  // labyrinthe autour d'elle. 'm' : cloison d'un poteau à un autre ; 'b' : bloc plein d'un poteau à un autre.
  // Taille de l'arène : 9 pièces de côté de 2 à 4 joueurs, 11 au-delà (le plan est coupé au bord). Places de
  // départ et cloisons choisies pour que deux joueurs partis ensemble marchent au moins 3 m avant de se voir
  // (outils/sim.mjs depart).
  var CARTES = ['piliers', 'bastions', 'salles', 'alveoles', 'chicanes', 'galeries', 'croix', 'anneau'];
  var PLANS = [
    // Piliers : de gros piliers et quelques cloisons.
    { d: [[6, 2], [8, 2], [10, 6]], m: [['b', -1, -1, 1, 1], ['b', 3, 1, 5, 3], ['b', 5, 5, 7, 7], ['b', 7, 7, 9, 9], ['b', 9, 3, 11, 5], ['m', 7, 3, 7, 5], ['m', 3, 3, 5, 3], ['p', 9, 1], ['b', -1, 7, 1, 9], ['b', 9, 9, 11, 11]] },
    // Bastions : des blocs pleins, une croix de blocs au centre.
    { d: [[6, 2], [8, 4], [10, 4]], m: [['b', 1, 1, 3, 3], ['b', 5, -1, 7, 1], ['b', 7, -1, 9, 1], ['b', 7, 1, 9, 3], ['b', 9, -1, 11, 1], ['b', 9, 1, 11, 3], ['b', 9, 5, 11, 7], ['m', 3, 1, 3, 3], ['m', 5, 3, 5, 5], ['m', 9, 5, 9, 7], ['b', 5, 5, 7, 7]] },
    // Salles : des pièces ouvertes et leurs portes.
    { d: [[6, 2], [8, 2], [10, 4]], m: [['b', 5, 5, 7, 7], ['m', 5, -1, 5, 1], ['m', 5, 3, 5, 5], ['m', 5, 5, 5, 7], ['m', 7, 1, 7, 3], ['m', 9, 3, 9, 5], ['m', 1, 1, 3, 1], ['m', 7, 1, 9, 1], ['m', 9, 1, 11, 1], ['m', 9, 5, 11, 5]] },
    // Alvéoles : de petites pièces fermées, un pilier au centre.
    { d: [[6, 2], [8, 2], [10, 4]], m: [['b', 5, 5, 7, 7], ['m', 1, 1, 1, 3], ['m', 5, -1, 5, 1], ['m', 5, 3, 5, 5], ['m', 9, -1, 9, 1], ['m', 5, 5, 7, 5], ['m', 7, 1, 9, 1], ['m', 9, 3, 11, 3], ['m', 9, 5, 11, 5], ['b', -1, -1, 1, 1], ['m', 5, 3, 7, 3]] },
    // Chicanes : beaucoup de cloisons courtes qui font zigzaguer.
    { d: [[6, 2], [8, 2], [10, 6]], m: [['b', 1, 1, 3, 3], ['b', 5, -1, 7, 1], ['b', 5, 5, 7, 7], ['m', 9, 1, 9, 3], ['m', 9, 3, 9, 5], ['m', 3, 5, 5, 5], ['m', 7, 3, 9, 3], ['m', 9, 5, 11, 5], ['b', 7, 7, 11, 11]] },
    // Galeries : de longues cloisons en H, de grands passages.
    { d: [[6, 2], [8, 2], [10, 4]], m: [['b', 7, -1, 9, 1], ['m', 5, 1, 5, 3], ['m', 7, -1, 7, 1], ['m', 7, 3, 7, 5], ['m', 1, 3, 3, 3], ['m', 5, 3, 7, 3], ['m', 7, 1, 9, 1], ['m', 7, 9, 9, 9], ['m', 9, 5, 11, 5], ['m', 9, 3, 11, 3], ['m', 7, 5, 9, 5], ['b', -1, -1, 1, 1]] },
    // Croix : des blocs en croix autour du centre.
    { d: [[6, 2], [8, 2], [10, 4]], m: [['b', 5, -1, 7, 1], ['b', 7, 3, 9, 5], ['b', 9, 1, 11, 3], ['m', 5, 3, 5, 5], ['m', 7, -1, 7, 1], ['m', 1, 3, 3, 3], ['m', 3, 5, 5, 5], ['m', 5, 1, 7, 1], ['m', 7, 3, 9, 3], ['m', 7, 5, 9, 5], ['p', 7, 5], ['p', 9, 5], ['b', 7, 7, 9, 9]] },
    // Anneau : une ceinture de cloisons autour d'une place à quatre piliers.
    { d: [[6, 2], [8, 2], [10, 6]], m: [['b', 5, -1, 7, 1], ['b', 7, 7, 9, 9], ['b', 9, 1, 11, 3], ['m', 3, 1, 3, 3], ['m', 3, 3, 3, 5], ['m', 7, 1, 7, 3], ['m', 7, 7, 7, 9], ['m', 9, 5, 9, 7], ['b', 1, 1, 3, 3], ['b', 5, 5, 7, 7], ['b', 9, 9, 11, 11], ['b', 7, -1, 9, 1], ['b', 9, -1, 11, 1]] },
  ];
  // Côté de l'arène (en pièces, impair) selon le nombre de joueurs, et pièce de la place de départ 0 (en
  // coordonnées doublées) ; les huit places en sont les images par les symétries du carré.
  function cotePieces(n) { return n <= 4 ? 9 : 11; }
  // Places occupées selon le nombre de joueurs (numéros sur l'anneau des huit places, dans l'ordre :
  // coéquipiers côte à côte). À 2, 4 et 8 : places exactement équivalentes.
  var PLACES = [null, [0], [0, 4], [0, 3, 5], [0, 2, 4, 6], [0, 2, 3, 5, 6], [0, 1, 3, 4, 5, 7], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7]];

  // Force d'un robot (1 à 5). Tous marchent à la vitesse d'un joueur ; ils ne savent que ce que voit leur
  // équipe. re : temps de réaction (ticks) entre le moment où il voit un adversaire et son premier tir, au plus
  // court (de re à 3 re, au hasard) ;
  // d : délai entre deux décisions (ticks) ; err : chance sur 100 de se tromper de direction en visant ;
  // tir : chance sur 100 de tirer à chaque décision quand il est aligné ; mem : combien de temps il garde
  // en tête la dernière place où son équipe a vu un adversaire (ticks) ; chasse : il y va (0 : il erre).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { re: 18, d: 6, err: 40, tir: 45, mem: 40, chasse: 0, pause: 30 },      // 1 tout petit
    { re: 13, d: 5, err: 25, tir: 65, mem: 80, chasse: 1, pause: 25 },      // 2 facile
    { re: 9, d: 4, err: 12, tir: 85, mem: 140, chasse: 1, pause: 20 },      // 3 moyen
    { re: 6, d: 3, err: 5, tir: 100, mem: 200, chasse: 2, pause: 15 },      // 4 fort
    { re: 4, d: 2, err: 0, tir: 100, mem: 260, chasse: 2, pause: 10 },      // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : joueurs ; eq : équipes (absent : chacun pour soi) ;
  // ca : labyrinthe ; d : durée de la manche (s) ; fo : force des adversaires ; fos : forces des
  // adversaires une à une, dans l'ordre des joueurs 1, 2… (remplace fo) ; fa : force des alliés ;
  // a : adversaires à toucher (2e étoile) ; b : tirs dans le vide permis, au plus (3e étoile).
  // Le joueur est le joueur 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 45, fo: 1, a: 1, b: 4 },
    { n: 2, ca: 1, d: 45, fo: 1, a: 1, b: 3 },
    { n: 3, ca: 2, d: 50, fo: 1, a: 2, b: 4 },
    { n: 3, ca: 3, d: 50, fo: 1, a: 2, b: 3 },
    { n: 2, ca: 4, d: 45, fo: 1, a: 1, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 5, d: 50, fo: 2, fa: 2, a: 1, b: 3 },
    { n: 4, ca: 6, d: 50, fo: 1, fos: [1, 1, 2], a: 2, b: 3 },
    { n: 5, ca: 7, d: 55, fo: 1, a: 2, b: 4 },
    { n: 2, ca: 2, d: 45, fo: 2, a: 1, b: 2 },
    { n: 6, ca: 0, d: 55, fo: 1, fos: [1, 1, 1, 1, 2], a: 2, b: 4 },
    { n: 6, eq: [0, 1, 0, 1, 0, 1], ca: 3, d: 55, fo: 2, fos: [1, 2, 3], fa: 2, a: 2, b: 3 },
    { n: 4, ca: 4, d: 55, fo: 2, a: 2, b: 2 },
    { n: 7, ca: 1, d: 60, fo: 1, fos: [1, 1, 1, 2, 2, 2], a: 3, b: 4 },
    { n: 8, eq: [0, 0, 0, 0, 1, 1, 1, 1], ca: 6, d: 60, fo: 2, fos: [2, 2, 2, 3], fa: 2, a: 2, b: 3 },
    { n: 8, ca: 5, d: 60, fo: 1, fos: [1, 1, 1, 1, 2, 2, 2], a: 3, b: 4 },
    { n: 3, ca: 7, d: 50, fo: 2, fos: [2, 3], a: 1, b: 1 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 60, fo: 2, fa: 2, a: 2, b: 3 },
    { n: 8, ca: 3, d: 60, fo: 2, fos: [1, 2, 2, 2, 2, 2, 2], a: 3, b: 3 },
    { n: 8, eq: [0, 0, 0, 0, 1, 1, 1, 1], ca: 0, d: 60, fo: 3, fa: 3, a: 2, b: 2 },
    { n: 8, ca: 4, d: 60, fo: 2, fos: [2, 2, 2, 2, 2, 2, 3], a: 3, b: 3 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_TIR = 1;         // a : tireur, b et c : bout du rayon (x, y)
  var EV_TOUCHE = 2;      // a : joueur touché (hors jeu), b : tireur, c : joueurs encore en jeu
  var EV_MANCHE = 3;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 4;  // a : numéro de manche
