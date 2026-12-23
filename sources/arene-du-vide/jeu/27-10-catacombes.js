  // =============================================================================================
  // Catacombes : ambiance (n° 15) et décor (citerne à colonnes et nervures de brique, puits de jour grillé,
  // voûte de l'égout, arches et ponts, ossuaire en gradins aux niches d'urnes et de coffrets, mousse,
  // suintements verts, torches, caveau inondé à la roche humide).
  // =============================================================================================
  AMBIANCES[15] = { // catacombes inondées : brique et terre ocre, lueur verte du canal, torches orangées
    neon: [1, 0.52, 0.18], energie: [0.45, 1, 0.3], neb1: [0.08, 0.12, 0.06], neb2: [0.14, 0.1, 0.06], nebForce: 0.25,
    cielHaut: [0.012, 0.014, 0.01], cielBas: [0.03, 0.03, 0.02], ambCiel: [0.32, 0.4, 0.3], ambSol: [0.3, 0.22, 0.14],
    astres: [[0.3, 0.85, 0.42, 0.2, 1, [0.8, 0.82, 0.7], [0.4, 0.42, 0.36]], [-0.5, 0.5, 0.7, 0.03, 1, [0.7, 0.7, 0.66], [0.35, 0.35, 0.33]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.catacombes = { roche: [0.46, 0.37, 0.25], corps: true };
  DECORS.catacombes = function (D) {
    const { g, h } = D;
    const brique = [0.5, 0.26, 0.19], joint = [0.17, 0.11, 0.075], ocre = [0.6, 0.48, 0.3], ocreClair = [0.72, 0.62, 0.45];
    const poutre = [0.44, 0.35, 0.23], cuite = [0.62, 0.32, 0.18], mousse = [0.09, 0.13, 0.04], mousse2 = [0.16, 0.21, 0.06], acide = [0.45, 1, 0.25];
    const flamme = [1, 0.55, 0.18], fer = [0.16, 0.15, 0.14], bois = [0.26, 0.17, 0.1], creux = [0.045, 0.032, 0.022];

    // --- aides ------------------------------------------------------------------------------------
    // Une face de mur : axe 'x' (face à z = f) ou 'z' (face à x = f), normale s (±1) vers la pièce ;
    // u : le long du mur, d : distance à la face.
    function pave(axe, f, s, u0, u1, y0, y1, d0, d1) {
      const a = f + s * d0, b = f + s * d1;
      if (axe === 'x') boiteEn(g, u0, y0, Math.min(a, b), u1, y1, Math.max(a, b));
      else boiteEn(g, Math.min(a, b), y0, u0, Math.max(a, b), y1, u1);
    }
    // Carré plat posé contre la face (deux triangles), d'une seule couleur.
    function plat(axe, f, s, u0, u1, y0, y1, d, c) {
      const w = f + s * d;
      const P = axe === 'x' ? [[u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w]] : [[w, y0, u0], [w, y0, u1], [w, y1, u1], [w, y1, u0]];
      // sens direct vu de la pièce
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
    function couper(segs, a, b) {
      const r = [];
      for (const [u, v] of segs) { if (b <= u || a >= v) r.push([u, v]); else { if (a > u) r.push([u, a]); if (b < v) r.push([b, v]); } }
      return r;
    }
    // Assises de brique : joints de mortier clairs, sauf devant les trous [u0, u1, y0, y1].
    function assises(axe, f, s, a0, a1, y0, y1, trous, pas) {
      g.matiere('roche'); g.emissif(0);
      let k = 0;
      for (let y = y0 + pas; y < y1 - 0.12; y += pas, k++) {
        let segs = [[a0, a1]];
        for (const t of trous) if (y > t[2] - 0.06 && y < t[3] + 0.06) segs = couper(segs, t[0], t[1]);
        const c = k % 3 === 1 ? [joint[0] * 0.8, joint[1] * 0.8, joint[2] * 0.8] : joint;
        for (const [u, v] of segs) if (v - u > 0.25) plat(axe, f, s, u, v, y, y + 0.04, 0.012, c);
      }
    }
    // Plaques de mousse et de salpêtre au pied d'une face (y0 … y1), sauf devant les trous.
    function moisi(axe, f, s, a0, a1, y0, y1, n, trous) {
      g.matiere('roche'); g.emissif(0);
      for (let i = 0; i < n; i++) {
        const l = h.entre(0.4, 1.5), u = h.entre(a0, a1 - l), y = h.entre(y0, y1 - 0.2), ht = h.entre(0.15, Math.min(0.9, y1 - y));
        if (trous.some((t) => u + l > t[0] && u < t[1] && y < t[3] && y + ht > t[2])) continue;
        const t = h(), c = t < 0.7 ? [mousse[0] + (mousse2[0] - mousse[0]) * t, mousse[1] + (mousse2[1] - mousse[1]) * t, mousse[2]] : [0.5, 0.48, 0.4];
        // plaque au bord haut déchiqueté : quatre colonnes de hauteurs inégales
        const w = f + s * (0.016 + i % 3 * 0.002), dir = axe === 'x' ? s > 0 : s < 0, pts = [], tris = [], cols = [];
        for (let j = 0; j <= 3; j++) {
          const uu = u + l * j / 3, hh = ht * (j === 0 || j === 3 ? h.entre(0.2, 0.55) : h.entre(0.6, 1));
          pts.push(axe === 'x' ? [uu, y, w] : [w, y, uu], axe === 'x' ? [uu, y + hh, w] : [w, y + hh, uu]);
          cols.push(c, c);
        }
        for (let j = 0; j < 3; j++) {
          const a = 2 * j;
          if (dir) tris.push([a, a + 2, a + 3], [a, a + 3, a + 1]); else tris.push([a, a + 3, a + 2], [a, a + 1, a + 3]);
        }
        g.libre(pts, tris, cols);
      }
    }
    // Relief de pierre taillée ou de roche humide sur une face (paroi des décors communs).
    function relief(axe, f, s, u0, u1, y0, y1, amp, c) {
      g.matiere('roche'); g.emissif(0);
      const pas = (u1 - u0) * (y1 - y0) > 40 ? 1.25 : 0.95;
      const P = axe === 'x' ? [u0, y0, f] : [f, y0, u0], U = axe === 'x' ? [u1 - u0, 0, 0] : [0, 0, u1 - u0];
      const N = axe === 'x' ? [0, 0, s] : [s, 0, 0];
      paroi(g, P, U, [0, y1 - y0, 0], N, amp, pas, c, 31 + (D.n++ % 97));
    }
    // Torche murale : platine, bras, manche, flamme et halos.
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
    // Niche funéraire : creux sombre, seuil et linteau de pierre claire, puis urne, coffret ou plaque.
    function niche(axe, f, s, u, y, w, hn, d0, seul) {
      g.matiere('roche'); g.emissif(0);
      plat(axe, f, s, u, u + w, y, y + hn, d0 + 0.004, creux);
      if (seul) {
        matiereDe(g, 'roche', ocreClair);
        pave(axe, f, s, u - 0.07, u + w + 0.07, y - 0.09, y, 0, d0 + 0.12);
        pave(axe, f, s, u - 0.07, u + w + 0.07, y + hn, y + hn + 0.08, 0, d0 + 0.07);
      }
      const t = h(), m = u + w / 2, p = (d, yy, uu) => (axe === 'x' ? [uu, yy, f + s * d] : [f + s * d, yy, uu]);
      if (t < 0.3) {
        // une ou deux urnes de terre cuite
        const n = w > 0.9 && h() < 0.5 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const uu = n === 1 ? m : u + w * (i ? 0.72 : 0.28), b = p(d0 + 0.13, y, uu), ht = h.entre(0.2, Math.min(0.32, hn - 0.15));
          matiereDe(g, 'roche', h() < 0.6 ? cuite : [0.5, 0.38, 0.26]);
          g.pousser(); g.deplacer(b[0], b[1], b[2]); g.cylindre(0.07, 0.1, ht * 0.65, 5); g.depiler();
          g.pousser(); g.deplacer(b[0], b[1] + ht * 0.65, b[2]); g.cylindre(0.1, 0.045, ht * 0.35, 5); g.depiler();
        }
      } else if (t < 0.52) {
        // coffret de pierre (ossuaire fermé) et son couvercle plus sombre
        matiereDe(g, 'roche', [0.58, 0.52, 0.42]);
        pave(axe, f, s, u + 0.08, u + w - 0.08, y, y + Math.min(0.32, hn - 0.2), d0, d0 + 0.2);
        g.matiere('roche');
        plat(axe, f, s, u + 0.08, u + w - 0.08, y + Math.min(0.26, hn - 0.26), y + Math.min(0.32, hn - 0.2), d0 + 0.205, [0.44, 0.38, 0.3]);
      } else if (t < 0.82) {
        // niche scellée : plaque claire
        plat(axe, f, s, u + 0.05, u + w - 0.05, y + 0.04, y + hn - 0.04, d0 + 0.03, [0.6, 0.53, 0.4]);
      }
    }
    // Rangées de niches entre a0 et a1, aux hauteurs ys, sauf devant les trous.
    function niches(axe, f, s, a0, a1, ys, w, hn, trous, d0) {
      const pas = w + 0.42, n = Math.floor((a1 - a0 + 0.42) / pas), deb = (a0 + a1) / 2 - (n * pas - 0.42) / 2;
      for (const y of ys) {
        // niches de la rangée, puis tablette et linteau continus sur chaque suite de niches voisines
        let debut = null, fin = null;
        const tablette = () => {
          if (debut === null) return;
          matiereDe(g, 'roche', ocreClair);
          pave(axe, f, s, debut - 0.12, fin + 0.12, y - 0.09, y, 0, (d0 || 0) + 0.12);
          pave(axe, f, s, debut - 0.12, fin + 0.12, y + hn, y + hn + 0.08, 0, (d0 || 0) + 0.07);
          debut = null;
        };
        for (let i = 0; i < n; i++) {
          const u = deb + i * pas;
          if (trous.some((t) => u + w + 0.1 > t[0] && u - 0.1 < t[1] && y - 0.1 < t[3] && y + hn + 0.1 > t[2])) { tablette(); continue; }
          niche(axe, f, s, u, y, w, hn, d0 || 0, false);
          if (debut === null) debut = u;
          fin = u + w;
        }
        tablette();
      }
    }
    // Arc vertical de a = [x, z] à b, pied à yb, flèche haut (demi-ellipse), tube de rayon r.
    function arc(a, b, yb, haut, r, n, cotes) {
      const c = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n * Math.PI, k = (1 - Math.cos(t)) / 2;
        c.push([a[0] + (b[0] - a[0]) * k, yb + haut * Math.sin(t), a[1] + (b[1] - a[1]) * k]);
      }
      g.tube(c, r, cotes || 6);
    }
    // Sarcophage : socle, cuve, couvercle débordant, bandeau de terre cuite, rosaces.
    function sarcophage(x0, z0, x1, z1, y0, y1, casse) {
      matiereDe(g, 'roche', [0.36, 0.3, 0.22]);
      boiteEn(g, x0 - 0.06, y0, z0 - 0.06, x1 + 0.06, y0 + 0.14, z1 + 0.06);
      matiereDe(g, 'roche', ocreClair);
      if (casse) {
        // couvercle fendu : un morceau à sa place, l'autre affaissé, la cuve noire dans la fente
        const xm = x0 + (x1 - x0) * 0.58;
        boiteEn(g, x0 - 0.05, y1 - 0.12, z0 - 0.05, xm - 0.09, y1 + 0.05, z1 + 0.05);
        boiteEn(g, xm + 0.05, y1 - 0.14, z0 - 0.02, x1 + 0.05, y1 + 0.02, z1 + 0.03);
        g.matiere('roche');
        sol(xm - 0.1, z0 + 0.04, xm + 0.06, z1 - 0.04, y1 + 0.004, creux);
      } else boiteEn(g, x0 - 0.05, y1 - 0.12, z0 - 0.05, x1 + 0.05, y1 + 0.05, z1 + 0.05);
      matiereDe(g, 'roche', cuite);
      boiteEn(g, x0 - 0.02, y1 - 0.22, z0 - 0.02, x1 + 0.02, y1 - 0.14, z1 + 0.02);
      const surX = x1 - x0 >= z1 - z0, L = surX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.floor(L / 0.8)), ym = (y0 + y1) / 2 - 0.05;
      matiereDe(g, 'roche', [0.5, 0.42, 0.3]);
      for (let i = 0; i < n; i++) {
        const u = (surX ? x0 : z0) + (i + 0.5) * L / n;
        for (const cote of [0, 1]) {
          g.pousser();
          if (surX) { g.deplacer(u, ym, cote ? z1 : z0 - 0.025); g.tournerX(Math.PI / 2); }
          else { g.deplacer(cote ? x1 : x0 - 0.025, ym, u); g.tournerZ(-Math.PI / 2); }
          g.cylindre(0.15, 0.15, 0.025, 8);
          g.depiler();
        }
      }
    }
    // Lampe à huile de terre cuite et sa flamme.
    function lampeHuile(x, y, z) {
      matiereDe(g, 'roche', cuite);
      g.pousser(); g.deplacer(x, y, z); g.cylindre(0.07, 0.05, 0.06, 6); g.depiler();
      peint(g, flamme, 1);
      g.pousser(); g.deplacer(x + 0.06, y + 0.05, z); g.cylindre(0.025, 0, 0.09, 3); g.depiler();
      g.emissif(0);
      g.lueur(x + 0.06, y + 0.1, z, 0.45, 1, 0.68, 0.3, 0.5);
    }
    // Encadrement d'une porte : jambages et linteau de pierre (dans l'épaisseur du mur, côté pièce).
    function cadre(axe, f, s, a, b, y0, haut) {
      matiereDe(g, 'roche', ocre);
      pave(axe, f, s, a - 0.26, a, y0, y0 + haut, 0, 0.1);
      pave(axe, f, s, b, b + 0.26, y0, y0 + haut, 0, 0.1);
      pave(axe, f, s, a - 0.3, b + 0.3, y0 + haut, y0 + haut + 0.32, 0, 0.12);
      matiereDe(g, 'roche', ocreClair);
      pave(axe, f, s, (a + b) / 2 - 0.2, (a + b) / 2 + 0.2, y0 + haut - 0.02, y0 + haut + 0.36, 0, 0.16);
    }

    // =============================================================================================
    // Au centre (une seule fois) : tablier, mosaïque de la zone, puits de jour, rai de lumière
    // =============================================================================================
    matiereDe(g, 'beton', [0.55, 0.47, 0.34]);
    boiteEn(g, -4.98, 0, -1.58, 4.98, 0.012, 1.58);
    // mosaïque autour de la zone centrale : couronne de terre cuite, anneaux sombres, rosace verte
    g.matiere('roche'); g.emissif(0);
    for (const r of [3.55, 3.95]) couronne(0, 0, r - 0.06, r + 0.06, 0.017, 44, [0.2, 0.15, 0.1]);
    matiereDe(g, 'beton', [0.6, 0.33, 0.2]);
    g.pousser(); g.deplacer(0, 0.005, 0); g.cylindre(1.45, 1.45, 0.016, 16); g.depiler();
    matiereDe(g, 'beton', [0.28, 0.42, 0.24]);
    g.pousser(); g.deplacer(0, 0.008, 0); g.cylindre(0.75, 0.75, 0.016, 12); g.depiler();
    // puits de jour : cadre de pierre sous la voûte, grille de fer dans l'épaisseur
    matiereDe(g, 'roche', ocreClair);
    boiteEn(g, -1.9, 10.66, -1.9, 1.9, 10.9, -1.5); boiteEn(g, -1.9, 10.66, 1.5, 1.9, 10.9, 1.9);
    boiteEn(g, -1.9, 10.66, -1.5, -1.5, 10.9, 1.5); boiteEn(g, 1.5, 10.66, -1.5, 1.9, 10.9, 1.5);
    matiereDe(g, 'metal', fer);
    for (const k of [-1, -0.5, 0, 0.5, 1]) { boiteEn(g, -1.5, 11.18, k - 0.035, 1.5, 11.26, k + 0.035); boiteEn(g, k - 0.035, 11.1, -1.5, k + 0.035, 11.18, 1.5); }
    // rai de jour qui tombe du puits sur le tablier, et poussière dorée dedans
    const sd = [0.12, 0.97, 0.2];
    for (let a = -1.2; a <= 1.21; a += 0.8) for (let b = -1.2; b <= 1.21; b += 0.8) for (let y = 10.4; y > 0.4; y -= 1.5) {
      const k = (11 - y) / sd[1];
      g.lueur(a - sd[0] * k, y, b - sd[2] * k, 1.25, 0.9, 0.92, 0.75, 0.045);
    }
    for (let i = 0; i < 60; i++) {
      const y = h.entre(0.5, 10.6), k = (11 - y) / sd[1];
      g.lueur(h.entre(-1.4, 1.4) - sd[0] * k, y, h.entre(-1.4, 1.4) - sd[2] * k, h.entre(0.03, 0.06), 1, 0.92, 0.7, 0.55);
    }
    // spores vertes au-dessus du canal, sur toute sa longueur
    for (let i = 0; i < 110; i++) {
      const x = h.entre(-31.5, 31.5), z = h.entre(-1.5, 1.5), y = h.entre(0.1, 2.6);
      if (Math.abs(x) < 5.2) continue;
      g.lueur(x, y, z, h.entre(0.04, 0.08), acide[0], acide[1], acide[2], 0.55);
    }

    doubler(D, () => {
      // ===========================================================================================
      // Citerne (moitié nord) : dallage, colonnes, nervures, pilastres, corniche, lanternes
      // ===========================================================================================
      matiereDe(g, 'beton', [0.5, 0.43, 0.32]);
      boiteEn(g, -9.7, 0, -9.7, 9.7, 0.012, -1.6);
      // bordure du canal : margelle de pierre au ras de l'eau, salissures vertes
      for (const [a, b] of [[-32, -26.5], [-23.5, -5], [5, 23.5], [26.5, 32]]) {
        matiereDe(g, 'roche', [0.4, 0.34, 0.24]);
        boiteEn(g, a, -0.56, -1.6, b, 0.02, -1.53);
        g.matiere('roche');
        sol(a, -2.05, b, -1.6, 0.014, [0.13, 0.17, 0.07]);
      }
      // colonnes : socle, base, chapiteau évasé, tailloir
      for (const x of [-5.5, 5.5]) {
        const z = -5.5;
        matiereDe(g, 'roche', [0.38, 0.32, 0.23]);
        boiteEn(g, x - 0.92, 0, z - 0.92, x + 0.92, 0.34, z + 0.92);
        matiereDe(g, 'roche', ocreClair);
        boiteEn(g, x - 0.8, 0.34, z - 0.8, x + 0.8, 0.52, z + 0.8);
        boiteEn(g, x - 0.78, 2.4, z - 0.78, x + 0.78, 2.5, z + 0.78);
        g.pousser(); g.deplacer(x, 9.15, z); g.boite(2.0, 0.5, 2.0, 1.4, 1.4); g.depiler();
        matiereDe(g, 'roche', [0.42, 0.34, 0.24]);
        boiteEn(g, x - 1.05, 9.4, z - 1.05, x + 1.05, 9.62, z + 1.05);
        // traces d'humidité vertes au pied
        g.matiere('roche');
        plat('x', z - 0.7, -1, x - 0.7, x + 0.7, 0.52, 1.6, 0.012, mousse);
        plat('z', x + 0.7, 1, z - 0.6, z + 0.5, 0.52, 1.2, 0.012, mousse2);
      }
      torche('x', -6.2, -1, -5.5, 3.3);
      // colonne plantée dans le canal : bague de pierre et cerne vert au niveau de l'acide
      matiereDe(g, 'roche', ocreClair);
      boiteEn(g, -9.15, 3.7, -0.8, -7.55, 4.1, 0.8);
      matiereDe(g, 'roche', [0.2, 0.3, 0.1]);
      boiteEn(g, -9.1, -0.3, -0.75, -7.6, 0.25, 0.75);
      // nervures de brique de la voûte : entre les colonnes, et des colonnes aux murs
      matiereDe(g, 'roche', brique);
      arc([-4.8, -5.5], [4.8, -5.5], 9.62, 1.25, 0.3, 16, 6);
      arc([-5.5, -4.8], [-5.5, 4.8], 9.62, 1.25, 0.3, 16, 6);
      arc([-5.5, -6.2], [-5.5, -9.7], 9.62, 1.25, 0.28, 10, 6);
      arc([5.5, -6.2], [5.5, -9.7], 9.62, 1.25, 0.28, 10, 6);
      arc([-6.2, -5.5], [-9.7, -5.5], 9.62, 1.25, 0.28, 10, 6);
      arc([6.2, -5.5], [9.7, -5.5], 9.62, 1.25, 0.28, 10, 6);
      // pilastres des murs (sous les nervures), au-dessus et au-dessous de la corniche
      matiereDe(g, 'roche', ocre);
      for (const x of [-5.5, 5.5]) pave('x', -9.7, 1, x - 0.5, x + 0.5, 4.5, 9.62, 0, 0.16);
      pave('z', -9.7, 1, -6, -5, 4.5, 9.62, 0, 0.16); pave('z', 9.7, -1, -6, -5, 4.5, 9.62, 0, 0.16);
      pave('z', -9.7, 1, -6, -5, 0, 4.1, 0, 0.12); pave('z', 9.7, -1, -6, -5, 0, 4.1, 0, 0.12);
      // murs de la citerne : assises de brique, mousse au pied
      const tN = [[-6.5, -3.5, 0, 3.4], [3.5, 6.5, 0, 3.4], [-1.5, 1.5, 4.5, 7.9], [-9.7, 9.7, 4.05, 4.55], [-6, -5, 4.5, 9.62], [5, 6, 4.5, 9.62]];
      const tO = [[-5, 5, 0, 9.5], [6, 9, 4.5, 7.9], [-9.7, 9.7, 4.05, 4.55], [-6, -5, 0, 9.62]];
      g.matiere('roche');
      assises('x', -9.7, 1, -9.7, 9.7, 0, 10.9, tN, 0.42);
      assises('z', -9.7, 1, -9.7, 9.7, 0, 10.9, tO, 0.42);
      moisi('x', -9.7, 1, -9.7, 9.7, 0, 1.6, 10, tN);
      moisi('z', -9.7, 1, -9.7, 9.7, 0, 1.6, 6, tO);
      // portes de la citerne
      cadre('x', -9.7, 1, -6.5, -3.5, 0, 3.4); cadre('x', -9.7, 1, 3.5, 6.5, 0, 3.4);
      cadre('x', -9.7, 1, -1.5, 1.5, 4.5, 3.4); cadre('z', -9.7, 1, 6, 9, 4.5, 3.4);
      // grande arche de brique au-dessus de l'entrée de l'égout (côté citerne)
      matiereDe(g, 'roche', brique);
      arc([-9.62, -5], [-9.62, 5], 7.95, 1.5, 0.34, 18, 6);
      matiereDe(g, 'roche', ocreClair);
      pave('z', -9.7, 1, -0.3, 0.3, 8.95, 9.75, 0, 0.2);
      // corniche : bandeau de pierre sur le bord, consoles dessous
      matiereDe(g, 'roche', ocre);
      boiteEn(g, -7, 4.0, -7.06, 7, 4.5, -7);
      boiteEn(g, -7.06, 4.0, -7, -7, 4.5, 7);
      matiereDe(g, 'roche', [0.4, 0.33, 0.23]);
      for (let x = -8.5; x <= 8.6; x += 2.1) if (Math.abs(x + 5.5) > 0.9 && Math.abs(x - 5.5) > 0.9) {
        g.pousser(); g.deplacer(x, 3.75, -9.3); g.boite(0.36, 0.7, 0.8, 1, 1.6); g.depiler();
      }
      for (const z of [-8.2, 8.2]) { g.pousser(); g.deplacer(-9.3, 3.75, z); g.boite(0.8, 0.7, 0.36, 1.6, 1); g.depiler(); }
      // lanternes suspendues à la voûte, au-dessus des coins de la corniche
      for (const x of [-7.9, 7.9]) {
        matiereDe(g, 'metal', fer);
        g.segment([x, 10.9, -7.9], [x, 8.75, -7.9], 0.025, 0.025, 4);
        g.pousser(); g.deplacer(x, 8.1, -7.9); g.boite(0.42, 0.6, 0.42, 0.8, 0.8); g.depiler();
        peint(g, flamme, 0.9);
        g.pousser(); g.deplacer(x, 8.1, -7.9); g.boite(0.3, 0.42, 0.3); g.depiler();
        g.emissif(0);
        g.lueur(x, 8.1, -7.9, 1.0, 1, 0.68, 0.3, 0.5);
        g.lueur(x, 8.1, -7.9, 3.0, flamme[0], flamme[1], flamme[2], 0.1);
      }

      // ===========================================================================================
      // Égout (moitié ouest ; l'autre moitié par symétrie) : voûte nervurée, murs, ponts, arche
      // ===========================================================================================
      matiereDe(g, 'beton', [0.46, 0.39, 0.29]);
      boiteEn(g, -31.7, 0, -4.7, -10.3, 0.012, -2.05);
      boiteEn(g, 10.3, 0, -4.7, 31.7, 0.012, -2.05);
      matiereDe(g, 'roche', brique);
      for (const x of [-30.4, -27.9, -24.5, -12.3]) arc([x, -4.7], [x, 4.7], 6.9, 1.95, 0.22, 12, 6);
      // mousse qui pend des nervures
      matiereDe(g, 'roche', mousse);
      for (const x of [-30.4, -27.9, -24.5, -12.3]) for (let i = 0; i < 5; i++) {
        const t = h.entre(0.15, 0.85) * Math.PI, z = -4.7 * Math.cos(t), y = 6.9 + 1.95 * Math.sin(t) - 0.2;
        g.pointe([x, y, z], [x + h.entre(-0.05, 0.05), y - h.entre(0.35, 0.9), z], 0.07, 4);
      }
      const tS1 = [[-26.5, -23.5, 0, 3.4], [-17.5, -14.5, 0, 7.9]], tS2 = [[14.5, 17.5, 0, 7.9], [27, 30, 0, 3.4]];
      assises('x', -4.7, 1, -31.7, -10.3, 0, 8.9, tS1, 0.45);
      assises('x', -4.7, 1, 10.3, 31.7, 0, 8.9, tS2, 0.45);
      assises('z', -31.7, 1, -4.7, 4.7, 0, 8.9, [[-1.9, 1.9, 0, 2.3]], 0.45);
      moisi('x', -4.7, 1, -31.7, -10.3, 0, 1.5, 14, tS1);
      moisi('x', -4.7, 1, 10.3, 31.7, 0, 1.5, 14, tS2);
      cadre('x', -4.7, 1, -26.5, -23.5, 0, 3.4); cadre('x', -4.7, 1, 27, 30, 0, 3.4);
      torche('x', -4.7, 1, -28.5, 3.2);
      // voûte au-dessus des passages sous les ponts hauts
      matiereDe(g, 'roche', brique);
      arc([-17.5, -4.72], [-14.5, -4.72], 7.9, 0.0, 0.2, 2, 5);
      torche('x', -4.7, 1, -16, 8.35);
      // suintements verts qui coulent des murs jusqu'au canal
      for (const x of [-29.2, -19.6, -11.6, 12.6, 22.5]) {
        const yt = h.entre(3.8, 6.2);
        peint(g, acide, 0.65);
        plat('x', -4.7, 1, x - 0.04, x + 0.04, 0.02, yt, 0.02, [0.36, 0.8, 0.2]);
        g.matiere('roche');
        sol(x - 0.05, -4.7, x + 0.05, -1.6, 0.016, [0.3, 0.7, 0.18]);
        // bouche d'écoulement en demi-cercle d'où sort le filet
        peint(g, creux, 0);
        plat('x', -4.7, 1, x - 0.3, x + 0.3, yt, yt + 0.4, 0.015, creux);
        matiereDe(g, 'roche', ocreClair);
        arc([x - 0.38, -4.65], [x + 0.38, -4.65], yt, 0.45, 0.07, 8, 4);
        pave('x', -4.7, 1, x - 0.45, x + 0.45, yt - 0.08, yt, 0, 0.1);
      }
      // grande bouche de l'égout au bout du canal : arche, grille, lueur
      peint(g, [0.02, 0.025, 0.015], 0);
      g.pousser(); g.deplacer(-31.69, 0, 0); g.tournerZ(-Math.PI / 2); g.cylindre(1.95, 1.95, 0.012, 14); g.depiler();
      matiereDe(g, 'roche', ocreClair);
      arc([-31.64, -1.95], [-31.64, 1.95], 0.0, 2.25, 0.2, 14, 6);
      matiereDe(g, 'metal', fer);
      for (let z = -1.4; z <= 1.41; z += 0.35) boiteEn(g, -31.68, -0.5, z - 0.03, -31.6, Math.sqrt(Math.max(0, 1 - (z / 1.95) ** 2)) * 2.1, z + 0.03);
      boiteEn(g, -31.68, 1.05, -1.7, -31.6, 1.12, 1.7);
      g.lueur(-31.2, 0.2, 0, 2.4, acide[0], acide[1], acide[2], 0.25);
      // pont bas : bandeaux de pierre au ras de l'eau
      matiereDe(g, 'roche', ocreClair);
      boiteEn(g, -26.56, -0.5, -1.6, -26.5, 0.0, 1.6); boiteEn(g, -23.5, -0.5, -1.6, -23.44, 0.0, 1.6);
      // pont haut : bandeaux sur ses flancs, arc et tympans sous le tablier (au-dessus de la tête)
      matiereDe(g, 'roche', ocre);
      boiteEn(g, -17.56, 4.06, -4.7, -17.5, 4.5, 4.7); boiteEn(g, -14.5, 4.06, -4.7, -14.44, 4.5, 4.7);
      for (const x of [-17.42, -14.58]) {
        const c = [];
        for (let i = 0; i <= 14; i++) { const z = -4.7 + 9.4 * i / 14; c.push([x, 3.35 + 0.73 * (1 - (z / 4.7) ** 2), z]); }
        matiereDe(g, 'roche', brique);
        g.tube(c, 0.1, 5);
        // tympan entre l'arc et le tablier
        g.matiere('roche');
        const pts = [], tris = [], col = [];
        for (let i = 0; i <= 14; i++) { const p = c[i]; pts.push([x, p[1], p[2]], [x, 4.1, p[2]]); col.push(brique, brique); }
        for (let i = 0; i < 14; i++) {
          const a = 2 * i;
          if (x < -16) tris.push([a, a + 2, a + 1], [a + 1, a + 2, a + 3]);
          else tris.push([a, a + 1, a + 2], [a + 1, a + 3, a + 2]);
        }
        g.libre(pts, tris, col);
      }
      // arche de l'égout (x = −21) : arcs des passages des quais et du canal, sur ses deux faces
      for (const [fx, s] of [[-21.4, -1], [-20.6, 1]]) {
        matiereDe(g, 'roche', ocreClair);
        arc([fx + s * 0.05, -4.7], [fx + s * 0.05, -1.6], 3.15, 0.42, 0.13, 8, 5);
        arc([fx + s * 0.05, 1.6], [fx + s * 0.05, 4.7], 3.15, 0.42, 0.13, 8, 5);
        arc([fx + s * 0.05, -1.6], [fx + s * 0.05, 1.6], 1.3, 0.0, 0.13, 2, 5);
        pave('z', fx, s, -0.25, 0.25, 1.3, 1.85, 0, 0.12);
        g.matiere('roche');
        assises('z', fx, s, -4.7, 4.7, 0, 8.9, [[-4.7, -1.6, 0, 3.6], [-1.6, 1.6, 0, 1.3], [1.6, 4.7, 0, 3.6]], 0.45);
      }

      // ===========================================================================================
      // Ossuaire en gradins (nord-ouest)
      // ===========================================================================================
      const pierreO = [0.52, 0.42, 0.28];
      relief('x', -21.77, 1, -31.7, -19.3, 4.5, 8.9, 0.07, pierreO);
      relief('z', -31.7, 1, -21.7, -5.3, 2.25, 8.9, 0.07, pierreO);
      relief('x', -5.3, -1, -31.7, -26.8, 0, 8.9, 0.07, pierreO); relief('x', -5.3, -1, -23.2, -19.3, 0, 8.9, 0.07, pierreO);
      relief('x', -5.3, -1, -26.8, -23.2, 3.6, 8.9, 0.07, pierreO);
      relief('z', -19.3, -1, -18.4, -10.4, 0, 8.9, 0.07, pierreO); relief('z', -19.3, -1, -6.6, -5.3, 0, 8.9, 0.07, pierreO);
      relief('z', -19.3, -1, -10.4, -6.6, 3.75, 8.9, 0.07, pierreO);
      relief('z', -19.3, -1, -21.7, -18.4, 7.9, 8.9, 0.07, pierreO);
      // niches en rangées : mur nord (au-dessus de l'escalier), mur ouest (au-dessus du gradin), murs sud et est
      const tO3 = [[-26.9, -23.1, 0, 3.75]], tO4 = [[-21.7, -18.4, 0, 8], [-10.4, -6.6, 0, 3.75], [-8.9, -8.1, 2.6, 3.4]];
      niches('x', -21.77, 1, -31.4, -19.6, [5.05, 6.4, 7.75], 0.78, 0.9, [[-24.6, -23.4, 6.3, 7.5]], 0.08);
      niches('z', -31.7, 1, -21.4, -5.6, [2.9, 4.25, 5.6, 6.95], 0.78, 0.9, [[-9.1, -7.9, 3.0, 4.2]], 0.08);
      niches('x', -5.3, -1, -31.4, -19.6, [1.1, 2.45, 5.15, 6.5], 0.78, 0.9, tO3, 0.08);
      niches('z', -19.3, -1, -21.4, -5.6, [1.1, 2.45, 5.15, 6.5], 0.78, 0.9, tO4, 0.08);
      // fronts des gradins : niches basses, nez de marche
      niches('z', -28.8, 1, -18.5, -11.7, [0.55], 0.7, 0.85, [], 0);
      niches('x', -18.7, 1, -28.6, -21.7, [0.55], 0.7, 0.85, [], 0);
      niches('x', -18.7, 1, -25.6, -21.7, [1.9], 0.7, 0.85, [], 0);
      niches('x', -18.7, 1, -21.4, -19.4, [0.55, 1.9, 3.25], 0.7, 0.85, [], 0);
      matiereDe(g, 'roche', ocreClair);
      boiteEn(g, -28.8, 2.13, -18.7, -28.7, 2.27, -11.5);
      g.tube([[-28.8, 2.27, -18.66], [-21.5, 4.52, -18.66]], 0.06, 4);
      boiteEn(g, -21.5, 4.38, -18.7, -19.3, 4.52, -18.6);
      // mosaïque de la zone : disque de terre cuite, couronnes, étoile de pierre claire
      matiereDe(g, 'beton', [0.56, 0.3, 0.18]);
      g.pousser(); g.deplacer(-24, 0.004, -12); g.cylindre(3.15, 3.15, 0.012, 22); g.depiler();
      g.matiere('roche');
      for (const r of [3.2, 2.2]) couronne(-24, -12, r - 0.055, r + 0.055, 0.018, 40, [0.22, 0.16, 0.1]);
      matiereDe(g, 'roche', ocreClair);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        g.tube([[-24 + Math.cos(a) * 0.4, 0.018, -12 + Math.sin(a) * 0.4], [-24 + Math.cos(a) * 2.0, 0.018, -12 + Math.sin(a) * 2.0]], 0.05, 4);
      }
      torche('z', -31.7, 1, -8.5, 3.6); torche('x', -21.77, 1, -24, 7.4);
      matiereDe(g, 'roche', poutre);
      for (const z of [-18.6, -15.1, -11.6, -8.1]) boiteEn(g, -31.7, 8.55, z - 0.28, -19.3, 8.9, z + 0.28);
      moisi('x', -5.3, -1, -31.7, -19.3, 0, 1.2, 8, tO3);

      // ===========================================================================================
      // Carrefour des galeries (nord-ouest, entre l'ossuaire et la crypte)
      // ===========================================================================================
      const tK1 = [[-21.7, -18.7, 4.05, 7.9], [-10, -7, 0, 3.4]], tK2 = [[-21.7, -18.7, 4.05, 7.9], [-16.5, -13.5, 0, 3.4]];
      const tK4 = [[-17.5, -14.5, 0, 7.9]], tK3 = [[-18.7, -10.3, 4.05, 4.55]];
      assises('z', -18.7, 1, -21.7, -5.3, 0, 8.9, tK1, 0.45);
      assises('z', -10.3, -1, -21.7, -5.3, 0, 8.9, tK2, 0.45);
      assises('x', -21.77, 1, -18.7, -10.3, 0, 8.9, tK3, 0.45);
      assises('x', -5.3, -1, -18.7, -10.3, 0, 8.9, tK4, 0.45);
      moisi('z', -18.7, 1, -21.7, -5.3, 0, 1.3, 6, tK1); moisi('z', -10.3, -1, -21.7, -5.3, 0, 1.3, 6, tK2);
      cadre('z', -18.7, 1, -10, -7, 0, 3.4); cadre('z', -10.3, -1, -16.5, -13.5, 0, 3.4);
      cadre('x', -5.3, -1, -17.5, -14.5, 0, 7.9);
      // galerie haute : bandeaux sur les bords, nervures dessous (au-dessus de la tête)
      matiereDe(g, 'roche', ocre);
      boiteEn(g, -17.56, 4.06, -18.7, -17.5, 4.5, -5.3); boiteEn(g, -14.5, 4.06, -18.7, -14.44, 4.5, -5.3);
      boiteEn(g, -18.7, 4.06, -18.7, -17.5, 4.5, -18.64); boiteEn(g, -14.5, 4.06, -18.7, -10.3, 4.5, -18.64);
      matiereDe(g, 'roche', poutre);
      for (let z = -17.4; z <= -6; z += 2.3) boiteEn(g, -17.5, 3.84, z - 0.14, -14.5, 4.1, z + 0.14);
      for (const x of [-17.9, -13.1, -11]) boiteEn(g, x - 0.14, 3.84, -21.7, x + 0.14, 4.1, -18.7);
      torche('z', -10.3, -1, -7.5, 3.2);
      matiereDe(g, 'roche', poutre);
      for (const z of [-16.2, -12.2, -8.2]) boiteEn(g, -18.7, 8.55, z - 0.28, -10.3, 8.9, z + 0.28);
      sarcophage(-13.4, -12.2, -11.9, -10.2, 0, 1.1, false);
      lampeHuile(-12.9, 1.15, -10.7);

      // ===========================================================================================
      // Crypte à balcon (nord)
      // ===========================================================================================
      const tR1 = [[-9.7, 9.7, 4.05, 4.55], [-0.6, 0.6, 2.6, 3.8]];
      const tR2 = [[-21.7, -18.7, 4.05, 7.9], [-16.5, -13.5, 0, 3.4]], tR3 = [[-21.7, -18.7, 4.05, 4.55], [-16.5, -13.5, 0, 3.4]];
      const tR4 = [[-6.5, -3.5, 0, 3.4], [3.5, 6.5, 0, 3.4], [-1.5, 1.5, 4.05, 7.9]];
      relief('x', -21.77, 1, -9.7, 9.7, 0, 4.1, 0.06, pierreO); relief('x', -21.77, 1, -9.7, 9.7, 4.5, 8.9, 0.06, pierreO);
      niches('x', -21.77, 1, -9.4, 9.4, [0.95, 2.3, 5.4, 6.95], 0.8, 0.9, tR1, 0.07);
      niches('z', -9.7, 1, -21.4, -10.6, [0.95, 2.3, 5.15, 6.5], 0.8, 0.9, tR2, 0);
      niches('z', 9.7, -1, -21.4, -10.6, [0.95, 2.3, 5.15, 6.5], 0.8, 0.9, tR3, 0);
      assises('x', -10.3, -1, -9.7, 9.7, 0, 8.9, tR4, 0.45);
      cadre('z', -9.7, 1, -16.5, -13.5, 0, 3.4); cadre('z', 9.7, -1, -16.5, -13.5, 0, 3.4);
      cadre('x', -10.3, -1, -6.5, -3.5, 0, 3.4); cadre('x', -10.3, -1, 3.5, 6.5, 0, 3.4);
      cadre('z', -9.7, 1, -21.7, -18.7, 4.5, 3.4);
      torche('x', -21.77, 1, 0, 3.2); torche('x', -10.3, -1, 7.6, 3.2);
      matiereDe(g, 'roche', poutre);
      for (const x of [-7.3, -3.65, 3.65, 7.3]) boiteEn(g, x - 0.28, 8.55, -21.7, x + 0.28, 8.9, -10.3);
      // balcon et passerelle : bandeaux, consoles et nervures dessous
      matiereDe(g, 'roche', ocre);
      boiteEn(g, -9.7, 4.06, -18.7, -1.5, 4.5, -18.64); boiteEn(g, 1.5, 4.06, -18.7, 9.7, 4.5, -18.64);
      boiteEn(g, -1.56, 4.06, -18.7, -1.5, 4.5, -10.3); boiteEn(g, 1.5, 4.06, -18.7, 1.56, 4.5, -10.3);
      matiereDe(g, 'roche', [0.4, 0.33, 0.23]);
      for (let x = -8.6; x <= 8.7; x += 2.15) if (Math.abs(x) > 1.6) { g.pousser(); g.deplacer(x, 3.75, -21.35); g.boite(0.36, 0.7, 0.8, 1, 1.6); g.depiler(); }
      matiereDe(g, 'roche', poutre);
      for (let z = -17.6; z <= -11; z += 2.2) boiteEn(g, -1.5, 3.84, z - 0.14, 1.5, 4.1, z + 0.14);
      // sarcophages, lampes à huile
      sarcophage(-6.5, -15.2, -4, -13.8, 0, 1.2, false);
      sarcophage(4, -15.2, 6.5, -13.8, 0, 1.2, true);
      lampeHuile(-6.1, 1.25, -14.2); lampeHuile(-4.4, 1.25, -14.8);
      matiereDe(g, 'beton', [0.48, 0.4, 0.3]);
      boiteEn(g, -2.4, 0, -21.6, 2.4, 0.012, -10.4);

      // ===========================================================================================
      // Salle du grand escalier (nord-est)
      // ===========================================================================================
      const tE1 = [[-16.5, -13.5, 0, 3.4], [-9, -6, 4.05, 7.9], [-9, -5.3, 4.05, 4.55]];
      const tE3 = [[14.5, 17.5, 0, 7.9], [10.3, 18.7, 4.05, 4.55]], tE4 = [[-8.5, -5.5, 0, 3.4]];
      assises('z', 10.3, 1, -21.7, -5.3, 0, 8.9, tE1, 0.45);
      assises('x', -21.77, 1, 10.3, 18.7, 0, 8.9, [], 0.45);
      assises('x', -5.3, -1, 10.3, 18.7, 0, 8.9, tE3, 0.45);
      moisi('z', 10.3, 1, -21.7, -5.3, 0, 1.3, 6, tE1);
      cadre('z', 10.3, 1, -16.5, -13.5, 0, 3.4); cadre('z', 18.7, -1, -8.5, -5.5, 0, 3.4);
      cadre('z', 10.3, 1, -9, -6, 4.5, 3.4);
      torche('z', 10.3, 1, -19, 3.2);
      matiereDe(g, 'roche', poutre);
      for (const z of [-19.2, -15.4, -11.6, -7.6]) boiteEn(g, 10.3, 8.55, z - 0.28, 18.7, 8.9, z + 0.28);
      // mur de l'escalier : niches qui montent avec les marches
      for (let z = -20.9; z < -9.6; z += 1.25) {
        const hz = 4.5 * (z + 0.4 + 21.7) / 12.7;
        niche('z', 18.7, -1, z, hz + 1.25, 0.78, 0.9, 0, true);
        if (hz + 2.6 < 7.6) niche('z', 18.7, -1, z, hz + 2.6, 0.78, 0.9, 0, true);
      }
      // flanc de l'escalier : assises inclinées
      g.matiere('roche');
      for (let k = 1; k < 10; k++) {
        const y = k * 0.45;
        const z0 = -21.7 + 12.7 * y / 4.5;
        if (z0 < -9.2) plat('z', 15.5, -1, z0 + 0.1, -9, y, y + 0.04, 0.012, joint);
      }
      // palier : bandeau, consoles dessous
      matiereDe(g, 'roche', ocre);
      boiteEn(g, 10.3, 4.06, -9.06, 15.5, 4.5, -9);
      matiereDe(g, 'roche', [0.4, 0.33, 0.23]);
      for (const x of [11.4, 13.6]) { g.pousser(); g.deplacer(x, 3.75, -5.7); g.boite(0.36, 0.7, 0.8, 1, 1.6); g.depiler(); }

      // ===========================================================================================
      // Caveau inondé (nord-est, en contrebas) : roche humide, laisse de l'ancienne eau, gouttes vertes
      // ===========================================================================================
      const rocheH = [0.47, 0.39, 0.28];
      relief('x', -21.77, 1, 19.3, 31.7, -2.5, 8.9, 0.14, rocheH);
      relief('z', 31.7, -1, -21.7, -5.3, -2.5, 8.9, 0.14, rocheH);
      relief('z', 19.3, 1, -21.7, -8.9, -2.5, 8.9, 0.12, rocheH); relief('z', 19.3, 1, -8.9, -5.3, 3.4, 8.9, 0.12, rocheH);
      relief('x', -5.3, -1, 19.3, 26.6, -2.5, 8.9, 0.12, rocheH); relief('x', -5.3, -1, 30.4, 31.7, -2.5, 8.9, 0.12, rocheH);
      relief('x', -5.3, -1, 26.6, 30.4, 3.4, 8.9, 0.12, rocheH);
      // laisse de l'eau d'autrefois et mousse sous elle
      g.matiere('roche');
      plat('x', -21.77, 1, 19.3, 31.7, -0.35, -0.22, 0.17, [0.2, 0.24, 0.12]);
      plat('z', 31.7, -1, -21.7, -5.3, -0.35, -0.22, 0.17, [0.2, 0.24, 0.12]);
      moisi('x', -21.77, 1, 19.3, 31.7, -2.5, -0.4, 12, []);
      moisi('z', 31.7, -1, -21.7, -5.3, -2.5, -0.4, 12, []);
      cadre('z', 19.3, 1, -8.5, -5.5, 0, 3.4); cadre('x', -5.3, -1, 27, 30, 0, 3.4);
      torche('z', 31.7, -1, -14, 1.2); torche('x', -21.77, 1, 22.6, 1.4);
      // gouttes vertes qui pendent de la voûte
      for (let i = 0; i < 14; i++) {
        const x = h.entre(20, 31), z = h.entre(-21, -6), l = h.entre(0.25, 0.7);
        matiereDe(g, 'roche', [0.22, 0.2, 0.14]);
        g.pointe([x, 8.9, z], [x, 8.9 - l, z], 0.08, 4);
        g.lueur(x, 8.9 - l - 0.04, z, 0.12, acide[0], acide[1], acide[2], 0.7);
      }
      // bord de la flaque : pierres plates, mousse ; pierre de gué moussue
      g.matiere('roche');
      sol(22.3, -16.2, 26.7, -16.0, -2.49, [0.16, 0.22, 0.08]); sol(22.3, -12.5, 26.7, -12.3, -2.49, [0.16, 0.22, 0.08]);
      matiereDe(g, 'roche', [0.2, 0.28, 0.1]);
      boiteEn(g, 23.86, -2.55, -14.89, 25.14, -2.42, -13.61);
      // coffrets d'ossuaire empilés contre le mur nord, sarcophage brisé
      for (let i = 0; i < 6; i++) {
        const x = 24.8 + i * 0.95, c = 0.5 + h() * 0.1;
        matiereDe(g, 'roche', [c, c * 0.88, c * 0.68]);
        boiteEn(g, x, -2.5, -21.77, x + 0.8, -2.15, -21.55);
        if (i % 2 === 0) boiteEn(g, x + 0.05, -2.15, -21.77, x + 0.75, -1.85, -21.57);
      }
      sarcophage(20.2, -20.8, 22.2, -19.2, -2.5, -1.3, true);
      lampeHuile(21.9, -1.2, -19.5);
    });
  };
