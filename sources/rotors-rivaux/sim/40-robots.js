
  // ==========================================================================
  // ROBOTS
  // Un robot réfléchit tous les periodeBot ticks : il choisit une cible (de temps en temps), un but (cible,
  // caisse, anneau, ballon), échappe aux dangers annoncés, puis pilote : il se met à la hauteur de sa cible
  // (manette verticale : le nez ne tourne pas), tourne le nez vers elle, vise avec la manette et tire.
  // Ses souvenirs (cible, erreur de visée, esquive) sont dans l'état (h.b) : tous les appareils les ont.
  //
  // PROFILS (NIV[k]) : 1 à 3 sont ceux des missions (rob: [3, 1]…, inchangés). Hors des missions (parties
  // libres, en ligne, survie), la DIFFICULTÉ choisie (config.niveau, ctl des robots : 1 facile, 2 moyen,
  // 3 difficile) prend le profil du dessous : facile -> 0 (le plus maladroit), moyen -> 1, difficile -> 2
  // (le niveau des robots en ligne avant les difficultés, décembre 2026).
  //   re délai de réaction (ticks), err erreur de visée (directions sur 64), anti anticipe la cible,
  //   esq esquive les tirs, dangers échappe aux dangers, bon va chercher les caisses, chauffe tir coupé à
  //   cette chauffe, f poussée en route, dist distance de combat (px), hesite un tir sur (hesite + 1) retenu,
  //   dis hasard ajouté au choix de la cible, bles vise d'abord le plus abîmé, roq roquettes et mines sans
  //   retenue, evite s'écarte d'un chef, hum malus d'un vrai joueur comme cible (s'acharne moins sur lui).
  // ==========================================================================
  var PERIODE_BOT = 2;
  var NIV = [
    { re: 44, err: 6, anti: 0, esq: 0, dangers: 0, bon: 0, chauffe: 70, f: 2, dist: 150, hesite: 2, dis: 500, bles: 0, roq: 0, evite: 0, hum: 260 },
    { re: 30, err: 4, anti: 0, esq: 0, dangers: 0, bon: 0, chauffe: 100, f: 3, dist: 170, hesite: 3, dis: 300, bles: 0, roq: 0, evite: 0, hum: 0 },
    { re: 14, err: 2, anti: 1, esq: 0, dangers: 1, bon: 1, chauffe: 92, f: 4, dist: 230, hesite: 0, dis: 0, bles: 0, roq: 1, evite: 1, hum: 0 },
    { re: 8, err: 0, anti: 1, esq: 1, dangers: 1, bon: 1, chauffe: 84, f: 4, dist: 260, hesite: 0, dis: 0, bles: 1, roq: 1, evite: 1, hum: 0 }];
  // Robots ennemis de la survie : mêmes profils, sans aller chercher les caisses (elles sont pour l'équipe).
  var NIV_ENNEMI = [];
  for (var niv_i = 0; niv_i < NIV.length; niv_i++) {
    var niv_c = {}, niv_cles = Object.keys(NIV[niv_i]);
    for (var niv_k = 0; niv_k < niv_cles.length; niv_k++) niv_c[niv_cles[niv_k]] = NIV[niv_i][niv_cles[niv_k]];
    niv_c.bon = 0;
    NIV_ENNEMI.push(niv_c);
  }

  // Profil d'un robot : le niveau d'une mission tel quel, la difficulté (1 à 3) un cran plus bas ailleurs.
  // Survie : les robots alliés (places sans joueur) gardent au moins le profil 1.
  function profil(e, c, niveau) {
    var n = niveau >= 1 && niveau <= 3 ? niveau : 2;
    if (e.mi) return n;
    if (e.sv && c < e.nc) return n > 1 ? n - 1 : 1;
    return n - 1;
  }

  function pxd(v) { return Math.floor(v / F); }

  // Couloir libre de rayon r entre deux points (px) : le centre et quatre points autour, tous les 12 px.
  function voieLibre(A, x1, y1, x2, y2, r) {
    var dx = x2 - x1, dy = y2 - y1, n = Math.floor((abs(dx) > abs(dy) ? abs(dx) : abs(dy)) / 12) + 1;
    for (var s = 0; s <= n; s++) {
      var x = x1 + Math.trunc(dx * s / n), y = y1 + Math.trunc(dy * s / n);
      if (roche(A, x, y) || (r && (roche(A, x + r, y) || roche(A, x - r, y) || roche(A, x, y + r) || roche(A, x, y - r)))) return false;
    }
    return true;
  }

  // Case voisine (8 voisins) la plus proche du but dans le champ d.
  function descendre(A, d, u) {
    var ux = u % A.nw, uy = (u / A.nw) | 0, best = -1, bv = d[u] >= 0 ? d[u] : 32000;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var vx = ux + dx, vy = uy + dy;
      if (vx < 0 || vy < 0 || vx >= A.nw || vy >= A.nh) continue;
      var v = vy * A.nw + vx;
      if (d[v] >= 0 && d[v] < bv) { bv = d[v]; best = v; }
    }
    return best;
  }

  // Direction (1 à 64) pour aller vers (gx, gy) : tout droit si le couloir est libre, sinon en suivant le champ
  // de distance (jusqu'à 5 cases d'avance, la plus lointaine qu'on voit).
  function cap(A, hx, hy, gx, gy, r) {
    if (voieLibre(A, hx, hy, gx, gy, r)) return dirVers(gx - hx, gy - hy);
    var d = champ(A, caseNav(A, gx, gy)), cur = caseNav(A, hx, hy), vue = -1, premiere = -1;
    for (var s = 0; s < 5; s++) {
      var v = descendre(A, d, cur);
      if (v < 0) break;
      cur = v;
      if (premiere < 0) premiere = v;
      var cc = centreNav(A, v);
      if (voieLibre(A, hx, hy, cc[0], cc[1], r - 2)) vue = v;
      if (!d[v]) break;
    }
    var cible = vue >= 0 ? vue : premiere;
    if (cible < 0) return dirVers(gx - hx, gy - hy);
    var c = centreNav(A, cible);
    return dirVers(c[0] - hx, c[1] - hy);
  }

  function cibleValide(e, c, t) { return t >= 0 && t < e.n && enVol(e.h[t]) && ennemis(e, c, t); }

  function choisirCible(e, c, A, hx, hy, N, alea) {
    var best = -1, bs = 0, chef = c === 0 && e.mi && MISSIONS[e.mi - 1].ob === OB_CHEF;
    for (var t = 0; t < e.n; t++) {
      if (!cibleValide(e, c, t)) continue;
      var g = e.h[t], gx = pxd(g.x), gy = pxd(g.y);
      var s = TR.racineEntiere(dist2(hx, hy, gx, gy));
      if (voieLibre(A, hx, hy, gx, gy, 0)) s -= 200;
      if (g.inv) s += 400;
      if (chef && g.ta) s -= 900;
      if (N.bles) s -= (g.pvm - g.pv) * 20;
      if (N.hum && t < e.ctl.length && e.ctl[t] === 0) s += N.hum;
      if (N.dis) s += alea(N.dis);
      if (best < 0 || s < bs) { best = t; bs = s; }
    }
    return best;
  }

  // Danger annoncé au-dessus ou autour de (hx, hy) ? Renvoie le sens horizontal pour s'en écarter (−1, 1), ou 0.
  function sensDanger(e, A, hx, hy) {
    var z = e.z, i;
    for (i = 0; i < z.st.length; i++) {
      var s = z.st[i], sx = A.stal[i][0];
      if ((s.e === 1 || (s.e === 0 && s.t)) && abs(hx - sx) < 34 && hy > A.stal[i][1]) return hx >= sx ? 1 : -1;
    }
    if (z.el.ph === 1 && abs(hx - z.el.x) < ECLAIR_LARGE + 22 && hy > z.el.y0 && hy < z.el.y1) return hx >= z.el.x ? 1 : -1;
    for (i = 0; i < z.ge.length; i++) {
      var g = z.ge[i], gx = A.events[i][0], gy = A.events[i][1];
      if (g.ph && abs(hx - gx) < GEYSER_LARGE + 24 && hy < gy && hy > gy - GEYSER_HAUT - 20) return hx >= gx ? 1 : -1;
    }
    return 0;
  }

  // Un tir adverse va-t-il me toucher dans les 10 prochains ticks ? Renvoie le sens vertical pour l'esquiver.
  function sensEsquive(e, c, hx, hy) {
    for (var k = 0; k < e.p.length; k++) {
      var p = e.p[k];
      if (!ennemis(e, p.c, c)) continue;
      var rx = pxd(p.x) - hx, ry = pxd(p.y) - hy;
      if (rx * rx + ry * ry > 200 * 200) continue;
      var vx = p.vx, vy = p.vy, v2 = vx * vx + vy * vy;
      if (!v2) continue;
      // instant (en ticks × F) du plus proche passage : −(r·v)/|v|², en px et sous-pixels mêlés : r en px, v en 1/F px
      var tt = -Math.trunc((rx * vx + ry * vy) * F / v2);
      if (tt < 0 || tt > 10) continue;
      var qx = rx + Math.trunc(vx * tt / F), qy = ry + Math.trunc(vy * tt / F);
      if (qx * qx + qy * qy < 26 * 26) return qy >= 0 ? -1 : 1;
    }
    return 0;
  }

  function bot(e, c, niveau, alea) {
    if (!(c >= 0 && c < (e.sv ? e.nc : e.n))) return [];
    return piloter(e, c, NIV[profil(e, c, niveau)], alea);
  }

  // Ordres d'un robot de profil N pour l'hélico c (un camp, ou un robot ennemi de la survie).
  function piloter(e, c, N, alea) {
    var h = e.h[c], o = [];
    if (e.ph !== PH_JEU || !enVol(h)) {
      if (h.ti) o.push([O_TIRER, 0]);
      return o;
    }
    var A = arene(e.ar[e.m]), i;
    var b = h.b;
    if (!b) b = h.b = { c: -1, t: 0, e: 0, s: 0, sd: 0, x: 0, y: 0, k: 0 };
    var rv = h.ta ? 26 : 16;
    var hx = pxd(h.x), hy = pxd(h.y);
    b.t -= PERIODE_BOT;
    if (b.t <= 0 || !cibleValide(e, c, b.c)) {
      b.t = N.re + alea(N.re);
      b.c = choisirCible(e, c, A, hx, hy, N, alea);
      b.e = N.err ? alea(2 * N.err + 1) - N.err : 0;
    }
    var dir = 0, force = 0, tir = 0, bonus = 0;
    var gx = -1, gy = -1;                       // but où aller (px), quand on ne combat pas
    var tx = -1, ty = -1, tvx = 0, tvy = 0, fixe = 0, tch = 0;

    // Objectifs d'une mission (le camp 0 seulement : un robot qui joue à la place du joueur, dans les essais).
    if (c === 0 && e.ob) {
      if (e.ob.t === OB_ANNEAUX && e.ob.i < e.ob.l.length) { gx = e.ob.l[e.ob.i][0]; gy = e.ob.l[e.ob.i][1]; }
      else if (e.ob.t === OB_BALLONS) {
        var bd = -1;
        for (i = 0; i < e.ob.l.length; i++) {
          var dd = dist2(hx, hy, e.ob.l[i][0], e.ob.l[i][1]);
          if (bd < 0 || dd < bd) { bd = dd; tx = e.ob.l[i][0]; ty = e.ob.l[i][1]; fixe = 1; }
        }
      }
    }
    if (b.c >= 0 && !fixe) {
      var t = e.h[b.c], cx0 = pxd(t.x), cy0 = pxd(t.y), d2 = dist2(hx, hy, cx0, cy0);
      // Pendant les anneaux, on ne se bat que contre un adversaire tout proche.
      if (gx < 0 || d2 < 260 * 260) { tx = cx0; ty = cy0; tvx = t.vx; tvy = t.vy; tch = t.ta; gx = -1; }
    }
    // Caisses : un robot malin va chercher une caisse proche si rien ne presse.
    if (N.bon && e.cx.length && !fixe) {
      var occupe = tx >= 0 && dist2(hx, hy, tx, ty) < 300 * 300;
      var faible = h.pv * 2 < h.pvm;
      if (!occupe || faible) {
        var best = -1, bv = 0;
        for (i = 0; i < e.cx.length; i++) {
          var pc = A.caisses[e.cx[i].s], dc = dist2(hx, hy, pc[0], pc[1]);
          if (dc < (faible ? 700 * 700 : 420 * 420) && (best < 0 || dc < bv)) { best = i; bv = dc; }
        }
        if (best >= 0 && (gx < 0 || faible)) { gx = A.caisses[e.cx[best].s][0]; gy = A.caisses[e.cx[best].s][1]; tx = faible ? -1 : tx; }
      }
    }

    // Combat : à vue, se mettre à hauteur, tourner le nez, viser, tirer.
    var engage = 0;
    if (tx >= 0) {
      var dx = tx - hx, dy = ty - hy, dist = TR.racineEntiere(dx * dx + dy * dy);
      var vue = dist < 680 && voieLibre(A, hx + h.fa * 16, hy, tx, ty, 3);
      if (vue && (gx < 0 || dist < 300)) {
        engage = 1;
        var ax = tx, ay = ty;
        if (N.anti) {
          var tt = Math.trunc(dist * F / V_BALLE);
          ax += Math.trunc(tvx * tt / F); ay += Math.trunc(tvy * tt / F);
        }
        var adx = ax - hx, ady = ay - hy;
        if (dist < 100 && !fixe && b.s <= 0) {
          // Trop près : s'écarter de côté (du côté où il y a de la place), puis se retourner.
          var cote = hx !== tx ? (hx > tx ? 1 : -1) : (hx * 2 < A.W ? 1 : -1);
          if (roche(A, hx + cote * 90, hy)) cote = -cote;
          b.s = 10; b.sd = cote > 0 ? 1 : 33;
        } else if (adx * h.fa <= 0 && abs(adx) > 24) { dir = adx > 0 ? 1 : 33; force = dist < 120 ? 0 : 1; }
        else {
          var vise = dirVers(adx, ady) - 1, base = h.fa > 0 ? 0 : 32, ec = ((vise - base + 96) % 64) - 32;
          if (abs(ec) > TILT) { dir = ady > 0 ? 17 : 49; force = abs(ady) > 120 ? 4 : 2; }
          else {
            dir = (vise + b.e + 64) % 64 + 1;
            force = fixe ? (dist > 260 ? 2 : 0) : dist > N.dist + 90 ? 3 : dist > N.dist ? 1 : 0;
            tir = 1;
          }
          if (abs(ec) <= TILT + 3 && dist < 520) tir = 1;
        }
        if (h.ch >= N.chauffe || h.sc) tir = 0;
        if (N.hesite && alea(N.hesite + 1) === 0) tir = 0;
        if (tir && h.bo === B_ROQUETTE && dist < 520 && !fixe && (N.roq || h.ta || alea(6) === 0)) bonus = 1;
        if (h.bo === B_MINE && dist < 230 && !fixe && (N.roq || alea(6) === 0)) bonus = 1;
        if (tch && N.evite && dist < 150) { dir = ady > 0 ? 49 : 17; force = 4; }   // ne pas coller un chef
      } else if (gx < 0) { gx = tx; gy = ty; }
    }
    if (!engage) {
      if (gx < 0) {
        // Rien en vue : traverser l'arène vers son centre, ou rester en place un instant.
        gx = A.W >> 1; gy = A.H >> 1;
      }
      var dg = TR.racineEntiere(dist2(hx, hy, gx, gy));
      if (dg > 26) { dir = cap(A, hx, hy, gx, gy, rv); force = dg > 110 ? N.f : 2; }
      else { dir = h.fa > 0 ? 1 : 33; force = 0; }
    }

    // Échapper aux dangers annoncés, esquiver les tirs (garde le cap pendant quelques ticks).
    // Coincé (presque immobile malgré la manette) : une direction au hasard un moment.
    if ((b.k += PERIODE_BOT) >= 30) {
      if (force && h.f && dist2(hx, hy, b.x, b.y) < 144 && b.s <= 0) { b.s = 12; b.sd = 1 + alea(64); }
      b.k = 0; b.x = hx; b.y = hy;
    }
    if (b.s > 0) b.s -= PERIODE_BOT;
    else {
      var sd = N.dangers ? sensDanger(e, A, hx, hy) : 0;
      if (sd) { b.s = 14; b.sd = sd > 0 ? 1 : 33; }
      else if (N.esq) {
        var sv = sensEsquive(e, c, hx, hy);
        if (sv) { b.s = 6; b.sd = sv < 0 ? 49 : 17; }
      }
    }
    if (b.s > 0) { dir = b.sd; force = 4; }

    if (!dir) force = 0;
    if (dir !== h.d || force !== h.f) o.push([O_PILOTER, dir, force]);
    if (tir !== h.ti) o.push([O_TIRER, tir]);
    if (bonus) o.push([O_BONUS]);
    return o;
  }
