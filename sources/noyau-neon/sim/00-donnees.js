/* Noyau Néon — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md, section 11.

   Des coureurs masqués se disputent un noyau d'énergie sur le toit d'un immeuble, la nuit, sous la pluie.
   Celui qui le porte marque un point par seconde, deux dans la zone de puissance (un cercle lumineux qui
   change de place, annoncé deux secondes avant). Il court un peu moins vite et ne peut pas charger. Les
   autres le chargent d'un coup d'épaule : il fait une culbute, le noyau lui échappe et roule, et l'on se
   le dispute. Choix du propriétaire du 20 décembre 2026 (version simple : une seule action, la charge). */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // coureurs, au plus
  var PR = 360;                      // rayon d'un coureur (1 000 = 1 mètre du dessin)
  var NR = 260;                      // rayon du noyau
  var VMAX = 150;                    // vitesse de course (unités par tick) : 3 m/s
  var PORTEUR = 88;                  // le porteur court à 88 % de sa vitesse
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick
  var CHARGE_VIT = 380;              // charge : ruée à 7,6 m/s…
  var CHARGE_DUREE = 8;              // … pendant 0,4 s…
  var CHARGE_RECHARGE = 40;          // … puis 2 s avant la suivante
  var TOUCHE = 90;                   // une charge touche un coureur à 2 rayons + 9 cm
  var CULBUTE = 20;                  // coureur chargé : culbute d'une seconde, puis il se relève…
  var ETOURDI = 40;                  // … étourdi : sa charge revient deux secondes plus tard
  var CULBUTE_VIT = 230;             // il part dans le sens de la charge
  var ROULE_VIT = 270;               // noyau lâché : il roule dans le sens de la charge…
  var ROULE_FREIN = 14;              // … en ralentissant (× 14/16 par tick : arrêté en une seconde environ)
  var PRISE_ATTENTE = 8;             // … et personne ne l'attrape pendant 0,4 s
  var IMMUNITE = 30;                 // qui vient de l'attraper ne peut pas le perdre pendant 1,5 s
  var ZONE_PART = 230;               // rayon de la zone de puissance, en millièmes du demi-côté du toit
  var ZONE_PREMIERE = 70;            // la première zone s'allume 3,5 s après « Partez ! »…
  var ZONE_DUREE = 240;              // … chacune dure 12 s…
  var ZONE_ANNONCE = 40;             // … et la suivante est annoncée 2 s avant

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1100;         // en ligne : manches de 55 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée aux points

  // Drapeaux des règles.
  var F_ZONE = 1;                    // la zone de puissance (carrière : à partir du niveau 3)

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

  // Toits (cartes du moteur). Chaque toit est un carré bordé d'un parapet ; ses obstacles sont donnés pour
  // un quart du toit, en millièmes du demi-côté, puis tournés trois fois d'un quart de tour : chaque coureur
  // voit le même toit devant lui. 'b' : boîte [x, y, demi-largeur, demi-profondeur] ; 'c' : cylindre [x, y, rayon].
  // La sorte d'objet dessiné (o) ne compte que pour la scène.
  var CARTES = ['terrasse', 'citernes', 'verrieres', 'antennes', 'chantier', 'jardin', 'heliport', 'enseignes'];
  var FORMES = [
    // Terrasse : blocs de climatisation et une cheminée.
    [['b', 330, 330, 110, 90, 'clim'], ['b', 800, 330, 80, 110, 'clim'], ['c', 560, 820, 70, 0, 'cheminee']],
    // Citernes : douze réservoirs d'eau sur pieds, en couronne autour du centre et dans les coins.
    [['c', 470, 200, 105, 0, 'citerne'], ['c', 200, 470, 105, 0, 'citerne'], ['c', 830, 830, 115, 0, 'citerne']],
    // Verrières : huit puits de lumière en couronne, des passages dans l'axe et en diagonale.
    [['b', 260, 560, 90, 210, 'verriere'], ['b', 560, 260, 210, 90, 'verriere']],
    // Antennes : une forêt de mâts fins.
    [['c', 280, 0, 50, 0, 'mat'], ['c', 380, 380, 55, 0, 'mat'], ['c', 620, 250, 50, 0, 'mat'], ['c', 250, 620, 50, 0, 'mat'],
      ['c', 860, 560, 45, 0, 'mat'], ['c', 560, 860, 45, 0, 'mat']],
    // Chantier : caisses en L et piles de matériel.
    [['b', 430, 170, 150, 70, 'caisse'], ['b', 170, 430, 70, 150, 'caisse'], ['b', 760, 760, 90, 90, 'caisse'],
      ['b', 880, 250, 60, 60, 'caisse'], ['b', 250, 880, 60, 60, 'caisse']],
    // Jardin suspendu : quatre longs bacs de plantes autour du centre, des arbres en pot dans les coins.
    [['b', 0, 450, 260, 60, 'bac'], ['c', 700, 700, 80, 0, 'arbre'], ['c', 900, 420, 60, 0, 'arbre'], ['c', 420, 900, 60, 0, 'arbre']],
    // Héliport : grand toit dégagé, des projecteurs dans les coins et au bord.
    [['c', 800, 800, 140, 0, 'projecteur'], ['b', 920, 0, 50, 120, 'balise']],
    // Enseignes : de grands cadres lumineux qui font des couloirs.
    [['b', 560, 0, 40, 260, 'enseigne'], ['b', 300, 760, 180, 35, 'enseigne'], ['b', 760, 300, 35, 180, 'enseigne']],
  ];
  // Places possibles de la zone de puissance (millièmes, tournées d'un quart de tour ; celles qui touchent
  // un obstacle sont écartées au moment de bâtir le toit).
  var ZONES = [[0, 0], [500, 0], [430, 430], [700, 300], [300, 700], [250, 250]];
  // Demi-côté du toit selon le nombre de coureurs.
  function demiCote(n) { return n <= 2 ? 6500 : n <= 4 ? 8000 : 10000; }
  var DEPART = 720;                  // les coureurs partent sur un cercle à 72 % du demi-côté

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), erreur de
  // visée (unités), portée de la charge (unités : il charge quand la cible est plus près), avance (il vise
  // où sera la cible dans « avance » ticks), ose (chance sur 100, à chaque tick, de charger quand c'est
  // possible), esquive (porteur : 0 jamais, 1 il s'écarte d'une charge lancée, 2 aussi des coureurs prêts
  // à charger), zone (envie d'aller dans la zone de puissance, sur 100), bouscule (il charge aussi
  // l'adversaire qui va atteindre le noyau libre avant lui).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 70, d: 12, err: 900, portee: 1500, avance: 0, ose: 6, esquive: 0, zone: 0, bouscule: 0 },     // 1 tout petit
    { v: 80, d: 9, err: 600, portee: 1900, avance: 3, ose: 14, esquive: 0, zone: 35, bouscule: 0 },    // 2 facile
    { v: 88, d: 7, err: 380, portee: 2300, avance: 5, ose: 30, esquive: 1, zone: 65, bouscule: 1 },    // 3 moyen
    { v: 95, d: 5, err: 220, portee: 2600, avance: 7, ose: 55, esquive: 2, zone: 85, bouscule: 1 },    // 4 fort
    { v: 100, d: 3, err: 100, portee: 2800, avance: 8, ose: 100, esquive: 2, zone: 100, bouscule: 1 }, // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : coureurs (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : toit ; d : durée de la manche (s) ; fo : force des adversaires ; fos : forces des
  // adversaires une à une, dans l'ordre des coureurs 1, 2… (remplace fo ; un mélange de forces) ;
  // fa : force des alliés ; fl : règles ; a : secondes de possession (2e étoile) ; b : noyaux attrapés (3e étoile).
  // Le joueur est le coureur 0.
  var NIVEAUX = [
    { n: 2, ca: 6, d: 40, fo: 1, fl: 0, a: 30, b: 1 },
    { n: 2, ca: 0, d: 45, fo: 1, fl: 0, a: 35, b: 1 },
    { n: 2, ca: 1, d: 45, fo: 2, fl: F_ZONE, a: 16, b: 7 },
    { n: 4, ca: 6, d: 45, fo: 1, fl: F_ZONE, a: 30, b: 4 },
    { n: 4, ca: 2, d: 50, fo: 1, fl: F_ZONE, a: 22, b: 4 },
    { n: 4, eq: [0, 1, 0, 1], ca: 5, d: 50, fo: 2, fa: 3, fl: F_ZONE, a: 10, b: 3 },
    { n: 2, ca: 3, d: 50, fo: 2, fl: F_ZONE, a: 20, b: 9 },
    { n: 4, ca: 4, d: 50, fo: 2, fl: F_ZONE, a: 18, b: 6 },
    { n: 8, ca: 6, d: 55, fo: 1, fl: F_ZONE, a: 30, b: 5 },
    { n: 4, ca: 7, d: 55, fo: 2, fl: F_ZONE, a: 22, b: 6 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, d: 55, fo: 2, fa: 3, fl: F_ZONE, a: 5, b: 2 },
    { n: 4, ca: 3, d: 55, fo: 2, fl: F_ZONE, a: 15, b: 5 },
    { n: 2, ca: 4, d: 55, fo: 3, fl: F_ZONE, a: 17, b: 8 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 55, fo: 2, fa: 3, fl: F_ZONE, a: 8, b: 3 },
    { n: 4, ca: 5, d: 60, fo: 2, fos: [2, 2, 3], fl: F_ZONE, a: 14, b: 5 },
    { n: 8, ca: 7, d: 60, fo: 2, fos: [1, 1, 1, 1, 2, 2, 2], fl: F_ZONE, a: 9, b: 4 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 4, d: 60, fo: 3, fa: 3, fl: F_ZONE, a: 4, b: 2 },
    { n: 4, ca: 6, d: 60, fo: 3, fl: F_ZONE, a: 12, b: 4 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 3, d: 60, fo: 3, fa: 4, fl: F_ZONE, a: 4, b: 2 },
    { n: 8, ca: 5, d: 60, fo: 2, fos: [2, 2, 2, 2, 2, 3, 3], fl: F_ZONE, a: 8, b: 3 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_CHARGE = 1;      // a : coureur qui charge
  var EV_CHOC = 2;        // a : qui charge, b : coureur touché (culbute), c : 1 si b a lâché le noyau
  var EV_PRIS = 3;        // a : qui attrape le noyau, b : qui l'avait lâché (−1 : sur son socle), c : 1 vol (b adversaire)
  var EV_PASSE = 4;       // a : qui prend le noyau à son coéquipier b (charge douce)
  var EV_BOUCLIER = 5;    // a : qui charge, b : porteur protégé (il vient d'attraper le noyau)
  var EV_MANCHE = 6;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 7;  // a : numéro de manche
  var EV_ANNONCE = 8;     // a : place de la prochaine zone de puissance
  var EV_ZONE = 9;        // a : place de la zone qui s'allume
  var EV_DEBOUT = 10;     // a : coureur qui se relève
  var EV_REBOND = 11;     // a : force du rebond du noyau sur un obstacle ou le parapet (unités par tick)
  var EV_BOUSCULE = 12;   // a, b : deux coureurs qui se heurtent sans charger
  var EV_DOUBLE = 13;     // a, b : deux charges de face (les deux culbutent)
