  // =============================================================================================
  // Bastion : ambiance (n° 7) et décor (béton gris, bandes jaunes et noires, néons blancs froids,
  // gyrophares rouges autour des drapeaux ; fermes et pont roulant du hangar ; navette de transport ;
  // conteneurs ondulés ; conduit à nervures ; armoires de l'armurerie ; générateurs des baies).
  // =============================================================================================
  AMBIANCES[7] = { // base souterraine : béton nu, lumière froide de néon, alerte rouge
    neon: [0.86, 0.93, 1], energie: [1, 0.24, 0.14], neb1: [0.1, 0.11, 0.14], neb2: [0.22, 0.07, 0.05], nebForce: 0.2,
    cielHaut: [0.006, 0.007, 0.01], cielBas: [0.018, 0.018, 0.022], ambCiel: [0.5, 0.53, 0.58], ambSol: [0.3, 0.3, 0.31],
    astres: [[0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.bastion = { metalSous: [0.26, 0.27, 0.29] };
  DECORS.bastion = function (D) {
    const { g } = D, PI = Math.PI;
    const jaune = [0.92, 0.7, 0.1], noir = [0.07, 0.07, 0.08], rouge = [1, 0.16, 0.1], bleu = [0.4, 0.78, 1];
    interieur(D, { toits: ['sombre'], murs: ['beton'], lumiere: [0.86, 0.94, 1], tuyau: [0.8, 0.62, 0.12], ecran: [0.5, 0.85, 1], sansTuyaux: true });
    // bande de rayures jaunes et noires en biais, peinte au sol (dessus à y)
    const rayures = (x0, z0, x1, z1, y) => {
      const surX = x1 - x0 >= z1 - z0, L = surX ? x1 - x0 : z1 - z0, W = surX ? z1 - z0 : x1 - x0, d = Math.min(W, 0.6) * 0.6;
      peint(g, noir, 0); boiteEn(g, x0, y, z0, x1, y + 0.01, z1);
      peint(g, jaune, 0.08);
      for (let a = 0.05; a + 0.35 + d <= L - 0.05; a += 0.7) {
        const pts = [[a, 0.03], [a + 0.35, 0.03], [a + 0.35 + d, W - 0.03], [a + d, W - 0.03]]
          .map(([u, v]) => surX ? [x0 + u, y + 0.016, z0 + v] : [x0 + v, y + 0.016, z0 + u]);
        g.face(pts, [pts[0][0], y - 1, pts[0][2]]);
      }
      g.emissif(0);
    };
    // pavé découpé en tranches jaunes et noires le long de son plus grand côté (montants, linteaux)
    const zebre = (x0, y0, z0, x1, y1, z1, pas) => {
      const lx = x1 - x0, ly = y1 - y0, lz = z1 - z0, L = Math.max(lx, ly, lz), k = Math.max(1, Math.round(L / pas));
      for (let i = 0; i < k; i++) {
        peint(g, i % 2 ? noir : jaune, i % 2 ? 0 : 0.06);
        const a = i / k, b = (i + 1) / k;
        if (L === ly) boiteEn(g, x0, y0 + ly * a, z0, x1, y0 + ly * b, z1);
        else if (L === lx) boiteEn(g, x0 + lx * a, y0, z0, x0 + lx * b, y1, z1);
        else boiteEn(g, x0, y0, z0 + lz * a, x1, y1, z0 + lz * b);
      }
      g.emissif(0);
    };
    // gyrophare rouge collé à un mur (normale nx, nz) : patte, globe, lueur
    const gyro = (x, y, z, nx, nz) => {
      const cx = x + nx * 0.15, cz = z + nz * 0.15;
      matiereDe(g, 'metal', [0.2, 0.21, 0.23]);
      boiteEn(g, cx - 0.15, y - 0.12, cz - 0.15, cx + 0.15, y, cz + 0.15);
      peint(g, rouge, 1);
      g.pousser(); g.deplacer(cx, y, cz); g.cylindre(0.12, 0.08, 0.22, 10); g.depiler();
      g.emissif(0);
      g.lueur(cx, y + 0.12, cz, 1.7, rouge[0], rouge[1], rouge[2], 0.42);
    };
    // --- hangar : choses entières (centrées) -------------------------------------------------------
    // rails du pont roulant sous les fermes
    matiereDe(g, 'metal', [0.24, 0.25, 0.27]);
    for (const x of [-8.5, 8.5]) boiteEn(g, x - 0.18, 10.2, -13.6, x + 0.18, 10.45, 13.6);
    // grand plafonnier circulaire au-dessus de la navette, suspendu par quatre tiges
    matiereDe(g, 'metal', [0.18, 0.19, 0.21]);
    g.pousser(); g.deplacer(0, 10.9, 0); g.cylindre(1.45, 1.3, 0.3, 20); g.depiler();
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.segment([x * 1.1, 11.2, z * 1.1], [x * 1.1, 12, z * 1.1], 0.04, 0.04, 4);
    peint(g, [0.9, 0.96, 1], 1);
    g.pousser(); g.deplacer(0, 10.88, 0); g.cylindre(1.2, 1.2, 0.02, 20); g.depiler();
    g.emissif(0);
    g.lueur(0, 10.7, 0, 4, 0.85, 0.93, 1, 0.3);
    // aire d'atterrissage : cercle de tirets jaunes autour de la navette, axes blancs vers les baies
    peint(g, jaune, 0.06);
    for (let i = 0; i < 48; i += 2) {
      const a = (i + 0.5) / 48 * PI * 2;
      g.pousser(); g.deplacer(Math.cos(a) * 9.7, 0.008, Math.sin(a) * 9.7); g.tournerY(-a); g.boite(0.18, 0.012, 0.9); g.depiler();
    }
    peint(g, [0.78, 0.8, 0.82], 0.04);
    for (let x = 10.2; x < 19.4; x += 1.6) { boiteEn(g, x, 0, -0.09, x + 0.9, 0.012, 0.09); boiteEn(g, -x - 0.9, 0, -0.09, -x, 0.012, 0.09); }
    g.emissif(0);
    doubler(D, () => {
      // fermes du plafond (membrures et treillis)
      matiereDe(g, 'metal', [0.2, 0.21, 0.23]);
      for (const zc of [-10.5, -3.5]) {
        boiteEn(g, -19.7, 11.75, zc - 0.14, 19.7, 12, zc + 0.14);
        boiteEn(g, -19.7, 10.5, zc - 0.12, 19.7, 10.72, zc + 0.12);
        for (let x = -19.5; x < 19.4; x += 2.6) {
          g.segment([x, 10.7, zc], [x + 1.3, 11.75, zc], 0.06, 0.06, 4);
          g.segment([x + 1.3, 11.75, zc], [x + 2.6, 10.7, zc], 0.06, 0.06, 4);
        }
      }
      // pont roulant, chariot, câble et crochet (au-dessus de toute portée)
      matiereDe(g, 'metal', [0.75, 0.56, 0.1]);
      boiteEn(g, -8.8, 9.75, -6.85, 8.8, 10.2, -6.15);
      zebre(-8.8, 9.75, -6.87, -7.6, 10.2, -6.13, 0.3);
      matiereDe(g, 'metal', [0.22, 0.23, 0.25]);
      boiteEn(g, -2.7, 9.35, -6.95, -1.3, 9.75, -6.05);
      g.segment([-2, 9.35, -6.5], [-2, 8.35, -6.5], 0.035, 0.035, 4);
      boiteEn(g, -2.3, 7.95, -6.65, -1.7, 8.35, -6.35);
      // lampes suspendues des côtés
      matiereDe(g, 'metal', [0.18, 0.19, 0.21]);
      g.segment([-12, 11.1, -8], [-12, 12, -8], 0.04, 0.04, 4);
      g.pousser(); g.deplacer(-12, 10.75, -8); g.cylindre(0.7, 0.28, 0.38, 12); g.depiler();
      peint(g, [0.9, 0.96, 1], 1);
      g.pousser(); g.deplacer(-12, 10.73, -8); g.cylindre(0.6, 0.6, 0.02, 12); g.depiler();
      g.emissif(0);
      g.lueur(-12, 10.55, -8, 2.6, 0.85, 0.93, 1, 0.3);
      // pilastres de béton des murs du hangar, pieds rayés
      for (const x of [-13, -8.5, 8.5, 13]) {
        matiereDe(g, 'beton', [0.4, 0.4, 0.42]);
        boiteEn(g, x - 0.45, 0, -13.7, x + 0.45, 12, -13.45);
        zebre(x - 0.47, 0, -13.47, x + 0.47, 1.2, -13.43, 0.3);
      }
      for (const z of [-10, 10]) {
        matiereDe(g, 'beton', [0.4, 0.4, 0.42]);
        boiteEn(g, 19.45, 0, z - 0.45, 19.7, 12, z + 0.45);
        zebre(19.43, 0, z - 0.47, 19.47, 1.2, z + 0.47, 0.3);
      }
      // grande porte côté hangar : montants et linteau rayés, gyrophares, seuil peint
      zebre(-4.75, 0, -13.7, -4.05, 6.3, -13.45, 0.45);
      zebre(4.05, 0, -13.7, 4.75, 6.3, -13.45, 0.45);
      zebre(-4.75, 6, -13.7, 4.75, 6.7, -13.45, 0.6);
      gyro(-4.4, 7.05, -13.7, 0, 1); gyro(4.4, 7.05, -13.7, 0, 1);
      rayures(-3.9, -13.7, 3.9, -12.9, 0);
      rayures(16, -13.7, 19.4, -13.1, 0);
      rayures(19.3, -5, 20.3, 5, 0);
      // --- navette -------------------------------------------------------------------------------
      // flanc (face extérieure z = −2,6) : bande rayée au pied, vitrages des postes de pilotage, chevrons
      for (let i = 0; i < 26; i++) { peint(g, i % 2 ? noir : jaune, i % 2 ? 0 : 0.05); boiteEn(g, -6.5 + i * 0.5, 0.3, -2.63, -6 + i * 0.5, 0.7, -2.6); }
      for (const x0 of [-6.6, 4.6]) {
        matiereDe(g, 'metal', [0.12, 0.13, 0.15]);
        boiteEn(g, x0 - 0.08, 2.67, -2.65, x0 + 2.08, 3.63, -2.6);
        peint(g, bleu, 0.6);
        boiteEn(g, x0, 2.75, -2.67, x0 + 2, 3.55, -2.64);
      }
      g.lueur(5.6, 3.15, -2.9, 1.6, bleu[0], bleu[1], bleu[2], 0.2);
      peint(g, [0.85, 0.16, 0.1], 0.15);
      for (const y of [2.7, 3.15]) { g.pousser(); g.deplacer(0, y, -2.615); g.prisme([[-0.7, 0], [0, 0.32], [0.7, 0], [0.7, 0.16], [0, 0.48], [-0.7, 0.16]], 0.03); g.depiler(); }
      // bord du toit rayé
      for (let i = 0; i < 28; i++) { peint(g, i % 2 ? noir : jaune, 0); boiteEn(g, -7 + i * 0.5, 3.95, -2.83, -6.5 + i * 0.5, 4.25, -2.8); }
      // soute : banquettes le long des flancs, rampe lumineuse au plafond
      matiereDe(g, 'metal', [0.16, 0.17, 0.19]);
      boiteEn(g, -5.4, 0.5, -2, 5.4, 0.95, -1.78);
      boiteEn(g, -5.4, 1.3, -2, 5.4, 1.75, -1.92);
      peint(g, [1, 0.62, 0.25], 1);
      boiteEn(g, -5.5, 3.82, -0.12, 5.5, 3.9, 0.12);
      g.emissif(0);
      g.lueur(0, 3.4, 0, 2.6, 1, 0.62, 0.25, 0.22);
      // nacelles : tuyères aux deux bouts, feux de position
      for (const s of [-1, 1]) {
        matiereDe(g, 'metal', [0.22, 0.24, 0.27]);
        g.pousser(); g.deplacer(s * 2.4, 0.55, -8.5); g.tournerZ(s * PI / 2); g.cylindre(0.42, 0.5, 0.28, 12); g.depiler();
        peint(g, bleu, 1);
        g.pousser(); g.deplacer(s * 2.67, 0.55, -8.5); g.tournerZ(s * PI / 2); g.cylindre(0.33, 0.33, 0.015, 12); g.depiler();
        g.emissif(0);
        g.lueur(s * 2.9, 0.55, -8.5, 1.4, bleu[0], bleu[1], bleu[2], 0.35);
      }
      // mâts sous le bout de l'aile, posés sur la nacelle
      matiereDe(g, 'metal', [0.18, 0.19, 0.21]);
      for (const x of [-2.05, 2.05]) boiteEn(g, x - 0.14, 1.1, -7.9, x + 0.14, 2.1, -7.7);
      // capot au-dessus de la rampe de soute (l'autre bout par la symétrie), bandeau lumineux et feux de bout
      matiereDe(g, 'coque', [0.29, 0.32, 0.37]);
      g.prisme([[7.2, 3.9], [8.8, 3.7], [8.8, 3.86], [7.2, 4.3]], 5.4);
      peint(g, [0.9, 0.95, 1], 1); boiteEn(g, 8.3, 3.69, -2.2, 8.75, 3.71, 2.2);
      peint(g, [1, 0.2, 0.15], 1); boiteEn(g, 8.7, 3.72, -2.75, 8.85, 3.86, -2.6);
      peint(g, [0.3, 1, 0.45], 1); boiteEn(g, 8.7, 3.72, 2.6, 8.85, 3.86, 2.75);
      g.emissif(0);
      g.lueur(8.6, 3.45, 0, 2.2, 0.85, 0.92, 1, 0.18);
      peint(g, [1, 0.2, 0.15], 1); boiteEn(g, -1.9, 0.75, -9.23, -1.5, 0.95, -9.2);
      peint(g, [0.3, 1, 0.45], 1); boiteEn(g, 1.5, 0.75, -9.23, 1.9, 0.95, -9.2);
      g.emissif(0);
      // --- conteneurs ondulés ----------------------------------------------------------------------
      for (const [x0, c] of [[-15.5, [0.46, 0.22, 0.14]], [10, [0.28, 0.34, 0.4]]]) {
        matiereDe(g, 'metal', c);
        for (let x = x0 + 0.3; x < x0 + 5.3; x += 0.45) { boiteEn(g, x, 0.08, -7.24, x + 0.14, 2.4, -7.2); boiteEn(g, x, 0.08, -4.8, x + 0.14, 2.4, -4.76); }
      }
      // --- couloirs ---------------------------------------------------------------------------------
      // flèches peintes au sol de la grande porte, vers le hangar
      peint(g, jaune, 0.06);
      for (const z of [-22.8, -16.4]) {
        g.face([[-1.2, 0.012, z - 0.6], [-1.2, 0.012, z - 0.1], [0, 0.012, z + 0.8], [0, 0.012, z + 0.3]], [0, -1, z]);
        g.face([[1.2, 0.012, z - 0.6], [0, 0.012, z + 0.3], [0, 0.012, z + 0.8], [1.2, 0.012, z - 0.1]], [0, -1, z]);
      }
      g.emissif(0);
      // conduit : cadres de nervures
      matiereDe(g, 'metal', [0.28, 0.3, 0.33]);
      for (const z of [-22.5, -19, -15.5]) {
        boiteEn(g, -19.4, 4.5, z - 0.1, -19.18, 8.1, z + 0.1);
        boiteEn(g, -16.22, 4.5, z - 0.1, -16, 8.1, z + 0.1);
        boiteEn(g, -19.4, 7.88, z - 0.1, -16, 8.1, z + 0.1);
      }
      // --- base : hall, salle du drapeau, armurerie --------------------------------------------------
      gyro(-3.6, 5.4, -24.3, 0, -1); gyro(3.6, 5.4, -24.3, 0, -1);
      rayures(16.2, -25, 19.2, -24.3, 0);
      rayures(-3, -25.2, 3, -24.3, 0);
      // hall : bandes de danger au pied des murs, pilastres rayés du mur des couloirs
      const bandeMur = (surX, f, sg, a0, a1, y0, y1) => {
        const P = (a, y, d) => surX ? [a, y, f + sg * d] : [f + sg * d, y, a], dd = P(a0, y0, -0.3), k = (y1 - y0) * 0.6;
        peint(g, noir, 0); g.face([P(a0, y0, 0.012), P(a1, y0, 0.012), P(a1, y1, 0.012), P(a0, y1, 0.012)], dd);
        peint(g, jaune, 0.06);
        for (let a = a0 + 0.05; a + 0.35 + k <= a1 - 0.05; a += 0.7) g.face([P(a, y0 + 0.03, 0.018), P(a + 0.35, y0 + 0.03, 0.018), P(a + 0.35 + k, y1 - 0.03, 0.018), P(a + k, y1 - 0.03, 0.018)], dd);
        g.emissif(0);
      };
      bandeMur(true, -24.3, -1, -15.7, -3.3, 0.15, 0.75); bandeMur(true, -24.3, -1, 3.3, 15.7, 0.15, 0.75);
      bandeMur(true, -41.7, 1, -16.9, -8.6, 0.15, 0.75);
      bandeMur(false, -19.7, 1, -38.8, -24.6, 0.15, 0.75); bandeMur(false, 19.7, -1, -34.8, -24.6, 0.15, 0.75);
      for (const x of [-12.5, -8.5, 8.5, 12.5]) {
        matiereDe(g, 'beton', [0.4, 0.4, 0.42]);
        boiteEn(g, x - 0.3, 1.2, -24.52, x + 0.3, 9.95, -24.3);
        zebre(x - 0.32, 0, -24.54, x + 0.32, 1.2, -24.3, 0.4);
      }
      // salle du drapeau : gyrophares, lames rouges au mur du fond, carré rayé autour du drapeau
      gyro(-4.5, 8.4, -41.7, 0, 1); gyro(4.5, 8.4, -41.7, 0, 1);
      gyro(-7.7, 8.4, -34, 1, 0); gyro(7.7, 8.4, -34, -1, 0);
      peint(g, [0.9, 0.12, 0.08], 0.9);
      for (let x = -2; x <= 2; x += 1) boiteEn(g, x - 0.12, 6.3, -41.7, x + 0.12, 9.6, -41.66);
      g.emissif(0);
      g.lueur(0, 8, -41.3, 4, 1, 0.15, 0.1, 0.22);
      rayures(-2.4, -40.4, 2.4, -40, 4.5); rayures(-2.4, -36, 2.4, -35.6, 4.5);
      rayures(-2.4, -40, -2, -36, 4.5); rayures(2, -40, 2.4, -36, 4.5);
      // armurerie : armoires vert armée contre le mur du fond, voyants
      for (let x = 9; x < 17.6; x += 0.9) {
        matiereDe(g, 'coque', [0.26, 0.3, 0.22]);
        boiteEn(g, x, 0, -41.7, x + 0.82, 2.2, -41.44);
        peint(g, i2c(x), 1);
        boiteEn(g, x + 0.62, 1.5, -41.45, x + 0.7, 1.58, -41.42);
      }
      g.emissif(0);
      // baie : réservoirs contre le mur du fond, cerclages lumineux, câbles vers le plafond
      for (const z of [-3.8, 3.8]) {
        matiereDe(g, 'metal', [0.3, 0.32, 0.35]);
        g.pousser(); g.deplacer(26.95, 0, z); g.cylindre(0.5, 0.5, 3.6, 12); g.depiler();
        peint(g, bleu, 1);
        for (const y of [1.1, 2.6]) { g.pousser(); g.deplacer(26.95, y, z); g.cylindre(0.53, 0.53, 0.1, 12); g.depiler(); }
        g.emissif(0);
        matiereDe(g, 'metal', [0.12, 0.12, 0.14]);
        g.segment([26.85, 3.6, z], [26.85, 4.6, z], 0.08, 0.08, 5);
        g.lueur(26.5, 1.9, z, 1.8, bleu[0], bleu[1], bleu[2], 0.25);
      }
      // générateur : grille d'aération et écran
      matiereDe(g, 'metal', [0.1, 0.11, 0.12]);
      for (let y = 0.3; y < 1.2; y += 0.2) boiteEn(g, 25.37, y, -1.8, 25.4, y + 0.08, -0.3);
      peint(g, bleu, 0.9);
      boiteEn(g, 25.37, 0.45, 0.3, 25.4, 1.15, 1.8);
      g.emissif(0);
    });
    // voyant vert ou orange d'une armoire, selon sa place
    function i2c(x) { return Math.round(x * 10) % 3 ? [0.3, 1, 0.45] : [1, 0.55, 0.15]; }
  };
