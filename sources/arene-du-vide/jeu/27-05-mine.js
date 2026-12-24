  // =============================================================================================
  // Mine de cristal : ambiance (n° 10) et décor (roche brun-violet en relief sur les faces qu'on voit,
  // veines de cristaux à fleur de paroi dans les galeries, grands amas de cristaux bleu-cyan dans la géode
  // et en haut du puits, treuil géant avec sa cage, boisages et lanternes de mineur, rails et wagonnets).
  // =============================================================================================
  AMBIANCES[10] = { // mine : roche brun-violet, lampes de mineur jaunes, cristaux bleu-cyan
    neon: [1, 0.76, 0.34], energie: [0.35, 0.85, 1], neb1: [0.2, 0.12, 0.3], neb2: [0.1, 0.22, 0.3], nebForce: 0.35,
    cielHaut: [0.008, 0.006, 0.014], cielBas: [0.03, 0.02, 0.035], ambCiel: [0.5, 0.42, 0.58], ambSol: [0.5, 0.36, 0.27],
    astres: [[0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]], [0, 1, 0, 0, 1, [0, 0, 0], [0, 0, 0]]],
  };
  TEINTES_DECOR.mine = { roche: [0.34, 0.25, 0.3], corps: true };   // mine close : pas de dessous par bloc
  DECORS.mine = function (D) {
    const { g, A, h } = D, roche = D.amb.roche;
    const bois = [0.36, 0.23, 0.13], boisFonce = [0.22, 0.14, 0.08], jaune = [1, 0.74, 0.32];
    const CYAN = [0.3, 0.82, 1], BLEU = [0.32, 0.5, 1], PALE = [0.72, 0.95, 1];
    const acier = [0.3, 0.29, 0.29], rouille = [0.42, 0.26, 0.16], fonce = [0.11, 0.11, 0.12];
    const norme = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

    // --- points pleins : solides (rampes : seulement sous leur pente), gaines d'ascenseur, lampes ----------
    const plein = (x, y, z) => {
      for (const s of A.S) {
        if (!(x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < s.y1)) continue;
        if (!s.r) return true;
        const t = s.r === 1 ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
        if (y < s.h0 + (s.h1 - s.h0) * t) return true;
      }
      return false;
    };
    const reserve = (x, y, z) => A.asc.some((a) => Math.hypot(x - a.x, z - a.z) < a.r + 0.4 && y > a.y - 0.2 && y < a.y + a.h + 1.5)
      || A.lum.some((l) => Math.hypot(x - l[0], y - l[1], z - l[2]) < 0.75);

    // --- relief de roche sur chaque face de terre qu'on voit : découpée en tronçons de 2,4 m, peinte par
    // bandes découvertes (au-dessus d'une rampe, entre deux dalles…), jamais sur une face qui donne sur le vide
    g.matiere('roche'); g.emissif(0);
    const relief = (s) => {
      const faces = [
        [[s.x0, s.z1], [0, -(s.z1 - s.z0)], [-1, 0]],
        [[s.x1, s.z0], [0, s.z1 - s.z0], [1, 0]],
        [[s.x0, s.z0], [s.x1 - s.x0, 0], [0, -1]],
        [[s.x1, s.z1], [-(s.x1 - s.x0), 0], [0, 1]],
      ];
      for (const [P, U, N] of faces) {
        const L = Math.hypot(U[0], U[1]);
        if (L < 1.2) continue;
        const ns = Math.max(1, Math.round(L / 2.4)), troncons = [];
        for (let k = 0; k < ns; k++) {
          const a0 = k / ns, a1 = (k + 1) / ns, bandes = [];
          const couvert = (y) => {
            let n = 0;
            for (const t of [0.15, 0.5, 0.85]) {
              const a = a0 + (a1 - a0) * t, x = P[0] + U[0] * a + N[0] * 0.3, z = P[1] + U[1] * a + N[1] * 0.3;
              if (plein(x, y, z) || reserve(x, y, z)) n++;
            }
            return n >= 2;
          };
          let haut = null;
          for (let y = s.y1 - 0.125; y > s.y0; y -= 0.25) {
            const c = couvert(y);
            if (!c && haut === null) haut = Math.min(s.y1 - 0.04, y + 0.125);
            else if (c && haut !== null) { bandes.push([y + 0.125, haut]); haut = null; }
          }
          if (haut !== null) bandes.push([s.y0, haut]);
          // vue : à 1 m devant, de l'air libre au-dessus d'un sol de l'arène
          const am = (a0 + a1) / 2, qx = P[0] + U[0] * am + N[0], qz = P[1] + U[1] * am + N[1];
          troncons.push(bandes.filter(([b, t]) => {
            if (t - b < 0.8) return false;
            for (const y of [b + 0.3, (b + t) / 2, t - 0.3]) if (!plein(qx, y, qz) && O.solSous(A, qx, y, qz, 40, 0, 0.05) > -1e8) return true;
            return false;
          }));
        }
        // tronçons voisins aux mêmes bandes : une seule paroi
        for (let k = 0; k < ns;) {
          let j = k + 1;
          const cle = JSON.stringify(troncons[k]);
          while (j < ns && JSON.stringify(troncons[j]) === cle) j++;
          const a0 = k / ns, a1 = j / ns;
          for (const [b, t] of troncons[k]) {
            paroi(g, [P[0] + U[0] * a0, b, P[1] + U[1] * a0], [U[0] * (a1 - a0), 0, U[1] * (a1 - a0)], [0, t - b, 0], [N[0], 0, N[1]], 0.2, 1.25, roche, 11 + (D.n++ % 97));
          }
          k = j;
        }
      }
    };
    for (const s of A.S) if (!s.r && O.MATIERES[s.m] === 'terre' && s.y1 - s.y0 >= 1.2) relief(s);
    // voûtes : dessous du toit du puits et des plafonds des géodes
    paroi(g, [-8, 27, -8], [16, 0, 0], [0, 0, 16], [0, -1, 0], 0.24, 1.1, roche, 23);
    doubler(D, () => { g.matiere('roche'); paroi(g, [-12, 20, -28], [20, 0, 0], [0, 0, 14], [0, -1, 0], 0.24, 1.15, roche, 29); });

    // --- cristaux : prisme hexagonal à pointe (pied b, direction d normée, longueur l, rayon r) -------------
    const cristal = (b, d, l, r, c, e, n) => {
      matiereDe(g, 'cristal', c, e);
      g.tube([b, [b[0] + d[0] * l * 0.72, b[1] + d[1] * l * 0.72, b[2] + d[2] * l * 0.72], [b[0] + d[0] * l, b[1] + d[1] * l, b[2] + d[2] * l]], [r, r * 0.94, 0], n || (l < 0.8 ? 4 : 6));
    };
    // Amas qui sort d'une paroi : pied (x, y, z), normale N, taille t, n cristaux ; rien sous « bas ».
    const amas = (x, y, z, N, t, n, bas) => {
      N = norme(N);
      const U = Math.abs(N[1]) > 0.9 ? [1, 0, 0] : norme([-N[2], 0, N[0]]), V = croix(U, N);
      for (let i = 0; i < n; i++) {
        const k = i === 0 ? 1 : h.entre(0.35, 0.85);
        const au = i === 0 ? h.entre(-0.15, 0.15) : h.entre(-0.9, 0.9), av = i === 0 ? h.entre(0, 0.3) : h.entre(-0.5, 0.9);
        const d = norme([N[0] + U[0] * au + V[0] * av, N[1] + U[1] * au + V[1] * av, N[2] + U[2] * au + V[2] * av]);
        const ou = i === 0 ? 0 : h.entre(-0.35, 0.35) * t, ov = i === 0 ? 0 : h.entre(-0.25, 0.25) * t;
        const l = t * k, r = l * h.entre(0.12, 0.17), c = h() < 0.3 ? BLEU : CYAN, e = h.entre(0.45, 0.8);
        const b = [x + U[0] * ou + V[0] * ov - N[0] * 0.2, y + U[1] * ou + V[1] * ov - N[1] * 0.2, z + U[2] * ou + V[2] * ov - N[2] * 0.2];
        if (Math.min(b[1], b[1] + d[1] * l) - r < bas) continue;
        cristal(b, d, l, r, c, e);
        // éclat pâle au bout des plus grands
        if (l > 1.6) cristal([b[0] + d[0] * l * 0.55, b[1] + d[1] * l * 0.55, b[2] + d[2] * l * 0.55], d, l * 0.47, r * 0.5, PALE, 0.9, 4);
      }
      g.emissif(0);
      g.lueur(x + N[0] * t * 0.45, y + N[1] * t * 0.45, z + N[2] * t * 0.45, t * 1.8, 0.35, 0.8, 1, 0.18);
    };
    // Filon à fleur de paroi (galeries) : gros prismes à deux pointes couchés dans la roche, l'axe enfoncé
    // pour que seule l'arête sorte (0,23 m au plus) : un trait de cristal de 1 à 2,5 m qui luit dans le mur.
    const veine = (x, y, z, N, n, t) => {
      t = t || 2;
      const U = norme([-N[2], 0, N[0]]);
      for (let i = 0; i < n; i++) {
        const a = (i === 0 ? h.entre(-0.5, 0.5) : h.entre(-1.3, 1.3)) + (h() < 0.5 ? 0 : Math.PI);
        const l = t * (i === 0 ? 1 : h.entre(0.45, 0.75)), r = Math.min(0.5, l * 0.2), prof = r - 0.23;
        const d = [U[0] * Math.cos(a), Math.sin(a), U[2] * Math.cos(a)];
        const o = i === 0 ? 0 : h.entre(-0.22, 0.22) * t, oy = i === 0 ? 0 : h.entre(-0.16, 0.16) * t;
        const c = [x + U[0] * o - N[0] * prof, y + oy, z + U[2] * o - N[2] * prof];
        const p = (k) => [c[0] + d[0] * l * k, c[1] + d[1] * l * k, c[2] + d[2] * l * k];
        matiereDe(g, 'cristal', i === 0 ? CYAN : h() < 0.5 ? BLEU : CYAN, h.entre(0.6, 0.9));
        g.tube([p(-0.5), p(-0.3), p(0.3), p(0.5)], [0, r, r, 0], 6);
      }
      g.emissif(0);
      g.lueur(x + N[0] * 0.45, y, z + N[2] * 0.45, t * 1.1, 0.35, 0.8, 1, 0.16);
    };

    // --- boisages : poteau contre la paroi, chapeau sous le plafond qui traverse la galerie --------------
    // F : face de paroi { axe : 'z' (face à z = w) ou 'x', w, s : sens de la normale }, a : position le long.
    const pave = (F, a0, a1, d0, d1, y0, y1) => {
      const p = F.w + F.s * d0, q = F.w + F.s * d1;
      if (F.axe === 'z') boiteEn(g, a0, y0, Math.min(p, q), a1, y1, Math.max(p, q));
      else boiteEn(g, Math.min(p, q), y0, a0, Math.max(p, q), y1, a1);
    };
    const pt = (F, a, d, y) => (F.axe === 'z' ? [a, y, F.w + F.s * d] : [F.w + F.s * d, y, a]);
    const cadreOk = (F, a, yf, yc, portee) => {
      if (!plein(...pt(F, a, -0.25, yf + 2))) return false;              // trou dans la paroi
      for (let d = 0.2; d < portee; d += 0.5) {
        const [x, , z] = pt(F, a, d, 0);
        if (!plein(x, yc + 0.1, z)) return false;                          // pas de plafond
        const sol = O.solSous(A, x, yc - 0.3, z, yc - yf + 1, 0, 0.14);
        if (Math.abs(sol - yf) > 0.3) return false;                        // rampe, trou ou vide dessous
      }
      return true;
    };
    let lanternes = 0;
    const cadre = (F, a, yf, yc, portee, ep) => {
      if (!cadreOk(F, a, yf, yc, portee)) return;
      matiereDe(g, 'roche', bois);
      pave(F, a - 0.15, a + 0.15, 0, 0.22, yf, yc);
      matiereDe(g, 'roche', boisFonce);
      pave(F, a - 0.13, a + 0.13, 0, portee, yc - ep, yc);
      // une lanterne de mineur sur un poteau sur deux, contre la paroi
      if (lanternes++ % 2 === 0) {
        matiereDe(g, 'metal', fonce);
        pave(F, a + 0.15, a + 0.43, 0, 0.2, yf + 2, yf + 2.38);
        peint(g, jaune, 1);
        pave(F, a + 0.2, a + 0.38, 0.2, 0.22, yf + 2.06, yf + 2.32);
        g.emissif(0);
        g.lueur(...pt(F, a + 0.31, 0.3, yf + 2.18), 1.3, 1, 0.72, 0.32, 0.3);
      }
    };
    // galeries en couronne (nord et ouest, puis le demi-tour) ; galeries de roulage
    const NIVEAUX = [[5, 9.1], [10, 14.1], [15, 20]];
    doubler(D, () => {
      for (const [yf, yc] of NIVEAUX) {
        for (let a = -10.5; a <= 10.5; a += 3) {
          cadre({ axe: 'z', w: -13, s: 1 }, a, yf, yc, 4.9, 0.22);
          cadre({ axe: 'x', w: -13, s: 1 }, a, yf, yc, 4.9, 0.22);
        }
      }
      // galerie de roulage (fond, vers la salle) : poteaux des deux côtés, chapeau d'un mur à l'autre
      for (const x of [-16.6, -14.1, -11.6, -9.1]) {
        matiereDe(g, 'roche', bois);
        boiteEn(g, x - 0.15, 0, -2, x + 0.15, 4.1, -1.78); boiteEn(g, x - 0.15, 0, 1.78, x + 0.15, 4.1, 2);
        matiereDe(g, 'roche', boisFonce);
        boiteEn(g, x - 0.13, 3.88, -2, x + 0.13, 4.1, 2);
      }
      // galerie haute (vers la mezzanine)
      for (const x of [-16.8, -14.9]) {
        matiereDe(g, 'roche', bois);
        boiteEn(g, x - 0.15, 5, -2, x + 0.15, 9, -1.78); boiteEn(g, x - 0.15, 5, 1.78, x + 0.15, 9, 2);
        matiereDe(g, 'roche', boisFonce);
        boiteEn(g, x - 0.13, 8.82, -2, x + 0.13, 9, 2);
      }
    });

    // --- bords des galeries sur le puits : deux planches à fleur des dalles ---------------------------
    doubler(D, () => {
      for (const [y0, y1] of [[9.1, 10], [14.1, 15], [20, 20.9]]) {
        matiereDe(g, 'roche', bois);
        boiteEn(g, -8, y0 + 0.08, -8, 8, y0 + 0.42, -7.93); boiteEn(g, -8, y0 + 0.48, -8, 8, y1 - 0.06, -7.93);
        boiteEn(g, -8.07, y0 + 0.08, -8, -8, y0 + 0.42, 8); boiteEn(g, -8.07, y0 + 0.48, -8, -8, y1 - 0.06, 8);
        matiereDe(g, 'metal', fonce);
        for (let a = -7; a <= 7; a += 3.5) boiteEn(g, a - 0.05, y0 + 0.05, -7.93, a + 0.05, y1 - 0.03, -7.9);
      }
    });

    // --- lanternes autour des globes des lampes ---------------------------------------------------------
    const capot = (x, y, z, yc) => {
      matiereDe(g, 'metal', fonce);
      g.segment([x, yc, z], [x, y + 0.2, z], 0.03, 0.03, 4);
      g.pousser(); g.deplacer(x, y + 0.1, z); g.cylindre(0.24, 0.07, 0.12, 10); g.depiler();
    };
    doubler(D, () => {
      capot(-11, 8.8, -5, 9.1); capot(-6, 13.8, -11, 14.1); capot(-11, 19.6, 6, 20); capot(-25, 8.8, -4, 9.1); capot(-12, 3.7, 0, 4.1);
      // lampe de paroi au fond du puits
      matiereDe(g, 'metal', fonce);
      boiteEn(g, -8, 3.05, -5.16, -7.95, 3.78, -4.84);
      g.segment([-7.95, 3.68, -5], [-7.75, 3.68, -5], 0.03, 0.03, 4);
      g.pousser(); g.deplacer(-7.75, 3.5, -5); g.cylindre(0.2, 0.06, 0.12, 10); g.depiler();
    });

    // --- le treuil en haut du puits : tambour, roue dentée, moteur, portique, câbles et cage -----------
    const ty = 23.8, tz = -1.5;
    // tournerZ(-π/2) couche le cylindre vers -x : on part donc de x1
    const longX = (x0, x1, y, z, r1, r2, n) => { g.pousser(); g.deplacer(x1, y, z); g.tournerZ(-Math.PI / 2); g.cylindre(r1, r2, x1 - x0, n); g.depiler(); };
    matiereDe(g, 'metal', rouille);
    longX(-4, 4, ty, tz, 1.5, 1.5, 22);
    matiereDe(g, 'metal', fonce);
    longX(-3.75, -0.35, ty, tz, 1.57, 1.57, 22); longX(0.35, 3.75, ty, tz, 1.57, 1.57, 22);   // câble enroulé
    matiereDe(g, 'metal', acier);
    for (const x of [-4.15, -0.12, 3.95]) longX(x, x + 0.2, ty, tz, 1.95, 1.95, 22);           // joues
    longX(-8, 8, ty, tz, 0.22, 0.22, 10);                                                      // axe
    for (const s of [-1, 1]) {
      boiteEn(g, s > 0 ? 7.25 : -8, ty - 0.75, tz - 0.65, s > 0 ? 8 : -7.25, ty + 0.55, tz + 0.65);
      boiteEn(g, s > 0 ? 7.5 : -8, 21.1, tz - 0.4, s > 0 ? 8 : -7.5, ty - 0.75, tz + 0.4);
    }
    // grande roue dentée et pignon
    const gx = 5.15;
    matiereDe(g, 'metal', rouille);
    for (let i = 0; i < 18; i++) {
      const a0 = i / 18 * Math.PI * 2, a1 = (i + 1) / 18 * Math.PI * 2;
      g.segment([gx, ty + Math.cos(a0) * 2.3, tz + Math.sin(a0) * 2.3], [gx, ty + Math.cos(a1) * 2.3, tz + Math.sin(a1) * 2.3], 0.14, 0.14, 5);
    }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3; g.segment([gx, ty, tz], [gx, ty + Math.cos(a) * 2.25, tz + Math.sin(a) * 2.25], 0.09, 0.09, 4); }
    matiereDe(g, 'metal', acier);
    longX(gx - 0.3, gx + 0.3, ty, tz, 0.48, 0.48, 12);
    for (let i = 0; i < 32; i++) { g.pousser(); g.deplacer(gx, ty, tz); g.tournerX(i / 32 * Math.PI * 2); g.deplacer(0, 2.47, 0); g.boite(0.22, 0.2, 0.17); g.depiler(); }
    longX(gx - 0.18, gx + 0.18, 20.95, tz, 0.42, 0.42, 12);
    matiereDe(g, 'metal', [0.22, 0.27, 0.24]);
    boiteEn(g, 5.5, 20.45, tz - 0.6, 8, 21.45, tz + 0.6);                                       // moteur contre le mur
    longX(gx + 0.18, 5.5, 20.95, tz, 0.1, 0.1, 8);
    for (let x = 5.9; x < 7.9; x += 0.35) boiteEn(g, x, 20.4, tz - 0.66, x + 0.12, 21.5, tz + 0.66);
    peint(g, [1, 0.5, 0.15], 1); boiteEn(g, 6.6, 21.15, tz + 0.66, 6.8, 21.3, tz + 0.68); g.emissif(0);
    // portique : poutres en acier sous le tambour, contrefiches vers les paliers
    matiereDe(g, 'metal', acier);
    for (const z of [-3.9, 2.05]) { boiteEn(g, -8, 21.1, z - 0.18, 8, 21.18, z + 0.18); boiteEn(g, -8, 21.18, z - 0.04, 8, 21.52, z + 0.04); boiteEn(g, -8, 21.52, z - 0.18, 8, 21.6, z + 0.18); }
    for (const x of [-6.2, 6.2]) boiteEn(g, x - 0.17, 21.1, -3.9, x + 0.17, 21.6, 2.05);
    for (const s of [-1, 1]) for (const z of [-3.9, 2.05]) g.segment([s * 6.2, 21.6, z], [s * 7.3, ty - 0.6, tz + (z > 0 ? 0.4 : -0.4)], 0.07, 0.07, 4);
    // câbles et cage suspendue au-dessus du puits (hors d'atteinte : le bas de la cage est à 20,3 m)
    const cz = tz + 1.57;
    matiereDe(g, 'metal', fonce);
    for (const x of [-0.55, 0.55]) g.segment([x, ty, cz], [x, 21.75, cz], 0.04, 0.04, 4);
    matiereDe(g, 'metal', [0.5, 0.38, 0.12]);
    boiteEn(g, -0.8, 20.3, cz - 0.8, 0.8, 20.4, cz + 0.8); boiteEn(g, -0.8, 21.62, cz - 0.8, 0.8, 21.72, cz + 0.8);
    for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) boiteEn(g, x - 0.05, 20.4, cz + z - 0.05, x + 0.05, 21.62, cz + z + 0.05);
    matiereDe(g, 'metal', fonce);
    for (let k = -0.45; k <= 0.46; k += 0.3) {
      boiteEn(g, k - 0.02, 20.4, cz - 0.78, k + 0.02, 21.62, cz - 0.74); boiteEn(g, k - 0.02, 20.4, cz + 0.74, k + 0.02, 21.62, cz + 0.78);
      boiteEn(g, -0.78, 20.4, cz + k - 0.02, -0.74, 21.62, cz + k + 0.02); boiteEn(g, 0.74, 20.4, cz + k - 0.02, 0.78, 21.62, cz + k + 0.02);
    }
    boiteEn(g, -0.85, 21.72, cz - 0.1, 0.85, 21.82, cz + 0.1);
    peint(g, jaune, 1); boiteEn(g, -0.12, 21.42, cz - 0.12, 0.12, 21.6, cz + 0.12); g.emissif(0);
    g.lueur(0, 21.1, cz, 1.6, 1, 0.72, 0.32, 0.28);
    // projecteur du treuil (autour du globe de la lampe du puits)
    matiereDe(g, 'metal', fonce);
    boiteEn(g, -0.06, 21.6, 1.99, 0.06, 22.05, 2.11);
    g.pousser(); g.deplacer(0, 22.32, 2); g.cylindre(0.32, 0.12, 0.2, 12); g.depiler();
    // amas de cristaux qui percent le chevalement (au-dessus de tout ce que les pilotes atteignent)
    doubler(D, () => {
      amas(-5, 24.4, -8, [0, -0.15, 1], 3.3, 6, 20.4); amas(5.6, 23, -8, [0, 0.1, 1], 2.4, 5, 20.4);
      amas(0.8, 26.2, -8, [0, -0.3, 1], 1.8, 4, 20.4);
      amas(-8, 23.6, -5.8, [1, -0.1, 0], 2.7, 5, 20.4); amas(-8, 25.3, 4.6, [1, -0.25, 0], 2.9, 5, 20.4);
      // filons sur les piliers d'angle du puits
      veine(-7, 12.4, -8.7, [1, 0, 0], 2, 1.5); veine(-8.7, 7.4, -8, [0, 0, 1], 2, 1.8); veine(-8.2, 17.5, -8, [0, 0, 1], 2, 1.6);
    });

    // --- galeries : veines de cristaux à hauteur d'yeux sur les parois du fond -------------------------
    doubler(D, () => {
      NIVEAUX.forEach(([yf], n) => {
        for (const a of [[-6, 6], [-9, 3], [-3, 9]][n]) {
          const y = yf + 1.5 + (a > 0 ? 0.5 : 0);
          if (plein(a, y, -13.2) && !reserve(a, y, -12.8)) veine(a, y, -13, [0, 0, 1], 3, 2.3);
          if (plein(-13.2, y, -a) && !reserve(-12.8, y, -a)) veine(-13, y + 0.3, -a, [1, 0, 0], 3, 2.1);
        }
      });
      // fond du puits : parois nord et ouest
      veine(-2.5, 2.4, -8, [0, 0, 1], 3, 2.4); veine(-8, 2, 6.2, [1, 0, 0], 2, 1.6);
      // galerie de roulage
      veine(-12.4, 1.9, -2, [0, 0, 1], 2, 2); veine(-15.6, 2.4, 2, [0, 0, -1], 2, 1.6);
    });

    // --- la géode : grands amas sur les parois et la voûte, colonnes gainées de prismes ---------------
    doubler(D, () => {
      // paroi nord (le sol est à 10 m : rien sous 14,6 m ; le socle de cristal monte à 11,2 m)
      amas(-1, 17, -28, [0, 0.25, 1], 3.7, 8, 15.8); amas(5, 16, -28, [0.1, 0.15, 1], 2.7, 6, 14.7);
      amas(-7.6, 18.2, -28, [0.1, 0, 1], 2.2, 5, 14.7); amas(2.4, 19.3, -28, [0, -0.2, 1], 1.5, 3, 14.7);
      // paroi est (loin de la corniche) et paroi ouest (au-dessus de la rampe)
      amas(8, 16, -24.6, [-1, 0.2, 0], 2.8, 6, 14.7); amas(8, 17.9, -20.6, [-1, 0.1, 0], 1.7, 4, 17);
      amas(-12, 17.8, -25.6, [1, 0.25, 0], 2.2, 5, 17); amas(-12, 19.2, -21, [1, -0.1, 0], 1.1, 3, 18.4);
      g.lueur(-1, 15, -23, 10, 0.3, 0.75, 1, 0.07);
      // voûte : lustre au-dessus du centre (la lampe bleue brille à sa pointe) et stalactites
      matiereDe(g, 'cristal', CYAN, 0.7);
      g.tube([[-1, 20.3, -23], [-1, 18.6, -23], [-1, 17.12, -23]], [0.44, 0.4, 0], 6);
      amas(-1, 20, -23, [0, -1, 0], 2.2, 6, 17.4);
      amas(-9, 20, -26, [0, -1, 0], 2.1, 4, 17.2); amas(4.5, 20, -26.8, [0, -1, 0], 2.7, 5, 15.4);
      amas(6.4, 20, -20.6, [0, -1, 0], 1.3, 3, 18.6); amas(2, 20, -24.4, [0, -1, 0], 2.1, 4, 15.4);
      amas(-4.2, 20, -24.6, [0, -1, 0], 1.9, 4, 15.6); amas(-10.4, 20, -22.2, [0, -1, 0], 1.5, 3, 17.4);
      amas(-5, 20, -19.8, [0, -1, 0], 0.6, 3, 19.4);
      // colonnes : prismes à leurs angles (à fleur), amas qui en sortent tout en haut
      for (const [x0, z0, x1, z1] of [[-8, -26, -6, -24], [4, -24.5, 6, -22.5]]) {
        // gaine : prismes dressés aux angles (axe sur l'angle, rayon 0,28) et au milieu des faces (axe 0,22 m
        // dedans, rayon 0,5) : rien ne sort de plus de 0,3 m ; leurs pointes s'étagent de 12 à 19,5 m
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        for (const [x, z, r] of [[x0, z0, 0.28], [x1, z0, 0.28], [x0, z1, 0.28], [x1, z1, 0.28], [cx, z0 + 0.22, 0.5], [cx, z1 - 0.22, 0.5], [x0 + 0.22, cz, 0.5], [x1 - 0.22, cz, 0.5]]) {
          cristal([x, 10, z], [0, 1, 0], h.entre(2.2, 9.5), r, h() < 0.5 ? CYAN : BLEU, h.entre(0.55, 0.8));
        }
        amas(x1, 18.2, cz, [1, 0.3, 0], 1.6, 3, 17.4); amas((x0 + x1) / 2, 18.4, z1, [0, 0.3, 1], 1.6, 3, 17.4);
        g.lueur((x0 + x1) / 2, 12.5, z1 + 0.5, 3.2, 0.35, 0.8, 1, 0.12);
      }
      // socle de cristal : prismes dressés à fleur
      for (const [x, z, l] of [[-4.4, -27.6, 1.9], [-2.4, -27.6, 1.5], [-4.4, -26.4, 1.3], [-2.4, -26.4, 2]]) cristal([x, 10, z], [0, 1, 0], l, 0.25, CYAN, 0.7);
      // frange de petits cristaux sous la corniche
      for (let x = -8.6; x < 7.6; x += 1.45) cristal([x + h.entre(-0.3, 0.3), 14.12, -17.1], norme([h.entre(-0.3, 0.3), -1, -0.25]), h.entre(0.18, 0.28), 0.06, h() < 0.5 ? CYAN : PALE, 0.8);
      g.emissif(0);
      // fissures lumineuses au sol de la géode
      fissures(D, 10.006, (i) => [i % 2 ? -7 : 5, i % 2 ? -23.8 : -22.4, h.entre(0, Math.PI * 2)], 6, 5, 0.045, [0.3, 0.8, 1], 0.9,
        (x, z) => x > -9.2 && x < 7.6 && z > -27.6 && z < -17.6 && !(x > -8.2 && x < -5.8 && z > -26.2 && z < -23.8) && !(x > 3.8 && x < 6.2 && z > -24.7 && z < -22.3));
    });

    // --- fond du puits : fissures qui rayonnent sous la zone, rails et wagonnets ------------------------
    fissures(D, 0.006, (i) => [Math.cos(i * 1.256) * 1.2, Math.sin(i * 1.256) * 1.2, i * 1.256 + Math.PI / 2 + 0.2], 10, 6, 0.05, [0.3, 0.8, 1], 0.85,
      (x, z) => Math.abs(x) < 7.5 && Math.abs(z) < 7.5 && !(Math.abs(x) > 5.6 && Math.abs(z) > 1.6 && Math.abs(z) < 4.4));
    g.lueur(0, 0.3, 0, 4.5, 0.35, 0.8, 1, 0.1);
    // rail : deux barres sur leurs traverses, à fleur du sol (moins de 0,1 m)
    const rail = (x0, z0, x1, z1, y) => {
      const L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L, px = -uz * 0.36, pz = ux * 0.36;
      matiereDe(g, 'roche', boisFonce);
      for (let d = 0.3; d < L; d += 1.2) g.segment([x0 + ux * d - px * 1.5, y + 0.025, z0 + uz * d - pz * 1.5], [x0 + ux * d + px * 1.5, y + 0.025, z0 + uz * d + pz * 1.5], 0.05, 0.05, 4);
      matiereDe(g, 'metal', [0.46, 0.42, 0.38]);
      for (const s of [-1, 1]) g.segment([x0 + px * s, y + 0.065, z0 + pz * s], [x1 + px * s, y + 0.065, z1 + pz * s], 0.042, 0.042, 4);
    };
    // wagonnet : roues sur les longs côtés, rebord, minerai luisant à fleur du dessus
    const wagon = (x0, z0, x1, z1, y0, y1) => {
      const surX = x1 - x0 >= z1 - z0;
      matiereDe(g, 'metal', fonce);
      for (const s of [0, 1]) for (const t of [0.22, 0.78]) {
        if (surX) { const x = x0 + (x1 - x0) * t, z = s ? z1 : z0; g.pousser(); g.deplacer(x, y0 + 0.3, s ? z - 0.05 : z + 0.05); g.tournerX(Math.PI / 2); g.deplacer(0, -0.08, 0); g.cylindre(0.3, 0.3, 0.16, 6); g.depiler(); }
        else { const z = z0 + (z1 - z0) * t, x = s ? x1 : x0; g.pousser(); g.deplacer(s ? x - 0.05 : x + 0.05, y0 + 0.3, z); g.tournerZ(Math.PI / 2); g.deplacer(0, -0.08, 0); g.cylindre(0.3, 0.3, 0.16, 6); g.depiler(); }
      }
      matiereDe(g, 'metal', [0.3, 0.2, 0.13]);
      boiteEn(g, x0 - 0.06, y1 - 0.12, z0 - 0.06, x1 + 0.06, y1 + 0.05, z0 + 0.06); boiteEn(g, x0 - 0.06, y1 - 0.12, z1 - 0.06, x1 + 0.06, y1 + 0.05, z1 + 0.06);
      boiteEn(g, x0 - 0.06, y1 - 0.12, z0, x0 + 0.06, y1 + 0.05, z1); boiteEn(g, x1 - 0.06, y1 - 0.12, z0, x1 + 0.06, y1 + 0.05, z1);
      matiereDe(g, 'roche', [0.16, 0.12, 0.15]);
      boiteEn(g, x0 + 0.1, y1, z0 + 0.1, x1 - 0.1, y1 + 0.03, z1 - 0.1);
      for (let i = 0; i < 2; i++) {
        const x = h.entre(x0 + 0.3, x1 - 0.3), z = h.entre(z0 + 0.3, z1 - 0.3);
        cristal([x, y1 + 0.02, z], norme([h.entre(-1, 1), 0.06, h.entre(-1, 1)]), h.entre(0.3, 0.5), 0.05, CYAN, 0.9);
      }
      g.emissif(0);
    };
    doubler(D, () => {
      rail(-5.6, -3.9, 5.8, -3.9, 0); wagon(1.6, -4.6, 4.2, -3.2, 0, 1.3);
      // galerie de roulage et salle de chargement
      rail(-31.6, 2.2, -22, 2.2, 0); rail(-22, 2.2, -19.6, 0.8, 0); rail(-19.6, 0.8, -8.3, 0.8, 0); rail(-31.6, -6.2, -22.4, -6.2, 0);
      wagon(-12.6, 0.2, -10, 1.4, 0, 1.3); wagon(-27.4, -6.8, -24.8, -5.6, 0, 1.3); wagon(-26.6, 1.6, -24, 2.8, 0, 1.3);
      // première couronne
      rail(-11.7, -12.6, -11.7, -3.5, 5); rail(-11.7, -2.65, -8.2, -2.65, 5);
      wagon(-12.4, -7, -11, -4.6, 5, 6.3); wagon(-10.4, -3.4, -8, -1.9, 5, 6.3);
      // butoirs à plat au bout des voies
      peint(g, [0.85, 0.62, 0.1], 0);
      boiteEn(g, -31.9, 0, 1.6, -31.7, 0.09, 2.8); boiteEn(g, -31.9, 0, -6.8, -31.7, 0.09, -5.6); boiteEn(g, -12.3, 5, -12.85, -11.1, 5.09, -12.65);
    });

    // --- salle de chargement : poutres du plafond, poteaux, goulotte de la trémie, cristaux hauts ------
    doubler(D, () => {
      for (const x of [-30.4, -27.4, -24.4, -19.5]) {
        matiereDe(g, 'roche', boisFonce);
        boiteEn(g, x - 0.16, 8.86, -9, x + 0.16, 9.1, 9);
        if (x < -21) { matiereDe(g, 'roche', bois); boiteEn(g, x - 0.16, 0, -9, x + 0.16, 8.86, -8.78); }
      }
      matiereDe(g, 'roche', bois);
      boiteEn(g, -21.07, 4.52, -9, -21, 4.98, 9);                                                  // bord de la mezzanine
      // goulotte collée à la paroi au-dessus de la trémie
      matiereDe(g, 'metal', rouille);
      boiteEn(g, -32, 2.2, -5.4, -31.8, 6.4, -3.4); boiteEn(g, -32, 2.2, -5.5, -31.78, 6.4, -5.4); boiteEn(g, -32, 2.2, -3.4, -31.78, 6.4, -3.3);
      matiereDe(g, 'metal', fonce);
      boiteEn(g, -30, 1.95, -6.5, -29.75, 2.25, -2.3);
      matiereDe(g, 'roche', [0.16, 0.12, 0.15]);
      boiteEn(g, -31.9, 2.2, -6.3, -29.9, 2.24, -2.5);
      // cristaux hauts sur les parois (hors d'atteinte du sol, de la trémie et des wagonnets)
      amas(-32, 6.8, 1, [1, 0.2, 0], 2.5, 6, 4.5); amas(-32, 7.4, -7.6, [1, 0.1, 0.2], 1.6, 4, 6.6); amas(-32, 7.7, 5, [1, 0, -0.2], 1.5, 4, 5.4);
      amas(-29, 6.8, -9, [0, 0.2, 1], 2, 4, 4.5); amas(-24.4, 7.2, -9, [0, 0.15, 1], 2.5, 5, 5.8);
      amas(-30.4, 7.3, 9, [0, 0.2, -1], 1.6, 4, 6.2);
      for (const [x, z] of [[-27, -3], [-23.5, 4.2], [-29.5, 1.5]]) amas(x, 9.1, z, [0, -1, 0], 1.5, 4, 6.8);
      veine(-18.8, 2.3, -9, [0, 0, 1], 2, 2); veine(-28, 2.6, 9, [0, 0, -1], 3, 2.4);
    });
  };
