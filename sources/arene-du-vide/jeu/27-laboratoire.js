  // =============================================================================================
  // Laboratoire : ambiance (n° 6) et décor (plafonniers, tuyaux, écrans, cuves vitrées, pompes, anneau
  // de confinement sous la verrière, pupitres de la salle de contrôle).
  // =============================================================================================
  AMBIANCES[6] = { // complexe scellé : lumière froide, acide vert, nébuleuse turquoise derrière les baies
    neon: [0.55, 0.95, 1], energie: [0.4, 1, 0.5], neb1: [0.08, 0.3, 0.38], neb2: [0.18, 0.42, 0.32], nebForce: 0.45,
    cielHaut: [0.01, 0.014, 0.02], cielBas: [0.03, 0.05, 0.06], ambCiel: [0.52, 0.58, 0.64], ambSol: [0.36, 0.4, 0.42],
    astres: [[0.62, 0.26, -0.74, 0.55, 0, [0.3, 0.58, 0.55], [0.72, 0.88, 0.82]], [-0.5, 0.5, 0.7, 0.04, 1, [0.7, 0.7, 0.72], [0.35, 0.35, 0.4]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.laboratoire = { metalSous: [0.3, 0.32, 0.35] };
  DECORS.laboratoire = function (D) {
    const { g, A } = D, n = D.amb.neon, acide = [0.45, 1, 0.25];
    interieur(D, { toits: ['sombre'], murs: ['blanc'], lumiere: [0.82, 0.95, 1], tuyau: [0.25, 0.5, 0.36], ecran: [0.4, 0.95, 1] });
    // anneau de confinement suspendu sous la verrière (hors d'atteinte), et ses quatre bras
    matiereDe(g, 'metal', [0.3, 0.33, 0.37]);
    const pts = [];
    for (let i = 0; i <= 32; i++) { const a = (i / 32) * Math.PI * 2; pts.push([Math.cos(a) * 3.2, 9.4, Math.sin(a) * 3.2]); }
    g.tube(pts, 0.2, 8);
    peint(g, acide, 1);
    const pts2 = pts.map((p) => [p[0] * 0.93, p[1] - 0.18, p[2] * 0.93]);
    g.tube(pts2, 0.05, 5);
    g.emissif(0);
    matiereDe(g, 'metal', [0.24, 0.26, 0.3]);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; g.segment([Math.cos(a) * 3.2, 9.4, Math.sin(a) * 3.2], [Math.cos(a) * 5.6, 10, Math.sin(a) * 5.6], 0.12, 0.1, 6); }
    g.lueur(0, 9.2, 0, 5, acide[0], acide[1], acide[2], 0.18);
    // rebord du bassin : bandes jaunes et noires
    for (let i = 0; i < 16; i++) {
      const c = i % 2 ? [0.1, 0.1, 0.11] : [0.85, 0.64, 0.12];
      peint(g, c, 0);
      const a = -4 + i * 0.5;
      if (a + 0.5 <= -1.1 || a >= 1.1) { boiteEn(g, a, 0, -4.12, a + 0.5, 0.012, -3.98); boiteEn(g, a, 0, 3.98, a + 0.5, 0.012, 4.12); }
      boiteEn(g, -4.12, 0, a, -3.98, 0.012, a + 0.5); boiteEn(g, 3.98, 0, a, 4.12, 0.012, a + 0.5);
    }
    doubler(D, () => {
      // cuves : vitres de liquide sur les quatre faces, colliers, tuyau vers le plafond
      for (const [cx, cz, liq] of [[-16, -21, [0.3, 0.9, 1]], [4, -21, acide]]) {
        for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          matiereDe(g, 'metal', [0.16, 0.17, 0.19]);
          if (dx === 0) boiteEn(g, cx - 1.1, 0.6, cz + dz * 1.5 - 0.06, cx + 1.1, 4.9, cz + dz * 1.5 + 0.06);
          else boiteEn(g, cx + dx * 1.5 - 0.06, 0.6, cz - 1.1, cx + dx * 1.5 + 0.06, 4.9, cz + 1.1);
          peint(g, [liq[0] * 0.55, liq[1] * 0.55, liq[2] * 0.55], 0.85);
          if (dx === 0) boiteEn(g, cx - 0.95, 0.75, cz + dz * 1.5 - 0.08, cx + 0.95, 4.75, cz + dz * 1.5 + 0.08);
          else boiteEn(g, cx + dx * 1.5 - 0.08, 0.75, cz - 0.95, cx + dx * 1.5 + 0.08, 4.75, cz + 0.95);
          g.emissif(0);
        }
        // bulles figées dans le liquide (petites sphères claires contre les vitres)
        peint(g, [0.9, 1, 1], 0.6);
        for (let i = 0; i < 14; i++) {
          const f = D.h(), cote = Math.floor(D.h() * 4), y = 0.9 + D.h() * 3.7;
          const px = cote < 2 ? cx - 0.85 + f * 1.7 : cx + (cote === 2 ? -1.59 : 1.59), pz = cote < 2 ? cz + (cote === 0 ? -1.59 : 1.59) : cz - 0.85 + f * 1.7;
          g.pousser(); g.deplacer(px, y, pz); g.sphere(0.04 + D.h() * 0.05, 5, 3); g.depiler();
        }
        g.emissif(0);
        matiereDe(g, 'metal', [0.34, 0.36, 0.4]);
        for (const y of [0.35, 5.2]) boiteEn(g, cx - 1.62, y, cz - 1.62, cx + 1.62, y + 0.3, cz + 1.62);
        g.tube([[cx, 5.5, cz], [cx, 7.4, cz], [cx + 2.5, 7.9, cz]], 0.22, 8);
        g.lueur(cx, 2.6, cz - 1.7, 2.4, liq[0], liq[1], liq[2], 0.2);
        g.lueur(cx, 2.6, cz + 1.7, 2.4, liq[0], liq[1], liq[2], 0.2);
      }
      // pupitres de la salle de contrôle : écrans inclinés et voyants
      for (let x = -11.5; x < -2.3; x += 1.6) {
        matiereDe(g, 'metal', [0.1, 0.11, 0.12]);
        g.pousser(); g.deplacer(x + 0.65, 1.12, -35.15); g.tournerX(-0.5); g.boite(1.3, 0.5, 0.08); g.depiler();
        peint(g, [0.3, 0.8, 1], 0.95);
        g.pousser(); g.deplacer(x + 0.65, 1.14, -35.1); g.tournerX(-0.5); g.boite(1.15, 0.4, 0.085); g.depiler();
        for (let k = 0; k < 4; k++) { peint(g, k % 2 ? [1, 0.6, 0.2] : [0.4, 1, 0.5], 1); boiteEn(g, x + 0.2 + k * 0.28, 1.0, -34.66, x + 0.3 + k * 0.28, 1.04, -34.58); }
      }
      g.emissif(0);
      // cadres des baies
      matiereDe(g, 'metal', [0.22, 0.24, 0.27]);
      for (let x = -11.7; x <= -1.6; x += 2.5) boiteEn(g, x - 0.06, 1.5, -36.32, x + 0.06, 3.3, -35.68);
      // pompes de la fosse : brides, manomètres, conduites vers le plafond
      for (const [px, pz] of [[-21.2, -4.2], [-16.8, 4.2]]) {
        matiereDe(g, 'metal', [0.5, 0.32, 0.2]);
        for (const y of [-2.2, -0.6, 1.2, 2.9]) boiteEn(g, px - 0.85, y, pz - 0.85, px + 0.85, y + 0.18, pz + 0.85);
        matiereDe(g, 'metal', [0.3, 0.32, 0.35]);
        g.tube([[px, 3.5, pz], [px, 6, pz]], 0.3, 8);
        peint(g, [1, 0.55, 0.2], 1);
        g.pousser(); g.deplacer(px + 0.72, 0.4, pz); g.tournerZ(Math.PI / 2); g.cylindre(0.16, 0.16, 0.05, 10); g.depiler();
        g.emissif(0);
      }
    });
  };
