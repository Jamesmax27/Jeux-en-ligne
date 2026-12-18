/*
 * 70-lecons (Comètes Rebondissantes) : petites animations de la fiche d'un niveau (dessin 2D vu du
 * dessus, sans texte). La station est un carré : ma porte en bas, puis droite, haut, gauche.
 *  base   : je renvoie la comète, elle entre dans une autre porte et je marque.
 *  fort   : le renvoi puissant part beaucoup plus vite ; le renvoi normal se fait rattraper.
 *  doree  : la comète dorée vaut 3 points, une comète ordinaire 1.
 *  equipe : mon coéquipier marque pour nous ; une comète dans la porte d'un coéquipier ne rapporte rien.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3, OR = 8;
  var DG = 0.34, SH = 0.14, DB = 0.8;          // demi-largeur des portes, des boucliers ; profondeur des boucliers

  // Côtés : vers l'extérieur (o) et le long du côté (x pour haut et bas, y pour gauche et droite).
  var COTES = [{ ox: 0, oy: 1 }, { ox: 1, oy: 0 }, { ox: 0, oy: -1 }, { ox: -1, oy: 0 }];

  // portes : couleur de chaque côté (−1 : mur) ; boucliers : [[t, position]…] ; cometes : [[t, x, y,
  // couleur de qui l'a touchée (−1 : personne)]…] ; evts : [t, 'but' | 'choc' | 'charge', côté, couleur, étoiles].
  var SCRIPTS = {
    base: {
      duree: 7.2, portes: [BLEU, VERT, ROUGE, JAUNE],
      boucliers: [
        [[0, -0.15], [0.6, -0.15], [1.3, -0.05], [3.8, -0.05], [4.7, 0.12], [6.5, 0.12], [7.2, -0.15]],
        [[0, 0.25], [5.3, 0.25], [6.0, 0.08], [7.2, 0.25]],
        [[0, -0.3], [2.0, -0.3], [2.5, -0.05], [7.2, -0.3]],
        [[0, 0.2], [3.0, 0.2], [3.8, 0.1], [7.2, 0.2]],
      ],
      cometes: [
        { cles: [[0.3, 0, 0, -1], [1.4, -0.05, 0.77, BLEU], [2.5, 0.1, -1.1, BLEU]] },
        { cles: [[2.9, 0, 0, -1], [3.9, -0.77, 0.1, JAUNE], [4.9, 0.12, 0.77, BLEU], [6.0, 1.1, -0.16, BLEU]] },
      ],
      evts: [[1.4, 'choc', 0], [2.5, 'but', 2, BLEU, 1], [3.9, 'choc', 3], [4.9, 'choc', 0], [6.0, 'but', 1, BLEU, 1]],
    },
    fort: {
      duree: 6.2, portes: [BLEU, -1, ROUGE, -1],
      boucliers: [
        [[0, -0.2], [0.8, -0.2], [1.3, 0], [3.2, 0], [3.8, 0.1], [6.2, -0.2]],
        null,
        [[0, 0.3], [1.5, 0.3], [2.2, 0.08], [3.4, 0.08], [4.8, -0.1], [6.2, 0.3]],
        null,
      ],
      cometes: [
        { cles: [[0.3, 0, 0, -1], [1.5, 0, 0.77, BLEU], [2.05, -0.06, -1.1, BLEU]] },
        { cles: [[2.7, 0, 0, -1], [3.9, 0.1, 0.77, BLEU], [5.0, -0.1, -0.77, ROUGE], [6.2, 0.05, 0.1, ROUGE]] },
      ],
      evts: [[1.1, 'charge', 0, 0.45], [1.5, 'choc', 0], [2.05, 'but', 2, BLEU, 1], [3.9, 'choc', 0], [5.0, 'choc', 2]],
    },
    doree: {
      duree: 6.8, portes: [BLEU, VERT, ROUGE, JAUNE],
      boucliers: [
        [[0, -0.2], [0.7, -0.2], [1.3, 0.05], [3.6, 0.05], [4.3, -0.08], [6.8, -0.2]],
        [[0, -0.25], [4.8, -0.25], [5.5, -0.05], [6.8, -0.25]],
        [[0, 0], [6.8, 0]],
        [[0, 0.3], [1.8, 0.3], [2.4, 0.05], [6.8, 0.3]],
      ],
      cometes: [
        { dore: true, cles: [[0.3, 0, 0, -1], [1.4, 0.05, 0.77, BLEU], [2.5, -1.1, -0.12, BLEU]] },
        { cles: [[3.0, 0, 0, -1], [4.2, -0.08, 0.77, BLEU], [5.3, 1.1, 0.16, BLEU]] },
      ],
      evts: [[1.4, 'choc', 0], [2.5, 'but', 3, BLEU, 3], [4.2, 'choc', 0], [5.3, 'but', 1, BLEU, 1]],
    },
    equipe: {
      duree: 7.0, portes: [BLEU, BLEU, ROUGE, ROUGE],
      boucliers: [
        [[0, 0.1], [0.8, 0.1], [1.4, -0.06], [3.6, -0.06], [4.4, 0.15], [7.0, 0.1]],
        [[0, 0.05], [0.6, 0.05], [1.3, -0.1], [5.0, -0.1], [5.6, -0.3], [7.0, 0.05]],
        [[0, 0.3], [1.8, 0.3], [2.5, 0.05], [7.0, 0.3]],
        [[0, -0.1], [7.0, -0.1]],
      ],
      cometes: [
        { cles: [[0.3, 0, 0, -1], [1.4, 0.77, -0.1, BLEU], [2.6, -0.12, -1.1, BLEU]] },
        { cles: [[3.2, 0, 0, -1], [4.3, 0.15, 0.77, BLEU], [5.6, 1.1, 0.12, BLEU]] },
      ],
      evts: [[1.4, 'choc', 1], [2.6, 'but', 2, BLEU, 1], [4.3, 'choc', 0], [5.6, 'but', 1, -1, 0]],
    },
  };

  function lecon(n) {
    if (n <= 3) return 'base';
    if (n <= 5) return 'fort';
    if (n === 6) return 'equipe';
    if (n === 7) return 'doree';
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return n % 2 ? 'doree' : 'fort';
  }

  // Valeur d'une suite de clés [t, v] à l'instant t (interpolation douce).
  function suivre(cles, t) {
    if (t <= cles[0][0]) return cles[0][1];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) { var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]); f = f * f * (3 - 2 * f); return a[1] + (b[1] - a[1]) * f; }
    }
    return cles[cles.length - 1][1];
  }
  // Position d'une comète (en ligne droite entre deux clés) ; null avant son apparition ou après son but.
  function comete(c, t) {
    var k = c.cles;
    if (t < k[0][0] || t > k[k.length - 1][0]) return null;
    for (var i = 0; i + 1 < k.length; i++) {
      var a = k[i], b = k[i + 1];
      if (t <= b[0]) { var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]); return { x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, c: a[3] }; }
    }
    return null;
  }

  var VIF = [];
  function css(i, a) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push([(h >> 16) & 255, (h >> 8) & 255, h & 255]); });
    var c = i === OR ? [255, 207, 58] : i < 0 ? [191, 233, 255] : VIF[i];
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
  }

  // Petites étoiles du fond, toujours aux mêmes places.
  var FOND = [];
  for (var i = 0, g = 7; i < 60; i++) { g = (g * 1103515245 + 12345) & 0x7fffffff; FOND.push([(g % 1000) / 1000, ((g >> 10) % 1000) / 1000, 0.4 + ((g >> 20) % 10) / 14]); }

  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 * 0.8, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Point d'un côté : profondeur z (0 = centre), position le long du côté p.
    function pt(cote, z, p) { var o = COTES[cote]; return o.oy ? [X(p), Y(o.oy * z)] : [X(o.ox * z), Y(p)]; }

    ctx.fillStyle = '#0a0f2c'; ctx.fillRect(0, 0, W, H);
    FOND.forEach(function (f, k) {
      ctx.fillStyle = 'rgba(220,230,255,' + (f[2] * (0.6 + 0.4 * Math.sin(t * 2 + k))).toFixed(2) + ')';
      ctx.fillRect(f[0] * W, f[1] * H, 2, 2);
    });
    // Pont de la station.
    ctx.fillStyle = '#1c2552'; ctx.fillRect(X(-0.95), Y(-0.95), 1.9 * s, 1.9 * s);
    ctx.strokeStyle = 'rgba(120,140,220,0.18)'; ctx.lineWidth = 1;
    for (var q = -0.75; q <= 0.76; q += 0.25) {
      ctx.beginPath(); ctx.moveTo(X(q), Y(-0.95)); ctx.lineTo(X(q), Y(0.95)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(-0.95), Y(q)); ctx.lineTo(X(0.95), Y(q)); ctx.stroke();
    }
    etoile(ctx, X(0), Y(0), s * 0.07, 'rgba(255,255,255,0.12)');

    // Buts récents (lueur de la porte), chocs et charges.
    var lueurs = [0, 0, 0, 0], couleurLueur = [-1, -1, -1, -1];
    sc.evts.forEach(function (ev) {
      if (ev[1] === 'but' && t >= ev[0] && t < ev[0] + 0.7) { lueurs[ev[2]] = 1 - (t - ev[0]) / 0.7; couleurLueur[ev[2]] = ev[3]; }
    });

    // Portes et murs.
    for (var c = 0; c < 4; c++) {
      var coul = sc.portes[c];
      ctx.lineCap = 'round'; ctx.lineWidth = Math.max(4, s * 0.05); ctx.strokeStyle = '#9fb0ea';
      var a0 = pt(c, 0.95, -0.95), a1 = pt(c, 0.95, 0.95);
      if (coul < 0) { ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke(); continue; }
      var g0 = pt(c, 0.95, -DG), g1 = pt(c, 0.95, DG);
      ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(g0[0], g0[1]); ctx.moveTo(g1[0], g1[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
      // Fond de la porte à la couleur de son gardien.
      var f0 = pt(c, 0.95, -DG), f1 = pt(c, 1.12, DG);
      ctx.fillStyle = css(coul, 0.35 + 0.5 * lueurs[c]);
      ctx.fillRect(Math.min(f0[0], f1[0]), Math.min(f0[1], f1[1]), Math.abs(f1[0] - f0[0]), Math.abs(f1[1] - f0[1]));
      if (lueurs[c] > 0) {
        var m = pt(c, 1.0, 0);
        ctx.fillStyle = css(couleurLueur[c], 0.45 * lueurs[c]);
        ctx.beginPath(); ctx.arc(m[0], m[1], s * (0.2 + 0.25 * (1 - lueurs[c])), 0, Math.PI * 2); ctx.fill();
      }
      // Poteaux.
      [g0, g1].forEach(function (p) { ctx.fillStyle = '#e6ecff'; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(3, s * 0.035), 0, Math.PI * 2); ctx.fill(); });
    }

    // Robots gardiens et boucliers.
    for (c = 0; c < 4; c++) {
      if (!sc.boucliers[c]) continue;
      var p = suivre(sc.boucliers[c], t), couleur = sc.portes[c];
      var charge = false, choc = 9;
      sc.evts.forEach(function (ev) {
        if (ev[2] !== c) return;
        if (ev[1] === 'charge' && t >= ev[0] && t < ev[0] + ev[3]) charge = true;
        if (ev[1] === 'choc' && t >= ev[0]) choc = Math.min(choc, t - ev[0]);
      });
      var tete = pt(c, DB + 0.09, p), b0 = pt(c, DB, p - SH), b1 = pt(c, DB, p + SH);
      if (charge) {
        ctx.strokeStyle = 'rgba(255,243,138,' + (0.5 + 0.4 * Math.sin(t * 40)).toFixed(2) + ')';
        ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke();
      }
      ctx.strokeStyle = charge ? '#fff38a' : css(couleur); ctx.lineWidth = s * 0.05 * (choc < 0.2 ? 1.4 - choc * 2 : 1); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.stroke();
      if (choc < 0.35) {
        var mc = pt(c, DB, p);
        ctx.strokeStyle = 'rgba(255,255,255,' + (1 - choc / 0.35).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(mc[0], mc[1], s * (0.05 + choc * 0.5), 0, Math.PI * 2); ctx.stroke();
      }
      // Petite tête ronde avec sa visière.
      ctx.fillStyle = '#e9eefb'; ctx.beginPath(); ctx.arc(tete[0], tete[1], s * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = css(couleur); ctx.beginPath(); ctx.arc(tete[0], tete[1], s * 0.032, 0, Math.PI * 2); ctx.fill();
      if (c === 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tete[0], tete[1], s * 0.1 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
    }

    // Comètes et leur traînée.
    sc.cometes.forEach(function (cm) {
      var ici = comete(cm, t);
      if (!ici) return;
      for (var k = 10; k >= 1; k--) {
        var av = comete(cm, t - k * 0.03);
        if (!av) continue;
        ctx.fillStyle = css(av.c, 0.5 * (1 - k / 11));
        ctx.beginPath(); ctx.arc(X(av.x), Y(av.y), s * 0.045 * (1 - k / 14), 0, Math.PI * 2); ctx.fill();
      }
      var r = s * 0.05;
      ctx.fillStyle = css(cm.dore ? OR : ici.c, 0.3); ctx.beginPath(); ctx.arc(X(ici.x), Y(ici.y), r * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = cm.dore ? css(OR) : '#ffffff'; ctx.beginPath(); ctx.arc(X(ici.x), Y(ici.y), r, 0, Math.PI * 2); ctx.fill();
      if (ici.c >= 0) { ctx.strokeStyle = css(ici.c); ctx.lineWidth = 3; ctx.stroke(); }
      if (cm.dore) for (var e = 0; e < 3; e++) {
        var an = t * 4 + e * 2.1;
        etoile(ctx, X(ici.x) + Math.cos(an) * r * 1.9, Y(ici.y) + Math.sin(an) * r * 1.9, r * 0.45, '#fff6c8');
      }
    });

    // Points marqués : des étoiles montent de la porte ; rien à personne : un petit nuage gris.
    sc.evts.forEach(function (ev) {
      if (ev[1] !== 'but' || t < ev[0] || t > ev[0] + 1.2) return;
      var u = (t - ev[0]) / 1.2, m = pt(ev[2], 0.78 - u * 0.3, 0);
      if (!ev[4]) {
        ctx.fillStyle = 'rgba(170,180,200,' + (0.7 * (1 - u)).toFixed(2) + ')';
        for (var k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(m[0] + (k - 1.5) * s * 0.06, m[1] - Math.abs(k - 1.5) * s * 0.02, s * 0.05, 0, Math.PI * 2); ctx.fill(); }
        return;
      }
      for (var j = 0; j < ev[4]; j++) etoile(ctx, m[0] + (j - (ev[4] - 1) / 2) * s * 0.13, m[1], s * 0.06 * (1 - u * 0.3), css(ev[4] > 1 ? OR : ev[3], 1 - u * 0.6));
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
