
  /* Pare-Chocs et Confettis — simulation, partie 3 : les robots pilotes.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort) :
       - il a des tirs : il choisit l'adversaire le plus facile à mettre dans l'axe et le poursuit, en visant
         un peu devant lui ; il tire quand l'aide à la visée le trouve (les faibles tirent aussi de travers) ;
       - il n'a rien : il file vers le bonus le plus proche (les malins laissent celui qu'un adversaire va
         prendre avant eux) ; avec un bouclier, il patrouille près des places de bonus.
     Il contourne les obstacles par le plus court chemin sur une grille de la piste. Une auto avance toujours :
     quand le but est dans son cercle de braquage, il va tout droit pour prendre de l'élan, puis tourne.
     Sa mémoire (e.rk, e.rc, e.rex, e.rey, e.rwx, e.rwy) est dans l'état : tous les
     appareils le font jouer pareil. */

  var R_TOUR = 850;                  // rayon de braquage dans un virage serré (≈ 140 × 1 024 / (28 × 2π))

  // --- Chemins ---------------------------------------------------------------------------------------
  // La piste vue comme une grille de cases de CASE unités, une case au centre (nombre impair de cases : la
  // grille est symétrique comme la piste). Une case est libre quand une auto tient en son centre. Elle ne
  // dépend que de la piste et de sa taille : calculée une fois, gardée hors de l'état sous la clé
  // « piste:demi-côté », comme une table (deux parties dans la même mémoire ne se mélangent pas).
  var CASE = 400, GRILLES = {}, DIST = new Int32Array(4096), FILE = new Int32Array(4096);
  function grille(e) {
    var cle = e.ca + ':' + e.HS, g = GRILLES[cle];
    if (g) return g;
    var m = Math.trunc(e.HS / CASE), n = 2 * m + 1, l = new Uint8Array(n * n);
    g = { n: n, m: m, l: l };
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) l[j * n + i] = libre(e, (i - m) * CASE, (j - m) * CASE, PR - 80) ? 1 : 0;
    return (GRILLES[cle] = g);
  }
  function centreCase(g, i) { return (i - g.m) * CASE; }
  function caseDe(g, v) {
    var i = v >= 0 ? Math.trunc((v + (CASE >> 1)) / CASE) : -Math.trunc((-v + (CASE >> 1)) / CASE);
    i += g.m;
    return i < 0 ? 0 : i >= g.n ? g.n - 1 : i;
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher d'obstacle (une auto un peu amincie) ?
  function vue(e, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 300) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), PR - 60)) return false;
    return true;
  }
  // Une boule tirée de (x0, y0) vers (x1, y1) passe-t-elle sans éclater sur un obstacle ?
  function vueTir(e, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 300) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), QR)) return false;
    return true;
  }
  // Distances (en cases, quatre voisins) depuis la case du but, jusqu'à atteindre la case « depuis ».
  function distances(g, but, depuis) {
    var n = g.n, l = g.l, N = n * n, tete = 0, queue = 0;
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
  // la grille, la case la plus lointaine que l'on voit d'ici (le chemin est tendu, sans zigzag).
  function etape(e, c, tx, ty) {
    var x = e.px[c], y = e.py[c];
    if (vue(e, x, y, tx, ty)) return [tx, ty];
    var g = grille(e), n = g.n, moi = caseDe(g, y) * n + caseDe(g, x);
    if (!distances(g, caseDe(g, ty) * n + caseDe(g, tx), moi)) return [tx, ty];
    var cur = moi, px0 = tx, py0 = ty, wx = 0, wy = 0, vu = false;
    for (var p = 0; p < 30 && DIST[cur] > 0; p++) {
      var cx = cur % n, cy = (cur - cx) / n, suite = -1, mieux = 0;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = cx + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = cy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n || DIST[vy * n + vx] !== DIST[cur] - 1) continue;
        var ax = centreCase(g, vx) - tx, ay = centreCase(g, vy) - ty, d2 = ax * ax + ay * ay;
        if (suite < 0 || d2 < mieux) { suite = vy * n + vx; mieux = d2; }
      }
      if (suite < 0) break;
      cur = suite;
      var qx = cur % n, px = DIST[cur] === 0 ? tx : centreCase(g, qx), py = DIST[cur] === 0 ? ty : centreCase(g, (cur - qx) / n);
      if (!p) { px0 = px; py0 = py; }
      if (vue(e, x, y, px, py)) { wx = px; wy = py; vu = true; } else if (vu) break;
    }
    return vu ? [wx, wy] : [px0, py0];
  }
  // Direction (× 100) vers le point (tx, ty). Quand il est dans le cercle de braquage (on tournerait autour sans
  // l'atteindre), tout droit pour prendre de l'élan.
  function diriger(e, c, tx, ty) {
    var x = e.px[c], y = e.py[c], dx = tx - x, dy = ty - y, d = TR.racineEntiere(dx * dx + dy * dy);
    var V = vecteur(e.hd[c]), ux = V.x, uy = V.y;
    if (d < 150) return [Math.trunc(ux * 100 / 1024), Math.trunc(uy * 100 / 1024)];
    if (d < 2 * R_TOUR + 200) {
      var cote = ux * dy - uy * dx >= 0 ? 1 : -1;
      var ox = x - Math.trunc(cote * uy * R_TOUR / 1024), oy = y + Math.trunc(cote * ux * R_TOUR / 1024);
      var ex = tx - ox, ey = ty - oy;
      if (ex * ex + ey * ey < Math.trunc(R_TOUR * 9 / 10) * Math.trunc(R_TOUR * 9 / 10)) return [Math.trunc(ux * 100 / 1024), Math.trunc(uy * 100 / 1024)];
    }
    return [Math.trunc(dx * 100 / d), Math.trunc(dy * 100 / d)];
  }

  // Ticks à peu près nécessaires à c pour atteindre (tx, ty) : la distance, plus le temps de tourner.
  function coutTrajet(e, c, tx, ty) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
    var V = vecteur(e.hd[c]), co = Math.trunc((dx * V.x + dy * V.y) / d);   // −1024 à 1024
    return Math.trunc(d / VMAX) + Math.trunc((1024 - co) * 9 / 1024);
  }

  // À coût égal, chacun préfère ce qui est dans le sens inverse des aiguilles d'une montre autour du centre
  // (et non le plus petit numéro) : le choix tourne avec la piste, aucune place n'est avantagée.
  function departage(e, c, bx, by) { return e.px[c] * by - e.py[c] * bx > 0 ? 0 : 1; }

  // --- Décisions -------------------------------------------------------------------------------------
  function penser(e, c, F, alea, k) {
    var x = e.px[c], y = e.py[c], tx = 0, ty = 0, cible = -1, b, s, mieux = 0, err = F.err;
    if (e.mu[c] > 0) {
      // Des tirs : l'adversaire le plus facile à mettre dans l'axe.
      for (b = 0; b < e.nc; b++) {
        if (b === c || !e.ac[b] || e.eq[b] === e.eq[c]) continue;
        var cout = coutTrajet(e, c, e.px[b], e.py[b]) * 2 + departage(e, c, e.px[b], e.py[b]);
        if (tourbillon(e, b, k)) cout += 120; else if (protegee(e, b, k)) cout += 60;
        if (e.bc[b]) cout += 40;
        if (cible < 0 || cout < mieux) { cible = b; mieux = cout; }
      }
      if (cible >= 0) {
        tx = e.px[cible] + e.vx[cible] * F.avance; ty = e.py[cible] + e.vy[cible] * F.avance;
        err = Math.trunc(err / 2);
      }
    }
    if (cible < 0) {
      // Rien en main : le bonus le plus proche (s'il est à prendre bientôt).
      var libreMains = mainsLibres(e, c), choix = -1;
      for (s = 0; s < 8; s++) {
        if (!e.bk[s] || !libreMains) continue;
        var bx = e.bp[2 * s], by = e.bp[2 * s + 1], t = coutTrajet(e, c, bx, by) * 2 + departage(e, c, bx, by);
        if (F.malin) {
          // Un adversaire libre y sera bien avant moi : je le laisse.
          var avant = false;
          for (b = 0; b < e.nc && !avant; b++) {
            if (b === c || !e.ac[b] || e.eq[b] === e.eq[c] || !mainsLibres(e, b) || tourbillon(e, b, k)) continue;
            if (coutTrajet(e, b, bx, by) * 20 < t * 7) avant = true;
          }
          if (avant) t += 160;
        }
        if (choix < 0 || t < mieux) { choix = s; mieux = t; }
      }
      if (choix >= 0) { tx = e.bp[2 * choix]; ty = e.bp[2 * choix + 1]; err = Math.trunc(err / 4); cible = -1 - choix; }
      else {
        // Rien à prendre : une place de bonus, celle de son côté (la prochaine vague y viendra peut-être).
        var p = -1, md = 0;
        for (s = 0; s < 8; s++) {
          var qx = e.bp[2 * s] - x, qy = e.bp[2 * s + 1] - y, d2 = (qx * qx + qy * qy) * 2 + departage(e, c, e.bp[2 * s], e.bp[2 * s + 1]);
          if (d2 < 2 * 2500 * 2500) continue;                 // pas celle où il est déjà : il tourne autour
          if (p < 0 || d2 < md) { p = s; md = d2; }
        }
        if (p < 0) p = (c + e.vw) & 7;
        tx = e.bp[2 * p]; ty = e.bp[2 * p + 1];
        cible = -9;
      }
    }
    if (err) { tx += alea(2 * err + 1) - err; ty += alea(2 * err + 1) - err; }
    var H = e.HS - PR - 200;
    tx = borne(tx, -H, H); ty = borne(ty, -H, H);
    e.rex[c] = tx; e.rey[c] = ty; e.rc[c] = cible;
    var w = etape(e, c, tx, ty);
    e.rwx[c] = w[0]; e.rwy[c] = w[1];
  }

  // Le robot tire-t-il ? L'aide à la visée trouve une cible dégagée (chance F.tire) ; les faibles tirent aussi,
  // moins souvent, quand un adversaire est seulement dans un cône plus large (le tir part souvent à côté).
  function veutTirer(e, c, F, alea, k) {
    if (!peutTirer(e, c, k)) return false;
    var b = viser(e, c, k);
    if (b >= 0) {
      var dx = e.px[b] - e.px[c], dy = e.py[b] - e.py[c];
      return vueTir(e, e.px[c], e.py[c], e.px[b], e.py[b]) && dx * dx + dy * dy < AIDE_PORTEE * AIDE_PORTEE && alea(100) < F.tire;
    }
    if (!F.large) return false;
    var V = vecteur(e.hd[c]);
    for (b = 0; b < e.nc; b++) {
      if (!touchable(e, c, b, k)) continue;
      var ex = e.px[b] - e.px[c], ey = e.py[b] - e.py[c], d = TR.racineEntiere(ex * ex + ey * ey) || 1;
      if (d < 7000 && Math.trunc((ex * V.x + ey * V.y) / d) >= F.large) return alea(100) < Math.trunc(F.tire / 2) + 1;
    }
    return false;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (tourbillon(e, c, k)) return ordres;
    // Le bonus visé a été pris, ou des tirs sont arrivés en main : on réfléchit tout de suite.
    var rc = e.rc[c];
    if ((rc <= -1 && rc >= -8 && !e.bk[-1 - rc]) || (e.mu[c] > 0 && rc < 0)) e.rk[c] = k;
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    // Arrivé près d'une étape : la suivante.
    if (e.rwx[c] !== e.rex[c] || e.rwy[c] !== e.rey[c]) {
      var ax = e.rwx[c] - e.px[c], ay = e.rwy[c] - e.py[c];
      if (ax * ax + ay * ay < 1100 * 1100) { var w = etape(e, c, e.rex[c], e.rey[c]); e.rwx[c] = w[0]; e.rwy[c] = w[1]; }
    }
    var j = diriger(e, c, e.rwx[c], e.rwy[c]);
    // Une cible en vue avec des tirs : on la vise (un peu devant elle).
    var b = e.rc[c];
    if (b >= 0 && e.mu[c] > 0 && e.ac[b] && !tourbillon(e, b, k)) {
      var tx = e.px[b] + e.vx[b] * F.avance, ty = e.py[b] + e.vy[b] * F.avance;
      if (vueTir(e, e.px[c], e.py[c], tx, ty)) j = diriger(e, c, tx, ty);
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (!j[0] && !j[1]) { var V = vecteur(e.hd[c]); j = [Math.trunc(V.x * 100 / 1024 / 5) * 5, Math.trunc(V.y * 100 / 1024 / 5) * 5]; }
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (veutTirer(e, c, F, alea, k)) ordres.push([2]);
    return ordres;
  }
