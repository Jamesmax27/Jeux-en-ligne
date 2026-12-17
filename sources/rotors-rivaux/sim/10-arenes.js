
  // ==========================================================================
  // ARÈNES
  // Six arènes, deux par environnement, symétriques gauche-droite (équité des places). On décrit la moitié
  // gauche : bords de roche (épaisseur et amplitude du bruit), îlots [cx, cy, rx, ry haut, ry bas] (un îlot
  // centré a cx = W / 2), 4 points de départ (8 avec leurs symétriques), emplacements des caisses, dangers.
  // La roche est une fonction pure de la position (rocheBrute) : la grille en est tirée une fois, dans un
  // cache hors de l'état ; l'interface l'utilise aussi, plus finement, pour dessiner.
  // ==========================================================================
  var ARENES = [
    { id: 'crevasse', env: ENV_GLACE, W: 2304, H: 1392, s: 11, bord: [92, 100, 70], amp: [46, 44, 40],
      ilots: [[1152, 150, 250, 120, 170], [1152, 1010, 210, 140, 170], [600, 520, 190, 110, 130], [430, 1050, 150, 100, 120], [860, 780, 110, 70, 80], [1000, 430, 70, 40, 60], [640, 1230, 90, 40, 50]],
      departs: [[230, 330], [220, 820], [700, 250], [720, 1180]], caisses: [[380, 700], [880, 520], [1152, 640]],
      stal: [330, 990, 1080] },
    { id: 'givre', env: ENV_GLACE, W: 2400, H: 1488, s: 23, bord: [96, 104, 72], amp: [44, 40, 36],
      ilots: [[1200, 744, 140, 270, 270], [560, 380, 200, 80, 100], [560, 1130, 200, 100, 80], [880, 1350, 130, 150, 90], [880, 130, 130, 90, 160], [300, 744, 70, 110, 110], [1000, 990, 60, 40, 50]],
      departs: [[190, 420], [190, 1080], [760, 620], [760, 900]], caisses: [[480, 744], [930, 744], [1200, 300]],
      stal: [420, 700, 1090] },
    { id: 'archipel', env: ENV_ORAGE, W: 2496, H: 1440, s: 37, bord: [60, 120, 50], amp: [26, 56, 26],
      ilots: [[1248, 620, 250, 60, 190], [560, 430, 210, 50, 150], [520, 1020, 190, 50, 140], [960, 300, 120, 40, 90], [920, 1210, 140, 40, 100], [300, 520, 50, 30, 50], [1248, 1060, 110, 40, 90]],
      departs: [[200, 300], [220, 860], [800, 760], [720, 170]], caisses: [[380, 700], [1248, 300], [1020, 900]] },
    { id: 'vents', env: ENV_ORAGE, W: 2208, H: 1536, s: 41, bord: [60, 120, 50], amp: [26, 56, 26],
      ilots: [[1104, 900, 120, 420, 300], [600, 620, 180, 50, 130], [450, 1160, 200, 50, 150], [800, 300, 140, 40, 100], [870, 1010, 90, 40, 80], [330, 600, 60, 30, 50], [600, 1400, 80, 40, 40]],
      departs: [[200, 400], [220, 1000], [660, 860], [480, 200]], caisses: [[1104, 260], [330, 800], [740, 1320]] },
    { id: 'cratere', env: ENV_VOLCAN, W: 2400, H: 1440, s: 53, bord: [84, 140, 70], amp: [40, 50, 36],
      ilots: [[1200, 420, 260, 110, 130], [600, 700, 180, 120, 120], [960, 990, 130, 80, 90], [380, 290, 120, 80, 90], [560, 1150, 70, 40, 50], [1200, 1150, 100, 40, 50]],
      departs: [[200, 600], [230, 1120], [700, 250], [720, 1150]], caisses: [[400, 900], [1200, 800], [880, 600]],
      events: [520, 1000], courants: [[1120, 1280], [260, 360]] },
    { id: 'forge', env: ENV_VOLCAN, W: 2304, H: 1488, s: 67, bord: [84, 140, 70], amp: [40, 50, 36],
      ilots: [[1152, 1110, 290, 120, 200], [1152, 230, 140, 150, 120], [560, 520, 160, 70, 110], [500, 1080, 130, 90, 90], [850, 780, 100, 70, 70], [380, 1250, 60, 40, 40], [1000, 380, 60, 40, 50]],
      departs: [[200, 300], [200, 900], [760, 400], [760, 1200]], caisses: [[400, 780], [1152, 640], [880, 1040]],
      events: [640], courants: [[1080, 1224], [260, 380]] },
  ];
  var NB_ARENES = ARENES.length;
  var CARTES = [];                     // identifiants des arènes (cartes qu'un joueur peut choisir en ligne)
  for (var ia0 = 0; ia0 < NB_ARENES; ia0++) CARTES.push(ARENES[ia0].id);

  // Roche au point (px, py) d'après la description de l'arène D (1 : roche, 0 : air). Fonction pure.
  function rocheBrute(D, px, py) {
    var W = D.W, H = D.H;
    if (px < 0 || py < 0 || px >= W || py >= H) return 1;
    var mx = px < W - px ? px : W - px, s = D.s;
    if (py < D.bord[0] + Math.floor((bruit(mx, 0, s + 1, 72) - 128) * D.amp[0] / 128)) return 1;
    if (H - py < D.bord[1] + Math.floor((bruit(mx, 0, s + 2, 88) - 128) * D.amp[1] / 128)) return 1;
    if (mx < D.bord[2] + Math.floor((bruit(0, py, s + 3, 80) - 128) * D.amp[2] / 128)) return 1;
    var n = bruit(mx, py, s + 4, 44), l = D.ilots;
    for (var k = 0; k < l.length; k++) {
      var il = l[k], dx = mx - il[0], dy = py - il[1], rx = il[2], ry = dy < 0 ? il[3] : il[4];
      if ((dx * dx * ry * ry + dy * dy * rx * rx) * 256 < rx * rx * ry * ry * (190 + (n >> 1))) return 1;
    }
    return 0;
  }

  var CACHE = [];
  function arene(i) {
    i = borne(i | 0, 0, NB_ARENES - 1);
    if (!CACHE[i]) CACHE[i] = batir(i);
    return CACHE[i];
  }

  function batir(ia) {
    var D = ARENES[ia], W = D.W, H = D.H, gw = W / CASE, gh = H / CASE, i, j, k;
    var g = new Uint8Array(gw * gh);
    for (j = 0; j < gh; j++) for (i = 0; i < gw; i++) g[j * gw + i] = rocheBrute(D, i * CASE + 8, j * CASE + 8);
    var A = { i: ia, id: D.id, env: D.env, W: W, H: H, gw: gw, gh: gh, g: g, D: D };
    // Navigation des robots : une case est libre si ses 3 × 3 cases de roche sont de l'air.
    var nw = W / NAV, nh = H / NAV, nav = new Uint8Array(nw * nh);
    for (j = 0; j < nh; j++) for (i = 0; i < nw; i++) {
      var libre = 1;
      for (var b = 0; b < 3 && libre; b++) for (var a = 0; a < 3; a++) if (g[(j * 3 + b) * gw + i * 3 + a]) { libre = 0; break; }
      nav[j * nw + i] = libre;
    }
    A.nw = nw; A.nh = nh; A.nav = nav;
    // Points de départ : D0, symétrique de D0, D1, symétrique de D1… (le camp 0 à gauche, le camp 1 en face).
    A.departs = [];
    for (k = 0; k < D.departs.length; k++) { A.departs.push([D.departs[k][0], D.departs[k][1]]); A.departs.push([W - D.departs[k][0], D.departs[k][1]]); }
    A.caisses = [];
    for (k = 0; k < D.caisses.length; k++) {
      A.caisses.push([D.caisses[k][0], D.caisses[k][1]]);
      if (D.caisses[k][0] * 2 !== W) A.caisses.push([W - D.caisses[k][0], D.caisses[k][1]]);
    }
    // Stalactites : sous la première roche rencontrée en descendant depuis le plafond, s'il y a de la place dessous.
    A.stal = [];
    var xs = [];
    (D.stal || []).forEach(function (x) { xs.push(x); if (x * 2 !== W) xs.push(W - x); });
    xs.forEach(function (x) {
      var ci = Math.floor(x / CASE), cj = 0;
      while (cj < gh && g[cj * gw + ci]) cj++;
      var vide = 0;
      while (cj + vide < gh && !g[(cj + vide) * gw + ci]) vide++;
      if (vide >= 12) A.stal.push([x, cj * CASE]);
    });
    // Évents des geysers : sur le sol, sous la colonne d'air la plus basse.
    A.events = [];
    xs = [];
    (D.events || []).forEach(function (x) { xs.push(x); if (x * 2 !== W) xs.push(W - x); });
    xs.forEach(function (x) {
      var ci = Math.floor(x / CASE), cj = gh - 1;
      while (cj > 0 && g[cj * gw + ci]) cj--;
      A.events.push([x, (cj + 1) * CASE]);
    });
    A.courants = [];
    (D.courants || []).forEach(function (z) {
      A.courants.push([z[0], z[1]]);
      if (z[0] + z[1] !== W) A.courants.push([W - z[1], W - z[0]]);
    });
    A.champs = new Map();               // champs de distance des robots (cache)
    // Points libres (centres de cases de navigation entourées d'air, joignables depuis les départs) :
    // ballons, anneaux, fuite des robots.
    var joint = champ(A, caseNav(A, A.departs[0][0], A.departs[0][1]));
    A.libres = [];
    for (j = 1; j < nh - 1; j++) for (i = 1; i < nw - 1; i++) {
      var ok = joint[j * nw + i] >= 0 ? 1 : 0;
      for (var dj = -1; dj <= 1 && ok; dj++) for (var di = -1; di <= 1; di++) if (!nav[(j + dj) * nw + i + di]) { ok = 0; break; }
      if (ok) A.libres.push(j * nw + i);
    }
    return A;
  }

  // Roche à la position (x, y) en px (grille) ; dehors : roche.
  function roche(A, px, py) {
    if (px < 0 || py < 0 || px >= A.W || py >= A.H) return 1;
    return A.g[((py / CASE) | 0) * A.gw + ((px / CASE) | 0)];
  }
  // Même chose en sous-pixels.
  function rocheF(A, x, y) { return roche(A, Math.floor(x / F), Math.floor(y / F)); }
  // Ligne libre de roche entre deux points (px), par pas de 8 px.
  function ligneLibre(A, x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1, n = Math.floor(Math.max(abs(dx), abs(dy)) / 8) + 1;
    for (var s = 1; s < n; s++) if (roche(A, x1 + Math.trunc(dx * s / n), y1 + Math.trunc(dy * s / n))) return false;
    return true;
  }
  function caseNav(A, px, py) {
    var i = borne((px / NAV) | 0, 0, A.nw - 1), j = borne((py / NAV) | 0, 0, A.nh - 1);
    return j * A.nw + i;
  }
  // Champ de distance (en cases de navigation, 8 voisins) vers la case c ; gardé en cache (il ne dépend que de c).
  function champ(A, c) {
    var m = A.champs.get(c);
    if (m) return m;
    var n = A.nw * A.nh, d = new Int16Array(n), file = new Int32Array(n), t = 0, q = 0, i;
    for (i = 0; i < n; i++) d[i] = -1;
    d[c] = 0; file[q++] = c;
    while (t < q) {
      var u = file[t++], ux = u % A.nw, uy = (u / A.nw) | 0;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var vx = ux + dx, vy = uy + dy;
        if (vx < 0 || vy < 0 || vx >= A.nw || vy >= A.nh) continue;
        var v = vy * A.nw + vx;
        if (d[v] >= 0 || !A.nav[v]) continue;
        if (dx && dy && (!A.nav[uy * A.nw + vx] || !A.nav[vy * A.nw + ux])) continue;
        d[v] = d[u] + 1; file[q++] = v;
      }
    }
    if (A.champs.size > 300) A.champs.clear();
    A.champs.set(c, d);
    return d;
  }
  // Centre (px) d'une case de navigation.
  function centreNav(A, c) { return [(c % A.nw) * NAV + NAV / 2, ((c / A.nw) | 0) * NAV + NAV / 2]; }
