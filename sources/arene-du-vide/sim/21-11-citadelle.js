  // =============================================================================================
  // Citadelle des douves (arène intérieure) : une forteresse en ruine bâtie dans une caverne volcanique.
  // Au centre, la grande salle, posée en pont au-dessus des douves de lave qui coupent la caverne d'est en
  // ouest ; de part et d'autre, deux ponts-levis abaissés. Au nord (et au sud par symétrie), la cour et
  // le donjon d'une équipe : le drapeau est au cœur du donjon, sur une estrade, sous une galerie à 4,5 m
  // (tremplin intérieur, deux portes hautes vers les remparts). Le chemin de ronde longe les murs de la
  // caverne et franchit lui aussi les douves. Trois routes entre les donjons : la grande salle, les
  // ponts-levis, les remparts. Règles : chacun pour soi, équipes, zones, drapeau.
  // =============================================================================================
  DEFS.citadelle = function () {
    var P = new Plan('citadelle', 44, -30);
    // Volée de marches : n marches de 0,9 m le long de l'axe (pas > 0 ou < 0, depuis a0), chacune 0,5 m plus
    // haute que la précédente (la première à hBas + 0,5), sur la largeur [c0, c1] de l'autre axe, depuis y0.
    function marches(axe, a0, pas, n, y0, hBas, c0, c1, m) {
      for (var k = 1; k <= n; k++) {
        var a = a0 + pas * (k - 1), b = a0 + pas * k, haut = hBas + 0.5 * k;
        if (axe === 'x') P.bloc(Math.min(a, b), y0, c0, Math.max(a, b), haut, c1, m, true);
        else P.bloc(c0, y0, Math.min(a, b), c1, haut, Math.max(a, b), m, true);
      }
    }
    // --- sols : cours, douves, grande salle en pont --------------------------------------------
    P.bloc(-30, -3, -38, 30, 0, -4, M_PIERRE, true);                            // cour et basse-cour nord
    P.bloc(-30, -3, -4, 30, -2, 4, M_ROCHE, false);                             // fond des douves
    P.bloc(-12, -0.6, -4, 12, 0, 4, M_PIERRE, false);                           // sol de la grande salle, au-dessus
    // lave des douves (hors des marches de sortie, aux deux bouts de chaque bras)
    P.danger(-27.5, -2, -4, -14.5, -1.6, 4, 0, true).danger(-30, -2, -1.3, -27.5, -1.6, 4, 0, true)
      .danger(-14.5, -2, -4, -12.4, -1.6, 1.3, 0, true);
    marches('z', -1.3, -0.9, 3, -3, -2, -30, -27.5, M_PIERRE);                  // sortie ouest, vers la rive nord
    marches('z', 1.3, 0.9, 3, -3, -2, -14.5, -12.4, M_PIERRE);                  // sortie près de la salle, vers le sud
    // parapets des rives (ouverts en haut des sorties) et ponts-levis abaissés
    P.bloc(-27.5, 0, -4.4, -24.4, 1, -4, M_PIERRE, true).bloc(-18.6, 0, -4.4, -12.4, 1, -4, M_PIERRE, true);
    P.bloc(-30, 0, 4, -24.4, 1, 4.4, M_PIERRE, true).bloc(-18.6, 0, 4, -14.5, 1, 4.4, M_PIERRE, true);
    P.dalle(-24, -4, -19, 4, 0, 0.5, M_TERRE, true);
    P.bloc(-24.4, 0, -4.4, -24, 1, 4.4, M_PIERRE, true).bloc(-19, 0, -4.4, -18.6, 1, 4.4, M_PIERRE, true);
    // --- grande salle : murs à grandes portes, fenêtres sur les douves, piliers, tables, charpente
    P.mur(-12.4, -10, 12.4, -10, 0, 10, 0.8, [[8.4, 16.4, 0, 5.5], [1.6, 4.6, 0, 3.6], [20.2, 23.2, 0, 3.6]], M_PIERRE, true);
    P.mur(-12, -9.6, -12, 9.6, 0, 10, 0.8, [[5.6, 13.6, 1.8, 5.5]], M_PIERRE, true);
    P.pilier(-6, -5.5, 0, 10, 1.2, M_PIERRE, true).pilier(6, -5.5, 0, 10, 1.2, M_PIERRE, true);
    P.bloc(-9.5, 0, -3, -8, 0.9, 3, M_TERRE, true);
    P.dalle(-12.4, -10.4, 12.4, 10.4, 10.6, 0.6, M_TERRE, false);
    // --- donjon nord : murs, toit, galerie à 4,5 m, estrade du drapeau --------------------------
    P.mur(-10.4, -18, 10.4, -18, 0, 10, 0.8, [[7.9, 12.9, 0, 4.2]], M_PIERRE, true);
    P.mur(-10.4, -32, 10.4, -32, 0, 10, 0.8, [], M_PIERRE, true);
    P.mur(-10, -31.6, -10, -18.4, 0, 10, 0.8, [[4.6, 8.6, 0, 3.6], [0.6, 3.1, 4.5, 8]], M_PIERRE, true);
    P.mur(10, -31.6, 10, -18.4, 0, 10, 0.8, [[4.6, 8.6, 0, 3.6], [0.6, 3.1, 4.5, 8]], M_PIERRE, true);
    P.dalle(-10.4, -32.4, 10.4, -17.6, 10.6, 0.6, M_PIERRE, true);
    P.dalle(-9.6, -31.6, 9.6, -28, 4.5, 0.5, M_TERRE, true);                    // galerie nord
    P.dalle(-9.6, -28, -6.4, -18.4, 4.5, 0.5, M_TERRE, true);                   // galerie ouest
    P.dalle(6.4, -28, 9.6, -18.4, 4.5, 0.5, M_TERRE, true);                     // galerie est
    P.bloc(-4, 4.5, -28, 4, 5.5, -27.7, M_TERRE, true);                         // garde-corps
    P.bloc(-2, 0, -27, 2, 0.5, -23, M_OBSIDIENNE, true);                        // estrade du drapeau
    P.tremplin(-4.5, 0, -20.2, -8, 4.5, -21.5, true, 1.5);
    // tremplins au-dessus des douves (un dans chaque sens, de part et d'autre de la grande salle)
    P.tremplin(-15.5, 0, -6.5, -15.5, 0, 6.5, true, 2);
    // passerelles des portes hautes vers le chemin de ronde
    P.dalle(-26.5, -31.5, -10.4, -28.5, 4.5, 0.5, M_TERRE, true).dalle(10.4, -31.5, 26.5, -28.5, 4.5, 0.5, M_TERRE, true);
    // --- chemin de ronde (au-dessus des douves aussi), son escalier, ses parapets ----------------
    P.dalle(-30, -38, -26.5, 38, 4.5, 0.5, M_PIERRE, true);
    P.bloc(-26.5, 4.5, -5, -26.2, 5.6, 5, M_PIERRE, true).bloc(-26.5, 4.5, -27.5, -26.2, 5.5, -20, M_PIERRE, true);
    marches('z', -11, -0.9, 9, 0, 0, -26.5, -24, M_PIERRE);                     // cour ouest → chemin de ronde
    P.bloc(-22.5, 0, -21.4, -19.5, 1.2, -19.6, M_TERRE, true);                  // charrette
    // --- enceinte de la caverne et voûte ------------------------------------------------------------
    P.bloc(-30.6, -3, -38.6, 30.6, 16, -38, M_ROCHE, true);
    P.bloc(-30.6, -3, -38, -30, 16, 38, M_ROCHE, true);
    P.dalle(-30.6, -38.6, 30.6, 38.6, 16.6, 0.6, M_ROCHE, false);
    // --- objectifs, apparitions, bonus, lampes -------------------------------------------------
    P.drapeau(0, 0.5, -25);
    P.zone(0, 0, 0, 3.5, false).zone(-18, 0, -13, 3.5, true);
    P.apparition(4, 0, -20.5, -2.13).apparition(-6, 0, -30, PI / 2).apparition(-20, 0, -25, PI / 2)
      .apparition(20, 0, -25, -PI / 2).apparition(8, 4.5, -24, -PI / 2).apparition(-28.25, 4.5, -22, PI)
      .apparition(5, 0, -35, PI / 2).apparition(17, 0, -15, PI);
    P.objet('mega', 0, 0, 0, false).objet('armure', -28.25, 4.5, 0, true);
    P.objet('degats', -21.5, 0, -8, true).objet('bouclier', 6, 4.5, -30, true).objet('vitesse', 12, 0, -35, true);
    P.objet('sante', -20, 0, -35, true).objet('sante', -9, 0, -7.5, true);
    P.lampe(-21.5, -0.9, 0, 1, 0.42, 0.1, 10, true).lampe(-16, -1.45, -1, 1, 0.42, 0.1, 9, true)
      .lampe(0, 8, -5, 1, 0.7, 0.4, 14, true).lampe(0, 8, -25, 1, 0.68, 0.38, 12, true)
      .lampe(-8, 3.4, -17.41, 1, 0.6, 0.25, 10, true).lampe(8, 3.4, -17.41, 1, 0.6, 0.25, 10, true)
      .lampe(-29.81, 6.8, -12, 1, 0.62, 0.3, 10, true).lampe(-29.81, 6.8, -27, 1, 0.62, 0.3, 9, true)
      .lampe(0, 3.4, -37.81, 1, 0.6, 0.3, 9, true).lampe(-12.59, 3.2, -7, 1, 0.6, 0.28, 10, true)
      .lampe(-10.59, 3.2, -21.5, 1, 0.6, 0.28, 9, true);
    P.horsNav(-30.6, -38.6, 30.6, 38.6, 15, false).horsNav(-10.4, -32.4, 10.4, -17.6, 10, true)
      .horsNav(-12.4, -10.4, 12.4, 10.4, 10, false);
    // vues des photos de contrôle : œil, puis point regardé
    P.vues = [['salle', -10, 1.7, -8.5, 6, 3, 6], ['douves', -28.5, 1.7, -6, -12, -1, 1], ['donjon', 0, 1.7, -11.5, 0, 4, -26],
      ['drapeau', -8, 6.2, -23, 0, 0.5, -25], ['rempart', -28.25, 6.2, -26, -28.25, 4.5, 10], ['pont', -21.5, 1.7, -13, -21.5, 0, 6],
      ['dessus', 0.01, 60, 0.01, 0, 0, 0.02]];
    P.ambiance = { ciel: 16, soleil: [0.3, 0.9, 0.3], couleurSoleil: [0.9, 0.78, 0.68] };
    return P;
  };
  NOMS_ARENES.push('citadelle');
