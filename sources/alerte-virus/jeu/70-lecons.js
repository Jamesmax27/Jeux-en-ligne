/*
 * 70-lecons (Alerte Virus) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Le plancher sombre d'une salle de serveurs, ses joints lumineux, quatre baies dans les coins ; mon
 * programme porte un anneau blanc ; l'infecté grésille (contours rouge et bleu-vert décalés) et sa jauge se
 * vide au-dessus de lui.
 *  passer    : j'ai le virus ; je charge le rouge, le virus saute sur lui ; je file.
 *  bousculer : le rouge a le virus et fonce sur moi ; je le charge : il culbute, je m'échappe.
 *  purge     : la jauge du jaune se vide : il se brise en pixels, l'anneau du bord clignote et s'éteint, le
 *              virus saute sur un autre.
 *  piege     : je suis purgé : mon curseur pose un piège sur le chemin du vert, qui ralentit ; le rouge le
 *              rattrape et lui passe le virus.
 *  equipe    : le rouge infecté vise mon coéquipier ; je le charge pour l'écarter.
 *  retour    : je passe le virus au rouge ; il me charge aussitôt : rien ne se passe, je file.
 *  fuir      : le rouge me poursuit autour des baies ; sa jauge se vide avant de m'attraper.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3;
  var BORD = 4.0;                                   // demi-côté du plancher dessiné
  var BAIES = [[-3.4, -3.4], [3.4, -3.4], [-3.4, 3.4], [3.4, 3.4]];

  // programmes : { c, moi, cles: [[t, x, y]], charges: [[t0, t1]], culbutes: [[t0, t1]], virus: [[t0, t1, durée de
  // la jauge]], purge: t, lent: [[t0, t1]] } ; curseurs : { c, moi, cles, des: t } ; pieges : [[t0, t1, x, y, c]] ;
  // anneau : t (le bord clignote à t, s'éteint de t + 0,6 à t + 1,4) ; evts : [t, 'virus' | 'choc' | 'bloque', x, y].
  var SCRIPTS = {
    passer: {
      duree: 6.6,
      progs: [
        { c: BLEU, moi: true, cles: [[0, -2.2, 2.2], [1.4, -0.7, 0.7], [1.7, -0.3, 0.3], [2.1, 0.25, -0.15], [3.4, -1.5, 1.4], [6.6, -2.8, 2.6]], charges: [[1.7, 2.1]], virus: [[0, 2.1, 6]] },
        { c: ROUGE, cles: [[0, 1.8, -1.8], [1.6, 0.9, -0.7], [2.1, 0.75, -0.5], [2.8, 1.0, -0.4], [4.4, -0.2, 0.5], [6.6, -1.6, 1.7]], virus: [[2.1, 6.6, 6]] },
      ],
      evts: [[2.1, 'virus', 0.5, -0.35]],
    },
    bousculer: {
      duree: 6.6,
      progs: [
        { c: BLEU, moi: true, cles: [[0, -1.6, 1.8], [1.4, -0.8, 0.9], [1.7, -0.5, 0.6], [2.0, -0.05, 0.15], [3.0, -1.0, 1.4], [4.4, -2.6, 0.8], [6.6, -2.4, -1.6]], charges: [[1.7, 2.0]] },
        { c: ROUGE, cles: [[0, 1.8, -1.6], [1.6, 0.6, -0.4], [2.0, 0.35, -0.25], [2.8, 1.4, -1.2], [4.0, 1.6, -1.3], [6.6, -0.6, -0.6]], culbutes: [[2.0, 2.8]], virus: [[0, 6.6, 9]] },
      ],
      evts: [[2.0, 'choc', 0.2, -0.05]],
    },
    purge: {
      duree: 7.4,
      progs: [
        { c: BLEU, moi: true, cles: [[0, -0.6, 1.2], [1.6, -2.0, 2.2], [3.2, -2.4, 1.6], [5.0, -2.0, 0.4], [7.4, -1.2, -1.0]] },
        { c: JAUNE, cles: [[0, 0.8, 0.4], [1.6, -0.6, 1.2], [3.0, -1.4, 1.4]], virus: [[0, 3.0, 3]], purge: 3.0 },
        { c: ROUGE, cles: [[0, 2.4, -1.4], [3.0, 2.0, 0.6], [5.0, 1.4, 0.8], [7.4, 0.4, 2.0]], virus: [[4.8, 7.4, 7]] },
      ],
      anneau: 3.0,
      evts: [],
    },
    piege: {
      duree: 7.2,
      progs: [
        { c: VERT, cles: [[0, 0.4, -2.2], [1.2, -0.6, -1.4], [2.8, -1.6, -0.2], [4.0, -1.85, 0.05], [5.0, -1.9, 0.2], [7.2, -0.4, 1.8]], lent: [[2.8, 4.8]], virus: [[4.2, 7.2, 7]] },
        { c: ROUGE, cles: [[0, 1.8, -2.6], [1.4, 0.8, -1.8], [2.8, -0.6, -1.0], [3.9, -1.4, -0.3], [4.2, -1.55, -0.15], [5.0, -0.6, -0.6], [7.2, 1.6, -1.8]], charges: [[3.9, 4.2]], virus: [[0, 4.2, 9]] },
        { c: JAUNE, cles: [[0, 2.4, 2.0], [3.0, 2.0, 2.4], [7.2, 2.6, 0.8]] },
      ],
      curseurs: [{ c: BLEU, moi: true, des: 0, cles: [[0, 0.8, 1.6], [1.4, -1.5, -0.1], [2.0, -1.6, -0.2], [4.0, -0.8, 0.6], [7.2, 0.2, 1.4]] }],
      pieges: [[1.6, 2.8, -1.6, -0.2, BLEU]],
      evts: [[4.2, 'virus', -1.7, 0.0]],
    },
    equipe: {
      duree: 7.0,
      progs: [
        { c: BLEU, moi: true, cles: [[0, -2.0, 1.4], [1.6, -0.6, 0.2], [2.0, -0.1, -0.2], [2.4, 0.4, -0.6], [3.2, 0.2, -0.4], [7.0, -1.6, 1.6]], charges: [[2.0, 2.4]] },
        { c: BLEU, cles: [[0, 0.6, 1.6], [2.0, 1.4, 1.0], [4.0, 2.4, 2.2], [7.0, 1.8, 2.8]] },
        { c: ROUGE, cles: [[0, 2.4, -2.0], [1.6, 1.2, -0.4], [2.4, 0.9, -0.85], [3.2, 1.8, -2.0], [4.0, 2.0, -2.2], [7.0, 0.4, -0.4]], culbutes: [[2.4, 3.2]], virus: [[0, 7.0, 10]] },
        { c: ROUGE, cles: [[0, -2.6, -2.2], [3.0, -1.6, -2.6], [7.0, -2.4, -1.0]] },
      ],
      evts: [[2.4, 'choc', 0.65, -0.75]],
    },
    retour: {
      duree: 6.6,
      progs: [
        { c: BLEU, moi: true, cles: [[0, -2.0, 2.0], [1.3, -0.7, 0.6], [1.6, -0.35, 0.3], [2.0, 0.2, -0.1], [2.6, -0.4, 0.5], [4.0, -1.8, 2.0], [6.6, -2.8, 0.6]], charges: [[1.6, 2.0]], virus: [[0, 2.0, 6]] },
        { c: ROUGE, cles: [[0, 1.6, -1.4], [1.6, 0.8, -0.5], [2.0, 0.7, -0.4], [2.3, 0.6, -0.3], [2.7, -0.15, 0.4], [3.4, 0.0, 0.6], [6.6, 1.8, -0.8]], charges: [[2.3, 2.7]], virus: [[2.0, 6.6, 6]] },
      ],
      evts: [[2.0, 'virus', 0.45, -0.25], [2.7, 'bloque', -0.3, 0.45]],
    },
    fuir: {
      duree: 7.2,
      progs: [
        { c: BLEU, moi: true, cles: [[0, -0.4, 0.6], [1.4, -2.0, 1.2], [2.8, -2.4, -1.2], [4.2, -0.6, -2.6], [5.4, 1.4, -2.4], [7.2, 2.4, -0.6]] },
        { c: ROUGE, cles: [[0, 1.2, 1.6], [1.4, -0.6, 1.8], [2.8, -1.6, 0.0], [4.2, -1.4, -2.0], [4.8, -0.9, -2.3]], virus: [[0, 4.8, 4.8]], purge: 4.8 },
        { c: JAUNE, cles: [[0, 2.6, 2.4], [3.0, 2.2, 1.6], [7.2, 0.6, 2.6]], virus: [[6.8, 7.2, 7]] },
      ],
      anneau: 4.8,
      evts: [],
    },
  };
  // Leçon de chaque niveau de la carrière.
  var PAR_NIVEAU = [null, 'passer', 'bousculer', 'purge', 'piege', 'retour', 'equipe', 'fuir', 'purge', 'retour', 'equipe',
    'piege', 'fuir', 'bousculer', 'equipe', 'retour', 'purge', 'equipe', 'fuir', 'equipe', 'piege'];
  function lecon(n) { return PAR_NIVEAU[n] || 'passer'; }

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
  function virusA(p, t) { if (!p.virus) return null; for (var i = 0; i < p.virus.length; i++) if (t >= p.virus[i][0] && t < p.virus[i][1]) return p.virus[i]; return null; }
  function cap(cles, t) {
    var q = position(cles, t), d = position(cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    return Math.abs(dx) + Math.abs(dy) < 0.002 ? -Math.PI / 2 : Math.atan2(dy, dx);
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
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function halo(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Jauge : un anneau qui se vide (f : part restante), blanc puis orange puis rouge.
  function jauge(ctx, x, y, r, f, t) {
    ctx.lineWidth = Math.max(3, r * 0.32); ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(30,30,44,0.85)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    var coul = f > 0.5 ? '#fff0a0' : f > 0.25 ? '#ffb02e' : (Math.sin(t * 22) > 0 ? '#ff3b30' : '#ff8a7a');
    ctx.strokeStyle = coul; ctx.beginPath(); ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, f)); ctx.stroke();
    ctx.fillStyle = coul; ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.fill();
  }
  // Des pixels qui s'envolent (purge) : petits carrés qui s'écartent et s'effacent.
  function pixels(ctx, x, y, s, u, couleur) {
    for (var i = 0; i < 22; i++) {
      var a = i * 2.39996, v = 0.4 + (i % 5) * 0.22, d = s * (0.2 + u * 1.6 * v), w = s * (0.13 - u * 0.06);
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,' + (1 - u).toFixed(2) + ')' : i % 3 === 1 ? 'rgba(255,42,85,' + (1 - u).toFixed(2) + ')' : couleur.replace(/,1\)$/, ',' + (1 - u).toFixed(2) + ')');
      ctx.fillRect(x + Math.cos(a) * d - w / 2, y + Math.sin(a) * d - w / 2 - u * s * 0.5, w, w);
    }
  }

  function programme(ctx, s, X, Y, p, t) {
    var q = position(p.cles, t), a = cap(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3;
    var ch = dans(p.charges, t), cu = dans(p.culbutes, t), lt = dans(p.lent, t), v = virusA(p, t);
    // Purgé : plus de programme, des pixels pendant une seconde.
    if (p.purge !== undefined && t >= p.purge) {
      if (t < p.purge + 1.1) pixels(ctx, x, y, s, (t - p.purge) / 1.1, css(p.c));
      return { x: x, y: y, a: a, r: r };
    }
    // Lent : on dessine le programme à sa position d'il y a un instant, par saccades.
    if (lt >= 0) { var tt = Math.floor(t * 8) / 8; q = position(p.cles, tt); x = X(q[0]); y = Y(q[1]); }
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + s * 0.05, y + s * 0.07, r * 1.05, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    var rgb = css(p.c).slice(5, -3);
    halo(ctx, x, y, r * (ch >= 0 ? 3.2 : 2.2), rgb, ch >= 0 ? 0.55 : 0.28);
    if (v) halo(ctx, x, y, r * 3.4, '255,59,48', 0.25 + 0.15 * Math.sin(t * 10));
    if (ch >= 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = css(p.c, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + (cu >= 0 ? cu * Math.PI * 2 : 0));
    var sc = cu >= 0 ? 1 + Math.sin(cu * Math.PI) * 0.25 : 1;
    ctx.scale(sc, sc);
    // Coque ronde claire, visière lumineuse vers l'avant, antenne.
    ctx.fillStyle = '#d9dfec'; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#20242e'; ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.35, r * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = css(p.c); ctx.lineWidth = Math.max(3, s * 0.09); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.72, -0.95, 0.95); ctx.stroke();
    ctx.restore();
    // Virus : contours rouge et bleu-vert décalés qui grésillent.
    if (v) {
      for (var k = 0; k < 2; k++) {
        var dx = (Math.sin(t * 37 + k * 3) * 0.5) * r * 0.25, dy = (Math.cos(t * 29 + k * 5) * 0.5) * r * 0.25;
        ctx.strokeStyle = k ? 'rgba(42,240,255,0.8)' : 'rgba(255,42,85,0.85)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x + dx, y + dy, r * 1.18, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (lt >= 0) {
      ctx.fillStyle = 'rgba(159,216,255,0.9)';
      for (var m = 0; m < 4; m++) { var an = t * 1.5 + m * Math.PI / 2; ctx.fillRect(x + Math.cos(an) * r * 1.7 - s * 0.06, y + Math.sin(an) * r * 1.7 - s * 0.06, s * 0.12, s * 0.12); }
    }
    if (cu >= 0) for (var e = 0; e < 3; e++) { var a2 = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(a2) * r * 1.4, y + Math.sin(a2) * r * 1.4, r * 0.3, '#fff3a8'); }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
    // Jauge du compte à rebours au-dessus de l'infecté.
    if (v) jauge(ctx, x, y - r * 2.4, r * 0.62, 1 - (t - v[0]) / v[2], t);
    return { x: x, y: y, a: a, r: r };
  }

  function curseur(ctx, s, X, Y, p, t) {
    if (t < p.des) return;
    var q = position(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.62;
    ctx.strokeStyle = css(p.c, 0.85); ctx.lineWidth = 2.5;
    ctx.setLineDash([s * 0.18, s * 0.12]); ctx.beginPath(); ctx.arc(x, y, r, t * 1.2, t * 1.2 + Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    halo(ctx, x, y - s * 0.55, s * 0.5, css(p.c).slice(5, -3), 0.45);
    ctx.fillStyle = css(p.c); ctx.beginPath();
    ctx.moveTo(x, y - s * 0.85); ctx.lineTo(x + s * 0.16, y - s * 0.55); ctx.lineTo(x, y - s * 0.25); ctx.lineTo(x - s * 0.16, y - s * 0.55); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = css(p.c, 0.5); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - s * 0.25); ctx.lineTo(x, y); ctx.stroke();
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y - s * 0.55, s * 0.3, 0, Math.PI * 2); ctx.stroke(); }
  }

  function piege(ctx, s, X, Y, pg, t) {
    if (t < pg[0] || t >= pg[1]) return;
    var x = X(pg[2]), y = Y(pg[3]), w = s * 1.5, n = 6, c = w / n;
    halo(ctx, x, y, w * 0.75, css(pg[4]).slice(5, -3), 0.3);
    for (var i = 0; i < n; i++) for (var j = 0; j < n; j++) {
      var dx = (i + 0.5) * c - w / 2, dy = (j + 0.5) * c - w / 2;
      if (dx * dx + dy * dy > w * w * 0.25) continue;
      if (Math.sin(i * 12.9 + j * 7.7 + Math.floor(t * 7) * 3.1) < 0) continue;
      ctx.fillStyle = css(pg[4], 0.8); ctx.fillRect(x + dx - c * 0.35, y + dy - c * 0.35, c * 0.7, c * 0.7);
    }
    ctx.strokeStyle = css(pg[4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, w * 0.5, 0, Math.PI * 2); ctx.stroke();
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.6, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Le puits sous le plancher, ses voyants.
    ctx.fillStyle = '#04050b'; ctx.fillRect(0, 0, W, H);
    for (var b = 0; b < 30; b++) {
      var bx = (Math.sin(b * 12.9) * 0.5 + 0.5) * W, by = (Math.cos(b * 7.3) * 0.5 + 0.5) * H;
      if (Math.sin(t * 3 + b * 1.7) < -0.4) continue;
      ctx.fillStyle = ['rgba(46,242,255,0.6)', 'rgba(61,255,160,0.55)', 'rgba(255,176,46,0.5)'][b % 3];
      ctx.fillRect(bx, by, 2, 2);
    }
    // Plancher : l'anneau extérieur clignote, puis s'éteint (la salle rétrécit d'une dalle).
    var bord = BORD, clign = false, a = sc.anneau;
    if (a !== undefined && t >= a) {
      if (t < a + 0.6) clign = Math.sin(t * 26) > 0;
      else bord = BORD - Math.min(1, (t - a - 0.6) / 0.8);
    }
    // Dalles qui partent : l'anneau extérieur rougit en tombant, le plancher se resserre.
    if (bord < BORD) {
      var f = (BORD - bord);
      ctx.fillStyle = 'rgba(120,20,24,' + (0.6 * (1 - f)).toFixed(2) + ')';
      ctx.fillRect(X(-BORD), Y(-BORD), BORD * 2 * s, BORD * 2 * s);
    }
    ctx.fillStyle = '#151a26'; ctx.fillRect(X(-bord), Y(-bord), bord * 2 * s, bord * 2 * s);
    ctx.strokeStyle = 'rgba(46,242,255,0.22)'; ctx.lineWidth = 1;
    for (var g = -Math.floor(bord); g <= Math.floor(bord); g += 1) {
      ctx.beginPath(); ctx.moveTo(X(g), Y(-bord)); ctx.lineTo(X(g), Y(bord)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(-bord), Y(g)); ctx.lineTo(X(bord), Y(g)); ctx.stroke();
    }
    // Bord lumineux (rouge quand il clignote).
    ctx.strokeStyle = clign ? '#ff3b30' : bord < BORD ? 'rgba(255,59,48,0.9)' : 'rgba(46,242,255,0.9)';
    ctx.lineWidth = clign ? 4 : 2.5;
    ctx.strokeRect(X(-bord) + 1, Y(-bord) + 1, bord * 2 * s - 2, bord * 2 * s - 2);
    if (clign) { ctx.strokeStyle = 'rgba(255,59,48,0.5)'; ctx.lineWidth = s * 0.9; ctx.strokeRect(X(-BORD + 0.5), Y(-BORD + 0.5), (BORD - 0.5) * 2 * s, (BORD - 0.5) * 2 * s); }
    // Baies des coins (elles partent avec l'anneau extérieur).
    if (bord > BORD - 0.5) BAIES.forEach(function (c) {
      var w = s * 0.7;
      ctx.fillStyle = '#0d0e16'; ctx.fillRect(X(c[0]) - w / 2 + s * 0.06, Y(c[1]) - w / 2 + s * 0.08, w, w);
      ctx.fillStyle = '#2b3243'; ctx.fillRect(X(c[0]) - w / 2, Y(c[1]) - w / 2, w, w);
      for (var v = 0; v < 4; v++) { ctx.fillStyle = Math.sin(t * 4 + v * 2 + c[0]) > 0 ? '#3dffa0' : '#1d4a3a'; ctx.fillRect(X(c[0]) - w * 0.3 + v * w * 0.18, Y(c[1]) - w * 0.08, w * 0.1, w * 0.1); }
    });
    // Pièges, programmes, curseurs.
    (sc.pieges || []).forEach(function (pg) { piege(ctx, s, X, Y, pg, t); });
    sc.progs.forEach(function (p) { programme(ctx, s, X, Y, p, t); });
    (sc.curseurs || []).forEach(function (p) { curseur(ctx, s, X, Y, p, t); });
    // Évènements : éclair du virus qui saute, choc, charge sans effet.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.0) return;
      var u = (t - ev[0]) / 1.0, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'virus') {
        ctx.strokeStyle = 'rgba(255,42,85,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * 1.3), 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(42,240,255,' + (1 - u).toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(x + 3, y - 2, s * (0.25 + u * 1.1), 0, Math.PI * 2); ctx.stroke();
      } else if (ev[1] === 'choc') {
        ctx.strokeStyle = 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        for (var k = 0; k < 8; k++) { var ang = k * Math.PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * 0.35; ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else if (ev[1] === 'bloque') {
        // Un bouclier blanc : le virus ne peut pas revenir tout de suite.
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,' + (0.15 * (1 - u)).toFixed(2) + ')'; ctx.fill();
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
  F.lecons.SCRIPTS = SCRIPTS;
})();
