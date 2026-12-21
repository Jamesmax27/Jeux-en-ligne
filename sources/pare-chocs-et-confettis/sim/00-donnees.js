/* Pare-Chocs et Confettis — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré
   de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ; sinus et cosinus :
   table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   La nuit, à la fête foraine, des autos tamponneuses tournent sur une piste carrée bordée de caoutchouc.
   Chaque auto avance toute seule et tourne vers la flèche appuyée (rayon de braquage, petite glissade).
   Des bonus brillants apparaissent par vagues, aux mêmes places de chaque quart de piste : le canon à
   confettis donne trois tirs, tout droit devant l'auto ; le bouclier arrête un tir (ou s'éteint au bout de
   8 s). On ne porte qu'un bonus à la fois. Une auto touchée tourbillonne 2 s dans un nuage de confettis,
   puis repart protégée un court instant ; celui qui l'a touchée marque un point. Les autos se cognent et
   se poussent, sans point ; un tir ne touche jamais un coéquipier. Le plus de touches gagne la manche.
   Unités : 1 000 = 1 mètre ; caps en 1 024e de tour. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // autos, au plus
  var PR = 560;                      // rayon d'une auto (contre les autres, les obstacles et la bordure)
  var VMAX = 175;                    // vitesse de croisière (unités par tick) : 3,5 m/s
  var TOURNE = 28;                   // le cap tourne de 28/1 024 de tour par tick : demi-tour en 0,9 s
  var VIRAGE_SERRE = 96;             // écart de cap (1 024e de tour) au-delà duquel le virage est serré…
  var VIRAGE_PCT = 80;               // … l'auto y ralentit à 80 % (rayon de braquage d'environ 0,8 m)
  var ADHERENCE = 3;                 // la vitesse rejoint celle du cap de 3/16 à chaque tick (petite glissade)
  var REBOND = 60;                   // contre la bordure ou un obstacle, la vitesse rebondit à 60 %
  var CHOC_MIN = 70;                 // deux autos qui se cognent s'écartent au moins à cette vitesse
  var TOURNIS = 40;                  // auto touchée : 2 s de tourbillon dans un nuage de confettis…
  var PROTECTION = 50;               // … puis 2,5 s de protection (elle s'arrête si l'auto tire)
  var VIDE_CANON = 1;                // une auto touchée perd les tirs qui lui restaient (1) ou les garde (0)
  var TIRS = 3;                      // un canon à confettis donne 3 tirs
  var RECHARGE = 8;                  // 0,4 s entre deux tirs
  var QV = 420;                      // vitesse d'une boule de confettis (8,4 m/s), tout droit
  var QVIE = 26;                     // portée : 26 ticks (10,9 m)
  var QR = 260;                      // rayon de la boule de confettis
  var QMAX = 32;                     // boules en vol, au plus
  var SOUS_PAS = 200;                // pas de calcul d'une boule (pour ne traverser personne)
  var AIDE_COS = 997;                // aide à la visée : une auto à moins de 13° du cap…
  var AIDE_PORTEE = 9000;            // … et à moins de 9 m attire le tir…
  var AIDE_AVANCE = 50;              // … visé un peu devant elle (50 % du chemin qu'elle fera pendant le vol)
  var BOUCLIER = 160;                // bouclier : 8 s, ou jusqu'au premier tir arrêté
  var PRISE = 1000;                  // on prend un bonus en passant à moins d'1 m de son centre
  var ANNONCE = 20;                  // un bonus est annoncé (faisceau de lumière) 1 s avant de pouvoir être pris
  var VIE_BONUS = 300;               // un bonus que personne ne prend s'éteint 15 s plus tard
  var VAGUE_PREMIERE = 30;           // première vague 1,5 s après « Partez ! »
  // Vagues de bonus selon le nombre de places (2, 4 ou 8) : intervalle (ticks) et nombre de bonus par vague.
  var VAGUES = { 2: [120, 2], 4: [140, 4], 8: [150, 8] };
  var PREPARATION = 60;              // compte à rebours (3 s)
  var ENTRACTE = 130;                // entre deux manches en ligne (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1000;         // une manche en ligne dure 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées de manche : 2 par équipe devancée
  var DEPART = 720;                  // places de départ : à 72 % du demi-côté, face au centre

  var F_BOUCLIER = 1;                // drapeau de niveau : des boucliers apparaissent (une vague sur trois)
  var BONUS_CANON = 1, BONUS_BOUCLIER = 2;

  // --- Modes en ligne (le premier, 2 places, est le mode par défaut du moteur) --------------------
  var MODES = ['duel', 'chacun8', 'chacun4', 'equipes', 'duos'];
  var MODES_MENU = ['chacun8', 'chacun4', 'duel', 'equipes', 'duos'];
  var EQUIPES = {
    duel: [0, 1],
    chacun8: [0, 1, 2, 3, 4, 5, 6, 7],
    chacun4: [0, 1, 2, 3],
    equipes: [0, 0, 0, 0, 1, 1, 1, 1],
    duos: [0, 0, 1, 1, 2, 2, 3, 3],
  };

  // --- Pistes : huit tracés, symétriques par quart de tour --------------------------------------
  // Obstacles d'un quart de piste (répétés aux quatre quarts), en millièmes du demi-côté :
  //   ['c', x, y, rayon, 0, objet] : cylindre ; ['b', x, y, demi-largeur, demi-hauteur, objet] : îlot.
  //   Un obstacle au centre (x = y = 0) n'est posé qu'une fois.
  // Les obstacles laissent libres les huit rayons qui mènent du centre aux places de départ (axes et
  // diagonales) : ils sont entre deux rayons, à 22,5° ou 67,5°.
  // BONUS : rayons (millièmes) des deux jeux de places de bonus, sur les axes et sur les diagonales.
  var CARTES = ['piste', 'kiosque', 'stands', 'poteaux', 'moulinet', 'manege', 'carrefour', 'boudins'];
  var FORMES = [
    // 0. Grande piste : huit poteaux de la grille du plafond.
    [['c', 591, 245, 34, 0, 'poteau'], ['c', 245, 591, 34, 0, 'poteau']],
    // 1. Kiosque central : la cabine du forain au milieu, poteaux au bord.
    [['b', 0, 0, 150, 150, 'kiosque'], ['c', 647, 268, 34, 0, 'poteau'], ['c', 268, 647, 34, 0, 'poteau']],
    // 2. Quatre stands… et quatre de plus : huit petits stands de bonbons entre les allées.
    [['b', 517, 214, 74, 74, 'stand'], ['b', 214, 517, 74, 74, 'stand']],
    // 3. Forêt de poteaux : deux couronnes de poteaux.
    [['c', 286, 118, 36, 0, 'poteau'], ['c', 118, 286, 36, 0, 'poteau'], ['c', 657, 272, 36, 0, 'poteau'], ['c', 272, 657, 36, 0, 'poteau']],
    // 4. Moulinet : quatre longs boudins de caoutchouc en hélice, un plot au centre.
    [['c', 0, 0, 90, 0, 'plot'], ['b', 600, 280, 34, 180, 'boudin']],
    // 5. Manège : un petit manège au centre, des plots de caoutchouc autour.
    [['c', 0, 0, 210, 0, 'manege'], ['c', 591, 245, 56, 0, 'plot'], ['c', 245, 591, 56, 0, 'plot']],
    // 6. Carrefour : les quatre coins comblés par des massifs de lumière, poteaux à mi-chemin.
    [['b', 860, 860, 140, 140, 'massif'], ['c', 388, 161, 34, 0, 'poteau'], ['c', 161, 388, 34, 0, 'poteau']],
    // 7. Boudins : huit courts boudins en travers.
    [['b', 300, 640, 120, 32, 'boudin'], ['b', 640, 300, 32, 120, 'boudin']],
  ];
  var BONUS = [[430, 430], [470, 430], [420, 400], [440, 450], [430, 430], [470, 470], [430, 440], [440, 430]];
  var OBJETS = ['poteau', 'kiosque', 'stand', 'plot', 'boudin', 'manege', 'massif'];
  function demiCote(n) { return n <= 2 ? 7500 : n <= 4 ? 9000 : 10500; }

  // --- Robots ----------------------------------------------------------------------------------------
  // Force 1 (tout petit) à 5 (très fort). v : vitesse (%) ; d : un choix tous les d ticks ; err : erreur
  // sur le point visé ; tire : chance (%) par tick de tirer quand l'aide à la visée trouve une cible
  // dégagée ; large : tire aussi (moins souvent) quand une auto est seulement dans ce cône (cos × 1 024,
  // 0 : jamais) ; avance :
  // ticks d'avance pour viser une auto qui roule ; malin : laisse un bonus qu'un adversaire va prendre avant lui.
  var FORCES = [
    null,
    { v: 78, d: 14, err: 1700, tire: 3, large: 820, avance: 0, malin: 0 },
    { v: 88, d: 9, err: 1100, tire: 7, large: 920, avance: 3, malin: 0 },
    { v: 94, d: 7, err: 500, tire: 22, large: 960, avance: 5, malin: 0 },
    { v: 98, d: 5, err: 250, tire: 45, large: 0, avance: 7, malin: 0 },
    { v: 100, d: 3, err: 100, tire: 90, large: 0, avance: 8, malin: 1 },
  ];
  // Niveau donné par le moteur (1 facile, 2 moyen, 3 difficile) → force.
  var FORCE_CTL = [0, 2, 3, 5];

  // --- Carrière : 20 niveaux d'une manche ----------------------------------------------------------
  // n : autos ; eq : équipes (sinon chacun pour soi) ; ca : piste ; d : durée (s) ; fo : force des robots
  // adverses (fos : une par adversaire) ; fa : force des coéquipiers ; fl : drapeaux ; a : touches à faire
  // (2e étoile) ; b : fois touché, au plus (3e étoile).
  var NIVEAUX = [
    { n: 2, ca: 0, d: 45, fo: 1, fl: 0, a: 6, b: 2 },
    { n: 2, ca: 1, d: 45, fo: 1, fl: 0, a: 6, b: 1 },
    { n: 2, ca: 3, d: 45, fo: 1, fl: 0, a: 6, b: 1 },
    { n: 4, ca: 0, d: 50, fo: 1, fl: 0, a: 10, b: 4 },
    { n: 4, ca: 2, d: 50, fo: 1, fl: F_BOUCLIER, a: 8, b: 3 },
    { n: 4, eq: [0, 1, 0, 1], ca: 5, d: 50, fo: 2, fa: 3, fl: F_BOUCLIER, a: 5, b: 3 },
    { n: 2, ca: 4, d: 50, fo: 2, fl: F_BOUCLIER, a: 5, b: 2 },
    { n: 4, ca: 6, d: 50, fo: 2, fos: [1, 1, 2], fl: F_BOUCLIER, a: 7, b: 3 },
    { n: 8, ca: 0, d: 55, fo: 1, fl: F_BOUCLIER, a: 9, b: 4 },
    { n: 4, ca: 7, d: 55, fo: 2, fos: [1, 2, 2], fl: F_BOUCLIER, a: 8, b: 4 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, d: 55, fo: 2, fa: 2, fl: F_BOUCLIER, a: 7, b: 4 },
    { n: 4, ca: 4, d: 55, fo: 2, fl: F_BOUCLIER, a: 8, b: 5 },
    { n: 4, ca: 3, d: 60, fo: 2, fos: [1, 2, 2], fl: F_BOUCLIER, a: 8, b: 4 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 55, fo: 2, fa: 3, fl: F_BOUCLIER, a: 8, b: 5 },
    { n: 2, ca: 5, d: 55, fo: 3, fl: F_BOUCLIER, a: 6, b: 4 },
    { n: 8, ca: 6, d: 60, fo: 2, fos: [1, 1, 1, 2, 2, 2, 2], fl: F_BOUCLIER, a: 9, b: 5 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 4, d: 60, fo: 3, fa: 3, fl: F_BOUCLIER, a: 6, b: 6 },
    { n: 4, ca: 7, d: 60, fo: 3, fos: [2, 2, 3], fl: F_BOUCLIER, a: 7, b: 6 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 5, d: 60, fo: 3, fos: [2, 2, 2, 3, 3, 3], fa: 4, fl: F_BOUCLIER, a: 7, b: 6 },
    { n: 8, ca: 0, d: 60, fo: 2, fos: [1, 1, 1, 1, 1, 2, 3], fl: F_BOUCLIER, a: 10, b: 5 },
  ];

  // --- Événements (e.ev : [numéro, tick, type, a, b, c]) ------------------------------------------
  var EV_MANCHE = 1;                 // a : manche
  var EV_FIN_MANCHE = 2;             // a : manche
  var EV_TIR = 3;                    // a : tireur, b : numéro de la boule, c : auto visée par l'aide (−1)
  var EV_TOUCHE = 4;                 // a : auto touchée, b : tireur
  var EV_PARE = 5;                   // a : auto au bouclier, b : tireur
  var EV_ECLATE = 6;                 // a, b : point ; c : 0 au bout de sa course, 1 un obstacle, 2 la bordure
  var EV_APPARU = 7;                 // a : places (bits), b : sorte de bonus
  var EV_PRIS = 8;                   // a : auto, b : sorte, c : place
  var EV_CHOC = 9;                   // a, b : autos, c : force du choc
  var EV_MUR = 10;                   // a : auto, b : force, c : 1 obstacle, 0 bordure
  var EV_RETOUR = 11;                // a : auto qui repart (fin du tourbillon)
  var EV_FIN_BOUCLIER = 12;          // a : auto
  var EV_ETEINT = 13;                // a : place du bonus éteint
