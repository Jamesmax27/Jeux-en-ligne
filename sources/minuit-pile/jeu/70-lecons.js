/*
 * 70-lecons (Minuit Pile) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans texte).
 * Le cadran ivoire et ses marques, le moyeu de laiton au milieu, le rebord de pierre et ses lanternes ; mon
 * chat porte un anneau blanc. Les aiguilles basses sont en laiton avec une lueur orange ; les hautes sont
 * bleues, avec une bande pointillée au sol, et passent au-dessus des chats.
 *  saut    : l'aiguille balaie le cadran ; je saute juste avant qu'elle arrive, le rouge rate son saut et s'envole.
 *  haute   : une basse et une haute ; je saute l'une et je m'aplatis sous l'autre ; le rouge saute sous la haute.
 *  sens    : les flèches s'allument sur le moyeu, l'aiguille repart dans l'autre sens ; je l'attends.
 *  charge  : je bouscule le rouge juste avant l'aiguille : il culbute, ne peut pas sauter, et s'envole.
 *  equipe  : un rouge fonce sur mon coéquipier ; je le bouscule d'abord.
 *  anneaux : deux anneaux tournent en sens contraire ; je passe de l'un à l'autre entre deux aiguilles.
 * Les passages sont calculés : chaque saut ou baisse tombe juste avant l'aiguille qui arrive.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, PI = Math.PI;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3;
  var DR = 4.0, HUB = 0.62, RM = 2.3;              // rayon du cadran, du moyeu, séparation des anneaux

  // aig : { a0 (angle de départ, rad, y vers le bas), w (rad/s), haute, anneau (0 : intérieur ou tout le
  // cadran ; 1 : extérieur), rev (instant d'un demi-tour), de (instant où elle apparaît) } ;
  // chats : { c, moi, cles: [[t, x, y]], rate: [n° de passage raté], rateHaute (saute sous une haute),
  // charges: [[t0, t1]], culbutes: [[t0, t1]] }.
  var SCRIPTS = {
    saut: {
      duree: 6.6, anneaux: 1,
      aig: [{ a0: -2.6, w: 1.75 }],
      chats: [
        { c: BLEU, moi: true, cles: [[0, 0.3, 2.5], [2.2, -0.5, 2.4], [4.4, 0.4, 2.7], [6.6, 0.3, 2.5]] },
        { c: ROUGE, cles: [[0, 2.5, -0.6], [3.0, 2.2, -1.2], [6.6, 2.5, -0.6]], rate: [1] },
        { c: JAUNE, cles: [[0, -2.4, -1.4], [6.6, -2.2, -1.9]] },
      ],
    },
    haute: {
      duree: 7.0, anneaux: 1,
      aig: [{ a0: -2.4, w: 1.45 }, { a0: -2.4 + PI, w: 1.45, haute: true }],
      chats: [
        { c: BLEU, moi: true, cles: [[0, 0.4, 2.5], [3.5, -0.3, 2.6], [7.0, 0.4, 2.5]] },
        { c: ROUGE, cles: [[0, 2.4, 0.9], [7.0, 2.2, 1.4]], rateHaute: true },
      ],
    },
    sens: {
      duree: 7.2, anneaux: 1,
      aig: [{ a0: -0.4, w: 1.6, rev: 2.6 }],
      chats: [
        { c: BLEU, moi: true, cles: [[0, -0.2, 2.6], [3.6, 0.6, 2.4], [7.2, -0.2, 2.6]] },
        { c: ROUGE, cles: [[0, -2.5, 0.6], [7.2, -2.3, 1.2]], rate: [1] },
      ],
    },
    charge: {
      duree: 6.6, anneaux: 1,
      aig: [{ a0: -1.9, w: 1.35 }],
      chats: [
        { c: BLEU, moi: true, cles: [[0, -1.2, 2.8], [1.4, 0.3, 2.9], [1.75, 1.15, 2.45], [2.2, 1.35, 2.3], [4.2, 0.6, 2.8], [6.6, -1.2, 2.8]], charges: [[1.4, 1.8]] },
        { c: ROUGE, cles: [[0, 2.4, 1.4], [1.75, 1.9, 1.9], [2.5, 2.3, 1.35], [6.6, 2.3, 1.35]], culbutes: [[1.8, 2.8]] },
      ],
    },
    equipe: {
      duree: 7.0, anneaux: 1,
      aig: [{ a0: -2.2, w: 1.3 }],
      chats: [
        { c: BLEU, moi: true, cles: [[0, -2.3, 1.2], [1.5, -1.0, 2.2], [1.85, 0.0, 2.45], [2.3, 0.2, 2.45], [7.0, -1.2, 2.2]], charges: [[1.5, 1.9]] },
        { c: BLEU, cles: [[0, 1.6, 2.4], [7.0, 1.9, 2.0]] },
        { c: ROUGE, cles: [[0, -1.6, 3.2], [1.5, 0.2, 3.0], [1.85, 0.55, 2.9], [2.6, 0.9, 3.25], [7.0, 0.9, 3.25]], charges: [[1.3, 1.75]], culbutes: [[1.85, 2.85]] },
      ],
    },
    anneaux: {
      duree: 7.0, anneaux: 2,
      aig: [{ a0: -1.2, w: 1.7, anneau: 0 }, { a0: 0.9, w: -1.45, anneau: 1 }],
      chats: [
        { c: BLEU, moi: true, cles: [[0, 0.3, 3.2], [2.2, 0.2, 3.1], [2.8, 0.2, 1.6], [7.0, 0.3, 1.6]] },
        { c: VERT, cles: [[0, -2.9, -0.8], [7.0, -3.0, -0.4]] },
        { c: ROUGE, cles: [[0, 1.3, -0.8], [7.0, 1.0, -1.1]], rate: [2] },
      ],
    },
  };

  function lecon(n) {
    var L = O.NIVEAUX[n - 1], P = O.PROGRAMMES[L.ca];
    if (n === 1 || n === 2) return 'saut';
    if (n === 3 || n === 13) return 'haute';
    if (n === 4 || n === 20) return 'sens';
    if (n === 5 || n === 15 || n === 18) return 'charge';
    if (L.eq) return 'equipe';
    if (P.r.length > 1) return 'anneaux';
    if (P.s.length) return 'sens';
    if (P.b.some(function (b) { return b[2]; })) return 'haute';
    return 'saut';
  }

  // --- Calculs : position, angle des aiguilles, passages --------------------------------------------------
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
  function angleAig(g, t) { return g.rev !== undefined && t > g.rev ? g.a0 + g.w * g.rev - g.w * (t - g.rev) : g.a0 + g.w * t; }
  function enroule(d) { while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; }
  function anneauDe(sc, x, y) { return sc.anneaux > 1 && x * x + y * y >= RM * RM ? 1 : 0; }

  // Prépare un script : passages des aiguilles sur chaque chat, gestes, sortie.
  function preparer(sc) {
    if (sc.pret) return sc;
    sc.chats.forEach(function (ch) { ch.gestes = []; ch.sortie = -1; ch.n = 0; });
    var pas = 0.004, avant = [];
    for (var t = 0; t <= sc.duree; t += pas) {
      for (var i = 0; i < sc.chats.length; i++) {
        var ch = sc.chats[i];
        if (ch.sortie >= 0) continue;
        var q = position(ch.cles, t), phi = Math.atan2(q[1], q[0]), r = anneauDe(sc, q[0], q[1]);
        for (var b = 0; b < sc.aig.length; b++) {
          var g = sc.aig[b], cle = i * 16 + b;
          if ((g.anneau || 0) !== r || (g.de && t < g.de)) { avant[cle] = undefined; continue; }
          var d = enroule(angleAig(g, t) - phi);
          var d0 = avant[cle];
          avant[cle] = d;
          if (d0 === undefined || Math.abs(d) > 1 || Math.abs(d0) > 1 || (d0 < 0) === (d < 0)) continue;
          // Passage de l'aiguille b sur le chat i à l'instant t.
          var num = ch.n++, culbute = dans(ch.culbutes, t) >= 0;
          if (culbute || (ch.rate || []).indexOf(num) >= 0 || (g.haute && ch.rateHaute)) {
            if (g.haute && ch.rateHaute) ch.gestes.push([t - 0.25, t + 0.35, 'saut']);
            ch.sortie = t; ch.sx = q[0]; ch.sy = q[1];
            break;
          }
          ch.gestes.push([t - 0.25, t + 0.35, g.haute ? 'baisse' : 'saut', t]);
        }
      }
    }
    sc.pret = true;
    return sc;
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
      var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function halo(ctx, x, y, r, rgb, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }

  // --- Dessin ---------------------------------------------------------------------------------------------
  function cadranFond(ctx, s, X, Y, sc, W, H) {
    var cx = X(0), cy = Y(0);
    // Nuit et lumières de la ville tout en bas.
    ctx.fillStyle = '#080a1e'; ctx.fillRect(0, 0, W, H);
    for (var b = 0; b < 40; b++) {
      var bx = (Math.sin(b * 12.9) * 0.5 + 0.5) * W, by = (Math.cos(b * 7.3) * 0.5 + 0.5) * H;
      ctx.fillStyle = ['rgba(255,196,106,0.6)', 'rgba(255,226,168,0.5)', 'rgba(190,220,255,0.45)'][b % 3];
      ctx.fillRect(bx, by, 2, 2);
    }
    // Rebord de pierre, lanternes.
    ctx.fillStyle = '#6e6a8c'; ctx.beginPath(); ctx.arc(cx, cy, (DR + 0.62) * s, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = '#a49fc4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, (DR + 0.55) * s, 0, PI * 2); ctx.stroke();
    for (var l = 0; l < 12; l++) { var al = (l + 0.5) * PI / 6; halo(ctx, cx + Math.cos(al) * (DR + 0.4) * s, cy + Math.sin(al) * (DR + 0.4) * s, s * 0.45, '255,201,74', 0.55); }
    // Cadran ivoire, filet de laiton, marques (traits et points, aucun chiffre).
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, DR * s);
    g.addColorStop(0, '#f6eed8'); g.addColorStop(0.8, '#efe3c4'); g.addColorStop(1, '#ddcba2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, DR * s, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = '#d6a03c'; ctx.lineWidth = Math.max(2, s * 0.08); ctx.stroke();
    ctx.fillStyle = '#2c3a66';
    for (var i = 0; i < 60; i++) {
      var a = i * PI / 30, rr = DR * 0.9 * s;
      if (i % 5) { ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, Math.max(1, s * 0.035), 0, PI * 2); ctx.fill(); }
      else { ctx.save(); ctx.translate(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); ctx.rotate(a); ctx.fillRect(-s * 0.2, -s * 0.05, s * 0.4, s * 0.1); ctx.restore(); }
    }
    if (sc.anneaux > 1) { ctx.strokeStyle = 'rgba(90,58,18,0.7)'; ctx.lineWidth = Math.max(2, s * 0.08); ctx.beginPath(); ctx.arc(cx, cy, RM * s, 0, PI * 2); ctx.stroke(); }
  }
  function aiguille(ctx, s, X, Y, sc, g, t, dessus) {
    if (g.de && t < g.de) {
      // Elle arrive : sa place clignote.
      if (t < g.de - 0.9 || Math.sin(t * 18) < 0) return;
      ctx.globalAlpha = 0.45;
    }
    var a = angleAig(g, t), r0 = g.anneau ? RM : HUB, r1 = sc.anneaux > 1 && !g.anneau ? RM : DR;
    var x0 = X(Math.cos(a) * r0), y0 = Y(Math.sin(a) * r0), x1 = X(Math.cos(a) * r1), y1 = Y(Math.sin(a) * r1);
    ctx.lineCap = 'round';
    if (!g.haute && !dessus) {
      // Basse : lueur orange au sol, barre de laiton.
      ctx.strokeStyle = 'rgba(255,154,46,0.35)'; ctx.lineWidth = s * 0.7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = '#b07a22'; ctx.lineWidth = s * 0.3; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = '#ffd77a'; ctx.lineWidth = s * 0.1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    } else if (g.haute && !dessus) {
      // Haute, au sol : la bande pointillée bleue.
      ctx.strokeStyle = 'rgba(69,214,255,0.8)'; ctx.lineWidth = s * 0.16; ctx.setLineDash([s * 0.3, s * 0.22]);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash([]);
    } else if (g.haute && dessus) {
      // Haute, au-dessus des chats (décalée, comme vue de haut et de biais).
      var dy = -s * 0.35;
      ctx.strokeStyle = 'rgba(69,214,255,0.3)'; ctx.lineWidth = s * 0.6; ctx.beginPath(); ctx.moveTo(x0, y0 + dy); ctx.lineTo(x1, y1 + dy); ctx.stroke();
      ctx.strokeStyle = '#3d78e0'; ctx.lineWidth = s * 0.26; ctx.beginPath(); ctx.moveTo(x0, y0 + dy); ctx.lineTo(x1, y1 + dy); ctx.stroke();
      ctx.strokeStyle = '#9ff0ff'; ctx.lineWidth = s * 0.08; ctx.beginPath(); ctx.moveTo(x0, y0 + dy); ctx.lineTo(x1, y1 + dy); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function moyeu(ctx, s, X, Y, sc, t) {
    var cx = X(0), cy = Y(0);
    // Flèches d'un demi-tour (avant et juste après).
    sc.aig.forEach(function (g) {
      if (g.rev === undefined || t < g.rev - 1.0 || t > g.rev + 0.6) return;
      if (Math.sin(t * 16) < 0 && t < g.rev) return;
      // Sens après le demi-tour (> 0 : angles croissants, sens des aiguilles d'une montre à l'écran).
      var sens = g.w > 0 ? -1 : 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(2.5, s * 0.1); ctx.lineCap = 'round';
      for (var k = 0; k < 4; k++) {
        var a = k * PI / 2 + t * 1.5 * sens, r = HUB + 0.55;
        ctx.beginPath(); ctx.arc(cx, cy, r * s, a - 0.45, a + 0.45); ctx.stroke();
        var bx = cx + Math.cos(a + 0.45 * sens) * r * s, by = cy + Math.sin(a + 0.45 * sens) * r * s, d = a + (0.45 + 0.25) * sens;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(d) * (r - 0.22) * s, cy + Math.sin(d) * (r - 0.22) * s); ctx.lineTo(bx, by); ctx.lineTo(cx + Math.cos(d) * (r + 0.22) * s, cy + Math.sin(d) * (r + 0.22) * s);
        ctx.stroke();
      }
    });
    var g = ctx.createRadialGradient(cx - s * 0.2, cy - s * 0.2, 0, cx, cy, HUB * s);
    g.addColorStop(0, '#ffe2a0'); g.addColorStop(1, '#a8742c');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, HUB * s, 0, PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4510'; ctx.lineWidth = 2;
    for (var k2 = 0; k2 < 16; k2++) { var a2 = k2 * PI / 8 + angleAig(sc.aig[0], t); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a2) * HUB * 0.78 * s, cy + Math.sin(a2) * HUB * 0.78 * s); ctx.lineTo(cx + Math.cos(a2) * HUB * s, cy + Math.sin(a2) * HUB * s); ctx.stroke(); }
  }
  // Un chat vu du dessus : corps à la couleur de l'équipe, tête rousse, oreilles, queue.
  function chat(ctx, s, X, Y, ch, t) {
    var q, cap, saut = 0, baisse = 0, vol = -1, assis = false, x, y;
    if (ch.sortie >= 0 && t >= ch.sortie) {
      var f = Math.min(1, (t - ch.sortie) / 0.7), phi = Math.atan2(ch.sy, ch.sx), rx = Math.cos(phi) * (DR + 0.32), ry = Math.sin(phi) * (DR + 0.32);
      var ff = f * f * (3 - 2 * f);
      q = [ch.sx + (rx - ch.sx) * ff, ch.sy + (ry - ch.sy) * ff];
      if (f < 1) vol = f; else assis = true;
      cap = phi + PI;
    } else {
      q = position(ch.cles, t);
      var d = position(ch.cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
      if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(ch.cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
      cap = Math.abs(dx) + Math.abs(dy) < 0.002 ? Math.atan2(-q[1], -q[0]) : Math.atan2(dy, dx);
      ch.gestes.forEach(function (g) { if (t >= g[0] && t < g[1]) { var u = (t - g[0]) / (g[1] - g[0]); if (g[2] === 'saut') saut = Math.sin(u * PI); else baisse = Math.min(1, u * 4, (1 - u) * 4); } });
    }
    x = X(q[0]); y = Y(q[1]);
    var r = s * 0.3, ch2 = dans(ch.charges, t), cu = dans(ch.culbutes, t);
    var haut = vol >= 0 ? Math.sin(vol * PI) * 1.6 : saut * 0.7;
    // Ombre, plus loin et plus pâle quand il est en l'air.
    ctx.fillStyle = 'rgba(0,0,0,' + (0.35 - haut * 0.12).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(x + s * (0.06 + haut * 0.25), y + s * (0.08 + haut * 0.35), r * 1.05, r * 0.85, 0, 0, PI * 2); ctx.fill();
    if (ch2 >= 0) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(cap);
      ctx.strokeStyle = css(ch.c, 0.9); ctx.lineWidth = 2.5; ctx.lineCap = 'round';
      for (var j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(-r * 1.3, j * r * 0.5); ctx.lineTo(-r * (2.6 + Math.abs(j) * 0.4), j * r * 0.5); ctx.stroke(); }
      ctx.restore();
    }
    var e = (1 + haut * 0.45) * (assis ? 0.8 : 1) * (1 - baisse * 0.18);
    ctx.save(); ctx.translate(x, y - haut * s * 0.3); ctx.rotate(cap + (cu >= 0 ? cu * PI * 2 : 0) + (vol >= 0 ? vol * PI * 3 : 0)); ctx.scale(e, e * (1 - baisse * 0.1));
    if (assis) ctx.globalAlpha = 0.85;
    // Queue.
    ctx.strokeStyle = '#d98a33'; ctx.lineWidth = Math.max(2, r * 0.3); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-r * 0.8, 0); ctx.quadraticCurveTo(-r * 1.6, r * 0.2 + Math.sin(t * 4) * r * 0.4, -r * 1.7, -r * 0.5); ctx.stroke();
    // Corps (maillot), tête, oreilles (couchées quand il s'aplatit).
    ctx.fillStyle = css(ch.c); ctx.beginPath(); ctx.ellipse(-r * 0.1, 0, r * 0.95, r * 0.75, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#f0a044'; ctx.beginPath(); ctx.arc(r * 0.62, 0, r * 0.58, 0, PI * 2); ctx.fill();
    if (baisse < 0.5) {
      ctx.beginPath(); ctx.moveTo(r * 0.75, -r * 0.35); ctx.lineTo(r * 1.15, -r * 0.62); ctx.lineTo(r * 0.98, -r * 0.18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.75, r * 0.35); ctx.lineTo(r * 1.15, r * 0.62); ctx.lineTo(r * 0.98, r * 0.18); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff0d8'; ctx.beginPath(); ctx.arc(r * 0.95, 0, r * 0.22, 0, PI * 2); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
    // Étoiles de la culbute ; anneau blanc de mon chat.
    if (cu >= 0) for (var k = 0; k < 3; k++) { var an = t * 6 + k * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.4, y + Math.sin(an) * r * 1.4, r * 0.3, '#fff3a8'); }
    if (ch.moi && ch.sortie < 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6 + Math.sin(t * 5) * 2, 0, PI * 2); ctx.stroke(); }
    // Étincelles d'un passage réussi, gerbe d'étoiles quand il est touché.
    ch.gestes.forEach(function (g) {
      if (g[3] === undefined || t < g[3] || t > g[3] + 0.5) return;
      var u = (t - g[3]) / 0.5;
      ctx.strokeStyle = g[2] === 'saut' ? 'rgba(255,179,71,' + (1 - u).toFixed(2) + ')' : 'rgba(69,214,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r * (1.2 + u * 1.4), 0, PI * 2); ctx.stroke();
    });
    if (ch.sortie >= 0 && t >= ch.sortie && t < ch.sortie + 0.8) {
      var w = (t - ch.sortie) / 0.8, sx = X(ch.sx), sy = Y(ch.sy);
      for (var m = 0; m < 6; m++) { var am = m * PI / 3 + 0.4; etoile(ctx, sx + Math.cos(am) * r * (1 + w * 2.5), sy + Math.sin(am) * r * (1 + w * 2.5), r * 0.32 * (1 - w * 0.5), 'rgba(255,243,168,' + (1 - w).toFixed(2) + ')'); }
    }
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.9, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    cadranFond(ctx, s, X, Y, sc, W, H);
    sc.aig.forEach(function (g) { aiguille(ctx, s, X, Y, sc, g, t, false); });
    moyeu(ctx, s, X, Y, sc, t);
    sc.chats.forEach(function (ch) { chat(ctx, s, X, Y, ch, t); });
    sc.aig.forEach(function (g) { aiguille(ctx, s, X, Y, sc, g, t, true); });
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = preparer(SCRIPTS[lecon(n)]), ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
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
