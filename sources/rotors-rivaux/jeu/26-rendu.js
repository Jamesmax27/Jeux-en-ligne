/*
 * 26-rendu : une image de la partie. Lit l'état de la simulation (etat, et le tick précédent prec pour
 * glisser en douceur entre deux ticks), et dessine le fond, l'arène, les dangers, les objectifs, les
 * hélicos, les tirs et les effets. Sert à la partie, au fond animé des menus et aux images du jeu.
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D, O = RR.O, OB = RR.objets;
  var F = D.F;

  function px(v) { return v / F; }
  // Position affichée d'un hélico : entre le tick précédent et le tick courant, sauf saut (réapparition,
  // nouvelle manche, instantané).
  function posHelico(etat, prec, alpha, c) {
    var h = etat.h[c], x = px(h.x), y = px(h.y);
    if (!prec || prec.m !== etat.m || prec.ph !== etat.ph && etat.ph === D.PH_INTRO || !prec.h || !prec.h[c]) return [x, y];
    var p = prec.h[c];
    if (p.mt || h.mt) return [x, y];
    var x0 = px(p.x), y0 = px(p.y);
    if (Math.abs(x - x0) > 120 || Math.abs(y - y0) > 120) return [x, y];
    return [x0 + (x - x0) * alpha, y0 + (y - y0) * alpha];
  }
  // Inclinaison d'après la vitesse (tick interpolé).
  function inclinaison(etat, prec, alpha, c) {
    var h = etat.h[c], vx = h.vx;
    if (prec && prec.h && prec.h[c]) vx = prec.h[c].vx + (h.vx - prec.h[c].vx) * alpha;
    var v = vx / (13 * F);
    return Math.max(-1, Math.min(1, v)) * 0.32;
  }

  // Projectiles du tick précédent, par numéro (interpolation).
  var cacheP = { k: -1, m: null };
  function precParNumero(prec, k) {
    if (cacheP.k === k && cacheP.prec === prec) return cacheP.m;
    var m = {};
    if (prec && prec.p) for (var i = 0; i < prec.p.length; i++) m[prec.p[i].i] = prec.p[i];
    cacheP = { k: k, prec: prec, m: m };
    return m;
  }

  // v : { etat, prec, alpha, camp (−1 : spectateur), cam: { x, y, z }, t (s), flash: { c (helico) : 0..1 } }
  function scene(g, vw, vh, v) {
    var e = v.etat, ia = e.ar[e.m], ar = RR.arene.batir(ia), A = ar.A, cam = v.cam, z = cam.z, t = v.t, alpha = v.alpha;
    var x0 = cam.x - vw / 2 / z, y0 = cam.y - vh / 2 / z, x1 = cam.x + vw / 2 / z, y1 = cam.y + vh / 2 / z;
    var dx = cam.x + (v.secousse ? v.secousse[0] : 0), dy = cam.y + (v.secousse ? v.secousse[1] : 0);
    g.save();
    RR.arene.fond(g, ar.env, dx, dy, vw, vh, z, t, A);
    g.translate(vw / 2, vh / 2); g.scale(z, z); g.translate(-dx, -dy);
    RR.arene.bordure(g, ar, x0 - 40, y0 - 40, x1 + 40, y1 + 40);
    var z_ = e.z, i;
    // Courants chauds (derrière la roche)
    for (i = 0; i < A.courants.length; i++) {
      var cr = A.courants[i];
      if (cr[1] < x0 || cr[0] > x1) continue;
      OB.courant(g, cr[0], cr[1], Math.max(0, y0), Math.min(A.H, y1), t);
    }
    // Arène (seulement la partie visible)
    var sx = Math.max(0, Math.floor(x0)), sy = Math.max(0, Math.floor(y0)), ex = Math.min(A.W, Math.ceil(x1)), ey = Math.min(A.H, Math.ceil(y1));
    if (ex > sx && ey > sy) g.drawImage(ar.cv, sx, sy, ex - sx, ey - sy, sx, sy, ex - sx, ey - sy);
    // Geysers, stalactites
    if (z_) {
      for (i = 0; i < A.events.length; i++) {
        var ev = A.events[i], ge = z_.ge[i];
        if (ev[0] < x0 - 60 || ev[0] > x1 + 60) continue;
        OB.geyser(g, ev[0], ev[1], ge ? ge.ph : 0, t, ge && ge.ph === 2 ? 1 - ge.t / 50 : 0);
      }
      for (i = 0; i < A.stal.length; i++) {
        var st = A.stal[i], s = z_.st[i];
        if (!s || st[0] < x0 - 30 || st[0] > x1 + 30) continue;
        var haut = st[1] - 4;
        if (s.e === 0) OB.stalactite(g, st[0], haut, px(s.y), s.t > 0, t);
        else if (s.e === 1) { var yp = px(s.y); if (v.prec && v.prec.z && v.prec.z.st[i] && v.prec.z.st[i].e === 1) yp = px(v.prec.z.st[i].y) + (px(s.y) - px(v.prec.z.st[i].y)) * alpha; OB.stalactite(g, st[0], yp - 44, yp, false, t); }
        else OB.stalactite(g, st[0], haut, haut + 4 + 40 * (1 - s.t / 300), false, t);
      }
    }
    // Objectifs des missions
    var ob = e.ob;
    if (ob && ob.t === D.OB_ANNEAUX) {
      if (ob.i + 1 < ob.l.length) OB.anneau(g, ob.l[ob.i + 1][0], ob.l[ob.i + 1][1], t, false);
      if (ob.i < ob.l.length) OB.anneau(g, ob.l[ob.i][0], ob.l[ob.i][1], t, true);
    } else if (ob && ob.t === D.OB_BALLONS) {
      for (i = 0; i < ob.l.length; i++) OB.ballon(g, ob.l[i][0], ob.l[i][1], i + ob.n * 7, t);
    }
    // Caisses, mines
    for (i = 0; i < e.cx.length; i++) {
      var pc = A.caisses[e.cx[i].s];
      if (pc) OB.caisse(g, pc[0], pc[1], e.cx[i].b, t, v.apparition ? v.apparition(e.cx[i].s) : 1);
    }
    for (i = 0; i < e.mn.length; i++) {
      var mn = e.mn[i];
      OB.mine(g, px(mn.x), px(mn.y), RR.couleur(mn.c, RR.sorte(e, mn.c)), !mn.a, t);
    }
    // Roquettes (sous les hélicos), hélicos, balles
    var pp = precParNumero(v.prec, e.k);
    var posProj = function (p) {
      var q = pp[p.i], x = px(p.x), y = px(p.y);
      if (q) { x = px(q.x) + (x - px(q.x)) * alpha; y = px(q.y) + (y - px(q.y)) * alpha; }
      return [x, y];
    };
    for (i = 0; i < e.p.length; i++) if (e.p[i].t === D.P_ROQUETTE) { var r = posProj(e.p[i]); OB.roquette(g, r[0], r[1], e.p[i].vx, e.p[i].vy, t); }
    var positions = [];
    for (var c = 0; c < e.n; c++) {
      var h = e.h[c];
      positions.push(null);
      if (!h.ok || h.mt) continue;
      var pos = posHelico(e, v.prec, alpha, c);
      positions[c] = pos;
      if (pos[0] < x0 - 80 || pos[0] > x1 + 80 || pos[1] < y0 - 80 || pos[1] > y1 + 80) continue;
      var clign = h.inv && Math.floor(t * 12) % 2 === 0;
      OB.helico(g, pos[0], pos[1], {
        co: RR.couleur(c, RR.sorte(e, c)), fa: h.fa, incl: inclinaison(e, v.prec, alpha, c), t: t, ph: c * 1.3, chef: h.ta,
        inv: h.inv > 0, sh: h.sh > 0, tu: h.tu > 0, flash: v.flash ? v.flash[c] || 0 : 0, alpha: clign ? 0.55 : 1,
      });
      OB.repere(g, pos[0], pos[1], c === v.camp, h.pv / h.pvm, RR.couleur(c, RR.sorte(e, c)), h.ta);
    }
    for (i = 0; i < e.p.length; i++) if (e.p[i].t !== D.P_ROQUETTE) { var b = posProj(e.p[i]); OB.balle(g, b[0], b[1], e.p[i].vx, e.p[i].vy, RR.couleur(e.p[i].c, RR.sorte(e, e.p[i].c))); }
    RR.effets.dessiner(g, x0, y0, x1, y1);
    // Éclair au premier plan
    if (z_ && z_.el && z_.el.ph) OB.eclair(g, z_.el.x, z_.el.y0, z_.el.y1, z_.el.ph, t, e.tk >> 2);
    g.restore();
    // Rafale : traits de vent sur tout l'écran
    if (z_ && z_.ra && z_.ra.ph) vent(g, vw, vh, z_.ra.s, z_.ra.ph, t);
    return { positions: positions, vue: [x0, y0, x1, y1], A: A, ar: ar };
  }

  function vent(g, vw, vh, sens, ph, t) {
    var n = ph === 2 ? 34 : 12, a = ph === 2 ? 0.45 : 0.22;
    g.save();
    g.strokeStyle = 'rgba(235,240,255,' + a + ')'; g.lineWidth = ph === 2 ? 2.5 : 1.5; g.lineCap = 'round';
    g.beginPath();
    for (var i = 0; i < n; i++) {
      var h1 = ((i * 2654435761) >>> 0) / 4294967296, h2 = ((i * 2246822519 + 5) >>> 0) / 4294967296;
      var l = 40 + h2 * 90, x = ((h1 * (vw + 200) + sens * t * (ph === 2 ? 900 : 300)) % (vw + 200) + vw + 200) % (vw + 200) - 100, y = h2 * vh;
      g.moveTo(x, y); g.quadraticCurveTo(x - sens * l / 2, y - 6, x - sens * l, y);
    }
    g.stroke();
    g.restore();
  }

  RR.rendu = { scene: scene, posHelico: posHelico };
})();
