
  // ==========================================================================
  // LES 20 MISSIONS DU JEU SEUL (tournée des arènes)
  //   ar   arène (index de ARENES)          ob  objectif (OB_*)
  //   n    nombre visé (anneaux, ballons, abattus) ; pour une manche : place à atteindre au moins (1 : premier)
  //   du   durée (s)                         rob niveaux des robots      eq  'libre' (chacun pour soi) ou 'contre'
  //   chef le premier robot est un chef (gros, roquettes, ne revient pas)          vies  vies du joueur (survie)
  //   dz   dangers spontanés (stalactites qui tremblent, éclairs, rafales, geysers) cx   caisses de bonus
  //   e2, e3  défis des 2e et 3e étoiles : ['tps', s] finir en s secondes au plus, ['chu', n] n chutes au plus,
  //           ['aba', n] n abattus au moins, ['roc', n] n chocs contre la roche au plus, ['pv', n] finir avec n PV
  // Une mission réussie donne 1 étoile, plus une par défi tenu.
  // ==========================================================================
  var MISSIONS = [
    { ar: 0, ob: OB_ANNEAUX, n: 8, du: 120, rob: [], dz: 0, cx: 0, e2: ['tps', 70], e3: ['roc', 0] },
    { ar: 0, ob: OB_BALLONS, n: 10, du: 100, rob: [], dz: 0, cx: 1, e2: ['tps', 55], e3: ['roc', 1] },
    { ar: 0, ob: OB_MANCHE, n: 1, du: 90, rob: [1], eq: 'libre', dz: 0, cx: 1, e2: ['chu', 2], e3: ['aba', 6] },
    { ar: 1, ob: OB_ABATTRE, n: 5, du: 120, rob: [1, 1], eq: 'libre', dz: 1, cx: 1, e2: ['tps', 75], e3: ['chu', 0] },
    { ar: 1, ob: OB_BALLONS, n: 15, du: 120, rob: [1, 1], eq: 'libre', dz: 1, cx: 1, e2: ['chu', 1], e3: ['tps', 85] },
    { ar: 0, ob: OB_MANCHE, n: 1, du: 90, rob: [1, 1, 1], eq: 'libre', dz: 1, cx: 1, e2: ['aba', 6], e3: ['chu', 1] },
    { ar: 1, ob: OB_CHEF, n: 1, du: 150, rob: [2, 1], eq: 'contre', chef: 1, dz: 1, cx: 1, e2: ['tps', 90], e3: ['chu', 0] },
    { ar: 2, ob: OB_ANNEAUX, n: 10, du: 120, rob: [], dz: 1, cx: 0, e2: ['tps', 75], e3: ['roc', 1] },
    { ar: 2, ob: OB_MANCHE, n: 1, du: 90, rob: [2, 2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['aba', 6], e3: ['chu', 2] },
    { ar: 3, ob: OB_SURVIE, n: 0, du: 60, rob: [2, 1, 1], eq: 'contre', vies: 5, dz: 1, cx: 1, e2: ['chu', 2], e3: ['aba', 4] },
    { ar: 2, ob: OB_ABATTRE, n: 8, du: 150, rob: [2, 2, 2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['tps', 100], e3: ['chu', 2] },
    { ar: 3, ob: OB_BALLONS, n: 20, du: 120, rob: [2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['chu', 1], e3: ['tps', 90] },
    { ar: 3, ob: OB_MANCHE, n: 2, du: 90, rob: [2, 2, 2, 1, 1], eq: 'libre', dz: 1, cx: 1, e2: ['aba', 8], e3: ['chu', 2] },
    { ar: 3, ob: OB_CHEF, n: 1, du: 150, rob: [2, 2, 2], eq: 'contre', chef: 1, dz: 1, cx: 1, e2: ['tps', 100], e3: ['chu', 1] },
    { ar: 4, ob: OB_ANNEAUX, n: 10, du: 150, rob: [2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['tps', 100], e3: ['chu', 0] },
    { ar: 4, ob: OB_MANCHE, n: 2, du: 90, rob: [2, 2, 2, 2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['aba', 8], e3: ['chu', 2] },
    { ar: 5, ob: OB_ABATTRE, n: 10, du: 150, rob: [3, 3, 2, 2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['tps', 110], e3: ['chu', 2] },
    { ar: 5, ob: OB_SURVIE, n: 0, du: 60, rob: [3, 1], eq: 'contre', vies: 6, dz: 1, cx: 1, e2: ['chu', 2], e3: ['aba', 6] },
    { ar: 4, ob: OB_MANCHE, n: 3, du: 90, rob: [3, 3, 3, 2, 2, 2, 2], eq: 'libre', dz: 1, cx: 1, e2: ['aba', 10], e3: ['chu', 3] },
    { ar: 5, ob: OB_CHEF, n: 1, du: 180, rob: [3, 3, 3, 3], eq: 'contre', chef: 1, dz: 1, cx: 1, e2: ['tps', 120], e3: ['chu', 1] },
  ];

  // Configuration d'une mission pour le moteur (partie seul sur l'appareil, local) : le joueur est le camp 0.
  function configMission(num) {
    var mi = MISSIONS[num - 1], ctl = [0];
    for (var i = 0; i < mi.rob.length; i++) ctl.push(mi.rob[i]);
    if (ctl.length < 2) ctl.push(0);
    return { mission: num, camps: ctl.length, ctl: ctl };
  }
