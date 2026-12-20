/*
 * 70-lecons (Hologrammes Brouillés) : petites animations de la fiche d'un niveau (dessin 2D, sans texte).
 * L'hologramme du niveau sur sa plaque, un doigt (anneau blanc) qui joue :
 *  echanger : toucher un morceau, puis un autre : ils s'échangent, un liseré vert dit qu'ils sont justes ;
 *  glisser  : un morceau glissé sur un autre s'échange avec lui ;
 *  tourner  : morceau choisi, bouton Tourner : un quart de tour, puis un autre, jusqu'à ce qu'il soit droit ;
 *  course   : à droite, la petite grille et la barre de chaque adversaire ; la mienne se remplit plus vite ;
 *  equipe   : mon coéquipier (pointillés de sa couleur) répare l'autre moitié de la même grille ;
 *  tout     : échanges et quarts de tour sur une grande grille.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, H = F.holo, PI = Math.PI;
  var W = 640, HT = 360;
  var GRILLE = { x: 54, y: 34, s: 292 };
  var BOUTON = { x: 520, y: 272, r: 42 };
  var ICONE = [new Path2D('M4.2 12a7.8 7.8 0 0 1 13.7-5.1'), new Path2D('M19.6 3.2l-.9 5.1-5-1.2z'), new Path2D('M19.8 12a7.8 7.8 0 0 1-13.7 5.1'), new Path2D('M4.4 20.8l.9-5.1 5 1.2z')];
  var tex = document.createElement('canvas'); tex.width = tex.height = 256;

  function lecon(n) {
    var L = O.NIVEAUX[n - 1] || O.NIVEAUX[0], type;
    if (n === 1) type = 'echanger';
    else if (n === 2) type = 'glisser';
    else if (n === 3) type = 'tourner';
    else if (L.eq) type = 'equipe';
    else if (n === 5) type = 'echanger';
    else if (L.n >= 4 && (n === 4 || n === 9 || n === 10 || n === 15 || n === 16 || n === 20)) type = 'course';
    else type = 'tout';
    return { type: type, G: n <= 4 ? 3 : L.g >= 5 ? 5 : 4, ho: L.ho, tourne: !!(L.fl & O.F_TOURNE) };
  }

  // --- Scénario : départ { g, r } et pas [t, quoi, a, b, qui] ------------------------------------------
  // quoi : 'va' (le doigt va à la case a, ou au bouton si a = −1), 'choisit', 'lache', 'echange', 'tourne',
  // 'glisse' (le doigt emmène le morceau de a vers b). qui : 0 moi, 1 mon coéquipier.
  function identite(N) { var g = []; for (var i = 0; i < N; i++) g.push(i); return g; }
  function scenario(l) {
    var G = l.G, N = G * G, g = identite(N), r = [], pas = [], t = 0.5, i;
    for (i = 0; i < N; i++) r.push(0);
    function echange(a, b, qui) {
      pas.push([t, 'va', a, 0, qui]); t += 0.55; pas.push([t, 'choisit', a, 0, qui]); t += 0.2;
      pas.push([t, 'va', b, 0, qui]); t += 0.55; pas.push([t, 'echange', a, b, qui]); t += 0.5;
    }
    function tour(a, n, qui) {
      pas.push([t, 'va', a, 0, qui]); t += 0.55; pas.push([t, 'choisit', a, 0, qui]); t += 0.2;
      pas.push([t, 'va', -1, 0, qui]); t += 0.55;
      for (var k = 0; k < n; k++) { pas.push([t, 'tourne', a, 0, qui]); t += 0.45; }
      pas.push([t, 'lache', a, 0, qui]); t += 0.3;
    }
    function melanger(a, b) { var x = g[a]; g[a] = g[b]; g[b] = x; }
    if (l.type === 'echanger') {
      var paires = G === 3 ? [[2, 6], [4, 8]] : [[1, 11], [6, 13], [3, 8]];
      paires.forEach(function (p) { melanger(p[0], p[1]); });
      paires.forEach(function (p) { echange(p[0], p[1], 0); });
    } else if (l.type === 'glisser') {
      melanger(1, 7); melanger(3, 5);
      [[1, 7], [3, 5]].forEach(function (p) {
        pas.push([t, 'va', p[0], 0, 0]); t += 0.6; pas.push([t, 'glisse', p[0], p[1], 0]); t += 1.0; pas.push([t, 'echange', p[0], p[1], 0]); t += 0.6;
      });
    } else if (l.type === 'tourner') {
      r[0] = 3; r[7] = 2;
      tour(0, 1, 0); tour(7, 2, 0);
    } else if (l.type === 'course') {
      melanger(1, 7); melanger(2, 4);
      if (G === 4) { melanger(9, 14); r[12] = 3; } else r[6] = 3;
      echange(1, 7, 0); echange(2, 4, 0);
      if (G === 4) { echange(9, 14, 0); tour(12, 1, 0); } else tour(6, 1, 0);
    } else if (l.type === 'equipe') {
      melanger(0, 5); melanger(10, 15); melanger(2, 7); melanger(8, 13); r[3] = 3; r[12] = 3;
      var t0 = t;
      echange(0, 5, 0); echange(2, 7, 0); tour(3, 1, 0);
      var tMoi = t; t = t0 + 0.3;
      echange(10, 15, 1); echange(8, 13, 1); tour(12, 1, 1);
      t = Math.max(t, tMoi);
    } else {
      if (G === 5) { melanger(0, 12); melanger(6, 18); melanger(3, 21); r[10] = 3; r[14] = 2; }
      else { melanger(0, 10); melanger(5, 15); r[3] = 3; r[12] = 2; }
      if (G === 5) { echange(0, 12, 0); echange(6, 18, 0); echange(3, 21, 0); tour(10, 1, 0); tour(14, 2, 0); }
      else { echange(0, 10, 0); echange(5, 15, 0); tour(3, 1, 0); tour(12, 2, 0); }
      if (!l.tourne) for (i = 0; i < N; i++) r[i] = 0;
    }
    if (!l.tourne) pas = pas.filter(function (p) { return p[1] !== 'tourne'; });
    return { G: G, N: N, g: g, r: r, pas: pas, fin: t, duree: t + 2.4 };
  }

  // État au temps t : grille, quarts de tour, case choisie (de chacun), dernier échange et dernier tour.
  function etatA(sc, t) {
    var g = sc.g.slice(), r = sc.r.slice(), sel = [-1, -1], dernier = null, tours = [], glisse = null, tapes = [];
    for (var i = 0; i < sc.pas.length; i++) {
      var p = sc.pas[i];
      if (p[0] > t) break;
      var q = p[4] || 0;
      if (p[1] === 'choisit') { sel[q] = p[2]; tapes.push([p[0], p[2], q]); }
      else if (p[1] === 'lache') sel[q] = -1;
      else if (p[1] === 'echange') {
        var a = p[2], b = p[3], x = g[a]; g[a] = g[b]; g[b] = x; x = r[a]; r[a] = r[b]; r[b] = x;
        sel[q] = -1; dernier = { t: p[0], a: a, b: b, glisse: i > 0 && sc.pas[i - 1][1] === 'glisse' }; tapes.push([p[0], b, q]);
      } else if (p[1] === 'tourne') { r[p[2]] = (r[p[2]] + 1) & 3; tours.push({ t: p[0], a: p[2] }); tapes.push([p[0], -1, q]); }
      else if (p[1] === 'glisse') glisse = { t: p[0], a: p[2], b: p[3] };
    }
    if (glisse && dernier && dernier.t > glisse.t) glisse = null;
    return { g: g, r: r, sel: sel, dernier: dernier, tours: tours, glisse: glisse, tapes: tapes };
  }

  function centre(sc, i) { var cs = GRILLE.s / sc.G; return { x: GRILLE.x + ((i % sc.G) + 0.5) * cs, y: GRILLE.y + (Math.floor(i / sc.G) + 0.5) * cs }; }
  function lisse(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  // Position du doigt de qui au temps t (entre deux pas « va »).
  function doigt(sc, t, qui) {
    var avant = null, apres = null;
    for (var i = 0; i < sc.pas.length; i++) {
      var p = sc.pas[i];
      if ((p[4] || 0) !== qui || (p[1] !== 'va' && p[1] !== 'glisse')) continue;
      var pos = p[1] === 'glisse' ? centre(sc, p[3]) : p[2] < 0 ? { x: BOUTON.x, y: BOUTON.y } : centre(sc, p[2]);
      var duree = p[1] === 'glisse' ? 1.0 : 0.5;
      if (p[0] <= t) avant = { t: p[0] + duree, pos: pos, de: avant ? avant.pos : null, t0: p[0] };
      else { apres = true; break; }
    }
    if (!avant) return null;
    if (avant.de && t < avant.t) { var u = lisse((t - avant.t0) / (avant.t - avant.t0)); return { x: avant.de.x + (avant.pos.x - avant.de.x) * u, y: avant.de.y + (avant.pos.y - avant.de.y) * u }; }
    return avant.pos;
  }

  function fond(c) {
    var g = c.createLinearGradient(0, 0, 0, HT);
    g.addColorStop(0, '#0b0826'); g.addColorStop(0.65, '#120c34'); g.addColorStop(1, '#05040f');
    c.fillStyle = g; c.fillRect(0, 0, W, HT);
    c.strokeStyle = 'rgba(160,110,255,0.18)'; c.lineWidth = 1;
    for (var i = 1; i < 6; i++) { var y = HT * 0.72 + i * i * 2.2; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    var pg = c.createRadialGradient(GRILLE.x + GRILLE.s / 2, GRILLE.y + GRILLE.s + 8, 0, GRILLE.x + GRILLE.s / 2, GRILLE.y + GRILLE.s + 8, GRILLE.s * 0.5);
    pg.addColorStop(0, 'rgba(140,230,255,0.45)'); pg.addColorStop(1, 'rgba(140,230,255,0)');
    c.fillStyle = pg; c.fillRect(0, GRILLE.y + GRILLE.s - 40, W, 80);
  }
  function plaque(c, fini) {
    var x = GRILLE.x - 8, y = GRILLE.y - 8, s = GRILLE.s + 16;
    c.fillStyle = 'rgba(8,10,34,0.7)'; c.fillRect(x, y, s, s);
    c.strokeStyle = fini ? 'rgba(255,226,122,0.95)' : 'rgba(150,230,255,0.75)'; c.lineWidth = 2; c.strokeRect(x, y, s, s);
  }
  function morceau(c, sc, p, x, y, a, hc, juste, haut) {
    var n = 256 / sc.G;
    c.save(); c.translate(x, y); c.rotate(a);
    if (haut) { c.scale(1.08, 1.08); c.shadowColor = 'rgba(160,240,255,0.9)'; c.shadowBlur = 14; c.fillStyle = '#000'; c.fillRect(-hc, -hc, 2 * hc, 2 * hc); c.shadowBlur = 0; }
    c.drawImage(tex, (p % sc.G) * n, Math.floor(p / sc.G) * n, n, n, -hc, -hc, 2 * hc, 2 * hc);
    c.lineWidth = juste ? 2.2 : 1; c.strokeStyle = juste ? 'rgba(120,255,210,0.95)' : 'rgba(170,220,255,0.4)';
    c.strokeRect(-hc, -hc, 2 * hc, 2 * hc);
    if (haut) { c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.strokeRect(-hc - 3, -hc - 3, 2 * hc + 6, 2 * hc + 6); }
    c.restore();
  }
  function bouton(c, appui) {
    var b = BOUTON, s = appui ? 0.9 : 1;
    c.save(); c.translate(b.x, b.y); c.scale(s, s);
    var g = c.createRadialGradient(-10, -12, 4, 0, 0, b.r);
    g.addColorStop(0, '#e6fdff'); g.addColorStop(0.62, '#2bc4e6'); g.addColorStop(1, '#3b4bd8');
    c.shadowColor = 'rgba(95,242,255,0.7)'; c.shadowBlur = 18;
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, b.r, 0, PI * 2); c.fill(); c.shadowBlur = 0;
    c.translate(-21, -21); c.scale(1.75, 1.75);
    c.strokeStyle = '#03030c'; c.fillStyle = '#03030c'; c.lineWidth = 2.4; c.lineCap = 'round';
    c.stroke(ICONE[0]); c.fill(ICONE[1]); c.stroke(ICONE[2]); c.fill(ICONE[3]);
    c.restore();
  }
  // Panneau de la course : trois adversaires, leur petite grille et leur barre.
  var RIVAUX = [[1, 0.78], [2, 0.6], [3, 0.7]];
  function panneau(c, sc, t, moi) {
    var x = 392, y = 40;
    var lignes = [[0, moi]].concat(RIVAUX.map(function (r) { return [r[0], Math.min(0.92, 0.12 + (t / sc.duree) * r[1])]; }));
    lignes.forEach(function (l, k) {
      var yy = y + k * 52, coul = F.css(F.COULEURS[l[0]]);
      c.fillStyle = k === 0 ? 'rgba(40,24,70,0.9)' : 'rgba(7,8,28,0.85)'; c.fillRect(x, yy, 220, 42);
      c.fillStyle = coul; c.fillRect(x, yy, 5, 42);
      var cs = 30 / sc.G, n = Math.round(l[1] * sc.N);
      for (var i = 0; i < sc.N; i++) { c.fillStyle = i < n ? coul : 'rgba(120,140,200,0.25)'; c.fillRect(x + 12 + (i % sc.G) * cs, yy + 6 + Math.floor(i / sc.G) * cs, cs - 1.5, cs - 1.5); }
      c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(x + 54, yy + 18, 150, 7);
      c.fillStyle = coul; c.fillRect(x + 54, yy + 18, 150 * l[1], 7);
      if (k === 0 && l[1] >= 1) { c.strokeStyle = 'rgba(255,226,122,0.95)'; c.lineWidth = 2; c.strokeRect(x, yy, 220, 42); }
    });
  }

  function dessiner(c, sc, l, t, temps) {
    fond(c);
    H.peindre(tex.getContext('2d'), l.ho, 256, temps);
    var st = etatA(sc, t), G = sc.G, cs = GRILLE.s / G, hc = cs / 2 - 1.5, i;
    var fini = t >= sc.fin;
    plaque(c, fini);
    var haut = [];
    for (i = 0; i < sc.N; i++) {
      var p = st.g[i], pos = centre(sc, i), a = st.r[i] * PI / 2;
      var d = st.dernier;
      if (d && t - d.t < 0.4 && !d.glisse && (i === d.a || i === d.b)) {
        var de = centre(sc, i === d.a ? d.b : d.a), u = lisse((t - d.t) / 0.4);
        pos = { x: de.x + (pos.x - de.x) * u, y: de.y + (pos.y - de.y) * u };
        haut.push([p, pos.x, pos.y, a, false]); continue;
      }
      for (var k = st.tours.length - 1; k >= 0; k--) if (st.tours[k].a === i && t - st.tours[k].t < 0.3) { a -= (1 - lisse((t - st.tours[k].t) / 0.3)) * PI / 2; break; }
      if (st.glisse && i === st.glisse.a) { var f = doigt(sc, t, 0) || pos; haut.push([p, f.x, f.y, a, true]); continue; }
      var choisi = st.sel[0] === i;
      if (choisi) { haut.push([p, pos.x, pos.y, a, true]); continue; }
      morceau(c, sc, p, pos.x, pos.y, a, hc, p === i && st.r[i] === 0, false);
      if (st.sel[1] === i) {
        c.save(); c.setLineDash([6, 5]); c.lineDashOffset = -t * 20; c.strokeStyle = F.css(F.COULEURS[0]); c.lineWidth = 3;
        c.strokeRect(pos.x - hc, pos.y - hc, 2 * hc, 2 * hc); c.restore();
      }
    }
    haut.forEach(function (h) { morceau(c, sc, h[0], h[1], h[2], h[3], hc, false, h[4]); });
    // Image reconstituée : une lumière la balaie.
    if (fini) {
      var v = (t - sc.fin) / 1.4;
      if (v < 1) {
        var bx = GRILLE.x - 60 + v * (GRILLE.s + 120), gr = c.createLinearGradient(bx - 50, 0, bx + 50, 0);
        gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,250,210,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.save(); c.beginPath(); c.rect(GRILLE.x, GRILLE.y, GRILLE.s, GRILLE.s); c.clip();
        c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(GRILLE.x, GRILLE.y, GRILLE.s, GRILLE.s); c.restore();
      }
    }
    // À droite : bouton Tourner, ou panneau de la course.
    var appui = false;
    for (i = 0; i < st.tapes.length; i++) if (st.tapes[i][1] < 0 && t - st.tapes[i][0] < 0.18) appui = true;
    if (l.type === 'course') {
      var ok = 0; for (i = 0; i < sc.N; i++) if (st.g[i] === i && st.r[i] === 0) ok++;
      panneau(c, sc, t, ok / sc.N);
      if (l.tourne) { BOUTON.y = 300; bouton(c, appui); }
    } else if (l.tourne || l.type === 'equipe') { BOUTON.y = 272; bouton(c, appui); }
    else {
      // Modèle miniature à droite.
      c.fillStyle = 'rgba(6,8,26,0.85)'; c.fillRect(432, 92, 156, 156);
      c.drawImage(tex, 436, 96, 148, 148);
      c.strokeStyle = fini ? 'rgba(255,226,122,0.95)' : 'rgba(150,230,255,0.8)'; c.lineWidth = 2; c.strokeRect(432, 92, 156, 156);
    }
    // Doigts : le mien (anneau blanc), celui du coéquipier (anneau de sa couleur).
    [0, 1].forEach(function (qui) {
      var pt = doigt(sc, t, qui); if (!pt || t > sc.fin + 0.2) return;
      var tape = 0;
      for (var j = 0; j < st.tapes.length; j++) if (st.tapes[j][2] === qui && t - st.tapes[j][0] < 0.35) tape = 1 - (t - st.tapes[j][0]) / 0.35;
      c.strokeStyle = qui ? F.css(F.COULEURS[0]) : '#ffffff'; c.lineWidth = 3;
      c.shadowColor = qui ? 'rgba(61,139,255,0.9)' : 'rgba(255,255,255,0.9)'; c.shadowBlur = 10;
      c.beginPath(); c.arc(pt.x, pt.y, 15, 0, PI * 2); c.stroke();
      if (tape > 0) { c.globalAlpha = tape; c.beginPath(); c.arc(pt.x, pt.y, 15 + (1 - tape) * 18, 0, PI * 2); c.stroke(); c.globalAlpha = 1; }
      c.shadowBlur = 0;
    });
  }

  F.lecons = {
    jouer: function (cv, n) {
      var l = lecon(n), sc = scenario(l), ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
      function image() {
        if (fini) return;
        var s = (performance.now() - t0) / 1000;
        try { dessiner(ctx, sc, l, s % sc.duree, s); } catch (e) { /* une image ratée n'arrête rien */ }
        id = requestAnimationFrame(image);
      }
      image();
      return { arreter: function () { fini = true; cancelAnimationFrame(id); } };
    },
    _scenario: function (n) { var l = lecon(n); return { l: l, sc: scenario(l) }; },
  };
})();
