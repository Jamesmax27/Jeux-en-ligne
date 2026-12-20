/* Banquise en Miettes — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   Des pingouins se tiennent sur une banquise faite de glaçons carrés. Par vagues, des glaçons se
   fissurent, coulent, puis regèlent un peu plus tard ; à la fin de la manche, la grande fonte avale la
   banquise depuis le bord. Un pingouin dont le centre passe au-dessus de l'eau tombe (plouf) et regagne
   la rive à la nage : sa manche est finie. La dernière équipe encore sur la glace gagne la manche.
   Saut : on passe par-dessus un glaçon d'eau. Glissade : on file sur le ventre et on pousse qui on touche.
   Poisson doré : de temps en temps, un poisson saute sur un glaçon ; le premier pingouin qui le touche
   l'attrape (un trophée de plus pour son équipe). Choix du propriétaire du 18 décembre 2026. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // pingouins, au plus
  var TS = 1000;                     // côté d'un glaçon (unités de la simulation ; 1 000 = 1 unité du dessin)
  var PR = 330;                      // rayon d'un pingouin
  var VMAX = 104;                    // vitesse de marche (unités par tick) : un peu plus de 2 glaçons par seconde
  var INERTIE = 3;                   // la vitesse rejoint celle voulue de 3/16 à chaque tick : ça glisse un peu
  var GLISSE_VIT = 250;              // glissade : départ sur le ventre…
  var GLISSE_DUREE = 10;             // … pendant 0,5 s, en ralentissant (× 9/10 par tick)…
  var GLISSE_RECHARGE = 44;          // … puis 2,2 s avant la suivante
  var POUSSEE = 135;                 // un pingouin touché par une glissade part à 135 % de la vitesse du glisseur
  var ETOURDI = 12;                  // … et ne se dirige plus pendant 0,6 s (il glisse sur la glace)
  var SAUT_DUREE = 14;               // saut : 0,7 s en l'air (on passe un glaçon d'eau)…
  var SAUT_VIT = 96;                 // … à la vitesse de marche au moins, dans la direction où l'on regarde
  var SAUT_VMAX = 124;
  var SAUT_RECHARGE = 30;            // un saut au plus toutes les 1,5 s
  var CREDIT = 50;                   // un pingouin qui tombe moins de 2,5 s après un contact est « poussé »
  var NAGE = 40;                     // temps de nage jusqu'à la rive (dessin)

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var FIN_DELAI = 30;                // une seule équipe reste : la manche s'arrête 1,5 s plus tard
  var DUREE_EN_LIGNE = 800;          // en ligne : 40 s de vagues avant la grande fonte
  var MANCHES_EN_LIGNE = 3;
  var PREMIERE_VAGUE = 44;           // première vague 2,2 s après « Partez ! »
  var EAU_DUREE = 110;               // un glaçon coulé reste 5,5 s sous l'eau…
  var REGEL_DUREE = 24;              // … puis regèle en 1,2 s
  var FONTE_PAS = 30;                // grande fonte : un demi-glaçon de banquise en moins toutes les 1,5 s
  var SECURITE = 2400;               // filet : une manche ne dure jamais plus de 2 min après la fonte

  // Poissons dorés.
  var POISSON_DUREE = 140;           // un poisson reste 7 s sur la glace (moins si son glaçon coule)
  var POISSON_PRISE = 590;           // un pingouin l'attrape à cette distance (centre à centre), même en l'air
  var POISSON_LOIN = 2000;           // il arrive à 2 glaçons au moins de tout pingouin…
  var POISSON_ECART = 1200;          // … et, si possible, à peu près aussi loin des deux équipes les plus proches
  var POISSON_NIVEAU = 4;            // carrière : les poissons arrivent au niveau 4
  var RANG_POINTS = 2;               // trophées par équipe devancée (un poisson doré en vaut 1)

  // Drapeaux des règles.
  var F_SAUT = 1;
  var F_GLISSE = 2;
  var F_POISSON = 4;

  // États d'un glaçon.
  var G_SOLIDE = 0, G_FISSURE = 1, G_EAU = 2, G_REGEL = 3;

  // États d'un pingouin.
  var V_ABSENT = 0, V_GLACE = 1, V_EAU = 2, V_RIVE = 3;

  // Modes (ordre du moteur : le premier sert par défaut, 1 contre 1 : un groupe de 2 est complet). Les menus
  // les proposent tous (MODES_MENU), dans l'ordre des autres jeux de fête ; la partie rapide demande le premier.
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

  // Banquises (cartes du moteur) : chacune est la même vue depuis chaque pingouin (symétrie d'un quart de tour).
  var CARTES = ['ronde', 'carree', 'croix', 'anneau', 'archipel', 'losange', 'etoile', 'fleur'];

  // Vagues de craquement.
  var P_TACHES = 0, P_BANDES = 1, P_ANNEAU = 2, P_DAMIER = 3, P_PATTES = 4, P_QUARTS = 5, P_CENTRE = 6, P_DIAGONALES = 7;
  var VAGUES_DEBUT = [P_TACHES, P_BANDES, P_PATTES];
  var VAGUES_MILIEU = [P_TACHES, P_BANDES, P_PATTES, P_ANNEAU, P_DAMIER, P_DIAGONALES];
  var VAGUES_FIN = [P_TACHES, P_BANDES, P_PATTES, P_ANNEAU, P_DAMIER, P_DIAGONALES, P_QUARTS, P_CENTRE];

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), erreur de
  // visée (unités), vue (glaçons), réflexe (il ne voit une fissure que « reflexe » ticks avant qu'elle
  // coule), chemin (vérifie la ligne droite jusqu'au but), saut (0 jamais, 1 pour se sauver, 2 aussi pour
  // passer l'eau), glisse (0 jamais, 1 parfois, 2 souvent, 3 dès qu'un adversaire est près de l'eau),
  // esquive (saute par-dessus une glissade qui arrive sur lui), poisson (envie d'aller chercher un poisson
  // doré qu'il voit : autant de points qu'un glaçon bien entouré en vaut 10 par voisin).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 66, d: 12, err: 650, vue: 3, reflexe: 12, chemin: 0, saut: 0, glisse: 0, esquive: 0, poisson: 0 },   // 1 tout petit
    { v: 76, d: 10, err: 480, vue: 4, reflexe: 18, chemin: 0, saut: 1, glisse: 1, esquive: 0, poisson: 25 },  // 2 facile
    { v: 86, d: 8, err: 330, vue: 5, reflexe: 26, chemin: 1, saut: 2, glisse: 2, esquive: 0, poisson: 45 },   // 3 moyen
    { v: 94, d: 6, err: 220, vue: 6, reflexe: 34, chemin: 1, saut: 2, glisse: 2, esquive: 1, poisson: 70 },   // 4 fort
    { v: 100, d: 4, err: 120, vue: 7, reflexe: 60, chemin: 1, saut: 2, glisse: 3, esquive: 1, poisson: 100 },  // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : pingouins (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : banquise ; d : secondes de vagues avant la grande fonte ; vg : rythme des vagues (%) ;
  // fo : force des adversaires ; fa : force des alliés ; fl : règles ; a : pingouins à pousser à l'eau
  // (2e étoile) ; b : sauts par-dessus l'eau (3e étoile). Le joueur est le pingouin 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 40, vg: 70, fo: 1, fl: F_SAUT, a: 1, b: 1 },
    { n: 2, ca: 1, d: 40, vg: 75, fo: 1, fl: F_SAUT, a: 1, b: 2 },
    { n: 2, ca: 0, d: 40, vg: 80, fo: 1, fl: F_SAUT | F_GLISSE, a: 1, b: 1 },
    { n: 4, ca: 2, d: 40, vg: 80, fo: 1, fl: F_SAUT | F_GLISSE, a: 1, b: 1 },
    { n: 4, ca: 5, d: 40, vg: 85, fo: 2, fl: F_SAUT | F_GLISSE, a: 1, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 7, d: 40, vg: 85, fo: 2, fa: 3, fl: F_SAUT | F_GLISSE, a: 1, b: 2 },
    { n: 2, ca: 3, d: 40, vg: 90, fo: 2, fl: F_SAUT | F_GLISSE, a: 1, b: 2 },
    { n: 4, ca: 4, d: 40, vg: 90, fo: 2, fl: F_SAUT | F_GLISSE, a: 1, b: 3 },
    { n: 8, ca: 0, d: 40, vg: 90, fo: 1, fl: F_SAUT | F_GLISSE, a: 2, b: 2 },
    { n: 4, ca: 6, d: 40, vg: 95, fo: 2, fl: F_SAUT | F_GLISSE, a: 2, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, d: 40, vg: 95, fo: 2, fa: 3, fl: F_SAUT | F_GLISSE, a: 2, b: 2 },
    { n: 4, ca: 3, d: 40, vg: 100, fo: 3, fl: F_SAUT | F_GLISSE, a: 1, b: 2 },
    { n: 2, ca: 4, d: 40, vg: 100, fo: 3, fl: F_SAUT | F_GLISSE, a: 1, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 40, vg: 100, fo: 2, fa: 3, fl: F_SAUT | F_GLISSE, a: 2, b: 2 },
    { n: 4, ca: 7, d: 40, vg: 105, fo: 3, fl: F_SAUT | F_GLISSE, a: 2, b: 3 },
    { n: 8, ca: 5, d: 40, vg: 105, fo: 2, fl: F_SAUT | F_GLISSE, a: 3, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 6, d: 40, vg: 105, fo: 3, fa: 3, fl: F_SAUT | F_GLISSE, a: 2, b: 3 },
    { n: 4, ca: 4, d: 40, vg: 110, fo: 4, fl: F_SAUT | F_GLISSE, a: 2, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 3, d: 40, vg: 110, fo: 3, fa: 4, fl: F_SAUT | F_GLISSE, a: 2, b: 3 },
    { n: 8, ca: 6, d: 45, vg: 110, fo: 3, fl: F_SAUT | F_GLISSE, a: 3, b: 3 },
  ];

  // Trophées d'une manche : RANG_POINTS par équipe devancée (tenir plus longtemps sur la glace ; à égalité,
  // les deux équipes ont le meilleur rang), plus 1 par poisson doré attrapé. Dans une manche, deux poissons
  // ne font jamais passer devant l'équipe restée la dernière sur la glace (égalité tranchée par le temps tenu).

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_SAUT = 1;        // a : pingouin
  var EV_ATTERRI = 2;     // a : pingouin, b : 1 s'il est passé au-dessus de l'eau
  var EV_GLISSE = 3;      // a : pingouin
  var EV_POUSSE = 4;      // a : pingouin qui pousse, b : pingouin poussé, c : 1 glissade, 0 bousculade
  var EV_PLOUF = 5;       // a : pingouin tombé, b : pingouin qui l'a poussé (−1 : personne)
  var EV_MANCHE = 6;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 7;  // a : numéro de manche
  var EV_VAGUE = 8;       // a : sorte de vague, b : glaçons fissurés
  var EV_COULE = 9;       // a : glaçons qui coulent à ce tick
  var EV_GEL = 10;        // a : glaçons qui regèlent à ce tick
  var EV_FONTE = 11;      // a : étape de la grande fonte (0 : elle commence)
  var EV_RIVE = 12;       // a : pingouin arrivé sur la rive
  var EV_POISSON = 13;    // a : glaçon où saute un poisson doré
  var EV_PRIS = 14;       // a : pingouin qui attrape le poisson, b : glaçon
  var EV_PARTI = 15;      // a : glaçon que le poisson quitte, b : 1 si le glaçon a coulé
