/*
 * 70-lecons (Grand Prix des Lucioles) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus,
 * sans texte). Un bout de piste de sable dans le jardin la nuit, bordé de rouge et de crème ; l'arrivée en haut.
 * Sur un canevas plus large que haut, tout le dessin est couché d'un quart de tour (l'arrivée à droite).
 * Mon bolide porte l'anneau blanc, les autres un anneau de la couleur de leur équipe.
 *  base      : la piste tourne ; la flèche tenue (petite croix dans le coin ; au doigt, la manette ronde) fait
 *              tourner mon bolide.
 *  turbo     : je roule sur une dalle turbo et je double un bolide.
 *  brindille : un bolide roule sur la brindille et ralentit ; je passe par le côté libre.
 *  caillou   : un bolide fonce dans un caillou et s'arrête net ; je le contourne.
 *  tampon    : je tamponne un bolide, qui part vers le bord.
 *  equipe    : mon coéquipier et moi passons la ligne devant les rouges.
 *  flaque    : dans la flaque, je glisse et je tourne mal ; un autre l'évite.
 *  goutte    : l'ombre d'une goutte grossit ; un bolide passe dessous au mauvais moment et fait la culbute.
 *  melange   : dalle turbo, caillou et flaque à la suite.
 *  depart    : huit bolides en quinconce, les feux passent au vert, tout le monde s'élance.
 *  epingle   : virage en épingle : je tourne tôt et serre l'intérieur ; un autre part large et touche le bord.
 *  chicane   : la piste fait deux crochets ; je prends les trois dalles turbo.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3, VIOLET = 4, ORANGE = 5, ROSE = 6, TURQUOISE = 7;
  var PI = Math.PI, RW = 1.5;                       // demi-largeur de la piste dessinée

  // Arc de cercle en clés [t, x, y] : centre (cx, cy), rayon r, angles a0 → a1 (radians, y vers le bas).
  function arc(cx, cy, r, a0, a1, t0, t1, n) {
    var l = [];
    for (var i = 0; i <= n; i++) { var f = i / n, a = a0 + (a1 - a0) * f; l.push([t0 + (t1 - t0) * f, cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return l;
  }
  function pts(cl) { return cl.map(function (k) { return [k[1], k[2]]; }); }

  // bolides : { c, moi, t (0 capsule, 1 coque, 2 jouet), cles: [[t, x, y]], turbos, frein, glisse, culbutes, caches : [[t0, t1]] }
  // décor : route [[x, y]…], arrivee (y), turbos [[x, y, angle]], brindilles [[x0, x1, y]], cailloux [[x, y, r]],
  // flaques [[x, y, rx, ry]], gouttes [{ x, y, per, ph, bx }], feux (temps du vert), fleches [[t0, t1, 'h'|'hd'|…]] ;
  // evts : [t, 'choc' | 'plouf' | 'turbo' | 'gagne', x, y].
  var DROITE = [[0, 5.2], [0, -5.2]];
  var SCRIPTS = {
    base: (function () {
      var route = [[-1.8, 5.2], [-1.8, 1.4]].concat(pts(arc(0, 1.4, 1.8, PI, PI * 1.5, 0, 1, 6))).concat([[0, -0.4]]).concat(pts(arc(0, -2.2, 1.8, PI * 0.5, 0, 0, 1, 6))).concat([[1.8, -5.2]]);
      var moi = [[0, -1.8, 4.6], [1.5, -1.8, 1.4]].concat(arc(0, 1.4, 1.8, PI, PI * 1.5, 1.7, 2.5, 5)).concat(arc(0, -2.2, 1.8, PI * 0.5, 0, 2.6, 3.4, 5)).concat([[4.6, 1.8, -3.6], [6.0, 1.8, -6]]);
      return {
        duree: 6.6, route: route, croix: [2.0, 3.6, 1],
        fleches: [[0, 1.5, 'h'], [1.5, 2.5, 'hd'], [2.5, 2.6, 'd'], [2.6, 3.4, 'hd'], [3.4, 6.6, 'h']],
        bolides: [{ c: BLEU, moi: true, t: 0, cles: moi }],
        evts: [],
      };
    })(),
    turbo: {
      duree: 6.0, route: DROITE, turbos: [[-0.6, 0.6, 0]],
      bolides: [
        { c: BLEU, moi: true, t: 0, cles: [[0, -0.6, 4.6], [2.0, -0.6, 0.7], [2.4, -0.6, 0.0], [3.4, -0.5, -3.6], [4.2, -0.5, -6]], turbos: [[2.15, 3.8]] },
        { c: ROUGE, t: 1, cles: [[0, 0.7, 2.6], [3.0, 0.7, -0.6], [6.0, 0.7, -3.8]] },
      ],
      evts: [[2.15, 'turbo', -0.6, 0.6]],
    },
    brindille: {
      duree: 6.4, route: DROITE, brindilles: [[-RW, 0.2, 0.2]],
      bolides: [
        { c: BLEU, moi: true, t: 2, cles: [[0, 0.3, 4.6], [1.2, 0.5, 2.8], [2.2, 0.9, 1.0], [3.4, 0.6, -1.4], [5.2, 0.2, -4.6], [6.0, 0.2, -6]] },
        { c: VERT, t: 0, cles: [[0, -0.8, 3.2], [1.6, -0.8, 0.7], [3.2, -0.8, -0.2], [6.4, -0.6, -2.4]], frein: [[1.6, 3.2]] },
      ],
      evts: [],
    },
    caillou: {
      duree: 6.4, route: DROITE, cailloux: [[0.5, -0.4, 0.42]],
      bolides: [
        { c: BLEU, moi: true, t: 1, cles: [[0, -0.2, 4.6], [1.4, -0.2, 2.0], [2.2, -0.7, 0.4], [2.8, -0.8, -0.6], [3.6, -0.3, -2.4], [5.0, 0, -4.8], [6.4, 0, -6]] },
        { c: ORANGE, t: 2, cles: [[0, 0.5, 2.8], [1.6, 0.5, 0.2], [2.6, 0.5, 0.2], [3.8, 0.9, -0.2], [6.4, 0.8, -2.8]] },
      ],
      evts: [[1.6, 'choc', 0.5, 0.0]],
    },
    tampon: {
      duree: 6.2, route: DROITE,
      bolides: [
        { c: BLEU, moi: true, t: 0, cles: [[0, -0.6, 4.6], [1.6, -0.3, 1.6], [1.9, 0.05, 1.1], [2.4, -0.1, 0.4], [4.4, -0.2, -2.8], [6.2, -0.2, -5]] },
        { c: ROSE, t: 1, cles: [[0, 0.7, 4.2], [1.9, 0.6, 1.0], [2.3, 1.1, 0.7], [2.7, 1.2, 0.5], [6.2, 0.9, -2.6]] },
        { c: JAUNE, t: 2, cles: [[0, -0.2, 2.4], [6.2, -0.5, -4.2]] },
      ],
      evts: [[1.9, 'choc', 0.35, 1.05]],
    },
    equipe: {
      duree: 6.4, route: DROITE, arrivee: -2.6,
      bolides: [
        { c: BLEU, moi: true, t: 0, cles: [[0, -0.6, 3.6], [3.0, -0.6, -2.6], [4.2, -0.6, -4.4], [4.6, -0.6, -6]] },
        { c: BLEU, t: 2, cles: [[0, 0.6, 4.0], [3.3, 0.6, -2.6], [4.4, 0.6, -4.4], [4.8, 0.6, -6]] },
        { c: ROUGE, t: 1, cles: [[0, -0.1, 4.8], [4.0, -0.1, -2.2], [4.4, -0.1, -2.9], [5.6, 0, -6]] },
        { c: ROUGE, t: 0, cles: [[0, 1.0, 5.2], [4.4, 1.0, -2.0], [6.0, 1.0, -6]] },
      ],
      evts: [[3.0, 'gagne', -0.6, -2.6], [3.3, 'gagne', 0.6, -2.6]],
    },
    flaque: {
      duree: 6.6, route: DROITE, flaques: [[-0.4, 0.4, 1.0, 1.3]],
      bolides: [
        { c: BLEU, moi: true, t: 1, cles: [[0, -0.4, 4.6], [1.6, -0.4, 1.8], [2.2, -0.1, 0.8], [2.8, 0.3, -0.1], [3.4, 0.8, -1.0], [4.4, 0.4, -2.6], [6.0, 0, -5], [6.6, 0, -6]], glisse: [[1.7, 3.2]] },
        { c: TURQUOISE, t: 0, cles: [[0, 1.0, 3.4], [6.6, 1.0, -3.4]] },
      ],
      evts: [[1.7, 'plouf', -0.4, 1.4]],
    },
    goutte: {
      duree: 6.8, route: DROITE, gouttes: [{ x: 0.3, y: -0.2, per: 3.4, ph: 1.2, bx: 2.6 }],
      bolides: [
        { c: BLEU, moi: true, t: 2, cles: [[0, -0.7, 4.6], [1.2, -0.7, 2.8], [2.6, -0.7, 2.4], [3.4, -0.6, 0.6], [5.0, -0.6, -2.4], [6.8, -0.6, -6]] },
        { c: VIOLET, t: 0, cles: [[0, 0.4, 3.6], [2.2, 0.3, -0.1], [3.0, 0.3, -0.2], [3.4, 0.3, -0.5], [6.8, 0.4, -3.4]], culbutes: [[2.2, 3.1]] },
      ],
      evts: [[2.2, 'plouf', 0.3, -0.2]],
    },
    melange: {
      duree: 7.2, route: DROITE, turbos: [[-0.6, 2.6, 0]], cailloux: [[-0.5, -0.6, 0.4]], flaques: [[0.8, -2.7, 0.7, 1.0]],
      bolides: [
        { c: BLEU, moi: true, t: 0, cles: [[0, -0.6, 4.8], [1.2, -0.6, 3.0], [1.6, -0.6, 2.2], [2.2, -0.2, 0.5], [2.5, 0.5, -0.4], [2.8, 0.0, -1.4], [3.1, -0.7, -2.2], [3.5, -0.6, -3.4], [4.0, -0.6, -6]], turbos: [[1.4, 2.9]] },
        { c: ROUGE, t: 2, cles: [[0, 0.5, 3.0], [2.4, 0.6, -1.8], [3.0, 0.8, -2.5], [4.4, 1.1, -3.4], [7.2, 0.8, -6]], glisse: [[2.5, 4.2]] },
      ],
      evts: [[1.4, 'turbo', -0.6, 2.6]],
    },
    depart: {
      duree: 6.0, route: DROITE, feux: 1.3, grille: 2.8,
      bolides: (function () {
        var cols = [BLEU, ROUGE, VERT, JAUNE, VIOLET, ORANGE, ROSE, TURQUOISE], l = [];
        for (var i = 0; i < 8; i++) {
          var x = (2 * i + 1 - 8) * 0.17, y0 = 3.3 + (i & 1) * 0.9, arr = -5.6 + ((i * 5) % 8) * 0.35;
          l.push({ c: cols[i], moi: i === 3, t: i % 3, cles: [[0, x, y0], [1.3, x, y0], [1.9 + (i & 1) * 0.12, x, y0 - 1.0], [6.0, x * 1.3, arr]] });
        }
        return l;
      })(),
      evts: [],
    },
    epingle: (function () {
      var R = 1.75, route = [[-R, 5.2], [-R, -1.6]].concat(pts(arc(0, -1.6, R, PI, PI * 2, 0, 1, 12))).concat([[R, 5.2]]);
      var moi = [[0, -R, 4.6], [1.6, -R + 0.2, 0.2], [1.9, -R + 0.4, -1.4]].concat(arc(0, -1.6, R - 0.4, PI, PI * 2, 2.1, 3.3, 8)).concat([[3.5, R - 0.4, -1.4], [5.4, R, 3.6], [6.6, R, 6]]);
      var autre = [[0, -R - 0.15, 5.4], [1.8, -R - 0.2, 0.0], [2.3, -R - 0.1, -1.6], [2.8, -R + 0.4, -2.95], [3.0, -R + 0.7, -3.25], [3.6, -R + 0.9, -3.0], [4.4, 0, -2.6], [5.2, R - 0.4, -1.4], [6.6, R, 2.4]];
      return {
        duree: 6.6, route: route, largeur: 1.05, croix: [0, 3.3, 0.62],
        fleches: [[0, 1.6, 'h'], [1.6, 2.1, 'hd'], [2.1, 2.9, 'd'], [2.9, 3.3, 'bd'], [3.3, 6.6, 'b']],
        bolides: [{ c: BLEU, moi: true, t: 1, cles: moi }, { c: JAUNE, t: 0, cles: autre }],
        evts: [[3.0, 'choc', -R + 0.6, -3.45]],
      };
    })(),
    chicane: (function () {
      var route = [[0, 5.2], [0, 2.4], [-1.4, 1.2], [-1.4, 0.2], [0.6, -1.2], [0.6, -2.2], [-0.4, -3.4], [-0.4, -5.2]];
      var moi = [[0, 0, 4.8], [1.0, 0, 2.6], [1.5, -1.2, 1.5], [1.9, -1.3, 0.3], [2.4, 0.3, -1.0], [2.8, 0.6, -2.0], [3.2, -0.2, -3.2], [3.6, -0.4, -4.4], [4.2, -0.4, -6]];
      return {
        duree: 6.0, route: route, largeur: 1.35, turbos: [[-1.25, 0.8, -0.2], [0.5, -1.55, 0.2], [-0.35, -4.0, 0]],
        bolides: [
          { c: BLEU, moi: true, t: 2, cles: moi, turbos: [[1.75, 2.35], [2.65, 3.2], [3.55, 4.2]] },
          { c: VERT, t: 1, cles: [[0, 0.4, 3.4], [1.6, -1.1, 1.0], [2.6, 0.7, -1.2], [3.6, -0.3, -3.0], [6.0, -0.4, -6]] },
        ],
        evts: [[1.75, 'turbo', -1.25, 0.8], [2.65, 'turbo', 0.5, -1.55], [3.55, 'turbo', -0.35, -4.0]],
      };
    })(),
  };
  var LECONS = [null, 'base', 'turbo', 'brindille', 'caillou', 'tampon', 'equipe', 'flaque', 'goutte', 'melange', 'depart',
    'equipe', 'epingle', 'epingle', 'equipe', 'flaque', 'chicane', 'equipe', 'caillou', 'equipe', 'depart'];

  // Position à l'instant t (vitesse constante entre deux clés).
  function position(cles, t) {
    if (t <= cles[0][0]) return [cles[0][1], cles[0][2]];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) { var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    }
    var z = cles[cles.length - 1];
    return [z[1], z[2]];
  }
  function dans(l, t) { if (!l) return -1; for (var i = 0; i < l.length; i++) if (t >= l[i][0] && t < l[i][1]) return (t - l[i][0]) / (l[i][1] - l[i][0]); return -1; }
  // Sens de la course, lissé sur un petit intervalle (pas de cap qui saute aux clés).
  function cap(p, t) {
    var a = position(p.cles, t - 0.12), b = position(p.cles, t + 0.12), dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.004) return p.capVu === undefined ? -PI / 2 : p.capVu;
    p.capVu = Math.atan2(dy, dx);
    return p.capVu;
  }

  var VIF = [];
  function rgb(i) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push(((h >> 16) & 255) + ',' + ((h >> 8) & 255) + ',' + (h & 255)); });
    return VIF[i];
  }
  function css(i, a) { return 'rgba(' + rgb(i) + ',' + (a === undefined ? 1 : a) + ')'; }
  function halo(ctx, x, y, r, c, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
  function chemin(ctx, X, Y, l) { ctx.beginPath(); l.forEach(function (q, i) { if (i) ctx.lineTo(X(q[0]), Y(q[1])); else ctx.moveTo(X(q[0]), Y(q[1])); }); }

  // --- Jardin et piste ----------------------------------------------------------------------------------
  function jardin(ctx, s, X, Y, Wp, Hp, t) {
    ctx.fillStyle = '#0f2a1d'; ctx.fillRect(-Wp / 2, -Hp / 2, Wp, Hp);
    // Touffes d'herbe et petites fleurs lumineuses.
    ctx.lineCap = 'round';
    for (var i = 0; i < 90; i++) {
      var x = (hash(i * 3.7) - 0.5) * Wp, y = (hash(i * 5.3) - 0.5) * Hp;
      ctx.strokeStyle = i % 3 ? 'rgba(120,200,110,0.35)' : 'rgba(60,140,80,0.5)'; ctx.lineWidth = Math.max(1.5, s * 0.05);
      for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + k * s * 0.14, y - s * (0.22 + 0.06 * (k === 0))); ctx.stroke(); }
    }
    for (i = 0; i < 10; i++) {
      var fx = (hash(i * 9.1 + 2) - 0.5) * Wp, fy = (hash(i * 4.4 + 7) - 0.5) * Hp;
      halo(ctx, fx, fy, s * 0.35, i % 2 ? '255,140,220' : '140,200,255', 0.35);
      ctx.fillStyle = i % 2 ? '#ffb3ea' : '#bfe3ff'; ctx.beginPath(); ctx.arc(fx, fy, s * 0.07, 0, PI * 2); ctx.fill();
    }
  }
  function piste(ctx, s, X, Y, sc) {
    var l = sc.route, w = (sc.largeur || RW);
    ctx.lineJoin = 'round'; ctx.lineCap = 'butt';
    // Ombre, bordures rayées (crème puis rouge en tirets), sable.
    chemin(ctx, X, Y, l); ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = (w + 0.4) * 2 * s; ctx.stroke();
    chemin(ctx, X, Y, l); ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = (w + 0.2) * 2 * s; ctx.stroke();
    ctx.setLineDash([s * 0.5, s * 0.5]);
    chemin(ctx, X, Y, l); ctx.strokeStyle = '#e0503e'; ctx.lineWidth = (w + 0.2) * 2 * s; ctx.stroke();
    ctx.setLineDash([]);
    chemin(ctx, X, Y, l); ctx.strokeStyle = '#c9b48c'; ctx.lineWidth = w * 2 * s; ctx.stroke();
    chemin(ctx, X, Y, l); ctx.strokeStyle = 'rgba(255,240,205,0.25)'; ctx.lineWidth = w * 1.2 * s; ctx.stroke();
  }
  function lanternes(ctx, s, X, Y, sc, t) {
    // Lucioles au bord de la piste : une lumière douce qui palpite.
    var l = sc.route, w = (sc.largeur || RW) + 0.55;
    for (var i = 0; i + 1 < l.length; i++) {
      var a = l[i], b = l[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy);
      if (L < 1.5) continue;
      for (var u = 0.5; u < L; u += 2.4) {
        var x = a[0] + dx * u / L, y = a[1] + dy * u / L, cote = (i + Math.round(u)) % 2 ? 1 : -1;
        var px = x - dy / L * w * cote, py = y + dx / L * w * cote, al = 0.6 + 0.4 * Math.sin(t * 3 + i + u);
        halo(ctx, X(px), Y(py), s * 1.1, '255,235,120', 0.22 * al);
        ctx.fillStyle = 'rgba(240,255,150,' + (0.7 + 0.3 * al).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(X(px), Y(py), s * 0.08, 0, PI * 2); ctx.fill();
      }
    }
  }
  function arrivee(ctx, s, X, Y, y, w) {
    var n = 8, l = 2 * w / n;
    for (var i = 0; i < n; i++) for (var j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#1a1c24' : '#f4f1e6';
      ctx.fillRect(X(-w + i * l), Y(y) + (j - 1) * s * 0.18, l * s, s * 0.18);
    }
    halo(ctx, X(-w - 0.3), Y(y), s * 0.6, '255,230,140', 0.6); halo(ctx, X(w + 0.3), Y(y), s * 0.6, '255,230,140', 0.6);
  }

  // --- Obstacles ------------------------------------------------------------------------------------------
  function dalle(ctx, s, X, Y, d, t) {
    ctx.save(); ctx.translate(X(d[0]), Y(d[1])); ctx.rotate(d[2] || 0);
    var c = s * 0.55;
    halo(ctx, 0, 0, s * 1.0, '255,200,40', 0.25 + 0.15 * Math.sin(t * 6));
    ctx.fillStyle = '#5a3a00'; ctx.fillRect(-c, -c, 2 * c, 2 * c);
    ctx.save(); ctx.beginPath(); ctx.rect(-c, -c, 2 * c, 2 * c); ctx.clip();
    ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = Math.max(2, s * 0.12); ctx.lineJoin = 'miter';
    for (var k = -1; k <= 2; k++) {
      var y = c - ((t * 1.4) % 1) * c * 1.1 - k * c * 0.7;
      ctx.beginPath(); ctx.moveTo(-c * 0.75, y + c * 0.35); ctx.lineTo(0, y - c * 0.1); ctx.lineTo(c * 0.75, y + c * 0.35); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,230,150,0.8)'; ctx.lineWidth = 2; ctx.strokeRect(-c, -c, 2 * c, 2 * c);
    ctx.restore();
  }
  function brindille(ctx, s, X, Y, b) {
    var y = Y(b[2]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = s * 0.26; ctx.beginPath(); ctx.moveTo(X(b[0]) + 3, y + 4); ctx.lineTo(X(b[1]) + 3, y + 4); ctx.stroke();
    ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = s * 0.22; ctx.beginPath(); ctx.moveTo(X(b[0]), y); ctx.lineTo(X(b[1]), y); ctx.stroke();
    ctx.strokeStyle = '#c89a68'; ctx.lineWidth = s * 0.06; ctx.beginPath(); ctx.moveTo(X(b[0]), y - s * 0.05); ctx.lineTo(X(b[1]), y - s * 0.05); ctx.stroke();
    // Une petite pousse et sa feuille.
    var xm = X((b[0] + b[1]) / 2);
    ctx.strokeStyle = '#8a5a32'; ctx.lineWidth = s * 0.07; ctx.beginPath(); ctx.moveTo(xm, y); ctx.lineTo(xm + s * 0.3, y - s * 0.4); ctx.stroke();
    ctx.fillStyle = '#6fbf4a'; ctx.beginPath(); ctx.ellipse(xm + s * 0.38, y - s * 0.5, s * 0.18, s * 0.09, -0.8, 0, PI * 2); ctx.fill();
  }
  function caillou(ctx, s, X, Y, c) {
    var x = X(c[0]), y = Y(c[1]), r = c[2] * s;
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + r * 0.15, y + r * 0.25, r * 1.05, r * 0.85, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#8b8f9c'; ctx.beginPath();
    for (var k = 0; k < 9; k++) { var a = k / 9 * PI * 2, rr = r * (0.85 + 0.2 * hash(k + c[0])); if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c6cad6'; ctx.beginPath(); ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.4, r * 0.25, -0.5, 0, PI * 2); ctx.fill();
  }
  function flaque(ctx, s, X, Y, f, t) {
    var x = X(f[0]), y = Y(f[1]);
    ctx.fillStyle = '#3b2c1c'; ctx.beginPath(); ctx.ellipse(x, y, f[2] * s * 1.08, f[3] * s * 1.08, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#1f4f86'; ctx.beginPath(); ctx.ellipse(x, y, f[2] * s, f[3] * s, 0, 0, PI * 2); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, f[2] * s, f[3] * s, 0, 0, PI * 2); ctx.clip();
    ctx.strokeStyle = 'rgba(170,215,255,0.5)'; ctx.lineWidth = 2;
    for (var k = 0; k < 3; k++) { var u = ((t * 0.5 + k / 3) % 1); ctx.beginPath(); ctx.ellipse(x, y, f[2] * s * u, f[3] * s * u, 0, 0, PI * 2); ctx.stroke(); }
    halo(ctx, x - f[2] * s * 0.3, y - f[3] * s * 0.3, s * 0.5, '255,250,200', 0.5);
    ctx.restore();
  }
  function goutte(ctx, s, X, Y, g, t) {
    var x = X(g.x), y = Y(g.y), ph = (t + g.ph) % g.per, avant = g.per - ph, chute = avant < 0.25;
    // Ombre au sol qui grossit et fonce juste avant la chute.
    var f = Math.max(0, 1 - avant / 1.3);
    ctx.fillStyle = 'rgba(0,0,0,' + (0.18 + 0.4 * f).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, s * (0.3 + 0.55 * f), 0, PI * 2); ctx.fill();
    if (f > 0) { ctx.strokeStyle = f > 0.6 && Math.sin(t * 30) > 0 ? '#ffb020' : '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, s * (0.95 - 0.1 * f), 0, PI * 2); ctx.stroke(); }
    // Brin d'herbe venu du bord, la goutte au bout (vue d'en haut : elle descend vers le sol à la fin).
    ctx.strokeStyle = '#3d8a3a'; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(X(g.bx), Y(g.y + 0.8)); ctx.quadraticCurveTo(X((g.bx + g.x) / 2), Y(g.y - 0.9), x + s * 0.1, y - s * 0.55); ctx.stroke();
    if (ph < 0.35) {                               // éclaboussure : la goutte vient de tomber
      var u = ph / 0.35;
      ctx.strokeStyle = 'rgba(160,220,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * 1.0), 0, PI * 2); ctx.stroke();
    }
    var r = s * (0.18 + 0.12 * Math.min(1, ph / (g.per * 0.8))), gy = chute ? y - s * 0.55 * (avant / 0.25) : y - s * 0.55;
    if (ph < 0.3) return;
    halo(ctx, x, gy, r * 2.2, '160,230,255', 0.35);
    ctx.fillStyle = '#8fd8ff'; ctx.beginPath(); ctx.arc(x + Math.sin(t * 18) * (f > 0.5 ? 2 : 0), gy, r, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - r * 0.35, gy - r * 0.35, r * 0.28, 0, PI * 2); ctx.fill();
  }

  // --- Bolides --------------------------------------------------------------------------------------------
  function bolide(ctx, s, X, Y, p, t) {
    if (dans(p.caches, t) >= 0) return;
    var q = position(p.cles, t), a = cap(p, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3;
    var cu = dans(p.culbutes, t), tb = dans(p.turbos, t), fr = dans(p.frein, t), gl = dans(p.glisse, t);
    var h = cu >= 0 ? Math.sin(cu * PI) : 0, echelle = 1 + h * 0.5;
    if (fr >= 0) { x += Math.sin(t * 50) * 1.5; }
    // Ombre, anneau au sol, lueur de l'équipe, faisceau des phares.
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(x + s * (0.05 + h * 0.3), y + s * (0.08 + h * 0.4), r * 1.2, r * 1.0, 0, 0, PI * 2); ctx.fill();
    halo(ctx, x, y, r * 2.4, rgb(p.c), 0.3);
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.75 + Math.sin(t * 5) * 1.5, 0, PI * 2); ctx.stroke(); }
    else { ctx.strokeStyle = css(p.c, 0.85); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 1.5, 0, PI * 2); ctx.stroke(); }
    if (cu < 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      var gph = ctx.createRadialGradient(r * 3, 0, 0, r * 3, 0, r * 2.6);
      gph.addColorStop(0, 'rgba(255,240,176,0.35)'); gph.addColorStop(1, 'rgba(255,240,176,0)');
      ctx.fillStyle = gph; ctx.beginPath(); ctx.moveTo(r * 0.9, 0); ctx.lineTo(r * 5.5, -r * 2.2); ctx.lineTo(r * 5.5, r * 2.2); ctx.closePath(); ctx.fill();
      if (tb >= 0) {                                // traînée dorée du turbo
        ctx.strokeStyle = 'rgba(255,200,40,0.8)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.2, j * r * 0.45); ctx.lineTo(-r * (2.8 + Math.abs(j) * 0.5 + Math.sin(t * 30 + j)), j * r * 0.45); ctx.stroke(); }
      }
      ctx.restore();
    }
    if (gl >= 0) { ctx.strokeStyle = 'rgba(170,220,255,0.8)'; ctx.lineWidth = 2; for (var w = 0; w < 2; w++) { ctx.beginPath(); ctx.arc(x, y, r * (1.6 + ((t * 2 + w * 0.5) % 1) * 1.2), 0, PI * 2); ctx.stroke(); } }
    ctx.save(); ctx.translate(x, y - h * s * 0.3);
    ctx.rotate(a + (cu >= 0 ? cu * PI * 2 : 0) + (gl >= 0 ? Math.sin(t * 12) * 0.35 : 0));
    ctx.scale(echelle, echelle);
    // Roues.
    ctx.fillStyle = '#2a2420';
    [[0.55, 0.8], [0.55, -0.8], [-0.55, 0.8], [-0.55, -0.8]].forEach(function (w2) { ctx.fillRect(r * w2[0] - r * 0.22, r * w2[1] - r * 0.12, r * 0.44, r * 0.24); });
    // Caisse : capsule (ronde à crans), coque de noix (ovale ridé), petite voiture de bois (rectangle).
    ctx.fillStyle = css(p.c);
    if (p.t === 1) {
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.2, r * 0.9, 0, 0, PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.5;
      for (var k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(-r, k * r * 0.3); ctx.quadraticCurveTo(0, k * r * 0.36, r, k * r * 0.3); ctx.stroke(); }
    } else if (p.t === 2) {
      ctx.fillRect(-r * 1.1, -r * 0.7, r * 2.2, r * 1.4);
      ctx.fillStyle = '#d9b27a'; ctx.fillRect(-r * 1.25, -r * 0.85, r * 0.2, r * 1.7);
      ctx.fillStyle = '#cfe6ff'; ctx.fillRect(r * 0.35, -r * 0.45, r * 0.18, r * 0.9);
    } else {
      ctx.beginPath(); ctx.arc(0, 0, r, 0, PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      for (var c2 = 0; c2 < 14; c2++) { var an = c2 / 14 * PI * 2; ctx.beginPath(); ctx.moveTo(Math.cos(an) * r * 0.85, Math.sin(an) * r * 0.85); ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); ctx.stroke(); }
      ctx.fillStyle = '#f3e6c4'; ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, PI * 2); ctx.fill();
    }
    // Pilote : casque de la couleur de l'équipe, éclairci, et deux antennes.
    ctx.strokeStyle = '#3a3030'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.1); ctx.lineTo(-r * 0.7, -r * 0.45); ctx.moveTo(-r * 0.2, r * 0.1); ctx.lineTo(-r * 0.7, r * 0.45); ctx.stroke();
    ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.42, 0, PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(r * 0.12, -r * 0.14, r * 0.14, r * 0.07, -0.4, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6cc'; ctx.beginPath(); ctx.arc(r * 0.95, r * 0.35, r * 0.1, 0, PI * 2); ctx.arc(r * 0.95, -r * 0.35, r * 0.1, 0, PI * 2); ctx.fill();
    ctx.restore();
    if (cu >= 0) for (var e = 0; e < 3; e++) { var an2 = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(an2) * r * 1.6, y - h * s * 0.3 + Math.sin(an2) * r * 1.6, r * 0.35, '#fff3a8'); }
  }

  // Petite croix des flèches (dans le coin), la flèche tenue allumée.
  function croix(ctx, s, x, y, tenue) {
    var c = s * 0.34, D = { h: [0, -1], b: [0, 1], g: [-1, 0], d: [1, 0], hd: [1, -1], hg: [-1, -1], bd: [1, 1], bg: [-1, 1] };
    ctx.fillStyle = 'rgba(10,14,30,0.65)'; ctx.beginPath(); ctx.arc(x, y, c * 2.3, 0, PI * 2); ctx.fill();
    for (var k in D) {
      var v = D[k], on = tenue === k, px = x + v[0] * c * 1.35, py = y + v[1] * c * 1.35, a = Math.atan2(v[1], v[0]);
      if (k.length === 2 && !on) continue;
      ctx.save(); ctx.translate(px, py); ctx.rotate(a);
      ctx.fillStyle = on ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.beginPath(); ctx.moveTo(c * 0.55, 0); ctx.lineTo(-c * 0.35, -c * 0.5); ctx.lineTo(-c * 0.35, c * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  // La même commande au doigt : la manette ronde, son bouton poussé du côté tenu et la trace d'un doigt.
  function rond(ctx, s, x, y, tenue) {
    var c = s * 0.34, D = { h: [0, -1], b: [0, 1], g: [-1, 0], d: [1, 0], hd: [0.71, -0.71], hg: [-0.71, -0.71], bd: [0.71, 0.71], bg: [-0.71, 0.71] };
    var v = D[tenue] || [0, 0], px = x + v[0] * c * 1.15, py = y + v[1] * c * 1.15;
    ctx.fillStyle = 'rgba(10,14,30,0.65)'; ctx.beginPath(); ctx.arc(x, y, c * 2.3, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = Math.max(1.5, c * 0.16); ctx.beginPath(); ctx.arc(x, y, c * 2.0, 0, PI * 2); ctx.stroke();
    ctx.fillStyle = tenue ? '#ffffff' : 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(px, py, c * 0.85, 0, PI * 2); ctx.fill();
  }

  function dessiner(ctx, cv, sc, t) {
    // Repère centré. Canevas plus large que haut : tout est couché d'un quart de tour (arrivée à droite).
    var W = cv.width, H = cv.height, couche = W > H, Wp = couche ? H : W, Hp = couche ? W : H;
    var s = Math.min(Wp / 7.4, Hp / 10.2), i;
    function X(x) { return x * s; }
    function Y(y) { return y * s; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#081410'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); if (couche) ctx.rotate(PI / 2);
    jardin(ctx, s, X, Y, Wp, Hp, t);
    piste(ctx, s, X, Y, sc);
    lanternes(ctx, s, X, Y, sc, t);
    var w = sc.largeur || RW;
    if (sc.arrivee !== undefined) arrivee(ctx, s, X, Y, sc.arrivee, w);
    if (sc.grille !== undefined) arrivee(ctx, s, X, Y, sc.grille, w);
    (sc.flaques || []).forEach(function (f) { flaque(ctx, s, X, Y, f, t); });
    (sc.turbos || []).forEach(function (d) { dalle(ctx, s, X, Y, d, t); });
    (sc.brindilles || []).forEach(function (b) { brindille(ctx, s, X, Y, b); });
    (sc.cailloux || []).forEach(function (c) { caillou(ctx, s, X, Y, c); });
    // Bolides (de haut en bas), puis les gouttes par-dessus (elles pendent au-dessus de la piste).
    sc.bolides.forEach(function (p) { bolide(ctx, s, X, Y, p, t); });
    (sc.gouttes || []).forEach(function (g) { goutte(ctx, s, X, Y, g, t); });
    // Feux du départ : trois lumières rouges, puis vertes.
    if (sc.feux !== undefined) {
      for (i = 0; i < 3; i++) {
        var vert = t >= sc.feux, allume = vert || t >= sc.feux * (i + 1) / 3.2;
        var fx = X(-0.6 + i * 0.6), fy = Y(1.4);
        ctx.fillStyle = '#1a1c24'; ctx.beginPath(); ctx.arc(fx, fy, s * 0.22, 0, PI * 2); ctx.fill();
        if (allume) halo(ctx, fx, fy, s * 0.6, vert ? '93,255,154' : '255,59,47', 0.5);
        ctx.fillStyle = vert ? '#5dff9a' : allume ? '#ff3b2f' : '#3a2020';
        ctx.beginPath(); ctx.arc(fx, fy, s * 0.15, 0, PI * 2); ctx.fill();
      }
    }
    // Évènements : choc (étoiles), plouf (rond d'eau), turbo (traits dorés), gagné (rond doré).
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.0) return;
      var u = (t - ev[0]) / 1.0, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'choc') {
        ctx.strokeStyle = 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var ang = a * PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * 0.35; ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
        if (u < 0.6) for (var e2 = 0; e2 < 3; e2++) etoile(ctx, x + Math.cos(e2 * 2.1 + u * 5) * s * 0.5, y + Math.sin(e2 * 2.1 + u * 5) * s * 0.5, s * 0.12, '#fff3a8');
      } else if (ev[1] === 'plouf') {
        ctx.strokeStyle = 'rgba(160,220,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * 1.1), 0, PI * 2); ctx.stroke();
      } else if (ev[1] === 'turbo') {
        halo(ctx, x, y, s * (0.8 + u), '255,210,58', 0.5 * (1 - u));
      } else if (ev[1] === 'gagne') {
        ctx.strokeStyle = 'rgba(255,215,90,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, s * (0.4 + u * 1.2), 0, PI * 2); ctx.stroke();
      }
    });
    if (sc.fleches) {
      var tenue = '';
      sc.fleches.forEach(function (f) { if (t >= f[0] && t < f[1]) tenue = f[2]; });
      var cx = sc.croix || [2.0, 3.6, 1];
      (F.manette.choix() && F.manette.auDoigt() ? rond : croix)(ctx, s * cx[2], X(cx[0]), Y(cx[1]), tenue);
    }
    ctx.restore();
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = SCRIPTS[LECONS[n] || 'base'], ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
      function image() {
        if (fini) return;
        dessiner(ctx, cv, sc, ((performance.now() - t0) / 1000) % sc.duree);
        id = requestAnimationFrame(image);
      }
      image();
      return { arreter: function () { fini = true; cancelAnimationFrame(id); } };
    },
    SCRIPTS: SCRIPTS, LECONS: LECONS,
  };
})();
