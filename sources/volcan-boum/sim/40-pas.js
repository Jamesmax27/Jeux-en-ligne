
  // --- Ordres des joueurs ---------------------------------------------------------
  // [1, dir] : se déplacer (dir de 0 à 15, sens trigonométrique depuis l'axe x) ou s'arrêter (−1).
  // [2, x, y] : lancer sa bombe vers le point (x, y) ; la distance est ramenée à la portée.
  function valide(e, c, o) {
    var f = e.f[c];
    if (!f || c >= e.n || !f.v || (e.ph !== 0 && e.ph !== 1)) return false;
    if (o[0] === 1) return o.length === 2 && o[1] >= -1 && o[1] <= 15;
    if (o[0] === 2) return o.length === 3 && e.ph === 1 && f.b > 0 && f.kt === 0;
    return false;
  }

  function porteeMax(e) { return div(C.porteeMax * e.s, 1024); }

  // Point d'arrivée d'un lancer de f vers (x, y), ramené entre la portée minimale et maximale.
  function pointDeLancer(e, f, x, y) {
    var dx = x - f.x, dy = y - f.y, d = racine(dx * dx + dy * dy), pm = porteeMax(e);
    var L = d < C.porteeMin ? C.porteeMin : d > pm ? pm : d;
    if (d < 1) return [f.x + div(L * cs(f.d), 1024), f.y + div(L * sn(f.d), 1024)];
    return [f.x + div(dx * L, d), f.y + div(dy * L, d)];
  }

  function ordre(e, c, o) {
    var f = e.f[c];
    if (o[0] === 1) { f.m = o[1]; return; }
    var p = pointDeLancer(e, f, o[1], o[2]), gros = f.b === 2;
    e.bv.push({ i: e.ni++, o: c, x0: f.x, y0: f.y, x: p[0], y: p[1], k0: e.t, ke: e.t + (gros ? C.volGrosse : C.vol), g: gros ? 1 : 0 });
    f.d = dirVers(p[0] - f.x, p[1] - f.y);
    f.b = 0; f.cd = C.delaiRamasse; f.ln++;
    sortie('lance', c, gros ? 1 : 0);
  }

  // --- Un tick ---------------------------------------------------------------------
  function humainDebout(e) {
    for (var i = 0; i < e.n; i++) if (e.f[i].v && e.ctl && e.ctl[i] === 0) return true;
    return false;
  }
  function humainPresent(e) {
    for (var i = 0; i < e.n; i++) if (e.ctl && e.ctl[i] === 0) return true;
    return false;
  }

  function pas(e, alea) {
    if (e.ph === 3) return;
    if (e.ph === 0) {
      if (--e.tp > 0) return;
      e.ph = 1; e.t = 0; e.h0 = humainPresent(e) ? 1 : 0;
      sortie('partez', e.r);
      return;
    }
    if (e.ph === 2) {
      if (--e.tp > 0) return;
      nouvelleManche(e, alea);
      sortie('manche', e.r);
      return;
    }
    var t = ++e.t, n = e.n, F = e.f, i, j, k, f;

    // Manche avec de vrais joueurs dont plus aucun n'est debout : l'île s'effondre tout de suite.
    var presse = 0;
    if (e.h0 && e.te > t && !humainDebout(e)) { e.te = t; presse = 1; }
    if (t === e.te - C.effondrementAnnonce) sortie('annonceEffondrement');
    if (t === e.te) sortie('effondrement', presse);
    e.er = erosion(e, t);
    var mt = maree(e, t);
    if (mt > 0 && e.mt === 0) sortie('maree');
    if (e.ma && t >= C.maree.debut && (t - C.maree.debut) % C.maree.periode === 0) sortie('annonceMaree');
    e.mt = mt;

    // 1. déplacements et reculs (aucune collision entre combattants)
    var lim = rayonIle(e) + 2048;
    for (i = 0; i < n; i++) {
      f = F[i];
      if (!f.v) continue;
      if (f.cd > 0) f.cd--;
      if (f.kt > 0) {
        f.x += div(f.kx * f.kt, C.reculTicks); f.y += div(f.ky * f.kt, C.reculTicks); f.kt--;
      } else if (f.m >= 0) {
        var dm = f.m * 4;
        f.x += div(C.vitesse * cs(dm), 1024); f.y += div(C.vitesse * sn(dm), 1024); f.d = dm;
      }
      f.x = borne(f.x, -lim, lim); f.y = borne(f.y, -lim, lim);
    }

    // 2. ramassage (le premier servi change à chaque tick : aucune place n'est favorisée)
    var r2 = C.ramasse * C.ramasse;
    for (k = 0; k < n; k++) {
      i = (k + t) % n; f = F[i];
      if (!f.v || f.b || f.cd > 0) continue;
      var meilleure = -1, md = r2 + 1;
      for (j = 0; j < e.bs.length; j++) {
        var dd = dist2(f.x, f.y, e.bs[j].x, e.bs[j].y);
        if (dd < md) { md = dd; meilleure = j; }
      }
      if (meilleure >= 0) {
        var pris = e.bs.splice(meilleure, 1)[0];
        f.b = pris.g ? 2 : 1; f.tp = t;
        sortie('ramasse', i, pris.i);
      }
    }

    // 3. bombes qui arrivent : cratère, souffle
    for (j = 0; j < e.bv.length;) {
      if (e.bv[j].ke > t) { j++; continue; }
      exploser(e, e.bv.splice(j, 1)[0], alea);
    }

    // 4. fumerolles : une bombe de plus au sol
    if (t >= e.pa) {
      e.pa = t + intervalleApparition(e);
      if (e.bs.length < maxAuSol(e)) {
        var p = placeBombe(e, alea);
        if (p) { e.bs.push({ i: e.ni++, x: p[0], y: p[1], g: e.gb && alea(C.grosse) === 0 ? 1 : 0 }); sortie('fumerolle', p[0], p[1]); }
      }
    }

    // 5. éruption du lac central
    if (e.eu) {
      if (t === e.eu - C.eruptionAnnonce) sortie('annonceEruption');
      if (t >= e.pe && t >= e.eu) {
        e.pe = t + intervalleEruption(e, t);
        var cible = null;
        if (alea(2) === 0) cible = pointAuHasard(e, alea, 0);
        else {
          var debout = [];
          for (i = 0; i < n; i++) if (F[i].v) debout.push(i);
          if (debout.length) {
            var vise = F[debout[alea(debout.length)]], a = alea(64), rr = alea(C.eruptionPres + 1);
            cible = [vise.x + div(rr * cs(a), 1024), vise.y + div(rr * sn(a), 1024)];
          }
        }
        if (cible) {
          e.bv.push({ i: e.ni++, o: -1, x0: 0, y0: 0, x: cible[0], y: cible[1], k0: t, ke: t + C.volEruption, g: 2 });
          sortie('volcan', cible[0], cible[1]);
        }
      }
    }

    // 6. dalles fissurées : fissurées au premier passage, effondrées 1,5 s plus tard
    if (e.dl.length) {
      var rd2 = C.dalles.rayon * C.dalles.rayon;
      for (j = 0; j < e.dl.length;) {
        if (e.dl[j + 2] === 0) {
          for (i = 0; i < n; i++) {
            if (F[i].v && dist2(F[i].x, F[i].y, e.dl[j], e.dl[j + 1]) < rd2) { e.dl[j + 2] = t + C.dalles.delai; sortie('fissure', e.dl[j], e.dl[j + 1]); break; }
          }
        } else if (t >= e.dl[j + 2]) {
          e.c.push(e.dl[j], e.dl[j + 1], C.dalles.rayon);
          sortie('dalle', e.dl[j], e.dl[j + 1]);
          e.dl.splice(j, 3);
          continue;
        }
        j += 3;
      }
    }

    // 7. chutes : un combattant tombe dès que le point sous ses pieds n'est plus du sol
    var tombes = [];
    for (i = 0; i < n; i++) {
      f = F[i];
      if (!f.v || sol(e, f.x, f.y, 0)) continue;
      f.v = 0; f.m = -1; f.b = 0; f.kt = 0; f.kx = 0; f.ky = 0; f.tc = t;
      if (f.lk >= 0 && f.lk !== i && t - f.lt <= C.eliminationDelai) F[f.lk].el++;
      tombes.push(i);
      sortie('chute', i);
    }
    for (j = e.bs.length - 1; j >= 0; j--) if (!sol(e, e.bs[j].x, e.bs[j].y, 0)) { sortie('perdue', e.bs[j].x, e.bs[j].y); e.bs.splice(j, 1); }

    // 8. rangs, fin de manche
    var deboutN = 0;
    for (i = 0; i < n; i++) if (F[i].v) deboutN++;
    for (k = 0; k < tombes.length; k++) F[tombes[k]].rg = deboutN + 1;   // tombés ensemble : ex æquo
    if (deboutN <= 1) {
      for (i = 0; i < n; i++) {
        f = F[i];
        if (f.v) f.rg = 1;
        f.p += n - f.rg;
        if (f.rg === 1) f.vm++;
        f.rd = f.rg;
      }
      if (e.r < e.mx) { e.ph = 2; e.tp = C.entreManches; } else e.ph = 3;
      sortie('finManche', e.r);
    }
  }

  function intervalleEruption(e, t) {
    var a = C.eruptionPasDebut, b = C.eruptionPasFin, d = C.eruptionMontee - e.eu;
    var v = d > 0 ? a - div((a - b) * borne(t - e.eu, 0, d), d) : b;
    return borne(div(v * 4, nPlus(e)), 4, 200);
  }

  // Place d'une nouvelle bombe : du sol à 1 m d'un bord, loin des combattants et des autres bombes.
  function placeBombe(e, alea) {
    var lc = C.loinCombattant * C.loinCombattant;
    for (var n = 0; n < C.essaisPlace; n++) {
      var p = pointAuHasard(e, alea, C.loinBord);
      if (!p) return null;
      var ok = true, i;
      for (i = 0; i < e.n && ok; i++) if (e.f[i].v && dist2(p[0], p[1], e.f[i].x, e.f[i].y) < lc) ok = false;
      for (i = 0; i < e.bs.length && ok; i++) if (dist2(p[0], p[1], e.bs[i].x, e.bs[i].y) < 65536) ok = false;
      for (i = 0; i < e.dl.length && ok; i += 3) if (dist2(p[0], p[1], e.dl[i], e.dl[i + 1]) < 160000) ok = false;
      if (ok) return p;
    }
    return null;
  }

  // Explosion d'une bombe : cratère définitif, bombes au sol emportées, souffle sur les combattants.
  function exploser(e, b, alea) {
    var gros = b.g === 1, rc = gros ? C.cratereGros : C.cratere, rs = gros ? C.souffleGros : C.souffle;
    e.c.push(b.x, b.y, rc);
    sortie('boum', b.x, b.y, b.g, b.o);
    var j;
    for (j = e.bs.length - 1; j >= 0; j--) if (dist2(b.x, b.y, e.bs[j].x, e.bs[j].y) < rc * rc) { sortie('perdue', e.bs[j].x, e.bs[j].y); e.bs.splice(j, 1); }
    for (j = e.dl.length - 3; j >= 0; j -= 3) if (dist2(b.x, b.y, e.dl[j], e.dl[j + 1]) < rc * rc) e.dl.splice(j, 3);
    for (var i = 0; i < e.n; i++) {
      var f = e.f[i];
      if (!f.v) continue;
      var dx = f.x - b.x, dy = f.y - b.y, d2 = dx * dx + dy * dy;
      if (d2 >= rs * rs) continue;
      var d = racine(d2);
      var force = d <= rc ? C.recul : div(C.recul * (rs - d), rs - rc);
      var ux, uy;
      if (d < 8) { var a = alea(64); ux = cs(a); uy = sn(a); }
      else { ux = div(dx * 1024, d); uy = div(dy * 1024, d); }
      var restex = f.kt > 0 ? div(f.kx * f.kt, C.reculTicks) : 0, restey = f.kt > 0 ? div(f.ky * f.kt, C.reculTicks) : 0;
      f.kx = restex + div(force * ux, 1024); f.ky = restey + div(force * uy, 1024); f.kt = C.reculTicks;
      if (b.o >= 0 && b.o !== i) { f.so++; f.sm++; f.lk = b.o; f.lt = e.t; e.f[b.o].lh++; }
      sortie('souffle', i, b.o);
    }
  }
