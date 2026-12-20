/*
 * 18-decor (Pare-Chocs et Confettis) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - auto()     : une auto tamponneuse (caisse à la couleur de l'équipe, gros pare-chocs de caoutchouc,
 *                 perche qui touche la grille du plafond, pilote de dessin animé à lunettes, canon à confettis
 *                 qui sort quand on a des tirs, bulle du bouclier, tourbillon de confettis quand on est touché) ;
 *  - boule()    : une boule de confettis tirée par le canon ;
 *  - bonus()    : une place de bonus (socle lumineux, canon ou bouclier qui tourne, faisceau d'annonce) ;
 *  - piste(e)   : la piste d'une manche (plancher d'acier, boudins de caoutchouc, obstacles, grille du
 *                 plafond et ses guirlandes, poteaux d'angle) ;
 *  - foire(R)   : la fête foraine autour (grande roue, manège de chevaux de bois, chaises volantes,
 *                 baraques, guirlandes, foule, ciel étoilé et feux d'artifice).
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; la piste est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés : les baraques n'ont que des rayures, des ampoules et des formes.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  // r1 : rayon du haut, r2 : rayon du bas ; ouvert : sans couvercles ; a0, da : part du tour.
  function cyl(r1, r2, h, s, ouvert, a0, da) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert, a0 || 0, da === undefined ? PI * 2 : da); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  function sombre(c, f) { return A.melange(c, 0x000000, f); }
  function clair(c, f) { return A.melange(c, 0xffffff, f); }

  // Couleurs des confettis, des ampoules et des rayures.
  var CONFETTIS = [0xff4f8b, 0xffd23f, 0x3fd2ff, 0x7dff6a, 0xc77dff, 0xff8a3d, 0xffffff, 0x4f7dff];
  D.CONFETTIS = CONFETTIS;
  var AMPOULES = [0xffd27a, 0xff6b6b, 0x7ae2ff, 0xfff4c2, 0xff9ee8, 0xa8ff8a];
  D.AMPOULES = AMPOULES;
  var HAUT_PLAFOND = 3.6;                         // grille du plafond (la perche des autos y frotte)
  D.HAUT_PLAFOND = HAUT_PLAFOND;

  // Couleurs de chaque piste : rayures (deux teintes), peinture du sol, lumière des ampoules.
  var PALETTES = {
    piste: [0xe8343f, 0xfff1d6, 0x3fd2ff, 0xffd27a],
    kiosque: [0x2f6bff, 0xffe9a8, 0xff4f8b, 0xffe0a0],
    stands: [0xff5fae, 0xfff4fb, 0x7dff6a, 0xffd0f0],
    poteaux: [0xffb020, 0x2a2440, 0x3fd2ff, 0xfff0b8],
    moulinet: [0x22c7c0, 0xfff4e0, 0xff8a3d, 0xbff8ff],
    manege: [0xc77dff, 0xfff1d6, 0xffd23f, 0xf0d8ff],
    carrefour: [0x3fcf5e, 0xfff6d8, 0xff4f5e, 0xe8ffd0],
    boudins: [0xff8a2a, 0x262a3a, 0xffd23f, 0xffe3b0],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.piste; };

  // Rayures : n quartiers de cylindre (ou de cône), deux teintes en alternance, des bords nets.
  function rayures(L, x, y, z, r1, r2, h, n, c1, c2, ouvert) {
    for (var i = 0; i < n; i++) L.push([cyl(r1, r2, h, 3, ouvert, i * PI * 2 / n, PI * 2 / n), M(x, y, z), i % 2 ? c2 : c1]);
  }
  D.rayures = rayures;

  // --- Textures peintes par le code ------------------------------------------------------------------
  // Plancher de la piste : tôles d'acier à pastilles (4 m de côté), joints, rivets, traces de roues.
  var texSol = null;
  function textureSol() {
    if (texSol) return texSol;
    texSol = A.toile(512, function (c, n) {
      c.fillStyle = '#6b7186'; c.fillRect(0, 0, n, n);
      var d = n / 2, i, j;
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
        var h = hash(i * 7 + j * 31 + 5), v = 98 + Math.floor(h * 14);
        c.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 20) + ')';
        c.fillRect(i * d + 3, j * d + 3, d - 6, d - 6);
        // Pastilles en relief, couchées en chevrons.
        for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
          var px = i * d + 10 + x * (d - 20) / 16, py = j * d + 10 + y * (d - 20) / 16, s = (x + y) % 2 ? 1 : -1;
          c.fillStyle = 'rgba(170,178,205,0.55)';
          c.save(); c.translate(px, py); c.rotate(s * 0.7); c.fillRect(-5, -1.6, 10, 3.2); c.restore();
          c.fillStyle = 'rgba(30,32,48,0.35)';
          c.save(); c.translate(px + 1, py + 1.5); c.rotate(s * 0.7); c.fillRect(-5, -0.8, 10, 1.6); c.restore();
        }
        // Rivets aux coins.
        [[8, 8], [d - 8, 8], [8, d - 8], [d - 8, d - 8]].forEach(function (r) {
          c.fillStyle = '#c9cfe0'; c.beginPath(); c.arc(i * d + r[0], j * d + r[1], 3, 0, PI * 2); c.fill();
        });
      }
      // Traces de pneus et frottements des pare-chocs.
      c.strokeStyle = 'rgba(25,26,36,0.18)'; c.lineWidth = 6;
      for (var t = 0; t < 7; t++) {
        c.beginPath();
        var a = hash(t * 13) * n, b = hash(t * 17 + 3) * n, r = 60 + hash(t * 19) * 160;
        c.arc(a, b, r, hash(t * 23) * 6, hash(t * 23) * 6 + 1.6); c.stroke();
      }
    });
    return texSol;
  }
  // Planches de l'allée autour de la piste.
  var texPlanches = null;
  function texturePlanches() {
    if (texPlanches) return texPlanches;
    texPlanches = A.toile(256, function (c, n) {
      for (var i = 0; i < 8; i++) {
        var v = 70 + Math.floor(hash(i * 11) * 26);
        c.fillStyle = 'rgb(' + (v + 40) + ',' + (v + 12) + ',' + (v - 14) + ')';
        c.fillRect(0, i * n / 8 + 1, n, n / 8 - 2);
        for (var k = 0; k < 18; k++) {
          c.fillStyle = 'rgba(40,20,10,0.18)';
          c.fillRect(hash(i * 31 + k) * n, i * n / 8 + 2 + hash(k * 7 + i) * (n / 8 - 6), 20 + hash(k + i * 3) * 40, 1.5);
        }
        c.fillStyle = 'rgba(20,10,5,0.6)'; c.fillRect(hash(i * 5 + 1) * n, i * n / 8, 2, n / 8);
      }
    });
    return texPlanches;
  }
  // Ciel : étoiles et voile de la voie lactée (jamais dans la brume).
  function etoiles(n, r) {
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cc = new T3.Color();
    for (var i = 0; i < n; i++) {
      var a = hash(i * 3 + 1) * PI * 2, h = 0.12 + hash(i * 7 + 2) * 0.85, rr = Math.sqrt(1 - h * h);
      pos[i * 3] = Math.cos(a) * rr * r; pos[i * 3 + 1] = h * r; pos[i * 3 + 2] = Math.sin(a) * rr * r;
      cc.setHex(hash(i * 5) > 0.8 ? 0xffe6b0 : 0xdfe6ff).multiplyScalar(0.5 + hash(i * 11) * 0.5);
      col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b;
    }
    var geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T3.BufferAttribute(col, 3));
    var p = new T3.Points(geo, new T3.PointsMaterial({ size: 1.6, map: A.halo(), transparent: true, depthWrite: false, vertexColors: true, fog: false, sizeAttenuation: true }));
    p.frustumCulled = false; p.renderOrder = -9;
    return p;
  }

  // Dégradé vertical (faisceaux de lumière) : opaque en bas, transparent en haut.
  function degradeVertical(geo, haut) {
    var p = geo.attributes.position, col = [];
    for (var i = 0; i < p.count; i++) { var f = Math.max(0, Math.min(1, p.getY(i) / haut + 0.5)); var v = Math.pow(1 - f, 1.6); col.push(v, v, v); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }
  D.degradeVertical = degradeVertical;

  // Teinte une forme face par face (formes sans index : chaque face a ses trois sommets).
  function facettes(geo, couleurs, graine) {
    var p = geo.attributes.position, col = [], cc = new T3.Color();
    for (var i = 0; i < p.count; i++) {
      if (i % 3 === 0) cc.setHex(couleurs[Math.floor(hash(Math.floor(i / 3) * 7 + (graine || 0)) * couleurs.length)]);
      col.push(cc.r, cc.g, cc.b);
    }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }

  // --- Auto tamponneuse ------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      coque: cyl(0.4, 0.43, 0.24, 28),
      bordCoque: new T3.TorusGeometry(0.4, 0.045, 8, 32),
      capot: new T3.SphereGeometry(0.3, 18, 10, 0, PI * 2, 0, PI / 2),
      dossier: new T3.SphereGeometry(0.28, 18, 10, 0, PI * 2, 0, PI / 2),
      pare: new T3.TorusGeometry(0.46, 0.09, 10, 36),
      siege: boite(0.4, 0.12, 0.3),
      colonne: cyl(0.02, 0.025, 0.3, 8),
      volant: new T3.TorusGeometry(0.09, 0.018, 6, 18),
      phare: new T3.SphereGeometry(0.05, 10, 8),
      perche: cyl(0.016, 0.016, 1, 6),
      ressort: new T3.TorusGeometry(0.04, 0.012, 5, 12),
      patin: boite(0.16, 0.03, 0.05),
      fanion: boite(0.01, 0.1, 0.16),
      torse: cyl(0.12, 0.15, 0.28, 14),
      tete: new T3.SphereGeometry(0.135, 18, 14),
      lunette: new T3.TorusGeometry(0.048, 0.016, 6, 16),
      verre: new T3.CircleGeometry(0.044, 14),
      sangle: new T3.TorusGeometry(0.137, 0.014, 5, 24),
      casque: new T3.SphereGeometry(0.15, 16, 10, 0, PI * 2, 0, PI * 0.52),
      antenne: cyl(0.008, 0.008, 0.14, 5),
      boule: new T3.SphereGeometry(0.035, 8, 6),
      bonnet: new T3.SphereGeometry(0.148, 16, 10, 0, PI * 2, 0, PI * 0.55),
      pompon: new T3.IcosahedronGeometry(0.055, 1),
      casquette: cyl(0.145, 0.145, 0.07, 16),
      visiere: boite(0.2, 0.02, 0.13),
      oreille: new T3.SphereGeometry(0.05, 8, 6),
      chignon: new T3.SphereGeometry(0.085, 12, 8),
      bras: cyl(0.04, 0.035, 0.26, 8),
      main: new T3.SphereGeometry(0.042, 8, 6),
      echarpe: boite(0.1, 0.02, 0.3),
      tube: cyl(0.06, 0.07, 0.38, 14),
      pavillon: cyl(0.12, 0.065, 0.12, 14, true),
      bague: new T3.TorusGeometry(0.068, 0.014, 6, 14),
      affut: boite(0.12, 0.1, 0.16),
      pastille: new T3.SphereGeometry(0.035, 8, 6),
      confetti: new T3.PlaneGeometry(0.11, 0.06),
    };
  }
  var ECHELLE = 1.2;                              // un peu plus grand que nature : on le lit mieux de loin
  D.ECHELLE = ECHELLE;
  var VESTES = [0x2f3a66, 0x6a2f52, 0x2f5a4a, 0x6a4a2a];
  var PEAUX = [0xf2c9a0, 0xc98f62, 0x8a5a3c, 0xffd9b8];
  var CHEVEUX = [0x2a1d14, 0x7a3d1a, 0xe0b060, 0x30303a];
  D.auto = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), tourne = new T3.Group();
    g.add(dir); dir.add(tourne);
    dir.scale.setScalar(ECHELLE);
    // Matières : la caisse (couleur de l'équipe ; parties claires et sombres par la couleur des sommets),
    // le caoutchouc, le métal, le pilote (veste, peau, cheveux) et la lumière à la couleur de l'équipe.
    var caisse = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.6, teinteBord: 0xffffff });
    var gomme = A.matiere(0x26272f, { vertexColors: true, bord: 0.3, teinteBord: 0x9aa6d0 });
    var metal = A.matiere(0xc8cede, { vertexColors: true, bord: 0.5 });
    var veste = A.matiere(0x2f3a66, { vertexColors: true, bord: 0.4 });
    var peau = A.matiere(0xf2c9a0, { bord: 0.35, teinteBord: 0xffe8d0 });
    var cheveux = A.matiere(0x2a1d14, { vertexColors: true, bord: 0.3 });
    var neon = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var CLAIR = 0xffffff, SOMBRE = 0x2a2c38, CREME = 0xfff3dc;
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? CLAIR : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Caisse : baquet ovale, capot rond devant, dossier haut derrière, bord crème.
    piece(tourne, caisse, [
      [formes.coque, M(0, 0.25, 0, 0, 0, 0, 1, 1, 1.18)],
      [formes.capot, M(0, 0.36, 0.2, 0, 0, 0, 1.05, 0.55, 0.85)],
      [formes.dossier, M(0, 0.36, -0.26, -0.35, 0, 0, 1.05, 1.15, 0.6)],
      [formes.bordCoque, M(0, 0.37, 0, PI / 2, 0, 0, 1, 1.18, 1), CREME],
      [formes.siege, M(0, 0.4, -0.08), SOMBRE],
    ], true);
    // Pare-chocs de caoutchouc tout autour (bande claire au milieu).
    piece(tourne, gomme, [
      [formes.pare, M(0, 0.15, 0, PI / 2, 0, 0, 1, 1.2, 1.1)],
      [new T3.TorusGeometry(0.535, 0.012, 4, 40), M(0, 0.15, 0, PI / 2, 0, 0, 1, 1.2, 1), 0xb7bcd0],
    ], true);
    // Volant, phares, perche et son patin (il frotte sur la grille du plafond), fanion.
    piece(tourne, metal, [
      [formes.colonne, M(0, 0.5, 0.17, 0.7, 0, 0)],
      [formes.volant, M(0, 0.6, 0.12, 0.85, 0, 0), SOMBRE],
      [formes.perche, M(0, 0.55 + (HAUT_PLAFOND / ECHELLE - 0.55) / 2, -0.43, 0, 0, 0, 1, HAUT_PLAFOND / ECHELLE - 0.55, 1)],
      [formes.ressort, M(0, 0.6, -0.43, PI / 2, 0, 0)], [formes.ressort, M(0, 0.66, -0.43, PI / 2, 0, 0)], [formes.ressort, M(0, 0.72, -0.43, PI / 2, 0, 0)],
      [formes.patin, M(0, HAUT_PLAFOND / ECHELLE - 0.02, -0.43)],
    ]);
    piece(tourne, neon, [
      [formes.fanion, M(0, HAUT_PLAFOND / ECHELLE - 0.45, -0.35)],
      [new T3.TorusGeometry(0.41, 0.022, 6, 36), M(0, 0.31, 0, PI / 2, 0, 0, 1, 1.18, 1)],
    ]);
    var phares = new T3.MeshBasicMaterial({ color: 0xfff4c8 });
    piece(tourne, phares, [[formes.phare, M(-0.15, 0.36, 0.43)], [formes.phare, M(0.15, 0.36, 0.43)]]);

    // Pilote de dessin animé : grosse tête ronde, lunettes de course, couvre-chef au choix ; mains sur le volant.
    var pilote = new T3.Group(); pilote.position.set(0, 0.45, -0.1); tourne.add(pilote);
    piece(pilote, veste, [[formes.torse, M(0, 0.14, 0)], [formes.bras, M(-0.13, 0.15, 0.12, 1.05, 0, 0.25)], [formes.bras, M(0.13, 0.15, 0.12, 1.05, 0, -0.25)]], true);
    var mains = piece(pilote, peau, [[formes.main, M(-0.09, 0.15, 0.24)], [formes.main, M(0.09, 0.15, 0.24)]]);
    var tete = new T3.Group(); tete.position.y = 0.4; pilote.add(tete);
    piece(tete, peau, [[formes.tete, M(0, 0, 0)]], true);
    piece(tete, cheveux, [[formes.lunette, M(-0.055, 0.02, 0.125)], [formes.lunette, M(0.055, 0.02, 0.125)], [formes.sangle, M(0, 0.02, 0, PI / 2 + 0.1, 0, 0, 1, 1, 0.75), SOMBRE]]);
    piece(tete, new T3.MeshBasicMaterial({ color: 0xbfefff }), [[formes.verre, M(-0.055, 0.02, 0.132)], [formes.verre, M(0.055, 0.02, 0.132)]]);
    var echarpe = new T3.Group(); echarpe.position.set(0, 0.3, -0.08); pilote.add(echarpe);
    piece(echarpe, neon, [[formes.echarpe, M(0, 0, -0.15, 0.25, 0, 0)]]);
    var coiffes = [
      // Casque rond à antenne et boule.
      [[[formes.casque, M(0, 0.02, -0.005)]], [[formes.antenne, M(0, 0.2, -0.02)], [formes.boule, M(0, 0.28, -0.02)]]],
      // Bonnet à pompon.
      [[[formes.bonnet, M(0, 0.03, 0)]], [[formes.pompon, M(0, 0.18, 0)]]],
      // Casquette à oreilles.
      [[[formes.casquette, M(0, 0.1, 0)], [formes.visiere, M(0, 0.08, 0.14, 0.1, 0, 0)], [formes.oreille, M(-0.14, 0.03, 0)], [formes.oreille, M(0.14, 0.03, 0)]], null],
      // Cheveux en chignon.
      [[[formes.bonnet, M(0, 0.02, -0.01, -0.2, 0, 0, 1, 0.9, 1)], [formes.chignon, M(0, 0.12, -0.1)]], null],
    ].map(function (l, i) {
      var c = new T3.Group();
      piece(c, i === 3 ? cheveux : veste, l[0], true);
      if (l[1]) piece(c, neon, l[1]);
      tete.add(c);
      return c;
    });
    // Canon à confettis : il sort quand l'auto a des tirs. Bagues de couleur, pavillon doré, pastilles des tirs.
    var canon = new T3.Group(); canon.position.set(0, 0.48, 0.24); tourne.add(canon);
    var corpsCanon = new T3.Group(); canon.add(corpsCanon);
    piece(corpsCanon, metal, [
      [formes.affut, M(0, -0.03, -0.02), 0x5a6078],
      [formes.tube, M(0, 0.06, 0.16, PI / 2, 0, 0), 0xffd23f],
      [formes.pavillon, M(0, 0.06, 0.38, PI / 2, 0, 0), 0xffb020],
      [formes.bague, M(0, 0.06, 0.06), 0xff4f8b], [formes.bague, M(0, 0.06, 0.16), 0x3fd2ff], [formes.bague, M(0, 0.06, 0.26), 0x7dff6a],
    ], true);
    var pastilles = [];
    var matPastille = new T3.MeshBasicMaterial({ color: 0xfff6c8 });
    for (var k = 0; k < 3; k++) { var ps = maille(formes.pastille, matPastille, (k - 1) * 0.07, 0.16, 0.08); corpsCanon.add(ps); pastilles.push(ps); }
    canon.visible = false;
    // Tourbillon : une couronne de confettis qui tournent autour de l'auto touchée.
    var tourbillon = new T3.Group(); tourbillon.position.y = 0.6;
    var matsConf = CONFETTIS.map(function (c) { return new T3.MeshBasicMaterial({ color: c, side: T3.DoubleSide }); });
    for (k = 0; k < 14; k++) {
      var cf = maille(formes.confetti, matsConf[k % matsConf.length], Math.cos(k * PI / 7) * (0.62 + (k % 3) * 0.08), (k % 4) * 0.12 - 0.1, Math.sin(k * PI / 7) * (0.62 + (k % 3) * 0.08));
      cf.rotation.set(k * 0.7, k * 1.3, k * 0.4); tourbillon.add(cf);
    }
    tourbillon.visible = false; g.add(tourbillon);
    // Bulle du bouclier et voile de la protection (après un tourbillon).
    var bulle = maille(new T3.SphereGeometry(0.9, 24, 16), additif(0x7ff6ff, { opacity: 0.2 }), 0, 0.62, 0);
    var cercleBulle = maille(new T3.TorusGeometry(0.9, 0.025, 6, 40), additif(0xbffcff, { opacity: 0.8 }), 0, 0.62, 0);
    cercleBulle.rotation.x = PI / 2;
    var bouclier = new T3.Group(); bouclier.add(bulle); bouclier.add(cercleBulle); bouclier.visible = false; g.add(bouclier);
    var voile = maille(new T3.SphereGeometry(0.82, 20, 14), additif(0xffffff, { opacity: 0.12 }), 0, 0.55, 0);
    voile.visible = false; g.add(voile);
    // Ombre ronde (appareil sans ombres portées), anneau au sol et lueur à la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.62, 20), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.78, 0.92, 36), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(2.4, 2.4), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, tourne: tourne, pilote: pilote, tete: tete, coiffes: coiffes, echarpe: echarpe, mains: mains,
      caisse: caisse, veste: veste, peau: peau, cheveux: cheveux, neon: neon, canon: canon, corpsCanon: corpsCanon, pastilles: pastilles,
      tourbillon: tourbillon, bouclier: bouclier, bulle: bulle, cercleBulle: cercleBulle, voile: voile, ombre: ombre, anneau: anneau, lueur: lueur,
      cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1, sortie: 0, recul: 0, vrille: 0, penche: 0 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.caisse.color.setHex(couleur); p.neon.color.setHex(clair(couleur, 0.25)); p.lueur.material.color.setHex(couleur);
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.veste.color.setHex(VESTES[(st >> 2) & 3]);
      p.peau.color.setHex(PEAUX[(st >> 4) & 3]);
      p.cheveux.color.setHex(CHEVEUX[(st >> 2) & 3]);
    }
  };

  // --- Boule de confettis ------------------------------------------------------------------------------
  D.boule = function () {
    var g = new T3.Group();
    var geo = facettes(new T3.IcosahedronGeometry(0.2, 1), CONFETTIS, 3);
    var coeur = maille(geo, new T3.MeshBasicMaterial({ vertexColors: true }));
    g.add(coeur);
    var halo = maille(new T3.PlaneGeometry(1.3, 1.3), additif(0xfff0c0, { map: A.halo(), opacity: 0.75 }));
    g.add(halo);
    var trace = maille(new T3.PlaneGeometry(0.34, 1.4), additif(0xfff0c0, { map: A.halo(), opacity: 0.45 }), 0, 0, 0);
    trace.rotation.x = -PI / 2; g.add(trace);
    g.visible = false;
    return { g: g, coeur: coeur, halo: halo, trace: trace, id: -1 };
  };

  // --- Place de bonus --------------------------------------------------------------------------------
  D.bonus = function () {
    if (!formes) fabriquer();
    var g = new T3.Group();
    var disque = maille(new T3.PlaneGeometry(2.6, 2.6), additif(0xffd27a, { map: A.halo(), opacity: 0.55 }), 0, 0.018, 0);
    disque.rotation.x = -PI / 2; g.add(disque);
    var cercle = maille(new T3.RingGeometry(0.82, 0.95, 40), additif(0xffd27a, { opacity: 0.85 }), 0, 0.02, 0);
    cercle.rotation.x = -PI / 2; g.add(cercle);
    var objet = new T3.Group(); objet.position.y = 0.75; g.add(objet);
    // Canon : le même que celui des autos, en grand, doré, sur une étoile qui tourne.
    var canon = new T3.Group(); objet.add(canon);
    var matCanon = A.matiere(0xffffff, { vertexColors: true, bord: 0.8, teinteBord: 0xfff0b0, emissive: 0x4a3000 });
    canon.add(maille(A.fusion([
      [formes.tube, M(0, 0, 0.05, PI / 2, 0, 0, 1.6, 1.6, 1.6), 0xffd23f],
      [formes.pavillon, M(0, 0, 0.42, PI / 2, 0, 0, 1.6, 1.6, 1.6), 0xffb020],
      [formes.bague, M(0, 0, -0.1, 0, 0, 0, 1.6, 1.6, 1.6), 0xff4f8b], [formes.bague, M(0, 0, 0.06, 0, 0, 0, 1.6, 1.6, 1.6), 0x3fd2ff], [formes.bague, M(0, 0, 0.22, 0, 0, 0, 1.6, 1.6, 1.6), 0x7dff6a],
      [new T3.SphereGeometry(0.13, 12, 8), M(0, 0, -0.25), 0xff4f8b],
    ]), matCanon));
    // Confettis qui débordent du pavillon.
    var conf = maille(facettes(new T3.IcosahedronGeometry(0.16, 0), CONFETTIS, 9), new T3.MeshBasicMaterial({ vertexColors: true }), 0, 0, 0.66);
    canon.add(conf);
    // Bouclier : une bulle d'air qui scintille autour d'une étoile.
    var bouclier = new T3.Group(); objet.add(bouclier);
    bouclier.add(maille(new T3.SphereGeometry(0.42, 22, 14), additif(0x7ff6ff, { opacity: 0.32 })));
    var anneauB = maille(new T3.TorusGeometry(0.46, 0.035, 8, 40), new T3.MeshBasicMaterial({ color: 0xbffcff }));
    bouclier.add(anneauB);
    var coeurB = maille(new T3.IcosahedronGeometry(0.2, 0), new T3.MeshBasicMaterial({ color: 0xe8ffff }));
    bouclier.add(coeurB);
    var halo = maille(new T3.PlaneGeometry(2.2, 2.2), additif(0xffe0a0, { map: A.halo(), opacity: 0.6 }));
    objet.add(halo);
    // Faisceau d'annonce : une colonne de lumière qui descend du plafond juste avant l'apparition.
    var geoF = degradeVertical(cyl(0.95, 0.55, 8, 20, true), 8);
    geoF.translate(0, 4, 0);
    var faisceau = maille(geoF, additif(0xffe0a0, { vertexColors: true, opacity: 0.4, side: T3.DoubleSide }));
    g.add(faisceau);
    g.visible = false;
    return { g: g, disque: disque, cercle: cercle, objet: objet, canon: canon, bouclier: bouclier, anneauB: anneauB, coeurB: coeurB, halo: halo, faisceau: faisceau, conf: conf };
  };

  // --- Obstacles de la piste --------------------------------------------------------------------------
  // Chaque obstacle ajoute ses formes à des listes fusionnées : mat (éclairé), lum (lumineux), ampoules
  // (petites boules qui clignotent), reflets (taches de lumière au sol), etincelles (points du plafond où la
  // perche crépite) et pièces animées (manèges). (x, z) : centre au sol ; a, b : demi-côtés ou rayon.
  var GOMME = 0x24252e;
  function jupe(L, x, z, r, h) { L.mat.push([cyl(r + 0.06, r + 0.08, h, 24), M(x, h / 2, z), GOMME]); L.mat.push([cyl(r + 0.09, r + 0.09, 0.05, 24), M(x, h * 0.6, z), 0xffd23f]); }
  function ampoulesCercle(L, x, y, z, r, n, decal) {
    for (var i = 0; i < n; i++) { var a = i * PI * 2 / n + (decal || 0); L.ampoules.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r, AMPOULES[i % AMPOULES.length]]); }
  }
  function ampoulesLigne(L, x0, z0, x1, z1, y, n, creux) {
    for (var i = 0; i <= n; i++) {
      var f = i / n, s = Math.sin(f * PI) * (creux || 0);
      L.ampoules.push([x0 + (x1 - x0) * f, y - s, z0 + (z1 - z0) * f, AMPOULES[i % AMPOULES.length]]);
    }
  }
  var OBJ = {
    // Poteau d'acier qui monte jusqu'au plafond : manchon de caoutchouc, rayures, lampe au sommet.
    poteau: function (L, x, z, r, b, P) {
      jupe(L, x, z, r, 0.55);
      rayures(L.mat, x, 0.55 + (HAUT_PLAFOND - 0.55) / 2, z, r * 0.55, r * 0.55, HAUT_PLAFOND - 0.55, 8, P[0], P[1]);
      L.mat.push([cyl(r * 0.9, r * 0.6, 0.18, 14), M(x, HAUT_PLAFOND - 0.09, z), 0x8a90a8]);
      L.lum.push([new T3.SphereGeometry(0.09, 10, 8), M(x, HAUT_PLAFOND - 0.3, z), P[3]]);
      L.etincelles.push([x, HAUT_PLAFOND, z]);
      L.reflets.push([x, z, 1.6, 1.6, P[3], 0.25]);
    },
    // Cabine du forain au milieu : murs crème à panneaux de couleur, vitre allumée, toit pointu rayé.
    kiosque: function (L, x, z, a, b, P) {
      var h = 1.5;                 // cabine basse et toit peu débordant : on voit les autos qui passent derrière
      L.mat.push([boite(2 * a + 0.16, 0.5, 2 * b + 0.16), M(x, 0.25, z), GOMME]);
      L.mat.push([boite(2 * a + 0.2, 0.05, 2 * b + 0.2), M(x, 0.32, z), 0xffd23f]);
      L.mat.push([boite(2 * a, h, 2 * b), M(x, 0.5 + h / 2, z), 0xfff0d6]);
      for (var f = 0; f < 4; f++) {
        var ang = f * PI / 2, cx = Math.sin(ang), cz = Math.cos(ang);
        L.mat.push([boite(2 * a * 0.7, h * 0.45, 0.04), M(x + cx * (a + 0.01), 0.5 + h * 0.3, z + cz * (b + 0.01), 0, ang, 0), f % 2 ? P[0] : P[2]]);
        L.lum.push([boite(2 * a * 0.6, h * 0.28, 0.03), M(x + cx * (a + 0.03), 0.5 + h * 0.72, z + cz * (b + 0.03), 0, ang, 0), P[3]]);
      }
      // Toit pyramidal à rayures, débordant.
      var R = Math.max(a, b) * 1.15;
      for (var i = 0; i < 8; i++) L.mat.push([new T3.ConeGeometry(R, 0.8, 4, 1, true, PI / 4, PI / 4), M(x, 0.5 + h + 0.4, z, 0, i * PI / 4, 0), i % 2 ? P[1] : P[0]]);
      L.lum.push([new T3.SphereGeometry(0.14, 10, 8), M(x, 0.5 + h + 0.9, z), 0xffd23f]);
      ampoulesLigne(L, x - R * 0.7, z - R * 0.7, x + R * 0.7, z - R * 0.7, 0.5 + h + 0.02, 8);
      ampoulesLigne(L, x - R * 0.7, z + R * 0.7, x + R * 0.7, z + R * 0.7, 0.5 + h + 0.02, 8);
      ampoulesLigne(L, x - R * 0.7, z - R * 0.7, x - R * 0.7, z + R * 0.7, 0.5 + h + 0.02, 8);
      ampoulesLigne(L, x + R * 0.7, z - R * 0.7, x + R * 0.7, z + R * 0.7, 0.5 + h + 0.02, 8);
      L.reflets.push([x, z, 2 * a + 3, 2 * b + 3, P[3], 0.3]);
    },
    // Stand de bonbons : comptoir, bocaux lumineux, auvent rayé, ampoules sous l'auvent.
    stand: function (L, x, z, a, b, P) {
      L.mat.push([boite(2 * a + 0.16, 0.45, 2 * b + 0.16), M(x, 0.225, z), GOMME]);
      L.mat.push([boite(2 * a + 0.2, 0.05, 2 * b + 0.2), M(x, 0.3, z), 0xffd23f]);
      L.mat.push([boite(2 * a, 0.75, 2 * b), M(x, 0.45 + 0.375, z), 0xfff4e8]);
      L.mat.push([boite(2 * a + 0.08, 0.06, 2 * b + 0.08), M(x, 1.23, z), P[0]]);
      for (var i = 0; i < 4; i++) {
        var bx = x + (i % 2 ? 0.5 : -0.5) * a, bz = z + (i < 2 ? 0.5 : -0.5) * b;
        L.lum.push([cyl(0.13, 0.13, 0.32, 10), M(bx, 1.42, bz), CONFETTIS[(i + Math.round(x)) & 7]]);
      }
      // Poteaux d'angle et auvent à rayures (quatre pans).
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { L.mat.push([cyl(0.04, 0.04, 1.2, 6), M(x + c[0] * a * 0.92, 1.85, z + c[1] * b * 0.92), 0xd8dce8]); });
      for (var k = 0; k < 8; k++) L.mat.push([new T3.ConeGeometry(Math.max(a, b) * 1.5, 0.7, 4, 1, true, PI / 4 + k * PI / 4, PI / 4), M(x, 2.7, z), k % 2 ? P[1] : P[0]]);
      ampoulesCercle(L, x, 2.36, z, Math.max(a, b) * 1.15, 12, PI / 4);
      L.reflets.push([x, z, 2 * a + 2.4, 2 * b + 2.4, P[3], 0.3]);
    },
    // Plot de caoutchouc : un gros boudin rond, une bande de couleur, une lampe dessus.
    plot: function (L, x, z, r, b, P) {
      L.mat.push([cyl(r, r + 0.05, 0.62, 24), M(x, 0.31, z), GOMME]);
      L.mat.push([cyl(r + 0.02, r + 0.02, 0.12, 24), M(x, 0.42, z), P[0]]);
      L.mat.push([new T3.SphereGeometry(r, 20, 8, 0, PI * 2, 0, PI / 2), M(x, 0.62, z, 0, 0, 0, 1, 0.3, 1), GOMME]);
      L.lum.push([new T3.SphereGeometry(0.11, 10, 8), M(x, 0.66 + r * 0.3, z), P[3]]);
      L.reflets.push([x, z, 2 * r + 1.4, 2 * r + 1.4, P[3], 0.22]);
    },
    // Long boudin de caoutchouc posé au sol : bouts arrondis, chevrons jaunes et noirs dessus.
    boudin: function (L, x, z, a, b, P) {
      var long = a > b, l = 2 * Math.max(a, b), e = 2 * Math.min(a, b), rot = long ? 0 : PI / 2, h = 0.5;
      L.mat.push([boite(l - e, h, e), M(x, h / 2, z, 0, rot, 0), GOMME]);
      var dx = long ? (l - e) / 2 : 0, dz = long ? 0 : (l - e) / 2;
      L.mat.push([cyl(e / 2, e / 2, h, 16), M(x - dx, h / 2, z - dz), GOMME]);
      L.mat.push([cyl(e / 2, e / 2, h, 16), M(x + dx, h / 2, z + dz), GOMME]);
      var n = Math.max(2, Math.round((l - e) / 0.5));
      for (var i = 0; i < n; i++) {
        var f = (i + 0.5) / n - 0.5, px = x + (long ? f * (l - e) : 0), pz = z + (long ? 0 : f * (l - e));
        L.mat.push([boite((l - e) / n * 0.9, 0.02, e * 0.7), M(px, h + 0.01, pz, 0, rot, 0), i % 2 ? 0x1c1c22 : 0xffd23f]);
      }
      L.lum.push([boite(l - e * 0.6, 0.04, 0.04), M(x, h * 0.55, z + (long ? e / 2 + 0.01 : 0) , 0, rot, 0), P[2]]);
      L.reflets.push([x, z, long ? l + 1 : e + 1.6, long ? e + 1.6 : l + 1, P[2], 0.2]);
    },
    // Petit manège au milieu : plateau tournant de tasses, mât rayé, toit en parasol, ampoules.
    manege: function (L, x, z, r, b, P) {
      L.mat.push([cyl(r + 0.08, r + 0.1, 0.45, 40), M(x, 0.225, z), GOMME]);
      L.mat.push([cyl(r + 0.12, r + 0.12, 0.05, 40), M(x, 0.3, z), 0xffd23f]);
      L.mat.push([cyl(r * 0.16, r * 0.16, 1.8, 16), M(x, 1.35, z), 0xfff0d6]);
      // Toit bas et sans débord : on voit les autos qui passent derrière le manège.
      rayures(L.mat, x, 2.45, z, 0.08, r * 0.95, 0.6, 16, P[0], P[1], true);
      L.lum.push([new T3.SphereGeometry(0.18, 12, 8), M(x, 2.85, z), 0xffd23f]);
      ampoulesCercle(L, x, 2.17, z, r * 0.93, 20);
      L.manege.push([x, z, r]);
      L.reflets.push([x, z, 2 * r + 3, 2 * r + 3, P[3], 0.32]);
    },
    // Massif de lumière dans un coin : socle de caoutchouc, ballons lumineux, étoiles.
    massif: function (L, x, z, a, b, P) {
      L.mat.push([boite(2 * a + 0.16, 0.5, 2 * b + 0.16), M(x, 0.25, z), GOMME]);
      L.mat.push([boite(2 * a + 0.2, 0.05, 2 * b + 0.2), M(x, 0.33, z), 0xffd23f]);
      L.mat.push([boite(2 * a, 0.25, 2 * b), M(x, 0.6, z), 0x2c3a2a]);
      for (var i = 0; i < 9; i++) {
        var bx = x + (hash(i * 7 + Math.round(x * 3)) - 0.5) * a * 1.5, bz = z + (hash(i * 13 + Math.round(z * 5)) - 0.5) * b * 1.5;
        var hh = 1.1 + hash(i * 3 + 1) * 1.1;
        L.mat.push([cyl(0.006, 0.006, hh - 0.7, 4), M(bx, 0.7 + (hh - 0.7) / 2, bz), 0xe0e0e0]);
        L.lum.push([new T3.SphereGeometry(0.2, 12, 10), M(bx, hh + 0.15, bz, 0, 0, 0, 1, 1.2, 1), CONFETTIS[i & 7]]);
      }
      ampoulesLigne(L, x - a, z - b, x + a, z - b, 0.72, 8); ampoulesLigne(L, x - a, z + b, x + a, z + b, 0.72, 8);
      L.reflets.push([x, z, 2 * a + 2, 2 * b + 2, P[3], 0.28]);
    },
  };

  // Piste d'une manche : plancher, boudins du bord, allée, plafond en grille, obstacles (e.ob).
  D.piste = function (e, nomCarte) {
    var P = D.palette(nomCarte), HS = e.HS / 1000, g = new T3.Group();
    var L = { mat: [], lum: [], ampoules: [], reflets: [], etincelles: [], manege: [] };
    var OBJETS = F.O.OBJETS;
    // Plancher d'acier.
    var tex = textureSol().clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = 1000; tex.repeat.set(HS / 2, HS / 2);
    var sol = maille(new T3.PlaneGeometry(2 * HS, 2 * HS), new T3.MeshLambertMaterial({ map: tex, color: 0xd8dcec }));
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    // Peinture au sol : un grand cercle et une étoile à huit branches aux couleurs de la piste.
    var peinture = [];
    peinture.push([new T3.RingGeometry(HS * 0.36, HS * 0.36 + 0.2, 64), null, P[2]]);
    peinture.push([new T3.RingGeometry(HS * 0.8, HS * 0.8 + 0.14, 64), null, P[0]]);
    for (var r = 0; r < 8; r++) peinture.push([new T3.PlaneGeometry(0.12, HS * 0.3), M(Math.cos(r * PI / 4) * HS * 0.58, Math.sin(r * PI / 4) * HS * 0.58, 0, 0, 0, r * PI / 4 + PI / 2), P[r % 2 ? 0 : 2]]);
    var peint = maille(A.fusion(peinture), new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false }));
    peint.rotation.x = -PI / 2; peint.position.y = 0.006; g.add(peint);
    // Boudins de caoutchouc du bord, rail rayé dessus, ampoules qui courent.
    var E = HS + 0.15, l = 2 * HS + 0.3;
    [[0, -E, l, 0.3, 0], [0, E, l, 0.3, 0], [-E, 0, 0.3, l, 1], [E, 0, 0.3, l, 1]].forEach(function (p) {
      L.mat.push([boite(p[2], 0.42, p[3]), M(p[0], 0.21, p[1]), GOMME]);
      var n = Math.round(l / 0.75);
      for (var i = 0; i < n; i++) {
        var f = (i + 0.5) / n - 0.5;
        L.mat.push([boite(p[4] ? 0.34 : l / n, 0.08, p[4] ? l / n : 0.34), M(p[0] + (p[4] ? 0 : f * l), 0.46, p[1] + (p[4] ? f * l : 0)), i % 2 ? P[1] : P[0]]);
      }
      L.lum.push([boite(p[4] ? 0.04 : l, 0.03, p[4] ? l : 0.04), M(p[0] + (p[4] ? -Math.sign(p[0]) * 0.16 : 0), 0.3, p[1] + (p[4] ? 0 : -Math.sign(p[1]) * 0.16)), P[2]]);
    });
    for (var c = 0; c < 4; c++) {
      var sx = c & 1 ? 1 : -1, sz = c & 2 ? 1 : -1;
      ampoulesLigne(L, sx * E, sz * E, -sx * E, sz * E, 0.52, Math.round(l / 0.5));
    }
    // Allée de planches autour, jusqu'à la barrière de la foule.
    var AL = 12.6, tp = texturePlanches().clone(); tp.needsUpdate = true; tp.wrapS = tp.wrapT = 1000;
    var largeur = AL - E - 0.15;
    tp.repeat.set(1, 1);
    var allee = [];
    [[0, -(E + 0.15 + largeur / 2), 2 * AL, largeur], [0, E + 0.15 + largeur / 2, 2 * AL, largeur],
      [-(E + 0.15 + largeur / 2), 0, largeur, 2 * (E + 0.15)], [E + 0.15 + largeur / 2, 0, largeur, 2 * (E + 0.15)]].forEach(function (p) {
      var geo = new T3.PlaneGeometry(p[2], p[3]), u = geo.attributes.uv;
      for (var i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * p[2] / 3, u.getY(i) * p[3] / 3);
      allee.push([geo, M(p[0], -p[1], 0), 0xffffff]);
    });
    var alleeM = maille(A.fusion(allee, { uv: true }), new T3.MeshLambertMaterial({ map: tp, color: 0xc8b8a8 }));
    alleeM.rotation.x = -PI / 2; alleeM.position.y = -0.01; alleeM.receiveShadow = true; g.add(alleeM);
    // Plafond : grille d'acier au-dessus de la piste, cadre rouge, quatre colonnes rayées aux coins.
    var HC = HAUT_PLAFOND, pas = 1.5, n = Math.round(2 * E / pas);
    var grille = [];
    for (var i = 0; i <= n; i++) {
      var q = -E + i * 2 * E / n;
      grille.push([boite(2 * E, 0.03, 0.03), M(0, HC, q), 0x6a7290]);
      grille.push([boite(0.03, 0.03, 2 * E), M(q, HC, 0), 0x6a7290]);
    }
    // Grille sombre et à demi transparente : on voit le jeu au travers, depuis la caméra plongeante.
    var matGrille = new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false });
    g.add(maille(A.fusion(grille), matGrille));
    [[0, -E, 2 * E + 0.5, 0.22], [0, E, 2 * E + 0.5, 0.22], [-E, 0, 0.22, 2 * E + 0.5], [E, 0, 0.22, 2 * E + 0.5]].forEach(function (p) {
      L.mat.push([boite(p[2], 0.3, p[3]), M(p[0], HC + 0.05, p[1]), P[0]]);
    });
    for (c = 0; c < 4; c++) {
      var cx = (c & 1 ? 1 : -1) * (E + 0.45), cz = (c & 2 ? 1 : -1) * (E + 0.45);
      rayures(L.mat, cx, HC / 2, cz, 0.2, 0.2, HC, 10, P[0], P[1]);
      L.mat.push([cyl(0.3, 0.32, 0.3, 16), M(cx, 0.15, cz), 0x40434f]);
      L.lum.push([new T3.SphereGeometry(0.2, 12, 8), M(cx, HC + 0.38, cz), P[3]]);
      L.etincelles.push([cx * 0.5, HC, cz * 0.5]);
    }
    // Guirlandes qui pendent du cadre, d'une colonne à l'autre.
    for (c = 0; c < 4; c++) {
      var ax = c & 1 ? 1 : -1, az = c & 2 ? 1 : -1;
      if (c === 0 || c === 3) { ampoulesLigne(L, -E, az * E, E, az * E, HC - 0.12, 24, 0.55); }
      if (c === 0 || c === 3) { ampoulesLigne(L, ax * E, -E, ax * E, E, HC - 0.12, 24, 0.55); }
    }
    // Obstacles.
    var ob = e.ob;
    for (i = 0; i < ob.length; i += 6) {
      var nom = OBJETS[ob[i + 5]], f = OBJ[nom], x0 = ob[i + 1] / 1000, z0 = ob[i + 2] / 1000, a = ob[i + 3] / 1000, b = ob[i + 4] / 1000;
      if (f) f(L, x0, z0, a, b, P);
    }
    // Fusion : une forme éclairée, une forme lumineuse.
    var matSolide = A.matiere(0xffffff, { vertexColors: true, bord: 0.4, teinteBord: A.melange(P[3], 0xffffff, 0.4) });
    var solide = maille(A.fusion(L.mat), matSolide);
    solide.castShadow = A.qualite > 1; solide.receiveShadow = true; g.add(solide);
    if (L.lum.length) g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    // Reflets : taches de lumière sur le plancher.
    if (L.reflets.length) {
      var lr = L.reflets.map(function (rf) { return [new T3.PlaneGeometry(1, 1), M(rf[0], 0.01, rf[1], -PI / 2, 0, 0, rf[2], rf[3], 1), A.melange(0x000000, rf[4], rf[5])]; });
      g.add(maille(A.fusion(lr, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true })));
    }
    // Ampoules : de petites boules qui s'allument à tour de rôle.
    var ampoules = null;
    if (L.ampoules.length) {
      ampoules = new T3.InstancedMesh(new T3.SphereGeometry(0.055, 8, 6), new T3.MeshBasicMaterial({ color: 0xffffff }), L.ampoules.length);
      var cc = new T3.Color();
      L.ampoules.forEach(function (p, k) { ampoules.setMatrixAt(k, M(p[0], p[1], p[2])); ampoules.setColorAt(k, cc.setHex(p[3])); });
      ampoules.userData.l = L.ampoules;
      g.add(ampoules);
    }
    // Petit manège qui tourne : tasses colorées sur le plateau.
    var tasses = null;
    if (L.manege.length) {
      var mg = L.manege[0], lt = [];
      for (var t = 0; t < 6; t++) {
        var at = t * PI / 3, rr = mg[2] * 0.62;
        lt.push([cyl(0.32, 0.22, 0.34, 14), M(Math.cos(at) * rr, 0.62, Math.sin(at) * rr), CONFETTIS[t]]);
        lt.push([new T3.TorusGeometry(0.32, 0.04, 6, 16), M(Math.cos(at) * rr, 0.79, Math.sin(at) * rr, PI / 2, 0, 0), 0xffffff]);
      }
      lt.push([cyl(mg[2] * 0.95, mg[2] * 0.95, 0.06, 32), M(0, 0.46, 0), 0xfff0d6]);
      tasses = maille(A.fusion(lt), A.matiere(0xffffff, { vertexColors: true, bord: 0.5 }));
      tasses.position.set(mg[0], 0, mg[1]); tasses.castShadow = A.qualite > 1;
      g.add(tasses);
    }
    var t0 = hash(e.ca * 7 + 3) * 10, cAmp = new T3.Color();
    return {
      groupe: g, P: P, etincelles: L.etincelles, E: E,
      maj: function (tt) {
        var u = tt + t0;
        if (tasses) tasses.rotation.y = u * 0.5;
        if (ampoules) {
          // Les ampoules s'allument par vagues qui font le tour.
          var l = ampoules.userData.l, phase = Math.floor(u * 6);
          for (var k = 0; k < l.length; k++) {
            var on = (k + phase) % 3 !== 0;
            ampoules.setColorAt(k, cAmp.setHex(l[k][3]).multiplyScalar(on ? 1 : 0.35));
          }
          if (ampoules.instanceColor) ampoules.instanceColor.needsUpdate = true;
        }
      },
    };
  };

  // --- La fête foraine autour -----------------------------------------------------------------------
  // Foule derrière la barrière, baraques à rayures, grande roue, manège de chevaux de bois, chaises
  // volantes, réverbères et guirlandes, sol de la foire, ciel étoilé et feux d'artifice.
  D.foire = function () {
    var g = new T3.Group(), L = { mat: [], lum: [], ampoules: [], reflets: [] };
    // Sol de la foire : terre battue sombre, taches de lumière chaude devant les baraques.
    var sol = maille(new T3.PlaneGeometry(420, 420), new T3.MeshLambertMaterial({ color: 0x2a2433 }));
    sol.rotation.x = -PI / 2; sol.position.y = -0.03; sol.receiveShadow = true; g.add(sol);
    // Barrière blanche et rouge autour de l'allée.
    var B = 12.8;
    for (var c = 0; c < 4; c++) {
      var hor = c < 2, s = c % 2 ? 1 : -1;
      L.mat.push([boite(hor ? 2 * B : 0.08, 0.08, hor ? 0.08 : 2 * B), M(hor ? 0 : s * B, 1.0, hor ? s * B : 0), 0xe8343f]);
      L.mat.push([boite(hor ? 2 * B : 0.06, 0.06, hor ? 0.06 : 2 * B), M(hor ? 0 : s * B, 0.55, hor ? s * B : 0), 0xfff1d6]);
      for (var k = 0; k <= 16; k++) {
        var q = -B + k * 2 * B / 16;
        L.mat.push([boite(0.08, 1.05, 0.08), M(hor ? q : s * B, 0.52, hor ? s * B : q), 0xfff1d6]);
      }
    }
    // Foule : des spectateurs ronds (corps teinté, tête, petits bras levés), derrière la barrière.
    var places = [], couleurs = [0xff4f5e, 0x3d8bff, 0xffc533, 0x3fcf5e, 0xa463f2, 0xff8a2a, 0xff6fcf, 0x22c7c0, 0xfff1d6];
    for (c = 0; c < 4; c++) {
      for (var rang = 0; rang < 3; rang++) {
        var nb = 34 - rang * 2;
        for (k = 0; k < nb; k++) {
          var f = (k + 0.5) / nb, d = B + 0.9 + rang * 0.85 + hash(c * 97 + rang * 13 + k) * 0.25;
          var lat = (f - 0.5) * 2 * (B + 0.5) + (hash(k * 7 + c) - 0.5) * 0.3;
          var x = c === 0 ? lat : c === 1 ? lat : c === 2 ? -d : d, z = c === 0 ? -d : c === 1 ? d : lat;
          var cap = c === 0 ? 0 : c === 1 ? PI : c === 2 ? PI / 2 : -PI / 2;
          places.push({ x: x, y: rang * 0.22, z: z, cap: cap, couleur: couleurs[Math.floor(hash(c * 31 + k * 5 + rang) * couleurs.length)], taille: 0.9 + hash(k * 3 + c * 11 + rang) * 0.3 });
        }
      }
    }
    var corps = A.fusion([
      [new T3.SphereGeometry(0.17, 12, 10), M(0, 1.32, 0), 0xf0c8a0],
      [cyl(0.15, 0.16, 0.1, 10), M(0, 1.45, 0), 0x3a2a24],
      [cyl(0.05, 0.05, 0.62, 6), M(0, 0.31, 0), 0x2a2c3a],
    ]);
    var habit = A.fusion([
      [cyl(0.16, 0.2, 0.55, 12), M(0, 0.9, 0), 0xffffff],
      [cyl(0.045, 0.04, 0.4, 6), M(-0.2, 1.25, 0, 0, 0, 0.5), 0xffffff],
      [cyl(0.045, 0.04, 0.4, 6), M(0.2, 1.25, 0, 0, 0, -0.5), 0xffffff],
    ]);
    var foule = A.foule(corps, habit, places, { saut: 0.08, sautFort: 0.4 });
    g.add(foule.groupe);
    // Réverbères aux coins de l'allée et guirlandes d'un réverbère à l'autre.
    var R0 = B + 4.6, rev = [];
    for (k = 0; k < 8; k++) {
      var an = k * PI / 4 + PI / 8, rx = Math.cos(an) * R0 * 1.08, rz = Math.sin(an) * R0 * 1.08;
      rev.push([rx, rz]);
      L.mat.push([cyl(0.08, 0.12, 5.2, 8), M(rx, 2.6, rz), 0x30323c]);
      L.lum.push([new T3.SphereGeometry(0.28, 12, 10), M(rx, 5.3, rz), 0xffe0a8]);
      L.reflets.push([rx, rz, 7, 7, 0xffc070, 0.35]);
    }
    for (k = 0; k < 8; k++) {
      var p0 = rev[k], p1 = rev[(k + 1) % 8];
      ampoulesLigne(L, p0[0], p0[1], p1[0], p1[1], 5.0, 22, 1.2);
      // Guirlande du réverbère vers le coin du plafond de la piste.
      if (k % 2 === 0) { var ca = Math.round(Math.cos(k * PI / 4 + PI / 8)) || 1, sa = Math.round(Math.sin(k * PI / 4 + PI / 8)) || 1; ampoulesLigne(L, p0[0], p0[1], ca * 11, sa * 11, 4.4, 14, 0.8); }
    }
    // Baraques à rayures en cercle (sans enseigne écrite : auvent, comptoir allumé, lots en boules).
    var baraques = 14;
    for (k = 0; k < baraques; k++) {
      var ab = k * PI * 2 / baraques + 0.13, db = 27 + hash(k * 5) * 6;
      if (Math.abs(Math.sin(ab + 0.5)) < 0.12) continue;
      var bx = Math.cos(ab) * db, bz = Math.sin(ab) * db, face = Math.atan2(-bx, -bz);
      var col = CONFETTIS[k & 7], larg = 3.4 + hash(k * 9) * 1.4;
      var mf = new T3.Matrix4().makeRotationY(face);
      function poser(geo, lx, ly, lz) { var m = new T3.Matrix4().makeTranslation(lx, ly, lz); m.premultiply(mf); m.premultiply(new T3.Matrix4().makeTranslation(bx, 0, bz)); return m; }
      L.mat.push([boite(larg, 2.4, 2.2), poser(null, 0, 1.2, 0), 0xf4e6d0]);
      L.mat.push([boite(larg * 0.9, 0.9, 0.08), poser(null, 0, 1.0, 1.12), sombre(col, 0.35)]);
      L.lum.push([boite(larg * 0.86, 0.7, 0.05), poser(null, 0, 1.75, 1.08), clair(col, 0.55)]);
      for (var r2 = 0; r2 < 8; r2++) L.mat.push([boite(larg / 8, 0.08, 1.3), poser(null, -larg / 2 + (r2 + 0.5) * larg / 8, 2.55, 1.4), r2 % 2 ? 0xfff6e8 : col]);
      for (var lot = 0; lot < 5; lot++) L.lum.push([new T3.SphereGeometry(0.16, 10, 8), poser(null, -larg * 0.35 + lot * larg * 0.175, 1.6, 1.15), CONFETTIS[(lot + k) & 7]]);
      L.reflets.push([bx + Math.sin(face) * 2.2, bz + Math.cos(face) * 2.2, larg + 2, 4, clair(col, 0.4), 0.4]);
    }
    // Grande roue (elle tourne), sur son pied en A.
    var roue = new T3.Group(), RR = 13;
    roue.position.set(-34, RR + 2.5, -40);
    roue.rotation.y = 0.65;
    var rl = [];
    rl.push([new T3.TorusGeometry(RR, 0.2, 8, 72), null, 0xf4f0ff]);
    rl.push([new T3.TorusGeometry(RR * 0.92, 0.12, 6, 72), null, 0xe8343f]);
    for (k = 0; k < 16; k++) rl.push([boite(0.12, RR, 0.12), M(Math.cos(k * PI / 8) * RR / 2, Math.sin(k * PI / 8) * RR / 2, 0, 0, 0, k * PI / 8 - PI / 2), 0xd8dce8]);
    rl.push([cyl(0.9, 0.9, 1.2, 16), M(0, 0, 0, PI / 2, 0, 0), 0xffd23f]);
    roue.add(maille(A.fusion(rl), A.matiere(0xffffff, { vertexColors: true, bord: 0.4, emissive: 0x18141e })));
    var ampRoue = new T3.InstancedMesh(new T3.SphereGeometry(0.22, 8, 6), new T3.MeshBasicMaterial({ color: 0xffffff }), 48);
    for (k = 0; k < 48; k++) { ampRoue.setMatrixAt(k, M(Math.cos(k * PI / 24) * RR, Math.sin(k * PI / 24) * RR, 0.25)); ampRoue.setColorAt(k, new T3.Color(AMPOULES[k % AMPOULES.length])); }
    roue.add(ampRoue);
    g.add(roue);
    // Nacelles : elles restent droites pendant que la roue tourne.
    var nacelles = new T3.InstancedMesh(A.fusion([
      [cyl(0.9, 0.75, 1.0, 12), M(0, -1.3, 0), 0xffffff],
      [cyl(0.95, 0.1, 0.5, 12), M(0, -0.5, 0), 0xffffff],
      [cyl(0.04, 0.04, 0.9, 4), M(0, -0.4, 0), 0x666666],
    ]), A.matiere(0xffffff, { vertexColors: true, bord: 0.5 }), 16);
    for (k = 0; k < 16; k++) nacelles.setColorAt(k, new T3.Color(CONFETTIS[k & 7]));
    g.add(nacelles);
    // Pied de la grande roue.
    var pied = [];
    [-1, 1].forEach(function (s) {
      pied.push([boite(0.35, RR + 3.4, 0.35), M(0, (RR + 2.5) / 2, 0, 0, 0, s * 0.32), 0xc8ccd8]);
      pied.push([boite(0.35, RR + 3.4, 0.35), M(0, (RR + 2.5) / 2, 0, s * 0.18, 0, s * 0.32), 0xc8ccd8]);
    });
    var piedM = maille(A.fusion(pied), A.matiere(0xffffff, { vertexColors: true }));
    piedM.position.set(-34, 0, -40); piedM.rotation.y = 0.65; g.add(piedM);
    // Manège de chevaux de bois : plateau, chevaux qui montent et descendent, toit rayé à ampoules.
    var carrousel = new T3.Group(); carrousel.position.set(36, 0, -30); g.add(carrousel);
    var cl = [];
    cl.push([cyl(6, 6.2, 0.6, 40), M(0, 0.3, 0), 0x6a3a5a]);
    cl.push([cyl(1.0, 1.0, 4.4, 20), M(0, 2.8, 0), 0xffd23f]);
    rayures(cl, 0, 5.4, 0, 0.3, 6.6, 1.6, 20, 0xe8343f, 0xfff1d6, true);
    cl.push([cyl(6.6, 6.6, 0.5, 40, true), M(0, 4.4, 0), 0xffd23f]);
    carrousel.add(maille(A.fusion(cl), A.matiere(0xffffff, { vertexColors: true, bord: 0.4, emissive: 0x201010 })));
    var tournant = new T3.Group(); carrousel.add(tournant);
    var chevaux = [];
    var geoCheval = A.fusion([
      [boite(0.35, 0.4, 1.0), M(0, 0, 0), 0xffffff],
      [boite(0.26, 0.55, 0.3), M(0, 0.35, 0.45, -0.4, 0, 0), 0xffffff],
      [boite(0.22, 0.2, 0.42), M(0, 0.6, 0.62, 0.2, 0, 0), 0xffffff],
      [boite(0.08, 0.45, 0.08), M(-0.1, -0.35, 0.35, 0.4, 0, 0), 0xffffff], [boite(0.08, 0.45, 0.08), M(0.1, -0.35, -0.35, -0.4, 0, 0), 0xffffff],
      [boite(0.06, 0.3, 0.3), M(0, 0.4, 0.2, 0.3, 0, 0), 0xffd23f],
      [cyl(0.03, 0.03, 4, 6), M(0, 0.9, 0), 0xffd23f],
    ]);
    var matCheval = A.matiere(0xffffff, { vertexColors: true, bord: 0.5 });
    for (k = 0; k < 12; k++) {
      var ch = maille(geoCheval, k % 3 ? matCheval : A.matiere(CONFETTIS[k & 7], { vertexColors: true, bord: 0.5 }));
      var ak = k * PI / 6;
      ch.position.set(Math.cos(ak) * 4.6, 1.6, Math.sin(ak) * 4.6); ch.rotation.y = -ak; tournant.add(ch); chevaux.push(ch);
    }
    ampoulesCercle({ ampoules: L.ampoules }, 36, 4.2, -30, 6.7, 40);
    // Chaises volantes : une tour, un chapeau qui tourne, des chaises qui s'envolent vers l'extérieur.
    var chaises = new T3.Group(); chaises.position.set(30, 0, 34); g.add(chaises);
    chaises.add(maille(A.fusion([
      [cyl(0.8, 1.2, 10, 16), M(0, 5, 0), 0xc8ccd8],
      [cyl(2.6, 2.6, 0.8, 20), M(0, 0.4, 0), 0x3a3a4a],
    ]), A.matiere(0xffffff, { vertexColors: true, bord: 0.4 })));
    var chapeau = new T3.Group(); chapeau.position.y = 10.2; chaises.add(chapeau);
    var hl = [];
    rayures(hl, 0, 0, 0, 0.4, 5.4, 1.4, 16, 0x3fd2ff, 0xfff1d6, true);
    chapeau.add(maille(A.fusion(hl), A.matiere(0xffffff, { vertexColors: true, bord: 0.4, emissive: 0x101820 })));
    var sieges = [];
    var geoSiege = A.fusion([[cyl(0.02, 0.02, 4, 4), M(0, 2, 0), 0xdddddd], [boite(0.55, 0.1, 0.5), M(0, 0, 0), 0xffffff], [boite(0.55, 0.5, 0.08), M(0, 0.25, -0.22), 0xffffff]]);
    var matSiege = A.matiere(0xffffff, { vertexColors: true, bord: 0.4 });
    for (k = 0; k < 14; k++) {
      var pivotS = new T3.Group(); pivotS.rotation.y = k * PI * 2 / 14; chapeau.add(pivotS);
      var siege = maille(geoSiege, matSiege); siege.position.set(0, -4.6, 4.6);
      var porte = new T3.Group(); porte.position.set(0, 0, 4.6); pivotS.add(porte);
      siege.position.set(0, -4.2, 0); porte.add(siege); sieges.push(porte);
      siege.material = A.matiere(CONFETTIS[k & 7], { vertexColors: true, bord: 0.4 });
    }
    ampoulesCercle({ ampoules: L.ampoules }, 30, 9.6, 34, 5.4, 30);
    // Toutes les formes fixes.
    g.add(maille(A.fusion(L.mat), A.matiere(0xffffff, { vertexColors: true, bord: 0.35 })));
    g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    var lr = L.reflets.map(function (rf) { return [new T3.PlaneGeometry(1, 1), M(rf[0], 0.0, rf[1], -PI / 2, 0, 0, rf[2], rf[3], 1), A.melange(0x000000, rf[4], rf[5])]; });
    g.add(maille(A.fusion(lr), additif(0xffffff, { map: A.halo(), vertexColors: true })));
    var amp = new T3.InstancedMesh(new T3.SphereGeometry(0.09, 8, 6), new T3.MeshBasicMaterial({ color: 0xffffff }), L.ampoules.length);
    var cc = new T3.Color();
    L.ampoules.forEach(function (p, k) { amp.setMatrixAt(k, M(p[0], p[1], p[2])); amp.setColorAt(k, cc.setHex(p[3])); });
    g.add(amp);
    // Ciel : étoiles, lune, feux d'artifice (gerbes de points qui s'ouvrent au-dessus de la foire).
    g.add(etoiles(A.qualite > 1 ? 700 : 380, 280));
    var lune = maille(new T3.PlaneGeometry(36, 36), additif(0xfff0d0, { map: A.halo(), opacity: 0.5, fog: false }), 110, 95, -180);
    lune.lookAt(0, 0, 0); g.add(lune);
    var disque = maille(new T3.CircleGeometry(6, 32), new T3.MeshBasicMaterial({ color: 0xfff6e0, fog: false }), 109.5, 94.8, -179);
    disque.lookAt(0, 0, 0); g.add(disque);
    var NF = 3, NB = 70, pf = new Float32Array(NF * NB * 3), cf = new Float32Array(NF * NB * 3);
    var geoF = new T3.BufferGeometry();
    geoF.setAttribute('position', new T3.BufferAttribute(pf, 3)); geoF.setAttribute('color', new T3.BufferAttribute(cf, 3));
    var feux = new T3.Points(geoF, new T3.PointsMaterial({ size: 1.4, map: A.halo(), transparent: true, depthWrite: false, vertexColors: true, blending: T3.AdditiveBlending, fog: false }));
    feux.frustumCulled = false; g.add(feux);
    var gerbes = []; for (k = 0; k < NF; k++) gerbes.push({ t: 9 + k * 1.3, x: 0, y: 0, z: 0, c: 0, v: [] });
    for (k = 0; k < NF; k++) for (var j = 0; j < NB; j++) {
      var u1 = hash(k * 311 + j * 7) * 2 - 1, u2 = hash(k * 173 + j * 13) * PI * 2, rr = Math.sqrt(1 - u1 * u1);
      gerbes[k].v.push([Math.cos(u2) * rr, u1, Math.sin(u2) * rr]);
    }
    var tmp = new T3.Object3D(), mi = new T3.Matrix4(), cAmp = new T3.Color(), nAmp = L.ampoules.length;
    var compte = 0;
    return {
      groupe: g, foule: foule,
      maj: function (t, dt) {
        // Grande roue et ses nacelles.
        roue.rotation.z = t * 0.07;
        roue.updateMatrixWorld();
        for (var k = 0; k < 16; k++) {
          var a = t * 0.07 + k * PI / 8;
          A.v3.set(Math.cos(a) * RR, Math.sin(a) * RR, 0).applyMatrix4(mi.makeRotationY(0.65));
          tmp.position.set(-34 + A.v3.x, RR + 2.5 + A.v3.y, -40 + A.v3.z); tmp.rotation.set(0, 0.65, Math.sin(t * 0.9 + k) * 0.05); tmp.scale.setScalar(1); tmp.updateMatrix();
          nacelles.setMatrixAt(k, tmp.matrix);
        }
        nacelles.instanceMatrix.needsUpdate = true;
        // Manège : il tourne, les chevaux montent et descendent.
        tournant.rotation.y = t * 0.35;
        for (k = 0; k < chevaux.length; k++) chevaux[k].position.y = 1.6 + Math.sin(t * 2.2 + k * 1.7) * 0.35;
        // Chaises volantes : elles s'écartent quand le chapeau tourne vite.
        var vite = 0.6 + 0.4 * Math.sin(t * 0.15);
        chapeau.rotation.y = t * 1.1;
        chapeau.rotation.z = Math.sin(t * 0.5) * 0.06;
        for (k = 0; k < sieges.length; k++) sieges[k].rotation.x = -0.25 - 0.45 * vite;
        // Ampoules de la foire : vagues lentes.
        compte++;
        if (A.qualite > 0 || compte % 3 === 0) {
          var ph = Math.floor(t * 4);
          for (k = 0; k < nAmp; k++) amp.setColorAt(k, cAmp.setHex(L.ampoules[k][3]).multiplyScalar((k + ph) % 4 ? 1 : 0.4));
          if (amp.instanceColor) amp.instanceColor.needsUpdate = true;
          for (k = 0; k < 48; k++) ampRoue.setColorAt(k, cAmp.setHex(AMPOULES[(k + ph) % AMPOULES.length]));
          if (ampRoue.instanceColor) ampRoue.instanceColor.needsUpdate = true;
        }
        foule.maj(t, dt);
        // Feux d'artifice.
        var p = feux.geometry.attributes.position, q = feux.geometry.attributes.color;
        for (k = 0; k < NF; k++) {
          var G = gerbes[k];
          G.t += dt || 0.016;
          if (G.t > 4.2) {
            G.t = 0; var h = hash(Math.floor(t * 10) + k * 77);
            G.x = -60 + h * 120; G.y = 45 + hash(k + Math.floor(t)) * 25; G.z = -70 - hash(k * 3 + Math.floor(t * 3)) * 40; G.c = CONFETTIS[Math.floor(h * 6)];
          }
          var f = Math.min(1, G.t / 1.4), r = (1 - (1 - f) * (1 - f)) * 14, chute = G.t * G.t * 0.6, lum = G.t < 2.4 ? 1 - G.t / 2.4 : 0;
          cAmp.setHex(G.c).multiplyScalar(lum);
          for (var j = 0; j < NB; j++) {
            var i3 = (k * NB + j) * 3, v = G.v[j];
            p.array[i3] = G.x + v[0] * r; p.array[i3 + 1] = G.y + v[1] * r - chute; p.array[i3 + 2] = G.z + v[2] * r;
            q.array[i3] = cAmp.r; q.array[i3 + 1] = cAmp.g; q.array[i3 + 2] = cAmp.b;
          }
        }
        p.needsUpdate = true; q.needsUpdate = true;
      },
    };
  };
})();
