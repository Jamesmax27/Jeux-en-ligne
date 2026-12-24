  // =============================================================================================
  // Fonderie : ambiance (n° 9) et décor (creusets suspendus qui versent un filet de métal en fusion,
  // croûtes sur la lave, fumées éclairées sous la hotte, rai de lumière froide par l'évent, pont roulant,
  // cubilots cerclés d'acier, lingotières aux lingots encore rouges, bouches des fours).
  // =============================================================================================
  AMBIANCES[9] = { // fonderie : suie, rouille, lave orange, lampes au sodium ; par l'évent, un ciel froid
    neon: [1, 0.56, 0.18], energie: [1, 0.46, 0.12], neb1: [0.16, 0.22, 0.34], neb2: [0.32, 0.14, 0.08], nebForce: 0.4,
    cielHaut: [0.008, 0.01, 0.018], cielBas: [0.05, 0.03, 0.022], ambCiel: [0.48, 0.38, 0.33], ambSol: [0.58, 0.3, 0.13],
    astres: [[0.18, 0.93, 0.32, 0.34, 0, [0.55, 0.66, 0.82], [0.22, 0.26, 0.36]], [-0.4, 0.88, -0.25, 0.03, 1, [0.8, 0.8, 0.85], [0.4, 0.4, 0.45]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.fonderie = { metalSous: [0.26, 0.17, 0.12] };
  DECORS.fonderie = function (D) {
    const { g, h } = D, lave = [1, 0.42, 0.08], fonte = [1, 0.72, 0.3], suie = [0.09, 0.08, 0.08], sodium = [1, 0.66, 0.3];
    interieur(D, { toits: ['sombre'], murs: ['sombre'], lumiere: sodium, tuyau: [0.44, 0.27, 0.17], sansEcrans: true });
    const rayures = (x0, x1, z0, z1, y, surX) => {
      // bandes jaunes et noires à plat (bord de la fosse, quai)
      const L = surX ? x1 - x0 : z1 - z0, n = Math.round(L / 1.1);
      for (let i = 0; i < n; i++) {
        peint(g, i % 2 ? [0.08, 0.07, 0.07] : [0.85, 0.62, 0.1], 0);
        const a = (surX ? x0 : z0) + i * L / n, b = a + L / n;
        if (surX) boiteEn(g, a, y, z0, b, y + 0.012, z1); else boiteEn(g, x0, y, a, x1, y + 0.012, b);
      }
    };
    // --- hotte au-dessus de la fosse : fumées éclairées par la lave, grille de l'évent, rai de lumière froide ---
    for (let i = 0; i < 14; i++) {
      const a = h.entre(0, Math.PI * 2), r = h.entre(3, 9.5), y = h.entre(12.5, 19.5);
      g.lueur(Math.cos(a) * r, y, Math.sin(a) * r, h.entre(4, 7), 1, 0.42, 0.14, h.entre(0.05, 0.1));
    }
    for (let i = 0; i < 9; i++) g.lueur(h.entre(-0.8, 0.8), 20.5 - i * 1.6, h.entre(-0.8, 0.8), 3.6 - i * 0.12, 0.62, 0.74, 1, 0.07);
    matiereDe(g, 'metal', [0.12, 0.11, 0.11]);
    for (let k = -3; k <= 3; k += 1.5) { boiteEn(g, k - 0.08, 20.9, -4, k + 0.08, 21.1, 4); boiteEn(g, -4, 20.75, k - 0.08, 4, 20.9, k + 0.08); }
    // suie sur les parois de la hotte rouillée (coulures sombres)
    peint(g, suie, 0);
    for (let i = 0; i < 18; i++) {
      const t = h.entre(-11, 11), y0 = h.entre(16.2, 18), y1 = y0 + h.entre(1.5, 3.2), w = h.entre(0.4, 1.4), c = Math.floor(h() * 4);
      if (c === 0) boiteEn(g, t - w, y0, -11.71, t + w, y1, -11.68);
      else if (c === 1) boiteEn(g, t - w, y0, 11.68, t + w, y1, 11.71);
      else if (c === 2) boiteEn(g, -11.71, y0, t - w, -11.68, y1, t + w);
      else boiteEn(g, 11.68, y0, t - w, 11.71, y1, t + w);
    }
    // --- fosse : croûtes sombres sur la lave, rayures du bord, lueurs rasantes --------------------
    const dansLave = (x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)); return m > 6.6 && m < 9.2 && !(Math.abs(x) < 2.4 && Math.abs(z) > 6); };
    for (let i = 0; i < 24; i++) {
      const c = Math.floor(h() * 4), t = h.entre(-9, 9), d = h.entre(6.9, 9.0);
      const x = c === 0 ? t : c === 1 ? t : c === 2 ? -d : d, z = c === 0 ? -d : c === 1 ? d : t;
      if (!dansLave(x, z)) continue;
      const rx = h.entre(0.35, 1.0), rz = h.entre(0.3, 0.8);
      matiereDe(g, 'roche', [0.13, 0.1, 0.09]);
      g.pousser(); g.deplacer(x, -2.22, z); g.tournerY(h.entre(0, 3)); g.ellipsoide(rx, 0.06, rz, 6, 3); g.depiler();
      peint(g, [1, 0.55, 0.12], 1);
      g.pousser(); g.deplacer(x, -2.2, z); g.tournerY(h.entre(0, 3)); g.boite(rx * 1.3, 0.02, 0.05); g.depiler();
    }
    g.emissif(0);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, x = Math.cos(a) * 8, z = Math.sin(a) * 8;
      if (dansLave(x * 0.98, z * 0.98)) g.lueur(x, -1.6, z, 3.4, lave[0], lave[1], lave[2], 0.22);
    }
    rayures(-12, 12, -12.25, -12.02, 0.001, true); rayures(-12, 12, 12.02, 12.25, 0.001, true);
    rayures(-12.25, -12.02, -12, 12, 0.001, false); rayures(12.02, 12.25, -12, 12, 0.001, false);
    // lueur de chaleur sur les parois de la fosse (bandes orangées au ras de la lave)
    peint(g, [0.9, 0.32, 0.06], 0.55);
    for (const s of [-1, 1]) {
      boiteEn(g, -6.32, -2.5, s * 6.3 - 0.02, 6.32, -1.75, s * 6.3 + 0.02);
      boiteEn(g, s * 6.3 - 0.02, -2.5, -6.32, s * 6.3 + 0.02, -1.75, 6.32);
    }
    g.emissif(0);
    doubler(D, () => {
      // quai : rayures sur le bord intérieur, bittes d'amarrage des poches (contre le mur de la fosse)
      rayures(-9.5, -9.3, -9.5, 9.5, -1.999, false);
      rayures(-12, -2.05, -9.5, -9.3, -1.999, true); rayures(2.05, 12, -9.5, -9.3, -1.999, true);
      matiereDe(g, 'metal', [0.3, 0.22, 0.17]);
      for (const z of [-6, 0, 6]) boiteEn(g, -11.99, -2, z - 0.5, -11.75, -0.6, z + 0.5);
      // --- creuset suspendu au-dessus de l'angle nord-ouest de la fosse, filet de métal en fusion ---
      const cx = -9.4, cy = 12.4, cz = -9.4;
      matiereDe(g, 'metal', [0.36, 0.3, 0.27]);
      g.pousser(); g.deplacer(cx, cy, cz); g.tournerY(-Math.PI / 4); g.tournerX(0.55); g.deplacer(0, -1.4, 0);
      g.cylindre(1.45, 1.95, 2.8, 18);
      peint(g, [0.95, 0.35, 0.06], 0.75);
      g.pousser(); g.deplacer(0, 2.62, 0); g.cylindre(1.99, 2.02, 0.12, 18); g.depiler();
      matiereDe(g, 'metal', [0.32, 0.24, 0.18]);
      for (const y of [0.4, 1.4, 2.4]) { g.pousser(); g.deplacer(0, y, 0); g.cylindre(1.55 + y * 0.18, 1.58 + y * 0.18, 0.22, 18); g.depiler(); }
      peint(g, fonte, 1);
      g.pousser(); g.deplacer(0, 2.72, 0); g.cylindre(1.82, 1.82, 0.04, 18); g.depiler();
      matiereDe(g, 'metal', [0.16, 0.15, 0.15]);
      g.pousser(); g.deplacer(0, 1.6, 0); g.tournerZ(Math.PI / 2); g.deplacer(0, -2.3, 0); g.cylindre(0.28, 0.28, 4.6, 10); g.depiler();
      g.depiler();
      g.emissif(0);
      // anse, câbles et palan sous le rail de la hotte
      matiereDe(g, 'metal', [0.22, 0.2, 0.2]);
      g.tube([[cx - 1.6, cy + 1.1, cz + 1.6], [cx - 1.2, cy + 3.4, cz + 1.2], [cx, cy + 4.2, cz], [cx + 1.2, cy + 3.4, cz - 1.2], [cx + 1.6, cy + 1.1, cz - 1.6]], 0.14, 6);
      g.segment([cx, cy + 4.2, cz], [cx, 19.4, cz], 0.07, 0.07, 5);
      g.segment([cx + 0.25, cy + 4.2, cz], [cx + 0.25, 19.4, cz], 0.07, 0.07, 5);
      boiteEn(g, cx - 0.7, 19.4, cz - 0.55, cx + 0.7, 20.2, cz + 0.55);
      boiteEn(g, -11.7, 20.2, cz - 0.3, 11.7, 20.7, cz + 0.3);
      boiteEn(g, -11.7, 20.7, cz - 0.08, 11.7, 21.0, cz + 0.08);
      // bec et filet de coulée jusqu'à la lave, éclaboussure lumineuse
      peint(g, fonte, 1);
      g.segment([-8.25, 12.05, -8.25], [-7.75, 11.3, -7.75], 0.22, 0.13, 8);
      g.segment([-7.72, 11.3, -7.72], [-7.6, 6, -7.6], 0.12, 0.09, 8);
      g.segment([-7.6, 6, -7.6], [-7.6, -2.2, -7.6], 0.09, 0.13, 8);
      peint(g, [1, 0.55, 0.12], 1);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + h.entre(0, 0.5), l = h.entre(0.35, 0.8);
        g.segment([-7.6, -2.2, -7.6], [-7.6 + Math.cos(a) * l, -2.05 + h.entre(0.05, 0.3), -7.6 + Math.sin(a) * l], 0.05, 0.01, 4);
      }
      g.emissif(0);
      for (let y = -1.2; y < 11; y += 3) g.lueur(-7.6, y, -7.6, 1.4, fonte[0], fonte[1], fonte[2], 0.22);
      g.lueur(-7.6, -1.9, -7.6, 3.2, lave[0], lave[1], lave[2], 0.4);
      g.lueur(cx, cy + 1, cz, 4, fonte[0], fonte[1], fonte[2], 0.25);
      // --- pont roulant : poutres-caissons sous le tablier, sommiers, chevrons sur les longerons --------
      matiereDe(g, 'metal', [0.3, 0.24, 0.12]);
      boiteEn(g, -23, 5.6, -1.6, 23, 6.5, -0.95);
      matiereDe(g, 'metal', [0.18, 0.15, 0.13]);
      for (let x = -22; x <= 22; x += 2.75) boiteEn(g, x - 0.06, 5.62, -1.62, x + 0.06, 6.48, -0.93);
      boiteEn(g, -23, 5.4, -2.3, -22, 6.5, 2.3);
      for (const z of [-1.9, 1.9]) { g.pousser(); g.deplacer(-22.5, 5.45, z); g.tournerZ(Math.PI / 2); g.deplacer(0, -0.3, 0); g.cylindre(0.32, 0.32, 0.6, 10); g.depiler(); }
      peint(g, [0.9, 0.66, 0.1], 0.08);
      for (let x = -22.2; x < 22.5; x += 1.4) {
        if (x > -3.7 && x < -0.8) continue;
        g.pousser(); g.deplacer(x, 7.35, -2.06); g.tournerZ(0.7); g.boite(0.22, 1.25, 0.012); g.depiler();
      }
      boiteEn(g, -23, 8.2, -2.05, -3.5, 8.215, -1.75); boiteEn(g, -1, 8.2, -2.05, 23, 8.215, -1.75);
      g.emissif(0);
      // cabine du pontier sous le tablier, vitres éclairées
      matiereDe(g, 'metal', [0.26, 0.24, 0.22]);
      boiteEn(g, -19.6, 4.9, -1.5, -17.2, 6.5, 0.2);
      peint(g, [1, 0.74, 0.4], 0.8);
      boiteEn(g, -19.4, 5.3, 0.2, -17.4, 6.1, 0.24); boiteEn(g, -17.2, 5.3, -1.3, -17.16, 6.1, 0);
      g.emissif(0);
      // gyrophares aux bouts du pont
      peint(g, [1, 0.5, 0.1], 1);
      g.pousser(); g.deplacer(-22.6, 8.2, -1.9); g.cylindre(0.12, 0.1, 0.2, 8); g.depiler();
      g.lueur(-22.6, 8.35, -1.9, 1.6, 1, 0.5, 0.1, 0.5);
      g.emissif(0);
      // --- murs de la halle : piliers d'acier rivetés, rails du chemin de roulement, consoles des lampes ---
      matiereDe(g, 'metal', [0.22, 0.18, 0.16]);
      for (const x of [-20, -12, 12, 20]) boiteEn(g, x - 0.35, 0, -25.7, x + 0.35, 16, -25.45);
      for (const z of [-20, -6, 6, 20]) boiteEn(g, -25.7, 0, z - 0.35, -25.45, 16, z + 0.35);
      boiteEn(g, -25.7, 12, -25.7, -25.42, 12.6, 25.7);
      matiereDe(g, 'metal', [0.12, 0.11, 0.1]);
      boiteEn(g, -25.43, 12.6, -25.7, -25.4, 12.7, 25.7);
      // consoles des lampes au sodium (au-dessus du rail)
      matiereDe(g, 'metal', [0.16, 0.14, 0.13]);
      boiteEn(g, -25.7, 13.05, -12.08, -25.12, 13.15, -11.92);
      boiteEn(g, -12.08, 13.05, -25.7, -11.92, 13.15, -25.12);
      // --- cubilots : jaquette de fonte, cerclages, trou de coulée, porte de chargement ---------------
      for (const [px, pz] of [[-18.5, -18.5], [18.5, -18.5]]) {
        matiereDe(g, 'metal', [0.2, 0.18, 0.17]);
        boiteEn(g, px - 1.92, 0, pz - 1.92, px + 1.92, 3.2, pz + 1.92);
        matiereDe(g, 'metal', [0.34, 0.26, 0.2]);
        for (const y of [3.4, 6.2, 9, 11.8, 14.6]) boiteEn(g, px - 1.95, y, pz - 1.95, px + 1.95, y + 0.28, pz + 1.95);
        // trou de coulée et rigole de chaque cubilot, vers la fosse
        const vers = px < 0 ? 1 : -1;
        peint(g, fonte, 1);
        boiteEn(g, px + vers * 1.92 - 0.04, 0.9, pz + 0.3, px + vers * 1.95, 1.5, pz + 0.9);
        g.lueur(px + vers * 2.2, 1.2, pz + 0.6, 2.2, lave[0], lave[1], lave[2], 0.4);
        peint(g, [0.85, 0.3, 0.05], 0.7);
        boiteEn(g, px - 0.6, 10, pz + 1.92, px + 0.6, 10.9, pz + 1.95);
        g.lueur(px, 10.45, pz + 2.1, 2, 1, 0.45, 0.12, 0.3);
        // rigole de coulée creusée dans le sol, du trou de coulée vers la fosse
        peint(g, [1, 0.45, 0.08], 0.9);
        const x0 = px + vers * 1.95, z0 = pz + 0.6, x1 = vers > 0 ? -12.15 : 12.15, z1 = -12.15;
        g.segment([x0, -0.03, z0], [x1, -0.03, z1], 0.09, 0.09, 4);
        g.lueur((x0 + x1) / 2, 0.3, (z0 + z1) / 2, 3, lave[0], lave[1], lave[2], 0.2);
        g.emissif(0);
      }
      // --- lingotières de la halle et de l'atelier : lingots encore rouges, à plat dans le dessus -------
      for (const [x0, z0, x1, z1] of [[-9, -19.5, -4, -18], [5, -16.5, 10, -15], [-19.5, 2, -18, 7], [-13.5, -36.8, -4.5, -35.4], [9.5, -29.2, 14.5, -27.8], [-33.5, -11, -31.5, -3], [-30.5, 4, -28.5, 11]]) {
        const surX = x1 - x0 > z1 - z0, L = surX ? x1 - x0 : z1 - z0, n = Math.floor(L / 0.9);
        for (let i = 0; i < n; i++) {
          const a = (surX ? x0 : z0) + 0.2 + i * (L - 0.4) / n, b = a + (L - 0.4) / n - 0.16, t = h();
          peint(g, t < 0.35 ? [0.16, 0.1, 0.08] : [1, 0.25 + t * 0.4, 0.05 + t * 0.1], t < 0.35 ? 0 : 0.5 + t * 0.5);
          if (surX) boiteEn(g, a, 0.9, z0 + 0.25, b, 0.915, z1 - 0.25); else boiteEn(g, x0 + 0.25, 0.9, a, x1 - 0.25, 0.915, b);
        }
        g.emissif(0);
        g.lueur((x0 + x1) / 2, 1.3, (z0 + z1) / 2, 2.6, lave[0], lave[1], lave[2], 0.16);
      }
      // poche de coulée sur son chariot (halle)
      matiereDe(g, 'metal', [0.24, 0.2, 0.18]);
      g.pousser(); g.deplacer(-16.4, 0.55, -8.2); g.cylindre(1.0, 1.3, 1.65, 14); g.depiler();
      peint(g, [0.95, 0.4, 0.07], 0.85);
      g.pousser(); g.deplacer(-16.4, 2.19, -8.2); g.cylindre(1.12, 1.12, 0.012, 14); g.depiler();
      g.emissif(0);
      matiereDe(g, 'metal', [0.12, 0.11, 0.11]);
      for (const [dx, dz] of [[-0.85, -1.21], [0.85, -1.21], [-0.85, 1.21], [0.85, 1.21]]) { g.pousser(); g.deplacer(-16.4 + dx - 0.25, 0.3, -8.2 + dz); g.tournerZ(Math.PI / 2); g.cylindre(0.3, 0.3, 0.12, 10); g.depiler(); }
      // --- atelier : presses (colonnes et vérins sur les faces), pont de levage, chaînes --------------
      for (const [x0, z0] of [[-11.5, -31.2], [6, -33.6]]) {
        matiereDe(g, 'metal', [0.3, 0.32, 0.34]);
        for (const [dx, dz] of [[0, 0], [2.4, 0], [0, 2.4], [2.4, 2.4]]) g.segment([x0 + dx, 0, z0 + dz], [x0 + dx, 2.2, z0 + dz], 0.16, 0.16, 8);
        peint(g, [0.85, 0.62, 0.1], 0);
        boiteEn(g, x0 - 0.02, 1.6, z0 + 0.3, x0 + 0.02, 2.0, z0 + 2.1);
        peint(g, [1, 0.5, 0.15], 1);
        boiteEn(g, x0 + 0.5, 0.8, z0 - 0.02, x0 + 1.9, 1.0, z0 + 0.02);
        g.emissif(0);
      }
      matiereDe(g, 'metal', [0.3, 0.24, 0.12]);
      boiteEn(g, -15.7, 6.2, -33.4, 15.7, 6.5, -32.9);
      boiteEn(g, -15.7, 6.2, -31.1, 15.7, 6.5, -30.6);
      matiereDe(g, 'metal', [0.18, 0.16, 0.15]);
      boiteEn(g, -6.5, 5.9, -33.6, -4.9, 6.1, -30.4);
      g.segment([-5.7, 5.9, -32], [-5.7, 4.6, -32], 0.05, 0.05, 4);
      g.pousser(); g.deplacer(-5.7, 4.45, -32); g.tournerX(Math.PI / 2); g.cylindre(0.18, 0.18, 0.08, 8); g.depiler();
      // --- salle des fours : bouches rougeoyantes, portes levées, hottes et conduits, gouttes de fonte ----
      for (const z of [-10.5, 0, 10.5]) {
        matiereDe(g, 'metal', [0.16, 0.14, 0.13]);
        boiteEn(g, -38, 0.4, z - 2.4, -37.8, 4.6, z - 1.9);
        boiteEn(g, -38, 0.4, z + 1.9, -37.8, 4.6, z + 2.4);
        boiteEn(g, -38, 4.4, z - 2.4, -37.8, 4.9, z + 2.4);
        peint(g, [1, 0.5, 0.1], 1);
        boiteEn(g, -38, 0.9, z - 1.9, -37.97, 3.0, z + 1.9);
        peint(g, [1, 0.78, 0.35], 1);
        boiteEn(g, -37.97, 1.3, z - 1.2, -37.95, 2.4, z + 1.2);
        g.emissif(0);
        matiereDe(g, 'metal', [0.1, 0.09, 0.09]);
        for (let k = -1.6; k <= 1.65; k += 0.4) boiteEn(g, -37.95, 0.9, z + k - 0.04, -37.88, 3.0, z + k + 0.04);
        matiereDe(g, 'metal', [0.25, 0.2, 0.17]);
        boiteEn(g, -38, 3.05, z - 1.85, -37.9, 4.35, z + 1.85);
        for (let k = -1.5; k <= 1.5; k += 0.75) boiteEn(g, -37.9, 3.1, z + k - 0.05, -37.86, 4.3, z + k + 0.05);
        matiereDe(g, 'metal', [0.2, 0.17, 0.16]);
        boiteEn(g, -38, 5.2, z - 2.8, -37.75, 7.9, z + 2.8);
        g.lueur(-37.6, 1.9, z, 3.6, lave[0], lave[1], lave[2], 0.42);
        peint(g, fonte, 1);
        g.segment([-37.95, 0.9, z + 0.4], [-37.4, -0.35, z + 0.5], 0.06, 0.09, 5);
        g.emissif(0);
      }
      // --- couloir : chaînes et crochets au plafond, signalisation au sol -------------------------
      peint(g, [0.85, 0.62, 0.1], 0);
      for (let x = -30; x < -17; x += 3) boiteEn(g, x, 0.001, -34.05, x + 1.4, 0.013, -33.95);
      matiereDe(g, 'metal', [0.2, 0.18, 0.17]);
      for (const [x, z] of [[-20, -33.2], [-33.9, -27]]) { g.segment([x, 4.2, z], [x, 3.55, z], 0.035, 0.035, 4); g.pousser(); g.deplacer(x, 3.5, z); g.ellipsoide(0.12, 0.16, 0.05, 6, 4); g.depiler(); }
    });
    // --- îlot de coulée : moules ronds à fleur du sol, rayures du rebord, lueur de la lave en dessous ---
    peint(g, [0.1, 0.08, 0.07], 0);
    for (const [x, z] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) { g.pousser(); g.deplacer(x, 0, z); g.cylindre(0.95, 0.95, 0.012, 16); g.depiler(); }
    for (const [x, z] of [[-4.4, -4.4], [4.4, -4.4], [-4.4, 4.4], [4.4, 4.4]]) { peint(g, [1, 0.38, 0.06], 0.9); g.pousser(); g.deplacer(x, 0.012, z); g.cylindre(0.7, 0.7, 0.008, 16); g.depiler(); }
    g.emissif(0);
    peint(g, [0.85, 0.62, 0.1], 0);
    for (const s of [-1, 1]) for (let k = -6; k < 6; k += 1.2) {
      if (Math.abs(k + 0.3) >= 2) boiteEn(g, k, 1.0, s * 6.15 - 0.15, k + 0.6, 1.012, s * 6.15 + 0.15);
      boiteEn(g, s * 6.15 - 0.15, 1.0, k, s * 6.15 + 0.15, 1.012, k + 0.6);
    }
    // crochet du palan, sous le chariot du pont roulant (bien au-dessus des sauts)
    matiereDe(g, 'metal', [0.3, 0.24, 0.12]);
    boiteEn(g, -1.2, 5.3, -0.9, 1.2, 6.5, 0.9);
    matiereDe(g, 'metal', [0.16, 0.15, 0.15]);
    g.segment([-0.15, 5.3, 0], [-0.15, 5.0, 0], 0.04, 0.04, 4); g.segment([0.15, 5.3, 0], [0.15, 5.0, 0], 0.04, 0.04, 4);
    g.pousser(); g.deplacer(0, 4.85, 0); g.tournerX(Math.PI / 2); g.cylindre(0.22, 0.22, 0.1, 10); g.depiler();
    peint(g, [0.85, 0.62, 0.1], 0);
    boiteEn(g, -1.22, 5.6, -0.92, 1.22, 5.75, 0.92);
  };
