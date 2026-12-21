/*
 * 18-decor (Passerelles de Verre) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - funambule()  : un funambule de cirque (justaucorps à la couleur de sa place, fraise blanche, chapeau,
 *                   balancier à petites lanternes), articulé pour tenir l'équilibre, sauter et rebondir ;
 *  - passerelle() : la grille d'acier d'une passerelle, ses rambardes lumineuses, ses poutres, ses
 *                   lampadaires et le décor de ses trous (piliers, puits de lumière) ;
 *  - dalles()     : les dalles de verre (une seule forme répétée) et leur lumière (chemin, pas d'un funambule) ;
 *  - filet()      : le grand filet lumineux tendu sous la passerelle, qui se creuse là où l'on tombe ;
 *  - toitDepart(), toitArrivee() : les toits-terrasses des deux tours (portique, guirlandes, arche, public) ;
 *  - ville(), ciel() : la ville illuminée tout en bas, les tours voisines, la lune et les étoiles.
 * Repère : 1 = un mètre ; la dalle (x, y) de la simulation est en ((x − cx) × PAS, 0, −y × PAS) ; l'arrivée
 * est vers −z ; le dessus des dalles est à y = 0. Aucune lettre ni aucun chiffre dessinés.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI, hash = F.hash;
  var D = F.decor = {};
  var PAS = 1.6, TUILE = 1.36, FILET_Y = -3.6, BORD = 0.85, PROF_TOIT = 10;
  D.PAS = PAS; D.TUILE = TUILE; D.FILET_Y = FILET_Y; D.BORD = BORD;
  var coul = new T3.Color();

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  // r1 : rayon du haut, r2 : rayon du bas ; ouvert : sans couvercles.
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function boule(r, s) { return new T3.SphereGeometry(r, s || 12, Math.max(6, Math.round((s || 12) * 0.66))); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  // Un cylindre tendu entre deux points a et b ([x, y, z]).
  var vA = new T3.Vector3(), vB = new T3.Vector3(), haut = new T3.Vector3(0, 1, 0), q = new T3.Quaternion(), un = new T3.Vector3(1, 1, 1);
  function tige(r1, r2, a, b, s) {
    vA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    var l = vA.length();
    vA.multiplyScalar(1 / l);
    q.setFromUnitVectors(haut, vA);
    vB.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    return [cyl(r1, r2, l, s || 8), new T3.Matrix4().compose(vB, q, un)];
  }

  // Couleur des lumières de chaque passerelle (rambardes, poutres, lampadaires).
  var TEINTES = [0x7fe3ff, 0xffb45a, 0xb89bff, 0xff8fd0, 0x6fffc8, 0x7fa8ff, 0xffd36a, 0xffe2a0];
  D.teinte = function (ip) { return TEINTES[ip & 7]; };

  // --- Textures peintes par le code ------------------------------------------------------------------
  // Dalle de verre : verre bleuté presque transparent, reflet en biais, givre léger, cadre clair.
  var texVerre = null;
  function textureVerre() {
    if (texVerre) return texVerre;
    texVerre = A.toile(128, function (c, n) {
      c.clearRect(0, 0, n, n);
      var g = c.createLinearGradient(0, 0, n, n);
      g.addColorStop(0, 'rgba(190,228,255,0.50)'); g.addColorStop(0.5, 'rgba(150,200,255,0.30)'); g.addColorStop(1, 'rgba(175,215,255,0.44)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
      // Reflet en biais.
      c.save(); c.globalCompositeOperation = 'lighter';
      var r = c.createLinearGradient(n * 0.15, n * 0.85, n * 0.55, n * 0.45);
      r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,0.32)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = r; c.beginPath(); c.moveTo(n * 0.1, n); c.lineTo(n * 0.38, n); c.lineTo(n, n * 0.38); c.lineTo(n, n * 0.1); c.closePath(); c.fill();
      c.restore();
      // Givre.
      for (var i = 0; i < 90; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.05 + hash(i * 7 + 3) * 0.1).toFixed(2) + ')'; c.fillRect(hash(i * 13 + 1) * n, hash(i * 29 + 5) * n, 1.5, 1.5); }
      // Cadre : un liseré clair, puis un trait plus fin à l'intérieur.
      c.strokeStyle = 'rgba(235,248,255,0.95)'; c.lineWidth = 6; c.strokeRect(3, 3, n - 6, n - 6);
      c.strokeStyle = 'rgba(200,235,255,0.45)'; c.lineWidth = 2; c.strokeRect(12, 12, n - 24, n - 24);
    });
    return texVerre;
  }
  // Lumière d'une dalle allumée : un carré doux, plus vif au bord (sur fond noir : mélange additif).
  var texLueur = null;
  function textureLueur() {
    if (texLueur) return texLueur;
    texLueur = A.toile(128, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.62);
      g.addColorStop(0, 'rgba(255,255,255,0.62)'); g.addColorStop(0.75, 'rgba(255,255,255,0.78)'); g.addColorStop(1, 'rgba(255,255,255,0.2)');
      c.fillStyle = g;
      c.shadowColor = '#fff'; c.shadowBlur = 16;
      c.fillRect(16, 16, n - 32, n - 32);
      c.shadowBlur = 10; c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(14, 14, n - 28, n - 28);
    });
    return texLueur;
  }
  D.textureLueur = textureLueur;
  // Fenêtres des immeubles : 4 m × 4 m, deux étages de trois fenêtres, allumées ou non.
  var texFenetres = null;
  function textureFenetres() {
    if (texFenetres) return texFenetres;
    texFenetres = A.toile(256, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      var cols = ['255,214,150', '255,236,200', '170,210,255', '255,190,140', '200,255,240'];
      for (var e = 0; e < 4; e++) for (var f = 0; f < 6; f++) {
        var h = hash(e * 31 + f * 7 + 3), x = 12 + f * 40, y = 10 + e * 62;
        if (h < 0.38) { c.fillStyle = 'rgb(12,14,26)'; c.fillRect(x, y, 26, 40); continue; }
        var col = cols[Math.floor(hash(e * 5 + f * 11) * cols.length)], a = 0.5 + hash(f * 3 + e) * 0.5;
        c.fillStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')'; c.fillRect(x, y, 26, 40);
        if (hash(e + f * 17) > 0.62) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x, y, 26, 8 + hash(e * f + 2) * 22); }
      }
      c.fillStyle = '#000'; c.fillRect(0, 0, 8, 8);
    });
    texFenetres.wrapS = texFenetres.wrapT = 1000;
    return texFenetres;
  }
  // Le sol de la ville, tout en bas : îlots sombres, rues éclairées, places, jardins (40 m de côté).
  var texRues = null;
  function textureRues() {
    if (texRues) return texRues;
    texRues = A.toile(512, function (c, n) {
      c.fillStyle = '#05060c'; c.fillRect(0, 0, n, n);
      var d = n / 4;
      for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) {
        var h = hash(i * 7 + j * 13 + 1);
        c.fillStyle = h < 0.2 ? '#0b1a12' : '#0b0d16';
        c.fillRect(i * d + 9, j * d + 9, d - 18, d - 18);
        // Petites lumières des cours et des jardins.
        for (var k = 0; k < 14; k++) {
          c.fillStyle = 'rgba(255,' + (190 + Math.floor(hash(i * 3 + j * 5 + k) * 60)) + ',140,' + (0.35 + hash(k * 3 + i) * 0.5).toFixed(2) + ')';
          c.fillRect(i * d + 14 + hash(i * 37 + j * 11 + k * 7) * (d - 28), j * d + 14 + hash(i * 19 + j * 41 + k * 3) * (d - 28), 2, 2);
        }
      }
      // Rues : une bande orangée, des réverbères en pointillés.
      c.strokeStyle = 'rgba(255,170,90,0.55)'; c.lineWidth = 7;
      for (i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * d, 0); c.lineTo(i * d, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d); c.lineTo(n, i * d); c.stroke(); }
      c.fillStyle = 'rgba(255,225,160,0.95)';
      for (i = 0; i <= 4; i++) for (j = 0; j < 32; j++) { c.fillRect(i * d - 2, j * (n / 32), 4, 4); c.fillRect(j * (n / 32), i * d - 2, 4, 4); }
    });
    texRues.wrapS = texRues.wrapT = 1000;
    return texRues;
  }
  // Enseignes : huit symboles au néon (aucune lettre), sur une planche de 4 × 2 cases.
  var texSignes = null;
  function textureSignes() {
    if (texSignes) return texSignes;
    texSignes = A.toile(512, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      var w = n / 4, h = n / 2, r = w * 0.3;
      function tube(trace, i) {
        c.save(); c.translate((i % 4) * w + w / 2, Math.floor(i / 4) * h + h / 2); c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 18; c.shadowColor = '#fff'; c.shadowBlur = 20; c.beginPath(); trace(c); c.stroke();
        c.strokeStyle = '#fff'; c.lineWidth = 7; c.shadowBlur = 8; c.beginPath(); trace(c); c.stroke();
        c.restore();
      }
      tube(function (c) { c.arc(0, 0, r, 0, PI * 2); c.moveTo(r * 0.4, 0); c.arc(0, 0, r * 0.4, 0, PI * 2); }, 0);                                       // cercles
      tube(function (c) { for (var k = 0; k < 10; k++) { var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.42 : r; if (k) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); }, 1);  // étoile
      tube(function (c) { c.moveTo(-r, r * 0.4); c.quadraticCurveTo(0, -r * 1.2, r, r * 0.4); c.moveTo(-r * 0.5, r * 0.4); c.quadraticCurveTo(0, -r * 0.4, r * 0.5, r * 0.4); }, 2);   // arcs
      tube(function (c) { c.moveTo(0, -r); c.lineTo(r * 0.8, 0); c.lineTo(0, r); c.lineTo(-r * 0.8, 0); c.closePath(); }, 3);                               // losange
      tube(function (c) { for (var k = 0; k < 3; k++) { var y = -r * 0.5 + k * r * 0.5; c.moveTo(-r, y); for (var x = -r; x <= r; x += 5) c.lineTo(x, y + Math.sin(x / r * PI * 1.5) * r * 0.16); } }, 4);   // vagues
      tube(function (c) { c.arc(-r * 0.1, 0, r, PI * 0.35, PI * 1.65); c.arc(r * 0.35, -r * 0.05, r * 0.78, PI * 1.45, PI * 0.55, true); }, 5);              // croissant
      tube(function (c) { c.moveTo(-r, r * 0.6); c.lineTo(-r * 0.3, -r * 0.4); c.lineTo(r * 0.2, r * 0.2); c.lineTo(r, -r * 0.7); }, 6);                     // ligne brisée
      tube(function (c) { c.arc(0, r * 0.15, r * 0.55, PI, 0); c.moveTo(-r * 0.55, r * 0.15); c.lineTo(0, r * 0.9); c.lineTo(r * 0.55, r * 0.15); }, 7);     // cœur
    });
    return texSignes;
  }
  function uvSigne(geo, i) {
    var u = geo.attributes.uv, cx = (i % 4) / 4, cy = 1 - (Math.floor(i / 4) + 1) / 2;
    for (var k = 0; k < u.count; k++) u.setXY(k, cx + u.getX(k) / 4, cy + u.getY(k) / 2);
    return geo;
  }
  // Uv d'une boîte à l'échelle de la texture des fenêtres (m mètres par motif, 4 par défaut) ; dessus et
  // dessous prennent le coin sombre.
  function uvBoite(geo, l, h, p, m) {
    m = m || 4;
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4), su, sv;
      if (face === 2 || face === 3) { u.setXY(i, 0.005, 0.995); continue; }
      if (face < 2) { su = p / m; sv = h / m; } else { su = l / m; sv = h / m; }
      u.setXY(i, u.getX(i) * su, u.getY(i) * sv);
    }
    return geo;
  }
  function uvNoir(geo) { var u = geo.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, 0.005, 0.995); return geo; }
  var matImm = null;
  function matImmeubles() {
    if (!matImm) matImm = new T3.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveMap: textureFenetres(), vertexColors: true });
    return matImm;
  }
  D.matImmeubles = matImmeubles;
  // La ville tout en bas : mêmes fenêtres, un peu moins vives (la passerelle reste ce qui brille le plus).
  var matVille = null;
  function matImmeublesVille() {
    if (!matVille) matVille = new T3.MeshLambertMaterial({ color: 0xffffff, emissive: 0xa8a8a8, emissiveMap: textureFenetres(), vertexColors: true });
    return matVille;
  }
  // Dégradé de haut en bas (puits de lumière, faisceaux) : clair en bas, éteint en haut.
  function degrade(geo, bas, hautY) {
    var p = geo.attributes.position, col = [];
    for (var i = 0; i < p.count; i++) { var f = Math.max(0, Math.min(1, (p.getY(i) - bas) / (hautY - bas))); var v = Math.pow(1 - f, 1.4); col.push(v, v, v); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }

  // --- Funambule -------------------------------------------------------------------------------------
  // Pièces faites de formes réunies ; chaque sommet garde son rôle (costume, blanc, peau…), recolorié
  // quand le funambule change de place ou de tenue (jamais une nouvelle forme ni une nouvelle matière).
  function piece(liste) {
    var roles = [];
    liste.forEach(function (x) { var n = x[0].attributes.position.count; for (var i = 0; i < n; i++) roles.push(x[2]); });
    var g = A.fusion(liste.map(function (x) { return [x[0], x[1], 0xffffff]; }));
    g.userData.roles = roles;
    return g;
  }
  function teindre(geo, tons) {
    var c = geo.attributes.color, r = geo.userData.roles;
    for (var i = 0; i < r.length; i++) { coul.setHex(tons[r[i]]); c.setXYZ(i, coul.r, coul.g, coul.b); }
    c.needsUpdate = true;
  }
  var PEAUX = [0xf4cba8, 0xdca37c, 0xab6d47, 0x70452f];
  var CHEVEUX = [0x3a2418, 0x7a4a22, 0x1c1410, 0xc98a3a];
  var CHAPEAUX = [0x24263a, 0xefe9dc, 0x6e4326, 0x34506a];
  var matF = null;
  D.matFunambule = function () {
    if (!matF) matF = A.matiere(0xffffff, { vertexColors: true, bord: 0.55, teinteBord: 0xd8e6ff, emissive: 0x14141c });
    return matF;
  };
  var formes = null;
  function fabriquer() {
    var L = {};
    // Jambes (origine aux hanches) : collants, chaussons blancs.
    L.jambes = [];
    [-1, 1].forEach(function (s) {
      L.jambes.push([cyl(0.05, 0.04, 0.42, 10), M(s * 0.066, -0.21, 0), 'c']);
      L.jambes.push([boule(0.05, 10), M(s * 0.066, -0.43, 0.035, 0, 0, 0, 1, 0.62, 1.7), 'B']);
    });
    // Buste (origine aux hanches) : culotte bouffante, justaucorps, boutons, ceinture, fraise, bras qui
    // tiennent le balancier devant la poitrine.
    var b = [];
    b.push([boule(0.135, 14), M(0, 0.035, 0, 0, 0, 0, 1.06, 0.78, 0.96), 'C']);
    b.push([cyl(0.112, 0.13, 0.3, 14), M(0, 0.2, 0), 'C']);
    b.push([new T3.TorusGeometry(0.128, 0.02, 6, 22), M(0, 0.07, 0, PI / 2, 0, 0), 'B']);
    [0.14, 0.21, 0.28].forEach(function (y) { b.push([boule(0.019, 8), M(0, y, 0.12 - (y - 0.14) * 0.06), 'B']); });
    b.push([new T3.TorusGeometry(0.106, 0.052, 8, 20), M(0, 0.37, 0, PI / 2, 0, 0, 1, 1, 0.55), 'B']);
    b.push([new T3.TorusGeometry(0.12, 0.03, 6, 20), M(0, 0.345, 0, PI / 2, 0, 0, 1, 1, 0.6), 'B']);
    b.push([cyl(0.042, 0.045, 0.08, 10), M(0, 0.41, 0), 'P']);
    [-1, 1].forEach(function (s) {
      b.push([boule(0.056, 10), M(s * 0.135, 0.31, 0), 'C']);
      b.push(tige(0.044, 0.04, [s * 0.15, 0.31, 0], [s * 0.215, 0.2, 0.085], 8).concat(['C']));
      b.push(tige(0.04, 0.036, [s * 0.215, 0.2, 0.085], [s * 0.2, 0.215, 0.19], 8).concat(['C']));
      b.push([boule(0.042, 10), M(s * 0.2, 0.218, 0.2), 'B']);
    });
    b.push([cyl(0.013, 0.013, 1.5, 8), M(0, 0.218, 0.21, 0, 0, PI / 2), 'M']);
    b.push([boule(0.022, 8), M(-0.75, 0.218, 0.21), 'M']);
    b.push([boule(0.022, 8), M(0.75, 0.218, 0.21), 'M']);
    L.buste = b;
    // Tête (origine au cou) : visage de dessin animé (deux points pour les yeux, un sourire), oreilles, cheveux.
    L.tete = [
      [boule(0.125, 18), M(0, 0.03, 0), 'P'],
      [boule(0.12, 14), M(0, 0.06, -0.03, 0, 0, 0, 1.02, 0.95, 1), 'h'],
      [boule(0.019, 8), M(-0.045, 0.055, 0.113), 'N'],
      [boule(0.019, 8), M(0.045, 0.055, 0.113), 'N'],
      [boule(0.024, 8), M(-0.073, 0.0, 0.1, 0, 0, 0, 1, 0.7, 0.5), 'R'],
      [boule(0.024, 8), M(0.073, 0.0, 0.1, 0, 0, 0, 1, 0.7, 0.5), 'R'],
      [boule(0.024, 8), M(0, 0.022, 0.128), 'p'],
      [new T3.TorusGeometry(0.034, 0.008, 5, 12, PI), M(0, -0.012, 0.114, 0, 0, PI), 'N'],
      [boule(0.03, 8), M(-0.123, 0.03, 0), 'P'],
      [boule(0.03, 8), M(0.123, 0.03, 0), 'P'],
    ];
    // Quatre chapeaux (origine au cou) : haut-de-forme, béret, bonnet à pompon, casquette plate.
    L.chapeaux = [
      [[cyl(0.16, 0.16, 0.016, 20), M(0, 0.135, 0), 'H'], [cyl(0.088, 0.096, 0.18, 16), M(0, 0.23, 0), 'H'], [cyl(0.098, 0.098, 0.032, 16), M(0, 0.165, 0), 'C']],
      [[boule(0.13, 16), M(0.015, 0.13, -0.01, 0, 0, 0.22, 1.14, 0.36, 1.12), 'H'], [cyl(0.012, 0.012, 0.035, 6), M(0.02, 0.185, -0.01), 'H']],
      [[new T3.SphereGeometry(0.134, 16, 8, 0, PI * 2, 0, PI * 0.5), M(0, 0.045, -0.005), 'H'], [new T3.TorusGeometry(0.13, 0.024, 6, 22), M(0, 0.06, -0.005, PI / 2, 0, 0), 'C'], [boule(0.046, 10), M(0, 0.19, -0.01), 'C']],
      [[cyl(0.136, 0.13, 0.05, 16), M(0, 0.125, -0.01, -0.12, 0, 0, 1, 1, 1.06), 'H'], [boite(0.17, 0.016, 0.1), M(0, 0.115, 0.14, 0.12, 0, 0), 'H']],
    ];
    formes = L;
  }
  D.funambule = function () {
    if (!formes) fabriquer();
    var mat = D.matFunambule();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    pivot.position.y = 0.62; corps.position.y = -0.62;
    var jambes = new T3.Group(); jambes.position.y = 0.46; corps.add(jambes);
    var buste = new T3.Group(); buste.position.y = 0.46; corps.add(buste);
    var cou = new T3.Group(); cou.position.y = 0.46; buste.add(cou);
    var geos = [];
    function morceau(parent, liste) { var geo = piece(liste); geos.push(geo); var m = new T3.Mesh(geo, mat); parent.add(m); return m; }
    morceau(jambes, formes.jambes);
    morceau(buste, formes.buste);
    morceau(cou, formes.tete);
    var chapeaux = formes.chapeaux.map(function (l) { return morceau(cou, l); });
    // Extrémités du balancier (les lanternes y sont dessinées par la scène).
    var bouts = [new T3.Object3D(), new T3.Object3D()];
    bouts[0].position.set(-0.78, 0.218, 0.21); bouts[1].position.set(0.78, 0.218, 0.21);
    buste.add(bouts[0]); buste.add(bouts[1]);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, jambes: jambes, buste: buste, cou: cou, chapeaux: chapeaux, bouts: bouts, geos: geos,
      couleur: -1, tenue: -1, px: 0, py: 0, pz: 0, cap: PI, ox: 0, oz: 0, phase: Math.random() * 6, vu: false };
  };
  // Tenue : couleur de la place (justaucorps, pompon, ruban), et selon st (0 à 63) le chapeau (2 bits),
  // sa couleur (2 bits) et la peau (2 bits).
  D.habiller = function (p, couleur, st) {
    if (p.couleur === couleur && p.tenue === st) return;
    p.couleur = couleur; p.tenue = st;
    var forme = st & 3, tons = {
      C: couleur, c: A.melange(couleur, 0x101020, 0.38), B: 0xf6f3ec, N: 0x1a1420, M: 0xd5dbe6, R: 0xff9aa4,
      P: PEAUX[(st >> 4) & 3], p: A.melange(PEAUX[(st >> 4) & 3], 0x9a4030, 0.22), H: CHAPEAUX[(st >> 2) & 3], h: CHEVEUX[(st + (st >> 3)) & 3],
    };
    // Un chapeau clair sur une tenue claire : on le fonce un peu pour qu'il se détache.
    if (tons.H === 0xefe9dc && ((couleur >> 16) & 255) * 0.3 + ((couleur >> 8) & 255) * 0.59 + (couleur & 255) * 0.11 > 170) tons.H = 0x9a8f7c;
    p.geos.forEach(function (geo) { teindre(geo, tons); });
    p.chapeaux.forEach(function (c, i) { c.visible = i === forme; });
  };

  // --- Dalles de verre et leur lumière ---------------------------------------------------------------------
  // Toutes les dalles se ressemblent : rien ne dit laquelle est sûre. Une seule forme répétée (NG dalles au
  // plus), et une seule nappe de lumière par-dessus (chemin montré, rappel, dalle foulée).
  D.dalles = function (n) {
    var geo = boite(TUILE, 0.07, TUILE);
    geo.translate(0, -0.035, 0);
    var mat = new T3.MeshLambertMaterial({ color: 0xb4dcff, map: textureVerre(), emissive: 0x2a4a72, emissiveMap: textureVerre(), transparent: true, opacity: 0.85, depthWrite: false });
    var dalles = new T3.InstancedMesh(geo, mat, n);
    dalles.renderOrder = 2; dalles.frustumCulled = false;
    var lgeo = new T3.PlaneGeometry(TUILE * 1.12, TUILE * 1.12); lgeo.rotateX(-PI / 2);
    var lueurs = new T3.InstancedMesh(lgeo, additif(0xffffff, { map: textureLueur() }), n);
    lueurs.renderOrder = 3; lueurs.frustumCulled = false;
    for (var i = 0; i < n; i++) lueurs.setColorAt(i, coul.setHex(0xffffff));
    return { dalles: dalles, lueurs: lueurs };
  };

  // --- Filet lumineux ---------------------------------------------------------------------------------------
  // Un grand filet tendu sous la passerelle : mailles en losange qui brillent, creux qui suit chaque chute
  // (jusqu'à 8 en même temps) et ondule avant de se calmer.
  D.filet = function () {
    var geo = new T3.PlaneGeometry(1, 1, 48, 72); geo.rotateX(-PI / 2);
    // Huit impacts (x, z, instant, force), à plat : le three.js réduit n'a pas Vector4.
    var impacts = new Float32Array(32); for (var i = 0; i < 8; i++) impacts[i * 4 + 2] = -100;
    var mat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide, fog: false,
      uniforms: { uT: { value: 0 }, uImp: { value: impacts }, uCol: { value: new T3.Color(0x5fe2ff) }, uFort: { value: 0.62 }, uTaille: { value: new T3.Vector2(10, 20) }, uCentre: { value: new T3.Vector2(0, 0) } },
      vertexShader: [
        'uniform float uT; uniform vec4 uImp[8];',
        'varying vec2 vXZ; varying float vCreux;',
        'void main() {',
        '  vec4 w = modelMatrix * vec4(position, 1.0);',
        '  float creux = 0.0;',
        '  for (int i = 0; i < 8; i++) {',
        '    vec4 im = uImp[i]; float age = uT - im.z;',
        '    if (age > 0.0 && age < 3.0) {',
        '      vec2 d = w.xz - im.xy; float r2 = dot(d, d);',
        '      creux += im.w * exp(-r2 / 5.0) * exp(-age * 2.0) * cos(age * 8.0);',
        '    }',
        '  }',
        '  w.y -= creux; vCreux = creux; vXZ = w.xz;',
        '  gl_Position = projectionMatrix * viewMatrix * w;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform vec3 uCol; uniform float uFort; uniform vec2 uTaille; uniform vec2 uCentre;',
        'varying vec2 vXZ; varying float vCreux;',
        'void main() {',
        '  vec2 q = vec2(vXZ.x + vXZ.y, vXZ.x - vXZ.y) / 1.2;',
        '  vec2 f = abs(fract(q) - 0.5);',
        '  float l = 0.5 - max(f.x, f.y);',
        '  float w = fwidth(l) * 1.4 + 0.012;',
        '  float ligne = 1.0 - smoothstep(0.0, w, l);',
        '  vec2 b = abs(vXZ - uCentre) / uTaille;',
        '  float bord = 1.0 - smoothstep(0.55, 1.0, max(b.x, b.y));',
        '  float c = (ligne * 0.85 + 0.05) * bord * uFort * (1.0 + abs(vCreux) * 0.9);',
        '  gl_FragColor = vec4(uCol * c, 1.0);',
        '  #include <colorspace_fragment>',
        '}'].join('\n'),
    });
    var m = new T3.Mesh(geo, mat);
    m.renderOrder = 1; m.frustumCulled = false;
    var prochain = 0;
    return {
      mesh: m, mat: mat,
      // Le filet d'une passerelle : un peu plus large et plus long qu'elle.
      poser: function (x0, x1, z0, z1) {
        var l = x1 - x0, p = z0 - z1;
        m.scale.set(l, 1, p); m.position.set((x0 + x1) / 2, FILET_Y, (z0 + z1) / 2);
        mat.uniforms.uTaille.value.set(l / 2, p / 2); mat.uniforms.uCentre.value.set((x0 + x1) / 2, (z0 + z1) / 2);
      },
      // Un funambule tombe dedans en (x, z) : le filet se creuse de f mètres.
      impact: function (x, z, t, f) { var j = prochain * 4; impacts[j] = x; impacts[j + 1] = z; impacts[j + 2] = t; impacts[j + 3] = f === undefined ? 0.9 : f; prochain = (prochain + 1) % 8; },
      creux: function (x, z, t) {
        var s = 0;
        for (var i = 0; i < 8; i++) {
          var j = i * 4, age = t - impacts[j + 2];
          if (age > 0 && age < 3) { var dx = x - impacts[j], dz = z - impacts[j + 1]; s += impacts[j + 3] * Math.exp(-(dx * dx + dz * dz) / 5) * Math.exp(-age * 2) * Math.cos(age * 8); }
        }
        return s;
      },
      maj: function (t) { mat.uniforms.uT.value = t; },
    };
  };

  // --- Passerelle ---------------------------------------------------------------------------------------
  // Grille d'acier sous les dalles, rambardes lumineuses sur tout le tour (sauf face aux deux toits), deux
  // poutres maîtresses et leurs croisillons, lampadaires, et dans les trous : piliers ou puits de lumière.
  D.passerelle = function (P, ip) {
    var g = new T3.Group(), W = P.W, L = P.L, msk = P.masque, teinte = TEINTES[ip & 7], nom = O.CARTES[ip];
    var acier = [], lumiere = [], halos = [], puits = [];
    function X(x) { return (x - P.cx) * PAS; }
    function Z(y) { return -y * PAS; }
    function dans(x, y) { return x >= 0 && x < W && y >= 0 && y < L && msk[y * W + x] === 1; }
    var ACIER = 0x2c3246, SOMBRE = 0x1c2030;
    var vus = {}, coins = {};
    function arete(cle, a, b, bordure) {
      if (vus[cle]) return; vus[cle] = 1;
      var mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]), long = Math.abs(b[0] - a[0]) > 0;
      acier.push([boite(long ? l : 0.11, 0.12, long ? 0.11 : l), M(mx, -0.1, mz), ACIER]);
      [a, b].forEach(function (p) {
        var k = p[0].toFixed(2) + ',' + p[1].toFixed(2);
        if (coins[k]) return; coins[k] = 1;
        acier.push([cyl(0.07, 0.07, 0.14, 8), M(p[0], -0.09, p[1]), SOMBRE]);
        lumiere.push([boule(0.035, 6), M(p[0], -0.01, p[1]), A.melange(teinte, 0x000000, 0.25)]);
      });
      if (!bordure) return;
      // Rambarde : poteaux, main courante lumineuse, lisse basse.
      [a, b].forEach(function (p) {
        var k = 'r' + p[0].toFixed(2) + ',' + p[1].toFixed(2);
        if (coins[k]) return; coins[k] = 1;
        acier.push([cyl(0.028, 0.034, 0.74, 8), M(p[0], 0.33, p[1]), ACIER]);
        lumiere.push([boule(0.045, 8), M(p[0], 0.72, p[1]), teinte]);
      });
      lumiere.push([cyl(0.024, 0.024, l, 6), M(mx, 0.7, mz, long ? 0 : PI / 2, 0, long ? PI / 2 : 0), teinte]);
      acier.push([cyl(0.016, 0.016, l, 6), M(mx, 0.34, mz, long ? 0 : PI / 2, 0, long ? PI / 2 : 0), 0x5a6478]);
    }
    var x, y, h = PAS / 2;
    for (y = 0; y < L; y++) for (x = 0; x < W; x++) {
      if (!dans(x, y)) continue;
      var cx = X(x), cz = Z(y);
      // Côtés : bordure si la voisine n'existe pas (sauf face au toit de départ, ou d'arrivée).
      arete('h' + x + ',' + y, [cx - h, cz + h], [cx + h, cz + h], y > 0 && !dans(x, y - 1));
      arete('h' + x + ',' + (y + 1), [cx - h, cz - h], [cx + h, cz - h], y < L - 1 && !dans(x, y + 1));
      arete('v' + x + ',' + y, [cx - h, cz + h], [cx - h, cz - h], !dans(x - 1, y));
      arete('v' + (x + 1) + ',' + y, [cx + h, cz + h], [cx + h, cz - h], !dans(x + 1, y));
    }
    // Rangées de départ et d'arrivée : bordure partout sauf là où l'on passe (milieu au départ ; à
    // l'arrivée, tout le bord, car la dernière dalle du chemin change à chaque manche).
    for (x = 0; x < W; x++) if (dans(x, 0) && x !== P.cx) arete('d' + x, [X(x) - h, h + 0.02], [X(x) + h, h + 0.02], true);
    // Poutres maîtresses sous les bords, croisillons sous chaque rangée.
    var demi = W * PAS / 2 + 0.12, z0 = BORD + 0.4, z1 = Z(L - 1) - BORD - 0.4;
    [-1, 1].forEach(function (s) {
      acier.push([boite(0.26, 0.42, z0 - z1), M(s * demi, -0.42, (z0 + z1) / 2), ACIER]);
      lumiere.push([boite(0.03, 0.05, z0 - z1), M(s * (demi + 0.135), -0.42, (z0 + z1) / 2), teinte]);
    });
    for (y = -1; y < L; y++) {
      var zz = Z(y) - h;
      acier.push([boite(demi * 2, 0.1, 0.1), M(0, -0.28, zz), SOMBRE]);
      if (y >= 0 && y % 2 === 0) {
        var a1 = tige(0.03, 0.03, [-demi, -0.5, zz], [demi, -0.5, zz - PAS * 2], 6), a2 = tige(0.03, 0.03, [demi, -0.5, zz], [-demi, -0.5, zz - PAS * 2], 6);
        if (zz - PAS * 2 > z1) { acier.push([a1[0], a1[1], SOMBRE]); acier.push([a2[0], a2[1], SOMBRE]); }
      }
    }
    // Lampadaires sur la rambarde, toutes les trois rangées, de chaque côté.
    for (y = 1; y < L - 1; y += 3) {
      var gx = -1, dx = -1;
      for (x = 0; x < W; x++) if (dans(x, y)) { if (gx < 0) gx = x; dx = x; }
      if (gx < 0) continue;
      [[X(gx) - h - 0.05, -1], [X(dx) + h + 0.05, 1]].forEach(function (c) {
        acier.push([cyl(0.035, 0.05, 2.1, 8), M(c[0], 1.05, Z(y)), ACIER]);
        acier.push(tige(0.025, 0.025, [c[0], 2.05, Z(y)], [c[0] - c[1] * 0.35, 2.2, Z(y)], 6).concat([ACIER]));
        lumiere.push([boule(0.1, 10), M(c[0] - c[1] * 0.38, 2.12, Z(y)), 0xffe2b0]);
        halos.push([c[0] - c[1] * 0.38, 2.12, Z(y), 1.5, 0xffc887]);
      });
    }
    // Les trous de la grille : piliers dorés (la couronne), puits de lumière (fenêtres, jumelles).
    var decor = nom === 'couronne' ? 'piliers' : nom === 'fenetres' || nom === 'jumelles' ? 'puits' : '';
    for (y = 0; y < L; y++) for (x = 0; x < W; x++) {
      if (dans(x, y) || !decor) continue;
      var px = X(x), pz = Z(y);
      if (decor === 'piliers') {
        acier.push([cyl(0.36, 0.42, 16, 14), M(px, -7.2, pz), 0x3a3550]);
        acier.push([cyl(0.48, 0.42, 0.22, 14), M(px, 0.86, pz), 0xb8933c]);
        acier.push([cyl(0.38, 0.38, 0.14, 14), M(px, 0.95, pz), 0x3a3550]);
        lumiere.push([boule(0.24, 14), M(px, 1.22, pz), 0xffe39a]);
        lumiere.push([new T3.TorusGeometry(0.42, 0.03, 6, 24), M(px, 0.75, pz, PI / 2, 0, 0), 0xffd36a]);
        halos.push([px, 1.22, pz, 2.2, 0xffd890]);
      } else {
        // Puits sombre, liseré à la teinte de la passerelle : jamais blanc ni doré, pour qu'on ne le prenne
        // pas pour le chemin allumé.
        var lisere = A.melange(teinte, 0x000000, 0.35);
        puits.push([cyl(0.62, 0.62, 30, 4, true), M(px, -13, pz, 0, PI / 4, 0), 0xffffff]);
        lumiere.push([boite(TUILE * 0.9, 0.03, 0.06), M(px, -0.05, pz + TUILE * 0.45), lisere]);
        lumiere.push([boite(TUILE * 0.9, 0.03, 0.06), M(px, -0.05, pz - TUILE * 0.45), lisere]);
        lumiere.push([boite(0.06, 0.03, TUILE * 0.9), M(px + TUILE * 0.45, -0.05, pz), lisere]);
        lumiere.push([boite(0.06, 0.03, TUILE * 0.9), M(px - TUILE * 0.45, -0.05, pz), lisere]);
      }
    }
    g.add(maille(A.fusion(acier), A.matiere(0xffffff, { vertexColors: true, bord: 0.6, teinteBord: A.melange(teinte, 0xffffff, 0.4) })));
    g.add(maille(A.fusion(lumiere), new T3.MeshBasicMaterial({ vertexColors: true })));
    if (puits.length) {
      var gp = A.fusion(puits); degrade(gp, -28, 2.5);
      var mp = maille(gp, additif(A.melange(teinte, 0x000000, 0.45), { vertexColors: true, opacity: 0.08, side: T3.DoubleSide, fog: false }));
      mp.renderOrder = 1; g.add(mp);
    }
    // Lanternes flottantes (les lanternes) : elles se balancent de chaque côté de la passerelle.
    var flottants = [];
    if (nom === 'lanternes') {
      for (var i = 0; i < 16; i++) {
        var s = i % 2 ? 1 : -1, yy = 1 + Math.floor(i / 2) * (L - 2) / 8;
        flottants.push({ x: s * (W * PAS / 2 + 1.4 + hash(i * 7) * 1.6), y: 1.4 + hash(i * 13 + 2) * 2.2, z: Z(yy), ph: hash(i * 3) * 6, c: [0xffb45a, 0xff8a6a, 0xffd36a][i % 3] });
      }
    }
    return { groupe: g, halos: halos, flottants: flottants, teinte: teinte,
      x0: X(0) - h - 2.5, x1: X(W - 1) + h + 2.5, z0: BORD + 1.5, z1: Z(L - 1) - BORD - 1.5 };
  };
  // Lanterne de papier (forme partagée) : corps et cerclages.
  D.lanterne = function () {
    // Lanterne de papier : plus claire au milieu, côtes un peu plus sombres, chapeau et fond de bois.
    var papier = function (x, y, z, nx, ny) {
      var cote = Math.abs(Math.sin(Math.atan2(x, z) * 4)) < 0.18 ? 0.72 : 1, v = (0.5 + 0.5 * (1 - Math.abs(ny))) * cote;
      var n = Math.round(255 * v); return (n << 16) | (Math.round(n * 0.96) << 8) | Math.round(n * 0.9);
    };
    var geo = A.fusion([[boule(0.22, 14), M(0, 0, 0, 0, 0, 0, 1, 1.2, 1), papier], [cyl(0.1, 0.1, 0.05, 10), M(0, 0.27, 0), 0x3a2a1a], [cyl(0.1, 0.1, 0.05, 10), M(0, -0.27, 0), 0x3a2a1a]]);
    return geo;
  };

  // --- Toits des deux tours ------------------------------------------------------------------------------
  // Le toit-terrasse d'une tour : dalle, parapet lumineux, la tour elle-même jusqu'à la ville. sens : +1 pour
  // le départ (le toit s'étend vers +z), −1 pour l'arrivée. Le bord du toit tourné vers la passerelle est en z = 0.
  function tour(liste, lum, sens, teinteFacade) {
    var l = 22, p = 16, H = 90;
    var zc = sens * p / 2;
    var geo = uvBoite(boite(l, H, p), l, H, p);
    liste.push([geo, M(0, -0.3 - H / 2, zc), teinteFacade]);
    // Corniche lumineuse, juste sous le toit.
    lum.push([boite(l + 0.3, 0.08, 0.08), M(0, -0.42, 0), 0xffe0b0]);
    lum.push([boite(0.08, 0.08, p), M(-l / 2 - 0.1, -0.42, zc), 0xffe0b0]);
    lum.push([boite(0.08, 0.08, p), M(l / 2 + 0.1, -0.42, zc), 0xffe0b0]);
  }
  function solToit(liste, sens) {
    var l = 18, p = PROF_TOIT;
    // Dalle du toit en lattes de bois, bord de pierre claire.
    liste.push([uvNoir(boite(l, 0.3, p)), M(0, -0.15, sens * p / 2), 0x4a3a30]);
    for (var i = 0; i < 18; i++) liste.push([uvNoir(boite(0.05, 0.02, p - 0.4)), M(-l / 2 + 0.5 + i, 0.005, sens * p / 2), 0x3a2c24]);
    liste.push([uvNoir(boite(l, 0.12, 0.3)), M(0, 0.0, sens * 0.15), 0x8a8478]);
  }
  function parapet(liste, lum, sens, ouverture) {
    var l = 18, p = PROF_TOIT;
    // Côtés et fond : un muret bas, une bande lumineuse dessus.
    [-1, 1].forEach(function (s) {
      liste.push([uvNoir(boite(0.3, 0.55, p)), M(s * (l / 2 - 0.15), 0.27, sens * p / 2), 0x6a6458]);
      lum.push([boite(0.06, 0.04, p), M(s * (l / 2 - 0.15), 0.57, sens * p / 2), 0xffd9a0]);
    });
    liste.push([uvNoir(boite(l, 0.55, 0.3)), M(0, 0.27, sens * (p - 0.15)), 0x6a6458]);
    lum.push([boite(l, 0.04, 0.06), M(0, 0.57, sens * (p - 0.15)), 0xffd9a0]);
    // Devant : rambarde basse, sauf l'ouverture (largeur ouverture) au milieu.
    var bout = l / 2, o = ouverture / 2;
    [[-bout, -o], [o, bout]].forEach(function (seg) {
      if (seg[1] - seg[0] < 0.1) return;
      var m = (seg[0] + seg[1]) / 2, ln = seg[1] - seg[0];
      liste.push([uvNoir(cyl(0.025, 0.025, ln, 6)), M(m, 0.72, sens * 0.25, 0, 0, PI / 2), 0x9aa2b0]);
      lum.push([cyl(0.02, 0.02, ln, 6), M(m, 0.74, sens * 0.25, 0, 0, PI / 2), 0xffd9a0]);
      for (var x = seg[0]; x <= seg[1] + 0.01; x += 1.2) liste.push([uvNoir(cyl(0.03, 0.035, 0.74, 6)), M(x, 0.37, sens * 0.25), 0x9aa2b0]);
    });
  }
  // Guirlande d'ampoules entre deux points, qui pend un peu : positions des ampoules dans l.
  function guirlande(l, a, b, n, creux) {
    for (var i = 0; i <= n; i++) {
      var f = i / n;
      l.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f - Math.sin(f * PI) * creux, a[2] + (b[2] - a[2]) * f]);
    }
  }
  var AMPOULES = [0xffe2a0, 0xff9a7a, 0x8fe6ff, 0xffd36a, 0xffb0e0, 0xb0ffd0];
  function ampoules(points, mat) {
    var im = new T3.InstancedMesh(boule(0.07, 8), mat || new T3.MeshBasicMaterial({ color: 0xffffff }), points.length);
    points.forEach(function (p, i) { im.setMatrixAt(i, M(p[0], p[1], p[2])); im.setColorAt(i, coul.setHex(AMPOULES[i % AMPOULES.length])); });
    return im;
  }
  // Arbuste en pot (cône de feuillage sur un pot).
  function arbuste(liste, x, z) {
    liste.push([uvNoir(cyl(0.32, 0.26, 0.5, 10)), M(x, 0.25, z), 0x6a4a3a]);
    liste.push([uvNoir(new T3.ConeGeometry(0.42, 1.3, 9)), M(x, 1.15, z), 0x2f6a46]);
    liste.push([uvNoir(new T3.ConeGeometry(0.3, 0.9, 9)), M(x, 1.65, z), 0x3c8a58]);
  }

  D.toitDepart = function () {
    var g = new T3.Group(), liste = [], lum = [], pts = [], halos = [];
    tour(liste, lum, 1, 0x3c4366);
    solToit(liste, 1);
    parapet(liste, lum, 1, 1.9);
    // Portique d'entrée : deux montants et un arc d'ampoules au-dessus du passage.
    [-1, 1].forEach(function (s) {
      liste.push([uvNoir(cyl(0.07, 0.08, 2.3, 10)), M(s * 0.95, 1.15, 0.25), 0x2c3246]);
      lum.push([boule(0.12, 10), M(s * 0.95, 2.35, 0.25), 0xffe39a]);
      halos.push([s * 0.95, 2.35, 0.25, 1.6, 0xffd890]);
    });
    for (var i = 0; i <= 12; i++) { var a = PI * i / 12; pts.push([-Math.cos(a) * 0.95, 2.3 + Math.sin(a) * 0.55, 0.25]); }
    // Pavillon au fond du toit : fenêtres éclairées, toit en pente ; cheminée d'aération, antenne.
    liste.push([uvBoite(boite(6, 3, 3), 6, 3, 3), M(0, 1.5, 8.2), 0x4a5070]);
    liste.push([uvNoir(boite(6.6, 0.25, 3.6)), M(0, 3.1, 8.2), 0x3a3448]);
    liste.push([uvNoir(cyl(0.6, 0.6, 2.2, 14)), M(-6.5, 1.1, 8), 0x7a6a5a]);
    liste.push([uvNoir(cyl(0.65, 0.5, 0.4, 14)), M(-6.5, 2.4, 8), 0x5a4a3a]);
    liste.push([uvNoir(cyl(0.04, 0.05, 4, 6)), M(6.5, 2, 8.5), 0x9aa2b0]);
    lum.push([boule(0.1, 8), M(6.5, 4.05, 8.5), 0xff4a5a]);
    arbuste(liste, -8, 1.4); arbuste(liste, 8, 1.4); arbuste(liste, -8, 6); arbuste(liste, 8, 6);
    // Guirlandes de part et d'autre, du portique aux coins du toit.
    guirlande(pts, [-1, 2.3, 0.3], [-8.6, 2.0, 0.6], 12, 0.45);
    guirlande(pts, [1, 2.3, 0.3], [8.6, 2.0, 0.6], 12, 0.45);
    guirlande(pts, [-8.6, 2.0, 0.6], [-8.6, 2.2, 9.4], 12, 0.5);
    guirlande(pts, [8.6, 2.0, 0.6], [8.6, 2.2, 9.4], 12, 0.5);
    [-8.6, 8.6].forEach(function (x) { liste.push([uvNoir(cyl(0.05, 0.06, 2.2, 6)), M(x, 1.1, 0.6), 0x2c3246]); liste.push([uvNoir(cyl(0.05, 0.06, 2.3, 6)), M(x, 1.15, 9.4), 0x2c3246]); });
    g.add(maille(A.fusion(liste, { uv: true }), matImmeubles()));
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    g.add(ampoules(pts));
    return { groupe: g, halos: halos };
  };

  // Toit d'arrivée : grande arche d'ampoules au-dessus du bord, fanions des huit couleurs, gradins et public.
  var formesPublic = null;
  function publicFormes() {
    if (formesPublic) return formesPublic;
    var corps = A.fusion([
      [cyl(0.15, 0.19, 0.6, 10), M(0, 0.3, 0), 0x3a4060],
      [boule(0.15, 12), M(0, 0.78, 0), function () { return 0xf0c8a0; }],
      [boule(0.025, 6), M(-0.05, 0.8, 0.135), 0x1a1420], [boule(0.025, 6), M(0.05, 0.8, 0.135), 0x1a1420],
      [cyl(0.04, 0.04, 0.36, 6), M(-0.2, 0.75, 0.02, 0, 0, 0.5), 0x3a4060], [cyl(0.04, 0.04, 0.36, 6), M(0.2, 0.75, 0.02, 0, 0, -0.5), 0x3a4060],
      [boule(0.05, 6), M(-0.29, 0.92, 0.03), 0xf0c8a0], [boule(0.05, 6), M(0.29, 0.92, 0.03), 0xf0c8a0],
    ]);
    var habit = A.fusion([[new T3.SphereGeometry(0.16, 12, 6, 0, PI * 2, 0, PI * 0.5), M(0, 0.82, 0), 0xffffff], [new T3.TorusGeometry(0.14, 0.04, 6, 14), M(0, 0.6, 0, PI / 2, 0, 0), 0xffffff]]);
    formesPublic = { corps: corps, habit: habit };
    return formesPublic;
  }
  D.toitArrivee = function () {
    var g = new T3.Group(), liste = [], lum = [], pts = [], halos = [];
    tour(liste, lum, -1, 0x463d68);
    solToit(liste, -1);
    parapet(liste, lum, -1, 15);
    // Arche : deux piliers et un arc, couverts d'ampoules ; fanions sous l'arc.
    var r = 6, hp = 1.2;
    [-1, 1].forEach(function (s) {
      liste.push([uvNoir(cyl(0.16, 0.2, hp * 2, 12)), M(s * r, hp, -0.4), 0x2c3246]);
      lum.push([new T3.TorusGeometry(0.2, 0.03, 6, 16), M(s * r, hp * 2, -0.4, PI / 2, 0, 0), 0xffd36a]);
    });
    var arc = new T3.TorusGeometry(r, 0.13, 8, 48, PI);
    liste.push([uvNoir(arc), M(0, hp * 2, -0.4), 0x2c3246]);
    for (var i = 0; i <= 30; i++) { var a = PI * i / 30; pts.push([Math.cos(a) * r, hp * 2 + Math.sin(a) * r + 0.16, -0.4]); }
    for (i = 0; i <= 8; i++) { pts.push([-r, hp * 2 * i / 8, -0.25]); pts.push([r, hp * 2 * i / 8, -0.25]); }
    // Fanions des huit couleurs, sur un fil sous l'arc.
    var fil = [];
    guirlande(fil, [-r, hp * 2 + 0.2, -0.4], [r, hp * 2 + 0.2, -0.4], 16, 0.7);
    for (i = 0; i < 16; i++) {
      var f = fil[i], f2 = fil[i + 1];
      var tri = new T3.BufferGeometry();
      tri.setAttribute('position', new T3.Float32BufferAttribute([f[0], f[1], f[2], f2[0], f2[1], f2[2], (f[0] + f2[0]) / 2, Math.min(f[1], f2[1]) - 0.55, f[2]], 3));
      tri.setAttribute('normal', new T3.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
      tri.setAttribute('uv', new T3.Float32BufferAttribute([0.005, 0.995, 0.005, 0.995, 0.005, 0.995], 2));
      liste.push([tri, null, F.COULEURS[i & 7]]);
    }
    // Lanternes hautes aux coins, gradins et public derrière une barrière basse.
    [-8.4, 8.4].forEach(function (x) {
      liste.push([uvNoir(cyl(0.06, 0.08, 3, 8)), M(x, 1.5, -1), 0x2c3246]);
      lum.push([boule(0.16, 10), M(x, 3.1, -1), 0xffe2b0]);
      halos.push([x, 3.1, -1, 2.2, 0xffc887]);
    });
    liste.push([uvNoir(boite(17, 0.3, 1.2)), M(0, 0.15, -4.6), 0x5a5468]);
    liste.push([uvNoir(boite(17, 0.6, 1.2)), M(0, 0.3, -5.8), 0x4a4458]);
    liste.push([uvNoir(boite(17, 0.9, 1.4)), M(0, 0.45, -7.1), 0x3a3448]);
    liste.push([uvNoir(cyl(0.03, 0.03, 16, 6)), M(0, 0.85, -3.7, 0, 0, PI / 2), 0x9aa2b0]);
    lum.push([cyl(0.022, 0.022, 16, 6), M(0, 0.88, -3.7, 0, 0, PI / 2), 0xffd9a0]);
    for (var x = -8; x <= 8.01; x += 1.6) liste.push([uvNoir(cyl(0.03, 0.035, 0.85, 6)), M(x, 0.42, -3.7), 0x9aa2b0]);
    // Pavillon au fond : sa porte éclairée et une corniche dorée.
    liste.push([uvBoite(boite(5, 2.6, 2), 5, 2.6, 2), M(0, 1.3, -8.9), 0x4a5070]);
    liste.push([uvNoir(boite(5.4, 0.25, 2.4)), M(0, 2.72, -8.9), 0x2c3246]);
    lum.push([boite(1.3, 1.9, 0.05), M(0, 0.95, -7.88), 0xffd9a0]);
    lum.push([boite(5.42, 0.06, 0.06), M(0, 2.6, -7.68), 0xffd36a]);
    arbuste(liste, -8.2, -3); arbuste(liste, 8.2, -3);
    g.add(maille(A.fusion(liste, { uv: true }), matImmeubles()));
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    var amp = ampoules(pts); g.add(amp);
    // Public : trois rangs sur les gradins.
    var places = [], rangs = [[-4.6, 0.3], [-5.8, 0.6], [-7.1, 0.9]], couleurs = [0xff6f8a, 0x6fd0ff, 0xffd36a, 0x9a7aff, 0x6fe0a0, 0xff9a4a];
    rangs.forEach(function (rg, j) {
      for (var k = 0; k < 11; k++) {
        var px = -7.4 + k * 1.48 + (j % 2) * 0.6 + (hash(k * 7 + j * 3) - 0.5) * 0.3;
        if (px > 7.8) continue;
        places.push({ x: px, y: rg[1], z: rg[0] + (hash(k + j * 11) - 0.5) * 0.3, cap: 0, couleur: couleurs[(k + j * 2) % couleurs.length], taille: 0.92 + hash(k * 5 + j) * 0.16 });
      }
    });
    var fp = publicFormes();
    var foule = A.foule(fp.corps, fp.habit, places, { saut: 0.12, sautFort: 0.5 });
    g.add(foule.groupe);
    return { groupe: g, halos: halos, foule: foule, ampoules: amp, nAmp: pts.length };
  };

  // --- Ville illuminée, tout en bas ---------------------------------------------------------------------
  // Immeubles bien plus bas que les deux tours tout autour, tours plus hautes au loin, enseignes (symboles),
  // feux rouges au sommet des tours, rues éclairées et voitures (points lumineux qui roulent).
  D.ville = function () {
    var g = new T3.Group(), liste = [], signes = [], feux = [];
    var SOL = -88;
    var sol = maille(new T3.PlaneGeometry(900, 900), new T3.MeshBasicMaterial({ map: textureRues(), color: 0xffffff }), 0, SOL, -10);
    sol.rotation.x = -PI / 2;
    textureRues().repeat.set(900 / 40, 900 / 40);
    g.add(sol);
    var P = [0x2ef2ff, 0xff3bd4, 0xfff04a, 0xa06bff, 0x4dff9a, 0xff8a2a];
    for (var gx = -14; gx <= 14; gx++) for (var gz = -16; gz <= 12; gz++) {
      var cx = gx * 20 + 10 + (hash(gx * 31 + gz * 7) - 0.5) * 5, cz = gz * 20 + 10 + (hash(gx * 13 + gz * 17 + 1) - 0.5) * 5;
      if (Math.abs(cx) < 22 && cz > -48 && cz < 26) continue;           // les deux tours et la place entre elles
      var d = Math.sqrt(cx * cx + (cz + 12) * (cz + 12));
      if (d > 280) continue;
      var h0 = hash(gx * 101 + gz * 37 + 5), loin = Math.min(1, Math.max(0, (d - 40) / 160));
      var hautB = SOL + 18 + h0 * 30 + loin * loin * (30 + 70 * hash(gx * 3 + gz * 11));
      if (d < 70) hautB = Math.min(hautB, -16 - h0 * 10);
      var w = 8 + hash(gx * 7 + gz) * 7, p = 8 + hash(gx + gz * 9) * 7, H = hautB - SOL;
      var teinte = A.melange(0x232a48, 0x434b72, hash(gx * 5 + gz * 3));
      // Fenêtres plus grandes que sur les deux tours (8 m par motif) : la ville au loin reste calme à l'œil.
      liste.push([uvBoite(boite(w, H, p), w, H, p, 8), M(cx, SOL + H / 2, cz), teinte]);
      if (hautB > -10) feux.push([cx, hautB + 0.8, cz]);
      if (hash(gx * 9 + gz * 21) > 0.5) liste.push([uvNoir(boite(w * 0.35, 1.6, p * 0.3)), M(cx - w * 0.15, hautB + 0.8, cz + p * 0.2), 0x30323c]);
      // Enseigne sur la face tournée vers la passerelle.
      if (d < 170 && hash(gx * 47 + gz * 53) > 0.6) {
        var ang = Math.atan2(-(cz + 12), -cx), fx = Math.cos(ang), fz = Math.sin(ang);
        var face = Math.abs(fx) > Math.abs(fz) ? [Math.sign(fx), 0] : [0, Math.sign(fz)];
        var sx = cx + face[0] * (w / 2 + 0.1), sz = cz + face[1] * (p / 2 + 0.1), taille = 4 + hash(gx + gz) * 4;
        var rot = Math.atan2(face[0], face[1]);
        signes.push([uvSigne(new T3.PlaneGeometry(1, 1), Math.floor(hash(gx * 3 + gz * 7 + 2) * 8)), A.matrice(sx, hautB - 3 - taille * 0.6, sz, 0, rot, 0, taille, taille, 1), P[Math.floor(hash(gx * 11 + gz * 13) * P.length)]]);
      }
    }
    // La place entre les deux tours : jardin, fontaine lumineuse, allées.
    liste.push([uvNoir(boite(36, 0.4, 70)), M(0, SOL + 0.2, -12), 0x14301e]);
    liste.push([uvNoir(cyl(5, 5.4, 1, 24)), M(0, SOL + 0.6, -12), 0x5a6070]);
    var imm = maille(A.fusion(liste, { uv: true }), matImmeublesVille());
    g.add(imm);
    var lum = [];
    lum.push([new T3.TorusGeometry(4.4, 0.25, 6, 32), M(0, SOL + 1.2, -12, PI / 2, 0, 0), 0x6fe8ff]);
    lum.push([boule(1.6, 12), M(0, SOL + 2.2, -12, 0, 0, 0, 1, 1.6, 1), 0x9ff4ff]);
    for (var k = 0; k < 18; k++) lum.push([boule(0.5, 6), M(-16 + (k % 2) * 32, SOL + 1, -44 + Math.floor(k / 2) * 8), 0xffd9a0]);
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    if (signes.length) g.add(maille(A.fusion(signes, { uv: true }), additif(0xffffff, { map: textureSignes(), vertexColors: true })));
    var lf = new T3.InstancedMesh(boule(0.6, 6), new T3.MeshBasicMaterial({ color: 0xff3b55 }), Math.max(1, feux.length));
    feux.forEach(function (f, i) { lf.setMatrixAt(i, M(f[0], f[1], f[2])); });
    lf.count = feux.length;
    g.add(lf);
    // Voitures : points qui roulent le long des rues (phares blancs, feux rouges).
    var NV = 160, pos = new Float32Array(NV * 3), cols = new Float32Array(NV * 3), V = [];
    for (var v = 0; v < NV; v++) {
      var rue = Math.floor(hash(v * 7 + 1) * 30) - 15, axe = v % 2, sens = hash(v * 3) > 0.5 ? 1 : -1;
      V.push({ rue: rue * 20, axe: axe, sens: sens, t: hash(v * 11) * 600 - 300, vit: 8 + hash(v * 5) * 9, voie: sens * 1.6 });
      coul.setHex(sens > 0 ? 0xfff2d0 : 0xff5a4a); cols[v * 3] = coul.r; cols[v * 3 + 1] = coul.g; cols[v * 3 + 2] = coul.b;
    }
    var gv = new T3.BufferGeometry();
    gv.setAttribute('position', new T3.BufferAttribute(pos, 3).setUsage(T3.DynamicDrawUsage));
    gv.setAttribute('color', new T3.Float32BufferAttribute(cols, 3));
    var voitures = new T3.Points(gv, new T3.PointsMaterial({ size: 2.2, vertexColors: true, map: A.halo(), transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    voitures.frustumCulled = false;
    g.add(voitures);
    function rouler(dt) {
      for (var i = 0; i < NV; i++) {
        var c = V[i];
        c.t += c.sens * c.vit * dt;
        if (c.t > 300) c.t -= 600; else if (c.t < -300) c.t += 600;
        if (c.axe) { pos[i * 3] = c.t; pos[i * 3 + 2] = c.rue + c.voie; } else { pos[i * 3] = c.rue + c.voie; pos[i * 3 + 2] = c.t; }
        pos[i * 3 + 1] = SOL + 0.6;
      }
      gv.attributes.position.needsUpdate = true;
    }
    rouler(0);
    return {
      groupe: g,
      maj: function (t, dt) {
        lf.material.color.setScalar(Math.sin(t * 2.4) > 0 ? 1 : 0.3);
        if (A.qualite > 0 || ((t * 10) | 0) % 3 === 0) rouler(Math.min(dt, 0.1) * (A.qualite > 0 ? 1 : 3));
      },
    };
  };

  // --- Ciel : voûte du crépuscule profond, étoiles, lune et son halo -----------------------------------------
  D.ciel = function () {
    var g = new T3.Group();
    g.add(A.ciel(0x060b22, 0x3b2a62, 0x0d0a1e, 520));
    var n = 520, pos = [], i;
    for (i = 0; i < n; i++) {
      var a = hash(i * 7 + 1) * PI * 2, h = 0.08 + Math.pow(hash(i * 13 + 2), 0.7) * 0.9, r = 480;
      pos.push(Math.cos(a) * Math.cos(h * PI / 2) * r, Math.sin(h * PI / 2) * r, Math.sin(a) * Math.cos(h * PI / 2) * r);
    }
    var ge = new T3.BufferGeometry(); ge.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    var etoiles = new T3.Points(ge, new T3.PointsMaterial({ size: 2.2, sizeAttenuation: false, color: 0xdfe6ff, transparent: true, opacity: 0.85, fog: false, depthWrite: false }));
    etoiles.frustumCulled = false; etoiles.renderOrder = -9;
    g.add(etoiles);
    var lune = new T3.Group(); lune.position.set(-150, 170, -330);
    var halo = maille(new T3.PlaneGeometry(130, 130), additif(0xaab8ff, { map: A.halo(), opacity: 0.55, fog: false }));
    var disque = maille(new T3.CircleGeometry(15, 40), new T3.MeshBasicMaterial({ color: 0xf1f0ff, fog: false }));
    var ombre = maille(new T3.CircleGeometry(15, 40), new T3.MeshBasicMaterial({ color: 0xc8c8e8, fog: false, transparent: true, opacity: 0.35 }), 4, 3, 0.1);
    ombre.scale.setScalar(0.45);
    lune.add(halo); lune.add(disque); lune.add(ombre);
    g.add(lune);
    // Halo orangé de la ville, à l'horizon.
    var lueur = maille(new T3.PlaneGeometry(900, 160), additif(0xff8a5a, { map: A.halo(), opacity: 0.32, fog: false }), 0, -30, -420);
    g.add(lueur);
    return { groupe: g, lune: lune, etoiles: etoiles, maj: function (t, cam) { lune.lookAt(cam.position); etoiles.material.opacity = 0.72 + 0.13 * Math.sin(t * 1.7); } };
  };

  // Forme des éclats de verre (petit prisme plat) et des confettis.
  D.eclat = function () { var geo = cyl(0.12, 0.12, 0.018, 3); return geo; };
  D.confetti = function () { return boite(0.09, 0.012, 0.05); };
})();
