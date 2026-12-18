
  /* Banquise en Miettes — simulation, partie 3 : les robots pingouins.
     Un robot choisit régulièrement un glaçon où se tenir : solide, entouré de glace, plutôt vers le
     centre (la grande fonte part du bord), pas trop loin, pas trop entouré. Il ne voit une fissure que
     peu avant qu'elle cède (plus tôt s'il est fort) ; les plus forts vérifient le chemin et sautent
     par-dessus un glaçon d'eau. Pour se sauver, il saute quand la glace cède sous lui. Il glisse sur un
     adversaire, surtout quand celui-ci a l'eau dans le dos. Un poisson doré qu'il voit l'attire, d'autant
     plus qu'il est fort. Sa mémoire (e.rk, e.rt, e.rs, e.rex, e.rey)
     est dans l'état : tous les appareils le font jouer pareil. */

  // Le glaçon i est-il sûr pour un robot qui voit les fissures « reflexe » ticks avant qu'elles cèdent ?
  function sur(e, i, F, k) {
    if (i < 0 || !e.gm[i]) return false;
    var s = e.gs[i];
    if (s === G_SOLIDE) return true;
    if (s === G_FISSURE) return e.gt[i] - k > F.reflexe && !e.gp[i];
    return false;
  }

  // Ligne droite de (x0, y0) à (x1, y1) : 0 libre, 1 un passage d'eau à sauter (un glaçon), 2 bouchée.
  function chemin(e, x0, y0, x1, y1, F, k) {
    var dx = x1 - x0, dy = y1 - y0, l = TR.racineEntiere(dx * dx + dy * dy), n = Math.trunc(l / 400) + 1, eau = 0, trous = 0, pire = 0;
    for (var s = 1; s <= n; s++) {
      var i = tuile(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n));
      if (!sur(e, i, F, k) && (i < 0 || e.gs[i] !== G_FISSURE || e.gp[i])) {
        if (!eau) trous++;
        eau++;
        if (eau > pire) pire = eau;
      } else eau = 0;
    }
    if (!trous) return 0;
    return trous === 1 && pire * l <= n * 1300 ? 1 : 2;
  }

  function choisir(e, c, F, alea, k) {
    var NG = e.NG, m = (NG - 1) >> 1, ici = tuile(e, e.px[c], e.py[c]);
    var gx0 = ici >= 0 ? ici % NG : m, gy0 = ici >= 0 ? (ici / NG) | 0 : m, fonte = k >= e.tE;
    var meilleur = -1, note = -1e9, saut = 0;
    // Le poisson doré : un robot qui le veut le voit de plus loin que le reste de la banquise.
    var appat = e.pf >= 0 ? F.poisson : 0, pgx = appat ? e.pf % NG : -1, pgy = appat ? (e.pf / NG) | 0 : -1;
    var horsVue = appat && (abs(pgx - gx0) > F.vue || abs(pgy - gy0) > F.vue) && abs(pgx - gx0) <= F.vue + 4 && abs(pgy - gy0) <= F.vue + 4;
    for (var gy = Math.max(0, gy0 - F.vue); gy <= Math.min(NG - 1, gy0 + F.vue) + (horsVue ? 1 : 0); gy++) {
      for (var gx = Math.max(0, gx0 - F.vue); gx <= Math.min(NG - 1, gx0 + F.vue); gx++) {
        // Tour de plus (une seule case) : le glaçon du poisson, hors de la vue ordinaire.
        if (gy > Math.min(NG - 1, gy0 + F.vue)) { if (gx > Math.max(0, gx0 - F.vue)) break; }
        var i = gy > Math.min(NG - 1, gy0 + F.vue) ? e.pf : gy * NG + gx;
        if (!sur(e, i, F, k)) continue;
        var tx = i % NG, ty = (i / NG) | 0;
        var dx = tx - m, dy = ty - m, voisins = 0;
        for (var vy = -1; vy <= 1; vy++) for (var vx = -1; vx <= 1; vx++) {
          if ((vx || vy) && tx + vx >= 0 && tx + vx < NG && ty + vy >= 0 && ty + vy < NG && sur(e, i + vy * NG + vx, F, k)) voisins++;
        }
        var ex = tx - gx0, ey = ty - gy0, loin = TR.racineEntiere(100 * (ex * ex + ey * ey));
        var n = voisins * 10 - (dx * dx + dy * dy) * (fonte ? 6 : 2) - Math.trunc(loin * 6 / 10);
        if (i === ici) n += 12;
        // Le poisson vaut le détour, même au bord (sauf pendant la grande fonte).
        if (appat && i === e.pf) n += appat + (fonte ? 0 : (dx * dx + dy * dy) * 2);
        // Pas sur les pattes des autres (un peu moins quand c'est un coéquipier).
        for (var o = 0; o < e.nc; o++) {
          if (o === c || e.vi[o] !== V_GLACE) continue;
          var ox = e.px[o] - (tx - m) * TS, oy = e.py[o] - (ty - m) * TS;
          if (ox * ox + oy * oy < 1300 * 1300) n -= e.eq[o] === e.eq[c] ? 8 : 15;
        }
        n += alea(1 + Math.trunc(F.err / 20));
        var passe = 0;
        if (F.chemin && i !== ici) {
          var ct = centreTuile(e, i);
          passe = chemin(e, e.px[c], e.py[c], ct[0], ct[1], F, k);
          if (passe === 2 || (passe === 1 && (F.saut < 2 || !(e.fl & F_SAUT)))) continue;
          if (passe === 1) n -= 10;
        }
        if (n > note) { note = n; meilleur = i; saut = passe; }
      }
    }
    if (meilleur < 0) { e.rt[c] = -1; return; }
    if (meilleur !== e.rt[c]) {
      var p = centreTuile(e, meilleur), err = Math.min(300, F.err);
      e.rex[c] = p[0] + alea(2 * err + 1) - err;
      e.rey[c] = p[1] + alea(2 * err + 1) - err;
    }
    e.rt[c] = meilleur; e.rs[c] = saut;
  }

  // Un adversaire à pousser d'une glissade : [direction x, direction y] (× 100) ou null.
  function cibleGlissade(e, c, F, alea, k) {
    var meilleur = null, mieux = 1e9;
    for (var b = 0; b < e.nc; b++) {
      if (e.vi[b] !== V_GLACE || e.eq[b] === e.eq[c] || enLAir(e, b, k)) continue;
      var tx = e.px[b], ty = e.py[b];
      if (F.glisse >= 3) { tx += e.vx[b] * 4; ty += e.vy[b] * 4; }
      var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
      if (d < 2 * PR - 60 || d > 1500) continue;
      var ux = Math.trunc(dx * 1024 / d), uy = Math.trunc(dy * 1024 / d);
      if (F.glisse >= 2) {
        // L'eau dans son dos ?
        var derriere = eauSous(e, e.px[b] + Math.trunc(ux * 1300 / 1024), e.py[b] + Math.trunc(uy * 1300 / 1024));
        if (!derriere && !(F.glisse === 2 && alea(90) === 0)) continue;
        // Et moi, si je le rate, je finis où ?
        if (d > 900 && eauSous(e, e.px[c] + Math.trunc(ux * 1650 / 1024), e.py[c] + Math.trunc(uy * 1650 / 1024))) continue;
      } else if (alea(45)) continue;
      if (d < mieux) { mieux = d; meilleur = [Math.trunc(ux * 100 / 1024), Math.trunc(uy * 100 / 1024)]; }
    }
    return meilleur;
  }

  // Un adversaire en glissade arrive-t-il sur lui ?
  function menace(e, c, k) {
    for (var b = 0; b < e.nc; b++) {
      if (e.vi[b] !== V_GLACE || e.eq[b] === e.eq[c] || !glisse(e, b, k)) continue;
      var dx = e.px[c] - e.px[b], dy = e.py[c] - e.py[b];
      if (dx * dx + dy * dy > 900 * 900) continue;
      // Il vient vers lui (et ne le dépassera pas de côté).
      var p = dx * e.vx[b] + dy * e.vy[b], v2 = e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b];
      if (p <= 0 || !v2) continue;
      var cote = dx * e.vy[b] - dy * e.vx[b];
      if (Math.trunc(cote / TR.racineEntiere(v2)) < 2 * PR + 80 && Math.trunc(cote / TR.racineEntiere(v2)) > -2 * PR - 80) return true;
    }
    return false;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || e.vi[c] !== V_GLACE) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (enLAir(e, c, k) || e.et[c] > k || glisse(e, c, k)) return ordres;
    var ici = tuile(e, e.px[c], e.py[c]);
    // La glace cède sous lui : il y repense tout de suite.
    if (e.rt[c] >= 0 && !sur(e, e.rt[c], F, k)) e.rk[c] = k;
    if (ici >= 0 && e.gs[ici] === G_FISSURE && e.gt[ici] - k <= F.reflexe && e.rt[c] === ici) e.rk[c] = k;
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); choisir(e, c, F, alea, k); }

    // Vers le but.
    var jx = 0, jy = 0;
    if (e.rt[c] >= 0) {
      var dx = e.rex[c] - e.px[c], dy = e.rey[c] - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
      if (d > 140) {
        var mag = d >= 700 ? 100 : Math.max(30, Math.trunc(d * 100 / 700));
        jx = Math.trunc(dx * mag / d); jy = Math.trunc(dy * mag / d);
      }
    }
    // Pas un pas de plus vers l'eau (sauf saut prévu) : il freine (le tout petit pas toujours).
    var vu = F.saut >= 2 && (e.fl & F_SAUT);
    if ((jx || jy) && !(vu && e.rs[c] === 1)) {
      var ax = e.px[c] + Math.trunc(jx * 6), ay = e.py[c] + Math.trunc(jy * 6);
      if (eauSous(e, ax, ay) && (F.chemin || F.saut || alea(3))) { jx = 0; jy = 0; e.rk[c] = Math.min(e.rk[c], k + 2); }
    }
    jx = Math.trunc(jx / 5) * 5; jy = Math.trunc(jy / 5) * 5;

    var sauter = false;
    if ((e.fl & F_SAUT) && F.esquive && k >= e.sr[c] && menace(e, c, k)) sauter = true;
    if (!sauter && (e.fl & F_SAUT) && F.saut >= 1 && k >= e.sr[c]) {
      // Se sauver : son glaçon va céder.
      if (ici >= 0 && e.gs[ici] === G_FISSURE && e.gt[ici] - k <= 2 && (jx || jy) && (F.saut >= 2 || alea(2) === 0)) sauter = true;
      // Passer l'eau : il est au bord, face au passage.
      if (!sauter && vu && e.rs[c] === 1 && (jx || jy)) {
        var bx = e.px[c] + Math.trunc(jx * 5), by = e.py[c] + Math.trunc(jy * 5);
        var lx = e.px[c] + Math.trunc(jx * 14), ly = e.py[c] + Math.trunc(jy * 14);
        if (eauSous(e, bx, by) && !eauSous(e, lx, ly)) sauter = true;
      }
    }
    var glissade = null;
    if (!sauter && (e.fl & F_GLISSE) && F.glisse >= 1 && k >= e.gr[c]) glissade = cibleGlissade(e, c, F, alea, k);
    if (glissade) { jx = glissade[0]; jy = glissade[1]; }

    if (jx !== e.jx[c] || jy !== e.jy[c]) ordres.push([1, jx, jy]);
    if (sauter) ordres.push([2]);
    else if (glissade) ordres.push([3]);
    return ordres;
  }
