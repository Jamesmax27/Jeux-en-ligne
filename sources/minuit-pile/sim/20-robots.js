
  /* Minuit Pile — simulation, partie 3 : les robots.
     À chaque tick, un robot prévoit les prochains passages d'aiguille sur sa place en faisant tourner les
     anneaux en avance (les forts suivent le programme annoncé : changement de sens, aiguille nouvelle, paliers,
     minuit ; les faibles croient que l'horloge garde sa vitesse du moment), puis il saute (aiguille basse) ou
     se baisse (aiguille haute) au moment qu'il vise, avec un écart tiré pour chaque aiguille, et parfois un
     oubli. Les forts prévoient aussi l'aiguille d'après (une seule baisse pour deux hautes rapprochées, ou un
     premier saut assez tôt pour être prêt au second). Entre deux aiguilles, il se tient au milieu de son anneau,
     loin des autres, en contournant le moyeu ; quand le coup d'épaule est permis, il va bousculer l'adversaire
     qu'une aiguille va atteindre bientôt (les faibles chargent au jugé). Sa mémoire (e.rk, e.rx, e.ry, e.rc,
     e.qc, e.qs, e.qe, e.qo) est dans l'état : tous les appareils le font jouer pareil. */

  // --- Prévision des passages ---------------------------------------------------------------------
  // Les anneaux tournés en avance d'après le programme, une fois par tick pour tous les robots : TRAJ.a[r][h]
  // est l'angle de l'anneau r après h ticks (h = 0 : maintenant).
  var HMAX = 44;
  var RP = { aA: [0, 0], aV: [0, 0], aW: [0, 0], aS: [1, 1], aC: [1, 1], mn: -1 };
  var TRAJ = { e: null, k: -1, man: -1, t0: -1, a: [[], []] };
  function trajectoire(e, k) {
    if (TRAJ.e === e && TRAJ.k === k && TRAJ.man === e.man && TRAJ.t0 === e.t0) return;
    TRAJ.e = e; TRAJ.k = k; TRAJ.man = e.man; TRAJ.t0 = e.t0;
    var R = RP, r, h, relk = k - e.t0;
    for (r = 0; r < 2; r++) { R.aA[r] = e.aA[r]; R.aV[r] = e.aV[r]; R.aW[r] = e.aW[r]; R.aS[r] = e.aS[r]; R.aC[r] = e.aC[r]; TRAJ.a[r][0] = R.aA[r]; }
    R.mn = e.mn;
    for (h = 0; h < HMAX; h++) {
      appliquer(R, e, relk + h, false);
      for (r = 0; r < e.nr; r++) tournerAnneau(R, r);
      TRAJ.a[0][h + 1] = R.aA[0]; TRAJ.a[1][h + 1] = R.aA[1];
    }
  }
  // Angle du point (x, y), en unités de TOUR, à la manière de vecteur() (recherche par moitiés dans son quart).
  function angleDe(x, y) {
    var q = y >= 0 && x > 0 ? 0 : x <= 0 && y > 0 ? 1 : y <= 0 && x < 0 ? 2 : 3;
    var lo = q * (TOUR >> 2), pas = TOUR >> 3;
    while (pas) { vecteur(lo + pas); if (VX * y - VY * x > 0) lo += pas; pas >>= 1; }
    return lo;
  }
  // Écart signé de l'aiguille d'angle t au point d'angle p (−TOUR/2 à TOUR/2).
  function ecart(t, p) { var d = (t - p) & (TOUR - 1); return d >= TOUR >> 1 ? d - TOUR : d; }

  // Prochains passages d'aiguille sur le point (x, y), immobile, à partir du tick k (celui qui va se jouer),
  // sur H ticks au plus (HMAX au plus), « max » au plus. informe : il suit le programme ; sinon il fait tourner
  // les anneaux à leur vitesse du moment, avec les seules aiguilles déjà là. Résultat dans PREV (aucun objet
  // créé).
  var PREV = { n: 0, t: [0, 0, 0, 0, 0], s: [0, 0, 0, 0, 0] };
  function prevoir(e, x, y, k, H, informe, max) {
    var h, b;
    PREV.n = 0;
    if (e.ph !== 1) return PREV;
    if (H > HMAX) H = HMAX;
    if (informe) trajectoire(e, k);
    var ann = anneauDe(e, x, y), relk = k - e.t0, p = angleDe(x, y), A = TRAJ.a[ann];
    var a0 = e.aA[ann], v = e.aV[ann], d0, d1;
    for (h = 0; h < H && PREV.n < max; h++) {
      var t0 = informe ? A[h] : (a0 + v * h) & (TOUR - 1), t1 = informe ? A[h + 1] : (a0 + v * (h + 1)) & (TOUR - 1);
      for (b = 0; b < e.ng && PREV.n < max; b++) {
        if (e.gR[b] !== ann || !presente(e, b, informe ? relk + h - 1 : relk - 1)) continue;
        d0 = ecart(t0 + e.gA[b], p); d1 = ecart(t1 + e.gA[b], p);
        if ((d0 > 0) === (d1 > 0) || abs(d1 - d0) >= TOUR >> 1) continue;
        PREV.t[PREV.n] = k + h; PREV.s[PREV.n] = e.gT[b]; PREV.n++;
      }
    }
    return PREV;
  }
  // Prochain passage (prévision complète) sur le personnage b, gardé le temps du tick (les robots d'un même
  // tick le demandent plusieurs fois ; la copie d'un état ou un autre tick le recalcule).
  var CACHE = { e: null, k: -1, man: -1, t: [-2, -2, -2, -2, -2, -2, -2, -2] };
  function prochainPassage(e, b, k) {
    if (CACHE.e !== e || CACHE.k !== k || CACHE.man !== e.man) {
      CACHE.e = e; CACHE.k = k; CACHE.man = e.man;
      for (var i = 0; i < CAMPS; i++) CACHE.t[i] = -2;
    }
    if (CACHE.t[b] === -2) { var p = prevoir(e, e.px[b], e.py[b], k, 44, true, 1); CACHE.t[b] = p.n ? p.t[0] : -1; }
    return CACHE.t[b];
  }

  // Tick où lancer le geste pour les passages prévus (PREV, ceux que le geste en cours couvre déjà sont
  // marqués dans PLAN.saute). Les passages se regroupent : deux de la même sorte à 9 ticks au plus partagent
  // un geste. Chaque geste doit commencer entre 10 et 1 tick avant ses passages, et le suivant 16 ticks au
  // moins après lui (geste et reprise). Les forts (deux) font le plan à rebours sur les quatre prochains
  // passages : le premier geste part au plus tard au tick qui laisse partir les suivants à temps (s'ils ne le
  // peuvent pas tous, il garde les premiers) ; les faibles ne regardent que le prochain. Résultat : PLAN.ks
  // (−1 : rien à prévoir), PLAN.t (premier passage visé), PLAN.s (sa sorte), PLAN.fin (dernier tick permis).
  var PLAN = { ks: -1, t: -1, s: 0, fin: -1, saute: [0, 0, 0, 0, 0, 0], lo: [0, 0, 0, 0, 0, 0], hi: [0, 0, 0, 0, 0, 0] };
  var ECART_GESTES = GESTE + RECHARGE;
  function planifier(p, F) {
    var n = 0, i, lo = PLAN.lo, hi = PLAN.hi, s0 = -1;
    PLAN.ks = -1; PLAN.t = -1;
    for (i = 0; i < p.n; i++) {
      if (PLAN.saute[i]) continue;
      var c = p.t[i];
      if (PLAN.t < 0) { PLAN.t = c; PLAN.s = p.s[i]; }
      if (n && s0 === p.s[i] && Math.max(lo[n - 1], c - PROTEGE_A) <= hi[n - 1]) { lo[n - 1] = Math.max(lo[n - 1], c - PROTEGE_A); continue; }
      if (n && !F.deux) break;
      lo[n] = c - PROTEGE_A; hi[n] = c - PROTEGE_DE; s0 = p.s[i]; n++;
    }
    if (!n) return PLAN;
    // À rebours : dernier départ possible de chaque geste ; si la chaîne ne tient pas, on lâche la fin.
    var m = n, L = 0;
    while (m > 1) {
      L = hi[m - 1];
      for (i = m - 2; i >= 0; i--) { L = Math.min(hi[i], L - ECART_GESTES); if (L < lo[i]) break; }
      if (i < 0) break;
      m--;
    }
    if (m === 1) L = hi[0];
    PLAN.fin = hi[0];
    PLAN.ks = Math.max(lo[0], Math.min(PLAN.t - F.pile, L));
    return PLAN;
  }

  // --- Déplacements ----------------------------------------------------------------------------------
  // Direction (× 100) vers le point (tx, ty), ralentie tout près.
  function diriger(e, c, tx, ty) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 160) return [0, 0];
    var mag = d >= 700 ? 100 : Math.max(35, Math.trunc(d * 100 / 700));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }
  // Le chemin droit de (x, y) à (tx, ty) frôle-t-il le moyeu ? Alors une étape à côté, d'un huitième de tour
  // vers le but, assez loin du moyeu.
  function contourner(e, x, y, tx, ty) {
    var dx = tx - x, dy = ty - y, l2 = dx * dx + dy * dy;
    if (!l2) return null;
    var t = -(x * dx + y * dy);
    if (t <= 0) return null;
    if (t >= l2) return null;
    var qx = x + Math.trunc(dx * t / l2), qy = y + Math.trunc(dy * t / l2), m = MOYEU + PR + 300;
    if (qx * qx + qy * qy >= m * m) return null;
    var s = x * ty - y * tx >= 0 ? 8 : -8, co = TR.cosinus(s), si = TR.sinus(s);
    var wx = Math.trunc((x * co - y * si) / 1024), wy = Math.trunc((x * si + y * co) / 1024);
    var r = TR.racineEntiere(wx * wx + wy * wy) || 1, R = Math.max(r, MOYEU + PR + 1100);
    return [Math.trunc(wx * R / r), Math.trunc(wy * R / r)];
  }

  function penser(e, c, F, alea, k) {
    var x = e.px[c], y = e.py[c], r = TR.racineEntiere(x * x + y * y) || 1, cible = -1, tx, ty, b;
    // Chasse, de temps en temps : un adversaire à bousculer (pas avant le niveau du coup d'épaule).
    if ((e.fl & F_CHARGE) && alea(100) < F.chasse) {
      var mieux = 6500 * 6500;
      for (b = 0; b < e.nc; b++) {
        if (!debout(e, b) || e.eq[b] === e.eq[c] || enCulbute(e, b, k)) continue;
        var ex = e.px[b] - x, ey = e.py[b] - y, d2 = ex * ex + ey * ey;
        if (d2 >= mieux) continue;
        if (F.malin) { var tb = prochainPassage(e, b, k); if (tb < 0 || tb - k < 6 || tb - k > 40) continue; }
        mieux = d2; cible = b;
      }
    }
    if (cible >= 0) { tx = e.px[cible] + e.vx[cible] * 3; ty = e.py[cible] + e.vy[cible] * 3; }
    else {
      // Sa place : au milieu de son anneau, loin des autres, en flânant un peu.
      // Deux anneaux : les malins vont dans celui qui tourne le moins vite.
      var ann = anneauDe(e, x, y);
      if (F.malin && e.nr > 1) ann = e.aW[0] * 100 < e.aW[1] * 92 ? 0 : e.aW[1] * 100 < e.aW[0] * 92 ? 1 : ann;
      var lo = (ann ? e.RM : MOYEU) + PR + 500, hi = (e.nr > 1 && !ann ? e.RM : e.RD) - PR - 500;
      if (hi < lo) hi = lo;
      var mid = (lo + hi) >> 1, fx = Math.trunc(x * (mid - r) / r), fy = Math.trunc(y * (mid - r) / r);
      for (b = 0; b < e.nc; b++) {
        if (b === c || !debout(e, b)) continue;
        var ax = x - e.px[b], ay = y - e.py[b], d = TR.racineEntiere(ax * ax + ay * ay) || 1;
        // Les forts se tiennent plus loin des adversaires prêts à charger.
        var loin = F.esquive > 1 && e.eq[b] !== e.eq[c] && (e.fl & F_CHARGE) && k >= e.cr[b] ? 5000 : 3600;
        if (d >= loin) continue;
        var w = e.eq[b] === e.eq[c] ? 1 : loin > 3600 ? 3 : 2;
        fx += Math.trunc(ax * (loin - d) * w / d); fy += Math.trunc(ay * (loin - d) * w / d);
      }
      fx += alea(1601) - 800; fy += alea(1601) - 800;
      tx = x + fx; ty = y + fy;
    }
    // Le but reste sur le sol libre.
    var rt = TR.racineEntiere(tx * tx + ty * ty) || 1, rmin = MOYEU + PR + 300, rmax = e.RD - PR - 300;
    if (rt < rmin) { tx = Math.trunc(tx * rmin / rt); ty = Math.trunc(ty * rmin / rt); if (!tx && !ty) tx = rmin; }
    else if (rt > rmax) { tx = Math.trunc(tx * rmax / rt); ty = Math.trunc(ty * rmax / rt); }
    var w2 = contourner(e, x, y, tx, ty);
    if (w2) { tx = w2[0]; ty = w2[1]; }
    e.rx[c] = tx; e.ry[c] = ty; e.rc[c] = cible;
  }

  // Une charge lancée arrive sur c ? Pas de côté (× 100), ou null.
  function esquive(e, c, k) {
    for (var b = 0; b < e.nc; b++) {
      if (!debout(e, b) || e.eq[b] === e.eq[c] || !enCharge(e, b, k)) continue;
      var dx = e.px[c] - e.px[b], dy = e.py[c] - e.py[b];
      if (dx * dx + dy * dy > 2800 * 2800) continue;
      var v2 = e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b];
      if (!v2 || dx * e.vx[b] + dy * e.vy[b] <= 0) continue;
      var v = TR.racineEntiere(v2), cote = Math.trunc((dx * e.vy[b] - dy * e.vx[b]) / v);
      if (abs(cote) > 2 * PR + TOUCHE + 120) continue;
      // Du côté où il est déjà, ou vers le milieu de son anneau s'il est pile en face.
      var px = Math.trunc(-e.vy[b] * 100 / v), py = Math.trunc(e.vx[b] * 100 / v);
      if (cote < 0 || (cote === 0 && px * e.px[c] + py * e.py[c] > 0)) { px = -px; py = -py; }
      return [px, py];
    }
    return null;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || !debout(e, c)) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3], i;
    // 1. Les aiguilles : les prochains passages que le geste en cours ne couvre pas.
    var p = prevoir(e, e.px[c], e.py[c], k, HMAX, F.prevoit, 5), t1 = -1, t2 = -1;
    for (i = 0; i < p.n; i++) {
      PLAN.saute[i] = protege(e, c, p.t[i], p.s[i]) ? 1 : 0;
      if (!PLAN.saute[i]) { if (t1 < 0) t1 = p.t[i]; else if (t2 < 0) t2 = p.t[i]; }
    }
    var gesteFait = false, pl = planifier(p, F), s1 = pl.s;
    if (t1 < 0) e.qc[c] = -1;
    else {
      if (e.qc[c] < 0 || abs(t1 - e.qc[c]) > 3 || e.qs[c] !== s1) {
        // Une nouvelle aiguille arrive : écart et oubli tirés pour elle. Comme un joueur, il se trompe plus
        // quand les aiguilles se suivent de près, et plus encore quand il faut passer du saut à la baisse.
        var ecartT = e.qc[c] < 0 ? 99 : t1 - e.qc[c], o = F.oubli * (ecartT >= 50 ? 1 : ecartT >= 36 ? 2 : ecartT >= 24 ? 4 : ecartT >= 18 ? 8 : 12);
        if (e.qc[c] >= 0 && e.qs[c] !== s1) o = o * 3 >> 1;
        e.qs[c] = s1; var er = F.err ? F.err + (ecartT < 20 ? 1 : 0) : 0;
        e.qe[c] = er ? alea(2 * er + 1) - er : 0; e.qo[c] = alea(8000) < o ? 1 : 0;
      }
      e.qc[c] = t1;
      var ks = pl.ks + e.qe[c];
      if (!e.qo[c] && k >= ks && k <= pl.fin && peutGeste(e, c, k)) { ordres.push([s1 ? 3 : 2]); gesteFait = true; }
    }
    // 2. Où aller.
    if (enCulbute(e, c, k) || enCharge(e, c, k)) return ordres;
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var j = diriger(e, c, e.rx[c], e.ry[c]), charge = false;
    // Une aiguille approche : il ne fait plus que des pas vers le moyeu ou vers le bord (le long de
    // l'aiguille, jamais à travers), pour ne pas changer l'instant où elle passe.
    if (t1 >= 0 && t1 - k <= 24 || t2 >= 0 && t2 - k <= 24 || e.gk[c]) {
      var px = e.px[c], py = e.py[c], rr = TR.racineEntiere(px * px + py * py) || 1, dot = Math.trunc((j[0] * px + j[1] * py) / rr);
      j = [Math.trunc(dot * px / rr), Math.trunc(dot * py / rr)];
    }
    // Deux anneaux : ne passer de l'un à l'autre que si aucune aiguille de l'autre n'arrive.
    if (e.nr > 1 && (j[0] || j[1])) {
      var nx = e.px[c] + Math.trunc(j[0] * VMAX * 6 / 100), ny = e.py[c] + Math.trunc(j[1] * VMAX * 6 / 100);
      if (anneauDe(e, nx, ny) !== anneauDe(e, e.px[c], e.py[c]) && prevoir(e, nx, ny, k, 30, 1, 1).n) j = [0, 0];
    }
    if (F.esquive && (e.fl & F_CHARGE)) { var s = esquive(e, c, k); if (s) j = s; }
    // 3. Coup d'épaule.
    var b = e.rc[c];
    if (!gesteFait && b >= 0 && debout(e, b) && !enCulbute(e, b, k) && peutCharger(e, c, k)) {
      var dx = e.px[b] + e.vx[b] * 2 - e.px[c], dy = e.py[b] + e.vy[b] * 2 - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
      if (d < 2600) {
        var ok;
        if (F.malin) {
          var tb = prochainPassage(e, b, k), voyage = Math.max(1, Math.trunc((d - 2 * PR - TOUCHE) / CHARGE_VIT) + 1);
          ok = tb >= 0 && tb - k >= voyage + 1 && tb - k <= voyage + CULBUTE - 4 && (t1 < 0 || t1 - k > CHARGE_DUREE + 4) && alea(100) < F.ose;
        } else ok = alea(100) < F.ose;
        if (ok) { j = [Math.trunc(dx * 100 / d), Math.trunc(dy * 100 / d)]; charge = true; }
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (charge && !j[0] && !j[1]) charge = false;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (charge) ordres.push([5]);
    return ordres;
  }
