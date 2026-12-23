  // =============================================================================================
  // Bastion (arène intérieure, version 3) : base militaire souterraine à deux camps. Au centre, le grand
  // hangar couvert, une navette de transport posée au milieu (soute, ailes, toit) et deux passerelles
  // le long des murs ; au nord (et au sud par symétrie) : la base d'une équipe, son hall, sa galerie à
  // 4,5 m et la salle du drapeau perchée sur un socle, qu'on rejoint par l'ascenseur, la galerie ou la
  // mezzanine de l'armurerie. Entre le hangar et chaque base, trois routes : la grande porte, le couloir
  // de service et le conduit en hauteur, chacune fermée côté base par une porte automatique. Sur les
  // flancs du hangar, deux baies de maintenance. Règles : chacun pour soi, équipes, zones, drapeau.
  // =============================================================================================
  DEFS.bastion = function () {
    var P = new Plan('bastion', 46, -30);
    // --- hangar (40 × 28, 12 m sous plafond) -----------------------------------------------------
    P.bloc(-20, -3, -14, 20, 0, 0, M_BETON, true);
    // mur nord : conduit (à 4,5 m), grande porte, couloir de service
    P.mur(-20.3, -14, 20.3, -14, 0, 12, 0.6, [[0.9, 4.3, 4.5, 8.0], [16.3, 24.3, 0, 6.0], [36.3, 39.7, 0, 3.6]], M_BETON, true);
    // mur est : ouverture de la baie de maintenance
    P.mur(20, -14.3, 20, 14.3, 0, 12, 0.6, [[9.3, 19.3, 0, 4.2]], M_BETON, true);
    P.dalle(-20.3, -14.3, 20.3, 0, 12.6, 0.6, M_SOMBRE, true);
    // passerelle le long du mur ouest (et est), son garde-corps, la rampe qui y monte depuis la grande porte
    P.dalle(-19.7, -13.7, -15.5, 13.7, 4.5, 0.4, M_GRILLE, true);
    P.bloc(-15.7, 4.5, -10.5, -15.5, 5.5, 7.5, M_ACIER, true);
    P.rampe(-15.5, -13.7, -6, -11.3, 0, 4.5, 0, 'x', M_GRILLE, true);
    P.tremplin(-11, 0, 10.5, -17.6, 4.5, 10.5, true, 1.5);
    // navette de transport : pont de la soute, flancs à hublots, toit, rampes de chargement, ailes, nacelles
    P.bloc(-6, 0, -2, 6, 0.5, 2, M_SOMBRE, false);
    P.mur(-7, -2.3, 7, -2.3, 0, 3.9, 0.6, [[2.5, 11.5, 1.4, 2.4]], M_COQUE, true);
    P.dalle(-7.2, -2.8, 7.2, 2.8, 4.3, 0.4, M_COQUE, false);
    P.rampe(6, -2, 9, 2, 0, 0.5, 0, 'x', M_JAUNE, true);
    P.dalle(-3.5, -7.8, 3.5, -2.6, 2.4, 0.3, M_COQUE, true);
    P.bloc(-2.4, 0, -9.2, 2.4, 1.1, -7.8, M_SOMBRE, true);
    P.tremplin(-4.8, 0, -4.5, -4.2, 4.3, -1, true, 1.5);
    // conteneurs (dessus à 2,5 m) et leurs caisses-marchepieds, barricades devant les grandes portes
    P.bloc(-15.5, 0, -7.2, -10, 2.5, -4.8, M_ROUILLE, true).bloc(10, 0, -7.2, 15.5, 2.5, -4.8, M_COQUE, true);
    P.bloc(-10, 0, -6.6, -8.8, 1.1, -5.4, M_JAUNE, true).bloc(8.8, 0, -6.6, 10, 1.1, -5.4, M_JAUNE, true);
    P.bloc(-3, 0, -10.6, 3, 1.1, -10, M_BETON, true);
    // baie de maintenance est (et ouest) : sol, murs, toit, générateur
    P.bloc(20, -3, -5.6, 27.3, 0, 5.6, M_BETON, true);
    P.mur(27, -5.6, 27, 5.6, 0, 5, 0.6, [], M_BETON, true);
    P.mur(20, -5.3, 27.3, -5.3, 0, 5, 0.6, [], M_BETON, true).mur(20, 5.3, 27.3, 5.3, 0, 5, 0.6, [], M_BETON, true);
    P.dalle(20, -5.6, 27.3, 5.6, 5.0, 0.4, M_SOMBRE, true);
    P.bloc(25.4, 0, -2.2, 26.7, 1.4, 2.2, M_ACIER, true);
    // --- trois routes entre le hangar et la base nord (et sud) -------------------------------------
    // grande porte : couloir de 8 m, 6 m sous plafond, deux barricades en chicane
    P.bloc(-4, -3, -24, 4, 0, -14, M_BETON, true);
    P.mur(-4, -24, -4, -14, 0, 6, 0.6, [], M_BETON, true).mur(4, -24, 4, -14, 0, 6, 0.6, [], M_BETON, true);
    P.dalle(-4.3, -24, 4.3, -14, 6.6, 0.6, M_SOMBRE, true);
    P.bloc(-3.7, 0, -19.3, -0.6, 1.1, -18.7, M_BETON, true).bloc(0.6, 0, -21.6, 3.7, 1.1, -21, M_BETON, true);
    // couloir de service, à l'est, bas de plafond
    P.bloc(15.4, -3, -24, 20, 0, -14, M_BETON, true);
    P.mur(15.7, -24, 15.7, -14, 0, 3.8, 0.6, [], M_BETON, true).mur(19.7, -24, 19.7, -14, 0, 3.8, 0.6, [], M_BETON, true);
    P.dalle(15.4, -24, 20, -14, 4.4, 0.6, M_SOMBRE, true);
    // conduit en hauteur, à l'ouest, de la passerelle du hangar à la galerie de la base
    P.bloc(-19.4, 0, -24, -16, 4.5, -14, M_BETON, true);
    P.mur(-19.7, -24, -19.7, -14, 4.5, 3.6, 0.6, [], M_BETON, true).mur(-15.7, -24, -15.7, -14, 4.5, 3.6, 0.6, [], M_BETON, true);
    P.dalle(-20, -24, -15.4, -14, 8.6, 0.5, M_SOMBRE, true);
    P.porte(0, 0, -24, 'x', 6, 4.8, true).porte(17.7, 0, -24, 'x', 3, 3.2, true).porte(-17.7, 4.5, -24, 'x', 3, 3.2, true);
    // --- base nord (40 × 18, 10 m sous plafond) ----------------------------------------------------
    P.bloc(-20, -3, -42, 20, 0, -24, M_BETON, true);
    P.mur(-20.3, -42, 20.3, -42, 0, 10, 0.6, [], M_BETON, true);
    P.mur(-20, -42.3, -20, -23.7, 0, 10, 0.6, [], M_BETON, true).mur(20, -42.3, 20, -23.7, 0, 10, 0.6, [], M_BETON, true);
    P.mur(-20.3, -24, 20.3, -24, 0, 10, 0.6, [[0.9, 4.3, 4.5, 8.0], [17.3, 23.3, 0, 5.0], [36.3, 39.7, 0, 3.6]], M_BETON, true);
    P.dalle(-20.3, -42.3, 20.3, -23.7, 10.6, 0.6, M_SOMBRE, true);
    // salle du drapeau sur son socle (4,5 m) : ouverture sur la galerie, trou de l'ascenseur à l'ouest,
    // porte de la mezzanine à l'est
    P.bloc(-8.3, 0, -41.7, 8.3, 4.5, -32, M_BETON, true);
    P.mur(-8.3, -32, 8.3, -32, 4.5, 5.5, 0.6, [[5.3, 11.3, 0, 3.8]], M_BETON, true);
    P.mur(-8, -42, -8, -32.3, 4.5, 5.5, 0.6, [[2.5, 5.5, 0, 3.2]], M_BETON, true);
    P.mur(8, -42, 8, -32.3, 4.5, 5.5, 0.6, [[2.5, 5.5, 0, 3.2]], M_BETON, true);
    P.bloc(-6.2, 4.5, -35.4, -4.4, 5.6, -34.2, M_ACIER, true).bloc(4.4, 4.5, -35.4, 6.2, 5.6, -34.2, M_ACIER, true);
    P.ascenseur(-9.35, 0, -38, 4.5, PI / 2, true);
    // galerie à 4,5 m devant la salle du drapeau, garde-corps, arrivée du conduit, rampe depuis le hall
    P.dalle(-19.7, -32, 19.7, -29.6, 4.5, 0.4, M_GRILLE, true);
    P.bloc(-15.5, 4.5, -29.8, 10, 5.5, -29.6, M_ACIER, true);
    P.dalle(-19.7, -29.6, -15.5, -24.3, 4.5, 0.4, M_GRILLE, true);
    P.rampe(6, -29.6, 15, -26.8, 0, 0, 4.5, 'x', M_GRILLE, true);
    // mezzanine de l'armurerie (à l'est) et armurerie dessous ; salle de l'ascenseur (à l'ouest)
    P.dalle(8.3, -41.7, 19.7, -32, 4.5, 0.4, M_GRILLE, true);
    P.bloc(18.5, 0, -41.4, 19.7, 2.4, -35, M_ACIER, true);
    P.bloc(-19.4, 0, -41.4, -17, 1.3, -39, M_ROUILLE, true);
    P.bloc(-7.5, 0, -29.2, -5.5, 1.2, -27.2, M_COQUE, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.drapeau(0, 4.5, -38);
    P.zone(0, 4.3, 0, 3.2, false).zone(23.5, 0, 0, 3.2, true);
    P.apparition(-10, 0, -26.5, PI).apparition(-14.5, 0, -35.5, PI * 0.75).apparition(-13, 0, -40, PI * 0.85)
      .apparition(12.5, 0, -39.5, PI * 1.25).apparition(16.5, 0, -33.5, PI * 1.1).apparition(-11, 4.5, -30.8, PI)
      .apparition(14, 4.5, -37, PI * 1.3).apparition(-5, 4.5, -40, PI * 0.9);
    P.objet('mega', 0, 0.5, 0, false).objet('armure', -17.6, 4.5, 12.4, true).objet('degats', -12.75, 2.5, -6, true)
      .objet('bouclier', 24, 0, -3.9, true).objet('sante', 0, 0, -16.2, true).objet('sante', 17.7, 0, -19, true)
      .objet('sante', -17.7, 4.5, -19, true);
    P.lampe(0, 11.2, 0, 0.85, 0.92, 1, 22, false).lampe(-12, 10.8, -8, 0.8, 0.88, 1, 16, true)
      .lampe(0, 8.6, -38, 1, 0.12, 0.08, 10, true).lampe(0, 5.6, -19, 0.8, 0.9, 1, 10, true)
      .lampe(17.7, 3.4, -19, 0.75, 0.85, 1, 8, true).lampe(-17.7, 7.6, -19, 1, 0.55, 0.2, 7, true)
      .lampe(0, 9.2, -27, 0.85, 0.92, 1, 14, true).lampe(-14, 8, -37, 0.75, 0.85, 1, 11, true)
      .lampe(14, 3.7, -37, 1, 0.85, 0.6, 9, true).lampe(23.5, 4.3, 0, 0.7, 0.9, 1, 9, true);
    P.horsNav(-20.6, -14.6, 20.6, 14.6, 11.5, false).horsNav(-20.6, -42.6, 20.6, -23.4, 9.5, true)
      .horsNav(-4.6, -24.4, 4.6, -13.6, 5.5, true).horsNav(15.1, -24.4, 20.3, -13.6, 3.5, true)
      .horsNav(-20.3, -24.4, -15.1, -13.6, 7.9, true).horsNav(20, -5.9, 27.6, 5.9, 4.4, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['hangar', -17.6, 6.4, 12.5, 2, 2, -4], ['navette', 10, 1.7, -9.5, 0, 2.5, 0], ['hall', 14, 6.3, -25.5, -2, 4.5, -36],
      ['drapeau', 6.5, 6.4, -33, -2, 4.6, -40], ['couloirs', 0, 1.7, -14.8, 0, 1.6, -24], ['baie', 15, 2.2, 3.5, 26, 0.8, -1.5],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 7, soleil: [0.25, 0.93, 0.2], couleurSoleil: [0.82, 0.88, 0.96] };
    return P;
  };
  NOMS_ARENES.push('bastion');
