/*
 * 18-decor (Faux Pas en Direct) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - candidat()  : un candidat de dessin animé (grosse tête ronde, yeux en points, combinaison à la couleur
 *                  de son équipe, coiffe selon sa tenue), articulé pour sauter, tomber et fêter ;
 *  - ecran()     : l'écran géant, un tambour à huit faces suspendu au-dessus du plateau ; chaque face montre
 *                  la flèche du moment (flèche normale ou flèche piège) et une rangée de pastilles ;
 *  - salle()     : les gradins et leur public, le mur de lumières du fond, la ceinture de projecteurs ;
 *  - plateau()   : le sol d'un plateau (un dessin par carte), les estrades en croix des candidats et le
 *                  décor propre à la carte (fontaines, toits de la ville, rideaux, boule à facettes, lasers…) ;
 *  - textures    : dalles (avec la flèche de leur sens), trou de la trappe, flèches de l'écran, faisceaux.
 * Repère : 1 = un mètre ; x et z au sol, y vers le haut ; le dessus des estrades est à y = HAUT_ESTRADE.
 * Aucune lettre ni aucun chiffre dessinés : flèches, ronds, étoiles et motifs seulement.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  var HAUT_ESTRADE = D.HAUT_ESTRADE = 0.6;          // dessus des dalles
  var PAS_DALLE = D.PAS_DALLE = 1.12;               // d'une dalle à sa voisine
  var DALLE = D.DALLE = 1.02;                       // côté d'une dalle
  var ECRAN = D.ECRAN = { a: 2.15, y: 4.45, h: 2.1 };   // tambour : apothème, hauteur du centre, hauteur d'une face
  ECRAN.l = 2 * ECRAN.a * Math.tan(PI / 8);
  // Rayon du cercle des candidats selon le nombre de places (2, 4 ou 8).
  D.rayon = function (np8) { return np8 <= 4 ? 5.3 : 6.7; };

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function pose(B, m) { return B.clone().multiply(m); }
  var BOITE = new T3.BoxGeometry(1, 1, 1), RONDE = new T3.SphereGeometry(1, 16, 12), CYL = new T3.CylinderGeometry(1, 1, 1, 16);
  var CYL6 = new T3.CylinderGeometry(1, 1, 1, 6), CYL8 = new T3.CylinderGeometry(1, 1, 1, 8, 1);
  D.BOITE = BOITE; D.RONDE = RONDE; D.CYL = CYL;
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  function mel(a, b, f) { return A.melange(a, b, f); }
  // Petites lueurs rondes (lampes, ampoules) : un seul nuage de points.
  function lueurs(pts, taille) {
    var pos = [], col = [], c = new T3.Color();
    pts.forEach(function (p) { pos.push(p[0], p[1], p[2]); c.setHex(p[3]); col.push(c.r, c.g, c.b); });
    var geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    var m = new T3.Points(geo, new T3.PointsMaterial({ map: A.halo(), size: taille, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    m.frustumCulled = false; m.renderOrder = 4;
    return m;
  }
  D.lueurs = lueurs;
  var gardees = {};
  function garde(cle, fab) { return gardees[cle] || (gardees[cle] = fab()); }

  // Couleurs de chaque plateau : lumière principale, seconde lumière, sol, lampes chaudes, ciel.
  var PALETTES = {
    plateau: [0x6f7bff, 0xff5fd2, 0x24204a, 0xfff0c2, 0x1a1050],
    etoile: [0xffc844, 0xff4fa3, 0x2a1d3d, 0xfff2b0, 0x2a0f3e],
    damier: [0x37e1ff, 0xff8a3d, 0x1d2240, 0xffffff, 0x0f1840],
    fontaines: [0x3cc8ff, 0x7dffd6, 0x14304a, 0xe6fbff, 0x07264a],
    toits: [0xff9a3c, 0x5fa8ff, 0x2a2438, 0xffd58a, 0x1c2a5c],
    cabaret: [0xffb43c, 0xff3b4e, 0x3a1622, 0xffe2a0, 0x2a0a18],
    facettes: [0xff7ad9, 0xb8c6ff, 0x2b1d40, 0xffffff, 0x220a3a],
    lasers: [0x4dff7a, 0xff3bd4, 0x161a2c, 0xd8ffe0, 0x0a0f24],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.plateau; };

  // --- Textures ---------------------------------------------------------------------------------------
  function arrondi(c, x, y, l, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + l - r, y); c.quadraticCurveTo(x + l, y, x + l, y + r); c.lineTo(x + l, y + h - r);
    c.quadraticCurveTo(x + l, y + h, x + l - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  // Contour d'une flèche vers le haut, dans un carré de côté n (tête large, tige épaisse).
  function cheminFleche(c, n, f) {
    f = f || 1;
    var cx = n / 2, h0 = n * 0.12, tete = n * 0.5, l = n * 0.4 * f, t = n * 0.17 * f;
    c.beginPath();
    c.moveTo(cx, h0); c.lineTo(cx + l, tete); c.lineTo(cx + t, tete); c.lineTo(cx + t, n - h0); c.lineTo(cx - t, n - h0); c.lineTo(cx - t, tete); c.lineTo(cx - l, tete);
    c.closePath();
  }
  // Même flèche, bords en dents de scie (la flèche piège : sa forme se reconnaît même sans les couleurs).
  function cheminPiege(c, n) {
    var cx = n / 2, h0 = n * 0.1, tete = n * 0.5, l = n * 0.43, t = n * 0.18, d = n * 0.045, pts = [], i;
    function seg(x0, y0, x1, y1, k) {
      var nx = -(y1 - y0), ny = x1 - x0, L = Math.sqrt(nx * nx + ny * ny) || 1; nx /= L; ny /= L;
      for (i = 0; i < k; i++) {
        var a = i / k, b = (i + 0.5) / k;
        pts.push([x0 + (x1 - x0) * a, y0 + (y1 - y0) * a]);
        pts.push([x0 + (x1 - x0) * b + nx * d, y0 + (y1 - y0) * b + ny * d]);
      }
    }
    seg(cx, h0, cx + l, tete, 5); seg(cx + l, tete, cx + t, tete, 2); seg(cx + t, tete, cx + t, n - h0, 4);
    seg(cx + t, n - h0, cx - t, n - h0, 2); seg(cx - t, n - h0, cx - t, tete, 4); seg(cx - t, tete, cx - l, tete, 2); seg(cx - l, tete, cx, h0, 5);
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
  }
  D.cheminFleche = cheminFleche; D.cheminPiege = cheminPiege;
  // Flèche normale de l'écran : blanche, cœur bleu-vert, halo.
  D.texFleche = function () {
    return garde('fleche', function () {
      return A.toile(256, function (c, n) {
        var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
        g.addColorStop(0, 'rgba(90,240,255,0.55)'); g.addColorStop(1, 'rgba(90,240,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, n, n);
        c.shadowColor = '#5ef0ff'; c.shadowBlur = 22;
        cheminFleche(c, n); c.fillStyle = '#e9feff'; c.fill();
        c.shadowBlur = 0;
        c.lineWidth = n * 0.035; c.strokeStyle = '#33d9ff'; c.stroke();
        cheminFleche(c, n, 0.55); c.fillStyle = '#ffffff'; c.fill();
      });
    });
  };
  // Flèche piège : rouge et jaune à rayures obliques, bord en dents de scie cerné de noir, halo rouge.
  D.texPiege = function () {
    return garde('piege', function () {
      return A.toile(256, function (c, n) {
        var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
        g.addColorStop(0, 'rgba(255,60,40,0.7)'); g.addColorStop(1, 'rgba(255,60,40,0)');
        c.fillStyle = g; c.fillRect(0, 0, n, n);
        c.save(); cheminPiege(c, n); c.clip();
        c.fillStyle = '#ff2a2a'; c.fillRect(0, 0, n, n);
        c.fillStyle = '#ffd400';
        for (var x = -n; x < n * 2; x += n * 0.16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + n * 0.08, 0); c.lineTo(x + n * 0.08 - n, n); c.lineTo(x - n, n); c.closePath(); c.fill(); }
        c.restore();
        cheminPiege(c, n); c.lineWidth = n * 0.04; c.strokeStyle = '#1a0606'; c.stroke();
        c.lineWidth = n * 0.014; c.strokeStyle = '#fff2c0'; c.stroke();
      });
    });
  };
  // Dalle (vue du dessus, sa flèche vers le haut de l'image) : verre sombre, cadre lumineux, flèche ou rond.
  D.texDalle = function (avecFleche) {
    return garde('dalle' + (avecFleche ? 1 : 0), function () {
      return A.toile(128, function (c, n) {
        c.fillStyle = '#05060c'; c.fillRect(0, 0, n, n);
        var g = c.createLinearGradient(0, 0, n, n); g.addColorStop(0, '#3a3f5c'); g.addColorStop(1, '#1a1c2c');
        arrondi(c, 5, 5, n - 10, n - 10, 12); c.fillStyle = g; c.fill();
        c.lineWidth = 7; c.strokeStyle = '#ffffff'; c.stroke();
        arrondi(c, 15, 15, n - 30, n - 30, 8); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
        c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(n / 2 - 1, 8, 2, n - 16);       // joint des deux battants
        if (avecFleche) {
          c.save(); c.translate(n * 0.18, n * 0.16); c.scale(0.64, 0.64); cheminFleche(c, n); c.restore();
          c.fillStyle = '#ffffff'; c.fill();
        } else { c.beginPath(); c.arc(n / 2, n / 2, n * 0.1, 0, PI * 2); c.fillStyle = '#ffffff'; c.fill(); }
      });
    });
  };
  // Trou sous une trappe ouverte : noir au fond, parois qui s'enfoncent, lueur rouge au bord.
  D.texTrou = function () {
    return garde('trou', function () {
      return A.toile(128, function (c, n) {
        c.fillStyle = '#ff3a2a'; c.fillRect(0, 0, n, n);
        for (var i = 0; i < 9; i++) {
          var m = 4 + i * 6, v = Math.round(110 * (1 - i / 8));
          c.fillStyle = 'rgb(' + v + ',' + Math.round(v * 0.18) + ',' + Math.round(v * 0.22) + ')'; c.fillRect(m, m, n - 2 * m, n - 2 * m);
        }
        c.fillStyle = '#000'; c.fillRect(56, 56, n - 112, n - 112);
      });
    });
  };
  // Faisceau de projecteur : clair près de la lampe (haut de l'image), qui s'efface vers le sol.
  D.texFaisceau = function () {
    return garde('faisceau', function () {
      return A.toile(64, function (c, n) {
        var g = c.createLinearGradient(0, 0, 0, n);
        g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,.04)');
        c.fillStyle = g; c.fillRect(0, 0, n, n);
      });
    });
  };
  // Écran du mur de la salle : un soleil de rayons qui part du centre, grille de diodes (teint par le plateau).
  var coulD = new T3.Color();
  D.texPanneau = function () {
    return garde('panneau', function () {
      return A.toile(128, function (c, n) {
        c.fillStyle = '#16162a'; c.fillRect(0, 0, n, n);
        c.save(); c.translate(n / 2, n / 2);
        for (var i = 0; i < 16; i++) { c.rotate(PI / 8); c.fillStyle = i & 1 ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(n, -n * 0.2); c.lineTo(n, n * 0.2); c.closePath(); c.fill(); }
        c.restore();
        var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n * 0.5); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g; c.fillRect(0, 0, n, n);
        c.fillStyle = 'rgba(0,0,0,.35)';
        for (var k = 0; k < n; k += 4) { c.fillRect(k, 0, 1, n); c.fillRect(0, k, n, 1); }
        c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 4; c.strokeRect(2, 2, n - 4, n - 4);
      });
    });
  };
  // Fond d'une face de l'écran : grille de diodes et vignette.
  D.texFond = function () {
    return garde('fond', function () {
      return A.toile(128, function (c, n) {
        var g = c.createRadialGradient(n / 2, n * 0.45, 0, n / 2, n / 2, n * 0.72);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#6c6c88');
        c.fillStyle = g; c.fillRect(0, 0, n, n);
        c.fillStyle = 'rgba(0,0,0,.28)';
        for (var i = 0; i < n; i += 4) { c.fillRect(i, 0, 1, n); c.fillRect(0, i, n, 1); }
      });
    });
  };

  // --- Candidat --------------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      corps: A.fusion([
        [CYL, M(0, 0.62, 0, 0, 0, 0, 0.27, 0.5, 0.25), 0xffffff],
        [RONDE, M(0, 0.4, 0, 0, 0, 0, 0.3, 0.2, 0.28), 0xffffff],
        [RONDE, M(0, 0.86, 0, 0, 0, 0, 0.28, 0.14, 0.26), 0xffffff],
        [new T3.TorusGeometry(0.27, 0.045, 6, 18), M(0, 0.5, 0, PI / 2, 0, 0), 0x22202c],           // ceinture
        [BOITE, M(0, 0.5, 0.27, 0, 0, 0, 0.1, 0.07, 0.03), 0xffd84a],                                  // boucle
        [BOITE, M(0, 0.7, 0.24, 0, 0, 0, 0.06, 0.32, 0.03), 0xffffff],                                  // fermeture
        [new T3.TorusGeometry(0.15, 0.04, 6, 14), M(0, 0.95, 0, PI / 2, 0, 0), 0xffffff],              // col
      ]),
      tete: A.fusion([
        [RONDE, M(0, 0, 0, 0, 0, 0, 0.33, 0.31, 0.31), 0xffffff],
        [RONDE, M(-0.315, 0, 0, 0, 0, 0, 0.06, 0.09, 0.07), 0xffffff],
        [RONDE, M(0.315, 0, 0, 0, 0, 0, 0.06, 0.09, 0.07), 0xffffff],
      ]),
      yeux: A.fusion([
        [RONDE, M(-0.11, 0.04, 0.28, 0, 0, 0, 0.055, 0.075, 0.04), 0x1a1424],
        [RONDE, M(0.11, 0.04, 0.28, 0, 0, 0, 0.055, 0.075, 0.04), 0x1a1424],
        [RONDE, M(-0.095, 0.07, 0.315, 0, 0, 0, 0.018, 0.022, 0.01), 0xffffff],
        [RONDE, M(0.125, 0.07, 0.315, 0, 0, 0, 0.018, 0.022, 0.01), 0xffffff],
        [RONDE, M(-0.2, -0.07, 0.24, 0, 0, 0, 0.06, 0.035, 0.03), 0xff8aa8],
        [RONDE, M(0.2, -0.07, 0.24, 0, 0, 0, 0.06, 0.035, 0.03), 0xff8aa8],
        [new T3.TorusGeometry(0.07, 0.016, 5, 10, PI), M(0, -0.08, 0.29, PI, 0, 0), 0x5a1a2a],    // sourire
      ]),
      bras: A.fusion([[CYL, M(0, -0.2, 0, 0, 0, 0, 0.065, 0.4, 0.065), 0xffffff]]),
      gant: A.fusion([[RONDE, M(0, -0.43, 0, 0, 0, 0, 0.09, 0.09, 0.09), 0xffffff]]),
      jambe: A.fusion([[CYL, M(0, -0.16, 0, 0, 0, 0, 0.085, 0.32, 0.085), 0xffffff]]),
      chaussure: A.fusion([[RONDE, M(0, -0.34, 0.05, 0, 0, 0, 0.12, 0.08, 0.17), 0xffffff]]),
      coiffes: [
        A.fusion([[RONDE, M(0, 0.27, -0.02, 0.3, 0, 0, 0.16, 0.12, 0.1), 0xffffff], [RONDE, M(0.08, 0.3, 0.05, 0, 0, 0.4, 0.1, 0.08, 0.07), 0xffffff]]),       // mèche
        A.fusion([[CYL, M(0, 0.25, 0, 0, 0, 0, 0.29, 0.09, 0.29), 0xffffff], [BOITE, M(0, 0.22, 0.3, 0.15, 0, 0, 0.36, 0.03, 0.2), 0xffffff]]),                    // casquette
        A.fusion([[CYL6, M(0, 0.4, 0, 0, 0, 0, 0.018, 0.22, 0.018), 0xdddddd], [RONDE, M(0, 0.54, 0, 0, 0, 0, 0.075, 0.075, 0.075), 0xffffff]]),                   // antenne
        A.fusion([[RONDE, M(-0.11, 0.3, 0, 0, 0, 0.6, 0.12, 0.08, 0.06), 0xffffff], [RONDE, M(0.11, 0.3, 0, 0, 0, -0.6, 0.12, 0.08, 0.06), 0xffffff],
          [RONDE, M(0, 0.3, 0, 0, 0, 0, 0.05, 0.05, 0.05), 0xffffff]]),                                                                                          // nœud
      ],
      micro: A.fusion([[new T3.TorusGeometry(0.33, 0.018, 4, 16, PI), M(0, 0.06, 0, 0, 0, 0), 0x2a2a34],
        [CYL6, M(-0.25, -0.12, 0.14, 0.9, 0.5, 0, 0.012, 0.22, 0.012), 0x2a2a34], [RONDE, M(-0.17, -0.2, 0.26, 0, 0, 0, 0.035, 0.035, 0.035), 0x2a2a34]]),
    };
  }
  // Teintes des têtes : personnages inventés (pas de visage humain réaliste) ; coiffes et chaussures.
  var PEAUX = [0xffd2b8, 0xb9e6ff, 0xd8c4ff, 0xbff2c8, 0xffe6a0, 0xffc6dc, 0xc4b097, 0xa8ecec];
  var COIFFES = [0x2a2032, 0xffffff, 0xffd84a, 0xff6fa8, 0x6a3cff, 0x2bd1ff, 0xff8a2a, 0x7a4a2a];
  D.candidat = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), saut = new T3.Group(), corpsG = new T3.Group();
    g.add(dir); dir.add(saut); saut.add(corpsG);
    corpsG.position.y = 0.36;
    var tenue = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.45 });
    var peau = A.matiere(0xffd2b8, { vertexColors: true, bord: 0.35, teinteBord: 0xfff0e0 });
    var detail = A.matiere(0xffffff, { vertexColors: true, bord: 0.2 });
    var coiffe = A.matiere(0x2a2032, { vertexColors: true, bord: 0.4 });
    var blanc = A.matiere(0xffffff, { bord: 0.3 });
    function piece(parent, geo, mat, ombre) { var m = new T3.Mesh(geo, mat); m.castShadow = !!ombre; parent.add(m); return m; }
    piece(corpsG, formes.corps, tenue, true);
    var tete = new T3.Group(); tete.position.y = 1.27; corpsG.add(tete);
    piece(tete, formes.tete, peau, true); piece(tete, formes.yeux, detail); piece(tete, formes.micro, detail);
    var coiffes = formes.coiffes.map(function (f) { var m = piece(tete, f, coiffe, true); m.visible = false; return m; });
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.88, 0); corpsG.add(m);
      piece(m, formes.bras, tenue, true); piece(m, formes.gant, blanc);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.36, 0); corpsG.add(m);
      piece(m, formes.jambe, tenue, true); piece(m, formes.chaussure, coiffe);
      return m;
    }
    var brasG = bras(-0.31), brasD = bras(0.31), jambeG = jambe(-0.12), jambeD = jambe(0.12);
    var ombre = maille(new T3.CircleGeometry(0.36, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    g.visible = false;
    return { g: g, dir: dir, saut: saut, corps: corpsG, tete: tete, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD, coiffes: coiffes,
      tenue: tenue, peau: peau, coiffe: coiffe, ombre: ombre, couleur: -1, st: -1 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) { p.couleur = couleur; p.tenue.color.setHex(couleur); }
    if (p.st !== st) {
      p.st = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.peau.color.setHex(PEAUX[(st >> 2) & 7]);
      p.coiffe.color.setHex(COIFFES[(st >> 3) & 7]);
    }
  };

  // --- Écran géant : tambour à huit faces ---------------------------------------------------------------
  // Face f : centre à l'apothème dans la direction de l'angle f × 45°, tournée vers l'extérieur. Repère de
  // la face : x vers la droite de qui la regarde, y vers le haut. Les flèches et pastilles des huit faces
  // sont des formes répétées (InstancedMesh) : on les place à chaque image sans rien créer.
  var NPIP = D.NPIP = 20;
  D.ecran = function () {
    var g = new T3.Group(), a = ECRAN.a, h = ECRAN.h, l = ECRAN.l, y = ECRAN.y, L = [], lum = [], lampes = [], i;
    var demiCadre = h / 2 + 0.22;
    // Corps : prisme à huit pans, sombre, bordé de lumière en haut et en bas ; câbles vers le plafond.
    L.push([new T3.CylinderGeometry(a / Math.cos(PI / 8) + 0.05, a / Math.cos(PI / 8) + 0.05, h + 0.44, 8, 1), M(0, y, 0, 0, PI / 8, 0), 0x1b1a2a]);
    L.push([new T3.CylinderGeometry(a * 0.7, a / Math.cos(PI / 8) + 0.1, 0.5, 8, 1), M(0, y + demiCadre + 0.25, 0, 0, PI / 8, 0), 0x2a2840]);
    L.push([new T3.CylinderGeometry(a / Math.cos(PI / 8) + 0.1, a * 0.6, 0.6, 8, 1), M(0, y - demiCadre - 0.3, 0, 0, PI / 8, 0), 0x2a2840]);
    L.push([CYL8, M(0, y - demiCadre - 0.75, 0, 0, 0, 0, 0.55, 0.4, 0.55), 0x3a3858]);
    for (i = 0; i < 4; i++) {
      var ac = i * PI / 2 + PI / 4;
      L.push([CYL6, M(Math.cos(ac) * a * 0.62, y + demiCadre + 4, Math.sin(ac) * a * 0.62, 0, 0, 0, 0.04, 8, 0.04), 0x55536c]);
    }
    lum.push([new T3.TorusGeometry(a / Math.cos(PI / 8) + 0.1, 0.05, 6, 8), M(0, y + demiCadre, 0, PI / 2, 0, PI / 8), 0xffffff]);
    lum.push([new T3.TorusGeometry(a / Math.cos(PI / 8) + 0.1, 0.05, 6, 8), M(0, y - demiCadre, 0, PI / 2, 0, PI / 8), 0xffffff]);
    for (i = 0; i < 8; i++) {
      var af = i * PI / 4, ux = Math.cos(af), uz = Math.sin(af);
      for (var k = 0; k < 9; k++) {
        var xx = (k - 4) / 4 * (l / 2 - 0.08);
        lampes.push([ux * (a + 0.1) - uz * xx, y + demiCadre, uz * (a + 0.1) + ux * xx, k & 1 ? 0xffe9a8 : 0xffffff]);
        lampes.push([ux * (a + 0.1) - uz * xx, y - demiCadre, uz * (a + 0.1) + ux * xx, k & 1 ? 0xffffff : 0xffe9a8]);
      }
    }
    var corps = maille(A.fusion(L), A.matiere(0xffffff, { vertexColors: true, flatShading: true, bord: 0.25, teinteBord: 0xb9c6ff }));
    g.add(corps);
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    g.add(lueurs(lampes, 0.5));
    // Faces : fond (couleur par face), flèches normales et pièges, pastilles.
    var fond = new T3.InstancedMesh(new T3.PlaneGeometry(l - 0.06, h), new T3.MeshBasicMaterial({ map: D.texFond() }), 8);
    var fleches = new T3.InstancedMesh(new T3.PlaneGeometry(1, 1), new T3.MeshBasicMaterial({ map: D.texFleche(), transparent: true, depthWrite: false }), 8);
    var pieges = new T3.InstancedMesh(new T3.PlaneGeometry(1, 1), new T3.MeshBasicMaterial({ map: D.texPiege(), transparent: true, depthWrite: false }), 8);
    var pips = new T3.InstancedMesh(new T3.CircleGeometry(0.5, 16), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), 8 * NPIP);
    var pipFond = new T3.InstancedMesh(new T3.CircleGeometry(0.62, 16), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }), 8 * NPIP);
    [fond, fleches, pieges, pips, pipFond].forEach(function (m, j) { m.frustumCulled = false; m.renderOrder = 6 + j; g.add(m); });
    fleches.renderOrder = 9; pieges.renderOrder = 9; pipFond.renderOrder = 7; pips.renderOrder = 8;
    var faces = [], o = new T3.Object3D();
    for (i = 0; i < 8; i++) {
      var an = i * PI / 4, f = new T3.Object3D();
      f.position.set(Math.cos(an) * (a + 0.02), y, Math.sin(an) * (a + 0.02));
      f.rotation.y = Math.atan2(Math.cos(an), Math.sin(an));
      f.updateMatrixWorld(true);
      faces.push(f);
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix();
      fond.setMatrixAt(i, f.matrixWorld.clone().multiply(o.matrix));
      fond.setColorAt(i, new T3.Color(0x2a3060));
    }
    return { g: g, faces: faces, fond: fond, fleches: fleches, pieges: pieges, pips: pips, pipFond: pipFond };
  };

  // --- Salle : gradins, public, mur de lumières, projecteurs ------------------------------------------------
  D.spectateur = function () {
    var corps = A.fusion([
      [RONDE, M(0, 0.56, 0, 0, 0, 0, 0.17, 0.16, 0.16), 0xffd6c0],
      [RONDE, M(-0.06, 0.58, 0.14, 0, 0, 0, 0.025, 0.035, 0.02), 0x1a1424],
      [RONDE, M(0.06, 0.58, 0.14, 0, 0, 0, 0.025, 0.035, 0.02), 0x1a1424],
      [RONDE, M(0, 0.7, -0.02, 0, 0, 0, 0.15, 0.07, 0.14), 0x3a2a30],
    ]);
    var habit = A.fusion([
      [CYL6, M(0, 0.24, 0, 0, 0, 0, 0.17, 0.34, 0.15), 0xffffff],
      [BOITE, M(-0.22, 0.5, 0, 0, 0, 0.5, 0.06, 0.26, 0.06), 0xffffff],
      [BOITE, M(0.22, 0.5, 0, 0, 0, -0.5, 0.06, 0.26, 0.06), 0xffffff],
      [RONDE, M(-0.29, 0.64, 0, 0, 0, 0, 0.055, 0.055, 0.055), 0xffe0c8],
      [RONDE, M(0.29, 0.64, 0, 0, 0, 0, 0.055, 0.055, 0.055), 0xffe0c8],
    ]);
    return { corps: corps, habit: habit };
  };
  var R_GRADINS = D.R_GRADINS = 10.8;
  D.salle = function () {
    var g = new T3.Group(), L = [], lum = [], pan = [], lampes = [], places = [], i, k;
    var PANNEAU = new T3.PlaneGeometry(2.2, 2.6);
    var rangs = 6, parTour = A.qualite > 1 ? 64 : A.qualite > 0 ? 48 : 36, Rg = R_GRADINS;
    // Gradins : marches en anneau (un côté de 64 pans), rampes lumineuses au bord de chaque marche.
    for (k = 0; k < rangs; k++) {
      var r0 = Rg + k * 1.15, hk = 0.45 + k * 0.62;
      L.push([new T3.CylinderGeometry(r0 + 1.15, r0 + 1.15, hk, 64, 1, true), M(0, hk / 2, 0), mel(0x2a2c44, 0x3a3456, k / rangs)]);
      L.push([new T3.RingGeometry(r0, r0 + 1.15, 64, 1), M(0, hk, 0, -PI / 2, 0, 0), mel(0x34365a, 0x433a66, k / rangs)]);
      L.push([new T3.CylinderGeometry(r0, r0, hk, 64, 1, true), M(0, hk / 2, 0), 0x1c1d30]);
      lum.push([new T3.TorusGeometry(r0 + 0.02, 0.025, 4, 96), M(0, hk + 0.01, 0, PI / 2, 0, 0), 0xffffff]);
      for (var q = 0; q < parTour; q++) {
        if (hash(k * 97 + q * 13) < 0.12) continue;
        var aq = (q + (k & 1) * 0.5) / parTour * PI * 2, rq = r0 + 0.55;
        places.push({ x: Math.cos(aq) * rq, y: hk, z: Math.sin(aq) * rq, cap: Math.atan2(-Math.cos(aq), -Math.sin(aq)), couleur: 0xffffff,
          taille: 1.05 + hash(k * 7 + q * 3) * 0.3 });
      }
    }
    var Rm = Rg + rangs * 1.15 + 0.4, Hm = 9.5;
    // Mur du fond : panneaux de diodes, une rangée de lampes en haut ; plafond sombre, ceinture de projecteurs.
    L.push([new T3.CylinderGeometry(Rm, Rm, Hm, 64, 1, true), M(0, Hm / 2, 0), 0x15152a]);
    for (i = 0; i < 32; i++) {
      var ap = (i + 0.5) / 32 * PI * 2, cx = Math.cos(ap) * (Rm - 0.05), cz = Math.sin(ap) * (Rm - 0.05);
      pan.push([PANNEAU, M(cx * 0.99, 6.6, cz * 0.99, 0, Math.atan2(-cx, -cz), 0), 0xffffff]);
      lampes.push([cx * 0.99, Hm - 0.5, cz * 0.99, i & 1 ? 0xfff0c2 : 0xffffff]);
    }
    var Rp = 9.2, Hp = 10.5;
    lum.push([new T3.TorusGeometry(Rp, 0.08, 6, 64), M(0, Hp, 0, PI / 2, 0, 0), 0x8a8aa8]);
    L.push([new T3.TorusGeometry(Rp, 0.16, 6, 64), M(0, Hp + 0.25, 0, PI / 2, 0, 0), 0x2e2e44]);
    for (i = 0; i < 24; i++) {
      var ar = i / 24 * PI * 2, px = Math.cos(ar) * Rp, pz = Math.sin(ar) * Rp;
      L.push([CYL, M(px, Hp - 0.25, pz, 0.5, 0, 0, 0.18, 0.4, 0.18), 0x26263a]);
      lampes.push([px, Hp - 0.5, pz, 0xffffff]);
    }
    var murs = maille(A.fusion(L), A.matiere(0xffffff, { vertexColors: true, bord: 0.15, side: T3.DoubleSide }));
    murs.receiveShadow = false;
    g.add(murs);
    var panneaux = maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true }));
    g.add(panneaux);
    // Écrans du mur : motif de lumière à diodes, teint aux deux couleurs du plateau (teindre).
    var ecrans = maille(A.fusion(pan, { uv: true }), new T3.MeshBasicMaterial({ vertexColors: true, map: D.texPanneau() }));
    g.add(ecrans);
    g.add(lueurs(lampes, 1.1));
    var sp = D.spectateur();
    var foule = A.foule(sp.corps, sp.habit, places, { matCorps: A.matiere(0xffffff, { vertexColors: true, bord: 0.3 }), matHabit: A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }), saut: 0.08, sautFort: 0.42 });
    g.add(foule.groupe);
    return { groupe: g, foule: foule, panneaux: panneaux, n: places.length,
      teindre: function (pal) {
        // Habits du public : couleurs vives tirées de la palette ; panneaux du mur aux deux lumières.
        foule.teindre(function (p, j) { var h = hash(j * 31 + 5); return h < 0.3 ? pal[0] : h < 0.55 ? pal[1] : h < 0.75 ? 0xffffff : F.COULEURS[(j * 5) & 7]; });
        var col = ecrans.geometry.attributes.color, nv = col.count / 32;
        for (var j = 0; j < 32; j++) { coulD.setHex(j & 1 ? pal[0] : pal[1]); for (var v = 0; v < nv; v++) col.setXYZ(j * nv + v, coulD.r, coulD.g, coulD.b); }
        col.needsUpdate = true;
      },
      maj: function (t) { foule.maj(t); } };
  };

  // --- Plateau : sol, estrades en croix, décor de la carte ----------------------------------------------------
  // Positions : place s (0 à np8 − 1), direction u = (cos a, sin a), a = s × 2π / np8 ; le candidat regarde le
  // centre (f = −u), sa droite est r = (u.z, −u.x). Dalle d : 0 vers l'écran, 1 droite, 2 bas, 3 gauche.
  // En duel, les deux croix sont côte à côte (45° l'une de l'autre) : chacun voit l'autre et sa face de l'écran
  // (face à face, l'écran géant les cacherait l'un à l'autre).
  D.angle = function (np8, s) { return np8 <= 2 ? s * PI / 4 : s * PI * 2 / np8; };
  D.place = function (np8, s) { var a = D.angle(np8, s); return [Math.cos(a), Math.sin(a)]; };
  // Face de l'écran géant (0 à 7) tournée vers la place s.
  D.face = function (np8, s) { return np8 <= 2 ? s : s * 8 / np8; };
  D.dalle = function (np8, s, d, R) {
    var u = D.place(np8, s), fx = -u[0], fz = -u[1], rx = u[1], rz = -u[0], k = PAS_DALLE, x = u[0] * R, z = u[1] * R;
    if (d === 0) { x += fx * k; z += fz * k; } else if (d === 2) { x -= fx * k; z -= fz * k; } else if (d === 1) { x += rx * k; z += rz * k; } else if (d === 3) { x -= rx * k; z -= rz * k; }
    return [x, z];
  };
  // Dessin du sol, selon la carte (vu du dessus, le centre de l'image au centre du plateau).
  function texSol(nom, pal, np8) {
    return A.toile(1024, function (c, n) {
      var cx = n / 2, cs = '#' + ('00000' + pal[2].toString(16)).slice(-6), l1 = '#' + ('00000' + pal[0].toString(16)).slice(-6), l2 = '#' + ('00000' + pal[1].toString(16)).slice(-6);
      c.fillStyle = cs; c.fillRect(0, 0, n, n);
      var g = c.createRadialGradient(cx, cx, 0, cx, cx, cx);
      g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(0.6, 'rgba(255,255,255,.06)'); g.addColorStop(1, 'rgba(0,0,0,.35)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
      c.lineCap = 'round';
      var i, k, a;
      if (nom === 'damier') {
        var cote = n / 16;
        for (i = 0; i < 16; i++) for (k = 0; k < 16; k++) {
          var hh = hash(i * 17 + k * 5);
          c.fillStyle = (i + k) & 1 ? (hh < 0.33 ? l1 : hh < 0.66 ? l2 : '#ffe66a') : 'rgba(10,12,30,.9)';
          c.globalAlpha = (i + k) & 1 ? 0.55 : 1; c.fillRect(i * cote + 2, k * cote + 2, cote - 4, cote - 4);
        }
        c.globalAlpha = 1;
      } else if (nom === 'etoile') {
        for (k = 0; k < 2; k++) {
          c.beginPath();
          for (i = 0; i < 16; i++) { a = i * PI / 8 - PI / 2 + k * PI / 8; var r = (i & 1 ? 0.2 : 0.48) * n * (k ? 0.7 : 1); c.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r); }
          c.closePath(); c.fillStyle = k ? 'rgba(255,79,163,.35)' : 'rgba(255,200,68,.35)'; c.fill(); c.lineWidth = 8; c.strokeStyle = k ? l2 : l1; c.stroke();
        }
      } else if (nom === 'cabaret') {
        for (i = 0; i < 36; i++) { a = i / 36 * PI * 2; c.fillStyle = i & 1 ? 'rgba(255,180,60,.22)' : 'rgba(255,59,78,.18)'; c.beginPath(); c.moveTo(cx, cx); c.arc(cx, cx, n / 2, a, a + PI / 18); c.closePath(); c.fill(); }
        c.lineWidth = 10; c.strokeStyle = l1; c.beginPath(); c.arc(cx, cx, n * 0.47, 0, PI * 2); c.stroke();
      } else if (nom === 'lasers') {
        c.strokeStyle = l1; c.globalAlpha = 0.5; c.lineWidth = 3;
        for (i = 0; i <= 32; i++) { c.beginPath(); c.moveTo(i * n / 32, 0); c.lineTo(i * n / 32, n); c.stroke(); c.beginPath(); c.moveTo(0, i * n / 32); c.lineTo(n, i * n / 32); c.stroke(); }
        c.globalAlpha = 1;
      } else if (nom === 'facettes') {
        for (i = 0; i < 400; i++) { var x = hash(i * 3) * n, y = hash(i * 7 + 1) * n; c.fillStyle = 'rgba(255,255,255,' + (0.1 + hash(i) * 0.4).toFixed(2) + ')'; c.fillRect(x, y, 6, 6); }
      } else if (nom === 'fontaines') {
        for (i = 0; i < 10; i++) { c.lineWidth = 5; c.strokeStyle = i & 1 ? l1 : l2; c.globalAlpha = 0.5; c.beginPath(); c.arc(cx, cx, n * (0.1 + i * 0.04), 0, PI * 2); c.stroke(); }
        c.globalAlpha = 1;
      } else if (nom === 'toits') {
        c.fillStyle = 'rgba(255,255,255,.05)';
        for (i = 0; i < 32; i++) for (k = 0; k < 32; k++) if ((i + k) & 1) c.fillRect(i * n / 32, k * n / 32, n / 32, n / 32);
        c.strokeStyle = '#ffd84a'; c.lineWidth = 10; c.setLineDash([40, 30]); c.beginPath(); c.arc(cx, cx, n * 0.44, 0, PI * 2); c.stroke(); c.setLineDash([]);
      } else {
        for (i = 0; i < 6; i++) { c.lineWidth = 6; c.strokeStyle = i & 1 ? l2 : l1; c.globalAlpha = 0.55; c.beginPath(); c.arc(cx, cx, n * (0.16 + i * 0.06), 0, PI * 2); c.stroke(); }
        c.globalAlpha = 1;
        for (i = 0; i < 24; i++) { a = i / 24 * PI * 2; c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx + Math.cos(a) * n * 0.16, cx + Math.sin(a) * n * 0.16); c.lineTo(cx + Math.cos(a) * n * 0.48, cx + Math.sin(a) * n * 0.48); c.stroke(); }
      }
      // Rond de lumière sous chaque estrade.
      var R = D.rayon(np8), ech = n / 2 / 10.6;
      for (i = 0; i < np8; i++) {
        var u = D.place(np8, i), gx = cx + u[0] * R * ech, gz = cx + u[1] * R * ech, gr = c.createRadialGradient(gx, gz, 0, gx, gz, 2.6 * ech);
        gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(gx, gz, 2.6 * ech, 0, PI * 2); c.fill();
      }
      c.lineWidth = 14; c.strokeStyle = l1; c.beginPath(); c.arc(cx, cx, n / 2 - 9, 0, PI * 2); c.stroke();
    });
  }
  // Décor propre à chaque carte : liste de formes (L.f opaques, L.lum lumineuses), lampes, et pièces animées.
  function decorCarte(nom, pal, g, L, lampes, anime) {
    var i, k, a, x, z;
    if (nom === 'toits') {
      // Toits de la ville derrière les gradins : immeubles, fenêtres allumées, châteaux d'eau, lune.
      for (i = 0; i < 46; i++) {
        a = i / 46 * PI * 2 + hash(i) * 0.05; var rr = 22 + hash(i * 3) * 6, hb = 9 + hash(i * 5) * 12, lb = 3 + hash(i * 7) * 3.5;
        x = Math.cos(a) * rr; z = Math.sin(a) * rr;
        L.f.push([BOITE, M(x, hb / 2, z, 0, -a, 0, lb, hb, lb), mel(0x2a2c4a, 0x3c3456, hash(i * 11))]);
        for (k = 0; k < 10; k++) {
          if (hash(i * 13 + k) < 0.45) continue;
          var wy = 2 + hash(i * 17 + k * 3) * (hb - 3), wo = (hash(i * 19 + k) - 0.5) * lb * 0.8;
          L.lum.push([BOITE, M(x - Math.cos(a) * lb * 0.51 - Math.sin(a) * wo, wy, z - Math.sin(a) * lb * 0.51 + Math.cos(a) * wo, 0, -a, 0, 0.05, 0.6, 0.5), hash(i + k) < 0.5 ? 0xffd27a : 0xbfe4ff]);
        }
        if (i % 5 === 0) { L.f.push([CYL, M(x, hb + 1.2, z, 0, 0, 0, 1, 1.6, 1), 0x4a3a32]); L.f.push([new T3.ConeGeometry(1.15, 0.9, 12), M(x, hb + 2.45, z), 0x3a2c28]); }
        if (i % 7 === 2) lampes.push([x, hb + 0.6, z, 0xff4040]);
      }
      L.lum.push([RONDE, M(-30, 34, -40, 0, 0, 0, 4, 4, 4), 0xfff4d6]);
      lampes.push([-30, 34, -40, 0xfff0c0]);
    } else if (nom === 'cabaret') {
      // Rideaux rouges plissés sur le mur du fond, arches dorées garnies d'ampoules.
      for (i = 0; i < 120; i++) {
        a = i / 120 * PI * 2; var rp = 18.6 + (i & 1) * 0.3;
        L.f.push([CYL6, M(Math.cos(a) * rp, 5.2, Math.sin(a) * rp, 0, 0, 0, 0.42, 10, 0.42), i & 1 ? 0xb0182a : 0xd8243a]);
      }
      for (i = 0; i < 8; i++) {
        a = (i + 0.5) / 8 * PI * 2; var B = M(Math.cos(a) * 17.6, 0, Math.sin(a) * 17.6, 0, -a + PI / 2, 0);
        L.f.push([new T3.TorusGeometry(2.6, 0.16, 8, 24, PI), pose(B, M(0, 6.5, 0)), 0xffc23c]);
        L.f.push([CYL, pose(B, M(-2.6, 3.2, 0, 0, 0, 0, 0.18, 6.5, 0.18)), 0xffc23c]);
        L.f.push([CYL, pose(B, M(2.6, 3.2, 0, 0, 0, 0, 0.18, 6.5, 0.18)), 0xffc23c]);
        for (k = 0; k <= 10; k++) { var ab = k / 10 * PI; var v = new T3.Vector3(Math.cos(ab) * 2.6, 6.5 + Math.sin(ab) * 2.6, 0.2).applyMatrix4(B); lampes.push([v.x, v.y, v.z, 0xffe6a0]); }
      }
    } else if (nom === 'fontaines') {
      // Bassin en anneau autour du plateau, jets d'eau qui montent et descendent (animés).
      L.lum.push([new T3.RingGeometry(9.3, 10.4, 64, 1), M(0, 0.06, 0, -PI / 2, 0, 0), 0x2a8fd8]);
      var jets = new T3.InstancedMesh(new T3.CylinderGeometry(0.05, 0.16, 1, 8, 1, true), additif(0x9fe8ff, { opacity: 0.55, side: T3.DoubleSide }), 24);
      jets.frustumCulled = false; g.add(jets);
      var tmp = new T3.Object3D();
      anime.push(function (t) {
        for (var j = 0; j < 24; j++) {
          var aj = j / 24 * PI * 2, hj = 1.2 + 2.8 * Math.max(0, Math.sin(t * 2.1 + j * 0.9)) * (0.6 + 0.4 * Math.sin(t * 0.7 + j));
          tmp.position.set(Math.cos(aj) * 9.85, hj / 2 + 0.05, Math.sin(aj) * 9.85); tmp.scale.set(1, hj, 1); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); jets.setMatrixAt(j, tmp.matrix);
        }
        jets.instanceMatrix.needsUpdate = true;
      });
      for (i = 0; i < 24; i++) { a = i / 24 * PI * 2; lampes.push([Math.cos(a) * 9.85, 0.2, Math.sin(a) * 9.85, i & 1 ? 0x7dffd6 : 0x3cc8ff]); }
    } else if (nom === 'facettes') {
      // Grande boule à facettes sous l'écran, qui tourne ; taches de lumière qui glissent sur la salle.
      var boule = maille(new T3.IcosahedronGeometry(1.25, 2), A.matiere(0xdde4ff, { flatShading: true, bord: 0.9, teinteBord: 0xffffff }), 0, 8.6, 0);
      g.add(boule);
      var tach = [];
      for (i = 0; i < 90; i++) { a = hash(i * 5) * PI * 2; var rt = 11 + hash(i * 9) * 7; tach.push([Math.cos(a) * rt, 1 + hash(i * 13) * 8, Math.sin(a) * rt, hash(i) < 0.5 ? 0xffffff : 0xff9ae6]); }
      var taches = lueurs(tach, 0.9);
      g.add(taches);
      anime.push(function (t) { boule.rotation.y = t * 0.6; taches.rotation.y = t * 0.12; });
    } else if (nom === 'lasers') {
      // Rayons laser fins qui balaient la salle depuis le mur du fond.
      var ray = new T3.InstancedMesh(new T3.BoxGeometry(0.05, 0.05, 1), additif(0xffffff, { opacity: 0.85 }), 16);
      ray.frustumCulled = false; g.add(ray);
      var c3 = new T3.Color(), tmp2 = new T3.Object3D();
      for (i = 0; i < 16; i++) ray.setColorAt(i, c3.setHex(i & 1 ? pal[0] : pal[1]));
      anime.push(function (t) {
        for (var j = 0; j < 16; j++) {
          var aj = j / 16 * PI * 2, sx = Math.cos(aj) * 18, sz = Math.sin(aj) * 18;
          var cible = aj + PI + Math.sin(t * 0.9 + j * 1.7) * 0.7, tx = Math.cos(cible) * 9, tz = Math.sin(cible) * 9, ty = 0.2 + 1.5 * (0.5 + 0.5 * Math.sin(t * 1.3 + j));
          var dx = tx - sx, dy = ty - 7, dz = tz - sz, lg = Math.sqrt(dx * dx + dy * dy + dz * dz);
          tmp2.position.set((sx + tx) / 2, (7 + ty) / 2, (sz + tz) / 2); tmp2.scale.set(1, 1, lg);
          tmp2.lookAt(tx, ty, tz); tmp2.updateMatrix(); ray.setMatrixAt(j, tmp2.matrix);
        }
        ray.instanceMatrix.needsUpdate = true;
      });
      for (i = 0; i < 16; i++) { a = i / 16 * PI * 2; lampes.push([Math.cos(a) * 18, 7, Math.sin(a) * 18, i & 1 ? pal[0] : pal[1]]); }
    } else if (nom === 'etoile') {
      // Étoiles dorées suspendues au-dessus du plateau.
      for (i = 0; i < 10; i++) {
        a = i / 10 * PI * 2; x = Math.cos(a) * 8.2; z = Math.sin(a) * 8.2;
        L.lum.push([new T3.CircleGeometry(0.7, 5), M(x, 8.4 + (i & 1) * 0.8, z, 0, -a + PI / 2, 0), i & 1 ? pal[1] : pal[0]]);
        L.f.push([CYL6, M(x, 10.2, z, 0, 0, 0, 0.02, 2.6, 0.02), 0x888899]);
      }
    } else if (nom === 'damier') {
      // Cubes lumineux aux quatre coins de la scène.
      for (i = 0; i < 8; i++) { a = (i + 0.5) / 8 * PI * 2; L.lum.push([BOITE, M(Math.cos(a) * 9.6, 0.5, Math.sin(a) * 9.6, 0, a, 0, 0.9, 0.9, 0.9), [pal[0], pal[1], 0xffe66a, 0xffffff][i & 3]]); }
    } else {
      // Grand plateau : arche d'ampoules au-dessus de la scène.
      for (i = 0; i < 64; i++) { a = i / 64 * PI * 2; lampes.push([Math.cos(a) * 9.4, 0.25, Math.sin(a) * 9.4, i & 1 ? pal[0] : 0xffffff]); }
    }
  }
  D.plateau = function (nom, np8) {
    var g = new T3.Group(), pal = D.palette(nom), R = D.rayon(np8), L = { f: [], lum: [] }, lampes = [], anime = [], i, d;
    // Sol : disque dessiné, bord lumineux.
    var sol = maille(new T3.CircleGeometry(10.6, 72), A.matiere(0xffffff, { map: texSol(nom, pal, np8), bord: 0 }), 0, 0, 0);
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    L.lum.push([new T3.TorusGeometry(10.62, 0.06, 6, 96), M(0, 0.03, 0, PI / 2, 0, 0), pal[0]]);
    // Estrades en croix : socle sombre, liseré lumineux, petites marches à l'arrière.
    var ep = HAUT_ESTRADE, k = PAS_DALLE;
    for (var s = 0; s < np8; s++) {
      var u = D.place(np8, s), ang = Math.atan2(u[0], u[1]), B = M(u[0] * R, 0, u[1] * R, 0, ang, 0);       // z local : vers l'extérieur
      L.f.push([BOITE, pose(B, M(0, ep / 2 - 0.01, 0, 0, 0, 0, k * 3 + 0.14, ep, k + 0.14)), 0x2c2c40]);
      L.f.push([BOITE, pose(B, M(0, ep / 2 - 0.01, 0, 0, 0, 0, k + 0.14, ep, k * 3 + 0.14)), 0x2c2c40]);
      L.f.push([BOITE, pose(B, M(0, ep * 0.35, k * 1.5 + 0.5, 0, 0, 0, 1.2, ep * 0.7, 0.8)), 0x3a3a54]);
      L.lum.push([BOITE, pose(B, M(0, 0.07, 0, 0, 0, 0, k * 3 + 0.2, 0.05, k + 0.2)), pal[1]]);
      L.lum.push([BOITE, pose(B, M(0, 0.07, 0, 0, 0, 0, k + 0.2, 0.05, k * 3 + 0.2)), pal[1]]);
      for (d = 0; d < 4; d++) { var ad = d * PI / 2; lampes.push(new T3.Vector3(Math.sin(ad) * (k * 1.5 + 0.07), ep + 0.02, Math.cos(ad) * (k * 1.5 + 0.07)).applyMatrix4(B).toArray().concat([0xffffff])); }
    }
    decorCarte(nom, pal, g, L, lampes, anime);
    if (L.f.length) { var f = maille(A.fusion(L.f), A.matiere(0xffffff, { vertexColors: true, flatShading: true, bord: 0.2 })); f.receiveShadow = true; f.castShadow = false; g.add(f); }
    if (L.lum.length) g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    if (lampes.length) g.add(lueurs(lampes, 0.7));
    g.visible = false;
    return { groupe: g, pal: pal, R: R, np8: np8, nom: nom, maj: function (t) { for (var j = 0; j < anime.length; j++) anime[j](t); } };
  };
})();
