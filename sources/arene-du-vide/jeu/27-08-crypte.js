  // =============================================================================================
  // Crypte : ambiance (n° 13) et décor (piliers cannelés, arcs de la voûte, rais de lune et poussière,
  // dallage incrusté d'obsidienne, statue voilée au globe de lumière, tombeaux, niches et bougies).
  // =============================================================================================
  AMBIANCES[13] = { // crypte sous une lune : pierre sombre, flammes de bougies, rais de lune bleu pâle
    neon: [1, 0.64, 0.3], energie: [0.55, 0.72, 1], neb1: [0.06, 0.08, 0.16], neb2: [0.12, 0.1, 0.2], nebForce: 0.3,
    cielHaut: [0.008, 0.01, 0.018], cielBas: [0.025, 0.027, 0.04], ambCiel: [0.36, 0.4, 0.52], ambSol: [0.26, 0.22, 0.2],
    astres: [[0.3, 0.85, 0.42, 0.3, 1, [0.78, 0.82, 0.9], [0.42, 0.45, 0.52]], [-0.5, 0.5, 0.7, 0.04, 1, [0.7, 0.7, 0.72], [0.35, 0.35, 0.4]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.crypte = { roche: [0.3, 0.28, 0.3], corps: true };
  DECORS.crypte = function (D) {
    const { g, h } = D;
    const lune = [0.62, 0.74, 1], flamme = [1, 0.72, 0.34], cire = [0.86, 0.8, 0.68];
    const claire = [0.58, 0.55, 0.52], sombre = [0.17, 0.16, 0.19], obsi = [0.09, 0.085, 0.11], orTerni = [0.55, 0.42, 0.22];
    const piliers = [-16, -9.5, -3, 3, 9.5, 16];

    // Petit groupe de bougies (n) posé en (x, y, z), dans un rayon r.
    function bougies(x, y, z, n, r) {
      for (let i = 0; i < n; i++) {
        const a = h() * Math.PI * 2, d = i ? h.entre(0.4, 1) * r : 0;
        const bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d, ht = h.entre(0.1, 0.34), rr = h.entre(0.03, 0.05);
        peint(g, cire, 0.06);
        g.pousser(); g.deplacer(bx, y, bz); g.cylindre(rr, rr * 0.95, ht, 5); g.depiler();
        peint(g, flamme, 1);
        g.pousser(); g.deplacer(bx, y + ht + 0.01, bz); g.cone(rr * 0.75, 0.09, 3); g.depiler();
        g.lueur(bx, y + ht + 0.06, bz, 0.4, flamme[0], flamme[1], flamme[2], 0.5);
      }
      g.emissif(0);
    }
    // Pavé contre une face de mur : axe 'x' (face à z = f) ou 'z' (face à x = f), normale s (±1) ;
    // u : le long du mur, d : distance à la face.
    function pave(axe, f, s, u0, u1, y0, y1, d0, d1) {
      const a = f + s * d0, b = f + s * d1;
      if (axe === 'x') boiteEn(g, u0, y0, Math.min(a, b), u1, y1, Math.max(a, b));
      else boiteEn(g, Math.min(a, b), y0, u0, Math.max(a, b), y1, u1);
    }
    // Niches funéraires (creux sombres, seuil de pierre claire, certaines scellées, d'autres avec une bougie).
    function niches(axe, f, s, a0, a1, ys, hn, pBougie) {
      const L = 1.4, pas = 1.85, n = Math.floor((a1 - a0 + 0.45) / pas);
      const deb = (a0 + a1) / 2 - (n * pas - 0.45) / 2;
      for (const y of ys) for (let i = 0; i < n; i++) {
        const a = deb + i * pas, b = a + L;
        peint(g, [0.025, 0.022, 0.03], 0);
        pave(axe, f, s, a, b, y, y + hn, 0, 0.02);
        matiereDe(g, 'roche', claire);
        pave(axe, f, s, a - 0.08, b + 0.08, y - 0.09, y, 0, 0.12);
        const t = h();
        if (t < 0.3) { matiereDe(g, 'roche', [0.44, 0.41, 0.4]); pave(axe, f, s, a + 0.07, b - 0.07, y + 0.05, y + hn - 0.05, 0.02, 0.045); }
        else if (t < 0.3 + pBougie) {
          const u = h.entre(a + 0.3, b - 0.3), d = 0.07;
          bougies(axe === 'x' ? u : f + s * d, y, axe === 'x' ? f + s * d : u, 1 + Math.floor(h() * 2), 0.04);
        }
      }
    }
    // Encadrement de porte : deux jambages et un linteau (le passage reste haut de 3,6 m au moins).
    function porte(axe, w, a, b, y0, haut) {
      matiereDe(g, 'roche', claire);
      if (axe === 'x') {
        boiteEn(g, a - 0.24, y0, w - 0.4, a, y0 + haut, w + 0.4); boiteEn(g, b, y0, w - 0.4, b + 0.24, y0 + haut, w + 0.4);
        boiteEn(g, a - 0.24, y0 + haut - 0.3, w - 0.38, b + 0.24, y0 + haut, w + 0.38);
      } else {
        boiteEn(g, w - 0.4, y0, a - 0.24, w + 0.4, y0 + haut, a); boiteEn(g, w - 0.4, y0, b, w + 0.4, y0 + haut, b + 0.24);
        boiteEn(g, w - 0.38, y0 + haut - 0.3, a - 0.24, w + 0.38, y0 + haut, b + 0.24);
      }
    }
    // Tombeau : socle, couvercle débordant, bandeau d'or terni, disques gravés sur les grandes faces.
    function tombeau(x0, z0, x1, z1, y0, y1, avecBougies) {
      matiereDe(g, 'roche', sombre);
      boiteEn(g, x0 - 0.07, y0, z0 - 0.07, x1 + 0.07, y0 + 0.16, z1 + 0.07);
      matiereDe(g, 'cristal', [0.12, 0.11, 0.14]);
      boiteEn(g, x0 - 0.06, y1 - 0.13, z0 - 0.06, x1 + 0.06, y1 + 0.05, z1 + 0.06);
      matiereDe(g, 'metal', orTerni);
      boiteEn(g, x0 - 0.025, y1 - 0.21, z0 - 0.025, x1 + 0.025, y1 - 0.13, z1 + 0.025);
      const surX = x1 - x0 >= z1 - z0, L = surX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.floor(L / 0.95)), ym = (y0 + y1) / 2 - 0.03;
      for (let i = 0; i < n; i++) {
        const u = (surX ? x0 : z0) + (i + 0.5) * L / n;
        for (const cote of [0, 1]) {
          g.pousser();
          if (surX) { g.deplacer(u, ym, cote ? z1 : z0 - 0.025); g.tournerX(Math.PI / 2); }
          else { g.deplacer(cote ? x1 : x0 - 0.025, ym, u); g.tournerZ(-Math.PI / 2); }
          g.cylindre(0.17, 0.17, 0.03, 8);
          g.depiler();
        }
      }
      if (avecBougies) {
        bougies(x0 + 0.14, y1 + 0.05, z0 + 0.14, 2, 0.05);
        bougies(x1 - 0.14, y1 + 0.05, z1 - 0.14, 3, 0.06);
      }
    }

    // --- nef : dallage incrusté (anneaux autour de la zone centrale) ---------------------------
    matiereDe(g, 'cristal', obsi);
    for (const r of [4.1, 4.45, 7.2]) {
      const c = [];
      for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2; c.push([Math.cos(a) * r, 0, Math.sin(a) * r]); }
      g.tube(c, r > 7 ? 0.05 : 0.07, 4);
    }
    // --- voûte : arcs transversaux, d'un pilier à l'autre ---------------------------------------
    matiereDe(g, 'roche', claire);
    for (const x of piliers) {
      const c = [];
      for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI; c.push([x, 9.15 + 2.7 * Math.sin(t), -5.3 * Math.cos(t)]); }
      g.tube(c, 0.32, 6);
    }
    // --- rais de lune sous les fentes de la voûte, et poussière en suspension -------------------
    const sd = [0.32, 0.92, 0.22];
    for (const xs of [-12.9, -6.4, 6.4, 12.9]) for (let zs = -8.4; zs <= 8.5; zs += 2.1) for (const y of [11.2, 9.4, 7.6, 5.8, 4, 2.2, 0.6]) {
      const k = (12 - y) / sd[1], x = xs - sd[0] * k, z = zs - sd[2] * k;
      if ((y < 4.8 && Math.abs(z) > 4.6) || Math.abs(x) > 20.4 || Math.abs(z) > 9.5) continue;
      g.lueur(x, y, z, 1.5, lune[0], lune[1], lune[2], 0.06);
    }
    for (let i = 0; i < 110; i++) {
      const x = h.entre(-20.5, 20.5), y = h.entre(0.6, 11.5), z = h.entre(-4.8, 4.8), c = h() < 0.6 ? lune : [1, 0.86, 0.66];
      g.lueur(x, y, z, h.entre(0.035, 0.07), c[0], c[1], c[2], 0.45);
    }

    doubler(D, () => {
      // --- piliers de marbre : base sombre, tore, cannelures, chapiteau évasé -------------------
      for (const x of piliers) {
        const z = -5.9, x0 = x - 0.9, x1 = x + 0.9, z0 = z - 0.9, z1 = z + 0.9;
        matiereDe(g, 'roche', sombre);
        boiteEn(g, x0 - 0.16, 0, z0 - 0.16, x1 + 0.16, 0.42, z1 + 0.16);
        matiereDe(g, 'roche', claire);
        boiteEn(g, x0 - 0.08, 0.42, z0 - 0.08, x1 + 0.08, 0.6, z1 + 0.08);
        peint(g, [0.47, 0.45, 0.49], 0);
        for (const k of [-0.5, 0, 0.5]) {
          boiteEn(g, x + k - 0.05, 0.7, z0 - 0.015, x + k + 0.05, 7.9, z0); boiteEn(g, x + k - 0.05, 0.7, z1, x + k + 0.05, 7.9, z1 + 0.015);
          boiteEn(g, x0 - 0.015, 0.7, z + k - 0.05, x0, 7.9, z + k + 0.05); boiteEn(g, x1, 0.7, z + k - 0.05, x1 + 0.015, 7.9, z + k + 0.05);
        }
        matiereDe(g, 'roche', claire);
        boiteEn(g, x0 - 0.1, 7.9, z0 - 0.1, x1 + 0.1, 8.15, z1 + 0.1);
        g.pousser(); g.deplacer(x, 8.5, z); g.boite(2.0, 0.7, 2.0, 1.28, 1.28); g.depiler();
        matiereDe(g, 'roche', sombre);
        boiteEn(g, x0 - 0.45, 8.85, z0 - 0.45, x1 + 0.45, 9.15, z1 + 0.45);
      }
      // arcades au-dessus des piliers (le long de la rangée)
      matiereDe(g, 'roche', claire);
      for (let i = 0; i + 1 < piliers.length; i++) {
        const xa = piliers[i] + 0.9, xb = piliers[i + 1] - 0.9, xm = (xa + xb) / 2, r = (xb - xa) / 2, c = [];
        for (let k = 0; k <= 12; k++) { const t = k / 12 * Math.PI; c.push([xm - r * Math.cos(t), 9.15 + 0.85 * r * Math.sin(t), -5.9]); }
        g.tube(c, 0.26, 6);
      }
      // bandeau sous le bord de la tribune, côté nef
      matiereDe(g, 'roche', claire);
      boiteEn(g, -21, 3.62, -5.08, 21, 4.0, -4.96);
      // grandes niches aveugles au-dessus de la tribune (mur de la nef, face z = −9,7)
      for (let i = 0; i + 1 < piliers.length; i++) {
        const xm = (piliers[i] + piliers[i + 1]) / 2;
        peint(g, [0.03, 0.03, 0.04], 0); pave('x', -9.7, 1, xm - 0.9, xm + 0.9, 8.4, 11.2, 0, 0.02);
        matiereDe(g, 'roche', claire); pave('x', -9.7, 1, xm - 1.05, xm + 1.05, 8.25, 8.4, 0, 0.12); pave('x', -9.7, 1, xm - 1.05, xm + 1.05, 11.2, 11.4, 0, 0.08);
      }
      // balustrades de la tribune : main courante et panneaux
      for (const [a, b] of [[-8.6, -3.9], [3.9, 8.6]]) {
        matiereDe(g, 'roche', claire); boiteEn(g, a - 0.03, 5.38, -5.34, b + 0.03, 5.45, -4.96);
        peint(g, [0.3, 0.28, 0.3], 0);
        for (let x = a + 0.25; x < b - 0.2; x += 0.55) boiteEn(g, x, 4.62, -5.0, x + 0.3, 5.25, -4.985);
      }
      // dallage : bordures d'obsidienne le long de la nef et losanges entre les piliers
      matiereDe(g, 'cristal', obsi);
      g.tube([[-20.6, 0, -4.55], [20.6, 0, -4.55]], 0.06, 4);
      for (const xc of [-6.25, -17.6]) g.tube([[xc - 1.7, 0, 0], [xc, 0, -1.7], [xc + 1.7, 0, 0], [xc, 0, 1.7], [xc - 1.7, 0, 0]], 0.06, 4);
      // pont : bordures et clé sous le tablier
      matiereDe(g, 'roche', claire);
      boiteEn(g, -1.66, 3.62, -5, -1.54, 4.5, 5);
      g.tube([[-1.6, 3.85, -4.9], [-1.6, 3.6, 0], [-1.6, 3.85, 4.9]], 0.12, 5);

      // --- abside : statue voilée, sans visage, qui tient un globe de lumière ---------------------
      const marbreStatue = [0.6, 0.59, 0.64];
      matiereDe(g, 'roche', marbreStatue);
      g.pousser(); g.deplacer(-26.5, 3.9, 0); g.boite(2.3, 5.4, 2.9, 0.78, 0.8); g.depiler();
      // plis de la robe
      matiereDe(g, 'roche', [0.5, 0.49, 0.54]);
      for (const zz of [-0.9, -0.3, 0.3, 0.9]) g.tube([[-25.4, 1.3, zz * 1.05], [-25.68, 6.4, zz * 0.78]], [0.1, 0.05], 5);
      matiereDe(g, 'roche', marbreStatue);
      g.pousser(); g.deplacer(-26.5, 6.75, 0); g.ellipsoide(0.95, 0.62, 1.3, 10, 5); g.depiler();
      g.pousser(); g.deplacer(-26.45, 6.9, 0); g.cylindre(0.92, 0.1, 2.75, 10); g.depiler();
      peint(g, [0.008, 0.008, 0.012], 0);
      g.pousser(); g.deplacer(-25.86, 7.75, 0); g.ellipsoide(0.12, 0.48, 0.34, 8, 4); g.depiler();
      matiereDe(g, 'roche', marbreStatue);
      for (const s of [-1, 1]) g.tube([[-26.3, 6.7, s * 1.12], [-25.35, 6.0, s * 0.88], [-24.85, 6.4, s * 0.4]], [0.28, 0.22, 0.16], 7);
      peint(g, lune, 1);
      g.pousser(); g.deplacer(-24.6, 6.9, 0); g.sphere(0.42, 12, 8); g.depiler();
      g.emissif(0);
      g.lueur(-24.6, 6.9, 0, 3.4, lune[0], lune[1], lune[2], 0.4);
      g.lueur(-24.6, 6.9, 0, 1.3, 1, 1, 1, 0.65);
      // auréole d'or terni et rayons derrière la tête
      matiereDe(g, 'metal', orTerni);
      const au = [];
      for (let i = 0; i <= 30; i++) { const a = i / 30 * Math.PI * 2; au.push([-27.45, 8.35 + Math.cos(a) * 1.4, Math.sin(a) * 1.4]); }
      g.tube(au, 0.08, 5);
      for (let i = 0; i < 12; i++) {
        const a = (i + 0.5) / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        if (8.35 + c * 1.95 > 9.9) continue;
        g.pointe([-27.5, 8.35 + c * 1.45, s * 1.45], [-27.55, 8.35 + c * 1.95, s * 1.95], 0.06, 4);
      }
      // cercles du mur du fond, à peine lumineux
      peint(g, [0.25, 0.34, 0.6], 0.45);
      for (const r of [2.7, 3.2]) {
        const c = [];
        for (let i = 0; i <= 44; i++) { const a = i / 44 * Math.PI * 2; c.push([-27.66, 6.3 + Math.cos(a) * r, Math.sin(a) * r]); }
        g.tube(c, 0.05, 4);
      }
      g.emissif(0);
      // estrade : liseré d'or et bougies au bord
      matiereDe(g, 'metal', orTerni);
      boiteEn(g, -23.56, 1.08, -2.56, -23.44, 1.23, 2.56);
      boiteEn(g, -27.7, 1.08, -2.56, -23.44, 1.23, -2.44); boiteEn(g, -27.7, 1.08, 2.44, -23.44, 1.23, 2.56);
      for (const z of [-2.25, -1.45, 1.45, 2.25]) bougies(-23.62, 1.2, z, 2, 0.06);
      // niches hautes des murs de l'abside, avec bougies
      niches('x', -5.7, 1, -27.4, -21.6, [2.2], 1.1, 0.7);
      niches('x', 5.7, -1, -27.4, -21.6, [2.2], 1.1, 0.7);
      // arc de l'entrée de l'abside (bout de la nef, face x = −20,7)
      matiereDe(g, 'roche', claire);
      const ar = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16 * Math.PI; ar.push([-20.62, 7.6 + 1.9 * Math.sin(t), -4.4 * Math.cos(t)]); }
      g.tube(ar, 0.28, 6);
      boiteEn(g, -20.72, 0, -4.7, -20.5, 7.6, -4.4); boiteEn(g, -20.72, 0, 4.4, -20.5, 7.6, 4.7);

      // --- tombeaux --------------------------------------------------------------------------
      tombeau(-15, -19.4, -12.6, -18.2, 0, 1.1, true);
      tombeau(-8.6, -17.5, -7.4, -15, 0, 1.1, false);
      tombeau(-1.5, -18.5, 1.5, -15, 0, 1.3, true);
      tombeau(7.4, -14, 8.6, -11.5, 0, 1.1, true);
      tombeau(18.6, -17, 20.4, -14.6, 0, 1.1, false);
      tombeau(-13.2, -21.5, -12, -19, 4.5, 5.6, true);
      tombeau(-1.8, -18.2, 1.8, -16.4, 4.5, 5.8, false);
      tombeau(10, -14.2, 11.2, -11.8, 4.5, 5.6, true);
      tombeau(-5.4, -1.3, -4.2, 1.3, 0, 1.0, true);

      // --- niches funéraires des caveaux ------------------------------------------------------
      niches('x', -23.25, 1, -20.5, -4.5, [1.1], 0.9, 0.35);
      niches('x', -23.25, 1, -3.5, 3.5, [0.7, 2.0], 0.8, 0.4);
      niches('x', -23.25, 1, 4.5, 20.5, [1.1], 0.9, 0.35);
      niches('z', -20.7, 1, -19.5, -10.6, [1.1], 0.9, 0.4);
      niches('z', 20.7, -1, -19.5, -10.6, [1.1], 0.9, 0.3);
      niches('x', -23.25, 1, -20.5, -8.5, [5.6], 0.9, 0.35);
      niches('x', -23.25, 1, -7.5, 7.5, [5.6], 0.9, 0.35);
      niches('x', -23.25, 1, 8.5, 20.5, [5.6], 0.9, 0.35);

      // --- encadrements des portes -----------------------------------------------------------
      for (const [a, b] of [[-9.4, -6.6], [-1.3, 1.3], [15.2, 18]]) porte('x', -10, a, b, 0, 4.0);
      for (const [a, b] of [[-19.5, -17], [16.5, 19]]) porte('x', -20, a, b, 0, 4.0);
      porte('z', -12, -16.8, -14.2, 0, 4.0);
      porte('z', -4, -22.9, -20.6, 0, 4.0); porte('z', -4, -13.6, -11, 0, 4.0);
      porte('z', 4, -22.9, -20.6, 0, 4.0); porte('z', 4, -18.5, -15.9, 0, 4.0);
      porte('z', 12, -13.4, -10.8, 0, 4.0);
      porte('z', -8, -22.6, -20.1, 4.5, 4.0); porte('z', -8, -15, -12.5, 4.5, 4.0);
      porte('z', 8, -20.5, -18, 4.5, 4.0); porte('z', 8, -14, -11.5, 4.5, 4.0);
      for (const [a, b] of [[-15.5, -13], [-6.6, -4.1], [12.5, 15]]) porte('x', -10, a, b, 4.5, 3.4);

      // --- colonnes des salles hautes : base, cannelures, chapiteau sous le plafond --------------
      for (const [x, z] of [[-11.5, -16.5], [-18.5, -12.5], [-4, -13.2], [4, -13.2], [17.5, -15.5]]) {
        const x0 = x - 0.7, x1 = x + 0.7, z0 = z - 0.7, z1 = z + 0.7;
        matiereDe(g, 'roche', sombre); boiteEn(g, x0 - 0.14, 4.5, z0 - 0.14, x1 + 0.14, 4.85, z1 + 0.14);
        peint(g, [0.47, 0.45, 0.49], 0);
        for (const k of [-0.35, 0.35]) {
          boiteEn(g, x + k - 0.05, 5.0, z0 - 0.015, x + k + 0.05, 7.8, z0); boiteEn(g, x + k - 0.05, 5.0, z1, x + k + 0.05, 7.8, z1 + 0.015);
          boiteEn(g, x0 - 0.015, 5.0, z + k - 0.05, x0, 7.8, z + k + 0.05); boiteEn(g, x1, 5.0, z + k - 0.05, x1 + 0.015, 7.8, z + k + 0.05);
        }
        matiereDe(g, 'roche', claire); g.pousser(); g.deplacer(x, 8.15, z); g.boite(1.45, 0.7, 1.45, 1.3, 1.3); g.depiler();
      }
      // --- tour : bougies sur les paliers, dans les coins --------------------------------------
      bougies(-21.47, 1.125, -13.97, 3, 0.07);
      bougies(-30.53, 2.25, -13.97, 3, 0.07);
      bougies(-30.53, 3.375, -23.08, 3, 0.07);
      bougies(-21.47, 4.5, -23.08, 2, 0.06);
    });
  };
