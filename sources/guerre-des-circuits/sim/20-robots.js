  /* Guerre des Circuits — simulation, partie 3 : les robots pilotes.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort). Il découpe le circuit en carrés de
     4 × 4 cellules et donne à chacun une valeur : le cuivre nu vaut un peu, la trace d'une autre équipe un peu
     plus (la recouvrir lui en retire), la sienne rien ; il divise par la distance. Il compare avec les
     processeurs prêts (leur réseau à reprendre, et la seconde à attendre dessus) et les surtensions. Les plus
     faibles hésitent entre plusieurs bonnes idées et oublient les processeurs ; les plus forts évitent la bande
     annoncée d'un balayage. Il laisse à ses coéquipiers la zone, le processeur ou la surtension qu'ils visent
     déjà. Il contourne les composants par le plus court chemin sur la grille. Sa mémoire
     (e.rk, e.rq, e.rs, e.rex, e.rey, e.rwx, e.rwy, e.rsx, e.rsy) est dans l'état : tous les appareils le font
     jouer pareil. */

  // --- Chemins ---------------------------------------------------------------------------------------
  var DIST = new Int32Array(48 * 48), FILE = new Int32Array(48 * 48);
  function centre(e, i) { return (2 * i - e.G + 1) * (CELL >> 1); }
  function caseDe(e, v) { var i = Math.floor((v + e.HS) / CELL); return i < 0 ? 0 : i >= e.G ? e.G - 1 : i; }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher de composant (un drone un peu aminci) ?
  function vue(pl, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 200) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(pl, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), PR - 40)) return false;
    return true;
  }
  // Distances (en cases, quatre voisins) depuis la case du but, jusqu'à atteindre la case « depuis ».
  // La case du but et celle de départ comptent même si un composant les touche.
  function distances(pl, but, depuis) {
    var n = pl.G, l = pl.nav, N = n * n, tete = 0, queue = 0;
    for (var i = 0; i < N; i++) DIST[i] = -1;
    DIST[but] = 0; FILE[queue++] = but;
    while (tete < queue && DIST[depuis] < 0) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n, du = DIST[u] + 1;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = uy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (DIST[v] >= 0 || (!l[v] && v !== depuis)) continue;
        DIST[v] = du; FILE[queue++] = v;
      }
    }
    return DIST[depuis] >= 0;
  }
  // Prochaine étape de c vers (tx, ty) : le but lui-même s'il est en vue ; sinon, sur le plus court chemin de
  // la grille, la case la plus lointaine que l'on voit d'ici (le chemin est ainsi tendu, sans zigzag).
  function etape(e, pl, c, tx, ty) {
    var x = e.px[c], y = e.py[c];
    if (vue(pl, x, y, tx, ty)) return [tx, ty];
    var n = e.G, moi = caseDe(e, y) * n + caseDe(e, x);
    if (!distances(pl, caseDe(e, ty) * n + caseDe(e, tx), moi)) return [tx, ty];
    var cur = moi, px0 = tx, py0 = ty, wx = 0, wy = 0, vu = false;
    for (var p = 0; p < 24 && DIST[cur] > 0; p++) {
      var cx = cur % n, cy = (cur - cx) / n, suite = -1, mieux = 0;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = cx + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = cy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n || DIST[vy * n + vx] !== DIST[cur] - 1) continue;
        var ax = centre(e, vx) - tx, ay = centre(e, vy) - ty, d2 = ax * ax + ay * ay;
        if (suite < 0 || d2 < mieux) { suite = vy * n + vx; mieux = d2; }
      }
      if (suite < 0) break;
      cur = suite;
      var qx = cur % n, px = DIST[cur] === 0 ? tx : centre(e, qx), py = DIST[cur] === 0 ? ty : centre(e, (cur - qx) / n);
      if (!p) { px0 = px; py0 = py; }
      if (vue(pl, x, y, px, py)) { wx = px; wy = py; vu = true; } else if (vu) break;
    }
    return vu ? [wx, wy] : [px0, py0];
  }
  // Direction (× 100) vers le point (tx, ty), ralentie tout près du but final.
  function diriger(e, c, tx, ty, final) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 140) return [0, 0];
    var mag = !final || d >= 600 ? 100 : Math.max(35, Math.trunc(d * 100 / 600));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }

  // --- Idées ---------------------------------------------------------------------------------------------
  // Les « err + 1 » meilleures idées, de la meilleure à la moins bonne : [score, x, y, processeur ou −1].
  var IDEES = [];
  function proposer(N, s, x, y, q) {
    if (s <= 0) return;
    var i = IDEES.length;
    while (i > 0 && IDEES[i - 1][0] < s) i--;
    if (i >= N) return;
    IDEES.splice(i, 0, [s, x, y, q]);
    if (IDEES.length > N) IDEES.length = N;
  }
  function bandeAnnoncee(e) { return e.bo >= 0; }

  // Coéquipiers : deux alliés ne vont pas peindre la même zone. Un carré dont la meilleure cellule est à moins
  // de ZONE_CIBLE cellules de la cible d'un coéquipier robot vaut huit fois moins ; à moins de ZONE_ALLIE
  // cellules d'un coéquipier (robot ou joueur), deux fois moins. Un processeur ou une surtension qu'un
  // coéquipier vise déjà (ou un processeur sur lequel il est posé) est laissé.
  var ZONE_CIBLE = 7, ZONE_ALLIE = 5;
  var ALLIES = new Int32Array(8 * 5);   // par coéquipier : case (i, j), case de la cible (i, j), numéro
  // Le camp b est-il un robot qui a déjà choisi une idée dans cette manche ?
  function robotEn(e, b) { return !!e.ctl && e.ctl[b] > 0 && e.rk[b] > 0; }
  function allies(e, c) {
    var nA = 0, mt = e.eq[c];
    for (var b = 0; b < e.nc; b++) {
      if (b === c || !e.ac[b] || e.eq[b] !== mt) continue;
      var robot = robotEn(e, b), o = nA * 5;
      ALLIES[o] = caseDe(e, e.px[b]); ALLIES[o + 1] = caseDe(e, e.py[b]);
      ALLIES[o + 2] = robot && e.rq[b] < 0 ? caseDe(e, e.rex[b]) : -99;
      ALLIES[o + 3] = robot && e.rq[b] < 0 ? caseDe(e, e.rey[b]) : -99;
      ALLIES[o + 4] = b;
      nA++;
    }
    return nA;
  }

  function penser(e, c, F, alea, k) {
    var pl = plateauDe(e), G = e.G, mt = e.eq[c], x = e.px[c], y = e.py[c], ci = caseDe(e, x), cj = caseDe(e, y), p, d;
    // En train de pirater un processeur prêt : il reste dessus.
    var q = e.rq[c];
    if (q >= 0) {
      if (k >= e.xr[q] && surSocle(pl.procs[q], x, y)) return;
      e.rq[c] = -1;
    }
    var N = F.err + 1, R = 4, RG = G / R, enemi = 20 + Math.trunc(F.vol / 5), bande = F.fuit && bandeAnnoncee(e);
    var nA = allies(e, c), a, o;
    IDEES.length = 0;
    // Carrés de 4 × 4 cellules : valeur de ce qu'il reste à peindre, divisée par la distance.
    for (var rj = 0; rj < RG; rj++) for (var ri = 0; ri < RG; ri++) {
      var val = 0, bi = -1, bd = 1e9;
      for (var j = rj * R; j < rj * R + R; j++) for (var i = ri * R; i < ri * R + R; i++) {
        var n = j * G + i, v = e.g[n], w;
        if (v < 0) continue;
        w = v === 0 ? 20 : e.eq[v - 1] === mt ? 0 : enemi;
        if (!w) continue;
        if (bande && dansBande(e, i, j)) w = F.fuit > 1 ? 0 : w >> 2;
        val += w;
        if (w && pl.nav[n]) { var di = i - ci, dj = j - cj, dd = di * di + dj * dj; if (dd < bd) { bd = dd; bi = n; } }
      }
      if (bi < 0 || !val) continue;
      for (a = 0, o = 0; a < nA; a++, o += 5) {
        var qi = bi % G, qj = (bi - qi) / G;
        if (abs(qi - ALLIES[o + 2]) < ZONE_CIBLE && abs(qj - ALLIES[o + 3]) < ZONE_CIBLE) val >>= 3;
        if (abs(qi - ALLIES[o]) < ZONE_ALLIE && abs(qj - ALLIES[o + 1]) < ZONE_ALLIE) val >>= 1;
      }
      if (!val) continue;
      d = TR.racineEntiere(bd);
      proposer(N, Math.trunc(val * 100 / (d + 5)), centre(e, bi % G), centre(e, (bi - bi % G) / G), -1);
    }
    // Processeurs prêts quand il y arrivera : le réseau à reprendre (une cellule vaut plus qu'une cellule peinte
    // à la main : elle vient d'un coup), moins la seconde à attendre dessus ; il laisse celui qu'un autre va prendre.
    if ((e.fl & F_PROC) && F.proc) {
      for (p = 0; p < pl.procs.length; p++) {
        var pr = pl.procs[p], ex = pr.x - x, ey = pr.y - y;
        d = Math.trunc(TR.racineEntiere(ex * ex + ey * ey) / CELL);
        if (F.proc < 2 && d > 10) continue;
        if (k + d * 3 < e.xr[p]) continue;
        // Un coéquipier y va déjà, ou il est posé dessus : il le lui laisse.
        var pris = false;
        for (a = 0, o = 0; a < nA && !pris; a++, o += 5) { var ab = ALLIES[o + 4]; if ((robotEn(e, ab) && e.rq[ab] === p) || e.xk[p * CAMPS + ab] > 0) pris = true; }
        if (pris) continue;
        var reste = 0, net = pr.net;
        for (var z = 0; z < net.length; z++) { var vz = e.g[net[z]]; if (vz === 0 || (vz > 0 && e.eq[vz - 1] !== mt)) reste++; }
        if (reste < 12) continue;
        var s = Math.trunc(reste * 30 * 100 / (d + 12));
        // Un adversaire déjà posé dessus, ou plus près : il a de l'avance.
        for (var b = 0; b < e.nc; b++) {
          if (!e.ac[b] || e.eq[b] === mt) continue;
          var bx = pr.x - e.px[b], by = pr.y - e.py[b];
          if (e.xk[p * CAMPS + b] > 0 || bx * bx + by * by < ex * ex + ey * ey) { s = s >> 1; break; }
        }
        proposer(N, s, pr.x, pr.y, p);
      }
    }
    // Surtensions.
    if ((e.fl & F_SURT) && F.surt) {
      for (var t = 0; t < e.sp.length; t++) {
        if (!e.sp[t]) continue;
        var sx = e.sx[t] - x, sy = e.sy[t] - y;
        d = Math.trunc(TR.racineEntiere(sx * sx + sy * sy) / CELL);
        if (F.surt < 2 && d > 8) continue;
        var vise = false;
        for (a = 0, o = 0; a < nA && !vise; a++, o += 5) { var as = ALLIES[o + 4]; if (robotEn(e, as) && e.rex[as] === e.sx[t] && e.rey[as] === e.sy[t]) vise = true; }
        if (vise) continue;
        proposer(N, Math.trunc(2400 * 100 / (d + 5)), e.sx[t], e.sy[t], -2);
      }
    }
    var idee = IDEES.length ? IDEES[N > 1 ? alea(IDEES.length) : 0] : null;
    if (!idee) {
      // Plus rien à peindre près de lui : une cellule au hasard.
      var m = alea(G * G);
      idee = [0, centre(e, m % G), centre(e, (m - m % G) / G), -1];
    }
    e.rex[c] = idee[1]; e.rey[c] = idee[2]; e.rq[c] = idee[3] >= 0 ? idee[3] : -1;
    var wp = etape(e, pl, c, idee[1], idee[2]);
    e.rwx[c] = wp[0]; e.rwy[c] = wp[1];
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3], pl = plateauDe(e);
    // Coincé (il n'avance plus sans le vouloir) : il change d'idée.
    if (k >= e.rs[c]) {
      var mx = e.px[c] - e.rsx[c], my = e.py[c] - e.rsy[c];
      var pose = e.rq[c] >= 0 && surSocle(pl.procs[e.rq[c]], e.px[c], e.py[c]);
      if (e.rs[c] && !pose && mx * mx + my * my < 300 * 300) {
        var m = alea(e.G * e.G);
        e.rq[c] = -1;
        e.rex[c] = centre(e, m % e.G); e.rey[c] = centre(e, (m - m % e.G) / e.G);
        var w0 = etape(e, pl, c, e.rex[c], e.rey[c]);
        e.rwx[c] = w0[0]; e.rwy[c] = w0[1]; e.rk[c] = k + 30;
      }
      e.rs[c] = k + 30; e.rsx[c] = e.px[c]; e.rsy[c] = e.py[c];
    }
    // Arrivé à son but (sauf s'il attend sur un processeur) : il réfléchit tout de suite.
    var bx = e.rex[c] - e.px[c], by = e.rey[c] - e.py[c];
    if (e.rq[c] < 0 && bx * bx + by * by < 300 * 300) e.rk[c] = k;
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var final = e.rwx[c] === e.rex[c] && e.rwy[c] === e.rey[c];
    if (!final) {
      // En route vers une étape : arrivé près d'elle, la suivante.
      var ax = e.rwx[c] - e.px[c], ay = e.rwy[c] - e.py[c];
      if (ax * ax + ay * ay < 500 * 500) {
        var w = etape(e, pl, c, e.rex[c], e.rey[c]);
        e.rwx[c] = w[0]; e.rwy[c] = w[1]; final = w[0] === e.rex[c] && w[1] === e.rey[c];
      }
    }
    var j = diriger(e, c, e.rwx[c], e.rwy[c], final && e.rq[c] >= 0);
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    return ordres;
  }
