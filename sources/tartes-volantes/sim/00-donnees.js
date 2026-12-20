/* Tartes Volantes — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md, section 13.

   Une grande cuisine en folie. De petits marmitons ronds, coiffés de trois toques empilées, courent sur
   le carrelage ; tout autour, sur le comptoir qui fait le tour de la pièce, des machines de pâtissier
   s'allument puis tirent : le bras à cuillère lance une tarte à la crème en cloche (son ombre montre où
   elle tombe), le tourniquet à tomates envoie une tomate tendue et rapide, la mitrailleuse à petits pois
   crache un éventail de pois. Chaque projectile reçu fait tomber une toque ; sans toque, le marmiton
   quitte la piste et encourage les autres depuis le bord. La poêle (un bouton) renvoie un projectile vers
   un adversaire : s'il le touche, la toque perdue est comptée pour le renvoyeur. Le dernier debout gagne
   la manche ; au chrono, celui qui a le plus de toques. Choix du propriétaire du 20 décembre 2026. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // marmitons, au plus
  var PR = 400;                      // rayon d'un marmiton (1 000 = 1 mètre du dessin)
  var VMAX = 170;                    // vitesse de course (unités par tick) : 3,4 m/s
  var INERTIE = 5;                   // la vitesse rejoint celle voulue de 5/16 à chaque tick (réactif)
  var VIES = 3;                      // trois toques
  var ABRI = 30;                     // touché : 1,5 s à l'abri (il clignote, rien ne le touche)
  var KO = 24;                       // sans toque : 1,2 s sonné sur place, puis il file au bord

  // Poêle (bouton) : fenêtre de 0,35 s, recharge de 2,5 s (comptée depuis l'appui).
  var POELE = 7;
  var POELE_RECHARGE = 50;
  var POELE_PORTEE = 320;            // la poêle attrape un projectile un peu avant qu'il touche le corps
  var RENVOI_VIT = 560;              // un projectile renvoyé file tout droit à 11,2 m/s…
  var RENVOI_PLUS = 40;              // … un peu plus vite à chaque nouveau renvoi…
  var RENVOI_MAX = 720;              // … jusqu'à 14,4 m/s
  var RENVOI_COS = 500;              // cible : l'adversaire le plus proche à moins de 60° du regard (cos × 1024)

  // Machines et projectiles.
  var ANNONCE = 12;                  // une machine s'allume 0,6 s avant de tirer, déjà tournée vers sa cible
  var REPOS = 26;                    // puis se recharge 1,3 s
  var MUR = 750;                     // les machines sont posées sur le comptoir qui borde la cuisine
  var TIR_MIN = 3200;                // une machine ne vise pas un marmiton à moins de 3,2 m d'elle
  var PREVISION = 45;                // elle vise où sera la cible (45 % du chemin prévu), pas où elle est
  var TARTE = 0, TOMATE = 1, POIS = 2, PLATE = 3;   // sortes de projectiles (PLATE : tarte renvoyée, à plat)
  var TARTE_VIT = 330;               // tarte en cloche : 6,6 m/s à plat…
  var TARTE_MIN = 16;                // … 0,8 s de vol au moins, 1,8 s au plus
  var TARTE_MAX = 36;
  var TARTE_RAYON = 800;             // elle éclabousse qui a le centre à moins de 80 cm de son point de chute
  var TOMATE_VIT = 600;              // tomate : tendue, 12 m/s
  var TOMATE_R = 170;
  var POIS_VIT = 420;                // petits pois : 8,4 m/s…
  var POIS_R = 110;
  var POIS_NB = 5;                   // … cinq en éventail…
  var POIS_ECART = 3;                // … écartés de 3 directions sur 64 (17°) : l'éventail couvre 68°
  var PLATE_R = 260;                 // tarte renvoyée : un disque qui tourne à plat
  var SOUS_PAS = 200;                // un projectile avance par petits bonds : il ne traverse jamais un marmiton
  var QMAX = 64;                     // projectiles en vol, au plus

  // Cadence des tirs : chaque marmiton encore debout est visé une fois par « tour » ; un tour dure
  // TIR_DEBUT ticks au début de la manche et TIR_FIN à la fin (× 100 / rythme du niveau).
  var TIR_DEBUT = 66;
  var TIR_FIN = 34;
  var TIR_PREMIER = 30;              // premier tir 1,5 s après « Partez ! »

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var FIN_DELAI = 30;                // une seule équipe debout : la manche s'arrête 1,5 s plus tard
  var DUREE_EN_LIGNE = 1000;         // en ligne : manches de 50 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée

  // Drapeaux des règles : sortes de machines en marche (carrière : introduites une à une).
  var F_TARTE = 1, F_TOMATE = 2, F_POIS = 4, F_TOUT = 7;

  // États d'un marmiton.
  var V_ABSENT = 0, V_PISTE = 1, V_KO = 2, V_BORD = 3;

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

  // Cuisines (cartes du moteur). Chaque cuisine est un carrelage carré bordé d'un comptoir ; ses meubles
  // sont donnés pour un quart, en millièmes du demi-côté, puis tournés trois fois d'un quart de tour :
  // chaque marmiton voit la même cuisine devant lui. 'b' : boîte [x, y, demi-largeur, demi-profondeur] ;
  // 'c' : cylindre [x, y, rayon]. La sorte de meuble dessinée (dernier champ) ne compte que pour la scène.
  // Tomates et petits pois s'écrasent sur les meubles (on s'y abrite) ; les tartes passent par-dessus.
  var CARTES = ['comptoirs', 'ilots', 'fourneaux', 'chariots', 'farine', 'fours', 'buffet', 'salle'];
  var FORMES = [
    // Grands comptoirs : quatre plans de travail en moulinet et quatre petites tables rondes près du centre.
    [['b', 560, 230, 170, 55, 'comptoir'], ['c', 210, 210, 65, 0, 'table']],
    // Îlots ronds : quatre îlots autour du centre, une jarre de confiture dans chaque coin.
    [['c', 400, 0, 105, 0, 'ilot'], ['c', 700, 700, 80, 0, 'jarre']],
    // Fourneaux : quatre fourneaux carrés près du centre, un évier contre chaque bord.
    [['b', 250, 250, 105, 105, 'fourneau'], ['b', 830, 0, 55, 150, 'evier']],
    // Chariots de service : huit petits chariots éparpillés, des couloirs partout.
    [['b', 330, 120, 80, 45, 'chariot'], ['b', 700, 450, 45, 80, 'chariot']],
    // Réserve de farine : une croix de caisses autour du centre, des piles de sacs dans les coins.
    [['b', 300, 0, 50, 110, 'caisses'], ['c', 680, 680, 110, 0, 'sacs']],
    // Fours à pain : quatre fours en moulinet autour du centre, un gâteau géant entre deux places.
    [['b', 205, 265, 145, 70, 'four'], ['c', 760, 380, 65, 0, 'gateau']],
    // Buffet : un comptoir en L qui bouche chaque coin, une pièce montée devant chaque place.
    [['b', 730, 930, 270, 70, 'comptoir'], ['b', 930, 660, 70, 200, 'comptoir'], ['c', 330, 0, 75, 0, 'gateau']],
    // Grande salle : presque vide, quatre jarres seulement ; on y voit tout venir.
    [['c', 560, 560, 55, 0, 'jarre']],
  ];
  // Machines de chaque cuisine : pour un quart, posées sur le comptoir du haut (y = −demi-côté − MUR),
  // [position le long du bord en millièmes du demi-côté, sorte], puis tournées trois fois.
  var MACHINES = [
    [[-520, TOMATE], [0, TARTE], [520, POIS]],
    [[-450, POIS], [0, TOMATE], [450, TARTE]],
    [[-560, TARTE], [0, POIS], [560, TOMATE]],
    [[-480, TOMATE], [0, TARTE], [480, POIS]],
    [[-600, TARTE], [0, TOMATE], [600, POIS]],
    [[-420, POIS], [0, TARTE], [420, TOMATE]],
    [[-560, TOMATE], [0, POIS], [560, TARTE]],
    [[-500, TARTE], [0, POIS], [500, TOMATE]],
  ];
  // Demi-côté de la cuisine selon le nombre de marmitons.
  function demiCote(n) { return n <= 2 ? 5500 : n <= 4 ? 7000 : 9000; }
  var DEPART = 620;                  // les marmitons partent sur un cercle à 62 % du demi-côté

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), erreur
  // (unités : il vise un point un peu à côté), vue (il voit un danger qui arrive dans moins de « vue »
  // ticks), marge (distance de sécurité ajoutée aux dangers), abri (1 : il sait qu'un meuble arrête
  // tomates et pois), poele (chance sur 100 de lever la poêle à temps quand un projectile arrive),
  // decal (ticks d'avance ou de retard possibles sur le bon moment), vise (1 : il se tourne vers un
  // adversaire avant de renvoyer), voit (chance sur 100 de remarquer un danger donné : un petit robot ne
  // voit pas tout ce qui arrive).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 72, d: 12, err: 700, vue: 14, marge: 0, abri: 0, poele: 15, decal: 5, vise: 0, voit: 50 },      // 1 tout petit
    { v: 82, d: 9, err: 480, vue: 20, marge: 80, abri: 0, poele: 35, decal: 4, vise: 0, voit: 66 },      // 2 facile
    { v: 90, d: 7, err: 300, vue: 28, marge: 160, abri: 1, poele: 60, decal: 3, vise: 1, voit: 80 },     // 3 moyen
    { v: 96, d: 5, err: 180, vue: 34, marge: 220, abri: 1, poele: 80, decal: 2, vise: 1, voit: 90 },     // 4 fort
    { v: 100, d: 4, err: 90, vue: 40, marge: 260, abri: 1, poele: 92, decal: 1, vise: 1, voit: 96 },     // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : marmitons (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : cuisine ; d : durée de la manche (s) ; vg : rythme des tirs (%) ; fo : force des
  // adversaires ; fos : forces des adversaires une à une, dans l'ordre des marmitons 1, 2… (remplace fo) ;
  // fa : force des alliés ; fl : machines en marche ; a : toques gardées (2e étoile) ; b : renvois (3e étoile).
  // Le joueur est le marmiton 0.
  var NIVEAUX = [
    { n: 2, ca: 7, d: 40, vg: 70, fo: 1, fl: F_TARTE, a: 1, b: 1 },
    { n: 2, ca: 0, d: 40, vg: 75, fo: 1, fl: F_TARTE | F_TOMATE, a: 2, b: 1 },
    { n: 4, ca: 1, d: 45, vg: 80, fo: 1, fl: F_TARTE | F_TOMATE, a: 1, b: 2 },
    { n: 2, ca: 3, d: 45, vg: 85, fo: 1, fl: F_TOUT, a: 2, b: 2 },
    { n: 4, ca: 2, d: 45, vg: 85, fo: 2, fos: [1, 1, 2], fl: F_TOUT, a: 2, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 4, d: 45, vg: 90, fo: 2, fa: 3, fl: F_TOUT, a: 1, b: 2 },
    { n: 2, ca: 5, d: 45, vg: 90, fo: 2, fl: F_TOUT, a: 2, b: 3 },
    { n: 4, ca: 6, d: 50, vg: 90, fo: 2, fos: [1, 2, 2], fl: F_TOUT, a: 2, b: 3 },
    { n: 8, ca: 7, d: 50, vg: 95, fo: 1, fl: F_TOUT, a: 1, b: 2 },
    { n: 4, ca: 3, d: 50, vg: 95, fo: 2, fl: F_TOUT, a: 2, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 0, d: 50, vg: 95, fo: 2, fa: 3, fl: F_TOUT, a: 1, b: 2 },
    { n: 4, ca: 1, d: 50, vg: 100, fo: 3, fl: F_TOUT, a: 1, b: 3 },
    { n: 2, ca: 2, d: 50, vg: 100, fo: 3, fl: F_TOUT, a: 2, b: 4 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 4, d: 50, vg: 100, fo: 2, fa: 3, fl: F_TOUT, a: 1, b: 2 },
    { n: 4, ca: 5, d: 55, vg: 100, fo: 2, fos: [2, 3, 3], fl: F_TOUT, a: 2, b: 3 },
    { n: 8, ca: 6, d: 55, vg: 100, fo: 2, fos: [1, 1, 2, 2, 2, 2, 3], fl: F_TOUT, a: 1, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 3, d: 55, vg: 105, fo: 3, fa: 3, fl: F_TOUT, a: 1, b: 3 },
    { n: 4, ca: 0, d: 55, vg: 105, fo: 3, fos: [3, 3, 4], fl: F_TOUT, a: 2, b: 4 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 55, vg: 105, fo: 3, fa: 4, fl: F_TOUT, a: 1, b: 3 },
    { n: 8, ca: 1, d: 60, vg: 110, fo: 3, fos: [2, 2, 3, 3, 3, 3, 4], fl: F_TOUT, a: 2, b: 4 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_ALLUME = 1;      // a : machine qui s'allume, b : sorte, c : marmiton visé
  var EV_TIR = 2;         // a : machine qui tire, b : sorte, c : numéro du (premier) projectile
  var EV_TOUCHE = 3;      // a : marmiton touché, b : renvoyeur crédité (−1 : une machine), c : sorte
  var EV_RENVOI = 4;      // a : marmiton qui renvoie, b : sorte, c : adversaire visé (−1 : tout droit)
  var EV_ECRASE = 5;      // a : x, b : y, c : sorte + 8 × lieu (0 sol, 1 meuble, 2 bord) — projectile écrasé sans toucher
  var EV_ELIMINE = 6;     // a : marmiton sans toque, b : renvoyeur crédité (−1 : une machine)
  var EV_POELE = 7;       // a : marmiton qui lève sa poêle
  var EV_MANCHE = 8;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 9;  // a : numéro de manche
  var EV_BOUSCULE = 10;   // a, b : deux marmitons qui se heurtent
  var EV_BORD = 11;       // a : marmiton sorti de la piste (il encourage depuis le bord)
