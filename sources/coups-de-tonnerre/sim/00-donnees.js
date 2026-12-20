/* Coups de Tonnerre — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie (racine : TR.racineEntiere ;
   sinus et cosinus : table entière du moteur, 64 directions, valeurs × 1024), aucun accès à la page.
   Voir docs/cadrage-jeux-de-fete.md.

   Des esprits du tonnerre, petits personnages électriques, se tiennent sur un nuage d'orage, la nuit.
   Chacun tire droit devant lui des boules d'électricité qui repoussent les autres, sans leur faire aucun
   mal. Tenir le bouton charge la boule : plus grosse, elle repousse plus fort, mais on avance lentement
   pendant la charge. Le nuage se défait par anneaux pendant la manche (chaque anneau clignote avant de
   se dissiper) ; qui tombe du bord sort de la manche, et le dernier encore sur le nuage la gagne. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // esprits, au plus
  var CASE = 1000;                   // côté d'une case du nuage (1 000 = 1 mètre du dessin)
  var PR = 400;                      // rayon d'un esprit
  var VMAX = 140;                    // vitesse de marche (unités par tick) : 2,8 m/s
  var INERTIE = 4;                   // la vitesse rejoint celle voulue de 4/16 à chaque tick
  var LENT = 40;                     // pendant la charge, on avance à 40 % de sa vitesse
  var CHARGE_MAX = 24;               // la boule grossit 1,2 s au plus, puis part toute seule
  var RECHARGE = 12;                 // 0,6 s entre deux tirs
  var BR_MIN = 220, BR_MAX = 480;    // rayon de la boule : petite (tir rapide) à grosse (pleine charge)
  var BV = 420;                      // vitesse de la boule (unités par tick) : 8,4 m/s…
  var B_VIE = 20;                    // … pendant 1 s, puis elle s'éteint
  var IMP_MIN = 80, IMP_MAX = 320;   // poussée donnée par la boule (unités par tick ajoutées à la vitesse)
  var EMP_MIN = 4, EMP_MAX = 10;     // l'esprit touché est emporté (il ne dirige plus) de 0,2 à 0,5 s…
  var FROTTE = 14;                   // … et ralentit de 14/16 à chaque tick
  var VCAP = 640;                    // vitesse la plus grande d'un esprit emporté
  var CREDIT = 60;                   // une chute est créditée au dernier adversaire qui a touché dans les 3 s
  var OBR = 380;                     // rayon d'une pierre de foudre (obstacle)

  // Le nuage se défait par anneaux (de l'extérieur vers le centre). Chaque disparition clignote d'abord
  // CLIGNE ticks. Temps comptés depuis « Partez ! » ; D : durée de la manche.
  var CLIGNE = 40;                   // le bord clignote 2 s avant de se dissiper
  var PREMIER = 160;                 // premier anneau dissipé à 8 s…
  var DERNIER_ANNEAU = 360;          // … le dernier anneau (le 2) à D − 18 s…
  var MORCEAU = 60;                  // … puis le cœur part en 4 morceaux, toutes les 3 s, et le centre à D

  var PREPARATION = 60;              // compte à rebours avant chaque manche (3 s)
  var ENTRACTE = 130;                // résultat d'une manche (6,5 s)
  var FIN_PARTIE = 20;
  var DUREE_EN_LIGNE = 1040;         // en ligne : le centre se dissipe au bout de 52 s
  var MANCHES_EN_LIGNE = 3;
  var RANG_POINTS = 2;               // trophées d'une manche : 2 par équipe tombée avant la sienne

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

  // Nuages (cartes du moteur). Un nuage est une grille de cases de 1 m, de demi-taille H (5, 6 ou 7 cases
  // selon le nombre d'esprits), centrée sur la case (0, 0). Sa forme ne dépend que de (a, b) = (le plus grand,
  // le plus petit) de |x| et |y| et de l'anneau de la case : elle est la même vue de chacune des huit places.
  // Anneau d'une case : le plus petit r tel que x² + y² ≤ r² + r (0 : la case du centre).
  var CARTES = ['lune', 'trefle', 'perce', 'croix', 'piliers', 'dalle', 'archipel', 'etoile'];
  function demiTaille(n) { return n <= 2 ? 5 : n <= 4 ? 6 : 7; }
  function dansForme(ca, H, a, b, r) {
    switch (ca) {
      case 1: return r <= H && !(r >= H - 1 && a - b <= (H >= 6 ? 2 : 1));                              // trèfle : quatre lobes
      case 2: var p = (H - 1) >> 1; return r <= H && !(a >= p && a <= p + 1 && b >= p && b <= p + 1); // percé : 4 trous
      case 3: return r <= H && (b <= (H >= 7 ? 2 : 1) || r <= H - 2);                     // croix : 4 bras et un disque
      case 5: return a <= H - 1;                                                         // dalle carrée
      case 6: var m = (H + 2) >> 1; return r <= H && !(r === m && b > 1);            // archipel : douve et ponts de trois cases
      case 7: return r <= H - 2 || (r <= H && (b <= 1 || a - b <= 1));                    // étoile : 8 pointes
      default: return r <= H;                                                            // pleine lune, pierres de foudre
    }
  }
  // Pierres de foudre (carte 4) : quatre obstacles sur les diagonales. [a, b] de la case (dans les huit sens).
  function pierres(ca, H) { return ca === 4 ? [(H - 1) >> 1, (H - 1) >> 1] : null; }
  var DEPART = 720;                  // les esprits partent au plus à 72 % de la demi-taille (moins si le nuage l'exige)

  // Force d'un robot : vitesse (% de celle d'un joueur), délai entre deux décisions (ticks), erreur de
  // visée (unités), tolérance d'alignement (unités : il tire quand la cible est à moins de « tol » de la ligne),
  // charge voulue (q : ticks de charge, plus un tirage de 0 à qv), portée (il tire quand la cible est plus
  // près), esquive (0 jamais, 1 les grosses boules, 2 toutes), prudence (cases au moins entre lui et le vide),
  // prévoit (1 : il voit venir l'anneau qui va clignoter), avance (il vise où sera la cible dans « avance » ticks),
  // ose (chance sur 100, à chaque décision, d'aller chercher un adversaire plutôt que de rester à l'abri),
  // abri (poids de la profondeur : les forts tiennent le cœur du nuage), pousse (poids d'un adversaire près du vide).
  // Niveaux du moteur (ctl 1 à 3) → forces 2, 3 et 5.
  var FORCES = [
    null,
    { v: 70, d: 14, err: 900, tol: 900, q: 6, qv: 6, portee: 4500, esq: 0, prud: 1, prevoit: 0, avance: 0, ose: 30, abri: 60, pousse: 30 },    // 1 tout petit
    { v: 80, d: 11, err: 650, tol: 760, q: 6, qv: 10, portee: 5000, esq: 0, prud: 1, prevoit: 0, avance: 2, ose: 50, abri: 100, pousse: 50 },  // 2 facile
    { v: 88, d: 8, err: 420, tol: 640, q: 10, qv: 12, portee: 5600, esq: 1, prud: 2, prevoit: 1, avance: 4, ose: 70, abri: 200, pousse: 70 },  // 3 moyen
    { v: 95, d: 6, err: 260, tol: 560, q: 14, qv: 10, portee: 6000, esq: 1, prud: 2, prevoit: 1, avance: 5, ose: 85, abri: 260, pousse: 85 },  // 4 fort
    { v: 100, d: 5, err: 120, tol: 500, q: 16, qv: 8, portee: 6400, esq: 1, prud: 2, prevoit: 1, avance: 6, ose: 100, abri: 300, pousse: 100 }, // 5 très fort
  ];
  var FORCE_CTL = [0, 2, 3, 5];

  // Carrière : 20 niveaux d'une manche. n : esprits (2, 4 ou 8) ; eq : équipes (absent : chacun pour soi) ;
  // ca : nuage ; d : durée de la manche (s : le centre se dissipe alors) ; fo : force des adversaires ;
  // fos : forces des adversaires une à une, dans l'ordre des esprits 1, 2… (remplace fo) ; fa : force des
  // alliés ; a : adversaires poussés dans le vide (2e étoile) ; b : touché au plus b fois (3e étoile).
  // Le joueur est l'esprit 0.
  var NIVEAUX = [
    { n: 2, ca: 0, d: 40, fo: 1, a: 1, b: 3 },
    { n: 2, ca: 1, d: 42, fo: 1, a: 1, b: 3 },
    { n: 4, ca: 0, d: 45, fo: 1, a: 1, b: 18 },
    { n: 2, ca: 2, d: 45, fo: 1, a: 1, b: 4 },
    { n: 4, ca: 3, d: 48, fo: 1, a: 2, b: 20 },
    { n: 4, eq: [0, 1, 0, 1], ca: 5, d: 48, fo: 2, fa: 3, a: 1, b: 18 },
    { n: 2, ca: 4, d: 50, fo: 2, a: 1, b: 22 },
    { n: 4, ca: 6, d: 50, fo: 2, fos: [1, 2, 2], a: 2, b: 30 },
    { n: 8, ca: 0, d: 52, fo: 1, a: 2, b: 38 },
    { n: 4, ca: 7, d: 52, fo: 2, a: 2, b: 32 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 2, d: 52, fo: 2, fa: 3, a: 2, b: 9 },
    { n: 4, ca: 1, d: 54, fo: 2, fos: [1, 2, 2], a: 2, b: 34 },
    { n: 2, ca: 3, d: 54, fo: 3, a: 1, b: 18 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 4, d: 54, fo: 2, fa: 4, a: 1, b: 26 },
    { n: 4, ca: 5, d: 56, fo: 2, fos: [1, 2, 3], a: 2, b: 26 },
    { n: 8, ca: 6, d: 56, fo: 2, fos: [1, 1, 2, 2, 2, 2, 2], a: 2, b: 16 },
    { n: 8, eq: [0, 1, 0, 1, 0, 1, 0, 1], ca: 7, d: 56, fo: 3, fa: 3, a: 1, b: 12 },
    { n: 4, ca: 2, d: 58, fo: 3, a: 2, b: 18 },
    { n: 8, eq: [0, 1, 2, 3, 0, 1, 2, 3], ca: 3, d: 58, fo: 3, fos: [2, 2, 3, 3, 3, 3], fa: 4, a: 1, b: 20 },
    { n: 8, ca: 0, d: 60, fo: 3, fos: [1, 1, 1, 1, 1, 2, 2], a: 2, b: 42 },
  ];

  // Évènements (pour le dessin et les sons) : [numéro, tick, type, a, b, c].
  var EV_TIR = 1;         // a : qui tire, b : charge (0 à CHARGE_MAX)
  var EV_TOUCHE = 2;      // a : qui a tiré, b : esprit touché, c : charge
  var EV_CHUTE = 3;       // a : esprit qui tombe, b : adversaire crédité (−1 : personne)
  var EV_ANNONCE = 4;     // a : étape de la dissipation qui commence à clignoter
  var EV_DISSIPE = 5;     // a : étape dissipée
  var EV_MANCHE = 6;      // a : numéro de manche (début du jeu)
  var EV_FIN_MANCHE = 7;  // a : numéro de manche
  var EV_ARRET = 8;       // a, b : où une boule s'est brisée sur une pierre (unités), c : charge
  var EV_BOUSCULE = 9;    // a, b : deux esprits qui se heurtent
  var EV_CHARGE = 10;     // a : esprit qui commence à charger
