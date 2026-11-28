
  // ==========================================================================
  // GARDES, CAMÉRAS, LASERS, HABITANTS, CHIEN
  //
  // Garde : x, y, e, a, m (mode), ro (ronde), wp (point de passage), se (sens), g (case), ng (case suivante), pd (dernière direction),
  //   cg (case visée), at (attente), dt (jauge de détection, 0 à 1 000), cb (voleur visé), vx, vy, ve (dernier endroit vu ou entendu),
  //   vt (tick où il a vu), ms (minuteur du mode), cf (cachette à vérifier), ps (poste : indice, sinon −1)
  // ==========================================================================
  var G_RONDE = 0, G_CURIEUX = 1, G_ENQUETE = 2, G_FOUILLE = 3, G_POURSUITE = 4, G_RETOUR = 5, G_MENOTTE = 6, G_POSTE = 7, G_COURANT = 8;
  var H_DORT = 0, H_REVEIL = 1, H_MARCHE = 2, H_PANIQUE = 3, H_RETOUR = 4, H_ABRI = 5;

  function departPnj(N, etat, alea) {
    var i, info = N.info, nb = info.gardes[etat.niv] + ((etat.nj - 1) >> 1), xy;
    if (!N.rondes.length) nb = 0;
    function garde(g, a) {
      xy = xyDe(N, g);
      return { x: xy[0], y: xy[1], e: xy[2], a: a, m: G_RONDE, ro: 0, wp: 0, se: 1, g: g, ng: -1, pd: 0, cg: g, at: 0, dt: 0, cb: -1,
        vx: xy[0], vy: xy[1], ve: xy[2], vt: -99, ms: 0, cf: -1, ps: -1 };
    }
    for (i = 0; i < nb; i++) {
      var ro = i % N.rondes.length, route = N.rondes[ro], wp = alea(route.length), essai, d0 = N.depart[0];
      for (essai = 0; essai < route.length; essai++) { var q0 = xyDe(N, route[wp]); if (q0[2] !== d0[2] || dist2(q0[0], q0[1], d0[0], d0[1]) > 324) break; wp = (wp + 1) % route.length; }
      var G = garde(route[wp], alea(628) / 100 - PI);
      G.ro = ro; G.wp = wp; G.se = ((i / N.rondes.length) | 0) % 2 ? -1 : 1;
      etat.ga.push(G);
    }
    for (i = 0; i < N.postes.length; i++) {
      if ((N.plan.postes[i][2] || 1) > etat.niv) continue;
      var Gp = garde(N.postes[i].g, N.postes[i].a);
      Gp.m = G_POSTE; Gp.ps = i;
      etat.ga.push(Gp);
    }
    for (i = 0; i < N.cameras.length; i++) etat.cm.push({ d: 0, br: 0, on: info.cameras && N.cameras[i].niv <= etat.niv ? 1 : 0, c: -1 });
    for (i = 0; i < N.habitants.length; i++) {
      var Hb = N.habitants[i];
      if (Hb.niv > etat.niv) continue;
      etat.ha.push({ i: i, x: Hb.x, y: Hb.y, e: Hb.e, a: 0, m: H_DORT, sm: 0, at: Hb.trajet.length ? 700 + alea(2800) : 0, wp: 0, dt: 0, g: Hb.pied, ng: -1, pd: 0, cb: -1 });
    }
    if (N.chien) etat.ch = { x: N.chien.x, y: N.chien.y, e: N.chien.e, a: 0, m: 0, ev: 0, at: 0, n: 0 };
  }

  function angleCamera(C, t) {
    var periode = 260, ph = ((t + C.i * 53) % periode) / periode;
    return C.a + C.bal * (2 * (ph < 0.5 ? ph * 2 : 2 - ph * 2) - 1);
  }
  function laserActif(etat, L) {
    if (!(etat.sy & 2) || etat.cou > 0 || L.niv > etat.niv) return false;
    if (!L.motif) return true;
    return (((etat.t / 44) | 0) + (L.motif === 2 ? 1 : 0)) % 2 === 0;
  }

  // Ce que l'observateur M (x, y, e, a) voit du voleur v : 0, ou un taux (1 = bien éclairé, debout, tout près).
  function tauxVue(N, etat, M, v, portee, demiCone, torche) {
    if (v.st !== 0 || v.ab || v.inv > 0 || v.e !== M.e) return 0;
    var dx = v.x - M.x, dy = v.y - M.y, d2 = dx * dx + dy * dy;
    if (d2 > portee * portee) return 0;
    var d = F.sqrt(d2), da = 0;
    if (d > 0.01) { da = angleNorm(F.atan2(dy, dx) - M.a); if (da < 0) da = -da; }
    if (da > demiCone && d > R.gProche) return 0;
    var accroupi = v.f & 1;
    if (!voit(N, etat, M.e, M.x, M.y, v.x, v.y, accroupi && d > 2.5)) return 0;
    var L = lumiereCase(N, etat, gDe(N, v.e, Math.floor(v.x), Math.floor(v.y)));
    if (v.f & 4) L = Math.max(L, 70);
    if (torche && d < R.gTorche && da < R.gDemiTorche) L = Math.max(L, 88);
    var vis = L * (accroupi ? 0.55 : 1) * (v.lu === 0 ? 0.6 : v.lu === 1 ? 0.8 : v.lu === 2 ? 1 : 1.4) / 100;
    if (vis < 0.07 && d > 2.5) return 0;
    if (da > demiCone) vis *= 0.5;
    return vis * borne(1.3 - d / portee, 0.15, 1);
  }

  // Marche en ligne droite possible (même étage, ni mur, ni meuble, ni porte fermée) ?
  function marcheLibre(N, etat, e, x0, y0, x1, y1) {
    var cx = Math.floor(x0), cy = Math.floor(y0), ex = Math.floor(x1), ey = Math.floor(y1);
    var dx = x1 - x0, dy = y1 - y0;
    var sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    var tdx = dx !== 0 ? (dx > 0 ? 1 / dx : -1 / dx) : 1e30, tdy = dy !== 0 ? (dy > 0 ? 1 / dy : -1 / dy) : 1e30;
    var tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : 1e30;
    var tmy = dy !== 0 ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : 1e30;
    var garde = 0, d, g = gDe(N, e, cx, cy), g2;
    if (N.occ[g] !== O_LIBRE) return false;
    while ((cx !== ex || cy !== ey) && garde++ < 40) {
      if (tmx < tmy) { d = sx > 0 ? 1 : 3; tmx += tdx; } else { d = sy > 0 ? 2 : 0; tmy += tdy; }
      if (areteCode(N, e, cx, cy, d) !== A_RIEN) return false;
      g2 = passage(N, g, d, 0);
      if (g2 < 0 || ((g2 / N.n) | 0) !== e || N.occ[g2] !== O_LIBRE) return false;
      g = g2; cx += DX[d]; cy += DY[d];
    }
    return cx === ex && cy === ey;
  }

  // Avance le marcheur M vers la case cg, à la vitesse donnée (m/s). Renvoie true quand il y est (ou s'il ne peut pas y aller).
  function marcher(N, etat, M, cg, vitesse) {
    var pasM = vitesse * TICK, W = N.W, c, tx, ty, dx, dy, d2, d;
    if (M.ng < 0) {
      if (M.g === cg) {
        c = cg % N.n; ty = ((c / W) | 0) + 0.5; tx = c - ((c / W) | 0) * W + 0.5;
        dx = tx - M.x; dy = ty - M.y; d2 = dx * dx + dy * dy;
        if (d2 <= pasM * pasM) { M.x = tx; M.y = ty; return true; }
        d = F.sqrt(d2); M.x += dx / d * pasM; M.y += dy / d * pasM;
        return false;
      }
      var ch = champ(N, cg, 0), d0 = ch[M.g];
      if (d0 <= 0) return true;
      var suivante = -1, dir = -1, k, g2;
      for (k = 0; k < 4; k++) {
        var q = (M.pd + (k === 0 ? 0 : k === 1 ? 1 : k === 2 ? 3 : 2)) & 3;
        g2 = passage(N, M.g, q, 0);
        if (g2 >= 0 && ch[g2] >= 0 && ch[g2] < d0) { suivante = g2; dir = q; break; }
      }
      if (suivante < 0) return true;
      M.ng = suivante; M.pd = dir;
      // une porte fermée sur le chemin : il l'ouvre, elle se refermera derrière lui
      var c0 = M.g % N.n, y0 = (c0 / W) | 0, x0 = c0 - y0 * W, e0 = (M.g / N.n) | 0;
      if (areteCode(N, e0, x0, y0, dir) === A_PORTE) {
        var p = aretePorte(N, e0, x0, y0, dir);
        if (!(etat.po[p] & 1)) { etat.po[p] |= 1; etat.pt[p] = etat.t + 70; evenement(etat, EV_PORTE, p, 1, -1, 0); }
        else if (etat.pt[p]) etat.pt[p] = etat.t + 70;
      }
    }
    c = M.ng % N.n; var cyN = (c / W) | 0, cxN = c - cyN * W;
    tx = cxN + 0.5; ty = cyN + 0.5;
    dx = tx - M.x; dy = ty - M.y; d2 = dx * dx + dy * dy;
    if (d2 <= pasM * pasM) { M.x = tx; M.y = ty; M.g = M.ng; M.e = (M.g / N.n) | 0; M.ng = -1; }
    else {
      d = F.sqrt(d2); M.x += dx / d * pasM; M.y += dy / d * pasM;
      if (M.g !== M.ng && Math.floor(M.x) === cxN && Math.floor(M.y) === cyN) { M.g = M.ng; M.e = (M.g / N.n) | 0; }
      M.a = tournerVers(M.a, F.atan2(dy, dx), 0.22);
    }
    return false;
  }

  function attraper(etat, N, G, gi, camp) {
    var v = etat.vo[camp];
    if (v.st === 1) sortirCachette(etat, N, v);
    if (v.st !== 0) return;
    if (v.po >= 0) lacher(etat, v, camp, true);
    v.st = 2; v.ac = 0; v.inv = 0;
    evenement(etat, EV_ATTRAPE, camp, gi, v.x * 100, v.y * 100);
    if (G) { G.m = G_MENOTTE; G.at = 50; G.dt = 0; G.cb = -1; G.ng = -1; }
  }

  // Tous les gardes libres vont voir à l'endroit donné (alarme, caméra).
  function alerterGardes(etat, N, x, y, e) {
    var cible = caseLibrePres(N, e, x, y);
    for (var i = 0; i < etat.ga.length; i++) {
      var G = etat.ga[i];
      if (G.m === G_POURSUITE || G.m === G_MENOTTE || cible < 0) continue;
      G.m = G_ENQUETE; G.cg = cible; G.vx = x; G.vy = y; G.ve = e; G.cf = -1;
    }
  }
  function plusProcheGarde(etat, x, y, e) {
    var m = -1, md = 1e12;
    for (var i = 0; i < etat.ga.length; i++) {
      var G = etat.ga[i];
      if (G.m === G_POURSUITE || G.m === G_MENOTTE) continue;
      var d = dist2(G.x, G.y, x, y) + (G.e !== e ? 400 : 0);
      if (d < md) { md = d; m = i; }
    }
    return m;
  }
  // Coupure de courant : le garde le plus proche va la rétablir.
  function couper(etat, N) {
    var D = N.roles.disjoncteur;
    if (!D || !D.length) return;
    var M = N.meubles[D[0]], i = plusProcheGarde(etat, M.x, M.y, M.e);
    if (i < 0) return;
    var cible = M.acces >= 0 ? M.acces : caseLibrePres(N, M.e, M.x, M.y);
    if (cible < 0) return;
    etat.ga[i].m = G_COURANT; etat.ga[i].cg = cible; etat.ga[i].cf = -1;
  }

  function anomalie(etat, N, G, gi, x, y, e) {
    etat.mf++;
    evenement(etat, EV_ANOMALIE, gi, x * 100, y * 100, e);
    if (G.m === G_POURSUITE || G.m === G_MENOTTE || G.m === G_COURANT) return;
    var cible = caseLibrePres(N, e, x, y);
    if (cible < 0) return;
    G.m = G_ENQUETE; G.cg = cible; G.vx = x; G.vy = y; G.ve = e; G.cf = -1;
  }

  // Un garde a entendu quelque chose en (x, y, e) : fort, il va voir ; faible, sa jauge monte (jusqu'au soupçon seulement).
  function entendre(etat, N, G, gi, x, y, e, fort, camp) {
    if (G.m === G_POURSUITE || G.m === G_MENOTTE || G.m === G_COURANT) return;
    G.vx = x; G.vy = y; G.ve = e;
    if (G.cb < 0) G.cb = camp;
    if (fort) {
      var cible = caseLibrePres(N, e, x, y);
      if (cible < 0) return;
      if (G.m !== G_ENQUETE && G.m !== G_FOUILLE) evenement(etat, EV_SOUPCON, gi, camp, G.x * 100, G.y * 100);
      G.m = G_ENQUETE; G.cg = cible; G.cf = -1;
      if (G.dt < R.seuilSoupcon) G.dt = R.seuilSoupcon;
    } else if (G.dt < R.seuilSoupcon + 30) G.dt += 42;
  }
  // Distance « sonore » : un étage d'écart coûte 5 mètres ; un mur étouffe.
  function audible(N, etat, M, x, y, e, rayon) {
    var de = M.e > e ? M.e - e : e - M.e;
    if (de > 1) return false;
    var r = rayon;
    if (de === 0 && !voit(N, etat, e, M.x, M.y, x, y, false)) r *= 0.65;
    var d2 = dist2(M.x, M.y, x, y), lim = r - de * 5;
    return lim > 0 && d2 < lim * lim;
  }

  function pasPnj(N, etat, alea) {
    var i, c, v, taux;
    // --- lasers ---
    for (i = 0; i < N.lasers.length && etat.al < 2; i++) {
      var L = N.lasers[i];
      if (!laserActif(etat, L)) continue;
      for (c = 0; c < etat.vo.length; c++) {
        v = etat.vo[c];
        if (v.st !== 0 || v.ab || v.e !== L.e) continue;
        if (L.h >= 0.9 && (v.f & 1)) continue;                      // faisceau haut : on passe accroupi
        if (coupe(v.px, v.py, v.x, v.y, L.x1, L.y1, L.x2, L.y2) || presSegment(v.x, v.y, L.x1, L.y1, L.x2, L.y2, 0.22)) {
          evenement(etat, EV_LASER, i, c, v.x * 100, v.y * 100);
          alarme(etat, N, 3, v.x, v.y, v.e);
          break;
        }
      }
    }
    // --- caméras ---
    if ((etat.sy & 4) && etat.cou <= 0) {
      for (i = 0; i < N.cameras.length; i++) {
        var K = etat.cm[i], C = N.cameras[i];
        if (!K.on || K.br > etat.t) { K.d = 0; continue; }
        var obs = { x: C.x, y: C.y, e: C.e, a: angleCamera(C, etat.t) }, vu = false;
        for (c = 0; c < etat.vo.length; c++) {
          v = etat.vo[c];
          if (v.st !== 0 || v.ab || v.inv > 0 || v.e !== C.e) continue;
          var d2c = dist2(C.x, C.y, v.x, v.y);
          if (d2c > 121) continue;
          var dac = angleNorm(F.atan2(v.y - C.y, v.x - C.x) - obs.a);
          if (dac < 0) dac = -dac;
          if (dac > 0.48 || !voit(N, etat, C.e, C.x, C.y, v.x, v.y, (v.f & 1) && d2c > 9)) continue;
          vu = true;
          K.d += Math.round(26 * ((v.f & 1) ? 0.7 : 1) * (etat.niv === 3 ? 1.3 : 1));
          K.c = c;
          if (K.d > v.vu) v.vu = K.d;
        }
        if (!vu) K.d = K.d > 14 ? K.d - 14 : 0;
        else if (K.d >= 1000) {
          K.d = 0;
          v = etat.vo[K.c];
          evenement(etat, EV_CAMERA, i, K.c, v.x * 100, v.y * 100);
          etat.cv++;
          if (etat.cv >= 2 || !etat.ga.length) alarme(etat, N, 2, v.x, v.y, v.e);
          else { etat.mf++; var gp = plusProcheGarde(etat, v.x, v.y, v.e); if (gp >= 0) entendre(etat, N, etat.ga[gp], gp, v.x, v.y, v.e, true, K.c); }
        }
      }
    }
    // --- chien, habitants, puis gardes (dans cet ordre : un aboiement s'entend le tick même) ---
    if (etat.ch) pasChien(N, etat, etat.ch, alea);
    for (i = 0; i < etat.ha.length; i++) pasHabitant(N, etat, etat.ha[i], i, alea);
    etat.so = 0;
    for (i = 0; i < etat.ga.length; i++) pasGarde(N, etat, etat.ga[i], i, alea);
  }

  function coupe(ax, ay, bx, by, cx, cy, dx, dy) {
    // les segments [a, b] et [c, d] se croisent-ils ?
    var d1 = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax), d2 = (bx - ax) * (dy - ay) - (by - ay) * (dx - ax);
    var d3 = (dx - cx) * (ay - cy) - (dy - cy) * (ax - cx), d4 = (dx - cx) * (by - cy) - (dy - cy) * (bx - cx);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }
  function presSegment(px, py, ax, ay, bx, by, r) {
    var vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    var t = l2 > 0 ? borne(((px - ax) * vx + (py - ay) * vy) / l2, 0, 1) : 0;
    return dist2(px, py, ax + vx * t, ay + vy * t) < r * r;
  }

  function pasGarde(N, etat, G, gi, alea) {
    var c, v, i, taux, meilleur = 0, vuCamp = -1;
    if (G.m === G_MENOTTE) {
      if (--G.at <= 0) { G.m = etat.al === 2 ? G_FOUILLE : G_RETOUR; G.ms = 80; }
      return;
    }
    // 1. vue
    var portee = R.gPortee, demi = R.gDemiCone;
    for (c = 0; c < etat.vo.length; c++) {
      taux = tauxVue(N, etat, G, etat.vo[c], portee, demi, true);
      if (taux > meilleur) { meilleur = taux; vuCamp = c; }
    }
    var actif = G.m === G_ENQUETE || G.m === G_FOUILLE || G.m === G_POURSUITE || G.m === G_CURIEUX;
    if (vuCamp >= 0) {
      v = etat.vo[vuCamp];
      var gain = R.tauxDetection * meilleur * (1 + 0.25 * Math.min(etat.mf, 4)) * (actif ? 1.6 : 1) * (etat.niv === 3 ? 1.3 : etat.niv === 2 ? 1.15 : 1) * (etat.al === 2 ? 3 : 1);
      G.dt = Math.min(R.seuilRepere, G.dt + Math.round(gain));
      G.cb = vuCamp; G.vx = v.x; G.vy = v.y; G.ve = v.e; G.vt = etat.t;
      if (G.dt > v.vu) v.vu = G.dt;
    } else if (G.m !== G_POURSUITE) G.dt = G.dt > R.oubli ? G.dt - R.oubli : 0;

    // 2. ouïe : bruits du tick, pas des voleurs
    if (G.m !== G_POURSUITE) {
      for (i = 0; i < etat.bz.length; i++) {
        var b = etat.bz[i];
        if (audible(N, etat, G, b[0], b[1], b[2], b[3])) entendre(etat, N, G, gi, b[0], b[1], b[2], b[3] >= 6, b[5]);
      }
      for (c = 0; c < etat.vo.length; c++) {
        v = etat.vo[c];
        if (v.st !== 0 || v.ab || v.br <= 0) continue;
        if (audible(N, etat, G, v.x, v.y, v.e, v.br)) entendre(etat, N, G, gi, v.x, v.y, v.e, false, c);
      }
    }

    // 3. réactions
    if (vuCamp >= 0 && G.dt >= R.seuilRepere) {
      if (G.m !== G_POURSUITE) evenement(etat, EV_REPERE, gi, vuCamp, G.x * 100, G.y * 100);
      G.m = G_POURSUITE; G.ms = 0; G.cf = -1;
      if (etat.al < 2) alarme(etat, N, 1, etat.vo[vuCamp].x, etat.vo[vuCamp].y, etat.vo[vuCamp].e);
      G.m = G_POURSUITE;
    } else if (G.dt >= R.seuilSoupcon && (G.m === G_RONDE || G.m === G_RETOUR || G.m === G_POSTE)) {
      G.m = G_CURIEUX; G.at = 16;
      evenement(etat, EV_SOUPCON, gi, G.cb, G.x * 100, G.y * 100);
    }
    if (G.m === G_CURIEUX || G.m === G_ENQUETE || G.m === G_FOUILLE) etat.so++;

    // 4. anomalies (un garde sur cinq par tick)
    if ((etat.t + gi) % 5 === 0 && G.m !== G_POURSUITE && G.m !== G_COURANT) remarquer(N, etat, G, gi);

    // 5. déplacement selon le mode
    var route, cible, arrive, k;
    if (G.m === G_RONDE) {
      route = N.rondes[G.ro];
      if (G.at > 0) { G.at--; G.a = angleNorm(G.a + (((etat.t / 30) | 0) % 2 ? 0.03 : -0.03)); }
      else if (marcher(N, etat, G, route[G.wp], R.gRonde)) {
        G.wp = (G.wp + G.se + route.length) % route.length;
        G.at = 30 + alea(70);
      }
    } else if (G.m === G_POSTE) {
      G.a = angleNorm(N.postes[G.ps].a + (((etat.t + gi * 40) % 240) < 120 ? ((etat.t + gi * 40) % 240) - 60 : 180 - ((etat.t + gi * 40) % 240)) * 0.011);
    } else if (G.m === G_CURIEUX) {
      G.a = tournerVers(G.a, F.atan2(G.vy - G.y, G.vx - G.x), 0.2);
      if (--G.at <= 0) { cible = caseLibrePres(N, G.ve, G.vx, G.vy); if (cible >= 0) { G.m = G_ENQUETE; G.cg = cible; } else G.m = G_RETOUR; }
    } else if (G.m === G_ENQUETE) {
      // un voleur qu'il a vu se cacher : il va droit à la cachette
      if (G.cb >= 0 && etat.vo[G.cb].st === 1 && etat.vo[G.cb].su === gi + 1) {
        var Kc = N.cachettes[etat.vo[G.cb].ca], Mc = N.meubles[Kc.m];
        if (Mc.acces >= 0) G.cg = Mc.acces;
        if (Mc.e === G.e && dist2(G.x, G.y, Kc.x, Kc.y) < 3.2) { attraper(etat, N, G, gi, G.cb); return; }
      }
      if (marcher(N, etat, G, G.cg, R.gEnquete)) { G.m = G_FOUILLE; G.ms = 110 + alea(70); G.cf = -1; }
    } else if (G.m === G_FOUILLE) {
      G.ms--;
      if (G.cf >= 0) {
        var Kf = N.cachettes[G.cf], Mf = N.meubles[Kf.m];
        if (Mf.acces < 0 || marcher(N, etat, G, Mf.acces, R.gEnquete)) {
          for (c = 0; c < etat.vo.length; c++) if (etat.vo[c].st === 1 && etat.vo[c].ca === G.cf && !etat.vo[c].ab) { attraper(etat, N, G, gi, c); return; }
          G.cf = -1;
        }
      } else {
        G.a = angleNorm(G.a + (((etat.t / 26) | 0) % 2 ? 0.07 : -0.07));
        if (G.ms % 40 === 0 && alea(100) < 22 + 10 * etat.niv + (etat.al === 2 ? 20 : 0)) {
          // une cachette proche à vérifier
          var mk = -1, mdk = 49;
          for (k = 0; k < N.cachettes.length; k++) {
            if (N.cachettes[k].e !== G.e) continue;
            var dk = dist2(G.x, G.y, N.cachettes[k].x, N.cachettes[k].y);
            if (dk < mdk && alea(3) > 0) { mdk = dk; mk = k; }
          }
          G.cf = mk;
        }
      }
      if (G.ms <= 0 && G.cf < 0) {
        if (etat.al === 2) {
          // alarme : il continue de chercher, du côté du voleur le plus proche
          var mv = -1, mdv = 1e12;
          for (c = 0; c < etat.vo.length; c++) { v = etat.vo[c]; if ((v.st !== 0 && v.st !== 1) || v.ab) continue; var dv = dist2(G.x, G.y, v.x, v.y) + (v.e !== G.e ? 300 : 0); if (dv < mdv) { mdv = dv; mv = c; } }
          if (mv >= 0) { v = etat.vo[mv]; cible = caseLibrePres(N, v.e, v.x + alea(11) - 5, v.y + alea(11) - 5); if (cible >= 0) { G.m = G_ENQUETE; G.cg = cible; } else G.ms = 60; }
          else G.m = G_RETOUR;
        } else { G.m = G_RETOUR; G.cb = -1; }
      }
    } else if (G.m === G_POURSUITE) {
      v = G.cb >= 0 ? etat.vo[G.cb] : null;
      if (!v || (v.st !== 0 && v.st !== 1)) { G.m = G_FOUILLE; G.ms = 60; G.dt = 0; return; }
      if (G.vt === etat.t) {
        var dd = dist2(G.x, G.y, v.x, v.y);
        if (dd < R.attrape * R.attrape) { attraper(etat, N, G, gi, G.cb); return; }
        if (marcheLibre(N, etat, G.e, G.x, G.y, v.x, v.y)) {
          var dl = F.sqrt(dd), pp = R.gPoursuite * TICK;
          G.x += (v.x - G.x) / dl * pp; G.y += (v.y - G.y) / dl * pp;
          G.a = tournerVers(G.a, F.atan2(v.y - G.y, v.x - G.x), 0.35);
          G.g = gDe(N, G.e, Math.floor(G.x), Math.floor(G.y)); G.ng = -1;
        } else marcher(N, etat, G, gDe(N, v.e, Math.floor(v.x), Math.floor(v.y)), R.gPoursuite);
        G.ms = 0;
      } else {
        // perdu de vue : au dernier endroit connu, puis fouille (ou à sa cachette, s'il l'a vu s'y glisser)
        if (v.st === 1 && v.su === gi + 1) { G.m = G_ENQUETE; return; }
        cible = caseLibrePres(N, G.ve, G.vx, G.vy);
        arrive = cible < 0 || marcher(N, etat, G, cible, R.gPoursuite);
        if (arrive || ++G.ms > 140) { G.m = G_FOUILLE; G.ms = 170; G.cf = -1; G.dt = R.seuilSoupcon; }
      }
    } else if (G.m === G_RETOUR) {
      if (G.ps >= 0) { if (marcher(N, etat, G, N.postes[G.ps].g, R.gRonde * 1.3)) { G.m = G_POSTE; G.a = N.postes[G.ps].a; } }
      else if (marcher(N, etat, G, N.rondes[G.ro][G.wp], R.gRonde * 1.3)) G.m = G_RONDE;
    } else if (G.m === G_COURANT) {
      if (etat.cou <= 0) { G.m = G_RETOUR; return; }
      if (marcher(N, etat, G, G.cg, R.gEnquete)) { etat.cou = 0; evenement(etat, EV_COURANT, 1, gi, 0, 0); G.m = G_FOUILLE; G.ms = 140; G.cf = -1; }
    }
  }

  // Ce qu'un garde remarque en passant : vitrine vidée, coffre ouvert, porte crochetée ou laissée ouverte, lumière changée.
  function remarquer(N, etat, G, gi) {
    var i, k, M, d2, P;
    for (i = 0; i < etat.ot.length; i++) {
      if (etat.on[i] || etat.os[i] === 0) continue;
      k = N.emps[etat.oe[i]];
      if (k.e !== G.e || 'VSMRG'.indexOf(k.g) < 0) continue;
      d2 = dist2(G.x, G.y, k.x, k.y);
      if (d2 > 36) continue;
      var da = angleNorm(F.atan2(k.y - G.y, k.x - G.x) - G.a);
      if (da > 1.2 || da < -1.2 || !voit(N, etat, G.e, G.x, G.y, k.x, k.y, false)) continue;
      etat.on[i] = 1;
      anomalie(etat, N, G, gi, k.x, k.y, k.e);
      return;
    }
    for (i = 0; i < etat.ct.length; i++) {
      if (!(etat.ct[i] & 1) || (etat.ct[i] & 8) || N.conts[i].ge === 'tiroir') continue;
      M = N.meubles[N.conts[i].m];
      if (M.e !== G.e || dist2(G.x, G.y, M.x, M.y) > 25 || !voit(N, etat, G.e, G.x, G.y, M.x, M.y, false)) continue;
      etat.ct[i] |= 8;
      anomalie(etat, N, G, gi, M.x, M.y, M.e);
      return;
    }
    for (i = 0; i < etat.po.length; i++) {
      var s = etat.po[i];
      if ((s & 16) || !(s & 12)) continue;
      P = N.portes[i];
      if (P.e !== G.e) continue;
      var ouverteAvant = P.ouverte ? 1 : 0;
      if (!(s & 4) && (s & 1) === ouverteAvant) continue;
      var px = P.cote === 0 ? P.x + 0.5 : P.x, py = P.cote === 0 ? P.y : P.y + 0.5;
      if (dist2(G.x, G.y, px, py) > 12) continue;
      // il la remet comme elle était ; une serrure crochetée l'inquiète, une porte restée ouverte, non
      var crochetee = s & 4;
      etat.po[i] = (ouverteAvant ? 1 : 0) | (P.verrou ? 2 : 0) | 16;
      evenement(etat, EV_PORTE, i, ouverteAvant, -1, 0);
      if (crochetee) { anomalie(etat, N, G, gi, px, py, P.e); return; }
      continue;
    }
    if (etat.cou <= 0) {
      var kp = N.piece[G.g];
      if (kp >= 0 && etat.pi[kp] !== N.pieces[kp].lampe && !N.pieces[kp].ext) {
        etat.pi[kp] = N.pieces[kp].lampe;
        evenement(etat, EV_LUMIERE, kp, etat.pi[kp], -1, 0);
        if (G.m === G_RONDE || G.m === G_RETOUR) { G.m = G_FOUILLE; G.ms = 60; G.cf = -1; }
      }
    }
  }

  // Habitant : dort, se réveille au bruit ou à la lumière, fait parfois un tour la nuit ; s'il voit un voleur, il crie (alarme).
  function pasHabitant(N, etat, Hh, hi, alea) {
    var Hb = N.habitants[Hh.i], c, v, i, taux, meilleur = 0;
    if (Hh.m === H_ABRI) return;
    if (Hh.m === H_DORT) {
      // bruits
      for (i = 0; i < etat.bz.length; i++) { var b = etat.bz[i]; if (audible(N, etat, Hh, b[0], b[1], b[2], b[3] * 0.6)) Hh.sm += b[3] >= 10 ? 60 : 30; }
      for (c = 0; c < etat.vo.length; c++) {
        v = etat.vo[c];
        if (v.st !== 0 || v.ab) continue;
        if (v.br > 0 && audible(N, etat, Hh, v.x, v.y, v.e, v.br * 0.45)) Hh.sm += v.lu === 3 ? 9 : 4;
        if ((v.f & 4) && v.e === Hh.e && dist2(v.x, v.y, Hh.x, Hh.y) < 16 && voit(N, etat, Hh.e, v.x, v.y, Hh.x, Hh.y, false)) Hh.sm += 2;
      }
      var kp = N.meubles[Hb.lit].piece;
      if (kp >= 0 && etat.pi[kp] === 2 && etat.cou <= 0) Hh.sm += 3;
      if (Hh.sm > 0 && etat.t % 4 === 0) Hh.sm--;
      if (Hh.sm >= R.hSommeil) { Hh.m = H_REVEIL; Hh.at = 90; Hh.sm = 0; Hh.dt = 0; evenement(etat, EV_REVEIL, hi, 0, Hh.x * 100, Hh.y * 100); }
      else if (Hh.at && etat.t >= Hh.at && etat.al < 2) { Hh.m = H_MARCHE; Hh.wp = 0; Hh.g = Hb.pied; Hh.ng = -1; var xy = xyDe(N, Hb.pied); Hh.x = xy[0]; Hh.y = xy[1]; Hh.at = 0; evenement(etat, EV_REVEIL, hi, 1, Hh.x * 100, Hh.y * 100); }
      return;
    }
    // éveillé : il regarde
    for (c = 0; c < etat.vo.length; c++) { taux = tauxVue(N, etat, Hh, etat.vo[c], R.hPortee, 0.95, false); if (taux > meilleur) { meilleur = taux; Hh.cb = c; } }
    if (meilleur > 0 && Hh.m !== H_PANIQUE) {
      Hh.dt += Math.round(R.tauxDetection * 0.8 * meilleur);
      v = etat.vo[Hh.cb];
      if (Hh.dt > v.vu) v.vu = Hh.dt;
      Hh.a = tournerVers(Hh.a, F.atan2(v.y - Hh.y, v.x - Hh.x), 0.15);
      if (Hh.dt >= R.seuilRepere) {
        Hh.m = H_PANIQUE; Hh.at = 50;
        evenement(etat, EV_CRI, hi, Hh.cb, Hh.x * 100, Hh.y * 100);
        bruit(etat, Hh.x, Hh.y, Hh.e, R.bCri, 7, -1);
        alarme(etat, N, 6, v.x, v.y, v.e);
      }
    } else if (Hh.dt > 0) Hh.dt = Hh.dt > 6 ? Hh.dt - 6 : 0;
    if (Hh.m === H_REVEIL) {
      Hh.a = angleNorm(Hh.a + (((etat.t / 24) | 0) % 2 ? 0.05 : -0.05));
      if (--Hh.at <= 0 && Hh.dt < 100) {
        if (Hb.trajet.length && alea(3) === 0) { Hh.m = H_MARCHE; Hh.wp = 0; Hh.g = Hb.pied; Hh.ng = -1; var xy2 = xyDe(N, Hb.pied); Hh.x = xy2[0]; Hh.y = xy2[1]; }
        else { Hh.m = H_DORT; Hh.sm = 35; Hh.x = Hb.x; Hh.y = Hb.y; }
      }
    } else if (Hh.m === H_MARCHE) {
      if (Hh.at > 0) { Hh.at--; Hh.a = angleNorm(Hh.a + (((etat.t / 30) | 0) % 2 ? 0.03 : -0.03)); }
      else if (marcher(N, etat, Hh, Hb.trajet[Hh.wp], 1.05)) { Hh.wp++; Hh.at = 60 + alea(100); if (Hh.wp >= Hb.trajet.length) Hh.m = H_RETOUR; }
    } else if (Hh.m === H_RETOUR) {
      if (marcher(N, etat, Hh, Hb.pied, 1.05)) { Hh.m = H_DORT; Hh.sm = 20; Hh.x = Hb.x; Hh.y = Hb.y; Hh.e = Hb.e; Hh.at = Hb.trajet.length ? etat.t + 1800 + alea(2400) : 0; }
    } else if (Hh.m === H_PANIQUE) {
      if (Hh.at > 0) Hh.at--;
      else if (marcher(N, etat, Hh, Hb.pied, 2.6)) Hh.m = H_ABRI;
    }
  }

  // Chien : il dort dans son panier ; des pas trop près le réveillent, et il aboie tant qu'un voleur est en vue.
  function pasChien(N, etat, D, alea) {
    var c, v, proche = -1, md = 1e9;
    for (c = 0; c < etat.vo.length; c++) {
      v = etat.vo[c];
      if (v.st !== 0 || v.ab || v.e !== D.e) continue;
      var d2 = dist2(D.x, D.y, v.x, v.y);
      if (d2 < md) { md = d2; proche = c; }
      if (D.m === 0) {
        if (d2 < 1.7) D.ev += 10;
        else if (v.lu === 3 && d2 < R.chienOuieCourse * R.chienOuieCourse) D.ev += 12;
        else if (v.lu === 2 && d2 < R.chienOuie * R.chienOuie) D.ev += 6;
        if ((v.f & 4) && d2 < 9) D.ev += 4;
      }
    }
    if (D.m === 0) {
      if (D.ev > 0) D.ev--;
      if (D.ev >= 100) { D.m = 1; D.at = 0; D.n = 0; D.ev = 0; }
      return;
    }
    v = proche >= 0 ? etat.vo[proche] : null;
    var pres = v && md < 49 && voit(N, etat, D.e, D.x, D.y, v.x, v.y, false);
    if (pres) { D.a = tournerVers(D.a, F.atan2(v.y - D.y, v.x - D.x), 0.3); D.n = 0; }
    else if (++D.n > 110) { D.m = 0; D.ev = 20; return; }
    if (--D.at <= 0) {
      D.at = pres ? 26 + alea(12) : 60;
      if (pres || D.n < 40) { evenement(etat, EV_ABOI, D.x * 100, D.y * 100, D.e, 0); bruit(etat, D.x, D.y, D.e, R.bAboi, 8, -1); }
    }
  }
