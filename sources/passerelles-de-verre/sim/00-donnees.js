/* Passerelles de Verre — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier, hasard tiré
   de l'état (TR.aleaDe), aucune fonction mathématique, aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   La nuit, une passerelle de dalles de verre relie deux tours, au-dessus d'une ville illuminée. Avant chaque
   manche, un chemin sûr s'allume quelques secondes à travers la grille, puis s'éteint : on traverse dalle par
   dalle, un appui pour un saut. Une dalle piège casse : on tombe dans un grand filet lumineux, on rebondit et
   on revient au départ (jamais à mi-chemin). La dalle cassée reste un trou jusqu'à la fin de la manche. Toutes
   les dix secondes, le chemin se rallume un instant (le rappel) ; la dalle sûre où quelqu'un pose le pied
   s'allume une seconde à sa couleur. Le premier arrivé de l'autre côté lance les dix dernières secondes ; à
   la fin, les places d'arrivée, puis l'avancée, donnent les trophées (en équipes, les places s'additionnent). */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // funambules, au plus
  var NG = 112;                      // cases de la grille, au plus (7 de large, 16 de long)
  var SAUT = 6;                      // un saut d'une dalle dure 0,3 s
  var ALLUME = 20;                   // une dalle sûre foulée s'allume 1 s
  var RAPPEL = 200;                  // le chemin se rallume toutes les 10 s de manche…
  var RAPPEL_DUREE = 16;             // … pendant 0,8 s
  var CHUTE = 36;                    // chute : 0,5 s de vol, rebond dans le filet, retour au départ (1,8 s)
  var FILET = 11;                    // le filet reçoit le funambule 0,55 s après la casse
  var VU = 100;                      // le chemin est montré 5 s avant chaque manche en ligne

  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var APRES_PREMIER = 200;           // la manche finit 10 s après le premier arrivé…
  var TOUS_ARRIVES = 30;             // … ou 1,5 s après le dernier…
  var DUREE_EN_LIGNE = 1200;         // … ou au bout de 60 s (en ligne)
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe moins bien placée

  // Directions d'un saut (ordre [2, direction]) : vers l'arrivée, à droite, vers le départ, à gauche.
  var HAUT = 1, DROITE = 2, BAS = 3, GAUCHE = 4;
  var DX = [0, 0, 1, 0, -1], DY = [0, 1, 0, -1, 0];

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

  // --- Passerelles ---------------------------------------------------------------------------------
  // Une passerelle : une grille de dalles (rangée 0 côté départ, la dernière côté arrivée ; « # » une dalle,
  // « . » le vide entre les poutres). Largeur impaire : le balcon de départ s'ouvre sur la dalle du milieu
  // de la rangée 0, la même pour tous. Chaque forme est symétrique (gauche-droite). Le chemin sûr est tiré au
  // hasard à chaque manche.
  function plein(w, n) { var l = [], r = ''; for (var i = 0; i < w; i++) r += '#'; for (i = 0; i < n; i++) l.push(r); return l; }
  var CARTES = ['belvedere', 'lanternes', 'sablier', 'losange', 'fenetres', 'jumelles', 'echelle', 'couronne'];
  var PASSERELLES = [
    // Belvédère : la plus simple, cinq dalles de front.
    { forme: plein(5, 11) },
    // Lanternes : sept de front, une grande place à traverser.
    { forme: plein(7, 11) },
    // Sablier : large aux deux bouts, resserrée au milieu.
    { forme: plein(7, 4).concat(['.#####.', '.#####.', '.#####.', '.#####.', '.#####.'], plein(7, 4)) },
    // Losange : étroite aux bouts, large au milieu.
    { forme: ['..###..', '.#####.'].concat(plein(7, 9), ['.#####.', '..###..']) },
    // Fenêtres : deux puits de lumière ouverts au milieu.
    { forme: plein(7, 3).concat(['###.###', '###.###'], plein(7, 3), ['###.###', '###.###'], plein(7, 3)) },
    // Jumelles : deux allées séparées par une longue verrière.
    { forme: plein(7, 3).concat(['###.###', '###.###', '###.###', '###.###', '###.###', '###.###', '###.###', '###.###'], plein(7, 3)) },
    // Échelle : longue et étroite.
    { forme: plein(5, 15) },
    // Couronne : piliers dans la grille, quatre pointes au bout.
    { forme: plein(7, 4).concat(['#.###.#'], plein(7, 2), ['###.###'], plein(7, 2), ['#.###.#'], plein(7, 1), ['#.#.#.#']) },
  ];
  // Longueur du chemin sûr en ligne (dalles), selon le nombre de funambules : plus on est nombreux, plus vite
  // le chemin se découvre (celui qui ouvre la voie l'allume pour les autres) ; réglée pour une manche de 40 à
  // 60 s entre robots moyens (outils/sim.mjs longueurs).
  var LONGUEURS = [null, null, [20, 22], [21, 24], [23, 26], [24, 27], [25, 28], [25, 29], [26, 29]];
  // Masque de chaque passerelle : W, L, cases (1 dalle, 0 vide), rangée par rangée (case = y × W + x).
  for (var ip = 0; ip < PASSERELLES.length; ip++) {
    var Pp = PASSERELLES[ip], f = Pp.forme;
    Pp.W = f[0].length; Pp.L = f.length; Pp.cx = (Pp.W - 1) >> 1; Pp.masque = [];
    for (var y = 0; y < Pp.L; y++) for (var x = 0; x < Pp.W; x++) Pp.masque.push(f[y].charAt(x) === '#' ? 1 : 0);
  }

  // Forces des robots. Mémoire : comme un joueur, un robot retient le début du chemin montré (mem + 0 à memv
  // dalles, proportionnellement à la durée montrée), puis, à chaque rappel, les rc + 0 à rv dalles qui suivent
  // la sienne ; vo : chance (%) de retenir une dalle allumée par un autre, trois dalles devant lui au plus ;
  // reac : temps de réaction (ticks) entre deux sauts sûrs ; doute : temps (ticks) avant de tenter une dalle
  // inconnue ; pat : attente du rappel au plus (ticks) ; err : faux pas (‰) sur une dalle connue.
  var FORCES = [
    null,
    { mem: 2, memv: 1, rc: 1, rv: 1, vo: 10, reac: 12, doute: 8, pat: 0, err: 100 },    // 1 tout petit
    { mem: 4, memv: 2, rc: 3, rv: 1, vo: 35, reac: 7, doute: 10, pat: 40, err: 35 },    // 2 facile
    { mem: 6, memv: 3, rc: 4, rv: 2, vo: 55, reac: 5, doute: 12, pat: 80, err: 12 },    // 3 moyen
    { mem: 8, memv: 3, rc: 6, rv: 2, vo: 70, reac: 4, doute: 14, pat: 120, err: 5 },    // 4 fort
    { mem: 10, memv: 4, rc: 8, rv: 3, vo: 85, reac: 3, doute: 16, pat: 160, err: 0 },   // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : funambules (2, 4 ou 8) ; eq : équipes (absent : chacun pour
  // soi) ; ca : passerelle ; lo : longueur du chemin (dalles ; absent : celle de la passerelle) ; vu : chemin
  // montré (ticks) ; rp : rappel (0 : sans rappel) ; d : durée maximale (s) ; fo : force des adversaires ; fos :
  // forces des adversaires un à un (funambules 1, 2…, remplace fo) ; fa : force des alliés ; a : temps visé
  // (s, 2e étoile) ; b : chutes permises (3e étoile). Le joueur est le funambule 0.
  var NIVEAUX = [
    { n: 2, ca: 0, lo: [10, 12], vu: 140, rp: 0, d: 60, fo: 1, a: 22, b: 1 },
    { n: 2, ca: 0, lo: [12, 14], vu: 130, rp: 0, d: 60, fo: 1, a: 33, b: 2 },
    { n: 3, ca: 1, lo: [13, 16], vu: 125, rp: 1, d: 60, fo: 1, a: 26, b: 1 },
    { n: 3, ca: 1, lo: [14, 16], vu: 125, rp: 1, d: 60, fo: 1, a: 26, b: 1 },
    { n: 3, ca: 2, lo: [15, 18], vu: 115, rp: 1, d: 60, fo: 1, a: 36, b: 2 },
    { n: 4, eq: [0, 1, 0, 1], ca: 3, lo: [17, 20], vu: 110, rp: 1, d: 60, fo: 2, fa: 3, a: 40, b: 2 },
    { n: 2, ca: 3, lo: [16, 19], vu: 110, rp: 1, d: 60, fo: 2, a: 44, b: 2 },
    { n: 8, ca: 1, lo: [18, 21], vu: 110, rp: 1, d: 60, fo: 1, a: 42, b: 2 },
    { n: 4, ca: 4, lo: [17, 20], vu: 105, rp: 1, d: 60, fo: 2, fos: [1, 2, 2], a: 44, b: 2 },
    { n: 4, ca: 2, lo: [17, 20], vu: 90, rp: 1, d: 60, fo: 2, fos: [1, 2, 2], a: 44, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 1, lo: [19, 22], vu: 100, rp: 1, d: 60, fo: 2, fos: [2, 2, 2, 3], fa: 3, a: 42, b: 2 },
    { n: 4, ca: 5, lo: [19, 22], vu: 115, rp: 1, d: 60, fo: 2, fos: [1, 2, 2], a: 45, b: 2 },
    { n: 2, ca: 6, lo: [17, 20], vu: 100, rp: 1, d: 60, fo: 2, a: 48, b: 2 },
    { n: 8, eq: [0, 0, 1, 1, 2, 2, 3, 3], ca: 7, lo: [20, 23], vu: 110, rp: 1, d: 60, fo: 2, fa: 4, a: 40, b: 1 },
    { n: 4, ca: 7, lo: [19, 22], vu: 120, rp: 1, d: 60, fo: 2, fos: [1, 2, 2], a: 46, b: 2 },
    { n: 8, ca: 4, lo: [19, 23], vu: 100, rp: 1, d: 60, fo: 2, fos: [1, 1, 1, 1, 1, 1, 2], a: 44, b: 2 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 5, lo: [20, 23], vu: 90, rp: 1, d: 60, fo: 3, fa: 3, a: 44, b: 2 },
    { n: 4, ca: 6, lo: [19, 22], vu: 95, rp: 1, d: 60, fo: 2, fos: [2, 2, 3], a: 48, b: 2 },
    { n: 8, eq: [0, 0, 1, 1, 2, 2, 3, 3], ca: 3, lo: [21, 24], vu: 85, rp: 1, d: 60, fo: 3, fos: [2, 3, 2, 3, 2, 3], fa: 4, a: 44, b: 2 },
    { n: 8, ca: 7, lo: [20, 24], vu: 110, rp: 1, d: 60, fo: 2, fos: [1, 1, 1, 2, 2, 2, 2], a: 46, b: 2 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_SAUT = 1;        // a : funambule, b : direction
  var EV_POSE = 2;        // a : funambule, b : dalle du chemin (rang), c : 1 s'il est le premier à la fouler
  var EV_CASSE = 3;       // a : funambule, b : case de la grille, c : 1 si la dalle casse (0 : déjà un trou)
  var EV_FILET = 4;       // a : funambule reçu par le filet
  var EV_RETOUR = 5;      // a : funambule revenu au départ
  var EV_REFUS = 6;       // a : funambule, b : direction, c : 1 le vide ou le bord, 2 un trou
  var EV_RAPPEL = 7;      // a : numéro du rappel (1, 2…)
  var EV_ARRIVEE = 8;     // a : funambule, b : sa place
  var EV_MANCHE = 9;      // a : numéro de manche (début de la traversée)
  var EV_FIN_MANCHE = 10; // a : numéro de manche
