  /* Noyau Néon — simulation, partie 2 : la partie.
     Repère : centre du toit en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre ; le toit est
     un carré de demi-côté e.HS bordé d'un parapet. Pendant pas() et ordre(), le tick en cours de calcul vaut
     e.k + 1 (le moteur pose e.k après le pas). */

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

  // --- Le toit -------------------------------------------------------------------------------------
  // Obstacles en unités, à plat : [sorte, x, y, a, b, objet] par obstacle (sorte 0 : boîte de demi-côtés a et b ;
  // 1 : cylindre de rayon a ; objet : indice dans OBJETS, pour la scène).
  var OBJETS = ['clim', 'cheminee', 'citerne', 'verriere', 'mat', 'caisse', 'bac', 'arbre', 'projecteur', 'balise', 'enseigne'];
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  function batirToit(e) {
    var def = FORMES[e.ca], H = e.HS, ob = [], zp = [], i, q;
    for (i = 0; i < def.length; i++) {
      var f = def[i];
      for (q = 0; q < 4; q++) {
        var p = tourner(f[1], f[2], q), a = f[3], b = f[4];
        if (f[0] === 'b' && (q & 1)) { a = f[4]; b = f[3]; }
        ob.push(f[0] === 'b' ? 0 : 1, Math.trunc(p[0] * H / 1000), Math.trunc(p[1] * H / 1000), Math.trunc(a * H / 1000), Math.trunc(b * H / 1000), OBJETS.indexOf(f[5]));
      }
    }
    e.ob = ob;
    // Places de la zone : celles dont le cœur (60 % du rayon) ne touche aucun obstacle, sans doublon.
    for (i = 0; i < ZONES.length; i++) {
      for (q = 0; q < 4; q++) {
        var z = tourner(Math.trunc(ZONES[i][0] * H / 1000), Math.trunc(ZONES[i][1] * H / 1000), q), deja = false;
        for (var j = 0; j < zp.length; j += 2) if (zp[j] === z[0] && zp[j + 1] === z[1]) deja = true;
        if (!deja && libre(e, z[0], z[1], Math.trunc(e.zr * 6 / 10))) zp.push(z[0], z[1]);
      }
    }
    e.zp = zp;
  }

  // Le cercle (x, y, r) est-il dans le toit, sans toucher d'obstacle ?
  function libre(e, x, y, r) {
    var H = e.HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(e, x, y, r);
  }
  // Le cercle (x, y, r) ne touche-t-il aucun obstacle (le parapet n'est pas compté) ?
  function sansObstacle(e, x, y, r) {
    var ob = e.ob;
    for (var i = 0; i < ob.length; i += 6) {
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
    var i = dirPlace(e.np8, s), r = Math.trunc(DEPART * e.HS / 1000);
    return [Math.trunc(TR.cosinus(i) * r / 1024), Math.trunc(TR.sinus(i) * r / 1024)];
  }

  // --- Corps : déplacement, obstacles, charge et culbute ------------------------------------------
  // (Section commune aux jeux de fête où l'on court sur un sol plat : elle ne lit que px, py, vx, vy, jx, jy,
  // dx, dy, ch, cr, cu, ac, ob, HS, et appelle vitesseMax(e, c). Elle peut être reprise telle quelle.)

  // Pousse le cercle (x, y, r) hors des obstacles et dans le toit. Résultat dans SORTIE : x, y, et la
  // normale du dernier contact (× 1024 ; 0, 0 sans contact).
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(e, x, y, r) {
    var ob = e.ob, nx = 0, ny = 0, H = e.HS - r;
    for (var i = 0; i < ob.length; i += 6) {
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
  // Un coureur contre les obstacles et le parapet : il glisse le long, sans rebondir.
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

  function bouger(e, c, k) {
    if (enCulbute(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * 13 / 16); e.vy[c] = Math.trunc(e.vy[c] * 13 / 16); }
    else if (!enCharge(e, c, k)) {
      var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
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
  // Coup d'épaule : b culbute dans le sens de la charge de a (u : direction × 1024).
  function culbuter(e, b, ux, uy, k) {
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cr[b] = k + CULBUTE + ETOURDI;
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vy[b] = Math.trunc(uy * CULBUTE_VIT / 1024);
  }
  // --- Fin des corps ---

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    batirToit(e);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cu[c] = 0; e.im[c] = 0;
      e.rk[c] = 0; e.rc[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Regarde vers le centre.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
    }
    for (var t = 0; t < CAMPS; t++) e.ms[t] = 0;
    // Le noyau attend sur son socle, au centre, jusqu'à « Partez ! ».
    e.nq = -1; e.nx = 0; e.ny = 0; e.nvx = 0; e.nvy = 0; e.na = 1e9; e.nd = -1; e.ns = 1;
    e.zi = -1; e.zn = -1; e.zt = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur; e.na = k;
    e.zt = e.fl & F_ZONE ? k + ZONE_PREMIERE : 0;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : RANG_POINTS trophées par équipe qui a marqué moins de points (à égalité, le même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? e.ms[t] : 0; }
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

  // --- Zone de puissance ---------------------------------------------------------------------------
  // Une zone à la fois : la prochaine est annoncée ZONE_ANNONCE ticks avant de s'allumer (jamais à la même place).
  function zone(e, alea, k) {
    if (!e.zt || !e.zp.length) return;
    if (e.zn < 0 && k >= e.zt - ZONE_ANNONCE) {
      var n = e.zp.length >> 1, i = alea(n);
      if (i === e.zi && n > 1) i = (i + 1 + alea(n - 1)) % n;
      e.zn = i;
      evenement(e, EV_ANNONCE, i, 0, 0);
    }
    if (k >= e.zt) {
      e.zi = e.zn; e.zn = -1; e.zt = k + ZONE_DUREE;
      evenement(e, EV_ZONE, e.zi, 0, 0);
    }
  }
  function dansZone(e, x, y) {
    if (e.zi < 0) return false;
    var dx = x - e.zp[2 * e.zi], dy = y - e.zp[2 * e.zi + 1];
    return dx * dx + dy * dy < e.zr * e.zr;
  }

  // --- Coureurs ------------------------------------------------------------------------------------
  function vitesseMax(e, c) {
    var v = VMAX, f = forceDe(e, c);
    if (f) v = Math.trunc(v * FORCES[f].v / 100);
    if (e.nq === c) v = Math.trunc(v * PORTEUR / 100);
    return v;
  }

  // Le noyau échappe à c, qui vient d'être chargé : il roule dans le sens de la charge (u × 1024), un peu dévié.
  function lacher(e, c, ux, uy, k, alea) {
    var dev = alea(41) - 20, dx = ux - Math.trunc(uy * dev / 100), dy = uy + Math.trunc(ux * dev / 100), l = TR.racineEntiere(dx * dx + dy * dy) || 1;
    e.nq = -1; e.nd = c; e.ns = 0;
    e.nx = e.px[c]; e.ny = e.py[c];
    e.nvx = Math.trunc(dx * ROULE_VIT / l); e.nvy = Math.trunc(dy * ROULE_VIT / l);
    e.na = k + PRISE_ATTENTE;
  }
  function prendre(e, c, k, de, passe) {
    var vol = de >= 0 && e.eq[de] !== e.eq[c] ? 1 : 0;
    e.nq = c; e.im[c] = k + IMMUNITE; e.nvx = 0; e.nvy = 0; e.ns = 0;
    e.nx = e.px[c]; e.ny = e.py[c];
    if (!passe) e.npr[c]++;   // reprendre le noyau à un coéquipier ne compte pas comme une prise
    if (vol) e.nvo[c]++;
    evenement(e, EV_PRIS, c, de, vol);
  }

  // a, en pleine charge, touche b.
  function toucher(e, a, b, k, alea) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vy[a] * e.vy[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), uy = Math.trunc(e.vy[a] * 1024 / l);
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vy[a] = Math.trunc(e.vy[a] / 4);
    if (e.eq[a] === e.eq[b]) {
      // Coéquipier : rien, sauf s'il porte le noyau (on le lui prend, en douceur).
      if (e.nq === b) { e.nq = -1; prendre(e, a, k, b, true); evenement(e, EV_PASSE, a, b, 0); }
      return;
    }
    if (e.nq === b && k < e.im[b]) {
      // Il vient de l'attraper : la charge rebondit sur lui.
      e.vx[a] = -Math.trunc(ux * 90 / 1024); e.vy[a] = -Math.trunc(uy * 90 / 1024);
      evenement(e, EV_BOUCLIER, a, b, 0);
      return;
    }
    if (enCharge(e, b, k) && e.rcible === a) {
      // Deux charges de face : les deux culbutent.
      culbuter(e, a, -ux, -uy, k); culbuter(e, b, ux, uy, k);
      e.nh[a]++; e.nh[b]++;
      evenement(e, EV_DOUBLE, a, b, 0);
      return;
    }
    var porteur = e.nq === b;
    culbuter(e, b, ux, uy, k);
    e.nh[a]++;
    if (porteur) { lacher(e, b, ux, uy, k, alea); e.nf[a]++; }
    evenement(e, EV_CHOC, a, b, porteur ? 1 : 0);
  }

  // Le coureur le plus proche que la charge de a touche à ce tick (−1 : aucun). Un coéquipier n'arrête la
  // charge que s'il porte le noyau.
  function cibleTouchee(e, a, k) {
    var cible = -1, mieux = (2 * PR + TOUCHE) * (2 * PR + TOUCHE);
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !e.ac[b] || enCulbute(e, b, k)) continue;
      if (e.eq[b] === e.eq[a] && e.nq !== b) continue;
      var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }

  function chocs(e, k, alea) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un coureur. L'ordre des camps tourne à chaque tick : quand deux
    // charges arrivent ensemble sur le porteur, aucun numéro de camp n'est avantagé.
    for (var i = 0; i < e.nc; i++) {
      a = (i + k) % e.nc;
      if (!e.ac[a] || !enCharge(e, a, k) || enCulbute(e, a, k)) continue;
      var cible = cibleTouchee(e, a, k);
      if (cible < 0) continue;
      e.rcible = enCharge(e, cible, k) ? cibleTouchee(e, cible, k) : -1;
      toucher(e, a, cible, k, alea);
    }
    e.rcible = -1;
    // Puis on écarte ceux qui se chevauchent (bousculade molle, sans culbute).
    var R2 = 4 * PR * PR;
    for (a = 0; a < e.nc; a++) {
      if (!e.ac[a]) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!e.ac[b]) continue;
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

  // Le noyau : porté, il suit son porteur ; lâché, il roule, rebondit, et le premier qui le touche l'attrape.
  function noyau(e, k) {
    if (e.nq >= 0) { e.nx = e.px[e.nq]; e.ny = e.py[e.nq]; return; }
    if (e.nvx || e.nvy) {
      e.nx += e.nvx; e.ny += e.nvy;
      e.nvx = Math.trunc(e.nvx * ROULE_FREIN / 16); e.nvy = Math.trunc(e.nvy * ROULE_FREIN / 16);
      if (abs(e.nvx) < 8 && abs(e.nvy) < 8) { e.nvx = 0; e.nvy = 0; }
      var s = sortir(e, e.nx, e.ny, NR);
      e.nx = s.x; e.ny = s.y;
      if (s.nx || s.ny) {
        var vn = Math.trunc((e.nvx * s.nx + e.nvy * s.ny) / 1024);
        if (vn < 0) {
          e.nvx -= Math.trunc(vn * s.nx * 17 / 10240); e.nvy -= Math.trunc(vn * s.ny * 17 / 10240);
          if (-vn > 40) evenement(e, EV_REBOND, -vn, 0, 0);
        }
      }
    }
    if (k < e.na) return;
    // Le plus proche l'attrape ; à égalité, l'ordre des camps tourne à chaque tick (aucun numéro avantagé).
    var qui = -1, mieux = (PR + NR) * (PR + NR);
    for (var i = 0; i < e.nc; i++) {
      var c = (i + k) % e.nc;
      if (!e.ac[c] || enCulbute(e, c, k)) continue;
      var dx = e.px[c] - e.nx, dy = e.py[c] - e.ny, d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; qui = c; }
    }
    if (qui >= 0) prendre(e, qui, k, e.ns ? -1 : e.nd);
  }

  // Points : le porteur marque 1 par tick (20 par seconde, affichés « 1 point par seconde »), le double dans la zone.
  function marquer(e) {
    var c = e.nq;
    if (c < 0) return;
    var p = dansZone(e, e.px[c], e.py[c]) ? 2 : 1;
    e.sc[c] += p; e.ms[e.eq[c]] += p; e.ps[c]++;
    if (p === 2) e.pz[c]++;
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
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, HS: demiCote(n), zr: Math.trunc(demiCote(n) * ZONE_PART / 1000),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_ZONE,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      ob: [], zp: [], zi: -1, zn: -1, zt: 0,
      nq: -1, nx: 0, ny: 0, nvx: 0, nvy: 0, na: 0, nd: -1, ns: 1, rcible: -1,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      ch: z8(0), cr: z8(0), cu: z8(0), im: z8(0),
      sc: z8(0), ms: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      ps: z8(0), pz: z8(0), npr: z8(0), nvo: z8(0), nh: z8(0), nf: z8(0), nb: z8(0),
      rk: z8(0), rc: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Toits des manches : la carrière impose le sien ; en ligne, trois toits différents.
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
    if (o[0] === 2) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function charger(e, c, k) {
    if (e.ph !== 1 || e.nq === c || k < e.cr[c] || enCulbute(e, c, k) || enCharge(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && !enCharge(e, camp, k) && !enCulbute(e, camp, k)) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) charger(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      zone(e, alea, k);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) bouger(e, c, k);
      chocs(e, k, alea);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) coller(e, c);
      noyau(e, k);
      marquer(e);
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.cu[c] === k) evenement(e, EV_DEBOUT, c, 0, 0);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Noyaux attrapés par une équipe (toutes manches) : départage les égalités.
  function pris(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.npr[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis points de toutes les manches, puis noyaux attrapés) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = pris(e, t), b = pris(e, u);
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
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'temps' };
  }
