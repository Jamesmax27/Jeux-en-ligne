
  /* Alerte Virus — simulation, partie 3 : les robots.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort) :
       - il porte le virus : il chasse l'adversaire le plus proche (par les chemins, s'il est fort) et le
         charge quand il est à portée — jamais celui qui vient de le lui donner, tant que c'est interdit ;
       - un adversaire porte le virus : il le fuit ; les plus forts cherchent la dalle la plus loin de
         l'infecté par les chemins, loin des murs et des pièges, s'écartent de sa charge, et le bousculent
         quand il ne peut pas charger ;
       - un coéquipier porte le virus : il bouscule l'adversaire le plus proche de l'infecté ;
       - purgé (farceur) : il mène son curseur devant un programme et y pose son piège.
     Il contourne les meubles par le plus court chemin sur une grille de la salle. Sa mémoire (e.rk, e.rc,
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
  // La salle est vue comme une grille de cases de CASE unités : une case est libre quand un programme tient en
  // son centre sans toucher de meuble. La grille est celle de la salle d'après la prochaine extinction (e.HT
  // dalles de demi-côté) : elle ne dépend que de la salle (e.ca) et de e.HT, et elle est gardée hors de
  // l'état sous cette clé, comme une table. Les cartes de fuite (distances depuis la case de l'infecté) le
  // sont aussi, sous la clé « salle:taille:case », 24 au plus (calculées de nouveau si elles manquent :
  // le résultat ne dépend que de la clé).
  // Une case a son centre au milieu exact de la salle (nombre impair de cases) et l'on va à la case la plus
  // proche, de la même façon des deux côtés du milieu : la grille est la même vue de chaque place. (Avec un
  // nombre pair de cases, le milieu tombait sur un bord de case : un programme sur l'axe comptait du côté
  // positif, et les robots chassaient plus souvent les places de ce côté.)
  var CASE = 250, GRILLES = {}, DIST = new Int32Array(81 * 81), FILE = new Int32Array(81 * 81);
  var FUITES = {}, FUITES_ORDRE = [];
  function demiGrille(e) { return e.HT * DALLE; }
  function centreCase(e, i) { return (i - Math.trunc(demiGrille(e) / CASE)) * CASE; }
  function caseDe(e, n, v) {
    var a = Math.trunc((abs(v) + (CASE >> 1)) / CASE), i = ((n - 1) >> 1) + (v < 0 ? -a : a);
    return i < 0 ? 0 : i >= n ? n - 1 : i;
  }
  // Meubles de la salle de demi-côté e.HT (ceux de l'anneau qui va s'éteindre ne comptent plus).
  function sansMeubleGrille(e, x, y, r) {
    var ob = e.ob;
    for (var i = 0; i < ob.length; i += 7) {
      if (ob[i + 6] > e.HT) continue;
      var dx, dy, rr;
      if (ob[i] === 0) { dx = x - borne(x, ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); dy = y - borne(y, ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); rr = r; }
      else { dx = x - ob[i + 1]; dy = y - ob[i + 2]; rr = r + ob[i + 3]; }
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }
  function grille(e) {
    var cle = e.ca + ':' + e.HT, g = GRILLES[cle];
    if (g) return g;
    var n = 2 * Math.trunc(demiGrille(e) / CASE) + 1, l = new Uint8Array(n * n);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) l[j * n + i] = sansMeubleGrille(e, centreCase(e, i), centreCase(e, j), PR - 40) ? 1 : 0;
    return (GRILLES[cle] = { n: n, l: l, cle: cle });
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher de meuble (un programme un peu aminci) ?
  function vue(e, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 300) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), PR - 60)) return false;
    return true;
  }
  // Distances (en cases, quatre voisins) depuis la case « but » dans tab, jusqu'à atteindre la case « depuis »
  // (−1 : toute la grille). La case du but et celle de départ comptent même si un meuble les touche.
  function distances(g, but, depuis, tab) {
    tab = tab || DIST;
    var n = g.n, l = g.l, N = n * n, tete = 0, queue = 0;
    for (var i = 0; i < N; i++) tab[i] = -1;
    tab[but] = 0; FILE[queue++] = but;
    while (tete < queue && (depuis < 0 || tab[depuis] < 0)) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n, du = tab[u] + 1;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = uy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (tab[v] >= 0 || (!l[v] && v !== depuis)) continue;
        tab[v] = du; FILE[queue++] = v;
      }
    }
    return depuis < 0 || tab[depuis] >= 0;
  }
  // Carte de fuite : distances de toute la grille depuis la case de l'infecté.
  function carteFuite(e, g, source) {
    var cle = g.cle + ':' + source, t = FUITES[cle];
    if (t) return t;
    t = new Int32Array(g.n * g.n);
    distances(g, source, -1, t);
    FUITES[cle] = t; FUITES_ORDRE.push(cle);
    if (FUITES_ORDRE.length > 24) delete FUITES[FUITES_ORDRE.shift()];
    return t;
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
  function diriger(x, y, tx, ty, final) {
    var dx = tx - x, dy = ty - y, d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 140) return [0, 0];
    var mag = !final || d >= 600 ? 100 : Math.max(35, Math.trunc(d * 100 / 600));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }

  // L'infecté peut-il donner le virus à b ?
  function proie(e, c, b, k) { return b !== c && debout(e, b) && e.eq[b] !== e.eq[c] && !(b === e.dn && k < e.dt); }
  // L'adversaire de c le plus proche du point (x, y), debout, autre que « sauf » (−1 : aucun).
  function adversaireProche(e, c, x, y, sauf) {
    var qui = -1, mieux = 1e15;
    for (var b = 0; b < e.nc; b++) {
      if (b === sauf || !debout(e, b) || e.eq[b] === e.eq[c]) continue;
      var dx = e.px[b] - x, dy = e.py[b] - y, d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; qui = b; }
    }
    return qui;
  }

  // Fuite : la case libre autour de c la plus loin de l'infecté par les chemins, loin des murs et des pièges.
  function fuirParChemins(e, c, q) {
    var g = grille(e), n = g.n, t = carteFuite(e, g, caseDe(e, n, e.py[q]) * n + caseDe(e, n, e.px[q]));
    var mx = caseDe(e, n, e.px[c]), my = caseDe(e, n, e.py[c]), R = 10, GH = demiGrille(e), best = -1, bs = -1e15;
    for (var j = my - R; j <= my + R; j++) {
      if (j < 0 || j >= n) continue;
      for (var i = mx - R; i <= mx + R; i++) {
        if (i < 0 || i >= n) continue;
        var v = j * n + i;
        if (!g.l[v] || t[v] < 0) continue;
        var cx = centreCase(e, i), cy = centreCase(e, j);
        var bx = 2000 - (GH - abs(cx)), by = 2000 - (GH - abs(cy));
        var s = t[v] * CASE - (bx > 0 ? bx * 2 : 0) - (by > 0 ? by * 2 : 0) - (abs(i - mx) + abs(j - my)) * 20;
        for (var p = 0; p < PIEGE_MAX; p++) {
          if (!e.gf[p] || e.gq[p] === e.eq[c]) continue;
          var gx = cx - e.gx[p], gy = cy - e.gy[p];
          if (gx * gx + gy * gy < (PIEGE_RAYON + PR + 200) * (PIEGE_RAYON + PR + 200)) s -= 3000;
        }
        if (s > bs) { bs = s; best = v; }
      }
    }
    if (best < 0) return null;
    return [centreCase(e, best % n), centreCase(e, Math.trunc(best / n))];
  }

  // Réglage d'une force (esquive, fuite, bouscule) : 2 toujours, 1 seulement quand il ne reste que deux programmes
  // debout (à plusieurs, fuir tout droit et ne pas s'approcher de l'infecté réussit mieux à un robot moyen), 0 jamais.
  function actif(v, deux) { return v === 2 || (v === 1 && deux); }

  function penser(e, c, F, alea, k) {
    var deux = nDebout(e) <= 2, q = e.iq, x = e.px[c], y = e.py[c], tx = x, ty = y, cible = -1, b, err = F.err;
    if (q === c) {
      // J'ai le virus : je chasse la proie la plus proche (par les chemins, si je suis fort). Un peu de hasard
      // départage les proies presque aussi proches : sans lui, la plus petite place serait toujours choisie.
      var mieux = 1e15;
      if (F.fuite) {
        var g = grille(e), n = g.n;
        distances(g, caseDe(e, n, y) * n + caseDe(e, n, x), -1);
        for (b = 0; b < e.nc; b++) {
          if (!proie(e, c, b, k)) continue;
          var db = DIST[caseDe(e, n, e.py[b]) * n + caseDe(e, n, e.px[b])];
          var cout = (db < 0 ? 999 : db) * 4 + (ralenti(e, b, k) ? -6 : 0) + (enCulbute(e, b, k) ? 3 : 0) + alea(6);
          if (cout < mieux) { mieux = cout; cible = b; }
        }
      } else {
        for (b = 0; b < e.nc; b++) {
          if (!proie(e, c, b, k)) continue;
          var ex = e.px[b] - x, ey = e.py[b] - y, dd = TR.racineEntiere(ex * ex + ey * ey) + alea(700);
          if (dd < mieux) { mieux = dd; cible = b; }
        }
      }
      if (cible >= 0) { tx = e.px[cible] + e.vx[cible] * F.avance; ty = e.py[cible] + e.vy[cible] * F.avance; }
      else { tx = Math.trunc(x / 2); ty = Math.trunc(y / 2); }
      err = Math.trunc(err / 2);
    } else if (q < 0) {
      // Pas d'infecté (le virus va retomber) : je m'écarte du bord qui s'éteint, vers le milieu.
      tx = Math.trunc(x / 2); ty = Math.trunc(y / 2);
    } else if (e.eq[q] === e.eq[c]) {
      // Un coéquipier a le virus : je bouscule l'adversaire le plus proche de lui.
      b = adversaireProche(e, c, e.px[q], e.py[q], -1);
      if (b >= 0 && actif(F.bouscule, deux)) { tx = e.px[b] + e.vx[b] * F.avance; ty = e.py[b] + e.vy[b] * F.avance; cible = b; }
      else { tx = Math.trunc(x / 2); ty = Math.trunc(y / 2); }
    } else {
      // Un adversaire a le virus : je le fuis.
      var f = actif(F.fuite, deux) ? fuirParChemins(e, c, q) : null;
      if (f) { tx = f[0]; ty = f[1]; err = Math.trunc(err / 3); }
      else {
        var fx = x - e.px[q], fy = y - e.py[q], H = demiGrille(e), m = H - 2500;
        var l0 = TR.racineEntiere(fx * fx + fy * fy) || 1;
        fx = Math.trunc(fx * 4000 / l0); fy = Math.trunc(fy * 4000 / l0);
        if (x > m) fx -= (x - m) * 2; else if (x < -m) fx += (-m - x) * 2;
        if (y > m) fy -= (y - m) * 2; else if (y < -m) fy += (-m - y) * 2;
        var l = TR.racineEntiere(fx * fx + fy * fy);
        if (l < 300) { tx = Math.trunc(x / 2); ty = Math.trunc(y / 2); }
        else { tx = x + Math.trunc(fx * 2600 / l); ty = y + Math.trunc(fy * 2600 / l); }
      }
      if (actif(F.bouscule, deux)) cible = q;
    }
    if (err) { tx += alea(2 * err + 1) - err; ty += alea(2 * err + 1) - err; }
    e.rex[c] = tx; e.rey[c] = ty; e.rc[c] = cible;
    var w = etape(e, c, tx, ty);
    e.rwx[c] = w[0]; e.rwy[c] = w[1];
  }

  // Une charge de l'infecté arrive sur c ? Pas de côté (× 100), ou null.
  function esquive(e, c, k) {
    var b = e.iq;
    if (b < 0 || b === c || e.eq[b] === e.eq[c] || !enCharge(e, b, k)) return null;
    var dx = e.px[c] - e.px[b], dy = e.py[c] - e.py[b];
    if (dx * dx + dy * dy > 2600 * 2600) return null;
    var v2 = e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b];
    if (!v2 || dx * e.vx[b] + dy * e.vy[b] <= 0) return null;
    var v = TR.racineEntiere(v2), cote = Math.trunc((dx * e.vy[b] - dy * e.vx[b]) / v);
    if (abs(cote) > 2 * PR + TOUCHE + 120) return null;
    // Du côté où il est déjà, ou vers le milieu de la salle s'il est pile en face.
    var px = Math.trunc(-e.vy[b] * 100 / v), py = Math.trunc(e.vx[b] * 100 / v);
    if (cote < 0 || (cote === 0 && px * e.px[c] + py * e.py[c] > 0)) { px = -px; py = -py; }
    return [px, py];
  }

  // Farceur : il mène son curseur là où passera sa cible et y pose un piège.
  function farceur(e, c, F, alea, k) {
    var q = e.iq, cible = -1, b, ami = false;
    for (b = 0; b < e.nc; b++) if (b !== c && debout(e, b) && e.eq[b] === e.eq[c]) ami = true;
    if (q >= 0 && e.eq[q] !== e.eq[c] && ami) cible = q;                 // ralentir l'infecté qui chasse les miens
    else if (q >= 0) cible = adversaireProche(e, c, e.px[q], e.py[q], q); // ralentir sa proie
    else cible = adversaireProche(e, c, 0, 0, -1);
    var tx = 0, ty = 0;
    if (k >= e.rk[c]) {
      e.rk[c] = k + F.d + alea(3);
      if (cible >= 0) { tx = e.px[cible] + e.vx[cible] * F.avance * 2; ty = e.py[cible] + e.vy[cible] * F.avance * 2; }
      if (F.err) { tx += alea(2 * F.err + 1) - F.err; ty += alea(2 * F.err + 1) - F.err; }
      e.rex[c] = tx; e.rey[c] = ty;
    }
    tx = e.rex[c]; ty = e.rey[c];
    var j = diriger(e.ux[c], e.uy[c], tx, ty, true), o = [];
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) o.push([1, j[0], j[1]]);
    if ((e.fl & F_PIEGE) && k >= e.pr[c] && cible >= 0) {
      var ax = e.ux[c] - tx, ay = e.uy[c] - ty, pret = ax * ax + ay * ay < 500 * 500;
      if (F.piege ? pret && alea(100) < F.piege : alea(100) < 4) o.push([2]);
    }
    return o;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (!e.vi[c]) return farceur(e, c, F, alea, k);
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
    var j = diriger(e.px[c], e.py[c], e.rwx[c], e.rwy[c], final), charge = false;
    if (actif(F.esquive, nDebout(e) <= 2) && e.iq !== c) { var s = esquive(e, c, k); if (s) j = s; }
    var b = e.rc[c];
    if (b >= 0 && k >= e.cr[c] && debout(e, b) && !enCulbute(e, b, k) && alea(100) < F.ose) {
      var tente = false, portee = F.portee;
      if (e.iq === c) tente = proie(e, c, b, k);
      else if (b === e.iq) { tente = e.eq[b] !== e.eq[c] && (k < e.cr[b] || ralenti(e, b, k)); portee = Math.trunc(portee * 3 / 4); }
      else tente = e.eq[b] !== e.eq[c];
      if (tente) {
        var dx = e.px[b] + Math.trunc(e.vx[b] * F.avance / 2) - e.px[c], dy = e.py[b] + Math.trunc(e.vy[b] * F.avance / 2) - e.py[c];
        var d = TR.racineEntiere(dx * dx + dy * dy) || 1;
        if (d < portee && degage(e, e.px[c], e.py[c], Math.trunc(dx * 1024 / d), Math.trunc(dy * 1024 / d), Math.min(d, 2400))) {
          j = [Math.trunc(dx * 100 / d), Math.trunc(dy * 100 / d)]; charge = true;
        }
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (charge && !j[0] && !j[1]) charge = false;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (charge) ordres.push([2]);
    return ordres;
  }
