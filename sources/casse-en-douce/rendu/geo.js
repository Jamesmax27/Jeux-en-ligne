/*
 * Casse en Douce : constructeur de géométrie -> window.CED_GEO (classe Geo)
 *
 * Un sommet (40 octets) : position (3 flottants), normale (3 octets signés + drapeau), couleur (3 octets + émissif), pénombre (3 octets + matière),
 * lampes (1 octet + 3 libres), coordonnées de matière (2 flottants, en mètres, ou dans l'atlas des images), case de la carte de lumière (2 entiers courts, × 8).
 *
 *   g.placer(x, y, z, angle, ex)       repère du meuble (angle autour de y ; ex : échelle en largeur) ; remet le repère local à zéro
 *   g.bouger(dx, dy, dz, rx, ry, rz)   repère local emboîté (rotations en radians, dans l'ordre y, x, z) ; g.revenir() en sort
 *   g.couleur(r, v, b) g.gris(k) g.emissif(e) g.matiere(m) g.teintable(oui)   état courant ; CED_MATIERES.N donne les numéros de matière
 *   g.boite(cx, cy, cz, lx, ly, lz, faces, biseau)   boîte aux arêtes arrondies (biseau automatique ; 0 : arêtes vives)
 *   g.cylindre(cx, y0, cz, r0, r1, h, n, bouchons)   axe y ; bouchons : 1 haut, 2 bas
 *   g.boule(cx, cy, cz, rx, ry, rz, n, m)
 *   g.tour(cx, y0, cz, profil, n, o)                 pièce tournée : profil [[rayon, hauteur], …] de bas en haut ; angle vif : répéter le point
 *   g.tube(points, r, n, o)                          tige ronde le long de points [[x, y, z], …] ; r nombre ou liste ; o.bouts
 *   g.anneau(cx, cy, cz, R, r, n, m, axe)            tore ; axe 'y' (posé à plat), 'z' (debout, face à z) ou 'x'
 *   g.coussin(cx, cy, cz, lx, ly, lz, rond, n)       bloc gonflé (coussin, matelas) ; rond 0 (boîte) à 1 (boule)
 *   g.profil(poly, cx, cy, cz, ep, plan)             plaque découpée : poly [[a, b], …] sens direct ; plan 'z' (a = x, b = y), 'y' (a = x, b = z), 'x' (a = z, b = y)
 *   g.nappe(f, nu, nv, o)                            surface f(u, v) -> [x, y, z] (u, v de 0 à 1) ; o.double : visible des deux côtés ; o.image : image de l'atlas étirée dessus
 *   g.moulure(points, x0, x1, …) -> voir g.corniche  profil [[avancée, hauteur], …] étiré le long de x local
 *   g.image(nom, cx, cy, cz, l, h, o)                image peinte (atlas), face à +z ; o.plat : posée à plat (face à +y) ; o.mat : 100 mate, 101 découpée, 102 écran, 103 vernie
 */
