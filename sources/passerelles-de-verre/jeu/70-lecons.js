/*
 * 70-lecons (Passerelles de Verre) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). La passerelle du niveau est couchée : le balcon de départ à gauche, le toit d'arrivée à droite, la
 * ville et le grand filet tout en bas. Mon funambule porte l'anneau blanc, les autres la couleur de leur place
 * (ou de leur équipe).
 *  base    : le chemin s'allume puis s'éteint ; je traverse, une dalle piège casse, je tombe dans le filet et je
 *            repars du balcon ; la dalle cassée reste un trou.
 *  cotes   : le chemin tourne sur les côtés ; je tombe, un autre funambule passe à côté du trou.
 *  rappel  : je m'arrête, la jauge se remplit, le chemin se rallume un instant, je repars.
 *  allume  : un funambule ouvre la voie, les dalles s'allument à sa couleur, je le suis.
 *  forme   : la forme de la passerelle du niveau, quelques funambules la traversent.
 *  court   : le chemin est montré très vite ; je fais le début, j'attends le rappel pour la suite.
 *  equipe  : deux équipes (ou quatre duos) ; mes coéquipiers ont ma couleur.
 *  huit    : huit funambules partent ensemble.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, PI = Math.PI;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3, VIOLET = 4, ORANGE = 5, ROSE = 6, TURQUOISE = 7;
  var SAUT = 0.24, CHUTE = 0.7, FILET = 0.9, RETOUR = 0.45, ALLUME = 1.0;

  // Un chemin sûr écrit à la main pour chaque passerelle (H : vers l'arrivée, D et G : sur les côtés), qui suit
  // les règles du jeu (jamais deux de ses dalles côte à côte, hors la précédente).
  var CHEMINS = ['HDDHHGGGHHDDHHGHHGH', 'HDDHHGGGGHHDDHHGGHHDDDH', 'HGGHHDDDDHHGGGHHDDHHGHHH', 'HGGHHDDDDHHGGGGHHDDHHDHHGH',
    'HDDHHHHGGGGHHHHDHDDHH', 'HGGHHHDHHGGHHDDHHHDDDHH', 'HGGHHDDDDHHGGHHHDDHHGGGHHDHH', 'HDDHHGHHHGGHHGGHHHDDH'];

  function chemin(ca) {
    var P = O.PASSERELLES[ca], x = P.cx, y = 0, ch = [[x, y]], s = CHEMINS[ca];
    for (var i = 0; i < s.length; i++) {
      var m = s.charAt(i);
      if (m === 'H') y++; else if (m === 'D') x++; else x--;
      ch.push([x, y]);
    }
    return ch;
  }

  // Les leçons. Marcheur : { c (couleur), moi, t (départ), r (temps entre deux sauts), plan } ; plan : ['va', i]
  // suivre le chemin jusqu'à la dalle i (null : jusqu'à l'arrivée), ['piege'] sauter sur une dalle piège voisine,
  // ['jusqua', T] attendre en hésitant jusqu'à l'instant T.
  function seul(plan, r) { return { c: BLEU, moi: true, t: 0, r: r || 0.12, plan: plan }; }
  var LECONS = {
    base: { ca: 0, montre: [0.3, 2.6], marcheurs: [mod(seul([['va', 5], ['piege'], ['va', null]]), { t: 3.0 })] },
    cotes: { ca: 0, montre: [0.3, 2.3], marcheurs: [
      mod(seul([['va', 8], ['piege'], ['va', null]]), { t: 2.7 }),
      { c: ROUGE, t: 3.4, r: 0.28, plan: [['va', null]] },
    ] },
    rappel: { ca: 1, montre: [0.3, 2.2], rappels: [6.6], jauge: true, marcheurs: [mod(seul([['va', 8], ['jusqua', 7.2], ['va', null]]), { t: 2.6 })] },
    allume: { ca: 1, montre: [0.3, 1.6], marcheurs: [
      { c: ROUGE, t: 2.0, r: 0.16, plan: [['va', null]] },
      mod(seul([['va', null]], 0.14), { t: 2.9 }),
    ] },
    court: { ca: 1, montre: [0.3, 1.0], rappels: [5.4], jauge: true, marcheurs: [mod(seul([['va', 6], ['jusqua', 5.9], ['va', null]]), { t: 1.5 })] },
    rappel2: { ca: 6, montre: [0.3, 2.0], rappels: [5.2, 9.6], jauge: true, marcheurs: [
      mod(seul([['va', 9], ['jusqua', 5.7], ['va', 17], ['jusqua', 10.1], ['va', null]], 0.1), { t: 2.4 }),
      { c: ORANGE, t: 2.7, r: 0.2, plan: [['va', 6], ['piege'], ['va', 11], ['jusqua', 10.3], ['va', null]] },
      { c: VIOLET, t: 3.0, r: 0.3, plan: [['va', null]] },
    ] },
  };
  function mod(o, p) { for (var k in p) o[k] = p[k]; return o; }

  // Une leçon « forme », « équipe » ou « huit » : des funambules qui partent l'un après l'autre, d'un pas un
  // peu différent ; certains tombent une fois.
  function groupe(ca, couleurs, moi, tombent, montre) {
    var m = [];
    for (var k = 0; k < couleurs.length; k++) {
      var plan = [];
      if (tombent.indexOf(k) >= 0) plan.push(['va', 2 + (k * 3) % 7], ['piege']);
      plan.push(['va', null]);
      m.push({ c: couleurs[k], moi: k === moi, t: montre[1] + 0.35 + k * 0.22, r: 0.1 + ((k * 7) % 5) * 0.045, plan: plan });
    }
    return { ca: ca, montre: montre, marcheurs: m };
  }
  var PAR_NIVEAU = [null,
    'base', 'cotes', 'rappel', 'allume',
    groupe(2, [BLEU, VERT, JAUNE], 0, [2], [0.3, 2.4]),
    groupe(3, [BLEU, ROUGE, BLEU, ROUGE], 0, [1, 2], [0.3, 2.4]),
    groupe(3, [BLEU, ROUGE], 0, [1], [0.3, 2.4]),
    groupe(1, [BLEU, ROUGE, VERT, JAUNE, VIOLET, ORANGE, ROSE, TURQUOISE], 0, [1, 4, 6], [0.3, 2.0]),
    groupe(4, [BLEU, VERT, ORANGE], 0, [1], [0.3, 2.4]),
    'court',
    groupe(1, [BLEU, ROUGE, BLEU, ROUGE, BLEU, ROUGE, BLEU, ROUGE], 0, [1, 2, 5], [0.3, 2.0]),
    groupe(5, [BLEU, ROSE], 0, [1], [0.3, 2.4]),
    groupe(6, [BLEU, ROUGE], 0, [0], [0.3, 2.4]),
    groupe(7, [BLEU, BLEU, ROUGE, ROUGE, VERT, VERT, JAUNE, JAUNE], 0, [2, 3, 7], [0.3, 2.2]),
    groupe(7, [BLEU, ROUGE, VERT, JAUNE], 0, [2], [0.3, 2.4]),
    mod(groupe(4, [BLEU, ROUGE, VERT, JAUNE, VIOLET, ORANGE, ROSE, TURQUOISE], 0, [1, 3, 6], [0.3, 1.3]), {}),
    groupe(5, [BLEU, ROUGE, BLEU, ROUGE, BLEU, ROUGE, BLEU, ROUGE], 0, [3, 4], [0.3, 2.2]),
    'rappel2',
    groupe(3, [BLEU, BLEU, ROUGE, ROUGE, VERT, VERT, JAUNE, JAUNE], 0, [1, 4], [0.3, 2.2]),
    groupe(7, [BLEU, ROUGE, VERT, JAUNE, VIOLET, ORANGE, ROSE, TURQUOISE], 0, [2, 5, 7], [0.3, 2.0]),
  ];

  // ---- Préparation d'une leçon : chaque funambule devient une suite de mouvements datés. ----
  function preparer(sc) {
    var P = O.PASSERELLES[sc.ca], ch = chemin(sc.ca), n = sc.marcheurs.length, sur = {};
    ch.forEach(function (c) { sur[c[0] + ',' + c[1]] = 1; });
    sc.P = P; sc.ch = ch; sc.trous = []; sc.allumes = []; sc.rappels = sc.rappels || [];
    function balcon(k) { return [P.cx + (k - (n - 1) / 2) * Math.min(0.62, 4.4 / n), -1.25]; }
    function dalle(x, y) { return x >= 0 && x < P.W && y >= 0 && y < P.L && P.masque[y * P.W + x]; }
    var arrivees = [];
    sc.marcheurs.forEach(function (m, k) {
      var segs = [], t = m.t, pos = balcon(k), i = -1, j = 0;
      m.balcon = pos.slice();
      function sauter(vers, g) { segs.push({ t0: t, t1: t + SAUT, de: pos, a: vers, g: g || 'saut' }); t += SAUT; pos = vers; }
      m.plan.forEach(function (a) {
        if (a[0] === 'va') {
          var but = a[1] === null ? ch.length : a[1];
          while (i < but) {
            t += m.r; i++;
            if (i >= ch.length) { sauter([0, P.L + 0.95], 'arrivee'); arrivees.push({ m: m, s: segs[segs.length - 1], t: t }); }
            else { sauter([ch[i][0], ch[i][1]]); sc.allumes.push({ x: ch[i][0], y: ch[i][1], t: t, c: m.c }); }
          }
        } else if (a[0] === 'piege') {
          var x = ch[i][0], y = ch[i][1], cand = [[x, y + 1], [x + 1, y], [x - 1, y]], cible = null;
          for (j = 0; j < 3 && !cible; j++) if (dalle(cand[j][0], cand[j][1]) && !sur[cand[j][0] + ',' + cand[j][1]] && !troue(sc, cand[j][0], cand[j][1])) cible = cand[j];
          if (!cible) return;
          t += m.r * 2 + 0.25; sauter(cible);
          sc.trous.push({ x: cible[0], y: cible[1], t: t });
          segs.push({ t0: t, t1: t + CHUTE, de: pos, a: pos, g: 'chute' }); t += CHUTE;
          segs.push({ t0: t, t1: t + FILET, de: pos, a: pos, g: 'filet' }); t += FILET;
          pos = m.balcon; i = -1;
          segs.push({ t0: t, t1: t + RETOUR, de: pos, a: pos, g: 'retour' }); t += RETOUR;
        } else if (a[0] === 'jusqua') {
          if (a[1] > t) { segs.push({ t0: t, t1: a[1], de: pos, a: pos, g: 'doute' }); t = a[1]; }
        }
      });
      m.segs = segs; m.fin = t;
    });
    // Places sur le toit d'arrivée, dans l'ordre d'arrivée.
    arrivees.sort(function (a, b) { return a.t - b.t; });
    arrivees.forEach(function (a, r) {
      a.s.a = [P.cx + (r % 4 - 1.5) * 0.85, P.L + 0.75 + ((r / 4) | 0) * 0.85];
      a.m.rang = r;
    });
    sc.duree = 0;
    sc.marcheurs.forEach(function (m) { sc.duree = Math.max(sc.duree, m.fin); });
    sc.duree += 1.8;
    return sc;
  }
  function troue(sc, x, y) { for (var i = 0; i < sc.trous.length; i++) if (sc.trous[i].x === x && sc.trous[i].y === y) return true; return false; }

  // Où est un funambule à l'instant t (case, hauteur du saut, état).
  function etat(m, t) {
    var s = m.segs, i;
    if (!s.length || t < s[0].t0) return { x: m.balcon[0], y: m.balcon[1], h: 0, g: 'attend', f: 0 };
    for (i = 0; i < s.length; i++) {
      var g = s[i];
      if (t < g.t0) return { x: s[i - 1].a[0], y: s[i - 1].a[1], h: 0, g: 'attend', f: 0 };
      if (t < g.t1) {
        var f = (t - g.t0) / (g.t1 - g.t0), e = f * f * (3 - 2 * f);
        return { x: g.de[0] + (g.a[0] - g.de[0]) * e, y: g.de[1] + (g.a[1] - g.de[1]) * e, h: g.g === 'saut' || g.g === 'arrivee' ? Math.sin(f * PI) : 0, g: g.g, f: f };
      }
    }
    var z = s[s.length - 1];
    return { x: z.a[0], y: z.a[1], h: 0, g: z.g === 'arrivee' ? 'arrive' : 'attend', f: 0 };
  }

  // ---- Dessin ----
  var VIF = [];
  function rgb(i) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push(((h >> 16) & 255) + ',' + ((h >> 8) & 255) + ',' + (h & 255)); });
    return VIF[i & 7];
  }
  function css(i, a) { return 'rgba(' + rgb(i) + ',' + (a === undefined ? 1 : a) + ')'; }
  function halo(ctx, x, y, r, c, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + c + ',' + a + ')'); g.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }
  function hash(n) { var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

  // Lumière du chemin à l'instant t (0 à 1) pour la dalle i : montré au début (il s'allume du balcon vers
  // l'arrivée), puis éteint ; un rappel le rallume tout entier un instant.
  function lumiereChemin(sc, i, t) {
    var v = 0, m = sc.montre, n = sc.ch.length;
    if (m) {
      var ouvre = Math.max(0.3, (m[1] - m[0]) * 0.45);
      if (t >= m[0] && t < m[1]) v = Math.min(1, Math.max(0, (t - m[0] - i * ouvre / n) / 0.25));
      else if (t >= m[1] && t < m[1] + 0.4) v = 1 - (t - m[1]) / 0.4;
    }
    for (var r = 0; r < sc.rappels.length; r++) {
      var d = t - sc.rappels[r];
      if (d >= 0 && d < 0.9) v = Math.max(v, Math.sin(d / 0.9 * PI));
    }
    return v;
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, P = sc.P, i, k;
    var s = Math.min(W / (P.L + 3.6), H / (P.W + 1.9));
    var ox = (W - (P.L + 3.6) * s) / 2 + 1.9 * s, oy = (H - P.W * s) / 2;
    // Case (x en travers, y en long) → écran : la longueur va de gauche à droite.
    function X(y) { return ox + (y + 0.5) * s; }
    function Y(x) { return oy + (x + 0.5) * s; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // La ville de nuit, tout en bas : fond bleu nuit, rues dorées, fenêtres.
    var fond = ctx.createLinearGradient(0, 0, 0, H);
    fond.addColorStop(0, '#0b1030'); fond.addColorStop(1, '#1a1440');
    ctx.fillStyle = fond; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,190,90,0.22)'; ctx.lineWidth = 3;
    for (i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, H * (0.12 + i * 0.2)); ctx.lineTo(W, H * (0.08 + i * 0.21)); ctx.stroke(); }
    for (i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(W * (0.06 + i * 0.15), 0); ctx.lineTo(W * (0.1 + i * 0.14), H); ctx.stroke(); }
    for (i = 0; i < 140; i++) {
      var fx = hash(i * 3.7) * W, fy = hash(i * 9.1) * H, on = 0.35 + 0.5 * Math.abs(Math.sin(t * 0.6 + i));
      ctx.fillStyle = i % 5 ? 'rgba(255,214,140,' + on.toFixed(2) + ')' : 'rgba(150,200,255,' + on.toFixed(2) + ')';
      ctx.fillRect(fx, fy, 2.2, 2.2);
    }
    // Le grand filet lumineux sous la passerelle.
    ctx.save();
    ctx.beginPath(); ctx.rect(X(-0.6), Y(-0.9), (P.L + 0.2) * s, (P.W + 0.8) * s); ctx.clip();
    ctx.strokeStyle = 'rgba(110,235,255,0.16)'; ctx.lineWidth = 1;
    for (i = -P.W - 2; i < P.L + P.W + 2; i++) {
      ctx.beginPath(); ctx.moveTo(X(i - 0.6), Y(-0.9)); ctx.lineTo(X(i + P.W + 1), Y(P.W + 0.4)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(X(i + P.W + 1), Y(-0.9)); ctx.lineTo(X(i - 0.6), Y(P.W + 0.4)); ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(110,235,255,0.45)'; ctx.lineWidth = 2;
    ctx.strokeRect(X(-0.6), Y(-0.9), (P.L + 0.2) * s, (P.W + 0.8) * s);
    // Balcon de départ (à gauche) et toit d'arrivée (à droite), avec leurs guirlandes.
    ctx.fillStyle = '#2a2d4a'; ctx.fillRect(0, Y(-1.2), X(-0.62), (P.W + 1.4) * s);
    ctx.fillStyle = '#3a3460'; ctx.fillRect(X(P.L - 0.4), Y(-1.2), W - X(P.L - 0.4), (P.W + 1.4) * s);
    halo(ctx, X(P.L + 1.2), Y(P.cx), s * 3.2, '255,210,110', 0.35);
    for (i = 0; i < P.W + 2; i++) {
      var a1 = 0.5 + 0.5 * Math.sin(t * 3 + i);
      ctx.fillStyle = 'rgba(255,220,140,' + (0.4 + 0.6 * a1).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(X(-0.75), Y(i - 1), s * 0.07, 0, PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(X(P.L - 0.25), Y(i - 1), s * 0.07, 0, PI * 2); ctx.fill();
    }
    // Les dalles : verre clair sur un cadre d'acier ; un trou garde des éclats sur ses bords.
    var lumiere = {};
    for (i = 0; i < sc.ch.length; i++) lumiere[sc.ch[i][0] + ',' + sc.ch[i][1]] = lumiereChemin(sc, i, t);
    for (var y = 0; y < P.L; y++) for (var x = 0; x < P.W; x++) {
      if (!P.masque[y * P.W + x]) continue;
      var cx = X(y), cy = Y(x), r = s * 0.46;
      ctx.fillStyle = '#4a5578'; ctx.fillRect(cx - s * 0.5, cy - s * 0.5, s, s);
      var trou = null;
      for (k = 0; k < sc.trous.length; k++) if (sc.trous[k].x === x && sc.trous[k].y === y && t >= sc.trous[k].t) trou = sc.trous[k];
      if (trou) {
        ctx.fillStyle = '#0a0d22'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        ctx.strokeStyle = 'rgba(160,225,255,0.7)'; ctx.lineWidth = 1.5;
        for (k = 0; k < 4; k++) {
          ctx.beginPath(); ctx.moveTo(cx - r + k * r * 0.55, cy - r); ctx.lineTo(cx - r + k * r * 0.55 + r * 0.2, cy - r * 0.7); ctx.lineTo(cx - r + k * r * 0.55 + r * 0.4, cy - r); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(cx - r + k * r * 0.55, cy + r); ctx.lineTo(cx - r + k * r * 0.55 + r * 0.2, cy + r * 0.7); ctx.lineTo(cx - r + k * r * 0.55 + r * 0.4, cy + r); ctx.stroke();
        }
        var dt = t - trou.t;
        if (dt < 0.5) for (k = 0; k < 8; k++) {
          var an = k * PI / 4 + 0.2, d0 = r * (0.3 + dt * 2.4);
          ctx.fillStyle = 'rgba(200,240,255,' + (1 - dt * 2).toFixed(2) + ')';
          ctx.fillRect(cx + Math.cos(an) * d0 - 2, cy + Math.sin(an) * d0 - 2, 4, 4);
        }
        continue;
      }
      ctx.fillStyle = 'rgba(160,220,255,0.2)'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      // Dalle allumée par un pas (couleur du funambule), ou par le chemin montré (cyan doré).
      var pas = null;
      for (k = 0; k < sc.allumes.length; k++) { var al = sc.allumes[k]; if (al.x === x && al.y === y && t >= al.t && t < al.t + ALLUME) pas = al; }
      var lc = lumiere[x + ',' + y] || 0;
      if (pas) {
        var v = 1 - (t - pas.t) / ALLUME;
        halo(ctx, cx, cy, s * 0.9, rgb(pas.c), 0.45 * v);
        ctx.fillStyle = css(pas.c, 0.25 + 0.55 * v); ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      if (lc > 0.01) {
        halo(ctx, cx, cy, s * 0.95, '140,245,255', 0.5 * lc);
        ctx.fillStyle = 'rgba(170,250,255,' + (0.85 * lc).toFixed(2) + ')'; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
      ctx.strokeStyle = 'rgba(200,240,255,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(cx - r, cy - r, r * 2, r * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.beginPath(); ctx.moveTo(cx - r * 0.7, cy + r * 0.2); ctx.lineTo(cx + r * 0.2, cy - r * 0.7); ctx.stroke();
    }
    // Jauge du rappel (en haut à droite) : elle se remplit jusqu'au prochain rappel ; un œil au milieu.
    if (sc.jauge) {
      var jx = W - s * 0.95, jy = s * 0.95, jr = s * 0.55, avant = sc.montre ? sc.montre[1] : 0, apres = null;
      for (k = 0; k < sc.rappels.length; k++) { if (sc.rappels[k] <= t) avant = sc.rappels[k]; else if (apres === null) apres = sc.rappels[k]; }
      var fr = apres === null ? 0 : Math.min(1, Math.max(0, (t - avant) / (apres - avant)));
      var vif = sc.rappels.some(function (r0) { return t >= r0 && t < r0 + 0.9; });
      ctx.fillStyle = 'rgba(10,14,40,0.8)'; ctx.beginPath(); ctx.arc(jx, jy, jr * 1.25, 0, PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = jr * 0.3; ctx.beginPath(); ctx.arc(jx, jy, jr, 0, PI * 2); ctx.stroke();
      ctx.strokeStyle = vif ? '#aaf8ff' : '#ffd36a'; ctx.beginPath(); ctx.arc(jx, jy, jr, -PI / 2, -PI / 2 + PI * 2 * (vif ? 1 : fr)); ctx.stroke();
      ctx.fillStyle = vif ? '#aaf8ff' : '#e8ecff';
      ctx.beginPath(); ctx.ellipse(jx, jy, jr * 0.55, jr * 0.32, 0, 0, PI * 2); ctx.fill();
      ctx.fillStyle = '#10163a'; ctx.beginPath(); ctx.arc(jx, jy, jr * 0.2, 0, PI * 2); ctx.fill();
    }
    // Les funambules : ceux du toit d'arrivée d'abord, puis les autres, le mien par-dessus.
    var ordre = sc.marcheurs.slice().sort(function (a, b) { return (a.moi ? 1 : 0) - (b.moi ? 1 : 0); });
    ordre.forEach(function (m, n2) { funambule(ctx, s, X, Y, m, etat(m, t), t, sc); });
  }

  function funambule(ctx, s, X, Y, m, e, t, sc) {
    if (e.g === 'filet') {
      // Il rebondit dans le filet sous la dalle cassée : une onde lumineuse à sa couleur.
      var fx = X(e.y), fy = Y(e.x), u = e.f;
      ctx.strokeStyle = css(m.c, 0.8 * (1 - u)); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(fx, fy, s * (0.3 + u * 1.1), 0, PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(140,245,255,' + (0.7 * (1 - u)).toFixed(2) + ')'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(fx, fy, s * (0.2 + u * 0.7), 0, PI * 2); ctx.stroke();
      return;
    }
    var x = X(e.y), y = Y(e.x), r = s * 0.3, ech = 1 + e.h * 0.35, alpha = 1, rot = 0;
    if (e.g === 'chute') { ech = Math.max(0.1, 1 - e.f * 0.85); alpha = 1 - e.f * 0.6; rot = e.f * 4; }
    if (e.g === 'retour') { alpha = e.f; ech = 0.6 + e.f * 0.4; }
    var hesite = e.g === 'doute' ? Math.sin(t * 9) * 0.18 : 0;
    ctx.save(); ctx.globalAlpha = alpha;
    if (e.g !== 'chute') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(x + s * 0.06 + e.h * s * 0.2, y + s * 0.08 + e.h * s * 0.25, r, r * 0.8, 0, 0, PI * 2); ctx.fill();
      halo(ctx, x, y, r * 2.2, rgb(m.c), 0.3);
      if (m.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.6 + Math.sin(t * 5) * 1.5, 0, PI * 2); ctx.stroke(); }
      else { ctx.strokeStyle = css(m.c, 0.85); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, PI * 2); ctx.stroke(); }
    }
    if (e.g === 'arrive' || (e.g === 'attend' && m.rang !== undefined && e.y > sc.P.L)) {
      halo(ctx, x, y, r * 3, '255,215,110', 0.35 + 0.15 * Math.sin(t * 4));
    }
    ctx.translate(x, y - e.h * s * 0.15); ctx.rotate(rot + hesite); ctx.scale(ech, ech);
    // Vu du dessus : la perche en travers (bouts lumineux), le corps à la couleur, la tête et le chapeau.
    ctx.strokeStyle = '#d8c79a'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -r * 2.1); ctx.lineTo(0, r * 2.1); ctx.stroke();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath(); ctx.arc(0, -r * 2.1, s * 0.07, 0, PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, r * 2.1, s * 0.07, 0, PI * 2); ctx.fill();
    ctx.fillStyle = css(m.c); ctx.beginPath(); ctx.ellipse(-r * 0.15, 0, r * 0.75, r * 0.95, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b994'; ctx.beginPath(); ctx.arc(r * 0.15, 0, r * 0.5, 0, PI * 2); ctx.fill();
    ctx.fillStyle = css(m.c); ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.4, 0, PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(r * 0.18, -r * 0.14, r * 0.12, 0, PI * 2); ctx.fill();
    ctx.restore();
  }

  var PRETES = {};
  function lecon(n) {
    if (PRETES[n]) return PRETES[n];
    var l = PAR_NIVEAU[n] || 'base';
    var sc = typeof l === 'string' ? JSON.parse(JSON.stringify(LECONS[l])) : JSON.parse(JSON.stringify(l));
    return (PRETES[n] = preparer(sc));
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = lecon(n), ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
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
