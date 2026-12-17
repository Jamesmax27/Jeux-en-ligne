/*
 * 70-lecons (Jardin des Couleurs) : petites animations de la fiche d'un niveau (dessin 2D, sans texte).
 *  base   : on marche, la terre fleurit ; les fleurs d'un autre jardinier arrêtent.
 *  boucle : un tour complet fait fleurir tout l'intérieur.
 *  equipe : on traverse les fleurs de son coéquipier, pas celles de l'équipe adverse.
 *  bonus  : l'arrosoir fait fleurir autour de lui ; la pelle permet de reprendre des fleurs.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, VERT = 2;

  var SCRIPTS = {
    base: {
      cols: 10, rows: 5, duree: 10,
      carres: [[1, 2, BLEU], [8, 2, ROUGE]],
      obstacles: [],
      acteurs: [
        { c: BLEU, moi: true, v: 2.2, depart: 0.6, chemin: [[1, 2], [6, 2], [6, 4], [1, 4], [1, 0], [5, 0]], arret: [6, 2, 3.1] },
        { c: ROUGE, v: 1.6, depart: 1.2, chemin: [[8, 2], [8, 0], [9, 0], [9, 4], [7, 4]] },
      ],
    },
    boucle: {
      cols: 10, rows: 6, duree: 9,
      carres: [[2, 1, BLEU], [8, 4, ROUGE]],
      obstacles: [],
      acteurs: [{ c: BLEU, moi: true, v: 2.4, depart: 0.6, chemin: [[2, 1], [7, 1], [7, 4], [2, 4], [2, 2]] }],
      remplir: { c: BLEU, apres: 0, cases: [[3, 2], [4, 2], [5, 2], [6, 2], [3, 3], [4, 3], [5, 3], [6, 3]] },
    },
    equipe: {
      cols: 10, rows: 5, duree: 9,
      carres: [[1, 1, BLEU], [5, 3, BLEU], [8, 1, ROUGE]],
      equipe: { 0: 0, 1: 1, 2: 0 },
      obstacles: [],
      acteurs: [
        { c: BLEU, moi: true, v: 2.2, depart: 0.6, chemin: [[1, 1], [1, 3], [6, 3], [6, 1]], arret: [6, 1, 0] },
        { c: VERT, v: 1.6, depart: 0.9, chemin: [[5, 3], [5, 4], [3, 4], [3, 0]], couleur: BLEU },
        { c: ROUGE, v: 1.3, depart: 1.2, chemin: [[8, 1], [9, 1], [9, 4]] },
      ],
    },
    bonus: {
      cols: 10, rows: 5, duree: 10,
      carres: [[1, 2, BLEU], [8, 2, ROUGE]],
      obstacles: [],
      bonus: [{ i: 4, j: 2, type: O.B_ARROSOIR, rayon: 2 }, { i: 6, j: 0, type: O.B_PELLE }],
      acteurs: [{ c: BLEU, moi: true, v: 2.2, depart: 0.6, chemin: [[1, 2], [4, 2], [4, 0], [6, 0], [6, 1], [9, 1], [9, 3]] }],
    },
  };

  function lecon(n) {
    if (n <= 3) return 'base';
    if (n <= 5) return 'boucle';
    if (n === 6) return 'equipe';
    if (n === 7) return 'bonus';
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return n % 2 ? 'bonus' : 'boucle';
  }

  // Position (en cases) sur un chemin à angles droits après une distance d.
  function surChemin(ch, d) {
    var reste = Math.max(0, d);
    for (var k = 0; k + 1 < ch.length; k++) {
      var a = ch[k], b = ch[k + 1], L = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      if (reste <= L) { var f = L ? reste / L : 0; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, dx: Math.sign(b[0] - a[0]), dy: Math.sign(b[1] - a[1]), fin: false }; }
      reste -= L;
    }
    var z = ch[ch.length - 1];
    return { x: z[0], y: z[1], dx: 0, dy: 0, fin: true };
  }
  function longueur(ch) { var s = 0; for (var k = 0; k + 1 < ch.length; k++) s += Math.abs(ch[k + 1][0] - ch[k][0]) + Math.abs(ch[k + 1][1] - ch[k][1]); return s; }

  // État du petit jardin à l'instant t : propriétaire et heure de floraison de chaque case.
  function etatA(sc, t) {
    var g = [], quand = [], i, j, k;
    for (i = 0; i < sc.cols * sc.rows; i++) { g.push(0); quand.push(-9); }
    function poser(x, y, c, q) { if (x < 0 || y < 0 || x >= sc.cols || y >= sc.rows) return; var u = y * sc.cols + x; if (g[u] === c + 1) return; g[u] = c + 1; quand[u] = q; }
    sc.carres.forEach(function (q) { for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) poser(q[0] + i, q[1] + j, q[2], -9); });
    var bonusPris = {};
    sc.acteurs.forEach(function (a) {
      var tot = longueur(a.chemin), dMax = Math.min(tot, (t - a.depart) * a.v), coul = a.couleur !== undefined ? a.couleur : a.c;
      for (var d = 0; d <= dMax + 0.001; d += 0.25) {
        var p = surChemin(a.chemin, d), x = Math.round(p.x), y = Math.round(p.y), q = a.depart + d / a.v;
        poser(x, y, coul, q);
        (sc.bonus || []).forEach(function (b, bi) {
          if (bonusPris[bi] === undefined && b.i === x && b.j === y) {
            bonusPris[bi] = q;
            if (b.rayon) for (var jj = -b.rayon; jj <= b.rayon; jj++) for (var ii = -b.rayon; ii <= b.rayon; ii++) {
              var xx = x + ii, yy = y + jj; if (xx >= 0 && yy >= 0 && xx < sc.cols && yy < sc.rows && g[yy * sc.cols + xx] === 0) poser(xx, yy, coul, q + 0.05 * (Math.abs(ii) + Math.abs(jj)));
            }
          }
        });
      }
      if (sc.remplir && dMax >= tot - 0.001) {
        var tf = a.depart + tot / a.v;
        sc.remplir.cases.forEach(function (c, n) { poser(c[0], c[1], sc.remplir.c, tf + 0.12 + n * 0.05); });
      }
    });
    return { g: g, quand: quand, pris: bonusPris };
  }

  var PASTEL = [], VIF = [];
  function couleurs() {
    if (PASTEL.length) return;
    F.COULEURS.forEach(function (h) {
      var r = (h >> 16) & 255, v = (h >> 8) & 255, b = h & 255;
      VIF.push('rgb(' + r + ',' + v + ',' + b + ')');
      PASTEL.push('rgb(' + Math.round(r + (255 - r) * 0.45) + ',' + Math.round(v + (255 - v) * 0.45) + ',' + Math.round(b + (255 - b) * 0.45) + ')');
    });
  }

  function dessiner(ctx, cv, sc, t) {
    couleurs();
    var W = cv.width, H = cv.height, taille = Math.min((W - 30) / sc.cols, (H - 30) / sc.rows), ox = (W - taille * sc.cols) / 2, oy = (H - taille * sc.rows) / 2;
    ctx.fillStyle = '#7cc451'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#c99359'; ctx.fillRect(ox - 6, oy - 6, taille * sc.cols + 12, taille * sc.rows + 12);
    var e = etatA(sc, t), i, j;
    for (j = 0; j < sc.rows; j++) for (i = 0; i < sc.cols; i++) {
      var u = j * sc.cols + i, v = e.g[u], x = ox + i * taille, y = oy + j * taille;
      ctx.fillStyle = v ? PASTEL[v - 1] : ((i + j) & 1 ? '#8f603b' : '#9a6a42');
      ctx.fillRect(x + 1, y + 1, taille - 2, taille - 2);
      if (v) {
        var s = Math.max(0, Math.min(1, (t - e.quand[u]) / 0.3));
        if (s > 0) {
          for (var f = 0; f < 3; f++) {
            var a = f * 2.1 + u, fx = x + taille / 2 + Math.cos(a) * taille * 0.22, fy = y + taille / 2 + Math.sin(a) * taille * 0.22;
            ctx.fillStyle = VIF[v - 1]; ctx.beginPath(); ctx.arc(fx, fy, taille * 0.15 * s, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fff0a0'; ctx.beginPath(); ctx.arc(fx, fy, taille * 0.055 * s, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
    // Bonus pas encore ramassés.
    (sc.bonus || []).forEach(function (b, bi) {
      if (e.pris[bi] !== undefined && t >= e.pris[bi]) return;
      var x = ox + (b.i + 0.5) * taille, y = oy + (b.j + 0.5) * taille + Math.sin(t * 4 + bi) * 3;
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.arc(x, y + 6, taille * 0.38, 0, Math.PI * 2); ctx.fill();
      if (b.type === O.B_ARROSOIR) {
        ctx.fillStyle = '#3d9bff'; ctx.fillRect(x - taille * 0.2, y - taille * 0.18, taille * 0.36, taille * 0.34);
        ctx.beginPath(); ctx.moveTo(x + taille * 0.14, y - taille * 0.05); ctx.lineTo(x + taille * 0.36, y - taille * 0.26); ctx.lineWidth = 4; ctx.strokeStyle = '#3d9bff'; ctx.stroke();
      } else {
        ctx.strokeStyle = '#b07a44'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y - taille * 0.32); ctx.lineTo(x, y + taille * 0.05); ctx.stroke();
        ctx.fillStyle = '#d6dde4'; ctx.fillRect(x - taille * 0.13, y + taille * 0.02, taille * 0.26, taille * 0.24);
      }
    });
    // Jardiniers.
    sc.acteurs.forEach(function (a) {
      var tot = longueur(a.chemin), d = Math.min(tot, Math.max(0, (t - a.depart) * a.v)), p = surChemin(a.chemin, d);
      var x = ox + (p.x + 0.5) * taille, y = oy + (p.y + 0.5) * taille, coul = a.couleur !== undefined ? a.couleur : a.c;
      var arrete = a.arret && p.fin && t < a.depart + tot / a.v + 1.2 && a.arret[2] !== undefined;
      if (arrete) x += Math.sin(t * 40) * 2;
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + taille * 0.28, taille * 0.3, taille * 0.12, 0, 0, Math.PI * 2); ctx.fill();
      if (a.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y + taille * 0.1, taille * 0.42, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = VIF[coul]; ctx.beginPath(); ctx.arc(x, y + taille * 0.05, taille * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1d2433'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffd8b8'; ctx.beginPath(); ctx.arc(x, y - taille * 0.2, taille * 0.17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f3d27a'; ctx.beginPath(); ctx.ellipse(x, y - taille * 0.32, taille * 0.3, taille * 0.09, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Petit choc quand on bute sur les fleurs d'un autre.
      if (arrete) {
        var cx = x + taille * 0.45, cy = y - taille * 0.3;
        ctx.strokeStyle = '#ff4f5e'; ctx.lineWidth = 4; ctx.beginPath();
        ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7); ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7); ctx.stroke();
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
