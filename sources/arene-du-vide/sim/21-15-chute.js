  // =============================================================================================
  // Chute (arène de la version 3, index 20) : une station minière creusée dans un astéroïde qui tombe vers
  // une planète. Le sol de la simulation ne bouge pas : c'est la planète qui grossit dans le ciel du cratère
  // au fil du match, jusqu'à l'entrée dans son atmosphère (feu) pendant la dernière minute (rendu, MOUVANTS[3]).
  // Au centre, le grand cratère ouvert sur l'espace, en gravité faible : deux terrasses à 4,5 m, deux rochers,
  // un bloc de roche qui flotte au-dessus de la zone centrale (méga, deux tremplins). À l'est (et à l'ouest
  // par symétrie) : la salle des foreuses, sa foreuse, sa coursive et sa plateforme à 4,5 m ; au sud (et au
  // nord) : la galerie haute qui relie la terrasse à la plateforme, et un puits de transfert (portail) vers
  // la salle d'en face. Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.chute = function () {
    var P = new Plan('chute', 40, -30);
    P.mouvant = 3;
    // --- grand cratère (22 × 22), ouvert sur l'espace ---------------------------------------------
    P.bloc(-13, -3, -11, 13, 0, 11, M_ROCHE, false);                           // sol, jusque sous les portes des remparts
    P.bloc(-11, 0, 7.5, 11, 4.5, 11, M_ROCHE, true);                           // terrasses (sud, et nord)
    P.rampe(-11, 1, -8.2, 7.5, 0, 0, 4.5, 'z', M_ROCHE, true);                 // rampes vers les terrasses
    P.bloc(3.8, 0, -4.6, 6.6, 2.2, -1.4, M_ROCHE, true);                       // rochers (abri, perchoir)
    P.bloc(-2, 5.75, -2, 2, 7, 2, M_ROCHE, false);                             // bloc qui flotte (méga)
    P.tremplin(0, 0, 5.4, 0.5, 7, 0.9, true, 1.2);                           // visée décalée : un seul point d'arrivée le plus proche
    P.gravite(-11, 0, -11, 11, 13, 11, 0.42, false);
    // remparts du cratère : portes au sol vers les salles, ouvertures des terrasses
    P.mur(12, -11, 12, 11, 0, 13, 2, [[10, 14, 0, 3.6], [18.6, 21.6, 4.5, 7.7]], M_ROCHE, true);
    P.mur(-13, 12, 13, 12, 0, 13, 2, [[5, 8, 4.5, 7.7], [18, 21, 4.5, 7.7]], M_ROCHE, true);
    // --- salle des foreuses (x 13 à 34, 22 m de large, 10 m sous plafond) -------------------------
    P.bloc(13, -3, -11, 34, 0, 11, M_BETON, true);
    P.mur(35, -11, 35, 11, 0, 10.6, 2, [[6, 16, 5.6, 8.8]], M_ROCHE, true);   // baie sur l'espace
    P.bloc(34.6, 5.6, -5, 34.9, 8.8, 5, M_VERRE, true);
    P.mur(13, -12, 36, -12, 0, 10.6, 2, [], M_ROCHE, true);                     // mur nord (miroir : sud)
    P.dalle(11, -13, 36, 13, 11.2, 0.6, M_SOMBRE, true);                        // plafond
    P.bloc(17, 0, -2.5, 22, 3, 2.5, M_METAL, true);                             // foreuse (socle)
    P.dalle(27, -11, 34, 11, 4.5, 0.5, M_GRILLE, true);                         // plateforme de forage
    P.bloc(27, 4.5, -11, 27.2, 5.5, -1.5, M_ACIER, true).bloc(27, 4.5, 1.5, 27.2, 5.5, 8, M_ACIER, true);   // garde-corps
    P.rampe(19, -11, 27, -8.4, 0, 0, 4.5, 'x', M_GRILLE, true);                 // rampe vers la plateforme
    P.dalle(13, 8, 27, 11, 4.5, 0.5, M_GRILLE, true);                           // coursive (terrasse → plateforme)
    P.bloc(13, 4.5, 7.8, 27, 5.5, 8, M_ACIER, true);
    P.bloc(30, 0, -10.6, 33.6, 1.4, -8.2, M_CUIVRE, true);                      // caisses sous la plateforme
    // --- galerie haute (sud, et nord) : de la terrasse du cratère à la plateforme de forage ------
    P.bloc(-10, 0, 11, 34, 4.5, 19.5, M_ROCHE, true);                          // roche sous la galerie
    P.mur(-10, 18.75, 34, 18.75, 4.5, 4.8, 1.5, [], M_ROCHE, true);
    P.mur(-10.75, 13, -10.75, 18, 4.5, 4.8, 1.5, [], M_ROCHE, true);
    P.mur(13, 12, 34, 12, 4.5, 6.1, 2, [[15, 19, 0, 3.2]], M_ROCHE, true);      // vers la plateforme
    P.mur(34.75, 13, 34.75, 19.5, 4.5, 4.8, 1.5, [], M_ROCHE, true);
    P.dalle(-11.5, 13, 35.5, 19.5, 9.9, 0.6, M_SOMBRE, true);
    P.bloc(2, 4.5, 17.4, 6, 5.6, 18, M_ROUILLE, true);                          // chariot de minerai
    P.portail(-8.6, 4.5, 15.5, -20, 0, 4, PI / 2, true);                        // puits de transfert
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(25, 0, 4.6, 3.2, true);
    P.apparition(30.5, 0, -4, -PI / 2).apparition(16, 0, -7, -PI / 2).apparition(31, 4.5, 5.5, -PI / 2).apparition(20, 4.5, 15.5, -PI / 2)
      .apparition(7.5, 4.5, 9.2, -PI / 2).apparition(16, 4.5, 9.6, PI / 2).apparition(24, 0, 9, -PI / 2).apparition(8, 0, 6, -0.93);
    P.objet('mega', 0, 7, 0, false).objet('armure', 32, 0, 9, true).objet('sante', 3, 4.5, 15.5, true).objet('sante', 15, 0, 0, true)
      .objet('degats', 5.2, 2.2, -3, true).objet('bouclier', 31, 4.5, -6, true).objet('vitesse', 25, 4.5, 15.5, true);
    P.lampe(19.5, 9.8, 0, 1, 0.62, 0.3, 12, true).lampe(30.5, 9.5, -6, 1, 0.7, 0.4, 9, true).lampe(30.5, 3.6, 6, 1, 0.55, 0.25, 8, true)
      .lampe(8, 8.6, 15.5, 1, 0.66, 0.32, 9, true).lampe(24, 8.6, 15.5, 1, 0.66, 0.32, 9, true).lampe(5, 3.2, 7.1, 0.5, 0.75, 1, 9, true)
      .lampe(0, 4.5, 0, 0.55, 0.8, 1, 10, false);
    P.horsNav(-13, -13, 13, -11, 12, true).horsNav(11, -13, 13, 13, 12, true).horsNav(11, -13, 36.5, 13, 11, true)
      .horsNav(-12, 12, 36, 20, 9.4, true).horsNav(13, 7.6, 27.4, 8.2, 5, true);
    P.vues = [['cratere', 9.5, 6.3, 9.3, -2, 3, -3], ['salle', 14, 1.7, -9.5, 30, 3, 4], ['plateforme', 32.5, 6.2, -9, 18, 2, 4],
      ['galerie', 30, 6.2, 15.5, -6, 5.5, 15.5], ['rocher', -6, 1.7, 3, 2, 7.5, -1], ['ciel', 0.5, 1.7, 0.5, 6, 14, 3],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 20, soleil: [0.62, 0.42, -0.66], couleurSoleil: [1, 0.86, 0.7] };
    return P;
  };
  NOMS_ARENES.push('chute');
