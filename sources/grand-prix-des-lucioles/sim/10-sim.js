  /* Grand Prix des Lucioles — simulation, partie 2 : la piste, les bolides, la course.
     Pendant pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }
  function signe(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function mod(a, n) { var r = a % n; return r < 0 ? r + n : r; }

  function evenement(e, type, a, b, c) {
    e.ne++;
    e.ev.push([e.ne, tick(e), type, a | 0, b | 0, c | 0]);
  }

  // Direction (4 096 par tour, × 1024), entre deux valeurs de la table du moteur (64 directions).
  function cosF(a) { a = mod(a, 4096); var i = a >> 6, f = a & 63, c0 = TR.cosinus(i), c1 = TR.cosinus(i + 1); return c0 + Math.trunc((c1 - c0) * f / 64); }
  function sinF(a) { a = mod(a, 4096); var i = a >> 6, f = a & 63, c0 = TR.sinus(i), c1 = TR.sinus(i + 1); return c0 + Math.trunc((c1 - c0) * f / 64); }
  // Angle du vecteur (x, y) : la direction de la table la plus proche, puis affinée par dichotomie sur le
  // produit vectoriel (aucune fonction trigonométrique).
  function angleDe(x, y) {
    if (!x && !y) return 0;
    var best = 0, bd = 0, i;
    for (i = 0; i < 64; i++) { var p = TR.cosinus(i) * x + TR.sinus(i) * y; if (i === 0 || p > bd) { bd = p; best = i; } }
    var lo = best * 64 - 64, hi = best * 64 + 64;
    for (i = 0; i < 8; i++) { var mi = (lo + hi) >> 1; if (cosF(mi) * y - sinF(mi) * x > 0) lo = mi; else hi = mi; }
    return mod(lo, 4096);
  }
  // Écart de l'angle a à l'angle b, de −2 048 à 2 047 (positif : b est dans le sens des aiguilles d'une montre).
  function ecartAngle(a, b) { return mod(b - a + 2048, 4096) - 2048; }

  // Force d'un robot (1 à 5), 0 pour un vrai joueur.
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] | 0 : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 3;
  }
  // Vitesse de pointe (%) : un vrai joueur, et le bolide du joueur dans la carrière (même mené par un robot,
  // pour les mesures), roulent à 100 % ; les robots selon leur force (jamais selon leur place : pas de coup
  // de pouce aux derniers). Dans la carrière, l'écart dv du niveau règle la vitesse des adversaires (pas
  // celle des coéquipiers du joueur) : c'est la difficulté du niveau.
  function allure(e, c) {
    if (e.niv && c === 0) return 100;
    var f = forceDe(e, c);
    if (!f) return 100;
    return FORCES[f].v + (e.niv && e.eq[c] !== e.eq[0] ? NIVEAUX[e.niv - 1].dv | 0 : 0);
  }

  // --- Le circuit, hors de l'état ------------------------------------------------------------------
  // Tracé d'un circuit : calculé une fois, gardé hors de l'état sous son numéro, comme une table (les
  // obstacles, selon le masque de la carrière, sous circuit × 32 + masque). Ligne médiane : une suite de
  // points (X, Y) ; le segment j va du point j au point j + 1 (le dernier revient au premier) ; A[j] : distance
  // le long de la piste au point j depuis la ligne ; TX, TY : sens du segment (× 1024) ; AT : son angle.
  var TRACES = {}, PISTES = {};
  function trace(ca) {
    var G = TRACES[ca];
    if (G) return G;
    var src = CIRCUITS[ca].p, n = src.length, V = [], a = [], th = [], t = [], S = [], E = [], i;
    for (i = 0; i < n; i++) V.push([Math.round(src[i][0] * 1000), Math.round(src[i][1] * 1000), Math.round(src[i][2] * 1000)]);
    for (i = 0; i < n; i++) { var w = V[(i + 1) % n]; a.push(angleDe(w[0] - V[i][0], w[1] - V[i][1])); }
    for (i = 0; i < n; i++) {
      var ai = a[mod(i - 1, n)], ao = a[i], q = ecartAngle(ai, ao), aq = abs(q), R = V[i][2];
      th.push(q);
      var ti = Math.trunc(R * sinF(aq) / (1024 + cosF(aq)));
      t.push(ti);
      S.push([V[i][0] - Math.trunc(cosF(ai) * ti / 1024), V[i][1] - Math.trunc(sinF(ai) * ti / 1024)]);
      E.push([V[i][0] + Math.trunc(cosF(ao) * ti / 1024), V[i][1] + Math.trunc(sinF(ao) * ti / 1024)]);
    }
    var pts = [];
    function ajouter(x, y) {
      var l = pts[pts.length - 1];
      if (l && abs(l[0] - x) + abs(l[1] - y) < 300) return;
      pts.push([x, y]);
    }
    // Ligne droite de a (compris) à b (non compris).
    function droite(p, q) {
      var dx = q[0] - p[0], dy = q[1] - p[1], l = TR.racineEntiere(dx * dx + dy * dy), m = Math.max(1, Math.round(l / 1500));
      for (var j = 0; j < m; j++) ajouter(p[0] + Math.trunc(dx * j / m), p[1] + Math.trunc(dy * j / m));
    }
    // Coin arrondi du sommet v : arc de cercle de S[v] (compris) à E[v] (non compris).
    function arc(v) {
      var q = th[v], sg = q > 0 ? 1 : -1, aq = abs(q), R = V[v][2], ai = a[mod(v - 1, n)];
      if (!aq) return;
      var cx = S[v][0] + Math.trunc(R * cosF(ai + sg * 1024) / 1024), cy = S[v][1] + Math.trunc(R * sinF(ai + sg * 1024) / 1024);
      var base = ai + sg * 1024 + 2048, l = Math.trunc(R * aq * 355 / (113 * 2048)), m = Math.max(2, Math.round(l / 1200));
      for (var j = 0; j < m; j++) { var f = base + sg * Math.trunc(aq * j / m); ajouter(cx + Math.trunc(R * cosF(f) / 1024), cy + Math.trunc(R * sinF(f) / 1024)); }
    }
    var mil = [(E[0][0] + S[1 % n][0]) >> 1, (E[0][1] + S[1 % n][1]) >> 1];
    droite(mil, S[1 % n]);
    for (i = 1; i <= n; i++) { var v = i % n; arc(v); droite(E[v], v === 0 ? mil : S[(v + 1) % n]); }
    var l0 = pts[pts.length - 1];
    if (abs(l0[0] - mil[0]) + abs(l0[1] - mil[1]) < 300) pts.pop();
    var M = pts.length, X = [], Y = [], TX = [], TY = [], LS = [], AT = [], A = [0];
    for (i = 0; i < M; i++) { X.push(pts[i][0]); Y.push(pts[i][1]); }
    for (i = 0; i < M; i++) {
      var dx = X[(i + 1) % M] - X[i], dy = Y[(i + 1) % M] - Y[i], ls = TR.racineEntiere(dx * dx + dy * dy) || 1;
      LS.push(ls); TX.push(Math.trunc(dx * 1024 / ls)); TY.push(Math.trunc(dy * 1024 / ls)); AT.push(angleDe(dx, dy));
      A.push(A[i] + ls);
    }
    G = TRACES[ca] = { ca: ca, M: M, X: X, Y: Y, TX: TX, TY: TY, LS: LS, AT: AT, A: A, L: A[M], V: V, coins: t };
    return G;
  }
  // Point de la piste à la distance s de la ligne (ramenée à un tour) et d à droite du centre.
  var POINT = { x: 0, y: 0, g: 0, a: 0 };
  function pointPiste(G, s, d) {
    s = mod(s, G.L);
    var lo = 0, hi = G.M - 1;
    while (lo < hi) { var mi = (lo + hi + 1) >> 1; if (G.A[mi] <= s) lo = mi; else hi = mi - 1; }
    var q = s - G.A[lo];
    POINT.x = G.X[lo] + Math.trunc(G.TX[lo] * q / 1024) - Math.trunc(G.TY[lo] * d / 1024);
    POINT.y = G.Y[lo] + Math.trunc(G.TY[lo] * q / 1024) + Math.trunc(G.TX[lo] * d / 1024);
    POINT.g = lo; POINT.a = G.AT[lo];
    return POINT;
  }
  // Écart le long de la piste de s0 à s (de −L/2 à L/2).
  function ecartS(G, s, s0) { var d = s - s0, h = G.L >> 1; return d > h ? d - G.L : d < -h ? d + G.L : d; }
  function m1000(v) { return Math.round(v * 1000); }

  // Circuit et obstacles montrés (masque de BITS).
  function piste(ca, masque) {
    if (masque === undefined) masque = TOUT;
    var cle = ca * 32 + masque, P = PISTES[cle];
    if (P) return P;
    var G = trace(ca), src = CIRCUITS[ca].o, i;
    P = { ca: ca, masque: masque, M: G.M, X: G.X, Y: G.Y, TX: G.TX, TY: G.TY, LS: G.LS, AT: G.AT, A: G.A, L: G.L, G: G,
      turbos: [], brindilles: [], cailloux: [], flaques: [], gouttes: [], lg: null };
    for (i = 0; i < src.length; i++) {
      var o = src[i];
      if (!(BITS[o[0]] & masque)) continue;
      var s = m1000(o[1]), q;
      if (o[0] === 'u') P.turbos.push({ s: s, d: m1000(o[2]) });
      else if (o[0] === 'b') P.brindilles.push({ s: s, d0: m1000(o[2]), d1: m1000(o[3]) });
      else if (o[0] === 'c') { q = pointPiste(G, s, m1000(o[2])); P.cailloux.push({ s: s, d: m1000(o[2]), r: m1000(o[3]), x: q.x, y: q.y }); }
      else if (o[0] === 'f') P.flaques.push({ s: s, d: m1000(o[2]), ls: m1000(o[3]), ld: m1000(o[4]) });
      else if (o[0] === 'g') { q = pointPiste(G, s, m1000(o[2])); P.gouttes.push({ s: s, d: m1000(o[2]), per: o[3], ph: o[4], x: q.x, y: q.y }); }
    }
    PISTES[cle] = P;
    return P;
  }

  // Où est le point (x, y) sur la piste ? On cherche autour du segment g (le bolide ne saute jamais plus
  // loin) le point de la ligne médiane le plus proche : segment, distance s depuis la ligne, écart d (à
  // droite positif), point le plus proche (qx, qy) et carré de la distance (d2).
  var LOC = { g: 0, s: 0, d: 0, qx: 0, qy: 0, d2: 0 };
  function situer(P, x, y, g) {
    var M = P.M, best = -1, bd2 = 0, bp = 0, bx = 0, by = 0;
    for (var o = -3; o <= 3; o++) {
      var j = mod(g + o, M), rx = x - P.X[j], ry = y - P.Y[j];
      var p = Math.trunc((rx * P.TX[j] + ry * P.TY[j]) / 1024);
      if (p < 0) p = 0; else if (p > P.LS[j]) p = P.LS[j];
      var qx = P.X[j] + Math.trunc(P.TX[j] * p / 1024), qy = P.Y[j] + Math.trunc(P.TY[j] * p / 1024);
      var dx = x - qx, dy = y - qy, d2 = dx * dx + dy * dy;
      if (best < 0 || d2 < bd2) { best = j; bd2 = d2; bp = p; bx = qx; by = qy; }
    }
    LOC.g = best; LOC.s = P.A[best] + bp; LOC.d2 = bd2; LOC.qx = bx; LOC.qy = by;
    LOC.d = Math.trunc(((x - bx) * -P.TY[best] + (y - by) * P.TX[best]) / 1024);
    return LOC;
  }

  // Obstacles qui bougent : tout dépend du temps depuis « Partez ! » (rel = tick − e.t0).
  function phaseGoutte(g, rel) { return mod(rel + g.ph, g.per); }
  // Ticks avant la prochaine chute (0 : elle tombe maintenant).
  function avantGoutte(g, rel) { var f = phaseGoutte(g, rel); return f ? g.per - f : 0; }
  function goutteAnnoncee(g, rel) { return rel >= 0 && phaseGoutte(g, rel) >= g.per - AVERT; }
  function dansFlaque(f, ds, dd) {
    var a = f.ls, b = f.ld;
    return ds * ds * b * b + dd * dd * a * a < a * a * b * b;
  }

  // --- Bolides -----------------------------------------------------------------------------------------
  function enCulbute(e, c, k) { return k < e.cu[c]; }
  function enCourse(e, c) { return !!e.ac[c] && !e.ar[c]; }
  function choc(e, c) { if (!e.ar[c]) { e.no[c]++; e.nch[c]++; } }

  function rouler(e, c, k) {
    if (enCulbute(e, c, k)) {
      e.vx[c] = Math.trunc(e.vx[c] * 10 / 16); e.vy[c] = Math.trunc(e.vy[c] * 10 / 16);
    } else {
      var fl = e.fl[c], rot = fl ? FLAQUE_ROT : ROT;
      if (e.jt[c]) {
        var dif = ecartAngle(e.hd[c], e.ja[c]);
        e.hd[c] = abs(dif) <= rot ? e.ja[c] : mod(e.hd[c] + signe(dif) * rot, 4096);
      }
      var hx = cosF(e.hd[c]), hy = sinF(e.hd[c]);
      var vl = Math.trunc((e.vx[c] * hx + e.vy[c] * hy) / 1024), vt = Math.trunc((e.vy[c] * hx - e.vx[c] * hy) / 1024);
      var vm = Math.trunc(VMAX * (e.ar[c] ? ARRIVE_PCT : allure(e, c)) / 100), frein = FREIN;
      if (k < e.tb[c]) vm = Math.trunc(vm * TURBO_PCT / 100);
      if (e.br[c]) { var vb = Math.trunc(VMAX * BRINDILLE_PCT / 100); if (vm > vb) { vm = vb; frein = BRINDILLE_FREIN; } }
      var acc = fl ? FLAQUE_ACC : ACC;
      if (vl < vm) vl = Math.min(vm, vl + acc); else if (vl > vm) vl = Math.max(vm, vl - frein);
      vt -= Math.trunc(vt * (fl ? FLAQUE_ADH : ADH) / 16);
      if (abs(vt) < 3) vt = 0;
      e.vx[c] = Math.trunc((vl * hx - vt * hy) / 1024); e.vy[c] = Math.trunc((vl * hy + vt * hx) / 1024);
    }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  // Le bolide c touche un bord ou un caillou (n : normale vers l'obstacle, × 1024) : s'il pointe vers lui, il
  // se tourne vers la tangente du côté où mène la flèche tenue (sinon du côté où il regarde ; face à
  // l'obstacle : dans le sens de la piste, at). On n'est donc jamais cloué contre un bord, et l'on contourne
  // un caillou du côté que l'on choisit (pas de coin d'où l'on ne ressort pas, entre un caillou et le bord).
  function redresser(e, c, nx, ny, at) {
    var hx = cosF(e.hd[c]), hy = sinF(e.hd[c]);
    if (hx * nx + hy * ny <= 0) return;
    var t1x = -ny, t1y = nx, p = Math.trunc((hx * t1x + hy * t1y) / 1024);
    if (e.jt[c]) { var pj = Math.trunc((cosF(e.ja[c]) * t1x + sinF(e.ja[c]) * t1y) / 1024); if (abs(pj) >= 180) p = pj; }
    if (abs(p) < 180) p = cosF(at) * t1x + sinF(at) * t1y;
    var cible = p >= 0 ? angleDe(t1x, t1y) : angleDe(-t1x, -t1y), dif = ecartAngle(e.hd[c], cible);
    e.hd[c] = abs(dif) <= ROT_MUR ? cible : mod(e.hd[c] + signe(dif) * ROT_MUR, 4096);
  }

  // Bords de la piste (après situer) : on revient dans la piste, la vitesse vers le bord est perdue, on frotte.
  function bords(e, P, c, k) {
    var lim = HL - RV;
    if (LOC.d2 <= lim * lim) { e.mu[c] = 0; return; }
    var dist = TR.racineEntiere(LOC.d2) || 1, dx = e.px[c] - LOC.qx, dy = e.py[c] - LOC.qy;
    var nx = Math.trunc(dx * 1024 / dist), ny = Math.trunc(dy * 1024 / dist);
    e.px[c] = LOC.qx + Math.trunc(dx * lim / dist); e.py[c] = LOC.qy + Math.trunc(dy * lim / dist);
    var vn = Math.trunc((e.vx[c] * nx + e.vy[c] * ny) / 1024);
    if (vn > 0) { e.vx[c] -= Math.trunc(vn * nx / 1024); e.vy[c] -= Math.trunc(vn * ny / 1024); }
    e.vx[c] = Math.trunc(e.vx[c] * 15 / 16); e.vy[c] = Math.trunc(e.vy[c] * 15 / 16);
    if (vn > CHOC_MUR && !e.mu[c]) { choc(e, c); evenement(e, EV_MUR, c, 0, 0); }
    e.mu[c] = 1;
    redresser(e, c, nx, ny, P.AT[LOC.g]);
  }

  // Cailloux : on en sort ; heurté assez vite, il arrête net le bolide.
  function cailloux(e, P, c, k) {
    var l = P.cailloux;
    for (var i = 0; i < l.length; i++) {
      var q = l[i], dx = e.px[c] - q.x, dy = e.py[c] - q.y, R = q.r + RV;
      if (abs(dx) >= R || abs(dy) >= R) continue;
      var d2 = dx * dx + dy * dy;
      if (d2 >= R * R) continue;
      var d = TR.racineEntiere(d2);
      if (d < 1) { dx = -P.TY[e.sg[c]]; dy = P.TX[e.sg[c]]; d = 1024; }
      var nx = Math.trunc(dx * 1024 / d), ny = Math.trunc(dy * 1024 / d);
      e.px[c] = q.x + Math.trunc(nx * R / 1024) + signe(nx); e.py[c] = q.y + Math.trunc(ny * R / 1024) + signe(ny);
      var vin = -Math.trunc((e.vx[c] * nx + e.vy[c] * ny) / 1024);
      if (vin > CHOC_CAILLOU && k - e.kc[c] > 10 && !e.ar[c]) {
        e.vx[c] = 0; e.vy[c] = 0; e.kc[c] = k; choc(e, c);
        evenement(e, EV_CAILLOU, c, i, 0);
      } else if (vin > 0) { e.vx[c] += Math.trunc(vin * nx / 1024); e.vy[c] += Math.trunc(vin * ny / 1024); }
      redresser(e, c, -nx, -ny, P.AT[e.sg[c]]);
    }
  }

  // Les bolides se tamponnent : ils s'écartent et se poussent (choc assez mou : un peu de rebond). Un bolide
  // arrivé ne touche plus personne. Chaque paire est calculée sur les positions et les vitesses du début du
  // pas, puis tout est appliqué d'un coup : l'ordre des numéros ne change rien (traitées l'une après
  // l'autre, les paires avantageaient les petits numéros dans les mêlées : 6 victoires sur 10 en équipes).
  var TPX = [0, 0, 0, 0, 0, 0, 0, 0], TPY = [0, 0, 0, 0, 0, 0, 0, 0], TVX = [0, 0, 0, 0, 0, 0, 0, 0], TVY = [0, 0, 0, 0, 0, 0, 0, 0];
  function tampons(e, k) {
    var R2 = 4 * RV * RV, a, b, touche = false;
    for (a = 0; a < e.nc; a++) { TPX[a] = 0; TPY[a] = 0; TVX[a] = 0; TVY[a] = 0; }
    for (a = 0; a < e.nc; a++) {
      if (!enCourse(e, a)) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!enCourse(e, b)) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a];
        if (abs(dx) >= 2 * RV || abs(dy) >= 2 * RV) continue;
        var d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;
        var d = TR.racineEntiere(d2), nx, ny, rec;
        if (d < 1) { nx = 1024; ny = 0; rec = RV; }
        else { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); rec = (2 * RV - d + 1) >> 1; }
        var mx = Math.trunc(nx * rec / 1024), my = Math.trunc(ny * rec / 1024);
        TPX[a] -= mx; TPY[a] -= my; TPX[b] += mx; TPY[b] += my; touche = true;
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (rv >= 0) continue;
        var J = Math.trunc(-rv * 13 / 16), jx = Math.trunc(J * nx / 1024), jy = Math.trunc(J * ny / 1024);
        TVX[a] -= jx; TVY[a] -= jy; TVX[b] += jx; TVY[b] += jy;
        if (-rv > 140 && k - e.kt[a] > 8 && k - e.kt[b] > 8) {
          e.kt[a] = k; e.kt[b] = k; e.ntp[a]++; e.ntp[b]++;
          evenement(e, EV_TAMPON, a, b, -rv);
        }
      }
    }
    if (touche) for (a = 0; a < e.nc; a++) { e.px[a] += TPX[a]; e.py[a] += TPY[a]; e.vx[a] += TVX[a]; e.vy[a] += TVY[a]; }
  }

  // Suivi le long de la piste : segment, tours, distance depuis la ligne, avancée totale.
  function suivre(e, P, c) {
    var g0 = e.sg[c];
    situer(P, e.px[c], e.py[c], g0);
    var g1 = LOC.g, h = P.M >> 1;
    if (g1 - g0 < -h) e.to[c]++; else if (g1 - g0 > h) e.to[c]--;
    e.sg[c] = g1; e.ss[c] = LOC.s; e.dl[c] = LOC.d;
    e.pr[c] = e.to[c] * P.L + LOC.s;
  }

  // Dalles turbo, flaques et brindilles sous le bolide.
  function zones(e, P, c, k) {
    var s = e.ss[c], d = e.dl[c], i, o, ds;
    if (e.ar[c]) { e.fl[c] = 0; e.br[c] = 0; return; }
    var tu = false, fl = 0, br = 0;
    for (i = 0; i < P.turbos.length; i++) { o = P.turbos[i]; ds = ecartS(P, s, o.s); if (abs(ds) < 800 && abs(d - o.d) < 800) tu = true; }
    if (tu && !enCulbute(e, c, k)) {
      if (k >= e.tb[c]) {
        e.nu[c]++;
        e.vx[c] += Math.trunc(cosF(e.hd[c]) * TURBO_ELAN / 1024); e.vy[c] += Math.trunc(sinF(e.hd[c]) * TURBO_ELAN / 1024);
        evenement(e, EV_TURBO, c, 0, 0);
      }
      e.tb[c] = k + TURBO;
    }
    for (i = 0; i < P.flaques.length; i++) { o = P.flaques[i]; ds = ecartS(P, s, o.s); if (abs(ds) < o.ls && dansFlaque(o, ds, d - o.d)) fl = 1; }
    for (i = 0; i < P.brindilles.length; i++) {
      o = P.brindilles[i]; ds = ecartS(P, s, o.s);
      if (abs(ds) < 350 + (RV >> 1) && d > o.d0 - (RV >> 1) && d < o.d1 + (RV >> 1)) br = 1;
    }
    if (fl && !e.fl[c]) evenement(e, EV_GLISSE, c, 0, 0);
    if (br && !e.br[c]) evenement(e, EV_BRINDILLE, c, 0, 0);
    e.fl[c] = fl; e.br[c] = br;
  }

  // Gouttes de rosée : à l'heure, celles qui tombent font culbuter les bolides dessous.
  function gouttes(e, P, k) {
    var rel = k - e.t0, R = GOUTTE_R + (RV >> 1);
    if (rel < 20) return;
    for (var i = 0; i < P.gouttes.length; i++) {
      var g = P.gouttes[i];
      if (phaseGoutte(g, rel) !== 0) continue;
      var n = 0;
      for (var c = 0; c < e.nc; c++) {
        if (!enCourse(e, c) || enCulbute(e, c, k)) continue;
        var dx = e.px[c] - g.x, dy = e.py[c] - g.y;
        if (abs(dx) >= R || abs(dy) >= R || dx * dx + dy * dy >= R * R) continue;
        e.cu[c] = k + CULBUTE; e.vx[c] = 0; e.vy[c] = 0; e.tb[c] = 0; choc(e, c); n++;
        evenement(e, EV_GOUTTE, c, i, 0);
      }
      evenement(e, EV_PLOUF, i, n, 0);
    }
  }

  // Tours : le premier passage de la ligne lance le tour 1 ; chaque passage suivant termine un tour.
  function tours(e, c, k) {
    if (e.to[c] <= e.mt[c]) return;
    e.mt[c] = e.to[c];
    if (e.to[c] >= 1) { var t = k - e.tl[c]; if (!e.bt[c] || t < e.bt[c]) e.bt[c] = t; }
    e.tl[c] = k;
    if (e.to[c] >= 1 && e.to[c] < TOURS) evenement(e, EV_TOUR, c, e.to[c] + 1, 0);
  }

  function arrivees(e, P, k) {
    var c, b, nouv = 0, reste = 0;
    for (c = 0; c < e.nc; c++) if (enCourse(e, c) && e.to[c] >= TOURS) { e.ar[c] = k; e.ax[c] = e.pr[c] - TOURS * P.L; nouv++; }
    if (!nouv) return;
    for (c = 0; c < e.nc; c++) {
      if (e.ac[c] && !e.ar[c]) reste++;
      if (e.ar[c] !== k) continue;
      var pl = 1;
      for (b = 0; b < e.nc; b++) if (b !== c && e.ar[b] && (e.ar[b] < k || (e.ar[b] === k && (e.ax[b] > e.ax[c] || (e.ax[b] === e.ax[c] && b < c))))) pl++;
      e.pl[c] = pl;
      evenement(e, EV_ARRIVEE, c, pl, 0);
    }
    if (!e.pa) { e.pa = k; if (e.tE > k + APRES_PREMIER) e.tE = k + APRES_PREMIER; }
    if (!reste && e.tE > k + TOUS_ARRIVES) e.tE = k + TOUS_ARRIVES;
  }

  function course(e, k) {
    var P = piste(e.ca, e.om), c;
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c]) continue;
      if (e.ar[c] && ((k + c) & 3) === 0) { e.ja[c] = viser(e, P, ligneDe(P), c, 5, 0, null); e.jt[c] = 1; }
      rouler(e, c, k);
    }
    tampons(e, k);
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c]) continue;
      suivre(e, P, c);
      bords(e, P, c, k);
      cailloux(e, P, c, k);
      suivre(e, P, c);
      zones(e, P, c, k);
      tours(e, c, k);
      if (e.cu[c] === k) evenement(e, EV_DEBOUT, c, 0, 0);
    }
    gouttes(e, P, k);
    arrivees(e, P, k);
  }

  // --- Manches -------------------------------------------------------------------------------------
  // Case de départ du bolide c (0 à n − 1). Jusqu'à 4 bolides : une rangée ; au-delà, deux rangées, les cases
  // paires devant et les impaires derrière : des coéquipiers (numéros de départ voisins) ont autant de places
  // devant que derrière. Les cases tournent d'une manche à l'autre (de 3 cases à plus de 4 bolides : la
  // rangée change à chaque manche).
  function caseDepart(e, c) { return mod(e.sd[c] + e.rot + e.man * (e.n > 4 ? 3 : 1), e.n); }
  // Position (dans le repère de la piste) de la case i pour n bolides : [s, d].
  function grille(P, i, n) {
    // Jusqu'à 4 : une rangée. Au-delà : en quinconce, chaque bolide sur sa propre file (de gauche à droite),
    // un sur deux décalé vers l'arrière : celui de derrière voit la piste entre les deux de devant.
    var rang = n <= 4 ? 0 : i & 1, esp = n <= 2 ? 2400 : n <= 4 ? FILE_D : Math.trunc(5600 / (n - 1));
    return [P.L - LIGNE_D - rang * RANG_D, Math.trunc((2 * i + 1 - n) * esp / 2)];
  }

  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    var P = piste(e.ca, e.om);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jt[c] = 0; e.cu[c] = 0; e.tb[c] = 0; e.fl[c] = 0; e.br[c] = 0; e.mu[c] = 0; e.kc[c] = -100; e.kt[c] = -100;
      e.ar[c] = 0; e.ax[c] = 0; e.pl[c] = 0; e.no[c] = 0; e.mt[c] = -1; e.tl[c] = 0; e.bt[c] = 0;
      e.rk[c] = 0; e.re[c] = 0; e.rq[c] = 0; e.rp0[c] = 0; e.rpr[c] = 0; e.rbk[c] = 0; e.rbs[c] = 0; e.rjx[c] = 0; e.rjy[c] = 0;
      if (!e.ac[c]) continue;
      var g = grille(P, caseDepart(e, c), e.n), q = pointPiste(P, g[0], g[1]);
      e.px[c] = q.x; e.py[c] = q.y; e.hd[c] = q.a; e.ja[c] = q.a; e.sg[c] = q.g;
      e.to[c] = -1; e.ss[c] = g[0]; e.dl[c] = g[1]; e.pr[c] = g[0] - P.L;
    }
    e.pa = 0; e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    for (var c = 0; c < e.nc; c++) e.tl[c] = k;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : places d'arrivée (les arrivés dans l'ordre, puis les autres selon leur avancée), somme
  // des places de chaque équipe (moins, c'est mieux), RANG_POINTS trophées par équipe moins bien placée.
  function finirManche(e, k) {
    var c, b, t, u;
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c] || e.ar[c]) continue;
      var pl = 1;
      for (b = 0; b < e.nc; b++) if (b !== c && e.ac[b] && (e.ar[b] || e.pr[b] > e.pr[c] || (e.pr[b] === e.pr[c] && b < c))) pl++;
      e.pl[c] = pl;
    }
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = 0; }
    for (c = 0; c < e.nc; c++) if (e.ac[c]) { e.rb[e.eq[c]] += e.pl[c]; e.sp[c] += e.pl[c]; if (e.pl[c] === 1) e.nv[c]++; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] > e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Places de départ : coéquipiers voisins (par équipe, puis par numéro).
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
      niv: niv, mo: mo, n: n, nc: n, nt: nt, rot: 0, om: niv ? L.m : TOUT,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      dur: DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, pa: 0,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), hd: z8(0), ja: z8(0), jt: z8(0),
      sg: z8(0), to: z8(-1), ss: z8(0), dl: z8(0), pr: z8(0), mt: z8(-1), tl: z8(0), bt: z8(0),
      cu: z8(0), tb: z8(0), fl: z8(0), br: z8(0), mu: z8(0), kc: z8(-100), kt: z8(-100),
      ar: z8(0), ax: z8(0), pl: z8(0), no: z8(0),
      pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      nch: z8(0), sp: z8(0), nv: z8(0), nu: z8(0), ntp: z8(0),
      rk: z8(0), re: z8(0), rq: z8(0), rp0: z8(0), rpr: z8(0), rbk: z8(0), rbs: z8(0), rjx: z8(0), rjy: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    e.rot = alea(n);
    // Circuits des manches : la carrière impose le sien ; en ligne, trois circuits différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le bolide 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des pilotes : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  // [1, x, y] : la direction tenue (x vers la droite, y vers le bas de l'écran ; 0, 0 : tout droit).
  function ordre(e, camp, o) {
    if (o[0] === 1) {
      if (e.ar[camp]) return;
      if (o[1] || o[2]) { e.jt[camp] = 1; e.ja[camp] = angleDe(o[1], o[2]); } else e.jt[camp] = 0;
    } else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e);
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      course(e, k);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Chocs d'une équipe (toutes manches) : départage les égalités.
  function chocsEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.nch[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis somme des places de toutes les manches, puis chocs) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] < e.tt[u] ? 1 : -1;
    var a = chocsEquipe(e, t), b = chocsEquipe(e, u);
    return a === b ? 0 : a < b ? 1 : -1;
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
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'temps' };
  }
