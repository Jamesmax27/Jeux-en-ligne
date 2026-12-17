/*
 * Casse en Douce : personnages articulés (voleurs, gardes, habitants, chien) -> window.CED_PERSONNAGES
 *
 *   const gens = CED_PERSONNAGES.creer(moteur);
 *   gens.debut()                                  vide la liste de l'image
 *   gens.corps(x, y, z, a, o, lum)                un personnage ; y : sol ; a : angle de la simulation
 *     o : { type 'voleur' | 'garde' | 'habitant', v (apparence), teinte, cheveux, marche (phase), vit (0 à 1), accroupi (0 à 1), porte, attrape, panique, assis, sac (0 à 1), torche, t }
 *   gens.dormeur(x, y, z, r, o, lum)              sous sa couverture ; y : dessus du lit ; r : orientation du lit (x, z du milieu de l'oreiller au pied)
 *   gens.chien(x, y, z, a, eveille, t, lum)
 *   gens.liste                                    [{ lot, m, o, sans }] : à dessiner (moteur.maille) et pour les ombres (moteur.ombresMobiles)
 *   gens.liberer()
 *
 * Un corps : douze morceaux (tronc, tête, bras, avant-bras, cuisses, jambes, pieds) fabriqués une fois par costume, placés par un petit squelette ;
 * les pieds sont posés au sol, les genoux se plient d'eux-mêmes (accroupi, marche). Repère d'un morceau : y vers le haut, +z devant, +x à sa gauche.
 */
