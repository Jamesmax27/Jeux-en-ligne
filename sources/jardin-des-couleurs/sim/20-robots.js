  /* Jardin des Couleurs — simulation, partie 3 : les robots jardiniers.
     Un robot choisit une case à atteindre (terre nue, de préférence au milieu d'une grande étendue,
     un bonus, une case qui ferme une boucle), trouve son chemin case par case (parcours en largeur
     autour des fleurs des autres) et pousse sa manette vers le centre de la case suivante. Sa mémoire
     (e.rk, e.rn, e.rg…) est dans l'état : tous les appareils le font jouer pareil. */

  // Le tour des 8 voisines d'une case, dans l'ordre (nord, nord-est, est…).
  var TOUR = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

  // La case u relierait-elle deux morceaux du massif de l'équipe ? (alors elle ferme peut-être une boucle)
  function relie(e, t, u) {
    var W = e.W, ui = u % W, uj = (u - ui) / W, passages = 0, avant = null, premier = null;
    for (var q = 0; q < 8; q++) {
      var i = ui + TOUR[q][0], j = uj + TOUR[q][1];
      var m = i >= 0 && j >= 0 && i < W && j < e.H && sienne(e, t, e.g[j * W + i]);
      if (q === 0) premier = m;
      else if (m && !avant) passages++;
      avant = m;
    }
    if (premier && !avant) passages++;
    return passages >= 2;
  }

  function neutresAutour(e, u) {
    var W = e.W, ui = u % W, uj = (u - ui) / W, n = 0;
    for (var q = 0; q < 8; q++) {
      var i = ui + TOUR[q][0], j = uj + TOUR[q][1];
      if (i >= 0 && j >= 0 && i < W && j < e.H && e.g[j * W + i] === 0) n++;
    }
    return n;
  }

  // Choisit le but et la case suivante du robot c.
  function planifier(e, c, F, alea, k) {
    var W = e.W, N = W * e.H, t = e.eq[c];
    var depart = bas(e.y[c]) * W + bas(e.x[c]);
    var dist = [], pere = [], file = [depart], i;
    for (i = 0; i < N; i++) { dist.push(-1); pere.push(-1); }
    dist[depart] = 0;
    var bonusEn = [];
    for (i = 0; i < N; i++) bonusEn.push(0);
    for (i = 0; i < e.bo.length; i++) bonusEn[e.bo[i][2]] = e.bo[i][1];
    var pelle = e.pe[c] > k + 10 && F.pelle;
    var meilleur = -1, note = -1e9;
    for (var f = 0; f < file.length; f++) {
      var u = file[f], ui = u % W, uj = (u - ui) / W, d = dist[u];
      if (u !== depart) {
        var v = e.g[u], s = -1e9;
        if (v === 0) {
          s = 100 - d * 12;
          if (F.zone) s += neutresAutour(e, u) * (F.zone === 2 ? 6 : 4);
          if (F.boucle && relie(e, t, u)) s += F.boucle === 2 ? 70 : 35;
        } else if (pelle && v > 0 && e.eq[v - 1] !== t) {
          s = 80 - d * 10;
        }
        if (F.bonus && bonusEn[u]) s = Math.max(s, (F.bonus === 2 ? 170 : 120) - d * 10);
        if (s > -1e8 && F.hasard) s += alea(F.hasard + 1);
        if (s > note) { note = s; meilleur = u; }
      }
      // Voisines franchissables (4-voisinage).
      if (ui > 0) pousser(u - 1, ui - 1, uj); if (ui < W - 1) pousser(u + 1, ui + 1, uj);
      if (uj > 0) pousser(u - W, ui, uj - 1); if (uj < e.H - 1) pousser(u + W, ui, uj + 1);
    }
    function pousser(v, vi, vj) {
      if (dist[v] >= 0 || bloquee(e, c, vi, vj, k + 2)) return;
      dist[v] = dist[u] + 1; pere[v] = u; file.push(v);
    }
    // Plus rien à prendre : il va vers une case lointaine de son équipe (il garde ses fleurs en vue).
    if (meilleur < 0) {
      if (file.length > 1) meilleur = file[file.length - 1 - alea(Math.min(6, file.length - 1))];
      else { e.rn[c] = -1; e.rg[c] = -1; e.rk[c] = k + F.d; return; }
    }
    var pas1 = meilleur;
    while (pere[pas1] !== depart && pere[pas1] >= 0) pas1 = pere[pas1];
    e.rg[c] = meilleur; e.rn[c] = pas1; e.rk[c] = k + F.d;
  }

  function bot(e, c, niveau, alea) {
    var jx = 0, jy = 0;
    if (e.ph === 1 && e.ac[c]) {
      var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
      var W = e.W, ici = bas(e.y[c]) * W + bas(e.x[c]);
      var coince = e.x[c] === e.rx[c] && e.y[c] === e.ry[c] && (e.jx[c] || e.jy[c]);
      if (coince) e.rb[c]++; else e.rb[c] = 0;
      e.rx[c] = e.x[c]; e.ry[c] = e.y[c];
      var rn = e.rn[c];
      var refaire = k >= e.rk[c] || rn < 0 || rn === ici || e.rb[c] >= 3 || bloquee(e, c, rn % W, (rn - rn % W) / W, k + 2)
        || (e.rg[c] >= 0 && e.g[e.rg[c]] !== 0 && !(e.pe[c] > k));
      if (refaire) { if (e.rb[c] >= 3) e.rb[c] = 0; planifier(e, c, F, alea, k); rn = e.rn[c]; }
      if (rn >= 0) {
        var cible = rn, ci = cible % W, cj = (cible - ci) / W;
        var tx = ci * U + (U >> 1), ty = cj * U + (U >> 1);
        // Coincé contre un coin : il se recentre d'abord sur sa case.
        if (e.rb[c] >= 2) { tx = bas(e.x[c]) * U + (U >> 1); ty = bas(e.y[c]) * U + (U >> 1); }
        var dx = tx - e.x[c], dy = ty - e.y[c], m = TR.racineEntiere(dx * dx + dy * dy);
        if (m > 20) { jx = Math.trunc(dx * 100 / m); jy = Math.trunc(dy * 100 / m); }
      }
    }
    if (jx === e.jx[c] && jy === e.jy[c]) return [];
    return [[1, jx, jy]];
  }
