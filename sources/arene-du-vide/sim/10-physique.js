  // =============================================================================================
  // Physique : solides, grille de recherche, déplacement d'un corps, rayons.
  // Une seule fonction de déplacement (mouvoir) sert à la simulation (robots, contrôle des positions)
  // et à l'appareil (prédiction du joueur : outils.physique), pour que le pilote réagisse sans attendre.
  // =============================================================================================

  // Solide : { x0, y0, z0, x1, y1, z1, r, h0, h1, m }
  //   r : 0 bloc ; 1 rampe qui monte le long de x (dessus h0 en x0, h1 en x1) ; 2 rampe le long de z.
  //   m : matière (rendu seulement).
  var EPS = 1e-4;

  function hautEn(s, x, z) {
    if (s.r === 1) return s.h0 + (s.h1 - s.h0) * (borne(x, s.x0, s.x1) - s.x0) / (s.x1 - s.x0);
    if (s.r === 2) return s.h0 + (s.h1 - s.h0) * (borne(z, s.z0, s.z1) - s.z0) / (s.z1 - s.z0);
    return s.y1;
  }
  // Dessus le plus haut d'un solide sous l'emprise [x0, x1] × [z0, z1] (rampe : à son bout le plus haut).
  function hautSous(s, x0, x1, z0, z1) {
    if (s.r === 1) return hautEn(s, s.h1 > s.h0 ? Math.min(x1, s.x1) : Math.max(x0, s.x0), 0);
    if (s.r === 2) return hautEn(s, 0, s.h1 > s.h0 ? Math.min(z1, s.z1) : Math.max(z0, s.z0));
    return s.y1;
  }

  // Grille de recherche : cases de 4 m, chacune avec la liste des solides qui la touchent.
  function batirGrille(A) {
    var T = 4, b = A.borne + 12, n = Math.ceil(2 * b / T), cases = [], i;
    for (i = 0; i < n * n; i++) cases.push([]);
    for (i = 0; i < A.S.length; i++) {
      var s = A.S[i];
      var ax = borne(Math.floor((s.x0 + b) / T), 0, n - 1), bx = borne(Math.floor((s.x1 + b) / T), 0, n - 1);
      var az = borne(Math.floor((s.z0 + b) / T), 0, n - 1), bz = borne(Math.floor((s.z1 + b) / T), 0, n - 1);
      for (var cz = az; cz <= bz; cz++) for (var cx = ax; cx <= bx; cx++) cases[cz * n + cx].push(i);
    }
    A.G = { o: -b, T: T, n: n, c: cases };
    A.marque = new Int32Array(A.S.length + 1);
    A.tampon = 1;
    A.res = [];
  }

  // Solides qui touchent l'emprise [x0, x1] × [z0, z1] : indices dans A.res, renvoie leur nombre.
  function requete(A, x0, x1, z0, z1) {
    var G = A.G, n = G.n, T = G.T, o = G.o, res = A.res, nb = 0;
    if (++A.tampon > 2000000000) { A.tampon = 1; A.marque.fill(0); }
    var tp = A.tampon, mq = A.marque;
    var ax = borne(Math.floor((x0 - o) / T), 0, n - 1), bx = borne(Math.floor((x1 - o) / T), 0, n - 1);
    var az = borne(Math.floor((z0 - o) / T), 0, n - 1), bz = borne(Math.floor((z1 - o) / T), 0, n - 1);
    for (var cz = az; cz <= bz; cz++) for (var cx = ax; cx <= bx; cx++) {
      var L = G.c[cz * n + cx];
      for (var i = 0; i < L.length; i++) { var k = L[i]; if (mq[k] !== tp) { mq[k] = tp; res[nb++] = k; } }
    }
    return nb;
  }

  // Le corps posé en (x, y, z) ne touche aucun solide ?
  function libre(A, x, y, z) {
    var r = R.rayon - 0.01, h = R.hauteur, x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r;
    var nb = requete(A, x0, x1, z0, z1);
    for (var i = 0; i < nb; i++) {
      var s = A.S[A.res[i]];
      if (!(x0 < s.x1 && x1 > s.x0 && z0 < s.z1 && z1 > s.z0)) continue;
      if (y < hautSous(s, x0, x1, z0, z1) - 0.02 && y + h > s.y0 + 0.02) return false;
    }
    return true;
  }

  // Sol sous le point (x, z), entre y − bas et y + haut : hauteur du dessus le plus haut, ou −INF.
  function solSous(A, x, y, z, bas, haut, r) {
    r = r === undefined ? R.rayon : r;
    var x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r, nb = requete(A, x0, x1, z0, z1), sol = -INF;
    for (var i = 0; i < nb; i++) {
      var s = A.S[A.res[i]];
      if (!(x0 < s.x1 - EPS && x1 > s.x0 + EPS && z0 < s.z1 - EPS && z1 > s.z0 + EPS)) continue;
      var hs = hautSous(s, x0, x1, z0, z1);
      if (hs <= y + haut && hs >= y - bas && hs > sol) sol = hs;
    }
    return sol;
  }

  // Un pas horizontal sur un axe (0 : x, 1 : z) : glisse contre les murs, monte les marches.
  function axeH(A, c, axe, dep) {
    if (dep === 0) return;
    var r = R.rayon, h = R.hauteur;
    var nx = axe === 0 ? c.x + dep : c.x, nz = axe === 1 ? c.z + dep : c.z;
    var x0 = nx - r, x1 = nx + r, z0 = nz - r, z1 = nz + r;
    var nb = requete(A, x0, x1, z0, z1), monte = -INF, bloque = false, lim = dep > 0 ? INF : -INF;
    for (var i = 0; i < nb; i++) {
      var s = A.S[A.res[i]];
      if (!(x0 < s.x1 - EPS && x1 > s.x0 + EPS && z0 < s.z1 - EPS && z1 > s.z0 + EPS)) continue;
      var hs = hautSous(s, x0, x1, z0, z1);
      if (!(c.y < hs - EPS && c.y + h > s.y0 + EPS)) continue;
      if (hs - c.y <= R.marche && (c.s || (c.vy <= 0 && hs - c.y <= 0.3))) { if (hs > monte) monte = hs; continue; }
      bloque = true;
      if (axe === 0) lim = dep > 0 ? Math.min(lim, s.x0 - r - 2 * EPS) : Math.max(lim, s.x1 + r + 2 * EPS);
      else lim = dep > 0 ? Math.min(lim, s.z0 - r - 2 * EPS) : Math.max(lim, s.z1 + r + 2 * EPS);
    }
    var cur = axe === 0 ? c.x : c.z;
    if (!bloque && monte > -INF && !libre(A, nx, monte + 0.005, nz)) { bloque = true; lim = cur; }
    if (bloque) {
      var nv = dep > 0 ? Math.max(cur, Math.min(cur + dep, lim)) : Math.min(cur, Math.max(cur + dep, lim));
      if (axe === 0) { c.x = nv; c.vx = 0; } else { c.z = nv; c.vz = 0; }
      return;
    }
    if (monte > -INF) { c.y = monte; c.s = 1; if (c.vy < 0) c.vy = 0; }
    if (axe === 0) c.x = nx; else c.z = nz;
  }

  // Un pas vertical : atterrit sur le sol, se cogne au plafond.
  function axeV(A, c, dep) {
    var r = R.rayon, h = R.hauteur, x0 = c.x - r, x1 = c.x + r, z0 = c.z - r, z1 = c.z + r;
    var nb = requete(A, x0, x1, z0, z1), ny = c.y + dep, i, s;
    if (dep <= 0) {
      var sol = -INF;
      for (i = 0; i < nb; i++) {
        s = A.S[A.res[i]];
        if (!(x0 < s.x1 - EPS && x1 > s.x0 + EPS && z0 < s.z1 - EPS && z1 > s.z0 + EPS)) continue;
        var hs = hautSous(s, x0, x1, z0, z1);
        if (hs <= c.y + 0.02 && hs >= ny - EPS && hs > sol) sol = hs;
      }
      if (sol > -INF) { c.y = sol; if (c.vy < 0) c.vy = 0; c.s = 1; c.d2 = 0; }
      else { c.y = ny; c.s = 0; }
      return;
    }
    var plaf = INF;
    for (i = 0; i < nb; i++) {
      s = A.S[A.res[i]];
      if (!(x0 < s.x1 - EPS && x1 > s.x0 + EPS && z0 < s.z1 - EPS && z1 > s.z0 + EPS)) continue;
      if (s.y0 >= c.y + h - 0.02 && s.y0 <= ny + h && s.y0 < plaf) plaf = s.y0;
    }
    if (plaf < INF) { c.y = plaf - h - EPS; c.vy = 0; } else c.y = ny;
    c.s = 0;
  }

  // Gravité au point du corps : 1, ou la valeur de la zone de gravité faible où il se trouve.
  function graviteEn(A, x, y, z) {
    for (var i = 0; i < A.grav.length; i++) {
      var g = A.grav[i];
      if (x > g.x0 && x < g.x1 && z > g.z0 && z < g.z1 && y > g.y0 && y < g.y1) return g.g;
    }
    return 1;
  }

  // Ascenseur où se trouve le corps (colonne de rayon ascenseurRayon, du pied jusqu'à 0,6 m au-dessus du
  // palier), ou null.
  function ascenseurEn(A, c) {
    for (var i = 0; i < A.asc.length; i++) {
      var a = A.asc[i];
      if (dist2h(c.x, c.z, a.x, a.z) < a.r * a.r && c.y >= a.y - 0.3 && c.y < a.h + 0.6) return a;
    }
    return null;
  }
  // Zone dangereuse où sont les pieds du corps (sorte, ou −1). Marge : le corps entier, pas seulement son centre.
  function dangerEn(A, x, y, z, marge) {
    var m = marge === undefined ? R.rayon * 0.5 : marge;
    for (var i = 0; i < A.dangers.length; i++) {
      var d = A.dangers[i];
      if (x > d.x0 - m && x < d.x1 + m && z > d.z0 - m && z < d.z1 + m && y < d.y1 + 0.05 && y + R.hauteur > d.y0) return d.s;
    }
    return -1;
  }

  // Déplace un corps pendant dt secondes.
  //   c : { x, y, z, vx, vy, vz, s (au sol), d2 (double saut fait), l (lacet), pd, tc (délais en s), tp (téléportations) }
  //   mx, mz : direction voulue dans le monde (longueur 0 à 1) ; saut : saut demandé à ce pas ; vit : × vitesse.
  // Renvoie 0, ou 1 (tremplin), 2 (téléporteur), 4 (saut), 8 (double saut), 16 (atterrissage),
  // 32 (pris par un ascenseur), 64 (sorti de l'ascenseur au palier) : additionnés.
  function mouvoir(A, c, mx, mz, saut, dt, vit) {
    var ev = 0, g = graviteEn(A, c.x, c.y + 0.9, c.z), V = R.vitesse * (vit || 1);
    var vx = mx * V, vz = mz * V, dx, dz, d, p;
    if (c.s) {
      dx = vx - c.vx; dz = vz - c.vz; d = F.sqrt(dx * dx + dz * dz);
      p = (mx === 0 && mz === 0 ? R.frein * V : R.accelSol) * dt;
      if (d <= p) { c.vx = vx; c.vz = vz; } else { c.vx += dx * p / d; c.vz += dz * p / d; }
    } else if (mx !== 0 || mz !== 0) {
      var av = F.sqrt(c.vx * c.vx + c.vz * c.vz), lim = av > V ? av : V;
      dx = vx - c.vx; dz = vz - c.vz; d = F.sqrt(dx * dx + dz * dz);
      p = R.accelAir * (g < 1 ? 1.5 : 1) * dt;
      if (d > EPS) { c.vx += d <= p ? dx : dx * p / d; c.vz += d <= p ? dz : dz * p / d; }
      var nv = F.sqrt(c.vx * c.vx + c.vz * c.vz);
      if (nv > lim) { c.vx = c.vx * lim / nv; c.vz = c.vz * lim / nv; }
    }
    if (saut) {
      if (c.s) { c.vy = R.saut; c.s = 0; ev |= 4; }
      else if (!c.d2) { c.vy = c.vy > R.saut2 ? c.vy : R.saut2; c.d2 = 1; ev |= 8; }
    }
    var avant = c.s, porte = 0;
    // ascenseur : le pilote entré par le pied (ou déjà en train de monter) est porté jusqu'au palier, puis
    // poussé vers la sortie ; celui qui tombe dans la colonne depuis le haut est repris au pied
    if (A.asc.length) {
      var as = ascenseurEn(A, c);
      if (as && (c.y <= as.y + 0.6 || c.vy > 1)) {
        if (c.y >= as.h - 0.05) {
          // arrivé en haut en montant : petit saut vers le palier (une seule fois ; ensuite il retombe librement)
          if (c.vy > R.ascenseur * 0.5) {
            ev |= 64;
            c.vx = F.sin(as.dl) * R.ascenseurSortie; c.vz = -F.cos(as.dl) * R.ascenseurSortie;
            c.vy = R.ascenseurHop; c.s = 0;
          }
        } else {
          if (c.vy < R.ascenseur * 0.9) ev |= 32;
          c.vy = c.vy > R.ascenseur ? c.vy - R.gravite * dt : R.ascenseur;
          if (c.vy < R.ascenseur) c.vy = R.ascenseur;
          // ramené doucement au milieu de la colonne
          c.vx += ((as.x - c.x) * 6 - c.vx) * (dt * 4 > 1 ? 1 : dt * 4);
          c.vz += ((as.z - c.z) * 6 - c.vz) * (dt * 4 > 1 ? 1 : dt * 4);
          c.s = 0; c.d2 = 0; porte = 1;
        }
      }
    }
    if (!porte) c.vy -= R.gravite * g * dt;
    if (c.vy < -R.chuteMax) c.vy = -R.chuteMax;
    // sous-pas de 0,3 m au plus
    var v = abs(c.vx) + abs(c.vy) + abs(c.vz), n = Math.min(10, Math.max(1, Math.ceil(v * dt / 0.3))), e = dt / n;
    var tombait = !c.s && c.vy < -2;
    for (var i = 0; i < n; i++) {
      axeH(A, c, 0, c.vx * e);
      axeH(A, c, 1, c.vz * e);
      axeV(A, c, c.vy * e);
    }
    // collé au sol dans une descente (rampe, marche) : pas de petits sauts
    if (avant && !c.s && !(ev & 12) && c.vy <= 0) {
      var sol = solSous(A, c.x, c.y, c.z, 0.6, 0.02);
      if (sol > -INF) { c.y = sol; c.vy = 0; c.s = 1; c.d2 = 0; }
    }
    if (tombait && c.s) ev |= 16;
    if (c.pd > 0) c.pd -= dt;
    if (c.tc > 0) c.tc -= dt;
    ev |= declencheurs(A, c);
    return ev;
  }

  // Tremplins et téléporteurs touchés par le corps.
  function declencheurs(A, c) {
    var i, ev = 0;
    if (!(c.pd > 0)) for (i = 0; i < A.pads.length; i++) {
      var p = A.pads[i];
      if (dist2h(c.x, c.z, p.x, p.z) < p.r * p.r && c.y >= p.y - 0.4 && c.y <= p.y + 0.9) {
        c.vx = p.vx; c.vy = p.vy; c.vz = p.vz; c.s = 0; c.d2 = 0; c.pd = 0.6; c.y += 0.05; ev |= 1;
        break;
      }
    }
    if (!(c.tc > 0)) for (i = 0; i < A.teles.length; i++) {
      var t = A.teles[i];
      if (dist2h(c.x, c.z, t.x, t.z) < t.r * t.r && c.y >= t.y - 0.4 && c.y <= t.y + 1.6) {
        var vh = F.sqrt(c.vx * c.vx + c.vz * c.vz);
        if (vh < 4) vh = 4;
        c.x = t.dx; c.y = t.dy; c.z = t.dz; c.l = t.dl;
        c.vx = F.sin(t.dl) * vh; c.vz = -F.cos(t.dl) * vh; if (c.vy < 0) c.vy = 0;
        c.tp = ((c.tp | 0) + 1) % 1000; c.tc = 0.6; c.s = 0;
        ev |= 2;
        break;
      }
    }
    return ev;
  }

  // --- Rayons ------------------------------------------------------------------------------
  // Entrée du segment o + t·d (d unitaire) dans un solide : t ≥ 0, ou INF.
  function rayonSolide(s, ox, oy, oz, dx, dy, dz) {
    var t0 = -INF, t1 = INF, a, b, u;
    if (abs(dx) < 1e-12) { if (ox <= s.x0 || ox >= s.x1) return INF; }
    else { a = (s.x0 - ox) / dx; b = (s.x1 - ox) / dx; if (a > b) { u = a; a = b; b = u; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (abs(dz) < 1e-12) { if (oz <= s.z0 || oz >= s.z1) return INF; }
    else { a = (s.z0 - oz) / dz; b = (s.z1 - oz) / dz; if (a > b) { u = a; a = b; b = u; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (abs(dy) < 1e-12) { if (oy <= s.y0 || oy >= s.y1) return INF; }
    else { a = (s.y0 - oy) / dy; b = (s.y1 - oy) / dy; if (a > b) { u = a; a = b; b = u; } if (a > t0) t0 = a; if (b < t1) t1 = b; }
    if (s.r) {
      // sous le plan de la rampe : y − h0 − k·(u − u0) ≤ 0 le long du rayon (A0 + B·t ≤ 0)
      var k, A0, B;
      if (s.r === 1) { k = (s.h1 - s.h0) / (s.x1 - s.x0); A0 = oy - s.h0 - k * (ox - s.x0); B = dy - k * dx; }
      else { k = (s.h1 - s.h0) / (s.z1 - s.z0); A0 = oy - s.h0 - k * (oz - s.z0); B = dy - k * dz; }
      if (abs(B) < 1e-12) { if (A0 > 0) return INF; }
      else if (B > 0) { u = -A0 / B; if (u < t1) t1 = u; }
      else { u = -A0 / B; if (u > t0) t0 = u; }
    }
    if (t1 < t0 || t1 < 0) return INF;
    return t0 > 0 ? t0 : 0;
  }

  // Premier solide touché par le segment o + t·d, t ∈ [0, max] (d unitaire) : t, ou max si rien.
  // Parcourt la grille case par case (dans le plan x, z) : un long rayon reste rapide.
  function rayon(A, ox, oy, oz, dx, dy, dz, max) {
    var G = A.G, T = G.T, n = G.n, o = G.o, best = max;
    if (++A.tampon > 2000000000) { A.tampon = 1; A.marque.fill(0); }
    var tp = A.tampon, mq = A.marque;
    var cx = Math.floor((ox - o) / T), cz = Math.floor((oz - o) / T);
    var px = dx > 1e-12 ? 1 : dx < -1e-12 ? -1 : 0, pz = dz > 1e-12 ? 1 : dz < -1e-12 ? -1 : 0;
    var tmx = px ? ((o + (cx + (px > 0 ? 1 : 0)) * T) - ox) / dx : INF, tdx = px ? T / abs(dx) : INF;
    var tmz = pz ? ((o + (cz + (pz > 0 ? 1 : 0)) * T) - oz) / dz : INF, tdz = pz ? T / abs(dz) : INF;
    var t = 0, garde = 0;
    while (t <= best && garde++ < 400) {
      if (cx >= 0 && cz >= 0 && cx < n && cz < n) {
        var L = G.c[cz * n + cx];
        for (var i = 0; i < L.length; i++) {
          var k = L[i];
          if (mq[k] === tp) continue;
          mq[k] = tp;
          var th = rayonSolide(A.S[k], ox, oy, oz, dx, dy, dz);
          if (th < best) best = th;
        }
      } else if ((cx < 0 && px <= 0) || (cx >= n && px >= 0) || (cz < 0 && pz <= 0) || (cz >= n && pz >= 0)) break;
      if (!px && !pz) break;
      if (tmx < tmz) { t = tmx; tmx += tdx; cx += px; } else { t = tmz; tmz += tdz; cz += pz; }
    }
    return best;
  }

  // Portes automatiques fermées (po : état des portes, 1 = ouverte) : entrée du segment dans la première, ou max.
  // Elles n'arrêtent jamais un pilote (une porte s'ouvre dès qu'il approche) : seulement les tirs des robots,
  // les boules, les éclats et la vue des robots ; sur l'appareil, le rayon du joueur.
  function rayonPortes(A, po, ox, oy, oz, dx, dy, dz, max) {
    var best = max;
    if (!po) return best;
    for (var i = 0; i < A.portes.length; i++) {
      if (po[i]) continue;
      var t = rayonSolide(A.portes[i], ox, oy, oz, dx, dy, dz);
      if (t < best) best = t;
    }
    return best;
  }

  // Vue dégagée entre deux points ?
  function vueLibre(A, ax, ay, az, bx, by, bz) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, d = F.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.01) return true;
    return rayon(A, ax, ay, az, dx / d, dy / d, dz / d, d) >= d - 0.05;
  }
  // Vue dégagée, portes fermées comprises.
  function vueLibreP(A, po, ax, ay, az, bx, by, bz) {
    if (!vueLibre(A, ax, ay, az, bx, by, bz)) return false;
    if (!po || !A.portes.length) return true;
    var dx = bx - ax, dy = by - ay, dz = bz - az, d = F.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.01) return true;
    return rayonPortes(A, po, ax, ay, az, dx / d, dy / d, dz / d, d) >= d - 0.05;
  }

  // Entrée d'un rayon dans un pilote debout en (px, py, pz) : corps (cylindre de 0,45 m jusqu'à 1,38 m)
  // ou tête (boule de 0,27 m à 1,6 m). Renvoie [t, zone (0 corps, 1 tête)] ou null.
  var COUP = [0, 0];
  function rayonPilote(px, py, pz, ox, oy, oz, dx, dy, dz, max) {
    var best = INF, zone = 0;
    // tête
    var hx = ox - px, hy = oy - (py + 1.6), hz = oz - pz;
    var b = hx * dx + hy * dy + hz * dz, c = hx * hx + hy * hy + hz * hz - 0.27 * 0.27, D = b * b - c;
    if (D >= 0) { var th = -b - F.sqrt(D); if (th >= 0 && th < best) { best = th; zone = 1; } }
    // corps : cylindre vertical
    var ex = ox - px, ez = oz - pz, a2 = dx * dx + dz * dz;
    if (a2 > 1e-12) {
      var b2 = ex * dx + ez * dz, c2 = ex * ex + ez * ez - 0.45 * 0.45, D2 = b2 * b2 - a2 * c2;
      if (D2 >= 0) {
        var r2 = F.sqrt(D2), ta = (-b2 - r2) / a2, tb = (-b2 + r2) / a2;
        // morceau du rayon dans le cylindre infini, puis coupé aux hauteurs du corps
        var ya = oy + dy * ta, yb = oy + dy * tb, lo = py, hi = py + 1.38;
        var t0 = ta, t1 = tb;
        if (abs(dy) > 1e-12) {
          var u0 = (lo - oy) / dy, u1 = (hi - oy) / dy;
          if (u0 > u1) { var w = u0; u0 = u1; u1 = w; }
          if (u0 > t0) t0 = u0;
          if (u1 < t1) t1 = u1;
        } else if (oy < lo || oy > hi) t0 = INF;
        if (t0 <= t1 && t1 >= 0 && ya === ya && yb === yb) { var tc = t0 > 0 ? t0 : 0; if (tc < best) { best = tc; zone = 0; } }
      }
    }
    if (best > max) return null;
    COUP[0] = best; COUP[1] = zone;
    return COUP;
  }
