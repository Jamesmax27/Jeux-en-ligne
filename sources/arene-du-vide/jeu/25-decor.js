  // =============================================================================================
  // Décor des arènes, sans collision : ajouté au maillage fixe de chaque arène par construireArene.
  // Règle : rien dans l'espace où l'on joue. Le décor est collé aux solides (0,3 m au plus), sous les sols
  // (dessous des plateformes, corps de l'astéroïde), au-dessus de ce qu'un saut atteint, ou hors des bornes.
  // Coordonnées de la simulation (x est, y haut, z sud) : construireArene a déjà posé le miroir z → −z.
  // Le hasard est fixé par l'arène : le même décor sur tous les appareils et à chaque partie. Tout ce qui
  // est tracé par doubler() l'est deux fois, la seconde tournée d'un demi-tour (symétrie des arènes).
  // =============================================================================================

  // Hasard du décor (suite fixée par une graine) ; etat() / reprendre(e) pour rejouer la même suite.
  function hasardDecor(graine) {
    let a = graine >>> 0;
    const f = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.entre = (a0, b0) => a0 + (b0 - a0) * f();
    f.etat = () => a;
    f.reprendre = (e) => { a = e; };
    return f;
  }
  // Bruit lisse 2D (valeurs sur une grille, interpolées) : reliefs des parois.
  function bruitDecor(x, y, s) {
    const h = (i, j) => {
      let t = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(s | 0, 2246822519);
      t = Math.imul(t ^ (t >>> 13), 1274126177);
      return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
    };
    const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v);
  }

  // Le point (x, y, z) est-il dans un solide de l'arène ?
  function dansUnSolide(A, x, y, z) {
    for (const s of A.S) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < s.y1) return true;
    return false;
  }
  // Rien sous le solide (5 points de son dessous) : il flotte au-dessus du vide.
  function flotte(A, s) {
    const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
    for (const [x, z] of [[cx, cz], [s.x0 + 0.3, s.z0 + 0.3], [s.x1 - 0.3, s.z1 - 0.3], [s.x0 + 0.3, s.z1 - 0.3], [s.x1 - 0.3, s.z0 + 0.3]]) {
      if (O.solSous(A, x, s.y0 - 0.05, z, 400, 0, 0.05) > -1e8) return false;
    }
    return true;
  }

  // Trace fn() puis fn() tourné d'un demi-tour (le hasard rejoue la même suite).
  function doubler(D, fn) {
    const e = D.h.etat();
    fn();
    D.h.reprendre(e);
    D.g.pousser(); D.g.tournerY(Math.PI); fn(); D.g.depiler();
  }
  function peint(g, c, e) { g.matiere('peinture'); g.couleur(c[0], c[1], c[2]); g.emissif(e === undefined ? 0 : e); }
  function matiereDe(g, m, c, e) { g.matiere(m); g.couleur(c[0], c[1], c[2]); g.emissif(e || 0); }

  // Paroi en relief sur une face d'un bloc : grille déformée vers l'extérieur (bords tenus à plat), couleurs
  // plus sombres dans les creux. P : coin, U et V : côtés (vecteurs), N : normale vers l'extérieur.
  function paroi(g, P, U, V, N, amp, pas, c0, graine) {
    const lu = Math.hypot(U[0], U[1], U[2]), lv = Math.hypot(V[0], V[1], V[2]);
    const nu = Math.max(1, Math.round(lu / pas)), nv = Math.max(1, Math.round(lv / pas));
    const pts = [], cols = [], tris = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = i / nu, b = j / nv;
      const x = P[0] + U[0] * a + V[0] * b, y = P[1] + U[1] * a + V[1] * b, z = P[2] + U[2] * a + V[2] * b;
      const bord = i === 0 || j === 0 || i === nu || j === nv ? 0 : 1;
      // relief : deux octaves
      const k = bruitDecor((x + z) * 0.55, y * 0.55, graine) * 0.7 + bruitDecor((x - z) * 1.4, y * 1.4, graine + 7) * 0.3;
      const d = bord * amp * k;
      pts.push([x + N[0] * d, y + N[1] * d, z + N[2] * d]);
      const t = 0.72 + 0.5 * k;
      cols.push([c0[0] * t, c0[1] * t, c0[2] * t]);
    }
    const w = nu + 1;
    // sens direct vu de l'extérieur : (U × V) · N > 0 → (p, p+1, p+w+1), sinon l'inverse
    const croix = [U[1] * V[2] - U[2] * V[1], U[2] * V[0] - U[0] * V[2], U[0] * V[1] - U[1] * V[0]];
    const direct = croix[0] * N[0] + croix[1] * N[1] + croix[2] * N[2] > 0;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const p = j * w + i;
      if (direct) { tris.push([p, p + 1, p + w + 1]); tris.push([p, p + w + 1, p + w]); }
      else { tris.push([p, p + w + 1, p + 1]); tris.push([p, p + w, p + w + 1]); }
    }
    g.libre(pts, tris, cols);
  }

  // Faces verticales d'un bloc de roche (ou de glace) en relief : seulement la partie découverte de chaque
  // face (du haut jusqu'au premier solide qui la couvre, comme un sol au pied d'un rempart).
  function parois(D, s, c0, amp) {
    const { g, A } = D;
    if (s.y1 - s.y0 < 1.2) return;
    const faces = [
      [[s.x0, s.z1], [0, -(s.z1 - s.z0)], [-1, 0]],
      [[s.x1, s.z0], [0, s.z1 - s.z0], [1, 0]],
      [[s.x0, s.z0], [s.x1 - s.x0, 0], [0, -1]],
      [[s.x1, s.z1], [-(s.x1 - s.x0), 0], [0, 1]],
    ];
    g.matiere('roche'); g.emissif(0);
    for (const [P, U, N] of faces) {
      if (Math.hypot(U[0], U[1]) < 1.2) continue;
      const couvert = (y) => {
        let n = 0;
        for (const t of [0.2, 0.5, 0.8]) if (dansUnSolide(A, P[0] + U[0] * t + N[0] * 0.3, y, P[1] + U[1] * t + N[1] * 0.3)) n++;
        return n >= 2;
      };
      let bas = s.y0;
      for (let y = s.y1 - 0.15; y > s.y0; y -= 0.25) if (couvert(y)) { bas = y + 0.125; break; }
      const h = s.y1 - 0.08 - bas;
      if (h < 0.8) continue;
      paroi(g, [P[0], bas, P[1]], [U[0], 0, U[1]], [0, h, 0], [N[0], 0, N[1]], amp, 0.9, c0, 11 + (D.n++ % 97));
    }
  }

  // Dessous d'un bloc qui flotte : masse de roche (îles, anneau) ou charpente de métal.
  function dessous(D, s, style) {
    const { g, h } = D, lx = s.x1 - s.x0, lz = s.z1 - s.z0, cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
    const aire = lx * lz;
    if (style === 'roche' || style === 'glace' || style === 'pierre') {
      if (aire < 14 || s.y1 - s.y0 < 1.4) return;
      const c = style === 'glace' ? [0.52, 0.66, 0.78] : style === 'pierre' ? [0.46, 0.42, 0.38] : [0.26, 0.21, 0.2];
      matiereDe(g, style === 'glace' ? 'cristal' : 'roche', c);
      const prof = Math.min(lx, lz) * (style === 'pierre' ? 0.9 : 0.55);
      g.bruit(Math.min(0.45, Math.min(lx, lz) * 0.05));
      g.pousser(); g.deplacer(cx, s.y0 + 0.15, cz); g.ellipsoide(lx * 0.5, prof, lz * 0.5, 12, 4, -1, 0); g.depiler();
      // pointe plus bas, décalée (île qui flotte)
      g.pousser(); g.deplacer(cx + h.entre(-0.15, 0.15) * lx, s.y0 - prof * 0.55, cz + h.entre(-0.15, 0.15) * lz);
      g.ellipsoide(lx * 0.24, prof * 0.75, lz * 0.24, 8, 4, -1, 0.2); g.depiler();
      g.bruit(0);
      if (style === 'glace') {
        // stalactites de glace sous l'anneau
        matiereDe(g, 'cristal', [0.7, 0.86, 1], 0.08);
        const n = Math.min(60, Math.round(aire / 18));
        for (let i = 0; i < n; i++) {
          const x = s.x0 + h() * lx, z = s.z0 + h() * lz, l = h.entre(1.2, 4.5);
          g.pointe([x, s.y0 - prof * 0.3, z], [x + h.entre(-0.2, 0.2), s.y0 - prof * 0.3 - l, z + h.entre(-0.2, 0.2)], h.entre(0.25, 0.6), 5);
        }
      } else if (style === 'pierre') {
        // racines qui pendent des îles
        matiereDe(g, 'roche', [0.2, 0.17, 0.13]);
        const n = Math.min(10, Math.max(2, Math.round(aire / 40)));
        for (let i = 0; i < n; i++) {
          const x = s.x0 + 0.6 + h() * (lx - 1.2), z = s.z0 + 0.6 + h() * (lz - 1.2), l = h.entre(2, 6);
          const pts = [[x, s.y0 - prof * 0.4, z]];
          for (let k = 1; k <= 4; k++) pts.push([x + h.entre(-0.4, 0.4), s.y0 - prof * 0.4 - l * k / 4, z + h.entre(-0.4, 0.4)]);
          g.tube(pts, [0.12, 0.1, 0.08, 0.05, 0.01], 4);
        }
      }
      return;
    }
    // métal : deux longerons, des traverses, un caisson technique, ses câbles, des propulseurs
    if (aire < 10) return;
    const metal = D.amb.metalSous || [0.24, 0.26, 0.3];
    matiereDe(g, 'metal', metal);
    const long = lx >= lz, L = long ? lx : lz, W = long ? lz : lx;
    const prof = Math.min(1.4, 0.35 + W * 0.06);
    for (const k of [0.22, 0.78]) {
      if (long) boiteEn(g, s.x0 + 0.3, s.y0 - prof, s.z0 + lz * k - 0.14, s.x1 - 0.3, s.y0, s.z0 + lz * k + 0.14);
      else boiteEn(g, s.x0 + lx * k - 0.14, s.y0 - prof, s.z0 + 0.3, s.x0 + lx * k + 0.14, s.y0, s.z1 - 0.3);
    }
    const nt = Math.max(1, Math.floor(L / 3));
    for (let i = 0; i <= nt; i++) {
      const t = 0.6 + (L - 1.2) * i / nt;
      if (long) boiteEn(g, s.x0 + t - 0.1, s.y0 - prof * 0.7, s.z0 + lz * 0.2, s.x0 + t + 0.1, s.y0, s.z1 - lz * 0.2);
      else boiteEn(g, s.x0 + lx * 0.2, s.y0 - prof * 0.7, s.z0 + t - 0.1, s.x1 - lx * 0.2, s.y0, s.z0 + t + 0.1);
    }
    if (aire < 40) return;
    // caisson sous le centre, et sa lueur
    matiereDe(g, 'metal', [metal[0] * 0.8, metal[1] * 0.8, metal[2] * 0.85]);
    g.pousser(); g.deplacer(cx, s.y0 - prof - 0.9, cz); g.boite(Math.min(4, lx * 0.3), 1.8, Math.min(4, lz * 0.3), 1.15, 1.15); g.depiler();
    const n = D.amb.neon;
    peint(g, n, 1);
    g.pousser(); g.deplacer(cx, s.y0 - prof - 1.85, cz); g.cylindre(0.55, 0.55, 0.06, 12); g.depiler();
    g.lueur(cx, s.y0 - prof - 1.95, cz, 2.2, n[0], n[1], n[2], 0.35);
    g.emissif(0);
    if (D.amb.propulseurs && aire >= 100 && W >= 6) propulseursSous(D, s, prof);
    if (D.amb.cables) {
      matiereDe(g, 'metal', [0.12, 0.12, 0.14]);
      for (let i = 0; i < 2; i++) {
        const x = s.x0 + 0.8 + h() * (lx - 1.6), z = s.z0 + 0.8 + h() * (lz - 1.6), l = h.entre(1.5, 3.5);
        const x2 = s.x0 + 0.8 + h() * (lx - 1.6), z2 = s.z0 + 0.8 + h() * (lz - 1.6);
        const pts = [];
        for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([lerp(x, x2, t), s.y0 - prof - Math.sin(t * Math.PI) * l, lerp(z, z2, t)]); }
        g.tube(pts, 0.05, 4);
      }
    }
  }

  // Propulseurs sous une plateforme (géante gazeuse) : tuyère, anneau lumineux, lueur vers le bas.
  function propulseursSous(D, s, prof) {
    const { g } = D, n = D.amb.neon, lx = s.x1 - s.x0, lz = s.z1 - s.z0;
    const coins = [[s.x0 + lx * 0.2, s.z0 + lz * 0.2], [s.x1 - lx * 0.2, s.z1 - lz * 0.2], [s.x0 + lx * 0.2, s.z1 - lz * 0.2], [s.x1 - lx * 0.2, s.z0 + lz * 0.2]];
    for (const [x, z] of coins) {
      matiereDe(g, 'metal', [0.3, 0.31, 0.34]);
      g.pousser(); g.deplacer(x, s.y0 - prof - 2.2, z); g.cylindre(1.05, 0.7, 2.2, 12); g.depiler();
      matiereDe(g, 'metal', [0.18, 0.18, 0.2]);
      g.pousser(); g.deplacer(x, s.y0 - prof - 2.6, z); g.cylindre(1.15, 1.0, 0.4, 12); g.depiler();
      peint(g, n, 1);
      g.pousser(); g.deplacer(x, s.y0 - prof - 2.62, z); g.cylindre(0.85, 0.85, 0.03, 12); g.depiler();
      g.lueur(x, s.y0 - prof - 3.2, z, 3.4, n[0], n[1], n[2], 0.42);
      g.emissif(0);
    }
  }

  // Bordures fines sur les arêtes du dessus des blocs de métal (silhouette plus nette).
  function aretes(D, s, c) {
    const { g } = D, y = s.y1;
    matiereDe(g, 'metal', c);
    boiteEn(g, s.x0 - 0.03, y - 0.1, s.z0 - 0.03, s.x1 + 0.03, y + 0.005, s.z0 + 0.06);
    boiteEn(g, s.x0 - 0.03, y - 0.1, s.z1 - 0.06, s.x1 + 0.03, y + 0.005, s.z1 + 0.03);
    boiteEn(g, s.x0 - 0.03, y - 0.1, s.z0, s.x0 + 0.06, y + 0.005, s.z1);
    boiteEn(g, s.x1 - 0.06, y - 0.1, s.z0, s.x1 + 0.03, y + 0.005, s.z1);
  }

  // Bandes de danger (chevrons jaunes) sur les longs côtés des plateformes minces.
  function chevrons(D, s) {
    const { g } = D, ly = s.y1 - s.y0, h = Math.min(0.28, ly - 0.12);
    if (h < 0.12) return;
    peint(g, [0.95, 0.72, 0.12], 0.12);
    const y = s.y1 - 0.1 - h, pas = 0.7;
    const bande = (a0, a1, fixe, surX, signe) => {
      for (let a = a0 + 0.2; a + 0.35 < a1 - 0.2; a += pas) {
        g.pousser();
        if (surX) g.deplacer(a, y, fixe + signe * 0.012);
        else { g.deplacer(fixe + signe * 0.012, y, a); g.tournerY(-Math.PI / 2); }
        g.prisme([[0, 0], [0.3, 0], [0.45, h], [0.15, h]], 0.025);
        g.depiler();
      }
    };
    if (s.x1 - s.x0 >= s.z1 - s.z0) { bande(s.x0, s.x1, s.z0, true, -1); bande(s.x0, s.x1, s.z1, true, 1); }
    else { bande(s.z0, s.z1, s.x0, false, -1); bande(s.z0, s.z1, s.x1, false, 1); }
    g.emissif(0);
  }

  // Fissures lumineuses posées sur un sol (lave, glace) : lignes brisées de fines bandes.
  function fissures(D, y, depart, n, longueur, largeur, couleur, eclat, garder) {
    const { g, h } = D;
    peint(g, couleur, eclat);
    for (let i = 0; i < n; i++) {
      let [x, z, a] = depart(i);
      const L = h.entre(longueur * 0.5, longueur);
      for (let d = 0; d < L;) {
        const pas = h.entre(0.6, 1.6);
        a += h.entre(-0.6, 0.6);
        const x2 = x + Math.sin(a) * pas, z2 = z - Math.cos(a) * pas;
        if (garder && !garder(x2, z2)) break;
        const w = largeur * (1 - d / L * 0.7);
        g.segment([x, y, z], [x2, y, z2], w, w * 0.85, 3);
        // petites branches
        if (h() < 0.25) {
          const b = a + (h() < 0.5 ? 1 : -1) * h.entre(0.6, 1.2), l = h.entre(0.4, 1.1);
          const x3 = x2 + Math.sin(b) * l, z3 = z2 - Math.cos(b) * l;
          if (!garder || garder(x3, z3)) g.segment([x2, y, z2], [x3, y, z3], w * 0.6, 0.01, 3);
        }
        x = x2; z = z2; d += pas;
      }
    }
    g.emissif(0);
  }

  // Masse de roche tournée autour de l'axe vertical : profil [k, d, y] (rayon k·R(a) + d à la hauteur y, du haut
  // vers le bas), R(a) : rayon de base selon l'angle (carré arrondi pour une arène carrée). Le premier anneau
  // reste en place (caché dans les solides), les autres sont bosselés de « amp » mètres.
  function rocheTournee(g, profil, R, n, c0, amp, graine) {
    const pts = [], cols = [], tris = [];
    for (let j = 0; j < profil.length; j++) {
      const [k, d, y] = profil[j];
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, r0 = Math.max(0.01, k * R(a) + d), x0 = Math.cos(a) * r0, z0 = Math.sin(a) * r0;
        const b = j ? bruitDecor(x0 * 0.12 + 40, z0 * 0.12 + y * 0.08 + 40, graine) : 0.5;
        const b2 = j ? bruitDecor(x0 * 0.35 + 9, z0 * 0.35 + y * 0.3 + 9, graine + 3) : 0.5;
        const r = Math.max(0.01, r0 + amp * ((b - 0.5) * 1.6 + (b2 - 0.5) * 0.8) * Math.min(1, r0 / 6));
        pts.push([Math.cos(a) * r, y + amp * (b2 - 0.5) * 0.6, Math.sin(a) * r]);
        const t = 0.7 + 0.55 * b2;
        cols.push([c0[0] * t, c0[1] * t, c0[2] * t]);
      }
    }
    // normale vers l'extérieur du profil : (−dy, dr) ; avec U le long de l'anneau et V le long du profil,
    // (U × V) · N > 0 : triangles (p, p+1, p+n+1) et (p, p+n+1, p+n)
    for (let j = 0; j + 1 < profil.length; j++) for (let i = 0; i < n; i++) {
      const p = j * n + i, q = j * n + (i + 1) % n;
      tris.push([p, q, q + n]); tris.push([p, q + n, p + n]);
    }
    g.libre(pts, tris, cols);
  }

  // Rocher irrégulier (décor lointain, falaises extérieures).
  function rocher(g, x, y, z, rx, ry, rz, c, bruit) {
    matiereDe(g, 'roche', c);
    g.bruit(bruit === undefined ? Math.min(rx, ry, rz) * 0.18 : bruit);
    g.pousser(); g.deplacer(x, y, z); g.ellipsoide(rx, ry, rz, 9, 5); g.depiler();
    g.bruit(0);
  }

  // Habillage commun : parois de roche, dessous des blocs qui flottent, arêtes, chevrons.
  function habiller(D) {
    const { A, amb } = D;
    for (const s of A.S) {
      if (s.r) continue;
      const nom = O.MATIERES[s.m], lx = s.x1 - s.x0, lz = s.z1 - s.z0, ly = s.y1 - s.y0;
      if (nom === 'roche') parois(D, s, amb.roche || [0.33, 0.29, 0.28], 0.28);
      else if (nom === 'pierre') parois(D, s, [0.62, 0.58, 0.52], 0.22);
      else if (nom === 'glace') parois(D, s, [0.6, 0.78, 0.92], 0.2);
      if (!amb.corps && nom !== 'energie' && flotte(A, s)) dessous(D, s, nom === 'roche' || nom === 'pierre' || nom === 'glace' ? nom : 'metal');
      // pas de bordure là où construireArene pose déjà une bande de néon (plateformes basses)
      const neon = ly <= 1.6 && lx * lz >= 6;
      if ((nom === 'metal' || nom === 'acier' || nom === 'coque' || nom === 'beton') && ly >= 0.9 && lx >= 1 && lz >= 1 && !neon) aretes(D, s, nom === 'coque' ? [0.2, 0.22, 0.25] : [0.5, 0.53, 0.58]);
      if ((nom === 'grille' || nom === 'acier') && ly <= 0.9 && lx * lz >= 6 && Math.max(lx, lz) >= 3) chevrons(D, s);
    }
  }

  // --- Les six décors ------------------------------------------------------------------------------
  const DECORS = {
    // Forge : corps de l'astéroïde, falaises, cheminées de fonderie, pont roulant et creuset, fissures de lave.
    forge(D) {
      const { g, h } = D, lave = [1, 0.42, 0.1];
      // corps de l'astéroïde : il épouse le carré des remparts et plonge dès leur pied (aucun replat qu'on
      // prendrait pour un sol), puis se referme loin sous l'arène
      const carre = (a) => 25 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      rocheTournee(g, [[1, -0.6, -5.9], [1, 1.2, -7.8], [1, 4, -12], [1, 7, -18], [0.8, 4, -24], [0.45, 2, -28.5], [0, 0.6, -31]], carre, 48, [0.25, 0.2, 0.19], 1.6, 5);
      doubler(D, () => {
        // gros blocs posés sur les flancs de l'astéroïde
        for (let i = 0; i < 5; i++) {
          const a = h.entre(0, Math.PI), r = carre(a) + h.entre(3, 6);
          rocher(g, Math.cos(a) * r, h.entre(-13, -10), Math.sin(a) * r, h.entre(2.5, 4.5), h.entre(2, 3.5), h.entre(2.5, 4.5), [0.24, 0.2, 0.18], 0.6);
        }
        // aiguilles de roche plantées dans les flancs, à distance des remparts (pointues : on ne s'y pose pas)
        for (let i = 0; i < 7; i++) {
          const t = h.entre(-24, 24), loin = h.entre(30.5, 34), haut = h.entre(3, 12), ry = (haut + 15) / 2;
          rocher(g, t, -15 + ry, -loin, h.entre(1.2, 2.2), ry, h.entre(1.2, 2.2), [0.3, 0.25, 0.23], 0.3);
          const t2 = h.entre(-24, 24), loin2 = h.entre(30.5, 34), haut2 = h.entre(3, 12), ry2 = (haut2 + 15) / 2;
          rocher(g, -loin2, -15 + ry2, t2, h.entre(1.2, 2.2), ry2, h.entre(1.2, 2.2), [0.3, 0.25, 0.23], 0.3);
        }
        // cheminée de fonderie au coin, plantée dans le flanc ; son tuyau rejoint le rempart sous son dessus
        const cx = -30, cz = -30;
        matiereDe(g, 'metal', [0.32, 0.3, 0.3]);
        g.pousser(); g.deplacer(cx, -16, cz); g.cylindre(1.9, 1.4, 32, 14); g.depiler();
        matiereDe(g, 'metal', [0.18, 0.17, 0.17]);
        for (const y of [2, 7, 12]) { g.pousser(); g.deplacer(cx, y, cz); g.cylindre(1.75, 1.72, 0.5, 14); g.depiler(); }
        peint(g, lave, 1);
        g.pousser(); g.deplacer(cx, 15.9, cz); g.cylindre(1.42, 1.38, 0.18, 14); g.depiler();
        g.lueur(cx, 16.6, cz, 5, lave[0], lave[1], lave[2], 0.5);
        g.emissif(0);
        matiereDe(g, 'metal', [0.28, 0.27, 0.27]);
        g.tube([[cx + 1.2, 1.0, cz + 1.2], [-27, 1.6, -27], [-24.6, 2.2, -24.6]], 0.45, 8);
        // tuyaux le long du rempart, côté extérieur
        matiereDe(g, 'metal', [0.36, 0.33, 0.3]);
        g.segment([-24, 2.4, -25.3], [24, 2.4, -25.3], 0.28, 0.28, 8);
        g.segment([-24, 1.6, -25.25], [24, 1.6, -25.25], 0.22, 0.22, 8);
        // pylône du pont roulant (loin du rempart : on ne le prend pas pour un appui)
        matiereDe(g, 'metal', [0.3, 0.3, 0.32]);
        boiteEn(g, -30, -13, -1.4, -28.6, 16.4, 1.4);
        peint(g, [0.95, 0.72, 0.12], 0.1);
        for (let y = 0; y < 16; y += 2.4) boiteEn(g, -30.05, y, -1.45, -28.55, y + 0.35, 1.45);
        g.emissif(0);
        // tuyaux montant le long des tours (faces nord), ventilations sur leur face est
        matiereDe(g, 'metal', [0.42, 0.38, 0.34]);
        for (const x of [-20.6, -16.4]) g.segment([x, 0, -4.64], [x, 6.6, -4.64], 0.14, 0.14, 6);
        matiereDe(g, 'metal', [0.16, 0.16, 0.17]);
        boiteEn(g, -14.97, 3.2, -3.8, -14.9, 5.6, -2.2);
        boiteEn(g, -14.97, 3.2, -1.6, -14.9, 5.6, 0);
        peint(g, lave, 0.55);
        for (let y = 3.4; y < 5.5; y += 0.4) { boiteEn(g, -14.92, y, -3.7, -14.88, y + 0.06, -2.3); boiteEn(g, -14.92, y, -1.5, -14.88, y + 0.06, -0.1); }
        g.emissif(0);
      });
      // poutre du pont roulant, chariot et creuset de métal en fusion (bien au-dessus des sauts)
      matiereDe(g, 'metal', [0.32, 0.32, 0.34]);
      boiteEn(g, -29.3, 15.6, -1.2, 29.3, 16.4, -0.7);
      boiteEn(g, -29.3, 15.6, 0.7, 29.3, 16.4, 1.2);
      for (let x = -26; x < 26; x += 4) { g.segment([x, 15.7, -0.95], [x + 2, 16.3, 0.95], 0.08, 0.08, 4); g.segment([x + 2, 16.3, -0.95], [x + 4, 15.7, 0.95], 0.08, 0.08, 4); }
      matiereDe(g, 'metal', [0.22, 0.22, 0.24]);
      boiteEn(g, -1.4, 14.9, -1.4, 1.4, 15.6, 1.4);
      g.segment([0, 14.9, 0], [0, 13.5, 0], 0.06, 0.06, 4);
      matiereDe(g, 'metal', [0.26, 0.22, 0.2]);
      g.pousser(); g.deplacer(0, 12.6, 0); g.cylindre(0.75, 1.15, 1, 12); g.depiler();
      peint(g, lave, 1);
      g.pousser(); g.deplacer(0, 13.58, 0); g.cylindre(1.02, 1.02, 0.04, 12); g.depiler();
      g.lueur(0, 13.8, 0, 3.4, lave[0], lave[1], lave[2], 0.5);
      // fissures de lave sur le sol de roche, depuis le bord du puits
      const surRoche = (x, z) => {
        const m = Math.max(Math.abs(x), Math.abs(z));
        return m > 5.3 && m < 21.5 && !(Math.abs(x) > 14.8 && Math.abs(z) < 4.8);
      };
      doubler(D, () => fissures(D, 0.012, () => {
        const a = h.entre(-Math.PI, 0), r = 5.4;
        const x = Math.max(-r, Math.min(r, Math.sin(a) * r * 1.4)), z = Math.max(-r, Math.min(r, -Math.cos(a) * r * 1.4));
        return [x, z, a];
      }, 9, 12, 0.09, [1, 0.22, 0.03], 0.55, surRoche));
      g.emissif(0);
      // lueur du noyau au fond du puits
      g.lueur(0, -5.2, 0, 9, lave[0], lave[1], lave[2], 0.32);
    },

    // Station : poutre maîtresse et anneau brisé, panneaux solaires, antenne, hublots, poutres du hall,
    // cadre du hangar, débris lointains.
    station(D) {
      const { g, h, amb } = D, n = amb.neon, verre = [0.55, 0.85, 1];
      doubler(D, () => {
        // poutre maîtresse sous les salles, vers le nord
        matiereDe(g, 'metal', [0.28, 0.3, 0.34]);
        boiteEn(g, -2.5, -9, -70, 2.5, -5, -2);
        matiereDe(g, 'metal', [0.2, 0.22, 0.25]);
        for (let z = -68; z < -4; z += 5) boiteEn(g, -3.2, -9.4, z, 3.2, -4.6, z + 0.6);
        // anneau d'habitation brisé autour de la station (la moitié de l'anneau, l'autre par symétrie)
        matiereDe(g, 'metal', [0.36, 0.38, 0.42]);
        const arc = [];
        for (let i = 0; i <= 10; i++) { const a = -Math.PI * 0.95 + i * Math.PI * 0.055; arc.push([Math.cos(a) * 82, -10, Math.sin(a) * 82]); }
        g.tube(arc, 4.2, 10);
        matiereDe(g, 'metal', [0.22, 0.24, 0.27]);
        for (let i = 0; i <= 10; i += 2) { const p = arc[i]; g.segment([p[0] * 0.2, -9, p[2] * 0.2], [p[0] * 0.95, -10, p[2] * 0.95], 0.7, 0.7, 6); }
        peint(g, verre, 0.8);
        for (let i = 0; i < 10; i++) { const p = arc[i], q = arc[i + 1]; g.pousser(); g.deplacer((p[0] + q[0]) / 2 * 1.05, -8.4, (p[2] + q[2]) / 2 * 1.05); g.boite(1.2, 0.5, 1.2); g.depiler(); }
        g.emissif(0);
        // panneaux solaires à l'ouest
        matiereDe(g, 'metal', [0.34, 0.35, 0.38]);
        g.segment([-48, -3, 0], [-95, -3, 0], 0.5, 0.5, 6);
        for (let x = -58; x > -95; x -= 9) {
          peint(g, [0.08, 0.12, 0.3], 0.05);
          boiteEn(g, x - 4, -3.1, -14, x + 4, -2.9, -1.2);
          boiteEn(g, x - 4, -3.1, 1.2, x + 4, -2.9, 14);
          peint(g, [0.3, 0.45, 0.9], 0.35);
          for (let z = -13; z < 14; z += 2.6) if (Math.abs(z) > 1.4) boiteEn(g, x - 4, -2.88, z, x + 4, -2.86, z + 0.05);
        }
        g.emissif(0);
        // hublots sur les faces extérieures du hall et de la salle de contrôle
        peint(g, verre, 0.9);
        for (let x = -9; x <= 9; x += 2.2) if (Math.abs(x) > 3.5) boiteEn(g, x - 0.5, 6.3, -11.03, x + 0.5, 7.1, -11);
        for (let z = -8; z <= 8; z += 2.4) boiteEn(g, -31.63, 5.8, z - 0.55, -31.6, 6.6, z + 0.55);
        g.emissif(0);
        // poutres posées sur les murs du hall (hors d'atteinte)
        matiereDe(g, 'metal', [0.3, 0.32, 0.36]);
        for (const z of [-8, -3.5]) boiteEn(g, -11, 9, z - 0.3, 11, 9.6, z + 0.3);
        // bandes de lumière sous le plafond du couloir
        peint(g, [0.85, 0.95, 1], 1);
        for (let z = -25; z < -11; z += 3) boiteEn(g, -0.5, 4.16, z, 0.5, 4.2, z + 1.4);
        g.emissif(0);
        // cadre du hangar ouvert sur le vide
        matiereDe(g, 'metal', [0.34, 0.36, 0.4]);
        boiteEn(g, 7.1, -1.2, -38.6, 8.1, 8.6, -37.6);
        boiteEn(g, 7.1, -1.2, -26.4, 8.1, 8.6, -25.4);
        boiteEn(g, 7.1, 7.8, -38.6, 8.1, 8.6, -25.4);
        peint(g, [0.95, 0.72, 0.12], 0.1);
        for (let z = -37.4; z < -26.4; z += 1.4) boiteEn(g, 7.05, 7.9, z, 7.1, 8.5, z + 0.6);
        peint(g, n, 1);
        boiteEn(g, 7.0, 7.75, -37.5, 7.05, 7.8, -26.5);
        g.emissif(0);
        // antenne sur le mur ouest de la salle de contrôle (au-dessus de ce qu'on atteint)
        matiereDe(g, 'metal', [0.5, 0.52, 0.56]);
        g.segment([-31.3, 8, 6], [-31.3, 16, 6], 0.12, 0.06, 6);
        g.pousser(); g.deplacer(-31.3, 13.5, 6); g.tournerX(0.6); g.cylindre(2.2, 0.2, 0.8, 14); g.depiler();
        peint(g, [1, 0.25, 0.2], 1);
        g.pousser(); g.deplacer(-31.3, 16.05, 6); g.sphere(0.14, 6, 4); g.depiler();
        g.lueur(-31.3, 16.1, 6, 1.1, 1, 0.25, 0.2, 0.6);
        g.emissif(0);
        // débris lointains (petits, bien hors de portée)
        matiereDe(g, 'metal', [0.3, 0.32, 0.36]);
        for (let i = 0; i < 9; i++) {
          const a = h.entre(0, Math.PI), r = h.entre(55, 80), y = h.entre(-14, 18);
          g.pousser(); g.deplacer(Math.cos(a) * r, y, -Math.sin(a) * r); g.tournerX(h.entre(0, 3)); g.tournerZ(h.entre(0, 3));
          g.boite(h.entre(1, 4), h.entre(0.2, 1.4), h.entre(1, 5)); g.depiler();
        }
      });
      // poutre centrale et parabole au-dessus du hall
      matiereDe(g, 'metal', [0.3, 0.32, 0.36]);
      boiteEn(g, -11, 9, -0.3, 11, 9.6, 0.3);
      matiereDe(g, 'metal', [0.52, 0.54, 0.58]);
      g.segment([0, 9.6, 0], [0, 11.6, 0], 0.18, 0.12, 6);
      g.pousser(); g.deplacer(0, 11.4, 0); g.tournerX(0.5); g.cylindre(3, 0.3, 1.1, 18); g.depiler();
    },

    // Temple : îles qui flottent (dessous en roche, racines), anneaux d'or sur la flèche, cercles de signes
    // au sol, bases et chapiteaux des piliers, arcs du sanctuaire, rochers en orbite, îles lointaines.
    temple(D) {
      const { g, h } = D, or = [0.95, 0.75, 0.38];
      // anneaux d'or sur la flèche, médaillons au milieu de chaque face
      matiereDe(g, 'metal', or, 0.15);
      for (let y = 1.5; y < 11; y += 2.2) boiteEn(g, -1.62, y, -1.62, 1.62, y + 0.22, 1.62);
      peint(g, [1, 0.85, 0.5], 0.7);
      for (const [x, z, ax] of [[0, -1.535, 'z'], [0, 1.535, 'z'], [-1.535, 0, 'x'], [1.535, 0, 'x']]) {
        g.pousser(); g.deplacer(x, 7.4, z);
        if (ax === 'z') g.tournerX(Math.PI / 2); else g.tournerZ(Math.PI / 2);
        g.deplacer(0, -0.015, 0); g.cylindre(0.55, 0.55, 0.03, 16); g.depiler();
      }
      g.emissif(0);
      // cercles de signes sur le parvis (traits et points, sans lettre)
      peint(g, or, 0.45);
      for (const r of [5.2, 6.6]) {
        const nb = Math.round(r * 9);
        for (let i = 0; i < nb; i++) {
          if (i % 7 === 3) continue;
          const a0 = i / nb * Math.PI * 2, a1 = (i + 0.8) / nb * Math.PI * 2;
          g.segment([Math.cos(a0) * r, 0.012, Math.sin(a0) * r], [Math.cos(a1) * r, 0.012, Math.sin(a1) * r], 0.05, 0.05, 3);
        }
      }
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * Math.PI * 2;
        g.segment([Math.cos(a) * 5.4, 0.012, Math.sin(a) * 5.4], [Math.cos(a) * 6.4, 0.012, Math.sin(a) * 6.4], 0.04, 0.04, 3);
        g.pousser(); g.deplacer(Math.cos(a + 0.26) * 5.9, 0.0, Math.sin(a + 0.26) * 5.9); g.cylindre(0.1, 0.1, 0.012, 8); g.depiler();
      }
      g.emissif(0);
      doubler(D, () => {
        // bases et chapiteaux des piliers du sanctuaire, arcs entre eux (au-dessus des têtes)
        for (const [x, z] of [[-7, -20], [7, -20], [-7, -29], [7, -29]]) {
          matiereDe(g, 'roche', [0.66, 0.62, 0.56]);
          boiteEn(g, x - 0.68, 3, z - 0.68, x + 0.68, 3.3, z + 0.68);
          boiteEn(g, x - 0.7, 8.62, z - 0.7, x + 0.7, 9, z + 0.7);
          matiereDe(g, 'metal', or, 0.1);
          boiteEn(g, x - 0.55, 8.45, z - 0.55, x + 0.55, 8.62, z + 0.55);
        }
        matiereDe(g, 'roche', [0.66, 0.62, 0.56]);
        for (const z of [-20, -29]) {
          const pts = [];
          for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([-6.5 + 13 * t, 9 - Math.sin(t * Math.PI) * 1.1 - 0.05, z]); }
          g.tube(pts, 0.28, 6, 0.6, [0, 0, 1]);
        }
        // bordure d'or du sanctuaire et de l'île ouest
        matiereDe(g, 'metal', or, 0.12);
        boiteEn(g, -9.04, 2.82, -18.04, 9.04, 3.0, -17.92);
        boiteEn(g, -19.08, -2.18, -9.04, -18.96, -2.0, 9.04);
        // rochers en orbite autour de la flèche (hors de la colonne de gravité faible)
        for (let i = 0; i < 5; i++) {
          const a = h.entre(0, Math.PI), r = h.entre(12, 17);
          rocher(g, Math.cos(a) * r, h.entre(15, 24), Math.sin(a) * r, h.entre(0.4, 1.1), h.entre(0.4, 0.9), h.entre(0.4, 1.1), [0.5, 0.46, 0.42], 0.12);
        }
        // îles lointaines avec leurs colonnes
        for (let i = 0; i < 3; i++) {
          const a = h.entre(0.2, Math.PI - 0.2), r = h.entre(62, 90), x = Math.cos(a) * r, z = -Math.sin(a) * r, y = h.entre(-12, 14), rx = h.entre(5, 10);
          matiereDe(g, 'roche', [0.5, 0.46, 0.42]);
          g.bruit(0.8);
          g.pousser(); g.deplacer(x, y, z); g.ellipsoide(rx, rx * 1.3, rx * 0.9, 10, 5, -1, 0); g.depiler();
          g.bruit(0);
          boiteEn(g, x - rx, y - 0.6, z - rx * 0.9, x + rx, y, z + rx * 0.9);
          for (let k = 0; k < 4; k++) { const cx = x + (k & 1 ? 1 : -1) * rx * 0.55, cz = z + (k & 2 ? 1 : -1) * rx * 0.45; boiteEn(g, cx - 0.5, y, cz - 0.5, cx + 0.5, y + rx * 0.7, cz + 0.5); }
          boiteEn(g, x - rx * 0.75, y + rx * 0.7, z - rx * 0.6, x + rx * 0.75, y + rx * 0.78, z + rx * 0.6);
        }
        // braseros de lumière aux angles du parvis
        peint(g, [1, 0.78, 0.4], 1);
        g.pousser(); g.deplacer(-7.3, 0, -7.3); g.cylindre(0.25, 0.32, 0.05, 8); g.depiler();
        g.lueur(-7.3, 0.4, -7.3, 1.4, 1, 0.78, 0.4, 0.5);
        g.emissif(0);
      });
    },

    // Glace : falaises de cristaux hors de l'anneau, stalactites au bord du lac, fissures du lac,
    // blocs de glace qui dérivent au loin.
    glace(D) {
      const { g, h } = D, bleu = [0.6, 0.88, 1];
      doubler(D, () => {
        // amas de cristaux au-delà des rebords (nord et ouest de la moitié), pointus : on ne s'y pose pas
        for (let i = 0; i < 12; i++) {
          const t = h.entre(-34, 34), loin = h.entre(37.5, 46), cote = h() < 0.5;
          const x = cote ? t : -loin, z = cote ? -loin : t, haut = h.entre(3, loin > 41 ? 16 : 7);
          matiereDe(g, 'cristal', h() < 0.3 ? [0.5, 0.75, 1] : [0.75, 0.88, 0.98], h.entre(0.02, 0.18));
          const nb = 2 + Math.floor(h() * 3);
          for (let k = 0; k < nb; k++) {
            const ox = h.entre(-1.6, 1.6), oz = h.entre(-1.6, 1.6), hk = haut * h.entre(0.45, 1), ex = cote ? 0 : -1, ez = cote ? -1 : 0;
            g.pointe([x + ox, -5, z + oz], [x + ox + ex * h.entre(0.5, 3), hk - 2, z + oz + ez * h.entre(0.5, 3)], h.entre(0.6, 1.5), 5);
          }
        }
        // stalactites au bord des falaises du lac (on ne les touche qu'en sautant contre la paroi)
        matiereDe(g, 'cristal', [0.75, 0.9, 1], 0.06);
        for (let x = -23.4; x < 23.4; x += h.entre(0.5, 1.3)) {
          if (Math.abs(x) < 3.2) continue;
          const l = h.entre(0.4, 1.4);
          g.pointe([x, -0.05, -23.88], [x, -0.05 - l, -23.86], h.entre(0.08, 0.18), 4);
        }
        for (let z = -23.4; z < 23.4; z += h.entre(0.5, 1.3)) {
          if (Math.abs(z) < 3.2) continue;
          const l = h.entre(0.4, 1.4);
          g.pointe([-23.88, -0.05, z], [-23.86, -0.05 - l, z], h.entre(0.08, 0.18), 4);
        }
        // blocs de glace qui dérivent au loin
        for (let i = 0; i < 6; i++) {
          const a = h.entre(0, Math.PI), r = h.entre(60, 88), y = h.entre(-22, 10), s = h.entre(2, 6);
          matiereDe(g, 'cristal', [0.7, 0.85, 0.95], 0.03);
          g.bruit(s * 0.15);
          g.pousser(); g.deplacer(Math.cos(a) * r, y, -Math.sin(a) * r); g.tournerY(h.entre(0, 3)); g.boite(s, s * 0.7, s * 1.2); g.depiler();
          g.bruit(0);
        }
      });
      // fissures dans la glace du lac
      const surLac = (x, z) => Math.abs(x) < 23.5 && Math.abs(z) < 23.5 && Math.max(Math.abs(x), Math.abs(z)) > 2.6;
      doubler(D, () => fissures(D, -3.988, () => { const a = h.entre(-Math.PI, Math.PI); return [Math.sin(a) * 3, -Math.cos(a) * 3, a]; }, 8, 16, 0.045, bleu, 0.55, surLac));
      g.emissif(0);
    },

    // Épave : couples de la coque, tôles arrachées au bord de la brèche, câbles et poutres du plafond,
    // conduites le long des parois, tuyères, débris lointains.
    epave(D) {
      const { g, h } = D, rouge = [1, 0.25, 0.18];
      doubler(D, () => {
        // couples de la coque : contre la paroi ouest, et à nu du côté est (le bordé a été arraché)
        matiereDe(g, 'metal', [0.22, 0.23, 0.26]);
        for (let z = -42; z <= -14; z += 4) {
          for (const sx of [-1, 1]) {
            g.tube([[sx * 13.9, 11.6, z], [sx * 14.2, 6, z], [sx * 14.1, 0, z], [sx * 12.5, -3.4, z], [sx * 7, -5.2, z], [0, -5.8, z]], 0.32, 5, 0.6, [0, 0, 1]);
          }
        }
        // tôles arrachées le long du bord de la brèche, tournées vers le bas et vers la brèche
        matiereDe(g, 'peinture', [0.29, 0.32, 0.37]);
        for (let x = -11.6; x < 11.6; x += h.entre(0.8, 1.8)) {
          if (Math.abs(x + 11) < 1.2 || Math.abs(x - 11) < 1.2) continue;    // la quille passe ici
          const l = h.entre(0.6, 2.2);
          // tournerX(b) mène l'axe y local vers (0, cos b, −sin b) : b < 0 penche vers +z (la brèche)
          g.pousser(); g.deplacer(x, -1.1, -10); g.tournerX(-h.entre(1.9, 2.6));
          g.prisme([[-0.35, 0], [0.35, 0], [h.entre(-0.2, 0.2), l]], 0.05);
          g.depiler();
        }
        // et au bout de la paroi ouest, dans son prolongement (hors du pont)
        for (let y = 1; y < 10.5; y += h.entre(0.9, 2)) {
          const l = h.entre(0.5, 1.4);
          g.pousser(); g.deplacer(-12.75, y, -12); g.tournerY(-Math.PI / 2); g.tournerZ(h.entre(-0.4, 0.4));
          g.prisme([[0, -0.3], [l, h.entre(-0.1, 0.1)], [0, 0.3]], 0.05);
          g.depiler();
        }
        // poutres sous le plafond, câbles qui pendent (au-dessus de ce qu'on atteint depuis les galeries)
        matiereDe(g, 'metal', [0.26, 0.27, 0.3]);
        for (let z = -43; z < -24; z += 3.8) boiteEn(g, -12, 10.55, z - 0.25, 12, 11.0, z + 0.25);
        matiereDe(g, 'metal', [0.1, 0.1, 0.11]);
        for (let i = 0; i < 6; i++) {
          const x = h.entre(-11, 11), z = h.entre(-42, -26), x2 = x + h.entre(-3, 3), z2 = z + h.entre(-3, 3), l = h.entre(0.4, 1.0);
          const pts = [];
          for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([lerp(x, x2, t), 10.55 - Math.sin(t * Math.PI) * l, lerp(z, z2, t)]); }
          g.tube(pts, 0.05, 4);
        }
        // conduites le long de la paroi ouest, lampes de secours
        matiereDe(g, 'metal', [0.34, 0.3, 0.26]);
        g.segment([-11.88, 2.2, -43.5], [-11.88, 2.2, -12.5], 0.1, 0.1, 6);
        g.segment([-11.92, 2.55, -43.5], [-11.92, 2.55, -12.5], 0.07, 0.07, 6);
        peint(g, rouge, 1);
        for (let z = -42; z < -13; z += 5) { boiteEn(g, -11.99, 0.6, z, -11.95, 0.75, z + 1.2); g.lueur(-11.9, 0.7, z + 0.6, 0.9, rouge[0], rouge[1], rouge[2], 0.4); }
        g.emissif(0);
        // tuyères au bout de chaque moitié, tournées vers l'arrière
        for (const x of [-7.5, 0, 7.5]) {
          matiereDe(g, 'metal', [0.25, 0.24, 0.25]);
          g.pousser(); g.deplacer(x, 3, -46); g.tournerX(Math.PI / 2); g.cylindre(3.0, 3.6, 9, 16); g.depiler();
          peint(g, [1, 0.35, 0.2], 0.7);
          g.pousser(); g.deplacer(x, 3, -54.9); g.tournerX(Math.PI / 2); g.cylindre(3.0, 3.0, 0.05, 16); g.depiler();
          g.lueur(x, 3, -55.6, 6, 1, 0.35, 0.2, 0.3);
          g.emissif(0);
        }
        // débris lointains, hors de la zone de gravité faible
        matiereDe(g, 'peinture', [0.3, 0.32, 0.37]);
        for (let i = 0; i < 12; i++) {
          const x = (h() < 0.5 ? -1 : 1) * h.entre(28, 60), z = h.entre(-30, 0), y = h.entre(-20, 22);
          g.pousser(); g.deplacer(x, y, z); g.tournerX(h.entre(0, 3)); g.tournerY(h.entre(0, 3));
          g.boite(h.entre(0.6, 3), h.entre(0.05, 0.6), h.entre(0.6, 4)); g.depiler();
        }
      });
    },

    // Géante gazeuse : propulseurs et câbles sous les plateformes (habillage commun), bobines du réacteur,
    // conduites lumineuses au sol, câbles des nacelles, tours de raffinage lointaines, tuyaux qui plongent.
    geante(D) {
      const { g, h, amb } = D, n = amb.neon;
      // bobines autour du réacteur
      matiereDe(g, 'metal', [0.3, 0.31, 0.34]);
      for (let y = 0.4; y < 3.8; y += 0.9) boiteEn(g, -3.14, y, -3.14, 3.14, y + 0.24, 3.14);
      doubler(D, () => {
        // conduites lumineuses au sol, du réacteur vers les ponts
        peint(g, n, 0.9);
        boiteEn(g, -0.12, 0.005, -9.9, 0.12, 0.02, -3.1);
        boiteEn(g, -9.9, 0.005, -0.12, -3.1, 0.02, 0.12);
        g.emissif(0);
        // nacelles nord suspendues : câbles qui partent des coins en s'écartant (jamais au-dessus du plancher)
        // jusqu'à un cadre en hauteur, tenu par un bras qui vient de l'extérieur
        for (const sx of [-1, 1]) {
          const cx = sx * 24, cz = -24;
          matiereDe(g, 'metal', [0.12, 0.12, 0.13]);
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.segment([cx + dx * 3.04, 3.6, cz + dz * 3.04], [cx + dx * 4.6, 24, cz + dz * 4.6], 0.05, 0.05, 4);
          matiereDe(g, 'metal', [0.32, 0.33, 0.36]);
          boiteEn(g, cx - 4.9, 24, cz - 4.9, cx + 4.9, 24.5, cz - 4.3);
          boiteEn(g, cx - 4.9, 24, cz + 4.3, cx + 4.9, 24.5, cz + 4.9);
          boiteEn(g, cx - 4.9, 24, cz - 4.3, cx - 4.3, 24.5, cz + 4.3);
          boiteEn(g, cx + 4.3, 24, cz - 4.3, cx + 4.9, 24.5, cz + 4.3);
          g.segment([cx + sx * 4.6, 24.6, cz - 4.6], [sx * 70, 34, -70], 0.7, 0.7, 6);
          // anneaux d'accroche aux coins, collés au plancher
          peint(g, n, 0.8);
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.pousser(); g.deplacer(cx + dx * 3.04, 3.4, cz + dz * 3.04); g.sphere(0.1, 6, 4); g.depiler(); }
          g.emissif(0);
        }
        // tours de raffinage lointaines et leurs torchères
        for (let i = 0; i < 3; i++) {
          const a = h.entre(0.15, Math.PI - 0.15), r = h.entre(70, 95), x = Math.cos(a) * r, z = -Math.sin(a) * r, H = h.entre(25, 45), R0 = h.entre(3, 5);
          matiereDe(g, 'metal', [0.36, 0.34, 0.33]);
          g.pousser(); g.deplacer(x, -40, z); g.cylindre(R0, R0 * 0.8, H + 40, 12); g.depiler();
          matiereDe(g, 'metal', [0.22, 0.21, 0.21]);
          for (let y = -30; y < H - 2; y += 7) { g.pousser(); g.deplacer(x, y, z); g.cylindre(R0 * 1.05, R0 * 1.03, 0.8, 12); g.depiler(); }
          peint(g, [1, 0.75, 0.45], 0.9);
          for (let y = -20; y < H - 4; y += 7) { g.pousser(); g.deplacer(x, y + 3, z); g.cylindre(R0 * 0.82 + 0.02, R0 * 0.82 + 0.02, 0.35, 12); g.depiler(); }
          g.lueur(x, H + 2, z, 6, 1, 0.6, 0.3, 0.55);
          g.emissif(0);
        }
        // tuyaux d'aspiration qui plongent dans les nuages
        matiereDe(g, 'metal', [0.3, 0.29, 0.29]);
        g.tube([[-30, -7, 8], [-31, -14, 9], [-32, -30, 10], [-33, -70, 11]], 0.9, 8);
        g.tube([[6, -2, -33], [7, -10, -36], [8, -40, -38], [9, -80, -40]], 0.8, 8);
        // pylônes de la plateforme nord, sous elle
        matiereDe(g, 'metal', [0.26, 0.27, 0.3]);
        for (const x of [-10, 10]) g.tube([[x, -2, -35], [x * 1.2, -12, -40], [x * 1.4, -40, -46]], 0.6, 6);
      });
    },
  };

  // Teintes et réglages du décor commun selon l'arène.
  const TEINTES_DECOR = {
    forge: { roche: [0.33, 0.27, 0.25], corps: true },      // corps de l'astéroïde : pas de dessous par bloc
    station: { cables: true },
    temple: {},
    glace: { roche: [0.36, 0.38, 0.42] },
    epave: { cables: true, metalSous: [0.22, 0.24, 0.27] },
    geante: { propulseurs: true, cables: true, metalSous: [0.27, 0.28, 0.31] },
  };

  // Ajoute le décor d'une arène au constructeur g (déjà dans le repère de la simulation).
  function tracerDecor(g, A, amb, id) {
    let graine = 7;
    for (let i = 0; i < id.length; i++) graine = Math.imul(graine ^ id.charCodeAt(i), 16777619);
    const D = { g, A, amb: Object.assign({}, amb, TEINTES_DECOR[id] || {}), h: hasardDecor(graine), n: 0 };
    habiller(D);
    if (DECORS[id]) DECORS[id](D);
    g.emissif(0); g.bruit(0); g.matiere('peinture');
  }
