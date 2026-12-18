// ==========================================================================
// 70-lecons.js — les petites leçons animées montrées avant chaque mission
//
//   QJS.lecons.jouer(canvas, id, o)  ->  { arreter: function () {} }
//
// Le canvas fait 640 × 360 (affiché plus petit sur téléphone). Chaque leçon est une courte scène
// qui tourne en boucle (6 à 9 secondes) et illustre la phrase affichée sous le canvas par la page.
// Règles : aucun texte dessiné (ni lettre ni chiffre : le jeu est traduit en 5 langues), une seule
// boucle d'animation par leçon, aucun hasard libre (tout dépend du temps écoulé), aucun stockage,
// aucun réseau. Les dessins viennent de QJS.dessin (20-dessin.js).
// Une scène = SCENES[id] = function (g, t), avec t en secondes dans la boucle et la durée dans « .d ».
// ==========================================================================
(function () {
  'use strict';
  var QJS = window.QJS = window.QJS || {};

  var W = 640, H = 360, MUR = 200, PIEDS = 308, FOND = 292, HP = 140;   // bas du mur, ligne des pieds, ligne des meubles, taille d'un personnage
  var TAU = Math.PI * 2, PI = Math.PI;
  var TR = '#1b1230', NUIT = '#1a1436', OR = '#ffd27a', OR2 = '#d89b2b', PARCH = '#f3e6c4';
  var VERT = '#5ee08a', ROUGE = '#ff5a5f', SORT = '#4dea8c', ALLIE = '#4fd08a', BOIS = '#a86a3d';
  var D = null;              // QJS.dessin, relu à chaque image

  // ---------- Petits calculs ----------
  function b01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function seg(t, a, b) { return b01((t - a) / (b - a)); }
  function doux(p) { return p * p * (3 - 2 * p); }
  function mix(a, b, p) { return a + (b - a) * p; }
  function entre(t, a, b) { return t >= a && t < b; }
  // Apparition avec un petit rebond (0 avant « a », 1 ensuite) ; disparition douce avant « b » si donné
  function pop(t, a, b) {
    var p = seg(t, a, a + 0.3), k = p * (1 + 0.28 * Math.sin(p * PI));
    if (b !== undefined) k *= 1 - seg(t, b - 0.2, b);
    return k;
  }
  // Pseudo-hasard fixe pour un indice
  function hach(n) { var v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  // Trajet par étapes : K = [t0, x0, y0, t1, x1, y1, …] ; rend la position, le sens et « bouge »
  function chemin(t, K, dir0) {
    var n = K.length / 3, i, a, b, p, r = { x: K[1], y: K[2], bouge: false, dir: dir0 || 1 };
    for (i = 0; i < n - 1; i++) {
      a = i * 3; b = a + 3;
      if (t <= K[a]) break;
      if (K[b + 1] !== K[a + 1]) r.dir = K[b + 1] > K[a + 1] ? 1 : -1;
      if (t < K[b]) {
        p = (t - K[a]) / (K[b] - K[a]);
        r.x = mix(K[a + 1], K[b + 1], p); r.y = mix(K[a + 2], K[b + 2], p);
        r.bouge = K[b + 1] !== K[a + 1] || K[b + 2] !== K[a + 2];
        return r;
      }
      r.x = K[b + 1]; r.y = K[b + 2];
    }
    return r;
  }

  // ---------- Tracés ----------
  function rond(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }
  function ovale(g, x, y, rx, ry) { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); }
  function boite(g, x, y, w, h, r) {
    r = Math.min(r || 0, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }
  function poly(g, p, ouvert) {
    g.beginPath(); g.moveTo(p[0], p[1]);
    for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    if (!ouvert) g.closePath();
  }
  function plein(g, c) { g.fillStyle = c; g.fill(); }
  function trait(g, c, l) { g.strokeStyle = c || TR; g.lineWidth = l || 3; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); }
  function pleinTrait(g, c, l) { plein(g, c); trait(g, TR, l); }
  // Ligne brisée avec son contour sombre
  function ligne(g, p, c, l) { poly(g, p, true); trait(g, TR, l + 4); poly(g, p, true); trait(g, c, l); }
  function etoile(g, x, y, r, rot, c, sansTrait) {
    var k, a, rr;
    g.beginPath();
    for (k = 0; k < 10; k++) { a = (rot || 0) - PI / 2 + k * PI / 5; rr = k % 2 ? r * 0.46 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); plein(g, c || OR); if (!sansTrait) trait(g, TR, Math.max(1.5, r * 0.16));
  }
  function eclat(g, x, y, r, rot, c) {
    var k, a, rr;
    g.beginPath();
    for (k = 0; k < 8; k++) { a = (rot || 0) + k * PI / 4; rr = k % 2 ? r * 0.3 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    g.closePath(); plein(g, c || '#fffbe6');
  }
  function lueur(g, x, y, r, rvb, a) {
    var d;
    if (!(r > 0) || !(a > 0)) return;
    d = g.createRadialGradient(x, y, 0, x, y, r);
    d.addColorStop(0, 'rgba(' + rvb + ',' + Math.min(1, a) + ')'); d.addColorStop(0.5, 'rgba(' + rvb + ',' + Math.min(1, a) * 0.35 + ')'); d.addColorStop(1, 'rgba(' + rvb + ',0)');
    g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function voile(g, a, c) { if (a > 0) { g.save(); g.globalAlpha = Math.min(1, a); g.fillStyle = c || NUIT; g.fillRect(0, 0, W, H); g.restore(); } }

  // ---------- Décor : la salle (mur du fond, sol en damier), peinte une fois puis recopiée ----------
  var fonds = {};
  function peindreSalle(x, v) {
    var d, i, k, ya, yb, fy = MUR - 150, bas = H - fy, cw = 92, xa, xb;
    d = x.createLinearGradient(0, 0, 0, MUR);
    d.addColorStop(0, v === 3 ? '#1c1640' : '#2a1f55'); d.addColorStop(1, v === 3 ? '#2a2058' : '#3d2f78');
    x.fillStyle = d; x.fillRect(0, 0, W, MUR);
    // pierres du mur
    for (k = 0; k < 6; k++) for (i = 0; i < 9; i++) {
      if (hach(i + k * 13) < 0.45) continue;
      boite(x, i * 80 - (k % 2) * 40 + 6, 8 + k * 32, 68, 26, 6);
      x.fillStyle = hach(i * 3 + k) < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(12,7,32,0.13)'; x.fill();
    }
    // fenêtres en arche avec le ciel de nuit
    if (v === 1 || v === 2) for (k = 0; k < 2; k++) {
      xa = v === 2 ? [250, 390][k] : [96, 544][k];
      x.save(); x.translate(xa, 0);
      x.beginPath(); x.moveTo(-40, 150); x.lineTo(-40, 62); x.quadraticCurveTo(-40, 22, 0, 22); x.quadraticCurveTo(40, 22, 40, 62); x.lineTo(40, 150); x.closePath();
      plein(x, '#6f6890'); trait(x, TR, 3);
      x.beginPath(); x.moveTo(-31, 143); x.lineTo(-31, 62); x.quadraticCurveTo(-31, 31, 0, 31); x.quadraticCurveTo(31, 31, 31, 62); x.lineTo(31, 143); x.closePath();
      plein(x, '#141033'); trait(x, TR, 2.5);
      for (i = 0; i < 6; i++) eclat(x, -22 + hach(i + k * 7) * 44, 48 + hach(i + 20 + k * 5) * 84, 2 + hach(i + 40) * 2.5, 0, '#fff6d0');
      if (k === 0) { rond(x, 10, 62, 11); plein(x, '#fff1b8'); rond(x, 15, 58, 10); plein(x, '#141033'); }
      poly(x, [0, 31, 0, 143], true); trait(x, TR, 2.5); poly(x, [-31, 90, 31, 90], true); trait(x, TR, 2.5);
      x.restore();
    }
    // bannières
    if (v === 2) for (k = 0; k < 2; k++) {
      xa = [70, 570][k];
      poly(x, [xa - 24, 14, xa + 24, 14, xa + 24, 120, xa, 140, xa - 24, 120]); pleinTrait(x, k ? '#3b5fb8' : '#9b3b5a', 3);
      etoile(x, xa, 66, 13, 0, OR);
      boite(x, xa - 30, 8, 60, 9, 4); pleinTrait(x, OR2, 2.5);
    }
    // sol en damier, en perspective légère
    x.fillStyle = '#4b3d88'; x.fillRect(0, MUR, W, H - MUR);
    for (k = 0; k < 5; k++) {
      ya = MUR + (H - MUR) * Math.pow(k / 5, 1.45); yb = MUR + (H - MUR) * Math.pow((k + 1) / 5, 1.45);
      for (i = -7; i < 7; i++) {
        if ((i + k) & 1) continue;
        xa = (ya - fy) / bas; xb = (yb - fy) / bas;
        poly(x, [320 + i * cw * xa, ya, 320 + (i + 1) * cw * xa, ya, 320 + (i + 1) * cw * xb, yb, 320 + i * cw * xb, yb]);
        plein(x, '#5a4b9c');
      }
    }
    d = x.createLinearGradient(0, MUR, 0, MUR + 46);
    d.addColorStop(0, 'rgba(18,10,44,0.5)'); d.addColorStop(1, 'rgba(18,10,44,0)');
    x.fillStyle = d; x.fillRect(0, MUR, W, 46);
    // plinthe
    x.fillStyle = '#241a4c'; x.fillRect(0, MUR - 12, W, 12);
    x.fillStyle = TR; x.fillRect(0, MUR - 13, W, 2.5); x.fillRect(0, MUR - 1, W, 2.5);
  }
  function salle(g, v) {
    var c = fonds[v], x;
    if (c === undefined) {
      c = null;
      try {
        c = document.createElement('canvas'); c.width = W; c.height = H;
        x = c.getContext('2d'); peindreSalle(x, v);
      } catch (e) { c = null; }
      fonds[v] = c;
    }
    if (c) g.drawImage(c, 0, 0); else { g.save(); peindreSalle(g, v); g.restore(); }
  }
  // Fond sans salle (réunion, gros plans) : nuit violette et quelques étoiles qui scintillent
  function ciel(g, t) {
    var i, d = g.createRadialGradient(320, 190, 40, 320, 190, 420);
    d.addColorStop(0, '#3a2c74'); d.addColorStop(1, NUIT);
    g.fillStyle = d; g.fillRect(0, 0, W, H);
    for (i = 0; i < 16; i++) {
      g.save(); g.globalAlpha = 0.25 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7));
      eclat(g, hach(i) * W, hach(i + 30) * H, 3 + hach(i + 60) * 4, 0, '#fff6d0');
      g.restore();
    }
  }

  // ---------- Briques : objets du jeu posés sur le sol ----------
  function poste(g, x, sol, s, genre, o) { D.poste(g, x, sol - 0.4 * s, s, genre, o); }
  function miroir(g, x, sol, s, o) { D.miroir(g, x, sol - 0.41 * s, s, o); }
  function meuble(g, x, sol, s, nom, o) { D.meuble(g, x, sol - 0.4 * s, s, nom, o); }
  // Effet ponctuel : seulement pendant sa durée
  function fx(g, nom, x, y, s, t, t0, d) { var p = (t - t0) / d; if (p > 0 && p < 1) D.effet(g, nom, x, y, s, p); }
  function anneau(g, x, y, h, c) {
    ovale(g, x, y + 1, h * 0.31, h * 0.1);
    g.save(); g.globalAlpha *= 0.3; plein(g, c); g.restore();
    trait(g, TR, 7); trait(g, c, 3.5);
  }
  function oreilles(g, x, y, h) {
    var u = h / 100, c;
    for (c = -1; c <= 1; c += 2) {
      poly(g, [x + c * 13 * u, y - 60 * u, x + c * 34 * u, y - 66 * u, x + c * 16 * u, y - 46 * u]);
      pleinTrait(g, '#2c8f5a', 2.5);
    }
  }
  // Un personnage : o = { x, y, h, co, ch, dir, bouge, vite, geste, hu, fam, farfadet, chasseur, saut }
  function acteur(g, t, o) {
    var h = o.h || HP, y = o.y === undefined ? PIEDS : o.y;
    if (o.chasseur) { lueur(g, o.x, y - h * 0.45, h * 0.75, '255,96,96', 0.3); anneau(g, o.x, y, h, ROUGE); }
    else if (o.farfadet) { anneau(g, o.x, y, h, ALLIE); oreilles(g, o.x, y - (o.saut || 0), h); }
    D.perso(g, o.x, y - (o.saut || 0), h, {
      couleur: o.co, chapeau: o.ch, dir: o.dir, familier: o.fam || 0, geste: o.geste || 0, humeur: o.hu || 0,
      pas: o.bouge ? t * (o.vite ? 3.2 : 2.1) + 0.01 : 0, t: t, ombre: !o.saut
    });
  }
  // Baguette qui s'agite pendant un travail (entre a et b)
  function travail(t, a, b) { return entre(t, a, b) ? seg(t, a, a + 0.25) * (0.62 + 0.38 * Math.sin((t - a) * 11)) * (1 - seg(t, b - 0.2, b)) : 0; }
  function grenouille(g, t, x, y, co, ch, h) { D.grenouille(g, x, y === undefined ? PIEDS : y, h || 80, { couleur: co, chapeau: ch, t: t }); }
  // Boule de sort verte qui file de (x1, y1) à (x2, y2) entre t0 et t0 + d
  function tir(g, t, t0, d, x1, y1, x2, y2, c, rvb) {
    var p = (t - t0) / d, x, y, i;
    if (p <= 0 || p >= 1) return;
    x = mix(x1, x2, p); y = mix(y1, y2, p) - Math.sin(p * PI) * 14;
    for (i = 1; i < 5; i++) { g.save(); g.globalAlpha = 0.5 - i * 0.1; rond(g, mix(x1, x2, Math.max(0, p - i * 0.05)), mix(y1, y2, Math.max(0, p - i * 0.05)) - Math.sin(Math.max(0, p - i * 0.05) * PI) * 14, 11 - i * 1.8); plein(g, c || SORT); g.restore(); }
    lueur(g, x, y, 40, rvb || '120,255,160', 0.8);
    rond(g, x, y, 11); pleinTrait(g, c || SORT, 3);
    eclat(g, x, y, 16, t * 9, '#ffffff');
  }
  // Sort jeté sur un apprenti : éclair vert, nuage, puis grenouille (à dessiner par l'appelant après t0 + 0.75)
  function sortSur(g, t, t0, x) {
    fx(g, 'sort', x, PIEDS - 56, 150, t, t0, 0.9);
    fx(g, 'pouf', x, PIEDS - 48, 140, t, t0 + 0.45, 1.2);
  }

  // Obscurité avec un cercle de vue autour de (x, y) ; k de 0 (clair) à 1 (noir)
  function noir(g, x, y, r, k) {
    var d;
    if (!(k > 0.01)) return;
    r = r * (1 + (1 - k) * 4);
    d = g.createRadialGradient(x, y, r * 0.6, x, y, r);
    d.addColorStop(0, 'rgba(9,5,26,0)'); d.addColorStop(1, 'rgba(9,5,26,' + (0.94 * k) + ')');
    g.fillStyle = d; g.fillRect(0, 0, W, H);
    g.save(); g.globalAlpha = 0.55 * k; g.setLineDash([8, 10]); rond(g, x, y, r * 0.88); trait(g, '#cfc4ff', 2.5); g.restore();
  }

  // ---------- Briques : signes sans texte ----------
  function coche(g, x, y, s, c) { ligne(g, [x - s * 0.42, y + s * 0.02, x - s * 0.12, y + s * 0.32, x + s * 0.44, y - s * 0.36], c || VERT, Math.max(3, s * 0.2)); }
  function croix(g, x, y, s, c) {
    var l = Math.max(3, s * 0.2);
    ligne(g, [x - s * 0.36, y - s * 0.36, x + s * 0.36, y + s * 0.36], c || ROUGE, l);
    ligne(g, [x + s * 0.36, y - s * 0.36, x - s * 0.36, y + s * 0.36], c || ROUGE, l);
  }
  // Point d'exclamation : un trait et un point
  function exclam(g, x, y, s, c) {
    var l = Math.max(3, s * 0.22);
    ligne(g, [x, y - s * 0.46, x, y + s * 0.08], c || '#e5484d', l);
    rond(g, x, y + s * 0.42, l * 0.62); pleinTrait(g, c || '#e5484d', 2);
  }
  function oeil(g, x, y, s, dx) {
    g.beginPath(); g.moveTo(x - s * 0.5, y); g.quadraticCurveTo(x, y - s * 0.46, x + s * 0.5, y); g.quadraticCurveTo(x, y + s * 0.46, x - s * 0.5, y); g.closePath();
    pleinTrait(g, '#fffdf2', Math.max(2.5, s * 0.1));
    rond(g, x + (dx || 0) * s * 0.14, y, s * 0.2); plein(g, '#3b82f6');
    rond(g, x + (dx || 0) * s * 0.14, y, s * 0.1); plein(g, TR);
  }
  function signe(g, sorte, x, y, s) {
    if (sorte === 'coche') coche(g, x, y, s);
    else if (sorte === 'croix') croix(g, x, y, s);
    else if (sorte === 'exclam') exclam(g, x, y, s);
    else if (sorte === 'oeil') oeil(g, x, y, s * 1.15, 0);
    else if (sorte === 'grenouille') D.grenouille(g, x, y + s * 0.52, s * 1.05, { couleur: 5, chapeau: 0, ombre: false });
    else if (sorte === 'etoile') etoile(g, x, y, s * 0.52, 0, OR);
    else if (typeof sorte === 'number') D.embleme(g, x, y, s * 0.48, sorte);
  }
  // Bulle ronde avec sa petite queue (k : échelle d'apparition), le signe au milieu
  function bulle(g, x, y, r, sorte, k, cote) {
    var c = cote || 1;
    if (!(k > 0.02)) return;
    g.save(); g.translate(x, y); g.scale(k, k);
    poly(g, [-c * r * 0.5, r * 0.6, -c * r * 0.55, r * 1.5, c * r * 0.2, r * 0.8]); pleinTrait(g, PARCH, 3.5);
    rond(g, 0, 0, r); pleinTrait(g, PARCH, 3.5);
    poly(g, [-c * r * 0.42, r * 0.62, -c * r * 0.5, r * 1.36, c * r * 0.1, r * 0.82]); plein(g, PARCH);
    signe(g, sorte, 0, 0, r * 1.2);
    g.restore();
  }
  // Pastille ronde sans queue
  function badge(g, x, y, r, sorte, k) {
    if (!(k > 0.02)) return;
    g.save(); g.translate(x, y); g.scale(k, k);
    rond(g, 0, 0, r); pleinTrait(g, PARCH, 3.5);
    signe(g, sorte, 0, 0, r * 1.25);
    g.restore();
  }
  function fleche(g, x1, y1, x2, y2, c, l) {
    var a = Math.atan2(y2 - y1, x2 - x1), q = (l || 6) * 2.6, i;
    for (i = 0; i < 2; i++) {
      poly(g, [x1, y1, x2 - Math.cos(a) * q * 0.6, y2 - Math.sin(a) * q * 0.6], true); trait(g, i ? (c || OR) : TR, (l || 6) + (i ? 0 : 4));
      poly(g, [x2, y2, x2 - Math.cos(a - 0.5) * q, y2 - Math.sin(a - 0.5) * q, x2 - Math.cos(a + 0.5) * q, y2 - Math.sin(a + 0.5) * q]);
      if (i) plein(g, c || OR); else trait(g, TR, 4);
    }
  }
  // Flèche qui rebondit au-dessus d'un point à regarder
  function viser(g, t, x, y, c) { var d = Math.abs(Math.sin(t * 4)) * 10; fleche(g, x, y - 46 - d, x, y - d, c || OR, 7); }
  // Courbe en pointillés tracée peu à peu (p de 0 à 1), avec une pointe de flèche si demandé
  function arc(g, x1, y1, cx, cy, x2, y2, p, c, l, pointe) {
    var n = 22, i, q, m = Math.max(1, Math.round(n * b01(p))), pts = [], ax, ay, a;
    if (!(p > 0)) return;
    for (i = 0; i <= m; i++) { q = i / n; pts.push((1 - q) * (1 - q) * x1 + 2 * q * (1 - q) * cx + q * q * x2, (1 - q) * (1 - q) * y1 + 2 * q * (1 - q) * cy + q * q * y2); }
    g.save(); g.setLineDash([l * 1.6, l * 2]);
    poly(g, pts, true); trait(g, TR, l + 3.5); poly(g, pts, true); trait(g, c, l);
    g.restore();
    if (pointe && m > 1) {
      ax = pts[m * 2]; ay = pts[m * 2 + 1]; a = Math.atan2(ay - pts[m * 2 - 1], ax - pts[m * 2 - 2]);
      poly(g, [ax + Math.cos(a) * l * 2, ay + Math.sin(a) * l * 2, ax - Math.cos(a - 0.6) * l * 2.6, ay - Math.sin(a - 0.6) * l * 2.6, ax - Math.cos(a + 0.6) * l * 2.6, ay - Math.sin(a + 0.6) * l * 2.6]);
      pleinTrait(g, c, 3);
    }
  }
  // Petites ondes de chaque côté d'un point (un bruit : ici, la grenouille qui coasse) ; p de 0 à 1
  function ondes(g, x, y, r, p, c) {
    var i, q, k;
    for (i = 0; i < 2; i++) {
      q = p * 1.3 - i * 0.3;
      if (q <= 0 || q >= 1) continue;
      g.save(); g.globalAlpha *= 1 - q * q;
      for (k = 0; k < 2; k++) { g.beginPath(); g.arc(x, y, r * (0.45 + 0.55 * q), k ? PI - 0.7 : -0.7, k ? PI + 0.7 : 0.7); trait(g, TR, 7); trait(g, c, 3.5); }
      g.restore();
    }
  }
  // Jauge horizontale (p de 0 à 1)
  function jauge(g, x, y, w, h, p, c) {
    boite(g, x, y, w, h, h / 2); pleinTrait(g, '#150f2e', 4);
    p = b01(p);
    if (p > 0.01) {
      g.save(); boite(g, x + 3, y + 3, w - 6, h - 6, h / 2); g.clip();
      g.fillStyle = c; g.fillRect(x, y, w * p, h);
      g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x, y + 3, w * p, (h - 6) * 0.35);
      g.restore();
    }
  }
  // Sablier (p : part du sable déjà tombée)
  function sablier(g, x, y, s, p, c) {
    var w = s * 0.32, hh = s * 0.4, n = hh * (1 - b01(p));
    if (!(s > 6)) return;
    function verre() { poly(g, [x - w, y - hh, x + w, y - hh, x + w * 0.13, y, x + w, y + hh, x - w, y + hh, x - w * 0.13, y]); }
    verre(); plein(g, 'rgba(210,235,255,0.42)');
    g.save(); verre(); g.clip();
    g.fillStyle = c || OR;
    g.fillRect(x - w, y - n, w * 2, n);
    g.fillRect(x - w, y + hh - (hh - n), w * 2, hh - n);
    if (p > 0.01 && p < 0.99) g.fillRect(x - s * 0.025, y, s * 0.05, hh);
    g.restore();
    verre(); trait(g, TR, Math.max(2.5, s * 0.06));
    boite(g, x - w * 1.25, y - hh - s * 0.1, w * 2.5, s * 0.11, s * 0.04); pleinTrait(g, BOIS, Math.max(2, s * 0.05));
    boite(g, x - w * 1.25, y + hh - s * 0.01, w * 2.5, s * 0.11, s * 0.04); pleinTrait(g, BOIS, Math.max(2, s * 0.05));
  }
  // Hibou en vol (ailes qui battent)
  function hibou(g, x, y, s, t, k, calme) {
    var u = s / 40, b = calme ? 0.2 : Math.sin(t * 17 + k * 2), c;
    g.save(); g.translate(x, y); g.scale(u, u);
    for (c = -1; c <= 1; c += 2) {
      g.beginPath(); g.moveTo(c * 8, -4);
      if (calme) { g.quadraticCurveTo(c * 17, 2, c * 12, 15); g.quadraticCurveTo(c * 8, 8, c * 8, -4); }
      else { g.quadraticCurveTo(c * 24, -16 - b * 12, c * 36, -4 - b * 17); g.quadraticCurveTo(c * 24, 3 - b * 6, c * 9, 9); }
      g.closePath(); pleinTrait(g, '#8a6a4a', 2.6);
    }
    ovale(g, 0, 1, 13, 15.5); pleinTrait(g, '#b08a5c', 2.6);
    ovale(g, 0, 6.5, 7.5, 8); plein(g, '#ecd9b0');
    poly(g, [-11, -11, -13.5, -19, -5, -13.5]); pleinTrait(g, '#8a6a4a', 2); poly(g, [11, -11, 13.5, -19, 5, -13.5]); pleinTrait(g, '#8a6a4a', 2);
    rond(g, -5.2, -5, 5.2); pleinTrait(g, '#fffdf2', 1.8); rond(g, 5.2, -5, 5.2); pleinTrait(g, '#fffdf2', 1.8);
    rond(g, -5.2, -5, calme ? 2.2 : 2.9); plein(g, TR); rond(g, 5.2, -5, calme ? 2.2 : 2.9); plein(g, TR);
    poly(g, [-2.4, -1.5, 2.4, -1.5, 0, 3.2]); pleinTrait(g, OR, 1.5);
    g.restore();
  }
  function plume(g, x, y, rot, s) {
    g.save(); g.translate(x, y); g.rotate(rot);
    g.beginPath(); g.moveTo(0, s); g.quadraticCurveTo(s * 0.5, 0, 0, -s); g.quadraticCurveTo(-s * 0.5, 0, 0, s); g.closePath(); pleinTrait(g, '#ecd9b0', 2);
    poly(g, [0, s, 0, -s * 0.6], true); trait(g, '#8a6a4a', 1.5);
    g.restore();
  }
  // Grand parchemin du plan : salles vides, reliées par des couloirs ; rend la liste des salles
  var SALLES = [[0.06, 0.1, 0.3, 0.36], [0.42, 0.06, 0.24, 0.3], [0.72, 0.12, 0.23, 0.34], [0.1, 0.58, 0.26, 0.34], [0.44, 0.5, 0.22, 0.4], [0.73, 0.6, 0.22, 0.3]];
  function parchemin(g, x, y, w, h, k) {
    var i, s, e = '#9a7a4a';
    g.save(); g.translate(x + w / 2, y + h / 2); g.scale(k, k); g.translate(-w / 2, -h / 2);
    boite(g, 0, 0, w, h, 10); pleinTrait(g, PARCH, 4);
    boite(g, 6, 6, w - 12, h - 12, 7); trait(g, '#e0cf9f', 2.5);
    // couloirs
    g.fillStyle = '#e3d2a2';
    g.fillRect(w * 0.3, h * 0.2, w * 0.45, h * 0.07); g.fillRect(w * 0.2, h * 0.4, w * 0.07, h * 0.24); g.fillRect(w * 0.51, h * 0.3, w * 0.07, h * 0.26);
    g.fillRect(w * 0.8, h * 0.4, w * 0.07, h * 0.26); g.fillRect(w * 0.3, h * 0.7, w * 0.5, h * 0.07);
    for (i = 0; i < SALLES.length; i++) {
      s = SALLES[i];
      boite(g, s[0] * w, s[1] * h, s[2] * w, s[3] * h, 5); plein(g, '#fbf3da'); trait(g, e, 3);
    }
    g.restore();
  }
  // Points des sorciers d'une salle du plan (n points)
  function pointsSalle(g, x, y, w, h, i, n, r, c) {
    var s = SALLES[i], cx = x + (s[0] + s[2] / 2) * w, cy = y + (s[1] + s[3] / 2) * h, j, col = Math.min(n, 3), dx;
    for (j = 0; j < n; j++) {
      dx = (j % 3 - (Math.min(n - Math.floor(j / 3) * 3, 3) - 1) / 2) * r * 2.5;
      rond(g, cx + dx, cy + (Math.floor(j / 3) - (Math.ceil(n / 3) - 1) / 2) * r * 2.5, r); pleinTrait(g, c || '#22c7c7', 2);
    }
    return col;
  }
  function centreSalle(x, y, w, h, i) { var s = SALLES[i]; return [x + (s[0] + s[2] / 2) * w, y + (s[1] + s[3] / 2) * h]; }
  function cadreSalle(g, x, y, w, h, i, c, l) { var s = SALLES[i]; boite(g, x + s[0] * w - 4, y + s[1] * h - 4, s[2] * w + 8, s[3] * h + 8, 8); trait(g, TR, l + 3); trait(g, c, l); }

  // ---------- Les scènes ----------
  var SCENES = {};
  function scene(d, f) { f.d = d; return f; }
  var MUE = 0.75;            // délai entre le sort et l'apparition de la grenouille
  // Geste de baguette d'un sort lancé à l'instant a
  function lancer(t, a, d) { return entre(t, a, a + (d || 1)) ? Math.sin(seg(t, a, a + (d || 1)) * PI) : 0; }
  // Bout de la baguette levée d'un personnage debout en x
  function bout(x, dir, h) { var b = D.baguette(h || HP, { geste: 1, dir: dir }); return [x + b[0], PIEDS + b[1]]; }
  // Un apprenti jusqu'à l'instant tm, une grenouille ensuite
  function victime(g, t, tm, o) { if (t < tm) acteur(g, t, o); else grenouille(g, t, o.x, o.y, o.co, o.ch); }
  // Petite étoile qui vole d'un point à un autre
  function envol(g, t, t0, d, x1, y1, x2, y2) {
    var p = (t - t0) / d, x, y;
    if (p <= 0 || p >= 1) return;
    x = mix(x1, x2, p); y = mix(y1, y2, doux(p));
    lueur(g, x, y, 32, '255,210,122', 0.8); etoile(g, x, y, 14, t * 6, OR);
  }

  // Une salle tranquille (identifiant inconnu)
  SCENES.neutre = scene(7, function (g, t) {
    var i;
    salle(g, 1);
    poste(g, 320, FOND, 150, 13, { t: t });
    acteur(g, t, { x: 176, co: 1, ch: 2, dir: 1, geste: 0.5 + 0.5 * Math.sin(t * 3), hu: 2 });
    acteur(g, t, { x: 464, co: 3, ch: 1, dir: -1, geste: 0.5 + 0.5 * Math.sin(t * 3 + 2), hu: 2 });
    for (i = 0; i < 5; i++) eclat(g, 120 + i * 100, 70 + Math.sin(t * 2 + i * 1.3) * 22, 8 + 5 * Math.sin(t * 3 + i * 2), t + i, '#fff6d0');
  });

  // Apprenti : marcher jusqu'au poste qui brille, faire la tâche, la barre de magie se remplit
  SCENES.taches = scene(8, function (g, t) {
    var fait = t >= 5, a = chemin(t, [0.4, -50, PIEDS, 3, 352, PIEDS, 6.3, 352, PIEDS, 7.8, 730, PIEDS]);
    salle(g, 1);
    poste(g, 486, FOND, 160, 5, { t: t, actif: !fait });
    if (t < 2.9) viser(g, t, 486, 166);
    acteur(g, t, { x: a.x, co: 1, ch: 2, dir: a.dir, bouge: a.bouge, geste: travail(t, 3.1, 5), hu: fait ? 2 : 0 });
    fx(g, 'repare', 486, 214, 180, t, 3.2, 0.9); fx(g, 'repare', 486, 214, 180, t, 4.1, 0.9);
    jauge(g, 150, 14, 340, 30, mix(0.34, 0.66, doux(seg(t, 5.4, 6.1))), VERT);
    envol(g, t, 5, 0.5, 486, 190, 372, 29);
    fx(g, 'repare', 372, 29, 100, t, 5.45, 0.7);
    badge(g, 486, 146, 28, 'coche', pop(t, 5, 7.6));
  });

  // Signaler une grenouille, puis la réunion autour de la table et le vote
  SCENES.reunion = scene(9, function (g, t) {
    var S = [[320, 58, 0], [524, 112, 4], [524, 268, 3], [320, 318, 1], [116, 268, 5], [116, 112, 6]], a, i, k, p, q, sx, sy;
    if (t < 4.3) {
      a = chemin(t, [0.3, -50, PIEDS, 2.3, 286, PIEDS]);
      salle(g, 1);
      grenouille(g, t, 452, PIEDS, 5, 0);
      if (t < 2.5) ondes(g, 452, PIEDS - 46, 78, (t / 0.9) % 1, '#9be07a');
      acteur(g, t, { x: a.x, co: 0, ch: 2, dir: 1, bouge: a.bouge, hu: t > 2.3 ? 1 : 0, geste: lancer(t, 2.9, 1.3) });
      bulle(g, a.x + 14, PIEDS - HP - 34, 28, 'exclam', pop(t, 2.4, 4.4));
      fx(g, 'cloche', 300, PIEDS - 96, 230, t, 3, 1.1);
    } else {
      ciel(g, t);
      ovale(g, 320, 206, 152, 60); plein(g, 'rgba(12,7,32,0.4)');
      ovale(g, 320, 192, 150, 58); pleinTrait(g, '#c98b5a', 4);
      ovale(g, 320, 190, 124, 44); trait(g, BOIS, 3);
      etoile(g, 320, 190, 22, 0, OR);
      q = doux(seg(t, 7.8, 8.6)); sx = mix(524, 720, q); sy = mix(112, 30, q);
      for (i = 0; i < 6; i++) {
        if (i === 1) D.embleme(g, sx, sy, 37, 4, { barre: t >= 7.5, anneau: t >= 7 ? ROUGE : null });
        else if (i === 4) D.grenouille(g, S[i][0], S[i][1] + 34, 70, { couleur: 5, chapeau: 0, t: t });
        else D.embleme(g, S[i][0], S[i][1], 35, S[i][2]);
      }
      // les bulletins de vote volent vers le suspect
      for (i = 0; i < 4; i++) {
        k = [0, 2, 3, 5][i]; p = seg(t, 6 + i * 0.25, 6.55 + i * 0.25);
        if (p > 0 && p < 1) {
          g.save(); g.translate(mix(S[k][0], 524, doux(p)), mix(S[k][1], 112, doux(p)) - Math.sin(p * PI) * 26);
          boite(g, -13, -16, 26, 32, 4); pleinTrait(g, PARCH, 3); coche(g, 0, 0, 20);
          g.restore();
        }
      }
      bulle(g, 396, 50, 28, 'grenouille', pop(t, 4.7, 5.8));
      bulle(g, 396, 270, 28, 4, pop(t, 5.2, 6.3));
      badge(g, sx + 36, sy - 30, 21, 'coche', pop(t, 7.05));
    }
    voile(g, 1 - Math.abs(t - 4.3) / 0.3);
  });

  // Courir sonner la cloche : la réunion commence
  SCENES.cloche = scene(7.5, function (g, t) {
    var a = chemin(t, [0.3, -50, PIEDS, 2.2, 348, PIEDS]), i;
    salle(g, 0);
    poste(g, 476, FOND, 200, 20, { t: t, actif: entre(t, 2.5, 5.7) });
    acteur(g, t, { x: a.x, co: 3, ch: 1, dir: 1, bouge: a.bouge, vite: true, geste: seg(t, 2.3, 2.6) * (t < 5.7 ? 0.75 + 0.25 * Math.sin(t * 8) : 1 - seg(t, 5.7, 6.1)) });
    bulle(g, a.x + 16, PIEDS - HP - 34, 26, 'exclam', pop(t, 0.4, 2.5));
    for (i = 0; i < 3; i++) fx(g, 'cloche', 476, 200, 270, t, 2.6 + i * 0.9, 1.15);
    for (i = 0; i < 5; i++) D.embleme(g, 110 + i * 62, 62, 26 * pop(t, 4.3 + i * 0.22), [1, 6, 0, 4, 7][i]);
  });

  // Farfadet : approcher un apprenti seul, jeter le sort, « pouf », grenouille
  SCENES.farfadet = scene(8.5, function (g, t) {
    var f = chemin(t, [0.4, -50, PIEDS, 2.8, 262, PIEDS, 5.9, 262, PIEDS, 8.2, -70, PIEDS]), vx = 452, b;
    salle(g, 1);
    poste(g, 568, FOND, 150, 8, { t: t });
    victime(g, t, 3.6 + MUE, { x: vx, co: 6, ch: 1, dir: 1, geste: travail(t, 0, 3.3) });
    acteur(g, t, { x: f.x, co: 4, ch: 3, dir: t < 5.9 ? 1 : f.dir, bouge: f.bouge, farfadet: true, geste: lancer(t, 2.9), hu: t > 4 ? 2 : 1 });
    b = bout(262, 1);
    tir(g, t, 3.25, 0.4, b[0], b[1], vx - 10, PIEDS - 64);
    sortSur(g, t, 3.6, vx);
    bulle(g, vx + 14, PIEDS - HP - 34, 26, 'exclam', pop(t, 3.35, 4.2));
  });

  // Chandelles soufflées : tout devient sombre, on voit moins loin, on rallume au candélabre
  SCENES.chandelles = scene(8.5, function (g, t) {
    var a = chemin(t, [2.5, 120, PIEDS, 5, 392, PIEDS], 1), f = chemin(t, [1.7, 604, PIEDS, 3, 740, PIEDS], -1);
    var k = doux(seg(t, 1.5, 2)) * (1 - doux(seg(t, 5.9, 6.4))), eteint = entre(t, 1.5, 5.9);
    salle(g, 0);
    poste(g, 500, FOND, 180, 24, { t: t, eteint: eteint });
    acteur(g, t, { x: f.x, co: 4, ch: 3, dir: f.dir, bouge: f.bouge, farfadet: true, geste: lancer(t, 0.7, 0.9), hu: 2 });
    fx(g, 'sort', 500, 160, 110, t, 1.1, 0.7);
    acteur(g, t, { x: a.x, co: 0, ch: 0, dir: 1, bouge: a.bouge, geste: travail(t, 5.05, 5.95), hu: k > 0.5 ? 1 : (t > 6 ? 2 : 0) });
    noir(g, a.x, PIEDS - 76, 122, k);
    if (entre(t, 2.1, 4.9)) viser(g, t, 500, 120);
    fx(g, 'repare', 500, 160, 200, t, 5.85, 0.9);
    badge(g, 500, 70, 28, 'coche', pop(t, 6.3, 8.2));
  });

  // Miroirs magiques : entrer dans l'un, ressortir par l'autre… sous les yeux d'un témoin
  SCENES.miroirs = scene(8.5, function (g, t) {
    var f = null, ent = seg(t, 2, 2.6), sor = seg(t, 3.7, 4.3), x = 0, al = 1, h = HP, dir = -1, bouge = false;
    salle(g, 0);
    miroir(g, 120, FOND, 190, { t: t, actif: entre(t, 1.6, 3.3) });
    miroir(g, 420, FOND, 190, { t: t, actif: entre(t, 3.3, 4.9) });
    if (t < 5.2) arc(g, 120, 94, 270, -16, 420, 94, seg(t, 2.6, 3.5), '#b79bff', 6, true);
    acteur(g, t, { x: 590, co: 3, ch: 7, dir: -1, hu: t > 4.3 ? 1 : 0 });
    if (t < 2.6) { f = chemin(t, [0.4, 300, PIEDS, 2, 170, PIEDS], -1); x = mix(f.x, 126, ent); al = 1 - ent; h = HP * (1 - ent * 0.35); bouge = f.bouge || ent > 0; }
    else if (t >= 3.7) { f = chemin(t, [5.6, 470, PIEDS, 8.3, 240, PIEDS], 1); x = t < 4.3 ? mix(424, 470, sor) : f.x; al = sor; h = HP * (0.65 + 0.35 * sor); dir = t < 5.6 ? 1 : -1; bouge = f.bouge || t < 4.3; }
    if (f) { g.save(); g.globalAlpha = al; acteur(g, t, { x: x, h: h, co: 4, ch: 3, dir: dir, bouge: bouge, farfadet: true, hu: t > 4.6 ? 1 : 2 }); g.restore(); }
    fx(g, 'miroir', 120, 205, 200, t, 2.05, 1);
    fx(g, 'miroir', 420, 205, 200, t, 3.5, 1);
    bulle(g, 580, PIEDS - HP - 34, 26, t < 5.3 ? 'oeil' : 'exclam', pop(t, 4.4, 7.8), -1);
  });

  // Le plan magique : des points comptent les sorciers de chaque salle
  SCENES.plan = scene(8.5, function (g, t) {
    var a = chemin(t, [0.3, 330, PIEDS, 1.5, 218, PIEDS], -1), px = 298, py = 18, pw = 326, ph = 252, k = pop(t, 1.7);
    var n = [3, 1, 2, 0, 2, 1], i, nb, c1, c2, p;
    salle(g, 0);
    poste(g, 110, FOND, 170, 21, { t: t, actif: t < 1.5 });
    acteur(g, t, { x: a.x, co: 1, ch: 2, dir: -1, bouge: a.bouge });
    if (k > 0.02) {
      g.save(); g.globalAlpha = 0.2 * Math.min(1, k); poly(g, [136, 204, px + 8, py + 12, px + 8, py + ph - 12]); plein(g, '#fff1b8'); g.restore();
      parchemin(g, px, py, pw, ph, k);
      if (t > 2.2) {
        for (i = 0; i < 6; i++) {
          nb = n[i]; if (i === 1 && t >= 4.5) nb = 0; if (i === 2 && t >= 5.6) nb = 3;
          pointsSalle(g, px, py, pw, ph, i, nb, 10 * pop(t, 2.3 + i * 0.3));
        }
        p = seg(t, 4.5, 5.6);
        if (p > 0 && p < 1) { c1 = centreSalle(px, py, pw, ph, 1); c2 = centreSalle(px, py, pw, ph, 2); rond(g, mix(c1[0], c2[0], doux(p)), mix(c1[1], c2[1], doux(p)), 10); pleinTrait(g, '#22c7c7', 2); }
        if (t > 5.9) cadreSalle(g, px, py, pw, ph, 3, '#b388ff', 4 + 2 * Math.sin(t * 7));
      }
    }
    bulle(g, a.x - 4, PIEDS - HP - 34, 26, 'exclam', pop(t, 6.2, 8.2), -1);
  });

  // Deux farfadets : quand l'un jette un sort, les deux attendent ensemble
  SCENES.deux = scene(8.5, function (g, t) {
    var a = chemin(t, [0.3, 40, PIEDS, 1.3, 140, PIEDS], 1), b, p = seg(t, 3.2, 7.4), k = pop(t, 2.9, 7.9), y = PIEDS - HP - 46;
    salle(g, 0);
    victime(g, t, 2.1 + MUE, { x: 330, co: 6, ch: 1, dir: 1 });
    acteur(g, t, { x: a.x, co: 4, ch: 3, dir: 1, bouge: a.bouge, farfadet: true, geste: lancer(t, 1.4), hu: 2 });
    acteur(g, t, { x: 548, co: 5, ch: 10, dir: -1, farfadet: true, hu: 2 });
    b = bout(140, 1);
    tir(g, t, 1.75, 0.35, b[0], b[1], 320, PIEDS - 64);
    sortSur(g, t, 2.1, 330);
    if (k > 0.02) {
      g.save(); g.globalAlpha = Math.min(1, k) * (0.7 + 0.3 * Math.sin(t * 6));
      arc(g, 178, y - 14, 344, y - 96, 510, y - 14, 1, ALLIE, 5, false);
      g.restore();
      sablier(g, 140, y, 66 * k, p, SORT); sablier(g, 548, y, 66 * k, p, SORT);
    }
    fx(g, 'repare', 140, y, 110, t, 7.4, 0.6); fx(g, 'repare', 548, y, 110, t, 7.4, 0.6);
  });

  // Le chaudron déborde : il faut deux sorciers, un à chaque levier
  SCENES.chaudron = scene(8.5, function (g, t) {
    var a = chemin(t, [0.5, 250, PIEDS, 1.8, 180, PIEDS], -1), b = chemin(t, [1.2, 392, PIEDS, 3.2, 460, PIEDS], 1);
    var calme = doux(seg(t, 3.4, 4.6)), dng = t < 3.4 ? mix(0.4, 0.92, t / 3.4) : mix(0.92, 0, doux(seg(t, 3.4, 6))), i, q, c;
    salle(g, 0);
    poste(g, 96, FOND, 140, 26, { t: t }); poste(g, 544, FOND, 140, 27, { t: t });
    if (calme < 1) { g.save(); g.globalAlpha = 1 - calme; ovale(g, 320, FOND + 6, 104 + 10 * Math.sin(t * 3), 18); pleinTrait(g, '#7be07b', 3); g.restore(); }
    poste(g, 320, FOND, 200, 6, { t: t });
    if (calme < 1) {
      g.save(); g.globalAlpha = 1 - calme;
      ovale(g, 320, 192, 54 + 4 * Math.sin(t * 9), 15 + 3 * Math.sin(t * 7)); pleinTrait(g, '#7be07b', 3);
      for (i = 0; i < 8; i++) {
        q = (t * 0.8 + i / 8) % 1; c = i % 2 ? 1 : -1;
        rond(g, 320 + c * (46 + (i >> 1) * 5 + q * 24), 198 + q * q * 92, 11 - q * 4); pleinTrait(g, '#7be07b', 2.5);
      }
      g.restore();
    }
    acteur(g, t, { x: a.x, co: 0, ch: 0, dir: -1, bouge: a.bouge, geste: seg(t, 1.9, 2.2) * (1 - seg(t, 6.6, 7)), hu: t > 4.6 ? 2 : 0 });
    acteur(g, t, { x: b.x, co: 3, ch: 1, dir: 1, bouge: b.bouge, geste: seg(t, 3.3, 3.5) * (1 - seg(t, 6.6, 7)), hu: t > 4.6 ? 2 : 0 });
    jauge(g, 184, 14, 300, 30, dng, ROUGE);
    if (t < 3.4 && Math.sin(t * 10) > -0.3) exclam(g, 156, 29, 36);
    badge(g, 96, 146, 25, 'coche', pop(t, 2.1, 6.9));
    badge(g, 544, 146, 25, 'coche', pop(t, 3.45, 6.9));
    fx(g, 'repare', 320, 190, 210, t, 3.5, 0.9); fx(g, 'repare', 320, 190, 210, t, 4.5, 0.9);
  });

  // Cache-cache : fuir le chasseur, se cacher, faire ses tâches pour vider le sablier
  SCENES.cache = scene(9, function (g, t) {
    var c = chemin(t, [1.6, -90, PIEDS + 8, 3.6, 80, PIEDS + 8, 7.6, 500, PIEDS + 8, 8.9, 780, PIEDS + 8], 1);
    var a = chemin(t, [0.4, 372, FOND - 4, 1.3, 322, FOND - 4, 3.9, 322, FOND - 4, 4.3, 262, FOND - 4, 6.7, 262, FOND - 4, 7.1, 322, FOND - 4], -1);
    var b = chemin(t, [0.5, 420, PIEDS, 1.4, 494, PIEDS, 3.4, 494, PIEDS, 4.5, 760, PIEDS], 1);
    var p = b01(seg(t, 0.3, 8) * 0.72 + 0.28 * doux(seg(t, 3.25, 3.75)));
    salle(g, 0);
    acteur(g, t, { x: a.x, y: a.y, co: 1, ch: 2, dir: -1, bouge: a.bouge, hu: 1 });
    meuble(g, 250, FOND + 6, 200, 'armoire', { t: t });
    poste(g, 584, FOND, 150, 14, { t: t, actif: t < 2.9 });
    acteur(g, t, { x: b.x, co: 6, ch: 1, dir: 1, bouge: b.bouge, vite: true, geste: travail(t, 1.5, 2.9) });
    fx(g, 'repare', 584, 214, 180, t, 1.6, 0.8); fx(g, 'repare', 584, 214, 180, t, 2.3, 0.8);
    acteur(g, t, { x: c.x, y: c.y, h: 178, co: 0, ch: 6, dir: 1, bouge: c.bouge, chasseur: true, hu: 1 });
    sablier(g, 320, 60, 96, p);
    envol(g, t, 2.9, 0.4, 584, 190, 320, 60);
    fx(g, 'repare', 320, 60, 130, t, 3.3, 0.6);
    badge(g, 392, 60, 24, 'coche', pop(t, 8, 9));
  });

  // Le chasseur attrape les apprentis l'un après l'autre ; la ruée le rend plus rapide
  SCENES.chasse = scene(8.5, function (g, t) {
    var T1 = 1.5, T2 = 3.6, T3 = 5.6, i, pris;
    var c = chemin(t, [0.3, -90, PIEDS + 6, T1, 166, PIEDS + 6, 2.3, 166, PIEDS + 6, T2, 348, PIEDS + 6, 4.7, 348, PIEDS + 6, T3, 516, PIEDS + 6], 1);
    var vb = chemin(t, [2.4, 400, PIEDS, T2, 436, PIEDS], 1), vc = chemin(t, [3.9, 524, PIEDS, T3, 604, PIEDS], 1);
    salle(g, 0);
    victime(g, t, T1 + 0.35, { x: 254, co: 1, ch: 2, dir: t < 0.9 ? -1 : 1, hu: 1 });
    victime(g, t, T2 + 0.35, { x: vb.x, co: 6, ch: 1, dir: 1, bouge: vb.bouge, hu: 1 });
    victime(g, t, T3 + 0.35, { x: vc.x, co: 3, ch: 7, dir: 1, bouge: vc.bouge, vite: true, hu: 1 });
    fx(g, 'ruee', 348, PIEDS - 70, 230, t, 4.1, 0.9);
    acteur(g, t, { x: c.x, y: c.y, h: 178, co: 0, ch: 6, dir: 1, bouge: c.bouge, vite: t > 4.6, chasseur: true, hu: 2,
      geste: lancer(t, T1 - 0.25, 0.7) + lancer(t, T2 - 0.25, 0.7) + lancer(t, T3 - 0.25, 0.7), saut: t > 6.3 ? Math.abs(Math.sin((t - 6.3) * 6)) * 16 : 0 });
    fx(g, 'pouf', 254, PIEDS - 48, 140, t, T1, 1.1); fx(g, 'pouf', 436, PIEDS - 48, 140, t, T2, 1.1); fx(g, 'pouf', 604, PIEDS - 48, 140, t, T3, 1.1);
    sablier(g, 70, 54, 84, seg(t, 0.2, 8.2) * 0.82);
    for (i = 0; i < 3; i++) { pris = t >= [T1, T2, T3][i] + 0.4; D.embleme(g, 270 + i * 66, 48, 26 + 5 * lancer(t, [T1, T2, T3][i] + 0.4, 0.5), [1, 6, 3][i], { gris: pris, barre: pris }); }
    badge(g, 480, 48, 22, 'coche', pop(t, 6.3, 8.3));
  });

  // Hiboux affolés : le plan est brouillé, on va au perchoir pour les calmer
  SCENES.hiboux = scene(8.5, function (g, t) {
    var a = chemin(t, [1.2, 236, PIEDS, 3.8, 432, PIEDS], 1), k = 1 - doux(seg(t, 4.6, 5.4)), i, q, x, y, p = [];
    salle(g, 0);
    poste(g, 104, FOND, 170, 21, { t: t });
    if (k > 0.02) {
      for (i = 0; i < 9; i++) p.push(62 + i * 10.5, 213 + (i % 2 ? 22 : -22) + Math.sin(t * 23 + i * 2) * 5);
      g.save(); g.globalAlpha = k; ligne(g, p, '#b388ff', 5); g.restore();
    }
    poste(g, 530, FOND, 190, 25, { t: t, actif: entre(t, 1, 4.6) });
    acteur(g, t, { x: a.x, co: 7, ch: 8, dir: 1, bouge: a.bouge, geste: travail(t, 3.9, 4.8), hu: t > 5.2 ? 2 : 0 });
    for (i = 0; i < 9; i++) {
      q = (t * 0.45 + hach(i + 3)) % 1;
      g.save(); g.globalAlpha = k * (1 - q * 0.6);
      plume(g, 40 + hach(i + 11) * 560 + Math.sin(q * 9 + i) * 16, 16 + q * 260, q * 5 + i, 10);
      g.restore();
    }
    for (i = 0; i < 3; i++) {
      x = [176, 318, 420][i] + Math.cos(t * (2.3 + i * 0.5) + i * 2) * 84; y = 92 + Math.sin(t * (3.5 + i * 0.7) + i) * 44;
      x = mix([500, 560, 530][i], x, k); y = mix([150, 150, 120][i], y, k);
      g.save(); g.globalAlpha = Math.min(1, k * 2.5); hibou(g, x, y, 50, t, i, false); g.restore();
    }
    fx(g, 'repare', 530, 180, 210, t, 4.6, 0.9);
    badge(g, 104, 128, 26, 'croix', pop(t, 0.4, 4.9));
    badge(g, 104, 128, 26, 'coche', pop(t, 5.3, 8.2));
  });

  // Le grand château : des tableaux qui regardent, un registre qui dit qui est encore sorcier
  SCENES.chateau = scene(8.5, function (g, t) {
    var a = chemin(t, [0.3, -50, PIEDS, 3.4, 412, PIEDS], 1), k = pop(t, 3.7), bx = 372, by = 8, co = [0, 1, 3, 6, 5, 7], mue = t >= 5.9, i, x, y;
    salle(g, 0);
    poste(g, 130, FOND, 210, 22, { t: t });
    poste(g, 562, FOND, 160, 23, { t: t, actif: entre(t, 2.4, 3.7) });
    if (t > 0.9 && t < 3.6 && a.x > 150) {
      g.save(); g.globalAlpha = 0.8;
      arc(g, 96, 168, (96 + a.x) / 2, 180, a.x - 10, PIEDS - 104, 1, OR, 4, false);
      arc(g, 176, 150, (176 + a.x) / 2, 170, a.x, PIEDS - 110, 1, OR, 4, false);
      g.restore();
    }
    acteur(g, t, { x: a.x, co: 2, ch: 9, dir: 1, bouge: a.bouge });
    badge(g, 130, 96, 27, 'oeil', pop(t, 0.7, 3.6));
    if (k > 0.02) {
      g.save(); g.globalAlpha = 0.2 * Math.min(1, k); poly(g, [562, 204, bx + 20, by + 176, bx + 230, by + 176]); plein(g, '#fff1b8'); g.restore();
      g.save(); g.translate(bx + 125, by + 91); g.scale(k, k); g.translate(-125, -91);
      boite(g, 0, 0, 250, 182, 10); pleinTrait(g, '#7a2b3a', 4);
      boite(g, 9, 8, 114, 166, 5); pleinTrait(g, PARCH, 3); boite(g, 127, 8, 114, 166, 5); pleinTrait(g, PARCH, 3);
      for (i = 0; i < 6; i++) {
        x = i < 3 ? 38 : 156; y = 37 + (i % 3) * 54;
        if (i === 4 && mue) D.grenouille(g, x, y + 21, 44, { couleur: 5, chapeau: 0, ombre: false, t: t });
        else D.embleme(g, x, y, 20, co[i]);
        poly(g, [x + 28, y + 12, x + 68, y + 12], true); trait(g, '#9a8560', 2.5);
        if (!(i === 4 && t >= 5.5)) coche(g, x + 48, y - 6, 22);
      }
      g.restore();
      fx(g, 'pouf', bx + 156, by + 91, 64, t, 5.5, 1);
    }
  });

  // Deux complices : l'un fait diversion, l'autre jette son sort
  SCENES.complice = scene(8.5, function (g, t) {
    var f1 = chemin(t, [0.9, 292, PIEDS, 2.2, 80, PIEDS], -1), f2 = chemin(t, [0.9, 356, PIEDS + 10, 2.4, 598, PIEDS + 10], 1), b, i, fete = entre(t, 2.3, 6.9), k;
    salle(g, 0);
    acteur(g, t, { x: 206, co: 1, ch: 2, dir: t < 2.6 ? 1 : -1, hu: 0 });
    victime(g, t, 4.9 + MUE, { x: 470, co: 6, ch: 1, dir: t < 2.9 ? 1 : -1 });
    acteur(g, t, { x: f1.x, co: 4, ch: 3, dir: t < 2.2 ? -1 : 1, bouge: f1.bouge, farfadet: true, hu: 2, geste: fete ? 0.6 + 0.4 * Math.sin(t * 9) : 0, saut: fete ? Math.abs(Math.sin(t * 5)) * 10 : 0 });
    acteur(g, t, { x: f2.x, y: f2.y, co: 5, ch: 10, dir: t < 3.3 ? 1 : -1, bouge: f2.bouge, farfadet: true, geste: lancer(t, 4.1), hu: t > 5 ? 2 : 1 });
    k = pop(t, 0.3, 1.5);
    if (k > 0.02) { g.save(); g.globalAlpha = Math.min(1, k); fleche(g, 288, 124, 196, 124, ALLIE, 8); fleche(g, 360, 124, 452, 124, ALLIE, 8); g.restore(); }
    for (i = 0; i < 4; i++) fx(g, 'etoile', 80 + [0, 34, -22, 20][i], 176, 124, t, 2.5 + i * 1.05, 1.3);
    bulle(g, 196, PIEDS - HP - 34, 25, 'oeil', pop(t, 2.7, 6.9), -1);
    bulle(g, 460, PIEDS - HP - 34, 25, 'oeil', pop(t, 3, 4.95), -1);
    b = bout(598, -1);
    tir(g, t, 4.5, 0.4, b[0], b[1] + 10, 484, PIEDS - 64);
    sortSur(g, t, 4.9, 470);
  });

  // Portes : le farfadet ferme la porte, un apprenti est enfermé, les autres restent dehors
  SCENES.portes = scene(8.5, function (g, t) {
    var px = 346, haut = 140, ferme = doux(seg(t, 1.5, 2)) * (1 - doux(seg(t, 7.2, 7.8))), b;
    var f = chemin(t, [2.4, 56, PIEDS, 4.2, 110, PIEDS], 1);
    var c1 = chemin(t, [0.2, 720, PIEDS, 2.6, 424, PIEDS], -1), c2 = chemin(t, [0.5, 790, PIEDS + 12, 3.2, 520, PIEDS + 12], -1);
    salle(g, 1);
    // cloison entre les deux salles, avec son passage
    g.fillStyle = '#4a3d7e'; g.fillRect(px - 16, 0, 32, haut - 6); g.strokeStyle = TR; g.lineWidth = 3; g.strokeRect(px - 16, -4, 32, haut - 2);
    boite(g, px - 24, haut - 12, 48, 16, 5); pleinTrait(g, '#6f6890', 3);
    if (ferme > 0.01) { g.save(); g.beginPath(); g.rect(px - 22, haut + 4, 44, PIEDS + 8 - haut); g.clip(); D.porte(g, px - 14, haut + 4 - (1 - ferme) * 180, 28, PIEDS + 4 - haut, { t: t }); g.restore(); }
    victime(g, t, 4.8 + MUE, { x: 236, co: 6, ch: 4, dir: t < 2.4 ? 1 : -1, hu: t > 2.2 ? 1 : 0 });
    acteur(g, t, { x: f.x, co: 4, ch: 3, dir: 1, bouge: f.bouge, farfadet: true, geste: lancer(t, 0.9) + lancer(t, 4.2, 0.9), hu: 2 });
    acteur(g, t, { x: c1.x, co: 0, ch: 2, dir: -1, bouge: c1.bouge, vite: true, hu: t > 2.6 ? 1 : 0 });
    acteur(g, t, { x: c2.x, y: c2.y, co: 3, ch: 7, dir: -1, bouge: c2.bouge, vite: true, hu: t > 3.2 ? 1 : 0 });
    fx(g, 'sort', px, 220, 120, t, 1.4, 0.8);
    b = bout(110, 1);
    tir(g, t, 4.5, 0.35, b[0], b[1], 226, PIEDS - 64);
    sortSur(g, t, 4.8, 236);
    bulle(g, 446, PIEDS - HP - 34, 25, 'exclam', pop(t, 2.7, 4.6));
    badge(g, px, haut - 34, 25, 'croix', pop(t, 2.1, 7.2));
  });

  // Preuve : une tâche à étoile se voit de loin, celui qui la réussit est un vrai apprenti
  SCENES.preuve = scene(8.5, function (g, t) {
    var a = chemin(t, [0.3, 250, PIEDS, 1.2, 366, PIEDS], 1), e = 1 - Math.pow(1 - seg(t, 2.8, 4.4), 2), y = PIEDS - HP - 42, k;
    salle(g, 0);
    poste(g, 476, FOND, 160, 13, { t: t, actif: t < 2.8 });
    acteur(g, t, { x: 108, co: 1, ch: 2, dir: 1, hu: t > 4.4 ? 2 : 0 });
    acteur(g, t, { x: a.x, co: 3, ch: 1, dir: 1, bouge: a.bouge, geste: travail(t, 1.3, 2.8), hu: t > 2.8 ? 2 : 0 });
    fx(g, 'etoile', 476, 196, 150, t, 2.8, 1.6);
    if (entre(t, 3, 4.35)) { g.save(); g.globalAlpha = 0.85; arc(g, 150, PIEDS - 108, 300, 196 - e * 180 + 40, 452, 196 - e * 180 + 6, 1, OR, 4, false); g.restore(); }
    bulle(g, 122, y + 8, 26, 'oeil', pop(t, 3.1, 5.3));
    badge(g, 366, y + 10, 27, 'coche', pop(t, 4.5, 8.2));
    k = pop(t, 5.5, 8.2);
    bulle(g, 150, y - 6, 36, 3, k);
    if (k > 0.6) coche(g, 150 + 30, y + 18, 30 * Math.min(1, k));
  });

  // Devin : la boule de cristal montre la salle où quelqu'un vient d'être changé en grenouille
  function boule(g, x, y, r, t, dedans) {
    lueur(g, x, y, r * 1.9, '196,150,255', 0.45 + 0.15 * Math.sin(t * 3));
    poly(g, [x - r * 0.5, y + r * 0.84, x + r * 0.5, y + r * 0.84, x + r * 0.78, y + r * 1.5, x - r * 0.78, y + r * 1.5]); pleinTrait(g, OR2, 3.5);
    boite(g, x - r * 0.95, y + r * 1.44, r * 1.9, r * 0.24, 5); pleinTrait(g, OR, 3.5);
    rond(g, x, y, r); plein(g, '#2b2260');
    g.save(); rond(g, x, y, r - 2); g.clip(); dedans(); g.restore();
    rond(g, x, y, r); trait(g, TR, 5); rond(g, x, y, r - 3.5); trait(g, '#cdb8ff', 2.5);
    g.beginPath(); g.arc(x, y, r * 0.76, PI * 1.08, PI * 1.42); trait(g, 'rgba(255,255,255,0.75)', 5);
  }
  SCENES.devin = scene(8.5, function (g, t) {
    var bx = 318, by = 146, r = 80, px = 446, py = 26, pw = 182, ph = 148, vu = seg(t, 2, 2.5) * (1 - seg(t, 7.6, 8.1)), c;
    salle(g, 0);
    poste(g, 540, FOND, 140, 21, { t: t });
    acteur(g, t, { x: 122, co: 7, ch: 3, dir: 1, geste: 0.35 + 0.2 * Math.sin(t * 2.4), hu: t > 2.9 ? 1 : 0 });
    boule(g, bx, by, r, t, function () {
      var i;
      for (i = 0; i < 5; i++) { g.save(); g.globalAlpha = 0.55 * (1 - vu); ovale(g, bx + Math.cos(t * 1.3 + i * 1.3) * 38, by + Math.sin(t * 1.7 + i * 2) * 34, 36, 21); plein(g, i % 2 ? '#b79bff' : '#e3d2ff'); g.restore(); }
      if (vu > 0) {
        g.save(); g.globalAlpha = vu;
        g.fillStyle = '#3d2f78'; g.fillRect(bx - r, by - r, r * 2, r + 18);
        g.fillStyle = '#5a4b9c'; g.fillRect(bx - r, by + 18, r * 2, r);
        g.fillStyle = '#4b3d88';
        for (i = 0; i < 4; i++) { g.fillRect(bx - r + i * 44, by + 18, 22, 20); g.fillRect(bx - r + 22 + i * 44, by + 38, 22, 24); }
        if (t >= 3.15) D.grenouille(g, bx, by + 54, 60, { couleur: 5, chapeau: 1, t: t });
        else D.perso(g, bx, by + 56, 92, { couleur: 5, chapeau: 1, t: t });
        g.restore();
        fx(g, 'pouf', bx, by + 14, 86, t, 2.8, 1.1);
      }
    });
    parchemin(g, px, py, pw, ph, 1);
    c = centreSalle(px, py, pw, ph, 4);
    arc(g, bx + r * 0.66, by - r * 0.6, 420, 60, c[0] - 16, c[1] - 6, seg(t, 3.7, 4.4) * (t < 7.8 ? 1 : 0), '#b388ff', 5, true);
    if (entre(t, 4.3, 7.8)) { cadreSalle(g, px, py, pw, ph, 4, '#b388ff', 4 + 2 * Math.sin(t * 7)); etoile(g, c[0], c[1], 13 + 3 * Math.sin(t * 7), t, '#b388ff'); }
    bulle(g, 136, PIEDS - HP - 34, 26, 'exclam', pop(t, 2.9, 4.8));
  });

  // Gardien : un bouclier doré posé sur un camarade, le sort rebondit
  SCENES.gardien = scene(8.5, function (g, t) {
    var f = chemin(t, [2.6, 740, PIEDS, 3.9, 560, PIEDS], -1), ax = 318, b;
    var pb = t < 1.5 ? 0 : (t < 2.3 ? 0.55 * seg(t, 1.5, 2.3) : (t < 5.2 ? 0.55 : mix(0.6, 1, seg(t, 5.2, 6))));
    salle(g, 1);
    acteur(g, t, { x: 92, co: 3, ch: 11, dir: 1, geste: lancer(t, 0.6, 1.1), hu: 2 });
    acteur(g, t, { x: ax, co: 6, ch: 1, dir: 1, hu: t > 5.3 ? 2 : (t > 4.2 ? 1 : 0) });
    if (pb > 0 && pb < 1) D.effet(g, 'bouclier', ax, PIEDS - 52, 150, pb);
    acteur(g, t, { x: f.x, co: 4, ch: 3, dir: -1, bouge: f.bouge, farfadet: true, geste: lancer(t, 4.3, 0.9), hu: t > 5.2 ? 1 : 2 });
    b = bout(92, 1);
    tir(g, t, 1.05, 0.45, b[0], b[1], ax - 20, PIEDS - 70, OR, '255,210,122');
    b = bout(560, -1);
    tir(g, t, 4.7, 0.5, b[0], b[1], ax + 86, PIEDS - 66);
    tir(g, t, 5.2, 0.6, ax + 86, PIEDS - 66, 650, 20);
    fx(g, 'repare', ax + 86, PIEDS - 66, 130, t, 5.2, 0.5);
    badge(g, ax, 116, 27, 'coche', pop(t, 5.8, 8.2));
    bulle(g, 546, PIEDS - HP - 34, 25, 'exclam', pop(t, 5.5, 7.5), -1);
  });

  // Métamorphe : prendre un moment l'apparence d'un autre sorcier
  SCENES.metamorphe = scene(8.5, function (g, t) {
    var dg = entre(t, 1.95, 5.95), m = chemin(t, [2.5, 190, PIEDS, 3.8, 312, PIEDS], 1), y = PIEDS - HP - 46;
    salle(g, 1);
    poste(g, 592, FOND, 140, 2, { t: t });
    acteur(g, t, { x: 486, co: 1, ch: 7, dir: 1, geste: 0.3 + 0.25 * Math.sin(t * 5) });
    if (t < 2.2) arc(g, 470, PIEDS - HP - 6, 340, 24, 208, PIEDS - HP - 12, seg(t, 0.7, 1.5), '#b79bff', 6, true);
    acteur(g, t, { x: m.x, co: dg ? 1 : 4, ch: dg ? 7 : 3, dir: 1, bouge: m.bouge, farfadet: true, hu: 2 });
    lueur(g, m.x, PIEDS - 70, 130, '255,255,255', 1 - Math.abs(t - 1.95) / 0.3);
    lueur(g, m.x, PIEDS - 70, 130, '255,255,255', 1 - Math.abs(t - 5.95) / 0.3);
    fx(g, 'miroir', m.x, PIEDS - 70, 230, t, 1.6, 0.9);
    fx(g, 'miroir', m.x, PIEDS - 70, 230, t, 5.6, 0.9);
    if (dg) sablier(g, m.x, y, 62 * pop(t, 2.05, 5.95), seg(t, 2.2, 5.8), '#b79bff');
    D.embleme(g, 486, y - 2, 29 * pop(t, 6.4, 8.2), 1, { barre: true });
  });

  // La grande épreuve : tout le monde est là, et le rôle est une surprise
  SCENES.final = scene(8, function (g, t) {
    var X0 = [76, 198, 320, 442, 564], i, s, ph = t * 0.75, face = Math.floor(ph + 0.5) % 3, w = Math.min(1, Math.abs(Math.cos(ph * PI)) * 2.4), p;
    salle(g, 2);
    for (i = 0; i < 4; i++) { p = (t / 2.7 + i / 4) % 1; if (p > 0.02 && p < 0.98) D.effet(g, 'etoile', [138, 502, 258, 382][i], 204, i < 2 ? 120 : 70, p); }
    for (i = 0; i < 5; i++) {
      s = Math.max(0, Math.sin(t * 5.5 + i * 1.3)) * 16;
      if (i === 1) grenouille(g, t, X0[i], PIEDS - s, 5, 0, 84);
      else acteur(g, t, { x: X0[i], co: [0, 5, 3, 4, 6][i], ch: [2, 0, 11, 3, 1][i], dir: i > 2 ? -1 : 1, farfadet: i === 3, hu: 2, saut: s, geste: 0.5 + 0.5 * Math.sin(t * 5.5 + i * 1.3) });
    }
    // la carte du rôle tourne au-dessus du personnage du milieu
    lueur(g, 320, 70, 90, '255,210,122', 0.4);
    g.save(); g.translate(320, 70 + Math.sin(t * 2) * 4); g.scale(Math.max(0.06, w), 1);
    boite(g, -32, -42, 64, 84, 9); pleinTrait(g, '#6c4bd1', 4); boite(g, -25, -35, 50, 70, 6); trait(g, OR, 3);
    if (face === 0) etoile(g, 0, 0, 19, 0, OR);
    else if (face === 1) { poly(g, [-9, -8, -24, -14, -11, 4]); pleinTrait(g, '#2c8f5a', 2.5); poly(g, [9, -8, 24, -14, 11, 4]); pleinTrait(g, '#2c8f5a', 2.5); rond(g, 0, 2, 13); pleinTrait(g, ALLIE, 3); }
    else { rond(g, 0, 0, 15); trait(g, TR, 10); trait(g, ROUGE, 6); rond(g, 0, 0, 4); plein(g, ROUGE); }
    g.restore();
    for (i = 0; i < 7; i++) eclat(g, 60 + i * 88, 150 - hach(i) * 100 + Math.sin(t * 2 + i) * 8, 7 + 5 * Math.sin(t * 4 + i * 2), t + i, '#fff6d0');
  });

  // Missions sans nouveauté : la scène du rôle joué
  SCENES['sans.apprenti'] = SCENES.taches;
  SCENES['sans.farfadet'] = SCENES.farfadet;
  SCENES['sans.cache'] = SCENES.cache;
  SCENES['sans.chasseur'] = SCENES.chasse;
  SCENES['sans.surprise'] = SCENES.final;

  // ---------- Boucle d'une leçon ----------
  function fondSeul(g) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = NUIT; g.fillRect(0, 0, W, H); }
  function jouer(canvas, id) {
    var g = null, sc, t0 = -1, fini = false, raf = 0, i;
    var rien = { arreter: function () {} };
    try { g = canvas && canvas.getContext ? canvas.getContext('2d') : null; } catch (e) { g = null; }
    if (!g) return rien;
    sc = Object.prototype.hasOwnProperty.call(SCENES, id) ? SCENES[id] : SCENES.neutre;
    if (!QJS.dessin || !QJS.dessin.perso) { try { fondSeul(g); } catch (e2) { /* rien */ } return rien; }
    function peindre(t) {
      var f = Math.max(1 - t / 0.35, (t - (sc.d - 0.35)) / 0.35);
      D = QJS.dessin;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.save();
      try {
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.fillStyle = NUIT; g.fillRect(0, 0, W, H);
        sc(g, t);
        g.restore();
      } catch (e) {
        for (i = 0; i < 24; i++) g.restore();
        QJS.lecons.erreur = e;
        fondSeul(g);
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      voile(g, f * 0.92);
    }
    function image(h) {
      if (fini) return;
      raf = 0;
      if (typeof h !== 'number' || !(h === h)) h = Date.now();
      if (t0 < 0) t0 = h;
      try { peindre(Math.max(0, (h - t0) / 1000) % sc.d); } catch (e) { QJS.lecons.erreur = e; }
      if (!fini) raf = window.requestAnimationFrame(image);
    }
    try { peindre(0.36); } catch (e3) { QJS.lecons.erreur = e3; }      // première image tout de suite, avant la boucle
    raf = window.requestAnimationFrame(image);
    return {
      arreter: function () {
        fini = true;
        if (raf) { try { window.cancelAnimationFrame(raf); } catch (e) { /* rien */ } raf = 0; }
      }
    };
  }

  QJS.lecons = { jouer: jouer, erreur: null };
})();
