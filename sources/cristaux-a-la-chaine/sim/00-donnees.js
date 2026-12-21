/* Cristaux à la Chaîne — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   Une mine de cristaux, la nuit, sous terre. Des wagonnets sortent des tunnels et roulent sur des rails,
   en tranchée entre des quais ; chacun porte un cristal (petit, moyen ou gros : 1, 2 ou 3 points) ou une
   roche piège, noire, qui crépite d'étincelles rouges. De petits mineurs casqués courent sur les quais :
   au bord de la tranchée, un mineur attrape à bout de bras ce qui passe devant lui. La roche piège
   l'étourdit et lui fait perdre des points. Le défilement accélère pendant la manche. Le bouton Charger
   donne un coup d'épaule : la cible fait une culbute, des étoiles tournent, puis elle se relève. Le plus
   de points gagne. Choix du propriétaire du 20 décembre 2026. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // mineurs, au plus
  var PR = 340;                      // rayon d'un mineur (1 000 = 1 mètre du dessin)
  var VMAX = 150;                    // vitesse de course (unités par tick) : 3 m/s
  var INERTIE = 5;                   // la vitesse rejoint celle voulue de 5/16 à chaque tick
  var CHARGE_VIT = 380;              // charge : ruée à 7,6 m/s…
  var CHARGE_DUREE = 8;              // … pendant 0,4 s…
  var CHARGE_RECHARGE = 40;          // … puis 2 s avant la suivante
  var TOUCHE = 90;                   // une charge touche un mineur à 2 rayons + 9 cm
  var CULBUTE = 20;                  // mineur chargé : culbute d'une seconde, puis il se relève…
  var APRES_CULBUTE = 30;            // … et sa charge revient 1,5 s plus tard
  var CULBUTE_VIT = 230;             // il part dans le sens de la charge

  // Voies, wagonnets et prise.
  var TW = 430;                      // demi-largeur de la tranchée des rails
  var BRAS = 1050;                   // on attrape un objet dont le centre est à moins de 1,05 m du sien
  var PONT = 1100;                   // largeur d'une passerelle (le long de la voie)
  var ZONE_TUNNEL = 1000;            // le premier mètre d'une voie, à la sortie du tunnel ou de la machine : rien à prendre
  var ZONE_FIN = 320;                // les derniers 32 cm (le wagonnet entre dans la trémie ou le tunnel) : rien à prendre
  var BOUT_L = 300;                  // machine du bout des voies : demi-longueur le long de la voie…
  var BOUT_T = 450;                  // … et demi-largeur en travers
  var V_DEBUT = 70;                  // vitesse des wagonnets : 1,4 m/s au début de la manche…
  var V_FIN = 135;                   // … 2,7 m/s à la fin (× rythme du niveau / 100)
  var I_DEBUT = 44;                  // un wagonnet sort de chaque tunnel toutes les 2,2 s au début…
  var I_FIN = 22;                    // … toutes les 1,1 s à la fin (× 100 / rythme), à ±20 % près
  var CMAX = 12;                     // départs en route, au plus (un départ : un wagonnet sur chaque voie d'un flot)
  var VALEUR = [0, 1, 2, 3];         // points d'un cristal petit, moyen, gros
  var PIEGE = 4;                     // sorte « roche piège »
  var PIEGE_ETOURDI = 26;            // roche piège : 1,3 s étourdi (ni course, ni prise, ni charge)…
  var PIEGE_PERTE = 2;               // … et 2 points perdus (jamais sous zéro)
  var PART_PIEGE = 14;               // part des roches pièges (sur 100 wagonnets), quand elles sont en jeu
  var PART_TAILLE = [0, 50, 33, 17]; // parts des petits, moyens et gros cristaux (sur 100 cristaux)
  var APRES_GROS = 40;               // après un gros cristal, une roche piège suit de près 40 fois sur 100…
  var ECART_PIEGE = 55;              // … à 55 % de l'écart habituel : l'avidité se paie

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1000;         // en ligne : manches de 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée aux points

  // Drapeaux des règles (carrière : introduites une à une ; en ligne : toutes).
  var F_PIEGE = 1;                   // les roches pièges
  var F_CHARGE = 2;                  // le coup d'épaule
  var F_TOUT = 3;

  // Modes (ordre du moteur : le premier sert par défaut ; un groupe de 2 est complet). Le duel est
  // proposé dans les menus, comme les autres (décision du propriétaire du 20 décembre 2026).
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

  // Mines (cartes du moteur). Une salle carrée creusée dans la roche, de demi-côté DEMI (8 m) : une salle
  // centrale et, dans chaque quart où il y a des mineurs, une galerie qui va de la salle à la paroi. Chaque galerie a
  // deux voies parallèles, une de chaque côté de son quai central ; derrière chaque voie, un quai le long de la roche
  // (ou la roche tout contre). Deux mineurs par galerie, face à face par rapport à son axe : à 2, une galerie (en
  // haut) ; à 4, deux galeries face à face (en haut et en bas) ; à 8, les quatre. Les autres quarts sont pleins de
  // roche. Tout est donné pour la galerie du haut (y négatif), en millièmes de mètre, puis recopié en miroir (x → −x)
  // et tourné d'un quart de tour : chaque place a la même galerie, les mêmes voies, le même flux.
  //   a     : écart de chaque voie à l'axe de la galerie ; qe : largeur du quai le long de la roche (0 : aucun) ;
  //   h     : demi-côté de la salle centrale (la galerie va de y = −h à la paroi, y = −DEMI) ;
  //   src   : 0 les wagonnets sortent d'un tunnel de la paroi et vont vers la salle ; 1 ils sortent d'une machine
  //           au bord de la salle et vont vers la paroi ;
  //   bout  : la machine du bord de la salle qui reçoit (src 0) ou envoie (src 1) les wagonnets ;
  //   ponts : passerelles au-dessus des deux voies (abscisse de leur milieu sur la voie) ;
  //   gal   : obstacles de la galerie, ['b', x, y, demi-largeur, demi-profondeur, objet] ou ['c', x, y, rayon, 0, objet] ;
  //   salle : obstacles de la salle centrale (mêmes formes) ;
  //   dp    : place de départ d'un mineur sur le quai central, hors de portée des rails (l'autre mineur de la
  //           galerie part en miroir).
  // Deux flots de wagonnets indépendants : la voie du côté x > 0 de chaque galerie prend le premier, l'autre le
  // second ; toutes les voies d'un flot reçoivent le même objet au même moment.
  var DEMI = 8000;
  var CARTES = ['puits', 'trieuse', 'tremies', 'entonnoirs', 'ascenseur', 'fosses', 'piliers', 'geodes'];
  var MINES = [
    // Le grand puits : un puits rond au milieu de la salle ; les wagonnets basculent dans des trémies.
    { a: 1900, qe: 880, h: 3600, src: 0, bout: 'tremie', ponts: [2500], gal: [],
      salle: [['c', 0, 0, 2000, 0, 'puits']], dp: [720, -5100] },
    // La trieuse : une grande machine au milieu de la salle envoie les wagonnets vers les parois ; un étai au
    // milieu de chaque galerie, la roche tout contre les voies.
    { a: 2080, qe: 0, h: 3760, src: 1, bout: 'trieuse', ponts: [], gal: [['c', 0, -6100, 400, 0, 'pilier']],
      salle: [['b', 0, 0, 1700, 1700, 'trieuse']], dp: [800, -4800] },
    // Les trémies : galeries étroites, une passerelle près du tunnel et une près de la salle.
    { a: 1760, qe: 1100, h: 3200, src: 0, bout: 'tremie', ponts: [1400, 3900], gal: [],
      salle: [['c', 0, 0, 1100, 0, 'pilier'], ['c', 2640, -2640, 480, 0, 'geode']], dp: [600, -5000] },
    // Les entonnoirs : les deux voies d'une galerie finissent dans un même entonnoir qui la ferme côté salle.
    { a: 2240, qe: 0, h: 3760, src: 0, bout: 'entonnoir', ponts: [], gal: [['c', 0, -6900, 360, 0, 'pilier'], ['c', 0, -5000, 360, 0, 'pilier']],
      salle: [['c', 0, 0, 1600, 0, 'geode']], dp: [880, -5900] },
    // Le monte-charge : les wagonnets montent du fond au bord de la salle et filent vers les parois.
    { a: 1840, qe: 1040, h: 3280, src: 1, bout: 'ascenseur', ponts: [1150, 3650], gal: [],
      salle: [['b', 0, 0, 1840, 1840, 'ascenseur']], dp: [720, -4800] },
    // Les fosses : une grande géode au milieu de la salle ; les wagonnets basculent dans des fosses.
    { a: 2000, qe: 880, h: 3520, src: 0, bout: 'fosse', ponts: [2150], gal: [['c', 0, -6560, 400, 0, 'pilier']],
      salle: [['c', 0, 0, 1360, 0, 'geode']], dp: [760, -5440] },
    // Les étais : une rangée d'étais au milieu de chaque galerie, des caisses au milieu de la salle.
    { a: 2160, qe: 0, h: 3680, src: 1, bout: 'trieuse', ponts: [], gal: [['c', 0, -7200, 360, 0, 'pilier'], ['c', 0, -5600, 360, 0, 'pilier'], ['c', 0, -4300, 360, 0, 'pilier']],
      salle: [['b', 0, 0, 1440, 1440, 'caisses'], ['c', 2400, -2400, 440, 0, 'pilier']], dp: [880, -4880] },
    // Les géodes : galeries étroites, de grandes géodes dans la salle et le long des quais.
    { a: 1680, qe: 1200, h: 3360, src: 0, bout: 'fosse', ponts: [1400, 3750], gal: [['c', 3360, -6560, 320, 0, 'geode']],
      salle: [['c', 0, 0, 1900, 0, 'puits'], ['c', 3400, -3400, 400, 0, 'geode']], dp: [540, -4800] },
  ];
  // Demi-côté de la mine (le même pour tous : chaque galerie accueille deux mineurs).
  function demiCote() { return DEMI; }

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), erreur
  // (unités : il vise un point un peu à côté), loin (il regarde les wagonnets qui arrivent dans moins de
  // « loin » ticks), vue (il voit une roche piège qui arrive dans moins de « vue » ticks), voit (chance sur 100
  // de remarquer une roche piège donnée), marge (distance gardée en plus de la portée du bras quand il
  // s'écarte d'un piège), avide (0 : il laisse un cristal qu'une roche piège suit de trop près), portee (il
  // charge un rival plus près que ça), ose (chance sur 100, à chaque tick, de charger quand c'est utile), vole
  // (valeur, en %, d'un cristal qu'un rival garde plus haut sur sa voie : il ira le bousculer pour le prendre).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 74, d: 12, err: 420, loin: 50, vue: 10, voit: 45, marge: 60, avide: 1, portee: 1400, ose: 5, vole: 20 },     // 1 tout petit
    { v: 82, d: 9, err: 300, loin: 60, vue: 14, voit: 62, marge: 120, avide: 1, portee: 1700, ose: 10, vole: 35 },   // 2 facile
    { v: 90, d: 7, err: 200, loin: 75, vue: 20, voit: 78, marge: 180, avide: 0, portee: 2000, ose: 18, vole: 50 },   // 3 moyen
    { v: 96, d: 5, err: 120, loin: 85, vue: 24, voit: 90, marge: 220, avide: 0, portee: 2300, ose: 30, vole: 60 },   // 4 fort
    { v: 100, d: 4, err: 60, loin: 95, vue: 28, voit: 97, marge: 260, avide: 0, portee: 2500, ose: 45, vole: 70 },   // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : mineurs (2, 4 ou 8) ; eq : équipes (absent : chacun pour soi) ;
  // ca : mine ; d : durée de la manche (s) ; vg : rythme des wagonnets (%) ; fo : force des adversaires ;
  // fos : forces des adversaires une à une, dans l'ordre des mineurs 1, 2… (remplace fo) ; fa : force des
  // alliés ; fl : règles en jeu ; a : points à marquer (2e étoile) ; b : roches pièges touchées au plus
  // (3e étoile) ; g (sans roches pièges) : gros cristaux à attraper (3e étoile). Le joueur est le mineur 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 40, vg: 80, fo: 1, fl: 0, a: 24, g: 3 },
    { n: 2, ca: 5, d: 40, vg: 85, fo: 1, fl: 0, a: 30, g: 3 },
    { n: 2, ca: 4, d: 45, vg: 85, fo: 1, fl: F_PIEGE, a: 27, b: 1 },
    { n: 4, ca: 2, d: 45, vg: 90, fo: 1, fl: F_PIEGE, a: 29, b: 1 },
    { n: 2, ca: 3, d: 45, vg: 90, fo: 1, fl: F_TOUT, a: 31, b: 1 },
    { n: 4, eq: [0, 1, 0, 1], ca: 6, d: 45, vg: 90, fo: 1, fa: 3, fl: F_TOUT, a: 28, b: 1 },
    { n: 2, ca: 7, d: 50, vg: 95, fo: 2, fl: F_TOUT, a: 35, b: 1 },
    { n: 4, ca: 1, d: 50, vg: 95, fo: 1, fl: F_TOUT, a: 33, b: 1 },
    { n: 8, ca: 0, d: 50, vg: 95, fo: 1, fl: F_TOUT, a: 32, b: 1 },
    { n: 4, ca: 2, d: 50, vg: 100, fos: [1, 1, 2], fl: F_TOUT, a: 36, b: 1 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 3, d: 50, vg: 100, fos: [1, 2, 2, 2], fa: 3, fl: F_TOUT, a: 37, b: 1 },
    { n: 4, ca: 5, d: 55, vg: 100, fos: [1, 1, 2], fl: F_TOUT, a: 38, b: 1 },
    { n: 2, ca: 0, d: 55, vg: 100, fo: 2, fl: F_TOUT, a: 36, b: 1 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 55, vg: 100, fo: 2, fa: 3, fl: F_TOUT, a: 37, b: 1 },
    { n: 4, ca: 7, d: 60, vg: 105, fos: [2, 2, 2], fl: F_TOUT, a: 45, b: 1 },
    { n: 8, ca: 1, d: 55, vg: 105, fos: [1, 1, 1, 1, 1, 1, 2], fl: F_TOUT, a: 41, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 4, d: 55, vg: 105, fo: 2, fa: 2, fl: F_TOUT, a: 39, b: 2 },
    { n: 4, ca: 3, d: 60, vg: 110, fo: 2, fl: F_TOUT, a: 50, b: 2 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 6, d: 60, vg: 110, fo: 2, fa: 3, fl: F_TOUT, a: 44, b: 2 },
    { n: 8, ca: 5, d: 60, vg: 110, fos: [1, 1, 1, 1, 1, 2, 2], fl: F_TOUT, a: 46, b: 2 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_CHARGE = 1;      // a : mineur qui charge
  var EV_CHOC = 2;        // a : qui charge, b : mineur touché (culbute)
  var EV_DOUBLE = 3;      // a, b : deux charges de face (les deux culbutent)
  var EV_PRIS = 4;        // a : mineur qui attrape un cristal, b : taille (1 à 3), c : wagonnet
  var EV_PIEGE = 5;       // a : mineur qui touche une roche piège, b : points perdus, c : wagonnet
  var EV_MANCHE = 6;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 7;  // a : numéro de manche
  var EV_DEBOUT = 8;      // a : mineur qui se relève (culbute ou étourdi)
  var EV_BOUSCULE = 9;    // a, b : deux mineurs qui se heurtent sans charger
  var EV_DEPART = 10;     // a : sorte de l'objet posé dans les wagonnets qui sortent (1 à 4), b : flot (0 ou 1)
