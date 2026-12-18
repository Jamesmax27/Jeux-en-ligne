  // =============================================================================================
  // Scène 3D : moteur (window.ADV_GL, rendu/gl.js), arènes bâties à partir des solides de la simulation,
  // décor (néons, poutres, lampes), tremplins, portails, bonus, drapeaux, zones, pilotes, arme, boules.
  // Tout est construit en mètres dans le repère de la simulation, sous un miroir z → −z.
  // =============================================================================================
  const CANVAS = $('vue');
  let M = null;                        // moteur 3D (null : pas de WebGL2, le jeu reste jouable sans image)
  const CAM = { x: 0, y: 2, z: 0, l: 0, t: 0, fov: 75, secousse: 0 };
  const QUALITE = { niveau: 2, auto: true, mesures: [], echelle: 1, dernierChangement: 0 };

  function creerMoteur() {
    if (M || !window.ADV_GL) return M;
    const voulu = P.op.qualite >= 0 ? P.op.qualite : (TACTILE ? 1 : 2);
    try { M = window.ADV_GL.creer(CANVAS, { qualite: voulu }); } catch (e) { M = null; }
    if (!M) return null;
    QUALITE.auto = P.op.qualite < 0;
    QUALITE.niveau = M.qualite(M.logiciel ? 0 : voulu);
    if (M.logiciel) QUALITE.echelle = 0.6;
    redimensionner();
    return M;
  }
  function redimensionner() {
    if (!M) return;
    const dpr = Math.min(window.devicePixelRatio || 1, TACTILE ? 2 : 1.5) * QUALITE.echelle;
    M.redimensionner(innerWidth, innerHeight, dpr);
  }
  window.addEventListener('resize', redimensionner);
  // Qualité automatique : on baisse quand les images sont trop lentes (moyenne sur 2 s).
  function mesurerImage(dt) {
    if (!M || !QUALITE.auto || window.JEL_APERCU || window.JEL_AFFICHE) return;
    QUALITE.mesures.push(dt);
    if (QUALITE.mesures.length < 120) return;
    let s = 0;
    for (const x of QUALITE.mesures) s += x;
    const moy = s / QUALITE.mesures.length;
    QUALITE.mesures.length = 0;
    if (moy > 0.026) {
      if (QUALITE.niveau > 0) QUALITE.niveau = M.qualite(QUALITE.niveau - 1);
      else if (QUALITE.echelle > 0.55) { QUALITE.echelle -= 0.15; redimensionner(); }
    }
  }

  // --- Matières des solides (indices de MATIERES dans la simulation) -----------------------------
  // [matière du moteur, couleur sRGB, partie lumineuse]
  function matieres(accent) {
    return [
      ['roche', [0.33, 0.29, 0.28], 0],      // roche
      ['metal', [0.6, 0.64, 0.7], 0],         // métal
      ['metal', [0.3, 0.34, 0.38], 0],        // grille
      ['metal', [0.44, 0.48, 0.54], 0],       // acier
      ['roche', [0.66, 0.62, 0.56], 0],       // pierre
      ['cristal', [0.6, 0.8, 0.95], 0.04],    // glace
      ['cristal', [0.42, 0.72, 1.0], 0.35],   // cristal
      ['peinture', [0.29, 0.32, 0.37], 0],    // coque
      ['cristal', [0.32, 0.5, 0.6], 0.08],    // verre
      ['peinture', accent, 0.85],             // énergie
      ['beton', [0.5, 0.5, 0.53], 0],         // béton
      ['metal', [0.92, 0.72, 0.32], 0],       // or
    ];
  }

  // --- Ambiances des six arènes (ciel, lumière, couleur des néons) -------------------------------
  // astres : [x, y, z (repère de la simulation), rayon apparent, sorte, couleur 1, couleur 2]
  const AMBIANCES = [
    { // 0 forge : astéroïde de roche rouge, noyau en fusion, géante orange
      neon: [1, 0.55, 0.2], energie: [1, 0.42, 0.12], neb1: [0.6, 0.18, 0.08], neb2: [0.3, 0.08, 0.32], nebForce: 0.45,
      cielHaut: [0.02, 0.015, 0.03], cielBas: [0.08, 0.04, 0.06], ambCiel: [0.36, 0.34, 0.44], ambSol: [0.34, 0.2, 0.14],
      astres: [[-0.62, 0.28, -0.74, 0.42, 0, [0.85, 0.48, 0.22], [0.45, 0.2, 0.12]], [0.5, 0.45, 0.6, 0.05, 1, [0.6, 0.55, 0.5], [0.3, 0.26, 0.26]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
    },
    { // 1 station : station en ruine au-dessus d'une planète bleue
      neon: [0.3, 0.9, 1], energie: [0.35, 0.85, 1], neb1: [0.1, 0.25, 0.55], neb2: [0.35, 0.12, 0.5], nebForce: 0.5,
      cielHaut: [0.012, 0.018, 0.04], cielBas: [0.04, 0.06, 0.11], ambCiel: [0.34, 0.4, 0.55], ambSol: [0.2, 0.28, 0.4],
      astres: [[0.15, -0.55, -0.82, 1.05, 0, [0.22, 0.45, 0.85], [0.75, 0.85, 0.95]], [-0.55, 0.5, 0.67, 0.04, 1, [0.7, 0.7, 0.72], [0.35, 0.35, 0.4]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
    },
    { // 2 temple flottant : nébuleuse violette, planète à anneaux dorée
      neon: [1, 0.78, 0.35], energie: [0.8, 0.55, 1], neb1: [0.55, 0.15, 0.6], neb2: [0.15, 0.25, 0.6], nebForce: 0.75,
      cielHaut: [0.02, 0.012, 0.035], cielBas: [0.09, 0.05, 0.12], ambCiel: [0.42, 0.36, 0.52], ambSol: [0.3, 0.24, 0.3],
      astres: [[0.55, 0.35, 0.76, 0.32, 2, [0.85, 0.68, 0.42], [0.55, 0.4, 0.3]], [-0.7, 0.2, -0.68, 0.06, 1, [0.62, 0.5, 0.7], [0.3, 0.24, 0.36]], [-0.2, 0.7, 0.68, 0.025, 1, [0.8, 0.8, 0.85], [0.4, 0.4, 0.45]]],
    },
    { // 3 anneau de glace : planète gelée à anneaux, lumière froide
      neon: [0.55, 0.9, 1], energie: [0.5, 0.85, 1], neb1: [0.25, 0.45, 0.7], neb2: [0.6, 0.75, 0.9], nebForce: 0.35,
      cielHaut: [0.01, 0.015, 0.03], cielBas: [0.05, 0.07, 0.1], ambCiel: [0.42, 0.5, 0.62], ambSol: [0.36, 0.42, 0.5],
      astres: [[-0.45, 0.25, 0.86, 0.6, 2, [0.72, 0.86, 0.95], [0.4, 0.55, 0.7]], [0.6, 0.55, -0.58, 0.035, 1, [0.75, 0.78, 0.8], [0.4, 0.42, 0.46]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
    },
    { // 4 vaisseau éventré : nébuleuse rouge sombre, lune fendue
      neon: [1, 0.25, 0.22], energie: [1, 0.3, 0.2], neb1: [0.6, 0.08, 0.08], neb2: [0.2, 0.05, 0.25], nebForce: 0.6,
      cielHaut: [0.015, 0.008, 0.012], cielBas: [0.07, 0.025, 0.035], ambCiel: [0.42, 0.38, 0.46], ambSol: [0.38, 0.25, 0.25],
      astres: [[0.3, 0.4, -0.87, 0.2, 1, [0.62, 0.45, 0.42], [0.28, 0.18, 0.18]], [-0.6, -0.2, 0.77, 0.5, 0, [0.5, 0.2, 0.25], [0.8, 0.45, 0.35]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
    },
    { // 5 plateformes au-dessus d'une géante gazeuse : la planète emplit le bas du ciel
      neon: [0.3, 1, 0.75], energie: [0.3, 1, 0.8], neb1: [0.2, 0.4, 0.5], neb2: [0.5, 0.3, 0.15], nebForce: 0.4,
      cielHaut: [0.01, 0.012, 0.025], cielBas: [0.06, 0.05, 0.05], ambCiel: [0.38, 0.4, 0.5], ambSol: [0.5, 0.36, 0.24],
      astres: [[0.05, -1, 0.12, 2.2, 0, [0.88, 0.64, 0.4], [0.55, 0.32, 0.2]], [-0.5, 0.6, -0.62, 0.045, 1, [0.7, 0.66, 0.62], [0.36, 0.33, 0.32]], [0.6, 0.3, 0.74, 0.02, 1, [0.6, 0.7, 0.8], [0.3, 0.35, 0.4]]],
    },
  ];

  // --- Construction d'une arène -----------------------------------------------------------------
  const ARENES_3D = {};
  function boiteEn(g, x0, y0, z0, x1, y1, z1) {
    g.pousser(); g.deplacer((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.boite(x1 - x0, y1 - y0, z1 - z0); g.depiler();
  }
  function construireArene(id) {
    if (ARENES_3D[id]) return ARENES_3D[id];
    const A = O.arene(id), num = O.NOMS_ARENES ? O.NOMS_ARENES.indexOf(id) : 0;
    const amb = AMBIANCES[(A.ambiance && A.ambiance.ciel) | 0] || AMBIANCES[0];
    const MAT = matieres(amb.energie);
    const NOMS_M = O.MATIERES;
    const g = M.geo();
    g.pousser(); g.echelle(1, 1, -1);
    let ymin = 1e9, ymax = -1e9;
    for (const s of A.S) {
      const m = MAT[s.m] || MAT[1];
      g.matiere(m[0]); g.couleur(m[1][0], m[1][1], m[1][2]); g.emissif(m[2]);
      if (s.r) {
        // rampe : dessus incliné (h0 côté bas de l'axe, h1 côté haut)
        const ax = s.r === 1;
        const hA = s.h0, hB = s.h1, y0 = s.y0;
        const pts = ax
          ? [[s.x0, y0, s.z0], [s.x1, y0, s.z0], [s.x1, y0, s.z1], [s.x0, y0, s.z1], [s.x0, hA, s.z0], [s.x1, hB, s.z0], [s.x1, hB, s.z1], [s.x0, hA, s.z1]]
          : [[s.x0, y0, s.z0], [s.x1, y0, s.z0], [s.x1, y0, s.z1], [s.x0, y0, s.z1], [s.x0, hA, s.z0], [s.x1, hA, s.z0], [s.x1, hB, s.z1], [s.x0, hB, s.z1]];
        g._emettre(pts, [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]);
        // rambardes lumineuses le long de la rampe
        g.matiere('peinture'); g.couleur(amb.neon[0], amb.neon[1], amb.neon[2]); g.emissif(1);
        const L = ax ? s.x1 - s.x0 : s.z1 - s.z0, W = ax ? s.z1 - s.z0 : s.x1 - s.x0;
        if (L > 2 && W > 1.2) {
          const n = Math.max(2, Math.round(L / 1.2));
          for (let i = 0; i < n; i++) {
            const k = (i + 0.5) / n, h = hA + (hB - hA) * k;
            if (ax) { const x = s.x0 + L * k; boiteEn(g, x - 0.12, h, s.z0 - 0.01, x + 0.12, h + 0.03, s.z0 + 0.05); boiteEn(g, x - 0.12, h, s.z1 - 0.05, x + 0.12, h + 0.03, s.z1 + 0.01); }
            else { const z = s.z0 + L * k; boiteEn(g, s.x0 - 0.01, h, z - 0.12, s.x0 + 0.05, h + 0.03, z + 0.12); boiteEn(g, s.x1 - 0.05, h, z - 0.12, s.x1 + 0.01, h + 0.03, z + 0.12); }
          }
        }
      } else {
        boiteEn(g, s.x0, s.y0, s.z0, s.x1, s.y1, s.z1);
        decorerBloc(g, s, NOMS_M[s.m], amb);
      }
      g.emissif(0);
      if (s.y0 < ymin) ymin = s.y0;
      if (s.y1 > ymax) ymax = s.y1;
    }
    // lampes du décor : un globe lumineux et son halo
    for (const l of A.lum) {
      g.matiere('peinture'); g.couleur(l[3], l[4], l[5]); g.emissif(1);
      g.pousser(); g.deplacer(l[0], l[1], l[2]); g.sphere(0.14, 8, 5); g.depiler();
      g.lueur(l[0], l[1], l[2], 1.6, l[3], l[4], l[5], 0.55);
      g.emissif(0);
    }
    // tremplins : socle, anneau lumineux, chevrons vers la cible
    for (const p of A.pads) {
      g.matiere('metal'); g.couleur(0.3, 0.33, 0.38);
      g.pousser(); g.deplacer(p.x, p.y - 0.06, p.z); g.cylindre(1.15, 1.05, 0.12, 20); g.depiler();
      g.matiere('peinture'); g.couleur(amb.neon[0], amb.neon[1], amb.neon[2]); g.emissif(1);
      g.pousser(); g.deplacer(p.x, p.y + 0.04, p.z); g.cylindre(0.95, 0.95, 0.03, 24); g.depiler();
      const l = Math.atan2(p.tx - p.x, -(p.tz - p.z));
      for (let i = 0; i < 3; i++) {
        // tournerY(π − l) : l'avant local (+z) devient la direction (sin l, −cos l) du repère de la simulation
        g.pousser(); g.deplacer(p.x, p.y + 0.08, p.z); g.tournerY(Math.PI - l); g.deplacer(0, 0, 0.45 - i * 0.38); g.tournerX(-Math.PI / 2);
        g.prisme([[-0.42, 0], [0, 0.3], [0.42, 0], [0.42, -0.12], [0, 0.16], [-0.42, -0.12]], 0.03);
        g.depiler();
      }
      g.lueur(p.x, p.y + 0.3, p.z, 2.4, amb.neon[0], amb.neon[1], amb.neon[2], 0.35);
      g.emissif(0);
    }
    // portails : arche à l'entrée, marque discrète à la sortie
    for (const t of A.teles) {
      g.matiere('metal'); g.couleur(0.36, 0.38, 0.44);
      g.pousser(); g.deplacer(t.x, t.y - 0.05, t.z); g.cylindre(1.25, 1.2, 0.1, 20); g.depiler();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4;
        g.pousser(); g.deplacer(t.x + Math.cos(a) * 1.08, t.y, t.z + Math.sin(a) * 1.08); g.cylindre(0.07, 0.05, 2.3, 6); g.depiler();
      }
      g.pousser(); g.deplacer(t.x, t.y + 2.3, t.z); g.cylindre(1.18, 1.18, 0.12, 20); g.depiler();
      g.matiere('peinture'); g.couleur(0.75, 0.45, 1); g.emissif(1);
      g.pousser(); g.deplacer(t.x, t.y + 0.02, t.z); g.cylindre(0.98, 0.98, 0.03, 24); g.depiler();
      g.lueur(t.x, t.y + 1.1, t.z, 3.2, 0.75, 0.45, 1, 0.3);
      g.couleur(0.55, 0.35, 0.85); g.emissif(0.6);
      g.pousser(); g.deplacer(t.ax, t.dy + 0.015, t.az); g.cylindre(0.7, 0.7, 0.02, 16); g.depiler();
      g.emissif(0);
    }
    // socles des bonus
    for (const ob of A.obj) {
      g.matiere('metal'); g.couleur(0.28, 0.3, 0.35);
      g.pousser(); g.deplacer(ob.x, ob.y, ob.z); g.cylindre(0.55, 0.45, 0.14, 14); g.depiler();
      g.matiere('peinture'); g.couleur(amb.neon[0] * 0.8, amb.neon[1] * 0.8, amb.neon[2] * 0.8); g.emissif(0.8);
      g.pousser(); g.deplacer(ob.x, ob.y + 0.14, ob.z); g.cylindre(0.4, 0.4, 0.02, 14); g.depiler();
      g.emissif(0);
    }
    // bases des drapeaux et anneaux des zones
    for (let i = 0; i < A.drap.length; i++) {
      const d = A.drap[i], c = EQUIPES[i & 1];
      g.matiere('metal'); g.couleur(0.32, 0.34, 0.4);
      g.pousser(); g.deplacer(d.x, d.y, d.z); g.cylindre(1.5, 1.4, 0.1, 20); g.depiler();
      g.matiere('peinture'); g.couleur(c[0], c[1], c[2]); g.emissif(0.9);
      g.pousser(); g.deplacer(d.x, d.y + 0.1, d.z); g.cylindre(1.35, 1.35, 0.02, 24); g.depiler();
      g.emissif(0);
    }
    // décor sans collision (jeu/25-decor.js)
    tracerDecor(g, A, amb, A.id);
    g.depiler();
    const triangles = g.triangles();
    const fixe = g.maillage();
    const ar = {
      A, amb, fixe, triangles, boite: [-A.borne - 6, Math.max(A.vide, ymin) - 2, -A.borne - 6, A.borne + 6, ymax + 6, A.borne + 6], num,
      lampes: A.lum.map((l) => ({ x: l[0], y: l[1], z: l[2], r: l[3], v: l[4], b: l[5], p: l[6] })),
    };
    ARENES_3D[id] = ar;
    return ar;
  }

  // Décor d'un bloc : bandes de néon au bord des plateformes, bande lumineuse sur les grands murs,
  // poutres sous les dalles fines, nervures des grilles. Tout est calculé à partir de la forme du bloc.
  function decorerBloc(g, s, nom, amb) {
    const lx = s.x1 - s.x0, ly = s.y1 - s.y0, lz = s.z1 - s.z0, n = amb.neon;
    const pierre = nom === 'roche' || nom === 'pierre';
    if (ly <= 1.6 && lx * lz >= 6 && !pierre) {
      g.matiere('peinture'); g.couleur(n[0], n[1], n[2]); g.emissif(1);
      const y = s.y1 - 0.06;
      boiteEn(g, s.x0 - 0.02, y, s.z0 - 0.03, s.x1 + 0.02, y + 0.05, s.z0 + 0.02);
      boiteEn(g, s.x0 - 0.02, y, s.z1 - 0.02, s.x1 + 0.02, y + 0.05, s.z1 + 0.03);
      boiteEn(g, s.x0 - 0.03, y, s.z0, s.x0 + 0.02, y + 0.05, s.z1);
      boiteEn(g, s.x1 - 0.02, y, s.z0, s.x1 + 0.03, y + 0.05, s.z1);
      g.emissif(0);
    }
    if (ly >= 2.6 && (lx >= 5 || lz >= 5) && !pierre) {
      g.matiere('peinture'); g.couleur(n[0], n[1], n[2]); g.emissif(1);
      const y = s.y1 - 0.5;
      if (lx >= lz) {
        boiteEn(g, s.x0 + 0.3, y, s.z0 - 0.03, s.x1 - 0.3, y + 0.08, s.z0);
        boiteEn(g, s.x0 + 0.3, y, s.z1, s.x1 - 0.3, y + 0.08, s.z1 + 0.03);
      } else {
        boiteEn(g, s.x0 - 0.03, y, s.z0 + 0.3, s.x0, y + 0.08, s.z1 - 0.3);
        boiteEn(g, s.x1, y, s.z0 + 0.3, s.x1 + 0.03, y + 0.08, s.z1 - 0.3);
      }
      g.emissif(0);
      // panneaux en relief sur les grands murs de métal
      if (nom === 'metal' || nom === 'coque' || nom === 'acier') {
        g.matiere('metal'); g.couleur(0.38, 0.41, 0.46);
        const pas = 2.4;
        if (lx >= lz) for (let x = s.x0 + 1.2; x < s.x1 - 0.8; x += pas) { boiteEn(g, x - 0.06, s.y0 + 0.2, s.z0 - 0.05, x + 0.06, s.y1 - 0.9, s.z0); boiteEn(g, x - 0.06, s.y0 + 0.2, s.z1, x + 0.06, s.y1 - 0.9, s.z1 + 0.05); }
        else for (let z = s.z0 + 1.2; z < s.z1 - 0.8; z += pas) { boiteEn(g, s.x0 - 0.05, s.y0 + 0.2, z - 0.06, s.x0, s.y1 - 0.9, z + 0.06); boiteEn(g, s.x1, s.y0 + 0.2, z - 0.06, s.x1 + 0.05, s.y1 - 0.9, z + 0.06); }
      }
    }
    if (ly <= 0.6 && lx * lz >= 8 && !pierre) {
      // poutres sous la dalle
      g.matiere('metal'); g.couleur(0.26, 0.28, 0.32);
      if (lx >= lz) { boiteEn(g, s.x0 + 0.2, s.y0 - 0.35, s.z0 + lz * 0.25 - 0.1, s.x1 - 0.2, s.y0, s.z0 + lz * 0.25 + 0.1); boiteEn(g, s.x0 + 0.2, s.y0 - 0.35, s.z1 - lz * 0.25 - 0.1, s.x1 - 0.2, s.y0, s.z1 - lz * 0.25 + 0.1); }
      else { boiteEn(g, s.x0 + lx * 0.25 - 0.1, s.y0 - 0.35, s.z0 + 0.2, s.x0 + lx * 0.25 + 0.1, s.y0, s.z1 - 0.2); boiteEn(g, s.x1 - lx * 0.25 - 0.1, s.y0 - 0.35, s.z0 + 0.2, s.x1 - lx * 0.25 + 0.1, s.y0, s.z1 - 0.2); }
    }
    if (nom === 'grille' && lx * lz <= 260) {
      // nervures sur le dessus
      g.matiere('metal'); g.couleur(0.2, 0.22, 0.25);
      if (lx >= lz) for (let x = s.x0 + 0.5; x < s.x1; x += 1) boiteEn(g, x - 0.03, s.y1, s.z0 + 0.05, x + 0.03, s.y1 + 0.015, s.z1 - 0.05);
      else for (let z = s.z0 + 0.5; z < s.z1; z += 1) boiteEn(g, s.x0 + 0.05, s.y1, z - 0.03, s.x1 - 0.05, s.y1 + 0.015, z + 0.03);
    }
    if (pierre && lx * lz >= 30 && ly >= 1) {
      // quelques blocs éboulés au pied des grands rochers
      g.matiere('roche'); g.couleur(0.3, 0.27, 0.26); g.bruit(0.06);
      const k = Math.abs(Math.round(s.x0 * 7 + s.z0 * 13)) % 4;
      for (let i = 0; i < 2; i++) {
        const x = i ? s.x0 + 0.4 : s.x1 - 0.4, z = (i + k) % 2 ? s.z0 + 0.4 : s.z1 - 0.4, r = 0.35 + 0.1 * k;
        g.pousser(); g.deplacer(x, s.y1 + r * 0.4, z); g.ellipsoide(r, r * 0.7, r * 0.9, 6, 4); g.depiler();
      }
      g.bruit(0);
    }
  }

  // --- Modèles -------------------------------------------------------------------------------
  const MODELES = { pilotes: {}, boules: {}, objets: {}, drapeaux: [], arme: null, zone: null, colonne: null, eclat: null };
  function cle(c) { return Math.round(c[0] * 255) + '-' + Math.round(c[1] * 255) + '-' + Math.round(c[2] * 255); }
  // Pilote en combinaison spatiale, regarde vers +z, pieds à y = 0 (1,8 m). Jambes animées par la marche.
  function modelePilote(c) {
    const k = cle(c);
    if (MODELES.pilotes[k]) return MODELES.pilotes[k];
    const g = M.geo(), sombre = [0.13, 0.14, 0.17], gris = [0.4, 0.43, 0.48], clair = [0.82, 0.84, 0.88];
    const vif = [Math.min(1, c[0] * 1.2 + 0.15), Math.min(1, c[1] * 1.2 + 0.15), Math.min(1, c[2] * 1.2 + 0.15)];
    g.matiere('peinture'); g.lisser(30);
    g.symetrie((s) => {
      g.patte([0.13, 0.98, 0], [0.13, 0.02, 0], s > 0 ? 0 : Math.PI, 0.6, 0.5);
      g.couleur(gris[0], gris[1], gris[2]); g.pousser(); g.deplacer(0.13, 0.72, 0); g.boite(0.17, 0.5, 0.2); g.depiler();
      g.couleur(c[0], c[1], c[2]); g.pousser(); g.deplacer(0.13, 0.3, 0.01); g.boite(0.16, 0.44, 0.19); g.depiler();
      g.couleur(sombre[0], sombre[1], sombre[2]); g.pousser(); g.deplacer(0.13, 0.06, 0.04); g.boite(0.18, 0.12, 0.3); g.depiler();
      g.fixe();
    });
    g.couleur(gris[0], gris[1], gris[2]); g.pousser(); g.deplacer(0, 1.03, 0); g.boite(0.38, 0.2, 0.24); g.depiler();
    g.couleur(c[0], c[1], c[2]); g.pousser(); g.deplacer(0, 1.31, 0); g.boite(0.48, 0.44, 0.27, 0.9, 0.9); g.depiler();
    g.matiere('metal'); g.couleur(clair[0], clair[1], clair[2]); g.pousser(); g.deplacer(0, 1.34, 0.12); g.boite(0.34, 0.3, 0.07, 0.85, 1); g.depiler();
    g.matiere('peinture'); g.couleur(vif[0], vif[1], vif[2]); g.emissif(1);
    g.pousser(); g.deplacer(0, 1.2, 0.152); g.boite(0.3, 0.03, 0.02); g.depiler();
    g.emissif(0);
    // sac à dos et ses tuyères
    g.couleur(sombre[0], sombre[1], sombre[2]); g.pousser(); g.deplacer(0, 1.33, -0.21); g.boite(0.36, 0.42, 0.17); g.depiler();
    g.symetrie(() => {
      g.matiere('metal'); g.couleur(gris[0], gris[1], gris[2]);
      g.pousser(); g.deplacer(0.1, 1.02, -0.24); g.cylindre(0.05, 0.065, 0.12, 8); g.depiler();
      g.matiere('peinture'); g.couleur(vif[0], vif[1], vif[2]); g.emissif(1);
      g.pousser(); g.deplacer(0.1, 1.0, -0.24); g.cylindre(0.04, 0.04, 0.02, 8); g.depiler();
      g.emissif(0);
      // épaules et bras qui tiennent l'arme devant
      g.couleur(gris[0], gris[1], gris[2]); g.pousser(); g.deplacer(0.29, 1.47, 0); g.ellipsoide(0.12, 0.09, 0.13, 8, 5); g.depiler();
      g.couleur(c[0], c[1], c[2]); g.segment([0.29, 1.43, 0.02], [0.25, 1.2, 0.2], 0.065, 0.055, 7);
      g.couleur(gris[0], gris[1], gris[2]); g.segment([0.25, 1.2, 0.2], [0.11, 1.24, 0.4], 0.055, 0.05, 7);
      g.couleur(sombre[0], sombre[1], sombre[2]); g.pousser(); g.deplacer(0.1, 1.24, 0.42); g.sphere(0.055, 6, 4); g.depiler();
    });
    // arme tenue
    g.matiere('metal'); g.couleur(0.2, 0.21, 0.24); g.pousser(); g.deplacer(0.05, 1.27, 0.48); g.boite(0.08, 0.11, 0.62); g.depiler();
    g.matiere('peinture'); g.couleur(0.4, 0.95, 1); g.emissif(1); g.pousser(); g.deplacer(0.05, 1.33, 0.48); g.boite(0.03, 0.02, 0.4); g.depiler(); g.emissif(0);
    // casque et visière
    g.matiere('peinture'); g.couleur(gris[0], gris[1], gris[2]); g.pousser(); g.deplacer(0, 1.53, 0); g.cylindre(0.09, 0.1, 0.06, 8); g.depiler();
    g.couleur(clair[0], clair[1], clair[2]); g.pousser(); g.deplacer(0, 1.67, 0); g.ellipsoide(0.155, 0.17, 0.165, 10, 7); g.depiler();
    g.couleur(c[0], c[1], c[2]); g.pousser(); g.deplacer(0, 1.73, -0.02); g.ellipsoide(0.13, 0.08, 0.15, 8, 4, 0, 1); g.depiler();
    g.matiere('cristal'); g.couleur(vif[0] * 0.6 + 0.3, vif[1] * 0.6 + 0.3, vif[2] * 0.6 + 0.35); g.emissif(0.7);
    g.pousser(); g.deplacer(0, 1.665, 0.11); g.boite(0.22, 0.085, 0.08, 0.9, 0.7); g.depiler();
    g.emissif(0); g.matiere('metal'); g.couleur(0.5, 0.52, 0.56);
    g.segment([0.09, 1.78, -0.06], [0.11, 1.98, -0.12], 0.008, 0.006, 4);
    g.lueur(0, 1.67, 0.17, 0.22, vif[0], vif[1], vif[2], 0.35);
    const m = g.maillage();
    MODELES.pilotes[k] = m;
    return m;
  }
  // Arme vue à la première personne (repère de la caméra : x à droite, y en haut, z devant).
  function modeleArme() {
    if (MODELES.arme) return MODELES.arme;
    const g = M.geo();
    g.matiere('metal'); g.couleur(0.18, 0.19, 0.22);
    g.pousser(); g.deplacer(0, 0, 0.12); g.boite(0.075, 0.095, 0.44, 0.9, 1); g.depiler();
    g.couleur(0.36, 0.38, 0.43);
    g.pousser(); g.deplacer(0, 0.06, 0.06); g.boite(0.05, 0.03, 0.3); g.depiler();
    g.pousser(); g.deplacer(0, 0.005, 0.34); g.tournerX(-Math.PI / 2); g.cylindre(0.026, 0.022, 0.3, 10); g.depiler();
    g.matiere('peinture'); g.couleur(0.35, 0.95, 1); g.emissif(1);
    for (let i = 0; i < 3; i++) { g.pousser(); g.deplacer(0, 0.005, 0.38 + i * 0.07); g.tournerX(-Math.PI / 2); g.cylindre(0.034, 0.034, 0.018, 10); g.depiler(); }
    g.pousser(); g.deplacer(0.039, 0.0, 0.12); g.boite(0.004, 0.02, 0.3); g.depiler();
    g.couleur(1, 0.3, 0.72);
    g.pousser(); g.deplacer(0.0, -0.06, 0.18); g.sphere(0.03, 8, 5); g.depiler();
    g.emissif(0); g.matiere('metal'); g.couleur(0.14, 0.15, 0.17);
    g.pousser(); g.deplacer(0, -0.09, -0.02); g.tournerX(0.35); g.boite(0.05, 0.13, 0.07); g.depiler();
    // main gantée
    g.matiere('peinture'); g.couleur(0.3, 0.32, 0.36);
    g.pousser(); g.deplacer(0.0, -0.1, -0.03); g.boite(0.085, 0.09, 0.11); g.depiler();
    MODELES.arme = g.maillage();
    return MODELES.arme;
  }
  function modeleBoule(c) {
    const k = cle(c);
    if (MODELES.boules[k]) return MODELES.boules[k];
    const g = M.geo();
    g.matiere('peinture'); g.couleur(Math.min(1, c[0] * 0.5 + 0.55), Math.min(1, c[1] * 0.5 + 0.55), Math.min(1, c[2] * 0.5 + 0.55)); g.emissif(1);
    g.sphere(0.2, 10, 7);
    g.lueur(0, 0, 0, 1.3, c[0], c[1], c[2], 0.7);
    MODELES.boules[k] = g.maillage();
    return MODELES.boules[k];
  }
  // Bonus flottants (O.OBJETS : sante, mega, armure, degats, bouclier, vitesse, invisible).
  const COULEURS_OBJETS = { sante: [0.35, 1, 0.5], mega: [0.3, 0.65, 1], armure: [0.65, 0.88, 1], degats: [1, 0.25, 0.45], bouclier: [1, 0.8, 0.3], vitesse: [0.3, 1, 0.95], invisible: [0.72, 0.52, 1] };
  function modeleObjet(t) {
    if (MODELES.objets[t]) return MODELES.objets[t];
    const g = M.geo(), c = COULEURS_OBJETS[t] || [1, 1, 1];
    g.matiere('peinture'); g.couleur(c[0], c[1], c[2]); g.emissif(0.9);
    if (t === 'sante') { g.boite(0.42, 0.13, 0.13); g.boite(0.13, 0.42, 0.13); }
    else if (t === 'mega') { g.matiere('cristal'); g.sphere(0.32, 12, 8); g.emissif(1); g.pousser(); g.tournerZ(0.5); g.boite(0.7, 0.03, 0.03); g.depiler(); }
    else if (t === 'armure') { g.matiere('metal'); g.emissif(0.5); g.boite(0.44, 0.48, 0.14, 0.8, 1); g.emissif(1); g.pousser(); g.deplacer(0, 0.04, 0.075); g.boite(0.18, 0.18, 0.02); g.depiler(); }
    else if (t === 'degats') { g.pousser(); g.deplacer(0, 0, 0); g.pyramide(0.36, 0.36, 0.34); g.depiler(); g.pousser(); g.echelle(1, -1, 1); g.pyramide(0.36, 0.36, 0.34); g.depiler(); }
    else if (t === 'bouclier') { g.matiere('metal'); g.pousser(); g.tournerX(Math.PI / 2); g.deplacer(0, -0.04, 0); g.cylindre(0.32, 0.32, 0.08, 18); g.depiler(); g.emissif(1); g.sphere(0.1, 8, 5); }
    else if (t === 'vitesse') { for (let i = 0; i < 2; i++) { g.pousser(); g.deplacer(0, 0, 0.12 - i * 0.2); g.tournerX(-Math.PI / 2); g.prisme([[-0.28, 0], [0, 0.24], [0.28, 0], [0.28, -0.1], [0, 0.13], [-0.28, -0.1]], 0.08); g.depiler(); } }
    else { g.matiere('cristal'); g.emissif(0.6); g.ellipsoide(0.26, 0.34, 0.26, 10, 7); }
    g.lueur(0, 0, 0, 1.2, c[0], c[1], c[2], 0.45);
    MODELES.objets[t] = g.maillage();
    return MODELES.objets[t];
  }
  function modeleDrapeau(e) {
    if (MODELES.drapeaux[e]) return MODELES.drapeaux[e];
    const g = M.geo(), c = EQUIPES[e];
    g.matiere('metal'); g.couleur(0.7, 0.72, 0.78);
    g.pousser(); g.cylindre(0.04, 0.035, 2.2, 8); g.depiler();
    g.pousser(); g.deplacer(0, 2.2, 0); g.sphere(0.07, 8, 5); g.depiler();
    g.matiere('peinture'); g.couleur(c[0], c[1], c[2]); g.emissif(0.55);
    g.balancier([0, 1.85, 0], [0, 1, 0], 0, 0.35, 1.3, true);
    g.pousser(); g.deplacer(0.36, 1.85, 0); g.boite(0.7, 0.5, 0.03); g.depiler();
    g.fixe();
    g.lueur(0.36, 1.85, 0, 1.4, c[0], c[1], c[2], 0.4);
    MODELES.drapeaux[e] = g.maillage();
    return MODELES.drapeaux[e];
  }
  // Anneau d'une zone (blanc, teinté à chaque image selon l'équipe qui la tient) et colonne de lumière.
  function modeleZone() {
    if (MODELES.zone) return MODELES.zone;
    const g = M.geo();
    g.matiere('peinture'); g.couleur(1, 1, 1); g.emissif(1);
    const n = 32;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.pousser(); g.tournerY(-a); g.deplacer(0, 0.03, 1); g.boite(0.16, 0.03, 0.2); g.depiler();
    }
    MODELES.zone = g.maillage();
    return MODELES.zone;
  }
  function modeleColonne() {
    if (MODELES.colonne) return MODELES.colonne;
    const g = M.geo();
    g.matiere('peinture'); g.couleur(1, 1, 1); g.emissif(1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.pousser(); g.deplacer(Math.cos(a) * 0.98, 0, Math.sin(a) * 0.98); g.cylindre(0.03, 0.01, 3.2, 4); g.depiler();
    }
    MODELES.colonne = g.maillage();
    return MODELES.colonne;
  }

  // Ambiance d'une arène (ciel, étoile, boîte des ombres).
  function poserAmbiance(ar) {
    const A = ar.A, a = ar.amb, s = (A.ambiance && A.ambiance.soleil) || [0.5, 0.6, -0.5], cs = (A.ambiance && A.ambiance.couleurSoleil) || [1, 0.9, 0.8];
    M.ambiance({
      cielHaut: a.cielHaut, cielBas: a.cielBas, brume: [a.cielBas[0] * 0.8, a.cielBas[1] * 0.8, a.cielBas[2] * 0.9], densiteBrume: 0.0035,
      soleilDir: [s[0], s[1], -s[2]], soleilCouleur: cs, ambianteCiel: a.ambCiel, ambianteSol: a.ambSol,
      neb1: a.neb1, neb2: a.neb2, nebDir: [0.3, 0.75, 0.55], nebForce: a.nebForce,
      astres: a.astres.map((x) => [x[0], x[1], -x[2], x[3], x[4], x[5], x[6]]),
      boite: [ar.boite[0], ar.boite[1], -ar.boite[5], ar.boite[3], ar.boite[4], -ar.boite[2]],
    });
  }
