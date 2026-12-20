/*
 * 70-lecons (Guerre des Circuits) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Un morceau de carte électronique de 28 × 16 cellules dans le noir, des pistes de cuivre, une puce
 * dorée ; mon drone porte l'anneau blanc. Les cellules prennent la couleur des drones qui passent dessus : à
 * chaque image, on rejoue le trajet de tous les drones depuis le début de l'animation.
 *  trace     : ma traînée bleue ; je me pose sur la puce, l'anneau se remplit, le bleu file le long des pistes.
 *  recouvrir : le rouge a peint une grande zone ; je la traverse en zigzag et elle devient bleue.
 *  recharge  : le rouge pirate la puce ; j'attends à côté que son anneau soit plein, puis je la reprends.
 *  surt      : j'attrape l'éclair : ma traînée devient trois fois plus large.
 *  equipe    : mon coéquipier a ma couleur ; chacun peint son côté, deux rouges en face.
 *  bal       : une bande clignote ; je la quitte ; le faisceau l'efface ; je la repeins aussitôt.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, JAUNE = 3;
  var NX = 28, NY = 16;                             // cellules du morceau de carte (origine au centre)
  var RB = 1.5, RB_SURT = 4.5;                      // pinceau, en cellules (comme dans le jeu)
  var RECHARGE = 2.6;                               // recharge de la puce dans l'animation (raccourcie)

  // drones : { c, moi, cles: [[t, x, y]] } ; puce : { x, y, piste: [[x0, y0, x1, y1]…], pirates: [[t0, t1, c]] } ;
  // eclair : { x, y, pris, fin } (le drone 0 l'attrape) ; bal : { a0, a1 (lignes), tA, tB, d } ;
  // debut : instant où les drones commencent à peindre (négatif : la carte est déjà peinte au départ).
  var SCRIPTS = {
    trace: {
      duree: 7.0,
      drones: [
        { c: BLEU, moi: true, cles: [[0, -11, 5], [1.4, -6, 5], [2.4, -3, 1], [3.2, 2, -3], [4.3, 2, -3], [5.6, -3, -5], [7.0, -9, -2]] },
        { c: ROUGE, cles: [[0, 11, 6], [2.2, 5, 6], [4.2, 8, 1], [7.0, 3, 4]] },
      ],
      puce: { x: 2, y: -3, piste: [[3, -3, 12, -3], [12, -3, 12, 5]], pirates: [[3.3, 4.3, 0]] },
    },
    recouvrir: {
      duree: 6.6, debut: -3.4,
      drones: [
        { c: BLEU, moi: true, cles: [[-3.4, -12, 7], [0, -12, 6], [1.3, -8, 1], [2.6, -5, -5], [3.9, -2, 0], [5.2, 1, -6], [6.6, 4, -1]] },
        { c: ROUGE, cles: [[-3.4, -10, -6], [-2.6, -2, -5], [-1.8, -9, -2], [-1.0, -1, -1], [0, -6, 2], [2.4, 4, 5], [6.6, 10, 0]] },
      ],
    },
    recharge: {
      duree: 7.6,
      drones: [
        { c: BLEU, moi: true, cles: [[0, -10, 5], [2.0, -4, 3], [2.8, -2.4, 1.8], [4.9, -2.4, 1.8], [5.3, 0, 0], [6.4, 0, 0], [7.6, -5, -5]] },
        { c: ROUGE, cles: [[0, 8, -5], [1.1, 0, 0], [2.3, 0, 0], [3.6, 6, 5], [7.6, 10, -4]] },
      ],
      puce: { x: 0, y: 0, piste: [[-12, 0, 12, 0]], pirates: [[1.2, 2.2, 1], [5.3, 6.3, 0]] },
    },
    surt: {
      duree: 7.0,
      drones: [
        { c: BLEU, moi: true, cles: [[0, -11, 4], [1.6, -1, -1], [3.0, 5, -5], [4.6, 10, 2], [7.0, 4, 6]] },
        { c: ROUGE, cles: [[0, 9, -6], [3.0, 2, 5], [7.0, -8, 2]] },
      ],
      eclair: { x: -1, y: -1, pris: 1.6, fin: 4.8 },
    },
    equipe: {
      duree: 7.0,
      drones: [
        { c: BLEU, moi: true, cles: [[0, -12, 6], [2.0, -5, 6], [4.0, -10, 1], [7.0, -3, 3]] },
        { c: BLEU, cles: [[0, -12, -6], [2.5, -4, -6], [4.5, -10, -2], [7.0, -3, -4]] },
        { c: ROUGE, cles: [[0, 12, 6], [3.0, 4, 4], [7.0, 9, -1]] },
        { c: ROUGE, cles: [[0, 12, -6], [3.5, 5, -6], [7.0, 8, 2]] },
      ],
    },
    bal: {
      duree: 7.4, debut: -3,
      drones: [
        { c: BLEU, moi: true, cles: [[-3, -12, 1], [0, -6, 1], [1.0, -3, 0], [2.2, -2, 5], [4.4, -2, 5], [5.4, 0, 0.5], [7.4, 9, -0.5]] },
        { c: JAUNE, cles: [[-3, 12, -6], [0, 6, -1], [2.0, 9, 1], [3.0, 7, -5], [7.4, 10, 5]] },
      ],
      bal: { a0: -2, a1: 2, tA: 1.0, tB: 3.0, d: 1.2 },
    },
  };

  // Animation de chaque niveau (1 à 20), d'après son texte (lecon.n<n>).
  function lecon(n) {
    return ['trace', 'trace', 'recouvrir', 'recharge', 'surt', 'trace', 'equipe', 'trace', 'bal', 'recouvrir', 'trace',
      'recharge', 'recouvrir', 'recharge', 'equipe', 'surt', 'recharge', 'bal', 'recharge', 'equipe', 'recouvrir'][n] || 'trace';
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
  function cap(cles, t) {
    var q = position(cles, t), d = position(cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
    return Math.abs(dx) + Math.abs(dy) < 0.002 ? null : Math.atan2(dy, dx);
  }
  var VIF = [];
  function rgb(i) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push(((h >> 16) & 255) + ',' + ((h >> 8) & 255) + ',' + (h & 255)); });
    return VIF[i];
  }
  function halo(ctx, x, y, r, c, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  // Cellules des pistes d'une puce (lignes droites, en cellules entières), dans l'ordre où la couleur file.
  function cellulesPiste(pu) {
    var l = [];
    pu.piste.forEach(function (s) {
      var x = s[0], y = s[1], dx = Math.sign(s[2] - s[0]), dy = Math.sign(s[3] - s[1]);
      for (;;) { l.push([x, y]); if (x === s[2] && y === s[3]) break; x += dx; y += dy; }
    });
    return l;
  }
  function idx(x, y) { var i = Math.floor(x + NX / 2), j = Math.floor(y + NY / 2); return i >= 0 && i < NX && j >= 0 && j < NY ? j * NX + i : -1; }
  // La puce : qui la tient, et depuis quand (−1 : libre) à l'instant t.
  function prise(pu, t) {
    var r = { c: -1, depuis: -9 };
    pu.pirates.forEach(function (p) { if (t >= p[1]) { r.c = p[2]; r.depuis = p[1]; } });
    return r;
  }

  // Rejoue les traînées depuis le début jusqu'à t : couleur (indice du drone + 1) de chaque cellule.
  function peindre(sc, t, pistes) {
    var g = new Int8Array(NX * NY), pas = 1 / 30, debut = sc.debut || 0;
    for (var ts = debut; ts <= t; ts += pas) {
      sc.drones.forEach(function (d, k) {
        var q = position(d.cles, ts), r = sc.eclair && k === 0 && ts >= sc.eclair.pris && ts < sc.eclair.fin ? RB_SURT : RB;
        for (var y = Math.floor(q[1] - r); y <= q[1] + r; y++) for (var x = Math.floor(q[0] - r); x <= q[0] + r; x++) {
          var dx = x + 0.5 - q[0], dy = y + 0.5 - q[1];
          if (dx * dx + dy * dy > r * r) continue;
          var n = idx(x + 0.5, y + 0.5);
          if (n >= 0) g[n] = d.c + 1;
        }
      });
      // La couleur du pirate file le long des pistes (en un quart de seconde).
      if (sc.puce) sc.puce.pirates.forEach(function (p) {
        if (ts < p[1]) return;
        var f = Math.min(1, (ts - p[1]) / 0.25), m = Math.floor(f * pistes.length);
        for (var z = 0; z < m; z++) { var n2 = idx(pistes[z][0] + 0.5, pistes[z][1] + 0.5); if (n2 >= 0) g[n2] = sc.drones[p[2]].c + 1; }
      });
      // Le faisceau efface la bande derrière lui (de gauche à droite).
      var b = sc.bal;
      if (b && ts >= b.tB && ts <= b.tB + b.d) {
        var front = -NX / 2 + (ts - b.tB) / b.d * NX;
        for (var yy = b.a0; yy < b.a1; yy++) for (var xx = -NX / 2; xx < front; xx++) { var n3 = idx(xx + 0.5, yy + 0.5); if (n3 >= 0) g[n3] = 0; }
      }
    }
    return g;
  }

  function drone(ctx, s, x, y, a, couleur, moi, t, r) {
    // Pinceau au sol, puis le drone : quatre hélices floues, corps, anneau de diodes.
    ctx.strokeStyle = moi ? 'rgba(255,255,255,' + (0.75 + 0.2 * Math.sin(t * 6)).toFixed(2) + ')' : 'rgba(' + couleur + ',0.5)';
    ctx.lineWidth = moi ? 2.5 : 1.5; ctx.beginPath(); ctx.arc(x, y, r * s, 0, Math.PI * 2); ctx.stroke();
    halo(ctx, x, y, s * 1.4, couleur, 0.35);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    s = s * 1.5;                                   // le drone, plus gros que son pinceau
    var b = s * 0.42;
    ctx.strokeStyle = '#2c3038'; ctx.lineWidth = s * 0.12;
    ctx.beginPath(); ctx.moveTo(-b, -b); ctx.lineTo(b, b); ctx.moveTo(-b, b); ctx.lineTo(b, -b); ctx.stroke();
    for (var k = 0; k < 4; k++) {
      var hx = (k & 1 ? 1 : -1) * b, hy = (k & 2 ? 1 : -1) * b;
      ctx.fillStyle = 'rgba(200,215,225,0.22)'; ctx.beginPath(); ctx.arc(hx, hy, s * 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(230,240,245,0.75)'; ctx.lineWidth = 1.5;
      var an = t * 30 + k; ctx.beginPath(); ctx.moveTo(hx - Math.cos(an) * s * 0.28, hy - Math.sin(an) * s * 0.28); ctx.lineTo(hx + Math.cos(an) * s * 0.28, hy + Math.sin(an) * s * 0.28); ctx.stroke();
    }
    ctx.fillStyle = '#3c424c'; ctx.beginPath(); ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgb(' + couleur + ')'; ctx.lineWidth = s * 0.08; ctx.beginPath(); ctx.arc(0, 0, s * 0.3, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#0a0b0e'; ctx.beginPath(); ctx.arc(s * 0.16, 0, s * 0.06, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function puce(ctx, s, X, Y, sc, t) {
    var pu = sc.puce, x = X(pu.x), y = Y(pu.y), w = s * 2.2, pr = prise(pu, t);
    var coul = pr.c >= 0 ? rgb(sc.drones[pr.c].c) : '255,241,200';
    var pret = pr.c < 0 || t >= pr.depuis + RECHARGE;
    halo(ctx, x, y, s * 2.6, coul, pret ? 0.45 + 0.15 * Math.sin(t * 4) : 0.22);
    ctx.fillStyle = '#05100d'; ctx.fillRect(x - w / 2 - 6, y - w / 2 - 6, w + 12, w + 12);   // socle sombre : la puce se détache de la peinture
    ctx.fillStyle = '#c9a24a';
    for (var k = 0; k < 6; k++) {
      var o = -w / 2 + w * (k + 0.5) / 6;
      ctx.fillRect(x + o - 1.5, y - w / 2 - 4, 3, w + 8); ctx.fillRect(x - w / 2 - 4, y + o - 1.5, w + 8, 3);
    }
    ctx.fillStyle = '#16171a'; ctx.fillRect(x - w / 2, y - w / 2, w, w);
    ctx.fillStyle = 'rgb(' + coul + ')'; ctx.fillRect(x - w * 0.22, y - w * 0.22, w * 0.44, w * 0.44);
    // Anneau du compte d'une seconde (un drone posé), sinon celui de la recharge.
    var pose = null;
    pu.pirates.forEach(function (p) { if (t >= p[0] && t < p[1]) pose = p; });
    ctx.lineWidth = 3;
    if (pose) {
      ctx.strokeStyle = sc.drones[pose[2]].moi ? '#fff' : 'rgb(' + rgb(sc.drones[pose[2]].c) + ')';
      ctx.beginPath(); ctx.arc(x, y, s * 1.6, -Math.PI / 2, -Math.PI / 2 + (t - pose[0]) / (pose[1] - pose[0]) * Math.PI * 2); ctx.stroke();
    } else if (!pret) {
      ctx.strokeStyle = 'rgb(' + coul + ')';
      ctx.beginPath(); ctx.arc(x, y, s * 1.75, -Math.PI / 2, -Math.PI / 2 + (t - pr.depuis) / RECHARGE * Math.PI * 2); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255,241,200,' + (0.5 + 0.4 * Math.sin(t * 5)).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x, y, s * 1.75, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function eclair(ctx, s, x, y, t) {
    halo(ctx, x, y, s * 2.2, '143,244,255', 0.55 + 0.2 * Math.sin(t * 9));
    var p = [[-0.08, -0.55], [0.24, -0.55], [0.06, -0.06], [0.28, -0.12], [-0.18, 0.62], [-0.10, -0.12], [-0.24, -0.06]], k = s * 2.4;
    ctx.fillStyle = '#f2ffff'; ctx.strokeStyle = '#1fb8ff'; ctx.lineWidth = 3;
    ctx.beginPath(); p.forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](x + q[0] * k, y + q[1] * k); }); ctx.closePath(); ctx.stroke(); ctx.fill();
  }

  function dessiner(ctx, cv, sc, t, pistes) {
    var W = cv.width, H = cv.height, s = Math.min(W / (NX + 1), H / (NY + 1)), cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Fond : le vernis sombre de la carte, quelques fines pistes de décor, le quadrillage.
    ctx.fillStyle = '#030807'; ctx.fillRect(0, 0, W, H);
    var x0 = X(-NX / 2), y0 = Y(-NY / 2), L = NX * s, Hh = NY * s;
    ctx.fillStyle = '#0a1714'; ctx.fillRect(x0, y0, L, Hh);
    ctx.strokeStyle = 'rgba(160,120,70,0.3)'; ctx.lineWidth = 2;
    [[-13, -6, -8, -6, -6, -4], [-12, 6, -6, 6, -4, 4], [8, -7, 8, -5, 11, -5], [6, 7, 10, 7, 12, 5]].forEach(function (l) {
      ctx.beginPath(); ctx.moveTo(X(l[0]), Y(l[1])); ctx.lineTo(X(l[2]), Y(l[3])); ctx.lineTo(X(l[4]), Y(l[5])); ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(140,210,190,0.08)'; ctx.lineWidth = 1;
    for (var gx = 1; gx < NX; gx++) { ctx.beginPath(); ctx.moveTo(x0 + gx * s, y0); ctx.lineTo(x0 + gx * s, y0 + Hh); ctx.stroke(); }
    for (var gy = 1; gy < NY; gy++) { ctx.beginPath(); ctx.moveTo(x0, y0 + gy * s); ctx.lineTo(x0 + L, y0 + gy * s); ctx.stroke(); }
    // Pistes de cuivre de la puce.
    pistes.forEach(function (c) { ctx.fillStyle = '#7d5631'; ctx.fillRect(X(c[0]) + 1, Y(c[1]) + 1, s - 2, s - 2); });
    // Cellules peintes.
    var g = peindre(sc, t, pistes);
    for (var n = 0; n < g.length; n++) {
      if (!g[n]) continue;
      var i = n % NX, j = (n - i) / NX;
      ctx.fillStyle = 'rgb(' + rgb(g[n] - 1) + ')';
      ctx.fillRect(x0 + i * s + 1, y0 + j * s + 1, s - 2, s - 2);
    }
    // Bande du balayage : elle clignote, puis le faisceau la traverse.
    var b = sc.bal;
    if (b && t >= b.tA && t <= b.tB + b.d) {
      var by = Y(b.a0), bh = (b.a1 - b.a0) * s;
      if (t < b.tB) {
        if (Math.sin(t * 19) > 0) { ctx.fillStyle = 'rgba(255,40,60,0.28)'; ctx.fillRect(x0, by, L, bh); }
        ctx.strokeStyle = 'rgba(255,80,90,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(x0, by, L, bh);
      } else {
        var fx = x0 + (t - b.tB) / b.d * L;
        var gr = ctx.createLinearGradient(fx - s * 3, 0, fx, 0);
        gr.addColorStop(0, 'rgba(160,240,255,0)'); gr.addColorStop(1, 'rgba(200,250,255,0.9)');
        ctx.fillStyle = gr; ctx.fillRect(fx - s * 3, by, s * 3, bh);
        ctx.fillStyle = '#e8ffff'; ctx.fillRect(fx - 2, by - 4, 4, bh + 8);
      }
    }
    if (sc.puce) puce(ctx, s, X, Y, sc, t);
    if (sc.eclair && t < sc.eclair.pris) eclair(ctx, s, X(sc.eclair.x), Y(sc.eclair.y), t);
    // Drones.
    sc.drones.forEach(function (d, k) {
      var q = position(d.cles, t), a = cap(d.cles, t);
      d.a = a === null ? (d.a || 0) : a;
      var r = sc.eclair && k === 0 && t >= sc.eclair.pris && t < sc.eclair.fin ? RB_SURT : RB;
      drone(ctx, s, X(q[0]), Y(q[1]), d.a, rgb(d.c), d.moi, t, r);
    });
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = SCRIPTS[lecon(n)], ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
      var pistes = sc.puce ? cellulesPiste(sc.puce) : [];
      function image() {
        if (fini) return;
        dessiner(ctx, cv, sc, ((performance.now() - t0) / 1000) % sc.duree, pistes);
        id = requestAnimationFrame(image);
      }
      image();
      return { arreter: function () { fini = true; cancelAnimationFrame(id); } };
    },
  };
})();
