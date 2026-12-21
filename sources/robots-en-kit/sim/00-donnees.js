/* Robots en Kit — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré de
   l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ; sinus et cosinus : table
   entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page. Voir docs/cadrage-jeux-de-fete.md.

   Un atelier de robots, la nuit. Une commande (une liste de pièces) est montrée quatre secondes, puis cachée.
   Chacun court chercher les pièces dans les rayons et les rapporte à son établi, une à la fois. Une commande
   juste et complète rapporte autant de points que de pièces, et la suivante arrive ; une mauvaise pièce la
   fait rater (l'établi se vide, pas de points, la suivante arrive). L'ordre ne compte pas. Le bouton Charger
   donne un coup d'épaule : l'adversaire fait une culbute et lâche la pièce qu'il porte. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  // ===== Réglages (tout ce qui se règle est ici) =====================================================
  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // mécaniciens, au plus
  var PR = 360;                      // rayon d'un mécanicien (1 000 = 1 mètre du dessin)
  var SR = 190;                      // rayon d'une pièce posée au sol
  var VMAX = 150;                    // vitesse de course (unités par tick) : 3 m/s
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick
  var CHARGE_VIT = 380;              // charge : ruée à 7,6 m/s…
  var CHARGE_DUREE = 8;              // … pendant 0,4 s…
  var CHARGE_RECHARGE = 40;          // … puis 2 s avant la suivante
  var TOUCHE = 90;                   // une charge touche un mécanicien à 2 rayons + 9 cm
  var CULBUTE = 20;                  // mécanicien chargé : culbute d'une seconde, puis il se relève…
  var ETOURDI = 40;                  // … étourdi : sa charge revient deux secondes plus tard
  var CULBUTE_VIT = 230;             // il part dans le sens de la charge
  var ROULE_VIT = 240;               // pièce lâchée sous le choc : elle roule dans le sens de la charge…
  var ROULE_FREIN = 13;              // … en ralentissant (× 13/16 par tick)
  var PRISE_ATTENTE = 8;             // … et personne ne la ramasse pendant 0,4 s
  var PORTEE = 300;                  // on prend ou pose à moins de 30 cm (bord du corps contre bord du bac)
  var GESTE = 4;                     // 0,2 s entre deux gestes « Prendre / Poser »
  var NSOL = 12;                     // pièces au sol, au plus (la plus ancienne disparaît s'il en faut une de plus)
  var SOL_DUREE = 400;               // une pièce au sol disparaît au bout de 20 s
  var AFFICHE = 80;                  // la commande est montrée 4 s
  var TAILLE_MIN = 3;                // première commande : 3 pièces…
  var TAILLE_MAX = 6;                // … une de plus à chaque commande réussie, 6 au plus
  var SORTES = 10;                   // sortes de pièces

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1000;         // en ligne : manches de 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée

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

  // Sortes de pièces (la scène et les images de la commande en dessinent chacune une forme et une couleur).
  var PIECES = ['roue', 'bras', 'tete', 'antenne', 'ressort', 'helice', 'chenille', 'oeil', 'engrenage', 'pile'];

  // Ateliers (cartes du moteur), sur un atelier carré de demi-côté 8,375 m. Chaque élément est donné dans le
  // huitième de l'atelier où 0 ≤ y ≤ x (celui de la place 0), puis recopié par les huit symétries du carré
  // (quarts de tour et miroirs) : un élément sur un axe ou une diagonale existe en quatre exemplaires, un autre
  // en huit. Chaque place voit donc le même atelier, à la même distance de chaque sorte de pièce.
  //   ['r', x, y, a, b, s1, s2…]  étagère de bacs (boîte de demi-côtés a et b, partagée en bacs égaux le long de
  //                               son grand côté ; une sorte de pièce par bac, dans l'ordre des x ou des y croissants)
  //   ['b', x, y, a, b, objet]    obstacle en boîte ;  ['c', x, y, r, objet]  obstacle rond
  // Une étagère sur un axe s'allonge le long de l'axe, une étagère sur une diagonale est carrée (un bac).
  var CARTES = ['allees', 'carrousel', 'chantier', 'ilots', 'couloirs', 'etoile', 'damier', 'portique'];
  var FORMES = [
    // Allées : une croix d'étagères au milieu, autour d'une statue de robot.
    [['c', 0, 0, 600, 'statue'], ['r', 2900, 0, 1200, 320, 0, 1, 2], ['r', 3300, 3300, 360, 360, 3], ['r', 4800, 4800, 360, 360, 4],
      ['r', 5300, 2100, 320, 800, 5, 6], ['r', 3000, 1700, 450, 320, 7], ['r', 5300, 0, 320, 450, 8], ['r', 6200, 6200, 360, 360, 9],
      ['b', 7800, 7800, 575, 575, 'caisse'], ['c', 1500, 1500, 300, 'pilier']],
    // Carrousel : un grand bac au milieu, que tout le monde se dispute, et des anneaux de bacs autour.
    [['r', 0, 0, 450, 450, 9], ['r', 2700, 0, 320, 450, 0], ['r', 1950, 1950, 330, 330, 1], ['r', 4800, 0, 900, 320, 2, 3],
      ['r', 3500, 3500, 360, 360, 4], ['r', 3700, 1800, 320, 400, 5], ['r', 5200, 3300, 320, 800, 6, 7], ['r', 6300, 6300, 360, 360, 8],
      ['b', 7800, 7800, 575, 575, 'cuve']],
    // Chantier : une presse au milieu, des bacs éparpillés entre les robots à moitié montés.
    [['b', 0, 0, 700, 700, 'presse'], ['r', 3200, 0, 1200, 320, 0, 8, 9], ['r', 2100, 2100, 330, 330, 1], ['r', 3700, 1900, 450, 320, 2],
      ['r', 3500, 3500, 360, 360, 3], ['r', 5300, 1900, 320, 450, 4], ['r', 5200, 3600, 320, 450, 5], ['r', 5150, 5150, 330, 330, 7],
      ['r', 6500, 6500, 360, 360, 6]],
    // Îlots : des blocs de quatre bacs, avec de larges passages.
    [['c', 0, 0, 500, 'pilier'], ['r', 3400, 400, 400, 400, 0], ['r', 4200, 400, 400, 400, 1], ['r', 4400, 4400, 400, 400, 2],
      ['r', 5200, 4400, 400, 400, 3], ['r', 5200, 5200, 400, 400, 4], ['r', 4400, 2200, 800, 400, 5, 6], ['r', 1700, 1700, 400, 400, 7],
      ['r', 6500, 6500, 360, 360, 8], ['r', 1700, 0, 400, 400, 9]],
    // Couloirs : deux anneaux de longues étagères autour d'un bac du milieu.
    [['r', 0, 0, 450, 450, 7], ['r', 2200, 0, 320, 1200, 0, 1, 0], ['r', 4600, 0, 320, 1500, 2, 3, 8, 3, 2], ['r', 2700, 2700, 360, 360, 4],
      ['r', 4000, 4000, 360, 360, 9], ['r', 5400, 2700, 320, 450, 5], ['r', 6400, 6400, 360, 360, 6]],
    // Étoile : quatre rangées de bacs en diagonale, depuis le bac du milieu.
    [['r', 0, 0, 450, 450, 7], ['r', 1500, 1500, 380, 380, 0], ['r', 2800, 2800, 380, 380, 1], ['r', 4100, 4100, 380, 380, 2],
      ['r', 5400, 5400, 380, 380, 3], ['r', 3300, 0, 800, 320, 4, 9], ['r', 5500, 0, 320, 360, 5], ['r', 4700, 1700, 800, 320, 6, 8]],
    // Damier : un bac à chaque croisement d'un grand quadrillage.
    [['r', 0, 0, 400, 400, 0], ['r', 1800, 0, 400, 400, 1], ['r', 3600, 0, 400, 400, 2], ['r', 5400, 0, 400, 400, 3],
      ['r', 1800, 1800, 400, 400, 4], ['r', 3600, 3600, 400, 400, 5], ['r', 5400, 5400, 400, 400, 6], ['r', 3600, 1800, 400, 400, 7],
      ['r', 5400, 1800, 400, 400, 8], ['r', 5400, 3600, 400, 400, 9]],
    // Portique : un tapis roulant en croix sous un portique, des bacs tout autour.
    [['r', 0, 0, 450, 450, 5], ['b', 2400, 0, 900, 200, 'tapis'], ['r', 2600, 2600, 360, 360, 9], ['r', 4000, 4000, 360, 360, 1],
      ['r', 6000, 6000, 360, 360, 2], ['r', 4300, 2000, 320, 900, 3, 4, 7], ['r', 5000, 0, 700, 320, 0, 8], ['r', 5550, 4100, 250, 450, 6]],
  ];
  // Établis : sur les murs, à 22,5° de l'axe (huit places, toutes images l'une de l'autre).
  var ETABLI_MUR = 900;              // centre de l'établi à 90 cm du mur
  var ETABLI_PROF = 380;             // demi-profondeur de l'établi
  var ETABLI_LONG = 850;             // demi-longueur pour un mécanicien…
  var ETABLI_PAR = 430;              // … et 43 cm de plus par coéquipier
  var DEPART_RECUL = 500;            // départ : devant l'établi

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), mémoire (‰ de
  // pièces mal retenues sur une commande de 3, et en plus par pièce au-delà), part des erreurs qui sont une
  // mauvaise pièce (le reste : un oubli), doute (ticks avant de deviner une pièce oubliée).
  // Bousculade : portee et ose (en route, il charge un porteur adverse à moins de portee, ose chances sur 100 à
  // chaque tick) ; chasse (les mains vides, charge prête, il va charger un porteur adverse à moins de cette
  // distance, 0 : jamais), pu et pa (chances sur 100 de s'y mettre, à chaque décision, quand la pièce portée
  // lui manque, ou non), vise (1 : il vise là où sera le porteur, 0 : là où il est), lance (il lance la charge à
  // moins de cette distance de son but) ; esq (chances sur 100, quand il porte une pièce, de faire un pas de côté
  // devant une charge qui arrive droit sur lui). Les chances ose, pu et pa sont celles d'un duel (PLUSIEURS).
  // Le robot fort (4, adversaire des duels 13 et 18) charge de loin et juste, mais rarement : un duel contre lui
  // ne doit pas tourner à la bousculade à chaque pièce.
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 70, d: 12, mem: 120, memPlus: 70, faux: 50, doute: 70, portee: 1200, ose: 2, chasse: 0, pu: 0, pa: 0, vise: 0, lance: 0, esq: 0 },              // 1 tout petit
    { v: 80, d: 9, mem: 80, memPlus: 55, faux: 50, doute: 55, portee: 1700, ose: 10, chasse: 3000, pu: 70, pa: 20, vise: 0, lance: 2400, esq: 0 },     // 2 facile
    { v: 88, d: 7, mem: 45, memPlus: 40, faux: 50, doute: 40, portee: 2100, ose: 12, chasse: 5000, pu: 60, pa: 20, vise: 1, lance: 2800, esq: 0 },    // 3 moyen
    { v: 92, d: 5, mem: 30, memPlus: 30, faux: 50, doute: 35, portee: 1800, ose: 2, chasse: 5500, pu: 15, pa: 5, vise: 1, lance: 3000, esq: 30 },     // 4 fort
    { v: 100, d: 3, mem: 4, memPlus: 6, faux: 50, doute: 20, portee: 2600, ose: 60, chasse: 6000, pu: 90, pa: 35, vise: 1, lance: 3200, esq: 55 },    // 5 très fort
  ];
  var CHASSE_MAX = 60;               // une chasse dure 3 s au plus…
  var CHASSE_PAUSE = 20;             // … et après un refus ou une chasse sans coup, 1 s avant la suivante
  // À plusieurs, chacun charge moins souvent (sinon le joueur serait bousculé sans cesse) : chances × PLUSIEURS[0] /
  // (PLUSIEURS[1] + adversaires + équipes adverses) : 1 en duel, 0,86 à deux contre deux, 0,67 à quatre contre
  // quatre, 0,6 à quatre, 0,46 en duos, 1/3 à huit (une équipe nombreuse a plus de porteurs à bousculer).
  var PLUSIEURS = [6, 4];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : mécaniciens (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : atelier ; d : durée de la manche (s) ; fo : force des adversaires ; fos : forces des
  // adversaires un à un (remplace fo) ; fa : force des alliés ; a : commandes réussies par ton équipe
  // (2e étoile) ; b : pièces que tu fais tomber (3e étoile) ; p, avant la leçon du coup d'épaule (niveau 3), à
  // la place de b : bonnes pièces que tu poses sans jamais te tromper (3e étoile). Le joueur est le mécanicien 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 45, fo: 1, a: 2, p: 4 },
    { n: 2, ca: 3, d: 45, fo: 1, a: 3, p: 6 },
    { n: 4, ca: 1, d: 45, fo: 1, a: 3, b: 1 },
    { n: 2, ca: 6, d: 50, fo: 2, a: 3, b: 2 },
    { n: 4, ca: 4, d: 50, fo: 1, fos: [2, 1, 1], a: 3, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 7, d: 50, fo: 2, fa: 2, a: 5, b: 2 },
    { n: 4, ca: 2, d: 50, fo: 2, a: 3, b: 2 },
    { n: 2, ca: 5, d: 50, fo: 2, a: 3, b: 2 },
    { n: 8, ca: 0, d: 55, fo: 1, fos: [2, 1, 2, 1, 2, 1, 2], a: 3, b: 2 },
    { n: 4, ca: 6, d: 55, fo: 2, a: 3, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, d: 55, fo: 2, fos: [3, 2, 3, 2], fa: 3, a: 4, b: 2 },
    { n: 4, ca: 3, d: 55, fo: 2, fos: [2, 2, 2], a: 4, b: 2 },
    { n: 2, ca: 4, d: 55, fo: 4, a: 3, b: 2 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 7, d: 55, fo: 2, fos: [2, 3, 2, 2, 2, 2], fa: 3, a: 5, b: 2 },
    { n: 8, ca: 2, d: 60, fo: 2, fos: [2, 2, 2, 3, 2, 2, 2], a: 3, b: 3 },
    { n: 4, ca: 5, d: 60, fo: 3, a: 4, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 6, d: 60, fo: 3, fa: 3, a: 5, b: 3 },
    { n: 2, ca: 1, d: 60, fo: 4, a: 4, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 3, d: 60, fo: 3, fa: 3, a: 7, b: 3 },
    { n: 8, ca: 4, d: 60, fo: 3, fos: [2, 3, 2, 3, 3, 2, 2], a: 4, b: 3 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_CHARGE = 1;      // a : mécanicien qui charge
  var EV_CHOC = 2;        // a : qui charge, b : mécanicien touché (culbute), c : sorte de la pièce lâchée + 1 (0 : aucune)
  var EV_DOUBLE = 3;      // a, b : deux charges de face (les deux culbutent)
  var EV_DEBOUT = 4;      // a : mécanicien qui se relève
  var EV_BOUSCULE = 5;    // a, b : deux mécaniciens qui se heurtent sans charger
  var EV_PREND = 6;       // a : mécanicien, b : sorte, c : 0 au rayon, 1 au sol, 2 échangée au rayon
  var EV_REPOSE = 7;      // a : mécanicien, b : sorte reposée dans son bac
  var EV_LACHE = 8;       // a : mécanicien, b : sorte, c : place au sol
  var EV_POSE = 9;        // a : mécanicien, b : sorte posée juste, c : équipe
  var EV_REFUS = 10;      // a : mécanicien, b : sorte déjà sur l'établi (elle reste dans ses mains)
  var EV_REUSSI = 11;     // a : équipe, b : points gagnés, c : mécanicien qui a posé la dernière pièce
  var EV_RATE = 12;       // a : équipe, b : mauvaise sorte posée, c : mécanicien qui l'a posée
  var EV_COMMANDE = 13;   // a : équipe, b : numéro de la commande (montrée AFFICHE ticks)
  var EV_DISPARU = 14;    // a : place au sol d'une pièce qui disparaît
  var EV_MANCHE = 15;     // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 16; // a : numéro de manche
