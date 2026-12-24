/*
 * JEL_2D (version 1) : l'atelier 2D (canvas) des jeux de la boucle de nuit.
 * Mode d'emploi, exemples et pièges : docs/boucle/moteurs.md. Le jeu n'a pas à relire ce fichier.
 *   var M = JEL_2D.monde({ ambiance: 'jour' });  M.boucle(function (dt, t, c) { M.fond(); … });
 * Volumes éclairés, ombres, lueurs, décors à plusieurs plans, personnages, particules, caméra, secousse.
 */
(function () {
  'use strict';
  var J = window.JEL_2D = { version: 1 }, PI = Math.PI, TAU = PI * 2;
  J.borne = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  J.melange = function (a, b, f) { return a + (b - a) * f; };
  J.vers = function (a, b, vitesse, dt) { return b + (a - b) * Math.exp(-vitesse * dt); };
  J.hasard = function (graine) { var s = graine | 0 || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  function grain(x) { var h = Math.imul(x | 0, 374761393); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  J.bruit = function (x) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return grain(i) * (1 - f) + grain(i + 1) * f; };
  J.relief = function (x, n) { var s = 0, p = 1, f = 1, q = 0; for (var i = 0; i < (n || 4); i++) { s += J.bruit(x * f + i * 31.7) * p; q += p; p *= 0.5; f *= 2.1; } return s / q; };
  // Courbes d'animation : f de 0 à 1.
  J.courbes = {
    entre: function (f) { return f * f * (3 - 2 * f); }, sortie: function (f) { return 1 - Math.pow(1 - f, 3); }, depart: function (f) { return f * f * f; },
    elastique: function (f) { return f <= 0 ? 0 : f >= 1 ? 1 : Math.pow(2, -10 * f) * Math.sin((f * 10 - 0.75) * TAU / 3) + 1; },
    depasse: function (f) { var k = 1.9; return 1 + (k + 1) * Math.pow(f - 1, 3) + k * Math.pow(f - 1, 2); },
    rebond: function (f) { var n = 7.5625, d = 2.75; if (f < 1 / d) return n * f * f; if (f < 2 / d) return n * (f -= 1.5 / d) * f + 0.75; if (f < 2.5 / d) return n * (f -= 2.25 / d) * f + 0.9375; return n * (f -= 2.625 / d) * f + 0.984375; }
  };
  // --- Couleurs : '#rrggbb' ---------------------------------------------------------------------
  function rvb(h) { if (typeof h === 'number') return [h >> 16 & 255, h >> 8 & 255, h & 255]; var v = parseInt(h.slice(1, 7), 16); return [v >> 16 & 255, v >> 8 & 255, v & 255]; }
  var memoT = {};
  J.teinte = function (a, b, f) { var k = a + b + (f * 100 | 0), m = memoT[k]; if (m) return m; var x = rvb(a), y = rvb(b); f = J.borne(f, 0, 1); m = '#' + x.map(function (v, i) { return Math.round(v + (y[i] - v) * f).toString(16).padStart(2, '0'); }).join(''); return (memoT[k] = m); };
  J.eclaircir = function (a, f) { return f >= 0 ? J.teinte(a, '#fffaf0', f) : J.teinte(a, '#140a30', -f); };           // les ombres tirent vers le bleu nuit, jamais vers le gris
  J.alpha = function (a, f) { var x = rvb(a); return 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + (+f).toFixed(3) + ')'; };
  // Dessin gardé en image : à utiliser pour tout ce qui ne change pas (décor, objets répétés).
  J.image = function (l, h, dessin, ech) { var k = ech || Math.min(2, window.devicePixelRatio || 1), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(l * k)); cv.height = Math.max(1, Math.ceil(h * k)); var c = cv.getContext('2d'); c.scale(k, k); dessin(c, l, h); cv.l = l; cv.h = h; return cv; };

  // --- Volumes : toute forme pleine reçoit une lumière venue du haut à gauche, un contour et un reflet --
  // volume(c, function (c) { tracé }, couleur, { x, y, r : boîte de la forme (centre et rayon), contour: épaisseur, reflet: 0 à 1, aspect: 'mat'|'brillant'|'metal'|'lumineux', ombre: 0 à 1 })
  J.volume = function (c, trace, couleur, o) {
    o = o || {}; var x = o.x || 0, y = o.y || 0, r = o.r || 20, ry = o.ry || r, a = o.aspect || 'mat', cl = J.eclaircir(couleur, a === 'metal' ? 0.6 : 0.32), fo = J.eclaircir(couleur, a === 'metal' ? -0.42 : -0.3), g;
    c.save(); c.beginPath(); trace(c);
    if (a === 'lumineux') { c.shadowColor = couleur; c.shadowBlur = r * 0.9; c.fillStyle = J.eclaircir(couleur, 0.45); c.fill(); c.restore(); return; }
    if (o.contour !== 0) { c.lineWidth = (o.contour || Math.max(1.5, r * 0.09)) * 2; c.lineJoin = 'round'; c.strokeStyle = o.teinteContour || J.eclaircir(couleur, -0.62); c.stroke(); }
    if (a === 'metal') { g = c.createLinearGradient(x, y - ry, x, y + ry); g.addColorStop(0, cl); g.addColorStop(0.42, couleur); g.addColorStop(0.5, fo); g.addColorStop(0.62, couleur); g.addColorStop(1, cl); }
    else { g = c.createRadialGradient(x - r * 0.35, y - ry * 0.5, r * 0.1, x, y, Math.max(r, ry) * 1.35); g.addColorStop(0, cl); g.addColorStop(0.5, couleur); g.addColorStop(1, fo); }
    c.fillStyle = g; c.fill(); c.clip();
    // Rebond de lumière froide en bas à droite : la forme se détache du sol.
    g = c.createRadialGradient(x - r * 0.25, y - ry * 0.3, Math.max(r, ry) * 0.85, x - r * 0.1, y - ry * 0.12, Math.max(r, ry) * 1.3); g.addColorStop(0, 'rgba(190,220,255,0)'); g.addColorStop(1, 'rgba(190,220,255,' + (o.rebord === undefined ? 0.34 : o.rebord) + ')'); c.fillStyle = g; c.fillRect(x - r * 2, y - ry * 2, r * 4, ry * 4);
    var re = o.reflet === undefined ? (a === 'brillant' ? 0.8 : a === 'metal' ? 0.5 : 0.2) : o.reflet;
    if (re > 0) { c.fillStyle = 'rgba(255,255,255,' + re * 0.75 + ')'; c.beginPath(); c.ellipse(x - r * 0.36, y - ry * 0.55, r * 0.34, ry * 0.17, -0.5, 0, TAU); c.fill(); if (a === 'brillant') { c.beginPath(); c.arc(x + r * 0.06, y - ry * 0.68, r * 0.07, 0, TAU); c.fill(); } }
    c.restore();
  };
  // Tracés prêts pour volume() ou clip() : chacun ajoute au chemin en cours.
  J.traces = {
    boite: function (x, y, l, h, r) { return function (c) { r = Math.min(r === undefined ? Math.min(l, h) * 0.22 : r, l / 2, h / 2); c.moveTo(x + r, y); c.arcTo(x + l, y, x + l, y + h, r); c.arcTo(x + l, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + l, y, r); c.closePath(); }; },
    rond: function (x, y, r, ry) { return function (c) { c.ellipse(x, y, r, ry || r, 0, 0, TAU); }; },
    etoile: function (x, y, r, creux, n) { n = n || 5; return function (c) { for (var i = 0; i <= n * 2; i++) { var a = i * PI / n - PI / 2, q = i % 2 ? r * (creux || 0.52) : r; if (i) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); }; },
    coeur: function (x, y, r) { return function (c) { c.moveTo(x, y + r * 0.9); c.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.8, y - r * 1.25, x, y - r * 0.4); c.bezierCurveTo(x + r * 0.8, y - r * 1.25, x + r * 1.6, y - r * 0.1, x, y + r * 0.9); c.closePath(); }; },
    goutte: function (x, y, r) { return function (c) { c.moveTo(x, y - r * 1.35); c.bezierCurveTo(x + r * 0.35, y - r * 0.7, x + r, y - r * 0.2, x + r, y + r * 0.2); c.arc(x, y + r * 0.2, r, 0, PI); c.bezierCurveTo(x - r, y - r * 0.2, x - r * 0.35, y - r * 0.7, x, y - r * 1.35); c.closePath(); }; },
    gemme: function (x, y, r) { return function (c) { [[-0.55, -0.7], [0.55, -0.7], [1, -0.2], [0, 1], [-1, -0.2]].forEach(function (p, i) { c[i ? 'lineTo' : 'moveTo'](x + p[0] * r, y + p[1] * r); }); c.closePath(); }; },
    // Tache arrondie qui ondule (gelée, bave, nuage, flaque) : souple 0 à 1, phase = temps.
    tache: function (x, y, r, souple, phase, graine) { return function (c) { var n = 14, p = [], i; for (i = 0; i < n; i++) { var a = i / n * TAU, k = r * (1 + (souple === undefined ? 0.12 : souple) * (Math.sin(a * 3 + (phase || 0) * 2.1 + (graine || 0)) * 0.6 + Math.sin(a * 5 - (phase || 0) * 1.7 + (graine || 0) * 2) * 0.4)); p.push([x + Math.cos(a) * k, y + Math.sin(a) * k]); } c.moveTo((p[0][0] + p[n - 1][0]) / 2, (p[0][1] + p[n - 1][1]) / 2); for (i = 0; i < n; i++) { var q = p[(i + 1) % n]; c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + q[0]) / 2, (p[i][1] + q[1]) / 2); } c.closePath(); }; }
  };
  // Lueur douce (additive) et ombre de contact : images gardées par couleur.
  var lueurs = {};
  J.lueur = function (c, x, y, r, couleur, force) { var k = couleur || '#ffffff', im = lueurs[k] || (lueurs[k] = J.image(128, 128, function (d) { var g = d.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, J.alpha(k, 0.95)); g.addColorStop(0.25, J.alpha(k, 0.42)); g.addColorStop(0.6, J.alpha(k, 0.1)); g.addColorStop(1, J.alpha(k, 0)); d.fillStyle = g; d.fillRect(0, 0, 128, 128); }, 1)), a = c.globalAlpha, m = c.globalCompositeOperation; c.globalAlpha = a * (force === undefined ? 1 : Math.min(1, force)); c.globalCompositeOperation = 'lighter'; c.drawImage(im, x - r, y - r, r * 2, r * 2); c.globalAlpha = a; c.globalCompositeOperation = m; };
  var imO = null;
  J.ombre = function (c, x, y, l, h, force) { imO = imO || J.image(128, 64, function (d) { d.scale(1, 0.5); var g = d.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(16,10,44,.62)'); g.addColorStop(0.55, 'rgba(16,10,44,.36)'); g.addColorStop(1, 'rgba(16,10,44,0)'); d.fillStyle = g; d.fillRect(0, 0, 128, 128); }, 1); var a = c.globalAlpha; c.globalAlpha = a * (force === undefined ? 1 : force); c.drawImage(imO, x - l / 2, y - (h || l * 0.3) / 2, l, h || l * 0.3); c.globalAlpha = a; };
  // Ressort d'écrasement : r.choc(1) à l'atterrissage, r.choc(-1) au saut ; r.maj(dt) ; c.scale(r.x, r.y).
  J.ressort = function () { var e = 0, v = 0; return { x: 1, y: 1, choc: function (f) { v += (f === undefined ? 1 : f) * 7; }, maj: function (dt) { v += (-e * 190 - v * 13) * dt; e = J.borne(e + v * dt, -0.42, 0.42); this.y = 1 - e; this.x = 1 / this.y; } }; };

  // --- Ambiances : mêmes noms que l'atelier 3D ------------------------------------------------------
  J.AMBIANCES = {
    jour: { haut: '#2f8fea', bas: '#c4ecff', astre: '#fff6d2', plans: ['#9fd0ee', '#7cc08f', '#58a85c'], sol: ['#8fd45e', '#4f9e48'], nuages: 0.9, bords: 0.16 },
    matin: { haut: '#6db0ea', bas: '#ffe2bf', astre: '#fff0c0', plans: ['#e8c3b4', '#c2a98c', '#93a565'], sol: ['#b8cf6a', '#7a9a48'], nuages: 0.8, bords: 0.18 },
    soir: { haut: '#40307e', bas: '#ff9e62', astre: '#ffe08a', plans: ['#b0608a', '#74417a', '#4a2f62'], sol: ['#7d5a72', '#3d2850'], nuages: 0.8, bords: 0.28 },
    nuit: { haut: '#0b1238', bas: '#3a5aa8', astre: '#eef2ff', plans: ['#2f4a8c', '#223a70', '#182a56'], sol: ['#3a5c86', '#16284e'], nuages: 0.25, etoiles: 1, bords: 0.32 },
    neige: { haut: '#5fa8e2', bas: '#eef8ff', astre: '#fff8e0', plans: ['#c2dcf2', '#a3c6e6', '#86b0d8'], sol: ['#ffffff', '#b4d2ee'], nuages: 0.6, bords: 0.16 },
    desert: { haut: '#3f98dc', bas: '#ffe8b4', astre: '#fff4c8', plans: ['#f0c48a', '#dea062', '#c07e48'], sol: ['#f6cf86', '#c98b4c'], nuages: 0.2, bords: 0.2 },
    orage: { haut: '#1c2740', bas: '#7d8fa8', astre: '#dfe8f5', plans: ['#5c6c86', '#465670', '#333f56'], sol: ['#5f7468', '#2f3d42'], nuages: 1, bords: 0.34 },
    grotte: { haut: '#171026', bas: '#51386e', astre: null, plans: ['#45305e', '#33234a', '#241836'], sol: ['#7a5a72', '#2e1f3e'], nuages: 0, bords: 0.42, roches: true },
    horreur: { haut: '#12102a', bas: '#7a4f78', astre: '#f4e9c8', plans: ['#4f3a66', '#382a50', '#251c3a'], sol: ['#5a4a5e', '#231a34'], nuages: 0.5, etoiles: 0.35, bords: 0.44 },
    espace: { haut: '#070618', bas: '#3a2474', astre: '#ffe9c0', plans: null, sol: ['#6a5a9a', '#2a2050'], nuages: 0, etoiles: 1, bords: 0.3 },
    neon: { haut: '#0c0624', bas: '#8a2a9e', astre: '#ff7ac8', plans: ['#4a1c74', '#33145a', '#1f0c40'], sol: ['#5a2a8c', '#1c0c3c'], nuages: 0, etoiles: 0.5, bords: 0.36, ville: true },
    bonbon: { haut: '#8f7bf0', bas: '#ffd6ee', astre: '#fff4d8', plans: ['#d8b0f0', '#c394e4', '#a97ad8'], sol: ['#ffb4dc', '#d678b4'], nuages: 1, bords: 0.12 },
    ocean: { haut: '#1b7ad0', bas: '#bff4f6', astre: '#fff6d2', plans: ['#8fd4e6', '#5cb8d2', '#3a9cc0'], sol: ['#ffe6a8', '#d8a860'], nuages: 0.8, bords: 0.16 },
    abysses: { haut: '#1a86b8', bas: '#06264e', astre: null, plans: ['#125a8a', '#0d4470', '#093056'], sol: ['#2a6a86', '#0a2a4a'], nuages: 0, bords: 0.36, rayons: true }
  };

  // --- Personnages : même recette que l'atelier 3D ----------------------------------------------------
  // creature({ corps: 'oeuf'|'boule'|'cube'|'haricot'|'goutte'|'fantome', couleur, ventre, oreilles: 'rondes'|'pointues'|'longues'|'cornes'|'antennes', chapeau: 'casque'|'couronne'|'pointu'|'haut',
  //   accent, yeux: 1|2|3, bras, pieds, queue, joues, aspect }) → { maj(dt, { vitesse, air, effort }), dessiner(c, x, y, taille, { sens: 1|-1, angle, ombre }), humeur(nom), regarder(x, y), choc(f) }
  // x, y : point sous les pieds ; taille : hauteur en pixels.
  J.creature = function (o) {
    o = o || {}; var co = o.couleur || '#ff8a4c', ve = o.ventre === undefined ? J.eclaircir(co, 0.55) : o.ventre, ac = o.accent || '#ffd34d', fo = o.corps || 'oeuf', fonce = J.eclaircir(co, -0.6), r = J.ressort();
    var L = fo === 'haricot' ? 0.27 : fo === 'cube' ? 0.36 : 0.37, H = fo === 'haricot' ? 0.88 : fo === 'boule' || fo === 'cube' ? 0.72 : 0.82, pied = o.pieds === false || fo === 'fantome' ? 0 : 0.09, yc = -(pied + H / 2);
    var e = { ph: Math.random() * 6, t: Math.random() * 9, v: 0, air: 0, ef: 0, cl: 1 + Math.random() * 3, fe: 0, hum: 'calme', lx: 0, ly: 0, rx: 0, ry: 0 };
    var HUM = { calme: [0, 0, 1, 0], joie: [0, 0, 1.6, 0], peur: [0, -0.35, 0, 0.9], surprise: [0, 0, 0, 1.3], colere: [0.34, 0.5, -0.8, 0], triste: [0.32, -0.5, -1, 0], effort: [0.45, 0.25, 0.6, 0], dort: [1, 0, 0.5, 0], ko: [0.65, 0, 0, 0.8] };
    function corps(c) {
      if (fo === 'cube') J.traces.boite(-L, yc - H / 2, L * 2, H, 0.17)(c); else if (fo === 'haricot') J.traces.boite(-L, yc - H / 2, L * 2, H, L)(c); else if (fo === 'boule') c.ellipse(0, yc, L, H / 2, 0, 0, TAU);
      else if (fo === 'fantome') { c.moveTo(-L, yc + H / 2); c.lineTo(-L, yc); c.bezierCurveTo(-L, yc - H * 0.68, L, yc - H * 0.68, L, yc); c.lineTo(L, yc + H / 2); for (var i = 0; i < 4; i++) { var x0 = L - (i + 0.5) * L / 2; c.quadraticCurveTo(x0 + L * 0.13, yc + H / 2 - 0.12 - Math.sin(e.t * 5 + i) * 0.03, L - (i + 1) * L / 2, yc + H / 2 + Math.sin(e.t * 5 + i * 1.3) * 0.03); } c.closePath(); }
      else { var p = fo === 'goutte' ? 0.42 : 0.72; c.moveTo(0, yc - H / 2); c.bezierCurveTo(L * p, yc - H / 2, L, yc - H * 0.12, L, yc + H * 0.1); c.bezierCurveTo(L, yc + H * 0.4, L * 0.6, yc + H / 2, 0, yc + H / 2); c.bezierCurveTo(-L * 0.6, yc + H / 2, -L, yc + H * 0.4, -L, yc + H * 0.1); c.bezierCurveTo(-L, yc - H * 0.12, -L * p, yc - H / 2, 0, yc - H / 2); c.closePath(); }
    }
    function vol(c, trace, coul, x, y, rr, ry, plus) { J.volume(c, trace, coul, Object.assign({ x: x, y: y, r: rr, ry: ry, contour: 0.026, teinteContour: fonce, reflet: 0 }, plus || {})); }
    function rond(c, x, y, rr, ry, coul, plus) { vol(c, J.traces.rond(x, y, rr, ry), coul, x, y, rr, ry, plus); }
    // Ce qui ne bouge pas (corps, ventre, oreilles, chapeau, pieds, mains) est gardé en image : dix personnages ne coûtent presque rien.
    var cache = {};
    function garde(nom, k, x0, y0, l, h, dessin) { var q = cache[nom], e2 = Math.min(3, k * Math.min(2, window.devicePixelRatio || 1) / 100); if (!q || q.e < e2 * 0.8 || q.e > e2 * 1.9) { q = cache[nom] = { e: e2, im: J.image(l * 100, h * 100, function (d) { d.scale(100, 100); d.translate(-x0, -y0); dessin(d); }, e2) }; } return q.im; }
    function pose(c, im, x0, y0, l, h) { c.drawImage(im, x0, y0, l, h); }
    var P = { largeur: L * 2, hauteur: pied + H };
    P.humeur = function (n) { e.hum = HUM[n] ? n : 'calme'; return P; };
    P.regarder = function (x, y) { e.lx = J.borne(x, -1, 1); e.ly = J.borne(y || 0, -1, 1); return P; };
    P.choc = function (f) { r.choc(f); return P; };
    P.maj = function (dt, a) { a = a || {}; e.t += dt; e.v = J.vers(e.v, J.borne(a.vitesse || 0, 0, 1.6), 10, dt); e.air = J.vers(e.air, a.air ? 1 : 0, 14, dt); e.ef = J.vers(e.ef, a.effort || 0, 10, dt); if (e.v > 0.03) e.ph += dt * (5 + e.v * 9); r.maj(dt); e.cl -= dt; if (e.cl < 0) { e.fe = 1; e.cl = 1.6 + Math.random() * 3.4; } e.fe = Math.max(0, e.fe - dt * 6.5); e.rx = J.vers(e.rx, e.lx, 9, dt); e.ry = J.vers(e.ry, e.ly, 9, dt); return P; };
    P.dessiner = function (c, x, y, taille, q) {
      q = q || {}; var k = taille / P.hauteur, m = e.v * (1 - e.air), s = Math.sin(e.ph), h = HUM[e.hum], hy = yc - H / 2, i, so = Math.sin(e.t * 2.1) * 0.014 * (1 - Math.min(1, m)), tr = e.hum === 'peur' ? Math.sin(e.t * 46) * 0.014 : 0, dy = -Math.abs(s) * 0.07 * m;
      if (q.ombre !== false) J.ombre(c, x, (q.ySol === undefined ? y : q.ySol), taille * L * 2.7, taille * L * 0.8, q.ySol === undefined ? 1 : J.borne(1 - (q.ySol - y) / (taille * 3), 0.25, 1));
      c.save(); c.translate(x, y); if (q.angle) { c.translate(0, yc * k); c.rotate(q.angle); c.translate(0, -yc * k); } c.scale(k * (q.sens || 1) * r.x * (1 - so), k * r.y * (1 + so));
      if (o.queue) { c.lineCap = 'round'; c.lineWidth = 0.13; c.strokeStyle = fonce; c.beginPath(); c.moveTo(-L * 0.7, yc + H * 0.3 + dy); c.quadraticCurveTo(-L * 1.7, yc + H * 0.34 + dy, -L * 1.6, yc - H * 0.04 + dy + Math.sin(e.t * 5) * 0.05); c.stroke(); c.lineWidth = 0.08; c.strokeStyle = co; c.stroke(); }
      if (pied) for (i = 0; i < 2; i++) { var f = Math.sin(e.ph + (i ? PI : 0)); pose(c, garde('pied', k, -0.17, -0.12, 0.34, 0.24, function (d) { rond(d, 0, 0, 0.125, 0.075, o.chaussures || J.eclaircir(co, -0.24)); }), (i ? 1 : -1) * L * 0.46 + Math.cos(e.ph + (i ? PI : 0)) * 0.13 * m - 0.17, -0.05 - Math.max(0, f) * 0.12 * m - 0.12, 0.34, 0.24); }
      c.save(); c.translate(tr, dy); c.rotate((0.1 * m - 0.08 * e.air) + s * 0.05 * m);
      var bras = function (cote) { if (o.bras === false) return; c.save(); c.translate(cote * L * 0.9, yc + H * 0.06); c.rotate(-cote * (0.55 + e.air * 1.7 + (e.hum === 'joie' ? 1.9 + Math.sin(e.t * 11 + cote) * 0.35 : 0) + (e.hum === 'peur' ? 1.3 : 0)) - s * 0.8 * m * cote - e.ef * 1.3 * cote); c.lineCap = 'round'; c.strokeStyle = fonce; c.lineWidth = 0.15; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 0.2); c.stroke(); c.strokeStyle = J.eclaircir(co, -0.08); c.lineWidth = 0.1; c.stroke(); pose(c, garde('main', k, -0.12, -0.12, 0.24, 0.24, function (d) { rond(d, 0, 0, 0.075, 0.075, o.gants || J.eclaircir(co, 0.12)); }), -0.12, 0.1, 0.24, 0.24); c.restore(); };
      bras(-1);
      var tronc = function (c) { for (var i = -1; i < 2; i += 2) {
        if (o.oreilles === 'rondes') { rond(c, i * L * 0.72, hy + 0.06, 0.13, 0.13, co); c.fillStyle = ve || ac; c.beginPath(); c.arc(i * L * 0.72, hy + 0.06, 0.07, 0, TAU); c.fill(); }
        if (o.oreilles === 'pointues' || o.oreilles === 'longues') { var lo = o.oreilles === 'longues'; c.save(); c.translate(i * L * (lo ? 0.4 : 0.62), hy + (lo ? 0.06 : 0.1)); c.rotate(i * (lo ? 0.16 : 0.32)); vol(c, function (d) { d.moveTo(-0.1, 0.06); d.quadraticCurveTo(lo ? -0.12 : -0.08, lo ? -0.3 : -0.14, 0, lo ? -0.46 : -0.28); d.quadraticCurveTo(lo ? 0.12 : 0.08, lo ? -0.3 : -0.14, 0.1, 0.06); d.closePath(); }, co, 0, -0.15, 0.2); c.fillStyle = ve || ac; c.beginPath(); c.ellipse(0, lo ? -0.18 : -0.07, 0.04, lo ? 0.19 : 0.09, 0, 0, TAU); c.fill(); c.restore(); }
        if (o.oreilles === 'cornes') vol(c, function (d) { d.moveTo(i * L * 0.4, hy + 0.12); d.quadraticCurveTo(i * L * 1.15, hy + 0.1, i * L * 0.95, hy - 0.22); d.quadraticCurveTo(i * L * 0.75, hy - 0.02, i * L * 0.2, hy + 0.05); d.closePath(); }, '#fff0d4', i * L * 0.7, hy, 0.18);
        if (o.oreilles === 'antennes') { c.strokeStyle = fonce; c.lineWidth = 0.035; c.beginPath(); c.moveTo(i * 0.1, hy + 0.04); c.quadraticCurveTo(i * 0.12, hy - 0.16, i * 0.22, hy - 0.22); c.stroke(); rond(c, i * 0.22, hy - 0.23, 0.055, 0.055, ac, { aspect: 'brillant', reflet: 0.7 }); }
      }
      vol(c, corps, co, 0, yc, L, H / 2, { aspect: o.aspect || 'mat', reflet: o.aspect === 'brillant' ? 0.75 : 0.16, contour: 0.03 });
      if (ve) { c.save(); c.beginPath(); corps(c); c.clip(); c.fillStyle = ve; c.globalAlpha *= 0.92; c.beginPath(); c.ellipse(0, yc + H * 0.34, L * 0.7, H * 0.27, 0, 0, TAU); c.fill(); c.restore(); } };
      if (fo === 'fantome') tronc(c); else pose(c, garde('tronc', k, -0.65, hy - 0.6, 1.3, H + 0.75, tronc), -0.65, hy - 0.6, 1.3, H + 0.75);
      // Visage
      var nY = o.yeux || 2, rY = (nY === 1 ? 0.17 : nY === 3 ? 0.085 : 0.115) * (o.tailleYeux || 1), yY = yc - H * 0.12, vx = 0.045 * e.rx, fer = Math.max(h[0], Math.sin(Math.min(1, e.fe) * PI)), px = [];
      for (i = 0; i < nY; i++) px.push(nY === 1 ? 0 : nY === 2 ? (i ? 1 : -1) * rY * 1.1 : (i - 1) * rY * 1.95);
      px.forEach(function (ex, n) {
        var ey = yY - (nY === 3 && n === 1 ? rY * 0.6 : 0); c.save(); c.beginPath(); c.ellipse(ex + vx, ey, rY, rY * 1.16, 0, 0, TAU); c.lineWidth = 0.028; c.strokeStyle = fonce; c.stroke(); c.fillStyle = '#ffffff'; c.fill(); c.clip();
        var ir = rY * (e.hum === 'peur' || e.hum === 'surprise' ? 0.42 : e.hum === 'joie' ? 0.74 : 0.64), ix = ex + vx + e.rx * rY * 0.36, iy = ey + e.ry * rY * 0.36 + rY * 0.06; c.fillStyle = o.iris || '#1c1a2e'; c.beginPath(); c.ellipse(ix, iy, ir, ir * 1.08, 0, 0, TAU); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(ix - ir * 0.32, iy - ir * 0.36, ir * 0.34, 0, TAU); c.arc(ix + ir * 0.34, iy + ir * 0.36, ir * 0.15, 0, TAU); c.fill();
        c.fillStyle = 'rgba(40,30,90,.16)'; c.fillRect(ex - rY * 2, ey - rY * 1.3, rY * 4, rY * 0.55);
        if (fer > 0.01) { c.translate(ex + vx, ey - rY * 1.2 + fer * rY * 2.4); var cote = nY === 1 ? 0 : n === 0 ? 1 : n === nY - 1 ? -1 : 0; c.rotate(cote * h[1]); c.fillStyle = J.eclaircir(co, -0.1); c.fillRect(-rY * 2.4, -rY * 4, rY * 4.8, rY * 4); c.strokeStyle = fonce; c.lineWidth = 0.03; c.beginPath(); c.moveTo(-rY * 2.4, 0); c.lineTo(rY * 2.4, 0); c.stroke(); }
        c.restore();
      });
      if (o.joues !== false) { c.fillStyle = 'rgba(255,90,120,.42)'; for (i = -1; i < 2; i += 2) { c.beginPath(); c.ellipse(i * Math.min(L * 0.72, rY * 2.4) + vx, yY + rY * 1.45, 0.055, 0.036, 0, 0, TAU); c.fill(); } }
      var yB = yY + rY * 1.55; c.lineCap = 'round'; c.strokeStyle = '#4a1830'; c.lineWidth = 0.03;
      if (h[3] > 0) { c.fillStyle = '#4a1830'; c.beginPath(); c.ellipse(vx, yB + 0.035, 0.05 * h[3], 0.065 * h[3], 0, 0, TAU); c.fill(); c.fillStyle = '#ff7a8c'; c.beginPath(); c.ellipse(vx, yB + 0.065 * h[3] + 0.02, 0.03 * h[3], 0.026 * h[3], 0, 0, TAU); c.fill(); }
      else if (h[2] > 1.2) { c.fillStyle = '#4a1830'; c.beginPath(); c.arc(vx, yB, 0.095, 0, PI); c.closePath(); c.fill(); c.fillStyle = '#ff7a8c'; c.beginPath(); c.ellipse(vx, yB + 0.07, 0.05, 0.026, 0, 0, TAU); c.fill(); }
      else { c.beginPath(); if (h[2] > 0) c.arc(vx, yB - 0.02, 0.07, 0.35, PI - 0.35); else c.arc(vx, yB + 0.08, 0.07, PI + 0.4, TAU - 0.4); c.stroke(); }
      var coiffe = function (c) {
      if (o.chapeau === 'casque') { vol(c, function (d) { d.moveTo(-L * 0.98, hy + 0.2); d.bezierCurveTo(-L * 0.9, hy - 0.2, L * 0.9, hy - 0.2, L * 0.98, hy + 0.2); d.closePath(); }, ac, 0, hy + 0.05, L, 0.18, { aspect: 'brillant', reflet: 0.6 }); vol(c, J.traces.boite(-L * 1.12, hy + 0.17, L * 2.24, 0.065, 0.03), J.eclaircir(ac, -0.12), 0, hy + 0.2, L, 0.05); }
      if (o.chapeau === 'couronne') vol(c, function (d) { d.moveTo(-0.2, hy + 0.08); d.lineTo(-0.24, hy - 0.16); d.lineTo(-0.11, hy - 0.05); d.lineTo(0, hy - 0.22); d.lineTo(0.11, hy - 0.05); d.lineTo(0.24, hy - 0.16); d.lineTo(0.2, hy + 0.08); d.closePath(); }, ac, 0, hy - 0.05, 0.22, 0.14, { aspect: 'metal' });
      if (o.chapeau === 'pointu') { vol(c, function (d) { d.moveTo(-0.23, hy + 0.08); d.quadraticCurveTo(-0.08, hy - 0.2, 0.14, hy - 0.46); d.quadraticCurveTo(0.12, hy - 0.16, 0.23, hy + 0.08); d.closePath(); }, ac, 0, hy - 0.1, 0.24, 0.26); rond(c, 0, hy + 0.08, 0.38, 0.055, J.eclaircir(ac, -0.1)); }
      if (o.chapeau === 'haut') { vol(c, J.traces.boite(-0.2, hy - 0.34, 0.4, 0.42, 0.05), ac, 0, hy - 0.14, 0.22, 0.22); c.fillStyle = '#ff5a5a'; c.fillRect(-0.2, hy - 0.05, 0.4, 0.08); rond(c, 0, hy + 0.07, 0.35, 0.05, ac); }
      }; if (o.chapeau) pose(c, garde('coiffe', k, -0.6, hy - 0.6, 1.2, 1, coiffe), -0.6, hy - 0.6, 1.2, 1);
      bras(1); c.restore(); c.restore(); return P;
    };
    return P;
  };

  // --- Particules : dessins gardés en image, mêmes noms que l'atelier 3D ----------------------------------
  function dessinP(nom, coul) { return J.image(48, 48, function (c) {
    c.translate(24, 24); var r = 21, g, k; c.fillStyle = c.strokeStyle = coul; c.lineCap = c.lineJoin = 'round';
    if (nom === 'eclat' || nom === 'rond') { g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, nom === 'eclat' ? '#ffffff' : coul); g.addColorStop(nom === 'eclat' ? 0.25 : 0.55, J.alpha(coul, nom === 'eclat' ? 0.85 : 0.8)); g.addColorStop(1, J.alpha(coul, 0)); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); }
    else if (nom === 'fumee') { [[0, 0, 0.72], [-0.36, 0.1, 0.5], [0.36, 0.06, 0.52], [0.05, -0.36, 0.5]].forEach(function (b) { g = c.createRadialGradient(b[0] * r, (b[1] - 0.12) * r, 0, b[0] * r, b[1] * r, b[2] * r); g.addColorStop(0, J.eclaircir(coul, 0.4)); g.addColorStop(0.6, J.alpha(coul, 0.62)); g.addColorStop(1, J.alpha(coul, 0)); c.fillStyle = g; c.beginPath(); c.arc(b[0] * r, b[1] * r, b[2] * r, 0, TAU); c.fill(); }); }
    else if (nom === 'etoile') J.volume(c, J.traces.etoile(0, 0, r * 0.9), coul, { r: r, contour: 1.6 }); else if (nom === 'coeur') J.volume(c, J.traces.coeur(0, 0, r * 0.72), coul, { r: r * 0.8, contour: 1.6, aspect: 'brillant' });
    else if (nom === 'papier') { c.fillRect(-r * 0.75, -r * 0.45, r * 1.5, r * 0.9); c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(-r * 0.75, -r * 0.45, r * 1.5, r * 0.36); }
    else if (nom === 'goutte') J.volume(c, J.traces.goutte(0, 2, r * 0.6), coul, { r: r * 0.7, contour: 0, aspect: 'brillant' });
    else if (nom === 'feuille' || nom === 'plume') { c.rotate(0.7); c.beginPath(); c.ellipse(0, 0, r * (nom === 'plume' ? 0.24 : 0.42), r * 0.95, 0, 0, TAU); c.fill(); c.strokeStyle = J.eclaircir(coul, -0.3); c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -r * 0.7); c.lineTo(0, r * 0.95); c.stroke(); }
    else if (nom === 'flocon') { c.lineWidth = 3; for (k = 0; k < 6; k++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r * 0.9); c.moveTo(-5, -r * 0.8); c.lineTo(0, -r * 0.55); c.lineTo(5, -r * 0.8); c.stroke(); } }
    else if (nom === 'bulle') { c.fillStyle = J.alpha(coul, 0.22); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, r * 0.88, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-r * 0.36, -r * 0.4, r * 0.22, r * 0.13, -0.7, 0, TAU); c.fill(); }
    else if (nom === 'croix') { c.fillRect(-r * 0.9, -r * 0.27, r * 1.8, r * 0.54); c.fillRect(-r * 0.27, -r * 0.9, r * 0.54, r * 1.8); }
    else if (nom === 'flamme') { g = c.createRadialGradient(0, r * 0.35, 0, 0, r * 0.2, r); g.addColorStop(0, '#fff6d0'); g.addColorStop(0.45, coul); g.addColorStop(1, J.alpha(coul, 0)); c.fillStyle = g; c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.3, -r * 0.5, r * 0.75, -r * 0.1, r * 0.6, r * 0.45); c.bezierCurveTo(r * 0.4, r, -r * 0.4, r, -r * 0.6, r * 0.45); c.bezierCurveTo(-r * 0.75, -r * 0.1, -r * 0.2, -r * 0.3, 0, -r); c.fill(); }
    else if (nom === 'eclair') { c.beginPath(); [[0.15, -1], [-0.55, 0.12], [-0.05, 0.12], [-0.2, 1], [0.55, -0.2], [0.05, -0.2]].forEach(function (p) { c.lineTo(p[0] * r, p[1] * r); }); c.closePath(); c.fill(); }
    else J.volume(c, J.traces.boite(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24, 3), coul, { r: r * 0.8, contour: 1.4 });
  }, 1); }
  // Recettes : dessins, nombre, vitesse, montée, pesanteur, frottement, vie, tailles (en unités : voir M.u), couleurs, lumineux, rotation, étirement.
  J.ECLATS = {
    poussiere: { d: ['fumee'], n: 8, v: 9, m: 4, g: -2, f: 3, vie: 0.6, t: [3, 8], c: ['#f6ead2'], a: 0.75 }, fumee: { d: ['fumee'], n: 8, v: 4, m: 9, g: -5, f: 1.6, vie: 1.3, t: [4, 14], c: ['#8b8fa0', '#a9adba'], a: 0.6 },
    etincelles: { d: ['eclat'], n: 16, v: 42, m: 8, g: 60, f: 1.4, vie: 0.55, t: [3, 0.8], c: ['#ffc65a', '#fff0b0'], lum: 1, etire: 0.045 }, etoiles: { d: ['etoile'], n: 9, v: 24, m: 16, g: 40, f: 1.5, vie: 0.95, t: [5, 1.6], c: ['#ffd94a', '#fff1a0'], r: 5 },
    confettis: { d: ['papier', 'carre'], n: 44, v: 34, m: 40, g: 40, f: 1.9, vie: 2.2, t: [3.4, 2.8], c: ['#ff5a7a', '#ffd34d', '#4fd2ff', '#7ee081', '#b48cff'], r: 9 }, feu: { d: ['flamme'], n: 10, v: 6, m: 16, g: -14, f: 1.4, vie: 0.6, t: [8, 2], c: ['#ff7a1a', '#ffc23a', '#ff4a1a'], lum: 1 },
    explosion: { d: ['fumee', 'eclat'], n: 24, v: 38, m: 8, g: -4, f: 3.4, vie: 0.7, t: [9, 18], c: ['#ffa53a', '#ff5a2a', '#ffe08a'], lum: 1 }, eau: { d: ['goutte', 'rond'], n: 16, v: 20, m: 28, g: 90, f: 0.5, vie: 0.8, t: [3.6, 1.6], c: ['#9fe6ff', '#5cc8f5'], a: 0.95 },
    bulles: { d: ['bulle'], n: 9, v: 5, m: 9, g: -9, f: 1.5, vie: 1.5, t: [2, 4.6], c: ['#d8f6ff'] }, coeurs: { d: ['coeur'], n: 7, v: 9, m: 14, g: -4, f: 1.6, vie: 1.2, t: [5, 2.4], c: ['#ff5a86', '#ff93b4'] },
    feuilles: { d: ['feuille'], n: 11, v: 16, m: 16, g: 18, f: 2.2, vie: 1.5, t: [4.4, 3.2], c: ['#7ec850', '#a9dc62', '#e0b04a'], r: 6 }, plumes: { d: ['plume'], n: 10, v: 15, m: 12, g: 9, f: 2.8, vie: 1.8, t: [4.6, 3.6], c: ['#ffffff', '#f4ead6'], r: 4 },
    neige: { d: ['flocon', 'rond'], n: 15, v: 18, m: 16, g: 32, f: 1.8, vie: 0.95, t: [3.8, 1.6], c: ['#ffffff', '#d9f0ff'], r: 3 }, debris: { d: ['carre'], n: 13, v: 28, m: 28, g: 95, f: 0.4, vie: 0.95, t: [4, 2.2], c: ['#a9764a', '#7d5532', '#c99a68'], r: 9 },
    eclairs: { d: ['eclair'], n: 7, v: 18, m: 6, g: 0, f: 3, vie: 0.4, t: [8, 5], c: ['#9fe8ff', '#ffffff'], lum: 1, r: 4 }, magie: { d: ['etoile', 'eclat'], n: 18, v: 14, m: 10, g: -8, f: 1.8, vie: 1.1, t: [4, 0.6], c: ['#c79bff', '#8fe3ff', '#ffb0f0'], lum: 1, r: 4 }, soin: { d: ['croix'], n: 7, v: 6, m: 12, g: -4, f: 1.4, vie: 1, t: [4, 2.2], c: ['#86f08c', '#d2ffd0'], lum: 1 }
  };

  // --- Le monde : toile, boucle, caméra, décor, effets ------------------------------------------------------
  J.monde = function (o) {
    o = o || {}; var dans = o.dans || document.body, cv = document.createElement('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none'; dans.insertBefore(cv, dans.firstChild);
    var c = cv.getContext('2d', { alpha: false }), pose = !!(window.JEL_AFFICHE || window.JEL_APERCU), M = { c: c, toile: cv, l: 1, h: 1, u: 1, temps: 0, vitesse: 1, camera: { x: 0, y: 0, zoom: 1, angle: 0 } }, amb = J.AMBIANCES.jour, k = 1, finesse = 1;
    var p = [], traits = [], ondes = [], textes = [], trauma = 0, alerte = 0, coulA = '#ff2030', fige = 0, lent = { f: 1, t: 0 }, arrete = false, fn = null, ref = 0, imFond = null, imPlans = [], imBords = null, mes = [], graine = o.graine || 7;
    // Mesures : M.l × M.h en pixels d'écran ; M.u : l'unité (1 % du petit côté utile), à employer pour toutes les tailles.
    M.mesurer = function () { var l = dans === document.body ? window.innerWidth : dans.clientWidth, h = dans === document.body ? window.innerHeight : dans.clientHeight, d = Math.min(2, window.devicePixelRatio || 1) * finesse; if (l < 2 || h < 2 || l === M.l && h === M.h && d === k) return; M.l = l; M.h = h; k = d; M.u = Math.min(l, h * 0.72) / 100; cv.width = Math.round(l * d); cv.height = Math.round(h * d); imFond = null; imPlans = []; imBords = null; if (M.quandTaille) M.quandTaille(l, h); };
    M.ambiance = function (a) { amb = typeof a === 'object' && a ? Object.assign({}, J.AMBIANCES[a.base] || J.AMBIANCES.jour, a) : J.AMBIANCES[a] || J.AMBIANCES.jour; M.couleurs = amb; imFond = null; imPlans = []; imBords = null; return M; };
    M.ambiance(o.ambiance || 'jour');

    // Fond : ciel, astre, étoiles, nuages, puis trois plans de relief qui défilent moins vite que le jeu.
    // fond({ x: défilement, horizon: 0 à 1 (bas du décor), relief: 'collines'|'montagnes'|'foret'|'ville'|'roches' })
    M.fond = function (r) {
      r = r || {}; var l = M.l, h = M.h, ho = Math.round(h * (r.horizon === undefined ? 0.72 : r.horizon)), x = r.x || 0, cle = ho + (r.relief || '');
      if (!imFond || imFond.cle !== cle) {
        imFond = J.image(l, h, function (d) {
          var g = d.createLinearGradient(0, 0, 0, ho); g.addColorStop(0, amb.haut); g.addColorStop(1, amb.bas); d.fillStyle = g; d.fillRect(0, 0, l, h); var al = J.hasard(graine), i;
          if (amb.etoiles) for (i = 0; i < l * h / 3600; i++) { d.fillStyle = J.alpha('#ffffff', (0.3 + al() * 0.7) * amb.etoiles); d.beginPath(); d.arc(al() * l, al() * ho, 0.5 + al() * 1.3, 0, TAU); d.fill(); }
          if (amb.astre) { var ax = l * (amb.astreX || 0.74), ay = ho * (amb.astreY || 0.26), ar = Math.min(l, h) * 0.072; J.lueur(d, ax, ay, ar * 7, amb.astre, 0.75); J.lueur(d, ax, ay, ar * 2.6, amb.astre, 0.8); d.fillStyle = amb.astre; d.beginPath(); d.arc(ax, ay, ar, 0, TAU); d.fill(); if (amb.etoiles) { d.fillStyle = J.alpha(amb.haut, 0.12); [[0.3, -0.2, 0.22], [-0.3, 0.25, 0.3], [0.2, 0.42, 0.14]].forEach(function (q) { d.beginPath(); d.arc(ax + q[0] * ar, ay + q[1] * ar, q[2] * ar, 0, TAU); d.fill(); }); } }
          if (amb.rayons) { d.globalCompositeOperation = 'lighter'; for (i = 0; i < 6; i++) { var rx = l * (0.05 + i * 0.18), g2 = d.createLinearGradient(0, 0, 0, h * 0.8); g2.addColorStop(0, 'rgba(190,245,255,.2)'); g2.addColorStop(1, 'rgba(190,245,255,0)'); d.fillStyle = g2; d.beginPath(); d.moveTo(rx, 0); d.lineTo(rx + l * 0.07, 0); d.lineTo(rx + l * 0.24, h * 0.8); d.lineTo(rx + l * 0.06, h * 0.8); d.fill(); } d.globalCompositeOperation = 'source-over'; }
        }); imFond.cle = cle; imPlans = [];
        if (amb.nuages) imPlans.push({ v: 0.06, auto: 5, im: J.image(l * 1.5, ho, function (d, L2) { var al = J.hasard(graine + 3); for (var i = 0; i < 4 + amb.nuages * 5; i++) { var nx = L2 * (0.1 + al() * 0.8), ny = ho * (0.06 + al() * 0.5), nr = Math.min(l, h) * (0.035 + al() * 0.05); d.globalAlpha = 0.55 + al() * 0.4; [[0, 0, 1], [1.1, 0.2, 0.75], [-1.1, 0.22, 0.78], [0.5, -0.45, 0.75], [-0.45, -0.4, 0.7], [1.95, 0.4, 0.45], [-1.95, 0.42, 0.46]].forEach(function (b) { var g = d.createRadialGradient(nx + b[0] * nr - nr * 0.2, ny + (b[1] - 0.45) * nr, 0, nx + b[0] * nr, ny + b[1] * nr, b[2] * nr); g.addColorStop(0, J.teinte('#ffffff', amb.bas, 0.12)); g.addColorStop(1, J.teinte('#ffffff', amb.haut, 0.34)); d.fillStyle = g; d.beginPath(); d.arc(nx + b[0] * nr, ny + b[1] * nr, b[2] * nr, 0, TAU); d.fill(); }); } }) });
        (amb.plans || []).forEach(function (coul, n) {
          var type = r.relief || (amb.ville ? 'ville' : amb.roches ? 'roches' : n === 0 ? 'montagnes' : n === 2 ? 'foret' : 'collines'), base = ho * (0.7 + n * 0.12), am = h * (0.2 - n * 0.045);
          imPlans.push({ v: 0.12 + n * 0.16, im: J.image(l * 2, h, function (d, L2) {
            var al = J.hasard(graine + n * 17), g = d.createLinearGradient(0, base - am * 1.2, 0, ho + 6); g.addColorStop(0, J.eclaircir(coul, 0.1)); g.addColorStop(1, J.teinte(coul, amb.bas, 0.42)); d.fillStyle = g; d.beginPath(); d.moveTo(0, h); var x2, y2;
            function rel(z) { return J.relief(z * (type === 'montagnes' ? 5 : 3.2) + n * 40, type === 'montagnes' ? 5 : 2); }
            for (x2 = 0; x2 <= L2; x2 += 4) { var f = x2 / L2, me = J.courbes.entre(J.borne((f - 0.85) / 0.15, 0, 1)); y2 = rel(f) * (1 - me) + rel(f - 1) * me; if (type === 'roches') y2 = Math.pow(y2, 0.5); d.lineTo(x2, base - (type === 'ville' ? 0.1 : y2) * am * 1.5); } d.lineTo(L2, h); d.closePath(); d.fill();
            var i, nb;
            if (type === 'ville') for (i = 0, nb = L2 / (l * 0.075); i < nb; i++) { var bl = l * (0.05 + al() * 0.06), bh = am * (0.8 + al() * 1.9), bx = i / nb * L2; d.fillStyle = coul; d.fillRect(bx, base - bh, bl, bh + 30); for (var yy = base - bh + 8; yy < base; yy += 11) for (var xx = bx + 5; xx < bx + bl - 6; xx += 9) if (al() < 0.36) { d.fillStyle = J.alpha(['#ffd36a', '#ff7ac8', '#7ae0ff'][al() * 3 | 0], 0.5 + n * 0.15); d.fillRect(xx, yy, 4, 5); } }
            if (type === 'foret') for (i = 0, nb = L2 / (h * 0.022); i < nb; i++) { var tx = (i + al() * 0.6) / nb * L2, f2 = tx / L2, m2 = J.courbes.entre(J.borne((f2 - 0.85) / 0.15, 0, 1)), ty = base - (rel(f2) * (1 - m2) + rel(f2 - 1) * m2) * am * 1.5 + 5, th = h * (0.035 + al() * 0.035); d.fillStyle = J.eclaircir(coul, -0.04 - al() * 0.12); if (i % 3) { for (var e = 0; e < 3; e++) { d.beginPath(); d.moveTo(tx - th * (0.36 - e * 0.08), ty - th * e * 0.3); d.lineTo(tx, ty - th * (0.55 + e * 0.3)); d.lineTo(tx + th * (0.36 - e * 0.08), ty - th * e * 0.3); d.fill(); } } else { d.beginPath(); d.arc(tx, ty - th * 0.45, th * 0.36, 0, TAU); d.arc(tx + th * 0.24, ty - th * 0.3, th * 0.25, 0, TAU); d.arc(tx - th * 0.24, ty - th * 0.3, th * 0.26, 0, TAU); d.fill(); d.fillRect(tx - th * 0.05, ty - th * 0.3, th * 0.1, th * 0.4); } }
            if (type === 'roches') { d.fillStyle = J.eclaircir(coul, -0.12); for (i = 0, nb = 18; i < nb; i++) { var sx = al() * L2, sl = l * (0.03 + al() * 0.05), sh = h * (0.05 + al() * 0.16) * (1 + n * 0.25); d.beginPath(); d.moveTo(sx - sl, 0); d.quadraticCurveTo(sx - sl * 0.2, sh * 0.5, sx, sh); d.quadraticCurveTo(sx + sl * 0.25, sh * 0.5, sx + sl, 0); d.fill(); } }
            if (type === 'montagnes') { d.globalCompositeOperation = 'source-atop'; var gn = d.createLinearGradient(0, base - am * 1.35, 0, base - am * 0.55); gn.addColorStop(0, 'rgba(255,255,255,.5)'); gn.addColorStop(1, 'rgba(255,255,255,0)'); d.fillStyle = gn; d.fillRect(0, 0, L2, h); }
          }, Math.min(1.5, window.devicePixelRatio || 1)) });
        });
      }
      c.drawImage(imFond, 0, 0, l, h); imPlans.forEach(function (q) { var L2 = q.im.l, d = ((x * q.v + (q.auto || 0) * M.temps) % L2 + L2) % L2; c.drawImage(q.im, -d, 0, L2, q.im.h); if (d > L2 - l) c.drawImage(q.im, L2 - d, 0, L2, q.im.h); }); return M;
    };
    // Sol vu de côté : bande arrondie, herbe ou neige en haut, matière et cailloux en dessous. sol(y, { x: défilement, haut, bas, brins, epais })
    M.sol = function (y, r) {
      r = r || {}; var a = r.haut || amb.sol[0], b = r.bas || amb.sol[1], l = M.l, h = M.h, x = r.x || 0, e = (r.epais || 3.2) * M.u, g = c.createLinearGradient(0, y, 0, Math.max(y + 20, h)); g.addColorStop(0, J.teinte(b, a, 0.35)); g.addColorStop(1, J.eclaircir(b, -0.34)); c.fillStyle = g; c.fillRect(-60, y, l + 120, h - y + 60);
      var pas = 13 * M.u, i0 = Math.floor(x / pas), i, q; for (i = i0 - 1; i < i0 + l / pas + 2; i++) { q = grain(i); c.fillStyle = J.alpha(J.eclaircir(b, q > 0.5 ? 0.16 : -0.28), 0.5); c.beginPath(); c.ellipse(i * pas - x + q * pas, y + e * 2 + grain(i + 99) * Math.max(10, h - y - e * 3), M.u * (1.2 + q * 2.4), M.u * (0.8 + q * 1.5), q, 0, TAU); c.fill(); }
      c.fillStyle = J.eclaircir(a, -0.22); c.fillRect(-60, y, l + 120, e * 1.28); c.fillStyle = a; c.beginPath(); c.moveTo(-60, y - 1); c.lineTo(l + 60, y - 1); var lob = 6 * M.u, j0 = Math.floor((l + 60 + x) / lob) + 1; for (i = j0; i * lob - x > -60 - lob; i--) c.quadraticCurveTo(i * lob - x - lob * 0.25, y + e * (1.1 + grain(i) * 0.7), i * lob - x - lob, y + e * 0.62); c.closePath(); c.fill(); c.fillStyle = J.alpha('#ffffff', 0.34); c.fillRect(-60, y - 1, l + 120, Math.max(1.5, M.u * 0.5));
      if (r.brins !== false) { var bp = 2.1 * M.u; for (i = Math.floor(x / bp); i * bp - x < l + 10; i++) { q = grain(i * 3 + 1); if (q < 0.35) continue; var bx = i * bp - x, bh = M.u * (1.4 + q * 2.6), pe = Math.sin(M.temps * 1.8 + i * 0.5) * M.u * 0.6; c.fillStyle = J.eclaircir(a, q > 0.7 ? 0.18 : -0.14); c.beginPath(); c.moveTo(bx - M.u * 0.42, y + 1); c.quadraticCurveTo(bx, y - bh * 0.6, bx + pe + M.u * 0.3, y - bh); c.quadraticCurveTo(bx + M.u * 0.3, y - bh * 0.5, bx + M.u * 0.42, y + 1); c.fill(); } }
      return M;
    };

    // Caméra : entre debut() et fin(), on dessine en coordonnées du monde. M.camera.x, .y : point au centre de l'écran.
    M.suivre = function (x, y, dt, r) { r = r || {}; var a = M.camera; a.x = J.vers(a.x, x, r.souple || 6, dt); a.y = J.vers(a.y, y, r.souple || 6, dt); if (r.zoom) a.zoom = J.vers(a.zoom, r.zoom, 3, dt); return M; };
    M.debut = function () { var a = M.camera; c.save(); c.translate(M.l / 2, M.h / 2); if (a.angle) c.rotate(a.angle); c.scale(a.zoom, a.zoom); c.translate(-a.x, -a.y); return M; };
    M.fin = function () { c.restore(); return M; };
    M.versMonde = function (x, y) { var b = cv.getBoundingClientRect(), a = M.camera; return { x: (x - b.left - M.l / 2) / a.zoom + a.x, y: (y - b.top - M.h / 2) / a.zoom + a.y }; };
    M.secouer = function (f) { trauma = Math.min(1, trauma + (f === undefined ? 0.4 : f)); return M; };
    M.figer = function (ms) { fige = Math.max(fige, (ms || 60) / 1000); return M; };
    M.ralenti = function (f, s) { lent.f = f; lent.t = s; return M; };
    M.pause = function (oui) { arrete = !!oui; return M; };
    M.alerte = function (f, coul) { alerte = f; if (coul) coulA = coul; return M; };

    // Particules, ondes, traînées, textes : coordonnées de l'endroit où l'on appelle M.effets().
    M.eclats = function (nom, x, y, r) {
      var e = J.ECLATS[nom]; if (!e) return M; r = r || {}; var cs = r.couleurs || (r.couleur ? [r.couleur, J.eclaircir(r.couleur, 0.35)] : e.c), n = r.n || e.n, f = (r.force || 1) * M.u; if (p.length > 420) p.splice(0, p.length - 420);
      for (var i = 0; i < n; i++) { var a = r.angle === undefined ? Math.random() * TAU : r.angle + (Math.random() - 0.5) * (r.ouverture || 0.7), s = (0.3 + Math.random() * 0.8) * e.v * f, d = e.d[Math.random() * e.d.length | 0], co = cs[Math.random() * cs.length | 0], cle = d + co; e.im = e.im || {}; p.push({ x: x + (Math.random() - 0.5) * 2 * (r.etale || 0), y: y + (Math.random() - 0.5) * 2 * (r.etale || 0), vx: Math.cos(a) * s, vy: Math.sin(a) * s - (r.angle === undefined ? Math.random() * e.m * f : 0), t: 0, vie: e.vie * (0.65 + Math.random() * 0.7) * (r.vie || 1), e: e, im: e.im[cle] || (e.im[cle] = dessinP(d, co)), k: (r.taille || 1) * (0.75 + Math.random() * 0.5) * M.u, r: e.r ? Math.random() * TAU : 0, vr: (Math.random() - 0.5) * 2 * (e.r || 0) }); }
      return M;
    };
    M.onde = function (x, y, r) { r = r || {}; ondes.push({ x: x, y: y, t: 0, vie: r.vie || 0.45, r: r.rayon || 22 * M.u, c: r.couleur || '#ffffff', a: r.aplati || 1 }); return M; };
    M.flotte = function (texte, x, y, r) { r = r || {}; textes.push({ s: String(texte), x: x, y: y, t: 0, vie: r.vie || 0.95, c: r.couleur || '#ffffff', k: r.taille > 0 ? (r.taille < 5 ? r.taille * 7 * M.u : r.taille) : 7 * M.u }); if (textes.length > 14) textes.shift(); return M; };
    // Traînée : tr.ajouter(x, y) à chaque image ; se dessine avec les effets, s'efface seule.
    M.trainee = function (r) { r = Object.assign({ couleur: '#ffffff', largeur: 4 * M.u, points: 18 }, r || {}); var tr = { l: [], o: r, vu: 0, ajouter: function (x, y) { tr.l.unshift([x, y]); if (tr.l.length > r.points) tr.l.pop(); tr.vu = 1; }, vider: function () { tr.l.length = 0; } }; traits.push(tr); return tr; };
    var dtE = 0;
    M.effets = function () {
      var i, q, n = 0, dt = dtE; c.save(); c.globalCompositeOperation = 'lighter';
      traits.forEach(function (tr) { if (dt > 0 && !tr.vu && tr.l.length) tr.l.pop(); tr.vu = 0; var L = tr.l, nb = L.length, g2, d = []; if (nb < 3) return; c.globalCompositeOperation = tr.o.lumineux ? 'lighter' : 'source-over'; g2 = c.createLinearGradient(L[0][0], L[0][1], L[nb - 1][0], L[nb - 1][1]); g2.addColorStop(0, J.alpha(tr.o.couleur, 0.85)); g2.addColorStop(1, J.alpha(tr.o.couleur, 0)); c.fillStyle = g2; c.beginPath(); for (i = 0; i < nb; i++) { var a = L[Math.max(0, i - 1)], b = L[Math.min(nb - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], q2 = Math.hypot(dx, dy) || 1, w2 = tr.o.largeur * 0.5 * (1 - i / nb); dx *= w2 / q2; dy *= w2 / q2; if (i) c.lineTo(L[i][0] - dy, L[i][1] + dx); else c.moveTo(L[i][0] - dy, L[i][1] + dx); d.push(L[i][0] + dy, L[i][1] - dx); } for (i = d.length - 2; i >= 0; i -= 2) c.lineTo(d[i], d[i + 1]); c.closePath(); c.fill(); c.beginPath(); c.arc(L[0][0], L[0][1], tr.o.largeur * 0.5, 0, TAU); c.fill(); }); c.globalCompositeOperation = 'lighter';
      for (i = ondes.length - 1; i >= 0; i--) { q = ondes[i]; q.t += dt; var u = q.t / q.vie; if (u >= 1) { ondes.splice(i, 1); continue; } c.strokeStyle = J.alpha(q.c, (1 - u) * 0.85); c.lineWidth = q.r * 0.2 * (1 - u); c.beginPath(); c.ellipse(q.x, q.y, q.r * J.courbes.sortie(u), q.r * J.courbes.sortie(u) * q.a, 0, 0, TAU); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
      for (i = 0; i < p.length; i++) { q = p[i]; var e = q.e; q.t += dt; if (q.t >= q.vie) continue; p[n++] = q; var fr = Math.exp(-e.f * dt), w = q.t / q.vie; q.vx *= fr; q.vy = q.vy * fr + e.g * M.u * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.r += q.vr * dt; var ta = (e.t[0] + (e.t[1] - e.t[0]) * (1 - (1 - w) * (1 - w))) * q.k * Math.min(1, q.t * 22 + 0.25); c.save(); c.globalAlpha = (e.a || 1) * (w > 0.6 ? (1 - w) / 0.4 : 1); if (e.lum) c.globalCompositeOperation = 'lighter'; c.translate(q.x, q.y); if (e.etire) { c.rotate(Math.atan2(q.vy, q.vx)); c.scale(1 + Math.hypot(q.vx, q.vy) / M.u * e.etire, 1); } else if (q.r) c.rotate(q.r); c.drawImage(q.im, -ta, -ta, ta * 2, ta * 2); c.restore(); }
      p.length = n;
      for (i = textes.length - 1; i >= 0; i--) { q = textes[i]; q.t += dt; var z = q.t / q.vie; if (z >= 1) { textes.splice(i, 1); continue; } c.globalAlpha = z > 0.65 ? (1 - z) / 0.35 : 1; M.texte(q.s, q.x, q.y - 9 * M.u * J.courbes.sortie(z), q.k * (z < 0.25 ? J.courbes.depasse(z / 0.25) : 1), q.c); }
      c.restore(); dtE = 0; return M;
    };
    // Texte de jeu lisible partout : gras, contour sombre, léger relief. Le mot vient toujours de t().
    M.texte = function (s, x, y, taille, coul, r) { r = r || {}; if (taille < 1) return M; c.save(); c.font = '900 ' + taille.toFixed(1) + 'px ' + (r.police || 'system-ui, sans-serif'); c.textAlign = r.aligne || 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = taille * 0.24; c.strokeStyle = r.contour || 'rgba(24,16,52,.88)'; c.strokeText(s, x, y + taille * 0.05); var g = c.createLinearGradient(0, y - taille / 2, 0, y + taille / 2); g.addColorStop(0, J.eclaircir(coul || '#ffffff', 0.4)); g.addColorStop(1, coul || '#ffffff'); c.fillStyle = g; c.fillText(s, x, y); c.restore(); return M; };
    // Obscurité percée de lumières (grotte, nuit, horreur). lumieres : [{ x, y, r, couleur }] en pixels d'écran ; force 0 à 1 (0,85 au plus : le jeu reste lisible).
    var voile = null;
    M.obscurite = function (force, lumieres, teinte) {
      var e = 0.25, w = Math.ceil(M.l * e), h = Math.ceil(M.h * e); if (!voile || voile.width !== w || voile.height !== h) { voile = document.createElement('canvas'); voile.width = w; voile.height = h; } var d = voile.getContext('2d'); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, w, h); d.fillStyle = J.alpha(teinte || '#0a0820', Math.min(0.85, force)); d.fillRect(0, 0, w, h); d.globalCompositeOperation = 'destination-out';
      lumieres.forEach(function (q) { var g = d.createRadialGradient(q.x * e, q.y * e, 0, q.x * e, q.y * e, q.r * e); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(0, 0, w, h); }); c.drawImage(voile, 0, 0, M.l, M.h); lumieres.forEach(function (q) { if (q.couleur) J.lueur(c, q.x, q.y, q.r * 0.9, q.couleur, 0.3); }); return M;
    };
    // Dans l'air : 'neige', 'pluie', 'poussiere', 'petales', 'cendres', 'lucioles', 'bulles'. À appeler après le décor.
    var AIR = { neige: [70, 'rond', '#ffffff', 1.3, 0, 13, 5], pluie: [90, null, '#cfe8ff', 0.4, -16, 150, 0], poussiere: [34, 'rond', '#fff2cf', 0.8, 2, -2, 4], petales: [26, 'feuille', '#ffb8d6', 2.4, -7, 9, 8], cendres: [44, 'eclat', '#ff9a4a', 1.1, 3, -11, 6], lucioles: [22, 'eclat', '#d8ff7a', 2.4, 2, -1, 9], bulles: [26, 'bulle', '#d8f6ff', 2, 0, -12, 4] }, imA = {};
    M.air = function (nom, dx) { var a = AIR[nom]; if (!a) return M; var l = M.l + 80, h = M.h + 80, u = M.u, t = M.temps; dx = dx || 0; c.save(); if (nom === 'lucioles' || nom === 'cendres') c.globalCompositeOperation = 'lighter'; for (var i = 0; i < a[0]; i++) { var q = grain(i * 5 + 1), s = grain(i * 5 + 2), z = 0.5 + grain(i * 5 + 3), x = ((q * l + a[4] * u * z * t + Math.sin(t * (0.5 + s) + i) * a[6] * u - dx * z * 0.5) % l + l) % l - 40, y = ((s * h + a[5] * u * z * t) % h + h) % h - 40; if (!a[1]) { c.strokeStyle = J.alpha(a[2], 0.4); c.lineWidth = u * a[3] * z; c.beginPath(); c.moveTo(x, y); c.lineTo(x + a[4] * u * 0.06, y + a[5] * u * 0.06); c.stroke(); continue; } var im = imA[nom] || (imA[nom] = dessinP(a[1], a[2])), r = a[3] * u * z; c.globalAlpha = 0.55 + 0.4 * Math.sin(t * (1 + s * 2) + i); if (nom === 'petales') { c.save(); c.translate(x, y); c.rotate(t * (s - 0.5) * 3 + i); c.drawImage(im, -r, -r, r * 2, r * 2); c.restore(); } else c.drawImage(im, x - r, y - r, r * 2, r * 2); } c.restore(); return M; };

    function bords() {
      if (!imBords) imBords = J.image(M.l, M.h, function (d, l, h) { var g = d.createRadialGradient(l / 2, h * 0.48, Math.min(l, h) * 0.38, l / 2, h / 2, Math.hypot(l, h) * 0.56); g.addColorStop(0, 'rgba(12,6,40,0)'); g.addColorStop(1, 'rgba(12,6,40,' + (amb.bords * 1.5) + ')'); d.fillStyle = g; d.fillRect(0, 0, l, h); }, 0.5);
      c.drawImage(imBords, 0, 0, M.l, M.h); if (alerte > 0.01) { var g = c.createRadialGradient(M.l / 2, M.h / 2, Math.min(M.l, M.h) * 0.3, M.l / 2, M.h / 2, Math.hypot(M.l, M.h) * 0.55); g.addColorStop(0, J.alpha(coulA, 0)); g.addColorStop(1, J.alpha(coulA, alerte * 0.75)); c.fillStyle = g; c.fillRect(0, 0, M.l, M.h); }
    }
    function adapter(ms) { if (pose || document.hidden || ms > 400) return; mes.push(ms); if (mes.length < 75) return; mes.sort(function (a, b) { return a - b; }); var m = mes[37]; mes.length = 0; if (m > 23 && finesse > 0.55) { finesse *= 0.8; } }
    function tour(ts) {
      requestAnimationFrame(tour); var brut = ref ? ts - ref : 16; ref = ts; adapter(brut); M.mesurer(); var dt = Math.min(0.05, Math.max(0, brut / 1000)); if (fige > 0) { fige -= dt; dt = 0; } else if (lent.t > 0) { lent.t -= dt; dt *= lent.f; } dt = arrete ? 0 : dt * M.vitesse; M.temps += dt; dtE = dt; trauma = Math.max(0, trauma - Math.min(0.05, brut / 1000) * 1.7);
      c.setTransform(k, 0, 0, k, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.save(); if (trauma > 0.001) { var s = trauma * trauma * 5 * M.u, z = ts * 0.03; c.translate(M.l / 2, M.h / 2); c.rotate((J.bruit(z) * 2 - 1) * trauma * trauma * 0.035); c.scale(1.03, 1.03); c.translate(-M.l / 2 + (J.bruit(z + 50) * 2 - 1) * s, -M.h / 2 + (J.bruit(z + 90) * 2 - 1) * s); }
      fn(dt, M.temps, c); c.restore(); bords(); if (M.dessus) M.dessus(c, M.temps);
    }
    // boucle(fn(dt, t, c)) : fn fait avancer le jeu et dessine tout. M.dessus = fn(c, t) : ce qui ne tremble pas (score, boutons).
    M.boucle = function (f) { var neuf = !fn; fn = f; if (neuf) { M.mesurer(); requestAnimationFrame(tour); } return M; };
    M.mesurer(); return M;
  };
})();
