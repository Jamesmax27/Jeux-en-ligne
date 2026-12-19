/*
 * 18-decor (Banquise en Miettes) : les formes de la scène (F.decor), dessinées avec l'atelier commun.
 * - glacon() : un bloc de glace bleutée taillé en biseau, coiffé de neige, avec ses stalactites ;
 * - mer(), ecume() : eau à reflets qui dérivent, liseré d'écume autour de chaque glaçon ;
 * - rive(Rr) : la rive de neige en gradins, les spectateurs (pingouins et poussins aux couleurs des
 *   équipes), igloos, sapins, bonshommes de neige, guirlandes de fanions, montagnes au loin ;
 * - pingouin() : le pingouin d'un joueur (corps, tête, ailes, pattes, écharpe rayée, quatre chapeaux) ;
 * - neige() : les flocons qui tombent ;
 * - poisson() : le poisson doré qui saute sur un glaçon (corps, nageoires, lueur, rayon de lumière).
 * Tout est de l'habillage : la simulation ne connaît rien de ce fichier.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI, hash = F.hash;
  var D = F.decor = {};
  var M = A.matrice, mel = A.melange;
  var SPHERE = new T3.SphereGeometry(1, 20, 14), BOULE = new T3.SphereGeometry(1, 10, 7), CONE = new T3.ConeGeometry(1, 1, 9), BOITE = new T3.BoxGeometry(1, 1, 1);
  var CYL = new T3.CylinderGeometry(1, 1, 1, 10), ICO = new T3.IcosahedronGeometry(1, 0);
  var RONDE = new T3.SphereGeometry(1, 8, 5);      // spectateurs : peu de facettes, ils sont des dizaines
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }

  // --- Glaçon -------------------------------------------------------------------------------------------
  // Tronc de pyramide à base carrée, à facettes nettes : demi-largeur a en haut (hauteur ya), b en bas (yb).
  function tronc(a, ya, b, yb) {
    var g = new T3.CylinderGeometry(a * Math.SQRT2, b * Math.SQRT2, ya - yb, 4, 1);
    g.rotateY(PI / 4); g.translate(0, (ya + yb) / 2, 0);
    var plat = g.toNonIndexed(); plat.computeVertexNormals(); g.dispose();
    return plat;
  }
  // Coussin de neige : carré aux coins ronds, bombé au milieu, mince sur les bords (dessous à y = 0).
  function coussin(l, h, seg) {
    var g = new T3.BoxGeometry(l, h, l, seg, 1, seg), p = g.attributes.position, d = l / 2;
    for (var i = 0; i < p.count; i++) {
      var u = p.getX(i) / d, v = p.getZ(i) / d, m = Math.max(Math.abs(u), Math.abs(v)), r = Math.pow(u * u * u * u + v * v * v * v, 0.25);
      var k = r > 0 ? m / r : 1;
      p.setX(i, u * k * d); p.setZ(i, v * k * d);
      p.setY(i, p.getY(i) > 0 ? h * (0.3 + 0.7 * (1 - m * m * m)) : 0);
    }
    g.computeVertexNormals();
    return g;
  }
  // Le dessus est à 0,17 (là où marchent les pingouins). Vu d'en haut : un coussin de neige cerné d'un
  // biseau de glace claire ; de côté : la glace bleue qui fonce sous l'eau, et quelques stalactites.
  // Un quart de tour par glaçon varie les détails.
  D.glacon = function () {
    var haut = function (x, y) { return y > 0.139 ? 0xa9dcf4 : 0xe6f7fe; };          // dessus de glace, biseau clair
    var flanc = function (x, y) { return mel(0x5fb2e0, 0xa6dbf4, (y + 0.02) / 0.12); };
    var fond = function (x, y) { return mel(0x2f86c4, 0x5fb2e0, (y + 0.4) / 0.38); };
    var neige = function (x, y, z) { return mel(0xffffff, 0xe2effa, A.bruit(x * 5 + 3, z * 5 + 1) * 0.8 + (y < 0.15 ? 0.5 : 0)); };
    return A.fusion([
      [tronc(0.435, 0.14, 0.48, 0.1), null, haut],
      [tronc(0.48, 0.1, 0.47, -0.02), null, flanc],
      [tronc(0.47, -0.02, 0.33, -0.4), null, fond],
      [coussin(0.8, 0.034, 6), M(0, 0.139, 0), neige],
      [RONDE, M(0.2, 0.163, -0.18, 0, 0.4, 0, 0.12, 0.028, 0.09), 0xffffff],
      [RONDE, M(-0.17, 0.162, 0.2, 0, 1.1, 0, 0.08, 0.022, 0.07), 0xffffff],
      [CONE, M(-0.3, 0.02, 0.478, PI, 0, 0, 0.034, 0.17, 0.034), 0xc9ebf9],
      [CONE, M(-0.14, 0.04, 0.478, PI, 0, 0, 0.026, 0.12, 0.026), 0xd6f0fb],
      [CONE, M(0.478, 0.03, 0.18, PI, 0, 0, 0.03, 0.15, 0.03), 0xc9ebf9],
    ]);
  };

  // Liseré d'écume : un carré aux coins ronds, flou, blanc, transparent au centre.
  D.ecume = function () {
    return A.toile(128, function (c, n) {
      var a = n * 0.13, b = n * 0.87, r = n * 0.1;
      c.shadowColor = 'rgba(255,255,255,1)'; c.shadowBlur = n * 0.09;
      c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = n * 0.07; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(a + r, a); c.lineTo(b - r, a); c.quadraticCurveTo(b, a, b, a + r); c.lineTo(b, b - r); c.quadraticCurveTo(b, b, b - r, b);
      c.lineTo(a + r, b); c.quadraticCurveTo(a, b, a, b - r); c.lineTo(a, a + r); c.quadraticCurveTo(a, a, a + r, a); c.closePath();
      c.stroke(); c.stroke();
    });
  };

  // --- Mer ----------------------------------------------------------------------------------------------
  // Deux couches de reflets qui dérivent en sens contraires ; le fond s'assombrit vers le large.
  function reflets(fond, trait, n) {
    return function (c, t) {
      if (fond) { c.fillStyle = fond; c.fillRect(0, 0, t, t); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (var i = 0; i < n; i++) {
        var x = hash(i * 5 + 1) * t, y = hash(i * 5 + 2) * t, l = 14 + hash(i * 5 + 3) * 30, e = 1.5 + hash(i * 5 + 4) * 2.2;
        c.strokeStyle = trait; c.lineWidth = e;
        // Dessiné neuf fois, décalé d'une image : le motif se raccorde d'un bord à l'autre.
        for (var ox = -t; ox <= t; ox += t) for (var oy = -t; oy <= t; oy += t) {
          c.beginPath(); c.moveTo(x + ox, y + oy);
          c.bezierCurveTo(x + ox + l * 0.3, y + oy - l * 0.28, x + ox + l * 0.7, y + oy + l * 0.28, x + ox + l, y + oy);
          c.bezierCurveTo(x + ox + l * 0.6, y + oy + l * 0.5, x + ox + l * 0.3, y + oy + l * 0.2, x + ox, y + oy);
          c.stroke();
        }
      }
    };
  }
  D.mer = function () {
    var geo = new T3.PlaneGeometry(260, 260, 52, 52);
    geo.rotateX(-PI / 2);
    var p = geo.attributes.position, col = [], c = new T3.Color();
    for (var i = 0; i < p.count; i++) {
      var r = Math.sqrt(p.getX(i) * p.getX(i) + p.getZ(i) * p.getZ(i));
      c.setHex(mel(mel(0x6fd6f2, 0x2f9bd9, r / 13), 0x1c6fb4, (r - 13) / 30));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    var tex = A.toile(256, reflets('#e3f4fb', 'rgba(255,255,255,0.95)', 34), { repete: [34, 34] });
    var mat = A.matiere(0xffffff, { vertexColors: true, map: tex, emissive: 0x0b3d63, bord: 0 });
    var fond = maille(geo, mat, 0, -0.02, 0); fond.receiveShadow = true;
    var tex2 = A.toile(256, reflets(null, 'rgba(255,255,255,0.9)', 22), { repete: [21, 21] });
    var mat2 = new T3.MeshBasicMaterial({ map: tex2, transparent: true, opacity: 0.4, depthWrite: false });
    var dessus = new T3.Mesh(new T3.PlaneGeometry(260, 260), mat2); dessus.rotation.x = -PI / 2; dessus.position.y = -0.012; dessus.renderOrder = 1;
    var g = new T3.Group(); g.add(fond); g.add(dessus);
    return { groupe: g, maj: function (t) {
      tex.offset.set(t * 0.011, t * 0.007); tex2.offset.set(-t * 0.016, t * 0.012);
      mat.emissive.setHex(0x0b3d63).multiplyScalar(0.85 + 0.2 * Math.sin(t * 1.3));
    } };
  };

  // --- Spectateurs ----------------------------------------------------------------------------------------
  // Pingouin de la foule : ailes levées, peu de facettes (il y en a des dizaines). L'habit (bonnet et
  // écharpe) prend la couleur de son équipe.
  D.spectateur = function () {
    var plume = 0x2a3346, blanc = 0xfbfbf6, bec = 0xffa531, noir = 0x14151c;
    var corps = A.fusion([
      [RONDE, M(0, 0.33, -0.02, 0, 0, 0, 0.27, 0.34, 0.25), plume],
      [RONDE, M(0, 0.31, 0.07, 0, 0, 0, 0.215, 0.28, 0.2), blanc],
      [RONDE, M(0, 0.68, 0, 0, 0, 0, 0.2, 0.19, 0.19), plume],
      [RONDE, M(0, 0.665, 0.07, 0, 0, 0, 0.15, 0.13, 0.14), blanc],
      [CONE, M(0, 0.65, 0.23, PI / 2, 0, 0, 0.05, 0.13, 0.05), bec],
      [RONDE, M(-0.07, 0.71, 0.17, 0, 0, 0, 0.03, 0.034, 0.03), noir],
      [RONDE, M(0.07, 0.71, 0.17, 0, 0, 0, 0.03, 0.034, 0.03), noir],
      [RONDE, M(-0.3, 0.55, 0, 0, 0, 0.95, 0.05, 0.17, 0.1), plume],
      [RONDE, M(0.3, 0.55, 0, 0, 0, -0.95, 0.05, 0.17, 0.1), plume],
      [RONDE, M(-0.1, 0.02, 0.08, 0, 0, 0, 0.08, 0.03, 0.11), bec],
      [RONDE, M(0.1, 0.02, 0.08, 0, 0, 0, 0.08, 0.03, 0.11), bec],
    ]);
    var raie = function (x, y) { return Math.floor(y * 22) % 2 ? 0xffffff : 0xc4c4c4; };
    var habit = A.fusion([
      [new T3.TorusGeometry(0.165, 0.045, 6, 12), M(0, 0.54, 0.01, PI / 2, 0, 0), 0xffffff],
      [BOITE, M(0.1, 0.44, 0.16, 0, 0, 0.25, 0.07, 0.17, 0.035), raie],
      [new T3.SphereGeometry(0.2, 10, 5, 0, PI * 2, 0, PI / 2), M(0, 0.76, 0, 0, 0, 0, 1.03, 0.95, 1.03), raie],
      [RONDE, M(0, 0.98, 0, 0, 0, 0, 0.06, 0.06, 0.06), 0xffffff],
    ]);
    return { corps: corps, habit: habit };
  };
  // Poussin : duvet gris, tête noire et blanche, petite écharpe.
  D.poussin = function () {
    var duvet = 0xa4adb8, clair = 0xc4ccd4, noir = 0x23262e, blanc = 0xfbfbf6, bec = 0x3a3d46;
    var corps = A.fusion([
      [RONDE, M(0, 0.24, 0, 0, 0, 0, 0.23, 0.25, 0.22), duvet],
      [RONDE, M(0, 0.22, 0.06, 0, 0, 0, 0.18, 0.2, 0.17), clair],
      [RONDE, M(0, 0.5, 0, 0, 0, 0, 0.17, 0.16, 0.16), noir],
      [RONDE, M(-0.07, 0.49, 0.08, 0, 0, 0, 0.075, 0.08, 0.08), blanc],
      [RONDE, M(0.07, 0.49, 0.08, 0, 0, 0, 0.075, 0.08, 0.08), blanc],
      [CONE, M(0, 0.47, 0.17, PI / 2, 0, 0, 0.035, 0.08, 0.035), bec],
      [RONDE, M(-0.065, 0.51, 0.15, 0, 0, 0, 0.022, 0.026, 0.022), 0x101116],
      [RONDE, M(0.065, 0.51, 0.15, 0, 0, 0, 0.022, 0.026, 0.022), 0x101116],
      [RONDE, M(-0.24, 0.36, 0, 0, 0, 0.9, 0.04, 0.12, 0.08), duvet],
      [RONDE, M(0.24, 0.36, 0, 0, 0, -0.9, 0.04, 0.12, 0.08), duvet],
      [RONDE, M(-0.08, 0.015, 0.06, 0, 0, 0, 0.06, 0.025, 0.08), bec],
      [RONDE, M(0.08, 0.015, 0.06, 0, 0, 0, 0.06, 0.025, 0.08), bec],
    ]);
    var habit = A.fusion([[new T3.TorusGeometry(0.135, 0.04, 6, 12), M(0, 0.39, 0.01, PI / 2, 0, 0), 0xffffff], [BOITE, M(-0.08, 0.31, 0.13, 0, 0, -0.3, 0.06, 0.13, 0.03), 0xdddddd]]);
    return { corps: corps, habit: habit };
  };

  // --- Rive -----------------------------------------------------------------------------------------------
  var GRADIN = 0.8, MARCHE = 0.27, PIED = 1.05;   // gradins de neige : trois marches derrière la bande du bord
  // Hauteur de la neige à la distance d du bord de l'eau (x, z : position, pour les collines du fond).
  function hauteur(d, x, z) {
    if (d < PIED) return 0.2;
    var m = Math.min(3, Math.floor((d - PIED) / GRADIN) + 1), h = 0.2 + m * MARCHE;
    var loin = d - (PIED + 3 * GRADIN);
    if (loin > 0) h += Math.min(1, loin / 5) * (A.relief(x * 0.16, z * 0.16, 3) * 2.2 - 0.5) + loin * 0.05;
    return h;
  }
  D.hauteurRive = hauteur;
  function terrain(Rr) {
    var N = 120, ds = [0, 0, 0.3, PIED - 0.04, PIED], i, j, k;
    for (k = 1; k <= 3; k++) { ds.push(PIED + k * GRADIN - 0.04); ds.push(PIED + k * GRADIN); }
    [4.4, 5.6, 7.2, 9, 11.5, 15, 20, 27, 37, 50, 68].forEach(function (d) { ds.push(d); });
    var pos = [], col = [], idx = [], c = new T3.Color();
    for (j = 0; j < ds.length; j++) for (i = 0; i < N; i++) {
      var a = i / N * PI * 2, d = ds[j], r = Rr + d, x = Math.cos(a) * r, z = Math.sin(a) * r, y;
      if (j === 0) { y = -0.45; c.setHex(0x6db9e2); }                     // pied de la falaise de glace, sous l'eau
      else if (j === 1) { y = 0.2; c.setHex(0xcdeaf8); }                   // arête de glace au ras de la neige
      else {
        var pied = j >= 3 && j <= 7 && j % 2 === 1;                        // pied d'une contremarche : dans l'ombre
        // Juste avant une marche, la neige est encore en bas ; juste après, en haut : une contremarche.
        y = hauteur(d, x, z);
        var creux = A.relief(x * 0.35 + 9, z * 0.35, 2);
        c.setHex(pied ? 0xa9cbe6 : mel(0xffffff, 0xcfe4f4, creux * 0.85 + (d > PIED + 3 * GRADIN ? 0 : 0.05)));
      }
      pos.push(x, y, z); col.push(c.r, c.g, c.b);
    }
    for (j = 0; j < ds.length - 1; j++) for (i = 0; i < N; i++) {
      var a0 = j * N + i, b0 = j * N + (i + 1) % N, c0 = a0 + N, d0 = b0 + N;
      idx.push(a0, b0, c0, b0, d0, c0);
    }
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  // Objets du décor : chaque fonction ajoute ses formes à la liste « lisse » ou « facettes ».
  function sapin(L, x, y, z, s, h) {
    var vert = h < 0.5 ? 0x2f8a5a : 0x3a9a68, clair = h < 0.5 ? 0x46ab72 : 0x57bd83;
    L.f.push([CYL, M(x, y + 0.15 * s, z, 0, 0, 0, 0.08 * s, 0.34 * s, 0.08 * s), 0x7a5236]);
    [[0.5, 0.56, 0.62], [0.88, 0.44, 0.52], [1.2, 0.3, 0.42]].forEach(function (e, n) {
      var yb = y + (e[0] - e[2] / 2) * s, ht = e[2] * s;
      L.f.push([CONE, M(x, y + e[0] * s, z, 0, h * 6 + n, 0, e[1] * s, e[2] * s, e[1] * s), function (px, py) {
        var f = (py - yb) / ht;   // le haut de chaque étage est enneigé
        return f > 0.55 ? mel(clair, 0xffffff, (f - 0.55) * 3.2) : mel(vert, clair, f * 1.4);
      }]);
    });
  }
  // Les objets tournés vers la banquise sont décrits dans leur propre repère (devant = +z), puis posés.
  function pose(B, m) { return B.clone().multiply(m); }
  function igloo(L, x, y, z, ang, s) {
    var B = M(x, y, z, 0, ang, 0, s);
    var brique = function (px, py, pz) { return mel(0xf4faff, 0xcfe3f2, A.bruit(px * 3.1, pz * 3.1 + py * 5)); };
    L.f.push([new T3.SphereGeometry(1, 14, 6, 0, PI * 2, 0, PI / 2), pose(B, M(0, 0, 0, 0, 0, 0, 1, 0.92, 1)), brique]);
    L.f.push([new T3.CylinderGeometry(0.4, 0.4, 0.75, 9, 1, false, 0, PI), pose(B, M(0, 0, 0.85, PI / 2, 0, PI / 2)), brique]);
    L.l.push([BOULE, pose(B, M(0, 0.02, 1.22, 0, 0, 0, 0.27, 0.3, 0.05)), 0x23405c]);
    // Petit drapeau au sommet.
    L.f.push([CYL, pose(B, M(0, 1.15, 0, 0, 0, 0, 0.025, 0.55, 0.025)), 0x8a6a4a]);
    L.f.push([new T3.ConeGeometry(0.16, 0.3, 3), pose(B, M(0.15, 1.3, 0, 0, 0, -PI / 2, 1, 1, 0.12)), FANIONS[Math.floor(hash(Math.round(x * 31 + z * 7)) * FANIONS.length) % FANIONS.length]]);
  }
  function bonhomme(L, x, y, z, ang, s) {
    var B = M(x, y, z, 0, ang, 0, s);
    L.l.push([BOULE, pose(B, M(0, 0.3, 0, 0, 0, 0, 0.36, 0.33, 0.36)), 0xffffff]);
    L.l.push([BOULE, pose(B, M(0, 0.78, 0, 0, 0, 0, 0.27, 0.25, 0.27)), 0xfafdff]);
    L.l.push([BOULE, pose(B, M(0, 1.15, 0, 0, 0, 0, 0.2, 0.2, 0.2)), 0xffffff]);
    L.l.push([CONE, pose(B, M(0, 1.14, 0.26, PI / 2, 0, 0, 0.04, 0.17, 0.04)), 0xff8a2a]);
    [-1, 1].forEach(function (k) {
      L.l.push([BOULE, pose(B, M(k * 0.07, 1.21, 0.17, 0, 0, 0, 0.028, 0.028, 0.028)), 0x1b1d24]);
      L.f.push([CYL, pose(B, M(k * 0.42, 0.9, 0, 0, 0, -k * 1.0, 0.018, 0.42, 0.018)), 0x6b4a2e]);
    });
    L.l.push([new T3.TorusGeometry(0.19, 0.05, 6, 12), pose(B, M(0, 0.99, 0, PI / 2, 0, 0)), 0xe2574c]);
    L.f.push([CYL, pose(B, M(0, 1.42, 0, 0, 0, 0, 0.15, 0.2, 0.15)), 0x2a3346]);
    L.f.push([CYL, pose(B, M(0, 1.32, 0, 0, 0, 0, 0.23, 0.03, 0.23)), 0x2a3346]);
  }
  function blocGlace(L, x, y, z, s, h) {
    var ton = function (px, py) { return mel(0x8fcdec, 0xe3f6fd, (py - y) / (s * 1.1) + 0.25); };
    L.f.push([ICO, M(x, y + s * 0.35, z, h * 3, h * 6, 0, s * 0.8, s * 0.7, s * 0.6), ton]);
    L.f.push([ICO, M(x + s * 0.5, y + s * 0.2, z + s * 0.3, h, h * 4, 1, s * 0.45, s * 0.4, s * 0.4), ton]);
  }
  var FANIONS = [0xff5a5f, 0xffc145, 0x4cd07d, 0x3d8bff, 0xb06bff, 0xff8fc7, 0x2fd3c4, 0xff9233];
  // Guirlande de fanions entre des mâts, tout autour des gradins.
  function guirlandes(L, Rr) {
    var NM = 14, r = Rr + PIED + 3 * GRADIN + 0.55, hm = 2.5, i, k;
    for (i = 0; i < NM; i++) {
      var a = i / NM * PI * 2 + 0.11, x = Math.cos(a) * r, z = Math.sin(a) * r, y = hauteur(r - Rr, x, z);
      L.f.push([CYL, M(x, y + hm / 2, z, 0, 0, 0, 0.045, hm, 0.045), 0x8a6a4a]);
      L.l.push([BOULE, M(x, y + hm + 0.06, z, 0, 0, 0, 0.09, 0.09, 0.09), 0xffd45a]);
      var a2 = (i + 1) / NM * PI * 2 + 0.11, y2 = hauteur(r - Rr, Math.cos(a2) * r, Math.sin(a2) * r), NF = 9;
      for (k = 1; k < NF; k++) {
        var f = k / NF, af = a + (a2 - a) * f, rf = r - 0.25 * Math.sin(f * PI);   // la corde rentre un peu vers la banquise
        var fx = Math.cos(af) * rf, fz = Math.sin(af) * rf, fy = y + (y2 - y) * f + hm - 0.55 * Math.sin(f * PI);
        var m = M(0, -0.13, 0, 0, 0, PI, 1, 1, 0.1).premultiply(M(fx, fy, fz, 0, -af + PI / 2, 0));
        L.f.push([new T3.ConeGeometry(0.15, 0.3, 3), m, FANIONS[(i * 3 + k) % FANIONS.length]]);
      }
    }
  }
  function montagnes(L, Rr) {
    for (var i = 0; i < 22; i++) {
      var a = i / 22 * PI * 2 + hash(i * 7 + 2) * 0.2, r = Rr + 52 + hash(i * 13) * 22, s = 9 + hash(i * 5 + 1) * 10, ht = s * (1.1 + hash(i * 3) * 0.7);
      var x = Math.cos(a) * r, z = Math.sin(a) * r;
      (function (ht) {
        L.f.push([new T3.ConeGeometry(1, 1, 7), M(x, ht / 2 - 0.5, z, 0, hash(i) * 6, 0, s, ht, s), function (px, py) {
          var f = py / ht;
          return f > 0.5 ? mel(0xdcecf8, 0xffffff, (f - 0.5) * 3) : mel(0x86aed0, 0xc3dcef, f * 2);
        }]);
      })(ht);
    }
  }

  // La rive d'une banquise dont l'eau s'arrête au rayon Rr.
  //   maj(t)                  à chaque image (la foule sautille)
  //   acclamer(f, s, couleur) la foule saute (plus haut pour les supporters de cette couleur)
  //   teindre(fn)             fn(angle, i) → couleur de l'habit de chaque spectateur
  D.rive = function (Rr) {
    var g = new T3.Group();
    var sol = maille(terrain(Rr), A.matiere(0xffffff, { vertexColors: true, bord: 0 }));
    sol.receiveShadow = true; g.add(sol);
    var L = { l: [], f: [] }, i;
    // Bourrelets de neige au bord de l'eau.
    for (i = 0; i < 46; i++) {
      var a = i / 46 * PI * 2 + hash(i * 3 + 1) * 0.1, r = Rr + 0.14 + hash(i * 7) * 0.1, s = 0.2 + hash(i * 11) * 0.22;
      L.l.push([BOULE, M(Math.cos(a) * r, 0.2, Math.sin(a) * r, 0, -a, 0, s * 0.8, s * 0.45, s * 1.9), 0xffffff]);
    }
    // Derrière les gradins : igloos, sapins, bonshommes de neige, blocs de glace.
    var fond = Rr + PIED + 3 * GRADIN;
    for (i = 0; i < 64; i++) {
      var h = hash(i * 31 + 5), h2 = hash(i * 17 + 9), an = i / 64 * PI * 2 + h * 0.08, rr = fond + 1.6 + h2 * 11;
      var x = Math.cos(an) * rr, z = Math.sin(an) * rr, y = hauteur(rr - Rr, x, z);
      if (h < 0.13) igloo(L, x, y, z, Math.atan2(-x, -z), 0.95 + h2 * 0.5);
      else if (h < 0.2) bonhomme(L, x, y, z, Math.atan2(-x, -z), 0.9 + h2 * 0.4);
      else if (h < 0.78) sapin(L, x, y, z, 0.9 + h2 * 1.3, h * 3 % 1);
      else blocGlace(L, x, y, z, 0.6 + h2 * 0.8, h);
    }
    // Icebergs qui dépassent de la neige, plus loin.
    for (i = 0; i < 9; i++) {
      var ai = hash(i * 41 + 9) * PI * 2, ri = Rr + 24 + hash(i * 23) * 22, si = 2.5 + hash(i * 5) * 3.5;
      blocGlace(L, Math.cos(ai) * ri, hauteur(ri - Rr, Math.cos(ai) * ri, Math.sin(ai) * ri) - 0.3, Math.sin(ai) * ri, si, hash(i * 9));
    }
    guirlandes(L, Rr);
    montagnes(L, Rr);
    var lisse = maille(A.fusion(L.l), A.matiere(0xffffff, { vertexColors: true, bord: 0.18 }));
    var facettes = maille(A.fusion(L.f), A.matiere(0xffffff, { vertexColors: true, flatShading: true, bord: 0 }));
    lisse.castShadow = facettes.castShadow = true; lisse.receiveShadow = facettes.receiveShadow = true;
    g.add(lisse); g.add(facettes);

    // Les spectateurs, sur les trois marches (deux sur téléphone), tournés vers la banquise.
    var grands = [], petits = [], rangs = A.qualite > 1 ? 3 : 2, pas = A.qualite > 1 ? 0.7 : 0.84, n = 0;
    for (var k = 0; k < rangs; k++) {
      var d = PIED + k * GRADIN + 0.36, rk = Rr + d, nb = Math.floor(2 * PI * rk / pas);
      for (i = 0; i < nb; i++) {
        n++;
        if (hash(n * 19 + 4) < 0.1) continue;                               // quelques places vides
        var as = (i + (k % 2) * 0.5 + (hash(n * 7) - 0.5) * 0.3) / nb * PI * 2, rs = rk + (hash(n * 3) - 0.5) * 0.16;
        var sx = Math.cos(as) * rs, sz = Math.sin(as) * rs, petit = hash(n * 11 + 2) < 0.22;
        (petit ? petits : grands).push({ x: sx, y: hauteur(d, sx, sz), z: sz, cap: Math.atan2(-sx, -sz), angle: as, couleur: 0xffffff, taille: petit ? 0.9 + hash(n) * 0.25 : 0.82 + hash(n) * 0.2 });
      }
    }
    var gp = D.spectateur(), pp = D.poussin();
    var matCorps = A.matiere(0xffffff, { vertexColors: true, bord: 0.3 }), matHabit = A.matiere(0xffffff, { vertexColors: true, bord: 0.2 });
    var foules = [A.foule(gp.corps, gp.habit, grands, { matCorps: matCorps, matHabit: matHabit, ombre: A.qualite > 1 }),
      A.foule(pp.corps, pp.habit, petits, { matCorps: matCorps, matHabit: matHabit, ombre: false, saut: 0.14 })];
    foules.forEach(function (f) { g.add(f.groupe); });
    return {
      groupe: g, spectateurs: grands.length + petits.length,
      maj: function (t) { foules[0].maj(t); foules[1].maj(t); },
      acclamer: function (f, s, couleur, t) { foules[0].acclamer(f, s, couleur, t); foules[1].acclamer(f, s, couleur, t); },
      teindre: function (fn) { foules[0].teindre(fn); foules[1].teindre(fn); },
    };
  };

  // --- Flocons --------------------------------------------------------------------------------------------
  D.neige = function (n, demi, haut) {
    var pos = new Float32Array(n * 3), v = [];
    for (var i = 0; i < n; i++) { pos[i * 3] = (hash(i * 3 + 1) - 0.5) * 2 * demi; pos[i * 3 + 1] = hash(i * 3 + 2) * haut; pos[i * 3 + 2] = (hash(i * 3 + 3) - 0.5) * 2 * demi; v.push(0.5 + hash(i * 7) * 0.7); }
    var geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    var pts = new T3.Points(geo, new T3.PointsMaterial({ color: 0xffffff, size: 0.11, map: A.halo(), transparent: true, opacity: 0.9, depthWrite: false }));
    pts.frustumCulled = false;
    return { points: pts, maj: function (t, dt) {
      for (var i = 0; i < n; i++) {
        pos[i * 3 + 1] -= v[i] * dt;
        pos[i * 3] += Math.sin(t * 0.7 + i) * dt * 0.15;
        if (pos[i * 3 + 1] < 0.1) pos[i * 3 + 1] = haut;
      }
      geo.attributes.position.needsUpdate = true;
    } };
  };

  // --- Pingouin d'un joueur -------------------------------------------------------------------------------
  // Formes communes à tous les pingouins (une seule copie en mémoire).
  var formes = null;
  function fabriquer() {
    var raie = function (x, y) { return Math.floor(y * 24 + 100) % 2 ? 0xffffff : 0xbdbdbd; };
    var tour = function (x, y, z) { return Math.floor((Math.atan2(z, x) + PI) * 7 / PI) % 2 ? 0xffffff : 0xbdbdbd; };
    var noir = 0x101118, rose = 0xff9db2, blanc = 0xfdfdf8;
    formes = {
      dos: A.fusion([[SPHERE, M(0, 0.36, -0.02, 0, 0, 0, 0.3, 0.37, 0.27)], [SPHERE, M(0, 0.2, -0.03, 0, 0, 0, 0.31, 0.22, 0.28)], [CONE, M(0, 0.1, -0.29, -1.95, 0, 0, 0.09, 0.2, 0.05)]]),
      ventre: A.fusion([[SPHERE, M(0, 0.32, 0.075, 0, 0, 0, 0.245, 0.315, 0.225)]]),
      echarpe: A.fusion([[new T3.TorusGeometry(0.175, 0.05, 8, 22), M(0, 0.6, 0.01, PI / 2, 0, 0), tour],
        [BOITE, M(0.1, 0.47, 0.17, 0, 0, 0.25, 0.075, 0.22, 0.035), raie], [BOITE, M(0.17, 0.5, 0.12, 0, 0.3, 0.55, 0.07, 0.17, 0.035), raie]]),
      tete: A.fusion([[SPHERE, M(0, 0.08, 0, 0, 0, 0, 0.215, 0.2, 0.205)]]),
      visage: A.fusion([
        [SPHERE, M(-0.058, 0.07, 0.078, 0, 0, 0, 0.105, 0.125, 0.13), blanc], [SPHERE, M(0.058, 0.07, 0.078, 0, 0, 0, 0.105, 0.125, 0.13), blanc],
        [SPHERE, M(0, 0.02, 0.085, 0, 0, 0, 0.15, 0.095, 0.135), blanc],
        [BOULE, M(-0.078, 0.105, 0.183, 0, 0, 0, 0.037, 0.043, 0.03), noir], [BOULE, M(0.078, 0.105, 0.183, 0, 0, 0, 0.037, 0.043, 0.03), noir],
        [BOULE, M(-0.066, 0.122, 0.208, 0, 0, 0, 0.013, 0.013, 0.01), 0xffffff], [BOULE, M(0.09, 0.122, 0.208, 0, 0, 0, 0.013, 0.013, 0.01), 0xffffff],
        [BOULE, M(-0.128, 0.03, 0.15, 0, 0, 0, 0.034, 0.026, 0.02), rose], [BOULE, M(0.128, 0.03, 0.15, 0, 0, 0, 0.034, 0.026, 0.02), rose],
      ]),
      bec: A.fusion([[new T3.ConeGeometry(0.06, 0.15, 10), M(0, 0.045, 0.25, PI / 2, 0, 0, 1, 1, 0.75)], [new T3.ConeGeometry(0.045, 0.1, 8), M(0, 0.022, 0.225, PI / 2, 0, 0, 1, 1, 0.5)]]),
      aile: A.fusion([[SPHERE, M(0, -0.15, 0, 0, 0, 0, 0.055, 0.19, 0.11)], [SPHERE, M(0, -0.3, 0.01, 0, 0, 0, 0.04, 0.07, 0.07)]]),
      pied: A.fusion([[BOULE, M(0, 0, 0, 0, 0, 0, 0.07, 0.028, 0.1)], [BOULE, M(-0.045, 0, 0.07, 0, -0.4, 0, 0.03, 0.022, 0.06)], [BOULE, M(0.045, 0, 0.07, 0, 0.4, 0, 0.03, 0.022, 0.06)], [BOULE, M(0, 0, 0.085, 0, 0, 0, 0.03, 0.022, 0.06)]]),
      // Chapeaux : la partie à la couleur de l'équipe (rayée), puis les détails d'une autre couleur.
      chapeaux: [
        [A.fusion([[new T3.SphereGeometry(0.2, 16, 8, 0, PI * 2, 0, PI / 2), M(0, 0.12, 0, 0, 0, 0, 1.06, 0.95, 1.06), raie]]),
          A.fusion([[new T3.TorusGeometry(0.195, 0.04, 8, 20), M(0, 0.13, 0, PI / 2, 0, 0), 0xffffff], [BOULE, M(0, 0.34, 0, 0, 0, 0, 0.065, 0.065, 0.065), 0xffffff]])],
        [A.fusion([[SPHERE, M(-0.215, 0.06, 0, 0, 0, 0, 0.055, 0.085, 0.085)], [SPHERE, M(0.215, 0.06, 0, 0, 0, 0, 0.055, 0.085, 0.085)]]),
          A.fusion([[new T3.TorusGeometry(0.215, 0.02, 6, 18, PI), M(0, 0.08, 0, 0, PI / 2, 0), 0x9aa6b8]])],
        [null, A.fusion([[BOULE, M(-0.05, 0.27, -0.02, 0, 0, -0.5, 0.026, 0.095, 0.032), 0xffd23a], [BOULE, M(0, 0.29, -0.05, 0, 0, 0, 0.026, 0.1, 0.032), 0xffe36a], [BOULE, M(0.05, 0.27, -0.08, 0, 0, 0.5, 0.026, 0.095, 0.032), 0xffd23a]])],
        [A.fusion([[new T3.TorusGeometry(0.2, 0.027, 6, 22), M(0, 0.12, 0, PI / 2 - 0.2, 0, 0), tour], [SPHERE, M(-0.065, 0.2, -0.17, 0, 0, 0.4, 0.065, 0.045, 0.03)], [SPHERE, M(0.065, 0.2, -0.17, 0, 0, -0.4, 0.065, 0.045, 0.03)], [BOULE, M(0, 0.19, -0.18, 0, 0, 0, 0.03, 0.03, 0.03)]]), null],
      ],
      etoile: new T3.IcosahedronGeometry(0.05, 0),
      detail: A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }),
      blanc: A.matiere(0xfdfdf8, { bord: 0.35 }),
      jaune: new T3.MeshBasicMaterial({ color: 0xffe14d }),
    };
  }
  // --- Poisson doré -------------------------------------------------------------------------------------
  // Il regarde vers +z. corps : ce qui frétille ; lueur et rayon : pour le repérer de loin sur la neige.
  D.poisson = function () {
    var or = function (x, y) { return mel(0xff8c00, 0xffd92e, 0.5 - y * 3.2); };
    var geo = A.fusion([
      [SPHERE, M(0, 0, 0, 0, 0, 0, 0.13, 0.17, 0.3), or],
      [CONE, M(0, 0, -0.37, PI / 2, 0, 0, 0.035, 0.22, 0.2), 0xf2600c],          // queue en éventail
      [CONE, M(0, 0.2, -0.03, -0.55, 0, 0, 0.028, 0.16, 0.13), 0xf2600c],        // nageoire du dos
      [CONE, M(0.12, -0.06, 0.06, 0, 0, -2.0, 0.02, 0.13, 0.07), 0xf2600c],
      [CONE, M(-0.12, -0.06, 0.06, 0, 0, 2.0, 0.02, 0.13, 0.07), 0xf2600c],
      [BOULE, M(0.085, 0.045, 0.19, 0, 0, 0, 0.042), 0xffffff], [BOULE, M(-0.085, 0.045, 0.19, 0, 0, 0, 0.042), 0xffffff],
      [BOULE, M(0.112, 0.045, 0.2, 0, 0, 0, 0.022), 0x2a1c10], [BOULE, M(-0.112, 0.045, 0.2, 0, 0, 0, 0.022), 0x2a1c10],
    ]);
    var g = new T3.Group(), corps = new T3.Mesh(geo, A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: 0xfff0a0, emissive: 0x3a1c00 }));
    corps.castShadow = A.qualite > 1;
    g.add(corps);
    var lueur = maille(new T3.PlaneGeometry(1.7, 1.7), new T3.MeshBasicMaterial({ color: 0xff9a00, map: A.halo(), transparent: true, opacity: 0.85, depthWrite: false }), 0, 0.02, 0);
    lueur.rotation.x = -PI / 2; lueur.renderOrder = 4; g.add(lueur);
    var anneau = maille(new T3.RingGeometry(0.4, 0.48, 32), new T3.MeshBasicMaterial({ color: 0xffc933, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.03, 0);
    anneau.rotation.x = -PI / 2; anneau.renderOrder = 4; g.add(anneau);
    var rayon = maille(new T3.CylinderGeometry(0.1, 0.3, 3, 14, 1, true), new T3.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.3, depthWrite: false, side: T3.DoubleSide }), 0, 1.5, 0);
    rayon.renderOrder = 5; g.add(rayon);
    g.visible = false;
    return { g: g, corps: corps, lueur: lueur, anneau: anneau, rayon: rayon };
  };

  D.pingouin = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), corps = new T3.Group(), haut = new T3.Group();
    g.add(corps);
    var plume = A.matiere(0x1f2a3d, { bord: 0.45, teinteBord: 0xbfdcff }), bec = A.matiere(0xff9a2e, { bord: 0.25 }), equipe = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.3 });
    function ajoute(parent, geo, mat, ombre) { var m = new T3.Mesh(geo, mat); m.castShadow = !!ombre; parent.add(m); return m; }
    ajoute(corps, formes.dos, plume, true); ajoute(corps, formes.ventre, formes.blanc); ajoute(corps, formes.echarpe, equipe);
    corps.add(haut); haut.position.y = 0.62;
    ajoute(haut, formes.tete, plume, true); ajoute(haut, formes.visage, formes.detail); ajoute(haut, formes.bec, bec);
    var aileG = new T3.Group(), aileD = new T3.Group();
    aileG.position.set(-0.27, 0.48, 0); aileD.position.set(0.27, 0.48, 0);
    ajoute(aileG, formes.aile, plume, true); ajoute(aileD, formes.aile, plume, true);
    aileG.rotation.z = -0.25; aileD.rotation.z = 0.25;
    corps.add(aileG); corps.add(aileD);
    var piedG = ajoute(corps, formes.pied, bec), piedD = ajoute(corps, formes.pied, bec);
    piedG.position.set(-0.1, 0.02, 0.08); piedD.position.set(0.1, 0.02, 0.08);
    var chapeaux = formes.chapeaux.map(function (c) {
      var ch = new T3.Group();
      if (c[0]) ajoute(ch, c[0], equipe, true);
      if (c[1]) ajoute(ch, c[1], formes.detail);
      haut.add(ch);
      return ch;
    });
    var etoiles = new T3.Group(); etoiles.position.y = 0.98;
    for (var s = 0; s < 3; s++) { var et = maille(formes.etoile, formes.jaune, Math.cos(s * 2.1) * 0.22, 0, Math.sin(s * 2.1) * 0.22); etoiles.add(et); }
    etoiles.visible = false; corps.add(etoiles);
    // Ombre ronde (appareil sans ombres portées) et anneau à la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.3, 16), new T3.MeshBasicMaterial({ color: 0x2a4a66, transparent: true, opacity: 0.28, depthWrite: false }), 0, 0.005, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.33, 0.45, 28), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.012, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    g.scale.setScalar(1.25);
    g.visible = false;
    return { g: g, corps: corps, haut: haut, plume: plume, bec: bec, equipe: equipe, chapeaux: chapeaux, aileG: aileG, aileD: aileD, piedG: piedG, piedD: piedD,
      etoiles: etoiles, ombre: ombre, anneau: anneau, phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, vi: -1, depuis: 0 };
  };
})();
