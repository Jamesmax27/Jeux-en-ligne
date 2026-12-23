  // =============================================================================================
  // Sanctuaire des braises : ambiance (n° 14) et décor (frises de bronze et filets de jade de la pyramide,
  // marches aux nez de bronze et contremarches de jade, rigoles et suintements de lave, braseros des
  // obélisques et du sanctuaire, idole abstraite flottant sous l'oculus, galerie aux lanternes, niches
  // des tribunes, caissons du plafond, dallage des cours et des terrasses).
  // =============================================================================================
  AMBIANCES[14] = { // temple de basalte sous une lune volcanique : lave orangée, jade, bronze
    neon: [0.32, 1, 0.66], energie: [1, 0.45, 0.12], neb1: [0.16, 0.05, 0.03], neb2: [0.1, 0.04, 0.06], nebForce: 0.3,
    cielHaut: [0.012, 0.008, 0.008], cielBas: [0.05, 0.02, 0.015], ambCiel: [0.48, 0.42, 0.44], ambSol: [0.58, 0.3, 0.15],
    astres: [[0.15, 0.95, 0.25, 0.26, 1, [1, 0.5, 0.3], [0.5, 0.16, 0.08]], [-0.5, 0.6, 0.6, 0.03, 1, [0.8, 0.6, 0.5], [0.4, 0.3, 0.25]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.sanctuaire = { roche: [0.17, 0.155, 0.16], corps: true };
  DECORS.sanctuaire = function (D) {
    const { g, h } = D;
    const basalte = [0.1, 0.092, 0.1], basalte2 = [0.2, 0.18, 0.18], joint = [0.05, 0.045, 0.05];
    const bronze = [0.66, 0.42, 0.2], bronzeS = [0.36, 0.21, 0.1], jade = [0.3, 1, 0.64];
    const lave = [1, 0.46, 0.12], braise = [1, 0.66, 0.3], obsi = [0.07, 0.065, 0.08];

    // --- aides ------------------------------------------------------------------------------------
    // Une face de mur : axe 'x' (face à z = f) ou 'z' (face à x = f), normale s (±1) vers le regard ;
    // u : le long de la face, d : distance à la face.
    function pave(axe, f, s, u0, u1, y0, y1, d0, d1) {
      const a = f + s * d0, b = f + s * d1;
      if (axe === 'x') boiteEn(g, u0, y0, Math.min(a, b), u1, y1, Math.max(a, b));
      else boiteEn(g, Math.min(a, b), y0, u0, Math.max(a, b), y1, u1);
    }
    // Carré plat posé contre la face, d'une seule couleur.
    function plat(axe, f, s, u0, u1, y0, y1, d, c) {
      const w = f + s * d;
      const P = axe === 'x' ? [[u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w]] : [[w, y0, u0], [w, y0, u1], [w, y1, u1], [w, y1, u0]];
      const direct = axe === 'x' ? s > 0 : s < 0;
      g.libre(P, direct ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]], [c, c, c, c]);
    }
    // Carré plat posé sur un sol (vu d'en haut).
    function sol(x0, z0, x1, z1, y, c) {
      g.libre([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, 2, 1], [0, 3, 2]], [c, c, c, c]);
    }
    // Couronne plate posée sur un sol (centre cx, cz ; rayons r0 < r1), n morceaux.
    function couronne(cx, cz, r0, r1, y, n, c) {
      const pts = [], tris = [], cols = [];
      for (let i = 0; i <= n; i++) {
        const a = i / n * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        pts.push([cx + ca * r0, y, cz + sa * r0], [cx + ca * r1, y, cz + sa * r1]); cols.push(c, c);
      }
      for (let i = 0; i < n; i++) { const k = 2 * i; tris.push([k, k + 3, k + 1], [k, k + 2, k + 3]); }
      g.libre(pts, tris, cols);
    }
    // Les quatre faces d'une terrasse carrée de demi-côté a.
    function quatre(a, fn) { fn('x', -a, -1); fn('x', a, 1); fn('z', -a, -1); fn('z', a, 1); }
    function metal(c) { g.matiere('metal'); g.emissif(0); return c; }
    function lueurs(c, e) { g.matiere('peinture'); g.emissif(e === undefined ? 0.9 : e); return c; }
    // Brasero de bronze posé en (x, y, z) : vasque, braises, flammes, halos.
    function brasero(x, y, z, r) {
      matiereDe(g, 'metal', bronze);
      g.pousser(); g.deplacer(x, y, z);
      g.cylindre(r * 0.55, r * 0.75, r * 0.25, 10); g.deplacer(0, r * 0.25, 0); g.cylindre(r * 0.75, r, r * 0.4, 12);
      peint(g, braise, 1); g.deplacer(0, r * 0.36, 0); g.cylindre(r * 0.92, r * 0.85, 0.06, 12);
      peint(g, lave, 1);
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * Math.PI * 2 + h() * 0.5, d = r * (i ? 0.45 : 0);
        g.pousser(); g.deplacer(Math.cos(a) * d, 0.04, Math.sin(a) * d); g.cone(r * h.entre(0.18, 0.28), r * h.entre(0.7, 1.15), 5); g.depiler();
      }
      g.depiler(); g.emissif(0);
      g.lueur(x, y + r * 1.35, z, r * 1.7, 1, 0.7, 0.3, 0.55);
      g.lueur(x, y + r * 1.2, z, r * 5, lave[0], lave[1], lave[2], 0.12);
    }
    // Volée de marches (mêmes données que la simulation) : nez de bronze sur chaque marche, filet de jade
    // sur chaque contremarche.
    function marches(axe, a0, pas, n, hBas, c0, c1) {
      const s = pas > 0 ? -1 : 1, autre = axe === 'z' ? 'x' : 'z', sg = pas > 0 ? 1 : -1;
      for (let k = 1; k <= n; k++) {
        const a = a0 + pas * (k - 1), haut = hBas + 0.5 * k;
        metal(0);
        if (axe === 'z') sol(c0 + 0.05, Math.min(a, a + sg * 0.16), c1 - 0.05, Math.max(a, a + sg * 0.16), haut + 0.008, bronze);
        else sol(Math.min(a, a + sg * 0.16), c0 + 0.05, Math.max(a, a + sg * 0.16), c1 - 0.05, haut + 0.008, bronze);
        lueurs(0, 0.85);
        plat(autre, a, s, c0 + 0.12, c1 - 0.12, haut - 0.3, haut - 0.25, 0.012, jade);
      }
      g.emissif(0);
    }

    // --- pyramide : frises, filets, nervures, suintements de lave ------------------------------------
    quatre(13.5, (axe, f, s) => {
      metal(0); plat(axe, f, s, -13.5, 13.5, -0.36, -0.06, 0.025, bronze);
      lueurs(0, 0.85); plat(axe, f, s, -13.5, 13.5, -0.64, -0.58, 0.02, jade);
      metal(0);
      for (let u = -11.25; u <= 11.3; u += 4.5) if (Math.abs(u) > 4.2) plat(axe, f, s, u - 0.14, u + 0.14, -3.5, -0.64, 0.02, bronzeS);
    });
    quatre(9, (axe, f, s) => {
      metal(0); plat(axe, f, s, -9, 9, 2.62, 2.94, 0.025, bronze);
      lueurs(0, 0.85); plat(axe, f, s, -9, 9, 2.36, 2.42, 0.02, jade);
      metal(0);
      for (let u = -7.5; u <= 7.6; u += 3) plat(axe, f, s, u - 0.12, u + 0.12, 0, 2.36, 0.02, bronzeS);
    });
    quatre(4.5, (axe, f, s) => {
      metal(0); plat(axe, f, s, -4.5, 4.5, 5.62, 5.94, 0.025, bronze); plat(axe, f, s, -4.5, 4.5, 3.0, 3.16, 0.025, bronzeS);
      lueurs(0, 0.9);
      for (const u of [-3.1, -1.1, 1.1, 3.1]) plat(axe, f, s, u - 0.06, u + 0.06, 3.5, 5.3, 0.02, jade);
    });
    // lave qui suinte de la première terrasse dans les douves, et blocs de basalte dans la lave
    doubler(D, () => {
      g.matiere('peinture');
      for (const u of [-11.6, -9.2, -6.1, 5.4, 8.3, 11.9]) {
        const l = h.entre(0.18, 0.34), y1 = h.entre(-1.9, -1.1);
        g.emissif(1); plat('x', -13.5, -1, u - l, u + l, -3.15, y1, 0.02, lave);
        g.emissif(0.6); plat('x', -13.5, -1, u - l * 0.4, u + l * 0.4, y1, y1 + 0.5, 0.022, braise);
      }
      g.emissif(0);
      for (const [x, z, r] of [[-10.5, -14.4, 0.45], [-5.6, -15, 0.35], [7.2, -14.2, 0.5], [11.8, -15.1, 0.3]]) rocher(g, x, -3.35, z, r, r * 0.6, r * 0.8, basalte, 0.3);
      for (let i = 0; i < 4; i++) g.lueur(h.entre(-12, 12), -3, -14.5, 2.6, lave[0], lave[1], lave[2], 0.16);
    });
    // margelles, garde-corps et parapets : chaperons de bronze
    doubler(D, () => {
      metal(0);
      sol(-13.5, -16, -3.5, -15.6, -2.09, bronze); sol(3.5, -16, 13.5, -15.6, -2.09, bronze);
      sol(-13.5, -13.5, -3.9, -13.1, 0.91, bronze); sol(3.9, -13.5, 13.5, -13.1, 0.91, bronze);
      sol(-21, -24.5, -9, -24, 6.11, bronze); sol(9, -24.5, 21, -24, 6.11, bronze); sol(-24.5, -9, -24, 9, 6.11, bronze);
    });
    // --- marches de tous les escaliers ----------------------------------------------------------------
    doubler(D, () => {
      marches('z', -18, 0.9, 5, -3, -3.5, 3.5);          // grand escalier
      marches('z', 2.25, -0.9, 5, 0, -11.3, -9);          // vers la deuxième terrasse
      marches('x', -2.25, 0.9, 5, 3, -6.8, -4.5);         // vers le sanctuaire
      marches('z', -19.5, -0.9, 5, -3, 14, 17.5);         // cour nord → galerie
      marches('x', -19.5, -0.9, 5, -3, 8.5, 12);          // cour ouest → galerie
      marches('x', -15, -0.9, 9, 0, -31, -28.6);          // escalier des tribunes
    });
    // --- dallage : cours, terrasses, galerie, tribunes ----------------------------------------------
    g.matiere('roche'); g.emissif(0);
    doubler(D, () => {
      for (let x = -21; x <= 21.1; x += 3) sol(x - 0.03, -24, x + 0.03, -16, -2.99, joint);
      for (let z = -21; z >= -21; z -= 3) sol(-24, z - 0.03, 24, z + 0.03, -2.99, joint);
      sol(-24, -18.53, 24, -18.47, -2.99, joint);
      for (let z = -15; z <= 15.1; z += 3) sol(-24, z - 0.03, -13.5, z + 0.03, -2.99, joint);
      for (const x of [-21, -18, -15]) sol(x - 0.03, -16, x + 0.03, 16, -2.99, joint);
      for (let x = -28; x <= 28.1; x += 4) sol(x - 0.03, -31, x + 0.03, -24, 0.008, joint);
      for (let z = -20; z <= 20.1; z += 4) sol(-31, z - 0.03, -24, z + 0.03, 0.008, joint);
      for (let x = -26; x <= 26.1; x += 4) sol(x - 0.03, x > -22.2 && x < -15 ? -28.6 : -31, x + 0.03, -24, 5.008, joint);
    });
    for (let u = -12; u <= 12.1; u += 3) { sol(u - 0.03, -13.5, u + 0.03, 13.5, 0.008, joint); sol(-13.5, u - 0.03, 13.5, u + 0.03, 0.008, joint); }
    for (let u = -7.5; u <= 7.6; u += 2.5) { sol(u - 0.03, -9, u + 0.03, 9, 3.008, joint); sol(-9, u - 0.03, 9, u + 0.03, 3.008, joint); }
    // --- rigoles de lave dans les cours ; anneau de lave autour de chaque zone des cours ---------------
    doubler(D, () => {
      for (const x of [-9, 9]) {
        g.matiere('roche'); g.emissif(0); sol(x - 0.32, -23.9, x + 0.32, -16, -2.995, obsi);
        lueurs(0, 1); sol(x - 0.12, -23.9, x + 0.12, -16, -2.985, lave);
      }
      g.matiere('roche'); g.emissif(0); couronne(-18.75, 0, 3.6, 4.1, -2.995, 40, obsi);
      lueurs(0, 1); couronne(-18.75, 0, 3.75, 3.95, -2.985, 40, lave);
      g.emissif(0);
      for (const x of [-9, 9]) g.lueur(x, -2.7, -20, 2.2, lave[0], lave[1], lave[2], 0.1);
    });
    // --- sommet : anneau de bronze, piliers à braseros ; idole abstraite sous l'oculus ---------------
    metal(0); couronne(0, 0, 4.0, 4.16, 6.008, 40, bronze);
    for (const [x, z] of [[-3.7, -3.7], [3.7, -3.7], [3.7, 3.7], [-3.7, 3.7]]) {
      matiereDe(g, 'metal', bronze);
      boiteEn(g, x - 0.52, 6, z - 0.52, x + 0.52, 6.28, z + 0.52);
      boiteEn(g, x - 0.56, 9.26, z - 0.56, x + 0.56, 9.6, z + 0.56);
      lueurs(0, 0.9);
      quatre(0.45, (axe, f, s) => plat(axe, axe === 'x' ? z + f : x + f, s, (axe === 'x' ? x : z) - 0.05, (axe === 'x' ? x : z) + 0.05, 6.6, 8.9, 0.02, jade));
      brasero(x, 9.6, z, 0.42);
    }
    // idole : double pyramide d'obsidienne, cœur de jade, deux anneaux de bronze, éclats en orbite
    matiereDe(g, 'cristal', obsi);
    g.pousser(); g.deplacer(0, 11.75, 0); g.tournerY(0.4); g.pyramide(1.3, 1.3, 1.25); g.tournerX(Math.PI); g.pyramide(1.3, 1.3, 1.0); g.depiler();
    peint(g, jade, 1);
    g.pousser(); g.deplacer(0, 11.75, 0); g.ellipsoide(0.3, 0.3, 0.3, 8, 6); g.depiler();
    g.emissif(0);
    matiereDe(g, 'metal', bronze);
    for (const [r, inc, y] of [[1.55, 0.35, 11.8], [1.9, -0.55, 11.7]]) {
      let prec = null;
      for (let i = 0; i <= 24; i++) {
        const a = i / 24 * Math.PI * 2, p = [Math.cos(a) * r, y + Math.sin(a) * r * Math.sin(inc), Math.sin(a) * r * Math.cos(inc)];
        if (prec) g.segment(prec, p, 0.05, 0.05, 4);
        prec = p;
      }
    }
    matiereDe(g, 'cristal', obsi);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2 + 0.3, r = h.entre(2.4, 2.9);
      g.pousser(); g.deplacer(Math.cos(a) * r, h.entre(11.1, 12.6), Math.sin(a) * r); g.tournerY(h() * 3); g.tournerX(h.entre(-0.6, 0.6));
      g.pyramide(0.32, 0.32, h.entre(0.45, 0.8)); g.depiler();
    }
    g.lueur(0, 11.75, 0, 1.3, jade[0], jade[1], jade[2], 0.7);
    g.lueur(0, 11.75, 0, 5.5, jade[0], jade[1], jade[2], 0.14);
    g.lueur(0, 13, 0, 6, 1, 0.55, 0.35, 0.08);
    // cadre de bronze de l'oculus
    matiereDe(g, 'metal', bronze);
    boiteEn(g, -4.4, 13.1, -4.4, 4.4, 13.4, -4); boiteEn(g, -4.4, 13.1, 4, 4.4, 13.4, 4.4);
    boiteEn(g, -4.4, 13.1, -4, -4, 13.4, 4); boiteEn(g, 4, 13.1, -4, 4.4, 13.4, 4);
    // --- obélisques des cours : bagues de bronze, filets de jade, braseros ----------------------------
    doubler(D, () => {
      for (const x of [-21, 21]) {
        const z = -21;
        matiereDe(g, 'metal', bronze);
        boiteEn(g, x - 0.85, -3, z - 0.85, x + 0.85, -2.6, z + 0.85);
        boiteEn(g, x - 0.85, 3.9, z - 0.85, x + 0.85, 4.5, z + 0.85);
        lueurs(0, 0.9);
        quatre(0.8, (axe, f, s) => plat(axe, axe === 'x' ? z + f : x + f, s, (axe === 'x' ? x : z) - 0.06, (axe === 'x' ? x : z) + 0.06, -2.3, 3.6, 0.02, jade));
        brasero(x, 4.5, z, 0.62);
      }
    });
    // --- galerie : bases et chapiteaux des colonnes, lanternes suspendues, pilastres et niches --------
    doubler(D, () => {
      matiereDe(g, 'metal', bronze);
      for (const x of [-20, -8, 8, 20]) { boiteEn(g, x - 0.66, 0, -25.26, x + 0.66, 0.3, -23.94); boiteEn(g, x - 0.68, 4.18, -25.28, x + 0.68, 4.5, -23.92); }
      for (const z of [-18, -6, 4, 16]) { boiteEn(g, -25.26, 0, z - 0.66, -23.94, 0.3, z + 0.66); boiteEn(g, -25.28, 4.18, z - 0.68, -23.92, 4.5, z + 0.68); }
      for (const [x, z] of [[0, -27.5], [-27.5, -10], [-27.5, 10]]) {
        matiereDe(g, 'metal', bronzeS);
        g.segment([x, 4.5, z], [x, 3.95, z], 0.025, 0.025, 4);
        matiereDe(g, 'metal', bronze);
        g.pousser(); g.deplacer(x, 3.55, z); g.cylindre(0.12, 0.24, 0.12, 8); g.deplacer(0, 0.12, 0); g.cylindre(0.24, 0.1, 0.3, 8); g.depiler();
        peint(g, braise, 1);
        g.pousser(); g.deplacer(x, 3.62, z); g.ellipsoide(0.15, 0.15, 0.15, 6, 4); g.depiler();
        g.emissif(0);
        g.lueur(x, 3.7, z, 0.9, 1, 0.72, 0.36, 0.5);
      }
      // mur nord (face à z = −31) et mur ouest (face à x = −31) : pilastres de bronze, niches des tribunes
      for (let u = -27; u <= 27.1; u += 6) {
        metal(0); pave('x', -31, 1, u - 0.22, u + 0.22, 0, 13.4, 0, 0.1);
        if (Math.abs(u) < 25) pave('z', -31, 1, u - 0.22, u + 0.22, 0, 13.4, 0, 0.1);
      }
      for (let u = -24; u <= 24.1; u += 6) {
        for (const axe of ['x', 'z']) {
          if (axe === 'z' && Math.abs(u) > 22) continue;
          g.matiere('roche'); g.emissif(0); plat(axe, -31, 1, u - 1.3, u + 1.3, 6.6, 11.2, 0.03, basalte);
          metal(0);
          pave(axe, -31, 1, u - 1.45, u + 1.45, 6.4, 6.6, 0, 0.18); pave(axe, -31, 1, u - 1.45, u + 1.45, 11.2, 11.45, 0, 0.18);
          pave(axe, -31, 1, u - 1.45, u - 1.3, 6.6, 11.2, 0, 0.12); pave(axe, -31, 1, u + 1.3, u + 1.45, 6.6, 11.2, 0, 0.12);
          lueurs(0, 0.9); plat(axe, -31, 1, u - 0.42, u - 0.3, 7.2, 10.6, 0.04, jade); plat(axe, -31, 1, u + 0.3, u + 0.42, 7.2, 10.6, 0.04, jade);
        }
      }
      g.emissif(0);
      // cordon de bronze sous les tribunes, côté cours
      metal(0); plat('x', -24, 1, -31, 31, 4.06, 4.42, 0.02, bronze); plat('z', -24, 1, -24, 24, 4.06, 4.42, 0.02, bronze);
    });
    // appliques de la première terrasse, côté cours ouest et est
    doubler(D, () => {
      for (const z of [-7, 7]) {
        matiereDe(g, 'metal', bronze);
        pave('z', -13.5, -1, z - 0.18, z + 0.18, -1.75, -1.25, 0, 0.06);
        g.segment([-13.52, -1.5, z], [-13.25, -1.25, z], 0.04, 0.04, 4);
        g.pousser(); g.deplacer(-13.22, -1.3, z); g.cylindre(0.08, 0.16, 0.14, 8); g.depiler();
        peint(g, braise, 1); g.pousser(); g.deplacer(-13.22, -1.16, z); g.cone(0.1, 0.32, 5); g.depiler(); g.emissif(0);
      }
    });
    // --- caissons du plafond -------------------------------------------------------------------------
    matiereDe(g, 'roche', basalte);
    doubler(D, () => {
      for (const z of [-27.5, -20, -12.5]) boiteEn(g, -31, 12.9, z - 0.25, 31, 13.4, z + 0.25);
      for (const x of [-27.5, -20, -12.5]) boiteEn(g, x - 0.25, 12.9, -31, x + 0.25, 13.4, 31);
    });
  };
