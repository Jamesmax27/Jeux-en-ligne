/*
 * 18-holo (Hologrammes Brouillés) : les 16 hologrammes, peints par le code sur une toile 2D (aucune image,
 * aucun texte, aucune lettre ni aucun chiffre, aucun visage). Un même peintre sert à la grille du joueur,
 * au modèle miniature, aux grilles des menus, aux leçons et à l'affiche.
 *
 * F.holo.peindre(ctx, h, S, t) peint l'hologramme h (0 à 15, ordre de O.HOLOS) dans un carré de S pixels
 * posé en (0, 0), à l'instant t (secondes). Les peintres dessinent dans un carré de 100 unités.
 *
 * Règles du dessin, pour que le puzzle reste lisible :
 *  - le fond n'est jamais symétrique : dégradé en diagonale, lueur décentrée, étoiles placées, grand anneau
 *    dont on ne voit qu'un arc ; deux morceaux ne se ressemblent jamais, ni un morceau tourné et un droit ;
 *  - les lignes de balayage de l'hologramme sont horizontales : un morceau couché se voit d'un coup d'œil ;
 *  - l'animation reste sur place (scintillement, battement, flamme, ondulation) : rien ne tourne ni ne
 *    traverse l'image, un morceau garde donc toujours le même contenu.
 */
