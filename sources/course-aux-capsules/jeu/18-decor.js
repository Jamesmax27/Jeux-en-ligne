/*
 * 18-decor (Course aux Capsules) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - cadet()   : un cadet de la station en combinaison claire et casque bulle, la couleur de son équipe aux
 *                épaules, au col du casque, sur la poitrine et sous les semelles ; articulé pour courir,
 *                sauter, charger, culbuter et flotter ;
 *  - piste(P)  : le couloir d'un parcours : sol en plaques (les trous montrent le vide et les étoiles, bords
 *                éclairés), murs à hublots, gyrophares rouges, sas, portes blindées, plaques électriques,
 *                rayons, pylônes, zones sans gravité, ventilateurs, dalles turbo, conduits, caisses, ligne
 *                de départ, ligne d'arrivée et baie des huit capsules ; autour, la coque de la station.
 * Repère : 1 = un mètre ; x de la gauche à la droite du couloir, z = −d (l'arrivée est vers −z, en haut de
 * l'écran), y vers le haut ; le sol est à y = 0. Aucune lettre ni aucun chiffre dessinés.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI, K = 1 / 1000;
  var D = F.decor = {};
  var hash = F.hash;
  var HW = O.HW * K;                                 // demi-largeur du couloir (m)
  var MUR = 0.5, HAUT_MUR = 2.4;                     // épaisseur et hauteur des murs

  function Z(d) { return -d * K; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  // Plan couché sur le sol (sa face vers le haut), uv à l'échelle : su et sv mètres par image.
  function planSol(l, p, su, sv) {
    var g = new T3.PlaneGeometry(l, p);
    g.rotateX(-PI / 2);
    if (su) { var u = g.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * l / su, u.getY(i) * p / sv); }
    return g;
  }
  D.planSol = planSol;

  // --- Textures peintes par le code ---------------------------------------------------------------------
  var tex = {};
  // Plaques du pont (4 m de côté) : tôles sombres, joints clairs, rivets, rainures antidérapantes, une grille.
  function textureSol() {
    if (tex.sol) return tex.sol;
    tex.sol = A.toile(512, function (c, n) {
      c.fillStyle = '#4b525e'; c.fillRect(0, 0, n, n);
      var d = n / 2, i, j;
      for (i = 0; i < 2; i++) for (j = 0; j < 2; j++) {
        var h = hash(i * 7 + j * 31 + 5), v = 74 + Math.floor(h * 14);
        c.fillStyle = 'rgb(' + v + ',' + (v + 5) + ',' + (v + 16) + ')';
        c.fillRect(i * d + 4, j * d + 4, d - 8, d - 8);
        // Usure et taches.
        for (var g = 0; g < 90; g++) {
          var gx = i * d + hash(i * 97 + j * 13 + g * 3) * d, gy = j * d + hash(i * 41 + j * 77 + g * 5) * d, l = Math.floor(hash(g + i * 3 + j) * 22);
          c.fillStyle = 'rgba(' + (40 + l) + ',' + (44 + l) + ',' + (54 + l) + ',0.35)'; c.fillRect(gx, gy, 3, 3);
        }
        // Rainures antidérapantes en losanges.
        c.strokeStyle = 'rgba(30,34,42,0.35)'; c.lineWidth = 2;
        for (var r = 0; r < 9; r++) {
          var rx = i * d + 20 + (r % 3) * 70 + (Math.floor(r / 3) % 2) * 35, ry = j * d + 26 + Math.floor(r / 3) * 76;
          c.beginPath(); c.moveTo(rx, ry); c.lineTo(rx + 18, ry + 8); c.moveTo(rx + 18, ry); c.lineTo(rx, ry + 8); c.stroke();
        }
        // Rivets aux coins.
        c.fillStyle = 'rgba(170,180,200,0.55)';
        [[10, 10], [d - 14, 10], [10, d - 14], [d - 14, d - 14]].forEach(function (p) { c.beginPath(); c.arc(i * d + p[0] + 2, j * d + p[1] + 2, 3, 0, PI * 2); c.fill(); });
      }
      // Joints entre les tôles.
      c.strokeStyle = '#2a2f38'; c.lineWidth = 6;
      for (i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(i * d, 0); c.lineTo(i * d, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d); c.lineTo(n, i * d); c.stroke(); }
      c.strokeStyle = 'rgba(150,160,180,0.25)'; c.lineWidth = 2;
      for (i = 0; i <= 2; i++) { c.beginPath(); c.moveTo(i * d + 4, 0); c.lineTo(i * d + 4, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d + 4); c.lineTo(n, i * d + 4); c.stroke(); }
      // Une grille d'aération.
      c.fillStyle = '#1d2128'; c.fillRect(d * 1.3, d * 0.3, d * 0.4, d * 0.22);
      c.strokeStyle = '#5c6576'; c.lineWidth = 3;
      for (i = 0; i < 7; i++) { c.beginPath(); c.moveTo(d * 1.32 + i * d * 0.055, d * 0.32); c.lineTo(d * 1.32 + i * d * 0.055, d * 0.5); c.stroke(); }
    });
    tex.sol.wrapS = tex.sol.wrapT = 1000;
    return tex.sol;
  }
  // Ciel d'étoiles (pour le vide sous les trous, les hublots et la baie), en carrelage.
  function textureEtoiles() {
    if (tex.etoiles) return tex.etoiles;
    tex.etoiles = A.toile(512, function (c, n) {
      c.fillStyle = '#02030a'; c.fillRect(0, 0, n, n);
      // Voile de nébuleuse très léger.
      for (var b = 0; b < 5; b++) {
        var x = hash(b * 13 + 1) * n, y = hash(b * 29 + 4) * n, r = n * (0.18 + hash(b + 9) * 0.2);
        var g = c.createRadialGradient(x, y, 0, x, y, r), teinte = b % 2 ? '70,40,120' : '30,60,120';
        g.addColorStop(0, 'rgba(' + teinte + ',0.28)'); g.addColorStop(1, 'rgba(' + teinte + ',0)');
        c.fillStyle = g; c.fillRect(0, 0, n, n);
      }
      for (var i = 0; i < 520; i++) {
        var sx = hash(i * 3 + 1) * n, sy = hash(i * 7 + 2) * n, s = hash(i * 11 + 3), a = 0.35 + hash(i * 5) * 0.65;
        c.fillStyle = s > 0.93 ? 'rgba(255,220,190,' + a + ')' : s > 0.86 ? 'rgba(180,200,255,' + a + ')' : 'rgba(235,240,255,' + a + ')';
        var t = s > 0.97 ? 3 : s > 0.8 ? 2 : 1;
        c.fillRect(sx, sy, t, t);
      }
    });
    tex.etoiles.wrapS = tex.etoiles.wrapT = 1000;
    return tex.etoiles;
  }
  D.textureEtoiles = textureEtoiles;
  // Chevrons jaunes des dalles turbo (pointés vers le haut de l'image : vers l'arrivée).
  function textureChevrons() {
    if (tex.chevrons) return tex.chevrons;
    tex.chevrons = A.toile(128, function (c, n) {
      c.fillStyle = '#3a2a00'; c.fillRect(0, 0, n, n);
      c.fillStyle = '#ffd21f';
      c.beginPath(); c.moveTo(n * 0.5, n * 0.08); c.lineTo(n * 0.95, n * 0.5); c.lineTo(n * 0.95, n * 0.78); c.lineTo(n * 0.5, n * 0.36); c.lineTo(n * 0.05, n * 0.78); c.lineTo(n * 0.05, n * 0.5); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,220,0.8)';
      c.beginPath(); c.moveTo(n * 0.5, n * 0.14); c.lineTo(n * 0.88, n * 0.5); c.lineTo(n * 0.88, n * 0.56); c.lineTo(n * 0.5, n * 0.22); c.lineTo(n * 0.12, n * 0.56); c.lineTo(n * 0.12, n * 0.5); c.closePath(); c.fill();
    });
    tex.chevrons.wrapS = tex.chevrons.wrapT = 1000;
    return tex.chevrons;
  }
  // Plaque électrique (2 m) : tôle sombre, plots de contact, bord jaune et noir.
  function texturePlaque() {
    if (tex.plaque) return tex.plaque;
    tex.plaque = A.toile(256, function (c, n) {
      c.fillStyle = '#232833'; c.fillRect(0, 0, n, n);
      c.fillStyle = '#323a49';
      for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { c.fillRect(18 + i * 58, 18 + j * 58, 46, 46); }
      c.fillStyle = '#8a96ad';
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) { c.beginPath(); c.arc(41 + i * 58, 41 + j * 58, 7, 0, PI * 2); c.fill(); }
      c.strokeStyle = 'rgba(120,200,255,0.35)'; c.lineWidth = 2;
      for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(41 + i * 58, 0); c.lineTo(41 + i * 58, n); c.stroke(); c.beginPath(); c.moveTo(0, 41 + i * 58); c.lineTo(n, 41 + i * 58); c.stroke(); }
    });
    tex.plaque.wrapS = tex.plaque.wrapT = 1000;
    return tex.plaque;
  }
  // Arcs électriques (en lumière ajoutée) : traits blancs brisés sur fond noir.
  function textureArcs() {
    if (tex.arcs) return tex.arcs;
    tex.arcs = A.toile(256, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (var a = 0; a < 9; a++) {
        var x = hash(a * 17 + 2) * n, y = hash(a * 31 + 7) * n;
        c.strokeStyle = 'rgba(150,220,255,0.55)'; c.lineWidth = 7; c.shadowColor = '#9fe4ff'; c.shadowBlur = 10;
        c.beginPath(); c.moveTo(x, y);
        var pts = [[x, y]];
        for (var s = 0; s < 6; s++) { x += (hash(a * 7 + s * 3) - 0.5) * 70; y += (hash(a * 13 + s * 5) - 0.5) * 70; pts.push([x, y]); c.lineTo(x, y); }
        c.stroke();
        c.strokeStyle = '#ffffff'; c.lineWidth = 2.2; c.shadowBlur = 4;
        c.beginPath(); pts.forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); c.stroke();
      }
    });
    tex.arcs.wrapS = tex.arcs.wrapT = 1000;
    return tex.arcs;
  }
  // Bande lumineuse : claire au milieu de la hauteur, transparente aux bords (rayons, lueurs allongées).
  function textureBande() {
    if (tex.bande) return tex.bande;
    tex.bande = A.toile(64, function (c, n) {
      var g = c.createLinearGradient(0, 0, 0, n);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
    });
    return tex.bande;
  }
  D.textureBande = textureBande;
  // Vue de l'espace par la grande baie : étoiles, une planète bleue et son liseré de lumière.
  function textureEspace() {
    if (tex.espace) return tex.espace;
    tex.espace = A.toile(512, function (c, n) {
      c.fillStyle = '#03040c'; c.fillRect(0, 0, n, n);
      for (var i = 0; i < 260; i++) {
        var a = 0.3 + hash(i * 5 + 1) * 0.7;
        c.fillStyle = 'rgba(235,240,255,' + a + ')'; c.fillRect(hash(i * 3) * n, hash(i * 7 + 1) * n, hash(i) > 0.9 ? 2 : 1, hash(i) > 0.9 ? 2 : 1);
      }
      var g = c.createRadialGradient(n * 0.62, n * 1.25, n * 0.5, n * 0.62, n * 1.25, n * 0.78);
      g.addColorStop(0, '#1d4f8f'); g.addColorStop(0.75, '#2b6fb8'); g.addColorStop(0.93, '#9fd2ff'); g.addColorStop(1, 'rgba(120,190,255,0)');
      c.fillStyle = g; c.beginPath(); c.arc(n * 0.62, n * 1.25, n * 0.78, 0, PI * 2); c.fill();
      // Nuages de la planète.
      c.strokeStyle = 'rgba(230,240,255,0.25)'; c.lineWidth = 8;
      for (i = 0; i < 6; i++) { c.beginPath(); c.arc(n * 0.62, n * 1.25, n * (0.55 + i * 0.035), PI * (1.2 + hash(i) * 0.1), PI * (1.45 + hash(i + 4) * 0.25)); c.stroke(); }
    });
    return tex.espace;
  }

  // --- Cadet -------------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      bassin: cyl(0.155, 0.14, 0.2, 14),
      ceinture: cyl(0.162, 0.162, 0.07, 16),
      boucle: boite(0.09, 0.06, 0.04),
      torse: cyl(0.19, 0.155, 0.46, 14),
      epaule: new T3.SphereGeometry(0.105, 12, 8),
      bande: boite(0.06, 0.32, 0.03),
      sangle: boite(0.045, 0.5, 0.03),
      col: new T3.TorusGeometry(0.135, 0.04, 8, 20),
      tete: new T3.SphereGeometry(0.105, 16, 12),
      nez: new T3.SphereGeometry(0.02, 6, 4),
      cheveuxCourts: new T3.SphereGeometry(0.112, 14, 8, 0, PI * 2, 0, PI * 0.5),
      queue: cyl(0.035, 0.02, 0.16, 8),
      frisure: new T3.IcosahedronGeometry(0.052, 1),
      frange: boite(0.17, 0.04, 0.06),
      bulle: new T3.SphereGeometry(0.2, 22, 16),
      reflet: new T3.SphereGeometry(0.05, 10, 6),
      bras: cyl(0.056, 0.05, 0.4, 10),
      brasBande: cyl(0.06, 0.06, 0.05, 10),
      gant: new T3.SphereGeometry(0.062, 10, 8),
      jambe: cyl(0.08, 0.066, 0.46, 10),
      botte: boite(0.13, 0.16, 0.23),
      semelle: boite(0.14, 0.03, 0.24),
      genou: boite(0.1, 0.06, 0.05),
      etoile: new T3.IcosahedronGeometry(0.055, 0),
    };
  }
  var ECHELLE = 1.25;
  D.ECHELLE = ECHELLE;
  // Tenue (st, 0 à 63) : coiffure (st & 3), peau ((st >> 2) & 3), teinte de la combinaison ((st >> 4) & 3).
  var PEAUX = [0xf2c9a8, 0xd9a27c, 0xa86c4a, 0x6e4530];
  var CHEVEUX = [0x2a1d16, 0x6b4425, 0xd9b45c, 0x1a1a22, 0xb5482a, 0x8a8f99];
  var COMBIS = [0xe8ebf0, 0xc9cfd8, 0xd6dfe6, 0xe0d6c6];
  D.cadet = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.72; corps.position.y = -0.72;
    // Matières : combinaison (teintée sommet par sommet : bottes, gants et ceinture en sombre), couleur de
    // l'équipe (épaules, col du casque), lumière de l'équipe (bande, brassards, semelles), peau, cheveux.
    var combi = A.matiere(0xe8ebf0, { vertexColors: true, bord: 0.45, teinteBord: 0xb0c4ff });
    var equipe = A.matiere(0x3d8bff, { bord: 0.35 });
    var neon = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var peau = A.matiere(0xf2c9a8, { bord: 0.2 });
    var cheveux = A.matiere(0x2a1d16, { bord: 0.25 });
    var CLAIR = 0xffffff, SOMBRE = 0x3a3f4a, CUIR = 0x2b2f38;
    function piece(parent, mat, l) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? CLAIR : x[2]]; })), mat);
      parent.add(m); return m;
    }
    // Bassin, ceinture et boucle (pas de réservoir : un harnais).
    piece(corps, combi, [[formes.bassin, M(0, 0.72, 0)], [formes.ceinture, M(0, 0.79, 0), CUIR], [formes.boucle, M(0, 0.79, 0.16), 0x9aa3b5]]);
    var torse = new T3.Group(); torse.position.y = 0.78; corps.add(torse);
    piece(torse, combi, [[formes.torse, M(0, 0.23, 0)],
      [formes.sangle, M(0.06, 0.24, 0.158, 0.06, 0, 0.42), CUIR], [formes.sangle, M(-0.06, 0.24, 0.158, 0.06, 0, -0.42), CUIR],
      [formes.sangle, M(0.1, 0.24, -0.155, -0.06, 0, -0.12), CUIR], [formes.sangle, M(-0.1, 0.24, -0.155, -0.06, 0, 0.12), CUIR]]);
    piece(torse, equipe, [[formes.epaule, M(0.19, 0.42, 0, 0, 0, 0, 1, 0.75, 1)], [formes.epaule, M(-0.19, 0.42, 0, 0, 0, 0, 1, 0.75, 1)],
      [formes.col, M(0, 0.5, 0, PI / 2, 0, 0)]]);
    piece(torse, neon, [[formes.bande, M(0, 0.26, 0.17, 0.1, 0, 0)], [formes.bande, M(0, 0.26, -0.16, -0.1, 0, 0, 1, 0.8, 1)]]);
    // Tête : visage, nez, cheveux (une coiffure visible selon la tenue), casque bulle et son reflet.
    var tete = new T3.Group(); tete.position.y = 0.52; torse.add(tete);
    piece(tete, peau, [[formes.tete, M(0, 0.12, 0)], [formes.nez, M(0, 0.11, 0.1)]]);
    var coiffes = [
      [[formes.cheveuxCourts, M(0, 0.135, -0.008, -0.15, 0, 0)], [formes.frange, M(0, 0.2, 0.06, 0.35, 0, 0)]],
      [[formes.cheveuxCourts, M(0, 0.135, -0.008, -0.15, 0, 0)], [formes.queue, M(0, 0.1, -0.12, 0.5, 0, 0)], [formes.frisure, M(0, 0.17, -0.1, 0, 0, 0, 0.7)]],
      [[formes.frisure, M(0, 0.21, -0.02)], [formes.frisure, M(0.07, 0.19, -0.04)], [formes.frisure, M(-0.07, 0.19, -0.04)], [formes.frisure, M(0.05, 0.17, -0.09)], [formes.frisure, M(-0.05, 0.17, -0.09)], [formes.frisure, M(0, 0.15, -0.1)]],
      [[formes.cheveuxCourts, M(0, 0.128, -0.01, -0.3, 0, 0, 1, 0.8, 1)]],
    ].map(function (l) { var m = piece(tete, cheveux, l); return m; });
    var bulle = maille(formes.bulle, new T3.MeshLambertMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.12, 0);
    tete.add(bulle);
    var reflet = maille(formes.reflet, additif(0xffffff, { opacity: 0.55 }), -0.07, 0.24, 0.12);
    reflet.scale.set(1, 0.55, 0.4); reflet.rotation.z = 0.6; tete.add(reflet);

    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.41, 0); torse.add(m);
      piece(m, combi, [[formes.bras, M(0, -0.2, 0)], [formes.gant, M(0, -0.42, 0), SOMBRE]]);
      piece(m, neon, [[formes.brasBande, M(0, -0.31, 0)]]);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.66, 0); corps.add(m);
      piece(m, combi, [[formes.jambe, M(0, -0.23, 0)], [formes.genou, M(0, -0.26, 0.07), 0xa9b1bf], [formes.botte, M(0, -0.56, 0.03), SOMBRE]]);
      piece(m, neon, [[formes.semelle, M(0, -0.645, 0.03)]]);
      return m;
    }
    var brasG = bras(-0.24), brasD = bras(0.24), jambeG = jambe(-0.095), jambeD = jambe(0.095);
    // Étoiles de la culbute.
    var etoiles = new T3.Group(); etoiles.position.y = 2.1;
    var matEtoile = new T3.MeshBasicMaterial({ color: 0xfff3a8 });
    for (var s = 0; s < 4; s++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(s * PI / 2) * 0.26, 0, Math.sin(s * PI / 2) * 0.26));
    etoiles.visible = false; g.add(etoiles);
    // Traînée de la charge, et traînée dorée du turbo.
    var trainee = new T3.Group(), matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.7, 2.2), matTrainee, (t ? 0.16 : -0.16), 0.75 + t * 0.12, -1.1); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    var turbo = maille(new T3.PlaneGeometry(0.9, 1.8), additif(0xffc21f, { opacity: 0.6, map: A.halo(), side: T3.DoubleSide }), 0, 0.15, -0.9);
    turbo.rotation.x = -PI / 2; turbo.visible = false; dir.add(turbo);
    // Bulle de protection (il revient d'un sas : on ne peut pas le bousculer).
    var protege = maille(new T3.SphereGeometry(0.95, 20, 14), additif(0x9ff0ff, { opacity: 0.16 }), 0, 1.0, 0);
    protege.visible = false; g.add(protege);
    // Ombre ronde, anneau de l'équipe (blanc pour le joueur), lueur au sol.
    var ombre = maille(new T3.CircleGeometry(0.36, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.012, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.42, 0.54, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.02, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.9, 1.9), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.016, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, coiffes: coiffes, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD,
      combi: combi, equipe: equipe, neon: neon, peau: peau, cheveux: cheveux, etoiles: etoiles, trainee: trainee, matTrainee: matTrainee, turbo: turbo,
      protege: protege, ombre: ombre, anneau: anneau, lueur: lueur, bulle: bulle,
      phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.equipe.color.setHex(couleur); p.neon.color.setHex(couleur); p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.peau.color.setHex(PEAUX[(st >> 2) & 3]);
      p.cheveux.color.setHex(CHEVEUX[(st * 7 + (st >> 3)) % CHEVEUX.length]);
      p.combi.color.setHex(COMBIS[(st >> 4) & 3]);
    }
  };

  // --- Couloir d'un parcours ------------------------------------------------------------------------------
  var SECTION = 20;                                   // longueur d'une section (m) : chacune est dessinée à part
  var matSolide = null, matLum = null, matSol = null, matHublot = null, matTurbo = null, matEspace = null;
  function matieres() {
    if (matSolide) return;
    matSolide = A.matiere(0xffffff, { vertexColors: true, bord: 0.22, teinteBord: 0x9fb0d0 });
    matLum = new T3.MeshBasicMaterial({ vertexColors: true });
    matSol = A.matiere(0xffffff, { vertexColors: true, map: textureSol(), bord: 0 });
    matHublot = new T3.MeshBasicMaterial({ map: textureEtoiles(), fog: false });
    matTurbo = new T3.MeshBasicMaterial({ map: textureChevrons(), transparent: true, opacity: 0.95, depthWrite: false });
    matEspace = new T3.MeshBasicMaterial({ map: textureEspace(), fog: false });
  }
  D.matTurbo = function () { matieres(); return matTurbo; };

  // Morceaux de sol : le couloir moins les trous, en rectangles (x0, x1, d0, d1 en mètres, d vers l'arrivée).
  function decouperSol(P, d0, d1, trous, coupes) {
    var bornes = [d0, d1];
    coupes.forEach(function (c) { if (c > d0 && c < d1) bornes.push(c); });
    trous.forEach(function (t) { bornes.push(t.d0, t.d1); });
    bornes = bornes.filter(function (b) { return b >= d0 && b <= d1; }).sort(function (a, b) { return a - b; });
    var r = [];
    for (var i = 0; i + 1 < bornes.length; i++) {
      var a = bornes[i], b = bornes[i + 1];
      if (b - a < 1e-4) continue;
      var m = (a + b) / 2, l = [[-HW, HW]];
      trous.forEach(function (t) {
        if (m <= t.d0 || m >= t.d1) return;
        var n = [];
        l.forEach(function (s) {
          if (t.x1 <= s[0] || t.x0 >= s[1]) { n.push(s); return; }
          if (t.x0 > s[0]) n.push([s[0], t.x0]);
          if (t.x1 < s[1]) n.push([t.x1, s[1]]);
        });
        l = n;
      });
      l.forEach(function (s) { if (s[1] - s[0] > 1e-4) r.push({ x0: s[0], x1: s[1], d0: a, d1: b }); });
    }
    return r;
  }
  // Géométrie du sol : dessus en plaques (uv dans le repère du monde, 4 m par image), côtés sombres.
  function geometrieSol(rects, teinte) {
    var pos = [], nor = [], uv = [], col = [], idx = [], c = new T3.Color();
    function quad(p, n, u, cc) {
      var b = pos.length / 3;
      for (var i = 0; i < 4; i++) { pos.push(p[i][0], p[i][1], p[i][2]); nor.push(n[0], n[1], n[2]); uv.push(u[i][0], u[i][1]); c.setHex(cc); col.push(c.r, c.g, c.b); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    var E = 0.35;
    rects.forEach(function (r) {
      var x0 = r.x0, x1 = r.x1, z0 = -r.d0, z1 = -r.d1, t = teinte(r);
      quad([[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], [0, 1, 0], [[x0 / 4, r.d0 / 4], [x1 / 4, r.d0 / 4], [x1 / 4, r.d1 / 4], [x0 / 4, r.d1 / 4]], t);
      var S = 0x3a3e48, S2 = 0x23262d;
      quad([[x0, -E, z0], [x1, -E, z0], [x1, 0, z0], [x0, 0, z0]], [0, 0, 1], [[0, 0], [0, 0], [0, 0], [0, 0]], S);
      quad([[x1, -E, z1], [x0, -E, z1], [x0, 0, z1], [x1, 0, z1]], [0, 0, -1], [[0, 0], [0, 0], [0, 0], [0, 0]], S2);
      quad([[x1, -E, z0], [x1, -E, z1], [x1, 0, z1], [x1, 0, z0]], [1, 0, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], S);
      quad([[x0, -E, z1], [x0, -E, z0], [x0, 0, z0], [x0, 0, z1]], [-1, 0, 0], [[0, 0], [0, 0], [0, 0], [0, 0]], S);
    });
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  // Couleurs des caisses de fret.
  var CAISSES = [0x7a6040, 0x3f5866, 0x6e3f3a, 0x55633f, 0x5b5f6b];

  D.piste = function (P) {
    matieres();
    var groupe = new T3.Group(), long = P.long * K, fin = P.fin * K, debut = O.FOND_D * K;
    var nsec = Math.ceil((fin - debut + 4) / SECTION) + 1;
    var secs = [];
    for (var s = 0; s < nsec; s++) secs.push({ solide: [], lum: [], hublots: [] });
    function sec(d) { return secs[Math.max(0, Math.min(nsec - 1, Math.floor((d - debut + 2) / SECTION)))]; }
    // Ajout d'une forme fixe : d (m, le long du couloir) choisit sa section.
    function solide(d, geo, m, t) { sec(d).solide.push([geo, m, t]); }
    function lum(d, geo, m, t) { sec(d).lum.push([geo, m, t]); }
    var anim = { portes: [], plaques: [], rayons: [], pylones: [], vents: [], flottes: [], gyros: [], arches: [], zonesG: [] };
    var pieces = P.pieces;

    // --- Sol, trous et leurs bords éclairés ---------------------------------------------------------
    var trous = [], gs = [], cs = [];
    pieces.forEach(function (p) {
      var r = { x0: (p.x - p.a) * K, x1: (p.x + p.a) * K, d0: (p.d - p.b) * K, d1: (p.d + p.b) * K, p: p };
      if (p.s === 't' || p.s === 'T') trous.push(r);
      else if (p.s === 'g') gs.push(r);
      else if (p.s === 'c') cs.push(r);
    });
    function dansTrou(x, d) { for (var i = 0; i < trous.length; i++) { var t = trous[i]; if (x > t.x0 && x < t.x1 && d > t.d0 && d < t.d1) return true; } return false; }
    var coupes = [long, long + 0.6];
    for (s = 0; s < nsec; s++) coupes.push(debut - 2 + s * SECTION);
    gs.concat(cs).forEach(function (r) { coupes.push(r.d0, r.d1); });
    var rects = decouperSol(P, debut, fin, trous, coupes);
    function teinteSol(r) {
      var mx = (r.x0 + r.x1) / 2, md = (r.d0 + r.d1) / 2, i;
      if (md < 0) return 0xb8bcc8;                          // aire de départ
      if (md > long) return 0xbfd0e6;                       // baie des capsules
      for (i = 0; i < cs.length; i++) if (mx > cs[i].x0 && mx < cs[i].x1 && md > cs[i].d0 && md < cs[i].d1) return 0x7fa6a8;   // conduit
      for (i = 0; i < gs.length; i++) if (md > gs[i].d0 && md < gs[i].d1) return 0xb6d8f0;      // sans gravité
      return 0xffffff;
    }
    var parSec = [];
    for (s = 0; s < nsec; s++) parSec.push([]);
    rects.forEach(function (r) { parSec[Math.max(0, Math.min(nsec - 1, Math.floor(((r.d0 + r.d1) / 2 - debut + 2) / SECTION)))].push(r); });
    parSec.forEach(function (l) { if (l.length) groupe.add(new T3.Mesh(geometrieSol(l, teinteSol), matSol)); });
    // Bords des trous : une bande ambrée là où il y a du sol de l'autre côté.
    var AMBRE = 0xffa21f, bord = boite(1, 0.03, 1);
    trous.forEach(function (t) {
      // Quatre bords : [x ou d fixe, début, fin, côté du sol (−1 / +1), sens].
      [[t.d0, t.x0, t.x1, -1, 'd'], [t.d1, t.x0, t.x1, 1, 'd'], [t.x0, t.d0, t.d1, -1, 'x'], [t.x1, t.d0, t.d1, 1, 'x']].forEach(function (b) {
        var pas = 0.2, debutRun = null, a;
        function fermer(fin2) {
          if (debutRun === null) return;
          var l = fin2 - debutRun, m = (debutRun + fin2) / 2;
          if (l > 0.05) {
            if (b[4] === 'd') lum(b[0], bord, M(m, 0.012, -(b[0] + b[3] * 0.05), 0, 0, 0, l, 1, 0.1), AMBRE);
            else lum(m, bord, M(b[0] + b[3] * 0.05, 0.012, -m, 0, 0, 0, 0.1, 1, l), AMBRE);
          }
          debutRun = null;
        }
        for (a = b[1]; a < b[2] - 1e-6; a += pas) {
          var c = Math.min(b[2], a + pas), m2 = (a + c) / 2, x, d;
          if (b[4] === 'd') { x = m2; d = b[0] + b[3] * 0.06; } else { x = b[0] + b[3] * 0.06; d = m2; }
          var sol = Math.abs(x) < HW && !dansTrou(x, d) && d > debut && d < fin;
          if (sol && debutRun === null) debutRun = a;
          if (!sol) fermer(a);
        }
        fermer(b[2]);
      });
      // Poutres sous le trou (on les voit dans le vide) : de la profondeur.
      for (var dd = t.d0 + 1.2; dd < t.d1 - 0.6; dd += 3.2) solide(dd, boite(1, 0.3, 0.3), M((t.x0 + t.x1) / 2, -2.2, -dd, 0, 0, 0, t.x1 - t.x0 + 0.6, 1, 1), 0x262a33);
    });

    // --- Murs, hublots, bandeaux lumineux, coque de la station ---------------------------------------
    for (var d = debut - 1, iw = 0; d < fin + 0.5; d += 2, iw++) {
      var l2 = Math.min(2, fin + 0.5 - d), m = d + l2 / 2;
      [-1, 1].forEach(function (cote) {
        var xm = cote * (HW + MUR / 2);
        solide(m, boite(MUR, HAUT_MUR, l2), M(xm, HAUT_MUR / 2, -m), 0x4a5160);
        solide(m, boite(MUR + 0.1, 0.16, l2), M(xm, HAUT_MUR, -m), 0x666e7e);
        // Nervure tous les 2 m, bandeau lumineux au bas du mur (ambré, plus vif au départ et à l'arrivée).
        solide(d, boite(0.16, HAUT_MUR + 0.05, 0.22), M(cote * (HW + 0.06), HAUT_MUR / 2, -d), 0x5a6272);
        lum(m, boite(0.05, 0.07, l2), M(cote * (HW + 0.01), 0.18, -m), m < 0 || m > long ? 0x9fe0ff : 0xff7a3a);
        lum(m, boite(0.05, 0.04, l2), M(cote * (HW + 0.01), HAUT_MUR - 0.25, -m), 0x2c3446);
        // Coque : pont inférieur, tuyaux, poutres (on la voit sur les écrans larges).
        solide(m, boite(4.2, 0.25, l2), M(cote * (HW + MUR + 2.1), -0.55, -m), 0x2b3038);
        solide(m, cyl(0.3, 0.3, l2, 10, true), M(cote * (HW + MUR + 0.55), 0.05, -m, PI / 2, 0, 0), 0x6d5a48);
        solide(m, cyl(0.44, 0.44, l2, 12, true), M(cote * (HW + MUR + 1.6), -0.05, -m, PI / 2, 0, 0), 0x55606e);
        solide(m, cyl(0.18, 0.18, l2, 8, true), M(cote * (HW + MUR + 2.6), 0.45, -m, PI / 2, 0, 0), 0x7a8494);
        solide(m, boite(0.7, 0.7, l2), M(cote * (HW + 9.5), -3.2, -m), 0x22262e);
        lum(m, boite(0.06, 0.06, l2), M(cote * (HW + MUR + 4.2), -0.4, -m), 0x2d4a6e);
      });
      var dI = iw * 31;
      if (iw % 4 === 1) {
        // Tous les 8 m : poutres de la coque, cadres sur les tuyaux, feux de position.
        [-1, 1].forEach(function (cote) {
          solide(d, boite(4.4, 0.35, 0.35), M(cote * (HW + MUR + 2.2), -0.25, -d), 0x3a404c);
          solide(d, boite(0.4, 3.4, 0.4), M(cote * (HW + MUR + 4.4), 1.2, -d), 0x3c4350);
          solide(d, boite(9, 0.5, 0.5), M(cote * (HW + 9.5), -3.2, -d - 1), 0x1e2229);
          lum(d, boite(0.16, 0.16, 0.16), M(cote * (HW + MUR + 4.4), 2.95, -d), hash(dI + cote) > 0.5 ? 0xff5a3a : 0x6fd0ff);
          lum(d, boite(0.1, 0.1, 0.1), M(cote * (HW + MUR + 1.6), 0.42, -d), 0xffb347);
        });
      }
    }
    // Hublots : un disque d'étoiles et son cadre, tous les 6 m sur chaque mur (décalés d'un mur à l'autre).
    var hublotGeo = new T3.CircleGeometry(0.42, 20), cadreGeo = new T3.TorusGeometry(0.46, 0.07, 6, 20);
    for (d = 3; d < long; d += 6) {
      [-1, 1].forEach(function (cote, i) {
        var dh = d + i * 3;
        if (dh > long - 1) return;
        sec(dh).hublots.push([hublotGeo, M(cote * (HW - 0.005), 1.35, -dh, 0, -cote * PI / 2, 0), 0xffffff]);
        solide(dh, cadreGeo, M(cote * (HW - 0.01), 1.35, -dh, 0, -cote * PI / 2, 0), 0x8a93a5);
      });
    }

    // --- Départ : mur du fond, couloirs, portique aux trois feux ---------------------------------------
    solide(debut, boite(2 * HW + 2 * MUR, 3, 0.5), M(0, 1.5, -(debut - 0.25)), 0x3d4452);
    solide(debut, boite(3.2, 2.6, 0.1), M(0, 1.3, -(debut + 0.02)), 0x2a2f3a);
    lum(debut, boite(3.4, 0.08, 0.06), M(0, 2.66, -(debut + 0.06)), 0xff3b2f);
    for (var c = 1; c < 8; c++) lum(-1.6, boite(0.04, 0.01, -debut), M(-HW + c * HW / 4, 0.006, -(debut / 2)), 0x6a7286);
    var portique = new T3.Group();
    portique.add(maille(boite(0.18, 3.1, 0.18), new T3.MeshLambertMaterial({ color: 0x59606e }), -HW + 0.1, 1.55, 0));
    portique.add(maille(boite(0.18, 3.1, 0.18), new T3.MeshLambertMaterial({ color: 0x59606e }), HW - 0.1, 1.55, 0));
    portique.add(maille(boite(2 * HW, 0.16, 0.16), new T3.MeshLambertMaterial({ color: 0x59606e }), 0, 3.05, 0));
    var feux = [];
    for (c = 0; c < 3; c++) {
      var f = maille(new T3.SphereGeometry(0.17, 12, 8), new T3.MeshBasicMaterial({ color: 0x3a0d0d }), (c - 1) * 0.55, 3.05, 0.1);
      portique.add(f); feux.push(f.material);
    }
    var ligneDepart = maille(boite(2 * HW, 0.02, 0.16), new T3.MeshBasicMaterial({ color: 0xff3b2f }), 0, 0.01, 0);
    portique.add(ligneDepart);
    groupe.add(portique);

    // --- Pièces du parcours --------------------------------------------------------------------------
    var geoLame = boite(1, 2.2, 0.26), geoVoyant = boite(0.8, 0.06, 0.1);
    pieces.forEach(function (p, ip) {
      var x = p.x * K, dm = p.d * K, a = p.a * K, b = p.b * K, h = hash(ip * 13 + Math.round(p.d / 100));
      if (p.s === 'm') {
        if (p.o === 'caisse') {
          var col = CAISSES[Math.floor(h * CAISSES.length)], haut = a > 1.2 || b > 1 ? 1.25 : 1.0;
          solide(dm, boite(2 * a - 0.06, haut, 2 * b - 0.06), M(x, haut / 2, -dm), col);
          // Montants des coins, sangles du dessus, étiquette de couleur.
          [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { solide(dm, boite(0.1, haut + 0.02, 0.1), M(x + q[0] * (a - 0.06), haut / 2, -(dm + q[1] * (b - 0.06))), 0x9aa1ad); });
          solide(dm, boite(2 * a, 0.04, 0.12), M(x, haut + 0.01, -dm), 0x2b2f38);
          solide(dm, boite(0.12, 0.04, 2 * b), M(x, haut + 0.01, -dm), 0x2b2f38);
          if (a > 1.2) {
            // Une petite caisse posée dessus.
            var a2 = a * 0.45, b2 = b * 0.55;
            solide(dm, boite(2 * a2, 0.6, 2 * b2), M(x + a * 0.3, haut + 0.3, -(dm - b * 0.2)), CAISSES[(Math.floor(h * 7) + 2) % CAISSES.length]);
          }
          lum(dm, boite(0.14, 0.08, 0.04), M(x, haut * 0.7, -(dm - b + 0.02)), h > 0.5 ? 0x5dff9a : 0xffc04a);
        } else if (p.o === 'cadre') {
          solide(dm, boite(2 * a, 2.3, 2 * b), M(x, 1.15, -dm), 0x4f5768);
          solide(dm, boite(2 * a + 0.04, 0.12, 2 * b + 0.04), M(x, 2.3, -dm), 0x666f80);
          // Bandes jaunes et noires du chambranle, côté porte.
          for (var y = 0.15; y < 2.2; y += 0.3) {
            [-1, 1].forEach(function (q) { solide(dm, boite(0.08, 0.15, 2 * b + 0.02), M(x + q * (a - 0.03), y, -dm), y * 10 % 6 < 3 ? 0xf2c230 : 0x1f2026); });
          }
          lum(dm, boite(2 * a - 0.2, 0.05, 0.06), M(x, 2.2, -(dm - b - 0.01)), 0x9fb8ff);
        } else if (p.o === 'bloc') {
          // Grosse machine : coque, grilles sur le dessus, tuyaux, bandes bleu-vert du côté du conduit.
          solide(dm, boite(2 * a, 1.5, 2 * b), M(x, 0.75, -dm), 0x3c4452);
          for (var g2 = -b + 1; g2 < b - 0.5; g2 += 2.2) solide(dm + g2, boite(2 * a - 0.5, 0.06, 1.2), M(x, 1.53, -(dm + g2)), 0x23272f);
          solide(dm, cyl(0.16, 0.16, 2 * b - 0.4, 8, true), M(x - a * 0.55, 1.62, -dm, PI / 2, 0, 0), 0x7d6a52);
          solide(dm, cyl(0.12, 0.12, 2 * b - 0.4, 8, true), M(x + a * 0.55, 1.6, -dm, PI / 2, 0, 0), 0x6d7787);
          var face = x > 0 ? x - a : x + a, sx = x > 0 ? -1 : 1;
          lum(dm, boite(0.04, 0.06, 2 * b), M(face + sx * 0.02, 0.2, -dm), 0x35f0d0);
          lum(dm, boite(0.04, 0.06, 2 * b), M(face + sx * 0.02, 1.2, -dm), 0x1fa892);
        } else if (p.o === 'grille') {
          solide(dm, boite(2 * a, 0.12, 2 * b), M(x, 0.06, -dm), 0x4a5160);
          solide(dm, boite(2 * a, 0.08, 0.1), M(x, 1.15, -dm), 0x8a93a5);
          for (var bx = -a + 0.08; bx <= a - 0.07; bx += 0.17) solide(dm, cyl(0.025, 0.025, 1.1, 6), M(x + bx, 0.6, -dm), 0x8a93a5);
          lum(dm, boite(2 * a, 0.03, 0.05), M(x, 1.2, -dm), 0xff5a3a);
        } else if (p.o === 'console') {
          solide(dm, boite(2 * a, 0.85, 2 * b), M(x, 0.425, -dm), 0x3a4150);
          solide(dm, boite(2 * a - 0.1, 0.12, 2 * b - 0.1), M(x, 0.9, -dm, 0.25, 0, 0), 0x2a2f38);
          lum(dm, boite(2 * a - 0.3, 0.02, 0.5), M(x, 0.97, -(dm - 0.1), 0.25, 0, 0), 0x2fc0ff);
          lum(dm, boite(0.25, 0.02, 0.2), M(x - 0.2, 0.99, -(dm + 0.22), 0.25, 0, 0), 0xff5a3a);
          lum(dm, boite(0.25, 0.02, 0.2), M(x + 0.2, 0.99, -(dm + 0.22), 0.25, 0, 0), 0x5dff9a);
        } else if (p.o === 'pylone') {
          solide(dm, cyl(0.3, 0.38, 0.5, 14), M(x, 0.25, -dm), 0x4b5363);
          solide(dm, cyl(0.42, 0.42, 0.06, 16), M(x, 0.03, -dm), 0xf2c230);
        } else if (p.o === 'flotte') {
          // Caisse en suspens : elle oscille (dessinée à part).
          var fg = new T3.Group();
          fg.add(maille(boite(2 * a - 0.06, 0.9, 2 * b - 0.06), A.matiere(CAISSES[Math.floor(h * CAISSES.length)], { bord: 0.3 })));
          fg.add(maille(boite(2 * a + 0.02, 0.06, 0.1), new T3.MeshBasicMaterial({ color: 0x6fe0ff }), 0, -0.42, 0));
          fg.position.set(x, 0.9, -dm); fg.rotation.y = h * 0.6 - 0.3;
          groupe.add(fg); anim.flottes.push({ g: fg, h: h, y: 0.9 });
        }
      } else if (p.s === 'p') {
        // Porte blindée : deux battants qui coulissent dans les chambranles, un voyant sur chacun.
        var pg = new T3.Group(); pg.position.set(x, 0, -dm);
        var matLame = A.matiere(0x6a7384, { bord: 0.3 });
        var gauche = maille(geoLame, matLame, -a / 2, 1.1, 0), droite = maille(geoLame, matLame, a / 2, 1.1, 0);
        gauche.scale.x = a; droite.scale.x = a;
        var matV = new T3.MeshBasicMaterial({ color: 0xff3b2f });
        gauche.add(maille(geoVoyant, matV, 0, 1.13, 0.0)); droite.add(maille(geoVoyant, matV, 0, 1.13, 0.0));
        gauche.children[0].scale.x = 0.8 / a; droite.children[0].scale.x = 0.8 / a;
        // Bandes de danger sur la tranche de chaque battant.
        var matT = new T3.MeshBasicMaterial({ color: 0xf2c230 });
        gauche.add(maille(boite(0.06, 2.1, 0.28), matT, 0.5, 0, 0)); droite.add(maille(boite(0.06, 2.1, 0.28), matT, -0.5, 0, 0));
        gauche.children[1].scale.x = 1 / a; droite.children[1].scale.x = 1 / a;
        var passage = maille(planSol(2 * a, 1.6), additif(0x5dff9a, { map: A.halo(), opacity: 0 }), 0, 0.02, 0);
        pg.add(gauche); pg.add(droite); pg.add(passage);
        groupe.add(pg);
        anim.portes.push({ p: p, g: gauche, d: droite, v: matV, passage: passage, a: a, ouv: 1 });
        solide(dm, boite(2 * a, 0.04, 2 * b), M(x, 0.02, -dm), 0x2a2f38);
      } else if (p.s === 'e') {
        // Plaque électrique : tôle à plots, et une lueur d'arcs qui s'allume.
        var base = maille(planSol(2 * a, 2 * b, 2, 2), A.matiere(0xffffff, { map: texturePlaque(), bord: 0 }), x, 0.014, -dm);
        var matArc = additif(0x9fe4ff, { map: textureArcs().clone(), opacity: 0 });
        matArc.map.needsUpdate = true; matArc.map.wrapS = matArc.map.wrapT = 1000;
        var arcs = maille(planSol(2 * a, 2 * b, 1.6, 1.6), matArc, x, 0.03, -dm);
        var lueurE = maille(planSol(2 * a + 1.2, 2 * b + 1.2), additif(0x6fd0ff, { map: A.halo(), opacity: 0 }), x, 0.025, -dm);
        groupe.add(base); groupe.add(arcs); groupe.add(lueurE);
        // Bord jaune et noir.
        [[0, b], [0, -b]].forEach(function (q) { solide(dm, boite(2 * a, 0.02, 0.1), M(x, 0.02, -(dm + q[1])), 0xf2c230); });
        [[-a], [a]].forEach(function (q) { solide(dm, boite(0.1, 0.02, 2 * b), M(x + q[0], 0.02, -dm), 0xf2c230); });
        anim.plaques.push({ p: p, arcs: arcs, mat: matArc, lueur: lueurE, h: h });
      } else if (p.s === 'r') {
        // Rayon balayant : faisceau rouge à la cheville, d'un mur à l'autre, et ses émetteurs sur les rails.
        var A0 = (p.d - p.A) * K, A1 = (p.d + p.A) * K;
        [-1, 1].forEach(function (q) {
          lum((A0 + A1) / 2, boite(0.08, 0.12, A1 - A0 + 0.4), M(q * (HW - 0.03), 0.25, -(A0 + A1) / 2), 0x5a1418);
          solide((A0 + A1) / 2, boite(0.18, 0.3, A1 - A0 + 0.6), M(q * (HW + 0.02), 0.25, -(A0 + A1) / 2), 0x343a46);
        });
        var rg = new T3.Group();
        rg.add(maille(boite(2 * HW, 0.07, 0.07), new T3.MeshBasicMaterial({ color: 0xff2a3a }), 0, 0.25, 0));
        rg.add(maille(boite(2 * HW, 0.025, 0.025), new T3.MeshBasicMaterial({ color: 0xffd0d4 }), 0, 0.25, 0));
        rg.add(maille(planSol(2 * HW, 0.9), additif(0xff2030, { map: textureBande(), opacity: 0.85 }), 0, 0.02, 0));
        var halo2 = maille(new T3.PlaneGeometry(2 * HW, 0.5), additif(0xff3040, { map: textureBande(), opacity: 0.6, side: T3.DoubleSide }), 0, 0.25, 0);
        rg.add(halo2);
        [-1, 1].forEach(function (q) { rg.add(maille(boite(0.22, 0.36, 0.3), new T3.MeshLambertMaterial({ color: 0x8a1a22 }), q * (HW - 0.05), 0.25, 0)); });
        groupe.add(rg);
        anim.rayons.push({ p: p, g: rg });
      } else if (p.s === 'o') {
        // Pylône : deux bras de rayon qui tournent (un seul faisceau, d'un bout à l'autre).
        var og = new T3.Group(); og.position.set(x, 0, -dm);
        var bras = new T3.Group(); og.add(bras);
        var L = p.L * K;
        bras.add(maille(boite(2 * L, 0.07, 0.07), new T3.MeshBasicMaterial({ color: 0xff2a3a }), 0, 0.3, 0));
        bras.add(maille(boite(2 * L, 0.025, 0.025), new T3.MeshBasicMaterial({ color: 0xffd0d4 }), 0, 0.3, 0));
        bras.add(maille(planSol(2 * L, 0.8), additif(0xff2030, { map: textureBande(), opacity: 0.8 }), 0, 0.02, 0));
        var h3 = maille(new T3.PlaneGeometry(2 * L, 0.45), additif(0xff3040, { map: textureBande(), opacity: 0.55, side: T3.DoubleSide }), 0, 0.3, 0);
        bras.add(h3);
        [-1, 1].forEach(function (q) { bras.add(maille(new T3.SphereGeometry(0.09, 8, 6), new T3.MeshBasicMaterial({ color: 0xffb0b8 }), q * L, 0.3, 0)); });
        og.add(maille(cyl(0.2, 0.2, 0.22, 12), new T3.MeshLambertMaterial({ color: 0xb0323c }), 0, 0.6, 0));
        og.add(maille(new T3.SphereGeometry(0.14, 10, 8), new T3.MeshBasicMaterial({ color: 0xff5a64 }), 0, 0.75, 0));
        groupe.add(og);
        anim.pylones.push({ p: p, bras: bras });
      } else if (p.s === 'g') {
        // Zone sans gravité : cadres cyan au sol à l'entrée et à la sortie, lueur sur le vide, poussières.
        [[dm - b], [dm + b]].forEach(function (q) {
          for (var xx = -HW + 0.3; xx < HW - 0.2; xx += 0.8) lum(q[0], boite(0.5, 0.02, 0.08), M(xx + 0.25, 0.02, -q[0]), 0x4fe3ff);
          [-1, 1].forEach(function (cote) { lum(q[0], boite(0.12, 2.2, 0.12), M(cote * (HW - 0.08), 1.1, -q[0]), 0x4fe3ff); });
        });
        var voile = maille(planSol(2 * a, 2 * b), additif(0x2fb8ff, { opacity: 0.12 }), x, -0.6, -dm);
        groupe.add(voile);
        var n = A.qualite > 1 ? 90 : 50, posG = [];
        for (var i = 0; i < n; i++) posG.push(x + (hash(i * 3 + ip) - 0.5) * 2 * a, 0.2 + hash(i * 5 + 1) * 2.2, -(dm + (hash(i * 7 + 2) - 0.5) * 2 * b));
        var geoP = new T3.BufferGeometry(); geoP.setAttribute('position', new T3.Float32BufferAttribute(posG, 3));
        var pts = new T3.Points(geoP, new T3.PointsMaterial({ color: 0x9fefff, size: 0.09, transparent: true, opacity: 0.8, depthWrite: false, blending: T3.AdditiveBlending }));
        groupe.add(pts);
        anim.zonesG.push({ pts: pts, base: posG.slice(), n: n });
      } else if (p.s === 'v') {
        // Ventilateurs : trois sur le mur d'où vient le vent, et des traînées qui filent vers le vide.
        var cote = p.fx < 0 ? 1 : -1, xm = cote * (HW - 0.12), helices = [];
        for (var k = -1; k <= 1; k++) {
          var dv = dm + k * b * 0.62, vg = new T3.Group(); vg.position.set(xm, 1.05, -dv);
          vg.add(maille(new T3.TorusGeometry(0.72, 0.1, 8, 24), A.matiere(0x6a7384, { bord: 0.3 }), 0, 0, 0));
          vg.children[0].rotation.y = PI / 2;
          vg.add(maille(new T3.CircleGeometry(0.7, 24), new T3.MeshBasicMaterial({ color: 0x14171d }), -cote * 0.02, 0, 0));
          vg.children[1].rotation.y = -cote * PI / 2;
          var helice = new T3.Group(); helice.position.x = -cote * 0.05; vg.add(helice);
          for (var pa = 0; pa < 4; pa++) {
            var pale = maille(boite(0.04, 0.62, 0.2), A.matiere(0x9aa3b5, { bord: 0.3 }), 0, 0.33, 0);
            var pv = new T3.Group(); pv.rotation.x = pa * PI / 2; pv.add(pale); pale.rotation.y = 0.5; helice.add(pv);
          }
          helice.add(maille(new T3.SphereGeometry(0.12, 10, 8), new T3.MeshBasicMaterial({ color: 0x6fe0ff }), 0, 0, 0));
          groupe.add(vg); helices.push(helice);
        }
        var trainees = [], matV2 = additif(0xbfe8ff, { map: textureBande(), opacity: 0.0 });
        for (var tr = 0; tr < 14; tr++) {
          var tm = maille(planSol(1.6, 0.14), matV2.clone(), 0, 0.35 + hash(tr * 3 + ip) * 1.2, 0);
          tm.rotation.y = 0; groupe.add(tm);
          trainees.push({ m: tm, h: hash(tr * 11 + ip), h2: hash(tr * 17 + 3 + ip) });
        }
        anim.vents.push({ p: p, helices: helices, trainees: trainees, cote: cote, rot: 0, force: 0 });
      } else if (p.s === 'u') {
        // Dalle turbo : chevrons jaunes qui défilent vers l'arrivée.
        groupe.add(maille(planSol(2 * a, 2 * b, 2 * a / Math.max(1, Math.round(2 * a / 1.3)), 1.3), matTurbo, x, 0.018, -dm));
        solide(dm, boite(2 * a + 0.12, 0.02, 2 * b + 0.12), M(x, 0.008, -dm), 0x2a2210);
      } else if (p.s === 'c') {
        // Conduit : rails lumineux au sol de chaque côté.
        [-1, 1].forEach(function (q) { lum(dm, boite(0.06, 0.02, 2 * b), M(x + q * (a - 0.05), 0.012, -dm), 0x35f0d0); });
        for (var cc = -b + 0.8; cc < b; cc += 1.6) lum(dm + cc, boite(2 * a - 0.2, 0.01, 0.04), M(x, 0.01, -(dm + cc)), 0x1d6e66);
      }
    });

    // --- Sas : arches qui s'allument quand on passe dessous -----------------------------------------------
    var geoPoteau = boite(0.22, 3.2, 0.3), geoPoutre = boite(2 * HW + 0.4, 0.14, 0.18);
    P.sas.forEach(function (sd, i) {
      if (!i) return;
      var ds = sd * K, ag = new T3.Group(); ag.position.set(0, 0, -ds);
      var matA = A.matiere(0x5a6272, { bord: 0.3 });
      ag.add(maille(geoPoteau, matA, -HW - 0.05, 1.6, 0)); ag.add(maille(geoPoteau, matA, HW + 0.05, 1.6, 0));
      ag.add(maille(geoPoutre, matA, 0, 3.15, 0));
      var matL = new T3.MeshBasicMaterial({ color: 0xff8a2a });
      ag.add(maille(boite(0.06, 2.9, 0.08), matL, -HW + 0.08, 1.55, 0.16)); ag.add(maille(boite(0.06, 2.9, 0.08), matL, HW - 0.08, 1.55, 0.16));
      ag.add(maille(boite(2 * HW, 0.05, 0.08), matL, 0, 3.07, 0.12));
      ag.add(maille(boite(2 * HW, 0.012, 0.12), matL, 0, 0.008, 0));
      var halo4 = maille(planSol(2 * HW, 1.4), additif(0xff8a2a, { map: textureBande(), opacity: 0.25 }), 0, 0.015, 0);
      ag.add(halo4);
      groupe.add(ag);
      anim.arches.push({ i: i, mat: matL, halo: halo4, etat: -1 });
    });

    // --- Gyrophares sur les murs -----------------------------------------------------------------------
    var geoDome = new T3.SphereGeometry(0.2, 12, 8, 0, PI * 2, 0, PI / 2);
    for (d = 5; d < long; d += 14) {
      [-1, 1].forEach(function (cote, i) {
        var dg = d + i * 7, gg = new T3.Group(); gg.position.set(cote * (HW + MUR / 2), HAUT_MUR + 0.08, -dg);
        gg.add(maille(cyl(0.2, 0.22, 0.1, 12), new T3.MeshLambertMaterial({ color: 0x3a404c })));
        gg.add(maille(geoDome, new T3.MeshBasicMaterial({ color: 0xff2a1f }), 0, 0.05, 0));
        var tourne = new T3.Group(); tourne.position.y = 0.15; gg.add(tourne);
        var faisceau = maille(new T3.PlaneGeometry(3.2, 0.9), additif(0xff2a1f, { map: textureBande(), opacity: 0.5, side: T3.DoubleSide }), 1.6, 0, 0);
        tourne.add(faisceau);
        var tache = maille(planSol(3.2, 3.2), additif(0xff2a1f, { map: A.halo(), opacity: 0 }), -cote * 1.7, -HAUT_MUR - 0.07, 0);
        gg.add(tache);
        groupe.add(gg);
        anim.gyros.push({ tourne: tourne, tache: tache, cote: cote, ph: hash(dg * 10) * PI * 2 });
      });
    }

    // --- Arrivée : portique, damier, baie des capsules, grande vitre ----------------------------------------
    var matPort = A.matiere(0x5f6878, { bord: 0.3 });
    var arrivee = new T3.Group(); arrivee.position.z = -long;
    arrivee.add(maille(boite(0.3, 3.6, 0.3), matPort, -HW - 0.05, 1.8, 0)); arrivee.add(maille(boite(0.3, 3.6, 0.3), matPort, HW + 0.05, 1.8, 0));
    arrivee.add(maille(boite(2 * HW + 0.6, 0.3, 0.3), matPort, 0, 3.6, 0));
    var matDamier = new T3.MeshBasicMaterial({ color: 0xffffff }), matDamier2 = new T3.MeshBasicMaterial({ color: 0x1a1d24 });
    for (var q = 0; q < 24; q++) for (var r = 0; r < 2; r++) arrivee.add(maille(boite(0.5, 0.012, 0.3), (q + r) % 2 ? matDamier : matDamier2, -HW + 0.25 + q * 0.5, 0.008, -0.15 - r * 0.3));
    var matArr = new T3.MeshBasicMaterial({ color: 0x8ff0c0 });
    for (q = 0; q < 12; q++) arrivee.add(maille(boite(0.5, 0.12, 0.06), q % 2 ? matArr : matDamier, -HW + 0.5 + q * 1.0, 3.6, 0.17));
    groupe.add(arrivee);
    // Baie : mur du fond et sa vitre sur l'espace.
    solide(fin, boite(2 * HW + 2 * MUR, 3.4, 0.5), M(0, 1.7, -(fin + 0.25)), 0x3d4452);
    var vitre = maille(new T3.PlaneGeometry(2 * HW - 1, 2.6), matEspace, 0, 1.6, -(fin - 0.01));
    groupe.add(vitre);
    for (q = 0; q < 5; q++) solide(fin, boite(0.16, 2.8, 0.1), M(-HW + 0.5 + q * (2 * HW - 1) / 4, 1.6, -(fin - 0.04)), 0x59606e);
    // Capsules : une par place d'arrivée, alignées devant la vitre.
    var capsules = [], dCap = long + (O.BAIE * K) * 0.62;
    var matCoque = A.matiere(0xdfe4ec, { bord: 0.4, teinteBord: 0xbfd8ff }), matBande = new T3.MeshBasicMaterial({ color: 0xff8a2a });
    for (q = 0; q < 8; q++) {
      var xc = -HW + (2 * q + 1) * HW / 8, cg = new T3.Group(); cg.position.set(xc, 0, -dCap);
      var corpsC = new T3.Group(); cg.add(corpsC);
      corpsC.add(maille(new T3.SphereGeometry(0.62, 20, 14), matCoque, 0, 0.95, 0));
      corpsC.children[0].scale.set(1, 1.25, 1);
      corpsC.add(maille(new T3.TorusGeometry(0.6, 0.045, 6, 24), matBande, 0, 0.95, 0));
      corpsC.children[1].rotation.x = PI / 2;
      corpsC.add(maille(new T3.CircleGeometry(0.36, 18), new T3.MeshBasicMaterial({ color: 0x0b0d12 }), 0, 0.9, 0.6));
      var trappe = new T3.Group(); trappe.position.set(0, 1.25, 0.58); corpsC.add(trappe);
      trappe.add(maille(cyl(0.38, 0.38, 0.05, 18), matCoque, 0, -0.35, 0.02));
      trappe.children[0].rotation.x = PI / 2;
      var voyant = maille(new T3.SphereGeometry(0.08, 8, 6), new T3.MeshBasicMaterial({ color: 0x5dff9a }), 0, 1.75, 0);
      corpsC.add(voyant);
      var flamme = maille(new T3.ConeGeometry(0.34, 1.6, 12, 1, true), additif(0xffa040, { opacity: 0.9 }), 0, -0.25, 0);
      flamme.rotation.x = PI; flamme.visible = false; corpsC.add(flamme);
      cg.add(maille(cyl(0.72, 0.78, 0.18, 20), A.matiere(0x3b414d, { bord: 0.2 }), 0, 0.09, 0));
      cg.add(maille(new T3.RingGeometry(0.66, 0.74, 24), new T3.MeshBasicMaterial({ color: 0x35f0d0 }), 0, 0.19, 0));
      cg.children[2].rotation.x = -PI / 2;
      groupe.add(cg);
      capsules.push({ g: cg, corps: corpsC, trappe: trappe, voyant: voyant, flamme: flamme, x: xc, z: -dCap });
    }

    // --- Vapeur qui monte des grilles le long des murs ------------------------------------------------------
    var nv = A.qualite > 1 ? 120 : 60, posV = new Float32Array(nv * 3), colV = new Float32Array(nv * 3), vap = [];
    for (var i = 0; i < nv; i++) {
      var src =Math.floor(hash(i * 3 + 1) * Math.max(1, Math.floor(long / 9)));
      vap.push({ x: (hash(src * 5 + 2) > 0.5 ? 1 : -1) * (HW - 0.4 - hash(src) * 0.6), z: -(4 + src * 9 + hash(src * 7) * 4), h: hash(i * 13 + 5), v: 0.4 + hash(i * 17) * 0.5 });
    }
    var geoV = new T3.BufferGeometry();
    geoV.setAttribute('position', new T3.BufferAttribute(posV, 3)); geoV.setAttribute('color', new T3.BufferAttribute(colV, 3));
    var vapeur = new T3.Points(geoV, new T3.PointsMaterial({ size: 0.9, map: A.halo(), vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    vapeur.frustumCulled = false;
    groupe.add(vapeur);

    // --- Fusion des formes fixes, section par section ---------------------------------------------------
    secs.forEach(function (sc) {
      if (sc.solide.length) groupe.add(new T3.Mesh(A.fusion(sc.solide), matSolide));
      if (sc.lum.length) groupe.add(new T3.Mesh(A.fusion(sc.lum), matLum));
      if (sc.hublots.length) groupe.add(new T3.Mesh(A.fusion(sc.hublots, { uv: true }), matHublot));
    });

    // --- Animation ------------------------------------------------------------------------------------------
    function modf(a, n) { var r = a % n; return r < 0 ? r + n : r; }
    function majPortes(rel) {
      anim.portes.forEach(function (o) {
        var p = o.p, m = modf(rel + p.ph, p.per), ouvert = m < p.ouv;
        // Battants : ouverts pendant que la simulation laisse passer, ils s'écartent et se referment en 3 ticks.
        var f = ouvert ? Math.min(1, m / 3, (p.ouv - m) / 3) : 0;
        f = f * f * (3 - 2 * f);
        o.g.position.x = -o.a / 2 - f * o.a; o.d.position.x = o.a / 2 + f * o.a;
        // Voyant : vert ouvert, ambre clignotant avant la fermeture, rouge fermé.
        var avant = ouvert && p.ouv - m < 14, couleur = ouvert ? (avant ? (Math.floor(m * 2) % 2 ? 0xffb020 : 0x3a2a00) : 0x5dff9a) : 0xff3b2f;
        o.v.color.setHex(couleur);
        o.passage.material.opacity = ouvert ? (avant ? 0.25 : 0.45) * Math.min(1, m / 3) : 0;
      });
    }
    function majPlaques(rel, t) {
      anim.plaques.forEach(function (o) {
        var p = o.p, m = modf(rel + p.ph, p.per), actif = m < p.act, alerte = !actif && m >= p.per - O.AVERT;
        if (actif) {
          o.mat.color.setHex(0xbff0ff);
          o.mat.opacity = 0.75 + 0.25 * Math.sin(t * 40 + o.h * 9);
          o.mat.map.offset.set(Math.floor(t * 14 + o.h * 7) * 0.37 % 1, Math.floor(t * 11) * 0.53 % 1);
          o.lueur.material.opacity = 0.55; o.lueur.material.color.setHex(0x6fd0ff);
        } else if (alerte) {
          var gr = Math.sin(t * 55 + o.h * 5) > 0.2 ? 1 : 0.15;
          o.mat.color.setHex(0xffb020); o.mat.opacity = 0.35 * gr;
          o.mat.map.offset.set(Math.floor(t * 20) * 0.29 % 1, 0.5);
          o.lueur.material.opacity = 0.22 * gr; o.lueur.material.color.setHex(0xffa020);
        } else { o.mat.opacity = 0; o.lueur.material.opacity = 0; }
      });
    }
    function rayonDf(p, rel) {
      var m = modf(rel + p.ph, p.per), h = p.per / 2, t = m < h ? m : p.per - m;
      return (p.d - p.A + 2 * p.A * t / h) * K;
    }
    D.rayonDf = rayonDf;
    function majRayons(rel, t) {
      anim.rayons.forEach(function (o) { o.g.position.z = -rayonDf(o.p, rel); o.g.children[2].material.opacity = 0.7 + 0.2 * Math.sin(t * 30); });
      anim.pylones.forEach(function (o) {
        var p = o.p, a = modf(p.a0 + p.w * rel, 4096);
        o.bras.rotation.y = a * PI * 2 / 4096;
      });
    }
    function majVents(rel, t, dt) {
      anim.vents.forEach(function (o) {
        var p = o.p, m = modf(rel + p.ph, p.per), actif = m < p.act;
        o.force += ((actif ? 1 : 0) - o.force) * Math.min(1, dt * 6);
        o.rot += dt * (2 + o.force * 22);
        o.helices.forEach(function (h) { h.rotation.x = o.rot; });
        var x0 = (p.x + p.a) * K, x1 = (p.x - p.a) * K;           // de la bouche vers le vide (sens de la poussée)
        if (o.cote < 0) { x0 = (p.x - p.a) * K; x1 = (p.x + p.a) * K; }
        o.trainees.forEach(function (tr) {
          var u = (t * (0.9 + tr.h * 0.6) + tr.h2) % 1;
          tr.m.position.x = x0 + (x1 - x0) * u;
          tr.m.position.z = -(p.d + (tr.h - 0.5) * 2 * p.b * 0.9) * K;
          tr.m.material.opacity = o.force * 0.55 * Math.sin(u * PI);
        });
      });
    }
    function majFlottes(t) {
      anim.flottes.forEach(function (o) { o.g.position.y = o.y + Math.sin(t * 1.3 + o.h * 9) * 0.22; o.g.rotation.z = Math.sin(t * 0.9 + o.h * 5) * 0.12; o.g.rotation.x = Math.sin(t * 0.7 + o.h * 3) * 0.08; });
      anim.zonesG.forEach(function (o) {
        var arr = o.pts.geometry.attributes.position.array;
        for (var i = 0; i < o.n; i++) arr[i * 3 + 1] = o.base[i * 3 + 1] + Math.sin(t * (0.8 + (i % 7) * 0.13) + i) * 0.35;
        o.pts.geometry.attributes.position.needsUpdate = true;
      });
    }
    function majGyros(t) {
      anim.gyros.forEach(function (o) {
        var a = t * 3.6 + o.ph;
        o.tourne.rotation.y = a;
        // La tache rouge au sol s'allume quand le faisceau balaie le couloir.
        o.tache.material.opacity = 0.28 * Math.max(0, Math.cos(a - (o.cote > 0 ? PI : 0)));
      });
    }
    function majVapeur(t) {
      for (var i = 0; i < nv; i++) {
        var v = vap[i], u = (t * 0.18 * v.v + v.h) % 1;
        posV[i * 3] = v.x + Math.sin(t * 0.7 + v.h * 9) * 0.25 * u; posV[i * 3 + 1] = 0.1 + u * 2.4; posV[i * 3 + 2] = v.z + (v.h - 0.5) * 0.6;
        var c2 = 0.16 * Math.sin(u * PI);
        colV[i * 3] = c2 * 0.85; colV[i * 3 + 1] = c2 * 0.9; colV[i * 3 + 2] = c2;
      }
      geoV.attributes.position.needsUpdate = true; geoV.attributes.color.needsUpdate = true;
    }
    var turboDecal = 0;
    function majTurbo(dt) { turboDecal = (turboDecal - dt * 1.6) % 1; matTurbo.map.offset.y = turboDecal; }
    // Arches des sas : vertes une fois franchies par le joueur (ambrées sinon) ; départ : trois feux.
    function majArches(e, moi) {
      var ss = moi >= 0 ? e.ss[moi] : 0;
      anim.arches.forEach(function (o) {
        var etat = moi >= 0 && ss >= o.i ? 1 : 0;
        if (etat === o.etat) return;
        o.etat = etat;
        o.mat.color.setHex(etat ? 0x5dff9a : 0xff8a2a); o.halo.material.color.setHex(etat ? 0x5dff9a : 0xff8a2a);
        o.halo.material.opacity = etat ? 0.4 : 0.22;
      });
    }
    function majDepart(e, kk) {
      var allumes = 0, vert = false;
      if (e.ph === 0) { var reste = (e.tf - kk) * O.TICK / 1000; allumes = reste > 2 ? 1 : reste > 1 ? 2 : 3; }
      else vert = true;
      feux.forEach(function (m2, i) { m2.color.setHex(vert ? 0x5dff9a : i < allumes ? 0xff3b2f : 0x3a0d0d); });
      ligneDepart.material.color.setHex(vert ? 0x5dff9a : 0xff3b2f);
    }

    return {
      groupe: groupe, capsules: capsules, long: long, fin: fin,
      maj: function (o) {
        majPortes(o.rel); majPlaques(o.rel, o.t); majRayons(o.rel, o.t); majVents(o.rel, o.t, o.dt); majFlottes(o.t);
        majGyros(o.t); majTurbo(o.dt); majArches(o.e, o.moi); majDepart(o.e, o.kk);
        if (A.qualite > 0) { vapeur.visible = true; majVapeur(o.t); } else vapeur.visible = false;
      },
    };
  };
})();
