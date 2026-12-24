  // =============================================================================================
  // Cinématique d'ouverture (36 s, aucun texte sauf le titre à la fin) : l'arrivée au tournoi.
  // Une fusée traverse un champ d'astéroïdes vers la station en orbite, où le combat a déjà commencé ;
  // elle se met en vol stationnaire devant le hangar et éjecte son pilote, qui file dans le portail et
  // surgit dans le hall : rayons, boule, tremplin, double saut, élimination au ralenti, réapparition ;
  // la caméra s'élève enfin au-dessus de la station et le titre apparaît.
  // Tout est dessiné par le moteur du jeu : l'arène « station », de vrais robots qui s'y battent en fond
  // (la simulation du jeu, sur l'appareil), un pilote et son rival posés à la main, des fusées et des
  // astéroïdes fabriqués ici. Chaque plan est une fonction du temps : t (temps réel du film, réglé sur
  // l'horloge du son quand il joue) et s (temps de la scène, ralenti pendant l'élimination).
  // Jouée d'elle-même à la première ouverture (sauf robots, affiche, images du jeu, mouvements réduits),
  // puis par le bouton « Revoir » de l'écran titre ; « Passer », Échap, Entrée ou Espace la coupent.
  // =============================================================================================
  // Première ouverture sans geste du joueur dans le cadre (le téléphone garde alors le son muet) :
  // vrai = la première image attend un toucher (gros bouton sans texte) et le film démarre avec le son ;
  // faux = le film part aussitôt, et le son le rejoint au premier toucher.
  const CINE_ATTENDRE_SON = true;
  const CINE_DUREE = 36;
  const CINE_PLANS = [0, 5, 8, 9.5, 13, 15, 16.75, 21, 24, 36];
  const CINE_VITESSES = [[0, 1], [17.42, 1], [17.6, 0.16], [20.3, 0.16], [20.75, 1], [99, 1]];
  const CINE_HEROS = [0.22, 0.9, 0.88], CINE_RIVAL = [1, 0.38, 0.75];
  const CINE_PALETTE = [[1, 0.55, 0.2], [0.3, 0.55, 1], [0.35, 0.9, 0.45], [1, 0.85, 0.3], [0.7, 0.45, 1], [0.9, 0.92, 0.96], [1, 0.32, 0.26], [0.65, 0.95, 0.3]];
  const CINE = {
    actif: false, test: false, attente: false, tape: -1, age: 0, t: 0, s: 0, sPrec: 0, plan: -1, fin: -1, cible: -1,
    ev: 0, base: 0, horloge: false, ar: null, A: null, sim: null, simS: 0, prec: [], aff: [], suivi: -1,
    vise: { x: 0, y: 0, z: 0 }, cam: { x: 0, y: 0, z: 0 }, coupe: true, brume: -1, boules: [], marche: [0, 0], son: null,
  };
  function sDe(t) {
    let s = 0;
    for (let i = 0; i + 1 < CINE_VITESSES.length; i++) {
      const a = CINE_VITESSES[i], b = CINE_VITESSES[i + 1];
      if (t <= a[0]) break;
      const f = Math.min(t, b[0]), vf = a[1] + (b[1] - a[1]) * (f - a[0]) / (b[0] - a[0]);
      s += (f - a[0]) * (a[1] + vf) / 2;
      if (t <= b[0]) break;
    }
    return s;
  }
  const lisse = (a, b, x) => { const k = borne((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  // --- Trajectoires --------------------------------------------------------------------------------
  // Courbe d'Hermite par le temps : clés [t, x, y, z, arrêt] (arrêt : vitesse nulle à la clé).
  function cheminCine(cles) {
    const n = cles.length, m = [];
    for (let i = 0; i < n; i++) {
      const k = cles[i];
      if (k[4]) { m.push([0, 0, 0]); continue; }
      const a = cles[Math.max(0, i - 1)], b = cles[Math.min(n - 1, i + 1)], d = b[0] - a[0];
      m.push([(b[1] - a[1]) / d, (b[2] - a[2]) / d, (b[3] - a[3]) / d]);
    }
    return { cles, m };
  }
  function surChemin(C, t, o) {
    const k = C.cles;
    if (t <= k[0][0]) { o[0] = k[0][1]; o[1] = k[0][2]; o[2] = k[0][3]; return o; }
    const z = k[k.length - 1];
    if (t >= z[0]) { o[0] = z[1]; o[1] = z[2]; o[2] = z[3]; return o; }
    let i = 0;
    while (i < k.length - 2 && t > k[i + 1][0]) i++;
    const a = k[i], b = k[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    for (let j = 0; j < 3; j++) o[j] = h00 * a[j + 1] + h10 * h * C.m[i][j] + h01 * b[j + 1] + h11 * h * C.m[i + 1][j];
    return o;
  }
  // La fusée du pilote : passe à côté de la caméra, longe la station, freine devant le hangar nord,
  // reste en vol stationnaire pendant l'éjection, puis repart.
  const FUSEE = cheminCine([
    [-1.5, 55, 26.5, 282], [0, 48, 23.5, 246], [1, 42, 21, 215], [5, 25, 11, 105], [8, 37, 6, 15],
    [9.5, 38.5, 4.5, -21], [10.5, 25, 3.4, -30.5], [11.1, 18.5, 3, -31.5, 1], [12.1, 18.2, 3.1, -31.5, 1],
    [13, 25, 9, -26], [14.2, 50, 25, -14],
  ]);
  const CAP_STATIONNAIRE = [-1, 0, -0.04];
  // Les deux autres fusées suivent la même route, en retard et décalées, puis s'écartent.
  const AILIERS = [
    { retard: 0.45, ecart: [-20, 10, 0], sortie: [-14, 6, 0], coul: CINE_RIVAL },
    { retard: 0.9, ecart: [11, -3.5, 7], sortie: [16, -2, 4], coul: [1, 0.82, 0.3] },
  ];
  const T3 = [0, 0, 0], T4 = [0, 0, 0], T5 = [0, 0, 0], T6 = [0, 0, 0];
  function posAilier(w, t, o) {
    surChemin(FUSEE, Math.min(t - w.retard, 7.4), o);
    const k = Math.max(0, t - 5.5);
    for (let j = 0; j < 3; j++) o[j] += w.ecart[j] + w.sortie[j] * k * k * 0.6;
    if (t - w.retard > 7.4) { surChemin(FUSEE, 7.4, T6); surChemin(FUSEE, 7.39, T5); for (let j = 0; j < 3; j++) o[j] += (T6[j] - T5[j]) * 100 * (t - w.retard - 7.4); }
    return o;
  }
  // Direction d'un objet sur sa trajectoire (vitesse lissée ; cap fixe à l'arrêt) et vitesse.
  function capDe(f, t, o, cap) {
    f(t - 0.03, T3); f(t + 0.03, T4);
    const vx = (T4[0] - T3[0]) / 0.06, vy = (T4[1] - T3[1]) / 0.06, vz = (T4[2] - T3[2]) / 0.06, v = Math.hypot(vx, vy, vz);
    const w = cap ? borne((v - 1) / 5, 0, 1) : 1;
    let x = v > 1e-4 ? vx / v * w : 0, y = v > 1e-4 ? vy / v * w : 0, z = v > 1e-4 ? vz / v * w : 0;
    if (cap) { x += cap[0] * (1 - w); y += cap[1] * (1 - w); z += cap[2] * (1 - w); }
    const l = Math.hypot(x, y, z) || 1;
    o[0] = x / l; o[1] = y / l; o[2] = z / l; o[3] = v;
    return o;
  }

  // Pilote et rival : morceaux [t0, t1, depart, arrivee, hauteur du saut, vise l'autre] (temps du film,
  // passés en temps de la scène au premier lancement). Hors des morceaux : immobile au dernier point.
  const TRACE_HEROS = [
    [11.15, 12.4, [16.3, 4.2, -31.5], [5.2, 0, -33.6], 5],            // éjecté de la fusée, dans le hangar
    [12.4, 12.75, [5.2, 0, -33.6], [4.5, 0, -36.3], 0],               // dans le portail
    [13, 13.2, [8.5, 4.5, -3], [7, 4.5, -3], 0],                      // sort au balcon du hall
    [13.2, 14.1, [7, 4.5, -3], [2.5, 0, -3], 1.8, 1],                 // saute, double saut, tire
    [14.1, 15.35, [2.5, 0, -3], [-6, 0, 6], 0],                       // court vers le tremplin
    [15.35, 16.35, [-6, 0, 6], [-8.3, 4.5, 4.4], 3.6],                // tremplin vers le balcon ouest
    [16.35, 17.4, [-8.3, 4.5, 4.4], [-8.3, 4.5, 5.3], 0, 1],
    [17.4, 22.35, [-8.3, 4.5, 5.3], [-8.3, 4.5, 5.5], 0, 1],
    [22.35, 23.15, [-8.3, 4.5, 5.5], [-5.2, 0, 3.2], 1.6, 1],         // esquive la boule en sautant
    [23.15, 24.6, [-5.2, 0, 3.2], [-4, 0, 0.8], 0, 1],
    [24.6, 27, [-4, 0, 0.8], [-1.5, 0, -1.5], 0, 1], [27, 29.5, [-1.5, 0, -1.5], [-4, 0, 1.5], 0, 1],
    [29.5, 32, [-4, 0, 1.5], [-1, 0, -2.5], 0, 1], [32, 36, [-1, 0, -2.5], [-3.5, 0, 0.5], 0, 1],
  ];
  const TRACE_RIVAL = [
    [13, 14.1, [4.2, 0, 4.2], [3.6, 0, 5.4], 0, 1],
    [14.1, 16.35, [3.6, 0, 5.4], [0.8, 0, 2.8], 0, 1],
    [16.35, 17.45, [0.8, 0, 2.8], [1.2, 0, 2.2], 0, 1],
    [21.4, 21.6, [4.2, 0, 6], [4.2, 0, 6], 0, 1],                     // réapparition
    [21.6, 22.6, [4.2, 0, 6], [1.6, 0, 2.4], 0, 1],
    [22.6, 24.6, [1.6, 0, 2.4], [2.4, 0, 0.4], 0, 1],
    [24.6, 27, [2.4, 0, 0.4], [1, 0, 2.6], 0, 1], [27, 29.5, [1, 0, 2.6], [3, 0, -0.5], 0, 1],
    [29.5, 32, [3, 0, -0.5], [0.5, 0, 1.8], 0, 1], [32, 36, [0.5, 0, 1.8], [2.6, 0, 0], 0, 1],
  ];
  const VISIBLE_HEROS = [[11.15, 12.75], [13, 99]], VISIBLE_RIVAL = [[13, 99]];
  const T_MORT = 17.45, T_RETOUR = 21.4;
  let tracesPretes = false;
  function preparerTraces() {
    if (tracesPretes) return;
    tracesPretes = true;
    for (const T of [TRACE_HEROS, TRACE_RIVAL]) for (const m of T) { m[0] = sDe(m[0]); m[1] = sDe(m[1]); }
    for (const V of [VISIBLE_HEROS, VISIBLE_RIVAL]) for (const v of V) { v[0] = sDe(v[0]); v[1] = sDe(v[1]); }
  }
  const POSE = [{ x: 0, y: 0, z: 0, air: false, vit: 0 }, { x: 0, y: 0, z: 0, air: false, vit: 0 }];
  function poseTrace(T, s, o) {
    let m = T[0];
    for (const x of T) if (x[0] <= s) m = x;
    const u = borne((s - m[0]) / Math.max(1e-3, m[1] - m[0]), 0, 1), a = m[2], b = m[3];
    o.x = lerp(a[0], b[0], u); o.z = lerp(a[2], b[2], u);
    o.y = lerp(a[1], b[1], u) + (m[4] ? 4 * m[4] * u * (1 - u) : 0);
    o.air = !!m[4] && u > 0 && u < 1;
    o.vit = s >= m[0] && s <= m[1] ? Math.hypot(b[0] - a[0], b[2] - a[2]) / Math.max(1e-3, m[1] - m[0]) : 0;
    o.vise = !!m[5]; o.dx = b[0] - a[0]; o.dz = b[2] - a[2];
    return o;
  }
  function visible(V, s) { for (const v of V) if (s >= v[0] && s < v[1]) return true; return false; }
  // Bouche du canon d'un pilote (pour les rayons) : devant, à droite, à hauteur de poitrine.
  function boucheCine(p, l) { return [p.x + Math.sin(l) * 0.86 + Math.cos(l) * 0.16, p.y + 1.31, p.z - Math.cos(l) * 0.86 + Math.sin(l) * 0.16]; }

  // --- Modèles : fusée, astéroïdes ----------------------------------------------------------------
  // Fusée de transport (nez vers −z, 10 m de long) : coque claire, verrière, ailes en flèche, dérive,
  // deux réacteurs, filets lumineux à la couleur de son pilote.
  function modeleFusee(c) {
    const k = 'fusee' + cle(c);
    if (MODELES[k]) return MODELES[k];
    const g = M.geo(), vif = [Math.min(1, c[0] * 1.1 + 0.1), Math.min(1, c[1] * 1.1 + 0.1), Math.min(1, c[2] * 1.1 + 0.1)];
    const coul = (x) => g.couleur(x[0], x[1], x[2]);
    const coque = [0.84, 0.86, 0.9], sombre = [0.13, 0.14, 0.17], acier = [0.46, 0.48, 0.53];
    g.finesse(1.6); g.lisser(38);
    // fuselage et nez effilé
    g.matiere('coque'); coul(coque);
    g.ellipsoide(1.25, 1.02, 4.6, 14, 9);
    g.pousser(); g.deplacer(0, -0.04, -3.7); g.tournerX(-Math.PI / 2); g.cylindre(0.72, 0.03, 2.1, 14); g.depiler();
    // ventre sombre et carénages
    g.matiere('metal'); coul(sombre);
    g.pousser(); g.deplacer(0, -0.62, 0.4); g.ellipsoide(0.95, 0.5, 3.6, 12, 6); g.depiler();
    coul(acier);
    g.pousser(); g.deplacer(0, 0.72, 1.6); g.ellipsoide(0.55, 0.38, 2.2, 10, 6); g.depiler();
    // verrière
    g.matiere('cristal'); coul([0.08, 0.2, 0.3]); g.emissif(0.18);
    g.pousser(); g.deplacer(0, 0.66, -2.1); g.ellipsoide(0.62, 0.44, 1.55, 12, 7); g.depiler();
    g.emissif(0);
    // filets lumineux le long de la coque
    g.matiere('peinture'); coul(vif); g.emissif(0.85);
    g.symetrie(() => {
      const pts = [];
      for (let z = -3.2; z <= 3.3; z += 0.65) pts.push([1.255 * Math.sqrt(Math.max(0, 1 - (z / 4.6) * (z / 4.6))) + 0.015, 0.12, z]);
      g.tube(pts, 0.065, 5);
    });
    g.emissif(0);
    // ailes en flèche (planform dessiné puis couché), saumons lumineux
    g.matiere('coque'); coul(coque);
    g.symetrie(() => {
      g.pousser(); g.deplacer(0, -0.22, 0); g.tournerX(Math.PI / 2);
      g.prisme([[0.9, -0.9], [4.1, 1.7], [4.1, 2.7], [0.9, 2.5]], 0.2);
      g.depiler();
      g.matiere('metal'); coul(sombre);
      g.pousser(); g.deplacer(4.15, -0.22, 2.2); g.boite(0.14, 0.32, 1.1); g.depiler();
      g.matiere('peinture'); coul(vif); g.emissif(1);
      g.pousser(); g.deplacer(4.24, -0.22, 2.2); g.boite(0.05, 0.12, 0.9); g.depiler();
      g.emissif(0); g.matiere('coque'); coul(coque);
      g.lueur(4.25, -0.22, 2.2, 0.55, vif[0], vif[1], vif[2], 0.55);
    });
    // dérive
    g.pousser(); g.tournerY(-Math.PI / 2); g.prisme([[1.6, 0.6], [4.0, 0.6], [4.4, 2.5], [3.4, 2.5]], 0.16); g.depiler();
    g.matiere('peinture'); coul(vif); g.emissif(0.9);
    g.pousser(); g.deplacer(0, 2.35, 3.9); g.boite(0.2, 0.08, 0.9); g.depiler();
    g.emissif(0);
    // réacteurs : nacelle, tuyère, cœur incandescent
    g.symetrie(() => {
      g.matiere('metal'); coul(acier);
      g.pousser(); g.deplacer(1.05, -0.35, 1.1); g.tournerX(Math.PI / 2); g.cylindre(0.46, 0.56, 3.1, 14); g.depiler();
      coul(sombre);
      g.pousser(); g.deplacer(1.05, -0.35, 4.2); g.tournerX(Math.PI / 2); g.cylindre(0.56, 0.7, 0.65, 14); g.depiler();
      coul([0.05, 0.05, 0.06]);
      g.pousser(); g.deplacer(1.05, -0.35, 1.0); g.tournerX(Math.PI / 2); g.cylindre(0.34, 0.46, 0.2, 12); g.depiler();
      g.matiere('peinture'); coul([Math.min(1, vif[0] * 0.5 + 0.5), Math.min(1, vif[1] * 0.5 + 0.5), Math.min(1, vif[2] * 0.5 + 0.5)]); g.emissif(1);
      g.pousser(); g.deplacer(1.05, -0.35, 4.62); g.tournerX(Math.PI / 2); g.cylindre(0.5, 0.5, 0.06, 14); g.depiler();
      g.emissif(0);
      g.lueur(1.05, -0.35, 4.95, 1.9, vif[0] * 0.6 + 0.4, vif[1] * 0.6 + 0.4, vif[2] * 0.6 + 0.4, 0.7);
    });
    // trappe latérale et feux de position
    g.matiere('metal'); coul(sombre);
    g.pousser(); g.deplacer(-1.12, 0.05, -0.6); g.boite(0.12, 0.9, 1.4); g.depiler();
    g.lueur(0, 1.15, 2.6, 0.35, 1, 0.3, 0.25, 0.6);
    g.lueur(0, -0.95, -1.5, 0.3, 1, 1, 1, 0.5);
    MODELES[k] = g.maillage();
    return MODELES[k];
  }
  function modeleAsteroide(i) {
    const k = 'asteroide' + i;
    if (MODELES[k]) return MODELES[k];
    const g = M.geo(), cs = [[0.36, 0.32, 0.3], [0.3, 0.29, 0.3], [0.42, 0.36, 0.3]], c = cs[i % 3];
    g.matiere('roche'); g.couleur(c[0], c[1], c[2]); g.finesse(1.6); g.lisser(55);
    g.bruit(0.2);
    g.ellipsoide(1, 0.8 + i * 0.05, 0.9, 12, 8);
    g.bruit(0.14);
    g.pousser(); g.deplacer(0.45, 0.35 - i * 0.1, 0.2); g.ellipsoide(0.55, 0.45, 0.5, 9, 6); g.depiler();
    g.pousser(); g.deplacer(-0.35, -0.3, -0.4 + i * 0.15); g.ellipsoide(0.5, 0.42, 0.55, 9, 6); g.depiler();
    g.bruit(0);
    if (i === 1) {      // cristaux qui brillent dans une fissure
      g.matiere('cristal'); g.couleur(0.4, 0.8, 1); g.emissif(0.6);
      for (let j = 0; j < 4; j++) g.pointe([0.2 + j * 0.08, 0.55, -0.1 + j * 0.12], [0.35 + j * 0.15, 1.0 + j * 0.06, 0.05 + j * 0.2], 0.09, 5);
      g.emissif(0);
      g.lueur(0.35, 0.8, 0.1, 0.9, 0.4, 0.8, 1, 0.4);
    }
    MODELES[k] = g.maillage();
    return MODELES[k];
  }
  // Champ d'astéroïdes : [x, y, z, taille, modèle, axe de rotation, vitesse de rotation, dérive].
  const ASTEROIDES = [
    [22, 17, 194, 3.2, 0], [49, 31, 186, 5.5, 1], [9, 7, 152, 9, 2], [62, 5, 140, 6.5, 0], [-14, 27, 168, 2.6, 1],
    [-42, -12, 88, 15, 2], [74, 22, 58, 9, 0], [27, 15.5, 68, 2.4, 1], [45, 1, 42, 3.2, 2], [-28, 40, 150, 4.2, 0],
    [30, 34, 230, 2, 2], [40, 9, 196, 1.4, 1], [18, 30, 205, 1.1, 0],
  ];
  const MAT = new Float32Array(16);
  function matrice(o, px, py, pz, X, Y, Z, s) {
    o[0] = X[0] * s; o[1] = X[1] * s; o[2] = X[2] * s; o[3] = 0;
    o[4] = Y[0] * s; o[5] = Y[1] * s; o[6] = Y[2] * s; o[7] = 0;
    o[8] = Z[0] * s; o[9] = Z[1] * s; o[10] = Z[2] * s; o[11] = 0;
    o[12] = px; o[13] = py; o[14] = pz; o[15] = 1;
    return o;
  }
  // Fusée posée (coordonnées de la simulation) : avant (sim) f, roulis r. Repère du moteur : z → −z.
  const VX = [0, 0, 0], VY = [0, 0, 0], VZ = [0, 0, 0];
  function poserFusee(m, x, y, z, f, r) {
    const fx = f[0], fy = f[1], fz = -f[2];
    let rx = -fz, ry = 0, rz = fx;
    const rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
    let ux = ry * fz - rz * fy, uy = rz * fx - rx * fz, uz = rx * fy - ry * fx;
    const cr = Math.cos(r), sr = Math.sin(r);
    VX[0] = rx * cr + ux * sr; VX[1] = ry * cr + uy * sr; VX[2] = rz * cr + uz * sr;
    VY[0] = ux * cr - rx * sr; VY[1] = uy * cr - ry * sr; VY[2] = uz * cr - rz * sr;
    VZ[0] = -fx; VZ[1] = -fy; VZ[2] = -fz;
    M.poserMat(m, matrice(MAT, x, y, -z, VX, VY, VZ, 1));
  }
  // Point du repère de la fusée posée en dernier (local : x à droite, y en haut, z vers l'arrière) vers le
  // repère de la simulation.
  function pointFusee(x, y, z, lx, ly, lz, o) {
    o[0] = x + VX[0] * lx + VY[0] * ly + VZ[0] * lz;
    o[1] = y + VX[1] * lx + VY[1] * ly + VZ[1] * lz;
    o[2] = z - (VX[2] * lx + VY[2] * ly + VZ[2] * lz);
    return o;
  }
  function poserAsteroide(a, t) {
    const i = a[4], ang = t * (0.12 + (i * 0.07)) + a[0] * 0.1, ax = Math.sin(a[1] + 1.3), az = Math.cos(a[2] * 0.3);
    const l = Math.hypot(ax, 0.6, az), kx = ax / l, ky = 0.6 / l, kz = az / l, c = Math.cos(ang), s = Math.sin(ang), C = 1 - c;
    VX[0] = c + kx * kx * C; VX[1] = ky * kx * C + kz * s; VX[2] = kz * kx * C - ky * s;
    VY[0] = kx * ky * C - kz * s; VY[1] = c + ky * ky * C; VY[2] = kz * ky * C + kx * s;
    VZ[0] = kx * kz * C + ky * s; VZ[1] = ky * kz * C - kx * s; VZ[2] = c + kz * kz * C;
    const dx = Math.sin(i + a[0]) * 0.4 * t, dy = Math.cos(a[1]) * 0.25 * t;
    M.poserMat(modeleAsteroide(i), matrice(MAT, a[0] + dx, a[1] + dy, -a[2], VX, VY, VZ, a[3]));
  }

  // --- Lancement, attente du son, fin ---------------------------------------------------------------
  function cineAuDemarrage() {
    if (P.cine || !M || navigator.webdriver || window.JEL_AFFICHE || window.JEL_APERCU || window.JEL_DEBUG) return false;
    try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (e) { /* rien */ }
    return true;
  }
  function lancerCine(o) {
    if (!M) return false;
    o = o || {};
    preparerTraces();
    CINE.ar = construireArene('station'); CINE.A = CINE.ar.A;
    for (const c of [CINE_HEROS, CINE_RIVAL, AILIERS[1].coul]) modeleFusee(c);
    for (let i = 0; i < 3; i++) modeleAsteroide(i);
    modelePilote(CINE_HEROS); modelePilote(CINE_RIVAL);
    for (const c of CINE_PALETTE) modelePilote(c);
    creerSimCine();
    Object.assign(CINE, { actif: true, test: !!o.test, finRapide: false, attente: false, tape: -1, age: 0, t: 0, s: 0, sPrec: 0, plan: -1, fin: -1, cible: -1, ev: 0, horloge: false, coupe: true, brume: -1, suivi: -1 });
    CINE.boules.length = 0; CINE.marche[0] = CINE.marche[1] = 0; COUPS[0].length = COUPS[1].length = 0;
    MUS.i = 0;
    for (const e of ECRANS) montrerEl(e, false);
    montrerEl('hud', false);
    IU.ecran = 'cine';
    sortirPointeur();
    const el = $('cine');
    el.classList.remove('cache', 'sortie'); el.classList.add('ouvert');
    montrerEl('cineLancer', false);
    $('cineNoir').style.opacity = '1';
    M.vider(); LUMS.length = 0; CAM.secousse = 0; VUE.posee = null;
    if (!CINE.test) {
      demarrerSon();
      const pret = AUDIO.ctx && AUDIO.ctx.state === 'running';
      // son coupé par le joueur, ou pas de son possible : rien à attendre
      if (CINE_ATTENDRE_SON && P.op.son && AUDIO.ctx && !pret) CINE.attente = true;
    }
    return true;
  }
  function commencerCine() {
    CINE.attente = false; CINE.t = 0; CINE.s = 0; CINE.sPrec = 0;
    montrerEl('cineLancer', false);
    preparerSonCine();
  }
  // Passer (bouton, Échap, Entrée, Espace) : fondu au noir rapide puis fin.
  function passerCine() {
    if (!CINE.actif || CINE.fin >= 0) return;
    if (CINE.attente) commencerCine();
    CINE.fin = CINE.t; CINE.finRapide = true;
    couperSonCine(0.12);
  }
  function terminerCine() {
    CINE.actif = false;
    couperSonCine(0.05);
    M.vider(); LUMS.length = 0; CAM.secousse = 0; VUE.posee = null;
    CINE.sim = null;
    P.cine = 1;
    sauver();
    const el = $('cine');
    el.classList.add('sortie'); el.classList.remove('ouvert');
    const n = $('cineNoir');
    n.style.opacity = '1';
    requestAnimationFrame(() => requestAnimationFrame(() => { n.style.opacity = '0'; }));
    setTimeout(() => { if (!CINE.actif) el.classList.add('cache'); }, 800);
    peindreTitre();
    aller('titre');
  }
  clic('cinePasser', passerCine);
  clic('bCine', () => lancerCine({}));
  $('cine').addEventListener('pointerdown', (e) => {
    if (!CINE.actif || !CINE.attente || e.target.closest('#cinePasser')) return;
    demarrerSon(); CINE.tape = CINE.age;
  });
  window.addEventListener('keydown', (e) => {
    if (!CINE.actif) return;
    const c = e.code;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.repeat) return;
    if (CINE.attente && (c === 'Enter' || c === 'Space' || c === 'NumpadEnter')) { demarrerSon(); CINE.tape = CINE.age; return; }
    if (c === 'Escape' || c === 'Enter' || c === 'Space' || c === 'NumpadEnter') passerCine();
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden && CINE.actif && !CINE.test) passerCine(); });

  // --- Robots en fond : un vrai match dans la station ------------------------------------------------
  function creerSimCine() {
    const graine = 20261223;
    const config = TR.configMode(SIM, { mode: 'cps8', carte: 'station', niveau: 3 }, 0, graine);
    for (let c = 0; c < config.ctl.length; c++) config.ctl[c] = 3;
    const s = new TR.Simulation(SIM, graine, config);
    for (let i = 0; i < 300 && (s.etat.ph < 2 || i < 200) && !s.resultat; i++) s.avancer([]);
    O.sorties();
    CINE.sim = s; CINE.simS = 0;
    CINE.prec = s.etat.p.map((p) => ({ x: p.x, y: p.y, z: p.z, l: p.l, nv: p.nv }));
    CINE.aff = s.etat.p.map(() => ({ marche: 0, vit: 0, x: 0, z: 0 }));
  }
  // Avance les robots jusqu'au temps de la scène s (effets et sons, sauf en avance rapide).
  function avancerSimCine(s, effets) {
    const sim = CINE.sim;
    if (!sim) return;
    let n = 0;
    while (CINE.simS + TICK <= s && (n < 8 || !effets)) {
      const e = sim.etat;
      for (let c = 0; c < e.p.length; c++) { const p = e.p[c], q = CINE.prec[c]; q.x = p.x; q.y = p.y; q.z = p.z; q.l = p.l; q.nv = p.nv; }
      sim.avancer([]);
      CINE.simS += TICK; n++;
      if (effets) effetsSimCine(sim.etat); else O.sorties();
      if (sim.resultat) { creerSimCine(); CINE.simS = s; return; }
    }
    if (CINE.simS + TICK <= s) CINE.simS = s - TICK * 0.99;
  }
  function couleurCine(c) { return CINE_PALETTE[c % 8]; }
  function effetsSimCine(e) {
    for (const s of O.sorties()) {
      switch (s.type) {
        case 'rayon': traceurRayon(s.b, s.c - 0.3, s.d, s.e, s.f, s.g, couleurCine(s.a), false); impact(s.e, s.f, s.g, false); jouerSon('rayonLoin', s.b, s.c, s.d); break;
        case 'explosion': explosionVue(s.b, s.c, s.d, couleurCine(s.a)); jouerSon('explosion', s.b, s.c, s.d); break;
        case 'apparition': apparitionVue(s.b, s.c, s.d, couleurCine(s.a), true); break;
        case 'portail': eclatPortail(s.b, s.c, s.d); break;
        case 'elim': { const q = CINE.prec[s.a]; if (q) { desintegrer(q.x, q.y, q.z, couleurCine(s.a)); jouerSon('desintegration', q.x, q.y, q.z); } break; }
      }
    }
  }

  // --- Évènements du film (temps t) ---------------------------------------------------------------
  const PH = { x: 0, y: 0, z: 0 }, PR = { x: 0, y: 0, z: 0 };
  function lacetVers(a, b) { return O.lacetDe(b.x - a.x, b.z - a.z); }
  function heros(s) { return poseTrace(TRACE_HEROS, s === undefined ? CINE.s : s, POSE[0]); }
  function rival(s) { return poseTrace(TRACE_RIVAL, s === undefined ? CINE.s : s, POSE[1]); }
  // Rayon de a vers un point ; touche : le point est sur b (poitrine ou tête).
  function rayonCine(a, b, cible, coul, son, toucheB, tete) {
    const l = b ? lacetVers(a, b) : O.lacetDe(cible[0] - a.x, cible[2] - a.z), m = boucheCine(a, l);
    const p = toucheB ? [b.x, b.y + (tete ? 1.62 : 1.15), b.z] : cible;
    traceurRayon(m[0], m[1], m[2], p[0], p[1], p[2], coul, false);
    impact(p[0], p[1], p[2], !!toucheB);
    if (son) jouerSon(son, m[0], m[1], m[2]);
    if (toucheB) jouerSon(tete ? 'tete' : 'touche', p[0], p[1], p[2]);
  }
  function bouleCine(a, cible, coul, duree) {
    const l = O.lacetDe(cible[0] - a.x, cible[2] - a.z), m = boucheCine(a, l);
    CINE.boules.push({ s0: CINE.s, s1: CINE.s + duree, de: m, vers: cible, coul, fait: false });
    jouerSon('boule', m[0], m[1], m[2]);
  }
  const COUPS = [[], []];
  function toucheCine(i) { COUPS[i].push(CINE.s); }
  const EVENEMENTS = [
    [11.15, () => { const p = [16.3, 4.4, -31.5]; eclatPortail(p[0], p[1] - 1, p[2]); for (let i = 0; i < 26; i++) M.particule(p[0], p[1], -p[2], (Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6, 0.5, 0.18, 0.02, 0.6, 1, 1, 1, 4, 1); lumiereBreve(p[0], p[1], p[2], CINE_HEROS, 8, 0.35); jouerSon('tremplin', p[0], p[1], p[2]); }],
    [11.75, () => { const h = heros(); jouerSon('double', h.x, h.y, h.z); anneauSaut(h); }],
    [12.4, () => { const h = heros(); poussiere(h); jouerSon('atterrir', h.x, h.y, h.z); }],
    [12.72, () => { eclatPortail(4.5, 0, -36.5); jouerSon('portail', 4.5, 1, -36.5); }],
    [13, () => { eclatPortail(8.5, 4.5, -3); apparitionVue(8.5, 4.5, -3, CINE_HEROS, false); jouerSon('portail', 8.5, 5.5, -3); }],
    [13.2, () => { const h = heros(); jouerSon('saut', h.x, h.y, h.z); }],
    [13.55, () => { const h = heros(); jouerSon('double', h.x, h.y, h.z); anneauSaut(h); }],
    [13.72, () => { rayonCine(heros(), rival(), null, CINE_HEROS, 'rayon', true, false); toucheCine(1); }],
    [14.1, () => { const h = heros(); poussiere(h); jouerSon('atterrir', h.x, h.y, h.z); bouleCine(rival(), [2.4, 0.55, -2.9], CINE_RIVAL, 0.5); }],
    [14.75, () => { rayonCine(rival(), null, [-1.5, 0.05, 0.4], CINE_RIVAL, 'rayonLoin'); }],
    [15.35, () => { const h = heros(); jouerSon('tremplin', h.x, h.y, h.z); for (let i = 0; i < 18; i++) M.particule(-6 + (Math.random() - 0.5), 0.1, -(6 + (Math.random() - 0.5)), (Math.random() - 0.5) * 2, 4 + Math.random() * 5, (Math.random() - 0.5) * 2, 0.5, 0.14, 0.02, 0.4, 1, 0.9, 1, 2, 1); }],
    [15.9, () => { rayonCine(rival(), null, [-10, 7.1, 6.3], CINE_RIVAL, 'rayonLoin'); }],
    [16.35, () => { const h = heros(); poussiere(h); jouerSon('atterrir', h.x, h.y, h.z); }],
    [16.9, () => { rayonCine(rival(), null, [-7.15, 4.55, 4.7], CINE_RIVAL, 'rayon'); CAM.secousse = Math.max(CAM.secousse, 0.7); }],
    [T_MORT, () => {
      const h = heros(), r = rival(), l = lacetVers(h, r), m = boucheCine(h, l), p = [r.x, r.y + 1.62, r.z];
      traceurRayon(m[0], m[1], m[2], p[0], p[1], p[2], CINE_HEROS, false);
      impact(p[0], p[1], p[2], true);
      sonsRalenti();
    }],
    [T_MORT + 0.04, () => { const r = rival(); desintegrer(r.x, r.y, r.z, CINE_RIVAL); lumiereBreve(r.x, r.y + 1.2, r.z, [1, 0.6, 0.9], 10, 2.2); }],
    [T_RETOUR, () => { apparitionVue(4.2, 0, 6, CINE_RIVAL, true); jouerSon('apparition', 4.2, 1, 6); }],
    [22, () => { bouleCine(rival(), [-8, 5.1, 5.5], CINE_RIVAL, 0.85); }],
    [22.35, () => { const h = heros(); jouerSon('saut', h.x, h.y, h.z); }],
    [22.6, () => { const h = heros(); jouerSon('double', h.x, h.y, h.z); anneauSaut(h); }],
    [23.15, () => { const h = heros(); poussiere(h); jouerSon('atterrir', h.x, h.y, h.z); }],
    [23.3, () => { rayonCine(heros(), rival(), null, CINE_HEROS, 'rayon', true, false); toucheCine(1); }],
    [23.65, () => { rayonCine(rival(), null, [-10, 2.6, 4.2], CINE_RIVAL, 'rayonLoin'); }],
  ];
  // Échanges de tirs pendant la montée finale.
  for (let t = 24.4, i = 0; t < 34.5; t += 0.75, i++) {
    if (i % 3 === 0) EVENEMENTS.push([t, () => { rayonCine(heros(), rival(), null, CINE_HEROS, 'rayonLoin', true, false); toucheCine(1); }]);
    else if (i % 3 === 1) EVENEMENTS.push([t, () => { const h = heros(); rayonCine(rival(), null, [h.x + 1.2, 0.05, h.z - 0.8], CINE_RIVAL, 'rayonLoin'); }]);
    else if (i % 6 === 2) EVENEMENTS.push([t, () => { const h = heros(); bouleCine(rival(), [h.x - 0.8, 0.5, h.z + 1], CINE_RIVAL, 0.6); }]);
  }
  EVENEMENTS.sort((a, b) => a[0] - b[0]);
  function anneauSaut(h) {
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; M.particule(h.x + Math.cos(a) * 0.35, h.y + 0.1, -(h.z + Math.sin(a) * 0.35), Math.cos(a) * 2.2, -0.6, -Math.sin(a) * 2.2, 0.3, 0.12, 0.01, 0.55, 1, 1, 1, 0, 1); }
  }
  function poussiere(h) {
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283; M.particule(h.x + Math.cos(a) * 0.3, h.y + 0.05, -(h.z + Math.sin(a) * 0.3), Math.cos(a) * 1.8, 0.3 + Math.random() * 0.4, -Math.sin(a) * 1.8, 0.6, 0.25, 0.6, 0.55, 0.6, 0.68, 0.45, -0.2, 0); }
  }

  // --- Avancée d'une image ------------------------------------------------------------------------
  function planDe(t) { let p = 0; while (p < CINE_PLANS.length - 2 && t >= CINE_PLANS[p + 1]) p++; return p; }
  function majCine(dt) {
    CINE.age += dt;
    if (CINE.attente) {
      if (CINE.age > 0.4) montrerEl('cineLancer', true);
      const ctx = AUDIO.ctx;
      if (ctx && ctx.state === 'running') commencerCine();
      else if (CINE.tape >= 0 && CINE.age - CINE.tape > 0.7) commencerCine();     // pas de son possible : sans lui
      return;
    }
    // horloge : temps réel de l'image, recalé en douceur sur l'horloge du son quand il joue
    if (CINE.cible < 0 || CINE.t < CINE.cible) CINE.t += dt;
    if (CINE.cible >= 0 && CINE.t >= CINE.cible) CINE.t = CINE.cible;
    const ctx = AUDIO.ctx;
    if (!CINE.test && CINE.son && ctx && ctx.state === 'running') {
      if (!CINE.horloge) { CINE.base = ctx.currentTime - CINE.t; CINE.horloge = true; }
      const ecart = (ctx.currentTime - CINE.base) - CINE.t;
      if (Math.abs(ecart) > 0.25) CINE.base = ctx.currentTime - CINE.t;
      else CINE.t += ecart * 0.1;
      planifierMusique();
    }
    CINE.sPrec = CINE.s;
    CINE.s = sDe(CINE.t);
    const ds = Math.max(0, CINE.s - CINE.sPrec);
    while (CINE.ev < EVENEMENTS.length && EVENEMENTS[CINE.ev][0] <= CINE.t) EVENEMENTS[CINE.ev++][1]();
    avancerSimCine(CINE.s, true);
    for (let i = LUMS.length - 1; i >= 0; i--) { LUMS[i].age += ds; if (LUMS[i].age > LUMS[i].vie) LUMS.splice(i, 1); }
    CAM.secousse = Math.max(0, CAM.secousse - dt * 2.5);
    // boules posées à la main : explosion à l'arrivée
    for (const b of CINE.boules) if (!b.fait && CINE.s >= b.s1) {
      b.fait = true;
      explosionVue(b.vers[0], b.vers[1], b.vers[2], b.coul); jouerSon('explosion', b.vers[0], b.vers[1], b.vers[2]);
    }
    // fin : fondu au noir
    if (CINE.fin < 0 && CINE.t >= CINE_DUREE - 0.8) CINE.fin = CINE.t;
    if (CINE.fin >= 0 && CINE.t - CINE.fin >= (CINE.finRapide ? 0.3 : 0.8)) terminerCine();
  }
  // Avance rapide (mode test) : effets sautés, robots rattrapés.
  function chercherCine(t) {
    CINE.attente = false; CINE.t = t; CINE.s = CINE.sPrec = sDe(t);
    while (CINE.ev < EVENEMENTS.length && EVENEMENTS[CINE.ev][0] < t) CINE.ev++;
    avancerSimCine(CINE.s, false);
    for (const b of CINE.boules) b.fait = true;
    CINE.coupe = true;
  }

  // --- Caméra de chaque plan ------------------------------------------------------------------------
  const PF = [0, 0, 0], CF = [0, 0, 0, 0], PA = [0, 0, 0];
  function regarder(x, y, z, tx, ty, tz, fovH, lent) {
    const V = CINE.vise, k = CINE.coupe || !lent ? 1 : 1 - Math.exp(-lent * CINE.dtImage);
    V.x += (tx - V.x) * k; V.y += (ty - V.y) * k; V.z += (tz - V.z) * k;
    CAM.x = x; CAM.y = y; CAM.z = z;
    const bx = V.x - x, by = V.y - y, bz = V.z - z;
    CAM.l = O.lacetDe(bx, bz); CAM.t = Math.atan2(by, Math.hypot(bx, bz));
    const asp = innerWidth / Math.max(1, innerHeight);
    CAM.fov = borne(2 * Math.atan(Math.tan(fovH * Math.PI / 360) / asp) * 180 / Math.PI, 34, 96);
  }
  function cameraCine(t, s) {
    const p = CINE.plan, t0 = CINE_PLANS[p], u = (t - t0) / (CINE_PLANS[p + 1] - t0);
    switch (p) {
      case 0: {      // l'espace : la fusée frôle la caméra et file vers la station
        surChemin(FUSEE, t, PF);
        const w = 0.25 * borne((214 - PF[2]) / 40, 0, 1);
        regarder(34 - 1.1 * t, 24 - 0.3 * t, 214 - 2 * t, lerp(0, PF[0], w), lerp(5, PF[1], w), lerp(0, PF[2], w), 58, 3);
        break;
      }
      case 1: {      // à côté de la fusée qui longe la station
        surChemin(FUSEE, t, PF); capDe((x, o) => surChemin(FUSEE, x, o), t, CF);
        const rx = -CF[2], rz = CF[0], k = lerp(-9, -4.5, u), c = 5.2 + u * 0.8;
        regarder(PF[0] + CF[0] * k + rx * c, PF[1] + 1.6 + CF[1] * k, PF[2] + CF[2] * k + rz * c,
          PF[0] + CF[0] * 14 - rx * 4, PF[1] + CF[1] * 14, PF[2] + CF[2] * 14 - rz * 4, 62, 0);
        break;
      }
      case 2: {      // dans le hall : un robot au combat, vu de dos
        const sim = CINE.sim, e = sim.etat, a = borne((s - CINE.simS) / TICK, 0, 1);
        if (CINE.suivi < 0 || e.p[CINE.suivi].v <= 0) {
          let mieux = -1, d = 1e9;
          for (let c = 0; c < e.p.length; c++) { const q = e.p[c]; if (q.v <= 0) continue; const dd = Math.hypot(q.x, q.z) + Math.abs(q.y) * 2; if (dd < d) { d = dd; mieux = c; } }
          CINE.suivi = mieux;
        }
        if (CINE.suivi < 0) { regarder(0, 6, 9, 0, 1, 0, 70, 0); break; }
        const P2 = poseSimCine(e, CINE.suivi, a), hx = P2[0], hy = P2[1] + 1.55, hz = P2[2], sl = Math.sin(P2[3]), cl = Math.cos(P2[3]);
        let vx = -sl * 3.2 + cl * 0.9, vy = 0.7, vz = cl * 3.2 + sl * 0.9;
        const lg = Math.hypot(vx, vy, vz), d = O.rayon(CINE.A, hx, hy, hz, vx / lg, vy / lg, vz / lg, lg + 0.4);
        if (d < lg + 0.3) { const k = Math.max(0.15, (d - 0.3) / lg); vx *= k; vy *= k; vz *= k; }
        const C = CINE.cam, k = CINE.coupe ? 1 : 1 - Math.exp(-CINE.dtImage * 7);
        C.x += (hx + vx - C.x) * k; C.y += (hy + vy - C.y) * k; C.z += (hz + vz - C.z) * k;
        regarder(C.x, C.y, C.z, hx + sl * 5, hy - 0.35, hz - cl * 5, 74, 9);
        break;
      }
      case 3: {      // le hangar : la fusée freine dans l'ouverture, le pilote saute et file au portail
        surChemin(FUSEE, t, PF);
        const h = heros(s);
        let tx = PF[0] - 2, ty = PF[1] + 0.5, tz = PF[2];
        if (t > 11.15) { const k = lisse(11.15, 11.9, t); tx = lerp(tx, h.x, k); ty = lerp(ty, h.y + 1, k); tz = lerp(tz, h.z, k); }
        regarder(-1.6 + 0.35 * (t - t0), 1.55, -33.4 - 0.25 * (t - t0), tx, ty, tz, 64, 4);
        break;
      }
      case 4: {      // le hall : sortie du portail au balcon, saut, rayon, boule
        const h = heros(s);
        regarder(-5.6 + u * 0.8, 1.5 + u * 0.3, 6.5 - u * 0.4, lerp(h.x, 3.4, 0.35), h.y + 1.3, lerp(h.z, 2, 0.35), 74, 3.5);
        break;
      }
      case 5: {      // au ras du sol près du tremplin : le pilote passe au-dessus de la caméra
        const h = heros(s);
        regarder(-2.1 - u * 0.4, 0.45, 4.9 - u * 0.6, h.x, h.y + 1.1, h.z, 82, 5);
        break;
      }
      case 6: {      // au balcon ouest, par-dessus l'épaule ; ralenti : la caméra suit le rayon puis tourne
        const r = rival(sDe(T_MORT - 0.01)), cible = [r.x, r.y + 1.5, r.z];
        if (t < T_MORT) {
          regarder(-9.4, 6.05, 6.75, cible[0], cible[1] - 0.4, cible[2], 60, 2.5);
        } else if (t < 19.2) {
          const k = lisse(T_MORT, 19.2, t);
          regarder(lerp(-9.4, r.x - 3.3, k), lerp(6.05, 2.2, k), lerp(6.75, r.z + 1.2, k), cible[0], cible[1] - 0.2 * k, cible[2], lerp(60, 52, k), 6);
        } else {
          const a = lerp(Math.atan2(1.2, -3.3), Math.atan2(1.2, -3.3) + 2.1, lisse(19.2, 21, t)), rr = Math.hypot(3.3, 1.2);
          regarder(r.x + Math.cos(a) * rr, lerp(2.2, 1.3, lisse(19.2, 21, t)), r.z + Math.sin(a) * rr, cible[0], cible[1] - 0.25, cible[2], 52, 0);
        }
        break;
      }
      case 7: {      // vue haute du hall : le rival réapparaît, la boule, l'esquive
        const h = heros(s), r = rival(s);
        regarder(8.6 - u * 0.6, 7.6 - u * 0.4, -8.6 + u * 0.5, (h.x + r.x) / 2, 1.6, (h.z + r.z) / 2, 66, 2);
        break;
      }
      default: {     // la caméra s'élève au-dessus de la station ; le titre apparaît
        const k = lisse(24, 33.5, t), q = (a, b, c, d) => {
          const v = 1 - k; return v * v * v * a + 3 * v * v * k * b + 3 * v * k * k * c + k * k * k * d;
        };
        const x = q(0.5, 0.5, 34, 76) + (t - 33.5 > 0 ? (t - 33.5) * 1.2 : 0), y = q(2.1, 16, 58, 88), z = q(5.8, 4.5, 78, 156);
        const fx = q(-1.2, -0.5, 0, 0), fy = q(1.2, 1, -3, -5), fz = q(0.2, 0, -6, -10);
        regarder(x, y, z, fx, fy, fz, lerp(70, 56, k), 0);
      }
    }
  }
  const PS = [0, 0, 0, 0];
  function poseSimCine(e, c, a) {
    const p = e.p[c], q = CINE.prec[c] && CINE.prec[c].nv === p.nv ? CINE.prec[c] : p;
    PS[0] = lerp(q.x, p.x, a); PS[1] = lerp(q.y, p.y, a); PS[2] = lerp(q.z, p.z, a); PS[3] = q.l + angleCourt(p.l - q.l) * a;
    return PS;
  }

  // --- Dessin --------------------------------------------------------------------------------------
  function dessinerCine(dt) {
    CINE.dtImage = dt;
    majCine(dt);
    if (!CINE.actif) return;
    const t = CINE.t, s = CINE.s, plan = planDe(t);
    if (plan !== CINE.plan) { CINE.plan = plan; CINE.coupe = true; if (plan === 2) CINE.suivi = -1; }
    const ar = CINE.ar, A = CINE.A, sim = CINE.sim, e = sim.etat, a = borne((s - CINE.simS) / TICK, 0, 1);
    if (VUE.posee !== ar) { poserAmbiance(ar); VUE.posee = ar; CINE.brume = -1; }
    cameraCine(CINE.attente ? 0 : t, s);
    if (CINE.attente) { CAM.x += Math.sin(CINE.age * 0.3) * 0.6; CAM.y += Math.sin(CINE.age * 0.21) * 0.3; }
    CINE.coupe = false;
    // brume : légère dans l'espace, celle de l'arène à l'intérieur
    const brume = plan <= 1 ? 0.0009 : plan === 8 ? lerp(0.0035, 0.0009, lisse(26, 31, t)) : 0.0035;
    if (Math.abs(brume - CINE.brume) > 0.00004) { M.ambiance({ densiteBrume: brume }); CINE.brume = brume; }
    M.debut({ x: CAM.x, y: CAM.y, z: -CAM.z, lacet: CAM.l, tangage: CAM.t, fov: CAM.fov, temps: s, secousse: CAM.secousse });
    dessinerArene(ar, e, s, null, -1);
    // robots du match en fond
    for (let c = 0; c < e.p.length; c++) {
      const p = e.p[c];
      if (p.v <= 0) continue;
      const P2 = poseSimCine(e, c, a), f = CINE.aff[c];
      const v = Math.hypot(P2[0] - f.x, P2[2] - f.z) / Math.max(dt, 1e-3);
      f.x = P2[0]; f.z = P2[2];
      f.vit += (Math.min(v, 20) - f.vit) * Math.min(1, dt * 10);
      if (p.s) f.marche += f.vit * Math.max(0, s - CINE.sPrec) * 1.9;
      const ec = p.pr > 0 ? 0.35 + 0.25 * Math.sin(s * 20) : 0;
      M.poser(modelePilote(couleurCine(c)), P2[0], P2[1], -P2[2], P2[3], 1, 1, 1, 1, ec, f.marche, p.s ? borne(f.vit / R.vitesse, 0, 1) : 0.25, 0, p.bo[O.B_INVISIBLE] > 0 ? 0.3 : 1);
    }
    for (const b of e.b) { const k = a * TICK; M.poser(modeleBoule(couleurCine(b.c)), b.x + b.vx * k, b.y + b.vy * k, -(b.z + b.vz * k), s * 4, b.f > 1 ? 1.35 : 1); }
    for (let i = 0; i < A.obj.length; i++) {
      const ob = A.obj[i];
      if (e.o[i] > 0) continue;
      if (!e.bn && ob.t !== 'sante' && ob.t !== 'mega' && ob.t !== 'armure') continue;
      M.poser(modeleObjet(ob.t), ob.x, ob.y + 0.85 + Math.sin(s * 2.4 + i) * 0.1, -ob.z, s * 1.6 + i, 1);
    }
    // le pilote et son rival
    dessinerDuo(s);
    for (const b of CINE.boules) {
      if (s < b.s0 || s > b.s1) continue;
      const k = (s - b.s0) / (b.s1 - b.s0);
      M.poser(modeleBoule(b.coul), lerp(b.de[0], b.vers[0], k), lerp(b.de[1], b.vers[1], k) + Math.sin(k * Math.PI) * 0.4, -lerp(b.de[2], b.vers[2], k), s * 4, 1.15);
    }
    // fusées, astéroïdes, traînées de vitesse
    let lumFusee = null;
    if (t < 14.2) lumFusee = dessinerFusees(t, plan);
    if (plan <= 1 || plan === 8) for (const as of ASTEROIDES) poserAsteroide(as, CINE.age);
    if (plan === 1) trainees(t);
    // lumières : moteur de la fusée, éclairs récents proches, puis les lampes les plus proches
    let n = 0;
    if (lumFusee) { M.lumiere(lumFusee[0], lumFusee[1], -lumFusee[2], lumFusee[3], lumFusee[4], lumFusee[5], lumFusee[6]); n++; }
    for (let i = LUMS.length - 1; i >= 0 && n < 4; i--) {
      const L = LUMS[i];
      if (Math.hypot(L.x - CAM.x, L.y - CAM.y, L.z - CAM.z) > 60) continue;
      const k = 1 - L.age / L.vie;
      M.lumiere(L.x, L.y, -L.z, L.r * k, L.v * k, L.b * k, L.portee); n++;
    }
    const proches = ar.lampes.slice().sort((p, q) => (Math.hypot(p.x - CAM.x, p.y - CAM.y, p.z - CAM.z) - p.p) - (Math.hypot(q.x - CAM.x, q.y - CAM.y, q.z - CAM.z) - q.p));
    for (let i = 0; i < proches.length && n < 6; i++, n++) { const L = proches[i]; M.lumiere(L.x, L.y, -L.z, L.r, L.v, L.b, L.p); }
    M.fin();
    // voile, éclair blanc, titre
    voilesCine(t);
  }
  const MORT_S = () => sDe(T_MORT);
  function dessinerDuo(s) {
    const ds = Math.max(0, s - CINE.sPrec);
    const h = { ...heros(s) }, r = { ...rival(s) };
    const sMort = MORT_S(), sRetour = sDe(T_RETOUR);
    const rivalVu = visible(VISIBLE_RIVAL, s) && (s < sMort + 0.34 || s >= sRetour);
    const lh = h.vise ? lacetVers(h, r) : Math.hypot(h.dx, h.dz) > 0.3 ? O.lacetDe(h.dx, h.dz) : lacetVers(h, r);
    const lr = r.vise ? lacetVers(r, h) : O.lacetDe(r.dx, r.dz);
    const duo = [[h, lh, CINE_HEROS, 0, visible(VISIBLE_HEROS, s)], [r, lr, CINE_RIVAL, 1, rivalVu]];
    for (const [p, l, c, i, vu] of duo) {
      if (!vu) continue;
      CINE.marche[i] += p.vit * ds * 1.9;
      let eclat = 0;
      for (const x of COUPS[i]) if (s >= x && s < x + 0.25) eclat = Math.max(eclat, 0.7 * (1 - (s - x) / 0.25));
      let fondu = 1, emis = 0;
      if (i === 1 && s >= sMort && s < sRetour) {
        const k = borne((s - sMort) / 0.34, 0, 1);
        fondu = 1 - k; eclat = 0.5 + k; emis = k;
        // éclats qui s'envolent pendant la désintégration (au rythme de la scène)
        const nb = Math.round(ds * 260);
        for (let j = 0; j < nb; j++) M.particule(p.x + (Math.random() - 0.5) * 0.7, p.y + Math.random() * 1.85, -(p.z + (Math.random() - 0.5) * 0.7), (Math.random() - 0.5) * 2.5, 0.8 + Math.random() * 2.5, (Math.random() - 0.5) * 2.5, 0.9 + Math.random() * 0.6, 0.09, 0.015, 1, 0.55 + Math.random() * 0.3, 0.85, 1, -1, 1);
      }
      if (i === 1 && s >= sRetour && s < sRetour + 0.4) { const k = (s - sRetour) / 0.4; fondu = k; eclat = 1 - k; }
      M.poser(modelePilote(c), p.x, p.y, -p.z, l, 1, 1, 1, 1, eclat, CINE.marche[i], p.air ? 0.25 : borne(p.vit / R.vitesse, 0, 1), emis, fondu);
    }
  }
  const FL = [0, 0, 0];
  function dessinerFusees(t, plan) {
    let lum = null;
    // le pilote
    surChemin(FUSEE, t, PF); capDe((x, o) => surChemin(FUSEE, x, o), t, CF, CAP_STATIONNAIRE);
    // roulis : on penche dans les virages (variation du cap)
    const PA2 = [0, 0, 0, 0]; capDe((x, o) => surChemin(FUSEE, x, o), t + 0.15, PA2, CAP_STATIONNAIRE);
    const vire = (PA2[0] * CF[2] - PA2[2] * CF[0]) / 0.15;
    const flotte = t > 10.8 && t < 12.6 ? Math.sin(t * 2.2) * 0.08 : 0;
    const roulis = borne(-vire * 0.55, -0.8, 0.8) + Math.sin(t * 1.3) * 0.04;
    poserFusee(modeleFusee(CINE_HEROS), PF[0], PF[1] + flotte, PF[2], CF, roulis);
    const gaz = t > 10.6 && t < 12.3 ? 0.35 : 1;
    flamme(PF[0], PF[1] + flotte, PF[2], CF, CINE_HEROS, gaz);
    pointFusee(PF[0], PF[1], PF[2], 0, -0.35, 5.2, FL);
    if (Math.hypot(FL[0] - CAM.x, FL[1] - CAM.y, FL[2] - CAM.z) < 45) lum = [FL[0], FL[1], FL[2], 0.5 * gaz + 0.3, 0.9 * gaz + 0.3, 1, 14];
    // les ailiers
    if (t < 9.5) for (const w of AILIERS) {
      const ft = (x, o) => posAilier(w, x, o);
      ft(t, PA); capDe(ft, t, CF);
      poserFusee(modeleFusee(w.coul), PA[0], PA[1], PA[2], CF, Math.sin(t * 1.1 + w.retard) * 0.08 + (t > 5.5 ? (w.sortie[0] > 0 ? -0.5 : 0.5) * lisse(5.5, 7, t) : 0));
      flamme(PA[0], PA[1], PA[2], CF, w.coul, 1);
    }
    return lum;
  }
  // Flamme des deux réacteurs : cœur blanc (traceur bref) et braises qui restent derrière.
  function flamme(x, y, z, f, c, gaz) {
    const cl = [c[0] * 0.5 + 0.5, c[1] * 0.5 + 0.5, c[2] * 0.5 + 0.5];
    for (const sx of [-1.05, 1.05]) {
      pointFusee(x, y, z, sx, -0.35, 4.9, FL);
      const bx = FL[0], by = FL[1], bz = FL[2];
      pointFusee(x, y, z, sx, -0.35, 4.9 + 2.6 * gaz, FL);
      M.traceur(bx, by, -bz, FL[0], FL[1], -FL[2], 0.55 * gaz + 0.2, cl[0] * 0.6, cl[1] * 0.6, cl[2] * 0.6, 0.03);
      M.traceur(bx, by, -bz, FL[0], FL[1], -FL[2], 0.2, 1, 1, 1, 0.03);
      for (let i = 0; i < 2; i++) {
        M.particule(bx, by, -bz, -f[0] * 9 * gaz + (Math.random() - 0.5), -f[1] * 9 * gaz + (Math.random() - 0.5), f[2] * 9 * gaz + (Math.random() - 0.5),
          0.28 + Math.random() * 0.15, 0.5 * gaz + 0.15, 0.05, cl[0], cl[1], cl[2], 0.8, 0, 1);
      }
    }
  }
  // Traînées de vitesse autour de la caméra (plan aux côtés de la fusée).
  function trainees(t) {
    capDe((x, o) => surChemin(FUSEE, x, o), t, CF);
    for (let i = 0; i < 3; i++) {
      const d = 6 + Math.random() * 20, a = Math.random() * 6.283, b = (Math.random() - 0.5) * 2.4;
      const x = CAM.x + Math.cos(a) * d, y = CAM.y + b * 6, z = CAM.z + Math.sin(a) * d, L = 2 + Math.random() * 4;
      M.traceur(x, y, -z, x - CF[0] * L, y - CF[1] * L, -(z - CF[2] * L), 0.025, 0.6, 0.75, 0.95, 0.07);
    }
  }
  function voilesCine(t) {
    let noir = Math.max(0, 1 - CINE.age / 0.9);
    if (CINE.fin >= 0) noir = Math.max(noir, borne((t - CINE.fin) / (CINE.finRapide ? 0.28 : 0.75), 0, 1));
    $('cineNoir').style.opacity = noir.toFixed(3);
    let flash = 0;
    for (const f of [12.75, 13]) if (t >= f - 0.06 && t < f + 0.4) flash = Math.max(flash, t < f ? (t - f + 0.06) / 0.06 : 1 - (t - f) / 0.4);
    if (t >= T_MORT && t < T_MORT + 0.25) flash = Math.max(flash, 0.35 * (1 - (t - T_MORT) / 0.25));
    $('cineFlash').style.opacity = (flash * (t >= 12.9 ? 0.85 : 1)).toFixed(3);
    const ti = $('cineTitre'), k = lisse(28, 29.4, t);
    ti.style.opacity = k.toFixed(3);
    ti.style.letterSpacing = (0.03 + 0.12 * lisse(28, 34, t)).toFixed(3) + 'em';
  }

  // --- Son et musique du film -----------------------------------------------------------------------
  // Musique calculée (120 battements par minute, ré mineur) : nappe, arpège, basse, batterie à partir de
  // l'entrée dans la station, coupée et assourdie pendant le ralenti, montée puis grand accord au titre.
  const MUS = { liste: [], i: 0 };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const ACCORDS = {
    re: { nappe: [62, 65, 69], arp: [50, 53, 57, 62, 65, 69], basse: 38 },
    sib: { nappe: [58, 62, 65], arp: [46, 50, 53, 58, 62, 65], basse: 34 },
    fa: { nappe: [60, 65, 69], arp: [53, 57, 60, 65, 69, 72], basse: 41 },
    do: { nappe: [60, 64, 67], arp: [48, 52, 55, 60, 64, 67], basse: 36 },
    sol: { nappe: [58, 62, 67], arp: [55, 58, 62, 67, 70, 74], basse: 43 },
    la: { nappe: [61, 64, 69], arp: [57, 61, 64, 69, 73, 76], basse: 45 },
    fin: { nappe: [50, 57, 62, 65, 69, 74], arp: [62, 65, 69, 74, 77, 81], basse: 38 },
  };
  const SUITE = [[0, 4, 're'], [4, 8, 'sib'], [8, 12, 'fa'], [12, 16, 'do'], [16, 20, 're'], [20, 24, 'sib'], [24, 26, 'sol'], [26, 28, 'la'], [28, 35.4, 'fin']];
  const RALENTI = [17.42, 20.5];
  function accordA(t) { for (const x of SUITE) if (t >= x[0] && t < x[1]) return ACCORDS[x[2]]; return ACCORDS.fin; }
  function preparerMusique() {
    const L = [];
    const ajoute = (t, f) => L.push([t, f]);
    const dansRalenti = (t) => t >= RALENTI[0] && t < RALENTI[1];
    for (const [a, b, nom] of SUITE) ajoute(a, (at) => nappe(at, ACCORDS[nom].nappe, b - a, nom === 'fin' ? 1.4 : 1));
    // arpège en doubles croches
    for (let t = 2; t < 34; t += 0.125) {
      if (dansRalenti(t) || (t >= 28 && t < 28.5)) continue;
      const i = Math.round(t / 0.125), A = accordA(t).arp, motif = [0, 2, 4, 5, 3, 1, 4, 2];
      let m = A[motif[i % 8] % A.length];
      if (t >= 24 && t < 28) m += 12;
      const fort = t < 5 ? 0.45 : t < 8 ? 0.7 : t >= 28 ? 0.5 : 1;
      if (t >= 28 && i % 2) continue;
      ajoute(t, (at) => arpege(at, t >= 28 ? m + 12 : m, fort, t < 8 ? 700 + t * 160 : t >= 28 ? 3400 : 2600));
    }
    // basse en croches
    for (let t = 4.5; t < 28; t += 0.25) {
      if (dansRalenti(t)) continue;
      ajoute(t, (at) => basse(at, accordA(t).basse, t < 8 ? 0.6 : 1));
    }
    // batterie
    for (let t = 8; t < 28; t += 0.5) {
      if (dansRalenti(t)) continue;
      const temps = Math.round(t / 0.5) % 4;
      ajoute(t, (at) => grosseCaisse(at, 1));
      if (temps === 1 || temps === 3) ajoute(t, (at) => caisse(at, 1));
    }
    for (let t = 9.75; t < 28; t += 0.5) if (!dansRalenti(t)) ajoute(t, (at) => charleston(at, 1));
    for (let t = 20.5; t < 21; t += 0.125) ajoute(t, (at) => caisse(at, 0.4 + (t - 20.5) * 1.2));
    for (let t = 26; t < 27; t += 0.25) ajoute(t, (at) => caisse(at, 0.5 + (t - 26) * 0.3));
    for (let t = 27; t < 28; t += 0.125) ajoute(t, (at) => caisse(at, 0.6 + (t - 27) * 0.5));
    // le ralenti : filtre fermé, coup sourd, battements de cœur
    ajoute(RALENTI[0], (at) => { const f = CINE.son.filtre.frequency; f.cancelScheduledValues(at); f.setTargetAtTime(360, at, 0.07); });
    ajoute(T_MORT, (at) => boom(at, 0.9));
    for (const t of [18.1, 18.85, 19.6]) ajoute(t, (at) => grosseCaisse(at, 0.8));
    ajoute(RALENTI[1] - 0.1, (at) => { const f = CINE.son.filtre.frequency; f.cancelScheduledValues(at); f.setTargetAtTime(18000, at, 0.12); });
    // montées et coups
    ajoute(11.55, (at) => montee(at, 1.2, 0.5));
    ajoute(13, (at) => { cymbale(at, 0.8); boom(at, 0.5); });
    ajoute(21, (at) => cymbale(at, 0.7));
    ajoute(26, (at) => montee(at, 2, 0.7));
    ajoute(28, (at) => { accordFrappe(at); cymbale(at, 1); boom(at, 1); grosseCaisse(at, 1.2); });
    // bruits de la fusée
    ajoute(0.45, (at) => passage(at, -0.7, 0.85, 1)); ajoute(0.95, (at) => passage(at, -0.8, 0.4, 0.7)); ajoute(1.4, (at) => passage(at, 0.2, 0.9, 0.7));
    ajoute(5, (at) => moteur(at, 3, 0.9));
    ajoute(9.6, (at) => freinage(at));
    ajoute(12.2, (at) => moteur(at, 1.2, 0.5));
    L.sort((a, b) => a[0] - b[0]);
    MUS.liste = L;
  }
  function preparerSonCine() {
    const a = AUDIO.ctx;
    CINE.son = null; CINE.horloge = false;
    if (!a || CINE.test) return;
    try {
      const sortie = a.createGain(), filtre = a.createBiquadFilter(), mus = a.createGain(), envoi = a.createGain(), retard = a.createDelay(1), retour = a.createGain(), lp = a.createBiquadFilter();
      filtre.type = 'lowpass'; filtre.frequency.value = 18000; filtre.Q.value = 0.9;
      sortie.gain.value = 0.95; mus.gain.value = 1;
      retard.delayTime.value = 0.375; retour.gain.value = 0.34; lp.type = 'lowpass'; lp.frequency.value = 2800; envoi.gain.value = 1;
      const fx = a.createGain(); fx.gain.value = 1; fx.connect(sortie);
      mus.connect(filtre); filtre.connect(sortie); sortie.connect(AUDIO.maitre);
      envoi.connect(retard); retard.connect(lp); lp.connect(retour); retour.connect(retard); lp.connect(filtre);
      CINE.son = { sortie, filtre, mus, envoi, fx };
      if (!MUS.liste.length) preparerMusique();
      MUS.i = 0;
    } catch (e) { CINE.son = null; }
  }
  function couperSonCine(duree) {
    const S = CINE.son;
    if (!S || !AUDIO.ctx) return;
    CINE.son = null;
    const now = AUDIO.ctx.currentTime;
    try { S.sortie.gain.cancelScheduledValues(now); S.sortie.gain.setTargetAtTime(0, now, duree); } catch (e) { /* rien */ }
    setTimeout(() => { try { S.sortie.disconnect(); } catch (e) { /* rien */ } }, 4000);
  }
  function planifierMusique() {
    while (MUS.i < MUS.liste.length && MUS.liste[MUS.i][0] < CINE.t + 0.35) {
      const x = MUS.liste[MUS.i++];
      if (x[0] >= CINE.t - 0.04 && CINE.son) { try { x[1](CINE.base + x[0]); } catch (e) { /* une note perdue */ } }
    }
  }
  // Instruments (at : heure du son).
  function voix(type, f, at, att, tenue, rel, vol, dest, det, coupe) {
    const a = AUDIO.ctx, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + att);
    g.gain.setValueAtTime(vol, at + att + tenue); g.gain.exponentialRampToValueAtTime(0.0001, at + att + tenue + rel);
    let n = o;
    if (coupe) { const l = a.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = coupe; l.Q.value = 0.8; o.connect(l); n = l; }
    n.connect(g); g.connect(dest);
    o.start(at); o.stop(at + att + tenue + rel + 0.05);
    return g;
  }
  function bruitLong(at, duree, vol, type, f0, f1, q, dest, monte) {
    const a = AUDIO.ctx, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = AUDIO.bruit; s.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f0, at); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + duree); fl.Q.value = q;
    if (monte) { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + duree * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, at + duree + 0.08); }
    else { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + duree); }
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(at, Math.random() * 0.5); s.stop(at + duree + 0.1);
    return g;
  }
  function nappe(at, notes, duree, fort) {
    const S = CINE.son;
    for (const m of notes) {
      for (const d of [-9, 8]) voix('sawtooth', hz(m), at, 1.1, Math.max(0.1, duree - 1.1), 1.4, 0.019 * fort, S.mus, d, 1500);
      voix('sine', hz(m - 12), at, 1.1, Math.max(0.1, duree - 1.1), 1.4, 0.018 * fort, S.mus);
    }
  }
  function arpege(at, m, fort, coupe) {
    const S = CINE.son, g = voix('square', hz(m), at, 0.004, 0.035, 0.16, 0.03 * fort, S.mus, 0, coupe);
    const e = AUDIO.ctx.createGain(); e.gain.value = 0.42; g.connect(e); e.connect(S.envoi);
  }
  function basse(at, m, fort) {
    const S = CINE.son;
    voix('sawtooth', hz(m), at, 0.006, 0.12, 0.1, 0.075 * fort, S.mus, 0, 420);
    voix('sine', hz(m - 12), at, 0.006, 0.14, 0.1, 0.11 * fort, S.mus);
  }
  function grosseCaisse(at, fort) {
    const a = AUDIO.ctx, o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(150, at); o.frequency.exponentialRampToValueAtTime(42, at + 0.16);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.55 * fort, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    o.connect(g); g.connect(CINE.son.mus); o.start(at); o.stop(at + 0.45);
  }
  function caisse(at, fort) {
    bruitLong(at, 0.18, 0.2 * fort, 'bandpass', 1900, 1400, 0.8, CINE.son.mus);
    voix('triangle', 200, at, 0.002, 0.02, 0.1, 0.1 * fort, CINE.son.mus);
  }
  function charleston(at, fort) { bruitLong(at, 0.05, 0.05 * fort, 'highpass', 7500, 7000, 0.7, CINE.son.mus); }
  function cymbale(at, fort) { bruitLong(at, 2.4, 0.14 * fort, 'highpass', 5000, 2600, 0.5, CINE.son.mus); }
  function boom(at, fort) {
    const a = AUDIO.ctx, o = a.createOscillator(), g = a.createGain();
    o.frequency.setValueAtTime(72, at); o.frequency.exponentialRampToValueAtTime(26, at + 1.6);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.7 * fort, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.8);
    o.connect(g); g.connect(CINE.son.fx); o.start(at); o.stop(at + 1.9);
    bruitLong(at, 1.3, 0.22 * fort, 'lowpass', 400, 50, 0.7, CINE.son.fx);
  }
  function montee(at, duree, fort) {
    bruitLong(at, duree, 0.16 * fort, 'bandpass', 300, 7000, 2.2, CINE.son.mus, true);
    const a = AUDIO.ctx, o = a.createOscillator(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(880, at + duree);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.04 * fort, at + duree * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, at + duree + 0.05);
    o.connect(g); g.connect(CINE.son.mus); o.start(at); o.stop(at + duree + 0.1);
  }
  function accordFrappe(at) {
    for (const m of [38, 50, 57, 62, 65, 69, 74]) for (const d of [-7, 7]) voix('sawtooth', hz(m), at, 0.005, 0.08, 3.2, 0.026, CINE.son.mus, d, 2800);
  }
  // Passage d'une fusée près de la caméra : souffle qui balaie de gauche à droite, ronflement qui descend.
  function passage(at, p0, p1, fort) {
    const a = AUDIO.ctx;
    let dest = CINE.son.fx;
    if (a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.setValueAtTime(p0, at); p.pan.linearRampToValueAtTime(p1, at + 1.3); p.connect(CINE.son.fx); dest = p; }
    bruitLong(at, 1.6, 0.34 * fort, 'bandpass', 1500, 260, 1.2, dest);
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(120, at); o.frequency.exponentialRampToValueAtTime(52, at + 1.5);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.09 * fort, at + 0.35); g.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
    const l = a.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 500;
    o.connect(l); l.connect(g); g.connect(dest); o.start(at); o.stop(at + 1.7);
  }
  function moteur(at, duree, fort) {
    const g = bruitLong(at, duree, 0.18 * fort, 'lowpass', 280, 200, 0.8, CINE.son.fx);
    voix('sawtooth', 46, at, 0.3, Math.max(0.1, duree - 0.7), 0.4, 0.06 * fort, CINE.son.fx, 0, 240);
    return g;
  }
  function freinage(at) {
    bruitLong(at, 1.3, 0.2, 'highpass', 5000, 900, 0.9, CINE.son.fx);
    voix('sawtooth', 70, at + 1.2, 0.3, 1.2, 0.5, 0.05, CINE.son.fx, 0, 300);
  }
  // Élimination au ralenti : les sons du jeu joués lentement, avec un long écho.
  function sonsRalenti() {
    const a = AUDIO.ctx;
    if (!a || !P.op.son || CINE.test) return;
    const t = a.currentTime;
    if (!ech('rayon', t, 0.8, { vitesse: 0.5, echo: 0.7 })) osc('sawtooth', 600, 120, t, 0.8, 0.2);
    ech('tete', t + 0.05, 0.9, { vitesse: 0.55, echo: 0.6 });
    ech('elim', t + 0.12, 0.85, { vitesse: 0.62, echo: 0.7 });
    ech('desintegration', t + 0.2, 0.8, { vitesse: 0.5, echo: 0.5 });
    ech('grondement', t + 0.05, 0.7, { vitesse: 0.6, passeBas: 500 });
  }
