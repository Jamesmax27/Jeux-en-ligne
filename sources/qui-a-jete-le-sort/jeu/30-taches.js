// ==========================================================================
// 30-taches.js — mini-jeux des tâches (QJS.taches)
//
//   var t = QJS.taches.ouvrir(zone, genre, { graine, T, son, fini, etape });   …   t.fermer();
//
// zone  : élément vide en position relative ; le mini-jeu le remplit (une ligne de consigne, puis un canvas).
// genre : 1 à 16, dans l'ordre de TYPES (sim/00-base.js) et des textes « tache.N ».
// On ne peut pas perdre : une erreur fait recommencer une étape. « fini » n'est jamais appelé avant la durée
// minimale acceptée par la simulation (MINS, mêmes valeurs que TYPES[n].min, comptée depuis l'ouverture ;
// « o.min » en millisecondes la remplace). Un mini-jeu réussi plus vite montre des étoiles et un anneau doré
// qui se remplit ; la coche n'apparaît qu'au moment où « fini » est appelé : tant qu'elle n'est pas là, la tâche
// ne compte pas encore. Sons : « tinte » à la réussite ; « bon » est laissé à l'appelant, dans « fini ».
// « o.aide === false » : pas de ligne de consigne (l'appelant l'affiche déjà ailleurs).
// Tout est dessiné par le code ; aucune minuterie : une seule boucle requestAnimationFrame par mini-jeu,
// et les écouteurs sont posés sur le canvas seulement (rien sur window ni document).
// « _indice() » (essais seulement) donne le prochain geste à faire : ['t', x, y] toucher, ['g', points, ms par
// point, ms tenu à la fin] glisser, ['m', x, y, ms] maintenir, ['a', ms] attendre.
// ==========================================================================
(function () {
  'use strict';
  var QJS = window.QJS = window.QJS || {};
  var TAU = Math.PI * 2;
  var ENCRE = '#1b1230', OR = '#ffd27a', PARCH = '#f3e6c4', NUIT = '#1a1436', PIERRE = '#4a3f7a';
  var VIVES = ['#ff6b9d', '#3fd6c6', '#ffb84a', '#8f7bff', '#7ddc6a', '#5db4ff'];
  // Durée minimale de chaque tâche en millisecondes (règles de la simulation) et marge de sûreté.
  var MINS = [0, 2000, 1500, 1500, 2500, 1500, 2500, 2000, 3000, 2000, 1500, 2000, 2500, 2000, 2000, 1500, 1500];
  var MARGE = 400;
  var JEUX = [];

  // ---------- Outils communs ----------
  function horloge() { return window.performance && performance.now ? performance.now() : Date.now(); }
  function hasard(g) {
    var a = (g >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function melange(l, rnd) {
    for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), x = l[i]; l[i] = l[j]; l[j] = x; }
    return l;
  }
  function dist(ax, ay, bx, by) { return Math.sqrt((ax - bx) * (ax - bx) + (ay - by) * (ay - by)); }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rebond(k) { k = borne(k, 0, 1); var s = 1.70158; k -= 1; return k * k * ((s + 1) * k + s) + 1; }

  function rect(c, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function rond(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); }
  function ovale(c, x, y, rx, ry) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); }
  function poly(c, l) { c.beginPath(); for (var i = 0; i < l.length; i += 2) c[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]); c.closePath(); }
  function ligne(c, l) { c.beginPath(); for (var i = 0; i < l.length; i += 2) c[i ? 'lineTo' : 'moveTo'](l[i], l[i + 1]); }
  // Remplit puis cerne d'un contour épais et sombre.
  function peint(c, fond, ep) {
    if (fond) { c.fillStyle = fond; c.fill(); }
    c.lineWidth = ep || 3; c.strokeStyle = ENCRE; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
  }
  function trait(c, coul, ep) { c.lineWidth = ep; c.strokeStyle = coul; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
  function etoile(c, x, y, r, n, rot, creux) {
    c.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = (rot || 0) + i * Math.PI / n - Math.PI / 2, q = i % 2 ? r * (creux || 0.46) : r;
      c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.closePath();
  }
  function halo(c, x, y, r, coul, force) {
    if (r <= 0 || force <= 0) return;
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, coul); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.globalAlpha = Math.min(1, force); c.globalCompositeOperation = 'lighter';
    c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore();
  }
  // Formes simples (hiboux, cristaux) : 0 rond, 1 triangle, 2 carré, 3 losange, 4 étoile, 5 hexagone.
  function forme(c, k, x, y, r) {
    if (k === 0) rond(c, x, y, r * 0.9);
    else if (k === 1) poly(c, [x, y - r, x + r * 0.95, y + r * 0.75, x - r * 0.95, y + r * 0.75]);
    else if (k === 2) rect(c, x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, r * 0.2);
    else if (k === 3) poly(c, [x, y - r * 1.1, x + r * 0.75, y, x, y + r * 1.1, x - r * 0.75, y]);
    else if (k === 4) etoile(c, x, y, r * 1.1, 5, 0, 0.5);
    else etoile(c, x, y, r, 3, 0, 1);
  }
  // Symboles magiques (cartes des paires) : 0 lune, 1 étoile, 2 flamme, 3 éclair, 4 feuille.
  function symbole(c, k, x, y, r, coul) {
    if (k === 0) {
      c.beginPath(); c.arc(x, y, r, Math.PI * 0.35, Math.PI * 1.65);
      c.arc(x + r * 0.55, y, r * 0.78, Math.PI * 1.4, Math.PI * 0.6, true); c.closePath();
    } else if (k === 1) etoile(c, x, y, r * 1.1, 5, 0, 0.48);
    else if (k === 2) {
      c.beginPath(); c.moveTo(x, y - r * 1.15);
      c.bezierCurveTo(x + r * 0.2, y - r * 0.4, x + r * 0.95, y - r * 0.1, x + r * 0.75, y + r * 0.55);
      c.bezierCurveTo(x + r * 0.55, y + r * 1.15, x - r * 0.55, y + r * 1.15, x - r * 0.75, y + r * 0.55);
      c.bezierCurveTo(x - r * 0.95, y - r * 0.05, x - r * 0.3, y - r * 0.3, x, y - r * 1.15); c.closePath();
    } else if (k === 3) poly(c, [x + r * 0.25, y - r * 1.1, x - r * 0.7, y + r * 0.15, x - r * 0.05, y + r * 0.15, x - r * 0.3, y + r * 1.1, x + r * 0.7, y - r * 0.25, x + r * 0.05, y - r * 0.25]);
    else {
      c.beginPath(); c.moveTo(x - r * 0.9, y + r * 0.9);
      c.quadraticCurveTo(x - r * 1.0, y - r * 0.8, x + r * 0.9, y - r * 0.9);
      c.quadraticCurveTo(x + r * 0.9, y + r * 0.9, x - r * 0.9, y + r * 0.9); c.closePath();
    }
    peint(c, coul, 2.5);
    if (k === 4) { ligne(c, [x - r * 0.9, y + r * 0.9, x + r * 0.35, y - r * 0.35]); trait(c, ENCRE, 2); }
  }
  // Deux yeux ronds (ou clos et rieurs) écartés de e.
  function yeux(c, x, y, e, r, clos) {
    for (var s = -1; s <= 1; s += 2) {
      if (clos) { c.beginPath(); c.arc(x + s * e, y + r * 0.3, r, Math.PI * 1.15, Math.PI * 1.85); trait(c, ENCRE, Math.max(2, r * 0.6)); }
      else {
        rond(c, x + s * e, y, r); c.fillStyle = ENCRE; c.fill();
        rond(c, x + s * e - r * 0.3, y - r * 0.35, r * 0.35); c.fillStyle = '#fff'; c.fill();
      }
    }
  }
  function sourire(c, x, y, r) { c.beginPath(); c.arc(x, y, r, Math.PI * 0.15, Math.PI * 0.85); trait(c, ENCRE, 2.2); }
  // Petites pastilles d'avancement (dorées quand c'est fait).
  function pastilles(c, x, y, n, fait, pas, vertical) {
    for (var i = 0; i < n; i++) {
      var px = x + (vertical ? 0 : (i - (n - 1) / 2) * pas), py = y + (vertical ? (i - (n - 1) / 2) * pas : 0);
      if (i < fait) { etoile(c, px, py, 7.5, 5, 0, 0.5); peint(c, OR, 2); }
      else { rond(c, px, py, 4.5); peint(c, 'rgba(243,230,196,0.25)', 2); }
    }
  }
  // Glisser-déposer commun (livres, hiboux, clefs) : objets { x, y, ox, oy, fixe } qui reviennent à leur place.
  // On peut aussi toucher un objet (il est choisi), puis toucher sa destination ; « echange » : la destination
  // peut être un autre objet (deux livres touchés l'un après l'autre changent de place).
  function porteur(S, objets, touche, lacher, echange) {
    var tenu = null, dx = 0, dy = 0, x0 = 0, y0 = 0, parti = false, P = { choisi: null, tenu: null };
    P.bas = function (x, y) {
      var o = null, i, ch;
      for (i = 0; i < objets.length; i++) if (!objets[i].fixe && touche(objets[i], x, y)) o = objets[i];
      if (!o) { if (P.choisi) { ch = P.choisi; P.choisi = null; lacher(ch, x, y); } return; }
      tenu = P.tenu = o; dx = o.x - x; dy = o.y - y; x0 = x; y0 = y; parti = false; S.son('clic');
    };
    P.bouge = function (x, y) {
      if (!tenu) return;
      if (Math.abs(x - x0) + Math.abs(y - y0) > 12) parti = true;
      if (parti) { tenu.x = x + dx; tenu.y = y + dy; }
    };
    P.haut = function (x, y) {
      var o = tenu, ch;
      if (!o) return;
      tenu = P.tenu = null;
      if (parti) { P.choisi = null; lacher(o, x, y); }
      else if (echange && P.choisi && P.choisi !== o) { ch = P.choisi; P.choisi = null; lacher(ch, o.ox, o.oy); }
      else P.choisi = P.choisi === o ? null : o;
    };
    P.suivre = function (dt) {
      for (var i = 0; i < objets.length; i++) {
        var o = objets[i];
        if (o !== tenu) { o.x += (o.ox - o.x) * Math.min(1, dt * 14); o.y += (o.oy - o.y) * Math.min(1, dt * 14); }
      }
    };
    return P;
  }

  // ---------- 1. Constellation : relier les étoiles dans l'ordre ----------
  JEUX[1] = function (S) {
    var W = S.W, H = S.H, n = 5 + (S.rnd() < 0.5 ? 1 : 0), P = [], fond = [], k = 0, i, m = 34, enHaut = S.rnd() < 0.5;
    for (i = 0; i < n; i++) P.push({ x: m + i / (n - 1) * (W - 2 * m) + (S.rnd() - 0.5) * 12, y: H * ((i % 2 === 0) === enHaut ? 0.28 : 0.72) + (S.rnd() - 0.5) * H * 0.2 });
    for (i = 0; i < 28; i++) fond.push([S.rnd() * W, S.rnd() * H, 0.6 + S.rnd() * 1.3, S.rnd() * TAU]);
    function touche(x, y) {
      if (k >= n || dist(x, y, P[k].x, P[k].y) > 28) return;
      S.eclat(P[k].x, P[k].y, 4); k++;
      S.avance(k / n);
      if (k === n) S.gagner(); else S.son('tinte');
    }
    return {
      bas: touche, bouge: touche,
      dessin: function (c) {
        var j, l = [];
        for (j = 0; j < fond.length; j++) {
          c.globalAlpha = 0.35 + 0.3 * Math.sin(S.t * 2 + fond[j][3]);
          rond(c, fond[j][0], fond[j][1], fond[j][2]); c.fillStyle = PARCH; c.fill();
        }
        c.globalAlpha = 1;
        // Trait pointillé de la constellation à venir, puis trait doré des étoiles reliées.
        for (j = 0; j < n; j++) l.push(P[j].x, P[j].y);
        ligne(c, l); c.setLineDash([2, 9]); trait(c, 'rgba(243,230,196,0.22)', 2); c.setLineDash([]);
        if (k > 1) {
          ligne(c, l.slice(0, k * 2)); trait(c, 'rgba(255,210,122,0.3)', 11);
          ligne(c, l.slice(0, k * 2)); trait(c, OR, 4);
        }
        if (S.appui && k > 0 && k < n) { ligne(c, [P[k - 1].x, P[k - 1].y, S.px, S.py]); trait(c, 'rgba(255,210,122,0.6)', 3); }
        for (j = 0; j < n; j++) {
          var fait = j < k, suiv = j === k, r = fait ? 13 : suiv ? 13 + Math.sin(S.t * 6) * 2 : 10;
          if (suiv) halo(c, P[j].x, P[j].y, 34, '#fff3c4', 0.5 + 0.3 * Math.sin(S.t * 6));
          if (fait) halo(c, P[j].x, P[j].y, 26, OR, S.gagne >= 0 ? 0.6 + 0.3 * Math.sin(S.t * 9 + j) : 0.35);
          etoile(c, P[j].x, P[j].y, r, 5, Math.sin(S.t * 1.5 + j) * 0.15, 0.5);
          peint(c, fait ? OR : suiv ? '#fff6d6' : '#8d86c9', 2.5);
        }
      },
      indice: function () { var l = [], j; for (j = Math.max(0, k - 1); j < n; j++) l.push([P[j].x, P[j].y]); return ['g', l]; }
    };
  };

  // ---------- 2. Baguette : suivre le chemin lumineux ----------
  JEUX[2] = function (S) {
    var W = S.W, H = S.H, type = Math.floor(S.rnd() * 3), sens = S.rnd() < 0.5 ? 1 : -1, pts = [], N = 72, p = 0, i, mx = 34, my = 30, tol = 32;
    for (i = 0; i <= N; i++) {
      var f = i / N, x, y;
      if (type === 0) {             // zigzag de 4 traits
        var z = Math.min(3.9999, f * 4), s = Math.floor(z), r = z - s;
        x = mx + f * (W - 2 * mx); y = H / 2 + sens * (s % 2 === 0 ? -1 + 2 * r : 1 - 2 * r) * (H / 2 - my);
      } else if (type === 1) {      // vague
        x = mx + f * (W - 2 * mx); y = H / 2 - sens * Math.sin(f * TAU * 1.5) * (H / 2 - my);
      } else {                      // spirale vers le centre
        var a = sens * f * TAU * 1.3 + Math.PI, q = 1 - f * 0.8;
        x = W / 2 + Math.cos(a) * Math.min(W / 2 - mx, (H / 2 - my) * 1.8) * q; y = H / 2 + Math.sin(a) * (H / 2 - my) * q;
      }
      pts.push([x, y]);
    }
    function d(x, y, j) { return dist(x, y, pts[j][0], pts[j][1]); }
    function touche(x, y) {
      if (p >= N || d(x, y, p) > tol * 1.4) return;
      var a = 0;
      while (p < N && a < 12 && d(x, y, p + 1) < tol && d(x, y, p + 1) < d(x, y, p) + 2) { p++; a++; }
      if (a) {
        if (p % 6 < a) { S.eclat(pts[p][0], pts[p][1], 1); S.son('glisse'); }
        S.avance(p / N);
        if (p >= N) S.gagner(pts[N][0], pts[N][1]);
      }
    }
    function chemin(c, a, b) { c.beginPath(); for (var j = a; j <= b; j++) c[j === a ? 'moveTo' : 'lineTo'](pts[j][0], pts[j][1]); }
    return {
      bas: touche, bouge: touche,
      dessin: function (c) {
        chemin(c, 0, N); trait(c, 'rgba(143,123,255,0.3)', 20);
        chemin(c, 0, N); c.setLineDash([3, 8]); trait(c, 'rgba(243,230,196,0.7)', 3); c.setLineDash([]);
        if (p > 0) { chemin(c, 0, p); trait(c, 'rgba(255,210,122,0.35)', 15); chemin(c, 0, p); trait(c, OR, 6); }
        rond(c, pts[0][0], pts[0][1], 9); peint(c, OR, 2.5);
        var fin = pts[N], bat = 1 + 0.12 * Math.sin(S.t * 5);
        halo(c, fin[0], fin[1], 30, '#fff3c4', 0.35);
        etoile(c, fin[0], fin[1], 15 * bat, 5, 0, 0.5); peint(c, p >= N ? OR : NUIT, 2.5);
        if (p < N) { etoile(c, fin[0], fin[1], 15 * bat, 5, 0, 0.5); trait(c, OR, 2); }
        // Le bout de la baguette : une étoile qui tourne sur le chemin.
        halo(c, pts[p][0], pts[p][1], 30, OR, p === 0 ? 0.5 + 0.3 * Math.sin(S.t * 6) : 0.6);
        etoile(c, pts[p][0], pts[p][1], 12, 4, S.t * 2, 0.4); peint(c, '#fff6d6', 2.5);
      },
      indice: function () { var l = [], j; for (j = p; j < N; j += 2) l.push(pts[j]); l.push(pts[N]); return ['g', l]; }
    };
  };

  // ---------- 3. Poussière : chasser les moutons de poussière ----------
  JEUX[3] = function (S) {
    var W = S.W, H = S.H, n = 6 + Math.floor(S.rnd() * 3), cols = W >= H ? 4 : 3, rangs = Math.ceil(9 / cols), M = [], i, reste = n;
    var cw = W / cols, ch = H / rangs, r = borne(Math.min(cw, ch) * 0.3, 15, 24), cases = [];
    for (i = 0; i < cols * rangs; i++) cases.push(i);
    melange(cases, S.rnd);
    for (i = 0; i < n; i++) {
      var cx = (cases[i] % cols + 0.5) * cw, cy = (Math.floor(cases[i] / cols) + 0.5) * ch;
      M.push({ x: cx + (S.rnd() - 0.5) * Math.max(0, cw - 2 * r - 8), y: cy + (S.rnd() - 0.5) * Math.max(0, ch - 2 * r - 8), ph: S.rnd() * TAU, vx: 0, vy: 0, v: -1 });
    }
    function touche(x, y) {
      for (var j = 0; j < n; j++) {
        var m = M[j];
        if (m.v < 0 && dist(x, y, m.x, m.y) < r + 12) {
          m.v = 0; m.vx = (S.rnd() - 0.5) * 260; m.vy = -220 - S.rnd() * 120;
          reste--; S.son('bulle'); S.eclat(m.x, m.y, 3); S.avance(1 - reste / n);
          if (!reste) S.gagner();
        }
      }
    }
    function mouton(c, m) {
      var j, a, x = m.x + (m.v < 0 ? Math.sin(S.t * 3 + m.ph) * 2 : 0), y = m.y + (m.v < 0 ? Math.cos(S.t * 2.3 + m.ph) * 1.5 : 0), k = m.v < 0 ? 1 + 0.04 * Math.sin(S.t * 4 + m.ph) : 1;
      c.save(); c.translate(x, y); c.rotate(m.v < 0 ? 0 : m.v * 7); c.scale(k, k);
      if (m.v >= 0) c.globalAlpha = Math.max(0, 1 - m.v / 0.6);
      for (j = 0; j < 8; j++) { a = j / 8 * TAU + m.ph; rond(c, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.46); trait(c, ENCRE, 5); }
      c.fillStyle = '#cfc6e6';
      for (j = 0; j < 8; j++) { a = j / 8 * TAU + m.ph; rond(c, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.46); c.fill(); }
      rond(c, 0, 0, r * 0.75); c.fill();
      rond(c, -r * 0.3, -r * 0.35, r * 0.3); c.fillStyle = '#e9e3f7'; c.fill();
      yeux(c, 0, -r * 0.05, r * 0.3, r * 0.15, m.v >= 0);
      rond(c, -r * 0.5, r * 0.25, r * 0.12); c.fillStyle = 'rgba(255,107,157,0.6)'; c.fill();
      rond(c, r * 0.5, r * 0.25, r * 0.12); c.fill();
      c.restore();
    }
    return {
      bas: touche, bouge: touche,
      dessin: function (c, dt) {
        var j, pas = 44;
        // Dallage discret du sol.
        c.fillStyle = 'rgba(255,255,255,0.035)';
        for (j = 0; j < Math.ceil(W / pas) * Math.ceil(H / pas); j++) {
          var gx = j % Math.ceil(W / pas), gy = Math.floor(j / Math.ceil(W / pas));
          if ((gx + gy) % 2 === 0) { rect(c, gx * pas + 2, gy * pas + 2, pas - 4, pas - 4, 6); c.fill(); }
        }
        for (j = 0; j < n; j++) {
          var m = M[j];
          if (m.v >= 0) { m.v += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy -= 300 * dt; if (m.v > 0.6) continue; }
          mouton(c, m);
        }
      },
      indice: function () { for (var j = 0; j < n; j++) if (M[j].v < 0) return ['t', M[j].x, M[j].y]; return ['a', 60]; }
    };
  };

  // ---------- 4. Runes : répéter la suite (3, puis 4) ----------
  JEUX[4] = function (S) {
    var W = S.W, H = S.H, enLigne = W > H * 1.9, cols = enLigne ? 4 : 2, rangs = enLigne ? 1 : 2, haut = 22;
    var t = Math.min((W - 12 * (cols + 1)) / cols, (H - haut - 10 * (rangs + 1)) / rangs, 120), i, seq = [], P = [];
    var manche = 0, phase = 0, debut = 0.2, pos = 0, sonne = -1, eclair = [0, 0, 0, 0];   // phase 0 : on regarde ; 1 : on répète
    var GLYPHES = [
      [[0, 0.55, 0, -0.55], [-0.36, -0.15, 0, -0.55, 0.36, -0.15]],
      [[0, -0.55, 0.38, 0, 0, 0.55, -0.38, 0, 0, -0.55], [-0.12, 0, 0.12, 0]],
      [[]],
      [[-0.48, 0.4, 0.48, 0.4], [], [0, -0.1, 0, -0.5], [-0.3, 0.04, -0.48, -0.24], [0.3, 0.04, 0.48, -0.24]]
    ];
    // Une spirale et un soleil levant : aucune forme ne ressemble à une lettre ou à un chiffre.
    for (i = 0; i <= 20; i++) {
      GLYPHES[2][0].push(Math.cos(i / 20 * TAU * 1.6) * (0.06 + 0.022 * i), Math.sin(i / 20 * TAU * 1.6) * (0.06 + 0.022 * i));
      GLYPHES[3][1].push(-Math.cos(i / 20 * Math.PI) * 0.3, 0.4 - Math.sin(i / 20 * Math.PI) * 0.3);
    }
    for (i = 0; i < 4; i++) {
      var v = Math.floor(S.rnd() * 4);
      if (i && v === seq[i - 1]) v = (v + 1 + Math.floor(S.rnd() * 3)) % 4;
      seq.push(v);
      P.push({ x: W / 2 + (i % cols - (cols - 1) / 2) * (t + 12), y: haut + (H - haut) / 2 + (Math.floor(i / cols) - (rangs - 1) / 2) * (t + 10) });
    }
    function longueur() { return 3 + manche; }
    function pierre(c, j, vif) {
      var p = P[j], k = 1 + (vif ? 0.06 : 0), g, q;
      if (vif) halo(c, p.x, p.y, t * 0.95, VIVES[j], 0.7);
      rect(c, p.x - t / 2 * k, p.y - t / 2 * k, t * k, t * k, t * 0.3); peint(c, vif ? VIVES[j] : PIERRE, 3);
      rect(c, p.x - t / 2 * k + 5, p.y - t / 2 * k + 4, t * k - 10, t * k * 0.3, t * 0.2); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fill();
      for (g = 0; g < GLYPHES[j].length; g++) {
        var l = [];
        for (q = 0; q < GLYPHES[j][g].length; q += 2) l.push(p.x + GLYPHES[j][g][q] * t * 0.62, p.y + GLYPHES[j][g][q + 1] * t * 0.62);
        ligne(c, l); trait(c, vif ? '#fff9e6' : VIVES[j], Math.max(3, t * 0.07));
      }
    }
    return {
      bas: function (x, y) {
        if (phase !== 1) return;
        for (var j = 0; j < 4; j++) {
          if (Math.abs(x - P[j].x) > t / 2 + 5 || Math.abs(y - P[j].y) > t / 2 + 4) continue;
          if (j === seq[pos]) {
            eclair[j] = 0.3; pos++; S.son('tinte'); S.avance((manche * 3 + pos) / 7);
            if (pos === longueur()) { if (manche) S.gagner(); else { manche = 1; phase = 0; debut = S.t + 0.6; pos = 0; sonne = -1; } }
          } else { S.son('faux'); S.secouer(); phase = 0; debut = S.t + 0.5; pos = 0; sonne = -1; }
          return;
        }
      },
      dessin: function (c, dt) {
        var j, pas = Math.floor((S.t - debut - 0.4) / 0.6), montre = -1;
        if (phase === 0 && S.gagne < 0) {
          if (pas >= longueur()) { phase = 1; pos = 0; }
          else if (pas >= 0) {
            if ((S.t - debut - 0.4) - pas * 0.6 < 0.42) montre = seq[pas];
            if (sonne < pas) { sonne = pas; S.son('clic'); }
          }
        }
        for (j = 0; j < 4; j++) {
          eclair[j] = Math.max(0, eclair[j] - dt);
          c.globalAlpha = phase === 0 && montre !== j && S.gagne < 0 ? 0.6 : 1;
          pierre(c, j, montre === j || eclair[j] > 0 || S.gagne >= 0);
        }
        c.globalAlpha = 1;
        pastilles(c, W / 2, 12, longueur(), phase === 0 ? Math.min(longueur(), Math.max(0, pas + 1)) : pos, 18);
        if (phase === 1 && S.gagne < 0) { rect(c, W / 2 - longueur() * 9 - 8, 2, longueur() * 18 + 16, 20, 10); trait(c, 'rgba(255,210,122,' + (0.5 + 0.4 * Math.sin(S.t * 6)) + ')', 2); }
      },
      indice: function () { return phase === 1 ? ['t', P[seq[pos]].x, P[seq[pos]].y] : ['a', 80]; }
    };
  };

  // ---------- 5. Potion : verser jusqu'à la zone dorée (2 fioles) ----------
  JEUX[5] = function (S) {
    var W = S.W, H = S.H, cx = W / 2, bh = Math.min(H - 64, 250), bw = Math.min(W * 0.34, bh * 0.62, 150), top = Math.max(50, (H - bh - 50) / 2 + 46), bas = top + bh;
    var fiole = 0, niveau = 0, etat = 0, tEtat = 0, za = 0, zb = 0, teintes = melange([VIVES[1], VIVES[0], VIVES[4], VIVES[3]], S.rnd);   // etat 0 prêt, 1 verse, 2 se vide, 3 réussie
    function nouvelle() { za = 0.42 + S.rnd() * 0.22; zb = za + 0.27; niveau = 0; etat = 0; }
    function yDe(v) { return bas - 4 - v * (bh - 8); }
    nouvelle();
    return {
      bas: function () { if (etat === 0) { etat = 1; S.son('glisse'); } },
      haut: function () {
        if (etat !== 1) return;
        if (niveau >= za && niveau <= zb) {
          etat = 3; tEtat = S.t; fiole++; S.avance(fiole / 2);
          if (fiole === 2) S.gagner(cx, top + bh / 2); else S.son('tinte');
        } else { etat = 2; S.son('faux'); S.secouer(); }
      },
      dessin: function (c, dt) {
        var coul = teintes[etat === 3 ? fiole - 1 : fiole], j;
        if (etat === 1) { niveau += 0.5 * dt; if (niveau > 1.03) { etat = 2; S.son('faux'); S.secouer(); } }
        if (etat === 2) { niveau -= 2.2 * dt; if (niveau <= 0) { niveau = 0; etat = 0; } }
        if (etat === 3 && fiole < 2 && S.t - tEtat > 0.55) nouvelle();
        // Le robinet de laiton et son filet.
        var bec = Math.max(21, top - 24);
        rect(c, cx - 7, -6, 14, bec - 3, 4); peint(c, '#c98f3d', 2.5);
        rect(c, cx - 11, bec - 9, 22, 9, 4); peint(c, OR, 2.5);
        if (etat === 1) { rect(c, cx - 3, bec, 6, yDe(niveau) - bec, 3); c.fillStyle = coul; c.fill(); }
        // La fiole : goulot, corps, liquide, zone à viser.
        rect(c, cx - bw * 0.2, top - 14, bw * 0.4, 22, 4); peint(c, 'rgba(255,255,255,0.12)', 3);
        rect(c, cx - bw / 2, top, bw, bh, bw * 0.3); c.fillStyle = 'rgba(255,255,255,0.1)'; c.fill();
        c.save(); rect(c, cx - bw / 2, top, bw, bh, bw * 0.3); c.clip();
        if (niveau > 0.005) {
          c.fillStyle = coul; c.fillRect(cx - bw / 2, yDe(niveau) + Math.sin(S.t * 8) * (etat === 1 ? 1.5 : 0), bw, bh);
          c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(cx - bw / 2, yDe(niveau), bw, 3);
        }
        for (j = 0; j < 4; j++) { rond(c, cx + Math.sin(j * 2.4 + S.t) * bw * 0.3, bas - ((S.t * 30 + j * 37) % Math.max(1, niveau * bh)), 2.5); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fill(); }
        c.fillStyle = 'rgba(255,210,122,' + (0.42 + 0.12 * Math.sin(S.t * 5)) + ')'; c.fillRect(cx - bw / 2, yDe(zb), bw, yDe(za) - yDe(zb));
        c.restore();
        ligne(c, [cx - bw / 2, yDe(za), cx + bw / 2, yDe(za)]); c.setLineDash([6, 5]); trait(c, OR, 2.5);
        ligne(c, [cx - bw / 2, yDe(zb), cx + bw / 2, yDe(zb)]); trait(c, OR, 2.5); c.setLineDash([]);
        for (j = -1; j <= 1; j += 2) {
          var fx = cx + j * (bw / 2 + 8), fy = (yDe(za) + yDe(zb)) / 2;
          poly(c, [fx, fy, fx + j * 14, fy - 10, fx + j * 14, fy + 10]); peint(c, OR, 2.5);
        }
        rect(c, cx - bw / 2, top, bw, bh, bw * 0.3); trait(c, ENCRE, 3.5);
        ligne(c, [cx - bw * 0.32, top + bh * 0.16, cx - bw * 0.32, top + bh * 0.5]); trait(c, 'rgba(255,255,255,0.35)', 4);
        if (etat === 3) halo(c, cx, top + bh / 2, bh * 0.7, OR, 0.5 * Math.max(0, 1 - (S.t - tEtat) / 0.5));
        pastilles(c, Math.min(W - 20, cx + bw / 2 + 44), top + 14, 2, fiole, 22, true);
      },
      indice: function () { return etat === 0 ? ['m', cx, top + bh / 2, Math.round(((za + zb) / 2 - niveau) / 0.5 * 1000)] : ['a', 80]; }
    };
  };

  // ---------- 6. Chaudron : remuer en rond (3 tours) ----------
  JEUX[6] = function (S) {
    var W = S.W, H = S.H, cx = W / 2, rx = Math.min(W * 0.3, H * 0.4, 130), ry = rx * 0.42, cy = Math.max(ry + 30, H * 0.5 - rx * 0.2);
    var total = 0, dernier = 0, angle = -0.6, reserve = 0, bulles = [], i, BUT = 3 * TAU, tSon = 0;
    for (i = 0; i < 7; i++) bulles.push([S.rnd() * TAU, 0.2 + S.rnd() * 0.6, S.rnd()]);
    var depart = [275, 335, 205][Math.floor(S.rnd() * 3)];
    return {
      bas: function (x, y) { dernier = Math.atan2(y - cy, x - cx); },
      bouge: function (x, y) {
        var a = Math.atan2(y - cy, x - cx), d = a - dernier;
        dernier = a;
        if (dist(x, y, cx, cy) < 14) return;
        while (d > Math.PI) d -= TAU;
        while (d < -Math.PI) d += TAU;
        angle = a;
        d = Math.min(Math.abs(d), reserve); reserve -= d; total += d;
        if (total - tSon > Math.PI) { tSon = total; S.son('glisse'); }
        S.avance(Math.min(1, total / BUT));
        if (total >= BUT) S.gagner(cx, cy);
      },
      dessin: function (c, dt) {
        var f = Math.min(1, total / BUT), teinte = (depart - f * 232 + 360) % 360, j;
        // La réserve limite la vitesse : trois tours ne se font pas en moins de deux secondes et demie.
        reserve = Math.min(0.5, reserve + 7.4 * dt);
        // Flammes, pieds et ventre du chaudron.
        for (j = -2; j <= 2; j++) { symbole(c, 2, cx + j * rx * 0.3, cy + rx * 1.12 - Math.abs(Math.sin(S.t * 7 + j)) * 4, rx * 0.13, j % 2 ? VIVES[2] : '#ff7a4a'); }
        c.beginPath(); c.moveTo(cx - rx, cy);
        c.bezierCurveTo(cx - rx * 1.25, cy + rx * 0.9, cx - rx * 0.6, cy + rx * 1.1, cx, cy + rx * 1.1);
        c.bezierCurveTo(cx + rx * 0.6, cy + rx * 1.1, cx + rx * 1.25, cy + rx * 0.9, cx + rx, cy); c.closePath(); peint(c, '#3a3352', 3.5);
        c.beginPath(); c.arc(cx - rx * 0.45, cy + rx * 0.45, rx * 0.4, Math.PI * 0.6, Math.PI * 1.1); trait(c, 'rgba(255,255,255,0.14)', 5);
        ovale(c, cx, cy, rx * 1.08, ry * 1.25); peint(c, '#4f4670', 3.5);
        ovale(c, cx, cy, rx * 0.92, ry); peint(c, 'hsl(' + teinte + ',70%,58%)', 3);
        // Tourbillon et bulles de la potion.
        c.save(); ovale(c, cx, cy, rx * 0.92, ry); c.clip();
        c.beginPath();
        for (j = 0; j <= 40; j++) { var a = angle + j * 0.24, q = j / 40; c[j ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * rx * 0.85 * q, cy + Math.sin(a) * ry * 0.9 * q); }
        trait(c, 'hsla(' + teinte + ',90%,82%,0.7)', 3.5);
        for (j = 0; j < bulles.length; j++) {
          var b = bulles[j], vie = (S.t * (0.5 + b[2]) + b[2] * 5) % 1;
          rond(c, cx + Math.cos(b[0]) * rx * b[1], cy + Math.sin(b[0]) * ry * b[1], 2 + vie * 5); trait(c, 'hsla(' + teinte + ',90%,88%,' + (1 - vie) + ')', 2);
        }
        c.restore();
        // La cuillère suit le doigt.
        var sx = cx + Math.cos(angle) * rx * 0.55, sy = cy + Math.sin(angle) * ry * 0.55;
        ligne(c, [sx, sy, sx + Math.cos(angle) * rx * 0.3, sy - rx * 0.95]); trait(c, ENCRE, 10);
        ligne(c, [sx, sy, sx + Math.cos(angle) * rx * 0.3, sy - rx * 0.95]); trait(c, '#c98f3d', 5);
        // Les trois tours, en haut : un anneau qui se remplit, puis une étoile.
        for (j = 0; j < 3; j++) {
          var px = cx + (j - 1) * 26, part = borne(total / TAU - j, 0, 1);
          if (part >= 1) { etoile(c, px, 13, 9, 5, 0, 0.5); peint(c, OR, 2); }
          else {
            rond(c, px, 13, 7); trait(c, 'rgba(243,230,196,0.3)', 3);
            if (part > 0) { c.beginPath(); c.arc(px, 13, 7, -Math.PI / 2, -Math.PI / 2 + part * TAU); trait(c, OR, 3.5); }
          }
        }
      },
      indice: function () {
        var l = [], a, fin = (BUT - total) + 1.5;
        for (a = 0; a <= fin; a += 0.3) l.push([cx + Math.cos(dernier + a) * rx * 0.75, cy + Math.sin(dernier + a) * rx * 0.55]);
        return ['g', l, 44];
      }
    };
  };

  // ---------- 7. Livres volants : ranger du plus petit au plus grand ----------
  JEUX[7] = function (S) {
    var W = S.W, H = S.H, n = 4 + (S.rnd() < 0.5 ? 1 : 0), lw = Math.min(84, (W - 20) / n), x0 = W / 2 - n * lw / 2;
    var hmax = Math.min(H - 46, 210), sol = Math.min(H - 20, (H + hmax) / 2 + 8), L = [], places = [], i, pose = 0;
    for (i = 0; i < n; i++) places.push(i);
    do melange(places, S.rnd); while (places.some(function (v, j) { return v === j; }));
    for (i = 0; i < n; i++) L.push({ rang: i, place: places[i], h: hmax * (0.4 + 0.6 * i / (n - 1)), coul: VIVES[(i * 2 + 1) % 6], x: 0, y: sol, ox: 0, oy: sol, ph: S.rnd() * TAU });
    function ranger(b) { b.ox = x0 + (b.place + 0.5) * lw; }
    for (i = 0; i < n; i++) { ranger(L[i]); L[i].x = L[i].ox; }
    var P = porteur(S, L, function (b, x, y) { return Math.abs(x - b.x) < lw / 2 && y > sol - b.h - 22 && y < sol + 18; }, function (b, x) {
      var p = Math.floor((x - x0) / lw), j, ok = true;
      if (p < 0 || p >= n || p === b.place) return;
      for (j = 0; j < n; j++) if (L[j].place === p) { L[j].place = b.place; ranger(L[j]); }
      b.place = p; ranger(b); S.son('glisse');
      for (j = 0; j < n; j++) if (L[j].place !== L[j].rang) ok = false;
      S.avance(L.filter(function (v) { return v.place === v.rang; }).length / n);
      if (ok) { for (j = 0; j < n; j++) L[j].fixe = true; S.gagner(W / 2, sol - hmax / 2); }
    }, true);
    function livre(c, b) {
      var lg = lw * 0.7, vole = S.gagne >= 0 ? Math.max(0, 1 - pose) : 1, leve = (P.tenu === b || P.choisi === b) ? 10 : 0;
      var y = b.y - (5 + Math.sin(S.t * 3 + b.ph) * 3) * vole - leve, x = b.x, bat = Math.sin(S.t * 14 + b.ph) * 0.5 * vole, s;
      for (s = -1; s <= 1; s += 2) {     // petites ailes
        c.save(); c.translate(x + s * lg * 0.44, y - b.h * 0.6); c.rotate(s * (-0.75 + bat));
        ovale(c, s * lg * 0.36, 0, lg * 0.38, lg * 0.17); peint(c, '#fff6e6', 2.5);
        ligne(c, [s * lg * 0.3, lg * 0.04, s * lg * 0.6, lg * 0.02]); trait(c, 'rgba(27,18,48,0.3)', 2); c.restore();
      }
      if (P.choisi === b) halo(c, x, y - b.h / 2, b.h * 0.8, OR, 0.5);
      rect(c, x - lg / 2, y - b.h, lg, b.h, 6); peint(c, b.coul, 3);
      c.fillStyle = 'rgba(27,18,48,0.18)'; c.fillRect(x - lg / 2 + 2, y - b.h + 3, lg * 0.16, b.h - 6);
      c.fillStyle = OR; c.fillRect(x - lg / 2 + 2, y - b.h * 0.2, lg - 4, 4); c.fillRect(x - lg / 2 + 2, y - b.h + b.h * 0.14, lg - 4, 4);
      yeux(c, x + lg * 0.05, y - b.h * 0.6, lg * 0.17, Math.max(2.5, lg * 0.07), S.gagne >= 0);
      sourire(c, x + lg * 0.05, y - b.h * 0.6 + lg * 0.06, lg * 0.14);
    }
    return {
      bas: P.bas, bouge: P.bouge, haut: P.haut,
      dessin: function (c, dt) {
        var j;
        P.suivre(dt);
        if (S.gagne >= 0) pose = Math.min(1, pose + dt * 4);
        // Repère de taille (petit à grand), puis l'étagère.
        poly(c, [x0 + 6, sol - 4, x0 + n * lw - 6, sol - 4, x0 + n * lw - 6, sol - hmax]); c.fillStyle = 'rgba(243,230,196,0.07)'; c.fill();
        rect(c, x0 - 8, sol, n * lw + 16, 12, 4); peint(c, '#a8703c', 3);
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x0 - 4, sol + 2, n * lw + 8, 3);
        for (j = 0; j < n; j++) if (L[j] !== P.tenu) livre(c, L[j]);
        if (P.tenu) livre(c, P.tenu);
      },
      indice: function () {
        var p, a = null, j;
        for (p = 0; p < n && !a; p++) for (j = 0; j < n; j++) if (L[j].rang === p && L[j].place !== p) a = L[j];
        return a ? ['g', [[a.ox, sol - a.h / 2], [x0 + (a.rang + 0.5) * lw, sol - 20]]] : ['a', 60];
      }
    };
  };

  // ---------- 8. Mandragores : arroser les trois pots ----------
  JEUX[8] = function (S) {
    var W = S.W, H = S.H, pw = Math.min(W * 0.26, H * 0.4, 112), ph = pw * 0.72, sol = Math.min(H - 10, H / 2 + pw * 1.5), bord = sol - ph, pots = [], i, ka = borne(S.u / 240, 1, 1.5);
    var ax = W / 2, ay = 30, penche = 0, verse = -1, gouttes = 0, tSon = 0, yMax = Math.max(24, bord - pw * 0.62 - 22 * ka);
    var terres = melange(['#e08a5a', '#d9764a', '#c9693f', '#b98a6a'], S.rnd), peaux = melange(['#e8c79a', '#dcb590', '#f0d8b0'], S.rnd);
    for (i = 0; i < 3; i++) pots.push({ x: W * (0.2 + 0.3 * i), p: 0, sorti: -1, coul: terres[i], peau: peaux[i] });
    function dessus(x) { for (var j = 0; j < 3; j++) if (Math.abs(x - pots[j].x) < pw * 0.62) return j; return -1; }
    function mandragore(c, q) {
      var r = pw * 0.36, sort = q.sorti < 0 ? 0 : rebond((S.t - q.sorti) / 0.4), y = bord + r * 0.75 - q.p * r * 0.35 - sort * r * 1.25, s;
      for (s = -1; s <= 1; s++) {     // feuilles
        c.save(); c.translate(q.x + s * r * 0.3, y - r * 0.75); c.rotate(s * 0.55 + Math.sin(S.t * 3 + q.x) * 0.08);
        c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(-r * 0.4, -r * 0.5, 0, -r * 1.05); c.quadraticCurveTo(r * 0.4, -r * 0.5, 0, 0); c.closePath();
        peint(c, s ? '#5cc468' : '#7ddc6a', 2.5); c.restore();
      }
      ovale(c, q.x, y, r * 0.95, r * 0.85); peint(c, q.peau, 3);
      yeux(c, q.x, y - r * 0.1, r * 0.36, r * 0.13, q.sorti >= 0 && S.t - q.sorti > 0.25);
      if (q.sorti >= 0) { c.beginPath(); c.arc(q.x, y + r * 0.15, r * 0.3, Math.PI * 0.1, Math.PI * 0.9); c.closePath(); peint(c, '#ff6b9d', 2); }
      else sourire(c, q.x, y + r * 0.18, r * 0.14);
    }
    return {
      dessin: function (c, dt) {
        var j, q, cx, cy;
        verse = S.appui && S.gagne < 0 ? dessus(S.px) : -1;
        if (verse >= 0 && pots[verse].sorti >= 0) verse = -1;
        cx = !S.appui ? W / 2 : verse >= 0 ? pots[verse].x + 40 * ka : S.px + 20 * ka; cy = !S.appui ? borne(bord - pw * 2.2, Math.min(26 * ka, yMax), yMax) : borne(S.py - 30, 22, yMax);
        ax += (cx - ax) * Math.min(1, dt * 16); ay += (cy - ay) * Math.min(1, dt * 16);
        penche += ((verse >= 0 ? -0.55 : 0) - penche) * Math.min(1, dt * 12);
        if (verse >= 0 && Math.abs(ax - cx) < 14) {
          q = pots[verse]; q.p += dt / 1.0; gouttes += dt;
          if (S.t - tSon > 0.35) { tSon = S.t; S.son('glisse'); }
          if (q.p >= 1) {
            q.p = 1; q.sorti = S.t; S.son('bulle'); S.eclat(q.x, bord - pw * 0.3, 5);
            S.avance(pots.filter(function (v) { return v.sorti >= 0; }).length / 3);
            if (pots.every(function (v) { return v.sorti >= 0; })) S.gagner(W / 2, bord - pw * 0.4);
          } else S.avance((pots[0].p + pots[1].p + pots[2].p) / 3 * 0.98);
        }
        for (j = 0; j < 3; j++) {
          q = pots[j];
          mandragore(c, q);
          poly(c, [q.x - pw * 0.42, bord + ph * 0.2, q.x + pw * 0.42, bord + ph * 0.2, q.x + pw * 0.32, sol, q.x - pw * 0.32, sol]); peint(c, q.coul, 3);
          rect(c, q.x - pw / 2, bord, pw, ph * 0.26, 5); peint(c, q.coul, 3);
          c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(q.x - pw / 2 + 5, bord + 3, pw * 0.3, 3);
          if (q.sorti < 0) { rect(c, q.x - pw * 0.3, sol - 9, pw * 0.6, 5, 2.5); c.fillStyle = 'rgba(27,18,48,0.35)'; c.fill(); rect(c, q.x - pw * 0.3, sol - 9, pw * 0.6 * q.p, 5, 2.5); c.fillStyle = VIVES[5]; c.fill(); }
        }
        // Les gouttes, puis l'arrosoir.
        if (verse >= 0 && Math.abs(ax - cx) < 14) for (j = 0; j < 5; j++) {
          var g = (gouttes * 2.2 + j / 5) % 1;
          rond(c, ax - 39 * ka + Math.sin(j * 9) * 5, ay + 6 * ka + g * (bord - ay - 10), 3 * ka); c.fillStyle = VIVES[5]; c.fill();
        }
        c.save(); c.translate(ax, ay); c.rotate(penche); c.scale(ka, ka);
        c.beginPath(); c.arc(19, -1, 11, -Math.PI * 0.5, Math.PI * 0.5); trait(c, ENCRE, 9); c.beginPath(); c.arc(19, -1, 11, -Math.PI * 0.5, Math.PI * 0.5); trait(c, '#3d8fd6', 4);
        poly(c, [-14, 2, -34, -11, -31, -18, -14, -8]); peint(c, VIVES[5], 2.5);
        ovale(c, -35, -15, 4, 7); peint(c, '#3d8fd6', 2.5);
        rect(c, -16, -14, 34, 28, 8); peint(c, VIVES[5], 3);
        etoile(c, 1, 0, 7, 5, 0, 0.5); c.fillStyle = OR; c.fill();
        c.restore();
      },
      indice: function () {
        for (var j = 0; j < 3; j++) if (pots[j].sorti < 0) return ['g', [[S.appui ? S.px : W / 2, 40], [pots[j].x, 40]], 0, Math.round((1 - pots[j].p) * 1000 + 350)];
        return ['a', 60];
      }
    };
  };

  // ---------- 9. Hiboux : à chacun la graine de sa forme ----------
  JEUX[9] = function (S) {
    var W = S.W, H = S.H, R = Math.min(W * 0.125, H * 0.25, 52), hy = Math.max(R * 1.35 + 4, H * 0.36), gy = Math.min(H - 26, hy + R + (H - hy - R) * 0.6);
    var ordre = melange([0, 1, 2], S.rnd), places = melange([0, 1, 2], S.rnd), teintes = melange([0, 1, 2, 3, 5], S.rnd), O = [], G = [], i, nourris = 0;
    for (i = 0; i < 3; i++) {
      O.push({ k: ordre[i], x: W * (0.2 + 0.3 * i), content: -1, non: 0, coul: VIVES[teintes[ordre[i]]] });
      G.push({ k: i, x: W * (0.2 + 0.3 * places[i]), y: gy, ox: W * (0.2 + 0.3 * places[i]), oy: gy, coul: VIVES[teintes[i]] });
    }
    var P = porteur(S, G, function (g, x, y) { return dist(x, y, g.x, g.y) < 28; }, function (g, x, y) {
      for (var j = 0; j < 3; j++) {
        if (dist(x, y, O[j].x, hy) > R + 24 || O[j].content >= 0) continue;
        if (O[j].k === g.k) {
          g.fixe = true; g.mange = true; O[j].content = S.t; nourris++;
          S.son('bulle'); S.eclat(O[j].x, hy, 5); S.avance(nourris / 3);
          if (nourris === 3) S.gagner(W / 2, hy);
        } else { O[j].non = 0.45; S.son('faux'); S.secouer(); }
        return;
      }
    });
    function hibou(c, o) {
      var x = o.x + (o.non > 0 ? Math.sin(o.non * 40) * 4 : 0), ok = o.content >= 0, y = hy - (ok ? Math.abs(Math.sin((S.t - o.content) * 9)) * 6 * Math.max(0, 1 - (S.t - o.content)) : 0), s;
      for (s = -1; s <= 1; s += 2) { poly(c, [x + s * R * 0.72, y - R * 0.55, x + s * R * 0.7, y - R * 1.3, x + s * R * 0.2, y - R * 0.9]); peint(c, o.coul, 3); }
      ovale(c, x, y, R * 0.8, R); peint(c, o.coul, 3);
      for (s = -1; s <= 1; s += 2) { ovale(c, x + s * R * 0.74, y + R * 0.15, R * 0.2, R * 0.5); peint(c, o.coul, 2.5); }
      ovale(c, x, y + R * 0.36, R * 0.5, R * 0.52); c.fillStyle = PARCH; c.fill();
      forme(c, o.k, x, y + R * 0.42, R * 0.26); peint(c, o.coul, 2.5);
      for (s = -1; s <= 1; s += 2) { rond(c, x + s * R * 0.32, y - R * 0.38, R * 0.29); peint(c, '#fff', 2.5); }
      yeux(c, x, y - R * 0.38, R * 0.32, R * 0.13, ok);
      poly(c, [x - R * 0.13, y - R * 0.16, x + R * 0.13, y - R * 0.16, x, y + R * 0.06]); peint(c, VIVES[2], 2);
    }
    return {
      bas: P.bas, bouge: P.bouge, haut: P.haut,
      dessin: function (c, dt) {
        var j, g;
        P.suivre(dt);
        ligne(c, [8, hy + R + 3, W - 8, hy + R + 3]); trait(c, ENCRE, 11); ligne(c, [8, hy + R + 3, W - 8, hy + R + 3]); trait(c, '#a8703c', 6);
        for (j = 0; j < 3; j++) { O[j].non = Math.max(0, O[j].non - dt); hibou(c, O[j]); }
        for (j = 0; j < 3; j++) { rond(c, G[j].ox, gy, 22); c.fillStyle = 'rgba(243,230,196,0.08)'; c.fill(); }
        for (j = 0; j < 3; j++) {
          g = G[j];
          if (g.mange) continue;
          if (P.choisi === g) halo(c, g.x, g.y, 36, OR, 0.6);
          forme(c, g.k, g.x, g.y - (P.tenu === g || P.choisi === g ? 5 : 0), 17); peint(c, g.coul, 3);
        }
      },
      indice: function () {
        for (var j = 0; j < 3; j++) if (!G[j].mange) for (var q = 0; q < 3; q++) if (O[q].k === G[j].k) return ['g', [[G[j].ox, G[j].oy], [O[q].x, hy]]];
        return ['a', 60];
      }
    };
  };

  // ---------- 10. Chandelles : en allumer cinq (l'une se moque de toi une fois) ----------
  JEUX[10] = function (S) {
    var W = S.W, H = S.H, n = 5, hm = Math.min(H - 58, 190), sol = Math.min(H - 14, (H + hm) / 2 + 26), B = [], i, farceuse = Math.floor(S.rnd() * n), farce = 0, tFarce = 0, pouf = -9;
    for (i = 0; i < n; i++) B.push({ x: W * (i + 0.5) / n, h: hm * (0.45 + S.rnd() * 0.5), on: false, t: 0 });
    function allumees() { return B.filter(function (b) { return b.on; }).length; }
    function touche(x, y) {
      for (var j = 0; j < n; j++) {
        var b = B[j];
        if (b.on || Math.abs(x - b.x) > Math.min(26, W / n / 2) || y < sol - b.h - 44 || y > sol + 10) continue;
        if (j === farceuse && farce === 2 && S.t - pouf < 0.35) continue;
        b.on = true; b.t = S.t; S.son('tinte'); S.eclat(b.x, sol - b.h - 14, 3);
        if (j === farceuse && farce === 0) { farce = 1; tFarce = S.t + 0.7; }
        S.avance(Math.min(0.95, allumees() / n));
        if (allumees() === n && farce === 2) S.gagner(W / 2, sol - hm * 0.6);
      }
    }
    return {
      bas: touche, bouge: touche,
      dessin: function (c) {
        var j, b, lg = Math.min(30, W / n * 0.46);
        if (farce === 1 && S.t >= tFarce) { farce = 2; B[farceuse].on = false; pouf = S.t; S.son('bulle'); }
        var lueur = c.createLinearGradient(0, 0, 0, H);
        lueur.addColorStop(0, 'rgba(255,184,74,0)'); lueur.addColorStop(1, 'rgba(255,184,74,' + (allumees() * 0.04) + ')');
        c.fillStyle = lueur; c.fillRect(0, 0, W, H);
        rect(c, 8, sol, W - 16, 10, 4); peint(c, '#a8703c', 3);
        for (j = 0; j < n; j++) {
          b = B[j];
          var haut = sol - b.h;
          rect(c, b.x - lg / 2, haut, lg, b.h, 5); peint(c, PARCH, 3);
          c.fillStyle = 'rgba(27,18,48,0.12)'; c.fillRect(b.x + lg * 0.12, haut + 3, lg * 0.3, b.h - 5);
          rond(c, b.x - lg * 0.3, haut + 8, 3.5); c.fillStyle = '#fff'; c.fill();
          ligne(c, [b.x, haut, b.x, haut - 6]); trait(c, ENCRE, 3);
          if (b.on) {
            var bat = 1 + Math.sin(S.t * 13 + j * 2) * 0.1, k = rebond((S.t - b.t) / 0.25) * bat;
            halo(c, b.x, haut - 16, 44, VIVES[2], 0.55);
            symbole(c, 2, b.x, haut - 6 - 12 * k, 11 * k, VIVES[2]);
            c.save(); c.translate(0, 2); symbole(c, 2, b.x, haut - 6 - 9 * k, 5 * k, '#fff6d6'); c.restore();
          } else if (S.gagne < 0) { rond(c, b.x, haut - 16, 13 + Math.sin(S.t * 5 + j) * 2); c.setLineDash([4, 5]); trait(c, 'rgba(255,210,122,0.5)', 2); c.setLineDash([]); }
        }
        // Le petit nuage farceur qui s'envole en riant.
        if (S.t - pouf < 1.1) {
          b = B[farceuse];
          var v = (S.t - pouf) / 1.1, ny = sol - b.h - 20 - v * 34;
          c.globalAlpha = 1 - v;
          rond(c, b.x - 9, ny + 3, 9); peint(c, '#e9e3f7', 2.5); rond(c, b.x + 9, ny + 3, 9); peint(c, '#e9e3f7', 2.5); rond(c, b.x, ny - 3, 11); peint(c, '#e9e3f7', 2.5);
          rond(c, b.x, ny + 3, 9); c.fillStyle = '#e9e3f7'; c.fill();
          yeux(c, b.x, ny - 2, 5, 2.2, true); sourire(c, b.x, ny + 1, 4);
          c.globalAlpha = 1;
        }
        if (S.appui && S.gagne < 0) { halo(c, S.px, S.py, 26, VIVES[2], 0.5); symbole(c, 2, S.px, S.py - 20, 8, VIVES[2]); }
      },
      indice: function () {
        for (var j = 0; j < n; j++) if (!B[j].on && !(j === farceuse && S.t - pouf < 0.4)) return ['t', B[j].x, sol - B[j].h + 6];
        return ['a', 100];
      }
    };
  };

  // ---------- 11. Miroir : frotter jusqu'à ce qu'il brille ----------
  JEUX[11] = function (S) {
    var W = S.W, H = S.H, cx = W / 2, cy = H / 2, ry = H / 2 - 13, rx = Math.min(W / 2 - 18, ry * 1.3), pas = 15, C = [], x, y, propres = 0, lx = 0, ly = 0, tSon = 0, fondu = 1, chapeau = VIVES[[3, 0, 5, 2][Math.floor(S.rnd() * 4)]];
    for (y = cy - ry + pas / 2; y < cy + ry; y += pas) for (x = cx - rx + pas / 2; x < cx + rx; x += pas) {
      if ((x - cx) * (x - cx) / (rx * rx) + (y - cy) * (y - cy) / (ry * ry) < 0.9) C.push({ x: x, y: y, sale: true, ph: (x * 7 + y * 13) % 6.28 });
    }
    function frotte(ax, ay, bx, by) {
      var d = dist(ax, ay, bx, by), n = Math.max(1, Math.ceil(d / 8)), i, j;
      for (i = 1; i <= n; i++) {
        var px = ax + (bx - ax) * i / n, py = ay + (by - ay) * i / n;
        for (j = 0; j < C.length; j++) if (C[j].sale && dist(px, py, C[j].x, C[j].y) < 22) { C[j].sale = false; propres++; }
      }
      if (S.t - tSon > 0.25) { tSon = S.t; S.son('glisse'); }
      S.avance(Math.min(1, propres / C.length / 0.85));
      if (propres >= C.length * 0.85) S.gagner(cx, cy);
    }
    function grenouille(c, gx, gy, r) {
      var s;
      poly(c, [gx - r * 0.55, gy - r * 0.75, gx + r * 0.15, gy - r * 1.95, gx + r * 0.55, gy - r * 0.75]); peint(c, chapeau, 2.5);
      etoile(c, gx + r * 0.08, gy - r * 1.2, r * 0.2, 5, 0.2, 0.5); c.fillStyle = OR; c.fill();
      ovale(c, gx, gy - r * 0.72, r * 0.75, r * 0.15); peint(c, chapeau, 2.5);
      for (s = -1; s <= 1; s += 2) { rond(c, gx + s * r * 0.5, gy - r * 0.42, r * 0.33); peint(c, VIVES[4], 2.5); }
      ovale(c, gx, gy + r * 0.1, r, r * 0.68); peint(c, VIVES[4], 3);
      rond(c, gx - r * 0.5, gy - r * 0.42, r * 0.2); c.fillStyle = '#fff'; c.fill(); rond(c, gx - r * 0.47, gy - r * 0.4, r * 0.1); c.fillStyle = ENCRE; c.fill();
      c.beginPath(); c.arc(gx + r * 0.5, gy - r * 0.36, r * 0.16, Math.PI * 1.1, Math.PI * 1.9); trait(c, ENCRE, 2.5);
      c.beginPath(); c.arc(gx, gy, r * 0.62, Math.PI * 0.12, Math.PI * 0.88); trait(c, ENCRE, 2.5);
      ovale(c, gx + r * 0.2, gy + r * 0.62, r * 0.14, r * 0.2); peint(c, VIVES[0], 2);
      for (s = -1; s <= 1; s += 2) { rond(c, gx + s * r * 0.68, gy + r * 0.12, r * 0.11); c.fillStyle = 'rgba(255,107,157,0.55)'; c.fill(); }
    }
    S.coche = [Math.min(W - 26, cx + rx * 0.85), Math.min(H - 26, cy + ry * 0.7)];
    return {
      bas: function (px, py) { lx = px; ly = py; frotte(px, py, px, py); },
      bouge: function (px, py) { frotte(lx, ly, px, py); lx = px; ly = py; },
      dessin: function (c, dt) {
        var j, q, g = c.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
        ovale(c, cx, cy, rx + 9, ry + 9); peint(c, OR, 3.5);
        etoile(c, cx, cy - ry - 7, 9, 4, 0, 0.45); peint(c, '#fff6d6', 2.5);
        g.addColorStop(0, '#cfe9ff'); g.addColorStop(1, '#8fb4ef');
        ovale(c, cx, cy, rx, ry); peint(c, g, 3);
        c.save(); ovale(c, cx, cy, rx - 1.5, ry - 1.5); c.clip();
        poly(c, [cx - rx, cy - ry * 0.2, cx - rx * 0.2, cy - ry, cx + rx * 0.15, cy - ry, cx - rx, cy + ry * 0.35]); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fill();
        grenouille(c, cx, cy + ry * 0.38, ry * 0.42);
        if (S.gagne >= 0) fondu = Math.max(0, fondu - dt * 4);
        c.fillStyle = 'rgba(92,84,122,' + (0.96 * fondu) + ')';
        for (j = 0; j < C.length; j++) if (C[j].sale) { rond(c, C[j].x, C[j].y, pas * 0.86); c.fill(); }
        c.fillStyle = 'rgba(132,124,160,' + (0.5 * fondu) + ')';
        for (j = 0; j < C.length; j += 3) if (C[j].sale) { rond(c, C[j].x + 3, C[j].y - 2, pas * 0.3); c.fill(); }
        // Les endroits encore ternes scintillent quand il n'en reste plus beaucoup.
        if (propres > C.length * 0.45 && S.gagne < 0) for (j = 0; j < C.length; j += 2) if (C[j].sale) {
          q = 0.5 + 0.5 * Math.sin(S.t * 7 + C[j].ph);
          etoile(c, C[j].x, C[j].y, 3 + q * 5, 4, 0, 0.35); c.fillStyle = 'rgba(255,246,214,' + q + ')'; c.fill();
        }
        c.restore();
      },
      indice: function () {
        var l = [], rangs = {}, cles = [], j, sens = 1;
        for (j = 0; j < C.length; j++) if (C[j].sale) { var k = Math.round(C[j].y); if (!rangs[k]) { rangs[k] = [C[j].x, C[j].x]; cles.push(k); } rangs[k][0] = Math.min(rangs[k][0], C[j].x); rangs[k][1] = Math.max(rangs[k][1], C[j].x); }
        for (j = 0; j < cles.length; j += 2) { var r = rangs[cles[j]]; l.push([sens > 0 ? r[0] : r[1], cles[j]], [sens > 0 ? r[1] : r[0], cles[j]]); sens = -sens; }
        return l.length ? ['g', l] : ['a', 60];
      }
    };
  };

  // ---------- 12. Paires : retrouver les trois paires ----------
  JEUX[12] = function (S) {
    var W = S.W, H = S.H, cols = W >= H * 0.9 ? 3 : 2, rangs = 6 / cols, cw = Math.min((W - 8 * (cols + 1)) / cols, 96), ch = Math.min((H - 8 * (rangs + 1)) / rangs, 120);
    var sortes = melange([0, 1, 2, 3, 4], S.rnd).slice(0, 3), jeu = melange([0, 0, 1, 1, 2, 2], S.rnd), K = [], i, premier = null, attente = null, trouvees = 0;
    var teintes = [OR, VIVES[2], '#ff7a4a', VIVES[5], VIVES[4]];
    for (i = 0; i < 6; i++) K.push({ k: sortes[jeu[i]], x: W / 2 + (i % cols - (cols - 1) / 2) * (cw + 8), y: H / 2 + (Math.floor(i / cols) - (rangs - 1) / 2) * (ch + 8), face: 0, cible: 0, trouve: -1 });
    function retourner() { if (attente) { attente[0].cible = 0; attente[1].cible = 0; attente = null; S.son('glisse'); } }
    return {
      bas: function (x, y) {
        for (var j = 0; j < 6; j++) {
          var k = K[j];
          if (Math.abs(x - k.x) > cw / 2 + 3 || Math.abs(y - k.y) > ch / 2 + 3) continue;
          if (k.trouve >= 0 || k === premier) return;
          retourner();
          k.cible = 1; S.son('clic');
          if (!premier) premier = k;
          else if (premier.k === k.k) {
            premier.trouve = k.trouve = S.t; premier = null; trouvees++; S.avance(trouvees / 3);
            if (trouvees === 3) S.gagner(); else S.son('tinte');
          } else { attente = [premier, k, S.t + 0.85]; premier = null; }
          return;
        }
      },
      dessin: function (c, dt) {
        var j, k, lg;
        if (attente && S.t > attente[2]) retourner();
        for (j = 0; j < 6; j++) {
          k = K[j];
          k.face += borne(k.cible - k.face, -dt * 5, dt * 5);
          lg = Math.max(0.04, Math.abs(1 - 2 * k.face)) * cw;
          if (k.trouve >= 0) halo(c, k.x, k.y, cw * 0.85, OR, 0.35 + 0.15 * Math.sin(S.t * 5 + j));
          rect(c, k.x - lg / 2, k.y - ch / 2, lg, ch, 9);
          if (k.face > 0.5) {
            peint(c, PARCH, 3);
            if (lg > cw * 0.5) symbole(c, k.k, k.x, k.y, Math.min(cw, ch) * 0.25, teintes[k.k]);
            if (k.trouve >= 0) { rect(c, k.x - lg / 2 + 3, k.y - ch / 2 + 3, lg - 6, ch - 6, 7); trait(c, OR, 3); }
          } else {
            peint(c, '#5a48b0', 3);
            if (lg > cw * 0.5) {
              rect(c, k.x - lg / 2 + 5, k.y - ch / 2 + 5, lg - 10, ch - 10, 6); trait(c, 'rgba(255,210,122,0.7)', 2);
              etoile(c, k.x, k.y, Math.min(cw, ch) * 0.16, 4, S.t * 0.6 + j, 0.4); c.fillStyle = 'rgba(255,210,122,0.85)'; c.fill();
            }
          }
        }
      },
      indice: function () {
        var j;
        if (premier) { for (j = 0; j < 6; j++) if (K[j] !== premier && K[j].k === premier.k) return ['t', K[j].x, K[j].y]; }
        for (j = 0; j < 6; j++) if (K[j].trouve < 0) return ['t', K[j].x, K[j].y];
        return ['a', 60];
      }
    };
  };

  // ---------- 13. Étoile filante : le lance-pierre (2 fois dans le rond) ----------
  JEUX[13] = function (S) {
    var W = S.W, H = S.H, rx = W / 2, ry = H * 0.56, tirMax = Math.min(H * 0.36, 96), R = borne(S.u * 0.15, 24, 36), cible = { x: 0, y: R + 8 };
    var etat = 0, ex = rx, ey = ry, vx = 0, vy = 0, coups = 0, tEtat = 0, cote = S.rnd() < 0.5 ? 1 : -1, fond = [], i, touchee = -9;   // etat 0 prête, 1 tirée, 2 en vol, 3 pause
    for (i = 0; i < 18; i++) fond.push([S.rnd() * W, S.rnd() * H * 0.7, 0.6 + S.rnd() * 1.2, S.rnd() * TAU]);
    function placer() { cible.x = W / 2 + cote * W * (0.08 + S.rnd() * 0.2); cote = -cote; }
    placer();
    return {
      bas: function (x, y) { if (etat === 0 && dist(x, y, rx, ry) < 60) { etat = 1; S.son('clic'); } },
      bouge: function (x, y) {
        if (etat !== 1) return;
        var dx = x - rx, dy = Math.max(6, y - ry), d = Math.sqrt(dx * dx + dy * dy), k = d > tirMax ? tirMax / d : 1;
        ex = rx + dx * k; ey = ry + dy * k;
      },
      haut: function () {
        if (etat !== 1) return;
        var dx = rx - ex, dy = ry - ey, d = Math.sqrt(dx * dx + dy * dy);
        if (d < 18) { etat = 0; ex = rx; ey = ry; return; }
        var v = 420 + 520 * d / tirMax;
        vx = dx / d * v; vy = dy / d * v; etat = 2; S.son('glisse');
      },
      dessin: function (c, dt) {
        var j;
        for (j = 0; j < fond.length; j++) { c.globalAlpha = 0.3 + 0.3 * Math.sin(S.t * 2 + fond[j][3]); rond(c, fond[j][0], fond[j][1], fond[j][2]); c.fillStyle = PARCH; c.fill(); }
        c.globalAlpha = 1;
        if (etat === 2) {
          ex += vx * dt; ey += vy * dt; S.eclat(ex, ey, 1, 0.4);
          if (dist(ex, ey, cible.x, cible.y) < R + 8) {
            coups++; touchee = S.t; S.eclat(cible.x, cible.y, 8); S.avance(coups / 2);
            if (coups === 2) S.gagner(cible.x, cible.y); else { S.son('tinte'); etat = 3; tEtat = S.t; }
          } else if (ey < -20 || ex < -20 || ex > W + 20) { etat = 3; tEtat = S.t - 0.25; S.son('faux'); }
        }
        if (etat === 3 && S.t - tEtat > 0.45) { if (S.t - touchee < 1) placer(); etat = 0; ex = rx; ey = ry; }
        if (etat === 0) { ex = rx; ey = ry; }
        // Le rond du ciel.
        var bat = 1 + 0.06 * Math.sin(S.t * 5);
        halo(c, cible.x, cible.y, R * 1.6, OR, S.t - touchee < 0.5 ? 0.9 : 0.3);
        rond(c, cible.x, cible.y, R * bat); trait(c, ENCRE, 9); rond(c, cible.x, cible.y, R * bat); trait(c, OR, 4.5);
        rond(c, cible.x, cible.y, R * 0.55 * bat); c.setLineDash([4, 6]); trait(c, 'rgba(255,210,122,0.6)', 2.5); c.setLineDash([]);
        // La fourche, les élastiques et la visée.
        ligne(c, [rx - 26, ry - 6, rx - 18, ry + tirMax * 0.55, rx, ry + tirMax * 0.75, rx, H + 6]); trait(c, ENCRE, 12);
        ligne(c, [rx + 26, ry - 6, rx + 18, ry + tirMax * 0.55, rx, ry + tirMax * 0.75]); trait(c, ENCRE, 12);
        ligne(c, [rx - 26, ry - 6, rx - 18, ry + tirMax * 0.55, rx, ry + tirMax * 0.75, rx, H + 6]); trait(c, '#a8703c', 6);
        ligne(c, [rx + 26, ry - 6, rx + 18, ry + tirMax * 0.55, rx, ry + tirMax * 0.75]); trait(c, '#a8703c', 6);
        if (etat !== 2 && etat !== 3) { ligne(c, [rx - 26, ry - 6, ex, ey, rx + 26, ry - 6]); trait(c, VIVES[0], 3.5); }
        if (etat === 1 && dist(ex, ey, rx, ry) > 18) {
          var dx = rx - ex, dy = ry - ey, d = Math.sqrt(dx * dx + dy * dy);
          var lg = Math.min(520, (ry + 8) / Math.max(0.15, -dy / d));
          ligne(c, [rx, ry, rx + dx / d * lg, ry + dy / d * lg]);
          c.setLineDash([3, 9]); trait(c, 'rgba(255,246,214,0.8)', 3); c.setLineDash([]);
        }
        if (etat !== 3) {
          halo(c, ex, ey, 30, OR, etat === 0 ? 0.4 + 0.25 * Math.sin(S.t * 6) : 0.6);
          etoile(c, ex, ey, 15, 5, etat === 2 ? S.t * 10 : Math.sin(S.t * 2) * 0.2, 0.5); peint(c, OR, 2.5);
        }
        if (etat === 0 && coups === 0) {    // une petite flèche montre qu'il faut tirer vers le bas
          var fy = ry + 26 + ((S.t * 30) % 16);
          ligne(c, [rx - 7, fy, rx, fy + 8, rx + 7, fy]); trait(c, 'rgba(255,246,214,0.75)', 3);
        }
        pastilles(c, 20, H - 16, 2, coups, 18);
      },
      indice: function () {
        if (etat !== 0) return ['a', 80];
        var dx = cible.x - rx, dy = cible.y - ry, d = Math.sqrt(dx * dx + dy * dy);
        return ['g', [[rx, ry], [rx - dx / d * tirMax * 0.8, ry - dy / d * tirMax * 0.8]]];
      }
    };
  };

  // ---------- 14. Cristaux : copier le modèle ----------
  JEUX[14] = function (S) {
    var W = S.W, H = S.H, hm = Math.min(50, H * 0.26), r = Math.min(W / 3 * 0.3, (H - hm) * 0.3, 54), cy = hm + (H - hm) * 0.46, K = [], i;
    var FORMES = [3, 5, 1, 4], TEINTES = [VIVES[0], VIVES[5], VIVES[4], VIVES[2]];
    for (i = 0; i < 3; i++) { var m = Math.floor(S.rnd() * 4); K.push({ x: W * (0.2 + 0.3 * i), but: m, e: (m + 1 + Math.floor(S.rnd() * 3)) % 4, t: -9 }); }
    function bons() { return K.filter(function (k) { return k.e === k.but; }).length; }
    function cristal(c, e, x, y, q, vif) {
      forme(c, FORMES[e], x, y, q); peint(c, TEINTES[e], q > 16 ? 3 : 2.5);
      c.save(); forme(c, FORMES[e], x, y, q); c.clip();
      c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x - q * 1.2, y - q * 1.2, q * 1.2, q * 2.4);
      c.fillStyle = 'rgba(27,18,48,0.14)'; c.fillRect(x - q * 1.2, y + q * 0.25, q * 2.4, q);
      c.restore();
      if (vif) { etoile(c, x - q * 0.35, y - q * 0.35, q * 0.22, 4, 0, 0.35); c.fillStyle = '#fff'; c.fill(); }
    }
    return {
      bas: function (x, y) {
        if (y < hm - 4) return;
        var k = K[borne(Math.floor(x / (W / 3)), 0, 2)];
        if (Math.abs(x - k.x) > Math.max(r + 14, 30)) return;
        k.e = (k.e + 1) % 4; k.t = S.t; S.son(k.e === k.but ? 'tinte' : 'clic');
        S.avance(bons() / 3);
        if (bons() === 3) S.gagner(W / 2, cy);
      },
      dessin: function (c) {
        var j, k, ok;
        // Le modèle, sur un parchemin : chaque cristal est juste au-dessus de celui qu'il faut accorder.
        rect(c, W * 0.06, 4, W * 0.88, hm - 6, 10); peint(c, PARCH, 3);
        for (j = 0; j < 3; j++) {
          k = K[j]; ok = k.e === k.but;
          cristal(c, k.but, k.x, 4 + (hm - 6) / 2, Math.min(13, hm * 0.28), false);
          var q = r * (1 + 0.18 * Math.max(0, 1 - (S.t - k.t) / 0.2));
          ovale(c, k.x, cy + r * 1.35, r * 0.9, r * 0.24); peint(c, PIERRE, 3);
          if (ok) halo(c, k.x, cy, r * 2, TEINTES[k.e], 0.55 + 0.2 * Math.sin(S.t * 6 + j));
          cristal(c, k.e, k.x, cy + Math.sin(S.t * 2 + j * 2) * 3, q, true);
          if (ok) { etoile(c, k.x + r * 0.9, cy - r * 0.95, 8, 5, 0, 0.5); peint(c, OR, 2); }
          else { ligne(c, [k.x, hm + 3, k.x, hm + 9]); trait(c, 'rgba(243,230,196,0.45)', 3); }
        }
      },
      indice: function () { for (var j = 0; j < 3; j++) if (K[j].e !== K[j].but) return ['t', K[j].x, cy]; return ['a', 60]; }
    };
  };

  // ---------- 15. Parchemins : tamponner quand il passe sous le tampon (4 fois) ----------
  JEUX[15] = function (S) {
    var W = S.W, H = S.H, cx = W / 2, pw = borne(W * 0.24, 56, 96), ecart = pw * 1.75, v = Math.max(78, W * 0.33) * (0.92 + S.rnd() * 0.16);
    var th = Math.min(H * 0.44, 110), ty = Math.min(H - 8 - th, Math.max(72, (H - th - 70) / 2 + 68)), phh = th * 0.78, py = ty + th / 2, L = [], i, nb = 0, coup = -9, nPar = Math.ceil((W + pw * 2) / ecart) + 1;
    for (i = 0; i < nPar; i++) L.push({ x: cx + pw * 0.95 + i * ecart, sceau: null });
    function sous() { for (var j = 0; j < L.length; j++) if (L[j].sceau === null && Math.abs(L[j].x - cx) < pw * 0.56) return L[j]; return null; }
    return {
      bas: function () {
        if (S.t - coup < 0.22) return;
        coup = S.t;
        var p = sous();
        if (p) { p.sceau = cx - p.x; nb++; S.avance(nb / 4); S.eclat(cx, py, 4); if (nb === 4) S.gagner(cx, py); else S.son('tinte'); }
        else { S.son('faux'); S.secouer(); }
      },
      dessin: function (c, dt) {
        var j, p, max = -1e9, k, vise = sous(), f = (S.t - coup) / 0.22, bas = f < 1 ? Math.sin(f * Math.PI) : 0;
        for (j = 0; j < L.length; j++) max = Math.max(max, L[j].x);
        // La table qui défile.
        rect(c, -10, ty, W + 20, th, 8); peint(c, '#7a5433', 3);
        for (k = -1; k < W / 34 + 1; k++) { var lx = k * 34 - (S.gagne >= 0 ? 0 : (S.t * v) % 34); c.fillStyle = 'rgba(27,18,48,0.16)'; c.fillRect(lx, ty + 3, 4, th - 6); }
        for (j = 0; j < L.length; j++) {
          p = L[j];
          if (S.gagne < 0) p.x -= v * dt;
          if (p.x < -pw) { p.x = max + ecart; max = p.x; p.sceau = null; }
          rect(c, p.x - pw / 2, py - phh / 2, pw, phh, 5); peint(c, PARCH, 3);
          rect(c, p.x - pw / 2 - 3, py - phh / 2 - 3, pw + 6, 8, 4); peint(c, '#e2cf9c', 2.5);
          c.fillStyle = 'rgba(27,18,48,0.22)';
          for (k = 0; k < 3; k++) { rect(c, p.x - pw * 0.34, py - phh * 0.2 + k * phh * 0.19, pw * (k === 2 ? 0.4 : 0.68), 3.5, 2); c.fill(); }
          if (p.sceau !== null) { rond(c, p.x + p.sceau, py + phh * 0.12, pw * 0.2); peint(c, '#e0483f', 2.5); etoile(c, p.x + p.sceau, py + phh * 0.12, pw * 0.12, 5, 0, 0.5); c.fillStyle = OR; c.fill(); }
        }
        // Repère sous le tampon : il s'allume quand un parchemin est dessous.
        poly(c, [cx - 9, ty - 4, cx + 9, ty - 4, cx, ty + 8]); peint(c, vise ? OR : PIERRE, 2.5);
        if (vise && S.gagne < 0) halo(c, cx, py, pw * 0.9, OR, 0.3 + 0.15 * Math.sin(S.t * 10));
        // Le tampon.
        var sy = Math.max(26, ty - 30) + bas * (py - phh * 0.1 - Math.max(26, ty - 30));
        rect(c, cx - 6, sy - 30, 12, 24, 5); peint(c, '#a8703c', 3);
        rond(c, cx, sy - 32, 10); peint(c, '#c98f3d', 3);
        rect(c, cx - pw * 0.24, sy - 9, pw * 0.48, 12, 5); peint(c, '#e0483f', 3);
        pastilles(c, 14 + 1.5 * 16, 14, 4, nb, 16);
      },
      indice: function () {
        for (var j = 0; j < L.length; j++) if (L[j].sceau === null && Math.abs(L[j].x - cx) < pw * 0.3 && S.t - coup > 0.3) return ['t', cx, H / 2];
        return ['a', 30];
      }
    };
  };

  // ---------- 16. Clef : celle dont la forme correspond à l'ombre ----------
  JEUX[16] = function (S) {
    var W = S.W, H = S.H, t = borne(Math.min(H * 0.17, W * 0.105), 19, 40), hy = Math.max(4, (H - t * 5.9) / 2 - 10) + t * 1.45, ky = Math.min(H - t * 1.12 - 6, hy + t * 3.6), hx = W * 0.27, sx = W * 0.72, K = [], i;
    var bonne = Math.floor(S.rnd() * 4), places = melange([0, 1, 2, 3], S.rnd), ouvert = -1, DENTS = [[2, 1, 2], [1, 2, 0], [0, 2, 2], [2, 0, 1]], METAUX = [OR, '#d6dbe8', '#e09a5a', '#b8d67a'];
    for (i = 0; i < 4; i++) K.push({ k: i, x: W * (places[i] + 0.5) / 4, y: ky, ox: W * (places[i] + 0.5) / 4, oy: ky });
    // Une clef debout : anneau en haut, dents en bas. « ombre » : silhouette sombre seulement.
    function clef(c, k, x, y, q, ombre) {
      var a, j, ep = 0;
      function forme2() { c.fill(); if (ep) c.stroke(); }
      for (a = ombre ? 1 : 0; a < 2; a++) {     // d'abord le contour épais, puis le métal
        ep = a === 0 ? 5 : 0;
        c.fillStyle = ombre ? '#3a2c5e' : a === 0 ? ENCRE : METAUX[k]; c.strokeStyle = ENCRE; c.lineWidth = ep; c.lineJoin = 'round';
        rect(c, x - q * 0.09, y - q * 0.4, q * 0.18, q * 1.4, 2); forme2();
        for (j = 0; j < 3; j++) if (DENTS[k][j]) { rect(c, x, y + q * (0.42 + j * 0.2), q * (0.12 + DENTS[k][j] * 0.15), q * 0.14, 1.5); forme2(); }
        if (k === 0) { rond(c, x, y - q * 0.66, q * 0.36); forme2(); }
        else if (k === 1) { poly(c, [x, y - q * 1.1, x + q * 0.4, y - q * 0.66, x, y - q * 0.22, x - q * 0.4, y - q * 0.66]); forme2(); }
        else if (k === 2) { rond(c, x - q * 0.24, y - q * 0.55, q * 0.22); forme2(); rond(c, x + q * 0.24, y - q * 0.55, q * 0.22); forme2(); rond(c, x, y - q * 0.88, q * 0.22); forme2(); }
        else { rect(c, x - q * 0.36, y - q * 1.0, q * 0.72, q * 0.64, q * 0.12); forme2(); }
      }
      rond(c, x, y - q * 0.67, q * 0.12); c.fillStyle = ombre ? PARCH : NUIT; c.fill();
    }
    var P = porteur(S, K, function (k, x, y) { return Math.abs(x - k.x) < Math.min(30, W / 8) && Math.abs(y - k.y) < t * 1.2 + 8; }, function (k, x, y) {
      if (dist(x, y, sx, hy) > t * 1.5 + 22) return;
      if (k.k === bonne) { k.fixe = true; k.ox = sx; k.oy = hy + t * 0.5; ouvert = S.t; S.gagner(sx, hy); }
      else { S.son('faux'); S.secouer(); }
    });
    S.coche = [W / 2, Math.min(H - 30, hy + t * 2.4)];
    return {
      bas: P.bas, bouge: P.bouge, haut: P.haut,
      dessin: function (c, dt) {
        var j, k, leve = ouvert < 0 ? 0 : rebond((S.t - ouvert) / 0.35) * t * 0.35, lr = t * 1.25;
        P.suivre(dt);
        // L'ombre à retrouver, sur son parchemin.
        rect(c, hx - t * 0.95, hy - t * 1.4, t * 1.9, t * 2.8, 8); peint(c, PARCH, 3);
        clef(c, bonne, hx - t * 0.1, hy + t * 0.05, t * 1.05, true);
        // Flèche vers le cadenas.
        ligne(c, [hx + t * 1.25, hy, sx - lr - 16, hy]); c.setLineDash([3, 8]); trait(c, 'rgba(243,230,196,0.5)', 3); c.setLineDash([]);
        // Le cadenas : son anse se lève quand il s'ouvre.
        c.beginPath(); c.arc(sx, hy - lr * 0.55 - leve, lr * 0.52, Math.PI, 0); c.lineTo(sx + lr * 0.52, hy - leve); c.moveTo(sx - lr * 0.52, hy - lr * 0.55 - leve); c.lineTo(sx - lr * 0.52, hy);
        trait(c, ENCRE, 11); c.beginPath(); c.arc(sx, hy - lr * 0.55 - leve, lr * 0.52, Math.PI, 0); c.lineTo(sx + lr * 0.52, hy - leve); c.moveTo(sx - lr * 0.52, hy - lr * 0.55 - leve); c.lineTo(sx - lr * 0.52, hy); trait(c, '#d6dbe8', 5);
        if (ouvert < 0) halo(c, sx, hy + lr * 0.3, lr * 1.8, OR, 0.2 + 0.12 * Math.sin(S.t * 5));
        rect(c, sx - lr * 0.85, hy - lr * 0.3, lr * 1.7, lr * 1.35, 9); peint(c, VIVES[3], 3.5);
        rect(c, sx - lr * 0.85 + 5, hy - lr * 0.3 + 4, lr * 1.7 - 10, lr * 0.25, 5); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fill();
        rond(c, sx, hy + lr * 0.25, lr * 0.2); c.fillStyle = ENCRE; c.fill(); rect(c, sx - lr * 0.08, hy + lr * 0.3, lr * 0.16, lr * 0.42, 2); c.fill();
        // Les quatre clefs.
        for (j = 0; j < 4; j++) { rond(c, K[j].ox, ky, 4); if (!K[j].fixe) { c.fillStyle = 'rgba(243,230,196,0.12)'; rect(c, K[j].ox - Math.min(26, W / 8 - 3), ky - t * 1.2, Math.min(52, W / 4 - 6), t * 2.3, 10); c.fill(); } }
        for (j = 0; j < 4; j++) {
          k = K[j];
          if (k === P.tenu) continue;
          if (P.choisi === k) halo(c, k.x, k.y, t * 1.8, OR, 0.6);
          clef(c, k.k, k.x, k.y - (P.choisi === k ? 6 : 0), t, false);
        }
        if (P.tenu) clef(c, P.tenu.k, P.tenu.x, P.tenu.y - 6, t * 1.1, false);
      },
      indice: function () { for (var j = 0; j < 4; j++) if (K[j].k === bonne) return ['g', [[K[j].ox, K[j].oy], [sx, hy]]]; }
    };
  };

  // ---------- Ouverture d'un mini-jeu ----------
  function ouvrir(zone, genre, o) {
    o = o || {};
    if (zone._qjsTache) zone._qjsTache.fermer();     // rouvrir dans la même zone ferme l'ancienne tâche
    genre = JEUX[genre | 0] ? genre | 0 : 1;
    var ferme = false, finiFait = false, raf = 0, ptr = -1, t0 = horloge(), dernier = 0, lw = -1, lh = -1, dpr = 1, etape = -1, gagneA = 0, tCoche = 0;
    var plancher = (typeof o.min === 'number' ? o.min : MINS[genre]) + MARGE;
    var racine = document.createElement('div'), aide = document.createElement('div'), toile = document.createElement('canvas');
    var c = toile.getContext('2d'), S = null, jeu = null;
    racine.style.cssText = 'position:absolute;left:0;top:0;right:0;bottom:0;display:flex;flex-direction:column;overflow:hidden;border-radius:14px;background:linear-gradient(#2a1f55,#1a1436);touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;';
    aide.style.cssText = 'flex:none;padding:6px 10px 3px;text-align:center;color:#f3e6c4;font-size:15px;line-height:1.2;font-weight:700;pointer-events:none;';
    toile.style.cssText = 'display:block;flex:none;touch-action:none;outline:none;-webkit-tap-highlight-color:transparent;';
    try { aide.textContent = o.T && o.aide !== false ? o.T('tache.' + genre + '.aide') : ''; } catch (e) { aide.textContent = ''; }
    if (!aide.textContent) aide.style.display = 'none';
    while (zone.firstChild) zone.removeChild(zone.firstChild);
    racine.appendChild(aide); racine.appendChild(toile); zone.appendChild(racine);

    function son(nom) { try { if (o.son) o.son(nom); } catch (e) { /* le son ne bloque jamais le jeu */ } }
    // Monte (ou remonte, si la zone change de taille) le mini-jeu aux dimensions de la zone.
    function monter() {
      lw = zone.clientWidth; lh = zone.clientHeight;
      var W = Math.max(200, lw || 320), H = Math.max(130, (lh || 260) - aide.offsetHeight);
      dpr = Math.min(3, window.devicePixelRatio || 1);
      toile.width = Math.round(W * dpr); toile.height = Math.round(H * dpr);
      toile.style.width = W + 'px'; toile.style.height = H + 'px';
      ptr = -1;
      S = {
        W: W, H: H, u: Math.min(W, H), t: 0, rnd: hasard((o.graine | 0) * 31 + genre * 7919 + 17), appui: false, px: W / 2, py: H / 2,
        gagne: -1, secousse: 0, coche: [W / 2, H / 2], parts: [], son: son,
        avance: function (f) { f = Math.round(borne(f, 0, finiFait ? 1 : 0.99) * 100) / 100; if (f !== etape) { etape = f; try { if (o.etape) o.etape(f); } catch (e) { /* rien */ } } },
        secouer: function () { S.secousse = 0.3; },
        // Petites étoiles qui jaillissent d'un point.
        eclat: function (x, y, n, force) {
          for (var i = 0; i < n; i++) {
            var a = Math.random() * TAU, v = (60 + Math.random() * 150) * (force || 1);
            S.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, v: 0, d: 0.45 + Math.random() * 0.4, r: 3 + Math.random() * 4, c: [OR, '#fff6d6', VIVES[0], VIVES[1]][Math.floor(Math.random() * 4)] });
          }
        },
        gagner: function (x, y) {
          if (S.gagne >= 0) return;
          S.gagne = S.t; gagneA = horloge(); son('tinte'); S.avance(0.99);
          S.eclat(x === undefined ? W / 2 : x, y === undefined ? H / 2 : y, 16, 1.3);
        }
      };
      jeu = JEUX[genre](S);
    }
    function reussite() {
      var i, p, k = S.t - S.gagne, x = S.coche[0], y = S.coche[1], r = Math.min(30, S.u * 0.17);
      if (S.gagne >= 0 && Math.floor(k / 0.3) !== Math.floor((k - 0.02) / 0.3)) S.eclat(x + (Math.random() - 0.5) * S.W * 0.6, y + (Math.random() - 0.5) * S.H * 0.5, 2, 0.6);
      for (i = S.parts.length - 1; i >= 0; i--) {
        p = S.parts[i];
        if (p.v >= p.d) { S.parts.splice(i, 1); continue; }
        c.globalAlpha = 1 - p.v / p.d;
        etoile(c, p.x, p.y, p.r, 4, p.v * 5, 0.4); c.fillStyle = p.c; c.fill();
      }
      c.globalAlpha = 1;
      if (S.gagne < 0) return;
      if (!finiFait) {      // pas encore compté : un anneau doré se remplit là où la coche va apparaître
        var part = borne((horloge() - gagneA) / Math.max(200, t0 + plancher - gagneA), 0, 1), q = r * 0.8 * rebond(k / 0.25);
        rond(c, x, y, q); peint(c, 'rgba(26,20,54,0.82)', 3);
        c.beginPath(); c.arc(x, y, q * 0.72, -Math.PI / 2, -Math.PI / 2 + part * TAU); trait(c, OR, Math.max(4, q * 0.24));
        etoile(c, x, y, q * 0.34, 4, S.t * 4, 0.4); c.fillStyle = '#fff6d6'; c.fill();
        return;
      }
      r *= rebond((S.t - tCoche) / 0.3);
      halo(c, x, y, r * 2.4, OR, 0.5);
      rond(c, x, y, r); peint(c, OR, 3.5);
      ligne(c, [x - r * 0.45, y + r * 0.02, x - r * 0.12, y + r * 0.36, x + r * 0.48, y - r * 0.32]); trait(c, ENCRE, Math.max(4, r * 0.2));
    }
    function image(h) {
      if (ferme) return;
      raf = window.requestAnimationFrame(image);
      var dt = dernier ? borne((h - dernier) / 1000, 0, 0.05) : 0, i, p;
      dernier = h;
      if ((zone.clientWidth !== lw || zone.clientHeight !== lh) && S.gagne < 0 && zone.clientWidth > 0) monter();
      S.t += dt;
      for (i = 0; i < S.parts.length; i++) { p = S.parts[i]; p.v += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, S.W, S.H);
      c.globalAlpha = 1; c.setLineDash([]);
      if (S.secousse > 0) { S.secousse -= dt; c.translate(Math.sin(S.t * 55) * 5 * Math.max(0, S.secousse) / 0.3, 0); }
      jeu.dessin(c, dt);
      c.globalAlpha = 1;
      reussite();
      // « fini » : une seule fois, jamais avant la durée minimale de la tâche.
      if (S.gagne >= 0 && !finiFait && S.t - S.gagne > 0.2 && horloge() - t0 >= plancher) {
        finiFait = true; tCoche = S.t; S.eclat(S.coche[0], S.coche[1], 10, 1.1); S.avance(1);
        try { if (o.fini) o.fini(); } catch (e) { /* rien */ }
      }
    }
    function pos(e) {
      var r = toile.getBoundingClientRect();
      return [(e.clientX - r.left) * S.W / (r.width || S.W), (e.clientY - r.top) * S.H / (r.height || S.H)];
    }
    function bas(e) {
      if (e.cancelable) e.preventDefault();
      if (ferme || ptr !== -1 || S.gagne >= 0 || (e.pointerType === 'mouse' && e.button > 0)) return;
      ptr = e.pointerId;
      try { toile.setPointerCapture(ptr); } catch (x) { /* pointeur déjà parti */ }
      var p = pos(e);
      S.appui = true; S.px = p[0]; S.py = p[1];
      if (jeu.bas) jeu.bas(p[0], p[1]);
    }
    function bouge(e) {
      if (ferme || e.pointerId !== ptr) return;
      if (e.cancelable) e.preventDefault();
      var p = pos(e);
      S.px = p[0]; S.py = p[1];
      if (S.gagne < 0 && jeu.bouge) jeu.bouge(p[0], p[1]);
    }
    function haut(e) {
      if (ferme || e.pointerId !== ptr) return;
      ptr = -1; S.appui = false;
      var p = pos(e);
      if (S.gagne < 0 && jeu.haut) jeu.haut(p[0], p[1]);
    }
    function rien(e) { if (e.cancelable) e.preventDefault(); }
    toile.addEventListener('pointerdown', bas);
    toile.addEventListener('pointermove', bouge);
    toile.addEventListener('pointerup', haut);
    toile.addEventListener('pointercancel', haut);
    toile.addEventListener('lostpointercapture', haut);
    toile.addEventListener('contextmenu', rien);
    toile.addEventListener('touchstart', rien, { passive: false });
    monter();
    raf = window.requestAnimationFrame(image);

    var poignee = {
      fermer: function () {
        if (ferme) return;
        ferme = true;
        if (zone._qjsTache === poignee) zone._qjsTache = null;
        window.cancelAnimationFrame(raf);
        toile.removeEventListener('pointerdown', bas);
        toile.removeEventListener('pointermove', bouge);
        toile.removeEventListener('pointerup', haut);
        toile.removeEventListener('pointercancel', haut);
        toile.removeEventListener('lostpointercapture', haut);
        toile.removeEventListener('contextmenu', rien);
        toile.removeEventListener('touchstart', rien);
        try { if (ptr !== -1) toile.releasePointerCapture(ptr); } catch (e) { /* rien */ }
        if (racine.parentNode) racine.parentNode.removeChild(racine);
        toile.width = toile.height = 1;
      },
      _indice: function () { return ferme || S.gagne >= 0 ? ['a', 60] : jeu.indice(); }
    };
    zone._qjsTache = poignee;
    return poignee;
  }

  QJS.taches = { ouvrir: ouvrir };
})();
