  // =============================================================================================
  // Caserne (arène intérieure, version 3) : garnison spatiale bâtie autour d'une longue allée couverte
  // sur trois niveaux : le sol carrelé, les coursives à 4,5 m le long des murs et deux passerelles à 8 m
  // qui la traversent d'une salle de briefing à l'autre. À chaque bout, un grand emblème lumineux entre
  // deux rampes qui montent aux coursives. De chaque côté : dortoir (et dortoir de l'étage), armurerie
  // (et salle radio au-dessus), salle de briefing à gradins, réfectoire, salle d'entraînement. Derrière
  // les salles, un couloir de ronde et, derrière les emblèmes, un couloir qui relie les deux côtés :
  // on fait le tour sans traverser l'allée. Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.caserne = function () {
    var P = new Plan('caserne', 36, -30);
    // --- allée centrale (10 × 60, 12,5 m sous plafond) -------------------------------------------
    P.bloc(-5, -3, -30, 5, 0, 0, M_CARRELAGE, true);
    P.mur(-5.6, -30.3, 5.6, -30.3, 0, 12.5, 0.6, [], M_COQUE, true);
    P.dalle(-5.6, -30.6, 5.6, 0, 13.1, 0.6, M_SOMBRE, true);
    // mur ouest (et est) : portes du dortoir, du réfectoire, de l'entraînement ; grande baie du briefing ;
    // portes de l'étage sur la coursive ; hautes ouvertures des passerelles
    P.mur(-5.3, -30.3, -5.3, 30.3, 0, 12.5, 0.6, [[4.7, 7.9, 0, 3.4], [8.7, 11.9, 4.5, 7.7], [16.7, 19.9, 4.5, 7.7], [23.8, 26.8, 8, 12.5],
      [27.3, 33.3, 0, 4.2], [33.8, 36.8, 8, 12.5], [40.7, 43.9, 0, 3.4], [52.7, 55.9, 0, 3.4]], M_COQUE, true);
    // coursives à 4,5 m, garde-corps (ouverts aux bouts et au milieu), rampes de part et d'autre de l'emblème
    P.dalle(-5, -30, -3, 30, 4.5, 0.4, M_ROUILLE, true);
    P.bloc(-3.2, 4.5, -25.5, -3, 5.5, -2.5, M_ACIER, true).bloc(-3.2, 4.5, 2.5, -3, 5.5, 25.5, M_ACIER, true);
    P.rampe(-3, -29.7, -0.6, -20, 0, 4.5, 0, 'z', M_GRILLE, true).rampe(0.6, -29.7, 3, -20, 0, 4.5, 0, 'z', M_GRILLE, true);
    // passerelles à 8 m : elles traversent l'allée et entrent dans les deux salles de briefing
    P.dalle(-9, -6.5, 9, -3.5, 8, 0.4, M_ROUILLE, true);
    P.bloc(-4.4, 8, -3.7, 4.4, 9, -3.5, M_ACIER, true);
    P.tremplin(0, 0, -13, 0, 8, -5, true, 1.2);
    // sacs de sable
    P.bloc(-3, 0, -16.4, 0, 1, -15.6, M_TERRE, true).bloc(1, 0, -9.4, 4, 1, -8.6, M_TERRE, true);
    // --- salles de l'ouest (et de l'est) ---------------------------------------------------------
    P.bloc(-17.6, -3, -30.6, -5.6, 0, 30.6, M_CARRELAGE, true);
    // mur du fond (portes vers le couloir de ronde), murs des bouts, cloisons entre les salles
    P.mur(-17.3, -30.6, -17.3, 30.6, 0, 12.5, 0.6, [[6.6, 9.6, 0, 3.4], [17.6, 20.6, 0, 3.4], [40.6, 43.6, 0, 3.4], [51.6, 54.6, 0, 3.4]], M_COQUE, true);
    P.mur(-17.6, -30.3, -5, -30.3, 0, 9, 0.6, [[5.6, 8.6, 0, 3.4]], M_COQUE, true);
    P.mur(-17.6, 30.3, -5, 30.3, 0, 9, 0.6, [], M_COQUE, true);
    P.mur(-17.3, -16, -5.3, -16, 0, 9, 0.6, [[2.3, 5.3, 0, 3.4], [7.3, 10.3, 4.5, 7.7]], M_COQUE, true);
    P.mur(-17.3, -8, -5.3, -8, 0, 12.5, 0.6, [[0.7, 2.9, 4.5, 7.7], [8.4, 11.4, 0, 3.4]], M_COQUE, true);
    P.mur(-17.3, 8, -5.3, 8, 0, 12.5, 0.6, [[8.4, 11.4, 0, 3.4]], M_COQUE, true);
    P.mur(-17.3, 16, -5.3, 16, 0, 9, 0.6, [[2.3, 5.3, 0, 3.4]], M_COQUE, true);
    // étage du dortoir et de la salle radio ; toits (le briefing monte jusqu'au toit de l'allée)
    P.dalle(-17, -30, -5.6, -8, 4.5, 0.4, M_CARRELAGE, true);
    P.dalle(-17.6, -30.6, -5, -8, 9.6, 0.6, M_SOMBRE, true).dalle(-17.6, -8, -5, 8, 13.1, 0.6, M_SOMBRE, true).dalle(-17.6, 8, -5, 30.6, 9.6, 0.6, M_SOMBRE, true);
    // salle de briefing : gradins jusqu'à 4,5 m (porte de la salle radio en haut), tremplin vers la passerelle
    P.bloc(-17, 0, -7.7, -9, 0.9, 7.7, M_ROUILLE, true).bloc(-17, 0, -7.7, -10.3, 1.8, 7.7, M_ROUILLE, true)
      .bloc(-17, 0, -7.7, -11.6, 2.7, 7.7, M_ROUILLE, true).bloc(-17, 0, -7.7, -12.9, 3.6, 7.7, M_ROUILLE, true)
      .bloc(-17, 0, -7.7, -14.2, 4.5, 7.7, M_ROUILLE, true);
    P.tremplin(-15.6, 4.5, -5, -7.4, 8, -5, true, 1.2);
    // dortoirs (lits superposés), armurerie (établi), salle radio (pupitre), réfectoire (tables), entraînement (blocs)
    P.bloc(-16.7, 0, -29.6, -14.9, 1.8, -25.4, M_SOMBRE, true).bloc(-12.6, 0, -21.4, -10.8, 1.8, -18.2, M_SOMBRE, true);
    P.bloc(-16.7, 4.5, -29.6, -14.9, 6.3, -25.4, M_SOMBRE, true).bloc(-12.6, 4.5, -21.4, -10.8, 6.3, -18.2, M_SOMBRE, true);
    P.bloc(-12.5, 0, -13.2, -9.5, 1.3, -11.2, M_ACIER, true);
    P.bloc(-16.9, 4.5, -13.5, -15.7, 5.6, -10.5, M_ACIER, true);
    P.bloc(-15, 0, 10, -8.5, 0.9, 11.2, M_CUIVRE, true).bloc(-15, 0, 12.8, -8.5, 0.9, 14, M_CUIVRE, true);
    P.bloc(-16.9, 0, 26.6, -13.9, 1.1, 29.7, M_ROUILLE, true).bloc(-16.9, 0, 18.2, -14.1, 2.2, 20.6, M_ROUILLE, true)
      .bloc(-9.5, 0, 26.8, -8.3, 2.4, 28, M_ACIER, true);
    // --- couloir de ronde derrière les salles, couloir derrière l'emblème --------------------------
    P.bloc(-20.4, -3, -30.6, -17.6, 0, 30.6, M_CARRELAGE, true).bloc(-20.4, -3, -33.4, 20.4, 0, -30.6, M_CARRELAGE, true);
    P.dalle(-20.7, -30.6, -17, 30.6, 4.4, 0.6, M_SOMBRE, true).dalle(-20.7, -33.7, 20.7, -30.6, 4.4, 0.6, M_SOMBRE, true);
    P.mur(-20.7, -33.7, -20.7, 33.7, 0, 3.8, 0.6, [], M_COQUE, true).mur(-20.7, -33.7, 20.7, -33.7, 0, 3.8, 0.6, [], M_COQUE, true);
    P.porte(-5.3, 0, -24, 'z', 3.2, 3.2, true).porte(-5.3, 0, 12, 'z', 3.2, 3.2, true).porte(-5.3, 0, 24, 'z', 3.2, 3.2, true)
      .porte(-17.3, 0, -11.5, 'z', 3, 3.2, true).porte(-17.3, 0, 11.5, 'z', 3, 3.2, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(-11.5, 0, 23, 3.2, true);
    P.apparition(-13, 0, -27.5, PI / 2).apparition(-8, 4.5, -27, PI / 2).apparition(-12.5, 4.5, -11, PI / 2)
      .apparition(-13.5, 0, -9.3, PI / 2).apparition(-7.3, 0, 14.9, PI).apparition(-19, 0, 3, PI)
      .apparition(-15.6, 4.5, 6.5, PI / 2);
    P.objet('mega', 0, 0, 0, false).objet('degats', 0, 8, -5, true).objet('armure', -15, 0, -12.2, true)
      .objet('bouclier', -15.6, 4.5, 4, true).objet('sante', -9, 0, -27, true).objet('sante', -11.5, 0, 12, true);
    P.lampe(0, 11.5, -18, 1, 0.66, 0.32, 14, true).lampe(0, 11.5, -9, 1, 0.66, 0.32, 13, true)
      .lampe(0, 11.5, -27, 1, 0.58, 0.24, 12, true).lampe(-11, 3.6, -23, 1, 0.6, 0.3, 11, true)
      .lampe(-11, 8.4, -23, 1, 0.62, 0.32, 11, true).lampe(-11, 8.2, -12, 0.6, 0.9, 0.45, 7, true)
      .lampe(-14.6, 3.6, -14.2, 1, 0.7, 0.4, 10, true).lampe(-11, 11.5, 0, 1, 0.62, 0.3, 14, true)
      .lampe(-11, 8.4, 12, 1, 0.66, 0.34, 10, true).lampe(-11, 8.4, 23, 1, 0.6, 0.28, 11, true)
      .lampe(-19, 3.4, 0, 1, 0.55, 0.25, 8, true).lampe(-10, 3.4, -32, 1, 0.55, 0.25, 8, true);
    P.horsNav(-5.9, -30.9, 5.9, 30.9, 12, false).horsNav(-17.9, -30.9, -4.7, -8, 8.8, true)
      .horsNav(-17.9, -8, -4.7, 8, 12, true).horsNav(-17.9, 8, -4.7, 30.9, 8.8, true)
      .horsNav(-21, -30.9, -17, 30.9, 3.5, true).horsNav(-21, -34, 21, -30.6, 3.5, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['allee', 0, 9.7, 24, 0, 3, -20], ['embleme', 0, 1.7, -14, 0, 7, -30], ['briefing', -6.3, 1.8, 7.2, -15, 3.8, -3],
      ['dortoir', -6.5, 1.7, -17.2, -15, 1, -28], ['refectoire', -6.3, 1.7, 15, -16, 1, 9], ['entrainement', -6.5, 2, 17, -15, 1, 28],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 8, soleil: [-0.3, 0.9, 0.3], couleurSoleil: [1, 0.78, 0.55] };
    return P;
  };
  NOMS_ARENES.push('caserne');
