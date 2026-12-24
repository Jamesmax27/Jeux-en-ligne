  // =============================================================================================
  // Vaisseau (arène intérieure, version 3) : un grand vaisseau en route, de la proue (ouest) à la poupe (est).
  // Aux deux bouts, deux bases de même plan : le pont de commandement à la proue (estrade et grande baie
  // vers l'avant) et la salle des machines à la poupe ; le drapeau au milieu de chaque base. Entre elles :
  // les quartiers de l'équipage (deux coursives autour des cabines, un passage au milieu) et, au centre, la
  // soute (12 m), ses conteneurs, ses passerelles à 4,5 m et son pont de chargement. Le long des deux
  // flancs, une coursive extérieure ouverte sur l'espace, en gravité faible, avec garde-corps et aile de
  // coque, rejointe par des sas ; ses balcons et les trappes de la soute ne s'atteignent qu'en gravité
  // faible. Portes automatiques aux sas et à l'entrée des bases. Règles : chacun pour soi, équipes, zones,
  // drapeau.
  // =============================================================================================
  DEFS.vaisseau = function () {
    var P = new Plan('vaisseau', 48, -30);
    // --- base (ouest : pont de commandement ; est par symétrie : salle des machines), 16 × 20 --------
    P.bloc(-44, -0.6, -10, -28, 0, 10, M_CARRELAGE, true);
    // grande baie : son bas (5 m) reste hors d'atteinte, même d'un double saut depuis les pupitres (2,1 + 2,35)
    P.mur(-44, -10.3, -44, 10.3, 0, 10, 0.6, [[3.3, 17.3, 5, 8.5]], M_BLANC, true);
    P.mur(-44.3, -10, -28, -10, 0, 10, 0.6, [[7, 10, 0, 3.4]], M_BLANC, true);                // sas nord
    P.mur(-44.3, 10, -28, 10, 0, 10, 0.6, [[7, 10, 0, 3.4]], M_BLANC, true);                  // sas sud
    P.dalle(-44.3, -10.3, -28, 10.3, 10.6, 0.6, M_SOMBRE, true);
    P.bloc(-43.7, 0, -8, -40, 1, 8, M_SOMBRE, true).bloc(-40, 0, -3, -39, 0.5, 3, M_SOMBRE, true);   // estrade, marche
    P.bloc(-42.8, 1, -6.5, -41.6, 2.1, -2.5, M_SOMBRE, true).bloc(-42.8, 1, 2.5, -41.6, 2.1, 6.5, M_SOMBRE, true);  // pupitres
    P.pilier(-35, -5.5, 0, 10, 1.2, M_BLANC, true).pilier(-35, 5.5, 0, 10, 1.2, M_BLANC, true);
    P.bloc(-31.6, 0, -1.4, -30.4, 1.3, 1.4, M_ACIER, true);                                    // borne de commande
    // cloison base / quartiers : deux passages à portes
    P.mur(-28, -10.3, -28, 10.3, 0, 10, 0.6, [[1.8, 4.8, 0, 3.4], [15.8, 18.8, 0, 3.4]], M_BLANC, true);
    P.porte(-28, 0, -7, 'z', 3, 3.4, true).porte(-28, 0, 7, 'z', 3, 3.4, true);
    P.porte(-35.8, 0, -10, 'x', 3, 3.4, true).porte(-35.8, 0, 10, 'x', 3, 3.4, true);
    // --- quartiers de l'équipage (16 × 20) : deux coursives autour des cabines, passage au milieu -----
    P.bloc(-28, -0.6, -10, -12, 0, 10, M_CARRELAGE, true);
    P.mur(-28, -10, -12, -10, 0, 10, 0.6, [], M_BLANC, true).mur(-28, 10, -12, 10, 0, 10, 0.6, [], M_BLANC, true);
    P.bloc(-26, 0, -4, -21.5, 5, 4, M_BLANC, true).bloc(-18.5, 0, -4, -14, 5, 4, M_BLANC, true);
    P.dalle(-28, -10, -12, 10, 5.6, 0.6, M_SOMBRE, true);
    P.mur(-12, -10.3, -12, 10.3, 0, 12, 0.6, [[1.8, 4.8, 0, 3.4], [15.8, 18.8, 0, 3.4]], M_BLANC, true);
    // --- soute (24 × 20, 12 m) : conteneurs, passerelles à 4,5 m, pont de chargement, trappe ouverte --
    P.bloc(-12, -0.6, -10, 12, 0, 10, M_CARRELAGE, false);
    P.mur(-12, -10, 12, -10, 0, 12, 0.6, [[3, 7, 4.5, 7.7], [10.5, 13.5, 0, 3.4]], M_BLANC, true);  // trappe haute, sas
    P.porte(0, 0, -10, 'x', 3, 3.4, true);
    P.dalle(-12.3, -10.3, -4, 10.3, 12.6, 0.6, M_SOMBRE, true);                               // toit, trappe au milieu
    P.dalle(-11.7, -9.7, 11.7, -7, 4.5, 0.4, M_GRILLE, true);                                  // passerelles
    P.dalle(-1.25, -7, 1.25, 7, 4.5, 0.4, M_GRILLE, false);                                    // pont de chargement
    P.rampe(1.25, -7, 11.25, -4.5, 0, 4.5, 0, 'x', M_GRILLE, true);
    P.bloc(-9, 0, -5.5, -3, 2.6, -2.9, M_ROUILLE, true).bloc(-10.4, 0, -5.5, -9, 1.2, -4.1, M_JAUNE, true);  // conteneur, caisse
    P.tremplin(8, 0, 0, 8, 4.5, 8.3, true);
    // --- coursives extérieures (nord ; sud par symétrie) : gravité faible, garde-corps, aile, balcon --
    P.bloc(-40, -0.6, -14.6, 40, 0, -10.3, M_ACIER, true);
    P.bloc(-40, 0, -14.6, 40, 1, -14.3, M_ACIER, true);                                        // garde-corps
    // bouts fermés plus hauts que le double saut en gravité faible (6 m environ) : personne ne passe par-dessus
    P.bloc(-40.6, 0, -14.6, -40, 8, -10.3, M_BLANC, true).bloc(40, 0, -14.6, 40.6, 8, -10.3, M_BLANC, true);
    // aile de coque, assez large pour rattraper un pilote qui saute par-dessus le garde-corps
    P.bloc(-40, -1.6, -24, 40, -0.6, -14.6, M_COQUE, true);
    P.dalle(-26, -12.4, -14, -10.3, 4.5, 0.4, M_GRILLE, true);                                 // balcon
    P.gravite(-40, -0.6, -14.6, 40, 6.5, -10.3, 0.4, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.drapeau(-36, 0, 0);
    P.zone(0, 0, 0, 3.5, false).zone(-20, 0, -7, 3, true);
    // apparitions : toutes à plus de 4,5 m du centre des portes (elles ne les ouvrent pas en naissant)
    P.apparition(-42, 1, 0, PI / 2).apparition(-38.5, 0, -4.2, PI / 2).apparition(-38.5, 0, 4.2, PI / 2)
      .apparition(-31.5, 0, -2.6, PI / 2).apparition(-23.2, 0, -8.9, PI / 2).apparition(-23.2, 0, 8.9, PI / 2)
      .apparition(-31, 0, -12.5, PI / 2).apparition(-31, 0, 12.5, PI / 2);

    P.objet('mega', 0, 4.5, 0, false).objet('armure', -20, 4.5, -11.4, true).objet('degats', -6, 2.6, -4.2, true)
      .objet('bouclier', -20, 0, 0, true).objet('vitesse', -38, 0, -12.5, true)
      .objet('sante', -16, 0, -7, true).objet('sante', -31, 0, 7.5, true);
    P.lampe(-36, 8.5, 0, 0.85, 0.92, 1, 14, true).lampe(-41.5, 3.2, 0, 0.6, 0.85, 1, 8, true)
      .lampe(-20, 4.3, -7, 0.9, 0.94, 1, 9, true).lampe(-20, 4.3, 7, 0.9, 0.94, 1, 9, true)
      .lampe(0, 10.5, 0, 0.92, 0.95, 1, 16, false).lampe(-7, 3.6, 0, 1, 0.62, 0.3, 9, true)
      .lampe(-30, 3.2, -13.8, 0.7, 0.9, 1, 12, true).lampe(-10, 3.2, -13.8, 0.7, 0.9, 1, 12, true)
      .lampe(10, 3.2, -13.8, 0.7, 0.9, 1, 12, true).lampe(30, 3.2, -13.8, 0.7, 0.9, 1, 12, true);
    P.horsNav(-44.6, -10.6, -27.7, 10.6, 9.5, true).horsNav(-28, -10.6, -12, 10.6, 4.8, true)
      .horsNav(-12.3, -10.6, 12.3, 10.6, 10, false).horsNav(-40.6, -24.4, 40.6, -14.6, -1.5, true);


    P.mouvant = 2;
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['pont', -30, 2.6, 6, -44, 4.5, -2], ['machines', 30, 2.6, -6, 44, 4.5, 2], ['soute', -10.5, 6.2, 8.5, 4, 2, -4],
      ['coursive', -38, 1.7, -12.5, -10, 2.2, -14], ['quartiers', -27, 1.7, -8, -12, 1.6, -6], ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 18, soleil: [0.3, 0.55, -0.78], couleurSoleil: [0.95, 0.92, 1] };
    return P;
  };
  NOMS_ARENES.push('vaisseau');
