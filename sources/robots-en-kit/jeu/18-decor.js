/*
 * 18-decor (Robots en Kit) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - geoPiece(s) : les dix sortes de pièces (forme et couleur reprises des images de la commande, 16-pieces) ;
 *  - mecano()    : un petit mécanicien inventé (casque rond, lunettes lumineuses, salopette à la couleur de
 *                  son équipe), articulé pour courir, porter une pièce, charger et culbuter ;
 *  - atelier(e)  : l'atelier d'une manche (sol, barrière, étagères et bacs, établis et leurs robots en
 *                  construction, obstacles de la carte, flaques de lumière) ;
 *  - hangar(R)   : le grand hangar de nuit autour (robots géants à moitié montés, soudeurs, projecteurs,
 *                  chariots, robots de livraison, grands rayonnages, verrières sur le ciel étoilé).
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le sol est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  // r1 : rayon du haut, r2 : rayon du bas ; ouvert : sans couvercles.
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function sphere(r, a, b) { return new T3.SphereGeometry(r, a || 12, b || 8); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  // Place l'instance k d'une InstancedMesh sans rien créer (appelé à chaque image).
  var tmpO = new T3.Object3D();
  D.placer = function (im, k, x, y, z, rx, ry, rz, sx, sy, sz) {
    tmpO.position.set(x, y, z); tmpO.rotation.set(rx || 0, ry || 0, rz || 0);
    tmpO.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
    tmpO.updateMatrix(); im.setMatrixAt(k, tmpO.matrix);
  };
  function sombre(c, f) { return A.melange(c, 0x000000, f); }
  function clair(c, f) { return A.melange(c, 0xffffff, f); }

  // Couleurs de chaque atelier : lampes (lumière chaude ou froide) et néons des bords.
  var PALETTES = {
    allees: [0xffc27a, 0x39d5ff], carrousel: [0xffd7a0, 0xff6fcf], chantier: [0xffd27a, 0xff8a2a], ilots: [0xd6fff0, 0x3fe08a],
    couloirs: [0xc6ccff, 0xff8a2a], etoile: [0xe6d4ff, 0xa463f2], damier: [0xcff6ff, 0xffc533], portique: [0xffe0b0, 0xff4f5e],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.allees; };

  // --- Textures peintes par le code ------------------------------------------------------------------
  // Sol de l'atelier : dalles de béton lissé, joints, taches d'huile, plaques boulonnées (4 m de côté).
  var texSol = null;
  function textureSol() {
    if (texSol) return texSol;
    texSol = A.toile(512, function (c, n) {
      c.fillStyle = '#4a5062'; c.fillRect(0, 0, n, n);
      var d = n / 2, i, j;
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
        var h = hash(i * 7 + j * 31 + 5), v = 70 + Math.floor(h * 14);
        c.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 16) + ')';
        c.fillRect(i * d + 3, j * d + 3, d - 6, d - 6);
        // Grain du béton.
        for (var g = 0; g < 260; g++) {
          var gx = i * d + hash(i * 97 + j * 13 + g * 3) * d, gy = j * d + hash(i * 41 + j * 77 + g * 5) * d, l = 55 + Math.floor(hash(g + i * 3 + j) * 50);
          c.fillStyle = 'rgba(' + l + ',' + (l + 4) + ',' + (l + 14) + ',0.5)'; c.fillRect(gx, gy, 2, 2);
        }
      }
      // Taches d'huile et traces de roues.
      for (i = 0; i < 5; i++) {
        var fx = hash(i * 19 + 2) * n, fy = hash(i * 23 + 9) * n, fr = n * (0.04 + hash(i * 5 + 1) * 0.07);
        var gr = c.createRadialGradient(fx, fy, 0, fx, fy, fr);
        gr.addColorStop(0, 'rgba(20,22,34,0.45)'); gr.addColorStop(1, 'rgba(20,22,34,0)');
        c.fillStyle = gr; c.beginPath(); c.ellipse(fx, fy, fr, fr * 0.7, hash(i) * 3, 0, PI * 2); c.fill();
      }
      c.strokeStyle = 'rgba(30,32,44,0.35)'; c.lineWidth = 6;
      for (i = 0; i < 2; i++) { c.beginPath(); c.moveTo(0, n * (0.2 + i * 0.07)); c.bezierCurveTo(n * 0.4, n * (0.1 + i * 0.07), n * 0.6, n * (0.5 + i * 0.07), n, n * (0.35 + i * 0.07)); c.stroke(); }
      // Joints.
      c.strokeStyle = '#2a2e3a'; c.lineWidth = 5;
      for (i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(i * d, 0); c.lineTo(i * d, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d); c.lineTo(n, i * d); c.stroke(); }
      // Plaque d'acier boulonnée.
      c.fillStyle = '#6d7488'; c.fillRect(d * 0.62, d * 1.18, d * 0.5, d * 0.36);
      c.strokeStyle = '#3c4152'; c.lineWidth = 3; c.strokeRect(d * 0.62, d * 1.18, d * 0.5, d * 0.36);
      c.fillStyle = '#9aa2b8';
      [[0.66, 1.22], [1.08, 1.22], [0.66, 1.5], [1.08, 1.5]].forEach(function (p) { c.beginPath(); c.arc(d * p[0], d * p[1], 4, 0, PI * 2); c.fill(); });
    });
    texSol.wrapS = texSol.wrapT = 1000;
    return texSol;
  }
  // Murs du hangar : panneaux d'acier, grandes verrières sur la nuit étoilée (8 m × 8 m). Le coin (0, 0) reste
  // sombre : les faces du dessus y prennent leur couleur.
  var texMur = null;
  function textureMur() {
    if (texMur) return texMur;
    texMur = A.toile(512, function (c, n) {
      c.fillStyle = '#0c0e18'; c.fillRect(0, 0, n, n);
      // Bas du mur : panneaux faiblement éclairés.
      for (var i = 0; i < 4; i++) { c.fillStyle = 'rgb(' + (24 + i % 2 * 4) + ',27,40)'; c.fillRect(i * n / 4 + 3, n * 0.7, n / 4 - 6, n * 0.3 - 3); }
      // Verrière : ciel de nuit, étoiles, montants.
      var gr = c.createLinearGradient(0, n * 0.05, 0, n * 0.66);
      gr.addColorStop(0, '#2a2d6e'); gr.addColorStop(1, '#5d3f8a');
      c.fillStyle = gr; c.fillRect(n * 0.04, n * 0.06, n * 0.92, n * 0.58);
      for (var s = 0; s < 90; s++) {
        var x = n * (0.05 + hash(s * 3 + 1) * 0.9), y = n * (0.07 + hash(s * 7 + 2) * 0.55), r = hash(s * 11) > 0.85 ? 2.4 : 1.3;
        c.fillStyle = 'rgba(255,255,255,' + (0.5 + hash(s) * 0.5).toFixed(2) + ')'; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill();
      }
      c.fillStyle = '#0c0e18';
      for (i = 1; i < 4; i++) c.fillRect(n * (0.04 + 0.23 * i) - 4, n * 0.06, 8, n * 0.58);
      c.fillRect(n * 0.04, n * 0.34, n * 0.92, 6);
      c.fillStyle = '#000'; c.fillRect(0, 0, 8, 8);
    });
    texMur.wrapS = texMur.wrapT = 1000;
    return texMur;
  }
  // Uv d'une boîte à l'échelle de la texture des murs (8 m) ; le dessus et le dessous prennent le coin sombre.
  function uvBoite(geo, l, h, p) {
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4), su, sv;
      if (face === 2 || face === 3) { u.setXY(i, 0.005, 0.995); continue; }
      if (face < 2) { su = p / 8; sv = h / 8; } else { su = l / 8; sv = h / 8; }
      u.setXY(i, u.getX(i) * su, u.getY(i) * sv);
    }
    return geo;
  }
  function uvNoir(geo) { var u = geo.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, 0.005, 0.995); return geo; }
  function degradeVertical(geo, haut) {
    var p = geo.attributes.position, col = [];
    for (var i = 0; i < p.count; i++) { var f = Math.max(0, Math.min(1, p.getY(i) / haut + 0.5)); var v = Math.pow(1 - f, 1.6); col.push(v, v, v); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }
  D.degradeVertical = degradeVertical;

  // --- Pièces ------------------------------------------------------------------------------------------
  // Chaque pièce tient dans un cube d'environ 0,5 m centré sur l'origine, sa « face » vers +z (comme son image).
  var GRIS = 0xb8bfcc, ACIER = 0x7d8596;
  var PIECES3D = null;
  function fabriquerPieces() {
    var C = F.pieces.COULEURS, l = [];
    function rx(x, y, z) { return M(x, y, z, PI / 2, 0, 0); }      // cylindre couché, axe vers +z
    // Roue.
    l.push([[new T3.TorusGeometry(0.19, 0.075, 10, 28), null, C[0]], [cyl(0.125, 0.125, 0.12, 18), rx(0, 0, 0), 0x5a2f0e],
      [cyl(0.075, 0.075, 0.16, 14), rx(0, 0, 0), clair(C[0], 0.35)], [cyl(0.03, 0.03, 0.2, 8), rx(0, 0, 0), 0x3a2008]]);
    // Bras : épaule, bras, avant-bras, coude, pince.
    l.push([[sphere(0.085), M(-0.17, -0.14, 0), sombre(C[1], 0.35)], [boite(0.3, 0.11, 0.11), M(-0.03, -0.14, 0), C[1]],
      [boite(0.11, 0.3, 0.11), M(0.11, 0.0, 0), C[1]], [sphere(0.075), M(0.11, -0.14, 0), sombre(C[1], 0.35)],
      [new T3.ConeGeometry(0.035, 0.14, 8), M(0.07, 0.2, 0, 0, 0, 0.35), GRIS], [new T3.ConeGeometry(0.035, 0.14, 8), M(0.15, 0.2, 0, 0, 0, -0.35), GRIS]]);
    // Tête : boîte blanche, yeux sombres, grille, oreilles.
    l.push([[boite(0.4, 0.33, 0.3), null, C[2]], [sphere(0.055), M(-0.09, 0.03, 0.14, 0, 0, 0, 1, 1, 0.55), 0x24283a], [sphere(0.055), M(0.09, 0.03, 0.14, 0, 0, 0, 1, 1, 0.55), 0x24283a],
      [sphere(0.02), M(-0.08, 0.045, 0.172), 0x7fd8ff], [sphere(0.02), M(0.1, 0.045, 0.172), 0x7fd8ff], [boite(0.16, 0.035, 0.02), M(0, -0.09, 0.152), 0x8d95a8],
      [cyl(0.06, 0.06, 0.06, 12), M(-0.22, 0, 0, 0, 0, PI / 2), GRIS], [cyl(0.06, 0.06, 0.06, 12), M(0.22, 0, 0, 0, 0, PI / 2), GRIS]]);
    // Antenne : socle, tige, boule.
    l.push([[cyl(0.15, 0.17, 0.08, 16), M(0, -0.2, 0), C[3]], [cyl(0.022, 0.022, 0.34, 8), M(0, -0.02, 0), GRIS], [sphere(0.095, 14, 10), M(0, 0.17, 0), C[3]],
      [sphere(0.03), M(-0.03, 0.2, 0.07), 0xffc2c8]]);
    // Ressort : spires empilées.
    var spires = [];
    for (var i = 0; i < 5; i++) spires.push([new T3.TorusGeometry(0.14, 0.03, 8, 22), M(0, -0.2 + i * 0.1, 0, PI / 2 - 0.15, 0, 0), C[4]]);
    l.push(spires);
    // Hélice : moyeu et trois pales.
    var pales = [[sphere(0.07), null, 0x17607a], [cyl(0.025, 0.025, 0.1, 8), rx(0, 0, 0.04), GRIS]];
    for (i = 0; i < 3; i++) { var a = PI / 2 + i * PI * 2 / 3; pales.push([sphere(0.5, 12, 8), M(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0, 0.25, 0, a - PI / 2, 0.08, 0.15, 0.02), C[5]]); }
    l.push(pales);
    // Chenille : bande, deux tambours, galets.
    l.push([[boite(0.3, 0.22, 0.16), null, C[6]], [cyl(0.11, 0.11, 0.16, 16), rx(-0.15, 0, 0), C[6]], [cyl(0.11, 0.11, 0.16, 16), rx(0.15, 0, 0), C[6]],
      [cyl(0.05, 0.05, 0.18, 10), rx(-0.15, 0, 0), GRIS], [cyl(0.05, 0.05, 0.18, 10), rx(0, 0, 0), GRIS], [cyl(0.05, 0.05, 0.18, 10), rx(0.15, 0, 0), GRIS],
      [boite(0.36, 0.05, 0.17), M(0, 0.115, 0), sombre(C[6], 0.3)], [boite(0.36, 0.05, 0.17), M(0, -0.115, 0), sombre(C[6], 0.3)]]);
    // Œil : globe, blanc, pupille, reflet.
    l.push([[sphere(0.2, 18, 12), null, C[7]], [sphere(0.14, 16, 10), M(0, 0, 0.12, 0, 0, 0, 1, 1, 0.5), 0xffffff],
      [sphere(0.07, 12, 8), M(0.02, 0, 0.18, 0, 0, 0, 1, 1, 0.45), 0x1a1030], [sphere(0.025), M(-0.02, 0.035, 0.205), 0xffffff]]);
    // Engrenage : disque, huit dents, trou.
    var dents = [[cyl(0.17, 0.17, 0.1, 24), rx(0, 0, 0), C[8]], [cyl(0.06, 0.06, 0.12, 14), rx(0, 0, 0), 0x6b4a00]];
    for (i = 0; i < 8; i++) { var b = i * PI / 4; dents.push([boite(0.08, 0.07, 0.1), M(Math.cos(b) * 0.2, Math.sin(b) * 0.2, 0, 0, 0, b), C[8]]); }
    l.push(dents);
    // Pile : corps, bague, borne, éclair.
    l.push([[cyl(0.13, 0.13, 0.36, 18), M(0, -0.03, 0), C[9]], [cyl(0.133, 0.133, 0.07, 18), M(0, 0.12, 0), 0x1e8a50],
      [cyl(0.05, 0.05, 0.06, 12), M(0, 0.18, 0), GRIS], [boite(0.04, 0.12, 0.02), M(0.012, 0.0, 0.13, 0, 0, -0.5), 0xf2ffe0], [boite(0.04, 0.12, 0.02), M(-0.012, -0.09, 0.13, 0, 0, -0.5), 0xf2ffe0]]);
    PIECES3D = l.map(function (x) { return A.fusion(x); });
  }
  D.geoPiece = function (s) { if (!PIECES3D) fabriquerPieces(); return PIECES3D[s]; };
  var matPiece = null;
  // Les pièces brillent un peu dans la nuit (bord éclairé, teinte relevée) : on les reconnaît de loin.
  D.matPiece = function () { return matPiece || (matPiece = A.matiere(0xffffff, { vertexColors: true, bord: 0.9, teinteBord: 0xffffff, emissive: 0x2a2a2a })); };

  // --- Mécanicien ------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      bassin: cyl(0.18, 0.16, 0.2, 14),
      torse: cyl(0.21, 0.18, 0.5, 14),
      epaules: new T3.SphereGeometry(0.215, 14, 8, 0, PI * 2, 0, PI / 2),
      bavette: boite(0.26, 0.2, 0.06),
      bretelle: boite(0.05, 0.42, 0.42),
      poche: boite(0.12, 0.09, 0.03),
      ceinture: cyl(0.195, 0.195, 0.07, 14),
      outil: boite(0.04, 0.14, 0.04),
      col: cyl(0.12, 0.14, 0.07, 14),
      tete: new T3.SphereGeometry(0.19, 18, 14),
      lunettes: cyl(0.192, 0.192, 0.07, 20, true),
      verre: cyl(0.06, 0.06, 0.03, 14),
      casque: new T3.SphereGeometry(0.205, 16, 10, 0, PI * 2, 0, PI * 0.5),
      bordCasque: cyl(0.25, 0.25, 0.025, 20),
      creteCasque: boite(0.04, 0.05, 0.36),
      casquette: new T3.SphereGeometry(0.198, 16, 10, 0, PI * 2, 0, PI * 0.45),
      visiere: boite(0.2, 0.022, 0.15),
      bandeau: cyl(0.197, 0.197, 0.05, 20, true),
      lampe: cyl(0.045, 0.05, 0.06, 12),
      masque: boite(0.3, 0.08, 0.24),
      bras: cyl(0.065, 0.058, 0.48, 10),
      manche: cyl(0.075, 0.07, 0.18, 10),
      gant: new T3.SphereGeometry(0.075, 10, 8),
      jambe: cyl(0.09, 0.08, 0.5, 10),
      botte: boite(0.15, 0.14, 0.28),
      etoile: new T3.IcosahedronGeometry(0.055, 0),
    };
  }
  var ECHELLE = 1.2;
  D.ECHELLE = ECHELLE;
  // Teintes du casque (blanc, jaune, menthe, orange) et des lunettes, selon la tenue.
  var CASQUES = [0xf2f3f7, 0xffd34a, 0x9fe3c8, 0xffa25a];
  var VERRES = [0x7fe8ff, 0xffe17f, 0xb6ff9a, 0xff9fe0];
  D.mecano = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    // Un peu plus grand que nature : on le lit mieux de loin (sa place dans l'atelier reste celle de la simulation).
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.75; corps.position.y = -0.75;
    // Matières : la salopette (couleur de l'équipe ; poches, bretelles en clair par les sommets), le sombre
    // (gants, bottes, ceinture), le casque (teinte de la tenue), et la lumière (lunettes, lampe).
    var combi = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.45, teinteBord: 0xffffff });
    var fonce = A.matiere(0x2a2e3a, { vertexColors: true, bord: 0.3, teinteBord: 0x8090c0 });
    var casque = A.matiere(0xf2f3f7, { vertexColors: true, bord: 0.5, teinteBord: 0xffffff });
    var verre = new T3.MeshBasicMaterial({ color: 0x7fe8ff });
    var CLAIR = 0xffffff;
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? CLAIR : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Tronc : bassin, torse qui se penche (pivot aux hanches), bavette et bretelles, ceinture à outils.
    piece(corps, combi, [[formes.bassin, M(0, 0.66, 0)]], true);
    piece(corps, fonce, [[formes.ceinture, M(0, 0.74, 0)], [formes.outil, M(0.13, 0.66, 0.13, 0, 0, 0.2), 0xb0b8c8], [formes.outil, M(-0.15, 0.66, 0.1, 0, 0, -0.15), 0xd0a050]], true);
    var torse = new T3.Group(); torse.position.y = 0.74; corps.add(torse);
    piece(torse, combi, [[formes.torse, M(0, 0.25, 0)], [formes.epaules, M(0, 0.48, 0, 0, 0, 0, 1, 0.45, 0.85)],
      [formes.bavette, M(0, 0.24, 0.17), 0xdfe3ea], [formes.poche, M(0, 0.24, 0.2), 0xffffff],
      [formes.bretelle, M(0.1, 0.33, 0, 0, 0, 0, 1, 1, 0.97), 0xe7ebf2], [formes.bretelle, M(-0.1, 0.33, 0, 0, 0, 0, 1, 1, 0.97), 0xe7ebf2]], true);
    piece(torse, fonce, [[formes.col, M(0, 0.53, 0), 0x3a3f50]], true);
    // Tête : casque rond, bande des lunettes, deux verres lumineux ; couvre-chefs (un seul visible, selon la tenue).
    var tete = new T3.Group(); tete.position.y = 0.72; torse.add(tete);
    piece(tete, casque, [[formes.tete, M(0, 0.02, 0)]], true);
    piece(tete, fonce, [[formes.lunettes, M(0, 0.05, 0), 0x22252e]]);
    piece(tete, verre, [[formes.verre, M(-0.075, 0.05, 0.17, PI / 2, 0, 0)], [formes.verre, M(0.075, 0.05, 0.17, PI / 2, 0, 0)]]);
    var coiffes = [
      // Casque de chantier.
      [[[formes.casque, M(0, 0.07, 0)], [formes.bordCasque, M(0, 0.075, 0.02)], [formes.creteCasque, M(0, 0.27, 0)]], 0xffffff],
      // Casquette.
      [[[formes.casquette, M(0, 0.08, 0)], [formes.visiere, M(0, 0.1, 0.2, 0.1, 0, 0)]], 0xffffff],
      // Bandeau et lampe frontale.
      [[[formes.bandeau, M(0, 0.14, 0)], [formes.lampe, M(0, 0.15, 0.2, PI / 2, 0, 0), 0x40444f]], 0xffffff],
      // Masque de soudeur relevé.
      [[[formes.masque, M(0, 0.23, -0.02, -0.35, 0, 0), 0x4a5060], [formes.bandeau, M(0, 0.12, 0), 0x2a2e3a]], 0xffffff],
    ].map(function (l, i) {
      var c = new T3.Group();
      // Couleur de l'équipe sur le couvre-chef (casque, casquette) ; sombre pour le bandeau et le masque.
      piece(c, i < 2 ? combi : fonce, l[0], true);
      if (i === 2) piece(c, verre, [[cyl(0.035, 0.035, 0.02, 10), M(0, 0.15, 0.232, PI / 2, 0, 0)]]);
      tete.add(c);
      return c;
    });
    // Bras (pivot à l'épaule) et jambes (pivot à la hanche), pendus vers le bas.
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.45, 0); torse.add(m);
      piece(m, combi, [[formes.manche, M(0, -0.08, 0)]], true);
      piece(m, casque, [[formes.bras, M(0, -0.26, 0)]], true);
      piece(m, fonce, [[formes.gant, M(0, -0.52, 0), 0x3a3f50]], true);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.62, 0); corps.add(m);
      piece(m, combi, [[formes.jambe, M(0, -0.26, 0)]], true);
      piece(m, fonce, [[formes.botte, M(0, -0.55, 0.04), 0x3a3f50]], true);
      return m;
    }
    var brasG = bras(-0.27), brasD = bras(0.27), jambeG = jambe(-0.1), jambeD = jambe(0.1);
    // Pièce portée : tenue devant la poitrine, à deux mains (forme changée selon la sorte).
    var porte = new T3.Mesh(D.geoPiece(0), D.matPiece());
    porte.position.set(0, 1.08, 0.42); porte.rotation.x = -0.55; porte.scale.setScalar(0.85); porte.castShadow = true; porte.visible = false;
    dir.add(porte);
    // Étoiles de la culbute, qui tournent au-dessus de la tête.
    var etoiles = new T3.Group(); etoiles.position.y = 2.2;
    var matEtoile = new T3.MeshBasicMaterial({ color: 0xfff3a8 });
    for (var s = 0; s < 4; s++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(s * PI / 2) * 0.26, 0, Math.sin(s * PI / 2) * 0.26));
    etoiles.visible = false; g.add(etoiles);
    // Traînée de la charge.
    var trainee = new T3.Group();
    var matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.7, 2.2), matTrainee, (t ? 0.16 : -0.16), 0.75 + t * 0.12, -1.1); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    // Ombre ronde (appareil sans ombres portées), anneau et lueur à la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.36, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.42, 0.52, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.016, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.8, 1.8), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, coiffes: coiffes, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD,
      combi: combi, casque: casque, verre: verre, porte: porte, sorte: -1, etoiles: etoiles, trainee: trainee, matTrainee: matTrainee, ombre: ombre, anneau: anneau, lueur: lueur,
      phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1, geste: 0 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.combi.color.setHex(sombre(couleur, 0.12)); p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.casque.color.setHex(CASQUES[(st >> 2) & 3]);
      p.verre.color.setHex(VERRES[(st >> 4) & 3]);
    }
  };
  // Pièce dans les mains (s : sorte, −1 : rien).
  D.porter = function (p, s) {
    if (s === p.sorte) return;
    p.sorte = s;
    p.porte.visible = s >= 0;
    if (s >= 0) p.porte.geometry = D.geoPiece(s);
  };

  // --- Robot en construction sur un établi -----------------------------------------------------------------
  // Six étapes (chenilles, corps, bras gauche, bras droit, tête, antenne) qui apparaissent à mesure que les
  // pièces arrivent : l'établi montre combien il en manque, jamais lesquelles. Une forme par étape, partagée
  // par tous les établis (InstancedMesh : une instance par établi).
  var ETAPES = null;
  function fabriquerEtapes() {
    // Le robot se monte avec les couleurs des pièces : roues orange, corps de métal clair, bras bleus, tête blanche,
    // antenne rouge.
    var met = 0xc9d0de, fon = 0x4a5064, C = F.pieces.COULEURS;
    ETAPES = [
      A.fusion([[boite(0.5, 0.12, 0.34), M(0, 0.06, 0), fon], [cyl(0.08, 0.08, 0.36, 12), M(-0.22, 0.08, 0, PI / 2, 0, 0), C[0]], [cyl(0.08, 0.08, 0.36, 12), M(0.22, 0.08, 0, PI / 2, 0, 0), C[0]]]),
      A.fusion([[boite(0.38, 0.34, 0.28), M(0, 0.32, 0), met], [boite(0.3, 0.05, 0.3), M(0, 0.16, 0), fon], [boite(0.39, 0.04, 0.29), M(0, 0.46, 0), fon]]),
      A.fusion([[sphere(0.065), M(-0.23, 0.44, 0), fon], [cyl(0.045, 0.04, 0.26, 8), M(-0.28, 0.32, 0.04, 0.3, 0, 0.35), C[1]], [new T3.ConeGeometry(0.045, 0.08, 8), M(-0.33, 0.2, 0.08, PI, 0, 0), fon]]),
      A.fusion([[sphere(0.065), M(0.23, 0.44, 0), fon], [cyl(0.045, 0.04, 0.26, 8), M(0.28, 0.32, 0.04, 0.3, 0, -0.35), C[1]], [new T3.ConeGeometry(0.045, 0.08, 8), M(0.33, 0.2, 0.08, PI, 0, 0), fon]]),
      A.fusion([[boite(0.28, 0.22, 0.24), M(0, 0.62, 0), C[2]], [cyl(0.05, 0.05, 0.05, 10), M(0, 0.5, 0), fon], [boite(0.29, 0.05, 0.25), M(0, 0.53, 0), fon]]),
      A.fusion([[cyl(0.015, 0.015, 0.16, 6), M(0.06, 0.8, 0), fon], [sphere(0.04), M(0.06, 0.89, 0), C[3]]]),
    ];
    // Lumières : la poitrine (avec le corps) et les yeux (avec la tête), à la couleur de l'équipe.
    ETAPES.lumieres = [
      A.fusion([[boite(0.14, 0.08, 0.02), M(0, 0.36, 0.145), 0xffffff]]),
      A.fusion([[sphere(0.035), M(-0.06, 0.64, 0.12, 0, 0, 0, 1, 1, 0.5), 0xffffff], [sphere(0.035), M(0.06, 0.64, 0.12, 0, 0, 0, 1, 1, 0.5), 0xffffff]]),
    ];
  }

  // --- Obstacles de la carte ---------------------------------------------------------------------------
  // Chaque objet ajoute ses formes à des listes fusionnées : mat (éclairé), lum (lumineux), reflets (taches de
  // lumière au sol), et des pièces animées (presses, tapis, lampes, gyrophares).
  var OBJ = {
    statue: function (L, x, z, r, b, P) {
      // Statue d'un robot sur son socle, au milieu de l'atelier.
      L.mat.push([cyl(r, r * 1.05, 0.4, 24), M(x, 0.2, z), 0x4a5064]);
      L.mat.push([cyl(r * 0.85, r * 0.9, 0.12, 24), M(x, 0.46, z), 0x606780]);
      L.mat.push([boite(0.2, 0.7, 0.26), M(x - 0.17, 0.87, z), 0xb7bfd0]); L.mat.push([boite(0.2, 0.7, 0.26), M(x + 0.17, 0.87, z), 0xb7bfd0]);
      L.mat.push([boite(0.7, 0.75, 0.46), M(x, 1.58, z), 0xc9d0de]);
      L.mat.push([sphere(0.14), M(x - 0.43, 1.85, z), 0x8d95a8]); L.mat.push([sphere(0.14), M(x + 0.43, 1.85, z), 0x8d95a8]);
      L.mat.push([cyl(0.08, 0.07, 0.6, 10), M(x - 0.5, 1.95, z, 0, 0, 2.6), 0xb7bfd0]); L.mat.push([cyl(0.08, 0.07, 0.6, 10), M(x + 0.5, 1.55, z, 0, 0, -0.3), 0xb7bfd0]);
      L.mat.push([boite(0.5, 0.42, 0.42), M(x, 2.2, z), 0xdfe4ee]);
      L.mat.push([cyl(0.02, 0.02, 0.3, 6), M(x, 2.55, z), 0x8d95a8]);
      L.lum.push([sphere(0.06), M(x, 2.72, z), P[1]]);
      L.lum.push([boite(0.12, 0.08, 0.02), M(x - 0.11, 2.24, z + 0.215), 0x7fe8ff]); L.lum.push([boite(0.12, 0.08, 0.02), M(x + 0.11, 2.24, z + 0.215), 0x7fe8ff]);
      L.lum.push([boite(0.3, 0.1, 0.02), M(x, 1.62, z + 0.235), P[1]]);
      L.reflets.push([x, z, r * 4, r * 4, P[1], 0.3]);
    },
    caisse: function (L, x, z, a, b) {
      var bois = [0x8a6a44, 0x6d7488, 0x8a4d36][Math.floor(hash(x * 13 + z * 7) * 3)];
      function caisse(cx, cy, cz, l, h, p, c) {
        L.mat.push([boite(l, h, p), M(cx, cy + h / 2, cz), c]);
        L.mat.push([boite(l + 0.01, 0.05, p + 0.01), M(cx, cy + h * 0.2, cz), sombre(c, 0.4)]);
        L.mat.push([boite(l + 0.01, 0.05, p + 0.01), M(cx, cy + h * 0.8, cz), sombre(c, 0.4)]);
      }
      caisse(x, 0, z, 2 * a, 0.9, 2 * b, bois);
      caisse(x + 0.05, 0.9, z - 0.04, 2 * a * 0.75, 0.6, 2 * b * 0.75, clair(bois, 0.12));
      L.lum.push([boite(0.16, 0.1, 0.08), M(x, 1.56, z), 0xffd27a]);
      L.reflets.push([x, z, 3, 3, 0xffd27a, 0.25]);
    },
    pilier: function (L, x, z, r, b, P) {
      // Colonne de béton bandée de jaune et de noir, lampe d'atelier en haut.
      L.mat.push([cyl(r, r, 2.4, 20), M(x, 1.2, z), 0x6d7385]);
      for (var i = 0; i < 4; i++) L.mat.push([cyl(r + 0.01, r + 0.01, 0.12, 20), M(x, 0.1 + i * 0.24, z), i % 2 ? 0x1c1d22 : 0xffc533]);
      L.mat.push([cyl(r * 1.15, r * 0.6, 0.25, 20), M(x, 2.5, z), 0x3a3f50]);
      L.lum.push([cyl(r * 1.0, r * 1.0, 0.03, 20), M(x, 2.37, z), P[0]]);
      L.reflets.push([x, z, r * 9, r * 9, P[0], 0.45]);
    },
    cuve: function (L, x, z, a, b, P) {
      var r = Math.min(a, b) * 0.95;
      L.mat.push([boite(2 * a, 0.2, 2 * b), M(x, 0.1, z), 0x3a3f50]);
      L.mat.push([cyl(r, r, 1.8, 24), M(x, 1.1, z), 0x7d8aa0]);
      L.mat.push([new T3.SphereGeometry(r, 24, 10, 0, PI * 2, 0, PI / 2), M(x, 2.0, z), 0x8d9ab0]);
      for (var i = 0; i < 3; i++) L.mat.push([cyl(r + 0.012, r + 0.012, 0.05, 24), M(x, 0.5 + i * 0.5, z), 0x4a5064]);
      // Jauge lumineuse.
      L.lum.push([boite(0.08, 1.2, 0.08), M(x - r * 0.7, 1.1, z - r * 0.7), 0x3fe08a]);
      L.reflets.push([x, z, 4, 4, 0x3fe08a, 0.2]);
    },
    presse: function (L, x, z, a, b, P) {
      // Presse hydraulique : socle, deux colonnes, traverse ; le coulisseau monte et descend (animé).
      L.mat.push([boite(2 * a, 0.5, 2 * b), M(x, 0.25, z), 0x4a5064]);
      L.mat.push([boite(2 * a * 0.7, 0.08, 2 * b * 0.7), M(x, 0.54, z), 0x2a2e3a]);
      L.mat.push([cyl(0.12, 0.12, 2.6, 12), M(x - a * 0.75, 1.3, z - b * 0.75), 0xb7bfd0]);
      L.mat.push([cyl(0.12, 0.12, 2.6, 12), M(x + a * 0.75, 1.3, z + b * 0.75), 0xb7bfd0]);
      L.mat.push([boite(2 * a * 1.05, 0.4, 0.5), M(x, 2.75, z, 0, PI / 4, 0), 0xffb02e]);
      L.lum.push([boite(0.3, 0.06, 0.06), M(x, 2.98, z, 0, PI / 4, 0), 0xff4f5e]);
      L.presses.push([x, z, a * 0.62, b * 0.62]);
      L.reflets.push([x, z, 2 * a + 2, 2 * b + 2, 0xffb02e, 0.25]);
    },
    tapis: function (L, x, z, a, b, P) {
      // Tapis roulant : châssis, bande qui défile (animée), rouleaux aux bouts.
      var long = a > b, l = 2 * Math.max(a, b), ep = 2 * Math.min(a, b);
      L.mat.push([long ? boite(l, 0.55, ep) : boite(ep, 0.55, l), M(x, 0.275, z), 0x3a3f50]);
      L.mat.push([long ? boite(l + 0.04, 0.06, ep + 0.04) : boite(ep + 0.04, 0.06, l + 0.04), M(x, 0.58, z), 0xffc533]);
      L.tapis.push([x, z, long, l, ep]);
      L.reflets.push([x, z, long ? l + 1 : ep + 1.4, long ? ep + 1.4 : l + 1, P[1], 0.22]);
    },
  };

  // --- Atelier d'une manche ---------------------------------------------------------------------------------
  // e : état ; At : atelier de la simulation (O.carte) ; nom : nom de l'atelier.
  D.atelier = function (e, At, nom) {
    var O = F.O, P = D.palette(nom), HS = O.HS / 1000, g = new T3.Group();
    var L = { mat: [], lum: [], reflets: [], presses: [], tapis: [] };
    if (!ETAPES) fabriquerEtapes();
    // Sol de béton.
    var tex = textureSol().clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = 1000; tex.repeat.set(HS / 2, HS / 2);
    var sol = maille(new T3.PlaneGeometry(2 * HS, 2 * HS), new T3.MeshLambertMaterial({ map: tex, color: 0xd8deee }));
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    // Barrière basse : poteaux, lisse rayée de jaune et de noir, bande lumineuse.
    var E = HS + 0.12, l = 2 * HS + 0.4;
    [[0, -E, l, 0.16], [0, E, l, 0.16], [-E, 0, 0.16, l], [E, 0, 0.16, l]].forEach(function (p) {
      var long = p[2] > p[3], n = Math.round(Math.max(p[2], p[3]) / 0.8);
      for (var i = 0; i < n; i++) {
        var f = -Math.max(p[2], p[3]) / 2 + (i + 0.5) * Math.max(p[2], p[3]) / n;
        L.mat.push([long ? boite(Math.max(p[2], p[3]) / n, 0.16, 0.12) : boite(0.12, 0.16, Math.max(p[2], p[3]) / n), M(p[0] + (long ? f : 0), 0.42, p[1] + (long ? 0 : f)), i % 2 ? 0x1c1d22 : 0xffc533]);
        if (i % 3 === 0) L.mat.push([boite(0.1, 0.5, 0.1), M(p[0] + (long ? f : 0), 0.25, p[1] + (long ? 0 : f)), 0x4a5064]);
      }
      L.lum.push([long ? boite(p[2], 0.04, 0.05) : boite(0.05, 0.04, p[3]), M(p[0], 0.53, p[1]), P[1]]);
    });
    [[0, -HS + 0.4, 2 * HS, 1.1], [0, HS - 0.4, 2 * HS, 1.1], [-HS + 0.4, 0, 1.1, 2 * HS], [HS - 0.4, 0, 1.1, 2 * HS]].forEach(function (p) { L.reflets.push([p[0], p[1], p[2], p[3], P[1], 0.18]); });
    // Lignes de sécurité peintes autour du milieu.
    var marques = [];
    marques.push([new T3.RingGeometry(1.6, 1.72, 48), 0xffc533, 0.3]);
    marques.forEach(function (m) {
      var x = maille(m[0], new T3.MeshBasicMaterial({ color: m[1], transparent: true, opacity: m[2], depthWrite: false }));
      x.rotation.x = -PI / 2; x.position.y = 0.008; g.add(x);
    });
    // Étagères : cadre d'acier, plateau, et un bac par sorte de pièce (caisse à la couleur de la pièce, bord
    // lumineux) ; une pièce modèle tourne au-dessus de chaque bac (animée, une forme par sorte).
    var rk = At.rk, kb = At.kb, i, H = 0.62;
    for (i = 0; i < rk.length; i += 5) {
      var x = rk[i] / 1000, z = rk[i + 1] / 1000, a = rk[i + 2] / 1000, b = rk[i + 3] / 1000;
      L.mat.push([boite(2 * a, 0.06, 2 * b), M(x, H - 0.03, z), 0x5a6175]);
      L.mat.push([boite(2 * a - 0.04, 0.05, 2 * b - 0.04), M(x, 0.14, z), 0x454b5e]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { L.mat.push([boite(0.07, H, 0.07), M(x + s[0] * (a - 0.04), H / 2, z + s[1] * (b - 0.04)), 0x8d95a8]); });
      // Petits cartons sur l'étage du bas.
      var nc = Math.max(1, Math.round(Math.max(a, b) * 1.6));
      for (var j = 0; j < nc; j++) {
        var f = -1 + (2 * j + 1) / nc, long = a >= b;
        L.mat.push([boite(long ? a * 1.6 / nc : 2 * a * 0.7, 0.28, long ? 2 * b * 0.7 : b * 1.6 / nc), M(long ? x + f * a * 0.8 : x, 0.32, long ? z : z + f * b * 0.8), [0x8a6a44, 0x7a5c3a, 0x6d7488][j % 3]]);
      }
    }
    var C = F.pieces.COULEURS, parSorte = [];
    for (i = 0; i < 10; i++) parSorte.push([]);
    for (i = 0; i < kb.length; i += 5) {
      var bx = kb[i] / 1000, bz = kb[i + 1] / 1000, ba = kb[i + 2] / 1000 - 0.04, bb = kb[i + 3] / 1000 - 0.04, s = kb[i + 4], c = C[s];
      L.mat.push([boite(2 * ba, 0.3, 2 * bb), M(bx, H + 0.15, bz), sombre(c, 0.25)]);
      L.mat.push([boite(2 * ba - 0.06, 0.02, 2 * bb - 0.06), M(bx, H + 0.27, bz), sombre(c, 0.65)]);
      L.lum.push([boite(2 * ba + 0.02, 0.035, 0.04), M(bx, H + 0.31, bz - bb), clair(c, 0.15)]);
      L.lum.push([boite(2 * ba + 0.02, 0.035, 0.04), M(bx, H + 0.31, bz + bb), clair(c, 0.15)]);
      L.lum.push([boite(0.04, 0.035, 2 * bb + 0.02), M(bx - ba, H + 0.31, bz), clair(c, 0.15)]);
      L.lum.push([boite(0.04, 0.035, 2 * bb + 0.02), M(bx + ba, H + 0.31, bz), clair(c, 0.15)]);
      L.reflets.push([bx, bz, 2 * ba + 1.3, 2 * bb + 1.3, c, 0.42]);
      parSorte[s].push([bx, bz, i / 5]);
    }
    var modeles = [];
    parSorte.forEach(function (l, s) {
      if (!l.length) return;
      var im = new T3.InstancedMesh(D.geoPiece(s), D.matPiece(), l.length);
      im.userData.l = l; im.userData.s = s; im.castShadow = true;
      g.add(im); modeles.push(im);
    });
    // Établis des équipes : table d'acier, bord lumineux à la couleur de l'équipe tourné vers l'atelier,
    // voyants (un par pièce de la commande) et robot en construction.
    var bt = At.bt, nb = bt.length / 7, ETABLI_H = 0.86, voyants = [], bancs = [];
    for (var t = 0; t < nb; t++) {
      var ex = bt[t * 7] / 1000, ez = bt[t * 7 + 1] / 1000, ea = bt[t * 7 + 2] / 1000, eb = bt[t * 7 + 3] / 1000, nx = bt[t * 7 + 4], nz = bt[t * 7 + 5];
      var coul = F.couleurEquipe(t), longX = ea > eb, lg = Math.max(ea, eb);
      // Axe de la longueur (u) et normale vers l'atelier (n).
      var ux = longX ? 1 : 0, uz = longX ? 0 : 1, rot = longX ? 0 : PI / 2;
      L.mat.push([boite(2 * ea, 0.08, 2 * eb), M(ex, ETABLI_H - 0.04, ez), 0x6d7488]);
      L.mat.push([boite(2 * ea - 0.1, 0.05, 2 * eb - 0.1), M(ex, 0.25, ez), 0x454b5e]);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { L.mat.push([boite(0.08, ETABLI_H - 0.08, 0.08), M(ex + s[0] * (ea - 0.06), (ETABLI_H - 0.08) / 2, ez + s[1] * (eb - 0.06)), 0x3a3f50]); });
      // Bord lumineux devant, panneau d'outils bas derrière.
      L.lum.push([boite(longX ? 2 * ea : 0.05, 0.05, longX ? 0.05 : 2 * eb), M(ex + nx * (longX ? 0 : ea), ETABLI_H - 0.03, ez + nz * (longX ? eb : 0)), coul]);
      L.mat.push([boite(longX ? 2 * ea : 0.06, 0.3, longX ? 0.06 : 2 * eb), M(ex - nx * (longX ? 0 : ea - 0.03), ETABLI_H + 0.15, ez - nz * (longX ? eb - 0.03 : 0)), 0x3a3f50]);
      for (var k = 0; k < Math.round(lg * 3); k++) {
        var u = -lg + 0.25 + k * 0.33;
        L.mat.push([boite(0.04, 0.18, 0.04), M(ex + ux * u - nx * (ea - 0.08) * (longX ? 0 : 1), ETABLI_H + 0.17, ez + uz * u - nz * (eb - 0.08) * (longX ? 1 : 0), 0, 0, k % 2 ? 0.3 : -0.2), k % 3 ? 0xb0b8c8 : 0xd0a050]);
      }
      // Lampes d'établi aux deux bouts.
      [-1, 1].forEach(function (sg) {
        var lx = ex + ux * sg * (lg - 0.1), lz = ez + uz * sg * (lg - 0.1);
        L.mat.push([cyl(0.025, 0.025, 0.55, 8), M(lx, ETABLI_H + 0.27, lz), 0x8d95a8]);
        L.mat.push([new T3.ConeGeometry(0.12, 0.14, 12, 1, true), M(lx + nx * 0.08, ETABLI_H + 0.55, lz + nz * 0.08), 0x3a3f50]);
        L.lum.push([sphere(0.05), M(lx + nx * 0.08, ETABLI_H + 0.5, lz + nz * 0.08), 0xfff1c8]);
      });
      L.reflets.push([ex, ez, 2 * ea + 1.8, 2 * eb + 1.8, 0xfff1c8, 0.32]);
      // Zone de dépôt devant l'établi, à la couleur de l'équipe.
      L.reflets.push([ex + nx * (longX ? 0 : ea + 0.55), ez + nz * (longX ? eb + 0.55 : 0), longX ? 2 * ea : 1.3, longX ? 1.3 : 2 * eb, coul, 0.5]);
      // Voyants : six au plus, en rang sur le bord avant.
      var pos = [];
      for (k = 0; k < 6; k++) {
        var v = (k - 2.5) * 0.15;
        pos.push([ex + ux * v + nx * ((longX ? 0 : ea) - 0.12), ETABLI_H + 0.05, ez + uz * v + nz * ((longX ? eb : 0) - 0.12)]);
      }
      voyants.push(pos);
      // Robot : posé au milieu de la table, tourné vers l'atelier.
      bancs.push({ x: ex, z: ez, y: ETABLI_H, cap: Math.atan2(nx, nz), coul: coul, nx: nx, nz: nz, ea: ea, eb: eb, longX: longX });
    }
    // Places sans établi : un rectangle peint au sol, rien de plus (personne n'y travaille).
    At.vides.forEach(function (p) {
      var q = O.image(p, O.HS - 900, Math.trunc((O.HS - 900) * 424 / 1024)), ech = O.image(p, 0, 1)[0] !== 0;
      L.reflets.push([q[0] / 1000, q[1] / 1000, ech ? 1.0 : 1.9, ech ? 1.9 : 1.0, 0x8d95a8, 0.12]);
    });
    // Obstacles de décor (e.de de la simulation : [x, y, a, b, objet, rond]).
    var de = At.de;
    for (i = 0; i < de.length; i += 6) {
      var nomO = O.OBJETS[de[i + 4]], fo = OBJ[nomO];
      if (fo) fo(L, de[i] / 1000, de[i + 1] / 1000, de[i + 2] / 1000, de[i + 3] / 1000, P);
    }
    // Fusion : une forme éclairée, une forme lumineuse, les reflets.
    var solide = maille(A.fusion(L.mat), A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: clair(P[0], 0.3) }));
    solide.castShadow = A.qualite > 1; solide.receiveShadow = true; g.add(solide);
    if (L.lum.length) g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    if (L.reflets.length) {
      var lr = L.reflets.map(function (r) { return [new T3.PlaneGeometry(1, 1), M(r[0], 0.012, r[1], -PI / 2, 0, 0, r[2], r[3], 1), A.melange(0x000000, r[4], r[5])]; });
      var mr = maille(A.fusion(lr, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true }));
      mr.renderOrder = 1; g.add(mr);
    }
    // Voyants des établis : une instance par voyant (couleur et taille changées par la scène).
    var nv = Math.max(1, nb * 6);
    var lampes = new T3.InstancedMesh(new T3.SphereGeometry(0.06, 12, 8), new T3.MeshBasicMaterial({ color: 0xffffff }), nv);
    lampes.frustumCulled = false; g.add(lampes);
    // Robots des établis : une InstancedMesh par étape, une instance par établi ; leurs lumières à part.
    var matRobot = A.matiere(0xffffff, { vertexColors: true, bord: 0.6, teinteBord: 0xcfe0ff });
    var etapes = ETAPES.map(function (geo) { var im = new T3.InstancedMesh(geo, matRobot, Math.max(1, nb)); im.frustumCulled = false; im.castShadow = true; g.add(im); return im; });
    var feux = ETAPES.lumieres.map(function (geo) { var im = new T3.InstancedMesh(geo, new T3.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, nb)); im.frustumCulled = false; g.add(im); return im; });
    // Presses et tapis animés.
    var presses = null, tapis = null;
    if (L.presses.length) {
      presses = new T3.InstancedMesh(A.fusion([[boite(1, 0.5, 1), M(0, 0.25, 0), 0x9aa3b8], [boite(1.04, 0.06, 1.04), M(0, 0.02, 0), 0x2a2e3a]]), A.matiere(0xffffff, { vertexColors: true, bord: 0.3 }), L.presses.length);
      presses.userData.l = L.presses; g.add(presses);
    }
    if (L.tapis.length) {
      var texT = A.toile(128, function (c, n) {
        c.fillStyle = '#23262f'; c.fillRect(0, 0, n, n);
        c.fillStyle = '#3a3f4c'; for (var r = 0; r < 4; r++) c.fillRect(r * n / 4 + 4, 0, n / 8, n);
        c.fillStyle = 'rgba(255,197,51,0.6)'; c.fillRect(0, 0, n, 6); c.fillRect(0, n - 6, n, 6);
      });
      texT.wrapS = texT.wrapT = 1000;
      var lt = L.tapis.map(function (p) {
        var geo = new T3.PlaneGeometry(1, 1), uv = geo.attributes.uv;
        for (var q = 0; q < uv.count; q++) uv.setXY(q, uv.getX(q) * (p[2] ? p[3] : p[4]) / 0.7, uv.getY(q));
        return [geo, p[2] ? M(p[0], 0.615, p[1], -PI / 2, 0, 0, p[3] - 0.04, p[4] - 0.1, 1) : M(p[0], 0.615, p[1], -PI / 2, 0, PI / 2, p[4] - 0.04, p[3] - 0.1, 1), 0xffffff];
      });
      tapis = maille(A.fusion(lt, { uv: true }), new T3.MeshLambertMaterial({ map: texT, color: 0xffffff, vertexColors: true }));
      g.add(tapis);
    }
    var t0 = hash(e.ca + 3) * 10;
    return {
      groupe: g, P: P, modeles: modeles, lampes: lampes, voyants: voyants, etapes: etapes, feux: feux, bancs: bancs, H: H, ETABLI_H: ETABLI_H,
      maj: function (tps) {
        var u = tps + t0, k, im, l, j;
        // Pièces modèles : elles flottent et tournent au-dessus de leur bac.
        for (j = 0; j < modeles.length; j++) {
          im = modeles[j]; l = im.userData.l;
          for (k = 0; k < l.length; k++) D.placer(im, k, l[k][0], H + 0.72 + Math.sin(u * 1.8 + k + im.userData.s) * 0.05, l[k][1], -0.5, u * 0.9 + k * 1.3 + im.userData.s, 0, 1.15, 1.15, 1.15);
          im.instanceMatrix.needsUpdate = true;
        }
        if (presses) {
          l = presses.userData.l;
          for (k = 0; k < l.length; k++) {
            var f = Math.max(0, Math.sin(u * 1.4 + k)), y = 0.62 + (1 - f * f) * 1.5;
            D.placer(presses, k, l[k][0], y, l[k][1], 0, 0, 0, 2 * l[k][2], 1, 2 * l[k][3]);
          }
          presses.instanceMatrix.needsUpdate = true;
        }
        if (tapis) tapis.material.map.offset.x = -(u * 0.35) % 1;
      },
    };
  };

  // --- Le grand hangar autour --------------------------------------------------------------------------------
  // R : demi-côté de l'atelier. Murs à verrières loin autour ; entre eux et l'atelier, des robots géants sur leurs
  // bâtis (des soudeurs les assemblent : points d'étincelles rendus à la scène), de hauts rayonnages, des
  // projecteurs sur trépied, des chariots élévateurs garés et de petits robots de livraison qui font le tour.
  D.hangar = function (R) {
    var g = new T3.Group(), mat = [], lum = [], reflets = [], soudures = [], gyros = [];
    var W = R + 16;
    // Sol du hangar, plus sombre que l'atelier.
    var tex = textureSol().clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = 1000; tex.repeat.set(W / 2, W / 2);
    var sol = maille(new T3.PlaneGeometry(2 * W, 2 * W), new T3.MeshLambertMaterial({ map: tex, color: 0x7d8498 }), 0, -0.02, 0);
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    // Murs à verrières.
    var murs = [];
    [[0, -W, 2 * W, 1], [0, W, 2 * W, 1], [-W, 0, 1, 2 * W], [W, 0, 1, 2 * W]].forEach(function (p) {
      murs.push([uvBoite(boite(p[2], 18, p[3]), p[2], 18, p[3]), M(p[0], 9 - 0.02, p[1]), 0xffffff]);
    });
    var matMur = new T3.MeshLambertMaterial({ color: 0x30344a, map: textureMur(), emissive: 0xffffff, emissiveMap: textureMur(), vertexColors: true });
    g.add(maille(A.fusion(murs, { uv: true }), matMur));
    // Robots géants à moitié montés (un dans chaque coin), sur leur bâti, avec un bras de soudure.
    function geant(cx, cz, rot, teinte, k) {
      var c = Math.cos(rot), s = Math.sin(rot);
      function P(x, y, z) { return [cx + x * c + z * s, y, cz - x * s + z * c]; }
      function add(geo, x, y, z, col, rx, rz) { var q = P(x, y, z); mat.push([geo, M(q[0], q[1], q[2], rx || 0, rot, rz || 0), col]); }
      add(boite(5, 0.4, 5), 0, 0.2, 0, 0x3a3f50);
      for (var i = 0; i < 4; i++) add(boite(0.18, 7.5, 0.18), (i % 2 ? 2.2 : -2.2), 3.75, (i < 2 ? 2.2 : -2.2), 0xffb02e);
      add(boite(4.6, 0.18, 0.18), 0, 7.4, 2.2, 0xffb02e); add(boite(4.6, 0.18, 0.18), 0, 7.4, -2.2, 0xffb02e);
      add(boite(4.6, 0.12, 0.12), 0, 3.6, 2.2, 0xffb02e);
      add(boite(0.9, 2.2, 1.0), -0.75, 1.5, 0, teinte); add(boite(0.9, 2.2, 1.0), 0.75, 1.5, 0, teinte);
      add(boite(1.1, 0.5, 1.4), -0.75, 0.65, 0.2, 0x4a5064); add(boite(1.1, 0.5, 1.4), 0.75, 0.65, 0.2, 0x4a5064);
      add(boite(2.8, 2.4, 1.8), 0, 3.85, 0, teinte);
      add(boite(2.0, 0.6, 0.1), 0, 4.1, 0.92, 0x2a2e3a);
      add(cyl(0.45, 0.45, 0.6, 16), -1.75, 4.6, 0, 0x8d95a8, 0, PI / 2); add(cyl(0.45, 0.45, 0.6, 16), 1.75, 4.6, 0, 0x8d95a8, 0, PI / 2);
      add(cyl(0.3, 0.28, 2.2, 12), -1.95, 3.4, 0.3, teinte, 0.3, 0);
      // La tête n'est pas encore posée : elle attend sur un chariot, au pied du bâti.
      add(boite(1.4, 0.4, 1.0), 2.9, 0.45, 1.6, 0x3a3f50); add(boite(1.2, 1.0, 1.0), 2.9, 1.15, 1.6, clair(teinte, 0.15));
      var o1 = P(-0.4, 4.15, 0.98), o2 = P(0.4, 4.15, 0.98);
      lum.push([boite(0.35, 0.18, 0.05), M(o1[0], o1[1], o1[2], 0, rot, 0), 0x7fe8ff]);
      lum.push([boite(0.35, 0.18, 0.05), M(o2[0], o2[1], o2[2], 0, rot, 0), 0x7fe8ff]);
      var oh = P(3.25, 1.2, 2.12); lum.push([boite(0.25, 0.14, 0.04), M(oh[0], oh[1], oh[2], 0, rot, 0), 0xffe17f]);
      // Bras de soudure articulé, sa pointe contre l'épaule.
      add(cyl(0.3, 0.35, 0.5, 12), -3.2, 0.25, 1.4, 0x4a5064);
      add(cyl(0.1, 0.1, 3.2, 8), -3.0, 1.9, 1.2, 0xff8a2a, 0.15, -0.25);
      add(cyl(0.08, 0.08, 1.8, 8), -2.4, 3.6, 0.9, 0xff8a2a, 0.3, -1.0);
      var pointe = P(-1.6, 4.0, 0.6);
      soudures.push([pointe[0], pointe[1], pointe[2], k]);
      gyros.push(P(2.2, 7.7, 2.2));
      reflets.push([cx, cz, 9, 9, 0xff9a40, 0.22]);
    }
    var D2 = R + 8.5;
    geant(-D2, -D2, PI / 4, 0x5f86c8, 0); geant(D2, -D2, -PI / 4, 0xc86f5f, 1); geant(-D2, D2, PI * 3 / 4, 0x6fb88a, 2); geant(D2, D2, -PI * 3 / 4, 0xb88ad0, 3);
    // Hauts rayonnages le long des murs, chargés de caisses lumineuses.
    var C = F.pieces.COULEURS;
    for (var cote = 0; cote < 4; cote++) {
      for (var j = -2; j <= 2; j++) {
        if (j === 0) continue;
        var a = cote * PI / 2, ux = Math.cos(a), uz = Math.sin(a), px = -uz, pz = ux;
        var d = W - 2.2, cx = ux * d + px * j * 5.2, cz = uz * d + pz * j * 5.2, rot = -a + PI / 2;
        mat.push([boite(4.2, 0.12, 1.4), M(cx, 2.0, cz, 0, rot, 0), 0x5a6175]);
        mat.push([boite(4.2, 0.12, 1.4), M(cx, 4.0, cz, 0, rot, 0), 0x5a6175]);
        mat.push([boite(4.2, 0.12, 1.4), M(cx, 6.0, cz, 0, rot, 0), 0x5a6175]);
        for (var q = 0; q < 4; q++) mat.push([boite(0.12, 6.4, 0.12), M(cx + px * (q % 2 ? 2.0 : -2.0) + ux * (q < 2 ? 0.6 : -0.6), 3.2, cz + pz * (q % 2 ? 2.0 : -2.0) + uz * (q < 2 ? 0.6 : -0.6)), 0x3d8bff]);
        for (var et = 0; et < 3; et++) for (var b = 0; b < 3; b++) {
          var h = hash(cote * 31 + j * 7 + et * 3 + b), col = C[Math.floor(h * 10)];
          var bx = cx + px * (-1.35 + b * 1.35), bz = cz + pz * (-1.35 + b * 1.35);
          mat.push([boite(1.1, 0.7, 1.1), M(bx, 2.47 + et * 2, bz, 0, rot, 0), sombre(col, 0.35)]);
          lum.push([boite(1.12, 0.06, 1.12), M(bx, 2.8 + et * 2, bz, 0, rot, 0), sombre(col, 0.1)]);
        }
      }
    }
    // Projecteurs sur trépied tournés vers l'atelier (bas : vus d'en haut, ils ne cachent rien), et leurs
    // flaques de lumière.
    for (var n = 0; n < 8; n++) {
      var an = n * PI / 4 + PI / 8, rr = R + 3.4, lx = Math.cos(an) * rr, lz = Math.sin(an) * rr, ry = -an - PI / 2;
      for (var pi = 0; pi < 3; pi++) {
        var ap = pi * PI * 2 / 3;
        mat.push([cyl(0.035, 0.035, 1.5, 6), M(lx + Math.cos(ap) * 0.3, 0.68, lz + Math.sin(ap) * 0.3, Math.sin(ap) * 0.35, 0, -Math.cos(ap) * 0.35), 0x3a3f50]);
      }
      mat.push([boite(0.7, 0.5, 0.45), M(lx, 1.5, lz, -0.5, ry, 0), 0xd8dde8]);
      lum.push([boite(0.6, 0.4, 0.04), M(lx - Math.cos(an) * 0.24, 1.38, lz - Math.sin(an) * 0.24, -0.5, ry, 0), 0xfff0c8]);
      reflets.push([lx - Math.cos(an) * 2.2, lz - Math.sin(an) * 2.2, 5, 5, 0xffd9a0, 0.45]);
    }
    // Chariots élévateurs garés.
    [[R + 3.6, 0.8, 0.2], [-R - 3.6, -0.8, PI + 0.2], [-0.8, R + 3.6, PI / 2 + 0.3], [0.8, -R - 3.6, -PI / 2 + 0.3]].forEach(function (p) {
      var c = Math.cos(p[2]), s = Math.sin(p[2]);
      function add(geo, x, y, z, col) { mat.push([geo, M(p[0] + x * c + z * s, y, p[1] - x * s + z * c, 0, p[2], 0), col]); }
      add(boite(1.2, 0.8, 1.9), 0, 0.6, 0, 0xffc533); add(boite(1.0, 1.0, 0.1), 0, 1.5, -0.5, 0x2a2e3a);
      add(boite(0.1, 2.4, 0.1), -0.4, 1.4, 1.0, 0x3a3f50); add(boite(0.1, 2.4, 0.1), 0.4, 1.4, 1.0, 0x3a3f50);
      add(boite(0.15, 0.06, 1.1), -0.3, 0.2, 1.5, 0x8d95a8); add(boite(0.15, 0.06, 1.1), 0.3, 0.2, 1.5, 0x8d95a8);
      add(cyl(0.25, 0.25, 0.2, 12), -0.6, 0.25, -0.6, 0x1c1d22);
      gyros.push([p[0] + 0 * c, 1.62, p[1]]);
    });
    var murs2 = maille(A.fusion(mat), A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0x9fb0ff }));
    murs2.castShadow = false; murs2.receiveShadow = true; g.add(murs2);
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    var lr = reflets.map(function (r) { return [new T3.PlaneGeometry(1, 1), M(r[0], -0.005, r[1], -PI / 2, 0, 0, r[2], r[3], 1), A.melange(0x000000, r[4], r[5])]; });
    g.add(maille(A.fusion(lr, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true })));
    // Petits robots de livraison qui font le tour du hangar (au ras du sol, ils ne cachent rien).
    var livreurs = [];
    var geoLivreur = A.fusion([[boite(0.9, 0.45, 0.7), M(0, 0.4, 0), 0xe7ebf2], [cyl(0.14, 0.14, 0.8, 10), M(0, 0.16, 0, 0, 0, PI / 2), 0x2a2e3a],
      [boite(0.5, 0.3, 0.5), M(0, 0.78, 0), 0x8a6a44], [cyl(0.02, 0.02, 0.4, 6), M(0.3, 0.8, -0.25), 0x8d95a8]]);
    var matLivreur = A.matiere(0xffffff, { vertexColors: true, bord: 0.4 });
    for (var lv = 0; lv < 3; lv++) {
      var m = maille(geoLivreur, matLivreur); g.add(m);
      var feu = maille(new T3.SphereGeometry(0.07, 8, 6), new T3.MeshBasicMaterial({ color: [0x39d5ff, 0xff6fcf, 0x3fe08a][lv] }), 0.3, 1.02, -0.25); m.add(feu);
      livreurs.push({ m: m, phase: lv * 2.1, rayon: R + 5.6 + lv * 0.9, vit: 0.05 + lv * 0.012 });
    }
    // Gyrophares (orange, ils clignotent) et étincelles de soudure (émises par la scène).
    var gy = new T3.InstancedMesh(new T3.SphereGeometry(0.16, 10, 8), new T3.MeshBasicMaterial({ color: 0xff9a2a }), gyros.length);
    gyros.forEach(function (p, k) { gy.setMatrixAt(k, M(p[0], p[1], p[2])); });
    g.add(gy);
    // Ciel : étoiles et lune, au-dessus des murs.
    var ne = 260, pos = new Float32Array(ne * 3);
    for (var s = 0; s < ne; s++) {
      var th = hash(s * 3 + 7) * PI * 2, ph = 0.15 + hash(s * 5 + 1) * 1.1, rs = 230;
      pos[s * 3] = Math.cos(th) * Math.cos(ph) * rs; pos[s * 3 + 1] = Math.sin(ph) * rs; pos[s * 3 + 2] = Math.sin(th) * Math.cos(ph) * rs;
    }
    var geoE = new T3.BufferGeometry(); geoE.setAttribute('position', new T3.BufferAttribute(pos, 3));
    var etoiles = new T3.Points(geoE, new T3.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 }));
    g.add(etoiles);
    var lune = maille(new T3.PlaneGeometry(46, 46), additif(0xc8d0ff, { map: A.halo(), opacity: 0.55, fog: false }), -130, 95, -150);
    lune.lookAt(0, 0, 0); g.add(lune);
    var disque = maille(new T3.CircleGeometry(7, 32), new T3.MeshBasicMaterial({ color: 0xeef0ff, fog: false, transparent: true, opacity: 0.92 }), -129, 95, -149);
    disque.lookAt(0, 0, 0); g.add(disque);
    return {
      groupe: g, soudures: soudures,
      maj: function (t) {
        for (var i = 0; i < livreurs.length; i++) {
          var L = livreurs[i], a = L.phase + t * L.vit * (i % 2 ? -1 : 1);
          L.m.position.set(Math.cos(a) * L.rayon, 0, Math.sin(a) * L.rayon);
          L.m.rotation.y = -a + (i % 2 ? 0 : PI);
        }
        gy.material.color.setHex(Math.sin(t * 5) > 0 ? 0xffa53a : 0x3a1a05);
        etoiles.material.opacity = 0.75 + 0.2 * Math.sin(t * 1.3);
      },
    };
  };
})();
