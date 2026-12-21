/*
 * 70-lecons (Pare-Chocs et Confettis) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus,
 * sans texte). Le plancher d'acier de la piste, son bord de caoutchouc et la guirlande d'ampoules qui court
 * autour ; mon auto porte l'anneau blanc ; un bonus doré donne le canon (trois pastilles), un bonus bleu la bulle.
 *  prendre    : je passe sur le bonus doré, mon canon sort ; je vise l'auto rouge, elle tourbillonne.
 *  tourbillon : touchée, l'auto rouge tourne dans les confettis, puis clignote : ma deuxième boule la traverse.
 *  trois      : mon canon a trois tirs ; je repasse sur un bonus sans le prendre tant qu'il m'en reste.
 *  choc       : pare-chocs contre pare-chocs, je pousse l'auto rouge loin du bonus et je le prends.
 *  bouclier   : je prends le bonus bleu, la bulle arrête la boule rouge et s'éteint.
 *  equipe     : ma boule traverse mon coéquipier (même couleur) et touche l'auto rouge.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3;
  var BORD = 4.0;                                   // demi-côté de la piste dessinée
  var POTEAUX = [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]];
  var VITESSE_BOULE = 6.5;                          // unités par seconde (boule qui part dans le vide)

  // autos : { c, moi, cles: [[t, x, y]], tour: [[t0, t1]] (tourbillon), prot: [[t0, t1]] (clignote),
  //           bulle: [[t0, t1]], mu: [[t, n]] (tirs qui restent à partir de t) } ;
  // bonus : [t0, t1, x, y, sorte ('or' | 'bleu')] (visible de t0 à t1) ;
  // tirs : [t0, tireur, t1, cible (−1 : dans le vide)] ;
  // evts : [t, 'confettis' | 'etoile' | 'choc' | 'pare' | 'eclate' | 'prise', x, y].
  var SCRIPTS = {
    prendre: {
      duree: 6.6,
      autos: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.6], [1.4, -1.0, 0.6], [2.2, -0.2, 0.32], [3.4, 1.0, 0.2], [4.6, 1.2, -1.4], [6.6, -1.0, -2.6]], mu: [[0, 0], [1.4, 3], [2.4, 2]] },
        { c: ROUGE, cles: [[0, 2.6, -2.6], [2.0, 2.7, -0.8], [3.0, 2.55, 0.35], [5.0, 2.7, 0.9], [6.6, 1.6, 2.8]], tour: [[3.0, 5.0]], prot: [[5.0, 6.6]] },
        { c: JAUNE, cles: [[0, -2.8, -1.2], [3.0, -1.6, -2.6], [6.6, 1.2, -2.8]] },
      ],
      bonus: [[0, 1.4, -1.0, 0.6, 'or'], [0, 6.6, 1.6, -1.8, 'bleu']],
      tirs: [[2.4, 0, 3.0, 1]],
      evts: [[1.4, 'prise', -1.0, 0.6], [3.0, 'confettis', 2.55, 0.35], [3.0, 'etoile', 0.6, 0.25]],
    },
    tourbillon: {
      duree: 7.0,
      autos: [
        { c: BLEU, moi: true, cles: [[0, -2.4, 1.9], [1.0, -1.5, 1.0], [2.2, -0.5, 1.4], [3.0, -0.6, 0.6], [3.8, -0.6, -0.3], [5.0, -1.4, -1.6], [7.0, -2.8, -0.4]], mu: [[0, 2], [1.0, 1], [3.8, 0]] },
        { c: ROUGE, cles: [[0, 2.0, -2.6], [1.5, 0.35, -1.05], [3.5, 0.15, -0.8], [4.15, -0.6, -1.9], [5.4, -1.9, -2.7], [7.0, -0.2, -3.0]], tour: [[1.5, 3.5]], prot: [[3.5, 5.0]] },
        { c: VERT, cles: [[0, 2.8, 2.6], [3.5, 2.6, 0.4], [7.0, 1.4, -1.4]] },
      ],
      bonus: [[0, 7.0, 2.0, 2.2, 'or']],
      tirs: [[1.0, 0, 1.5, 1], [3.8, 0, 4.6, -1]],
      evts: [[1.5, 'confettis', 0.35, -1.05], [1.5, 'etoile', -1.5, 1.0], [4.6, 'eclate', -0.6, -3.7]],
    },
    trois: {
      duree: 7.6,
      autos: [
        { c: BLEU, moi: true, cles: [[0, -1.6, 2.7], [1.2, 1.2, 0.8], [2.0, 1.7, -0.5], [2.8, 0.9, -1.6], [3.6, -0.5, -1.4], [4.6, -0.9, 0.2], [5.4, 1.2, 0.8], [7.6, 2.6, 2.6]], mu: [[0, 3], [2.0, 2], [2.8, 1], [3.6, 0], [5.4, 3]] },
        { c: ROUGE, cles: [[0, 2.6, -2.8], [2.2, 2.9, -1.2], [3.2, 1.6, -3.0], [5.2, -2.2, -2.8], [7.6, -2.8, 0.6]], tour: [[2.5, 4.5]], prot: [[4.5, 5.8]] },
      ],
      bonus: [[0, 5.4, 1.2, 0.8, 'or']],
      tirs: [[2.0, 0, 2.5, 1], [2.8, 0, 3.4, -1], [3.6, 0, 4.2, -1]],
      evts: [[1.2, 'refus', 1.2, 0.8], [2.5, 'confettis', 2.75, -1.45], [2.5, 'etoile', 1.7, -1.0], [3.4, 'eclate', -1.5, -3.7], [4.2, 'eclate', -3.7, -1.3], [5.4, 'prise', 1.2, 0.8]],
    },
    choc: {
      duree: 6.8,
      autos: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.4], [1.6, -0.3, 0.55], [2.4, 0.1, 0.0], [3.4, -0.4, -1.4], [4.2, 0.6, -2.0], [6.8, 2.6, -0.6]], mu: [[0, 0], [2.4, 3], [4.4, 2]] },
        { c: ROUGE, cles: [[0, 2.8, 1.8], [1.6, 0.5, 0.7], [2.1, 1.6, 1.4], [3.0, 2.6, 0.6], [4.8, 2.8, -1.4], [6.8, 1.4, -2.8]], tour: [[4.8, 6.8]] },
        { c: JAUNE, cles: [[0, -2.8, -2.6], [3.4, -2.6, 0.4], [6.8, -1.0, 2.6]] },
      ],
      bonus: [[0, 2.4, 0.1, 0.0, 'or']],
      tirs: [[4.4, 0, 4.8, 1]],
      evts: [[1.6, 'choc', 0.1, 0.62], [2.4, 'prise', 0.1, 0.0], [4.8, 'confettis', 2.8, -1.4], [4.8, 'etoile', 0.9, -2.0]],
    },
    bouclier: {
      duree: 7.2,
      autos: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.2], [1.2, -1.0, 0.8], [2.9, 0.2, -0.3], [4.6, 1.4, 0.9], [5.6, 2.0, 2.0], [7.2, 0.4, 2.9]], bulle: [[1.2, 2.9]], mu: [[0, 0], [5.6, 3], [6.0, 2]] },
        { c: ROUGE, cles: [[0, 2.6, -2.6], [2.0, 1.8, -1.9], [3.6, 0.6, -2.6], [5.0, -1.2, -1.8], [6.4, -2.0, 0.6], [7.2, -1.6, 1.8]], tour: [[6.4, 7.2]], mu: [[0, 2], [2.2, 1]] },
      ],
      bonus: [[0, 1.2, -1.0, 0.8, 'bleu'], [0, 5.6, 2.0, 2.0, 'or']],
      tirs: [[2.2, 1, 2.9, 0], [6.0, 0, 6.4, 1]],
      evts: [[1.2, 'prise', -1.0, 0.8], [2.9, 'pare', 0.2, -0.3], [5.6, 'prise', 2.0, 2.0], [6.4, 'confettis', -2.0, 0.6], [6.4, 'etoile', 1.6, 2.4]],
    },
    equipe: {
      duree: 7.0,
      autos: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.4], [1.6, -1.4, 1.2], [2.4, -0.6, 0.6], [4.0, 0.4, 1.8], [7.0, 2.4, 2.4]], mu: [[0, 2], [2.0, 1]] },
        { c: BLEU, cles: [[0, -0.6, 2.6], [1.8, -0.4, 0.1], [2.4, 0.2, -0.5], [4.4, 1.4, -2.0], [7.0, -0.8, -2.6]], mu: [[0, 3]] },
        { c: ROUGE, cles: [[0, 2.6, -2.6], [2.5, 0.95, -0.95], [4.5, 0.75, -1.15], [7.0, 2.6, -0.4]], tour: [[2.5, 4.5]], prot: [[4.5, 5.8]] },
        { c: ROUGE, cles: [[0, -2.6, -2.6], [3.0, -2.8, -0.4], [7.0, -1.2, 1.0]] },
      ],
      bonus: [[0, 7.0, 2.2, 0.6, 'or']],
      tirs: [[2.0, 0, 2.5, 2]],
      evts: [[2.5, 'confettis', 0.95, -0.95], [2.5, 'etoile', -1.0, 0.9]],
    },
  };

  // Une animation par niveau : la nouveauté du niveau, sinon la ruse qu'il demande.
  var PAR_NIVEAU = { 1: 'prendre', 2: 'tourbillon', 3: 'trois', 4: 'choc', 5: 'bouclier', 7: 'tourbillon', 8: 'prendre', 9: 'prendre',
    10: 'choc', 12: 'trois', 13: 'prendre', 15: 'bouclier', 16: 'bouclier', 18: 'tourbillon', 20: 'prendre' };
  function lecon(n) {
    var L = O.NIVEAUX[n - 1];
    if (L && L.eq) return 'equipe';
    return PAR_NIVEAU[n] || 'prendre';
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
  function cap(cles, t) {
    var q = position(cles, t), d = position(cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    return Math.abs(dx) + Math.abs(dy) < 0.002 ? -Math.PI / 2 : Math.atan2(dy, dx);
  }
  function tirsRestants(p, t) { var n = 0; (p.mu || []).forEach(function (m) { if (t >= m[0]) n = m[1]; }); return n; }

  var VIF = [];
  function css(i, a) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push([(h >> 16) & 255, (h >> 8) & 255, h & 255]); });
    var c = VIF[i];
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
  }
  var PAPIERS = ['#ff4f8b', '#ffd23f', '#3fd8ff', '#7dff6a', '#b57bff', '#ff8a3d', '#ffffff'];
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
  // Gerbe de papiers : n confettis lancés de (x, y), qui s'étalent et retombent (u de 0 à 1).
  function gerbe(ctx, s, x, y, u, n, r) {
    for (var i = 0; i < n; i++) {
      var a = i * 2.39996 + 0.4, v = 0.45 + ((i * 37) % 11) / 11 * 0.75;
      var d = r * s * v * (1 - (1 - u) * (1 - u)), px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + u * u * s * 0.4;
      ctx.save(); ctx.translate(px, py); ctx.rotate(i + u * 9 * (i % 2 ? 1 : -1));
      ctx.globalAlpha = Math.max(0, 1 - u * 0.85);
      ctx.fillStyle = PAPIERS[i % PAPIERS.length]; ctx.fillRect(-s * 0.06, -s * 0.035, s * 0.12, s * 0.07);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function auto(ctx, s, X, Y, p, t) {
    var q = position(p.cles, t), a = cap(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.36;
    var tour = dans(p.tour, t), prot = dans(p.prot, t), bulle = dans(p.bulle, t) >= 0, mu = tirsRestants(p, t);
    if (tour >= 0) a += tour * Math.PI * 8;
    // Ombre et lueur de couleur au sol.
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(x + s * 0.06, y + s * 0.08, r * 1.15, r * 1.0, a, 0, Math.PI * 2); ctx.fill();
    halo(ctx, x, y, r * 2.2, css(p.c).slice(5, -3), 0.25);
    var clignote = prot >= 0 && Math.sin(t * 30) < 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    if (clignote) ctx.globalAlpha = 0.45;
    // Boudin de caoutchouc tout autour, caisse de la couleur de l'auto, dossier et pilote.
    ctx.fillStyle = '#1a1b22';
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.18, r * 0.98, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.0, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.ellipse(r * 0.35, -r * 0.3, r * 0.35, r * 0.16, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(-r * 0.35, 0, r * 0.28, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c79a'; ctx.beginPath(); ctx.arc(-r * 0.05, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = css(p.c === BLEU ? 4 : 0); ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.26, Math.PI * 0.5, Math.PI * 1.5); ctx.fill();
    // Canon à confettis à l'avant quand il reste des tirs.
    if (mu > 0 && tour < 0) {
      ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 0.12); ctx.lineTo(r * 1.45, -r * 0.3); ctx.lineTo(r * 1.45, r * 0.3); ctx.lineTo(r * 0.55, r * 0.12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff6fcf'; ctx.fillRect(r * 1.3, -r * 0.32, r * 0.18, r * 0.64);
    }
    // Perche à l'arrière, avec son étincelle en haut.
    ctx.strokeStyle = '#c9ccd6'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.beginPath(); ctx.moveTo(-r * 0.75, 0); ctx.lineTo(-r * 1.05, 0); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
    if (Math.sin(t * 23 + p.c) > 0.6) { var sx = x - Math.cos(a) * r * 1.05, sy = y - Math.sin(a) * r * 1.05; halo(ctx, sx, sy, s * 0.16, '191,228,255', 0.9); }
    // Pastilles des tirs qui restent (au-dessus de l'auto).
    for (var k = 0; k < mu && tour < 0; k++) { ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x + (k - 1) * s * 0.17, y - r * 1.55, s * 0.065, 0, Math.PI * 2); ctx.fill(); }
    // Tourbillon : des confettis qui tournent autour.
    if (tour >= 0) {
      for (var i = 0; i < 12; i++) {
        var an = t * 7 + i * Math.PI / 6, rr = r * (1.3 + 0.25 * Math.sin(i * 2 + t * 5));
        ctx.save(); ctx.translate(x + Math.cos(an) * rr, y + Math.sin(an) * rr); ctx.rotate(an * 2);
        ctx.fillStyle = PAPIERS[i % PAPIERS.length]; ctx.fillRect(-s * 0.055, -s * 0.03, s * 0.11, s * 0.06); ctx.restore();
      }
    }
    if (bulle) {
      halo(ctx, x, y, r * 2.0, '143,246,255', 0.22);
      ctx.strokeStyle = 'rgba(160,250,255,' + (0.65 + 0.25 * Math.sin(t * 9)).toFixed(2) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r * 1.75, 0, Math.PI * 2); ctx.stroke();
    }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.5 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
    return { x: x, y: y, a: a, r: r };
  }

  function bonus(ctx, s, x, y, sorte, t) {
    var or = sorte === 'or', rgb = or ? '255,210,122' : '143,246,255';
    halo(ctx, x, y, s * 0.9, rgb, 0.45 + 0.15 * Math.sin(t * 6));
    ctx.strokeStyle = 'rgba(' + rgb + ',0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, s * 0.42, 0, Math.PI * 2); ctx.stroke();
    var b = Math.sin(t * 3) * s * 0.05;
    if (or) {
      ctx.fillStyle = '#ffd27a'; ctx.beginPath(); ctx.moveTo(x - s * 0.22, y - s * 0.06 + b); ctx.lineTo(x + s * 0.22, y - s * 0.17 + b); ctx.lineTo(x + s * 0.22, y + s * 0.17 + b); ctx.lineTo(x - s * 0.22, y + s * 0.06 + b); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ff6fcf'; ctx.fillRect(x + s * 0.17, y - s * 0.18 + b, s * 0.08, s * 0.36);
    } else {
      ctx.fillStyle = 'rgba(143,246,255,0.35)'; ctx.beginPath(); ctx.arc(x, y + b, s * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#dffcff'; ctx.lineWidth = 2.5; ctx.stroke();
    }
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.7, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // La nuit de la fête, des lumières lointaines.
    ctx.fillStyle = '#0b0820'; ctx.fillRect(0, 0, W, H);
    for (var b = 0; b < 30; b++) {
      var bx = (Math.sin(b * 12.9) * 0.5 + 0.5) * W, by = (Math.cos(b * 7.3) * 0.5 + 0.5) * H;
      halo(ctx, bx, by, 6, ['255,111,207', '255,210,122', '63,216,255'][b % 3], 0.5);
    }
    // Plancher d'acier, cercle peint, bord de caoutchouc rayé.
    var x0 = X(-BORD), y0 = Y(-BORD), L = BORD * 2 * s;
    ctx.fillStyle = '#3a3f52'; ctx.fillRect(x0, y0, L, L);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
    for (var g = -BORD; g < BORD; g += 0.5) {
      ctx.beginPath(); ctx.moveTo(X(g), y0); ctx.lineTo(X(g), y0 + L); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, Y(g)); ctx.lineTo(x0 + L, Y(g)); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,210,122,0.35)'; ctx.lineWidth = s * 0.12; ctx.beginPath(); ctx.arc(cx, cy, s * 2.6, 0, Math.PI * 2); ctx.stroke();
    halo(ctx, cx, cy, s * 3.5, '255,240,220', 0.12);
    ctx.strokeStyle = '#18181f'; ctx.lineWidth = s * 0.34; ctx.strokeRect(x0, y0, L, L);
    ctx.setLineDash([s * 0.4, s * 0.4]); ctx.strokeStyle = '#e8b83a'; ctx.lineWidth = s * 0.1; ctx.strokeRect(x0, y0, L, L); ctx.setLineDash([]);
    // Guirlande d'ampoules qui court autour.
    for (var k = 0; k < 40; k++) {
      var f = k / 40, cote = Math.floor(f * 4), u = f * 4 - cote, ax, ay, m = BORD + 0.35;
      if (cote === 0) { ax = -m + u * 2 * m; ay = -m; } else if (cote === 1) { ax = m; ay = -m + u * 2 * m; } else if (cote === 2) { ax = m - u * 2 * m; ay = m; } else { ax = -m; ay = m - u * 2 * m; }
      var allume = (k + Math.floor(t * 6)) % 3 === 0;
      ctx.fillStyle = allume ? ['#ffe49a', '#ff8fd8', '#8fe8ff'][k % 3] : 'rgba(255,240,200,0.3)';
      ctx.beginPath(); ctx.arc(X(ax), Y(ay), s * 0.07, 0, Math.PI * 2); ctx.fill();
      if (allume) halo(ctx, X(ax), Y(ay), s * 0.25, '255,230,170', 0.4);
    }
    // Poteaux de la grille du plafond.
    POTEAUX.forEach(function (c) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(X(c[0]) + s * 0.06, Y(c[1]) + s * 0.08, s * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d64a4a'; ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1]), s * 0.18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5f0e8'; ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1]), s * 0.09, 0, Math.PI * 2); ctx.fill();
    });
    // Bonus (faisceau d'annonce pendant la première demi-seconde).
    sc.bonus.forEach(function (bo) {
      if (t < bo[0] || t >= bo[1]) return;
      if (t < bo[0] + 0.5) halo(ctx, X(bo[2]), Y(bo[3]), s * 1.4, bo[4] === 'or' ? '255,210,122' : '143,246,255', 0.6);
      bonus(ctx, s, X(bo[2]), Y(bo[3]), bo[4], t);
    });
    // Autos.
    var places = [];
    sc.autos.forEach(function (p) { places.push(auto(ctx, s, X, Y, p, t)); });
    // Boules en vol : de la bouche du canon du tireur jusqu'à la cible (ou dans le vide, droit devant).
    sc.tirs.forEach(function (tr) {
      if (t < tr[0] || t >= tr[2]) return;
      var p = sc.autos[tr[1]], q0 = position(p.cles, tr[0]), a0 = cap(p.cles, tr[0]);
      var sx = q0[0] + Math.cos(a0) * 0.6, sy = q0[1] + Math.sin(a0) * 0.6, ex, ey;
      if (tr[3] >= 0) { var q1 = position(sc.autos[tr[3]].cles, tr[2]); ex = q1[0]; ey = q1[1]; }
      else { ex = sx + Math.cos(a0) * VITESSE_BOULE * (tr[2] - tr[0]); ey = sy + Math.sin(a0) * VITESSE_BOULE * (tr[2] - tr[0]); }
      var u = (t - tr[0]) / (tr[2] - tr[0]), bx2 = X(sx + (ex - sx) * u), by2 = Y(sy + (ey - sy) * u);
      for (var j = 1; j <= 5; j++) {
        var v = Math.max(0, u - j * 0.06);
        ctx.fillStyle = PAPIERS[j % PAPIERS.length]; ctx.globalAlpha = 1 - j * 0.16;
        ctx.fillRect(X(sx + (ex - sx) * v) - s * 0.05, Y(sy + (ey - sy) * v) - s * 0.03, s * 0.1, s * 0.06);
      }
      ctx.globalAlpha = 1;
      halo(ctx, bx2, by2, s * 0.45, css(p.c).slice(5, -3), 0.6);
      ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.arc(bx2, by2, s * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx2, by2, s * 0.08, 0, Math.PI * 2); ctx.fill();
    });
    // Évènements : gerbe de confettis, étoile d'or (un point), choc, bulle qui arrête, prise, refus.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.2) return;
      var u = (t - ev[0]) / 1.2, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'confettis') gerbe(ctx, s, x, y, u, 34, 1.6);
      else if (ev[1] === 'eclate') gerbe(ctx, s, x, y, Math.min(1, u * 1.4), 12, 0.7);
      else if (ev[1] === 'etoile') etoile(ctx, x, y - s * (0.6 + u * 0.9), s * 0.3 * (1 - u * 0.3), 'rgba(255,207,58,' + (1 - u * 0.7).toFixed(2) + ')');
      else if (ev[1] === 'choc' || ev[1] === 'pare') {
        ctx.strokeStyle = ev[1] === 'choc' ? 'rgba(255,241,184,' + (1 - u).toFixed(2) + ')' : 'rgba(160,250,255,' + (1 - u).toFixed(2) + ')';
        ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var ang = a * Math.PI / 4 + 0.3, r0 = s * (0.2 + u * 0.5), r1 = r0 + s * 0.35; ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else if (ev[1] === 'prise') {
        ctx.strokeStyle = 'rgba(255,236,170,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.4 + u * 1.4), 0, Math.PI * 2); ctx.stroke();
      } else if (ev[1] === 'refus' && u < 0.6) {
        // Le bonus reste à sa place : il tremble un peu sous l'auto qui a encore des tirs.
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 - u).toFixed(2) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x + Math.sin(t * 60) * 2, y, s * 0.55, 0, Math.PI * 2); ctx.stroke();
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
