/* Hologrammes Brouillés — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré
   de l'état (TR.aleaDe), aucune fonction mathématique, aucun accès à la page. Voir
   docs/cadrage-jeux-de-fete.md, sections 11 et 17.

   Dans une salle noire flottent des hologrammes animés, brouillés en morceaux carrés : mélangés, et tournés
   d'un ou plusieurs quarts de tour. Chacun reconstitue l'image sur sa grille (une grille par équipe, jouée à
   plusieurs en équipe) : toucher un morceau le choisit, toucher un autre morceau les échange, « Tourner »
   tourne le morceau choisi d'un quart de tour. La première équipe qui reconstitue l'image gagne la manche ;
   au bout du temps, celle qui a le plus de morceaux bien placés. Tout le monde a la même image et le même
   mélange. Pas d'indice, pas de brouillage des autres (choix du propriétaire du 20 décembre 2026).

   Ordres (camp = joueur) :
     [1, a]     choisir la case a (−1 : plus rien) ; seulement pour l'affichage (le coéquipier la voit)
     [2, a, b]  échanger les morceaux des cases a et b de la grille de son équipe
     [3, a]     tourner d'un quart de tour (sens des aiguilles d'une montre) le morceau de la case a
     [9, t], [10] choix des équipes en ligne (bloc commun de 10-sim)

   État (outre les champs communs des jeux de fête : ph, tf, t0, tE, man, nm, n, nc, nt, ac, eq, ev, ne…) :
     G, N        côté de la grille (3 à 5) et nombre de cases (G × G)
     mc, mi      collection (carte) et hologramme de chaque manche ; ca, ho : ceux de la manche en cours
     g, r        grilles : g[t × 25 + i] morceau de la case i dans la grille de l'équipe t (le morceau i est
                 à sa place dans la case i), r[…] ses quarts de tour (0 : droit)
     ok, fi, tc  par équipe : morceaux bien placés, tick où l'image est reconstituée (0 : pas encore), durée
     cp, pq      par équipe : coups de la manche (échanges et quarts de tour), « presque fini » annoncé
     se          par camp : case choisie (−1 : aucune)
     nsw, nro, npl, nde, cpt : par camp, échanges, quarts de tour, morceaux mis en place, morceaux déplacés
                 alors qu'ils étaient justes, coups de toute la partie
     rk, rt      par camp : mémoire du robot (tick de sa prochaine action, case visée) */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // joueurs, au plus
  var CASES_MAX = 25;                // grille de 5 × 5 au plus
  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s) : l'image se montre entière
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1200;         // en ligne : manches de 60 s au plus (elles finissent dès qu'une image est faite)
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe devancée

  // Drapeaux des règles.
  var F_TOURNE = 1;                  // morceaux tournés (carrière : à partir du niveau 3 ; toujours en ligne)

  // Quarts de tour à faire pour redresser les morceaux : la même liste à chaque mélange (0, 1, 2, 3, 0, 1…),
  // distribuée au hasard : le nombre de coups nécessaires ne dépend que de la grille (étoile des coups).
  var BESOINS = [0, 1, 2, 3];

  // Modes (ordre du moteur : le premier sert par défaut ; un groupe de 2 est complet). Le duel est proposé
  // dans les menus, comme les autres (décision du propriétaire du 20 décembre 2026).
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
  // Grille de chaque mode en ligne : 4 × 4 seul, 5 × 5 à plusieurs sur la même grille.
  var GRILLES = { duel: 4, chacun8: 4, chacun4: 4, equipes: 5, duos: 5 };
  var GRILLE_SANS_MODE = 4;

  // Collections d'hologrammes (cartes du moteur : le serveur groupe les joueurs par carte). Deux hologrammes
  // par collection : l'hologramme h appartient à la collection h >> 1. Tous les joueurs d'une manche ont la
  // même image et le même mélange : chaque carte est donc équitable par construction.
  var CARTES = ['cosmos', 'abysses', 'volcans', 'jardin', 'glaces', 'ciel', 'foret', 'station'];
  var HOLOS = ['galaxie', 'planete', 'meduse', 'poissons', 'volcan', 'soleil', 'fleur', 'papillon',
    'aurore', 'cristal', 'oiseau', 'montgolfiere', 'arbre', 'cascade', 'station', 'fusee'];

  // Force d'un robot : rech (ticks pour trouver le prochain morceau sur une grille de 4 × 4, plus long sur une
  // grande grille), tape (ticks entre deux gestes : choisir puis échanger, ou tourner), err (chance sur 100 de
  // poser le morceau au mauvais endroit).
  // Niveaux du moteur (ctl 1 à 3 : Facile, Moyen, Fort) → forces 2, 3 et 4.
  var FORCES = [
    null,
    { rech: 64, tape: 16, err: 20 },   // 1 tout petit : 4 × 4 tourné en 100 s environ
    { rech: 48, tape: 12, err: 12 },   // 2 facile : 75 s
    { rech: 32, tape: 8, err: 6 },     // 3 moyen : 50 s
    { rech: 22, tape: 6, err: 3 },     // 4 fort : 35 s
    { rech: 15, tape: 4, err: 0 },     // 5 très fort : 24 s
  ];
  var FORCE_CTL = [0, 2, 3, 4];

  // Carrière : 20 niveaux d'une manche. n : joueurs (2, 4 ou 8) ; eq : équipes (absent : chacun pour soi) ;
  // ho : hologramme ; g : côté de la grille ; d : durée de la manche (s) ; fo : force des adversaires ; fos :
  // forces des adversaires une à une (dans l'ordre des camps 1, 2…, remplace fo) ; fa : force des alliés ;
  // fl : règles ; a : secondes au plus pour reconstituer l'image (2e étoile) ; b : coups au plus de l'équipe,
  // échanges et quarts de tour (3e étoile). Le joueur est le camp 0. Le minimum de coups est fixe pour une
  // grille donnée : N − 1 échanges, plus 12, 24 ou 36 quarts de tour en 3 × 3, 4 × 4 et 5 × 5.
  var NIVEAUX = [
    { n: 2, ho: 0, g: 3, d: 60, fo: 1, fl: 0, a: 30, b: 11 },
    { n: 2, ho: 3, g: 3, d: 60, fo: 1, fl: 0, a: 25, b: 10 },
    { n: 2, ho: 6, g: 3, d: 75, fo: 1, fl: F_TOURNE, a: 40, b: 23 },
    { n: 4, ho: 4, g: 3, d: 75, fo: 1, fl: F_TOURNE, a: 35, b: 23 },
    { n: 2, ho: 8, g: 4, d: 90, fo: 1, fl: 0, a: 50, b: 19 },
    { n: 4, eq: [0, 1, 0, 1], ho: 2, g: 4, d: 90, fo: 2, fa: 3, fl: F_TOURNE, a: 45, b: 46 },
    { n: 4, ho: 10, g: 4, d: 90, fo: 1, fl: F_TOURNE, a: 60, b: 45 },
    { n: 2, ho: 1, g: 4, d: 90, fo: 2, fl: F_TOURNE, a: 55, b: 44 },
    { n: 8, ho: 12, g: 4, d: 90, fo: 1, fl: F_TOURNE, a: 60, b: 45 },
    { n: 4, ho: 14, g: 4, d: 90, fo: 2, fl: F_TOURNE, a: 55, b: 44 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ho: 5, g: 5, d: 90, fo: 2, fa: 3, fl: F_TOURNE, a: 45, b: 72 },
    { n: 2, ho: 9, g: 4, d: 90, fo: 3, fl: F_TOURNE, a: 45, b: 43 },
    { n: 2, ho: 7, g: 5, d: 150, fo: 2, fl: F_TOURNE, a: 110, b: 68 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ho: 11, g: 5, d: 120, fo: 2, fa: 3, fl: F_TOURNE, a: 75, b: 70 },
    { n: 4, ho: 13, g: 4, d: 90, fo: 2, fos: [2, 2, 3], fl: F_TOURNE, a: 45, b: 43 },
    { n: 8, ho: 15, g: 4, d: 90, fo: 2, fos: [1, 1, 1, 1, 2, 2, 2], fl: F_TOURNE, a: 55, b: 44 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ho: 3, g: 5, d: 90, fo: 3, fa: 3, fl: F_TOURNE, a: 40, b: 72 },
    { n: 4, ho: 0, g: 5, d: 150, fo: 2, fl: F_TOURNE, a: 110, b: 68 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ho: 8, g: 5, d: 120, fo: 3, fa: 4, fl: F_TOURNE, a: 60, b: 70 },
    { n: 8, ho: 1, g: 5, d: 150, fo: 2, fos: [2, 2, 2, 2, 2, 3, 3], fl: F_TOURNE, a: 110, b: 70 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_ECHANGE = 1;     // a : camp, b et c : cases échangées
  var EV_TOURNE = 2;      // a : camp, b : case tournée
  var EV_PLACE = 3;       // a : camp, b : case dont le morceau vient d'être bien placé
  var EV_DEFAIT = 4;      // a : camp, b : case dont le morceau, juste, vient d'être dérangé
  var EV_FINI = 5;        // a : équipe qui a reconstitué l'image, b : camp du dernier coup
  var EV_PRESQUE = 6;     // a : équipe à qui il ne manque plus que quelques morceaux
  var EV_MANCHE = 7;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 8;  // a : numéro de manche
