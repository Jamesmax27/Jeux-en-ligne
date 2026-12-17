/*
 * 20-arene : dessin des arènes (roche, décor, fond en parallaxe, ambiance, radar).
 *
 * Le contour de la roche est tiré de la grille de collision de la simulation (arene(i).g, cases de 16 px),
 * lissée puis découpée au seuil 0,5 (carrés marchants) : ce qu'on voit est ce qu'on touche, à quelques
 * pixels près. Chaque arène est peinte une fois dans un canvas à l'échelle 1 (gardé en cache), avec une
 * texture propre à son environnement (glace, orage, volcan), un liseré clair sur les bords, de la neige,
 * de l'herbe ou de la cendre sur les sols, des glaçons, des lianes ou des coulures aux plafonds.
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D, O = RR.O;
  var CASE = D.CASE;

  // Hasard du décor (jamais celui de la simulation).
  function alea(graine) {
    var a = graine >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // Palettes des trois environnements.
  var ENV = [
    { // glace
      roche: '#5a6f93', roche2: '#44577a', fonce: '#263552', liseré: '#cdeeff', cap: '#f4fbff', cap2: '#bfe6ff', trait: '#16223b',
      ciel: ['#0c1d3a', '#1b3a66', '#2f5f8f'], loin: '#16305a', loin2: '#22467a', lueur: 'rgba(140,220,255,.18)', part: 'neige',
    },
    { // orage
      roche: '#6b6478', roche2: '#544e62', fonce: '#2e2938', liseré: '#cfc6e6', cap: '#58c25a', cap2: '#3b9443', trait: '#1b1724',
      ciel: ['#1a1630', '#34305c', '#5a5486'], loin: '#262347', loin2: '#3a3666', lueur: 'rgba(190,170,255,.14)', part: 'pluie',
    },
    { // volcan
      roche: '#4b3532', roche2: '#3a2826', fonce: '#1f1414', liseré: '#ffb27a', cap: '#3a2a2a', cap2: '#ff7a2a', trait: '#140b0b',
      ciel: ['#1c0c0c', '#4a1612', '#8a2b12'], loin: '#2a1010', loin2: '#3d1612', lueur: 'rgba(255,120,40,.22)', part: 'braise',
    },
  ];
  RR.ENV = ENV;

  // --- Texture répétable de la roche (256 × 256) ------------------------------------------------
  var TUILES = [];
  function tuile(env) {
    if (TUILES[env]) return TUILES[env];
    var P = ENV[env], cv = document.createElement('canvas'), N = 256;
    cv.width = cv.height = N;
    var g = cv.getContext('2d'), r = alea(1000 + env * 77);
    g.fillStyle = P.roche; g.fillRect(0, 0, N, N);
    var rond = function (x, y, rr, couleur) {
      for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) { g.beginPath(); g.arc(x + dx * N, y + dy * N, rr, 0, Math.PI * 2); g.fillStyle = couleur; g.fill(); }
    };
    var i;
    for (i = 0; i < 70; i++) rond(r() * N, r() * N, 10 + r() * 34, r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)');
    // Strates : lignes ondulées
    g.lineWidth = 2;
    for (i = 0; i < 7; i++) {
      var y0 = (i + r() * 0.6) * N / 7, amp = 4 + r() * 6, ph = r() * 6.28;
      g.strokeStyle = i % 2 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.07)';
      g.beginPath();
      for (var x = 0; x <= N; x += 8) { var y = y0 + Math.sin(x / N * Math.PI * 2 + ph) * amp; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    // Petites pierres et éclats
    for (i = 0; i < 90; i++) {
      var px = r() * N, py = r() * N, s = 1.5 + r() * 3;
      rond(px, py, s, env === 0 && r() < 0.3 ? 'rgba(190,235,255,.35)' : env === 2 && r() < 0.18 ? 'rgba(255,140,50,.45)' : 'rgba(0,0,0,.18)');
    }
    if (env === 0) {
      // Veines de glace bleutée
      g.strokeStyle = 'rgba(170,225,255,.22)'; g.lineWidth = 3;
      for (i = 0; i < 6; i++) { var vx = r() * N, vy = r() * N; g.beginPath(); g.moveTo(vx, vy); for (var k = 0; k < 4; k++) { vx += (r() - 0.5) * 50; vy += r() * 30; g.lineTo(vx, vy); } g.stroke(); }
    }
    TUILES[env] = cv;
    return cv;
  }

  // --- Contour : champ lissé de la grille, puis carrés marchants -----------------------------------
  function champLisse(A) {
    var LW = A.gw + 2, LH = A.gh + 2, brut = new Float32Array(LW * LH), f = new Float32Array(LW * LH), I, J;
    for (J = 0; J < LH; J++) for (I = 0; I < LW; I++) {
      var i = I - 1, j = J - 1;
      brut[J * LW + I] = i < 0 || j < 0 || i >= A.gw || j >= A.gh ? 1 : A.g[j * A.gw + i];
    }
    var W = [1, 2, 1];
    for (J = 0; J < LH; J++) for (I = 0; I < LW; I++) {
      var s = 0;
      for (var b = -1; b <= 1; b++) for (var a = -1; a <= 1; a++) {
        var x = I + a, y = J + b, v = x < 0 || y < 0 || x >= LW || y >= LH ? 1 : brut[y * LW + x];
        s += v * W[a + 1] * W[b + 1];
      }
      f[J * LW + I] = s / 16;
    }
    return { LW: LW, LH: LH, f: f };
  }
  // Valeur du champ en un point du monde (bilinéaire) : > 0,5 dans la roche.
  function valeur(C, x, y) {
    var u = x / CASE + 0.5, v = y / CASE + 0.5, I = Math.floor(u), J = Math.floor(v), fx = u - I, fy = v - J;
    if (I < 0 || J < 0 || I >= C.LW - 1 || J >= C.LH - 1) return 1;
    var f = C.f, LW = C.LW;
    var a = f[J * LW + I], b = f[J * LW + I + 1], c = f[(J + 1) * LW + I], d = f[(J + 1) * LW + I + 1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }
  function contours(C) {
    var LW = C.LW, LH = C.LH, f = C.f, segs = [], parCle = {};
    var px = function (I) { return (I - 0.5) * CASE; };
    var pt = function (I1, J1, I2, J2) {
      var va = f[J1 * LW + I1], vb = f[J2 * LW + I2], t = (0.5 - va) / (vb - va);
      return [px(I1) + (px(I2) - px(I1)) * t, px(J1) + (px(J2) - px(J1)) * t];
    };
    var ajouter = function (k1, p1, k2, p2) {
      var s = { k1: k1, k2: k2, p1: p1, p2: p2, vu: false };
      segs.push(s);
      (parCle[k1] = parCle[k1] || []).push(s);
      (parCle[k2] = parCle[k2] || []).push(s);
    };
    for (var J = 0; J < LH - 1; J++) for (var I = 0; I < LW - 1; I++) {
      var a = f[J * LW + I] >= 0.5, b = f[J * LW + I + 1] >= 0.5, c = f[(J + 1) * LW + I + 1] >= 0.5, d = f[(J + 1) * LW + I] >= 0.5;
      var cas = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
      if (cas === 0 || cas === 15) continue;
      // Points sur les arêtes : haut (a-b), droite (b-c), bas (d-c), gauche (a-d).
      var H = function () { return ['h' + I + ',' + J, pt(I, J, I + 1, J)]; };
      var R = function () { return ['v' + (I + 1) + ',' + J, pt(I + 1, J, I + 1, J + 1)]; };
      var B = function () { return ['h' + I + ',' + (J + 1), pt(I, J + 1, I + 1, J + 1)]; };
      var L = function () { return ['v' + I + ',' + J, pt(I, J, I, J + 1)]; };
      var lier = function (x, y) { ajouter(x[0], x[1], y[0], y[1]); };
      var centre = (f[J * LW + I] + f[J * LW + I + 1] + f[(J + 1) * LW + I + 1] + f[(J + 1) * LW + I]) / 4 >= 0.5;
      switch (cas) {
        case 1: case 14: lier(L(), B()); break;
        case 2: case 13: lier(B(), R()); break;
        case 3: case 12: lier(L(), R()); break;
        case 4: case 11: lier(H(), R()); break;
        case 6: case 9: lier(H(), B()); break;
        case 7: case 8: lier(H(), L()); break;
        case 5: if (centre) { lier(H(), L()); lier(B(), R()); } else { lier(H(), R()); lier(L(), B()); } break;
        case 10: if (centre) { lier(H(), R()); lier(L(), B()); } else { lier(H(), L()); lier(B(), R()); } break;
      }
    }
    // Chaînage en boucles fermées.
    var boucles = [];
    for (var n = 0; n < segs.length; n++) {
      var s0 = segs[n];
      if (s0.vu) continue;
      s0.vu = true;
      var l = [s0.p1, s0.p2], debut = s0.k1, cle = s0.k2, garde = 0;
      while (cle !== debut && garde++ < 200000) {
        var suivants = parCle[cle] || [], s = null;
        for (var q = 0; q < suivants.length; q++) if (!suivants[q].vu) { s = suivants[q]; break; }
        if (!s) break;
        s.vu = true;
        if (s.k1 === cle) { l.push(s.p2); cle = s.k2; } else { l.push(s.p1); cle = s.k1; }
      }
      if (l.length > 3) { l.pop(); boucles.push(l); }
    }
    return boucles;
  }
  // Lissage de Chaikin (boucle fermée).
  function lisser(l, fois) {
    for (var k = 0; k < fois; k++) {
      var m = [];
      for (var i = 0; i < l.length; i++) {
        var a = l[i], b = l[(i + 1) % l.length];
        m.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      l = m;
    }
    return l;
  }
  function chemin(boucles, cadre) {
    var p = new Path2D();
    if (cadre) p.rect(-4, -4, cadre[0] + 8, cadre[1] + 8);
    boucles.forEach(function (l) {
      p.moveTo(l[0][0], l[0][1]);
      for (var i = 1; i < l.length; i++) p.lineTo(l[i][0], l[i][1]);
      p.closePath();
    });
    return p;
  }

  // Segments de bord qui regardent vers le haut (sols) ou le bas (plafonds) : [x1, y1, x2, y2, nx, ny].
  function bords(C, boucles) {
    var sols = [], plafonds = [];
    boucles.forEach(function (l) {
      for (var i = 0; i < l.length; i++) {
        var a = l[i], b = l[(i + 1) % l.length], tx = b[0] - a[0], ty = b[1] - a[1], n = Math.hypot(tx, ty);
        if (n < 0.01) continue;
        var nx = -ty / n, ny = tx / n, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        if (valeur(C, mx + nx * 6, my + ny * 6) >= 0.5) { nx = -nx; ny = -ny; }       // la normale va vers l'air
        var s = [a[0], a[1], b[0], b[1], nx, ny];
        if (ny < -0.55) sols.push(s); else if (ny > 0.6) plafonds.push(s);
      }
    });
    return { sols: sols, plafonds: plafonds };
  }

  // --- Peinture d'une arène ---------------------------------------------------------------------
  var CACHE = {};
  function batir(ia) {
    if (CACHE[ia]) return CACHE[ia];
    var A = O.arene(ia), P = ENV[A.env], C = champLisse(A);
    var boucles = contours(C).map(function (l) { return lisser(l, 2); });
    var cv = document.createElement('canvas');
    cv.width = A.W; cv.height = A.H;
    var g = cv.getContext('2d'), roc = chemin(boucles, [A.W, A.H]), r = alea(4242 + ia * 131);
    var motif = g.createPattern(tuile(A.env), 'repeat');
    // 1. Roche texturée, assombrie loin des bords
    g.save();
    g.clip(roc, 'evenodd');
    g.fillStyle = motif; g.fillRect(0, 0, A.W, A.H);
    g.fillStyle = 'rgba(0,0,0,.34)'; g.fillRect(0, 0, A.W, A.H);
    var trace = function (largeur, couleur) {
      g.lineWidth = largeur; g.strokeStyle = couleur; g.lineJoin = 'round';
      boucles.forEach(function (l) { g.beginPath(); g.moveTo(l[0][0], l[0][1]); for (var i = 1; i < l.length; i++) g.lineTo(l[i][0], l[i][1]); g.closePath(); g.stroke(); });
    };
    trace(70, 'rgba(255,255,255,.05)');
    trace(40, 'rgba(255,255,255,.06)');
    trace(18, P.lueur);
    // Fissures de lave (volcan) et cristaux pris dans la roche (glace)
    if (A.env === 2) {
      g.lineCap = 'round';
      for (var f = 0; f < 70; f++) {
        var x = r() * A.W, y = r() * A.H;
        if (valeur(C, x, y) < 0.9) continue;
        g.beginPath(); g.moveTo(x, y);
        for (var k = 0; k < 5; k++) { x += (r() - 0.5) * 60; y += (r() - 0.3) * 40; g.lineTo(x, y); }
        g.strokeStyle = 'rgba(255,90,20,.35)'; g.lineWidth = 7; g.stroke();
        g.strokeStyle = 'rgba(255,190,80,.9)'; g.lineWidth = 2; g.stroke();
      }
    } else if (A.env === 0) {
      for (var c = 0; c < 60; c++) {
        var cx = r() * A.W, cy = r() * A.H;
        if (valeur(C, cx, cy) < 0.95) continue;
        cristal(g, cx, cy, 6 + r() * 9, r() * 6.28, 'rgba(160,220,255,.35)');
      }
    }
    g.restore();
    // 2. Sols : neige, herbe, cendre chaude ; plafonds : glaçons, lianes, coulures
    var B = bords(C, boucles);
    g.lineCap = 'round'; g.lineJoin = 'round';
    var cap = function (largeur, couleur, enfonce) {
      g.lineWidth = largeur; g.strokeStyle = couleur;
      g.beginPath();
      B.sols.forEach(function (s) { g.moveTo(s[0] - s[4] * enfonce, s[1] - s[5] * enfonce); g.lineTo(s[2] - s[4] * enfonce, s[3] - s[5] * enfonce); });
      g.stroke();
    };
    cap(11, P.cap2, 4);
    cap(7, P.cap, 2);
    // Contour sombre
    g.lineWidth = 3.5; g.strokeStyle = P.trait;
    boucles.forEach(function (l) { g.beginPath(); g.moveTo(l[0][0], l[0][1]); for (var i = 1; i < l.length; i++) g.lineTo(l[i][0], l[i][1]); g.closePath(); g.stroke(); });
    // Décor posé sur les sols
    B.sols.forEach(function (s, i) {
      if (r() > (A.env === 1 ? 0.28 : 0.16)) return;
      var x = (s[0] + s[2]) / 2, y = (s[1] + s[3]) / 2;
      if (A.env === 0) cristal(g, x, y + 2, 7 + r() * 8, -Math.PI / 2 + (r() - 0.5) * 0.8, 'rgba(190,240,255,.95)');
      else if (A.env === 1) touffe(g, x, y + 1, r);
      else braise(g, x, y + 1, r);
    });
    B.plafonds.forEach(function (s) {
      if (r() > 0.2) return;
      var x = (s[0] + s[2]) / 2, y = (s[1] + s[3]) / 2;
      if (A.env === 0) glacon(g, x, y - 1, 8 + r() * 16);
      else if (A.env === 1) liane(g, x, y - 1, 14 + r() * 34, r);
      else coulure(g, x, y - 1, 6 + r() * 12);
    });
    // Courants chauds : marque discrète au sol
    // Radar : silhouette réduite
    var mini = document.createElement('canvas'), ech = 256 / A.W;
    mini.width = 256; mini.height = Math.round(A.H * ech);
    var gm = mini.getContext('2d');
    gm.scale(ech, ech);
    gm.fillStyle = 'rgba(255,244,220,.42)';
    gm.fill(roc, 'evenodd');
    CACHE[ia] = { A: A, cv: cv, mini: mini, roc: roc, motif: motif, env: A.env, boucles: boucles };
    var cles = Object.keys(CACHE);
    if (cles.length > 3) delete CACHE[cles[0] === String(ia) ? cles[1] : cles[0]];
    return CACHE[ia];
  }

  // --- Petits éléments de décor ----------------------------------------------------------------
  function cristal(g, x, y, t, a, couleur) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.beginPath(); g.moveTo(0, -t * 0.32); g.lineTo(t, 0); g.lineTo(0, t * 0.32); g.lineTo(-t * 0.2, 0); g.closePath();
    g.fillStyle = couleur; g.fill();
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(20,40,70,.55)'; g.stroke();
    g.beginPath(); g.moveTo(t * 0.1, -t * 0.12); g.lineTo(t * 0.7, -t * 0.02); g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke();
    g.restore();
  }
  function glacon(g, x, y, t) {
    g.beginPath(); g.moveTo(x - t * 0.3, y); g.lineTo(x, y + t); g.lineTo(x + t * 0.3, y); g.closePath();
    g.fillStyle = 'rgba(225,245,255,.92)'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(30,60,100,.6)'; g.stroke();
  }
  function touffe(g, x, y, r) {
    g.lineWidth = 2.2; g.strokeStyle = '#2f8a3a';
    for (var i = 0; i < 4; i++) { var dx = (i - 1.5) * 3; g.beginPath(); g.moveTo(x + dx, y); g.quadraticCurveTo(x + dx + (r() - 0.5) * 6, y - 6, x + dx + (r() - 0.5) * 8, y - 9 - r() * 6); g.stroke(); }
    if (r() < 0.35) { g.beginPath(); g.arc(x + 4, y - 10, 2.6, 0, 6.28); g.fillStyle = r() < 0.5 ? '#ffd23f' : '#ff7eb6'; g.fill(); }
  }
  function braise(g, x, y, r) {
    var t = 4 + r() * 5;
    g.beginPath(); g.ellipse(x, y - t * 0.4, t, t * 0.6, 0, 0, 6.28);
    g.fillStyle = '#2a1a18'; g.fill();
    g.beginPath(); g.ellipse(x - t * 0.2, y - t * 0.5, t * 0.45, t * 0.25, 0, 0, 6.28);
    g.fillStyle = 'rgba(255,120,40,.85)'; g.fill();
  }
  function liane(g, x, y, l, r) {
    g.lineWidth = 2.4; g.strokeStyle = '#3a8a46';
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 6, y + l * 0.3, x - 6, y + l * 0.6, x + (r() - 0.5) * 8, y + l); g.stroke();
    g.fillStyle = '#58c25a';
    for (var k = 1; k < 4; k++) { g.beginPath(); g.ellipse(x + (k % 2 ? 3 : -3), y + l * k / 4, 3.2, 1.8, k % 2 ? 0.6 : -0.6, 0, 6.28); g.fill(); }
  }
  function coulure(g, x, y, l) {
    g.beginPath(); g.moveTo(x - 3, y); g.quadraticCurveTo(x - 2, y + l * 0.7, x, y + l); g.quadraticCurveTo(x + 2, y + l * 0.7, x + 3, y); g.closePath();
    g.fillStyle = 'rgba(255,110,30,.85)'; g.fill();
  }

  // --- Fond : ciel, lointains en parallaxe -----------------------------------------------------
  var LOINS = [];
  function lointain(env) {
    if (LOINS[env]) return LOINS[env];
    var P = ENV[env], cv = document.createElement('canvas'), W = 1024, H = 640, r = alea(77 + env * 9);
    cv.width = W; cv.height = H;
    var g = cv.getContext('2d');
    // Deux rangées de silhouettes (plus loin : plus clair), répétables en largeur.
    [[P.loin2, 0.55, 0.35], [P.loin, 0.72, 0.5]].forEach(function (c, n) {
      g.fillStyle = c[0];
      g.beginPath(); g.moveTo(0, H);
      var base = H * c[1];
      for (var x = 0; x <= W; x += 16) {
        var y = base + Math.sin(x / W * Math.PI * 2 * (2 + n)) * 40 + Math.sin(x / W * Math.PI * 2 * (5 + n * 2) + n) * 22;
        if (env === 0) y -= Math.abs(Math.sin(x / W * Math.PI * 12 + n)) * 50;          // pics de glace
        if (env === 2 && Math.abs(x - W * (0.3 + n * 0.4)) < 140) y -= (140 - Math.abs(x - W * (0.3 + n * 0.4))) * 1.4;    // volcans lointains
        g.lineTo(x, y);
      }
      g.lineTo(W, H); g.closePath(); g.fill();
      // Plafond lointain (grotte)
      if (env !== 1) {
        g.beginPath(); g.moveTo(0, 0);
        for (var x2 = 0; x2 <= W; x2 += 16) g.lineTo(x2, H * (0.08 + n * 0.06) + Math.abs(Math.sin(x2 / W * Math.PI * (8 + n * 4))) * 70 * c[2]);
        g.lineTo(W, 0); g.closePath(); g.fill();
      }
    });
    if (env === 1) {
      // Nuages d'orage
      for (var i = 0; i < 18; i++) {
        var nx = r() * W, ny = 40 + r() * 200, nr = 30 + r() * 60;
        g.fillStyle = 'rgba(70,64,110,' + (0.35 + r() * 0.3) + ')';
        for (var dx = -W; dx <= W; dx += W) { g.beginPath(); g.ellipse(nx + dx, ny, nr * 1.8, nr * 0.7, 0, 0, 6.28); g.fill(); }
      }
    }
    if (env === 0) {
      for (var j = 0; j < 26; j++) cristal(g, r() * W, H * 0.5 + r() * H * 0.4, 10 + r() * 22, -Math.PI / 2 + (r() - 0.5), 'rgba(120,200,255,.3)');
    }
    LOINS[env] = cv;
    return cv;
  }

  // Ambiance (neige, pluie, braises) : calculée d'après le temps, sans état.
  function ambiance(g, env, camX, camY, vw, vh, t, z) {
    var n = env === 1 ? 70 : 50, i;
    g.save();
    if (env === 1) { g.strokeStyle = 'rgba(190,200,255,.35)'; g.lineWidth = 1.5; g.beginPath(); }
    for (i = 0; i < n; i++) {
      var h1 = ((i * 2654435761) >>> 0) / 4294967296, h2 = ((i * 2246822519 + 7) >>> 0) / 4294967296, h3 = ((i * 3266489917 + 3) >>> 0) / 4294967296;
      var par = 0.5 + h3 * 0.5, x, y;
      if (env === 0) {          // neige : chute lente, balancement
        x = h1 * vw + Math.sin(t * 0.8 + i) * 14 - camX * par * z;
        y = h2 * vh + t * (22 + h3 * 30) - camY * par * z;
      } else if (env === 1) {   // pluie : traits obliques rapides
        x = h1 * vw + t * 120 - camX * par * z;
        y = h2 * vh + t * (520 + h3 * 200) - camY * par * z;
      } else {                  // braises : montent
        x = h1 * vw + Math.sin(t * 1.3 + i * 2) * 20 - camX * par * z;
        y = h2 * vh - t * (40 + h3 * 50) - camY * par * z;
      }
      x = ((x % vw) + vw) % vw; y = ((y % vh) + vh) % vh;
      if (env === 0) { g.fillStyle = 'rgba(240,250,255,' + (0.4 + h3 * 0.5) + ')'; g.beginPath(); g.arc(x, y, 1.2 + h3 * 2.2, 0, 6.28); g.fill(); }
      else if (env === 1) { g.moveTo(x, y); g.lineTo(x - 4, y - 16); }
      else { g.fillStyle = 'rgba(255,' + Math.round(120 + h3 * 100) + ',40,' + (0.45 + 0.4 * Math.sin(t * 5 + i)) + ')'; g.fillRect(x, y, 2 + h3 * 2, 2 + h3 * 2); }
    }
    if (env === 1) g.stroke();
    g.restore();
  }

  // Fond d'écran (coordonnées de l'écran) : ciel en dégradé, lointains en parallaxe.
  function fond(g, env, camX, camY, vw, vh, z, t, A) {
    var P = ENV[env], gr = g.createLinearGradient(0, 0, 0, vh);
    var hy = A ? (camY / A.H) : 0.5;
    gr.addColorStop(0, P.ciel[0]); gr.addColorStop(0.55 + (0.5 - hy) * 0.2, P.ciel[1]); gr.addColorStop(1, P.ciel[2]);
    g.fillStyle = gr; g.fillRect(0, 0, vw, vh);
    var L = lointain(env), e = Math.max(vh / 640, 0.6) * 1.15, lw = L.width * e;
    var ox = -((camX * 0.22 * z) % lw), oy = vh - L.height * e + (A ? (A.H / 2 - camY) * 0.12 * z : 0);
    for (var x = ox - lw; x < vw + lw; x += lw) g.drawImage(L, x, oy, lw + 1, L.height * e);
    if (env === 2) {
      var lave = g.createLinearGradient(0, vh * 0.55, 0, vh);
      lave.addColorStop(0, 'rgba(255,80,20,0)'); lave.addColorStop(1, 'rgba(255,100,30,.35)');
      g.fillStyle = lave; g.fillRect(0, vh * 0.55, vw, vh * 0.45);
    }
    ambiance(g, env, camX, camY, vw, vh, t, z);
  }

  // Roche hors de l'arène (quand l'écran déborde) : même texture, assombrie (coordonnées du monde).
  function bordure(g, ar, x0, y0, x1, y1) {
    var A = ar.A;
    g.fillStyle = ar.motif;
    var rects = [[x0, y0, x1 - x0, -y0], [x0, A.H, x1 - x0, y1 - A.H], [x0, 0, -x0, A.H], [A.W, 0, x1 - A.W, A.H]];
    rects.forEach(function (q) { if (q[2] > 0 && q[3] > 0) g.fillRect(q[0], q[1], q[2], q[3]); });
    g.fillStyle = 'rgba(0,0,0,.34)';
    rects.forEach(function (q) { if (q[2] > 0 && q[3] > 0) g.fillRect(q[0], q[1], q[2], q[3]); });
  }

  RR.arene = { batir: batir, fond: fond, bordure: bordure, valeurChamp: valeur, cristal: cristal, alea: alea };
})();
