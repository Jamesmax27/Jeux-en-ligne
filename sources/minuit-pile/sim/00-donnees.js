/* Minuit Pile — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024, interpolée), aucun
   accès à la page. Voir docs/cadrage-jeux-de-fete.md.

   Sur le cadran d'une horloge géante, en haut d'une tour, la nuit, au-dessus de la ville. Les aiguilles
   balaient le cadran en tournant autour du moyeu : les aiguilles basses (dorées, au ras du sol) se sautent,
   les aiguilles hautes (bleues, à hauteur de tête) se passent en se baissant. Une aiguille qui touche un
   personnage le sort de la manche : il regarde la suite depuis le rebord. L'horloge accélère, change de sens
   (toujours annoncé deux secondes avant), ajoute des aiguilles ; à minuit, elle s'emballe. Le dernier en jeu
   (la dernière équipe) gagne la manche. Bousculade : « Charger » donne un coup d'épaule ; celui qui le reçoit
   culbute une seconde et ne peut ni sauter ni se baisser. Aucun coin du cadran n'est à l'abri : le moyeu est
   un pilier où l'on ne monte pas, et les aiguilles vont du moyeu jusqu'au bord. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // personnages, au plus
  var PR = 360;                      // rayon d'un personnage (1 000 = 1 mètre du dessin)
  var VMAX = 140;                    // vitesse de course (unités par tick) : 2,8 m/s
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick
  var ACCROUPI = 45;                 // accroupi, on avance à 45 % de sa vitesse
  // Sauter et se baisser : un geste dure GESTE ticks ; il protège des ticks PROTEGE_DE à PROTEGE_A après
  // l'appui (l'aiguille qui passe à ce moment-là ne touche pas) ; le geste suivant attend RECHARGE ticks
  // après la fin du précédent. Une aiguille basse est franchie en l'air, une haute accroupi.
  var GESTE = 12;                    // 0,6 s
  var PROTEGE_DE = 1, PROTEGE_A = 10;
  var RECHARGE = 4;                  // 0,2 s
  var PILE = 4;                      // franchir une aiguille dans les 4 premiers ticks du geste : « pile ! »
  // Bousculade (coup d'épaule).
  var CHARGE_VIT = 380;              // ruée à 7,6 m/s…
  var CHARGE_DUREE = 8;              // … pendant 0,4 s…
  var CHARGE_RECHARGE = 40;          // … puis 2 s avant la suivante
  var TOUCHE = 90;                   // une charge touche un personnage à 2 rayons + 9 cm
  var CULBUTE = 20;                  // personnage bousculé : culbute d'une seconde (ni saut ni baisse)…
  var ETOURDI = 40;                  // … puis sa charge revient deux secondes plus tard
  var CULBUTE_VIT = 230;             // il part dans le sens de la charge

  // Le cadran. Le moyeu (au centre) est un pilier : on ne peut pas y monter.
  var MOYEU = 1000;                  // rayon du moyeu
  function rayonCadran(n) { return n <= 2 ? 5600 : n <= 4 ? 7000 : 8800; }
  var DEPART = 560;                  // départs à 56 % du chemin entre le moyeu et le bord
  var REBORD = 1150;                 // les personnages sortis regardent depuis le rebord, à 1,15 m du bord
  // Aiguilles. Angle : TOUR unités par tour ; vitesse : unités par tick.
  var TOUR = 1 << 20;
  var PERIODE_MIN = 12;              // à minuit, l'horloge s'emballe jusqu'à un tour en 12 ticks (0,6 s)
  var ANNONCE = 40;                  // nouvelle aiguille et changement de sens annoncés 2 s avant
  var DEMARRAGE = 60;                // au « Partez ! », la première aiguille prend sa vitesse en 3 s
  var FINALE_PAS = 20;               // à minuit, l'horloge accélère chaque seconde…
  var FINALE_PCT = 106;              // … de 6 % 
  // Aiguilles ralenties (demande du propriétaire, issue #642 : « les aiguilles tournent trop vite ») : chaque
  // palier de vitesse des programmes dure RALENTI % de sa durée écrite, d'autant plus que la manche commence
  // (instant du palier en secondes, puis pourcentage) ; les premiers niveaux de la carrière ralentissent encore
  // de RALENTI_DEBUT points (niveau 1, 2…) ; après le niveau RALENTI_FIN, le ralenti n'est que de moitié.
  // Minuit et l'emballement de la fin ne changent pas.
  var RALENTI = [[10, 130], [20, 120], [30, 112], [1e9, 106]];
  var RALENTI_DEBUT = [30, 24, 18, 12, 6];
  var RALENTI_FIN = 10;
  var LIMITE = 1800;                 // sécurité : une manche s'arrête au bout de 90 s (jamais atteint)

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var MANCHES_EN_LIGNE = 3;          // en ligne : 3 manches de 40 à 60 s (minuit sonne à 46 s au plus)
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe sortie avant la sienne

  // Drapeaux des règles (la carrière les introduit une à une ; en ligne, tout est là).
  var F_HAUTE = 1;                   // aiguilles hautes (sans elles, toutes les aiguilles sont basses)
  var F_SENS = 2;                    // changements de sens
  var F_CHARGE = 4;                  // coup d'épaule
  var F_TOUT = 7;

  // Modes (ordre du moteur : le premier sert par défaut ; un groupe de 2 est complet).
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

  // Cadrans (cartes du moteur). Le cadran est le même pour tous ; ce qui change, c'est le programme des
  // aiguilles. r : anneaux qui tournent (1 : tout le cadran ; 2 : un anneau intérieur et un anneau extérieur,
  // séparés à mi-chemin entre le moyeu et le bord) et leur sens au départ ; b : aiguilles [anneau, angle (en
  // 64es de tour, compté depuis la première aiguille), 0 basse ou 1 haute, apparition (s)] ; v : paliers de
  // vitesse [instant (s), anneau, durée d'un tour (dixièmes de s)] ; s : changements de sens [instant (s),
  // anneau] ; m : minuit (s), quand l'horloge s'emballe. Chaque anneau a au moins deux aiguilles à minuit :
  // la fin de la manche est garantie (cadrage du jeu).
  var CARTES = ['cadran', 'balancier', 'engrenages', 'carillon', 'eclipse', 'girouette', 'lune', 'beffroi'];
  var PROGRAMMES = [
    // Le grand cadran : le rythme de base, une aiguille de plus de temps en temps.
    { r: [1], b: [[0, 0, 0, 0], [0, 32, 1, 10], [0, 16, 0, 26], [0, 48, 1, 38]],
      v: [[0, 0, 56], [8, 0, 49], [18, 0, 44], [28, 0, 40], [38, 0, 37]], s: [[16, 0], [30, 0], [42, 0]], m: 46 },
    // Le balancier : l'horloge hésite et repart sans cesse dans l'autre sens.
    { r: [1], b: [[0, 0, 0, 0], [0, 32, 1, 6], [0, 16, 0, 22], [0, 48, 1, 34]],
      v: [[0, 0, 54], [12, 0, 47], [24, 0, 42], [34, 0, 38]], s: [[6, 0], [11, 0], [17, 0], [23, 0], [28, 0], [33, 0], [38, 0], [42, 0]], m: 46 },
    // Les engrenages : deux anneaux qui tournent en sens contraire.
    { r: [1, -1], b: [[0, 0, 0, 0], [1, 32, 0, 0], [1, 0, 1, 12], [0, 32, 1, 22], [1, 16, 0, 32], [0, 16, 0, 40]],
      v: [[0, 0, 60], [0, 1, 64], [14, 0, 52], [14, 1, 55], [28, 0, 44], [28, 1, 46], [38, 0, 38], [38, 1, 39]], s: [[20, 0], [20, 1], [36, 0], [36, 1]], m: 47 },
    // Le carillon : un palier de vitesse toutes les quatre secondes, à chaque coup de cloche.
    { r: [1], b: [[0, 0, 0, 0], [0, 32, 1, 12], [0, 16, 0, 28], [0, 48, 1, 36]],
      v: [[0, 0, 62], [4, 0, 58], [8, 0, 54], [12, 0, 51], [16, 0, 48], [20, 0, 46], [24, 0, 44], [28, 0, 42], [32, 0, 40], [36, 0, 38], [40, 0, 37]],
      s: [[18, 0], [34, 0]], m: 45 },
    // L'éclipse : deux anneaux dans le même sens, l'extérieur plus rapide.
    { r: [1, 1], b: [[0, 0, 0, 0], [1, 16, 0, 0], [1, 48, 1, 10], [0, 32, 1, 18], [1, 32, 0, 30], [0, 16, 0, 38]],
      v: [[0, 0, 66], [0, 1, 54], [16, 0, 58], [16, 1, 48], [30, 0, 48], [30, 1, 42], [40, 0, 42], [40, 1, 37]], s: [[24, 0], [24, 1], [42, 1]], m: 47 },
    // La girouette : des aiguilles hautes d'abord, et des changements de sens par deux.
    { r: [1], b: [[0, 0, 1, 0], [0, 32, 0, 9], [0, 16, 1, 24], [0, 48, 0, 36]],
      v: [[0, 0, 54], [10, 0, 47], [22, 0, 42], [34, 0, 39], [42, 0, 37]], s: [[14, 0], [17, 0], [29, 0], [32, 0], [41, 0], [44, 0]], m: 47 },
    // Le clair de lune : deux aiguilles en croix dès le début, qui accélèrent lentement.
    { r: [1], b: [[0, 0, 0, 0], [0, 32, 0, 0], [0, 16, 1, 16], [0, 48, 1, 30]],
      v: [[0, 0, 72], [10, 0, 62], [22, 0, 52], [32, 0, 45], [40, 0, 39]], s: [[20, 0], [36, 0]], m: 47 },
    // Le beffroi : tout va plus vite, et minuit sonne plus tôt.
    { r: [1], b: [[0, 0, 0, 0], [0, 32, 1, 6], [0, 16, 0, 16], [0, 48, 1, 26]],
      v: [[0, 0, 48], [8, 0, 43], [18, 0, 39], [28, 0, 37], [36, 0, 36]], s: [[12, 0], [22, 0], [32, 0], [38, 0]], m: 41 },
  ];

  // Force d'un robot : v (vitesse en % de celle d'un joueur), d (ticks entre deux choix de place), err (écart
  // du geste en ticks, tiré pour chaque aiguille), oubli (‰ de chances d'oublier une aiguille), prevoit (1 : il
  // connaît le programme annoncé — sens, aiguille nouvelle ; 0 : il croit que l'horloge garde sa vitesse), deux
  // (1 : il prévoit les deux aiguilles suivantes ensemble), pile (il vise ce tick du geste), chasse (chance sur
  // 100, à chaque choix de place, d'aller bousculer quelqu'un), ose (chance sur 100, à chaque tick, de charger
  // quand c'est possible), malin (1 : il charge celui qu'une aiguille va atteindre et garde le temps de sauter
  // ensuite ; 0 : il charge au jugé), esquive (0 jamais ; 1 il s'écarte d'une charge lancée sur lui ; 2 il se
  // tient aussi loin des adversaires prêts à charger).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 70, d: 14, err: 4, oubli: 200, prevoit: 0, deux: 0, pile: 6, chasse: 10, ose: 3, malin: 0, esquive: 0 },   // 1 tout petit
    { v: 84, d: 11, err: 3, oubli: 55, prevoit: 0, deux: 0, pile: 6, chasse: 18, ose: 5, malin: 0, esquive: 0 },    // 2 débutant
    { v: 92, d: 8, err: 2, oubli: 22, prevoit: 1, deux: 1, pile: 5, chasse: 22, ose: 30, malin: 1, esquive: 1 },    // 3 moyen
    { v: 100, d: 6, err: 1, oubli: 8, prevoit: 1, deux: 1, pile: 4, chasse: 28, ose: 50, malin: 1, esquive: 2 },    // 4 fort
    { v: 100, d: 4, err: 0, oubli: 0, prevoit: 1, deux: 1, pile: 3, chasse: 34, ose: 80, malin: 1, esquive: 2 },    // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : personnages (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : cadran ; fo : force des adversaires ; fos : forces des adversaires une à une (dans l'ordre des
  // personnages 1, 2…, remplace fo) ; fa : force des alliés ; fl : règles ; a : aiguilles à franchir (2e étoile) ;
  // b : aiguilles franchies « pile » (3e étoile). Le joueur est le personnage 0.
  var NIVEAUX = [
    { n: 2, ca: 0, fo: 1, fl: 0, a: 8, b: 3 },
    { n: 4, ca: 6, fo: 1, fl: 0, a: 12, b: 5 },
    { n: 2, ca: 6, fo: 1, fl: F_HAUTE, a: 7, b: 2 },
    { n: 2, ca: 1, fo: 1, fl: F_HAUTE | F_SENS, a: 5, b: 2 },
    { n: 4, ca: 5, fo: 1, fl: F_TOUT, a: 8, b: 3 },
    { n: 4, eq: [0, 1, 0, 1], ca: 0, fo: 2, fa: 3, fl: F_TOUT, a: 12, b: 4 },
    { n: 2, ca: 2, fo: 2, fl: F_TOUT, a: 8, b: 3 },
    { n: 8, ca: 3, fo: 1, fl: F_TOUT, a: 13, b: 5 },
    { n: 4, ca: 4, fo: 2, fos: [1, 2, 2], fl: F_TOUT, a: 12, b: 4 },
    { n: 2, ca: 7, fo: 2, fl: F_TOUT, a: 8, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, fo: 2, fa: 3, fl: F_TOUT, a: 11, b: 4 },
    { n: 4, ca: 2, fo: 2, fos: [1, 1, 2], fl: F_TOUT, a: 16, b: 6 },
    { n: 2, ca: 5, fo: 2, fl: F_TOUT, a: 8, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 6, fo: 2, fa: 3, fl: F_TOUT, a: 18, b: 7 },
    { n: 4, ca: 7, fo: 2, fos: [1, 2, 2], fl: F_TOUT, a: 14, b: 6 },
    { n: 8, ca: 0, fo: 2, fos: [1, 1, 1, 1, 2, 2, 2], fl: F_TOUT, a: 16, b: 6 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 4, fo: 3, fa: 3, fl: F_TOUT, a: 8, b: 3 },
    { n: 4, ca: 1, fo: 3, fos: [2, 3, 3], fl: F_TOUT, a: 13, b: 5 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, fo: 2, fa: 4, fl: F_TOUT, a: 15, b: 6 },
    { n: 8, ca: 7, fo: 2, fos: [1, 1, 1, 2, 2, 2, 3], fl: F_TOUT, a: 15, b: 6 },
  ];


  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_SAUT = 1;        // a : qui saute
  var EV_BAISSE = 2;      // a : qui se baisse
  var EV_FRANCHI = 3;     // a : qui franchit l'aiguille b (c : 1 « pile »)
  var EV_SORTI = 4;       // a : qui est touché par l'aiguille b et sort (c : 1 + qui l'avait bousculé, ou 0)
  var EV_CHARGE = 5;      // a : qui charge
  var EV_CHOC = 6;        // a : qui charge, b : qui culbute
  var EV_DOUBLE = 7;      // a, b : deux charges de face (les deux culbutent)
  var EV_DEBOUT = 8;      // a : qui se relève
  var EV_BOUSCULE = 9;    // a, b : deux personnages qui se heurtent sans charger
  var EV_MANCHE = 10;     // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 11; // a : numéro de manche
  var EV_ANNONCE = 12;    // a : 2 nouvelle aiguille (b : laquelle), 3 changement de sens (b : anneau), 4 minuit
  var EV_AIGUILLE = 13;   // a : aiguille qui apparaît
  var EV_SENS = 14;       // a : anneau qui change de sens
  var EV_VITESSE = 15;    // a : anneau qui accélère (palier ou minuit)
  var EV_MINUIT = 16;     // minuit : l'horloge s'emballe
