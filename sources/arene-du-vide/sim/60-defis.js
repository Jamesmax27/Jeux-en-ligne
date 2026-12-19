  // =============================================================================================
  // Les 20 défis du mode seul. Chacun : arène, règle, équipes de chaque camp, niveau des robots
  // (camp 0 = le joueur), durée (ticks), limite ; doux : ses adversaires de niveau 1 sont des
  // débutants (NIV_DEBUTANT, 50-robots.js). Étoiles : 1 pour la victoire,
  // puis deux objectifs [type, nombre] lus sur le pilote du joueur à la fin :
  //   morts (au plus n), elims (au moins n), tetes, boules, serie, captures, zones (au moins n),
  //   temps (gagné avant n secondes de jeu).
  // Arènes : 0 forge, 1 station, 2 temple, 3 glace, 4 épave, 5 géante.
  // =============================================================================================

  var M = 1200;   // une minute en ticks
  var DEFIS = [
    // 1. Premier contact : un robot débutant dans la forge (leçon : viser, tirer, sauter)
    { ar: 0, rg: RG_CPS, eq: [0, 1], niv: [0, 1], doux: 1, duree: 3 * M, limite: 3, e2: ['morts', 2], e3: ['tetes', 1] },
    // 2. La boule d'énergie : deux robots débutants, rebonds dans le puits
    { ar: 0, rg: RG_CPS, eq: [0, 1, 2], niv: [0, 1, 1], doux: 1, duree: 4 * M, limite: 5, e2: ['morts', 3], e3: ['boules', 1] },
    // 3. Gravité faible : le temple flottant, un robot débutant
    { ar: 2, rg: RG_CPS, eq: [0, 1], niv: [0, 1], doux: 1, duree: 4 * M, limite: 5, e2: ['morts', 3], e3: ['tetes', 2] },
    // 4. Portails : la station, trois robots débutants
    { ar: 1, rg: RG_CPS, eq: [0, 1, 2, 3], niv: [0, 1, 1, 1], doux: 1, duree: 5 * M, limite: 6, e2: ['morts', 4], e3: ['serie', 3] },
    // 5. En équipe : avec un allié contre deux robots débutants, sur la glace
    { ar: 3, rg: RG_ELIM, eq: [0, 0, 1, 1], niv: [0, 1, 1, 1], doux: 1, duree: 5 * M, limite: 10, e2: ['elims', 5], e3: ['morts', 3] },
    // 6. Zones à tenir : la géante gazeuse, à deux contre deux
    { ar: 5, rg: RG_ZONE, eq: [0, 0, 1, 1], niv: [0, 2, 1, 1], duree: 5 * M, limite: 150, e2: ['zones', 2], e3: ['morts', 3] },
    // 7. Le drapeau : l'épave, à deux contre deux
    { ar: 4, rg: RG_DRAP, eq: [0, 0, 1, 1], niv: [0, 2, 1, 1], duree: 6 * M, limite: 2, e2: ['captures', 1], e3: ['morts', 4] },
    // 8. Mêlée : chacun pour soi à quatre dans la forge
    { ar: 0, rg: RG_CPS, eq: [0, 1, 2, 3], niv: [0, 1, 1, 1], duree: 5 * M, limite: 8, e2: ['morts', 5], e3: ['boules', 3] },
    // 9. Duel sur la glace, à la tête
    { ar: 3, rg: RG_CPS, eq: [0, 1], niv: [0, 1], duree: 4 * M, limite: 7, e2: ['morts', 3], e3: ['tetes', 3] },
    // 10. Trois contre trois sur la station
    { ar: 1, rg: RG_ELIM, eq: [0, 0, 0, 1, 1, 1], niv: [0, 2, 1, 2, 1, 1], duree: 5 * M, limite: 20, e2: ['elims', 8], e3: ['serie', 4] },
    // 11. Zones du temple, trois contre trois
    { ar: 2, rg: RG_ZONE, eq: [0, 0, 0, 1, 1, 1], niv: [0, 2, 2, 2, 1, 2], duree: 6 * M, limite: 200, e2: ['zones', 3], e3: ['morts', 4] },
    // 12. Drapeau sur la géante, trois contre trois
    { ar: 5, rg: RG_DRAP, eq: [0, 0, 0, 1, 1, 1], niv: [0, 2, 2, 2, 2, 1], duree: 7 * M, limite: 3, e2: ['captures', 1], e3: ['elims', 6] },
    // 13. Chacun pour soi à six dans l'épave
    { ar: 4, rg: RG_CPS, eq: [0, 1, 2, 3, 4, 5], niv: [0, 2, 2, 1, 1, 1], duree: 5 * M, limite: 12, e2: ['morts', 6], e3: ['serie', 4] },
    // 14. Duel acharné dans la forge, contre un robot moyen
    { ar: 0, rg: RG_CPS, eq: [0, 1], niv: [0, 2], duree: 5 * M, limite: 7, e2: ['morts', 4], e3: ['boules', 2] },
    // 15. Quatre contre quatre sur la glace
    { ar: 3, rg: RG_ELIM, eq: [0, 0, 0, 0, 1, 1, 1, 1], niv: [0, 2, 2, 2, 2, 2, 2, 1], duree: 5 * M, limite: 30, e2: ['elims', 8], e3: ['morts', 5] },
    // 16. Drapeau dans la station, quatre contre quatre
    { ar: 1, rg: RG_DRAP, eq: [0, 0, 0, 0, 1, 1, 1, 1], niv: [0, 2, 3, 2, 2, 2, 2, 2], duree: 7 * M, limite: 3, e2: ['captures', 1], e3: ['elims', 8] },
    // 17. Zones de l'épave, quatre contre quatre
    { ar: 4, rg: RG_ZONE, eq: [0, 0, 0, 0, 1, 1, 1, 1], niv: [0, 2, 2, 3, 2, 3, 2, 2], duree: 7 * M, limite: 300, e2: ['zones', 3], e3: ['morts', 5] },
    // 18. Mêlée à huit sur la géante
    { ar: 5, rg: RG_CPS, eq: [0, 1, 2, 3, 4, 5, 6, 7], niv: [0, 2, 2, 2, 2, 2, 2, 2], duree: 5 * M, limite: 18, e2: ['serie', 5], e3: ['tetes', 4] },
    // 19. Duel du temple contre le meilleur robot
    { ar: 2, rg: RG_CPS, eq: [0, 1], niv: [0, 3], duree: 5 * M, limite: 7, e2: ['morts', 5], e3: ['temps', 240] },
    // 20. La grande finale : chacun pour soi à huit, un robot redoutable, dans la station
    { ar: 1, rg: RG_CPS, eq: [0, 1, 2, 3, 4, 5, 6, 7], niv: [0, 3, 2, 2, 2, 2, 2, 2], duree: 6 * M, limite: 20, e2: ['morts', 8], e3: ['serie', 5] }
  ];

  // Étoiles gagnées (0 à 3) à la fin d'un défi, pour le camp 0.
  function etoilesDefi(etat) {
    var r = fin(etat);
    if (!etat.df || !r) return 0;
    var D = DEFIS[etat.df - 1], p = etat.p[0];
    if (r.gagnant !== etat.eq[0]) return 0;
    var e = 1;
    if (objectifAtteint(etat, p, D.e2)) e++;
    if (objectifAtteint(etat, p, D.e3)) e++;
    return e;
  }
  function objectifAtteint(etat, p, o) {
    var n = o[1];
    switch (o[0]) {
      case 'morts': return p.d <= n;
      case 'elims': return p.k >= n;
      case 'tetes': return p.ht >= n;
      case 'boules': return p.bk >= n;
      case 'serie': return p.ms >= n;
      case 'captures': return p.cap >= n;
      case 'zones': return p.zp >= n;
      case 'temps': return etat.tj <= n * 20;
    }
    return false;
  }
  // Configuration d'un défi pour le moteur (partie seul sur l'appareil).
  function configDefi(n) {
    var D = DEFIS[n - 1];
    return { ligne: 1, defi: n, camps: D.niv.length, ctl: D.niv.slice() };
  }
