  // =============================================================================================
  // Vaisseau : ambiance (n° 18), décor (coque et ventre du vaisseau, nez et tuyères, pont de commandement et
  // ses pupitres, salle des machines et son réacteur, cabines de l'équipage, soute et son pont roulant,
  // coursives extérieures, garde-corps, hublots, feux de navigation, mâts) et espace qui défile
  // (MOUVANTS[2]) : étoiles qui filent de la proue vers la poupe, rochers qui passent au large, jets des
  // tuyères, éclats des feux de bout d'aile. Le vaisseau file vers −x (la proue est à l'ouest).
  // =============================================================================================
  AMBIANCES[18] = { // vaisseau en route : coque ivoire et bleu nuit, néons blanc-froid, feux de navigation
    neon: [0.82, 0.92, 1], energie: [0.55, 0.62, 1], neb1: [0.16, 0.2, 0.45], neb2: [0.4, 0.14, 0.36], nebForce: 0.45,
    cielHaut: [0.008, 0.01, 0.025], cielBas: [0.02, 0.025, 0.05], ambCiel: [0.4, 0.44, 0.55], ambSol: [0.22, 0.24, 0.3],
    astres: [[-0.7, -0.2, 0.68, 0.6, 2, [0.75, 0.6, 0.45], [0.9, 0.82, 0.7]], [0.4, 0.3, 0.86, 0.04, 1, [0.7, 0.7, 0.75], [0.35, 0.35, 0.4]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.vaisseau = { corps: true };
  // tuyères de la poupe : [hauteur, z, rayon] (les jets de MOUVANTS[2] en sortent)
  const TUYERES_VAISSEAU = [[-1.2, 0, 3.1], [-0.4, -6.4, 2.3], [-0.4, 6.4, 2.3]];

  DECORS.vaisseau = function (D) {
    const { g, h } = D, n = D.amb.neon, en = D.amb.energie;
    const ivoire = [0.84, 0.85, 0.88], acier = [0.32, 0.34, 0.38], acierSombre = [0.16, 0.17, 0.2];
    const jaune = [0.95, 0.72, 0.12], ambre = [1, 0.6, 0.25], vert = [0.25, 1, 0.45], rouge = [1, 0.22, 0.15];
    interieur(D, { toits: ['sombre'], murs: ['blanc'], lumiere: [0.86, 0.94, 1], tuyau: [0.3, 0.4, 0.62], ecran: [0.5, 0.85, 1] });

    // --- aides --------------------------------------------------------------------------------------
    // Pavé entre deux coins quelconques.
    const pave = (x0, y0, z0, x1, y1, z1) => boiteEn(g, Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1));
    // Point d'une face de mur : axe 'x' (mur le long de x, face à z = f) ou 'z' (face à x = f), d : écart.
    const pt = (axe, f, u, y, d) => (axe === 'x' ? [u, y, f + d] : [f + d, y, u]);
    const paveMur = (axe, f, u0, u1, y0, y1, d0, d1) => { const p = pt(axe, f, u0, y0, d0), q = pt(axe, f, u1, y1, d1); pave(p[0], p[1], p[2], q[0], q[1], q[2]); };
    // Rond plat parallèle à une face, à d de celle-ci, tourné vers s (+1 ou −1 le long de la normale du mur).
    function rond(axe, f, s, u, y, r, d, nf) {
      const l = [];
      for (let i = 0; i < (nf || 10); i++) { const a = i / (nf || 10) * Math.PI * 2; l.push(pt(axe, f, u + Math.cos(a) * r, y + Math.sin(a) * r, s * d)); }
      g.face(l, pt(axe, f, u, y, s * (d - 1)));
    }
    // Cadre de porte ou d'ouverture sur les deux faces d'un mur de 0,6 m (posts, linteau, appui, voyant).
    function cadre(axe, f, a0, a1, y0, y1, c) {
      for (const s of [-1, 1]) {
        const d0 = s * 0.3, d1 = s * 0.38;
        matiereDe(g, 'metal', acier);
        paveMur(axe, f, a0 - 0.22, a0, y0, y1 + 0.2, d0, d1);
        paveMur(axe, f, a1, a1 + 0.22, y0, y1 + 0.2, d0, d1);
        paveMur(axe, f, a0 - 0.22, a1 + 0.22, y1, y1 + 0.2, d0, d1);
        if (y0 > 0.1) paveMur(axe, f, a0 - 0.22, a1 + 0.22, y0 - 0.2, y0, d0, d1);
        peint(g, c, 1);
        paveMur(axe, f, a0 + 0.3, a1 - 0.3, y1 + 0.3, y1 + 0.38, d0, s * 0.34);
        g.emissif(0);
      }
    }
    // Plaque posée sur un sol (face vers le haut), un peu au-dessus pour ne pas scintiller.
    function plaque(pts, y) {
      const c = pts.reduce((a, p) => [a[0] + p[0] / pts.length, a[1] + p[1] / pts.length], [0, 0]);
      g.face(pts.map((p) => [p[0], y, p[1]]), [c[0], y - 1, c[1]]);
    }
    // Bande de danger jaune et sombre sur un sol (rayures en biais), rectangle x0..x1 × z0..z1.
    function danger(x0, z0, x1, z1, y) {
      peint(g, [0.08, 0.08, 0.09]);
      plaque([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y + 0.008);
      peint(g, jaune, 0.15);
      const p = z1 - z0;
      for (let x = x0; x + 0.35 + p <= x1 + 1e-6; x += 0.7) plaque([[x, z0], [x + 0.35, z0], [x + 0.35 + p, z1], [x + p, z1]], y + 0.014);
      g.emissif(0);
    }
    // Cercle de tube (anneau) dans le plan horizontal, ou tourné par la pile de repères.
    function anneau(r, rt, nf, cotes) {
      const l = [];
      for (let i = 0; i <= nf; i++) { const a = i / nf * Math.PI * 2; l.push([Math.cos(a) * r, 0, Math.sin(a) * r]); }
      g.tube(l, rt, cotes || 3);
    }

    // --- coque : ventre sous les ponts, nez à la proue, tuyères à la poupe --------------------------
    matiereDe(g, 'coque', ivoire);
    const ventre = [[-24, -1.62], [-20, -3.4], [-13, -5.6], [-5, -6.9], [5, -6.9], [13, -5.6], [20, -3.4], [24, -1.62]];
    g.pousser(); g.tournerY(Math.PI / 2); g.prisme(ventre, 88.6); g.depiler();
    boiteEn(g, -44.3, -1.62, -14.6, 44.3, -0.62, 14.6);
    // membrures du ventre
    matiereDe(g, 'metal', acier);
    for (let x = -42; x <= 42; x += 6) g.tube(ventre.map(([u, y]) => [x, y - 0.02, u]), 0.16, 4);
    // nez (demi-ellipsoïde tourné vers −x) : son dessus effleure le bas de la grande baie
    matiereDe(g, 'coque', ivoire);
    g.pousser(); g.deplacer(-44.3, -0.6, 0); g.tournerZ(-Math.PI / 2); g.ellipsoide(5.6, 9.5, 10.3, 18, 6, 0, 1); g.depiler();
    // poupe : carter des moteurs sous la baie arrière, tuyères évasées, cœur lumineux
    matiereDe(g, 'coque', [0.7, 0.72, 0.76]);
    boiteEn(g, 44.3, -6.2, -9.6, 47.6, 4.6, 9.6);
    for (const [yc, zc, r] of TUYERES_VAISSEAU) {
      matiereDe(g, 'metal', [0.26, 0.27, 0.3]);
      g.pousser(); g.deplacer(47.6, yc, zc); g.tournerZ(Math.PI / 2); g.cylindre(r * 0.82, r, 3.4, 18); g.depiler();
      matiereDe(g, 'metal', [0.5, 0.52, 0.56]);
      for (const k of [0.6, 2.2]) { g.pousser(); g.deplacer(47.6 + k, yc, zc); g.tournerZ(Math.PI / 2); g.cylindre(r * (0.86 + k * 0.05), r * (0.86 + k * 0.05), 0.3, 18); g.depiler(); }
      peint(g, [0.7, 0.85, 1], 1);
      g.pousser(); g.deplacer(48.4, yc, zc); g.tournerZ(Math.PI / 2); g.cylindre(r * 0.78, r * 0.78, 0.1, 18); g.depiler();
      g.lueur(49.5, yc, zc, r * 3.2, 0.55, 0.72, 1, 0.55);
      g.lueur(53, yc, zc, r * 2.4, 0.45, 0.6, 1, 0.3);
      g.emissif(0);
    }
    // feux de navigation en bout d'aile : vert à tribord (nord), rouge à bâbord (sud)
    for (const [zf, c] of [[-24.5, vert], [24.5, rouge]]) {
      for (const x of [-38, -19, 0, 19, 38]) {
        peint(g, c, 1);
        g.pousser(); g.deplacer(x, -1.1, zf); g.sphere(0.2, 6, 4); g.depiler();
        g.lueur(x, -1.1, zf, 1.8, c[0], c[1], c[2], 0.55);
      }
      g.emissif(0);
    }

    // --- les deux bases : pont de commandement (ouest, sg = −1) et salle des machines (est, sg = +1) --
    for (const sg of [-1, 1]) {
      const X = (v) => sg * v, eq = EQUIPES[sg < 0 ? 0 : 1];
      // bandes de l'équipe sur les murs intérieurs (au-dessus des portes)
      peint(g, eq, 0.9);
      for (const zf of [-9.7, 9.7]) pave(X(28.3), 4.2, zf, X(43.7), 4.36, zf - Math.sign(zf) * 0.03);
      pave(X(28.3), 4.2, -9.7, X(28.33), 4.36, 9.7);
      pave(X(43.7), 9.1, -9.7, X(43.67), 9.26, 9.7);
      g.emissif(0);
      // grande baie : cadre intérieur, meneaux, encadrement extérieur
      matiereDe(g, 'metal', acierSombre);
      pave(X(43.7), 4.75, -7.25, X(43.58), 5, 7.25);
      pave(X(43.7), 8.5, -7.25, X(43.58), 8.75, 7.25);
      for (const zf of [-7, 7]) pave(X(43.7), 4.75, zf, X(43.58), 8.75, zf + Math.sign(zf) * 0.25);
      for (const zm of [-3.5, 0, 3.5]) pave(X(43.72), 5, zm - 0.07, X(44.28), 8.5, zm + 0.07);
      pave(X(43.72), 6.72, -7, X(44.28), 6.82, 7);
      matiereDe(g, 'metal', acier);
      pave(X(44.3), 4.6, -7.5, X(44.45), 8.9, -7);
      pave(X(44.3), 4.6, 7, X(44.45), 8.9, 7.5);
      pave(X(44.3), 8.5, -7.5, X(44.45), 8.9, 7.5);
      // pupitres : écran de face, rangées de touches lumineuses sur le dessus
      for (const [z0, z1] of [[-6.5, -2.5], [2.5, 6.5]]) {
        matiereDe(g, 'metal', acierSombre);
        pave(X(41.6), 1.22, z0 + 0.15, X(41.56), 1.98, z1 - 0.15);
        const ce = sg < 0 ? [0.4, 0.8, 1] : ambre;
        peint(g, [ce[0] * 0.2, ce[1] * 0.2, ce[2] * 0.2], 0.9);
        pave(X(41.56), 1.28, z0 + 0.22, X(41.55), 1.92, z1 - 0.22);
        peint(g, ce, 1);
        for (let k = 0; k < 4; k++) {
          const yy = 1.38 + k * 0.14, l = h.entre(0.8, 3);
          pave(X(41.55), yy, z0 + 0.3, X(41.545), yy + 0.025, z0 + 0.3 + l);
        }
        pave(X(42.75), 2.1, z0 + 0.1, X(41.65), 2.115, z1 - 0.1);
        for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) {
          const c = (i + j) % 3 === 0 ? [1, 0.45, 0.3] : (j % 2 ? n : ce);
          peint(g, c, 1);
          const x = X(42.5 - i * 0.32), z = z0 + 0.4 + j * 0.46;
          plaque([[x - 0.07, z - 0.09], [x + 0.07, z - 0.09], [x + 0.07, z + 0.09], [x - 0.07, z + 0.09]], 2.125);
        }
        g.emissif(0);
      }
      // piliers : bagues (lumineuses sur le pont, bobines ambrées aux machines)
      for (const zp of [-5.5, 5.5]) for (let y = 1.6; y < 9.6; y += sg < 0 ? 2.6 : 1.3) {
        if (sg < 0) peint(g, n, 0.9); else peint(g, ambre, 0.85);
        pave(X(35) - 0.66, y, zp - 0.66, X(35) + 0.66, y + (sg < 0 ? 0.1 : 0.32), zp + 0.66);
      }
      g.emissif(0);
      // borne de commande : couvercle lumineux
      peint(g, eq, 0.8);
      pave(X(31.5), 1.3, -1.3, X(30.5), 1.315, 1.3);
      g.emissif(0);
      // schéma lumineux du vaisseau sur la cloison, entre les deux passages (vu de dessus, proue à gauche)
      const f = X(28.3), d = (k) => sg * k;
      matiereDe(g, 'metal', acierSombre);
      paveMur('z', f, -4.3, 4.3, 4.9, 8.1, 0, d(0.05));
      peint(g, [0.03, 0.07, 0.12], 0.8);
      paveMur('z', f, -4.15, 4.15, 5.02, 7.98, d(0.05), d(0.06));
      peint(g, n, 1);
      const sch = (l) => g.tube(l.map(([u, y]) => pt('z', f, u, y, d(0.075))), 0.022, 3);
      sch([[-3.7, 6.5], [-3, 7.2], [3, 7.2], [3.4, 6.9], [3.4, 6.1], [3, 5.8], [-3, 5.8], [-3.7, 6.5]]);
      sch([[-1.6, 7.2], [-0.8, 7.75], [1.6, 7.75], [2.2, 7.2]]);
      sch([[-1.6, 5.8], [-0.8, 5.25], [1.6, 5.25], [2.2, 5.8]]);
      for (const u of [-1.9, -0.7, 0.7, 1.9]) sch([[u, 5.8], [u, 7.2]]);
      peint(g, eq, 1);
      const ub = sg < 0 ? -2.6 : 2.6;
      paveMur('z', f, ub - 0.15, ub + 0.15, 6.35, 6.65, d(0.06), d(0.09));
      g.lueur(...pt('z', f, ub, 6.5, d(0.2)), 0.9, eq[0], eq[1], eq[2], 0.4);
      g.emissif(0);
      // cadres des portes (sas des flancs, passages de la cloison)

      for (const zf of [-10, 10]) cadre('x', zf, X(35.8) - 1.5, X(35.8) + 1.5, 0, 3.4, eq);
      for (const zc of [-7, 7]) cadre('z', X(28), zc - 1.5, zc + 1.5, 0, 3.4, n);
    }
    // pont de commandement : écrans tactiques sous la baie, carte holographique au plafond
    for (const [z0, z1] of [[-8.4, -4.6], [-1.7, 1.7], [4.6, 8.4]]) {
      matiereDe(g, 'metal', acierSombre);
      pave(-43.7, 2.15, z0 - 0.08, -43.64, 4.45, z1 + 0.08);
      peint(g, [0.04, 0.12, 0.2], 0.9);
      pave(-43.64, 2.22, z0, -43.63, 4.38, z1);
      peint(g, [0.3, 0.7, 1], 0.9);
      for (let y = 2.45; y < 4.3; y += 0.38) pave(-43.63, y, z0 + 0.05, -43.625, y + 0.015, z1 - 0.05);
      for (let z = z0 + 0.35; z < z1; z += 0.55) pave(-43.63, 2.26, z, -43.625, 4.34, z + 0.015);
      peint(g, [1, 0.5, 0.3], 1);
      for (let k = 0; k < 4; k++) { const z = h.entre(z0 + 0.3, z1 - 0.3), y = h.entre(2.5, 4.1); pave(-43.625, y - 0.05, z - 0.05, -43.615, y + 0.05, z + 0.05); }
      g.emissif(0);
    }
    matiereDe(g, 'metal', acier);
    g.pousser(); g.deplacer(-36, 9.1, 0); g.cylindre(0.45, 0.3, 0.9, 12); g.depiler();
    peint(g, en, 1);
    g.pousser(); g.deplacer(-36, 7.4, 0);
    anneau(1.05, 0.025, 20);
    g.pousser(); g.tournerX(Math.PI / 2); anneau(1.05, 0.02, 20); g.depiler();
    g.pousser(); g.tournerZ(0.9); g.tournerX(Math.PI / 2); anneau(1.05, 0.02, 20); g.depiler();
    g.pousser(); g.tournerX(0.35); anneau(1.6, 0.018, 24); g.depiler();
    g.sphere(0.38, 12, 8);
    g.depiler();
    for (let k = 0; k < 6; k++) { const a = k * 1.05, r = 1.6; g.pousser(); g.deplacer(-36 + Math.cos(a) * r, 7.4 + Math.sin(a) * r * 0.34, Math.sin(a) * r * 0.94); g.sphere(0.07, 5, 3); g.depiler(); }
    g.emissif(0);
    g.lueur(-36, 7.4, 0, 3.4, en[0], en[1], en[2], 0.35);
    // salle des machines : réacteur au plafond, cadrans sous la baie, gros tuyaux
    matiereDe(g, 'metal', acier);
    g.pousser(); g.deplacer(36, 6.1, 0); g.cylindre(0.35, 0.8, 0.4, 14); g.depiler();
    peint(g, ambre, 1);
    g.pousser(); g.deplacer(36, 6.5, 0); g.cylindre(0.5, 0.5, 3.5, 16); g.depiler();
    g.emissif(0);
    matiereDe(g, 'metal', [0.42, 0.44, 0.48]);
    for (const y of [6.7, 7.6, 8.5, 9.4]) { g.pousser(); g.deplacer(36, y, 0); anneau(0.95, 0.09, 16, 4); g.depiler(); }
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; g.segment([36 + Math.cos(a) * 0.95, 6.5, Math.sin(a) * 0.95], [36 + Math.cos(a) * 1.15, 10, Math.sin(a) * 1.15], 0.08, 0.08, 5); }
    g.lueur(36, 8, 0, 4, ambre[0], ambre[1], ambre[2], 0.4);
    for (let i = 0; i < 6; i++) for (const y of [2.6, 3.7]) {
      const z = -6.25 + i * 2.5;
      matiereDe(g, 'metal', acierSombre);
      rond('z', 43.7, -1, z, y, 0.34, 0.02, 10);
      peint(g, [0.95, 0.9, 0.75], 0.6);
      rond('z', 43.7, -1, z, y, 0.28, 0.035, 10);
      peint(g, [0.9, 0.2, 0.1], 0.8);
      const a = h.entre(-1.2, 1.2);
      g.pousser(); g.deplacer(43.655, y, z); g.tournerX(a); boiteEn(g, -0.01, -0.012, 0, 0.01, 0.012, 0.24); g.depiler();
      g.emissif(0);
    }
    matiereDe(g, 'metal', [0.36, 0.4, 0.46]);
    for (const zt of [-2.7, 2.7]) {
      g.tube([[28.3, 9.35, zt], [43.7, 9.35, zt]], 0.32, 10);
      matiereDe(g, 'metal', acierSombre);
      for (let x = 29.5; x < 43.5; x += 2.2) pave(x, 9.35 - 0.38, zt - 0.38, x + 0.2, 9.35 + 0.38, zt + 0.38);
      matiereDe(g, 'metal', [0.36, 0.4, 0.46]);
    }

    // --- quartiers, soute, coursives (tracés deux fois, la seconde tournée d'un demi-tour) ---------------
    doubler(D, () => {
      // cabines de l'équipage : portes, voyants, hublots, bandeaux lumineux
      for (const [x0, x1] of [[-26, -21.5], [-18.5, -14]]) {
        const c = (x0 + x1) / 2;
        for (const s of [-1, 1]) {
          const zf = s * 4;
          matiereDe(g, 'metal', acier);
          pave(c - 0.75, 0, zf, c + 0.75, 2.45, zf + s * 0.06);
          matiereDe(g, 'metal', [0.22, 0.25, 0.3]);
          pave(c - 0.6, 0, zf + s * 0.06, c + 0.6, 2.3, zf + s * 0.09);
          peint(g, [1, 0.85, 0.6], 0.75);
          pave(c - 0.35, 1.45, zf + s * 0.09, c + 0.35, 1.75, zf + s * 0.1);
          peint(g, n, 1);
          pave(c - 0.25, 2.55, zf, c + 0.25, 2.63, zf + s * 0.05);
          pave(x0 + 0.1, 3.3, zf, x1 - 0.1, 3.38, zf + s * 0.03);
          g.emissif(0);
          matiereDe(g, 'metal', acierSombre);
          pave(x0 + 0.5, 4.2, zf, x1 - 0.5, 4.6, zf + s * 0.03);
          matiereDe(g, 'metal', acier);
          for (const y of [4.27, 4.37, 4.47]) pave(x0 + 0.5, y, zf, x1 - 0.5, y + 0.04, zf + s * 0.05);
        }
        for (const [xf, s] of [[x0, -1], [x1, 1]]) {
          for (const z of [-2.2, 2.2]) {
            matiereDe(g, 'metal', acier);
            rond('z', xf, s, z, 1.7, 0.36, 0.02, 10);
            peint(g, [1, 0.84, 0.58], 0.7);
            rond('z', xf, s, z, 1.7, 0.27, 0.035, 10);
            g.emissif(0);
          }
          peint(g, n, 1);
          pave(xf, 3.3, -3.9, xf + s * 0.03, 3.38, 3.9);
          g.emissif(0);
        }
      }
      // soute : nervures et portes du conteneur, sangles de la caisse
      matiereDe(g, 'metal', [0.42, 0.2, 0.13]);
      for (let x = -8.7; x < -3.2; x += 0.45) for (const zf of [-5.5, -2.9]) pave(x - 0.05, 0.1, zf, x + 0.05, 2.5, zf + (zf < -4 ? -0.05 : 0.05));
      matiereDe(g, 'metal', acierSombre);
      for (const xf of [-9, -3]) {
        const s = xf < -6 ? -1 : 1;
        for (const z of [-5.1, -4.5, -3.9, -3.3]) pave(xf, 0.15, z - 0.04, xf + s * 0.06, 2.45, z + 0.04);
        for (const y of [0.6, 2]) pave(xf, y, -5.3, xf + s * 0.04, y + 0.1, -3.1);
      }
      peint(g, [0.12, 0.12, 0.13]);
      for (const x of [-10.1, -9.3]) { pave(x - 0.06, 0, -5.53, x + 0.06, 1.23, -4.07); }
      // soute : lignes jaunes sous le pont de chargement, bande de danger devant le sas
      peint(g, jaune, 0.2);
      plaque([[1.25, -7], [1.4, -7], [1.4, 7], [1.25, 7]], 0.012);
      g.emissif(0);
      danger(-1.5, -9.7, 1.5, -8.6, 0);
      // soute : nervures de la cloison, poutres, rails du pont roulant, chariot et crochet
      matiereDe(g, 'metal', acier);
      for (const z of [-9.4, -4.4, -1.4, 1.4, 4.4, 9.4]) pave(11.7, 0.1, z - 0.12, 11.52, 11.9, z + 0.12);
      for (const y of [6, 9.5]) pave(11.7, y, -9.7, 11.55, y + 0.3, 9.7);
      matiereDe(g, 'metal', acierSombre);
      pave(4, 11.55, -9.7, 4.5, 12, 9.7);
      matiereDe(g, 'metal', [0.75, 0.6, 0.15]);
      pave(-4.5, 11.15, 2.25, 4.5, 11.55, 2.75);
      matiereDe(g, 'metal', acierSombre);
      pave(1, 10.75, 2.1, 2, 11.15, 2.9);
      g.segment([1.5, 10.75, 2.5], [1.5, 9.95, 2.5], 0.03, 0.03, 4);
      matiereDe(g, 'metal', [0.75, 0.6, 0.15]);
      pave(1.2, 9.6, 2.25, 1.8, 9.95, 2.75);
      peint(g, n, 1);
      pave(4, 11.95, -10, 4.15, 12, 10);
      g.emissif(0);
      // soute : caisses rangées en haut du mur (au-dessus de la trappe), poutre d'appui
      matiereDe(g, 'metal', acier);
      pave(-11.7, 8.25, -9.7, 11.7, 8.45, -9.5);
      for (let x = -11.4; x < 11.2;) {
        const l = h.entre(0.9, 1.8), hh = h.entre(0.8, 1.6), c = [[0.62, 0.3, 0.16], [0.85, 0.66, 0.16], [0.4, 0.44, 0.5], [0.3, 0.42, 0.35]][Math.floor(h() * 4)];
        matiereDe(g, 'metal', c);
        pave(x, 8.45, -9.7, Math.min(x + l, 11.6), 8.45 + hh, -9.45);
        x += l + 0.12;
      }
      // soute et coursive : cadres du sas et de la trappe haute
      cadre('x', -10, -1.5, 1.5, 0, 3.4, n);
      for (const zc of [-7, 7]) cadre('z', -12, zc - 1.5, zc + 1.5, 0, 3.4, n);

      cadre('x', -10, -9, -5, 4.5, 7.7, jaune);
      // coursive : main courante sur le garde-corps, bandeau lumineux, bandes devant les sas
      matiereDe(g, 'metal', [0.6, 0.62, 0.66]);
      g.tube([[-40, 1.2, -14.45], [40, 1.2, -14.45]], 0.055, 6);
      for (let x = -39; x <= 39; x += 2.6) pave(x - 0.03, 1, -14.48, x + 0.03, 1.2, -14.42);
      peint(g, n, 1);
      pave(-40, 0.52, -14.3, 40, 0.6, -14.27);
      g.emissif(0);
      danger(-37.3, -11.5, -34.3, -10.3, 0);
      danger(-1.5, -11.5, 1.5, -10.3, 0);
      // coursive : hublots de la coque (quartiers et bases), hublots hauts de la soute
      for (let x = -39; x < -12.5; x += 2.2) {
        if (x > -38.2 && x < -33.4) continue;
        matiereDe(g, 'metal', acierSombre);
        rond('x', -10.3, -1, x, 6.6, 0.42, 0.02, 10);
        peint(g, x < -28 ? [0.55, 0.8, 1] : [1, 0.84, 0.58], 0.75);
        rond('x', -10.3, -1, x, 6.6, 0.32, 0.035, 10);
        g.emissif(0);
      }
      for (let x = -11; x < 11.5; x += 2.75) {
        if (x > -9.8 && x < -4.2) continue;
        matiereDe(g, 'metal', acierSombre);
        rond('x', -10.3, -1, x, 9.6, 0.5, 0.02, 10);
        peint(g, [1, 0.7, 0.4], 0.6);
        rond('x', -10.3, -1, x, 9.6, 0.38, 0.035, 10);

        g.emissif(0);
      }
      // aile : bourrelet du bord d'attaque, pods de manœuvre sous le bord
      matiereDe(g, 'metal', [0.6, 0.62, 0.66]);
      g.pousser(); g.deplacer(-40, -1.1, -24); g.tournerZ(Math.PI / 2); g.cylindre(0.5, 0.5, 80, 10); g.depiler();
      matiereDe(g, 'metal', acier);
      for (const x of [-29, -8, 13, 32]) pave(x - 0.8, -2.4, -24.3, x + 0.8, -1.6, -22.8);
      // mâts sur le toit de la soute, feu rouge au sommet
      matiereDe(g, 'metal', acier);
      g.pousser(); g.deplacer(8, 12.6, 0); g.cylindre(0.22, 0.12, 6.8, 8); g.depiler();
      for (const y of [15.2, 17.4]) pave(7.95, y, -1.3, 8.05, y + 0.08, 1.3);
      peint(g, rouge, 1);
      g.pousser(); g.deplacer(8, 19.45, 0); g.sphere(0.16, 6, 4); g.depiler();
      g.lueur(8, 19.45, 0, 1.6, rouge[0], rouge[1], rouge[2], 0.55);
      g.emissif(0);
      // toits : radiateurs au-dessus des quartiers, antenne et dôme sur les bases
      matiereDe(g, 'metal', [0.5, 0.52, 0.58]);
      for (let x = -27.2; x < -12.8; x += 0.9) pave(x - 0.04, 5.6, -8, x + 0.04, 7.2, 8);
      matiereDe(g, 'coque', ivoire);
      g.pousser(); g.deplacer(-36, 10.6, -5.5); g.ellipsoide(2.2, 1.4, 2.2, 14, 5, 0, 1); g.depiler();
    });
    // toit du pont de commandement : antenne parabolique (seule, à la proue)
    matiereDe(g, 'metal', [0.6, 0.62, 0.66]);
    g.pousser(); g.deplacer(-38, 10.6, 5); g.cylindre(0.15, 0.12, 1.6, 8);
    g.deplacer(0, 1.9, 0); g.tournerX(-0.6); g.ellipsoide(1.5, 0.3, 1.5, 14, 4, 0, 1); g.depiler();
  };

  // --- Espace qui défile ---------------------------------------------------------------------------
  let MODELES_VAISSEAU = null;
  function modelesVaisseau() {
    if (MODELES_VAISSEAU) return MODELES_VAISSEAU;
    const h = hasardDecor(1818), roches = [];
    for (let k = 0; k < 3; k++) {
      const g = M.geo();
      matiereDe(g, 'roche', [0.34 + h() * 0.08, 0.31, 0.3]);
      g.bruit(0.35);
      g.ellipsoide(h.entre(1.4, 2.4), h.entre(1, 1.6), h.entre(1.2, 2), 9, 6);
      g.bruit(0);
      roches.push(g.maillage());
    }
    MODELES_VAISSEAU = { roches };
    return MODELES_VAISSEAU;
  }
  MOUVANTS[2] = function (ar, e, t, dt) {
    const m = modelesVaisseau();
    // rochers qui passent au large (de la proue vers la poupe), loin des coursives
    for (let k = 0; k < 6; k++) {
      const x = ((t * (38 + k * 5) + k * 131) % 420) - 210, s = k % 2 ? 1 : -1;
      M.poser(m.roches[k % 3], x, -18 + k * 7.5, -(s * (46 + k * 11)), t * (0.15 + k * 0.06), 1 + k * 0.45);
    }
    if (dt <= 0) return;
    // étoiles qui filent : trains de points lancés devant la proue, le long des flancs (3 sur 4) ou au-dessus
    // du vaisseau (vus par la trappe de la soute), jamais à travers lui ; nombre proportionnel au temps écoulé
    // (même densité à 30 et à 60 images par seconde), 50 trains par seconde environ
    const nt = Math.floor(dt * 50 + Math.random());
    for (let i = 0; i < nt; i++) {
      const x = CAM.x - 60 - Math.random() * 70, cote = Math.random() < 0.75;
      const z = cote ? (Math.random() < 0.5 ? -1 : 1) * (34 + Math.random() * 46) : (Math.random() - 0.5) * 66;
      const y = cote ? -30 + Math.random() * 64 : 28 + Math.random() * 34;
      const v = 95 + Math.random() * 70, c = 0.75 + Math.random() * 0.25;
      for (let k = 0; k < 5; k++) M.particule(x - k * 1.8, y, -z, v, 0, 0, 1.7, 0.9 - k * 0.14, 0.3, c * 0.82, c * 0.9, c, 0.95 - k * 0.16, 0, 1);
    }

    // jets des tuyères
    if (Math.abs(CAM.x - 50) < 110) for (const [yc, zc, r] of TUYERES_VAISSEAU) if (Math.random() < 0.6) {
      const a = Math.random() * Math.PI * 2, q = Math.random() * r * 0.6;
      M.particule(51.2, yc + Math.cos(a) * q, -(zc + Math.sin(a) * q), 26 + Math.random() * 16, 0, 0, 0.55, r * 0.95, r * 0.2, 0.55, 0.72, 1, 0.45, 0, 1);
    }
    // éclats blancs des feux de bout d'aile
    if (Math.floor(t * 0.9) !== Math.floor((t - dt) * 0.9)) {
      for (const [x, z] of [[-40, -24.5], [40, -24.5], [-40, 24.5], [40, 24.5]]) M.particule(x, -1.1, -z, 0, 0, 0, 0.14, 1.8, 1.2, 1, 1, 1, 0.95, 0, 1);
    }
  };
