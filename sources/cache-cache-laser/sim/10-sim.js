  /* Cache-Cache Laser — simulation, partie 2 : la partie.
     Repère : centre de l'arène en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre. Pendant
     pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas).
     « En jeu » (e.vi) : pas encore touché dans la manche ; touché, un joueur reste un camp présent (e.ac),
     spectateur jusqu'à la manche suivante.
     Une seule fonction de vue (voit) sert à tout : ce que savent les robots, la visée, le tir, et ce que
     l'écran montre (e.lv : qui voit qui ; e.vu : adversaires vus par chaque équipe). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function abs(v) { return v < 0 ? -v : v; }
  function signe(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  // Le cran (une des huit directions) le plus proche du vecteur (dx, dy), en entiers : [sx, sy] ([0, 0] si nul).
  function cranVers(dx, dy) {
    var ax = abs(dx), ay = abs(dy);
    return [ax * 1000 > ay * 414 ? signe(dx) : 0, ay * 1000 > ax * 414 ? signe(dy) : 0];
  }

  function evenement(e, type, a, b, c) {
    e.ne++;
    e.ev.push([e.ne, tick(e), type, a | 0, b | 0, c | 0]);
  }

  // Force d'un robot (1 à 5), 0 pour un vrai joueur.
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] | 0 : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 3;
  }

  // --- Le labyrinthe -------------------------------------------------------------------------------
  // Grille de cases de 50 cm (côté NF = 4 N + 1 pour une arène de N pièces), bâtie une fois par plan et par
  // taille, hors de l'état (elle se déduit de e.ca et e.N). mur : cloison ; sur : case où le centre d'un
  // joueur passe sans toucher de cloison (ses huit voisines sont libres) ; pieces : centres des pièces
  // atteignables depuis les départs (buts des robots qui explorent).
  var GRILLES = {};
  function sym(u, v, q) { var a = u, b = v, t; if (q & 4) { t = a; a = b; b = t; } if (q & 1) a = -a; if (q & 2) b = -b; return [a, b]; }
  function grilleDe(ca, N) {
    var cle = ca + ':' + N;
    if (GRILLES[cle]) return GRILLES[cle];
    var NF = 4 * N + 1, mur = new Uint8Array(NF * NF), i, q;
    function poser(fx, fy) { if (fx >= 0 && fy >= 0 && fx < NF && fy < NF) mur[fy * NF + fx] = 1; }
    function bloc(u1, v1, u2, v2) {
      var a = Math.max(-N, Math.min(u1, u2)), b = Math.min(N, Math.max(u1, u2));
      var c = Math.max(-N, Math.min(v1, v2)), d = Math.min(N, Math.max(v1, v2));
      if (a > b || c > d) return;
      for (var fy = 2 * (c + N); fy <= 2 * (d + N); fy++) for (var fx = 2 * (a + N); fx <= 2 * (b + N); fx++) poser(fx, fy);
    }
    for (i = 0; i < NF; i++) { poser(i, 0); poser(i, NF - 1); poser(0, i); poser(NF - 1, i); }
    var plan = PLANS[ca].m;
    for (i = 0; i < plan.length; i++) {
      var f = plan[i];
      for (q = 0; q < 8; q++) {
        var p = sym(f[1], f[2], q), r = f[0] === 'p' ? p : sym(f[3], f[4], q);
        bloc(p[0], p[1], r[0], r[1]);
      }
    }
    var sur = new Uint8Array(NF * NF), x, y, dx, dy;
    for (y = 1; y < NF - 1; y++) for (x = 1; x < NF - 1; x++) {
      var ok = 1;
      for (dy = -1; dy <= 1 && ok; dy++) for (dx = -1; dx <= 1; dx++) if (mur[(y + dy) * NF + x + dx]) { ok = 0; break; }
      sur[y * NF + x] = ok;
    }
    var G = { N: N, NF: NF, OFF: 1000 * N + CASE / 2, mur: mur, sur: sur, pieces: [], dist: new Int32Array(NF * NF), file: new Int32Array(NF * NF) };
    // Pièces atteignables depuis la place 0 (toutes les places sont équivalentes).
    var d0 = placeAnneau(ca, N, 0), s = caseDe(G, d0[0], d0[1]);
    distances(G, s[0], s[1]);
    for (var pv = -N + 1; pv < N; pv += 2) for (var pu = -N + 1; pu < N; pu += 2) {
      var cx = 2 * (pu + N), cy = 2 * (pv + N);
      if (sur[cy * NF + cx] && G.dist[cy * NF + cx] >= 0) G.pieces.push(pu * 1000, pv * 1000);
    }
    GRILLES[cle] = G;
    return G;
  }
  function grille(e) { return grilleDe(e.ca, e.N); }
  function caseDe(G, x, y) { return [Math.floor((x + G.OFF) / CASE), Math.floor((y + G.OFF) / CASE)]; }
  function centreCase(G, fx, fy) { return [(fx - 2 * G.N) * CASE, (fy - 2 * G.N) * CASE]; }
  function murEn(G, fx, fy) { return fx < 0 || fy < 0 || fx >= G.NF || fy >= G.NF || G.mur[fy * G.NF + fx] === 1; }

  // Distances (en pas de case) depuis (fx, fy), par les cases sûres, en huit directions sans couper les
  // coins. Tableau de travail partagé (G.dist) : il n'est valable que jusqu'à l'appel suivant.
  var VX = [1, -1, 0, 0, 1, -1, 1, -1], VY = [0, 0, 1, -1, 1, 1, -1, -1];
  function distances(G, fx, fy) {
    var NF = G.NF, D = G.dist, Fi = G.file, sur = G.sur, i;
    for (i = 0; i < D.length; i++) D[i] = -1;
    var s = fy * NF + fx;
    if (fx < 0 || fy < 0 || fx >= NF || fy >= NF || !sur[s]) return D;
    var deb = 0, fin = 0;
    D[s] = 0; Fi[fin++] = s;
    while (deb < fin) {
      var c = Fi[deb++], x = c % NF, y = (c - x) / NF, dc = D[c] + 1;
      for (var k = 0; k < 8; k++) {
        var ox = VX[k], oy = VY[k], n = (y + oy) * NF + x + ox;
        if (!sur[n] || D[n] >= 0) continue;
        if (ox && oy && (!sur[y * NF + x + ox] || !sur[(y + oy) * NF + x])) continue;
        D[n] = dc; Fi[fin++] = n;
      }
    }
    return D;
  }

  // --- La vue --------------------------------------------------------------------------------------
  // Parcours de (x0, y0) vers (x1, y1) : faux s'il traverse une case de cloison (et le point d'arrêt dans
  // impact, s'il est donné). Parcours exact de la grille, en entiers ; au passage exact par un coin, les deux
  // cases voisines doivent être libres.
  function parcours(G, x0, y0, x1, y1, impact) {
    var NF = G.NF, mur = G.mur, X0 = x0 + G.OFF, Y0 = y0 + G.OFF, X1 = x1 + G.OFF, Y1 = y1 + G.OFF;
    var cx = Math.floor(X0 / CASE), cy = Math.floor(Y0 / CASE), ex = Math.floor(X1 / CASE), ey = Math.floor(Y1 / CASE);
    if (cx < 0 || cy < 0 || cx >= NF || cy >= NF || mur[cy * NF + cx]) { if (impact) { impact[0] = x0; impact[1] = y0; } return false; }
    var dx = X1 - X0, dy = Y1 - Y0, sx = signe(dx), sy = signe(dy), adx = abs(dx), ady = abs(dy);
    var nbx = sx > 0 ? (cx + 1) * CASE - X0 : X0 - cx * CASE, nby = sy > 0 ? (cy + 1) * CASE - Y0 : Y0 - cy * CASE;
    var garde = 4 * NF, tn = 0, td = 1;
    while ((cx !== ex || cy !== ey) && garde-- > 0) {
      var a = nbx * ady, b = nby * adx;
      if (sx === 0 || (sy !== 0 && b < a)) { tn = nby; td = ady; cy += sy; nby += CASE; }
      else if (sy === 0 || a < b) { tn = nbx; td = adx; cx += sx; nbx += CASE; }
      else {
        tn = nbx; td = adx;
        if (murEn(G, cx + sx, cy) || murEn(G, cx, cy + sy)) { if (impact) { impact[0] = x0 + Math.trunc(dx * tn / td); impact[1] = y0 + Math.trunc(dy * tn / td); } return false; }
        cx += sx; cy += sy; nbx += CASE; nby += CASE;
      }
      if (murEn(G, cx, cy)) { if (impact) { impact[0] = x0 + Math.trunc(dx * tn / td); impact[1] = y0 + Math.trunc(dy * tn / td); } return false; }
    }
    if (impact) { impact[0] = x1; impact[1] = y1; }
    return true;
  }
  // Ligne de vue entre deux points : toujours parcourue dans le même sens (du point le plus à gauche, puis le
  // plus haut), pour que A voie B si et seulement si B voit A.
  function voit(G, x0, y0, x1, y1) {
    if (x0 > x1 || x0 === x1 && y0 > y1) return parcours(G, x1, y1, x0, y0, null);
    return parcours(G, x0, y0, x1, y1, null);
  }
  // Qui voit qui (e.lv, par joueur en jeu) puis ce que voit chaque équipe (e.vu : adversaires en jeu vus
  // par au moins un de ses joueurs en jeu ; les coéquipiers se voient toujours).
  function majVue(e) {
    var G = grille(e), a, b, t;
    for (a = 0; a < CAMPS; a++) e.lv[a] = 0;
    for (a = 0; a < e.nc; a++) {
      if (!e.vi[a]) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!e.vi[b]) continue;
        if (voit(G, e.px[a], e.py[a], e.px[b], e.py[b])) { e.lv[a] |= 1 << b; e.lv[b] |= 1 << a; }
      }
    }
    for (t = 0; t < CAMPS; t++) e.vu[t] = 0;
    for (a = 0; a < e.nc; a++) {
      if (!e.vi[a]) continue;
      var m = e.lv[a];
      for (b = 0; b < e.nc; b++) if (((m >> b) & 1) && e.eq[b] !== e.eq[a]) e.vu[e.eq[a]] |= 1 << b;
    }
  }

  // --- Places de départ ------------------------------------------------------------------------------
  // Les huit places, images de la place 0 par les symétries du carré, en tournant autour de l'arène.
  var ANNEAU = [[1, 1, 0], [1, 1, 1], [-1, 1, 1], [-1, 1, 0], [-1, -1, 0], [-1, -1, 1], [1, -1, 1], [1, -1, 0]];
  function placeAnneau(ca, N, i) {
    var d = PLANS[ca].d[(N - 7) >> 1], r = ANNEAU[i & 7], a = r[2] ? d[1] : d[0], b = r[2] ? d[0] : d[1];
    return [r[0] * a * 1000, r[1] * b * 1000];
  }
  function anneauDe(e, s) { var l = PLACES[e.n] || PLACES[8]; return l[s] === undefined ? s & 7 : l[s]; }
  function caseDepart(e, s) { return placeAnneau(e.ca, e.N, anneauDe(e, s)); }

  // --- Déplacements --------------------------------------------------------------------------------
  // Pousse le cercle (x, y) de rayon PR hors des cloisons voisines. Résultat dans SORTIE.
  var SORTIE = [0, 0];
  function sortir(G, x, y) {
    for (var passe = 0; passe < 2; passe++) {
      var c = caseDe(G, x, y);
      for (var fy = c[1] - 1; fy <= c[1] + 1; fy++) for (var fx = c[0] - 1; fx <= c[0] + 1; fx++) {
        if (!murEn(G, fx, fy)) continue;
        var cc = centreCase(G, fx, fy), h = CASE / 2;
        var qx = x < cc[0] - h ? cc[0] - h : x > cc[0] + h ? cc[0] + h : x;
        var qy = y < cc[1] - h ? cc[1] - h : y > cc[1] + h ? cc[1] + h : y;
        var ddx = x - qx, ddy = y - qy, d2 = ddx * ddx + ddy * ddy;
        if (d2 >= PR * PR) continue;
        if (d2 === 0) {
          // Centre dans la cloison : on sort par le côté le plus proche.
          var gx = x - (cc[0] - h), dxx = cc[0] + h - x, gy = y - (cc[1] - h), dyy = cc[1] + h - y, m = Math.min(gx, dxx, gy, dyy);
          if (m === gx) x = cc[0] - h - PR; else if (m === dxx) x = cc[0] + h + PR; else if (m === gy) y = cc[1] - h - PR; else y = cc[1] + h + PR;
          continue;
        }
        var d = TR.racineEntiere(d2) || 1, p = PR - d;
        x += Math.trunc(ddx * p / d) + signe(ddx); y += Math.trunc(ddy * p / d) + signe(ddy);
      }
    }
    SORTIE[0] = x; SORTIE[1] = y;
    return SORTIE;
  }
  function bouger(e, G, c) {
    var jx = e.jx[c], jy = e.jy[c], v = jx && jy ? Math.trunc(VMAX * DIAG / 1024) : VMAX;
    var tx = jx * v, ty = jy * v;
    e.vx[c] += Math.trunc((tx - e.vx[c]) * INERTIE / 16); e.vy[c] += Math.trunc((ty - e.vy[c]) * INERTIE / 16);
    if (abs(tx - e.vx[c]) < 4) e.vx[c] = tx;
    if (abs(ty - e.vy[c]) < 4) e.vy[c] = ty;
    var x0 = e.px[c], y0 = e.py[c], s;
    s = sortir(G, x0 + e.vx[c], y0);
    var x1 = s[0], y1 = s[1];
    s = sortir(G, x1, y1 + e.vy[c]);
    e.px[c] = s[0]; e.py[c] = s[1];
    e.vx[c] = e.px[c] - x0; e.vy[c] = e.py[c] - y0;
  }
  // Deux joueurs en jeu ne se traversent pas : chacun recule de la moitié du chevauchement.
  function ecarter(e, G) {
    for (var a = 0; a < e.nc; a++) {
      if (!e.vi[a]) continue;
      for (var b = a + 1; b < e.nc; b++) {
        if (!e.vi[b]) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= 4 * PR * PR) continue;
        var d = TR.racineEntiere(d2), p = 2 * PR - d, ux, uy;
        if (d === 0) { ux = a & 1 ? 1024 : -1024; uy = 0; d = 1; } else { ux = Math.trunc(dx * 1024 / d); uy = Math.trunc(dy * 1024 / d); }
        var mx = Math.trunc(ux * p / 2048) + signe(ux), my = Math.trunc(uy * p / 2048) + signe(uy), s;
        s = sortir(G, e.px[a] - mx, e.py[a] - my); e.px[a] = s[0]; e.py[a] = s[1];
        s = sortir(G, e.px[b] + mx, e.py[b] + my); e.px[b] = s[0]; e.py[b] = s[1];
      }
    }
  }

  // --- Le tir --------------------------------------------------------------------------------------
  // Regard : la direction de la dernière marche (huit directions). Vecteur unité × 1 024.
  function regard(e, c) { var gx = e.gx[c], gy = e.gy[c], m = gx && gy ? DIAG : 1024; return [gx * m, gy * m]; }
  // L'adversaire que le tir de c toucherait (−1 : aucun). Seul un adversaire que c voit peut être touché.
  // D'abord celui dont le corps est sur l'axe du rayon, le plus proche ; sinon, la visée assistée accroche
  // celui qui est le plus près de l'axe.
  function cibleDe(e, c) {
    var u = regard(e, c), ux = u[0], uy = u[1], axe = -1, da = 0, aide = -1, ac = 0, ad = 0;
    for (var o = 0; o < e.nc; o++) {
      if (o === c || !e.vi[o] || e.eq[o] === e.eq[c] || !((e.lv[c] >> o) & 1)) continue;
      var dx = e.px[o] - e.px[c], dy = e.py[o] - e.py[c], dot = dx * ux + dy * uy;
      if (dot <= 0) continue;
      var cr = abs(dx * uy - dy * ux);
      if (cr <= LARGEUR * 1024) { if (axe < 0 || dot < da) { axe = o; da = dot; } continue; }
      if (cr * 1000 > dot * VISEE || cr > AIDE_MAX * 1024) continue;
      if (aide < 0 || cr * ad < ac * dot || (cr * ad === ac * dot && dot < ad)) { aide = o; ac = cr; ad = dot; }
    }
    return axe >= 0 ? axe : aide;
  }
  var IMPACT = [0, 0];
  // Tous les tirs du tick partent ensemble : chacun vise d'après les places de ce tick, puis les joueurs
  // touchés sortent (deux joueurs qui tirent au même tick l'un sur l'autre sortent tous les deux).
  function tirer(e, G, k) {
    var touches = [], c;
    for (c = 0; c < e.nc; c++) {
      if (!e.tw[c]) continue;
      e.tw[c] = 0;
      if (!e.vi[c]) continue;
      e.rc[c] = k + RECHARGE; e.ns[c]++;
      var o = cibleDe(e, c), bx, by;
      if (o >= 0) { bx = e.px[o]; by = e.py[o]; touches.push(c, o); }
      else {
        var u = regard(e, c);
        parcours(G, e.px[c], e.py[c], e.px[c] + Math.trunc(u[0] * 60), e.py[c] + Math.trunc(u[1] * 60), IMPACT);
        bx = IMPACT[0]; by = IMPACT[1]; e.nv[c]++;
      }
      evenement(e, EV_TIR, c, bx, by);
    }
    if (!touches.length) return;
    e.el++;
    var sortis = 0;
    for (var i = 0; i < touches.length; i += 2) {
      var t = touches[i], cible = touches[i + 1];
      e.th[t]++; e.tc[t]++; e.ms[e.eq[t]]++;
      if (e.vi[cible] && e.ro[cible] !== e.el) { e.ro[cible] = e.el; e.qu[cible] = t; sortis++; }
    }
    for (c = 0; c < e.nc; c++) if (e.ro[c] === e.el && e.vi[c]) {
      e.vi[c] = 0; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.nk[c]++;
    }
    for (c = 0; c < e.nc; c++) if (e.ro[c] === e.el) evenement(e, EV_TOUCHE, c, e.qu[c], nEnJeu(e));
  }
  function nEnJeu(e) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c]) n++; return n; }
  function equipeEnJeu(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && e.eq[c] === t) return true; return false; }
  function equipesEnJeu(e) { var n = 0; for (var t = 0; t < CAMPS; t++) if (equipeEnJeu(e, t)) n++; return n; }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    grille(e);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.tw[c] = 0; e.rc[c] = 0;
      e.vi[c] = e.ac[c]; e.ro[c] = 0; e.qu[c] = -1; e.tc[c] = 0;
      e.rk[c] = 0; e.rb_[c] = -1; e.rv[c] = 0; e.rmx[c] = 0; e.rmy[c] = 0; e.rmk[c] = -1;
      e.rex[c] = 0; e.rey[c] = 0; e.rek[c] = -1; e.rpx[c] = 0; e.rpy[c] = 0; e.rpk[c] = 0; e.ra[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Regarde vers le centre (direction la plus proche parmi les huit).
      var g = cranVers(-p[0], -p[1]);
      e.gx[c] = g[0] || g[1] ? g[0] : -1; e.gy[c] = g[1];
      e.rpx[c] = p[0]; e.rpy[c] = p[1];
    }
    for (var t = 0; t < CAMPS; t++) e.ms[t] = 0;
    e.el = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
    majVue(e);
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : les équipes encore en jeu d'abord (entre elles, par touches de la manche), puis les
  // autres dans l'ordre inverse de leur sortie ; RANG_POINTS trophées par équipe devancée.
  function finirManche(e, k) {
    var t, u, c;
    for (t = 0; t < CAMPS; t++) {
      e.rp[t] = 0; e.rb[t] = 0;
      if (!equipePresente(e, t)) continue;
      if (equipeEnJeu(e, t)) e.rb[t] = 1000 + e.ms[t];
      else for (c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t && e.ro[c] > e.rb[t]) e.rb[t] = e.ro[c];
    }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.ms[t];
    }
    for (c = 0; c < e.nc; c++) { e.tw[c] = 0; e.jx[c] = 0; e.jy[c] = 0; }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Places de départ : coéquipiers côte à côte (par équipe, puis par numéro).
  function placer(e) {
    var ordre = [], c;
    for (c = 0; c < e.n; c++) ordre.push(c);
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    for (var i = 0; i < e.n; i++) e.sd[ordre[i]] = i;
  }

  // --- Choix des équipes en ligne (bloc identique dans les trois jeux de fête : tester-jeux-de-fete le vérifie) ---
  // En ligne, dans un mode d'équipes (4 contre 4, 4 équipes de 2), avec au moins CHOIX_JOUEURS vrais joueurs
  // et au moins un robot, la partie commence par un court choix (phase PH_CHOIX, CHOIX ticks au plus) :
  // chaque joueur peut prendre la place d'un robot d'une autre équipe ([ORDRE_EQUIPE, équipe]) ou se dire
  // prêt ([ORDRE_PRET]). Quand tous les vrais joueurs sont prêts, ou au bout du temps, les places sont
  // refaites (placer) et la première manche se prépare. À 2 joueurs, pas de choix : les équipes (EQUIPES)
  // les mettent déjà ensemble. Les camps ne changent jamais (le moteur sait qui tient quel camp) : seules
  // les équipes (e.eq) s'échangent, entre un joueur et un robot, jamais entre deux joueurs.
  var PH_CHOIX = 4, CHOIX = 200, CHOIX_JOUEURS = 3, ORDRE_EQUIPE = 9, ORDRE_PRET = 10;
  function humain(e, c) { return !!e.ac[c] && !!e.ctl && e.ctl[c] === 0; }
  // Au départ (config.ctl : 0 pour un vrai joueur) : faut-il un choix ? Sans ctl, jamais.
  function choixAuDepart(e, config) {
    e.chx = [0, 0, 0, 0, 0, 0, 0, 0];
    if (e.niv || e.nt >= e.n || !Array.isArray(config.ctl)) return;
    var h = 0;
    for (var c = 0; c < e.nc; c++) if (config.ctl[c] === 0) h++;
    if (h >= CHOIX_JOUEURS && h < e.nc) { e.ph = PH_CHOIX; e.tf = CHOIX; }
  }
  // Le robot de l'équipe t qui cède sa place (le plus haut numéro), ou −1 si elle n'a que de vrais joueurs.
  function robotDEquipe(e, t) {
    for (var c = e.nc - 1; c >= 0; c--) if (e.ac[c] && e.eq[c] === t && !humain(e, c)) return c;
    return -1;
  }
  function choisirEquipe(e, camp, t) {
    if (e.ph !== PH_CHOIX || !humain(e, camp) || e.eq[camp] === t) return;
    var r = robotDEquipe(e, t);
    if (r < 0) return;
    e.eq[r] = e.eq[camp]; e.eq[camp] = t; e.chx[camp] = 0;
  }
  function direPret(e, camp) { if (e.ph === PH_CHOIX && humain(e, camp)) e.chx[camp] = 1; }
  function ordreChoixValide(e, o) {
    if (o[0] === ORDRE_EQUIPE) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < e.nt;
    return o.length === 1;
  }
  // Un pas de la phase de choix : fin quand tous les vrais joueurs sont prêts (un joueur parti est un robot).
  function pasChoix(e, k) {
    var h = 0, p = 0;
    for (var c = 0; c < e.nc; c++) if (humain(e, c)) { h++; if (e.chx[c]) p++; }
    if (k >= e.tf || p >= h) { placer(e); preparerManche(e, k); }
  }
  // --- Fin du choix des équipes ---

  // --- Contrat jel-sim -------------------------------------------------------------------------------
  function depart(graine, config) {
    config = config || {};
    var niv = entier(config.niv, 1, NIVEAUX.length, 0), L = niv ? NIVEAUX[niv - 1] : null;
    var mo = MODES.indexOf(config.mode), eqs, c, i;
    if (niv) eqs = L.eq ? L.eq.slice() : (function () { var l = []; for (var x = 0; x < L.n; x++) l.push(x); return l; })();
    else if (mo >= 0) eqs = EQUIPES[MODES[mo]].slice();
    else {
      // Sans mode (essais du robot de contrôle : { ctl: [a, b] }) : chacun pour soi entre les camps donnés.
      var n0 = entier(config.camps, 2, CAMPS, 0) || (Array.isArray(config.ctl) ? Math.max(2, Math.min(CAMPS, config.ctl.length)) : 2);
      eqs = []; for (c = 0; c < n0; c++) eqs.push(c);
    }
    var n = eqs.length, nt = 0;
    for (c = 0; c < n; c++) if (eqs[c] + 1 > nt) nt = eqs[c] + 1;
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; };
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, N: cotePieces(n),
      ac: z8(0), eq: z8(0), fo: z8(0), sd: z8(-1), vi: z8(0),
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, el: 0,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), gx: z8(0), gy: z8(0),
      tw: z8(0), rc: z8(0), lv: z8(0), vu: z8(0), ro: z8(0), qu: z8(-1),
      tc: z8(0), th: z8(0), ns: z8(0), nv: z8(0), nk: z8(0),
      ms: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      rk: z8(0), rb_: z8(-1), rv: z8(0), rmx: z8(0), rmy: z8(0), rmk: z8(-1),
      rex: z8(0), rey: z8(0), rek: z8(-1), rpx: z8(0), rpy: z8(0), rpk: z8(0), ra: z8(0), rr: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < CAMPS; c++) e.rr[c] = alea(0x7fffffff) + 1;     // graine du hasard de chaque robot
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Labyrinthes des manches : la carrière impose le sien ; en ligne, trois labyrinthes différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le joueur 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2) return o.length === 1;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  // Direction d'un ordre : une des huit (manette en croix, clavier) ; un joueur hors jeu ne bouge plus.
  function cran(v) { return v > 38 ? 1 : v < -38 ? -1 : 0; }
  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      if (!e.vi[camp] || e.ph === PH_CHOIX) return;
      var sx = cran(o[1]), sy = cran(o[2]);
      e.jx[camp] = sx; e.jy[camp] = sy;
      if (sx || sy) { e.gx[camp] = sx; e.gy[camp] = sy; }
    } else if (o[0] === 2) {
      if (e.ph === 1 && e.vi[camp] && k >= e.rc[camp]) e.tw[camp] = 1;
    } else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      var G = grille(e);
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c]) bouger(e, G, c);
      ecarter(e, G);
      majVue(e);
      tirer(e, G, k);
      majVue(e);
      if (equipesEnJeu(e) <= 1 || k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
    if (alea === null) return;
  }

  // Touches d'une équipe sur toute la partie : départage les égalités de trophées.
  function touchesEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.th[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis touches de toutes les manches) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    var a = touchesEquipe(e, t), b = touchesEquipe(e, u);
    return a === b ? 0 : a > b ? 1 : -1;
  }

  function fin(e) {
    if (e.ph !== 3) return null;
    var gagnant = -1, egal = false;
    for (var t = 0; t < e.nt; t++) {
      if (!equipePresente(e, t)) continue;
      var d = gagnant < 0 ? 1 : devant(e, t, gagnant);
      if (d > 0) { gagnant = t; egal = false; } else if (d === 0) egal = true;
    }
    if (egal) gagnant = -1;
    var scores = [];
    for (var c = 0; c < e.nc; c++) scores.push(e.pt[e.eq[c]]);
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'manches' };
  }
