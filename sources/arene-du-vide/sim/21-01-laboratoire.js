  // =============================================================================================
  // Laboratoire (arène intérieure, version 3) : complexe de recherche scellé. Au centre, l'atrium à galerie,
  // ouvert sous une verrière, avec un bassin d'acide traversé par une passerelle ; deux ascenseurs montent à la
  // galerie. Au nord (et au sud par symétrie) : la salle des cuves à mezzanine, la salle de contrôle aux grandes
  // baies sur l'espace ; à l'ouest (et à l'est) : la salle des pompes et sa fosse, reliée par un sas.
  // Portes automatiques entre l'atrium et les ailes. Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.laboratoire = function () {
    var P = new Plan('laboratoire', 38, -30);
    // --- atrium (24 × 24), bassin d'acide au centre (8 × 8, 0,5 m de fond) ---------------------
    P.bloc(-12, -3, -12, 12, 0, -4, M_CARRELAGE, true);
    P.bloc(-12, -3, -4, -4, 0, 4, M_CARRELAGE, true);
    P.bloc(-4, -3, -4, 4, -0.5, 4, M_SOMBRE, false);
    P.danger(-4, -0.5, -4, 4, -0.1, 4, 1, false);
    P.bloc(-4, -0.35, -1.1, 4, 0, 1.1, M_GRILLE, false);                     // passerelle
    // murs (portes au sol au nord et à l'ouest ; trous de la galerie vers la mezzanine des cuves)
    P.mur(-12.3, -12, 12.3, -12, 0, 10, 0.6, [[10.7, 13.9, 0, 3.2], [1.3, 4.3, 4.5, 7.5], [20.3, 23.3, 4.5, 7.5]], M_BLANC, true);
    P.mur(-12, -12.3, -12, 12.3, 0, 10, 0.6, [[10.7, 13.9, 0, 3.2]], M_BLANC, true);
    // verrière : toit en quatre morceaux autour d'un puits de lumière au-dessus du bassin
    P.dalle(-12.3, -12.3, 12.3, -4, 10.6, 0.6, M_SOMBRE, true);
    P.dalle(-12.3, -4, -4, 4, 10.6, 0.6, M_SOMBRE, true);
    // galerie à 4,5 m (3 m de large) et ses garde-corps (ouverts aux arrivées des tremplins et des ascenseurs)
    P.dalle(-11.7, -11.7, 11.7, -9, 4.5, 0.4, M_GRILLE, true);
    P.dalle(-11.7, -9, -9, 9, 4.5, 0.4, M_GRILLE, true);
    P.bloc(-9, 4.5, -9.2, -6.5, 5.5, -9, M_ACIER, true).bloc(-3.5, 4.5, -9.2, 9, 5.5, -9, M_ACIER, true);
    P.bloc(-9.2, 4.5, -9, -9, 5.5, 2.4, M_ACIER, true).bloc(-9.2, 4.5, 5.6, -9, 5.5, 9, M_ACIER, true);
    P.ascenseur(-7.95, 0, 4, 4.5, -PI / 2, true);
    P.tremplin(-5, 0, -7, -5, 4.5, -10.4, true, 1.2);
    P.porte(0, 0, -12, 'x', 3.2, 3.2, true);
    P.porte(-12, 0, 0, 'z', 3.2, 3.2, true);
    // --- salle des cuves (nord) : sol, murs, toit, mezzanine et rampe, cuves -------------------
    P.bloc(-26, -3, -28, 12, 0, -12, M_CARRELAGE, true);
    P.mur(-26.3, -28, 12.3, -28, 0, 8, 0.6, [[16.3, 19.3, 0, 3.2]], M_BLANC, true);
    P.mur(-26, -28.3, -26, -11.7, 0, 8, 0.6, [], M_BLANC, true);
    P.mur(12, -28.3, 12, -11.7, 0, 8, 0.6, [], M_BLANC, true);
    P.mur(-26.3, -12, -11.7, -12, 0, 8, 0.6, [[2.3, 6.3, 0, 3.2]], M_BLANC, true);
    P.dalle(-26.3, -28.3, 12.3, -11.7, 8.6, 0.6, M_SOMBRE, true);
    P.dalle(-25.7, -15, 11.7, -12.3, 4.5, 0.4, M_GRILLE, true);
    P.bloc(-23, 4.5, -15.2, 11.7, 5.5, -15, M_ACIER, true);
    P.rampe(-25.7, -26, -23, -15, 0, 0, 4.5, 'z', M_GRILLE, true);
    P.pilier(-16, -21, 0, 5.5, 3, M_METAL, true).pilier(4, -21, 0, 5.5, 3, M_METAL, true);
    P.bloc(-8.5, 0, -18.5, -7, 1.2, -17, M_JAUNE, true).bloc(-5, 0, -25, -2.6, 1.6, -23.6, M_ACIER, true).bloc(8, 0, -26, 10.6, 2.2, -24.6, M_ACIER, true);
    // --- salle de contrôle (derrière les cuves) : baies sur l'espace ---------------------------
    P.bloc(-14, -3, -36, 0, 0, -28, M_CARRELAGE, true);
    P.mur(-14.3, -36, 0.3, -36, 0, 4.2, 0.6, [[2.3, 12.3, 1.5, 3.3]], M_BLANC, true);
    P.mur(-14, -36.3, -14, -27.7, 0, 4.2, 0.6, [], M_BLANC, true);
    P.mur(0, -36.3, 0, -27.7, 0, 4.2, 0.6, [], M_BLANC, true);
    P.dalle(-14.3, -36.3, 0.3, -27.7, 4.8, 0.6, M_SOMBRE, true);
    P.bloc(-12, 0, -35.7, -2, 1.0, -34.6, M_SOMBRE, true);                       // pupitres sous les baies
    // --- sas entre les cuves et la salle des pompes --------------------------------------------
    P.bloc(-24, -3, -12, -20, 0, -8, M_CARRELAGE, true);
    P.mur(-24, -12, -24, -8, 0, 3.6, 0.6, [], M_BLANC, true).mur(-20, -12, -20, -8, 0, 3.6, 0.6, [], M_BLANC, true);
    P.dalle(-24.3, -12, -19.7, -8, 4.2, 0.6, M_SOMBRE, true);
    P.porte(-22, 0, -10, 'x', 3.4, 3.2, true);
    // --- salle des pompes (ouest) : fosse et escaliers -----------------------------------------
    P.bloc(-26, -3, -8, -12, 0, -5, M_CARRELAGE, true).bloc(-26, -3, 5, -12, 0, 8, M_CARRELAGE, true);
    P.bloc(-26, -3, -5, -22, 0, 5, M_CARRELAGE, true).bloc(-16, -3, -5, -12, 0, 5, M_CARRELAGE, true);
    P.bloc(-22, -4, -5, -16, -2.5, 5, M_SOMBRE, true);
    P.rampe(-20.5, -5, -17.5, -1.5, -2.5, 0, -2.5, 'z', M_GRILLE, true);
    P.rampe(-20.5, 1.5, -17.5, 5, -2.5, -2.5, 0, 'z', M_GRILLE, true);
    P.mur(-26.3, -8, -11.7, -8, 0, 6, 0.6, [[2.3, 6.3, 0, 3.2]], M_BLANC, true);
    P.mur(-26, -8.3, -26, 8.3, 0, 6, 0.6, [], M_BLANC, true);
    P.mur(-26.3, 8, -11.7, 8, 0, 6, 0.6, [[4.3, 10.3, 1.5, 3.6]], M_BLANC, true);
    P.dalle(-26.3, -8.3, -11.7, 8.3, 6.6, 0.6, M_SOMBRE, true);
    P.pilier(-21.2, -4.2, -2.5, 3.5, 1.4, M_CUIVRE, true).pilier(-16.8, 4.2, -2.5, 3.5, 1.4, M_CUIVRE, true);
    P.bloc(-25.6, 0, -7.6, -23.6, 1.8, -5.6, M_ACIER, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(-19, -2.5, 0, 3, true);
    P.apparition(-10, 0, -32, PI).apparition(-4, 0, -31.5, PI * 0.9).apparition(-20, 0, -24, PI * 0.8)
      .apparition(-24, 0, 3, PI / 2).apparition(0, 4.5, -10.4, PI).apparition(6, 4.5, -13.6, PI * 1.25);
    P.objet('mega', 0, 0, 0, false).objet('armure', -7, 0, -33, true).objet('sante', -20, 0, -19, true).objet('sante', -14, 0, 7, true);
    P.objet('degats', -10.4, 4.5, -10.4, true).objet('bouclier', -21.2, -2.5, 3, true).objet('vitesse', 8, 0, -16, true);
    P.lampe(0, 9.2, 0, 0.75, 0.95, 1, 16, false).lampe(0, 0.2, 0, 0.35, 1, 0.3, 8, false)
      .lampe(-6, 3.6, -32, 0.55, 0.85, 1, 9, true).lampe(-6, 7.4, -20, 0.8, 0.9, 1, 13, true)
      .lampe(-19, 5.4, 0, 1, 0.55, 0.25, 11, true).lampe(-22, 3.2, -10, 0.4, 1, 0.55, 6, true);
    P.horsNav(-12.6, -12.6, 12.6, 12.6, 9.5, false).horsNav(-26.6, -28.6, 12.6, -11.4, 7.8, true)
      .horsNav(-14.6, -36.6, 0.6, -27.4, 4.1, true).horsNav(-24.6, -12.4, -19.4, -7.6, 3.5, true)
      .horsNav(-26.6, -8.6, -11.4, 8.6, 5.9, true).horsNav(-17.6, -22.6, -14.4, -19.4, 5, true).horsNav(2.4, -22.6, 5.6, -19.4, 5, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['atrium', -10, 6.3, 10, 2, 0, -2], ['passerelle', 3.5, 1.65, 0, -6, 1.2, 0], ['cuves', -22, 6.2, -14, -4, 1, -24],
      ['controle', -1.5, 1.7, -29.5, -11, 1.2, -34], ['pompes', -13.5, 1.7, 6.5, -21, -1.5, -2], ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 6, soleil: [0.18, 0.95, -0.25], couleurSoleil: [0.85, 0.92, 1] };
    return P;
  };
  NOMS_ARENES.push('laboratoire');
