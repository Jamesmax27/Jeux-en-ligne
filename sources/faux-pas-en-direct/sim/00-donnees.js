/* Faux Pas en Direct — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré
   de l'état, aucune fonction mathématique non garantie, aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   Un jeu télévisé, la nuit, sur un plateau très éclairé. Un écran géant montre à tous une suite de flèches ;
   chaque candidat la retient, puis la refait pas à pas sur sa croix de cinq dalles (le centre et les quatre
   côtés) : un appui, un pas vers la dalle, puis retour au centre. Un pas faux ou trop tard ouvre la trappe
   sous la dalle : le candidat tombe et regarde la suite de la manche. La suite s'allonge d'une flèche à
   chaque tour (trois au premier) et passe de plus en plus vite. Une flèche piège, rouge et rayée, se fait
   dans le sens opposé. La dernière équipe en jeu gagne la manche ; au bout du temps, le tour atteint puis
   les pas justes départagent. Choix du propriétaire du 20 décembre 2026. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // candidats, au plus
  var LONGUEUR_DEPART = 3;           // flèches de la suite au premier tour (une de plus à chaque tour)
  var LONGUEUR_MAX = 40;             // garde-fou (jamais atteint : le temps de la manche s'écoule avant)
  var ANNONCE = 14;                  // « Regardez ! » avant la première flèche (0,7 s)
  var ECART = 6;                     // entre la dernière flèche et « À vous ! »
  var BRAVO = 18;                    // fin d'un tour réussi, avant le suivant (0,9 s)
  var DECISION = 34;                 // la dernière équipe en jeu est connue : la manche s'arrête 1,7 s plus tard

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 900;          // en ligne : 45 s, puis le tour en cours est le dernier
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée
  var PIEGES_EN_LIGNE = 25;          // en ligne : chance (sur 100) qu'une flèche soit un piège

  // Rythmes : P0 et Pmin, battement d'une flèche montrée (ticks) au premier tour et au plus vite (un tick de
  // moins à chaque tour) ; W0 et Wmin, temps laissé pour chaque pas (trois ticks de moins à chaque tour) ;
  // premier : temps de plus pour le premier pas. 0 doux (début de la carrière), 1 normal (en ligne), 2 rapide.
  var RYTHMES = [
    { P0: 16, Pmin: 10, W0: 52, Wmin: 26, premier: 18 },
    { P0: 14, Pmin: 9, W0: 44, Wmin: 20, premier: 16 },
    { P0: 12, Pmin: 8, W0: 38, Wmin: 18, premier: 14 },
  ];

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

  // Plateaux (cartes du moteur). Ils ne changent que le décor : chaque candidat a la même croix, à la même
  // distance de l'écran géant, quel que soit le plateau.
  var CARTES = ['plateau', 'etoile', 'damier', 'fontaines', 'toits', 'cabaret', 'facettes', 'lasers'];

  // Force d'un robot : sp, nombre de flèches qu'il retient sans peine ; e, erreur de base (pour mille, à
  // chaque pas) ; pe, erreur de plus par flèche au-delà de sp ; pg, erreur de plus sur une flèche piège (il
  // fait alors le sens montré) ; rv, erreur de plus par tick de battement sous 10 (suite montrée très vite) ;
  // d et r : un pas toutes les d à d + r ticks ; pr : temps de plus avant le premier pas ; tard : sur 100,
  // part des erreurs où il hésite trop longtemps au lieu de se tromper de dalle.
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { sp: 3, e: 50, pe: 280, pg: 380, rv: 18, d: 12, r: 8, pr: 10, tard: 35 },   // 1 tout petit
    { sp: 4, e: 22, pe: 180, pg: 220, rv: 12, d: 10, r: 7, pr: 8, tard: 30 },    // 2 facile
    { sp: 6, e: 10, pe: 140, pg: 110, rv: 8, d: 8, r: 6, pr: 6, tard: 25 },      // 3 moyen
    { sp: 7, e: 5, pe: 110, pg: 50, rv: 5, d: 7, r: 5, pr: 5, tard: 20 },        // 4 fort
    { sp: 8, e: 3, pe: 90, pg: 25, rv: 3, d: 6, r: 4, pr: 4, tard: 15 },         // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : candidats (2, 4 ou 8) ; eq : équipes (absent : chacun pour soi) ;
  // ca : plateau ; d : durée de la manche (s, puis le tour en cours est le dernier) ; fo : force des
  // adversaires ; fos : forces des adversaires une à une, dans l'ordre des candidats 1, 2… (remplace fo) ;
  // fa : force des alliés ; ry : rythme ; pg : chance (sur 100) qu'une flèche soit un piège ;
  // a : tours réussis (2e étoile) ; b : flèches pièges déjouées, ou, sans piège, suites finies le premier (3e étoile).
  // Le joueur est le candidat 0. Le dernier en jeu gagne ; s'il est le joueur, il peut continuer seul jusqu'à
  // son premier faux pas ou la fin du temps (pour les étoiles).
  var NIVEAUX = [
    { n: 2, ca: 0, d: 40, fo: 1, ry: 0, pg: 0, a: 4, b: 2 },
    { n: 2, ca: 1, d: 45, fo: 1, ry: 0, pg: 0, a: 4, b: 2 },
    { n: 2, ca: 2, d: 45, fo: 1, ry: 0, pg: 0, a: 4, b: 2 },
    { n: 4, ca: 3, d: 45, fo: 1, ry: 0, pg: 0, a: 4, b: 2 },
    { n: 2, ca: 4, d: 50, fo: 1, ry: 0, pg: 25, a: 4, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 5, d: 50, fo: 2, fa: 2, ry: 1, pg: 20, a: 5, b: 2 },
    { n: 8, ca: 6, d: 50, fo: 1, ry: 1, pg: 15, a: 5, b: 2 },
    { n: 2, ca: 7, d: 50, fo: 2, ry: 1, pg: 25, a: 5, b: 3 },
    { n: 4, ca: 0, d: 55, fo: 2, fos: [1, 2, 2], ry: 1, pg: 25, a: 5, b: 3 },
    { n: 8, ca: 1, d: 55, fo: 1, fos: [1, 1, 1, 1, 2, 2, 2], ry: 1, pg: 20, a: 5, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 2, d: 55, fo: 2, fos: [2, 2, 2, 3], fa: 2, ry: 1, pg: 25, a: 5, b: 3 },
    { n: 4, ca: 3, d: 55, fo: 2, ry: 2, pg: 25, a: 5, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 4, d: 55, fo: 2, fa: 2, ry: 1, pg: 25, a: 5, b: 3 },
    { n: 2, ca: 5, d: 55, fo: 3, ry: 1, pg: 25, a: 5, b: 3 },
    { n: 4, ca: 6, d: 55, fo: 2, ry: 1, pg: 30, a: 5, b: 3 },
    { n: 8, ca: 7, d: 60, fo: 2, fos: [1, 1, 2, 2, 2, 2, 3], ry: 1, pg: 30, a: 5, b: 3 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 0, d: 60, fo: 3, fa: 3, ry: 2, pg: 30, a: 5, b: 3 },
    { n: 2, ca: 1, d: 60, fo: 3, ry: 2, pg: 35, a: 5, b: 3 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 2, d: 60, fo: 3, fa: 4, ry: 2, pg: 30, a: 5, b: 3 },
    { n: 8, ca: 3, d: 60, fo: 2, fos: [2, 2, 2, 2, 2, 2, 3], ry: 2, pg: 35, a: 5, b: 3 },
  ];


  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_TOUR = 1;        // a : numéro du tour, b : longueur de la suite
  var EV_FLECHE = 2;      // a : rang de la flèche montrée, b : valeur (sens + 4 si piège)
  var EV_AVOUS = 3;       // à vous : on refait la suite
  var EV_PAS = 4;         // a : candidat, b : sens (0 haut, 1 droite, 2 bas, 3 gauche), c : 1 juste, 2 piège déjoué
  var EV_FINI = 5;        // a : candidat qui a refait toute la suite, b : 1 s'il est le premier
  var EV_TRAPPE = 6;      // a : candidat qui tombe, b : dalle (0 à 3, 4 : centre), c : 1 faux pas, 2 trop tard, 3 piège
  var EV_BRAVO = 7;       // a : tour réussi
  var EV_GAGNE = 8;       // a : équipe gagnante de la manche (−1 : personne)
  var EV_MANCHE = 9;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 10; // a : numéro de manche
  var EV_DERNIER = 11;    // le temps est écoulé : ce tour est le dernier
  var EV_SEUL = 12;       // carrière : le joueur est le dernier en jeu et continue seul
