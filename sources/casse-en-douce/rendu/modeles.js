/*
 * Casse en Douce : modèles des meubles (géométrie fixe, fabriquée par le code) -> window.CED_MODELES
 *
 * CED_MODELES.meuble(g, cle, T, hasard) : dessine le meuble dans le repère courant de g (CED_GL.Geo) :
 *   origine au centre du meuble, au sol ; x = largeur (T.l), z = profondeur (T.p, l'avant vers +z), y = hauteur.
 *   hasard : nombre de 0 à 1 propre au meuble (teintes, variantes).
 * Matières (numéros du shader) : 10 bois, 16 métal, 27 tissu, 26 feuillage, 5 marbre, 4 béton, 0 uni.
 */
(function () {
  'use strict';

  var BOIS = [[0.5, 0.33, 0.2], [0.42, 0.27, 0.16], [0.6, 0.44, 0.27], [0.34, 0.22, 0.14], [0.68, 0.54, 0.36]];
  var TISSUS = [[0.55, 0.22, 0.2], [0.22, 0.35, 0.52], [0.3, 0.46, 0.32], [0.58, 0.5, 0.36], [0.42, 0.3, 0.5], [0.62, 0.62, 0.64], [0.7, 0.45, 0.2]];
  var LIVRES = [[0.6, 0.15, 0.12], [0.15, 0.3, 0.5], [0.2, 0.42, 0.25], [0.72, 0.6, 0.2], [0.4, 0.2, 0.42], [0.8, 0.78, 0.7], [0.18, 0.18, 0.2]];
  function de(h, n) { return Math.floor((h * 977.13) % 1 * n) % n; }
  function h2(h, k) { var v = Math.sin(h * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); }
  function bois(g, h, k) { var c = BOIS[de(h + (k || 0) * 0.37, BOIS.length)]; g.couleur(c[0], c[1], c[2]).matiere(10); return c; }
  function tissu(g, h, k) { var c = TISSUS[de(h + (k || 0) * 0.21, TISSUS.length)]; g.couleur(c[0], c[1], c[2]).matiere(27); return c; }
  function metal(g, k) { k = k === undefined ? 0.6 : k; g.couleur(k, k * 1.03, k * 1.08).matiere(16); }
  function uni(g, r, v, b) { g.couleur(r, v, b).matiere(0); }

  function pieds(g, l, p, h, ep, rentre) {
    rentre = rentre === undefined ? 0.06 : rentre;
    var x = l / 2 - rentre - ep / 2, z = p / 2 - rentre - ep / 2;
    g.boite(-x, h / 2, -z, ep, h, ep).boite(x, h / 2, -z, ep, h, ep).boite(-x, h / 2, z, ep, h, ep).boite(x, h / 2, z, ep, h, ep);
  }
  // Meuble plein : caisson posé sur un socle, avec tiroirs ou portes dessinés sur la face avant.
  function caisson(g, l, p, h, o) {
    o = o || {};
    var socle = o.socle === undefined ? 0.06 : o.socle;
    if (socle > 0) { var cc = [g.r, g.v, g.b]; g.couleur(cc[0] * 0.6, cc[1] * 0.6, cc[2] * 0.6); g.boite(0, socle / 2, 0, l - 0.06, socle, p - 0.06); g.couleur(cc[0], cc[1], cc[2]); }
    g.boite(0, socle + (h - socle) / 2, 0, l, h - socle, p);
    var c = [g.r, g.v, g.b], ma = g.ma, i, j;
    // plateau
    if (o.plateau) { g.couleur(o.plateau[0], o.plateau[1], o.plateau[2]).matiere(o.matPlateau || ma); g.boite(0, h + 0.015, 0, l + 0.04, 0.03, p + 0.04); }
    var z = p / 2 + 0.008;
    var nt = o.tiroirs || 0, np = o.portes || 0, col = o.colonnes || 1;
    g.matiere(ma);
    if (nt) {
      var ht = (h - socle - 0.06) / nt, lt = (l - 0.06) / col;
      for (j = 0; j < col; j++) for (i = 0; i < nt; i++) {
        var cx = -l / 2 + 0.03 + lt * (j + 0.5), cy = socle + 0.03 + ht * (i + 0.5);
        g.couleur(c[0] * 1.12, c[1] * 1.12, c[2] * 1.12);
        g.boite(cx, cy, z, lt - 0.03, ht - 0.03, 0.016, 16 | 1 | 2 | 4 | 8);
        g.couleur(0.75, 0.68, 0.45).matiere(16);
        g.boite(cx, cy, z + 0.02, Math.min(0.14, lt * 0.3), 0.02, 0.025);
        g.matiere(ma);
      }
    }
    if (np) {
      var lp = (l - 0.06) / np;
      for (i = 0; i < np; i++) {
        var px = -l / 2 + 0.03 + lp * (i + 0.5);
        g.couleur(c[0] * 1.1, c[1] * 1.1, c[2] * 1.1);
        g.boite(px, socle + (h - socle) / 2, z, lp - 0.03, h - socle - 0.08, 0.016, 16 | 1 | 2 | 4 | 8);
        g.couleur(0.75, 0.68, 0.45).matiere(16);
        g.boite(px + (i % 2 ? -1 : 1) * (lp / 2 - 0.07), socle + (h - socle) * 0.52, z + 0.02, 0.022, 0.12, 0.025);
        g.matiere(ma);
      }
    }
    g.couleur(c[0], c[1], c[2]);
  }
  function table(g, l, p, h, o) {
    o = o || {};
    var ep = o.ep || 0.05, pied = o.pied || 0.07;
    g.boite(0, h - ep / 2, 0, l, ep, p);
    var c = [g.r, g.v, g.b];
    g.couleur(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8);
    if (o.central) { g.cylindre(0, 0, 0, 0.3, 0.26, 0.04, 10); g.cylindre(0, 0.04, 0, 0.07, 0.06, h - ep - 0.04, 8, 0); }
    else pieds(g, l, p, h - ep, pied, o.rentre);
    if (o.ceinture !== false && !o.central) g.boite(0, h - ep - 0.05, 0, l - 0.16, 0.08, p - 0.16, 1 | 2 | 16 | 32);
    g.couleur(c[0], c[1], c[2]);
  }
  // Étagère ouverte garnie (livres, boîtes).
  function etagere(g, l, p, h, niveaux, hz, o) {
    o = o || {};
    var c = [g.r, g.v, g.b], ma = g.ma, ep = 0.035, i, k;
    g.boite(-l / 2 + ep / 2, h / 2, 0, ep, h, p).boite(l / 2 - ep / 2, h / 2, 0, ep, h, p);
    if (!o.ouvert) { g.couleur(c[0] * 0.7, c[1] * 0.7, c[2] * 0.7); g.boite(0, h / 2, -p / 2 + 0.01, l - ep * 2, h, 0.02, 16); g.couleur(c[0], c[1], c[2]); }
    for (i = 0; i <= niveaux; i++) {
      var y = 0.05 + (h - 0.08) * i / niveaux;
      g.couleur(c[0], c[1], c[2]).matiere(ma);
      g.boite(0, y, 0, l - ep * 2, ep, p);
      if (i === niveaux || o.vide) continue;
      var hn = (h - 0.08) / niveaux - ep, x = -l / 2 + ep + 0.03;
      k = 0;
      while (x < l / 2 - ep - 0.08) {
        var r = h2(hz, i * 17 + k), larg, haut;
        k++;
        if (r < 0.14) { x += 0.05 + r * 0.6; continue; }
        if (o.livres !== false && r < 0.8) {
          larg = 0.03 + h2(hz, k * 3 + i) * 0.035; haut = hn * (0.55 + h2(hz, k * 5 + i * 3) * 0.38);
          var cl = LIVRES[de(h2(hz, k * 7 + i * 11), LIVRES.length)];
          g.couleur(cl[0], cl[1], cl[2]).matiere(0);
          g.boite(x + larg / 2, y + ep / 2 + haut / 2, -0.02, larg, haut, p * 0.7);
          x += larg + 0.004;
        } else {
          larg = 0.12 + h2(hz, k * 13) * 0.14; haut = hn * (0.3 + h2(hz, k * 19) * 0.45);
          var t = h2(hz, k * 23);
          g.couleur(0.45 + t * 0.4, 0.4 + h2(hz, k * 29) * 0.4, 0.35 + h2(hz, k * 31) * 0.4).matiere(0);
          if (x + larg > l / 2 - ep) break;
          g.boite(x + larg / 2, y + ep / 2 + haut / 2, 0, larg, haut, p * 0.6);
          x += larg + 0.03;
        }
      }
    }
    g.couleur(c[0], c[1], c[2]).matiere(ma);
  }
  function plante(g, h, hz, pot) {
    uni(g, 0.55 + h2(hz, 1) * 0.2, 0.32, 0.22);
    var rp = (pot || 0.18);
    g.cylindre(0, 0, 0, rp * 0.75, rp, 0.3, 8, 1);
    g.couleur(0.2, 0.14, 0.1); g.cylindre(0, 0.29, 0, rp * 0.9, rp * 0.9, 0.02, 8, 1);
    g.couleur(0.25, 0.2, 0.12).matiere(10); g.cylindre(0, 0.3, 0, 0.025, 0.02, h * 0.45, 5, 0);
    g.couleur(0.16 + h2(hz, 2) * 0.1, 0.42 + h2(hz, 3) * 0.16, 0.16).matiere(26);
    var n = 4 + de(hz, 3);
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.28 + hz * 6, rr = 0.07 + h2(hz, i + 5) * 0.08, yy = h * (0.5 + h2(hz, i + 9) * 0.38);
      g.boule(Math.cos(a) * rr, yy, Math.sin(a) * rr, 0.14 + h2(hz, i + 13) * 0.07, 0.2 + h2(hz, i + 17) * 0.12, 0.14 + h2(hz, i + 21) * 0.07, 6, 4);
    }
    g.boule(0, h * 0.86, 0, 0.17, 0.2, 0.17, 6, 4);
  }
  function lit(g, l, p, h, hz, o) {
    var c = bois(g, hz);
    g.boite(0, 0.16, 0, l, 0.2, p);                                           // sommier
    g.boite(0, 0.5, -p / 2 + 0.04, l + 0.06, 0.95, 0.07);                     // tête de lit
    uni(g, 0.9, 0.9, 0.86); g.matiere(27);
    g.boite(0, h - 0.12, 0.02, l - 0.06, 0.2, p - 0.1);                        // matelas
    var ct = tissu(g, hz, 3);
    g.boite(0, h - 0.005, p * 0.16, l - 0.02, 0.07, p * 0.66);                  // couette
    g.couleur(ct[0] * 1.2, ct[1] * 1.2, ct[2] * 1.2); g.boite(0, h + 0.005, -p * 0.14, l - 0.02, 0.06, 0.16);
    uni(g, 0.95, 0.95, 0.92); g.matiere(27);
    if (l > 1.3) { g.boite(-l * 0.24, h + 0.03, -p / 2 + 0.3, l * 0.38, 0.11, 0.34); g.boite(l * 0.24, h + 0.03, -p / 2 + 0.3, l * 0.38, 0.11, 0.34); }
    else g.boite(0, h + 0.03, -p / 2 + 0.3, l * 0.7, 0.11, 0.34);
    void c; void o;
  }
  function siege(g, l, p, h, o) {
    // canapé, fauteuil, banquette : assise, dossier, accoudoirs
    o = o || {};
    var c = [g.r, g.v, g.b], assise = o.assise || 0.42, acc = o.accoudoir === undefined ? 0.16 : o.accoudoir;
    g.couleur(c[0] * 0.75, c[1] * 0.75, c[2] * 0.75);
    g.boite(0, 0.07, 0, l - 0.04, 0.14, p - 0.04);
    g.couleur(c[0], c[1], c[2]);
    g.boite(0, 0.14 + (assise - 0.14) / 2, 0.04, l - acc * 2, assise - 0.14, p - 0.08);
    g.boite(0, (h + 0.14) / 2, -p / 2 + 0.11, l, h - 0.14, 0.22);
    if (acc > 0) { g.boite(-l / 2 + acc / 2, 0.14 + (assise + 0.08) / 2, 0.02, acc, assise + 0.2 - 0.14, p - 0.04); g.boite(l / 2 - acc / 2, 0.14 + (assise + 0.08) / 2, 0.02, acc, assise + 0.2 - 0.14, p - 0.04); }
    // coussins
    var n = Math.max(1, Math.round((l - acc * 2) / 0.7)), lc = (l - acc * 2) / n;
    g.couleur(c[0] * 1.15, c[1] * 1.15, c[2] * 1.15);
    for (var i = 0; i < n; i++) {
      var x = -l / 2 + acc + lc * (i + 0.5);
      g.boite(x, assise + 0.05, 0.07, lc - 0.03, 0.1, p - 0.3);
      g.boite(x, assise + 0.3, -p / 2 + 0.27, lc - 0.04, 0.38, 0.12);
    }
  }
  function chaise(g, l, p, h, tabouret) {
    var c = [g.r, g.v, g.b];
    g.couleur(c[0] * 0.8, c[1] * 0.8, c[2] * 0.8);
    pieds(g, l, p, 0.44, 0.035, 0.01);
    g.couleur(c[0], c[1], c[2]);
    g.boite(0, 0.46, 0, l, 0.04, p);
    if (!tabouret) { g.boite(-l / 2 + 0.02, 0.7, -p / 2 + 0.02, 0.035, 0.46, 0.035); g.boite(l / 2 - 0.02, 0.7, -p / 2 + 0.02, 0.035, 0.46, 0.035); g.boite(0, 0.78, -p / 2 + 0.02, l - 0.04, 0.2, 0.025); }
  }
  function vitrineSocle(g, l, p, h, haute, hz) {
    // socle, montants fins ; le verre est dessiné à part (il disparaît quand la vitrine est ouverte)
    var c = bois(g, hz, 2), hs = haute ? 0.75 : h - 0.28;
    caisson(g, l, p, hs, { socle: 0.08 });
    uni(g, 0.5, 0.1, 0.12); g.matiere(27);
    g.boite(0, hs + 0.012, 0, l - 0.08, 0.024, p - 0.08, 4 | 1 | 2 | 16 | 32);
    metal(g, 0.75);
    var e = 0.025, x = l / 2 - e / 2, z = p / 2 - e / 2, hv = h - hs;
    g.boite(-x, hs + hv / 2, -z, e, hv, e).boite(x, hs + hv / 2, -z, e, hv, e).boite(-x, hs + hv / 2, z, e, hv, e).boite(x, hs + hv / 2, z, e, hv, e);
    g.boite(0, h - e / 2, -z, l, e, e).boite(0, h - e / 2, z, l, e, e).boite(-x, h - e / 2, 0, e, e, p).boite(x, h - e / 2, 0, e, e, p);
    void c;
  }
  function voiture(g, l, p, h, hz, fourgon) {
    var teintes = [[0.6, 0.12, 0.12], [0.15, 0.25, 0.45], [0.72, 0.72, 0.74], [0.12, 0.12, 0.14], [0.2, 0.4, 0.3], [0.85, 0.82, 0.75]];
    var c = fourgon ? [0.2, 0.22, 0.26] : teintes[de(hz, teintes.length)];
    g.couleur(c[0], c[1], c[2]).matiere(0);
    var bas = fourgon ? 0.45 : 0.32;
    g.boite(0, bas + (h * 0.5 - bas) / 2 + 0.05, 0, l, h * 0.5 - bas + 0.25, p);
    if (fourgon) { g.boite(0, h * 0.5 + (h * 0.5) / 2 + 0.1, -p * 0.12, l, h * 0.5 - 0.1, p * 0.76); g.boite(0, h * 0.62, p * 0.38, l - 0.04, h * 0.3, p * 0.2); }
    else g.boite(0, h * 0.5 + 0.3, -p * 0.04, l - 0.12, h * 0.5 - 0.1, p * 0.52);
    // vitres
    uni(g, 0.1, 0.14, 0.2);
    if (fourgon) g.boite(0, h * 0.68, p * 0.485, l - 0.2, h * 0.22, 0.02, 16);
    else { g.boite(0, h * 0.5 + 0.32, p * 0.223, l - 0.22, h * 0.36, 0.02, 16); g.boite(0, h * 0.5 + 0.32, -p * 0.303, l - 0.22, h * 0.36, 0.02, 32); g.boite(l / 2 - 0.055, h * 0.5 + 0.32, -p * 0.04, 0.02, h * 0.3, p * 0.44, 1); g.boite(-l / 2 + 0.055, h * 0.5 + 0.32, -p * 0.04, 0.02, h * 0.3, p * 0.44, 2); }
    // roues, phares, pare-chocs
    uni(g, 0.06, 0.06, 0.07);
    var rx = l / 2 - 0.1, rz = p * 0.32;
    [[-rx, -rz], [rx, -rz], [-rx, rz], [rx, rz]].forEach(function (q) { g.boite(q[0], 0.33, q[1], 0.22, 0.66, 0.66); });
    g.boite(0, bas - 0.02, p / 2 + 0.02, l - 0.06, 0.14, 0.08); g.boite(0, bas - 0.02, -p / 2 - 0.02, l - 0.06, 0.14, 0.08);
    uni(g, 1, 0.95, 0.75); g.emissif(0.25);
    g.boite(-l * 0.32, bas + 0.22, p / 2 + 0.01, 0.26, 0.12, 0.03, 16); g.boite(l * 0.32, bas + 0.22, p / 2 + 0.01, 0.26, 0.12, 0.03, 16);
    uni(g, 0.8, 0.08, 0.06); g.emissif(0.2);
    g.boite(-l * 0.36, bas + 0.25, -p / 2 - 0.01, 0.2, 0.1, 0.03, 32); g.boite(l * 0.36, bas + 0.25, -p / 2 - 0.01, 0.2, 0.1, 0.03, 32);
    g.emissif(0);
    if (fourgon) {
      // portes arrière ouvertes : l'intérieur attend le butin
      uni(g, 0.12, 0.13, 0.16);
      g.boite(-l / 2 - 0.42, h * 0.55, -p / 2 - 0.01, 0.84, h * 0.8, 0.05); g.boite(l / 2 + 0.42, h * 0.55, -p / 2 - 0.01, 0.84, h * 0.8, 0.05);
      uni(g, 0.05, 0.05, 0.06); g.boite(0, h * 0.55, -p / 2 + 0.01, l - 0.16, h * 0.78, 0.03, 32);
    }
  }
  function arbre(g, h, hz, sapin) {
    g.couleur(0.3, 0.2, 0.13).matiere(10);
    g.cylindre(0, 0, 0, 0.2, 0.13, h * (sapin ? 0.22 : 0.45), 7, 0);
    if (sapin) {
      g.couleur(0.1, 0.3 + h2(hz, 1) * 0.08, 0.16).matiere(26);
      for (var i = 0; i < 4; i++) g.cylindre(0, h * (0.18 + i * 0.2), 0, 1.25 - i * 0.26, 0.12, h * 0.3, 8, 2);
    } else {
      g.couleur(0.16 + h2(hz, 2) * 0.08, 0.4 + h2(hz, 3) * 0.12, 0.14).matiere(26);
      g.boule(0, h * 0.68, 0, 1.3, h * 0.3, 1.3, 8, 5);
      g.boule(0.7, h * 0.56, 0.3, 0.8, h * 0.18, 0.8, 7, 4); g.boule(-0.6, h * 0.6, -0.4, 0.85, h * 0.2, 0.85, 7, 4); g.boule(0.1, h * 0.8, -0.5, 0.75, h * 0.16, 0.75, 7, 4);
    }
  }
  function machine(g, l, p, h, o) {
    o = o || {};
    g.boite(0, h / 2, 0, l, h, p);
    var z = p / 2 + 0.006;
    if (o.hublot) { uni(g, 0.15, 0.17, 0.2); g.cylindre(0, h * 0.42, z - 0.02, 0.2, 0.2, 0.03, 12, 1); }
    if (o.ecran) { uni(g, 0.08, 0.2, 0.3); g.emissif(0.5); g.boite(o.ecran[0], o.ecran[1], z, o.ecran[2], o.ecran[3], 0.012, 16); g.emissif(0); }
  }
  function ecran(g, x, y, z, l, h, e) {
    uni(g, 0.07, 0.07, 0.08); g.boite(x, y, z, l, h, 0.03);
    uni(g, 0.1, 0.25, 0.38); g.emissif(e === undefined ? 0.35 : e); g.boite(x, y, z + 0.017, l - 0.04, h - 0.04, 0.004, 16); g.emissif(0);
  }

  var M = {};
  M.lit2 = function (g, T, h) { lit(g, T.l, T.p, T.h, h); };
  M.lit1 = M.lit_garde = function (g, T, h) { lit(g, T.l, T.p, T.h, h); };
  M.chevet = function (g, T, h) { bois(g, h); caisson(g, T.l, T.p, T.h, { tiroirs: 2, socle: 0.08 }); uni(g, 0.92, 0.85, 0.6); g.cylindre(0.08, T.h, -0.05, 0.05, 0.04, 0.14, 6, 0); g.matiere(200); g.emissif(0.6); g.cylindre(0.08, T.h + 0.14, -0.05, 0.1, 0.07, 0.14, 8, 1); g.emissif(0); };
  M.armoire = function (g, T, h) { bois(g, h); caisson(g, T.l, T.p, T.h, { portes: 2, socle: 0.1 }); g.boite(0, T.h + 0.03, 0, T.l + 0.06, 0.06, T.p + 0.04); };
  M.commode = function (g, T, h) { bois(g, h); caisson(g, T.l, T.p, T.h, { tiroirs: 3, colonnes: 2, socle: 0.1 }); };
  M.bureau = function (g, T, h) {
    bois(g, h); g.boite(0, T.h - 0.02, 0, T.l, 0.04, T.p);
    var c = [g.r, g.v, g.b];
    g.boite(-T.l / 2 + 0.22, (T.h - 0.04) / 2, 0, 0.4, T.h - 0.04, T.p - 0.06); g.boite(T.l / 2 - 0.02, (T.h - 0.04) / 2, 0, 0.04, T.h - 0.04, T.p - 0.06);
    g.couleur(c[0] * 1.12, c[1] * 1.12, c[2] * 1.12);
    for (var i = 0; i < 3; i++) g.boite(-T.l / 2 + 0.22, 0.14 + i * 0.22, T.p / 2 - 0.02, 0.36, 0.19, 0.016, 16 | 1 | 2 | 4 | 8);
    ecran(g, 0.2, T.h + 0.22, -T.p / 2 + 0.14, 0.5, 0.32, 0.08);
    uni(g, 0.08, 0.08, 0.09); g.boite(0.2, T.h + 0.03, -T.p / 2 + 0.14, 0.2, 0.06, 0.12); g.boite(0.15, T.h + 0.008, 0.08, 0.36, 0.016, 0.13);
    uni(g, 0.85, 0.75, 0.3); g.cylindre(-0.5, T.h, -0.1, 0.07, 0.06, 0.02, 8, 1); metal(g, 0.4); g.cylindre(-0.5, T.h, -0.1, 0.012, 0.012, 0.3, 5, 0);
    g.couleur(0.2, 0.5, 0.3).matiere(200); g.emissif(0.5); g.boite(-0.42, T.h + 0.3, -0.06, 0.2, 0.04, 0.1); g.emissif(0);
  };
  M.bureau_direction = function (g, T, h) {
    g.couleur(0.3, 0.18, 0.11).matiere(10);
    g.boite(0, T.h - 0.03, 0, T.l, 0.06, T.p);
    caisson(g, T.l - 0.1, T.p - 0.1, T.h - 0.06, { socle: 0.05 });
    uni(g, 0.2, 0.36, 0.25); g.matiere(27); g.boite(0, T.h + 0.003, 0.05, T.l * 0.5, 0.006, T.p * 0.55, 4);
    ecran(g, 0.5, T.h + 0.24, -0.15, 0.55, 0.34, 0.08);
    uni(g, 0.75, 0.62, 0.25); g.matiere(16); g.cylindre(-0.6, T.h, -0.1, 0.08, 0.07, 0.03, 8, 1); g.cylindre(-0.6, T.h + 0.03, -0.1, 0.012, 0.012, 0.32, 5, 0);
    g.couleur(0.2, 0.55, 0.3).matiere(200); g.emissif(0.5); g.boite(-0.5, T.h + 0.34, -0.1, 0.24, 0.05, 0.1); g.emissif(0);
  };
  M.chaise = function (g, T, h) { bois(g, h, 1); chaise(g, T.l, T.p, T.h); };
  M.tabouret = function (g, T, h) { bois(g, h, 1); chaise(g, T.l, T.p, T.h, true); };
  M.fauteuil_bureau = function (g, T) {
    uni(g, 0.1, 0.1, 0.12); g.cylindre(0, 0, 0, 0.28, 0.05, 0.06, 5, 1); g.cylindre(0, 0.06, 0, 0.03, 0.03, 0.36, 5, 0);
    uni(g, 0.16, 0.17, 0.2); g.matiere(27); g.boite(0, 0.46, 0, T.l - 0.08, 0.08, T.p - 0.08); g.boite(0, 0.8, -T.p / 2 + 0.07, T.l - 0.1, 0.6, 0.08);
  };
  M.canape = M.banquette = M.fauteuil_attente = function (g, T, h) { tissu(g, h); siege(g, T.l, T.p, T.h); };
  M.fauteuil = function (g, T, h) { tissu(g, h, 2); siege(g, T.l, T.p, T.h, { accoudoir: 0.14 }); };
  M.table_basse = function (g, T, h) { bois(g, h, 2); table(g, T.l, T.p, T.h, { pied: 0.05 }); g.boite(0, 0.15, 0, T.l - 0.16, 0.025, T.p - 0.16); uni(g, 0.8, 0.3, 0.25); g.boite(0.2, T.h + 0.015, 0.05, 0.22, 0.03, 0.15); };
  M.meuble_tv = function (g, T, h) { bois(g, h, 1); caisson(g, T.l, T.p, T.h, { portes: 3, socle: 0.04 }); };
  M.bibliotheque = function (g, T, h) { bois(g, h); etagere(g, T.l, T.p, T.h, 5, h); };
  M.table_manger = M.table_reunion = function (g, T, h) { bois(g, h, 2); table(g, T.l, T.p, T.h, { pied: 0.09, rentre: 0.1 }); uni(g, 0.85, 0.85, 0.8); g.matiere(27); g.boite(0, T.h + 0.004, 0, T.l * 0.3, 0.008, T.p + 0.02, 4 | 16 | 32); };
  M.table_ronde = M.table_cafe = M.table_resto = function (g, T, h) { bois(g, h, 2); g.cylindre(0, T.h - 0.04, 0, T.l / 2, T.l / 2, 0.04, 14, 3); var c = [g.r, g.v, g.b]; g.couleur(c[0] * 0.7, c[1] * 0.7, c[2] * 0.7); g.cylindre(0, 0, 0, 0.3, 0.2, 0.04, 10, 1); g.cylindre(0, 0.04, 0, 0.05, 0.05, T.h - 0.08, 6, 0); };
  M.buffet = function (g, T, h) { bois(g, h, 3); caisson(g, T.l, T.p, T.h, { portes: 4, socle: 0.1, plateau: [g.r * 0.8, g.v * 0.8, g.b * 0.8] }); };
  M.vaisselier = function (g, T, h) { bois(g, h, 3); caisson(g, T.l, T.p, 0.9, { portes: 2, socle: 0.1 }); var c = [g.r, g.v, g.b]; g.boite(-T.l / 2 + 0.02, 1.42, -0.04, 0.04, 1.06, T.p - 0.1).boite(T.l / 2 - 0.02, 1.42, -0.04, 0.04, 1.06, T.p - 0.1).boite(0, T.h - 0.02, -0.04, T.l, 0.04, T.p - 0.08).boite(0, 1.42, -T.p / 2 + 0.03, T.l, 1.06, 0.02); g.boite(0, 1.28, -0.04, T.l - 0.08, 0.025, T.p - 0.12); g.boite(0, 1.62, -0.04, T.l - 0.08, 0.025, T.p - 0.12); uni(g, 0.9, 0.9, 0.92); for (var i = 0; i < 4; i++) { g.cylindre(-T.l / 2 + 0.25 + i * 0.27, 1.3, -0.05, 0.09, 0.09, 0.015, 8, 1); g.cylindre(-T.l / 2 + 0.25 + i * 0.27, 1.64, -0.05, 0.05, 0.035, 0.09, 7, 0); } void c; };
  M.plan_travail = function (g, T, h) { uni(g, 0.86, 0.86, 0.84); caisson(g, T.l, T.p, T.h - 0.04, { portes: 2, socle: 0.1 }); g.couleur(0.3, 0.3, 0.32).matiere(5); g.boite(0, T.h - 0.02, 0, T.l + 0.01, 0.04, T.p + 0.02); if (h > 0.5) { uni(g, 0.7, 0.2, 0.15); g.cylindre(0.2, T.h, -0.1, 0.07, 0.07, 0.16, 8, 1); } else { bois(g, h); g.boite(-0.15, T.h + 0.012, 0, 0.3, 0.024, 0.2); } };
  M.evier = function (g, T) { uni(g, 0.86, 0.86, 0.84); caisson(g, T.l, T.p, T.h - 0.04, { portes: 2, socle: 0.1 }); metal(g, 0.75); g.boite(0, T.h - 0.02, 0, T.l + 0.01, 0.04, T.p + 0.02); metal(g, 0.45); g.boite(0, T.h + 0.002, 0.03, T.l * 0.6, 0.004, T.p * 0.55, 4); metal(g, 0.8); g.cylindre(0, T.h, -T.p / 2 + 0.1, 0.02, 0.02, 0.24, 6, 1); g.boite(0, T.h + 0.23, -T.p / 2 + 0.18, 0.03, 0.03, 0.18); };
  M.cuisiniere = function (g, T) { uni(g, 0.82, 0.82, 0.84); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.08, 0.08, 0.09); g.boite(0, T.h * 0.45, T.p / 2 + 0.006, T.l - 0.1, T.h * 0.5, 0.012, 16); g.boite(0, T.h + 0.004, 0, T.l - 0.04, 0.008, T.p - 0.04, 4); uni(g, 0.2, 0.2, 0.22); [[-0.14, -0.13], [0.14, -0.13], [-0.14, 0.13], [0.14, 0.13]].forEach(function (q) { g.cylindre(q[0], T.h + 0.008, q[1], 0.09, 0.09, 0.008, 8, 1); }); metal(g, 0.7); g.boite(0, T.h * 0.76, T.p / 2 + 0.03, T.l - 0.14, 0.025, 0.03); };
  M.frigo = function (g, T) { uni(g, 0.88, 0.89, 0.9); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.6, 0.62, 0.65); g.boite(0, T.h * 0.66, T.p / 2 + 0.003, T.l - 0.02, 0.012, 0.006, 16); metal(g, 0.6); g.boite(T.l / 2 - 0.08, T.h * 0.8, T.p / 2 + 0.03, 0.03, 0.36, 0.035); g.boite(T.l / 2 - 0.08, T.h * 0.4, T.p / 2 + 0.03, 0.03, 0.5, 0.035); };
  M.ilot = function (g, T, h) { uni(g, 0.3, 0.36, 0.42); caisson(g, T.l - 0.1, T.p - 0.1, T.h - 0.05, { portes: 3, socle: 0.1 }); g.couleur(0.9, 0.9, 0.88).matiere(5); g.boite(0, T.h - 0.025, 0, T.l, 0.05, T.p); uni(g, 0.75, 0.55, 0.2); g.cylindre(-0.4, T.h, 0, 0.16, 0.12, 0.08, 10, 0); uni(g, 0.8, 0.2, 0.15); g.boule(-0.44, T.h + 0.08, 0, 0.05, 0.05, 0.05, 6, 4); uni(g, 0.9, 0.75, 0.2); g.boule(-0.36, T.h + 0.08, 0.03, 0.05, 0.05, 0.05, 6, 4); void h; };
  M.plante = function (g, T, h) { plante(g, T.h, h); };
  M.plante_haute = function (g, T, h) { plante(g, T.h, h, 0.24); };
  M.lampadaire = function (g, T) { metal(g, 0.3); g.cylindre(0, 0, 0, 0.16, 0.14, 0.03, 10, 1); g.cylindre(0, 0.03, 0, 0.015, 0.015, T.h - 0.3, 5, 0); g.couleur(0.95, 0.85, 0.6).matiere(200); g.emissif(0.7); g.cylindre(0, T.h - 0.3, 0, 0.2, 0.13, 0.3, 10, 1); g.emissif(0); };
  M.tapis = function (g, T, h) { var c = TISSUS[de(h, TISSUS.length)]; g.couleur(c[0] * 0.9, c[1] * 0.9, c[2] * 0.9).matiere(18); g.boite(0, 0.012, 0, T.l, 0.02, T.p, 4 | 1 | 2 | 16 | 32); g.couleur(c[0] * 1.3, c[1] * 1.3, c[2] * 1.1); g.boite(0, 0.014, 0, T.l - 0.3, 0.02, T.p - 0.3, 4); };
  M.coffre_fort = function (g, T) { metal(g, 0.32); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); metal(g, 0.42); g.boite(0, T.h / 2, T.p / 2 + 0.012, T.l - 0.1, T.h - 0.1, 0.024, 16 | 1 | 2 | 4 | 8); metal(g, 0.8); g.cylindre(-0.08, T.h * 0.55, T.p / 2 + 0.02, 0.07, 0.07, 0.03, 12, 1); g.boite(0.16, T.h * 0.55, T.p / 2 + 0.05, 0.03, 0.16, 0.03); };
  M.coffre_grand = function (g, T) { metal(g, 0.3); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); metal(g, 0.4); g.boite(0, T.h / 2, T.p / 2 + 0.012, T.l - 0.12, T.h - 0.12, 0.024, 16 | 1 | 2 | 4 | 8); metal(g, 0.82); g.boite(-0.2, T.h * 0.55, T.p / 2 + 0.03, 0.2, 0.2, 0.02); g.boite(0.25, T.h * 0.55, T.p / 2 + 0.05, 0.04, 0.3, 0.04); g.boite(0.25, T.h * 0.55, T.p / 2 + 0.05, 0.3, 0.04, 0.04); uni(g, 0.1, 0.8, 0.2); g.emissif(0.8); g.boite(-0.2, T.h * 0.72, T.p / 2 + 0.03, 0.05, 0.03, 0.02); g.emissif(0); };
  M.casiers_coffre = function (g, T) { metal(g, 0.5); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); var nx = 6, ny = 7, lx = (T.l - 0.06) / nx, ly = (T.h - 0.1) / ny; for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { metal(g, 0.62 + ((i + j) % 2) * 0.05); g.boite(-T.l / 2 + 0.03 + lx * (i + 0.5), 0.05 + ly * (j + 0.5), T.p / 2 + 0.006, lx - 0.016, ly - 0.016, 0.012, 16); uni(g, 0.85, 0.72, 0.3); g.boite(-T.l / 2 + 0.03 + lx * (i + 0.5), 0.05 + ly * (j + 0.5), T.p / 2 + 0.014, 0.03, 0.03, 0.008, 16); } };
  M.machine_laver = function (g, T) { uni(g, 0.9, 0.9, 0.92); machine(g, T.l, T.p, T.h, { hublot: 1 }); uni(g, 0.75, 0.76, 0.8); g.boite(0, T.h - 0.07, T.p / 2 + 0.004, T.l - 0.06, 0.09, 0.008, 16); };
  M.etabli = M.table_atelier = M.etabli_joaillier = function (g, T, h) { bois(g, h, 4); g.boite(0, T.h - 0.03, 0, T.l, 0.06, T.p); var c = [g.r, g.v, g.b]; g.couleur(c[0] * 0.7, c[1] * 0.7, c[2] * 0.7); pieds(g, T.l, T.p, T.h - 0.06, 0.08, 0.04); g.boite(0, 0.2, 0, T.l - 0.2, 0.03, T.p - 0.16); metal(g, 0.5); g.boite(-T.l * 0.3, T.h + 0.06, -0.1, 0.16, 0.12, 0.2); uni(g, 0.75, 0.15, 0.1); g.boite(T.l * 0.28, T.h + 0.05, 0.05, 0.3, 0.1, 0.16); metal(g, 0.7); g.boite(0.02, T.h + 0.012, 0.12, 0.26, 0.024, 0.04); };
  M.etagere_metal = M.porte_bagages = function (g, T, h) { metal(g, 0.48); etagere(g, T.l, T.p, T.h, 4, h, { ouvert: 1, livres: false }); };
  M.etagere_lingots = function (g, T, h) { metal(g, 0.4); etagere(g, T.l, T.p, T.h, 3, h, { ouvert: 1, vide: 1 }); };
  M.cartons = function (g, T, h) { uni(g, 0.62, 0.48, 0.3); g.boite(0, T.h * 0.3, 0, T.l - 0.04, T.h * 0.6, T.p - 0.04); g.boite(0.05, T.h * 0.8, -0.03, T.l - 0.2, T.h * 0.4, T.p - 0.2); uni(g, 0.75, 0.68, 0.5); g.boite(0, T.h * 0.6 + 0.002, 0, 0.06, 0.004, T.p - 0.04, 4); void h; };
  M.casier_vin = function (g, T, h) { bois(g, h, 3); g.boite(0, T.h / 2, -T.p / 2 + 0.02, T.l, T.h, 0.03); for (var j = 0; j <= 6; j++) g.boite(0, 0.04 + j * (T.h - 0.08) / 6, 0, T.l, 0.03, T.p); for (var i = 0; i <= 4; i++) g.boite(-T.l / 2 + i * T.l / 4, T.h / 2, 0, 0.03, T.h, T.p); uni(g, 0.12, 0.25, 0.14); for (j = 0; j < 6; j++) for (i = 0; i < 4; i++) if (h2(h, j * 7 + i) > 0.35) g.cylindre(-T.l / 2 + (i + 0.5) * T.l / 4, 0.1 + j * (T.h - 0.08) / 6, 0.03, 0.045, 0.045, 0.04, 6, 1); };
  M.tonneau = function (g, T, h) { bois(g, h, 1); g.cylindre(0, 0, 0, T.l * 0.42, T.l * 0.5, T.h * 0.5, 12, 0); g.cylindre(0, T.h * 0.5, 0, T.l * 0.5, T.l * 0.42, T.h * 0.5, 12, 1); metal(g, 0.3); g.cylindre(0, T.h * 0.2, 0, T.l * 0.47, T.l * 0.48, 0.04, 12, 0); g.cylindre(0, T.h * 0.76, 0, T.l * 0.48, T.l * 0.47, 0.04, 12, 0); };
  M.voiture = function (g, T, h) { voiture(g, T.l, T.p, T.h, h, false); };
  M.camionnette = function (g, T, h) { voiture(g, T.l, T.p, T.h, h, true); };
  M.canot = function (g, T) { uni(g, 0.85, 0.3, 0.1); g.boite(0, 0.25, 0, T.l, 0.5, T.p - 0.6); g.boite(0, 0.25, T.p / 2 - 0.15, T.l * 0.6, 0.5, 0.5); uni(g, 0.15, 0.15, 0.17); g.boite(0, 0.42, 0, T.l - 0.5, 0.2, T.p - 1.1, 4 | 1 | 2 | 16 | 32); g.boite(0, 0.55, -T.p / 2 + 0.25, 0.3, 0.6, 0.35); bois(g, 0.3); g.boite(0, 0.5, 0.4, T.l - 0.4, 0.05, 0.3); };
  M.velo = function (g, T) { uni(g, 0.08, 0.08, 0.09); g.cylindre(0, 0.33, -0.55, 0.33, 0.33, 0.04, 12, 3); g.boite(0, 0.33, -0.55, 0.05, 0.66, 0.66); g.boite(0, 0.33, 0.55, 0.05, 0.66, 0.66); uni(g, 0.75, 0.15, 0.12); g.boite(0, 0.62, 0, 0.04, 0.05, 1.0); g.boite(0, 0.8, -0.3, 0.04, 0.4, 0.04); g.boite(0, 0.85, 0.42, 0.04, 0.5, 0.04); uni(g, 0.1, 0.1, 0.1); g.boite(0, 1.0, -0.3, 0.14, 0.05, 0.24); g.boite(0, 1.08, 0.45, 0.5, 0.03, 0.03); };
  M.tondeuse = function (g, T) { uni(g, 0.8, 0.2, 0.1); g.boite(0, 0.2, 0, T.l, 0.22, T.p * 0.6); uni(g, 0.1, 0.1, 0.1); g.boite(0, 0.35, 0, 0.3, 0.15, 0.3); metal(g, 0.5); g.boite(-T.l / 2 + 0.05, 0.55, -T.p * 0.45, 0.03, 0.7, 0.03); g.boite(T.l / 2 - 0.05, 0.55, -T.p * 0.45, 0.03, 0.7, 0.03); g.boite(0, 0.9, -T.p * 0.45, T.l, 0.03, 0.03); };
  M.brouette = function (g, T) { uni(g, 0.2, 0.45, 0.25); g.boite(0, 0.4, 0, T.l, 0.3, T.p * 0.6); uni(g, 0.1, 0.1, 0.1); g.boite(0, 0.18, T.p * 0.35, 0.1, 0.36, 0.36); bois(g, 0.2); g.boite(-T.l / 2 + 0.05, 0.4, -T.p * 0.45, 0.04, 0.04, 0.5); g.boite(T.l / 2 - 0.05, 0.4, -T.p * 0.45, 0.04, 0.04, 0.5); };
  M.baignoire = function (g, T) { uni(g, 0.94, 0.94, 0.95); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.75, 0.82, 0.86); g.boite(0, T.h + 0.002, 0, T.l - 0.16, 0.004, T.p - 0.16, 4); metal(g, 0.8); g.cylindre(-T.l / 2 + 0.12, T.h, 0, 0.02, 0.02, 0.16, 6, 1); };
  M.lavabo = function (g, T, h) { uni(g, 0.9, 0.9, 0.9); caisson(g, T.l, T.p, T.h - 0.05, { portes: 2, socle: 0.08 }); uni(g, 0.95, 0.95, 0.96); g.boite(0, T.h - 0.025, 0, T.l + 0.02, 0.05, T.p + 0.02); uni(g, 0.7, 0.78, 0.82); g.boite(0, T.h + 0.002, 0.02, T.l * 0.6, 0.004, T.p * 0.5, 4); metal(g, 0.8); g.cylindre(0, T.h, -T.p / 2 + 0.08, 0.018, 0.018, 0.14, 6, 1); void h; };
  M.toilette = function (g, T) { uni(g, 0.95, 0.95, 0.96); g.boite(0, 0.2, 0.08, T.l, 0.4, T.p * 0.7); g.boite(0, 0.42, 0.08, T.l + 0.02, 0.04, T.p * 0.72); g.boite(0, 0.55, -T.p / 2 + 0.1, T.l, 0.46, 0.18); };
  M.douche = function (g, T) { uni(g, 0.92, 0.92, 0.94); g.boite(0, 0.05, 0, T.l, 0.1, T.p); metal(g, 0.75); var x = T.l / 2 - 0.02; g.boite(-x, T.h / 2, x, 0.03, T.h, 0.03).boite(x, T.h / 2, x, 0.03, T.h, 0.03).boite(x, T.h / 2, -x, 0.03, T.h, 0.03).boite(-x, T.h / 2, -x, 0.03, T.h, 0.03); g.boite(0, T.h - 0.015, x, T.l, 0.03, 0.03).boite(x, T.h - 0.015, 0, 0.03, 0.03, T.p); uni(g, 0.55, 0.7, 0.8); g.matiere(27); g.boite(0, T.h / 2, x - 0.01, T.l - 0.06, T.h - 0.1, 0.012); g.boite(x - 0.01, T.h / 2, 0, 0.012, T.h - 0.1, T.p - 0.06); };
  M.panier_chien = function (g, T) { uni(g, 0.5, 0.36, 0.2); g.matiere(27); g.boite(0, 0.08, 0, T.l, 0.16, T.p); uni(g, 0.75, 0.25, 0.25); g.matiere(27); g.boite(0, 0.165, 0, T.l - 0.14, 0.02, T.p - 0.14, 4); };
  M.console_entree = function (g, T, h) { bois(g, h, 2); table(g, T.l, T.p, T.h, { pied: 0.04 }); g.boite(0, T.h - 0.12, 0, T.l - 0.1, 0.1, T.p - 0.06); uni(g, 0.3, 0.5, 0.6); g.cylindre(0.28, T.h, 0, 0.06, 0.09, 0.2, 8, 0); };
  M.porte_manteau = function (g, T) { bois(g, 0.6); g.cylindre(0, 0, 0, 0.2, 0.05, 0.05, 6, 1); g.cylindre(0, 0.05, 0, 0.025, 0.025, T.h - 0.05, 6, 1); g.boite(0, T.h - 0.15, 0, 0.4, 0.03, 0.03); g.boite(0, T.h - 0.15, 0, 0.03, 0.03, 0.4); uni(g, 0.25, 0.3, 0.42); g.matiere(27); g.boite(0.16, T.h - 0.55, 0, 0.12, 0.75, 0.3); };
  M.horloge_parquet = function (g, T, h) { bois(g, h, 3); g.boite(0, 0.2, 0, T.l, 0.4, T.p); g.boite(0, 1.0, 0, T.l - 0.1, 1.2, T.p - 0.06); g.boite(0, 1.8, 0, T.l, 0.4, T.p); uni(g, 0.95, 0.93, 0.85); g.cylindre(0, 1.8, T.p / 2 - 0.0, 0.16, 0.16, 0.02, 12, 1); uni(g, 0.85, 0.7, 0.3); g.boite(0, 1.0, T.p / 2 - 0.02, 0.04, 0.7, 0.02); g.cylindre(0, 0.62, T.p / 2 - 0.03, 0.07, 0.07, 0.02, 8, 1); };
  M.coffre_jouets = function (g, T, h) { var c = TISSUS[de(h, TISSUS.length)]; uni(g, c[0], c[1], c[2]); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, c[0] * 1.3, c[1] * 1.3, c[2] * 1.3); g.boite(0, T.h + 0.02, 0, T.l + 0.03, 0.04, T.p + 0.03); uni(g, 0.9, 0.8, 0.2); g.boule(-0.2, T.h + 0.12, 0, 0.09, 0.09, 0.09, 6, 4); uni(g, 0.2, 0.5, 0.8); g.boite(0.2, T.h + 0.1, 0.05, 0.14, 0.14, 0.14); };
  M.piano = function (g, T) { uni(g, 0.06, 0.06, 0.07); g.boite(0, T.h / 2 + 0.1, -0.1, T.l, T.h - 0.2, T.p - 0.2); g.boite(0, 0.72, T.p / 2 - 0.14, T.l, 0.06, 0.28); g.boite(-T.l / 2 + 0.05, 0.36, T.p / 2 - 0.1, 0.08, 0.72, 0.1); g.boite(T.l / 2 - 0.05, 0.36, T.p / 2 - 0.1, 0.08, 0.72, 0.1); uni(g, 0.95, 0.95, 0.92); g.boite(0, 0.76, T.p / 2 - 0.1, T.l - 0.16, 0.02, 0.14, 4 | 16); };
  M.billard = function (g, T, h) { bois(g, h, 3); g.boite(0, T.h - 0.1, 0, T.l, 0.2, T.p); pieds(g, T.l, T.p, T.h - 0.2, 0.14, 0.12); uni(g, 0.1, 0.42, 0.25); g.matiere(27); g.boite(0, T.h + 0.003, 0, T.l - 0.22, 0.006, T.p - 0.22, 4); uni(g, 0.95, 0.95, 0.9); g.boule(0.3, T.h + 0.035, 0.1, 0.03, 0.03, 0.03, 6, 4); uni(g, 0.8, 0.1, 0.1); g.boule(-0.5, T.h + 0.035, -0.2, 0.03, 0.03, 0.03, 6, 4); uni(g, 0.9, 0.7, 0.1); g.boule(-0.2, T.h + 0.035, 0.3, 0.03, 0.03, 0.03, 6, 4); };
  M.bar = M.comptoir_accueil = M.guichet = function (g, T, h) { bois(g, h, 3); caisson(g, T.l, T.p - 0.12, T.h - 0.05, { socle: 0.1 }); g.couleur(0.2, 0.2, 0.22).matiere(5); g.boite(0, T.h - 0.025, 0, T.l + 0.06, 0.05, T.p); metal(g, 0.7); g.boite(0, 0.2, T.p / 2 - 0.02, T.l - 0.2, 0.03, 0.03); ecran(g, T.l * 0.28, T.h + 0.2, 0, 0.36, 0.28, 0.1); };
  M.cheminee = function (g, T) { g.couleur(0.8, 0.78, 0.74).matiere(5); g.boite(-T.l / 2 + 0.14, 0.55, 0, 0.28, 1.1, T.p); g.boite(T.l / 2 - 0.14, 0.55, 0, 0.28, 1.1, T.p); g.boite(0, 1.0, 0, T.l - 0.56, 0.2, T.p); g.boite(0, T.h - 0.04, 0.03, T.l + 0.12, 0.08, T.p + 0.08); uni(g, 0.05, 0.04, 0.04); g.boite(0, 0.45, -T.p / 2 + 0.05, T.l - 0.56, 0.9, 0.06, 16); uni(g, 0.2, 0.12, 0.08); g.cylindre(-0.15, 0.06, 0.02, 0.06, 0.06, 0.1, 6, 1); g.boite(0, 0.07, 0, 0.5, 0.1, 0.12); };
  // Tableau : seulement le clou et la trace sur le mur ; la toile est dessinée à part (objet de valeur ou simple décor).
  M.cadre = function (g) { metal(g, 0.5); g.boite(0, 1.78, 0.01, 0.02, 0.02, 0.03); };
  M.miroir = function (g, T) { uni(g, 0.65, 0.5, 0.22); g.boite(0, 1.5, 0, T.l, T.h, 0.035); g.couleur(0.55, 0.62, 0.68).matiere(16); g.emissif(0.06); g.boite(0, 1.5, 0.02, T.l - 0.08, T.h - 0.08, 0.004, 16); g.emissif(0); };
  M.horloge_murale = function (g, T) { uni(g, 0.2, 0.14, 0.1); g.boite(0, 1.8, 0, T.l, T.h, 0.05); uni(g, 0.95, 0.93, 0.85); g.boite(0, 1.8, 0.03, T.l - 0.1, T.h - 0.1, 0.004, 16); uni(g, 0.1, 0.1, 0.1); g.boite(0, 1.86, 0.035, 0.015, 0.16, 0.003, 16); g.boite(0.05, 1.8, 0.035, 0.12, 0.015, 0.003, 16); };
  M.bouee = function (g, T) { uni(g, 0.9, 0.3, 0.15); g.boite(0, 1.5, 0, T.l, T.l, 0.1); uni(g, 0.95, 0.95, 0.95); g.boite(0, 1.5, 0.06, T.l * 0.55, T.l * 0.55, 0.005, 16); };
  M.clavier_alarme = function (g, T) { uni(g, 0.85, 0.86, 0.88); g.boite(0, 1.4, 0, T.l - 0.06, T.h - 0.06, 0.05); uni(g, 0.15, 0.3, 0.2); g.emissif(0.5); g.boite(0, 1.5, 0.028, 0.16, 0.07, 0.004, 16); g.emissif(0); uni(g, 0.3, 0.3, 0.32); for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) g.boite(-0.05 + i * 0.05, 1.42 - j * 0.045, 0.028, 0.035, 0.03, 0.006, 16); };
  M.tableau_electrique = function (g, T) { metal(g, 0.55); g.boite(0, 1.45, 0, T.l, T.h, 0.14); metal(g, 0.65); g.boite(0, 1.45, 0.075, T.l - 0.06, T.h - 0.06, 0.01, 16); uni(g, 0.9, 0.75, 0.1); g.boite(0, 1.7, 0.082, 0.14, 0.12, 0.004, 16); uni(g, 0.1, 0.1, 0.1); g.boite(0.2, 1.45, 0.09, 0.03, 0.14, 0.03); };
  M.boitier_laser = M.boitier_camera = M.boitier_vitrine = function (g, T, h, cle) { metal(g, 0.5); g.boite(0, 1.4, 0, T.l, T.h, 0.12); var c = cle === 'boitier_laser' ? [0.9, 0.1, 0.1] : cle === 'boitier_camera' ? [0.1, 0.5, 0.9] : [0.9, 0.7, 0.1]; uni(g, c[0], c[1], c[2]); g.emissif(0.7); g.boite(0, 1.52, 0.062, 0.2, 0.08, 0.004, 16); g.emissif(0); uni(g, 0.15, 0.15, 0.16); g.boite(0, 1.34, 0.062, 0.24, 0.16, 0.008, 16); };
  M.applique = function (g, T) { metal(g, 0.4); g.boite(0, 2.0, 0, 0.1, 0.16, 0.06); g.couleur(1, 0.9, 0.65).matiere(200); g.emissif(0.8); g.cylindre(0, 1.95, 0.1, 0.07, 0.11, 0.2, 8, 3); g.emissif(0); };
  M.lustre = function (g, T) { metal(g, 0.7); g.cylindre(0, 2.2, 0, 0.02, 0.02, 0.5, 5, 0); g.cylindre(0, 2.1, 0, 0.4, 0.3, 0.06, 10, 3); g.couleur(1, 0.9, 0.65).matiere(200); g.emissif(0.8); for (var i = 0; i < 6; i++) g.boule(Math.cos(i * 1.047) * 0.34, 2.18, Math.sin(i * 1.047) * 0.34, 0.05, 0.07, 0.05, 6, 4); g.emissif(0); };
  // dehors
  M.arbre = function (g, T, h) { arbre(g, T.h * (0.8 + h * 0.4), h, false); };
  M.sapin = function (g, T, h) { arbre(g, T.h * (0.8 + h * 0.4), h, true); };
  M.buisson = function (g, T, h) { g.couleur(0.14 + h * 0.08, 0.36 + h2(h, 2) * 0.12, 0.15).matiere(26); g.boule(0, 0.5, 0, 0.6, 0.6, 0.6, 7, 4); g.boule(0.3, 0.38, 0.2, 0.42, 0.42, 0.42, 6, 4); g.boule(-0.28, 0.42, -0.2, 0.46, 0.46, 0.46, 6, 4); };
  M.haie_bloc = function (g, T) { g.couleur(0.12, 0.34, 0.14).matiere(26); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); };
  M.banc = M.banc_musee = function (g, T, h) { if (T.h < 0.6) { uni(g, 0.18, 0.16, 0.16); g.matiere(27); g.boite(0, T.h - 0.06, 0, T.l, 0.12, T.p); metal(g, 0.3); g.boite(-T.l / 2 + 0.15, (T.h - 0.12) / 2, 0, 0.06, T.h - 0.12, T.p - 0.1); g.boite(T.l / 2 - 0.15, (T.h - 0.12) / 2, 0, 0.06, T.h - 0.12, T.p - 0.1); return; } bois(g, h, 2); for (var i = 0; i < 3; i++) g.boite(0, 0.45, -0.14 + i * 0.14, T.l, 0.04, 0.11); g.boite(0, 0.72, -T.p / 2 + 0.04, T.l, 0.11, 0.035); g.boite(0, 0.56, -T.p / 2 + 0.04, T.l, 0.08, 0.035); metal(g, 0.25); g.boite(-T.l / 2 + 0.14, 0.4, -0.02, 0.05, 0.8, T.p - 0.06); g.boite(T.l / 2 - 0.14, 0.4, -0.02, 0.05, 0.8, T.p - 0.06); };
  M.lampadaire_rue = function (g, T) { metal(g, 0.22); g.cylindre(0, 0, 0, 0.12, 0.07, 0.5, 8, 0); g.cylindre(0, 0.5, 0, 0.055, 0.045, T.h - 0.7, 6, 0); g.boite(0, T.h - 0.2, 0.25, 0.08, 0.06, 0.6); g.boite(0, T.h - 0.26, 0.5, 0.24, 0.1, 0.4); g.couleur(1, 0.9, 0.62).matiere(0); g.emissif(1); g.boite(0, T.h - 0.32, 0.5, 0.18, 0.03, 0.32, 8 | 1 | 2 | 16 | 32); g.emissif(0); };
  M.borne_jardin = function (g, T) { metal(g, 0.2); g.cylindre(0, 0, 0, 0.05, 0.05, T.h - 0.12, 6, 0); g.couleur(1, 0.92, 0.7).matiere(0); g.emissif(1); g.cylindre(0, T.h - 0.12, 0, 0.06, 0.06, 0.1, 6, 1); g.emissif(0); metal(g, 0.2); g.cylindre(0, T.h - 0.02, 0, 0.08, 0.02, 0.04, 6, 1); };
  M.table_jardin = function (g, T) { uni(g, 0.9, 0.9, 0.88); g.cylindre(0, T.h - 0.03, 0, T.l / 2, T.l / 2, 0.03, 12, 3); g.cylindre(0, 0, 0, 0.04, 0.04, T.h, 6, 0); g.cylindre(0, 0, 0, 0.3, 0.26, 0.03, 8, 1); uni(g, 0.8, 0.3, 0.2); g.matiere(27); g.cylindre(0, 2.05, 0, 1.3, 0.05, 0.3, 10, 2); metal(g, 0.4); g.cylindre(0, T.h, 0, 0.02, 0.02, 1.4, 5, 0); };
  M.chaise_longue = M.transat = function (g, T, h) { bois(g, h, 4); g.boite(0, 0.28, 0.15, T.l, 0.05, T.p - 0.5); pieds(g, T.l, T.p - 0.5, 0.26, 0.05, 0.02); var c = TISSUS[de(h, TISSUS.length)]; uni(g, c[0], c[1], c[2]); g.matiere(27); g.boite(0, 0.33, 0.15, T.l - 0.06, 0.06, T.p - 0.56); g.boite(0, 0.56, -T.p / 2 + 0.3, T.l - 0.06, 0.5, 0.07); };
  M.barbecue = function (g, T) { uni(g, 0.1, 0.1, 0.11); g.cylindre(0, 0.6, 0, 0.3, 0.33, 0.25, 10, 0); g.cylindre(0, 0.85, 0, 0.33, 0.1, 0.16, 10, 1); metal(g, 0.4); g.cylindre(-0.18, 0, -0.12, 0.015, 0.015, 0.62, 4, 0); g.cylindre(0.18, 0, -0.12, 0.015, 0.015, 0.62, 4, 0); g.cylindre(0, 0, 0.2, 0.015, 0.015, 0.62, 4, 0); };
  M.parasol = function (g, T) { metal(g, 0.5); g.cylindre(0, 0, 0, 0.025, 0.025, T.h, 5, 0); uni(g, 0.85, 0.8, 0.6); g.matiere(27); g.cylindre(0, T.h - 0.35, 0, 1.3, 0.04, 0.35, 10, 2); };
  M.bac_fleurs = function (g, T, h) { uni(g, 0.5, 0.42, 0.36); g.boite(0, T.h * 0.4, 0, T.l, T.h * 0.8, T.p); g.couleur(0.18, 0.4, 0.16).matiere(26); g.boite(0, T.h * 0.86, 0, T.l - 0.08, 0.14, T.p - 0.08); for (var i = 0; i < 5; i++) { var c = [[0.9, 0.3, 0.4], [0.95, 0.8, 0.2], [0.8, 0.4, 0.8], [0.95, 0.95, 0.9]][de(h + i * 0.31, 4)]; uni(g, c[0], c[1], c[2]); g.boule(-T.l / 2 + 0.15 + i * (T.l - 0.3) / 4, T.h + 0.04, (h2(h, i) - 0.5) * 0.2, 0.06, 0.06, 0.06, 5, 3); } };
  M.niche = function (g, T) { uni(g, 0.6, 0.3, 0.2); g.matiere(13); g.boite(0, 0.35, 0, T.l, 0.7, T.p); uni(g, 0.3, 0.3, 0.33); g.boite(0, 0.78, 0, T.l + 0.14, 0.16, T.p + 0.1); uni(g, 0.05, 0.05, 0.05); g.boite(0, 0.28, T.p / 2 + 0.003, 0.4, 0.5, 0.006, 16); };
  M.statue_jardin = M.statue_grande = function (g, T, h) { g.couleur(0.82, 0.8, 0.76).matiere(5); g.boite(0, 0.25, 0, T.l - 0.1, 0.5, T.p - 0.1); g.cylindre(0, 0.5, 0, 0.2, 0.16, T.h * 0.42, 8, 0); g.boule(0, T.h * 0.7, 0, 0.24, 0.3, 0.2, 8, 5); g.boule(0, T.h * 0.88, 0, 0.13, 0.15, 0.13, 8, 5); g.boite(-0.28, T.h * 0.7, 0.05, 0.1, 0.5, 0.12); g.boite(0.3, T.h * 0.78, 0.1, 0.1, 0.12, 0.4); void h; };
  M.fontaine = function (g, T) { g.couleur(0.7, 0.68, 0.64).matiere(14); g.cylindre(0, 0, 0, T.l / 2, T.l / 2, 0.45, 14, 1); g.couleur(0.1, 0.3, 0.42).matiere(17); g.cylindre(0, 0.4, 0, T.l / 2 - 0.12, T.l / 2 - 0.12, 0.06, 14, 1); g.couleur(0.7, 0.68, 0.64).matiere(5); g.cylindre(0, 0.4, 0, 0.14, 0.1, 0.7, 8, 0); g.cylindre(0, 1.1, 0, 0.4, 0.12, 0.12, 10, 1); };
  M.poubelle = function (g, T) { uni(g, 0.15, 0.32, 0.2); g.boite(0, T.h * 0.45, 0, T.l - 0.06, T.h * 0.9, T.p - 0.06); uni(g, 0.12, 0.26, 0.16); g.boite(0, T.h * 0.94, 0, T.l, 0.08, T.p); uni(g, 0.05, 0.05, 0.05); g.boite(-T.l / 2 + 0.06, 0.1, -T.p / 2 + 0.06, 0.06, 0.2, 0.2); g.boite(T.l / 2 - 0.06, 0.1, -T.p / 2 + 0.06, 0.06, 0.2, 0.2); };
  M.boite_lettres = function (g, T) { metal(g, 0.3); g.cylindre(0, 0, 0, 0.04, 0.04, T.h - 0.3, 6, 0); uni(g, 0.85, 0.75, 0.2); g.boite(0, T.h - 0.15, 0, T.l, 0.3, T.p); uni(g, 0.1, 0.1, 0.1); g.boite(0, T.h - 0.08, T.p / 2 + 0.003, T.l - 0.1, 0.03, 0.006, 16); };
  M.serre_bac = function (g, T, h) { bois(g, h, 4); table(g, T.l, T.p, T.h, { pied: 0.06 }); g.couleur(0.2, 0.44, 0.18).matiere(26); for (var i = 0; i < 4; i++) g.boule(-T.l / 2 + 0.25 + i * (T.l - 0.5) / 3, T.h + 0.16, 0, 0.14, 0.16, 0.14, 5, 3); };
  // musée, banque, boutiques
  M.vitrine_table = function (g, T, h) { vitrineSocle(g, T.l, T.p, T.h, false, h); };
  M.vitrine_haute = function (g, T, h) { vitrineSocle(g, T.l, T.p, T.h, true, h); };
  M.vitrine_murale = function (g, T, h) { vitrineSocle(g, T.l, T.p, T.h, true, h); metal(g, 0.75); g.boite(0, 1.02, 0, T.l - 0.06, 0.02, T.p - 0.06); };
  M.socle = function (g, T) { g.couleur(0.88, 0.87, 0.84).matiere(5); g.boite(0, 0.04, 0, T.l, 0.08, T.p); g.boite(0, T.h / 2, 0, T.l - 0.12, T.h - 0.08, T.p - 0.12); g.boite(0, T.h - 0.03, 0, T.l - 0.04, 0.06, T.p - 0.04); };
  M.socle_bas = M.palette = function (g, T, h, cle) { if (cle === 'palette') { bois(g, 0.8); g.boite(0, T.h - 0.02, 0, T.l, 0.04, T.p); g.boite(-T.l * 0.4, T.h / 2 - 0.02, 0, 0.1, T.h - 0.04, T.p); g.boite(T.l * 0.4, T.h / 2 - 0.02, 0, 0.1, T.h - 0.04, T.p); g.boite(0, T.h / 2 - 0.02, 0, 0.1, T.h - 0.04, T.p); return; } g.couleur(0.2, 0.2, 0.22).matiere(5); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.5, 0.1, 0.12); g.matiere(27); g.boite(0, T.h + 0.004, 0, T.l - 0.16, 0.008, T.p - 0.16, 4); };
  M.socle_rare = function (g, T) { g.couleur(0.12, 0.12, 0.14).matiere(5); g.boite(0, 0.05, 0, T.l + 0.1, 0.1, T.p + 0.1); g.boite(0, 0.5, 0, T.l - 0.1, 0.8, T.p - 0.1); uni(g, 0.75, 0.6, 0.25); g.matiere(16); g.boite(0, 0.93, 0, T.l, 0.06, T.p); uni(g, 0.45, 0.06, 0.1); g.matiere(27); g.boite(0, 0.98, 0, T.l - 0.1, 0.05, T.p - 0.1); g.couleur(1, 0.95, 0.8).matiere(0); g.emissif(0.9); g.boite(0, 0.962, T.p / 2 + 0.002, T.l - 0.2, 0.012, 0.004, 16); g.emissif(0); };
  M.cordon = function (g, T) { uni(g, 0.75, 0.6, 0.25); g.matiere(16); g.cylindre(-T.l / 2 + 0.1, 0, 0, 0.12, 0.03, 0.04, 8, 1); g.cylindre(-T.l / 2 + 0.1, 0.04, 0, 0.022, 0.022, T.h - 0.04, 6, 1); g.cylindre(T.l / 2 - 0.1, 0, 0, 0.12, 0.03, 0.04, 8, 1); g.cylindre(T.l / 2 - 0.1, 0.04, 0, 0.022, 0.022, T.h - 0.04, 6, 1); uni(g, 0.6, 0.08, 0.12); g.matiere(27); g.boite(0, T.h - 0.16, 0, T.l - 0.2, 0.05, 0.05); };
  M.panneau_info = function (g, T) { metal(g, 0.3); g.cylindre(0, 0, 0, 0.16, 0.04, 0.03, 8, 1); g.cylindre(0, 0.03, 0, 0.02, 0.02, T.h - 0.4, 5, 0); uni(g, 0.92, 0.92, 0.88); g.boite(0, T.h - 0.2, 0, T.l - 0.2, 0.4, 0.03); uni(g, 0.2, 0.25, 0.35); g.boite(0, T.h - 0.1, 0.017, T.l - 0.3, 0.08, 0.002, 16); uni(g, 0.5, 0.5, 0.5); g.boite(0, T.h - 0.24, 0.017, T.l - 0.3, 0.12, 0.002, 16); };
  M.caisse_bois = function (g, T, h) { bois(g, h, 4); g.boite(0, T.h / 2, 0, T.l - 0.06, T.h - 0.02, T.p - 0.06); var c = [g.r, g.v, g.b]; g.couleur(c[0] * 0.75, c[1] * 0.75, c[2] * 0.75); var x = T.l / 2 - 0.05; g.boite(-x, T.h / 2, 0, 0.1, T.h, T.p).boite(x, T.h / 2, 0, 0.1, T.h, T.p); g.boite(0, T.h - 0.04, 0, T.l, 0.08, T.p); g.boite(0, 0.04, 0, T.l, 0.08, T.p); };
  M.caisses_pile = function (g, T, h) { M.caisse_bois(g, { l: T.l, p: T.p, h: 1.0 }, h); g.oy += 1.0; M.caisse_bois(g, { l: T.l * 0.85, p: T.p * 0.85, h: 0.9 }, h + 0.3); g.oy -= 1.0; };
  M.casiers = function (g, T, h) { var c = [[0.3, 0.42, 0.55], [0.5, 0.52, 0.55], [0.55, 0.3, 0.25], [0.3, 0.45, 0.35]][de(h, 4)]; g.couleur(c[0], c[1], c[2]).matiere(16); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); var n = 3, lx = (T.l - 0.04) / n; for (var i = 0; i < n; i++) { g.couleur(c[0] * 1.12, c[1] * 1.12, c[2] * 1.12); g.boite(-T.l / 2 + 0.02 + lx * (i + 0.5), T.h / 2, T.p / 2 + 0.006, lx - 0.02, T.h - 0.1, 0.012, 16 | 1 | 2); uni(g, 0.1, 0.1, 0.1); g.boite(-T.l / 2 + 0.02 + lx * (i + 0.5), T.h - 0.25, T.p / 2 + 0.014, lx * 0.5, 0.08, 0.004, 16); metal(g, 0.8); g.boite(-T.l / 2 + 0.02 + lx * (i + 0.85), T.h / 2, T.p / 2 + 0.02, 0.02, 0.08, 0.02); } };
  M.pupitre_securite = function (g, T) { metal(g, 0.28); caisson(g, T.l, T.p, 0.8, { socle: 0.08 }); g.boite(0, 0.85, 0.1, T.l, 0.1, T.p - 0.2); for (var i = 0; i < 4; i++) ecran(g, -T.l / 2 + 0.3 + i * (T.l - 0.6) / 3, 1.1, -T.p / 2 + 0.16, (T.l - 0.3) / 4, 0.34, 0.55); uni(g, 0.9, 0.2, 0.1); g.emissif(0.8); g.boite(-0.4, 0.905, 0.2, 0.05, 0.012, 0.05, 4); g.emissif(0); uni(g, 0.2, 0.8, 0.3); g.emissif(0.8); g.boite(-0.2, 0.905, 0.2, 0.05, 0.012, 0.05, 4); g.emissif(0); uni(g, 0.15, 0.15, 0.16); g.boite(0.3, 0.908, 0.18, 0.4, 0.016, 0.14, 4 | 16); };
  M.distributeur = function (g, T, h) { var c = [[0.7, 0.12, 0.12], [0.12, 0.3, 0.6], [0.16, 0.16, 0.18]][de(h, 3)]; uni(g, c[0], c[1], c[2]); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.75, 0.85, 0.9); g.emissif(0.45); g.boite(-0.1, T.h * 0.6, T.p / 2 + 0.004, T.l - 0.36, T.h * 0.6, 0.008, 16); g.emissif(0); uni(g, 0.1, 0.1, 0.1); g.boite(0.3, T.h * 0.6, T.p / 2 + 0.004, 0.16, 0.3, 0.008, 16); g.boite(-0.1, 0.25, T.p / 2 + 0.004, T.l - 0.36, 0.16, 0.008, 16); };
  M.presentoir = function (g, T, h) { bois(g, h, 4); etagere(g, T.l, T.p, T.h, 3, h, { ouvert: 1, livres: false }); };
  M.squelette = function (g, T) { g.couleur(0.2, 0.2, 0.22).matiere(5); g.boite(0, 0.1, 0, T.l, 0.2, T.p); g.couleur(0.88, 0.84, 0.72).matiere(0); var i; for (i = 0; i < 9; i++) g.boite(-1.5 + i * 0.36, 1.5 + Math.sin(i * 0.4) * 0.25, 0, 0.3, 0.14, 0.14); for (i = 0; i < 6; i++) { g.boite(-0.9 + i * 0.3, 1.2, 0.22, 0.05, 0.6, 0.05); g.boite(-0.9 + i * 0.3, 1.2, -0.22, 0.05, 0.6, 0.05); } g.boite(1.75, 2.0, 0, 0.6, 0.35, 0.32); g.boite(2.0, 1.86, 0, 0.5, 0.1, 0.26); g.boite(-0.9, 0.75, 0.3, 0.12, 1.1, 0.12); g.boite(-0.9, 0.75, -0.3, 0.12, 1.1, 0.12); g.boite(0.6, 0.75, 0.3, 0.12, 1.1, 0.12); g.boite(0.6, 0.75, -0.3, 0.12, 1.1, 0.12); metal(g, 0.3); g.cylindre(-0.2, 0.2, 0, 0.03, 0.03, 1.2, 5, 0); g.cylindre(1.2, 0.2, 0, 0.03, 0.03, 1.4, 5, 0); };
  M.chevalet = function (g, T, h) { bois(g, h, 4); g.boite(-0.25, T.h / 2, 0, 0.05, T.h, 0.05); g.boite(0.25, T.h / 2, 0, 0.05, T.h, 0.05); g.boite(0, T.h / 2 - 0.1, -0.22, 0.05, T.h - 0.2, 0.05); g.boite(0, 0.75, 0.05, 0.7, 0.05, 0.08); };
  M.classeur = function (g, T) { metal(g, 0.55); caisson(g, T.l, T.p, T.h, { tiroirs: 4, socle: 0.04 }); };
  M.chariot_billets = M.chariot_jetons = function (g, T) { metal(g, 0.6); g.boite(0, T.h - 0.02, 0, T.l, 0.03, T.p); g.boite(0, 0.42, 0, T.l, 0.03, T.p); pieds(g, T.l, T.p, T.h, 0.03, 0); uni(g, 0.08, 0.08, 0.08); g.cylindre(-T.l / 2 + 0.06, 0, -T.p / 2 + 0.06, 0.05, 0.05, 0.05, 6, 1); g.cylindre(T.l / 2 - 0.06, 0, T.p / 2 - 0.06, 0.05, 0.05, 0.05, 6, 1); };
  M.table_comptage = function (g, T) { metal(g, 0.55); table(g, T.l, T.p, T.h, { pied: 0.06 }); uni(g, 0.2, 0.2, 0.22); g.boite(T.l * 0.36, T.h + 0.1, -0.1, 0.3, 0.2, 0.3); uni(g, 0.2, 0.7, 0.3); g.emissif(0.6); g.boite(T.l * 0.36, T.h + 0.16, 0.052, 0.2, 0.05, 0.004, 16); g.emissif(0); };
  M.photocopieur = function (g, T) { uni(g, 0.85, 0.85, 0.87); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.2, 0.2, 0.22); g.boite(0, T.h + 0.02, 0, T.l - 0.1, 0.04, T.p - 0.1); uni(g, 0.2, 0.6, 0.8); g.emissif(0.5); g.boite(T.l * 0.3, T.h * 0.85, T.p / 2 + 0.004, 0.14, 0.08, 0.008, 16); g.emissif(0); };
  // yacht, casino, train
  M.table_carte = function (g, T, h) { bois(g, h, 2); table(g, T.l, T.p, T.h, { pied: 0.07 }); uni(g, 0.85, 0.8, 0.65); g.boite(0, T.h + 0.003, 0, T.l - 0.2, 0.006, T.p - 0.2, 4); uni(g, 0.3, 0.45, 0.6); g.boite(0.1, T.h + 0.007, 0.05, T.l * 0.3, 0.002, T.p * 0.3, 4); };
  M.console_navigation = function (g, T) { uni(g, 0.85, 0.86, 0.88); caisson(g, T.l, T.p, T.h - 0.2, { socle: 0.06 }); g.boite(0, T.h - 0.1, -0.08, T.l, 0.2, T.p - 0.16); for (var i = 0; i < 3; i++) ecran(g, -0.7 + i * 0.5, T.h - 0.02, -0.05, 0.4, 0.26, 0.5); bois(g, 0.4); g.cylindre(0.85, T.h - 0.2, 0.2, 0.26, 0.26, 0.04, 12, 3); metal(g, 0.7); g.cylindre(0.85, T.h - 0.2, 0.2, 0.04, 0.04, 0.12, 6, 1); };
  M.jacuzzi = function (g, T) { uni(g, 0.9, 0.9, 0.92); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); g.couleur(0.2, 0.5, 0.6).matiere(17); g.emissif(0.15); g.boite(0, T.h + 0.002, 0, T.l - 0.3, 0.004, T.p - 0.3, 4); g.emissif(0); };
  M.moteur = function (g, T) { metal(g, 0.35); g.boite(0, 0.5, 0, T.l, 0.8, T.p - 0.2); metal(g, 0.5); g.cylindre(-0.6, 0.9, 0, 0.25, 0.25, 0.5, 10, 1); g.cylindre(0.1, 0.9, 0, 0.25, 0.25, 0.5, 10, 1); g.cylindre(0.8, 0.9, 0, 0.2, 0.2, 0.4, 10, 1); uni(g, 0.8, 0.5, 0.1); g.boite(0, 0.9, T.p / 2 - 0.12, T.l - 0.3, 0.08, 0.08); uni(g, 0.8, 0.1, 0.1); g.emissif(0.7); g.boite(-0.9, 0.7, T.p / 2 - 0.09, 0.06, 0.06, 0.01, 16); g.emissif(0); };
  M.coffre_marin = M.sac_postal = function (g, T, h, cle) { if (cle === 'sac_postal') { uni(g, 0.55, 0.5, 0.4); g.matiere(27); g.boule(0, T.h * 0.45, 0, T.l * 0.48, T.h * 0.5, T.p * 0.48, 8, 5); g.cylindre(0, T.h * 0.8, 0, 0.14, 0.2, 0.16, 6, 1); return; } bois(g, h, 1); g.boite(0, T.h * 0.4, 0, T.l, T.h * 0.8, T.p); g.boite(0, T.h * 0.88, 0, T.l + 0.02, T.h * 0.2, T.p + 0.02); metal(g, 0.5); g.boite(-T.l * 0.3, T.h / 2, 0, 0.06, T.h + 0.02, T.p + 0.03); g.boite(T.l * 0.3, T.h / 2, 0, 0.06, T.h + 0.02, T.p + 0.03); uni(g, 0.8, 0.65, 0.25); g.boite(0, T.h * 0.72, T.p / 2 + 0.015, 0.1, 0.12, 0.03); };
  M.table_roulette = function (g, T, h) { bois(g, h, 3); g.boite(0, T.h - 0.08, 0, T.l, 0.16, T.p); pieds(g, T.l, T.p, T.h - 0.16, 0.14, 0.2); uni(g, 0.08, 0.38, 0.22); g.matiere(27); g.boite(0.25, T.h + 0.003, 0, T.l - 1.0, 0.006, T.p - 0.22, 4); bois(g, 0.1); g.cylindre(-T.l / 2 + 0.55, T.h, 0, 0.42, 0.42, 0.06, 16, 1); uni(g, 0.1, 0.1, 0.1); g.cylindre(-T.l / 2 + 0.55, T.h + 0.06, 0, 0.34, 0.3, 0.02, 16, 1); uni(g, 0.75, 0.6, 0.25); g.cylindre(-T.l / 2 + 0.55, T.h + 0.08, 0, 0.05, 0.03, 0.08, 8, 1); };
  M.table_cartes = function (g, T, h) { bois(g, h, 3); g.boite(0, T.h - 0.07, 0, T.l, 0.14, T.p); g.cylindre(0, 0, 0, 0.4, 0.3, 0.06, 10, 1); g.cylindre(0, 0.06, 0, 0.12, 0.12, T.h - 0.2, 8, 0); uni(g, 0.1, 0.36, 0.5); g.matiere(27); g.boite(0, T.h + 0.003, 0, T.l - 0.2, 0.006, T.p - 0.2, 4); uni(g, 0.95, 0.95, 0.92); g.boite(-0.3, T.h + 0.008, 0.1, 0.06, 0.002, 0.09, 4); g.boite(-0.2, T.h + 0.008, 0.12, 0.06, 0.002, 0.09, 4); };
  M.machine_sous = function (g, T, h) { var c = [[0.7, 0.1, 0.15], [0.15, 0.2, 0.6], [0.6, 0.45, 0.1], [0.4, 0.1, 0.5]][de(h, 4)]; uni(g, c[0], c[1], c[2]); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.9, 0.9, 0.7); g.emissif(0.7); g.boite(0, T.h * 0.66, T.p / 2 + 0.004, T.l - 0.14, 0.28, 0.008, 16); g.emissif(0); uni(g, 1, 0.8, 0.2); g.emissif(0.9); g.boite(0, T.h - 0.12, T.p / 2 + 0.004, T.l - 0.1, 0.14, 0.008, 16); g.emissif(0); metal(g, 0.7); g.boite(0, T.h * 0.42, T.p / 2 + 0.06, T.l - 0.1, 0.05, 0.14); g.cylindre(T.l / 2 + 0.03, T.h * 0.5, 0, 0.02, 0.02, 0.35, 5, 1); uni(g, 0.85, 0.1, 0.1); g.boule(T.l / 2 + 0.03, T.h * 0.5 + 0.38, 0, 0.045, 0.045, 0.045, 6, 4); };
  M.scene = function (g, T) { bois(g, 0.5); g.boite(0, T.h / 2, 0, T.l, T.h, T.p); uni(g, 0.5, 0.06, 0.1); g.matiere(27); g.boite(0, T.h + 0.003, 0, T.l - 0.1, 0.006, T.p - 0.1, 4); metal(g, 0.7); g.cylindre(0.8, T.h, 0.4, 0.02, 0.02, 1.3, 5, 0); uni(g, 0.1, 0.1, 0.1); g.boule(0.8, T.h + 1.34, 0.4, 0.05, 0.06, 0.05, 6, 4); };
  M.banquette_train = function (g, T, h) { var c = [[0.2, 0.3, 0.5], [0.5, 0.2, 0.2], [0.25, 0.42, 0.3]][de(h, 3)]; g.couleur(c[0], c[1], c[2]).matiere(27); g.boite(0, 0.22, 0.06, T.l - 0.04, 0.44, T.p - 0.14); g.boite(0, 0.68, -T.p / 2 + 0.07, T.l - 0.04, 0.94, 0.14); uni(g, 0.9, 0.9, 0.86); g.boite(0, 1.02, -T.p / 2 + 0.145, T.l - 0.3, 0.2, 0.01, 16); metal(g, 0.4); g.boite(-T.l / 2 + 0.02, 0.3, 0.06, 0.04, 0.6, T.p - 0.1); g.boite(T.l / 2 - 0.02, 0.3, 0.06, 0.04, 0.6, T.p - 0.1); };
  M.couchette = function (g, T, h) { metal(g, 0.4); var x = T.l / 2 - 0.02, z = T.p / 2 - 0.02; g.boite(-x, T.h / 2, -z, 0.04, T.h, 0.04).boite(x, T.h / 2, -z, 0.04, T.h, 0.04).boite(-x, T.h / 2, z, 0.04, T.h, 0.04).boite(x, T.h / 2, z, 0.04, T.h, 0.04); for (var i = 0; i < 2; i++) { uni(g, 0.9, 0.9, 0.86); g.matiere(27); g.boite(0, 0.42 + i * 0.95, 0, T.l - 0.04, 0.14, T.p - 0.04); var c = TISSUS[de(h + i * 0.4, TISSUS.length)]; uni(g, c[0], c[1], c[2]); g.matiere(27); g.boite(0, 0.5 + i * 0.95, 0.25, T.l - 0.06, 0.06, T.p * 0.6); uni(g, 0.95, 0.95, 0.92); g.boite(0, 0.53 + i * 0.95, -T.p / 2 + 0.25, T.l - 0.2, 0.08, 0.3); } };

  window.CED_MODELES = {
    meuble: function (g, cle, T, hasard) {
      var f = M[cle];
      if (f) f(g, T, hasard, cle);
      else { g.couleur(0.5, 0.4, 0.3).matiere(10); if (!T.mur) g.boite(0, T.h / 2, 0, T.l, T.h, T.p); }
    },
    connus: function () { return Object.keys(M); },
    h2: h2,
    luminaire: function (g) { g.couleur(0.8, 0.8, 0.8).matiere(16); g.cylindre(0, -0.05, 0, 0.2, 0.2, 0.05, 10, 2); g.couleur(1, 0.93, 0.75).matiere(200).emissif(1); g.cylindre(0, -0.1, 0, 0.14, 0.17, 0.06, 10, 2); g.emissif(0); },
  };
})();
