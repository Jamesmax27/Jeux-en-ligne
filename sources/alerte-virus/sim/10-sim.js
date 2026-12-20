  /* Alerte Virus — simulation, partie 2 : la partie.
     Repère : centre de la salle en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre ; la salle
     est un carré de demi-côté e.HS (e.HT dalles). Pendant pas() et ordre(), le tick en cours de calcul vaut
     e.k + 1 (le moteur pose e.k après le pas).
     « Debout » (e.vi) : encore dans la manche ; purgé, un programme reste un camp présent (e.ac) et devient
     un farceur (curseur e.ux, e.uy). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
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

  // --- La salle ------------------------------------------------------------------------------------
  // Meubles en unités, à plat : [sorte, x, y, a, b, objet, anneau] par meuble (sorte 0 : boîte de demi-côtés
  // a et b ; 1 : cylindre de rayon a ; objet : indice dans OBJETS, pour la scène ; anneau : demi-côté (en
  // dalles) qu'il faut à la salle pour qu'il y soit tout entier — il s'éteint avec cet anneau).
  var OBJETS = ['baie', 'colonne', 'console', 'coeur', 'bobine', 'borne'];
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  function batirSalle(e) {
    var def = FORMES[e.ca], ob = [], i, q, j;
    for (i = 0; i < def.length; i++) {
      var f = def[i];
      for (q = 0; q < 4; q++) {
        var p = tourner(f[1], f[2], q), a = f[3], b = f[0] === 'b' ? f[4] : f[3];
        if (f[0] === 'b' && (q & 1)) { a = f[4]; b = f[3]; }
        var sorte = f[0] === 'b' ? 0 : 1, deja = false;
        for (j = 0; j < ob.length; j += 7) if (ob[j] === sorte && ob[j + 1] === p[0] && ob[j + 2] === p[1] && ob[j + 3] === a && ob[j + 4] === b) deja = true;
        if (deja) continue;          // un meuble au centre ne se répète pas
        var ext = abs(p[0]) + a > abs(p[1]) + b ? abs(p[0]) + a : abs(p[1]) + b;
        var anneau = Math.trunc((ext + DALLE - 1) / DALLE);
        if (anneau > e.HT0) continue;
        ob.push(sorte, p[0], p[1], a, b, OBJETS.indexOf(f[5]), anneau);
      }
    }
    e.ob = ob;
  }
  // Un meuble est-il encore là ? (son anneau n'est pas éteint ; pendant l'extinction, il part quand le bord
  // de la salle passe sur lui)
  function meubleLa(e, i) { return e.ob[i + 6] * DALLE <= e.HS; }

  // Le cercle (x, y, r) est-il dans la salle, sans toucher de meuble ?
  function libre(e, x, y, r) {
    var H = e.HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(e, x, y, r);
  }
  // Le cercle (x, y, r) ne touche-t-il aucun meuble (le bord de la salle n'est pas compté) ?
  function sansObstacle(e, x, y, r) {
    var ob = e.ob;
    for (var i = 0; i < ob.length; i += 7) {
      if (!meubleLa(e, i)) continue;
      var dx, dy, rr;
      if (ob[i] === 0) { dx = x - borne(x, ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); dy = y - borne(y, ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); rr = r; }
      else { dx = x - ob[i + 1]; dy = y - ob[i + 2]; rr = r + ob[i + 3]; }
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }

  // Place de départ de la place s (sur np8) : sur un cercle autour du centre, en face du centre.
  // Indice de direction (table du moteur, 64 pas) : la caméra de cette place est de ce côté.
  function dirPlace(np, s) { return 16 + s * (64 / (np === 2 ? 2 : np === 8 ? 8 : 4)); }
  function caseDepart(e, s) {
    var i = dirPlace(e.np8, s), r = Math.trunc(DEPART * e.HT0 * DALLE / 1000);
    return [Math.trunc(TR.cosinus(i) * r / 1024), Math.trunc(TR.sinus(i) * r / 1024)];
  }

  // --- Corps : déplacement, obstacles, charge et culbute ------------------------------------------
  // Pousse le cercle (x, y, r) hors des meubles et dans la salle. Résultat dans SORTIE : x, y, et la
  // normale du dernier contact (× 1024 ; 0, 0 sans contact).
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(e, x, y, r) {
    var ob = e.ob, nx = 0, ny = 0, H = e.HS - r;
    for (var i = 0; i < ob.length; i += 7) {
      if (!meubleLa(e, i)) continue;
      var ox = ob[i + 1], oy = ob[i + 2], dx, dy, rr, bx = 0, by = 0;
      if (ob[i] === 0) {
        bx = borne(x, ox - ob[i + 3], ox + ob[i + 3]); by = borne(y, oy - ob[i + 4], oy + ob[i + 4]);
        dx = x - bx; dy = y - by; rr = r;
        if (!dx && !dy) {
          // Le centre est dans la boîte : on sort par le côté le plus proche.
          var gx = ob[i + 3] - abs(x - ox), gy = ob[i + 4] - abs(y - oy);
          if (gx <= gy) { nx = x >= ox ? 1024 : -1024; ny = 0; x = ox + (nx > 0 ? ob[i + 3] + r : -ob[i + 3] - r); }
          else { ny = y >= oy ? 1024 : -1024; nx = 0; y = oy + (ny > 0 ? ob[i + 4] + r : -ob[i + 4] - r); }
          continue;
        }
      } else { bx = ox; by = oy; dx = x - ox; dy = y - oy; rr = r + ob[i + 3]; }
      var d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      var d = TR.racineEntiere(d2) || 1;
      nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d);
      x = bx + Math.trunc(dx * rr / d) + (nx > 0 ? 1 : nx < 0 ? -1 : 0); y = by + Math.trunc(dy * rr / d) + (ny > 0 ? 1 : ny < 0 ? -1 : 0);
    }
    if (x > H) { x = H; nx = -1024; ny = 0; } else if (x < -H) { x = -H; nx = 1024; ny = 0; }
    if (y > H) { y = H; ny = -1024; nx = 0; } else if (y < -H) { y = -H; ny = 1024; nx = 0; }
    SORTIE.x = x; SORTIE.y = y; SORTIE.nx = nx; SORTIE.ny = ny;
    return SORTIE;
  }
  // Un programme contre les meubles et le bord : il glisse le long, sans rebondir.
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
  function ralenti(e, c, k) { return k < e.lt[c]; }

  function vitesseMax(e, c, k) {
    var v = VMAX, f = forceDe(e, c);
    if (f) v = Math.trunc(v * FORCES[f].v / 100);
    if (e.iq === c) v = Math.trunc(v * INFECTE / 100);
    if (ralenti(e, c, k)) v = Math.trunc(v * LENT / 100);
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
  // Bousculade : b culbute dans le sens de la charge de a (u : direction × 1024), puis se relève, étourdi.
  function culbuter(e, b, ux, uy, k) {
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cr[b] = k + CULBUTE + ETOURDI;
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vy[b] = Math.trunc(uy * CULBUTE_VIT / 1024);
  }
  // --- Fin des corps ---

  // --- Le virus ------------------------------------------------------------------------------------
  function debout(e, c) { return !!e.ac[c] && !!e.vi[c]; }
  function compteDuTour(e) { var t = COMPTE - COMPTE_PAS * e.tq; return t < COMPTE_MIN ? COMPTE_MIN : t; }
  // c reçoit le virus ; de : qui le lui donne (−1 : il tombe sur lui au début d'un tour).
  function infecter(e, c, de, k, debut) {
    e.iq = c; e.dn = de; e.dt = de >= 0 ? k + RENVOI : 0;
    if (de >= 0) e.np[de]++;
    evenement(e, EV_VIRUS, c, de, debut);
  }
  // Le virus tombe sur un programme debout tiré au hasard (de l'état).
  function virusAuHasard(e, k, alea) {
    var l = [], c;
    for (c = 0; c < e.nc; c++) if (debout(e, c)) l.push(c);
    if (!l.length) return;
    infecter(e, l[alea(l.length)], -1, k, 1);
    e.tE = k + compteDuTour(e);
  }
  function equipeDebout(e, t) { for (var c = 0; c < e.nc; c++) if (debout(e, c) && e.eq[c] === t) return true; return false; }
  function equipesDebout(e) { var n = 0; for (var t = 0; t < e.nt; t++) if (equipeDebout(e, t)) n++; return n; }
  function nDebout(e) { var n = 0; for (var c = 0; c < e.nc; c++) if (debout(e, c)) n++; return n; }

  // Le compte à rebours est à zéro : l'infecté se brise en pixels et devient farceur ; l'anneau extérieur
  // va s'éteindre et le virus sautera sur un autre programme 2 s plus tard (ou la manche est finie).
  function purger(e, k) {
    var c = e.iq;
    e.vi[c] = 0; e.el++; e.rg[c] = e.el;
    e.ux[c] = e.px[c]; e.uy[c] = e.py[c]; e.jx[c] = 0; e.jy[c] = 0; e.vx[c] = 0; e.vy[c] = 0;
    e.ch[c] = 0; e.cu[c] = 0; e.lt[c] = 0; e.pr[c] = k + PAUSE;
    e.iq = -1; e.dn = -1; e.dt = 0; e.tq++;
    evenement(e, EV_PURGE, c, nDebout(e), 0);
    if (equipesDebout(e) <= 1) { finirManche(e, k); return; }
    e.pz = k + PAUSE;
    e.tE = k + compteDuTour(e);            // pendant la pause, le compte à rebours suivant attend, plein
    if (e.HT > DEMI_MIN) { e.HT--; evenement(e, EV_ANNEAU, e.HT, 0, 0); }
  }
  // Pendant les 2 s qui suivent une purge : l'anneau clignote, puis le bord glisse vers le centre ; les
  // pièges et curseurs qui sortent de la salle y rentrent ; enfin le virus saute sur un programme.
  function apresPurge(e, k, alea) {
    var cible = e.HT * DALLE;
    if (e.HS > cible && k >= e.pz - (PAUSE - CLIGNE)) {
      e.HS -= Math.trunc(DALLE / (PAUSE - CLIGNE));
      if (e.HS <= cible) { e.HS = cible; evenement(e, EV_ETEINT, e.HT, 0, 0); }
      for (var i = 0; i < PIEGE_MAX; i++) if (e.gf[i] && (abs(e.gx[i]) > e.HS - 300 || abs(e.gy[i]) > e.HS - 300)) e.gf[i] = 0;
    }
    if (k >= e.pz) { e.pz = 0; e.HS = cible; virusAuHasard(e, k, alea); }
    else e.tE = k + compteDuTour(e);
  }

  // --- Farceurs : curseur et pièges ----------------------------------------------------------------
  function curseur(e, c) {
    var H = e.HS - 300;
    e.ux[c] = borne(e.ux[c] + Math.trunc(e.jx[c] * CURSEUR_VIT / 100), -H, H);
    e.uy[c] = borne(e.uy[c] + Math.trunc(e.jy[c] * CURSEUR_VIT / 100), -H, H);
  }
  function poserPiege(e, c, k) {
    if (!(e.fl & F_PIEGE) || e.ph !== 1 || debout(e, c) || k < e.pr[c]) return;
    var p = -1, i;
    for (i = 0; i < PIEGE_MAX && p < 0; i++) if (!e.gf[i]) p = i;
    if (p < 0) { p = 0; for (i = 1; i < PIEGE_MAX; i++) if (e.gf[i] < e.gf[p]) p = i; }
    e.gx[p] = e.ux[c]; e.gy[p] = e.uy[c]; e.gf[p] = k + PIEGE_VIE; e.gq[p] = e.eq[c]; e.gp[p] = c;
    e.pr[c] = k + PIEGE_RECHARGE; e.npg[c]++;
    evenement(e, EV_PIEGE, c, p, 0);
  }
  // Un programme debout (pas un coéquipier du farceur) qui marche sur un piège est ralenti ; le piège est usé.
  function pieges(e, k) {
    for (var i = 0; i < PIEGE_MAX; i++) {
      if (!e.gf[i]) continue;
      if (k >= e.gf[i]) { e.gf[i] = 0; continue; }
      for (var j = 0; j < e.nc; j++) {
        var c = (j + k) % e.nc;
        if (!debout(e, c) || e.eq[c] === e.gq[i] || ralenti(e, c, k)) continue;
        var dx = e.px[c] - e.gx[i], dy = e.py[c] - e.gy[i];
        if (dx * dx + dy * dy >= PIEGE_RAYON * PIEGE_RAYON) continue;
        e.lt[c] = k + LENT_DUREE; e.gf[i] = 0; e.npp[e.gp[i]]++; e.nl[c]++;
        evenement(e, EV_PIEGE_PRIS, c, i, e.gp[i]);
        break;
      }
    }
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    e.HT = e.HT0; e.HS = e.HT0 * DALLE;
    batirSalle(e);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cu[c] = 0; e.lt[c] = 0;
      e.vi[c] = e.ac[c]; e.rg[c] = 0; e.pr[c] = 0; e.ux[c] = 0; e.uy[c] = 0; e.ri[c] = 0;
      e.rk[c] = 0; e.rc[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Regarde vers le centre.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
    }
    for (var i = 0; i < PIEGE_MAX; i++) e.gf[i] = 0;
    e.iq = -1; e.dn = -1; e.dt = 0; e.tq = 0; e.pz = 0; e.el = 0; e.bl = -1;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  // « Partez ! » : le virus tombe sur un programme tiré au hasard, son compte à rebours commence.
  function commencerManche(e, k, alea) {
    e.ph = 1; e.t0 = k;
    evenement(e, EV_MANCHE, e.man, 0, 0);
    virusAuHasard(e, k, alea);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : rang de chaque équipe (la dernière debout d'abord, puis dans l'ordre inverse des
  // purges), RANG_POINTS trophées par équipe purgée avant elle.
  function finirManche(e, k) {
    var t, u, c;
    for (t = 0; t < CAMPS; t++) {
      e.rp[t] = 0; e.rb[t] = 0;
      if (!equipePresente(e, t)) continue;
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) { var r = debout(e, c) ? 99 : e.rg[c]; if (r > e.rb[t]) e.rb[t] = r; }
    }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    e.iq = -1; e.pz = 0;
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // --- Chocs ---------------------------------------------------------------------------------------
  // a, en pleine charge, touche b (jamais un coéquipier).
  function toucher(e, a, b, k) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vy[a] * e.vy[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), uy = Math.trunc(e.vy[a] * 1024 / l);
    var face = enCharge(e, b, k) && e.rcible === a;
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vy[a] = Math.trunc(e.vy[a] / 4);
    if (a === e.iq) {
      // La charge de l'infecté : le virus passe à b.
      infecter(e, b, a, k, 0);
      if (face) { culbuter(e, a, -ux, -uy, k); culbuter(e, b, ux, uy, k); evenement(e, EV_DOUBLE, a, b, 0); }
      return;
    }
    if (face) {
      // Deux charges de face : les deux culbutent (si b portait le virus, il passe à a).
      culbuter(e, a, -ux, -uy, k); culbuter(e, b, ux, uy, k);
      e.nh[a]++; e.nh[b]++;
      if (b === e.iq && !(a === e.dn && k < e.dt)) infecter(e, a, b, k, 0);
      evenement(e, EV_DOUBLE, a, b, 0);
      return;
    }
    culbuter(e, b, ux, uy, k);
    e.nh[a]++;
    evenement(e, EV_CHOC, a, b, 0);
  }

  // Le programme le plus proche que la charge de a touche à ce tick (−1 : aucun). Jamais un coéquipier ;
  // la charge de l'infecté passe à travers celui qui vient de lui donner le virus.
  function cibleTouchee(e, a, k) {
    var cible = -1, porte = 2 * PR + TOUCHE, mieux = porte * porte;
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !debout(e, b) || enCulbute(e, b, k) || e.eq[b] === e.eq[a]) continue;
      var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
      if (a === e.iq && b === e.dn && k < e.dt) {
        if (d2 < porte * porte && e.bl !== e.ch[a]) { e.bl = e.ch[a]; evenement(e, EV_BLOQUE, a, b, 0); }
        continue;
      }
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }

  function chocs(e, k) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un programme. L'ordre des camps tourne à chaque tick :
    // aucun numéro de camp n'est avantagé.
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
    var zp = function () { var l = []; for (var x = 0; x < PIEGE_MAX; x++) l.push(0); return l; };
    var np8 = n <= 2 ? 2 : n <= 4 ? 4 : 8, HT0 = demiDalles(n);
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, HT0: HT0, HT: HT0, HS: HT0 * DALLE,
      ac: z8(0), eq: z8(0), fo: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_PIEGE,
      dur: COMPTE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      ob: [], iq: -1, dn: -1, dt: 0, tq: 0, pz: 0, el: 0, bl: -1, rcible: -1,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      ch: z8(0), cr: z8(0), cu: z8(0), lt: z8(0), vi: z8(0), rg: z8(0),
      ux: z8(0), uy: z8(0), pr: z8(0),
      gx: zp(), gy: zp(), gf: zp(), gq: zp(), gp: zp(),
      pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      np: z8(0), ti: z8(0), ri: z8(0), nb: z8(0), nh: z8(0), npg: z8(0), npp: z8(0), nl: z8(0),
      rk: z8(0), rc: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Salles des manches : la carrière impose la sienne ; en ligne, trois salles différentes.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le programme 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2) return o.length === 1;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function charger(e, c, k) {
    if (e.ph !== 1 || !debout(e, c) || k < e.cr[c] || enCulbute(e, c, k) || enCharge(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }

  // [1, jx, jy] : direction (le programme, ou le curseur d'un farceur) ; [2] : charge, ou piège d'un farceur.
  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && debout(e, camp) && !enCharge(e, camp, k) && !enCulbute(e, camp, k)) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) { if (debout(e, camp)) charger(e, camp, k); else poserPiege(e, camp, k); }
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k, alea); }
    else if (e.ph === 1) {
      if (e.pz) apresPurge(e, k, alea);
      for (c = 0; c < e.nc; c++) { if (!e.ac[c]) continue; if (e.vi[c]) bouger(e, c, k); else curseur(e, c); }
      chocs(e, k);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) coller(e, c);
      pieges(e, k);
      if (e.iq >= 0) { e.ti[e.iq]++; e.ri[e.iq]++; }
      for (c = 0; c < e.nc; c++) if (debout(e, c) && e.cu[c] === k) evenement(e, EV_DEBOUT, c, 0, 0);
      if (e.iq >= 0 && !e.pz && k >= e.tE) purger(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Virus transmis par une équipe (toutes manches) : départage les égalités.
  function passes(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.np[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis survie de toutes les manches, puis virus transmis) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = passes(e, t), b = passes(e, u);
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
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'purge' };
  }
