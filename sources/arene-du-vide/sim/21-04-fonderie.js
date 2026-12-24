  // =============================================================================================
  // Fonderie (arène intérieure, version 3) : fonderie creusée dans un astéroïde métallique. Au centre, la
  // halle de coulée et sa grande fosse de lave : un quai en contrebas en fait le tour, un îlot de coulée se
  // dresse au milieu, relié au sol de la halle par deux passerelles basses (nord et sud) ; au-dessus, le pont
  // roulant traverse la halle d'est en ouest et rejoint les galeries hautes. Au nord (et au sud par
  // symétrie) : l'atelier des lingotières ; à l'ouest (et à l'est) : la salle des fours et sa rigole de coulée,
  // reliée à l'atelier par un couloir. Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.fonderie = function () {
    var P = new Plan('fonderie', 44, -30);
    // --- halle de coulée (52 × 52) : sol autour de la fosse -----------------------------------
    P.bloc(-26, -3, -26, 26, 0, -12, M_BETON, true);
    P.bloc(-26, -3, -12, -12, 0, 12, M_BETON, true);
    // fosse (24 × 24) : lit de lave à -2,5 (0,5 m sous le quai : on en sort en marchant), quai à -2
    P.bloc(-12, -4, -12, 12, -2.5, 12, M_SOMBRE, false);
    P.danger(-12, -2.5, -12, 12, -2.1, 12, 0, false);
    P.bloc(-12, -2.5, -12, -1.75, -2, -9.5, M_ACIER, true).bloc(1.75, -2.5, -12, 12, -2, -9.5, M_ACIER, true);
    P.bloc(-12, -2.5, -9.5, -9.5, -2, 9.5, M_ACIER, true);
    // îlot de coulée (12 × 12) et son rebord, piles et passerelles basses (garde-corps au-dessus de la lave)
    P.bloc(-6, -2.5, -6, 6, 0, 6, M_ACIER, false);
    P.bloc(-6.3, -2.5, -6.3, -1.75, 1, -6, M_ACIER, true).bloc(1.75, -2.5, -6.3, 6.3, 1, -6, M_ACIER, true);
    P.bloc(-6.3, -2.5, -6, -6, 1, 6, M_ACIER, true);
    P.bloc(-1.75, -2.5, -12, 1.75, 0, -9.5, M_ROUILLE, true);
    P.bloc(-1.75, -0.6, -9.5, 1.75, 0, -6, M_GRILLE, true);
    P.bloc(-2.05, -0.6, -9.5, -1.75, 1, -6, M_ACIER, true).bloc(1.75, -0.6, -9.5, 2.05, 1, -6, M_ACIER, true);
    // --- murs noirs de suie (portes vers l'atelier et la salle des fours), voûte de roche, hotte et évent --
    P.mur(-26.3, -26, 26.3, -26, 0, 16, 0.6, [[22.3, 30.3, 0, 4.2]], M_SOMBRE, true);
    P.mur(-26, -26.3, -26, 26.3, 0, 16, 0.6, [[14.3, 18.3, 0, 4], [34.3, 38.3, 0, 4]], M_SOMBRE, true);
    P.dalle(-26.3, -26.3, 26.3, -12.3, 16.6, 0.6, M_TERRE, true);
    P.dalle(-26.3, -12.3, -12.3, 12.3, 16.6, 0.6, M_TERRE, true);
    P.mur(-12.3, -12, 12.3, -12, 16, 5, 0.6, [], M_ROUILLE, true);
    P.mur(-12, -12.3, -12, 12.3, 16, 5, 0.6, [], M_ROUILLE, true);
    P.dalle(-12.3, -12.3, 12.3, -4, 21.6, 0.6, M_ROUILLE, true);
    P.dalle(-12.3, -4, -4, 4, 21.6, 0.6, M_ROUILLE, true);
    // --- galeries hautes (ouest et est, à 7 m), rampes le long des murs nord et sud, pont roulant ------
    P.dalle(-25.7, -25.7, -23, 25.7, 7, 0.5, M_GRILLE, true);
    P.bloc(-23, 7, -23, -22.7, 8, -2.05, M_ACIER, true).bloc(-23, 7, 2.05, -22.7, 8, 23, M_ACIER, true);
    P.pilier(-24.2, -17, 0, 6.5, 1, M_ROUILLE, true).pilier(-24.2, 17, 0, 6.5, 1, M_ROUILLE, true);
    P.rampe(-23, -25.7, -6, -23, 0, 7, 0, 'x', M_ACIER, true);
    P.rampe(6, -25.7, 23, -23, 0, 0, 7, 'x', M_ACIER, true);
    P.dalle(-23, -1.75, 23, 1.75, 7, 0.5, M_GRILLE, false);
    P.bloc(-23, 6.5, -2.05, -3.5, 8.2, -1.75, M_ACIER, true).bloc(-1, 6.5, -2.05, 23, 8.2, -1.75, M_ACIER, true);
    // --- cubilots (fours à cheminée) aux coins, lingotières et poches de coulée sur le sol de la halle --
    P.pilier(-18.5, -18.5, 0, 16, 3.6, M_BRIQUE, true).pilier(18.5, -18.5, 0, 16, 3.6, M_BRIQUE, true);
    P.bloc(-9, 0, -19.5, -4, 0.9, -18, M_ROUILLE, true).bloc(5, 0, -16.5, 10, 0.9, -15, M_ROUILLE, true);
    P.bloc(-19.5, 0, 2, -18, 0.9, 7, M_ROUILLE, true);
    P.bloc(-17.6, 0, -9.4, -15.2, 2.2, -7, M_ACIER, true);
    // --- atelier des lingotières (nord) ----------------------------------------------------------
    P.bloc(-16, -3, -38, 16, 0, -26, M_BETON, true);
    P.mur(-16.3, -38, 16.3, -38, 0, 6.5, 0.6, [], M_SOMBRE, true);
    P.mur(-16, -38.3, -16, -25.7, 0, 6.5, 0.6, [[2.3, 6.3, 0, 3.6]], M_SOMBRE, true);
    P.mur(16, -38.3, 16, -25.7, 0, 6.5, 0.6, [], M_SOMBRE, true);
    P.dalle(-16.3, -38.3, 16.3, -26.3, 7.1, 0.6, M_SOMBRE, true);
    P.bloc(-13.5, 0, -36.8, -4.5, 0.9, -35.4, M_ROUILLE, true);
    P.bloc(-11.5, 0, -31.2, -9.1, 2.2, -28.8, M_ACIER, true).bloc(6, 0, -33.6, 8.4, 2.2, -31.2, M_ACIER, true);
    P.bloc(9.5, 0, -29.2, 14.5, 0.9, -27.8, M_ROUILLE, true);
    // --- salle des fours (ouest) : massif des fours, rigole de coulée à leur pied ---------------------
    P.bloc(-36.8, -3, -16, -26, 0, 16, M_BETON, true);
    P.bloc(-38, -3, -15.7, -36.8, -0.5, 15.7, M_SOMBRE, true);
    P.danger(-38, -0.5, -15.7, -36.8, -0.1, 15.7, 0, true);
    P.bloc(-40.3, -3, -16.3, -38, 8.6, 16.3, M_BRIQUE, true);
    P.mur(-38, -16, -26.3, -16, 0, 8, 0.6, [[3, 7, 0, 3.6]], M_SOMBRE, true);
    P.mur(-38, 16, -26.3, 16, 0, 8, 0.6, [], M_SOMBRE, true);
    P.dalle(-40.3, -16.3, -26.3, 16.3, 8.6, 0.6, M_SOMBRE, true);
    P.bloc(-33.5, 0, -11, -31.5, 0.9, -3, M_ROUILLE, true).bloc(-30.5, 0, 4, -28.5, 0.9, 11, M_ROUILLE, true);
    P.bloc(-34.6, 0, 5, -32.4, 1.6, 7.2, M_ACIER, true);
    // --- couloir entre l'atelier et la salle des fours ---------------------------------------------
    P.bloc(-35, -3, -36, -16, 0, -32, M_BETON, true);
    P.bloc(-35, -3, -32, -31, 0, -16, M_BETON, true);
    P.mur(-35.6, -36.3, -16, -36.3, 0, 4.2, 0.6, [], M_SOMBRE, true);
    P.mur(-30.4, -31.7, -16, -31.7, 0, 4.2, 0.6, [], M_SOMBRE, true);
    P.mur(-35.3, -36.6, -35.3, -16, 0, 4.2, 0.6, [], M_SOMBRE, true);
    P.mur(-30.7, -32, -30.7, -16, 0, 4.2, 0.6, [], M_SOMBRE, true);
    P.dalle(-35.6, -36.6, -15.7, -31.4, 4.8, 0.6, M_SOMBRE, true);
    P.dalle(-35.6, -31.4, -30.4, -16.3, 4.8, 0.6, M_SOMBRE, true);
    P.bloc(-25, 0, -35.7, -23, 1.2, -34.5, M_ACIER, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(0, 0, -32, 3.5, true);
    P.apparition(-13.5, 0, -32.5, PI / 2).apparition(12, 0, -35.5, PI * 1.25).apparition(-29, 0, -13.5, PI * 0.6)
      .apparition(-33, 0, 13, PI * 0.25).apparition(-33, 0, -34, PI / 2).apparition(-24.4, 7, -19, PI)
      .apparition(-14, 0, -22, PI * 0.75).apparition(-2, 0, -22, PI);
    P.objet('mega', 0, 7, 0, false).objet('armure', -10.75, -2, -10.75, true).objet('sante', -20, 0, -4, true)
      .objet('sante', -33, 0, -24, true).objet('degats', -24.4, 7, 9, true).objet('bouclier', 12, 0, -31, true)
      .objet('vitesse', -29.5, 0, 0, true);
    P.lampe(-7.9, -1.4, 0, 1, 0.42, 0.1, 14, true).lampe(0, -1.5, -7.9, 1, 0.42, 0.1, 12, true)
      .lampe(-7.6, 7, -7.6, 1, 0.62, 0.24, 12, true).lampe(-25.2, 13.3, -12, 1, 0.66, 0.3, 16, true)
      .lampe(-12, 13.3, -25.2, 1, 0.66, 0.3, 16, true).lampe(0, 5.8, -32, 1, 0.7, 0.36, 13, true)
      .lampe(-36.4, 2.4, 0, 1, 0.45, 0.12, 12, true).lampe(-30, 7.6, -9, 1, 0.68, 0.34, 12, true)
      .lampe(-27, 3.7, -34, 1, 0.62, 0.3, 8, true).lampe(-33, 3.7, -24, 1, 0.62, 0.3, 8, true)
      .lampe(-24.4, 6, 8, 1, 0.66, 0.3, 12, true);
    P.horsNav(-26.6, -26.6, 26.6, 26.6, 15.5, false).horsNav(-16.6, -38.6, 16.6, -26.3, 6.8, true)
      .horsNav(-40.6, -16.6, -26.3, 16.6, 7.9, true).horsNav(-35.9, -36.9, -15.4, -31.1, 4.5, true)
      .horsNav(-35.9, -31.4, -30.1, -15.4, 4.5, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['halle', -24.4, 9, -8, 4, -1, 4], ['pont', -15, 8.9, 0, 8, 2.5, 0], ['fosse', -10.6, -0.2, -11, 3, -1.5, -1],
      ['atelier', -14, 2.2, -27.5, 6, 0.8, -36], ['fours', -27.5, 2.4, -14, -36, 1.2, 6], ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 9, soleil: [0.12, 0.97, 0.2], couleurSoleil: [0.72, 0.8, 1] };
    return P;
  };
  NOMS_ARENES.push('fonderie');
