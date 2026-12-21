/*
 * 70-lecons (Robots en Kit) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Un atelier de nuit : une étagère de six bacs en haut, les établis en bas (des voyants : un par
 * pièce de la commande) ; mon mécanicien porte un anneau blanc.
 *  commande : la commande s'affiche en grand puis se cache ; je cours chercher ses trois pièces une à une et
 *             les pose sur mon établi ; le robot s'allume.
 *  echange  : j'ai pris une pièce qui n'est pas dans la commande : devant un autre bac, je l'échange ; le
 *             mécanicien rouge, lui, pose une mauvaise pièce : son établi se vide.
 *  charge   : le rouge revient avec une pièce ; je le bouscule, il culbute et la lâche ; je la ramasse.
 *  equipe   : mon coéquipier et moi partageons l'établi : chacun sa pièce, le robot s'allume plus vite.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, JAUNE = 3;
  // Bacs de l'étagère (x) et la sorte de chacun ; on les atteint par en dessous (y = ACCES).
  var BACS = [-3.75, -2.25, -0.75, 0.75, 2.25, 3.75], SORTES = [0, 1, 2, 3, 4, 5], ETAGERE = -1.55, ACCES = -0.55;
  function bac(i) { return [BACS[i], ACCES]; }

  // mecas : { c, moi, cles: [[t, x, y]], porte: [[t0, t1, sorte]], charges: [[t0, t1]], culbutes: [[t0, t1]] } ;
  // bancs : { c, x, y, n (voyants), poses: [t…] (une pièce posée), rate: t, fini: t } ;
  // carte : { t0, t1, sortes } (la commande montrée) ; sol : [[t0, t1, sorte, x, y]] (pièces par terre) ;
  // evts : [t, 'choc' | 'flash' | 'rate' | 'fini' | 'echange', x, y].
  var SCRIPTS = {
    commande: {
      duree: 11,
      carte: { t0: 0.1, t1: 2.3, sortes: [0, 2, 5] },
      mecas: [
        { c: BLEU, moi: true, cles: [[0, 0, 2.3], [1.0, 0, 2.2], [2.6, bac(0)[0], ACCES], [2.9, bac(0)[0], ACCES], [4.6, -0.3, 2.25], [4.9, -0.3, 2.25],
          [6.0, bac(2)[0], ACCES], [6.3, bac(2)[0], ACCES], [7.4, 0, 2.25], [7.7, 0, 2.25], [8.8, bac(5)[0], ACCES], [9.1, bac(5)[0], ACCES], [10.3, 0.3, 2.25], [11, 0.3, 2.25]],
          porte: [[2.8, 4.75, 0], [6.2, 7.55, 2], [9.0, 10.4, 5]] },
        { c: ROUGE, cles: [[0, -5.2, 2.2], [3.0, bac(0)[0] - 0.4, ACCES], [3.3, bac(0)[0] - 0.4, ACCES], [5.4, -5.2, 2.25], [5.7, -5.2, 2.25], [7.6, bac(2)[0] - 0.2, ACCES], [7.9, bac(2)[0] - 0.2, ACCES], [10.2, -5.2, 2.25], [11, -5.2, 2.25]],
          porte: [[3.2, 5.55, 0], [7.8, 10.3, 2]] },
      ],
      bancs: [{ c: BLEU, x: 0, y: 3.35, n: 3, poses: [4.75, 7.55, 10.4], fini: 10.4 }, { c: ROUGE, x: -5.2, y: 3.35, n: 3, poses: [5.55, 10.3] }],
      evts: [[4.75, 'flash', 0, 3.1], [7.55, 'flash', 0, 3.1], [10.4, 'fini', 0, 3.1]],
    },
    echange: {
      duree: 9.6,
      carte: { t0: 0.1, t1: 2.1, sortes: [1, 4, 3] },
      mecas: [
        { c: BLEU, moi: true, cles: [[0, 0.2, 2.3], [1.6, bac(2)[0], ACCES], [1.9, bac(2)[0], ACCES], [2.4, -0.4, 0.2], [3.4, bac(4)[0], ACCES], [3.8, bac(4)[0], ACCES],
          [5.4, 0.2, 2.25], [5.7, 0.2, 2.25], [7.0, bac(1)[0], ACCES], [7.3, bac(1)[0], ACCES], [8.6, -0.2, 2.25], [9.6, -0.2, 2.25]],
          porte: [[1.8, 3.6, 2], [3.6, 5.55, 4], [7.2, 8.7, 1]] },
        { c: ROUGE, cles: [[0, -5.0, 2.2], [1.8, bac(0)[0], ACCES], [2.1, bac(0)[0], ACCES], [4.4, -5.0, 2.25], [5.0, -5.0, 2.25], [6.8, -4.6, 0.6], [9.6, -4.4, 0.4]],
          porte: [[2.0, 4.5, 0]] },
      ],
      bancs: [{ c: BLEU, x: 0, y: 3.35, n: 3, poses: [5.55, 8.7] }, { c: ROUGE, x: -5.0, y: 3.35, n: 3, poses: [], rate: 4.5 }],
      evts: [[3.6, 'echange', bac(4)[0], ACCES - 0.3], [4.5, 'rate', -5.0, 3.1], [5.55, 'flash', 0.2, 3.1], [8.7, 'flash', -0.2, 3.1]],
    },
    charge: {
      duree: 7.4,
      mecas: [
        { c: BLEU, moi: true, cles: [[0, 2.6, 2.2], [1.5, 1.3, 1.4], [1.8, 1.0, 1.2], [2.2, 0.15, 0.75], [3.0, -0.2, 0.9], [3.3, -0.2, 0.9], [5.0, 0.1, 2.25], [5.3, 0.1, 2.25], [7.4, 0.8, 1.6]],
          charges: [[1.8, 2.2]], porte: [[3.2, 5.15, 3]] },
        { c: ROUGE, cles: [[0, 2.2, ACCES], [1.0, 1.2, 0.2], [2.2, -0.1, 0.6], [2.9, -0.9, 0.75], [3.6, -0.9, 0.75], [5.2, -2.6, ACCES], [7.4, -3.4, ACCES]],
          porte: [[0, 2.2, 3]], culbutes: [[2.2, 2.9]] },
        { c: JAUNE, cles: [[0, 5.0, 2.2], [3.0, bac(5)[0], ACCES], [3.4, bac(5)[0], ACCES], [7.4, 5.2, 2.25]], porte: [[3.2, 7.4, 5]] },
      ],
      sol: [[2.2, 3.2, 3, -0.3, 0.9]],
      bancs: [{ c: BLEU, x: 0, y: 3.35, n: 3, poses: [5.15] }, { c: ROUGE, x: -5.2, y: 3.35, n: 3, poses: [] }, { c: JAUNE, x: 5.2, y: 3.35, n: 3, poses: [] }],
      evts: [[2.2, 'choc', -0.05, 0.65], [5.15, 'flash', 0.1, 3.1]],
    },
    equipe: {
      duree: 8.6,
      carte: { t0: 0.1, t1: 2.1, sortes: [0, 3, 4, 2] },
      mecas: [
        { c: BLEU, moi: true, cles: [[0, -0.6, 2.3], [2.0, bac(0)[0], ACCES], [2.3, bac(0)[0], ACCES], [4.0, -0.5, 2.25], [4.3, -0.5, 2.25], [5.6, bac(2)[0], ACCES], [5.9, bac(2)[0], ACCES], [7.4, -0.3, 2.25], [8.6, -0.3, 2.25]],
          porte: [[2.2, 4.15, 0], [5.8, 7.55, 2]] },
        { c: BLEU, cles: [[0, 0.8, 2.3], [1.8, bac(3)[0], ACCES], [2.1, bac(3)[0], ACCES], [3.6, 0.6, 2.25], [3.9, 0.6, 2.25], [5.4, bac(4)[0], ACCES], [5.7, bac(4)[0], ACCES], [7.1, 0.5, 2.25], [8.6, 0.5, 2.25]],
          porte: [[2.0, 3.75, 3], [5.6, 7.25, 4]] },
        { c: ROUGE, cles: [[0, 5.2, 2.2], [2.6, bac(4)[0] + 0.3, ACCES], [2.9, bac(4)[0] + 0.3, ACCES], [5.4, 5.0, 2.25], [8.6, 4.6, 1.2]], porte: [[2.8, 5.5, 4]] },
      ],
      bancs: [{ c: BLEU, x: 0, y: 3.35, n: 4, poses: [3.75, 4.15, 7.25, 7.55], fini: 7.55 }, { c: ROUGE, x: 5.2, y: 3.35, n: 4, poses: [5.5] }],
      evts: [[3.75, 'flash', 0.6, 3.1], [4.15, 'flash', -0.5, 3.1], [7.25, 'flash', 0.5, 3.1], [7.55, 'fini', 0, 3.1]],
    },
  };

  function lecon(n) {
    if (n === 1) return 'commande';
    if (n === 2) return 'echange';
    if (n === 3) return 'charge';
    var L = O.NIVEAUX[n - 1];
    if (L && L.eq) return 'equipe';
    return ['charge', 'commande', 'echange'][n % 3];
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
  function porte(l, t) { if (!l) return -1; for (var i = 0; i < l.length; i++) if (t >= l[i][0] && t < l[i][1]) return l[i][2]; return -1; }
  // Cap d'un mécanicien (vers où il va ; s'il s'arrête, vers où il allait).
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
  function halo(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  function rect(ctx, x, y, l, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + l, y, x + l, y + h, r); ctx.arcTo(x + l, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + l, y, r); ctx.closePath();
  }
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }

  function mecano(ctx, s, X, Y, p, t) {
    var q = position(p.cles, t), a = cap(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3;
    var ch = dans(p.charges, t), cu = dans(p.culbutes, t), pk = porte(p.porte, t);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + s * 0.05, y + s * 0.07, r * 1.05, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    halo(ctx, x, y, r * (ch >= 0 ? 3.2 : 2.2), css(p.c).slice(5, -3), ch >= 0 ? 0.55 : 0.28);
    if (ch >= 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = css(p.c, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + (cu >= 0 ? cu * Math.PI * 2 : 0));
    var sc = cu >= 0 ? 1 + Math.sin(cu * Math.PI) * 0.25 : 1;
    ctx.scale(sc, sc);
    // Épaules (salopette de la couleur de l'équipe), bras tendus s'il porte, casque rond et lunettes.
    var l = ch >= 0 ? 1.15 : 1;
    ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r * 1.05 * l, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.8 * l); ctx.lineTo(-r * 0.3, r * 0.8 * l); ctx.stroke();
    if (pk >= 0) { ctx.fillStyle = css(p.c); ctx.fillRect(r * 0.3, -r * 0.75, r * 0.85, r * 0.26); ctx.fillRect(r * 0.3, r * 0.49, r * 0.85, r * 0.26); }
    ctx.fillStyle = '#f2f3f7'; ctx.beginPath(); ctx.arc(r * 0.08, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7fe8ff'; ctx.fillRect(r * 0.36, -r * 0.3, r * 0.16, r * 0.6);
    ctx.restore();
    if (pk >= 0) F.pieces.dessiner(ctx, pk, x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5, s * 0.62);
    if (cu >= 0) for (var e = 0; e < 3; e++) { var an = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.4, y + Math.sin(an) * r * 1.4, r * 0.3, '#fff3a8'); }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
  }

  function etabli(ctx, s, X, Y, b, t) {
    var x = X(b.x), y = Y(b.y), l = s * 2.4, h = s * 0.8;
    var poses = 0; b.poses.forEach(function (p) { if (t >= p) poses++; });
    var fini = b.fini !== undefined && t >= b.fini, rate = b.rate !== undefined && t >= b.rate && t < b.rate + 1.2;
    halo(ctx, x, y, s * 1.8, css(b.c).slice(5, -3), fini ? 0.55 : 0.25);
    ctx.fillStyle = '#4a5064'; rect(ctx, x - l / 2, y - h / 2, l, h, 6); ctx.fill();
    ctx.strokeStyle = css(b.c); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - l / 2 + 4, y - h / 2); ctx.lineTo(x + l / 2 - 4, y - h / 2); ctx.stroke();
    // Voyants, un par pièce : allumés pour les pièces posées.
    for (var i = 0; i < b.n; i++) {
      var vx = x + (i - (b.n - 1) / 2) * s * 0.42, vy = y - h * 0.1, c;
      if (fini) c = Math.sin(t * 20 + i) > 0 ? '#ffffff' : css(b.c);
      else if (rate) c = Math.sin(t * 22) > 0 ? '#ff4f5e' : '#5a1018';
      else c = i < poses ? css(b.c) : '#30364a';
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(vx, vy, s * 0.13, 0, Math.PI * 2); ctx.fill();
    }
    // Le robot sur l'établi : il grandit avec les pièces posées, s'allume quand il est fini.
    var etapes = rate ? 0 : fini ? 4 : Math.round(poses * 4 / b.n);
    if (etapes > 0) {
      var ry = y + h * 0.15;
      ctx.fillStyle = '#9aa3b8';
      ctx.fillRect(x - s * 0.25, ry, s * 0.5, s * 0.12);
      if (etapes > 1) ctx.fillRect(x - s * 0.18, ry - s * 0.28, s * 0.36, s * 0.3);
      if (etapes > 2) { ctx.fillRect(x - s * 0.32, ry - s * 0.24, s * 0.1, s * 0.22); ctx.fillRect(x + s * 0.22, ry - s * 0.24, s * 0.1, s * 0.22); }
      if (etapes > 3) { ctx.fillRect(x - s * 0.13, ry - s * 0.5, s * 0.26, s * 0.2); ctx.fillStyle = fini ? '#ffffff' : css(b.c); ctx.fillRect(x - s * 0.09, ry - s * 0.44, s * 0.18, s * 0.06); }
    }
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.6, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Le sol de béton de l'atelier, ses dalles et ses flaques de lumière chaude.
    ctx.fillStyle = '#2d3242'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(15,18,28,0.6)'; ctx.lineWidth = 2;
    for (var g = -8; g <= 8; g += 2) { ctx.beginPath(); ctx.moveTo(X(g), 0); ctx.lineTo(X(g), H); ctx.stroke(); }
    for (g = -4; g <= 4; g += 2) { ctx.beginPath(); ctx.moveTo(0, Y(g)); ctx.lineTo(W, Y(g)); ctx.stroke(); }
    halo(ctx, X(-3), Y(1), s * 2.4, '255,200,130', 0.1);
    halo(ctx, X(3.5), Y(1.5), s * 2.4, '160,190,255', 0.1);
    // Bande jaune et noire au bord du haut, puis l'étagère et ses bacs (une pièce modèle au-dessus de chacun).
    for (var z = 0; z < W; z += 22) { ctx.fillStyle = (z / 22) % 2 ? '#1c1d22' : '#ffc533'; ctx.fillRect(z, 0, 22, s * 0.18); }
    var ex = X(BACS[0]) - s * 0.85, el = X(BACS[5]) - X(BACS[0]) + s * 1.7;
    ctx.fillStyle = '#151824'; rect(ctx, ex + 4, Y(ETAGERE) - s * 0.62 + 5, el, s * 1.24, 8); ctx.fill();
    ctx.fillStyle = '#5a6175'; rect(ctx, ex, Y(ETAGERE) - s * 0.62, el, s * 1.24, 8); ctx.fill();
    BACS.forEach(function (bx, i) {
      var col = F.pieces.COULEURS[SORTES[i]], rgb = ((col >> 16) & 255) + ',' + ((col >> 8) & 255) + ',' + (col & 255);
      halo(ctx, X(bx), Y(ETAGERE), s * 0.95, rgb, 0.35);
      ctx.fillStyle = 'rgba(' + rgb + ',0.55)'; rect(ctx, X(bx) - s * 0.62, Y(ETAGERE) - s * 0.5, s * 1.24, s * 1.0, 5); ctx.fill();
      ctx.strokeStyle = 'rgb(' + rgb + ')'; ctx.lineWidth = 2; ctx.stroke();
      F.pieces.dessiner(ctx, SORTES[i], X(bx), Y(ETAGERE) + Math.sin(t * 2 + i) * 2, s * 0.78);
    });
    // Établis, pièces par terre, mécaniciens.
    (sc.bancs || []).forEach(function (b) { etabli(ctx, s, X, Y, b, t); });
    (sc.sol || []).forEach(function (p) {
      if (t < p[0] || t >= p[1]) return;
      var col = F.pieces.COULEURS[p[2]], rgb = ((col >> 16) & 255) + ',' + ((col >> 8) & 255) + ',' + (col & 255);
      halo(ctx, X(p[3]), Y(p[4]), s * 0.6, rgb, 0.5);
      F.pieces.dessiner(ctx, p[2], X(p[3]), Y(p[4]), s * 0.6);
    });
    sc.mecas.forEach(function (p) { mecano(ctx, s, X, Y, p, t); });
    // Évènements : choc, pièce posée, robot allumé, commande ratée, échange.
    (sc.evts || []).forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.0) return;
      var u = (t - ev[0]) / 1.0, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'choc' || ev[1] === 'rate') {
        ctx.strokeStyle = ev[1] === 'choc' ? 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')' : 'rgba(255,79,94,' + (1 - u).toFixed(2) + ')';
        ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var ang = a * Math.PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * 0.35; ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else if (ev[1] === 'flash' || ev[1] === 'echange') {
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * (ev[1] === 'echange' ? 0.9 : 1.3)), 0, Math.PI * 2); ctx.stroke();
      } else if (ev[1] === 'fini') {
        for (var c = 0; c < 14; c++) {
          var an = c * 0.45 + 0.2, d = s * (0.3 + u * 2.0);
          ctx.fillStyle = '#' + ('00000' + F.pieces.COULEURS[c % 10].toString(16)).slice(-6);
          ctx.globalAlpha = 1 - u; ctx.fillRect(x + Math.cos(an) * d - 3, y + Math.sin(an) * d * 0.7 - s * u * 0.8 - 3, 6, 6); ctx.globalAlpha = 1;
        }
      }
    });
    // La commande : une carte en grand au milieu, puis elle se cache (il faut la retenir).
    var cm = sc.carte;
    if (cm && t >= cm.t0 && t < cm.t1) {
      var n = cm.sortes.length, tc = s * 1.15, lc = n * tc + s * 0.6, hc = tc + s * 0.75, xc = cx - lc / 2, yc = Y(-3.0);
      var ouvre = Math.min(1, (t - cm.t0) / 0.2) * Math.min(1, (cm.t1 - t) / 0.2);
      ctx.save(); ctx.globalAlpha = ouvre;
      ctx.fillStyle = 'rgba(10,12,26,0.92)'; rect(ctx, xc, yc, lc, hc, 12); ctx.fill();
      ctx.strokeStyle = '#ffe17f'; ctx.lineWidth = 3; ctx.stroke();
      cm.sortes.forEach(function (sorte, i) { F.pieces.dessiner(ctx, sorte, xc + s * 0.3 + (i + 0.5) * tc, yc + s * 0.25 + tc / 2, tc * 0.88); });
      // Barre qui se vide.
      var f = 1 - (t - cm.t0) / (cm.t1 - cm.t0);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(xc + s * 0.3, yc + hc - s * 0.32, lc - s * 0.6, s * 0.12);
      ctx.fillStyle = '#ffe17f'; ctx.fillRect(xc + s * 0.3, yc + hc - s * 0.32, (lc - s * 0.6) * f, s * 0.12);
      ctx.restore();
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
