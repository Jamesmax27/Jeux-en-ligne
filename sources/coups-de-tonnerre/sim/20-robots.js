
  /* Coups de Tonnerre — simulation, partie 3 : les robots.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort) :
       - il choisit un adversaire à pousser (de préférence près du vide) et une place d'où le viser dans
         l'une des huit directions de tir, bien à l'abri sur le nuage, de façon que la boule l'envoie vers le bord ;
       - il y va par les cases sûres, en contournant les trous et les pierres de foudre ; il charge en
         approchant et tire quand la cible est dans sa ligne (les faibles tirent mal alignés, peu chargés) ;
       - sa case va se dissiper (les forts le voient venir, les faibles réagissent quand elle clignote) : il
         file vers le plus profond du nuage ; les plus forts s'écartent des boules qui arrivent.
     Les tirs ne partent que dans les huit directions des joueurs (croix de flèches). Sa mémoire (e.rk, e.rc,
     e.rex, e.rey, e.rwx, e.rwy, e.rq, e.rlx, e.rly) est dans l'état : tous les appareils le font jouer pareil. */

  // Direction de tir m (0 à 7) : les huit du monde, tournées d'un seizième de tour à 8 (comme les joueurs).
  function dirX(e, m) { return TR.cosinus(8 * m + e.dof); }
  function dirY(e, m) { return TR.sinus(8 * m + e.dof); }
  // La direction permise la plus proche du vecteur (vx, vy).
  function dirProche(e, vx, vy) {
    var m0 = 0, mieux = -1e15;
    for (var m = 0; m < 8; m++) { var p = vx * dirX(e, m) + vy * dirY(e, m); if (p > mieux) { mieux = p; m0 = m; } }
    return m0;
  }

  // --- Carte de profondeur ---------------------------------------------------------------------------
  // Pour un nuage après « hs » étapes dissipées : la profondeur de chaque case sûre (nombre de cases jusqu'au
  // vide le plus proche, 1 au bord) et les cases où l'on peut marcher (sûres, sans pierre). Ne dépend que de
  // la forme, de hs et de l'ordre des morceaux du cœur : calculée une fois et gardée hors de l'état.
  var PROF = {}, NPROF = 0, FILE = new Int32Array(256), DIST = new Int32Array(256);
  function profondeurs(e, hs) {
    var f = formeDe(e), cle = e.ca + ':' + e.HC + ':' + hs + (hs > e.nr ? ':' + e.po.join('') : ''), P = PROF[cle];
    if (P) return P;
    if (++NPROF > 300) { PROF = {}; NPROF = 1; }
    var H = f.H, n = f.n, N = n * n, d = new Int8Array(N), w = new Uint8Array(N), tete = 0, queue = 0, i, j, id;
    // Le vide d'abord (profondeur 0), puis le bord de la grille (1) : la file reste rangée par profondeur.
    for (j = -H; j <= H; j++) for (i = -H; i <= H; i++) {
      id = (j + H) * n + (i + H);
      if (!solideA(e, f, i, j, hs)) { d[id] = 0; FILE[queue++] = id; } else d[id] = -1;
    }
    for (j = -H; j <= H; j++) for (i = -H; i <= H; i++) {
      id = (j + H) * n + (i + H);
      if (d[id] < 0 && (i === -H || i === H || j === -H || j === H)) { d[id] = 1; FILE[queue++] = id; }
    }
    while (tete < queue) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = uy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (d[v] >= 0) continue;
        d[v] = d[u] + 1; FILE[queue++] = v;
      }
    }
    for (id = 0; id < N; id++) w[id] = d[id] > 0 ? 1 : 0;
    for (i = 0; i < f.ob.length; i += 4) if (hs <= f.RM - f.ob[i + 3]) w[(caseDe(f.ob[i + 1]) + H) * n + caseDe(f.ob[i]) + H] = 0;
    return (PROF[cle] = { H: H, n: n, d: d, w: w });
  }
  function idCase(P, x, y) { var i = caseDe(x), j = caseDe(y); return i < -P.H || i > P.H || j < -P.H || j > P.H ? -1 : (j + P.H) * P.n + i + P.H; }
  function profA(P, x, y) { var id = idCase(P, x, y); return id < 0 ? 0 : P.d[id]; }
  function marcheA(P, x, y) { var id = idCase(P, x, y); return id >= 0 && P.w[id] === 1; }
  // La carte que voit le robot : l'étape qui va se dissiper compte déjà comme du vide quand il la voit venir
  // (les forts un peu avant qu'elle clignote, les faibles un moment après).
  function carte(e, F, k) {
    var voit = e.hs < e.ns && k >= e.tr - CLIGNE - (F.prevoit ? 30 : -(F.d >> 1));
    return profondeurs(e, voit ? e.hs + 1 : e.hs);
  }

  // --- Chemins ---------------------------------------------------------------------------------------
  // Distances (en cases, quatre voisins, cases où l'on marche) depuis la case du but jusqu'à la case « depuis ».
  function chemin(P, but, depuis) {
    var n = P.n, N = n * n, tete = 0, queue = 0;
    for (var i = 0; i < N; i++) DIST[i] = -1;
    DIST[but] = 0; FILE[queue++] = but;
    while (tete < queue && DIST[depuis] < 0) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n, du = DIST[u] + 1;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = uy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (DIST[v] >= 0 || (!P.w[v] && v !== depuis)) continue;
        DIST[v] = du; FILE[queue++] = v;
      }
    }
    return DIST[depuis] >= 0;
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) en ne passant que sur des cases où l'on marche, avec une
  // marge de 250 unités de chaque côté (un pont d'une case se suit par son milieu) ?
  function vueSure(P, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, l = TR.racineEntiere(dx * dx + dy * dy), n = Math.trunc(l / 250) + 1;
    var ox = l ? Math.trunc(-dy * 250 / l) : 0, oy = l ? Math.trunc(dx * 250 / l) : 0;
    for (var s = 1; s <= n; s++) {
      var x = x0 + Math.trunc(dx * s / n), y = y0 + Math.trunc(dy * s / n);
      if (!marcheA(P, x, y) || !marcheA(P, x + ox, y + oy) || !marcheA(P, x - ox, y - oy)) return false;
    }
    return true;
  }
  // Prochaine étape de c vers (tx, ty) : le but s'il est en vue ; sinon, sur le plus court chemin des cases
  // sûres, la case la plus lointaine que l'on voit d'ici.
  function etape(e, P, c, tx, ty, alea) {
    var x = e.px[c], y = e.py[c];
    if (vueSure(P, x, y, tx, ty)) return [tx, ty];
    var but = idCase(P, tx, ty), moi = idCase(P, x, y), n = P.n, H = P.H;
    if (but < 0 || moi < 0 || !chemin(P, but, moi)) return [tx, ty];
    var cur = moi, px0 = tx, py0 = ty, wx = 0, wy = 0, vu = false;
    for (var p = 0; p < 30 && DIST[cur] > 0; p++) {
      var cx = cur % n, cy = (cur - cx) / n, suite = -1, mieux = 0;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = cx + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = cy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n || DIST[vy * n + vx] !== DIST[cur] - 1) continue;
        var ax = (vx - H) * CASE - tx, ay = (vy - H) * CASE - ty, d2 = ax * ax + ay * ay;
        if (suite < 0 || d2 < mieux || (d2 === mieux && alea(2))) { suite = vy * n + vx; mieux = d2; }
      }
      if (suite < 0) break;
      cur = suite;
      var qx = cur % n, px = DIST[cur] === 0 ? tx : (qx - H) * CASE, py = DIST[cur] === 0 ? ty : ((cur - qx) / n - H) * CASE;
      if (!p) { px0 = px; py0 = py; }
      if (vueSure(P, x, y, px, py)) { wx = px; wy = py; vu = true; } else if (vu) break;
    }
    return vu ? [wx, wy] : [px0, py0];
  }
  // Direction (× 100) vers le point (tx, ty), ralentie tout près du but final.
  function diriger(e, c, tx, ty, final) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 120) return [0, 0];
    var mag = !final || d >= 500 ? 100 : Math.max(35, Math.trunc(d * 100 / 500));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }
  // Fuite : vers la case la plus profonde à trois cases au plus (la plus proche à égalité).
  function fuite(e, P, x, y, alea) {
    var ci = caseDe(x), cj = caseDe(y), bi = 0, bj = 0, best = -1e9;
    for (var j = cj - 3; j <= cj + 3; j++) for (var i = ci - 3; i <= ci + 3; i++) {
      var id = i < -P.H || i > P.H || j < -P.H || j > P.H ? -1 : (j + P.H) * P.n + i + P.H;
      if (id < 0 || !P.w[id]) continue;
      var dx = i * CASE - x, dy = j * CASE - y, s = (P.d[id] > 3 ? 3 : P.d[id]) * 4000 - TR.racineEntiere(dx * dx + dy * dy) + alea(100);
      if (s > best) { best = s; bi = i * CASE; bj = j * CASE; }
    }
    if (best === -1e9) { bi = 0; bj = 0; }
    var ex = bi - x, ey = bj - y, l = TR.racineEntiere(ex * ex + ey * ey);
    return l < 60 ? [0, 0] : [Math.trunc(ex * 100 / l), Math.trunc(ey * 100 / l)];
  }

  // Combien de pas de 500 unités, depuis (x, y) dans la direction m, avant le vide (11 : pas de vide en vue).
  function versLeVide(e, P, x, y, m) {
    var ux = dirX(e, m), uy = dirY(e, m);
    for (var s = 0; s <= 10; s++) if (profA(P, x + Math.trunc(ux * s * 500 / 1024), y + Math.trunc(uy * s * 500 / 1024)) === 0) return s;
    return 11;
  }
  // Une pierre de foudre se trouve-t-elle sur le segment (x0, y0) → (x1, y1) ?
  function pierreEntre(e, x0, y0, x1, y1) {
    var f = formeDe(e), ob = f.ob, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1;
    for (var i = 0; i < ob.length; i += 4) {
      if (!pierreLa(e, f, i)) continue;
      var t = Math.trunc(((ob[i] - x0) * dx + (ob[i + 1] - y0) * dy) * 1024 / l2);
      if (t < 0) t = 0; else if (t > 1024) t = 1024;
      var px = x0 + Math.trunc(dx * t / 1024) - ob[i], py = y0 + Math.trunc(dy * t / 1024) - ob[i + 1], m = ob[i + 2] + 250;
      if (px * px + py * py < m * m) return true;
    }
    return false;
  }

  // Valeur de la poussée de chaque adversaire dans chaque direction (cases avant le vide), pour une décision.
  var PV = new Int32Array(64), CX = new Int32Array(8), CY = new Int32Array(8);
  function penser(e, c, F, alea, k) {
    var P = carte(e, F, k), x = e.px[c], y = e.py[c], b, m, attaque = alea(100) < F.ose;
    for (b = 0; b < e.nc; b++) {
      var vise = attaque && debout(e, b) && e.eq[b] !== e.eq[c];
      CX[b] = e.px[b] + e.vx[b] * F.avance; CY[b] = e.py[b] + e.vy[b] * F.avance;
      for (m = 0; m < 8; m++) PV[b * 8 + m] = vise ? 11 - versLeVide(e, P, CX[b], CY[b], m) : -1;
    }
    // La meilleure case : profonde (à l'abri), pas trop loin, et (à l'attaque) d'où un adversaire est dans
    // l'une des huit directions de tir, poussé vers le vide.
    var meilleur = -1e12, gx = x, gy = y, cible = -1;
    for (var id = 0; id < P.n * P.n; id++) {
      if (!P.w[id]) continue;
      var sx = (id % P.n - P.H) * CASE, sy = (Math.trunc(id / P.n) - P.H) * CASE, ax = sx - x, ay = sy - y, dp = P.d[id];
      var s = (dp > 5 ? 5 : dp) * F.abri - Math.trunc(TR.racineEntiere(ax * ax + ay * ay) / 10), bonus = 0, qui = -1;
      if (dp < F.prud) s -= F.abri;
      if (attaque) for (b = 0; b < e.nc; b++) {
        if (PV[b * 8] < 0) continue;
        var vx = CX[b] - sx, vy = CY[b] - sy;
        m = dirProche(e, vx, vy);
        var ux = dirX(e, m), uy = dirY(e, m), along = Math.trunc((vx * ux + vy * uy) / 1024), perp = abs(Math.trunc((vx * uy - vy * ux) / 1024));
        if (along < 1200 || along > F.portee || perp > 500) continue;
        if (F.prevoit && pierreEntre(e, sx, sy, CX[b], CY[b])) continue;
        var v = PV[b * 8 + m] * F.pousse - Math.trunc(along / 40);
        if (v > bonus) { bonus = v; qui = b; }
      }
      s += bonus + alea(40);
      if (s > meilleur) { meilleur = s; gx = sx; gy = sy; cible = qui; }
    }
    // Sans place d'attaque, il vise quand même l'adversaire le plus proche, s'il passe dans sa ligne.
    if (cible < 0) {
      var d0 = 1e15;
      for (b = 0; b < e.nc; b++) {
        if (!debout(e, b) || e.eq[b] === e.eq[c]) continue;
        var qx = e.px[b] - x, qy = e.py[b] - y, q2 = qx * qx + qy * qy;
        if (q2 < d0) { d0 = q2; cible = b; }
      }
    }
    if (F.err) { gx += alea(2 * F.err + 1) - F.err; gy += alea(2 * F.err + 1) - F.err; }
    if (!marcheA(P, gx, gy)) { gx = caseDe(gx) * CASE; gy = caseDe(gy) * CASE; }
    e.rex[c] = gx; e.rey[c] = gy; e.rc[c] = cible;
    var q = F.q + alea(F.qv + 1);
    e.rq[c] = q > CHARGE_MAX ? CHARGE_MAX : q;
    if (e.rs[c] < k) { var w = etape(e, P, c, gx, gy, alea); e.rwx[c] = w[0]; e.rwy[c] = w[1]; }
  }

  // Coincé (il n'avance plus alors que son but est loin, sans charger ni être emporté) : regardé toutes les
  // secondes ; il fait alors un pas vers une case voisine au hasard.
  function coince(e, c, P, alea, k) {
    var x = e.px[c], y = e.py[c], mx = x - e.rlx[c], my = y - e.rly[c], bx = e.rex[c] - x, by = e.rey[c] - y;
    if (!emporte(e, c, k) && !e.tn[c] && e.rs[c] < k && mx * mx + my * my < 200 * 200 && bx * bx + by * by > 900 * 900) {
      e.rs[c] = k + 16;
      var ci = caseDe(x), cj = caseDe(y), l = [];
      for (var v = 0; v < 8; v++) {
        var vi = ci + [1, -1, 0, 0, 1, 1, -1, -1][v], vj = cj + [0, 0, 1, -1, 1, -1, 1, -1][v];
        if (marcheA(P, vi * CASE, vj * CASE)) l.push(vi * CASE, vj * CASE);
      }
      if (l.length) { var r = alea(l.length >> 1); e.rwx[c] = l[2 * r]; e.rwy[c] = l[2 * r + 1]; }
    }
    e.rlx[c] = x; e.rly[c] = y;
  }

  // Une boule adverse arrive sur c ? Pas de côté (× 100) vers une case sûre, ou null.
  function esquive(e, c, F, P) {
    var x = e.px[c], y = e.py[c];
    for (var i = 0; i < e.bx.length; i++) {
      var a = e.bc[i];
      if (e.eq[a] === e.eq[c] || (F.esq < 2 && e.bq[i] < 10)) continue;
      var wx = x - e.bx[i], wy = y - e.by[i], ux = e.bux[i], uy = e.buy[i];
      var along = Math.trunc((wx * ux + wy * uy) / 1024);
      if (along <= 0 || along > BV * 9) continue;
      var perp = Math.trunc((wx * uy - wy * ux) / 1024);
      if (abs(perp) > rayonBoule(e.bq[i]) + PR + 120) continue;
      var sg = perp >= 0 ? 1 : -1;
      for (var essai = 0; essai < 2; essai++, sg = -sg) {
        var nx = sg * uy, ny = -sg * ux;
        if (profA(P, x + Math.trunc(nx * 900 / 1024), y + Math.trunc(ny * 900 / 1024)) >= 1) return [Math.trunc(nx * 100 / 1024), Math.trunc(ny * 100 / 1024)];
      }
      return null;
    }
    return null;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || !debout(e, c)) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var P = carte(e, F, k), x = e.px[c], y = e.py[c], j;
    if ((k + c * 7) % 20 === 0) coince(e, c, P, alea, k);
    if (profA(P, x, y) === 0) j = fuite(e, P, x, y, alea);
    else {
      var final = e.rwx[c] === e.rex[c] && e.rwy[c] === e.rey[c];
      if (!final && e.rs[c] < k) {
        var ax = e.rwx[c] - x, ay = e.rwy[c] - y;
        if (ax * ax + ay * ay < 500 * 500) {
          var w = etape(e, P, c, e.rex[c], e.rey[c], alea);
          e.rwx[c] = w[0]; e.rwy[c] = w[1]; final = w[0] === e.rex[c] && w[1] === e.rey[c];
        }
      }
      j = diriger(e, c, e.rwx[c], e.rwy[c], final);
      if (F.esq) { var s = esquive(e, c, F, P); if (s) j = s; }
    }
    // Tir : il charge en approchant, et lâche quand la cible passe dans l'une des huit directions.
    var b = e.rc[c], appui = false, tire = false, fx = 0, fy = 0;
    if (b >= 0 && (!debout(e, b) || e.eq[b] === e.eq[c])) { e.rc[c] = -1; e.rk[c] = k; b = -1; }
    if (b >= 0) {
      var tx = e.px[b] + Math.trunc(e.vx[b] * F.avance / 2) - x, ty = e.py[b] + Math.trunc(e.vy[b] * F.avance / 2) - y;
      var d = TR.racineEntiere(tx * tx + ty * ty);
      if (!e.tn[c]) { if (k + 4 >= e.cr[c] && d < F.portee + 1200) appui = true; }
      else if (k >= e.tn[c]) {
        var q = k - e.tn[c], m = dirProche(e, tx, ty), ux = dirX(e, m), uy = dirY(e, m);
        var along = Math.trunc((tx * ux + ty * uy) / 1024), perp = abs(Math.trunc((tx * uy - ty * ux) / 1024));
        if (along > 0 && along < F.portee && perp < F.tol && (q >= e.rq[c] || q >= CHARGE_MAX - 2) &&
          !(F.prevoit && pierreEntre(e, x, y, e.px[b], e.py[b]))) {
          tire = true; fx = Math.trunc(ux * 100 / 1024); fy = Math.trunc(uy * 100 / 1024);
        }
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (tire) { ordres.push([1, fx, fy]); ordres.push([3]); }
    else if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (appui) ordres.push([2]);
    return ordres;
  }
