/*
 * 70-lecons (Noyau Néon) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Un toit sombre sous la pluie, parapet au néon, quatre caissons dans les coins ; mon coureur porte
 * un anneau blanc ; le noyau est une boule de lumière bleu-vert.
 *  prendre : le noyau attend sur son socle ; je le prends et je m'éloigne, des points montent de moi.
 *  charge  : le porteur rouge court ; je le charge, il culbute, le noyau roule, je suis le premier dessus.
 *  zone    : un anneau rose clignote, la zone s'allume ; j'y porte le noyau, mes points montent deux par deux.
 *  passe   : je charge mon coéquipier porteur : il me passe le noyau sans tomber.
 *  equipe  : mon coéquipier porte le noyau ; je renverse le rouge qui s'approche de lui.
 *  fuir    : je viens de prendre le noyau, une bulle me protège : la charge du rouge ne fait rien.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, JAUNE = 3;
  var BORD = 4.0;                                   // demi-côté du toit dessiné
  var CAISSONS = [[-3.1, -3.1], [3.1, -3.1], [-3.1, 3.1], [3.1, 3.1]];

  // coureurs : { c, moi, cles: [[t, x, y]], charges: [[t0, t1]], culbutes: [[t0, t1]] } ;
  // noyau : { cles: [[t, x, y]] (quand il est libre), porte: [[t0, t1, coureur]] } ;
  // zone : { x, y, r, a (annonce), on (allumée) } ; bulles : [[coureur, t0, t1]] ;
  // evts : [t, 'etoile' | 'choc' | 'flash' | 'rate', x, y].
  var SCRIPTS = {
    prendre: {
      duree: 6.4,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 3.0], [1.2, 0, 0.35], [2.4, -1.4, 1.8], [4.0, -2.6, 0.6], [6.4, -2.4, -1.3]] },
        { c: ROUGE, cles: [[0, 0.5, -3.0], [1.2, 0.3, -1.2], [2.6, -0.6, 0.2], [4.2, -1.4, 0.4], [6.4, -1.4, -0.6]] },
      ],
      noyau: { cles: [[0, 0, 0]], porte: [[1.2, 6.4, 0]] },
      socle: 1.2,
      evts: [[1.2, 'flash', 0, 0]],
    },
    charge: {
      duree: 6.8,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -2.4, 1.6], [1.6, -1.1, 0.75], [1.8, -0.9, 0.7], [2.2, 0.1, 0.25], [2.6, 0.6, 0.0], [3.4, 2.15, -0.6], [4.6, 1.2, -2.2], [6.8, -1.4, -2.6]], charges: [[1.8, 2.2]] },
        { c: ROUGE, cles: [[0, 1.6, -1.6], [1.6, 0.8, -0.2], [2.2, 0.7, 0.0], [2.8, 1.7, -0.5], [3.6, 1.8, -0.5], [5.0, 1.2, -1.2], [6.8, -0.2, -1.6]], culbutes: [[2.2, 2.9]] },
      ],
      noyau: { cles: [[2.2, 1.05, -0.05], [3.0, 2.15, -0.6], [6.8, 2.15, -0.6]], porte: [[0, 2.2, 1], [3.4, 6.8, 0]] },
      evts: [[2.2, 'choc', 0.7, 0], [3.4, 'flash', 2.15, -0.6]],
    },
    zone: {
      duree: 7.4,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1.8, 1.8], [1.6, -1.0, 0.8], [3.2, 1.5, -0.9], [5.0, 2.0, -1.4], [7.4, 1.5, -1.0]] },
        { c: ROUGE, cles: [[0, 2.8, 2.4], [2.0, 1.4, 1.6], [4.0, 0.0, 0.6], [5.6, 0.6, -0.1], [7.4, 0.2, 0.2]] },
        { c: JAUNE, cles: [[0, -2.2, -2.8], [3.0, -1.6, -1.8], [7.4, -0.6, -2.6]] },
      ],
      noyau: { cles: [[0, 0, 0]], porte: [[0, 7.4, 0]] },
      zone: { x: 1.8, y: -1.2, r: 1.3, a: 0.6, on: 2.2 },
      evts: [],
    },
    passe: {
      duree: 6.2,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1.8, 1.8], [1.6, -0.5, 0.9], [2.0, -0.3, 0.7], [2.4, 0.3, 0.35], [3.6, -0.8, -0.6], [6.2, -2.2, -1.8]], charges: [[2.0, 2.4]] },
        { c: BLEU, cles: [[0, 1.4, -0.6], [2.0, 0.7, 0.15], [2.4, 0.75, 0.1], [6.2, 2.2, -1.4]] },
        { c: ROUGE, cles: [[0, 2.8, 2.6], [3.0, 1.6, 1.0], [6.2, -0.4, -0.2]] },
      ],
      noyau: { cles: [[0, 0, 0]], porte: [[0, 2.4, 1], [2.4, 6.2, 0]] },
      evts: [[2.4, 'flash', 0.5, 0.25]],
    },
    equipe: {
      duree: 7.0,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1.6, 1.6], [1.8, -0.1, 0.0], [2.2, 0.1, -0.2], [2.6, 0.55, -1.0], [3.2, 0.7, -1.1], [7.0, 1.4, -0.8]], charges: [[2.2, 2.6]] },
        { c: BLEU, cles: [[0, 0.4, 0.2], [2.6, 1.7, -1.4], [4.4, 2.3, -2.1], [7.0, 2.4, -2.4]] },
        { c: ROUGE, cles: [[0, -2.6, -1.8], [2.6, 0.75, -1.45], [3.3, 0.5, -2.9], [4.0, 0.5, -2.9], [7.0, -0.9, -1.6]], culbutes: [[2.6, 3.3]] },
        { c: ROUGE, cles: [[0, 2.6, 2.4], [3.0, 1.6, 1.4], [7.0, 0.4, 0.8]] },
      ],
      noyau: { cles: [[0, 0, 0]], porte: [[0, 7.0, 1]] },
      evts: [[2.6, 'choc', 0.75, -1.45], [3.4, 'etoile', 0.6, -1.0]],
    },
    fuir: {
      duree: 6.6,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1.0, 2.0], [1.0, 0.6, 0.7], [2.6, -0.6, -0.8], [4.4, -2.4, -1.6], [6.6, -3.0, 0.6]] },
        { c: ROUGE, cles: [[0, 2.6, -0.6], [1.2, 1.6, 0.0], [1.4, 1.4, 0.1], [1.7, 0.55, 0.15], [2.0, 0.85, 0.2], [4.0, -0.6, -0.6], [6.6, -2.0, -0.8]], charges: [[1.4, 1.7]] },
      ],
      noyau: { cles: [[0, 0.75, 0.6]], porte: [[1.0, 6.6, 0]] },
      bulles: [[0, 1.0, 2.5]],
      evts: [[1.0, 'flash', 0.6, 0.7], [1.7, 'rate', 0.3, 0.2]],
    },
  };

  function lecon(n) {
    if (n === 1) return 'prendre';
    if (n === 2) return 'charge';
    if (n === 3) return 'zone';
    if (n === 6) return 'passe';                 // le niveau qui présente le coéquipier
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return ['charge', 'fuir', 'zone'][n % 3];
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
  // Cap d'un coureur (vers où il va ; s'il s'arrête, vers où il allait).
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
  function losange(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.6, y); ctx.closePath(); ctx.fill();
  }
  function halo(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Qui porte le noyau à l'instant t (−1 : il est libre).
  function porteur(sc, t) {
    var l = sc.noyau.porte || [];
    for (var i = 0; i < l.length; i++) if (t >= l[i][0] && t < l[i][1]) return l[i][2];
    return -1;
  }

  function coureur(ctx, s, X, Y, p, t, porte, bulle) {
    var q = position(p.cles, t), a = cap(p.cles, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3;
    var ch = dans(p.charges, t), cu = dans(p.culbutes, t);
    // Ombre.
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + s * 0.05, y + s * 0.07, r * 1.05, r * 0.9, 0, 0, Math.PI * 2); ctx.fill();
    // Lueur de la couleur de l'équipe au sol (comme le néon du jeu).
    var rgb = css(p.c).slice(5, -3);
    halo(ctx, x, y, r * (ch >= 0 ? 3.2 : 2.2), rgb, ch >= 0 ? 0.55 : 0.28);
    if (ch >= 0) {
      // Traînée de la charge.
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = css(p.c, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + (cu >= 0 ? cu * Math.PI * 2 : 0));
    var sc = cu >= 0 ? 1 + Math.sin(cu * Math.PI) * 0.25 : 1;
    ctx.scale(sc, sc);
    // Épaules (la gauche en avant pendant la charge), sac, tête et visière lumineuse.
    var l = ch >= 0 ? 1.15 : 1;
    ctx.fillStyle = '#2a2e3d'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.78, r * 1.05 * l, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1b1d26'; ctx.beginPath(); ctx.ellipse(-r * 0.55, 0, r * 0.3, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = css(p.c); ctx.lineWidth = Math.max(2.5, s * 0.06);
    ctx.beginPath(); ctx.moveTo(-r * 0.15, -r * 0.85 * l); ctx.lineTo(r * 0.25, r * 0.85 * l); ctx.stroke();
    ctx.fillStyle = '#16171e'; ctx.beginPath(); ctx.arc(r * 0.08, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = css(p.c); ctx.lineWidth = Math.max(2.5, s * 0.07);
    ctx.beginPath(); ctx.arc(r * 0.08, 0, r * 0.42, -0.9, 0.9); ctx.stroke();
    // Bras tendus quand il porte le noyau.
    if (porte) { ctx.fillStyle = '#2a2e3d'; ctx.fillRect(r * 0.3, -r * 0.75, r * 0.75, r * 0.26); ctx.fillRect(r * 0.3, r * 0.49, r * 0.75, r * 0.26); }
    ctx.restore();
    // Étoiles de la culbute.
    if (cu >= 0) for (var e = 0; e < 3; e++) { var an = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.4, y + Math.sin(an) * r * 1.4, r * 0.3, '#fff3a8'); }
    if (bulle) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.55 + 0.25 * Math.sin(t * 12)).toFixed(2) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r * 2.0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
    return { x: x, y: y, a: a, r: r };
  }

  function noyau(ctx, s, x, y, t) {
    var r = s * 0.2;
    halo(ctx, x, y, s * 0.95, '143,244,255', 0.5 + 0.12 * Math.sin(t * 6));
    ctx.fillStyle = '#8ff4ff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(217,168,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * 0.6, t * 2.3, 0, Math.PI * 2); ctx.stroke();
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.6, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // La rue loin en dessous, puis le toit : dalles sombres et mouillées.
    ctx.fillStyle = '#07060f'; ctx.fillRect(0, 0, W, H);
    for (var b = 0; b < 26; b++) {
      var bx = (Math.sin(b * 12.9) * 0.5 + 0.5) * W, by = (Math.cos(b * 7.3) * 0.5 + 0.5) * H;
      ctx.fillStyle = ['rgba(46,242,255,0.5)', 'rgba(255,59,212,0.5)', 'rgba(255,240,74,0.45)'][b % 3];
      ctx.fillRect(bx, by, 2, 2);
    }
    var x0 = X(-BORD), y0 = Y(-BORD), L = BORD * 2 * s;
    ctx.fillStyle = '#171827'; ctx.fillRect(x0, y0, L, L);
    ctx.strokeStyle = 'rgba(120,130,180,0.13)'; ctx.lineWidth = 1;
    for (var g = -BORD + 1; g < BORD; g += 1) {
      ctx.beginPath(); ctx.moveTo(X(g), y0); ctx.lineTo(X(g), y0 + L); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, Y(g)); ctx.lineTo(x0 + L, Y(g)); ctx.stroke();
    }
    // Flaques qui reflètent les néons.
    halo(ctx, X(-1.8), Y(2.4), s * 1.1, '255,59,212', 0.12);
    halo(ctx, X(2.2), Y(-0.6), s * 1.2, '46,242,255', 0.1);
    // Parapet au néon.
    ctx.strokeStyle = '#2b2d40'; ctx.lineWidth = s * 0.22; ctx.strokeRect(x0, y0, L, L);
    ctx.strokeStyle = 'rgba(46,242,255,0.85)'; ctx.lineWidth = 2; ctx.strokeRect(x0 + s * 0.06, y0 + s * 0.06, L - s * 0.12, L - s * 0.12);
    // Caissons des coins.
    CAISSONS.forEach(function (c) {
      var w = s * 0.7;
      ctx.fillStyle = '#0d0e16'; ctx.fillRect(X(c[0]) - w / 2 + s * 0.06, Y(c[1]) - w / 2 + s * 0.08, w, w);
      ctx.fillStyle = '#34374a'; ctx.fillRect(X(c[0]) - w / 2, Y(c[1]) - w / 2, w, w);
      ctx.strokeStyle = '#1e2030'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1]), w * 0.3, 0, Math.PI * 2); ctx.stroke();
    });
    // Zone de puissance : annonce qui clignote, puis le cercle allumé.
    var z = sc.zone;
    if (z && t >= z.a) {
      if (t < z.on) {
        if (Math.sin(t * 18) > 0) { ctx.strokeStyle = 'rgba(255,47,214,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(z.x), Y(z.y), z.r * s, 0, Math.PI * 2); ctx.stroke(); }
        var f = (t - z.a) / (z.on - z.a);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(z.x), Y(z.y), z.r * s * (1 + (1 - f) * 1.4), 0, Math.PI * 2); ctx.stroke();
      } else {
        halo(ctx, X(z.x), Y(z.y), z.r * s, '255,47,214', 0.42);
        ctx.strokeStyle = '#ff2fd6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X(z.x), Y(z.y), z.r * s, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // Socle du noyau au milieu.
    ctx.fillStyle = '#2c2f3a'; ctx.beginPath();
    for (var k = 0; k < 6; k++) { var an = k * Math.PI / 3; ctx[k ? 'lineTo' : 'moveTo'](X(Math.cos(an) * 0.55), Y(Math.sin(an) * 0.55)); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = sc.socle && t < sc.socle ? '#8ff4ff' : 'rgba(143,244,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    // Coureurs, puis le noyau (dans les mains du porteur, sinon là où il roule).
    var qui = porteur(sc, t), places = [];
    sc.coureurs.forEach(function (p, i) {
      var bulle = false;
      (sc.bulles || []).forEach(function (bl) { if (bl[0] === i && t >= bl[1] && t < bl[2]) bulle = true; });
      places.push(coureur(ctx, s, X, Y, p, t, qui === i, bulle));
    });
    var nx, ny;
    if (qui >= 0) { var pl = places[qui]; nx = pl.x + Math.cos(pl.a) * pl.r * 1.2; ny = pl.y + Math.sin(pl.a) * pl.r * 1.2; }
    else { var q = position(sc.noyau.cles, t); nx = X(q[0]); ny = Y(q[1]); }
    noyau(ctx, s, nx, ny, t);
    // Points qui montent du porteur quand c'est moi (deux à la fois dans la zone allumée).
    if (qui >= 0 && sc.coureurs[qui].moi) {
      var pq = position(sc.coureurs[qui].cles, t), dedans = z && t >= z.on && Math.hypot(pq[0] - z.x, pq[1] - z.y) < z.r;
      for (var m = 0; m < 3; m++) {
        var u = ((t * 1.25) + m / 3) % 1;
        losange(ctx, places[qui].x + (dedans ? -s * 0.18 : 0), places[qui].y - s * (0.5 + u * 0.9), s * 0.11, 'rgba(143,244,255,' + (1 - u).toFixed(2) + ')');
        if (dedans) losange(ctx, places[qui].x + s * 0.18, places[qui].y - s * (0.5 + u * 0.9), s * 0.11, 'rgba(255,120,230,' + (1 - u).toFixed(2) + ')');
      }
    }
    // Évènements : étoile d'or, choc, éclair du noyau, charge ratée.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.0) return;
      var u = (t - ev[0]) / 1.0, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'etoile') etoile(ctx, x, y - s * (0.5 + u * 0.8), s * 0.28 * (1 - u * 0.3), 'rgba(255,207,58,' + (1 - u * 0.6).toFixed(2) + ')');
      else if (ev[1] === 'choc' || ev[1] === 'rate') {
        ctx.strokeStyle = ev[1] === 'choc' ? 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')' : 'rgba(255,255,255,' + (1 - u).toFixed(2) + ')';
        ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var ang = a * Math.PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * (ev[1] === 'choc' ? 0.35 : 0.18); ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else if (ev[1] === 'flash') {
        ctx.strokeStyle = 'rgba(191,248,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * 1.3), 0, Math.PI * 2); ctx.stroke();
      }
    });
    // Pluie : de fins traits qui tombent en biais.
    ctx.strokeStyle = 'rgba(168,188,255,0.22)'; ctx.lineWidth = 1;
    for (var p = 0; p < 40; p++) {
      var px = ((p * 97.3 + t * 40) % (W + 40)) - 20, py = ((p * 53.7 + t * 260) % (H + 40)) - 20;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 4, py + 14); ctx.stroke();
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
