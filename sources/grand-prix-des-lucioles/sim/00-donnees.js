/* Grand Prix des Lucioles — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré
   de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ; sinus et cosinus : table
   entière du moteur, 64 directions, valeurs × 1024, interpolée ici à 4 096 directions), aucun accès à la page.

   La nuit, dans un jardin vu à hauteur d'insecte : de tout petits bolides (capsules, coques de noix, jouets)
   pilotés par des insectes casqués font deux tours d'un circuit tracé entre les brins d'herbe, éclairé par des
   lucioles. Le bolide avance tout seul et tourne vers la flèche tenue (avec un rayon de braquage) ; sans
   flèche, il file tout droit. Bords de la piste, cailloux qui arrêtent net, brindilles qui freinent, flaques
   qui font glisser, gouttes de rosée qui tombent à un rythme annoncé (on fait la culbute si on est dessous),
   dalles turbo. Les bolides se tamponnent. Le premier arrivé lance un compte à rebours de 10 secondes ; les
   places d'arrivée donnent les trophées (en équipes, les places des coéquipiers s'additionnent : la plus
   petite somme gagne). Ni bonus, ni raccourci, ni coup de pouce aux derniers.

   Repère : x vers la droite de l'écran, y vers le bas de l'écran, en millièmes de mètre du dessin (1 000 =
   1 mètre ; un bolide mesure un peu plus d'un mètre). Cap : 4 096 par tour, 0 vers la droite, 1 024 vers le
   bas (sens des aiguilles d'une montre à l'écran). */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // bolides, au plus
  var RV = 520;                      // rayon d'un bolide (pour les chocs)
  var HL = 3400;                     // demi-largeur de la piste (6,8 m de large)
  var VMAX = 420;                    // vitesse de pointe (unités par tick) : 8,4 m/s
  var ACC = 32;                      // accélération par tick : pleine vitesse en 0,65 s
  var FREIN = 24;                    // au-dessus de la vitesse permise, on ralentit de 24 par tick
  var ROT = 96;                      // braquage : 96 / 4 096 de tour par tick (rayon de virage 2,8 m)
  var ADH = 10;                      // adhérence : la glisse de côté perd 10/16 par tick…
  var FLAQUE_ADH = 1;                // … 1/16 dans une flaque (on glisse)…
  var FLAQUE_ROT = 60;               // … où l'on braque moins…
  var FLAQUE_ACC = 10;               // … et où l'on accélère mal
  var BRINDILLE_PCT = 55;            // sur une brindille, pas plus de 55 % de la vitesse de pointe…
  var BRINDILLE_FREIN = 70;          // … et l'on freine vite jusque-là
  var TURBO = 26;                    // dalle turbo : 1,3 s…
  var TURBO_PCT = 150;               // … à 150 % de sa vitesse…
  var TURBO_ELAN = 120;              // … avec un élan immédiat
  var CHOC_CAILLOU = 90;             // un caillou arrête net le bolide qui le heurte à plus de 1,8 m/s
  var CHOC_MUR = 170;                // un bord heurté à plus de 3,4 m/s compte comme un choc
  var ROT_MUR = 150;                 // contre un bord ou un caillou, le bolide se remet dans le sens de la piste
  var GOUTTE_R = 1300;               // rayon de l'éclaboussure d'une goutte de rosée
  var AVERT = 26;                    // une goutte grossit 1,3 s avant de tomber (son ombre au sol)
  var CULBUTE = 22;                  // sous une goutte : culbute de 1,1 s (étoiles), arrêt
  var TOURS = 2;                     // deux tours
  var LIGNE_D = 1500;                // première rangée de la grille, 1,5 m avant la ligne…
  var RANG_D = 1300;                 // … la seconde 1,3 m derrière…
  var FILE_D = 1500;                 // … quatre files espacées de 1,5 m
  var ARRIVE_PCT = 50;               // arrivé : il roule au pas, sans plus toucher personne

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var APRES_PREMIER = 200;           // la manche finit 10 s après le premier arrivé…
  var TOUS_ARRIVES = 30;             // … ou 1,5 s après le dernier…
  var DUREE_EN_LIGNE = 1500;         // … ou au bout de 75 s (sécurité)
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe mieux placée qu'une autre

  // Modes (ordre du moteur : le premier sert par défaut ; un groupe de 2 est complet). Le duel est
  // proposé dans les menus, comme les autres.
  var MODES = ['duel', 'chacun8', 'chacun4', 'equipes', 'duos'];
  var MODES_MENU = ['chacun8', 'chacun4', 'duel', 'equipes', 'duos'];
  var EQUIPES = {
    duel: [0, 1],
    chacun8: [0, 1, 2, 3, 4, 5, 6, 7],
    chacun4: [0, 1, 2, 3],
    equipes: [0, 0, 0, 0, 1, 1, 1, 1],
    duos: [0, 0, 1, 1, 2, 2, 3, 3],
  };

  // --- Circuits --------------------------------------------------------------------------------------
  // Chaque circuit est un polygone (sommets en mètres) aux coins arrondis (rayon en mètres, 6 au moins) :
  // tracé fermé, sans croisement, chaque partie à 9 m au moins des parties qui ne la suivent pas (contrôlé
  // par outils/sim.mjs plan et par les essais). La ligne de départ et d'arrivée est au milieu du premier côté,
  // assez long pour la grille. Obstacles placés le long de la piste : s (mètres depuis la ligne, dans le sens
  // de la course), d (mètres à droite du centre de la piste, négatif à gauche) :
  //   ['u', s, d]                   dalle turbo (1,6 m de côté)
  //   ['b', s, d0, d1]              brindille en travers, de d0 à d1
  //   ['c', s, d, r]                caillou de rayon r
  //   ['f', s, d, ls, ld]           flaque (ellipse de demi-axes ls le long, ld en travers)
  //   ['g', s, d, periode, phase]   goutte de rosée : tombe toutes les « periode » ticks
  var CARTES = ['bordure', 'champignons', 'mare', 'racines', 'pots', 'feuilles', 'potager', 'grandtour'];
  var CIRCUITS = [
    // 0. La bordure : un grand rectangle le long de la bordure de pierres.
    { p: [[0, 0, 8], [46, 0, 8], [46, 30, 8], [0, 30, 8]],
      o: [['u', 36, 0], ['u', 105, 1.6],
        ['b', 52, -3.4, 0.4], ['b', 119, -0.6, 3.4],
        ['c', 66, 1.6, 0.7], ['c', 128, -1.8, 0.7],
        ['f', 22, -1.6, 3, 1.8], ['f', 92, 1.4, 3.2, 1.8],
        ['g', 44, 1.2, 64, 0], ['g', 112, -1.2, 70, 30]] },
    // 1. Le rond des champignons : une encoche en pointe où les bolides se serrent.
    { p: [[0, 0, 8], [50, 0, 8], [50, 32, 8], [34, 32, 8], [25, 20, 6], [16, 32, 8], [0, 32, 8]],
      o: [['u', 36, -1.6], ['u', 118, 1.4],
        ['b', 48, -3.4, -0.6], ['b', 132, 0.6, 3.4],
        ['c', 77, -1.8, 0.7], ['c', 104, 1.6, 0.8],
        ['f', 22, 0.8, 3, 2], ['f', 90, -1, 3, 1.8],
        ['g', 64, 0, 60, 0], ['g', 146, 1.4, 70, 35]] },
    // 2. La mare : un long hexagone tourné à gauche, des flaques partout.
    { p: [[40, 0, 10], [0, 0, 10], [-14, 14, 8], [0, 28, 10], [40, 28, 10], [54, 14, 8]],
      o: [['u', 70, 1.6], ['u', 122, -1.0],
        ['b', 38, 0.4, 3.4], ['b', 140, -3.4, -0.8],
        ['c', 52, -1.8, 0.6], ['c', 96, 1.2, 0.8],
        ['f', 18, -1.2, 3.4, 1.8], ['f', 80, -1.6, 4, 1.6], ['f', 110, 0.6, 3, 2],
        ['g', 27, 1.0, 64, 10], ['g', 62, -1.0, 66, 40]] },
    // 3. Les racines : deux épingles serrées entre les racines, tournées à gauche.
    { p: [[38, 0, 8], [0, 0, 8], [0, 30, 6], [12, 30, 6], [12, 13, 6], [26, 13, 6], [26, 30, 6], [38, 30, 6]],
      o: [['u', 30, 0], ['u', 116, 1.4],
        ['b', 20, 0.8, 3.4], ['b', 60, -3.4, -0.4], ['b', 86, 0.4, 3.4],
        ['c', 46, -2.0, 0.7], ['c', 98, -1.6, 0.8],
        ['f', 72, 1.0, 3, 1.8], ['f', 130, -0.8, 3, 1.8],
        ['g', 36, -1.2, 62, 0], ['g', 112, -0.8, 70, 25]] },
    // 4. Les pots de fleurs : un grand L autour des pots, tourné à gauche.
    { p: [[0, 40, 8], [46, 40, 8], [46, 18, 8], [24, 18, 8], [24, 0, 8], [0, 0, 8]],
      o: [['u', 40, -2.2], ['u', 106, 1.6],
        ['b', 30, -3.4, -0.6], ['b', 82, 0.6, 3.4],
        ['c', 58, 1.6, 0.7], ['c', 72, -1.6, 0.7], ['c', 118, -1.4, 0.6],
        ['f', 92, -0.6, 3, 2], ['f', 128, 0.4, 3, 1.8],
        ['g', 48, 0, 60, 20], ['g', 113, 1.2, 68, 0]] },
    // 5. Les feuilles mortes : un triangle rapide, une bosse sur la ligne droite.
    { p: [[42, 42, 14], [0, 0, 10], [30, 0, 8], [38, -6, 8], [46, 0, 8], [84, 0, 12]],
      o: [['u', 62, 0], ['u', 100, -1.4],
        ['b', 38, -3.4, -0.8], ['b', 104, 0.4, 3.4],
        ['c', 22, 2.0, 0.7], ['c', 80, 1.6, 0.8],
        ['f', 48, 0.6, 3, 1.8], ['f', 122, -0.8, 3.2, 2],
        ['g', 14, -1.0, 60, 0], ['g', 70, 1.0, 64, 30], ['g', 128, 0, 70, 10]] },
    // 6. Le potager : un escalier entre les rangs, tourné à gauche.
    { p: [[0, 20, 7], [50, 20, 7], [50, -12, 7], [30, -12, 6], [30, 0, 6], [0, 0, 7]],
      o: [['u', 31, 0.3], ['u', 90, -1.4],
        ['b', 38, -3.4, -0.4], ['b', 120, 0.6, 3.4],
        ['c', 52, -1.8, 0.7], ['c', 78, 1.8, 0.7],
        ['f', 23, -0.8, 3, 1.8], ['f', 106, 0.8, 3, 2],
        ['g', 60, 0, 62, 0], ['g', 136, 1.2, 70, 30]] },
    // 7. Le grand tour : un grand rectangle avec deux chicanes.
    { p: [[52, 0, 8], [52, 30, 8], [32, 30, 6], [26, 24, 6], [20, 30, 6], [0, 30, 8], [0, 0, 8], [20, 0, 6], [26, 6, 6], [32, 0, 6]],
      o: [['u', 52, 0], ['u', 76, 1.6], ['u', 129, -1.4],
        ['b', 24, 0.4, 3.4], ['b', 100, -3.4, -0.6],
        ['c', 38, -1.8, 0.7], ['c', 64, 1.8, 0.7], ['c', 115, -1.8, 0.7],
        ['f', 12, 0.6, 3, 1.8], ['f', 90, -0.6, 3.2, 2],
        ['g', 44, 1.2, 60, 0], ['g', 140, -1.0, 68, 30]] },
  ];
  // Sorte d'obstacle → bit du masque (la carrière n'en montre que certaines ; en ligne : toutes).
  var BITS = { u: 1, b: 2, c: 4, f: 8, g: 16 };
  var TOUT = 31;

  // Forces des robots : v (vitesse de pointe, % : un vrai joueur et le bolide du joueur dans la carrière
  // roulent à 100 %), d (ticks entre deux décisions), err (écart à la trajectoire, millièmes), regard
  // (échantillons de piste regardés devant), goutte (% de chances de voir venir une goutte), huit (1 : il ne
  // tient que les 8 directions de la croix, comme un joueur sur téléphone), double (1 : il double).
  var FORCES = [
    null,
    { v: 78, d: 9, err: 1100, regard: 4, goutte: 25, huit: 1, double: 0 },   // 1 tout petit
    { v: 86, d: 7, err: 700, regard: 5, goutte: 50, huit: 1, double: 0 },    // 2 débutant
    { v: 92, d: 5, err: 420, regard: 5, goutte: 75, huit: 1, double: 1 },    // 3 moyen
    { v: 97, d: 4, err: 250, regard: 6, goutte: 90, huit: 0, double: 1 },    // 4 fort
    { v: 100, d: 3, err: 120, regard: 6, goutte: 100, huit: 0, double: 1 },  // 5 très fort
  ];
  // Niveau des robots en ligne (1 facile, 2 moyen, 3 difficile) → force.
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n bolides (le joueur est le 0), eq (équipes, sinon chacun pour
  // soi), ca (circuit), m (obstacles montrés : masque de BITS), fo (force des robots adverses ; fos : une par
  // adversaire), fa (force des coéquipiers), dv (écart à la vitesse des adversaires, en points de % : réglé
  // par outils/sim.mjs niveaux), a (défi : à l'arrivée en a secondes au plus), b (défi : b chocs au plus).
  var NIVEAUX = [
    { n: 2, ca: 0, m: 0, fo: 1, dv: 22, a: 32, b: 2 },
    { n: 3, ca: 1, m: 1, fo: 1, dv: 22, a: 35, b: 2 },
    { n: 4, ca: 2, m: 3, fo: 1, dv: 19, a: 35, b: 2 },
    { n: 4, ca: 3, m: 7, fo: 2, dv: 8, a: 36, b: 3 },
    { n: 5, ca: 4, m: 7, fo: 2, dv: 4, a: 37, b: 3 },
    { n: 4, eq: [0, 0, 1, 1], ca: 5, m: 7, fo: 2, fa: 2, dv: -1, a: 35, b: 4 },
    { n: 5, ca: 6, m: 15, fo: 2, dv: 8, a: 37, b: 3 },
    { n: 6, ca: 7, m: 31, fo: 2, dv: 8, a: 39, b: 3 },
    { n: 6, ca: 0, m: 31, fo: 3, dv: 2, a: 36, b: 2 },
    { n: 8, ca: 1, m: 31, fos: [2, 3, 2, 3, 2, 3, 2], dv: 4, a: 40, b: 4 },
    { n: 6, eq: [0, 0, 1, 1, 2, 2], ca: 2, m: 31, fo: 3, fa: 3, dv: -1, a: 36, b: 2 },
    { n: 7, ca: 3, m: 31, fo: 3, dv: 2, a: 38, b: 2 },
    { n: 8, ca: 4, m: 31, fo: 3, dv: -1, a: 38, b: 3 },
    { n: 8, eq: [0, 0, 0, 0, 1, 1, 1, 1], ca: 5, m: 31, fo: 3, fa: 3, dv: 0, a: 37, b: 3 },
    { n: 8, ca: 6, m: 31, fos: [3, 3, 4, 3, 3, 4, 3], dv: -8, a: 36, b: 3 },
    { n: 8, ca: 7, m: 31, fo: 4, dv: -10, a: 38, b: 3 },
    { n: 6, eq: [0, 0, 1, 1, 2, 2], ca: 0, m: 31, fo: 4, fa: 3, dv: -11, a: 35, b: 1 },
    { n: 8, ca: 1, m: 31, fos: [4, 5, 4, 4, 5, 4, 4], dv: -10, a: 39, b: 3 },
    { n: 8, eq: [0, 0, 0, 0, 1, 1, 1, 1], ca: 3, m: 31, fo: 4, fa: 4, dv: -2, a: 37, b: 1 },
    { n: 8, ca: 7, m: 31, fos: [5, 4, 5, 4, 5, 4, 5], dv: -11, a: 38, b: 3 },
  ];

  // Évènements (pour le dessin, les sons et les essais) : [numéro, tick, type, a, b, c].
  var EV_TURBO = 1;                  // a prend une dalle turbo
  var EV_CAILLOU = 2;                // a heurte un caillou (b : son numéro) et s'arrête net
  var EV_GOUTTE = 3;                 // a est sous la goutte b quand elle tombe : culbute
  var EV_TAMPON = 4;                 // a et b se tamponnent (c : force du choc)
  var EV_MUR = 5;                    // a heurte un bord de la piste
  var EV_TOUR = 6;                   // a commence son tour b (2 : le dernier)
  var EV_ARRIVEE = 7;                // a passe la ligne d'arrivée, à la place b
  var EV_MANCHE = 8;                 // « Partez ! » (a : manche)
  var EV_FIN_MANCHE = 9;             // fin de la manche a
  var EV_GLISSE = 10;                // a entre dans une flaque
  var EV_BRINDILLE = 11;             // a roule sur une brindille
  var EV_PLOUF = 12;                 // la goutte a tombe (b : nombre de bolides touchés)
  var EV_DEBOUT = 13;                // a repart après sa culbute
