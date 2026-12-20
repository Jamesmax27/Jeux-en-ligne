  /* Grand Prix des Lucioles — simulation, partie 3 : les robots.
     Une trajectoire de course par circuit (et par masque d'obstacles) est calculée une fois, hors de l'état :
     la piste est coupée en échantillons d'un mètre et en 9 voies ; on cherche, de la ligne d'arrivée vers
     l'arrière, le chemin le plus court qui passe d'une voie à sa voisine au plus par mètre, évite les
     cailloux, fuit brindilles et flaques et vise les dalles turbo. Le robot regarde quelques mètres devant lui
     sur ce chemin (depuis la voie où il est) et tient la direction de ce point ; un robot faible tient
     seulement les 8 directions de la croix, réfléchit moins souvent et s'écarte davantage de la trajectoire.
     Il s'écarte des gouttes de rosée qui vont tomber quand il passera (s'il les voit venir), double un bolide
     plus lent juste devant lui (s'il sait doubler) et, s'il n'avance plus, contourne le caillou qui le bloque (ou revient vers le milieu). */

  var NV = 9, VOIE = 600, PAS_S = 1000, INF = 1e12;
  var DIR8 = [[100, 0], [71, 71], [0, 100], [-71, 71], [-100, 0], [-71, -71], [0, -100], [71, -71]];
  function voieD(k) { return (k - 4) * VOIE; }

  function ligneDe(P) {
    if (P.lg) return P.lg;
    var ns = Math.max(16, Math.trunc(P.L / PAS_S)), i, k, kk, j;
    var cx = [], cy = [], nx = [], ny = [], ss = [], wx = [], wy = [], w = [];
    for (i = 0; i < ns; i++) {
      var s = Math.trunc(i * P.L / ns), q = pointPiste(P, s, 0), g = q.g;
      ss.push(s); cx.push(q.x); cy.push(q.y); nx.push(-P.TY[g]); ny.push(P.TX[g]);
    }
    for (i = 0; i < ns; i++) {
      for (k = 0; k < NV; k++) {
        var dk = voieD(k), x = cx[i] + Math.trunc(nx[i] * dk / 1024), y = cy[i] + Math.trunc(ny[i] * dk / 1024), cout = 0, o, ds;
        wx.push(x); wy.push(y);
        for (j = 0; j < P.cailloux.length; j++) {
          o = P.cailloux[j]; var R = o.r + RV + 450, dx = x - o.x, dy = y - o.y;
          if (dx * dx + dy * dy < R * R) cout = INF;
        }
        for (j = 0; j < P.turbos.length; j++) { o = P.turbos[j]; ds = ecartS(P, ss[i], o.s); if (abs(ds) < 900 && abs(dk - o.d) < 700) cout -= 1800; }
        for (j = 0; j < P.brindilles.length; j++) {
          o = P.brindilles[j]; ds = ecartS(P, ss[i], o.s);
          if (abs(ds) < 350 + RV && dk > o.d0 - RV && dk < o.d1 + RV) cout += 3000;
        }
        for (j = 0; j < P.flaques.length; j++) {
          o = P.flaques[j]; ds = ecartS(P, ss[i], o.s);
          if (abs(ds) < o.ls + RV && dansFlaque({ ls: o.ls + RV, ld: o.ld + RV }, ds, dk - o.d)) cout += 2500;
        }
        for (j = 0; j < P.gouttes.length; j++) {
          o = P.gouttes[j]; var Rg = GOUTTE_R + RV, gx = x - o.x, gy = y - o.y;
          if (gx * gx + gy * gy < Rg * Rg) cout += 500;
        }
        w.push(cout >= INF ? INF : cout);
      }
    }
    // De la ligne vers l'arrière : J (reste du chemin), suiv (voie suivante).
    var J = new Array((ns + 1) * NV), suiv = new Array(ns * NV);
    for (k = 0; k < NV; k++) J[ns * NV + k] = 0;
    for (i = ns - 1; i >= 0; i--) {
      var i1 = (i + 1) % ns;
      for (k = 0; k < NV; k++) {
        var best = INF * 4, bk = k;
        for (var o2 = 0; o2 < 3; o2++) {
          kk = k + (o2 === 0 ? 0 : o2 === 1 ? (k < 4 ? 1 : -1) : (k < 4 ? -1 : 1));
          if (kk < 0 || kk >= NV) continue;
          var a = i * NV + k, b = i1 * NV + kk, dx2 = wx[b] - wx[a], dy2 = wy[b] - wy[a];
          var v = TR.racineEntiere(dx2 * dx2 + dy2 * dy2) + w[b] + J[(i + 1) * NV + kk];
          if (v < best) { best = v; bk = kk; }
        }
        J[i * NV + k] = best; suiv[i * NV + k] = bk;
      }
    }
    P.lg = { ns: ns, ss: ss, cx: cx, cy: cy, nx: nx, ny: ny, suiv: suiv, w: w };
    return P.lg;
  }

  // Voie la plus proche de l'écart d.
  function voieDe(d) { return borne(4 + Math.trunc((d + (d >= 0 ? VOIE >> 1 : -(VOIE >> 1))) / VOIE), 0, NV - 1); }
  // Angle vers le point visé : regard échantillons devant, sur la trajectoire suivie depuis la voie du bolide,
  // décalé de dec ; dAbs (si non nul) impose l'écart visé. Un écart (dec ou dAbs) qui mènerait sur un caillou
  // d'ici là est oublié (sauf force : pour se dégager, on vise exactement dAbs). Si la ligne droite jusqu'au
  // point visé frôle un caillou (on couperait le virage dessus), on vise plus près, sur la trajectoire.
  var HK = [], HI = [];
  function viser(e, P, lg, c, regard, dec, dAbs, force) {
    var i = mod(Math.trunc(e.ss[c] * lg.ns / P.L), lg.ns), kk = voieDe(e.dl[c]), okD = 1, okA = dAbs !== null ? 1 : 0;
    var kA = okA ? voieDe(dAbs) : 0, h;
    for (h = 0; h < regard; h++) {
      kk = lg.suiv[i * NV + kk]; i = (i + 1) % lg.ns; HK[h] = kk; HI[h] = i;
      if (dec && lg.w[i * NV + voieDe(voieD(kk) + dec)] >= INF) okD = 0;
      if (okA && !force && lg.w[i * NV + kA] >= INF) okA = 0;
    }
    var lim = HL - RV - 250, tx = 0, ty = 0;
    for (h = regard - 1; h >= 0; h--) {
      var d = borne(h < regard - 1 ? voieD(HK[h]) : okA ? dAbs : voieD(kk) + (okD ? dec : 0), -lim, lim);
      i = HI[h]; tx = lg.cx[i] + Math.trunc(lg.nx[i] * d / 1024); ty = lg.cy[i] + Math.trunc(lg.ny[i] * d / 1024);
      if (h === 0 || force || voieLibre(P, e.px[c], e.py[c], tx, ty)) break;
    }
    return angleDe(tx - e.px[c], ty - e.py[c]);
  }
  // La ligne droite de (x0, y0) à (x1, y1) passe-t-elle loin de tous les cailloux (largeur du bolide comprise) ?
  function voieLibre(P, x0, y0, x1, y1) {
    var l = P.cailloux, dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1;
    for (var j = 0; j < l.length; j++) {
      var q = l[j], R = q.r + RV + 120, px = q.x - x0, py = q.y - y0;
      if (abs(px) > 14000 || abs(py) > 14000) continue;
      var t = px * dx + py * dy, ex, ey;
      if (t <= 0) continue;
      if (t >= L2) { ex = q.x - x1; ey = q.y - y1; }
      else { ex = px - Math.trunc(dx * t / L2); ey = py - Math.trunc(dy * t / L2); }
      if (ex * ex + ey * ey < R * R) return false;
    }
    return true;
  }

  // Le robot voit-il venir cette chute de goutte ? (tiré une fois par robot, goutte et chute, sans état)
  function voitGoutte(e, c, i, chute, pct) {
    var h = Math.imul(c + 1, 2654435761) ^ Math.imul(i + 7, 40503) ^ Math.imul(chute + 3, 9973) ^ Math.imul(e.rot + 11, 131) ^ Math.imul(e.man + 5, 7919);
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    return ((h >>> 0) % 100) < pct;
  }

  // Écart imposé (ou null) : s'écarter d'une goutte qui tombera quand il passera dessous, ou doubler. Pour
  // une goutte, REGARD_EV dit jusqu'où viser (la goutte et un mètre de plus) : l'écart est tenu à temps.
  var REGARD_EV = 0;
  function eviter(e, P, c, F, k) {
    REGARD_EV = 0;
    var rel = k - e.t0, v = Math.max(220, Math.trunc(VMAX * allure(e, c) / 100)), i;
    for (i = 0; i < P.gouttes.length; i++) {
      var g = P.gouttes[i], ds = ecartS(P, g.s, e.ss[c]);
      if (ds < -1600 || ds > 10000) continue;
      var eta = Math.trunc(ds / v), t1 = avantGoutte(g, rel), danger = -1;
      for (var t = t1; t < t1 + 2 * g.per; t += g.per) if (t >= eta - 6 && t <= eta + 9 && rel + t >= 20) { danger = t; break; }
      if (danger < 0) continue;
      if (!voitGoutte(e, c, i, Math.trunc((rel + danger + g.ph) / g.per), F.goutte)) continue;
      var cote = g.d >= 0 ? -1 : 1;
      if (abs(g.d) < 300) cote = e.dl[c] >= g.d ? 1 : -1;
      REGARD_EV = Math.max(2, Math.trunc((ds + 1000) / PAS_S));
      return g.d + cote * (GOUTTE_R + RV + 350);
    }
    if (F.double) {
      for (var b = 0; b < e.nc; b++) {
        if (b === c || !enCourse(e, b)) continue;
        var dp = e.pr[b] - e.pr[c], dd = e.dl[b] - e.dl[c];
        if (dp < 600 || dp > 3500 || abs(dd) > 1100) continue;
        var vb = e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b], vc = e.vx[c] * e.vx[c] + e.vy[c] * e.vy[c];
        if (vb * 100 > vc * 92) continue;
        return e.dl[b] + (e.dl[b] > 0 ? -1700 : 1700);
      }
    }
    return null;
  }

  // Coincé : contourner le caillou le plus proche (du côté où il y a la place), sinon revenir vers le milieu.
  // Renvoie l'écart à viser, tout près devant (une diagonale de la croix : on se dégage vraiment).
  function degager(e, P, c) {
    var l = P.cailloux, best = -1, bd = 3500 * 3500, i;
    for (i = 0; i < l.length; i++) {
      var dx = e.px[c] - l[i].x, dy = e.py[c] - l[i].y, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = i; }
    }
    if (best < 0) return e.dl[c] > 0 ? -600 : 600;
    var q = l[best], m = q.r + RV + 650, lim = HL - RV - 250, cote = e.dl[c] >= q.d ? 1 : -1;
    if (abs(q.d + cote * m) > lim) cote = -cote;
    return q.d + cote * m;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || !enCourse(e, c)) return ordres;
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (enCulbute(e, c, k)) { e.rp0[c] = 0; return ordres; }
    if (k < e.rk[c]) return ordres;
    e.rk[c] = k + F.d + alea(2);
    var P = piste(e.ca, e.om), lg = ligneDe(P);
    // Écart à la trajectoire : tiré de nouveau toutes les 1,2 à 2 s.
    if (k >= e.rq[c]) { e.rq[c] = k + 24 + alea(16); e.re[c] = F.err ? alea(2 * F.err + 1) - F.err : 0; }
    // N'avance plus (coincé) : il se remet au milieu de la piste un moment.
    if (!e.rp0[c]) { e.rp0[c] = k; e.rpr[c] = e.pr[c]; }
    if (e.pr[c] > e.rpr[c] + 1500) { e.rpr[c] = e.pr[c]; e.rp0[c] = k; }
    else if (k - e.rp0[c] > 30) { e.rbk[c] = k + 20; e.rbs[c] = degager(e, P, c); e.rp0[c] = k; e.rpr[c] = e.pr[c]; }
    var a;
    if (k < e.rbk[c]) a = viser(e, P, lg, c, 2, 0, e.rbs[c], 1);
    else { var ev = eviter(e, P, c, F, k); a = viser(e, P, lg, c, REGARD_EV ? Math.min(F.regard, REGARD_EV) : F.regard, e.re[c], ev, 0); }
    var jx, jy;
    if (F.huit || (e.niv && c === 0)) { var d8 = DIR8[mod(Math.trunc((a + 256) / 512), 8)]; jx = d8[0]; jy = d8[1]; }
    else { jx = (Math.round(cosF(a) * 20 / 1024) * 5) | 0; jy = (Math.round(sinF(a) * 20 / 1024) * 5) | 0; }
    if (!jx && !jy) jx = 5;
    if (jx !== e.rjx[c] || jy !== e.rjy[c]) { e.rjx[c] = jx; e.rjy[c] = jy; ordres.push([1, jx, jy]); }
    return ordres;
  }
