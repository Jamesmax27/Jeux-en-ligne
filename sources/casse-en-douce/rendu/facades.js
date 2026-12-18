/*
 * Casse en Douce : habillage des façades — corniches, pilastres, chaînes d'angle, baies aveugles, stores, lierre, entrée, murs d'enceinte
 * -> window.CED_FACADES.habiller({ N, O, D, geoExt, geoDe, facade, fin }) et window.CED_FACADES.enceinte(g, hasard, couleur du mur, pilier)
 *
 * Décor seulement dessiné, collé aux murs (25 cm au plus) ou au-dessus des têtes : la simulation n'en sait rien. Les baies aveugles ont leurs volets
 * fermés : elles ne ressemblent pas à un passage.
 */
(function () {
  'use strict';
  var K = window.CED_MODELES.K, m = K.m, ton = K.ton, metal = K.metal, h2 = K.h2, PI = Math.PI;
  var ANGLE = [0, PI / 2, PI, -PI / 2], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  var COTES = 1 | 2 | 4 | 8 | 16;

  // ce que reçoit chaque façade, d'après la matière du mur : c = pierre de taille des moulures, v = volets
  var GENRES = {
    pierre: { c: [0.86, 0.83, 0.76], v: [0.2, 0.3, 0.27], corniche: 2, pilastre: 5, angle: 1, baie: 'fronton' },
    brique: { c: [0.83, 0.79, 0.71], v: [0.15, 0.24, 0.22], corniche: 1, pilastre: 0, angle: 1, baie: 'arc', store: 1 },
    crepi: { c: [0.9, 0.87, 0.8], v: [0.25, 0.4, 0.34], corniche: 0, pilastre: 0, angle: 1, baie: '', lierre: 1 },
    coque: { c: [0.2, 0.21, 0.23], corniche: 0, pilastre: 0, angle: 0, baie: '', bardage: 1 },
  };

  // --- morceaux : mur en z = 0, la rue vers +z ; y = 0 au sol de l'étage ---
  function corniche(g, G, HE, g0, g1) { // g0, g1 : débord aux deux bouts
    var x0 = -0.5 - g0, x1 = 0.5 + g1, cx = (x0 + x1) / 2, l = x1 - x0, i;
    ton(g, G.c, m.platre);
    if (G.corniche === 2) {
      g.boite(cx - (g0 - g1) * 0, HE - 0.05, 0.13, l + 0.0, 0.1, 0.26, COTES).boite(cx, HE - 0.14, 0.09, l - (g0 + g1) * 0.3, 0.08, 0.18, COTES).boite(cx, HE - 0.4, 0.025, l - (g0 + g1) * 0.8, 0.07, 0.05, COTES);
      ton(g, K.fois(G.c, 0.95), m.platre); for (i = 0; i < 3; i++) g.boite(-0.333 + i * 0.333, HE - 0.23, 0.07, 0.11, 0.1, 0.14, 1 | 2 | 8 | 16);
    } else {
      g.boite(cx, HE - 0.04, 0.09, l, 0.08, 0.18, COTES).boite(cx, HE - 0.11, 0.06, l - (g0 + g1) * 0.4, 0.06, 0.12, COTES);
      for (i = 0; i < 5; i++) g.boite(-0.4 + i * 0.2, HE - 0.19, 0.04, 0.09, 0.09, 0.08, 1 | 2 | 8 | 16);
    }
  }
  function bandeau(g, G, HE, g0, g1) {
    var l = 1 + (g0 + g1) * 0.4, cx = (g1 - g0) * 0.2; ton(g, G.c, G.bardage ? m.metal : m.platre);
    if (G.bardage) { g.boite(cx, HE - 0.02, 0.03, l, 0.16, 0.06, COTES); return; }
    g.boite(cx, HE - 0.03, 0.05, l, 0.07, 0.1, COTES).boite(cx, HE - 0.12, 0.03, l, 0.12, 0.06, COTES);
  }
  function pilastre(g, G, HE, bas, haut) {
    var y0 = bas ? 0.62 : 0, y1 = haut ? HE - 0.62 : HE, i; ton(g, G.c, m.platre);
    g.boite(0, (y0 + y1) / 2, 0.045, 0.46, y1 - y0, 0.09, 1 | 2 | 16);
    ton(g, K.fois(G.c, 0.8), m.platre); for (i = -1; i <= 1; i++) g.boite(i * 0.12, (y0 + y1) / 2, 0.092, 0.035, y1 - y0 - 0.16, 0.004, 16); ton(g, G.c, m.platre);
    if (bas) g.boite(0, 0.28, 0.08, 0.64, 0.56, 0.16, COTES).boite(0, 0.6, 0.065, 0.56, 0.1, 0.13, COTES);
    if (haut) {
      g.boite(0, HE - 0.57, 0.055, 0.5, 0.06, 0.11, COTES); g.profil([[-0.23, 0], [0.23, 0], [0.31, 0.2], [-0.31, 0.2]], 0, HE - 0.54, 0.055, 0.11, 'z');
      [-1, 1].forEach(function (s) { g.bouger(s * 0.24, HE - 0.4, 0.11, PI / 2); g.tour(0, 0, 0, [[0.08, 0], [0.08, 0.02], [0.055, 0.02], [0.05, 0.005], [0.024, 0.005], [0.02, 0.03], [0, 0.03]], 14); g.revenir(); });
    }
  }
  function angle(g, G, HE, s, bas) { // chaîne d'angle : pierres longues et courtes, sur la face vue (l'autre façade pose les siennes)
    var y = bas ? 0.62 : 0.04, i = 0, ha = (HE - 0.2 - y) / 8;
    for (; i < 8; i++) { var l = i % 2 ? 0.5 : 0.32; ton(g, K.fois(G.c, 0.9 + h2(i, HE) * 0.1), m.platre); g.boite(s * (0.5 - l / 2 + 0.035), y + (i + 0.5) * ha, 0.018, l + 0.07, ha - 0.025, 0.036, COTES); }
  }
  function volets(g, G, y0, l, h) { // deux vantaux à lames, fermés
    [-1, 1].forEach(function (s) {
      var lv = l / 2 - 0.01, i, n = Math.round(h / 0.085); ton(g, G.v, m.laque); g.boite(s * (l / 4 + 0.002), y0 + h / 2, 0.012, lv, h, 0.024, COTES);
      ton(g, K.fois(G.v, 1.25), m.laque); g.boite(s * 0.035, y0 + h / 2, 0.03, 0.06, h, 0.02, COTES).boite(s * (l / 2 - 0.035), y0 + h / 2, 0.03, 0.06, h, 0.02, COTES).boite(s * (l / 4), y0 + 0.04, 0.03, lv - 0.1, 0.08, 0.02, COTES).boite(s * (l / 4), y0 + h - 0.04, 0.03, lv - 0.1, 0.08, 0.02, COTES).boite(s * (l / 4), y0 + h * 0.48, 0.03, lv - 0.1, 0.07, 0.02, COTES);
      ton(g, K.fois(G.v, 0.9), m.laque); for (i = 1; i < n - 1; i++) { g.bouger(s * (l / 4), y0 + (i + 0.5) * h / n, 0.026, 0.6); g.boite(0, 0, 0, lv - 0.12, 0.05, 0.008, 4 | 8 | 16); g.revenir(); }
      metal(g, [0.12, 0.12, 0.13], m.metal); g.boite(s * (l / 2 - 0.1), y0 + h * 0.22, 0.044, 0.2, 0.03, 0.006, COTES).boite(s * (l / 2 - 0.1), y0 + h * 0.78, 0.044, 0.2, 0.03, 0.006, COTES);
    });
  }
  function baie(g, G, k) { // fausse fenêtre aux volets fermés : encadrement, appui, fronton ou arc
    var y0 = 0.95, l = 0.92, h = 1.4, i; volets(g, G, y0, l, h); ton(g, G.c, m.platre);
    g.boite(-l / 2 - 0.07, y0 + h / 2, 0.035, 0.14, h, 0.07, COTES).boite(l / 2 + 0.07, y0 + h / 2, 0.035, 0.14, h, 0.07, COTES).boite(0, y0 + h + 0.07, 0.04, l + 0.28, 0.14, 0.08, COTES).boite(0, y0 - 0.05, 0.08, l + 0.4, 0.1, 0.16, COTES);
    [-1, 1].forEach(function (s) { g.profil([[0, 0], [0.12, 0.16], [0, 0.16]], s * (l / 2 + 0.06), y0 - 0.26, 0, 0.09, 'x'); });
    if (G.baie === 'fronton') {
      g.boite(0, y0 + h + 0.17, 0.08, l + 0.42, 0.06, 0.16, COTES);
      if (k % 2) g.profil([[-0.67, 0], [0.67, 0], [0, 0.3]], 0, y0 + h + 0.2, 0.06, 0.12, 'z'); else { var p = [[-0.67, 0], [0.67, 0]]; for (i = 1; i < 12; i++) { var a = i / 12; p.push([0.67 - a * 1.34, 0.26 * Math.sin(a * PI)]); } g.profil(p, 0, y0 + h + 0.2, 0.06, 0.12, 'z'); }
      ton(g, K.fois(G.c, 0.86), m.platre); g.bouger(0, y0 + h + 0.3, 0.121, PI / 2); g.tour(0, 0, 0, [[0.06, 0], [0.06, 0.012], [0.035, 0.016], [0, 0.018]], 14); g.revenir();
    } else { g.profil([[-0.07, 0], [0.07, 0], [0.11, 0.24], [-0.11, 0.24]], 0, y0 + h - 0.01, 0.06, 0.12, 'z'); }
  }
  function store(g, k) { // store banne au-dessus d'une vitrine : bandes crème et vertes, bord festonné
    var A = [[0.13, 0.34, 0.27], [0.92, 0.89, 0.8]], l = 1.28, y = 2.52, av = 0.62, b = 0.42, i, n = 8;
    for (i = 0; i < n; i++) { var x0 = -l / 2 + i * l / n, x1 = x0 + l / n; ton(g, A[i % 2], m.tissu); g.quad(x0, y - b, av, x1, y - b, av, x1, y, 0.03, x0, y, 0.03, 0, 0.82, 0.57); g.quad(x1, y - b - 0.004, av, x0, y - b - 0.004, av, x0, y - 0.004, 0.03, x1, y - 0.004, 0.03, 0, -0.82, -0.57); g.profil([[x0, 0], [x0 + l / n * 0.2, -0.1], [x0 + l / n * 0.5, -0.13], [x0 + l / n * 0.8, -0.1], [x1, 0]], 0, y - b, av, 0.006, 'z'); }
    metal(g, [0.14, 0.14, 0.15], m.metal); g.tube([[-l / 2, y - b, av], [l / 2, y - b, av]], 0.012, 6); g.boite(0, y + 0.02, 0.04, l + 0.06, 0.08, 0.08, COTES); [-1, 1].forEach(function (s) { g.tube([[s * l / 2, y - b, av], [s * l / 2, y - 0.5, 0.02]], 0.009, 5); });
  }
  function lierre(g, k, haut) { // lierre grimpant : tiges, puis feuilles de plus en plus rares vers le haut
    var i, n = 34; ton(g, [0.3, 0.22, 0.15], m.ecorce || m.bois); for (i = 0; i < 4; i++) g.tube([[(h2(k, i) - 0.5) * 0.4, 0, 0.02], [(h2(k, i + 5) - 0.5) * 0.9, haut * 0.35, 0.02], [(h2(k, i + 9) - 0.5) * 1.3, haut * (0.6 + h2(k, i) * 0.35), 0.015]], [0.016, 0.01, 0.005], 5, { bouts: false });
    for (i = 0; i < n; i++) { var v = Math.pow(h2(k, i + 20), 1.25), y = 0.1 + v * haut * 0.95, x = (h2(k, i + 60) - 0.5) * (1.5 - Math.abs(v - 0.45) * 1.1), t = 0.19 + h2(k, i + 90) * 0.1, a = h2(k, i + 130) * 6.28, b = 0.62 + h2(k, i + 170) * 0.45, c = Math.cos(a) * t, s = Math.sin(a) * t; g.couleur(0.72 * b, 0.95 * b, 0.62 * b); K.carteFeuilles(g, 'buis', [x, y, 0.06 + h2(k, i + 200) * 0.06], [c, s, 0.03], [-s, c, -0.03], [0, 0.35, 0.93]); }
  }
  function bardage(g, HE, k) { // lames de bois verticales de la villa moderne
    var i; ton(g, [0.16, 0.13, 0.11], m.bois); g.boite(0, HE / 2, 0.008, 1, HE - 0.2, 0.016, 16);
    for (i = 0; i < 9; i++) { var b = 0.85 + h2(i + k * 9, 4) * 0.3; ton(g, [0.5 * b, 0.33 * b, 0.2 * b], m.bois); g.boite(-0.445 + i * 0.111, HE / 2 - 0.02, 0.032, 0.084, HE - 0.2, 0.034, 1 | 2 | 16); }
  }
  // porte d'honneur : marquise de pierre, fronton et emblème ; l : largeur de la porte
  function entree(g, G, id, l) {
    var y = 2.34, h = l / 2 + 0.42, i; ton(g, G.c, m.platre);
    if (id === 'maison') { // marquise de fer et de verre
      metal(g, [0.12, 0.13, 0.14], m.metal); [-1, 1].forEach(function (s) { g.tube([[s * 0.72, y, 0.02], [s * 0.72, y + 0.04, 0.42], [s * 0.72, y + 0.2, 0.86]], 0.016, 6); g.tube([[s * 0.72, y, 0.02], [s * 0.72, y + 0.16, 0.16], [s * 0.72, y + 0.34, 0.1], [s * 0.72, y + 0.46, 0.02]], 0.011, 6); });
      g.tube([[-0.82, y + 0.2, 0.88], [0.82, y + 0.2, 0.88]], 0.018, 6); for (i = -3; i <= 3; i++) g.tube([[i * 0.24, y + 0.48, 0.02], [i * 0.24, y + 0.2, 0.88]], 0.009, 5); ton(g, [0.45, 0.58, 0.6], m.laque); g.quad(-0.82, y + 0.205, 0.88, 0.82, y + 0.205, 0.88, 0.82, y + 0.485, 0.02, -0.82, y + 0.485, 0.02, 0, 0.95, 0.31); g.quad(0.82, y + 0.197, 0.88, -0.82, y + 0.197, 0.88, -0.82, y + 0.477, 0.02, 0.82, y + 0.477, 0.02, 0, -0.95, -0.31); return;
    }
    if (id === 'villa') { ton(g, G.c, m.metal); g.boite(0, y + 0.1, 0.55, 2.2, 0.12, 1.1, 63); ton(g, [0.5, 0.33, 0.2], m.bois); g.boite(0, y + 0.036, 0.55, 2.1, 0.012, 1.02, 8); return; }
    [-1, 1].forEach(function (s) { // consoles
      g.boite(s * (l / 2 + 0.2), y - 0.1, 0.06, 0.2, 0.5, 0.12, COTES); g.profil([[0, 0], [0.18, 0.06], [0.28, 0.3], [0, 0.3]], s * (l / 2 + 0.2), y - 0.12, 0, 0.16, 'x');
    });
    g.boite(0, y + 0.27, 0.14, h * 2, 0.2, 0.28, COTES).boite(0, y + 0.4, 0.19, h * 2 + 0.16, 0.08, 0.38, COTES); for (i = 0; i < 9; i++) g.boite(-h + 0.12 + i * (2 * h - 0.24) / 8, y + 0.33, 0.3, 0.09, 0.06, 0.06, 1 | 2 | 8 | 16);
    g.profil([[-h - 0.06, 0], [h + 0.06, 0], [0, h * 0.55]], 0, y + 0.44, 0.12, 0.24, 'z');
    [-1, 1].forEach(function (s) { var L = Math.hypot(h + 0.08, h * 0.55); g.bouger(s * (h + 0.08) / 2, y + 0.47 + h * 0.275, 0.17, 0, 0, -s * Math.atan2(h * 0.55, h + 0.08)); g.boite(0, 0, 0, L + 0.06, 0.08, 0.34, 63, 0.01); g.revenir(); });
    g.bouger(0, y + 0.64, 0.245, PI / 2);
    metal(g, [0.86, 0.66, 0.28]); g.tour(0, 0, 0, [[0.2, 0], [0.2, 0.02], [0.17, 0.03], [0.165, 0.014], [0, 0.014]], 28); g.revenir(); g.bouger(0, y + 0.64, 0.268);
    if (id === 'musee') { g.tour(0, -0.11, 0, [[0.05, 0], [0.05, 0.012], [0.022, 0.03], [0.07, 0.1], [0.06, 0.15], [0.026, 0.18], [0.045, 0.21]], 18); } // amphore
    else if (id === 'banque') { for (i = 0; i < 3; i++) g.boite((i - 1) * 0.085, -0.02, 0, 0.034, 0.13, 0.02, 63, 0.002); g.boite(0, -0.1, 0, 0.26, 0.025, 0.024).boite(0, 0.055, 0, 0.26, 0.02, 0.024); g.profil([[-0.14, 0], [0.14, 0], [0, 0.07]], 0, 0.065, 0, 0.022, 'z'); } // temple
    else { g.profil([[0, -0.12], [0.13, 0.03], [0.08, 0.095], [-0.08, 0.095], [-0.13, 0.03]], 0, 0, 0, 0.022, 'z'); ton(g, [0.5, 0.78, 0.9], m.laque); g.profil([[0, -0.095], [0.05, 0.03], [-0.05, 0.03]], 0, 0, 0.004, 0.022, 'z'); g.profil([[-0.07, 0.085], [0.07, 0.085], [0.1, 0.038], [-0.1, 0.038]], 0, 0, 0.004, 0.022, 'z'); } // diamant
    g.revenir();
  }
  function lanterne(g) { // applique de rue, allumée
    metal(g, [0.1, 0.1, 0.11], m.metal); g.boite(0, 2.2, 0.015, 0.1, 0.3, 0.03, 63, 0.008); g.tube([[0, 2.3, 0.03], [0, 2.42, 0.16], [0, 2.34, 0.26]], 0.012, 7); g.tour(0, 2.22, 0.26, [[0.12, 0], [0.1, 0.04], [0.03, 0.1], [0, 0.12]], 6); g.cylindre(0, 1.9, 0.26, 0.05, 0.065, 0.03, 6, 3);
    for (var i = 0; i < 6; i++) { var a = i * PI / 3; g.tube([[Math.cos(a) * 0.06, 1.92, 0.26 + Math.sin(a) * 0.06], [Math.cos(a) * 0.1, 2.22, 0.26 + Math.sin(a) * 0.1]], 0.006, 4, { bouts: false }); }
    g.couleur(1, 0.82, 0.5).matiere(0).emissif(0.85); g.tour(0, 1.94, 0.26, [[0.045, 0], [0.085, 0.27]], 6); g.emissif(0);
  }
  function banniereExpo(g, k) { // grande bannière d'exposition : une œuvre au milieu, sans aucun texte
    var C = [[0.55, 0.1, 0.13], [0.1, 0.2, 0.36], [0.12, 0.33, 0.28]][k % 3], T = window.CED_IMAGES.TABLEAUX, l = 1.15, y0 = 0.9, y1 = 5.4, H = y1 - y0;
    metal(g, [0.14, 0.14, 0.15], m.metal); g.tube([[-l / 2 - 0.08, y1 + 0.02, 0.14], [l / 2 + 0.08, y1 + 0.02, 0.14]], 0.022, 8); g.tube([[-l / 2 - 0.08, y0 - 0.02, 0.14], [l / 2 + 0.08, y0 - 0.02, 0.14]], 0.022, 8);
    [-1, 1].forEach(function (s) { g.tube([[s * (l / 2 - 0.1), y1 + 0.02, 0], [s * (l / 2 - 0.1), y1 + 0.02, 0.14]], 0.014, 6); g.tube([[s * (l / 2 - 0.1), y0 - 0.02, 0], [s * (l / 2 - 0.1), y0 - 0.02, 0.14]], 0.014, 6); });
    ton(g, C, m.tissu); g.nappe(function (u, v) { return [-l / 2 + u * l, y0 + (1 - v) * H, 0.14 + Math.sin(u * 5.2 + k) * 0.018 + Math.sin(v * 4) * 0.012]; }, 6, 10, { double: 1, lu: l, lv: H });
    ton(g, [0.88, 0.74, 0.42], m.tissu); g.boite(0, y0 + H * 0.86, 0.172, l * 0.8, 0.03, 0.004, 16).boite(0, y0 + H * 0.14, 0.172, l * 0.8, 0.03, 0.004, 16); g.image(T[(k * 5 + 1) % T.length], 0, y0 + H * 0.5, 0.18, l * 0.84, l * 0.84 * 1.3, { mat: 100 });
    ton(g, [0.88, 0.74, 0.42], m.tissu); g.bouger(0, y0 + H * 0.235, 0.174, 0, 0, PI / 4); g.boite(0, 0, 0, 0.16, 0.16, 0.004, 16); g.revenir();
  }

  // mur d'enceinte : un mètre, deux faces, chaperon ; pilier de temps en temps
  function enceinte(g, k, F, pilier) {
    g.couleur(0.56, 0.53, 0.48).matiere(m.pierre); g.boite(0, 0.25, 0, 1, 0.5, 0.3, 4 | 16 | 32); g.couleur(F[1], F[2], F[3]).matiere(F[0]); g.boite(0, 1.3, 0, 1, 1.7, 0.22, 16 | 32);
    g.couleur(0.66, 0.63, 0.57).matiere(m.platre); g.boite(0, 2.19, 0, 1.0, 0.08, 0.36, 4 | 8 | 16 | 32).boite(0, 2.26, 0, 1.0, 0.07, 0.24, 4 | 16 | 32);
    if (pilier) { g.boite(-0.5, 1.22, 0, 0.4, 2.44, 0.4, 1 | 2 | 16 | 32).boite(-0.5, 2.48, 0, 0.52, 0.1, 0.52, 63, 0.015).boite(-0.5, 0.15, 0, 0.48, 0.3, 0.48, 63, 0.015); g.boule(-0.5, 2.72, 0, 0.17, 0.17, 0.17, 14, 10); g.cylindre(-0.5, 2.52, 0, 0.1, 0.07, 0.06, 12, 0); }
    if (k < 0.3) { g.bouger(0, 0, 0.11); lierre(g, k * 97, 2.1); g.revenir(); } else if (k > 0.7) { g.bouger(0, 0, -0.11, 0, PI); lierre(g, k * 97, 2.2); g.revenir(); }
  }

  function habiller(X) {
    var N = X.N, O = X.O, D = X.D, A = D.A, HE = D.HE, W = N.W, H = N.H, pl = N.plan || {}, G = GENRES[pl.facade], id = pl.id || N.id, bilan = {}, mer = pl.alentours === 'mer';
    if (!G || mer) return bilan;
    var pris = []; N.meubles.forEach(function (M) { if (M.e >= N.sol) (pris[M.e] = pris[M.e] || []).push([M.x0, M.x1, M.y0, M.y1, M.T.h || 1]); });
    N.grappins.forEach(function (q) { (pris[q.e1] = pris[q.e1] || []).push([q.x1 - 0.7, q.x1 + 0.7, q.y1 - 0.7, q.y1 + 0.7, 2]); });
    N.cameras.forEach(function (q) { (pris[q.e] = pris[q.e] || []).push([q.x - 0.5, q.x + 0.5, q.y - 0.5, q.y + 0.5, 3]); });
    function libre(e, x, z, r) { var L = pris[e] || []; for (var i = 0; i < L.length; i++) if (L[i][0] < x + r && L[i][1] > x - r && L[i][2] < z + r && L[i][3] > z - r) return false; return true; }
    function dedans(e, x, z) { if (e < 0 || e >= N.E) return false; var k = O.pieceEn(N, e, x, z); return k >= 0 && !N.pieces[k].ext; }
    function compter(nom) { bilan[nom] = (bilan[nom] || 0) + 1; }
    var portes = {}; N.portes.forEach(function (P) { if (P.e !== N.sol || P.genre === 'fen') return; portes[P.x + ',' + P.y + ',' + P.cote] = P; });
    var tours = [], honneur = null;
    for (var e = N.sol; e < N.E; e++) for (var z = 0; z < H; z++) for (var x = 0; x < W; x++) {
      if (!dedans(e, x, z)) continue;
      for (var d = 0; d < 4; d++) {
        var code = O.areteCode(N, e, x, z, d); if (!code || code === A.MONTEE || code === A.BORD || code === A.GARDE) continue;
        var vx = x + DX[d], vz = z + DY[d]; if (dedans(e, vx, vz)) continue;
        tours.push({ e: e, x: x, z: z, d: d, code: code });
      }
    }
    var plein = {}; tours.forEach(function (f) { plein[f.e + ',' + f.x + ',' + f.z + ',' + f.d] = f.code; });
    tours.forEach(function (f) {
      var e = f.e, d = f.d, long = d & 1, px = f.x + 0.5 + DX[d] * 0.5, pz = f.z + 0.5 + DY[d] * 0.5, o = (d + 2) & 3, ax = DX[(d + 1) & 3], az = DY[(d + 1) & 3], c = long ? f.z : f.x, k = h2(f.x * 1.7 + f.z * 3.3, e + d);
      // repère : +x local vers (ax, az) ou l'inverse selon l'angle
      var a = ANGLE[o], sx = Math.cos(a) * ax - Math.sin(a) * az > 0 ? 1 : -1; // +1 : +x local va vers (ax, az)
      function voisin(s) { return plein[e + ',' + (f.x + s * ax) + ',' + (f.z + s * az) + ',' + d]; }
      function coin(s) { var ex = f.x + s * ax, ez = f.z + s * az; return !dedans(e, ex, ez) && !dedans(e, ex + DX[d], ez + DY[d]); } // angle sortant
      var gauche = coin(-sx), droite = coin(sx), g = X.geoExt(e), mur = f.code === A.MUR, bas = e === N.sol, haut = !dedans(e + 1, f.x, f.z), vg = voisin(-sx), vd = voisin(sx), balcon = e + 1 < N.E && O.pieceEn(N, e + 1, f.x + DX[d], f.z + DY[d]) >= 0;
      function place(dx) { g.placer(px + ax * sx * (dx || 0), e * HE, pz + az * sx * (dx || 0), a); g.emissif(0).matiere(0); g.bis = -1; g.dr = 0; }
      // corniche au sommet, bandeau entre deux étages
      if (!balcon) { place(); if (haut && G.corniche) corniche(g, G, HE, gauche ? 0.26 : 0, droite ? 0.26 : 0); else if (!haut || G.bardage) bandeau(g, G, HE, gauche ? 0.12 : 0, droite ? 0.12 : 0); }
      if (!mur) {
        if (G.store && bas && f.code === A.VITRE && libre(e, px + DX[d] * 0.3, pz + DY[d] * 0.3, 0.4)) { place(); store(g, k); compter('store'); }
        return;
      }
      var lib = libre(e, px + DX[d] * 0.2, pz + DY[d] * 0.2, 0.35);
      if (G.angle) { if (gauche) { place(); angle(g, G, HE, -1, bas); } if (droite) { place(); angle(g, G, HE, 1, bas); } }
      if (G.pilastre && c % G.pilastre === 0 && vg === A.MUR && !gauche && !droite && lib) { place(-0.5); pilastre(g, G, HE, bas, haut); compter('pilastre'); return; }
      if (G.baie && vg === A.MUR && vd === A.MUR && lib && !balcon && (bas ? c % 10 === (G.pilastre ? 2 : 4) : c % 5 === 2)) { place(); baie(g, G, Math.floor(c / 5)); compter('baie'); return; }
      if (G.bardage && vg === A.MUR && (c % 9 < 3) && lib) { place(); bardage(g, HE, c); compter('bardage'); return; }
      if (G.lierre && bas && lib && X.fin !== undefined && k < 0.16) { place(); lierre(g, k * 611, 3.2 + k * 8); compter('lierre'); }
    });
    // entrée principale : la porte (ou la paire) de l'entrée, du hall ou du passage
    N.portes.forEach(function (P) {
      if (honneur || P.e !== N.sol || P.genre === 'fen' || P.cote !== 0) return; var t = [P.a, P.b].map(function (q) { return q >= 0 ? N.pieces[q].type : ''; });
      if (!t.some(function (q) { return q === 'entree' || q === 'hall_musee' || q === 'hall_banque' || q === 'passage'; }) || !t.some(function (q) { return q === 'allee' || q === 'cour' || q === 'trottoir' || q === 'parvis'; })) return;
      var paire = !!portes[(P.x + 1) + ',' + P.y + ',0'], dehorsSud = dedans(P.e, P.x, P.y - 1), g = X.geoExt(P.e), cx = P.x + (paire ? 1 : 0.5), an = ANGLE[dehorsSud ? 0 : 2], zs = P.y, s = dehorsSud ? 1 : -1;
      honneur = P; g.placer(cx, P.e * HE, zs, an); g.emissif(0).matiere(0); entree(g, G, id, paire ? 1.9 : 0.95); compter('entree');
      [-1, 1].forEach(function (q) {
        var dx = (paire ? 1 : 0.5) + 0.95, cel = Math.floor(cx + q * dx), dz = dehorsSud ? P.y - 1 : P.y;
        if (id !== 'maison' && plein[P.e + ',' + cel + ',' + dz + ',' + (dehorsSud ? 2 : 0)] === A.MUR) { g.placer(cx + q * dx, P.e * HE, zs, an); g.emissif(0).matiere(0); lanterne(g); compter('lanterne'); }
        if (id === 'musee') { var bx = cx + q * 3.5, ok = true; for (var i = -1; i <= 0; i++) for (var e2 = P.e; e2 < P.e + 2; e2++) if (plein[e2 + ',' + Math.floor(bx + i * 0.6 + 0.3) + ',' + dz + ',' + (dehorsSud ? 2 : 0)] !== A.MUR) ok = false; if (ok) { g.placer(bx, P.e * HE, zs + 0.06 * s, an); g.emissif(0).matiere(0); banniereExpo(g, q + 1); compter('banniere'); } }
      });
    });
    return bilan;
  }

  window.CED_FACADES = { habiller: habiller, enceinte: enceinte };
})();
