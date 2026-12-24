  // =============================================================================================
  // Éléments des arènes de la version 3 : portes automatiques, ascenseurs (colonnes de lumière qui portent le
  // pilote), surfaces dangereuses (lave, acide, plasma) et décor qui défile (train, vaisseau, chute vers une
  // planète : MOUVANTS, rempli par les fichiers des arènes).
  //   tracerElements(g, A, amb) : parties fixes, ajoutées au maillage de l'arène par construireArene ;
  //   dessinerArene(ar, e, t, corps, moi) : maillage fixe + parties mobiles, dans les quatre boucles de dessin
  //   (partie, démonstration, affiche, fond des menus). e (état de la partie) peut manquer : portes ouvertes
  //   à l'approche de la caméra, décor qui défile au rythme du temps.
  // =============================================================================================
  const COULEURS_DANGER = [[1, 0.42, 0.08], [0.45, 1, 0.22], [0.78, 0.38, 1]];
  const MOUVANTS = {};     // numéro de A.mouvant → function (ar, e, t, dt)

  function tracerElements(g, A, amb) {
    const n = amb.neon;
    // surfaces dangereuses : nappe lumineuse au ras du dessus de la zone, halos espacés
    for (const d of A.dangers) {
      const c = COULEURS_DANGER[d.s] || COULEURS_DANGER[0];
      g.matiere('peinture'); g.couleur(c[0] * 0.75, c[1] * 0.75, c[2] * 0.75); g.emissif(0.95);
      boiteEn(g, d.x0, d.y1 - 0.14, d.z0, d.x1, d.y1 - 0.1, d.z1);
      const nx = Math.max(1, Math.round((d.x1 - d.x0) / 2.6)), nz = Math.max(1, Math.round((d.z1 - d.z0) / 2.6));
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
        g.lueur(d.x0 + (i + 0.5) * (d.x1 - d.x0) / nx, d.y1 - 0.05, d.z0 + (j + 0.5) * (d.z1 - d.z0) / nz, 2.4, c[0], c[1], c[2], 0.2);
      }
      g.emissif(0);
    }
    // ascenseurs : socle et anneau au pied, quatre rails lumineux jusqu'au palier, couronne en haut
    for (const as of A.asc) {
      g.matiere('metal'); g.couleur(0.28, 0.31, 0.36);
      g.pousser(); g.deplacer(as.x, as.y - 0.06, as.z); g.cylindre(as.r + 0.3, as.r + 0.22, 0.12, 22); g.depiler();
      g.matiere('peinture'); g.couleur(n[0], n[1], n[2]); g.emissif(1);
      g.pousser(); g.deplacer(as.x, as.y + 0.07, as.z); g.cylindre(as.r - 0.05, as.r - 0.05, 0.025, 24); g.depiler();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + Math.PI / 4, x = as.x + Math.cos(a) * (as.r + 0.12), z = as.z + Math.sin(a) * (as.r + 0.12);
        g.matiere('metal'); g.couleur(0.32, 0.35, 0.4); g.emissif(0);
        g.pousser(); g.deplacer(x, as.y, z); g.cylindre(0.07, 0.07, as.h - as.y + 0.5, 6); g.depiler();
        g.matiere('peinture'); g.couleur(n[0], n[1], n[2]); g.emissif(1);
        g.pousser(); g.deplacer(x + Math.cos(a) * -0.05, as.y + 0.2, z + Math.sin(a) * -0.05); g.cylindre(0.025, 0.025, as.h - as.y + 0.1, 4); g.depiler();
      }
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2, x = as.x + Math.cos(a) * (as.r + 0.12), z = as.z + Math.sin(a) * (as.r + 0.12);
        boiteEn(g, x - 0.1, as.h + 0.42, z - 0.1, x + 0.1, as.h + 0.5, z + 0.1);
      }
      for (let y = as.y + 0.8; y < as.h; y += 1.4) g.lueur(as.x, y, as.z, 1.9, n[0], n[1], n[2], 0.12);
      g.emissif(0);
    }
    // portes : montants et linteau lumineux (les battants sont mobiles)
    for (const D of A.portes) {
      const axeX = D.axe === 0, l = axeX ? D.x1 - D.x0 : D.z1 - D.z0, h = D.y1 - D.y0;
      g.matiere('metal'); g.couleur(0.22, 0.24, 0.28);
      for (const s of [-1, 1]) {
        const ox = axeX ? s * (l / 2 + 0.1) : 0, oz = axeX ? 0 : s * (l / 2 + 0.1);
        boiteEn(g, D.cx + ox - (axeX ? 0.12 : 0.36), D.y0, D.cz + oz - (axeX ? 0.36 : 0.12), D.cx + ox + (axeX ? 0.12 : 0.36), D.y1 + 0.05, D.cz + oz + (axeX ? 0.36 : 0.12));
      }
      g.matiere('peinture'); g.couleur(n[0], n[1], n[2]); g.emissif(1);
      if (axeX) { boiteEn(g, D.cx - l / 2, D.y1 + 0.02, D.cz - 0.34, D.cx + l / 2, D.y1 + 0.08, D.cz - 0.3); boiteEn(g, D.cx - l / 2, D.y1 + 0.02, D.cz + 0.3, D.cx + l / 2, D.y1 + 0.08, D.cz + 0.34); }
      else { boiteEn(g, D.cx - 0.34, D.y1 + 0.02, D.cz - l / 2, D.cx - 0.3, D.y1 + 0.08, D.cz + l / 2); boiteEn(g, D.cx + 0.3, D.y1 + 0.02, D.cz - l / 2, D.cx + 0.34, D.y1 + 0.08, D.cz + l / 2); }
      g.emissif(0);
      g.matiere('peinture'); g.couleur(0.85, 0.64, 0.12);
      // seuil à bandes jaunes et noires
      const k = Math.max(2, Math.round(l / 0.5));
      for (let i = 0; i < k; i++) {
        if (i % 2) g.couleur(0.1, 0.1, 0.11); else g.couleur(0.85, 0.64, 0.12);
        const a = -l / 2 + (i / k) * l, b = -l / 2 + ((i + 1) / k) * l;
        if (axeX) boiteEn(g, D.cx + a, D.y0, D.cz - 0.32, D.cx + b, D.y0 + 0.015, D.cz + 0.32);
        else boiteEn(g, D.cx - 0.32, D.y0, D.cz + a, D.cx + 0.32, D.y0 + 0.015, D.cz + b);
      }
    }
  }

  // Battant d'une porte (moitié de sa largeur), construit le long de x, face vers ±z.
  const MODELES_PORTES = {};
  function modeleBattant(w, h, amb) {
    const k = w.toFixed(2) + 'x' + h.toFixed(2) + cle(amb.neon);
    if (MODELES_PORTES[k]) return MODELES_PORTES[k];
    const g = M.geo();
    g.matiere('coque'); g.couleur(0.36, 0.39, 0.44);
    g.pousser(); g.deplacer(0, h / 2, 0); g.boite(w, h, 0.16); g.depiler();
    g.matiere('metal'); g.couleur(0.2, 0.22, 0.25);
    g.pousser(); g.deplacer(0, h * 0.52, 0); g.boite(w * 0.8, h * 0.6, 0.2); g.depiler();
    g.matiere('peinture'); g.couleur(0.85, 0.64, 0.12);
    for (let i = 0; i < 4; i++) { g.pousser(); g.deplacer(-w / 2 + (i + 0.5) * w / 4, 0.22, 0); g.tournerZ(0.6); g.boite(0.12, 0.42, 0.18); g.depiler(); }
    g.couleur(amb.neon[0], amb.neon[1], amb.neon[2]); g.emissif(1);
    g.pousser(); g.deplacer(0, h * 0.72, 0); g.boite(w * 0.55, 0.07, 0.22); g.depiler();
    g.pousser(); g.deplacer(0, h * 0.34, 0); g.boite(w * 0.55, 0.07, 0.22); g.depiler();
    g.emissif(0);
    MODELES_PORTES[k] = g.maillage();
    return MODELES_PORTES[k];
  }
  // Plateau lumineux d'un ascenseur (sous le pilote porté, ou au pied de la colonne).
  let MODELE_PLATEAU = null;
  function modelePlateau() {
    if (MODELE_PLATEAU) return MODELE_PLATEAU;
    const g = M.geo();
    g.matiere('metal'); g.couleur(0.3, 0.33, 0.38);
    g.cylindre(0.82, 0.78, 0.08, 22);
    g.matiere('peinture'); g.couleur(1, 1, 1); g.emissif(1);
    g.pousser(); g.deplacer(0, 0.08, 0); g.cylindre(0.62, 0.62, 0.015, 22); g.depiler();
    MODELE_PLATEAU = g.maillage();
    return MODELE_PLATEAU;
  }

  function dessinerArene(ar, e, t, corps, moi) {
    M.poser(ar.fixe, 0, 0, 0, 0, 1);
    const A = ar.A, n = ar.amb.neon;
    const dt = ar.tDessin === undefined ? 0 : borne(t - ar.tDessin, 0, 0.1);
    ar.tDessin = t;
    // portes : ouverture lissée (0,25 s) d'après l'état, ou d'après la caméra sans état
    if (A.portes.length) {
      if (!ar.ouv) ar.ouv = A.portes.map(() => 0);
      for (let i = 0; i < A.portes.length; i++) {
        const D = A.portes[i], axeX = D.axe === 0, l = axeX ? D.x1 - D.x0 : D.z1 - D.z0, h = D.y1 - D.y0;
        const cible = e && e.po ? (e.po[i] ? 1 : 0) : (Math.hypot(CAM.x - D.cx, CAM.z - D.cz) < 6 ? 1 : 0);
        ar.ouv[i] += (cible - ar.ouv[i]) * Math.min(1, dt * 9);
        const f = ar.ouv[i], w = l / 2, m = modeleBattant(w, h - 0.05, ar.amb);
        if (Math.hypot(CAM.x - D.cx, CAM.y - D.cy, CAM.z - D.cz) > 90) continue;
        for (const s of [-1, 1]) {
          const off = s * (w / 2 + f * w * 0.96);
          if (axeX) M.poser(m, D.cx + off, D.y0, -D.cz, 0, 1);
          else M.poser(m, D.cx, D.y0, -(D.cz + off), Math.PI / 2, 1);
        }
      }
    }
    // ascenseurs : plateau sous chaque pilote porté (sinon au pied), lumière qui monte
    for (let i = 0; i < A.asc.length; i++) {
      const as = A.asc[i];
      let porte = false;
      const sous = (x, y, z) => {
        if (Math.hypot(x - as.x, z - as.z) < as.r + 0.2 && y > as.y + 0.25 && y < as.h + 0.3) { M.poser(modelePlateau(), as.x, y - 0.06, -as.z, t, 1, n[0], n[1], n[2], 0.2); porte = true; }
      };
      if (e) for (let c = 0; c < e.p.length; c++) {
        if (c === moi || e.p[c].v <= 0) continue;
        const f = typeof AFF !== 'undefined' && AFF[c] && AFF[c].init && e === etatCourant() ? AFF[c] : e.p[c];
        sous(f.x, f.y, f.z);
      }
      if (corps) sous(corps.x, corps.y, corps.z);
      if (!porte) M.poser(modelePlateau(), as.x, as.y + 0.02, -as.z, t * 0.5, 1, n[0], n[1], n[2], 0);
      if (dt > 0 && Math.hypot(as.x - CAM.x, as.z - CAM.z) < 40 && Math.random() < 0.5) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * as.r * 0.8;
        M.particule(as.x + Math.cos(a) * r, as.y + 0.2, -(as.z + Math.sin(a) * r), 0, 2.5 + Math.random() * 2, 0, (as.h - as.y) / 4, 0.12, 0.02, n[0], n[1], n[2], 0.55, 0, 1);
      }
    }
    // surfaces dangereuses : bulles et étincelles
    if (dt > 0) for (const d of A.dangers) {
      const cx = (d.x0 + d.x1) / 2, cz = (d.z0 + d.z1) / 2;
      if (Math.hypot(cx - CAM.x, cz - CAM.z) > 45) continue;
      const surf = (d.x1 - d.x0) * (d.z1 - d.z0), c = COULEURS_DANGER[d.s] || COULEURS_DANGER[0];
      if (Math.random() < Math.min(0.9, surf / 40)) {
        const x = d.x0 + Math.random() * (d.x1 - d.x0), z = d.z0 + Math.random() * (d.z1 - d.z0);
        M.particule(x, d.y1 - 0.08, -z, 0, 0.6 + Math.random() * 0.8, 0, 0.7 + Math.random() * 0.6, 0.18, 0.03, c[0], c[1], c[2], 0.7, 0, 1);
      }
    }
    if (A.mouvant && MOUVANTS[A.mouvant]) MOUVANTS[A.mouvant](ar, e, t, dt);
  }

  // --- Habillage des arènes intérieures --------------------------------------------------------------
  // Plafonniers sous les toits, tuyaux, plinthes lumineuses et écrans sur les murs ; tout reste collé aux
  // solides (0,25 m au plus) et n'est posé que sur les faces qui donnent sur un sol (pas sur le vide).
  //   o.toits / o.murs : noms des matières (MATIERES) des toits et des murs à habiller ;
  //   o.lumiere : couleur des plafonniers ; o.tuyau : couleur du second tuyau ; o.ecran : couleur des écrans ;
  //   o.sansEcrans, o.sansTuyaux, o.sansPlinthes : pour les lieux qui n'en ont pas (ruines…).
  function interieur(D, o) {
    const { A } = D, toits = new Set(o.toits || ['sombre']), murs = new Set(o.murs || ['blanc']);
    for (const s of A.S) {
      if (s.r) continue;
      const nom = O.MATIERES[s.m], lx = s.x1 - s.x0, ly = s.y1 - s.y0, lz = s.z1 - s.z0;
      if (toits.has(nom) && ly <= 0.8 && lx * lz >= 12 && s.y0 >= 2.8) plafonniers(D, s, o);
      else if (murs.has(nom) && ly >= 1.2 && Math.min(lx, lz) <= 1 && Math.max(lx, lz) >= 1.4) habillerMur(D, s, o);
    }
  }
  function plafonniers(D, s, o) {
    const { g, A } = D, c = o.lumiere || [0.85, 0.95, 1];
    const nx = Math.max(1, Math.floor((s.x1 - s.x0) / 4)), nz = Math.max(1, Math.floor((s.z1 - s.z0) / 4));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const x = s.x0 + (i + 0.5) * (s.x1 - s.x0) / nx, z = s.z0 + (j + 0.5) * (s.z1 - s.z0) / nz;
      if (dansUnSolide(A, x, s.y0 - 0.4, z) || dansUnSolide(A, x + 0.8, s.y0 - 0.4, z) || dansUnSolide(A, x - 0.8, s.y0 - 0.4, z)) continue;
      matiereDe(g, 'metal', [0.2, 0.22, 0.25]);
      boiteEn(g, x - 0.85, s.y0 - 0.1, z - 0.32, x + 0.85, s.y0, z + 0.32);
      peint(g, c, 1);
      boiteEn(g, x - 0.72, s.y0 - 0.13, z - 0.2, x + 0.72, s.y0 - 0.1, z + 0.2);
      g.lueur(x, s.y0 - 0.25, z, 1.5, c[0], c[1], c[2], 0.22);
      g.emissif(0);
    }
  }
  // Sol devant une face (x, z) à la hauteur du bas du mur, ou −1e9 s'il n'y en a pas (face sur le vide).
  function solDevantFace(A, x, y, z) { return O.solSous(A, x, y + 0.6, z, 14, 0.15); }
  function habillerMur(D, s, o) {
    const { g, A, h } = D, n = D.amb.neon, surX = s.x1 - s.x0 >= s.z1 - s.z0;
    const a0 = surX ? s.x0 : s.z0, a1 = surX ? s.x1 : s.z1, L = a1 - a0;
    for (const sg of [-1, 1]) {
      const f = surX ? (sg < 0 ? s.z0 : s.z1) : (sg < 0 ? s.x0 : s.x1);
      // point au milieu de la face, 1 m devant : y a-t-il un sol ?
      const mx = surX ? (a0 + a1) / 2 : f + sg, mz = surX ? f + sg : (a0 + a1) / 2;
      const sol = solDevantFace(A, mx, s.y0, mz);
      if (sol < -1e8 || s.y1 - sol < 1.2) continue;
      if (dansUnSolide(A, mx, Math.max(sol + 1, s.y0 + 0.5), mz)) continue;       // face collée à un autre bloc
      const P = (a, y, d) => surX ? [a, y, f + sg * d] : [f + sg * d, y, a];
      const pave = (a, b, y0, y1, d0, d1) => {
        const p = P(a, y0, d0), q = P(b, y1, d1);
        boiteEn(g, Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]));
      };
      // plinthe lumineuse (au pied des murs qui touchent le sol)
      if (!o.sansPlinthes && s.y0 <= sol + 0.05) { peint(g, n, 1); pave(a0 + 0.05, a1 - 0.05, sol + 0.06, sol + 0.11, 0, 0.03); g.emissif(0); }
      // tuyaux à 2,9 et 3,15 m du sol, avec leurs colliers
      const yt = sol + 2.9;
      if (!o.sansTuyaux && L >= 1.4 && yt > s.y0 + 0.2 && yt + 0.4 < s.y1) {
        matiereDe(g, 'metal', [0.34, 0.37, 0.41]);
        g.tube([P(a0 + 0.05, yt, 0.13), P(a1 - 0.05, yt, 0.13)], 0.075, 6);
        const ct = o.tuyau || [0.3, 0.55, 0.42];
        matiereDe(g, 'metal', ct);
        g.tube([P(a0 + 0.05, yt + 0.26, 0.11), P(a1 - 0.05, yt + 0.26, 0.11)], 0.055, 6);
        matiereDe(g, 'metal', [0.18, 0.19, 0.21]);
        for (let a = a0 + 0.6; a < a1 - 0.3; a += 2.4) pave(a - 0.05, a + 0.05, yt - 0.12, yt + 0.36, 0, 0.22);
      }
      // écrans (murs qui touchent le sol, assez longs)
      if (!o.sansEcrans && s.y0 <= sol + 0.05 && L >= 2.6 && s.y1 - sol >= 2.4) {
        const ne = Math.max(1, Math.floor(L / 7));
        for (let i = 0; i < ne; i++) {
          if (h() < 0.35) continue;
          const c = (a0 + a1) / 2 + (i - (ne - 1) / 2) * (L / ne), w = h.entre(0.9, 1.5), y0 = sol + 1.25, y1 = y0 + h.entre(0.55, 0.85);
          matiereDe(g, 'metal', [0.1, 0.11, 0.13]);
          pave(c - w / 2 - 0.06, c + w / 2 + 0.06, y0 - 0.06, y1 + 0.06, 0, 0.05);
          const ce = o.ecran || n;
          peint(g, [ce[0] * 0.25, ce[1] * 0.25, ce[2] * 0.25], 0.9);
          pave(c - w / 2, c + w / 2, y0, y1, 0.05, 0.065);
          peint(g, ce, 1);
          const lignes = 3 + Math.floor(h() * 3);
          for (let k = 0; k < lignes; k++) {
            const yy = y0 + 0.08 + (k + 0.5) * (y1 - y0 - 0.16) / lignes, l = w * h.entre(0.25, 0.85);
            pave(c - w / 2 + 0.07, c - w / 2 + 0.07 + l, yy - 0.012, yy + 0.012, 0.065, 0.075);
          }
          g.lueur(...P(c, (y0 + y1) / 2, 0.2), 1.1, ce[0], ce[1], ce[2], 0.12);
          g.emissif(0);
        }
      }
    }
  }
