  // =============================================================================================
  // Caserne : ambiance (n° 8) et décor (murs peints en kaki, soubassements sombres, carrelage ocre,
  // lampes à incandescence sous abat-jour, grand emblème lumineux au bout de l'allée, bannières,
  // gradins du briefing, lits superposés, râteliers, réfectoire, tapis et prises d'escalade).
  // =============================================================================================
  AMBIANCES[8] = { // garnison : pénombre chaude, ampoules orangées, peinture kaki
    neon: [1, 0.58, 0.24], energie: [1, 0.5, 0.14], neb1: [0.1, 0.08, 0.05], neb2: [0.16, 0.09, 0.04], nebForce: 0.15,
    cielHaut: [0.008, 0.006, 0.004], cielBas: [0.02, 0.016, 0.01], ambCiel: [0.4, 0.39, 0.32], ambSol: [0.25, 0.23, 0.17],
    astres: [[0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.caserne = { metalSous: [0.3, 0.28, 0.22] };
  DECORS.caserne = function (D) {
    const { g, A } = D, PI = Math.PI;
    const kaki = [0.27, 0.32, 0.16], kakiSombre = [0.13, 0.16, 0.08], sable = [0.6, 0.53, 0.36], orange = [1, 0.55, 0.18];
    const ambre = [1, 0.74, 0.4], bronze = [0.2, 0.14, 0.09];
    interieur(D, { toits: [], murs: ['coque'], lumiere: ambre, ecran: [1, 0.62, 0.24], sansTuyaux: true });
    // quadrilatère plat, éclairé du côté opposé à « dedans »
    const quad = (pts, dedans) => g.face(pts, dedans);
    // --- murs peints : kaki sur toute la face, soubassement sombre et lisse sable au-dessus de chaque sol ---
    for (const s of A.S) {
      if (s.r || O.MATIERES[s.m] !== 'coque') continue;
      const lx = s.x1 - s.x0, ly = s.y1 - s.y0, lz = s.z1 - s.z0;
      if (ly < 1.2 || Math.min(lx, lz) > 1 || Math.max(lx, lz) < 1.4) continue;
      const surX = lx >= lz, a0 = surX ? s.x0 : s.z0, a1 = surX ? s.x1 : s.z1;
      for (const sg of [-1, 1]) {
        const f = surX ? (sg < 0 ? s.z0 : s.z1) : (sg < 0 ? s.x0 : s.x1);
        const mx = surX ? (a0 + a1) / 2 : f + sg, mz = surX ? f + sg : (a0 + a1) / 2;
        const sols = [];
        for (const yy of [s.y0 + 0.6, 5.1]) {
          if (yy > s.y1) continue;
          const sol = O.solSous(A, mx, yy, mz, 14, 0.15, 0.15);
          if (sol > -1e8 && !sols.includes(sol)) sols.push(sol);
        }
        if (!sols.length) continue;                       // face tournée vers le vide
        const P = (a, y, d) => surX ? [a, y, f + sg * d] : [f + sg * d, y, a];
        const dedans = P((a0 + a1) / 2, (s.y0 + s.y1) / 2, -0.2);
        const plaque = (b0, b1, y0, y1, d) => quad([P(b0, y0, d), P(b1, y0, d), P(b1, y1, d), P(b0, y1, d)], dedans);
        matiereDe(g, 'coque', kaki);
        plaque(a0, a1, s.y0, s.y1, 0.012);
        for (const sol of sols) {
          if (sol < s.y0 - 0.05 || s.y1 - sol < 1.4) continue;
          matiereDe(g, 'coque', kakiSombre);
          plaque(a0, a1, Math.max(sol, s.y0), sol + 1.2, 0.02);
          matiereDe(g, 'metal', sable);
          plaque(a0, a1, sol + 1.2, sol + 1.28, 0.04);
          quad([P(a0, sol + 1.28, 0.04), P(a1, sol + 1.28, 0.04), P(a1, sol + 1.28, 0), P(a0, sol + 1.28, 0)], P(a0, sol, 0.02));
        }
      }
    }
    // --- conduites le long de l'allée (sous les coursives) et des couloirs de ronde -----------------------
    for (const s of A.S) {
      if (s.r || O.MATIERES[s.m] !== 'coque' || s.y0 > 0.05 || s.y1 < 3.7) continue;
      const lx = s.x1 - s.x0, lz = s.z1 - s.z0, surX = lx >= lz;
      if (Math.min(lx, lz) > 1 || Math.max(lx, lz) < 1.4) continue;
      for (const sg of [-1, 1]) {
        const f = surX ? (sg < 0 ? s.z0 : s.z1) : (sg < 0 ? s.x0 : s.x1), af = Math.abs(f);
        if (!(surX ? [30.6, 33.4] : [5, 17.6, 20.4]).some((v) => Math.abs(af - v) < 0.02)) continue;
        const a0 = (surX ? s.x0 : s.z0) + 0.05, a1 = (surX ? s.x1 : s.z1) - 0.05;
        const P = (a, y, d) => surX ? [a, y, f + sg * d] : [f + sg * d, y, a];
        matiereDe(g, 'metal', [0.3, 0.29, 0.25]);
        g.tube([P(a0, 2.9, 0.13), P(a1, 2.9, 0.13)], 0.075, 6);
        matiereDe(g, 'metal', [0.6, 0.36, 0.18]);
        g.tube([P(a0, 3.16, 0.11), P(a1, 3.16, 0.11)], 0.055, 6);
        matiereDe(g, 'metal', [0.15, 0.14, 0.12]);
        for (let a = a0 + 0.8; a < a1 - 0.3; a += 4) {
          const p = P(a - 0.05, 2.78, 0), q = P(a + 0.05, 3.26, 0.22);
          boiteEn(g, Math.min(p[0], q[0]), 2.78, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 3.26, Math.max(p[2], q[2]));
        }
      }
    }
    // --- sols : carrelage ocre (allée, salles), dalles de métal brun (couloirs de ronde) ------------------
    const sol = (x0, z0, x1, z1, y, m, c) => { matiereDe(g, m, c); quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [x0, y - 1, z0]); };
    sol(-5, -30, 5, 30, 0.006, 'dalle', [0.5, 0.36, 0.24]);
    sol(-1.1, -19.5, 1.1, 19.5, 0.01, 'coque', [0.3, 0.3, 0.17]);
    peint(g, orange, 0.25);
    for (const x of [-1.3, 1.16]) boiteEn(g, x, 0, -19.5, x + 0.14, 0.014, 19.5);
    g.emissif(0);
    // --- lampes à incandescence : abat-jour émaillé, fil jusqu'au plafond -----------------------------
    const plafond = (x, y, z) => {
      let p = y + 30;
      for (const s of A.S) if (!s.r && s.y0 > y && s.y0 < p && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) p = s.y0;
      return p;
    };
    for (const l of A.lum) {
      const [x, y, z] = l, yc = plafond(x, y, z), petit = yc - y < 0.6;
      matiereDe(g, 'metal', [0.1, 0.09, 0.08]);
      if (yc - y > 0.35) g.segment([x, y + 0.3, z], [x, yc, z], 0.02, 0.02, 4);
      matiereDe(g, 'coque', [0.3, 0.33, 0.18]);
      g.pousser(); g.deplacer(x, y + 0.05, z); g.cylindre(petit ? 0.3 : 0.46, 0.12, petit ? 0.2 : 0.26, 8); g.depiler();
      peint(g, [l[3], l[4] * 0.95, l[5] * 0.8], 0.85);
      g.pousser(); g.deplacer(x, y + 0.04, z); g.cylindre(petit ? 0.27 : 0.42, petit ? 0.27 : 0.42, 0.012, 8); g.depiler();
      g.emissif(0);
    }
    // --- emblème lumineux au bout de l'allée (hexagone, chevrons, étoile, ailes) --------------------------
    const embleme = () => {
      const cy = 8.4, hex = (r) => [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(PI / 2 + k * PI / 3) * r, cy + Math.sin(PI / 2 + k * PI / 3) * r]);
      const pr = (c, ep, z) => { g.pousser(); g.deplacer(0, 0, z); g.prisme(c, ep); g.depiler(); };
      matiereDe(g, 'metal', bronze);
      pr(hex(3.55), 0.05, -29.975);
      // anneau : six trapèzes lumineux
      const H = hex(3.45), h = hex(3.08);
      peint(g, orange, 1);
      for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; pr([H[k], H[j], h[j], h[k]], 0.05, -29.93); }
      // trois chevrons montants
      peint(g, ambre, 0.95);
      for (const [ya, w] of [[8.15, 1.85], [7.35, 1.6], [6.55, 1.35]]) {
        const t = 0.36, d = w * 0.55;
        pr([[-w, ya - d], [0, ya], [w, ya - d], [w, ya - d - t], [0, ya - t], [-w, ya - d - t]], 0.05, -29.93);
      }
      // étoile à quatre branches
      peint(g, [1, 0.9, 0.7], 1);
      const et = [];
      for (let k = 0; k < 8; k++) { const r = k % 2 ? 0.26 : 1.0, a = PI / 2 + k * PI / 4; et.push([Math.cos(a) * r, 9.75 + Math.sin(a) * r]); }
      pr(et, 0.05, -29.92);
      // ailes : quatre pennes de chaque côté, au-delà de l'hexagone
      peint(g, orange, 0.75);
      for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) {
        const y = 10.2 - k * 0.62, xo = 4.7 - k * 0.32;
        const c = [[3.05, y - 0.32], [xo, y + 0.12], [xo, y + 0.38], [3.05, y + 0.02]].map(([x, yy]) => [x * sx, yy]);
        if (sx < 0) c.reverse();
        pr(c, 0.04, -29.95);
      }
      // colonnes de lumière de part et d'autre
      peint(g, orange, 1);
      for (const x of [-4.86, 4.7]) boiteEn(g, x, 4.7, -30, x + 0.16, 12.2, -29.95);
      g.emissif(0);
      g.lueur(0, 8.4, -29.5, 7.5, 1, 0.52, 0.18, 0.2);
      g.lueur(0, 9.75, -29.7, 2.4, 1, 0.85, 0.6, 0.35);
    };
    // --- bannière kaki suspendue sur un mur de l'allée (face x = fx, tournée vers +x) ----------------------
    const banniere = (fx, z) => {
      const y0 = 8.5, y1 = 11.8, x = fx + 0.03, w = 0.8;
      matiereDe(g, 'metal', [0.12, 0.1, 0.08]);
      g.segment([fx + 0.06, y1 + 0.08, z - w - 0.12], [fx + 0.06, y1 + 0.08, z + w + 0.12], 0.035, 0.035, 5);
      peint(g, kaki, 0);
      quad([[x, y0 + 0.4, z - w], [x, y1, z - w], [x, y1, z + w], [x, y0 + 0.4, z + w]], [fx - 1, y1, z]);
      quad([[x, y0 + 0.4, z - w], [x, y0 + 0.4, z + w], [x, y0, z]], [fx - 1, y1, z]);
      peint(g, orange, 0.55);
      const yc = 10.55, x2 = x + 0.012;
      quad([[x2, yc - 0.6, z], [x2, yc, z + 0.45], [x2, yc + 0.6, z], [x2, yc, z - 0.45]], [fx - 1, yc, z]);
      peint(g, sable, 0.1);
      for (const yy of [9.4, 9.1]) quad([[x2, yy, z - 0.45], [x2, yy, z + 0.45], [x2, yy + 0.12, z + 0.45], [x2, yy + 0.12, z - 0.45]], [fx - 1, yy, z]);
      g.emissif(0);
    };
    doubler(D, () => {
      embleme();
      for (const z of [-24.5, -16, 16, 24.5]) banniere(-5, z);
      // sols des salles de l'ouest
      sol(-17, -30, -5.6, -8, 0.006, 'dalle', [0.5, 0.44, 0.33]);
      sol(-17, -30, -5.6, -8, 4.506, 'dalle', [0.48, 0.42, 0.31]);
      sol(-17, -8, -5.6, 8, 0.006, 'dalle', [0.36, 0.33, 0.24]);
      sol(-17, 8, -5.6, 16, 0.006, 'dalle', [0.52, 0.34, 0.24]);
      sol(-17, 16, -5.6, 30, 0.006, 'coque', [0.25, 0.3, 0.17]);
      sol(-20.4, -30.6, -17.6, 30.6, 0.006, 'dalle', [0.36, 0.32, 0.26]);
      sol(-20.4, -33.4, 20.4, -30.6, 0.006, 'dalle', [0.36, 0.32, 0.26]);
      // --- dortoirs : lits superposés (couvertures, oreillers, montants), casiers le long du mur du fond ---
      for (const y of [0, 4.5]) {
        for (const [x0, z0, x1, z1] of [[-16.7, -29.6, -14.9, -25.4], [-12.6, -21.4, -10.8, -18.2]]) {
          // couverture et oreiller sur la couchette du haut
          matiereDe(g, 'coque', kaki);
          boiteEn(g, x0 + 0.06, y + 1.8, z0 + 0.5, x1 - 0.06, y + 1.86, z1 - 0.06);
          peint(g, [0.8, 0.77, 0.68], 0);
          boiteEn(g, x0 + 0.2, y + 1.8, z0 + 0.08, x1 - 0.2, y + 1.9, z0 + 0.45);
          // tout autour : matelas clair, couverture kaki, creux sombre entre les deux couchettes
          const tour = (y0, y1, d, c, m) => {
            matiereDe(g, m, c);
            const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
            quad([[x0 - d, y0, z0], [x0 - d, y0, z1], [x0 - d, y1, z1], [x0 - d, y1, z0]], [cx, y0, cz]);
            quad([[x1 + d, y0, z1], [x1 + d, y0, z0], [x1 + d, y1, z0], [x1 + d, y1, z1]], [cx, y0, cz]);
            quad([[x1, y0, z0 - d], [x0, y0, z0 - d], [x0, y1, z0 - d], [x1, y1, z0 - d]], [cx, y0, cz]);
            quad([[x0, y0, z1 + d], [x1, y0, z1 + d], [x1, y1, z1 + d], [x0, y1, z1 + d]], [cx, y0, cz]);
          };
          tour(y + 0.42, y + 0.66, 0.012, [0.72, 0.7, 0.62], 'peinture');
          tour(y + 0.66, y + 0.86, 0.016, kaki, 'coque');
          tour(y + 0.86, y + 1.4, 0.012, [0.035, 0.035, 0.03], 'peinture');
          tour(y + 1.4, y + 1.6, 0.012, [0.72, 0.7, 0.62], 'peinture');
          tour(y + 1.6, y + 1.8, 0.016, kaki, 'coque');
          // montants d'acier aux quatre coins
          matiereDe(g, 'metal', [0.14, 0.13, 0.11]);
          for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) boiteEn(g, x - 0.04, y, z - 0.04, x + 0.04, y + 1.86, z + 0.04);
        }
        // casiers kaki contre le mur du bout (face z = −30), de part et d'autre de la porte
        for (let x = -8.75; x < -5.8; x += 0.62) {
          matiereDe(g, 'coque', [0.36, 0.37, 0.2]);
          boiteEn(g, x, y, -30, x + 0.58, y + 2.05, -29.8);
          matiereDe(g, 'metal', [0.12, 0.12, 0.1]);
          for (let k = 0; k < 3; k++) { const yy = y + 1.65 + k * 0.09; quad([[x + 0.12, yy, -29.79], [x + 0.46, yy, -29.79], [x + 0.46, yy + 0.04, -29.79], [x + 0.12, yy + 0.04, -29.79]], [x, yy, -30]); }
          peint(g, sable, 0); boiteEn(g, x + 0.44, y + 1.0, -29.8, x + 0.5, y + 1.18, -29.76);
        }
      }
      // --- armurerie : râteliers d'armes (cloison z = −16, côté sud), établi ---------------------------------
      for (const xr of [-10.4, -7.3]) {
        matiereDe(g, 'metal', [0.2, 0.19, 0.16]);
        boiteEn(g, xr - 1.3, 0.35, -15.7, xr + 1.3, 2.35, -15.65);
        boiteEn(g, xr - 1.3, 0.35, -15.65, xr + 1.3, 0.5, -15.5);
        for (let k = 0; k < 6; k++) {
          const x = xr - 1.05 + k * 0.42;
          matiereDe(g, 'metal', [0.14, 0.14, 0.13]);
          boiteEn(g, x - 0.04, 0.5, -15.62, x + 0.04, 2.1, -15.54);
          matiereDe(g, 'coque', kakiSombre);
          boiteEn(g, x - 0.07, 0.5, -15.64, x + 0.07, 1.05, -15.5);
          peint(g, orange, 0.6); boiteEn(g, x - 0.02, 1.5, -15.55, x + 0.02, 1.58, -15.52); g.emissif(0);
        }
      }
      matiereDe(g, 'metal', [0.16, 0.15, 0.13]);
      boiteEn(g, -12.3, 1.3, -13.0, -9.7, 1.34, -11.4);
      peint(g, kaki, 0); boiteEn(g, -11.8, 1.3, -12.7, -11.0, 1.4, -12.2); boiteEn(g, -10.6, 1.3, -12.1, -10.0, 1.38, -11.6);
      // --- salle radio : cadrans et voyants sur le pupitre (face x = −15,7) ---------------------------------
      matiereDe(g, 'metal', [0.12, 0.12, 0.1]);
      boiteEn(g, -15.7, 4.8, -13.3, -15.66, 5.45, -10.7);
      for (let k = 0; k < 6; k++) {
        const z = -13 + k * 0.42;
        peint(g, k % 3 === 1 ? [0.5, 1, 0.4] : ambre, 0.9);
        g.pousser(); g.deplacer(-15.66, 5.2, z); g.tournerZ(-PI / 2); g.cylindre(0.11, 0.11, 0.02, 10); g.depiler();
        peint(g, orange, 1); boiteEn(g, -15.66, 4.92, z - 0.05, -15.64, 4.98, z + 0.05);
      }
      g.emissif(0);
      // --- briefing : grand tableau tactique au-dessus de la baie, coussins des gradins, liseré des marches ---
      matiereDe(g, 'metal', [0.12, 0.11, 0.09]);
      boiteEn(g, -5.68, 4.7, -3.3, -5.6, 7.85, 3.3);
      peint(g, [0.08, 0.1, 0.06], 0.3);
      quad([[-5.7, 4.85, 3.15], [-5.7, 4.85, -3.15], [-5.7, 7.7, -3.15], [-5.7, 7.7, 3.15]], [-5.5, 6, 0]);
      peint(g, orange, 0.95);
      for (const [cz, cy2, r] of [[-1.7, 6.6, 0.55], [0.3, 5.7, 0.42], [1.9, 6.9, 0.38]]) {
        const pts = [0, 1, 2, 3, 4, 5].map((k) => [-5.71, cy2 + Math.sin(k * PI / 3) * r, cz + Math.cos(k * PI / 3) * r]);
        for (let k = 0; k < 6; k++) { const a = pts[k], b = pts[(k + 1) % 6]; g.segment(a, b, 0.025, 0.025, 3); }
      }
      g.segment([-5.71, 6.3, -1.2], [-5.71, 5.85, -0.1], 0.03, 0.03, 3);
      g.segment([-5.71, 5.95, 0.7], [-5.71, 6.6, 1.55], 0.03, 0.03, 3);
      peint(g, [1, 0.88, 0.6], 1);
      g.pousser(); g.deplacer(-5.72, 6.6, 1.55); g.tournerZ(-PI / 2); g.cylindre(0.08, 0.08, 0.02, 8); g.depiler();
      g.emissif(0);
      g.lueur(-6.1, 6.3, 0, 3.6, 1, 0.55, 0.2, 0.12);
      for (const [xa, y] of [[-9, 0.9], [-10.3, 1.8], [-11.6, 2.7], [-12.9, 3.6], [-14.2, 4.5]]) {
        matiereDe(g, 'coque', kaki);
        boiteEn(g, xa - 1.0, y, -7.5, xa - 0.15, y + 0.07, 7.5);
        peint(g, orange, 0.45);
        boiteEn(g, xa, y - 0.18, -7.6, xa + 0.02, y - 0.12, 7.6);
        g.emissif(0);
      }
      // --- réfectoire : plateaux et quarts sur les tables, suspensions au-dessus -------------------------------
      for (const z0 of [10, 12.8]) {
        for (let x = -14.4; x < -8.8; x += 1.4) {
          matiereDe(g, 'metal', [0.5, 0.48, 0.42]);
          boiteEn(g, x, 0.9, z0 + 0.15, x + 0.55, 0.93, z0 + 0.55);
          matiereDe(g, 'metal', [0.3, 0.32, 0.2]);
          g.pousser(); g.deplacer(x + 0.8, 0.9, z0 + 0.8); g.cylindre(0.06, 0.07, 0.1, 8); g.depiler();
        }
      }
      for (const x of [-13.6, -9.9]) {
        matiereDe(g, 'metal', [0.1, 0.09, 0.08]);
        g.segment([x, 4.7, 12], [x, 9, 12], 0.015, 0.015, 4);
        matiereDe(g, 'coque', [0.3, 0.33, 0.18]);
        g.pousser(); g.deplacer(x, 4.35, 12); g.cylindre(0.34, 0.1, 0.3, 10); g.depiler();
        peint(g, ambre, 1);
        g.pousser(); g.deplacer(x, 4.25, 12); g.sphere(0.1, 8, 5); g.depiler();
        g.emissif(0);
        g.lueur(x, 4.2, 12, 1.4, 1, 0.7, 0.35, 0.4);
      }
      // --- entraînement : tapis au sol, prises d'escalade, cibles sur le mur du bout ---------------------------
      matiereDe(g, 'coque', [0.42, 0.24, 0.12]);
      for (const [x0, z0, x1, z1] of [[-13.4, 20.4, -9.6, 22.4], [-13.4, 23.6, -9.6, 25.6]]) boiteEn(g, x0, 0, z0, x1, 0.03, z1);
      peint(g, sable, 0.15);
      for (const [x0, z0, x1, z1] of [[-13.4, 20.4, -9.6, 22.4], [-13.4, 23.6, -9.6, 25.6]]) {
        boiteEn(g, x0, 0.03, z0, x1, 0.04, z0 + 0.08); boiteEn(g, x0, 0.03, z1 - 0.08, x1, 0.04, z1);
      }
      g.emissif(0);
      const prises = [orange, sable, kaki, [0.75, 0.3, 0.12]];
      for (let i = 0; i < 16; i++) {
        const z = 24.4 + ((i * 7) % 11) * 0.48, y = 0.6 + i * 0.45;
        const c = prises[i % 4];
        matiereDe(g, 'roche', c);
        g.pousser(); g.deplacer(-17.0, y, z); g.ellipsoide(0.1, 0.09, 0.11, 4, 3); g.depiler();
      }
      for (const [x, y, r] of [[-11.5, 4.6, 0.9], [-7.6, 3.6, 0.7], [-14.6, 6.4, 0.6]]) {
        for (let k = 0; k < 3; k++) {
          const rr = r * (1 - k * 0.3), c = k % 2 ? sable : orange;
          peint(g, c, k % 2 ? 0.1 : 0.6);
          g.pousser(); g.deplacer(x, y, 30 - 0.02 - k * 0.012); g.tournerX(PI / 2); g.cylindre(rr, rr, 0.012, 16); g.depiler();
        }
      }
      g.emissif(0);
      // --- sacs de sable de l'allée : rangées de sacs sur les faces des murets ------------------------------
      matiereDe(g, 'roche', [0.5, 0.42, 0.28]);
      for (const [xa, xb, zf] of [[-3, 0, -16.4], [-3, 0, -15.6], [1, 4, -9.4], [1, 4, -8.6]]) {
        const sd = zf === -16.4 || zf === -9.4 ? -1 : 1;
        for (const [y, dec] of [[0.27, 0], [0.73, 0.25]]) for (let x = xa + 0.4 + dec; x < xb - 0.3; x += 0.62) {
          g.pousser(); g.deplacer(x, y, zf + sd * 0.07); g.boite(0.56, 0.4, 0.14, 0.85, 0.4); g.depiler();
        }
      }
    });
  };
