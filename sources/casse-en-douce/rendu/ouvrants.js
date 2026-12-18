/*
 * Casse en Douce : ce qui s'ouvre — battants de portes et de fenêtres, tiroirs tirés, portes de meubles et de coffres, têtes de caméras
 * -> window.CED_OUVRANTS
 *
 *   OUV.style(N, P)                   allure d'une porte d'après ses deux pièces : 'blanc', 'bois', 'service', 'marin', 'entree', 'vitree', 'grille'…
 *   OUV.cadre(N, P)                   [matière, r, v, b] du dormant (monde.js)
 *   OUV.battant(g, style, P, h)       vantail : charnière en x = 0, sol en y = 0, s'étend vers +x (0,86 m)
 *   OUV.VERRE[style]                  [x0, y0, x1, y1] de sa vitre ; OUV.voyant(style, P) -> [x, y, z] de sa diode, ou null
 *   OUV.meuble[cle]                   ce que montre un meuble fouillé (voir TIR ci-dessous)
 *   OUV.ouvert(g, cle, T, C)          tiroir, caissette ou fond de placard, dans le repère du meuble ; OUV.porteMeuble(g, cle, T, C) : sa porte, charnière en 0
 *   OUV.trouvaille(cle, T, lat)       [x, y, z] où se pose l'objet trouvé (repère du meuble)
 *   OUV.camera(g)                     tête de caméra, pivot en 0, regard vers +z
 */
