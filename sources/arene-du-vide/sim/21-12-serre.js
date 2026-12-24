  // =============================================================================================
  // Serre (arène intérieure, version 3) : la grande serre botanique d'une station. Au centre, la nef
  // (22 × 22 m, 15 m sous la verrière) et son arbre géant à quatre troncs, posé dans un bassin ; une
  // plate-forme en anneau à 4,5 m entoure sa canopée, reliée aux quatre bras par des passerelles dorées.
  // À l'ouest (et à l'est) : le bras des cultures, ses bacs, ses colonnes de culture et sa rampe vers la
  // passerelle ; au nord (et au sud) : le bras des réservoirs, son canal et ses deux cuves d'algues ;
  // entre les deux, la salle des semences (graine-mère sous verre, étagères de capsules), reliée par deux
  // couloirs, et son téléporteur vers la passerelle d'en face. Aucun élément mobile ni zone dangereuse.
  // Règles : chacun pour soi, équipes, zones (pas de drapeau).
  // =============================================================================================
  DEFS.serre = function () {
    var P = new Plan('serre', 38, -30);
    // --- nef (22 × 22) : sol de marbre, bassin au pied de l'arbre (8 × 8, 0,5 m de fond) ----------
    P.bloc(-11, -0.6, -11, 11, 0, -4, M_MARBRE, true);
    P.bloc(-11, -0.6, -4, -4, 0, 4, M_MARBRE, true);
    P.bloc(-4, -1.1, -4, 4, -0.5, 4, M_VERRE, false);                         // fond du bassin
    // murs de la nef (15 m) : grandes ouvertures vers les bras (0 à 9 m)
    P.mur(-11.3, -11, 11.3, -11, 0, 15, 0.6, [[4.3, 18.3, 0, 9]], M_MARBRE, true);
    P.mur(-11, -11.3, -11, 11.3, 0, 15, 0.6, [[5.3, 17.3, 0, 9]], M_MARBRE, true);
    // verrière : couronne de toit autour d'une grande ouverture sur le ciel
    P.dalle(-11.3, -11.3, 11.3, -7, 15.6, 0.6, M_OR, true);
    P.dalle(-11.3, -7, -7, 7, 15.6, 0.6, M_OR, true);
    // arbre géant : quatre troncs aux coins du bassin
    P.pilier(-4, -4, -1.1, 12, 1.4, M_SOMBRE, true).pilier(4, -4, -1.1, 12, 1.4, M_SOMBRE, true);
    // plate-forme de la canopée à 4,5 m (anneau autour d'un puits au-dessus du bassin)
    P.dalle(-6.5, -6.5, 6.5, -2.5, 4.5, 0.4, M_OR, true);
    P.dalle(-6.5, -2.5, -2.5, 2.5, 4.5, 0.4, M_OR, true);
    // passerelle vers le nord (et le sud) : elle avance de 3 m dans le bras des réservoirs
    P.dalle(-1.25, -14, 1.25, -6.5, 4.5, 0.4, M_OR, true);
    // tremplins des coins de la nef vers la plate-forme
    P.tremplin(-8.5, 0, -8.5, -5.6, 4.5, -3.6, true).tremplin(8.5, 0, -8.5, 5.6, 4.5, -3.6, true);
    // --- bras des cultures (ouest, 19 × 12) : bacs, colonnes de culture, rampe et passerelle -------
    P.bloc(-30, -0.6, -6, -11, 0, 6, M_MARBRE, true);
    P.mur(-30.3, -6, -11, -6, 0, 10, 0.6, [[8.3, 12.3, 0, 3.6]], M_MARBRE, true);   // porte du couloir des semences
    P.mur(-30.3, 6, -11, 6, 0, 10, 0.6, [], M_MARBRE, true);
    P.mur(-30, -6.3, -30, 6.3, 0, 10, 0.6, [[1.3, 11.3, 7.6, 9.4]], M_MARBRE, true);  // baie haute sur l'espace
    P.dalle(-30.3, -6.3, -11, -2, 10.6, 0.6, M_OR, true);                       // toit, verrière au milieu
    P.dalle(-30.3, 2, -11, 6.3, 10.6, 0.6, M_OR, true);
    P.rampe(-29.7, -1.25, -19.7, 1.25, 0, 0, 4.5, 'x', M_OR, true);
    P.dalle(-19.7, -1.25, -6.5, 1.25, 4.5, 0.4, M_OR, true);                    // passerelle jusqu'à l'anneau
    P.bloc(-17, 0, -5.7, -13, 0.9, -3.9, M_TERRE, true).bloc(-17, 0, 3.9, -13, 0.9, 5.7, M_TERRE, true);  // bacs
    P.pilier(-25, -3.5, 0, 10, 1.4, M_MARBRE, true).pilier(-25, 3.5, 0, 10, 1.4, M_MARBRE, true);        // colonnes
    // --- couloir des cultures vers la salle des semences --------------------------------------
    P.bloc(-22, -0.6, -14, -18, 0, -6, M_MARBRE, true);
    P.mur(-22.3, -14, -22.3, -6, 0, 3.8, 0.6, [], M_MARBRE, true).mur(-17.7, -14, -17.7, -6, 0, 3.8, 0.6, [], M_MARBRE, true);
    P.dalle(-22.6, -14, -17.4, -6, 4.4, 0.6, M_SOMBRE, true);
    // --- bras des réservoirs (nord, 14 × 19) : canal, cuves d'algues ---------------------------
    P.bloc(-7, -0.6, -30, -1.5, 0, -11, M_MARBRE, true).bloc(1.5, -0.6, -30, 7, 0, -11, M_MARBRE, true);
    P.bloc(-1.5, -0.6, -30, 1.5, 0, -28, M_MARBRE, true);
    P.bloc(-1.5, -1.1, -28, 1.5, -0.5, -11, M_VERRE, true);                    // fond du canal
    P.mur(-7, -30.3, -7, -11, 0, 9, 0.6, [[8.3, 12.3, 0, 3.6]], M_MARBRE, true);    // porte du couloir des semences
    P.mur(7, -30.3, 7, -11, 0, 9, 0.6, [], M_MARBRE, true);
    P.mur(-7.3, -30, 7.3, -30, 0, 9, 0.6, [[2.3, 12.3, 7.2, 8.6]], M_MARBRE, true);  // baie haute sur l'espace
    P.dalle(-7.3, -30.3, 7.3, -11, 9.6, 0.6, M_SOMBRE, true);
    P.pilier(-4.2, -16, 0, 9, 2.6, M_VERRE, true).pilier(4.2, -24, 0, 9, 2.6, M_VERRE, true);           // cuves
    P.tremplin(0, -0.5, -25, 0, 4.5, -12.5, true, 2);
    // --- couloir des réservoirs vers la salle des semences ------------------------------------
    P.bloc(-14, -0.6, -22, -7, 0, -18, M_MARBRE, true);
    P.mur(-14, -22.3, -7, -22.3, 0, 3.8, 0.6, [], M_MARBRE, true).mur(-14, -17.7, -7, -17.7, 0, 3.8, 0.6, [], M_MARBRE, true);
    P.dalle(-14, -22.6, -7, -17.4, 4.4, 0.6, M_SOMBRE, true);
    // --- salle des semences (nord-ouest, 13 × 13) : graine-mère, caisses, téléporteur -----------
    P.bloc(-27, -0.6, -27, -14, 0, -14, M_MARBRE, true);
    P.mur(-27.3, -27, -13.7, -27, 0, 6.5, 0.6, [], M_MARBRE, true);
    P.mur(-27, -27.3, -27, -13.7, 0, 6.5, 0.6, [], M_MARBRE, true);
    P.mur(-27.3, -14, -13.7, -14, 0, 6.5, 0.6, [[5.3, 9.3, 0, 3.6]], M_MARBRE, true);
    P.mur(-14, -27.3, -14, -13.7, 0, 6.5, 0.6, [[5.3, 9.3, 0, 3.6]], M_MARBRE, true);
    P.dalle(-27.3, -27.3, -13.7, -13.7, 7.1, 0.6, M_SOMBRE, true);
    P.pilier(-20.5, -20.5, 0, 6.5, 2.4, M_VERRE, true);                         // graine-mère sous verre
    P.pilier(-25.2, -21, 0, 1.2, 1.4, M_CUIVRE, true).pilier(-16.5, -16.5, 0, 1.2, 1.4, M_CUIVRE, true);  // caisses
    P.portail(-24.5, 0, -24.5, 16, 4.5, 0, -PI / 2, true);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.zone(0, -0.5, 0, 3.5, false).zone(0, -0.5, -20, 3.5, true);
    P.apparition(-27, 0, -4.9, PI / 2).apparition(-27, 0, 4.9, PI / 2)
.apparition(-15, 0, -2.2, PI / 2)

      .apparition(-25, 0, -17, PI * 0.75).apparition(-17, 0, -25, PI * 0.75)
      .apparition(-5, 0, -28, PI).apparition(5, 0, -28, PI).apparition(-10, 0, -20, PI / 2);
    P.objet('mega', 0, -0.5, 0, false).objet('armure', -20.5, 0, -25.5, true).objet('degats', 0, 4.5, -4.5, true)
      .objet('bouclier', 0, 0, -28.8, true).objet('vitesse', -16, 4.5, 0, true)
      .objet('sante', -20, 0, -10, true).objet('sante', -4.2, 0, -21, true);
    P.lampe(0, 13, 0, 1, 0.85, 0.55, 20, false).lampe(0, 0.3, 0, 0.35, 1, 0.8, 8, false)
      .lampe(-3, 8.6, -3, 0.8, 0.5, 1, 10, true).lampe(-20, 8, 0, 1, 0.84, 0.58, 14, true)
      .lampe(0, 7.5, -20, 0.35, 0.95, 0.85, 14, true).lampe(-20.5, 5.4, -20.5, 0.75, 0.45, 1, 11, true)
      .lampe(-20, 3.2, -10, 0.82, 0.6, 1, 6, true).lampe(-10.5, 3.2, -20, 0.82, 0.6, 1, 6, true);
    P.horsNav(-11.6, -11.6, 11.6, 11.6, 9, false).horsNav(-30.6, -6.6, -10.7, 6.6, 9.5, true)
      .horsNav(-7.6, -30.6, 7.6, -10.7, 8.5, true).horsNav(-27.6, -27.6, -13.4, -13.4, 6, true)
      .horsNav(-22.6, -14.3, -17.4, -5.4, 3.6, true).horsNav(-14.3, -22.6, -6.4, -17.4, 3.6, true);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['nef', -9, 6.5, 9, 2, 3, -3], ['canopee', 0, 6.15, 5.5, 0, 5, -10], ['cultures', -28.5, 1.7, -4.5, -12, 3, 0],
      ['reservoirs', 5.5, 1.7, -28.5, -2, 2, -12], ['semences', -15.2, 1.7, -15.2, -25, 1.5, -25], ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 17, soleil: [-0.32, 0.86, -0.4], couleurSoleil: [1, 0.84, 0.55] };
    return P;
  };
  NOMS_ARENES.push('serre');
