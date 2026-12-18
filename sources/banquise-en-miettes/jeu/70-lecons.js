/*
 * 70-lecons (Banquise en Miettes) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus,
 * sans texte). Une banquise ronde de glaçons sur la mer, la rive de neige tout autour ; mon pingouin porte
 * un anneau blanc.
 *  saut   : une rangée de glaçons se fissure et coule ; je saute par-dessus l'eau ; elle regèle ensuite.
 *  glisse : je file sur le ventre et pousse un pingouin rouge à l'eau ; il nage jusqu'à la rive.
 *  equipe : un rouge coule avec son glaçon, je pousse l'autre : mon coéquipier et moi tenons ensemble.
 *  fonte  : la grande fonte mange la banquise par le bord ; il faut rester au milieu.
 *  poisson : un poisson doré saute sur un glaçon ; j'y arrive avant le pingouin rouge.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3, OR = 8;
  var RAYON_MER = 4.3;

  // Glaçons de la leçon : x² + y² ≤ 10 (une banquise ronde de 7 × 7).
  var GLACONS = [];
  for (var gy = -3; gy <= 3; gy++) for (var gx = -3; gx <= 3; gx++) if (gx * gx + gy * gy <= 10) GLACONS.push([gx, gy]);

  // glacons : [x, y, début de la fissure, coulée, regel (null : jamais)] ; fonte : [[r² minimal, fissure,
  // coulée]…] ; pingouins : { c, moi, cles: [[t, x, y]], sauts: [[t0, t1]], glisses: [[t0, t1]],
  // etourdi: [t0, t1], plouf: t } ; evts : [t, 'etoile', x, y] ; poissons : [x, y, apparition, pris].
  var SCRIPTS = {
    saut: {
      duree: 6.6,
      glacons: [[-3, 0, 0.4, 1.4, 5.0], [-2, 0, 0.4, 1.4, 5.0], [-1, 0, 0.4, 1.4, 5.0], [0, 0, 0.4, 1.4, 5.0], [1, 0, 0.4, 1.4, 5.0], [2, 0, 0.4, 1.4, 5.0], [3, 0, 0.4, 1.4, 5.0]],
      pingouins: [
        { c: BLEU, moi: true, cles: [[0, -0.2, 2.4], [0.9, 0, 1.2], [2.0, 0, 1.15], [2.7, 0, -1.1], [3.6, -0.6, -1.6], [6.6, -0.6, -1.6]], sauts: [[2.0, 2.7]] },
        { c: ROUGE, cles: [[0, 1.6, -1.9], [1.8, 1.4, -1.2], [4.0, 0.8, -2.2], [6.6, 0.8, -2.2]] },
      ],
      evts: [[2.7, 'etoile', 0, -1.1]],
    },
    glisse: {
      duree: 6.4,
      glacons: [],
      pingouins: [
        { c: BLEU, moi: true, cles: [[0, -2.2, 1.0], [1.0, -1.6, 0.4], [1.3, -1.6, 0.35], [1.9, 1.5, 0.05], [2.4, 1.9, 0.05], [4.4, 0.6, 0.6], [6.4, 0.6, 0.6]], glisses: [[1.3, 2.3]] },
        { c: ROUGE, cles: [[0, 2.5, 0.2], [1.9, 2.45, 0.1], [2.6, 3.9, 0], [3.8, 4.7, 0.6], [6.4, 4.7, 0.6]], etourdi: [1.9, 2.5], plouf: 2.5 },
        { c: JAUNE, cles: [[0, -0.6, -2.3], [3.0, 0.4, -1.6], [6.4, -0.3, -2.0]] },
      ],
      evts: [[2.5, 'etoile', 3.8, 0]],
    },
    equipe: {
      duree: 7.0,
      glacons: [[1, -2, 0.5, 1.5, null], [2, -2, 0.5, 1.5, null], [1, -3, 0.5, 1.5, null]],
      pingouins: [
        { c: BLEU, moi: true, cles: [[0, -1.0, 1.4], [2.5, -1.0, 1.0], [3.1, -1.0, -0.9], [3.5, -1.0, -1.1], [7.0, -0.6, -0.6]], glisses: [[2.5, 3.3]] },
        { c: BLEU, cles: [[0, 1.0, 1.4], [2.0, 1.2, 0.6], [7.0, 0.6, 0.2]] },
        { c: ROUGE, cles: [[0, -1.0, -1.7], [3.1, -1.05, -1.75], [3.7, -1.1, -3.8], [5.0, -1.4, -4.6], [7.0, -1.4, -4.6]], etourdi: [3.1, 3.6], plouf: 3.6 },
        { c: ROUGE, cles: [[0, 1.4, -2.1], [1.5, 1.4, -2.1], [3.0, 1.9, -4.5], [7.0, 1.9, -4.5]], plouf: 1.5 },
      ],
      evts: [[3.6, 'etoile', -1.1, -3.8], [4.6, 'etoile', -0.8, -0.6], [4.6, 'etoile', 0.8, 0.2]],
    },
    fonte: {
      duree: 7.2,
      glacons: [],
      fonte: [[8, 1.0, 1.8], [4, 2.6, 3.4], [2, 4.2, 5.0]],
      pingouins: [
        { c: BLEU, moi: true, cles: [[0, 0, 2.6], [1.2, 0, 1.8], [3.0, 0, 0.5], [7.2, 0, 0.4]] },
        { c: ROUGE, cles: [[0, 2.5, 0], [1.2, 1.75, 0], [3.4, 1.75, 0], [5.0, 4.5, 0.6], [7.2, 4.5, 0.6]], plouf: 3.4 },
        { c: VERT, cles: [[0, -2.0, -1.5], [1.6, -1.0, -1.0], [4.4, -0.6, -0.2], [7.2, -0.6, -0.2]] },
        { c: JAUNE, cles: [[0, 1.6, -2.3], [1.8, 1.7, -2.2], [3.0, 3.1, -3.7], [7.2, 3.1, -3.7]], plouf: 1.8 },
      ],
      evts: [[5.6, 'etoile', 0, 0.4]],
    },
    poisson: {
      duree: 6.4,
      glacons: [],
      poissons: [[1, -1, 0.8, 3.0]],
      pingouins: [
        { c: BLEU, moi: true, cles: [[0, -2.0, 1.6], [0.9, -2.0, 1.6], [3.0, 1, -1], [4.4, 0.3, -0.3], [6.4, 0.3, -0.3]] },
        { c: ROUGE, cles: [[0, 2.5, 1.9], [1.3, 2.5, 1.9], [3.2, 1.6, -0.2], [4.6, 2.0, 0.8], [6.4, 2.0, 0.8]] },
        { c: JAUNE, cles: [[0, -0.8, -2.4], [3.0, -1.2, -2.0], [6.4, -1.0, -2.3]] },
      ],
      evts: [[3.0, 'etoile', 1, -1]],
    },
  };

  function lecon(n) {
    if (n <= 2) return 'saut';
    if (n === 3) return 'glisse';
    if (n === 4) return 'poisson';          // le niveau où arrivent les poissons dorés
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return ['glisse', 'fonte', 'saut'][n % 3];
  }

  // Position d'un pingouin à l'instant t (en douceur entre deux clés).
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

  var VIF = [];
  function css(i, a) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push([(h >> 16) & 255, (h >> 8) & 255, h & 255]); });
    var c = i === OR ? [255, 207, 58] : VIF[i];
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
  }
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function rondArrondi(ctx, x, y, l, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + l - r, y); ctx.quadraticCurveTo(x + l, y, x + l, y + r);
    ctx.lineTo(x + l, y + h - r); ctx.quadraticCurveTo(x + l, y + h, x + l - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  // État d'un glaçon : 0 solide, 1 fissuré (f : de 0 à 1), 2 eau, 3 regel (f : de 0 à 1).
  function etatGlacon(sc, x, y, t) {
    var i, g;
    for (i = 0; i < sc.glacons.length; i++) {
      g = sc.glacons[i];
      if (g[0] !== x || g[1] !== y) continue;
      if (t < g[2]) return [0, 0];
      if (t < g[3]) return [1, (t - g[2]) / (g[3] - g[2])];
      if (g[4] === null || t < g[4]) return [2, t - g[3]];
      if (t < g[4] + 0.6) return [3, (t - g[4]) / 0.6];
      return [0, 0];
    }
    if (sc.fonte) for (i = 0; i < sc.fonte.length; i++) {
      g = sc.fonte[i];
      if (x * x + y * y < g[0]) continue;
      if (t < g[1]) return [0, 0];
      if (t < g[2]) return [1, (t - g[1]) / (g[2] - g[1])];
      return [2, t - g[2]];
    }
    return [0, 0];
  }

  function pingouin(ctx, s, X, Y, p, t, sc) {
    var q = position(p.cles, t), dir = position(p.cles, t + 0.08), dx = dir[0] - q[0], dy = dir[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(p.cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    var cap = Math.abs(dx) + Math.abs(dy) < 0.002 ? Math.PI / 2 : Math.atan2(dy, dx);
    var tombe = p.plouf !== undefined && t >= p.plouf, saut = dans(p.sauts, t), gl = dans(p.glisses, t), et = dans(p.etourdi ? [p.etourdi] : null, t);
    var x = X(q[0]), y = Y(q[1]), r = s * 0.3, h = saut >= 0 ? Math.sin(saut * Math.PI) : 0;
    if (tombe) {
      // À l'eau : seule la tête dépasse, il nage vers la rive.
      var u = t - p.plouf;
      if (u < 0.9) {
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u / 0.9).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(X(sc.ploufX(p)), Y(sc.ploufY(p)), s * (0.2 + u * 0.8), 0, Math.PI * 2); ctx.stroke();
        for (var k = 0; k < 6; k++) { var a = k * 1.05 + 0.3; ctx.fillStyle = 'rgba(230,248,255,' + (1 - u / 0.9).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(X(sc.ploufX(p)) + Math.cos(a) * s * (0.2 + u * 0.9), Y(sc.ploufY(p)) + Math.sin(a) * s * (0.2 + u * 0.9) - Math.sin(u * 3.4) * s * 0.4, s * 0.05, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.fillStyle = '#1d2433'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = css(p.c); ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * (0.8 + 0.15 * Math.sin(t * 6)), 0, Math.PI * 2); ctx.stroke();
      return;
    }
    // Ombre (le saut la décale et la rapetisse).
    ctx.fillStyle = 'rgba(10,40,70,0.28)';
    ctx.beginPath(); ctx.ellipse(x + s * 0.06, y + s * 0.08, r * (1 - h * 0.3), r * 0.8 * (1 - h * 0.3), 0, 0, Math.PI * 2); ctx.fill();
    y -= h * s * 0.55;
    var gros = 1 + h * 0.25;
    ctx.save(); ctx.translate(x, y); ctx.rotate(cap + (et >= 0 ? t * 14 : 0));
    // Glissade : à plat ventre, allongé, avec des traits de vitesse.
    var lx = gl >= 0 ? 1.45 : 1, ly = gl >= 0 ? 0.72 : 1;
    if (gl >= 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.6, j * r * 0.45); ctx.lineTo(-r * (2.4 + Math.abs(j) * 0.3), j * r * 0.45); ctx.stroke(); }
    }
    ctx.fillStyle = '#1d2433'; ctx.beginPath(); ctx.ellipse(0, 0, r * lx * gros, r * ly * gros, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7fbff'; ctx.beginPath(); ctx.ellipse(r * 0.12 * lx, 0, r * 0.62 * lx * gros, r * 0.6 * ly * gros, 0, 0, Math.PI * 2); ctx.fill();
    // Écharpe de l'équipe.
    ctx.strokeStyle = css(p.c); ctx.lineWidth = Math.max(3, s * 0.07);
    ctx.beginPath(); ctx.ellipse(0, 0, r * lx * gros * 0.98, r * ly * gros * 0.98, 0, -0.9, 0.9); ctx.stroke();
    // Bec.
    ctx.fillStyle = '#ffa63a'; ctx.beginPath();
    ctx.moveTo(r * lx * gros + r * 0.42, 0); ctx.lineTo(r * lx * gros - r * 0.05, -r * 0.2); ctx.lineTo(r * lx * gros - r * 0.05, r * 0.2); ctx.closePath(); ctx.fill();
    // Ailes ouvertes en l'air.
    if (h > 0.05) {
      ctx.fillStyle = '#1d2433';
      ctx.beginPath(); ctx.ellipse(-r * 0.1, -r * (1 + h * 0.4), r * 0.22, r * 0.5, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(-r * 0.1, r * (1 + h * 0.4), r * 0.22, r * 0.5, -0.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (et >= 0) for (var e = 0; e < 3; e++) { var an = t * 5 + e * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.3, y + Math.sin(an) * r * 1.3, r * 0.3, '#fff6c8'); }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.55 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.9, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Rive de neige, puis la mer.
    ctx.fillStyle = '#eaf4fb'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#d4e6f3';
    for (var b = 0; b < 14; b++) { var ab = b / 14 * Math.PI * 2; ctx.beginPath(); ctx.arc(X(Math.cos(ab) * 4.75), Y(Math.sin(ab) * 4.75), s * 0.35, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#145f8f'; ctx.beginPath(); ctx.arc(cx, cy, RAYON_MER * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(160,220,255,0.22)'; ctx.lineWidth = 2;
    for (var o = 0; o < 9; o++) {
      var ox = Math.sin(o * 2.3) * 3, oy = Math.cos(o * 1.7) * 3, dec = Math.sin(t * 1.4 + o) * s * 0.15;
      ctx.beginPath(); ctx.moveTo(X(ox) - s * 0.35 + dec, Y(oy)); ctx.quadraticCurveTo(X(ox) + dec, Y(oy) - s * 0.15, X(ox) + s * 0.35 + dec, Y(oy)); ctx.stroke();
    }
    // Glaçons.
    var c = s * 0.94;
    GLACONS.forEach(function (g) {
      var st = etatGlacon(sc, g[0], g[1], t), x = X(g[0]) - c / 2, y = Y(g[1]) - c / 2;
      if (st[0] === 2) {
        // Il vient de couler : il s'enfonce et pâlit.
        if (st[1] < 0.6) { var f = st[1] / 0.6; ctx.fillStyle = 'rgba(160,210,240,' + (0.7 * (1 - f)).toFixed(2) + ')'; rondArrondi(ctx, x + c * f * 0.2, y + c * f * 0.2, c * (1 - f * 0.4), c * (1 - f * 0.4), c * 0.18); ctx.fill(); }
        return;
      }
      var ox = 0, oy = 0, teinte = '#f4fbff';
      if (st[0] === 1) {
        var amp = st[1] > 0.6 ? (st[1] - 0.6) * s * 0.12 : s * 0.01;
        ox = Math.sin(t * 47 + g[0]) * amp; oy = Math.cos(t * 53 + g[1]) * amp;
        teinte = 'rgb(' + Math.round(244 - 120 * st[1]) + ',' + Math.round(251 - 60 * st[1]) + ',255)';
      }
      var rg = st[0] === 3 ? 0.6 + 0.4 * st[1] : 1;
      var cc = c * rg, xx = X(g[0]) - cc / 2 + ox, yy = Y(g[1]) - cc / 2 + oy;
      ctx.fillStyle = st[0] === 3 ? 'rgba(170,220,250,' + (0.5 + 0.5 * st[1]).toFixed(2) + ')' : '#9cc9e6';
      rondArrondi(ctx, xx, yy + c * 0.06, cc, cc, cc * 0.18); ctx.fill();
      ctx.fillStyle = st[0] === 3 ? 'rgba(220,242,255,' + (0.5 + 0.5 * st[1]).toFixed(2) + ')' : teinte;
      rondArrondi(ctx, xx, yy, cc, cc, cc * 0.18); ctx.fill();
      if (st[0] === 1) {
        // Fêlures qui grandissent.
        ctx.strokeStyle = 'rgba(40,90,140,' + (0.4 + 0.5 * st[1]).toFixed(2) + ')'; ctx.lineWidth = 2;
        var mx = xx + cc / 2, my = yy + cc / 2, L = cc * (0.2 + 0.3 * st[1]);
        ctx.beginPath(); ctx.moveTo(mx - L, my - L * 0.3); ctx.lineTo(mx - L * 0.2, my + L * 0.1); ctx.lineTo(mx + L * 0.3, my - L * 0.4); ctx.lineTo(mx + L, my + L * 0.2);
        ctx.moveTo(mx - L * 0.2, my + L * 0.1); ctx.lineTo(mx, my + L); ctx.stroke();
      }
    });
    // Poisson doré : il sautille sur son glaçon, dans une lueur, jusqu'à ce qu'un pingouin le touche.
    (sc.poissons || []).forEach(function (p) {
      if (t < p[2] || t >= p[3]) return;
      var a = Math.min(1, (t - p[2]) / 0.35), x = X(p[0]), sol = Y(p[1]), y = sol - Math.abs(Math.sin((t - p[2]) * 5)) * s * 0.16, r = s * 0.42 * a;
      var g = ctx.createRadialGradient(x, sol, 0, x, sol, s * 0.95);
      g.addColorStop(0, 'rgba(255,224,110,0.8)'); g.addColorStop(1, 'rgba(255,224,110,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, sol, s * 0.95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff9d2e'; ctx.beginPath(); ctx.moveTo(x + r * 0.7, y); ctx.lineTo(x + r * 1.5, y - r * 0.6); ctx.lineTo(x + r * 1.5, y + r * 0.6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.ellipse(x - r * 0.15, y - r * 0.2, r * 0.5, r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a2a10'; ctx.beginPath(); ctx.arc(x - r * 0.55, y - r * 0.1, r * 0.11, 0, Math.PI * 2); ctx.fill();
    });
    // Pingouins : ceux à l'eau d'abord, puis ceux sur la glace.
    var ordre = sc.pingouins.slice().sort(function (a, b) { return (a.plouf !== undefined && t >= a.plouf ? 0 : 1) - (b.plouf !== undefined && t >= b.plouf ? 0 : 1); });
    ordre.forEach(function (p) { pingouin(ctx, s, X, Y, p, t, sc); });
    // Étoiles qui montent : saut par-dessus l'eau, pingouin poussé à l'eau, manche tenue.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.2) return;
      var u = (t - ev[0]) / 1.2;
      etoile(ctx, X(ev[2]), Y(ev[3]) - s * (0.5 + u * 0.8), s * 0.28 * (1 - u * 0.3), css(OR, 1 - u * 0.6));
    });
  }

  // Point de chute d'un pingouin (position au moment du plouf).
  function prepare(sc) {
    sc.ploufX = function (p) { return position(p.cles, p.plouf)[0]; };
    sc.ploufY = function (p) { return position(p.cles, p.plouf)[1]; };
    return sc;
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = prepare(SCRIPTS[lecon(n)]), ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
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
