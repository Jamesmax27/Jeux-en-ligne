  // =============================================================================================
  // Réacteur (arène intérieure, version 3, index 12) : le cœur d'une centrale à fusion. Au centre d'une haute
  // salle, le cœur lumineux (cuve d'obsidienne, tore de plasma, sphère et faisceau qui monte jusqu'à l'oculus)
  // baigne dans une douve de plasma peu profonde (on en sort à pied). Deux passerelles de cuivre le traversent
  // à 5 m, deux autres à 10 m, à angle droit ; un balcon fait le tour de la salle à 5 m, deux autres la
  // bordent à 10 m. Deux ascenseurs montent du sol à 10 m ; deux rampes du sol à 5 m ; deux tremplins de 5 à
  // 10 m. Autour de la salle, l'anneau des galeries : turbines (nord et sud), pompes (ouest et est), échangeurs
  // et salle de contrôle dans les angles, séparés par des portes automatiques.
  // Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.reacteur = function () {
    var P = new Plan('reacteur', 44, -30);
    // --- sols : la salle et l'anneau, la douve (fond à −0,5) et la cuve du cœur -------------------
    P.bloc(-36, -3, -36, 36, 0, -7, M_ACIER, true);
    P.bloc(-36, -3, -7, -7, 0, 7, M_ACIER, true);
    P.bloc(-7, -3, -7, 7, -0.5, 7, M_SOMBRE, false);
    P.bloc(-3, -0.5, -3, 3, 2.6, 3, M_OBSIDIENNE, false);
    P.danger(-7, -0.5, -7, 7, -0.1, -3, 2, true).danger(-7, -0.5, -3, -3, -0.1, 3, 2, true);
    // --- murs extérieurs, murs de la salle (deux passages au sol par côté), cloisons de l'anneau ----
    P.mur(-36.3, -36, 36.3, -36, 0, 9, 0.6, [], M_SOMBRE, true);
    P.mur(-36, -36.3, -36, 36.3, 0, 9, 0.6, [], M_SOMBRE, true);
    P.mur(-20.3, -20, 20.3, -20, 0, 18, 0.6, [[8.3, 12.3, 0, 4], [28.3, 32.3, 0, 4]], M_SOMBRE, true);
    P.mur(-20, -20.3, -20, 20.3, 0, 18, 0.6, [[8.3, 12.3, 0, 4], [28.3, 32.3, 0, 4]], M_SOMBRE, true);
    P.mur(-20, -36, -20, -20.3, 0, 9, 0.6, [[6.1, 9.5, 0, 3.4]], M_SOMBRE, true);
    P.mur(-36, -20, -20.3, -20, 0, 9, 0.6, [[6.1, 9.5, 0, 3.4]], M_SOMBRE, true);
    P.mur(20, -36, 20, -20.3, 0, 9, 0.6, [[6.1, 9.5, 0, 3.4]], M_SOMBRE, true);
    P.mur(20.3, -20, 36, -20, 0, 9, 0.6, [[6.3, 9.7, 0, 3.4]], M_SOMBRE, true);
    P.porte(-20, 0, -28.2, 'z', 3.2, 3.2, true).porte(-28.2, 0, -20, 'x', 3.2, 3.2, true)
      .porte(20, 0, -28.2, 'z', 3.2, 3.2, true).porte(28.2, 0, -20, 'x', 3.2, 3.2, true);
    // --- toits : l'anneau à 9 m, la salle à 18 m percée d'un oculus au-dessus du cœur ---------------
    P.dalle(-36.3, -36.3, 36.3, -20, 9.6, 0.6, M_SOMBRE, true).dalle(-36.3, -20, -20, 20, 9.6, 0.6, M_SOMBRE, true);
    P.dalle(-20.3, -20.3, 20.3, -5, 18.6, 0.6, M_SOMBRE, true).dalle(-20.3, -5, -5, 5, 18.6, 0.6, M_SOMBRE, true);
    // --- la salle : balcon à 5 m, passerelles à 5 m (le long de x), balcons et passerelles à 10 m ----
    P.dalle(-19.7, -19.7, 19.7, -16.2, 5, 0.4, M_METAL, true).dalle(-19.7, -16.2, -16.2, 16.2, 5, 0.4, M_METAL, true);
    P.dalle(-16.2, -6.5, 16.2, -3.5, 5, 0.4, M_CUIVRE, true);
    P.dalle(-19.7, -19.7, 19.7, -16.2, 10, 0.4, M_METAL, true);
    P.dalle(-6.5, -16.2, -3.5, 16.2, 10, 0.4, M_CUIVRE, true);
    // garde-corps des passerelles au-dessus de la douve
    P.bloc(-7.5, 5, -6.55, 7.5, 6, -6.45, M_CUIVRE, true).bloc(-7.5, 5, -3.55, 7.5, 6, -3.45, M_CUIVRE, true);
    P.bloc(-6.55, 10, -7.5, -6.45, 11, 7.5, M_CUIVRE, true).bloc(-3.55, 10, -7.5, -3.45, 11, 7.5, M_CUIVRE, true);
    // rampes du sol au balcon (coin nord-ouest, et sud-est), ascenseurs vers 10 m, tremplins de 5 à 10 m
    P.rampe(-16.2, -16.2, -2, -13.7, 0, 5, 0, 'x', M_METAL, true);
    P.ascenseur(10, 0, -15.15, 10, 0, true);
    P.tremplin(-18, 5, -11, -18, 10, -18.5, true, 1.5);
    // abris bas de la salle
    P.bloc(-15.5, 0, -1.5, -13, 1.4, 1.5, M_CUIVRE, true);
    // --- l'anneau : turbines (nord, sud), pompes (ouest, est), échangeurs, pupitres de contrôle ------
    P.bloc(-14, 0, -31.5, 4, 2.8, -26.5, M_CUIVRE, true);
    P.bloc(-33, 0, -14, -29, 2.4, -10, M_SOMBRE, true).bloc(-25, 0, 9, -22.5, 1.4, 13, M_CUIVRE, true);
    P.bloc(-34.5, 0, -34.5, -30.5, 4.2, -30.5, M_CUIVRE, true).bloc(-26, 0, -34.2, -23.5, 1.2, -31.7, M_SOMBRE, true);
    P.bloc(24, 0, -33.5, 32, 1.1, -32, M_SOMBRE, true).bloc(30.5, 0, -27, 32, 1.1, -23, M_SOMBRE, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(11, 0, -10, 3.5, true).zone(-28, 0, 0, 3.5, true);
    P.apparition(-32, 0, -24, PI / 2).apparition(-17, 0, -33, PI).apparition(12, 0, -33.5, PI)
      .apparition(-33, 0, -6, PI / 2).apparition(32, 0, -30, -PI * 0.75).apparition(-17.5, 0, -6, PI / 2)
      .apparition(-18, 5, 3, PI / 2).apparition(-12, 10, -18, PI);
    P.objet('armure', -5, 10, 0, true).objet('bouclier', 0, 5, -5, true).objet('degats', -27, 0, -27, true)
      .objet('vitesse', -18, 10, -18, true).objet('sante', 0, 0, -23.5, true).objet('sante', -28, 0, -10, true);
    P.lampe(0, 3.8, 0, 0.85, 0.5, 1, 26, false).lampe(0, 16, 0, 0.8, 0.62, 1, 20, false)
      .lampe(-12, 14, -12, 0.95, 0.5, 0.9, 18, true).lampe(12, 14, -12, 0.95, 0.5, 0.9, 18, true)
      .lampe(-5, 8.2, -28, 1, 0.6, 0.3, 19, true).lampe(-28, 8.2, 0, 0.7, 0.42, 1, 19, true)
      .lampe(-28, 8.2, -28, 1, 0.55, 0.25, 17, true).lampe(28, 8.2, -28, 0.5, 0.72, 1, 17, true)
      .lampe(5, 0.6, -5, 0.8, 0.4, 1, 8, true);
    P.horsNav(-36.6, -36.6, 36.6, 36.6, 18.5, false)
      .horsNav(-36.6, -36.6, 36.6, -20.3, 8.9, true).horsNav(-36.6, -20.3, -20.3, 20.3, 8.9, true)
      .horsNav(-3.1, -3.1, 3.1, 3.1, 2.5, false).horsNav(-14.1, -31.6, 4.1, -26.4, 2.7, true)
      .horsNav(-33.1, -14.1, -28.9, -9.9, 2.3, true).horsNav(-34.6, -34.6, -30.4, -30.4, 4.1, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['coeur', -14, 2, 12, 0, 5, 0], ['passerelle', -5, 11.7, -13, 0, 2, 2], ['balcon', -18, 6.7, 14, 5, 4, -5],
      ['turbines', -18, 1.7, -23, 5, 1.5, -31], ['pompes', -24, 1.7, -17, -30, 1, 5], ['salle', 17, 12, 17, 0, 4, 0],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 12, soleil: [-0.2, 0.9, 0.35], couleurSoleil: [0.85, 0.7, 1] };
    return P;
  };
  NOMS_ARENES.push('reacteur');
