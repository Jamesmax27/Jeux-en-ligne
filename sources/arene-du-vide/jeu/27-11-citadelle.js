  // =============================================================================================
  // Citadelle des douves : ambiance (n° 16) et décor (toit à deux pans et charpente de la grande salle,
  // lustres de fer, bannières unies aux couleurs des équipes, créneaux, meurtrières et herse des donjons,
  // tapis vers l'estrade du drapeau, solives des galeries, planches des ponts-levis, braises des douves,
  // torches, dallage, stalactites de la caverne).
  // =============================================================================================
  AMBIANCES[16] = { // forteresse grise dans une caverne : lave rouge des douves, torches, bois sombre
    neon: [1, 0.6, 0.26], energie: [1, 0.38, 0.08], neb1: [0.1, 0.06, 0.05], neb2: [0.06, 0.05, 0.06], nebForce: 0.2,
    cielHaut: [0.01, 0.01, 0.012], cielBas: [0.04, 0.025, 0.02], ambCiel: [0.42, 0.44, 0.52], ambSol: [0.44, 0.34, 0.28],
    astres: [[0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.citadelle = { roche: [0.3, 0.29, 0.3], corps: true };
  DECORS.citadelle = function (D) {
    const { g, h } = D;
    const bois = [0.22, 0.15, 0.1], boisClair = [0.34, 0.24, 0.15], fer = [0.15, 0.15, 0.16], joint = [0.24, 0.22, 0.2];
    const ardoise = [0.17, 0.17, 0.19], flamme = [1, 0.62, 0.24], lave = [1, 0.4, 0.1], pierreS = [0.36, 0.34, 0.32];
    const tissu = [[0.6, 0.15, 0.1], [0.13, 0.27, 0.58]], ourlet = [[0.34, 0.08, 0.05], [0.07, 0.14, 0.32]];

    // --- aides ------------------------------------------------------------------------------------
    // Une face de mur : axe 'x' (face à z = f) ou 'z' (face à x = f), normale s (±1) vers le regard ;
    // u : le long de la face, d : distance à la face.
    function pave(axe, f, s, u0, u1, y0, y1, d0, d1) {
      const a = f + s * d0, b = f + s * d1;
      if (axe === 'x') boiteEn(g, u0, y0, Math.min(a, b), u1, y1, Math.max(a, b));
      else boiteEn(g, Math.min(a, b), y0, u0, Math.max(a, b), y1, u1);
    }
    function plat(axe, f, s, u0, u1, y0, y1, d, c) {
      const w = f + s * d;
      const P = axe === 'x' ? [[u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w]] : [[w, y0, u0], [w, y0, u1], [w, y1, u1], [w, y1, u0]];
      const direct = axe === 'x' ? s > 0 : s < 0;
      g.libre(P, direct ? [[0, 1, 2], [0, 2, 3]] : [[0, 2, 1], [0, 3, 2]], [c, c, c, c]);
    }
    function sol(x0, z0, x1, z1, y, c) {
      g.libre([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, 2, 1], [0, 3, 2]], [c, c, c, c]);
    }
    // Torche murale : platine, bras, manche, flamme et halos (flamme à 0,19 m de la face, à y + 0,02).
    function torche(axe, f, s, u, y) {
      const p = (d, yy) => (axe === 'x' ? [u, yy, f + s * d] : [f + s * d, yy, u]);
      matiereDe(g, 'metal', fer);
      pave(axe, f, s, u - 0.07, u + 0.07, y - 0.46, y - 0.1, 0, 0.04);
      pave(axe, f, s, u - 0.025, u + 0.025, y - 0.34, y - 0.29, 0, 0.17);
      matiereDe(g, 'roche', bois);
      g.segment(p(0.15, y - 0.42), p(0.19, y + 0.02), 0.03, 0.045, 5);
      peint(g, flamme, 1);
      const q = p(0.19, y + 0.02);
      g.pousser(); g.deplacer(q[0], q[1], q[2]); g.cylindre(0.055, 0, 0.22, 4); g.depiler();
      g.emissif(0);
      g.lueur(q[0], q[1] + 0.12, q[2], 0.6, 1, 0.7, 0.3, 0.6);
      g.lueur(q[0], q[1] + 0.1, q[2], 2.1, flamme[0], flamme[1], flamme[2], 0.13);
    }
    // Bannière de tissu uni, à queue d'aronde, pendue contre une face de y1 à y0 (largeur l, centre u).
    function banniere(axe, f, s, u, y0, y1, l, e) {
      // à 0,26 m du mur : le relief des murs de pierre (habiller) avance jusqu'à 0,22 m
      const w = f + s * 0.26, P = (uu, yy) => (axe === 'x' ? [uu, yy, w] : [w, yy, uu]);
      matiereDe(g, 'metal', fer);
      pave(axe, f, s, u - l / 2 - 0.15, u + l / 2 + 0.15, y1 - 0.08, y1 + 0.02, 0.2, 0.32);
      for (const k of [-1, 1]) pave(axe, f, s, u + k * (l / 2 + 0.1) - 0.04, u + k * (l / 2 + 0.1) + 0.04, y1 - 0.06, y1, 0, 0.32);
      g.matiere('peinture'); g.emissif(0);
      const c = tissu[e], o = ourlet[e], pts = [P(u - l / 2, y1), P(u + l / 2, y1), P(u + l / 2, y0), P(u, y0 + l * 0.45), P(u - l / 2, y0)];
      const direct = axe === 'x' ? s > 0 : s < 0;
      const tris = direct ? [[0, 4, 3], [0, 3, 1], [1, 3, 2]] : [[0, 3, 4], [0, 1, 3], [1, 2, 3]];
      g.libre(pts, tris, [c, c, o, o, o]);
      plat(axe, f, s, u - l / 2, u + l / 2, y1 - 0.35, y1 - 0.08, 0.27, o);
    }
    // Lustre de fer : couronne, bougies, chaînes jusqu'au plafond.
    function lustre(x, y, z, r, plafond) {
      matiereDe(g, 'metal', fer);
      let prec = null;
      for (let i = 0; i <= 16; i++) {
        const a = i / 16 * Math.PI * 2, p = [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
        if (prec) g.segment(prec, p, 0.04, 0.04, 4);
        prec = p;
      }
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.segment([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [x, plafond, z], 0.02, 0.02, 3); }
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
        matiereDe(g, 'roche', [0.85, 0.8, 0.68]); g.pousser(); g.deplacer(cx, y, cz); g.cylindre(0.045, 0.04, 0.22, 5); g.depiler();
        peint(g, flamme, 1); g.pousser(); g.deplacer(cx, y + 0.22, cz); g.cone(0.03, 0.1, 4); g.depiler(); g.emissif(0);
      }
      g.lueur(x, y + 0.3, z, r * 2.6, 1, 0.72, 0.4, 0.16);
    }
    // Créneaux sur le pourtour d'un toit (rectangle, hauteur du toit y).
    function creneaux(x0, z0, x1, z1, y) {
      matiereDe(g, 'roche', pierreS);
      for (let x = x0 + 0.4; x < x1 - 0.5; x += 1.7) { boiteEn(g, x, y, z0, x + 0.85, y + 0.95, z0 + 0.5); boiteEn(g, x, y, z1 - 0.5, x + 0.85, y + 0.95, z1); }
      for (let z = z0 + 2.1; z < z1 - 2.1; z += 1.7) { boiteEn(g, x0, y, z, x0 + 0.5, y + 0.95, z + 0.85); boiteEn(g, x1 - 0.5, y, z, x1, y + 0.95, z + 0.85); }
    }

    // --- donjons (chacun à la couleur de son équipe : rouge au nord, bleu au sud) ------------------
    doubler(D, () => {
      creneaux(-10.4, -32.4, 10.4, -17.6, 10.6);
      // meurtrières et herse relevée de la porte, sur les faces extérieures
      const meurtriere = (axe, f, s, u) => {
        matiereDe(g, 'roche', [0.03, 0.03, 0.035]); pave(axe, f, s, u - 0.09, u + 0.09, 5.6, 7.4, 0, 0.25);
        matiereDe(g, 'roche', pierreS); pave(axe, f, s, u - 0.24, u + 0.24, 5.44, 5.6, 0, 0.29); pave(axe, f, s, u - 0.24, u + 0.24, 7.4, 7.56, 0, 0.29);
      };
      for (const u of [-7.5, -4.5, 4.5, 7.5]) meurtriere('x', -17.6, 1, u);
      for (const u of [-25, -21]) { meurtriere('z', -10.4, -1, u); meurtriere('z', 10.4, 1, u); }
      matiereDe(g, 'metal', fer);
      for (let x = -2.3; x <= 2.31; x += 0.46) pave('x', -17.6, 1, x - 0.045, x + 0.045, 4.22, 5.62, 0, 0.15);
      for (const y of [4.34, 4.96, 5.5]) pave('x', -17.6, 1, -2.45, 2.45, y, y + 0.12, 0, 0.19);
      // solives sous les galeries, corbeaux contre les murs
      matiereDe(g, 'roche', bois);
      for (let x = -8.4; x <= 8.5; x += 2.4) boiteEn(g, x - 0.12, 3.72, -31.6, x + 0.12, 4.0, -28);
      for (let z = -26.8; z <= -19; z += 2.4) { boiteEn(g, -9.6, 3.72, z - 0.12, -6.4, 4.0, z + 0.12); boiteEn(g, 6.4, 3.72, z - 0.12, 9.6, 4.0, z + 0.12); }
      matiereDe(g, 'roche', pierreS);
      for (const z of [-27.2, -22.4, -19]) { boiteEn(g, -9.6, 3.3, z - 0.2, -9.2, 4.0, z + 0.2); boiteEn(g, 9.2, 3.3, z - 0.2, 9.6, 4.0, z + 0.2); }
      // garde-corps et lustre du donjon ; planches des passerelles vers le chemin de ronde
      matiereDe(g, 'roche', boisClair); sol(-4, -28, 4, -27.7, 5.51, boisClair);
      lustre(0, 7.7, -25, 1.3, 10);
      g.matiere('roche'); g.emissif(0);
      for (let x = -25.5; x < -10.5; x += 1) { sol(x - 0.02, -31.5, x + 0.02, -28.5, 4.508, [0.12, 0.08, 0.05]); sol(-x - 0.02, -31.5, -x + 0.02, -28.5, 4.508, [0.12, 0.08, 0.05]); }
      for (let z = -31; z < -18.6; z += 0.8) { sol(-9.6, z - 0.02, -6.4, z + 0.02, 4.508, [0.12, 0.08, 0.05]); sol(6.4, z - 0.02, 9.6, z + 0.02, 4.508, [0.12, 0.08, 0.05]); }
      for (let x = -9.2; x < 9.4; x += 0.8) sol(x - 0.02, -31.6, x + 0.02, -28, 4.508, [0.12, 0.08, 0.05]);
    });
    // bannières et tapis, à la couleur de chaque équipe (le sud est le miroir du nord)
    for (let e = 0; e < 2; e++) {
      g.pousser(); if (e) g.tournerY(Math.PI);
      banniere('x', -17.6, 1, -6, 4.8, 9.6, 1.6, e); banniere('x', -17.6, 1, 6, 4.8, 9.6, 1.6, e);
      banniere('z', -10.4, -1, -21, 5.2, 9.6, 1.4, e); banniere('z', 10.4, 1, -21, 5.2, 9.6, 1.4, e);
      banniere('x', -9.6, 1, -9.3, 4.4, 9.4, 1.5, e); banniere('x', -9.6, 1, 9.3, 4.4, 9.4, 1.5, e);   // grande salle, côté de l'équipe
      banniere('x', -31.6, 1, -4.5, 5.2, 9.4, 1.8, e); banniere('x', -31.6, 1, 4.5, 5.2, 9.4, 1.8, e); // fond du donjon
      g.matiere('peinture'); g.emissif(0);
      sol(-1.2, -22.9, 1.2, -18.4, 0.008, ourlet[e]); sol(-1, -22.9, 1, -18.4, 0.012, tissu[e]);
      g.depiler();
    }
    // --- grande salle : toit à deux pans au-dessus de la voûte, charpente, lustres, chapiteaux -------
    g.matiere('roche'); g.emissif(0);
    const rc = [[-12.6, 10.6, -10.6], [12.6, 10.6, -10.6], [12.6, 14.2, 0], [-12.6, 14.2, 0], [12.6, 10.6, 10.6], [-12.6, 10.6, 10.6]];
    g.libre(rc, [[0, 2, 1], [0, 3, 2], [3, 4, 2], [3, 5, 4], [0, 5, 3], [1, 2, 4]], [ardoise, ardoise, [0.24, 0.23, 0.25], [0.24, 0.23, 0.25], ardoise, ardoise]);
    matiereDe(g, 'roche', bois);
    for (const z of [-7.5, -2.5, 2.5, 7.5]) {
      boiteEn(g, -11.6, 7.6, z - 0.18, 11.6, 7.95, z + 0.18);                              // entrait
      g.segment([-11.4, 7.9, z], [0, 9.95, z], 0.13, 0.13, 4); g.segment([11.4, 7.9, z], [0, 9.95, z], 0.13, 0.13, 4);
      boiteEn(g, -0.14, 7.95, z - 0.14, 0.14, 10, z + 0.14);                               // poinçon
      g.segment([0, 8.3, z], [-5.5, 7.95, z], 0.08, 0.08, 4); g.segment([0, 8.3, z], [5.5, 7.95, z], 0.08, 0.08, 4);
    }
    boiteEn(g, -11.6, 9.7, -0.2, 11.6, 10, 0.2);                                              // faîtière
    for (const x of [-6, 6]) for (const z of [-5.5, 5.5]) { matiereDe(g, 'roche', pierreS); boiteEn(g, x - 0.75, 9.4, z - 0.75, x + 0.75, 10, z + 0.75); boiteEn(g, x - 0.72, 0, z - 0.72, x + 0.72, 0.35, z + 0.72); }
    lustre(0, 7.7, -5, 1.4, 10); lustre(0, 7.7, 5, 1.4, 10);
    // fenêtres sur les douves : appuis et meneaux
    doubler(D, () => {
      matiereDe(g, 'roche', pierreS);
      boiteEn(g, -12.55, 1.66, -4.1, -11.45, 1.84, 4.1);
      boiteEn(g, -12.1, 1.8, -0.12, -11.9, 5.5, 0.12);
      torche('z', -12.4, -1, -7, 3.18);
      torche('x', -17.6, 1, -8, 3.38); torche('x', -17.6, 1, 8, 3.38);
      torche('z', -10.4, -1, -21.5, 3.18);
      torche('z', -30, 1, -12, 6.78); torche('z', -30, 1, -27, 6.78);
      torche('x', -38, 1, 0, 3.38);
    });
    // --- douves : fissures rougeoyantes des rives, braises qui flottent, planches des ponts-levis -----
    doubler(D, () => {
      g.matiere('peinture');
      for (const x of [-25.2, -21.5, -17.4, -15.2, 16.2, 19.5, 23.8, 27.2]) {
        const y1 = h.entre(-1.3, -0.6), l = h.entre(0.08, 0.16);
        g.emissif(1); plat('x', -4, 1, x - l, x + l, -1.62, y1, 0.24, lave);
        g.emissif(0.5); plat('x', -4, 1, x - l * 0.5, x + l * 0.5, y1, y1 + 0.35, 0.242, [1, 0.6, 0.3]);
      }
      g.emissif(0);
      for (const [x, z, r] of [[-26.5, 1.8, 0.4], [-17, -2.2, 0.35], [-14.9, -2.8, 0.28], [-21.5, 3.1, 0.3]]) rocher(g, x, -1.85, z, r, r * 0.55, r * 0.8, [0.12, 0.1, 0.1], 0.3);
      for (let i = 0; i < 5; i++) g.lueur(h.entre(-28, -13), -1.3, h.entre(-3, 3), 2.4, lave[0], lave[1], lave[2], 0.14);
      g.matiere('roche'); g.emissif(0);
      for (let z = -3.6; z < 3.7; z += 0.6) sol(-24, z - 0.025, -19, z + 0.025, 0.008, [0.1, 0.07, 0.045]);
      matiereDe(g, 'metal', fer); sol(-23.6, -4, -23.3, 4, 0.012, fer); sol(-19.7, -4, -19.4, 4, 0.012, fer);
      // chaînes du pont-levis, du bout du tablier aux corbeaux de la rive
      for (const x of [-24.2, -18.8]) g.segment([x, 1.0, 3.8], [x, 3.6, -4.2], 0.035, 0.035, 4);
      matiereDe(g, 'roche', pierreS);
      for (const x of [-24.2, -18.8]) boiteEn(g, x - 0.25, 3.4, -4.4, x + 0.25, 3.9, -4.0);
      for (const x of [-24.2, -18.8]) boiteEn(g, x - 0.2, 1, -4.4, x + 0.2, 3.4, -4.1);
    });
    // --- dallage des cours et de la grande salle ------------------------------------------------------
    g.matiere('roche'); g.emissif(0);
    doubler(D, () => {
      for (let x = -27; x <= 27.1; x += 3) sol(x - 0.03, -38, x + 0.03, -4.4, 0.006, joint);
      for (let z = -35; z <= -6; z += 3) sol(-30, z - 0.03, 30, z + 0.03, 0.006, joint);
    });
    for (let x = -10; x <= 10.1; x += 2.5) sol(x - 0.03, -9.6, x + 0.03, 9.6, 0.008, joint);
    // --- stalactites de la caverne -----------------------------------------------------------------
    matiereDe(g, 'roche', [0.27, 0.26, 0.27]);
    doubler(D, () => {
      for (let i = 0; i < 18; i++) {
        const x = h.entre(-29, 29), z = h.entre(-37, -1), l = h.entre(1.2, 2.6);
        if (Math.abs(x) < 13 && z > -11) continue;
        if (Math.abs(x) < 11.5 && z < -16.5 && z > -33.5) continue;
        g.pousser(); g.deplacer(x, 16.02, z); g.tournerX(Math.PI); g.cone(h.entre(0.25, 0.55), l, 6); g.depiler();
      }
    });
  };
