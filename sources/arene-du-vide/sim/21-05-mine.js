  // =============================================================================================
  // Mine de cristal (arène intérieure, version 3) : mine creusée au cœur d'un planétoïde. Au centre, le
  // puits carré (16 × 16) au fond plein, entouré de trois galeries en couronne (5, 10 et 15 m), ouvertes sur
  // le puits : une passerelle le traverse à 5 m (d'est en ouest), une autre à 10 m (du nord au sud), deux
  // poutres à 15 m ; tout en haut, le grand treuil. Une rampe longe la paroi nord du puits jusqu'à la
  // première galerie ; des rampes taillées dans la roche montent d'une galerie à l'autre ; deux paires de
  // cages d'ascenseur partent du fond (vers 10 et 15 m). À l'ouest (et à l'est) : la salle de chargement et
  // sa mezzanine, reliées au fond et à la première galerie ; au nord (et au sud) : la géode aux grands
  // cristaux, avec sa corniche à 15 m. Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.mine = function () {
    var P = new Plan('mine', 36, -30);
    // --- fond du puits (16 × 16) et rampe le long de la paroi nord (0 → 5 m) -------------------
    P.bloc(-8, -0.9, -8, 8, 0, 8, M_TERRE, false);
    P.rampe(-8, -8, 6, -5.6, 0, 5, 0, 'x', M_GRILLE, true);
    P.bloc(1.6, 0, -4.6, 4.2, 1.3, -3.2, M_ROUILLE, true);                        // wagonnets du fond
    // cages d'ascenseur contre la paroi ouest : vers la galerie à 10 m et vers celle à 15 m
    P.ascenseur(-6.95, 0, 3, 10, -PI / 2, true).ascenseur(-6.95, 0, -3, 15, -PI / 2, true);
    // --- première couronne (5 m) : roche pleine jusqu'au sol, galerie de roulage dessous à l'ouest ---
    P.bloc(-8, -3, -14, 8, 5, -8, M_TERRE, true);                                  // nord
    P.bloc(-14, -3, -14, -8, 5, -8, M_TERRE, true).bloc(8, -3, -14, 14, 5, -8, M_TERRE, true);   // coins
    P.bloc(-14.1, -3, -9.4, -8, 5, -2, M_TERRE, true).bloc(-14, -3, 2, -8, 5, 9.4, M_TERRE, true);      // ouest
    P.bloc(-18, 4.1, -2, -8, 5, 2, M_TERRE, true);                                 // voûte de la galerie de roulage
    P.bloc(-18, -0.9, -2, -8, 0, 2, M_TERRE, true);
    P.bloc(-12.6, 0, 0.2, -10, 1.3, 1.4, M_ROUILLE, true);                         // wagonnet dans la galerie
    P.bloc(-8, 4.5, -1.2, 8, 5, 1.2, M_GRILLE, false);                             // passerelle à 5 m (est-ouest)
    P.bloc(-12.4, 5, -7, -11, 6.3, -4.6, M_ROUILLE, true).bloc(-10.4, 5, -3.4, -8, 6.3, -1.9, M_ROUILLE, true);   // wagonnets de la galerie
    // rampe taillée dans la roche (galerie nord, 5 → 10 m)
    P.rampe(-4, -13, 8, -10.6, 5, 5, 10, 'x', M_TERRE, true);
    // --- deuxième couronne (10 m) : dalle de roche, ouverte au-dessus de la rampe nord ------------
    P.bloc(-14, 9.1, -10.6, 14, 10, -8, M_TERRE, true);
    P.bloc(-14, 9.1, -14, -4, 10, -10.6, M_TERRE, true).bloc(8, 9.1, -14, 14, 10, -10.6, M_TERRE, true);
    P.bloc(-4, 9.1, -14, 8, 10, -13, M_TERRE, true);
    P.bloc(-14, 9.1, -8, -8, 10, 8, M_TERRE, true);
    P.bloc(-1.2, 9.5, -8, 1.2, 10, 8, M_GRILLE, false);                            // passerelle à 10 m (nord-sud)
    // rampe taillée dans la roche (galerie ouest, 10 → 15 m)
    P.rampe(-13, -8, -10.6, 4, 10, 15, 10, 'z', M_TERRE, true);
    // --- troisième couronne (15 m) : dalle ouverte au-dessus de la rampe ouest, poutres ----------
    P.bloc(-14, 14.1, -14, 14, 15, -8, M_TERRE, true);
    P.bloc(-10.6, 14.1, -8, -8, 15, 8, M_TERRE, true).bloc(-14, 14.1, 4, -10.6, 15, 8, M_TERRE, true);
    P.bloc(-14, 14.1, -8, -13, 15, 4, M_TERRE, true);
    P.bloc(-4.6, 14.5, -8, -3.4, 15, 8, M_ROUILLE, true);                          // poutres à 15 m
    P.bloc(-12.6, 15, -12.6, -11, 16.4, -11, M_ACIER, true);                        // caisses
    // piliers de soutènement aux coins du puits
    P.bloc(-9.4, 5, -9.4, -7, 20, -8, M_TERRE, true).bloc(7, 5, -9.4, 9.4, 20, -8, M_TERRE, true);
    // --- parois extérieures de chaque couronne, voûte, chevalement du treuil -------------------
    P.mur(-13, -13.5, 13, -13.5, 5, 4.1, 1, [], M_TERRE, true);
    P.mur(-13, -13.5, 13, -13.5, 10, 4.1, 1, [[4, 8, 0, 4.1]], M_TERRE, true);
    P.mur(-13, -13.5, 13, -13.5, 15, 5, 1, [[15, 19, 0, 4]], M_TERRE, true);
    P.mur(-13.5, -14, -13.5, 14, 5, 4.1, 1, [[12, 16, 0, 4.1]], M_TERRE, true);
    P.mur(-13.5, -14, -13.5, 14, 10, 4.1, 1, [], M_TERRE, true);
    P.mur(-13.5, -14, -13.5, 14, 15, 5, 1, [], M_TERRE, true);
    P.bloc(-14, 20, -14, 14, 20.9, -8, M_TERRE, true).bloc(-14, 20, -8, -8, 20.9, 8, M_TERRE, true);
    P.mur(-8.6, -8.3, 8.6, -8.3, 21, 6, 0.6, [], M_TERRE, true).mur(-8.3, -8, -8.3, 8, 21, 6, 0.6, [], M_TERRE, true);
    P.bloc(-8.6, 27, -8.6, 8.6, 27.8, 8.6, M_TERRE, false);
    // --- galerie de roulage (fond) et galerie haute (5 m) vers la salle de chargement ------------
    P.mur(-17.4, -2.3, -14, -2.3, 0, 9, 0.6, [], M_TERRE, true).mur(-17.4, 2.3, -14, 2.3, 0, 9, 0.6, [], M_TERRE, true);
    P.dalle(-17.4, -2.6, -13, 2.6, 9.6, 0.6, M_TERRE, true);
    // --- salle de chargement (ouest) : sol, parois, voûte, mezzanine et sa rampe, trémie, wagonnets ---
    P.bloc(-32, -0.9, -9, -18, 0, 9, M_TERRE, true);
    P.mur(-32.6, -9.3, -17.4, -9.3, 0, 9.1, 0.6, [], M_TERRE, true).mur(-32.6, 9.3, -17.4, 9.3, 0, 9.1, 0.6, [], M_TERRE, true);
    P.mur(-32.3, -9.6, -32.3, 9.6, 0, 9.1, 0.6, [], M_TERRE, true);
    P.mur(-17.7, -9.6, -17.7, 9.6, 0, 9.1, 0.6, [[7.6, 11.6, 0, 9.1]], M_TERRE, true);
    P.dalle(-32.6, -9.6, -17.4, 9.6, 10, 0.9, M_TERRE, true);
    P.dalle(-21, -9, -18, 9, 5, 0.5, M_GRILLE, true);
    P.rampe(-32, 6.4, -21, 9, 0, 0, 5, 'x', M_GRILLE, true);
    P.bloc(-32, 0, -6.4, -29.8, 2.2, -2.4, M_ROUILLE, true);                       // trémie
    P.bloc(-27.4, 0, -6.8, -24.8, 1.3, -5.6, M_ROUILLE, true).bloc(-26.6, 0, 1.6, -24, 1.3, 2.8, M_ROUILLE, true);
    // --- géode (nord) : grande cavité aux cristaux, corniche à 15 m et sa rampe -------------------
    P.bloc(-12, 9.1, -28, 8, 10, -14, M_TERRE, true);
    P.mur(-12.6, -28.3, 8.6, -28.3, 9.1, 10.9, 0.6, [], M_TERRE, true);
    P.mur(-12.3, -28.6, -12.3, -14, 9.1, 10.9, 0.6, [], M_TERRE, true).mur(8.3, -28.6, 8.3, -14, 9.1, 10.9, 0.6, [], M_TERRE, true);
    P.bloc(-12.6, 20, -28.6, 8.6, 20.9, -14, M_TERRE, true);
    P.dalle(-12, -17, 8, -14, 15, 0.9, M_TERRE, true);
    P.rampe(-12, -28, -9.4, -17, 10, 10, 15, 'z', M_TERRE, true);
    P.bloc(-8, 10, -26, -6, 20, -24, M_CRISTAL, true).bloc(4, 10, -24.5, 6, 20, -22.5, M_CRISTAL, true);   // colonnes de cristal
    P.bloc(-4.4, 10, -27.6, -2.4, 11.2, -26.4, M_CRISTAL, true);                    // éclat couché
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(-1, 10, -21.5, 3.5, true);
    P.apparition(-28.5, 0, 3.5, PI / 2).apparition(-19.5, 5, -6, PI).apparition(-6, 10, -21, PI)
      .apparition(4, 15, -15.5, -PI / 2).apparition(-10, 15, -12, PI * 0.75).apparition(11, 5, -9.3, -PI / 2)
      .apparition(-15.5, 5, 0, PI / 2).apparition(-11, 10, 6, PI / 2);
    P.objet('mega', 0, 10, 0, false).objet('armure', -4, 15, 0, true).objet('sante', -25, 0, -8, true).objet('sante', 6, 10, -26.8, true);
    P.objet('degats', -6, 15, -15.5, true).objet('bouclier', -11.5, 0, -1, true).objet('vitesse', 11, 5, -12, true);
    P.lampe(0, 22.2, 2, 1, 0.8, 0.52, 22, false).lampe(-11, 8.8, -5, 1, 0.78, 0.42, 10, true)
      .lampe(-6, 13.8, -11, 1, 0.78, 0.42, 10, true).lampe(-11, 19.6, 6, 1, 0.78, 0.42, 10, true)
      .lampe(-7.75, 3.4, -5, 1, 0.78, 0.42, 9, true).lampe(-25, 8.8, -4, 1, 0.76, 0.4, 12, true)
      .lampe(-1, 17, -23, 0.45, 0.9, 1, 18, true).lampe(-12, 3.7, 0, 1, 0.76, 0.4, 7, true);
    P.horsNav(-14.6, -14.6, 14.6, 14.6, 19.6, false).horsNav(-12.9, -28.9, 8.9, -14, 19.6, true)
      .horsNav(-32.9, -9.9, -17.1, 9.9, 9.2, true).horsNav(-17.4, -2.9, -14, 2.9, 9.2, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['puits', -9, 16.6, 6, 4, 2, -4], ['fond', 5, 1.7, 5, -6, 9, -6], ['geode', 6.5, 16.9, -15.2, -3, 15.2, -27.5],
      ['chargement', -19, 6.7, 7, -30, 1.5, -6], ['galerie', -12, 11.7, -11, 10, 11, -10], ['treuil', 5, 16.7, 11.5, 0, 23, 0],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 10, soleil: [0.1, 0.98, 0.15], couleurSoleil: [0.72, 0.66, 0.92] };
    return P;
  };
  NOMS_ARENES.push('mine');
