  // =============================================================================================
  // Serre : ambiance (n° 17) et décor (verrières dorées ouvertes sur la nébuleuse, arbre géant à quatre troncs
  // tressés, couronne et fruits-lanternes, bassin et canal, murs végétaux, bacs de culture, colonnes de culture
  // à anneaux, cuves d'algues, brumisateurs, étagères de capsules de la salle des semences).
  // =============================================================================================
  AMBIANCES[17] = { // serre botanique : lumière dorée filtrée, fleurs violettes et turquoise, eau aigue-marine
    neon: [0.82, 0.64, 1], energie: [0.35, 1, 0.8], neb1: [0.42, 0.22, 0.5], neb2: [0.12, 0.38, 0.42], nebForce: 0.5,
    cielHaut: [0.02, 0.016, 0.035], cielBas: [0.07, 0.05, 0.06], ambCiel: [0.5, 0.46, 0.4], ambSol: [0.26, 0.3, 0.2],
    astres: [[0.55, 0.42, 0.72, 0.32, 0, [0.38, 0.62, 0.55], [0.85, 0.9, 0.7]], [-0.6, 0.55, 0.58, 0.05, 1, [0.72, 0.68, 0.62], [0.36, 0.34, 0.3]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.serre = { corps: true };
  DECORS.serre = function (D) {
    const { g, h } = D;
    const or = [0.86, 0.68, 0.36], orSombre = [0.5, 0.38, 0.2], bois = [0.78, 0.6, 0.4], boisSombre = [0.5, 0.36, 0.22];
    const ecorce = [0.34, 0.25, 0.18], ecorce2 = [0.46, 0.34, 0.24], terre = [0.2, 0.14, 0.09];
    const verts = [[0.1, 0.4, 0.2], [0.07, 0.34, 0.32], [0.2, 0.5, 0.18], [0.12, 0.46, 0.38], [0.32, 0.56, 0.2]];
    const violet = [0.66, 0.34, 1], turquoise = [0.3, 1, 0.85], rose = [1, 0.5, 0.85], eau = [0.16, 0.55, 0.58];

    // --- aides --------------------------------------------------------------------------------------
    const vert = () => verts[Math.floor(h() * verts.length)];
    // Feuille plate (losange étiré) : base (x, y, z), lacet ly, inclinaison ix (0 : dressée, π/2 : couchée).
    function feuille(x, y, z, ly, ix, long, larg, c) {
      matiereDe(g, 'chair', c);
      g.pousser(); g.deplacer(x, y, z); g.tournerY(ly); g.tournerX(ix);
      g.face([[0, 0, 0], [larg * 0.5, long * 0.38, 0], [0, long, 0], [-larg * 0.5, long * 0.38, 0]], null, true);
      g.depiler();
    }
    // Fleur lumineuse : cœur et cinq pétales ouverts autour de l'axe (dx, dy, dz) ; halo.
    function fleur(x, y, z, r, c, ax, az) {
      g.pousser(); g.deplacer(x, y, z); g.tournerY(ax || 0); g.tournerX(az || 0);
      peint(g, [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7], 0.75);
      for (let i = 0; i < 5; i++) {
        g.pousser(); g.tournerY(i * Math.PI * 0.4); g.tournerX(1.05);
        g.face([[0, 0, 0], [r * 0.42, r * 0.55, 0], [0, r, 0], [-r * 0.42, r * 0.55, 0]], null, true);
        g.depiler();
      }
      peint(g, [1, 0.95, 0.75], 1);
      g.sphere(r * 0.2, 5, 3);
      g.depiler();
      g.emissif(0);
      g.lueur(x, y + r * 0.2, z, r * 3.2, c[0], c[1], c[2], 0.3);
    }
    // Faces de mur : axe 'x' (mur le long de x, face à z = f) ou 'z' (face à x = f) ; s : normale vers la pièce.
    const pt = (axe, f, s, u, y, d) => (axe === 'x' ? [u, y, f + s * d] : [f + s * d, y, u]);
    // Mur végétal : treillage doré (qui accroche la lumière) et touffes de feuilles collées à la face, penchées
    // vers la pièce (0,35 m au plus), quelques fleurs.
    function murVegetal(axe, f, s, u0, u1, y0, y1, densite, trous) {
      const L = u1 - u0;
      peint(g, or, 0.12);
      for (let u = u0 + 0.6; u < u1 - 0.3; u += 1.5) {
        if ((trous || []).some((t) => u > t[0] - 0.1 && u < t[1] + 0.1 && y0 < t[3])) continue;
        const a = pt(axe, f, s, u, y0, 0.04), b = pt(axe, f, s, u, y1, 0.04);
        g.segment(a, b, 0.025, 0.025, 4);
      }
      g.emissif(0);
      const n = Math.round(L * (y1 - y0) * densite);
      for (let i = 0; i < n; i++) {
        const u = h.entre(u0 + 0.2, u1 - 0.2), y = h.entre(y0, y1 - 0.3);
        if ((trous || []).some((t) => u > t[0] - 0.3 && u < t[1] + 0.3 && y > t[2] - 0.4 && y < t[3])) continue;
        const p = pt(axe, f, s, u, y, 0.03), ly = axe === 'x' ? (s > 0 ? 0 : Math.PI) : (s > 0 ? Math.PI / 2 : -Math.PI / 2);
        const c = vert().map((v) => Math.min(1, v * 1.3)), k = 2 + Math.floor(h() * 2);

        // inclinaison négative : la pointe s'écarte du mur (une inclinaison positive la plantait dans le mur)
        for (let j = 0; j < k; j++) feuille(p[0], p[1], p[2], ly + h.entre(-0.4, 0.4), -h.entre(0.1, 0.26), h.entre(0.55, 0.95), h.entre(0.2, 0.34), c);
        if (h() < 0.08) {
          const q = pt(axe, f, s, u, y + 0.25, 0.12);
          fleur(q[0], q[1], q[2], h.entre(0.1, 0.16), h() < 0.5 ? violet : turquoise, ly, 1.3);
        }
      }
    }
    // Liane qui pend d'un point haut (jusqu'à yBas), feuilles le long.
    function liane(x, y, z, yBas, c) {
      matiereDe(g, 'chair', [0.12, 0.3, 0.14]);
      const pts = [];
      const n = 6;
      for (let i = 0; i <= n; i++) { const k = i / n; pts.push([x + Math.sin(k * 3 + x) * 0.15, y - (y - yBas) * k, z + Math.cos(k * 2.5 + z) * 0.15]); }
      g.tube(pts, 0.025, 4);
      for (let i = 1; i <= n; i++) feuille(pts[i][0], pts[i][1], pts[i][2], h() * 6.28, h.entre(1.6, 2.4), 0.28, 0.14, c);
    }
    // Couronne de feuillage (ellipsoïde de chair) et ses feuilles en bord.
    function touffeHaute(x, y, z, rx, ry, rz) {
      matiereDe(g, 'chair', vert());
      g.bruit(Math.min(rx, rz) * 0.12);
      g.pousser(); g.deplacer(x, y, z); g.ellipsoide(rx, ry, rz, 10, 5); g.depiler();
      g.bruit(0);
    }

    // --- éclairage intérieur : plafonniers sous les toits ----------------------------------------
    interieur(D, { toits: ['sombre'], murs: [], lumiere: [1, 0.88, 0.66] });

    // --- verrière de la nef : arceaux dorés de la coupole au-dessus de l'ouverture (hors d'atteinte) --
    matiereDe(g, 'metal', or);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, pts = [];
      for (let k = 0; k <= 8; k++) {
        const t = k / 8, r = 7.3 * (1 - t);
        const m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
        pts.push([Math.cos(a) * r / m, 15.6 + Math.sin(t * Math.PI / 2) * 3.4, Math.sin(a) * r / m]);
      }
      g.tube(pts, 0.09, 5);
    }
    for (const yy of [16.8, 18.2]) {
      const r = yy < 17 ? 5.6 : 3.2, pts = [];
      for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI * 2; pts.push([Math.cos(a) * r, yy, Math.sin(a) * r]); }
      g.tube(pts, 0.06, 4);
    }
    peint(g, [1, 0.9, 0.62], 1);
    g.pousser(); g.deplacer(0, 18.9, 0); g.sphere(0.35, 8, 5); g.depiler();
    g.emissif(0);
    // cadre doré de l'ouverture, au ras du toit
    matiereDe(g, 'metal', or);
    boiteEn(g, -7.15, 15.55, -7.15, 7.15, 15.75, -6.85); boiteEn(g, -7.15, 15.55, 6.85, 7.15, 15.75, 7.15);
    boiteEn(g, -7.15, 15.55, -6.85, -6.85, 15.75, 6.85); boiteEn(g, 6.85, 15.55, -6.85, 7.15, 15.75, 6.85);

    // --- arbre géant : troncs tressés, branches maîtresses, couronne, fruits-lanternes ---------------
    for (const [tx, tz] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) {
      // brins d'écorce qui s'enroulent autour du tronc (collés : 0,28 m au plus hors des faces)
      for (let k = 0; k < 6; k++) {
        const a0 = k * Math.PI / 3 + 0.3, pts = [], rr = [];
        for (let y = -0.45; y <= 12.2; y += 1.05) {
          const a = a0 + y * 0.22;
          pts.push([tx + Math.cos(a) * 0.68, y, tz + Math.sin(a) * 0.68]);
          rr.push(0.3 + Math.sin(y * 1.7 + k) * 0.015);
        }
        matiereDe(g, 'chitine', k % 2 ? ecorce : ecorce2);
        g.tube(pts, rr, 5);
      }
      // branches maîtresses : du haut du tronc vers la couronne et le toit (au-dessus de 10 m)
      matiereDe(g, 'chitine', ecorce);
      const ox = Math.sign(tx), oz = Math.sign(tz);
      g.tube([[tx, 11.4, tz], [tx + ox * 1.6, 12.8, tz + oz * 0.4], [tx + ox * 3.6, 14.2, tz + oz * 1.2], [tx + ox * 5.8, 15.2, tz + oz * 1.6]], [0.6, 0.45, 0.3, 0.18], 6);
      g.tube([[tx, 11.6, tz], [tx + ox * 0.4, 12.9, tz + oz * 1.7], [tx + ox * 1.1, 14.3, tz + oz * 3.7], [tx + ox * 1.6, 15.2, tz + oz * 5.6]], [0.55, 0.42, 0.28, 0.16], 6);
      g.tube([[tx, 11.8, tz], [tx * 0.6, 13.2, tz * 0.6], [tx * 0.15, 14.4, tz * 0.15]], [0.5, 0.36, 0.2], 6);
    }
    // arches entre les troncs, au-dessus de la plate-forme (hors d'atteinte : plus de 10 m)
    matiereDe(g, 'chitine', ecorce2);
    for (const [a, b] of [[[-4, -4], [4, -4]], [[4, -4], [4, 4]], [[4, 4], [-4, 4]], [[-4, 4], [-4, -4]]]) {
      g.tube([[a[0], 10.6, a[1]], [a[0] * 0.5 + b[0] * 0.5, 11.4, a[1] * 0.5 + b[1] * 0.5], [b[0], 10.6, b[1]]], [0.32, 0.24, 0.32], 6);
    }
    // couronne : touffes de feuillage, puis feuilles qui pendent en bord
    touffeHaute(0, 14.2, 0, 4.2, 1.5, 4.2);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.2, r = i % 2 ? 6 : 5.2;
      touffeHaute(Math.cos(a) * r, 13.2 + (i % 3) * 0.5, Math.sin(a) * r, h.entre(2, 2.8), h.entre(0.9, 1.3), h.entre(2, 2.8));
    }
    for (let i = 0; i < 70; i++) {
      const a = h() * Math.PI * 2, r = h.entre(2.5, 7.6), y = h.entre(11.6, 12.6);
      feuille(Math.cos(a) * r, y, Math.sin(a) * r, a + Math.PI / 2, h.entre(2.4, 2.9), h.entre(0.7, 1.2), h.entre(0.3, 0.5), vert());
    }
    // fruits-lanternes suspendus (le plus bas à 10,4 m)
    for (let i = 0; i < 14; i++) {
      const a = i * 2.39996, r = 2.4 + (i % 5) * 1.1, x = Math.cos(a) * r, z = Math.sin(a) * r, y = h.entre(10.4, 11.4);
      const c = i % 3 === 0 ? turquoise : i % 3 === 1 ? violet : rose;
      matiereDe(g, 'chair', [0.12, 0.3, 0.14]);
      g.segment([x, 12.2, z], [x, y + 0.25, z], 0.02, 0.02, 3);
      peint(g, c, 0.9);
      g.pousser(); g.deplacer(x, y, z); g.ellipsoide(0.16, 0.24, 0.16, 7, 4); g.depiler();
      g.emissif(0);
      g.lueur(x, y, z, 1.3, c[0], c[1], c[2], 0.45);
    }
    // lianes de la couronne (jusqu'à 10,3 m)
    for (let i = 0; i < 12; i++) {
      const a = i * 0.52 + 0.1, r = h.entre(3, 7.5);
      liane(Math.cos(a) * r, 12.4, Math.sin(a) * r, 10.3, vert());
    }

    // --- bassin : eau, nénuphars, bord doré -------------------------------------------------------
    matiereDe(g, 'cristal', eau, 0.22);
    boiteEn(g, -4, -0.47, -4, 4, -0.45, 4);
    g.lueur(0, -0.2, 0, 6, turquoise[0], turquoise[1], turquoise[2], 0.14);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.1 + 0.4, r = 1.4 + (i % 4) * 0.55, x = Math.cos(a) * r, z = Math.sin(a) * r;
      matiereDe(g, 'chair', [0.16, 0.44, 0.2]);
      g.pousser(); g.deplacer(x, -0.445, z); g.cylindre(0.42, 0.42, 0.01, 9); g.depiler();
      if (i % 2 === 0) {
        peint(g, i % 4 === 0 ? violet : rose, 0.7);
        g.pousser(); g.deplacer(x + 0.12, -0.445, z); g.cone(0.13, 0.04, 6); g.depiler();
        g.emissif(0);
        g.lueur(x + 0.12, -0.38, z, 0.7, violet[0], violet[1], violet[2], 0.35);
      }
    }
    matiereDe(g, 'metal', or);
    boiteEn(g, -4.12, 0, -4.12, 4.12, 0.012, -3.96); boiteEn(g, -4.12, 0, 3.96, 4.12, 0.012, 4.12);
    boiteEn(g, -4.12, 0, -3.96, -3.96, 0.012, 3.96); boiteEn(g, 3.96, 0, -3.96, 4.12, 0.012, 3.96);
    // lattes de bois clair posées sur la plate-forme de la canopée (au ras du dessus)
    matiereDe(g, 'beton', bois);
    for (let k = -6.2; k < 6.3; k += 0.62) {
      if (k + 0.5 < -2.5 || k > 2.5) { boiteEn(g, k, 4.5, -6.45, k + 0.5, 4.52, 6.45); continue; }
      boiteEn(g, k, 4.5, -6.45, k + 0.5, 4.52, -2.55); boiteEn(g, k, 4.5, 2.55, k + 0.5, 4.52, 6.45);
    }

    // --- parties doublées (la seconde moitié par symétrie) ----------------------------------------
    doubler(D, () => {
      // murs de la nef : murs végétaux sur les pans d'angle, grandes fleurs au-dessus de 9,5 m
      murVegetal('x', -10.7, 1, -10.7, -7.3, 0.2, 9, 0.7, []);
      murVegetal('x', -10.7, 1, 7.3, 10.7, 0.2, 9, 0.7, []);
      murVegetal('z', -10.7, 1, -10.7, -6.3, 0.2, 9, 0.7, []);
      murVegetal('z', -10.7, 1, 6.3, 10.7, 0.2, 9, 0.7, []);
      for (const [axe, u] of [['x', -9], ['x', 9], ['z', -8.5], ['z', 8.5]]) {
        const p = pt(axe, -10.7, 1, u, 11.5, 0.5);
        fleur(p[0], p[1], p[2], 0.9, u < 0 ? violet : turquoise, axe === 'x' ? 0 : Math.PI / 2, 1.2);
        for (let j = 0; j < 6; j++) { const q = pt(axe, -10.7, 1, u + h.entre(-1, 1), h.entre(10, 13), 0.05); feuille(q[0], q[1], q[2], axe === 'x' ? 0 : Math.PI / 2, h.entre(0.3, 0.7), h.entre(0.9, 1.4), 0.45, vert()); }
      }
      // lianes qui tombent du haut des murs au-dessus des grandes ouvertures (jusqu'à 9,6 m)
      for (let u = -5.4; u <= 5.5; u += 1.8) {
        const p = pt('x', -10.7, 1, u, 14.6, 0.2), q = pt('z', -10.7, 1, u, 14.6, 0.2);
        liane(p[0], p[1], p[2], 9.6 + h() * 1.5, vert()); liane(q[0], q[1], q[2], 9.6 + h() * 1.5, vert());
      }

      // bras des cultures (ouest) : murs végétaux, cadres de la baie, bacs, colonnes de culture
      murVegetal('x', -5.7, 1, -29.7, -11.2, 0.05, 9.7, 0.36, [[-22, -18, 0, 3.6]]);
      murVegetal('x', 5.7, -1, -29.7, -11.2, 0.05, 9.7, 0.36, []);
      matiereDe(g, 'metal', or);
      for (let z = -5; z <= 5.01; z += 2) boiteEn(g, -30.12, 7.6, z - 0.06, -29.88, 9.4, z + 0.06);
      boiteEn(g, -30.12, 8.45, -5, -29.88, 8.55, 5);
      // arêtes de la verrière du bras (faîtage et chevrons au-dessus de 10,6 m)
      g.tube([[-30, 11.6, 0], [-11, 11.6, 0]], 0.08, 5);
      for (let x = -29.5; x <= -11.4; x += 1.6) g.tube([[x, 10.6, -2.1], [x, 11.6, 0], [x, 10.6, 2.1]], 0.05, 4);
      // bacs de culture : planches de bois sur les flancs, terre, jeunes pousses couchées
      for (const s of [-1, 1]) {
        const z0 = s < 0 ? -5.7 : 3.9, z1 = s < 0 ? -3.9 : 5.7, zf = s < 0 ? z1 : z0;
        matiereDe(g, 'beton', bois);
        for (let y = 0.05; y < 0.85; y += 0.28) { boiteEn(g, -17.08, y, z0, -16.98, y + 0.22, z1); boiteEn(g, -13.02, y, z0, -12.92, y + 0.22, z1); }
        for (let y = 0.05; y < 0.85; y += 0.28) boiteEn(g, -17, y, zf - 0.05, -13, y + 0.22, zf + 0.05);
        matiereDe(g, 'roche', terre);
        boiteEn(g, -16.9, 0.9, z0 + 0.1, -13.1, 0.92, z1 - 0.1);
        for (let x = -16.5; x < -13.2; x += 0.7) for (let z = z0 + 0.45; z < z1 - 0.2; z += 0.6) {
          for (let j = 0; j < 3; j++) feuille(x, 0.92, z, j * 2.1 + h() * 0.6, 1.35, 0.26, 0.13, verts[2]);
        }
        g.lueur(-15, 1.05, (z0 + z1) / 2, 2.2, turquoise[0], turquoise[1], turquoise[2], 0.12);
      }
      // colonnes de culture : anneaux dorés, gaines de feuillage et fleurs collées aux faces, couronne en haut
      for (const cz of [-3.5, 3.5]) {
        const cx = -25;
        matiereDe(g, 'metal', or);
        for (let y = 0.6; y < 9.6; y += 1.5) { g.pousser(); g.deplacer(cx, y, cz); g.cylindre(0.9, 0.9, 0.08, 12); g.depiler(); }
        for (let y = 0.9; y < 9.4; y += 0.7) for (let k = 0; k < 4; k++) {
          const p = [cx
 + Math.sin(k * Math.PI / 2) * 0.72, y, cz - Math.cos(k * Math.PI / 2) * 0.72];
          feuille(p[0], p[1], p[2], k * Math.PI / 2 + Math.PI + h.entre(-0.6, 0.6), h.entre(0.2, 0.55), h.entre(0.25, 0.4), 0.18, vert());
          if ((Math.round(y * 10) + k) % 7 === 0) fleur(p[0] + Math.sin(k * Math.PI / 2) * 0.1, p[1] + 0.2, p[2] - Math.cos(k * Math.PI / 2) * 0.1, 0.12, (k + Math.floor(y)) % 2 ? violet : turquoise, k * Math.PI / 2 + Math.PI, 1.4);
        }
      }
      // paniers suspendus aux arêtes de la verrière, au-dessus de 8,8 m
      for (const [x, z] of [[-28, -4.2], [-22, 4.2], [-16, -4.6], [-13, 4.6]]) {
        matiereDe(g, 'metal', orSombre);
        g.segment([x, 10, z], [x, 9.3, z], 0.02, 0.02, 3);
        matiereDe(g, 'beton', boisSombre);
        g.pousser(); g.deplacer(x, 9.05, z); g.cylindre(0.25, 0.4, 0.28, 8); g.depiler();
        for (let j = 0; j < 7; j++) feuille(x, 9.3, z, j * 0.9, h.entre(1.7, 2.3), h.entre(0.4, 0.6), 0.2, vert());
        fleur(x, 9.4, z, 0.16, rose, 0, 0.3);
      }

      // bras des réservoirs (nord) : eau du canal, cuves d'algues, brumisateurs, murs végétaux, baie
      matiereDe(g, 'cristal', eau, 0.22);
      boiteEn(g, -1.5, -0.47, -28, 1.5, -0.45, -11);
      g.lueur(0, -0.25, -16, 3.5, turquoise[0], turquoise[1], turquoise[2], 0.15);
      g.lueur(0, -0.25, -24, 3.5, turquoise[0], turquoise[1], turquoise[2], 0.15);
      matiereDe(g, 'metal', or);
      boiteEn(g, -1.62, 0, -28.1, -1.5, 0.012, -11); boiteEn(g, 1.5, 0, -28.1, 1.62, 0.012, -11);
      murVegetal('z', -6.7, 1, -29.7, -11.2, 0.05, 8.7, 0.24, [[-22, -18, 0, 3.6]]);
      murVegetal('z', 6.7, -1, -29.7, -11.2, 0.05, 8.7, 0.24, []);
      for (const [cx, cz] of [[-4.2, -16], [4.2, -24]]) {
        // cadre de la cuve, anneaux, bulles et algues contre les faces, tuyau vers le toit
        matiereDe(g, 'metal', [0.34, 0.3, 0.24]);
        for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boiteEn(g, cx + dx * 1.3 - 0.12, 0, cz + dz * 1.3 - 0.12, cx + dx * 1.3 + 0.12, 9, cz + dz * 1.3 + 0.12);
        matiereDe(g, 'metal', or);
        for (const y of [0, 4.2, 8.4]) boiteEn(g, cx - 1.44, y, cz - 1.44, cx + 1.44, y + 0.25, cz + 1.44);
        for (const [dx, dz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          peint(g, [0.18, 0.7, 0.45], 0.5);
          for (let k = 0; k < 3; k++) {
            const u = -0.75 + k * 0.75, pts = [];
            for (let y = 0.3; y <= 4; y += 0.6) pts.push(dx === 0 ? [cx + u + Math.sin(y * 2 + k) * 0.08, y, cz + dz * 1.33] : [cx + dx * 1.33, y, cz + u + Math.sin(y * 2 + k) * 0.08]);
            g.tube(pts, 0.035, 3);
          }
          peint(g, [0.85, 1, 0.95], 0.7);
          for (let k = 0; k < 2; k++) {
            const u = h.entre(-1, 1), y = h.entre(0.5, 8);
            g.pousser(); g.deplacer(dx === 0 ? cx + u : cx + dx * 1.32, y, dx === 0 ? cz + dz * 1.32 : cz + u); g.sphere(0.04 + h() * 0.04, 5, 3); g.depiler();
          }
          g.emissif(0);
          g.lueur(cx + dx * 1.45, 2.4, cz + dz * 1.45, 2.4, turquoise[0], turquoise[1], turquoise[2], 0.16);
        }
      }
      // brumisateurs : rampes à buses sous le toit, voile de brume (halos) au-dessus de 6 m
      matiereDe(g, 'metal', [0.6, 0.58, 0.54]);
      for (const z of [-16, -21, -26]) {
        g.tube([[-6.7, 8.6, z], [6.7, 8.6, z]], 0.05, 5);
        for (let x = -5.5; x <= 5.5; x += 2.2) {
          g.pousser(); g.deplacer(x, 8.5, z); g.cone(0.08, 0.12, 5); g.depiler();
          g.lueur(x, 7.4, z, 2.6, 0.85, 0.95, 1, 0.08);
        }
      }
      matiereDe(g, 'metal', or);
      for (let x = -4.7; x <= 4.71; x += 2.35) boiteEn(g, x - 0.06, 7.2, -30.12, x + 0.06, 8.6, -29.88);

      // couloirs : lianes au plafond (on y passe : collées au plafond, 0,25 m au plus), lampes de culture
      for (let z = -13.2; z < -6.5; z += 1.4) {
        for (let j = 0; j < 3; j++) feuille(-20 + h.entre(-1.4, 1.4), 3.79, z, h() * 6.28, 3.0, 0.3, 0.14, vert());
      }
      for (let x = -13.2; x < -7.5; x += 1.4) {
        for (let j = 0; j < 3; j++) feuille(x, 3.79, -20 + h.entre(-1.4, 1.4), h() * 6.28, 3.0, 0.3, 0.14, vert());
      }
      murVegetal('z', -22, 1, -13.8, -6.2, 0.05, 3.7, 0.5, []);
      murVegetal('z', -18, -1, -13.8, -6.2, 0.05, 3.7, 0.5, []);
      murVegetal('x', -22, 1, -13.8, -7.2, 0.05, 3.7, 0.5, []);
      murVegetal('x', -18, -1, -13.8, -7.2, 0.05, 3.7, 0.5, []);

      // salle des semences : étagères de capsules sur les murs, graine-mère, sangles des caisses
      for (const [axe, f, s, u0, u1, trous] of [['x', -26.7, 1, -26.6, -14.4, []], ['z', -26.7, 1, -26.6, -14.4, []]]) {
        for (let y = 0.9; y < 5.8; y += 1.2) {
          const segs = trous.length && y < 3.9 ? [[u0, -22.1], [-17.9, u1]] : [[u0, u1]];
          for (const [a, b] of segs) {
            if (b - a < 0.6) continue;
            matiereDe(g, 'beton', bois);
            const p0 = pt(axe, f, s, a, y, 0), p1 = pt(axe, f, s, b, y + 0.05, 0.26);
            boiteEn(g, Math.min(p0[0], p1[0]), y, Math.min(p0[2], p1[2]), Math.max(p0[0], p1[0]), y + 0.05, Math.max(p0[2], p1[2]));
            peint(g, violet, 0.6);
            const r0 = pt(axe, f, s, a + 0.1, y + 0.05, 0.02), r1 = pt(axe, f, s, b - 0.1, y + 0.08, 0.05);
            boiteEn(g, Math.min(r0[0], r1[0]), y + 0.05, Math.min(r0[2], r1[2]), Math.max(r0[0], r1[0]), y + 0.08, Math.max(r0[2], r1[2]));
            for (let u = a + 0.3; u < b - 0.1; u += 0.75) {

              const c = h() < 0.5 ? violet : h() < 0.6 ? turquoise : rose, q = pt(axe, f, s, u, y + 0.05, 0.13);
              peint(g, c, 0.85);
              boiteEn(g, q[0] - 0.08, q[1], q[2] - 0.08, q[0] + 0.08, q[1] + 0.22, q[2] + 0.08);
            }

            g.emissif(0);
            const m = pt(axe, f, s, (a + b) / 2, y + 0.2, 0.15);
            g.lueur(m[0], m[1], m[2], Math.min(3, b - a) * 0.8, violet[0], violet[1], violet[2], 0.1);
          }
        }
      }
      // graine-mère : montants dorés, racines qui l'enlacent, halo
      matiereDe(g, 'metal', or);
      for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boiteEn(g, -20.5 + dx * 1.2 - 0.1, 0, -20.5 + dz * 1.2 - 0.1, -20.5 + dx * 1.2 + 0.1, 6.5, -20.5 + dz * 1.2 + 0.1);
      for (const y of [0, 3.2, 6.25]) boiteEn(g, -21.85, y, -21.85, -19.15, y + 0.25, -19.15);
      matiereDe(g, 'chitine', ecorce2);
      for (let k = 0; k < 4; k++) {
        const pts = [];
        for (let y = 0; y <= 6.4; y += 0.8) { const a = k * Math.PI / 2 + y * 0.7; pts.push([-20.5 + Math.cos(a) * 1.32, y, -20.5 + Math.sin(a) * 1.32]); }
        g.tube(pts, 0.07, 4);
      }
      g.lueur(-20.5, 3.2, -19.1, 2.6, violet[0], violet[1], violet[2], 0.25);
      g.lueur(-19.1, 3.2, -20.5, 2.6, violet[0], violet[1], violet[2], 0.25);
      matiereDe(g, 'metal', [0.25, 0.2, 0.15]);
      for (const [cx, cz] of [[-25.2, -21], [-16.5, -16.5]]) {
        boiteEn(g, cx - 0.72, 0.3, cz - 0.72, cx + 0.72, 0.42, cz + 0.72);
        boiteEn(g, cx - 0.72, 0.8, cz - 0.72, cx + 0.72, 0.92, cz + 0.72);
      }
    });
  };
