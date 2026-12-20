/* Jardin des Couleurs — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie, aucun accès à la page.
   Tout ce que lit la simulation est ici ou dans l'état. Voir docs/cadrage-jeux-de-fete.md. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // jardiniers, au plus
  var U = 1000;                      // une case = 1 000 unités
  var DEMI = 280;                    // demi-largeur du jardinier (boîte de collision carrée)
  var VITESSE = 160;                 // unités par tick à pleine vitesse (3,2 cases par seconde)
  var TURBO_PCT = 150;               // graines turbo : vitesse × 1,5…
  var TURBO = 80;                    // … pendant 80 ticks (4 s)
  var PELLE = 100;                   // pelle : 5 s pour traverser les fleurs des autres (et les replanter)
  var ARROSOIR = 2;                  // arrosoir : rayon (en cases) des fleurs écloses d'un coup

  var PREPARATION = 60;              // compte à rebours avant chaque manche (ticks : 3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;               // dernier temps avant la fin (1 s)
  var DUREE_EN_LIGNE = 1200;         // manche en ligne ou en partie libre : 60 s
  var MANCHES_EN_LIGNE = 3;
  var PLEIN_DELAI = 24;              // jardin tout fleuri : la manche s'arrête 1,2 s plus tard, sans attendre le chrono
  var ARROSOIR_MIN = 8;              // moins de 8 cases de terre nue : plus d'arrosoir (il ne servirait à rien)

  var BONUS_PERIODE = 100;           // un bonus toutes les 5 s environ…
  var BONUS_VIE = 220;               // … qui reste 11 s s'il n'est pas ramassé
  var B_ARROSOIR = 1, B_TURBO = 2, B_PELLE = 3;
  var POIDS_BONUS = [0, 40, 35, 25]; // tirage du type de bonus

  // Drapeaux des règles.
  var F_BOUCLE = 1;                  // une boucle fermée fait fleurir l'intérieur
  var F_BONUS = 2;                   // des bonus apparaissent

  // Décor des cases : 0 rien (case jouable), 1 rocher, 2 eau, 3 haie, 4 arbre, 5 kiosque.
  var D_ROCHER = 1, D_EAU = 2, D_HAIE = 3, D_ARBRE = 4, D_KIOSQUE = 5;

  // Modes (ordre du moteur : le premier sert par défaut et à la partie rapide).
  // Le premier mode est celui du moteur par défaut (1 contre 1 : un groupe de 2 est complet). Les menus les
  // proposent tous (MODES_MENU), dans l'ordre des autres jeux de fête ; la partie rapide demande le premier.
  var MODES = ['duel', 'chacun8', 'chacun4', 'equipes', 'duos'];
  var MODES_MENU = ['chacun8', 'chacun4', 'duel', 'equipes', 'duos'];
  // Les vrais joueurs prennent les camps 0, 1, 2… dans l'ordre d'arrivée (moteur) : rangées ainsi, les
  // équipes les mettent ensemble (2 joueurs en duo : la même équipe ; jusqu'à 4 : la même moitié en 4 contre 4).
  var EQUIPES = {
    duel: [0, 1],                          // 1 contre 1 (moteur par défaut)
    chacun8: [0, 1, 2, 3, 4, 5, 6, 7],    // chacun pour soi à 8
    chacun4: [0, 1, 2, 3],                // chacun pour soi à 4
    equipes: [0, 0, 0, 0, 1, 1, 1, 1],    // 4 contre 4
    duos: [0, 0, 1, 1, 2, 2, 3, 3],       // 4 équipes de 2
  };

  // Jardins : chacun est symétrique par quart de tour autour du centre (même jardin pour tous).
  // Les noms servent au dessin ; la forme est bâtie par batirJardin (10-sim).
  var JARDINS = ['prairie', 'mare', 'rocaille', 'haies', 'croix', 'kiosque', 'francaise', 'ilots'];

  // Force d'un robot : vitesse (en % de celle d'un joueur), délai entre deux décisions (ticks), et
  // ce qu'il sait faire. Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5 ; la carrière en donne d'autres.
  var FORCES = [
    null,
    { v: 70, d: 18, zone: 0, bonus: 0, boucle: 0, pelle: 0, hasard: 30 },   // 1 tout petit robot
    { v: 78, d: 14, zone: 1, bonus: 0, boucle: 0, pelle: 0, hasard: 20 },   // 2 facile
    { v: 87, d: 10, zone: 1, bonus: 1, boucle: 1, pelle: 0, hasard: 10 },   // 3 moyen
    { v: 94, d: 7, zone: 2, bonus: 2, boucle: 2, pelle: 1, hasard: 5 },     // 4 fort
    { v: 100, d: 5, zone: 2, bonus: 2, boucle: 2, pelle: 1, hasard: 0 },    // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : jardiniers ; eq : équipes (absent : chacun pour soi) ;
  // j : jardin ; t : taille (cases de côté) ; d : durée (s) ; fo : force des adversaires ; fa : force
  // des alliés ; fl : règles ; le joueur est toujours le jardinier 0.
  var NIVEAUX = [
    { n: 2, j: 0, t: 12, d: 45, fo: 1, fl: 0 },
    { n: 2, j: 2, t: 12, d: 45, fo: 1, fl: 0 },
    { n: 4, j: 0, t: 14, d: 50, fo: 1, fl: 0 },
    { n: 2, j: 0, t: 14, d: 50, fo: 2, fl: F_BOUCLE },
    { n: 4, j: 1, t: 16, d: 55, fo: 1, fl: F_BOUCLE },
    { n: 4, eq: [0, 1, 0, 1], j: 3, t: 16, d: 55, fo: 2, fa: 3, fl: F_BOUCLE },
    { n: 2, j: 5, t: 14, d: 55, fo: 3, fl: F_BOUCLE | F_BONUS },
    { n: 4, j: 2, t: 16, d: 60, fo: 2, fl: F_BOUCLE | F_BONUS },
    { n: 4, j: 4, t: 18, d: 60, fo: 2, fl: F_BOUCLE | F_BONUS },
    { n: 8, j: 0, t: 20, d: 60, fo: 1, fl: F_BOUCLE | F_BONUS },
    { n: 4, eq: [0, 1, 0, 1], j: 6, t: 18, d: 60, fo: 3, fa: 3, fl: F_BOUCLE | F_BONUS },
    { n: 4, j: 7, t: 18, d: 60, fo: 2, fl: F_BOUCLE | F_BONUS },
    { n: 8, j: 1, t: 22, d: 65, fo: 1, fl: F_BOUCLE | F_BONUS },
    { n: 2, j: 6, t: 16, d: 60, fo: 4, fl: F_BOUCLE | F_BONUS },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], j: 3, t: 22, d: 65, fo: 3, fa: 3, fl: F_BOUCLE | F_BONUS },
    { n: 4, j: 4, t: 18, d: 60, fo: 3, fl: F_BOUCLE | F_BONUS },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], j: 2, t: 22, d: 65, fo: 2, fa: 4, fl: F_BOUCLE | F_BONUS },
    { n: 2, j: 7, t: 16, d: 60, fo: 4, fl: F_BOUCLE | F_BONUS },
    { n: 8, j: 5, t: 22, d: 70, fo: 2, fl: F_BOUCLE | F_BONUS },
    { n: 8, j: 6, t: 22, d: 75, fo: 3, fl: F_BOUCLE | F_BONUS },
  ];

  // Points d'une manche : chaque équipe marque autant de points que d'équipes qu'elle devance
  // (à égalité de fleurs, les deux équipes ont le meilleur rang).

  // Places de départ : deux orbites de 4 places, échangées par quart de tour (voir placesDepart).
  // Ordre autour du jardin : ouest, nord-ouest, nord, nord-est, est, sud-est, sud, sud-ouest.

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_BOUCLE = 1;      // a : jardinier, b : cases écloses, c : case du centre de la boucle
  var EV_BONUS = 2;       // a : jardinier, b : type, c : case
  var EV_APPARU = 3;      // a : type, b : case
  var EV_MANCHE = 4;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 5;  // a : numéro de manche
  var EV_PELLE = 6;       // a : jardinier, b : case reprise
  var EV_ARROSE = 7;      // a : jardinier, b : cases écloses, c : case
  var EV_BLOQUE = 8;      // a : jardinier (il bute sur les fleurs d'un autre)
  var EV_PLEIN = 9;       // a : numéro de manche (plus de terre nue à prendre : la manche finit)
