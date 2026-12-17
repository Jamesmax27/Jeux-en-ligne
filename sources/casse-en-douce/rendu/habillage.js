/*
 * Casse en Douce : habillage des pièces — tapis, tapis de couloir, appliques, pilastres, radiateurs, extincteurs, bannières, tableaux blancs, tuyaux…
 * -> window.CED_HABILLAGE.habiller({ N, O, D, moteur, geoDe, geoLum, style, fin })
 *
 * Décor seulement dessiné : plat au sol ou collé au mur (19 cm au plus au-dessus du sol : l'œil du joueur n'approche pas à moins de 28 cm), jamais à côté d'un emplacement de butin, jamais d'apparence précieuse
 * (pas de tableau, pas de bijou) : on ne doit pas croire qu'il se vole. La simulation n'en sait rien.
 */
(function () {
  'use strict';
  var K = window.CED_MODELES.K, MOD = window.CED_MODELES, m = K.m, ton = K.ton, metal = K.metal, h2 = K.h2, LAITON = K.LAITON, CHROME = K.CHROME, NOIR = K.NOIR, PI = Math.PI;
  var ANGLE = [0, PI / 2, PI, -PI / 2], DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

  // ce que reçoit chaque type de pièce : a = appliques, p = pilastres, t = tapis, c = tapis de couloir, r = radiateur, e = extincteur, b = bannières,
  // w = tableau blanc, l = panneau de liège, u = tuyaux, v = grille d'aération, f = fanions, s = porte-serviettes, o = porte-outils, m = rosace de marbre
  var QUOI = {
    entree: 'atr', salon: 'aM', salle_manger: 'taM', cuisine: 'v', bureau: 'tB', chambre: 'a', chambre_amis: 'ar', chambre_enfant: 'fr', couloir: 'car', palier: 'ctarM', dressing: 'a', sdb: 'sv', wc: 'sv', garage: 'ouv', buanderie: 'uv', cave: 'u', cave_vin: 'a',
    atelier: 'ou', local_tech: 'ue', salle_jeux: 'aTB', bibliotheque: 'aCB', cabanon: 'o', veranda: 'at', grand_salon: 'patmTM', galerie_privee: 'pa', suite: 'aTCBM', salle_sport: 'v', cuisine_pro: 'ev',
    hall_musee: 'pbaem', galerie_peinture: 'e', galerie_antique: 'ped', galerie_sculpture: 'pbem', galerie_nature: 'ed', salle_joyaux: '', boutique_musee: 'tv', cafeteria: 'av', vestiaire: 'ver', reserve: 'ue', atelier_restauration: 'lv', securite: 'lwv', bureau_direction: 'aB', sanitaires: 'sv',
    hall_banque: 'pcaem', guichets: 'av', bureau_conseiller: 'wv', salle_reunion: 'wav', archives: 'uev', salle_comptage: 'v', plateau: 'wlve', repos: 'lvr', passage: 'pae', boutique_bijoux: 'atM', horloger: 'at', antiquaire: 'atTCM', atelier_joaillier: 'v', arriere_boutique: 'ul',
    salon_yacht: 'atM', salle_manger_yacht: 'taM', cabine: 't', suite_yacht: 'aBM', passerelle: '', cuisine_bord: 'v', salle_machines: 'ue', coursive: 'cae', cale: 'ue',
  };
  var TENTURES = [[0.5, 0.12, 0.15], [0.13, 0.22, 0.4], [0.16, 0.32, 0.24], [0.44, 0.28, 0.12]];

  // ---------------------------------------------------------------- objets muraux : mur en z = 0, on regarde vers −z ; x au milieu
  var OBJ = {}, SALLES = window.CED_SALLES; OBJ.tapisserie = SALLES.OBJ.tapisserie; OBJ.panneau = SALLES.OBJ.panneau; OBJ.cheminee = SALLES.OBJ.cheminee; OBJ.biblio = SALLES.OBJ.biblio; OBJ.grand_miroir = SALLES.OBJ.grand_miroir;
  // tapis de plus dans les grandes pièces où l'on s'assoit (un pour 70 m² environ)
  var TAPIS = { antiquaire: 4, horloger: 2, suite: 4, suite_yacht: 2, salon_yacht: 2, salle_manger: 2, salle_manger_yacht: 2, grand_salon: 4, salle_jeux: 2, boutique_bijoux: 2, plateau: 3, bibliotheque: 2, bureau_direction: 2, cafeteria: 1, palier: 2, salon: 2, boutique_musee: 2, galerie_peinture: 3 };
  OBJ.applique = function (g, C) {
    var v = C.s < 0.5 ? 0 : 1;
    if (C.t === 'coursive' || C.t === 'salon_yacht' || C.t === 'suite_yacht' || C.t === 'cave_vin' || C.t === 'passage') { // lanterne marine
      metal(g, LAITON); g.bouger(0, 1.86, 0, PI / 2); g.cylindre(0, 0, 0, 0.07, 0.065, 0.02, 18, 3); g.revenir(); g.tube([[0, 1.86, 0.01], [0, 1.9, 0.07], [0, 1.94, 0.11]], 0.009, 8);
      g.cylindre(0, 1.905, 0.11, 0.055, 0.02, 0.035, 16, 3); g.cylindre(0, 1.7, 0.11, 0.045, 0.052, 0.018, 16, 3); for (var i = 0; i < 4; i++) { var a = i * PI / 2 + 0.78; g.cylindre(Math.cos(a) * 0.047, 1.715, 0.11 + Math.sin(a) * 0.047, 0.004, 0.004, 0.19, 5, 0); }
      g.couleur(1, 0.86, 0.6).matiere(0).emissif(0.95); g.tour(0, 1.718, 0.11, [[0.03, 0], [0.04, 0.05], [0.038, 0.12], [0.026, 0.18]], 14); g.emissif(0); return;
    }
    metal(g, LAITON); g.bouger(0, 1.74, 0, PI / 2); g.tour(0, 0, 0, [[0.05, 0], [0.05, 0.008], [0.036, 0.014], [0.016, 0.022], [0, 0.024]], 18); g.revenir();
    var bras = v ? [-1, 1] : [0];
    bras.forEach(function (s) {
      metal(g, LAITON); g.tube([[0, 1.74, 0.015], [s * 0.05, 1.7, 0.06], [s * 0.1, 1.73, 0.095], [s * 0.1, 1.79, 0.1]], 0.0075, 8); g.cylindre(s * 0.1, 1.785, 0.1, 0.022, 0.026, 0.012, 12, 3); ton(g, [0.95, 0.92, 0.84], 0); g.cylindre(s * 0.1, 1.797, 0.1, 0.011, 0.011, 0.05, 8, 0);
      g.couleur(1, 0.85, 0.62).matiere(m.tissu).emissif(0.72); g.cylindre(s * 0.1, 1.82, 0.1, 0.068, 0.042, 0.11, 18, 0); g.emissif(1); g.couleur(1, 0.95, 0.8).cylindre(s * 0.1, 1.83, 0.1, 0.055, 0.034, 0.09, 12, 0); g.emissif(0);
    });
  };
  OBJ.pilastre = function (g, C) {
    var bois = C.mur === 'boiserie', c = bois ? [0.4, 0.26, 0.17] : C.mur === 'velours' ? [0.36, 0.22, 0.13] : [0.82, 0.79, 0.72], ma = bois || C.mur === 'velours' ? m.bois : m.platre, l = 0.3, i, H = 2.6;
    ton(g, c, ma); g.boite(0, 0.14, 0.05, l + 0.08, 0.28, 0.1, 63, 0.012).boite(0, 0.3, 0.045, l + 0.04, 0.05, 0.09, 63, 0.012).boite(0, (0.32 + H - 0.2) / 2, 0.035, l, H - 0.52, 0.07, 63, 0.006);
    ton(g, K.fois(c, 0.86), ma); for (i = -2; i <= 2; i++) g.boite(i * 0.05, (0.42 + H - 0.28) / 2, 0.0715, 0.014, H - 0.74, 0.006, 16 | 1 | 2);
    ton(g, c, ma); g.boite(0, H - 0.19, 0.045, l + 0.03, 0.03, 0.09, 63, 0.01).boite(0, H - 0.09, 0.05, l + 0.06, 0.14, 0.1, 63, 0.02).boite(0, H, 0.06, l + 0.12, 0.05, 0.12, 63, 0.01);
    metal(g, LAITON); g.anneau(0, H - 0.09, 0.103, 0.03, 0.007, 16, 6, 'z'); g.boule(0, H - 0.09, 0.103, 0.014, 0.014, 0.01, 10, 6);
  };
  OBJ.radiateur = function (g) {
    var i; ton(g, [0.93, 0.93, 0.91], 0); for (i = 0; i < 12; i++) g.boite(-0.44 + i * 0.08, 0.42, 0.07, 0.062, 0.56, 0.07, 63, 0.02); g.boite(0, 0.2, 0.07, 0.94, 0.04, 0.05, 63, 0.015).boite(0, 0.64, 0.07, 0.94, 0.04, 0.05, 63, 0.015);
    metal(g, CHROME); g.tube([[0.5, 0.02, 0.07], [0.5, 0.2, 0.07], [0.46, 0.2, 0.07]], 0.009, 7); ton(g, [0.96, 0.96, 0.95], 0); g.cylindre(0.5, 0.22, 0.07, 0.022, 0.02, 0.06, 12, 3); g.tube([[-0.5, 0.02, 0.07], [-0.5, 0.2, 0.07], [-0.46, 0.2, 0.07]], 0.009, 7);
  };
  OBJ.seche = function (g) { // sèche-serviettes et sa serviette
    var i; metal(g, CHROME); [-1, 1].forEach(function (s) { g.cylindre(s * 0.24, 0.62, 0.07, 0.014, 0.014, 1.12, 10, 3); g.tube([[s * 0.24, 0.74, 0], [s * 0.24, 0.74, 0.07]], 0.009, 6); g.tube([[s * 0.24, 1.62, 0], [s * 0.24, 1.62, 0.07]], 0.009, 6); });
    for (i = 0; i < 11; i++) if (i !== 4 && i !== 8) g.tube([[-0.24, 0.7 + i * 0.095, 0.075], [0.24, 0.7 + i * 0.095, 0.075]], 0.009, 7, { bouts: false });
    var c = [[0.36, 0.58, 0.66], [0.86, 0.6, 0.5], [0.94, 0.92, 0.86]][Math.floor(h2(g.ox, 4) * 3)]; ton(g, c, m.tissu);
    g.nappe(function (u, v) { var x = -0.17 + u * 0.34, y = 1.52 - v * 0.56; return [x, y, 0.098 + Math.sin(u * 17) * 0.004 + (v < 0.06 ? -0.02 * (1 - v / 0.06) : 0)]; }, 12, 5, { double: 1, lu: 0.34, lv: 0.56 });
    ton(g, K.fois(c, 0.75), m.tissu); g.boite(0, 1.06, 0.103, 0.34, 0.02, 0.006, 16);
  };
  OBJ.extincteur = function (g) {
    ton(g, [0.78, 0.07, 0.06], m.laque); g.tour(0, 0.5, 0.09, [[0.05, 0], [0.066, 0.012], [0.068, 0.06], [0.068, 0.36], [0.05, 0.42], [0.022, 0.45]], 20); ton(g, [0.94, 0.94, 0.92], 0); g.cylindre(0, 0.66, 0.09, 0.0688, 0.0688, 0.11, 20, 0); ton(g, NOIR, m.plastique); g.cylindre(0, 0.94, 0.09, 0.022, 0.022, 0.035, 12, 3); g.boite(0.03, 0.99, 0.09, 0.11, 0.014, 0.024, 63, 0.004).boite(0.03, 1.015, 0.09, 0.11, 0.012, 0.022, 63, 0.004);
    g.tube([[0.02, 0.96, 0.09], [0.09, 0.93, 0.1], [0.095, 0.75, 0.11], [0.085, 0.6, 0.11]], [0.009, 0.009, 0.009, 0.016], 8); metal(g, CHROME); g.cylindre(-0.02, 0.95, 0.112, 0.014, 0.014, 0.012, 10, 3); ton(g, [0.2, 0.2, 0.22], m.metal); g.boite(0, 0.86, 0.02, 0.05, 0.14, 0.03, 63, 0.004);
    ton(g, [0.8, 0.06, 0.05], m.plastique); g.boite(0, 1.5, 0.006, 0.2, 0.2, 0.01, 63, 0.002); ton(g, [0.96, 0.96, 0.95], 0); g.boite(-0.02, 1.47, 0.012, 0.045, 0.1, 0.002, 16).boite(-0.02, 1.53, 0.012, 0.02, 0.025, 0.002, 16).boite(0.012, 1.545, 0.012, 0.05, 0.01, 0.002, 16); // pictogramme
    g.bouger(0.052, 1.475, 0.012); [[-0.006, 0.0, 0.026, 0.07], [0.0, 0.0, 0.014, 0.045]].forEach(function (q, i) { ton(g, i ? [0.8, 0.06, 0.05] : [0.96, 0.96, 0.95], 0); g.boule(0, q[1], i * 0.001, q[2], q[3], 0.001, 10, 6); }); g.revenir();
  };
  OBJ.banniere = function (g, C) {
    var c = TENTURES[Math.floor(C.s * 4) % 4], i; metal(g, LAITON); g.tube([[-0.46, 2.5, 0.06], [0.46, 2.5, 0.06]], 0.012, 8); g.boule(-0.47, 2.5, 0.06, 0.024, 0.024, 0.024, 12, 8); g.boule(0.47, 2.5, 0.06, 0.024, 0.024, 0.024, 12, 8); [-0.36, 0.36].forEach(function (x) { g.tube([[x, 2.5, 0], [x, 2.5, 0.06]], 0.008, 6); });
    ton(g, c, m.tissu); g.nappe(function (u, v) { var x = -0.4 + u * 0.8, bas = 0.98 + Math.abs(u - 0.5) * 0.34; return [x, 2.49 - v * (2.49 - bas), 0.065 + Math.sin(u * 9.4 + 0.6) * 0.012 * (0.3 + v)]; }, 14, 8, { double: 1, lu: 0.8, lv: 1.5 });
    function plaque(a, b, e, cc) { ton(g, cc, m.tissu); g.nappe(function (u, v) { var x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u + e * (v - 0.5), uu = (x + 0.4) / 0.8, vv = (2.49 - y) / 1.5; return [x, y, 0.0675 + Math.sin(uu * 9.4 + 0.6) * 0.012 * (0.3 + vv)]; }, 8, 1, {}); }
    var or = [0.85, 0.68, 0.32]; plaque([-0.4, 2.4], [0.4, 2.4], 0.025, or); plaque([-0.4, 1.19], [0, 1.02], 0.03, or); plaque([0, 1.02], [0.4, 1.19], 0.03, or);
    // amphore brodée
    ton(g, or, m.tissu); var P = [[0.05, 0], [0.04, 0.03], [0.1, 0.16], [0.14, 0.28], [0.12, 0.38], [0.05, 0.44], [0.045, 0.52], [0.075, 0.55]];
    g.nappe(function (u, v) { var q = v * (P.length - 1), a = Math.min(P.length - 2, Math.floor(q)), t = q - a, r = P[a][0] + (P[a + 1][0] - P[a][0]) * t, x = (u * 2 - 1) * r; return [x, 1.5 + P[a][1] + (P[a + 1][1] - P[a][1]) * t, 0.0705 + Math.sin((x + 0.4) / 0.8 * 9.4 + 0.6) * 0.012 * 0.8]; }, 4, 14, {});
    [-1, 1].forEach(function (s) { g.tube([[s * 0.055, 2.01, 0.076], [s * 0.13, 1.99, 0.077], [s * 0.15, 1.9, 0.077], [s * 0.125, 1.84, 0.076]], 0.007, 6); });
    metal(g, LAITON); g.boule(0, 0.95, 0.07, 0.016, 0.03, 0.016, 8, 6); for (i = -1; i <= 1; i += 2) g.boule(i * 0.4, 1.13, 0.07, 0.013, 0.024, 0.013, 8, 6);
  };
  OBJ.tableau_blanc = function (g, C) {
    var i, l = 1.7, h = 1.0, y = 1.5; metal(g, K.INOX || CHROME); g.boite(0, y + h / 2, 0.015, l, 0.025, 0.03).boite(0, y - h / 2, 0.015, l, 0.025, 0.03).boite(-l / 2, y, 0.015, 0.025, h, 0.03).boite(l / 2, y, 0.015, 0.025, h, 0.03); g.boite(0, y - h / 2 - 0.02, 0.05, 0.7, 0.012, 0.07); ton(g, [0.96, 0.97, 0.97], m.laque); g.boite(0, y, 0.008, l, h, 0.012, 16);
    function trait(pts, c, e) { ton(g, c, 0); for (var k = 1; k < pts.length; k++) { var a = pts[k - 1], b = pts[k], dx = b[0] - a[0], dy = b[1] - a[1], n = Math.sqrt(dx * dx + dy * dy); g.bouger((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.0155, 0, 0, Math.atan2(dy, dx)); g.boite(0, 0, 0, n + e, e, 0.001, 16); g.revenir(); } }
    trait([[-0.7, y + 0.3], [-0.7, y - 0.22], [-0.1, y - 0.22]], [0.12, 0.14, 0.2], 0.01); trait([[-0.68, y - 0.14], [-0.55, y - 0.02], [-0.42, y - 0.07], [-0.28, y + 0.14], [-0.12, y + 0.26]], [0.8, 0.15, 0.12], 0.012);
    for (i = 0; i < 4; i++) { ton(g, [[0.15, 0.4, 0.7], [0.2, 0.6, 0.35]][i % 2], 0); var hb = 0.08 + h2(C.h, i) * 0.14; g.boite(0.06 + i * 0.09, y - 0.22 + hb / 2, 0.0155, 0.055, hb, 0.001, 16); }
    trait([[0.04, y + 0.28], [0.36, y + 0.28]], [0.12, 0.14, 0.2], 0.01); trait([[0.04, y + 0.2], [0.3, y + 0.2]], [0.12, 0.14, 0.2], 0.01); trait([[0.04, y + 0.12], [0.34, y + 0.12]], [0.12, 0.14, 0.2], 0.01);
    for (i = 0; i < 5; i++) { ton(g, [[0.98, 0.85, 0.35], [0.55, 0.85, 0.6], [0.96, 0.6, 0.66]][i % 3], m.papier_uni || 0); g.bouger(0.52 + (i % 2) * 0.13 + h2(i, 2) * 0.02, y + 0.26 - Math.floor(i / 2) * 0.16, 0.017, 0, 0, (h2(i, 5) - 0.5) * 0.2); g.boite(0, 0, 0, 0.095, 0.095, 0.002, 16 | 4 | 8); g.revenir(); }
    [[0.1, 0.3, 0.7], [0.75, 0.12, 0.1], [0.1, 0.1, 0.1]].forEach(function (c, k) { ton(g, c, m.plastique); g.tube([[-0.2 + k * 0.15, y - h / 2 - 0.005, 0.055], [-0.08 + k * 0.15, y - h / 2 - 0.005, 0.06]], 0.008, 7); });
  };
  OBJ.liege = function (g) {
    ton(g, K.BOIS.noyer, m.bois); var l = 1.1, h = 0.76, y = 1.5; g.boite(0, y + h / 2, 0.014, l + 0.04, 0.035, 0.028, 63, 0.004).boite(0, y - h / 2, 0.014, l + 0.04, 0.035, 0.028, 63, 0.004).boite(-l / 2, y, 0.014, 0.035, h, 0.028, 63, 0.004).boite(l / 2, y, 0.014, 0.035, h, 0.028, 63, 0.004); g.image('liege', 0, y, 0.012, l, h, { mat: 100 });
  };
  OBJ.outils = function (g) { // panneau perforé et ses outils
    var i, j, y = 1.62; ton(g, [0.66, 0.5, 0.33], m.bois); g.boite(0, y, 0.014, 1.3, 0.8, 0.02, 63, 0.003); ton(g, [0.3, 0.22, 0.14], 0); for (i = 0; i < 13; i++) for (j = 0; j < 8; j++) g.boite(-0.6 + i * 0.1, y - 0.35 + j * 0.1, 0.0245, 0.009, 0.009, 0.001, 16);
    function manche(x, y0, h, c) { ton(g, c, m.plastique); g.tube([[x, y0, 0.045], [x, y0 + h, 0.045]], [0.015, 0.012], 8); }
    metal(g, K.INOX || CHROME); g.boite(-0.5, y + 0.27, 0.045, 0.13, 0.035, 0.035, 63, 0.006); g.tube([[-0.56, y + 0.27, 0.045], [-0.6, y + 0.235, 0.045]], [0.012, 0.005], 6); ton(g, [0.6, 0.42, 0.25], m.bois); g.tube([[-0.5, y + 0.26, 0.045], [-0.5, y - 0.02, 0.045]], 0.012, 8); // marteau
    for (i = 0; i < 4; i++) { manche(-0.3 + i * 0.075, y + 0.16, 0.1, [[0.8, 0.2, 0.15], [0.95, 0.7, 0.15], [0.2, 0.45, 0.75], [0.2, 0.2, 0.2]][i]); metal(g, CHROME); g.cylindre(-0.3 + i * 0.075, y - 0.02 + i * 0.02, 0.045, 0.004, 0.004, 0.19 - i * 0.02, 6, 0); } // tournevis
    ton(g, [0.6, 0.42, 0.25], m.bois); g.boite(0.14, y + 0.2, 0.045, 0.12, 0.09, 0.022, 63, 0.01); metal(g, CHROME); g.nappe(function (u, v) { return [0.2 + u * 0.4, y + 0.24 - v * (0.1 - u * 0.05), 0.045]; }, 4, 2, { double: 1 }); // scie
    for (i = 0; i < 4; i++) { var x = -0.1 + i * 0.1, h = 0.22 - i * 0.03; metal(g, CHROME); g.boite(x, y - 0.18, 0.035, 0.014, h, 0.008, 63, 0.002); g.anneau(x, y - 0.18 + h / 2, 0.035, 0.014, 0.005, 12, 6, 'z'); g.anneau(x, y - 0.18 - h / 2, 0.035, 0.014, 0.005, 12, 6, 'z'); } // clés
    [-1, 1].forEach(function (s) { ton(g, [0.75, 0.15, 0.12], m.plastique); g.tube([[0.43 + s * 0.006, y - 0.12, 0.045], [0.43 + s * 0.03, y - 0.2, 0.045], [0.43 + s * 0.028, y - 0.3, 0.045]], 0.009, 7); metal(g, K.INOX || CHROME); g.tube([[0.43 - s * 0.004, y - 0.12, 0.045], [0.43 - s * 0.012, y - 0.07, 0.045], [0.43, y - 0.03, 0.045]], [0.01, 0.01, 0.004], 7); }); // pince
    ton(g, [0.2, 0.35, 0.6], m.plastique); g.anneau(-0.5, y - 0.2, 0.04, 0.09, 0.012, 22, 8, 'z'); g.anneau(-0.49, y - 0.21, 0.05, 0.085, 0.011, 22, 8, 'z'); // rallonge enroulée
  };
  OBJ.tuyaux = function (g, C) {
    var i, n = C.h < 0.5 ? 2 : 3, cs = [[0.6, 0.35, 0.2], [0.62, 0.64, 0.66], [0.7, 0.16, 0.12]], x; for (i = 0; i < n; i++) {
      x = -0.14 + i * 0.13; metal(g, cs[i]); g.cylindre(x, 0, 0.07, 0.024 + (i === 1 ? 0.012 : 0), 0.024 + (i === 1 ? 0.012 : 0), 2.74, 12, 0); metal(g, [0.4, 0.41, 0.43]); [0.45, 1.35, 2.2].forEach(function (y) { g.boite(x, y, 0.04, 0.085, 0.022, 0.08, 63, 0.003); g.cylindre(x, y + 0.11, 0.07, 0.032 + (i === 1 ? 0.012 : 0), 0.032 + (i === 1 ? 0.012 : 0), 0.04, 12, 3); });
    }
    x = -0.14; ton(g, [0.75, 0.12, 0.1], m.laque); g.bouger(x, 1.05, 0.115, PI / 2); g.anneau(0, 0, 0, 0.055, 0.008, 18, 7); for (i = 0; i < 3; i++) g.tube([[0, 0, 0], [Math.cos(i * 2.094) * 0.055, 0, Math.sin(i * 2.094) * 0.055]], 0.005, 5); g.revenir(); metal(g, LAITON); g.cylindre(x, 1.0, 0.07, 0.034, 0.034, 0.1, 12, 3); g.tube([[x, 1.05, 0.07], [x, 1.05, 0.118]], 0.009, 7);
    metal(g, LAITON); g.bouger(x + 0.13, 1.6, 0.1, PI / 2); g.cylindre(0, 0, 0, 0.045, 0.045, 0.022, 18, 3); g.revenir(); ton(g, [0.95, 0.95, 0.93], 0); g.bouger(x + 0.13, 1.6, 0.1225, PI / 2); g.cylindre(0, 0, 0, 0.039, 0.039, 0.001, 18, 1); g.revenir(); ton(g, [0.8, 0.1, 0.08], 0); g.bouger(x + 0.13, 1.6, 0.1245, 0, 0, 0.6); g.boite(0, 0.013, 0, 0.004, 0.034, 0.001, 16); g.revenir(); // manomètre
  };
  OBJ.aeration = function (g) {
    ton(g, [0.86, 0.87, 0.87], m.metal); var y = 2.36, i; g.boite(0, y + 0.1, 0.01, 0.46, 0.02, 0.02).boite(0, y - 0.1, 0.01, 0.46, 0.02, 0.02).boite(-0.22, y, 0.01, 0.02, 0.2, 0.02).boite(0.22, y, 0.01, 0.02, 0.2, 0.02); ton(g, [0.1, 0.1, 0.11], 0); g.boite(0, y, 0.003, 0.43, 0.19, 0.004, 16); ton(g, [0.8, 0.81, 0.82], m.metal);
    for (i = 0; i < 7; i++) { g.bouger(0, y - 0.078 + i * 0.026, 0.011, 0.7); g.boite(0, 0, 0, 0.42, 0.003, 0.02); g.revenir(); }
  };
  OBJ.fanions = function (g, C) {
    var i, n = 11, l = 1.8, cs = [[0.9, 0.35, 0.3], [0.98, 0.78, 0.32], [0.35, 0.65, 0.75], [0.55, 0.76, 0.45], [0.85, 0.55, 0.75]]; function pt(t) { return [(t - 0.5) * l, 2.42 - Math.sin(t * PI) * 0.16, 0.03]; }
    var pts = []; for (i = 0; i <= 14; i++) pts.push(pt(i / 14)); ton(g, [0.92, 0.9, 0.84], m.tissu); g.tube(pts, 0.004, 5);
    for (i = 0; i < n; i++) { var a = pt((i + 0.1) / n), b = pt((i + 0.9) / n); ton(g, cs[(i + Math.floor(C.s * 5)) % 5], m.tissu); g.nappe(function (u, v) { var mx = (a[0] + b[0]) / 2, w = 1 - v; return [mx + (u - 0.5) * (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * u * w + (b[1] - a[1]) * 0.5 * v - v * 0.2, 0.034 + Math.sin(v * 2 + i) * 0.006]; }, 4, 4, { double: 1 }); }
  };

  // rosace de marbre incrustée dans le dallage des grands halls (au sol, rayon C.r)
  OBJ.rosace = function (g, C) {
    var r = C.r, i, y = 0.004, sombre = [0.2, 0.22, 0.26], ocre = [0.72, 0.52, 0.3], vert = [0.24, 0.36, 0.32];
    function disque(r0, r1, y1, c, ma) { var n = 48; ton(g, c, ma); for (var q = 0; q < n; q++) { var a = q / n * 2 * PI, b = (q + 1) / n * 2 * PI, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); g.quad(ca * r0, y1, sa * r0, cb * r0, y1, sb * r0, cb * r1, y1, sb * r1, ca * r1, y1, sa * r1, 0, 1, 0); } }
    disque(r * 0.9, r, y, sombre, m.marbre); disque(r * 0.86, r * 0.9, y, LAITON, m.metal_poli); disque(0, r * 0.86, y, [0.93, 0.9, 0.84], m.marbre); disque(r * 0.56, r * 0.6, y + 0.001, ocre, m.marbre);
    function branche(a, lg, la, c1, c2) { // deux moitiés de ton différent : effet de relief des roses des vents
      var ca = Math.cos(a), sa = Math.sin(a), b = la; [1, -1].forEach(function (s) { ton(g, s > 0 ? c1 : c2, m.marbre); var px = ca * lg * 0.3 - sa * s * b, pz = sa * lg * 0.3 + ca * s * b; if (s > 0) g.quad(0, y + 0.002, 0, px, y + 0.002, pz, ca * lg, y + 0.002, sa * lg, ca * lg * 0.5, y + 0.002, sa * lg * 0.5, 0, 1, 0); else g.quad(0, y + 0.002, 0, ca * lg * 0.5, y + 0.002, sa * lg * 0.5, ca * lg, y + 0.002, sa * lg, px, y + 0.002, pz, 0, 1, 0); });
    }
    for (i = 0; i < 4; i++) branche(i * PI / 2 + PI / 4, r * 0.62, r * 0.12, ocre, K.fois(ocre, 0.62)); for (i = 0; i < 4; i++) branche(i * PI / 2, r * 0.84, r * 0.14, vert, sombre);
    disque(0, r * 0.09, y + 0.003, LAITON, m.metal_poli);
  };

  // ---------------------------------------------------------------- pose
  function habiller(X) {
    var N = X.N, O = X.O, D = X.D, A = D.A, OCC = D.OCC, HE = D.HE, W = N.W, n = N.n, bilan = {};
    // tout ce qui est déjà contre un mur ou au sol, pour ne rien recouvrir : [étage, x0, x1, z0, z1, bas, haut]
    var pris = []; function prendre(e, x0, x1, z0, z1, y0, y1) { (pris[e] = pris[e] || []).push([x0, x1, z0, z1, y0, y1]); }
    function point(e, x, z, r, y0, y1) { prendre(e, x - r, x + r, z - r, z + r, y0, y1); }
    N.meubles.forEach(function (M) { var T = M.T; if (M.t === 'tapis') return; prendre(M.e, M.x0, M.x1, M.y0, M.y1, T.mur ? 0.2 : 0, T.mur ? 2.4 : (T.h || 1) + (T.emp ? 0.55 : 0.12)); });
    N.inters.forEach(function (I) { point(I.e, I.x, I.y, 0.1, 1.0, 1.4); });
    N.cameras.forEach(function (C) { point(C.e, C.x, C.y, 0.35, 2.0, 2.75); });
    N.lasers.forEach(function (L) { point(L.e, L.x1, L.y1, 0.15, 0, 1.6); point(L.e, L.x2, L.y2, 0.15, 0, 1.6); });
    N.grappins.forEach(function (G) { point(G.e1, G.x1, G.y1, 0.6, 0, 2); });
    (N.claviers || []).forEach(function (c) { if (c && c.x !== undefined) point(c.e, c.x, c.y, 0.3, 0.8, 1.8); });
    function libre(e, q, along, w, prof, y0, y1) { // q = [x, z] sur la face du mur, along = 1 si le mur suit z
      var x0 = q[0] - (along ? prof : w), x1 = q[0] + (along ? prof : w), z0 = q[1] - (along ? w : prof), z1 = q[1] + (along ? w : prof), L = pris[e] || [];
      for (var i = 0; i < L.length; i++) { var p = L[i]; if (p[0] < x1 && p[1] > x0 && p[2] < z1 && p[3] > z0 && p[4] < y1 && p[5] > y0) return false; }
      return true;
    }
    var NOMS = { a: 'applique', p: 'pilastre', r: 'radiateur', e: 'extincteur', b: 'banniere', w: 'tableau_blanc', l: 'liege', o: 'outils', u: 'tuyaux', v: 'aeration', f: 'fanions', s: 'seche', T: 'tapisserie', d: 'panneau', C: 'cheminee', B: 'biblio', M: 'grand_miroir' };
    // [demi-largeur, bas, haut, pas entre deux, nombre au plus par pièce, posé sur une jointure (1) ou au milieu d'une face (0), suit l'éclairage de la pièce]
    var REGLE = {
      applique: [0.2, 1.55, 2.1, 3, 10, 0, 1], pilastre: [0.24, 0, 2.7, 4, 14, 1, 0], radiateur: [0.56, 0, 0.8, 5, 1, 0, 0], extincteur: [0.16, 0.35, 1.7, 99, 1, 0, 0], banniere: [0.52, 0.9, 2.6, 5, 4, 0, 0], tableau_blanc: [0.9, 0.9, 2.1, 99, 1, 1, 0],
      liege: [0.6, 1.05, 1.95, 99, 1, 0, 0], outils: [0.68, 1.15, 2.1, 99, 1, 1, 0], tuyaux: [0.26, 0, 2.7, 99, 2, 0, 0], aeration: [0.26, 2.2, 2.5, 99, 1, 0, 0], fanions: [0.95, 2.0, 2.6, 99, 1, 1, 0], seche: [0.32, 0.5, 1.9, 99, 1, 0, 0], tapisserie: [1.2, 0.8, 2.45, 99, 2, 1, 0], panneau: [0.68, 1.0, 2.1, 99, 3, 1, 0],
      cheminee: [0.97, 0, 2.5, 99, 1, 1, 0], biblio: [1.0, 0, 2.6, 99, 5, 1, 0], grand_miroir: [0.62, 0.2, 2.45, 99, 2, 0, 0],
    };
    N.pieces.forEach(function (P, k) {
      var q = QUOI[P.type]; if (P.ext) return; if (!q) q = '';
      var S = h2(k + 1, 23), e = P.e, cases = P.cases, i, runs = [];
      // suites de faces de mur pleines, vues de la pièce
      for (var d = 0; d < 4; d++) {
        var long = d === 1 || d === 3, faces = {};
        for (i = 0; i < cases.length; i++) { var id = cases[i] % n, x = id % W, z = (id - x) / W; if (O.pieceEn(N, e, x, z) !== k) continue; if (O.areteCode(N, e, x, z, d) === A.MUR) faces[long ? x * 1000 + z : z * 1000 + x] = 1; }
        Object.keys(faces).map(Number).sort(function (a, b) { return a - b; }).forEach(function (c) { var f = runs[runs.length - 1]; if (f && f.d === d && f.fin + 1 === c) f.fin = c; else runs.push({ d: d, deb: c, fin: c }); });
      }
      function poser(nom) {
        var R = REGLE[nom], nb = 0, places = [], moitie = R[0], creux = nom === 'pilastre' || nom === 'cheminee' || nom === 'biblio' ? 0.5 : 0.3, plus = nom === 'biblio' || nom === 'grand_miroir' ? Math.max(1, Math.min(R[4], Math.round(cases.length / 55))) : R[4];
        runs.forEach(function (r) {
          var lg = r.fin - r.deb + 1, fixe = Math.floor(r.deb / 1000), d = r.d, long = d === 1 || d === 3, dep = r.deb % 1000;
          var pas = R[3], m0 = R[5] ? 1 : 0.5, fin = R[5] ? lg - 1 : lg - 0.5, nbr = Math.floor((fin - m0) / pas) + 1, debut = m0 + (pas < 50 ? Math.floor((fin - m0 - (nbr - 1) * pas) / 2) : 0);
          for (var t = pas < 50 ? debut : m0; t <= fin + 0.01; t += pas < 50 ? pas : 1) {
            if (t - moitie < 0.04 || t + moitie > lg - 0.04) continue;
            var a = dep + t, mur = fixe + (d === 1 || d === 2 ? 1 : 0), p = long ? [mur, a] : [a, mur];
            if (!libre(e, p, long, moitie + 0.04, creux, R[1], R[2])) continue;
            places.push([p, d, h2(p[0] * 1.7 + p[1] * 3.1, k), lg]);
          }
        });
        if (R[3] > 50) places.sort(function (a, b) { return a[2] - b[2]; });
        for (var j = 0; j < places.length && nb < plus; j++) {
          var pl = places[j], p = pl[0], d = pl[1]; if (R[3] > 50 && !libre(e, p, d & 1, moitie + 0.04, creux, R[1], R[2])) continue;
          var g = R[6] ? X.geoLum(k) : X.geoDe(k); g.placer(p[0] - (d === 1 ? 1 : d === 3 ? -1 : 0) * 0, e * HE, p[1], ANGLE[d]); g.emissif(0).matiere(0); g.bis = -1; g.dr = 0;
          OBJ[nom](g, { h: pl[2], s: S, t: P.type, mur: P.T.mur }); g.emissif(0); nb++; bilan[nom] = (bilan[nom] || 0) + 1;
          prendre(e, p[0] - (d & 1 ? 0.15 : moitie), p[0] + (d & 1 ? 0.15 : moitie), p[1] - (d & 1 ? moitie : 0.15), p[1] + (d & 1 ? moitie : 0.15), R[1], R[2]);
        }
      }
      ['C', 'B', 'T', 'M', 'd', 'w', 'l', 'o', 'b', 'p', 'f', 's', 'r', 'e', 'u', 'a', 'v'].forEach(function (c) { if (q.indexOf(c) >= 0) poser(NOMS[c]); });
      // tapis : sous la table, dans un couloir, ou dans le plus grand espace libre
      var dejaTapis = 0, sol = {}; N.meubles.forEach(function (M) { if (M.piece === k && M.t === 'tapis') { dejaTapis++; couvrir(M.x0, M.x1, M.y0, M.y1); } });
      function couvrir(x0, x1, z0, z1) { for (var a = Math.floor(x0 - 0.5); a < x1 + 0.5; a++) for (var b = Math.floor(z0 - 0.5); b < z1 + 0.5; b++) sol[a + ',' + b] = 1; }
      var gt = X.geoDe(k), table = null; N.meubles.forEach(function (M) { if (M.piece === k && /^table_(manger|reunion|ronde)$/.test(M.t)) table = table || M; });
      function dedans(x, z) { return O.pieceEn(N, e, x, z) === k && N.occ[e * n + z * W + x] !== OCC.MUR; }
      function rect(ok, lmin, pmin, lmax, pmax, allonge) { // plus grand rectangle de cases
        var best = null; cases.forEach(function (c) { var id = c % n, x0 = id % W, z0 = (id - x0) / W; for (var lim = 99, hz = 0; hz < 40 && ok(x0, z0 + hz); hz++) { var w = 0; while (w < lim && w < 40 && ok(x0 + w, z0 + hz)) w++; lim = w; if (!w) break; var l = Math.min(Math.max(w, hz + 1), lmax), p = Math.min(Math.min(w, hz + 1), pmax), al = Math.max(w, hz + 1) / Math.min(w, hz + 1); if (l < lmin || p < pmin || (allonge && al < allonge)) continue; var sc = l * p + (w * (hz + 1)) * 0.01; if (!best || sc > best.sc) best = { sc: sc, x: x0 + w / 2, z: z0 + (hz + 1) / 2, w: w, h: hz + 1 }; } }); return best;
      }
      function tapis(x, z, l, p, tourne, couloir) {
        dejaTapis++; couvrir(x - (tourne ? p : l) / 2, x + (tourne ? p : l) / 2, z - (tourne ? l : p) / 2, z + (tourne ? l : p) / 2);
        gt.placer(x, e * HE, z, tourne ? PI / 2 : 0); gt.emissif(0).matiere(0); bilan[couloir ? 'chemin' : 'tapis'] = (bilan[couloir ? 'chemin' : 'tapis'] || 0) + 1;
        if (!couloir) { MOD.meuble(gt, 'tapis', { l: l, p: p, h: 0.012 }, { h: S, s: (S + dejaTapis * 0.37) % 1, t: P.type === 'plateau' ? 'veranda' : P.type, fin: X.fin }); return; }
        var c = TENTURES[Math.floor(S * 4) % 4], nb = Math.max(1, Math.round(l)), i2; ton(gt, c, m.moquette); for (i2 = 0; i2 < nb; i2++) gt.boite(-l / 2 + (i2 + 0.5) * l / nb, 0.006, 0, l / nb, 0.012, p, 4 | 16 | 32 | (i2 === 0 ? 2 : 0) | (i2 === nb - 1 ? 1 : 0));
        ton(gt, [0.82, 0.66, 0.36], m.tissu); for (i2 = -1; i2 <= 1; i2 += 2) { gt.boite(0, 0.0126, i2 * (p / 2 - 0.09), l - 0.18, 0.001, 0.03, 4); gt.boite(i2 * (l / 2 - 0.09), 0.0126, 0, 0.03, 0.001, p - 0.15, 4); gt.boite(0, 0.0126, i2 * (p / 2 - 0.15), l - 0.3, 0.001, 0.01, 4); }
      }
      function pris2(x, z) { return sol[x + ',' + z]; }
      var L0 = function (x, z) { if (sol[x + ',' + z]) return false; return x >= 0 && z >= 0 && x < W && z < N.H && dedans(x, z) && N.occ[e * n + z * W + x] === OCC.LIBRE; };
      SALLES.piece({ N: N, O: O, A: A, HE: HE, k: k, P: P, e: e, S: S, cases: cases, runs: runs, geoDe: X.geoDe, geoLum: X.geoLum, rect: rect, dedans: dedans, bilan: bilan });
      if (q.indexOf('m') >= 0) { var rr = rect(L0, 3, 3, 6, 6); if (rr) { gt.placer(rr.x, e * HE, rr.z, 0); gt.emissif(0).matiere(0); OBJ.rosace(gt, { r: Math.min(Math.min(rr.w, rr.h) / 2 - 0.25, 2.6) }); bilan.rosace = (bilan.rosace || 0) + 1; couvrir(rr.x - 2.4, rr.x + 2.4, rr.z - 2.4, rr.z + 2.4); } }
      if (!dejaTapis) tapisDeBase();
      for (var nt = Math.min(TAPIS[P.type] || 0, Math.round(cases.length / 60)) - dejaTapis; nt > 0; nt--) {
        var gr = cases.length > 250 ? 1.55 : 1, rs = rect(function (x, z) { return L0(x, z); }, 3, 2, gr > 1 ? 8 : 5, gr > 1 ? 5 : 3); if (!rs) break;
        var l2 = Math.min(Math.max(rs.w, rs.h), 4.4 * gr) - 0.5, p2 = Math.min(Math.min(rs.w, rs.h), 3 * gr) - 0.4; if (p2 > l2 * 0.72) p2 = l2 * 0.66; tapis(rs.x, rs.z, l2, p2, rs.h > rs.w);
      }
      function tapisDeBase() {
      if (q.indexOf('t') >= 0 && table) { var tq = table.r & 1; tapis(table.x, table.y, Math.min(table.T.l + 1.5, 5), Math.min(table.T.p + 1.5, 3.4), tq); return; }
      if (q.indexOf('c') >= 0) { var rc = rect(L0, 4, 1, 14, 3, 2); if (rc) { var lo = Math.max(rc.w, rc.h), la = Math.min(rc.w, rc.h); tapis(rc.x, rc.z, Math.min(lo, 14) - 0.5, Math.min(1.5, Math.max(0.75, la - 0.6)), rc.h > rc.w, 1); return; } }
      if (q.indexOf('t') >= 0) { var rt = rect(L0, 2, 2, 5, 3); if (rt) { var l1 = Math.min(Math.max(rt.w, rt.h), 5) - 0.6, p1 = Math.min(Math.min(rt.w, rt.h), 3) - 0.5; tapis(rt.x, rt.z, Math.min(l1, p1 * 1.7), p1, rt.h > rt.w); } }
      }
    });
    return bilan;
  }

  window.CED_HABILLAGE = { habiller: habiller, OBJ: OBJ };
})();