(function () {
  'use strict';
  var m = window.CED_MATIERES.N, K = window.CED_MODELES.K, ton = K.ton, metal = K.metal, fois = K.fois, PI = Math.PI;
  var OR = [0.84, 0.64, 0.26], NOIR = [0.1, 0.1, 0.11], LAITON = [0.86, 0.7, 0.38];
  var PEAUX = [[0.8, 0.57, 0.44], [0.64, 0.42, 0.3], [0.84, 0.63, 0.51], [0.4, 0.26, 0.19], [0.74, 0.52, 0.39]], FIN = 4;

  // --- surfaces du corps : anneaux [hauteur, demi-largeur, demi-profondeur, dx, dz, carré] de bas en haut ---
  function ent(a, b, c, d, t) { return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
  function anneau(S, y, q) {
    var n = S.length - 1, i = 0;
    while (i < n - 1 && y > S[i + 1][0]) i++;
    var A = S[i ? i - 1 : 0], B = S[i], C = S[i + 1], D = S[Math.min(n, i + 2)], t = Math.max(0, Math.min(1, (y - B[0]) / ((C[0] - B[0]) || 1)));
    for (var j = 1; j < 6; j++) q[j] = ent(A[j] || 0, B[j] || 0, C[j] || 0, D[j] || 0, t);
    return q;
  }
  function sg(v, e) { return v < 0 ? -Math.pow(-v, e) : Math.pow(v, e); }
  // Forme : fonction (angle depuis l'avant, positif vers la gauche ; hauteur ; épaisseur en plus) -> point
  function forme(S, relief) {
    var q = [0, 0, 0, 0, 0, 0];
    return function (ps, y, ep) {
      anneau(S, y, q);
      var c = Math.cos(ps), s = Math.sin(ps), e = 1 - (q[5] || 0), x = sg(s, e), z = sg(c, e), p = [q[3] + x * Math.max(0, q[1] + (ep || 0)), y, q[4] + z * Math.max(0, q[2] + (ep || 0))];
      if (relief) relief(p, ps, y);
      return p;
    };
  }
  // Peau entière, de y0 à y1 ; serre (0 à 0,8) : points resserrés devant
  function peau(g, F, y0, y1, n, nv, o) {
    o = o || {}; var k = o.serre || 0, ep = o.ep || 0;
    g.nappe(function (u, v) { var w = (u - 0.5) * 2 * PI, ps = w - k * Math.sin(w); return F(ps, y0 + (y1 - y0) * v, typeof ep === 'function' ? ep(ps, v) : ep); }, n, nv, { lu: (o.lu || 0.9) * FIN, lv: (o.lv || (y1 - y0)) * FIN });
  }
  // Pièce posée sur la peau, entre deux angles et deux hauteurs (hauteurs : nombres ou fonctions de l'angle)
  function piece(g, F, a0, a1, y0, y1, ep, nu, nv, o) {
    if (a0 > a1) { var ec = a0; a0 = a1; a1 = ec; }
    function val(f, a) { return typeof f === 'function' ? f(a) : f; }
    g.nappe(function (u, v) { var a = a0 + (a1 - a0) * u, b = val(y0, a), c = val(y1, a); return F(a, b + (c - b) * v, typeof ep === 'function' ? ep(a, v, u) : ep); }, nu || 8, nv || 3, { lu: ((o && o.lu) || 0.15) * FIN, lv: ((o && o.lv) || 0.1) * FIN });
  }
  // Bande qui suit un chemin sur la peau : points [angle, hauteur]
  function bande(g, F, pts, l, ep, n) {
    g.nappe(function (u, v) {
      var t = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(t)), k = t - i, a = pts[i], b = pts[i + 1], da = b[0] - a[0], dy = b[1] - a[1];
      var A = pts[Math.max(0, i - 1)], D = pts[Math.min(pts.length - 1, i + 2)], an = ent(A[0], a[0], b[0], D[0], k), y = ent(A[1], a[1], b[1], D[1], k), lo = Math.hypot(da * 0.14, dy) || 1, w = (u - 0.5) * l;
      return F(an - dy / lo * w / 0.14 * -1, y - da * 0.14 / lo * w, ep + (1 - Math.pow(Math.abs(u * 2 - 1), 4)) * 0.002);
    }, 4, n || pts.length * 4, { lu: l * FIN, lv: 0.4 * FIN });
  }

  // --- tête : menton à 0,085, yeux à 0,176, sommet à 0,303 (origine : base du cou) ---
  var S_TETE = [[-0.05, 0.062, 0.062, 0, -0.014], [0.0, 0.054, 0.056, 0, -0.013], [0.045, 0.052, 0.057, 0, -0.012], [0.07, 0.052, 0.066, 0, -0.004], [0.086, 0.052, 0.077, 0, 0.004], [0.11, 0.061, 0.085, 0, 0.002], [0.145, 0.069, 0.09, 0, 0], [0.18, 0.073, 0.094, 0, -0.002], [0.215, 0.075, 0.097, 0, -0.005],
    [0.245, 0.071, 0.092, 0, -0.008], [0.268, 0.061, 0.079, 0, -0.01], [0.286, 0.045, 0.058, 0, -0.012], [0.297, 0.026, 0.034, 0, -0.012], [0.302, 0.0, 0.0, 0, -0.012]];
  function bosse(x, y, cx, cy, lx, ly) { var a = (x - cx) / lx, b = (y - cy) / ly; return Math.exp(-a * a - b * b); }
  function visage(p) {
    if (p[2] < 0.02) return;
    var x = p[0], ax = Math.abs(x), y = p[1], z = 0;
    if (y > 0.07 && y < 0.24) {
      var n = y > 0.146 ? Math.max(0, 1 - (y - 0.146) / 0.05) : Math.max(0, 1 - (0.146 - y) / 0.013); n = n * n * (3 - 2 * n);
      z += (0.006 + 0.02 * Math.max(0, 1 - Math.abs(y - 0.146) / 0.05)) * n * Math.exp(-x * x / (y < 0.158 ? 0.00022 : 0.00011));
      z -= 0.011 * bosse(ax, y, 0.031, 0.176, 0.015, 0.011);
      z += 0.0045 * bosse(ax, y, 0.028, 0.197, 0.022, 0.008) + 0.004 * bosse(ax, y, 0.043, 0.146, 0.018, 0.016);
      z += 0.0055 * bosse(x, y, 0, 0.1165, 0.021, 0.0045) + 0.006 * bosse(x, y, 0, 0.1065, 0.019, 0.005) - 0.003 * bosse(x, y, 0, 0.1115, 0.024, 0.0025) + 0.007 * bosse(x, y, 0, 0.088, 0.018, 0.01);
    }
    p[2] += z;
  }
  var F_TETE = forme(S_TETE, visage), F_CRANE = forme(S_TETE);
  function tete(g, c, o) {
    ton(g, c, 0); peau(g, F_TETE, -0.045, 0.302, 34, 44, { serre: 0.55 });
    [-1, 1].forEach(function (s) {
      ton(g, c, 0); g.bouger(s * 0.076, 0.163, -0.008, 0.12, s * 0.35); g.boule(0, 0, 0, 0.009, 0.03, 0.019, 9, 7); ton(g, fois(c, 0.78), 0); g.boule(s * 0.005, 0.003, 0.002, 0.005, 0.018, 0.011, 8, 5); g.revenir();
      if (o.yeux === 'fermes') { ton(g, fois(c, 0.95), 0); g.boule(s * 0.031, 0.175, 0.0765, 0.0135, 0.01, 0.009, 9, 6); ton(g, [0.16, 0.1, 0.08], 0); g.tube([[s * 0.019, 0.1735, 0.0845], [s * 0.031, 0.1695, 0.0862], [s * 0.043, 0.1735, 0.0795]], 0.0013, 5); }
      else {
        ton(g, [0.93, 0.92, 0.9], m.laque); g.boule(s * 0.0305, 0.176, 0.0745, 0.0128, 0.0088, 0.0105, 10, 7); ton(g, o.iris || [0.22, 0.15, 0.1], m.laque); g.boule(s * 0.0298, 0.176, 0.0822, 0.0055, 0.0058, 0.0035, 8, 5);
        ton(g, fois(c, 0.9), 0); g.tube([[s * 0.0175, 0.1795, 0.081], [s * 0.026, 0.1855, 0.0862], [s * 0.037, 0.185, 0.083], [s * 0.046, 0.178, 0.0725]], 0.0024, 5);
      }
      ton(g, o.sourcils || [0.2, 0.14, 0.1], m.velours); g.tube([[s * 0.0145, 0.1965, 0.0925], [s * 0.028, 0.203, 0.0925], [s * 0.047, 0.198, 0.0765]], [0.0022, 0.0034, 0.0014], 6);
    });
    ton(g, [c[0] * 0.82, c[1] * 0.58, c[2] * 0.55], 0); g.tube([[-0.021, 0.1115, 0.0845], [-0.01, 0.1125, 0.0925], [0, 0.1115, 0.0945], [0.01, 0.1125, 0.0925], [0.021, 0.1115, 0.0845]], [0.0008, 0.0026, 0.003, 0.0026, 0.0008], 6);
  }
  // Chevelure : de la racine (selon l'angle) au sommet ; tombe : longueur derrière
  function cheveux(g, genre, c, teint) {
    g.teintable(teint); ton(g, c, m.moquette);
    var front = genre === 'degarni' ? 0.262 : 0.236;
    function racine(a) { var b = Math.abs(a); return b < 0.75 ? front - b * 0.006 + (genre === 'ras' ? 0 : 0.011 * Math.cos((a - 0.35) * 2.6) * (1 - b / 0.75) + Math.sin(a * 23) * 0.0016) : b < 1.15 ? front + (0.185 - front) * (b - 0.75) / 0.4 : b < 1.5 ? 0.185 - (b - 1.15) * 0.1 : Math.max(0.062, 0.15 - (b - 1.5) * 0.075); }
    var ep = genre === 'ras' ? 0.0035 : genre === 'court' ? 0.011 : 0.014;
    g.nappe(function (u, v) {
      var w = (u - 0.5) * 2 * PI, a = w, y0 = racine(a), y = y0 + (0.3015 - y0) * Math.pow(v, 0.85), me = genre === 'ras' ? 0 : (Math.sin(a * 17 + v * 9) * 0.0022 + Math.sin(a * 31 - v * 5) * 0.0011) * (1 - v * 0.7);
      var p = F_CRANE(a, y, ep * Math.min(1, 0.25 + v * 9) + me); if (genre !== 'ras') { p[1] += v * ep * 0.8; if (Math.abs(a) < 0.9 && genre !== 'degarni') { var f = Math.max(0, 1 - Math.abs(v - 0.12) / 0.2) * Math.cos(a * 1.7); p[2] += f * 0.008; p[1] += f * 0.006; } } return p;
    }, 40, 12, { lu: 0.5, lv: 0.15 });
    if (genre === 'long' || genre === 'queue') {
      if (genre === 'long') g.nappe(function (u, v) { var a = (u - 0.5) * 3.9, b = PI + a * -1, k = 1 - v, l = 0.02 + 0.2 * k, p = F_CRANE(b, 0.2 + v * 0.05, 0.016 + Math.sin(u * 60) * 0.0025); p[1] = 0.24 - 0.27 * k + Math.abs(Math.sin(u * 23)) * 0.008 * k; p[2] = p[2] * (1 - k * 0.12) + 0.01 * k; p[0] *= 1 + 0.12 * Math.sin(k * 2.4); void l; return p; }, 30, 8, { double: true, lu: 0.4, lv: 0.25 });
      else { g.tube([[0, 0.235, -0.1], [0, 0.245, -0.135], [0.004, 0.17, -0.155], [0.0, 0.08, -0.135], [-0.005, 0.02, -0.125]], [0.02, 0.028, 0.03, 0.022, 0.004], 9); g.teintable(false); ton(g, [0.7, 0.25, 0.3], m.velours); g.anneau(0, 0.238, -0.115, 0.018, 0.006, 12, 6, 'z'); }
    }
    if (genre === 'chignon') { g.boule(0, 0.27, -0.085, 0.04, 0.036, 0.036, 12, 8); for (var i = 0; i < 5; i++) g.anneau(0, 0.262 + i * 0.006, -0.085, 0.037 - Math.abs(i - 2) * 0.003, 0.005, 14, 5); }
    g.teintable(false);
  }

  // --- tronc : origine aux hanches, épaules à 0,445, base du cou à 0,53 ---
  var S_TRONC = [[-0.1, 0.168, 0.118, 0, 0.0, 0.12], [-0.02, 0.17, 0.121, 0, 0, 0.12], [0.07, 0.158, 0.11, 0, 0.002, 0.1], [0.14, 0.152, 0.106, 0, 0.004, 0.1], [0.24, 0.163, 0.114, 0, 0.004, 0.12], [0.34, 0.18, 0.122, 0, 0.002, 0.16], [0.41, 0.19, 0.113, 0, -0.004, 0.16], [0.455, 0.186, 0.092, 0, -0.01, 0.1], [0.488, 0.142, 0.077, 0, -0.013, 0.02], [0.515, 0.085, 0.066, 0, -0.013, 0], [0.54, 0.064, 0.062, 0, -0.012, 0], [0.549, 0.04, 0.04, 0, -0.012, 0]];
  function plis(am) { return function (p, a, y) { var k = am * (Math.sin(a * 5 + y * 34) * Math.exp(-Math.pow((y - 0.14) / 0.05, 2)) + Math.sin(a * 3 - y * 26) * 0.6 * Math.exp(-Math.pow((y - 0.3) / 0.1, 2))); p[0] += Math.sin(a) * k; p[2] += Math.cos(a) * k; }; }
  var F_VESTE = forme(S_TRONC, plis(0.004)), F_LISSE = forme(S_TRONC);
  function ceinture(g, c, boucle) {
    ton(g, c, m.cuir); peau(g, F_LISSE, 0.018, 0.056, 26, 2, { ep: 0.009 });
    metal(g, boucle); g.bouger(0, 0.037, 0.13); g.boite(0, 0, 0.002, 0.045, 0.036, 0.007, 63, 0.002); ton(g, c, m.cuir); g.boite(0, 0, 0.006, 0.028, 0.02, 0.004); metal(g, boucle); g.boite(0.004, 0, 0.0085, 0.02, 0.004, 0.003); g.revenir();
  }
  var TRONCS = {
    voleur: function (g) {
      var v = [0.16, 0.17, 0.2], v2 = [0.115, 0.12, 0.145];
      ton(g, [0.15, 0.15, 0.17], m.tissu); peau(g, F_LISSE, -0.1, 0.03, 24, 4, { ep: 0.002 });
      ton(g, v, m.tissu); peau(g, F_VESTE, 0.0, 0.548, 28, 20, { ep: function (a, w) { return 0.006 + 0.008 * Math.max(0, 1 - w * 9); } });
      // empiècement et brassards à la couleur du joueur
      g.teintable(true); ton(g, [0.92, 0.92, 0.92], m.tissu); piece(g, F_LISSE, -PI, PI, function (a) { return 0.395 + 0.018 * Math.cos(a * 2); }, 0.497, 0.0105, 28, 5); piece(g, F_LISSE, -PI, PI, 0.262, 0.286, 0.0095, 26, 1);
      ton(g, [0.8, 0.8, 0.8], m.velours); // foulard noué autour du cou
      g.nappe(function (u, w) { var a = u * 2 * PI, b = w * 2 * PI, r = 0.073 + Math.cos(b) * 0.017 + Math.sin(a * 7) * 0.002; return [Math.sin(a) * r * 1.02, 0.528 + Math.sin(b) * 0.021 - Math.cos(a) * 0.012 + Math.sin(a * 5 + b) * 0.002, Math.cos(a) * r - 0.012]; }, 26, 8, { lu: 0.5, lv: 0.12 });
      g.profil([[-0.045, 0.0], [0.045, 0.0], [0.012, -0.062], [0, -0.072], [-0.012, -0.062]], 0, 0.518, 0.083, 0.008); g.teintable(false);
      ton(g, v2, m.tissu); bande(g, F_LISSE, [[0, 0.06], [0, 0.2], [0, 0.4], [0, 0.46]], 0.016, 0.013, 12); metal(g, [0.7, 0.72, 0.75]); g.boite(0, 0.43, 0.12, 0.007, 0.018, 0.005);
      [-1, 1].forEach(function (s) { // poches, bretelles du sac
        ton(g, v2, m.tissu); piece(g, F_LISSE, s * 0.42, s * 0.98, 0.1, 0.18, 0.0125, 5, 3); piece(g, F_LISSE, s * 0.4, s * 1.0, 0.168, 0.19, 0.016, 5, 1);
        ton(g, [0.36, 0.3, 0.2], m.tissu); bande(g, F_LISSE, [[s * 1.9, 0.17], [s * 1.25, 0.2], [s * 0.78, 0.3], [s * 0.7, 0.4], [s * 0.82, 0.47], [s * 1.9, 0.5], [s * 2.55, 0.46]], 0.042, 0.015, 26);
        metal(g, LAITON); var p = F_LISSE(s * 0.74, 0.335, 0.021); g.bouger(p[0], p[1], p[2], 0, s * 0.6); g.boite(0, 0, 0, 0.05, 0.026, 0.005, 63, 0.002); g.revenir();
      });
      ceinture(g, [0.26, 0.17, 0.1], [0.75, 0.76, 0.78]);
      // sacoche, rouleau de corde, pied-de-biche
      ton(g, [0.34, 0.23, 0.14], m.cuir); g.bouger(0.165, 0.0, 0.055, 0, 1.1); g.boite(0, -0.015, 0.01, 0.085, 0.09, 0.04, 63, 0.01); g.boite(0, 0.016, 0.014, 0.092, 0.045, 0.044, 63, 0.012); metal(g, LAITON); g.boule(0, 0.002, 0.037, 0.007); g.revenir();
      ton(g, [0.72, 0.6, 0.4], m.tissu); g.bouger(-0.186, -0.03, 0.02, 0, -1.4); for (var i = 0; i < 4; i++) g.anneau((i % 2) * 0.004, -i * 0.003, 0.008 + i * 0.008, 0.052, 0.0062, 18, 5, 'z'); g.revenir(); metal(g, [0.8, 0.3, 0.2]); g.bouger(-0.182, 0.028, 0.02, 0, -1.4); g.anneau(0, 0, 0.018, 0.017, 0.0035, 12, 5, 'z'); g.revenir();
      ton(g, [0.55, 0.09, 0.07], m.laque); g.tube([[0.09, 0.07, -0.135], [0.09, -0.07, -0.134]], 0.0085, 6); metal(g, [0.62, 0.64, 0.68]); g.tube([[0.09, -0.068, -0.134], [0.09, -0.1, -0.134], [0.09, -0.118, -0.142], [0.09, -0.12, -0.158], [0.09, -0.108, -0.17]], [0.0085, 0.0085, 0.0085, 0.008, 0.004], 6);
    },
    garde: function (g) {
      var ch = [0.56, 0.66, 0.8], ma = [0.13, 0.16, 0.27];
      ton(g, ma, m.tissu); peau(g, F_LISSE, -0.1, 0.03, 24, 4, { ep: 0.003 });
      ton(g, ch, m.tissu); peau(g, F_VESTE, 0.02, 0.548, 28, 20, { ep: function (a, w) { return 0.003 + 0.012 * Math.max(0, 1 - Math.abs(w - 0.06) * 10); } });
      // col, cravate, patte de boutonnage
      ton(g, fois(ch, 1.1), m.tissu); [-1, 1].forEach(function (s) { g.nappe(function (u, v) { var a = s * (0.12 + u * 2.95), y = 0.505 + 0.036 * v - (1 - u) * 0.012 * (1 - v), p = F_LISSE(a, 0.53, 0.012 + (1 - v) * 0.012 * (s > 0 ? 1 : 1)); return [p[0], y, p[2] + (1 - v) * (1 - u) * 0.016]; }, s > 0 ? 12 : 12, 3, { double: true, lu: 0.9, lv: 0.16 }); });
      ton(g, ma, m.tissu); g.boule(0, 0.502, 0.083, 0.014, 0.014, 0.01, 8, 6); bande(g, F_LISSE, [[0, 0.1], [0, 0.13], [0, 0.3], [0, 0.47]], 0.04, 0.0125, 12); metal(g, OR); g.boite(0, 0.285, 0.1385, 0.044, 0.006, 0.004);
      [-1, 1].forEach(function (s) {
        ton(g, fois(ch, 0.92), m.tissu); piece(g, F_LISSE, s * 0.38, s * 0.82, 0.285, 0.355, 0.0085, 5, 3); piece(g, F_LISSE, s * 0.36, s * 0.84, function (a) { return 0.338 - 0.012 * Math.cos((Math.abs(a) - 0.6) * 6); }, 0.366, 0.0125, 6, 1); metal(g, [0.8, 0.82, 0.84]); var p = F_LISSE(s * 0.6, 0.334, 0.0155); g.boule(p[0], p[1], p[2], 0.005);
        // épaulettes à deux galons
        ton(g, ma, m.tissu); g.bouger(s * 0.128, 0.492, -0.012, 0, 0, s * -0.42); g.boite(0, 0, 0, 0.105, 0.01, 0.05, 63, 0.004); metal(g, OR); g.boite(s * 0.028, 0.006, 0, 0.009, 0.004, 0.046); g.boite(s * 0.008, 0.006, 0, 0.009, 0.004, 0.046); g.boule(s * -0.036, 0.007, 0, 0.006, 0.004, 0.006); g.revenir();
      });
      // insigne doré, radio d'épaule
      metal(g, OR); var b = F_LISSE(0.6, 0.39, 0.0115); g.bouger(b[0], b[1], b[2], -0.08, 0.5); var et = [], i; for (i = 0; i < 10; i++) et.push([Math.sin(i * PI / 5) * (i % 2 ? 0.0125 : 0.025), Math.cos(i * PI / 5) * (i % 2 ? 0.0125 : 0.025)]); g.profil(et, 0, 0, 0, 0.006); g.anneau(0, 0, 0.003, 0.0155, 0.0028, 14, 5, 'z'); ton(g, [0.14, 0.24, 0.5], m.laque); g.boule(0, 0, 0.003, 0.009, 0.009, 0.004, 8, 5); g.revenir();
      ton(g, [0.09, 0.09, 0.1], m.plastique || m.laque); var c = F_LISSE(-0.95, 0.425, 0.022); g.bouger(c[0], c[1], c[2], -0.1, -0.7); g.boite(0, 0, 0, 0.042, 0.058, 0.026, 63, 0.006); ton(g, [0.22, 0.22, 0.24], m.metal); for (i = 0; i < 4; i++) g.boite(0, 0.014 - i * 0.009, 0.014, 0.028, 0.003, 0.002); g.revenir(); ton(g, [0.07, 0.07, 0.08], m.laque); g.tube([[c[0], c[1] - 0.03, c[2]], [c[0] + 0.015, 0.3, 0.135], [-0.11, 0.16, 0.125], [-0.15, 0.06, 0.085]], 0.0032, 5);
      ceinture(g, [0.1, 0.09, 0.09], OR);
      ton(g, [0.1, 0.1, 0.11], m.laque); g.bouger(-0.172, 0.02, 0.06, 0, -1.2); g.boite(0, -0.005, 0.012, 0.055, 0.115, 0.034, 63, 0.006); g.cylindre(0.016, 0.05, 0.012, 0.006, 0.004, 0.075, 7); ton(g, [0.2, 0.85, 0.35], 0).emissif(0.8); g.boite(-0.014, 0.046, 0.03, 0.005, 0.005, 0.003); g.emissif(0); g.revenir();
      ton(g, [0.12, 0.1, 0.1], m.cuir); g.bouger(0.168, 0.012, 0.062, 0, 1.15); g.boite(0, 0, 0.012, 0.07, 0.07, 0.034, 63, 0.01); g.boite(0, 0.016, 0.015, 0.074, 0.04, 0.036, 63, 0.01); metal(g, [0.8, 0.82, 0.84]); g.boule(0, 0.006, 0.034, 0.006); g.revenir();
      metal(g, [0.78, 0.75, 0.62]); g.bouger(0.183, -0.005, -0.03, 0, 1.6); g.anneau(0, -0.02, 0.018, 0.022, 0.0024, 14, 5, 'z'); for (i = 0; i < 4; i++) { g.bouger(Math.sin(i - 1.5) * 0.014, -0.04, 0.02, 0, 0, (i - 1.5) * 0.28); g.boite(0, -0.026, i * 0.002, 0.006, 0.045, 0.0024); g.anneau(0, 0.002, i * 0.002, 0.008, 0.0024, 9, 4, 'z'); g.boite(0.005, -0.043, i * 0.002, 0.008, 0.008, 0.0024); g.revenir(); } g.revenir();
    },
    habitant: function (g) {
      g.teintable(true); ton(g, [0.9, 0.9, 0.9], m.tissu); peau(g, F_VESTE, -0.1, 0.548, 28, 22, { ep: function (a, w) { return 0.008 + 0.012 * Math.max(0, 1 - w * 5); } });
      ton(g, [0.62, 0.62, 0.64], m.tissu); for (var i = 0; i < 18; i++) { var a = -PI + (i + 0.5) / 18 * 2 * PI; if (Math.abs(a) < 0.12) continue; piece(g, F_VESTE, a - 0.045, a + 0.045, -0.095, 0.47, 0.0125, 1, 14, { lu: 0.02, lv: 0.5 }); }
      ton(g, [1, 1, 1], m.tissu); bande(g, F_LISSE, [[0.05, -0.09], [0.05, 0.1], [0.05, 0.3], [0.05, 0.44]], 0.036, 0.0175, 14);
      [-1, 1].forEach(function (s) { g.nappe(function (u, v) { var b = s * (0.1 + u * 3.0), p = F_LISSE(b, 0.515, 0.012 + (1 - v) * 0.034 * (0.5 + 0.5 * Math.cos(b))); return [p[0] * (1 + (1 - v) * 0.25), 0.53 - (1 - v) * (0.018 + 0.05 * Math.max(0, Math.cos(b))), p[2]]; }, 14, 3, { double: true, lu: 0.9, lv: 0.2 }); });
      piece(g, F_LISSE, 0.4, 0.85, 0.28, 0.36, 0.017, 5, 3); g.teintable(false);
      ton(g, [0.92, 0.9, 0.85], m.laque); for (i = 0; i < 4; i++) { var p = F_LISSE(0.05, 0.02 + i * 0.12, 0.021); g.boule(p[0], p[1], p[2], 0.008, 0.008, 0.003, 8, 5); }
    },
  };

  // --- membres : origine à l'articulation, vers le bas ; s : +1 gauche, −1 droite ---
  var S_BRAS = [[-0.315, 0.036, 0.038], [-0.28, 0.043, 0.045], [-0.2, 0.046, 0.049], [-0.1, 0.053, 0.058], [-0.03, 0.058, 0.066], [0.012, 0.052, 0.06, -0.006], [0.036, 0.034, 0.042, -0.014], [0.047, 0, 0, -0.016]];
  var S_AVANT = [[-0.252, 0.029, 0.032], [-0.2, 0.034, 0.037], [-0.1, 0.042, 0.044], [-0.03, 0.044, 0.046], [0.012, 0.039, 0.041], [0.035, 0.022, 0.024], [0.042, 0, 0]];
  var S_CUISSE = [[-0.47, 0.054, 0.058, 0, 0], [-0.43, 0.06, 0.066, 0, 0.002], [-0.3, 0.068, 0.075, 0, 0.002], [-0.15, 0.08, 0.088, 0, 0], [-0.04, 0.088, 0.098, 0, -0.004], [0.03, 0.082, 0.094, 0, -0.006], [0.075, 0.055, 0.066, 0, -0.006], [0.095, 0, 0, 0, -0.006]];
  var S_JAMBE = [[-0.39, 0.056, 0.063, 0, -0.004], [-0.36, 0.053, 0.06, 0, -0.005], [-0.24, 0.051, 0.06, 0, -0.01], [-0.13, 0.056, 0.067, 0, -0.012], [-0.03, 0.056, 0.061, 0, 0], [0.02, 0.048, 0.052, 0, 0.002], [0.045, 0.027, 0.03, 0, 0.002], [0.055, 0, 0, 0, 0.002]];
  function fronces(am, f, y0, l) { return function (p, a, y) { var k = am * Math.sin(y * f + a * 2 + Math.sin(a * 3)) * Math.exp(-Math.pow((y - y0) / l, 2)); p[0] += Math.sin(a) * k; p[2] += Math.cos(a) * k; }; }
  function costume(type) {
    return type === 'voleur' ? { manche: [0.16, 0.17, 0.2], poignet: [0.115, 0.12, 0.145], pantalon: [0.15, 0.15, 0.17], main: [0.13, 0.12, 0.12], mainMa: m.cuir, soulier: [0.13, 0.13, 0.15], semelle: [0.88, 0.88, 0.86] }
      : type === 'garde' ? { manche: [0.56, 0.66, 0.8], poignet: [0.6, 0.7, 0.85], pantalon: [0.13, 0.16, 0.27], soulier: [0.07, 0.07, 0.08], semelle: [0.05, 0.05, 0.05] }
        : { manche: [0.9, 0.9, 0.9], poignet: [1, 1, 1], pantalon: [0.86, 0.86, 0.86], soulier: [0.7, 0.7, 0.72], semelle: [0.85, 0.82, 0.76], teint: true };
  }
  function main(g, c, ma, s, poing) { // paume tournée vers la cuisse
    ton(g, c, ma); g.tour(0, -0.266, 0, [[0.026, 0], [0.027, 0.04]], 10, { plat: 1.1 }); g.coussin(0, -0.302, 0.002, 0.034, 0.085, 0.078, 0.62, 12);
    for (var i = 0; i < 4; i++) {
      var z = 0.029 - i * 0.0185, l = [0.07, 0.078, 0.073, 0.058][i], r = 0.0088 - i * 0.0005;
      if (poing) g.tube([[0.002, -0.335, z], [-s * 0.006, -0.358, z], [-s * 0.03, -0.362, z], [-s * 0.041, -0.342, z], [-s * 0.034, -0.322, z]], [r * 1.05, r * 1.1, r, r, r * 0.8], 7);
      else g.tube([[0.001, -0.335, z], [-s * 0.002, -0.335 - l * 0.45, z * 1.08], [-s * 0.011, -0.335 - l * 0.8, z * 1.1], [-s * 0.021, -0.335 - l, z * 1.1]], [r * 1.05, r, r * 0.95, r * 0.7], 7);
    }
    if (poing) g.tube([[-s * 0.006, -0.288, 0.036], [-s * 0.02, -0.315, 0.05], [-s * 0.036, -0.342, 0.04], [-s * 0.042, -0.35, 0.018]], [0.011, 0.0105, 0.0095, 0.007], 7);
    else g.tube([[-s * 0.006, -0.288, 0.034], [-s * 0.012, -0.315, 0.05], [-s * 0.016, -0.345, 0.055]], [0.011, 0.0098, 0.007], 7);
  }
  function brasDe(g, type, s) {
    var C = costume(type), SB = S_BRAS.map(function (q) { return [q[0], q[1], q[2], (q[3] || 0) * s]; }), F = forme(SB, fronces(0.0035, 60, -0.27, 0.06)); g.teintable(C.teint); ton(g, C.manche, m.tissu); peau(g, F, -0.315, 0.0465, 16, 14, { ep: type === 'habitant' ? 0.006 : 0.002, lu: 0.35 });
    if (type === 'voleur') { g.teintable(true); ton(g, [0.92, 0.92, 0.92], m.tissu); peau(g, forme(S_BRAS), -0.15, -0.105, 16, 2, { ep: 0.006 }); }
    if (type === 'garde') { ton(g, [0.13, 0.16, 0.27], m.tissu); var G = forme(S_BRAS); piece(g, G, s * 1.0, s * 2.1, function (a) { return -0.12 - 0.022 * Math.cos((Math.abs(a) - 1.55) * 2.6); }, -0.06, 0.0055, 7, 3); metal(g, OR); bande(g, G, [[s * 1.15, -0.1], [s * 1.55, -0.085], [s * 1.95, -0.1]], 0.007, 0.0075, 8); }
    g.teintable(false);
  }
  function avantBras(g, type, s, poing, peauC) {
    var C = costume(type); g.teintable(C.teint); ton(g, C.manche, m.tissu); peau(g, forme(S_AVANT, fronces(0.003, 70, -0.2, 0.05)), -0.245, 0.041, 16, 12, { ep: type === 'habitant' ? 0.007 : 0.002, lu: 0.3 });
    ton(g, C.poignet, m.tissu); g.tour(0, -0.252, 0, [[0.028, 0], [0.036, 0], [0.038, 0.004], [0.038, 0.03], [0.034, 0.034]], 16, { plat: 1.06 }); g.teintable(false);
    main(g, C.main || peauC, C.main ? C.mainMa : 0, s, poing);
    if (type === 'garde' && s > 0) { metal(g, [0.2, 0.2, 0.22], m.cuir); g.tour(0, -0.268, 0, [[0.0285, 0], [0.0295, 0.004], [0.0295, 0.014], [0.0285, 0.018]], 12, { plat: 1.1 }); }
  }
  function cuisse(g, type, s) {
    var C = costume(type); g.teintable(C.teint); ton(g, C.pantalon, m.tissu); peau(g, forme(S_CUISSE, fronces(0.004, 46, -0.42, 0.07)), -0.47, 0.094, 18, 14, { lu: 0.5 }); g.teintable(false);
    var G = forme(S_CUISSE);
    if (type === 'voleur') { ton(g, [0.115, 0.115, 0.135], m.tissu); piece(g, G, s * 0.95, s * 2.15, -0.3, -0.15, 0.009, 7, 4); piece(g, G, s * 0.9, s * 2.2, -0.178, -0.135, 0.0135, 7, 1); metal(g, [0.6, 0.6, 0.62]); var p = G(s * 1.55, -0.165, 0.016); g.boule(p[0], p[1], p[2], 0.005); }
    if (type === 'garde') { ton(g, [0.62, 0.5, 0.22], m.tissu); piece(g, G, s * 1.45, s * 1.68, -0.45, 0.02, 0.0035, 1, 12, { lu: 0.02, lv: 0.4 }); }
    if (type === 'habitant') { g.teintable(true); ton(g, [0.6, 0.6, 0.62], m.tissu); for (var i = 0; i < 8; i++) { var a = (i + 0.5) / 8 * 2 * PI; piece(g, G, a - 0.06, a + 0.06, -0.46, 0.0, 0.003, 1, 8, { lu: 0.02, lv: 0.4 }); } g.teintable(false); }
  }
  function jambe(g, type, s) {
    var C = costume(type), G = forme(S_JAMBE); g.teintable(C.teint); ton(g, C.pantalon, m.tissu); peau(g, forme(S_JAMBE, fronces(0.0045, 52, -0.33, 0.06)), -0.39, 0.054, 18, 14, { lu: 0.4 }); g.teintable(false);
    ton(g, fois(C.pantalon, 0.7), m.tissu); g.teintable(C.teint); g.tour(0, -0.392, -0.004, [[0.044, 0.006], [0.056, 0], [0.058, 0.004], [0.058, 0.014]], 16, { plat: 1.12 }); g.teintable(false);
    if (type === 'voleur') { ton(g, [0.08, 0.08, 0.09], m.cuir); g.bouger(0, 0.0, 0.045, 0.06); g.coussin(0, -0.01, 0.006, 0.088, 0.125, 0.034, 0.5, 12); ton(g, [0.22, 0.22, 0.25], m.laque); g.coussin(0, -0.008, 0.018, 0.062, 0.085, 0.022, 0.6, 10); g.revenir(); ton(g, [0.08, 0.08, 0.09], m.cuir); peau(g, G, -0.06, -0.045, 14, 1, { ep: 0.004 }); }
    if (type === 'garde') { ton(g, [0.62, 0.5, 0.22], m.tissu); piece(g, G, s * 1.4, s * 1.75, -0.385, 0.0, 0.0035, 1, 10, { lu: 0.02, lv: 0.4 }); }
    if (type === 'habitant') { g.teintable(true); ton(g, [0.6, 0.6, 0.62], m.tissu); for (var i = 0; i < 7; i++) { var a = (i + 0.5) / 7 * 2 * PI; piece(g, G, a - 0.08, a + 0.08, -0.37, 0.0, 0.0055, 1, 8, { lu: 0.02, lv: 0.4 }); } g.teintable(false); }
  }
  // pied : origine à la cheville (8 cm du sol), pointe vers +z
  function pied(g, type, s) {
    var C = costume(type), baskets = type === 'voleur', chausson = type === 'habitant';
    g.bouger(0, 0, 0, PI / 2); // y local : vers l'avant ; z local : vers le bas
    var S = [[-0.075, 0.0, 0.0, 0, 0.03], [-0.07, 0.022, 0.026, 0, 0.034], [-0.05, 0.035, 0.044, 0, 0.026], [0.0, 0.037, 0.05, 0, 0.02], [0.05, 0.039, 0.036, 0, 0.036], [0.1, 0.044, 0.027, 0, 0.046], [0.15, 0.042, 0.023, 0, 0.05], [0.178, 0.028, 0.017, 0, 0.054], [0.188, 0, 0, 0, 0.056]];
    g.teintable(C.teint); ton(g, fois(C.soulier, chausson ? 0.85 : 1), chausson ? m.velours : baskets ? m.tissu : m.cuir); peau(g, forme(S, function (p) { if (p[2] > 0.073) p[2] = 0.073; }), -0.075, 0.188, 16, 16, { lu: 0.25 }); g.teintable(false);
    g.revenir();
    var tr = [], i, n = 22; for (i = 0; i < n; i++) { var a = i / n * 2 * PI, z = -Math.cos(a), w = z > 0 ? 0.047 - Math.pow(z, 4) * 0.012 : 0.04; tr.push([Math.sin(a) * w * (Math.abs(z) > 0.9 ? 0.9 : 1), 0.056 + z * 0.135]); }
    if (baskets) g.teintable(false); ton(g, C.semelle, m.laque); g.profil(tr, 0, -0.07, 0, 0.02, 'y'); if (!baskets && !chausson) g.boite(0, -0.068, -0.05, 0.066, 0.024, 0.05, 63, 0.004);
    if (baskets) { g.teintable(true); ton(g, [0.9, 0.9, 0.9], m.tissu); [-1, 1].forEach(function (q) { g.tube([[q * 0.0375, -0.052, 0.035], [q * 0.039, -0.028, 0.01], [q * 0.037, -0.02, -0.025]], 0.005, 5); }); g.teintable(false); ton(g, [0.9, 0.9, 0.88], m.tissu); for (i = 0; i < 4; i++) g.tube([[-0.02, -0.006 - i * 0.009, 0.048 + i * 0.018], [0, 0.0 - i * 0.009, 0.053 + i * 0.018], [0.02, -0.006 - i * 0.009, 0.048 + i * 0.018]], 0.0028, 5); }
    if (type === 'garde') { ton(g, [0.07, 0.07, 0.08], m.cuir); for (i = 0; i < 3; i++) g.tube([[-0.018, -0.008 - i * 0.009, 0.05 + i * 0.016], [0.018, -0.008 - i * 0.009, 0.05 + i * 0.016]], 0.0025, 5); }
    if (chausson) { g.teintable(true); ton(g, [1, 1, 1], m.velours); g.boule(0, -0.012, 0.1, 0.02, 0.016, 0.02, 9, 6); g.tour(0, -0.004, -0.012, [[0.046, 0], [0.05, 0.008], [0.046, 0.016], [0.038, 0.014]], 14, { plat: 1.15 }); g.teintable(false); }
  }
  var TETES = {
    voleur: function (g, v) {
      var c = PEAUX[v % PEAUX.length]; tete(g, c, { iris: [[0.3, 0.42, 0.5], [0.2, 0.14, 0.1], [0.28, 0.4, 0.28]][v % 3] });
      // loup noir, bonnet à revers
      ton(g, [0.07, 0.07, 0.08], m.velours);
      function haut(a) { return 0.2 + 0.006 * Math.cos(a * 3); } function bas(a) { var x = Math.abs(a); return 0.158 - 0.012 * Math.exp(-Math.pow((x - 0.42) / 0.22, 2)) + 0.012 * Math.exp(-x * x / 0.006); }
      [-1, 1].forEach(function (s) { // deux moitiés percées pour les yeux : dessus, dessous, coins
        var i0 = 0.185, i1 = 0.5, y0 = 0.1675, y1 = 0.1845;
        piece(g, F_TETE, s > 0 ? 0 : -i0, s > 0 ? i0 : 0, bas, haut, 0.0045, 6, 8); piece(g, F_TETE, s > 0 ? i1 : -1.75, s > 0 ? 1.75 : -i1, bas, haut, 0.0045, 10, 6);
        piece(g, F_TETE, s > 0 ? i0 : -i1, s > 0 ? i1 : -i0, y1, haut, 0.0045, 6, 4); piece(g, F_TETE, s > 0 ? i0 : -i1, s > 0 ? i1 : -i0, bas, y0, 0.0045, 6, 4);
      });
      ton(g, [0.17, 0.18, 0.21], m.tissu); g.nappe(function (u, w) { var a = (u - 0.5) * 2 * PI, y = 0.212 + 0.0905 * w, p = F_CRANE(a, y, 0.012 + Math.sin(a * 24) * 0.0013 * (1 - w)); p[1] += w * 0.02 + 0.004; p[2] -= w * 0.006; return p; }, 48, 10, { lu: 0.5, lv: 0.12 });
      g.teintable(true); ton(g, [0.95, 0.95, 0.95], m.tissu); g.nappe(function (u, w) { var a = (u - 0.5) * 2 * PI, b = w * PI, p = F_CRANE(a, 0.203 - 0.016 * Math.sin(Math.abs(a) * 0.5) + 0.036 * w, 0.011 + 0.0075 * Math.sin(b) + Math.sin(a * 26) * 0.0016); return p; }, 52, 5, { lu: 0.5, lv: 0.05 }); g.teintable(false);
      if (v % 3 === 2) cheveux2(g, [0.4, 0.22, 0.12]);
    },
    garde: function (g, v) {
      var c = PEAUX[(v * 2 + 2) % PEAUX.length], po = [[0.24, 0.16, 0.1], [0.12, 0.1, 0.09], [0.42, 0.4, 0.38], [0.5, 0.33, 0.18]][v % 4]; tete(g, c, { sourcils: fois(po, 0.8) }); cheveux(g, 'ras', po, false);
      if (v % 3 === 1) { ton(g, po, m.velours); [-1, 1].forEach(function (s) { g.tube([[0, 0.1245, 0.0985], [s * 0.014, 0.1255, 0.095], [s * 0.028, 0.1185, 0.0845]], [0.0045, 0.0055, 0.0015], 6); }); }
      if (v % 3 === 2) { ton(g, po, m.velours); piece(g, F_TETE, -1.35, 1.35, function (a) { return 0.072 + Math.abs(a) * 0.02; }, function (a) { var x = Math.abs(a); return x < 0.28 ? 0.099 : 0.104 + Math.min(1, (x - 0.28) / 0.9) * 0.05; }, 0.0035, 26, 5); }
      // casquette à visière
      var n = [0.12, 0.15, 0.26]; ton(g, [0.07, 0.07, 0.08], m.laque); peau(g, F_CRANE, 0.222, 0.244, 30, 2, { ep: 0.0105 });
      ton(g, n, m.tissu); g.nappe(function (u, w) { var a = (u - 0.5) * 2 * PI, r = [1, 1.2, 1.32, 1.28, 0.9, 0.0], h = [0, 0.026, 0.044, 0.054, 0.06, 0.058], t = w * 5, i = Math.min(4, Math.floor(t)), k = t - i, R = r[i] + (r[i + 1] - r[i]) * k, H = h[i] + (h[i + 1] - h[i]) * k, av = (1 + Math.cos(a)) / 2; return [Math.sin(a) * 0.084 * R, 0.243 + H + av * 0.02 * Math.min(1, w * 2), Math.cos(a) * 0.105 * R - 0.006]; }, 32, 15, { lu: 2.2, lv: 0.7 });
      ton(g, [0.3, 0.36, 0.55], m.tissu); g.tube((function () { var q = [], i; for (i = 0; i <= 30; i++) { var a = i / 30 * 2 * PI, av = (1 + Math.cos(a)) / 2; q.push([Math.sin(a) * 0.1115, 0.2885 + av * 0.017, Math.cos(a) * 0.139 - 0.006]); } return q; })(), 0.0028, 5, { ferme: true });
      ton(g, [0.05, 0.05, 0.06], m.laque); g.nappe(function (u, w) { var a = (u - 0.5) * 2.1, p = F_CRANE(a, 0.2265, 0.011), l = Math.cos(a * 1.35) * 0.062 * w; return [p[0] * (1 + w * 0.1), p[1] - l * 0.42 - w * w * 0.004, p[2] + l]; }, 18, 6, { double: true, ep: 0.0016, lu: 0.1, lv: 0.06 });
      metal(g, OR); g.tube((function () { var q = [], i; for (i = 0; i <= 14; i++) { var p = F_CRANE((i / 14 - 0.5) * 2.0, 0.2335, 0.0135); q.push(p); } return q; })(), 0.0026, 5);
      g.bouger(0, 0.274, 0.126, -0.2); g.profil([[0, 0.02], [0.018, 0.013], [0.016, -0.008], [0, -0.02], [-0.016, -0.008], [-0.018, 0.013]], 0, 0, 0, 0.006); ton(g, [0.14, 0.24, 0.5], m.laque); g.boule(0, 0, 0.003, 0.0085, 0.0095, 0.004, 8, 5); g.revenir();
    },
    habitant: function (g, v, dort) {
      var c = PEAUX[(v * 2) % PEAUX.length]; tete(g, c, { yeux: dort ? 'fermes' : '', sourcils: [0.3, 0.2, 0.12], iris: [0.25, 0.35, 0.4] });
      cheveux(g, ['court', 'long', 'degarni', 'chignon', 'queue'][v % 5], [1, 1, 1], true);
      if (v % 5 === 2) { g.teintable(true); ton(g, [0.9, 0.9, 0.9], m.velours); [-1, 1].forEach(function (s) { g.tube([[0, 0.1245, 0.0985], [s * 0.016, 0.126, 0.094], [s * 0.034, 0.115, 0.08]], [0.0055, 0.0065, 0.0015], 6); }); g.teintable(false); }
      if (!dort && v % 5 === 3) { metal(g, [0.3, 0.2, 0.16]); [-1, 1].forEach(function (s) { g.anneau(s * 0.031, 0.175, 0.096, 0.0175, 0.0018, 18, 5, 'z'); g.tube([[s * 0.048, 0.178, 0.095], [s * 0.074, 0.18, 0.06], [s * 0.078, 0.178, 0.0]], 0.0016, 4); }); g.tube([[-0.014, 0.178, 0.0975], [0, 0.181, 0.101], [0.014, 0.178, 0.0975]], 0.0017, 5); }
    },
  };
  function cheveux2(g, c) { ton(g, c, m.moquette); g.nappe(function (u, v) { var a = PI + (u - 0.5) * -3.4, k = 1 - v, p = F_CRANE(a, 0.2, 0.01 + Math.sin(u * 50) * 0.002); p[1] = 0.21 - 0.2 * k; p[2] *= 1 - k * 0.1; return p; }, 26, 6, { double: true, lu: 0.4, lv: 0.2 }); }

  // --- accessoires ---
  function torche(g) { // dans la main, le long de −y
    ton(g, [0.11, 0.11, 0.12], m.metal); g.bouger(-0.0, -0.34, 0.004, PI); g.tour(0, -0.06, 0, [[0, 0], [0.014, 0], [0.0155, 0.004], [0.0155, 0.12], [0.018, 0.13], [0.026, 0.155], [0.0275, 0.16], [0.0275, 0.185], [0.0245, 0.187]], 14);
    ton(g, [0.3, 0.3, 0.32], m.metal); for (var i = 0; i < 6; i++) g.anneau(0, -0.04 + i * 0.016, 0, 0.0157, 0.0014, 12, 4); ton(g, [1, 0.96, 0.84], 0).emissif(1); g.cylindre(0, 0.118, 0, 0.0245, 0.0245, 0.006, 14, 1); g.emissif(0); ton(g, [0.85, 0.2, 0.15], m.laque); g.boite(0, 0.035, 0.016, 0.009, 0.016, 0.006); g.revenir();
  }
  function sac(g, plein) { // sac de toile, derrière le dos (origine : milieu du dos), taille 1 ; grossit avec le butin
    var t = [0.5, 0.42, 0.28], cu = [0.34, 0.22, 0.13];
    ton(g, t, m.toile); g.bouger(0, 0, -0.1); g.nappe(function (u, v) { var a = u * 2 * PI, y = -0.2 + v * 0.4, w = Math.sin(Math.pow(v, 0.8) * PI * 0.86 + 0.28), b = 0.5 + 0.5 * w, r = (0.165 + Math.sin(a * 4 + v * 7) * 0.004 + Math.sin(a * 9) * 0.002) * b; return [sg(Math.sin(a), 0.75) * r, y + Math.sin(a * 3 + 1) * 0.005, sg(Math.cos(a), 0.75) * r * 0.62]; }, 30, 16, { lu: 0.9, lv: 0.4 });
    g.coussin(0, 0.175, 0, 0.25, 0.11, 0.17, 0.7, 14); ton(g, fois(t, 0.86), m.toile); g.coussin(0, 0.19, -0.018, 0.29, 0.085, 0.215, 0.6, 16); g.coussin(0, 0.12, -0.112, 0.25, 0.13, 0.03, 0.6, 12);
    ton(g, fois(t, 0.92), m.toile); g.coussin(0, -0.07, -0.112, 0.2, 0.16, 0.055, 0.5, 12); [-1, 1].forEach(function (s) { ton(g, fois(t, 0.92), m.toile); g.coussin(s * 0.165, -0.06, -0.01, 0.06, 0.17, 0.12, 0.5, 12); ton(g, cu, m.cuir); g.tube([[s * 0.062, 0.235, 0.02], [s * 0.064, 0.232, -0.09], [s * 0.064, 0.14, -0.135], [s * 0.062, 0.02, -0.135]], 0.009, 5, { plat: 0.35 }); metal(g, LAITON); g.boite(s * 0.063, 0.075, -0.139, 0.03, 0.022, 0.005, 63, 0.002); });
    ton(g, cu, m.cuir); g.tube([[-0.03, 0.232, 0.05], [-0.02, 0.262, 0.05], [0.02, 0.262, 0.05], [0.03, 0.232, 0.05]], 0.008, 6);
    if (plein) { // un butin qui dépasse
      ton(g, [0.86, 0.8, 0.66], m.papier || 0); g.bouger(0.1, 0.2, -0.02, -0.12, 0, -0.22); g.cylindre(0, 0, 0, 0.026, 0.026, 0.2, 12, 1); ton(g, [0.6, 0.2, 0.18], 0); g.anneau(0, 0.14, 0, 0.0265, 0.003, 12, 4); g.revenir(); metal(g, LAITON); g.bouger(-0.085, 0.2, -0.01, 0.1, 0, 0.3); g.tour(0, 0, 0, [[0.012, 0], [0.012, 0.07], [0.024, 0.085], [0.013, 0.1], [0.011, 0.13], [0.034, 0.145], [0.034, 0.15], [0.014, 0.152], [0.014, 0.17]], 12); g.revenir();
    }
    g.revenir();
  }
  // --- dormeur : la couverture épouse le corps (tête vers −z, origine au milieu du lit) ---
  function couverture(g, assis) {
    g.teintable(true); ton(g, [0.92, 0.92, 0.92], m.velours);
    function corps(x, z) { // hauteur du corps sous la couverture
      var t = (z + 0.42) / 1.2, w = t < 0 ? 0.2 : 0.21 - 0.09 * t, h = t < 0 ? 0.14 : 0.2 - 0.09 * t + (t > 0.86 ? 0.05 * Math.sin((t - 0.86) / 0.14 * PI) : 0), k = Math.abs(x + 0.02 * Math.sin(z * 4)) / w; return h * Math.exp(-Math.pow(k, 3) * 0.75) * (z > 0.84 ? Math.max(0, 1 - (z - 0.84) / 0.07) : 1);
    }
    var z0 = assis ? -0.16 : -0.38;
    g.nappe(function (u, v) { var x = (u - 0.5) * 0.86, z = 0.92 - v * (0.92 - z0), b = Math.max(0, 1 - Math.abs(u - 0.5) * 2.0), pl = Math.sin(z * 19 + x * 11) * 0.005 + Math.sin(x * 26 - z * 8) * 0.004; return [x + Math.sin(z * 7) * 0.012, 0.018 + corps(x, z) + pl * (0.3 + b) + (v > 0.94 ? (v - 0.94) * 0.35 : 0), z + Math.sin(x * 9) * 0.012]; }, 30, 34, { lu: 0.86, lv: 1.3 });
    ton(g, [0.6, 0.6, 0.62], m.velours); for (var i = 0; i < 3; i++) (function (zb) { g.nappe(function (u, v) { var x = (u - 0.5) * 0.862, z = zb - v * 0.035; return [x + Math.sin(z * 7) * 0.012, 0.0215 + corps(x, z) + (Math.sin(z * 19 + x * 11) * 0.005 + Math.sin(x * 26 - z * 8) * 0.004) * (0.3 + Math.max(0, 1 - Math.abs(u - 0.5) * 2)), z + Math.sin(x * 9) * 0.012]; }, 26, 2, { lu: 0.8, lv: 0.03 }); })(0.75 - i * 0.07);
    g.teintable(false);
  }
  function buste(g) { // épaules en pyjama, sous la couverture
    g.teintable(true); ton(g, [0.9, 0.9, 0.9], m.tissu); g.coussin(0, 0.06, -0.4, 0.42, 0.17, 0.3, 0.75, 14); g.tube([[0.19, 0.08, -0.4], [0.27, 0.07, -0.2], [0.15, 0.155, -0.05]], [0.05, 0.046, 0.034], 9); g.teintable(false);
  }
  // --- chien : berger au pelage feu et noir ---
  var FEU = [0.62, 0.42, 0.24], FONCE = [0.2, 0.15, 0.12], CLAIR = [0.82, 0.68, 0.48];
  function selle(g, F, y0, y1) { ton(g, FONCE, m.moquette); piece(g, F, 0.9, 2 * PI - 0.9, y0, y1, 0.006, 16, 12, { lu: 0.6, lv: 0.5 }); }
  var S_CHIEN = [[-0.34, 0.0, 0.0, 0, 0.0], [-0.33, 0.045, 0.06, 0, 0.0], [-0.27, 0.085, 0.105, 0, 0.005], [-0.12, 0.09, 0.105, 0, -0.005], [0.04, 0.1, 0.125, 0, 0.01], [0.2, 0.108, 0.15, 0, 0.015], [0.3, 0.092, 0.125, 0, 0.0], [0.37, 0.06, 0.08, 0, -0.02], [0.4, 0.0, 0.0, 0, -0.03]];
  var CHIEN = {
    corps: function (g) { // y local : vers la tête ; z local : vers le bas
      g.bouger(0, 0, 0, PI / 2); var F = forme(S_CHIEN, function (p, a, y) { var k = 0.003 * Math.sin(a * 11 + y * 40); p[0] += Math.sin(a) * k; p[2] += Math.cos(a) * k; });
      ton(g, FEU, m.moquette); peau(g, F, -0.34, 0.399, 22, 20); selle(g, F, -0.3, 0.3); ton(g, CLAIR, m.moquette); piece(g, F, -0.6, 0.6, 0.0, 0.34, 0.004, 8, 8); g.revenir();
      ton(g, FEU, m.moquette); g.tube([[0, 0.02, 0.26], [0, 0.13, 0.36], [0, 0.22, 0.4]], [0.115, 0.092, 0.07], 14); ton(g, FONCE, m.moquette); g.tube([[0, 0.07, 0.2], [0, 0.17, 0.31], [0, 0.25, 0.365]], [0.09, 0.07, 0.05], 10);
      ton(g, [0.6, 0.14, 0.12], m.cuir); g.bouger(0, 0.135, 0.365, 0.85); g.tour(0, -0.014, 0, [[0.094, 0], [0.097, 0.004], [0.095, 0.026], [0.091, 0.03]], 20); metal(g, OR); g.cylindre(0, -0.04, 0.1, 0.018, 0.018, 0.004, 12, 3); g.boule(0, -0.012, 0.1, 0.006); g.revenir();
    },
    tete: function (g) { // origine : nuque
      ton(g, FEU, m.moquette); g.boule(0, 0.02, 0.05, 0.078, 0.073, 0.085, 14, 10); g.boule(-0.04, -0.005, 0.07, 0.04, 0.045, 0.05, 9, 7); g.boule(0.04, -0.005, 0.07, 0.04, 0.045, 0.05, 9, 7);
      ton(g, [0.36, 0.26, 0.18], m.moquette); g.tube([[0, 0.005, 0.1], [0, -0.008, 0.16], [0, -0.016, 0.215], [0, -0.018, 0.232]], [0.05, 0.04, 0.032, 0.024], 12); ton(g, CLAIR, m.moquette); g.tube([[0, -0.03, 0.08], [0, -0.04, 0.15], [0, -0.042, 0.205]], [0.04, 0.027, 0.018], 10);
      ton(g, [0.06, 0.05, 0.05], m.laque); g.boule(0, 0.0, 0.244, 0.018, 0.014, 0.013, 9, 6); g.tube([[-0.026, -0.03, 0.2], [-0.022, -0.033, 0.225], [0, -0.03, 0.236], [0.022, -0.033, 0.225], [0.026, -0.03, 0.2]], 0.0025, 5);
      [-1, 1].forEach(function (s) { ton(g, [0.1, 0.07, 0.05], m.laque); g.boule(s * 0.037, 0.035, 0.118, 0.0105, 0.0115, 0.008, 9, 6); ton(g, [1, 1, 1], m.laque); g.boule(s * 0.035, 0.039, 0.1255, 0.003); ton(g, CLAIR, m.moquette); g.boule(s * 0.034, 0.056, 0.108, 0.013, 0.007, 0.01, 7, 5);
        g.bouger(s * 0.05, 0.065, 0.03, -0.12, s * 0.25, s * -0.22); ton(g, FONCE, m.moquette); g.nappe(function (u, v) { var a = (u - 0.5) * 2.6, w = 0.036 * Math.pow(1 - v, 0.75) * (1 + v * 0.8); return [Math.sin(a) * w, v * 0.115, -Math.cos(a) * w * 0.6 + 0.01]; }, 10, 6, { double: true, lu: 0.1, lv: 0.12 }); ton(g, [0.66, 0.48, 0.42], m.moquette); g.nappe(function (u, v) { var a = (u - 0.5) * 2.3, w = 0.027 * Math.pow(1 - v, 0.8) * (1 + v * 0.7); return [Math.sin(a) * w, 0.008 + v * 0.09, -Math.cos(a) * w * 0.6 + 0.013]; }, 8, 5, { lu: 0.1, lv: 0.1 }); g.revenir(); });
    },
    machoire: function (g) { ton(g, CLAIR, m.moquette); g.tube([[0, 0, 0], [0, -0.008, 0.06], [0, -0.006, 0.115]], [0.026, 0.022, 0.012], 9); ton(g, [0.82, 0.4, 0.42], m.laque); g.boule(0, 0.012, 0.07, 0.016, 0.005, 0.045, 8, 5); ton(g, [0.95, 0.93, 0.88], m.laque); g.boule(-0.014, 0.018, 0.105, 0.003, 0.008, 0.003, 5, 4); g.boule(0.014, 0.018, 0.105, 0.003, 0.008, 0.003, 5, 4); },
    avant: function (g) { ton(g, FEU, m.moquette); g.tube([[0, 0.03, 0], [0, -0.12, -0.02], [0, -0.22, 0.0], [0, -0.35, 0.0]], [0.06, 0.05, 0.034, 0.026], 10); ton(g, CLAIR, m.moquette); g.boule(0, -0.375, 0.02, 0.034, 0.024, 0.046, 10, 6); ton(g, [0.1, 0.08, 0.07], m.laque); for (var i = -1; i <= 1; i++) g.boule(i * 0.018, -0.382, 0.06, 0.006, 0.007, 0.009, 6, 4); },
    arriere: function (g) { ton(g, FEU, m.moquette); g.tube([[0, 0.05, 0.0], [0, -0.06, 0.03], [0, -0.16, 0.05], [0, -0.25, -0.035], [0, -0.355, -0.02]], [0.075, 0.082, 0.05, 0.028, 0.024], 10); ton(g, CLAIR, m.moquette); g.boule(0, -0.375, 0.005, 0.032, 0.024, 0.046, 10, 6); ton(g, [0.1, 0.08, 0.07], m.laque); for (var i = -1; i <= 1; i++) g.boule(i * 0.018, -0.382, 0.045, 0.006, 0.007, 0.009, 6, 4); },
    queue: function (g) { ton(g, FONCE, m.moquette); g.tube([[0, 0, 0], [0, -0.02, -0.08], [0, -0.02, -0.18], [0, 0.03, -0.28], [0, 0.06, -0.33]], [0.026, 0.036, 0.044, 0.03, 0.006], 10); ton(g, FEU, m.moquette); g.tube([[0, -0.018, -0.02], [0, -0.045, -0.12], [0, -0.04, -0.2], [0, 0.01, -0.28]], [0.02, 0.026, 0.028, 0.01], 8); },
    couche: function (g) { // roulé en boule dans son panier
      var p = [], i; for (i = 0; i <= 9; i++) { var a = 2.2 - i / 9 * 3.6; p.push([Math.cos(a) * 0.17, 0.11 - (i > 7 ? 0.02 : 0), Math.sin(a) * 0.145]); } ton(g, FEU, m.moquette); g.tube(p, [0.05, 0.1, 0.118, 0.115, 0.108, 0.108, 0.115, 0.118, 0.095, 0.05], 16);
      ton(g, FONCE, m.moquette); var q = p.slice(1, 8).map(function (o) { return [o[0] * 1.06, o[1] + 0.022, o[2] * 1.06]; }); g.tube(q, [0.05, 0.098, 0.1, 0.095, 0.098, 0.1, 0.05], 14);
      ton(g, FONCE, m.moquette); g.tube([[0.08, 0.08, -0.17], [0.2, 0.06, -0.12], [0.24, 0.05, 0.02], [0.2, 0.05, 0.13], [0.12, 0.06, 0.19]], [0.03, 0.04, 0.042, 0.034, 0.008], 10);
      ton(g, CLAIR, m.moquette); g.tube([[-0.14, 0.05, 0.1], [-0.02, 0.035, 0.17], [0.1, 0.035, 0.17]], [0.038, 0.03, 0.026], 9); g.boule(0.12, 0.035, 0.17, 0.04, 0.026, 0.032, 9, 6);
      g.bouger(-0.08, 0.125, 0.1, 0.18, 1.25, 0.1); CHIEN.tete(g); g.revenir(); ton(g, [0.6, 0.14, 0.12], m.cuir); g.bouger(-0.115, 0.125, 0.08, 1.2, 1.2); g.anneau(0, 0, 0, 0.072, 0.012, 18, 6); g.revenir();
    },
  };

  function creer(moteur) {
    var P = { liste: [] }, lots = {}, bassin = [], nb = 0, L1 = 0.43, L2 = 0.39, CHEV = 0.08;
    function lot(cle, f) { var l = lots[cle]; if (!l) { var g = moteur.geo(); g.lumiere = null; g.placer(0, 0, 0, 0); f(g); l = lots[cle] = moteur.lot(g); l.n0 = g.n; } return l; }
    function neuve() { if (nb >= bassin.length) bassin.push(new Float32Array(16)); return bassin[nb++]; }
    function racine(x, y, z, a, e) { var o = neuve(), c = Math.cos(a), s = Math.sin(a); e = e || 1; o[0] = s * e; o[1] = 0; o[2] = -c * e; o[3] = 0; o[4] = 0; o[5] = e; o[6] = 0; o[7] = 0; o[8] = c * e; o[9] = 0; o[10] = s * e; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; return o; }
    // repère emboîté : translation puis rotations (y, x, z), comme geo.bouger
    function lie(p, dx, dy, dz, rx, ry, rz, e) {
      var cx = Math.cos(rx || 0), sx = Math.sin(rx || 0), cy = Math.cos(ry || 0), sy = Math.sin(ry || 0), cz = Math.cos(rz || 0), sz = Math.sin(rz || 0), o = neuve(), k; e = e || 1;
      var a0 = (cy * cz + sy * sx * sz) * e, a1 = cx * sz * e, a2 = (-sy * cz + cy * sx * sz) * e, b0 = (-cy * sz + sy * sx * cz) * e, b1 = cx * cz * e, b2 = (sy * sz + cy * sx * cz) * e, c0 = sy * cx * e, c1 = -sx * e, c2 = cy * cx * e;
      for (k = 0; k < 3; k++) { o[k] = p[k] * a0 + p[4 + k] * a1 + p[8 + k] * a2; o[4 + k] = p[k] * b0 + p[4 + k] * b1 + p[8 + k] * b2; o[8 + k] = p[k] * c0 + p[4 + k] * c1 + p[8 + k] * c2; o[12 + k] = p[k] * dx + p[4 + k] * dy + p[8 + k] * dz + p[12 + k]; }
      o[3] = o[7] = o[11] = 0; o[15] = 1; return o;
    }
    P.debut = function () { P.liste.length = 0; nb = 0; };
    function poser(l, M, o, sans) { if (l && l.n) P.liste.push({ lot: l, m: M, o: o, sans: sans === undefined ? -1 : sans }); }
    function avec(lum, teinte) { return { amb: lum.amb, lampes: lum.lampes, tl: lum.tl, niv: lum.niv, lampe: lum.lampe, teinte: teinte, plus: lum.plus }; }

    // jambe : de la hanche (dans le repère debout) à la cheville visée (z, y)
    function jambeVers(R, type, s, hx, hy, hz, cz, cy, O, sans, ouv) {
      var dz = cz - hz, dy = hy - cy, d = Math.min(L1 + L2 - 0.002, Math.hypot(dz, dy)), a = Math.atan2(dz, dy), k = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)))), th = a + k, kz = Math.sin(th) * L1, ky = Math.cos(th) * L1;
      var ti = Math.atan2(dz - kz, dy - ky), C = lie(R, hx, hy, hz, -th, 0, s * (ouv || 0.03)), J = lie(C, 0, -L1, 0, th - ti, 0, 0);
      poser(lot('cuisse' + type + s, function (g) { cuisse(g, type, s); }), C, O, sans); poser(lot('jambe' + type + s, function (g) { jambe(g, type, s); }), J, O, sans);
      poser(lot('pied' + type, function (g) { pied(g, type, s); }), lie(J, 0, -L2, 0, ti * 0.92, s * 0.12, 0), O, sans);
    }
    function brasPose(T, type, s, av, plie, ecart, tourne, poing, v, O, sans, objet) {
      var B = lie(T, s * 0.179, 0.432, -0.008, -av, 0, s * ecart), A = lie(B, 0, -0.285, 0, -plie, tourne || 0, 0);
      poser(lot('bras' + type + s, function (g) { brasDe(g, type, s); }), B, O, sans);
      poser(lot('avant' + type + s + (poing ? 'p' : '') + (type === 'voleur' ? '' : v), function (g) { avantBras(g, type, s, poing, PEAUX[type === 'garde' ? (v * 2 + 2) % PEAUX.length : (v * 2) % PEAUX.length]); }), A, O, sans);
      if (objet) poser(lot(objet === torche ? 'torche' : 'objet', objet), A, O, sans);
    }
    P.corps = function (x, y, z, a, o, lum) {
      var type = o.type, v = type === 'voleur' ? (o.v || 0) % 5 : type === 'garde' ? (o.v || 0) % 12 : (o.v || 0) % 5, sans = o.sans === undefined ? -1 : o.sans;
      var O = avec(lum, o.teinte || [1, 1, 1]), OT = type === 'habitant' ? avec(lum, o.cheveux || [0.3, 0.2, 0.12]) : O, t = o.t || 0;
      var acc = o.accroupi || 0, amp = o.vit || 0, ph = o.marche || 0, si = Math.sin(ph), co = Math.cos(ph), resp = Math.sin(t * 1.7 + v) * 0.5;
      var R = racine(x, y, z, a, type === 'habitant' ? 0.97 : 1), H, T, av = 0, lz = 0;
      if (o.attrape) { H = 0.46; lz = 0; T = lie(R, 0, H, 0, 0.1 + resp * 0.02, 0, 0); }
      else if (o.assis) { H = 0.1; T = lie(R, 0, H, 0, -0.08 + resp * 0.03, Math.sin(t * 0.9) * 0.25, 0); }
      else {
        H = 0.893 - acc * 0.34 - amp * 0.022 * (1 + Math.cos(ph * 2)); lz = -0.07 * acc; av = acc * 0.62 + amp * 0.1 + (o.porte ? -0.05 : 0.02);
        T = lie(R, Math.sin(ph) * amp * 0.012, H, lz, av + resp * 0.008, si * amp * 0.13, 0);
      }
      poser(lot('tronc' + type, TRONCS[type]), T, O, sans);
      // tête : elle reste droite quand le dos se penche
      var rt = o.attrape ? 0.15 : -av * 0.85 + resp * 0.012, ty = o.regard || Math.sin(t * 0.55 + v * 2) * (amp ? 0.08 : 0.28), MT = lie(T, 0, 0.515, -0.004, rt, ty, 0);
      poser(lot('tete' + type + v, function (g) { TETES[type](g, v); }), MT, OT, sans);
      // jambes
      if (o.attrape) [-1, 1].forEach(function (s) { var C = lie(R, s * 0.092, H, 0, -0.1, 0, s * 0.1), J = lie(C, 0, -L1 + 0.04, 0, 1.62, 0, 0); poser(lot('cuisse' + type + s, function (g) { cuisse(g, type, s); }), C, O, sans); poser(lot('jambe' + type + s, function (g) { jambe(g, type, s); }), J, O, sans); poser(lot('pied' + type, function (g) { pied(g, type, s); }), lie(J, 0, -L2, 0, 1.1, 0, 0), O, sans); });
      else if (!o.assis) [-1, 1].forEach(function (s) { var f = s > 0 ? si : -si, g2 = s > 0 ? co : -co, pas = 0.12 + 0.16 * amp; jambeVers(R, type, s, s * (0.092 + acc * 0.03), H, lz, amp ? f * pas * (amp > 0 ? 1 : 0) + lz * 0.3 + 0.02 : s * 0.03 + acc * s * 0.09, CHEV + (amp ? Math.max(0, g2) * 0.1 * (0.5 + amp * 0.7) : 0), O, sans, 0.03 + acc * 0.1); });
      // bras
      var ba = amp * 0.75 * si;
      if (o.attrape || o.panique) { var tr = Math.sin(t * 9) * 0.04; brasPose(T, type, 1, 2.35 + tr, 1.05, 0.5, 0, false, v, O, sans); brasPose(T, type, -1, 2.35 - tr, 1.05, 0.5, 0, false, v, O, sans); }
      else if (o.porte) { brasPose(T, type, 1, 0.5 + av, 1.0, -0.1, 0, false, v, O, sans); brasPose(T, type, -1, 0.5 + av, 1.0, -0.1, 0, false, v, O, sans); }
      else if (o.assis) { brasPose(T, type, 1, 0.5, 0.7, 0.22, 0, false, v, O, sans); brasPose(T, type, -1, 0.35, 0.8, 0.2, 0, false, v, O, sans); }
      else {
        brasPose(T, type, 1, -ba * 0.9 + av * 0.8 + 0.04, 0.22 + amp * 0.35 + acc * 0.6, 0.1, 0, false, v, O, sans);
        if (o.torche) brasPose(T, type, -1, 0.38 + av * 0.9 + ba * 0.12, 1.02 - av * 0.1, 0.1, 0, true, v, O, sans, torche);
        else brasPose(T, type, -1, ba * 0.9 + av * 0.8 + 0.04, 0.22 + amp * 0.35 + acc * 0.6, 0.1, 0, false, v, O, sans);
      }
      if (type === 'voleur') { var gs = 0.72 + 0.4 * (o.sac || 0); poser(lot(o.sac > 0.55 ? 'sacplein' : 'sac', function (g) { sac(g, o.sac > 0.55); }), lie(T, 0, 0.27, -0.085, 0, 0, 0, gs), O, sans); }
      moteur.tache(x, y, z, o.attrape ? 0.36 : 0.32, o.attrape ? 0.46 : 0.27, PI / 2 - a, 0.55);
      return MT;
    };
    P.dormeur = function (x, y, z, a, o, lum) { // a : direction de la tête vers les pieds
      var v = (o.v || 0) % 5, O = avec(lum, o.teinte), R = racine(x, y, z, a), s = 1 + Math.sin((o.t || 0) * 1.3 + v) * 0.012;
      R[4] *= s; R[5] *= s; R[6] *= s;
      poser(lot('couverture', function (g) { couverture(g, false); }), R, O); poser(lot('buste', buste), R, O);
      poser(lot('dort' + v, function (g) { TETES.habitant(g, v, true); }), lie(R, 0.0, 0.1, -0.5, -PI / 2 + 0.12, (v % 2 ? 1 : -1) * 0.5, 0, 0.97), avec(lum, o.cheveux));
    };
    P.reveille = function (x, y, z, a, o, lum) { // assis dans son lit
      var O = avec(lum, o.teinte); poser(lot('couvertureassis', function (g) { couverture(g, true); }), racine(x, y, z, a), O);
      P.corps(x - Math.cos(a) * 0.28, y, z - Math.sin(a) * 0.28, a, { type: 'habitant', v: o.v, teinte: o.teinte, cheveux: o.cheveux, assis: true, t: o.t }, lum);
    };
    P.chien = function (x, y, z, a, eveille, t, lum) {
      var O = avec(lum, [1, 1, 1]), R;
      if (!eveille) { R = racine(x, y, z, a); var s = 1 + Math.sin(t * 1.9) * 0.018; R[4] *= s; R[5] *= s; R[6] *= s; poser(lot('chiencouche', CHIEN.couche), R, O); return; }
      var ab = Math.sin(t * 9), sa = Math.max(0, ab) * 0.03; R = racine(x, y, z, a);
      var C = lie(R, 0, 0.5 + sa, 0, -0.06 - sa * 2, 0, 0); poser(lot('chiencorps', CHIEN.corps), C, O);
      var T = lie(C, 0, 0.235, 0.38, 0.05 - Math.max(0, ab) * 0.28, Math.sin(t * 1.3) * 0.15, 0); poser(lot('chientete', CHIEN.tete), T, O); poser(lot('chienmachoire', CHIEN.machoire), lie(T, 0, -0.045, 0.085, 0.06 + Math.max(0, ab) * 0.45, 0, 0), O);
      [-1, 1].forEach(function (q) { poser(lot('chienavant', CHIEN.avant), lie(R, q * 0.075, 0.4 + sa * 0.6, 0.23, q * 0.08, 0, 0), O); poser(lot('chienarriere', CHIEN.arriere), lie(R, q * 0.08, 0.4, -0.22, -0.05, 0, 0), O); });
      poser(lot('chienqueue', CHIEN.queue), lie(C, 0, 0.03, -0.31, -0.35, Math.sin(t * 13) * 0.5, 0), O);
      moteur.tache(x, y, z, 0.22, 0.45, PI / 2 - a, 0.5);
    };
    P.sommets = function () { var n = 0, k; for (k in lots) n += lots[k].n0; return n; };
    P.liberer = function () { for (var k in lots) moteur.liberer(lots[k]); lots = {}; P.liste.length = 0; };
    return P;
  }

  window.CED_PERSONNAGES = { creer: creer };
})();
