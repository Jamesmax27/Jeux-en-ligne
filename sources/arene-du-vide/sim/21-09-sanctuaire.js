  // =============================================================================================
  // Sanctuaire des braises (arène intérieure) : un temple de basalte noir creusé sous une lune volcanique.
  // Au centre, une pyramide à trois terrasses (0, 3 et 6 m) et son sanctuaire au sommet, sous un oculus où
  // flotte une idole de pierre ; au nord et au sud, un grand escalier franchit les douves de lave qui
  // bordent la pyramide. Tout autour, les cours en contrebas (−3 m), puis une galerie à colonnes (0 m)
  // surmontée de tribunes (5 m). On monte au sommet en spirale : grand escalier, escalier ouest (ou est)
  // le long de la deuxième terrasse, escalier nord (ou sud) le long du sanctuaire ; ou d'un bond, par le
  // tremplin des tribunes. Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.sanctuaire = function () {
    var P = new Plan('sanctuaire', 36, -30);
    // Volée de marches : n marches de 0,9 m le long de l'axe (pas > 0 ou < 0, depuis a0), chacune 0,5 m plus
    // haute que la précédente (la première à hBas + 0,5), sur la largeur [c0, c1] de l'autre axe, depuis y0.
    function marches(axe, a0, pas, n, y0, hBas, c0, c1, m) {
      for (var k = 1; k <= n; k++) {
        var a = a0 + pas * (k - 1), b = a0 + pas * k, haut = hBas + 0.5 * k;
        if (axe === 'x') P.bloc(Math.min(a, b), y0, c0, Math.max(a, b), haut, c1, m, true);
        else P.bloc(c0, y0, Math.min(a, b), c1, haut, Math.max(a, b), m, true);
      }
    }
    // --- sols : cours en contrebas, douves, galerie ------------------------------------------
    P.bloc(-24, -4.5, -24, 24, -3.5, 24, M_ROCHE, false);                       // fond des cours et des douves
    P.bloc(-24, -3.5, -24, 24, -3, -16, M_ROCHE, true);                         // cour nord
    P.bloc(-24, -3.5, -16, -13.5, -3, 16, M_ROCHE, true);                       // cour ouest
    P.bloc(-31, -4, -31, 31, 0, -24, M_ROCHE, true);                            // galerie nord
    P.bloc(-31, -4, -24, -24, 0, 24, M_ROCHE, true);                            // galerie ouest
    // douves de lave au pied de la pyramide (nord et sud), de part et d'autre du grand escalier
    P.danger(-13.5, -3.5, -15.6, -3.5, -3.1, -13.5, 0, true).danger(3.5, -3.5, -15.6, 13.5, -3.1, -13.5, 0, true);
    // margelles des douves (côté cours), garde-corps de la première terrasse et du grand escalier
    P.bloc(-13.5, -3.5, -16, -3.5, -2.1, -15.6, M_OBSIDIENNE, true).bloc(3.5, -3.5, -16, 13.5, -2.1, -15.6, M_OBSIDIENNE, true);
    P.bloc(-13.9, -3, -16, -13.5, -2.1, -13.5, M_OBSIDIENNE, true).bloc(13.5, -3, -16, 13.9, -2.1, -13.5, M_OBSIDIENNE, true);
    P.bloc(-13.5, 0, -13.5, -3.9, 0.9, -13.1, M_OBSIDIENNE, true).bloc(3.9, 0, -13.5, 13.5, 0.9, -13.1, M_OBSIDIENNE, true);
    P.bloc(-3.9, -3.5, -15.6, -3.5, -0.6, -14.4, M_OBSIDIENNE, true).bloc(-3.9, -3.5, -14.4, -3.5, 0.4, -13.5, M_OBSIDIENNE, true);
    P.bloc(3.5, -3.5, -15.6, 3.9, -0.6, -14.4, M_OBSIDIENNE, true).bloc(3.5, -3.5, -14.4, 3.9, 0.4, -13.5, M_OBSIDIENNE, true);
    // --- pyramide : trois terrasses et leurs escaliers ----------------------------------------
    P.bloc(-13.5, -3.5, -13.5, 13.5, 0, 13.5, M_ROCHE, false);                  // première terrasse (0 m)
    P.bloc(-9, 0, -9, 9, 3, 9, M_ROCHE, false);                                 // deuxième terrasse (3 m)
    P.bloc(-4.5, 3, -4.5, 4.5, 6, 4.5, M_OBSIDIENNE, false);                    // sanctuaire du sommet (6 m)
    marches('z', -18, 0.9, 5, -3.5, -3, -3.5, 3.5, M_OBSIDIENNE);               // grand escalier nord, au-dessus des douves
    marches('z', 2.25, -0.9, 5, 0, 0, -11.3, -9, M_OBSIDIENNE);                 // escalier ouest, le long de la 2e terrasse
    marches('x', -2.25, 0.9, 5, 3, 3, -6.8, -4.5, M_OBSIDIENNE);                // escalier nord, le long du sanctuaire
    P.pilier(-3.7, -3.7, 6, 9.6, 0.9, M_OBSIDIENNE, true).pilier(3.7, -3.7, 6, 9.6, 0.9, M_OBSIDIENNE, true);
    // --- cours : volées vers la galerie, obélisques des braises, autels bas ------------------
    marches('z', -19.5, -0.9, 5, -3.5, -3, 14, 17.5, M_ROCHE);                  // cour nord → galerie
    marches('x', -19.5, -0.9, 5, -3.5, -3, 8.5, 12, M_ROCHE);                   // cour ouest → galerie
    P.pilier(-21, -21, -3, 4.5, 1.6, M_OBSIDIENNE, true).pilier(21, -21, -3, 4.5, 1.6, M_OBSIDIENNE, true);
    P.bloc(-17, -3, -9, -15, -1.8, -7, M_OBSIDIENNE, true).bloc(-17, -3, 7, -15, -1.8, 9, M_OBSIDIENNE, true);
    // --- galerie : colonnade, escalier des tribunes, toit-tribune -----------------------------
    var cn = [-20, -8, 8, 20], cw = [-18, -6, 4, 16];
    for (var i = 0; i < 4; i++) {
      P.pilier(cn[i], -24.6, 0, 4.5, 1.2, M_OBSIDIENNE, true);
      P.pilier(-24.6, cw[i], 0, 4.5, 1.2, M_OBSIDIENNE, true);
    }
    marches('x', -15, -0.9, 9, 0, 0, -31, -28.6, M_ROCHE);                      // escalier des tribunes (0 → 5 m)
    P.dalle(-31, -31, -22.2, -24, 5, 0.5, M_ROCHE, true);                       // palier d'angle
    P.dalle(-22.2, -28.6, -15, -24, 5, 0.5, M_ROCHE, true);                     // au-dessus de la cage d'escalier
    P.dalle(-15, -31, 31, -24, 5, 0.5, M_ROCHE, true);                          // tribune nord
    P.dalle(-31, -24, -24, 24, 5, 0.5, M_ROCHE, true);                          // tribune ouest
    P.bloc(-21, 5, -24.5, -9, 6.1, -24, M_OBSIDIENNE, true).bloc(9, 5, -24.5, 21, 6.1, -24, M_OBSIDIENNE, true);
    P.bloc(-24.5, 5, -9, -24, 6.1, 9, M_OBSIDIENNE, true);                      // parapets des tribunes
    // --- enceinte et toit, percé d'un oculus vitré -------------------------------------------
    P.bloc(-31.6, -4, -31.6, 31.6, 14, -31, M_ROCHE, true);
    P.bloc(-31.6, -4, -31, -31, 14, 31, M_ROCHE, true);
    P.dalle(-31, -31, 31, -4, 14, 0.6, M_ROCHE, true);
    P.dalle(-31, -4, -4, 4, 14, 0.6, M_ROCHE, true);
    P.dalle(-4, -4, 4, 4, 14, 0.3, M_VERRE, false);
    // --- passages : tremplin des cours vers la terrasse, tremplin des tribunes vers le sommet -
    P.tremplin(-15.4, -3, -11.5, -12.3, 0, -11.5, true, 1.5);
    P.tremplin(-6, 5, -27.2, -1.5, 6, -1.5, true, 2.5);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 6, 0, 3.2, false).zone(-18.75, -3, 0, 3.5, true);
    P.apparition(-12, 0, -27.5, PI).apparition(8, 0, -27.5, PI).apparition(-27.5, 0, -17, PI / 2)
      .apparition(-27.5, 0, -5, PI / 2).apparition(-26.5, 5, -27.5, PI / 2).apparition(10, -3, -21, PI)
      .apparition(-21, -3, -11, PI / 2);
    P.objet('mega', 0, 6, 0, false).objet('armure', 2, 5, -27.5, true);
    P.objet('degats', -6.8, 3, -6.8, true).objet('bouclier', -17.5, -3, -17.5, true).objet('vitesse', 20, 0, -27.5, true);
    P.objet('sante', -27.5, 0, -12, true).objet('sante', -8, -3, -20, true);
    P.lampe(-8.5, -2.6, -14.75, 1, 0.42, 0.1, 9, true).lampe(8.5, -2.6, -14.75, 1, 0.42, 0.1, 9, true)
      .lampe(0, 9.8, 0, 0.35, 1, 0.68, 16, false)
      .lampe(-21, 5.3, -21, 1, 0.55, 0.2, 12, true).lampe(21, 5.3, -21, 1, 0.55, 0.2, 12, true)
      .lampe(0, 3.8, -27.5, 1, 0.66, 0.32, 10, true).lampe(-27.5, 3.8, -10, 1, 0.66, 0.32, 10, true)
      .lampe(-27.5, 3.8, 10, 1, 0.66, 0.32, 10, true).lampe(-9.3, 2.4, 3.2, 0.35, 1, 0.68, 8, true)
      .lampe(-13.2, -1.0, -7, 1, 0.55, 0.2, 9, true).lampe(-13.2, -1.0, 7, 1, 0.55, 0.2, 9, true)
      .lampe(-9, -2.86, -20, 1, 0.45, 0.12, 8, true).lampe(9, -2.86, -20, 1, 0.45, 0.12, 8, true);
    P.horsNav(-31.6, -31.6, 31.6, 31.6, 13, false)
      .horsNav(-21.9, -21.9, -20.1, -20.1, 3, true).horsNav(20.1, -21.9, 21.9, -20.1, 3, true)
      .horsNav(-4.2, -4.2, -3.2, -3.2, 7, true).horsNav(3.2, -4.2, 4.2, -3.2, 7, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['pyramide', -22.5, 6.7, -22.5, 0, 3, 0], ['escalier', 0, -1.3, -22, 0, 4, -4],
      ['sommet', -2.5, 7.7, 2.5, -20, 3, -22], ['cour', -15, -1.3, 11, -22, -1.5, -10],
      ['galerie', -27.5, 1.7, 14, -27.5, 1.5, -20], ['tribune', 10, 6.7, -27.5, -18, 5.5, -26],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 14, soleil: [0.12, 0.97, 0.2], couleurSoleil: [1, 0.55, 0.36] };
    return P;
  };
  NOMS_ARENES.push('sanctuaire');
