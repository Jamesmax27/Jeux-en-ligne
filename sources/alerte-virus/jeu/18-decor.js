/*
 * 18-decor (Alerte Virus) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - programme() : un petit programme (coque arrondie, visière lumineuse à la couleur de son équipe,
 *                  antenne, coussin de lumière sous lui), articulé pour courir, charger et culbuter ; avec
 *                  l'aura du virus (coques décalées qui grésillent, pixels qui tournent) et la jauge du compte
 *                  à rebours (un arc qui se vide : aucun chiffre) ;
 *  - curseur()   : le curseur d'un farceur (petit losange volant, faisceau, réticule au sol qui se recharge) ;
 *  - piege()     : un piège de ralentissement (carré de pixels qui grésillent au sol) ;
 *  - salle(e)    : le plancher d'une manche (dalles d'un mètre aux joints lumineux, rangées en anneaux qui
 *                  s'éteignent l'un après l'autre) et ses meubles (baies, colonnes de refroidissement,
 *                  pupitres, cœur de calcul, bobines de câbles, bornes) ;
 *  - bord()      : le bord lumineux de la salle, qui suit son rétrécissement ;
 *  - hall()      : la grande salle autour : le puits sous le plancher, les rangées de baies en contrebas et
 *                  leurs voyants, les ventilateurs du mur du fond, la poussière de données qui monte.
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le plancher est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés : les écrans montrent des courbes et des barres.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  function sombre(c, f) { return A.melange(c, 0x000000, f); }

  // Couleurs du virus : coques décalées rouge et bleu-vert, comme une image qui grésille.
  var VIRUS_A = 0xff2a55, VIRUS_B = 0x2af0ff, ALERTE = 0xff3b30;
  D.VIRUS_A = VIRUS_A; D.VIRUS_B = VIRUS_B; D.ALERTE = ALERTE;

  // Couleurs de chaque salle : néon des joints, deuxième néon (voyants, écrans), lumière des meubles.
  var PALETTES = {
    salle: [0x2ef2ff, 0x7a6bff, 0x9ff8ff],
    colonnes: [0x6f8bff, 0x2ef2ff, 0xc8d4ff],
    carrefour: [0xffb02e, 0x2ef2ff, 0xffe0a8],
    coeur: [0x3dffa0, 0xb36bff, 0xc6ffe4],
    cables: [0xff8a2a, 0x3d8bff, 0xffd0a0],
    damier: [0xff4fd8, 0xfff04a, 0xffc6f2],
    couloirs: [0x5fc8ff, 0x3dffa0, 0xd0efff],
    ouvert: [0xb6ff3d, 0xff4fd8, 0xe8ffc0],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.salle; };

  // --- Textures peintes par le code ------------------------------------------------------------------
  function enRepetition(t) { t.wrapS = t.wrapT = 1000; return t; }
  // Dalle du plancher : panneau d'acier sombre, perforé, quatre vis, bord en biseau.
  var texDalle = null;
  function textureDalle() {
    if (texDalle) return texDalle;
    texDalle = A.toile(256, function (c, n) {
      c.fillStyle = '#141824'; c.fillRect(0, 0, n, n);
      c.fillStyle = '#1d2332'; c.fillRect(8, 8, n - 16, n - 16);
      // Biseau : clair en haut à gauche, sombre en bas à droite.
      c.fillStyle = 'rgba(150,170,220,0.16)'; c.fillRect(8, 8, n - 16, 4); c.fillRect(8, 8, 4, n - 16);
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(8, n - 12, n - 16, 4); c.fillRect(n - 12, 8, 4, n - 16);
      // Perforations de ventilation (sur le carré du milieu).
      for (var i = 0; i < 11; i++) for (var j = 0; j < 11; j++) {
        var x = 52 + i * 15.2, y = 52 + j * 15.2;
        c.fillStyle = '#0a0c13'; c.beginPath(); c.arc(x, y, 3.6, 0, PI * 2); c.fill();
        c.fillStyle = 'rgba(120,140,190,0.10)'; c.beginPath(); c.arc(x - 1, y - 1, 1.4, 0, PI * 2); c.fill();
      }
      // Vis des coins.
      [[22, 22], [n - 22, 22], [22, n - 22], [n - 22, n - 22]].forEach(function (p) {
        c.fillStyle = '#2b3243'; c.beginPath(); c.arc(p[0], p[1], 6, 0, PI * 2); c.fill();
        c.strokeStyle = '#0d1018'; c.lineWidth = 2; c.beginPath(); c.moveTo(p[0] - 4, p[1]); c.lineTo(p[0] + 4, p[1]); c.stroke();
      });
      // Usure : quelques rayures claires.
      c.strokeStyle = 'rgba(160,175,215,0.07)'; c.lineWidth = 1;
      for (i = 0; i < 14; i++) {
        var x0 = hash(i * 13 + 2) * n, y0 = hash(i * 29 + 5) * n, l = 12 + hash(i * 7) * 40, a = hash(i * 3 + 1) * PI;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); c.stroke();
      }
    });
    return texDalle;
  }
  // Joint lumineux d'une dalle (posé en lumière additive : le noir ne se voit pas). Bord fin et vif, halo vers
  // l'intérieur ; petits points plus clairs aux coins.
  var texJoint = null;
  function textureJoint() {
    if (texJoint) return texJoint;
    texJoint = A.toile(128, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      for (var k = 0; k < 10; k++) {
        var a = Math.pow(1 - k / 10, 2.4) * (k ? 0.5 : 1);
        c.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; c.lineWidth = 1.2;
        c.strokeRect(1 + k, 1 + k, n - 2 - 2 * k, n - 2 - 2 * k);
      }
      c.fillStyle = '#fff';
      [[3, 3], [n - 3, 3], [3, n - 3], [n - 3, n - 3]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3, 0, PI * 2); c.fill(); });
    });
    return texJoint;
  }
  // Façade d'une baie : douze tiroirs de serveurs, grilles d'aération, poignées, voyants. Deux images : la
  // couleur (éclairée) et la lumière propre (voyants et bandes d'état), au même dessin.
  var texBaie = null, texBaieLum = null;
  function textureBaie() {
    if (texBaie) return;
    var voyants = [];
    for (var u = 0; u < 12; u++) for (var v = 0; v < 6; v++) {
      var h = hash(u * 31 + v * 7 + 3);
      if (h < 0.55) voyants.push([u, v, ['#3dffa0', '#2ef2ff', '#ffb02e', '#3dffa0', '#7a6bff'][Math.floor(hash(u * 5 + v * 11) * 5)]]);
    }
    function dessin(lum) {
      return function (c, n) {
        c.fillStyle = lum ? '#000' : '#232838'; c.fillRect(0, 0, n, n);
        var ht = n / 12;
        for (var u = 0; u < 12; u++) {
          var y = u * ht;
          if (!lum) {
            c.fillStyle = '#121520'; c.fillRect(10, y + 3, n - 20, ht - 6);
            // Grille d'aération.
            c.fillStyle = '#0a0c12';
            for (var g = 0; g < 18; g++) c.fillRect(60 + g * 9, y + 8, 5, ht - 16);
            // Poignées.
            c.fillStyle = '#4a5268'; c.fillRect(16, y + ht / 2 - 3, 18, 6); c.fillRect(n - 34, y + ht / 2 - 3, 18, 6);
          }
          // Bande d'état sur la droite de certains tiroirs.
          if (hash(u * 17 + 1) > 0.5) {
            c.fillStyle = lum ? 'rgba(46,242,255,0.75)' : '#2ef2ff';
            c.fillRect(n - 56, y + ht / 2 - 1.5, 16, 3);
          }
        }
        voyants.forEach(function (p) {
          c.fillStyle = p[2];
          c.beginPath(); c.arc(40 + p[1] * 3.2, p[0] * ht + 10 + p[1] * 3.6, 2.6, 0, PI * 2); c.fill();
        });
      };
    }
    texBaie = enRepetition(A.toile(256, dessin(false)));
    texBaieLum = enRepetition(A.toile(256, dessin(true)));
  }
  var matBaie = null;
  function materielBaie() {
    textureBaie();
    if (!matBaie) matBaie = new T3.MeshLambertMaterial({ color: 0xffffff, map: texBaie, emissive: 0xffffff, emissiveMap: texBaieLum, vertexColors: true });
    return matBaie;
  }
  D.materielBaie = materielBaie;
  // Écran d'un pupitre : courbes, barres, onde et points sur une grille (jamais de chiffre).
  var texEcran = null;
  function textureEcran() {
    if (texEcran) return texEcran;
    texEcran = A.toile(256, function (c, n) {
      c.fillStyle = '#04121c'; c.fillRect(0, 0, n, n);
      c.strokeStyle = 'rgba(46,242,255,0.18)'; c.lineWidth = 1;
      for (var i = 1; i < 8; i++) { c.beginPath(); c.moveTo(i * n / 8, 0); c.lineTo(i * n / 8, n); c.stroke(); c.beginPath(); c.moveTo(0, i * n / 8); c.lineTo(n, i * n / 8); c.stroke(); }
      // Courbe qui monte et descend.
      c.strokeStyle = '#3dffa0'; c.lineWidth = 3; c.beginPath();
      for (var x = 8; x < n - 8; x += 4) { var y = n * 0.32 + Math.sin(x * 0.05) * 22 + Math.sin(x * 0.13) * 9; if (x === 8) c.moveTo(x, y); else c.lineTo(x, y); }
      c.stroke();
      // Barres.
      for (i = 0; i < 9; i++) { var h = 20 + hash(i * 7 + 1) * 70; c.fillStyle = i % 3 ? '#2ef2ff' : '#ffb02e'; c.fillRect(14 + i * 26, n - 14 - h, 16, h); }
      // Onde fine.
      c.strokeStyle = '#ff4fd8'; c.lineWidth = 2; c.beginPath();
      for (x = 8; x < n - 8; x += 3) { var y2 = n * 0.55 + Math.sin(x * 0.3) * 6 * Math.sin(x * 0.02); if (x === 8) c.moveTo(x, y2); else c.lineTo(x, y2); }
      c.stroke();
      c.strokeStyle = 'rgba(159,248,255,0.8)'; c.lineWidth = 3; c.strokeRect(3, 3, n - 6, n - 6);
    });
    return texEcran;
  }
  // Uv d'une boîte : les grandes faces prennent la façade de baie (répétée tous les 0,8 m en largeur, une fois
  // sur la hauteur), les autres le coin uni de l'image.
  function uvFacade(geo, l, h, p) {
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4);           // 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z
      if (face === 2 || face === 3) { u.setXY(i, 0.004, 0.996); continue; }
      var larg = face < 2 ? p : l;
      u.setXY(i, u.getX(i) * Math.max(1, Math.round(larg / 0.8)), u.getY(i) * Math.max(1, Math.round(h / 2)));
    }
    return geo;
  }

  // Dégradé vertical (faisceaux, colonnes de lumière) : blanc en bas, noir en haut.
  function degradeVertical(geo, haut) {
    var p = geo.attributes.position, col = [];
    for (var i = 0; i < p.count; i++) { var f = Math.max(0, Math.min(1, p.getY(i) / haut + 0.5)); var v = Math.pow(1 - f, 1.6); col.push(v, v, v); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }
  D.degradeVertical = degradeVertical;

  // --- Jauge : un anneau qui se vide dans le sens des aiguilles d'une montre (compte à rebours du virus,
  // recharge du piège d'un farceur). uF : part restante (0 à 1), uC : couleur, uA : opacité. -----------------
  D.jauge = function (taille) {
    var mat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uF: { value: 1 }, uC: { value: new T3.Color(0xffffff) }, uA: { value: 1 }, uD: { value: 0.55 } },
      vertexShader: 'varying vec2 vU;\nvoid main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform float uF; uniform vec3 uC; uniform float uA; uniform float uD;', 'varying vec2 vU;',
        'void main() {',
        '  vec2 p = vU * 2.0 - 1.0; float r = length(p);',
        '  if (r > 1.0) discard;',
        '  float bague = smoothstep(0.6, 0.66, r) * (1.0 - smoothstep(0.93, 0.99, r));',
        '  float a = atan(p.x, p.y); float f = (a < 0.0 ? a + 6.2831853 : a) / 6.2831853;',
        '  float plein = step(1.0 - uF, f);',
        '  float trait = step(0.012, abs(fract(f * 12.0 + 0.5) - 0.5));',
        '  vec3 c = mix(vec3(0.10, 0.10, 0.14), uC, plein) * mix(0.55, 1.0, trait);',
        '  float disque = (1.0 - smoothstep(0.56, 0.62, r)) * uD;',
        '  float point = 1.0 - smoothstep(0.12, 0.2, r);',
        '  vec3 coul = c * bague + uC * point * 0.9;',
        '  gl_FragColor = vec4(coul, max(bague * (0.5 + 0.5 * plein), max(disque, point)) * uA);',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    var m = maille(new T3.PlaneGeometry(taille, taille), mat);
    m.renderOrder = 5;
    return m;
  };

  // --- Programme -----------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      jupe: cyl(0.3, 0.25, 0.36, 22),
      fond: new T3.SphereGeometry(0.25, 20, 8, 0, PI * 2, PI / 2, PI / 2),
      tete: new T3.SphereGeometry(0.3, 24, 14, 0, PI * 2, 0, PI / 2),
      col: cyl(0.306, 0.306, 0.045, 22),
      visiere: new T3.TorusGeometry(0.272, 0.062, 8, 28, PI * 0.95),
      antenne: cyl(0.014, 0.02, 0.2, 6),
      bille: new T3.SphereGeometry(0.052, 10, 8),
      bras: cyl(0.062, 0.05, 0.24, 10),
      main: new T3.SphereGeometry(0.066, 10, 8),
      plaque: boite(0.2, 0.1, 0.03),
      coussin: new T3.TorusGeometry(0.25, 0.034, 8, 30),
      etoile: new T3.IcosahedronGeometry(0.055, 0),
      pixel: boite(0.075, 0.075, 0.075),
    };
  }
  // La coque d'un programme (corps et tête), pour les coques décalées du virus.
  function geoCoque() {
    return A.fusion([[formes.jupe, M(0, 0.38, 0)], [formes.fond, M(0, 0.2, 0, 0, 0, 0, 1, 0.5, 1)], [formes.tete, M(0, 0.56, 0, 0, 0, 0, 1, 0.95, 1)]]);
  }
  var COQUE = 0xe6eaf4, SOMBRE = 0x20242e;
  D.programme = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    pivot.position.y = 0.45; corps.position.y = -0.45;
    var coque = A.matiere(COQUE, { vertexColors: true, bord: 0.5, teinteBord: 0x9fd8ff });
    var neon = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? 0xffffff : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Corps : jupe, fond arrondi, col sombre, plaque lumineuse sur la poitrine.
    piece(corps, coque, [[formes.jupe, M(0, 0.38, 0)], [formes.fond, M(0, 0.2, 0, 0, 0, 0, 1, 0.5, 1)], [formes.col, M(0, 0.565, 0), SOMBRE]], true);
    piece(corps, neon, [[formes.plaque, M(0, 0.4, 0.27, -0.12, 0, 0)]]);
    // Tête : dôme, visière (arc de 0,95 demi-tour centré sur le devant, +z), antenne et son voyant.
    var tete = new T3.Group(); tete.position.y = 0.56; corps.add(tete);
    piece(tete, coque, [[formes.tete, M(0, 0, 0, 0, 0, 0, 1, 0.95, 1)], [formes.antenne, M(0.08, 0.36, -0.02, 0, 0, -0.15), SOMBRE]], true);
    piece(tete, neon, [[formes.visiere, M(0, 0.1, 0.004, PI / 2 + 0.08, 0, PI * 0.025)], [formes.bille, M(0.11, 0.47, -0.02)]]);
    // Bras courts (pivot à l'épaule), pendus vers le bas.
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.5, 0); corps.add(m);
      piece(m, coque, [[formes.bras, M(0, -0.12, 0)], [formes.main, M(0, -0.26, 0), SOMBRE]], true);
      return m;
    }
    var brasG = bras(-0.33), brasD = bras(0.33);
    // Coussin de lumière : le programme glisse au ras du plancher.
    var coussin = maille(formes.coussin, neon, 0, 0.09, 0); coussin.rotation.x = PI / 2; corps.add(coussin);
    // Étoiles de la culbute.
    var etoiles = new T3.Group(); etoiles.position.y = 1.2;
    var matEtoile = new T3.MeshBasicMaterial({ color: 0xfff3a8 });
    for (var s = 0; s < 4; s++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(s * PI / 2) * 0.24, 0, Math.sin(s * PI / 2) * 0.24));
    etoiles.visible = false; g.add(etoiles);
    // Traînée de la charge.
    var trainee = new T3.Group();
    var matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.5, 1.8), matTrainee, (t ? 0.14 : -0.14), 0.3 + t * 0.2, -0.95); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    // Ombre ronde (appareil sans ombres portées), marque du joueur, lueur au sol.
    var ombre = maille(new T3.CircleGeometry(0.32, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.42, 0.5, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.7, 1.7), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);

    // Virus : deux coques décalées qui grésillent, des pixels qui tournent, un cercle d'alerte au sol, la jauge.
    var virus = new T3.Group(); virus.visible = false; g.add(virus);
    var gc = geoCoque();
    var coqueA = maille(gc, additif(VIRUS_A, { opacity: 0.5 })), coqueB = maille(gc, additif(VIRUS_B, { opacity: 0.4 }));
    coqueA.scale.setScalar(1.1); coqueB.scale.setScalar(1.1);
    virus.add(coqueA); virus.add(coqueB);
    var pixels = new T3.InstancedMesh(formes.pixel, new T3.MeshBasicMaterial({ color: 0xffffff }), 12);
    pixels.frustumCulled = false;
    for (var i = 0; i < 12; i++) pixels.setColorAt(i, new T3.Color([VIRUS_A, 0xffffff, VIRUS_B][i % 3]));
    virus.add(pixels);
    var alerte = maille(new T3.PlaneGeometry(2.2, 2.2), additif(ALERTE, { map: A.halo(), opacity: 0.5 }), 0, 0.016, 0);
    alerte.rotation.x = -PI / 2; virus.add(alerte);
    var jauge = D.jauge(0.62); jauge.position.y = 1.42; virus.add(jauge);
    // Ralenti (piège) : quatre carrés qui tournent lentement aux pieds.
    var lent = new T3.Group(); lent.visible = false; g.add(lent);
    var matLent = additif(0x9fd8ff, { opacity: 0.85 });
    for (var q = 0; q < 4; q++) lent.add(maille(new T3.PlaneGeometry(0.14, 0.14), matLent, Math.cos(q * PI / 2) * 0.5, 0.25, Math.sin(q * PI / 2) * 0.5));
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, tete: tete, brasG: brasG, brasD: brasD, coussin: coussin,
      coque: coque, neon: neon, etoiles: etoiles, trainee: trainee, matTrainee: matTrainee, ombre: ombre, anneau: anneau, lueur: lueur,
      virus: virus, coqueA: coqueA, coqueB: coqueB, pixels: pixels, alerte: alerte, jauge: jauge, lent: lent, matLent: matLent,
      phase: hash(Math.floor(Math.random() * 1000)) * 6, cap: 0, px: 0, pz: 0, vitesse: 0, couleur: -1, figeX: 0, figeZ: 0, figeT: 0 };
  };
  D.habiller = function (p, couleur) {
    if (p.couleur === couleur) return;
    p.couleur = couleur;
    p.neon.color.setHex(couleur); p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
    p.coque.color.setHex(A.melange(COQUE, couleur, 0.3));
  };

  // --- Curseur d'un farceur --------------------------------------------------------------------------------
  // Un petit losange volant (deux pointes), un faisceau vers le plancher, un réticule de la taille du piège.
  D.curseur = function () {
    if (!formes) fabriquer();
    var g = new T3.Group();
    var neon = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var drone = new T3.Group(); drone.position.y = 1.7; g.add(drone);
    var pointe = new T3.ConeGeometry(0.17, 0.26, 4);
    var haut = maille(pointe, neon, 0, 0.13, 0), bas = maille(pointe, neon, 0, -0.13, 0); bas.rotation.x = PI;
    drone.add(haut); drone.add(bas);
    var cadre = maille(new T3.TorusGeometry(0.28, 0.016, 6, 24), new T3.MeshBasicMaterial({ color: 0xffffff }));
    cadre.rotation.x = PI / 2; drone.add(cadre);
    var halo = maille(new T3.PlaneGeometry(1.1, 1.1), additif(0x3d8bff, { map: A.halo(), opacity: 0.6 }));
    drone.add(halo);
    var geoF = degradeVertical(cyl(0.03, 0.09, 1.6, 10, true), 1.6); geoF.translate(0, 0.8, 0);
    var faisceau = maille(geoF, additif(0x3d8bff, { vertexColors: true, opacity: 0.5, side: T3.DoubleSide }));
    faisceau.rotation.x = PI; faisceau.position.y = 1.6; g.add(faisceau);
    var reticule = D.jauge(1.55); reticule.rotation.x = -PI / 2; reticule.position.y = 0.03;
    reticule.material.uniforms.uD.value = 0;
    g.add(reticule);
    g.visible = false;
    return { g: g, drone: drone, neon: neon, cadre: cadre, halo: halo, faisceau: faisceau, reticule: reticule, couleur: -1, x: 0, z: 0, pret: false };
  };
  D.habillerCurseur = function (p, couleur) {
    if (p.couleur === couleur) return;
    p.couleur = couleur;
    p.neon.color.setHex(couleur); p.halo.material.color.setHex(couleur); p.faisceau.material.color.setHex(couleur);
    p.reticule.material.uniforms.uC.value.setHex(couleur);
  };

  // --- Piège : un disque de pixels qui grésillent, à la couleur de l'équipe du farceur ----------------------
  D.piege = function () {
    var mat = new T3.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
      uniforms: { uC: { value: new T3.Color(0xffffff) }, uT: { value: 0 }, uA: { value: 1 }, uG: { value: 0 } },
      vertexShader: 'varying vec2 vU;\nvoid main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uC; uniform float uT; uniform float uA; uniform float uG;', 'varying vec2 vU;',
        'float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
        'void main() {',
        '  vec2 p = vU * 2.0 - 1.0; float r = length(p);',
        '  if (r > 1.0) discard;',
        '  vec2 q = vU * 9.0; vec2 cel = floor(q); vec2 f = fract(q);',
        '  float pix = step(0.5, h(cel + vec2(uG, floor(uT * 7.0))));',
        '  float carre = step(0.12, f.x) * step(0.12, f.y) * step(f.x, 0.88) * step(f.y, 0.88);',
        '  float dedans = 1.0 - smoothstep(0.75, 0.9, r);',
        '  float bague = smoothstep(0.86, 0.92, r) * (1.0 - smoothstep(0.96, 1.0, r));',
        '  float onde = 0.5 + 0.5 * sin(r * 18.0 - uT * 6.0);',
        '  vec3 c = uC * (pix * carre * dedans * (0.45 + 0.35 * onde) + bague * 1.3);',
        '  gl_FragColor = vec4(c * uA, 1.0);',
        '  #include <colorspace_fragment>',
        '}',
      ].join('\n'),
    });
    var m = maille(new T3.PlaneGeometry(1.5, 1.5), mat, 0, 0.022, 0);
    m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 2;
    return { m: m, mat: mat };
  };

  // --- Bord lumineux de la salle : quatre barres posées sur le pourtour, qui suivent son rétrécissement ----
  D.bord = function () {
    var g = new T3.Group(), mat = new T3.MeshBasicMaterial({ color: 0x2ef2ff });
    var halo = additif(0x2ef2ff, { opacity: 0.35, side: T3.DoubleSide, vertexColors: true });
    var barres = [], rideaux = [];
    for (var i = 0; i < 4; i++) {
      var b = maille(boite(1, 0.06, 0.06), mat); g.add(b); barres.push(b);
      var geo = degradeVertical(new T3.PlaneGeometry(1, 0.6), 0.6); geo.translate(0, 0.3, 0);
      var r = maille(geo, halo); g.add(r); rideaux.push(r);
    }
    return {
      g: g, mat: mat, halo: halo,
      placer: function (H) {
        // Haut, bas, gauche, droite.
        [[0, -H, 0], [0, H, 0], [-H, 0, 1], [H, 0, 1]].forEach(function (p, i) {
          barres[i].position.set(p[0], 0.03, p[1]); barres[i].rotation.y = p[2] ? PI / 2 : 0; barres[i].scale.x = 2 * H + 0.06;
          rideaux[i].position.set(p[0], 0, p[1]); rideaux[i].rotation.y = p[2] ? PI / 2 : 0; rideaux[i].scale.x = 2 * H;
        });
      },
    };
  };

  // --- Meubles de la salle ------------------------------------------------------------------------------
  // Chaque meuble ajoute ses formes aux listes de son anneau : mat (éclairé), lum (lumineux), facades (images
  // de baie), ecrans (images d'écran), et des pièces animées (ventilateurs, anneaux du cœur). (x, z) : centre.
  var OBJ = {
    baie: function (L, x, z, a, b, P) {
      var H = 1.9, l = 2 * a, p = 2 * b;
      L.facades.push([uvFacade(boite(l, H, p), l, H, p), M(x, H / 2, z), 0xffffff]);
      L.mat.push([boite(l + 0.06, 0.08, p + 0.06), M(x, H + 0.04, z), 0x2d3344]);
      L.mat.push([boite(l + 0.04, 0.06, p + 0.04), M(x, 0.03, z), 0x10131b]);
      // Néon du dessus : un trait le long de la baie.
      var long = a >= b;
      L.lum.push([long ? boite(l - 0.1, 0.03, 0.05) : boite(0.05, 0.03, p - 0.1), M(x, H + 0.095, z), P[0]]);
      // Chemin de câbles qui sort du dessus.
      L.mat.push([long ? boite(l * 0.8, 0.1, 0.18) : boite(0.18, 0.1, p * 0.8), M(x, H + 0.13, z), 0x1a1e28]);
      L.reflets.push([x, z, l + 1.4, p + 1.4, P[0], 0.18]);
    },
    colonne: function (L, x, z, r, b, P) {
      var H = 2.5;
      L.mat.push([cyl(r, r * 1.04, H, 24), M(x, H / 2, z), 0x3a4152]);
      for (var i = 0; i < 6; i++) L.mat.push([cyl(r + 0.012, r + 0.012, 0.05, 24), M(x, 0.25 + i * 0.4, z), 0x262b38]);
      // Fentes de lumière froide, tout autour.
      for (i = 0; i < 6; i++) {
        var an = i * PI / 3 + 0.3;
        L.lum.push([boite(0.06, H * 0.62, 0.02), M(x + Math.cos(an) * (r + 0.005), H * 0.48, z + Math.sin(an) * (r + 0.005), 0, -an + PI / 2, 0), P[2]]);
      }
      L.mat.push([cyl(r * 1.06, r * 1.06, 0.1, 24), M(x, H + 0.05, z), 0x2a2f3c]);
      L.mat.push([cyl(r * 0.86, r * 0.86, 0.02, 24), M(x, H + 0.105, z), 0x07090e]);
      L.ventilos.push([x, H + 0.12, z, r * 0.8]);
      L.reflets.push([x, z, r * 3.2, r * 3.2, P[2], 0.2]);
    },
    console: function (L, x, z, a, b, P) {
      var l = 2 * a, p = 2 * b, long = a >= b;
      L.mat.push([boite(l, 0.82, p), M(x, 0.41, z), 0x2a3040]);
      L.mat.push([boite(l + 0.08, 0.06, p + 0.08), M(x, 0.85, z), 0x394156]);
      // Écrans inclinés sur le dessus, de part et d'autre (un tous les 1,2 m).
      var n = Math.max(1, Math.round((long ? l : p) / 1.2));
      for (var i = 0; i < n; i++) {
        var f = -1 + (2 * i + 1) / n, cx = long ? x + f * a : x, cz = long ? z : z + f * b;
        for (var s = -1; s <= 1; s += 2) {
          var ex = long ? cx : cx + s * b * 0.35, ez = long ? cz + s * b * 0.35 : cz, rot = long ? (s > 0 ? 0 : PI) : (s > 0 ? PI / 2 : -PI / 2);
          L.mat.push([boite(0.86, 0.55, 0.05), M(ex, 1.15, ez, 0, rot, 0), 0x1a1e28]);
          L.ecrans.push([new T3.PlaneGeometry(0.78, 0.47), M(ex + (long ? 0 : s * 0.03), 1.15, ez + (long ? s * 0.03 : 0), 0, rot, 0), 0xffffff]);
          L.mat.push([boite(0.08, 0.3, 0.08), M(ex, 0.95, ez), 0x1a1e28]);
        }
      }
      L.lum.push([long ? boite(l - 0.1, 0.025, 0.04) : boite(0.04, 0.025, p - 0.1), M(x, 0.885, z), P[1]]);
      L.reflets.push([x, z, l + 1.6, p + 1.6, P[1], 0.2]);
    },
    coeur: function (L, x, z, r, b, P) {
      // Le cœur de calcul : un socle, une tour de disques, des anneaux de lumière qui tournent, un dôme.
      L.mat.push([cyl(r, r * 1.05, 0.35, 40), M(x, 0.175, z), 0x262b38]);
      L.mat.push([cyl(r * 0.78, r * 0.86, 1.2, 40), M(x, 0.95, z), 0x343b4d]);
      for (var i = 0; i < 4; i++) L.mat.push([cyl(r * 0.8, r * 0.8, 0.05, 40), M(x, 0.5 + i * 0.25, z), 0x1b1f2a]);
      L.lum.push([cyl(r * 0.6, r * 0.7, 0.15, 40), M(x, 1.62, z), P[2]]);
      L.mat.push([new T3.SphereGeometry(r * 0.6, 30, 12, 0, PI * 2, 0, PI / 2), M(x, 1.7, z, 0, 0, 0, 1, 0.35, 1), 0x2a3040]);
      L.coeurs.push([x, z, r]);
      L.reflets.push([x, z, r * 4, r * 4, P[0], 0.28]);
    },
    bobine: function (L, x, z, r, b, P) {
      // Grosse bobine de câbles debout : deux flasques, le câble enroulé, lumineux par endroits.
      L.mat.push([cyl(r, r, 0.08, 28), M(x, 0.04, z), 0x3d3328]);
      L.mat.push([cyl(r, r, 0.08, 28), M(x, 1.12, z), 0x3d3328]);
      L.mat.push([cyl(r * 0.84, r * 0.84, 1.0, 28), M(x, 0.58, z), 0x1b1f28]);
      for (var i = 0; i < 6; i++) L.lum.push([new T3.TorusGeometry(r * 0.85, 0.03, 6, 30), M(x, 0.18 + i * 0.16, z, PI / 2, 0, 0), i % 2 ? P[0] : P[1]]);
      L.mat.push([cyl(r * 0.2, r * 0.2, 0.05, 16), M(x, 1.17, z), 0x111318]);
      L.reflets.push([x, z, r * 3, r * 3, P[0], 0.18]);
    },
    borne: function (L, x, z, r, b, P) {
      // Borne de réseau : un pilier carré, un écran, un voyant au sommet.
      var c = r * 1.2;
      L.mat.push([boite(c, 1.3, c), M(x, 0.65, z), 0x30374a]);
      L.mat.push([boite(c + 0.06, 0.06, c + 0.06), M(x, 1.33, z), 0x434b62]);
      for (var s = 0; s < 4; s++) L.ecrans.push([new T3.PlaneGeometry(c * 0.7, 0.4), M(x + Math.sin(s * PI / 2) * (c / 2 + 0.006), 1.0, z + Math.cos(s * PI / 2) * (c / 2 + 0.006), 0, s * PI / 2, 0), 0xffffff]);
      L.lum.push([new T3.SphereGeometry(0.07, 10, 8), M(x, 1.43, z), P[1]]);
      L.reflets.push([x, z, 2.4, 2.4, P[1], 0.2]);
    },
  };

  // --- Salle d'une manche --------------------------------------------------------------------------------
  // Un groupe par anneau de dalles (1 : les quatre du milieu ; HT0 : le pourtour), avec ses meubles : on le fait
  // clignoter, puis tomber dans le puits quand il s'éteint.
  var matDalle = null, matSolide = null, matLum = null, matEcran = null;
  D.salle = function (e, nomCarte) {
    var P = D.palette(nomCarte), O = F.O, HT0 = e.HT0, g = new T3.Group(), anneaux = [], r, i, j;
    var OBJETS = O.OBJETS;
    if (!matDalle) {
      matDalle = new T3.MeshLambertMaterial({ map: textureDalle(), color: 0xb8c2dc });
      matSolide = A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: 0x9fd8ff });
      matLum = new T3.MeshBasicMaterial({ vertexColors: true });
      matEcran = new T3.MeshBasicMaterial({ map: textureEcran(), vertexColors: true, transparent: true, opacity: 1 });
    }
    var L = [];
    for (r = 0; r <= HT0; r++) L.push({ dalles: [], joints: [], mat: [], lum: [], facades: [], ecrans: [], reflets: [], ventilos: [], coeurs: [] });
    // Dalles : chacune dans l'anneau de sa plus grande distance au centre.
    for (i = -HT0; i < HT0; i++) for (j = -HT0; j < HT0; j++) {
      var cx = i + 0.5, cz = j + 0.5, a = Math.max(Math.abs(cx), Math.abs(cz)), rr = Math.ceil(a);
      var teinte = A.melange(0xffffff, 0x9aa6c4, hash(i * 37 + j * 101 + 7) * 0.5);
      L[rr].dalles.push([boite(0.985, 0.24, 0.985), M(cx, -0.12, cz), teinte]);
      L[rr].joints.push([new T3.PlaneGeometry(1, 1), M(cx, 0.006, cz, -PI / 2, 0, 0), 0xffffff]);
    }
    // Meubles (même liste que la simulation : e.ob, 7 nombres par meuble).
    var ob = e.ob;
    for (i = 0; i < ob.length; i += 7) {
      var nom = OBJETS[ob[i + 5]], f = OBJ[nom], an = Math.max(1, Math.min(HT0, ob[i + 6]));
      if (f) f(L[an], ob[i + 1] / 1000, ob[i + 2] / 1000, ob[i + 3] / 1000, ob[i + 4] / 1000, P);
    }
    for (r = 1; r <= HT0; r++) {
      var l = L[r], grp = new T3.Group();
      var dal = maille(A.fusion(l.dalles, { uv: true }), matDalle); dal.receiveShadow = true; grp.add(dal);
      var matJ = additif(P[0], { map: textureJoint(), opacity: 0.55 });
      grp.add(maille(A.fusion(l.joints, { uv: true }), matJ));
      if (l.mat.length) { var so = maille(A.fusion(l.mat), matSolide); so.castShadow = A.qualite > 1; so.receiveShadow = true; grp.add(so); }
      if (l.lum.length) grp.add(maille(A.fusion(l.lum), matLum));
      if (l.facades.length) { var fa = maille(A.fusion(l.facades, { uv: true }), materielBaie()); fa.castShadow = A.qualite > 1; fa.receiveShadow = true; grp.add(fa); }
      if (l.ecrans.length) grp.add(maille(A.fusion(l.ecrans, { uv: true }), matEcran));
      if (l.reflets.length) {
        var lr = l.reflets.map(function (q) { return [new T3.PlaneGeometry(1, 1), M(q[0], 0.012, q[1], -PI / 2, 0, 0, q[2], q[3], 1), A.melange(0x000000, q[4], q[5])]; });
        grp.add(maille(A.fusion(lr, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true })));
      }
      var anim = [];
      l.ventilos.forEach(function (v) {
        var geoV = A.fusion([[boite(1.8, 0.012, 0.16), null, 0x8d93a3], [boite(0.16, 0.012, 1.8), null, 0x8d93a3], [cyl(0.12, 0.12, 0.03, 12), null, 0x3a4152]]);
        var m = maille(geoV, matSolide, v[0], v[1], v[2]); m.scale.set(v[3] / 0.9, 1, v[3] / 0.9);
        grp.add(m); anim.push({ m: m, sorte: 'ventilo', v: 3 + hash(v[0] * 7 + v[2] * 3) * 3 });
      });
      l.coeurs.forEach(function (c) {
        for (var k = 0; k < 3; k++) {
          var t = maille(new T3.TorusGeometry(c[2] * (0.95 + k * 0.12), 0.03, 6, 60), new T3.MeshBasicMaterial({ color: k === 1 ? P[1] : P[0] }), c[0], 0.75 + k * 0.42, c[1]);
          t.rotation.x = PI / 2 + (k - 1) * 0.18; grp.add(t); anim.push({ m: t, sorte: 'anneau', v: (k % 2 ? -1 : 1) * (0.6 + k * 0.3) });
        }
        var halo = maille(new T3.PlaneGeometry(c[2] * 2.4, c[2] * 2.4), additif(P[0], { map: A.halo(), opacity: 0.55 }), c[0], 2.0, c[1]);
        grp.add(halo); anim.push({ m: halo, sorte: 'halo', v: 0 });
      });
      g.add(grp);
      anneaux[r] = { g: grp, joints: matJ, anim: anim, etat: '', chute: 0 };
    }
    return {
      groupe: g, P: P, anneaux: anneaux, HT0: HT0,
      // Animation des pièces de chaque anneau encore là (t : secondes).
      maj: function (t, camera) {
        for (var r = 1; r <= HT0; r++) {
          var a = anneaux[r];
          if (!a.g.visible) continue;
          for (var k = 0; k < a.anim.length; k++) {
            var x = a.anim[k];
            if (x.sorte === 'ventilo') x.m.rotation.y = t * x.v;
            else if (x.sorte === 'anneau') x.m.rotation.z = t * x.v;
            else if (x.sorte === 'halo' && camera) { x.m.quaternion.copy(camera.quaternion); x.m.material.opacity = 0.45 + 0.15 * Math.sin(t * 2.2); }
          }
        }
        matEcran.opacity = Math.sin(t * 31) > 0.97 ? 0.7 : 1;
      },
    };
  };

  // --- La grande salle autour ------------------------------------------------------------------------------
  // R : demi-côté du plus grand plancher (m). Sous le plancher, un puits sombre ; en contrebas (sommets sous le
  // plancher, pour ne jamais cacher le jeu), des rangées de baies et leurs voyants, des chemins de câbles
  // lumineux au sol ; au loin, de hautes armoires et le mur des ventilateurs.
  D.hall = function (R) {
    var g = new T3.Group(), facades = [], mat = [], lum = [], voyants = [], P = [0x2ef2ff, 0x3dffa0, 0xffb02e, 0x7a6bff];
    var BAS = -4.2, rang, cote, k;
    // Rangées de baies autour du puits, sur les quatre côtés.
    for (rang = 0; rang < 4; rang++) {
      var d = R + 4.5 + rang * 3.2, haut = 2.6 + rang * 0.25, long = d + 1.2;
      for (cote = 0; cote < 4; cote++) {
        var n = Math.floor(2 * long / 0.82);
        for (k = 0; k < n; k++) {
          var u = -long + (k + 0.5) * (2 * long / n);
          if (hash(rang * 977 + cote * 131 + k * 7) < 0.08) continue;          // un trou dans la rangée
          var hh = haut - hash(rang * 31 + cote * 17 + k * 3) * 0.4;
          var x = cote < 2 ? u : (cote === 2 ? -d : d), z = cote < 2 ? (cote === 0 ? -d : d) : u;
          var l = cote < 2 ? 0.8 : 1.1, p = cote < 2 ? 1.1 : 0.8;
          facades.push([uvFacade(boite(l, hh, p), l, hh, p), M(x, BAS + hh / 2, z), A.melange(0xffffff, 0x7080a0, hash(k * 13 + rang) * 0.4)]);
          if (hash(k * 5 + rang * 3 + cote) > 0.3) voyants.push([x + (cote < 2 ? (hash(k) - 0.5) * 0.5 : (cote === 2 ? 0.56 : -0.56)), BAS + hh * (0.25 + hash(k * 3 + cote) * 0.6), z + (cote < 2 ? (cote === 0 ? 0.56 : -0.56) : (hash(k) - 0.5) * 0.5), P[Math.floor(hash(k * 7 + rang * 11 + cote) * 4)]]);
        }
        // Chemin de câbles lumineux au sol, devant la rangée.
        var c2 = P[(rang + cote) % 4];
        lum.push([cote < 2 ? boite(2 * long, 0.04, 0.08) : boite(0.08, 0.04, 2 * long), M(cote < 2 ? 0 : (cote === 2 ? -(d - 1.4) : d - 1.4), BAS + 0.02, cote < 2 ? (cote === 0 ? -(d - 1.4) : d - 1.4) : 0), A.melange(0x000000, c2, 0.6)]);
      }
    }
    // Sol du bas (sous les rangées), mur du puits.
    mat.push([boite(2 * (R + 20), 0.2, 2 * (R + 20)), M(0, BAS - 0.1, 0), 0x0d1018]);
    // Le puits sous le plancher : quatre parois qui descendent, une grille faible au fond.
    var Pp = R + 1.2;
    [[0, -Pp, 2 * Pp, 0.3], [0, Pp, 2 * Pp, 0.3], [-Pp, 0, 0.3, 2 * Pp], [Pp, 0, 0.3, 2 * Pp]].forEach(function (q) {
      mat.push([boite(q[2], 20, q[3]), M(q[0], -10.4, q[1]), 0x0b0d14]);
      lum.push([boite(q[2] > 1 ? q[2] : 0.04, 0.04, q[3] > 1 ? q[3] : 0.04), M(q[0], -0.6, q[1]), 0x1d4a66]);
      lum.push([boite(q[2] > 1 ? q[2] : 0.04, 0.04, q[3] > 1 ? q[3] : 0.04), M(q[0], -3.0, q[1]), 0x123248]);
    });
    // Au loin : hautes armoires et mur des ventilateurs (dans la brume).
    for (k = 0; k < 48; k++) {
      var an = k / 48 * PI * 2, dd = 52 + hash(k * 3) * 10, hx = 8 + hash(k * 7 + 1) * 14, w = 4 + hash(k * 11) * 3;
      var bx = Math.cos(an) * dd, bz = Math.sin(an) * dd;
      facades.push([uvFacade(boite(w, hx, w), w, hx, w), M(bx, BAS + hx / 2, bz, 0, -an, 0), 0x8890a8]);
    }
    for (k = 0; k < 16; k++) {
      var a2 = k / 16 * PI * 2 + 0.1, d2 = 70;
      var fx = Math.cos(a2) * d2, fz = Math.sin(a2) * d2;
      lum.push([new T3.RingGeometry(3.2, 3.6, 40), M(fx, 9 + (k % 2) * 7, fz, 0, -a2 - PI / 2, 0), A.melange(0x000000, P[k % 4], 0.45)]);
      lum.push([new T3.RingGeometry(1.0, 1.25, 30), M(fx, 9 + (k % 2) * 7, fz, 0, -a2 - PI / 2, 0), A.melange(0x000000, P[(k + 1) % 4], 0.35)]);
    }
    var fac = maille(A.fusion(facades, { uv: true }), materielBaie()); g.add(fac);
    g.add(maille(A.fusion(mat), A.matiere(0xffffff, { vertexColors: true, bord: 0.2 })));
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide })));
    // Voyants qui clignotent : des points lumineux, quelques-uns changent à chaque image.
    var nv = voyants.length, pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), base = [];
    var cc = new T3.Color();
    voyants.forEach(function (v, i) { pos[i * 3] = v[0]; pos[i * 3 + 1] = v[1]; pos[i * 3 + 2] = v[2]; cc.setHex(v[3]); base.push(cc.r, cc.g, cc.b); col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; });
    var geoV = new T3.BufferGeometry();
    geoV.setAttribute('position', new T3.BufferAttribute(pos, 3));
    geoV.setAttribute('color', new T3.BufferAttribute(col, 3));
    var pts = new T3.Points(geoV, new T3.PointsMaterial({ size: 0.5, map: A.halo(), vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    pts.frustumCulled = false; g.add(pts);
    // Poussière de données qui monte du puits.
    var nd = A.qualite > 1 ? 160 : 80, posD = new Float32Array(nd * 3), DD = [];
    for (k = 0; k < nd; k++) DD.push({ x: (hash(k * 3 + 1) - 0.5) * 2 * R, z: (hash(k * 5 + 2) - 0.5) * 2 * R, y: -14 + hash(k * 7 + 3) * 14, v: 0.6 + hash(k) * 1.2 });
    var geoD = new T3.BufferGeometry(); geoD.setAttribute('position', new T3.BufferAttribute(posD, 3));
    var poussiere = new T3.Points(geoD, new T3.PointsMaterial({ size: 0.22, map: A.halo(), color: 0x2ef2ff, transparent: true, opacity: 0.7, depthWrite: false, blending: T3.AdditiveBlending }));
    poussiere.frustumCulled = false; g.add(poussiere);
    var image = 0;
    return {
      groupe: g,
      maj: function (t, dt) {
        image++;
        // Une vingtaine de voyants changent à chaque image (éteints ou allumés).
        var c = geoV.attributes.color, n = c.count;
        if (n && (A.qualite > 0 || image % 3 === 0)) {
          for (var i = 0; i < 24; i++) {
            var j = Math.floor(Math.random() * n), on = Math.random() < 0.7 ? 1 : 0.08;
            c.setXYZ(j, base[j * 3] * on, base[j * 3 + 1] * on, base[j * 3 + 2] * on);
          }
          c.needsUpdate = true;
        }
        var p = geoD.attributes.position;
        for (var k = 0; k < DD.length; k++) {
          var q = DD[k]; q.y += q.v * (dt || 0.016);
          if (q.y > -0.3) q.y = -14;
          p.setXYZ(k, q.x, q.y, q.z);
        }
        p.needsUpdate = true;
      },
    };
  };
})();
