  // =============================================================================================
  // Crypte (arène intérieure, version 3) : la crypte d'une civilisation disparue, sous la surface d'une lune.
  // Au centre, la nef voûtée (42 × 20 m, 12 m sous la voûte) et ses douze piliers de marbre, avec deux
  // tribunes à 4,5 m reliées par un pont de pierre ; aux deux bouts, une abside où veille une grande statue.
  // Au nord (et au sud par symétrie) : le dédale des caveaux sur deux niveaux (caveaux bas et couloir des
  // tombeaux en bas, trois salles en haut), un escalier en colimaçon dans une tour d'angle, une oubliette, et
  // un téléporteur de l'abside vers l'étage à l'autre bout. Aucun élément mobile ni zone dangereuse.
  // Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.crypte = function () {
    var P = new Plan('crypte', 34, -30);
    // --- sols ----------------------------------------------------------------------------------
    P.bloc(-21, -0.8, -10, 21, 0, 0, M_MARBRE, true);                          // nef
    P.bloc(-21, -0.8, -23.5, 21, 0, -10, M_PIERRE, true);                      // caveaux
    P.bloc(-28, -0.8, -6, -21, 0, 6, M_MARBRE, true);                          // abside
    P.bloc(-31, -0.8, -23.5, -21, 0, -13.5, M_PIERRE, true);                   // tour
    // --- nef : piliers, tribune, pont, voûte à fentes ------------------------------------------
    var px = [-16, -9.5, -3, 3, 9.5, 16];
    for (var i = 0; i < px.length; i++) P.pilier(px[i], -5.9, 0, 12, 1.8, M_MARBRE, true);
    // mur des caveaux bas (portes vers W2, C, E1) et mur de l'étage (ouvertures sur la tribune)
    P.mur(-21, -10, 21, -10, 0, 4.0, 0.6, [[11.6, 14.4, 0, 4], [19.7, 22.3, 0, 4], [36.2, 39, 0, 4]], M_ROCHE, true);
    P.mur(-21, -10, 21, -10, 4.5, 8.1, 0.6, [[5.5, 8, 0, 3.4], [14.4, 16.9, 0, 3.4], [33.5, 36, 0, 3.4]], M_ROCHE, true);
    // bout de la nef : grande arche vers l'abside
    P.mur(-21, -10.3, -21, 10.3, 0, 12.6, 0.6, [[5.9, 14.7, 0, 9.5]], M_ROCHE, true);
    // dalle à 4,5 m : tribune (au-dessus du bas-côté) et sol de l'étage des caveaux, percée de l'oubliette
    P.dalle(-21, -14.6, 21, -5, 4.5, 0.5, M_PIERRE, true);
    P.dalle(-21, -23.5, 21, -17, 4.5, 0.5, M_PIERRE, true);
    P.dalle(-21, -17, -18, -14.6, 4.5, 0.5, M_PIERRE, true);
    P.dalle(-15.6, -17, 21, -14.6, 4.5, 0.5, M_PIERRE, true);
    // balustrades de la tribune (ouvertes ailleurs pour sauter dans la nef)
    P.bloc(-8.6, 4.5, -5.3, -3.9, 5.4, -5.0, M_MARBRE, true).bloc(3.9, 4.5, -5.3, 8.6, 5.4, -5.0, M_MARBRE, true);
    P.dalle(-1.6, -5, 1.6, 5, 4.5, 0.5, M_MARBRE, false);                       // pont
    // tombeaux au bord de la zone centrale
    P.bloc(-5.4, 0, -1.3, -4.2, 1.0, 1.3, M_OBSIDIENNE, true);
    // voûte : quatre fentes transversales laissent passer la lumière de la lune
    P.dalle(-5.6, -10.3, 5.6, 10.3, 12.6, 0.6, M_ROCHE, false);
    P.dalle(-12.1, -10.3, -7.2, 10.3, 12.6, 0.6, M_ROCHE, true);
    P.dalle(-21.3, -10.3, -13.7, 10.3, 12.6, 0.6, M_ROCHE, true);
    // --- abside : estrade et statue ------------------------------------------------------------
    P.mur(-28, -6.3, -28, 6.3, 0, 10.6, 0.6, [], M_ROCHE, true);
    P.mur(-28.3, -6, -20.7, -6, 0, 10.6, 0.6, [], M_ROCHE, true).mur(-28.3, 6, -20.7, 6, 0, 10.6, 0.6, [], M_ROCHE, true);
    P.dalle(-28.3, -6.3, -20.7, 6.3, 10.6, 0.6, M_ROCHE, true);
    P.bloc(-27.7, 0, -2.5, -23.5, 1.2, 2.5, M_OBSIDIENNE, true);                // estrade
    P.bloc(-27.4, 1.2, -1.2, -25.6, 5.0, 1.2, M_OBSIDIENNE, true);              // cœur de la statue (le haut n'est qu'un décor)
    // --- caveaux : enceinte, toit ---------------------------------------------------------------
    P.mur(-31.3, -23.5, 21.3, -23.5, 0, 9.1, 0.5, [], M_ROCHE, true);
    P.mur(21, -23.5, 21, -10, 0, 9.1, 0.6, [], M_ROCHE, true);
    P.mur(-21, -13.5, -21, -10, 0, 9.1, 0.6, [], M_ROCHE, true);
    P.dalle(-21.3, -23.75, 21.3, -10.3, 9.1, 0.6, M_ROCHE, true);
    // niveau bas (sol 0, plafond 4) : caveaux W1 (zone), W2, C (central), E2, E1 et couloir des tombeaux
    P.mur(-21, -20, -4, -20, 0, 4.0, 0.6, [[1.5, 4, 0, 4]], M_ROCHE, true);
    P.mur(4, -20, 21, -20, 0, 4.0, 0.6, [[12.5, 15, 0, 4]], M_ROCHE, true);
    P.mur(-12, -20, -12, -10, 0, 4.0, 0.6, [[3.2, 5.8, 0, 4]], M_ROCHE, true);
    P.mur(-4, -23.5, -4, -10, 0, 4.0, 0.6, [[0.6, 2.9, 0, 4], [9.9, 12.5, 0, 4]], M_ROCHE, true);
    P.mur(4, -23.5, 4, -10, 0, 4.0, 0.6, [[0.6, 2.9, 0, 4], [5, 7.6, 0, 4]], M_ROCHE, true);
    P.mur(12, -20, 12, -10, 0, 4.0, 0.6, [[6.6, 9.2, 0, 4]], M_ROCHE, true);
    // sarcophages et tombeaux (couverts)
    P.bloc(-15, 0, -19.4, -12.6, 1.1, -18.2, M_OBSIDIENNE, true);              // W1, au bord de la zone
    P.bloc(-8.6, 0, -17.5, -7.4, 1.1, -15, M_OBSIDIENNE, true);                // W2
    P.bloc(-1.5, 0, -18.5, 1.5, 1.3, -15, M_OBSIDIENNE, true);                 // grand tombeau de C
    P.bloc(7.4, 0, -14, 8.6, 1.1, -11.5, M_OBSIDIENNE, true);                  // E2
    P.bloc(18.6, 0, -17, 20.4, 1.1, -14.6, M_OBSIDIENNE, true);                // E1
    // niveau haut (sol 4,5, plafond 8,5) : salles UW, UC, UE
    P.mur(-8, -23.5, -8, -10, 4.5, 4.0, 0.6, [[0.9, 3.4, 0, 4], [8.5, 11, 0, 4]], M_ROCHE, true);
    P.mur(8, -23.5, 8, -10, 4.5, 4.0, 0.6, [[3, 5.5, 0, 4], [9.5, 12, 0, 4]], M_ROCHE, true);
    P.bloc(-13.2, 4.5, -21.5, -12, 5.6, -19, M_OBSIDIENNE, true);              // UW
    P.bloc(-1.8, 4.5, -18.2, 1.8, 5.8, -16.4, M_OBSIDIENNE, true);             // UC
    P.bloc(10, 4.5, -14.2, 11.2, 5.6, -11.8, M_OBSIDIENNE, true);              // UE
    // colonnes des salles hautes (couverts, elles coupent les vues)
    P.pilier(-11.5, -16.5, 4.5, 8.5, 1.4, M_MARBRE, true).pilier(-18.5, -12.5, 4.5, 8.5, 1.4, M_MARBRE, true);
    P.pilier(-4, -13.2, 4.5, 8.5, 1.4, M_MARBRE, true).pilier(4, -13.2, 4.5, 8.5, 1.4, M_MARBRE, true).pilier(17.5, -15.5, 4.5, 8.5, 1.4, M_MARBRE, true);
    // --- tour de l'escalier en colimaçon (un tour complet, du sol à 4,5 m, autour d'un noyau) ----
    P.mur(-31, -23.75, -31, -13.2, 0, 9.1, 0.6, [], M_ROCHE, true);
    P.mur(-31.3, -13.5, -20.7, -13.5, 0, 9.1, 0.6, [], M_ROCHE, true);
    P.bloc(-21.3, 0, -20.95, -20.7, 9.1, -13.5, M_ROCHE, true);                // mur est, portes en bas et en haut
    P.bloc(-21.3, 3.4, -23.5, -20.7, 4.5, -20.95, M_ROCHE, true);
    P.bloc(-21.3, 7.9, -23.5, -20.7, 9.1, -20.95, M_ROCHE, true);
    P.dalle(-31.3, -23.75, -20.7, -13.2, 9.1, 0.6, M_ROCHE, true);
    P.bloc(-28.4, 0, -20.95, -23.6, 9.1, -16.1, M_ROCHE, true);                // noyau
    P.rampe(-23.6, -20.95, -21.3, -16.1, 0, 0, 1.125, 'z', M_PIERRE, true);    // volée 1 (est, vers le sud)
    P.bloc(-23.6, 0, -16.1, -21.3, 1.125, -13.8, M_PIERRE, true);
    P.rampe(-28.4, -16.1, -23.6, -13.8, 0, 2.25, 1.125, 'x', M_PIERRE, true);  // volée 2 (sud, vers l'ouest)
    P.bloc(-30.7, 0, -16.1, -28.4, 2.25, -13.8, M_PIERRE, true);
    P.rampe(-30.7, -20.95, -28.4, -16.1, 0, 3.375, 2.25, 'z', M_PIERRE, true); // volée 3 (ouest, vers le nord)
    P.bloc(-30.7, 0, -23.25, -28.4, 3.375, -20.95, M_PIERRE, true);
    P.rampe(-28.4, -23.25, -23.6, -20.95, 0, 3.375, 4.5, 'x', M_PIERRE, true); // volée 4 (nord, vers l'est)
    P.dalle(-23.6, -23.25, -20.7, -20.95, 4.5, 0.4, M_PIERRE, true);           // palier du haut
    // --- passages : tremplin vers la tribune, téléporteur d'un bout à l'autre ------------------
    P.tremplin(-12.75, 0, -1.5, -12.75, 4.5, -7.8, true, 1.5);
    P.portail(-26.3, 0, 4.3, 16.5, 4.5, -19, -PI / 2, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(-16.5, 0, -15, 3.5, true);
    P.apparition(-23.5, 0, -4, PI / 2).apparition(-12, 0, -21.8, PI / 2).apparition(-8, 0, -13, PI)
      .apparition(-2, 0, -21.5, PI).apparition(-18, 4.5, -21, PI / 2).apparition(-19.5, 4.5, -7.5, PI / 2)
      .apparition(12, 4.5, -21.5, -PI / 2);
    P.objet('mega', 0, 4.5, 0, false).objet('armure', -24.2, 1.2, 0, true);
    P.objet('sante', -5.2, 0, -19, true).objet('sante', 19.5, 4.5, -12, true);
    P.objet('degats', -5, 4.5, -21.5, true).objet('bouclier', 2.5, 0, -12, true).objet('vitesse', 19.5, 4.5, -7.5, true);
    P.lampe(0, 10.8, 0, 0.55, 0.68, 1, 20, false)
      .lampe(-3, 3.0, -4.75, 1, 0.6, 0.28, 9, true).lampe(-16, 3.0, -4.75, 1, 0.6, 0.28, 9, true)
      .lampe(-24.6, 6.9, 0, 0.62, 0.72, 1, 11, true).lampe(-16.5, 3.2, -10.55, 1, 0.58, 0.26, 8, true)
      .lampe(-3.45, 3.0, -21, 1, 0.6, 0.3, 7, true).lampe(-20.45, 7.0, -17, 1, 0.6, 0.3, 10, true)
      .lampe(20.45, 7.0, -17, 0.55, 0.68, 1, 10, true).lampe(-26, 7.6, -15.85, 1, 0.6, 0.3, 9, true)
      .lampe(8, 3.2, -10.55, 1, 0.58, 0.26, 8, true).lampe(0, 7.6, -22.95, 1, 0.6, 0.3, 9, true);
    P.horsNav(-21.6, -10.6, 21.6, 10.6, 11.5, false).horsNav(-21.6, -24.1, 21.6, -10.3, 8.4, true)
      .horsNav(-31.6, -24.1, -20.4, -12.9, 8.4, true).horsNav(-28.6, -6.6, -20.4, 6.6, 9.5, true)
      .horsNav(-27.8, -1.6, -25.2, 1.6, 4, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['nef', -19.5, 6.6, 8.5, 6, 2.5, -3], ['pont', 0, 6.3, 4.2, -18, 3, -1], ['statue', -13, 1.7, 3, -27, 5, 0],
      ['caveau', -13.2, 1.7, -11.2, -19.5, 0.8, -18.5], ['etage', -9, 6.3, -11.5, -19.5, 5, -21],
      ['escalier', -22.3, 1.7, -22.9, -24, 2.5, -15], ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 13, soleil: [0.32, 0.92, 0.22], couleurSoleil: [0.5, 0.62, 0.95] };
    return P;
  };
  NOMS_ARENES.push('crypte');
