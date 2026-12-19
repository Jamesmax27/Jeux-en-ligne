/*
 * 18-decor (Jardin des Couleurs) : les formes de la scène (F.decor), dessinées avec l'atelier commun.
 * - terre(), lit(), bouquet() : le carré de terre en sillons, le massif d'une équipe, ses fleurs ;
 * - rocher(), haie(), pommier(), nenuphar(), berge(), kiosque() : ce qui occupe des cases du jardin ;
 * - cloture(W), pelouse(), alentours(W) : la palissade blanche, la pelouse tondue, et tout ce qui entoure
 *   le jardin (cabane, serre, potager, ruches, puits, banc, pique-nique, arbres, collines, papillons,
 *   oiseaux, lapins, moulinets) ;
 * - jardinier() : le jardinier d'un joueur ; bonus(type) : arrosoir, graines turbo, pelle.
 * Tout est de l'habillage : la simulation ne connaît rien de ce fichier.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI, hash = F.hash;
  var D = F.decor = {};
  var M = A.matrice, mel = A.melange;
  var RICHE = A.qualite > 1;                       // ordinateur : formes plus fines, décor complet
  var SPHERE = new T3.SphereGeometry(1, RICHE ? 14 : 10, RICHE ? 9 : 7), BOULE = new T3.SphereGeometry(1, 9, 6), RONDE = new T3.SphereGeometry(1, 7, 4);
  var CONE = new T3.ConeGeometry(1, 1, 8), BOITE = new T3.BoxGeometry(1, 1, 1), ICO = new T3.IcosahedronGeometry(1, 0);
  var CYL = new T3.CylinderGeometry(1, 1, 1, 10), CYL6 = new T3.CylinderGeometry(1, 1, 1, 6);
  var PIC = new T3.ConeGeometry(1, 1, 4); PIC.rotateY(PI / 4);
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  var cache = {};
  function une(nom, f) { return cache[nom] || (cache[nom] = f()); }

  // Bosses : chaque sommet s'écarte un peu du centre, d'après un hasard lissé (formes moins parfaites).
  function bosses(geo, ampl, freq, g) {
    var p = geo.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var k = 1 + ampl * (A.bruit(x * freq + g, y * freq * 1.1 + z * freq * 1.3 - g) - 0.5) * 2;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function feuillage(g, leger) { return bosses(new T3.SphereGeometry(1, RICHE && !leger ? 12 : 8, RICHE && !leger ? 8 : 5), 0.16, 1.7, g); }
  function coiffe(pans) { var g = new T3.ConeGeometry(1, 1, pans, 1, true); g.translate(0, 0.5, 0); return g; }   // petite coiffe à quelques pans, posée sur y = 0
  var DEMI = coiffe(5);
  // Toit à deux pans (prisme) : longueur le long de x, largeur le long de z, faîte à la hauteur « haut ».
  function prisme(lon, larg, haut) {
    var a = lon / 2, b = larg / 2, P = [
      -a, 0, b, a, 0, b, a, haut, 0, -a, 0, b, a, haut, 0, -a, haut, 0,
      a, 0, -b, -a, 0, -b, -a, haut, 0, a, 0, -b, -a, haut, 0, a, haut, 0,
      a, 0, b, a, 0, -b, a, haut, 0, -a, 0, -b, -a, 0, b, -a, haut, 0,
    ];
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(P, 3));
    g.computeVertexNormals();
    return g;
  }
  // Réunit des formes déjà teintes (attribut « color »), chacune posée par sa matrice. teinte : facultative.
  var cT = new T3.Color();
  function assembler(liste) {
    var pos = [], nor = [], col = [], idx = [], base = 0;
    liste.forEach(function (x) {
      var g = x[0].clone();
      if (x[1]) g.applyMatrix4(x[1]);
      var p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index, i;
      cT.setHex(x[2] === undefined ? 0xffffff : x[2]);
      for (i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i));
        col.push(c.getX(i) * cT.r, c.getY(i) * cT.g, c.getZ(i) * cT.b);
      }
      if (ix) for (i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
      else for (i = 0; i < p.count; i++) idx.push(i + base);
      base += p.count;
      g.dispose();
    });
    var r = new T3.BufferGeometry();
    r.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    r.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    r.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    r.setIndex(idx);
    return r;
  }

  // --- Matière qui ondule au vent (fleurs) -----------------------------------------------------------------
  // Le haut de chaque forme se balance ; chaque case a son propre rythme (d'après sa place).
  var TEMPS = { value: 0 };
  D.temps = TEMPS;
  D.matVent = function (couleur, o) {
    o = Object.assign({}, o || {});
    var bord = o.bord === undefined ? 0.22 : o.bord, force = o.vent === undefined ? 1 : o.vent;
    delete o.bord; delete o.vent;
    var m = new T3.MeshLambertMaterial(Object.assign({ color: couleur }, o));
    m.onBeforeCompile = function (sh) {
      sh.uniforms.uT = TEMPS; sh.uniforms.uVent = { value: force }; sh.uniforms.uBord = { value: bord };
      sh.vertexShader = 'uniform float uT;\nuniform float uVent;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat fPh = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 1.3;\n#else\nfloat fPh = 0.0;\n#endif\n' +
        'float fPli = max(0.0, transformed.y) * uVent;\ntransformed.x += sin(uT * 1.9 + fPh) * 0.2 * fPli;\ntransformed.z += cos(uT * 1.5 + fPh * 1.3) * 0.14 * fPli;');
      sh.fragmentShader = 'uniform float uBord;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
        'float fBord = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n' +
        'outgoingLight += vec3(uBord * fBord * fBord * fBord) * (0.3 + 0.7 * diffuseColor.rgb);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = function () { return 'jardin-vent'; };
    return m;
  };

  // --- Cases du jardin ------------------------------------------------------------------------------------
  // Carré aux coins un peu arrondis, bombé : rond de 0 (carré) à 1 (presque rond).
  function arrondir(g, d, rond, dessus) {
    var p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var u = p.getX(i) / d, v = p.getZ(i) / d, m = Math.max(Math.abs(u), Math.abs(v)), r = Math.pow(u * u * u * u + v * v * v * v, 0.25);
      var k = 1 + ((r > 0 ? m / r : 1) - 1) * rond;
      p.setX(i, u * k * d); p.setZ(i, v * k * d);
      p.setY(i, dessus(p.getY(i) > 0, m, p.getX(i), p.getZ(i), p.getY(i)));
    }
    g.computeVertexNormals();
    return g;
  }
  // Retire le dessous d'une boîte (jamais vu) : quatrième groupe de faces de BoxGeometry.
  function sansFond(g) {
    var fond = g.groups[3], idx = Array.prototype.slice.call(g.index.array);
    idx.splice(fond.start, fond.count);
    g.setIndex(idx); g.clearGroups();
    return g;
  }
  // Pétale en goutte : étroit vers le cœur de la fleur, rond au bout, relevé le long de sa nervure.
  function geoPetale(n) {
    var pos = [0.15, 1, 0], idx = [], i;
    for (i = 0; i < n; i++) { var a = i / n * PI * 2, x = Math.cos(a); pos.push(x, 0, Math.sin(a) * (0.55 + 0.45 * (x + 1) / 2)); }
    for (i = 0; i < n; i++) idx.push(0, 1 + (i + 1) % n, 1 + i);
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // Massif d'une équipe : un coussin bas, clair au milieu, plus soutenu sur le bord (sa couleur vient de la case).
  D.lit = function () {
    var seg = RICHE ? 3 : 2, l = 0.95, h = 0.1;
    var g = arrondir(sansFond(new T3.BoxGeometry(l, h, l, seg, 1, seg)), l / 2, 0.45, function (haut, m) { return haut ? h * (0.74 + 0.26 * (1 - m * m * m)) : 0; });
    return A.fusion([[g, null, function (x, y, z) {
      var m = Math.max(Math.abs(x), Math.abs(z)) / (l / 2);
      return y < 0.04 ? 0x8f8f8f : m < 0.55 ? 0xffffff : mel(0xffffff, 0xb4b4b4, (m - 0.55) / 0.45);
    }]]);
  };
  // Terre nue : un carré de terre retournée, en sillons.
  D.terre = function () {
    var seg = 6, l = 0.95, h = 0.082, creux = 0.02;
    var g = arrondir(sansFond(new T3.BoxGeometry(l, h, l, 2, 1, seg)), l / 2, 0.4, function (haut, m, x, z) {
      return haut ? h * (0.72 + 0.28 * (1 - m * m * m)) + creux * Math.cos(z / l * PI * 6) * (1 - m * m * m) : 0;
    });
    return A.fusion([[g, null, function (x, y, z) {
      if (y < 0.03) return 0x5b3a22;
      var f = (Math.cos(z / l * PI * 6) + 1) / 2;
      return mel(mel(0x7a4d2c, 0xb07c4c, f), 0x5f3c22, A.bruit(x * 9 + 2, z * 9) * 0.35);
    }]]);
  };

  // Bouquet d'une case : trois fleurs (quatre sur ordinateur) à pétales relevés, tiges, feuilles et cœurs.
  // Deux formes : les pétales (teints à la couleur de l'équipe) et le reste (vert et jaune).
  D.bouquet = function () {
    var petale = geoPetale(RICHE ? 7 : 5), tige = new T3.CylinderGeometry(1, 1, 1, 3, 1, true), feuille = coiffe(4), coeur = coiffe(RICHE ? 6 : 4);
    var P = [], V = [];
    var fleurs = [[0.21, -0.2, 0.17, 1], [-0.25, -0.07, 0.13, 0.92], [0.04, 0.25, 0.15, 0.96], [-0.04, -0.02, 0.25, 1.08]].slice(0, RICHE ? 4 : 3);
    fleurs.forEach(function (f, n) {
      var x = f[0], z = f[1], h = f[2], s = f[3], np = n === 3 ? 6 : 5;
      V.push([tige, M(x, h / 2, z, 0, 0, 0, 0.013, h, 0.013), 0x4c9e45]);
      V.push([coeur, M(x, h + 0.025 * s, z, 0, 0, 0, 0.047 * s, 0.04 * s, 0.047 * s), function (px, py) { return mel(0xf0ad2e, 0xfff3a6, (py - h) / (0.05 * s)); }]);
      for (var k = 0; k < np; k++) {
        var a = k / np * PI * 2 + n * 0.7, r = 0.08 * s;
        P.push([petale, M(x + Math.cos(a) * r, h + 0.025 * s, z + Math.sin(a) * r, 0, -a, 0.42, 0.086 * s, 0.03, 0.052 * s), (function (x, z, s) {
          return function (px, py, pz) { var d = Math.sqrt((px - x) * (px - x) + (pz - z) * (pz - z)); return mel(0xa6a6a6, 0xffffff, (d - 0.02) / (0.1 * s)); };
        })(x, z, s)]);
      }
    });
    for (var k = 0; k < (RICHE ? 5 : 3); k++) {
      var b = k * 1.31 + 0.5, r = 0.3 + 0.06 * (k & 1);
      V.push([feuille, M(Math.cos(b) * r, 0.03, Math.sin(b) * r, 0, -b, 0.3, 0.13, 0.035, 0.065), k & 1 ? 0x58b548 : 0x3f9a3a]);
    }
    return { petales: A.fusion(P), verts: A.fusion(V) };
  };

  // --- Ce qui occupe des cases ----------------------------------------------------------------------------
  var teinteRoche = function (x, y, z, nx, ny) {
    var gris = mel(0x7b858f, 0xbac2c9, y / 0.5 + (A.bruit(x * 6, z * 6) - 0.5) * 0.5);
    return ny > 0.55 ? mel(gris, 0x86b25e, (ny - 0.55) / 0.45 * 0.85) : gris;
  };
  function caillou(g) { return bosses(new T3.IcosahedronGeometry(1, 1), 0.26, 1.3, g); }
  D.rocher = function () {
    return une('rocher', function () { return A.fusion([
      [caillou(3), M(0, 0.22, 0, 0.3, 0.5, 0, 0.43, 0.33, 0.39), teinteRoche],
      [caillou(11), M(0.3, 0.12, 0.25, 0, 1.3, 0.2, 0.21, 0.17, 0.2), teinteRoche],
      [caillou(19), M(-0.31, 0.1, -0.2, 0.4, 2.5, 0, 0.16, 0.13, 0.17), teinteRoche],
      [RONDE, M(-0.28, 0.07, 0.3, 0, 0, 0.4, 0.1, 0.03, 0.05), 0x58b548], [RONDE, M(-0.2, 0.08, 0.34, 0, 1, 0.5, 0.1, 0.03, 0.05), 0x3f9a3a],
    ]); });
  };
  function teinteFeuilles(sombre, clair, y0, y1) {
    return function (x, y, z, nx, ny) { return mel(sombre, clair, (y - y0) / (y1 - y0) * 0.65 + ny * 0.3 + (A.bruit(x * 7 + 1, z * 7 + y * 5) - 0.5) * 0.3); };
  }
  var teinteTronc = function (x, y) { return mel(0x6b4426, 0x9a6a3c, y / 0.8 + (A.bruit(x * 30, y * 12) - 0.5) * 0.4); };
  // Haie taillée : un bloc de buis aux coins ronds, plus clair en haut, piqué de petites fleurs blanches.
  D.haie = function () {
    var h = 0.6, cotes = RICHE ? 4 : 2, g = arrondir(sansFond(new T3.BoxGeometry(1, h, 1, cotes, 3, cotes)), 0.5, 0.35, function (haut, m, x, z, y) {
      var etage = Math.round((y + h / 2) / (h / 3));        // 0 : le pied ; 3 : le dessus, un peu bombé
      return etage >= 3 ? h * (0.86 + 0.14 * (1 - m * m)) : etage * h * 0.29;
    });
    var L = [[g, null, function (x, y, z, nx, ny) { return mel(0x1d5f33, 0x3f9a4c, y / h * 0.75 + ny * 0.2 + (A.bruit(x * 9, z * 9 + y * 7) - 0.5) * 0.35); }]];
    [[0.2, 0.3], [-0.28, -0.1], [0.05, -0.33], [-0.1, 0.2], [0.34, -0.2]].forEach(function (q) { L.push([DEMI, M(q[0], h * 0.97, q[1], 0, 0, 0, 0.05, 0.04, 0.05), 0xffffff]); });
    return A.fusion(L);
  };
  // Pommier : tronc, deux branches, quatre masses de feuilles, des pommes.
  function arbre(nom, sombre, clair, fruits, leger) {
    return une(nom, function () {
      var tf = teinteFeuilles(sombre, clair, 0.65, 1.75), L = [
        [new T3.CylinderGeometry(0.07, 0.13, 0.8, 7), M(0, 0.4, 0), teinteTronc],
        [CYL6, M(0.13, 0.72, 0.03, 0, 0, -0.9, 0.035, 0.3, 0.035), teinteTronc], [CYL6, M(-0.12, 0.7, -0.03, 0, 0, 0.9, 0.035, 0.28, 0.035), teinteTronc],
        [feuillage(3, leger), M(0, 1.12, 0, 0, 0.3, 0, 0.52, 0.44, 0.5), tf], [feuillage(9, leger), M(0.3, 0.98, 0.14, 0, 1.2, 0, 0.36, 0.32, 0.36), tf],
        [feuillage(15, leger), M(-0.3, 1.0, -0.1, 0, 2.2, 0, 0.38, 0.33, 0.36), tf], [feuillage(21, leger), M(0.03, 1.45, -0.04, 0, 0.8, 0, 0.36, 0.3, 0.35), tf],
      ];
      if (fruits) for (var k = 0; k < (leger ? 6 : 8); k++) {
        var a = k * 0.83 + 0.4, haut = k % 3 === 2, rr = haut ? 0.3 : 0.5;
        L.push([RICHE && !leger ? RONDE : ICO, M(Math.cos(a) * rr, haut ? 1.62 : 1.02 + (k % 3) * 0.2, Math.sin(a) * rr, 0, 0, 0, leger ? 0.066 : 0.058), fruits]);
      }
      return A.fusion(L);
    });
  }
  D.pommier = function () { return arbre('pommier', 0x2c8440, 0x86d65c, 0xe23b34); };
  // Nénuphar : une feuille ronde entaillée et une fleur blanche.
  D.nenuphar = function () {
    var f = new T3.CircleGeometry(0.17, 10, 0.35, PI * 2 - 0.7); f.rotateX(-PI / 2);
    var L = [[f, M(0, 0.004, 0), 0x4fb04a], [new T3.CircleGeometry(0.1, 8, 2, PI * 2 - 0.7).rotateX(-PI / 2), M(0.22, 0.004, 0.14), 0x62c058]];
    for (var k = 0; k < 6; k++) { var a = k / 6 * PI * 2; L.push([RONDE, M(Math.cos(a) * 0.04, 0.03, Math.sin(a) * 0.04, 0, -a, 0.6, 0.05, 0.012, 0.028), 0xffffff]); }
    L.push([RONDE, M(0, 0.035, 0, 0, 0, 0, 0.022, 0.018, 0.022), 0xffd34a]);
    return A.fusion(L);
  };
  // Berge : quelques galets le long d'un bord de mare (bord +z de la case).
  D.berge = function () {
    var L = [], tons = [0xcfc7b6, 0xb9b3a6, 0xded7c8, 0xa9a49a];
    for (var k = 0; k < 5; k++) {
      var h = hash(k * 7 + 3), x = -0.4 + k * 0.2 + (h - 0.5) * 0.06;
      L.push([RONDE, M(x, 0.075, 0.5 + (hash(k + 9) - 0.5) * 0.05, 0, h * 3, 0, 0.1 + h * 0.035, 0.05 + h * 0.02, 0.075), tons[k % 4]]);
    }
    L.push([RONDE, M(0.33, 0.12, 0.53, 0, 0, 0.5, 0.09, 0.022, 0.04), 0x58b548], [RONDE, M(0.27, 0.13, 0.55, 0, 1, -0.6, 0.09, 0.022, 0.04), 0x3f9a3a]);
    return A.fusion(L);
  };
  // Kiosque : deux marches, huit colonnes, une rambarde (ouverte devant), un toit de tuiles à huit pans.
  D.kiosque = function () {
    var blanc = function (x, y) { return mel(0xe6dfcf, 0xfffdf6, y / 1.3); }, L = [
      [new T3.CylinderGeometry(1.06, 1.1, 0.1, 8), M(0, 0.05, 0, 0, PI / 8, 0), 0xd8cfbb], [new T3.CylinderGeometry(0.97, 1.0, 0.1, 8), M(0, 0.15, 0, 0, PI / 8, 0), 0xdcbb8a],
    ];
    for (var c = 0; c < 8; c++) {
      var b = (c + 0.5) / 8 * PI * 2, x = Math.cos(b) * 0.9, z = Math.sin(b) * 0.9, b2 = (c + 1.5) / 8 * PI * 2;
      L.push([CYL6, M(x, 0.75, z, 0, 0, 0, 0.05, 1.1, 0.05), blanc], [BOITE, M(x, 0.24, z, 0, -b, 0, 0.14, 0.08, 0.14), blanc], [BOITE, M(x, 1.28, z, 0, -b, 0, 0.14, 0.06, 0.14), blanc]);
      if (c === 1) continue;                       // l'entrée, côté caméra
      var mx = (x + Math.cos(b2) * 0.9) / 2, mz = (z + Math.sin(b2) * 0.9) / 2, am = Math.atan2(Math.sin(b2) * 0.9 - z, Math.cos(b2) * 0.9 - x);
      L.push([BOITE, M(mx, 0.58, mz, 0, -am, 0, 0.68, 0.045, 0.045), blanc], [BOITE, M(mx, 0.34, mz, 0, -am, 0, 0.68, 0.035, 0.035), blanc]);
      L.push([BOITE, M(mx, 0.45, mz, 0, -am, 0, 0.03, 0.24, 0.03), blanc]);
    }
    var toit = new T3.ConeGeometry(1.36, 0.82, 8, 3).toNonIndexed(); toit.computeVertexNormals();
    L.push([toit, M(0, 1.72, 0, 0, PI / 8, 0), function (x, y) { var rang = Math.floor((y - 1.3) / 0.137); return mel(rang % 2 ? 0xc9694b : 0xb85a3f, 0xe08a66, (y - 1.3) / 0.9 * 0.5); }]);
    for (var k = 0; k < 16; k++) { var a = k / 16 * PI * 2; L.push([RONDE, M(Math.cos(a) * 1.3, 1.31, Math.sin(a) * 1.3, 0, 0, 0, 0.065), 0xfff6df]); }
    L.push([RONDE, M(0, 2.17, 0, 0, 0, 0, 0.09), 0xffd45a], [CYL6, M(0, 2.4, 0, 0, 0, 0, 0.015, 0.4, 0.015), 0x8a6a4a], [new T3.ConeGeometry(0.11, 0.24, 3), M(0.11, 2.5, 0, 0, 0, -PI / 2, 1, 1, 0.12), 0xfff6df]);
    return A.fusion(L);
  };

  // --- Palissade --------------------------------------------------------------------------------------------
  D.cloture = function (W) {
    var m = W / 2 + 0.3, L = [], n = Math.round(2 * m * (RICHE ? 2.5 : 2) / 5) * 5;
    var blanc = function (x, y) { return mel(0xe6dfcf, 0xffffff, y / 0.4); };
    for (var s = 0; s < 4; s++) {
      var ry = s < 2 ? 0 : PI / 2, fixe = s === 0 || s === 2 ? -m : m;
      for (var i = 0; i <= n; i++) {
        var a = -m + 2 * m * i / n, x = s < 2 ? a : fixe, z = s < 2 ? fixe : a, poteau = i % 5 === 0;
        if (poteau) { L.push([BOITE, M(x, 0.29, z, 0, 0, 0, 0.17, 0.58, 0.17), blanc], [BOITE, M(x, 0.6, z, 0, 0, 0, 0.23, 0.05, 0.23), 0xffffff], [RONDE, M(x, 0.67, z, 0, 0, 0, 0.085), 0xffffff]); continue; }
        L.push([BOITE, M(x, 0.23, z, 0, ry, 0, 0.19, 0.4, 0.075), blanc], [PIC, M(x, 0.48, z, 0, ry, 0, 0.134, 0.1, 0.053), 0xffffff]);
      }
      [0.14, 0.33].forEach(function (y) { L.push([BOITE, M(s < 2 ? 0 : fixe, y, s < 2 ? fixe : 0, 0, ry, 0, 2 * m, 0.06, 0.1), 0xf1ebdd]); });
    }
    return A.fusion(L);
  };
  // Moulinet de jardin : un bâton et quatre ailes de couleur, qui tournent au vent.
  D.moulinet = function () {
    var g = new T3.Group(), mat = une('matFixe', function () { return A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }); });
    g.add(maille(une('batonMoulin', function () { return A.fusion([[CYL6, M(0, 0.5, 0, 0, 0, 0, 0.018, 1.0, 0.018), 0xf3ead6]]); }), mat));
    var roue = maille(une('roueMoulin', function () {
      var L = [[RONDE, M(0, 0, 0.03, 0, 0, 0, 0.04), 0xffd45a]], tons = [0xfff6df, 0xffc94d, 0xfff6df, 0x7fd0ff];
      for (var k = 0; k < 4; k++) L.push([new T3.ConeGeometry(0.1, 0.24, 3), M(Math.cos(k * PI / 2) * 0.11, Math.sin(k * PI / 2) * 0.11, 0, 0.5, 0, k * PI / 2 - PI / 2 + 0.5, 1, 1, 0.25), tons[k]]);
      return A.fusion(L);
    }), mat, 0, 1.0, 0.04);
    g.add(roue);
    return { g: g, roue: roue };
  };

  // --- Pelouse ----------------------------------------------------------------------------------------------
  D.pelouse = function () {
    var geo = new T3.PlaneGeometry(130, 130, 44, 44);
    geo.rotateX(-PI / 2);
    var p = geo.attributes.position, col = [], c = new T3.Color();
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), z = p.getZ(i);
      c.setHex(mel(mel(0x74c24c, 0x92d662, A.relief(x * 0.13 + 4, z * 0.13, 3)), 0x5fae46, A.bruit(x * 0.05 + 9, z * 0.05) * 0.6));
      col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    // Bandes de tonte et brins d'herbe (l'image se répète).
    var tex = A.toile(256, function (ctx, n) {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, n, n);
      ctx.fillStyle = 'rgba(222,240,212,1)'; ctx.fillRect(0, 0, n / 2, n);
      for (var k = 0; k < 420; k++) {
        var x = hash(k * 3 + 1) * n, y = hash(k * 3 + 2) * n, l = 3 + hash(k * 3 + 3) * 5;
        ctx.strokeStyle = k % 3 ? 'rgba(150,200,130,0.55)' : 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (hash(k + 5) - 0.5) * 3, y - l); ctx.stroke();
      }
    }, { repete: [26, 26] });
    var g = new T3.Group();
    var pres = maille(geo, A.matiere(0xffffff, { vertexColors: true, map: tex, bord: 0 }), 0, 0, 0); pres.receiveShadow = true; g.add(pres);
    var loin = maille(new T3.PlaneGeometry(900, 900), A.matiere(0x74c24c, { bord: 0 }), 0, -0.03, 0); loin.rotation.x = -PI / 2; g.add(loin);
    // Dessinée après tout le reste : là où la pelouse de près, le jardin ou un arbre la couvrent, la carte
    // graphique ne calcule rien (en 1920 × 1080 sur une carte intégrée, c'est ce qui tient les 60 images).
    loin.renderOrder = 1;
    return g;
  };

  // --- Objets des alentours (chacun dans son repère : devant = +z, posé sur y = 0) --------------------------
  // Planches debout, côte à côte, de x0 à x1 (face tournée vers z) ou de z0 à z1 (face tournée vers x).
  function planches(L, a0, a1, y0, y1, fixe, ep, tA, tB, surZ) {
    var n = Math.max(2, Math.round((a1 - a0) / 0.21)), w = (a1 - a0) / n;
    for (var i = 0; i < n; i++) {
      var a = a0 + w * (i + 0.5), t = i % 2 ? tA : tB;
      L.push(surZ ? [BOITE, M(fixe, (y0 + y1) / 2, a, 0, 0, 0, ep, y1 - y0, w * 0.93), t] : [BOITE, M(a, (y0 + y1) / 2, fixe, 0, 0, 0, w * 0.93, y1 - y0, ep), t]);
    }
  }
  // Deux pans de toit (boîtes inclinées) au-dessus d'un mur de largeur « larg » (z), avec débord.
  function pans(L, lon, larg, y, haut, teinte, rangs) {
    var pente = Math.atan2(haut, larg / 2), lp = Math.sqrt(haut * haut + larg * larg / 4) + 0.24;
    [1, -1].forEach(function (k) {
      var cz = k * (larg / 4 + 0.07), cy = y + haut / 2 - 0.02;
      L.push([BOITE, M(0, cy, cz, k * pente, 0, 0, lon, 0.07, lp), teinte]);
      for (var r = 0; r < (rangs || 0); r++) {
        var f = (r + 0.6) / rangs - 0.5;
        L.push([BOITE, M(0, cy + 0.02 - f * lp * Math.sin(pente), cz + k * f * lp * Math.cos(pente), k * pente, 0, 0, lon + 0.02, 0.075, 0.045), mel(teinte, 0x000000, 0.22)]);
      }
    });
    L.push([BOITE, M(0, y + haut + 0.03, 0, 0, 0, 0, lon + 0.04, 0.07, 0.13), mel(teinte, 0x000000, 0.3)]);
  }
  function pot(L, x, z, s, fleur) {
    L.push([new T3.CylinderGeometry(0.13, 0.09, 0.17, 8), M(x, 0.085 * s, z, 0, 0, 0, s), 0xc8744a], [new T3.CylinderGeometry(0.145, 0.145, 0.035, 8), M(x, 0.17 * s, z, 0, 0, 0, s), 0xd98558]);
    L.push([BOULE, M(x, 0.26 * s, z, 0, 0, 0, 0.14 * s, 0.12 * s, 0.14 * s), 0x4fae4a]);
    if (fleur) for (var k = 0; k < 4; k++) L.push([RONDE, M(x + Math.cos(k * 1.7) * 0.08 * s, 0.35 * s, z + Math.sin(k * 1.7) * 0.08 * s, 0, 0, 0, 0.04 * s), fleur]);
  }
  D.cabane = function () {
    return une('cabane', function () {
      var L = [], b1 = 0xc99560, b2 = 0xb98249, sombre = 0x7d5230, creme = 0xfff6e0;
      planches(L, -1.1, 1.1, 0, 1.45, 0.85, 0.07, b1, b2); planches(L, -1.1, 1.1, 0, 1.45, -0.85, 0.07, b1, b2);
      planches(L, -0.85, 0.85, 0, 1.45, -1.1, 0.07, b2, b1, true); planches(L, -0.85, 0.85, 0, 1.45, 1.1, 0.07, b2, b1, true);
      L.push([prisme(2.18, 1.72, 0.74), M(0, 1.45, 0), b2]);
      pans(L, 2.6, 1.72, 1.45, 0.78, 0xb8553d, 3);
      [[-1.1, 0.85], [1.1, 0.85], [-1.1, -0.85], [1.1, -0.85]].forEach(function (q) { L.push([BOITE, M(q[0], 0.73, q[1], 0, 0, 0, 0.1, 1.46, 0.1), sombre]); });
      // Porte, poignée, fenêtre à croisillons, jardinière.
      L.push([BOITE, M(-0.4, 0.58, 0.9, 0, 0, 0, 0.62, 1.16, 0.05), creme], [BOITE, M(-0.4, 0.56, 0.92, 0, 0, 0, 0.5, 1.06, 0.05), 0x5f9a7a], [RONDE, M(-0.22, 0.56, 0.96, 0, 0, 0, 0.035), 0xffd45a]);
      L.push([BOITE, M(0.52, 0.92, 0.9, 0, 0, 0, 0.6, 0.52, 0.05), creme], [BOITE, M(0.52, 0.92, 0.915, 0, 0, 0, 0.48, 0.4, 0.05), 0xbfe6f7]);
      L.push([BOITE, M(0.52, 0.92, 0.93, 0, 0, 0, 0.04, 0.4, 0.04), creme], [BOITE, M(0.52, 0.92, 0.93, 0, 0, 0, 0.48, 0.04, 0.04), creme]);
      L.push([BOITE, M(0.52, 0.6, 0.98, 0, 0, 0, 0.62, 0.12, 0.15), sombre]);
      for (var k = 0; k < 5; k++) L.push([RONDE, M(0.28 + k * 0.12, 0.7, 0.99, 0, 0, 0, 0.055), k % 2 ? 0xffffff : 0x4fae4a]);
      // Outils posés contre le mur, tonneau d'eau de pluie, pots.
      L.push([CYL6, M(0.98, 0.62, 0.98, -0.16, 0, 0.08, 0.018, 1.25, 0.018), 0xb07a44], [BOITE, M(0.93, 0.07, 1.08, 0, 0, 0, 0.26, 0.04, 0.05), 0x8f99a3]);
      for (k = 0; k < 5; k++) L.push([BOITE, M(0.83 + k * 0.05, 0.025, 1.09, 0, 0, 0, 0.014, 0.07, 0.014), 0x8f99a3]);
      L.push([CYL, M(-1.5, 0.36, 0.55, 0, 0, 0, 0.29, 0.72, 0.29), 0xa66f3d], [CYL, M(-1.5, 0.2, 0.55, 0, 0, 0, 0.3, 0.05, 0.3), 0x5d6770], [CYL, M(-1.5, 0.55, 0.55, 0, 0, 0, 0.3, 0.05, 0.3), 0x5d6770], [CYL, M(-1.5, 0.725, 0.55, 0, 0, 0, 0.25, 0.01, 0.25), 0x6cc4ee]);
      pot(L, 1.45, 0.75, 1.1, 0xffffff); pot(L, 1.72, 0.45, 0.85); pot(L, 1.4, 0.3, 0.7, 0xfff0a0);
      return A.fusion(L);
    });
  };
  // Serre : muret, montants blancs, plantes à l'intérieur ; les vitres sont une forme à part (transparente).
  D.serre = function () {
    return une('serre', function () {
      var L = [], V = [], blanc = 0xfffdf6, lx = 2.5, lz = 2.0, hm = 1.25, ht = 0.7;
      L.push([BOITE, M(0, 0.14, 0, 0, 0, 0, lx + 0.1, 0.28, lz + 0.1), function (x, y, z) { return mel(0xd9cfb8, 0xefe7d3, A.bruit(x * 4, z * 4 + y * 9)); }]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { L.push([BOITE, M(q[0] * lx / 2, 0.28 + hm / 2 - 0.14, q[1] * lz / 2, 0, 0, 0, 0.07, hm - 0.28, 0.07), blanc]); });
      [-0.42, 0.42].forEach(function (x) { [1, -1].forEach(function (k) { L.push([BOITE, M(x, 0.76, k * lz / 2, 0, 0, 0, 0.05, hm - 0.28, 0.05), blanc]); }); });
      [1, -1].forEach(function (k) {
        L.push([BOITE, M(0, hm, k * lz / 2, 0, 0, 0, lx + 0.07, 0.06, 0.07), blanc], [BOITE, M(k * lx / 2, hm, 0, 0, 0, 0, 0.07, 0.06, lz), blanc]);
        L.push([BOITE, M(0, 0.76, k * lz / 2, 0, 0, 0, lx, 0.04, 0.04), blanc], [BOITE, M(k * lx / 2, 0.76, 0, 0, 0, 0, 0.04, 0.04, lz), blanc]);
      });
      var pente = Math.atan2(ht, lz / 2), lp = Math.sqrt(ht * ht + lz * lz / 4);
      [-lx / 2, -0.42, 0.42, lx / 2].forEach(function (x) { [1, -1].forEach(function (k) { L.push([BOITE, M(x, hm + ht / 2, k * lz / 4, k * pente, 0, 0, 0.055, 0.055, lp), blanc]); }); });
      L.push([BOITE, M(0, hm + ht, 0, 0, 0, 0, lx + 0.1, 0.07, 0.09), blanc]);
      // Dedans : une table, des plants de tomates, des pots.
      L.push([BOITE, M(-0.75, 0.55, 0, 0, 0, 0, 0.7, 0.05, 1.5), 0xb98249], [BOITE, M(0.75, 0.55, 0, 0, 0, 0, 0.7, 0.05, 1.5), 0xb98249]);
      for (var k = 0; k < 6; k++) {
        var x = k < 3 ? -0.75 : 0.75, z = -0.55 + (k % 3) * 0.55;
        L.push([BOULE, M(x, 0.86, z, 0, k, 0, 0.24, 0.3, 0.22), k % 2 ? 0x4fae4a : 0x3f9a43], [RONDE, M(x + 0.13, 0.9, z + 0.14, 0, 0, 0, 0.05), 0xe23b34], [RONDE, M(x - 0.1, 0.78, z + 0.17, 0, 0, 0, 0.045), 0xf0692e]);
      }
      // Vitres : murs et toit.
      var verre = function (x, y) { return mel(0xa9dcf2, 0xe6f8ff, (y - 0.28) / 1.6); };
      V.push([BOITE, M(0, (hm + 0.28) / 2, 0, 0, 0, 0, lx - 0.02, hm - 0.28, lz - 0.02), verre], [prisme(lx - 0.02, lz - 0.02, ht), M(0, hm, 0), verre]);
      pot(L, -1.0, 1.3, 1, 0xffffff); pot(L, 1.05, 1.25, 0.85, 0xfff0a0);
      return { dur: A.fusion(L), verre: A.fusion(V) };
    });
  };
  // Potager : un carré de terre bordé de planches, choux, carottes, citrouilles, tomates, et l'épouvantail.
  D.potager = function () {
    return une('potager', function () {
      var L = [], lx = 3.2, lz = 2.3, k;
      L.push([BOITE, M(0, 0.06, 0, 0, 0, 0, lx, 0.12, lz), function (x, y, z) { return mel(0x6b452b, 0x8a5c38, A.bruit(x * 5, z * 5)); }]);
      [1, -1].forEach(function (s) { L.push([BOITE, M(0, 0.09, s * lz / 2, 0, 0, 0, lx + 0.1, 0.18, 0.07), 0xc99560], [BOITE, M(s * lx / 2, 0.09, 0, 0, 0, 0, 0.07, 0.18, lz + 0.1), 0xb98249]); });
      for (k = 0; k < 5; k++) {                      // choux
        var x = -1.25 + k * 0.62;
        L.push([bosses(new T3.SphereGeometry(1, 8, 5), 0.12, 2.5, k), M(x, 0.24, -0.75, 0, k, 0, 0.2, 0.17, 0.2), function (px, py) { return mel(0x4f9d4a, 0xa8e07c, (py - 0.1) / 0.3); }]);
        for (var q = 0; q < 4; q++) L.push([RONDE, M(x + Math.cos(q * 1.57 + k) * 0.19, 0.16, -0.75 + Math.sin(q * 1.57 + k) * 0.19, 0, -q * 1.57 - k, 0.5, 0.13, 0.025, 0.09), 0x3f8f43]);
      }
      for (k = 0; k < 8; k++) {                      // carottes : fanes vertes et collet orange
        x = -1.35 + k * 0.38;
        L.push([CONE, M(x, 0.24, -0.15, 0, k, 0.2, 0.06, 0.26, 0.06), 0x4fae4a], [CONE, M(x + 0.04, 0.22, -0.13, 0.3, k, -0.3, 0.05, 0.22, 0.05), 0x66c256], [RONDE, M(x, 0.13, -0.15, 0, 0, 0, 0.045, 0.03, 0.045), 0xf08a24]);
      }
      [[-1.0, 0.6, 0.3], [-0.35, 0.72, 0.22], [0.2, 0.55, 0.26]].forEach(function (c, n) {   // citrouilles
        L.push([bosses(new T3.SphereGeometry(1, 10, 6), 0.06, 3, n + 4), M(c[0], 0.12 + c[2] * 0.72, c[1], 0, n, 0, c[2], c[2] * 0.76, c[2]), function (px, py, pz) {
          var a = Math.atan2(pz - c[1], px - c[0]); return mel(0xf08a24, 0xd46f17, (Math.cos(a * 8) + 1) / 2 * 0.6);
        }]);
        L.push([CYL6, M(c[0], 0.12 + c[2] * 1.5, c[1], 0.2, 0, 0.2, 0.025, 0.1, 0.025), 0x4f8f3a], [RONDE, M(c[0] + 0.2, 0.15, c[1] + 0.12, 0, n, 0.3, 0.16, 0.02, 0.1), 0x3f9a43]);
      });
      [0.85, 1.3].forEach(function (x, n) {          // tomates sur leur tuteur
        L.push([CYL6, M(x, 0.5, 0.6, 0, 0, 0, 0.015, 0.9, 0.015), 0xb07a44], [BOULE, M(x, 0.5, 0.6, 0, n, 0, 0.17, 0.3, 0.17), 0x3f9a43]);
        for (var q = 0; q < 4; q++) L.push([RONDE, M(x + Math.cos(q * 1.7 + n) * 0.15, 0.36 + q * 0.11, 0.6 + Math.sin(q * 1.7 + n) * 0.15, 0, 0, 0, 0.05), 0xe23b34]);
      });
      // Épouvantail : croix de bois, chemise à carreaux, tête de toile, chapeau de paille.
      var ex = 1.1, ez = -0.2;
      L.push([CYL6, M(ex, 0.75, ez, 0, 0, 0, 0.03, 1.5, 0.03), 0x8a5a33], [CYL6, M(ex, 1.05, ez, 0, 0, PI / 2, 0.025, 1.1, 0.025), 0x8a5a33]);
      L.push([BOITE, M(ex, 0.95, ez, 0, 0, 0, 0.42, 0.5, 0.16), function (px, py) { return Math.floor(py * 12) % 2 ? 0x5a86c8 : 0x7fa6de; }], [BOITE, M(ex, 1.05, ez, 0, 0, 0, 0.95, 0.15, 0.13), 0x6c95d2]);
      L.push([BOULE, M(ex, 1.4, ez, 0, 0, 0, 0.17), 0xe9d3a4], [RONDE, M(ex - 0.06, 1.43, ez + 0.15, 0, 0, 0, 0.025), 0x2a2230], [RONDE, M(ex + 0.06, 1.43, ez + 0.15, 0, 0, 0, 0.025), 0x2a2230], [CONE, M(ex, 1.38, ez + 0.18, PI / 2, 0, 0, 0.03, 0.09, 0.03), 0xf08a24]);
      L.push([CYL, M(ex, 1.53, ez, 0, 0, 0.08, 0.32, 0.03, 0.32), 0xf0cf72], [new T3.CylinderGeometry(0.13, 0.17, 0.17, 9), M(ex, 1.62, ez, 0, 0, 0.08), 0xe9c35f]);
      [-1, 1].forEach(function (s) { for (var q = 0; q < 3; q++) L.push([CONE, M(ex + s * (0.53 + q * 0.012), 1.05 + (q - 1) * 0.04, ez, 0, 0, -s * PI / 2, 0.02, 0.14, 0.02), 0xf0cf72]); });
      return A.fusion(L);
    });
  };
  D.banc = function () {
    return une('banc', function () {
      var L = [], bois = 0xc99560, fonte = 0x4a5560;
      for (var k = 0; k < 3; k++) L.push([BOITE, M(0, 0.42, -0.12 + k * 0.13, 0, 0, 0, 1.4, 0.04, 0.11), k % 2 ? 0xb98249 : bois]);
      for (k = 0; k < 2; k++) L.push([BOITE, M(0, 0.62 + k * 0.16, -0.24, 0.15, 0, 0, 1.4, 0.12, 0.04), k % 2 ? 0xb98249 : bois]);
      [-0.62, 0.62].forEach(function (x) { L.push([BOITE, M(x, 0.21, 0.1, 0, 0, 0, 0.06, 0.42, 0.06), fonte], [BOITE, M(x, 0.42, -0.24, 0.15, 0, 0, 0.06, 0.84, 0.06), fonte], [BOITE, M(x, 0.56, -0.05, 0, 0, 0, 0.06, 0.05, 0.42), fonte]); });
      return A.fusion(L);
    });
  };
  D.brouette = function () {
    return une('brouette', function () {
      var bac = new T3.CylinderGeometry(0.52, 0.34, 0.3, 4, 1); bac.rotateY(PI / 4);
      var L = [[bac, M(0, 0.42, 0, 0, 0, 0, 1, 1, 0.72), function (x, y) { return mel(0x5f7f95, 0x9ab6c8, (y - 0.27) / 0.3); }]];
      L.push([CYL, M(0, 0.17, 0.52, 0, 0, PI / 2, 0.17, 0.07, 0.17), 0x353b45], [CYL, M(0, 0.17, 0.52, 0, 0, PI / 2, 0.07, 0.09, 0.07), 0xd9dee4]);
      [-0.24, 0.24].forEach(function (x) { L.push([BOITE, M(x, 0.36, -0.5, 0.18, 0, 0, 0.04, 0.04, 0.75), 0xb07a44], [BOITE, M(x, 0.14, -0.3, 0, 0, 0, 0.04, 0.28, 0.04), 0x4a5560]); });
      L.push([BOULE, M(0, 0.55, 0, 0, 0, 0, 0.34, 0.13, 0.24), 0x7a4d2c]);
      for (var k = 0; k < 5; k++) L.push([CYL6, M(-0.2 + k * 0.1, 0.68, (k % 2) * 0.1 - 0.05, 0, 0, 0, 0.01, 0.16, 0.01), 0x4fae4a], [RONDE, M(-0.2 + k * 0.1, 0.77, (k % 2) * 0.1 - 0.05, 0, 0, 0, 0.05, 0.03, 0.05), 0xffffff]);
      return A.fusion(L);
    });
  };
  D.ruche = function () {
    return une('ruche', function () {
      var L = [], tons = [0xfff1b8, 0xfffdf6, 0xf6dc8a];
      [-0.17, 0.17].forEach(function (x) { L.push([BOITE, M(x, 0.1, 0, 0, 0, 0, 0.06, 0.2, 0.4), 0x8a5a33]); });
      for (var k = 0; k < 3; k++) L.push([BOITE, M(0, 0.32 + k * 0.23, 0, 0, 0, 0, 0.5, 0.21, 0.5), tons[k]]);
      L.push([BOITE, M(0, 0.26, 0.26, 0, 0, 0, 0.2, 0.035, 0.03), 0x3b2a1c], [BOITE, M(0, 0.21, 0.3, 0, 0, 0, 0.36, 0.025, 0.14), 0xc99560]);
      pans(L, 0.66, 0.6, 0.89, 0.16, 0x7d94a6, 0);
      return A.fusion(L);
    });
  };
  D.puits = function () {
    return une('puits', function () {
      var mur = new T3.CylinderGeometry(0.56, 0.6, 0.6, 12, 3).toNonIndexed(); mur.computeVertexNormals();
      var L = [[mur, M(0, 0.3, 0), function (x, y, z) { return mel(0xa9a39a, 0xddd6c8, hash(Math.round(Math.atan2(z, x) * 6) * 13 + Math.round(y * 5) * 7)); }]];
      L.push([new T3.TorusGeometry(0.56, 0.07, 6, 14), M(0, 0.6, 0, PI / 2, 0, 0), 0xcfc7b6], [CYL, M(0, 0.56, 0, 0, 0, 0, 0.5, 0.02, 0.5), 0x3f8fc4]);
      [-0.52, 0.52].forEach(function (x) { L.push([BOITE, M(x, 1.0, 0, 0, 0, 0, 0.08, 1.0, 0.08), 0x8a5a33]); });
      L.push([CYL6, M(0, 1.3, 0, 0, 0, PI / 2, 0.04, 1.1, 0.04), 0xb07a44], [CYL6, M(0, 1.05, 0, 0, 0, 0, 0.008, 0.5, 0.008), 0xe9d3a4], [new T3.CylinderGeometry(0.11, 0.08, 0.16, 8), M(0, 0.76, 0), 0x9a6a3c]);
      pans(L, 1.5, 1.0, 1.5, 0.4, 0xb8553d, 2);
      return A.fusion(L);
    });
  };
  D.nain = function () {
    return une('nain', function () {
      return A.fusion([
        [BOULE, M(0, 0.17, 0, 0, 0, 0, 0.14, 0.17, 0.12), 0x4b7bd0], [BOULE, M(0, 0.38, 0, 0, 0, 0, 0.11), 0xffd8b8],
        [BOULE, M(0, 0.3, 0.07, 0, 0, 0, 0.1, 0.12, 0.06), 0xffffff], [CONE, M(0, 0.6, 0, 0, 0, 0.12, 0.12, 0.3, 0.12), 0xd9453c],
        [RONDE, M(0, 0.39, 0.11, 0, 0, 0, 0.03), 0xffb8a8], [RONDE, M(-0.04, 0.42, 0.1, 0, 0, 0, 0.016), 0x2a2230], [RONDE, M(0.04, 0.42, 0.1, 0, 0, 0, 0.016), 0x2a2230],
        [RONDE, M(-0.07, 0.03, 0.05, 0, 0, 0, 0.06, 0.035, 0.08), 0x5a3a22], [RONDE, M(0.07, 0.03, 0.05, 0, 0, 0, 0.06, 0.035, 0.08), 0x5a3a22],
      ]);
    });
  };
  D.champignons = function () {
    return une('champignons', function () {
      var L = [];
      [[0, 0, 1], [0.2, 0.1, 0.7], [-0.14, 0.16, 0.55]].forEach(function (c) {
        L.push([CYL6, M(c[0], 0.08 * c[2], c[1], 0, 0, 0, 0.04 * c[2], 0.16 * c[2], 0.04 * c[2]), 0xfff6e0]);
        L.push([new T3.SphereGeometry(1, 9, 4, 0, PI * 2, 0, PI / 2), M(c[0], 0.15 * c[2], c[1], 0, 0, 0, 0.13 * c[2], 0.1 * c[2], 0.13 * c[2]), 0xd9453c]);
        for (var k = 0; k < 4; k++) L.push([RONDE, M(c[0] + Math.cos(k * 1.6) * 0.07 * c[2], 0.225 * c[2], c[1] + Math.sin(k * 1.6) * 0.07 * c[2], 0, 0, 0, 0.022 * c[2], 0.012 * c[2], 0.022 * c[2]), 0xffffff]);
      });
      return A.fusion(L);
    });
  };
  // Pique-nique : nappe à carreaux, panier, pommes, gourde.
  D.piquenique = function () {
    return une('piquenique', function () {
      var L = [];
      for (var i = 0; i < 5; i++) for (var j = 0; j < 4; j++) L.push([BOITE, M(-0.8 + i * 0.4, 0.015, -0.6 + j * 0.4, 0, 0, 0, 0.4, 0.03, 0.4), (i + j) % 2 ? 0xfffdf6 : 0xe2665c]);
      L.push([new T3.CylinderGeometry(0.27, 0.22, 0.26, 10), M(0.45, 0.16, -0.2), function (x, y) { return Math.floor(y * 28) % 2 ? 0xc99560 : 0xb07a44; }]);
      L.push([new T3.TorusGeometry(0.24, 0.025, 6, 12, PI), M(0.45, 0.28, -0.2), 0xb07a44], [BOITE, M(0.45, 0.3, -0.2, 0, 0.3, 0, 0.4, 0.03, 0.34), 0xfffdf6]);
      [[-0.3, 0.2, 0xe23b34], [-0.12, 0.34, 0x8fd06a], [-0.45, 0.42, 0xe23b34]].forEach(function (p) { L.push([RONDE, M(p[0], 0.09, p[1], 0, 0, 0, 0.07), p[2]]); });
      L.push([CYL, M(-0.5, 0.15, -0.3, 0, 0, 0, 0.06, 0.24, 0.06), 0x7fd0ff], [CYL, M(-0.5, 0.29, -0.3, 0, 0, 0, 0.03, 0.05, 0.03), 0xfffdf6]);
      L.push([CYL, M(0, 0.04, 0.3, 0, 0, 0, 0.16, 0.02, 0.16), 0xfffdf6], [RONDE, M(0, 0.08, 0.3, 0, 0, 0, 0.1, 0.05, 0.1), 0xf0cf72]);
      return A.fusion(L);
    });
  };
  D.buches = function () {
    return une('buches', function () {
      var L = [];
      [[-0.2, 0.13, 0], [0.2, 0.13, 0], [0, 0.36, 0]].forEach(function (b) {
        L.push([CYL, M(b[0], b[1], b[2], PI / 2, 0, 0, 0.13, 0.9, 0.13), 0x8a5a33], [CYL, M(b[0], b[1], b[2] + 0.455, PI / 2, 0, 0, 0.11, 0.01, 0.11), 0xe9c98f], [CYL, M(b[0], b[1], b[2] + 0.462, PI / 2, 0, 0, 0.05, 0.01, 0.05), 0xd2aa6c]);
      });
      return A.fusion(L);
    });
  };
  D.bassin = function () {                          // bain d'oiseaux
    return une('bassin', function () {
      return A.fusion([
        [new T3.CylinderGeometry(0.2, 0.26, 0.1, 10), M(0, 0.05, 0), 0xcfc7b6], [new T3.CylinderGeometry(0.07, 0.1, 0.55, 8), M(0, 0.36, 0), 0xddd6c8],
        [new T3.CylinderGeometry(0.36, 0.14, 0.14, 12), M(0, 0.7, 0), 0xe6dfd1], [CYL, M(0, 0.775, 0, 0, 0, 0, 0.31, 0.01, 0.31), 0x6cc4ee],
      ]);
    });
  };
  function buisson(nom, fleurs) {
    return une(nom, function () {
      var tf = teinteFeuilles(0x2f8a3e, 0x79cf58, 0, 0.6), L = [
        [feuillage(5, true), M(0, 0.25, 0, 0, 0, 0, 0.5, 0.36, 0.45), tf], [feuillage(11, true), M(0.38, 0.2, 0.1, 0, 1, 0, 0.34, 0.28, 0.32), tf], [feuillage(17, true), M(-0.36, 0.2, -0.06, 0, 2, 0, 0.33, 0.27, 0.34), tf],
      ];
      if (fleurs) for (var k = 0; k < 9; k++) { var a = k * 0.72, r = 0.18 + (k % 3) * 0.14; L.push([DEMI, M(Math.cos(a) * r, 0.5 - r * 0.45 + (k % 2) * 0.04, Math.sin(a) * r * 0.9, 0, 0, 0, 0.055, 0.045, 0.055), fleurs]); }
      return A.fusion(L);
    });
  }
  function cypres() {
    return une('cypres', function () {
      return A.fusion([
        [CYL6, M(0, 0.2, 0, 0, 0, 0, 0.06, 0.4, 0.06), teinteTronc],
        [bosses(new T3.SphereGeometry(1, 8, 6), 0.09, 2.2, 7), M(0, 1.35, 0, 0, 0, 0, 0.36, 1.15, 0.36), teinteFeuilles(0x2a7a42, 0x6cc86a, 0.3, 2.5)],
      ]);
    });
  }
  function pierrePlate(g) { return bosses(new T3.SphereGeometry(1, 8, 4), 0.14, 1.6, g); }
  // Pâquerette posée à plat sur la pelouse.
  function paquerette() {
    return une('paquerette', function () {
      var L = [[RONDE, M(0, 0.05, 0, 0, 0, 0, 0.03, 0.02, 0.03), 0xffd34a]];
      for (var k = 0; k < 5; k++) { var a = k / 5 * PI * 2; L.push([new T3.SphereGeometry(1, 4, 2), M(Math.cos(a) * 0.05, 0.045, Math.sin(a) * 0.05, 0, -a, 0.2, 0.045, 0.008, 0.024), 0xffffff]); }
      return A.fusion(L);
    });
  }
  function nuage(g) {
    if (cache['nuage' + g]) return cache['nuage' + g];
    var L = [];
    for (var k = 0; k < 5; k++) L.push([BOULE, M((k - 2) * 1.5 + hash(g + k) * 0.6, hash(g * 3 + k) * 0.5, hash(g * 5 + k) * 1.2, 0, 0, 0, 1.6 + hash(g * 7 + k) * 0.9, 1.0 + hash(g + k * 2) * 0.5, 1.4), 0xffffff]);
    return (cache['nuage' + g] = A.fusion(L));
  }

  // --- Petits animaux ---------------------------------------------------------------------------------------
  function oiseau(dos, ventre) {
    return une('oiseau' + dos, function () { return A.fusion([
      [BOULE, M(0, 0.1, 0, 0.25, 0, 0, 0.075, 0.07, 0.1), dos], [BOULE, M(0, 0.09, 0.03, 0, 0, 0, 0.06, 0.055, 0.07), ventre],
      [BOULE, M(0, 0.18, 0.07, 0, 0, 0, 0.055), dos], [CONE, M(0, 0.175, 0.14, PI / 2, 0, 0, 0.018, 0.05, 0.018), 0xf0a02e],
      [RONDE, M(-0.03, 0.195, 0.105, 0, 0, 0, 0.012), 0x1b1d24], [RONDE, M(0.03, 0.195, 0.105, 0, 0, 0, 0.012), 0x1b1d24],
      [BOITE, M(0, 0.12, -0.12, 0.5, 0, 0, 0.05, 0.012, 0.1), dos], [CYL6, M(-0.025, 0.025, 0.01, 0, 0, 0, 0.006, 0.05, 0.006), 0xf0a02e], [CYL6, M(0.025, 0.025, 0.01, 0, 0, 0, 0.006, 0.05, 0.006), 0xf0a02e],
    ]); });
  }
  function lapin() {
    return une('lapin', function () { return A.fusion([
      [BOULE, M(0, 0.13, 0, 0, 0, 0, 0.12, 0.12, 0.17), 0xfdfbf5], [BOULE, M(0, 0.25, 0.13, 0, 0, 0, 0.09, 0.085, 0.09), 0xfdfbf5],
      [BOULE, M(-0.04, 0.4, 0.1, -0.2, 0, -0.12, 0.028, 0.1, 0.02), 0xfdfbf5], [BOULE, M(0.04, 0.4, 0.1, -0.2, 0, 0.12, 0.028, 0.1, 0.02), 0xfdfbf5],
      [BOULE, M(-0.04, 0.4, 0.107, -0.2, 0, -0.12, 0.014, 0.07, 0.012), 0xffc2cf], [BOULE, M(0.04, 0.4, 0.107, -0.2, 0, 0.12, 0.014, 0.07, 0.012), 0xffc2cf],
      [RONDE, M(0, 0.15, -0.17, 0, 0, 0, 0.05), 0xffffff], [RONDE, M(0, 0.25, 0.215, 0, 0, 0, 0.016), 0xff9aa6],
      [RONDE, M(-0.04, 0.275, 0.2, 0, 0, 0, 0.014), 0x1b1d24], [RONDE, M(0.04, 0.275, 0.2, 0, 0, 0, 0.014), 0x1b1d24],
      [RONDE, M(-0.07, 0.03, 0.08, 0, 0, 0, 0.035, 0.03, 0.07), 0xfdfbf5], [RONDE, M(0.07, 0.03, 0.08, 0, 0, 0, 0.035, 0.03, 0.07), 0xfdfbf5],
    ]); });
  }

  // --- Les alentours d'un jardin de W cases de côté ---------------------------------------------------------
  // Ce qui est près du jardin se voit sur ordinateur (côtés) ou sur téléphone tenu droit (devant, derrière).
  D.alentours = function (W) {
    var m = W / 2 + 0.3, u = W / 22, ech = 0.82 + u * 0.38, L = [], k, g = new T3.Group();
    var fixe = une('matFixe', function () { return A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }); });
    var Lloin = [], portee = W / 2 + 8;            // au-delà : hors de la carte d'ombres, forme à part sans ombre portée
    function poser(geo, x, z, ry, s, teinte) { (Math.abs(x) > portee || Math.abs(z) > portee ? Lloin : L).push([geo, M(x, 0, z, 0, ry || 0, 0, (s || 1) * ech), teinte]); }
    var libre = [];                                 // zones déjà prises : [x, z, rayon]
    function prendre(x, z, r) { libre.push([x, z, r * ech]); }
    function pris(x, z, r) {
      if (Math.abs(x) < m + 1.5 + r && Math.abs(z) < m + 1.5 + r) return true;
      for (var i = 0; i < libre.length; i++) { var dx = x - libre[i][0], dz = z - libre[i][1], d = libre[i][2] + r; if (dx * dx + dz * dz < d * d) return true; }
      return false;
    }

    // Allée de sable autour de la palissade, dalles de pierre aux quatre coins.
    var sable = function (x, y, z) { return mel(0xe6cf9c, 0xf3e2b8, A.bruit(x * 2.3, z * 2.3)); };
    var bande = new T3.BoxGeometry(1, 0.02, 1, 18, 1, 2);
    [1, -1].forEach(function (s) {
      L.push([A.fusion([[bande, M(0, 0.012, s * (m + 0.75), 0, 0, 0, 2 * m + 2.6, 1, 1.1), sable], [bande, M(s * (m + 0.75), 0.012, 0, 0, PI / 2, 0, 2 * m + 0.4, 1, 1.1), sable]]), null]);
    });
    var dalle = A.fusion([[pierrePlate(3), M(0, 0.02, 0, 0, 0, 0, 0.36, 0.045, 0.28), function (x, y, z) { return mel(0xb9b3a6, 0xded7c8, A.bruit(x * 5, z * 5)); }]]);

    // Derrière : la cabane à gauche, la serre à droite, le puits entre les deux, une rangée d'arbres.
    var zArr = -(m + 2.6 + u), xC = -Math.max(3.2, m * 0.56), xS = Math.max(3.2, m * 0.56);
    poser(D.cabane(), xC, zArr - 0.4, 0.12, 1.05); prendre(xC, zArr - 0.4, 2.2);
    var serre = D.serre(), ms = M(xS, 0, zArr - 0.5, 0, -0.1, 0, ech * 1.05);
    L.push([serre.dur, ms]); prendre(xS, zArr - 0.5, 2.3);
    if (W >= 14) { poser(D.puits(), 0, zArr - 0.9, 0.3, 0.95); prendre(0, zArr - 0.9, 1.1); }
    // À gauche : le potager, la brouette, les ruches. À droite : le banc, le bain d'oiseaux, les bûches.
    var xG = -(m + 2.2 + 2.3 * u), xD = m + 2.0 + 2.2 * u;
    poser(D.potager(), xG - 0.6, m * 0.28, PI / 2, 1); prendre(xG - 0.6, m * 0.28, 2.3);
    poser(D.brouette(), xG + 0.5, -m * 0.3, 0.9, 1.1); prendre(xG + 0.5, -m * 0.3, 0.9);
    poser(D.ruche(), xG - 1.2, -m * 0.62, 0.5, 1); poser(D.ruche(), xG - 0.2, -m * 0.72, 0.2, 0.9); prendre(xG - 0.7, -m * 0.67, 1.2);
    poser(D.banc(), xD - 0.4, m * 0.22, -PI / 2 + 0.15, 1.15); prendre(xD - 0.4, m * 0.22, 1.1);
    poser(D.bassin(), xD + 0.3, -m * 0.28, 0, 1.2); prendre(xD + 0.3, -m * 0.28, 0.7);
    poser(D.buches(), xD + 1.5, m * 0.7, 0.6, 1); prendre(xD + 1.5, m * 0.7, 0.9);
    poser(D.nain(), xD - 0.9, -m * 0.55, -0.7, 1.3); poser(D.champignons(), xD + 1.2, -m * 0.75, 0, 1.3);
    poser(D.nain(), xG + 1.0, m * 0.75, 0.6, 1.3); poser(D.champignons(), xG + 1.3, m * 0.05, 1, 1.2);
    // Devant (téléphone) : un chemin de dalles, le coin des citrouilles, le pique-nique, des champignons.
    var zAv = m + 1.5;
    for (k = 0; k < 9; k++) { var zc = zAv + 0.5 + k * 0.85 * ech, xc = Math.sin(k * 0.8) * 0.7; L.push([dalle, M(xc, 0, zc, 0, k * 1.3, 0, ech * (1 + (k % 3) * 0.12))]); prendre(xc, zc, 0.5); }
    poser(D.piquenique(), m * 0.5, zAv + 1.9 + u, -0.35, 1.05); prendre(m * 0.5, zAv + 1.9 + u, 1.5);
    poser(D.potager(), -m * 0.52, zAv + 2.3 + u, 0.08, 0.85); prendre(-m * 0.52, zAv + 2.3 + u, 2.2);
    poser(D.nain(), m * 0.16, zAv + 1.1, -0.4, 1.3); poser(D.champignons(), -m * 0.14, zAv + 2.6, 2, 1.4);
    poser(D.brouette(), m * 0.9, zAv + 4 + u, -0.8, 1.1); prendre(m * 0.9, zAv + 4 + u, 0.9);
    poser(D.banc(), -m * 0.95, zAv + 5.2 + u, 0.5, 1.1); prendre(-m * 0.95, zAv + 5.2 + u, 1.1);

    // Arbres : pommiers et cyprès derrière et sur les côtés, de plus en plus grands en s'éloignant.
    var pommier = arbre('pommierLoin', 0x2c8440, 0x86d65c, 0xe23b34, true), vert = arbre('arbreVert', 0x2c8440, 0x86d65c, 0, true), dore = arbre('arbreDore', 0x4f9a3a, 0xb8e06a, 0xffd34a, true), cyp = cypres();
    var bFleuri = buisson('buissonFleuri', 0xffffff), bVert = buisson('buissonVert', 0), bJaune = buisson('buissonJaune', 0xfff0a0);
    var NA = RICHE ? 110 : 60, poses = 0;
    for (k = 0; k < NA * 3 && poses < NA; k++) {
      var h = hash(k * 31 + W), h2 = hash(k * 17 + 5), h3 = hash(k * 7 + 11), a = h * PI * 2, r = m + 2.6 + h2 * h2 * 24;
      var x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r, devant = z > m + 1, grand = 1.35 + h3 * 1.5 + (r - m) * 0.05;
      var arbreIci = !devant || r > m + 12, rayon = arbreIci ? 1.1 : 0.7;
      if (pris(x, z, rayon)) continue;
      prendre(x, z, rayon * 0.8); poses++;
      if (!arbreIci) { poser(h3 < 0.4 ? bFleuri : h3 < 0.7 ? bVert : bJaune, x, z, h * 6, 0.8 + h3 * 0.8); continue; }
      if (h3 < 0.22) poser(cyp, x, z, h * 6, grand * 0.85);
      else if (h3 < 0.5) poser(h3 < 0.36 ? bFleuri : bVert, x, z, h * 6, 1 + h3 * 1.6);
      else poser(h3 < 0.68 ? pommier : h3 < 0.86 ? vert : dore, x, z, h * 6, grand, h2 < 0.3 ? 0xeaf2e0 : undefined);
    }
    // Pâquerettes par petits groupes, galets.
    var paq = paquerette(), NP = RICHE ? 46 : 20;
    for (k = 0; k < NP; k++) {
      var pa = hash(k * 13 + 1) * PI * 2, pr = m + 1.8 + hash(k * 13 + 2) * (6 + 5 * u), gx = Math.cos(pa) * pr * 1.15, gz = Math.sin(pa) * pr;
      if (pris(gx, gz, 0.3)) continue;
      for (var q = 0; q < 4; q++) L.push([paq, M(gx + (hash(k * 5 + q) - 0.5) * 0.9, 0, gz + (hash(k * 9 + q) - 0.5) * 0.9, 0, q + k, 0, 1.6 + hash(k + q) * 0.9)]);
    }
    // Collines au loin.
    var colline = une('colline', function () { return A.fusion([[BOULE, null, function (x, y) { return mel(0x7cc46a, 0xb4e392, y); }]]); });
    for (k = 0; k < 14; k++) {
      var ca = k / 14 * PI * 2 + 0.2, cr = 62 + hash(k * 3) * 16;
      Lloin.push([colline, M(Math.cos(ca) * cr, -2, Math.sin(ca) * cr, 0, k, 0, 17 + hash(k) * 9, 6 + hash(k * 5) * 6, 14 + hash(k * 7) * 6)]);
    }
    var fixeMesh = maille(assembler(L), fixe), loinMesh = maille(assembler(Lloin), fixe);
    fixeMesh.castShadow = RICHE; fixeMesh.receiveShadow = true; fixeMesh.frustumCulled = false; loinMesh.frustumCulled = false;
    g.add(fixeMesh); g.add(loinMesh);
    var vitres = maille(assembler([[serre.verre, ms]]), new T3.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, emissive: 0x24404c }));
    vitres.renderOrder = 4; g.add(vitres);

    // Nuages (on ne les voit que sur l'affiche et quand la caméra se relève).
    var nuages = new T3.Group(), blancN = new T3.MeshBasicMaterial({ color: 0xffffff, fog: false });
    for (k = 0; k < 7; k++) { var na = k / 7 * PI * 2 + 0.4, n = maille(nuage(k * 11 + 1), blancN, Math.cos(na) * 95, 11 + hash(k * 5) * 18, Math.sin(na) * 95); n.scale.setScalar(2.2 + hash(k) * 1.6); n.rotation.y = -na + PI / 2; nuages.add(n); }
    g.add(nuages);

    // Moulinets aux quatre coins de la palissade.
    var moulins = [];
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c, i) {
      var mo = D.moulinet(); mo.g.position.set(c[0] * m, 0, c[1] * m); mo.g.rotation.y = c[0] * 0.5; mo.v = 5 + i * 1.3; g.add(mo.g); moulins.push(mo);
      mo.g.traverse(function (o) { if (o.isMesh) o.castShadow = RICHE; });
    });

    // Papillons : deux ailes par papillon, qui battent ; chacun tourne autour de son coin de pelouse.
    var NPAP = RICHE ? 12 : 6, aile = new T3.BufferGeometry();
    aile.setAttribute('position', new T3.Float32BufferAttribute([0, 0, -0.02, 0.17, 0, -0.13, 0.15, 0, 0.03, 0, 0, -0.02, 0.15, 0, 0.03, 0.09, 0, 0.12, 0, 0, -0.02, 0.09, 0, 0.12, 0, 0, 0.07], 3));
    aile.computeVertexNormals();
    var papillons = new T3.InstancedMesh(aile, new T3.MeshBasicMaterial({ color: 0xffffff, side: T3.DoubleSide }), NPAP * 2);
    papillons.frustumCulled = false; g.add(papillons);
    var TONS = [0xffffff, 0xfff3a0, 0xffe0f0, 0xd9f0ff], col = new T3.Color(), paps = [], o = new T3.Object3D();
    for (k = 0; k < NPAP; k++) {
      var an = k / NPAP * PI * 2 + 0.3, dist = m + 1 + hash(k * 3 + 2) * (2 + 3 * u);
      paps.push({ x: Math.cos(an) * dist * 1.1, z: Math.sin(an) * dist, p: hash(k * 9) * 20, r: 1.2 + hash(k * 5) * 1.6, x0: 0, z0: 0 });
      papillons.setColorAt(k * 2, col.setHex(TONS[k % 4])); papillons.setColorAt(k * 2 + 1, col.setHex(TONS[k % 4]));
    }
    // Oiseaux qui picorent et sautillent, lapins qui broutent : sur la pelouse, près de la palissade.
    var betes = [];
    function bete(geo, x, z, sorte, taille) {
      var b = maille(geo, fixe, x, 0, z); b.scale.setScalar(taille * ech); b.castShadow = RICHE; g.add(b);
      betes.push({ m: b, x: x, z: z, sorte: sorte, p: hash(betes.length * 7 + 3) * 30 });
    }
    bete(oiseau(0x4f86d8, 0xfff3c9), -(m + 1.9), m * 0.55, 0, 1.6); bete(oiseau(0x7a5a3c, 0xf08a5a), m + 1.7, -m * 0.05, 0, 1.6);
    bete(oiseau(0x4a4f58, 0xf3f0e6), m * 0.3, m + 2.3, 0, 1.6); bete(oiseau(0x4f86d8, 0xfff3c9), -m * 0.35, -(m + 1.6), 0, 1.6);
    bete(lapin(), -m * 0.25, m + 3.6 + u, 1, 1.5); bete(lapin(), xD + 0.8, m * 0.5, 1, 1.5);
    if (RICHE) bete(lapin(), xG + 1.6, -m * 0.05, 1, 1.4);
    // Abeilles autour des ruches.
    var NAB = RICHE ? 7 : 0, abeilles = null;
    if (NAB) { abeilles = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.035, 0), new T3.MeshBasicMaterial({ color: 0xffd23a }), NAB); abeilles.frustumCulled = false; g.add(abeilles); }
    var rx = xG - 0.7, rz = -m * 0.67;

    function maj(t, dt) {
      var i, p;
      for (i = 0; i < moulins.length; i++) moulins[i].roue.rotation.z = -t * moulins[i].v;
      nuages.rotation.y = t * 0.004;
      if (A.qualite <= 0) return;                   // appareil lent : les animaux restent immobiles
      for (i = 0; i < NPAP; i++) {
        p = paps[i];
        var px = p.x + Math.sin(t * 0.37 + p.p) * p.r + Math.sin(t * 1.1 + p.p * 2) * 0.4, pz = p.z + Math.cos(t * 0.29 + p.p * 1.7) * p.r + Math.cos(t * 0.9 + p.p) * 0.4;
        var py = 0.75 + Math.sin(t * 1.7 + p.p) * 0.3 + Math.sin(t * 5 + p.p) * 0.05, cap = Math.atan2(px - p.x0, pz - p.z0), bat = Math.sin(t * 15 + p.p) * 0.95;
        p.x0 = px; p.z0 = pz;
        o.position.set(px, py, pz); o.rotation.set(0, cap, 0.25 + bat, 'YXZ'); o.scale.set(ech, ech, ech); o.updateMatrix(); papillons.setMatrixAt(i * 2, o.matrix);
        o.rotation.set(0, cap, -0.25 - bat, 'YXZ'); o.scale.set(-ech, ech, ech); o.updateMatrix(); papillons.setMatrixAt(i * 2 + 1, o.matrix);
      }
      papillons.instanceMatrix.needsUpdate = true;
      for (i = 0; i < betes.length; i++) {
        var b = betes[i], cyc = (t * (b.sorte ? 0.22 : 0.3) + b.p) % 1, tour = Math.floor(t * (b.sorte ? 0.22 : 0.3) + b.p);
        var ang = hash(tour * 5 + i) * PI * 2, ang0 = hash((tour - 1) * 5 + i) * PI * 2;
        var saut = cyc < 0.3 ? cyc / 0.3 : 1, ray = b.sorte ? 0.7 : 0.45;
        var bx = b.x + (Math.cos(ang0) + (Math.cos(ang) - Math.cos(ang0)) * saut) * ray, bz = b.z + (Math.sin(ang0) + (Math.sin(ang) - Math.sin(ang0)) * saut) * ray;
        var bonds = b.sorte ? 2 : 3;
        b.m.position.set(bx, cyc < 0.3 ? Math.abs(Math.sin(saut * PI * bonds)) * (b.sorte ? 0.16 : 0.09) : 0, bz);
        if (cyc < 0.3) b.m.rotation.y = Math.atan2(Math.cos(ang) - Math.cos(ang0), Math.sin(ang) - Math.sin(ang0));
        b.m.rotation.x = cyc < 0.3 ? 0 : Math.max(0, Math.sin((cyc - 0.3) * (b.sorte ? 18 : 40))) * (b.sorte ? 0.28 : 0.6);
      }
      if (abeilles) {
        for (i = 0; i < NAB; i++) {
          var at = t * (1.6 + i * 0.23) + i * 2.1;
          o.position.set(rx + Math.cos(at) * (0.5 + (i % 3) * 0.22) * ech, (0.6 + Math.sin(at * 1.7) * 0.25 + (i % 2) * 0.3) * ech, rz + Math.sin(at * 1.3) * (0.5 + (i % 2) * 0.25) * ech);
          o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); abeilles.setMatrixAt(i, o.matrix);
        }
        abeilles.instanceMatrix.needsUpdate = true;
      }
    }
    maj(0, 0);
    function liberer() { fixeMesh.geometry.dispose(); loinMesh.geometry.dispose(); vitres.geometry.dispose(); vitres.material.dispose(); papillons.material.dispose(); blancN.dispose(); if (abeilles) { abeilles.geometry.dispose(); abeilles.material.dispose(); } }
    return { groupe: g, maj: maj, nuages: nuages, liberer: liberer };
  };

  // --- Jardinier d'un joueur --------------------------------------------------------------------------------
  // Salopette, bottes, manches et chapeau à la couleur de son équipe ; chemise, visage et détails à part.
  var formes = null;
  function fabriquer() {
    var noir = 0x2a2230, creme = 0xfff4d6, ombreT = 0x9c9c9c;
    var degrade = function (y0, y1) { return function (x, y) { return mel(0xc9c9c9, 0xffffff, (y - y0) / (y1 - y0)); }; };
    formes = {
      // Salopette : le corps, la bavette et les bretelles.
      torse: A.fusion([
        [SPHERE, M(0, 0.41, 0, 0, 0, 0, 0.2, 0.2, 0.17), degrade(0.2, 0.6)],
        [BOITE, M(0, 0.55, 0.135, -0.12, 0, 0, 0.19, 0.15, 0.03), 0xffffff],
        [BOITE, M(-0.1, 0.63, 0.02, 0, 0, 0.1, 0.045, 0.1, 0.31), 0xe0e0e0], [BOITE, M(0.1, 0.63, 0.02, 0, 0, -0.1, 0.045, 0.1, 0.31), 0xe0e0e0],
      ]),
      // Chemise, poche, boutons, pousse dans la poche ; visage.
      details: A.fusion([
        [SPHERE, M(0, 0.57, 0, 0, 0, 0, 0.185, 0.115, 0.155), creme],
        [BOITE, M(0, 0.47, 0.168, -0.08, 0, 0, 0.11, 0.075, 0.02), 0xffffff],
        [RONDE, M(-0.075, 0.605, 0.15, 0, 0, 0, 0.02), 0xffd45a], [RONDE, M(0.075, 0.605, 0.15, 0, 0, 0, 0.02), 0xffd45a],
        [RONDE, M(-0.02, 0.535, 0.175, 0, 0, 0.5, 0.035, 0.012, 0.02), 0x58b548], [RONDE, M(0.025, 0.54, 0.175, 0, 0, -0.5, 0.035, 0.012, 0.02), 0x3f9a3a],
        [BOULE, M(-0.075, 0.845, 0.175, 0, 0, 0, 0.03, 0.038, 0.022), noir], [BOULE, M(0.075, 0.845, 0.175, 0, 0, 0, 0.03, 0.038, 0.022), noir],
        [RONDE, M(-0.066, 0.86, 0.196, 0, 0, 0, 0.011), 0xffffff], [RONDE, M(0.084, 0.86, 0.196, 0, 0, 0, 0.011), 0xffffff],
        [BOULE, M(-0.128, 0.78, 0.15, 0, 0, 0, 0.036, 0.026, 0.018), 0xff9aa6], [BOULE, M(0.128, 0.78, 0.15, 0, 0, 0, 0.036, 0.026, 0.018), 0xff9aa6],
        [new T3.TorusGeometry(0.036, 0.009, 4, 8, PI), M(0, 0.772, 0.187, 0.15, 0, PI), 0x8a2f2a],        // le sourire
      ]),
      tete: A.fusion([[SPHERE, M(0, 0.81, 0, 0, 0, 0, 0.205, 0.2, 0.2)], [RONDE, M(-0.2, 0.8, 0, 0, 0, 0, 0.04, 0.05, 0.035)], [RONDE, M(0.2, 0.8, 0, 0, 0, 0, 0.04, 0.05, 0.035)], [RONDE, M(0, 0.795, 0.2, 0, 0, 0, 0.03, 0.026, 0.03)]]),
      cheveux: A.fusion([[SPHERE, M(0, 0.83, -0.05, 0, 0, 0, 0.212, 0.19, 0.185)], [RONDE, M(-0.15, 0.76, 0.06, 0, 0, 0.2, 0.05, 0.09, 0.06)], [RONDE, M(0.15, 0.76, 0.06, 0, 0, -0.2, 0.05, 0.09, 0.06)]]),
      // Jambe (pivot à la hanche) : pantalon et botte de caoutchouc, un ton plus soutenu.
      jambe: A.fusion([
        [new T3.CylinderGeometry(0.068, 0.06, 0.15, 8), M(0, -0.07, 0), 0xffffff],
        [new T3.CylinderGeometry(0.07, 0.066, 0.11, 8), M(0, -0.18, 0), ombreT], [BOULE, M(0, -0.215, 0.045, 0, 0, 0, 0.068, 0.045, 0.1), ombreT],
        [new T3.TorusGeometry(0.068, 0.014, 5, 10), M(0, -0.128, 0, PI / 2, 0, 0), 0xe6e6e6],
      ]),
      // Bras (pivot à l'épaule) : la manche ; la main est à part (couleur de la peau).
      manche: A.fusion([[new T3.CylinderGeometry(0.05, 0.046, 0.17, 7), M(0, -0.085, 0), degrade(-0.17, 0)], [RONDE, M(0, 0, 0, 0, 0, 0, 0.058), 0xffffff]]),
      main: A.fusion([[BOULE, M(0, -0.2, 0, 0, 0, 0, 0.056)]]),
      // Chapeaux : [partie à la couleur de l'équipe, détails].
      chapeaux: [
        // Chapeau de soleil à large bord, ruban crème et pâquerette.
        [A.fusion([[CYL, M(0, 0.93, 0, 0, 0, 0, 0.37, 0.025, 0.37), function (x, y, z) { return x * x + z * z > 0.1 ? 0xd9d9d9 : 0xffffff; }], [new T3.CylinderGeometry(0.165, 0.2, 0.15, 12), M(0, 1.01, 0), 0xffffff], [CYL, M(0, 1.088, 0, 0, 0, 0, 0.165, 0.012, 0.165), 0xf0f0f0]]),
          A.fusion([[new T3.CylinderGeometry(0.205, 0.207, 0.05, 12, 1, true), M(0, 0.965, 0), creme], [RONDE, M(0.17, 0.97, 0.12, 0, 0, 0, 0.05, 0.05, 0.03), 0xffffff], [RONDE, M(0.19, 0.97, 0.135, 0, 0, 0, 0.02), 0xffd34a]])],
        // Casquette : calotte, visière plus soutenue, bouton blanc.
        [A.fusion([[new T3.SphereGeometry(0.215, 14, 7, 0, PI * 2, 0, PI / 2), M(0, 0.865, -0.01, 0, 0, 0, 1, 0.92, 1.03), degrade(0.86, 1.06)], [CYL, M(0, 0.885, 0.2, 0.12, 0, 0, 0.19, 0.022, 0.17), 0xb5b5b5]]),
          A.fusion([[RONDE, M(0, 1.065, -0.01, 0, 0, 0, 0.03, 0.02, 0.03), 0xffffff], [new T3.CylinderGeometry(0.217, 0.22, 0.03, 14, 1, true), M(0, 0.88, -0.01, 0, 0, 0, 1, 1, 1.03), 0xffffff]])],
        // Bob : bord tombant, bande blanche.
        [A.fusion([[new T3.CylinderGeometry(0.17, 0.215, 0.14, 12), M(0, 1.0, 0), 0xffffff], [new T3.CylinderGeometry(0.215, 0.33, 0.09, 12), M(0, 0.9, 0), 0xdcdcdc], [CYL, M(0, 1.072, 0, 0, 0, 0, 0.17, 0.012, 0.17), 0xf0f0f0]]),
          A.fusion([[new T3.CylinderGeometry(0.212, 0.219, 0.04, 12, 1, true), M(0, 0.955, 0), 0xffffff]])],
        // Chapeau pointu de jardinier, pompon crème.
        [A.fusion([[new T3.ConeGeometry(0.39, 0.24, 14), M(0, 0.98, 0), function (x, y, z) { return mel(0xcfcfcf, 0xffffff, (y - 0.86) / 0.24); }]]),
          A.fusion([[RONDE, M(0, 1.1, 0, 0, 0, 0, 0.04), creme], [new T3.TorusGeometry(0.3, 0.014, 5, 16), M(0, 0.905, 0, PI / 2, 0, 0), creme]])],
      ],
      // Arrosoir de fer-blanc tenu à la main (repère de la main : pendu sous le poing).
      arrosoir: A.fusion([
        [new T3.CylinderGeometry(0.088, 0.1, 0.15, 10), M(0, -0.335, 0.03), function (x, y) { return mel(0x7f97ab, 0xc9d8e4, (y + 0.41) / 0.15); }],
        [new T3.TorusGeometry(0.09, 0.012, 5, 12), M(0, -0.262, 0.03, PI / 2, 0, 0), 0xe4edf4], [new T3.TorusGeometry(0.097, 0.01, 5, 12), M(0, -0.36, 0.03, PI / 2, 0, 0), 0x6d8598],
        [new T3.CylinderGeometry(0.017, 0.028, 0.25, 6), M(0, -0.29, 0.2, 0.9, 0, 0), 0x94a9ba], [new T3.CylinderGeometry(0.058, 0.024, 0.055, 8), M(0, -0.2, 0.31, 0.9, 0, 0), 0xdde8f0],
        [CYL, M(0, -0.182, 0.333, 0.9, 0, 0, 0.05, 0.006, 0.05), 0x5f7486],
        [new T3.TorusGeometry(0.075, 0.012, 5, 10, PI), M(0, -0.262, 0.03, 0, PI / 2, 0), 0x5f7486],
      ]),
      pelle: A.fusion([
        [CYL6, M(0, -0.2, 0.12, 1.94, 0, 0, 0.018, 0.5, 0.018), 0xb07a44], [BOITE, M(0, -0.11, -0.11, 1.94, 0, 0, 0.12, 0.03, 0.035), 0xe2574c],
        [BOITE, M(0, -0.32, 0.43, 1.94, 0, 0, 0.14, 0.16, 0.022), 0xdde5ec], [PIC, M(0, -0.364, 0.543, 1.94, 0, 0, 0.099, 0.09, 0.016), 0xdde5ec],
      ]),
      fixe: une('matFixe', function () { return A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }); }),
    };
  }
  D.PEAUX = [0xffd8b8, 0xf1bf92, 0xc98d5f, 0x8f5b39];
  D.CHEVEUX = [0x6b4a2e, 0x2e2630, 0xe0b85a, 0xb5562e];
  D.jardinier = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), corps = new T3.Group();
    g.add(corps);
    var habit = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.3 }), peau = A.matiere(D.PEAUX[0], { bord: 0.25 }), cheveux = A.matiere(D.CHEVEUX[0], { bord: 0.2 });
    function ajoute(parent, geo, mat, ombre) { var m = new T3.Mesh(geo, mat); m.castShadow = !!ombre; parent.add(m); return m; }
    ajoute(corps, formes.torse, habit, true); ajoute(corps, formes.details, formes.fixe); ajoute(corps, formes.tete, peau, true); ajoute(corps, formes.cheveux, cheveux);
    var jambeG = new T3.Group(), jambeD = new T3.Group(), brasG = new T3.Group(), brasD = new T3.Group();
    jambeG.position.set(-0.088, 0.26, 0); jambeD.position.set(0.088, 0.26, 0);
    ajoute(jambeG, formes.jambe, habit, true); ajoute(jambeD, formes.jambe, habit, true);
    brasG.position.set(-0.215, 0.6, 0); brasD.position.set(0.215, 0.6, 0);
    brasG.rotation.z = -0.3; brasD.rotation.z = 0.3;
    ajoute(brasG, formes.manche, habit, true); ajoute(brasD, formes.manche, habit, true); ajoute(brasG, formes.main, peau); ajoute(brasD, formes.main, peau);
    corps.add(jambeG); corps.add(jambeD); corps.add(brasG); corps.add(brasD);
    var chapeaux = formes.chapeaux.map(function (c) {
      var ch = new T3.Group(); ajoute(ch, c[0], habit, true).position.y = -0.81; ajoute(ch, c[1], formes.fixe).position.y = -0.81;
      ch.position.set(0, 0.81, 0); ch.rotation.x = -0.24; corps.add(ch); return ch;
    });
    var arrosoir = ajoute(brasD, formes.arrosoir, formes.fixe, true), pelle = ajoute(brasD, formes.pelle, formes.fixe, true);
    pelle.visible = false;
    // Ombre ronde (appareil sans ombres portées) et anneau à la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.3, 16), new T3.MeshBasicMaterial({ color: 0x1d3a12, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.012, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.34, 0.45, 28), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.02, 0);
    anneau.rotation.x = -PI / 2; anneau.renderOrder = 5; g.add(anneau);
    g.scale.setScalar(1.3);
    g.visible = false;
    return { g: g, corps: corps, habit: habit, peau: peau, cheveux: cheveux, chapeaux: chapeaux, jambeG: jambeG, jambeD: jambeD, brasG: brasG, brasD: brasD,
      pelle: pelle, anneau: anneau, ombre: ombre, arrosoir: arrosoir, phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1 };
  };

  // --- Bonus ------------------------------------------------------------------------------------------------
  // type : 1 arrosoir (bleu), 2 graines turbo (sac orange à l'éclair jaune), 3 pelle. Mêmes couleurs que le
  // panneau des bonus (hud.html).
  function formeBonus(type) {
    return une('bonus' + type, function () {
      var L = [], k;
      if (type === 1) {
        var bleu = function (x, y) { return mel(0x2f7fe0, 0x66b4ff, (y + 0.14) / 0.3); };
        L.push([new T3.CylinderGeometry(0.17, 0.2, 0.28, 14), M(0, 0, 0), bleu], [new T3.TorusGeometry(0.17, 0.022, 6, 16), M(0, 0.14, 0, PI / 2, 0, 0), 0x8fcaff]);
        L.push([new T3.CylinderGeometry(0.035, 0.05, 0.36, 8), M(0, 0.07, 0.26, 0.95, 0, 0), bleu], [new T3.CylinderGeometry(0.1, 0.045, 0.09, 10), M(0, 0.19, 0.43, 0.95, 0, 0), 0xd6e9ff]);
        L.push([new T3.TorusGeometry(0.13, 0.026, 6, 14, PI), M(0, 0.15, 0, 0, PI / 2, 0), 0x2f7fe0], [new T3.TorusGeometry(0.11, 0.024, 6, 12, PI), M(0, 0.02, -0.19, 0, PI / 2, -PI / 2), 0x2f7fe0]);
        for (k = 0; k < 4; k++) L.push([RONDE, M((k - 1.5) * 0.04, 0.1 - k * 0.07, 0.5 + (k % 2) * 0.04, 0, 0, 0, 0.022, 0.034, 0.022), 0x9fd8ff]);
      } else if (type === 2) {
        var sac = function (x, y) { return mel(0xf09a2e, 0xffc266, (y + 0.2) / 0.45); };
        L.push([bosses(new T3.SphereGeometry(1, 12, 8), 0.05, 2, 3), M(0, 0, 0, 0, 0, 0, 0.21, 0.23, 0.18), sac], [new T3.CylinderGeometry(0.13, 0.075, 0.1, 9), M(0, 0.27, 0), sac]);
        L.push([new T3.TorusGeometry(0.08, 0.022, 6, 12), M(0, 0.215, 0, PI / 2, 0, 0), 0xe2574c]);
        // L'éclair jaune, devant et derrière.
        [1, -1].forEach(function (s) {
          L.push([BOITE, M(0.02, 0.075, s * 0.172, 0, 0, -0.54, 0.055, 0.17, 0.03), 0xfff36a], [BOITE, M(0, 0.008, s * 0.178, 0, 0, 0, 0.1, 0.04, 0.03), 0xfff36a], [BOITE, M(-0.012, -0.06, s * 0.174, 0, 0, -0.54, 0.045, 0.15, 0.03), 0xfff36a], [PIC, M(-0.06, -0.14, s * 0.168, 0, 0, PI - 0.54, 0.032, 0.07, 0.021), 0xfff36a]);
        });
        for (k = 0; k < 6; k++) { var a = k / 6 * PI * 2; L.push([ICO, M(Math.cos(a) * 0.33, 0.02 + (k & 1) * 0.14, Math.sin(a) * 0.33, k, k, 0, 0.035), 0xfff36a]); }
      } else {
        L.push([CYL6, M(0, 0.13, 0, 0, 0, 0, 0.028, 0.5, 0.028), 0xb07a44], [BOITE, M(0, 0.4, 0, 0, 0, 0, 0.2, 0.045, 0.055), 0xe2574c]);
        L.push([BOITE, M(0, -0.2, 0, 0, 0, 0, 0.23, 0.2, 0.035), function (x, y) { return mel(0xb9c4ce, 0xf2f6fa, (y + 0.4) / 0.3); }], [PIC, M(0, -0.36, 0, PI, 0, 0, 0.163, 0.13, 0.025), 0xc5cfd9]);
        L.push([BOITE, M(0, -0.09, 0, 0, 0, 0, 0.25, 0.03, 0.05), 0x8794a1]);
      }
      return A.fusion(L);
    });
  }
  var TEINTES_BONUS = [0, 0x9fd2ff, 0xffe08a, 0xf0f4f8];
  D.bonus = function (type) {
    var socle = new T3.Group(), porte = new T3.Group();
    var mat = une('matBonus', function () { return A.matiere(0xffffff, { vertexColors: true, bord: 0.5, emissive: 0x1c1c1c }); });
    var forme = maille(formeBonus(type), mat); forme.castShadow = RICHE;
    if (type === 3) forme.rotation.z = 0.35;
    porte.add(forme);
    var halo = maille(une('haloBonus', function () { return new T3.PlaneGeometry(1.25, 1.25); }), new T3.MeshBasicMaterial({ color: TEINTES_BONUS[type], map: A.halo(), transparent: true, opacity: 0.7, depthWrite: false }), 0, 0.03, 0);
    halo.rotation.x = -PI / 2; halo.renderOrder = 4; socle.add(halo);
    // Rayon de lumière au-dessus du bonus : on le repère de loin.
    var rayon = maille(une('rayonBonus', function () { return new T3.CylinderGeometry(0.2, 0.34, 1.5, 12, 1, true); }),
      new T3.MeshBasicMaterial({ color: TEINTES_BONUS[type], map: une('texRayon', function () {
        return A.toile(32, function (c, n) { var d = c.createLinearGradient(0, 0, 0, n); d.addColorStop(0, 'rgba(255,255,255,0)'); d.addColorStop(1, 'rgba(255,255,255,0.75)'); c.fillStyle = d; c.fillRect(0, 0, n, n); });
      }), transparent: true, opacity: 0.55, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending }), 0, 0.8, 0);
    rayon.renderOrder = 6; rayon.visible = A.qualite > 0; socle.add(rayon);
    socle.add(porte);
    socle.scale.setScalar(1.25);
    return { g: socle, porte: porte, halo: halo, rayon: rayon };
  };

  ['rocher', 'haie', 'nenuphar', 'berge', 'kiosque', 'terre', 'lit', 'bouquet'].forEach(function (nom) { var f = D[nom]; D[nom] = function () { return une('forme:' + nom, f); }; });
  D.assembler = assembler;

  // Eau d'une mare : reflets clairs qui dérivent (l'image se répète).
  D.texEau = function () {
    return A.toile(128, function (c, t) {
      c.fillStyle = '#dff2fb'; c.fillRect(0, 0, t, t);
      c.lineCap = 'round';
      for (var i = 0; i < 16; i++) {
        var x = hash(i * 5 + 1) * t, y = hash(i * 5 + 2) * t, l = 10 + hash(i * 5 + 3) * 22;
        c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 1.5 + hash(i * 5 + 4) * 2;
        for (var ox = -t; ox <= t; ox += t) for (var oy = -t; oy <= t; oy += t) {
          c.beginPath(); c.moveTo(x + ox, y + oy); c.bezierCurveTo(x + ox + l * 0.3, y + oy - l * 0.25, x + ox + l * 0.7, y + oy + l * 0.25, x + ox + l, y + oy); c.stroke();
        }
      }
    }, { repete: [1, 1] });
  };
})();
