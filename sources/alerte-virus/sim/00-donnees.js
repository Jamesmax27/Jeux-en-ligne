/* Alerte Virus — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md, section 15.

   De petits programmes courent sur le plancher d'une salle de serveurs, la nuit. L'un d'eux porte un
   virus et un compte à rebours visible : à zéro, la purge le brise en pixels. Pour s'en débarrasser, il
   le transmet d'une charge (la ruée du bouton). Une charge ordinaire, elle, bouscule : culbute de dessin
   animé, puis on se relève. Après chaque purge, l'anneau extérieur des dalles s'éteint (la salle
   rétrécit), puis le virus saute sur un autre programme. Le dernier debout (ou la dernière équipe)
   gagne la manche. Les programmes purgés deviennent des farceurs : un curseur au-dessus de la salle, qui
   pose de temps en temps un piège qui ralentit. Choix du propriétaire du 20 décembre 2026. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // programmes, au plus
  var PR = 360;                      // rayon d'un programme (1 000 = 1 mètre du dessin)
  var VMAX = 150;                    // vitesse de course (unités par tick) : 3 m/s
  var INFECTE = 110;                 // l'infecté court à 110 % de sa vitesse
  var LENT = 50;                     // un programme pris dans un piège court à 50 % de sa vitesse…
  var LENT_DUREE = 40;               // … pendant 2 s
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick
  var CHARGE_VIT = 380;              // charge : ruée à 7,6 m/s…
  var CHARGE_DUREE = 8;              // … pendant 0,4 s…
  var CHARGE_RECHARGE = 40;          // … puis 2 s avant la suivante
  var TOUCHE = 90;                   // une charge touche un programme à 2 rayons + 9 cm
  var CULBUTE = 20;                  // programme bousculé : culbute d'une seconde, puis il se relève…
  var ETOURDI = 40;                  // … étourdi : sa charge revient deux secondes plus tard
  var CULBUTE_VIT = 230;             // il part dans le sens de la charge
  var RENVOI = 40;                   // le virus ne peut pas revenir à celui qui vient de le donner avant 2 s

  // Compte à rebours du virus : 12 s au premier tour d'une manche, 2 s de moins à chaque tour, 7 s au moins.
  // Il ne repart pas de zéro quand le virus change de porteur.
  var COMPTE = 240, COMPTE_PAS = 40, COMPTE_MIN = 140;
  // Après une purge : l'anneau extérieur clignote (1 s), s'éteint en glissant vers le centre (1 s), puis
  // le virus saute sur un autre programme : 2 s en tout.
  var PAUSE = 40, CLIGNE = 20;
  var DALLE = 1000;                  // côté d'une dalle du plancher (1 m)
  var DEMI_MIN = 4;                  // la salle ne rétrécit plus sous 8 × 8 dalles
  // Éliminés farceurs : un curseur au-dessus de la salle, dirigé par la croix ; un piège toutes les 6 s.
  var CURSEUR_VIT = 220;             // vitesse du curseur (4,4 m/s)
  var PIEGE_RAYON = 700;             // un piège ralentit qui marche à moins de 70 cm de son centre…
  var PIEGE_RECHARGE = 120;          // … un par farceur toutes les 6 s…
  var PIEGE_VIE = 240;               // … il disparaît au bout de 12 s s'il n'a pris personne…
  var PIEGE_MAX = 12;                // … et la salle en garde 12 au plus (les plus anciens partent)

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe purgée avant la sienne

  // Drapeaux des règles.
  var F_PIEGE = 1;                   // les farceurs posent des pièges (carrière : à partir du niveau 4)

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

  // Salles (cartes du moteur). Chaque salle est un carré de dalles ; ses meubles sont donnés pour un quart,
  // en unités (1 000 = une dalle), puis tournés trois fois d'un quart de tour : chaque programme voit la même
  // salle devant lui. 'b' : boîte [x, y, demi-largeur, demi-profondeur] ; 'c' : cylindre [x, y, rayon].
  // Un meuble n'existe que si la salle est assez grande pour lui ; il s'éteint avec l'anneau où il dépasse.
  // La sorte d'objet dessiné (o) ne compte que pour la scène.
  var CARTES = ['salle', 'colonnes', 'carrefour', 'coeur', 'cables', 'damier', 'couloirs', 'ouvert'];
  var FORMES = [
    // Salle des baies : quatre armoires autour du centre, de longues baies plus loin, des armoires dans les coins.
    [['b', 2500, 2000, 1000, 400, 'baie'], ['b', 6500, 3000, 400, 1500, 'baie'], ['b', 8500, 8500, 500, 500, 'baie']],
    // Colonnes de froid : des cylindres de refroidissement en couronne.
    [['c', 3000, 3000, 550, 0, 'colonne'], ['c', 5500, 1500, 450, 0, 'colonne'], ['c', 1500, 5500, 450, 0, 'colonne'], ['c', 8000, 6000, 500, 0, 'colonne']],
    // Carrefour des consoles : quatre pupitres font une croix de couloirs au milieu, de longs pupitres en moulinet autour.
    [['b', 2000, 2000, 700, 700, 'console'], ['b', 4500, 2200, 1000, 300, 'console'], ['b', 7000, 4500, 1200, 400, 'console']],
    // Cœur du serveur : une grosse colonne au centre, des piliers autour.
    [['c', 0, 0, 1400, 0, 'coeur'], ['c', 4000, 2000, 400, 0, 'colonne'], ['b', 6500, 6500, 700, 700, 'baie']],
    // Dépôt des câbles : de grosses bobines posées çà et là.
    [['c', 2200, 3500, 500, 0, 'bobine'], ['c', 3800, 6300, 600, 0, 'bobine'], ['c', 7500, 1800, 550, 0, 'bobine']],
    // Damier : de petites armoires d'une dalle, une case sur deux.
    [['b', 1500, 1500, 500, 500, 'baie'], ['b', 4500, 1500, 500, 500, 'baie'], ['b', 1500, 4500, 500, 500, 'baie'], ['b', 7500, 4500, 500, 500, 'baie'], ['b', 7500, 7500, 500, 500, 'baie']],
    // Couloirs : de longues rangées de baies en moulinet.
    [['b', 3000, 1800, 2000, 350, 'baie'], ['b', 7000, 5500, 350, 1500, 'baie']],
    // Plateau ouvert : presque rien, quatre bornes et des colonnes aux angles.
    [['c', 2500, 2500, 350, 0, 'borne'], ['c', 8000, 8000, 600, 0, 'colonne']],
  ];
  // Demi-côté de la salle (en dalles) selon le nombre de programmes.
  function demiDalles(n) { return n <= 2 ? 6 : n <= 4 ? 8 : 10; }
  var DEPART = 720;                  // les programmes partent sur un cercle à 72 % du demi-côté

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), erreur de
  // visée (unités), portée de la charge (unités : il charge quand la cible est plus près), avance (il vise
  // où sera la cible dans « avance » ticks), ose (chance sur 100, à chaque tick, de charger quand c'est
  // possible), esquive (il s'écarte d'une charge de l'infecté lancée sur lui), fuite (sinon il s'éloigne tout
  // droit : il cherche la dalle la plus loin de l'infecté par les chemins, loin des murs ; l'infecté chasse aussi
  // par les chemins), bouscule (il charge l'infecté qui ne peut pas charger, pour l'écarter) : 0 jamais, 1
  // seulement quand il ne reste que deux programmes debout, 2 toujours ; piege (farceur : chance sur 100
  // de poser son piège quand le curseur est sur sa cible ; 0 : au hasard).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 70, d: 12, err: 900, portee: 1400, avance: 0, ose: 6, esquive: 0, fuite: 0, bouscule: 0, piege: 0 },      // 1 tout petit
    { v: 80, d: 9, err: 600, portee: 1800, avance: 3, ose: 14, esquive: 0, fuite: 0, bouscule: 0, piege: 20 },     // 2 facile
    { v: 88, d: 7, err: 380, portee: 2200, avance: 5, ose: 30, esquive: 1, fuite: 1, bouscule: 1, piege: 50 },     // 3 moyen
    { v: 95, d: 5, err: 220, portee: 2500, avance: 7, ose: 55, esquive: 2, fuite: 2, bouscule: 2, piege: 80 },     // 4 fort
    { v: 100, d: 3, err: 100, portee: 2700, avance: 8, ose: 100, esquive: 2, fuite: 2, bouscule: 2, piege: 100 },  // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : programmes (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : salle ; fo : force des adversaires ; fos : forces des adversaires une à une, dans l'ordre
  // des programmes 1, 2… (remplace fo) ; fa : force des alliés ; fl : règles ; a : virus transmis (2e
  // étoile) ; b : secondes infecté au plus (3e étoile). Le joueur est le programme 0.
  var NIVEAUX = [
    { n: 2, ca: 7, fo: 1, fl: 0, a: 1, b: 8 },
    { n: 2, ca: 0, fo: 1, fl: 0, a: 1, b: 6 },
    { n: 4, ca: 1, fo: 1, fl: 0, a: 1, b: 8 },
    { n: 4, ca: 5, fo: 1, fl: F_PIEGE, a: 1, b: 8 },
    { n: 2, ca: 3, fo: 1, fl: F_PIEGE, a: 1, b: 6 },
    { n: 4, eq: [0, 1, 0, 1], ca: 2, fo: 2, fa: 3, fl: F_PIEGE, a: 1, b: 6 },
    { n: 4, ca: 4, fo: 1, fl: F_PIEGE, a: 1, b: 8 },
    { n: 8, ca: 7, fo: 1, fl: F_PIEGE, a: 1, b: 8 },
    { n: 2, ca: 6, fo: 2, fl: F_PIEGE, a: 1, b: 6 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 0, fo: 2, fa: 3, fl: F_PIEGE, a: 1, b: 6 },
    { n: 4, ca: 3, fo: 2, fos: [1, 2, 2], fl: F_PIEGE, a: 2, b: 7 },
    { n: 8, ca: 5, fo: 1, fos: [1, 1, 1, 2, 2, 2, 2], fl: F_PIEGE, a: 2, b: 8 },
    { n: 2, ca: 1, fo: 2, fl: F_PIEGE, a: 1, b: 5 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 6, fo: 2, fa: 3, fl: F_PIEGE, a: 1, b: 6 },
    { n: 4, ca: 7, fo: 2, fl: F_PIEGE, a: 2, b: 7 },
    { n: 8, ca: 2, fo: 2, fos: [1, 1, 1, 2, 2, 2, 2], fl: F_PIEGE, a: 2, b: 7 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 4, fo: 3, fa: 3, fl: F_PIEGE, a: 1, b: 5 },
    { n: 4, ca: 0, fo: 2, fos: [2, 2, 3], fl: F_PIEGE, a: 2, b: 7 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 3, fo: 2, fa: 4, fl: F_PIEGE, a: 1, b: 5 },
    { n: 8, ca: 5, fo: 2, fos: [2, 2, 2, 2, 2, 3, 3], fl: F_PIEGE, a: 2, b: 6 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_CHARGE = 1;      // a : programme qui charge
  var EV_CHOC = 2;        // a : qui charge, b : programme bousculé (culbute)
  var EV_DOUBLE = 3;      // a, b : deux charges de face (les deux culbutent)
  var EV_VIRUS = 4;       // a : nouvel infecté, b : qui le lui a donné (−1 : le virus tombe sur lui), c : 1 au début d'un tour
  var EV_PURGE = 5;       // a : programme purgé (brisé en pixels), b : programmes encore debout
  var EV_ANNEAU = 6;      // a : demi-côté de la salle après extinction (dalles) : l'anneau clignote
  var EV_ETEINT = 7;      // a : demi-côté (dalles) : l'anneau est éteint
  var EV_MANCHE = 8;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 9;  // a : numéro de manche
  var EV_DEBOUT = 10;     // a : programme qui se relève
  var EV_BOUSCULE = 11;   // a, b : deux programmes qui se heurtent sans charger
  var EV_PIEGE = 12;      // a : farceur qui pose, b : place du piège
  var EV_PIEGE_PRIS = 13; // a : programme ralenti, b : place du piège, c : farceur qui l'avait posé
  var EV_BLOQUE = 14;     // a : infecté dont la charge passe à travers celui qui vient de lui donner le virus (b)
