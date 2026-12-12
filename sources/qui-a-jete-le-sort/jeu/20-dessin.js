// ==========================================================================
// 20-dessin.js — tous les dessins de « Qui a jeté le sort ? » (canvas 2D, aucune image)
//
//   QJS.dessin.perso(ctx, x, y, h, o)        apprenti sorcier (pieds en x, y ; hauteur h, chapeau compris)
//   QJS.dessin.grenouille(ctx, x, y, h, o)   apprenti transformé en grenouille
//   QJS.dessin.embleme(ctx, x, y, r, couleur, o)   pastille d'un joueur
//   QJS.dessin.poste(ctx, x, y, s, genre, o) meuble d'un poste (tâches 1 à 16, services 20 à 27)
//   QJS.dessin.miroir / porte / meuble / effet / icone / affiche
//
// Règles : fonctions pures (aucune minuterie, aucun hasard libre : l'animation vient du temps `t`
// donné par l'appelant), aucun texte dessiné, aucun accès au réseau ni au stockage.
// Chaque couleur a un emblème fixe (étoile, lune, feuille, soleil, éclair, flamme, goutte, cœur) :
// on reconnaît un personnage sans voir sa couleur.
// ==========================================================================
(function () {
  'use strict';
  var QJS = window.QJS = window.QJS || {};

  var TAU = Math.PI * 2, PI = Math.PI;
  var TR = '#1b1230';        // contour
  var NUIT = '#1a1436', NUIT2 = '#2a1f55', OR = '#ffd27a', OR2 = '#d89b2b', PARCH = '#f3e6c4';
  var BOIS = '#a86a3d', BOIS2 = '#7a4a2b', BOIS3 = '#c98b5a', PIERRE = '#9a93b5', PIERRE2 = '#6f6890', FER = '#565070';
  var X = null;              // contexte courant
  var EP = 3;                // épaisseur de contour courante (dans l'unité du dessin)
  var TERNI = false;         // vrai pendant le dessin d'un poste déjà fait (couleurs éteintes)
  var MIROIR = 1;            // -1 pendant le dessin d'un personnage tourné vers la gauche

  // ---------- Couleurs ----------
  function hexRvb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rvbHex(r, v, b) { return '#' + ((1 << 24) + (Math.round(r) << 16) + (Math.round(v) << 8) + Math.round(b)).toString(16).slice(1); }
  function melange(a, b, k) {
    var p = hexRvb(a), q = hexRvb(b);
    return rvbHex(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k);
  }
  function enGris(h) { var p = hexRvb(h), g = 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]; return rvbHex(g * 0.92 + 8, g * 0.9 + 6, g * 0.98 + 18); }
  var cacheTerne = {};
  function T(c) {
    if (!TERNI || typeof c !== 'string' || c.charAt(0) !== '#' || c.length !== 7) return c;
    return cacheTerne[c] || (cacheTerne[c] = melange(enGris(c), '#2f2850', 0.38));
  }

  var BASES = ['#e5484d', '#3b82f6', '#3fbf6f', '#f5c518', '#9b5de5', '#f28c28', '#22c7c7', '#f472b6'];
  var COULEURS = [];
  (function () {
    for (var i = 0; i < 8; i++) {
      var h = BASES[i];
      COULEURS.push({ hex: h, sombre: melange(h, TR, 0.46), clair: melange(h, '#ffffff', 0.8), gris: enGris(h), embleme: i });
    }
  })();
  var PEAUX = ['#ffd9b8', '#f3c59c', '#d89f72', '#ffe2c6', '#a86f48', '#f6cfa6', '#8a5a3c', '#ffdcc0'];
  var CHEVEUX = ['#5a3220', '#2b2233', '#7a3f1d', '#3a2a1e', '#241d33', '#c8742a', '#2a1c16', '#e8c56a'];
  function indice(n, max) { n = n | 0; return n < 0 ? 0 : (n > max ? max : n); }
  function borne(v) { v = +v || 0; return v < 0 ? 0 : (v > 1 ? 1 : v); }
  // Pseudo-hasard fixe (le même à chaque image pour un même indice)
  function hach(n) { var v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }

  // ---------- Tracés de base (sur le contexte courant X) ----------
  function R(x, y, r) { X.beginPath(); X.arc(x, y, r, 0, TAU); }
  function O(x, y, rx, ry, rot) { X.beginPath(); X.ellipse(x, y, rx, ry, rot || 0, 0, TAU); }
  function B(x, y, w, h, r) {
    r = Math.min(r || 0, w / 2, h / 2);
    X.beginPath();
    X.moveTo(x + r, y); X.lineTo(x + w - r, y); X.quadraticCurveTo(x + w, y, x + w, y + r);
    X.lineTo(x + w, y + h - r); X.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    X.lineTo(x + r, y + h); X.quadraticCurveTo(x, y + h, x, y + h - r);
    X.lineTo(x, y + r); X.quadraticCurveTo(x, y, x + r, y); X.closePath();
  }
  function P(p, ouvert) {
    X.beginPath(); X.moveTo(p[0], p[1]);
    for (var i = 2; i < p.length; i += 2) X.lineTo(p[i], p[i + 1]);
    if (!ouvert) X.closePath();
  }
  // Courbe lisse fermée passant près des points (formes rondes)
  function Cb(p) {
    var n = p.length / 2, i, a, b;
    X.beginPath();
    X.moveTo((p[n * 2 - 2] + p[0]) / 2, (p[n * 2 - 1] + p[1]) / 2);
    for (i = 0; i < n; i++) {
      a = i * 2; b = ((i + 1) % n) * 2;
      X.quadraticCurveTo(p[a], p[a + 1], (p[a] + p[b]) / 2, (p[a + 1] + p[b + 1]) / 2);
    }
    X.closePath();
  }
  // Courbe lisse ouverte
  function Co(p) {
    var n = p.length / 2, i;
    X.beginPath(); X.moveTo(p[0], p[1]);
    for (i = 1; i < n - 1; i++) X.quadraticCurveTo(p[i * 2], p[i * 2 + 1], (p[i * 2] + p[i * 2 + 2]) / 2, (p[i * 2 + 1] + p[i * 2 + 3]) / 2);
    X.lineTo(p[n * 2 - 2], p[n * 2 - 1]);
  }
  function F(c) { X.fillStyle = T(c); X.fill(); }
  function S(c, l) { X.strokeStyle = T(c || TR); X.lineWidth = l || EP; X.stroke(); }
  function FS(c, l) { F(c); S(TR, l); }
  function Li(p, c, l) { P(p, true); S(c, l); }
  function etoile5(x, y, r, rot, ri) {
    var k, a, rr;
    X.beginPath();
    for (k = 0; k < 10; k++) {
      a = (rot || 0) - PI / 2 + k * PI / 5; rr = k % 2 ? r * (ri || 0.46) : r;
      X.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    X.closePath();
  }
  // Étincelle à quatre branches
  function etoile4(x, y, r, rot) {
    var k, a, rr;
    X.beginPath();
    for (k = 0; k < 8; k++) {
      a = (rot || 0) + k * PI / 4; rr = k % 2 ? r * 0.3 : r;
      X.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    X.closePath();
  }
  function feuille(x, y, l, w, rot, c, sansTrait) {
    X.save(); X.translate(x, y); X.rotate(rot);
    X.beginPath(); X.moveTo(0, 0); X.quadraticCurveTo(w, -l * 0.55, 0, -l); X.quadraticCurveTo(-w, -l * 0.55, 0, 0);
    F(c); if (!sansTrait) S(TR, EP * 0.75);
    X.restore();
  }

  // ---------- Lueurs (petite image mise en cache, créée à la première utilisation) ----------
  var TEINTES = { or: '255,210,122', vert: '120,255,160', blanc: '255,255,255', violet: '196,150,255', rouge: '255,96,96', bleu: '150,225,255' };
  var lueurs = {};
  function fabriquerLueur(nom) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    var c = document.createElement('canvas'), g, d, t = TEINTES[nom] || TEINTES.or;
    c.width = c.height = 64;
    g = c.getContext('2d');
    if (!g) return null;
    d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, 'rgba(' + t + ',0.95)'); d.addColorStop(0.22, 'rgba(' + t + ',0.6)');
    d.addColorStop(0.55, 'rgba(' + t + ',0.2)'); d.addColorStop(1, 'rgba(' + t + ',0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
    return c;
  }
  function lueur(x, y, r, nom, a) {
    if (TERNI || !(r > 0) || !(a > 0)) return;
    var sp = lueurs[nom], ga = X.globalAlpha;
    if (sp === undefined) sp = lueurs[nom] = fabriquerLueur(nom);
    X.globalAlpha = ga * Math.min(1, a);
    if (sp) X.drawImage(sp, x - r, y - r, r * 2, r * 2);
    else { R(x, y, r * 0.6); X.fillStyle = 'rgba(' + (TEINTES[nom] || TEINTES.or) + ',0.3)'; X.fill(); }
    X.globalAlpha = ga;
  }
  // Flamme de chandelle (base en x, y ; hauteur r * 2 environ)
  function flamme(x, y, r, t, n) {
    var v = Math.sin(t * 9 + n * 2.1) * 0.12 + Math.sin(t * 14.3 + n) * 0.06, pen = Math.sin(t * 5 + n * 1.3) * r * 0.22;
    lueur(x, y - r, r * 3.4, 'or', 0.5 + v);
    X.beginPath(); X.moveTo(x, y);
    X.bezierCurveTo(x - r * 0.95, y - r * 0.2, x - r * 0.6, y - r * 1.2, x + pen, y - r * (2.1 + v));
    X.bezierCurveTo(x + r * 0.6, y - r * 1.2, x + r * 0.95, y - r * 0.2, x, y);
    F('#ff9a3c'); S(TR, EP * 0.6);
    X.beginPath(); X.moveTo(x, y - r * 0.1);
    X.bezierCurveTo(x - r * 0.5, y - r * 0.2, x - r * 0.3, y - r * 0.8, x + pen * 0.5, y - r * (1.25 + v));
    X.bezierCurveTo(x + r * 0.3, y - r * 0.8, x + r * 0.5, y - r * 0.2, x, y - r * 0.1);
    F('#fff3b0');
  }
  function ombreSol(x, y, rx, ry) { O(x, y, rx, ry); X.fillStyle = 'rgba(12,7,32,0.3)'; X.fill(); }

  // ---------- Emblèmes (tracés dans un cercle de rayon 1) ----------
  function cheminEmbleme(i) {
    var k, a;
    X.beginPath();
    switch (i) {
      case 0: // étoile
        for (k = 0; k < 10; k++) { a = -PI / 2 + k * PI / 5; X.lineTo(Math.cos(a) * (k % 2 ? 0.47 : 1.05), Math.sin(a) * (k % 2 ? 0.47 : 1.05) + 0.05); }
        X.closePath(); break;
      case 1: // lune
        X.arc(0.2, 0, 0.95, 0.958, TAU - 0.958, false);
        X.arc(0.68, 0, 0.78, -1.485, 1.485, true);
        X.closePath(); break;
      case 2: // feuille
        X.moveTo(-0.78, 0.88); X.quadraticCurveTo(-1.05, -0.6, 0.85, -0.92); X.quadraticCurveTo(0.9, 0.75, -0.78, 0.88);
        X.closePath(); break;
      case 3: // soleil
        X.arc(0, 0, 0.54, 0, TAU);
        for (k = 0; k < 8; k++) {
          a = k * PI / 4;
          X.moveTo(Math.cos(a - 0.21) * 0.7, Math.sin(a - 0.21) * 0.7);
          X.lineTo(Math.cos(a) * 1.08, Math.sin(a) * 1.08);
          X.lineTo(Math.cos(a + 0.21) * 0.7, Math.sin(a + 0.21) * 0.7);
          X.closePath();
        }
        break;
      case 4: // éclair
        X.moveTo(0.22, -1.02); X.lineTo(-0.6, 0.14); X.lineTo(-0.06, 0.14); X.lineTo(-0.36, 1.02);
        X.lineTo(0.62, -0.22); X.lineTo(0.1, -0.22); X.lineTo(0.62, -1.02);
        X.closePath(); break;
      case 5: // flamme (une grande langue et une petite)
        X.moveTo(0, 1);
        X.bezierCurveTo(-0.95, 1, -0.95, 0.05, -0.42, -0.42);
        X.bezierCurveTo(-0.36, -0.1, -0.2, 0.02, -0.08, -0.12);
        X.bezierCurveTo(-0.2, -0.6, 0.08, -0.9, 0.32, -1.04);
        X.bezierCurveTo(0.2, -0.6, 0.98, -0.1, 0.86, 0.45);
        X.bezierCurveTo(0.8, 0.85, 0.4, 1, 0, 1);
        X.closePath(); break;
      case 6: // goutte
        X.moveTo(0, -1.05);
        X.bezierCurveTo(0.15, -0.45, 0.74, 0, 0.74, 0.36);
        X.bezierCurveTo(0.74, 0.75, 0.4, 1, 0, 1);
        X.bezierCurveTo(-0.4, 1, -0.74, 0.75, -0.74, 0.36);
        X.bezierCurveTo(-0.74, 0, -0.15, -0.45, 0, -1.05);
        X.closePath(); break;
      default: // cœur
        X.moveTo(0, 0.95);
        X.bezierCurveTo(-1.35, -0.02, -0.78, -1.1, 0, -0.42);
        X.bezierCurveTo(0.78, -1.1, 1.35, -0.02, 0, 0.95);
        X.closePath();
    }
  }
  // Emblème i centré en (x, y), rayon r : contour (facultatif) puis remplissage, comme un autocollant
  function emb(i, x, y, r, plein, contour, rot) {
    X.save(); X.translate(x, y); X.scale(MIROIR * r, r);
    if (rot) X.rotate(rot); else if (i === 1) X.rotate(-0.4);
    cheminEmbleme(i);
    X.lineJoin = 'round';
    if (contour) { X.strokeStyle = T(contour); X.lineWidth = 0.42; X.stroke(); }
    X.fillStyle = T(plein); X.fill();
    if (contour) {
      // Petits détails qui aident à reconnaître la forme
      if (i === 2) { X.beginPath(); X.moveTo(-0.55, 0.62); X.lineTo(0.42, -0.5); X.strokeStyle = T(contour); X.lineWidth = 0.17; X.stroke(); }
      if (i === 5) { X.beginPath(); X.moveTo(0.08, 0.86); X.bezierCurveTo(-0.4, 0.8, -0.3, 0.3, 0.1, 0.1); X.bezierCurveTo(0.5, 0.4, 0.5, 0.8, 0.08, 0.86); X.fillStyle = T(contour); X.globalAlpha *= 0.55; X.fill(); }
    }
    X.restore();
  }

  // ---------- Chapeaux (origine : centre de la tête, tête de rayon 17, personnage tourné vers la droite) ----------
  // couche 0 : derrière la tête ; couche 1 : devant.
  function chapeau(k, c, ci, couche, det) {
    var i, a, x, y, ep = EP;
    if (couche === 0) {
      if (k === 6) {
        X.beginPath(); X.moveTo(-20, 15);
        X.bezierCurveTo(-28, 0, -26, -20, -12, -25); X.bezierCurveTo(-10, -30, -9, -33, -10, -37);
        X.bezierCurveTo(-2, -31, 6, -27, 10, -24); X.bezierCurveTo(23, -18, 26, 0, 19, 15);
        X.quadraticCurveTo(0, 20, -20, 15); X.closePath(); FS(c.sombre);
      }
      return;
    }
    switch (k) {
      case 1: // pointu à bout tordu
        O(0, -9, 24, 6.5); FS(c.hex);
        X.beginPath(); X.moveTo(-15, -10);
        X.bezierCurveTo(-14, -30, -9, -47, 5, -45); X.bezierCurveTo(13, -44, 19, -39, 20, -31);
        X.bezierCurveTo(15, -36, 9, -38, 5, -34); X.bezierCurveTo(1, -30, 10, -22, 15, -10);
        X.quadraticCurveTo(0, -4, -15, -10); X.closePath(); FS(c.hex);
        ruban(c, 15);
        R(20.5, -30, 3.4); FS(c.clair, ep * 0.8);
        emb(ci, -1.5, -23, 5.2, c.clair, c.sombre);
        break;
      case 2: // pointu à très large bord
        O(0, -8, 38, 9.5, -0.04); FS(c.hex);
        if (det) { O(0, -9, 27, 5.5, -0.04); alpha(0.45, function () { F(c.sombre); }); }
        X.beginPath(); X.moveTo(-17, -10);
        X.bezierCurveTo(-15, -24, -8, -33, -13, -42); X.bezierCurveTo(-1, -41, 11, -30, 17, -10);
        X.quadraticCurveTo(0, -3, -17, -10); X.closePath(); FS(c.hex);
        ruban(c, 17);
        emb(ci, -0.5, -22.5, 5.6, c.clair, c.sombre);
        break;
      case 3: // pointu étoilé (sans bord, une étoile au bout)
        X.beginPath(); X.moveTo(-15, -9);
        X.quadraticCurveTo(-9, -28, -2, -40); X.quadraticCurveTo(7, -27, 15, -9);
        X.quadraticCurveTo(0, -3, -15, -9); X.closePath(); FS(c.hex);
        X.beginPath(); X.moveTo(-16.5, -7); X.quadraticCurveTo(0, -0.5, 16.5, -7); X.lineTo(15.5, -13); X.quadraticCurveTo(0, -7, -15.5, -13); X.closePath(); FS(c.sombre, ep * 0.8);
        if (det) {
          etoile5(-7.5, -17, 2.4); F(c.clair); etoile5(7, -18, 2.1); F(c.clair); etoile5(1, -31, 1.9); F(c.clair); etoile5(-3, -9.5, 1.7); F(OR); etoile5(8, -9, 1.5); F(OR);
        }
        emb(ci, 0, -22.5, 4.8, c.clair, c.sombre);
        etoile5(-2, -40.5, 6.6, 0.15); FS(OR, ep * 0.8);
        break;
      case 4: // bonnet de nuit à pompon
        X.beginPath(); X.moveTo(16, -9);
        X.bezierCurveTo(16, -28, 4, -37, -8, -34); X.bezierCurveTo(-21, -31, -28, -19, -29, -6);
        X.bezierCurveTo(-25, -13, -20, -16, -16, -12); X.lineTo(-16, -9); X.closePath(); FS(c.hex);
        if (det) { Co([-2, -34.5, -8, -24, -15.5, -14]); S(c.sombre, ep * 0.7); Co([8, -30, 3, -22, 1, -14]); S(c.sombre, ep * 0.7); }
        B(-18.5, -14, 37, 8.5, 4.2); FS('#fff6e8');
        R(-29, -4.5, 5.8); FS('#fff6e8');
        emb(ci, 7.5, -22, 4.8, c.clair, c.sombre);
        break;
      case 5: // couronne de feuilles
        for (i = 0; i < 7; i++) {
          x = -18 + i * 6; y = -9.5 - Math.sin(i / 6 * PI) * 2.5; a = (x / 18) * 1.05;
          feuille(x, y + 3, i === 0 || i === 6 ? 13 : 10.5, 4.6, a, i % 2 ? '#7fd06a' : '#4fae5a');
        }
        if (det) { R(-8.5, -8.5, 2.5); FS(c.hex, ep * 0.6); R(9, -8.5, 2.5); FS(c.hex, ep * 0.6); }
        R(0, -9.5, 6.2); FS(c.hex, ep * 0.85);
        emb(ci, 0, -9.5, 3.9, c.clair, null);
        break;
      case 6: // capuche
        X.beginPath(); X.moveTo(-20, 15);
        X.bezierCurveTo(-28, 0, -26, -20, -12, -25); X.bezierCurveTo(-10, -30, -9, -33, -10, -37);
        X.bezierCurveTo(-2, -31, 6, -27, 10, -24); X.bezierCurveTo(23, -18, 26, 0, 19, 15);
        X.quadraticCurveTo(0, 20, -20, 15); X.closePath();
        X.moveTo(16.5, 1.5); X.ellipse(2, 1.5, 14.5, 15, 0, 0, TAU, true);
        X.fillStyle = c.hex; X.fill('evenodd'); S(TR);
        emb(ci, -2.5, -20, 4.6, c.clair, c.sombre);
        break;
      case 7: // chapeau à plume
        X.beginPath(); X.moveTo(-8, -21); X.bezierCurveTo(-11, -34, -19, -42, -28, -45.5); X.bezierCurveTo(-25, -36, -19, -27, -8, -21); X.closePath(); FS(c.clair, ep * 0.85);
        if (det) { Li([-9.5, -23, -25, -43], c.sombre, ep * 0.5); }
        X.beginPath(); X.moveTo(-17, -9); X.bezierCurveTo(-18, -25, -6, -31, 3, -28); X.bezierCurveTo(10, -26, 15, -19, 15, -10); X.closePath(); FS(c.hex);
        X.beginPath(); X.moveTo(-21, -11); X.quadraticCurveTo(-2, -15.5, 15, -13); X.lineTo(30, -5.5); X.quadraticCurveTo(8, -1, -21, -4.5); X.closePath(); FS(c.sombre);
        emb(ci, -1, -20.5, 4.6, c.clair, c.sombre);
        break;
      case 8: // diadème au croissant de lune
        X.beginPath(); X.moveTo(-17.6, -4.5); X.quadraticCurveTo(0, -12.5, 17.6, -4.5); X.lineTo(17, -9.5); X.quadraticCurveTo(0, -17.5, -17, -9.5); X.closePath(); FS(c.hex, ep * 0.85);
        X.save(); X.translate(1, -26); X.scale(10.5, 10.5); X.rotate(-PI / 2); X.translate(-0.2, 0); cheminEmbleme(1); X.restore();
        FS(OR, ep * 0.85);
        R(1, -11, 4.9); FS(c.hex, ep * 0.8);
        emb(ci, 1, -11, 3.1, c.clair, null);
        break;
      case 9: // chapeau champignon
        X.beginPath(); X.moveTo(-28, -8); X.bezierCurveTo(-29, -30, -14, -39, 0, -39); X.bezierCurveTo(14, -39, 29, -30, 28, -8);
        X.quadraticCurveTo(0, 0, -28, -8); X.closePath(); FS('#f6e3bd');
        X.beginPath(); X.moveTo(-28, -8); X.quadraticCurveTo(0, 0, 28, -8); X.quadraticCurveTo(0, -7.5, -28, -8); X.closePath(); FS('#cfa97a', ep * 0.7);
        R(-16, -21, 4.6); F(c.hex); R(15, -26, 3.9); F(c.hex); R(19, -14.5, 3); F(c.hex); R(-6, -32.5, 3.1); F(c.hex);
        R(0, -19.5, 7.2); FS(c.hex, ep * 0.85);
        emb(ci, 0, -19.5, 4.6, c.clair, null);
        break;
      case 10: // chapeau cheminée rapiécé
        X.save(); X.rotate(-0.1);
        O(0, -9, 23.5, 6.5); FS(c.hex);
        X.beginPath(); X.moveTo(-12.5, -10); X.lineTo(-14.5, -39); X.quadraticCurveTo(0, -44.5, 14.5, -39); X.lineTo(12.5, -10); X.quadraticCurveTo(0, -4.5, -12.5, -10); X.closePath(); FS(c.hex);
        O(0, -39.6, 14.4, 3.9); FS(c.sombre, ep * 0.8);
        X.beginPath(); X.moveTo(-12.5, -10); X.quadraticCurveTo(0, -4.5, 12.5, -10); X.lineTo(12.9, -15.5); X.quadraticCurveTo(0, -10, -12.9, -15.5); X.closePath(); FS(c.sombre, ep * 0.8);
        P([3.5, -33, 11.5, -34, 12, -25.5, 4, -24.5]); FS(PARCH, ep * 0.7);
        if (det) { Li([5.2, -31.6, 5.6, -29.6], TR, ep * 0.4); Li([5.5, -28.4, 5.9, -26.4], TR, ep * 0.4); Li([9.8, -32.2, 10.2, -30.2], TR, ep * 0.4); Li([10.1, -29, 10.5, -27], TR, ep * 0.4); }
        emb(ci, -5, -25, 4.6, c.clair, c.sombre);
        X.restore();
        break;
      case 11: // couronne dorée
        X.beginPath(); X.moveTo(-17.5, -4.5); X.lineTo(-21, -24); X.lineTo(-11, -15.5); X.lineTo(0, -29.5); X.lineTo(11, -15.5); X.lineTo(21, -24); X.lineTo(17.5, -4.5);
        X.quadraticCurveTo(0, 0.5, -17.5, -4.5); X.closePath(); FS(OR);
        if (det) { X.beginPath(); X.moveTo(-18, -8.5); X.quadraticCurveTo(0, -3.5, 18, -8.5); S(OR2, ep * 0.6); }
        R(-21, -24.5, 2.8); FS(c.hex, ep * 0.7); R(21, -24.5, 2.8); FS(c.hex, ep * 0.7); R(0, -30.5, 3.2); FS(c.hex, ep * 0.7);
        R(0, -11.5, 5.4); FS(c.hex, ep * 0.8);
        emb(ci, 0, -11.5, 3.5, c.clair, null);
        break;
      default: // pointu classique
        O(0, -9, 25, 7); FS(c.hex);
        X.beginPath(); X.moveTo(-15, -10); X.quadraticCurveTo(-10, -30, -4, -46); X.quadraticCurveTo(7, -30, 15, -10);
        X.quadraticCurveTo(0, -4, -15, -10); X.closePath(); FS(c.hex);
        ruban(c, 15);
        emb(ci, -0.5, -23.5, 5.4, c.clair, c.sombre);
    }
  }
  function ruban(c, l) {
    X.beginPath(); X.moveTo(-l, -10); X.quadraticCurveTo(0, -4, l, -10); X.lineTo(l - 1.6, -15.5); X.quadraticCurveTo(0, -9.5, -l + 1.6, -15.5); X.closePath(); FS(c.sombre, EP * 0.8);
  }

  // ---------- Familiers (origine au sol, environ 26 de haut, tournés vers la droite) ----------
  function familier(k, fx, t, c) {
    var a, w, y, ep = EP * 0.8;
    X.save(); X.translate(fx, 0);
    switch (k) {
      case 1: // chat
        a = Math.sin(t * 2.6) * 0.5;
        X.beginPath(); X.moveTo(-6, -3); X.bezierCurveTo(-15, -3, -15 + a * 3, -14, -11 + a * 5, -19); S(TR, 5.2 + ep * 0.6); S('#6a57a0', 3.4);
        O(0, -8, 8, 9); FS('#6a57a0', ep);
        O(1.5, -5, 4, 5.5); F('#c9b9ee');
        P([-5.5, -24, -4, -32, 0.5, -26.5]); FS('#6a57a0', ep); P([3.5, -26.5, 8, -32, 9, -24]); FS('#6a57a0', ep);
        R(2, -21, 7.6); FS('#6a57a0', ep);
        if (Math.sin(t * 0.9 + 1) > 0.96) { Li([-2.5, -21.5, 0.5, -21.5], TR, 1.2); Li([4.5, -21.5, 7.5, -21.5], TR, 1.2); }
        else { O(-0.8, -21.8, 1.5, 2.1); F('#ffe36e'); O(5.8, -21.8, 1.5, 2.1); F('#ffe36e'); O(-0.4, -21.8, 0.6, 1.7); F(TR); O(6.2, -21.8, 0.6, 1.7); F(TR); }
        P([1.6, -18.6, 3.6, -18.6, 2.6, -17.3]); F('#ff9db0');
        break;
      case 2: // hibou
        y = Math.sin(t * 2.2) * 0.8;
        P([-6.5, -22 + y, -8, -29 + y, -2.5, -25 + y]); FS('#8a5a33', ep); P([6.5, -22 + y, 8, -29 + y, 2.5, -25 + y]); FS('#8a5a33', ep);
        O(0, -13 + y, 9.5, 12.5); FS('#a8703d', ep);
        O(0, -9.5 + y, 5.8, 7.5); F('#ecd0a2');
        O(-8, -11 + y, 3.2, 7.5, 0.25); FS('#8a5a33', ep * 0.8); O(8, -11 + y, 3.2, 7.5, -0.25); FS('#8a5a33', ep * 0.8);
        R(-3.8, -18.5 + y, 4); FS('#fff8e6', ep * 0.7); R(3.8, -18.5 + y, 4); FS('#fff8e6', ep * 0.7);
        if (Math.sin(t * 1.1 + 2) > 0.95) { Li([-5.8, -18.5 + y, -1.8, -18.5 + y], TR, 1.2); Li([1.8, -18.5 + y, 5.8, -18.5 + y], TR, 1.2); }
        else { R(-3.3, -18.5 + y, 1.9); F(TR); R(4.3, -18.5 + y, 1.9); F(TR); }
        P([-1.5, -15.5 + y, 1.5, -15.5 + y, 0, -12.6 + y]); FS('#f5a623', ep * 0.5);
        Li([-3.5, -1, -3.5, 0.5], '#f5a623', 2); Li([3.5, -1, 3.5, 0.5], '#f5a623', 2);
        break;
      case 3: // souris
        a = Math.sin(t * 4) * 2.5;
        Co([-8, -3, -14, -2 + a * 0.4, -17, -7 - a, -21, -5 + a]); S(TR, 3.2); S('#ff9db0', 1.7);
        O(0, -6.5, 9.5, 7); FS('#c2bcd4', ep);
        R(4, -14, 4.6); FS('#c2bcd4', ep); R(4.3, -14, 2.5); F('#ff9db0');
        R(-3.5, -13, 4.2); FS('#c2bcd4', ep); R(-3.2, -13, 2.2); F('#ff9db0');
        X.beginPath(); X.moveTo(1, -11.5); X.quadraticCurveTo(9, -12, 14, -5.5); X.quadraticCurveTo(8, -1.5, 2, -3); X.closePath(); FS('#c2bcd4', ep);
        R(14, -5.6, 1.5); F('#ff7d97'); R(8, -7.8, 1.4); F(TR);
        break;
      case 4: // chauve-souris
        y = -42 + Math.sin(t * 5) * 3; w = 0.35 + 0.65 * Math.abs(Math.sin(t * 11));
        X.save(); X.translate(0, y);
        P([-4, -1, -19, -9 * w - 2, -17, 1 * w, -12.5, -1.5 * w, -9.5, 4 * w, -5, 1]); FS('#7a5cb8', ep);
        P([4, -1, 19, -9 * w - 2, 17, 1 * w, 12.5, -1.5 * w, 9.5, 4 * w, 5, 1]); FS('#7a5cb8', ep);
        P([-5, -4, -5.5, -11, -1, -6.5]); FS('#7a5cb8', ep); P([5, -4, 5.5, -11, 1, -6.5]); FS('#7a5cb8', ep);
        R(0, 0, 6.4); FS('#7a5cb8', ep);
        R(-2.4, -1, 1.5); F('#fff'); R(2.4, -1, 1.5); F('#fff'); R(-2.1, -1, 0.7); F(TR); R(2.7, -1, 0.7); F(TR);
        P([-1.6, 2.6, -0.4, 2.6, -1, 4.4]); F('#fff'); P([0.4, 2.6, 1.6, 2.6, 1, 4.4]); F('#fff');
        X.restore();
        break;
      case 5: // petit dragon
        a = Math.sin(t * 3) * 0.35;
        Co([-6, -4, -14, -2, -17, -9, -13, -13]); S(TR, 5.4); S('#58c27a', 3.4);
        P([-13, -13, -16.5, -17, -10.5, -17.5]); FS('#58c27a', ep * 0.8);
        X.save(); X.translate(-4, -16); X.rotate(-0.5 + a); P([0, 0, -11, -9, -9, -1, -5, -3]); FS('#f5a623', ep * 0.8); X.restore();
        O(0, -9, 8.5, 9.5); FS('#58c27a', ep);
        O(1.8, -6.5, 4.6, 6); F('#fff1a8');
        P([-1.5, -29, -0.5, -34, 2.5, -29.5]); FS('#fff1a8', ep * 0.6); P([4, -30, 6.5, -34, 7.5, -29]); FS('#fff1a8', ep * 0.6);
        R(3, -23, 7); FS('#58c27a', ep);
        O(9, -21, 4.4, 3.4); FS('#58c27a', ep);
        R(3.2, -24.5, 1.7); F(TR); R(3.7, -25, 0.6); F('#fff');
        R(10.5, -21.8, 0.7); F(TR);
        w = (t * 0.5) % 1;
        if (w < 0.5) { R(15 + w * 10, -22 - w * 8, 1.8 + w * 4); alpha(1 - w * 2, function () { F('#e9e4f7'); }); }
        break;
      case 6: // escargot
        a = Math.sin(t * 2.5) * 1.5;
        Li([10, -6, 11 + a * 0.5, -14], TR, 2.6); Li([13.5, -6, 16 + a, -13], TR, 2.6);
        Li([10, -6, 11 + a * 0.5, -14], '#f3dba0', 1.2); Li([13.5, -6, 16 + a, -13], '#f3dba0', 1.2);
        R(11 + a * 0.5, -14.5, 1.7); FS('#fff', ep * 0.5); R(16 + a, -13.5, 1.7); FS('#fff', ep * 0.5);
        X.beginPath(); X.moveTo(-13, 0); X.quadraticCurveTo(-12, -5, -4, -5); X.lineTo(8, -8); X.quadraticCurveTo(17, -9, 16, -3); X.quadraticCurveTo(15, 0, 10, 0); X.closePath(); FS('#f3dba0', ep);
        R(-2, -11.5, 9.5); FS('#e9a35c', ep);
        X.beginPath(); X.arc(-2, -11.5, 6, 0.4, 5.2); X.arc(-1.5, -11, 2.8, 5.2, 9); S('#a8622b', 1.5);
        break;
      case 7: // feu follet
        y = -32 + Math.sin(t * 2.4) * 3.5; a = Math.sin(t * 6) * 1.6;
        lueur(0, y, 19, 'bleu', 0.75);
        X.beginPath(); X.moveTo(0, y + 8);
        X.bezierCurveTo(-9, y + 8, -9, y - 3, -3 + a, y - 12); X.bezierCurveTo(-1, y - 7, 2, y - 8, 3 + a * 0.5, y - 14);
        X.bezierCurveTo(9, y - 4, 9, y + 8, 0, y + 8); X.closePath(); FS('#7ef0ff', ep);
        O(0, y + 2.5, 4.2, 4.6); F('#f2feff');
        R(-1.8, y + 1.6, 1.1); F(TR); R(2.2, y + 1.6, 1.1); F(TR);
        etoile4(-10 + Math.cos(t * 3) * 3, y - 6 + Math.sin(t * 3) * 3, 2.2, t); F('#f2feff');
        etoile4(10 + Math.cos(t * 2.3 + 2) * 3, y + 9 + Math.sin(t * 2.3 + 2) * 2, 1.7, -t); F('#f2feff');
        break;
      default: // lapin
        y = -Math.abs(Math.sin(t * 3.2)) * 2.5; a = Math.sin(t * 2.1) * 0.12;
        R(-8.5, -6 + y, 3.4); FS('#fff', ep * 0.8);
        O(0, -8 + y, 8.5, 8.5); FS('#f6f1ff', ep);
        X.save(); X.translate(0.5, -24 + y); X.rotate(-0.25 + a); O(0, -8, 2.8, 8.5); FS('#f6f1ff', ep); O(0, -8, 1.2, 5.5); F('#ffb3c7'); X.restore();
        X.save(); X.translate(5.5, -24 + y); X.rotate(0.3 - a); O(0, -8, 2.8, 8.5); FS('#f6f1ff', ep); O(0, -8, 1.2, 5.5); F('#ffb3c7'); X.restore();
        R(3, -20 + y, 7); FS('#f6f1ff', ep);
        R(1, -21 + y, 1.3); F(TR); R(6.6, -21 + y, 1.3); F(TR);
        P([3, -18.6 + y, 5, -18.6 + y, 4, -17.2 + y]); F('#ff7d97');
        O(-3, -0.8 + y * 0.3, 3.6, 2); FS('#f6f1ff', ep * 0.7); O(4.5, -0.8 + y * 0.3, 3.6, 2); FS('#f6f1ff', ep * 0.7);
    }
    X.restore();
  }

  // ---------- Personnage ----------
  // Baguette : longueur et angle dans la main ; le bras tourne autour de l'épaule quand il se lève
  var BAG_L = 21, BAG_A = 0.26;
  function pointeBaguette(geste) {
    var ang = -0.05 - geste * 1.5, lx = 12 + Math.cos(BAG_A) * BAG_L, ly = 15.8 + Math.sin(BAG_A) * BAG_L;
    return [9 + 4 * geste + lx * Math.cos(ang) - ly * Math.sin(ang), -37 + lx * Math.sin(ang) + ly * Math.cos(ang)];
  }
  function brasPerso(cote, angle, c, peau, baguette, geste) {
    X.save(); X.translate(cote * (9 + 4 * geste), -37); X.rotate(angle);
    if (baguette) {
      var bx = cote * 12 + Math.cos(BAG_A) * BAG_L * cote, by = 15.8 + Math.sin(BAG_A) * BAG_L;
      if (geste > 0.02) lueur(bx, by, 8 + 20 * geste, 'or', 0.9 * geste);
      Li([cote * 10, 15.2, bx, by], TR, 2.3 + EP * 0.9); Li([cote * 10, 15.2, bx, by], '#9a6638', 2.3);
      Li([cote * 12 + (bx - cote * 12) * 0.8, 15.8 + (by - 15.8) * 0.8, bx, by], OR, 2.3);
      if (geste > 0.02) { etoile4(bx, by, 2.5 + 4.5 * geste, 0.4); F('#fffbe6'); }
    }
    X.beginPath(); X.moveTo(-cote, -2.5); X.quadraticCurveTo(cote * 9.5, -1.5, cote * 15.5, 12); X.lineTo(cote * 8.5, 17.5); X.quadraticCurveTo(cote * 5, 8.5, -cote * 2.5, 6); X.closePath(); FS(c.hex);
    R(cote * 12, 15.8, 3.9); FS(peau, EP * 0.85);
    X.restore();
  }
  function corpsPerso(c, ci, o, h) {
    var t = +o.t || 0, pas = +o.pas || 0, geste = borne(o.geste), esprit = !!o.esprit, hum = o.humeur | 0;
    var ph = pas * TAU, marche = pas > 0;
    var bob = marche ? -Math.abs(Math.sin(ph)) * 2.2 : 0, bal = marche ? Math.sin(ph) : 0;
    var resp = Math.sin(t * 2.3 + ci * 1.7) * 0.55;
    var peau = PEAUX[ci], chev = CHEVEUX[ci], k = indice(o.chapeau, 11), fam = o.familier | 0;
    var det = h >= 44, grand = h >= 90, ep = EP, w, i, re, ex, clin;

    if (fam >= 1 && fam <= 8) familier(fam, -38, t + ci * 0.7, c);
    if (esprit) X.translate(0, -9 + Math.sin(t * 2 + ci) * 2.5);
    else {
      // souliers
      O(-8 + bal * 5.5, -1.2 - Math.max(0, Math.cos(ph)) * (marche ? 2.6 : 0), 6.6, 4.2); FS('#6b4226');
      O(10.5 - bal * 5.5, -1.2 - Math.max(0, -Math.cos(ph)) * (marche ? 2.6 : 0), 6.6, 4.2); FS('#6b4226');
    }
    X.translate(0, bob);
    X.save(); X.translate(0, -54 + resp); chapeau(k, c, ci, 0, det); X.restore();
    brasPerso(-1, bal * 0.3 + 0.05, c, peau, false, 0);

    // robe en cloche
    X.beginPath(); X.moveTo(-9, -41 + resp);
    if (esprit) {
      w = Math.sin(t * 3.1 + ci);
      X.bezierCurveTo(-13, -30, -24, -18, -27, -6);
      X.quadraticCurveTo(-25, 3 + w * 1.5, -19, -4); X.quadraticCurveTo(-14, 6 - w * 2, -8, -3);
      X.quadraticCurveTo(-3, 8 + w * 2, 3, -3); X.quadraticCurveTo(8, 5 - w * 1.5, 14, -4);
      X.quadraticCurveTo(20, 4 + w, 25, -7);
    } else {
      X.bezierCurveTo(-13, -30, -24, -18, -26 + bal * 1.5, -8);
      X.quadraticCurveTo(0, 1, 26 + bal * 1.5, -8);
    }
    X.bezierCurveTo(24, -18, 13, -30, 9, -41 + resp); X.closePath(); FS(c.hex);
    if (!esprit) {
      X.beginPath(); X.moveTo(-26 + bal * 1.5, -8); X.quadraticCurveTo(0, 1, 26 + bal * 1.5, -8);
      X.lineTo(24.2 + bal, -13.5); X.quadraticCurveTo(0, -5, -24.2 + bal, -13.5); X.closePath(); FS(c.sombre, ep * 0.8);
    }
    if (grand) { Co([-13, -32, -19, -22, -21.5, -16]); alpha(0.4, function () { S(c.clair, 2.2); }); }
    // emblème de poitrine (plus gros quand le personnage est petit)
    re = h < 50 ? 9.2 : (h < 80 ? 8.3 : 7.4);
    embDroit(ci, 1.5, -25.5 + resp * 0.5, re, c);

    brasPerso(1, -bal * 0.3 * (1 - geste) - 0.05 - geste * 1.5, c, peau, true, geste);

    // tête
    X.save(); X.translate(0, -54 + resp);
    if (ci === 1 || ci === 4 || ci === 7) { O(-15, 9, 5, 9.5, 0.15); FS(chev, ep * 0.85); O(15, 9, 5, 9.5, -0.15); FS(chev, ep * 0.85); }
    R(0, 0, 17); FS(peau);
    // cheveux : calotte et frange
    X.beginPath(); X.arc(0, 0, 17.4, PI * 1.02, PI * 1.98);
    X.quadraticCurveTo(13, -11, 6.5, -5); X.quadraticCurveTo(1, -12, -5.5, -5); X.quadraticCurveTo(-11, -11, -17.3, -1); X.closePath(); FS(chev, ep * 0.85);
    // visage (regarde vers la droite)
    ex = h < 50 ? 1.22 : 1;
    clin = Math.sin(t * 1.7 + ci * 2.3) > 0.975;
    if (clin) { Li([-6.5, 5, -1.5, 5], TR, ep * 0.8); Li([6, 5, 11, 5], TR, ep * 0.8); }
    else {
      O(-4, 4.8, 2.5 * ex, 3.4 * ex); F(TR); O(8.5, 4.8, 2.5 * ex, 3.4 * ex); F(TR);
      if (det) { R(-3.1, 3.5, 1); F('#fff'); R(9.4, 3.5, 1); F('#fff'); }
      if (hum === 1) { // méfiant : paupières à demi fermées, regard de côté
        X.fillStyle = peau; X.fillRect(-7.5, 0.6, 7, 3.4); X.fillRect(5, 0.6, 7, 3.4);
        Li([-7.2, 4, -0.8, 4.4], TR, ep * 0.6); Li([5.3, 4.4, 11.7, 4], TR, ep * 0.6);
      }
    }
    if (det && hum === 1) { Li([-7.5, -0.2, -1.2, 1.1], chev, ep * 0.7); Li([5.7, 1.1, 12, -0.2], chev, ep * 0.7); }
    if (det && hum === 2) { Li([-7, -1.4, -1.6, -0.2], chev, ep * 0.7); Li([6.1, -0.2, 11.5, -1.4], chev, ep * 0.7); }
    if (det) { O(-10, 9.5, 3.2, 2); X.fillStyle = 'rgba(255,110,120,0.42)'; X.fill(); O(13.5, 9.5, 3, 2); X.fill(); }
    // bouche
    X.beginPath();
    if (hum === 1) { X.moveTo(0, 12); X.quadraticCurveTo(2.5, 10.6, 5, 12); S(TR, ep * 0.7); }
    else if (hum === 2) { X.moveTo(-1.5, 9.8); X.quadraticCurveTo(3.4, 13.8, 8.2, 9); S(TR, ep * 0.8); }
    else { X.arc(2.5, 8.8, 3.4, 0.18 * PI, 0.82 * PI); S(TR, ep * 0.75); }
    chapeau(k, c, ci, 1, det);
    X.restore();
  }
  // Les emblèmes ne sont jamais retournés quand le personnage regarde à gauche (voir emb)
  function embDroit(ci, x, y, r, c) {
    emb(ci, x, y, r, c.clair, c.sombre);
  }

  // Image tampon des esprits (dessinés opaques puis posés d'un seul coup en transparence)
  var tampon = null;
  function prendreTampon(l, hh) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    if (!tampon) { tampon = document.createElement('canvas'); tampon.width = 64; tampon.height = 64; }
    if (tampon.width < l) tampon.width = l;
    if (tampon.height < hh) tampon.height = hh;
    return tampon;
  }
  function echelleDe(ctx) {
    var m = ctx.getTransform ? ctx.getTransform() : null;
    return m ? Math.max(1, Math.sqrt(m.a * m.a + m.b * m.b)) : 2;
  }

  function perso(ctx, x, y, h, o) {
    o = o || {};
    var ci = indice(o.couleur, 7), c = COULEURS[ci], u = h / 100, dir = o.dir < 0 ? -1 : 1, esprit = !!o.esprit;
    var kk, l, hh, tp, g;
    if (!(h > 0)) return;
    EP = Math.max(2.2, 1.1 / u);
    if (!esprit && o.ombre !== false) ombreSol(x, y + u, 24 * u, 7 * u);
    if (esprit) {
      kk = Math.min(u * echelleDe(ctx), 4.5);
      l = Math.ceil(124 * kk); hh = Math.ceil(134 * kk);
      tp = prendreTampon(l, hh); g = tp && tp.getContext('2d');
      lueur(x, y - 45 * u, 52 * u, 'bleu', 0.3);
      if (g) {
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, tp.width, tp.height);
        g.setTransform(kk * dir, 0, 0, kk, 62 * kk, 122 * kk);
        g.globalAlpha = 1; g.lineJoin = 'round'; g.lineCap = 'round';
        X = g; MIROIR = dir; corpsPerso(c, ci, o, h); MIROIR = 1; X = ctx;
        ctx.globalAlpha *= 0.62;
        ctx.drawImage(tp, 0, 0, l, hh, x - 62 * u, y - 122 * u, 124 * u, 134 * u);
        return;
      }
      ctx.globalAlpha *= 0.6;
    }
    ctx.translate(x, y); ctx.scale(u * dir, u);
    MIROIR = dir; corpsPerso(c, ci, o, h); MIROIR = 1;
  }

  // ---------- Grenouille ----------
  function piedGrenouille(x, y, s) {
    X.beginPath(); X.moveTo(x - s * 3, y - 3); X.lineTo(x + s * 9, y - 4.5); X.lineTo(x + s * 6, y - 1.5); X.lineTo(x + s * 10, y + 0.5); X.lineTo(x + s * 5.5, y + 1); X.lineTo(x + s * 7, y + 3.5); X.lineTo(x - s * 3, y + 2.5); X.closePath(); FS('#5fb347', EP * 0.85);
  }
  function grenouille(ctx, x, y, h, o) {
    o = o || {};
    var ci = indice(o.couleur, 7), c = COULEURS[ci], t = +o.t || 0, u = h / 87, k = indice(o.chapeau, 11);
    var g = 0.5 + 0.5 * Math.sin(t * 3.4 + ci), ep, det = h >= 40, V = '#79cc58', V2 = '#5fb347', clin;
    if (!(h > 0)) return;
    EP = ep = Math.max(2.2, 1.1 / u);
    if (o.ombre !== false) ombreSol(x, y + u, 33 * u, 7 * u);
    X.translate(x, y); X.scale(u, u);
    // pattes arrière
    O(-25, -11, 12.5, 10, -0.35); FS(V2); O(25, -11, 12.5, 10, 0.35); FS(V2);
    piedGrenouille(-27, -2, -1); piedGrenouille(27, -2, 1);
    // corps et ventre
    O(0, -19, 25, 19 + g * 0.8); FS(V);
    O(0, -13, 16, 12.5); F('#e4f5b4');
    // foulard : tour de cou et pointe avec l'emblème
    X.beginPath(); X.moveTo(-15.5, -24); X.lineTo(15.5, -24); X.quadraticCurveTo(8, -8, 0, 1.5); X.quadraticCurveTo(-8, -8, -15.5, -24); X.closePath(); FS(c.hex);
    emb(ci, 0, -9.6, 5.3, c.clair, c.sombre);
    // pattes avant
    Li([-17, -15, -15.5, -2.5], TR, 6.5 + ep * 0.8); Li([-17, -15, -15.5, -2.5], V, 5);
    Li([17, -15, 15.5, -2.5], TR, 6.5 + ep * 0.8); Li([17, -15, 15.5, -2.5], V, 5);
    piedGrenouille(-14, -1, -0.7); piedGrenouille(14, -1, 0.7);
    // tête : bosses des yeux puis visage
    R(-13.5, -52, 9.6); FS(V); R(13.5, -52, 9.6); FS(V);
    O(0, -39, 26.5, 15.5); FS(V);
    R(-13.5, -52, 9.6 - ep * 0.5); F(V); R(13.5, -52, 9.6 - ep * 0.5); F(V);
    clin = Math.sin(t * 1.3 + ci * 1.9) > 0.97;
    if (clin) { Li([-18.5, -52, -8.5, -52], TR, ep * 0.8); Li([8.5, -52, 18.5, -52], TR, ep * 0.8); }
    else {
      R(-13.5, -52.5, 6.7); FS('#fffdf2', ep * 0.6); R(13.5, -52.5, 6.7); FS('#fffdf2', ep * 0.6);
      R(-11.6, -52, 3.4); F(TR); R(11.6, -52, 3.4); F(TR);
      if (det) { R(-12.6, -53.4, 1.2); F('#fff'); R(10.6, -53.4, 1.2); F('#fff'); }
    }
    // grand sourire, joues, narines
    X.beginPath(); X.moveTo(-18, -38); X.quadraticCurveTo(0, -25.5, 18, -38); S(TR, ep * 0.85);
    if (det) {
      O(-20, -35.5, 3.6, 2.3); X.fillStyle = 'rgba(255,120,130,0.5)'; X.fill(); O(20, -35.5, 3.6, 2.3); X.fill();
      R(-2.8, -44, 0.9); F(TR); R(2.8, -44, 0.9); F(TR);
    }
    // gorge qui gonfle sous le menton
    O(0, -23.5 + g, 11.5 + g * 7.5, 4.6 + g * 4); FS('#f2fbd0', ep * 0.85);
    // mini chapeau, un peu de travers
    X.translate(1, -51); X.rotate(0.1); X.scale(0.72, 0.72);
    EP = ep / 0.72;
    chapeau(k, c, ci, 0, det); chapeau(k, c, ci, 1, det);
  }

  // ---------- Pastille d'emblème ----------
  function embleme(ctx, x, y, r, couleur, o) {
    o = o || {};
    var ci = indice(couleur, 7), c = COULEURS[ci], gris = !!o.gris;
    var fond = gris ? c.gris : c.hex, clair = gris ? melange(c.gris, '#ffffff', 0.72) : c.clair, sombre = gris ? melange(c.gris, TR, 0.5) : c.sombre;
    if (!(r > 0)) return;
    EP = Math.max(1.4, r * 0.14);
    if (o.anneau) { R(x, y, r + EP * 1.3); S(o.anneau, Math.max(2, r * 0.2)); }
    R(x, y, r); FS(fond);
    if (!gris) { X.beginPath(); X.arc(x, y, r * 0.78, PI * 1.05, PI * 1.5); alpha(0.55, function () { S(c.clair, Math.max(1, r * 0.1)); }); }
    emb(ci, x, y + r * 0.02, r * 0.58, clair, sombre);
    if (o.barre) {
      Li([x - r * 0.72, y + r * 0.72, x + r * 0.72, y - r * 0.72], TR, Math.max(3, r * 0.36));
      Li([x - r * 0.72, y + r * 0.72, x + r * 0.72, y - r * 0.72], '#ff6b6b', Math.max(1.4, r * 0.17));
    }
  }

  // ---------- Postes (unité : un centième de case ; origine au centre de la case, sol vers y = 38) ----------
  function barre(x1, y1, x2, y2, c, l) { Li([x1, y1, x2, y2], TR, l + EP * 1.5); Li([x1, y1, x2, y2], c, l); }
  function courbe(p, c, l) { Co(p); S(TR, l + EP * 1.5); Co(p); S(c, l); }
  function verre(c) { X.fillStyle = TERNI ? 'rgba(170,170,190,0.5)' : (c || 'rgba(215,243,255,0.55)'); X.fill(); S(TR, EP * 0.8); }
  function alpha(a, f) { var g = X.globalAlpha; X.globalAlpha = g * a; f(); X.globalAlpha = g; }
  function mouton(x, y, r, t, n) {
    var i, p = [], a, rr, s = Math.abs(Math.sin(t * 3 + n * 2)) * 2;
    for (i = 0; i < 14; i++) { a = i / 14 * TAU; rr = r * (i % 2 ? 0.78 : 1.2); p.push(x + Math.cos(a) * rr, y - s + Math.sin(a) * rr * 0.85); }
    Cb(p); FS('#d5d0e6', EP * 0.8);
    R(x - r * 0.28, y - s - r * 0.1, r * 0.13 + 0.5); F(TR); R(x + r * 0.28, y - s - r * 0.1, r * 0.13 + 0.5); F(TR);
  }
  function livreVolant(x, y, c, t, n) {
    var f = Math.sin(t * 7 + n * 2) * 5, yy = y + Math.sin(t * 2 + n) * 3;
    P([x, yy + 3, x - 13, yy - 3 - f, x - 13, yy + 5 - f, x, yy + 10]); FS(c, EP * 0.8);
    P([x, yy + 3, x + 13, yy - 3 - f, x + 13, yy + 5 - f, x, yy + 10]); FS(c, EP * 0.8);
    P([x, yy + 1.5, x - 11, yy - 4 - f, x - 11, yy + 2 - f, x, yy + 7.5]); F(PARCH);
    P([x, yy + 1.5, x + 11, yy - 4 - f, x + 11, yy + 2 - f, x, yy + 7.5]); F(PARCH);
  }
  function cristal(x, y, h, w, rot, c) {
    X.save(); X.translate(x, y); X.rotate(rot);
    P([-w, 0, -w, -h * 0.72, 0, -h, w, -h * 0.72, w, 0]); FS(c, EP * 0.85);
    P([-w, 0, -w, -h * 0.72, 0, -h, 0, 0]); alpha(0.35, function () { X.fillStyle = '#ffffff'; X.fill(); });
    X.restore();
  }
  function carteMagique(x, y, rot, e) {
    X.save(); X.translate(x, y); X.rotate(rot); X.scale(e || 1, e || 1);
    B(-6.5, -9, 13, 18, 2.2); FS('#6c4bd1', EP * 0.75);
    P([0, -5.5, 3.6, 0, 0, 5.5, -3.6, 0]); F(OR);
    X.restore();
  }
  function tableau(x, y, w, h, fond, iris, t, n) {
    var dx = Math.sin(t * 1.4 + n * 2.1) * w * 0.07, r = Math.min(w, h) * 0.26, clin = Math.sin(t * 0.9 + n * 3) > 0.94;
    B(x, y, w, h, 2.5); FS(OR);
    B(x + 3.5, y + 3.5, w - 7, h - 7, 1.5); FS(fond, EP * 0.7);
    if (clin) { Li([x + w / 2 - r, y + h / 2, x + w / 2 + r, y + h / 2], PARCH, EP * 0.8); return; }
    O(x + w / 2, y + h / 2, r * 1.35, r); FS('#fffdf2', EP * 0.6);
    R(x + w / 2 + dx, y + h / 2, r * 0.62); F(iris);
    R(x + w / 2 + dx, y + h / 2, r * 0.3); F(TR);
  }
  function pupitre(l) {
    ombreSol(0, 39, 22, 6);
    O(0, 38, 17, 5); FS(BOIS2);
    barre(0, 36, 0, 12, BOIS2, 7);
    P([-l, 13, l, 13, l - 6, -24, -l + 6, -24]); FS(BOIS3);
    B(-l - 1.5, 10, l * 2 + 3, 6, 2.5); FS(BOIS);
  }
  function lunette(t, avecCiel) {
    var i, e = [16, -42, 29, -49, 41, -38, 33, -28], s;
    ombreSol(0, 40, 26, 6);
    barre(0, 8, -19, 39, BOIS, 3.6); barre(0, 8, 19, 39, BOIS, 3.6); barre(0, 8, 2, 41, BOIS2, 3.6);
    X.save(); X.translate(0, 6); X.rotate(-0.78);
    B(-30, -5.5, 10, 11, 2); FS(BOIS2);
    B(-22, -8, 44, 16, 3); FS('#d9a441');
    B(-8, -8.8, 5.5, 17.6, 1.5); FS(OR2, EP * 0.7);
    B(17, -10.5, 13, 21, 3); FS(OR);
    O(30, 0, 3.2, 8.6); FS('#bfe9ff', EP * 0.7);
    X.restore();
    R(0, 8, 4); FS(OR2, EP * 0.8);
    if (!avecCiel) return;
    alpha(TERNI ? 0.5 : 0.85, function () { Li(e, PARCH, 1.3); });
    for (i = 0; i < 4; i++) {
      s = 3.4 + Math.sin(t * 3 + i * 1.7) * 1.1;
      lueur(e[i * 2], e[i * 2 + 1], s * 3, 'or', 0.7);
      etoile4(e[i * 2], e[i * 2 + 1], s + 1.5, 0); F('#fff7cf');
    }
  }
  function levier(rond, t) {
    var c1 = rond ? '#5b7fb8' : '#c9783d', c2 = rond ? '#86a8de' : '#e79a5c', c3 = rond ? '#3b6fd9' : '#f28c28', a = (rond ? -0.42 : 0.42) + Math.sin(t * 1.3) * 0.04;
    ombreSol(0, 40, 34, 7);
    barre(rond ? 16 : -16, 30, rond ? 40 : -40, 30, '#b9b3cf', 7);
    O(rond ? 41 : -41, 30, 3, 6); FS(FER, EP * 0.7);
    if (rond) {
      O(0, 30, 30, 11); FS(c1);
      X.beginPath(); X.ellipse(0, 27, 21, 17, 0, PI, TAU); X.closePath(); FS(c2);
    } else {
      P([-30, 38, 30, 38, 25, 22, -25, 22]); FS(c1);
      B(-20, 8, 40, 20, 3); FS(c2);
    }
    Li([-6, 16, 6, 16], TR, 4.5);
    X.save(); X.translate(0, 17); X.rotate(a);
    barre(0, 0, 0, -36, '#dfe5f2', 4.5);
    if (rond) { R(0, -44, 13.5); FS(c3); emb(1, 0, -44, 7.8, '#fff6d6', TR); }
    else { B(-13, -57, 26, 26, 4); FS(c3); emb(3, 0, -44, 8.2, '#fff6d6', TR); }
    X.restore();
  }

  function poste(ctx, x, y, s, genre, o) {
    o = o || {};
    var t = +o.t || 0, u = s / 100, i, a, p, q, k;
    if (!(s > 0)) return;
    X.translate(x, y); X.scale(u, u);
    EP = Math.max(2.4, 1.15 / u);
    if (o.actif && !o.fait) {
      a = 0.5 + 0.5 * Math.sin(t * 4);
      lueur(0, 4, 64 + a * 8, 'or', 0.5 + a * 0.3);
      O(0, 39, 40 + a * 3, 11 + a); alpha(0.6 + a * 0.3, function () { S(OR, 2.6); });
    }
    TERNI = !!o.fait;
    switch (genre | 0) {
      case 1: lunette(t, true); break;
      case 2: // présentoir à baguette
        ombreSol(0, 40, 32, 6);
        B(-25, 18, 50, 20, 4); FS(BOIS);
        B(-30, 8, 60, 13, 5); FS('#9b3b5a');
        Li([-25, 14.5, 25, 14.5], OR, 1.6);
        barre(-18, 9, -18, -6, OR2, 3); barre(18, 9, 18, -9, OR2, 3);
        Li([-22, -9, -18, -5, -14, -9], TR, 3 + EP); Li([-22, -9, -18, -5, -14, -9], OR2, 2.6);
        Li([14, -12, 18, -8, 22, -12], TR, 3 + EP); Li([14, -12, 18, -8, 22, -12], OR2, 2.6);
        barre(-29, -8, 29, -14, '#5a3a24', 4.2);
        Li([20, -13.1, 29, -14], OR, 4.2); Li([-29, -8, -22, -8.7], OR2, 4.2);
        a = 4.5 + Math.sin(t * 5) * 1.5;
        lueur(31, -15, 16, 'or', 0.8); etoile4(31, -15, a + 2, 0.3); F('#fffbe6');
        break;
      case 3: // balai et moutons de poussière
        ombreSol(-4, 40, 30, 6);
        barre(18, -46, -8, 20, BOIS3, 4);
        X.save(); X.translate(-8, 18); X.rotate(0.37);
        P([-5.5, -2, 5.5, -2, 13, 22, -13, 22]); FS('#e9c46a');
        Li([-4, 6, -7, 20], OR2, 1.4); Li([0, 6, 0, 21], OR2, 1.4); Li([4, 6, 7, 20], OR2, 1.4);
        B(-6.5, -5, 13, 7, 2); FS('#c0392b', EP * 0.8);
        X.restore();
        mouton(24, 28, 11, t, 1); mouton(-29, 31, 8.5, t, 2); mouton(8, 37, 6.5, t, 3);
        break;
      case 4: // pierre gravée de runes
        ombreSol(0, 40, 32, 7);
        Cb([-26, 40, -29, 4, -20, -34, 0, -44, 20, -34, 29, 4, 26, 40, 0, 43]); FS(PIERRE);
        Cb([10, 38, 14, 4, 8, -30, 18, -30, 26, 4, 23, 38]); alpha(0.5, function () { F(PIERRE2); });
        a = 0.65 + 0.35 * Math.sin(t * 3);
        lueur(0, -4, 34, 'bleu', 0.35 * a);
        alpha(TERNI ? 0.8 : a, function () {
          var c = '#9ff3ff', l = 2.6;
var j, pts = [];
          for (j = 0; j < 15; j++) pts.push(-9 + Math.cos(j * 0.62) * j * 0.52, -21 + Math.sin(j * 0.62) * j * 0.52);   // spirale
          P(pts, true); S(c, l);
          P([9, -29, 15, -21, 9, -13, 3, -21]); S(c, l); R(9, -21, 1.6); F(c);                                        // losange pointé
          R(-7, 1, 2); F(c); R(0, -2, 2); F(c); R(7, 1, 2); F(c); Co([-9, 7, 0, 11, 9, 7]); S(c, l);                  // trois points sur une coupe
          Li([-10, 31, -10, 17], c, l); Li([-14.5, 22, -10, 17, -5.5, 22], c, l); Li([-13, 29, -7, 29], c, l);        // flèche
          Co([3, 20, 6, 17, 9, 20, 12, 23, 15, 20]); S(c, l); Co([3, 27, 6, 24, 9, 27, 12, 30, 15, 27]); S(c, l);     // vagues
        });
        break;
      case 5: // table à fioles
        ombreSol(0, 40, 36, 6);
        barre(-30, 16, -32, 38, BOIS, 5); barre(30, 16, 32, 38, BOIS, 5);
        B(-38, 6, 76, 11, 3); FS(BOIS3);
        B(-25, -27, 8, 13, 1.5); verre(); R(-21, -5, 11); verre();
        X.beginPath(); X.arc(-21, -5, 9, 0.05, PI - 0.05); X.closePath(); F('#58d68d');
        P([-3.5, -30, 3.5, -30, 3.5, -15, 13, 6, -13, 6, -3.5, -15]); verre();
        P([-8.8, -3, 8.8, -3, 12, 4.6, -12, 4.6]); F('#ff7eb6');
        B(20, -26, 8, 32, 4); verre(); B(21.5, -9, 5, 13.5, 2.5); F('#6aa8ff');
        B(31, -20, 7, 26, 3.5); verre(); B(32.4, -4, 4.2, 8.6, 2); F('#f5c518');
        for (i = 0; i < 4; i++) {
          p = (t * 0.6 + i * 0.27) % 1;
          alpha(1 - p, function () { R([-21, 0, 24, -23][i] + Math.sin(p * 9 + i) * 2, [-12, -6, -12, -10][i] - p * 24, 1.6 + p * 1.6); F(['#b9ffd2', '#ffd0e6', '#cfe3ff', '#b9ffd2'][i]); });
        }
        break;
      case 6: // chaudron qui fume
        ombreSol(0, 40, 34, 7);
        barre(-20, 39, 18, 35, BOIS2, 5); barre(-18, 35, 20, 39, BOIS, 5);
        flamme(-13, 37, 5, t, 1); flamme(12, 37, 5.5, t, 2);
        Li([-30, -4, -36, 4, -30, 12], FER, 3.5); Li([30, -4, 36, 4, 30, 12], FER, 3.5);
        O(0, 12, 30, 24); FS('#3d3760');
        O(-12, 16, 6, 11, 0.3); alpha(0.25, function () { X.fillStyle = '#ffffff'; X.fill(); });
        O(0, -8, 29, 8.5); FS(FER);
        O(0, -8, 23, 5.6); FS('#7be07b', EP * 0.8);
        for (i = 0; i < 3; i++) {
          p = (t * 0.9 + i * 0.37) % 1;
          R(-12 + i * 12, -8 - Math.sin(p * PI) * 2, 1.5 + Math.sin(p * PI) * 3); FS('#b9ffb9', EP * 0.5);
        }
        if (!TERNI) for (i = 0; i < 4; i++) {
          p = (t * 0.35 + i * 0.25) % 1;
          alpha((1 - p) * 0.75, function () { R(-9 + i * 6 + Math.sin(p * 6 + i * 2) * 6, -16 - p * 38, 4.5 + p * 7); F(i % 2 ? '#d9ffd9' : '#f1ecff'); });
        }
        break;
      case 7: // étagère de livres volants
        ombreSol(0, 41, 32, 5);
        B(-30, -16, 60, 56, 3); FS(BOIS2);
        B(-26, -12, 52, 22, 1.5); F('#33203f'); B(-26, 14, 52, 22, 1.5); F('#33203f');
        k = ['#e5484d', '#3b82f6', '#f5c518', '#3fbf6f', '#9b5de5', '#f28c28', '#22c7c7'];
        for (i = 0; i < 7; i++) { if (i === 2 || i === 5) continue; q = 13 + hach(i) * 7; B(-25 + i * 7.2, 10 - q, 6.2, q, 1); FS(k[i], EP * 0.55); }
        for (i = 0; i < 7; i++) { if (i === 3) continue; q = 13 + hach(i + 9) * 7; B(-25 + i * 7.2, 36 - q, 6.2, q, 1); FS(k[(i + 3) % 7], EP * 0.55); }
        livreVolant(-22, -36, '#3b82f6', t, 1); livreVolant(18, -42, '#e5484d', t, 2); livreVolant(38, -12, '#f5c518', t, 3);
        break;
      case 8: // pot de mandragores
        ombreSol(0, 40, 28, 6);
        P([-24, 10, 24, 10, 18, 38, -18, 38]); FS('#c96a3d');
        B(-28, 3, 56, 10, 3.5); FS('#e08a55');
        O(0, 5, 22, 4); F('#4a2f22');
        for (i = 0; i < 2; i++) {
          a = Math.sin(t * 4 + i * 2) * 0.12; q = i ? 0.8 : 1;
          X.save(); X.translate(i ? 13 : -9, i ? 1 : 0); X.scale(q, q); X.rotate(a * 0.6);
          feuille(-2, -19, 19, 6, -0.55 + a, '#4fae5a'); feuille(2, -19, 19, 6, 0.55 + a, '#4fae5a'); feuille(0, -20, 23, 6.5, a, '#7fd06a');
          Cb([-11, 2, -12, -12, -5, -22, 5, -22, 12, -12, 11, 2, 0, 6]); FS('#dcbf8f');
          O(-4.5, -11, 1.8, 2.6); F(TR); O(4.5, -11, 1.8, 2.6); F(TR);
          O(0, -4.5, 2.6, 3.2 + Math.sin(t * 6 + i) * 0.8); F('#7a2b3a');
          X.restore();
        }
        break;
      case 9: // perchoir à hiboux avec mangeoire
        ombreSol(0, 40, 24, 6);
        O(0, 38, 16, 5); FS(BOIS2);
        barre(0, 36, 0, -20, BOIS, 5);
        barre(-28, -20, 28, -20, BOIS3, 5);
        Li([17, -18, 13, 0], PARCH, 1.4); Li([27, -18, 31, 0], PARCH, 1.4);
        X.beginPath(); X.arc(22, 0, 11, 0, PI); X.closePath(); FS(BOIS3);
        O(22, 0, 11, 3.2); FS('#f2d16b', EP * 0.7);
        R(18, -0.5, 1); F(BOIS2); R(23, 0.6, 1); F(BOIS2); R(27, -0.4, 1); F(BOIS2);
        X.save(); X.translate(-12, -22.5); X.scale(1.2, 1.2); familier(2, 0, t, null); X.restore();
        break;
      case 10: // chandelier à trois branches
        ombreSol(0, 40, 22, 5);
        O(0, 36, 17, 5); FS(OR2);
        barre(0, 34, 0, 0, OR, 4.5);
        courbe([-22, -6, -22, 8, 0, 8, 22, 8, 22, -6], OR, 3.6);
        R(0, 14, 4.2); FS(OR2, EP * 0.8);
        for (i = 0; i < 3; i++) {
          q = i === 1 ? -14 : -6;
          B(-28 + i * 22, q - 1, 12, 5, 2); FS(OR2, EP * 0.8);
          B(-25.5 + i * 22, q - 19, 7, 18, 2); FS(PARCH, EP * 0.8);
          flamme(-22 + i * 22, q - 19, 4.6, t, i);
        }
        break;
      case 11: // miroir terni sur pied
        ombreSol(0, 40, 26, 6);
        barre(-18, 39, 0, 26, BOIS, 5); barre(18, 39, 0, 26, BOIS, 5);
        O(0, -8, 25, 35); FS(BOIS3);
        O(0, -8, 18.5, 28.5); FS('#8d91ab', EP * 0.8);
        O(-5, -16, 8, 6, 0.4); F('#767a96'); O(6, 4, 7, 5, -0.3); F('#767a96'); O(-3, 12, 5, 3); F('#7d819c');
        alpha(0.55, function () { Li([4, -28, -8, -6], '#e8ecff', 2.4); Li([9, -22, 3, -10], '#e8ecff', 1.6); });
        R(-25, -8, 3.2); FS(OR, EP * 0.7); R(25, -8, 3.2); FS(OR, EP * 0.7);
        break;
      case 12: // table de cartes magiques retournées
        ombreSol(0, 38, 40, 8);
        barre(-22, 24, -24, 38, BOIS2, 5); barre(22, 24, 24, 38, BOIS2, 5);
        O(0, 10, 41, 22); FS(BOIS);
        O(0, 8, 35, 18); FS('#2f7d5b', EP * 0.8);
        X.save(); X.translate(0, 8); X.scale(1, 0.62);
        carteMagique(-21, 1, -0.3); carteMagique(-7, -9, 0.15); carteMagique(9, -8, -0.1); carteMagique(22, 3, 0.35); carteMagique(-5, 13, 0.5); carteMagique(10, 13, -0.4);
        X.restore();
        a = Math.sin(t * 2.2) * 3;
        lueur(0, -24 + a, 20, 'violet', 0.6);
        carteMagique(0, -24 + a, Math.sin(t * 1.3) * 0.25, 1.25);
        break;
      case 13: // socle à étoile filante
        ombreSol(0, 40, 26, 6);
        B(-21, 28, 42, 11, 3); FS(PIERRE2);
        B(-13, -1, 26, 31, 2); FS(PIERRE);
        Li([-5, 3, -5, 26], PIERRE2, 1.6); Li([5, 3, 5, 26], PIERRE2, 1.6);
        B(-19, -9, 38, 10, 3); FS(PIERRE);
        a = Math.sin(t * 2.4) * 1.5;
        lueur(0, -24 + a, 32, 'or', 0.75);
        alpha(0.7, function () { P([-9, -30 + a, -34, -50, -4, -34 + a]); F('#fff1b8'); P([-11, -24 + a, -40, -36, -8, -29 + a]); F(OR); });
        etoile5(0, -24 + a, 15.5, 0.12); FS(OR);
        etoile5(-1.5, -25.5 + a, 7, 0.12); F('#fff7cf');
        etoile4(20, -38, 3 + Math.sin(t * 5) * 1.4, 0); F('#fffbe6'); etoile4(-20, -12, 2.4 + Math.sin(t * 4 + 2) * 1.2, 0); F('#fffbe6');
        break;
      case 14: // cristaux colorés
        ombreSol(0, 40, 32, 6);
        lueur(0, 0, 42, 'violet', 0.35);
        cristal(-12, 30, 44, 8, -0.5, '#ff8ac4'); cristal(12, 30, 48, 8, 0.45, '#6ee7f0');
        cristal(0, 32, 68, 10.5, 0, '#b388ff');
        cristal(-9, 36, 26, 6.5, -0.2, '#ffe36e'); cristal(11, 37, 22, 6, 0.22, '#7be07b');
        Cb([-30, 40, -26, 30, -10, 33, 4, 31, 22, 31, 31, 39, 0, 44]); FS(PIERRE2);
        etoile4(-22, -6, 3 + Math.sin(t * 4) * 1.6, 0); F('#ffffff'); etoile4(4, -30, 3 + Math.sin(t * 4 + 2) * 1.6, 0); F('#ffffff'); etoile4(26, 0, 2.6 + Math.sin(t * 4 + 4) * 1.4, 0); F('#ffffff');
        break;
      case 15: // pupitre à parchemins avec tampon
        pupitre(32);
        X.save(); X.translate(-7, -5); X.rotate(-0.08); B(-14, -15, 26, 25, 1.5); FS('#e6d5a8', EP * 0.7); X.restore();
        B(-21, -19, 26, 26, 1.5); FS(PARCH, EP * 0.7);
        Co([-17, -14, -13, -16, -9, -13, -5, -15, 0, -13]); S('#9a8560', 1.3);
        Co([-17, -9, -12, -10, -8, -8, -3, -10, 1, -8]); S('#9a8560', 1.3);
        Co([-17, -4, -13, -5, -9, -3]); S('#9a8560', 1.3);
        R(-4, 0.5, 4.6); S('#c0392b', 1.8); etoile5(-4, 0.5, 2.6); F('#c0392b');
        B(10, -6, 15, 6.5, 2); FS('#c0392b', EP * 0.8);
        B(14, -17, 7, 12, 2.5); FS(BOIS2, EP * 0.8); R(17.5, -19, 5); FS(BOIS, EP * 0.8);
        break;
      case 16: // coffre à serrure et trousseau de clefs
        ombreSol(0, 40, 36, 6);
        B(-30, 4, 60, 34, 4); FS(BOIS);
        X.beginPath(); X.moveTo(-32, 7); X.lineTo(-32, -8); X.quadraticCurveTo(-32, -25, 0, -25); X.quadraticCurveTo(32, -25, 32, -8); X.lineTo(32, 7); X.closePath(); FS(BOIS3);
        B(-23, -23.5, 7, 61, 2); FS(OR2, EP * 0.8); B(16, -23.5, 7, 61, 2); FS(OR2, EP * 0.8);
        B(-8, -3, 16, 18, 3.5); FS(OR, EP * 0.85);
        R(0, 4, 2.6); F(TR); P([-1.5, 5, 1.5, 5, 2.4, 11, -2.4, 11]); F(TR);
        a = Math.sin(t * 2.5) * 0.12;
        X.save(); X.translate(33, 16); X.rotate(a);
        R(0, 0, 6.5); S(TR, 2.4 + EP * 1.2); S(OR, 2.4);
        barre(-3, 6, -8, 22, OR, 2.4); Li([-8, 22, -12, 21], OR, 2.4); Li([-6.5, 17.5, -10, 16.5], OR, 2.2);
        barre(1, 7, 2, 25, OR2, 2.4); Li([2, 25, 6, 25], OR2, 2.4); Li([1.7, 20, 5, 20], OR2, 2.2);
        barre(5, 5, 12, 19, OR, 2.4); Li([12, 19, 15.5, 17], OR, 2.4);
        X.restore();
        break;
      case 20: // grande cloche d'urgence sur portique
        ombreSol(0, 41, 40, 6);
        B(-40, 35, 20, 7, 2.5); FS(BOIS2); B(20, 35, 20, 7, 2.5); FS(BOIS2);
        barre(-30, 36, -30, -36, BOIS, 6); barre(30, 36, 30, -36, BOIS, 6);
        B(-40, -46, 80, 11, 3.5); FS(BOIS2);
        X.save(); X.translate(0, -35); X.rotate(Math.sin(t * 3.2) * (o.actif ? 0.2 : 0.07));
        barre(0, 0, 0, 7, FER, 4);
        R(0, 51, 5); FS(FER, EP * 0.8);
        X.beginPath(); X.moveTo(-6, 6); X.bezierCurveTo(-18, 8, -15, 32, -25, 42); X.lineTo(25, 42); X.bezierCurveTo(15, 32, 18, 8, 6, 6); X.closePath(); FS(OR);
        Co([-9, 13, -12, 24, -16, 34]); alpha(0.7, function () { S('#fff3c4', 2.6); });
        B(-27, 40, 54, 7.5, 3.5); FS(OR2);
        B(-9, 4, 18, 5, 2); FS('#c0392b', EP * 0.8);
        X.restore();
        break;
      case 21: // plan de l'académie sur un pupitre
        pupitre(36);
        P([-29, 9, 29, 9, 25, -21, -25, -21]); FS(PARCH, EP * 0.8);
        k = '#9a7a4a';
        B(-19, -17, 12, 9, 1); S(k, 1.5); B(-3, -18, 13, 10, 1); S(k, 1.5); B(13, -15, 9, 8, 1); S(k, 1.5);
        B(-21, -3, 13, 9, 1); S(k, 1.5); B(-1, -2, 11, 8, 1); S(k, 1.5); B(14, -1, 10, 7, 1); S(k, 1.5);
        Li([-7, -13, -3, -13], k, 1.5); Li([10, -12, 13, -12], k, 1.5); Li([-14, -8, -14, -3], k, 1.5); Li([4, -8, 4, -2], k, 1.5); Li([10, 2, 14, 2], k, 1.5);
        a = 0.5 + 0.5 * Math.sin(t * 4);
        lueur(3, -13, 7, 'bleu', 0.6 * a); R(3, -13, 1.9); F('#22c7c7'); R(-15, 1.5, 1.9); F('#22c7c7'); R(19, 2.5, 1.9); F('#22c7c7');
        R(-13, -12.5, 2.3); F('#e5484d');
        break;
      case 22: // mur de tableaux-espions
        ombreSol(0, 41, 38, 5);
        B(-42, -40, 84, 78, 4); FS('#6a5a94'); B(-42, 30, 84, 8, 2); FS('#52447a', EP * 0.8);
        tableau(-35, -33, 32, 40, '#3b2f66', '#3fbf6f', t, 0);
        tableau(3, -34, 33, 26, '#4a2f55', '#f28c28', t, 1);
        tableau(6, -2, 28, 28, '#2f4a55', '#f472b6', t, 2);
        tableau(-31, 11, 26, 16, '#3b2f66', '#22c7c7', t, 3);
        break;
      case 23: // grand registre ouvert avec plume
        pupitre(36);
        P([-33, 8, 0, 11, 33, 8, 30, -23, 0, -19, -30, -23]); FS('#7a2b3a');
        P([-30, 5, -1, 8, -1, -18, -27, -21]); FS(PARCH, EP * 0.7); P([30, 5, 1, 8, 1, -18, 27, -21]); FS(PARCH, EP * 0.7);
        for (i = 0; i < 3; i++) {
          P([-25, -10 + i * 7.5, -19, -10 + i * 7.5, -22, -15.5 + i * 7.5]); F(COULEURS[i].hex); Li([-16, -11.5 + i * 7.3, -5, -10.5 + i * 7.3], '#9a8560', 1.3);
          P([5, -10 + i * 7.5, 11, -10.5 + i * 7.5, 8, -15.5 + i * 7.5]); F(COULEURS[i + 4].hex); Li([14, -11 + i * 7.3, 24, -12 + i * 7.3], '#9a8560', 1.3);
        }
        B(30, 0, 12, 12, 3); FS(NUIT2, EP * 0.8);
        X.save(); X.translate(36, 2); X.rotate(0.35 + Math.sin(t * 2) * 0.04);
        X.beginPath(); X.moveTo(0, 0); X.quadraticCurveTo(9, -22, 2, -44); X.quadraticCurveTo(-8, -22, 0, 0); X.closePath(); FS('#ffffff', EP * 0.8);
        Li([0, 0, 1.5, -40], '#b9b3cf', 1.3);
        X.restore();
        break;
      case 24: // grand candélabre
        ombreSol(0, 41, 26, 6);
        barre(0, 30, -17, 40, FER, 4); barre(0, 30, 17, 40, FER, 4); barre(0, 34, 0, -8, FER, 5);
        R(0, 14, 4.5); FS(OR2, EP * 0.8);
        courbe([-30, -16, -30, -2, 0, -2, 30, -2, 30, -16], FER, 3.6);
        courbe([-15, -22, -15, -10, 0, -10, 15, -10, 15, -22], FER, 3.6);
        if (!o.eteint && !TERNI) lueur(0, -34, 62, 'or', 0.55 + Math.sin(t * 7) * 0.05);
        for (i = 0; i < 5; i++) {
          p = -30 + i * 15; q = [-16, -22, -28, -22, -16][i];
          B(p - 5.5, q - 1.5, 11, 4.5, 2); FS(OR2, EP * 0.75);
          B(p - 3.6, q - 17, 7.2, 16, 2); FS(PARCH, EP * 0.75);
          if (!o.eteint) flamme(p, q - 17, 4.4, t, i);
          else {
            Li([p, q - 17, p, q - 20], TR, 1.6);
            a = (t * 0.5 + i * 0.21) % 1;
            alpha(TERNI ? 0.3 : 0.6, function () { Co([p, q - 21, p + 3 * Math.sin(t * 2 + i), q - 28, p - 3 * Math.sin(t * 2 + i), q - 35, p + 2 * Math.sin(t * 1.5 + i), q - 43 - a * 4]); S('#dcd6f0', 1.8); });
          }
        }
        break;
      case 25: // perchoir des hiboux messagers
        ombreSol(0, 40, 26, 6);
        O(0, 38, 17, 5); FS(BOIS2);
        barre(0, 36, 0, -34, BOIS, 5);
        barre(-25, -26, 25, -26, BOIS3, 5); barre(-22, 6, 22, 6, BOIS3, 5);
        B(6, 8, 18, 15, 4); FS(BOIS3, EP * 0.85); P([6, 9, 24, 9, 15, 17]); FS(BOIS, EP * 0.7);
        X.save(); X.translate(19, 4); X.rotate(0.3); B(-5, -6, 10, 8, 1); FS(PARCH, EP * 0.6); X.restore();
        X.save(); X.translate(11, -28.5); X.scale(1.05, 1.05); familier(2, 0, t, null); X.restore();
        X.save(); X.translate(24, -43); X.rotate(-0.2); B(-7, -5, 14, 10, 1.2); FS(PARCH, EP * 0.7); Li([-7, -5, 0, 1, 7, -5], '#9a8560', 1.2); R(0, 1.5, 2.2); F('#c0392b'); X.restore();
        X.save(); X.translate(-13, 3.5); X.scale(-0.88, 0.88); familier(2, 0, t + 1.7, null); X.restore();
        break;
      case 26: levier(true, t); break;
      case 27: levier(false, t); break;
      default: // genre inconnu : un simple socle
        ombreSol(0, 40, 24, 6); B(-18, 10, 36, 28, 4); FS(PIERRE); B(-22, 2, 44, 10, 3); FS(PIERRE2);
    }
  }

  // ---------- Miroir magique de passage ----------
  function cheminArche(l, haut, bas) {
    X.beginPath(); X.moveTo(-l, bas); X.lineTo(-l, haut + l); X.quadraticCurveTo(-l, haut, 0, haut); X.quadraticCurveTo(l, haut, l, haut + l); X.lineTo(l, bas); X.closePath();
  }
  function miroir(ctx, x, y, s, o) {
    o = o || {};
    var t = +o.t || 0, u = s / 100, actif = !!o.actif, i, yy, d;
    if (!(s > 0)) return;
    X.translate(x, y); X.scale(u, u);
    EP = Math.max(2.4, 1.15 / u);
    ombreSol(0, 41, 34, 6);
    lueur(0, -6, actif ? 78 + Math.sin(t * 4) * 5 : 50, 'bleu', actif ? 0.7 : 0.25);
    B(-33, 36, 66, 8, 3); FS(OR2);
    cheminArche(28, -54, 38); FS(OR);
    cheminArche(21, -46, 32); FS(actif ? '#7f9bff' : '#5468c9', EP * 0.85);
    X.save(); cheminArche(20, -45, 31); X.clip();
    alpha(actif ? 0.75 : 0.45, function () {
      for (i = 0; i < 6; i++) {
        yy = -52 + ((i * 17 + t * 14) % 102); d = Math.sin(t * 2 + i) * 4;
        Co([-24, yy + d, -12, yy - 6 - d, 0, yy + d, 12, yy + 6 - d, 24, yy + d]); S(i % 2 ? '#cfe0ff' : '#b79bff', 3);
      }
    });
    X.beginPath();
    for (i = 0; i < 40; i++) { d = i * 0.42 + t * (actif ? 3 : 1.2); X.lineTo(Math.cos(d) * i * 0.42, -6 + Math.sin(d) * i * 0.6); }
    alpha(actif ? 0.9 : 0.5, function () { S('#ffffff', 1.8); });
    X.restore();
    R(0, -56, 6.5); FS('#b388ff', EP * 0.85); R(-1.5, -57.5, 2); F('#ffffff');
    R(-28, -22, 3.4); FS(OR2, EP * 0.7); R(28, -22, 3.4); FS(OR2, EP * 0.7); R(-28, 10, 3.4); FS(OR2, EP * 0.7); R(28, 10, 3.4); FS(OR2, EP * 0.7);
    for (i = 0; i < 3; i++) {
      d = 2 + Math.sin(t * 4 + i * 2.1) * 1.6;
      if (actif || i === 0) { etoile4([-12, 10, 2][i], [-26, -8, 16][i], d + (actif ? 2.5 : 1), 0); F('#ffffff'); }
    }
  }

  // ---------- Porte fermée par un sort ----------
  function porte(ctx, x, y, w, h, o) {
    o = o || {};
    var t = +o.t || 0, hor = w >= h, L = hor ? w : h, l = hor ? h : w, n, i, a, c, pas, p = [], q;
    if (!(w > 0) || !(h > 0)) return;
    X.translate(x, y);
    if (!hor) { X.transform(0, 1, 1, 0, 0, 0); }      // on dessine toujours dans la longueur
    EP = Math.max(1.1, Math.min(3, l * 0.075));
    B(0, 0, L, l, l * 0.16); FS(BOIS);
    n = Math.max(2, Math.round(L / (l * 0.55)));
    for (i = 1; i < n; i++) Li([i * L / n, EP, i * L / n, l - EP], BOIS2, EP * 0.7);
    B(L * 0.04, l * 0.1, Math.max(2, L * 0.05), l * 0.8, 1); FS(FER, EP * 0.7);
    B(L * 0.91, l * 0.1, Math.max(2, L * 0.05), l * 0.8, 1); FS(FER, EP * 0.7);
    // chaîne de runes vertes
    n = Math.max(2, Math.round(L / l * 1.1)); pas = L * 0.76 / n;
    for (i = 0; i <= n * 2; i++) p.push(L * 0.12 + i * pas / 2, l / 2 + (i % 2 ? (i % 4 === 1 ? -1 : 1) * l * 0.2 : 0));
    for (i = 0; i < n; i++) { a = 0.55 + 0.35 * Math.sin(t * 4 + i * 1.3); lueur(L * 0.12 + (i + 0.5) * pas, l / 2, l * 0.85, 'vert', a); }
    Co(p); S(TR, l * 0.13 + EP); Co(p); S('#5dff9a', l * 0.13);
    for (i = 0; i < n; i++) {
      c = L * 0.12 + (i + 0.5) * pas; a = 0.75 + 0.25 * Math.sin(t * 4 + i * 1.3); q = l * 0.2;
      P([c, l / 2 - q, c + q, l / 2, c, l / 2 + q, c - q, l / 2]); FS('#2c8f5a', EP * 0.8);
      X.save(); X.globalAlpha *= a;
      if (i % 3 === 0) { etoile4(c, l / 2, q * 0.62, 0); F('#d6ffe0'); }
      else if (i % 3 === 1) { emb(1, c, l / 2, q * 0.48, '#d6ffe0', null); }
      else { R(c, l / 2 - q * 0.3, q * 0.16); F('#d6ffe0'); R(c - q * 0.3, l / 2 + q * 0.22, q * 0.16); F('#d6ffe0'); R(c + q * 0.3, l / 2 + q * 0.22, q * 0.16); F('#d6ffe0'); }
      X.restore();
    }
  }

  // ---------- Meubles de décor ----------
  function meuble(ctx, x, y, s, nom, o) {
    o = o || {};
    var t = +o.t || 0, u = s / 100, i, a, p, k;
    if (!(s > 0)) return;
    X.translate(x, y); X.scale(u, u);
    EP = Math.max(2.4, 1.15 / u);
    switch (nom) {
      case 'etagere':
        ombreSol(0, 41, 32, 5);
        B(-31, -36, 62, 76, 3); FS(BOIS2);
        k = ['#e5484d', '#3b82f6', '#f5c518', '#3fbf6f', '#9b5de5', '#f28c28', '#22c7c7'];
        for (a = 0; a < 3; a++) {
          B(-27, -32 + a * 24, 54, 20, 1.5); F('#33203f');
          for (i = 0; i < 7; i++) {
            if ((i + a * 3) % 5 === 4) continue;
            p = 11 + hach(i + a * 7) * 6;
            if (a === 1 && i > 4) continue;
            B(-26 + i * 7.4, -12 + a * 24 - p, 6.4, p, 1); FS(k[(i + a * 2) % 7], EP * 0.55);
          }
        }
        R(18, 6, 6); FS('#7be07b', EP * 0.7); B(15.5, -5, 5, 5, 1); FS(BOIS3, EP * 0.6);
        break;
      case 'tapis':
        for (i = 0; i < 9; i++) { Li([-36 + i * 9, -34, -36 + i * 9, -30], OR, 2); Li([-36 + i * 9, 30, -36 + i * 9, 34], OR, 2); }
        B(-44, -30, 88, 60, 7); FS('#8a2f4f');
        B(-38, -24, 76, 48, 4); S(OR, 2.2);
        P([0, -17, 24, 0, 0, 17, -24, 0]); FS('#b8456b', EP * 0.7);
        etoile5(0, 0, 9, 0); F(OR);
        R(-30, -16, 2.4); F(OR); R(30, -16, 2.4); F(OR); R(-30, 16, 2.4); F(OR); R(30, 16, 2.4); F(OR);
        break;
      case 'lit':
        ombreSol(0, 42, 30, 5);
        B(-25, -38, 50, 80, 6); FS(BOIS2);
        B(-21, -32, 42, 70, 5); FS(PARCH, EP * 0.8);
        B(-15, -30, 30, 16, 7); FS('#ffffff', EP * 0.8);
        B(-21, -8, 42, 46, 5); FS('#6c4bd1', EP * 0.85);
        B(-21, -8, 42, 9, 4); FS('#a58bf5', EP * 0.8);
        etoile5(-8, 12, 4, 0); F(OR); etoile5(9, 24, 3.2, 0.3); F(OR); emb(1, 8, 9, 4.6, OR, null);
        B(-28, -46, 56, 11, 4.5); FS(BOIS);
        break;
      case 'plante':
        ombreSol(0, 40, 24, 6);
        a = Math.sin(t * 1.6) * 0.06;
        feuille(0, 10, 40, 9, -0.95 + a, '#3f9a4e'); feuille(0, 10, 40, 9, 0.95 + a, '#3f9a4e');
        feuille(0, 10, 50, 10, -0.45 + a, '#4fae5a'); feuille(0, 10, 50, 10, 0.45 + a, '#4fae5a');
        feuille(0, 10, 56, 10.5, a, '#7fd06a');
        P([-19, 12, 19, 12, 14, 38, -14, 38]); FS('#c96a3d');
        B(-22, 6, 44, 9, 3.5); FS('#e08a55');
        break;
      case 'tonneau':
        ombreSol(0, 40, 28, 6);
        X.beginPath(); X.moveTo(-20, -28); X.quadraticCurveTo(-31, 5, -20, 38); X.lineTo(20, 38); X.quadraticCurveTo(31, 5, 20, -28); X.closePath(); FS(BOIS3);
        Co([-8, -24, -11, 5, -8, 36]); S(BOIS, 1.6); Co([8, -24, 11, 5, 8, 36]); S(BOIS, 1.6);
        O(0, -28, 20, 6.5); FS(BOIS);
        courbe([-24.5, -13, 0, -6.5, 24.5, -13], FER, 4); courbe([-24.5, 22, 0, 29, 24.5, 22], FER, 4);
        R(0, 6, 3.2); FS(BOIS2, EP * 0.7);
        break;
      case 'table':
        ombreSol(0, 39, 38, 7);
        barre(-24, 12, -26, 38, BOIS2, 5); barre(24, 12, 26, 38, BOIS2, 5); barre(0, 18, 0, 41, BOIS2, 5);
        O(0, 0, 41, 23); FS(BOIS3);
        O(0, -1, 33, 17); S(BOIS, 1.8);
        B(-20, -8, 17, 12, 1.5); FS('#3b82f6', EP * 0.7); B(-18.5, -7, 14, 9, 1); F(PARCH);
        B(8, -10, 11, 12, 2.5); FS('#e9e4f7', EP * 0.7); X.beginPath(); X.arc(20, -4, 4, -PI / 2, PI / 2); S(TR, EP * 0.8);
        break;
      case 'telescope': lunette(t, false); break;
      case 'harpe':
        ombreSol(2, 41, 26, 5);
        for (i = 0; i < 7; i++) {
          p = -15 + i * 4.2; a = (i === ((t * 2) | 0) % 7) ? Math.sin(t * 40) * 0.8 : 0;
          Li([p + a, -27 - i * 0.6, p, -10 + i * 6.6], '#fff6d0', 1.1);
        }
        X.beginPath(); X.moveTo(-25, -22); X.quadraticCurveTo(-6, -46, 17, -38); X.lineTo(19, 36); X.lineTo(10, 36); X.lineTo(10, -27);
        X.quadraticCurveTo(-5, -33, -17, -18); X.quadraticCurveTo(-10, 12, 12, 30); X.lineTo(10, 37); X.quadraticCurveTo(-26, 12, -25, -22); X.closePath(); FS(OR);
        B(0, 35, 26, 7, 3); FS(OR2);
        R(17, -38, 5.5); FS(OR2, EP * 0.8);
        break;
      case 'fontaine':
        ombreSol(0, 38, 42, 8);
        O(0, 18, 41, 20); FS(PIERRE);
        O(0, 15, 34, 15); FS('#6ec6ff', EP * 0.8);
        for (i = 0; i < 2; i++) { p = (t * 0.5 + i * 0.5) % 1; alpha(1 - p, function () { O(0, 15, 8 + p * 24, 3.5 + p * 10.5); S('#e8f7ff', 1.6); }); }
        B(-6.5, -12, 13, 28, 3); FS(PIERRE);
        O(0, -14, 17, 6.5); FS(PIERRE); O(0, -15, 12.5, 4); F('#6ec6ff');
        for (i = 0; i < 6; i++) {
          p = (t * 0.9 + i / 6) % 1; a = i % 2 ? 1 : -1;
          R(a * (4 + p * 16), -18 - Math.sin(p * PI) * 10 + p * 30, 2.2); F('#bfe9ff');
        }
        Li([0, -17, 0, -28 - Math.sin(t * 5) * 2], '#bfe9ff', 3);
        break;
      case 'enclume':
        ombreSol(0, 40, 30, 6);
        B(-16, 12, 32, 27, 4); FS(BOIS); O(0, 13, 16, 5); FS(BOIS3);
        X.beginPath(); X.moveTo(-30, -16); X.lineTo(22, -16); X.lineTo(36, -9); X.lineTo(22, -4); X.lineTo(11, -4); X.quadraticCurveTo(7, 6, 15, 13); X.lineTo(-15, 13); X.quadraticCurveTo(-7, 6, -11, -4); X.lineTo(-26, -4); X.closePath(); FS(FER);
        Li([-26, -12.5, 18, -12.5], '#8e88ad', 2);
        barre(-34, 36, -18, 14, BOIS3, 3.6);
        X.save(); X.translate(-36, 37); X.rotate(-0.6); B(-8, -5, 16, 10, 2); FS(FER, EP * 0.8); X.restore();
        break;
      case 'armoire':
        ombreSol(0, 42, 32, 5);
        B(-24, 34, 8, 8, 2); FS(BOIS2); B(16, 34, 8, 8, 2); FS(BOIS2);
        B(-28, -38, 56, 76, 4); FS(BOIS);
        B(-24, -30, 22, 62, 2); FS(BOIS3, EP * 0.8); B(2, -30, 22, 62, 2); FS(BOIS3, EP * 0.8);
        emb(1, -13, -12, 5.5, BOIS, null); etoile5(13, -12, 5.5, 0); F(BOIS);
        R(-5, 4, 2.6); FS(OR, EP * 0.7); R(5, 4, 2.6); FS(OR, EP * 0.7);
        B(-33, -45, 66, 10, 3.5); FS(BOIS2);
        break;
      case 'bougie':
        ombreSol(0, 34, 18, 5);
        O(0, 30, 17, 5.5); FS(OR2);
        B(-6.5, -6, 13, 36, 3); FS(PARCH);
        Co([-6.5, 2, -4, 8, -1.5, 3]); S('#d9c8a0', 1.6);
        flamme(0, -6, 7.5, t, 3);
        break;
      case 'caisse':
        ombreSol(0, 39, 30, 5);
        B(-28, -20, 56, 56, 3); FS(BOIS3);
        barre(-21, -13, 21, 29, BOIS, 6);
        B(-28, -20, 56, 9, 2); FS(BOIS, EP * 0.85); B(-28, 27, 56, 9, 2); FS(BOIS, EP * 0.85);
        B(-28, -20, 9, 56, 2); FS(BOIS, EP * 0.85); B(19, -20, 9, 56, 2); FS(BOIS, EP * 0.85);
        R(-23.5, -15.5, 1.4); F(TR); R(23.5, -15.5, 1.4); F(TR); R(-23.5, 31.5, 1.4); F(TR); R(23.5, 31.5, 1.4); F(TR);
        break;
      case 'banc':
        ombreSol(0, 36, 42, 5);
        B(-35, 8, 9, 26, 2); FS(BOIS2); B(26, 8, 9, 26, 2); FS(BOIS2);
        B(-42, -8, 84, 17, 5); FS(BOIS3);
        Li([-36, 0.5, 36, 0.5], BOIS, 1.8);
        break;
      case 'statue':
        ombreSol(0, 41, 26, 6);
        B(-21, 24, 42, 16, 3); FS(PIERRE2);
        P([-16, 24, -11, -4, 11, -4, 16, 24]); FS(PIERRE);
        R(0, -13, 11.5); FS(PIERRE);
        P([-6, -8, 6, -8, 0, 8]); FS('#b9b3cf', EP * 0.7);
        O(0, -21, 17, 4.6); FS(PIERRE);
        P([-10.5, -22, 0, -49, 10.5, -22]); FS(PIERRE);
        R(-4, -14, 1.4); F(PIERRE2); R(4, -14, 1.4); F(PIERRE2);
        etoile5(0, 12, 4.5, 0); F(PIERRE2);
        break;
      case 'coussin':
        ombreSol(0, 24, 30, 6);
        Cb([-30, -20, 0, -14, 30, -20, 25, 0, 30, 20, 0, 15, -30, 20, -25, 0]); FS('#9b5de5');
        Co([-18, -9, 0, -5, 18, -9]); S('#c9a8ff', 1.8); Co([-18, 9, 0, 6, 18, 9]); S('#c9a8ff', 1.8);
        R(0, 0, 3.6); FS(OR, EP * 0.7);
        R(-27, -18, 3.2); FS(OR, EP * 0.7); R(27, -18, 3.2); FS(OR, EP * 0.7); R(-27, 18, 3.2); FS(OR, EP * 0.7); R(27, 18, 3.2); FS(OR, EP * 0.7);
        break;
      default: // meuble inconnu : une caisse simple
        ombreSol(0, 39, 26, 5); B(-22, -14, 44, 50, 3); FS(BOIS3);
    }
  }

  // ---------- Effets ponctuels (p : avancement de 0 à 1 ; unité : un centième de s) ----------
  function effet(ctx, nom, x, y, s, p, o) {
    p = borne(p);
    var u = s / 100, e = 1 - (1 - p) * (1 - p), i, k, a, r, q, d, pts, xx, yy;
    if (!(s > 0)) return;
    X.translate(x, y); X.scale(u, u);
    EP = Math.max(1.8, 1.1 / u);
    switch (nom) {
      case 'sort': // éclair de magie verte en spirale
        lueur(0, 0, 40 + 50 * e, 'vert', (1 - p) * 0.85);
        X.globalAlpha *= 1 - p * p * p;
        for (k = 0; k < 2; k++) {
          pts = [];
          for (i = 0; i <= 14; i++) {
            a = k * PI + i * 0.42 + p * 5; r = (i / 14) * 62 * e + (i ? (i % 2 ? 4.5 : -4.5) : 0);
            pts.push(Math.cos(a) * r, Math.sin(a) * r);
          }
          P(pts, true); S(TR, 7 * (1 - p) + 2 + EP * 1.4); S('#4dea8c', 7 * (1 - p) + 2); S('#eafff0', 2.4 * (1 - p) + 0.8);
        }
        for (i = 0; i < 6; i++) {
          a = i * 1.05 + p * 3; r = (22 + 44 * hach(i + 3)) * e;
          etoile4(Math.cos(a) * r, Math.sin(a) * r, 5.5 * (1 - p) + 1.5, p * 4 + i); F('#d6ffe0');
        }
        break;
      case 'pouf': // nuage de transformation violet avec étoiles
        a = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
        lueur(0, 0, 52 + 30 * e, 'violet', 0.6 * a);
        X.globalAlpha *= a;
        pts = [0, -4 * e, 15 + 13 * e];
        for (i = 0; i < 8; i++) {
          d = i * TAU / 8 + hach(i) * 0.6; r = (8 + 36 * e) * (0.75 + hach(i + 5) * 0.5);
          pts.push(Math.cos(d) * r, Math.sin(d) * r * 0.85 - 6 * e, (11 + hach(i + 9) * 8) * (0.55 + e * 0.75));
        }
        for (i = 0; i < pts.length; i += 3) { R(pts[i], pts[i + 1], pts[i + 2]); S(TR, EP * 2); }
        for (i = 3; i < pts.length; i += 3) { R(pts[i], pts[i + 1], pts[i + 2]); F((i / 3) % 2 ? '#c9a8ff' : '#a57bf2'); }
        R(pts[0], pts[1], pts[2]); F('#e3d2ff');
        R(-5 - 4 * e, -9 - 6 * e, 5 + 4 * e); F('#f4ecff');
        for (i = 0; i < 6; i++) {
          d = i * TAU / 6 + 0.5; r = 22 + 50 * e;
          etoile5(Math.cos(d) * r, Math.sin(d) * r - 8 * e, 4.5 + 3.5 * Math.sin(PI * p), p * 5 + i); FS(OR, EP * 0.7);
        }
        break;
      case 'etoile': // étoile filante dorée qui monte
        q = -e * 120;
        X.globalAlpha *= p > 0.8 ? (1 - p) / 0.2 : 1;
        alpha(0.55, function () { P([-8, q + 4, 0, q + 30 + 60 * e * (1 - p * 0.5), 8, q + 4]); F(OR); P([-4, q + 4, 0, q + 18 + 40 * e * (1 - p * 0.5), 4, q + 4]); F('#fff7cf'); });
        for (i = 0; i < 7; i++) {
          yy = q + 16 + i * 14;
          if (yy > 4) continue;
          etoile4(Math.sin(i * 2.4) * 10, yy, (4.6 - i * 0.4) * (1 - p * 0.4), i + p * 6); F('#fff1b8');
        }
        lueur(0, q, 36, 'or', 0.85);
        etoile5(0, q, 15, p * 4); FS(OR);
        etoile5(0, q, 7, p * 4); F('#fff7cf');
        break;
      case 'arrosage': // gouttes, puis feuilles qui poussent
        X.globalAlpha *= p > 0.85 ? (1 - p) / 0.15 : 1;
        alpha(0.7, function () { O(0, 32, 10 + 30 * e, 2 + 5 * e); S('#7fd4ff', 2); });
        for (i = 0; i < 3; i++) {
          xx = -24 + i * 24; yy = (i === 1 ? 50 : 34) * e; d = Math.sin(i * 2.3 + 1) * 4 * e;
          courbe([xx, 31, xx + d * 0.4, 31 - yy * 0.5, xx + d, 31 - yy], '#4fae5a', 3.2);
          feuille(xx + d * 0.4, 31 - yy * 0.45, 17 * e + 1, 5.5 * e + 0.5, -1.15, '#7fd06a');
          feuille(xx + d * 0.7, 31 - yy * 0.72, 15 * e + 1, 5 * e + 0.5, 1.1, '#7fd06a');
          feuille(xx + d, 31 - yy + 2, 15 * e + 1, 5.5 * e + 0.5, d * 0.05, '#9be07a');
        }
        for (i = 0; i < 7; i++) {
          q = (p * 1.8 + hach(i)) % 1;
          alpha(q > 0.85 ? (1 - q) / 0.15 : 1, function () { emb(6, -31 + i * 10.4 + hach(i + 4) * 4, -72 + q * 98, 5.2, '#7fd4ff', TR); });
        }
        break;
      case 'bouclier': // bulle dorée qui éclate
        if (p < 0.6) {
          q = p / 0.6; r = 16 + 40 * (1 - (1 - q) * (1 - q));
          lueur(0, -10, r * 1.7, 'or', 0.5);
          R(0, -10, r); X.fillStyle = 'rgba(255,220,130,0.24)'; X.fill(); S(TR, 4 + EP * 1.4); S(OR, 4);
          X.beginPath(); X.arc(0, -10, r * 0.72, PI * 1.1, PI * 1.45); S('#fff7cf', 3.2);
          etoile4(r * 0.48, -10 - r * 0.48, 5 + 2 * Math.sin(q * 9), 0); F('#ffffff');
        } else {
          q = (p - 0.6) / 0.4; r = 56 + 26 * q;
          X.globalAlpha *= 1 - q;
          for (i = 0; i < 8; i++) {
            a = i * TAU / 8 + 0.2;
            X.beginPath(); X.arc(0, -10, r, a, a + 0.45 * (1 - q * 0.6)); S(TR, 4 + EP * 1.4); S(OR, 4);
            d = r + 10 * q;
            etoile4(Math.cos(a + 0.6) * d, -10 + Math.sin(a + 0.6) * d, 6 * (1 - q) + 2, q * 3 + i); F('#fff7cf');
          }
        }
        break;
      case 'miroir': // ondes argentées
        lueur(0, 0, 46 + 20 * e, 'bleu', 0.55 * (1 - p));
        for (i = 0; i < 3; i++) {
          q = p * 1.3 - i * 0.2;
          if (q <= 0 || q >= 1) continue;
          X.save(); X.globalAlpha *= 1 - q;
          O(0, 0, 12 + 56 * q, (12 + 56 * q) * 0.64); S(TR, 3.6 + EP); S('#e4ecff', 3.6);
          X.restore();
        }
        d = Math.sin(p * PI);
        for (i = 0; i < 5; i++) { a = hach(i + 2) * TAU; r = 14 + hach(i + 11) * 36; etoile4(Math.cos(a) * r, Math.sin(a) * r * 0.64, (2 + 6 * hach(i + 20)) * d + 0.01, p * 3 + i); F('#ffffff'); }
        break;
      case 'cloche': // ondes sonores dorées
        for (i = 0; i < 3; i++) {
          q = p * 1.35 - i * 0.22;
          if (q <= 0 || q >= 1) continue;
          r = 16 + 58 * q;
          X.save(); X.globalAlpha *= 1 - q * q;
          X.beginPath(); X.arc(0, 0, r, -0.75, 0.75); S(TR, 5 * (1 - q) + 2 + EP * 1.4); S(OR, 5 * (1 - q) + 2);
          X.beginPath(); X.arc(0, 0, r, PI - 0.75, PI + 0.75); S(TR, 5 * (1 - q) + 2 + EP * 1.4); S(OR, 5 * (1 - q) + 2);
          X.restore();
        }
        alpha(1 - p, function () { lueur(0, 0, 26, 'or', 0.8); etoile4(0, 0, 9 * (1 - p) + 2, p * 3); F('#fff7cf'); });
        break;
      case 'repare': // étincelles blanches
        lueur(0, 0, 44, 'blanc', 0.4 * Math.sin(p * PI));
        for (i = 0; i < 9; i++) {
          q = borne(p * 1.7 - hach(i) * 0.7); d = Math.sin(q * PI);
          if (d <= 0.02) continue;
          a = hach(i + 3) * TAU; r = 8 + hach(i + 7) * 42;
          etoile4(Math.cos(a) * r, Math.sin(a) * r - 10 * q, 3 + 10 * d, q * 2 + i); F('#ffffff'); S('#8fb4ff', 1.1);
        }
        break;
      case 'ruee': // anneau rouge qui s'élargit
        r = 10 + 62 * e;
        lueur(0, 0, r * 1.3, 'rouge', 0.45 * (1 - p));
        X.globalAlpha *= 1 - p * p;
        R(0, 0, r); S(TR, 8 * (1 - p) + 2 + EP * 1.4); S('#ff5a5a', 8 * (1 - p) + 2);
        R(0, 0, r * 0.62); S('#ffb0a0', 3 * (1 - p) + 1);
        for (i = 0; i < 10; i++) {
          a = i * TAU / 10 + 0.3; d = r + 15 + 8 * (1 - p);
          Li([Math.cos(a) * (r + 7), Math.sin(a) * (r + 7), Math.cos(a) * d, Math.sin(a) * d], '#ff5a5a', 3);
        }
        break;
      default:
    }
  }

  // ---------- Icônes de l'interface (balisage SVG en ligne, couleur du texte) ----------
  var PL = ' fill="currentColor" stroke="none"';
  function cheminRoue() {
    var d = '', i, a, r;
    for (i = 0; i < 32; i++) {
      a = (i + 0.5) / 32 * TAU - PI / 2; r = (i % 4 < 2) ? 9.6 : 7.1;
      d += (i ? 'L' : 'M') + (12 + Math.cos(a) * r).toFixed(2) + ' ' + (12 + Math.sin(a) * r).toFixed(2);
    }
    return d + 'z';
  }
  var HP = '<path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"' + PL + '/><path d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/>';
  var ET = 'M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z';
  var ICONES = {
    utiliser: '<path d="M7 12.5V6a1.5 1.5 0 0 1 3 0v5V4.5a1.5 1.5 0 0 1 3 0V11V5.5a1.5 1.5 0 0 1 3 0V12V8.5a1.5 1.5 0 0 1 3 0V15a7 7 0 0 1-7 7h-.8a6 6 0 0 1-4.9-2.5L3.3 15a1.6 1.6 0 0 1 2.6-1.9L7 14.5"/>',
    signaler: '<path d="M3.5 9.5v5l3 .6 8.5 3.9V5L6.5 8.9z"/><path d="M7 15.3 8.4 20H11l-1.2-3.6"/><path d="M18.5 8.5a5 5 0 0 1 0 7"/><path d="M19 4.5l1.5-1.5M19 19.5l1.5 1.5"/>',
    sort: '<path d="M4 20 13 11" stroke-width="2.6"/><path d="M16.5 3.6l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1z"' + PL + '/><path d="M20 13.5v3M18.5 15h3M8.5 3.5v2.4M7.3 4.7h2.4"/>',
    saboter: '<path d="M3.5 12h17"/><path d="M5 12c-.8 5 2 9 7 9s7.8-4 7-9"/><path d="M13.6 1.5 8.8 8.4h3l-1.6 5.4 6-7.4H13l1.8-4.9z"' + PL + '/>',
    miroir: '<ellipse cx="12" cy="9.5" rx="6" ry="7.5"/><path d="M12 17v4M8 21h8"/><path d="M9.3 8.6c.4-1.7 1.4-2.9 2.9-3.4"/>',
    cloche: '<path d="M5.5 16.5c1.4-1.4 1.8-3 1.8-6a4.7 4.7 0 0 1 9.4 0c0 3 .4 4.6 1.8 6z"/><path d="M10 19.5a2 2 0 0 0 4 0"/><path d="M12 3.2v2.6"/>',
    carte: '<path d="M3.5 6.5 9 4.5l6 2 5.5-2v13L15 19.5l-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
    taches: '<path d="M4 6.5 5.5 8 8 5.3"/><path d="M11 7h9"/><path d="M4 12.5 5.5 14 8 11.3"/><path d="M11 13h9"/><rect x="4.2" y="17.2" width="3.6" height="3.6" rx=".8"/><path d="M11 19h9"/>',
    pause: '<rect x="5.5" y="4.5" width="4.6" height="15" rx="1.4"' + PL + '/><rect x="13.9" y="4.5" width="4.6" height="15" rx="1.4"' + PL + '/>',
    jouer: '<path d="M7.5 4.8v14.4a1 1 0 0 0 1.5.9l11.3-7.2a1 1 0 0 0 0-1.8L9 3.9a1 1 0 0 0-1.5.9z"' + PL + '/>',
    son: HP + '<path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.3a8 8 0 0 1 0 11.4"/>',
    muet: HP + '<path d="M16 9.5l5 5M21 9.5l-5 5"/>',
    musique: '<path d="M9 18V6l10-2v12"/><ellipse cx="6.6" cy="18" rx="2.7" ry="2.2"' + PL + '/><ellipse cx="16.6" cy="16" rx="2.7" ry="2.2"' + PL + '/><ellipse cx="6.6" cy="18" rx="2.7" ry="2.2"/><ellipse cx="16.6" cy="16" rx="2.7" ry="2.2"/>',
    reparer: '<path d="M14.7 6.3a4.5 4.5 0 0 0-5.9 5.9L3.5 17.5a2.1 2.1 0 0 0 3 3l5.3-5.3a4.5 4.5 0 0 0 5.9-5.9l-2.9 2.9-2.5-.5-.5-2.5z"/>',
    pouvoir: '<path d="M12 6.4l1.7 3.4 3.7.5-2.7 2.6.6 3.7-3.3-1.7-3.3 1.7.6-3.7-2.7-2.6 3.7-.5z"' + PL + '/><ellipse cx="12" cy="12" rx="10" ry="4.2" transform="rotate(-25 12 12)"/>',
    vote: '<path d="M4 13h16v7.5H4z"/><path d="M8.5 13V3.5h7V13"/><path d="M10.3 8.2l1.3 1.3 2.2-2.6"/>',
    passer: '<path d="M4 15.5a8 8 0 0 1 15-3"/><path d="M19.6 6.5v6H14"/><circle cx="10.5" cy="18.5" r="1.7"' + PL + '/>',
    pret: '<path d="M4.5 12.5l5 5L19.5 7" stroke-width="2.8"/>',
    chandelles: '<path d="M12 2.2c1.7 1.9 2.3 3.1 2.3 4.2a2.3 2.3 0 0 1-4.6 0c0-1.1.6-2.3 2.3-4.2z"' + PL + '/><rect x="9" y="10.5" width="6" height="10" rx="1"/><path d="M12 8.6v1.9M6 20.5h12"/>',
    chaudron: '<path d="M3.5 10.5h17"/><path d="M5 10.5c-1 5.5 2 9.5 7 9.5s8-4 7-9.5"/><path d="M8 19.6 7 21.5M16 19.6l1 1.9"/><circle cx="9" cy="6" r="1.3"/><circle cx="14" cy="4" r="1.9"/>',
    hiboux: '<path d="M5 4l3 2.2a6.5 6.5 0 0 1 8 0L19 4v8.5a7 7 0 0 1-14 0z"/><circle cx="9.2" cy="11" r="2"/><circle cx="14.8" cy="11" r="2"/><path d="M12 13.6l-1.1 1.9h2.2z"' + PL + '/>',
    portes: '<path d="M6 21V9a6 6 0 0 1 12 0v12"/><path d="M3.5 21h17"/><circle cx="14.6" cy="13.5" r="1.2"' + PL + '/><path d="M9.5 9.5a2.6 2.6 0 0 1 5 0"/>',
    etoile: '<path d="' + ET + '"' + PL + '/><path d="' + ET + '"/>',
    etoileVide: '<path d="' + ET + '"/>',
    cadenas: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><circle cx="12" cy="15.5" r="1.4"' + PL + '/>',
    maison: '<path d="M3.5 11.5 12 4l8.5 7.5"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/>',
    reglages: '<path d="' + cheminRoue() + '"/><circle cx="12" cy="12" r="2.8"/>',
    retour: '<path d="M20 12H5"/><path d="M11 5.5 4.5 12l6.5 6.5"/>',
    ecran: '<path d="M4 9V4.5h4.5M15.5 4.5H20V9M20 15v4.5h-4.5M8.5 19.5H4V15"/>',
    joueurs: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.6-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17.2 14.2c2.5.4 4.1 2.4 4.1 5.3"/>',
    robot: '<rect x="5" y="8" width="14" height="11.5" rx="2.6"/><path d="M12 8V4.8"/><circle cx="12" cy="3.6" r="1.3"' + PL + '/><circle cx="9.3" cy="12.5" r="1.5"' + PL + '/><circle cx="14.7" cy="12.5" r="1.5"' + PL + '/><path d="M9.5 16.2h5M2.8 12v4M21.2 12v4"/>',
    oeil: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"' + PL + '/>',
    esprit: '<path d="M5 21V10a7 7 0 0 1 14 0v11l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2z"/><circle cx="9.5" cy="10.5" r="1.3"' + PL + '/><circle cx="14.5" cy="10.5" r="1.3"' + PL + '/>',
    grenouille: '<circle cx="7.5" cy="7.5" r="3"/><circle cx="16.5" cy="7.5" r="3"/><path d="M4.6 8.6C3.3 10.1 2.5 12 2.5 13.8 2.5 17.5 6.5 20 12 20s9.5-2.5 9.5-6.2c0-1.8-.8-3.7-2.1-5.2"/><path d="M10.4 8.4h3.2"/><path d="M7 14.3c1.5 1.6 3.2 2.3 5 2.3s3.5-.7 5-2.3"/><circle cx="7.5" cy="7.5" r="1"' + PL + '/><circle cx="16.5" cy="7.5" r="1"' + PL + '/>',
    chapeau: '<path d="M7.3 14.6C4.4 15.1 2.5 16 2.5 17c0 1.9 4.3 3.4 9.5 3.4s9.5-1.5 9.5-3.4c0-1-1.9-1.9-4.8-2.4"/><path d="M7.3 14.6 11.5 3.5l2.2 3.3 3 7.8"/><path d="M7.3 14.6c2.8 1.3 6.6 1.3 9.4 0"/>',
    sablier: '<path d="M6.5 3.5h11M6.5 20.5h11"/><path d="M7.5 3.5v3c0 2.5 4.5 3.7 4.5 5.5s-4.5 3-4.5 5.5v3M16.5 3.5v3c0 2.5-4.5 3.7-4.5 5.5s4.5 3 4.5 5.5v3"/><path d="M9.6 19h4.8L12 16.4z"' + PL + '/>',
    bulle: '<path d="M4 5h16a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1h-8l-4.5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    croix: '<path d="M6 6l12 12M18 6 6 18" stroke-width="2.6"/>',
    plus: '<path d="M12 5v14M5 12h14" stroke-width="2.6"/>',
    moins: '<path d="M5 12h14" stroke-width="2.6"/>',
    outil: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5.5 5.5" stroke-width="2.6"/><path d="M8 9.5a2.8 2.8 0 0 1 2-2"/>'
  };
  function icone(nom) {
    var corps = Object.prototype.hasOwnProperty.call(ICONES, nom) ? ICONES[nom] : '<circle cx="12" cy="12" r="7"/>';
    return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + corps + '</svg>';
  }

  // ---------- Affiche du jeu (scène composée, sans interface ni texte) ----------
  function colonne(x, bas, l, c1, c2, c3) {
    X.fillStyle = c1; X.fillRect(x - l / 2, -10, l, bas + 10);
    X.fillStyle = c2; X.fillRect(x + l * 0.16, -10, l * 0.34, bas + 10);
    X.fillStyle = c3; X.fillRect(x - l * 0.36, -10, l * 0.13, bas + 10);
    Li([x - l / 2, -10, x - l / 2, bas], TR, EP); Li([x + l / 2, -10, x + l / 2, bas], TR, EP);
    B(x - l * 0.64, bas - l * 0.62, l * 1.28, l * 0.36, l * 0.1); FS(c1);
    B(x - l * 0.76, bas - l * 0.32, l * 1.52, l * 0.42, l * 0.1); FS(c1);
  }
  function banniere(x, y, l, hh, ci) {
    var c = COULEURS[ci];
    P([x - l, y, x + l, y, x + l, y + hh, x, y + hh - l * 0.8, x - l, y + hh]); FS(c.hex);
    Li([x - l, y + l * 0.5, x + l, y + l * 0.5], c.sombre, EP);
    emb(ci, x, y + hh * 0.48, l * 0.6, c.clair, c.sombre);
  }
  function dessinInterne(fn, x, y, hh, o) { var ep = EP; X.save(); fn(X, x, y, hh, o); X.restore(); EP = ep; MIROIR = 1; }
  function affiche(ctx, w, h, t) {
    t = +t || 0;
    if (!(w > 0) || !(h > 0)) return;
    var m = Math.min(w, h), pay = w > h * 1.15, vx = w * 0.5, sol = h * 0.56, i, j, k, x, y, d, g, l, a, s, r, x1, x2, xm;
    var heroH = Math.min(h * 0.6, w * 0.8), heroX = w * 0.36, heroY = h * 0.97;
    var pb = pointeBaguette(1), bx = heroX + pb[0] * heroH / 100, by = heroY + pb[1] * heroH / 100;      // bout de la baguette levée
    var cols = [vx - w * 0.5 - m * 0.02, vx - w * 0.4, vx - w * 0.19, vx + w * 0.19, vx + w * 0.4, vx + w * 0.5 + m * 0.02];
    var ww = Math.min(w * 0.125, h * 0.2), fx = vx + w * 0.295, fy = h * 0.37, sf = Math.min(w * 0.19, h * 0.3) / 116;
    var PAN = ['#ffd27a', '#ff9ec4', '#8fe3ff', '#c9a8ff', '#fff1b8', '#9be07a', '#ffb36b'];
    EP = Math.max(1.5, m * 0.005);
    X.beginPath(); X.rect(0, 0, w, h); X.clip();

    // mur du fond, de la voûte violette à la lumière dorée
    g = X.createLinearGradient(0, 0, 0, sol);
    g.addColorStop(0, '#46347f'); g.addColorStop(0.3, '#9a66a0'); g.addColorStop(0.66, '#f3b874'); g.addColorStop(1, '#ffe0a0');
    X.fillStyle = g; X.fillRect(0, 0, w, sol + 2);
    // pierres du mur
    alpha(0.13, function () {
      for (j = 0; j < 9; j++) {
        y = sol * (j / 9); Li([0, y, w, y], '#5a3a6a', EP * 0.6);
        for (i = 0; i < 14; i++) { x = w * ((i + (j % 2) * 0.5) / 13); Li([x, y, x, y + sol / 9], '#5a3a6a', EP * 0.6); }
      }
    });

    // grand vitrail du fond
    lueur(vx, h * 0.26, ww * 3.6, 'or', 0.75);
    X.save();
    X.beginPath(); X.moveTo(vx - ww, sol - h * 0.09); X.lineTo(vx - ww, h * 0.06 + ww); X.quadraticCurveTo(vx - ww, h * 0.05, vx, h * 0.035); X.quadraticCurveTo(vx + ww, h * 0.05, vx + ww, h * 0.06 + ww); X.lineTo(vx + ww, sol - h * 0.09); X.closePath();
    X.fillStyle = '#fff6cf'; X.fill(); X.clip();
    d = ww * 0.4;
    for (j = -1; j < (sol / d) + 2; j++) for (i = -3; i <= 3; i++) {
      x = vx + i * d + (j % 2 ? d / 2 : 0); y = h * 0.03 + j * d * 0.62;
      P([x, y - d * 0.6, x + d * 0.5, y, x, y + d * 0.6, x - d * 0.5, y]);
      X.fillStyle = PAN[Math.floor(hach(i * 7 + j * 13 + 40) * 7)]; X.globalAlpha = 0.78; X.fill(); X.globalAlpha = 1;
      S('#6a4a7a', EP * 0.55);
    }
    lueur(vx, h * 0.2, ww * 1.5, 'blanc', 0.55);
    etoile5(vx, h * 0.2, ww * 0.5, 0); FS(OR, EP * 0.8); etoile5(vx, h * 0.2, ww * 0.24, 0); F('#fffbe6');
    Li([vx, h * 0.2 + ww * 0.55, vx, sol], '#6a4a7a', EP);
    X.restore();
    X.beginPath(); X.moveTo(vx - ww, sol - h * 0.09); X.lineTo(vx - ww, h * 0.06 + ww); X.quadraticCurveTo(vx - ww, h * 0.05, vx, h * 0.035); X.quadraticCurveTo(vx + ww, h * 0.05, vx + ww, h * 0.06 + ww); X.lineTo(vx + ww, sol - h * 0.09); X.closePath();
    S(TR, EP * 4); S('#a97fb5', EP * 2.2);
    B(vx - ww * 1.2, sol - h * 0.095, ww * 2.4, h * 0.022, 3); FS('#c9a0c0');

    // rosaces des travées de côté
    for (k = -1; k <= 1; k += 2) {
      x = vx + k * w * 0.295; y = h * 0.135; r = Math.min(w * 0.062, h * 0.085);
      lueur(x, y, r * 2.6, 'or', 0.6);
      for (i = 0; i < 8; i++) {
        X.beginPath(); X.moveTo(x, y); X.arc(x, y, r, i * TAU / 8, (i + 1) * TAU / 8); X.closePath();
        X.fillStyle = PAN[(i * 3 + (k > 0 ? 1 : 4)) % 7]; X.fill(); S('#6a4a7a', EP * 0.6);
      }
      R(x, y, r * 0.3); FS('#fff6cf', EP * 0.7);
      R(x, y, r); S(TR, EP * 3.4); S('#a97fb5', EP * 1.8);
    }
    banniere(vx - w * 0.295, h * 0.27, Math.min(w * 0.05, h * 0.06), h * 0.2, 1);

    // l'ombre du farfadet et sa lueur verte
    lueur(fx, fy + sf * 10, sf * 125, 'vert', 1); lueur(fx, fy, sf * 70, 'vert', 0.7);
    X.save(); X.translate(fx, fy); X.scale(sf, sf);
    d = (sol - fy) / sf;
    X.globalAlpha = 0.82; X.fillStyle = '#1d2547';
    X.beginPath(); X.moveTo(-17, -16);
    X.quadraticCurveTo(-8, -50, 10, -62); X.quadraticCurveTo(22, -64, 26, -52); X.quadraticCurveTo(16, -56, 12, -46); X.quadraticCurveTo(14, -30, 18, -15);
    X.lineTo(62, -32); X.lineTo(24, 5);
    X.quadraticCurveTo(22, 20, 34, 24); X.lineTo(50, 6); X.lineTo(55, -14); X.lineTo(59, 3); X.lineTo(69, -10); X.lineTo(66, 7); X.lineTo(79, 1); X.lineTo(67, 19); X.lineTo(47, 46);
    X.quadraticCurveTo(50, 80, 56, d); X.lineTo(-50, d); X.quadraticCurveTo(-46, 64, -40, 44);
    X.lineTo(-60, 56); X.lineTo(-74, 48); X.lineTo(-66, 59); X.lineTo(-81, 62); X.lineTo(-66, 67); X.lineTo(-74, 77); X.lineTo(-56, 70); X.lineTo(-30, 30);
    X.quadraticCurveTo(-22, 20, -24, 5); X.lineTo(-62, -32); X.closePath(); X.fill();
    X.globalAlpha = 0.95;
    O(-8.5, -3, 5.2, 2.4, 0.35); X.fillStyle = '#c4ffd2'; X.fill(); O(9.5, -3, 5.2, 2.4, -0.35); X.fill();
    X.restore();

    // voûtes entre les colonnes
    for (i = 0; i < 5; i++) {
      x1 = cols[i]; x2 = cols[i + 1]; xm = (x1 + x2) / 2; y = h * (i === 2 ? 0.2 : 0.17);
      X.beginPath(); X.moveTo(x1, -5); X.lineTo(x1, y); X.quadraticCurveTo(x1 + (xm - x1) * 0.12, h * 0.012, xm, -h * 0.012); X.quadraticCurveTo(x2 - (x2 - xm) * 0.12, h * 0.012, x2, y); X.lineTo(x2, -5); X.closePath();
      X.fillStyle = '#3a2a6e'; X.fill(); S(TR, EP * 1.2);
    }

    // sol : dalles en perspective et tapis
    g = X.createLinearGradient(0, sol, 0, h);
    g.addColorStop(0, '#ffdfa6'); g.addColorStop(0.5, '#eeb878'); g.addColorStop(1, '#c98a5c');
    X.fillStyle = g; X.fillRect(0, sol, w, h - sol);
    var RY = [0, 0.07, 0.17, 0.31, 0.5, 0.74, 1.05];
    function xDalle(ii, f) { return vx + ii * (w * 0.036 + (w * 0.27 - w * 0.036) * f); }
    for (j = 0; j < 6; j++) for (i = -14; i < 14; i++) {
      if ((i + j) & 1) continue;
      P([xDalle(i, RY[j]), sol + (h - sol) * RY[j], xDalle(i + 1, RY[j]), sol + (h - sol) * RY[j], xDalle(i + 1, RY[j + 1]), sol + (h - sol) * RY[j + 1], xDalle(i, RY[j + 1]), sol + (h - sol) * RY[j + 1]]);
      X.fillStyle = 'rgba(160,92,70,0.17)'; X.fill();
    }
    P([vx - w * 0.03, sol, vx + w * 0.03, sol, vx + w * 0.25, h + 4, vx - w * 0.25, h + 4]); FS('#b8436a', EP);
    Li([vx - w * 0.022, sol, vx - w * 0.2, h + 4], OR, EP * 1.3); Li([vx + w * 0.022, sol, vx + w * 0.2, h + 4], OR, EP * 1.3);
    B(-5, sol - h * 0.012, w + 10, h * 0.02, 0); FS('#c9905f', EP * 0.8);
    // rayons de lumière du vitrail
    P([vx - ww, h * 0.12, vx + ww, h * 0.12, vx + ww * 3.4, h, vx - ww * 3.4, h]); X.fillStyle = 'rgba(255,244,200,0.17)'; X.fill();
    P([vx - ww * 0.5, h * 0.12, vx + ww * 0.5, h * 0.12, vx + ww * 1.6, h, vx - ww * 1.6, h]); X.fillStyle = 'rgba(255,250,220,0.13)'; X.fill();

    // colonnes du fond et du milieu
    colonne(cols[2], sol + h * 0.004, m * 0.052, '#f0d2a6', '#d0a583', '#fff0cf');
    colonne(cols[3], sol + h * 0.004, m * 0.052, '#f0d2a6', '#d0a583', '#fff0cf');
    colonne(cols[1], sol + h * 0.075, m * 0.08, '#c99aa2', '#9c7290', '#e9c4bd');
    colonne(cols[4], sol + h * 0.075, m * 0.08, '#c99aa2', '#9c7290', '#e9c4bd');
    banniere(cols[2], h * 0.2, m * 0.022, h * 0.13, 0); banniere(cols[3], h * 0.2, m * 0.022, h * 0.13, 2);

    // chandelles qui flottent
    var CH = [0.1, 0.25, 1, 0.26, 0.1, 0.7, 0.41, 0.27, 0.55, 0.6, 0.3, 0.6, 0.71, 0.075, 0.75, 0.92, 0.2, 1.05, 0.17, 0.43, 0.8, 0.565, 0.4, 0.45, 0.97, 0.42, 0.9, 0.03, 0.06, 0.9];
    for (i = 0; i < CH.length; i += 3) {
      r = CH[i + 2] * m * 0.015; x = w * CH[i]; y = h * CH[i + 1] + Math.sin(t * 1.5 + i) * m * 0.006;
      lueur(x, y - r, r * 8, 'or', 0.6);
      B(x - r * 0.62, y, r * 1.24, r * 3.6, r * 0.3); FS(PARCH, Math.max(1, EP * 0.7 * CH[i + 2]));
      flamme(x, y, r, t, i);
    }

    // la lumière de la baguette
    lueur(bx, by, heroH * 0.85, 'or', 0.9);
    for (i = 0; i < 12; i++) {
      a = i * TAU / 12 + t * 0.12; r = heroH * (0.42 + 0.3 * hach(i + 2));
      P([bx, by, bx + Math.cos(a - 0.05) * r, by + Math.sin(a - 0.05) * r, bx + Math.cos(a + 0.05) * r, by + Math.sin(a + 0.05) * r]);
      X.fillStyle = 'rgba(255,246,205,0.2)'; X.fill();
    }

    // au fond de la salle : des apprentis qui se méfient les uns des autres
    s = h * 0.2;
    dessinInterne(perso, w * (pay ? 0.13 : 0.115), sol + h * 0.085, s, { couleur: 1, chapeau: 2, dir: 1, t: t, humeur: 1 });
    dessinInterne(perso, w * (pay ? 0.64 : 0.7), sol + h * 0.066, s * 0.96, { couleur: 5, chapeau: 4, dir: 1, t: t + 1, humeur: 1 });
    dessinInterne(perso, w * (pay ? 0.775 : 0.875), sol + h * 0.1, s * 1.04, { couleur: 6, chapeau: 7, dir: -1, t: t + 2, humeur: 1, familier: 1 });

    // colonnes du premier plan, dans l'ombre
    colonne(cols[0], sol + h * 0.2, m * 0.17, '#4a3a86', '#372a6b', '#6a57a8');
    colonne(cols[5], sol + h * 0.2, m * 0.17, '#4a3a86', '#372a6b', '#6a57a8');

    lueur(bx, by, heroH * 0.42, 'or', 0.85);
    lueur(bx, by, heroH * 0.24, 'blanc', 0.8);

    // la grenouille au petit chapeau rouge, puis le héros
    dessinInterne(grenouille, heroX + heroH * (pay ? 0.56 : 0.5), h * 0.955, heroH * 0.36, { couleur: 0, chapeau: 0, t: t });
    dessinInterne(perso, heroX, heroY, heroH, { couleur: 4, chapeau: 0, dir: 1, t: t, geste: 1, humeur: 2 });

    // étincelles et poussières dorées
    for (i = 0; i < 16; i++) {
      a = hach(i + 60) * TAU; r = heroH * (0.14 + hach(i + 70) * 0.5); d = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
      etoile4(bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.9, m * (0.006 + 0.012 * hach(i + 80)) * (0.5 + d * 0.7), i); F(i % 3 ? '#fffbe6' : OR);
    }
    for (i = 0; i < 26; i++) {
      x = w * hach(i + 100); y = h * hach(i + 130) * 0.9 + Math.sin(t + i) * m * 0.004;
      alpha(0.35 + 0.3 * hach(i + 160), function () { R(x, y, m * (0.002 + 0.003 * hach(i + 190))); X.fillStyle = '#fff6d0'; X.fill(); });
    }
  }


  // ---------- Interface publique ----------
  // Chaque fonction garde et rend l'état du contexte (save / restore) et le contexte courant du module.
  function publique(fn) {
    return function (ctx) {
      var avant = X, ep = EP, terni = TERNI;
      if (!ctx) return;
      X = ctx; ctx.save();
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      try { return fn.apply(null, arguments); }
      finally { ctx.restore(); X = avant; EP = ep; TERNI = terni; MIROIR = 1; }
    };
  }
  QJS.dessin = {
    COULEURS: COULEURS,
    perso: publique(perso),
    grenouille: publique(grenouille),
    embleme: publique(embleme),
    poste: publique(poste),
    miroir: publique(miroir),
    porte: publique(porte),
    meuble: publique(meuble),
    effet: publique(effet),
    icone: icone,
    affiche: publique(affiche),
    // Décalage [dx, dy] du bout de la baguette par rapport aux pieds (pour y faire partir un effet)
    baguette: function (h, o) { o = o || {}; var p = pointeBaguette(borne(o.geste)), u = (+h || 0) / 100; return [p[0] * u * (o.dir < 0 ? -1 : 1), p[1] * u]; }
  };
})();
