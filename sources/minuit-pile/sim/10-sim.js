  /* Minuit Pile — simulation, partie 2 : la partie.
     Repère : centre du cadran (l'axe des aiguilles) en (0, 0), x vers la droite, y vers le bas, en millièmes
     de mètre. Le cadran est un disque de rayon e.RD ; le moyeu, au milieu, un pilier de rayon MOYEU. Pendant
     pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function abs(v) { return v < 0 ? -v : v; }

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
  function debout(e, c) { return !!e.ac[c] && !!e.vi[c]; }

  // --- Angles ----------------------------------------------------------------------------------------
  // Vecteur unité (× 1024) de l'angle t (TOUR unités par tour), interpolé dans la table du moteur. Résultat
  // dans VX, VY (aucun objet créé).
  var VX = 0, VY = 0;
  function vecteur(t) {
    var i = (t & (TOUR - 1)) >> 14, f = t & 16383;
    var c0 = TR.cosinus(i), c1 = TR.cosinus(i + 1), s0 = TR.sinus(i), s1 = TR.sinus(i + 1);
    VX = c0 + (((c1 - c0) * f) >> 14); VY = s0 + (((s1 - s0) * f) >> 14);
  }
  // L'aiguille d'angle t0 puis t1 est-elle passée sur le point (x0, y0) puis (x1, y1) ? Renvoie l'instant du
  // passage dans le tick (0 à 1024), ou −1. Le point est d'un côté de l'aiguille avant, de l'autre après, et du
  // côté de la demi-droite de l'aiguille (pas de l'autre côté du moyeu). Une aiguille ne tourne jamais de plus
  // d'un huitième de tour par tick : aucun passage n'est sauté.
  function croise(t0, t1, x0, y0, x1, y1) {
    vecteur(t0);
    var c0 = VX * y0 - VY * x0, d0 = VX * x0 + VY * y0;
    vecteur(t1);
    var c1 = VX * y1 - VY * x1, d1 = VX * x1 + VY * y1;
    if (!((c0 > 0 && c1 <= 0) || (c0 < 0 && c1 >= 0))) return -1;
    if (d0 <= 0 && d1 <= 0) return -1;
    return Math.trunc(c0 * 1024 / (c0 - c1));
  }
  // Anneau du point (x, y) : 0 (intérieur, ou tout le cadran) ou 1 (extérieur).
  function anneauDe(e, x, y) { return e.nr > 1 && x * x + y * y >= e.RM * e.RM ? 1 : 0; }

  // --- Le programme des aiguilles ------------------------------------------------------------------
  // Programme d'une manche (e.pg) : [instant (ticks après « Partez ! »), sorte, a, b] ; sortes : 1 palier de
  // vitesse (a : anneau, b : durée d'un tour en ticks), 2 nouvelle aiguille (a), 3 changement de sens (a :
  // anneau), 4 minuit. Bâti au début de la manche d'après le cadran et les règles (carrière).
  function batirProgramme(e, alea) {
    var P = PROGRAMMES[e.ca], i, pg = [];
    var haute = !!(e.fl & F_HAUTE), sens = !!(e.fl & F_SENS);
    e.nr = P.r.length;
    e.RM = e.nr > 1 ? MOYEU + ((e.RD - MOYEU) >> 1) : 0;
    // Première aiguille : entre deux places de départ, tirée au hasard (aucune place n'est la première visée) ;
    // en duel, à un huitième de tour d'une place, pour qu'aucune aiguille du départ ne soit sur un personnage.
    var np = e.np8, b0 = 16 + (np === 2 ? 8 : 32 / np) + (64 / np) * alea(np);
    e.ng = P.b.length;
    for (i = 0; i < CAMPS; i++) { e.gA[i] = 0; e.gT[i] = 0; e.gR[i] = 0; e.gX[i] = 1e9; }
    for (i = 0; i < P.b.length; i++) {
      var b = P.b[i];
      e.gR[i] = b[0]; e.gA[i] = ((b0 + b[1]) * 16384) & (TOUR - 1); e.gT[i] = haute ? b[2] : 0; e.gX[i] = b[3] * 20;
      if (b[3] > 0) pg.push([b[3] * 20, 2, i, 0]);
    }
    // Aiguilles ralenties (RALENTI) : de moitié seulement en fin de carrière, davantage aux premiers niveaux.
    var bonus = e.niv && e.niv <= RALENTI_DEBUT.length ? RALENTI_DEBUT[e.niv - 1] : 0, part = e.niv > RALENTI_FIN ? 1 : 2, j;
    for (i = 0; i < P.v.length; i++) {
      for (j = 0; P.v[i][0] >= RALENTI[j][0]; j++);
      pg.push([P.v[i][0] * 20, 1, P.v[i][1], Math.trunc(P.v[i][2] * 2 * (100 + ((RALENTI[j][1] - 100) * part >> 1) + bonus) / 100)]);
    }
    if (sens) for (i = 0; i < P.s.length; i++) pg.push([P.s[i][0] * 20, 3, P.s[i][1], 0]);
    pg.push([P.m * 20, 4, 0, 0]);
    pg.sort(function (x, y) { return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; });
    e.pg = pg;
    for (i = 0; i < 2; i++) { e.aA[i] = 0; e.aV[i] = 0; e.aW[i] = 0; e.aC[i] = 1; e.aS[i] = i < e.nr ? P.r[i] : 1; }
    e.mn = -1;
    e.dur = P.m * 20;
  }

  // Applique le programme à l'instant rel (ticks après « Partez ! ») sur les anneaux R (l'état lui-même, ou une
  // copie pour la prévision des robots) ; émet les évènements si « emettre ».
  function appliquer(R, e, rel, emettre) {
    var pg = e.pg, i, r;
    for (i = 0; i < pg.length; i++) {
      var p = pg[i];
      if (emettre && p[0] === rel + ANNONCE && p[1] >= 2) evenement(e, EV_ANNONCE, p[1], p[2], 0);
      if (p[0] !== rel) continue;
      r = p[2];
      if (p[1] === 1) {
        R.aW[r] = Math.trunc(TOUR / p[3]);
        R.aC[r] = Math.max(1, Math.trunc(R.aW[r] / (rel === 0 ? DEMARRAGE : 20)));
        if (emettre && rel > 0) evenement(e, EV_VITESSE, r, 0, 0);
      } else if (p[1] === 2) {
        if (emettre) evenement(e, EV_AIGUILLE, r, 0, 0);
      } else if (p[1] === 3) {
        R.aS[r] = -R.aS[r];
        R.aC[r] = Math.max(1, Math.trunc(R.aW[r] / 6));
        if (emettre) evenement(e, EV_SENS, r, 0, 0);
      } else if (p[1] === 4) {
        R.mn = rel;
        if (emettre) evenement(e, EV_MINUIT, 0, 0, 0);
      }
    }
    // Après minuit, l'horloge s'emballe : chaque seconde, FINALE_PCT % de vitesse en plus.
    if (R.mn >= 0 && rel > R.mn && (rel - R.mn) % FINALE_PAS === 0) {
      for (r = 0; r < e.nr; r++) {
        R.aW[r] = Math.min(Math.trunc(TOUR / PERIODE_MIN), Math.trunc(R.aW[r] * FINALE_PCT / 100));
        R.aC[r] = Math.max(R.aC[r], Math.trunc(R.aW[r] / 10));
      }
      if (emettre) evenement(e, EV_VITESSE, 0, 1, 0);
    }
  }
  // Un tick de rotation de l'anneau r : sa vitesse rejoint (sens × vitesse voulue) d'au plus aC.
  function tournerAnneau(R, r) {
    var cible = R.aS[r] * R.aW[r], v = R.aV[r];
    if (v < cible) v = Math.min(cible, v + R.aC[r]); else if (v > cible) v = Math.max(cible, v - R.aC[r]);
    R.aV[r] = v; R.aA[r] = (R.aA[r] + v) & (TOUR - 1);
  }
  // Une aiguille est-elle là à l'instant rel ?
  function presente(e, b, rel) { return b < e.ng && e.gX[b] <= rel; }

  // --- Places --------------------------------------------------------------------------------------
  // Indice de direction (table du moteur, 64 pas) de la place s : la caméra de cette place est de ce côté.
  function dirPlace(np, s) { return 16 + s * (64 / (np === 2 ? 2 : np === 8 ? 8 : 4)); }
  function rayonDepart(e) { return MOYEU + Math.trunc((e.RD - MOYEU) * DEPART / 1000); }
  function caseDepart(e, s) {
    var i = dirPlace(e.np8, s), r = rayonDepart(e);
    return [Math.trunc(TR.cosinus(i) * r / 1024), Math.trunc(TR.sinus(i) * r / 1024)];
  }
  // Place de spectateur (sur le rebord, en face de sa place de départ).
  function caseRebord(e, s) {
    var i = dirPlace(e.np8, s), r = e.RD + REBORD;
    return [Math.trunc(TR.cosinus(i) * r / 1024), Math.trunc(TR.sinus(i) * r / 1024)];
  }

  // --- Corps : déplacement, moyeu et bord, charge et culbute -----------------------------------------
  // Pousse le cercle (x, y, r) hors du moyeu et dans le cadran. Résultat dans SORTIE : x, y, et la normale du
  // contact (× 1024, vers l'intérieur du sol libre ; 0, 0 sans contact).
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(e, x, y, r) {
    var d2 = x * x + y * y, lo = MOYEU + r, hi = e.RD - r, nx = 0, ny = 0;
    if (d2 < lo * lo) {
      var d = TR.racineEntiere(d2);
      if (d < 1) { x = lo + 2; y = 0; nx = 1024; }
      else { nx = Math.trunc(x * 1024 / d); ny = Math.trunc(y * 1024 / d); x = Math.trunc(x * (lo + 2) / d); y = Math.trunc(y * (lo + 2) / d); }
    } else if (d2 > hi * hi) {
      var D = TR.racineEntiere(d2) || 1;
      nx = -Math.trunc(x * 1024 / D); ny = -Math.trunc(y * 1024 / D);
      x = Math.trunc(x * hi / D); y = Math.trunc(y * hi / D);
    }
    SORTIE.x = x; SORTIE.y = y; SORTIE.nx = nx; SORTIE.ny = ny;
    return SORTIE;
  }
  // Un personnage contre le moyeu ou le bord : il glisse le long, sans rebondir.
  function coller(e, c) {
    var s = sortir(e, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (s.nx || s.ny) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vy[c] * s.ny) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vy[c] -= Math.trunc(vn * s.ny / 1024); }
    }
  }

  function enCharge(e, c, k) { return k < e.ch[c]; }
  function enCulbute(e, c, k) { return k < e.cu[c]; }
  // Geste en cours (1 saut, 2 baisse, 0 aucun) et protection à l'instant k.
  function geste(e, c, k) { return e.gk[c] && k < e.ga[c] + GESTE ? e.gk[c] : 0; }
  function enLair(e, c, k) { return geste(e, c, k) === 1; }
  function accroupi(e, c, k) { return geste(e, c, k) === 2; }
  function protege(e, c, k, sorte) {
    var g = geste(e, c, k);
    if (!g || g !== sorte + 1) return false;
    var t = k - e.ga[c];
    return t >= PROTEGE_DE && t <= PROTEGE_A;
  }
  function peutGeste(e, c, k) {
    return e.ph === 1 && debout(e, c) && !enCulbute(e, c, k) && !enCharge(e, c, k) && k >= e.ga[c] + GESTE + RECHARGE;
  }
  function peutCharger(e, c, k) {
    return e.ph === 1 && (e.fl & F_CHARGE) && debout(e, c) && k >= e.cr[c] && !enCulbute(e, c, k) && !enCharge(e, c, k) && !geste(e, c, k);
  }

  function vitesseMax(e, c, k) {
    var v = VMAX, f = forceDe(e, c);
    // En carrière, un robot à la place du joueur court comme un vrai joueur.
    if (f && !(e.niv && c === 0)) v = Math.trunc(v * FORCES[f].v / 100);
    if (accroupi(e, c, k)) v = Math.trunc(v * ACCROUPI / 100);
    return v;
  }

  function bouger(e, c, k) {
    if (enCulbute(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * 13 / 16); e.vy[c] = Math.trunc(e.vy[c] * 13 / 16); }
    else if (!enCharge(e, c, k)) {
      var vm = vitesseMax(e, c, k), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
      e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
      e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
      if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 6 && abs(e.vy[c]) < 6) { e.vx[c] = 0; e.vy[c] = 0; }
    }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  // Direction voulue (× 100) : celle du doigt, sinon celle où il regarde.
  function directionVoulue(e, c) {
    var dx = e.jx[c] || e.jy[c] ? e.jx[c] : e.dx[c], dy = e.jx[c] || e.jy[c] ? e.jy[c] : e.dy[c];
    if (!dx && !dy) dy = -100;
    return [dx, dy];
  }
  function lancerCharge(e, c, k) {
    var d = directionVoulue(e, c), l = TR.racineEntiere(d[0] * d[0] + d[1] * d[1]) || 1;
    e.vx[c] = Math.trunc(d[0] * CHARGE_VIT / l); e.vy[c] = Math.trunc(d[1] * CHARGE_VIT / l);
    e.dx[c] = Math.trunc(d[0] * 100 / l); e.dy[c] = Math.trunc(d[1] * 100 / l);
    e.ch[c] = k + CHARGE_DUREE; e.cr[c] = k + CHARGE_RECHARGE;
  }
  // Coup d'épaule : b culbute dans le sens de la charge de a (u : direction × 1024). Son saut ou sa baisse
  // s'arrête : pendant la culbute, il ne peut ni sauter ni se baisser.
  function culbuter(e, b, ux, uy, k, a) {
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cr[b] = k + CULBUTE + ETOURDI;
    e.gk[b] = 0; e.ga[b] = k - GESTE - RECHARGE;
    e.qb[b] = a;
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vy[b] = Math.trunc(uy * CULBUTE_VIT / 1024);
  }

  // a, en pleine charge, touche b (jamais un coéquipier : cibleTouchee les ignore).
  function toucher(e, a, b, k) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vy[a] * e.vy[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), uy = Math.trunc(e.vy[a] * 1024 / l);
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vy[a] = Math.trunc(e.vy[a] / 4);
    if (enCharge(e, b, k) && e.rcible === a) {
      // Deux charges de face : les deux culbutent.
      culbuter(e, a, -ux, -uy, k, b); culbuter(e, b, ux, uy, k, a);
      e.nh[a]++; e.nh[b]++;
      evenement(e, EV_DOUBLE, a, b, 0);
      return;
    }
    culbuter(e, b, ux, uy, k, a);
    e.nh[a]++;
    evenement(e, EV_CHOC, a, b, 0);
  }

  // Le personnage le plus proche que la charge de a touche à ce tick (−1 : aucun). La charge traverse les
  // coéquipiers sans les toucher.
  function cibleTouchee(e, a, k) {
    var cible = -1, mieux = (2 * PR + TOUCHE) * (2 * PR + TOUCHE);
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !debout(e, b) || enCulbute(e, b, k) || e.eq[b] === e.eq[a]) continue;
      var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }

  function chocs(e, k) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un personnage. L'ordre des camps tourne à chaque tick.
    for (var i = 0; i < e.nc; i++) {
      a = (i + k) % e.nc;
      if (!debout(e, a) || !enCharge(e, a, k) || enCulbute(e, a, k)) continue;
      var cible = cibleTouchee(e, a, k);
      if (cible < 0) continue;
      e.rcible = enCharge(e, cible, k) ? cibleTouchee(e, cible, k) : -1;
      toucher(e, a, cible, k);
    }
    e.rcible = -1;
    // Puis on écarte ceux qui se chevauchent (bousculade molle, sans culbute).
    var R2 = 4 * PR * PR;
    for (a = 0; a < e.nc; a++) {
      if (!debout(e, a)) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!debout(e, b)) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;
        var d = TR.racineEntiere(d2), nx, ny, rec;
        if (d < 1) { nx = 0; ny = 1024; rec = PR; }
        else { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); rec = (2 * PR - d + 1) >> 1; }
        e.px[a] -= Math.trunc(nx * rec / 1024); e.py[a] -= Math.trunc(ny * rec / 1024);
        e.px[b] += Math.trunc(nx * rec / 1024); e.py[b] += Math.trunc(ny * rec / 1024);
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (rv >= 0) continue;
        var J = Math.trunc(-rv / 2);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
        if (-rv > 120) evenement(e, EV_BOUSCULE, a, b, 0);
      }
    }
  }

  // --- Passages des aiguilles ----------------------------------------------------------------------
  // Pendant un tick, chaque aiguille passe peut-être sur un personnage. On range tous les passages du tick
  // dans l'ordre où ils arrivent (instant dans le tick, puis l'ordre des camps qui tourne à chaque tick), puis
  // on les joue un à un : protégé (en l'air pour une basse, accroupi pour une haute), il la franchit ; sinon,
  // il sort. Dès qu'il ne reste qu'une équipe, la manche s'arrête : elle a toujours un vainqueur.
  var X0 = [0, 0, 0, 0, 0, 0, 0, 0], Y0 = [0, 0, 0, 0, 0, 0, 0, 0], A0 = [0, 0], PASSAGES = [];
  function passages(e, k, rel) {
    var c, b, n = 0;
    for (c = 0; c < e.nc; c++) {
      if (!debout(e, c)) continue;
      var r = anneauDe(e, e.px[c], e.py[c]);
      for (b = 0; b < e.ng; b++) {
        if (e.gR[b] !== r || !presente(e, b, rel - 1)) continue;
        var f = croise(A0[r] + e.gA[b], e.aA[r] + e.gA[b], X0[c], Y0[c], e.px[c], e.py[c]);
        if (f < 0) continue;
        if (n >= PASSAGES.length) PASSAGES.push([0, 0, 0, 0]);
        var p = PASSAGES[n++];
        p[0] = f; p[1] = (c - k % e.nc + e.nc) % e.nc; p[2] = c; p[3] = b;
      }
    }
    if (!n) return;
    var l = PASSAGES.slice(0, n).sort(function (x, y) { return x[0] - y[0] || x[1] - y[1] || x[3] - y[3]; });
    for (var i = 0; i < n; i++) {
      c = l[i][2]; b = l[i][3];
      if (!debout(e, c)) continue;
      var sorte = e.gT[b];
      if (protege(e, c, k, sorte)) {
        e.fr[c]++; e.gu[c] = 1;
        var pile = k - e.ga[c] <= PILE ? 1 : 0;
        if (pile) e.fp[c]++;
        evenement(e, EV_FRANCHI, c, b, pile);
      } else {
        sortirDuJeu(e, c, b, k, rel);
        if (equipesDebout(e) <= 1) { finirManche(e, k); return; }
      }
    }
  }

  // c, touché par l'aiguille b, sort de la manche : il regarde la suite depuis le rebord, à sa place.
  function sortirDuJeu(e, c, b, k, rel) {
    var coupable = enCulbute(e, c, k) && e.qb[c] >= 0 ? e.qb[c] : -1;
    if (coupable >= 0) e.no[coupable]++;
    e.vi[c] = 0; e.el++; e.rg[c] = e.el; e.sv[c] = rel;
    e.hx[c] = e.px[c]; e.hy[c] = e.py[c]; e.hk[c] = k;
    var p = caseRebord(e, e.sd[c]);
    e.px[c] = p[0]; e.py[c] = p[1];
    e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cu[c] = 0; e.gk[c] = 0;
    evenement(e, EV_SORTI, c, b, coupable + 1);
  }

  function equipeDebout(e, t) { for (var c = 0; c < e.nc; c++) if (debout(e, c) && e.eq[c] === t) return true; return false; }
  function equipesDebout(e) { var n = 0; for (var t = 0; t < CAMPS; t++) if (equipeDebout(e, t)) n++; return n; }
  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c, alea = TR.aleaDe(e);
    e.ca = e.mc[e.man];
    // En ligne, les places de départ tournent à chaque manche (de 3 crans à 8, d'un cran à 4 et à 2) : sur les
    // trois manches, chacun part de trois côtés différents du cadran ; les coéquipiers restent côte à côte.
    if (e.man > 0) { var crans = e.n === 8 ? 3 : 1; for (c = 0; c < e.n; c++) e.sd[c] = (e.sd[c] + crans) % e.n; }
    batirProgramme(e, alea);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cu[c] = 0;
      e.ga[c] = -100; e.gk[c] = 0; e.gu[c] = 0; e.qb[c] = -1; e.rg[c] = 0; e.sv[c] = 0; e.hk[c] = 0;
      e.rk[c] = 0; e.rx[c] = 0; e.ry[c] = 0; e.rc[c] = -1; e.qc[c] = -1; e.qs[c] = 0; e.qe[c] = 0; e.qo[c] = 0;
      e.vi[c] = e.ac[c];
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1]; e.hx[c] = p[0]; e.hy[c] = p[1];
      // Regarde vers le moyeu.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
    }
    e.el = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0; e.t0 = k + PREPARATION;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    appliquer(e, e, 0, true);
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  // Fin d'une manche : rang de chaque équipe (la dernière en jeu d'abord, puis dans l'ordre inverse des
  // sorties ; une équipe compte par son dernier membre sorti) ; RANG_POINTS trophées par équipe devancée.
  function finirManche(e, k) {
    var t, u, c;
    for (c = 0; c < e.nc; c++) if (debout(e, c)) e.sv[c] = k - e.t0;
    for (t = 0; t < CAMPS; t++) {
      e.rp[t] = 0; e.rb[t] = 0;
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) { var r = debout(e, c) ? 99 : e.rg[c]; if (r > e.rb[t]) e.rb[t] = r; }
    }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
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
    var np8 = n <= 2 ? 2 : n <= 4 ? 4 : 8;
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, RD: rayonCadran(n), RM: 0,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_TOUT,
      dur: 0,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      // Aiguilles : anneaux (angle, vitesse, vitesse voulue, sens, accélération), aiguilles (angle, sorte,
      // anneau, apparition), programme, minuit.
      nr: 1, aA: [0, 0], aV: [0, 0], aW: [0, 0], aS: [1, 1], aC: [1, 1], mn: -1,
      ng: 0, gA: z8(0), gT: z8(0), gR: z8(0), gX: z8(0), pg: [],
      rcible: -1, el: 0,
      vi: z8(0), px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      ga: z8(-100), gk: z8(0), gu: z8(0), ch: z8(0), cr: z8(0), cu: z8(0), qb: z8(-1),
      hx: z8(0), hy: z8(0), hk: z8(0), rg: z8(0), sv: z8(0),
      fr: z8(0), fp: z8(0), gs: z8(0), nb: z8(0), nh: z8(0), no: z8(0),
      pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      rk: z8(0), rx: z8(0), ry: z8(0), rc: z8(-1), qc: z8(-1), qs: z8(0), qe: z8(0), qo: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Cadrans des manches : la carrière impose le sien ; en ligne, trois cadrans différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le personnage 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des personnages : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2 || o[0] === 3 || o[0] === 5) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  // Sauter (sorte 1) ou se baisser (sorte 2).
  function faireGeste(e, c, k, sorte) {
    if (!peutGeste(e, c, k)) return;
    e.ga[c] = k; e.gk[c] = sorte; e.gu[c] = 0;
    evenement(e, sorte === 1 ? EV_SAUT : EV_BAISSE, c, 0, 0);
  }
  function charger(e, c, k) {
    if (!peutCharger(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && debout(e, camp) && !enCharge(e, camp, k) && !enCulbute(e, camp, k)) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) faireGeste(e, camp, k, 1);
    else if (o[0] === 3) faireGeste(e, camp, k, 2);
    else if (o[0] === 5) charger(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c, r;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      var rel = k - e.t0;
      for (c = 0; c < e.nc; c++) { X0[c] = e.px[c]; Y0[c] = e.py[c]; }
      for (r = 0; r < 2; r++) A0[r] = e.aA[r];
      appliquer(e, e, rel, true);
      for (r = 0; r < e.nr; r++) tournerAnneau(e, r);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) bouger(e, c, k);
      chocs(e, k);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) coller(e, c);
      passages(e, k, rel);
      if (e.ph === 1) {
        for (c = 0; c < e.nc; c++) {
          if (!debout(e, c)) continue;
          // Fin d'un geste : il n'a servi à rien s'il n'a franchi aucune aiguille.
          if (e.gk[c] && k === e.ga[c] + GESTE) { if (!e.gu[c]) e.gs[c]++; e.gk[c] = 0; }
          if (e.cu[c] === k) evenement(e, EV_DEBOUT, c, 0, 0);
        }
        if (rel >= LIMITE) finirManche(e, k);
      }
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Aiguilles franchies par une équipe (toutes manches) : départage les égalités.
  function franchies(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.fr[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis rangs de toutes les manches, puis aiguilles franchies) : 1, 0 ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = franchies(e, t), b = franchies(e, u);
    return a === b ? 0 : a > b ? 1 : -1;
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
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'dernier' };
  }
