  // =============================================================================================
  // Réacteur : ambiance (n° 12) et décor. Le cœur d'une centrale à fusion : graphite presque noir, cuivre
  // des bobines et des conduites, plasma violet et blanc. Au centre, une sphère de plasma flotte au-dessus de
  // la cuve d'obsidienne, dans une cage de cuivre accrochée aux passerelles ; un tore lumineux cerclé de douze
  // bobines en D flotte au-dessus de la douve ; un faisceau blanc monte de la sphère jusqu'à l'injecteur,
  // au-dessus de l'oculus du toit. Autour :
  // turbines, pompes, échangeur de chaleur et salle de contrôle de l'anneau, sous des conduites de cuivre.
  // =============================================================================================
  AMBIANCES[12] = { // cœur d'une centrale : pénombre de graphite, plasma violet, néons magenta, nébuleuse par l'oculus
    neon: [0.95, 0.3, 0.82], energie: [0.8, 0.55, 1], neb1: [0.5, 0.12, 0.6], neb2: [0.12, 0.16, 0.5], nebForce: 0.55,
    cielHaut: [0.015, 0.008, 0.03], cielBas: [0.06, 0.02, 0.08], ambCiel: [0.54, 0.47, 0.68], ambSol: [0.42, 0.29, 0.48],
    astres: [[0.18, 0.92, -0.34, 0.26, 2, [0.72, 0.56, 0.9], [0.42, 0.26, 0.56]], [-0.4, 0.85, 0.35, 0.03, 1, [0.85, 0.82, 0.9], [0.4, 0.38, 0.45]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.reacteur = { metalSous: [0.2, 0.18, 0.22] };
  DECORS.reacteur = function (D) {
    const { g } = D, PI = Math.PI, magenta = D.amb.neon;
    const plasma = [0.78, 0.38, 1], blanc = [1, 0.9, 1], cuivre = [0.72, 0.42, 0.25], cuivreSombre = [0.42, 0.24, 0.15];
    const graphite = [0.09, 0.09, 0.11];
    interieur(D, { toits: [], murs: ['sombre'], lumiere: [0.9, 0.7, 1], ecran: [0.9, 0.5, 1], sansTuyaux: true });
    const cercle = (cx, cy, cz, r, n, plan) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const a = i / n * PI * 2, c = Math.cos(a) * r, s = Math.sin(a) * r;
        pts.push(plan === 'xz' ? [cx + c, cy, cz + s] : plan === 'xy' ? [cx + c, cy + s, cz] : [cx, cy + s, cz + c]);
      }
      return pts;
    };

    // --- le cœur : cuve d'obsidienne, sphère de plasma, cage de cuivre, faisceau ---------------------------
    matiereDe(g, 'metal', cuivre);
    boiteEn(g, -3.08, 0.2, -3.08, 3.08, 0.45, 3.08);
    boiteEn(g, -3.08, 2.1, -3.08, 3.08, 2.35, 3.08);
    peint(g, plasma, 1);
    for (const o of [-1.6, 0, 1.6]) {
      boiteEn(g, o - 0.07, 0.6, -3.04, o + 0.07, 1.95, -3.0); boiteEn(g, o - 0.07, 0.6, 3.0, o + 0.07, 1.95, 3.04);
      boiteEn(g, -3.04, 0.6, o - 0.07, -3.0, 1.95, o + 0.07); boiteEn(g, 3.0, 0.6, o - 0.07, 3.04, 1.95, o + 0.07);
    }
    // La sphère flotte haut : un pilote peut sauter sur la cuve (dessus à 2,6) depuis les passerelles, et rien
    // de solide en apparence ne doit l'y cacher. Tout le décor du cœur reste donc au-dessus de 2,6 + 3,05.
    // Sur la cuve, seulement la bouche d'injection (plate) et des halos.
    const YC = 8.1;
    peint(g, blanc, 1);
    g.pousser(); g.deplacer(0, 2.602, 0); g.cylindre(1.3, 1.3, 0.012, 20); g.depiler();
    g.pousser(); g.deplacer(0, YC, 0); g.sphere(1.75, 20, 12); g.depiler();
    g.emissif(0);
    for (let y = 3.1; y < 6.4; y += 0.8) g.lueur(0, y, 0, 2.2, 0.85, 0.55, 1, 0.3);
    g.lueur(0, 2.8, 0, 4.5, 0.8, 0.42, 1, 0.4);
    g.lueur(0, YC, 0, 9, 0.8, 0.42, 1, 0.5);
    g.lueur(0, YC, 0, 4.2, 1, 0.88, 1, 0.6);
    // cage de cuivre, tenue par quatre bras : deux vers le dessous des passerelles à 10 m, deux vers le
    // garde-corps intérieur des passerelles à 5 m
    matiereDe(g, 'metal', cuivre);
    g.tube(cercle(0, YC, 0, 2.25, 36, 'xy'), 0.1, 6);
    g.tube(cercle(0, YC, 0, 2.25, 36, 'zy'), 0.1, 6);
    g.tube(cercle(0, YC, 0, 2.25, 36, 'xz'), 0.12, 6);
    for (const s of [-1, 1]) {
      g.segment([s * 2.3, YC, 0], [s * 3.62, 9.62, 0], 0.15, 0.12, 6);
      g.segment([0, YC, s * 2.3], [0, 6.02, s * 3.43], 0.15, 0.12, 6);
    }
    peint(g, blanc, 1);
    g.pousser(); g.deplacer(0, YC + 1.6, 0); g.cylindre(0.24, 0.24, 30 - YC - 1.6, 10); g.depiler();
    g.emissif(0);
    for (let y = YC + 2.2; y < 30; y += 1.7) g.lueur(0, y, 0, 2.6, 0.78, 0.48, 1, 0.26);
    // tore de plasma au-dessus de la douve, cerclé de douze bobines en D sur leurs pieds
    const R = 5.2, yt = 1.6;
    peint(g, plasma, 0.95);
    g.tube(cercle(0, yt, 0, R, 56, 'xz'), 0.7, 10);
    g.emissif(0);
    for (let k = 0; k < 12; k++) {
      const t = (k + 0.5) / 12 * PI * 2, ux = Math.cos(t), uz = Math.sin(t), cx = ux * R, cz = uz * R, pts = [];
      for (let j = 0; j <= 12; j++) {
        const f = -PI / 2 + PI * j / 12, d = -0.85 + 1.9 * Math.cos(f);
        pts.push([cx + ux * d, yt + 1.15 * Math.sin(f), cz + uz * d]);
      }
      pts.push(pts[0].slice());
      matiereDe(g, 'metal', k % 3 ? cuivre : cuivreSombre);
      g.tube(pts, 0.15, 6);
      matiereDe(g, 'metal', graphite);
      g.segment([cx + ux * 0.1, yt - 1.15, cz + uz * 0.1], [cx + ux * 0.1, -0.5, cz + uz * 0.1], 0.12, 0.16, 6);
    }
    for (let k = 0; k < 16; k++) { const t = k / 16 * PI * 2; g.lueur(Math.cos(t) * R, 0.05, Math.sin(t) * R, 2.4, 0.78, 0.38, 1, 0.3); }
    // bords de la douve : margelle de cuivre, filet de plasma sur la paroi
    for (let q = 0; q < 4; q++) {
      g.pousser(); g.tournerY(q * PI / 2);
      matiereDe(g, 'metal', cuivreSombre);
      boiteEn(g, -7.25, -0.5, -7.25, 7.25, 0.03, -6.95);
      peint(g, plasma, 1);
      boiteEn(g, -6.95, -0.32, -6.95, 6.95, -0.24, -6.92);
      g.emissif(0);
      g.depiler();
    }
    // --- sol de la salle : rayons et carré magenta autour de la douve ---------------------------------
    peint(g, magenta, 0.55);
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4 + PI / 8, r0 = 8.6, r1 = 18.8, rm = (r0 + r1) / 2;
      g.pousser(); g.deplacer(Math.cos(a) * rm, 0.006, Math.sin(a) * rm); g.tournerY(-a); g.boite(r1 - r0, 0.012, 0.1); g.depiler();
    }
    for (let q = 0; q < 4; q++) { g.pousser(); g.tournerY(q * PI / 2); boiteEn(g, -8.3, 0, -8.3, 8.3, 0.012, -8.2); g.depiler(); }
    g.emissif(0);

    // --- murs de la salle : conduites de cuivre et néons verticaux, grande conduite haute ------------------
    doubler(D, () => {
      for (const surX of [true, false]) {
        const P = (a, y, d) => surX ? [a, y, -19.7 + d] : [-19.7 + d, y, a];
        for (const a of [-15, -5, 5, 15]) {
          matiereDe(g, 'metal', cuivre);
          for (const o of [-0.28, 0.28]) g.segment(P(a + o, 0, 0.14), P(a + o, 18, 0.14), 0.1, 0.1, 6);
          matiereDe(g, 'metal', graphite);
          for (let y = 1.5; y < 18; y += 3) { const p = P(a - 0.45, y, 0), q = P(a + 0.45, y + 0.14, 0.27); boiteEn(g, Math.min(p[0], q[0]), y, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y + 0.14, Math.max(p[2], q[2])); }
          peint(g, magenta, 1);
          const p = P(a - 0.04, 0.3, 0), q = P(a + 0.04, 17.4, 0.03);
          boiteEn(g, Math.min(p[0], q[0]), 0.3, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 17.4, Math.max(p[2], q[2]));
          g.emissif(0);
        }
        matiereDe(g, 'metal', cuivreSombre);
        g.segment(P(-19.4, 15.2, 0.4), P(19.4, 15.2, 0.4), 0.3, 0.3, 8);
      }
    });

    // --- sous le toit de la salle : couronne de cuivre autour de l'oculus, poutres, émetteurs -----------
    matiereDe(g, 'metal', cuivreSombre);
    g.tube(cercle(0, 17.55, 0, 6.3, 48, 'xz'), 0.32, 8);
    matiereDe(g, 'metal', graphite);
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4, rm = (6.3 + 19.6) / 2;
      g.pousser(); g.deplacer(Math.cos(a) * rm, 17.7, Math.sin(a) * rm); g.tournerY(-a); g.boite(19.6 - 6.3, 0.6, 0.35); g.depiler();
    }
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4 + PI / 8, x = Math.cos(a) * 6.3, z = Math.sin(a) * 6.3;
      matiereDe(g, 'metal', cuivre);
      g.pointe([x, 17.4, z], [x * 0.85, 16.6, z * 0.85], 0.22, 6);
      peint(g, plasma, 1);
      g.pousser(); g.deplacer(x * 0.85, 16.55, z * 0.85); g.sphere(0.16, 6, 4); g.depiler();
      g.emissif(0);
      g.lueur(x * 0.85, 16.55, z * 0.85, 1.2, 0.8, 0.45, 1, 0.5);
    }
    // injecteur au-dessus de l'oculus : couronne sur quatre pieds, pointes vers le faisceau
    matiereDe(g, 'metal', cuivre);
    g.tube(cercle(0, 21.5, 0, 3.4, 36, 'xz'), 0.28, 8);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) g.segment([sx * 2.4, 21.5, sz * 2.4], [sx * 5.4, 18.6, sz * 5.4], 0.2, 0.26, 6);
    for (let k = 0; k < 6; k++) { const a = k * PI / 3; g.pointe([Math.cos(a) * 3.2, 21.3, Math.sin(a) * 3.2], [Math.cos(a) * 0.9, 20.3, Math.sin(a) * 0.9], 0.18, 5); }
    g.lueur(0, 20.6, 0, 5, 0.85, 0.5, 1, 0.45);

    // --- projecteurs suspendus de la salle, lampes grillagées de l'anneau --------------------------------
    for (const l of D.A.lum) {
      const [x, y, z] = l;
      if (y < 8 || (Math.abs(x) < 5 && Math.abs(z) < 5)) continue;   // la lampe du faisceau n'a pas de projecteur
      const haut = y > 12 ? 18 : 9;
      matiereDe(g, 'metal', graphite);
      g.segment([x, y + 0.5, z], [x, haut, z], 0.025, 0.025, 4);
      g.pousser(); g.deplacer(x, y, z); g.cylindre(y > 12 ? 0.5 : 0.32, y > 12 ? 0.32 : 0.2, 0.5, 10); g.depiler();
      peint(g, [l[3], l[4], l[5]], 1);
      g.pousser(); g.deplacer(x, y - 0.01, z); g.cylindre(y > 12 ? 0.44 : 0.28, y > 12 ? 0.44 : 0.28, 0.012, 10); g.depiler();
      g.emissif(0);
      g.lueur(x, y - 0.3, z, y > 12 ? 2.6 : 1.8, l[3], l[4], l[5], 0.3);
    }

    // --- abris bas de la salle : batteries de condensateurs ---------------------------------------------
    doubler(D, () => {
      peint(g, plasma, 0.9);
      boiteEn(g, -15.4, 0.5, -1.53, -13.1, 0.62, -1.5); boiteEn(g, -15.4, 0.5, 1.5, -13.1, 0.62, 1.53);
      g.emissif(0);
      matiereDe(g, 'metal', graphite);
      boiteEn(g, -15.3, 1.4, -1.4, -13.2, 1.412, 1.4);
    });

    // --- l'anneau : conduites du plafond, turbines, pompes, échangeur, pupitres ---------------------------
    doubler(D, () => {
      // conduites de cuivre et chemins de câbles sous le toit de l'anneau
      matiereDe(g, 'metal', cuivre);
      g.segment([-35.4, 8.3, -34.8], [35.4, 8.3, -34.8], 0.3, 0.3, 8);
      g.segment([-34.8, 8.3, -34.8], [-34.8, 8.3, 34.8], 0.3, 0.3, 8);
      matiereDe(g, 'metal', graphite);
      boiteEn(g, -35.5, 8.6, -33.8, 35.5, 8.7, -33.0);
      for (let x = -34; x < 35; x += 3) boiteEn(g, x - 0.05, 8.0, -35.7, x + 0.05, 9.0, -34.4);
      // turbine : brides, carter, alternateur à hublot violet, colonnes jusqu'au toit
      matiereDe(g, 'metal', cuivreSombre);
      for (let x = -12.5; x < 4; x += 3) boiteEn(g, x - 0.15, 0, -31.62, x + 0.15, 2.92, -26.38);
      matiereDe(g, 'metal', cuivre);
      g.pousser(); g.deplacer(-5, 3.2, -29); g.boite(17.4, 0.8, 4.4, 1, 0.55); g.depiler();
      matiereDe(g, 'metal', graphite);
      g.pousser(); g.deplacer(4, 1.4, -29); g.tournerZ(-PI / 2); g.cylindre(1.25, 1.25, 0.28, 18); g.depiler();
      peint(g, plasma, 1);
      g.pousser(); g.deplacer(4.28, 1.4, -29); g.tournerZ(-PI / 2); g.cylindre(0.8, 0.8, 0.01, 16); g.depiler();
      for (const x of [-11, -5, 1]) boiteEn(g, x - 0.8, 1.1, -26.42, x + 0.8, 1.7, -26.38);
      g.emissif(0);
      g.lueur(4.5, 1.4, -29, 2.2, 0.78, 0.4, 1, 0.35);
      matiereDe(g, 'metal', cuivre);
      for (const x of [-10, -1]) g.segment([x, 3.4, -29], [x, 9, -29], 0.42, 0.42, 10);
      // pompes de l'ouest : moteur, volant, conduites qui montent au plafond
      matiereDe(g, 'metal', cuivre);
      g.pousser(); g.deplacer(-31, 2.4, -12); g.cylindre(1.25, 1.1, 1.3, 14); g.depiler();
      matiereDe(g, 'metal', graphite);
      g.pousser(); g.deplacer(-31, 3.7, -12); g.cylindre(0.7, 0.4, 0.4, 12); g.depiler();
      matiereDe(g, 'metal', cuivreSombre);
      g.tube([[-30, 4.0, -12], [-30, 6.5, -12], [-33, 6.5, -12], [-35.4, 6.5, -12]], 0.3, 8);
      g.segment([-32, 3.9, -12.6], [-32, 9, -12.6], 0.26, 0.26, 8);
      peint(g, plasma, 0.9);
      boiteEn(g, -33.04, 0.8, -13.2, -33.0, 1.6, -10.8);
      g.emissif(0);
      // collecteur bas : volants de vannes sur ses flancs
      matiereDe(g, 'metal', cuivreSombre);
      for (const z of [10, 12]) { g.pousser(); g.deplacer(-22.5, 0.75, z); g.tournerZ(-PI / 2); g.cylindre(0.38, 0.38, 0.12, 10); g.depiler(); }
      // échangeur de chaleur (angle nord-ouest) : cerclages, dôme, conduites
      matiereDe(g, 'metal', cuivreSombre);
      for (const y of [0.6, 2.0, 3.4]) boiteEn(g, -34.62, y, -34.62, -30.38, y + 0.2, -30.38);
      matiereDe(g, 'metal', cuivre);
      g.pousser(); g.deplacer(-32.5, 4.2, -32.5); g.ellipsoide(1.9, 1.1, 1.9, 14, 5, 0); g.depiler();
      g.segment([-32.5, 5.1, -32.5], [-32.5, 9, -32.5], 0.4, 0.4, 8);
      g.tube([[-31.2, 4.6, -31.2], [-29.5, 7.2, -29.5], [-26, 7.2, -29.5], [-26, 9, -29.5]], 0.24, 6);
      // caisses (angle nord-ouest)
      matiereDe(g, 'metal', graphite);
      boiteEn(g, -26.03, 1.0, -34.23, -23.47, 1.06, -31.67);
      // pupitres de la salle de contrôle (angle nord-est) : écrans au bord arrière
      for (const [x0, x1, z0, z1, axe] of [[24, 32, -33.5, -32, 'z'], [30.5, 32, -27, -23, 'x']]) {
        const n = axe === 'z' ? 4 : 2, L = axe === 'z' ? x1 - x0 : z1 - z0;
        for (let i = 0; i < n; i++) {
          const a = (axe === 'z' ? x0 : z0) + (i + 0.5) * L / n;
          matiereDe(g, 'metal', graphite);
          if (axe === 'z') boiteEn(g, a - 0.8, 1.1, z0, a + 0.8, 1.8, z0 + 0.12);
          else boiteEn(g, x1 - 0.12, 1.1, a - 0.8, x1, 1.8, a + 0.8);
          peint(g, i % 2 ? magenta : plasma, 0.9);
          if (axe === 'z') boiteEn(g, a - 0.7, 1.2, z0 + 0.12, a + 0.7, 1.72, z0 + 0.14);
          else boiteEn(g, x1 - 0.14, 1.2, a - 0.7, x1 - 0.12, 1.72, a + 0.7);
          g.emissif(0);
        }
      }
    });
  };
