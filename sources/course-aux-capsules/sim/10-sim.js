  /* Course aux Capsules — simulation, partie 2 : la partie.
     Repère : x de la gauche (−) à la droite (+) du couloir, d le long du couloir depuis la ligne de départ
     (vers l'arrivée), en millièmes de mètre. Pendant pas() et ordre(), le tick en cours de calcul vaut
     e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }
  function signe(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }
  function mod(a, n) { var r = a % n; return r < 0 ? r + n : r; }

  function evenement(e, type, a, b, c) {
    e.ne++;
    e.ev.push([e.ne, tick(e), type, a | 0, b | 0, c | 0]);
  }

  // Force d'un robot (1 à 5), 0 pour un vrai joueur.
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] | 0 : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 3;
  }

  // --- Le parcours, hors de l'état -----------------------------------------------------------------
  // Les pièces d'un parcours ne dépendent que de lui : calculées une fois, elles sont gardées hors de l'état
  // sous son numéro, comme une table (deux parties sur des parcours différents dans la même mémoire du
  // serveur ne se mélangent pas). Elles sont rangées par seaux de SEAU unités le long du couloir : une
  // question sur un point ne regarde que les pièces de son seau.
  var SEAU = 2000, D_MIN = FOND_D - 2000, PISTES = {}, VIDE = [];
  function seauDe(d) { var i = Math.trunc((d - D_MIN) / SEAU); return i < 0 ? 0 : i; }
  // Pièce q du plan ; s = −1 pour sa copie en miroir.
  function piece(q, s) {
    var t = q[0];
    if (t === 'r') return { s: t, x: 0, d: q[1], a: HW, b: q[2] + RAYON_EP, A: q[2], per: q[3], ph: q[4] };
    var p = { s: t, x: q[1] * s, d: q[2], a: q[3], b: q[4] };
    if (t === 'm') p.o = q[5];
    else if (t === 'p') { p.per = q[5]; p.ouv = q[6]; p.ph = q[7]; }
    else if (t === 'e') { p.per = q[5]; p.act = q[6]; p.ph = q[7]; }
    else if (t === 'o') { p.L = q[3]; p.a = q[3]; p.b = q[3]; p.w = q[4] * s; p.a0 = s > 0 ? q[5] : mod(2048 - q[5], 4096); }
    else if (t === 'v') { p.fx = q[5] * s; p.fd = q[6]; p.per = q[7]; p.act = q[8]; p.ph = 0; }
    return p;
  }
  function piste(ca) {
    var P = PISTES[ca];
    if (P) return P;
    var src = PARCOURS[ca], tout = [], sas = [0], i, j;
    for (i = 0; i < src.pieces.length; i++) {
      var q = src.pieces[i];
      if (q[0] === 's') { sas.push(q[1]); continue; }
      tout.push(piece(q, 1));
      if (q[0] !== 'r' && q[1] !== 0) tout.push(piece(q, -1));
    }
    // Le pied de chaque pylône est solide.
    var n = tout.length;
    for (i = 0; i < n; i++) if (tout[i].s === 'o') tout.push({ s: 'm', x: tout[i].x, d: tout[i].d, a: 350, b: 350, o: 'pylone' });
    var ns = seauDe(src.long + BAIE + SEAU) + 1, seaux = [];
    for (i = 0; i < ns; i++) seaux.push([]);
    for (i = 0; i < tout.length; i++) {
      var p = tout[i], a = seauDe(p.d - p.b - PR - 400), b = seauDe(p.d + p.b + PR + 400);
      for (j = a; j <= b && j < ns; j++) seaux[j].push(p);
    }
    P = PISTES[ca] = { ca: ca, long: src.long, fin: src.long + BAIE, pieces: tout, sas: sas, seaux: seaux, champs: [null, null] };
    return P;
  }
  function seau(P, d) { var i = seauDe(d); return i < P.seaux.length ? P.seaux[i] : VIDE; }
  function dans(p, x, d, marge) { return abs(x - p.x) < p.a - marge && abs(d - p.d) < p.b - marge; }

  // Obstacles qui bougent : tout dépend du temps depuis « Partez ! » (rel = tick − e.t0).
  function porteOuverte(p, rel) { return mod(rel + p.ph, p.per) < p.ouv; }
  function plaqueActive(p, rel) { return mod(rel + p.ph, p.per) < p.act; }
  function plaqueAlerte(p, rel) { return mod(rel + p.ph, p.per) >= p.per - AVERT; }
  function ventActif(p, rel) { return mod(rel + p.ph, p.per) < p.act; }
  // Rayon balayant : aller et retour à vitesse constante, de d − A à d + A.
  function rayonD(p, rel) {
    var m = mod(rel + p.ph, p.per), h = p.per >> 1, t = m < h ? m : p.per - m;
    return p.d - p.A + Math.trunc(2 * p.A * t / h);
  }
  // Angle d'un pylône (4 096 par tour) et sa direction (× 1024), entre deux valeurs de la table du moteur.
  function angle(p, rel) { return mod(p.a0 + p.w * rel, 4096); }
  function cosF(a) { var i = a >> 6, f = a & 63, c0 = TR.cosinus(i), c1 = TR.cosinus(i + 1); return c0 + Math.trunc((c1 - c0) * f / 64); }
  function sinF(a) { var i = a >> 6, f = a & 63, c0 = TR.sinus(i), c1 = TR.sinus(i + 1); return c0 + Math.trunc((c1 - c0) * f / 64); }

  // Sous le centre (x, d) : 0 le sol, 1 un trou, 2 le grand vide. Une zone sans gravité empêche de tomber.
  // marge : on tient au bord jusqu'à MARGE_TROU (moins pour les robots, qui gardent leurs distances).
  function videSous(P, x, d, marge) {
    var l = seau(P, d), r = 0;
    if (marge === undefined) marge = MARGE_TROU;
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (p.s === 'g') { if (dans(p, x, d, 0)) return 0; }
      else if ((p.s === 't' || p.s === 'T') && dans(p, x, d, marge)) { if (p.s === 'T') r = 2; else if (!r) r = 1; }
    }
    return r;
  }
  function videPiece(P, x, d, marge) {
    var l = seau(P, d);
    for (var i = 0; i < l.length; i++) if ((l[i].s === 't' || l[i].s === 'T') && dans(l[i], x, d, marge)) return l[i];
    return null;
  }
  function sansGravite(P, x, d) {
    var l = seau(P, d);
    for (var i = 0; i < l.length; i++) if (l[i].s === 'g' && dans(l[i], x, d, 0)) return true;
    return false;
  }
  function surTurbo(P, x, d) {
    var l = seau(P, d);
    for (var i = 0; i < l.length; i++) if (l[i].s === 'u' && dans(l[i], x, d, 0)) return true;
    return false;
  }
  // Plaque allumée sous les pieds (la plaque déborde d'un tiers de rayon : on la touche du pied).
  function plaqueSous(P, x, d, rel) {
    var l = seau(P, d), m = -Math.trunc(PR / 3);
    for (var i = 0; i < l.length; i++) if (l[i].s === 'e' && dans(l[i], x, d, m) && plaqueActive(l[i], rel)) return true;
    return false;
  }
  // Un rayon touche-t-il, au tick rel, le coureur passé de (x0, d0) à (x, d) ? Rayon balayant ou bras de pylône,
  // touché de près ou traversé entre les deux ticks.
  function rayonTouche(P, x0, d0, x, d, rel) {
    var l = seau(P, d), W = RAYON_EP + (PR >> 1);
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (p.s === 'r') {
        var s1 = d - rayonD(p, rel), s0 = d0 - rayonD(p, rel - 1);
        if (abs(s1) < W || (s0 < 0) !== (s1 < 0)) return true;
      } else if (p.s === 'o' && brasTouche(p, x0, d0, x, d, rel, W)) return true;
    }
    return false;
  }
  function brasTouche(p, x0, d0, x, d, rel, W) {
    var a1 = angle(p, rel), c1 = cosF(a1), s1 = sinF(a1), rx = x - p.x, rd = d - p.d;
    var le = Math.trunc((rx * c1 + rd * s1) / 1024), pe = Math.trunc((rd * c1 - rx * s1) / 1024);
    if (abs(le) > p.L + (PR >> 1)) return false;
    if (abs(pe) < W) return true;
    var a0 = angle(p, rel - 1), c0 = cosF(a0), s0 = sinF(a0), qx = x0 - p.x, qd = d0 - p.d;
    var le0 = Math.trunc((qx * c0 + qd * s0) / 1024), pe0 = Math.trunc((qd * c0 - qx * s0) / 1024);
    return (pe0 < 0) !== (pe < 0) && abs(le0) <= p.L;
  }
  // Le cercle (x, d, r) touche-t-il un mur ou une caisse (portes non comptées) ?
  function solideFixe(P, x, d, r) {
    var l = seau(P, d);
    if (x > HW - r || x < -HW + r) return true;
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (p.s !== 'm') continue;
      var dx = x - borne(x, p.x - p.a, p.x + p.a), dd = d - borne(d, p.d - p.b, p.d + p.b);
      if (dx * dx + dd * dd < r * r) return true;
    }
    return false;
  }

  // --- Corps : déplacement, obstacles, charge et culbute ------------------------------------------
  // Pousse le cercle (x, d, r) hors des murs, des caisses et des portes fermées, et dans le couloir. Résultat
  // dans SORTIE : x, d, et la normale du dernier contact (× 1024 ; 0, 0 sans contact).
  var SORTIE = { x: 0, d: 0, nx: 0, nd: 0 };
  function sortir(P, x, d, r, rel) {
    var l = seau(P, d), nx = 0, nd = 0;
    for (var i = 0; i < l.length; i++) {
      var p = l[i];
      if (p.s !== 'm' && !(p.s === 'p' && !porteOuverte(p, rel))) continue;
      var bx = borne(x, p.x - p.a, p.x + p.a), bd = borne(d, p.d - p.b, p.d + p.b), dx = x - bx, dd = d - bd;
      if (!dx && !dd) {
        // Le centre est dans la boîte (une porte qui se ferme sur lui) : on sort par le côté le plus proche.
        var gx = p.a - abs(x - p.x), gd = p.b - abs(d - p.d);
        if (gx < gd) { nx = x >= p.x ? 1024 : -1024; nd = 0; x = p.x + (nx > 0 ? p.a + r : -p.a - r); }
        else { nd = d >= p.d ? 1024 : -1024; nx = 0; d = p.d + (nd > 0 ? p.b + r : -p.b - r); }
        continue;
      }
      var d2 = dx * dx + dd * dd;
      if (d2 >= r * r) continue;
      var q = TR.racineEntiere(d2) || 1;
      nx = Math.trunc(dx * 1024 / q); nd = Math.trunc(dd * 1024 / q);
      x = bx + Math.trunc(dx * r / q) + signe(nx); d = bd + Math.trunc(dd * r / q) + signe(nd);
    }
    var H = HW - r;
    if (x > H) { x = H; nx = -1024; nd = 0; } else if (x < -H) { x = -H; nx = 1024; nd = 0; }
    if (d < FOND_D + r) { d = FOND_D + r; nd = 1024; nx = 0; } else if (d > P.fin - r) { d = P.fin - r; nd = -1024; nx = 0; }
    SORTIE.x = x; SORTIE.d = d; SORTIE.nx = nx; SORTIE.nd = nd;
    return SORTIE;
  }
  // Un coureur contre les murs : il glisse le long, sans rebondir.
  function coller(e, P, c, rel) {
    var s = sortir(P, e.px[c], e.pd[c], PR, rel);
    e.px[c] = s.x; e.pd[c] = s.d;
    if (s.nx || s.nd) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vd[c] * s.nd) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vd[c] -= Math.trunc(vn * s.nd / 1024); }
    }
  }

  function enCharge(e, c, k) { return k < e.ch[c]; }
  function enCulbute(e, c, k) { return k < e.cu[c]; }
  function enLAir(e, c, k) { return k < e.sf[c]; }
  // En jeu : dans la course, ni tombé, ni arrivé.
  function enCourse(e, c) { return !!e.ac[c] && !e.rt[c] && !e.ar[c]; }

  function vitesseMax(e, c, k, g) {
    var v = VMAX, f = forceDe(e, c);
    if (f) v = Math.trunc(v * FORCES[f].v / 100);
    if (k < e.tb[c]) v = Math.trunc(v * TURBO_PCT / 100);
    if (g) v = Math.trunc(v * VITESSE_G / 100);
    if (k >= e.ch[c] && k < e.cs[c]) v = Math.trunc(v * SOUFFLE_PCT / 100);
    return v;
  }

  function bouger(e, P, c, k, rel) {
    var x = e.px[c], d = e.pd[c], air = enLAir(e, c, k), g = sansGravite(P, x, d), i;
    if (e.ar[c] || enCulbute(e, c, k)) {
      var fr = e.ar[c] ? 12 : 13;
      e.vx[c] = Math.trunc(e.vx[c] * fr / 16); e.vd[c] = Math.trunc(e.vd[c] * fr / 16);
    } else if (!air && !enCharge(e, c, k)) {
      var vm = vitesseMax(e, c, k, g), cx = Math.trunc(e.jx[c] * vm / 100), cd = Math.trunc(e.jd[c] * vm / 100), m = g ? INERTIE_G : INERTIE;
      e.vx[c] += Math.trunc((cx - e.vx[c]) * m / 16);
      e.vd[c] += Math.trunc((cd - e.vd[c]) * m / 16);
      if (!e.jx[c] && !e.jd[c] && abs(e.vx[c]) < 6 && abs(e.vd[c]) < 6) { e.vx[c] = 0; e.vd[c] = 0; }
    }
    if (!e.ar[c]) {
      // Ventilateurs en marche : ils poussent (moitié moins en l'air).
      var l = seau(P, d);
      for (i = 0; i < l.length; i++) {
        var p = l[i];
        if (p.s !== 'v' || !dans(p, x, d, 0) || !ventActif(p, rel)) continue;
        e.vx[c] += air ? p.fx >> 1 : p.fx; e.vd[c] += air ? p.fd >> 1 : p.fd;
      }
    }
    e.px[c] += e.vx[c]; e.pd[c] += e.vd[c];
  }

  // Direction voulue (× 100) : celle du doigt, sinon celle où il regarde.
  function directionVoulue(e, c) {
    var tenu = e.jx[c] || e.jd[c], dx = tenu ? e.jx[c] : e.dx[c], dd = tenu ? e.jd[c] : e.dd[c];
    if (!dx && !dd) dd = 100;
    return [dx, dd];
  }
  function lancerCharge(e, c, k) {
    var v = directionVoulue(e, c), l = TR.racineEntiere(v[0] * v[0] + v[1] * v[1]) || 1;
    e.vx[c] = Math.trunc(v[0] * CHARGE_VIT / l); e.vd[c] = Math.trunc(v[1] * CHARGE_VIT / l);
    e.dx[c] = Math.trunc(v[0] * 100 / l); e.dd[c] = Math.trunc(v[1] * 100 / l);
    e.ch[c] = k + CHARGE_DUREE; e.cs[c] = k + CHARGE_DUREE + SOUFFLE; e.cr[c] = k + CHARGE_RECHARGE;
  }
  // Coup d'épaule : b culbute dans le sens de la charge de a (u : direction × 1024). Un raté dans les
  // POUSSEE ticks qui suivent compte pour a.
  function culbuter(e, b, ux, ud, k, a) {
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cs[b] = k; if (e.cr[b] < k + CULBUTE + 10) e.cr[b] = k + CULBUTE + 10;
    e.sf[b] = 0;
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vd[b] = Math.trunc(ud * CULBUTE_VIT / 1024);
    e.pq[b] = a; e.pk[b] = k + POUSSEE;
  }
  function charger(e, c, k) {
    if (e.ph !== 1 || !enCourse(e, c) || enLAir(e, c, k) || k < e.cr[c] || enCulbute(e, c, k) || enCharge(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }
  // Saut : on part dans la direction tenue, à sa vitesse et au moins à SAUT_VIT ; sans direction, on saute sur
  // place. En l'air, on ne se dirige plus.
  function vitesseSaut(vx, vd, jx, jd, g) {
    var l = TR.racineEntiere(jx * jx + jd * jd) || 1, v = TR.racineEntiere(vx * vx + vd * vd), mini = g ? Math.trunc(SAUT_VIT * VITESSE_G / 100) : SAUT_VIT;
    if (v < mini) v = mini;
    return [Math.trunc(jx * v / l), Math.trunc(jd * v / l)];
  }
  function sauter(e, c, k) {
    if (e.ph !== 1 || !enCourse(e, c) || enLAir(e, c, k) || k < e.sr[c] || enCulbute(e, c, k) || enCharge(e, c, k)) return;
    var P = piste(e.ca), g = sansGravite(P, e.px[c], e.pd[c]);
    if (e.jx[c] || e.jd[c]) { var v = vitesseSaut(e.vx[c], e.vd[c], e.jx[c], e.jd[c], g); e.vx[c] = v[0]; e.vd[c] = v[1]; }
    e.sa[c] = k; e.sf[c] = k + (g ? SAUT_G : SAUT); e.sr[c] = e.sf[c] + SAUT_REPOS;
    e.ns[c]++;
    evenement(e, EV_SAUT, c, g ? 1 : 0, 0);
  }

  // a, en pleine charge, touche b.
  var RCIBLE = -1;
  function toucher(e, a, b, k) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vd[a] * e.vd[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), ud = Math.trunc(e.vd[a] * 1024 / l);
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vd[a] = Math.trunc(e.vd[a] / 4);
    if (k < e.pp[b]) {
      // Il vient de repartir du sas : la charge rebondit sur lui.
      e.vx[a] = -Math.trunc(ux * 90 / 1024); e.vd[a] = -Math.trunc(ud * 90 / 1024);
      evenement(e, EV_PROTEGE, a, b, 0);
      return;
    }
    if (enCharge(e, b, k) && RCIBLE === a) {
      // Deux charges de face : les deux culbutent.
      culbuter(e, a, -ux, -ud, k, b); culbuter(e, b, ux, ud, k, a);
      e.nh[a]++; e.nh[b]++;
      evenement(e, EV_DOUBLE, a, b, 0);
      return;
    }
    culbuter(e, b, ux, ud, k, a);
    e.nh[a]++;
    evenement(e, EV_CHOC, a, b, 0);
  }
  // Peut-on bousculer b ? Debout, au sol, dans la course.
  function bousculable(e, b, k) { return enCourse(e, b) && !enLAir(e, b, k) && !enCulbute(e, b, k); }
  // Le coureur le plus proche que la charge de a touche à ce tick (−1 : aucun). Un coéquipier n'arrête pas la charge.
  function cibleTouchee(e, a, k) {
    var cible = -1, mieux = (2 * PR + TOUCHE) * (2 * PR + TOUCHE);
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !bousculable(e, b, k) || e.eq[b] === e.eq[a]) continue;
      var dx = e.px[b] - e.px[a], dd = e.pd[b] - e.pd[a], d2 = dx * dx + dd * dd;
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }
  function chocs(e, k) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un coureur. L'ordre des camps tourne à chaque tick.
    for (var i = 0; i < e.nc; i++) {
      a = (i + k) % e.nc;
      if (!enCourse(e, a) || !enCharge(e, a, k) || enCulbute(e, a, k)) continue;
      var cible = cibleTouchee(e, a, k);
      if (cible < 0) continue;
      RCIBLE = enCharge(e, cible, k) ? cibleTouchee(e, cible, k) : -1;
      toucher(e, a, cible, k);
    }
    RCIBLE = -1;
    // Puis on écarte ceux qui se chevauchent au sol (bousculade molle, sans culbute).
    var R2 = 4 * PR * PR;
    for (a = 0; a < e.nc; a++) {
      if (!enCourse(e, a) || enLAir(e, a, k)) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!enCourse(e, b) || enLAir(e, b, k)) continue;
        var dx = e.px[b] - e.px[a], dd = e.pd[b] - e.pd[a], d2 = dx * dx + dd * dd;
        if (d2 >= R2) continue;
        var d = TR.racineEntiere(d2), nx, nd, rec;
        if (d < 1) { nx = 1024; nd = 0; rec = PR; }
        else { nx = Math.trunc(dx * 1024 / d); nd = Math.trunc(dd * 1024 / d); rec = (2 * PR - d + 1) >> 1; }
        e.px[a] -= Math.trunc(nx * rec / 1024); e.pd[a] -= Math.trunc(nd * rec / 1024);
        e.px[b] += Math.trunc(nx * rec / 1024); e.pd[b] += Math.trunc(nd * rec / 1024);
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vd[b] - e.vd[a]) * nd) / 1024);
        if (rv >= 0) continue;
        var J = Math.trunc(-rv / 2);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vd[a] -= Math.trunc(J * nd / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vd[b] += Math.trunc(J * nd / 1024);
        if (-rv > 120) evenement(e, EV_BOUSCULE, a, b, 0);
      }
    }
  }
  // --- Fin des corps ---

  // --- Ratés, sas et arrivée -----------------------------------------------------------------------
  function rater(e, c, k, sorte) {
    e.rt[c] = k + RATE; e.rs[c] = sorte; e.nr[c]++; e.nrt[c]++;
    e.vx[c] = 0; e.vd[c] = 0; e.ch[c] = 0; e.cs[c] = 0; e.cu[c] = 0; e.sf[c] = 0; e.tb[c] = 0;
    var q = k < e.pk[c] ? e.pq[c] : -1;
    if (q >= 0 && e.eq[q] !== e.eq[c]) e.nf[q]++; else q = -1;
    e.pk[c] = 0;
    evenement(e, EV_RATE, c, sorte, q + 1);
  }
  // Place libre la plus proche de x, au point d du couloir (sol sous les pieds, ni mur ni caisse).
  function placeLibre(P, x, d) {
    var x0 = borne(x, -HW + PR + 60, HW - PR - 60);
    for (var i = 0; i < 40; i++) {
      var dx = ((i + 1) >> 1) * 300 * (i & 1 ? 1 : -1), xx = x0 + dx;
      if (xx < -HW + PR + 60 || xx > HW - PR - 60) continue;
      if (!videSous(P, xx, d, -PR) && !solideFixe(P, xx, d, PR + 40)) return xx;
    }
    return x0;
  }
  // Fin du raté : retour au dernier sas franchi, protégé un moment.
  function revenir(e, P, c, k) {
    var s = e.ss[c], d = P.sas[s] + RETOUR;
    e.rt[c] = 0; e.px[c] = placeLibre(P, e.sx[c], d); e.pd[c] = d; e.vx[c] = 0; e.vd[c] = 0;
    e.dx[c] = 0; e.dd[c] = 100; e.pp[c] = k + PROTEGE; e.sr[c] = k + 4;
    e.rpd[c] = d; e.rp0[c] = k;
    evenement(e, EV_RETOUR, c, s, 0);
  }
  // Avancée d'un coureur (pour les places des coureurs non arrivés) : un coureur tombé compte depuis son sas.
  function avancee(e, P, c) { return e.rt[c] ? P.sas[e.ss[c]] + RETOUR : e.pd[c]; }

  var OX = [0, 0, 0, 0, 0, 0, 0, 0], OD = [0, 0, 0, 0, 0, 0, 0, 0];  // positions au tick d'avant (réécrites à chaque tick)
  function dangers(e, P, c, k, rel) {
    if (!enCourse(e, c)) return;
    var x = e.px[c], d = e.pd[c];
    if (!enLAir(e, c, k)) {
      if (videSous(P, x, d)) { rater(e, c, k, 1); return; }
      if (k >= e.pp[c]) {
        if (rayonTouche(P, OX[c], OD[c], x, d, rel)) { rater(e, c, k, 2); return; }
        if (plaqueSous(P, x, d, rel)) { rater(e, c, k, 3); return; }
      }
      if (surTurbo(P, x, d)) {
        if (k >= e.tb[c]) { e.nu[c]++; evenement(e, EV_TURBO, c, 0, 0); }
        e.tb[c] = k + TURBO;
      }
      if (e.sf[c] === k) evenement(e, EV_ATTERRIT, c, 0, 0);
    }
    while (e.ss[c] + 1 < P.sas.length && d >= P.sas[e.ss[c] + 1]) { e.ss[c]++; e.sx[c] = x; evenement(e, EV_SAS, c, e.ss[c], 0); }
    if (d > e.mx[c]) e.mx[c] = d;
  }
  function arrivees(e, P, k) {
    var c, b, nouv = 0, reste = 0;
    for (c = 0; c < e.nc; c++) if (enCourse(e, c) && e.pd[c] >= P.long) { e.ar[c] = k; e.ax[c] = e.pd[c] - P.long; nouv++; }
    if (!nouv) return;
    for (c = 0; c < e.nc; c++) {
      if (e.ac[c] && !e.ar[c]) reste++;
      if (e.ar[c] !== k) continue;
      var pl = 1;
      for (b = 0; b < e.nc; b++) if (b !== c && e.ar[b] && (e.ar[b] < k || (e.ar[b] === k && e.ax[b] > e.ax[c]))) pl++;
      e.pl[c] = pl;
      evenement(e, EV_ARRIVEE, c, pl, 0);
    }
    if (!e.pa) { e.pa = k; if (e.tE > k + APRES_PREMIER) e.tE = k + APRES_PREMIER; }
    if (!reste && e.tE > k + TOUS_ARRIVES) e.tE = k + TOUS_ARRIVES;
  }

  function course(e, k) {
    var P = piste(e.ca), rel = k - e.t0, c;
    for (c = 0; c < e.nc; c++) if (e.ac[c] && e.rt[c] && k >= e.rt[c]) revenir(e, P, c, k);
    for (c = 0; c < e.nc; c++) {
      OX[c] = e.px[c]; OD[c] = e.pd[c];
      if (e.ac[c] && !e.rt[c]) bouger(e, P, c, k, rel);
    }
    chocs(e, k);
    for (c = 0; c < e.nc; c++) if (e.ac[c] && !e.rt[c]) coller(e, P, c, rel);
    for (c = 0; c < e.nc; c++) dangers(e, P, c, k, rel);
    for (c = 0; c < e.nc; c++) if (e.ac[c] && e.cu[c] === k && !e.rt[c]) evenement(e, EV_DEBOUT, c, 0, 0);
    arrivees(e, P, k);
  }

  // --- Manches -------------------------------------------------------------------------------------
  // Couloir de départ du coureur c : coéquipiers côte à côte ; les couloirs tournent d'une manche à l'autre.
  function couloirDepart(e, c) {
    var n = e.n, taille = Math.max(1, Math.trunc(n / e.nt)), i = mod(e.sd[c] + e.man * taille + e.rot, n);
    return -HW + Math.trunc((2 * i + 1) * HW / n);
  }
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vd[c] = 0; e.jx[c] = 0; e.jd[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cs[c] = 0; e.cu[c] = 0;
      e.sa[c] = 0; e.sf[c] = 0; e.sr[c] = 0; e.tb[c] = 0; e.rt[c] = 0; e.rs[c] = 0; e.pq[c] = -1; e.pk[c] = 0; e.pp[c] = 0;
      e.ss[c] = 0; e.ar[c] = 0; e.ax[c] = 0; e.pl[c] = 0; e.nr[c] = 0;
      e.rk[c] = 0; e.rwx[c] = 0; e.rwd[c] = 0; e.rj[c] = -100; e.rp0[c] = 0; e.rpd[c] = 0; e.rv[c] = 0; e.rbk[c] = 0; e.rbx[c] = 0;
      if (!e.ac[c]) continue;
      var x = couloirDepart(e, c);
      e.px[c] = x; e.pd[c] = DEPART_D; e.sx[c] = x; e.mx[c] = DEPART_D;
      e.dx[c] = 0; e.dd[c] = 100;
    }
    e.pa = 0; e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : places d'arrivée (les arrivés dans l'ordre, puis les autres selon leur avancée), somme
  // des places de chaque équipe (moins, c'est mieux), RANG_POINTS trophées par équipe moins bien placée.
  function finirManche(e, k) {
    var P = piste(e.ca), c, b, t, u;
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c] || e.ar[c]) continue;
      var pl = 1, a = avancee(e, P, c);
      for (b = 0; b < e.nc; b++) if (b !== c && e.ac[b] && (e.ar[b] || avancee(e, P, b) > a)) pl++;
      e.pl[c] = pl;
    }
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = 0; }
    for (c = 0; c < e.nc; c++) if (e.ac[c]) { e.rb[e.eq[c]] += e.pl[c]; e.sp[c] += e.pl[c]; if (e.pl[c] === 1) e.nv[c]++; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] > e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Places de départ : coéquipiers côte à côte (par équipe, puis par numéro).
  function placer(e) {
    var ordre = [], c;
    for (c = 0; c < e.n; c++) ordre.push(c);
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    for (var i = 0; i < e.n; i++) e.sd[ordre[i]] = i;
  }

  // --- Choix des équipes en ligne (bloc identique dans les trois jeux de fête : tester-jeux-de-fete le vérifie) ---
  // En ligne, dans un mode d'équipes (4 contre 4, 4 équipes de 2), avec au moins CHOIX_JOUEURS vrais joueurs
  // et au moins un robot, la partie commence par un court choix (phase PH_CHOIX, CHOIX ticks au plus) :
  // chaque joueur peut prendre la place d'un robot d'une autre équipe ([ORDRE_EQUIPE, équipe]) ou se dire
  // prêt ([ORDRE_PRET]). Quand tous les vrais joueurs sont prêts, ou au bout du temps, les places sont
  // refaites (placer) et la première manche se prépare. À 2 joueurs, pas de choix : les équipes (EQUIPES)
  // les mettent déjà ensemble. Les camps ne changent jamais (le moteur sait qui tient quel camp) : seules
  // les équipes (e.eq) s'échangent, entre un joueur et un robot, jamais entre deux joueurs.
  var PH_CHOIX = 4, CHOIX = 200, CHOIX_JOUEURS = 3, ORDRE_EQUIPE = 9, ORDRE_PRET = 10;
  function humain(e, c) { return !!e.ac[c] && !!e.ctl && e.ctl[c] === 0; }
  // Au départ (config.ctl : 0 pour un vrai joueur) : faut-il un choix ? Sans ctl, jamais.
  function choixAuDepart(e, config) {
    e.chx = [0, 0, 0, 0, 0, 0, 0, 0];
    if (e.niv || e.nt >= e.n || !Array.isArray(config.ctl)) return;
    var h = 0;
    for (var c = 0; c < e.nc; c++) if (config.ctl[c] === 0) h++;
    if (h >= CHOIX_JOUEURS && h < e.nc) { e.ph = PH_CHOIX; e.tf = CHOIX; }
  }
  // Le robot de l'équipe t qui cède sa place (le plus haut numéro), ou −1 si elle n'a que de vrais joueurs.
  function robotDEquipe(e, t) {
    for (var c = e.nc - 1; c >= 0; c--) if (e.ac[c] && e.eq[c] === t && !humain(e, c)) return c;
    return -1;
  }
  function choisirEquipe(e, camp, t) {
    if (e.ph !== PH_CHOIX || !humain(e, camp) || e.eq[camp] === t) return;
    var r = robotDEquipe(e, t);
    if (r < 0) return;
    e.eq[r] = e.eq[camp]; e.eq[camp] = t; e.chx[camp] = 0;
  }
  function direPret(e, camp) { if (e.ph === PH_CHOIX && humain(e, camp)) e.chx[camp] = 1; }
  function ordreChoixValide(e, o) {
    if (o[0] === ORDRE_EQUIPE) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < e.nt;
    return o.length === 1;
  }
  // Un pas de la phase de choix : fin quand tous les vrais joueurs sont prêts (un joueur parti est un robot).
  function pasChoix(e, k) {
    var h = 0, p = 0;
    for (var c = 0; c < e.nc; c++) if (humain(e, c)) { h++; if (e.chx[c]) p++; }
    if (k >= e.tf || p >= h) { placer(e); preparerManche(e, k); }
  }
  // --- Fin du choix des équipes ---

  // --- Contrat jel-sim -------------------------------------------------------------------------------
  function depart(graine, config) {
    config = config || {};
    var niv = entier(config.niv, 1, NIVEAUX.length, 0), L = niv ? NIVEAUX[niv - 1] : null;
    var mo = MODES.indexOf(config.mode), eqs, c, i;
    if (niv) eqs = L.eq ? L.eq.slice() : (function () { var l = []; for (var x = 0; x < L.n; x++) l.push(x); return l; })();
    else if (mo >= 0) eqs = EQUIPES[MODES[mo]].slice();
    else {
      // Sans mode (essais du robot de contrôle : { ctl: [a, b] }) : chacun pour soi entre les camps donnés.
      var n0 = entier(config.camps, 2, CAMPS, 0) || (Array.isArray(config.ctl) ? Math.max(2, Math.min(CAMPS, config.ctl.length)) : 2);
      eqs = []; for (c = 0; c < n0; c++) eqs.push(c);
    }
    var n = eqs.length, nt = 0;
    for (c = 0; c < n; c++) if (eqs[c] + 1 > nt) nt = eqs[c] + 1;
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; };
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, rot: 0,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, pa: 0,
      px: z8(0), pd: z8(0), vx: z8(0), vd: z8(0), jx: z8(0), jd: z8(0), dx: z8(0), dd: z8(0),
      ch: z8(0), cr: z8(0), cs: z8(0), cu: z8(0), sa: z8(0), sf: z8(0), sr: z8(0), tb: z8(0),
      rt: z8(0), rs: z8(0), pq: z8(-1), pk: z8(0), pp: z8(0), ss: z8(0), sx: z8(0), mx: z8(0),
      ar: z8(0), ax: z8(0), pl: z8(0), nr: z8(0),
      pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      nrt: z8(0), sp: z8(0), nv: z8(0), nb: z8(0), nh: z8(0), nf: z8(0), ns: z8(0), nu: z8(0),
      rk: z8(0), rwx: z8(0), rwd: z8(0), rj: z8(-100), rp0: z8(0), rpd: z8(0), rv: z8(0), rbk: z8(0), rbx: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    e.rot = alea(n);
    // Parcours des manches : la carrière impose le sien ; en ligne, trois parcours différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le coureur 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des coureurs : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2 || o[0] === 3) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jd[camp] = o[2];
      if ((o[1] || o[2]) && !enCharge(e, camp, k) && !enCulbute(e, camp, k)) { e.dx[camp] = o[1]; e.dd[camp] = o[2]; }
    } else if (o[0] === 2) charger(e, camp, k);
    else if (o[0] === 3) sauter(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e);
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      course(e, k);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Ratés d'une équipe (toutes manches) : départage les égalités.
  function ratesEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.nrt[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis somme des places de toutes les manches, puis ratés) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] < e.tt[u] ? 1 : -1;
    var a = ratesEquipe(e, t), b = ratesEquipe(e, u);
    return a === b ? 0 : a < b ? 1 : -1;
  }

  function fin(e) {
    if (e.ph !== 3) return null;
    var gagnant = -1, egal = false;
    for (var t = 0; t < e.nt; t++) {
      if (!equipePresente(e, t)) continue;
      var d = gagnant < 0 ? 1 : devant(e, t, gagnant);
      if (d > 0) { gagnant = t; egal = false; } else if (d === 0) egal = true;
    }
    if (egal) gagnant = -1;
    var scores = [];
    for (var c = 0; c < e.nc; c++) scores.push(e.pt[e.eq[c]]);
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'temps' };
  }
