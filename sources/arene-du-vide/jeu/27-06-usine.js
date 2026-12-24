  // =============================================================================================
  // Usine : ambiance (n° 11) et décor. Vieille usine d'assemblage en brique rouge sous un toit à sheds :
  // verrières qui laissent entrer le jour doré de fin d'après-midi, fermes d'acier soulignées de néon bleu
  // électrique, hautes fenêtres d'atelier, soubassements bleu pétrole. Au centre, une coque de navette
  // suspendue au pont roulant que soudent quatre bras robotisés orange ; au nord (et au sud), la chaîne de
  // montage et ses robots ; à l'ouest (et à l'est), les presses ; l'entrepôt à palettes et le four de peinture.
  // =============================================================================================
  AMBIANCES[11] = { // fin d'après-midi : jour doré par les sheds, brique, néon bleu électrique, poussière en suspens
    neon: [0.26, 0.56, 1], energie: [1, 0.5, 0.12], neb1: [0.5, 0.32, 0.22], neb2: [0.25, 0.3, 0.45], nebForce: 0.06,
    cielHaut: [0.16, 0.27, 0.5], cielBas: [0.92, 0.64, 0.42], brume: [0.46, 0.36, 0.3], densiteBrume: 0.006,
    ambCiel: [0.58, 0.55, 0.54], ambSol: [0.44, 0.28, 0.21],
    astres: [[0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.usine = { metalSous: [0.24, 0.26, 0.3] };
  DECORS.usine = function (D) {
    const { g, A, h } = D, PI = Math.PI, bleu = D.amb.neon;
    const orange = [1, 0.44, 0.07], petrole = [0.07, 0.28, 0.35], acier = [0.2, 0.22, 0.26], sombre = [0.1, 0.11, 0.13];
    const creme = [0.86, 0.83, 0.74], jour = [1, 0.86, 0.62], ciel = [0.72, 0.82, 0.95], brique = [0.44, 0.22, 0.17];
    interieur(D, { toits: [], murs: ['brique'], lumiere: [0.85, 0.92, 1], ecran: [0.45, 0.75, 1], sansTuyaux: true });
    const quad = (pts, dedans) => g.face(pts, dedans);
    const sol = (x0, z0, x1, z1, y, c) => { matiereDe(g, 'dalle', c); quad([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [x0, y - 1, z0]); };
    const ligne = (x0, z0, x1, z1) => boiteEn(g, x0, 0, z0, x1, 0.014, z1);

    // --- soubassement bleu pétrole et liseré crème au pied de chaque mur de brique (face qui donne sur un sol)
    for (const s of A.S) {
      if (s.r || O.MATIERES[s.m] !== 'brique' || s.y0 > 0.05) continue;
      const lx = s.x1 - s.x0, lz = s.z1 - s.z0;
      if (s.y1 - s.y0 < 1.5 || Math.min(lx, lz) > 1 || Math.max(lx, lz) < 1.2) continue;
      const surX = lx >= lz, a0 = surX ? s.x0 : s.z0, a1 = surX ? s.x1 : s.z1;
      for (const sg of [-1, 1]) {
        const f = surX ? (sg < 0 ? s.z0 : s.z1) : (sg < 0 ? s.x0 : s.x1);
        const mx = surX ? (a0 + a1) / 2 : f + sg, mz = surX ? f + sg : (a0 + a1) / 2;
        if (O.solSous(A, mx, 0.6, mz, 14, 0.15) < -1e8) continue;      // face tournée vers le dehors
        const P = (a, y, d) => surX ? [a, y, f + sg * d] : [f + sg * d, y, a];
        const dedans = P((a0 + a1) / 2, 0.6, -0.2);
        matiereDe(g, 'coque', petrole);
        quad([P(a0, 0.12, 0.012), P(a1, 0.12, 0.012), P(a1, 1.3, 0.012), P(a0, 1.3, 0.012)], dedans);
        matiereDe(g, 'coque', creme);
        quad([P(a0, 1.3, 0.016), P(a1, 1.3, 0.016), P(a1, 1.38, 0.016), P(a0, 1.38, 0.016)], dedans);
      }
    }

    // --- sols peints : bleu nuit au centre, gris clair de la chaîne, vert de gris des presses, béton, ardoise
    sol(-9.7, -9.7, 9.7, 9.7, 0.004, [0.12, 0.18, 0.28]);
    peint(g, [0.85, 0.87, 0.9], 0.05);
    ligne(-8.7, -8.7, 8.7, -8.58); ligne(-8.7, 8.58, 8.7, 8.7); ligne(-8.7, -8.58, -8.58, 8.58); ligne(8.58, -8.58, 8.7, 8.58);
    // couronne du plateau tournant : segments orange et crème
    for (let i = 0; i < 32; i++) {
      const a = (i + 0.5) / 32 * PI * 2;
      peint(g, i % 2 ? creme : orange, i % 2 ? 0 : 0.15);
      g.pousser(); g.deplacer(Math.cos(a) * 3.55, 1.006, Math.sin(a) * 3.55); g.tournerY(-a); g.boite(0.22, 0.012, 0.62); g.depiler();
    }
    peint(g, bleu, 0.6);
    const anneau = [];
    for (let i = 0; i <= 40; i++) { const a = i / 40 * PI * 2; anneau.push([Math.cos(a) * 3.05, 1.012, Math.sin(a) * 3.05]); }
    g.tube(anneau, 0.025, 4, 0.3);
    g.emissif(0);

    // --- toit à sheds : verrière tournée vers le jour, pente qui couvre la fente, ferme soulignée de néon ---
    doubler(D, () => {
      for (const [zA, zB] of [[-23, -21.5], [-15, -13.5], [-7, -5.5]]) {
        // verrière verticale au-dessus du bord nord de la fente
        peint(g, ciel, 0.55);
        boiteEn(g, -28.3, 10.6, zA - 0.04, 28.3, 12.55, zA + 0.02);
        matiereDe(g, 'metal', sombre);
        for (let x = -28; x <= 28.1; x += 2.4) boiteEn(g, x - 0.05, 10.6, zA - 0.07, x + 0.05, 12.55, zA + 0.06);
        boiteEn(g, -28.3, 11.55, zA - 0.07, 28.3, 11.62, zA + 0.06);
        // pente du toit, de la crête jusqu'au toit plat 6 m plus loin
        matiereDe(g, 'coque', [0.2, 0.2, 0.22]);
        const L = Math.hypot(6, 2), a = Math.atan2(2, 6);
        g.pousser(); g.deplacer(0, 11.6, zA + 3); g.tournerX(a); g.boite(56.6, 0.14, L); g.depiler();
        // pignons (vus par la fente)
        matiereDe(g, 'coque', [0.36, 0.2, 0.16]);
        for (const x of [-28.3, 28.3]) g.face([[x, 10.6, zA], [x, 12.6, zA], [x, 10.6, zA + 6]], [0, 11, zA + 2], true);
        // fermes qui bordent la fente, néon bleu dessous
        matiereDe(g, 'metal', acier);
        boiteEn(g, -27.7, 9.45, zA - 0.32, 27.7, 10, zA - 0.02);
        boiteEn(g, -27.7, 9.45, zB + 0.02, 27.7, 10, zB + 0.32);
        peint(g, bleu, 1);
        boiteEn(g, -27.7, 9.41, zA - 0.22, 27.7, 9.45, zA - 0.12);
        boiteEn(g, -27.7, 9.41, zB + 0.12, 27.7, 9.45, zB + 0.22);
        g.emissif(0);
        // le jour qui tombe de la verrière
        for (let x = -24; x <= 24; x += 8) g.lueur(x, 10.4, (zA + zB) / 2, 3.2, jour[0], jour[1], jour[2], 0.16);
      }
    });

    // --- hautes fenêtres d'atelier et piliers de brique sur les murs extérieurs ------------------------
    const fenetre = (P, c, w, y0, y1, dedans) => {
      matiereDe(g, 'metal', sombre);
      quad([P(c - w / 2 - 0.12, y0 - 0.12, 0.03), P(c + w / 2 + 0.12, y0 - 0.12, 0.03), P(c + w / 2 + 0.12, y1 + 0.12, 0.03), P(c - w / 2 - 0.12, y1 + 0.12, 0.03)], dedans);
      peint(g, jour, 0.5);
      quad([P(c - w / 2, y0, 0.05), P(c + w / 2, y0, 0.05), P(c + w / 2, y1, 0.05), P(c - w / 2, y1, 0.05)], dedans);
      g.emissif(0);
      matiereDe(g, 'metal', sombre);
      for (let k = 1; k < 4; k++) { const a = c - w / 2 + w * k / 4; const p = P(a - 0.04, y0, 0.05), q = P(a + 0.04, y1, 0.09); boiteEn(g, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2])); }
      for (let k = 1; k < 4; k++) { const y = y0 + (y1 - y0) * k / 4; const p = P(c - w / 2, y - 0.04, 0.05), q = P(c + w / 2, y + 0.04, 0.09); boiteEn(g, Math.min(p[0], q[0]), y - 0.04, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y + 0.04, Math.max(p[2], q[2])); }
      const m = P(c, (y0 + y1) / 2, 0.4);
      g.lueur(m[0], m[1], m[2], 2.6, jour[0], jour[1], jour[2], 0.1);
    };
    doubler(D, () => {
      for (const surX of [true, false]) {
        // face intérieure du mur nord (z = −27,7) ou ouest (x = −27,7), tournée vers le dedans
        const P = (a, y, d) => surX ? [a, y, -27.7 + d] : [-27.7 + d, y, a];
        const dedans = P(0, 7, -1);
        for (const c of [-22, -15, -5, 5, 15, 22]) fenetre(P, c, 4.2, 5.7, 9.3, dedans);
        matiereDe(g, 'roche', brique);
        for (const c of [-18.5, 0, 18.5]) { const p = P(c - 0.5, 0, 0), q = P(c + 0.5, 10, 0.25); boiteEn(g, Math.min(p[0], q[0]), 0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 10, Math.max(p[2], q[2])); }
      }
      // applique grillagée au-dessus de l'angle de la galerie
      matiereDe(g, 'metal', sombre);
      boiteEn(g, -26.75, 7.0, -27.7, -26.25, 7.45, -27.6);
      g.segment([-26.5, 7.2, -27.6], [-26.5, 7.2, -27.42], 0.05, 0.05, 5);
      peint(g, [0.55, 0.75, 1], 1);
      g.pousser(); g.deplacer(-26.5, 7.2, -27.32); g.sphere(0.13, 8, 5); g.depiler();
      g.emissif(0);
      g.lueur(-26.5, 7.2, -27.3, 1.3, 0.4, 0.62, 1, 0.4);
      // horloge d'atelier au bout de la chaîne (cadran sans chiffres)
      matiereDe(g, 'metal', sombre);
      g.pousser(); g.deplacer(0, 7.6, -27.7); g.tournerX(PI / 2); g.cylindre(1.25, 1.25, 0.12, 24); g.depiler();
      peint(g, creme, 0.35);
      g.pousser(); g.deplacer(0, 7.6, -27.58); g.tournerX(PI / 2); g.cylindre(1.12, 1.12, 0.02, 24); g.depiler();
      peint(g, sombre, 0);
      for (let k = 0; k < 12; k++) { const a = k / 12 * PI * 2, r = k % 3 ? 0.95 : 0.88; g.segment([Math.sin(a) * r, 7.6 + Math.cos(a) * r, -27.55], [Math.sin(a) * 1.04, 7.6 + Math.cos(a) * 1.04, -27.55], k % 3 ? 0.02 : 0.04, undefined, 4); }
      g.segment([0, 7.6, -27.54], [0.42, 7.95, -27.54], 0.045, 0.03, 4);
      g.segment([0, 7.6, -27.53], [-0.2, 6.75, -27.53], 0.03, 0.02, 4);
      peint(g, orange, 0.4);
      g.pousser(); g.deplacer(0, 7.6, -27.52); g.tournerX(PI / 2); g.cylindre(0.08, 0.08, 0.02, 8); g.depiler();
      g.emissif(0);
    });

    // --- suspensions des halls : cloche émaillée, fil jusqu'à la ferme ----------------------------------
    const plafond = (x, y, z) => {
      let p = y + 30;
      for (const s of A.S) if (!s.r && s.y0 > y && s.y0 < p && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) p = s.y0;
      return p;
    };
    for (const l of A.lum) {
      const [x, y, z] = l;
      if (y < 8) continue;
      const yc = Math.min(plafond(x, y, z), 10);
      matiereDe(g, 'metal', sombre);
      g.segment([x, y + 0.4, z], [x, yc, z], 0.02, 0.02, 4);
      matiereDe(g, 'coque', [0.12, 0.3, 0.38]);
      g.pousser(); g.deplacer(x, y - 0.05, z); g.cylindre(0.55, 0.16, 0.45, 12); g.depiler();
      peint(g, [l[3], l[4], l[5]], 1);
      g.pousser(); g.deplacer(x, y - 0.06, z); g.cylindre(0.5, 0.5, 0.012, 12); g.depiler();
      g.emissif(0);
      g.lueur(x, y - 0.35, z, 2.4, l[3], l[4], l[5], 0.22);
    }

    // --- cellule d'assemblage : bras robotisés orange --------------------------------------------------
    // b : dessus du socle ; e : coude ; w : poignet ; t : bout de l'outil (étincelles de soudure)
    const bras = (b, e, w, t) => {
      matiereDe(g, 'metal', [0.15, 0.16, 0.18]);
      g.pousser(); g.deplacer(b[0], b[1], b[2]); g.cylindre(0.52, 0.48, 0.16, 14); g.depiler();
      matiereDe(g, 'coque', orange);
      g.pousser(); g.deplacer(b[0], b[1] + 0.16, b[2]); g.cylindre(0.42, 0.34, 0.5, 12); g.depiler();
      const s = [b[0], b[1] + 0.86, b[2]];
      g.pousser(); g.deplacer(s[0], s[1], s[2]); g.sphere(0.33, 10, 6); g.depiler();
      g.segment(s, e, 0.25, 0.19, 10);
      g.pousser(); g.deplacer(e[0], e[1], e[2]); g.sphere(0.25, 10, 6); g.depiler();
      g.segment(e, w, 0.18, 0.13, 10);
      matiereDe(g, 'metal', [0.18, 0.19, 0.22]);
      g.segment([s[0], s[1] + 0.1, s[2]], [e[0], e[1] + 0.15, e[2]], 0.05, 0.05, 4);
      g.pousser(); g.deplacer(w[0], w[1], w[2]); g.sphere(0.16, 8, 5); g.depiler();
      g.pointe(w, t, 0.09, 6);
      peint(g, bleu, 1);
      g.pousser(); g.deplacer(s[0], s[1] - 0.36, s[2]); g.cylindre(0.36, 0.36, 0.04, 12); g.depiler();
      peint(g, [1, 0.85, 0.5], 1);
      g.pousser(); g.deplacer(t[0], t[1], t[2]); g.sphere(0.05, 5, 3); g.depiler();
      g.emissif(0);
      g.lueur(t[0], t[1], t[2], 0.9, 1, 0.66, 0.24, 0.6);
    };
    doubler(D, () => {
      for (const sx of [-1, 1]) {
        const S = [sx * 4.75, -4.75], d = [-sx * 0.7071, 0.7071];
        const at = (k, y) => [S[0] + d[0] * k, y, S[1] + d[1] * k];
        bras([S[0], 2.2, S[1]], at(0.35, 5.3), at(2.5, 6.2), at(3.35, 6.85));
      }
    });
    // pièce posée sur le plateau : bloc moteur à deux tuyères (le méga sur son dos)
    for (const sx of [-1, 1]) {
      matiereDe(g, 'metal', [0.16, 0.17, 0.19]);
      g.pousser(); g.deplacer(sx * 2.4, 1.7, 0); g.tournerZ(-sx * PI / 2); g.cylindre(0.55, 0.62, 0.26, 14); g.depiler();
      peint(g, [1, 0.55, 0.2], 0.7);
      g.pousser(); g.deplacer(sx * 2.67, 1.7, 0); g.tournerZ(-sx * PI / 2); g.cylindre(0.4, 0.4, 0.01, 12); g.depiler();
      g.emissif(0);
    }
    peint(g, orange, 0.1);
    boiteEn(g, -2.4, 1.72, -1.32, 2.4, 1.86, -1.3); boiteEn(g, -2.4, 1.72, 1.3, 2.4, 1.86, 1.32);
    g.emissif(0);
    // coque de navette suspendue au pont roulant, en cours de soudure
    matiereDe(g, 'coque', [0.78, 0.8, 0.83]);
    g.pousser(); g.deplacer(0, 7.45, 0); g.ellipsoide(4.4, 1.05, 1.35, 22, 10); g.depiler();
    matiereDe(g, 'metal', [0.08, 0.1, 0.13]);
    g.pousser(); g.deplacer(2.6, 8.1, 0); g.ellipsoide(1.3, 0.48, 0.7, 14, 6, 0); g.depiler();
    matiereDe(g, 'coque', [0.7, 0.72, 0.75]);
    for (const sz of [-1, 1]) { g.pousser(); g.deplacer(-0.6, 7.25, sz * 2.45); g.boite(2.6, 0.14, 2.3, 0.7, 1); g.depiler(); }
    peint(g, orange, 0.1);
    for (const sz of [-1, 1]) boiteEn(g, -1.5, 7.32, sz * 3.3 - 0.2, 0.3, 7.34, sz * 3.3 + 0.2);
    boiteEn(g, -2.8, 7.6, -1.36, 3.2, 7.78, 1.36);
    g.emissif(0);
    for (const sz of [-1, 1]) {
      matiereDe(g, 'metal', [0.2, 0.22, 0.25]);
      g.pousser(); g.deplacer(-3.6, 7.35, sz * 0.75); g.tournerZ(PI / 2); g.cylindre(0.46, 0.4, 1.3, 14); g.depiler();
      peint(g, bleu, 1);
      g.pousser(); g.deplacer(-4.91, 7.35, sz * 0.75); g.tournerZ(PI / 2); g.cylindre(0.34, 0.34, 0.02, 12); g.depiler();
      g.emissif(0);
    }
    // membrures apparentes de la coque (pas encore bordées)
    matiereDe(g, 'metal', [0.3, 0.32, 0.36]);
    for (const x of [-1.6, 0.2, 1.9]) {
      const k = Math.sqrt(1 - (x / 4.4) * (x / 4.4)), pts = [];
      for (let i = 0; i <= 20; i++) { const a = i / 20 * PI * 2; pts.push([x, 7.45 + Math.sin(a) * 1.08 * k, Math.cos(a) * 1.38 * k]); }
      g.tube(pts, 0.06, 5);
    }
    // pont roulant : chemins de roulement, poutre orange, chariot et élingues
    matiereDe(g, 'metal', acier);
    for (const x of [-9.25, 9.25]) boiteEn(g, x - 0.22, 8.9, -9.7, x + 0.22, 9.3, 9.7);
    matiereDe(g, 'coque', orange);
    boiteEn(g, -9.5, 9.0, -0.4, 9.5, 9.55, 0.4);
    matiereDe(g, 'metal', sombre);
    boiteEn(g, -0.75, 8.65, -0.55, 0.75, 9.0, 0.55);
    for (const [x, z] of [[-2.3, -0.5], [-2.3, 0.5], [2.1, -0.5], [2.1, 0.5]]) g.segment([x * 0.25, 8.65, z * 0.6], [x, 8.32, z], 0.025, 0.025, 4);

    // --- chaîne de montage (nord, et sud par symétrie) ---------------------------------------------------
    doubler(D, () => {
      // tapis, rouleaux d'extrémité, longerons bleu pétrole, panneaux de coque posés sur le tapis
      matiereDe(g, 'coque', [0.07, 0.07, 0.08]);
      boiteEn(g, -6.8, 1, -19.3, 2.8, 1.012, -17.7);
      matiereDe(g, 'coque', petrole);
      boiteEn(g, -7.05, 0.7, -19.68, 3.05, 1.06, -19.52); boiteEn(g, -7.05, 0.7, -17.48, 3.05, 1.06, -17.32);
      matiereDe(g, 'metal', [0.3, 0.32, 0.35]);
      for (const xd of [-6.85, 2.85]) { g.pousser(); g.deplacer(xd, 0.55, -18.5); g.tournerX(PI / 2); g.deplacer(0, -1.0, 0); g.cylindre(0.42, 0.42, 2.0, 12); g.depiler(); }
      matiereDe(g, 'coque', [0.74, 0.76, 0.8]);
      for (const x of [-5.2, -1.6, 1.8]) boiteEn(g, x - 0.6, 1.012, -19.05, x + 0.6, 1.045, -17.95);
      // robots de la chaîne, levés au-dessus du tapis
      bras([-4, 1.6, -21.2], [-4, 4.75, -21.0], [-4.15, 4.6, -19.05], [-4.2, 4.32, -18.55]);
      bras([0, 1.6, -21.2], [0.1, 4.75, -21.0], [0.35, 4.62, -19.1], [0.4, 4.32, -18.6]);
      bras([2, 1.6, -15.8], [2, 4.75, -16.0], [1.8, 4.6, -17.95], [1.75, 4.32, -18.45]);
      // marquage au sol de l'îlot de la chaîne
      peint(g, [0.85, 0.87, 0.9], 0.05);
      ligne(-8.6, -22.45, 2.9, -22.35); ligne(-8.6, -14.65, 8.6, -14.55); ligne(-8.6, -22.35, -8.5, -14.65); ligne(8.5, -22.35, 8.6, -14.65);
      g.emissif(0);
      // passerelle du pont roulant : longerons orange, chariot et crochet au-dessus de l'allée
      matiereDe(g, 'coque', orange);
      boiteEn(g, 3.25, 3.95, -25, 3.5, 4.58, -9.7); boiteEn(g, 6.5, 3.95, -25, 6.75, 4.58, -9.7);
      matiereDe(g, 'metal', sombre);
      boiteEn(g, 4.3, 3.6, -13.7, 5.7, 4.1, -12.3);
      g.segment([5, 3.6, -13], [5, 3.42, -13], 0.03, 0.03, 4);
      matiereDe(g, 'coque', orange);
      g.pousser(); g.deplacer(5, 3.25, -13); g.boite(0.3, 0.17, 0.2); g.depiler();
      // sol de la chaîne, gris clair
      sol(-9.7, -27.7, 9.7, -10.3, 0.004, [0.4, 0.41, 0.41]);
    });

    // --- atelier des presses (ouest, et est par symétrie) -----------------------------------------------
    doubler(D, () => {
      sol(-27.7, -9.7, -10.3, 9.7, 0.004, [0.27, 0.33, 0.31]);
      for (const [z0, z1] of [[-8.2, -4.7], [4.7, 8.2]]) {
        const x0 = -13.8, x1 = -10.3, zc = (z0 + z1) / 2;
        // montants, couronne, vérins, fenêtre de la matrice brûlante, colonne de signalisation
        matiereDe(g, 'coque', petrole);
        for (const [x, z] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) boiteEn(g, x - 0.14, 0, z - 0.14, x + 0.14, 5, z + 0.14);
        boiteEn(g, x0 - 0.18, 5, z0 - 0.18, x1, 6.3, z1 + 0.18);
        matiereDe(g, 'metal', [0.55, 0.58, 0.62]);
        for (const z of [zc - 0.85, zc + 0.85]) { g.pousser(); g.deplacer((x0 + x1) / 2, 6.3, z); g.cylindre(0.36, 0.36, 0.9, 12); g.depiler(); }
        matiereDe(g, 'metal', sombre);
        boiteEn(g, x0 - 0.05, 0.8, z0 + 0.45, x0, 1.9, z1 - 0.45);
        peint(g, [1, 0.42, 0.1], 0.9);
        boiteEn(g, x0 - 0.07, 1.0, z0 + 0.6, x0 - 0.05, 1.7, z1 - 0.6);
        g.emissif(0);
        g.lueur(x0 - 0.3, 1.35, zc, 1.6, 1, 0.45, 0.12, 0.35);
        // pupitre bleu sur la face du hall
        peint(g, bleu, 0.85);
        boiteEn(g, x0 - 0.06, 2.4, z0 + 0.5, x0 - 0.04, 2.8, z0 + 1.1);
        g.emissif(0);
        // colonne de signalisation : vert, orange, rouge
        matiereDe(g, 'metal', sombre);
        g.pousser(); g.deplacer(x0 + 0.3, 6.3, z0 + 0.3); g.cylindre(0.05, 0.05, 0.5, 6); g.depiler();
        [[0.3, 1, 0.4], orange, [1, 0.2, 0.15]].forEach((c, k) => { peint(g, c, 1); g.pousser(); g.deplacer(x0 + 0.3, 6.8 + k * 0.2, z0 + 0.3); g.cylindre(0.1, 0.1, 0.18, 8); g.depiler(); });
        g.emissif(0);
      }
      // repères de la zone de l'atelier
      peint(g, bleu, 0.7);
      for (let i = 0; i < 24; i++) {
        const a = (i + 0.5) / 24 * PI * 2;
        g.pousser(); g.deplacer(-19.5 + Math.cos(a) * 3.85, 0.008, Math.sin(a) * 3.85); g.tournerY(-a); g.boite(0.5, 0.012, 0.12); g.depiler();
      }
      g.emissif(0);
    });

    // --- entrepôt (nord-ouest, et sud-est) : rayonnages à palettes ------------------------------------
    doubler(D, () => {
      sol(-27.7, -27.7, -10.3, -10.3, 0.004, [0.38, 0.37, 0.35]);
      const charges = [[0.55, 0.4, 0.25], [0.6, 0.45, 0.28], [0.15, 0.32, 0.55], [0.72, 0.74, 0.76], [0.5, 0.36, 0.22], [0.22, 0.24, 0.27]];
      for (const [za, zb] of [[-22.2, -21], [-16.2, -15]]) {
        for (const sg of [-1, 1]) {
          const f = sg < 0 ? za : zb, Z = (d) => f + sg * d;
          matiereDe(g, 'coque', [0.12, 0.3, 0.6]);
          for (const x of [-22.45, -19.6, -16.85, -14.05]) boiteEn(g, x - 0.06, 0, Math.min(Z(0), Z(0.1)), x + 0.06, 6.2, Math.max(Z(0), Z(0.1)));
          matiereDe(g, 'coque', orange);
          for (const y of [1.45, 2.95, 4.45, 5.95]) boiteEn(g, -22.5, y, Math.min(Z(0), Z(0.08)), -14, y + 0.14, Math.max(Z(0), Z(0.08)));
          for (const y0 of [0.12, 1.59, 3.09, 4.59]) for (const xc of [-21.05, -18.2, -15.45]) {
            if (h() < 0.18) continue;
            const c = charges[Math.floor(h() * charges.length)], w = h.entre(1.6, 2.3), hh = h.entre(0.7, 1.15);
            matiereDe(g, 'coque', c);
            boiteEn(g, xc - w / 2, y0, Math.min(Z(0), Z(0.22)), xc + w / 2, y0 + hh, Math.max(Z(0), Z(0.22)));
          }
        }
      }
    });

    // --- four de peinture (nord-est, et sud-ouest) ---------------------------------------------------
    doubler(D, () => {
      sol(10.3, -27.7, 27.7, -10.3, 0.004, [0.27, 0.3, 0.36]);
      const x0 = 15.5, x1 = 21.5, z0 = -22.5, z1 = -16.5;
      // bardage bleu pétrole et bandeau vitré lumineux sur les faces ouest et sud
      matiereDe(g, 'coque', petrole);
      boiteEn(g, x0 - 0.04, 0.1, z0 - 0.04, x1 + 0.04, 3.3, z1 + 0.04);
      peint(g, [0.5, 0.82, 1], 0.85);
      boiteEn(g, x0 - 0.07, 1.4, z0 + 0.5, x0 - 0.04, 2.2, z1 - 0.5);
      boiteEn(g, x0 + 0.5, 1.4, z1 + 0.04, x1 - 1.6, 2.2, z1 + 0.07);
      g.emissif(0);
      matiereDe(g, 'metal', sombre);
      for (let z = z0 + 1.5; z < z1 - 0.4; z += 1.25) boiteEn(g, x0 - 0.1, 1.4, z - 0.04, x0 - 0.04, 2.2, z + 0.04);
      for (let x = x0 + 1.5; x < x1 - 1.6; x += 1.25) boiteEn(g, x - 0.04, 1.4, z1 + 0.04, x + 0.04, 2.2, z1 + 0.1);
      g.lueur(x0 - 0.5, 1.8, (z0 + z1) / 2, 2.4, 0.5, 0.82, 1, 0.18);
      // rive du toit et caillebotis du dessus (praticable)
      matiereDe(g, 'metal', [0.5, 0.53, 0.56]);
      boiteEn(g, x0 - 0.08, 3.3, z0 - 0.08, x1 + 0.08, 3.41, z0 + 0.06); boiteEn(g, x0 - 0.08, 3.3, z1 - 0.06, x1 + 0.08, 3.41, z1 + 0.08);
      boiteEn(g, x0 - 0.08, 3.3, z0, x0 + 0.06, 3.41, z1); boiteEn(g, x1 - 0.06, 3.3, z0, x1 + 0.08, 3.41, z1);
      matiereDe(g, 'metal', [0.18, 0.19, 0.21]);
      boiteEn(g, x0 + 0.6, 3.4, z0 + 0.6, x1 - 0.6, 3.412, z1 - 0.6);
      // gaines d'extraction galvanisées jusqu'au toit, sur la face nord
      matiereDe(g, 'metal', [0.52, 0.55, 0.58]);
      for (const x of [16.8, 20.2]) {
        boiteEn(g, x - 0.5, 0.4, z0 - 0.28, x + 0.5, 10, z0);
        for (let y = 1.6; y < 10; y += 2.2) boiteEn(g, x - 0.54, y, z0 - 0.3, x + 0.54, y + 0.08, z0);
      }
      // caisses rouillées : cerclages
      matiereDe(g, 'metal', [0.2, 0.15, 0.12]);
      for (const [za, zb, y1] of [[-20.3, -18.9, 1.2], [-18.9, -17.5, 2.3]]) {
        boiteEn(g, 22.9, y1 - 0.12, za, 22.94, y1 - 0.04, zb); boiteEn(g, 22.9, 0.06, za, 22.94, 0.14, zb);
      }
    });
  };