(function () {
  'use strict';
  var OCT = 40;
  function Geo() {
    this.cap = 2048; this.n = 0;
    this.agrandir(this.cap);
    this.idx = []; this.vidx = [];
    this.r = 1; this.v = 1; this.b = 1; this.em = 0; this.ma = 0; this.dr = 0;
    this.lumiere = null; this.L = new Float32Array(4);
    this.ox = 0; this.oy = 0; this.oz = 0; this.ax = 1; this.az = 0; this.ex = 1;
    this.loc = null; this.pile = [];
    this.verre = false; this.fin = 1; this.bis = -1; this.dec = 0;
    this.min = [1e9, 1e9, 1e9]; this.max = [-1e9, -1e9, -1e9];
  }
  var G = Geo.prototype;
  G.agrandir = function (cap) {
    var nb = new ArrayBuffer(cap * OCT);
    if (this.buf) new Uint8Array(nb).set(this.o);
    this.cap = cap; this.buf = nb; this.f = new Float32Array(nb); this.o = new Uint8Array(nb); this.s = new Int8Array(nb); this.c = new Uint16Array(nb);
  };
  G.couleur = function (r, v, b) { this.r = r > 1 ? 1 : r; this.v = v > 1 ? 1 : v; this.b = b > 1 ? 1 : b; return this; };
  G.gris = function (k) { return this.couleur(k, k, k); };
  G.emissif = function (e) { this.em = e || 0; return this; };
  G.matiere = function (m) { this.ma = m || 0; return this; };
  G.teintable = function (o) { this.dr = o ? 127 : 0; return this; };
  G.placer = function (x, y, z, angle, ex) { this.ox = x; this.oy = y; this.oz = z; this.ax = Math.cos(angle || 0); this.az = Math.sin(angle || 0); this.ex = ex || 1; this.loc = null; this.pile.length = 0; return this; };
  // repère local : matrice 3 × 4 (lignes)
  G.bouger = function (dx, dy, dz, rx, ry, rz) {
    var cx = Math.cos(rx || 0), sx = Math.sin(rx || 0), cy = Math.cos(ry || 0), sy = Math.sin(ry || 0), cz = Math.cos(rz || 0), sz = Math.sin(rz || 0);
    var a = [cy * cz + sy * sx * sz, -cy * sz + sy * sx * cz, sy * cx, dx || 0, cx * sz, cx * cz, -sx, dy || 0, -sy * cz + cy * sx * sz, sy * sz + cy * sx * cz, cy * cx, dz || 0];
    this.pile.push(this.loc);
    var p = this.loc;
    if (p) {
      var q = new Array(12);
      for (var l = 0; l < 3; l++) for (var c = 0; c < 4; c++) q[l * 4 + c] = p[l * 4] * a[c] + p[l * 4 + 1] * a[4 + c] + p[l * 4 + 2] * a[8 + c] + (c === 3 ? p[l * 4 + 3] : 0);
      this.loc = q;
    } else this.loc = a;
    return this;
  };
  G.revenir = function () { this.loc = this.pile.length ? this.pile.pop() : null; return this; };

  G.sommet = function (x, y, z, nx, ny, nz, u, w) {
    if (this.n >= this.cap) this.agrandir(this.cap * 2);
    var t = this.loc, a;
    if (t) {
      a = t[0] * x + t[1] * y + t[2] * z + t[3]; var b = t[4] * x + t[5] * y + t[6] * z + t[7]; z = t[8] * x + t[9] * y + t[10] * z + t[11]; x = a; y = b;
      a = t[0] * nx + t[1] * ny + t[2] * nz; b = t[4] * nx + t[5] * ny + t[6] * nz; nz = t[8] * nx + t[9] * ny + t[10] * nz; nx = a; ny = b;
    }
    x *= this.ex;
    var wx = this.ox + x * this.ax - z * this.az, wz = this.oz + x * this.az + z * this.ax, wy = this.oy + y;
    var wnx = nx * this.ax - nz * this.az, wnz = nx * this.az + nz * this.ax;
    var i = this.n, q = i * 10, k = i * OCT, o = this.o, f = this.f, s = this.s, L = this.L;
    f[q] = wx; f[q + 1] = wy; f[q + 2] = wz;
    s[k + 12] = Math.round(wnx * 127); s[k + 13] = Math.round(ny * 127); s[k + 14] = Math.round(wnz * 127); s[k + 15] = this.dr;
    o[k + 16] = this.r * 255 + 0.5; o[k + 17] = this.v * 255 + 0.5; o[k + 18] = this.b * 255 + 0.5; o[k + 19] = Math.min(1, this.em) * 255 + 0.5;
    if (this.lumiere) this.lumiere(wx, wy, wz, wnx, ny, wnz, L); else { L[0] = L[1] = L[2] = 0.5; L[3] = 0; }
    o[k + 20] = Math.min(255, L[0] * 127.5 + 0.5); o[k + 21] = Math.min(255, L[1] * 127.5 + 0.5); o[k + 22] = Math.min(255, L[2] * 127.5 + 0.5); o[k + 23] = this.ma;
    o[k + 24] = Math.min(255, L[3] * 127.5 + 0.5); o[k + 25] = 0; o[k + 26] = 0; o[k + 27] = 0;
    f[q + 7] = u === undefined ? wx + wz : u; f[q + 8] = w === undefined ? wy : w;
    var mn = this.min, mx = this.max;
    if (wx < mn[0]) mn[0] = wx; if (wy < mn[1]) mn[1] = wy; if (wz < mn[2]) mn[2] = wz;
    if (wx > mx[0]) mx[0] = wx; if (wy > mx[1]) mx[1] = wy; if (wz > mx[2]) mx[2] = wz;
    this.n++;
    return i;
  };
  G.tri = function (a, b, c) { (this.verre ? this.vidx : this.idx).push(a, b, c); };
  // quadrilatère a, b, c, d (sens direct vu de face) ; uv facultatif [ua, va, ub, vb, uc, vc, ud, vd]
  G.quad = function (ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, nx, ny, nz, uv) {
    if (!uv) {
      // à plat : x et z ; debout : le long du bord bas, et la hauteur
      if (ny > 0.7 || ny < -0.7) uv = [ax, az, bx, bz, cx, cz, dx, dz];
      else if (Math.abs(nx) > Math.abs(nz)) uv = [az, ay, bz, by, cz, cy, dz, dy];
      else uv = [ax, ay, bx, by, cx, cy, dx, dy];
    }
    var a = this.sommet(ax, ay, az, nx, ny, nz, uv[0], uv[1]), b = this.sommet(bx, by, bz, nx, ny, nz, uv[2], uv[3]), c = this.sommet(cx, cy, cz, nx, ny, nz, uv[4], uv[5]), d = this.sommet(dx, dy, dz, nx, ny, nz, uv[6], uv[7]);
    this.tri(a, b, c); this.tri(a, c, d);
    return this;
  };
  // Boîte aux arêtes arrondies : chaque face garde sa normale, l'arrondi se lit entre deux faces (24 sommets, comme une boîte vive).
  var FB = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];   // axe, signe : +x −x +y −y +z −z
  G.boite = function (cx, cy, cz, lx, ly, lz, faces, biseau) {
    var h = [Math.abs(lx) / 2, Math.abs(ly) / 2, Math.abs(lz) / 2], c = [cx, cy, cz], mi = Math.min(h[0], h[1], h[2]) * 2;
    if (faces === undefined) faces = 63;
    var bi = biseau !== undefined ? biseau : this.bis >= 0 ? this.bis : Math.min(0.012, mi * 0.16);
    if (faces !== 63 || !this.fin) bi = 0;
    bi = Math.min(bi, mi * 0.49);
    // fil de la matière le long du plus grand côté ; décalage propre à chaque pièce
    var gd = h[0] >= h[1] ? (h[0] >= h[2] ? 0 : 2) : (h[1] >= h[2] ? 1 : 2);
    this.dec = (this.dec + 0.371) % 7; var du = this.dec * 0.83, dv = this.dec * 0.57;
    var V = [], f, i, p = [0, 0, 0], N = [0, 0, 0];
    for (f = 0; f < 6; f++) {
      if (!(faces & (1 << f))) { V.push(null); continue; }
      var ax = FB[f][0], sg = FB[f][1], a1 = (ax + 1) % 3, a2 = (ax + 2) % 3, ids = [];
      var au = a1 === gd ? a1 : a2 === gd ? a2 : (a1 === 1 ? a2 : a1), av = au === a1 ? a2 : a1;
      N[0] = N[1] = N[2] = 0; N[ax] = sg;
      for (i = 0; i < 4; i++) {
        var s1 = (i === 1 || i === 2) ? 1 : -1, s2 = i >= 2 ? 1 : -1;
        p[ax] = c[ax] + sg * h[ax]; p[a1] = c[a1] + s1 * (h[a1] - bi); p[a2] = c[a2] + s2 * (h[a2] - bi);
        ids.push(this.sommet(p[0], p[1], p[2], N[0], N[1], N[2], p[au] + du, p[av] + dv + f * 0.21));
      }
      V.push(ids);
      if (sg > 0) { this.tri(ids[0], ids[1], ids[2]); this.tri(ids[0], ids[2], ids[3]); } else { this.tri(ids[0], ids[2], ids[1]); this.tri(ids[0], ids[3], ids[2]); }
    }
    if (bi > 0) {
      // coin d'une face : indice selon les signes des deux autres axes
      var self = this;
      var coin = function (axe, sx) {   // sx : signes des trois axes ; rend le sommet de la face d'axe donné
        var f2 = axe * 2 + (sx[axe] > 0 ? 0 : 1), b1 = (axe + 1) % 3, b2 = (axe + 2) % 3, i1 = sx[b1] > 0, i2 = sx[b2] > 0;
        return V[f2][i2 ? (i1 ? 2 : 3) : (i1 ? 1 : 0)];
      };
      var e, sA, sB, sC, S = [0, 0, 0];
      for (e = 0; e < 3; e++) {        // arêtes parallèles à l'axe e, entre les faces A et B
        var A = (e + 1) % 3, B = (e + 2) % 3;
        for (sA = -1; sA <= 1; sA += 2) for (sB = -1; sB <= 1; sB += 2) {
          S[A] = sA; S[B] = sB; S[e] = -1; var a0 = coin(A, S), b0 = coin(B, S); S[e] = 1; var aa1 = coin(A, S), bb1 = coin(B, S);
          if (sA * sB > 0) { self.tri(a0, b0, bb1); self.tri(a0, bb1, aa1); } else { self.tri(a0, bb1, b0); self.tri(a0, aa1, bb1); }
        }
      }
      for (sA = -1; sA <= 1; sA += 2) for (sB = -1; sB <= 1; sB += 2) for (sC = -1; sC <= 1; sC += 2) {
        S[0] = sA; S[1] = sB; S[2] = sC; var v0 = coin(0, S), v1 = coin(1, S), v2 = coin(2, S);
        if (sA * sB * sC > 0) self.tri(v0, v1, v2); else self.tri(v0, v2, v1);
      }
    }
    return this;
  };
  // Pièce tournée autour d'un axe vertical.
  G.tour = function (cx, y0, cz, pr, n, o) {
    o = o || {};
    n = n || 12;
    var i, j, m = pr.length, nr = [], lo = [0];
    for (j = 0; j < m; j++) {
      // normale du profil : moyenne des segments voisins, sauf angle vif (point répété)
      var a = pr[j - 1], b = pr[j], c = pr[j + 1], tx = 0, ty = 0, d, l;
      if (a && (a[0] !== b[0] || a[1] !== b[1])) { d = [b[0] - a[0], b[1] - a[1]]; l = Math.hypot(d[0], d[1]); tx += d[0] / l; ty += d[1] / l; }
      if (c && (c[0] !== b[0] || c[1] !== b[1])) { d = [c[0] - b[0], c[1] - b[1]]; l = Math.hypot(d[0], d[1]); tx += d[0] / l; ty += d[1] / l; }
      l = Math.hypot(tx, ty) || 1; nr.push([ty / l, -tx / l]);
      if (j) lo.push(lo[j - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    var an = o.angle === undefined ? 6.2831853 : o.angle, a00 = o.depart || 0, rm = 0;
    for (j = 0; j < m; j++) rm = Math.max(rm, pr[j][0]);
    var g = [], sz = o.plat === undefined ? 1 : o.plat;      // plat : aplatissement en z
    for (j = 0; j < m; j++) {
      var li = [];
      for (i = 0; i <= n; i++) { var t = a00 + i / n * an, ct = Math.cos(t), st = Math.sin(t); li.push(this.sommet(cx + ct * pr[j][0], y0 + pr[j][1], cz + st * pr[j][0] * sz, ct * nr[j][0], nr[j][1], st * nr[j][0], o.fil ? lo[j] : i / n * an * rm, o.fil ? i / n * an * rm : lo[j])); }
      g.push(li);
    }
    for (j = 0; j < m - 1; j++) {
      if (pr[j][0] === pr[j + 1][0] && pr[j][1] === pr[j + 1][1]) continue;
      for (i = 0; i < n; i++) { if (pr[j][0] > 1e-5) this.tri(g[j][i], g[j + 1][i + 1], g[j][i + 1]); if (pr[j + 1][0] > 1e-5) this.tri(g[j][i], g[j + 1][i], g[j + 1][i + 1]); }
    }
    return this;
  };
  G.cylindre = function (cx, y0, cz, r0, r1, h, n, bouchons) {
    if (bouchons === undefined) bouchons = 1;
    var p = [], b = Math.min(0.006, h * 0.12, Math.max(r0, r1) * 0.2);
    if (!this.fin || h < 0.012) b = 0;
    if (bouchons & 2) { p.push([0, 0], [Math.max(0, r0 - b), 0]); if (!b) p.push([r0, 0]); p.push([r0, b]); } else p.push([r0, 0]);
    if (bouchons & 1) { p.push([r1, h - b]); if (!b) p.push([r1, h]); p.push([Math.max(0, r1 - b), h]); p.push([Math.max(0, r1 - b), h]); p.push([0, h]); } else p.push([r1, h]);
    return this.tour(cx, y0, cz, p, Math.max(n || 8, this.fin ? Math.min(20, Math.round(8 + Math.max(r0, r1) * 40)) : 0));
  };
  G.boule = function (cx, cy, cz, rx, ry, rz, n, m) {
    if (ry === undefined) ry = rx;
    if (rz === undefined) rz = rx;
    var k = this.fin ? Math.min(6, Math.round(Math.max(rx, ry, rz) * 22)) : 0;
    n = (n || 8) + k; m = (m || 5) + (k >> 1);
    var i, j, g = [];
    for (j = 0; j <= m; j++) {
      var ph = -1.5707963 + j / m * 3.1415926, cp = Math.cos(ph), sp = Math.sin(ph), li = [];
      for (i = 0; i <= n; i++) {
        var th = i / n * 6.2831853, ct = Math.cos(th), st = Math.sin(th), nx = ct * cp / rx, ny = sp / ry, nz = st * cp / rz, l = Math.hypot(nx, ny, nz) || 1;
        li.push(this.sommet(cx + ct * cp * rx, cy + sp * ry, cz + st * cp * rz, nx / l, ny / l, nz / l, i / n * 6.28 * Math.max(rx, rz), ph * ry));
      }
      g.push(li);
    }
    for (j = 0; j < m; j++) for (i = 0; i < n; i++) { if (j) this.tri(g[j][i], g[j + 1][i + 1], g[j][i + 1]); if (j < m - 1) this.tri(g[j][i], g[j + 1][i], g[j + 1][i + 1]); }
    return this;
  };
  function unit(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function vec(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  G.tube = function (pts, r, n, o) {
    o = o || {}; n = n || 7;
    var m = pts.length, i, j, g = [], u = null, lo = 0, ferme = !!o.ferme;
    for (j = 0; j < m; j++) {
      var a = pts[j > 0 ? j - 1 : ferme ? m - 2 : 0], c = pts[j < m - 1 ? j + 1 : ferme ? 1 : m - 1], p = pts[j], t = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
      if (!u) u = Math.abs(t[1]) < 0.9 ? unit(vec(t, [0, 1, 0])) : unit(vec(t, [1, 0, 0]));
      else { var d = u[0] * t[0] + u[1] * t[1] + u[2] * t[2]; u = unit([u[0] - d * t[0], u[1] - d * t[1], u[2] - d * t[2]]); }
      var w = vec(t, u), rr = typeof r === 'number' ? r : r[Math.min(j, r.length - 1)], li = [], pl = o.plat || 1;
      if (j) lo += Math.hypot(p[0] - pts[j - 1][0], p[1] - pts[j - 1][1], p[2] - pts[j - 1][2]);
      for (i = 0; i <= n; i++) { var an = i / n * 6.2831853, ca = Math.cos(an), sa = Math.sin(an), nx = u[0] * ca + w[0] * sa, ny = u[1] * ca + w[1] * sa, nz = u[2] * ca + w[2] * sa; li.push(this.sommet(p[0] + u[0] * ca * rr + w[0] * sa * rr * pl, p[1] + u[1] * ca * rr + w[1] * sa * rr * pl, p[2] + u[2] * ca * rr + w[2] * sa * rr * pl, nx, ny, nz, lo, an * rr)); }
      g.push(li);
      if (!ferme && o.bouts !== false && (j === 0 || j === m - 1) && rr > 0.001) {
        var sg = j === 0 ? -1 : 1, ce = this.sommet(p[0] + t[0] * sg * rr * 0.35, p[1] + t[1] * sg * rr * 0.35, p[2] + t[2] * sg * rr * 0.35, t[0] * sg, t[1] * sg, t[2] * sg, lo, 0);
        for (i = 0; i < n; i++) if (j === 0) this.tri(ce, li[i + 1], li[i]); else this.tri(ce, li[i], li[i + 1]);
      }
    }
    for (j = 0; j < m - 1; j++) for (i = 0; i < n; i++) { this.tri(g[j][i], g[j][i + 1], g[j + 1][i + 1]); this.tri(g[j][i], g[j + 1][i + 1], g[j + 1][i]); }
    return this;
  };
  G.anneau = function (cx, cy, cz, R, r, n, m, axe) {
    n = n || 18; m = m || 6;
    var i, j, g = [];
    for (i = 0; i <= n; i++) {
      var a = i / n * 6.2831853, ca = Math.cos(a), sa = Math.sin(a), li = [];
      for (j = 0; j <= m; j++) {
        var b = j / m * 6.2831853, cb = Math.cos(b), sb = Math.sin(b), e = (R + r * cb), p, q;
        if (axe === 'z') { p = [ca * e, sa * e, sb * r]; q = [ca * cb, sa * cb, sb]; } else if (axe === 'x') { p = [sb * r, ca * e, sa * e]; q = [sb, ca * cb, sa * cb]; } else { p = [sa * e, sb * r, ca * e]; q = [sa * cb, sb, ca * cb]; }
        li.push(this.sommet(cx + p[0], cy + p[1], cz + p[2], q[0], q[1], q[2], a * R, b * r));
      }
      g.push(li);
    }
    for (i = 0; i < n; i++) for (j = 0; j < m; j++) { this.tri(g[i][j], g[i + 1][j], g[i + 1][j + 1]); this.tri(g[i][j], g[i + 1][j + 1], g[i][j + 1]); }
    return this;
  };
  // Bloc gonflé : superellipsoïde.
  G.coussin = function (cx, cy, cz, lx, ly, lz, rond, n) {
    rond = rond === undefined ? 0.35 : rond; n = n || (this.fin ? 12 : 8);
    var m = Math.max(6, Math.round(n * 0.6)), i, j, g = [], e = Math.max(0.08, rond);
    function pw(c) { return (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), e); }
    function pn(c) { return (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 - e); }
    for (j = 0; j <= m; j++) {
      // points resserrés près des arêtes
      var ph = -1.5707963 + j / m * 3.1415926, cp = Math.cos(ph), sp = Math.sin(ph), li = [];
      for (i = 0; i <= n; i++) {
        var th = (i + 0.5) / n * 6.2831853, ct = Math.cos(th), st = Math.sin(th);
        var x = pw(ct) * pw(Math.max(0, cp)), y = pw(sp), z = pw(st) * pw(Math.max(0, cp)), no = unit([pn(ct) * pn(cp) / lx, pn(sp) / ly, pn(st) * pn(cp) / lz]);
        li.push(this.sommet(cx + x * lx / 2, cy + y * ly / 2, cz + z * lz / 2, no[0], no[1], no[2], (Math.abs(no[0]) > 0.7 ? z * lz : x * lx) / 2, (Math.abs(no[1]) > 0.7 ? z * lz : y * ly) / 2));
      }
      g.push(li);
    }
    for (j = 0; j < m; j++) for (i = 0; i < n; i++) { if (j) this.tri(g[j][i], g[j + 1][i + 1], g[j][i + 1]); if (j < m - 1) this.tri(g[j][i], g[j + 1][i], g[j + 1][i + 1]); }
    return this;
  };
  // Plaque découpée selon un contour (convexe, ou étoilé autour de son centre).
  G.profil = function (poly, cx, cy, cz, ep, plan) {
    var m = poly.length, i, sx = 0, sy = 0, e = ep / 2, self = this, aire = 0;
    for (i = 0; i < m; i++) { sx += poly[i][0] / m; sy += poly[i][1] / m; var q2 = poly[(i + 1) % m]; aire += poly[i][0] * q2[1] - q2[0] * poly[i][1]; }
    if (aire < 0) poly = poly.slice().reverse();
    function S(a, b, d, na, nb, nd, u, v) {
      if (plan === 'y') return self.sommet(cx + a, cy - d, cz + b, na, -nd, nb, u, v);
      if (plan === 'x') return self.sommet(cx - d, cy + b, cz + a, -nd, nb, na, u, v);
      return self.sommet(cx + a, cy + b, cz + d, na, nb, nd, u, v);
    }
    for (var s = -1; s <= 1; s += 2) {
      var c0 = S(sx, sy, e * s, 0, 0, s, sx, sy), li = [];
      for (i = 0; i < m; i++) li.push(S(poly[i][0], poly[i][1], e * s, 0, 0, s, poly[i][0], poly[i][1]));
      for (i = 0; i < m; i++) if (s > 0) this.tri(c0, li[i], li[(i + 1) % m]); else this.tri(c0, li[(i + 1) % m], li[i]);
    }
    var lo = 0;
    for (i = 0; i < m; i++) {
      var a = poly[i], b = poly[(i + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, na = dy / l, nb = -dx / l;
      var v0 = S(a[0], a[1], -e, na, nb, 0, lo, 0), v1 = S(b[0], b[1], -e, na, nb, 0, lo + l, 0), v2 = S(b[0], b[1], e, na, nb, 0, lo + l, ep), v3 = S(a[0], a[1], e, na, nb, 0, lo, ep);
      this.tri(v0, v1, v2); this.tri(v0, v2, v3); lo += l;
    }
    return this;
  };
  G.nappe = function (f, nu, nv, o) {
    o = o || {};
    var i, j, P = [], h = 0.002, g, s, self = this, RI = o.image ? window.CED_IMAGES.rect(o.image) : null;
    for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) {
      var u = i / nu, v = j / nv, p = f(u, v), a = f(Math.min(1, u + h), v), b = f(Math.max(0, u - h), v), c = f(u, Math.min(1, v + h)), d = f(u, Math.max(0, v - h));
      var no = unit(vec([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]));
      P.push([p, no, RI ? RI[0] + (RI[2] - RI[0]) * u : u * (o.lu || 1), RI ? RI[3] + (RI[1] - RI[3]) * v : v * (o.lv || 1)]);
    }
    for (s = 0; s < (o.double ? 2 : 1); s++) {
      var sg = s ? -1 : 1, d0 = this.n;
      for (g = 0; g < P.length; g++) { var q = P[g]; self.sommet(q[0][0] + q[1][0] * sg * (o.ep || 0), q[0][1] + q[1][1] * sg * (o.ep || 0), q[0][2] + q[1][2] * sg * (o.ep || 0), q[1][0] * sg, q[1][1] * sg, q[1][2] * sg, q[2], q[3]); }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var k = d0 + j * (nu + 1) + i, k2 = k + nu + 1; if (s) { this.tri(k, k2 + 1, k + 1); this.tri(k, k2, k2 + 1); } else { this.tri(k, k + 1, k2 + 1); this.tri(k, k2 + 1, k2); } }
    }
    return this;
  };
  // Moulure : profil [[avancée vers +z, hauteur], …] de bas en haut, étiré de x0 à x1.
  G.moulure = function (pr, x0, x1, y, z) {
    for (var j = 0; j < pr.length - 1; j++) {
      var a = pr[j], b = pr[j + 1], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy);
      if (l < 1e-5) continue;
      this.quad(x0, y + a[1], z + a[0], x1, y + a[1], z + a[0], x1, y + b[1], z + b[0], x0, y + b[1], z + b[0], 0, -dz / l, dy / l, [x0, a[1] + a[0], x1, a[1] + a[0], x1, b[1] + b[0], x0, b[1] + b[0]]);
    }
    return this;
  };
  G.image = function (nom, cx, cy, cz, l, h, o) {
    o = o || {};
    var R = window.CED_IMAGES && window.CED_IMAGES.rect(nom);
    if (!R) return this;
    var ma = this.ma, e = this.em, x0 = -l / 2, x1 = l / 2, y0 = -h / 2, y1 = h / 2, u0 = o.miroir ? R[2] : R[0], u1 = o.miroir ? R[0] : R[2];
    this.ma = o.mat || 100; this.em = o.em || 0;
    var r0 = this.r, v0 = this.v, b0 = this.b;
    if (!o.garder) this.couleur(1, 1, 1);
    var uv = [u0, R[3], u1, R[3], u1, R[1], u0, R[1]];
    if (o.plat) this.quad(cx + x0, cy, cz + y1, cx + x1, cy, cz + y1, cx + x1, cy, cz + y0, cx + x0, cy, cz + y0, 0, 1, 0, uv);
    else this.quad(cx + x0, cy + y0, cz, cx + x1, cy + y0, cz, cx + x1, cy + y1, cz, cx + x0, cy + y1, cz, 0, 0, 1, uv);
    this.ma = ma; this.em = e; this.r = r0; this.v = v0; this.b = b0;
    return this;
  };
  G.vide = function () { return this.n === 0; };
  // Cases de la carte de lumière : écrites une fois la place connue (px : point de l'atlas).
  G.caseLumiere = function (i, x, y, face) { var k = i * 20 + 18; this.c[k] = Math.round(x * 8); this.c[k + 1] = Math.round(y * 8); if (face) this.s[i * OCT + 15] = 127; };

  window.CED_GEO = { Geo: Geo, OCT: OCT };
})();
