  // =============================================================================================
  // Usine (arène intérieure, version 3, index 11) : usine d'assemblage en brique, en grille de neuf halls sous
  // un toit à sheds (des fentes de verrière laissent passer des rais de soleil). Au centre, la cellule
  // d'assemblage : plateau tournant à deux marches, coque de navette en cours de montage (méga sur son dos),
  // quatre bras robotisés. Au nord (et au sud) : la chaîne de montage, son convoyeur et ses robots, le pont
  // roulant franchissable qui entre au balcon du hall central. À l'ouest (et à l'est) : l'atelier des presses
  // et sa zone. Coins nord-ouest (et sud-est) : l'entrepôt à rayonnages. Coins nord-est (et sud-ouest) :
  // le four de peinture, dont le toit se gagne par des caisses. Une galerie haute à 4,5 m fait tout le tour
  // le long des murs extérieurs ; portes automatiques entre les halls et sur la galerie.
  // Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.usine = function () {
    var P = new Plan('usine', 36, -30);
    // --- sol, murs extérieurs, toit à sheds (fentes de verrière le long de x) ----------------------
    P.bloc(-28, -3, -28, 28, 0, 0, M_SOMBRE, true);
    P.mur(-28.3, -28, 28.3, -28, 0, 10, 0.6, [], M_BRIQUE, true);
    P.mur(-28, -28.3, -28, 28.3, 0, 10, 0.6, [], M_BRIQUE, true);
    P.dalle(-28.3, -28.3, 28.3, -23, 10.6, 0.6, M_SOMBRE, true).dalle(-28.3, -21.5, 28.3, -15, 10.6, 0.6, M_SOMBRE, true);
    P.dalle(-28.3, -13.5, 28.3, -7, 10.6, 0.6, M_SOMBRE, true).dalle(-28.3, -5.5, 28.3, 0, 10.6, 0.6, M_SOMBRE, true);
    // --- murs de la grille (x = ±10 et z = ±10) ---------------------------------------------------
    // x = −10 : passage de la galerie (nord et sud), porte nord-ouest ↔ nord, grande baie vers le centre,
    // porte sud-ouest ↔ sud
    P.mur(-10, -28.3, -10, 28.3, 0, 10, 0.6, [[0.6, 3.3, 4.5, 8], [7.6, 11, 0, 3.4], [25.3, 31.3, 0, 5], [45.6, 49, 0, 3.4], [53.3, 56, 4.5, 8]], M_BRIQUE, true);
    // z = −10 : passage de la galerie (ouest et est), porte nord-ouest ↔ ouest, grande baie du centre,
    // passage du pont roulant, arche nord-est ↔ est
    P.mur(-28.3, -10, 28.3, -10, 0, 10, 0.6, [[0.6, 3.3, 4.5, 8], [7.6, 11, 0, 3.4], [25.3, 31.3, 0, 5], [31.8, 34.8, 4.5, 8], [44.3, 50.3, 0, 5], [53.3, 56, 4.5, 8]], M_BRIQUE, true);
    P.porte(-10, 0, -19, 'z', 3.2, 3.2, true).porte(-10, 0, 19, 'z', 3.2, 3.2, true).porte(-19, 0, -10, 'x', 3.2, 3.2, true);
    P.porte(-10, 4.5, -26.35, 'z', 2.6, 3.2, true).porte(-10, 4.5, 26.35, 'z', 2.6, 3.2, true);
    // --- galerie haute à 4,5 m le long des quatre murs extérieurs ---------------------------------
    P.dalle(-28, -28, 28, -25, 4.5, 0.4, M_METAL, true);
    P.dalle(-28, -25, -25, 25, 4.5, 0.4, M_METAL, true);
    // --- cellule d'assemblage (centre) : plateau tournant, coque de navette, socles des bras -------
    P.bloc(-5.5, 0, -5.5, 5.5, 0.5, 5.5, M_METAL, false);
    P.bloc(-4, 0.5, -4, 4, 1, 4, M_METAL, false);
    P.bloc(-2.4, 1, -1.3, 2.4, 2.4, 1.3, M_COQUE, false);
    P.bloc(-5.35, 0.5, -5.35, -4.15, 2.2, -4.15, M_SOMBRE, true).bloc(4.15, 0.5, -5.35, 5.35, 2.2, -4.15, M_SOMBRE, true);
    // balcon du pont roulant, au nord du hall central (et au sud)
    P.dalle(2, -10.3, 8, -7.5, 4.5, 0.4, M_METAL, true);
    P.tremplin(8.2, 0, -5, 6.2, 4.5, -8.6, true, 1.5);
    // --- chaîne de montage (nord) : convoyeur, socles des robots, rampe vers la galerie, pont roulant ---
    P.bloc(-7, 0, -19.6, 3, 1, -17.4, M_SOMBRE, true);
    P.bloc(-4.6, 0, -21.8, -3.4, 1.6, -20.6, M_SOMBRE, true).bloc(-0.6, 0, -21.8, 0.6, 1.6, -20.6, M_SOMBRE, true)
      .bloc(1.4, 0, -16.4, 2.6, 1.6, -15.2, M_SOMBRE, true);
    P.rampe(-9.7, -25, -1, -22.6, 0, 4.5, 0, 'x', M_METAL, true);
    P.dalle(3.5, -25, 6.5, -9.7, 4.5, 0.4, M_METAL, true);
    // --- atelier des presses (ouest) : deux presses contre le mur du centre ------------------------
    P.bloc(-13.8, 0, -8.2, -10.3, 5, -4.7, M_COQUE, true).bloc(-13.8, 0, 4.7, -10.3, 5, 8.2, M_COQUE, true);
    P.tremplin(-21, 0, -7, -26.5, 4.5, -7, true, 1.5);
    // --- entrepôt (nord-ouest) : deux rayonnages ----------------------------------------------------
    P.bloc(-22.5, 0, -22.2, -14, 6.2, -21, M_SOMBRE, true).bloc(-22.5, 0, -16.2, -14, 6.2, -15, M_SOMBRE, true);
    // --- four de peinture (nord-est) : toit praticable, caisses pour y monter ----------------------
    P.bloc(15.5, 0, -22.5, 21.5, 3.4, -16.5, M_SOMBRE, true);
    P.bloc(21.5, 0, -20.3, 22.9, 1.2, -18.9, M_ROUILLE, true).bloc(21.5, 0, -18.9, 22.9, 2.3, -17.5, M_ROUILLE, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 1, 0, 3.5, false).zone(-19.5, 0, 0, 3.5, true);
    P.apparition(-26.5, 4.5, -14, PI / 2).apparition(-18, 0, -24.5, PI).apparition(-24.5, 0, -6, PI / 2)
      .apparition(-7.5, 0, -13, PI / 2).apparition(6, 0, -26, PI).apparition(14, 0, -26, PI * 0.75)
      .apparition(26.5, 4.5, -18, PI).apparition(0, 4.5, -26.5, PI);
    P.objet('mega', 0, 2.4, 0, false).objet('armure', -26.5, 4.5, -26.5, true).objet('degats', 3.2, 4.5, -8.9, true)
      .objet('bouclier', 18.5, 3.4, -19.5, true).objet('vitesse', 26.5, 4.5, -26.5, true)
      .objet('sante', -18, 0, -18.6, true).objet('sante', -12.5, 0, 0, true);
    // suspensions des halls (lumière froide), soudure des bras (orange), entrepôt (chaud), four (bleu), galerie
    P.lampe(-6, 8.6, -8.5, 0.75, 0.88, 1, 14, true).lampe(6, 8.6, -8.5, 0.75, 0.88, 1, 14, true)
      .lampe(2.9, 6.3, 2.9, 1, 0.55, 0.15, 6, true).lampe(-4, 8.6, -19, 0.75, 0.88, 1, 14, true)
      .lampe(-19, 8.6, 0, 0.75, 0.88, 1, 14, true).lampe(-18, 8.4, -18.6, 1, 0.78, 0.5, 12, true)
      .lampe(18.5, 8.4, -19.5, 0.55, 0.75, 1, 12, true).lampe(-26.5, 7.2, -26.5, 0.3, 0.55, 1, 9, true);
    P.horsNav(-28.6, -28.6, 28.6, 28.6, 9.5, false)
      .horsNav(-4.7, -21.9, -3.3, -20.5, 1.5, true).horsNav(-0.7, -21.9, 0.7, -20.5, 1.5, true).horsNav(1.3, -16.5, 2.7, -15.1, 1.5, true)
      .horsNav(-5.45, -5.45, -4.05, -4.05, 2.1, true).horsNav(4.05, -5.45, 5.45, -4.05, 2.1, true)
      .horsNav(-13.9, -8.3, -10.2, -4.6, 4.9, true).horsNav(-13.9, 4.6, -10.2, 8.3, 4.9, true)
      .horsNav(-22.6, -22.3, -13.9, -14.9, 6.1, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['centre', -8.5, 6.2, 8.5, 0, 1.2, 0], ['chaine', -8.5, 1.7, -12, 3, 1.2, -21], ['presses', -22, 1.7, 3, -11, 2.5, -6.5],
      ['entrepot', -12, 1.7, -12.5, -22, 2.5, -24], ['galerie', -26.5, 6.3, 22, -26.5, 4.5, -22], ['peinture', 11.5, 1.7, -11.5, 20, 2, -21],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 11, soleil: [0.3, 0.7, 0.65], couleurSoleil: [1, 0.8, 0.55] };
    return P;
  };
  NOMS_ARENES.push('usine');
