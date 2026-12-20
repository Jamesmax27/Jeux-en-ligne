/*
 * 70-lecons (Coups de Tonnerre) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Un nuage d'orage lavande dans la nuit ; mon esprit porte un anneau blanc ; les boules d'électricité
 * ont la couleur de leur tireur.
 *  tirer   : trois tirs rapides font reculer le rouge, le troisième l'envoie dans le vide.
 *  charger : je tiens le bouton (la boule grossit, j'avance lentement), je lâche : le rouge s'envole.
 *  bord    : le bord du nuage clignote en orange puis se dissipe ; je file vers le milieu, le rouge tombe.
 *  trous   : un nuage percé ; ma boule pousse le rouge dans un trou.
 *  equipe  : ma boule traverse mon coéquipier sans lui rien faire et repousse le rouge.
 *  pierres : ma boule se brise sur une pierre de foudre ; je contourne, et cette fois je touche.
 *  ponts   : des îlots reliés par des ponts ; je pousse le rouge hors de son pont.
 *  credit  : ma grosse boule envoie le rouge sur le jaune : ils tombent tous les deux, à mon compte.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, JAUNE = 3;
  var R_NUAGE = 4.0;                                // rayon du nuage dessiné (mètres)

  // esprits : { c, moi, cles: [[t, x, y]], charges: [[t0, t1]], tombe: t } ;
  // boules : [c, t0, t1, x0, y0, x1, y1, q (0 à 1)] ; pierres : [[x, y]] ;
  // forme : 'rond' | 'perce' | 'archipel' ; bord : { a (clignote), d (dissipé) } ;
  // evts : [t, 'zap' | 'brise' | 'dehors', x, y, c].
  var SCRIPTS = {
    tirer: {
      duree: 6.2, forme: 'rond',
      esprits: [
        { c: BLEU, moi: true, cles: [[0, 0, 2.4], [0.6, 0, 2.2], [6.2, 0, 2.0]], charges: [[0.9, 1.0], [2.2, 2.3], [3.5, 3.6]] },
        { c: ROUGE, cles: [[0, 0.1, -0.4], [1.3, 0.1, -0.4], [1.7, 0.1, -1.4], [2.6, 0.1, -1.6], [3.0, 0.1, -2.6], [3.9, 0.1, -2.8], [4.4, 0.1, -4.5]], tombe: 4.4 },
      ],
      boules: [[BLEU, 1.0, 1.3, 0, 1.8, 0.1, 0.0, 0], [BLEU, 2.3, 2.6, 0, 1.6, 0.1, -1.2, 0], [BLEU, 3.6, 3.9, 0, 1.5, 0.1, -2.4, 0.1]],
      evts: [[1.3, 'zap', 0.1, -0.4, BLEU], [2.6, 'zap', 0.1, -1.6, BLEU], [3.9, 'zap', 0.1, -2.8, BLEU], [4.4, 'dehors', 0.1, -4.5]],
    },
    charger: {
      duree: 6.6, forme: 'rond',
      esprits: [
        { c: BLEU, moi: true, cles: [[0, -0.8, 2.5], [0.8, -0.6, 2.1], [2.2, -0.35, 1.6], [6.6, -0.35, 1.6]], charges: [[0.8, 2.2]] },
        { c: ROUGE, cles: [[0, 1.2, -1.4], [1.4, 0.6, -0.8], [2.6, 0.3, -0.6], [3.4, 1.0, -3.6], [3.8, 1.2, -4.6]], tombe: 3.6 },
      ],
      boules: [[BLEU, 2.2, 2.6, -0.3, 1.0, 0.3, -0.6, 1]],
      evts: [[2.6, 'zap', 0.3, -0.6, BLEU], [3.6, 'dehors', 1.1, -4.2]],
    },
    bord: {
      duree: 6.8, forme: 'rond', bord: { a: 1.0, d: 3.0 },
      esprits: [
        { c: BLEU, moi: true, cles: [[0, 2.9, 1.6], [1.3, 2.8, 1.5], [2.6, 0.9, 0.5], [6.8, 0.6, 0.3]] },
        { c: ROUGE, cles: [[0, -3.0, -1.9], [3.0, -3.2, -1.7], [3.3, -3.4, -1.9]], tombe: 3.0 },
        { c: JAUNE, cles: [[0, -0.4, -1.6], [2.2, -0.8, -0.9], [6.8, -0.9, -0.6]] },
      ],
      evts: [[3.0, 'dehors', -3.3, -1.8]],
    },
    trous: {
      duree: 6.4, forme: 'perce',
      esprits: [
        { c: BLEU, moi: true, cles: [[0, -1.8, 0.8], [0.8, -1.2, 0.1], [1.0, -1.15, 0.0], [6.4, -1.15, 0.0]], charges: [[1.0, 1.8]] },
        { c: ROUGE, cles: [[0, 1.6, -0.2], [1.6, 1.15, -1.2], [2.2, 1.15, -1.2], [2.8, 2.1, -2.1]], tombe: 2.8 },
      ],
      boules: [[BLEU, 1.8, 2.2, -0.7, -0.2, 1.15, -1.2, 0.6]],
      evts: [[2.2, 'zap', 1.15, -1.2, BLEU], [2.8, 'dehors', 2.1, -2.1]],
    },
    equipe: {
      duree: 6.8, forme: 'rond',
      esprits: [
        { c: BLEU, moi: true, cles: [[0, -2.2, 2.4], [0.8, -1.8, 2.0], [6.8, -1.8, 2.0]], charges: [[1.0, 1.8]] },
        { c: BLEU, cles: [[0, -0.6, 0.4], [6.8, 0.2, 1.4]] },
        { c: ROUGE, cles: [[0, 1.6, -1.6], [1.6, 0.9, -1.0], [2.5, 0.9, -1.0], [3.2, 2.9, -3.0], [3.5, 3.1, -3.3]], tombe: 3.3 },
      ],
      boules: [[BLEU, 1.8, 2.5, -1.5, 1.6, 0.9, -1.0, 0.7]],
      evts: [[2.5, 'zap', 0.9, -1.0, BLEU], [3.3, 'dehors', 3.0, -3.1]],
    },
    pierres: {
      duree: 7.0, forme: 'rond', pierres: [[0.5, -0.4]],
      esprits: [
        { c: BLEU, moi: true, cles: [[0, -1.9, 0.6], [1.2, -1.9, 0.6], [3.2, -1.0, -2.3], [7.0, -1.0, -2.3]], charges: [[0.8, 1.3], [3.3, 4.0]] },
        { c: ROUGE, cles: [[0, 2.0, -1.2], [4.4, 1.6, -1.0], [5.1, 3.4, -0.1], [5.4, 3.7, 0.4]], tombe: 5.2 },
      ],
      boules: [[BLEU, 1.3, 1.6, -1.5, 0.4, 0.0, -0.2, 0.3], [BLEU, 4.0, 4.4, -0.6, -2.0, 1.6, -1.0, 0.8]],
      evts: [[1.6, 'brise', 0.05, -0.2], [4.4, 'zap', 1.6, -1.0, BLEU], [5.2, 'dehors', 3.5, 0.1]],
    },
    ponts: {
      duree: 6.4, forme: 'archipel',
      esprits: [
        { c: BLEU, moi: true, cles: [[0, -0.4, 0.6], [0.8, 0.8, -1.0], [6.4, 0.8, -1.0]], charges: [[1.0, 1.7]] },
        { c: ROUGE, cles: [[0, 3.4, 0.1], [1.6, 2.1, 0.0], [2.1, 2.0, 0.0], [2.6, 2.7, 0.9], [2.9, 2.85, 1.1]], tombe: 2.7 },
      ],
      boules: [[BLEU, 1.7, 2.1, 1.1, -0.7, 2.0, 0.0, 0.7]],
      evts: [[2.1, 'zap', 2.0, 0.0, BLEU], [2.7, 'dehors', 2.8, 1.0]],
    },
    credit: {
      duree: 6.8, forme: 'rond',
      esprits: [
        { c: BLEU, moi: true, cles: [[0, -2.0, 2.2], [0.8, -1.6, 1.8], [6.8, -1.6, 1.8]], charges: [[0.8, 2.0]] },
        { c: ROUGE, cles: [[0, 0.4, 0.2], [2.4, 0.2, 0.0], [2.8, 1.4, -1.2], [3.1, 1.6, -1.4], [3.8, 2.9, -3.0], [4.1, 3.1, -3.2]], tombe: 3.9 },
        { c: JAUNE, cles: [[0, 2.4, -1.0], [2.8, 1.9, -1.5], [3.1, 2.0, -1.6], [3.6, 3.6, -2.0], [3.9, 3.9, -2.1]], tombe: 3.7 },
      ],
      boules: [[BLEU, 2.0, 2.4, -1.3, 1.5, 0.2, 0.0, 1]],
      evts: [[2.4, 'zap', 0.2, 0.0, BLEU], [3.7, 'dehors', 3.8, -2.0], [3.9, 'dehors', 3.0, -3.1]],
    },
  };

  function lecon(n) {
    if (n === 1) return 'tirer';
    if (n === 2) return 'charger';
    if (n === 3) return 'bord';
    if (n === 4) return 'trous';
    if (n === 6) return 'equipe';
    if (n === 7) return 'pierres';
    if (n === 8) return 'ponts';
    if (n === 9) return 'credit';
    var L = O.NIVEAUX[n - 1], carte = O.CARTES[L.ca];
    if (L.eq) return 'equipe';
    if (carte === 'piliers') return 'pierres';
    if (carte === 'perce') return 'trous';
    if (carte === 'archipel') return 'ponts';
    return ['charger', 'bord', 'credit'][n % 3];
  }

  // Le sol porte-t-il en (x, y) ? (formes simplifiées des nuages du jeu)
  function sol(forme, x, y) {
    var d = Math.sqrt(x * x + y * y);
    if (forme === 'archipel') {
      if (d <= 1.6) return true;
      if ((Math.abs(y) <= 0.5 && Math.abs(x) > 1.3 && Math.abs(x) < 2.6) || (Math.abs(x) <= 0.5 && Math.abs(y) > 1.3 && Math.abs(y) < 2.6)) return true;
      var ix = Math.abs(x) > Math.abs(y) ? (x > 0 ? 3.4 : -3.4) : 0, iy = ix ? 0 : (y > 0 ? 3.4 : -3.4);
      return Math.hypot(x - ix, y - iy) <= 1.05;
    }
    if (d > R_NUAGE) return false;
    if (forme === 'perce') return Math.hypot(Math.abs(x) - 2.1, Math.abs(y) - 2.1) > 0.95;
    return true;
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
  // Regard d'un esprit : vers où il va ; arrêté, vers sa prochaine cible (le premier rouge), sinon vers le haut.
  function regard(sc, p, t) {
    var q = position(p.cles, t), d = position(p.cles, t + 0.1), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) > 0.003) return Math.atan2(dy, dx);
    if (p.moi) {
      // Je vise ma prochaine boule (ou la dernière).
      var b = null;
      (sc.boules || []).forEach(function (x) { if (!b || (t < x[2] && (b[2] < t || x[1] < b[1]))) b = x; });
      if (b) return Math.atan2(b[6] - b[4], b[5] - b[3]);
    }
    return -Math.PI / 2;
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
  function eclair(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    ctx.moveTo(x + r * 0.15, y - r); ctx.lineTo(x - r * 0.55, y + r * 0.12); ctx.lineTo(x - r * 0.02, y + r * 0.12);
    ctx.lineTo(x - r * 0.18, y + r); ctx.lineTo(x + r * 0.55, y - r * 0.15); ctx.lineTo(x + r * 0.02, y - r * 0.15);
    ctx.closePath(); ctx.fill();
  }
  // Boule d'électricité : halo de la couleur du tireur, cœur blanc, deux arcs qui tournent.
  function boule(ctx, x, y, r, c, t) {
    halo(ctx, x, y, r * 2.6, rgb(c), 0.6);
    ctx.fillStyle = 'rgba(' + rgb(c) + ',0.9)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(1.2, r * 0.12);
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.45, t * 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.15, r * 0.45, -t * 5 + 1.2, 0, Math.PI * 2); ctx.stroke();
  }

  function esprit(ctx, sc, s, X, Y, p, t) {
    var q = position(p.cles, t), a = regard(sc, p, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3, al = 1, zoom = 1;
    if (p.tombe !== undefined && t >= p.tombe) {
      var u = Math.min(1, (t - p.tombe) / 0.8);
      if (u >= 1) return null;
      al = 1 - u; zoom = 1 - u * 0.75; a += u * 9;
    }
    ctx.save(); ctx.globalAlpha = al;
    var ch = dans(p.charges, t);
    halo(ctx, x, y, r * 2.4 * zoom, rgb(p.c), 0.35);
    if (zoom >= 1) { ctx.fillStyle = 'rgba(10,8,32,0.4)'; ctx.beginPath(); ctx.ellipse(x + s * 0.05, y + s * 0.08, r, r * 0.85, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.translate(x, y); ctx.rotate(a); ctx.scale(zoom, zoom);
    // Corps en goutte (la pointe derrière), ventre clair, deux grands yeux, crête en éclair.
    ctx.fillStyle = 'rgb(' + rgb(p.c) + ')';
    ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI * 0.62, Math.PI * 0.62); ctx.lineTo(-r * 1.45, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(r * 0.28, 0, r * 0.46, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(r * 0.5, -r * 0.32, r * 0.24, 0, Math.PI * 2); ctx.arc(r * 0.5, r * 0.32, r * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14102a';
    ctx.beginPath(); ctx.arc(r * 0.6, -r * 0.32, r * 0.12, 0, Math.PI * 2); ctx.arc(r * 0.6, r * 0.32, r * 0.12, 0, Math.PI * 2); ctx.fill();
    eclair(ctx, -r * 0.35, 0, r * 0.42, '#fff3a0');
    ctx.restore();
    // La boule qui grossit devant lui pendant la charge.
    if (ch >= 0) {
      var rb = s * (0.16 + ch * 0.28), av = r * 1.15 + rb;
      boule(ctx, x + Math.cos(a) * av, y + Math.sin(a) * av, rb * (1 + Math.sin(t * 40) * 0.05), p.c, t);
    }
    if (p.moi && al >= 1) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.65 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
    return { x: x, y: y };
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.9, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // La nuit, des étoiles, la mer de nuages loin dessous.
    ctx.fillStyle = '#0a0824'; ctx.fillRect(0, 0, W, H);
    halo(ctx, W * 0.2, H * 0.9, W * 0.5, '60,48,120', 0.5);
    halo(ctx, W * 0.85, H * 0.15, W * 0.4, '70,60,140', 0.35);
    for (var b = 0; b < 30; b++) {
      var bx = (Math.sin(b * 12.9) * 0.5 + 0.5) * W, by = (Math.cos(b * 7.3) * 0.5 + 0.5) * H;
      ctx.fillStyle = 'rgba(223,228,255,' + (0.35 + 0.3 * Math.sin(t * 2 + b)).toFixed(2) + ')';
      ctx.fillRect(bx, by, 2, 2);
    }
    // Le nuage : des bouffées sur une grille de 50 cm (ombre, corps, reflet). Le bord qui clignote est
    // orangé ; dissipé, il s'efface.
    var bd = sc.bord, cl = bd && t >= bd.a && t < bd.d && Math.sin(t * (14 + (t - bd.a) * 8)) > -0.1, parti = bd && t >= bd.d ? Math.min(1, (t - bd.d) / 0.5) : 0;
    var cases = [];
    for (var j = -10; j < 10; j++) for (var i = -10; i < 10; i++) {
      var x = (i + 0.5) * 0.5, y = (j + 0.5) * 0.5;
      if (!sol(sc.forme, x, y)) continue;
      var exterieur = bd && Math.sqrt(x * x + y * y) > 3.1;
      if (exterieur && parti >= 1) continue;
      cases.push([x, y, exterieur]);
    }
    var passes = [['rgba(46,38,96,0.95)', 0.42, 0.14], [null, 0.38, 0], ['rgba(255,255,255,0.55)', 0.2, -0.08]];
    passes.forEach(function (pa) {
      cases.forEach(function (c) {
        var a = c[2] ? 1 - parti : 1;
        if (a <= 0) return;
        ctx.globalAlpha = a;
        ctx.fillStyle = pa[0] || (c[2] && cl ? '#ffb05a' : '#c9c2ec');
        ctx.beginPath(); ctx.arc(X(c[0]), Y(c[1] + pa[2]), pa[1] * s, 0, Math.PI * 2); ctx.fill();
      });
    });
    ctx.globalAlpha = 1;
    // Brume du bord qui se dissipe.
    if (parti > 0 && parti < 1) for (var m = 0; m < 16; m++) { var an = m * Math.PI / 8; halo(ctx, X(Math.cos(an) * 3.6), Y(Math.sin(an) * 3.6) - parti * s * 0.6, s * (0.6 + parti), '200,190,255', 0.4 * (1 - parti)); }
    // Pierres de foudre : roche sombre, veine lumineuse.
    (sc.pierres || []).forEach(function (pq) {
      var px = X(pq[0]), py = Y(pq[1]), r = s * 0.45;
      ctx.fillStyle = 'rgba(10,8,32,0.45)'; ctx.beginPath(); ctx.arc(px + s * 0.08, py + s * 0.1, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3b3658'; ctx.beginPath();
      for (var k = 0; k < 7; k++) { var a2 = k * Math.PI * 2 / 7; ctx[k ? 'lineTo' : 'moveTo'](px + Math.cos(a2) * r, py + Math.sin(a2) * r); }
      ctx.closePath(); ctx.fill();
      halo(ctx, px, py, r * 0.9, '143,244,255', 0.35 + 0.15 * Math.sin(t * 4));
      ctx.fillStyle = '#d8fcff'; ctx.beginPath(); ctx.arc(px, py, r * 0.22, 0, Math.PI * 2); ctx.fill();
    });
    // Boules en vol, avec leur traînée.
    (sc.boules || []).forEach(function (bo) {
      if (t < bo[1] || t >= bo[2]) return;
      var f = (t - bo[1]) / (bo[2] - bo[1]), x = bo[3] + (bo[5] - bo[3]) * f, y = bo[4] + (bo[6] - bo[4]) * f, r = s * (0.18 + bo[7] * 0.28);
      for (var k = 1; k <= 4; k++) {
        var g = Math.max(0, f - k * 0.06);
        halo(ctx, X(bo[3] + (bo[5] - bo[3]) * g), Y(bo[4] + (bo[6] - bo[4]) * g), r * (1.4 - k * 0.2), rgb(bo[0]), 0.35 - k * 0.07);
      }
      boule(ctx, X(x), Y(y), r, bo[0], t);
    });
    // Esprits.
    sc.esprits.forEach(function (p) { esprit(ctx, sc, s, X, Y, p, t); });
    // Évènements : éclat de la boule qui touche, boule brisée sur une pierre, esprit poussé dehors (à mon compte).
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 0.9) return;
      var u = (t - ev[0]) / 0.9, x = X(ev[2]), y = Y(ev[3]);
      if (ev[1] === 'zap' || ev[1] === 'brise') {
        ctx.strokeStyle = ev[1] === 'zap' ? 'rgba(255,243,168,' + (1 - u).toFixed(2) + ')' : 'rgba(143,244,255,' + (1 - u).toFixed(2) + ')';
        ctx.lineWidth = 3;
        for (var a = 0; a < 8; a++) {
          var ang = a * Math.PI / 4 + 0.3, r0 = s * (0.2 + u * 0.5), r1 = r0 + s * 0.32;
          ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0);
          ctx.lineTo(x + Math.cos(ang + 0.12) * (r0 + r1) / 2, y + Math.sin(ang + 0.12) * (r0 + r1) / 2);
          ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke();
        }
        if (ev[1] === 'zap') { ctx.strokeStyle = 'rgba(' + rgb(ev[4]) + ',' + (1 - u).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(x, y, s * (0.3 + u * 1.2), 0, Math.PI * 2); ctx.stroke(); }
      } else if (ev[1] === 'dehors') {
        eclair(ctx, x, y - s * (0.4 + u * 0.9), s * 0.34 * (1 - u * 0.3), 'rgba(255,207,58,' + (1 - u * 0.6).toFixed(2) + ')');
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
