/* Guerre des Circuits — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md, section 14.

   Des drones survolent une carte électronique géante, dans le noir. Chacun laisse derrière lui une trace
   lumineuse de sa couleur, large de trois cellules, qui recouvre celle des autres. Chaque seconde, une
   équipe marque des points selon la part du circuit qu'elle tient. Rester une seconde sur un processeur
   le pirate : sa couleur file le long de ses pistes de cuivre ; ce processeur se recharge ensuite dix
   secondes. Une surtension à ramasser triple la largeur de la trace pendant quatre secondes. De temps en
   temps, un balayage de sécurité (annoncé deux secondes avant) passe sur une bande du circuit et en efface
   les traces. Pas de choc entre drones : ils se croisent. Une seule commande : la direction. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // drones, au plus
  var CELL = 400;                    // une cellule de la grille (1 000 = 1 mètre du dessin)
  var PR = 280;                      // rayon d'un drone (contre les composants et le bord)
  var VMAX = 140;                    // vitesse (unités par tick) : 2,8 m/s, sept cellules par seconde
  var INERTIE = 5;                   // la vitesse rejoint celle voulue de 5/16 à chaque tick
  var RB = 600;                      // pinceau : les cellules dont le centre est à moins de 0,6 m (3 de large)
  var RB_SURT = 1800;                // pendant une surtension : 1,8 m (9 cellules de large, trois fois plus)
  var SURT = 80;                     // une surtension dure 4 s
  var SURT_R = 650;                  // on la ramasse en passant à moins de 0,65 m
  var SURT_PREMIERE = 100;           // la première apparaît 5 s après « Partez ! »…
  var SURT_ATTENTE = 160;            // … la suivante 8 s après qu'on l'a ramassée…
  var SURT_VIE = 240;                // … et une surtension que personne ne prend s'éteint au bout de 12 s
  var PROC_TEMPS = 20;               // rester 1 s sur un processeur le pirate…
  var PROC_RECHARGE = 200;           // … puis il se recharge 10 s
  var PROC_VITESSE = 14;             // la couleur file le long des pistes : 14 cellules par tick
  var PAD = 800;                     // demi-côté du socle d'un processeur (2 cellules de chaque côté)
  var BAL_PREMIER = 240;             // premier balayage 12 s après « Partez ! »…
  var BAL_PERIODE = 300;             // … puis toutes les 15 s environ (± 2 s)…
  var BAL_ANNONCE = 40;              // … annoncé 2 s avant (la bande clignote)…
  var BAL_PASSAGE = 24;              // … le faisceau parcourt la bande en 1,2 s
  var BAL_LARGEUR = 17;              // largeur de la bande : 17 % du côté du circuit

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1000;         // en ligne : manches de 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée aux points

  // Drapeaux des règles (la carrière les ajoute un à un ; en ligne et en partie libre : toutes).
  var F_PROC = 1;                    // processeurs à pirater
  var F_SURT = 2;                    // surtensions à ramasser
  var F_BAL = 4;                     // balayages de sécurité
  var F_TOUT = F_PROC | F_SURT | F_BAL;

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

  // Côté de la grille (en cellules) selon le nombre de drones : 32 à deux, 40 à quatre, 48 à huit.
  function tailleGrille(n) { return n <= 2 ? 32 : n <= 4 ? 40 : 48; }

  // Circuits (cartes du moteur). Chaque circuit est décrit pour un quart de la carte, en millièmes du
  // demi-côté (0 au centre, 1 000 au bord), puis reproduit par les huit symétries du carré (quarts de tour
  // et miroirs) : chaque drone voit le même circuit devant lui. Les formes sont posées sur les cellules,
  // puis recopiées cellule par cellule : la symétrie est exacte à toutes les tailles.
  //   ['b', x0, y0, x1, y1, objet]  composant rectangulaire (les cellules de x0 à x1 et de y0 à y1) ;
  //   ['c', x, y, r, objet]         composant rond centré sur une cellule (rayon en millièmes) ;
  //   ['o', x, y, r, objet]         composant rond centré sur un coin de cellules (le centre de la carte : 0, 0) ;
  //   ['p', x, y, pistes]           processeur : socle de 4 × 4 cellules centré sur le coin (x, y), et ses
  //                                 pistes de cuivre, des lignes brisées à angle droit (points en millièmes).
  // Les objets ne servent qu'au dessin.
  var OBJETS = ['resistance', 'condensateur', 'barrette', 'ventilateur', 'dissipateur', 'connecteur', 'quartz', 'bobine', 'puce', 'pile'];
  var CARTES = ['carrefour', 'condensateurs', 'memoire', 'ventilateur', 'bus', 'quartz', 'labyrinthe', 'alimentation'];
  var FORMES = [
    // Carrefour : un processeur au centre, quatre dans les coins, quelques résistances.
    [['p', 0, 0, [[[0, 0], [560, 0]]]],
      ['p', 640, 640, [[[640, 640], [640, 950]]]],
      ['b', 330, 300, 400, 380, 'resistance'], ['b', 880, 0, 1000, 120, 'connecteur']],
    // Condensateurs : un gros condensateur au centre, une couronne de huit autour, quatre processeurs sur les axes.
    [['o', 0, 0, 150, 'condensateur'], ['c', 430, 180, 95, 'condensateur'], ['c', 820, 820, 90, 'condensateur'],
      ['p', 0, 640, [[[0, 640], [0, 960]], [[0, 640], [300, 640]]]]],
    // Mémoire : des barrettes en croix, un processeur au centre et quatre dans les coins.
    [['b', 160, 250, 440, 310, 'barrette'], ['b', 700, 90, 960, 150, 'barrette'],
      ['p', 0, 0, [[[0, 0], [0, 620]]]],
      ['p', 700, 700, [[[700, 700], [400, 700]]]]],
    // Ventilateur : un grand ventilateur au centre, des dissipateurs, quatre processeurs sur les axes.
    [['o', 0, 0, 230, 'ventilateur'], ['b', 380, 620, 460, 720, 'dissipateur'],
      ['p', 0, 560, [[[0, 560], [380, 560]], [[0, 560], [0, 950]]]],
      ['p', 760, 760, [[[760, 760], [760, 450]]]]],
    // Bus : de longues pistes parallèles qui relient quatre processeurs à des connecteurs au bord.
    [['b', 0, 860, 140, 1000, 'connecteur'], ['b', 440, 180, 500, 260, 'puce'],
      ['p', 300, 300, [[[300, 300], [300, 950]], [[300, 300], [120, 300]]]]],
    // Quartz : des cristaux épars, un processeur au centre, quatre sur les axes.
    [['b', 240, 420, 300, 480, 'quartz'], ['b', 560, 140, 620, 200, 'quartz'], ['b', 820, 380, 880, 440, 'quartz'],
      ['p', 0, 0, [[[0, 0], [0, 300]]]],
      ['p', 0, 700, [[[0, 700], [260, 700]]]]],
    // Labyrinthe : des puces en équerre qui font des couloirs, quatre processeurs dans les coins.
    [['b', 260, 140, 520, 200, 'puce'], ['b', 460, 200, 520, 380, 'puce'], ['b', 760, 600, 820, 860, 'puce'],
      ['p', 0, 0, [[[0, 0], [200, 0]]]],
      ['p', 680, 680, [[[680, 680], [680, 380]]]]],
    // Alimentation : des bobines et des piles dans les coins, quatre processeurs sur les axes.
    [['c', 800, 800, 110, 'bobine'], ['c', 300, 160, 70, 'condensateur'], ['b', 520, 360, 600, 420, 'pile'],
      ['p', 0, 600, [[[0, 600], [0, 300]], [[0, 600], [250, 600], [250, 900]]]]],
  ];
  var DEPART = 720;                  // les drones partent sur un cercle à 72 % du demi-côté

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), hésitation
  // (il choisit au hasard parmi ses « err + 1 » meilleures idées), processeurs (0 jamais, 1 seulement tout
  // près, 2 partout), surtensions (0 jamais, 1 tout près, 2 partout), balayage (0 il l'ignore, 1 il évite
  // de peindre dans la bande annoncée, 2 il n'y va plus du tout), vol (envie de recouvrir les traces des
  // autres plutôt que le cuivre nu, sur 100).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 72, d: 16, err: 3, proc: 0, surt: 1, fuit: 0, vol: 0 },     // 1 tout petit
    { v: 82, d: 12, err: 2, proc: 1, surt: 1, fuit: 0, vol: 30 },    // 2 facile
    { v: 90, d: 9, err: 1, proc: 2, surt: 1, fuit: 1, vol: 60 },     // 3 moyen
    { v: 96, d: 6, err: 0, proc: 2, surt: 2, fuit: 1, vol: 80 },     // 4 fort
    { v: 100, d: 4, err: 0, proc: 2, surt: 2, fuit: 2, vol: 100 },   // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : drones (2, 4 ou 8) ; eq : équipes (absent : chacun pour soi) ;
  // ca : circuit ; d : durée de la manche (s) ; fo : force des adversaires ; fos : forces des adversaires une
  // à une, dans l'ordre des drones 1, 2… (remplace fo) ; fa : force des alliés ; fl : règles ; a : part du
  // circuit à tenir au moins une fois (%, 2e étoile) ; b : processeurs à pirater (3e étoile).
  // Le joueur est le drone 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 40, fo: 1, fl: F_PROC, a: 40, b: 1 },
    { n: 2, ca: 3, d: 45, fo: 1, fl: F_PROC, a: 45, b: 2 },
    { n: 4, ca: 0, d: 45, fo: 1, fl: F_PROC, a: 28, b: 2 },
    { n: 2, ca: 1, d: 45, fo: 1, fl: F_PROC | F_SURT, a: 45, b: 2 },
    { n: 4, ca: 5, d: 50, fo: 1, fl: F_PROC | F_SURT, a: 28, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 2, d: 50, fo: 2, fa: 3, fl: F_PROC | F_SURT, a: 50, b: 2 },
    { n: 2, ca: 4, d: 50, fo: 2, fl: F_PROC | F_SURT, a: 45, b: 3 },
    { n: 4, ca: 7, d: 50, fo: 1, fl: F_TOUT, a: 25, b: 2 },
    { n: 8, ca: 0, d: 55, fo: 1, fl: F_TOUT, a: 15, b: 2 },
    { n: 4, ca: 6, d: 55, fo: 2, fl: F_TOUT, a: 25, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, d: 55, fo: 2, fa: 3, fl: F_TOUT, a: 50, b: 2 },
    { n: 4, ca: 3, d: 55, fo: 2, fos: [1, 2, 2], fl: F_TOUT, a: 25, b: 3 },
    { n: 2, ca: 2, d: 55, fo: 3, fl: F_TOUT, a: 45, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 5, d: 55, fo: 1, fa: 3, fl: F_TOUT, a: 28, b: 2 },
    { n: 4, ca: 4, d: 60, fo: 2, fos: [2, 3, 3], fl: F_TOUT, a: 25, b: 3 },
    { n: 8, ca: 7, d: 60, fo: 2, fos: [1, 1, 1, 1, 2, 2, 2], fl: F_TOUT, a: 15, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 6, d: 60, fo: 3, fa: 3, fl: F_TOUT, a: 45, b: 2 },
    { n: 4, ca: 1, d: 60, fo: 3, fl: F_TOUT, a: 25, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 60, fo: 3, fa: 4, fl: F_TOUT, a: 28, b: 2 },
    { n: 8, ca: 3, d: 60, fo: 2, fos: [2, 2, 2, 2, 2, 3, 3], fl: F_TOUT, a: 15, b: 3 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_MANCHE = 1;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 2;  // a : numéro de manche
  var EV_SUR_PROC = 3;    // a : drone qui se pose sur le processeur b (le compte d'une seconde commence)
  var EV_PIRATE = 4;      // a : drone qui pirate le processeur b ; c : cellules de son réseau
  var EV_PROC_PRET = 5;   // a : processeur rechargé
  var EV_SURT_LA = 6;     // a : place de la surtension qui apparaît
  var EV_SURT = 7;        // a : drone qui ramasse la surtension (place b)
  var EV_SURT_FIN = 8;    // a : drone dont la surtension s'éteint
  var EV_SURT_PERDUE = 9; // a : place de la surtension qui s'éteint sans être prise
  var EV_BAL_ANNONCE = 10; // a : sens de la bande (0 : lignes, 1 : colonnes), b : première ligne ou colonne, c : sens du faisceau
  var EV_BAL = 11;        // même chose, quand le faisceau part
  var EV_BAL_FIN = 12;    // a : cellules effacées ; b : cellules effacées au joueur… (une par équipe : voir e.be)
  var EV_RECOUVRE = 13;   // a : drone qui recouvre, b : équipe recouverte (au plus une fois par seconde et par drone)
