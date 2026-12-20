/* Pyramide Mouvante — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   Des explorateurs courent dans le labyrinthe d'une pyramide, la nuit, à la lueur des torches. Des scarabées
   d'or apparaissent un peu partout ; on les ramasse en passant dessus. Le bouton « Charger » bouscule : la
   victime fait une culbute d'une seconde et lâche 3 scarabées (ou tous, si elle en a moins), qui s'éparpillent
   autour d'elle. Toutes les 6 secondes environ, un groupe de murs coulisse (annoncé une seconde avant). Une
   dalle, au centre, fait coulisser d'un coup tous les murs mobiles quand on marche dessus. Deux passages
   secrets relient chacun deux côtés opposés de la pyramide. Le plus de scarabées à la fin de la manche gagne ;
   en équipe, ceux des coéquipiers s'additionnent. Jamais d'enfermement : tout endroit reste relié à tout
   endroit, quelle que soit la place des murs mobiles, et un mur ne se ferme jamais sur un explorateur. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // explorateurs, au plus
  var CELLULE = 2000;                // côté d'une case du labyrinthe (1 000 = 1 mètre du dessin)
  var MT = 220;                      // demi-épaisseur d'un mur (un mur fait 44 cm d'épaisseur)
  var PR = 320;                      // rayon d'un explorateur
  var VMAX = 150;                    // vitesse de course (unités par tick) : 3 m/s
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick
  var CHARGE_VIT = 380;              // charge : ruée à 7,6 m/s…
  var CHARGE_DUREE = 8;              // … pendant 0,4 s…
  var CHARGE_RECHARGE = 40;          // … puis 2 s avant la suivante
  var TOUCHE = 90;                   // une charge touche un explorateur à 2 rayons + 9 cm
  var CULBUTE = 20;                  // explorateur bousculé : culbute d'une seconde, puis il se relève…
  var ETOURDI = 40;                  // … étourdi : sa charge revient deux secondes plus tard
  var CULBUTE_VIT = 230;             // il part dans le sens de la charge
  var LACHE = 3;                     // scarabées lâchés par un explorateur bousculé (tous s'il en a moins)
  var VOL = 10;                      // un scarabée lâché vole 0,5 s avant de se poser (on ne le prend qu'après)
  var PRISE = 560;                   // on ramasse un scarabée quand son centre est à moins de 56 cm du sien
  var APPARITION = 40;               // une volée de scarabées toutes les 2 s environ…
  var APPARITION_ALEA = 11;          // … à ± 0,25 s près…
  var LOIN = 1500;                   // … jamais à moins de 1,5 m d'un explorateur
  var POOL = 48;                     // scarabées au sol, au plus (places de l'état)
  var GLISSE_PAS = 100;              // un mur mobile fait son chemin en 10 ticks (0,5 s)
  var GLISSE_PREMIER = 100;          // premier coulissement 5 s après « Partez ! »…
  var GLISSE_PERIODE = 120;          // … puis toutes les 6 s…
  var GLISSE_ALEA = 21;              // … à ± 0,5 s près…
  var GLISSE_ANNONCE = 20;           // … annoncé 1 s avant (poussière, lueur, grondement)
  var DALLE_R = 640;                 // demi-côté de la dalle (au centre de la pyramide)
  var DALLE_RECHARGE = 120;          // la dalle s'enfonce, puis remonte 6 s plus tard
  var PASSAGE_R = 520;               // demi-côté de la trappe d'un passage secret
  var COLONNE_R = 300;               // rayon d'une colonne

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1000;         // en ligne : manches de 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée aux scarabées

  // Drapeaux des règles (la carrière les ajoute un à un ; en ligne et en partie libre : toutes).
  var F_CHARGE = 1;                  // bouton « Charger »
  var F_MURS = 2;                    // murs mobiles qui coulissent
  var F_DALLE = 4;                   // dalle qui fait tout bouger
  var F_PASSAGES = 8;                // passages secrets
  var F_TOUT = F_CHARGE | F_MURS | F_DALLE | F_PASSAGES;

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

  // Côté du labyrinthe (en cases, toujours impair : la case du milieu est au centre) selon le nombre
  // d'explorateurs : 9 en duel, 11 à quatre, 13 à huit.
  function taille(np) { return np <= 2 ? 9 : np <= 4 ? 11 : 13; }
  // Scarabées au sol au-delà desquels il n'en apparaît plus.
  function scarabeesMax(np) { return np <= 2 ? 10 : np <= 4 ? 14 : 22; }

  // Labyrinthes (cartes du moteur). Chacun est bâti par la simulation, toujours pareil, à partir de sa
  // description : il a les huit symétries du carré (quarts de tour et miroirs), si bien que chaque explorateur
  // voit le même labyrinthe devant lui. Coordonnées en cases depuis le centre ; une valeur de 100 ou plus se
  // compte depuis le bord (100 : la case du bord, 101 : celle d'avant…).
  //   g        graine du tracé (le hasard du tracé, fixé une fois pour toutes)
  //   salles   pièces ouvertes [u0, v0, u1, v1], recopiées par les huit symétries
  //   tresse   chance (sur 100) d'ouvrir un cul-de-sac : plus elle est haute, plus il y a de boucles
  //   mobiles  groupes de murs mobiles (chacun : huit murs symétriques qui coulissent ensemble)
  //   passages ['axe', d] : trappes au milieu des côtés, à d cases du centre ; ['diag', d] : dans les coins
  //   colonnes 1 : une colonne à chaque coin intérieur des salles
  // La pierre et les objets du décor ne comptent que pour la scène.
  var CARTES = ['vestibule', 'colonnade', 'galeries', 'sanctuaire', 'urnes', 'obelisques', 'puits', 'dedale'];
  var FORMES = [
    // Vestibule : une salle carrée au centre, des couloirs tressés autour.
    { g: 11, salles: [[-1, -1, 1, 1]], tresse: 20, mobiles: 3, passages: ['axe', 101], colonnes: 0 },
    // Colonnade : de grandes salles à colonnes au centre et dans les coins.
    { g: 23, salles: [[-1, -1, 1, 1], [101, 101, 100, 100]], tresse: 15, mobiles: 3, passages: ['axe', 100], colonnes: 1 },
    // Galeries : de longs couloirs, peu de salles.
    { g: 37, salles: [[0, 0, 0, 0]], tresse: 5, mobiles: 3, passages: ['diag', 100], colonnes: 0 },
    // Sanctuaire : une chambre au centre, entourée d'un anneau de couloirs.
    { g: 41, salles: [[-1, -1, 1, 1], [2, -2, 2, 2]], tresse: 15, mobiles: 3, passages: ['diag', 102], colonnes: 0 },
    // Salle des urnes : des niches dans les coins, un centre étroit.
    { g: 53, salles: [[100, 100, 100, 100], [101, 0, 101, 1]], tresse: 25, mobiles: 3, passages: ['axe', 101], colonnes: 0 },
    // Obélisques : une salle au centre et des salles le long des côtés.
    { g: 67, salles: [[-1, -1, 1, 1], [100, -1, 100, 1]], tresse: 15, mobiles: 3, passages: ['diag', 100], colonnes: 1 },
    // Puits de lune : un grand centre ouvert sous un puits de lumière.
    { g: 79, salles: [[-2, -1, 2, 1]], tresse: 15, mobiles: 3, passages: ['axe', 100], colonnes: 1 },
    // Grand dédale : serré, beaucoup de coudes.
    { g: 97, salles: [], tresse: 10, mobiles: 3, passages: ['diag', 102], colonnes: 0 },
  ];

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), hésitation
  // (il choisit au hasard parmi ses « err + 1 » meilleures idées), portée de la charge (unités), ose (chance
  // sur 100, à chaque tick, de charger quand c'est possible), chasse (envie d'aller bousculer un porteur de
  // scarabées, sur 100), esquive (0 jamais, 1 il s'écarte d'une charge lancée vers lui), passages (0 il ne les
  // connaît pas, 1 il s'en sert), dalle (chance sur 100 d'aller marcher sur la dalle quand elle est près et
  // que ses scarabées sont loin), prevoit (1 : il compte avec les murs annoncés).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 70, d: 14, err: 3, portee: 1100, ose: 5, chasse: 0, esquive: 0, passages: 0, dalle: 0, prevoit: 0 },     // 1 tout petit
    { v: 80, d: 10, err: 2, portee: 1300, ose: 12, chasse: 20, esquive: 0, passages: 0, dalle: 10, prevoit: 0 },  // 2 facile
    { v: 88, d: 7, err: 1, portee: 1500, ose: 30, chasse: 50, esquive: 1, passages: 1, dalle: 25, prevoit: 0 },   // 3 moyen
    { v: 95, d: 5, err: 0, portee: 1700, ose: 55, chasse: 75, esquive: 1, passages: 1, dalle: 40, prevoit: 1 },   // 4 fort
    { v: 100, d: 3, err: 0, portee: 1800, ose: 90, chasse: 100, esquive: 1, passages: 1, dalle: 50, prevoit: 1 }, // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : explorateurs (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : labyrinthe ; d : durée de la manche (s) ; fo : force des adversaires ; fos : forces des
  // adversaires une à une, dans l'ordre des explorateurs 1, 2… (remplace fo) ; fa : force des alliés ;
  // fl : règles ; a : scarabées à ramasser dans la manche (2e étoile) ; b : adversaires à bousculer (3e
  // étoile) ; m (au niveau 1, sans charge) : avance sur le deuxième à la fin (3e étoile).
  // Le joueur est l'explorateur 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 40, fo: 1, fl: 0, a: 13, m: 4 },
    { n: 2, ca: 1, d: 45, fo: 1, fl: F_CHARGE, a: 15, b: 2 },
    { n: 2, ca: 2, d: 45, fo: 1, fl: F_CHARGE | F_MURS, a: 15, b: 2 },
    { n: 4, ca: 0, d: 45, fo: 1, fl: F_CHARGE | F_MURS, a: 15, b: 2 },
    { n: 4, ca: 3, d: 50, fo: 1, fl: F_CHARGE | F_MURS | F_DALLE, a: 17, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 4, d: 50, fo: 2, fa: 3, fl: F_CHARGE | F_MURS | F_DALLE, a: 16, b: 2 },
    { n: 2, ca: 5, d: 50, fo: 2, fl: F_TOUT, a: 18, b: 2 },
    { n: 4, ca: 6, d: 50, fo: 2, fl: F_TOUT, a: 16, b: 2 },
    { n: 8, ca: 7, d: 55, fo: 1, fos: [1, 1, 1, 2, 2, 2, 2], fl: F_TOUT, a: 17, b: 2 },
    { n: 4, ca: 1, d: 55, fo: 2, fl: F_TOUT, a: 18, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 2, d: 55, fo: 2, fa: 2, fl: F_TOUT, a: 15, b: 2 },
    { n: 4, ca: 3, d: 55, fo: 2, fos: [2, 2, 3], fl: F_TOUT, a: 19, b: 3 },
    { n: 2, ca: 4, d: 55, fo: 3, fl: F_TOUT, a: 19, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 5, d: 55, fo: 2, fa: 2, fl: F_TOUT, a: 16, b: 2 },
    { n: 4, ca: 6, d: 60, fo: 2, fos: [2, 2, 3], fl: F_TOUT, a: 20, b: 3 },
    { n: 8, ca: 7, d: 60, fo: 2, fos: [1, 1, 2, 2, 2, 2, 3], fl: F_TOUT, a: 18, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 0, d: 60, fo: 3, fa: 3, fl: F_TOUT, a: 17, b: 2 },
    { n: 4, ca: 2, d: 60, fo: 3, fl: F_TOUT, a: 20, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 1, d: 60, fo: 3, fa: 4, fl: F_TOUT, a: 18, b: 2 },
    { n: 8, ca: 3, d: 60, fo: 2, fos: [2, 2, 2, 2, 3, 3, 3], fl: F_TOUT, a: 18, b: 3 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_CHARGE = 1;      // a : explorateur qui charge
  var EV_CHOC = 2;        // a : qui charge, b : explorateur bousculé (culbute), c : scarabées lâchés
  var EV_PRIS = 3;        // a : qui ramasse, b : place du scarabée, c : ses scarabées après
  var EV_MANCHE = 4;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 5;  // a : numéro de manche
  var EV_ANNONCE = 6;     // a : groupe de murs qui va coulisser dans 1 s
  var EV_GLISSE = 7;      // a : groupe de murs qui coulisse (−1 : tous, par la dalle)
  var EV_DALLE = 8;       // a : explorateur qui marche sur la dalle
  var EV_DALLE_PRETE = 9; // la dalle est remontée
  var EV_PASSAGE = 10;    // a : explorateur, b : trappe d'entrée, c : trappe de sortie
  var EV_APPARU = 11;     // a : première place des scarabées apparus, b : combien
  var EV_DEBOUT = 12;     // a : explorateur qui se relève
  var EV_BOUSCULE = 13;   // a, b : deux explorateurs qui se heurtent sans charger
  var EV_DOUBLE = 14;     // a, b : deux charges de face (les deux culbutent)
  var EV_POSE = 15;       // a : place d'un scarabée lâché qui se pose
