/* Comètes Rebondissantes — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (sinus et cosinus : table entière
   du moteur, TR.sinus / TR.cosinus, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   La station est un polygone régulier (4 côtés jusqu'à 4 robots, 8 côtés au-delà) ; chaque robot garde
   la porte au milieu de son côté avec un bouclier qui glisse le long de la porte. Les comètes rebondissent
   sur les murs, les obstacles et les boucliers ; une comète qui entre dans une porte rapporte un point
   (trois pour la comète dorée) au dernier robot qui l'a touchée, s'il n'est pas de l'équipe de la porte. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // robots, au plus
  var UNITE = 1000;                  // une unité du dessin = 1 000 unités de la simulation
  var CR = 380;                      // rayon d'une comète

  // Géométrie de la station selon son nombre de côtés : R distance du centre à un côté, G demi-largeur
  // de la porte, PW demi-largeur du bouclier (il glisse jusqu'à dépasser la porte de 250),
  // DP profondeur du bouclier (distance au centre), PS vitesse du bouclier (unités par tick),
  // VC vitesse de départ des comètes, MS demi-longueur d'un côté.
  var GEOM = {
    4: { S: 4, R: 9000, G: 3800, PW: 1200, DP: 8250, PS: 310, VC: 310, MS: 9000 },
    8: { S: 8, R: 11500, G: 2900, PW: 1200, DP: 10700, PS: 320, VC: 330, MS: 4763 },
  };
  var MAX_PCT = 180;                 // une comète accélère de 6 % à chaque renvoi, jusqu'à 180 %
  var RENVOI_PCT = 106;
  var FORT_PCT = 165;                // renvoi puissant : 1,65 fois plus vite (jusqu'au prochain renvoi)
  var DOREE_PCT = 112;               // la comète dorée part un peu plus vite
  var FENETRE = 8;                   // le bouclier reste chargé 8 ticks (0,4 s) après l'appui…
  var RECHARGE = 50;                 // … puis se recharge 2,5 s
  var POTEAU = 260;                  // rayon des poteaux de chaque porte
  var PORTAIL = 760;                 // rayon d'un portail
  var CALME = 110;                   // une comète que personne n'a touchée depuis 5,5 s est relancée vers une porte

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1200;         // manche en ligne ou en partie libre : 60 s
  var MANCHES_EN_LIGNE = 3;
  var DOREE_PREMIERE = 200;          // première comète dorée 10 s après le début…
  var DOREE_PERIODE = 320;           // … puis une toutes les 16 s (une seule à la fois)

  // Drapeaux des règles.
  var F_FORT = 1;                    // renvoi puissant (bouton d'action)
  var F_DOREE = 2;                   // comètes dorées

  // Comète (tableau d'entiers) : indices.
  var C_ID = 0, C_X = 1, C_Y = 2, C_VX = 3, C_VY = 4, C_SP = 5, C_B = 6, C_L = 7, C_G = 8, C_P = 9, C_C = 10, C_F = 11, C_A = 12;

  // Obstacles : [x, y, rayon, sorte]. Sortes : 1 astéroïde, 2 planète, 3 pilier, 4 poteau, 5 lune (en orbite).
  var O_ASTEROIDE = 1, O_PLANETE = 2, O_PILIER = 3, O_POTEAU = 4, O_LUNE = 5;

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

  // Arènes (cartes du moteur) : chacune a ses obstacles, posés de la même façon devant chaque porte.
  var ARENES = ['ouverte', 'planete', 'asteroides', 'piliers', 'portails', 'satellites', 'couronne', 'tempete'];

  // Force d'un robot : vitesse du bouclier (% de celle d'un joueur), délai entre deux décisions (ticks),
  // erreur de visée (unités), horizon (une comète n'est suivie qu'à moins de « vue » ticks), renvoi puissant (0 jamais, 1 parfois, 2 dès qu'il peut), visée (0 ou 1),
  // prévoit les rebonds sur les murs (0 ou 1). Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 50, d: 14, err: 3400, vue: 26, fort: 0, vise: 0, mur: 0 },    // 1 tout petit robot
    { v: 62, d: 11, err: 2500, vue: 34, fort: 0, vise: 0, mur: 0 },    // 2 facile
    { v: 75, d: 8, err: 1700, vue: 44, fort: 1, vise: 0, mur: 1 },     // 3 moyen
    { v: 88, d: 6, err: 1150, vue: 58, fort: 1, vise: 1, mur: 1 },      // 4 fort
    { v: 100, d: 4, err: 700, vue: 75, fort: 2, vise: 1, mur: 1 },     // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : robots ; eq : équipes (absent : chacun pour soi) ; ar : arène ;
  // d : durée (s) ; fo : force des adversaires ; fa : force des alliés ; fl : règles ; co : comètes en jeu ;
  // a : buts à marquer (2e étoile) ; b : comètes encaissées au plus (3e étoile). Le joueur est le robot 0.
  var NIVEAUX = [
    { n: 2, ar: 0, d: 45, fo: 1, fl: 0, co: 2, a: 3, b: 4 },
    { n: 2, ar: 0, d: 50, fo: 1, fl: 0, co: 3, a: 4, b: 5 },
    { n: 4, ar: 0, d: 50, fo: 1, fl: 0, co: 3, a: 3, b: 4 },
    { n: 2, ar: 3, d: 50, fo: 1, fl: F_FORT, co: 3, a: 4, b: 5 },
    { n: 4, ar: 1, d: 55, fo: 1, fl: F_FORT, co: 4, a: 4, b: 4 },
    { n: 4, eq: [0, 1, 0, 1], ar: 0, d: 55, fo: 2, fa: 3, fl: F_FORT, co: 4, a: 3, b: 4 },
    { n: 2, ar: 0, d: 55, fo: 2, fl: F_FORT | F_DOREE, co: 3, a: 6, b: 6 },
    { n: 4, ar: 2, d: 55, fo: 1, fl: F_FORT | F_DOREE, co: 4, a: 4, b: 5 },
    { n: 4, ar: 4, d: 60, fo: 2, fl: F_FORT | F_DOREE, co: 4, a: 5, b: 5 },
    { n: 8, ar: 0, d: 70, fo: 1, fl: F_FORT | F_DOREE, co: 6, a: 4, b: 3 },
    { n: 4, eq: [0, 1, 0, 1], ar: 5, d: 60, fo: 2, fa: 3, fl: F_FORT | F_DOREE, co: 4, a: 3, b: 4 },
    { n: 4, ar: 6, d: 60, fo: 2, fl: F_FORT | F_DOREE, co: 4, a: 4, b: 5 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ar: 1, d: 70, fo: 2, fa: 3, fl: F_FORT | F_DOREE, co: 6, a: 3, b: 3 },
    { n: 2, ar: 5, d: 60, fo: 3, fl: F_FORT | F_DOREE, co: 3, a: 5, b: 6 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ar: 3, d: 70, fo: 2, fa: 3, fl: F_FORT | F_DOREE, co: 6, a: 3, b: 3 },
    { n: 4, ar: 7, d: 60, fo: 2, fl: F_FORT | F_DOREE, co: 4, a: 5, b: 5 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ar: 2, d: 70, fo: 3, fa: 3, fl: F_FORT | F_DOREE, co: 6, a: 3, b: 4 },
    { n: 2, ar: 4, d: 60, fo: 3, fl: F_FORT | F_DOREE, co: 3, a: 6, b: 6 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ar: 6, d: 75, fo: 3, fa: 4, fl: F_FORT | F_DOREE, co: 6, a: 3, b: 4 },
    { n: 8, ar: 7, d: 90, fo: 1, fl: F_FORT | F_DOREE, co: 7, a: 5, b: 4 },
  ];



  // Points d'une manche : chaque équipe marque autant de points que d'équipes qu'elle devance
  // (à égalité de buts, les deux équipes ont le meilleur rang).

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_RENVOI = 1;      // a : robot, b : comète, c : dorée
  var EV_FORT = 2;        // a : robot, b : comète (renvoi puissant)
  var EV_BUT = 3;         // a : robot de la porte, b : marqueur (−1 : personne), c : points (0 : rien)
  var EV_APPARU = 4;      // a : comète, b : dorée
  var EV_MANCHE = 5;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 6;  // a : numéro de manche
  var EV_OBSTACLE = 7;    // a : comète, b : sorte d'obstacle
  var EV_PORTAIL = 8;     // a : comète, b : portail de sortie
  var EV_ELAN = 9;        // a : robot (il charge son bouclier)
  var EV_MUR = 10;        // a : comète