(function () {
  'use strict';
  var F = window.FETE, PI = Math.PI, TAU = PI * 2;
  var H = F.holo = {};

  // --- Outils --------------------------------------------------------------------------------------
  function rgba(hex, a) { return 'rgba(' + ((hex >> 16) & 255) + ',' + ((hex >> 8) & 255) + ',' + (hex & 255) + ',' + a + ')'; }
  H.rgba = rgba;
  // Hasard fixe (placement des étoiles), jamais celui de la simulation.
  function hasard(graine) {
    var s = graine >>> 0 || 1;
    return function () { s = (s * 1103515245 + 12345) >>> 0; return ((s >>> 8) & 0xffff) / 65536; };
  }
  function lueur(c, x, y, r, coul, a) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(coul, a)); g.addColorStop(0.45, rgba(coul, a * 0.35)); g.addColorStop(1, rgba(coul, 0));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function disque(c, x, y, r, style) { c.fillStyle = style; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  function ellipse(c, x, y, rx, ry, rot, style) { c.fillStyle = style; c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, TAU); c.fill(); }
  function trait(c, pts, coul, l) {
    c.strokeStyle = coul; c.lineWidth = l; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.stroke();
  }
  function poly(c, pts, style) {
    c.fillStyle = style; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath(); c.fill();
  }
  function degrade(c, x0, y0, x1, y1, arrets) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    for (var i = 0; i < arrets.length; i += 2) g.addColorStop(arrets[i], arrets[i + 1]);
    return g;
  }
  // Étoile à quatre branches (scintillement).
  function eclat(c, x, y, r, coul) {
    c.fillStyle = coul; c.beginPath();
    c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
  }
  H.outils = { lueur: lueur, disque: disque, ellipse: ellipse, trait: trait, poly: poly, eclat: eclat, hasard: hasard };

  // --- Fond commun ---------------------------------------------------------------------------------
  // p : { a, b (dégradé du coin haut gauche au coin bas droit), g: [x, y, couleur] (lueur), n: [x, y, r,
  // couleur] (grand anneau), e : couleur des étoiles, s : graine }.
  function fond(c, p, t) {
    c.fillStyle = degrade(c, 0, 0, 100, 100, [0, F.css(p.a), 1, F.css(p.b)]);
    c.fillRect(0, 0, 100, 100);
    c.globalCompositeOperation = 'lighter';
    lueur(c, p.g[0], p.g[1], 62, p.g[2], 0.5);
    // Grand anneau dont on ne voit qu'un arc, et son reflet plus fin.
    c.strokeStyle = rgba(p.n[3], 0.32); c.lineWidth = 1.3;
    c.beginPath(); c.arc(p.n[0], p.n[1], p.n[2], 0, TAU); c.stroke();
    c.strokeStyle = rgba(p.n[3], 0.14); c.lineWidth = 0.6;
    c.beginPath(); c.arc(p.n[0], p.n[1], p.n[2] * 0.82, 0, TAU); c.stroke();
    // Étoiles placées une fois pour toutes ; quelques-unes scintillent.
    var r = hasard(p.s);
    for (var i = 0; i < 56; i++) {
      var x = r() * 100, y = r() * 100, z = 0.25 + r() * 0.75, ph = r() * TAU;
      var a = 0.35 + 0.5 * z * (0.6 + 0.4 * Math.sin(t * (1.4 + z * 2) + ph));
      if (i % 7 === 0) eclat(c, x, y, 1.2 + z * 1.6, rgba(p.e, a));
      else disque(c, x, y, 0.35 + z * 0.55, rgba(p.e, a));
    }
    c.globalCompositeOperation = 'source-over';
  }
  // Franges d'interférence, peintes par-dessus tout le dessin : des cercles fins autour du centre de
  // l'anneau, qui s'écartent lentement. Chaque morceau en garde des arcs de courbure et de sens différents :
  // on sait d'où il vient et dans quel sens il se tient, même là où il n'y a que du ciel ou de la roche.
  function franges(c, p, t) {
    var pas = 7, dec = (t * 2.2) % pas;
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = rgba(p.n[3], 0.1); c.lineWidth = 0.55;
    c.beginPath();
    for (var rr = 4 + dec; rr < 170; rr += pas) { c.moveTo(p.n[0] + rr, p.n[1]); c.arc(p.n[0], p.n[1], rr, 0, TAU); }
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  }
  // Finition holographique : lignes de balayage horizontales et voile lumineux en haut à gauche.
  function balayage(c, t) {
    c.fillStyle = 'rgba(0,0,0,0.16)';
    for (var y = 0; y < 100; y += 2.6) c.fillRect(0, y, 100, 0.9);
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = degrade(c, 0, 0, 60, 60, [0, 'rgba(255,255,255,0.10)', 1, 'rgba(255,255,255,0)']);
    c.fillRect(0, 0, 100, 100);
    c.globalCompositeOperation = 'source-over';
  }

  // --- Les 16 hologrammes --------------------------------------------------------------------------
  var P = [];

  // 0. Galaxie spirale, et une petite voisine en bas à gauche.
  P[0] = {
    p: { a: 0x170a3a, b: 0x05182e, g: [60, 42, 0x7a3cff], n: [112, -8, 70, 0xb48cff], e: 0xe6dcff, s: 11 },
    d: function (c, t) {
      c.globalCompositeOperation = 'lighter';
      var cx = 58, cy = 44, k, i;
      for (k = 0; k < 2; k++) {
        for (i = 0; i < 70; i++) {
          var u = i / 70, a = k * PI + u * 4.6, r = 3 + u * 36;
          var x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.62;
          var tw = 0.65 + 0.35 * Math.sin(t * 2.2 + i * 0.9 + k);
          disque(c, x, y, (1 - u) * 2.4 + 0.5, rgba(u < 0.5 ? 0xffb4f0 : 0x8fb6ff, (0.85 - u * 0.55) * tw));
          if (i % 9 === 4) lueur(c, x, y, 6, 0xff7ae0, 0.35 * tw);
        }
      }
      lueur(c, cx, cy, 20, 0xfff0ff, 0.95);
      lueur(c, cx + 2, cy - 1, 8, 0xffffff, 0.9);
      lueur(c, 20, 80, 10, 0x9fd0ff, 0.7);
      ellipse(c, 20, 80, 6, 2.6, -0.5, rgba(0xdfeaff, 0.55));
      c.globalCompositeOperation = 'source-over';
    },
  };

  // 1. Planète à anneaux, sa lune en haut à droite.
  P[1] = {
    p: { a: 0x2b0f2e, b: 0x062a33, g: [30, 70, 0xff6a2a], n: [-20, 20, 64, 0x5ff0ff], e: 0xfff2d8, s: 23 },
    d: function (c, t) {
      var cx = 44, cy = 54, R = 24;
      // Anneau arrière.
      c.save(); c.translate(cx, cy); c.rotate(-0.32);
      c.strokeStyle = rgba(0xffd08a, 0.55); c.lineWidth = 3.4;
      c.beginPath(); c.ellipse(0, 0, 40, 9, 0, PI, TAU); c.stroke();
      c.restore();
      // Planète à bandes, ombrée.
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.clip();
      c.fillStyle = degrade(c, cx - R, cy - R, cx + R, cy + R, [0, '#ffb35a', 0.5, '#e0552f', 1, '#4a1340']);
      c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      c.translate(cx, cy); c.rotate(-0.32);
      var bandes = [[-15, 3, 0xffe1a0], [-6, 2.4, 0x9a2b3a], [2, 4, 0xffd27a], [11, 2.2, 0x7a1f40], [17, 3, 0xffb066]];
      bandes.forEach(function (b, j) { c.fillStyle = rgba(b[2], 0.55 + 0.1 * Math.sin(t * 1.3 + j)); c.fillRect(-R - 4, b[0], 2 * R + 8, b[1]); });
      c.rotate(0.32); c.translate(-cx, -cy);
      c.fillStyle = degrade(c, cx - 10, cy - 12, cx + R, cy + R, [0, 'rgba(0,0,0,0)', 1, 'rgba(10,0,30,0.75)']);
      c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
      c.restore();
      // Anneau avant.
      c.save(); c.translate(cx, cy); c.rotate(-0.32);
      c.strokeStyle = rgba(0xffe3b0, 0.9); c.lineWidth = 3.4;
      c.beginPath(); c.ellipse(0, 0, 40, 9, 0, 0, PI); c.stroke();
      c.strokeStyle = rgba(0x8ff6ff, 0.6); c.lineWidth = 1;
      c.beginPath(); c.ellipse(0, 0, 45, 10.5, 0, 0, PI); c.stroke();
      c.restore();
      c.globalCompositeOperation = 'lighter';
      lueur(c, cx - 10, cy - 12, 16, 0xffe0a0, 0.35);
      lueur(c, 82, 20, 11, 0x9ff3ff, 0.6);
      c.globalCompositeOperation = 'source-over';
      disque(c, 82, 20, 6, '#cfefff');
      disque(c, 84.5, 18.5, 5.2, rgba(0x1b2440, 0.8));
    },
  };

  // 2. Méduse : cloche penchée, tentacules qui ondulent sur place, bulles à droite.
  P[2] = {
    p: { a: 0x0b1f5c, b: 0x3a0a4a, g: [48, 36, 0x2f8cff], n: [96, 104, 58, 0xff7ad9], e: 0xcfe9ff, s: 37 },
    d: function (c, t) {
      c.save(); c.translate(50, 36); c.rotate(-0.17);
      var i, j;
      c.globalCompositeOperation = 'lighter';
      // Tentacules.
      for (i = 0; i < 7; i++) {
        var x0 = -16 + i * 5.3, pts = [x0, 4];
        for (j = 1; j <= 10; j++) {
          var y = 4 + j * 5.6, w = Math.sin(t * 2 + j * 0.7 + i * 1.3) * (1 + j * 0.42);
          pts.push(x0 * (1 - j * 0.035) + w, y);
        }
        trait(c, pts, rgba(i % 2 ? 0xff8ae6 : 0x7fd3ff, 0.75), i % 3 ? 1.2 : 2);
      }
      // Bras plus épais au centre, en rubans.
      for (i = 0; i < 2; i++) {
        var p2 = [-3 + i * 6, 4];
        for (j = 1; j <= 7; j++) p2.push(-3 + i * 6 + Math.sin(t * 1.6 + j * 0.9 + i) * (1.5 + j * 0.5), 4 + j * 6.2);
        trait(c, p2, rgba(0xffc2f2, 0.8), 3.2);
      }
      // Cloche.
      var g = c.createRadialGradient(-4, -10, 2, 0, -2, 26);
      g.addColorStop(0, 'rgba(255,240,255,0.95)'); g.addColorStop(0.45, 'rgba(255,120,220,0.75)'); g.addColorStop(1, 'rgba(70,140,255,0.35)');
      c.fillStyle = g;
      var pouls = 1 + 0.04 * Math.sin(t * 2.4);
      c.beginPath(); c.ellipse(0, 0, 22 * pouls, 19, 0, PI, TAU);
      for (i = 0; i <= 8; i++) c.quadraticCurveTo(22 * pouls - i * 5.5 - 2.7, 6 + (i % 2) * 2, 22 * pouls - (i + 1) * 5.5, 3);
      c.fill();
      // Motif de la cloche.
      c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 0.9;
      for (i = 0; i < 4; i++) { c.beginPath(); c.ellipse(-8 + i * 5, -6, 3.2, 6, 0.2 * (i - 1.5), 0, TAU); c.stroke(); }
      lueur(c, -6, -10, 12, 0xffffff, 0.5);
      c.globalCompositeOperation = 'source-over';
      c.restore();
      // Bulles qui scintillent (immobiles).
      var b = [[80, 72, 2.4], [86, 60, 1.6], [76, 84, 1.2], [90, 40, 1.1], [14, 22, 1.8]];
      b.forEach(function (q, k) {
        c.strokeStyle = rgba(0xcff6ff, 0.5 + 0.35 * Math.sin(t * 2 + k)); c.lineWidth = 0.7;
        c.beginPath(); c.arc(q[0], q[1], q[2], 0, TAU); c.stroke();
      });
    },
  };

  // 3. Banc de poissons qui remonte vers la droite, algues en bas à gauche.
  P[3] = {
    p: { a: 0x032c3a, b: 0x0a1446, g: [64, 30, 0x22e0c8], n: [-14, 110, 66, 0x5ff6ff], e: 0xc8fff4, s: 41 },
    d: function (c, t) {
      var i;
      // Algues.
      for (i = 0; i < 4; i++) {
        var pts = [8 + i * 6, 100];
        for (var j = 1; j <= 6; j++) pts.push(8 + i * 6 + Math.sin(t * 1.2 + j * 0.8 + i) * j * 0.6, 100 - j * (6 + i * 1.5));
        trait(c, pts, rgba(i % 2 ? 0x37f2a0 : 0x1fb87a, 0.8), 2.2);
      }
      var bancs = [[30, 62, 9, 0xffa040], [52, 48, 12, 0xff6a5a], [70, 32, 8, 0xffd060], [44, 26, 6, 0x6ae0ff], [76, 62, 7, 0xff8ad0], [22, 38, 5, 0xffe08a], [62, 78, 6, 0x8af0ff]];
      bancs.forEach(function (b, k) {
        c.save(); c.translate(b[0], b[1]); c.rotate(-0.45 + k * 0.05); var s = b[2], q = Math.sin(t * 5 + k * 1.7) * 0.35;
        poly(c, [-s * 0.9, 0, -s * 1.7, -s * (0.55 + q * 0.3), -s * 1.6, s * (0.55 - q * 0.3)], rgba(b[3], 0.85));
        ellipse(c, 0, 0, s, s * 0.52, 0, rgba(b[3], 0.95));
        ellipse(c, s * 0.15, -s * 0.12, s * 0.55, s * 0.2, 0, 'rgba(255,255,255,0.35)');
        poly(c, [-s * 0.1, -s * 0.45, s * 0.35, -s * 0.9, s * 0.4, -s * 0.4], rgba(b[3], 0.7));
        disque(c, s * 0.55, -s * 0.1, s * 0.12 + 0.3, '#06131f');
        c.restore();
      });
      c.globalCompositeOperation = 'lighter';
      lueur(c, 52, 48, 18, 0xffb080, 0.25);
      c.globalCompositeOperation = 'source-over';
    },
  };

  // 4. Volcan : cône à gauche, cratère qui rougeoie, gerbe de lave, nuage de cendres.
  P[4] = {
    p: { a: 0x2a0710, b: 0x170b2c, g: [40, 40, 0xff4a1a], n: [104, 30, 50, 0xffa050], e: 0xffd9b0, s: 53 },
    d: function (c, t) {
      var i;
      // Nuage de cendres.
      for (i = 0; i < 6; i++) disque(c, 30 + i * 7 + Math.sin(t * 0.8 + i) * 1.2, 22 - (i % 3) * 5, 8 + (i % 2) * 3, rgba(0x5a3a6a, 0.55));
      // Cône.
      poly(c, [2, 100, 28, 46, 44, 46, 78, 100], degrade(c, 20, 46, 60, 100, [0, '#5a2038', 1, '#1a0a22']));
      poly(c, [28, 46, 33, 54, 38, 49, 44, 46], '#ff7a2a');
      // Coulées de lave.
      c.globalCompositeOperation = 'lighter';
      var fl = 0.75 + 0.25 * Math.sin(t * 6);
      trait(c, [33, 50, 30, 62, 26, 72, 22, 84, 18, 100], rgba(0xff6a1a, 0.9 * fl), 2.6);
      trait(c, [41, 50, 46, 64, 44, 76, 52, 90, 56, 100], rgba(0xffa030, 0.85), 2);
      lueur(c, 36, 46, 22, 0xff5a10, 0.85 * fl);
      // Gerbe : des braises fixes qui clignotent.
      var r = hasard(77);
      for (i = 0; i < 26; i++) {
        var a = -PI / 2 + (r() - 0.5) * 1.6, d = 6 + r() * 30, x = 36 + Math.cos(a) * d, y = 44 + Math.sin(a) * d * 1.1;
        disque(c, x, y, 0.6 + r() * 1.4, rgba(r() < 0.5 ? 0xffd040 : 0xff6020, 0.5 + 0.5 * Math.sin(t * 7 + i)));
      }
      c.globalCompositeOperation = 'source-over';
      // Petite île au loin à droite.
      poly(c, [70, 100, 84, 84, 92, 88, 100, 80, 100, 100], '#120618');
    },
  };

  // 5. Soleil et sa couronne qui palpite ; une éruption en arc, une planète sombre devant en bas à droite.
  P[5] = {
    p: { a: 0x3a1a05, b: 0x2a0628, g: [36, 40, 0xffb020], n: [-10, 104, 72, 0xffe07a], e: 0xfff0c0, s: 61 },
    d: function (c, t) {
      var cx = 38, cy = 40, i;
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 18; i++) {
        var a = i * TAU / 18 + 0.2, l = 30 + 6 * Math.sin(t * 2 + i * 1.7) + (i % 3) * 3;
        trait(c, [cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, cx + Math.cos(a) * l, cy + Math.sin(a) * l], rgba(i % 2 ? 0xffd040 : 0xff7a20, 0.7), 2.2);
      }
      lueur(c, cx, cy, 34, 0xffa020, 0.9);
      c.globalCompositeOperation = 'source-over';
      disque(c, cx, cy, 19, degrade(c, cx - 19, cy - 19, cx + 19, cy + 19, [0, '#fff6c0', 0.6, '#ffb030', 1, '#ff6010']));
      // Taches.
      disque(c, cx + 6, cy + 4, 2.6, 'rgba(160,50,0,0.45)'); disque(c, cx - 7, cy - 6, 1.6, 'rgba(160,50,0,0.4)');
      // Éruption en arc vers la droite.
      c.globalCompositeOperation = 'lighter';
      c.strokeStyle = rgba(0xff8a30, 0.75 + 0.2 * Math.sin(t * 3)); c.lineWidth = 2.4;
      c.beginPath(); c.arc(60, 36, 9, PI * 1.1, PI * 2.05); c.stroke();
      c.globalCompositeOperation = 'source-over';
      // Planète sombre devant le soleil, en bas à droite.
      disque(c, 76, 78, 13, '#1a0820');
      c.strokeStyle = rgba(0xffc070, 0.8); c.lineWidth = 1.2;
      c.beginPath(); c.arc(76, 78, 13, PI * 1.05, PI * 1.6); c.stroke();
    },
  };

  // 6. Grande fleur qui respire, sa tige courbe, un bouton en bas à gauche.
  P[6] = {
    p: { a: 0x2c0a36, b: 0x0a2c1c, g: [58, 44, 0xff4fb0], n: [108, 96, 60, 0x7dff9a], e: 0xffd6f0, s: 67 },
    d: function (c, t) {
      trait(c, [56, 52, 52, 66, 44, 80, 36, 100], 'rgba(80,230,120,0.9)', 2.6);
      ellipse(c, 48, 76, 8, 3, -0.7, 'rgba(70,210,110,0.85)');
      ellipse(c, 40, 88, 7, 2.6, 0.6, 'rgba(60,190,100,0.8)');
      trait(c, [16, 100, 17, 86, 19, 76], 'rgba(80,230,120,0.85)', 1.8);
      ellipse(c, 19, 74, 3.4, 5, 0.3, 'rgba(255,120,200,0.9)');
      var s = 1 + 0.04 * Math.sin(t * 1.8), i;
      c.save(); c.translate(58, 42); c.scale(s, s);
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 7; i++) {
        var a = i * TAU / 7 + 0.35, L = 15 + (i % 3) * 2.5;
        c.save(); c.rotate(a);
        ellipse(c, L * 0.62, 0, L * 0.62, 6.4 - (i % 2), 0, rgba(i % 2 ? 0xff6ac8 : 0xff9ae0, 0.8));
        trait(c, [3, 0, L, 0], 'rgba(255,230,250,0.5)', 0.7);
        c.restore();
      }
      lueur(c, 0, 0, 12, 0xffe060, 0.9);
      c.globalCompositeOperation = 'source-over';
      disque(c, 0, 0, 5.2, '#ffd23a');
      for (i = 0; i < 8; i++) disque(c, Math.cos(i * 0.8) * 2.6, Math.sin(i * 0.8) * 2.6, 0.7, '#a85a10');
      c.restore();
    },
  };

  // 7. Papillon penché qui bat doucement des ailes, deux petites fleurs en bas.
  P[7] = {
    p: { a: 0x1a0a40, b: 0x04303a, g: [46, 48, 0xa050ff], n: [-6, -6, 56, 0x50f0ff], e: 0xe8d8ff, s: 71 },
    d: function (c, t) {
      disque(c, 16, 86, 3, '#ff8ad0'); disque(c, 84, 90, 2.4, '#ffd060');
      trait(c, [16, 89, 15, 100], 'rgba(80,220,140,0.8)', 1.2); trait(c, [84, 92, 85, 100], 'rgba(80,220,140,0.8)', 1.2);
      c.save(); c.translate(50, 46); c.rotate(0.28);
      var b = 0.82 + 0.18 * Math.cos(t * 3.2), i;
      c.globalCompositeOperation = 'lighter';
      for (i = -1; i <= 1; i += 2) {
        c.save(); c.scale(i * b, 1);
        // Aile du haut, aile du bas.
        poly(c, [1, -2, 14, -24, 30, -22, 32, -10, 18, 0], rgba(0x8a5aff, 0.85));
        poly(c, [1, 2, 22, 4, 26, 18, 14, 26, 6, 14], rgba(0x36d6ff, 0.8));
        disque(c, 22, -15, 4, rgba(0xffd060, 0.8)); disque(c, 22, -15, 1.8, rgba(0x2a0a50, 0.9));
        disque(c, 17, 14, 3, rgba(0xff7ad0, 0.8));
        trait(c, [3, -3, 28, -18], 'rgba(255,255,255,0.35)', 0.6);
        c.restore();
      }
      c.globalCompositeOperation = 'source-over';
      ellipse(c, 0, 1, 2, 12, 0, '#2a1450');
      trait(c, [0, -10, -4, -20, -7, -22], 'rgba(220,200,255,0.9)', 0.8);
      trait(c, [0, -10, 4, -21, 8, -23], 'rgba(220,200,255,0.9)', 0.8);
      c.restore();
    },
  };

  // 8. Aurore : rubans de lumière qui ondulent au-dessus de montagnes et d'un lac.
  P[8] = {
    p: { a: 0x03122a, b: 0x10062a, g: [70, 24, 0x30ff9a], n: [-30, 60, 70, 0x9aff60], e: 0xe0fff0, s: 83 },
    d: function (c, t) {
      var i, x;
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 3; i++) {
        var base = 18 + i * 10, coul = [0x30ff9a, 0x60e0ff, 0xc060ff][i];
        for (x = 0; x <= 100; x += 3) {
          var y = base + Math.sin(x * 0.07 + i * 1.3 + t * 0.9) * 5 + Math.sin(x * 0.02 + i) * 6;
          c.fillStyle = degrade(c, x, y - 2, x, y + 22 + i * 4, [0, rgba(coul, 0.65), 1, rgba(coul, 0)]);
          c.fillRect(x, y, 3.2, 22 + i * 4);
        }
      }
      c.globalCompositeOperation = 'source-over';
      // Montagnes (pas symétriques) et lac.
      poly(c, [0, 72, 14, 56, 24, 64, 40, 44, 54, 62, 64, 54, 78, 66, 90, 50, 100, 60, 100, 74, 0, 74], '#0b1430');
      poly(c, [36, 50, 40, 44, 44, 49], 'rgba(230,240,255,0.8)'); poly(c, [87, 54, 90, 50, 93, 55], 'rgba(230,240,255,0.7)');
      // Lac voilé (les franges et les étoiles du fond restent visibles) et reflet renversé des montagnes.
      c.fillStyle = degrade(c, 0, 74, 0, 100, [0, 'rgba(15,42,74,0.78)', 1, 'rgba(5,10,28,0.86)']); c.fillRect(0, 74, 100, 26);
      poly(c, [0, 76, 14, 86, 24, 81, 40, 94, 54, 83, 64, 88, 78, 81, 90, 91, 100, 85, 100, 74, 0, 74], 'rgba(8,14,40,0.75)');
      // Reflets des rubans : des traits brisés, plus longs et plus vifs vers la droite, qui tremblent.
      c.globalCompositeOperation = 'lighter';
      var rh = hasard(808);
      for (i = 0; i < 26; i++) {
        var ry = 76 + rh() * 23, rx = rh() * 100, lg = 2 + (rx / 100) * 9 + rh() * 3;
        var cr = [0x30ff9a, 0x60e0ff, 0xc060ff][i % 3];
        c.fillStyle = rgba(cr, (0.18 + 0.22 * (1 - (ry - 76) / 24)) * (0.75 + 0.25 * Math.sin(t * 2.4 + i)));
        c.fillRect(rx + Math.sin(t * 1.7 + i) * 0.8, ry, lg, 0.7 + (i % 4) * 0.25);
      }
      c.globalCompositeOperation = 'source-over';
    },
  };

  // 9. Cristaux : un bouquet de prismes facettés, quelques éclats qui brillent.
  P[9] = {
    p: { a: 0x061a3a, b: 0x2a0a44, g: [44, 56, 0x40d0ff], n: [100, -10, 62, 0xd0a0ff], e: 0xe0f8ff, s: 97 },
    d: function (c, t) {
      var cristaux = [[44, 92, 0.05, 9, 58, 0x5ff0ff], [30, 94, -0.42, 6, 40, 0xa070ff], [60, 94, 0.48, 7, 44, 0x70b0ff], [18, 96, -0.75, 4.5, 24, 0xff80e0], [72, 97, 0.85, 4, 22, 0x60ffd0]];
      cristaux.forEach(function (q) {
        c.save(); c.translate(q[0], q[1]); c.rotate(q[2]);
        var w = q[3], h = q[4];
        poly(c, [-w, 0, -w, -h, 0, -h - w * 1.4, 0, 0], rgba(q[5], 0.55));
        poly(c, [w, 0, w, -h, 0, -h - w * 1.4, 0, 0], rgba(q[5], 0.85));
        poly(c, [-w * 0.4, -h * 0.2, -w * 0.4, -h * 0.85, 0, -h - w * 0.6, 0, -h * 0.1], 'rgba(255,255,255,0.35)');
        c.restore();
      });
      c.globalCompositeOperation = 'lighter';
      lueur(c, 44, 70, 26, 0x50e0ff, 0.35);
      var e = [[46, 30, 0], [24, 56, 1.4], [66, 46, 2.6], [36, 78, 3.4]];
      e.forEach(function (q) { var a = Math.max(0, Math.sin(t * 2.2 + q[2])); eclat(c, q[0], q[1], 2 + a * 4, rgba(0xffffff, 0.3 + 0.7 * a)); });
      c.globalCompositeOperation = 'source-over';
    },
  };

  // 10. Oiseau aux grandes ailes, longue queue, croissant de lune en haut à gauche, nuages.
  P[10] = {
    p: { a: 0x1c0638, b: 0x062634, g: [56, 44, 0xff40c0], n: [104, 104, 70, 0x40e0ff], e: 0xffe0f8, s: 101 },
    d: function (c, t) {
      disque(c, 20, 20, 9, 'rgba(255,240,210,0.9)');
      disque(c, 24, 17, 8, '#1c0a36');
      ellipse(c, 74, 80, 18, 4, 0, 'rgba(120,80,200,0.45)'); ellipse(c, 64, 84, 12, 3, 0, 'rgba(120,80,200,0.35)');
      ellipse(c, 16, 62, 12, 3, 0, 'rgba(90,120,220,0.4)');
      c.save(); c.translate(54, 46); c.rotate(-0.2);
      var b = Math.sin(t * 2.6) * 0.35;
      c.globalCompositeOperation = 'lighter';
      // Queue fourchue.
      poly(c, [-10, 2, -34, 14, -26, 6, -36, 4, -10, -2], rgba(0x40e0ff, 0.8));
      // Aile du fond, aile de devant.
      poly(c, [-2, -2, 14, -30 - b * 10, 26, -26 - b * 12, 10, -2], rgba(0xb050ff, 0.7));
      poly(c, [-4, 0, -14, -28 + b * 10, 2, -24 + b * 8, 8, 0], rgba(0xff60c8, 0.9));
      c.globalCompositeOperation = 'source-over';
      ellipse(c, 0, 0, 13, 5, 0, '#ff9ae0');
      ellipse(c, 2, -1.4, 9, 2, 0, 'rgba(255,255,255,0.5)');
      poly(c, [12, -2, 19, 0, 12, 2], '#ffd060');
      c.restore();
    },
  };

  // 11. Montgolfière à fuseaux colorés, sa flamme, une petite au loin, des nuages.
  P[11] = {
    p: { a: 0x2a0a1e, b: 0x081a40, g: [44, 36, 0xff6040], n: [-16, -16, 60, 0xffd060], e: 0xfff0d0, s: 113 },
    d: function (c, t) {
      ellipse(c, 70, 30, 16, 4.5, 0, 'rgba(160,120,220,0.4)'); ellipse(c, 22, 76, 18, 4.5, 0, 'rgba(160,120,220,0.35)');
      var cx = 44, cy = 38, i;
      c.save(); c.beginPath(); c.ellipse(cx, cy, 22, 25, 0, 0, TAU); c.clip();
      var coul = ['#ff4a5a', '#ffd040', '#40c8ff', '#ff8a30', '#b060ff', '#ff4a5a', '#ffd040'];
      for (i = 0; i < 7; i++) {
        c.fillStyle = coul[i]; c.beginPath();
        c.ellipse(cx, cy, 22 - i * 3.3, 25, 0, 0, TAU); c.fill();
      }
      c.fillStyle = degrade(c, cx - 22, cy, cx + 22, cy, [0, 'rgba(255,255,255,0.25)', 0.5, 'rgba(0,0,0,0)', 1, 'rgba(0,0,30,0.5)']);
      c.fillRect(cx - 22, cy - 25, 44, 50);
      c.restore();
      trait(c, [cx - 12, cy + 20, cx - 5, cy + 36], 'rgba(255,230,200,0.7)', 0.6);
      trait(c, [cx + 12, cy + 20, cx + 5, cy + 36], 'rgba(255,230,200,0.7)', 0.6);
      c.fillStyle = '#8a5a30'; c.fillRect(cx - 5, cy + 36, 10, 6);
      c.globalCompositeOperation = 'lighter';
      var f = 0.7 + 0.3 * Math.sin(t * 9);
      ellipse(c, cx, cy + 31, 2.4, 4.5 * f, 0, rgba(0xffc040, 0.9));
      lueur(c, cx, cy + 26, 14, 0xffa030, 0.5 * f);
      c.globalCompositeOperation = 'source-over';
      // Petite montgolfière au loin.
      ellipse(c, 82, 66, 6, 7, 0, '#40e0c0'); ellipse(c, 82, 66, 2.5, 7, 0, '#ffe070');
      c.fillStyle = '#6a4a30'; c.fillRect(80.8, 75, 2.6, 2);
    },
  };

  // 12. Arbre penché, feuillage de grappes lumineuses, lucioles qui clignotent.
  P[12] = {
    p: { a: 0x08202a, b: 0x1c0a30, g: [56, 36, 0x50ff70], n: [-8, 96, 54, 0xc0ff60], e: 0xe0ffd0, s: 127 },
    d: function (c, t) {
      poly(c, [0, 100, 0, 90, 30, 86, 70, 90, 100, 86, 100, 100], '#0a2a1a');
      // Tronc et branches.
      trait(c, [36, 98, 40, 80, 46, 62, 54, 46], '#5a3a40', 6);
      trait(c, [46, 62, 30, 46, 22, 40], '#5a3a40', 3.2);
      trait(c, [50, 52, 68, 40, 80, 38], '#5a3a40', 3);
      trait(c, [54, 46, 58, 30], '#5a3a40', 2.4);
      var g = [[56, 26, 14, 0x40e070], [36, 34, 12, 0x60ff90], [74, 34, 12, 0x30c870], [24, 40, 9, 0x80ff60], [64, 18, 10, 0x50f0a0], [84, 40, 8, 0x70ff80], [46, 18, 9, 0x40d890]];
      c.globalCompositeOperation = 'lighter';
      g.forEach(function (q, k) { disque(c, q[0], q[1], q[2], rgba(q[3], 0.55 + 0.08 * Math.sin(t * 1.5 + k))); });
      lueur(c, 54, 28, 30, 0x60ff80, 0.3);
      var r = hasard(131);
      for (var i = 0; i < 12; i++) {
        var x = r() * 100, y = 44 + r() * 44, a = Math.max(0, Math.sin(t * 1.8 + i * 2.1));
        lueur(c, x, y, 3, 0xfff060, a * 0.9);
      }
      c.globalCompositeOperation = 'source-over';
    },
  };

  // 13. Cascade : une chute qui s'élargit en éventail depuis une corniche, une petite chute à droite,
  // bassin d'écume, falaises éclairées sur leur bord, rochers, fougères, lune.
  P[13] = {
    p: { a: 0x05203a, b: 0x14082e, g: [30, 64, 0x30c0ff], n: [112, 6, 64, 0x60fff0], e: 0xd8f8ff, s: 139 },
    d: function (c, t) {
      var i;
      // Falaises : la grande à gauche, une plus basse à droite ; leur bord est éclairé par l'eau.
      poly(c, [0, 0, 22, 0, 26, 12, 20, 18, 24, 40, 16, 64, 20, 100, 0, 100], '#122040');
      poly(c, [58, 34, 70, 26, 84, 30, 100, 26, 100, 100, 74, 100, 70, 70], '#1b1638');
      trait(c, [22, 0, 26, 12, 20, 18, 24, 40, 16, 64], 'rgba(120,210,255,0.45)', 0.8);
      trait(c, [58, 34, 70, 26, 84, 30, 100, 26], 'rgba(150,220,255,0.5)', 0.8);
      // Strates de la roche, en biais et irrégulières.
      [[0, 30, 18, 34], [0, 52, 17, 50], [2, 76, 18, 82], [72, 46, 100, 40], [70, 62, 100, 66], [74, 84, 100, 78], [80, 96, 100, 92]].forEach(function (l, k) {
        trait(c, [l[0], l[1], (l[0] + l[2]) / 2, (l[1] + l[3]) / 2 + (k % 2 ? 1.5 : -1.5), l[2], l[3]], 'rgba(110,130,200,0.28)', 0.7);
      });
      // Corniche d'où part l'eau.
      poly(c, [18, 14, 50, 12, 54, 16, 20, 19], '#243a66');
      // Grande chute : un éventail de traits courbes, de plus en plus écartés en descendant.
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 12; i++) {
        var u = i / 11, x0 = 22 + u * 30, x1 = 12 + u * 56, xm = x0 + (x1 - x0) * 0.25 + (u - 0.5) * 6;
        var off = (t * 36 + i * 7) % (5 + (i % 3) * 2 + 7);
        c.strokeStyle = rgba(i % 3 === 0 ? 0xc8f6ff : i % 3 === 1 ? 0x58c8ff : 0x2a90ff, 0.42 + 0.3 * (1 - Math.abs(u - 0.4)));
        c.lineWidth = 1.1 + (i % 2) * 0.7;
        c.setLineDash([5 + (i % 3) * 2, 3 + (i % 4)]); c.lineDashOffset = -off;
        c.beginPath(); c.moveTo(x0, 16); c.quadraticCurveTo(xm, 48, x1, 80); c.stroke();
      }
      // Petite chute à droite, plus fine, qui tombe en biais vers le bassin.
      for (i = 0; i < 4; i++) {
        c.strokeStyle = rgba(0x9ae8ff, 0.5); c.lineWidth = 0.9; c.lineDashOffset = -((t * 30 + i * 5) % 9);
        c.setLineDash([4, 5]);
        c.beginPath(); c.moveTo(64 + i * 1.6, 30); c.quadraticCurveTo(60 + i * 2, 56, 56 + i * 3, 82); c.stroke();
      }
      c.setLineDash([]);
      // Écume en haut et brume en bas, qui respirent.
      lueur(c, 36, 17, 14, 0xe0fbff, 0.45);
      lueur(c, 42, 84, 30, 0x9af0ff, 0.45 + 0.1 * Math.sin(t * 1.6));
      lueur(c, 62, 86, 16, 0x9af0ff, 0.3);
      c.globalCompositeOperation = 'source-over';
      // Bassin, ses vagues d'écume et ses rochers.
      ellipse(c, 44, 90, 40, 9, -0.04, 'rgba(36,128,210,0.62)');
      c.globalCompositeOperation = 'lighter';
      for (i = 0; i < 5; i++) { c.strokeStyle = rgba(0xd8faff, 0.32 - i * 0.05); c.lineWidth = 0.7; c.beginPath(); c.ellipse(42 + i * 2, 86 + i * 1.6, 9 + i * 6, 1.6 + i * 0.7, 0, PI * 1.05, PI * 1.95); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
      poly(c, [4, 100, 8, 88, 18, 86, 26, 92, 24, 100], '#1d2b4e');
      poly(c, [66, 100, 70, 90, 80, 92, 86, 100], '#231f44');
      disque(c, 84, 96, 3.4, '#1a1838');
      // Fougères sur la falaise de droite (feuilles en arêtes de poisson, pas symétriques).
      [[80, 30, -0.5, 9], [92, 27, 0.3, 7]].forEach(function (f) {
        c.save(); c.translate(f[0], f[1]); c.rotate(f[2]);
        trait(c, [0, 0, 0, -f[3]], 'rgba(90,220,150,0.8)', 0.7);
        for (var k = 1; k < 5; k++) { var y = -k * f[3] / 5; trait(c, [0, y, -3 + k * 0.4, y - 1.6], 'rgba(90,220,150,0.7)', 0.6); trait(c, [0, y, 2.4 - k * 0.3, y - 1.2], 'rgba(90,220,150,0.7)', 0.6); }
        c.restore();
      });
      disque(c, 86, 10, 4, 'rgba(255,250,220,0.85)'); disque(c, 87.4, 9, 3.2, 'rgba(20,14,46,0.9)');
    },
  };

  // 14. Station spatiale : anneau à rayons, bras de panneaux vers la droite, navette en haut à gauche,
  // bord d'une planète en bas à droite.
  P[14] = {
    p: { a: 0x020c24, b: 0x0a2a3a, g: [50, 46, 0x40a0ff], n: [118, 118, 50, 0x40ffe0], e: 0xe0f0ff, s: 149 },
    d: function (c, t) {
      disque(c, 104, 112, 36, degrade(c, 70, 80, 110, 120, [0, '#2a6aa0', 1, '#06142a']));
      c.save(); c.translate(46, 46); c.rotate(-0.3);
      c.strokeStyle = 'rgba(190,220,255,0.9)'; c.lineWidth = 4;
      c.beginPath(); c.ellipse(0, 0, 24, 10, 0, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(80,140,200,0.9)'; c.lineWidth = 1.2;
      for (var i = 0; i < 6; i++) { var a = i * PI / 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 24, Math.sin(a) * 10); c.stroke(); }
      disque(c, 0, 0, 4, '#d8e8ff');
      // Bras et panneaux.
      c.fillStyle = '#8aa0c0'; c.fillRect(24, -1.2, 26, 2.4);
      for (i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#2a5ad0' : '#3a70f0'; c.fillRect(30 + i * 7, -9, 6, 7); c.fillRect(30 + i * 7, 2, 6, 7); }
      c.restore();
      c.globalCompositeOperation = 'lighter';
      var feux = [[22, 52], [70, 32], [46, 36], [36, 58]];
      feux.forEach(function (q, k) { lueur(c, q[0], q[1], 3, k % 2 ? 0xff5050 : 0x50ff90, 0.5 + 0.5 * Math.sin(t * 3 + k * 1.6)); });
      c.globalCompositeOperation = 'source-over';
      // Navette.
      c.save(); c.translate(18, 20); c.rotate(0.5);
      poly(c, [-6, 2, 6, 0, -6, -2], '#e0e8ff'); poly(c, [-6, 2, -9, 5, -4, 1], '#8aa0c0');
      c.restore();
    },
  };

  // 15. Fusée qui monte vers la droite, flamme qui tremble, traînée de fumée, petite lune.
  P[15] = {
    p: { a: 0x1a0830, b: 0x2a1004, g: [40, 64, 0xff8020], n: [-4, -4, 52, 0x60d0ff], e: 0xfff0e0, s: 163 },
    d: function (c, t) {
      disque(c, 82, 18, 7, '#d8d0f0'); disque(c, 80, 16, 1.6, 'rgba(120,110,160,0.6)'); disque(c, 84.5, 21, 1.2, 'rgba(120,110,160,0.6)');
      // Fumée vers le bas à gauche.
      for (var i = 0; i < 7; i++) disque(c, 30 - i * 4.4, 72 + i * 4.2, 5 + i * 1.3, rgba(0x6a5a8a, 0.5 - i * 0.05));
      c.save(); c.translate(52, 48); c.rotate(0.62);
      var f = 0.8 + 0.2 * Math.sin(t * 14);
      c.globalCompositeOperation = 'lighter';
      poly(c, [-5, 16, 0, 16 + 18 * f, 5, 16], rgba(0xffa020, 0.9));
      poly(c, [-2.6, 16, 0, 16 + 10 * f, 2.6, 16], rgba(0xfff0a0, 0.95));
      lueur(c, 0, 24, 12, 0xff7020, 0.7 * f);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = degrade(c, -7, 0, 7, 0, [0, '#e8e8f8', 0.6, '#b8c0e0', 1, '#6a7090']);
      c.beginPath(); c.moveTo(-7, 16); c.lineTo(-7, -6); c.quadraticCurveTo(0, -26, 7, -6); c.lineTo(7, 16); c.closePath(); c.fill();
      poly(c, [-7, 6, -13, 18, -7, 16], '#ff5a4a'); poly(c, [7, 6, 13, 18, 7, 16], '#ff5a4a');
      disque(c, 0, -2, 3.6, '#3ad0ff'); disque(c, -1, -3, 1.2, 'rgba(255,255,255,0.8)');
      c.fillStyle = '#ff5a4a'; c.fillRect(-7, 8, 14, 2);
      c.restore();
    },
  };

  H.nombre = P.length;
  // Couleur dominante de chaque hologramme (bordure de la plaque, miniature) : celle de sa lueur.
  H.teinte = function (h) { return P[((h % P.length) + P.length) % P.length].p.g[2]; };

  // Peint l'hologramme h dans un carré de S pixels, à l'instant t.
  H.peindre = function (c, h, S, t) {
    var q = P[((h | 0) % P.length + P.length) % P.length];
    c.save();
    c.scale(S / 100, S / 100);
    c.beginPath(); c.rect(0, 0, 100, 100); c.clip();
    fond(c, q.p, t);
    q.d(c, t);
    franges(c, q.p, t);
    balayage(c, t);
    c.restore();
  };
})();
