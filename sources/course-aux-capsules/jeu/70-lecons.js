/*
 * 70-lecons (Course aux Capsules) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Un tronçon de couloir de la station, l'arrivée en haut (les capsules), le départ en bas ; sur un
 * canevas plus large que haut, le couloir est couché (arrivée à droite). Mon coureur porte l'anneau blanc,
 * les autres la couleur de leur équipe.
 *  saut    : je saute un fossé (un adversaire y tombe), puis une dalle jaune me lance.
 *  charge  : je charge un coureur qui me double : il fait la culbute.
 *  sas     : je passe sous un sas qui s'allume, je tombe de la passerelle, je repars du sas.
 *  pousse  : sur une passerelle, je pousse un coureur vers le vide.
 *  portes  : j'attends que la porte du milieu s'ouvre ; un coureur marche sur une plaque allumée.
 *  equipe  : mon coéquipier et moi montons à bord ; je bouscule le rouge qui le rattrapait.
 *  rayon   : un rayon balaie le sol ; je saute quand il passe sous moi, un autre se fait toucher.
 *  depart  : huit coureurs au départ, les feux passent au vert, tout le monde s'élance.
 *  pylone  : un bras de rayon tourne ; je passe juste derrière lui ; un autre prend le conduit.
 *  gravite : je flotte au-dessus d'un trou ; une rafale de ventilateur pousse un coureur dans le vide.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3, VIOLET = 4, ORANGE = 5, ROSE = 6, TURQUOISE = 7;
  var CW = 3.0;                                    // demi-largeur du couloir dessiné
  var PI = Math.PI;

  // coureurs : { c, moi, lin (vitesse constante), cles: [[t, x, y]], sauts, charges, culbutes, chutes,
  // zaps, flotte, caches, bulles : [[t0, t1]] } ; décor : trous, dalles, blocs [x0, y0, x1, y1], sas
  // [{ y, t }], portes [{ y, ouvertes: [[x, [[t0, t1]…]]] }], plaques [{ r: [x0, y0, x1, y1], on, alerte }],
  // rayon { y0, y1, per, t0 }, pylone { x, y, L, w }, conduit [x0, x1, y0, y1], gravite [x0, y0, x1, y1],
  // vent { y, de: −1|1, on: [[t0, t1]] }, feux (temps du vert) ; evts : [t, 'choc' | 'rate' | 'zap' | 'flash' | 'turbo', x, y].
  var SCRIPTS = {
    saut: {
      duree: 6.6,
      trous: [[-CW, -0.5, CW, 0.5]], dalles: [[-0.8, -2.8, 0.8, -1.8]], sas: [{ y: 2.3, t: 0.55 }],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 3.6], [1.5, 0, 1.0], [2.2, 0, -0.95], [2.75, 0, -1.85], [3.25, 0, -3.3], [3.7, 0, -4.1]], sauts: [[1.5, 2.2]], caches: [[3.8, 6.6]] },
        { c: ROUGE, cles: [[0, 1.6, 3.9], [1.8, 1.5, 0.35], [3.6, 1.5, 0.35], [3.61, 1.4, 2.8], [6.6, 1.3, 0.9]], chutes: [[1.8, 2.9]], caches: [[2.9, 3.6]], bulles: [[3.6, 4.8]] },
      ],
      evts: [[1.8, 'rate', 1.5, 0.35], [2.75, 'turbo', 0, -1.85], [3.6, 'flash', 1.4, 2.8], [3.8, 'flash', 0, -4.1]],
    },
    charge: {
      duree: 6.4,
      blocs: [[-2.7, -1.6, -1.7, -0.6], [1.8, -3.4, 2.8, -2.4]],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -0.8, 3.6], [1.4, -0.5, 1.6], [1.6, -0.35, 1.35], [1.9, 0.1, 0.9], [2.6, -0.2, 0.0], [4.6, -0.3, -2.6], [6.4, -0.3, -3.4]], charges: [[1.6, 1.9]] },
        { c: ROUGE, cles: [[0, 0.9, 3.0], [1.6, 0.55, 1.05], [1.9, 0.5, 0.95], [2.5, 1.6, 0.6], [3.2, 1.6, 0.6], [6.4, 1.0, -2.0]], culbutes: [[1.9, 2.6]] },
      ],
      evts: [[1.9, 'choc', 0.4, 0.9]],
    },
    sas: {
      duree: 7.2,
      trous: [[-CW, -2.2, -0.7, 0.4], [0.7, -2.2, CW, 0.4]], sas: [{ y: 1.6, t: 1.1 }],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 3.6], [1.1, 0, 1.6], [2.0, 0, 0.2], [2.6, 0.95, -0.4], [3.9, 0.95, -0.4], [3.91, 0, 1.2], [5.0, 0, 0.0], [6.4, 0, -2.8], [7.2, 0, -3.3]],
          chutes: [[2.6, 3.4]], caches: [[3.4, 3.9]], bulles: [[3.9, 5.1]] },
        { c: ORANGE, cles: [[0, -0.4, 4.4], [2.4, -0.2, 1.8], [7.2, 0, -3.8]] },
      ],
      evts: [[1.1, 'flash', 0, 1.6], [2.6, 'rate', 0.95, -0.4], [3.9, 'flash', 0, 1.2]],
    },
    pousse: {
      duree: 6.8,
      trous: [[-CW, -2.4, -1.1, 1.4], [1.1, -2.4, CW, 1.4]],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -0.3, 3.6], [1.6, -0.3, 1.0], [2.0, -0.1, 0.2], [2.3, 0.2, -0.1], [3.4, 0, -1.4], [6.8, 0, -3.6]], charges: [[2.0, 2.3]] },
        { c: ROUGE, cles: [[0, 0.6, 3.2], [1.6, 0.6, 0.6], [2.0, 0.55, 0.0], [2.3, 0.8, -0.2], [2.6, 1.55, -0.4]], culbutes: [[2.3, 2.6]], chutes: [[2.6, 3.6]], caches: [[3.6, 6.8]] },
        { c: VERT, cles: [[0, 0.2, 4.6], [6.8, -0.1, -0.6]] },
      ],
      evts: [[2.3, 'choc', 0.4, -0.1], [2.6, 'rate', 1.55, -0.4]],
    },
    portes: {
      duree: 7.2,
      portes: [{ y: -0.2, ouvertes: [[-2.0, [[0, 2.0], [5.6, 7.2]]], [0, [[2.6, 5.0]]], [2.0, [[0.4, 1.6], [4.4, 6.4]]]] }],
      plaques: [{ r: [1.1, 1.3, 2.9, 2.2], on: [[0.8, 2.0], [4.0, 5.2]], alerte: [[0.3, 0.8], [3.5, 4.0]] }],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, 0, 3.6], [1.4, 0, 0.7], [2.6, 0, 0.6], [3.2, 0, -0.6], [5.0, -0.2, -2.6], [7.2, -0.2, -3.4]] },
        { c: ROUGE, cles: [[0, 1.9, 3.6], [1.0, 1.9, 1.75]], zaps: [[1.0, 1.9]], caches: [[1.9, 7.2]] },
        { c: JAUNE, cles: [[0, -2.0, 4.4], [1.6, -2.0, 0.6], [2.0, -2.0, 0.55], [6.0, -2.0, 0.55], [7.2, -2.0, -0.8]] },
      ],
      evts: [[1.0, 'zap', 1.9, 1.75]],
    },
    equipe: {
      duree: 7.0,
      capsules: true,
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1.2, 3.6], [1.8, -0.6, 1.2], [2.1, -0.2, 0.8], [2.4, 0.3, 0.4], [4.4, -0.6, -2.6], [5.0, -0.75, -4.1]], charges: [[2.1, 2.4]], caches: [[5.1, 7.0]] },
        { c: BLEU, cles: [[0, 0.6, 3.4], [2.4, 0.9, 0.2], [4.4, 1.0, -3.0], [4.9, 1.1, -4.1]], caches: [[5.0, 7.0]] },
        { c: ROUGE, cles: [[0, 1.6, 3.8], [2.1, 0.45, 0.8], [2.4, 0.45, 0.7], [3.1, 1.1, 0.6], [3.6, 1.1, 0.6], [7.0, 0.4, -3.6]], culbutes: [[2.4, 3.1]] },
        { c: ROUGE, lin: true, cles: [[0, -2.2, 3.9], [7.0, -2.0, -3.8]] },
      ],
      evts: [[2.4, 'choc', 0.4, 0.6], [5.0, 'flash', -0.75, -4.1], [4.9, 'flash', 1.1, -4.1]],
    },
    rayon: {
      duree: 7.2,
      rayon: { y0: -1.6, y1: 1.2, per: 2.4 },
      coureurs: [
        { c: BLEU, moi: true, lin: true, cles: [[0, 0, 3.6], [3.6, 0, -2.88], [4.6, -0.2, -3.6], [7.2, -0.2, -3.6]], sauts: [[2.35, 2.9]] },
        { c: ROUGE, lin: true, cles: [[0, 1.6, 3.0], [1.2, 1.6, 1.2]], zaps: [[1.2, 2.1]], caches: [[2.1, 7.2]] },
      ],
      evts: [[1.2, 'zap', 1.6, 1.2]],
    },
    depart: {
      duree: 6.0,
      feux: 1.3,
      coureurs: (function () {
        var cols = [JAUNE, ORANGE, BLEU, ROUGE, ROSE, VERT, TURQUOISE, VIOLET], l = [];
        var arr = [-3.0, -2.2, -3.4, -2.8, -1.6, -2.5, -3.2, -2.0];
        for (var i = 0; i < 8; i++) {
          var x = -2.625 + 0.75 * i, p = { c: cols[i], moi: i === 2, lin: true, cles: [[0, x, 3.5], [1.3, x, 3.5], [1.6 + (i % 3) * 0.08, x, 3.0], [6.0, x * 0.7, arr[i]]] };
          if (i === 4) { p.lin = false; p.cles = [[0, x, 3.5], [1.3, x, 3.5], [2.2, x - 0.1, 1.6], [2.9, x + 0.5, 1.4], [6.0, x + 0.4, -0.6]]; p.culbutes = [[2.2, 2.9]]; }
          if (i === 5) { p.lin = false; p.cles = [[0, x, 3.5], [1.3, x, 3.5], [2.0, x - 0.3, 2.0], [2.2, x - 0.5, 1.7], [6.0, x - 0.9, -2.4]]; p.charges = [[1.95, 2.25]]; }
          l.push(p);
        }
        return l;
      })(),
      evts: [[2.2, 'choc', 0.25, 1.6]],
    },
    pylone: {
      duree: 7.0,
      pylone: { x: 0, y: -0.4, L: 2.0, w: 1.6 },
      conduit: [2.1, 2.85, -2.6, 2.0],
      plaques: [{ r: [2.15, 0.3, 2.8, 1.1], on: [[1.0, 1.8], [4.0, 4.8]], alerte: [[0.6, 1.0], [3.6, 4.0]] }],
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -1.6, 3.6], [1.6, -1.6, 1.4], [2.4, -1.6, 1.3], [3.6, -1.6, -2.1], [5.4, -1.4, -3.6], [7.0, -1.4, -3.6]] },
        { c: ROUGE, lin: true, cles: [[0, 2.47, 3.6], [7.0, 2.47, -3.6]] },
      ],
      evts: [],
    },
    gravite: {
      duree: 7.2,
      trous: [[-CW, -1.8, CW, 0.6], [1.8, 1.1, CW, 2.1]], gravite: [-1.1, -1.9, 1.1, 0.7],
      vent: { y: 1.6, de: -1, on: [[0.8, 2.4], [4.8, 6.4]] },
      coureurs: [
        { c: BLEU, moi: true, cles: [[0, -0.6, 3.8], [1.4, -0.4, 1.6], [2.0, 0, 0.6], [4.4, 0, -1.8], [5.4, 0, -3.2], [7.2, 0, -3.6]], flotte: [[2.0, 4.4]] },
        { c: ROUGE, cles: [[0, 1.0, 3.6], [1.2, 1.2, 1.8], [1.8, 2.3, 1.6]], chutes: [[1.8, 2.8]], caches: [[2.8, 7.2]] },
      ],
      evts: [[1.8, 'rate', 2.3, 1.6]],
    },
  };
  var LECONS = [null, 'saut', 'charge', 'sas', 'pousse', 'portes', 'equipe', 'rayon', 'depart', 'rayon', 'pylone',
    'equipe', 'gravite', 'pylone', 'equipe', 'gravite', 'portes', 'equipe', 'pylone', 'equipe', 'depart'];

  // Position à l'instant t (en douceur entre deux clés, ou à vitesse constante).
  function position(cles, t, lin) {
    if (t <= cles[0][0]) return [cles[0][1], cles[0][2]];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) {
        var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]);
        if (!lin) f = f * f * (3 - 2 * f);
        return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
      }
    }
    var z = cles[cles.length - 1];
    return [z[1], z[2]];
  }
  function dans(l, t) { if (!l) return -1; for (var i = 0; i < l.length; i++) if (t >= l[i][0] && t < l[i][1]) return (t - l[i][0]) / (l[i][1] - l[i][0]); return -1; }
  function cap(p, t) {
    var q = position(p.cles, t, p.lin), d = position(p.cles, t + 0.08, p.lin), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(p.cles, t - 0.08, p.lin); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    return Math.abs(dx) + Math.abs(dy) < 0.002 ? -PI / 2 : Math.atan2(dy, dx);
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
  function rectT(ctx, X, Y, r) { ctx.fillRect(X(r[0]), Y(r[1]), X(r[2]) - X(r[0]), Y(r[3]) - Y(r[1])); }
  function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

  function vide(ctx, X, Y, r, s, t) {
    // Trou : le vide et ses étoiles, bord ambré.
    ctx.fillStyle = '#020309'; rectT(ctx, X, Y, r);
    ctx.save(); ctx.beginPath(); ctx.rect(X(r[0]), Y(r[1]), X(r[2]) - X(r[0]), Y(r[3]) - Y(r[1])); ctx.clip();
    for (var i = 0; i < 40; i++) {
      var sx = X(r[0]) + hash(i * 3.1 + r[0]) * (X(r[2]) - X(r[0])), sy = Y(r[1]) + ((hash(i * 7.7 + r[1]) + t * 0.02) % 1) * (Y(r[3]) - Y(r[1]));
      ctx.fillStyle = 'rgba(200,215,255,' + (0.3 + 0.6 * hash(i * 5.3)).toFixed(2) + ')';
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,173,58,0.85)'; ctx.lineWidth = Math.max(2, s * 0.06);
    ctx.setLineDash([s * 0.22, s * 0.16]);
    ctx.strokeRect(X(r[0]), Y(r[1]), X(r[2]) - X(r[0]), Y(r[3]) - Y(r[1]));
    ctx.setLineDash([]);
  }

  function coureur(ctx, s, X, Y, p, t) {
    if (dans(p.caches, t) >= 0) return null;
    var q = position(p.cles, t, p.lin), a = cap(p, t), x = X(q[0]), y = Y(q[1]), r = s * 0.32;
    var ch = dans(p.charges, t), cu = dans(p.culbutes, t), sa = dans(p.sauts, t), cht = dans(p.chutes, t), zp = dans(p.zaps, t), fl = dans(p.flotte, t);
    var echelle = 1, alpha = 1, h = 0;
    if (sa >= 0) { h = Math.sin(sa * PI); echelle = 1 + h * 0.35; }
    if (fl >= 0) { h = 0.35 + Math.sin(t * 4) * 0.08; echelle = 1.12; }
    if (cht >= 0) { echelle = Math.max(0.05, 1 - cht); alpha = 1 - cht * 0.6; }
    if (zp >= 0) { echelle = zp > 0.7 ? Math.max(0.05, 1 - (zp - 0.7) / 0.3) : 1; }
    // Ombre (décalée quand il est en l'air), puis anneau au sol.
    if (cht < 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.ellipse(x + s * (0.05 + h * 0.25), y + s * (0.07 + h * 0.3), r * 1.0, r * 0.85, 0, 0, PI * 2); ctx.fill();
      halo(ctx, x, y, r * (ch >= 0 ? 3.0 : 2.0), rgb(p.c), ch >= 0 ? 0.5 : 0.25);
      if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.55 + Math.sin(t * 5) * 1.5, 0, PI * 2); ctx.stroke(); }
      else { ctx.strokeStyle = css(p.c, 0.85); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, PI * 2); ctx.stroke(); }
    }
    if (ch >= 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.strokeStyle = css(p.c, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y - h * s * 0.15);
    ctx.rotate(a + (cu >= 0 ? cu * PI * 2 : 0) + (cht >= 0 ? cht * 5 : 0));
    ctx.scale(echelle, echelle);
    // Combinaison grise, épaulettes de la couleur de l'équipe, casque bulle avec son reflet.
    ctx.fillStyle = '#3a404e'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.75, r * 1.05, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.ellipse(-r * 0.05, -r * 0.82, r * 0.38, r * 0.3, 0, 0, PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-r * 0.05, r * 0.82, r * 0.38, r * 0.3, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#d9c0a0'; ctx.beginPath(); ctx.arc(r * 0.12, 0, r * 0.42, 0, PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(190,225,255,0.35)'; ctx.beginPath(); ctx.arc(r * 0.12, 0, r * 0.6, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(230,245,255,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r * 0.12, 0, r * 0.6, 0, PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 0.25, r * 0.16, r * 0.08, -0.6, 0, PI * 2); ctx.fill();
    ctx.restore();
    // Décharge : il clignote et grésille.
    if (zp >= 0 && Math.sin(t * 60) > 0) {
      ctx.strokeStyle = 'rgba(160,230,255,0.95)'; ctx.lineWidth = 2;
      for (var z = 0; z < 4; z++) { var an = hash(z + Math.floor(t * 20)) * PI * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an) * r * 1.6, y + Math.sin(an) * r * 1.6); ctx.lineTo(x + Math.cos(an + 0.4) * r * 2.1, y + Math.sin(an + 0.4) * r * 2.1); ctx.stroke(); }
    }
    if (cu >= 0) for (var e = 0; e < 3; e++) { var an2 = t * 6 + e * 2.1; etoile(ctx, x + Math.cos(an2) * r * 1.4, y + Math.sin(an2) * r * 1.4, r * 0.3, '#fff3a8'); }
    if (dans(p.bulles, t) >= 0) {
      ctx.strokeStyle = 'rgba(157,255,200,' + (0.55 + 0.25 * Math.sin(t * 12)).toFixed(2) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, PI * 2); ctx.stroke();
    }
    return { x: x, y: y };
  }

  function dessiner(ctx, cv, sc, t) {
    // Repère centré sur le canevas. Canevas plus large que haut (téléphone couché, ordinateur) :
    // le couloir est couché d'un quart de tour, l'arrivée à droite, pour occuper toute la place.
    var W = cv.width, H = cv.height, couche = W > H, Wp = couche ? H : W, Hp = couche ? W : H;
    var s = Math.min(Wp / (2 * CW + 0.9), Hp / 9.2), cx = 0, i;
    function X(x) { return x * s; }
    function Y(y) { return y * s; }
    // Fond : la coque de la station, puis le plancher du couloir (tôles et rivets).
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#05060b'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); if (couche) ctx.rotate(PI / 2);
    var h0 = -Hp / 2;
    ctx.fillStyle = '#1c2029'; ctx.fillRect(X(-CW), h0, CW * 2 * s, Hp);
    ctx.strokeStyle = 'rgba(140,150,175,0.13)'; ctx.lineWidth = 1;
    for (var g = -4; g <= 4; g += 1) { ctx.beginPath(); ctx.moveTo(X(-CW), Y(g)); ctx.lineTo(X(CW), Y(g)); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx, h0); ctx.lineTo(cx, -h0); ctx.stroke();
    // Murs et leurs bandeaux lumineux ; la lumière d'alerte balaie le couloir.
    ctx.fillStyle = '#2c313d'; ctx.fillRect(X(-CW) - s * 0.35, h0, s * 0.35, Hp); ctx.fillRect(X(CW), h0, s * 0.35, Hp);
    ctx.fillStyle = 'rgba(255,90,60,0.85)'; ctx.fillRect(X(-CW) - s * 0.08, h0, s * 0.05, Hp); ctx.fillRect(X(CW) + s * 0.03, h0, s * 0.05, Hp);
    var al = Math.max(0, Math.sin(t * 3.2)); halo(ctx, X(-CW), Y(((t * 0.9) % 2) * 4.6 - 4.6), s * 2.2, '255,50,30', 0.18 * al);
    (sc.blocs || []).forEach(function (b) {
      ctx.fillStyle = '#0c0e14'; ctx.fillRect(X(b[0]) + s * 0.08, Y(b[1]) + s * 0.1, (b[2] - b[0]) * s, (b[3] - b[1]) * s);
      ctx.fillStyle = '#4a5162'; rectT(ctx, X, Y, b);
      ctx.strokeStyle = '#ffad3a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(b[0]), Y(b[1])); ctx.lineTo(X(b[2]), Y(b[3])); ctx.stroke();
    });
    (sc.trous || []).forEach(function (r) { vide(ctx, X, Y, r, s, t); });
    if (sc.gravite) {
      var gz = sc.gravite;
      ctx.fillStyle = 'rgba(80,220,255,0.16)'; rectT(ctx, X, Y, gz);
      ctx.strokeStyle = 'rgba(120,235,255,0.9)'; ctx.lineWidth = 2; ctx.setLineDash([s * 0.15, s * 0.12]);
      ctx.strokeRect(X(gz[0]), Y(gz[1]), (gz[2] - gz[0]) * s, (gz[3] - gz[1]) * s); ctx.setLineDash([]);
      for (i = 0; i < 14; i++) { var px = gz[0] + hash(i * 2.3) * (gz[2] - gz[0]), py = gz[1] + ((hash(i * 4.1) + t * 0.05) % 1) * (gz[3] - gz[1]); ctx.fillStyle = 'rgba(170,240,255,0.6)'; ctx.fillRect(X(px), Y(py), 2, 2); }
    }
    (sc.dalles || []).forEach(function (r) {
      ctx.fillStyle = 'rgba(255,200,40,0.85)'; rectT(ctx, X, Y, r);
      ctx.strokeStyle = '#1c2029'; ctx.lineWidth = Math.max(2, s * 0.08);
      for (var k = 0; k < 3; k++) {
        var yy = r[1] + (r[3] - r[1]) * (0.25 + k * 0.28) - ((t * 1.2) % 0.28) * (r[3] - r[1]);
        ctx.beginPath(); ctx.moveTo(X(r[0] + 0.15), Y(yy + 0.25)); ctx.lineTo(X((r[0] + r[2]) / 2), Y(yy)); ctx.lineTo(X(r[2] - 0.15), Y(yy + 0.25)); ctx.stroke();
      }
    });
    if (sc.conduit) {
      var cd = sc.conduit;
      ctx.fillStyle = 'rgba(40,46,60,0.9)'; ctx.fillRect(X(cd[0]), Y(cd[2]), (cd[1] - cd[0]) * s, (cd[3] - cd[2]) * s);
      ctx.strokeStyle = 'rgba(255,173,58,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X(cd[0]), Y(cd[2])); ctx.lineTo(X(cd[0]), Y(cd[3])); ctx.moveTo(X(cd[1]), Y(cd[2])); ctx.lineTo(X(cd[1]), Y(cd[3])); ctx.stroke();
    }
    (sc.plaques || []).forEach(function (pl) {
      var on = dans(pl.on, t) >= 0, al2 = dans(pl.alerte, t) >= 0;
      ctx.fillStyle = '#2a3040'; rectT(ctx, X, Y, pl.r);
      if (on) { ctx.fillStyle = 'rgba(150,225,255,' + (0.55 + 0.3 * Math.sin(t * 40)).toFixed(2) + ')'; rectT(ctx, X, Y, pl.r); }
      else if (al2 && Math.sin(t * 50) > 0) { ctx.fillStyle = 'rgba(255,176,32,0.45)'; rectT(ctx, X, Y, pl.r); }
      ctx.strokeStyle = on ? '#bff0ff' : 'rgba(255,173,58,0.7)'; ctx.lineWidth = 2; ctx.strokeRect(X(pl.r[0]), Y(pl.r[1]), (pl.r[2] - pl.r[0]) * s, (pl.r[3] - pl.r[1]) * s);
    });
    // Sas : arche au travers du couloir, orange, puis verte une fois franchie.
    (sc.sas || []).forEach(function (a) {
      var fait = t >= a.t;
      ctx.fillStyle = fait ? '#5dff9a' : '#ff8a2a';
      ctx.fillRect(X(-CW), Y(a.y) - s * 0.07, CW * 2 * s, s * 0.14);
      ctx.fillStyle = '#59606e'; ctx.fillRect(X(-CW) - s * 0.3, Y(a.y) - s * 0.22, s * 0.4, s * 0.44); ctx.fillRect(X(CW) - s * 0.1, Y(a.y) - s * 0.22, s * 0.4, s * 0.44);
      if (fait) halo(ctx, cx, Y(a.y), s * 2.2, '93,255,154', 0.12);
    });
    // Portes blindées : un mur avec des passages qui s'ouvrent à tour de rôle.
    (sc.portes || []).forEach(function (pt) {
      ctx.fillStyle = '#4a5162'; ctx.fillRect(X(-CW), Y(pt.y) - s * 0.18, CW * 2 * s, s * 0.36);
      pt.ouvertes.forEach(function (o) {
        var ouvert = dans(o[1], t) >= 0, l = 0.6;
        ctx.fillStyle = ouvert ? '#1c2029' : '#6b7386'; ctx.fillRect(X(o[0] - l), Y(pt.y) - s * 0.18, l * 2 * s, s * 0.36);
        if (!ouvert) { ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(o[0]), Y(pt.y) - s * 0.18); ctx.lineTo(X(o[0]), Y(pt.y) + s * 0.18); ctx.stroke(); }
        ctx.fillStyle = ouvert ? '#5dff9a' : '#ff3b2f'; ctx.beginPath(); ctx.arc(X(o[0] + l + 0.12), Y(pt.y), s * 0.07, 0, PI * 2); ctx.fill();
      });
    });
    // Ventilateur : grille sur le mur, rafales en traits.
    if (sc.vent) {
      var v = sc.vent, actif = dans(v.on, t) >= 0, xm = v.de < 0 ? -CW : CW;
      ctx.fillStyle = '#59606e'; ctx.beginPath(); ctx.arc(X(xm), Y(v.y), s * 0.42, 0, PI * 2); ctx.fill();
      ctx.save(); ctx.translate(X(xm), Y(v.y)); ctx.rotate(t * (actif ? 14 : 2));
      ctx.strokeStyle = '#1c2029'; ctx.lineWidth = 3; for (var hh = 0; hh < 3; hh++) { ctx.rotate(PI * 2 / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.36, 0); ctx.stroke(); }
      ctx.restore();
      if (actif) {
        ctx.strokeStyle = 'rgba(220,235,255,0.55)'; ctx.lineWidth = 2;
        for (i = 0; i < 7; i++) { var u = (t * 1.3 + hash(i) ) % 1, yy2 = v.y + (hash(i * 3.3) - 0.5) * 0.9, xa = xm - v.de * (0.4 + u * 4.6); ctx.beginPath(); ctx.moveTo(X(xa), Y(yy2)); ctx.lineTo(X(xa - v.de * 0.6), Y(yy2)); ctx.stroke(); }
      }
    }
    // Rayon balayant : une ligne rouge d'un mur à l'autre, qui va et vient.
    if (sc.rayon) {
      var ry = sc.rayon, m = (t % ry.per) / ry.per, tri = m < 0.5 ? m * 2 : 2 - m * 2, yr = ry.y0 + (ry.y1 - ry.y0) * tri;
      halo(ctx, cx, Y(yr), s * 1.2, '255,50,40', 0.18);
      ctx.fillStyle = 'rgba(255,60,50,0.95)'; ctx.fillRect(X(-CW), Y(yr) - s * 0.05, CW * 2 * s, s * 0.1);
      ctx.fillStyle = '#fff'; ctx.fillRect(X(-CW), Y(yr) - 1, CW * 2 * s, 2);
      ctx.fillStyle = '#59606e'; ctx.fillRect(X(-CW) - s * 0.3, Y(yr) - s * 0.15, s * 0.3, s * 0.3); ctx.fillRect(X(CW), Y(yr) - s * 0.15, s * 0.3, s * 0.3);
    }
    // Pylône : un pied, deux bras de rayon qui tournent.
    if (sc.pylone) {
      var py2 = sc.pylone, an = py2.w * t;
      ctx.save(); ctx.translate(X(py2.x), Y(py2.y)); ctx.rotate(an);
      ctx.fillStyle = 'rgba(255,60,50,0.95)'; ctx.fillRect(-py2.L * s, -s * 0.05, py2.L * 2 * s, s * 0.1);
      ctx.fillStyle = '#fff'; ctx.fillRect(-py2.L * s, -1, py2.L * 2 * s, 2);
      ctx.restore();
      ctx.fillStyle = '#59606e'; ctx.beginPath(); ctx.arc(X(py2.x), Y(py2.y), s * 0.32, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#ff3b2f'; ctx.beginPath(); ctx.arc(X(py2.x), Y(py2.y), s * 0.12, 0, PI * 2); ctx.fill();
    }
    // Ligne de départ et feux.
    if (sc.feux !== undefined) {
      ctx.fillStyle = '#e9edf5'; ctx.fillRect(X(-CW), Y(3.0), CW * 2 * s, s * 0.06);
      for (i = 0; i < 3; i++) {
        var vert = t >= sc.feux, alume = vert || t >= sc.feux * (i + 1) / 3.2;
        ctx.fillStyle = vert ? '#5dff9a' : alume ? '#ff3b2f' : '#3a2020';
        ctx.beginPath(); ctx.arc(X(-0.5 + i * 0.5), Y(2.6), s * 0.13, 0, PI * 2); ctx.fill();
      }
    }
    // Capsules au bout du couloir.
    var capY = -4.25;
    {
      for (i = 0; i < 8; i++) {
        var xc = -CW + (2 * i + 1) * CW / 8;
        ctx.fillStyle = '#0b0d12'; ctx.beginPath(); ctx.arc(X(xc), Y(capY), s * 0.3, 0, PI * 2); ctx.fill();
        ctx.fillStyle = '#dfe4ec'; ctx.beginPath(); ctx.arc(X(xc), Y(capY), s * 0.26, 0, PI * 2); ctx.fill();
        ctx.strokeStyle = '#ff8a2a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(xc), Y(capY), s * 0.2, 0, PI * 2); ctx.stroke();
      }
    }
    // Coureurs.
    sc.coureurs.forEach(function (p) { coureur(ctx, s, X, Y, p, t); });
    // Évènements : choc, chute, décharge, éclair, turbo.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.0) return;
      var u = (t - ev[0]) / 1.0, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'choc' || ev[1] === 'rate' || ev[1] === 'zap') {
        ctx.strokeStyle = ev[1] === 'choc' ? 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')' : ev[1] === 'zap' ? 'rgba(160,230,255,' + (1 - u).toFixed(2) + ')' : 'rgba(255,255,255,' + (1 - u).toFixed(2) + ')';
        ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) { var ang = a * PI / 4 + 0.3, r0 = s * (0.2 + u * 0.4), r1 = r0 + s * (ev[1] === 'choc' ? 0.35 : 0.2); ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else if (ev[1] === 'flash') {
        ctx.strokeStyle = 'rgba(157,255,200,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * 1.3), 0, PI * 2); ctx.stroke();
      } else if (ev[1] === 'turbo') {
        ctx.strokeStyle = 'rgba(255,210,58,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 2.5;
        for (var k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x + k * s * 0.2, y + s * (0.5 + u)); ctx.lineTo(x + k * s * 0.2, y + s * (1.1 + u)); ctx.stroke(); }
      }
    });
    ctx.restore();
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = SCRIPTS[LECONS[n] || 'saut'], ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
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
