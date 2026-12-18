/*
 * Casse en Douce : outils communs des modèles, petits objets de décor, plantes, statues et luminaires -> window.CED_MODELES
 *
 * CED_MODELES.meuble(g, cle, T, C) : dessine le meuble dans le repère courant de g (CED_GEO.Geo) :
 *   origine au centre du meuble, au sol ; x = largeur (T.l), z = profondeur (T.p, l'avant vers +z, le mur derrière), y = hauteur.
 *   C : { h (hasard du meuble, 0 à 1), s (hasard de la pièce : mêmes bois et mêmes tissus partout), t (type de pièce), fin (détails) }
 * CED_MODELES.luminaire(g, genre, hasard, descente) : origine au plafond.
 * Les modèles sont rangés dans CED_MODELES.M par meubles-maison.js et meubles-lieux.js ; CED_MODELES.K : les outils.
 *
 * Règles : la hauteur du plateau est celle de T.h (les objets à voler y sont posés) ; rien de décoratif à moins de 15 cm d'un emplacement
 * (T.emp) ; ce qui brille et se vole (bijoux, montres, liasses…) ne sert jamais de décor.
 */
(function () {
  'use strict';
  var m = window.CED_MATIERES.N, PI = Math.PI;

  function h2(h, k) { var v = Math.sin(h * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }
  function de(h, n) { return Math.floor(h2(h, 1.7) * n) % n; }
  function choix(l, h, k) { return l[Math.floor(h2(h, k || 0) * l.length) % l.length]; }
  function ton(g, c, ma) { g.couleur(c[0], c[1], c[2]); if (ma !== undefined) g.matiere(ma); return g; }
  function fois(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }

  // --- teintes ---
  var BOIS = { chene: [0.68, 0.51, 0.33], noyer: [0.47, 0.32, 0.22], acajou: [0.52, 0.28, 0.19], merisier: [0.62, 0.39, 0.24], pin: [0.8, 0.64, 0.43], wenge: [0.29, 0.21, 0.17], vieux: [0.5, 0.39, 0.29], brut: [0.74, 0.6, 0.42] };
  var ESSENCES = [BOIS.chene, BOIS.noyer, BOIS.merisier, BOIS.acajou, BOIS.noyer, BOIS.chene];
  var TISSUS = [[0.6, 0.27, 0.24], [0.27, 0.39, 0.52], [0.36, 0.48, 0.38], [0.68, 0.61, 0.48], [0.46, 0.38, 0.5], [0.6, 0.6, 0.6], [0.76, 0.53, 0.28], [0.3, 0.46, 0.48]];
  var CUIRS = [[0.46, 0.25, 0.16], [0.24, 0.17, 0.14], [0.24, 0.34, 0.27], [0.5, 0.18, 0.17]];
  var LAITON = [0.86, 0.7, 0.38], CHROME = [0.86, 0.88, 0.9], NOIR = [0.12, 0.12, 0.13], BLANC = [0.93, 0.92, 0.89], BRONZE = [0.5, 0.38, 0.24], INOX = [0.78, 0.8, 0.82], FER = [0.32, 0.33, 0.36];
  var PRO = { bureau_conseiller: 1, plateau: 1, guichets: 1, salle_reunion: 1, archives: 1, securite: 1, hall_banque: 1, salle_comptage: 1, repos: 1, bureau_direction: 0, vestiaire: 1, atelier_restauration: 1, salle_coffres: 1, coffres_clients: 1, sas: 1 };
  var BRUT = { cave: 1, garage: 1, atelier: 1, local_tech: 1, buanderie: 1, cabanon: 1, grenier: 1, reserve: 1, salle_machines: 1, cale: 1, arriere_boutique: 1 };
  var MARIN = { salon_yacht: 1, cabine: 1, suite_yacht: 1, passerelle: 1, coursive: 1, salle_manger_yacht: 1, cuisine_bord: 1, pont: 1 };
  var MODERNE = { suite: 1, grand_salon: 1, galerie_privee: 1, veranda: 1, salle_sport: 1, boutique_musee: 1, cafeteria: 1 };
  function genre(C) { return PRO[C.t] ? 'pro' : BRUT[C.t] ? 'brut' : MARIN[C.t] ? 'marin' : MODERNE[C.t] ? 'moderne' : 'classique'; }
  // bois de la pièce : le même pour tous ses meubles
  function bois(g, C, k) {
    var ge = genre(C), c = ge === 'marin' ? BOIS.acajou : ge === 'brut' ? [BOIS.pin, BOIS.vieux, BOIS.brut][de(C.s, 3)] : ge === 'moderne' ? [BOIS.noyer, BOIS.chene, BOIS.wenge][de(C.s, 3)] : ge === 'pro' ? [BOIS.chene, BOIS.noyer, [0.78, 0.7, 0.58]][de(C.s, 3)] : ESSENCES[de(C.s, ESSENCES.length)];
    k = k || 1; g.couleur(c[0] * k, c[1] * k, c[2] * k).matiere(m.bois); return c;
  }
  function tissu(g, C, k, ma) { var c = TISSUS[Math.floor(h2(C.s, 5 + (k || 0)) * TISSUS.length)]; ton(g, c, ma === undefined ? m.tissu : ma); return c; }
  function metal(g, c, ma) { return ton(g, c, ma === undefined ? m.metal_poli : ma); }

  // --- quincaillerie ---
  function bouton(g, x, y, z, r) { r = r || 0.013; g.bouger(x, y, z, PI / 2); g.tour(0, 0, 0, [[r * 0.9, 0], [r * 0.45, r * 0.3], [r * 0.45, r * 0.9], [r, r * 1.3], [r * 0.9, r * 1.9], [0, r * 2.2]], 9); g.revenir(); }
  function barre(g, x, y, z, l, vertical, r) {
    r = r || 0.0055; var d = l / 2, s = 0.028;
    if (vertical) { g.tube([[x, y - d, z + s], [x, y + d, z + s]], r, 7); g.tube([[x, y - d * 0.78, z], [x, y - d * 0.78, z + s]], r * 0.9, 6, { bouts: false }); g.tube([[x, y + d * 0.78, z], [x, y + d * 0.78, z + s]], r * 0.9, 6, { bouts: false }); }
    else { g.tube([[x - d, y, z + s], [x + d, y, z + s]], r, 7); g.tube([[x - d * 0.78, y, z], [x - d * 0.78, y, z + s]], r * 0.9, 6, { bouts: false }); g.tube([[x + d * 0.78, y, z], [x + d * 0.78, y, z + s]], r * 0.9, 6, { bouts: false }); }
  }
  function tombante(g, x, y, z, l) { var d = l / 2; g.boite(x, y + 0.008, z + 0.002, l + 0.03, 0.022, 0.005); g.tube([[x - d, y + 0.008, z + 0.006], [x - d, y - 0.012, z + 0.014], [x - d * 0.6, y - 0.024, z + 0.017], [x + d * 0.6, y - 0.024, z + 0.017], [x + d, y - 0.012, z + 0.014], [x + d, y + 0.008, z + 0.006]], 0.0045, 6); }
  function coquille(g, x, y, z, l) { g.nappe(function (u, v) { var a = v * PI * 0.5, e = Math.sin(u * PI); return [x + (u - 0.5) * l, y + 0.014 - Math.sin(a) * 0.03, z + 0.002 + (1 - Math.cos(a)) * 0.0 + Math.sin(a * 2 > PI ? PI - a : a) * 0.022 * Math.pow(e, 0.35)]; }, 6, 4, { double: 1 }); }
  function serrure(g, x, y, z, r) { r = r || 0.012; g.bouger(x, y, z, PI / 2); g.cylindre(0, 0, 0, r, r * 0.9, 0.004, 10); g.revenir(); ton(g, [0.04, 0.04, 0.04], 0); g.boite(x, y - r * 0.1, z + 0.0045, r * 0.28, r * 0.9, 0.001, 16); }
  function poignee(g, ge, x, y, z, l, vertical) {
    if (ge === 'bouton') { metal(g, LAITON); bouton(g, x, y, z); } else if (ge === 'blanc') { ton(g, BLANC, m.laque); bouton(g, x, y, z, 0.015); }
    else if (ge === 'tombante' && !vertical) { metal(g, BRONZE); tombante(g, x, y, z, Math.min(0.09, l)); } else if (ge === 'coquille' && !vertical) { metal(g, BRONZE); coquille(g, x, y, z, 0.085); }
    else if (ge === 'noir') { ton(g, NOIR, m.metal); barre(g, x, y, z, l, vertical); } else { metal(g, CHROME); barre(g, x, y, z, l, vertical); }
  }
  var POIGNEES = { classique: ['bouton', 'tombante', 'coquille', 'bouton'], pro: ['barre', 'barre', 'noir'], brut: ['noir', 'coquille'], marin: ['barre'], moderne: ['noir', 'barre'] };
  function poigneeDe(C) { return choix(POIGNEES[genre(C)], C.s, 9); }

  // Façade (porte, tiroir) posée sur un plan face à +z : 'plat', 'cadre' (montants et fond en retrait) ou 'moulure' (fond bombé).
  function panneau(g, cx, cy, l, h, z, style, ep) {
    ep = ep || 0.018;
    if (style === 'plat' || l < 0.12 || h < 0.1 || !g.fin) { g.boite(cx, cy, z + ep / 2, l, h, ep); return z + ep; }
    var t = Math.min(0.062, l * 0.2, h * 0.24), x, li = l - t * 2, hi = h - t * 2;
    for (x = -1; x <= 1; x += 2) g.boite(cx + x * (l - t) / 2, cy, z + ep / 2, t, h, ep, 63, 0.003);
    for (x = -1; x <= 1; x += 2) g.boite(cx, cy + x * (h - t) / 2, z + ep / 2, li, t, ep, 63, 0.003);
    var zf = z + ep * 0.35;
    if (style === 'moulure' && li > 0.08 && hi > 0.08) {
      var r = Math.min(0.035, li * 0.2, hi * 0.2), zb = z + ep * 0.95, a = li / 2, b = hi / 2, a2 = a - r, b2 = b - r, e = (zb - zf), k = Math.hypot(r, e), ny = r / k, nn = e / k;
      g.quad(cx - a, cy - b, zf, cx + a, cy - b, zf, cx + a2, cy - b2, zb, cx - a2, cy - b2, zb, 0, -nn, ny); g.quad(cx + a, cy + b, zf, cx - a, cy + b, zf, cx - a2, cy + b2, zb, cx + a2, cy + b2, zb, 0, nn, ny);
      g.quad(cx + a, cy - b, zf, cx + a, cy + b, zf, cx + a2, cy + b2, zb, cx + a2, cy - b2, zb, nn, 0, ny); g.quad(cx - a, cy + b, zf, cx - a, cy - b, zf, cx - a2, cy - b2, zb, cx - a2, cy + b2, zb, -nn, 0, ny);
      g.boite(cx, cy, zb - 0.002, a2 * 2, b2 * 2, 0.004, 16);
    } else g.boite(cx, cy, zf - 0.002, li, hi, 0.004, 16);
    return z + ep;
  }
  // Tiroirs et portes d'un meuble, dans le rectangle x0..x1, y0..y1 du plan z.
  function tiroirs(g, x0, x1, y0, y1, z, n, o) {
    var c = [g.r, g.v, g.b], ma = g.ma, hs = o.hauteurs, tot = 0, i, j, y = y1, col = o.col || 1;
    if (hs) hs.forEach(function (q) { tot += q; }); else tot = n;
    for (i = 0; i < n; i++) {
      var ht = (y1 - y0) * (hs ? hs[i] : 1) / tot, lt = (x1 - x0) / col; y -= ht;
      for (j = 0; j < col; j++) {
        ton(g, c, ma); var cx = x0 + lt * (j + 0.5), za = panneau(g, cx, y + ht / 2, lt - 0.008, ht - 0.008, z, o.style);
        if (o.poignee) { if (lt > 0.75 && o.poignee !== 'barre' && o.poignee !== 'noir') { poignee(g, o.poignee, cx - lt * 0.28, y + ht / 2, za, 0.1); poignee(g, o.poignee, cx + lt * 0.28, y + ht / 2, za, 0.1); } else poignee(g, o.poignee, cx, y + ht / 2 + (o.haut || 0), za, Math.min(0.16, lt * 0.35)); }
      }
    }
    ton(g, c, ma);
  }
  function portes(g, x0, x1, y0, y1, z, n, o) {
    var c = [g.r, g.v, g.b], ma = g.ma, lt = (x1 - x0) / n, i;
    for (i = 0; i < n; i++) {
      ton(g, c, ma); var cx = x0 + lt * (i + 0.5), za = panneau(g, cx, (y0 + y1) / 2, lt - 0.007, y1 - y0 - 0.007, z, o.style), cote = n === 1 ? 1 : i % 2 ? -1 : 1;
      if (o.poignee) poignee(g, o.poignee, cx + cote * (lt / 2 - 0.045), o.yp || (y0 + y1) / 2 + (y1 - y0) * 0.12, za, 0.14, 1);
    }
    ton(g, c, ma);
  }
  // --- pieds ---
  function pied(g, x, z, h, ge, r) {
    if (ge === 'fuseau') g.tour(x, 0, z, [[r * 0.5, 0], [r * 0.55, 0.01], [r, h]], 9);
    else if (ge === 'tourne') { var H = h, p = [[r * 0.5, 0], [r * 0.72, 0.02], [r * 0.5, 0.05], [r * 0.6, H * 0.14], [r * 0.92, H * 0.42], [r * 0.95, H * 0.55], [r * 0.62, H * 0.68], [r * 0.95, H * 0.71], [r * 0.62, H * 0.745], [r * 0.7, H * 0.78]]; g.tour(x, 0, z, p, 10); g.boite(x, H * 0.89, z, r * 1.9, H * 0.22, r * 1.9); }
    else if (ge === 'boule') { g.tour(x, 0, z, [[r * 0.5, 0], [r, h * 0.35], [r * 1.02, h * 0.55], [r * 0.6, h * 0.86], [r * 0.8, h]], 10); }
    else if (ge === 'metal') g.boite(x, h / 2, z, r * 1.4, h, r * 1.4, 63, 0.003);
    else if (ge === 'galbe') { var sx = x < 0 ? -1 : 1, sz = z < 0 ? -1 : 1; g.tube([[x + sx * 0.035, 0.005, z + sz * 0.035], [x + sx * 0.022, 0.02, z + sz * 0.022], [x - sx * 0.004, h * 0.25, z - sz * 0.004], [x, h * 0.6, z], [x + sx * 0.014, h * 0.86, z + sz * 0.014], [x, h, z]], [r * 0.95, r * 0.75, r * 0.5, r * 0.8, r * 1.15, r * 1.15], 8); }
    else g.boite(x, h / 2, z, r * 2, h, r * 2, 63, 0.004);
  }
  function piedsDe(g, l, p, h, ge, r, rentre) { var x = l / 2 - (rentre === undefined ? 0.05 : rentre), z = p / 2 - (rentre === undefined ? 0.05 : rentre); pied(g, -x, -z, h, ge, r); pied(g, x, -z, h, ge, r); pied(g, -x, z, h, ge, r); pied(g, x, z, h, ge, r); }
  // Plateau : arrondi, avec une petite doucine dessous ; y : dessus.
  function plateau(g, l, p, y, ep, dz) {
    dz = dz || 0;
    g.boite(0, y - ep / 2, dz, l, ep, p, 63, Math.min(0.008, ep * 0.35));
    if (g.fin && l > 0.4) g.boite(0, y - ep - 0.006, dz, l - 0.024, 0.012, p - 0.024, 1 | 2 | 8 | 16 | 32);
  }
  function corniche(g, l, p, y, e) {
    // trois moulures qui débordent de plus en plus (devant et côtés)
    e = e || 1;
    g.boite(0, y + 0.012 * e, 0, l + 0.02 * e, 0.024 * e, p + 0.02 * e, 63, 0.004); g.boite(0, y + 0.036 * e, 0, l + 0.05 * e, 0.026 * e, p + 0.05 * e, 63, 0.01 * e); g.boite(0, y + 0.06 * e, 0, l + 0.085 * e, 0.024 * e, p + 0.085 * e, 63, 0.005);
  }
  // Caisse d'un meuble : flancs et dos pleins, de y0 à y1.
  function caisse(g, l, p, y0, y1, dz) { g.boite(0, (y0 + y1) / 2, dz || 0, l, y1 - y0, p, 63, 0.004); }

  // --- petits objets de décor (posés en x, y, z) ---
  function abat(g, x, y, z, r0, r1, h, em, c, n) {
    c = c || [1, 0.88, 0.66]; ton(g, c, 200); g.emissif(em === undefined ? 0.42 : em);
    g.tour(x, y, z, [[r0, 0], [r1, h]], n || 14); g.tour(x, y, z, [[r1 * 0.985, h], [r0 * 0.985, 0]], n || 14); g.emissif(0);
    metal(g, LAITON); if (g.fin) { g.anneau(x, y, z, r0, 0.0035, 14, 4); g.anneau(x, y + h, z, r1, 0.003, 14, 4); }
  }
  function lampe(g, x, y, z, e, ge, C) {
    if (ge === 'banquier') {
      metal(g, LAITON); g.tour(x, y, z, [[0.085 * e, 0], [0.085 * e, 0.012 * e], [0.05 * e, 0.024 * e], [0.012 * e, 0.034 * e], [0.011 * e, 0.3 * e]], 14); g.tube([[x, y + 0.3 * e, z], [x, y + 0.345 * e, z + 0.01 * e], [x, y + 0.35 * e, z + 0.05 * e]], 0.006 * e, 6);
      ton(g, [0.12, 0.5, 0.28], m.laque).emissif(0.12); g.nappe(function (u, v) { var a = (v - 0.5) * PI * 0.95; return [x + (0.5 - u) * 0.26 * e, y + (0.305 + Math.cos(a) * 0.052) * e, z + (0.05 + Math.sin(a) * 0.062) * e]; }, 1, 8, { double: 1, ep: 0.001 });
      ton(g, [1, 0.9, 0.66], 200).emissif(0.8); g.tube([[x - 0.1 * e, y + 0.318 * e, z + 0.05 * e], [x + 0.1 * e, y + 0.318 * e, z + 0.05 * e]], 0.012 * e, 6); g.emissif(0); return;
    }
    if (ge === 'articulee') {
      var c = choix([[0.75, 0.2, 0.16], [0.16, 0.16, 0.17], [0.2, 0.42, 0.55], [0.88, 0.87, 0.83]], C.s, 21);
      ton(g, c, m.laque); g.cylindre(x, y, z, 0.075 * e, 0.07 * e, 0.018 * e, 14); metal(g, CHROME); g.tube([[x, y + 0.018 * e, z], [x - 0.07 * e, y + 0.2 * e, z - 0.02 * e]], 0.006 * e, 6); g.tube([[x - 0.07 * e, y + 0.2 * e, z - 0.02 * e], [x + 0.08 * e, y + 0.38 * e, z + 0.03 * e]], 0.006 * e, 6); g.boule(x - 0.07 * e, y + 0.2 * e, z - 0.02 * e, 0.012 * e);
      ton(g, c, m.laque); g.bouger(x + 0.09 * e, y + 0.39 * e, z + 0.035 * e, 0.35, 0, 0.75); g.tour(0, -0.11 * e, 0, [[0.07 * e, 0], [0.05 * e, 0.06 * e], [0.022 * e, 0.09 * e], [0.02 * e, 0.12 * e], [0, 0.125 * e]], 12); g.tour(0, -0.11 * e, 0, [[0.048 * e, 0.06 * e], [0.068 * e, 0]], 12); ton(g, [1, 0.9, 0.7], 200).emissif(0.8); g.boule(0, -0.075 * e, 0, 0.028 * e); g.emissif(0); g.revenir(); return;
    }
    if (ge === 'boule') { metal(g, LAITON); g.cylindre(x, y, z, 0.055 * e, 0.05 * e, 0.014 * e, 12); ton(g, [1, 0.93, 0.8], 200).emissif(0.55); g.boule(x, y + 0.1 * e, z, 0.088 * e, 0.088 * e, 0.088 * e, 10, 7); g.emissif(0); return; }
    // pied tourné et abat-jour
    var v = de(C.s + 0.31, 3), cc = [[0.28, 0.42, 0.5], [0.86, 0.83, 0.76], [0.62, 0.35, 0.28]][v];
    if (v === 1) ton(g, cc, m.laque); else ton(g, cc, v ? m.laque : m.laque);
    g.tour(x, y, z, [[0.05 * e, 0], [0.052 * e, 0.012 * e], [0.034 * e, 0.022 * e], [0.05 * e, 0.06 * e], [0.056 * e, 0.095 * e], [0.04 * e, 0.14 * e], [0.016 * e, 0.17 * e], [0.014 * e, 0.185 * e]], 14);
    metal(g, LAITON); g.cylindre(x, y + 0.18 * e, z, 0.007 * e, 0.007 * e, 0.05 * e, 6, 0); abat(g, x, y + 0.21 * e, z, 0.12 * e, 0.075 * e, 0.15 * e, 0.4);
  }
  function livre(g, x, y, z, l, p, ep, a, c) { g.bouger(x, y, z, 0, a); ton(g, c, m.cuir); g.boite(0, ep / 2, 0, l, ep, p, 63, 0.002); ton(g, [0.92, 0.88, 0.78], m.papier); g.boite(0.006, ep / 2, 0, l - 0.004, ep - 0.008, p - 0.012, 1 | 16 | 32); g.revenir(); }
  var COUV = [[0.5, 0.16, 0.14], [0.17, 0.28, 0.42], [0.2, 0.36, 0.26], [0.62, 0.48, 0.22], [0.36, 0.22, 0.36], [0.24, 0.24, 0.26], [0.7, 0.62, 0.5], [0.5, 0.3, 0.18]];
  function pileLivres(g, x, y, z, n, h) { for (var i = 0; i < n; i++) { var e = 0.022 + h2(h, i) * 0.02; livre(g, x, y, z, 0.15 + h2(h, i + 9) * 0.04, 0.21, e, (h2(h, i + 4) - 0.5) * 0.5, choix(COUV, h, i + 2)); y += e; } return y; }
  // Rangée de livres debout : dos peints au fond, quelques livres en relief devant.
  function rangee(g, x0, x1, y, zf, prof, h, hz) {
    var l = x1 - x0, i, x;
    if (l < 0.06) return;
    g.image('livres' + Math.floor(h2(hz, 3) * 6), (x0 + x1) / 2, y + h / 2, zf - 0.012, l, h);
    if (!g.fin) return;
    var n = Math.min(5, Math.round(l / 0.14));
    for (i = 0; i < n; i++) { x = x0 + 0.03 + h2(hz, i * 5 + 1) * (l - 0.06); var e = 0.022 + h2(hz, i * 3 + 2) * 0.02, hh = h * (0.62 + h2(hz, i * 7) * 0.2); ton(g, choix(COUV, hz, i + 11), m.cuir); g.boite(x, y + hh / 2, zf - prof * 0.3, e, hh, prof * 0.6, 63, 0.003); metal(g, LAITON); g.boite(x, y + hh * 0.8, zf + 0.0005, e * 0.8, 0.004, 0.001, 16); g.boite(x, y + hh * 0.2, zf + 0.0005, e * 0.8, 0.004, 0.001, 16); }
  }
  function ecranPC(g, x, y, z, l, h, nom, em, a) {
    g.bouger(x, y, z, 0, a || 0); ton(g, NOIR, m.plastique); g.boite(0, 0.1 + h / 2, 0, l, h, 0.022, 63, 0.005); g.boite(0, 0.1 + h / 2, -0.018, l * 0.5, h * 0.55, 0.02); g.boite(0, 0.07, -0.02, 0.045, 0.14, 0.014); g.cylindre(0, 0, -0.01, 0.11, 0.108, 0.009, 16);
    g.image(nom, 0, 0.1 + h / 2 + 0.004, 0.0118, l - 0.018, h - 0.026, { mat: 102, em: em }); g.revenir();
  }
  function clavier(g, x, y, z, a) { g.bouger(x, y, z, 0.04, a || 0); ton(g, [0.16, 0.16, 0.17], m.plastique); g.boite(0, 0.009, 0, 0.36, 0.016, 0.125, 63, 0.004); g.image('clavier', 0, 0.0176, 0, 0.35, 0.115, { plat: 1 }); g.revenir(); }
  function souris(g, x, y, z) { ton(g, [0.15, 0.15, 0.16], m.plastique); g.coussin(x, y + 0.013, z, 0.055, 0.028, 0.095, 0.7, 10); }
  function tasse(g, x, y, z, c, e) { e = e || 1; ton(g, c, m.laque); g.tour(x, y, z, [[0.024 * e, 0], [0.034 * e, 0.012 * e], [0.037 * e, 0.075 * e], [0.033 * e, 0.075 * e], [0.031 * e, 0.06 * e], [0, 0.058 * e]], 12); g.anneau(x + 0.044 * e, y + 0.042 * e, z, 0.02 * e, 0.0045 * e, 10, 5, 'z'); ton(g, [0.22, 0.12, 0.07], 0); g.cylindre(x, y + 0.058 * e, z, 0.031 * e, 0.031 * e, 0.003 * e, 10); }
  function potCrayons(g, x, y, z, C) { ton(g, choix([[0.2, 0.2, 0.22], [0.75, 0.6, 0.42], [0.3, 0.45, 0.55]], C.s, 33), m.laque); g.tour(x, y, z, [[0.036, 0], [0.038, 0.1], [0.033, 0.1], [0.033, 0.02]], 12); for (var i = 0; i < 5; i++) { var a = i * 1.3 + C.h * 6; ton(g, choix([[0.85, 0.65, 0.15], [0.2, 0.35, 0.65], [0.7, 0.18, 0.16], [0.15, 0.15, 0.16], [0.2, 0.5, 0.3]], C.h, i), 0); g.tube([[x, y + 0.015, z], [x + Math.cos(a) * 0.035, y + 0.15 + h2(C.h, i) * 0.03, z + Math.sin(a) * 0.035]], 0.0038, 5); } }
  function papiers(g, x, y, z, e, a) { g.bouger(x, y + 0.0015, z, 0, a || 0); g.image('papiers', 0, 0, 0, 0.32 * e, 0.32 * e, { plat: 1, mat: 101 }); g.revenir(); }
  function dossiers(g, x, y, z, n, h) { for (var i = 0; i < n; i++) { g.bouger(x, y + i * 0.017, z, 0, (h2(h, i) - 0.5) * 0.25); ton(g, choix([[0.75, 0.6, 0.35], [0.35, 0.5, 0.62], [0.7, 0.35, 0.28], [0.45, 0.58, 0.42], [0.85, 0.82, 0.75]], h, i + 3), m.carton); g.boite(0, 0.008, 0, 0.24, 0.015, 0.32, 63, 0.002); g.revenir(); } }
  function telephone(g, x, y, z, a) { g.bouger(x, y, z, 0, a || 0); ton(g, [0.13, 0.13, 0.14], m.plastique); g.profil([[-0.1, 0], [0.1, 0], [0.1, 0.02], [-0.1, 0.06]], 0, 0, 0, 0.17, 'x'); g.tube([[-0.06, 0.055, 0.08], [-0.06, 0.07, 0.05], [-0.06, 0.088, -0.05], [-0.06, 0.075, -0.085]], [0.02, 0.015, 0.015, 0.02], 7); g.bouger(0.025, 0.044, 0.005, -0.2); g.image('tele', 0, 0, 0, 0.1, 0.13, { plat: 1 }); g.revenir(); g.revenir(); }
  function fruits(g, x, y, z, e, h) {
    ton(g, choix([[0.85, 0.83, 0.78], [0.3, 0.42, 0.5], [0.55, 0.38, 0.25]], h, 1), m.laque); g.tour(x, y, z, [[0.07 * e, 0], [0.06 * e, 0.012 * e], [0.1 * e, 0.03 * e], [0.165 * e, 0.085 * e], [0.158 * e, 0.087 * e], [0.09 * e, 0.04 * e], [0, 0.03 * e]], 18);
    var F = [[0.75, 0.16, 0.13], [0.86, 0.5, 0.12], [0.5, 0.62, 0.16], [0.88, 0.74, 0.2], [0.72, 0.2, 0.15]];
    for (var i = 0; i < 6; i++) { var a = i * 1.257, r = i === 5 ? 0 : 0.085 * e; ton(g, F[i % 5], m.plastique); g.boule(x + Math.cos(a) * r, y + (i === 5 ? 0.125 : 0.085) * e, z + Math.sin(a) * r, 0.042 * e, 0.039 * e, 0.042 * e, 8, 6); ton(g, [0.3, 0.2, 0.1], 0); g.cylindre(x + Math.cos(a) * r, y + (i === 5 ? 0.16 : 0.12) * e, z + Math.sin(a) * r, 0.002 * e, 0.0015 * e, 0.014 * e, 4, 0); }
  }
  function bouteille(g, x, y, z, e, c, et, ge) {
    ton(g, c, m.laque);
    var p = ge === 'carafe' ? [[0.045, 0], [0.055, 0.02], [0.052, 0.1], [0.018, 0.17], [0.016, 0.22], [0.024, 0.24]] : ge === 'carree' ? [[0.036, 0], [0.038, 0.006], [0.038, 0.15], [0.012, 0.18], [0.012, 0.23], [0.015, 0.23], [0.015, 0.25], [0, 0.25]] : [[0.036, 0], [0.038, 0.006], [0.038, 0.18], [0.03, 0.205], [0.0145, 0.235], [0.0135, 0.29], [0.016, 0.292], [0.016, 0.305], [0, 0.305]];
    g.tour(x, y, z, p.map(function (q) { return [q[0] * e, q[1] * e]; }), ge === 'carree' ? 8 : 10);
    if (et) { ton(g, et, m.papier); g.tour(x, y, z, [[0.0388 * e, 0.05 * e], [0.0388 * e, 0.13 * e]], 10); }
  }
  function verre(g, x, y, z, e, pieds) { var v = g.verre; ton(g, [0.8, 0.9, 0.95], 0); g.verre = true; if (pieds) { g.tour(x, y, z, [[0.032 * e, 0], [0.004 * e, 0.008 * e], [0.0035 * e, 0.075 * e], [0.028 * e, 0.095 * e], [0.036 * e, 0.13 * e], [0.03 * e, 0.175 * e]], 10); } else g.tour(x, y, z, [[0, 0.002], [0.028 * e, 0], [0.034 * e, 0.1 * e]], 10); g.verre = v; }
  function assiette(g, x, y, z, r, c) { ton(g, c || [0.94, 0.93, 0.9], m.laque); g.tour(x, y, z, [[r * 0.55, 0], [r * 0.6, 0.004], [r, 0.018], [r * 0.98, 0.021], [r * 0.62, 0.008], [0, 0.007]], 16); }
  function cadrePhoto(g, x, y, z, nom, l, h, a, c) { g.bouger(x, y, z, -0.16, a || 0); ton(g, c || [0.75, 0.62, 0.38], m.metal_poli); var e = 0.014; g.boite(0, h / 2, -0.004, l, h, 0.008); g.boite(0, e / 2, 0.003, l, e, 0.01).boite(0, h - e / 2, 0.003, l, e, 0.01).boite(-l / 2 + e / 2, h / 2, 0.003, e, h, 0.01).boite(l / 2 - e / 2, h / 2, 0.003, e, h, 0.01); g.image(nom, 0, h / 2, 0.0012, l - e * 2, h - e * 2, { mat: 103 }); g.revenir(); g.bouger(x, y, z, 0.35, a || 0); ton(g, NOIR, 0); g.boite(0, h * 0.35, -0.04, 0.02, h * 0.7, 0.004); g.revenir(); }
  function bougie(g, x, y, z, e, c) { metal(g, LAITON); g.tour(x, y, z, [[0.04 * e, 0], [0.038 * e, 0.01 * e], [0.01 * e, 0.025 * e], [0.009 * e, 0.12 * e], [0.02 * e, 0.135 * e], [0.02 * e, 0.15 * e]], 10); ton(g, c || [0.93, 0.9, 0.8], m.plastique); g.cylindre(x, y + 0.15 * e, z, 0.011 * e, 0.01 * e, 0.16 * e, 8); ton(g, [0.15, 0.12, 0.1], 0); g.cylindre(x, y + 0.31 * e, z, 0.0015 * e, 0.001 * e, 0.012 * e, 4); }
  function coussinDeco(g, x, y, z, t, c, rx, ry, ma) { g.bouger(x, y, z, rx || 0, ry || 0); ton(g, c, ma === undefined ? m.velours : ma); g.coussin(0, t / 2, 0, t, t * 0.94, 0.15, 0.42, 14); g.revenir(); }
  // Carton d'emballage : ruban adhésif, rabats, marques imprimées.
  function carton(g, x, y, z, l, h, p, a, o) {
    o = o || {}; g.bouger(x, y, z, 0, a || 0); var k = o.k || 1, c = [0.72 * k, 0.56 * k, 0.38 * k]; ton(g, c, m.carton);
    if (o.ouvert) {
      g.boite(0, h / 2, 0, l, h, p, 1 | 2 | 16 | 32); g.boite(0, 0.01, 0, l - 0.01, 0.01, p - 0.01, 4);
      ton(g, fois(c, 0.7), m.carton); g.quad(-l / 2 + 0.004, h, p / 2 - 0.004, l / 2 - 0.004, h, p / 2 - 0.004, l / 2 - 0.004, 0, p / 2 - 0.004, -l / 2 + 0.004, 0, p / 2 - 0.004, 0, 0, -1); g.quad(l / 2 - 0.004, h, -p / 2 + 0.004, -l / 2 + 0.004, h, -p / 2 + 0.004, -l / 2 + 0.004, 0, -p / 2 + 0.004, l / 2 - 0.004, 0, -p / 2 + 0.004, 0, 0, 1); g.quad(-l / 2 + 0.004, 0, -p / 2, -l / 2 + 0.004, 0, p / 2, -l / 2 + 0.004, h, p / 2, -l / 2 + 0.004, h, -p / 2, 1, 0, 0); g.quad(l / 2 - 0.004, 0, p / 2, l / 2 - 0.004, 0, -p / 2, l / 2 - 0.004, h, -p / 2, l / 2 - 0.004, h, p / 2, -1, 0, 0);
      ton(g, c, m.carton); var r = p * 0.48; g.bouger(0, h, p / 2, 0.9); g.boite(0, 0, r / 2, l, 0.005, r, 63, 0); g.revenir(); g.bouger(0, h, -p / 2, -0.7); g.boite(0, 0, -r / 2, l, 0.005, r, 63, 0); g.revenir(); g.bouger(l / 2, h, 0, 0, 0, -0.5); g.boite(r * 0.4, 0, 0, r * 0.8, 0.005, p, 63, 0); g.revenir(); g.bouger(-l / 2, h, 0, 0, 0, 0.8); g.boite(-r * 0.4, 0, 0, r * 0.8, 0.005, p, 63, 0); g.revenir();
      ton(g, [0.9, 0.9, 0.88], m.papier); g.coussin(0, h * 0.7, 0, l * 0.9, h * 0.3, p * 0.9, 0.5, 8);
    } else {
      g.boite(0, h / 2, 0, l, h, p, 63, 0.006); ton(g, [0.82, 0.72, 0.52], m.plastique); g.boite(0, h + 0.0012, 0, l + 0.001, 0.0012, 0.05, 4); g.boite(l / 2 + 0.0012, h - 0.05, 0, 0.0012, 0.1, 0.05, 1); g.boite(-l / 2 - 0.0012, h - 0.05, 0, 0.0012, 0.1, 0.05, 2);
      ton(g, fois(c, 0.55), 0); g.boite(0, h + 0.0005, 0, l, 0.0008, 0.004, 4);
      if (o.fragile) g.image('caisse_fragile', l * 0.22, h * 0.45, p / 2 + 0.0015, Math.min(l, h) * 0.5, Math.min(l, h) * 0.5, { mat: 101 });
      if (o.etiquette !== false) { ton(g, [0.94, 0.94, 0.92], m.papier); g.boite(-l * 0.2, h * 0.6, p / 2 + 0.001, l * 0.3, h * 0.24, 0.001, 16); ton(g, [0.2, 0.2, 0.22], 0); for (var i = 0; i < 4; i++) g.boite(-l * 0.2, h * (0.67 - i * 0.04), p / 2 + 0.002, l * (0.24 - (i % 2) * 0.06), h * 0.012, 0.0005, 16); }
    }
    g.revenir();
  }
  function boiteArchive(g, x, y, z, l, h, p, c) { ton(g, c, m.carton); g.boite(x, y + h / 2, z, l, h, p, 63, 0.003); ton(g, [0.93, 0.92, 0.88], m.papier); g.boite(x, y + h * 0.66, z + p / 2 + 0.001, l * 0.6, h * 0.22, 0.001, 16); ton(g, [0.1, 0.1, 0.1], 0); g.bouger(x, y + h * 0.28, z + p / 2 + 0.001, PI / 2); g.cylindre(0, 0, 0, 0.014, 0.014, 0.001, 10); g.revenir(); }
  function potPeinture(g, x, y, z, e, c) { metal(g, INOX); g.cylindre(x, y, z, 0.08 * e, 0.08 * e, 0.16 * e, 14); ton(g, c, m.papier); g.tour(x, y, z, [[0.0808 * e, 0.025 * e], [0.0808 * e, 0.13 * e]], 14); metal(g, CHROME); g.anneau(x, y + 0.16 * e, z, 0.072 * e, 0.005 * e, 14, 4); g.anneau(x, y + 0.12 * e, z + 0.02 * e, 0.084 * e, 0.0025 * e, 14, 4, 'z'); }
  function bidon(g, x, y, z, e, c) { ton(g, c, m.plastique); g.boite(x, y + 0.13 * e, z, 0.2 * e, 0.26 * e, 0.12 * e, 63, 0.02 * e); ton(g, NOIR, m.plastique); g.cylindre(x + 0.06 * e, y + 0.26 * e, z, 0.02 * e, 0.02 * e, 0.03 * e, 9); g.tube([[x - 0.07 * e, y + 0.26 * e, z], [x - 0.06 * e, y + 0.3 * e, z], [x + 0.0 * e, y + 0.3 * e, z], [x + 0.01 * e, y + 0.26 * e, z]], 0.009 * e, 6); }
  function boiteOutils(g, x, y, z, e, a) { g.bouger(x, y, z, 0, a || 0); ton(g, [0.68, 0.16, 0.13], m.laque); g.boite(0, 0.07 * e, 0, 0.4 * e, 0.14 * e, 0.19 * e, 63, 0.008); g.profil([[-0.095 * e, 0], [0.095 * e, 0], [0.05 * e, 0.05 * e], [-0.05 * e, 0.05 * e]], 0, 0.145 * e, 0, 0.4 * e, 'x'); metal(g, CHROME); g.boite(-0.1 * e, 0.14 * e, 0.097 * e, 0.03 * e, 0.05 * e, 0.008); g.boite(0.1 * e, 0.14 * e, 0.097 * e, 0.03 * e, 0.05 * e, 0.008); ton(g, NOIR, m.plastique); g.tube([[-0.08 * e, 0.195 * e, 0], [-0.08 * e, 0.235 * e, 0], [0.08 * e, 0.235 * e, 0], [0.08 * e, 0.195 * e, 0]], 0.009 * e, 6); g.revenir(); }

  // --- plantes ---
  // Carte de feuillage découpée : centre, demi-vecteurs u et v, normale choisie (le feuillage reçoit la lumière comme un volume).
  function carteFeuilles(g, nom, c, u, v, n) {
    var R = window.CED_IMAGES.rect(nom), ma = g.ma, i, s, d; g.ma = 101;
    var P = [[-1, -1, R[0], R[3]], [1, -1, R[2], R[3]], [1, 1, R[2], R[1]], [-1, 1, R[0], R[1]]], q = [];
    for (i = 0; i < 4; i++) { s = P[i][0]; d = P[i][1]; q.push(g.sommet(c[0] + u[0] * s + v[0] * d, c[1] + u[1] * s + v[1] * d, c[2] + u[2] * s + v[2] * d, n[0], n[1], n[2], P[i][2], P[i][3])); }
    g.tri(q[0], q[1], q[2]); g.tri(q[0], q[2], q[3]); g.tri(q[0], q[2], q[1]); g.tri(q[0], q[3], q[2]); g.ma = ma;
  }
  function unit(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
  function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  // Volume de feuillage : noyau sombre, et cartes de feuilles tout autour.
  function nuage(g, cx, cy, cz, rx, ry, rz, nb, t, nom, h, c, noyau) {
    var i;
    if (noyau !== 0) { g.couleur(0.11 * c[0], 0.25 * c[1], 0.1 * c[2]).matiere(m.feuillage); g.boule(cx, cy, cz, rx * (noyau || 0.78), ry * (noyau || 0.78), rz * (noyau || 0.78), 8, 6); }
    nb = Math.ceil(nb * (g.fin ? (nom === 'buis' ? 1.7 : 1.35) : 0.5));
    for (i = 0; i < nb; i++) {
      var y = 1 - (i + 0.5) / nb * 1.9, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + h * 6, d = [Math.cos(a) * r, y, Math.sin(a) * r], k = 0.8 + h2(h, i) * 0.22, b = 0.75 + h2(h, i + 50) * 0.45;
      var n = unit([d[0] / rx + (h2(h, i + 7) - 0.5) * 0.4, d[1] / ry + 0.12, d[2] / rz + (h2(h, i + 8) - 0.5) * 0.4]), pl = unit([d[0] + (h2(h, i + 3) - 0.5) * 1.1, d[1] + (h2(h, i + 4) - 0.5) * 1.1, d[2] + (h2(h, i + 5) - 0.5) * 1.1]);
      var u = unit(croix(pl, [0.13, 0.98, 0.1])), v = croix(u, pl), tt = t * (0.8 + h2(h, i + 12) * 0.45) / 2;
      g.couleur(Math.min(1, c[0] * b), Math.min(1, c[1] * b), Math.min(1, c[2] * b)); carteFeuilles(g, nom, [cx + d[0] * rx * k, cy + d[1] * ry * k, cz + d[2] * rz * k], [u[0] * tt, u[1] * tt, u[2] * tt], [v[0] * tt, v[1] * tt, v[2] * tt], n);
    }
  }
  // Feuille en lame : part de (x, y, z) dans la direction a, monte puis retombe.
  function lame(g, x, y, z, a, long, haut, larg, retombe, n) {
    var ca = Math.cos(a), sa = Math.sin(a);
    g.nappe(function (u, v) { var w = Math.sin(Math.min(1, v * 1.05 + 0.06) * PI) * larg * (u - 0.5), d = long * v, hh = haut * (v * 1.6 - retombe * v * v), cr = Math.abs(u - 0.5) * larg * 0.35; return [x + ca * d - sa * w, y + hh + cr, z + sa * d + ca * w]; }, 2, n || 5, { double: 1, lu: larg, lv: long });
  }
  // Grande feuille découpée (image) : arc depuis le cœur de la plante.
  function palme(g, nom, x, y, z, a, long, haut, larg, retombe) {
    var ca = Math.cos(a), sa = Math.sin(a), ma = g.ma, R = window.CED_IMAGES.rect(nom), n = 4, i, P = [], couche = nom === 'grande_feuille'; g.ma = 101;
    for (i = 0; i <= n; i++) { var v = i / n, d = long * v, hh = haut * (v * 1.6 - retombe * v * v), dh = haut * (1.6 - 2 * retombe * v), no = unit([-ca * dh, long, -sa * dh]); for (var s = -1; s <= 1; s += 2) { var uv = couche ? [s < 0 ? R[0] : R[2], R[3] + (R[1] - R[3]) * v] : [R[0] + (R[2] - R[0]) * v, s < 0 ? R[3] : R[1]]; P.push(g.sommet(x + ca * d - sa * s * larg / 2, y + hh, z + sa * d + ca * s * larg / 2, no[0], no[1], no[2], uv[0], uv[1])); } }
    for (i = 0; i < n; i++) { var k = i * 2; g.tri(P[k], P[k + 1], P[k + 3]); g.tri(P[k], P[k + 3], P[k + 2]); g.tri(P[k], P[k + 3], P[k + 1]); g.tri(P[k], P[k + 2], P[k + 3]); }
    g.ma = ma;
  }
  function pot(g, r, h, C, y) {
    var v = de(C.h + 0.7, 5), c = [[0.7, 0.42, 0.3], [0.9, 0.89, 0.85], [0.28, 0.3, 0.33], [0.34, 0.45, 0.48], [0.72, 0.6, 0.42]][v]; y = y || 0;
    ton(g, c, v === 4 ? m.osier : v === 0 ? m.platre : v === 2 ? m.beton : m.laque);
    if (v === 0) g.tour(0, y, 0, [[r * 0.66, 0], [r * 0.9, h * 0.76], [r * 0.9, h * 0.76], [r, h * 0.78], [r, h], [r, h], [r * 0.9, h], [r * 0.88, h * 0.86]], 18);
    else if (v === 2) { g.boite(0, y + h / 2, 0, r * 1.7, h, r * 1.7, 63, 0.008); }
    else if (v === 3) g.tour(0, y, 0, [[r * 0.55, 0], [r * 0.95, h * 0.3], [r, h * 0.55], [r * 0.78, h * 0.94], [r * 0.82, h], [r * 0.74, h], [r * 0.72, h * 0.86]], 20);
    else g.tour(0, y, 0, [[r * 0.72, 0], [r * 0.76, h * 0.02], [r * 0.96, h * 0.97], [r * 0.95, h], [r * 0.86, h], [r * 0.84, h * 0.86]], 20);
    ton(g, [0.2, 0.15, 0.11], m.gravier); if (v === 2) g.boite(0, y + h - 0.004, 0, r * 1.5, 0.02, r * 1.5, 4); else g.cylindre(0, y + h * 0.84, 0, r * 0.84, r * 0.84, h * 0.06, 14);
    return y + h * 0.9;
  }
  function plante(g, H, C, r) {
    var ge = de(C.h, 5), i, a, y0 = pot(g, r, Math.min(0.42, H * 0.28), C), h = C.h, t = H - y0;
    if (ge === 0) { // figuier : tige et boules de feuilles
      ton(g, [0.42, 0.32, 0.22], m.ecorce); g.tube([[0, y0 - 0.02, 0], [0.02, y0 + t * 0.25, 0.01], [-0.015, y0 + t * 0.5, 0], [0.01, y0 + t * 0.72, 0.01]], [0.02, 0.017, 0.014, 0.01], 7);
      nuage(g, 0, y0 + t * 0.68, 0, r * 1.45, t * 0.33, r * 1.45, 34, r * 1.3, 'feuilles', h, [0.82, 0.95, 0.8], 0.62);
    } else if (ge === 1) { // monstera : grandes feuilles sur tiges
      for (i = 0; i < 11; i++) { a = i * 2.4 + h * 5; var d = 0.05 + h2(h, i) * 0.1, hh = t * (0.35 + 0.5 * h2(h, i + 20)), bx = Math.cos(a) * d * 1.5, bz = Math.sin(a) * d * 1.5; ton(g, [0.34, 0.5, 0.26], m.plastique); g.tube([[0, y0, 0], [bx * 0.6, y0 + hh * 0.6, bz * 0.6], [bx * 1.4, y0 + hh, bz * 1.4]], [0.007, 0.005, 0.004], 5); g.couleur(0.8 + h2(h, i + 3) * 0.2, 0.9, 0.8); palme(g, 'grande_feuille', bx * 1.4, y0 + hh, bz * 1.4, a, r * 1.5, t * 0.14, r * 1.15, 1.9); }
    } else if (ge === 2) { // palmier d'intérieur
      ton(g, [0.45, 0.35, 0.22], m.ecorce); g.tube([[0, y0 - 0.02, 0], [0.01, y0 + t * 0.34, 0.01]], [0.034, 0.022], 8);
      for (i = 0; i < 15; i++) { a = i * 2.4 + h * 4; g.couleur(0.85, 0.95, 0.75); palme(g, 'palme', 0.01, y0 + t * (0.26 + (i % 3) * 0.05), 0.01, a, r * (1.6 + h2(h, i) * 0.6), t * (0.42 + h2(h, i + 9) * 0.34), r * 0.62, 1.25 + h2(h, i + 4) * 0.5); }
    } else if (ge === 3) { // langue de belle-mère : lames droites
      for (i = 0; i < 16; i++) { a = i * 2.4 + h * 7; var e = 0.01 + h2(h, i) * r * 0.45; ton(g, i % 3 ? [0.32, 0.5, 0.3] : [0.46, 0.6, 0.32], m.plastique); lame(g, Math.cos(a) * e, y0, Math.sin(a) * e, a, r * 0.55 * h2(h, i + 2) + 0.03, t * (0.45 + h2(h, i + 5) * 0.28), 0.055, 0.6, 5); }
    } else { // ficus taillé : deux boules
      ton(g, [0.4, 0.3, 0.2], m.ecorce); g.tube([[0, y0 - 0.02, 0], [0.008, y0 + t * 0.7, 0]], [0.018, 0.013], 7);
      nuage(g, 0, y0 + t * 0.36, 0, r * 1.0, r * 0.92, r * 1.0, 26, r * 0.95, 'buis', h, [0.85, 0.95, 0.8], 0.82); nuage(g, 0, y0 + t * 0.8, 0, r * 0.82, r * 0.78, r * 0.82, 22, r * 0.85, 'buis', h + 0.3, [0.85, 0.95, 0.8], 0.82);
    }
  }
  function petitePlante(g, x, y, z, e, h) {
    ton(g, choix([[0.92, 0.9, 0.86], [0.7, 0.42, 0.3], [0.3, 0.42, 0.46]], h, 2), m.laque); g.tour(x, y, z, [[0.036 * e, 0], [0.05 * e, 0.08 * e], [0.045 * e, 0.08 * e], [0.044 * e, 0.065 * e]], 12); ton(g, [0.2, 0.15, 0.1], 0); g.cylindre(x, y + 0.062 * e, z, 0.044 * e, 0.044 * e, 0.004, 9);
    for (var i = 0; i < 9; i++) { ton(g, [0.36 + h2(h, i) * 0.1, 0.56, 0.3], m.plastique); lame(g, x, y + 0.065 * e, z, i * 2.4 + h * 5, (0.05 + h2(h, i + 2) * 0.05) * e, 0.11 * e, 0.024 * e, 0.9 + h2(h, i + 5) * 0.6, 4); }
  }
  function bouquet(g, x, y, z, e, h) {
    ton(g, choix([[0.3, 0.42, 0.56], [0.86, 0.85, 0.8], [0.5, 0.62, 0.58], [0.62, 0.3, 0.26]], h, 4), m.laque); g.tour(x, y, z, [[0.035 * e, 0], [0.058 * e, 0.05 * e], [0.052 * e, 0.11 * e], [0.026 * e, 0.16 * e], [0.036 * e, 0.19 * e], [0.03 * e, 0.19 * e], [0.022 * e, 0.17 * e]], 14);
    g.couleur(0.85, 0.95, 0.85); nuage(g, x, y + 0.27 * e, z, 0.1 * e, 0.075 * e, 0.1 * e, 7, 0.15 * e, 'feuilles2', h, [0.8, 0.95, 0.8], 0); nuage(g, x, y + 0.3 * e, z, 0.1 * e, 0.07 * e, 0.1 * e, 8, 0.17 * e, 'fleurs', h + 0.2, [1, 1, 1], 0);
  }

  // --- statues : corps humain en volumes pleins (pierre, bronze), taille H du socle à la tête ---
  function membre(g, pts, r, S) { g.tube(pts.map(function (q) { return [q[0] * S, q[1] * S, q[2] * S]; }), r.map(function (q) { return q * S; }), 9); }
  function tete(g, x, y, z, S, coiffure) {
    g.bouger(x * S, y * S, z * S); g.boule(0, 0, 0, 0.075 * S, 0.1 * S, 0.088 * S, 10, 8); g.boule(0, -0.052 * S, 0.026 * S, 0.048 * S, 0.048 * S, 0.056 * S, 8, 6);
    g.profil([[0, 0.03 * S], [0.028 * S, -0.018 * S], [0, -0.02 * S]], 0, -0.005 * S, 0.083 * S, 0.016 * S, 'x');
    if (coiffure === 'chignon') { g.boule(0, 0.03 * S, -0.022 * S, 0.084 * S, 0.086 * S, 0.086 * S, 10, 7); g.boule(0, 0.035 * S, -0.115 * S, 0.045 * S, 0.045 * S, 0.04 * S, 8, 6); }
    else if (coiffure === 'casque') { g.boule(0, 0.03 * S, -0.01 * S, 0.092 * S, 0.1 * S, 0.1 * S, 12, 7); g.profil([[-0.13 * S, -0.06 * S], [-0.1 * S, 0.1 * S], [0, 0.17 * S], [0.1 * S, 0.14 * S], [0.1 * S, 0.1 * S], [0, 0.11 * S], [-0.08 * S, 0.02 * S]], 0, 0.02 * S, 0, 0.018 * S, 'x'); }
    else for (var i = 0; i < 14; i++) { var a = i * 2.4, yy = 0.02 + (i % 4) * 0.028, r = Math.sqrt(Math.max(0.1, 1 - yy * yy * 90)); if (Math.sin(a) > 0.55 && yy < 0.06) continue; g.boule(Math.cos(a) * 0.068 * r * S, yy * S, (Math.sin(a) * 0.075 * r - 0.01) * S, 0.028 * S, 0.026 * S, 0.028 * S, 6, 4); }
    g.revenir();
  }
  function drape(g, S, y0, y1, r0, r1, plis, dx) { // étoffe à plis : jupe, toge
    g.nappe(function (u, v) { var a = -u * 2 * PI, f = 1 + Math.cos(a * plis + v * 1.5) * 0.085 * (1 - v * 0.6), r = r0 + (r1 - r0) * Math.pow(v, 0.7); return [(Math.cos(a) * r * f + (dx || 0) * v) * S, (y0 + (y1 - y0) * v) * S, Math.sin(a) * r * f * 0.82 * S]; }, plis * 4, 6);
  }
  // Pose d'un corps de 1,75 unité ; S : échelle.
  function corpsStatue(g, pose, S) {
    if (pose === 'buste') { tete(g, 0, 0.5, 0.01, S, 'boucles'); membre(g, [[0, 0.28, -0.01], [0, 0.42, 0]], [0.062, 0.052], S); g.bouger(0, 0.2 * S, 0); g.coussin(0, 0, 0, 0.46 * S, 0.24 * S, 0.24 * S, 0.75, 14); g.revenir(); drape(g, S, 0.02, 0.3, 0.12, 0.2, 7); return; }
    if (pose === 'venus') {
      drape(g, S, 0, 0.94, 0.27, 0.165, 11); g.tour(0.01 * S, 0.9 * S, 0, [[0.165 * S, 0], [0.135 * S, 0.14 * S], [0.15 * S, 0.3 * S], [0.165 * S, 0.4 * S], [0.1 * S, 0.5 * S], [0.052 * S, 0.54 * S], [0.048 * S, 0.62 * S]], 14, { plat: 0.72 });
      g.boule(-0.07 * S, 1.24 * S, 0.085 * S, 0.06 * S, 0.06 * S, 0.055 * S, 8, 6); g.boule(0.085 * S, 1.24 * S, 0.085 * S, 0.06 * S, 0.06 * S, 0.055 * S, 8, 6); g.boule(-0.165 * S, 1.34 * S, 0, 0.062 * S, 0.075 * S, 0.06 * S, 8, 6); g.boule(0.175 * S, 1.34 * S, 0, 0.062 * S, 0.075 * S, 0.06 * S, 8, 6); membre(g, [[0.185, 1.33, 0], [0.22, 1.16, 0.03]], [0.052, 0.046], S); tete(g, 0.012, 1.63, 0.01, S, 'chignon'); return;
    }
    if (pose === 'orateur') {
      drape(g, S, 0, 1.0, 0.24, 0.17, 9); g.nappe(function (u, v) { var a = -u * 2 * PI, k = 0.2 + 0.02 * Math.cos(a * 6 + v * 5); return [Math.cos(a) * k * (1 - v * 0.25) * S, (0.8 + v * 0.62 + Math.cos(a) * 0.12 * (1 - v)) * S, Math.sin(a) * k * 0.75 * (1 - v * 0.25) * S]; }, 24, 5); g.boule(0, 1.4 * S, 0, 0.2 * S, 0.1 * S, 0.12 * S, 12, 6); membre(g, [[0, 1.42, 0], [0, 1.56, 0.005]], [0.06, 0.05], S);
      membre(g, [[0.17, 1.4, 0], [0.34, 1.46, 0.08], [0.46, 1.66, 0.14]], [0.058, 0.044, 0.032], S); g.boule(0.475 * S, 1.71 * S, 0.15 * S, 0.034 * S, 0.05 * S, 0.026 * S, 7, 5); membre(g, [[-0.18, 1.38, 0], [-0.25, 1.14, 0.03], [-0.08, 1.06, 0.18]], [0.058, 0.048, 0.034], S); tete(g, 0, 1.66, 0.01, S, 'boucles'); return;
    }
    if (pose === 'athlete') { // lanceur de disque
      membre(g, [[0.06, 0.9, 0], [0.13, 0.5, 0.13], [0.07, 0.09, 0.02], [0.08, 0.03, 0.12]], [0.105, 0.07, 0.042, 0.038], S); membre(g, [[-0.07, 0.9, 0], [-0.12, 0.52, 0.02], [-0.2, 0.14, -0.22], [-0.2, 0.03, -0.18]], [0.105, 0.066, 0.042, 0.036], S);
      membre(g, [[0, 0.88, 0], [0.02, 1.02, 0.02], [0.07, 1.2, 0.08], [0.1, 1.34, 0.13]], [0.13, 0.12, 0.155, 0.12], S); membre(g, [[0.1, 1.36, 0.13], [0.12, 1.46, 0.18]], [0.055, 0.048], S); membre(g, [[0.2, 1.33, 0.06], [0.4, 1.42, -0.12], [0.5, 1.55, -0.32]], [0.06, 0.046, 0.03], S); membre(g, [[0.0, 1.32, 0.2], [-0.02, 1.06, 0.36], [0.12, 0.86, 0.3]], [0.058, 0.044, 0.03], S);
      g.bouger(0.53 * S, 1.6 * S, -0.37 * S, 1.1, 0.5); g.tour(0, -0.012 * S, 0, [[0, 0], [0.1 * S, 0.004 * S], [0.115 * S, 0.014 * S], [0.1 * S, 0.026 * S], [0, 0.03 * S]], 16); g.revenir(); tete(g, 0.14, 1.56, 0.22, S, 'boucles'); g.boite(-0.1 * S, 0.28 * S, -0.02 * S, 0.16 * S, 0.56 * S, 0.16 * S, 63, 0.03 * S); return;
    }
    if (pose === 'guerrier') {
      membre(g, [[0.08, 0.92, 0], [0.1, 0.5, 0.05], [0.1, 0.08, 0], [0.1, 0.03, 0.09]], [0.1, 0.066, 0.044, 0.04], S); membre(g, [[-0.08, 0.92, 0], [-0.13, 0.5, 0], [-0.15, 0.08, -0.06], [-0.16, 0.03, 0.02]], [0.1, 0.066, 0.044, 0.04], S); drape(g, S, 0.72, 1.0, 0.2, 0.15, 12); g.tour(0, 0.96 * S, 0, [[0.15 * S, 0], [0.155 * S, 0.12 * S], [0.19 * S, 0.32 * S], [0.15 * S, 0.42 * S], [0.06 * S, 0.47 * S], [0.052 * S, 0.56 * S]], 14, { plat: 0.7 });
      g.boule(-0.2 * S, 1.36 * S, 0, 0.075 * S); g.boule(0.2 * S, 1.36 * S, 0, 0.075 * S); membre(g, [[0.21, 1.34, 0], [0.32, 1.14, 0.06], [0.3, 1.32, 0.22]], [0.055, 0.045, 0.034], S); membre(g, [[0.3, 0.04, 0.22], [0.3, 2.02, 0.22]], [0.014, 0.012], S); g.tour(0.3 * S, 2.02 * S, 0.22 * S, [[0.012 * S, 0], [0.034 * S, 0.06 * S], [0, 0.2 * S]], 6, { plat: 0.4 }); membre(g, [[-0.21, 1.34, 0], [-0.3, 1.1, 0.04], [-0.24, 0.98, 0.2]], [0.055, 0.045, 0.034], S); g.bouger(-0.28 * S, 0.94 * S, 0.24 * S, PI / 2 + 0.1, -0.4); g.tour(0, 0, 0, [[0.27 * S, 0], [0.26 * S, 0.02 * S], [0.14 * S, 0.05 * S], [0.05 * S, 0.06 * S], [0.03 * S, 0.09 * S], [0, 0.1 * S]], 20); g.revenir(); tete(g, 0, 1.64, 0.01, S, 'casque');
    }
  }
  function lion(g, S) { // lion couché, tourné vers +x
    g.boule(-0.1 * S, 0.24 * S, 0, 0.4 * S, 0.2 * S, 0.19 * S, 12, 8); g.boule(0.3 * S, 0.34 * S, 0, 0.2 * S, 0.25 * S, 0.2 * S, 10, 8); g.boule(0.4 * S, 0.52 * S, 0, 0.21 * S, 0.22 * S, 0.2 * S, 10, 8); g.boule(0.52 * S, 0.54 * S, 0, 0.13 * S, 0.13 * S, 0.12 * S, 10, 7); g.boule(0.63 * S, 0.49 * S, 0, 0.07 * S, 0.06 * S, 0.075 * S, 8, 6);
    [-1, 1].forEach(function (s) { g.boule(0.43 * S, 0.7 * S, s * 0.12 * S, 0.04 * S, 0.05 * S, 0.03 * S, 6, 5); membre(g, [[0.3, 0.2, s * 0.13], [0.5, 0.08, s * 0.14], [0.74, 0.06, s * 0.14]], [0.09, 0.07, 0.06], S); g.boule(-0.34 * S, 0.18 * S, s * 0.16 * S, 0.17 * S, 0.17 * S, 0.1 * S, 8, 6); membre(g, [[-0.3, 0.07, s * 0.2], [-0.08, 0.06, s * 0.22]], [0.07, 0.055], S); });
    membre(g, [[-0.48, 0.2, 0], [-0.62, 0.1, 0.1], [-0.5, 0.05, 0.26], [-0.3, 0.05, 0.3]], [0.035, 0.03, 0.028, 0.045], S);
  }

  // --- luminaires : origine au plafond, la lampe éclaire vers 25 cm dessous ---
  function ampoule(g, x, y, z, r, em) { ton(g, [1, 0.91, 0.7], 200).emissif(em || 1); g.boule(x, y, z, r, r * 1.15, r, r < 0.025 ? 6 : 8, r < 0.025 ? 4 : 6); g.emissif(0); }
  function chaine(g, x, z, y0, y1) { g.cylindre(x, y1, z, 0.006, 0.006, y0 - y1, 6, 0); if (g.fin) for (var y = y1 + 0.02; y < y0; y += 0.05) g.anneau(x, y, z, 0.014, 0.0035, 8, 4, 'z'); }
  var LUM = {
    lustre: function (g, h, b) { bras(g, 6, 0.34, 0.5 + b, h); },
    grandlustre: function (g, h, b) { bras(g, 10, 0.62, 0.62 + b, h); bras2(g, 6, 0.34, 0.3 + b); },
    suspension: function (g, h, b) {
      var c = choix([[0.16, 0.17, 0.19], [0.75, 0.3, 0.2], [0.24, 0.42, 0.46], [0.86, 0.83, 0.76]], h, 2); metal(g, NOIR, m.metal); g.cylindre(0, -0.025, 0, 0.05, 0.05, 0.025, 12, 2); g.cylindre(0, -0.36 - b, 0, 0.003, 0.003, 0.34 + b, 5, 0);
      ton(g, c, m.laque); g.tour(0, -0.62 - b, 0, [[0.2, 0], [0.19, 0.05], [0.13, 0.13], [0.05, 0.19], [0.03, 0.22], [0.03, 0.26], [0, 0.265]], 22); ton(g, [0.95, 0.93, 0.86], 200).emissif(0.3); g.tour(0, -0.62 - b, 0, [[0.05, 0.185], [0.128, 0.125], [0.187, 0.048], [0.197, 0]], 22); g.emissif(0); ampoule(g, 0, -0.52 - b, 0, 0.042);
    },
    abatjour: function (g, h, b) {
      metal(g, LAITON); g.cylindre(0, -0.025, 0, 0.05, 0.055, 0.025, 12, 2); g.cylindre(0, -0.2 - b, 0, 0.005, 0.005, 0.18 + b, 5, 0); abat(g, 0, -0.42 - b, 0, 0.23, 0.17, 0.2, 0.34, choix([[1, 0.9, 0.72], [0.96, 0.84, 0.72], [0.9, 0.9, 0.82]], h, 3), 22); ampoule(g, 0, -0.33 - b, 0, 0.04); metal(g, LAITON); g.tube([[-0.16, -0.24 - b, 0], [0, -0.2 - b, 0], [0.16, -0.24 - b, 0]], 0.003, 5);
    },
    boule: function (g, h, b) { ton(g, BLANC, m.laque); g.cylindre(0, -0.03, 0, 0.06, 0.06, 0.03, 14, 2); g.cylindre(0, -0.16 - b, 0, 0.006, 0.006, 0.13 + b, 5, 0); ton(g, [1, 0.95, 0.85], 200).emissif(0.6); g.boule(0, -0.31 - b, 0, 0.16, 0.16, 0.16, 14, 10); g.emissif(0); },
    lanterne: function (g, h, b) {
      var y = -0.56 - b, i, r = 0.11; metal(g, BRONZE); g.cylindre(0, -0.03, 0, 0.055, 0.06, 0.03, 12, 2); chaine(g, 0, 0, -0.03, -0.22 - b); g.tour(0, y + 0.28, 0, [[0.14, 0], [0.13, 0.015], [0.06, 0.06], [0.02, 0.075], [0.015, 0.1]], 6); g.cylindre(0, y - 0.015, 0, 0.1, 0.12, 0.02, 6, 3); g.tour(0, y - 0.05, 0, [[0, 0], [0.018, 0.015], [0.01, 0.035]], 8);
      for (i = 0; i < 6; i++) { var a = i * PI / 3; g.cylindre(Math.cos(a) * r, y, Math.sin(a) * r, 0.006, 0.0065, 0.29, 5, 0); }
      ton(g, [1, 0.88, 0.62], 200).emissif(0.22); g.tour(0, y + 0.005, 0, [[0.096, 0], [0.104, 0.28]], 6); g.emissif(0); ampoule(g, 0, y + 0.13, 0, 0.034);
    },
    plafonnier: function (g) { metal(g, LAITON); g.tour(0, -0.035, 0, [[0.185, 0], [0.19, 0.012], [0.175, 0.035]], 22); ton(g, [1, 0.94, 0.82], 200).emissif(0.75); g.tour(0, -0.125, 0, [[0, 0], [0.06, 0.006], [0.125, 0.032], [0.168, 0.07], [0.172, 0.09]], 22); g.emissif(0); metal(g, LAITON); g.tour(0, -0.15, 0, [[0, 0], [0.012, 0.012], [0.008, 0.026]], 8); },
    neon: function (g) { ton(g, [0.86, 0.87, 0.88], m.laque); g.boite(0, -0.03, 0, 1.24, 0.05, 0.16, 63, 0.01); ton(g, [0.95, 0.98, 1], 200).emissif(1); g.tube([[-0.58, -0.075, 0.035], [0.58, -0.075, 0.035]], 0.014, 8); g.tube([[-0.58, -0.075, -0.035], [0.58, -0.075, -0.035]], 0.014, 8); g.emissif(0); ton(g, [0.8, 0.81, 0.82], m.plastique); g.boite(-0.6, -0.07, 0, 0.03, 0.05, 0.13).boite(0.6, -0.07, 0, 0.03, 0.05, 0.13); },
    ampoule: function (g, h, b) { ton(g, [0.9, 0.88, 0.82], m.plastique); g.cylindre(0, -0.02, 0, 0.035, 0.035, 0.02, 12, 2); ton(g, NOIR, 0); g.tube([[0, -0.02, 0], [0.006, -0.18 - b, 0.004], [0, -0.3 - b, 0]], 0.004, 5); metal(g, LAITON); g.cylindre(0, -0.36 - b, 0, 0.018, 0.018, 0.065, 10, 3); ampoule(g, 0, -0.4 - b, 0, 0.038); },
    cloche: function (g, h, b) { ton(g, NOIR, 0); g.cylindre(0, -0.28 - b, 0, 0.004, 0.004, 0.28 + b, 5, 0); ton(g, choix([[0.22, 0.34, 0.3], [0.22, 0.24, 0.27], [0.5, 0.2, 0.16]], h, 4), m.laque); g.tour(0, -0.52 - b, 0, [[0.24, 0], [0.235, 0.015], [0.2, 0.075], [0.09, 0.13], [0.045, 0.16], [0.04, 0.23], [0, 0.24]], 22); ton(g, [0.95, 0.95, 0.9], 200).emissif(0.28); g.tour(0, -0.52 - b, 0, [[0.09, 0.125], [0.197, 0.07], [0.237, 0]], 22); g.emissif(0); ampoule(g, 0, -0.42 - b, 0, 0.044); },
    spots: function (g) { ton(g, [0.14, 0.14, 0.15], m.metal); g.boite(0, -0.02, 0, 1.3, 0.03, 0.035, 63, 0.004); for (var i = -1; i <= 1; i++) { g.cylindre(i * 0.45, -0.08, 0, 0.007, 0.007, 0.05, 6, 0); g.bouger(i * 0.45, -0.1, 0, i * 0.35 + 0.15, 0, i * 0.3); g.cylindre(0, -0.1, 0, 0.042, 0.036, 0.13, 14, 1); ton(g, [1, 0.93, 0.76], 200).emissif(1); g.cylindre(0, -0.098, 0, 0.036, 0.036, 0.004, 12, 2); g.emissif(0); ton(g, [0.14, 0.14, 0.15], m.metal); g.revenir(); } },
    dalle: function (g) { ton(g, [0.9, 0.91, 0.92], m.laque); g.boite(0, -0.008, 0, 0.64, 0.016, 0.64, 63, 0.004); ton(g, [0.97, 0.98, 1], 200).emissif(0.85); g.boite(0, -0.0175, 0, 0.575, 0.002, 0.575, 8); g.emissif(0); },
    hublot: function (g) { ton(g, [0.9, 0.9, 0.88], m.laque); g.tour(0, -0.05, 0, [[0.13, 0], [0.15, 0.015], [0.155, 0.05]], 20); ton(g, [1, 0.92, 0.75], 200).emissif(0.85); g.tour(0, -0.075, 0, [[0, 0], [0.07, 0.006], [0.12, 0.026]], 18); g.emissif(0); metal(g, CHROME); g.tube([[-0.125, -0.045, 0], [-0.07, -0.085, 0], [0.07, -0.085, 0], [0.125, -0.045, 0]], 0.005, 6); g.tube([[0, -0.045, -0.125], [0, -0.085, -0.07], [0, -0.085, 0.07], [0, -0.045, 0.125]], 0.005, 6); },
  };
  function bras(g, n, R, d, h) {
    var y = -d, or = h2(h, 3) < 0.7, i, j; metal(g, or ? LAITON : BRONZE); g.tour(0, -0.035, 0, [[0.03, 0], [0.065, 0.015], [0.07, 0.035]], 14); chaine(g, 0, 0, -0.035, y + 0.2);
    g.tour(0, y - 0.1, 0, [[0, 0], [0.02, 0.012], [0.012, 0.03], [0.05, 0.06], [0.055, 0.085], [0.025, 0.12], [0.018, 0.17], [0.034, 0.2], [0.03, 0.23], [0.01, 0.26], [0.008, 0.31]], 14);
    for (i = 0; i < n; i++) {
      var a = i / n * 2 * PI, c = Math.cos(a), s = Math.sin(a); metal(g, or ? LAITON : BRONZE);
      g.tube([[c * 0.04, y, s * 0.04], [c * R * 0.4, y - 0.075, s * R * 0.4], [c * R * 0.8, y - 0.06, s * R * 0.8], [c * R, y + 0.02, s * R]], 0.0075, 6); g.tour(c * R, y + 0.015, s * R, [[0.008, 0], [0.032, 0.012], [0.034, 0.018], [0.014, 0.02], [0.013, 0.035]], 10);
      ton(g, [0.95, 0.92, 0.84], m.plastique); g.cylindre(c * R, y + 0.05, s * R, 0.0105, 0.0105, 0.065, 7, 0); ampoule(g, c * R, y + 0.137, s * R, 0.016);
      if (g.fin) { g.couleur(0.8, 0.86, 0.95).matiere(m.metal_poli); for (j = 0; j < 2; j++) g.tour(c * R * (1 - j * 0.45), y - 0.07 - j * 0.035, s * R * (1 - j * 0.45), [[0, 0], [0.009, 0.014], [0.003, 0.04], [0, 0.045]], 6); }
    }
  }
  function bras2(g, n, R, d) { for (var i = 0; i < n; i++) { var a = (i + 0.5) / n * 2 * PI, c = Math.cos(a), s = Math.sin(a), y = -d; metal(g, LAITON); g.tube([[c * 0.02, y - 0.06, s * 0.02], [c * R * 0.6, y - 0.08, s * R * 0.6], [c * R, y, s * R]], 0.0065, 6); g.cylindre(c * R, y, s * R, 0.02, 0.026, 0.012, 9, 3); ton(g, [0.95, 0.92, 0.84], m.plastique); g.cylindre(c * R, y + 0.012, s * R, 0.01, 0.01, 0.06, 7, 0); ampoule(g, c * R, y + 0.095, s * R, 0.015); } }

  var K = {
    m: m, PI: PI, h2: h2, de: de, choix: choix, ton: ton, fois: fois, genre: genre, bois: bois, tissu: tissu, metal: metal, BOIS: BOIS, TISSUS: TISSUS, CUIRS: CUIRS, COUV: COUV,
    LAITON: LAITON, CHROME: CHROME, NOIR: NOIR, BLANC: BLANC, BRONZE: BRONZE, INOX: INOX, FER: FER,
    bouton: bouton, barre: barre, tombante: tombante, coquille: coquille, serrure: serrure, poignee: poignee, poigneeDe: poigneeDe, panneau: panneau, tiroirs: tiroirs, portes: portes, pied: pied, piedsDe: piedsDe, plateau: plateau, corniche: corniche, caisse: caisse,
    abat: abat, lampe: lampe, livre: livre, pileLivres: pileLivres, rangee: rangee, ecranPC: ecranPC, clavier: clavier, souris: souris, tasse: tasse, potCrayons: potCrayons, papiers: papiers, dossiers: dossiers, telephone: telephone, fruits: fruits, bouteille: bouteille, verre: verre, assiette: assiette,
    cadrePhoto: cadrePhoto, bougie: bougie, coussinDeco: coussinDeco, carton: carton, boiteArchive: boiteArchive, potPeinture: potPeinture, bidon: bidon, boiteOutils: boiteOutils,
    carteFeuilles: carteFeuilles, nuage: nuage, lame: lame, palme: palme, pot: pot, plante: plante, petitePlante: petitePlante, bouquet: bouquet, corpsStatue: corpsStatue, tete: tete, drape: drape, membre: membre, lion: lion, unit: unit, ampoule: ampoule,
  };
  var M = {};
  window.CED_MODELES = {
    K: K, M: M, h2: h2,
    meuble: function (g, cle, T, C) {
      var f = M[cle];
      if (f) f(g, T, C, cle);
      else { ton(g, BOIS.noyer, m.bois); if (!T.mur) g.boite(0, T.h / 2, 0, T.l, T.h, T.p); }
    },
    connus: function () { return Object.keys(M); },
    luminaire: function (g, ge, h, descente) { (LUM[ge] || LUM.plafonnier)(g, h, descente || 0); },
    LUMINAIRES: Object.keys(LUM),
  };
})();
