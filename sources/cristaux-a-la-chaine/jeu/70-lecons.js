/*
 * 70-lecons (Cristaux à la Chaîne) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Une galerie de la mine : deux voies en tranchée où descendent les wagonnets, des cristaux géants qui
 * brillent dans les parois ; mon mineur porte un anneau blanc, sa lampe frontale éclaire devant lui.
 *  prendre : je me place au bord de la voie ; chaque wagonnet qui passe me donne son cristal.
 *  gros    : deux wagonnets arrivent ensemble ; je laisse le petit cristal et je prends le gros (trois points).
 *  roche   : une roche noire crépite dans un wagonnet ; je m'écarte, le rouge la prend et reste étourdi.
 *  charge  : le rouge attend un gros cristal ; je le bouscule d'un coup d'épaule et je prends le cristal.
 *  equipe  : mon coéquipier attend un gros cristal ; j'écarte le rouge qui fonce sur lui.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, PI = Math.PI;
  var BLEU = 0, ROUGE = 1, ORANGE = 5;
  var VOIE = 1.5, DEMI_T = 0.43, PAROI = 3.7, VITESSE = 1.6, Y0 = -5.2;
  var PIEGE = 4;

  // coureurs : { c, moi, cles: [[t, x, y]], charges: [[t0, t1]], culbutes: [[t0, t1]], etourdi: [[t0, t1]] } ;
  // wagons : { x (voie), t0 (départ en haut), o (1 à 3 : taille du cristal ; 4 : roche piège), pris, par } ;
  // evts : [t, 'choc', x, y].
  var SCRIPTS = {
    prendre: {
      duree: 6.4,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0.1, 2.6], [1.4, 0.85, -1.7], [1.9, 0.85, -1.95], [2.8, 0.8, -1.6], [3.4, 0.85, -1.95], [4.4, 0.8, -1.7], [4.9, 0.85, -1.95], [6.4, 0.4, 0.4]] },
        { c: ROUGE, cles: [[0, -0.5, 2.8], [2.1, -0.85, -1.8], [2.6, -0.85, -1.95], [6.4, -0.7, -1.3]] },
      ],
      wagons: [
        { x: VOIE, t0: 0, o: 1, pris: 1.9, par: 0 }, { x: VOIE, t0: 1.5, o: 1, pris: 3.4, par: 0 }, { x: VOIE, t0: 3.0, o: 2, pris: 4.9, par: 0 },
        { x: -VOIE, t0: 0.7, o: 1, pris: 2.6, par: 1 }, { x: -VOIE, t0: 2.4, o: 1 },
      ],
      evts: [],
    },
    gros: {
      duree: 6.6,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 1.4], [1.6, 0.85, -1.2], [2.6, 0.85, -1.35], [4.2, 0.85, -1.3], [5.0, 0.85, -1.5], [6.6, 0.3, 0.2]] },
        { c: ROUGE, cles: [[0, -0.3, 1.8], [1.8, -0.85, -1.5], [2.4, -0.85, -1.65], [6.6, -1.0, 0.4]] },
      ],
      wagons: [
        { x: -VOIE, t0: 0.3, o: 1, pris: 2.4, par: 1 }, { x: VOIE, t0: 0.3, o: 3, pris: 2.6, par: 0 },
        { x: VOIE, t0: 2.8, o: 3, pris: 5.0, par: 0 }, { x: -VOIE, t0: 2.4, o: 1 },
      ],
      evts: [],
    },
    roche: {
      duree: 7.0,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0.85, -1.5], [1.2, 0.85, -1.5], [1.7, -0.05, -1.3], [2.6, -0.05, -1.2], [3.3, 0.85, -0.85], [3.6, 0.85, -0.84], [5.0, 0.8, -0.2], [7.0, 0.4, 1.0]] },
        { c: ROUGE, cles: [[0, -0.85, -1.6], [2.4, -0.85, -1.8], [7.0, -0.85, -1.4]], etourdi: [[2.4, 4.3]] },
      ],
      wagons: [
        { x: VOIE, t0: 0, o: PIEGE }, { x: VOIE, t0: 1.0, o: 3, pris: 3.6, par: 0 },
        { x: -VOIE, t0: 0.4, o: PIEGE, pris: 2.4, par: 1 }, { x: -VOIE, t0: 1.8, o: 2 },
      ],
      evts: [],
    },
    charge: {
      duree: 6.6,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0.0, -3.2], [1.0, 0.8, -2.7], [1.4, 0.85, -2.4], [1.8, 0.85, -1.55], [2.0, 0.85, -1.4], [3.0, 0.85, -1.3], [6.6, 0.2, 0.6]], charges: [[1.4, 1.8]] },
        { c: ROUGE, cles: [[0, 0.6, 0.4], [1.2, 0.85, -1.2], [1.8, 0.85, -1.25], [2.6, 0.9, 0.35], [2.8, 0.9, 0.4], [6.6, 0.2, 1.8]], culbutes: [[1.8, 2.8]] },
      ],
      wagons: [
        { x: VOIE, t0: 0.9, o: 3, pris: 3.1, par: 0 }, { x: -VOIE, t0: 0.2, o: 1 }, { x: -VOIE, t0: 2.6, o: 2 },
      ],
      evts: [[1.8, 'choc', 0.85, -1.3]],
    },
    equipe: {
      duree: 7.0,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -0.4, 1.6], [2.0, -0.2, 0.0], [2.4, 0.0, -1.0], [2.6, 0.0, -1.05], [7.0, -0.6, -0.4]], charges: [[2.0, 2.4]] },
        { c: ROUGE, cles: [[0, -1.0, -3.0], [1.8, -0.4, -2.0], [2.4, 0.0, -1.4], [3.2, -0.3, -2.8], [3.5, -0.3, -2.9], [7.0, -0.8, -2.2]], culbutes: [[2.4, 3.4]] },
        { c: BLEU, cles: [[0, 0.85, -0.9], [3.0, 0.85, -0.95], [7.0, 0.8, -0.7]] },
        { c: ORANGE, cles: [[0, -0.85, 2.6], [3.0, -0.85, 0.6], [7.0, -0.85, -0.6]] },
      ],
      wagons: [
        { x: VOIE, t0: 0.7, o: 3, pris: 3.2, par: 2 }, { x: -VOIE, t0: 1.2, o: 2, pris: 5.8, par: 3 }, { x: VOIE, t0: 3.4, o: 1 },
      ],
      evts: [[2.4, 'choc', 0.0, -1.3]],
    },
  };

  function lecon(n) {
    if (n === 1) return 'prendre';
    if (n === 2) return 'gros';
    if (n === 3) return 'roche';
    if (n === 5) return 'charge';
    if (n === 6) return 'equipe';               // le niveau qui présente le coéquipier
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return ['charge', 'roche', 'gros'][n % 3];
  }

  // Position à l'instant t (en douceur entre deux clés).
  function position(cles, t) {
    if (t <= cles[0][0]) return [cles[0][1], cles[0][2]];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) { var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]); f = f * f * (3 - 2 * f); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    }
    var z = cles[cles.length - 1];
    return [z[1], z[2]];
  }
  function dans(l, t) { if (!l) return -1; for (var i = 0; i < l.length; i++) if (t >= l[i][0] && t < l[i][1]) return (t - l[i][0]) / (l[i][1] - l[i][0]); return -1; }
  // Cap d'un mineur (vers où il va ; s'il s'arrête, vers où il allait ; au départ, vers le haut).
  function cap(cles, t) {
    var q = position(cles, t), d = position(cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    return Math.abs(dx) + Math.abs(dy) < 0.002 ? -PI / 2 : Math.atan2(dy, dx);
  }

  function rgbDe(h) { return ((h >> 16) & 255) + ',' + ((h >> 8) & 255) + ',' + (h & 255); }
  function css(h, a) { return 'rgba(' + rgbDe(h) + ',' + (a === undefined ? 1 : a) + ')'; }
  function halo(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  // Une pointe de cristal vue d'en haut : un losange clair au cœur blanc.
  function pointe(ctx, x, y, r, a, couleur) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = couleur; ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.55, 0); ctx.lineTo(0, r * 0.7); ctx.lineTo(-r * 0.55, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath();
    ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.18, 0); ctx.lineTo(0, r * 0.2); ctx.lineTo(-r * 0.18, -r * 0.1); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // Cristal de taille 1 à 3 : une, trois ou cinq pointes, de plus en plus grandes, et son halo.
  var AMAS = [null, [[0, 0, 1, 0]], [[0, -0.1, 1, 0], [-0.32, 0.12, 0.75, -0.5], [0.32, 0.12, 0.75, 0.5]],
    [[0, -0.15, 1.15, 0], [-0.4, 0.05, 0.85, -0.55], [0.4, 0.05, 0.85, 0.55], [-0.2, 0.32, 0.7, -0.25], [0.22, 0.32, 0.7, 0.3]]];
  function cristal(ctx, s, x, y, taille, t, echelle) {
    var h = F.decor.COULEURS_CRISTAL[taille], r = s * [0, 0.16, 0.2, 0.26][taille] * (echelle || 1);
    halo(ctx, x, y, r * 3.2, rgbDe(h), 0.45 + 0.1 * Math.sin(t * 4));
    AMAS[taille].forEach(function (p) { pointe(ctx, x + p[0] * r * 1.4, y + p[1] * r * 1.4, r * p[2], p[3], css(h)); });
  }
  function roche(ctx, s, x, y, t) {
    var r = s * 0.22;
    halo(ctx, x, y, r * 2.8, '255,58,34', 0.3 + 0.2 * (Math.sin(t * 23) > 0 ? 1 : 0));
    ctx.fillStyle = '#1a1418'; ctx.beginPath();
    for (var k = 0; k < 9; k++) { var a = k * PI * 2 / 9, rr = r * (0.82 + 0.18 * Math.sin(k * 3.7)); ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,74,30,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - r * 0.5, y - r * 0.2); ctx.lineTo(x, y + r * 0.1); ctx.lineTo(x + r * 0.4, y - r * 0.3); ctx.stroke();
    etincelles(ctx, s, x, y, t, 5);
  }
  function etincelles(ctx, s, x, y, t, n) {
    for (var k = 0; k < n; k++) {
      var a = t * 9 + k * 2.4, d = s * (0.25 + ((t * 3 + k * 0.37) % 1) * 0.35);
      if (Math.sin(t * 31 + k * 5) < -0.2) continue;
      ctx.fillStyle = k & 1 ? '#ff3a22' : '#ffa070';
      ctx.fillRect(x + Math.cos(a) * d - 1.5, y + Math.sin(a) * d - 1.5, 3, 3);
    }
  }
  function wagon(ctx, s, x, y) {
    var l = s * 0.62, h = s * 0.86;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - l / 2 + 3, y - h / 2 + 4, l, h);
    ctx.fillStyle = '#6e4426'; ctx.fillRect(x - l / 2, y - h / 2, l, h);
    ctx.fillStyle = '#3a302a'; ctx.fillRect(x - l / 2 + s * 0.06, y - h / 2 + s * 0.06, l - s * 0.12, h - s * 0.12);
    ctx.strokeStyle = '#4a4f5c'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.strokeRect(x - l / 2, y - h / 2, l, h);
    ctx.beginPath(); ctx.moveTo(x - l / 2, y - h * 0.2); ctx.lineTo(x + l / 2, y - h * 0.2); ctx.moveTo(x - l / 2, y + h * 0.2); ctx.lineTo(x + l / 2, y + h * 0.2); ctx.stroke();
  }

  function mineur(ctx, s, X, Y, p, t) {
    var q = position(p.cles, t), a = cap(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3;
    var ch = dans(p.charges, t), cu = dans(p.culbutes, t), et = dans(p.etourdi, t);
    // Lampe frontale : un cône de lumière chaude devant lui.
    if (cu < 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      var g = ctx.createLinearGradient(r * 0.5, 0, r * 4.2, 0);
      g.addColorStop(0, 'rgba(255,230,180,' + (et >= 0 ? 0.1 : 0.32) + ')'); g.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(r * 0.5, 0); ctx.lineTo(r * 4.2, -r * 1.6); ctx.lineTo(r * 4.2, r * 1.6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + s * 0.05, y + s * 0.07, r * 1.05, r * 0.9, 0, 0, PI * 2); ctx.fill();
    var col = F.COULEURS[p.c];
    halo(ctx, x, y, r * (ch >= 0 ? 3.2 : 2.0), rgbDe(col), ch >= 0 ? 0.55 : 0.25);
    if (ch >= 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = css(col, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    var tremble = et >= 0 ? Math.sin(t * 40) * 0.15 : 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + tremble + (cu >= 0 ? cu * PI * 2 : 0));
    var sc = cu >= 0 ? 1 + Math.sin(cu * PI) * 0.25 : 1;
    ctx.scale(sc, sc);
    // Épaules et combinaison, sac au dos, bretelles de l'équipe, casque à la couleur de l'équipe.
    var l = ch >= 0 ? 1.15 : 1;
    ctx.fillStyle = '#5b6478'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r * 1.05 * l, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#4a3426'; ctx.beginPath(); ctx.ellipse(-r * 0.55, 0, r * 0.3, r * 0.55, 0, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = css(col); ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.45); ctx.lineTo(r * 0.3, -r * 0.45); ctx.moveTo(-r * 0.4, r * 0.45); ctx.lineTo(r * 0.3, r * 0.45); ctx.stroke();
    ctx.fillStyle = css(col); ctx.beginPath(); ctx.arc(r * 0.08, 0, r * 0.52, 0, PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(-r * 0.05, -r * 0.15, r * 0.22, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6e0'; ctx.beginPath(); ctx.arc(r * 0.55, 0, r * 0.13, 0, PI * 2); ctx.fill();
    ctx.restore();
    if (cu >= 0) for (var e = 0; e < 3; e++) { var an = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.4, y + Math.sin(an) * r * 1.4, r * 0.3, '#eaf6ff'); }
    if (et >= 0) etincelles(ctx, s, x, y - r * 0.2, t, 7);
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6 + Math.sin(t * 5) * 2, 0, PI * 2); ctx.stroke(); }
    return { x: x, y: y };
  }

  // Décor fixe de la galerie (parois, cristaux géants, lampes, voies), dessiné une fois par taille.
  var fond = { cv: null, l: 0, h: 0 };
  function decor(W, H, s, X, Y) {
    if (fond.cv && fond.l === W && fond.h === H) return fond.cv;
    var cv = fond.cv || document.createElement('canvas'), ctx;
    cv.width = W; cv.height = H; ctx = cv.getContext('2d');
    fond.cv = cv; fond.l = W; fond.h = H;
    // Sol de terre battue, gravier.
    ctx.fillStyle = '#2b2128'; ctx.fillRect(0, 0, W, H);
    for (var g = 0; g < 160; g++) {
      var gx = (Math.sin(g * 12.9) * 0.5 + 0.5) * W, gy = (Math.cos(g * 7.3 + g) * 0.5 + 0.5) * H;
      ctx.fillStyle = g % 3 ? 'rgba(90,70,70,0.35)' : 'rgba(20,14,18,0.5)'; ctx.fillRect(gx, gy, 2 + (g % 2), 2);
    }
    // Parois de roche des deux côtés, cristaux géants et lampes.
    [-1, 1].forEach(function (c) {
      var x0 = c < 0 ? 0 : X(PAROI), x1 = c < 0 ? X(-PAROI) : W;
      ctx.fillStyle = '#16101a'; ctx.fillRect(x0, 0, x1 - x0, H);
      ctx.fillStyle = '#231a26';
      for (var b = 0; b < 9; b++) { var by = (b / 8) * H; ctx.beginPath(); ctx.ellipse(c < 0 ? x1 - s * 0.1 : x0 + s * 0.1, by, s * 0.4, s * 0.55, 0, 0, PI * 2); ctx.fill(); }
      var teintes = [0x46e8ff, 0xc06bff, 0x3dff8e];
      for (var k = 0; k < 4; k++) {
        var cy = Y(-3.4 + k * 2.3 + (c > 0 ? 1.1 : 0)), cx = c < 0 ? x1 - s * 0.25 : x0 + s * 0.25, h = teintes[(k + (c > 0 ? 1 : 0)) % 3];
        halo(ctx, cx, cy, s * 1.3, rgbDe(h), 0.35);
        for (var p = 0; p < 4; p++) pointe(ctx, cx + c * -s * 0.12 * p, cy + (p - 1.5) * s * 0.22, s * (0.42 - p * 0.06), c * (0.6 + p * 0.25), css(h, 0.95));
      }
      for (k = 0; k < 3; k++) { var ly = Y(-2.4 + k * 2.6 + (c > 0 ? 0.4 : 0)), lx = c < 0 ? x1 + s * 0.12 : x0 - s * 0.12; halo(ctx, lx, ly, s * 0.9, '255,190,120', 0.32); ctx.fillStyle = '#fff1d0'; ctx.beginPath(); ctx.arc(lx, ly, s * 0.07, 0, PI * 2); ctx.fill(); }
    });
    // Voies en tranchée : fond sombre, traverses, deux rails.
    [-VOIE, VOIE].forEach(function (v) {
      var x0 = X(v - DEMI_T), x1 = X(v + DEMI_T);
      ctx.fillStyle = '#0d0a0f'; ctx.fillRect(x0, 0, x1 - x0, H);
      ctx.fillStyle = '#5a3a22';
      for (var ty = -6; ty < 6; ty += 0.3) ctx.fillRect(X(v - 0.32), Y(ty), (0.64) * s, Math.max(2, s * 0.06));
      ctx.strokeStyle = '#8a8f9c'; ctx.lineWidth = Math.max(1.5, s * 0.035);
      ctx.beginPath(); ctx.moveTo(X(v - 0.24), 0); ctx.lineTo(X(v - 0.24), H); ctx.moveTo(X(v + 0.24), 0); ctx.lineTo(X(v + 0.24), H); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,90,60,0.8)'; ctx.lineWidth = Math.max(2, s * 0.05);
      ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, H); ctx.moveTo(x1, 0); ctx.lineTo(x1, H); ctx.stroke();
    });
    return cv;
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.6, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    ctx.drawImage(decor(W, H, s, X, Y), 0, 0);
    // Wagonnets et leur contenu (tant qu'on ne l'a pas pris).
    sc.wagons.forEach(function (w) {
      var y = Y0 + (t - w.t0) * VITESSE;
      if (t < w.t0 || y > 5.6) return;
      wagon(ctx, s, X(w.x), Y(y));
      if (w.pris !== undefined && t >= w.pris) return;
      if (w.o === PIEGE) roche(ctx, s, X(w.x), Y(y), t); else cristal(ctx, s, X(w.x), Y(y), w.o, t);
    });
    var places = sc.coureurs.map(function (p) { return mineur(ctx, s, X, Y, p, t); });
    // Ce qui est pris : le cristal vole jusqu'au mineur, puis des éclats montent de lui ; la roche éclate.
    sc.wagons.forEach(function (w) {
      if (w.pris === undefined || t < w.pris || t > w.pris + 1.2) return;
      var u = t - w.pris, wy = Y0 + (w.pris - w.t0) * VITESSE, m = places[w.par], x0 = X(w.x), y0 = Y(wy);
      if (w.o === PIEGE) {
        var f = u / 1.2;
        ctx.strokeStyle = 'rgba(255,74,30,' + (1 - f).toFixed(2) + ')'; ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var an = a * PI / 4 + 0.3, r0 = s * (0.2 + f * 0.6), r1 = r0 + s * 0.3; ctx.beginPath(); ctx.moveTo(x0 + Math.cos(an) * r0, y0 + Math.sin(an) * r0); ctx.lineTo(x0 + Math.cos(an) * r1, y0 + Math.sin(an) * r1); ctx.stroke(); }
        return;
      }
      if (u < 0.35) { var ff = u / 0.35; ff = ff * ff * (3 - 2 * ff); cristal(ctx, s, x0 + (m.x - x0) * ff, y0 + (m.y - y0) * ff - Math.sin(ff * PI) * s * 0.6, w.o, t, 1 - ff * 0.3); return; }
      var v = (u - 0.35) / 0.85, h = F.decor.COULEURS_CRISTAL[w.o];
      for (var k = 0; k < O.VALEUR[w.o]; k++) pointe(ctx, m.x + (k - (O.VALEUR[w.o] - 1) / 2) * s * 0.26, m.y - s * (0.6 + v * 0.8), s * 0.14, 0, css(h, 1 - v));
    });
    // Chocs : traits blancs.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 0.9) return;
      var u = (t - ev[0]) / 0.9, x = X(ev[2]), y = Y(ev[3]);
      ctx.strokeStyle = 'rgba(234,246,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
      for (var a = 0; a < 8; a++) { var an = a * PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * 0.35; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0); ctx.lineTo(x + Math.cos(an) * r1, y + Math.sin(an) * r1); ctx.stroke(); }
    });
    // Poussière qui flotte dans la lumière.
    for (var p = 0; p < 26; p++) {
      var px = ((p * 97.3 + t * 9) % (W + 20)) - 10, py = ((p * 53.7 - t * 6 + 400) % (H + 20)) - 10;
      ctx.fillStyle = 'rgba(255,230,200,' + (0.12 + 0.1 * Math.sin(t * 2 + p)).toFixed(2) + ')'; ctx.fillRect(px, py, 2, 2);
    }
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = SCRIPTS[lecon(n)], ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
      function image() {
        if (fini) return;
        dessiner(ctx, cv, sc, ((performance.now() - t0) / 1000) % sc.duree);
        id = requestAnimationFrame(image);
      }
      image();
      return { arreter: function () { fini = true; cancelAnimationFrame(id); } };
    },
  };
})();
