  // =============================================================================================
  // Train (arène de la version 3, index 19) : un train blindé lancé à pleine vitesse sur une planète au
  // crépuscule. Le sol de la simulation ne bouge pas : c'est le paysage qui défile (rendu, MOUVANTS[1]).
  // Cinq voitures le long de x : la voiture de commandement blindée de l'équipe 0 (x < 0), un wagon plat
  // à conteneurs, la voiture de passagers au centre (marchepieds de part et d'autre), puis le miroir.
  // Trois chemins : l'intérieur, les toits (sauts entre les voitures) et les marchepieds ; une trappe dans
  // le toit tombe droit sur le drapeau. Tomber du train, c'est tomber dans le vide (sous la voie).
  // Règles : chacun pour soi, équipes, zones, drapeau (deux bases).
  // =============================================================================================
  DEFS.train = function () {
    var P = new Plan('train', 40, -2.4);
    P.mouvant = 1;
    var z, r;
    // --- planchers des voitures et passerelles d'attelage ---------------------------------------
    P.bloc(-39, -0.6, -3.2, -25, 0, 3.2, M_ACIER, true);                       // voiture de commandement
    P.bloc(-23, -0.6, -3.2, -9, 0, 3.2, M_ACIER, true);                        // wagon plat
    P.bloc(-7, -0.6, -3.2, 7, 0, 3.2, M_ACIER, false);                         // voiture de passagers (centre)
    P.bloc(-25, -0.5, -1.2, -23, 0, 1.2, M_GRILLE, true).bloc(-9, -0.5, -1.2, -7, 0, 1.2, M_GRILLE, true);
    // --- voiture de commandement (base) : salle du drapeau à l'arrière, poste avant, rampe vers le toit -----
    for (z of [-3.05, 3.05]) P.mur(-39, z, -25, z, 0, 4, 0.3, [[2, 3.6, 1.6, 2.2], [10.4, 12, 1.6, 2.2]], M_COQUE, true);
    P.mur(-39, -3.2, -39, 3.2, 0, 4, 0.3, [[2, 4.4, 1.2, 2.8]], M_COQUE, true);  // baie arrière (trop basse pour passer)
    P.mur(-25, -3.2, -25, 3.2, 0, 4, 0.3, [[2.2, 4.2, 0, 3]], M_COQUE, true);
    P.mur(-32, -2.9, -32, 2.9, 0, 3.6, 0.3, [[0.2, 1.8, 0, 3], [4, 5.6, 0, 3]], M_SOMBRE, true);
    // toit : trappe au-dessus de la salle du drapeau (on y tombe depuis le toit) et trou de la rampe du poste avant
    P.dalle(-39.2, -3.2, -34.8, 3.2, 4, 0.4, M_SOMBRE, true).dalle(-32.6, -3.2, -29.3, 3.2, 4, 0.4, M_SOMBRE, true);
    P.dalle(-34.8, -3.2, -32.6, -1, 4, 0.4, M_SOMBRE, true).dalle(-34.8, 1, -32.6, 3.2, 4, 0.4, M_SOMBRE, true);
    P.dalle(-29.3, -1.4, -24.8, 3.2, 4, 0.4, M_SOMBRE, true);
    P.dalle(-25.3, -3.2, -24.8, -1.4, 4, 0.4, M_SOMBRE, true);
    P.rampe(-31.7, -2.85, -25.15, -1.5, 0, 0, 4, 'x', M_GRILLE, true);
    P.bloc(-30, 0, 1.5, -27, 1, 2.85, M_SOMBRE, true);                         // pupitres du poste avant
    P.bloc(-35, 0, -2.85, -33.8, 1.2, -1.8, M_CUIVRE, true);                   // caisses de la salle du drapeau
    P.bloc(-38.6, 4, -1.6, -35.4, 5.2, 1.6, M_ACIER, true);                    // tourelle sur le toit
    P.pilier(-26.3, 2.55, 4, 7.5, 0.5, M_ACIER, true);                         // mât du radar
    // --- wagon plat : conteneurs en escalier vers les toits, tremplin vers le toit du centre --------
    for (z of [2.95, -3.2]) P.bloc(-23, 0, z, -9, 0.9, z + 0.25, M_ACIER, true);
    P.bloc(-21.4, 0, -2.9, -15.4, 2.6, -0.5, M_ROUILLE, true);                 // conteneur A
    P.bloc(-15, 0, 0.5, -9.6, 2.6, 2.9, M_JAUNE, true);                        // conteneur B
    P.bloc(-21.4, 2.6, -2.9, -18.9, 3.8, -0.5, M_CUIVRE, true);                // caisses sur A (perchoir)
    P.bloc(-22.7, 0, -2.4, -21.5, 1.2, -1, M_CUIVRE, true);                    // marche
    P.tremplin(-11, 0, -1.6, -3, 4, -1.6, true, 1.2);
    // --- voiture de passagers (centre) : fenêtres, portes latérales vers les marchepieds, sièges ---------
    P.mur(-7, -3.05, 7, -3.05, 0, 4, 0.3, [[1, 2.4, 1.1, 2.5], [3.2, 4.6, 1.1, 2.5], [6, 8, 0, 3], [9.4, 10.8, 1.1, 2.5], [11.6, 13, 1.1, 2.5]], M_BLANC, true);
    P.mur(-7, -3.2, -7, 3.2, 0, 4, 0.3, [[2.2, 4.2, 0, 3]], M_BLANC, true);
    P.dalle(-7.2, -3.2, 7.2, 3.2, 4, 0.4, M_SOMBRE, false);
    P.bloc(-6.8, -0.5, 3.2, 6.8, 0, 4.3, M_GRILLE, true);                       // marchepieds
    for (r of [[-5.4, -4.7], [-3.4, -2.7]]) P.bloc(r[0], 0, 1.3, r[1], 1, 2.85, M_SOMBRE, true).bloc(r[0], 0, -2.85, r[1], 1, -1.3, M_SOMBRE, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.drapeau(-36.5, 0, 0);
    P.zone(0, 0, 0, 3.2, false).zone(-19.5, 0, 1.2, 3, true);
    P.apparition(-31, 0, 2.3, PI / 2).apparition(-33, 4, 1.8, PI / 2).apparition(-27.5, 0, -0.2, PI / 2).apparition(-22.2, 0, 1.6, PI / 2)
      .apparition(-13.6, 0, -0.4, PI / 2).apparition(-13, 2.6, 1.7, PI / 2).apparition(-17, 2.6, -1.7, PI / 2).apparition(-6, 0, 0, PI / 2);
    P.objet('mega', 0, 0, 0, false).objet('armure', -20.2, 3.8, -1.7, true).objet('sante', -28.5, 0, 0.5, true).objet('sante', -4, 0, 3.75, true)
      .objet('degats', -4, 4, -1.5, true).objet('bouclier', -14, 0, -1.9, true).objet('vitesse', 4, 0, 3.75, true);
    P.lampe(-36, 3.3, 0, 1, 0.35, 0.28, 8, true).lampe(-28.5, 3.3, 1.8, 1, 0.72, 0.35, 8, true)
      .lampe(-3.5, 3.3, 0, 1, 0.86, 0.62, 9, true).lampe(-22.8, 2.8, 2.9, 1, 0.8, 0.5, 10, true)
      .lampe(-24, 3.4, 0, 1, 0.6, 0.25, 6, true).lampe(-8, 3.4, 0, 1, 0.6, 0.25, 6, true).lampe(-26.3, 7.2, 2.55, 1, 0.7, 0.3, 12, true);
    P.horsNav(-26.6, 2.25, -26, 2.85, 6, true);
    P.vues = [['base', -26, 1.7, 2.5, -38, 1, -1], ['toits', -38, 6.4, 0.5, 20, 3, 0], ['wagon', 5.5, 1.7, 0.4, -6, 1.2, -0.5],
      ['conteneurs', -8.5, 4.6, -2.8, -22, 1.5, 1], ['marchepied', 6, 1.7, 3.9, -8, 1.2, 3.2], ['flanc', -12, 1.4, 6.2, -36, 2, 2],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 19, soleil: [0.35, 0.3, 0.88], couleurSoleil: [1, 0.68, 0.44] };
    return P;
  };
  NOMS_ARENES.push('train');
