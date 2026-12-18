/* Tempête de cocos — simulation (bloc jel-sim), partie 1 : données.
   Contrat jel-sim du moteur temps réel (docs/cadrage-temps-reel.md) : état entièrement entier,
   hasard tiré de l'état, aucune fonction mathématique non garantie, aucun accès à la page.
   Tout ce que lit la simulation est ici ou dans l'état. Voir docs/cadrage-tempete-de-cocos.md. */
(function () {
  'use strict';
  var TR = window.JEL_TR;

  var TICK = 50;                     // durée d'un tick (ms)
  var CAMPS = 8;                     // marins, au plus

  // Modes (ordre du moteur : le premier sert par défaut ; la partie rapide demande « equipes »).
  // Famille de règles : 0 équipes face à face, 1 chacun pour soi, 2 duos, 3 contre la Grande Pieuvre.
  // « duel » et « deux » : parties courtes entre amis (partie privée), et modes à 2 et à 4 places du
  // robot de contrôle du Worker.
  var MODES = ['duel', 'equipes', 'deux', 'chacun', 'duos', 'geant'];
  var FAMILLE = { duel: 0, equipes: 0, deux: 0, chacun: 1, duos: 2, geant: 3 };
  var EQUIPES = {
    duel: [0, 1],                         // 1 contre 1
    equipes: [0, 1, 0, 1, 0, 1, 0, 1],    // 4 contre 4 : deux navires
    deux: [0, 1, 0, 1],                   // 2 contre 2
    chacun: [0, 1, 2, 3, 4, 5, 6, 7],     // chacun sa barque
    duos: [0, 1, 2, 3, 0, 1, 2, 3],       // 4 chaloupes de 2
    geant: [0, 0, 0, 0, 0, 0, 0, 0],      // un galion contre la Grande Pieuvre
  };
  // Décors (« cartes » du moteur : la Rencontre réunit les joueurs du même décor, « au hasard » compris).
  // Ils ne changent que l'image et le son : lagon de jour, récif au coucher du soleil, baie de brume la nuit.
  var CARTES = ['lagon', 'recif', 'brume'];
  // Équipe de chaque marin selon la famille (les camps absents d'un mode court restent hors jeu).
  var EQUIPE_FAMILLE = [[0, 1, 0, 1, 0, 1, 0, 1], [0, 1, 2, 3, 4, 5, 6, 7], [0, 1, 2, 3, 0, 1, 2, 3], [0, 0, 0, 0, 0, 0, 0, 0]];

  // Qualité d'un coup : 1 Parfait, 2 Bien, 3 Juste (fenêtres en ms autour de l'arrivée).
  var FENETRE = [0, 65, 130, 200];
  var POINTS = [0, 10, 6, 3];
  var DEGATS = [0, 3, 2, 1];         // dégâts infligés à la Grande Pieuvre
  var OUVERT = 2000;                 // un objet reste ouvert 2 s après son arrivée (geste relayé en retard)
  var PASSE = 2000;                  // un geste au plus 2 s dans le passé de l'état…
  var FUTUR = 500;                   // … et 0,5 s dans son futur (horloge d'affichage en avance)
  var ECART_GESTE = 150;             // entre deux gestes du même marin
  var BLOCAGE = 250;                 // rame bloquée après une frappe dans le vide
  var ECART_OBJETS = 300;            // deux objets d'un marin, au moins (renvois, boulets)
  var ECART_REMPLACE = 450;          // un renvoi remplace les objets de la tempête encore cachés autour de lui
  var HORIZON = 2600;                // les objets sont prévus jusqu'à 2,6 s d'avance
  var FIEVRE_SERIE = 5, FIEVRE_MS = 8000;
  var CANON_FENETRE = 3000, CANON_PRIME = 3, CANON_PAR_MARIN = 40;
  var PREPARATION = 3000, ENTRACTE = 6000, FIN_MANCHE = 2200;
  var MANQUE_ENVOYEUR = 5;           // points de l'envoyeur quand son renvoi est manqué
  var BOULET_DEGATS = 12;            // un boulet du canon sur la Grande Pieuvre
  var VAGUE_MS = 12000;              // attaque « vague » de la Pieuvre

  // Objets : 0 noix de coco, 1 ananas (en haut), 2 poisson volant, 3 bouteille (en bas), 4 boulet.
  var VOL = [1300, 1550, 1200, 1400, 1700];   // durée du vol (ms) à vitesse 100
  var VOL_RENVOI = 1500;
  // Manches : 0 grain léger, 1 coup de vent, 2 grande tempête.
  var BATTEMENT_MANCHE = [100, 92, 80];       // % du battement du niveau
  var VITESSE_MANCHE = [100, 95, 85];         // % de la durée de vol
  var ECARTS = [2, 2, 2, 2, 3, 3, 4];         // écart entre deux objets, en demi-battements

  // Robots : [écart type du geste (ms), oublis (%), délai pour ouvrir le canon, délai pour s'y joindre].
  // Avec des centaines d'objets par partie, le plus adroit gagne presque toujours : d'où des forces
  // rapprochées (la carrière monte d'un cran à la fois). Un enfant de 6 ans joue à peu près comme la
  // force 5, un joueur habile comme la force 8 ou 9.
  var FORCES = [null,
    [210, 26, 3800, 2800],
    [180, 21, 3200, 2400],
    [150, 16, 2600, 2000],     // facile (robots « faciles » de la partie libre et en ligne)
    [130, 13, 2200, 1700],
    [110, 10, 1800, 1500],
    [95, 8, 1500, 1200],
    [85, 7, 1200, 1000],       // moyen
    [72, 5, 900, 800],
    [60, 4, 650, 600],
    [45, 2, 400, 400]];        // difficile
  var FORCE_CTL = [0, 3, 7, 10];

  // Personnalisation (vestiaire) : nombres de choix.
  var ESPECES = 8, CHAPEAUX = 6, RAMES = 5;

  // Drapeaux d'un niveau.
  var F_RENVOI = 1, F_FIEVRE = 2, F_CANON = 4, F_VAGUE = 8, F_NUIT = 16;
  var F_TOUT = F_RENVOI | F_FIEVRE | F_CANON;

  // Partie en ligne et partie libre : trois manches d'une minute, toutes les règles.
  var EN_LIGNE = { ma: [0, 1, 2], d: 60, b: 660, v: 100, zo: 3, ty: 15, fl: F_TOUT, pv: 100 };

  // Carrière (20 niveaux). m : mode ; n : marins présents (camps) ; ma : manches ; d : durée d'une
  // manche (s) ; b : battement (ms) ; v : durée de vol (%) ; zo : hauteurs (1 haut, 2 bas, 3 les deux) ;
  // ty : objets permis (bits : 1 coco, 2 ananas, 4 poisson, 8 bouteille) ; fl : règles ; fo : force des
  // adversaires ; fa : force des coéquipiers ; pv : forces de la Pieuvre (%) ; e : étoiles (précision).
  var N8 = [0, 1, 2, 3, 4, 5, 6, 7];
  var NIVEAUX = [
    { m: 'equipes', n: [0, 1], ma: [0], d: 30, b: 950, v: 125, zo: 1, ty: 1, fl: 0, fo: 1, e: [48, 66] },
    { m: 'equipes', n: [0, 1], ma: [0], d: 30, b: 950, v: 125, zo: 2, ty: 4, fl: 0, fo: 1, e: [48, 66] },
    { m: 'equipes', n: [0, 1], ma: [0], d: 35, b: 880, v: 118, zo: 3, ty: 5, fl: 0, fo: 2, e: [49, 67] },
    { m: 'chacun', n: [0, 1, 2], ma: [0], d: 40, b: 830, v: 112, zo: 3, ty: 7, fl: 0, fo: 2, e: [50, 67] },
    { m: 'equipes', n: [0, 1, 2, 3], ma: [0, 0], d: 30, b: 820, v: 112, zo: 3, ty: 15, fl: F_RENVOI, fo: 3, fa: 3, e: [51, 68] },
    { m: 'equipes', n: [0, 1], ma: [0, 0], d: 35, b: 790, v: 108, zo: 3, ty: 15, fl: F_RENVOI | F_FIEVRE, fo: 3, e: [51, 69] },
    { m: 'chacun', n: [0, 1, 2, 3], ma: [0, 1], d: 35, b: 780, v: 106, zo: 3, ty: 15, fl: F_RENVOI | F_FIEVRE, fo: 3, e: [52, 69] },
    { m: 'equipes', n: [0, 1, 2, 3], ma: [0, 1], d: 35, b: 760, v: 105, zo: 3, ty: 15, fl: F_TOUT, fo: 4, fa: 4, e: [53, 70] },
    { m: 'duos', n: [0, 1, 2, 4, 5, 6], ma: [0, 1], d: 40, b: 740, v: 103, zo: 3, ty: 15, fl: F_TOUT, fo: 4, fa: 4, e: [54, 71] },
    { m: 'geant', n: [0, 1, 2, 3], ma: [0, 1], d: 35, b: 780, v: 106, zo: 3, ty: 15, fl: F_TOUT, fa: 5, pv: 90, e: [54, 71] },
    { m: 'equipes', n: N8, ma: [0, 1], d: 40, b: 720, v: 102, zo: 3, ty: 15, fl: F_TOUT, fo: 5, fa: 5, e: [55, 72] },
    { m: 'equipes', n: [0, 1, 2, 3], ma: [0, 1, 2], d: 35, b: 720, v: 102, zo: 3, ty: 15, fl: F_TOUT, fo: 5, fa: 5, e: [56, 73] },
    { m: 'chacun', n: N8, ma: [0, 1, 2], d: 35, b: 720, v: 102, zo: 3, ty: 15, fl: F_TOUT, fo: 3, e: [57, 73] },
    { m: 'equipes', n: [0, 1, 2, 3, 4, 5], ma: [0, 1, 2], d: 40, b: 700, v: 100, zo: 3, ty: 15, fl: F_TOUT | F_NUIT, fo: 6, fa: 6, e: [57, 74] },
    { m: 'duos', n: N8, ma: [1, 2], d: 40, b: 680, v: 98, zo: 3, ty: 15, fl: F_TOUT, fo: 5, fa: 6, e: [58, 75] },
    { m: 'geant', n: [0, 1, 2, 3, 4, 5], ma: [0, 1, 2], d: 40, b: 700, v: 100, zo: 3, ty: 15, fl: F_TOUT | F_VAGUE, fa: 6, pv: 112, e: [59, 75] },
    { m: 'equipes', n: N8, ma: [0, 1, 2], d: 45, b: 660, v: 96, zo: 3, ty: 15, fl: F_TOUT, fo: 7, fa: 7, e: [60, 76] },
    { m: 'chacun', n: N8, ma: [0, 1, 2], d: 40, b: 630, v: 93, zo: 3, ty: 15, fl: F_TOUT, fo: 5, e: [60, 77] },
    { m: 'duos', n: N8, ma: [0, 1, 2], d: 45, b: 640, v: 94, zo: 3, ty: 15, fl: F_TOUT | F_NUIT, fo: 6, fa: 7, e: [61, 77] },
    { m: 'geant', n: N8, ma: [0, 1, 2], d: 50, b: 660, v: 96, zo: 3, ty: 15, fl: F_TOUT | F_VAGUE, fa: 7, pv: 125, e: [62, 78] },
  ];

  // Indices d'un objet (tableau d'entiers).
  var O_ID = 0, O_C = 1, O_Z = 2, O_TY = 3, O_TD = 4, O_TA = 5, O_SRC = 6, O_ECH = 7, O_ER = 8, O_OU = 9, O_VT = 10;
  // Évènements : [n, heure, type, …].
  var EV_COUP = 1, EV_RATE = 2, EV_VIDE = 3, EV_FIEVRE = 4, EV_CANON_OUVERT = 5, EV_CANON_TIR = 6,
    EV_MANCHE = 7, EV_VAGUE = 8, EV_FIN = 9;
