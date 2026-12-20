/* Course aux Capsules — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré
   de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ; sinus et cosinus : table
   entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md, section 16.

   Une station spatiale est en alerte. Les coureurs foncent le long d'un grand couloir vers les capsules de
   secours : portes blindées qui s'ouvrent et se ferment, rayons qui balaient le sol, plaques électrifiées,
   passerelles au-dessus du vide, zones sans gravité, ventilateurs. Un raté (chute dans le vide, rayon,
   plaque) ramène au dernier sas franchi. On saute, on bouscule d'un coup d'épaule, on prend les dalles turbo
   et, si on ose, les conduits plus courts. Le premier arrivé lance un compte à rebours de 15 secondes ; à la
   fin, les places d'arrivée donnent les trophées (en équipes, les places des coéquipiers s'additionnent). */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // coureurs, au plus
  var PR = 330;                      // rayon d'un coureur (1 000 = 1 mètre du dessin)
  var HW = 6000;                     // demi-largeur du couloir
  var VMAX = 250;                    // vitesse de course (unités par tick) : 5 m/s
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick…
  var INERTIE_G = 1;                 // … de 1/16 sans gravité (on glisse)
  var VITESSE_G = 80;                // sans gravité, on avance à 80 % de sa vitesse
  var SAUT = 12;                     // un saut dure 0,6 s…
  var SAUT_G = 28;                   // … 1,4 s sans gravité
  var SAUT_VIT = 230;                // élan minimal d'un saut lancé (on franchit 2,7 m)
  var SAUT_REPOS = 3;                // délai entre deux sauts (après l'atterrissage)
  var CHARGE_VIT = 420;              // coup d'épaule : ruée à 8,4 m/s…
  var CHARGE_DUREE = 7;              // … pendant 0,35 s…
  var CHARGE_RECHARGE = 50;          // … puis 2,5 s avant la suivante…
  var SOUFFLE = 9;                   // … et 0,45 s essoufflé, à 55 % de sa vitesse : aucune distance gagnée
  var SOUFFLE_PCT = 55;
  var TOUCHE = 90;                   // une charge touche un coureur à 2 rayons + 9 cm
  var CULBUTE = 20;                  // coureur bousculé : culbute d'une seconde, puis il se relève
  var CULBUTE_VIT = 240;             // il part dans le sens de la charge
  var POUSSEE = 40;                  // un raté dans les 2 s qui suivent une bousculade compte pour celui qui a poussé
  var TURBO = 24;                    // dalle turbo : 1,2 s…
  var TURBO_PCT = 160;               // … à 160 % de sa vitesse
  var RATE = 22;                     // raté : 1,1 s de chute ou d'étincelles, puis retour au dernier sas…
  var PROTEGE = 30;                  // … où l'on est protégé 1,5 s (ni rayon, ni plaque, ni bousculade)
  var RETOUR = 800;                  // on repart 80 cm après le sas
  var MARGE_TROU = 140;              // on tient au bord du vide jusqu'à 14 cm du vide sous le centre
  var RAYON_EP = 90;                 // demi-épaisseur d'un rayon (il touche les chevilles)
  var AVERT = 20;                    // une plaque grésille 1 s avant de s'allumer
  var DEPART_D = -1300;              // ligne des coureurs au départ, 1,3 m avant la ligne
  var FOND_D = -3200;                // mur du fond de l'aire de départ
  var BAIE = 6000;                   // baie des capsules, après la ligne d'arrivée

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var APRES_PREMIER = 300;           // la manche finit 15 s après le premier arrivé…
  var TOUS_ARRIVES = 30;             // … ou 1,5 s après le dernier…
  var DUREE_EN_LIGNE = 1800;         // … ou au bout de 90 s (en ligne)
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe mieux placée qu'une autre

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

  // --- Parcours ------------------------------------------------------------------------------------
  // Un parcours est une suite de tronçons le long du couloir (12 m de large) ; d : distance depuis la ligne
  // de départ (unités), x : de la gauche (−) à la droite (+). Toute pièce posée hors du milieu (x ≠ 0) est
  // recopiée en miroir de l'autre côté (x → −x, sens des rotations et des vents inversés) : les deux moitiés
  // du couloir sont identiques.
  // Pièces : ['m', x, d, demi-largeur, demi-longueur, objet] mur ou caisse ; ['t', …] trou que l'on saute ;
  // ['T', …] vide trop grand pour être sauté ; ['p', x, d, dl, dlo, période, ouvert, phase] porte blindée ;
  // ['e', x, d, dl, dlo, période, active, phase] plaque électrifiée ; ['r', d, amplitude, période, phase]
  // rayon qui balaie tout le couloir d'avant en arrière ; ['o', x, d, bras, vitesse, phase] pylône et ses
  // deux bras de rayon qui tournent (vitesse en 4 096e de tour par tick) ; ['g', x, d, dl, dlo] zone sans
  // gravité ; ['v', x, d, dl, dlo, poussée x, poussée d, période, active] ventilateur (par rafales) ;
  // ['u', x, d, dl, dlo] dalle turbo ; ['c', x, d, dl, dlo] conduit (le raccourci, pour le dessin) ;
  // ['s', d] sas. Périodes et phases en ticks, comptés depuis « Partez ! ».
  var TRONCONS = {
    couloir: { l: 6000, p: [] },
    // Dalles turbo : une au milieu, une de chaque côté.
    turbo: { l: 7000, p: [['u', 3200, 3500, 650, 1100], ['u', 0, 3500, 650, 1100]] },
    // Caisses de fret : un gros bloc au milieu, deux ailes, des petites piles.
    caisses: { l: 13000, p: [['m', 0, 3000, 1600, 1100, 'caisse'], ['m', 4300, 7600, 1700, 900, 'caisse'], ['m', 1900, 11200, 550, 550, 'caisse'], ['m', 5500, 11600, 500, 500, 'caisse']] },
    piles: { l: 13000, p: [['m', 3000, 3000, 900, 900, 'caisse'], ['m', 0, 6500, 900, 700, 'caisse'], ['m', 4900, 9200, 1100, 700, 'caisse'], ['m', 1700, 11300, 600, 600, 'caisse']] },
    // Fossés sur toute la largeur : on saute.
    fosse: { l: 6000, p: [['t', 0, 3000, HW, 700]] },
    fosse2: { l: 7000, p: [['t', 0, 3500, HW, 950]] },
    // Passerelles au-dessus du vide : trois passerelles coupées par des trous à sauter (un au milieu, deux sur
    // les côtés), une dalle turbo sur celle du milieu. Les trous débordent sur le vide (aucun bord où se faufiler).
    passerelles: { l: 18000, p: [['T', 2000, 9000, 1150, 8000], ['T', 5425, 9000, 575, 8000], ['t', 0, 9000, 1300, 900], ['t', 4000, 5800, 1200, 800], ['t', 4000, 12400, 1200, 800], ['u', 0, 4500, 600, 900]] },
    // Mur de portes blindées : trois portes, celle du milieu à contretemps de celles des côtés.
    portes: { l: 8000, p: [['m', 1800, 4000, 800, 300, 'cadre'], ['m', 5300, 4000, 700, 300, 'cadre'], ['p', 0, 4000, 1000, 250, 72, 40, 0], ['p', 3600, 4000, 1000, 250, 72, 40, 36]] },
    portes2: { l: 9000, p: [['m', 1800, 3000, 800, 300, 'cadre'], ['m', 5300, 3000, 700, 300, 'cadre'], ['p', 0, 3000, 1000, 250, 60, 30, 30], ['p', 3600, 3000, 1000, 250, 60, 30, 0],
      ['m', 1800, 7000, 800, 300, 'cadre'], ['m', 5300, 7000, 700, 300, 'cadre'], ['p', 0, 7000, 1000, 250, 60, 30, 0], ['p', 3600, 7000, 1000, 250, 60, 30, 30]] },
    // Plaques électrifiées sur toute la largeur, en décalé : on saute par-dessus ou on attend.
    plaques: { l: 11000, p: [['e', 0, 3000, HW, 650, 64, 26, 0], ['e', 0, 7500, HW, 650, 64, 26, 32]] },
    // Rayon qui balaie le couloir d'avant en arrière : on le saute quand il passe.
    balai: { l: 11000, p: [['r', 5500, 3200, 84, 0]] },
    // Deux pylônes dont les bras de rayon tournent en sens contraires, une console entre eux.
    tourniquets: { l: 13000, p: [['o', 3000, 6500, 2700, 48, 0], ['m', 0, 6500, 500, 500, 'console']] },
    // Grande zone sans gravité au-dessus d'un trou : on flotte sans tomber, entre des caisses en suspens.
    apesanteur: { l: 16000, p: [['g', 0, 8000, HW, 7000], ['t', 0, 8000, HW, 5200], ['m', 2600, 5600, 500, 500, 'flotte'], ['m', 0, 9600, 600, 600, 'flotte'], ['m', 4800, 11400, 500, 500, 'flotte']] },
    // Ventilateurs des murs qui soufflent, par rafales, vers un vide au milieu.
    vents: { l: 15000, p: [['T', 0, 7500, 1100, 5500], ['v', 3550, 7500, 2450, 5500, -18, 0, 56, 30]] },
    // Conduit : deux blocs barrent le couloir ; on les contourne par les côtés, en zigzag entre des grilles
    // (passages de 1,3 m), ou on file tout droit par le conduit du milieu, étroit, avec deux plaques
    // électrifiées et une dalle turbo.
    conduits: { l: 17000, p: [['m', 2200, 8500, 1500, 6500, 'bloc'], ['c', 0, 8500, 700, 6500], ['m', 5500, 5000, 500, 250, 'grille'], ['m', 4200, 8500, 500, 250, 'grille'], ['m', 5500, 12000, 500, 250, 'grille'],
      ['e', 0, 5600, 700, 800, 48, 22, 0], ['e', 0, 10600, 700, 800, 48, 22, 24], ['u', 0, 13400, 500, 800]] },
  };
  // Les huit parcours, du plus simple au plus mêlé ; « | » : un sas.
  var CARTES = ['hangar', 'passerelles', 'portes', 'labo', 'reacteur', 'soute', 'ventilation', 'pont'];
  var PLANS = [
    ['couloir', 'caisses', 'turbo', 'fosse', 'caisses', '|', 'fosse2', 'caisses', 'turbo', 'fosse', '|', 'piles', 'fosse2', 'turbo', 'caisses', '|', 'fosse', 'piles', 'turbo', 'couloir'],
    ['couloir', 'fosse', '|', 'passerelles', 'turbo', '|', 'passerelles', 'caisses', '|', 'fosse2', 'passerelles', '|', 'piles', 'passerelles', 'turbo', '|', 'fosse', 'caisses', 'couloir'],
    ['couloir', 'portes', 'caisses', '|', 'portes2', 'plaques', 'turbo', '|', 'portes', 'fosse', 'piles', '|', 'portes2', 'plaques', 'caisses', '|', 'portes', 'turbo', 'fosse2', 'portes2', 'couloir'],
    ['couloir', 'plaques', 'caisses', '|', 'balai', 'piles', '|', 'plaques', 'turbo', 'balai', '|', 'fosse2', 'plaques', 'caisses', '|', 'balai', 'turbo', 'piles', 'fosse', 'couloir'],
    ['couloir', 'tourniquets', 'turbo', '|', 'conduits', 'caisses', '|', 'tourniquets', 'balai', '|', 'conduits', 'plaques', '|', 'tourniquets', 'turbo', 'piles', 'fosse', 'couloir'],
    ['couloir', 'apesanteur', 'caisses', '|', 'vents', 'turbo', 'piles', '|', 'apesanteur', 'fosse', '|', 'vents', 'caisses', '|', 'apesanteur', 'turbo', 'couloir'],
    ['couloir', 'vents', 'piles', '|', 'conduits', 'turbo', '|', 'vents', 'passerelles', '|', 'caisses', 'conduits', '|', 'fosse2', 'vents', 'turbo', 'couloir'],
    ['couloir', 'portes', 'tourniquets', '|', 'plaques', 'apesanteur', '|', 'conduits', 'balai', '|', 'passerelles', 'portes2', '|', 'vents', 'tourniquets', 'turbo', '|', 'fosse2', 'plaques', 'couloir'],
  ];
  // Pièces de chaque parcours (le long du couloir, avant le miroir) et sa longueur.
  var PARCOURS = PLANS.map(function (plan) {
    var d = 0, l = [];
    plan.forEach(function (nom) {
      if (nom === '|') { l.push(['s', d]); return; }
      var t = TRONCONS[nom];
      t.p.forEach(function (p) { var q = p.slice(); if (q[0] === 'r') q[1] += d; else q[2] += d; l.push(q); });
      d += t.l;
    });
    return { long: d, pieces: l };
  });

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux choix de route (ticks), erreur de
  // route (unités), regard (ticks prévus devant lui), rate (chance sur 100 de mal juger un saut), ose (chance
  // sur 100, à chaque tick, de bousculer un adversaire à portée), conduit (chance sur 100 de prendre les
  // raccourcis risqués).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 72, d: 10, err: 900, regard: 4, rate: 30, ose: 2, conduit: 10 },    // 1 tout petit
    { v: 82, d: 8, err: 600, regard: 5, rate: 14, ose: 4, conduit: 25 },     // 2 facile
    { v: 90, d: 6, err: 380, regard: 6, rate: 7, ose: 7, conduit: 45 },      // 3 moyen
    { v: 96, d: 4, err: 220, regard: 7, rate: 3, ose: 10, conduit: 65 },     // 4 fort
    { v: 100, d: 3, err: 120, regard: 8, rate: 1, ose: 14, conduit: 85 },    // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : coureurs (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : parcours ; d : durée maximale (s) ; fo : force des adversaires ; fos : forces des
  // adversaires un à un (coureurs 1, 2…, remplace fo) ; fa : force des alliés ; a : temps visé (s, 2e
  // étoile) ; b : ratés permis (3e étoile). Le joueur est le coureur 0. Temps visé : temps médian d'un
  // robot très fort à la place du joueur (il court aussi vite que lui), plus environ 20 % aux niveaux 1 à 5, 15 %
  // aux niveaux 6 à 10, 12 % aux niveaux 11 à 15 et 10 % ensuite (`node outils/sim.mjs carriere`).
  var NIVEAUX = [
    { n: 2, ca: 0, d: 80, fo: 1, a: 36, b: 1 },
    { n: 4, ca: 0, d: 80, fo: 1, a: 35, b: 0 },
    { n: 2, ca: 1, d: 80, fo: 1, a: 36, b: 1 },
    { n: 4, ca: 1, d: 80, fo: 2, a: 35, b: 0 },
    { n: 4, ca: 2, d: 85, fo: 1, a: 40, b: 1 },
    { n: 4, eq: [0, 1, 0, 1], ca: 2, d: 85, fo: 2, fa: 3, a: 39, b: 1 },
    { n: 2, ca: 3, d: 85, fo: 2, a: 37, b: 1 },
    { n: 8, ca: 0, d: 85, fo: 1, fos: [1, 1, 1, 2, 2, 2, 2], a: 35, b: 0 },
    { n: 4, ca: 3, d: 85, fo: 2, a: 37, b: 0 },
    { n: 4, ca: 4, d: 85, fo: 2, a: 38, b: 1 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, d: 85, fo: 2, fa: 3, a: 35, b: 1 },
    { n: 4, ca: 5, d: 90, fo: 2, a: 39, b: 1 },
    { n: 2, ca: 4, d: 85, fo: 3, a: 37, b: 0 },
    { n: 8, eq: [0, 0, 1, 1, 2, 2, 3, 3], ca: 5, d: 90, fo: 2, fa: 3, a: 40, b: 1 },
    { n: 4, ca: 6, d: 90, fo: 2, fos: [2, 3, 3], a: 36, b: 1 },
    { n: 8, ca: 2, d: 90, fo: 2, fos: [2, 2, 2, 2, 3, 3, 3], a: 40, b: 0 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 7, d: 95, fo: 3, fa: 4, a: 45, b: 1 },
    { n: 4, ca: 7, d: 95, fo: 3, a: 42, b: 1 },
    { n: 8, eq: [0, 0, 1, 1, 2, 2, 3, 3], ca: 6, d: 95, fo: 3, fa: 4, a: 36, b: 0 },
    { n: 8, ca: 7, d: 95, fo: 3, fos: [3, 3, 3, 3, 4, 4, 4], a: 44, b: 0 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_SAUT = 1;        // a : coureur
  var EV_CHARGE = 2;      // a : qui charge
  var EV_CHOC = 3;        // a : qui charge, b : coureur bousculé (culbute)
  var EV_DOUBLE = 4;      // a, b : deux charges de face (les deux culbutent)
  var EV_RATE = 5;        // a : coureur, b : sorte (1 vide, 2 rayon, 3 plaque), c : qui l'a poussé + 1 (0 : personne)
  var EV_RETOUR = 6;      // a : coureur revenu au sas, b : numéro du sas
  var EV_SAS = 7;         // a : coureur, b : numéro du sas franchi
  var EV_TURBO = 8;       // a : coureur
  var EV_ARRIVEE = 9;     // a : coureur, b : sa place
  var EV_MANCHE = 10;     // a : numéro de manche (début de la course)
  var EV_FIN_MANCHE = 11; // a : numéro de manche
  var EV_DEBOUT = 12;     // a : coureur qui se relève
  var EV_BOUSCULE = 13;   // a, b : deux coureurs qui se heurtent sans charger
  var EV_ATTERRIT = 14;   // a : coureur
  var EV_PROTEGE = 15;    // a : qui charge, b : coureur protégé (la charge rebondit)
