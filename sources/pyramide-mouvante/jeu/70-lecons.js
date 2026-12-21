/*
 * 70-lecons (Pyramide Mouvante) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Un petit labyrinthe de grès de 5 cases sur 5 ; mon explorateur porte un anneau blanc ; les
 * scarabées d'or qu'il porte sont les points d'or au-dessus de lui.
 *  ramasser  : je passe sur les scarabées, ils me suivent ; le rouge en ramasse de son côté.
 *  charger   : je me rue sur le rouge qui en porte trois ; il culbute, ils s'éparpillent, je les ramasse.
 *  murs      : un mur de granit s'allume, gronde, coulisse et m'ouvre le passage ; il ferme celui du rouge.
 *  dalle     : je marche sur la dalle du soleil : tous les murs mobiles coulissent, la cachette s'ouvre.
 *  equipe    : je bouscule le rouge qui poursuit mon coéquipier ; mon coéquipier ramasse ce qu'il a lâché.
 *  passages  : j'entre sur une trappe et ressors sur celle d'en face, près des scarabées.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, PI = Math.PI;
  var BLEU = 0, ROUGE = 1, JAUNE = 3;
  // Murs fixes communs (segments en cases, bords des cases sur les demi-entiers, pourtour à ±2,5).
  var BASE = [[-1.5, -1.5, -0.5, -1.5], [0.5, -1.5, 1.5, -1.5], [-1.5, 1.5, -0.5, 1.5], [0.5, 1.5, 1.5, 1.5], [-1.5, -0.5, -1.5, 0.5], [1.5, -0.5, 1.5, 0.5]];

  // coureurs : { c, moi, cles: [[t, x, y]], charges: [[t0, t1]], culbutes: [[t0, t1, t2 (fin des étoiles)]], sac: n au départ } ;
  // scarabees : [x, y, apparu, pris, par] (pris < 0 : reste au sol) ; vols : [x0, y0, x1, y1, t0, t1, pris, par] ;
  // mobiles : [[segment de départ], [segment d'arrivée], annonce, t0, t1] ; dalle : instant où l'on marche
  // dessus ; trappes : [[x, y, paire]] ; evts : [t, 'choc' | 'flash' | 'poussiere', x, y].
  var SCRIPTS = {
    ramasser: {
      duree: 6.6, murs: BASE,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 2, 2], [0.7, 1, 2], [1.4, 0, 2], [2.1, 0, 1], [2.8, -1, 1], [3.5, -2, 1], [4.2, -2, 0], [4.9, -2, -1], [6.6, -2, -1]] },
        { c: ROUGE, cles: [[0, -2, -2], [0.8, -1, -2], [1.6, 0, -2], [2.4, 1, -2], [3.2, 2, -2], [4.0, 2, -1], [6.6, 2, -1]] },
      ],
      scarabees: [[1, 2, 0, 0.7, 0], [0, 2, 0, 1.4, 0], [0, 1, 0, 2.1, 0], [-1, 1, 0, 2.8, 0], [-2, 0, 0, 4.2, 0], [0, -2, 0, 1.6, 1], [2, -2, 0, 3.2, 1],
        [1, 0, 0, -1], [-1, -1, 0, -1], [-2, -1, 3.6, 4.9, 0], [1, -1, 3.6, -1]],
    },
    charger: {
      duree: 6.8, murs: BASE,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -2, 1], [1.4, -0.5, 1], [1.6, -0.35, 1], [2.0, 0.3, 1], [2.6, 0.2, 1.1], [2.9, 0.05, 1.2], [3.4, 1, 0], [3.9, 1.3, 0.7], [6.8, 0, 0]], charges: [[1.6, 2.0]] },
        { c: ROUGE, sac: 3, cles: [[0, 2, 1], [1.6, 0.8, 1], [2.0, 0.6, 1], [2.7, 0.9, 1.1], [3.6, 0.9, 1.1], [4.6, 2, 1.1], [6.8, 2, 2]], culbutes: [[2.0, 2.7, 3.6]] },
      ],
      vols: [[0.6, 1, 0.05, 1.2, 2.0, 2.5, 2.9, 0], [0.6, 1, 1, 0, 2.0, 2.5, 3.4, 0], [0.6, 1, 1.3, 0.7, 2.0, 2.5, 3.9, 0]],
      evts: [[2.0, 'choc', 0.6, 1]],
    },
    murs: {
      duree: 7.2, murs: BASE,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 2], [0.8, 0, 1], [2.7, 0, 1], [3.3, 0, 0], [3.9, 0, -1], [4.6, -1, -1], [7.2, -1, -1]] },
        { c: ROUGE, cles: [[0, 2, -1], [1.0, 1, -1], [1.8, 1, 0], [2.4, 1, 0.12], [3.2, 1, 0.1], [4.0, 1, -1], [5.0, 2, -1], [7.2, 2, -2]] },
      ],
      mobiles: [[[-0.5, 0.5, 0.5, 0.5], [0.5, 0.5, 1.5, 0.5], 1.0, 2.0, 2.6]],
      scarabees: [[0, 0, 0, 3.3, 0], [0, -1, 0, 3.9, 0], [-1, -1, 0, 4.6, 0], [1, 1, 0, -1]],
    },
    dalle: {
      duree: 7.4, murs: BASE.concat([[-1.5, -1.5, -1.5, -0.5], [-1.5, -0.5, -0.5, -0.5]]),
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 2], [0.8, 0, 1], [1.6, 0, 0], [2.4, 0, 0], [3.0, 0, -1], [3.6, -1, -1], [3.9, -1.2, -0.8], [4.2, -0.8, -1.2], [5.0, 0, -1], [7.4, 0, -2]] },
        { c: ROUGE, cles: [[0, 2, 2], [1.2, 2, 1.2], [2.0, 2, 0.85], [2.6, 2, 0.9], [3.4, 2, 1.2], [5.0, 2, 2], [7.4, 1, 2]] },
      ],
      mobiles: [[[-0.5, -1.5, -0.5, -0.5], [-0.5, -2.5, -0.5, -1.5], -1, 1.7, 2.3], [[0.5, 0.5, 1.5, 0.5], [1.5, 0.5, 2.5, 0.5], -1, 1.7, 2.3]],
      dalle: 1.6,
      scarabees: [[-1, -1, 0, 3.6, 0], [-1.2, -0.8, 0, 3.9, 0], [-0.8, -1.2, 0, 4.2, 0], [-2, 2, 0, -1]],
    },
    equipe: {
      duree: 7.0, murs: BASE,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -2, 2], [1.4, -1, 2], [1.8, -0.4, 2], [2.2, 0.35, 2], [2.6, 0.3, 2], [3.0, -0.4, 2.1], [4.4, -1.6, 2], [7.0, -2, 1]], charges: [[1.8, 2.2]] },
        { c: BLEU, sac: 3, cles: [[0, 1, 1], [1.4, 0, 1], [2.4, 0, 1.3], [3.0, 0.05, 1.8], [3.8, 1.3, 2.2], [5.0, 0, 2.2], [7.0, 0, 1]] },
        { c: ROUGE, cles: [[0, 2, 2], [1.6, 1, 2], [2.2, 0.75, 2], [2.9, 1.1, 2.0], [3.8, 1.1, 2.0], [5.0, 2, 2.1], [7.0, 2, 1]], culbutes: [[2.2, 2.9, 3.8]], sac: 2 },
        { c: JAUNE, cles: [[0, -2, -2], [3.0, 0, -2], [7.0, 2, -2]] },
      ],
      vols: [[0.9, 2, 0.05, 1.8, 2.2, 2.7, 3.0, 1], [0.9, 2, 1.3, 2.2, 2.2, 2.7, 3.8, 1]],
      evts: [[2.2, 'choc', 0.9, 2]],
    },
    passages: {
      duree: 6.6, murs: BASE,
      trappes: [[-2, 2, 0], [2, -2, 0], [2, 2, 1], [-2, -2, 1]],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1, 2], [1.0, -2, 2], [1.02, 2, -2], [1.9, 2, -2], [2.6, 1, -2], [3.3, 2, -1.1], [4.0, 2, -1], [6.6, 2, 0]] },
        { c: ROUGE, cles: [[0, 1, 0], [2.0, 0, 0], [4.0, 0, 1], [6.6, -1, 1]] },
      ],
      scarabees: [[1, -2, 0, 2.6, 0], [2, -1, 0, 4.0, 0], [1, -1, 0, -1]],
      evts: [[1.0, 'flash', -2, 2], [1.02, 'flash', 2, -2]],
    },
  };

  function lecon(n) {
    if (n === 1) return 'ramasser';
    if (n === 2) return 'charger';
    if (n === 3) return 'murs';
    if (n === 5) return 'dalle';
    if (n === 7) return 'passages';
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return ['charger', 'murs', 'dalle', 'passages'][n % 4];
  }

  // Position à l'instant t (en douceur entre deux clés ; deux clés presque au même instant : un saut).
  function position(cles, t) {
    if (t <= cles[0][0]) return [cles[0][1], cles[0][2]];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) { var f = Math.min(1, (t - a[0]) / Math.max(0.001, b[0] - a[0])); f = f * f * (3 - 2 * f); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    }
    var z = cles[cles.length - 1];
    return [z[1], z[2]];
  }
  function dans(l, t, fin) { if (!l) return -1; for (var i = 0; i < l.length; i++) { var t1 = fin ? l[i][2] : l[i][1]; if (t >= l[i][0] && t < t1) return (t - l[i][0]) / (l[i][1] - l[i][0]); } return -1; }
  function cap(cles, t) {
    var q = position(cles, t), d = position(cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002 || Math.abs(dx) + Math.abs(dy) > 1) { var av = position(cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    return Math.abs(dx) + Math.abs(dy) < 0.002 || Math.abs(dx) + Math.abs(dy) > 1 ? -PI / 2 : Math.atan2(dy, dx);
  }

  var VIF = [];
  function css(i, a) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push([(h >> 16) & 255, (h >> 8) & 255, h & 255]); });
    var c = VIF[i];
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
  }
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function halo(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }
  // Scarabée d'or vu du dessus (élytres, tête, pattes), avec une étincelle.
  function scarabee(ctx, x, y, s, t, k) {
    var r = s * 0.16;
    halo(ctx, x, y, s * 0.5, '255,196,58', 0.35);
    ctx.strokeStyle = '#6a3c0c'; ctx.lineWidth = Math.max(1, s * 0.025);
    for (var i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x - r * 1.4, y + i * r * 0.6); ctx.lineTo(x + r * 1.4, y + i * r * 0.6); ctx.stroke(); }
    ctx.fillStyle = '#ffc43a'; ctx.beginPath(); ctx.ellipse(x, y + r * 0.15, r * 0.85, r * 1.1, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#d8902a'; ctx.beginPath(); ctx.ellipse(x, y - r * 1.05, r * 0.45, r * 0.35, 0, 0, PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, y - r * 0.6); ctx.lineTo(x, y + r * 1.2); ctx.stroke();
    var sc = Math.max(0, Math.sin(t * 3 + k * 2.1));
    if (sc > 0.3) etoile(ctx, x + r * 0.9, y - r * 1.1, r * 0.7 * sc, 'rgba(255,255,240,' + sc.toFixed(2) + ')');
  }
  function segment(ctx, X, Y, s, seg, couleur, bord) {
    var ep = s * 0.2;
    ctx.fillStyle = bord; ctx.strokeStyle = bord;
    ctx.lineCap = 'square'; ctx.lineWidth = ep + 3;
    ctx.beginPath(); ctx.moveTo(X(seg[0]), Y(seg[1])); ctx.lineTo(X(seg[2]), Y(seg[3])); ctx.stroke();
    ctx.strokeStyle = couleur; ctx.lineWidth = ep;
    ctx.beginPath(); ctx.moveTo(X(seg[0]), Y(seg[1])); ctx.lineTo(X(seg[2]), Y(seg[3])); ctx.stroke();
  }

  function coureur(ctx, s, X, Y, p, t, sac) {
    var q = position(p.cles, t), a = cap(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.26;
    var ch = dans(p.charges, t), cu = dans(p.culbutes, t), et = dans(p.culbutes, t, true);
    ctx.fillStyle = 'rgba(40,20,0,0.35)'; ctx.beginPath(); ctx.ellipse(x + s * 0.05, y + s * 0.07, r * 1.05, r * 0.9, 0, 0, PI * 2); ctx.fill();
    halo(ctx, x, y, r * (ch >= 0 ? 3.0 : 2.0), css(p.c).slice(5, -3), ch >= 0 ? 0.55 : 0.28);
    if (ch >= 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = css(p.c, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + (cu >= 0 ? cu * PI * 2 : 0));
    var k = cu >= 0 ? 1 + Math.sin(cu * PI) * 0.3 : 1;
    ctx.scale(k, k);
    // Épaules à la couleur de l'équipe, sac à dos de cuir, chapeau à large bord.
    var l = ch >= 0 ? 1.15 : 1;
    ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.75, r * 1.05 * l, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6a4c'; ctx.fillRect(-r * 0.95, -r * 0.5, r * 0.42, r);
    ctx.fillStyle = '#eedcb4'; ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.62, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c094'; ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.36, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = css(p.c); ctx.lineWidth = Math.max(2, s * 0.05); ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.4, -0.9, 0.9); ctx.stroke();
    ctx.restore();
    if (et >= 0) for (var e = 0; e < 3; e++) { var an = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.4, y + Math.sin(an) * r * 1.4, r * 0.3, '#fff3a8'); }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.7 + Math.sin(t * 5) * 2, 0, PI * 2); ctx.stroke(); }
    // Scarabées portés : des points d'or au-dessus de lui.
    for (var i = 0; i < sac; i++) {
      var px = x + (i - (sac - 1) / 2) * s * 0.17, py = y - r * 2.2;
      halo(ctx, px, py, s * 0.12, '255,196,58', 0.5);
      ctx.fillStyle = '#ffc43a'; ctx.beginPath(); ctx.arc(px, py, s * 0.06, 0, PI * 2); ctx.fill();
    }
    return { x: x, y: y };
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 2.9, cx = W / 2, cy = H / 2, i;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Nuit au fond, puis le sol de dalles de grès, une par case.
    ctx.fillStyle = '#140c0a'; ctx.fillRect(0, 0, W, H);
    var x0 = X(-2.5), y0 = Y(-2.5), L = 5 * s;
    ctx.fillStyle = '#e8c48c'; ctx.fillRect(x0, y0, L, L);
    ctx.strokeStyle = 'rgba(110,80,46,0.45)'; ctx.lineWidth = 1;
    for (var g = -1.5; g < 2.5; g += 1) {
      ctx.beginPath(); ctx.moveTo(X(g), y0); ctx.lineTo(X(g), y0 + L); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, Y(g)); ctx.lineTo(x0 + L, Y(g)); ctx.stroke();
    }
    halo(ctx, X(-2.4), Y(-2.4), s * 1.6, '255,150,60', 0.3); halo(ctx, X(2.4), Y(2.4), s * 1.6, '255,150,60', 0.3);
    halo(ctx, X(2.4), Y(-2.4), s * 1.6, '255,150,60', 0.3); halo(ctx, X(-2.4), Y(2.4), s * 1.6, '255,150,60', 0.3);
    // Dalle du soleil.
    if (sc.dalle !== undefined) {
      var dx = X(0), dy = Y(0), enf = t >= sc.dalle && t < sc.dalle + 2.5, f = enf ? (t - sc.dalle) / 2.5 : 1;
      ctx.fillStyle = enf ? '#b8a080' : '#d8c6a6'; ctx.fillRect(dx - s * 0.38, dy - s * 0.38, s * 0.76, s * 0.76);
      if (!enf) halo(ctx, dx, dy, s * 0.8, '255,210,90', 0.45 + 0.15 * Math.sin(t * 5));
      for (i = 0; i < 12; i++) {
        var ar = i * PI / 6;
        ctx.strokeStyle = i < f * 12 ? '#ffd24a' : '#6a4a20'; ctx.lineWidth = Math.max(2, s * 0.04);
        ctx.beginPath(); ctx.moveTo(dx + Math.cos(ar) * s * 0.17, dy + Math.sin(ar) * s * 0.17); ctx.lineTo(dx + Math.cos(ar) * s * 0.3, dy + Math.sin(ar) * s * 0.3); ctx.stroke();
      }
      ctx.fillStyle = '#ffc43a'; ctx.beginPath(); ctx.arc(dx, dy, s * 0.14, 0, PI * 2); ctx.fill();
      if (t >= sc.dalle && t < sc.dalle + 0.8) { ctx.strokeStyle = 'rgba(255,210,90,' + (1 - (t - sc.dalle) / 0.8).toFixed(2) + ')'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(dx, dy, s * (0.4 + (t - sc.dalle) * 3), 0, PI * 2); ctx.stroke(); }
    }
    // Trappes des passages secrets.
    (sc.trappes || []).forEach(function (tr, k) {
      var col = tr[2] ? '125,255,176' : '210,123,255', tx = X(tr[0]), ty = Y(tr[1]);
      ctx.fillStyle = '#5e4a38'; ctx.fillRect(tx - s * 0.3, ty - s * 0.3, s * 0.6, s * 0.6);
      halo(ctx, tx, ty, s * 0.55, col, 0.4 + 0.15 * Math.sin(t * 3 + k));
      ctx.strokeStyle = 'rgb(' + col + ')'; ctx.lineWidth = 3; ctx.strokeRect(tx - s * 0.2, ty - s * 0.2, s * 0.4, s * 0.4);
    });
    // Rails des murs mobiles, puis les murs fixes, puis les murs mobiles.
    (sc.mobiles || []).forEach(function (m) {
      ctx.strokeStyle = 'rgba(95,242,220,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(X(Math.min(m[0][0], m[1][0])), Y(Math.min(m[0][1], m[1][1]))); ctx.lineTo(X(Math.max(m[0][2], m[1][2])), Y(Math.max(m[0][3], m[1][3]))); ctx.stroke();
      ctx.setLineDash([]);
    });
    sc.murs.forEach(function (seg) { segment(ctx, X, Y, s, seg, '#d8a868', '#6a4a2c'); });
    segment(ctx, X, Y, s, [-2.5, -2.5, 2.5, -2.5], '#c89858', '#4a3420'); segment(ctx, X, Y, s, [-2.5, 2.5, 2.5, 2.5], '#c89858', '#4a3420');
    segment(ctx, X, Y, s, [-2.5, -2.5, -2.5, 2.5], '#c89858', '#4a3420'); segment(ctx, X, Y, s, [2.5, -2.5, 2.5, 2.5], '#c89858', '#4a3420');
    (sc.mobiles || []).forEach(function (m) {
      var f = t <= m[3] ? 0 : t >= m[4] ? 1 : (t - m[3]) / (m[4] - m[3]), seg = [];
      f = f * f * (3 - 2 * f);
      for (var j = 0; j < 4; j++) seg.push(m[0][j] + (m[1][j] - m[0][j]) * f);
      var annonce = m[2] >= 0 && t >= m[2] && t < m[3], bouge = t >= m[3] && t < m[4];
      var ox = annonce ? Math.sin(t * 60) * 1.5 : 0;
      if (annonce || bouge) halo(ctx, X((seg[0] + seg[2]) / 2) + ox, Y((seg[1] + seg[3]) / 2), s * 0.9, '95,242,220', annonce ? (Math.sin(t * 16) > 0 ? 0.55 : 0.2) : 0.6);
      ctx.save(); ctx.translate(ox, 0);
      segment(ctx, X, Y, s, seg, '#b3503c', '#3a1208');
      if (annonce || bouge) {
        ctx.strokeStyle = 'rgba(95,242,220,0.95)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(X(seg[0]), Y(seg[1])); ctx.lineTo(X(seg[2]), Y(seg[3])); ctx.stroke();
        // Poussière qui tombe des bords.
        for (var p = 0; p < 6; p++) {
          var u = ((t * 1.7) + p / 6) % 1, px = X(seg[p % 2 ? 0 : 2]) + Math.sin(p * 7.3) * s * 0.2, py = Y(seg[p % 2 ? 1 : 3]) + (u - 0.5) * s * 0.4;
          ctx.fillStyle = 'rgba(232,206,150,' + (1 - u).toFixed(2) + ')'; ctx.fillRect(px, py, 3, 3);
        }
      }
      ctx.restore();
    });
    // Scarabées au sol, puis en vol.
    (sc.scarabees || []).forEach(function (q, k) {
      if (t < q[2] || (q[3] >= 0 && t >= q[3])) return;
      var pop = Math.min(1, (t - q[2]) / 0.3);
      scarabee(ctx, X(q[0]), Y(q[1]), s * (q[2] > 0 ? 0.6 + 0.4 * pop : 1), t, k);
    });
    (sc.vols || []).forEach(function (v, k) {
      if (t < v[4] || t >= v[6]) return;
      var f = Math.min(1, (t - v[4]) / (v[5] - v[4])), x = v[0] + (v[2] - v[0]) * f, y = v[1] + (v[3] - v[1]) * f - Math.sin(f * PI) * 0.6;
      scarabee(ctx, X(x), Y(y), s * (1 + Math.sin(f * PI) * 0.4), t, k + 7);
    });
    // Explorateurs, chacun avec ses scarabées.
    sc.coureurs.forEach(function (p, ic) {
      var sac = p.sac || 0;
      (sc.scarabees || []).forEach(function (q) { if (q[3] >= 0 && t >= q[3] && q[4] === ic) sac++; });
      (sc.vols || []).forEach(function (v) { if (t >= v[6] && v[7] === ic) sac++; });
      if (p.culbutes) p.culbutes.forEach(function (cb) { if (t >= cb[0]) sac -= (sc.vols || []).length; });
      coureur(ctx, s, X, Y, p, t, Math.max(0, sac));
    });
    // Évènements : choc (rayons), éclair d'une trappe.
    (sc.evts || []).forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 0.8) return;
      var u = (t - ev[0]) / 0.8, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'choc') {
        ctx.strokeStyle = 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var ang = a * PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * 0.3; ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else {
        ctx.strokeStyle = 'rgba(230,180,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.25 + u * 0.8), 0, PI * 2); ctx.stroke();
      }
    });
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
