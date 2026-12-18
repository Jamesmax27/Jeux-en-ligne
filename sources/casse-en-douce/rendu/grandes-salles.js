/*
 * Casse en Douce : ce qui meuble les grandes salles sans gêner le passage -> window.CED_SALLES
 *
 *   CED_SALLES.OBJ                objets muraux de plus (tapisserie, panneau de musée), posés par CED_HABILLAGE comme les siens
 *   CED_SALLES.piece(Z)           au sol, aux murs et au plafond d'une pièce : frise de marbre, marquage, grands aplats peints, verrière, squelette suspendu
 *
 * Même règle que l'habillage : rien qui ait l'air à voler, rien sur le chemin (au sol : plat ; au plafond : au-dessus de 1,95 m).
 */
(function () {
  'use strict';
  var K = window.CED_MODELES.K, m = K.m, ton = K.ton, metal = K.metal, h2 = K.h2, LAITON = K.LAITON, PI = Math.PI;
  var ANGLE = [0, PI / 2, PI, -PI / 2], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

  // c = plafond à caissons (bois ou plâtre), l = galon le long de la moquette ; f = frise de marbre, z = marquage jaune au sol, v = verrière (dernier étage seulement), s = squelette suspendu ; champ = couleur des aplats peints sur la pierre
  var QUOI = {
    hall_musee: { f: 1 }, hall_banque: { f: 1 }, passage: { f: 1 }, grand_salon: { f: 1, c: 'bois' },
    galerie_antique: { f: 1, v: 1, champ: [0.33, 0.115, 0.085] }, galerie_sculpture: { f: 1, v: 1, champ: [0.12, 0.2, 0.235] }, galerie_nature: { f: 1, s: 1, v: 1, champ: [0.15, 0.24, 0.17] },
    galerie_peinture: { v: 1 }, couloir: { v: 1 }, palier: { v: 1, c: 'platre' }, bibliotheque: { v: 1, c: 'bois' }, suite: { v: 1, c: 'bois', l: 1 },
    salon: { c: 'platre' }, salle_manger: { c: 'bois' }, bureau_direction: { c: 'bois', l: 1 }, salle_jeux: { l: 1 }, salle_manger_yacht: { c: 'bois' },
    reserve: { z: 1 }, garage: { z: 1 }, salle_machines: { z: 1 }, cale: { z: 1 }, local_tech: { z: 1 }, salle_coffres: { z: 1 }, parking: { z: 1 },
  };
  var OBJ = {};

  // ---------------------------------------------------------------- objets muraux (mur en z = 0)
  OBJ.tapisserie = function (g, C) { // grande tenture tissée, sur sa tringle
    var l = 2.2, y1 = 2.36, y0 = 0.86, i, nom = 'tapis' + (Math.floor(C.h * 3) % 3); function z(u, v) { return 0.05 + Math.sin(u * 15 + C.s * 6) * 0.012 * (0.25 + v); }
    metal(g, LAITON); g.tube([[-l / 2 - 0.1, y1 + 0.035, 0.055], [l / 2 + 0.1, y1 + 0.035, 0.055]], 0.014, 8); [-1, 1].forEach(function (s) { g.boule(s * (l / 2 + 0.12), y1 + 0.035, 0.055, 0.03, 0.03, 0.03, 12, 8); g.tube([[s * l * 0.4, y1 + 0.035, 0], [s * l * 0.4, y1 + 0.035, 0.055]], 0.009, 6); });
    for (i = 0; i < 11; i++) g.anneau(-l / 2 + 0.06 + i * (l - 0.12) / 10, y1 + 0.03, 0.055, 0.022, 0.004, 12, 5, 'x');
    ton(g, [1, 1, 1], 103); g.nappe(function (u, v) { return [(u - 0.5) * l, y0 + (y1 - y0) * v, z(u, 1 - v)]; }, 28, 6, { image: nom });
    ton(g, [0.82, 0.74, 0.56], m.tissu); for (i = 0; i < 44; i++) { var u = (i + 0.5) / 44; g.boite((u - 0.5) * l, y0 - 0.035, z(u, 1), 0.012, 0.075, 0.006, 63 - 4); }
  };
  OBJ.panneau = function (g, C) { // panneau de salle : dessin et lignes grises (aucune lettre)
    var l = 1.3, h = 1.0, y = 1.52, i, nature = C.t === 'galerie_nature', c = nature ? [0.2, 0.38, 0.28] : [0.56, 0.22, 0.14];
    ton(g, [0.95, 0.93, 0.87], m.papier); g.boite(0, y, 0.015, l, h, 0.02, 63, 0.003); ton(g, c, 0); g.boite(0, y + h / 2 - 0.07, 0.0256, l, 0.14, 0.001, 16);
    ton(g, [0.95, 0.93, 0.87], 0); g.boite(-l / 2 + 0.33, y + h / 2 - 0.07, 0.0264, 0.46, 0.03, 0.001, 16);
    ton(g, [0.42, 0.42, 0.42], 0); for (i = 0; i < 9; i++) g.boite(l / 2 - 0.3 - (i % 4 === 3 ? 0.07 : 0), y + 0.26 - i * 0.065, 0.0256, i % 4 === 3 ? 0.3 : 0.44, 0.014, 0.001, 16);
    ton(g, K.fois(c, 1.5), 0); g.boite(-l / 2 + 0.36, y - 0.06, 0.0256, 0.58, 0.64, 0.001, 16); ton(g, [0.93, 0.89, 0.78], 0);
    function tache(x, yy, a, b) { g.boule(-l / 2 + 0.36 + x, y - 0.06 + yy, 0.026, a, b, 0.002, 14, 6); }
    function trait(p, e) { g.tube(p.map(function (q) { return [-l / 2 + 0.36 + q[0], y - 0.06 + q[1], 0.0262]; }), e, 5); }
    if (nature) { // silhouette de long-cou
      tache(0.02, -0.02, 0.13, 0.075); trait([[-0.08, 0.0], [-0.15, 0.07], [-0.17, 0.16], [-0.15, 0.22]], 0.02); tache(-0.18, 0.225, 0.042, 0.02); trait([[0.13, 0.0], [0.2, 0.02], [0.26, 0.08]], 0.014); [-0.05, 0.0, 0.07, 0.11].forEach(function (x) { trait([[x, -0.05], [x + 0.005, -0.17]], 0.017); }); ton(g, K.fois(c, 0.8), 0); g.boite(-l / 2 + 0.36, y - 0.27, 0.0262, 0.5, 0.012, 0.001, 16);
    } else { // temple à colonnes
      for (i = 0; i < 5; i++) g.boite(-l / 2 + 0.36 - 0.18 + i * 0.09, y - 0.1, 0.0262, 0.03, 0.26, 0.001, 16); g.boite(-l / 2 + 0.36, y - 0.25, 0.0262, 0.48, 0.035, 0.001, 16).boite(-l / 2 + 0.36, y + 0.05, 0.0262, 0.46, 0.035, 0.001, 16);
      var z = 0.0266; g.tri(g.sommet(-l / 2 + 0.11, y + 0.075, z, 0, 0, 1, 0, 0), g.sommet(-l / 2 + 0.61, y + 0.075, z, 0, 0, 1, 1, 0), g.sommet(-l / 2 + 0.36, y + 0.19, z, 0, 0, 1, 0.5, 1));
    }
    metal(g, K.CHROME); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { g.bouger(q[0] * (l / 2 - 0.04), y + q[1] * (h / 2 - 0.04), 0.025, PI / 2); g.cylindre(0, 0, 0, 0.012, 0.012, 0.008, 12, 3); g.revenir(); });
  };

  // --- collés au mur, 19 cm au plus au-dessus du sol : l'œil du joueur reste à 28 cm du mur, le plan proche de la caméra est à 7 cm ---
  OBJ.cheminee = function (g, C) { // cheminée de marbre, braises, trumeau doré
    var marbre = [[0.88, 0.85, 0.8], [0.34, 0.2, 0.19], [0.3, 0.36, 0.33]][Math.floor(C.h * 3) % 3], i, s, P = 0.15;
    ton(g, [0.42, 0.4, 0.38], m.granit); g.boite(0, 0.015, 0.13, 1.86, 0.03, 0.26, 63, 0.006); ton(g, [0.15, 0.13, 0.12], m.brique); g.boite(0, 0.48, 0.03, 1.14, 0.92, 0.012, 16); ton(g, [0.1, 0.09, 0.085], m.brique); g.boite(-0.555, 0.48, 0.07, 0.02, 0.92, 0.12, 1).boite(0.555, 0.48, 0.07, 0.02, 0.92, 0.12, 2);
    ton(g, marbre, m.marbre); for (s = -1; s <= 1; s += 2) { var x = s * 0.71; g.boite(x, 0.09, P / 2 + 0.005, 0.32, 0.12, P + 0.01, 63, 0.01).boite(x, 0.53, P / 2 - 0.012, 0.27, 0.78, P - 0.024, 63, 0.006).boite(x, 0.95, P / 2 + 0.005, 0.32, 0.07, P + 0.01, 63, 0.012); K.panneau(g, x, 0.52, 0.2, 0.64, P - 0.024, 'moulure', 0.014); }
    g.boite(0, 1.05, P / 2 - 0.006, 1.7, 0.16, P - 0.012, 63, 0.006); g.boite(0, 0.955, P / 2 - 0.03, 1.12, 0.05, P - 0.06, 63, 0.006); g.boite(0, 1.145, P / 2 + 0.006, 1.8, 0.03, P + 0.012, 63, 0.008).boite(0, 1.18, P / 2 + 0.016, 1.9, 0.045, P + 0.03, 63, 0.012);
    g.profil([[-0.12, 0], [0, -0.05], [0.12, 0], [0.1, 0.13], [-0.1, 0.13]], 0, 0.985, P - 0.012, 0.022); metal(g, LAITON); g.anneau(0, 1.05, P + 0.012, 0.036, 0.007, 18, 6, 'z'); g.boule(0, 1.05, P + 0.012, 0.016, 0.016, 0.01, 10, 6); g.boite(0, 0.925, P - 0.05, 1.1, 0.014, 0.012);
    ton(g, [0.14, 0.14, 0.15], m.metal); for (s = -1; s <= 1; s += 2) { g.tube([[s * 0.26, 0.11, 0.03], [s * 0.26, 0.11, 0.12], [s * 0.26, 0.27, 0.135]], 0.01, 7); g.boule(s * 0.26, 0.29, 0.135, 0.021); g.tube([[s * 0.26, 0.03, 0.115], [s * 0.26, 0.11, 0.115]], 0.009, 6); }
    ton(g, [0.15, 0.14, 0.14], m.gravier); g.coussin(0, 0.045, 0.075, 0.78, 0.05, 0.12, 0.9, 12); for (i = 0; i < 3; i++) { ton(g, [0.2, 0.14, 0.1], m.ecorce); g.tube([[-0.34 + i * 0.03, 0.155 + (i > 1 ? 0.075 : 0), 0.05 + (i % 2) * 0.05], [0.33 - i * 0.04, 0.16 + (i > 1 ? 0.075 : 0), 0.05 + (i % 2) * 0.05 + (i > 1 ? 0.025 : 0)]], 0.036, 9); }
    for (i = 0; i < 16; i++) { var b = h2(i, C.h * 9); ton(g, [1, 0.3 + b * 0.22, 0.07], 0).emissif(0.55 + b * 0.4); g.boule(-0.3 + i * 0.04, 0.07 + b * 0.012, 0.045 + h2(i, 5) * 0.065, 0.018 + b * 0.01, 0.011, 0.016, 6, 4); } ton(g, [0.9, 0.3, 0.08], 0).emissif(0.35); g.boite(0, 0.118, 0.075, 0.6, 0.008, 0.03, 63, 0.003); g.emissif(0);
    K.cadreMural(g, 0, 1.83, 0, 1.36, 1.06, C.h, { or: true }); g.image('miroir', 0, 1.83, 0.034, 1.2, 0.9, { mat: 103 }); [-0.78, 0.78].forEach(function (x) { K.petitePlante(g, x, 1.203, 0.085, 0.9, C.h + x); }); // ni bougeoir ni pendule : ils passeraient pour du butin
  };
  OBJ.biblio = function (g, C) { // bibliothèque encastrée : placards en bas, livres jusqu'à la corniche
    var bois = C.mur === 'boiserie' ? [0.33, 0.2, 0.13] : K.BOIS.noyer, l = 1.9, p = 0.17, h = 2.46, i, s, sombre = K.fois(bois, 0.72); ton(g, bois, m.bois);
    for (i = 0; i < 4; i++) g.boite(-l / 2 + 0.03 + i * (l - 0.06) / 3, h / 2, p / 2, 0.05, h - 0.06, p, 63, 0.004); ton(g, sombre, m.bois); g.boite(0, h / 2, 0.03, l - 0.04, h - 0.1, 0.012, 16); ton(g, bois, m.bois);
    g.boite(0, 0.05, p / 2 + 0.006, l + 0.02, 0.1, p + 0.012, 63, 0.006).boite(0, 0.74, p / 2 + 0.008, l + 0.02, 0.035, p + 0.016, 63, 0.008).boite(0, h - 0.1, p / 2 + 0.004, l + 0.02, 0.14, p + 0.008, 63, 0.006).boite(0, h - 0.015, p / 2 + 0.01, l + 0.06, 0.05, p + 0.02, 63, 0.012);
    var Y = [0.76, 1.15, 1.52, 1.87], w = (l - 0.06) / 3; for (s = 0; s < 3; s++) {
      var xc = -l / 2 + 0.03 + (s + 0.5) * w, x0 = xc - w / 2 + 0.028, x1 = xc + w / 2 - 0.028; ton(g, bois, m.bois); g.boite(xc, 0.41, p - 0.02, w - 0.05, 0.62, 0.02); K.panneau(g, xc, 0.41, w - 0.13, 0.52, p - 0.01, 'moulure', 0.014); metal(g, LAITON); g.boule(xc + (s === 1 ? 0 : s ? -1 : 1) * (w / 2 - 0.05), 0.44, p + 0.006, 0.011, 0.011, 0.011, 8, 6);
      for (i = 0; i < 4; i++) { if (i) { ton(g, bois, m.bois); g.boite(xc, Y[i] - 0.012, p / 2, w - 0.04, 0.024, p - 0.02, 63, 0.003); } var hh = (Y[i + 1] || h - 0.17) - Y[i] - 0.034, r = h2(C.h * 7 + s, i); if (r < 0.24) { K.rangee(g, x0, xc + 0.02, Y[i], p - 0.04, p - 0.06, hh * 0.9, C.h + i + s * 3); g.bouger(xc + 0.15, Y[i], p / 2 - 0.01, 0, 1.5708); K.pileLivres(g, 0, 0, 0, 4, r); g.revenir(); } else K.rangee(g, x0, r > 0.8 ? x1 - 0.1 : x1, Y[i], p - 0.04, p - 0.06, hh * (0.86 + r * 0.1), C.h + i + s * 3); }
    }
    metal(g, LAITON); g.tube([[-l / 2 + 0.02, h - 0.22, p + 0.012], [l / 2 - 0.02, h - 0.22, p + 0.012]], 0.009, 7); // rail de l'échelle
  };
  OBJ.grand_miroir = function (g, C) { // grand miroir en pied
    var l = 1.1, h = 1.9, y = 1.3; K.cadreMural(g, 0, y, 0, l, h, C.h, { w: 0.1, or: C.mur !== 'coque' }); g.image('miroir', 0, y, 0.034, l - 0.18, h - 0.18, { mat: 103 });
    metal(g, [0.8, 0.64, 0.34]); g.coussin(0, y + h / 2 + 0.03, 0.03, 0.34, 0.12, 0.04, 0.7, 12); [-1, 1].forEach(function (s) { g.tube([[s * 0.14, y + h / 2 + 0.02, 0.03], [s * 0.26, y + h / 2 + 0.06, 0.03], [s * 0.36, y + h / 2 + 0.015, 0.03]], [0.02, 0.014, 0.008], 7); });
  };

  // ---------------------------------------------------------------- squelette marin au long cou, suspendu (x : longueur, tête vers −x ; 6,4 m)
  function squelette(g) {
    var os = [0.85, 0.78, 0.62], i, j, s, E = []; function y(x) { return 2.36 + Math.sin(x * 1.1 + 0.6) * 0.07 + (x < -1.2 ? Math.sin((x + 1.2) * 1.5) * -0.05 : 0); } function z(x) { return Math.sin(x * 0.9) * 0.16 + (x < -1 ? (x + 1) * (x + 1) * 0.05 : 0); }
    for (i = 0; i <= 34; i++) { var x = -2.75 + i * 5.7 / 34; E.push([x, y(x), z(x)]); }
    ton(g, K.fois(os, 0.82), m.platre); g.tube(E, E.map(function (p) { return 0.012 + 0.018 * Math.max(0, 1 - Math.abs(p[0] - 0.4) / 3); }), 6);
    ton(g, os, m.platre); for (i = 0; i < 62; i++) { var xv = -2.7 + i * 5.55 / 61, t = Math.max(0.25, 1 - Math.abs(xv - 0.45) / 3.4), r = 0.05 * t; g.boule(xv, y(xv), z(xv), r * 0.62, r, r, 7, 5); g.boite(xv + 0.012, y(xv) + r * 1.5, z(xv), 0.02, r * 1.7, 0.012, 63, 0.004); }
    for (i = 0; i < 13; i++) { // côtes et ventre
      var xc = -0.62 + i * 0.16, k = Math.sin((i + 1.5) / 15 * PI), L = 0.17 + 0.27 * k, H = 0.15 + 0.22 * k; for (s = -1; s <= 1; s += 2) { var q = []; for (j = 0; j <= 6; j++) { var a = j / 6 * 2.5; q.push([xc + j * 0.012, y(xc) + 0.0 - (1 - Math.cos(a)) * H * 0.55, z(xc) + s * Math.sin(a * 0.95 + 0.06) * L]); } g.tube(q, [0.017, 0.016, 0.015, 0.014, 0.012, 0.01, 0.007], 5); }
    }
    [[-0.72, 0.5, -0.35], [1.42, 0.4, 0.3]].forEach(function (N) { // ceintures et nageoires
      g.coussin(N[0], y(N[0]) - 0.16, z(N[0]), 0.34, 0.05, 0.42, 0.6, 10);
      for (s = -1; s <= 1; s += 2) {
        var x0 = N[0], y0 = y(N[0]) - 0.17, z0 = z(N[0]) + s * 0.2, x1 = x0 - N[2] * 0.5, z1 = z0 + s * N[1] * 0.75; g.tube([[x0, y0, z0], [(x0 + x1) / 2, y0 - 0.02, (z0 + z1) / 2], [x1, y0 - 0.04, z1]], [0.045, 0.026, 0.038], 8);
        for (j = 0; j < 5; j++) { var b = (j - 2) * 0.16, lg = 0.62 - Math.abs(j - 1.6) * 0.07, px = x1, pz = z1, n; for (n = 0; n < 5; n++) { var d = lg / 5, qx = px + (Math.sin(b) - N[2] * 0.5 * (n + 1) / 3) * d, qz = pz + s * Math.cos(b) * d; g.tube([[px + (qx - px) * 0.1, y0 - 0.04 - n * 0.012, pz + (qz - pz) * 0.1], [(px + qx) / 2, y0 - 0.044 - n * 0.012, (pz + qz) / 2], [px + (qx - px) * 0.9, y0 - 0.048 - n * 0.012, pz + (qz - pz) * 0.9]], [0.019 - n * 0.0022, 0.012 - n * 0.0014, 0.017 - n * 0.0022], 5); px = qx; pz = qz; } }
      }
    });
    var cx = -2.75, cy = y(cx), cz = z(cx); g.bouger(cx, cy, cz, 0, 0.42, 0.06); // crâne
    g.coussin(-0.13, 0.02, 0, 0.3, 0.13, 0.19, 0.6, 12); g.coussin(-0.34, 0.0, 0, 0.3, 0.075, 0.12, 0.6, 12); g.bouger(0, -0.05, 0, 0, 0, 0.16); [-1, 1].forEach(function (f) { g.tube([[-0.02, 0, f * 0.075], [-0.22, -0.02, f * 0.065], [-0.46, -0.01, f * 0.02]], [0.02, 0.017, 0.013], 6); }); for (i = 0; i < 8; i++) [-1, 1].forEach(function (f) { g.cone ? g.cone(-0.24 - i * 0.03, 0.0, f * (0.06 - i * 0.005), 0.006, 0.035, 5) : g.cylindre(-0.24 - i * 0.03, 0, f * (0.06 - i * 0.005), 0.006, 0.001, 0.035, 5, 0); }); g.revenir();
    for (i = 0; i < 8; i++) [-1, 1].forEach(function (f) { g.cylindre(-0.25 - i * 0.03, -0.065, f * (0.052 - i * 0.004), 0.001, 0.006, 0.035, 5, 0); }); ton(g, [0.12, 0.1, 0.08], 0); [-1, 1].forEach(function (f) { g.boule(-0.16, 0.035, f * 0.082, 0.042, 0.034, 0.02, 10, 6); g.boule(-0.4, 0.028, f * 0.045, 0.02, 0.01, 0.01, 8, 5); }); g.revenir();
    ton(g, [0.2, 0.2, 0.22], m.metal); [-2.2, -0.6, 1.2, 2.5].forEach(function (p) { [-1, 1].forEach(function (f) { g.tube([[p, y(p) + 0.03, z(p)], [p, 2.75, z(p) + f * 0.16]], 0.003, 4); }); });
  }

  // ---------------------------------------------------------------- pose dans une pièce
  // Z : { N, O, A, HE, k, P, e, S, cases, runs, geoDe, geoLum, rect, dedans, bilan }
  function piece(Z) {
    var R = QUOI[Z.P.type]; if (!R) return;
    var N = Z.N, O = Z.O, A = Z.A, W = N.W, n = N.n, e = Z.e, k = Z.k, g = Z.geoDe(k), aire = Z.cases.length, plafond = {}, verre = {}, i;
    function mur(x, z, d) { var c = O.areteCode(N, e, x, z, d); return c === A.MUR || c === A.VITRE || c === A.PORTE || c === A.FEN; }
    // bande plate qui longe les murs : à `ec` mètres du mur, demi-largeur `la`
    function longer(ec, la, y) {
      function bande(x0, z0, x1, z1) { g.boite((x0 + x1) / 2, y, (z0 + z1) / 2, Math.abs(x1 - x0), 0.001, Math.abs(z1 - z0), 4); }
      Z.cases.forEach(function (c) {
        var id = c % n, x = id % W, z = (id - x) / W, d; if (!Z.dedans(x, z)) return;
        for (d = 0; d < 4; d++) {
          var g0 = (d + 3) & 3, d1 = (d + 1) & 3, tx = DX[d1], tz = DY[d1], cx = x + 0.5, cz = z + 0.5;
          if (mur(x, z, d)) { // le long du mur, coupé aux angles
            var a = mur(x, z, g0) ? -0.5 + ec - la : -0.5, b = mur(x, z, d1) ? 0.5 - ec + la : 0.5, px = cx + DX[d] * (0.5 - ec), pz = cz + DY[d] * (0.5 - ec);
            if (b > a) bande(px + tx * a - DX[d] * la, pz + tz * a - DY[d] * la, px + tx * b + DX[d] * la, pz + tz * b + DY[d] * la);
          } else if (!mur(x, z, d1) && Z.dedans(x + DX[d], z + DY[d]) && mur(x + DX[d], z + DY[d], d1)) { // angle rentrant : deux petits bouts qui se rejoignent
            var qx = cx + (DX[d] + tx) * 0.5, qz = cz + (DY[d] + tz) * 0.5; // coin commun
            bande(qx - tx * (ec - la), qz - tz * (ec - la), qx - tx * (ec + la) - DX[d] * (ec + la), qz - tz * (ec + la) - DY[d] * (ec + la));
            bande(qx - DX[d] * (ec - la), qz - DY[d] * (ec - la), qx - DX[d] * (ec + la) - tx * (ec - la), qz - DY[d] * (ec + la) - tz * (ec - la));
          }
        }
      });
    }
    g.placer(0, e * Z.HE, 0, 0); g.emissif(0).matiere(0);
    if (R.f && aire > 60) { ton(g, [0.2, 0.22, 0.25], m.marbre); longer(0.62, 0.085, 0.0028); ton(g, [0.72, 0.56, 0.28], m.metal_poli); longer(0.5, 0.011, 0.003); longer(0.74, 0.011, 0.003); Z.bilan.frise = (Z.bilan.frise || 0) + 1; }
    if (R.z && aire > 30) { ton(g, [0.86, 0.66, 0.12], 0); longer(0.42, 0.04, 0.003); Z.bilan.marquage = (Z.bilan.marquage || 0) + 1; }
    if (R.champ && Z.P.T.mur === 'pierre') Z.runs.forEach(function (r) { // grands aplats peints entre plinthe et corniche, filet doré
      var lg = r.fin - r.deb + 1, fixe = Math.floor(r.deb / 1000), dep = r.deb % 1000, d = r.d, long = d & 1, l = lg - 0.36, x, j; if (lg < 2) return;
      var face = fixe + (d === 1 || d === 2 ? 1 : 0), mi = dep + lg / 2, y0 = 0.46, y1 = 2.4; g.placer(long ? face : mi, e * Z.HE, long ? mi : face, ANGLE[d]);
      ton(g, R.champ, m.platre); g.nappe(function (u, v) { return [(u - 0.5) * l, y0 + (y1 - y0) * v, 0.005]; }, Math.ceil(l * 2), 5, { lu: l, lv: y1 - y0 });
      ton(g, [0.8, 0.64, 0.34], m.laque); for (j = 0; j < lg; j++) { x = -l / 2 + (j + 0.5) * l / lg; g.boite(x, y0, 0.008, l / lg, 0.035, 0.016, 4 | 8 | 16).boite(x, y1, 0.008, l / lg, 0.035, 0.016, 4 | 8 | 16).boite(x, y0 + 0.1, 0.0065, l / lg, 0.008, 0.004, 16).boite(x, y1 - 0.1, 0.0065, l / lg, 0.008, 0.004, 16); }
      for (j = 0; j < 4; j++) [-1, 1].forEach(function (s) { g.boite(s * l / 2, y0 + (j + 0.5) * (y1 - y0) / 4, 0.008, 0.035, (y1 - y0) / 4, 0.016, 1 | 2 | 16); });
      Z.bilan.aplat = (Z.bilan.aplat || 0) + 1;
    });
    if (R.l && Z.P.T.sol === 'moquette' && aire > 60) { ton(g, [0.16, 0.1, 0.09], m.moquette); longer(0.7, 0.13, 0.0028); ton(g, [0.8, 0.64, 0.34], m.tissu); longer(0.53, 0.012, 0.0034); longer(0.87, 0.012, 0.0034); longer(0.7, 0.02, 0.0034); Z.bilan.galon = (Z.bilan.galon || 0) + 1; }
    // plafond : cases sans luminaire
    N.lumieres.forEach(function (Lm) { if (Lm.plafond && Lm.e === e) plafond[Math.floor(Lm.x) + ',' + Math.floor(Lm.y)] = 1; });
    function haut(x, z) { return x >= 0 && z >= 0 && x < W && z < N.H && !plafond[x + ',' + z] && Z.dedans(x, z); }
    if (R.s && aire > 120) {
      var q = Z.rect(haut, 6, 2, 7, 3); if (q) { g.placer(q.x, e * Z.HE, q.z, q.h > q.w ? PI / 2 : 0); squelette(g); Z.bilan.squelette = 1; for (i = -4; i < 4; i++) for (var j2 = -2; j2 < 2; j2++) plafond[Math.floor(q.x + (q.h > q.w ? j2 : i)) + ',' + Math.floor(q.z + (q.h > q.w ? i : j2))] = 1; }
    }
    if (R.v && aire > 60) { // verrière : seulement s'il n'y a rien au-dessus
      var gl = Z.geoLum(k), libreHaut = function (x, z) { if (!haut(x, z) || mur(x, z, 0) || mur(x, z, 1) || mur(x, z, 2) || mur(x, z, 3)) return false; return e + 1 >= N.E || O.pieceEn(N, e + 1, x, z) < 0 || N.pieces[O.pieceEn(N, e + 1, x, z)].ext; }, nb = aire > 250 ? 3 : aire > 130 ? 2 : 1;
      for (i = 0; i < nb; i++) {
        var v = Z.rect(libreHaut, 2, 2, 5, 3); if (!v) break;
        var tourne = v.h > v.w, lv = Math.min(5, Math.max(v.w, v.h)), pv = Math.min(3, Math.min(v.w, v.h)), X0 = v.x, Z0 = v.z, a, b, ex = tourne ? pv : lv, ez = tourne ? lv : pv; X0 = Math.floor(X0 - ex / 2 + 0.01) + ex / 2; Z0 = Math.floor(Z0 - ez / 2 + 0.01) + ez / 2; // calée sur les cases : les poutres viennent mourir contre son cadre
        g.placer(X0, e * Z.HE, Z0, tourne ? PI / 2 : 0); gl.placer(X0, e * Z.HE, Z0, tourne ? PI / 2 : 0); gl.emissif(0).matiere(0);
        var lx = lv - 0.3, pz2 = pv - 0.3, nx = Math.round(lx / 0.62), nz = Math.round(pz2 / 0.62); ton(g, [0.9, 0.88, 0.82], m.platre);
        [-1, 1].forEach(function (s) { for (a = 0; a < lv; a++) g.boite(-lv / 2 + a + 0.5, 2.66, s * (pz2 / 2 + 0.06), 1, 0.19, 0.16, 8 | 16 | 32); for (a = 0; a < pv; a++) g.boite(s * (lx / 2 + 0.06), 2.66, -pv / 2 + a + 0.5, 0.16, 0.19, 1, 1 | 2 | 8); });
        ton(g, [0.2, 0.26, 0.25], m.metal); for (a = 1; a < nx; a++) g.boite(-lx / 2 + a * lx / nx, 2.625, 0, 0.028, 0.04, pz2, 1 | 2 | 8); for (b = 1; b < nz; b++) g.boite(0, 2.625, -pz2 / 2 + b * pz2 / nz, lx, 0.04, 0.028, 8 | 16 | 32);
        for (a = 0; a < nx; a++) for (b = 0; b < nz; b++) { var cl = Math.exp(-((a / nx - 0.7) * (a / nx - 0.7) * 5 + (b / nz - 0.3) * (b / nz - 0.3) * 4)), vr = 0.9 + h2(a * 3.1 + b, k) * 0.2; gl.couleur((0.035 + cl * 0.11) * vr, (0.055 + cl * 0.14) * vr, (0.12 + cl * 0.19) * vr).emissif(0.6); gl.boite(-lx / 2 + (a + 0.5) * lx / nx, 2.645, -pz2 / 2 + (b + 0.5) * pz2 / nz, lx / nx, 0.002, pz2 / nz, 8); }
        gl.emissif(0); Z.bilan.verriere = (Z.bilan.verriere || 0) + 1;
        for (a = -Math.ceil(lv / 2) - 1; a <= lv / 2; a++) for (b = -Math.ceil(pv / 2) - 1; b <= pv / 2; b++) { var cv = Math.floor(X0 + (tourne ? b : a) + 0.5) + ',' + Math.floor(Z0 + (tourne ? a : b) + 0.5); plafond[cv] = 1; }
        for (a = 0; a < ex; a++) for (b = 0; b < ez; b++) verre[(X0 - ex / 2 + a) + ',' + (Z0 - ez / 2 + b)] = 1;
      }
    }
    if (R.c && aire > 60) { // caissons : poutres croisées tous les trois mètres, interrompues par les verrières
      var bois = R.c === 'bois', cp = bois ? [0.36, 0.23, 0.15] : [0.9, 0.88, 0.82], mp = bois ? m.bois : m.platre, x0 = 1e9, z0 = 1e9, sens, u, w2;
      Z.cases.forEach(function (c) { var id = c % n, x = id % W, z = (id - x) / W; x0 = Math.min(x0, x); z0 = Math.min(z0, z); }); g.placer(0, e * Z.HE, 0, 0); g.emissif(0);
      function ouvert(x, z) { return x >= 0 && z >= 0 && x < W && z < N.H && Z.dedans(x, z) && !verre[x + ',' + z]; }
      for (sens = 0; sens < 2; sens++) for (u = (sens ? z0 : x0) + 3; u < (sens ? N.H : W); u += 3) {
        var deb = -1; for (w2 = 0; w2 <= (sens ? W : N.H); w2++) {
          var ok = w2 < (sens ? W : N.H) && (sens ? ouvert(w2, u - 1) && ouvert(w2, u) && !mur(w2, u, 0) : ouvert(u - 1, w2) && ouvert(u, w2) && !mur(u, w2, 3));
          if (ok && deb < 0) deb = w2; if ((!ok || w2 - deb >= 6) && deb >= 0) { if (w2 > deb) { var lo = w2 - deb + 0.06, mi = (w2 + deb) / 2; /* 3 cm dans le mur ou dans le cadre de la verrière */ ton(g, cp, mp); if (sens) { g.boite(mi, 2.69, u, lo, 0.12, 0.17, 4 | 8 | 16 | 32).boite(mi, 2.735, u, lo, 0.035, 0.25, 8 | 16 | 32); } else { g.boite(u, 2.69, mi, 0.17, 0.12, lo, 1 | 2 | 8).boite(u, 2.735, mi, 0.25, 0.035, lo, 1 | 2 | 8); } } deb = ok ? w2 : -1; }
        }
      }
      Z.bilan.caissons = (Z.bilan.caissons || 0) + 1;
    }
    g.placer(0, 0, 0, 0); g.emissif(0).matiere(0);
  }

  window.CED_SALLES = { OBJ: OBJ, piece: piece };
})();
