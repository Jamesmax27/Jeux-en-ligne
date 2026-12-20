/*
 * 18-decor (Noyau Néon) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - coureur()  : un coureur masqué (capuche ou casque, visière lumineuse à la couleur de son équipe,
 *                 bandes et semelles lumineuses), articulé pour courir, charger et culbuter ;
 *  - noyau()    : le noyau d'énergie (cœur blanc, coque, anneaux, faisceau vers le ciel, lueur au sol) ;
 *  - zone()     : la zone de puissance (disque hexagonal qui pulse, rideau de lumière) et son annonce ;
 *  - toit(e)    : le toit d'une manche (sol mouillé, parapet bordé de néon, obstacles de la carte, reflets) ;
 *  - ville()    : les immeubles autour, leurs fenêtres et leurs enseignes (dessins sans texte), le ciel ;
 *  - pluie()    : la pluie et ses éclaboussures.
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le toit est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés : les enseignes sont des symboles (flèches, éclairs, vagues…).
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
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;

  // Couleurs de chaque toit : néon du parapet, deuxième néon (enseignes, lampes), lumière des verrières.
  var PALETTES = {
    terrasse: [0x2ef2ff, 0xff3bd4, 0xffd9a0],
    citernes: [0xffb02e, 0x2ef2ff, 0xffe3b0],
    verrieres: [0xa06bff, 0x2ef2ff, 0x9fe7ff],
    antennes: [0xff3b55, 0x3d8bff, 0xffc9a0],
    chantier: [0xff8a2a, 0xfff04a, 0xffd59a],
    jardin: [0x4dff9a, 0xff5fd0, 0xfff0b8],
    heliport: [0x3d8bff, 0xf4f7ff, 0xbfe0ff],
    enseignes: [0xff3bd4, 0x2ef2ff, 0xfff04a],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.terrasse; };

  // --- Textures peintes par le code ------------------------------------------------------------------
  // Sol du toit : dalles de bitume sombres, joints, flaques plus claires, grilles d'évacuation (4 m de côté).
  var texSol = null;
  function textureSol() {
    if (texSol) return texSol;
    texSol = A.toile(512, function (c, n) {
      c.fillStyle = '#17181f'; c.fillRect(0, 0, n, n);
      var d = n / 4, i, j;
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) {
        var h = hash(i * 7 + j * 31 + 5), v = 22 + Math.floor(h * 9);
        c.fillStyle = 'rgb(' + v + ',' + (v + 1) + ',' + (v + 8) + ')';
        c.fillRect(i * d + 2, j * d + 2, d - 4, d - 4);
        // Petit gravier.
        for (var g = 0; g < 70; g++) {
          var gx = i * d + hash(i * 97 + j * 13 + g * 3) * d, gy = j * d + hash(i * 41 + j * 77 + g * 5) * d, l = 10 + Math.floor(hash(g + i * 3 + j) * 30);
          c.fillStyle = 'rgba(' + (l + 20) + ',' + (l + 22) + ',' + (l + 34) + ',0.55)'; c.fillRect(gx, gy, 2, 2);
        }
      }
      // Flaques : la pluie fait briller le sol par endroits.
      for (i = 0; i < 6; i++) {
        var fx = hash(i * 19 + 2) * n, fy = hash(i * 23 + 9) * n, fr = n * (0.06 + hash(i * 5 + 1) * 0.09);
        var gr = c.createRadialGradient(fx, fy, 0, fx, fy, fr);
        gr.addColorStop(0, 'rgba(120,135,190,0.22)'); gr.addColorStop(0.7, 'rgba(110,120,170,0.12)'); gr.addColorStop(1, 'rgba(110,120,170,0)');
        c.fillStyle = gr; c.beginPath(); c.ellipse(fx, fy, fr, fr * 0.7, hash(i) * 3, 0, PI * 2); c.fill();
      }
      // Joints entre les dalles.
      c.strokeStyle = '#0c0d12'; c.lineWidth = 4;
      for (i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * d, 0); c.lineTo(i * d, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d); c.lineTo(n, i * d); c.stroke(); }
      // Une grille d'évacuation.
      c.fillStyle = '#0a0b10'; c.fillRect(d * 2.62, d * 1.62, d * 0.32, d * 0.32);
      c.strokeStyle = '#3a3d4a'; c.lineWidth = 2;
      for (i = 0; i < 6; i++) { c.beginPath(); c.moveTo(d * 2.64, d * (1.66 + i * 0.05)); c.lineTo(d * 2.92, d * (1.66 + i * 0.05)); c.stroke(); }
      // Fissures fines.
      c.strokeStyle = 'rgba(8,8,12,0.8)'; c.lineWidth = 1.5;
      for (i = 0; i < 5; i++) {
        var x = hash(i * 61 + 4) * n, y = hash(i * 17 + 8) * n;
        c.beginPath(); c.moveTo(x, y);
        for (j = 0; j < 4; j++) { x += (hash(i * 9 + j) - 0.5) * 40; y += (hash(i * 13 + j * 7) - 0.5) * 40; c.lineTo(x, y); }
        c.stroke();
      }
    });
    texSol.wrapS = texSol.wrapT = 1000;
    return texSol;
  }
  // Fenêtres des immeubles : 4 m × 4 m, deux étages de trois fenêtres, allumées ou non. Le coin (0, 0)
  // reste sombre : les toits des immeubles y prennent leur couleur.
  var texFenetres = null;
  function textureFenetres() {
    if (texFenetres) return texFenetres;
    texFenetres = A.toile(256, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      var cols = ['255,214,150', '255,236,200', '170,210,255', '255,170,220', '150,255,230'];
      for (var e = 0; e < 4; e++) for (var f = 0; f < 6; f++) {
        var h = hash(e * 31 + f * 7 + 3), x = 12 + f * 40, y = 10 + e * 62;
        if (h < 0.42) { c.fillStyle = 'rgb(10,12,20)'; c.fillRect(x, y, 26, 40); continue; }
        var col = cols[Math.floor(hash(e * 5 + f * 11) * cols.length)], a = 0.45 + hash(f * 3 + e) * 0.55;
        c.fillStyle = 'rgba(' + col + ',' + a.toFixed(2) + ')'; c.fillRect(x, y, 26, 40);
        // Store à moitié tiré, ombre d'un meuble.
        if (hash(e + f * 17) > 0.6) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x, y, 26, 8 + hash(e * f + 2) * 22); }
      }
      c.fillStyle = '#000'; c.fillRect(0, 0, 8, 8);
    });
    texFenetres.wrapS = texFenetres.wrapT = 1000;
    return texFenetres;
  }
  // Enseignes : huit symboles au néon (aucune lettre), sur une planche de 4 × 2 cases.
  var texSignes = null;
  function textureSignes() {
    if (texSignes) return texSignes;
    texSignes = A.toile(1024, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      var w = n / 4, h = n / 2;
      function tube(trace, i) {
        var ox = (i % 4) * w, oy = Math.floor(i / 4) * h;
        c.save(); c.translate(ox + w / 2, oy + h / 2); c.lineCap = 'round'; c.lineJoin = 'round';
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 34; c.shadowColor = '#fff'; c.shadowBlur = 40; c.beginPath(); trace(c, w); c.stroke();
        c.strokeStyle = '#fff'; c.lineWidth = 13; c.shadowBlur = 14; c.beginPath(); trace(c, w); c.stroke();
        c.restore();
      }
      var r = w * 0.32;
      tube(function (c) { c.moveTo(-r, 0); c.lineTo(r * 0.7, 0); c.moveTo(r * 0.15, -r * 0.6); c.lineTo(r * 0.8, 0); c.lineTo(r * 0.15, r * 0.6); }, 0);              // flèche
      tube(function (c) { c.moveTo(r * 0.25, -r); c.lineTo(-r * 0.35, r * 0.1); c.lineTo(r * 0.3, r * 0.05); c.lineTo(-r * 0.25, r); }, 1);                           // éclair
      tube(function (c) { for (var k = 0; k < 3; k++) { var y = -r * 0.5 + k * r * 0.5; c.moveTo(-r, y); for (var x = -r; x <= r; x += 6) c.lineTo(x, y + Math.sin(x / r * PI * 1.5) * r * 0.16); } }, 2);   // vagues
      tube(function (c) { c.arc(0, 0, r, 0, PI * 2); c.moveTo(r * 0.55, 0); c.arc(0, 0, r * 0.55, 0, PI * 2); c.moveTo(r * 0.12, 0); c.arc(0, 0, r * 0.12, 0, PI * 2); }, 3);  // cible
      tube(function (c) { c.moveTo(0, -r); c.lineTo(r * 0.8, 0); c.lineTo(0, r); c.lineTo(-r * 0.8, 0); c.closePath(); c.moveTo(0, -r * 0.45); c.lineTo(r * 0.35, 0); c.lineTo(0, r * 0.45); c.lineTo(-r * 0.35, 0); c.closePath(); }, 4);  // losanges
      tube(function (c) { for (var k = 0; k < 10; k++) { var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.42 : r; if (k) c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); }, 5);    // étoile
      tube(function (c) { c.arc(-r * 0.1, 0, r, PI * 0.35, PI * 1.65); c.arc(r * 0.35, -r * 0.05, r * 0.78, PI * 1.45, PI * 0.55, true); }, 6);                    // croissant
      tube(function (c) { for (var k = 0; k < 3; k++) { var x = -r * 0.7 + k * r * 0.55; c.moveTo(x, -r * 0.6); c.lineTo(x + r * 0.45, 0); c.lineTo(x, r * 0.6); } }, 7);   // chevrons
    });
    return texSignes;
  }
  D.textureSignes = textureSignes;
  // Uv d'une case de la planche des symboles.
  function uvSigne(geo, i) {
    var u = geo.attributes.uv, cx = (i % 4) / 4, cy = 1 - (Math.floor(i / 4) + 1) / 2;
    for (var k = 0; k < u.count; k++) u.setXY(k, cx + u.getX(k) / 4, cy + u.getY(k) / 2);
    return geo;
  }
  // Hexagones de la zone de puissance, et dégradé vertical des rideaux de lumière.
  function degradeVertical(geo, haut) {
    var p = geo.attributes.position, col = [];
    for (var i = 0; i < p.count; i++) { var f = Math.max(0, Math.min(1, p.getY(i) / haut + 0.5)); var v = Math.pow(1 - f, 1.6); col.push(v, v, v); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }
  D.degradeVertical = degradeVertical;

  // --- Coureur ---------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      bassin: cyl(0.17, 0.15, 0.2, 14),
      torse: cyl(0.2, 0.17, 0.5, 14),
      epaules: new T3.SphereGeometry(0.205, 14, 8, 0, PI * 2, 0, PI / 2),
      bande: boite(0.06, 0.52, 0.42),
      col: cyl(0.13, 0.15, 0.08, 14),
      tete: new T3.SphereGeometry(0.15, 16, 12),
      masque: new T3.SphereGeometry(0.138, 16, 12),
      visiere: new T3.TorusGeometry(0.15, 0.024, 6, 18, PI * 0.62),
      capuche: new T3.SphereGeometry(0.172, 16, 12, 0, PI * 2, 0, PI * 0.62),
      capucheDos: new T3.SphereGeometry(0.16, 12, 8),
      casque: new T3.SphereGeometry(0.168, 16, 10, 0, PI * 2, 0, PI * 0.55),
      casqueBande: boite(0.05, 0.04, 0.34),
      casquette: cyl(0.16, 0.16, 0.08, 16),
      visiereCasquette: boite(0.2, 0.025, 0.14),
      bonnet: new T3.SphereGeometry(0.162, 14, 10, 0, PI * 2, 0, PI * 0.58),
      pompon: new T3.IcosahedronGeometry(0.06, 1),
      bras: cyl(0.062, 0.055, 0.5, 10),
      brasBande: cyl(0.066, 0.066, 0.05, 10),
      gant: new T3.SphereGeometry(0.068, 10, 8),
      jambe: cyl(0.085, 0.07, 0.56, 10),
      chaussure: boite(0.13, 0.1, 0.26),
      semelle: boite(0.14, 0.026, 0.27),
      sac: boite(0.26, 0.3, 0.12),
      sacBande: boite(0.27, 0.035, 0.125),
      etoile: new T3.IcosahedronGeometry(0.055, 0),
    };
  }
  var ECHELLE = 1.2;
  D.ECHELLE = ECHELLE;
  var VESTES = [0x2b2f3a, 0x3a2b45, 0x1f3340, 0x45302c];
  var PANTALONS = [0x1b1d26, 0x23202e, 0x1c2630, 0x2a2424];
  D.coureur = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    // Un peu plus grand que nature : on le lit mieux de loin (sa place sur le toit reste celle de la simulation).
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.75; corps.position.y = -0.75;
    // Trois matières par coureur : la veste (teinte de la tenue ; masque, gants, sac en sombre par la
    // couleur des sommets), le pantalon (chaussures en sombre), et le néon à la couleur de l'équipe.
    var veste = A.matiere(0x2b2f3a, { vertexColors: true, bord: 0.5, teinteBord: 0x8fa4ff });
    var pantalon = A.matiere(0x1b1d26, { vertexColors: true, bord: 0.35, teinteBord: 0x6070c0 });
    var neon = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var CLAIR = 0xffffff, SOMBRE = 0x2a2a30;
    // Une pièce : des formes réunies en une seule, sous une matière. l : [forme, matrice, teinte].
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? CLAIR : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }

    // Tronc : bassin, torse qui se penche (pivot aux hanches), sac sur le dos.
    piece(corps, pantalon, [[formes.bassin, M(0, 0.66, 0)]], true);
    var torse = new T3.Group(); torse.position.y = 0.72; corps.add(torse);
    piece(torse, veste, [[formes.torse, M(0, 0.25, 0)], [formes.epaules, M(0, 0.48, 0, 0, 0, 0, 1, 0.45, 0.85)],
      [formes.col, M(0, 0.53, 0), SOMBRE], [formes.sac, M(0, 0.28, -0.21), SOMBRE]], true);
    piece(torse, neon, [[formes.bande, M(0.06, 0.25, 0.006, 0, 0, 0.62, 1, 1, 0.96)], [formes.sacBande, M(0, 0.34, -0.212)]]);

    // Tête : cagoule et masque sombres, visière lumineuse ; couvre-chefs (un seul visible, selon la tenue).
    var tete = new T3.Group(); tete.position.y = 0.66; torse.add(tete);
    piece(tete, veste, [[formes.tete, M(0, 0.02, 0), SOMBRE], [formes.masque, M(0, 0.0, 0.03, 0, 0, 0, 1, 0.95, 0.9), 0x1c1c22]], true);
    // Arc de 0,62 demi-tour, tourné pour être centré sur le devant du visage (+z).
    piece(tete, neon, [[formes.visiere, M(0, 0.03, 0.012, PI / 2 + 0.05, 0, PI * 0.19)]]);
    var coiffes = [
      [[[formes.capuche, M(0, 0.02, -0.012, -0.25, 0, 0)], [formes.capucheDos, M(0, -0.06, -0.12, 0, 0, 0, 1, 0.8, 0.8)]], null],
      [[[formes.casque, M(0, 0.03, -0.005), SOMBRE]], [[formes.casqueBande, M(0, 0.16, -0.01)]]],
      [[[formes.casquette, M(0, 0.12, 0)], [formes.visiereCasquette, M(0, 0.1, 0.14, 0.12, 0, 0)]], null],
      [[[formes.bonnet, M(0, 0.03, 0)]], [[formes.pompon, M(0, 0.19, 0)]]],
    ].map(function (l) {
      var c = new T3.Group();
      piece(c, veste, l[0], true);
      if (l[1]) piece(c, neon, l[1]);
      tete.add(c);
      return c;
    });

    // Bras (pivot à l'épaule) et jambes (pivot à la hanche), pendus vers le bas.
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.45, 0); torse.add(m);
      piece(m, veste, [[formes.bras, M(0, -0.25, 0)], [formes.gant, M(0, -0.52, 0), SOMBRE]], true);
      piece(m, neon, [[formes.brasBande, M(0, -0.19, 0)]]);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.62, 0); corps.add(m);
      piece(m, pantalon, [[formes.jambe, M(0, -0.28, 0)], [formes.chaussure, M(0, -0.57, 0.04), SOMBRE]], true);
      piece(m, neon, [[formes.semelle, M(0, -0.615, 0.04)]]);
      return m;
    }
    var brasG = bras(-0.25), brasD = bras(0.25), jambeG = jambe(-0.1), jambeD = jambe(0.1);
    // Étoiles de la culbute, qui tournent au-dessus de la tête.
    var etoiles = new T3.Group(); etoiles.position.y = 1.98;
    var matEtoile = new T3.MeshBasicMaterial({ color: 0xfff3a8 });
    for (var s = 0; s < 4; s++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(s * PI / 2) * 0.24, 0, Math.sin(s * PI / 2) * 0.24));
    etoiles.visible = false; g.add(etoiles);
    // Traînée de la charge (deux bandes de lumière derrière le coureur).
    var trainee = new T3.Group();
    var matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.7, 2.2), matTrainee, (t ? 0.16 : -0.16), 0.75 + t * 0.12, -1.1); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    // Bulle du porteur qui vient d'attraper le noyau (on ne peut pas le lui prendre).
    var bulle = maille(new T3.SphereGeometry(0.86, 20, 14), additif(0xffffff, { opacity: 0.16 }), 0, 0.96, 0);
    bulle.visible = false; g.add(bulle);
    // Ombre ronde (appareil sans ombres portées) et anneau à la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.34, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.4, 0.5, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.8, 1.8), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, coiffes: coiffes, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD,
      veste: veste, pantalon: pantalon, neon: neon, etoiles: etoiles, trainee: trainee, matTrainee: matTrainee, bulle: bulle, ombre: ombre, anneau: anneau, lueur: lueur,
      phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1, roule: 0 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.neon.color.setHex(couleur); p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.veste.color.setHex(VESTES[(st >> 2) & 3]);
      p.pantalon.color.setHex(PANTALONS[(st >> 4) & 3]);
    }
  };

  // --- Noyau -----------------------------------------------------------------------------------------
  D.noyau = function () {
    var g = new T3.Group(), boule = new T3.Group(); g.add(boule);
    var coeur = maille(new T3.SphereGeometry(0.15, 20, 14), new T3.MeshBasicMaterial({ color: 0xffffff }));
    var coque = maille(new T3.SphereGeometry(0.25, 24, 16), additif(0x8ff4ff, { opacity: 0.42 }));
    var coque2 = maille(new T3.IcosahedronGeometry(0.29, 1), additif(0x5fd8ff, { opacity: 0.22, wireframe: true }));
    boule.add(coeur); boule.add(coque); boule.add(coque2);
    var anneaux = [];
    for (var i = 0; i < 2; i++) {
      var a = maille(new T3.TorusGeometry(0.38 + i * 0.07, 0.014, 6, 48), new T3.MeshBasicMaterial({ color: i ? 0xd9a8ff : 0x8ff4ff }));
      a.rotation.x = PI / 2 + (i ? 0.7 : -0.5); boule.add(a); anneaux.push(a);
    }
    var halo = maille(new T3.PlaneGeometry(2.2, 2.2), additif(0xbff8ff, { map: A.halo(), opacity: 0.8 }));
    boule.add(halo);
    // Faisceau vers le ciel : on retrouve le noyau d'un coup d'œil, même derrière un obstacle.
    var geoF = degradeVertical(cyl(0.42, 0.16, 26, 18, true), 26);
    geoF.translate(0, 13, 0);
    var faisceau = maille(geoF, additif(0x8ff4ff, { vertexColors: true, opacity: 0.32, side: T3.DoubleSide }));
    g.add(faisceau);
    var sol = maille(new T3.PlaneGeometry(3.2, 3.2), additif(0x8ff4ff, { map: A.halo(), opacity: 0.55 }), 0, 0.02, 0);
    sol.rotation.x = -PI / 2; g.add(sol);
    var onde = maille(new T3.RingGeometry(0.9, 1, 40), additif(0xffffff, { opacity: 0 }), 0, 0.03, 0);
    onde.rotation.x = -PI / 2; g.add(onde);
    return { g: g, boule: boule, coeur: coeur, coque: coque, coque2: coque2, anneaux: anneaux, halo: halo, faisceau: faisceau, sol: sol, onde: onde };
  };
  // Socle au centre du toit : le noyau y attend avant « Partez ! ».
  D.socle = function () {
    var g = new T3.Group();
    var geo = A.fusion([
      [cyl(0.62, 0.7, 0.12, 6), M(0, 0.06, 0), 0x2c2f3a],
      [cyl(0.45, 0.5, 0.1, 6), M(0, 0.17, 0), 0x3a3e4c],
    ]);
    var pied = maille(geo, A.matiere(0xffffff, { vertexColors: true, bord: 0.4, teinteBord: 0x8ff4ff }));
    pied.receiveShadow = true; g.add(pied);
    var cercle = maille(new T3.TorusGeometry(0.47, 0.018, 6, 6), new T3.MeshBasicMaterial({ color: 0x8ff4ff }), 0, 0.225, 0);
    cercle.rotation.x = PI / 2; g.add(cercle);
    var marque = maille(new T3.RingGeometry(1.0, 1.08, 6), additif(0x8ff4ff, { opacity: 0.4 }), 0, 0.012, 0);
    marque.rotation.x = -PI / 2; g.add(marque);
    return { g: g, cercle: cercle, marque: marque };
  };

  // --- Zone de puissance --------------------------------------------------------------------------------
  var COULEUR_ZONE = 0xff2fd6;
  D.COULEUR_ZONE = COULEUR_ZONE;
  D.zone = function () {
    var g = new T3.Group();
    var mat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uC: { value: new T3.Color(COULEUR_ZONE) }, uF: { value: 1 } },
      vertexShader: 'varying vec2 vP;\nvoid main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform float uT; uniform vec3 uC; uniform float uF;', 'varying vec2 vP;',
        // Distance au bord de l'hexagone le plus proche (pavage).
        'float hexa(vec2 p) { p = abs(p); return max(dot(p, vec2(0.8660254, 0.5)), p.y); }',
        'void main() {',
        '  float r = length(vP);',
        '  vec2 q = vP * 7.0; vec2 a = mod(q, vec2(1.7320508, 1.0)) - vec2(0.8660254, 0.5); vec2 b = mod(q - vec2(0.8660254, 0.5), vec2(1.7320508, 1.0)) - vec2(0.8660254, 0.5);',
        '  vec2 h = dot(a, a) < dot(b, b) ? a : b; float bord = smoothstep(0.43, 0.49, hexa(h));',
        '  float onde = 0.5 + 0.5 * sin(r * 14.0 - uT * 5.0);',
        '  float cercle = smoothstep(0.9, 0.97, r) * (1.0 - smoothstep(0.985, 1.0, r));',
        '  float fond = (1.0 - smoothstep(0.85, 1.0, r)) * (0.10 + 0.22 * bord * (0.5 + 0.5 * onde));',
        '  gl_FragColor = vec4(uC * (fond + cercle * 1.3) * uF, 1.0);',
        '}',
      ].join('\n'),
    });
    var disque = maille(new T3.CircleGeometry(1, 64), mat, 0, 0.018, 0);
    disque.rotation.x = -PI / 2; g.add(disque);
    var geoR = degradeVertical(cyl(1, 1, 1.4, 64, true), 1.4);
    geoR.translate(0, 0.7, 0);
    var rideau = maille(geoR, additif(COULEUR_ZONE, { vertexColors: true, opacity: 0.45, side: T3.DoubleSide }));
    g.add(rideau);
    // Annonce : anneau qui clignote et se referme à l'endroit de la prochaine zone.
    var annonce = new T3.Group();
    var bague = maille(new T3.RingGeometry(0.93, 1, 64), additif(COULEUR_ZONE, { opacity: 0.8 }), 0, 0.02, 0);
    bague.rotation.x = -PI / 2; annonce.add(bague);
    var cible = maille(new T3.RingGeometry(0.97, 1, 64), additif(0xffffff, { opacity: 0.6 }), 0, 0.022, 0);
    cible.rotation.x = -PI / 2; annonce.add(cible);
    g.visible = false; annonce.visible = false;
    return { g: g, mat: mat, disque: disque, rideau: rideau, annonce: annonce, bague: bague, cible: cible };
  };

  // --- Obstacles du toit ------------------------------------------------------------------------------
  // Chaque obstacle ajoute ses formes à trois listes fusionnées : mat (éclairé), lum (lumineux), et à des
  // pièces animées (ventilateurs, lampes qui clignotent, vapeur, faisceaux). (x, z) : centre au sol.
  function sombre(c, f) { return A.melange(c, 0x000000, f); }
  var OBJ = {
    clim: function (L, x, z, a, b, P) {
      L.mat.push([boite(2 * a, 0.95, 2 * b), M(x, 0.475, z), 0x5a5f6d]);
      L.mat.push([boite(2 * a + 0.04, 0.06, 2 * b + 0.04), M(x, 0.96, z), 0x6d7280]);
      // Ailettes sur les côtés, tuyau qui descend.
      for (var i = 0; i < 5; i++) L.mat.push([boite(2 * a + 0.02, 0.025, 0.02), M(x, 0.2 + i * 0.14, z + b + 0.005), 0x3a3e49]);
      L.mat.push([cyl(0.05, 0.05, 0.9, 8), M(x - a - 0.07, 0.45, z - b * 0.5), 0x7a7f8c]);
      var r = Math.min(a, b) * 0.72;
      L.mat.push([cyl(r, r, 0.02, 20), M(x, 0.995, z), 0x191b22]);
      L.ventilos.push([x, 1.005, z, r * 0.92]);
      L.lum.push([boite(0.05, 0.05, 0.02), M(x + a * 0.7, 0.8, z + b + 0.012), 0x52ff8a]);
      L.reflets.push([x, z + b + 0.4, 0.8, 0.5, 0x52ff8a, 0.25]);
    },
    cheminee: function (L, x, z, r) {
      L.mat.push([cyl(r * 0.94, r, 1.5, 16), M(x, 0.75, z), 0x4b3330]);
      for (var i = 0; i < 6; i++) L.mat.push([cyl(r + 0.004, r + 0.004, 0.02, 16), M(x, 0.15 + i * 0.24, z), 0x352422]);
      L.mat.push([cyl(r * 1.08, r * 1.08, 0.12, 16), M(x, 1.56, z), 0x30323a]);
      L.mat.push([cyl(r * 0.7, r * 0.7, 0.04, 16), M(x, 1.63, z), 0x0b0b0f]);
      L.vapeur.push([x, 1.7, z, r * 0.6]);
    },
    citerne: function (L, x, z, r) {
      var R = r * 0.96;
      for (var i = 0; i < 4; i++) { var an = PI / 4 + i * PI / 2; L.mat.push([cyl(0.05, 0.06, 0.95, 8), M(x + Math.cos(an) * R * 0.72, 0.475, z + Math.sin(an) * R * 0.72), 0x2b2d35]); }
      L.mat.push([boite(R * 1.5, 0.05, 0.06), M(x, 0.5, z, 0, PI / 4, 0), 0x2b2d35]);
      L.mat.push([boite(R * 1.5, 0.05, 0.06), M(x, 0.5, z, 0, -PI / 4, 0), 0x2b2d35]);
      L.mat.push([cyl(R, R, 1.7, 22), M(x, 1.8, z), 0x5f4330]);
      for (i = 0; i < 4; i++) L.mat.push([cyl(R + 0.012, R + 0.012, 0.05, 22), M(x, 1.08 + i * 0.48, z), 0x26272d]);
      L.mat.push([new T3.ConeGeometry(R * 1.06, 0.55, 22), M(x, 2.92, z), 0x3d3f48]);
      L.mat.push([boite(0.08, 1.7, 0.05), M(x + R + 0.03, 1.8, z), 0x26272d]);
      L.lampes.push([x, 3.25, z, 0xff3b55]);
      L.reflets.push([x, z, R * 2.6, R * 2.6, 0xffb02e, 0.12]);
    },
    verriere: function (L, x, z, a, b, P) {
      L.mat.push([boite(2 * a, 0.5, 2 * b), M(x, 0.25, z), 0x3c404d]);
      L.mat.push([boite(2 * a + 0.06, 0.08, 2 * b + 0.06), M(x, 0.52, z), 0x2a2d36]);
      // Vitre éclairée par en dessous, coupée par des montants.
      L.lum.push([boite(2 * a - 0.12, 0.02, 2 * b - 0.12), M(x, 0.55, z), sombre(P[2], 0.25)]);
      var n = Math.max(2, Math.round(Math.max(a, b) * 2.2)), long = a > b;
      for (var i = 1; i < n; i++) {
        var f = -1 + 2 * i / n;
        L.mat.push([long ? boite(0.05, 0.04, 2 * b) : boite(2 * a, 0.04, 0.05), M(long ? x + f * a : x, 0.575, long ? z : z + f * b), 0x1c1e25]);
      }
      L.mat.push([long ? boite(2 * a, 0.04, 0.05) : boite(0.05, 0.04, 2 * b), M(x, 0.575, z), 0x1c1e25]);
      L.reflets.push([x, z, 2 * a + 1.6, 2 * b + 1.6, P[2], 0.22]);
    },
    mat: function (L, x, z, r) {
      L.mat.push([boite(2 * r, 0.3, 2 * r), M(x, 0.15, z), 0x3a3d48]);
      L.mat.push([cyl(r * 0.22, r * 0.3, 4.2, 8), M(x, 2.3, z), 0x7d828f]);
      L.mat.push([boite(r * 2.4, 0.04, 0.04), M(x, 3.1, z, 0, hash(x * 10 + z) * PI, 0), 0x7d828f]);
      L.mat.push([boite(r * 1.6, 0.04, 0.04), M(x, 3.7, z, 0, hash(x * 7 - z) * PI, 0), 0x7d828f]);
      if (hash(x * 3 + z * 5) > 0.45) L.mat.push([cyl(0.28, 0.06, 0.1, 14), M(x + 0.1, 2.6, z, PI / 2.4, hash(z) * 6, 0), 0xc9ccd4]);
      L.lampes.push([x, 4.45, z, 0xff3b55]);
    },
    caisse: function (L, x, z, a, b) {
      var bois = [0x6e5236, 0x5a5f6b, 0x7a3f2e][Math.floor(hash(x * 13 + z * 7) * 3)];
      function caisse(cx, cy, cz, l, h, p, c) {
        L.mat.push([boite(l, h, p), M(cx, cy + h / 2, cz), c]);
        L.mat.push([boite(l + 0.01, 0.04, p + 0.01), M(cx, cy + h * 0.25, cz), sombre(c, 0.45)]);
        L.mat.push([boite(l + 0.01, 0.04, p + 0.01), M(cx, cy + h * 0.75, cz), sombre(c, 0.45)]);
      }
      if (Math.max(a, b) > 0.9) {
        var long = a > b, l1 = long ? a : b;
        caisse(long ? x - l1 / 2 : x, 0, long ? z : z - l1 / 2, long ? l1 - 0.02 : 2 * a, 1.0, long ? 2 * b : l1 - 0.02, bois);
        caisse(long ? x + l1 / 2 : x, 0, long ? z : z + l1 / 2, long ? l1 - 0.02 : 2 * a, 0.8, long ? 2 * b : l1 - 0.02, sombre(bois, 0.15));
        caisse(long ? x - l1 * 0.4 : x, 1.0, long ? z : z - l1 * 0.4, long ? l1 * 0.8 : 2 * a * 0.85, 0.6, long ? 2 * b * 0.85 : l1 * 0.8, A.melange(bois, 0xffffff, 0.1));
      } else {
        caisse(x, 0, z, 2 * a, 0.9, 2 * b, bois);
        caisse(x + 0.04, 0.9, z - 0.03, 2 * a * 0.8, 0.55, 2 * b * 0.8, sombre(bois, 0.12));
      }
      // Lampe de chantier posée dessus.
      if (hash(x + z * 3) > 0.55) { L.lum.push([boite(0.14, 0.1, 0.06), M(x, 1.55, z), 0xffd27a]); L.reflets.push([x, z, 2.2, 2.2, 0xffd27a, 0.2]); }
    },
    bac: function (L, x, z, a, b, P) {
      L.mat.push([boite(2 * a, 0.5, 2 * b), M(x, 0.25, z), 0x3b2b20]);
      L.mat.push([boite(2 * a + 0.06, 0.05, 2 * b + 0.06), M(x, 0.51, z), 0x2a1f17]);
      L.mat.push([boite(2 * a - 0.08, 0.02, 2 * b - 0.08), M(x, 0.52, z), 0x14100c]);
      var long = a > b, l = long ? a : b, n = Math.max(3, Math.round(l * 2.6));
      for (var i = 0; i < n; i++) {
        var f = -1 + (2 * i + 1) / n, h = hash(i * 17 + x * 5), rr = 0.22 + h * 0.14;
        L.mat.push([new T3.IcosahedronGeometry(rr, 1), M(long ? x + f * a * 0.92 : x + (h - 0.5) * 0.1, 0.62 + rr * 0.7, long ? z + (h - 0.5) * 0.1 : z + f * b * 0.92, h, h * 3, 0, 1, 0.85, 1), h > 0.5 ? 0x2f6e46 : 0x3a8a55]);
        if (i % 2 === 0) L.lum.push([new T3.IcosahedronGeometry(0.03, 0), M(long ? x + f * a * 0.92 : x + 0.15, 1.05 + h * 0.2, long ? z + 0.15 : z + f * b * 0.92), 0xffe3a0]);
      }
      L.reflets.push([x, z, 2 * a + 1, 2 * b + 1, 0xffe3a0, 0.1]);
    },
    arbre: function (L, x, z, r) {
      L.mat.push([cyl(r, r * 0.8, 0.6, 16), M(x, 0.3, z), 0x5a3427]);
      L.mat.push([cyl(r * 1.04, r * 1.04, 0.06, 16), M(x, 0.61, z), 0x3c2219]);
      L.mat.push([cyl(0.05, 0.07, 1.3, 8), M(x, 1.2, z), 0x3a2a1f]);
      for (var i = 0; i < 4; i++) {
        var an = i * 2.1 + hash(x * 3) * 3, d = i ? 0.28 : 0, rr = 0.45 - i * 0.04;
        L.mat.push([new T3.IcosahedronGeometry(rr, 1), M(x + Math.cos(an) * d, 1.9 + (i ? 0.18 * hash(i + x) : 0.25), z + Math.sin(an) * d), i % 2 ? 0x2a6b45 : 0x24603e]);
      }
      for (i = 0; i < 7; i++) { var a2 = i * 0.9 + x; L.lum.push([new T3.IcosahedronGeometry(0.028, 0), M(x + Math.cos(a2) * 0.45, 1.6 + (i % 3) * 0.25, z + Math.sin(a2) * 0.45), 0xffe3a0]); }
      L.reflets.push([x, z, 2.4, 2.4, 0xffe3a0, 0.14]);
    },
    projecteur: function (L, x, z, r, b, P) {
      L.mat.push([cyl(r, r * 1.1, 0.35, 18), M(x, 0.175, z), 0x2c2f39]);
      L.mat.push([cyl(r * 0.25, r * 0.3, 0.9, 10), M(x, 0.8, z), 0x4a4e5b]);
      // Tête penchée vers l'extérieur et le ciel (Euler : on penche autour de z, puis on tourne vers u),
      // pour qu'on ne voie pas la vitre de face depuis la caméra.
      var an = Math.atan2(z, x), th = 0.95;
      var ux = Math.cos(an), uz = Math.sin(an), nx = Math.sin(th) * ux, ny = Math.cos(th), nz = Math.sin(th) * uz;
      var hx = x + ux * 0.1, hy = 1.3, hz = z + uz * 0.1;
      L.mat.push([cyl(r * 0.55, r * 0.45, 0.5, 18), M(hx, hy, hz, 0, PI - an, th), 0x3a3e4a]);
      L.lum.push([cyl(r * 0.4, r * 0.4, 0.02, 18), M(hx + nx * 0.26, hy + ny * 0.26, hz + nz * 0.26, 0, PI - an, th), 0xbcd4ff]);
      L.faisceaux.push([hx + nx * 0.27, hy + ny * 0.27, hz + nz * 0.27, ux, uz, r * 0.4]);
      L.reflets.push([x, z, r * 3, r * 3, 0xbfe0ff, 0.18]);
    },
    balise: function (L, x, z, a, b, P) {
      L.mat.push([boite(2 * a, 0.35, 2 * b), M(x, 0.175, z), 0x2a2c34]);
      var long = a > b, n = 4;
      for (var i = 0; i < n; i++) {
        var f = -1 + (2 * i + 1) / n;
        L.mat.push([cyl(0.07, 0.08, 0.06, 10), M(long ? x + f * a : x, 0.38, long ? z : z + f * b), 0x1a1b20]);
        L.lampes.push([long ? x + f * a : x, 0.44, long ? z : z + f * b, i % 2 ? 0xfff04a : P[0]]);
      }
      L.reflets.push([x, z, 2 * a + 1.4, 2 * b + 1.4, 0xfff04a, 0.18]);
    },
    enseigne: function (L, x, z, a, b, P) {
      var long = a > b, l = 2 * Math.max(a, b), ep = 2 * Math.min(a, b), H = 2.5;
      var rot = long ? 0 : PI / 2;
      L.mat.push([boite(l, 0.6, ep), M(x, 0.3, z, 0, rot, 0), 0x2a2c35]);
      L.mat.push([boite(l, H - 0.6, ep * 0.55), M(x, 0.6 + (H - 0.6) / 2, z, 0, rot, 0), 0x121318]);
      L.mat.push([boite(l + 0.08, 0.08, ep * 0.7), M(x, H + 0.04, z, 0, rot, 0), 0x3a3d48]);
      L.mat.push([boite(0.08, H, ep * 0.7), M(x + (long ? l / 2 : 0), H / 2, z + (long ? 0 : l / 2), 0, rot, 0), 0x3a3d48]);
      L.mat.push([boite(0.08, H, ep * 0.7), M(x - (long ? l / 2 : 0), H / 2, z - (long ? 0 : l / 2), 0, rot, 0), 0x3a3d48]);
      var i = Math.floor(hash(Math.round(x * 13 + z * 29)) * 8), c = hash(Math.round(x * 5 - z * 3)) > 0.5 ? P[0] : P[1];
      L.signes.push([x, 0.6 + (H - 0.6) / 2, z, rot, l * 0.92, H - 0.75, ep * 0.28, i, c]);
      L.reflets.push([x, z, long ? l + 1.5 : 2.6, long ? 2.6 : l + 1.5, c, 0.3]);
    },
  };

  // Toit d'une manche : sol, parapet, obstacles (e.ob), reflets. P : couleurs du toit.
  D.toit = function (e, nomCarte) {
    var P = D.palette(nomCarte), HS = e.HS / 1000, g = new T3.Group();
    var L = { mat: [], lum: [], reflets: [], ventilos: [], lampes: [], vapeur: [], faisceaux: [], signes: [] };
    var OBJETS = F.O.OBJETS || ['clim', 'cheminee', 'citerne', 'verriere', 'mat', 'caisse', 'bac', 'arbre', 'projecteur', 'balise', 'enseigne'];
    // Sol mouillé.
    var tex = textureSol().clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = 1000; tex.repeat.set(HS / 2, HS / 2);
    var sol = maille(new T3.PlaneGeometry(2 * HS, 2 * HS), new T3.MeshLambertMaterial({ map: tex, color: 0xb8bed6 }));
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    // Parapet de béton, chaperon, bande de néon sur le bord intérieur, et façade de l'immeuble.
    var E = HS + 0.16, l = 2 * HS + 0.64;
    [[0, -E, l, 0.32], [0, E, l, 0.32], [-E, 0, 0.32, l], [E, 0, 0.32, l]].forEach(function (p) {
      L.mat.push([boite(p[2], 0.6, p[3]), M(p[0], 0.3, p[1]), 0x3a3c47]);
      L.mat.push([boite(p[2] + 0.06, 0.06, p[3] + 0.06), M(p[0], 0.63, p[1]), 0x4c4f5c]);
    });
    var N = HS + 0.005;
    [[0, -N, 2 * HS, 0.05], [0, N, 2 * HS, 0.05], [-N, 0, 0.05, 2 * HS], [N, 0, 0.05, 2 * HS]].forEach(function (p) {
      L.lum.push([boite(p[2], 0.05, p[3]), M(p[0], 0.52, p[1]), P[0]]);
    });
    // Reflets du néon du parapet sur le sol mouillé.
    [[0, -HS + 0.5, 2 * HS, 1.4], [0, HS - 0.5, 2 * HS, 1.4], [-HS + 0.5, 0, 1.4, 2 * HS], [HS - 0.5, 0, 1.4, 2 * HS]].forEach(function (p) { L.reflets.push([p[0], p[1], p[2], p[3], P[0], 0.22]); });
    // Façade de l'immeuble sous le toit (on la voit au bord de l'écran).
    var facade = uvBoite(boite(2 * HS + 0.64, 40, 2 * HS + 0.64), 2 * HS + 0.64, 40, 2 * HS + 0.64);
    g.add(maille(A.fusion([[facade, M(0, -20.02, 0), 0x8890b0]], { uv: true }), matImmeubles()));
    // Marques au sol : héliport (cercle et cible), sinon un chemin peint.
    var marques = [];
    if (nomCarte === 'heliport') {
      marques.push([new T3.RingGeometry(HS * 0.5, HS * 0.5 + 0.22, 64), 0xf4f7ff, 0.32]);
      marques.push([new T3.RingGeometry(HS * 0.3, HS * 0.3 + 0.12, 64), 0xfff04a, 0.3]);
    } else if (nomCarte === 'chantier') {
      for (var k = 0; k < 6; k++) marques.push([new T3.PlaneGeometry(0.3, 1.2), 0xfff04a, 0.25, M(-HS * 0.85 + k * 0.6, 0, HS * 0.86, 0, 0, 0.6)]);
    }
    marques.forEach(function (m) {
      var x = maille(m[0], new T3.MeshBasicMaterial({ color: m[1], transparent: true, opacity: m[2], depthWrite: false }));
      if (m[3]) x.applyMatrix4(m[3]);
      x.rotation.x = -PI / 2; x.position.y = 0.008; g.add(x);
    });
    // Obstacles.
    var ob = e.ob;
    for (var i = 0; i < ob.length; i += 6) {
      var nom = OBJETS[ob[i + 5]], f = OBJ[nom], x0 = ob[i + 1] / 1000, z0 = ob[i + 2] / 1000, a = ob[i + 3] / 1000, b = ob[i + 4] / 1000;
      if (f) f(L, x0, z0, a, b, P);
    }
    // Fusion : une forme éclairée, une forme lumineuse.
    var matSolide = A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: A.melange(P[0], 0xffffff, 0.4) });
    var solide = maille(A.fusion(L.mat), matSolide);
    solide.castShadow = A.qualite > 1; solide.receiveShadow = true; g.add(solide);
    if (L.lum.length) g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    // Reflets : taches de lumière couchées sur le sol mouillé.
    if (L.reflets.length) {
      var lr = L.reflets.map(function (r) { return [new T3.PlaneGeometry(1, 1), M(r[0], 0.01, r[1], -PI / 2, 0, 0, r[2], r[3], 1), A.melange(0x000000, r[4], r[5])]; });
      g.add(maille(A.fusion(lr, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true })));
    }
    // Enseignes posées sur le toit : symbole lumineux sur les deux faces.
    var anims = { ventilos: null, lampes: null, vapeur: null, faisceaux: null, signes: null, t0: hash(e.ca + 3) * 10 };
    if (L.signes.length) {
      var ls = [];
      L.signes.forEach(function (s) {
        for (var face = 0; face < 2; face++) ls.push([uvSigne(new T3.PlaneGeometry(1, 1), s[7]), orienterSigne(s, face), s[8]]);
      });
      anims.signes = maille(A.fusion(ls, { uv: true }), additif(0xffffff, { map: textureSignes(), vertexColors: true }));
      g.add(anims.signes);
    }
    if (L.ventilos.length) {
      var geoV = A.fusion([[boite(1.8, 0.012, 0.16), null, 0x8d93a3], [boite(0.16, 0.012, 1.8), null, 0x8d93a3]]);
      anims.ventilos = new T3.InstancedMesh(geoV, A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }), L.ventilos.length);
      anims.ventilos.userData.l = L.ventilos;
      g.add(anims.ventilos);
    }
    if (L.lampes.length) {
      anims.lampes = new T3.InstancedMesh(new T3.SphereGeometry(0.07, 10, 8), new T3.MeshBasicMaterial({ color: 0xffffff }), L.lampes.length);
      anims.lampes.userData.l = L.lampes;
      L.lampes.forEach(function (p, k) { anims.lampes.setMatrixAt(k, M(p[0], p[1], p[2])); anims.lampes.setColorAt(k, new T3.Color(p[3])); });
      g.add(anims.lampes);
    }
    if (L.faisceaux.length) {
      var lf = [];
      L.faisceaux.forEach(function (f) {
        // Cône de lumière couché vers le ciel, au-dessus de la ville.
        var geo = degradeVertical(cyl(1.8, f[5], 14, 16, true), 14);
        geo.translate(0, 7, 0);
        var m = new T3.Matrix4().makeRotationAxis(new T3.Vector3(f[4], 0, -f[3]).normalize(), 0.95);
        m.setPosition(f[0], f[1], f[2]);
        lf.push([geo, m, 0xbfe0ff]);
      });
      anims.faisceaux = maille(A.fusion(lf), additif(0xffffff, { vertexColors: true, opacity: 0.16, side: T3.DoubleSide }));
      g.add(anims.faisceaux);
    }
    if (L.vapeur.length && A.qualite > 0) {
      var nv = L.vapeur.length * 14, pos = new Float32Array(nv * 3);
      var geoP = new T3.BufferGeometry(); geoP.setAttribute('position', new T3.BufferAttribute(pos, 3));
      anims.vapeur = new T3.Points(geoP, new T3.PointsMaterial({ size: 0.9, map: A.halo(), transparent: true, depthWrite: false, opacity: 0.22, color: 0x9aa0c0 }));
      anims.vapeur.userData.l = L.vapeur; anims.vapeur.frustumCulled = false;
      g.add(anims.vapeur);
    }
    var mi = new T3.Matrix4();
    return {
      groupe: g, P: P,
      maj: function (t) {
        var u = t + anims.t0, k;
        if (anims.ventilos) {
          anims.ventilos.userData.l.forEach(function (v, k) { mi.copy(M(v[0], v[1], v[2], 0, u * 6 + k, 0, v[3] / 0.9, 1, v[3] / 0.9)); anims.ventilos.setMatrixAt(k, mi); });
          anims.ventilos.instanceMatrix.needsUpdate = true;
        }
        if (anims.lampes) anims.lampes.material.color.setScalar(0.35 + 0.65 * (Math.sin(u * 3.2) > 0.2 ? 1 : 0));
        if (anims.signes) anims.signes.material.opacity = Math.sin(u * 23) > 0.96 ? 0.55 : 1;
        if (anims.faisceaux) anims.faisceaux.material.opacity = 0.13 + 0.03 * Math.sin(u * 1.7);
        if (anims.vapeur) {
          var p = anims.vapeur.geometry.attributes.position, l = anims.vapeur.userData.l;
          for (k = 0; k < p.count; k++) {
            var v = l[Math.floor(k / 14)], f = ((u * 0.22 + k * 0.0713) % 1 + 1) % 1;
            p.setXYZ(k, v[0] + Math.sin(k * 1.7 + u) * v[3] * 0.6 + f * 0.6, v[1] + f * 2.2, v[2] + Math.cos(k * 2.3 + u) * v[3] * 0.6);
          }
          p.needsUpdate = true;
          anims.vapeur.material.size = 0.9;
        }
      },
    };
  };
  // Les deux faces d'une enseigne : le plan regarde +z, on le tourne et on le pousse de part et d'autre.
  function orienterSigne(s, face) {
    var rot = s[3], off = s[6] * (face ? -1 : 1);
    var dx = Math.sin(rot) * off, dz = Math.cos(rot) * off;
    return A.matrice(s[0] + dx, s[1], s[2] + dz, 0, rot + (face ? PI : 0), 0, s[4], s[5], 1);
  }

  // Uv d'une boîte à l'échelle de la texture des fenêtres (4 m) ; le dessus prend le coin sombre.
  function uvBoite(geo, l, h, p) {
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4), su = 1, sv = 1;
      if (face < 2) { su = p / 4; sv = h / 4; } else if (face < 4) { su = 0; sv = 0; } else { su = l / 4; sv = h / 4; }
      if (face === 2 || face === 3) u.setXY(i, 0.005, 0.995); else u.setXY(i, u.getX(i) * su, u.getY(i) * sv);
    }
    return geo;
  }
  var matImm = null;
  function matImmeubles() {
    if (!matImm) matImm = new T3.MeshLambertMaterial({ color: 0x1a1b26, map: textureFenetres(), emissive: 0xffffff, emissiveMap: textureFenetres(), vertexColors: true });
    return matImm;
  }

  // --- La ville autour ------------------------------------------------------------------------------------
  // Immeubles plus bas que le toit tout près, des tours plus loin ; enseignes sur les façades tournées vers
  // le toit ; feux rouges au sommet des tours ; une lune voilée. R : demi-côté du plus grand toit.
  D.ville = function (R) {
    var g = new T3.Group(), liste = [], signes = [], feux = [], n = 0;
    var P = [0x2ef2ff, 0xff3bd4, 0xfff04a, 0xa06bff, 0x4dff9a, 0xff8a2a];
    for (var gx = -9; gx <= 9; gx++) for (var gz = -9; gz <= 9; gz++) {
      var cx = gx * 10 + (hash(gx * 31 + gz * 7) - 0.5) * 3, cz = gz * 10 + (hash(gx * 13 + gz * 17 + 1) - 0.5) * 3;
      var d = Math.sqrt(cx * cx + cz * cz);
      if (Math.abs(cx) < R + 7 && Math.abs(cz) < R + 7) continue;
      if (d > 92) continue;
      var h0 = hash(gx * 101 + gz * 37 + 5), loin = Math.min(1, Math.max(0, (d - R - 8) / 50));
      var haut = -16 + h0 * 14 + loin * loin * (10 + 34 * hash(gx * 3 + gz * 11));
      if (d < R + 16) haut = Math.min(haut, -3 - h0 * 5);
      var w = 5 + hash(gx * 7 + gz) * 4, p = 5 + hash(gx + gz * 9) * 4, H = haut + 60;
      var geo = uvBoite(boite(w, H, p), w, H, p);
      var teinte = A.melange(0x8890b0, 0xffffff, hash(gx * 5 + gz * 3) * 0.4);
      liste.push([geo, M(cx, haut - H / 2, cz), teinte]);
      // Détails sur les toits voisins : caissons, réservoir, antenne.
      if (haut < 2 && hash(gx * 9 + gz * 21) > 0.35) {
        liste.push([uvNoir(boite(w * 0.3, 1, p * 0.25)), M(cx - w * 0.2, haut + 0.5, cz + p * 0.2), 0x30323c]);
        if (hash(gx + gz * 5) > 0.5) liste.push([uvNoir(cyl(0.9, 0.9, 1.6, 12)), M(cx + w * 0.22, haut + 1.4, cz - p * 0.2), 0x4a3a30]);
      }
      if (haut > 8) feux.push([cx, haut + 0.6, cz]);
      // Enseigne sur la face tournée vers le toit.
      if (d < 60 && hash(gx * 47 + gz * 53) > 0.55 && haut > -12) {
        var ang = Math.atan2(-cz, -cx), fx = Math.cos(ang), fz = Math.sin(ang);
        // Face la plus proche du toit (une des quatre faces).
        var face = Math.abs(fx) > Math.abs(fz) ? [Math.sign(fx), 0] : [0, Math.sign(fz)];
        var px = cx + face[0] * (w / 2 + 0.06), pz = cz + face[1] * (p / 2 + 0.06), taille = 2.5 + hash(gx + gz) * 3;
        var rot = Math.atan2(face[0], face[1]);
        signes.push([uvSigne(new T3.PlaneGeometry(1, 1), Math.floor(hash(gx * 3 + gz * 7 + 2) * 8)), A.matrice(px, haut - 2 - taille * 0.6 - hash(gz) * 3, pz, 0, rot, 0, taille, taille, 1), P[Math.floor(hash(gx * 11 + gz * 13) * P.length)]]);
      }
      n++;
    }
    var imm = maille(A.fusion(liste, { uv: true }), matImmeubles());
    g.add(imm);
    var ens = maille(A.fusion(signes, { uv: true }), additif(0xffffff, { map: textureSignes(), vertexColors: true }));
    g.add(ens);
    // Feux rouges des tours.
    var lf = new T3.InstancedMesh(new T3.SphereGeometry(0.25, 8, 6), new T3.MeshBasicMaterial({ color: 0xff3b55 }), Math.max(1, feux.length));
    feux.forEach(function (f, k) { lf.setMatrixAt(k, M(f[0], f[1], f[2])); });
    lf.count = feux.length;
    g.add(lf);
    // Lune voilée, loin derrière les tours.
    var lune = maille(new T3.PlaneGeometry(30, 30), additif(0xb8c4ff, { map: A.halo(), opacity: 0.55, fog: false }), -120, 60, -160);
    lune.lookAt(0, 0, 0); g.add(lune);
    var disque = maille(new T3.CircleGeometry(5, 32), new T3.MeshBasicMaterial({ color: 0xdfe4ff, fog: false, transparent: true, opacity: 0.85 }), -119, 60, -159);
    disque.lookAt(0, 0, 0); g.add(disque);
    return {
      groupe: g,
      maj: function (t) { lf.material.color.setScalar(Math.sin(t * 2.4) > 0 ? 1 : 0.25); ens.material.opacity = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1); },
    };
  };
  function uvNoir(geo) { var u = geo.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, 0.005, 0.995); return geo; }

  // --- Pluie ------------------------------------------------------------------------------------------------
  // n gouttes dans une boîte de demi-largeur d autour du point suivi ; éclaboussures au sol, sur le toit.
  D.pluie = function (n, d) {
    var gouttes = new T3.InstancedMesh(new T3.BoxGeometry(0.012, 0.6, 0.012), additif(0xa8bcff, { opacity: 0.35 }), n);
    gouttes.frustumCulled = false;
    var G = [];
    for (var i = 0; i < n; i++) G.push({ x: (hash(i * 3 + 1) - 0.5) * 2 * d, y: hash(i * 7 + 2) * 14, z: (hash(i * 11 + 3) - 0.5) * 2 * d, v: 13 + hash(i) * 5 });
    var NE = 36, ecl = new T3.InstancedMesh(new T3.RingGeometry(0.6, 1, 16), additif(0xa8bcff, { opacity: 0.4, side: T3.DoubleSide }), NE);
    ecl.frustumCulled = false;
    var E = []; for (i = 0; i < NE; i++) E.push({ t: hash(i * 5) , x: 0, z: 0 });
    var tmp = new T3.Object3D(), g = new T3.Group(); g.add(gouttes); g.add(ecl);
    var vent = 0.18;
    return {
      groupe: g,
      maj: function (dt, cx, cz, demi) {
        for (var i = 0; i < n; i++) {
          var p = G[i];
          p.y -= p.v * dt; p.x += vent * p.v * dt * 0.1;
          if (p.y < -2) { p.y += 14; p.x = (hash(i * 13 + Math.floor(p.x * 7)) - 0.5) * 2 * d; p.z = (hash(i * 17 + Math.floor(p.z * 5)) - 0.5) * 2 * d; }
          tmp.position.set(cx + p.x, p.y, cz + p.z); tmp.rotation.set(0, 0, -vent * 0.1); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
          gouttes.setMatrixAt(i, tmp.matrix);
        }
        gouttes.instanceMatrix.needsUpdate = true;
        for (i = 0; i < NE; i++) {
          var e = E[i];
          e.t += dt * 2.2;
          if (e.t >= 1) { e.t -= 1; e.x = (Math.random() * 2 - 1) * demi; e.z = (Math.random() * 2 - 1) * demi; }
          var s = 0.04 + e.t * 0.16;
          tmp.position.set(e.x, 0.012, e.z); tmp.rotation.set(-PI / 2, 0, 0); tmp.scale.set(s, s, 1); tmp.updateMatrix();
          ecl.setMatrixAt(i, tmp.matrix);
        }
        ecl.instanceMatrix.needsUpdate = true;
        ecl.material.opacity = 0.35;
      },
    };
  };
})();
