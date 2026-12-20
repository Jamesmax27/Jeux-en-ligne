  /* Tartes Volantes — simulation, partie 2 : la partie.
     Repère : centre de la cuisine en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre ; le
     carrelage est un carré de demi-côté e.HS, bordé d'un comptoir où sont posées les machines. Pendant
     pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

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

  // --- La cuisine ----------------------------------------------------------------------------------
  // Meubles en unités, à plat : [sorte, x, y, a, b, objet] par meuble (sorte 0 : boîte de demi-côtés a et b ;
  // 1 : cylindre de rayon a ; objet : indice dans OBJETS, pour la scène).
  var OBJETS = ['comptoir', 'table', 'ilot', 'jarre', 'fourneau', 'evier', 'chariot', 'caisses', 'sacs', 'four', 'gateau'];
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  function batirCuisine(e) {
    var def = FORMES[e.ca], H = e.HS, ob = [], i, q;
    for (i = 0; i < def.length; i++) {
      var f = def[i];
      for (q = 0; q < 4; q++) {
        var p = tourner(f[1], f[2], q), a = f[3], b = f[4];
        if (f[0] === 'b' && (q & 1)) { a = f[4]; b = f[3]; }
        ob.push(f[0] === 'b' ? 0 : 1, Math.trunc(p[0] * H / 1000), Math.trunc(p[1] * H / 1000), Math.trunc(a * H / 1000), Math.trunc(b * H / 1000), OBJETS.indexOf(f[5]));
      }
    }
    e.ob = ob;
    // Machines : un quart posé sur le comptoir du haut, puis tourné trois fois.
    var M = MACHINES[e.ca];
    e.mx = []; e.my = []; e.mk = []; e.ma = []; e.mr = []; e.mtx = []; e.mty = []; e.mcb = [];
    for (q = 0; q < 4; q++) {
      for (i = 0; i < M.length; i++) {
        var m = tourner(Math.trunc(M[i][0] * H / 1000), -(H + MUR), q);
        e.mx.push(m[0]); e.my.push(m[1]); e.mk.push(M[i][1]); e.ma.push(0); e.mr.push(0); e.mtx.push(0); e.mty.push(0); e.mcb.push(-1);
      }
    }
  }

  // Le cercle (x, y, r) est-il sur le carrelage, sans toucher de meuble ?
  function libre(e, x, y, r) {
    var H = e.HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(e, x, y, r);
  }
  // Le cercle (x, y, r) ne touche-t-il aucun meuble (le comptoir du bord n'est pas compté) ?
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

  // --- Corps : déplacement, meubles, bousculade ------------------------------------------------------
  // Pousse le cercle (x, y, r) hors des meubles et sur le carrelage. Résultat dans SORTIE : x, y, et la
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
  // Un marmiton contre les meubles et le bord : il glisse le long, sans rebondir.
  function coller(e, c) {
    var s = sortir(e, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (s.nx || s.ny) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vy[c] * s.ny) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vy[c] -= Math.trunc(vn * s.ny / 1024); }
    }
  }

  function vitesseMax(e, c) { var f = forceDe(e, c); return f ? Math.trunc(VMAX * FORCES[f].v / 100) : VMAX; }
  function bouger(e, c) {
    var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
    e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
    e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
    if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 8 && abs(e.vy[c]) < 8) { e.vx[c] = 0; e.vy[c] = 0; }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  function debout(e, c) { return !!e.ac[c] && e.vi[c] === V_PISTE; }
  function aLAbri(e, c, k) { return k < e.im[c]; }
  function poeleLevee(e, c, k) { return e.pk[c] <= k && k <= e.pw[c]; }

  // Ceux qui se chevauchent s'écartent (bousculade molle : on se pousse un peu en se croisant, sans bouton).
  function bousculer(e) {
    var R2 = 4 * PR * PR;
    for (var a = 0; a < e.nc; a++) {
      if (!debout(e, a)) continue;
      for (var b = a + 1; b < e.nc; b++) {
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
        var J = Math.trunc(-rv * 3 / 5);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
        if (-rv > 110) evenement(e, EV_BOUSCULE, a, b, 0);
      }
    }
  }

  // --- Machines --------------------------------------------------------------------------------------
  function nbDebout(e) { var n = 0; for (var c = 0; c < e.nc; c++) if (debout(e, c)) n++; return n; }
  // Avancement de la manche, de 0 (début) à 100 (fin du chrono).
  function avancement(e, k) { return borne(Math.trunc((k - e.t0) * 100 / Math.max(1, e.dur)), 0, 100); }
  // Durée d'un tour de tirs (chaque marmiton debout visé une fois), en ticks.
  function dureeTour(e, k) { return Math.trunc((TIR_DEBUT + Math.trunc((TIR_FIN - TIR_DEBUT) * avancement(e, k) / 100)) * 100 / e.vg); }
  function machinePermise(e, m) { return ((e.fl >> e.mk[m]) & 1) === 1; }
  // Durée du vol d'un projectile de la sorte s sur la distance d (ticks).
  function dureeVol(s, d) {
    if (s === TARTE) return borne(Math.trunc(d / TARTE_VIT), TARTE_MIN, TARTE_MAX);
    return Math.trunc(d / (s === TOMATE ? TOMATE_VIT : POIS_VIT)) + 1;
  }

  // Une machine s'allume : elle vise un marmiton (chacun son tour, dans un ordre tiré au hasard) et le
  // point où il sera, puis tire ANNONCE ticks plus tard sur ce point, quoi qu'il arrive.
  function allumer(e, alea, k) {
    if (k < e.vt) return;
    var cands = [], c, m;
    for (var essai = 0; essai < 2 && !cands.length; essai++) {
      for (c = 0; c < e.nc; c++) if (debout(e, c) && !(e.cy & (1 << c)) && e.im[c] <= k + ANNONCE) cands.push(c);
      if (cands.length) break;
      // Tour fini (tous les marmitons debout ont été visés) : un nouveau tour commence.
      var reste = false;
      for (c = 0; c < e.nc; c++) if (debout(e, c) && !(e.cy & (1 << c))) reste = true;
      if (reste) break;
      e.cy = 0;
    }
    if (!cands.length) { e.vt = k + 2; return; }
    var cible = cands[alea(cands.length)], ms = [];
    for (m = 0; m < e.mx.length; m++) {
      if (e.ma[m] || k < e.mr[m] || !machinePermise(e, m)) continue;
      var dx = e.px[cible] - e.mx[m], dy = e.py[cible] - e.my[m];
      if (dx * dx + dy * dy >= TIR_MIN * TIR_MIN) ms.push(m);
    }
    if (!ms.length) { e.vt = k + 2; return; }
    m = ms[alea(ms.length)];
    var s = e.mk[m], ddx = e.px[cible] - e.mx[m], ddy = e.py[cible] - e.my[m];
    var t = ANNONCE + dureeVol(s, TR.racineEntiere(ddx * ddx + ddy * ddy));
    var lim = e.HS - PR;
    e.mtx[m] = borne(e.px[cible] + Math.trunc(e.vx[cible] * t * PREVISION / 100), -lim, lim);
    e.mty[m] = borne(e.py[cible] + Math.trunc(e.vy[cible] * t * PREVISION / 100), -lim, lim);
    e.ma[m] = k + ANNONCE; e.mcb[m] = cible;
    e.cy |= 1 << cible;
    evenement(e, EV_ALLUME, m, s, cible);
    e.vt = k + Math.max(5, Math.trunc(dureeTour(e, k) / Math.max(1, nbDebout(e))));
  }

  // --- Projectiles -----------------------------------------------------------------------------------
  // Un projectile : sorte (qk), position (qx, qy), vitesse (qvx, qvy : tout droit), renvoyeur (qo, −1 : une
  // machine), renvois subis (qn) ; une tarte en cloche part de (qsx, qsy) au tick q0 et tombe en (qtx, qty) au
  // tick q1. qi : numéro (le dessin suit chaque projectile d'un tick à l'autre).
  function nouveau(e, s, x, y, vx, vy, t1, tx, ty, k) {
    if (e.qi.length >= QMAX) return -1;
    var id = e.nqi++;
    e.qi.push(id); e.qk.push(s); e.qx.push(x); e.qy.push(y); e.qvx.push(vx); e.qvy.push(vy); e.qo.push(-1); e.qn.push(0);
    e.q0.push(k); e.q1.push(t1); e.qsx.push(x); e.qsy.push(y); e.qtx.push(tx); e.qty.push(ty);
    return id;
  }
  function retirer(e, i) {
    e.qi.splice(i, 1); e.qk.splice(i, 1); e.qx.splice(i, 1); e.qy.splice(i, 1); e.qvx.splice(i, 1); e.qvy.splice(i, 1);
    e.qo.splice(i, 1); e.qn.splice(i, 1); e.q0.splice(i, 1); e.q1.splice(i, 1); e.qsx.splice(i, 1); e.qsy.splice(i, 1);
    e.qtx.splice(i, 1); e.qty.splice(i, 1);
  }
  function viderProjectiles(e) {
    e.qi = []; e.qk = []; e.qx = []; e.qy = []; e.qvx = []; e.qvy = []; e.qo = []; e.qn = [];
    e.q0 = []; e.q1 = []; e.qsx = []; e.qsy = []; e.qtx = []; e.qty = [];
  }
  function rayonDe(s) { return s === TOMATE ? TOMATE_R : s === POIS ? POIS_R : PLATE_R; }

  function tirer(e, k) {
    for (var m = 0; m < e.mx.length; m++) {
      if (!e.ma[m] || k < e.ma[m]) continue;
      var x0 = e.mx[m], y0 = e.my[m], tx = e.mtx[m], ty = e.mty[m], s = e.mk[m];
      var dx = tx - x0, dy = ty - y0, d = TR.racineEntiere(dx * dx + dy * dy) || 1, id = -1;
      if (s === TARTE) id = nouveau(e, TARTE, x0, y0, 0, 0, k + dureeVol(TARTE, d), tx, ty, k);
      else if (s === TOMATE) id = nouveau(e, TOMATE, x0, y0, Math.trunc(dx * TOMATE_VIT / d), Math.trunc(dy * TOMATE_VIT / d), 0, tx, ty, k);
      else {
        // Éventail de petits pois : le pois du milieu va droit sur le point visé, les autres de part et d'autre.
        var ux = Math.trunc(dx * 1024 / d), uy = Math.trunc(dy * 1024 / d), mi = (POIS_NB - 1) >> 1;
        for (var p = 0; p < POIS_NB; p++) {
          var a = ((p - mi) * POIS_ECART) & 63, co = TR.cosinus(a), si = TR.sinus(a);
          var rx = Math.trunc((ux * co - uy * si) / 1024), ry = Math.trunc((ux * si + uy * co) / 1024);
          var j = nouveau(e, POIS, x0, y0, Math.trunc(rx * POIS_VIT / 1024), Math.trunc(ry * POIS_VIT / 1024), 0, tx, ty, k);
          if (id < 0) id = j;
        }
      }
      e.ma[m] = 0; e.mr[m] = k + REPOS;
      evenement(e, EV_TIR, m, s, id);
    }
  }

  // L'adversaire le plus proche dans l'axe du regard de c (à moins de 60°, sinon à moins de 120°), ou −1.
  // Un adversaire à l'abri passe après les autres (le projectile le traverserait).
  function adversaireDansAxe(e, c, k) {
    var fx = e.dx[c], fy = e.dy[c], l = TR.racineEntiere(fx * fx + fy * fy);
    if (!l) { fx = 0; fy = -100; l = 100; }
    var ux = Math.trunc(fx * 1024 / l), uy = Math.trunc(fy * 1024 / l);
    for (var cone = 0; cone < 2; cone++) {
      var seuil = cone ? -RENVOI_COS : RENVOI_COS, mieux = -1, md = 0;
      for (var o = 0; o < e.nc; o++) {
        if (o === c || !debout(e, o) || e.eq[o] === e.eq[c]) continue;
        var dx = e.px[o] - e.px[c], dy = e.py[o] - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
        if (Math.trunc((dx * ux + dy * uy) / d) < seuil) continue;
        var cle = d + (aLAbri(e, o, k) ? 100000 : 0);
        if (mieux < 0 || cle < md) { mieux = o; md = cle; }
      }
      if (mieux >= 0) return mieux;
    }
    return -1;
  }

  // c renvoie le projectile i d'un coup de poêle : il repart tout droit vers un adversaire (ou dans l'axe).
  function renvoyer(e, i, c, k) {
    var cible = adversaireDansAxe(e, c, k), dx, dy;
    if (cible >= 0) { dx = e.px[cible] - e.px[c]; dy = e.py[cible] - e.py[c]; }
    else { dx = e.dx[c]; dy = e.dy[c]; if (!dx && !dy) dy = -100; }
    var l = TR.racineEntiere(dx * dx + dy * dy) || 1, ux = Math.trunc(dx * 1024 / l), uy = Math.trunc(dy * 1024 / l);
    var v = Math.min(RENVOI_MAX, RENVOI_VIT + RENVOI_PLUS * e.qn[i]), s = e.qk[i] === TARTE ? PLATE : e.qk[i];
    var depart = PR + POELE_PORTEE;
    e.qk[i] = s; e.qo[i] = c; e.qn[i]++;
    e.qx[i] = e.px[c] + Math.trunc(ux * depart / 1024); e.qy[i] = e.py[c] + Math.trunc(uy * depart / 1024);
    e.qvx[i] = Math.trunc(ux * v / 1024); e.qvy[i] = Math.trunc(uy * v / 1024);
    e.nr[c]++;
    evenement(e, EV_RENVOI, c, s, cible);
  }

  // c reçoit un projectile de la sorte s (o : renvoyeur, −1 : une machine) : une toque de moins.
  function toucher(e, c, o, s, k, vx, vy) {
    var credit = o >= 0 && e.eq[o] !== e.eq[c] ? o : -1;
    e.to[c]--; e.im[c] = k + ABRI; e.nk[c]++; e.ba[c] = s; e.bk[c] = k;
    if (credit >= 0) e.nh[credit]++;
    // Le choc le pousse un peu dans le sens du projectile.
    e.vx[c] += Math.trunc(vx / 5); e.vy[c] += Math.trunc(vy / 5);
    evenement(e, EV_TOUCHE, c, credit, s);
    if (e.to[c] > 0) return;
    e.vi[c] = V_KO; e.el[c] = k;
    e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0;
    evenement(e, EV_ELIMINE, c, credit, 0);
    var t = e.eq[c];
    e.bt[t]--;
    if (e.bt[t] <= 0) e.sv[t] = k;
  }

  // Le marmiton que le projectile i, arrivé en (x, y) depuis (xp, yp), touche à ce petit bond (−1 : aucun) :
  // le plus proche de (xp, yp), c'est-à-dire le premier sur sa trajectoire. Une poêle levée l'attrape un peu
  // plus loin que le corps, même à l'abri ; à l'abri sans poêle, il le traverse.
  function contact(e, i, x, y, xp, yp, k) {
    var r = rayonDe(e.qk[i]), o = e.qo[i], qui = -1, md = 0;
    for (var c = 0; c < e.nc; c++) {
      if (!debout(e, c)) continue;
      if (o >= 0 && (c === o || e.eq[c] === e.eq[o])) continue;     // un renvoi ne touche jamais un coéquipier
      var poele = poeleLevee(e, c, k);
      if (!poele && aLAbri(e, c, k)) continue;
      var R = PR + r + (poele ? POELE_PORTEE : 0), dx = x - e.px[c], dy = y - e.py[c];
      if (dx * dx + dy * dy >= R * R) continue;
      var ax = xp - e.px[c], ay = yp - e.py[c], d2 = ax * ax + ay * ay;
      if (qui < 0 || d2 < md) { qui = c; md = d2; }
    }
    return qui;
  }

  // Tarte en cloche qui tombe : une poêle levée sous elle la renvoie ; sinon, elle éclabousse.
  function atterrir(e, i, k) {
    var x = e.qtx[i], y = e.qty[i];
    if (!sansObstacle(e, x, y, 150)) { evenement(e, EV_ECRASE, x, y, TARTE + 8); retirer(e, i); return; }
    var qui = -1, md = 0, c, R = TARTE_RAYON + POELE_PORTEE;
    for (c = 0; c < e.nc; c++) {
      if (!debout(e, c) || !poeleLevee(e, c, k)) continue;
      var dx = e.px[c] - x, dy = e.py[c] - y, d2 = dx * dx + dy * dy;
      if (d2 < R * R && (qui < 0 || d2 < md)) { qui = c; md = d2; }
    }
    if (qui >= 0) { renvoyer(e, i, qui, k); return; }
    evenement(e, EV_ECRASE, x, y, TARTE);
    for (c = 0; c < e.nc; c++) {
      if (!debout(e, c) || aLAbri(e, c, k)) continue;
      var ex = e.px[c] - x, ey = e.py[c] - y;
      if (ex * ex + ey * ey < TARTE_RAYON * TARTE_RAYON) toucher(e, c, -1, TARTE, k, 0, 0);
    }
    retirer(e, i);
  }

  function voler(e, k) {
    var bord = e.HS + MUR + 450;
    for (var i = 0; i < e.qi.length; i++) {
      if (e.qk[i] === TARTE) {
        if (k >= e.q1[i]) { var avant = e.qi.length; atterrir(e, i, k); if (e.qi.length < avant) i--; }
        continue;
      }
      var vx = e.qvx[i], vy = e.qvy[i], x0 = e.qx[i], y0 = e.qy[i], r = rayonDe(e.qk[i]);
      var l = TR.racineEntiere(vx * vx + vy * vy), n = Math.max(1, Math.trunc((l + SOUS_PAS - 1) / SOUS_PAS));
      var xp = x0, yp = y0, fin = 0;
      for (var j = 1; j <= n; j++) {
        var x = x0 + Math.trunc(vx * j / n), y = y0 + Math.trunc(vy * j / n);
        var c = contact(e, i, x, y, xp, yp, k);
        if (c >= 0) {
          if (poeleLevee(e, c, k)) { renvoyer(e, i, c, k); fin = 1; }
          else { toucher(e, c, e.qo[i], e.qk[i], k, vx, vy); fin = 2; }
          break;
        }
        // Dans la cuisine, un meuble l'arrête (on s'abrite derrière) ; au-delà du comptoir, il s'écrase au mur.
        if (abs(x) < e.HS && abs(y) < e.HS && !sansObstacle(e, x, y, r)) { evenement(e, EV_ECRASE, x, y, e.qk[i] + 8); fin = 2; break; }
        if (abs(x) > bord || abs(y) > bord) { evenement(e, EV_ECRASE, x, y, e.qk[i] + 16); fin = 2; break; }
        xp = x; yp = y;
      }
      if (fin === 2) { retirer(e, i); i--; }
      else if (!fin) { e.qx[i] = x0 + vx; e.qy[i] = y0 + vy; }
    }
  }

  // Marmitons sans toque : sonnés sur place, puis ils sortent au bord, où ils encouragent les autres.
  function sortirSonnes(e, k) {
    for (var c = 0; c < e.nc; c++) if (e.vi[c] === V_KO && k >= e.el[c] + KO) { e.vi[c] = V_BORD; evenement(e, EV_BORD, c, 0, 0); }
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    batirCuisine(e);
    // En ligne, les places de départ tournent d'un cran à chaque manche : à 8, chacun part tour à tour face à
    // un côté et dans un coin (les deux familles de places ne sont pas tout à fait égales, la cuisine n'étant
    // symétrique que par quart de tour). Le cercle est cyclique : les coéquipiers restent côte à côte.
    // La scène suit e.sd (caméra du côté du départ, foule, place au bord).
    if (e.man > 0) for (c = 0; c < e.n; c++) if (e.sd[c] >= 0) e.sd[c] = (e.sd[c] + 1) % e.n;
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.im[c] = 0; e.pk[c] = 1; e.pw[c] = 0; e.pr[c] = 0;
      e.ba[c] = -1; e.bk[c] = 0; e.el[c] = 0; e.to[c] = 0;
      e.rk[c] = 0; e.rex[c] = 0; e.rey[c] = 0; e.rs[c] = 0;
      if (!e.ac[c]) { e.vi[c] = V_ABSENT; continue; }
      e.vi[c] = V_PISTE; e.to[c] = VIES;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1]; e.rex[c] = p[0]; e.rey[c] = p[1];
      // Regarde vers le centre.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
      if (!e.dx[c] && !e.dy[c]) e.dy[c] = -100;
    }
    for (var t = 0; t < CAMPS; t++) { e.bt[t] = 0; e.sv[t] = 0; e.tg[t] = 0; e.rb[t] = 0; e.rp[t] = 0; }
    for (c = 0; c < e.nc; c++) if (e.ac[c]) e.bt[e.eq[c]]++;
    viderProjectiles(e);
    e.cy = 0; e.vt = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.t0 = k; e.tE = 0; e.tX = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur; e.vt = k + TIR_PREMIER; e.tX = 0;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function equipesDebout(e) { var n = 0; for (var t = 0; t < CAMPS; t++) if (e.bt[t] > 0) n++; return n; }
  function toquesEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (debout(e, c) && e.eq[c] === t) n += e.to[c]; return n; }

  // Classement d'une manche : l'équipe t passe-t-elle devant u ? Le plus de toques à la fin ; puis l'équipe
  // éliminée la plus tard (une équipe encore debout passe devant toutes les autres) ; puis celle qui a gardé
  // ses toques le plus longtemps (somme, tick après tick, des toques de ses marmitons debout). 1, 0 ou −1.
  function devantManche(e, t, u, kFin) {
    if (e.rb[t] !== e.rb[u]) return e.rb[t] > e.rb[u] ? 1 : -1;
    var a = e.sv[t] || kFin + 1, b = e.sv[u] || kFin + 1;
    if (a !== b) return a > b ? 1 : -1;
    if (e.tg[t] !== e.tg[u]) return e.tg[t] > e.tg[u] ? 1 : -1;
    return 0;
  }

  // Fin d'une manche : RANG_POINTS trophées par équipe devancée (à égalité, le même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? toquesEquipe(e, t) : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && devantManche(e, t, u, k) > 0) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t]; e.tz[t] += e.tg[t];
    }
    for (var m = 0; m < e.ma.length; m++) e.ma[m] = 0;
    viderProjectiles(e);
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
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, HS: demiCote(n),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_TOUT,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE, vg: niv ? L.vg : 100,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, tX: 0, vt: 0, cy: 0,
      ob: [], mx: [], my: [], mk: [], ma: [], mr: [], mtx: [], mty: [], mcb: [],
      qi: [], qk: [], qx: [], qy: [], qvx: [], qvy: [], qo: [], qn: [], q0: [], q1: [], qsx: [], qsy: [], qtx: [], qty: [], nqi: 1,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0), vi: z8(0),
      to: z8(0), im: z8(0), pk: z8(1), pw: z8(0), pr: z8(0), ba: z8(-1), bk: z8(0), el: z8(0),
      bt: z8(0), sv: z8(0), tg: z8(0), rb: z8(0), rp: z8(0), pt: z8(0), tt: z8(0), tz: z8(0),
      nr: z8(0), nh: z8(0), nk: z8(0), np: z8(0),
      rk: z8(0), rex: z8(0), rey: z8(0), rs: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Cuisines des manches : la carrière impose la sienne ; en ligne, trois cuisines différentes.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le marmiton 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tablier des marmitons : au hasard ; celui du joueur d'après config.st.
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

  // Poêle levée : fenêtre de POELE ticks (celui-ci compris), recharge comptée depuis l'appui.
  function leverPoele(e, c, k) {
    if (e.ph !== 1 || !debout(e, c) || k < e.pr[c]) return;
    e.pk[c] = k; e.pw[c] = k + POELE - 1; e.pr[c] = k + POELE_RECHARGE; e.np[c]++;
    evenement(e, EV_POELE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if (o[1] || o[2]) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) leverPoele(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      for (c = 0; c < e.nc; c++) if (debout(e, c)) bouger(e, c);
      bousculer(e);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) coller(e, c);
      tirer(e, k);
      allumer(e, alea, k);
      voler(e, k);
      sortirSonnes(e, k);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) e.tg[e.eq[c]] += e.to[c];
      if (!e.tX && equipesDebout(e) <= 1) e.tX = k + FIN_DELAI;
      // Carrière : l'équipe du joueur est sortie, inutile de faire attendre (les autres finissent au classement).
      if (!e.tX && e.niv && e.bt[e.eq[0]] <= 0) e.tX = k + FIN_DELAI * 2;
      if (k >= e.tE || (e.tX && k >= e.tX)) finirManche(e, k);
    } else if (e.ph === 2) {
      sortirSonnes(e, k);
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Toques prises aux adversaires par des renvois (toutes manches), pour une équipe.
  function prises(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.nh[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis toques gardées à la fin des manches, puis temps passé
  // avec ses toques, puis toques prises par des renvois) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    if (e.tz[t] !== e.tz[u]) return e.tz[t] > e.tz[u] ? 1 : -1;
    var a = prises(e, t), b = prises(e, u);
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
