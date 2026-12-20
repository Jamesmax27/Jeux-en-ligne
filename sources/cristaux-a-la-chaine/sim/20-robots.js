  /* Cristaux à la Chaîne — simulation, partie 3 : les robots mineurs.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort) :
       - il regarde les wagonnets sortis des galeries (ce qu'un joueur voit) et choisit le cristal qui vaut le
         plus, compte tenu de sa taille, du temps qu'il met à le rejoindre et des mineurs déjà postés plus haut
         sur la voie ; il court au bord du quai, à un poste où le wagonnet passera après lui ;
       - les prudents laissent un cristal qu'une roche piège suit de trop près ;
       - à chaque tick, s'il a remarqué une roche piège qui va passer à portée de son bras, il s'écarte du rail
         (les plus forts la remarquent presque toujours et s'écartent plus loin) ;
       - un rival est mieux placé que lui pour le cristal visé : il le charge, s'il ose.
     Il contourne les tranchées par le plus court chemin sur une grille de la mine (passerelles comprises). Sa
     mémoire (e.rk, e.rc, e.rq, e.rex, e.rey, e.rwx, e.rwy) est dans l'état : tous les appareils le font jouer pareil. */

  // Le chemin droit depuis (x0, y0), direction u (× 1024), sur « loin » unités, est-il dégagé ?
  function degage(e, x0, y0, ux, uy, loin) {
    for (var s = 1; s <= 3; s++) {
      var d = Math.trunc(loin * s / 3);
      if (!libre(e, x0 + Math.trunc(ux * d / 1024), y0 + Math.trunc(uy * d / 1024), PR - 60)) return false;
    }
    return true;
  }

  // --- Chemins ---------------------------------------------------------------------------------------
  // La mine est vue comme une grille de cases de CASE unités, en nombre impair dans chaque sens, la case du
  // milieu centrée sur le centre de la salle (la grille a les mêmes symétries que la mine) : une case est
  // libre quand un mineur tient en son centre sans toucher d'obstacle. Elle ne dépend que de la mine et de sa
  // taille : calculée une fois, gardée hors de l'état sous la clé « mine:demi-côté », comme une table.
  var CASE = 250, INF = 65535, GRILLES = {}, POSTES = {}, FILE = new Int32Array(6400), CHAMP = new Uint16Array(6400);
  function demiGrille(e) { return Math.trunc(e.HS / CASE); }
  function centreCase(e, i) { return (i - demiGrille(e)) * CASE; }
  // Case de la coordonnée v (arrondi au plus proche, le même des deux côtés du centre).
  function caseDe(e, n, v) {
    var a = Math.trunc((abs(v) + (CASE >> 1)) / CASE), i = ((n - 1) >> 1) + (v < 0 ? -a : a);
    return i < 0 ? 0 : i >= n ? n - 1 : i;
  }
  function grille(e) {
    var cle = cleMine(e), g = GRILLES[cle];
    if (g) return g;
    var n = 2 * demiGrille(e) + 1, l = new Uint8Array(n * n);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) l[j * n + i] = libre(e, centreCase(e, i), centreCase(e, j), PR - 40) ? 1 : 0;
    return (GRILLES[cle] = { n: n, l: l });
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher d'obstacle (un mineur un peu aminci) ?
  function vue(e, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 300) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), PR - 60)) return false;
    return true;
  }
  var VX = [1, -1, 0, 0, 1, 1, -1, -1], VY = [0, 0, 1, -1, 1, -1, 1, -1];
  // Distances (en cases, quatre voisins, par les cases libres) depuis la case « depart », dans T (INF : hors
  // d'atteinte).
  function remplir(g, depart, T) {
    var n = g.n, l = g.l, N = n * n, tete = 0, queue = 0;
    for (var i = 0; i < N; i++) T[i] = INF;
    T[depart] = 0; FILE[queue++] = depart;
    while (tete < queue) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n, du = T[u] + 1;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + VX[v4], vy = uy + VY[v4];
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (T[v] !== INF || !l[v]) continue;
        T[v] = du; FILE[queue++] = v;
      }
    }
    return T;
  }
  // Distance (en cases) de la case « cel » d'après le champ T ; si un obstacle touche cette case (mineur collé à
  // une tranchée), celle de la meilleure voisine, plus un.
  function distCase(T, n, cel) {
    if (T[cel] !== INF) return T[cel];
    var x = cel % n, y = (cel - x) / n, m = INF;
    for (var v = 0; v < 8; v++) {
      var vx = x + VX[v], vy = y + VY[v];
      if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
      var d = T[vy * n + vx];
      if (d < m) m = d;
    }
    return m === INF ? INF : m + 1;
  }
  // Prochaine étape de c vers (tx, ty), d'après le champ T (0 à la case du but) : le but lui-même s'il est en vue ;
  // sinon, sur le plus court chemin, la case la plus lointaine que l'on voit d'ici (chemin tendu, sans zigzag).
  function suivre(e, c, tx, ty, T) {
    var x = e.px[c], y = e.py[c];
    if (vue(e, x, y, tx, ty)) return [tx, ty];
    var g = grille(e), n = g.n, cur = caseDe(e, n, y) * n + caseDe(e, n, x), v, vx, vy;
    if (T[cur] === INF) {
      // Mineur collé à un obstacle : il repart de la meilleure case voisine.
      var m = INF, s0 = -1, cx0 = cur % n, cy0 = (cur - cx0) / n;
      for (v = 0; v < 8; v++) {
        vx = cx0 + VX[v]; vy = cy0 + VY[v];
        if (vx < 0 || vy < 0 || vx >= n || vy >= n || T[vy * n + vx] >= m) continue;
        m = T[vy * n + vx]; s0 = vy * n + vx;
      }
      if (s0 < 0) return [tx, ty];
      cur = s0;
    }
    var qx0 = cur % n, px0 = T[cur] === 0 ? tx : centreCase(e, qx0), py0 = T[cur] === 0 ? ty : centreCase(e, (cur - qx0) / n);
    var wx = px0, wy = py0, vu = false;
    for (var p = 0; p < 24 && T[cur] > 0; p++) {
      // Parmi les voisins plus près du but d'une case, celui dont le centre est le plus près du but.
      var cx = cur % n, cy = (cur - cx) / n, suite = -1, mieux = 0;
      for (v = 0; v < 4; v++) {
        vx = cx + VX[v]; vy = cy + VY[v];
        if (vx < 0 || vy < 0 || vx >= n || vy >= n || T[vy * n + vx] !== T[cur] - 1) continue;
        var ax = centreCase(e, vx) - tx, ay = centreCase(e, vy) - ty, d2 = ax * ax + ay * ay;
        if (suite < 0 || d2 < mieux) { suite = vy * n + vx; mieux = d2; }
      }
      if (suite < 0) break;
      cur = suite;
      var qx = cur % n, px = T[cur] === 0 ? tx : centreCase(e, qx), py = T[cur] === 0 ? ty : centreCase(e, (cur - qx) / n);
      if (vue(e, x, y, px, py)) { wx = px; wy = py; vu = true; } else if (vu) break;
    }
    return [wx, wy];
  }
  // Étape vers (tx, ty) : le champ du poste q s'il y en a un, sinon un champ calculé pour l'occasion.
  function etape(e, c, tx, ty, q) {
    if (vue(e, e.px[c], e.py[c], tx, ty)) return [tx, ty];
    var T;
    if (q >= 0) T = champPoste(e, postes(e), q);
    else { var g = grille(e); T = remplir(g, caseDe(e, g.n, ty) * g.n + caseDe(e, g.n, tx), CHAMP); }
    return suivre(e, c, tx, ty, T);
  }
  // Direction (× 100) vers le point (tx, ty), ralentie tout près du but final.
  function diriger(e, c, tx, ty, final) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 140) return [0, 0];
    var mag = !final || d >= 600 ? 100 : Math.max(35, Math.trunc(d * 100 / 600));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }

  // --- Postes ----------------------------------------------------------------------------------------
  // Points du quai, au bord de la tranchée, d'où l'on attrape ce qui passe : tous les 45 cm le long de
  // chaque voie, des deux côtés, hors de la galerie de sortie, de la fin de voie et des passerelles. Par voie
  // v : postes de deb[v] à fin[v] − 1 ; s : abscisse sur la voie ; nx, ny : du rail vers le poste ; t[p] : champ
  // des distances depuis le poste (fait à la première demande).
  var ECART_POSTE = TW + PR + 40;
  var DER_P = null;
  function postes(e) {
    var cle = cleMine(e);
    if (DER_P && DER_P.cle === cle) return DER_P;
    var P = POSTES[cle];
    if (P) return (DER_P = P);
    var g = geo(e), x = [], y = [], s = [], nx = [], ny = [], deb = [], fin = [];
    for (var v = 0; v < g.voies.length; v++) {
      var V = g.voies[v];
      deb.push(x.length);
      for (var a = ZONE_TUNNEL + 250; a <= V.L - ZONE_FIN - 150; a += 450) {
        if (!prenable(V, a)) continue;
        var p = pointVoie(V, a), ux = DIR[0], uy = DIR[1];
        for (var cote = -1; cote <= 1; cote += 2) {
          var qx = p[0] - uy * cote * ECART_POSTE, qy = p[1] + ux * cote * ECART_POSTE;
          if (libre(e, qx, qy, PR)) { x.push(qx); y.push(qy); s.push(a); nx.push(-uy * cote); ny.push(ux * cote); }
        }
      }
      fin.push(x.length);
    }
    return (DER_P = POSTES[cle] = { cle: cle, x: x, y: y, s: s, nx: nx, ny: ny, deb: deb, fin: fin, t: [], g: grille(e) });
  }
  function champPoste(e, P, p) {
    if (!P.t[p]) { var n = P.g.n; P.t[p] = remplir(P.g, caseDe(e, n, P.y[p]) * n + caseDe(e, n, P.x[p]), new Uint16Array(n * n)); }
    return P.t[p];
  }

  // L'adversaire de c le plus proche du point (x, y), debout (−1 : aucun).
  function adversaireProche(e, c, x, y, k) {
    var qui = -1, mieux = 1e15;
    for (var b = 0; b < e.nc; b++) {
      if (!e.ac[b] || e.eq[b] === e.eq[c] || !debout(e, b, k)) continue;
      var dx = e.px[b] - x, dy = e.py[b] - y, d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; qui = b; }
    }
    return qui;
  }

  // Premier mineur (autre que c) posté au bord de la voie v, entre l'abscisse s0 et « loin » unités plus bas :
  // [abscisse où il attrapera ce qui passe, mineur], ou null.
  var GUET = [0, 0];
  function guetteur(e, c, v, s0, loin, k) {
    var V = geo(e).voies[v], B2 = (BRAS + 80) * (BRAS + 80);
    for (var s = s0 + 300; s <= s0 + loin && s < V.L - ZONE_FIN; s += 450) {
      if (!prenable(V, s)) continue;
      var p = pointVoie(V, s);
      for (var b = 0; b < e.nc; b++) {
        if (b === c || !e.ac[b] || !debout(e, b, k)) continue;
        var dx = e.px[b] - p[0], dy = e.py[b] - p[1];
        if (dx * dx + dy * dy < B2) { GUET[0] = s; GUET[1] = b; return GUET; }
      }
    }
    return null;
  }
  // Un wagonnet se voit dès qu'il sort de sa galerie.
  var VU_DES = ZONE_TUNNEL - 400;

  function penser(e, c, F, alea, k) {
    var P = postes(e), G = P.g, n = G.n, x = e.px[c], y = e.py[c], moi = caseDe(e, n, y) * n + caseDe(e, n, x), i, j, p;
    var vw = Math.max(1, vitesseWagon(e, k)), vr = Math.max(40, vitesseMax(e, c) - 12), horizon = vw * F.loin;
    var mieux = 0, but = -1, vol = -1, voies = geo(e).voies;
    // Peut-il bousculer un rival d'ici qu'il arrive ? (coup d'épaule permis et bientôt rechargé)
    var bouscule = (e.fl & F_CHARGE) && e.cr[c] - k < 20;
    for (i = 0; i < CMAX; i++) {
      var o = e.co[i], ws = e.cs[i];
      if (ws < VU_DES || !e.cm[i] || o === PIEGE || voies[0].L - ws < 600) continue;
      for (var v = 0; v < voies.length; v++) {
        if (!(e.cm[i] & (1 << v))) continue;
        // Une roche piège le suit de près : les prudents le laissent passer (sauf un gros, qu'ils prennent moins volontiers).
        var suivi = false;
        if (!F.avide) for (j = 0; j < CMAX; j++) if (e.co[j] === PIEGE && (e.cm[j] & (1 << v)) && e.cs[j] >= VU_DES && e.cs[j] < ws && ws - e.cs[j] < vw * 12) suivi = true;
        // Un autre mineur est déjà posté plus haut : il l'attrapera avant (un coéquipier : inutile d'y aller).
        var gu = guetteur(e, c, v, ws, horizon, k), sg = gu ? gu[0] : 1e9, qg = gu ? gu[1] : -1, alli = gu ? e.eq[qg] === e.eq[c] : false;
        for (p = P.deb[v]; p < P.fin[v]; p++) {
          var sp = P.s[p] - 600;
          if (sp <= ws + 100) continue;
          var ta = Math.trunc((sp - ws) / vw);
          if (ta > F.loin) continue;
          var d = distCase(champPoste(e, P, p), n, moi);
          if (d === INF) continue;
          var tr = Math.trunc(d * CASE * 85 / 100 / vr) + 3;
          if (tr > ta) continue;
          var val = Math.trunc(VALEUR[o] * 8000 / (ta + (tr >> 1) + 20));
          if (suivi) val = o === 3 ? val >> 1 : 0;
          // Un rival le garde plus haut : il le bouscule pour le lui prendre (s'il peut charger), sinon il n'y
          // compte guère ; un coéquipier : inutile d'y aller.
          var qui = -1;
          if (sp > sg) { if (alli) val = 0; else if (bouscule) { val = Math.trunc(val * F.vole / 100); qui = qg; } else val >>= 2; }
          if (val > mieux) { mieux = val; but = p; vol = qui; }
        }
      }
    }
    var tx, ty, cible = -1;
    if (but < 0) {
      // Rien à prendre pour l'instant : il attend au poste le plus proche, plutôt en haut de sa voie.
      var bd = 1e9;
      for (p = 0; p < P.x.length; p++) {
        var dp = distCase(champPoste(e, P, p), n, moi);
        if (dp === INF) continue;
        var sc = dp * CASE + (P.s[p] >> 2);
        if (sc < bd) { bd = sc; but = p; }
      }
    }
    if (but < 0) { var d0 = caseDepart(e, e.sd[c]); tx = d0[0]; ty = d0[1]; }
    else {
      // Il vise le bord du quai (un peu à côté s'il est maladroit : le long du rail, ou en retrait du bord, d'où
      // son bras n'atteint plus toujours le wagonnet).
      var le = F.err ? alea(2 * F.err + 1) - F.err : 0, retrait = F.err ? alea(F.err + 1) - 30 : -30;
      tx = P.x[but] - P.ny[but] * le + P.nx[but] * retrait;
      ty = P.y[but] + P.nx[but] * le + P.ny[but] * retrait;
      // Il va prendre le cristal d'un rival posté plus haut : il le bouscule.
      if (vol >= 0) cible = vol;
      // Un adversaire est mieux placé pour ce poste : il le bouscule.
      else if ((e.fl & F_CHARGE) && mieux > 0) {
        var b = adversaireProche(e, c, P.x[but], P.y[but], k);
        if (b >= 0) {
          var bx = e.px[b] - P.x[but], by = e.py[b] - P.y[but], mx = x - P.x[but], my = y - P.y[but], cx = e.px[b] - x, cy = e.py[b] - y;
          if (bx * bx + by * by < mx * mx + my * my && cx * cx + cy * cy < F.portee * F.portee) cible = b;
        }
      }
    }
    e.rex[c] = tx; e.rey[c] = ty; e.rc[c] = cible; e.rq[c] = but;
    var w = etape(e, c, tx, ty, but);
    e.rwx[c] = w[0]; e.rwy[c] = w[1];
  }

  // Distance au carré du point (x, y) au plus proche des points de la liste [x0, y0, x1, y1…].
  function plusPres(l, x, y) {
    var m = 1e15;
    for (var i = 0; i < l.length; i += 2) { var dx = l[i] - x, dy = l[i + 1] - y, d2 = dx * dx + dy * dy; if (d2 < m) m = d2; }
    return m;
  }
  // Une roche piège qu'il a remarquée va passer à portée de son bras dans les « vue » prochains ticks : le
  // point où s'écarter (parmi huit pas de côté, celui qui l'éloigne le plus des roches), ou null.
  var ROCHES = [];
  function fuite(e, c, F, k) {
    var g = geo(e), vw = vitesseWagon(e, k), x = e.px[c], y = e.py[c], i, t, d;
    var loin = vw * F.vue + BRAS + 1500;
    ROCHES.length = 0;
    for (i = 0; i < CMAX; i++) {
      if (e.co[i] !== PIEGE || !e.cm[i] || e.cs[i] < VU_DES) continue;
      for (var v = 0; v < g.voies.length; v++) {
        if (!(e.cm[i] & (1 << v))) continue;
        if ((e.cid[i] * 37 + v * 5 + c * 11 + 7) % 100 >= F.voit) continue; // il ne l'a pas remarquée
        var V = g.voies[v], p0 = pointVoie(V, e.cs[i]);
        if (abs(p0[0] - x) + abs(p0[1] - y) > 2 * loin) continue;
        for (t = 0; t <= F.vue; t += 3) {
          var s = e.cs[i] + vw * t;
          if (s >= V.L) break;
          if (!prenable(V, s)) continue;
          var p = pointVoie(V, s);
          ROCHES.push(p[0], p[1]);
        }
      }
    }
    if (!ROCHES.length) return null;
    var seuil = BRAS + F.marge;
    if (plusPres(ROCHES, x, y) >= seuil * seuil) return null;
    var best = -1, fx = x, fy = y;
    for (d = 0; d < 64; d += 8) {
      var cx = x + Math.trunc(TR.cosinus(d) * 800 / 1024), cy = y + Math.trunc(TR.sinus(d) * 800 / 1024);
      if (!libre(e, cx, cy, PR - 40) || !vue(e, x, y, cx, cy)) continue;
      var m = plusPres(ROCHES, cx, cy);
      if (m > best) { best = m; fx = cx; fy = cy; }
    }
    return best < 0 ? null : [fx, fy];
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (!debout(e, c, k) || enCharge(e, c, k)) return ordres;
    var f = (e.fl & F_PIEGE) ? fuite(e, c, F, k) : null;
    if (f) {
      // Il s'écarte du rail ; il réfléchira de nouveau juste après.
      e.rex[c] = f[0]; e.rey[c] = f[1]; e.rwx[c] = f[0]; e.rwy[c] = f[1]; e.rc[c] = -1; e.rq[c] = -1; e.rk[c] = k + 3;
    } else if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var final = e.rwx[c] === e.rex[c] && e.rwy[c] === e.rey[c];
    if (!final && !f) {
      // En route vers une étape : arrivé près d'elle, la suivante.
      var ax = e.rwx[c] - e.px[c], ay = e.rwy[c] - e.py[c];
      if (ax * ax + ay * ay < 600 * 600) {
        var w = etape(e, c, e.rex[c], e.rey[c], e.rq[c]);
        e.rwx[c] = w[0]; e.rwy[c] = w[1]; final = w[0] === e.rex[c] && w[1] === e.rey[c];
      }
    }
    var j = f ? diriger(e, c, f[0], f[1], false) : diriger(e, c, e.rwx[c], e.rwy[c], final), charge = false;
    var b = e.rc[c];
    if (b >= 0 && (e.fl & F_CHARGE) && k >= e.cr[c] && e.ac[b] && debout(e, b, k) && alea(100) < F.ose) {
      var dx = e.px[b] + e.vx[b] * 3 - e.px[c], dy = e.py[b] + e.vy[b] * 3 - e.py[c];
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