(function () {
  'use strict';
  var K = window.CED_MODELES.K, m = K.m, PI = Math.PI, ton = K.ton, fois = K.fois, metal = K.metal, h2 = K.h2, choix = K.choix, LAITON = K.LAITON, CHROME = K.CHROME, INOX = K.INOX, NOIR = K.NOIR, BOIS = K.BOIS;
  var L = 0.86, EP = { blindee: 0.16, badge: 0.05, service: 0.048, grille: 0.03, fen: 0.045 };
  var CLAIR = { papier: 1, platre: 1, carreaux: 1 }, BRUT = { beton: 1, acier: 1, brique: 1 };
  var PEINTURES = [[0.12, 0.23, 0.2], [0.14, 0.2, 0.32], [0.36, 0.1, 0.11], [0.2, 0.21, 0.23]];

  // ---------------------------------------------------------------- portes
  function murDe(N, P) { var a = N.pieces[P.a], b = N.pieces[P.b]; return a && !a.ext ? a.T.mur : b && !b.ext ? b.T.mur : 'pierre'; }
  function dehors(N, P) { var a = N.pieces[P.a], b = N.pieces[P.b]; return !a || !b || a.ext || b.ext; }
  function style(N, P) {
    if (P.genre === 'vitree' || P.genre === 'grille' || P.genre === 'blindee' || P.genre === 'badge' || P.genre === 'fen') return P.genre;
    var mur = murDe(N, P);
    if (mur === 'coque' || (N.id === 'yacht' && !BRUT[mur])) return 'marin';
    if (dehors(N, P)) return BRUT[mur] ? 'service' : 'entree';
    return BRUT[mur] ? 'service' : CLAIR[mur] ? 'blanc' : 'bois';
  }
  function cadre(N, P) {
    var s = style(N, P), mur = murDe(N, P);
    if (s === 'grille') return [m.metal, 0.12, 0.12, 0.13];
    if (s === 'blindee') return [m.metal, 0.46, 0.48, 0.53];
    if (s === 'badge') return [m.metal, 0.55, 0.57, 0.6];
    if (s === 'service' || BRUT[mur]) return [m.metal, 0.3, 0.32, 0.34];
    if (s === 'marin' || mur === 'coque') return [m.bois, 0.46, 0.25, 0.16];
    return CLAIR[mur] ? [0, 0.9, 0.89, 0.85] : [m.bois, 0.38, 0.26, 0.17];
  }
  // Les deux faces d'un vantail : f(s) dessine la face avant ; la poignée est du côté x = s × 0,36 (repère centré sur le vantail).
  function faces(g, f) { g.bouger(L / 2, 0, 0); f(1); g.bouger(0, 0, 0, 0, PI); f(-1); g.revenir(); g.revenir(); }
  function bequille(g, x, y, z, s, c) {
    metal(g, c); g.bouger(x, y, z, PI / 2); g.tour(0, 0, 0, [[0.025, 0], [0.025, 0.005], [0.021, 0.008], [0.01, 0.011], [0.0095, 0.036], [0, 0.037]], 14); g.revenir();
    g.tube([[x, y, z + 0.034], [x - s * 0.022, y + 0.001, z + 0.046], [x - s * 0.07, y, z + 0.048], [x - s * 0.118, y - 0.006, z + 0.045]], [0.0095, 0.0095, 0.0085, 0.0065], 8);
  }
  function plaque(g, x, y, z, l, h, c) { metal(g, c); g.boite(x, y, z + 0.0025, l, h, 0.005, 63, 0.0015); }
  function gonds(g, ep, c) { metal(g, c); [0.28, 1.02, 1.76].forEach(function (y) { [-1, 1].forEach(function (s) { g.cylindre(0.002, y - 0.05, s * ep / 2, 0.0085, 0.0085, 0.1, 8, 3); }); }); }
  function boitierVerrou(g, x, y, z) { ton(g, NOIR, m.plastique); g.boite(x, y, z + 0.007, 0.045, 0.075, 0.014, 63, 0.004); metal(g, CHROME); g.bouger(x, y - 0.016, z + 0.013, PI / 2); g.cylindre(0, 0, 0, 0.0095, 0.009, 0.004, 12); g.revenir(); ton(g, [0.02, 0.02, 0.02], 0); g.boite(x, y - 0.016, z + 0.0176, 0.0025, 0.009, 0.0005, 16); }

  function battant(g, st, P, h) {
    var ep = EP[st] || 0.044, d = ep / 2, c, ma = m.bois, i;
    if (st === 'grille') return grille(g, P);
    if (st === 'blindee') return blindee(g);
    if (st === 'fen') return fenetre(g);
    if (st === 'vitree') return vitree(g, P);
    if (st === 'blanc') { c = [0.9, 0.89, 0.85]; ma = 0; }
    else if (st === 'bois') c = [0.46, 0.31, 0.2];
    else if (st === 'marin') c = [0.5, 0.27, 0.17];
    else if (st === 'entree') { c = P.genre === 'alarme' ? PEINTURES[1] : PEINTURES[Math.floor(h * 4) % 4]; ma = m.laque; }
    else if (st === 'badge') { c = [0.6, 0.62, 0.65]; ma = m.metal; }
    else { c = choix([[0.42, 0.47, 0.5], [0.5, 0.5, 0.48], [0.36, 0.44, 0.42]], h, 2); ma = m.metal; }
    ton(g, c, ma); g.boite(L / 2, 1.012, 0, L, 2.0, ep, 63, 0.003);
    faces(g, function (s) {
      var x = s * 0.36; ton(g, c, ma);
      if (st === 'blanc' || st === 'entree') {
        if (st === 'entree') { K.panneau(g, -0.19, 1.62, 0.31, 0.52, d, 'moulure', 0.016); K.panneau(g, 0.19, 1.62, 0.31, 0.52, d, 'moulure', 0.016); K.panneau(g, 0, 1.06, 0.69, 0.42, d, 'moulure', 0.016); K.panneau(g, -0.19, 0.45, 0.31, 0.66, d, 'moulure', 0.016); K.panneau(g, 0.19, 0.45, 0.31, 0.66, d, 'moulure', 0.016); }
        else { K.panneau(g, -0.19, 1.42, 0.31, 0.92, d, 'moulure', 0.014); K.panneau(g, 0.19, 1.42, 0.31, 0.92, d, 'moulure', 0.014); K.panneau(g, -0.19, 0.49, 0.31, 0.72, d, 'moulure', 0.014); K.panneau(g, 0.19, 0.49, 0.31, 0.72, d, 'moulure', 0.014); }
      } else if (st === 'bois') { K.panneau(g, 0, 1.43, 0.68, 0.94, d, 'moulure', 0.016); K.panneau(g, 0, 0.5, 0.68, 0.74, d, 'moulure', 0.016); }
      else if (st === 'marin') { K.panneau(g, 0, 0.62, 0.66, 0.96, d, 'moulure', 0.014); metal(g, LAITON); g.anneau(0, 1.55, d + 0.006, 0.15, 0.02, 30, 8, 'z'); for (i = 0; i < 8; i++) g.boule(Math.cos(i * PI / 4) * 0.15, 1.55 + Math.sin(i * PI / 4) * 0.15, d + 0.026, 0.008, 0.008, 0.004, 7, 4); ton(g, [0.1, 0.15, 0.2], m.laque); g.bouger(0, 1.55, d, PI / 2); g.cylindre(0, 0, 0, 0.14, 0.14, 0.004, 26); g.revenir(); }
      else if (st === 'badge') { ton(g, fois(c, 0.7), m.metal); [0.5, 1.0, 1.5].forEach(function (y) { g.boite(0, y, d + 0.0004, L - 0.01, 0.006, 0.001, 16); }); plaque(g, 0, 0.16, d, 0.8, 0.24, INOX); }
      else { plaque(g, 0, 0.16, d, 0.8, 0.24, INOX); ton(g, fois(c, 0.82), m.metal); g.boite(0, 1.52, d + 0.004, 0.46, 0.18, 0.008, 63, 0.002); for (i = 0; i < 5; i++) { ton(g, fois(c, 0.5), m.metal); g.boite(0, 1.46 + i * 0.03, d + 0.0085, 0.4, 0.007, 0.001, 16); } }
      // ferrure
      var zf = d + (st === 'blanc' ? 0.014 : st === 'bois' || st === 'entree' ? 0.016 : 0), cf = st === 'blanc' || st === 'badge' || st === 'service' ? CHROME : LAITON;
      if (st === 'badge') {
        metal(g, INOX); g.tube([[x, 0.78, d], [x, 0.78, d + 0.05], [x, 1.3, d + 0.05], [x, 1.3, d]].map(function (q) { return [q[0] - s * 0.02, q[1], q[2]]; }), 0.012, 8);
        ton(g, NOIR, m.plastique); g.boite(x - s * 0.1, 1.2, d + 0.011, 0.07, 0.115, 0.022, 63, 0.006); ton(g, [0.25, 0.27, 0.3], m.plastique); g.boite(x - s * 0.1, 1.175, d + 0.0225, 0.05, 0.045, 0.002, 16);
      } else {
        zf = d + 0.0; bequille(g, x, 1.0, zf + (st === 'blanc' ? 0.014 : st === 'bois' || st === 'entree' ? 0.016 : 0), s, cf);
        if (P.verrou && P.genre !== 'alarme') boitierVerrou(g, x, 1.16, d + (st === 'blanc' ? 0.014 : st === 'bois' || st === 'entree' ? 0.016 : 0)); else { metal(g, cf); K.serrure(g, x, 0.9, d + (st === 'blanc' ? 0.014 : st === 'bois' || st === 'entree' ? 0.016 : 0), 0.012); }
      }
      if (st === 'entree' && s > 0) { metal(g, LAITON); g.boite(0, 1.06, d + 0.018, 0.26, 0.06, 0.006, 63, 0.002); ton(g, [0.05, 0.05, 0.05], 0); g.boite(0, 1.062, d + 0.0215, 0.2, 0.02, 0.001, 16); metal(g, LAITON); g.boule(0, 1.5, d + 0.02, 0.02, 0.02, 0.012, 10, 6); g.anneau(0, 1.45, d + 0.026, 0.045, 0.007, 18, 6, 'z'); g.bouger(0, 1.74, d + 0.0, PI / 2); g.cylindre(0, 0, 0, 0.012, 0.01, 0.006, 10); g.revenir(); }
      if (P.genre === 'alarme') { ton(g, [0.93, 0.93, 0.92], m.plastique); g.boite(s * 0.33, 1.88, d + 0.026, 0.1, 0.05, 0.026, 63, 0.005); }
    });
    gonds(g, ep, st === 'blanc' || st === 'service' || st === 'badge' ? CHROME : LAITON);
  }
  function vitree(g, P) {
    var c = P.bois ? [0.42, 0.28, 0.18] : [0.91, 0.9, 0.87], ma = P.bois ? m.bois : 0, e = 0.044, i, j; ton(g, c, ma);
    g.boite(0.055, 1.012, 0, 0.11, 2.0, e, 63, 0.003).boite(L - 0.055, 1.012, 0, 0.11, 2.0, e, 63, 0.003).boite(L / 2, 1.957, 0, L - 0.22, 0.11, e, 63, 0.003).boite(L / 2, 0.21, 0, L - 0.22, 0.395, e, 63, 0.003);
    for (i = 1; i < 4; i++) g.boite(L / 2, 0.41 + i * 0.373, 0, L - 0.22, 0.024, 0.032, 63, 0.005);
    g.boite(L / 2, 1.155, 0, 0.024, 1.5, 0.032, 63, 0.005);
    faces(g, function (s) { ton(g, c, ma); K.panneau(g, 0, 0.21, L - 0.26, 0.28, e / 2, 'moulure', 0.012); for (j = -1; j <= 1; j += 2) g.boite(j * 0.318, 1.155, e / 2 + 0.003, 0.012, 1.5, 0.008, 63, 0.002); bequille(g, s * 0.375, 1.0, e / 2, s, LAITON); if (P.verrou) boitierVerrou(g, s * 0.375, 1.16, e / 2); else K.serrure(g, s * 0.375, 0.9, e / 2, 0.012); });
    gonds(g, e, LAITON);
  }
  function fenetre(g) {
    var e = 0.045, i; ton(g, [0.92, 0.92, 0.89], 0);
    g.boite(0.03, 1.5, 0, 0.06, 1.12, e, 63, 0.004).boite(L - 0.03, 1.5, 0, 0.06, 1.12, e, 63, 0.004).boite(L / 2, 2.03, 0, L - 0.12, 0.06, e, 63, 0.004).boite(L / 2, 0.97, 0, L - 0.12, 0.06, e, 63, 0.004);
    g.boite(L / 2, 1.5, 0, 0.028, 1.02, 0.032, 63, 0.005); for (i = 1; i < 3; i++) g.boite(L / 2, 0.99 + i * 0.34, 0, L - 0.12, 0.024, 0.03, 63, 0.005);
    faces(g, function (s) { metal(g, LAITON); g.boite(s * 0.4, 1.5, e / 2 + 0.003, 0.026, 0.1, 0.006, 63, 0.002); g.tube([[s * 0.4, 1.5, e / 2], [s * 0.4, 1.5, e / 2 + 0.034], [s * 0.4, 1.4, e / 2 + 0.036]], 0.008, 8); });
    metal(g, LAITON); [1.12, 1.88].forEach(function (y) { [-1, 1].forEach(function (s) { g.cylindre(0.002, y - 0.035, s * e / 2, 0.008, 0.008, 0.07, 8, 3); }); });
  }
  function grille(g, P) {
    var i, c = [0.13, 0.13, 0.14]; ton(g, c, m.metal);
    g.boite(0.02, 1.0, 0, 0.034, 1.96, 0.034, 63, 0.004).boite(L - 0.02, 1.0, 0, 0.034, 1.96, 0.034, 63, 0.004);
    [0.12, 0.92, 1.1, 1.82].forEach(function (y) { g.boite(L / 2, y, 0, L - 0.06, 0.03, 0.022, 63, 0.003); });
    for (i = 0; i < 6; i++) { var x = 0.135 + i * 0.118; g.cylindre(x, 0.12, 0, 0.0095, 0.0095, 1.78, 8, 0); g.tour(x, 1.88, 0, [[0.0095, 0], [0.02, 0.012], [0.011, 0.024], [0.019, 0.045], [0, 0.13]], 8); ton(g, [0.6, 0.47, 0.22], m.metal_poli); g.boule(x, 1.46, 0, 0.018, 0.026, 0.018, 8, 6); ton(g, c, m.metal); }
    for (i = 0; i < 5; i++) g.anneau(0.194 + i * 0.118, 1.01, 0, 0.056, 0.0075, 18, 6, 'z');
    for (i = 0; i < 3; i++) { var a = 0.194 + i * 0.236; g.tube([[a - 0.05, 0.14, 0], [a - 0.06, 0.3, 0], [a, 0.42, 0], [a + 0.05, 0.34, 0], [a + 0.02, 0.28, 0]], 0.0075, 6); }
    ton(g, [0.22, 0.22, 0.24], m.metal); g.boite(L - 0.09, 1.0, 0, 0.12, 0.18, 0.06, 63, 0.005); faces(g, function (s) { metal(g, LAITON); g.boule(s * 0.34, 1.02, 0.056, 0.026, 0.026, 0.026, 12, 8); g.bouger(s * 0.34, 1.02, 0.028, PI / 2); g.cylindre(0, 0, 0, 0.01, 0.01, 0.02, 8, 0); g.revenir(); K.serrure(g, s * 0.34, 0.95, 0.03, 0.013); });
    ton(g, c, m.metal); [0.35, 1.65].forEach(function (y) { g.cylindre(0.0, y - 0.05, 0, 0.02, 0.02, 0.1, 10, 3); });
  }
  function blindee(g) { // porte de chambre forte
    var e = EP.blindee, i; ton(g, [0.5, 0.52, 0.55], m.metal); g.boite(L / 2, 1.012, 0, L, 2.0, e, 63, 0.012);
    metal(g, INOX); for (i = 0; i < 6; i++) { g.bouger(L - 0.05, 0.3 + i * 0.29, 0, 0, 0, -PI / 2); g.cylindre(0, 0, 0, 0.026, 0.024, 0.075, 14, 1); g.revenir(); }
    faces(g, function (s) {
      var d = e / 2; ton(g, [0.6, 0.62, 0.65], m.metal); g.boite(0, 1.012, d + 0.011, L - 0.16, 1.82, 0.022, 63, 0.008); metal(g, LAITON); g.boite(0, 1.012, d + 0.0232, L - 0.23, 1.74, 0.002, 16); ton(g, [0.6, 0.62, 0.65], m.metal); g.boite(0, 1.012, d + 0.0246, L - 0.25, 1.72, 0.002, 16);
      metal(g, CHROME); for (i = 0; i < 10; i++) [-1, 1].forEach(function (q) { g.boule(q * (L / 2 - 0.04), 0.14 + i * 0.194, d, 0.013, 0.013, 0.008, 8, 5); });
      if (s > 0) { K.volant(g, 0, 1.0, d + 0.024, 0.17, 5); g.image('cadran_coffre', 0, 1.46, d + 0.0435, 0.17, 0.17, { mat: 101 }); metal(g, CHROME); g.bouger(0, 1.46, d + 0.022, PI / 2); g.tour(0, 0, 0, [[0.098, 0], [0.096, 0.014], [0.086, 0.0212]], 26); g.revenir(); ton(g, NOIR, m.plastique); g.boite(0.22, 1.46, d + 0.034, 0.1, 0.15, 0.022, 63, 0.005); g.image('pave', 0.22, 1.45, d + 0.0458, 0.085, 0.115, { mat: 102, em: 0.25 }); }
      else { metal(g, INOX); [0.45, 1.0, 1.55].forEach(function (y) { g.tube([[-0.3, y, d + 0.045], [0.3, y, d + 0.045]], 0.016, 10); [-0.2, 0.2].forEach(function (x) { g.boite(x, y, d + 0.04, 0.05, 0.07, 0.04, 63, 0.006); }); }); g.tube([[0, 0.45, d + 0.05], [0, 1.55, d + 0.05]], 0.018, 10); g.boite(0, 1.0, d + 0.05, 0.16, 0.16, 0.05, 63, 0.01); K.volant(g, 0, 1.0, d + 0.06, 0.12, 4); }
    });
    ton(g, [0.36, 0.38, 0.41], m.metal); [0.35, 1.0, 1.65].forEach(function (y) { g.cylindre(0.0, y - 0.09, e / 2, 0.035, 0.035, 0.18, 14, 3); g.boite(0.06, y, e / 2 + 0.004, 0.12, 0.13, 0.02, 63, 0.005); });
  }
  var VERRE = { vitree: [0.11, 0.41, 0.75, 1.9], fen: [0.06, 1.0, 0.8, 2.0] };
  // diode du verrou : [x depuis la charnière, y, distance à l'axe du vantail]
  function voyant(st, P) {
    if (st === 'fen' || !(P.verrou || P.genre === 'alarme')) return null;
    if (P.genre === 'alarme') return [0.76, 1.88, 0.022 + 0.041];
    if (st === 'badge') return [0.69, 1.238, 0.025 + 0.0235];
    if (st === 'blindee') return [0.65, 1.56, 0.08 + 0.026];
    if (st === 'grille') return [0.77, 1.07, 0.032];
    return [st === 'vitree' ? 0.805 : 0.79, 1.18, 0.022 + (st === 'blanc' ? 0.014 : st === 'bois' || st === 'entree' ? 0.016 : 0) + 0.0145];
  }

  // ---------------------------------------------------------------- meubles fouillés
  // t : 'tiroir' (tiré), 'boite' (boîte tirée d'une étagère), 'porte' (porte ouverte et tablette), 'caisse' (caissette sortie), 'carton', 'assise', 'coffre', 'cases'
  //   x, y : milieu de la façade ; l, h : sa taille ; p : de combien elle sort ; z : recul du plan de façade ; ma : matière
  var TIR = {
    chevet: { t: 'tiroir', y: 0.4, l: 0.42, h: 0.13, p: 0.28 }, commode: { t: 'tiroir', y: 0.725, l: 1.0, h: 0.18, p: 0.3 }, bureau: { t: 'tiroir', y: 0.665, l: 0.52, h: 0.1, p: 0.3 }, meuble_tv: { t: 'tiroir', y: 0.3, l: 0.5, h: 0.2, p: 0.3 },
    bibliotheque: { t: 'boite', x: -0.24, y: 0.85, l: 0.3, h: 0.16, p: 0.24 }, buffet: { t: 'tiroir', y: 0.77, l: 0.54, h: 0.15, p: 0.3 }, vaisselier: { t: 'tiroir', y: 0.74, l: 0.6, h: 0.15, p: 0.3 },
    plan_travail: { t: 'tiroir', y: 0.75, l: 0.86, h: 0.16, p: 0.32, ma: 'cuisine' }, etabli: { t: 'tiroir', y: 0.79, l: 0.5, h: 0.11, p: 0.3 }, console_entree: { t: 'tiroir', y: 0.725, l: 0.44, h: 0.12, p: 0.26 },
    bar: { t: 'tiroir', y: 0.8, l: 0.48, h: 0.16, p: 0.4, z: 0.1 }, comptoir_accueil: { t: 'tiroir', y: 0.8, l: 0.55, h: 0.16, p: 0.4, z: 0.1 }, guichet: { t: 'tiroir', y: 0.84, l: 0.5, h: 0.16, p: 0.4, z: 0.1 },
    pupitre_securite: { t: 'tiroir', y: 0.68, l: 0.5, h: 0.12, p: 0.32, ma: 'gris' }, table_atelier: { t: 'tiroir', y: 0.755, l: 0.58, h: 0.15, p: 0.3, ma: 'clair' }, bureau_direction: { t: 'tiroir', y: 0.655, l: 0.8, h: 0.1, p: 0.3, ma: 'acajou' },
    classeur: { t: 'tiroir', y: 0.83, l: 0.46, h: 0.28, p: 0.4, ma: 'gris', dossiers: 1 }, etabli_joaillier: { t: 'tiroir', y: 0.78, l: 0.46, h: 0.1, p: 0.3 }, machine_sous: { t: 'tiroir', y: 0.36, l: 0.44, h: 0.12, p: 0.24, ma: 'gris' },
    armoire: { t: 'porte', x0: 0, x1: 0.62, y0: 0.13, y1: 1.9, yt: 0.98, int: 'linge' }, frigo: { t: 'porte', x0: -0.355, x1: 0.355, y0: 0.74, y1: 1.84, yt: 1.12, int: 'froid' }, lavabo: { t: 'porte', x0: 0, x1: 0.305, y0: 0.14, y1: 0.79, yt: 0.45, int: 'sombre', z: 0.03 },
    casiers: { t: 'porte', x0: 0.004, x1: 0.32, y0: 0.1, y1: 1.9, yt: 1.0, int: 'fer', z: 0.02 }, boite_lettres: { t: 'porte', x0: -0.15, x1: 0.15, y0: 0.9, y1: 1.1, yt: 0.91, int: 'sombre', bas: 1 },
    cartons: { t: 'carton' }, coffre_jouets: { t: 'caisse' }, coffre_marin: { t: 'caisse' }, caisse_bois: { t: 'caisse' }, caisses_pile: { t: 'caisse' }, sac_postal: { t: 'caisse' },
    canape: { t: 'assise', y: 0.47 }, banquette: { t: 'assise', y: 0.47 }, banquette_train: { t: 'assise', y: 0.47 },
    coffre_fort: { t: 'coffre', y: 0.51, charniere: [0.305, -0.03] }, coffre_grand: { t: 'coffre', y: 0.985, charniere: [0.5, -0.03] }, casiers_coffre: { t: 'cases', y: 1.0 },
  };
  function teinteMeuble(g, d, C, k) {
    k = k || 1;
    if (d.ma === 'cuisine') { var c = K.couleurCuisine(C); ton(g, fois(c, k), c === INOX ? m.metal : m.laque); }
    else if (d.ma === 'gris') ton(g, fois([0.56, 0.58, 0.6], k), m.metal);
    else if (d.ma === 'clair') ton(g, fois([0.72, 0.73, 0.74], k), m.laque);
    else if (d.ma === 'acajou') ton(g, fois(BOIS.acajou, k), m.bois);
    else K.bois(g, C, k);
  }
  function ouvert(g, cle, T, C) {
    var d = TIR[cle], i, z, x = (d && d.x) || 0; if (!d) return;
    if (d.t === 'tiroir' || d.t === 'boite') {
      z = T.p / 2 - 0.012 - (d.z || 0); var zf = z + d.p, l = d.l, h = d.h, b = d.t === 'boite', dur = d.ma === 'gris' || d.ma === 'clair';
      if (b) { ton(g, choix([[0.5, 0.2, 0.18], [0.2, 0.32, 0.42], [0.36, 0.42, 0.3]], C.h, 3), m.carton); g.boite(x, d.y, zf - 0.005, l, h, 0.01, 63, 0.002); metal(g, LAITON); g.boite(x, d.y + 0.02, zf + 0.001, 0.09, 0.04, 0.003); ton(g, [0.93, 0.9, 0.82], m.papier); g.boite(x, d.y + 0.02, zf + 0.0028, 0.076, 0.028, 0.001, 16); ton(g, [0.42, 0.18, 0.16], m.carton); }
      else { teinteMeuble(g, d, C); g.boite(x, d.y, zf - 0.008, l, h, 0.016, 63, 0.002); K.panneau(g, x, d.y, l, h, zf, dur || d.ma === 'cuisine' ? 'plat' : 'cadre', 0.012); if (dur) { metal(g, CHROME); K.barre(g, x, d.y - h * 0.12, zf + 0.012, 0.13, 0, 0.006); } else if (l > 0.75) { K.poignee(g, 'bouton', x - l * 0.28, d.y, zf + 0.012, 0.1); K.poignee(g, 'bouton', x + l * 0.28, d.y, zf + 0.012, 0.1); } else K.poignee(g, 'bouton', x, d.y, zf + 0.012, 0.1); if (dur) ton(g, [0.5, 0.52, 0.54], m.metal); else ton(g, BOIS.pin, m.bois); }
      var lp = d.p + 0.04, zc = zf - lp / 2 - 0.004, hc = h - 0.035; [-1, 1].forEach(function (s) { g.boite(x + s * (l / 2 - 0.02), d.y - 0.008, zc, 0.011, hc, lp); }); g.boite(x, d.y - h / 2 + 0.014, zc, l - 0.04, 0.009, lp);
      ton(g, dur ? [0.2, 0.21, 0.22] : choix([[0.36, 0.1, 0.13], [0.16, 0.28, 0.22], [0.62, 0.55, 0.42], [0.18, 0.2, 0.34]], C.h, 6), dur ? m.plastique : m.velours); g.boite(x, d.y - h / 2 + 0.0205, zc, l - 0.055, 0.004, lp, 4);
      if (d.dossiers) for (i = 0; i < 9; i++) { ton(g, choix([[0.75, 0.6, 0.35], [0.35, 0.5, 0.62], [0.45, 0.58, 0.42]], C.h, i), m.carton); g.bouger(x, d.y - 0.02, zf - 0.05 - i * 0.038, -0.12); g.boite(0, 0, 0, l - 0.07, h - 0.1, 0.004, 63, 0); ton(g, [0.94, 0.93, 0.88], m.papier); g.boite(-0.12 + (i % 3) * 0.12, h / 2 - 0.045, 0, 0.07, 0.016, 0.005); g.revenir(); }
      return;
    }
    if (d.t === 'porte') {
      z = T.p / 2 - (d.z || 0) + 0.012; var w = d.x1 - d.x0, xm = (d.x0 + d.x1) / 2, ym = (d.y0 + d.y1) / 2, hh = d.y1 - d.y0, froid = d.int === 'froid';
      if (froid) ton(g, [0.86, 0.91, 0.94], m.plastique).emissif(0.22); else ton(g, d.int === 'fer' ? [0.07, 0.08, 0.09] : [0.075, 0.055, 0.045], 0);
      g.boite(xm, ym, z - 0.004, w - 0.012, hh - 0.012, 0.004, 16); g.emissif(0);
      var bord = function () { if (froid) ton(g, [0.9, 0.92, 0.94], m.plastique); else if (d.int === 'fer') ton(g, [0.36, 0.4, 0.44], m.metal); else K.bois(g, C, 0.9); };
      bord(); if (d.int !== 'sombre' || cle === 'lavabo') (d.int === 'linge' ? [0.45, 0.98, 1.5] : d.int === 'froid' ? [0.98, 1.12 - 0.001, 1.36, 1.6] : d.int === 'fer' ? [1.0, 1.6] : [0.45]).forEach(function (y) { g.boite(xm, y - 0.012, z + 0.002, w - 0.016, 0.02, 0.016, 63, 0.002); });
      if (d.int === 'linge' && g.fin) [[0.18, 0.457, 0], [0.45, 0.457, 1], [0.18, 1.512, 2], [0.45, 1.512, 3]].forEach(function (q) { for (i = 0; i < 4; i++) { ton(g, choix([[0.75, 0.74, 0.7], [0.35, 0.45, 0.58], [0.6, 0.3, 0.3], [0.55, 0.6, 0.45]], C.h, q[2] * 4 + i), m.tissu); g.boite(q[0], q[1] + i * 0.034 - 0.012 + 0.017, z + 0.008, 0.21, 0.03, 0.02, 63, 0.009); } });
      if (froid && g.fin) { [[-0.24, 1.37, [0.92, 0.92, 0.95], 0.2], [-0.16, 1.37, [0.85, 0.5, 0.2], 0.16], [0.18, 1.61, [0.3, 0.5, 0.3], 0.14], [-0.2, 1.61, [0.8, 0.2, 0.2], 0.1], [0.05, 1.61, [0.95, 0.85, 0.5], 0.07], [0.22, 1.37, [0.5, 0.65, 0.85], 0.09]].forEach(function (q) { ton(g, q[2], m.laque); g.boite(q[0], q[1] + q[3] / 2 - 0.001, z + 0.01, 0.07, q[3], 0.03, 63, 0.01); }); }
      // tablette tirée : c'est là que se trouve l'objet
      if (!d.bas) { bord(); g.boite(xm, d.yt - 0.011, z + 0.11, w - 0.05, 0.018, 0.26, 63, 0.004); }
      return;
    }
    if (d.t === 'carton') { K.carton(g, 0.02, 0, T.p / 2 + 0.23, 0.42, 0.24, 0.32, 0.12, { ouvert: 1 }); return; }
    if (d.t === 'caisse') { // caissette de bois et sa paille
      g.bouger(0, 0, T.p / 2 + 0.24, 0, -0.1); ton(g, BOIS.brut, m.bois); [0.045, 0.115, 0.185].forEach(function (y, k) { var cc = fois(BOIS.brut, 0.94 + k * 0.05); ton(g, cc, m.bois); g.boite(0, y, 0.16, 0.48, 0.06, 0.012, 63, 0.002).boite(0, y, -0.16, 0.48, 0.06, 0.012, 63, 0.002).boite(-0.234, y, 0, 0.012, 0.06, 0.31, 63, 0.002).boite(0.234, y, 0, 0.012, 0.06, 0.31, 63, 0.002); }); ton(g, fois(BOIS.brut, 0.85), m.bois); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { g.boite(q[0] * 0.218, 0.108, q[1] * 0.142, 0.024, 0.216, 0.024, 63, 0.002); });
      ton(g, [0.79, 0.67, 0.38], m.osier); g.coussin(0, 0.11, 0, 0.45, 0.16, 0.3, 0.3, 10); if (g.fin) for (i = 0; i < 26; i++) { var a = h2(i, 1) * 6.28, r = 0.04 + h2(i, 2) * 0.1; ton(g, fois([0.86, 0.74, 0.44], 0.8 + h2(i, 3) * 0.3), 0); var px = (h2(i, 4) - 0.5) * 0.38, pz = (h2(i, 5) - 0.5) * 0.24; g.tube([[px, 0.17, pz], [px + Math.cos(a) * r * 0.5, 0.205 + h2(i, 6) * 0.015, pz + Math.sin(a) * r * 0.5], [px + Math.cos(a) * r, 0.18, pz + Math.sin(a) * r]], 0.002, 3); }
      g.revenir(); return;
    }
    if (d.t === 'cases') { // quatre coffrets individuels tirés de leur case
      var wc = (T.l - 0.06) / 6; for (i = 0; i < 4; i++) { var xc = -T.l / 2 + 0.03 + wc * (i + 1.5); z = T.p / 2 - 0.02; ton(g, [0.03, 0.03, 0.035], 0); g.boite(xc, 1.0, z + 0.022, wc - 0.016, 0.195, 0.002, 16); ton(g, [0.5, 0.52, 0.54], m.metal); g.boite(xc, 0.915, z + 0.17, 0.25, 0.008, 0.34); [-1, 1].forEach(function (s) { g.boite(xc + s * 0.123, 0.96, z + 0.17, 0.006, 0.1, 0.34); }); g.boite(xc, 0.96, z + 0.338, 0.25, 0.1, 0.006); metal(g, LAITON); g.boite(xc, 0.965, z + 0.343, 0.07, 0.012, 0.012, 63, 0.004); ton(g, [0.36, 0.08, 0.11], m.velours); g.boite(xc, 0.921, z + 0.17, 0.238, 0.005, 0.33, 4);
        ton(g, [0.66, 0.67, 0.68], m.metal); g.bouger(xc - wc / 2 + 0.012, 1.0, z + 0.016, 0, -1.9); g.boite(wc / 2 - 0.01, 0, 0, wc - 0.02, 0.195, 0.016, 63, 0.003); g.revenir(); }
    }
  }
  function porteMeuble(g, cle, T, C) { // charnière : arête x1 (côté droit), x de la porte vers les négatifs ; boîte aux lettres : volet rabattu autour de son bas
    var d = TIR[cle], w = d.x1 - d.x0, h = d.y1 - d.y0, y = (d.y0 + d.y1) / 2;
    if (d.t !== 'porte') { g.bouger(-d.charniere[0], 0, -(T.p / 2 + d.charniere[1])); K.porteCoffre[cle](g, T, C); g.revenir(); return; }
    if (d.bas) { ton(g, [0.24, 0.36, 0.45], m.laque); g.boite(0, h / 2, 0.006, w, h, 0.012, 63, 0.002); ton(g, [0.13, 0.2, 0.26], m.laque); g.boite(0, h / 2, 0, w - 0.02, h - 0.02, 0.003, 32); return; }
    if (cle === 'frigo') { ton(g, [0.9, 0.9, 0.88], m.laque); g.boite(-w / 2, y, 0.03, w, h, 0.05, 63, 0.016); ton(g, [0.84, 0.87, 0.9], m.plastique); g.boite(-w / 2, y, 0.002, w - 0.06, h - 0.06, 0.014, 63, 0.004); [0.86, 1.22, 1.56].forEach(function (q, k) { ton(g, [0.8, 0.86, 0.9], m.plastique); g.boite(-w / 2, q, -0.045, w - 0.1, 0.07, 0.008).boite(-w / 2, q - 0.035, -0.022, w - 0.1, 0.006, 0.05); if (g.fin) for (var i = 0; i < 4; i++) { if ((i + k) % 4 === 3) continue; ton(g, [[0.9, 0.9, 0.92], [0.75, 0.25, 0.18], [0.35, 0.5, 0.25], [0.9, 0.65, 0.2]][(i + k) % 4], m.laque); g.tour(-0.12 - i * 0.15, q - 0.03, -0.022, [[0.024, 0], [0.026, 0.1], [0.011, 0.15], [0.012, 0.18], [0, 0.182]], 9); } }); metal(g, CHROME); g.tube([[-w + 0.06, 0.86, 0.055], [-w + 0.06, 0.88, 0.08], [-w + 0.06, 1.38, 0.08], [-w + 0.06, 1.4, 0.055]], 0.009, 8); return; }
    if (cle === 'casiers') { ton(g, choix([[0.34, 0.44, 0.53], [0.53, 0.55, 0.57], [0.36, 0.46, 0.4], [0.6, 0.36, 0.28]], C.s, 1), m.metal); g.boite(-w / 2, y, 0.008, w - 0.006, h, 0.016, 63, 0.003); for (var j = 0; j < 4; j++) { ton(g, [0.08, 0.09, 0.1], 0); g.boite(-w / 2, 1.68 + j * 0.03, 0.0165, w * 0.5, 0.008, 0.001, 16).boite(-w / 2, 1.68 + j * 0.03, -0.0005, w * 0.5, 0.008, 0.001, 32); } ton(g, [0.7, 0.72, 0.74], m.metal_poli); g.boite(-w + 0.04, 1.0, 0.022, 0.02, 0.1, 0.014, 63, 0.004); return; }
    var pub = cle === 'lavabo' && C.t === 'sanitaires'; if (pub) ton(g, [0.5, 0.53, 0.55], m.laque); else if (cle === 'lavabo' && !K.de(C.s, 2)) ton(g, [0.9, 0.9, 0.88], m.laque); else K.bois(g, C);
    g.boite(-w / 2, y, 0.008, w - 0.006, h - 0.006, 0.016, 63, 0.002); var za = K.panneau(g, -w / 2, y, w - 0.006, h - 0.006, 0.016, pub ? 'plat' : 'cadre', 0.014); K.poignee(g, pub ? 'barre' : 'bouton', -w + 0.045, y, za, 0.12, 1);
  }
  function trouvaille(cle, T, lat) {
    var d = TIR[cle]; if (!d) return [lat, Math.min(T.h, 1.25) + 0.01, T.p / 2 - 0.1];
    if (d.t === 'tiroir' || d.t === 'boite') return [(d.x || 0) + lat * (d.t === 'boite' ? 0.5 : 1), d.dossiers ? d.y + d.h / 2 - 0.075 : d.y - d.h / 2 + 0.023, T.p / 2 - (d.z || 0) + d.p * 0.52];
    if (d.t === 'porte') return [(d.x0 + d.x1) / 2 + lat * 0.6, d.yt, T.p / 2 - (d.z || 0) + (d.bas ? 0.1 : 0.15)];
    if (d.t === 'carton') return [0.02, 0.2, T.p / 2 + 0.23];
    if (d.t === 'caisse') return [lat * 0.6, 0.195, T.p / 2 + 0.24];
    if (d.t === 'cases') return [lat * ((T.l - 0.06) / 6) / 0.32, 0.924, T.p / 2 + 0.14];
    if (d.t === 'coffre') return [lat * 0.95, d.y, T.p / 2 - 0.2];
    return [lat, d.y, 0.16];
  }

  function camera(g) {
    ton(g, [0.88, 0.89, 0.91], m.plastique); g.boite(0, -0.03, 0.05, 0.088, 0.078, 0.2, 63, 0.014); g.boite(0, 0.016, 0.066, 0.104, 0.01, 0.25, 63, 0.004); ton(g, [0.2, 0.21, 0.23], m.plastique); g.boite(0, -0.03, 0.152, 0.078, 0.068, 0.012, 63, 0.004);
    g.bouger(0, -0.03, 0.155, PI / 2); g.tour(0, 0, 0, [[0.029, 0], [0.029, 0.018], [0.024, 0.018], [0.022, 0.008]], 18); g.revenir(); ton(g, [0.05, 0.07, 0.13], m.laque); g.boule(0, -0.03, 0.158, 0.023, 0.023, 0.012, 14, 8); ton(g, [0.55, 0.57, 0.6], m.metal); g.boule(0, 0.03, 0, 0.026, 0.026, 0.026, 10, 8); g.boite(0, 0.018, 0, 0.03, 0.03, 0.03);
    ton(g, [0.1, 0.1, 0.11], m.plastique); g.tube([[0, -0.03, -0.05], [0, -0.02, -0.09], [0, 0.06, -0.1], [0, 0.16, -0.05]], 0.006, 6);
  }

  window.CED_OUVRANTS = { style: style, cadre: cadre, battant: battant, VERRE: VERRE, voyant: voyant, meuble: TIR, ouvert: ouvert, porteMeuble: porteMeuble, trouvaille: trouvaille, camera: camera, L: L };
})();
