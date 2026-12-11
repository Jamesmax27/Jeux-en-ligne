
  // ==========================================================================
  // CARTES : trois ailes de l'Académie, en données.
  //   salles   : [identifiant, x, y, largeur, hauteur] (intérieur) ; la salle 1 est toujours la Grande Salle
  //   couloirs : [x, y, largeur, hauteur]
  //   portes   : [salle, x, y, largeur, hauteur] (cases percées dans un mur ; « portes ensorcelées » les ferme)
  //   murs     : [x, y, largeur, hauteur] (obstacles dans une salle)
  //   postes   : [genre, x, y] (genre 1 à 16 : mini-jeu d'une tâche ; 20 et plus : service)
  //   miroirs  : [x, y, [miroirs reliés]]
  //   taches   : [sorte (0 courte, 1 longue, 2 commune), poste, poste…]
  //   cameras  : salles montrées par les tableaux-espions
  //   table    : centre de la table de la Grande Salle (réunions, départ)
  // ==========================================================================
  var PLANS = [
    {
      id: 'tour', W: 34, H: 28,
      salles: [['hall', 12, 10, 10, 8], ['observatoire', 12, 1, 10, 5], ['cave', 12, 22, 10, 5], ['bibliotheque', 1, 9, 7, 10],
        ['voliere', 26, 9, 7, 10], ['potions', 1, 1, 10, 5], ['serre', 23, 22, 10, 5]],
      couloirs: [[9, 7, 16, 2], [9, 19, 16, 2], [9, 7, 2, 14], [23, 7, 2, 14]],
      portes: [[1, 16, 9, 2, 1], [1, 16, 18, 2, 1], [1, 11, 13, 1, 2], [1, 22, 13, 1, 2], [2, 16, 6, 2, 1], [3, 16, 21, 2, 1],
        [4, 8, 13, 1, 2], [5, 25, 13, 1, 2], [6, 9, 6, 2, 1], [7, 23, 21, 2, 1]],
      murs: [],
      postes: [[20, 17, 13], [23, 12, 10], [10, 21, 10], [24, 12, 17], [21, 21, 17],
        [13, 13, 1], [1, 20, 1], [14, 21, 4], [22, 12, 4],
        [6, 17, 25], [26, 12, 26], [16, 21, 26],
        [7, 1, 10], [15, 1, 17], [4, 4, 18], [12, 4, 9],
        [9, 32, 10], [25, 32, 17], [11, 29, 18], [2, 29, 9],
        [5, 2, 1], [3, 1, 5],
        [8, 31, 22], [27, 32, 26], [3, 24, 26]],
      miroirs: [[7, 10, [1]], [26, 10, [0]], [5, 1, [3]], [27, 26, [2]]],
      taches: [[0, 5], [0, 6], [0, 7], [0, 11], [0, 12], [0, 14], [0, 16], [0, 18], [0, 19], [0, 21], [0, 22], [0, 24],
        [1, 20, 9], [1, 13, 16], [1, 12, 7],
        [2, 2], [2, 15]],
      cameras: [4, 5],
      table: [17, 14],
    },
    {
      id: 'aile', W: 48, H: 28,
      salles: [['hall', 19, 10, 10, 10], ['dortoir', 2, 6, 7, 7], ['bibliotheque', 10, 6, 7, 7], ['potions', 2, 17, 7, 7],
        ['reserve', 10, 17, 7, 7], ['musique', 31, 6, 7, 7], ['voliere', 39, 6, 7, 7], ['serre', 31, 17, 7, 7],
        ['infirmerie', 39, 17, 7, 7], ['cave', 19, 21, 10, 6]],
      couloirs: [[2, 14, 16, 2], [30, 14, 16, 2], [12, 3, 24, 2], [23, 5, 2, 4]],
      portes: [[1, 18, 14, 1, 2], [1, 29, 14, 1, 2], [1, 23, 9, 2, 1], [2, 5, 13, 1, 1], [3, 13, 13, 1, 1], [3, 13, 5, 1, 1],
        [4, 5, 16, 1, 1], [5, 13, 16, 1, 1], [6, 34, 13, 1, 1], [6, 34, 5, 1, 1], [7, 42, 13, 1, 1], [8, 34, 16, 1, 1],
        [9, 42, 16, 1, 1], [10, 23, 20, 2, 1], [10, 17, 23, 2, 1], [10, 29, 23, 2, 1]],
      murs: [],
      postes: [[20, 23, 14], [23, 19, 10], [21, 28, 10], [24, 19, 19], [10, 28, 19],
        [3, 2, 6], [12, 8, 6], [16, 2, 12],
        [7, 10, 6], [4, 16, 9], [15, 10, 12],
        [5, 2, 23], [6, 5, 20], [26, 8, 23],
        [2, 10, 19], [11, 13, 23],
        [14, 31, 6], [2, 37, 9], [22, 36, 6],
        [9, 45, 6], [25, 45, 12], [13, 39, 6],
        [8, 37, 20], [3, 31, 17],
        [5, 45, 23], [27, 39, 23], [15, 45, 17],
        [6, 24, 25], [1, 19, 26], [14, 28, 26],
        [1, 26, 3]],
      miroirs: [[5, 6, [1]], [42, 23, [0]], [2, 17, [3]], [42, 6, [2]]],
      taches: [[0, 5], [0, 7], [0, 8], [0, 9], [0, 14], [0, 15], [0, 16], [0, 17], [0, 19], [0, 21], [0, 22], [0, 23],
        [0, 26], [0, 28], [0, 29], [0, 30],
        [1, 11, 27, 24], [1, 10, 19], [1, 22, 12],
        [2, 4], [2, 6]],
      cameras: [3, 8, 10],
      table: [24, 15],
    },
    {
      id: 'chateau', W: 64, H: 40,
      salles: [['hall', 25, 4, 14, 8], ['cour', 24, 16, 16, 12], ['bibliotheque', 8, 10, 12, 8], ['potions', 8, 19, 12, 8],
        ['reserve', 8, 28, 12, 8], ['musique', 44, 10, 12, 8], ['infirmerie', 44, 19, 12, 8], ['atelier', 44, 28, 12, 8],
        ['dortoir', 10, 2, 14, 7], ['observatoire', 40, 2, 14, 7], ['cave', 25, 32, 14, 7], ['serre', 1, 12, 6, 22],
        ['voliere', 57, 12, 6, 22]],
      couloirs: [[21, 13, 22, 2], [21, 29, 22, 2], [21, 13, 2, 18], [41, 13, 2, 18], [20, 33, 5, 2], [39, 33, 5, 2]],
      portes: [[1, 31, 12, 2, 1], [1, 24, 6, 1, 2], [1, 39, 6, 1, 2],
        [2, 31, 15, 2, 1], [2, 31, 28, 2, 1], [2, 23, 21, 1, 2], [2, 40, 21, 1, 2],
        [3, 20, 15, 1, 2], [9, 14, 9, 2, 1], [4, 20, 22, 1, 2], [5, 20, 29, 1, 2],
        [6, 43, 15, 1, 2], [10, 48, 9, 2, 1], [7, 43, 22, 1, 2], [8, 43, 29, 1, 2], [11, 31, 31, 2, 1],
        [12, 7, 13, 1, 2], [12, 7, 31, 1, 2], [13, 56, 13, 1, 2], [13, 56, 31, 1, 2]],
      murs: [[31, 21, 2, 2]],
      postes: [[20, 31, 7], [23, 25, 4], [21, 38, 4], [10, 25, 11], [24, 38, 11],
        [3, 24, 16], [13, 39, 27], [2, 24, 27],
        [7, 8, 10], [4, 8, 17], [15, 19, 10], [12, 12, 17],
        [5, 8, 19], [6, 13, 23], [16, 8, 26],
        [16, 8, 35], [3, 14, 35], [26, 8, 28],
        [14, 55, 10], [2, 44, 10], [12, 50, 17],
        [5, 55, 19], [15, 55, 26], [11, 50, 19],
        [2, 55, 28], [16, 55, 35], [27, 50, 35],
        [3, 10, 2], [11, 17, 2], [12, 10, 8],
        [1, 46, 2], [13, 53, 2], [14, 53, 8], [22, 40, 2],
        [6, 31, 36], [4, 25, 38], [1, 38, 38],
        [8, 1, 14], [8, 1, 30], [3, 6, 22],
        [9, 62, 14], [9, 62, 30], [25, 62, 22], [15, 57, 22]],
      miroirs: [[23, 2, [1]], [44, 26, [0, 2]], [19, 35, [1]], [40, 8, [4]], [19, 26, [3]]],
      taches: [[0, 5], [0, 7], [0, 8], [0, 9], [0, 11], [0, 14], [0, 15], [0, 16], [0, 18], [0, 19], [0, 20], [0, 23],
        [0, 24], [0, 25], [0, 27], [0, 28], [0, 30], [0, 32], [0, 35], [0, 36], [0, 39], [0, 41], [0, 31], [0, 37],
        [1, 12, 13, 21], [1, 10, 40], [1, 38, 34], [1, 22, 43, 40], [1, 8, 30, 6],
        [2, 3], [2, 29]],
      cameras: [3, 6, 11, 2],
      table: [32, 8],
    },
  ];
  var CARTES = PLANS.map(function (p) { return p.id; });

  // Carte bâtie (cache : ne dépend que de l'indice).
  var BATIES = [];
  function carte(i) {
    if (BATIES[i]) return BATIES[i];
    var P = PLANS[i], W = P.W, H = P.H, n = W * H, k, x, y;
    var C = { i: i, id: P.id, W: W, H: H, n: n, sol: new Uint8Array(n), sa: new Int8Array(n), pc: new Uint8Array(n),
      salles: [{ id: 'couloir', x: 0, y: 0, w: 0, h: 0, cell: -1, portes: [] }], postes: [], miroirs: [], taches: [], cameras: P.cameras.slice(),
      cloche: -1, plan: -1, tableaux: -1, registre: -1, candelabre: -1, perchoir: -1, levA: -1, levB: -1, champs: {}, nc: 0 };
    for (k = 0; k < n; k++) C.sa[k] = -1;
    function creuser(r, salle, porte) {
      for (y = r[1]; y < r[1] + r[3]; y++) for (x = r[0]; x < r[0] + r[2]; x++) {
        var c = y * W + x;
        C.sol[c] = 1;
        if (porte) { C.pc[c] = salle; C.sa[c] = salle; C.salles[salle].portes.push(c); } else if (C.sa[c] < 1) C.sa[c] = salle;
      }
    }
    for (k = 0; k < P.salles.length; k++) {
      var s = P.salles[k];
      C.salles.push({ id: s[0], x: s[1], y: s[2], w: s[3], h: s[4], cell: -1, portes: [] });
      creuser([s[1], s[2], s[3], s[4]], k + 1, false);
    }
    for (k = 0; k < P.couloirs.length; k++) creuser(P.couloirs[k], 0, false);
    for (k = 0; k < P.portes.length; k++) creuser(P.portes[k].slice(1), P.portes[k][0], true);
    for (k = 0; k < P.murs.length; k++) {
      var m = P.murs[k];
      for (y = m[1]; y < m[1] + m[3]; y++) for (x = m[0]; x < m[0] + m[2]; x++) { C.sol[y * W + x] = 0; C.sa[y * W + x] = -1; }
    }
    // Case centrale de chaque salle (un sol : le centre peut être un obstacle).
    for (k = 1; k < C.salles.length; k++) {
      var S = C.salles[k], cx = S.x + (S.w >> 1), cy = S.y + (S.h >> 1), trouve = -1;
      for (var r2 = 0; r2 < 4 && trouve < 0; r2++) for (y = cy - r2; y <= cy + r2 && trouve < 0; y++) for (x = cx - r2; x <= cx + r2; x++) {
        if (C.sol[y * W + x] && C.sa[y * W + x] === k) { trouve = y * W + x; break; }
      }
      S.cell = trouve;
    }
    for (k = 0; k < P.postes.length; k++) {
      var p = P.postes[k], cell = p[2] * W + p[1];
      C.postes.push({ g: p[0], x: p[1], y: p[2], cell: cell, s: C.sa[cell] < 0 ? 0 : C.sa[cell], px: p[1] * U + 128, py: p[2] * U + 128 });
      if (p[0] === G_CLOCHE) C.cloche = k; else if (p[0] === G_PLAN) C.plan = k; else if (p[0] === G_TABLEAUX) C.tableaux = k;
      else if (p[0] === G_REGISTRE) C.registre = k; else if (p[0] === G_CANDELABRE) C.candelabre = k; else if (p[0] === G_PERCHOIR) C.perchoir = k;
      else if (p[0] === G_LEVIER_A) C.levA = k; else if (p[0] === G_LEVIER_B) C.levB = k;
    }
    for (k = 0; k < P.miroirs.length; k++) {
      var mi = P.miroirs[k], mc = mi[1] * W + mi[0];
      C.miroirs.push({ x: mi[0], y: mi[1], cell: mc, s: C.sa[mc] < 0 ? 0 : C.sa[mc], px: mi[0] * U + 128, py: mi[1] * U + 128, liens: mi[2].slice() });
    }
    for (k = 0; k < P.taches.length; k++) C.taches.push({ k: P.taches[k][0], e: P.taches[k].slice(1) });
    C.table = { x: P.table[0] * U + 128, y: P.table[1] * U + 128, cell: P.table[1] * W + P.table[0] };
    BATIES[i] = C;
    return C;
  }

  function caseDe(C, x, y) { return (y >> 8) * C.W + (x >> 8); }
  function salleEn(C, x, y) { var s = C.sa[caseDe(C, x, y)]; return s < 0 ? 0 : s; }
  // Une case arrête-t-elle les pas et le regard ? (mur, ou porte ensorcelée de l'état E)
  function bloque(C, E, c) {
    if (!C.sol[c]) return true;
    var p = C.pc[c];
    return p > 0 && !!E && E.pf[p] > 0;
  }
  // Rien entre deux points ? (échantillons tous les quarts de case)
  function ligneLibre(C, E, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = (Math.max(abs(dx), abs(dy)) >> 6) + 1;
    for (var i = 1; i < n; i++) {
      var x = x0 + ((dx * i / n) | 0), y = y0 + ((dy * i / n) | 0);
      if (bloque(C, E, (y >> 8) * C.W + (x >> 8))) return false;
    }
    return true;
  }
  // Un personnage tient-il en (x, y) ? ici : case où il se trouve (une porte qui se referme sur lui ne le coince pas).
  function tient(C, E, x, y, ici) {
    for (var k = 0; k < 4; k++) {
      var c = (((y + (k < 2 ? -RAYON : RAYON)) >> 8) * C.W) + ((x + (k & 1 ? RAYON : -RAYON)) >> 8);
      if (!C.sol[c]) return false;
      if (E && c !== ici && C.pc[c] > 0 && E.pf[C.pc[c]] > 0) return false;
    }
    return true;
  }
  // Passage assez large pour un personnage entre deux points ? (robots : raccourcis en ligne droite)
  function passageLibre(C, E, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = (Math.max(abs(dx), abs(dy)) >> 6) + 1;
    for (var i = 1; i <= n; i++) {
      if (!tient(C, E, x0 + ((dx * i / n) | 0), y0 + ((dy * i / n) | 0), -1)) return false;
    }
    return true;
  }

  // Champ de distances (en cases, 4 voisins) vers une case ; −1 : inatteignable. Cache par carte et par case.
  function champ(C, cible) {
    var f = C.champs[cible];
    if (f) return f;
    if (C.nc > 400) { C.champs = {}; C.nc = 0; }
    f = new Int16Array(C.n);
    var k, W = C.W;
    for (k = 0; k < C.n; k++) f[k] = -1;
    if (cible >= 0 && cible < C.n && C.sol[cible]) {
      var file = [cible], t = 0;
      f[cible] = 0;
      while (t < file.length) {
        var c = file[t++], d = f[c] + 1;
        if (C.sol[c - 1] && f[c - 1] < 0) { f[c - 1] = d; file.push(c - 1); }
        if (C.sol[c + 1] && f[c + 1] < 0) { f[c + 1] = d; file.push(c + 1); }
        if (C.sol[c - W] && f[c - W] < 0) { f[c - W] = d; file.push(c - W); }
        if (C.sol[c + W] && f[c + W] < 0) { f[c + W] = d; file.push(c + W); }
      }
    }
    C.champs[cible] = f;
    C.nc++;
    return f;
  }
  // Direction à prendre depuis (x, y) pour aller à la case cible ; 0 : arrivé (ou inatteignable).
  function versCase(C, E, x, y, cible) {
    var W = C.W, moi = (y >> 8) * W + (x >> 8), tx, ty;
    if (moi === cible) {
      tx = (cible % W) * U + 128; ty = ((cible / W) | 0) * U + 128;
      return dist2(x, y, tx, ty) < 2500 ? 0 : dirVers(tx - x, ty - y);
    }
    var f = champ(C, cible);
    if (f[moi] < 0) return 0;
    var cur = moi, visee = -1;
    for (var pas = 0; pas < 5 && cur !== cible; pas++) {
      var d = f[cur], suiv = -1;
      if (f[cur - W] >= 0 && f[cur - W] < d) { suiv = cur - W; d = f[suiv]; }
      if (f[cur + 1] >= 0 && f[cur + 1] < d) { suiv = cur + 1; d = f[suiv]; }
      if (f[cur + W] >= 0 && f[cur + W] < d) { suiv = cur + W; d = f[suiv]; }
      if (f[cur - 1] >= 0 && f[cur - 1] < d) { suiv = cur - 1; d = f[suiv]; }
      if (suiv < 0) break;
      if (pas > 0 && !passageLibre(C, null, x, y, (suiv % W) * U + 128, ((suiv / W) | 0) * U + 128)) break;
      cur = suiv; visee = suiv;
    }
    if (visee < 0) return 0;
    return dirVers((visee % W) * U + 128 - x, ((visee / W) | 0) * U + 128 - y);
  }
  // Place autour de la table de la Grande Salle (réunion, départ) : i sur n.
  function placeTable(C, i, n, loin) {
    var a = ((i * 64) / n) | 0, r = loin ? 760 : 600;
    return [C.table.x + ((TR.cosinus(a) * r) >> 10), C.table.y + ((TR.sinus(a) * r) >> 10)];
  }
