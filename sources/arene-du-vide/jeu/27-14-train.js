  // =============================================================================================
  // Train : ambiance (n° 19, crépuscule sur une planète désertique), décor du train (bogies, attelages,
  // blindage, fenêtres, sièges, conteneurs, rails) et paysage qui défile (MOUVANTS[1]) : ballast et
  // traverses, poteaux, rochers, seconde voie, mesas au loin, antennes radar qui tournent, poussière.
  // Le paysage glisse vers −x à VITESSE_TRAIN : le train roule vers +x.
  // =============================================================================================
  AMBIANCES[19] = {
    neon: [1, 0.7, 0.32], energie: [1, 0.55, 0.25], neb1: [0.45, 0.18, 0.3], neb2: [0.2, 0.1, 0.3], nebForce: 0.06,
    cielHaut: [0.1, 0.07, 0.24], cielBas: [0.95, 0.52, 0.34], brume: [0.86, 0.5, 0.36], densiteBrume: 0.0065,
    ambCiel: [0.62, 0.54, 0.66], ambSol: [0.6, 0.4, 0.28],
    astres: [[-0.62, 0.2, -0.76, 0.46, 2, [0.92, 0.74, 0.58], [0.62, 0.44, 0.36]], [0.42, 0.52, 0.74, 0.045, 1, [0.9, 0.86, 0.82], [0.5, 0.46, 0.46]], [0.1, 0.8, -0.6, 0.02, 1, [0.8, 0.8, 0.85], [0.4, 0.4, 0.45]]],
  };
  TEINTES_DECOR.train = { corps: true };
  const VITESSE_TRAIN = 34;                    // m/s du paysage
  const SOL_TRAIN = -3, RAIL_TRAIN = -2.36;   // sol du paysage et dessus des rails (repère de la simulation)

  DECORS.train = function (D) {
    const { g, A } = D, n = D.amb.neon;
    interieur(D, { sansTuyaux: true, toits: ['sombre'], murs: ['blanc', 'coque'], lumiere: [1, 0.86, 0.62], tuyau: [0.55, 0.32, 0.18], ecran: [1, 0.72, 0.32] });
    // rails des deux voies, jusqu'à l'horizon (les traverses défilent, les rails sont toujours pareils)
    matiereDe(g, 'metal', [0.55, 0.52, 0.5]);
    for (const zv of [0, -13]) for (const s of [-1.6, 1.6]) boiteEn(g, -420, RAIL_TRAIN - 0.16, zv + s - 0.08, 420, RAIL_TRAIN, zv + s + 0.08);
    // voitures (x0, x1, sorte) : 0 commandement, 1 wagon plat, 2 passagers
    const voitures = [[-39, -25, 0], [-23, -9, 1], [-7, 7, 2], [9, 23, 1], [25, 39, 0]];
    for (const [x0, x1, sorte] of voitures) {
      // bogies : châssis, roues sur les rails, ressorts
      for (const xb of [x0 + 2.6, x1 - 2.6]) {
        matiereDe(g, 'metal', [0.16, 0.16, 0.17]);
        boiteEn(g, xb - 1.7, -1.5, -1.9, xb + 1.7, -0.62, 1.9);
        for (const dx of [-0.95, 0.95]) for (const s of [-1.6, 1.6]) {
          matiereDe(g, 'metal', [0.22, 0.21, 0.2]);
          g.pousser(); g.deplacer(xb + dx, RAIL_TRAIN + 0.55, s + 0.12); g.tournerX(Math.PI / 2); g.cylindre(0.55, 0.55, 0.24, 18); g.depiler();
          matiereDe(g, 'metal', [0.6, 0.55, 0.5]);
          g.pousser(); g.deplacer(xb + dx, RAIL_TRAIN + 0.55, s + Math.sign(s) * 0.14); g.tournerX(Math.PI / 2); g.cylindre(0.2, 0.2, 0.06, 10); g.depiler();
        }
        matiereDe(g, 'metal', [0.5, 0.18, 0.1]);
        for (const s of [-1.75, 1.75]) for (const dx of [-0.4, 0.4]) { g.pousser(); g.deplacer(xb + dx, -1.45, s); g.cylindre(0.12, 0.12, 0.8, 8); g.depiler(); }
      }
      // jupe sous la caisse, entre les bogies
      matiereDe(g, 'coque', sorte === 0 ? [0.24, 0.25, 0.27] : [0.32, 0.33, 0.36]);
      for (const s of [-1, 1]) boiteEn(g, x0 + 4.6, -1.2, s * 3.0 - 0.1, x1 - 4.6, -0.6, s * 3.0 + 0.1);
      if (sorte === 0) {
        // blindage : plaques en relief sur les flancs, bande de l'équipe, feux de queue
        const eq = x0 < 0 ? EQUIPES[0] : EQUIPES[1], bout = x0 < 0 ? x0 : x1, sg = x0 < 0 ? -1 : 1;
        for (const s of [-1, 1]) {
          matiereDe(g, 'dalle', [0.3, 0.31, 0.33]);
          for (let x = x0 + 0.4; x < x1 - 1; x += 2.3) boiteEn(g, x, 0.25, s * 3.2 - 0.06, x + 2.1, 1.4, s * 3.2 + 0.06);
          peint(g, eq, 0.9);
          boiteEn(g, x0 + 0.2, 2.65, s * 3.2 - 0.04, x1 - 0.2, 2.8, s * 3.2 + 0.04);
          g.emissif(0);
        }
        peint(g, [1, 0.18, 0.12], 1);
        for (const s of [-2.4, 2.4]) { boiteEn(g, bout + sg * 0.15 - 0.06, 0.4, s - 0.25, bout + sg * 0.15 + 0.06, 0.75, s + 0.25); g.lueur(bout + sg * 0.3, 0.6, s, 1.4, 1, 0.2, 0.12, 0.4); }
        g.emissif(0);
        // salle du drapeau : bannières de l'équipe sur la cloison
        peint(g, [eq[0] * 0.6, eq[1] * 0.6, eq[2] * 0.6], 0.35);
        for (const s of [-2.3, 2.3]) boiteEn(g, bout - sg * 0.2 - 0.05, 0.6, s - 0.45, bout - sg * 0.2 + 0.05, 3.0, s + 0.45);
        g.emissif(0);
      }
      if (sorte === 2) {
        // cadres des fenêtres et porte-bagages
        matiereDe(g, 'metal', [0.2, 0.21, 0.24]);
        const fen = [[1, 2.4], [3.2, 4.6], [9.4, 10.8], [11.6, 13]];
        for (const s of [-1, 1]) for (const [a, b] of fen) {
          const xa = x0 + a, xb = x0 + b, zf = s * 3.2;
          boiteEn(g, xa - 0.08, 1.02, zf - 0.04, xb + 0.08, 1.1, zf + 0.04);
          boiteEn(g, xa - 0.08, 2.5, zf - 0.04, xb + 0.08, 2.58, zf + 0.04);
        }
        matiereDe(g, 'metal', [0.38, 0.36, 0.34]);
        for (const s of [-1, 1]) {
          boiteEn(g, x0 + 0.5, 2.62, s * 2.9 - s * 0.32 - 0.02, x0 + 5.6, 2.66, s * 2.9);
          boiteEn(g, x1 - 5.6, 2.62, s * 2.9 - s * 0.32 - 0.02, x1 - 0.5, 2.66, s * 2.9);
        }
        // bande de couleur extérieure et marchepieds éclairés
        peint(g, n, 0.85);
        for (const s of [-1, 1]) boiteEn(g, x0 + 0.1, 0.55, s * 3.2 - 0.03, x1 - 0.1, 0.65, s * 3.2 + 0.03);
        g.emissif(0);
      }
      if (sorte === 1) {
        // anneaux d'arrimage et chaînes le long des ridelles
        matiereDe(g, 'metal', [0.45, 0.42, 0.4]);
        for (let x = x0 + 1; x < x1; x += 2) for (const s of [-3.08, 3.08]) boiteEn(g, x - 0.05, 0.92, s - 0.05, x + 0.05, 1.02, s + 0.05);
      }
    }
    // conteneurs : nervures sur les flancs (dans le repère de la moitié x < 0, puis demi-tour)
    doubler(D, () => {
      for (const [x0, x1, z0, z1, h, c] of [[-21.4, -15.4, -2.9, -0.5, 2.6, [0.55, 0.24, 0.16]], [-15, -9.6, 0.5, 2.9, 2.6, [0.78, 0.6, 0.16]]]) {
        matiereDe(g, 'metal', [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8]);
        for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.45) for (const zf of [z0, z1]) boiteEn(g, x - 0.05, 0.1, zf - 0.04, x + 0.05, h - 0.1, zf + 0.04);
        matiereDe(g, 'metal', [0.2, 0.2, 0.22]);
        for (const xf of [x0, x1]) for (const zf of [z0 + 0.15, z1 - 0.15]) boiteEn(g, xf - 0.04, 0.1, zf - 0.06, xf + 0.04, h - 0.1, zf + 0.06);
      }
      // sangles des caisses du perchoir
      peint(g, [0.85, 0.6, 0.15], 0);
      for (const x of [-20.6, -19.6]) boiteEn(g, x - 0.06, 2.6, -2.96, x + 0.06, 3.82, -0.44);
      // attelages : barres et tampons sous les passerelles
      matiereDe(g, 'metal', [0.25, 0.24, 0.24]);
      for (const xc of [-24, -8]) {
        boiteEn(g, xc - 1.1, -1.05, -0.25, xc + 1.1, -0.6, 0.25);
        for (const s of [-1.9, 1.9]) for (const d of [-1, 1]) { g.pousser(); g.deplacer(xc + d * 0.75, -0.9, s); g.tournerZ(Math.PI / 2); g.cylindre(0.2, 0.24, 0.5, 10); g.depiler(); }
      }
      // mât du radar sur le toit de la base : échelons
      matiereDe(g, 'metal', [0.3, 0.31, 0.34]);
      for (let y = 4.6; y < 7.2; y += 0.5) boiteEn(g, -26.58, y, 2.26, -26.02, y + 0.05, 2.3);
    });
  };

  // --- Paysage qui défile ---------------------------------------------------------------------------
  const TRAIN_PROCHE = 48, TRAIN_LOIN = 240;
  let MODELES_TRAIN = null;
  function modelesTrain() {
    if (MODELES_TRAIN) return MODELES_TRAIN;
    const h = hasardDecor(4242);
    // tranche proche : sol, ballast, traverses des deux voies, poteaux, rochers, buissons secs
    let g = M.geo();
    g.pousser(); g.echelle(1, 1, -1);
    matiereDe(g, 'roche', [0.52, 0.3, 0.2]);
    boiteEn(g, 0, SOL_TRAIN - 0.4, -70, TRAIN_PROCHE, SOL_TRAIN, 70);
    for (const zv of [0, -13]) {
      matiereDe(g, 'roche', [0.36, 0.3, 0.28]);
      g.pousser(); g.deplacer(TRAIN_PROCHE / 2, SOL_TRAIN, zv); g.boite(TRAIN_PROCHE, 0.4, 4.6, 1, 0.75); g.depiler();
      matiereDe(g, 'beton', [0.42, 0.38, 0.35]);
      for (let x = 0.4; x < TRAIN_PROCHE; x += 0.8) boiteEn(g, x - 0.14, RAIL_TRAIN - 0.28, zv - 2.3, x + 0.14, RAIL_TRAIN - 0.16, zv + 2.3);
    }
    for (let x = 6; x < TRAIN_PROCHE; x += 24) {
      for (const zp of [6.5, -19]) {
        matiereDe(g, 'metal', [0.3, 0.29, 0.3]);
        g.pousser(); g.deplacer(x, SOL_TRAIN, zp); g.cylindre(0.18, 0.14, 9, 8); g.depiler();
        boiteEn(g, x - 0.1, SOL_TRAIN + 8.4, zp > 0 ? 4.6 : zp, x + 0.1, SOL_TRAIN + 8.6, zp > 0 ? zp : -15.6);
        peint(g, [1, 0.3, 0.15], 1);
        g.pousser(); g.deplacer(x, SOL_TRAIN + 9.05, zp); g.sphere(0.12, 6, 4); g.depiler();
        g.lueur(x, SOL_TRAIN + 9.05, zp, 1.2, 1, 0.3, 0.15, 0.5);
        g.emissif(0);
      }
    }
    for (let i = 0; i < 26; i++) {
      const x = h.entre(0, TRAIN_PROCHE), s = h() < 0.5 ? -1 : 1, z = s * h.entre(7.5, 60) + (s < 0 ? -10 : 0);
      if (Math.abs(z + 13) < 4) continue;
      const r = h.entre(0.4, 2.6);
      matiereDe(g, 'roche', [0.48 + h() * 0.1, 0.27, 0.18]);
      g.bruit(r * 0.25);
      g.pousser(); g.deplacer(x, SOL_TRAIN + r * 0.25, z); g.ellipsoide(r * h.entre(1, 1.8), r * 0.75, r, 8, 5, -0.3, 1); g.depiler();
      g.bruit(0);
    }
    matiereDe(g, 'os', [0.62, 0.5, 0.32]);
    for (let i = 0; i < 18; i++) {
      const x = h.entre(0, TRAIN_PROCHE), z = (h() < 0.5 ? -1 : 1) * h.entre(4, 40);
      if (Math.abs(z) < 4 || Math.abs(z + 13) < 4) continue;
      for (let k = 0; k < 5; k++) g.segment([x, SOL_TRAIN, z], [x + h.entre(-0.6, 0.6), SOL_TRAIN + h.entre(0.4, 1), z + h.entre(-0.6, 0.6)], 0.04, 0.01, 4);
    }
    g.depiler();
    const proche = g.maillage();
    // tranche lointaine : grandes mesas et collines, sol jusqu'à l'horizon
    g = M.geo();
    g.pousser(); g.echelle(1, 1, -1);
    matiereDe(g, 'roche', [0.55, 0.32, 0.22]);
    for (const s of [-1, 1]) boiteEn(g, 0, SOL_TRAIN - 0.5, s > 0 ? 70 : -600, TRAIN_LOIN, SOL_TRAIN - 0.02, s > 0 ? 600 : -70);
    for (let i = 0; i < 9; i++) {
      const x = h.entre(0, TRAIN_LOIN), s = h() < 0.5 ? -1 : 1, z = s * h.entre(120, 420), hm = h.entre(18, 70), r = h.entre(25, 70);
      matiereDe(g, 'roche', [0.6 + h() * 0.12, 0.3 + h() * 0.06, 0.2]);
      g.bruit(r * 0.06);
      g.pousser(); g.deplacer(x, SOL_TRAIN, z); g.cylindre(r * 1.15, r * 0.82, hm, 14); g.depiler();
      matiereDe(g, 'roche', [0.48, 0.25, 0.18]);
      g.pousser(); g.deplacer(x, SOL_TRAIN + hm, z); g.cylindre(r * 0.82, r * 0.7, 2.5, 14); g.depiler();
      g.bruit(0);
    }
    for (let i = 0; i < 14; i++) {
      const x = h.entre(0, TRAIN_LOIN), s = h() < 0.5 ? -1 : 1, z = s * h.entre(80, 300), r = h.entre(15, 45);
      matiereDe(g, 'roche', [0.56, 0.34, 0.24]);
      g.bruit(r * 0.08);
      g.pousser(); g.deplacer(x, SOL_TRAIN, z); g.ellipsoide(r * 1.6, r * 0.35, r, 10, 5, 0, 1); g.depiler();
      g.bruit(0);
    }
    g.depiler();
    const loin = g.maillage();
    // antenne radar (tourne sur son mât)
    g = M.geo();
    matiereDe(g, 'metal', [0.5, 0.52, 0.56]);
    g.cylindre(0.22, 0.16, 0.5, 10);
    g.pousser(); g.deplacer(0, 0.9, 0); g.tournerX(-0.35); g.ellipsoide(1.6, 0.35, 1.1, 16, 6, 0, 1); g.depiler();
    matiereDe(g, 'metal', [0.25, 0.26, 0.28]);
    g.segment([0, 0.5, 0], [0, 1.2, 1.2], 0.05);
    peint(g, [1, 0.72, 0.32], 1);
    g.pousser(); g.deplacer(0, 1.22, 1.2); g.sphere(0.09, 6, 4); g.depiler();
    g.lueur(0, 1.22, 1.2, 0.8, 1, 0.72, 0.32, 0.6);
    g.emissif(0);
    MODELES_TRAIN = { proche, loin, radar: g.maillage() };
    return MODELES_TRAIN;
  }
  MOUVANTS[1] = function (ar, e, t, dt) {
    const m = modelesTrain(), d = (t * VITESSE_TRAIN) % TRAIN_PROCHE, dl = (t * VITESSE_TRAIN) % TRAIN_LOIN;
    for (let k = -6; k <= 6; k++) M.poser(m.proche, k * TRAIN_PROCHE - d, 0, 0, 0, 1);
    for (let k = -3; k <= 2; k++) M.poser(m.loin, k * TRAIN_LOIN - dl, 0, 0, 0, 1);
    // antennes radar sur les mâts des voitures de commandement
    M.poser(m.radar, -26.3, 7.5, -2.55, t * 1.3, 1);
    M.poser(m.radar, 26.3, 7.5, 2.55, -t * 1.3 + 2, 1);
    if (dt <= 0) return;
    // poussière qui file le long du train, étincelles des roues
    for (let i = 0; i < 3; i++) {
      const x = CAM.x + 30 + Math.random() * 20, y = CAM.y - 2 + Math.random() * 6, z = CAM.z + (Math.random() - 0.5) * 24;
      M.particule(x, y, -z, -VITESSE_TRAIN * 1.4, 0, 0, 1.6, 0.05, 0.02, 0.95, 0.75, 0.55, 0.28, 0, 0);
    }
    if (Math.random() < 0.35) {
      const xr = [-36.4, -27.6, -20.4, -11.6, -4.4, 4.4, 11.6, 20.4, 27.6, 36.4][Math.floor(Math.random() * 10)] + (Math.random() < 0.5 ? -0.95 : 0.95);
      if (Math.abs(xr - CAM.x) < 40) M.particule(xr, RAIL_TRAIN + 0.05, -(Math.random() < 0.5 ? -1.6 : 1.6), -8 - Math.random() * 10, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, 0.35, 0.05, 0.01, 1, 0.7, 0.3, 0.9, 1, 1);
    }
  };
