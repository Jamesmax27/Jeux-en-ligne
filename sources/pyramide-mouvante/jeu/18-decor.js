/*
 * 18-decor (Pyramide Mouvante) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - coureur()      : un explorateur (chemise à la couleur de son équipe, chapeau, foulard, lunettes de sable
 *                     lumineuses, sac à dos, bourse d'or qui grossit avec ses scarabées), articulé pour courir,
 *                     charger et culbuter ;
 *  - labyrinthe(L)  : le labyrinthe d'une manche (dalles de grès, murs à frises, piliers à pyramidion, colonnes,
 *                     rails des murs mobiles, torches) et la grande salle autour (parois inclinées de la
 *                     pyramide, braseros, obélisques, statues de chats, jarres, dunes de sable) ;
 *  - chantierLab(L) : le même, bâti par étapes courtes (les manches suivantes se préparent pendant qu'on joue) ;
 *  - mobiles(n)     : les murs mobiles (granit rouge, rainures qui s'allument), en instances ;
 *  - scarabee()     : la forme d'un scarabée d'or ; dalle() : la dalle du soleil ; trappe() : un passage secret ;
 *  - flammes(n)     : flammes des torches et des braseros, en instances ; chauves() : chauves-souris.
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut.
 * Aucune lettre, aucun chiffre, aucun signe qui ressemble à une écriture : frises de triangles et de losanges.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI, hash = F.hash;
  var D = F.decor = {};

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  // r1 : rayon du haut, r2 : rayon du bas ; ouvert : sans couvercles.
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;

  var HAUT_MUR = 1.15, HAUT_BORD = 1.6, HAUT_PILIER = 1.32, HAUT_MOBILE = 1.3;
  D.HAUT_MOBILE = HAUT_MOBILE; D.HAUT_BORD = HAUT_BORD;
  D.MECANISME = 0x5ff2dc;                          // lueur des murs mobiles et de leurs rails
  D.TRAPPES = [0xd27bff, 0x7dffb0];                // les deux paires de passages secrets
  D.OR = 0xffc43a;

  // Teintes de chaque labyrinthe : sol, murs, parois de la grande salle, lune (puits de lumière).
  var PALETTES = {
    vestibule: { sol: 0xf2d09a, mur: 0xe6ba80, paroi: 0xa07a52 },
    colonnade: { sol: 0xf4e2b8, mur: 0xeed6a8, paroi: 0xa88e6c },
    galeries: { sol: 0xeab070, mur: 0xd89c5a, paroi: 0x946842 },
    sanctuaire: { sol: 0xecbca2, mur: 0xdaa690, paroi: 0x986c5e },
    urnes: { sol: 0xeaa878, mur: 0xd48e60, paroi: 0x905e40 },
    obelisques: { sol: 0xdcd4c0, mur: 0xccc0a8, paroi: 0x827a6a },
    puits: { sol: 0xd8d6cc, mur: 0xc8c2b4, paroi: 0x7a7880, lune: 1 },
    dedale: { sol: 0xd8b48a, mur: 0xb0926e, paroi: 0x6e5a48 },
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.vestibule; };

  // --- Images peintes par le code -------------------------------------------------------------------
  // Sol : dalles de grès de 2 m (une par case), joints, sable déposé, fissures ; 8 m de côté, en carrelage.
  var texSol = null;
  function textureSol() {
    if (texSol) return texSol;
    texSol = A.toile(512, function (c, n) {
      var d = n / 4, i, j, k;
      c.fillStyle = '#b8a888'; c.fillRect(0, 0, n, n);
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) {
        var v = 224 + Math.floor(hash(i * 7 + j * 31 + 5) * 24);
        c.fillStyle = 'rgb(' + v + ',' + (v - 7) + ',' + (v - 20) + ')';
        c.fillRect(i * d + 3, j * d + 3, d - 6, d - 6);
        for (k = 0; k < 110; k++) {
          var gx = i * d + hash(i * 97 + j * 13 + k * 3) * d, gy = j * d + hash(i * 41 + j * 77 + k * 5) * d;
          c.fillStyle = hash(k + i * 3 + j * 11) > 0.5 ? 'rgba(255,250,236,0.4)' : 'rgba(120,92,60,0.25)';
          c.fillRect(gx, gy, 2, 2);
        }
      }
      c.strokeStyle = 'rgba(110,84,52,0.9)'; c.lineWidth = 5;
      for (i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * d, 0); c.lineTo(i * d, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d); c.lineTo(n, i * d); c.stroke(); }
      // Sable apporté par le vent : traînées claires, à cheval sur les joints.
      for (i = 0; i < 10; i++) {
        var fx = hash(i * 19 + 2) * n, fy = hash(i * 23 + 9) * n, fr = n * (0.05 + hash(i * 5 + 1) * 0.08);
        var gr = c.createRadialGradient(fx, fy, 0, fx, fy, fr);
        gr.addColorStop(0, 'rgba(255,238,200,0.55)'); gr.addColorStop(1, 'rgba(255,238,200,0)');
        c.fillStyle = gr; c.beginPath(); c.ellipse(fx, fy, fr * 1.6, fr * 0.8, hash(i) * 3, 0, PI * 2); c.fill();
      }
      c.strokeStyle = 'rgba(90,66,40,0.55)'; c.lineWidth = 1.5;
      for (i = 0; i < 6; i++) {
        var x = hash(i * 61 + 4) * n, y = hash(i * 17 + 8) * n;
        c.beginPath(); c.moveTo(x, y);
        for (j = 0; j < 4; j++) { x += (hash(i * 9 + j) - 0.5) * 36; y += (hash(i * 13 + j * 7) - 0.5) * 36; c.lineTo(x, y); }
        c.stroke();
      }
    });
    texSol.wrapS = texSol.wrapT = 1000;
    return texSol;
  }
  // Frise : bandeau ocre, triangles terre cuite et turquoise, petits losanges crème, filets sombres.
  function frise(c, x0, y0, l, h, nb) {
    var w = l / nb;
    c.fillStyle = '#c98a48'; c.fillRect(x0, y0, l, h);
    c.fillStyle = '#5a3a22'; c.fillRect(x0, y0, l, h * 0.09); c.fillRect(x0, y0 + h * 0.91, l, h * 0.09);
    for (var t = 0; t < nb; t++) {
      c.fillStyle = t % 2 ? '#2f9c96' : '#b4452f';
      c.beginPath(); c.moveTo(x0 + t * w + w * 0.06, y0 + h * 0.84); c.lineTo(x0 + t * w + w / 2, y0 + h * 0.16); c.lineTo(x0 + t * w + w * 0.94, y0 + h * 0.84); c.closePath(); c.fill();
      c.fillStyle = '#f4e2b8';
      var lx = x0 + t * w;
      c.beginPath(); c.moveTo(lx, y0 + h * 0.2); c.lineTo(lx + w * 0.08, y0 + h / 2); c.lineTo(lx, y0 + h * 0.8); c.lineTo(lx - w * 0.08, y0 + h / 2); c.closePath(); c.fill();
    }
  }
  // Blocs de pierre posés en rangs décalés (rangs de hauteur hr, blocs de largeur lb).
  function blocs(c, n, y0, y1, hr, lb, clair) {
    for (var r = 0; y0 + r * hr < y1; r++) {
      var y = y0 + r * hr, dec = r % 2 ? lb / 2 : 0;
      for (var b = -1; b * lb < n; b++) {
        var v = clair + Math.floor(hash(r * 13 + b * 7 + 3) * 28);
        c.fillStyle = 'rgb(' + v + ',' + (v - 10) + ',' + (v - 26) + ')';
        c.fillRect(dec + b * lb + 2, y + 2, lb - 4, Math.min(hr, y1 - y) - 4);
      }
    }
    for (var k = 0; k < 500; k++) { c.fillStyle = hash(k * 3) > 0.5 ? 'rgba(255,248,230,0.3)' : 'rgba(90,64,40,0.22)'; c.fillRect(hash(k * 7 + 1) * n, y0 + hash(k * 11 + 2) * (y1 - y0), 2, 2); }
  }
  // Face d'un mur entre deux piliers : trois rangs de blocs, frise en haut.
  var texMur = null;
  function textureMur() {
    if (texMur) return texMur;
    texMur = A.toile(256, function (c, n) {
      var f = Math.round(n * 0.24);
      c.fillStyle = '#7a5c3c'; c.fillRect(0, 0, n, n);
      blocs(c, n, f, n, (n - f) / 3, n / 2, 214);
      frise(c, 0, 0, n, f, 6);
    });
    return texMur;
  }
  // Parois inclinées de la pyramide (6 m de côté) : grands blocs, une frise tous les quatre rangs.
  var texParoi = null;
  function textureParoi() {
    if (texParoi) return texParoi;
    texParoi = A.toile(256, function (c, n) {
      c.fillStyle = '#5a4430'; c.fillRect(0, 0, n, n);
      blocs(c, n, 0, n * 0.8, n * 0.2, n / 2, 176);
      frise(c, 0, n * 0.8, n, n * 0.2, 8);
    });
    texParoi.wrapS = texParoi.wrapT = 1000;
    return texParoi;
  }
  // Mur mobile : granit rouge moucheté, cadre et losanges emboîtés gravés ; masque des rainures (blanc sur
  // noir) pour la lueur posée par-dessus (elle s'allume quand le mur va coulisser).
  function rainures(c, n, couleur, largeur) {
    c.strokeStyle = couleur; c.lineWidth = largeur; c.lineJoin = 'miter';
    var m = n * 0.09;
    c.strokeRect(m, m, n - 2 * m, n - 2 * m);
    for (var k = 0; k < 3; k++) {
      var r = n * (0.3 - k * 0.09), rx = r * 0.55;
      c.beginPath(); c.moveTo(n / 2, n / 2 - r); c.lineTo(n / 2 + rx, n / 2); c.lineTo(n / 2, n / 2 + r); c.lineTo(n / 2 - rx, n / 2); c.closePath(); c.stroke();
    }
    // Un losange plein dans chaque coin du cadre (pas de traits ni de chevrons : rien qui ressemble à une lettre).
    for (var s = -1; s <= 1; s += 2) for (var t = -1; t <= 1; t += 2) {
      var x = n / 2 + s * n * 0.3, y = n / 2 + t * n * 0.3, d = n * 0.045;
      c.beginPath(); c.moveTo(x, y - d); c.lineTo(x + d, y); c.lineTo(x, y + d); c.lineTo(x - d, y); c.closePath(); c.fill();
    }
  }
  var texMob = null, texRainure = null;
  function texturesMobile() {
    if (texMob) return;
    texMob = A.toile(256, function (c, n) {
      c.fillStyle = '#b3503c'; c.fillRect(0, 0, n, n);
      for (var k = 0; k < 1600; k++) {
        var h = hash(k * 5 + 7);
        c.fillStyle = h > 0.66 ? 'rgba(255,214,190,0.45)' : h > 0.33 ? 'rgba(60,14,12,0.45)' : 'rgba(30,20,24,0.5)';
        c.fillRect(hash(k * 3 + 1) * n, hash(k * 9 + 2) * n, 2 + h * 2, 2);
      }
      rainures(c, n, 'rgba(46,12,8,0.9)', 9);
    });
    texRainure = A.toile(256, function (c, n) {
      c.fillStyle = '#000'; c.fillRect(0, 0, n, n);
      rainures(c, n, '#fff', 5);
    });
  }
  // Étincelle à quatre branches (scarabées qui brillent).
  var texEtincelle = null;
  D.etincelle = function () {
    if (!texEtincelle) texEtincelle = A.toile(64, function (c, n) {
      var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,240,190,0.5)'); g.addColorStop(1, 'rgba(255,240,190,0)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(n / 2, 0); c.lineTo(n * 0.54, n * 0.46); c.lineTo(n, n / 2); c.lineTo(n * 0.54, n * 0.54); c.lineTo(n / 2, n); c.lineTo(n * 0.46, n * 0.54); c.lineTo(0, n / 2); c.lineTo(n * 0.46, n * 0.46); c.closePath(); c.fill();
    });
    return texEtincelle;
  };

  // Coordonnées d'image des blocs : faces du dessus et du dessous en pierre unie, petites faces resserrées.
  // Ordre des faces d'une boîte : +x, −x, +y, −y, +z, −z (4 sommets chacune).
  function uvBloc(geo, longX, court) {
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var f = i >> 2;
      if (f === 2 || f === 3) u.setXY(i, 0.3, 0.4);
      else if (longX === null || (f < 2) === longX) u.setXY(i, u.getX(i) * court, u.getY(i));
    }
    return geo;
  }
  function uvUni(geo) { var u = geo.attributes.uv; for (var i = 0; i < u.count; i++) u.setXY(i, 0.3, 0.4); return geo; }

  // --- Explorateur -------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      bassin: cyl(0.17, 0.15, 0.2, 12),
      torse: cyl(0.2, 0.17, 0.5, 12),
      epaules: new T3.SphereGeometry(0.205, 12, 6, 0, PI * 2, 0, PI / 2),
      col: cyl(0.13, 0.15, 0.08, 12),
      ceinture: cyl(0.182, 0.182, 0.06, 12),
      echarpe: boite(0.06, 0.52, 0.42),
      tete: new T3.SphereGeometry(0.15, 14, 10),
      foulard: cyl(0.16, 0.152, 0.14, 14),
      lunettes: new T3.TorusGeometry(0.154, 0.03, 6, 18, PI * 0.7),
      verre: cyl(0.052, 0.052, 0.03, 12),
      dome: new T3.SphereGeometry(0.165, 14, 8, 0, PI * 2, 0, PI * 0.5),
      bord: cyl(0.3, 0.3, 0.025, 20),
      ruban: cyl(0.168, 0.168, 0.05, 14),
      capuche: new T3.SphereGeometry(0.175, 14, 10, 0, PI * 2, 0, PI * 0.6),
      capucheDos: new T3.SphereGeometry(0.16, 10, 8),
      casque: new T3.SphereGeometry(0.182, 14, 8, 0, PI * 2, 0, PI * 0.52),
      bordCasque: cyl(0.225, 0.225, 0.022, 18),
      casquette: cyl(0.162, 0.162, 0.08, 14),
      visiere: boite(0.2, 0.025, 0.14),
      nuque: boite(0.28, 0.15, 0.02),
      bras: cyl(0.062, 0.055, 0.5, 8),
      gant: new T3.SphereGeometry(0.068, 8, 6),
      jambe: cyl(0.085, 0.07, 0.56, 8),
      botte: boite(0.14, 0.16, 0.27),
      sac: boite(0.28, 0.32, 0.14),
      rouleau: cyl(0.075, 0.075, 0.34, 10),
      corde: new T3.TorusGeometry(0.075, 0.022, 6, 14),
      bourse: new T3.SphereGeometry(0.13, 12, 8),
      lanterne: cyl(0.05, 0.05, 0.11, 8),
      etoile: new T3.IcosahedronGeometry(0.055, 0),
    };
  }
  var ECHELLE = 1.2;
  D.ECHELLE = ECHELLE;
  var EQUIP = [0xeedcb4, 0xcf9e6c, 0xb4b08c, 0xd6cec4];
  var PANTALONS = [0x4a3a2c, 0x3a3a46, 0x5a4a30, 0x2e3a34];
  var communs = null;
  function matCommuns() {
    if (communs) return communs;
    communs = {
      peau: A.matiere(0xc98e62, { bord: 0.3 }),
      verre: new T3.MeshBasicMaterial({ color: 0xfff6dc }),
      or: A.matiere(D.OR, { emissive: 0x7a4800, bord: 0.9, teinteBord: 0xfff0a0 }),
      etoile: new T3.MeshBasicMaterial({ color: 0xfff3a8 }),
      ombre: new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false }),
    };
    return communs;
  }
  D.coureur = function () {
    if (!formes) fabriquer();
    var C = matCommuns();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    // Un peu plus grand que nature : on le lit mieux de loin (sa place reste celle de la simulation).
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.75; corps.position.y = -0.75;
    // Matières : la chemise (couleur de l'équipe), l'équipement (chapeau, foulard, sac, bottes ; teinte de la
    // tenue), le pantalon, et le lumineux à la couleur de l'équipe (lunettes, bandoulière, lanterne).
    var chemise = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.45, teinteBord: 0xffe2b0 });
    var equip = A.matiere(0xeedcb4, { vertexColors: true, bord: 0.35, teinteBord: 0xffe2b0 });
    var pantalon = A.matiere(0x4a3a2c, { bord: 0.3, teinteBord: 0xffd8a0 });
    var matTeinte = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var CLAIR = 0xffffff, CUIR = 0x8a6a4c, TOILE = 0xf6eee0, BOTTE = 0x5a4434;
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? CLAIR : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Tronc : bassin, torse qui se penche (pivot aux hanches), sac à dos avec sa couverture roulée et sa corde.
    piece(corps, pantalon, [[formes.bassin, M(0, 0.66, 0)]], true);
    var torse = new T3.Group(); torse.position.y = 0.72; corps.add(torse);
    piece(torse, chemise, [[formes.torse, M(0, 0.25, 0)], [formes.epaules, M(0, 0.48, 0, 0, 0, 0, 1, 0.45, 0.85)]], true);
    piece(torse, equip, [[formes.col, M(0, 0.53, 0), TOILE], [formes.ceinture, M(0, 0.03, 0), CUIR], [formes.sac, M(0, 0.28, -0.21), CUIR],
      [formes.rouleau, M(0, 0.1, -0.24, 0, 0, PI / 2), TOILE], [formes.corde, M(0.15, 0.28, -0.21, 0, PI / 2, 0), 0xd8c49c]], true);
    piece(torse, matTeinte, [[formes.echarpe, M(0.06, 0.25, 0.006, 0, 0, 0.62, 1, 1, 0.96)], [formes.lanterne, M(0.2, 0.03, 0.06)]]);
    // Bourse d'or posée sur le sac : elle grossit avec les scarabées portés (cachée quand il n'en a aucun).
    var bourse = maille(formes.bourse, C.or, 0, 0.5, -0.24);
    torse.add(bourse);
    // Tête : foulard sur le bas du visage, lunettes de sable lumineuses ; couvre-chefs (un seul visible).
    var tete = new T3.Group(); tete.position.y = 0.66; torse.add(tete);
    piece(tete, C.peau, [[formes.tete, M(0, 0.02, 0)]], true);
    piece(tete, equip, [[formes.foulard, M(0, -0.045, 0.004), TOILE]], true);
    piece(tete, matTeinte, [[formes.lunettes, M(0, 0.04, 0.008, PI / 2 + 0.04, 0, PI * 0.15)]]);
    piece(tete, C.verre, [[formes.verre, M(0.058, 0.04, 0.138, PI / 2, 0, 0)], [formes.verre, M(-0.058, 0.04, 0.138, PI / 2, 0, 0)]]);
    var coiffes = [
      [[[formes.dome, M(0, 0.05, 0)], [formes.bord, M(0, 0.06, 0)]], [[formes.ruban, M(0, 0.085, 0)]]],
      [[[formes.capuche, M(0, 0.02, -0.012, -0.25, 0, 0)], [formes.capucheDos, M(0, -0.06, -0.12, 0, 0, 0, 1, 0.8, 0.8)]], null],
      [[[formes.casquette, M(0, 0.12, 0)], [formes.visiere, M(0, 0.1, 0.14, 0.12, 0, 0)], [formes.nuque, M(0, 0.02, -0.15, 0.25, 0, 0)]], null],
      [[[formes.casque, M(0, 0.04, -0.005)], [formes.bordCasque, M(0, 0.045, 0)]], [[formes.ruban, M(0, 0.07, 0, 0, 0, 0, 1.08, 0.6, 1.08)]]],
    ].map(function (l) {
      var c = new T3.Group();
      piece(c, equip, l[0], true);
      if (l[1]) piece(c, matTeinte, l[1]);
      tete.add(c);
      return c;
    });
    // Bras (pivot à l'épaule) et jambes (pivot à la hanche), pendus vers le bas.
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.45, 0); torse.add(m);
      piece(m, chemise, [[formes.bras, M(0, -0.25, 0)]], true);
      piece(m, equip, [[formes.gant, M(0, -0.52, 0), CUIR]], true);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.62, 0); corps.add(m);
      piece(m, pantalon, [[formes.jambe, M(0, -0.28, 0)]], true);
      piece(m, equip, [[formes.botte, M(0, -0.55, 0.04), BOTTE]], true);
      return m;
    }
    var brasG = bras(-0.25), brasD = bras(0.25), jambeG = jambe(-0.1), jambeD = jambe(0.1);
    // Étoiles de la culbute, qui tournent au-dessus de la tête.
    var etoiles = new T3.Group(); etoiles.position.y = 1.98;
    for (var s = 0; s < 4; s++) etoiles.add(maille(formes.etoile, C.etoile, Math.cos(s * PI / 2) * 0.24, 0, Math.sin(s * PI / 2) * 0.24));
    etoiles.visible = false; g.add(etoiles);
    // Traînée de la charge (deux bandes de lumière derrière l'explorateur).
    var trainee = new T3.Group();
    var matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.7, 2.2), matTrainee, (t ? 0.16 : -0.16), 0.75 + t * 0.12, -1.1); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    // Ombre ronde (appareil sans ombres portées), anneau à la couleur de l'équipe, lueur au sol.
    var ombre = maille(new T3.CircleGeometry(0.34, 18), C.ombre, 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.4, 0.5, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.8, 1.8), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, coiffes: coiffes, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD,
      chemise: chemise, equip: equip, pantalon: pantalon, matTeinte: matTeinte, bourse: bourse, etoiles: etoiles, trainee: trainee, matTrainee: matTrainee,
      ombre: ombre, anneau: anneau, lueur: lueur, phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1, sac: 0 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.matTeinte.color.setHex(couleur); p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
      p.chemise.color.setHex(A.melange(couleur, 0x3a2818, 0.2));
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.equip.color.setHex(EQUIP[(st >> 2) & 3]);
      p.pantalon.color.setHex(PANTALONS[(st >> 4) & 3]);
    }
  };

  // --- Scarabée d'or ------------------------------------------------------------------------------------
  // Élytres bombées fendues au milieu, corselet, tête, six pattes ; environ 60 cm de long (lisible de loin).
  D.scarabee = function () {
    var SOMBRE = 0x6a3c0c, l = [];
    l.push([new T3.SphereGeometry(0.2, 14, 8), M(0, 0.07, -0.04, 0, 0, 0, 0.75, 0.46, 0.95), 0xffffff]);
    l.push([boite(0.014, 0.04, 0.34), M(0, 0.155, -0.05), SOMBRE]);
    l.push([new T3.SphereGeometry(0.11, 12, 6), M(0, 0.07, 0.16, 0, 0, 0, 1.1, 0.6, 0.8), 0xffffff]);
    l.push([new T3.SphereGeometry(0.06, 8, 6), M(0, 0.06, 0.26, 0, 0, 0, 1.2, 0.8, 1), 0xd89a30]);
    for (var i = 0; i < 3; i++) for (var s = -1; s <= 1; s += 2) l.push([boite(0.2, 0.025, 0.032), M(s * 0.17, 0.03, 0.12 - i * 0.12, 0, s * (0.35 - i * 0.35), -s * 0.35), SOMBRE]);
    for (s = -1; s <= 1; s += 2) l.push([boite(0.025, 0.025, 0.12), M(s * 0.04, 0.07, 0.33, 0, s * 0.5, 0), SOMBRE]);
    return A.fusion(l);
  };

  // --- Flammes des torches et des braseros ------------------------------------------------------------------
  // Une flamme (deux cônes l'un dans l'autre) et un halo qui regarde la caméra, en instances (la scène les
  // place et les fait vaciller).
  D.flammes = function (n) {
    var geo = A.fusion([[new T3.ConeGeometry(0.13, 0.44, 8), M(0, 0.22, 0), 0xff6a14], [new T3.ConeGeometry(0.075, 0.3, 8), M(0, 0.15, 0), 0xffe08a]]);
    var f = new T3.InstancedMesh(geo, additif(0xffffff, { vertexColors: true }), n);
    var h = new T3.InstancedMesh(new T3.PlaneGeometry(1, 1), additif(0xff9a3a, { map: A.halo(), opacity: 0.5 }), n);
    f.frustumCulled = h.frustumCulled = false;
    f.count = h.count = 0;
    return { flammes: f, halos: h };
  };

  // --- Murs mobiles -------------------------------------------------------------------------------------
  // Granit rouge (instances) et lueur des rainures sur les deux grandes faces (instances teintées : la scène
  // les allume quand le groupe va coulisser). La forme est couchée le long de x ; la scène la tourne.
  D.mobiles = function (n) {
    texturesMobile();
    var L = 2.44, H = HAUT_MOBILE, E = 0.44;
    var geo = uvBloc(boite(L, H, E), true, 0.18);
    geo.translate(0, H / 2, 0);
    var corps = new T3.InstancedMesh(geo, A.matiere(0xffffff, { map: texMob, bord: 0.45, teinteBord: 0xffb090 }), n);
    var faces = [];
    for (var s = -1; s <= 1; s += 2) faces.push([new T3.PlaneGeometry(L, H), M(0, H / 2, s * (E / 2 + 0.006), 0, s > 0 ? 0 : PI, 0), 0xffffff]);
    faces.push([new T3.PlaneGeometry(L - 0.1, E - 0.1), M(0, H + 0.006, 0, -PI / 2, 0, 0), 0x222222]);
    var lueur = new T3.InstancedMesh(A.fusion(faces, { uv: true }), additif(0xffffff, { map: texRainure, vertexColors: true }), n);
    corps.castShadow = A.qualite > 1; corps.receiveShadow = true;
    corps.frustumCulled = lueur.frustumCulled = false;
    corps.count = lueur.count = 0;
    return { corps: corps, lueur: lueur };
  };

  // --- Dalle du soleil (au centre) ------------------------------------------------------------------------
  // Cadre fixe, plaque qui s'enfonce, disque d'or et douze rayons qui se rallument un à un pendant qu'elle
  // remonte ; halo quand elle est prête.
  D.dalle = function () {
    var R = F.O.DALLE_R / 1000, g = new T3.Group(), plaque = new T3.Group(); g.add(plaque);
    var cadre = [];
    for (var i = 0; i < 4; i++) { var an = i * PI / 2; cadre.push([boite(2 * R + 0.26, 0.06, 0.13), M(Math.sin(an) * (R + 0.065), 0.03, Math.cos(an) * (R + 0.065), 0, an, 0), 0x6a5038]); }
    var mc = maille(A.fusion(cadre), A.matiere(0xffffff, { vertexColors: true, bord: 0.3 })); mc.receiveShadow = true; g.add(mc);
    var pierre = maille(A.fusion([[boite(2 * R - 0.04, 0.1, 2 * R - 0.04), M(0, 0.05, 0), 0xd8c6a6], [cyl(0.47, 0.49, 0.02, 32), M(0, 0.105, 0), 0x8a6a44]]),
      A.matiere(0xffffff, { vertexColors: true, bord: 0.3 }));
    pierre.receiveShadow = true; plaque.add(pierre);
    var matDisque = A.matiere(D.OR, { emissive: 0x5a3400, bord: 0.8, teinteBord: 0xfff2b0 });
    var disque = maille(cyl(0.3, 0.32, 0.05, 32), matDisque, 0, 0.13, 0); plaque.add(disque);
    var rayon = new T3.ConeGeometry(0.075, 0.22, 3); rayon.rotateZ(-PI / 2); rayon.scale(1, 0.4, 1);
    var rayons = new T3.InstancedMesh(rayon, new T3.MeshBasicMaterial({ color: 0xffffff }), 12);
    for (i = 0; i < 12; i++) {
      var a = i * PI / 6;
      rayons.setMatrixAt(i, M(Math.cos(a) * 0.46, 0.12, -Math.sin(a) * 0.46, 0, a, 0));
      rayons.setColorAt(i, new T3.Color(0x6a4a20));
    }
    plaque.add(rayons);
    var halo = maille(new T3.PlaneGeometry(3.4, 3.4), additif(0xffd25a, { map: A.halo(), opacity: 0 }), 0, 0.16, 0);
    halo.rotation.x = -PI / 2; plaque.add(halo);
    return { g: g, plaque: plaque, disque: disque, matDisque: matDisque, rayons: rayons, halo: halo };
  };

  // --- Trappe d'un passage secret ----------------------------------------------------------------------
  // Plaque de pierre, anneau et quatre coins lumineux à la couleur de sa paire, halo au sol.
  D.trappe = function (couleur) {
    var g = new T3.Group(), R = F.O.PASSAGE_R / 1000;
    var pierre = maille(A.fusion([[boite(2 * R, 0.05, 2 * R), M(0, 0.025, 0), 0x5e4a38], [boite(2 * R - 0.16, 0.02, 2 * R - 0.16), M(0, 0.055, 0), 0x3a2c22]]),
      A.matiere(0xffffff, { vertexColors: true, bord: 0.3 }));
    pierre.receiveShadow = true; g.add(pierre);
    var lum = [[new T3.RingGeometry(0.22, 0.3, 4, 1), M(0, 0.07, 0, -PI / 2, 0, PI / 4)], [new T3.RingGeometry(0.06, 0.11, 4, 1), M(0, 0.07, 0, -PI / 2, 0, PI / 4)]];
    for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2, d = R * 0.98; lum.push([new T3.CircleGeometry(0.08, 3), M(Math.cos(a) * d * 0.82, 0.07, Math.sin(a) * d * 0.82, -PI / 2, 0, -a + PI)]); }
    var matLum = new T3.MeshBasicMaterial({ color: couleur });
    g.add(maille(A.fusion(lum.map(function (x) { return [x[0], x[1], 0xffffff]; })), matLum));
    var halo = maille(new T3.PlaneGeometry(2.6, 2.6), additif(couleur, { map: A.halo(), opacity: 0.4 }), 0, 0.02, 0);
    halo.rotation.x = -PI / 2; g.add(halo);
    return { g: g, matLum: matLum, halo: halo };
  };

  // --- Chauves-souris (au loin, sous la voûte) --------------------------------------------------------------
  D.chauve = function () {
    var l = [[new T3.SphereGeometry(0.12, 8, 6), M(0, 0, 0, 0, 0, 0, 0.8, 0.7, 1.3), 0xffffff]];
    for (var s = -1; s <= 1; s += 2) l.push([new T3.ConeGeometry(0.22, 0.55, 3), M(s * 0.32, 0, 0, 0, 0, -s * PI / 2, 1, 1, 0.35), 0xffffff]);
    return A.fusion(l);
  };

  // --- Labyrinthe d'une manche et grande salle ------------------------------------------------------------
  // Formes de base gardées d'un labyrinthe à l'autre : la même boîte, le même fût servent des dizaines de fois.
  // Une forme rangée ici n'est jamais modifiée (la fusion la recopie sans la toucher).
  var BASE = {};
  function gardee(cle, fab) { return BASE[cle] || (BASE[cle] = fab()); }
  function boiteG(l, h, p) { return gardee('b' + l + ',' + h + ',' + p, function () { return boite(l, h, p); }); }
  function blocG(l, h, p, longX, court) { return gardee('u' + l + ',' + h + ',' + p + ',' + longX + ',' + court, function () { return uvBloc(boite(l, h, p), longX, court); }); }
  function cylG(r1, r2, h, s) { return gardee('c' + r1 + ',' + r2 + ',' + h + ',' + s, function () { return cyl(r1, r2, h, s); }); }
  function planG(l, h) { return gardee('p' + l + ',' + h, function () { return new T3.PlaneGeometry(l, h); }); }
  function sphereG(r, a, b) { return gardee('s' + r + ',' + a + ',' + b, function () { return new T3.SphereGeometry(r, a, b); }); }
  function coneG(r, h, s) { return gardee('k' + r + ',' + h + ',' + s, function () { return new T3.ConeGeometry(r, h, s); }); }
  function toreG(r, t, a, b, arc) { return gardee('t' + r + ',' + t + ',' + a + ',' + b + ',' + arc, function () { return new T3.TorusGeometry(r, t, a, b, arc); }); }

  // Fusion par morceaux : même résultat que A.fusion, sans copier les formes. pas(n) recopie au moins n sommets
  // de plus (une forme entière à la fois) et renvoie true quand tout est recopié ; geo est alors la forme réunie.
  var vP = new T3.Vector3(), vN = new T3.Vector3(), mN = new T3.Object3D().normalMatrix, cT = new T3.Color();
  function fusionPas(liste, avecUv) {
    var nv = 0, ni = 0, k;
    for (k = 0; k < liste.length; k++) { var g0 = liste[k][0], c0 = g0.attributes.position.count; nv += c0; ni += g0.index ? g0.index.count : c0; }
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uvs = avecUv ? new Float32Array(nv * 2) : null;
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), base = 0, oi = 0, suivant = 0;
    var f = { geo: null };
    f.pas = function (n) {
      if (f.geo) return true;
      var fait = 0;
      while (suivant < liste.length && fait < n) {
        var x = liste[suivant++], g = x[0], m = x[1], t = x[2], pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, ix = g.index, c = pa.count, i, j;
        var fn = typeof t === 'function';
        if (m) mN.getNormalMatrix(m);
        if (!fn) cT.setHex(t === undefined ? 0xffffff : t);
        for (i = 0; i < c; i++) {
          vP.fromBufferAttribute(pa, i); vN.fromBufferAttribute(na, i);
          if (m) { vP.applyMatrix4(m); vN.applyNormalMatrix(mN); }
          j = 3 * (base + i);
          pos[j] = vP.x; pos[j + 1] = vP.y; pos[j + 2] = vP.z;
          nor[j] = vN.x; nor[j + 1] = vN.y; nor[j + 2] = vN.z;
          if (fn) cT.setHex(t(pos[j], pos[j + 1], pos[j + 2], nor[j], nor[j + 1], nor[j + 2]));
          col[j] = cT.r; col[j + 1] = cT.g; col[j + 2] = cT.b;
          if (uvs) { uvs[2 * (base + i)] = ua ? ua.getX(i) : 0; uvs[2 * (base + i) + 1] = ua ? ua.getY(i) : 0; }
        }
        if (ix) for (i = 0; i < ix.count; i++) idx[oi++] = ix.getX(i) + base;
        else for (i = 0; i < c; i++) idx[oi++] = i + base;
        base += c; fait += c;
      }
      if (suivant < liste.length) return false;
      var r = new T3.BufferGeometry();
      r.setAttribute('position', new T3.BufferAttribute(pos, 3));
      r.setAttribute('normal', new T3.BufferAttribute(nor, 3));
      r.setAttribute('color', new T3.BufferAttribute(col, 3));
      if (uvs) r.setAttribute('uv', new T3.BufferAttribute(uvs, 2));
      r.setIndex(new T3.BufferAttribute(idx, 1));
      f.geo = r;
      return true;
    };
    return f;
  }

  // L : labyrinthe de la simulation. Bâti par étapes courtes (la scène prépare ainsi les labyrinthes des
  // manches suivantes pendant qu'on joue, un peu à chaque image) : etape() fait la suivante et renvoie true
  // quand tout est fait ; resultat vaut alors { groupe, feux : [[x, y, z, taille]], lune, halos, P }.
  var MORCEAU = 4000;                                // sommets recopiés par étape de fusion
  D.chantierLab = function (L, nom) {
    var P = D.palette(nom), N = L.N, g = new T3.Group();
    var murs = [], objets = [], lum = [], halos = [], feux = [], lune = [], fMurs, fObj, fLum, fHalos;
    var idB = function (a, b) { return (b + N) * L.D + (a + N); };
    var a, b, i, w, s, cote, an, nx, nz, W = N + 9;
    var ch = { resultat: null }, etapes = [];
    // Murs fixes : un bloc par bord, entre ses deux coins ; piliers aux coins.
    etapes.push(function () {
      // Coins traversés par un mur mobile : pas de pilier (le mur mobile les couvre toujours).
      var coinMobile = {};
      for (w = 0; w < L.M; w++) { var o = w * 5; coinMobile[((L.mob[o] + L.mob[o + 2]) / 2) + ':' + ((L.mob[o + 1] + L.mob[o + 3]) / 2)] = 1; }
      var piliers = {};
      for (b = -N; b <= N; b++) for (a = -N; a <= N; a++) {
        if (!((a ^ b) & 1) || !L.m[idB(a, b)]) continue;
        var bord = a === -N || a === N || b === -N || b === N, h = bord ? HAUT_BORD : HAUT_MUR, vert = (a & 1) !== 0;
        var teinte = A.melange(0xffffff, 0xcab496, hash(a * 131 + b * 71 + 9) * 0.8);
        murs.push([vert ? blocG(0.44, h, 1.56, !vert, 0.28) : blocG(1.56, h, 0.44, !vert, 0.28), M(a, h / 2, b), teinte]);
        var c1 = vert ? [a, b - 1] : [a - 1, b], c2 = vert ? [a, b + 1] : [a + 1, b];
        [c1, c2].forEach(function (c) { var k = c[0] + ':' + c[1]; if (!coinMobile[k]) piliers[k] = Math.max(piliers[k] || 0, bord ? 2 : 1); });
      }
      Object.keys(piliers).forEach(function (k) {
        var p = k.split(':'), x = +p[0], z = +p[1], grand = piliers[k] === 2, hp = grand ? HAUT_BORD + 0.15 : HAUT_PILIER;
        murs.push([blocG(0.5, hp, 0.5, null, 0.32), M(x, hp / 2, z), 0xf4ead8]);
        // Une coupe de feu sur quelques piliers de l'intérieur, sinon un pyramidion.
        var ax = Math.abs(x), az = Math.abs(z);
        if (!grand && hash(Math.min(ax, az) * 37 + Math.max(ax, az) * 101 + N) < 0.16) {
          objets.push([cylG(0.27, 0.15, 0.16, 12), M(x, hp + 0.08, z), 0x6a5034]);
          objets.push([cylG(0.22, 0.22, 0.02, 12), M(x, hp + 0.16, z), 0x2a1408]);
          feux.push([x, hp + 0.14, z, 0.85]);
          halos.push([x, z, 3.0, 0xff9a40, 0.34]);
        } else murs.push([gardee('pyramidion', function () { return uvUni(new T3.ConeGeometry(0.37, 0.32, 4)); }), M(x, hp + 0.16, z, 0, PI / 4, 0), 0xfff2dc]);
      });
      return true;
    });
    // Colonnes des salles (base, fût à bandes peintes, chapiteau évasé et tailloir), rails des murs mobiles
    // (une rainure sombre au sol et deux filets de lumière sur tout leur chemin), torches sur la face intérieure
    // du grand mur, une case sur deux (lueur sur le mur et au sol).
    etapes.push(function () {
      for (i = 0; i < L.cols.length; i += 2) {
        var cx = L.cols[i], cz = L.cols[i + 1], CH = 2.3;
        objets.push([cylG(0.4, 0.42, 0.14, 14), M(cx, 0.07, cz), 0xd8c4a0]);
        objets.push([cylG(0.27, 0.3, CH, 14), M(cx, 0.14 + CH / 2, cz), 0xe8d6b4]);
        [0.5, 1.4, 2.05].forEach(function (y, j) { objets.push([cylG(0.31 - y * 0.012, 0.31 - y * 0.012, 0.09, 14), M(cx, y, cz), j === 1 ? 0x2f9c96 : 0xb4452f]); });
        objets.push([cylG(0.42, 0.27, 0.26, 14), M(cx, CH + 0.27, cz), 0xd8b47a]);
        objets.push([boiteG(0.86, 0.12, 0.86), M(cx, CH + 0.46, cz), 0xe0caa4]);
      }
      for (w = 0; w < L.M; w++) {
        var q = w * 5, px = (L.mob[q] + L.mob[q + 2]) / 2, pz = (L.mob[q + 1] + L.mob[q + 3]) / 2, long = !L.mv[w];
        objets.push([planG(long ? 4.44 : 0.5, long ? 0.5 : 4.44), M(px, 0.007, pz, -PI / 2, 0, 0), 0x3a2a1c]);
        for (s = -1; s <= 1; s += 2) lum.push([planG(long ? 4.4 : 0.035, long ? 0.035 : 4.4), M(px + (long ? 0 : s * 0.24), 0.009, pz + (long ? s * 0.24 : 0), -PI / 2, 0, 0), A.melange(0x000000, D.MECANISME, 0.55)]);
      }
      var hc = L.h;
      for (cote = 0; cote < 4; cote++) {
        an = cote * PI / 2; nx = Math.cos(an); nz = Math.sin(an);
        for (var u = -hc + 1; u <= hc - 1; u += 2) {
          var tx = -nz * u * 2, tz = nx * u * 2, x0 = nx * (N - 0.22), z0 = nz * (N - 0.22);
          objets.push([boiteG(0.1, 0.16, 0.12), M(x0 + tx - nx * 0.05, 1.05, z0 + tz - nz * 0.05, 0, -an, 0), 0x3a2c20]);
          objets.push([cylG(0.04, 0.035, 0.46, 6), M(x0 + tx - nx * 0.16, 1.2, z0 + tz - nz * 0.16, -nz * 0.45, 0, nx * 0.45), 0x6a4426]);
          objets.push([cylG(0.1, 0.05, 0.12, 8), M(x0 + tx - nx * 0.27, 1.43, z0 + tz - nz * 0.27), 0x4a3a2a]);
          feux.push([x0 + tx - nx * 0.27, 1.47, z0 + tz - nz * 0.27, 0.9]);
          halos.push([x0 + tx - nx * 1.0, z0 + tz - nz * 1.0, 3.4, 0xff9a40, 0.36]);
          halos.push([x0 + tx - nx * 0.005, z0 + tz - nz * 0.005, 2.2, 0xffa040, 0.3, an, 1.35]);
        }
      }
      return true;
    });
    // Grande salle : la pyramide vue de l'intérieur. Les parois montent en se resserrant (on ne les voit que
    // de l'intérieur : de la caméra, seule la paroi du fond apparaît derrière le labyrinthe). Sol de dalles
    // (labyrinthe et salle), joints sur les bords des cases.
    etapes.push(function () {
      var Hp = W * 1.05, wh = 3;
      var pos = [], nor = [], uvs = [], idx = [];
      for (cote = 0; cote < 4; cote++) {
        var pts = [[-W, 0, W], [W, 0, W], [-wh, Hp, wh], [wh, Hp, wh]].map(function (p) { var r = cote * PI / 2, c = Math.cos(r), sn = Math.sin(r); return [p[0] * c + p[2] * sn, p[1], -p[0] * sn + p[2] * c]; });
        var nr = [0, 0.3, -1], ln = Math.sqrt(1.09), r = cote * PI / 2, c0 = Math.cos(r), s0 = Math.sin(r);
        var n0 = [(nr[0] * c0 + nr[2] * s0) / ln, nr[1] / ln, (-nr[0] * s0 + nr[2] * c0) / ln], base = pos.length / 3, pente = Math.sqrt(Hp * Hp + (W - wh) * (W - wh)) / 6;
        [[0, 0], [2 * W / 6, 0], [(W - wh) / 6, pente], [(W + wh) / 6, pente]].forEach(function (uv, k) { pos.push(pts[k][0], pts[k][1], pts[k][2]); nor.push(n0[0], n0[1], n0[2]); uvs.push(uv[0], uv[1]); });
        idx.push(base + 1, base, base + 2, base + 1, base + 2, base + 3);
      }
      var geoP = new T3.BufferGeometry();
      geoP.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geoP.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3)); geoP.setAttribute('uv', new T3.Float32BufferAttribute(uvs, 2)); geoP.setIndex(idx);
      g.add(maille(geoP, new T3.MeshLambertMaterial({ map: textureParoi(), color: P.paroi, emissive: 0x2a1a10 })));
      var E = W + 60, sol = new T3.PlaneGeometry(2 * E, 2 * E), us = sol.attributes.uv, ps = sol.attributes.position;
      for (i = 0; i < us.count; i++) us.setXY(i, (ps.getX(i) + 1) / 8, (ps.getY(i) + 1) / 8);
      var mSol = maille(sol, new T3.MeshLambertMaterial({ map: textureSol(), color: P.sol }));
      mSol.rotation.x = -PI / 2; mSol.receiveShadow = true; g.add(mSol);
      return true;
    });
    // Braseros aux quatre coins de la salle, obélisques et statues de chats le long des côtés, jarres, dunes ;
    // puits de lune : un rayon de lune tombe sur la dalle du centre, ailleurs deux rayons dans la salle.
    etapes.push(function () {
      for (cote = 0; cote < 4; cote++) {
        an = cote * PI / 2; nx = Math.cos(an); nz = Math.sin(an);
        var bx = (nx - nz) * (N + 4.2), bz = (nz + nx) * (N + 4.2);
        for (i = 0; i < 3; i++) { var al = i * 2.1; objets.push([cylG(0.05, 0.05, 1.3, 6), M(bx + Math.cos(al) * 0.3, 0.62, bz + Math.sin(al) * 0.3, Math.sin(al) * 0.25, 0, -Math.cos(al) * 0.25), 0x3a2a1e]); }
        objets.push([cylG(0.7, 0.32, 0.42, 14), M(bx, 1.35, bz), 0x8a6a3c]);
        objets.push([cylG(0.62, 0.62, 0.04, 14), M(bx, 1.55, bz), 0x2a1006]);
        feux.push([bx, 1.5, bz, 2.6]);
        halos.push([bx, bz, 8, 0xff8a30, 0.45]);
        // Statue de chat assis (formes simples, sans visage), tournée vers le labyrinthe.
        var sx = nx * (N + 4.6), sz = nz * (N + 4.6), rs = -an - PI / 2, k1 = Math.cos(an), k2 = Math.sin(an);
        objets.push([boiteG(1.3, 0.55, 1.7), M(sx, 0.275, sz, 0, rs, 0), 0xb89c74]);
        objets.push([sphereG(0.6, 14, 10), M(sx + k1 * 0.15, 1.15, sz + k2 * 0.15, 0, 0, 0, 0.85, 1.05, 0.85), 0x3c3430]);
        objets.push([cylG(0.2, 0.22, 0.75, 10), M(sx - k1 * 0.28, 0.9, sz - k2 * 0.28), 0x3c3430]);
        objets.push([sphereG(0.33, 14, 10), M(sx - k1 * 0.12, 2.05, sz - k2 * 0.12), 0x3c3430]);
        for (s = -1; s <= 1; s += 2) objets.push([coneG(0.12, 0.3, 4), M(sx - k1 * 0.12 + k2 * s * 0.18, 2.38, sz - k2 * 0.12 - k1 * s * 0.18), 0x3c3430]);
        objets.push([cylG(0.36, 0.36, 0.08, 14), M(sx - k1 * 0.12, 1.72, sz - k2 * 0.12), 0xe8b84a]);
        objets.push([toreG(0.55, 0.08, 6, 14, PI), M(sx + k1 * 0.3, 0.6, sz + k2 * 0.3, -PI / 2, 0, -an), 0x3c3430]);
        // Deux obélisques de part et d'autre de la statue.
        for (s = -1; s <= 1; s += 2) {
          var ox = sx - nz * s * 4.2, oz = sz + nx * s * 4.2;
          objets.push([boiteG(1.1, 0.45, 1.1), M(ox, 0.225, oz), 0xa88e6a]);
          objets.push([cylG(0.3, 0.45, 5.4, 4), M(ox, 3.15, oz, 0, PI / 4, 0), 0xd8c09a]);
          objets.push([coneG(0.33, 0.6, 4), M(ox, 6.15, oz, 0, PI / 4, 0), 0xffd27a]);
        }
      }
      for (i = 0; i < 16; i++) {
        var ha = hash(i * 13 + N), cote2 = i % 4, an2 = cote2 * PI / 2, d2 = N + 1.6 + hash(i * 7 + 3) * 5.5, t2 = (ha - 0.5) * 2 * (N + 2);
        if (Math.abs(t2) < 1.4 || Math.abs(Math.abs(t2) - 4.2) < 1.0) t2 += 2;
        var jx = Math.cos(an2) * d2 - Math.sin(an2) * t2, jz = Math.sin(an2) * d2 + Math.cos(an2) * t2, js = 0.7 + hash(i * 5) * 0.6;
        if (i % 3) {
          objets.push([sphereG(0.35, 12, 8), M(jx, 0.38 * js, jz, 0, 0, 0, js, js * 1.2, js), 0xb4643a]);
          objets.push([cylG(0.14 * js, 0.2 * js, 0.3 * js, 10), M(jx, 0.86 * js, jz), 0xa05634]);
          objets.push([toreG(0.15 * js, 0.04 * js, 6, 12), M(jx, 1.0 * js, jz, PI / 2, 0, 0), 0x8a4a2c]);
          objets.push([cylG(0.355 * js, 0.355 * js, 0.07 * js, 12), M(jx, 0.5 * js, jz), 0x2f9c96]);
        } else objets.push([sphereG(1.6, 12, 6), M(jx, 0, jz, 0, ha * 6, 0, 1.4 * js, 0.22, js), 0xa8875c]);
      }
      var rais = P.lune ? [[0, 0, 2.4, 0.3]] : [[-(N + 3), N + 5, 1.6, 0.16], [N + 5, -(N + 3), 1.6, 0.16]];
      rais.forEach(function (r) {
        var geo = cyl(r[2], r[2] * 0.7, 30, 20, true), p = geo.attributes.position, col = [];
        for (i = 0; i < p.count; i++) { var f = (p.getY(i) + 15) / 30; col.push(0.25 + 0.75 * f, 0.3 + 0.7 * f, 0.4 + 0.6 * f); }
        geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
        var m = maille(geo, additif(0x8fa6ff, { vertexColors: true, opacity: r[3], side: T3.DoubleSide }), r[0], 15, r[1]);
        g.add(m); lune.push(m);
        halos.push([r[0], r[1], r[2] * 2.6, 0x9fb4ff, r[3] * 1.8]);
      });
      // Fusions : les blocs à frises (une image), les objets (teintes des sommets), les filets lumineux, les lueurs.
      fMurs = fusionPas(murs, true); fObj = fusionPas(objets, false); fLum = lum.length ? fusionPas(lum, false) : null;
      fHalos = fusionPas(halos.map(function (r) {
        var m = r[5] === undefined ? M(r[0], 0.012, r[1], -PI / 2, 0, 0, r[2], r[2], 1) : M(r[0], r[6], r[1], 0, -r[5] - PI / 2, 0, r[2], r[2], 1);
        return [planG(1, 1), m, A.melange(0x000000, r[3], r[4])];
      }), true);
      return true;
    });
    etapes.push(function () { return fMurs.pas(MORCEAU); });
    etapes.push(function () { return fObj.pas(MORCEAU); });
    etapes.push(function () { return (!fLum || fLum.pas(MORCEAU)) && fHalos.pas(MORCEAU); });
    etapes.push(function () {
      var mMurs = maille(fMurs.geo, A.matiere(P.mur, { map: textureMur(), vertexColors: true, bord: 0.3, teinteBord: 0xffd8a0 }));
      mMurs.castShadow = A.qualite > 1; mMurs.receiveShadow = true; g.add(mMurs);
      var mObj = maille(fObj.geo, A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0xffd8a0 }));
      mObj.castShadow = A.qualite > 1; mObj.receiveShadow = true; g.add(mObj);
      if (fLum) g.add(maille(fLum.geo, new T3.MeshBasicMaterial({ vertexColors: true })));
      var mHalos = maille(fHalos.geo, additif(0xffffff, { map: A.halo(), vertexColors: true }));
      g.add(mHalos);
      ch.resultat = { groupe: g, feux: feux, lune: lune, halos: mHalos, P: P };
      return true;
    });
    var n = 0;
    ch.etape = function () { if (n < etapes.length && etapes[n]()) n++; return n >= etapes.length; };
    return ch;
  };
  // Tout d'un coup (menus, affiche, ou manche dont le labyrinthe n'est pas encore prêt).
  D.labyrinthe = function (L, nom) { var c = D.chantierLab(L, nom); while (!c.etape()) { /* étape suivante */ } return c.resultat; };
})();
