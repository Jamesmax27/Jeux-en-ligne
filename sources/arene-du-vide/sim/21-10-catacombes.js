  // =============================================================================================
  // Catacombes (arène intérieure, version 3) : les catacombes inondées sous une cité antique. Au centre, la
  // grande citerne à colonnes (20 × 20 m, 11 m sous la voûte), où se croisent les galeries ; le canal de
  // l'égout (acide) la traverse d'ouest en est sous un large tablier de pierre, et une corniche fait le tour
  // de la citerne à 4,5 m. L'égout voûté coupe l'arène en deux : quais, ponts au ras de l'eau, arches, et deux
  // ponts hauts qui le franchissent à 4,5 m. Au nord (et au sud par symétrie) : l'ossuaire en gradins, le
  // carrefour des galeries (galerie haute au-dessus du passage du bas), la crypte à balcon, la salle du grand
  // escalier et le caveau inondé en contrebas (flaque d'acide, pierre de gué, porte d'ombre vers la citerne).
  // Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.catacombes = function () {
    var P = new Plan('catacombes', 36, -30);
    // --- sols ----------------------------------------------------------------------------------
    P.bloc(-32, -0.8, -22, -10, 0, -5, M_TERRE, true);                         // ossuaire et carrefour
    P.bloc(-10, -0.8, -22, 10, 0, -10, M_TERRE, true);                         // crypte
    P.bloc(10, -0.8, -22, 19, 0, -5, M_TERRE, true);                           // salle du grand escalier
    P.bloc(-10, -0.8, -10, 10, 0, -1.6, M_PIERRE, true);                       // citerne (moitié nord)
    P.bloc(-32, -0.8, -5, -10, 0, -1.6, M_PIERRE, true);                       // quai nord-ouest
    P.bloc(10, -0.8, -5, 32, 0, -1.6, M_PIERRE, true);                         // quai nord-est
    // --- canal de l'égout (acide), tablier de la citerne, ponts au ras de l'eau ------------------
    P.bloc(-32, -0.8, -1.6, 32, -0.5, 1.6, M_TERRE, false);
    P.danger(-32, -0.5, -1.6, 32, -0.1, 1.6, 1, false);
    P.bloc(-5, -0.35, -1.6, 5, 0, 1.6, M_PIERRE, false);                       // tablier de la citerne
    P.bloc(-26.5, -0.35, -1.6, -23.5, 0, 1.6, M_PIERRE, true);                 // pont bas
    // --- murs extérieurs ------------------------------------------------------------------------
    P.mur(-32.3, -22, 32.3, -22, -2.5, 12, 0.46, [], M_BRIQUE, true);
    P.mur(-32, -22.3, -32, 22.3, -2.5, 12, 0.6, [], M_BRIQUE, true);
    // --- égout : murs (portes, passages sous les ponts hauts), arche, ponts hauts, voûte ---------
    P.mur(-32, -5, -10, -5, 0, 9.5, 0.6, [[5.5, 8.5, 0, 3.4], [14.5, 17.5, 0, 7.9]], M_BRIQUE, true);
    P.mur(10, -5, 32, -5, -2.5, 12, 0.6, [[4.5, 7.5, 2.5, 10.4], [17, 20, 2.5, 5.9]], M_BRIQUE, true);
    P.mur(-21, -4.7, -21, 4.7, 0, 9.5, 0.8, [[0, 3.1, 0, 3.6], [3.1, 6.3, 0, 1.3], [6.3, 9.4, 0, 3.6]], M_BRIQUE, true);
    P.dalle(-17.5, -5.3, -14.5, 5.3, 4.5, 0.4, M_PIERRE, true);                // pont haut
    // --- citerne : murs, corniche, colonnes, voûte et puits de jour -----------------------------
    P.mur(-10, -10, 10, -10, 0, 11.5, 0.6, [[3.5, 6.5, 0, 3.4], [8.5, 11.5, 4.5, 7.9], [13.5, 16.5, 0, 3.4]], M_BRIQUE, true);
    P.mur(-10, -10, -10, 10, 0, 11.5, 0.6, [[5, 15, 0, 9.5], [16, 19, 4.5, 7.9]], M_BRIQUE, true);
    P.dalle(-9.7, -9.7, 9.7, -7, 4.5, 0.4, M_PIERRE, true);                    // corniche nord
    P.dalle(-9.7, -7, -7, 7, 4.5, 0.4, M_PIERRE, true);                        // corniche ouest (au-dessus du canal)
    P.pilier(-5.5, -5.5, 0, 11.5, 1.4, M_PIERRE, true).pilier(5.5, -5.5, 0, 11.5, 1.4, M_PIERRE, true);
    P.pilier(-8.35, 0, -0.5, 4.1, 1.4, M_PIERRE, true);                        // colonne dans le canal
    P.dalle(-10.3, -10.3, 10.3, -1.5, 11.5, 0.6, M_BRIQUE, true);
    P.dalle(-10.3, -1.5, -1.5, 1.5, 11.5, 0.6, M_BRIQUE, true);
    // --- voûtes des salles et de l'égout --------------------------------------------------------
    P.dalle(-32.3, -22.3, -9.7, 0, 9.5, 0.6, M_BRIQUE, true);
    P.dalle(9.7, -22.3, 32.3, 0, 9.5, 0.6, M_BRIQUE, true);
    P.dalle(-10.3, -22.3, 10.3, -10, 9.5, 0.6, M_BRIQUE, true);
    // --- ossuaire en gradins (nord-ouest) -------------------------------------------------------
    P.mur(-19, -22, -19, -5, 0, 9.5, 0.6, [[0.3, 3.3, 4.5, 7.9], [12, 15, 0, 3.4]], M_ROCHE, true);
    P.bloc(-31.7, 0, -21.7, -28.8, 2.25, -11.5, M_PIERRE, true);               // gradin ouest
    P.rampe(-31.7, -11.5, -28.8, -5.3, 0, 2.25, 0, 'z', M_PIERRE, true);       // vers le gradin ouest
    P.rampe(-28.8, -21.7, -21.5, -18.7, 0, 2.25, 4.5, 'x', M_PIERRE, true);    // le long du mur nord
    P.bloc(-21.5, 0, -21.7, -19.3, 4.5, -18.7, M_PIERRE, true);                // palier haut
    // --- carrefour des galeries : galerie haute (bande nord et passerelle vers le pont haut) ----
    P.mur(-10, -22, -10, -10, 0, 9.5, 0.6, [[0.3, 3.3, 4.5, 7.9], [5.5, 8.5, 0, 3.4]], M_ROCHE, true);
    P.dalle(-18.7, -21.7, -10.3, -18.7, 4.5, 0.4, M_PIERRE, true);
    P.dalle(-17.5, -18.7, -14.5, -5.3, 4.5, 0.4, M_PIERRE, true);
    P.bloc(-13.4, 0, -12.2, -11.9, 1.1, -10.2, M_PIERRE, true);                // tombeau
    P.tremplin(-11.55, 0, -8.95, -16, 4.5, -12, true, 1.4);
    // --- crypte à balcon --------------------------------------------------------------------------
    P.mur(10, -22, 10, -10, 0, 9.5, 0.6, [[5.5, 8.5, 0, 3.4]], M_ROCHE, true);
    P.dalle(-9.7, -21.7, 9.7, -18.7, 4.5, 0.4, M_PIERRE, true);                // balcon
    P.dalle(-1.5, -18.7, 1.5, -10.3, 4.5, 0.4, M_PIERRE, true);                // passerelle vers la corniche
    P.bloc(-6.5, 0, -15.2, -4, 1.2, -13.8, M_PIERRE, true).bloc(4, 0, -15.2, 6.5, 1.2, -13.8, M_PIERRE, true);
    // --- salle du grand escalier (nord-est) -----------------------------------------------------
    P.mur(19, -22, 19, -5, -2.5, 12, 0.6, [[13.5, 16.5, 2.5, 5.9]], M_ROCHE, true);
    P.rampe(15.5, -21.7, 18.7, -9, 0, 0, 4.5, 'z', M_PIERRE, true);
    P.dalle(10.3, -9, 18.7, -5.3, 4.5, 0.4, M_PIERRE, true);                   // palier (pont haut, corniche)
    // --- caveau inondé en contrebas (nord-est) : flaque d'acide, pierre de gué ------------------
    P.bloc(19, -3.3, -22, 32, -2.5, -16, M_TERRE, true).bloc(19, -3.3, -12.5, 32, -2.5, -5, M_TERRE, true);
    P.bloc(19, -3.3, -16, 22.5, -2.5, -12.5, M_TERRE, true).bloc(26.5, -3.3, -16, 32, -2.5, -12.5, M_TERRE, true);
    P.bloc(22.5, -3.3, -16, 26.5, -3.0, -12.5, M_TERRE, true);
    P.danger(22.5, -3.0, -16, 26.5, -2.6, -12.5, 1, true);
    P.bloc(23.9, -3.0, -14.85, 25.1, -2.3, -13.65, M_PIERRE, true);            // pierre de gué
    P.rampe(19, -8.5, 26.2, -5.5, -2.5, 0, -2.5, 'x', M_PIERRE, true);
    P.rampe(27, -11.5, 30, -4.7, -2.5, -2.5, 0, 'z', M_PIERRE, true);
    P.bloc(20.2, -2.5, -20.8, 22.2, -1.3, -19.2, M_PIERRE, true);              // tombeau
    P.portail(30.5, -2.5, -20.5, -8, 4.5, 0, 0, true);                    // vers la corniche de la citerne
    P.tremplin(-2.2, 0, -5.4, -2.2, 4.5, -8.4, true, 1.2);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, 0, 0, 3.5, false).zone(-24, 0, -12, 3.2, true);
    P.apparition(-30.25, 2.25, -15.5, PI / 2).apparition(-21, 0, -16.5, -PI * 0.75).apparition(-12.5, 0, -20, PI)
      .apparition(-7, 0, -19.5, PI * 0.9).apparition(7, 0, -19.5, -PI * 0.9).apparition(12.8, 0, -19.5, PI)
      .apparition(21, -2.5, -11, PI / 2).apparition(6, 4.5, -20.2, -PI / 2).apparition(-16, 4.5, -14, PI);
    P.objet('mega', 0, 0, 0, false).objet('armure', 24.5, -2.3, -14.25, true);
    P.objet('sante', -11.5, 0, -16, true).objet('sante', 12.8, 0, -13, true);
    P.objet('degats', -16, 4.5, 0, true).objet('bouclier', -20.4, 4.5, -20.2, true).objet('vitesse', -30.5, 0, -3.2, true);
    P.lampe(0, 10.6, 0, 0.8, 0.85, 0.7, 13, false).lampe(-7.6, 0.4, 0, 0.35, 1, 0.3, 10, true)
      .lampe(-21, 0.4, 0, 0.35, 1, 0.3, 11, true).lampe(-29, 0.4, 0, 0.35, 1, 0.3, 8, true)
      .lampe(-5.5, 3.1, -6.35, 1, 0.55, 0.22, 8, true).lampe(-31.5, 3.6, -8.5, 1, 0.55, 0.22, 9, true)
      .lampe(-24, 7.4, -21.5, 1, 0.55, 0.22, 10, true).lampe(-10.6, 3.2, -7.5, 1, 0.55, 0.22, 8, true)
      .lampe(0, 3.2, -21.5, 1, 0.55, 0.22, 10, true).lampe(10.6, 3.2, -19, 1, 0.55, 0.22, 8, true)
      .lampe(31.5, 1.2, -14, 1, 0.55, 0.22, 10, true).lampe(24.5, -1.8, -14.2, 0.35, 1, 0.3, 11, true)
      .lampe(-16, 8.35, -4.45, 1, 0.55, 0.22, 9, true).lampe(-28.5, 3.2, -4.45, 1, 0.55, 0.22, 8, true)
      .lampe(22.6, 1.6, -21.4, 1, 0.55, 0.22, 9, true).lampe(7.6, 3.2, -10.65, 1, 0.55, 0.22, 9, true);
    P.horsNav(-10.6, -10.6, 10.6, 10.6, 10.5, false).horsNav(-32.6, -22.6, 32.6, -4.4, 8.4, true)
      .horsNav(-32.6, -5.6, -9.6, 5.6, 8.4, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['citerne', 4, 1.8, 6.5, -2.5, 6.5, -4.5], ['egout', -30.5, 1.7, -3.6, -10, 2, 0], ['ossuaire', -20, 1.7, -6, -30, 3, -19],
      ['caveau', 28.5, 1.7, -5.6, 23, -2.5, -16], ['pont', -11.5, 2.2, 3.8, -24, 4, -1], ['crypte', 8.5, 1.7, -11.2, -6, 4.5, -20],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 15, soleil: [0.12, 0.97, 0.2], couleurSoleil: [0.78, 0.82, 0.66] };
    return P;
  };
  NOMS_ARENES.push('catacombes');
