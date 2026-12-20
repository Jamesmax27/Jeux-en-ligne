/*
 * 18-decor (Minuit Pile) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - chat()       : un chat acrobate debout sur ses pattes arrière (maillot à la couleur de son équipe,
 *                   fourrure selon la tenue), articulé pour courir, sauter, se baisser, charger, culbuter ;
 *  - aiguille()   : une place d'aiguille, avec ses deux formes : basse (laiton, lueur orange au sol) et
 *                   haute (bleue, à hauteur de tête, bande pointillée au sol), son fantôme d'annonce ;
 *  - moyeu()      : le pilier du milieu, ses couronnes dentées et sa cloche ;
 *  - faceCadran() : le cadran d'une carte (marques, points et formes, jamais de chiffre) ;
 *  - plateau(rd)  : le rebord de pierre, les lanternes, la couronne dentée, la tour sous le cadran ;
 *  - ville()      : la ville illuminée tout en bas, ses rues, le ciel étoilé et la lune ;
 *  - engrenage()  : une grande roue dentée (décor qui tourne sous le rebord).
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le cadran est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés : le cadran n'a que des traits, des points et des formes.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function sphere(r, a, b) { return new T3.SphereGeometry(r, a || 12, b || 9); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;

  // Couleurs des aiguilles : basse = laiton et lueur orange ; haute = bleu acier et cœur bleu clair.
  var BASSE = { metal: 0xd9a441, lueur: 0xff9a2e, css: '255,154,46' };
  var HAUTE = { metal: 0x3d78e0, lueur: 0x45d6ff, css: '69,214,255' };
  D.BASSE = BASSE; D.HAUTE = HAUTE;
  // Hauteurs (m) : l'aiguille basse se saute, la haute passe à hauteur de tête.
  D.H_BASSE = 0.2; D.H_HAUTE = 1.24;

  // Cadrans : fond, encre des marques, lumière des lanternes et de la couronne, ornement du milieu.
  var CADRANS = {
    cadran: { fond: '#f2e8cf', fond2: '#e2d2ad', encre: '#2c3a66', lum: 0xffc94a, motif: 'soleil' },
    balancier: { fond: '#dcecf7', fond2: '#bcd5e8', encre: '#23466b', lum: 0x8fdcff, motif: 'vagues' },
    engrenages: { fond: '#f0d9b5', fond2: '#dcb987', encre: '#6b3a1c', lum: 0xff9a3c, motif: 'roues' },
    carillon: { fond: '#dff3e4', fond2: '#b9dcc4', encre: '#1f5a43', lum: 0x7dffb0, motif: 'cloches' },
    eclipse: { fond: '#dcd6f2', fond2: '#b6abdf', encre: '#2a1f5c', lum: 0xb48cff, motif: 'eclipse' },
    girouette: { fond: '#f7e1d8', fond2: '#e8bfae', encre: '#6a2a3a', lum: 0xff8f7a, motif: 'rose' },
    lune: { fond: '#e6e9f2', fond2: '#c6ccdf', encre: '#33406b', lum: 0xcfe0ff, motif: 'lunes' },
    beffroi: { fond: '#f5dfb0', fond2: '#e2bd7c', encre: '#5a3410', lum: 0xffb347, motif: 'arches' },
  };
  D.cadran = function (nom) { return CADRANS[nom] || CADRANS.cadran; };

  // --- Textures peintes par le code ------------------------------------------------------------------
  function etoileTrace(c, x, y, r, n, creux) {
    c.beginPath();
    for (var k = 0; k < n * 2; k++) {
      var a = -PI / 2 + k * PI / n, rr = k % 2 ? r * (creux || 0.45) : r;
      if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  }
  // Face d'un cadran (1024 px pour tout le disque). Le moyeu couvre le milieu ; les marques sont au bord.
  var faces = {};
  D.faceCadran = function (nom) {
    if (faces[nom]) return faces[nom];
    var P = D.cadran(nom);
    var tex = A.toile(1024, function (c, n) {
      var m = n / 2, R = n / 2, i, a;
      var g = c.createRadialGradient(m, m, 0, m, m, R);
      g.addColorStop(0, P.fond); g.addColorStop(0.78, P.fond); g.addColorStop(1, P.fond2);
      c.fillStyle = g; c.fillRect(0, 0, n, n);
      c.strokeStyle = P.encre; c.fillStyle = P.encre; c.lineCap = 'round';
      // Guillochage léger : rayons fins dans la bande du milieu.
      c.globalAlpha = 0.08; c.lineWidth = 2;
      for (i = 0; i < 120; i++) { a = i * PI / 60; c.beginPath(); c.moveTo(m + Math.cos(a) * R * 0.3, m + Math.sin(a) * R * 0.3); c.lineTo(m + Math.cos(a) * R * 0.74, m + Math.sin(a) * R * 0.74); c.stroke(); }
      c.globalAlpha = 1;
      // Cercles : double filet du bord, chemin des minutes, bord de la bande du milieu.
      [[0.985, 6], [0.955, 2], [0.8, 3], [0.76, 1.5], [0.3, 2]].forEach(function (x) { c.lineWidth = x[1]; c.beginPath(); c.arc(m, m, R * x[0], 0, PI * 2); c.stroke(); });
      // 60 points des minutes, 12 grandes marques (losanges), 4 marques des quarts (doubles barres).
      for (i = 0; i < 60; i++) {
        if (i % 5 === 0) continue;
        a = i * PI / 30;
        c.beginPath(); c.arc(m + Math.cos(a) * R * 0.88, m + Math.sin(a) * R * 0.88, 5, 0, PI * 2); c.fill();
      }
      for (i = 0; i < 12; i++) {
        a = i * PI / 6;
        c.save(); c.translate(m + Math.cos(a) * R * 0.875, m + Math.sin(a) * R * 0.875); c.rotate(a);
        if (i % 3 === 0) { c.fillRect(-R * 0.07, -13, R * 0.14, 9); c.fillRect(-R * 0.07, 4, R * 0.14, 9); }
        else { c.beginPath(); c.moveTo(-R * 0.07, 0); c.lineTo(0, -12); c.lineTo(R * 0.07, 0); c.lineTo(0, 12); c.closePath(); c.fill(); }
        c.restore();
      }
      // Ornement de la bande du milieu, propre au cadran.
      c.globalAlpha = 0.55; c.lineWidth = 4;
      var r1 = R * 0.34, r2 = R * 0.72;
      if (P.motif === 'soleil') {
        for (i = 0; i < 24; i++) { a = i * PI / 12; c.beginPath(); c.moveTo(m + Math.cos(a - 0.06) * r1, m + Math.sin(a - 0.06) * r1); c.lineTo(m + Math.cos(a) * r2 * (i % 2 ? 0.86 : 1), m + Math.sin(a) * r2 * (i % 2 ? 0.86 : 1)); c.lineTo(m + Math.cos(a + 0.06) * r1, m + Math.sin(a + 0.06) * r1); c.stroke(); }
      } else if (P.motif === 'vagues') {
        for (var k = 0; k < 4; k++) { var rr = r1 + (r2 - r1) * (k + 0.5) / 4; c.beginPath(); for (i = 0; i <= 240; i++) { a = i * PI / 120; var q = rr + Math.sin(a * 12 + k) * R * 0.025; c[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * q, m + Math.sin(a) * q); } c.stroke(); }
      } else if (P.motif === 'roues') {
        for (i = 0; i < 8; i++) {
          a = i * PI / 4; var gx = m + Math.cos(a) * R * 0.53, gy = m + Math.sin(a) * R * 0.53, gr = R * 0.12;
          c.beginPath(); for (var t = 0; t < 24; t++) { var b = t * PI / 12, rd = t % 2 ? gr : gr * 1.18; c[t ? 'lineTo' : 'moveTo'](gx + Math.cos(b) * rd, gy + Math.sin(b) * rd); } c.closePath(); c.stroke();
          c.beginPath(); c.arc(gx, gy, gr * 0.35, 0, PI * 2); c.stroke();
        }
      } else if (P.motif === 'cloches') {
        for (i = 0; i < 8; i++) {
          a = i * PI / 4 + PI / 8; c.save(); c.translate(m + Math.cos(a) * R * 0.53, m + Math.sin(a) * R * 0.53); c.rotate(a + PI / 2);
          var s = R * 0.1;
          c.beginPath(); c.moveTo(-s, s * 0.8); c.quadraticCurveTo(-s * 0.9, -s * 0.9, 0, -s); c.quadraticCurveTo(s * 0.9, -s * 0.9, s, s * 0.8); c.closePath(); c.stroke();
          c.beginPath(); c.arc(0, s * 1.05, s * 0.18, 0, PI * 2); c.fill();
          c.restore();
        }
      } else if (P.motif === 'eclipse') {
        c.globalAlpha = 0.35; c.beginPath(); c.arc(m, m, R * 0.56, 0, PI * 2); c.lineWidth = R * 0.3; c.stroke();
        c.globalAlpha = 0.55; c.lineWidth = 3;
        for (i = 0; i < 36; i++) { a = i * PI / 18; c.beginPath(); c.moveTo(m + Math.cos(a) * R * 0.42, m + Math.sin(a) * R * 0.42); c.lineTo(m + Math.cos(a) * R * (i % 2 ? 0.7 : 0.74), m + Math.sin(a) * R * (i % 2 ? 0.7 : 0.74)); c.stroke(); }
      } else if (P.motif === 'rose') {
        etoileTrace(c, m, m, r2 * 0.98, 8, 0.36); c.stroke();
        etoileTrace(c, m, m, r2 * 0.7, 4, 0.3); c.stroke();
      } else if (P.motif === 'lunes') {
        for (i = 0; i < 8; i++) {
          a = i * PI / 4; var lx = m + Math.cos(a) * R * 0.53, ly = m + Math.sin(a) * R * 0.53, lr = R * 0.08;
          c.beginPath(); c.arc(lx, ly, lr, a + 0.5, a + 0.5 + PI * 1.4); c.arc(lx + Math.cos(a + 1.2) * lr * 0.5, ly + Math.sin(a + 1.2) * lr * 0.5, lr * 0.8, a + 0.5 + PI * 1.4, a + 0.5, true); c.fill();
          etoileTrace(c, m + Math.cos(a + PI / 8) * R * 0.6, m + Math.sin(a + PI / 8) * R * 0.6, R * 0.03, 5); c.fill();
        }
      } else {
        for (i = 0; i < 16; i++) { a = i * PI / 8; c.beginPath(); c.arc(m + Math.cos(a) * R * 0.53, m + Math.sin(a) * R * 0.53, R * 0.09, a + PI * 0.5, a + PI * 1.5); c.stroke(); }
      }
      c.globalAlpha = 1;
    });
    // Cadran éclairé par derrière, comme une horloge de tour la nuit : il reste lisible au clair de lune.
    faces[nom] = new T3.MeshLambertMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42 });
    return faces[nom];
  };
  // Bande pointillée (sol sous une aiguille haute) : traits le long de x, plus vifs au milieu.
  var texTirets = null;
  D.textureTirets = function () {
    if (texTirets) return texTirets;
    texTirets = A.toile(128, function (c, n) {
      c.clearRect(0, 0, n, n);
      var g = c.createLinearGradient(0, 0, 0, n);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.3, 'rgba(255,255,255,0.35)'); g.addColorStop(0.42, '#fff'); g.addColorStop(0.58, '#fff'); g.addColorStop(0.7, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, n * 0.55, n);
    });
    return texTirets;
  };
  // Flèches en couronne (annonce d'un demi-tour) : six chevrons qui tournent autour du centre.
  var texChevrons = null;
  function textureChevrons() {
    if (texChevrons) return texChevrons;
    texChevrons = A.toile(256, function (c, n) {
      c.clearRect(0, 0, n, n);
      var m = n / 2; c.lineCap = 'round'; c.lineJoin = 'round';
      for (var i = 0; i < 6; i++) {
        var a = i * PI / 3;
        c.save(); c.translate(m, m); c.rotate(a);
        c.strokeStyle = '#fff'; c.lineWidth = 11; c.shadowColor = '#fff'; c.shadowBlur = 6;
        c.beginPath(); c.arc(0, 0, n * 0.4, -0.35, 0.25); c.stroke();
        // pointe dans le sens des angles croissants
        c.beginPath(); c.moveTo(Math.cos(0.08) * n * 0.33, Math.sin(0.08) * n * 0.33); c.lineTo(Math.cos(0.34) * n * 0.4, Math.sin(0.34) * n * 0.4); c.lineTo(Math.cos(0.08) * n * 0.47, Math.sin(0.08) * n * 0.47); c.stroke();
        c.restore();
      }
    });
    return texChevrons;
  }
  // Fenêtres de la tour et des immeubles : arcades chaudes, certaines éteintes.
  var texFenetres = null;
  function textureFenetres() {
    if (texFenetres) return texFenetres;
    texFenetres = A.toile(256, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      var cols = ['255,206,130', '255,232,180', '255,180,110', '190,220,255'];
      for (var e = 0; e < 4; e++) for (var f = 0; f < 5; f++) {
        var h = hash(e * 31 + f * 7 + 3), x = 10 + f * 49, y = 12 + e * 62;
        if (h < 0.3) continue;
        c.fillStyle = 'rgba(' + cols[Math.floor(hash(e * 5 + f * 11) * cols.length)] + ',' + (0.55 + hash(f * 3 + e) * 0.45).toFixed(2) + ')';
        c.beginPath(); c.moveTo(x, y + 44); c.lineTo(x, y + 12); c.arc(x + 14, y + 12, 14, PI, 0); c.lineTo(x + 28, y + 44); c.closePath(); c.fill();
      }
      c.fillStyle = '#2c2a4c'; c.fillRect(0, 0, 6, 6);         // toits : violet doux, éclairés par la ville
    });
    texFenetres.wrapS = texFenetres.wrapT = 1000;
    return texFenetres;
  }
  function uvBoite(geo, l, h, p) {
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4), su = 1, sv = 1;
      if (face < 2) { su = p / 9; sv = h / 9; } else if (face < 4) { su = 0; sv = 0; } else { su = l / 9; sv = h / 9; }
      if (face === 2 || face === 3) u.setXY(i, 0.005, 0.995); else u.setXY(i, u.getX(i) * su, u.getY(i) * sv);
    }
    return geo;
  }
  var matImm = null;
  function matFenetres() {
    if (!matImm) matImm = new T3.MeshLambertMaterial({ color: 0x1c1a2c, map: textureFenetres(), emissive: 0xffffff, emissiveMap: textureFenetres(), vertexColors: true });
    return matImm;
  }

  // --- Chat acrobate ------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      cuisse: cyl(0.075, 0.065, 0.36, 10),
      patte: new T3.SphereGeometry(0.085, 10, 8),
      bassin: new T3.SphereGeometry(0.17, 14, 10),
      torse: cyl(0.15, 0.18, 0.38, 14),
      poitrail: new T3.SphereGeometry(0.15, 14, 10),
      ventre: new T3.SphereGeometry(0.12, 12, 8),
      epaules: new T3.SphereGeometry(0.16, 14, 8, 0, PI * 2, 0, PI / 2),
      bras: cyl(0.05, 0.045, 0.34, 9),
      main: new T3.SphereGeometry(0.06, 10, 8),
      tete: new T3.SphereGeometry(0.2, 18, 14),
      joue: new T3.SphereGeometry(0.1, 12, 9),
      museau: new T3.SphereGeometry(0.075, 12, 9),
      nez: new T3.SphereGeometry(0.026, 8, 6),
      oeil: new T3.SphereGeometry(0.042, 10, 8),
      pupille: new T3.SphereGeometry(0.024, 8, 6),
      reflet: new T3.SphereGeometry(0.011, 6, 5),
      oreille: new T3.ConeGeometry(0.085, 0.17, 4),
      oreilleIn: new T3.ConeGeometry(0.05, 0.11, 4),
      moustache: boite(0.16, 0.006, 0.006),
      queue: cyl(0.04, 0.05, 0.2, 8),
      queueBout: new T3.SphereGeometry(0.05, 8, 6),
      // Couvre-chefs : petit haut-de-forme, bandeau, nœud ; tenues : collier à grelot, foulard, étoile.
      chapeau: cyl(0.1, 0.11, 0.16, 14), bord: cyl(0.17, 0.17, 0.02, 16), ruban: cyl(0.112, 0.112, 0.035, 14),
      bandeau: new T3.TorusGeometry(0.19, 0.025, 6, 20),
      noeud: new T3.SphereGeometry(0.06, 8, 6),
      collier: new T3.TorusGeometry(0.13, 0.022, 6, 18), grelot: new T3.SphereGeometry(0.04, 8, 6),
      foulard: new T3.ConeGeometry(0.11, 0.16, 3),
      badge: new T3.IcosahedronGeometry(0.05, 0),
      etoile: new T3.IcosahedronGeometry(0.055, 0),
    };
  }
  var ECHELLE = 1.2;
  D.ECHELLE = ECHELLE;
  // Fourrures : roux, gris, noir de suie, crème ; ventre et museau plus clairs.
  var FOURRURES = [[0xf0a044, 0xfff0d8], [0xa3a8b4, 0xf2f2f6], [0x4a4652, 0xd8d4dc], [0xf1dcb6, 0xffffff]];
  D.chat = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.6; corps.position.y = -0.6;
    // Quatre matières par chat : la fourrure, le clair (ventre, museau), le maillot (couleur de l'équipe) et
    // l'accent lumineux (bandeau, foulard…) ; les yeux et le nez sont communs.
    var fourrure = A.matiere(0xf0a044, { bord: 0.45, teinteBord: 0xb9c8ff });
    var clair = A.matiere(0xfff0d8, { bord: 0.3, teinteBord: 0xb9c8ff });
    var maillot = A.matiere(0x3d8bff, { bord: 0.5, teinteBord: 0xffffff, emissive: 0x000000 });
    var accent = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var yeux = D.matYeux || (D.matYeux = new T3.MeshBasicMaterial({ color: 0xc8f26a }));
    var noir = D.matNoir || (D.matNoir = new T3.MeshBasicMaterial({ color: 0x14121a }));
    var blanc = D.matBlanc || (D.matBlanc = new T3.MeshBasicMaterial({ color: 0xffffff }));
    var rose = D.matRose || (D.matRose = A.matiere(0xff8fae, { bord: 0.2 }));
    var or = D.matOr || (D.matOr = A.matiere(0xffc94a, { bord: 0.6, teinteBord: 0xffffff, emissive: 0x3a2a00 }));
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], 0xffffff]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Bassin et jambes (pivot à la hanche).
    piece(corps, maillot, [[formes.bassin, M(0, 0.44, 0, 0, 0, 0, 1, 0.75, 0.9)]], true);
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.4, 0); corps.add(m);
      piece(m, fourrure, [[formes.cuisse, M(0, -0.18, 0)]], true);
      piece(m, clair, [[formes.patte, M(0, -0.37, 0.04, 0, 0, 0, 1, 0.6, 1.4)]], true);
      return m;
    }
    var jambeG = jambe(-0.1), jambeD = jambe(0.1);
    // Torse (pivot au bassin) : maillot, ventre clair ; tête au-dessus.
    var torse = new T3.Group(); torse.position.y = 0.44; corps.add(torse);
    piece(torse, maillot, [[formes.torse, M(0, 0.19, 0)], [formes.epaules, M(0, 0.37, 0, 0, 0, 0, 1, 0.5, 0.9)]], true);
    piece(torse, clair, [[formes.ventre, M(0, 0.17, 0.1, 0, 0, 0, 0.9, 1.3, 0.6)]]);
    var tete = new T3.Group(); tete.position.y = 0.55; torse.add(tete);
    piece(tete, fourrure, [[formes.tete, M(0, 0, 0, 0, 0, 0, 1.08, 0.95, 1)], [formes.oreille, M(-0.115, 0.18, -0.01, 0, PI / 4, 0.32)], [formes.oreille, M(0.115, 0.18, -0.01, 0, PI / 4, -0.32)]], true);
    piece(tete, clair, [[formes.joue, M(-0.055, -0.07, 0.13, 0, 0, 0, 1, 0.75, 0.8)], [formes.joue, M(0.055, -0.07, 0.13, 0, 0, 0, 1, 0.75, 0.8)], [formes.museau, M(0, -0.09, 0.15, 0, 0, 0, 1, 0.7, 0.7)]]);
    piece(tete, rose, [[formes.nez, M(0, -0.04, 0.215, 0, 0, 0, 1.3, 0.9, 1)], [formes.oreilleIn, M(-0.11, 0.17, 0.02, 0, PI / 4, 0.32)], [formes.oreilleIn, M(0.11, 0.17, 0.02, 0, PI / 4, -0.32)]]);
    piece(tete, yeux, [[formes.oeil, M(-0.08, 0.03, 0.176, 0, 0, 0, 1, 1.25, 0.8)], [formes.oeil, M(0.08, 0.03, 0.176, 0, 0, 0, 1, 1.25, 0.8)]]);
    piece(tete, noir, [[formes.pupille, M(-0.08, 0.03, 0.199, 0, 0, 0, 0.55, 1.5, 0.5)], [formes.pupille, M(0.08, 0.03, 0.199, 0, 0, 0, 0.55, 1.5, 0.5)]]);
    piece(tete, blanc, [[formes.reflet, M(-0.068, 0.06, 0.212)], [formes.reflet, M(0.092, 0.06, 0.212)],
      [formes.moustache, M(-0.13, -0.08, 0.18, 0, 0.3, 0.12)], [formes.moustache, M(-0.13, -0.11, 0.18, 0, 0.3, -0.08)],
      [formes.moustache, M(0.13, -0.08, 0.18, 0, -0.3, -0.12)], [formes.moustache, M(0.13, -0.11, 0.18, 0, -0.3, 0.08)]]);
    // Couvre-chefs (st & 3) : aucun, haut-de-forme, bandeau, nœud.
    var coiffes = [null,
      [[[formes.chapeau, M(0.03, 0.27, -0.02, 0, 0, -0.15)], [formes.bord, M(0.025, 0.19, -0.02, 0, 0, -0.15)]], noir, [[formes.ruban, M(0.03, 0.22, -0.02, 0, 0, -0.15)]]],
      [null, null, [[formes.bandeau, M(0, 0.07, 0, PI / 2 - 0.25, 0, 0, 1.08, 1, 1)]]],
      [null, null, [[formes.noeud, M(-0.05, 0.2, 0.02, 0, 0, 0, 1, 0.75, 0.6)], [formes.noeud, M(0.05, 0.2, 0.02, 0, 0, 0, 1, 0.75, 0.6)], [formes.nez, M(0, 0.2, 0.03, 0, 0, 0, 1.4)]]],
    ].map(function (l) {
      var c = new T3.Group();
      if (l) { if (l[0]) piece(c, l[1], l[0], true); if (l[2]) piece(c, accent, l[2]); }
      tete.add(c);
      return c;
    });
    // Tenues ((st >> 4) & 3) : rien, collier à grelot, foulard, étoile de cirque sur la poitrine.
    var tenues = [null,
      [[[formes.collier, M(0, 0.44, 0, PI / 2, 0, 0)], [formes.grelot, M(0, 0.39, 0.13)]], or],
      [[[formes.collier, M(0, 0.44, 0, PI / 2, 0, 0)], [formes.foulard, M(0, 0.36, 0.12, -0.3 + PI, 0, 0, 1, 1, 0.5)]], accent],
      [[[formes.badge, M(0.07, 0.3, 0.15, 0.3, 0.2, 0, 1, 1, 0.45)]], or],
    ].map(function (l) {
      var c = new T3.Group();
      if (l) piece(c, l[1], l[0]);
      torse.add(c);
      return c;
    });
    // Bras (pivot à l'épaule), pendus vers le bas.
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.34, 0); torse.add(m);
      piece(m, fourrure, [[formes.bras, M(0, -0.16, 0)]], true);
      piece(m, clair, [[formes.main, M(0, -0.34, 0)]], true);
      return m;
    }
    var brasG = bras(-0.21), brasD = bras(0.21);
    // Queue : quatre segments qui se courbent vers le haut, derrière le bassin.
    var queue = [], parent = new T3.Group(); parent.position.set(0, 0.4, -0.14); corps.add(parent);
    for (var s = 0; s < 4; s++) {
      var seg = new T3.Group();
      seg.position.y = s ? 0.18 : 0;
      seg.rotation.x = s ? 0.38 : -1.25;
      parent.add(seg);
      piece(seg, fourrure, [[formes.queue, M(0, 0.09, 0)]].concat(s === 3 ? [[formes.queueBout, M(0, 0.2, 0)]] : []), s < 2);
      queue.push(seg); parent = seg;
    }
    // Étoiles de la culbute, qui tournent au-dessus de la tête.
    var etoiles = new T3.Group(); etoiles.position.y = 1.85;
    var matEtoile = D.matEtoile || (D.matEtoile = new T3.MeshBasicMaterial({ color: 0xfff3a8 }));
    for (var e = 0; e < 4; e++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(e * PI / 2) * 0.26, 0, Math.sin(e * PI / 2) * 0.26));
    etoiles.visible = false; g.add(etoiles);
    // Traînée de la charge.
    var trainee = new T3.Group();
    var matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.6, 2.0), matTrainee, (t ? 0.14 : -0.14), 0.6 + t * 0.12, -1.0); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    // Ombre ronde (sans ombres portées), anneau (blanc pour moi) et lueur de l'équipe au sol.
    var ombre = maille(new T3.CircleGeometry(0.32, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.4, 0.5, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.7, 1.7), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, coiffes: coiffes, tenues: tenues, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD, queue: queue,
      fourrure: fourrure, clair: clair, maillot: maillot, accent: accent, etoiles: etoiles, trainee: trainee, matTrainee: matTrainee, ombre: ombre, anneau: anneau, lueur: lueur,
      phase: hash(Math.floor(Math.random() * 1000)) * 6, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1, bas: 0 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.maillot.color.setHex(couleur); p.maillot.emissive.setHex(A.melange(0x000000, couleur, 0.28));
      p.accent.color.setHex(A.melange(couleur, 0xffffff, 0.25));
      p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.tenues.forEach(function (c, i) { c.visible = i === ((st >> 4) & 3); });
      var f = FOURRURES[(st >> 2) & 3];
      p.fourrure.color.setHex(f[0]); p.clair.color.setHex(f[1]);
      // Un peu de lumière propre : sous la lune bleue, le crème virait au gris et le roux au brun.
      p.fourrure.emissive.setHex(A.melange(0x000000, f[0], 0.14)); p.clair.emissive.setHex(A.melange(0x000000, f[1], 0.26));
    }
  };

  // --- Aiguilles ----------------------------------------------------------------------------------------
  // Une place d'aiguille : groupe qui tourne autour du moyeu (son axe x suit l'aiguille, du centre vers le
  // bord). Ses formes sont faites pour 1 m de long et étirées le long de x quand la longueur change (début
  // de manche) : aucune forme ni matière n'est créée en pleine manche.
  var formesAig = null;
  D.aiguille = function () {
    if (!formesAig) {
      formesAig = {
        // Aiguille basse : barre de laiton à section ronde, filet clair sur le dessus.
        barreB: A.fusion([[cyl(0.13, 0.13, 1, 12), M(0.5, 0, 0, 0, 0, PI / 2), 0xffffff], [boite(1, 0.04, 0.09), M(0.5, 0.12, 0), 0xfff1c4]]),
        pointeB: A.fusion([[new T3.ConeGeometry(0.2, 0.42, 4), M(0.21, 0, 0, 0, 0, -PI / 2, 1, 1, 0.75), 0xffffff], [new T3.SphereGeometry(0.17, 12, 9), M(-0.05, 0, 0), 0xfff1c4]]),
        bagueB: A.fusion([[cyl(0.2, 0.2, 0.14, 14), M(0, 0, 0, 0, 0, PI / 2), 0xffffff], [new T3.TorusGeometry(0.2, 0.03, 6, 16), M(0.07, 0, 0, 0, PI / 2, 0), 0xfff1c4]]),
        // Aiguille haute : poutre bleue plate et cœur lumineux.
        barreH: A.fusion([[boite(1, 0.14, 0.22), M(0.5, 0, 0), 0xffffff], [boite(1, 0.05, 0.26), M(0.5, -0.08, 0), 0x9ab6ff]]),
        coeurH: boite(1, 0.05, 0.08).translate(0.5, 0, 0),
        pointeH: A.fusion([[new T3.ConeGeometry(0.22, 0.46, 4), M(0.23, 0, 0, PI / 4, 0, -PI / 2, 1, 1, 0.6), 0xffffff]]),
        plan: new T3.PlaneGeometry(1, 1),
      };
      formesAig.plan.translate(0.5, 0, 0);
    }
    var f = formesAig, g = new T3.Group();
    // Basse.
    var basse = new T3.Group(); basse.position.y = D.H_BASSE; g.add(basse);
    var matB = A.matiere(BASSE.metal, { vertexColors: true, bord: 0.7, teinteBord: 0xffe7a8, emissive: 0x2a1600 });
    var barreB = maille(f.barreB, matB); barreB.castShadow = true; basse.add(barreB);
    var pointeB = maille(f.pointeB, matB); pointeB.castShadow = true; basse.add(pointeB);
    var bagueB = maille(f.bagueB, matB); basse.add(bagueB);
    var lueurB = maille(f.plan, additif(BASSE.lueur, { map: A.halo(), opacity: 0.85 }), 0, 0.016 - D.H_BASSE, 0);
    lueurB.rotation.x = -PI / 2; basse.add(lueurB);
    // Haute.
    var haute = new T3.Group(); haute.position.y = D.H_HAUTE; g.add(haute);
    var matH = A.matiere(HAUTE.metal, { vertexColors: true, bord: 0.7, teinteBord: 0xbfeaff, emissive: 0x06122e });
    var barreH = maille(f.barreH, matH); haute.add(barreH);
    var coeurH = maille(f.coeurH, new T3.MeshBasicMaterial({ color: HAUTE.lueur }), 0, 0.075, 0); haute.add(coeurH);
    var pointeH = maille(f.pointeH, matH); haute.add(pointeH);
    var bagueH = maille(f.bagueB, matH); haute.add(bagueH);
    var tex = D.textureTirets().clone(); tex.needsUpdate = true; tex.wrapS = 1000; tex.wrapT = 1001;
    var tirets = maille(f.plan, additif(HAUTE.lueur, { map: tex, opacity: 0.95 }), 0, 0.018 - D.H_HAUTE, 0);
    tirets.rotation.x = -PI / 2; haute.add(tirets);
    var halo = maille(f.plan, additif(HAUTE.lueur, { map: A.halo(), opacity: 0.22 }), 0, 0.014 - D.H_HAUTE, 0);
    halo.rotation.x = -PI / 2; haute.add(halo);
    // Fantôme : l'aiguille qui va arriver, transparente, qui clignote.
    var fantome = new T3.Group(); g.add(fantome);
    var matF = additif(0xffffff, { opacity: 0.5 });
    var fBarre = maille(f.barreB, matF); fantome.add(fBarre);
    var fSol = maille(f.plan, additif(0xffffff, { map: A.halo(), opacity: 0.6 }), 0, 0.02, 0); fSol.rotation.x = -PI / 2; fantome.add(fSol);
    fantome.visible = false; g.visible = false;
    var a = { g: g, basse: basse, haute: haute, fantome: fantome, matF: matF, fSol: fSol, fBarre: fBarre, tex: tex,
      barreB: barreB, pointeB: pointeB, bagueB: bagueB, lueurB: lueurB, barreH: barreH, coeurH: coeurH, pointeH: pointeH, bagueH: bagueH, tirets: tirets, halo: halo, matB: matB, matH: matH,
      r0: -1, r1: -1 };
    return a;
  };
  // Longueur de l'aiguille : du rayon r0 au rayon r1 (m).
  D.etirer = function (a, r0, r1) {
    if (a.r0 === r0 && a.r1 === r1) return;
    a.r0 = r0; a.r1 = r1;
    var L = Math.max(0.2, r1 - r0 - 0.42);
    [a.barreB, a.barreH, a.coeurH, a.fBarre].forEach(function (m) { m.position.x = r0; m.scale.x = L; });
    a.coeurH.position.x = r0;
    a.pointeB.position.x = r0 + L; a.pointeH.position.x = r0 + L;
    a.bagueB.position.x = r0 + 0.05; a.bagueH.position.x = r0 + 0.05;
    a.lueurB.position.x = r0 - 0.1; a.lueurB.scale.set(L + 0.6, 1.25, 1);
    a.tirets.position.x = r0; a.tirets.scale.set(L + 0.25, 0.62, 1); a.tex.repeat.set(Math.round((L + 0.25) / 0.55), 1);
    a.halo.position.x = r0 - 0.1; a.halo.scale.set(L + 0.6, 1.1, 1);
    a.fSol.position.x = r0; a.fSol.scale.set(L + 0.25, 1.1, 1);
  };

  // --- Moyeu ----------------------------------------------------------------------------------------
  // Pilier de laiton au milieu (rayon MOYEU) : deux couronnes dentées qui tournent avec les aiguilles,
  // un dôme et une petite cloche. Les chevrons des demi-tours s'allument au sol autour de lui.
  function couronne(r, h, n, ep) {
    var l = [[cyl(r, r, h, 32), null, 0xffffff]];
    for (var i = 0; i < n; i++) { var a = i * PI * 2 / n; l.push([boite(ep, h * 0.9, ep * 0.9), M(Math.cos(a) * (r + ep * 0.35), 0, Math.sin(a) * (r + ep * 0.35), 0, -a, 0), 0xfff1c4]); }
    return A.fusion(l);
  }
  D.couronne = couronne;
  D.moyeu = function (rayon) {
    var g = new T3.Group();
    var laiton = A.matiere(0xc98f2e, { vertexColors: true, bord: 0.6, teinteBord: 0xffe2a0, emissive: 0x1a0e00 });
    var fonte = A.matiere(0x4f5896, { vertexColors: true, bord: 0.5, teinteBord: 0xb8c4ff, emissive: 0x0a0c22 });   // émail bleu nuit
    var socle = maille(A.fusion([
      [cyl(rayon * 0.96, rayon, 1.62, 32), M(0, 0.81, 0), 0xffffff],
      [cyl(rayon * 1.04, rayon * 1.06, 0.12, 32), M(0, 0.06, 0), 0x8d84b8],
      [cyl(rayon * 1.02, rayon * 1.02, 0.06, 32), M(0, 1.62, 0), 0x8d84b8],
    ]), fonte);
    socle.castShadow = true; socle.receiveShadow = true; g.add(socle);
    var basse = maille(couronne(rayon * 1.0, 0.18, 22, 0.16), laiton, 0, D.H_BASSE, 0); basse.castShadow = true; g.add(basse);
    var haute = maille(couronne(rayon * 0.98, 0.16, 22, 0.15), laiton, 0, D.H_HAUTE, 0); g.add(haute);
    var dome = maille(A.fusion([
      [new T3.SphereGeometry(rayon * 0.9, 24, 12, 0, PI * 2, 0, PI / 2), M(0, 1.64, 0, 0, 0, 0, 1, 0.42, 1), 0xffffff],
      [cyl(0.05, 0.05, 0.5, 8), M(0, 2.15, 0), 0xfff1c4],
    ]), laiton);
    dome.castShadow = true; g.add(dome);
    // Cloche (balance à chaque annonce).
    var cloche = new T3.Group(); cloche.position.y = 2.42; g.add(cloche);
    var corpsCloche = maille(A.fusion([
      [cyl(0.12, 0.32, 0.4, 18, false), M(0, -0.22, 0), 0xffffff],
      [new T3.SphereGeometry(0.12, 12, 8, 0, PI * 2, 0, PI / 2), M(0, -0.02, 0), 0xffffff],
      [new T3.TorusGeometry(0.31, 0.03, 6, 20), M(0, -0.42, 0, PI / 2, 0, 0), 0xfff1c4],
      [new T3.SphereGeometry(0.07, 8, 6), M(0, -0.48, 0), 0x8d84b8],
    ]), laiton);
    corpsCloche.castShadow = true; cloche.add(corpsCloche);
    var halo = maille(new T3.PlaneGeometry(2.6, 2.6), additif(0xffd36a, { map: A.halo(), opacity: 0 }), 0, 2.22, 0);
    g.add(halo);
    // Chevrons des demi-tours (un jeu par anneau ; mis à l'échelle de l'anneau).
    var chevrons = [];
    for (var r = 0; r < 2; r++) {
      // Couleur franche, mélange normal : en lumière additive, le blanc se perdait sur les cadrans clairs.
      var ch = maille(new T3.PlaneGeometry(2, 2), new T3.MeshBasicMaterial({ color: 0xd61f6f, map: textureChevrons(), transparent: true, opacity: 0, depthWrite: false }), 0, 0.03 + r * 0.004, 0);
      ch.rotation.x = -PI / 2; ch.visible = false; g.add(ch); chevrons.push(ch);
    }
    return { g: g, basse: basse, haute: haute, cloche: cloche, halo: halo, chevrons: chevrons };
  };

  // --- Rebord, tour et couronne (une fois par taille de cadran) -----------------------------------------------
  var PIERRE = 0x8c88a8;
  D.plateau = function (rd) {
    var g = new T3.Group(), E = 2.0, L = [], lum = [], i;
    // Rebord : anneau de pierre un peu surélevé, filet de laiton sur le bord du cadran, corniche extérieure.
    var dessus = new T3.RingGeometry(rd, rd + E, 96, 1); dessus.rotateX(-PI / 2);
    L.push([dessus, M(0, 0.2, 0), 0xffffff]);
    L.push([cyl(rd, rd, 0.2, 96, true), M(0, 0.1, 0), 0xb8b2d6]);
    L.push([cyl(rd + E + 0.15, rd + E, 0.42, 96, true), M(0, -0.01, 0), 0xa29cc4]);
    L.push([cyl(rd + E + 0.15, rd + E + 0.15, 0.08, 96), M(0, -0.24, 0), 0x77729a]);
    // Pilastres de la balustrade (petits blocs autour du bord extérieur).
    var n = Math.round((rd + E) * 4.2);
    for (i = 0; i < n; i++) { var a = i * PI * 2 / n, rr = rd + E - 0.16; L.push([boite(0.22, 0.34, 0.22), M(Math.cos(a) * rr, 0.37, Math.sin(a) * rr, 0, -a, 0), 0xd2cde8]); }
    L.push([new T3.TorusGeometry(rd + E - 0.16, 0.07, 6, 96), M(0, 0.55, 0, PI / 2, 0, 0), 0xe4dff5]);
    var pierre = maille(A.fusion(L), A.matiere(PIERRE, { vertexColors: true, bord: 0.35, teinteBord: 0xc9d4ff }));
    pierre.receiveShadow = true; pierre.castShadow = A.qualite > 1; g.add(pierre);
    // Filet de laiton qui entoure le cadran.
    var filet = maille(new T3.TorusGeometry(rd, 0.09, 8, 120), A.matiere(0xd6a03c, { bord: 0.7, teinteBord: 0xffe7a8, emissive: 0x2a1700 }), 0, 0.12, 0);
    filet.rotation.x = PI / 2; g.add(filet);
    // Tour sous le cadran : mur aux fenêtres en arcades, et sa corniche.
    var haut = 96, tour = cyl(rd + E + 0.05, rd + E + 0.6, haut, 48, true), u = tour.attributes.uv, tour2 = 2 * PI * (rd + E) / 5;
    for (i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.round(tour2), u.getY(i) * haut / 5);
    g.add(maille(A.fusion([[tour, M(0, -0.3 - haut / 2, 0), 0x9aa0c8]], { uv: true }), matFenetres()));
    // Lanternes sur le rebord (posées entre les places des spectateurs).
    var nl = rd > 8 ? 16 : 12, lampes = [];
    for (i = 0; i < nl; i++) {
      var b = (i + 0.5) * PI * 2 / nl, x = Math.cos(b) * (rd + E - 0.16), z = Math.sin(b) * (rd + E - 0.16);
      lum.push([cyl(0.04, 0.05, 0.6, 6), M(x, 0.84, z), 0x2a2640]);
      lampes.push([x, 1.2, z]);
    }
    g.add(maille(A.fusion(lum), A.matiere(0x2a2640, { vertexColors: true, bord: 0.3 })));
    var boules = new T3.InstancedMesh(new T3.SphereGeometry(0.11, 10, 8), new T3.MeshBasicMaterial({ color: 0xffffff }), lampes.length);
    var halos = new T3.InstancedMesh(new T3.PlaneGeometry(1.6, 1.6), additif(0xffffff, { map: A.halo(), opacity: 0.55 }), lampes.length);
    var tache = [];
    lampes.forEach(function (p, k) {
      boules.setMatrixAt(k, M(p[0], p[1], p[2]));
      halos.setMatrixAt(k, M(p[0], p[1], p[2], -PI / 2, 0, 0, 1, 1, 1));
      tache.push([new T3.PlaneGeometry(1, 1), M(p[0] * 0.97, 0.215, p[2] * 0.97, -PI / 2, 0, 0, 2.6, 2.6, 1), 0xffffff]);
    });
    g.add(boules); g.add(halos);
    // Taches de lumière des lanternes sur le rebord.
    var taches = maille(A.fusion(tache, { uv: true }), additif(0xffffff, { map: A.halo(), opacity: 0.35, vertexColors: true }));
    g.add(taches);
    // Couronne dentée qui fait le tour du cadran, sous la corniche (on la voit tourner depuis le dessus).
    var crown = maille(couronne(rd + E + 0.35, 0.3, Math.round((rd + E) * 7), 0.34), A.matiere(0xb07a2a, { vertexColors: true, bord: 0.6, teinteBord: 0xffd98a, emissive: 0x1a0e00 }), 0, -0.55, 0);
    g.add(crown);
    return { groupe: g, boules: boules, halos: halos, taches: taches, crown: crown, rd: rd };
  };
  // Séparation des deux anneaux (cadrans à deux anneaux) : sillon de laiton et teinte de l'anneau extérieur.
  D.separation = function (rm, rd) {
    var g = new T3.Group();
    var sillon = maille(new T3.RingGeometry(rm - 0.07, rm + 0.07, 96, 1), new T3.MeshBasicMaterial({ color: 0x5a3a12, transparent: true, opacity: 0.85, depthWrite: false }), 0, 0.006, 0);
    sillon.rotation.x = -PI / 2; g.add(sillon);
    var filet = maille(new T3.TorusGeometry(rm, 0.035, 6, 120), A.matiere(0xd6a03c, { bord: 0.6, teinteBord: 0xffe7a8 }), 0, 0.02, 0);
    filet.rotation.x = PI / 2; g.add(filet);
    var exterieur = maille(new T3.RingGeometry(rm + 0.07, rd, 96, 1), new T3.MeshBasicMaterial({ color: 0x3a2f7a, transparent: true, opacity: 0.1, depthWrite: false }), 0, 0.004, 0);
    exterieur.rotation.x = -PI / 2; g.add(exterieur);
    return g;
  };

  // --- Grande roue dentée (décor) --------------------------------------------------------------------------
  D.engrenage = function (r, dents) {
    var l = [[cyl(r, r, 0.3, 40), null, 0xffffff], [cyl(r * 0.22, r * 0.22, 0.5, 20), null, 0xfff1c4]];
    for (var i = 0; i < dents; i++) { var a = i * PI * 2 / dents; l.push([boite(0.34, 0.28, 0.3), M(Math.cos(a) * (r + 0.12), 0, Math.sin(a) * (r + 0.12), 0, -a, 0), 0xffffff]); }
    for (i = 0; i < 5; i++) { var b = i * PI * 2 / 5; l.push([boite(r * 0.7, 0.34, 0.16), M(Math.cos(b) * r * 0.48, 0.02, Math.sin(b) * r * 0.48, 0, -b, 0), 0xfff1c4]); }
    var m = maille(A.fusion(l), A.matiere(0xa8742c, { vertexColors: true, bord: 0.6, teinteBord: 0xffd98a, emissive: 0x140a00 }));
    return m;
  };

  // --- La ville en bas, le ciel et la lune ------------------------------------------------------------------
  // Immeubles autour de la tour, bien plus bas que le cadran ; rues éclairées (points de lumière) ; ciel
  // étoilé, grande lune et son halo. R : rayon du plus grand cadran avec son rebord.
  D.ville = function (R) {
    var g = new T3.Group(), liste = [], i;
    var SOL = -88;
    for (var gx = -11; gx <= 11; gx++) for (var gz = -11; gz <= 11; gz++) {
      var cx = gx * 13 + (hash(gx * 31 + gz * 7) - 0.5) * 5, cz = gz * 13 + (hash(gx * 13 + gz * 17 + 1) - 0.5) * 5;
      var d = Math.sqrt(cx * cx + cz * cz);
      if (d < R + 20 || d > 150 || hash(gx * 53 + gz * 29 + 7) < 0.22) continue;   // quelques trous : places, parcs
      var h0 = hash(gx * 101 + gz * 37 + 5), loin = Math.min(1, Math.max(0, (d - R - 14) / 70));
      var haut = SOL + 10 + h0 * 18 + loin * 26 * hash(gx * 3 + gz * 11);
      var w = 4.5 + hash(gx * 7 + gz) * 4.5, p = 4.5 + hash(gx + gz * 9) * 4.5, H = haut - SOL + 2;
      liste.push([uvBoite(boite(w, H, p), w, H, p), M(cx, haut - H / 2, cz), A.melange(0x9aa0c8, 0xffffff, hash(gx * 5 + gz * 3) * 0.4)]);
    }
    // Fenêtres un peu moins vives que celles de la tour : la ville reste au fond.
    g.add(maille(A.fusion(liste, { uv: true }), new T3.MeshLambertMaterial({ color: 0x1c1a2c, map: textureFenetres(), emissive: 0xffffff, emissiveMap: textureFenetres(), emissiveIntensity: 0.8, vertexColors: true })));
    // Sol de la ville (sombre) et réverbères des rues : des milliers de petits points chauds.
    var sol = maille(new T3.PlaneGeometry(420, 420), new T3.MeshBasicMaterial({ color: 0x120e22 }), 0, SOL, 0);
    sol.rotation.x = -PI / 2; g.add(sol);
    var pos = [], col = [], c = new T3.Color();
    for (var ligne = -12; ligne <= 12; ligne++) {
      for (var t = -150; t <= 150; t += 3.2) {
        for (var sens = 0; sens < 2; sens++) {
          var x = sens ? ligne * 13 + 6.5 : t, z = sens ? t : ligne * 13 + 6.5;
          var dd = Math.sqrt(x * x + z * z);
          if (dd < R + 6 || dd > 165) continue;
          pos.push(x, SOL + 0.6, z);
          c.setHex([0xffc46a, 0xffe2a8, 0xff9a4a, 0xbfe0ff][Math.floor(hash(Math.round(x * 3 + z * 7)) * 4)]);
          col.push(c.r, c.g, c.b);
        }
      }
    }
    var geoR = new T3.BufferGeometry();
    geoR.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    geoR.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    var rues = new T3.Points(geoR, new T3.PointsMaterial({ size: 2.4, map: A.halo(), vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, opacity: 0.9, fog: false }));
    g.add(rues);
    // Étoiles.
    var st = [];
    for (i = 0; i < 420; i++) {
      var th = hash(i * 7 + 1) * PI * 2, ph = 0.08 + hash(i * 13 + 2) * 1.3, rr = 280;
      st.push(Math.cos(th) * Math.cos(ph) * rr, Math.sin(ph) * rr, Math.sin(th) * Math.cos(ph) * rr);
    }
    var geoE = new T3.BufferGeometry(); geoE.setAttribute('position', new T3.Float32BufferAttribute(st, 3));
    var etoiles = new T3.Points(geoE, new T3.PointsMaterial({ size: 2.2, map: A.halo(), color: 0xe8ecff, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, fog: false }));
    g.add(etoiles);
    // Lune : disque clair, mers plus sombres peintes, grand halo.
    var texLune = A.toile(256, function (cx2, n) {
      var gr = cx2.createRadialGradient(n * 0.42, n * 0.4, 0, n / 2, n / 2, n / 2);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.85, '#e8ecff'); gr.addColorStop(1, '#c8d0f0');
      cx2.fillStyle = gr; cx2.beginPath(); cx2.arc(n / 2, n / 2, n / 2 - 1, 0, PI * 2); cx2.fill();
      cx2.fillStyle = 'rgba(150,160,200,0.35)';
      [[0.38, 0.42, 0.12], [0.6, 0.35, 0.08], [0.55, 0.62, 0.14], [0.3, 0.66, 0.06]].forEach(function (m) { cx2.beginPath(); cx2.arc(m[0] * n, m[1] * n, m[2] * n, 0, PI * 2); cx2.fill(); });
    });
    var lune = new T3.Group(); lune.position.set(-110, 95, -170); g.add(lune);
    var disque = maille(new T3.PlaneGeometry(26, 26), new T3.MeshBasicMaterial({ map: texLune, transparent: true, fog: false, depthWrite: false }));
    var halo = maille(new T3.PlaneGeometry(120, 120), additif(0xb8c8ff, { map: A.halo(), opacity: 0.5, fog: false }));
    lune.add(halo); lune.add(disque);
    lune.lookAt(0, 0, 0);
    return {
      groupe: g, lune: lune, rues: rues,
      maj: function (t) { etoiles.material.opacity = 0.75 + 0.25 * Math.sin(t * 1.3); },
    };
  };
})();
