
  /* Noyau Néon — simulation, partie 3 : les robots coureurs.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort) :
       - il porte le noyau : il fuit les adversaires (surtout ceux qui peuvent charger), file vers la zone
         de puissance si elle est sûre, et se tient loin des murs et des coins ; les plus forts s'écartent
         d'une charge lancée sur eux ;
       - le noyau est libre : il court là où le noyau va s'arrêter ; les plus forts chargent l'adversaire
         qui va l'atteindre avant eux ;
       - un coéquipier le porte : il se met entre lui et l'adversaire le plus proche, et le charge ;
       - un adversaire le porte : il le chasse et le charge quand il est à portée.
     Il contourne les obstacles par le plus court chemin sur une grille du toit. Sa mémoire (e.rk, e.rc,
     e.rex, e.rey, e.rwx, e.rwy) est dans l'état : tous les appareils le font jouer pareil. */

  // Le chemin droit depuis (x0, y0), direction u (× 1024), sur « loin » unités, est-il dégagé ?
  function degage(e, x0, y0, ux, uy, loin) {
    for (var s = 1; s <= 3; s++) {
      var d = Math.trunc(loin * s / 3);
      if (!libre(e, x0 + Math.trunc(ux * d / 1024), y0 + Math.trunc(uy * d / 1024), PR - 60)) return false;
    }
    return true;
  }

  // --- Chemins ---------------------------------------------------------------------------------------
  // Le toit est vu comme une grille de cases de CASE unités : une case est libre quand un coureur tient en son
  // centre sans toucher d'obstacle. Elle ne dépend que du toit et de sa taille : calculée une fois, elle est
  // gardée hors de l'état sous la clé « toit:demi-côté », comme une table (deux parties sur des toits
  // différents dans la même mémoire du serveur ne se mélangent pas).
  var CASE = 250, GRILLES = {}, DIST = new Int32Array(6400), FILE = new Int32Array(6400);
  function centreCase(e, i) { return -e.HS + i * CASE + (CASE >> 1); }
  function caseDe(e, n, v) { var i = Math.trunc((v + e.HS) / CASE); return i < 0 ? 0 : i >= n ? n - 1 : i; }
  function grille(e) {
    var cle = e.ca + ':' + e.HS, g = GRILLES[cle];
    if (g) return g;
    var n = Math.trunc(2 * e.HS / CASE), l = new Uint8Array(n * n);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) l[j * n + i] = sansObstacle(e, centreCase(e, i), centreCase(e, j), PR - 40) ? 1 : 0;
    return (GRILLES[cle] = { n: n, l: l });
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher d'obstacle (un coureur un peu aminci) ?
  function vue(e, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 300) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), PR - 60)) return false;
    return true;
  }
  // Distances (en cases, quatre voisins) depuis la case du but, jusqu'à atteindre la case « depuis ».
  // La case du but et celle de départ comptent même si un obstacle les touche (le but peut être contre un mur).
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
  // la grille, la case la plus lointaine que l'on voit d'ici (le chemin est ainsi tendu, sans zigzag).
  function etape(e, c, tx, ty) {
    var x = e.px[c], y = e.py[c];
    if (vue(e, x, y, tx, ty)) return [tx, ty];
    var g = grille(e), n = g.n, moi = caseDe(e, n, y) * n + caseDe(e, n, x);
    if (!distances(g, caseDe(e, n, ty) * n + caseDe(e, n, tx), moi)) return [tx, ty];
    var cur = moi, px0 = tx, py0 = ty, wx = 0, wy = 0, vu = false;
    for (var p = 0; p < 24 && DIST[cur] > 0; p++) {
      // Parmi les voisins plus près du but d'une case, celui dont le centre est le plus près du but.
      var cx = cur % n, cy = (cur - cx) / n, suite = -1, mieux = 0;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = cx + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = cy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n || DIST[vy * n + vx] !== DIST[cur] - 1) continue;
        var ax = centreCase(e, vx) - tx, ay = centreCase(e, vy) - ty, d2 = ax * ax + ay * ay;
        if (suite < 0 || d2 < mieux) { suite = vy * n + vx; mieux = d2; }
      }
      if (suite < 0) break;
      cur = suite;
      var qx = cur % n, px = DIST[cur] === 0 ? tx : centreCase(e, qx), py = DIST[cur] === 0 ? ty : centreCase(e, (cur - qx) / n);
      if (!p) { px0 = px; py0 = py; }
      if (vue(e, x, y, px, py)) { wx = px; wy = py; vu = true; } else if (vu) break;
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

  // L'adversaire de c le plus proche du point (x, y), debout (−1 : aucun).
  function adversaireProche(e, c, x, y, k) {
    var qui = -1, mieux = 1e15;
    for (var b = 0; b < e.nc; b++) {
      if (!e.ac[b] || e.eq[b] === e.eq[c] || enCulbute(e, b, k)) continue;
      var dx = e.px[b] - x, dy = e.py[b] - y, d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; qui = b; }
    }
    return qui;
  }

  function penser(e, c, F, alea, k) {
    var q = e.nq, x = e.px[c], y = e.py[c], tx = x, ty = y, cible = -1, b, err = F.err;
    if (q === c) {
      // Je porte le noyau : je fuis.
      var fx = 0, fy = 0, H = e.HS;
      for (b = 0; b < e.nc; b++) {
        if (!e.ac[b] || e.eq[b] === e.eq[c] || enCulbute(e, b, k)) continue;
        var dx = x - e.px[b], dy = y - e.py[b], d2 = dx * dx + dy * dy + 1;
        if (d2 > 8000 * 8000) continue;
        var w = k >= e.cr[b] ? 3 : 1;
        fx += Math.trunc(dx * 6000 * w / Math.trunc(d2 / 1000 + 1)); fy += Math.trunc(dy * 6000 * w / Math.trunc(d2 / 1000 + 1));
      }
      // Une foule ne fait pas plus peur qu'un seul coureur tout près : l'envie de fuir est plafonnée.
      var lf = TR.racineEntiere(fx * fx + fy * fy);
      if (lf > 6000) { fx = Math.trunc(fx * 6000 / lf); fy = Math.trunc(fy * 6000 / lf); }
      // Vers la zone de puissance (la prochaine quand elle s'allume bientôt).
      var z = e.zn >= 0 && e.zt - k < 30 ? e.zn : e.zi;
      if (z >= 0 && F.zone) {
        // Dehors, il y file ; dedans, il reste près du milieu (attiré d'autant plus qu'il s'en écarte).
        var zx = e.zp[2 * z] - x, zy = e.zp[2 * z + 1] - y, dz = TR.racineEntiere(zx * zx + zy * zy) || 1;
        var pz = dz > e.zr ? F.zone * 90 : Math.trunc(F.zone * 90 * dz / e.zr);
        fx += Math.trunc(zx * pz / dz); fy += Math.trunc(zy * pz / dz);
      }
      // Loin des murs : à moins de 3 m d'un bord, il revient vers le milieu.
      var m = H - 3000;
      if (x > m) fx -= (x - m) * 2; else if (x < -m) fx += (-m - x) * 2;
      if (y > m) fy -= (y - m) * 2; else if (y < -m) fy += (-m - y) * 2;
      var l = TR.racineEntiere(fx * fx + fy * fy);
      if (l < 300) { tx = Math.trunc(x / 2); ty = Math.trunc(y / 2); }
      else { tx = x + Math.trunc(fx * 2600 / l); ty = y + Math.trunc(fy * 2600 / l); }
      err = Math.trunc(err / 2);
    } else if (q < 0) {
      // Le noyau est libre : là où il va s'arrêter.
      tx = e.nx + e.nvx * F.avance; ty = e.ny + e.nvy * F.avance;
      err = Math.trunc(err / 3);
      if (F.bouscule) {
        // Un adversaire va l'atteindre avant moi : je le bouscule.
        var dm = (tx - x) * (tx - x) + (ty - y) * (ty - y);
        b = adversaireProche(e, c, tx, ty, k);
        if (b >= 0 && (e.px[b] - tx) * (e.px[b] - tx) + (e.py[b] - ty) * (e.py[b] - ty) < dm) cible = b;
      }
    } else if (e.eq[q] === e.eq[c]) {
      // Un coéquipier le porte : je me place entre lui et l'adversaire le plus proche de lui.
      b = adversaireProche(e, c, e.px[q], e.py[q], k);
      if (b >= 0) {
        tx = Math.trunc((e.px[q] + e.px[b]) / 2); ty = Math.trunc((e.py[q] + e.py[b]) / 2);
        var ex = e.px[b] - e.px[q], ey = e.py[b] - e.py[q];
        if (ex * ex + ey * ey < 4000 * 4000) cible = b;
      } else { tx = e.px[q]; ty = e.py[q]; }
    } else {
      // Un adversaire le porte : je le chasse.
      tx = e.px[q] + e.vx[q] * F.avance; ty = e.py[q] + e.vy[q] * F.avance; cible = q;
    }
    if (err) { tx += alea(2 * err + 1) - err; ty += alea(2 * err + 1) - err; }
    e.rex[c] = tx; e.rey[c] = ty; e.rc[c] = cible;
    var w = etape(e, c, tx, ty);
    e.rwx[c] = w[0]; e.rwy[c] = w[1];
  }

  // Porteur : une charge lancée arrive sur lui ? Pas de côté (× 100), ou null.
  function esquive(e, c, k) {
    for (var b = 0; b < e.nc; b++) {
      if (!e.ac[b] || e.eq[b] === e.eq[c] || !enCharge(e, b, k)) continue;
      var dx = e.px[c] - e.px[b], dy = e.py[c] - e.py[b];
      if (dx * dx + dy * dy > 2600 * 2600) continue;
      var v2 = e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b];
      if (!v2 || dx * e.vx[b] + dy * e.vy[b] <= 0) continue;
      var v = TR.racineEntiere(v2), cote = Math.trunc((dx * e.vy[b] - dy * e.vx[b]) / v);
      if (abs(cote) > 2 * PR + TOUCHE + 120) continue;
      // Du côté où il est déjà, ou vers le milieu du toit s'il est pile en face.
      var px = Math.trunc(-e.vy[b] * 100 / v), py = Math.trunc(e.vx[b] * 100 / v);
      if (cote < 0 || (cote === 0 && px * e.px[c] + py * e.py[c] > 0)) { px = -px; py = -py; }
      return [px, py];
    }
    return null;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (enCulbute(e, c, k) || enCharge(e, c, k)) return ordres;
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var final = e.rwx[c] === e.rex[c] && e.rwy[c] === e.rey[c];
    if (!final) {
      // En route vers une étape : arrivé près d'elle, la suivante.
      var ax = e.rwx[c] - e.px[c], ay = e.rwy[c] - e.py[c];
      if (ax * ax + ay * ay < 600 * 600) {
        var w = etape(e, c, e.rex[c], e.rey[c]);
        e.rwx[c] = w[0]; e.rwy[c] = w[1]; final = w[0] === e.rex[c] && w[1] === e.rey[c];
      }
    }
    var j = diriger(e, c, e.rwx[c], e.rwy[c], final), charge = false;
    if (e.nq === c && F.esquive) { var s = esquive(e, c, k); if (s) j = s; }
    var b = e.rc[c];
    if (b >= 0 && e.nq !== c && k >= e.cr[c] && e.ac[b] && !enCulbute(e, b, k) && !(e.nq === b && k < e.im[b]) && alea(100) < F.ose) {
      var dx = e.px[b] + Math.trunc(e.vx[b] * F.avance / 2) - e.px[c], dy = e.py[b] + Math.trunc(e.vy[b] * F.avance / 2) - e.py[c];
      var d = TR.racineEntiere(dx * dx + dy * dy) || 1;
      if (d < F.portee && degage(e, e.px[c], e.py[c], Math.trunc(dx * 1024 / d), Math.trunc(dy * 1024 / d), Math.min(d, 2400))) {
        j = [Math.trunc(dx * 100 / d), Math.trunc(dy * 100 / d)]; charge = true;
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (charge && !j[0] && !j[1]) charge = false;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (charge) ordres.push([2]);
    return ordres;
  }
