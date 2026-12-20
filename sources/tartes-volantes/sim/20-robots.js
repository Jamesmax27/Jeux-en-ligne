  /* Tartes Volantes — simulation, partie 3 : les robots (dans la simulation : mêmes décisions sur tous les
     appareils). Un robot regarde les dangers qui arrivent (projectiles en vol, machines allumées : leur
     ligne de tir ou l'ombre de la tarte), choisit autour de lui l'endroit le plus sûr qu'il peut atteindre
     en ligne droite, et lève sa poêle quand un projectile va le toucher. Les petites forces voient les
     dangers tard, se trompent d'endroit et ratent souvent le bon moment ; les grandes s'abritent derrière
     les meubles et se tournent vers un adversaire avant de renvoyer. Mémoire du robot dans l'état : rk
     (prochaine décision), rex, rey (endroit visé), rs (poêle : tick prévu de l'appui, ou −tick jusqu'auquel
     il a renoncé). */

  // Directions des endroits essayés autour du robot (8 directions de la table du moteur) et distances.
  var ESSAIS_DIST = [650, 1350, 2300];

  // Une menace en ligne droite : départ (x, y), vitesse (vx, vy) par tick, rayon r, qui ne part que dans
  // « attente » ticks. Rangées dans une liste plate de 7 nombres par menace : [x, y, vx, vy, r, attente, sorte]
  // (sorte −1 : une tarte, qui tombe en (x, y) au bout de « attente » ticks, rayon r).
  // Le robot c remarque-t-il ce danger (clé : tir d'une machine, ou renvoi) ?
  // Tirage fixe pour un danger donné (même réponse à chaque tick), d'après la force.
  function remarque(c, cle, F) {
    if (F.voit >= 100) return true;
    return ((Math.imul(cle * 8 + c + 1, -1640531535) >>> 8) % 100) < F.voit;
  }

  function menaces(e, c, k, F) {
    var l = [], i, m, o;
    for (i = 0; i < e.qi.length; i++) {
      o = e.qo[i];
      if (o >= 0 && (o === c || e.eq[o] === e.eq[c])) continue;
      // Clé du danger : le tir d'une machine (même tirage avant et après le tir), ou chaque renvoi.
      if (!remarque(c, e.qn[i] ? 50000000 + e.qi[i] * 16 + e.qn[i] : e.q0[i] * 64 + (e.qsx[i] & 63), F)) continue;
      if (e.qk[i] === TARTE) { if (e.q1[i] - k <= F.vue) l.push(e.qtx[i], e.qty[i], 0, 0, TARTE_RAYON, e.q1[i] - k, -1); }
      else l.push(e.qx[i], e.qy[i], e.qvx[i], e.qvy[i], rayonDe(e.qk[i]), 0, e.qk[i]);
    }
    for (m = 0; m < e.mx.length; m++) {
      if (!e.ma[m] || !remarque(c, e.ma[m] * 64 + (e.mx[m] & 63), F)) continue;
      var t0 = e.ma[m] - k, s = e.mk[m], dx = e.mtx[m] - e.mx[m], dy = e.mty[m] - e.my[m], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
      if (t0 > F.vue) continue;
      if (s === TARTE) { var t = t0 + dureeVol(TARTE, d); if (t <= F.vue) l.push(e.mtx[m], e.mty[m], 0, 0, TARTE_RAYON, t, -1); }
      else if (s === TOMATE) l.push(e.mx[m], e.my[m], Math.trunc(dx * TOMATE_VIT / d), Math.trunc(dy * TOMATE_VIT / d), TOMATE_R, t0, TOMATE);
      else {
        var ux = Math.trunc(dx * 1024 / d), uy = Math.trunc(dy * 1024 / d), mi = (POIS_NB - 1) >> 1;
        for (var p = 0; p < POIS_NB; p++) {
          var a = ((p - mi) * POIS_ECART) & 63, co = TR.cosinus(a), si = TR.sinus(a);
          var rx = Math.trunc((ux * co - uy * si) / 1024), ry = Math.trunc((ux * si + uy * co) / 1024);
          l.push(e.mx[m], e.my[m], Math.trunc(rx * POIS_VIT / 1024), Math.trunc(ry * POIS_VIT / 1024), POIS_R, t0, POIS);
        }
      }
    }
    return l;
  }

  // Un meuble arrête-t-il ce qui va en ligne droite de (x0, y0) à (x1, y1) ? (points pris tous les 300 environ)
  function arrete(e, x0, y0, x1, y1, r) {
    var dx = x1 - x0, dy = y1 - y0, l = TR.racineEntiere(dx * dx + dy * dy), n = Math.min(14, Math.trunc(l / 300));
    for (var j = 1; j <= n; j++) {
      var x = x0 + Math.trunc(dx * j / (n + 1)), y = y0 + Math.trunc(dy * j / (n + 1));
      if (abs(x) < e.HS && abs(y) < e.HS && !sansObstacle(e, x, y, r)) return true;
    }
    return false;
  }

  // Dans combien de ticks la menace j (liste de menaces()) passe-t-elle sur le cercle (x, y, R0 + son rayon) ?
  // −1 si elle n'y passe pas (ou si un meuble l'arrête avant, pour un robot qui le sait).
  function passage(e, l, j, x, y, R0, abri) {
    var qx = l[j], qy = l[j + 1], vx = l[j + 2], vy = l[j + 3], R = R0 + l[j + 4], at = l[j + 5];
    if (l[j + 6] < 0) {
      var ex = x - qx, ey = y - qy;
      return ex * ex + ey * ey < (R - PR) * (R - PR) ? at : -1;     // tarte : le centre dans l'éclaboussure
    }
    var vv = vx * vx + vy * vy;
    if (!vv) return -1;
    var rx = x - qx, ry = y - qy, t = Math.trunc((rx * vx + ry * vy) / vv);
    if (t < 0) return -1;
    var cx = qx + vx * t, cy = qy + vy * t, dx = x - cx, dy = y - cy;
    if (dx * dx + dy * dy >= R * R) return -1;
    if (abri && arrete(e, qx, qy, cx, cy, l[j + 4])) return -1;
    return t + at;
  }

  // Danger du point (x, y) pour un robot : grand si une menace y passe bientôt.
  function danger(e, l, x, y, F) {
    var s = 0;
    for (var j = 0; j < l.length; j += 7) {
      var t = passage(e, l, j, x, y, PR + F.marge, F.abri);
      if (t >= 0 && t <= F.vue) s += 60 + (F.vue - t) * 8;
    }
    return s;
  }

  // Le robot c peut-il aller tout droit en (x, y) ?
  function atteignable(e, c, x, y) {
    if (!libre(e, x, y, PR)) return false;
    var x0 = e.px[c], y0 = e.py[c];
    for (var j = 1; j <= 3; j++) if (!sansObstacle(e, x0 + Math.trunc((x - x0) * j / 4), y0 + Math.trunc((y - y0) * j / 4), PR - 40)) return false;
    return true;
  }

  // Gêne d'un endroit sans danger : trop près du bord (les machines y tirent de près) ou d'un autre marmiton.
  function gene(e, c, x, y) {
    var g = 0, lim = Math.trunc(e.HS * 62 / 100), ax = abs(x), ay = abs(y);
    if (ax > lim) g += Math.trunc((ax - lim) / 25);
    if (ay > lim) g += Math.trunc((ay - lim) / 25);
    for (var o = 0; o < e.nc; o++) {
      if (o === c || !debout(e, o)) continue;
      var dx = e.px[o] - x, dy = e.py[o] - y, d2 = dx * dx + dy * dy;
      if (d2 < 1600 * 1600) g += Math.trunc((1600 - TR.racineEntiere(d2)) / 20);
    }
    return g;
  }

  function penser(e, c, F, alea, k) {
    var l = menaces(e, c, k, F), mieux = -1, bx = e.px[c], by = e.py[c];
    // Endroits essayés : rester là, l'endroit visé jusqu'ici, et 24 points autour (8 directions, 3 distances).
    var xs = [e.px[c], e.rex[c]], ys = [e.py[c], e.rey[c]], i, j;
    for (i = 0; i < 8; i++) for (j = 0; j < ESSAIS_DIST.length; j++) {
      var a = (i * 8 + (alea(3) - 1)) & 63, r = ESSAIS_DIST[j];
      xs.push(e.px[c] + Math.trunc(TR.cosinus(a) * r / 1024)); ys.push(e.py[c] + Math.trunc(TR.sinus(a) * r / 1024));
    }
    for (i = 0; i < xs.length; i++) {
      var x = xs[i], y = ys[i];
      if (i > 0 && !atteignable(e, c, x, y)) continue;
      var dx = x - e.px[c], dy = y - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
      var mx = e.px[c] + (dx >> 1), my = e.py[c] + (dy >> 1);
      var s = danger(e, l, x, y, F) * 4 + (i > 0 ? danger(e, l, mx, my, F) * 2 : 0) + gene(e, c, x, y) + Math.trunc(d / 60) + alea(30);
      if (i === 1) s -= 25;                     // garder son idée : pas de va-et-vient
      if (mieux < 0 || s < mieux) { mieux = s; bx = x; by = y; }
    }
    // Erreur de la petite force : il vise un peu à côté (si l'endroit reste libre).
    if (F.err) {
      var ex = bx + alea(2 * F.err + 1) - F.err, ey = by + alea(2 * F.err + 1) - F.err;
      if (atteignable(e, c, ex, ey)) { bx = ex; by = ey; }
    }
    e.rex[c] = bx; e.rey[c] = by;
  }

  // Le premier contact d'une menace avec la poêle de c, en ticks (−1 : aucun dans les 12 prochains).
  function contactPoele(e, c, k, F) {
    var l = menaces(e, c, k, { vue: 12, voit: F.voit }), t = -1;
    for (var j = 0; j < l.length; j += 7) {
      var p = passage(e, l, j, e.px[c], e.py[c], PR + POELE_PORTEE, F.abri);
      if (p >= 0 && p <= 12 && (t < 0 || p < t)) t = p;
    }
    return t;
  }

  function adversaireProche(e, c) {
    var mieux = -1, md = 0;
    for (var o = 0; o < e.nc; o++) {
      if (o === c || !debout(e, o) || e.eq[o] === e.eq[c]) continue;
      var dx = e.px[o] - e.px[c], dy = e.py[o] - e.py[c], d2 = dx * dx + dy * dy;
      if (mieux < 0 || d2 < md) { mieux = o; md = d2; }
    }
    return mieux;
  }

  function vers(e, c, x, y) {
    var dx = x - e.px[c], dy = y - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 140) return [0, 0];
    var f = d < 500 ? 60 : 100;
    return [Math.trunc(dx * f / d), Math.trunc(dy * f / d)];
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || e.vi[c] !== V_PISTE) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var j = vers(e, c, e.rex[c], e.rey[c]), poele = false;
    // Poêle : au premier signe d'un contact proche, le robot décide une fois (selon sa force) s'il la lèvera,
    // et quand (avec une erreur d'autant plus grande qu'il est petit).
    if (k >= e.pr[c]) {
      var tc = e.rs[c] < 0 && k < -e.rs[c] ? -1 : contactPoele(e, c, k, F);
      if (tc >= 0 && e.rs[c] <= 0) {
        if (alea(100) < F.poele) e.rs[c] = k + Math.max(0, tc - 2 + alea(2 * F.decal + 1) - F.decal);
        else e.rs[c] = -(k + tc + 3);
      }
      if (e.rs[c] > 0 && k >= e.rs[c]) { poele = true; e.rs[c] = 0; }
    } else if (e.rs[c] > 0) e.rs[c] = 0;
    // Poêle levée (ou levée maintenant) : le robot qui sait viser se tourne vers l'adversaire le plus proche.
    if (F.vise && (poele || poeleLevee(e, c, k))) {
      var o = adversaireProche(e, c);
      if (o >= 0) {
        var dx = e.px[o] - e.px[c], dy = e.py[o] - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
        j = [Math.trunc(dx * 40 / d), Math.trunc(dy * 40 / d)];
        if (!j[0] && !j[1]) j = [0, dy < 0 ? -40 : 40];
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (poele) ordres.push([2]);
    return ordres;
  }
