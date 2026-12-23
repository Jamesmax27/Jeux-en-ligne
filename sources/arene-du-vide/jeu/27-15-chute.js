  // =============================================================================================
  // Chute : ambiance (n° 20, nuit d'espace, néons ambrés, cristaux bleus), décor de la station minière
  // (corps de l'astéroïde, rochers sur les remparts du cratère, veines de cristal, rocher porté par un
  // émetteur, foreuses suspendues, galerie boisée de métal, cargo amarré devant les baies) et la planète
  // qui approche (MOUVANTS[3]).
  // La planète grossit avec l'avancée du match : temps écoulé, ou meilleur score rapporté à la limite (un
  // match court la voit aussi approcher). Dans la dernière minute, ou près de la limite, l'astéroïde entre
  // dans son atmosphère : ciel orangé, éclats de plasma au-dessus du cratère, braises qui y retombent.
  // Sans état (menus, photos) : un cycle de 150 s.
  // =============================================================================================
  AMBIANCES[20] = { // astéroïde minier : nuit d'espace, néons ambrés, cristaux bleus, planète océan
    neon: [1, 0.6, 0.24], energie: [0.45, 0.8, 1], neb1: [0.05, 0.08, 0.17], neb2: [0.16, 0.08, 0.2], nebForce: 0.24,
    cielHaut: [0.006, 0.008, 0.017], cielBas: [0.03, 0.04, 0.07], brume: [0.05, 0.06, 0.09], densiteBrume: 0.0026,
    ambCiel: [0.42, 0.48, 0.62], ambSol: [0.3, 0.25, 0.22],
    astres: [[0.42, 0.86, 0.28, 0.26, 0, [0.2, 0.44, 0.84], [0.84, 0.92, 1]], [-0.55, 0.5, -0.66, 0.035, 1, [0.78, 0.76, 0.72], [0.4, 0.38, 0.36]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.chute = { roche: [0.3, 0.27, 0.26], corps: true };

  DECORS.chute = function (D) {
    const { g, h } = D, ambre = D.amb.neon, cristal = D.amb.energie;
    const jaune = [0.95, 0.72, 0.12], noir = [0.08, 0.08, 0.09], rouille = [0.4, 0.26, 0.17];
    interieur(D, { toits: ['sombre'], murs: [], lumiere: [1, 0.8, 0.55], sansEcrans: true, sansTuyaux: true, sansPlinthes: true });

    // Veine de cristal qui monte sur une face de mur : (x, z) au pied, normale (nx, nz) vers la salle,
    // de y0 à y1, dérive le long du mur bornée à ±derive autour du départ.
    function veine(x, z, nx, nz, y0, y1, derive) {
      const tx = -nz, tz = nx;
      let u = 0, y = y0;
      peint(g, cristal, 0.9);
      while (y < y1) {
        const pas = h.entre(0.5, 1.1), du = h.entre(-0.55, 0.55);
        const u2 = borne(u + du, -derive, derive), y2 = Math.min(y1, y + pas), w = h.entre(0.04, 0.08);
        g.segment([x + tx * u + nx * 0.2, y, z + tz * u + nz * 0.2], [x + tx * u2 + nx * 0.2, y2, z + tz * u2 + nz * 0.2], w, w * 0.8, 3);
        if (h() < 0.3) {
          // petit cristal qui perce la roche (0,3 m au plus)
          const cx = x + tx * u2, cz = z + tz * u2;
          g.pointe([cx + nx * 0.05, y2, cz + nz * 0.05], [cx + nx * 0.3, y2 + h.entre(0.15, 0.35), cz + nz * 0.3], h.entre(0.06, 0.1), 4);
        }
        if (h() < 0.18) g.lueur(x + tx * u2 + nx * 0.3, y2, z + tz * u2 + nz * 0.3, 1.1, cristal[0], cristal[1], cristal[2], 0.35);
        u = u2; y = y2;
      }
      g.emissif(0);
    }
    // Amas de cristaux au pied d'un mur, dans un coin du cratère.
    function amas(x, z, nx, nz, n) {
      peint(g, cristal, 0.55);
      for (let i = 0; i < n; i++) {
        const tx = -nz, tz = nx, o = h.entre(-0.5, 0.5), px = x + tx * o + nx * 0.08, pz = z + tz * o + nz * 0.08, l = h.entre(0.35, 0.9);
        g.pointe([px, 0, pz], [px + nx * h.entre(0.05, 0.22), l, pz + nz * h.entre(0.05, 0.22)], h.entre(0.08, 0.16), 5);
      }
      g.lueur(x + nx * 0.3, 0.4, z + nz * 0.3, 1.6, cristal[0], cristal[1], cristal[2], 0.4);
      g.emissif(0);
    }

    // --- Corps de l'astéroïde : sol de la surface autour de la station, puis flancs qui se referment sous elle.
    const rect = (a) => Math.min(37.5 / Math.max(1e-3, Math.abs(Math.cos(a))), 21.5 / Math.max(1e-3, Math.abs(Math.sin(a))));
    rocheTournee(g, [[0, 0.01, -0.35], [1, -1.2, -0.35], [1, 5, -0.8], [1, 14, -3.2], [1, 24, -9], [0.9, 24, -18], [0.6, 14, -27], [0.25, 5, -33], [0, 0.5, -36]],
      rect, 56, [0.26, 0.23, 0.22], 1.3, 9);

    // --- Rocher qui flotte au-dessus de la zone centrale : roche bosselée dessous, émetteur qui le porte.
    matiereDe(g, 'roche', [0.31, 0.27, 0.26]);
    g.bruit(0.12);
    g.pousser(); g.deplacer(0, 6.92, 0); g.ellipsoide(1.9, 1.1, 1.9, 16, 4, -1, 0); g.depiler();
    g.bruit(0);
    matiereDe(g, 'metal', [0.24, 0.25, 0.28]);
    g.pousser(); g.deplacer(0, 5.7, 0); g.cylindre(0.95, 0.85, 0.1, 18); g.depiler();
    peint(g, cristal, 1);
    g.pousser(); g.deplacer(0, 5.695, 0); g.cylindre(0.62, 0.62, 0.03, 18); g.depiler();
    g.lueur(0, 5.5, 0, 2.6, cristal[0], cristal[1], cristal[2], 0.45);
    g.emissif(0);

    // --- Pont de convoyeur au-dessus du cratère (bien plus haut que les sauts) ---------------------
    // tracé une fois dans chaque moitié par doubler : deux ponts en z = ±6
    doubler(D, () => {
      matiereDe(g, 'metal', [0.3, 0.29, 0.3]);
      for (const [y0, y1] of [[15.2, 15.45], [16.15, 16.4]]) for (const z of [5.55, 6.45]) boiteEn(g, -13.4, y0, z - 0.1, 13.4, y1, z + 0.1);
      for (let x = -12; x < 12; x += 2) {
        for (const z of [5.55, 6.45]) { g.segment([x, 15.4, z], [x + 1, 16.2, z], 0.06, 0.06, 4); g.segment([x + 1, 16.2, z], [x + 2, 15.4, z], 0.06, 0.06, 4); }
        boiteEn(g, x - 0.06, 15.2, 5.55, x + 0.06, 15.32, 6.45);
      }
      // tapis et blocs de minerai qui y attendent
      matiereDe(g, 'metal', [0.12, 0.12, 0.13]);
      boiteEn(g, -13.4, 15.45, 5.65, 13.4, 15.55, 6.35);
      for (let i = 0; i < 9; i++) rocher(g, -11 + i * 2.6 + h.entre(-0.4, 0.4), 15.7, 6, h.entre(0.25, 0.45), h.entre(0.18, 0.3), h.entre(0.25, 0.35), [0.34, 0.3, 0.3], 0.06);
      peint(g, cristal, 0.7);
      for (let i = 0; i < 4; i++) { const x = -9 + i * 5.3; g.pointe([x, 15.55, 6], [x + 0.1, 16.1, 6.05], 0.14, 4); }
      g.emissif(0);
      // projecteurs sur les angles du cratère, tournés vers le centre
      for (const [cx, cz] of [[12.2, 12.2], [12.2, -12.2]]) {
        matiereDe(g, 'metal', [0.26, 0.26, 0.28]);
        g.pousser(); g.deplacer(cx, 13, cz); g.cylindre(0.24, 0.16, 4.6, 8); g.depiler();
        const sx = -Math.sign(cx) * 0.55, sz = -Math.sign(cz) * 0.55;
        g.pousser(); g.deplacer(cx + sx, 17.5, cz + sz); g.tournerY(Math.atan2(-cx, -cz)); g.tournerX(-0.6); g.boite(0.9, 0.55, 0.5); g.depiler();
        peint(g, [1, 0.94, 0.82], 1);
        g.pousser(); g.deplacer(cx + sx * 1.45, 17.3, cz + sz * 1.45); g.sphere(0.2, 8, 4); g.depiler();
        g.lueur(cx + sx * 1.6, 17.2, cz + sz * 1.6, 3.2, 1, 0.92, 0.8, 0.45);
        peint(g, [1, 0.15, 0.1], 1);
        g.pousser(); g.deplacer(cx, 17.7, cz); g.sphere(0.1, 6, 4); g.depiler();
        g.lueur(cx, 17.8, cz, 0.9, 1, 0.2, 0.12, 0.5);
        g.emissif(0);
      }
    });

    doubler(D, () => {
      // --- Remparts du cratère : rochers posés sur leur dessus (ils dépassent à peine vers l'intérieur) ---
      for (let i = 0; i < 7; i++) {
        const z = -9.6 + i * 3.25 + h.entre(-0.6, 0.6);
        rocher(g, 12.8 + h.entre(0, 0.4), h.entre(13.2, 13.6), z, h.entre(1.0, 1.6), h.entre(0.7, 1.6), h.entre(1.1, 1.8), [0.29, 0.25, 0.24], 0.3);
      }
      for (let i = 0; i < 8; i++) {
        const x = -11 + i * 3.1 + h.entre(-0.6, 0.6);
        rocher(g, x, h.entre(13.2, 13.6), 12.8 + h.entre(0, 0.4), h.entre(1.1, 1.8), h.entre(0.7, 1.6), h.entre(1.0, 1.6), [0.29, 0.25, 0.24], 0.3);
      }
      // dessus des salles enterrées : bosses de roche (on ne les voit que d'en haut)
      matiereDe(g, 'roche', [0.27, 0.24, 0.23]);
      g.bruit(0.5);
      g.pousser(); g.deplacer(24.5, 11.15, 0); g.ellipsoide(12.4, 2.2, 13.6, 16, 4, 0, 1); g.depiler();
      g.pousser(); g.deplacer(12, 9.85, 16.3); g.ellipsoide(24.2, 1.8, 3.6, 18, 3, 0, 1); g.depiler();
      g.bruit(0);

      // --- Cratère : veines de cristal au sol et sur les murs, amas dans les angles -------------------
      const libre = (x, z) => Math.abs(x) < 10.6 && Math.abs(z) < 7.3 && !(x < -8 && z > 0.8) && !(x > 8 && z < -0.8)
        && !(x > 3.5 && x < 6.9 && z > -4.9 && z < -1.1) && !(x < -3.5 && x > -6.9 && z < 4.9 && z > 1.1)
        && !(Math.abs(x) < 1.4 && Math.abs(Math.abs(z) - 5.4) < 1.4);
      fissures(D, 0.025, () => { let x, z; do { x = h.entre(-9, 9); z = h.entre(-6.5, 6.5); } while (!libre(x, z)); return [x, z, h.entre(0, Math.PI * 2)]; },
        4, 7, 0.07, cristal, 0.85, libre);
      veine(11, -5.5, -1, 0, 0.2, 11.5, 1.2);
      veine(11, -3, -1, 0, 3.8, 12, 1);
      veine(11, 5, -1, 0, 0.2, 7.2, 1.2);
      veine(11, 9.2, -1, 0, 7.9, 12.2, 0.9);
      veine(-2.8, 11, 0, -1, 4.6, 12, 1.2);
      veine(2.6, 11, 0, -1, 7.9, 12.5, 1.3);
      veine(9.6, 11, 0, -1, 4.6, 11.8, 1.2);
      amas(10.9, -6.9, -1, 0, 5);
      amas(6.5, 7.4, 0, -1, 4);
      amas(10.9, 3.6, -1, 0, 3);

      // --- Salle des foreuses -----------------------------------------------------------------------
      // rails du chariot de la foreuse et chariot sous le plafond, moteur (la tête tourne : MOUVANTS[3])
      matiereDe(g, 'metal', [0.22, 0.22, 0.24]);
      for (const s of [-1, 1]) boiteEn(g, 13.4, 10.22, s * 2.9 - 0.16, 33.8, 10.6, s * 2.9 + 0.16);
      matiereDe(g, 'dalle', [0.3, 0.3, 0.32]);
      boiteEn(g, 18.1, 9.75, -3.2, 20.9, 10.22, 3.2);
      peint(g, jaune, 0.05);
      for (let z = -3; z < 3; z += 0.8) { boiteEn(g, 18.06, 9.8, z, 18.1, 10.17, z + 0.4); boiteEn(g, 20.9, 9.8, z, 20.94, 10.17, z + 0.4); }
      matiereDe(g, 'metal', [0.34, 0.34, 0.37]);
      g.pousser(); g.deplacer(19.5, 9.0, 0); g.cylindre(1.0, 1.08, 0.75, 18); g.depiler();
      matiereDe(g, 'metal', [0.18, 0.18, 0.2]);
      for (const y of [9.12, 9.3, 9.48]) { g.pousser(); g.deplacer(19.5, y, 0); g.cylindre(1.14, 1.14, 0.07, 18); g.depiler(); }
      g.tube([[20.4, 9.5, 0.7], [22.2, 9.9, 1.6], [25, 10.45, 2.2]], 0.12, 6);
      g.tube([[18.6, 9.5, -0.7], [16.8, 9.9, -1.6], [14, 10.45, -2.2]], 0.12, 6);
      // socle du puits de forage : bande de danger, anneau du trou, tuyaux qui plongent dans le sol
      for (let k = 0; k < 4; k++) {
        const surX = k < 2, f = surX ? (k ? 2.5 : -2.5) : (k === 2 ? 17 : 22), sg = (k === 1 || k === 3) ? 1 : -1;
        for (let i = 0; i < 6; i++) {
          peint(g, i % 2 ? noir : jaune, 0.04);
          if (surX) boiteEn(g, 17 + i * 0.8333, 2.62, f + sg * 0.0 - 0.02 * -sg, 17 + (i + 1) * 0.8333, 2.86, f + sg * 0.025);
          else boiteEn(g, f - 0.025 * -sg - 0.0, 2.62, -2.5 + i * 0.8333, f + sg * 0.025, 2.86, -2.5 + (i + 1) * 0.8333);
        }
      }
      matiereDe(g, 'metal', [0.06, 0.06, 0.07]);
      g.pousser(); g.deplacer(19.5, 3.0, 0); g.cylindre(1.45, 1.45, 0.035, 20); g.depiler();
      peint(g, ambre, 1);
      g.pousser(); g.deplacer(19.5, 3.0, 0); g.cylindre(1.62, 1.62, 0.025, 20); g.depiler();
      g.lueur(19.5, 3.3, 0, 2.6, ambre[0], ambre[1], ambre[2], 0.35);
      g.emissif(0);
      matiereDe(g, 'metal', [0.3, 0.28, 0.26]);
      for (const z of [-1.6, 1.6]) { g.segment([16.85, 0, z], [16.85, 2.5, z], 0.12, 0.12, 6); g.segment([22.15, 0, z], [22.15, 2.5, z], 0.12, 0.12, 6); }
      // tuyaux le long du mur nord, hors d'atteinte, et leurs colliers
      matiereDe(g, 'metal', [0.38, 0.33, 0.28]);
      for (const y of [9.45, 9.95]) g.segment([13.5, y, -10.75], [33.8, y, -10.75], 0.15, 0.15, 8);
      matiereDe(g, 'metal', [0.16, 0.16, 0.18]);
      for (let x = 15; x < 33; x += 3) boiteEn(g, x - 0.06, 9.2, -11, x + 0.06, 10.2, -10.55);
      // néons ambrés sur le mur nord, au sol et au-dessus de la plateforme
      peint(g, ambre, 1);
      for (const [x, y0, y1] of [[15.5, 0.5, 3.6], [23.5, 0.5, 3.6], [30.2, 5.1, 8.1], [32.8, 5.1, 8.1]]) {
        boiteEn(g, x - 0.06, y0, -11, x + 0.06, y1, -10.94);
        g.lueur(x, (y0 + y1) / 2, -10.7, 2.2, ambre[0], ambre[1], ambre[2], 0.28);
      }
      g.emissif(0);
      // pupitre sous la baie, écrans bleus ; cadre et montants de la baie
      matiereDe(g, 'metal', [0.2, 0.21, 0.24]);
      boiteEn(g, 33.72, 4.5, -4.2, 34, 5.3, 4.2);
      peint(g, cristal, 0.85);
      for (const z0 of [-3.7, -1.7, 0.3, 2.3]) boiteEn(g, 33.69, 4.72, z0, 33.72, 5.16, z0 + 1.4);
      g.lueur(33.5, 4.95, 0, 2.4, cristal[0], cristal[1], cristal[2], 0.25);
      g.emissif(0);
      matiereDe(g, 'metal', [0.16, 0.17, 0.19]);
      boiteEn(g, 33.75, 5.45, -5.2, 34, 5.6, 5.2);
      boiteEn(g, 33.75, 8.8, -5.2, 34, 8.95, 5.2);
      for (const z of [-1.7, 1.7]) boiteEn(g, 34.48, 5.6, z - 0.07, 34.6, 8.8, z + 0.07);
      // sangles des caisses de cuivre
      peint(g, noir, 0);
      for (const x of [30.9, 32.7]) boiteEn(g, x - 0.07, 0, -10.63, x + 0.07, 1.43, -8.17);

      // --- Galerie haute : rails, traverses, cadres de soutènement et leurs lampes ------------------
      matiereDe(g, 'roche', [0.18, 0.14, 0.12]);
      for (let x = -9.3; x < 33.6; x += 1.2) boiteEn(g, x - 0.12, 4.5, 17.25, x + 0.12, 4.53, 18);
      matiereDe(g, 'metal', [0.46, 0.44, 0.42]);
      for (const z of [17.42, 17.92]) boiteEn(g, -9.6, 4.53, z - 0.04, 33.6, 4.6, z + 0.04);
      for (let x = -6; x <= 30; x += 4) {
        const nord = !(x > -8.6 && x < -4.4) && !(x > 4.4 && x < 8.6) && !(x > 27.4 && x < 32.6);
        const sud = !(x > 1.4 && x < 6.6);
        matiereDe(g, 'metal', rouille);
        if (nord) boiteEn(g, x - 0.13, 4.5, 13, x + 0.13, 9.0, 13.24);
        if (sud) boiteEn(g, x - 0.13, 4.6, 17.76, x + 0.13, 9.0, 18);
        boiteEn(g, x - 0.13, 9.0, 13, x + 0.13, 9.3, 18);
        if (nord) g.segment([x, 8.4, 13.12], [x, 9.0, 13.8], 0.06, 0.06, 4);
        if (sud) g.segment([x, 8.4, 17.88], [x, 9.0, 17.2], 0.06, 0.06, 4);
        matiereDe(g, 'metal', [0.15, 0.15, 0.16]);
        boiteEn(g, x - 0.16, 8.82, 15.3, x + 0.16, 9.0, 15.7);
        peint(g, ambre, 1);
        boiteEn(g, x - 0.1, 8.74, 15.38, x + 0.1, 8.82, 15.62);
        g.lueur(x, 8.7, 15.5, 1.7, ambre[0], ambre[1], ambre[2], 0.32);
        g.emissif(0);
      }
      veine(-1, 18, 0, -1, 4.8, 9.1, 0.9);
      veine(12, 18, 0, -1, 4.8, 9.1, 0.9);
      veine(24, 18, 0, -1, 4.8, 9.1, 0.9);
      veine(19, 13, 0, 1, 4.8, 9.1, 0.8);
      // chariot de minerai : roues, cristaux tassés dessus
      matiereDe(g, 'metal', [0.14, 0.14, 0.15]);
      for (const x of [2.6, 5.4]) { g.pousser(); g.deplacer(x, 4.82, 17.4); g.tournerX(Math.PI / 2); g.cylindre(0.3, 0.3, 0.12, 12); g.depiler(); }
      peint(g, cristal, 0.6);
      for (let i = 0; i < 6; i++) { const x = 2.4 + i * 0.6; g.pousser(); g.deplacer(x, 5.6, 17.7); g.ellipsoide(0.28, 0.16, 0.24, 6, 3, 0, 1); g.depiler(); }
      g.emissif(0);

      // --- Dehors, devant la baie : un cargo minier amarré, debout sur ses pieds ---------------------
      const coque = [0.62, 0.6, 0.56];
      matiereDe(g, 'coque', coque);
      g.pousser(); g.deplacer(45, 6.4, 0); g.boite(6, 3.8, 13, 0.88, 0.92); g.depiler();
      g.pousser(); g.deplacer(45, 6.4, 7.6); g.boite(5.2, 3.2, 2.4, 0.7, 0.55); g.depiler();
      matiereDe(g, 'coque', [0.36, 0.37, 0.4]);
      g.pousser(); g.deplacer(45, 8.6, -0.8); g.boite(3.6, 0.7, 7, 0.8, 0.9); g.depiler();
      // poste de pilotage et hublots
      peint(g, [0.55, 0.82, 1], 0.5);
      boiteEn(g, 42.7, 7.1, 7.4, 47.3, 7.7, 8.65);
      for (let z = -4.5; z <= 4.5; z += 1.5) boiteEn(g, 41.98, 7.2, z - 0.25, 42.04, 7.55, z + 0.25);
      g.emissif(0);
      // bandes de l'armateur et feux de position
      peint(g, jaune, 0.15);
      boiteEn(g, 41.96, 5.0, -6.4, 42.04, 5.3, 6.4);
      boiteEn(g, 47.96, 5.0, -6.4, 48.04, 5.3, 6.4);
      peint(g, ambre, 1);
      for (const z of [-6, 6]) { g.pousser(); g.deplacer(41.9, 8.2, z); g.sphere(0.12, 6, 4); g.depiler(); g.lueur(41.7, 8.2, z, 1.1, ambre[0], ambre[1], ambre[2], 0.5); }
      g.emissif(0);
      // moteurs
      matiereDe(g, 'metal', [0.28, 0.28, 0.3]);
      for (const x of [43.4, 46.6]) { g.pousser(); g.deplacer(x, 6.3, -6.4); g.tournerX(-Math.PI / 2); g.cylindre(0.9, 0.7, 1.4, 14); g.depiler(); }
      peint(g, cristal, 0.7);
      for (const x of [43.4, 46.6]) { g.pousser(); g.deplacer(x, 6.3, -7.75); g.tournerX(-Math.PI / 2); g.cylindre(0.55, 0.55, 0.06, 14); g.depiler(); }
      g.emissif(0);
      // pieds et patins, posés sur la surface
      matiereDe(g, 'metal', [0.3, 0.3, 0.32]);
      for (const [x, z] of [[42.6, -5], [47.4, -5], [42.6, 5], [47.4, 5]]) {
        const xe = x + (x < 45 ? -1.2 : 1.2);
        g.segment([x, 4.6, z], [xe, 0.6, z], 0.22, 0.18, 8);
        g.segment([xe, 0.6, z], [xe, -1.4, z], 0.2, 0.2, 8);
        g.pousser(); g.deplacer(xe, -1.6, z); g.cylindre(0.75, 0.6, 0.25, 10); g.depiler();
      }
      // passerelle d'amarrage vers la salle, hors de la baie
      matiereDe(g, 'metal', [0.34, 0.33, 0.33]);
      g.pousser(); g.deplacer(35.8, 4.2, 7.5); g.tournerZ(Math.PI / 2); g.cylindre(1.05, 1.05, 6.3, 14); g.depiler();
      matiereDe(g, 'metal', [0.18, 0.18, 0.2]);
      for (const x of [37.5, 40.2]) { g.pousser(); g.deplacer(x, 4.2, 7.5); g.tournerZ(Math.PI / 2); g.cylindre(1.15, 1.15, 0.25, 14); g.depiler(); }
      // mâts de balisage autour du cargo
      for (const z of [-11, 11]) {
        matiereDe(g, 'metal', [0.3, 0.3, 0.32]);
        g.pousser(); g.deplacer(52, -2.5, z); g.cylindre(0.2, 0.14, 12, 8); g.depiler();
        peint(g, [1, 0.18, 0.12], 1);
        g.pousser(); g.deplacer(52, 9.6, z); g.sphere(0.16, 6, 4); g.depiler();
        g.lueur(52, 9.6, z, 1.6, 1, 0.2, 0.12, 0.55);
        g.emissif(0);
      }
    });
  };

  // --- La planète qui approche, la tête des foreuses ------------------------------------------------
  const CHUTE = { modeles: null, p: 0, feu: 0, pa: -1, fa: -1, maj: -1, braise: 0, poussiere: 0 };
  const PLANETE_CHUTE = [0.42, 0.86, 0.28];   // direction de la planète (repère de la simulation)

  function modelesChute() {
    if (CHUTE.modeles) return CHUTE.modeles;
    const g = M.geo();
    // tête de forage autour de son axe (hauteurs de la scène) : arbre, collier, trépan conique, goujures
    matiereDe(g, 'metal', [0.5, 0.5, 0.52]);
    g.pousser(); g.deplacer(0, 8.28, 0); g.cylindre(0.26, 0.26, 0.74, 12); g.depiler();
    matiereDe(g, 'metal', [0.3, 0.3, 0.32]);
    g.pousser(); g.deplacer(0, 8.0, 0); g.cylindre(0.82, 0.78, 0.3, 18); g.depiler();
    matiereDe(g, 'metal', [0.62, 0.58, 0.52]);
    g.pousser(); g.deplacer(0, 8.0, 0); g.tournerX(Math.PI); g.cone(0.78, 0.54, 18); g.depiler();
    matiereDe(g, 'metal', [0.24, 0.23, 0.23]);
    for (let k = 0; k < 3; k++) {
      const pts = [];
      for (let i = 0; i <= 8; i++) { const u = i / 8, a = k * 2.094 + u * 4.2, r = 0.8 * (1 - u) + 0.04; pts.push([Math.cos(a) * r, 8.0 - u * 0.52, Math.sin(a) * r]); }
      g.tube(pts, 0.06, 4);
    }
    // repères jaunes sur le collier : on voit la tête tourner
    peint(g, [0.95, 0.72, 0.12], 0.2);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.pousser(); g.deplacer(Math.cos(a) * 0.81, 8.15, Math.sin(a) * 0.81); g.tournerY(Math.PI / 2 - a); g.boite(0.3, 0.24, 0.05); g.depiler(); }
    peint(g, [1, 0.62, 0.25], 1);
    g.pousser(); g.deplacer(0, 7.47, 0); g.sphere(0.07, 6, 4); g.depiler();
    g.lueur(0, 7.42, 0, 1.1, 1, 0.6, 0.25, 0.55);
    g.emissif(0);
    CHUTE.modeles = { foret: g.maillage() };
    return CHUTE.modeles;
  }

  // Ciel de la chute : planète de rayon apparent rr, reflet bleu de la planète, feu de l'entrée (0 à 1).
  function cielChute(P, F) {
    const a = AMBIANCES[20], mel = (c, d, k) => [lerp(c[0], d[0], k), lerp(c[1], d[1], k), lerp(c[2], d[2], k)];
    const rr = 0.07 + 2.1 * Math.pow(P, 2.2) + 0.45 * F, bleu = Math.min(1, rr / 2.2);
    let haut = mel(a.cielHaut, [0.03, 0.06, 0.12], bleu * 0.6), bas = mel(a.cielBas, [0.1, 0.18, 0.32], bleu * 0.5);
    let amb = mel(a.ambCiel, [0.5, 0.62, 0.85], bleu * 0.45), brume = mel(a.brume, [0.12, 0.18, 0.28], bleu * 0.5), dens = a.densiteBrume;
    if (F > 0) {
      haut = mel(haut, [0.32, 0.09, 0.04], F); bas = mel(bas, [1, 0.45, 0.14], F);
      amb = mel(amb, [1, 0.6, 0.34], F * 0.5); brume = mel(brume, [0.85, 0.36, 0.12], F * 0.7); dens = lerp(dens, 0.006, F);
    }
    const pl = PLANETE_CHUTE, lune = a.astres[1];
    M.ambiance({
      cielHaut: haut, cielBas: bas, brume, densiteBrume: dens, ambianteCiel: amb,
      astres: [[pl[0], pl[1], -pl[2], rr, 0, a.astres[0][5], a.astres[0][6]], [lune[0], lune[1], -lune[2], lune[3], lune[4], lune[5], lune[6]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
    });
  }

  MOUVANTS[3] = function (ar, e, t, dt) {
    const m = modelesChute();
    M.poser(m.foret, 19.5, 0, 0, t * 2.4, 1);
    M.poser(m.foret, -19.5, 0, 0, -t * 2.4, 1);
    // avancée du match : temps écoulé, ou meilleur score rapporté à la limite ; feu dans la dernière minute
    let p = CHUTE.p, feu = CHUTE.feu, net = dt <= 0;
    if (!e) { const c = ((t + 50) % 150) / 150; p = c; feu = borne((c - 0.8) / 0.1, 0, 1); }
    else if (e.ph < 2) { p = 0; feu = 0; net = true; }
    else if (e.ph === 2) {
      let s = 0;
      for (let i = 0; i < e.sc.length; i++) if (e.sc[i] > s) s = e.sc[i];
      const pt = e.du2 > 0 ? 1 - e.t / e.du2 : 0, ps = e.li > 0 ? s / e.li : 0;
      p = borne(Math.max(pt, ps), 0, 1);
      feu = borne(Math.max((60 - e.t * 0.05) / 15, (ps - 0.75) / 0.15), 0, 1);
    } else if (e.ph === 3) { p = 1; feu = 1; }
    CHUTE.p = net ? p : CHUTE.p + (p - CHUTE.p) * Math.min(1, dt * 0.8);
    CHUTE.feu = net ? feu : CHUTE.feu + (feu - CHUTE.feu) * Math.min(1, dt * 0.6);
    // le ciel est reposé à chaque changement visible, et au moins 4 fois par seconde (une nouvelle pose de
    // l'ambiance de l'arène l'aurait remis à son état de départ)
    if (net || Math.abs(CHUTE.p - CHUTE.pa) + Math.abs(CHUTE.feu - CHUTE.fa) > 0.002 || t - CHUTE.maj > 0.25 || t < CHUTE.maj) {
      cielChute(CHUTE.p, CHUTE.feu);
      CHUTE.pa = CHUTE.p; CHUTE.fa = CHUTE.feu; CHUTE.maj = t;
    }
    if (dt <= 0) return;
    const F = CHUTE.feu, pl = PLANETE_CHUTE, lh = Math.hypot(pl[0], pl[2]), hx = -pl[0] / lh, hz = -pl[2] / lh;
    // éclats de plasma qui filent au-dessus du cratère, loin de la planète ; braises qui retombent dedans
    CHUTE.braise += F * 70 * dt;
    while (CHUTE.braise >= 1) {
      CHUTE.braise -= 1;
      if (Math.random() < 0.6) {
        const x = (Math.random() - 0.5) * 30 - hx * 14, z = (Math.random() - 0.5) * 30 - hz * 14, y = 15 + Math.random() * 14, v = 24 + Math.random() * 14;
        M.particule(x, y, -z, hx * v, -4 - Math.random() * 4, -hz * v, 0.9, 0.55, 0.12, 1, 0.5 + Math.random() * 0.2, 0.18, 0.85, 0, 1);
      } else {
        const x = (Math.random() - 0.5) * 21, z = (Math.random() - 0.5) * 21;
        M.particule(x, 12.5 + Math.random() * 2, -z, hx * 1.5 + (Math.random() - 0.5), -1.2 - Math.random(), -hz * 1.5 + (Math.random() - 0.5), 3.2, 0.14, 0.03, 1, 0.55, 0.2, 0.9, 0, 1);
      }
    }
    // avant le feu : poussière claire qui flotte dans la gravité faible du cratère, autour de la caméra
    if (Math.abs(CAM.x) < 11 && Math.abs(CAM.z) < 11) {
      CHUTE.poussiere += (1 - F) * 7 * dt;
      while (CHUTE.poussiere >= 1) {
        CHUTE.poussiere -= 1;
        const x = CAM.x + (Math.random() - 0.5) * 12, z = CAM.z + (Math.random() - 0.5) * 12, y = 0.3 + Math.random() * 8;
        M.particule(x, y, -z, (Math.random() - 0.5) * 0.3, 0.12 + Math.random() * 0.2, (Math.random() - 0.5) * 0.3, 4, 0.06, 0.04, 0.6, 0.75, 1, 0.3, 0, 1);
      }
    } else CHUTE.poussiere = 0;
  };
