  /* Cache-Cache Laser — simulation, partie 3 : les robots.
     Un robot ne sait que ce que voit son équipe (e.vu, e.lv) et ce dont il se souvient : la dernière place
     où il a vu un adversaire, et la pièce qu'il est en train de fouiller. Tout ce souvenir est dans l'état
     (rejeu et reprise identiques). Jamais de connaissance de toute l'arène.
     Mémoire par camp : rk (prochaine réflexion), rb_ (adversaire visé), rv (tick où il l'a repéré),
     rmx, rmy, rmk (dernière place vue, et quand), rex, rey, rek (pièce à fouiller, et quand choisie),
     rpx, rpy, rpk (place au dernier contrôle d'immobilité, et tick du prochain contrôle), ra (arrêté jusqu'à ce tick),
     rr (graine de son hasard). */

  function ennemisDe(e, c) {
    var m = 0;
    for (var o = 0; o < e.nc; o++) if (e.ac[o] && e.vi[o] && e.eq[o] !== e.eq[c]) m |= 1 << o;
    return m;
  }
  function plusProche(e, c, masque) {
    var best = -1, bd = 0;
    for (var o = 0; o < e.nc; o++) {
      if (!((masque >> o) & 1)) continue;
      var dx = e.px[o] - e.px[c], dy = e.py[o] - e.py[c], d = dx * dx + dy * dy;
      if (best < 0 || d < bd) { best = o; bd = d; }
    }
    return best;
  }

  // Une case sûre voisine de la case (fx, fy) (elle-même d'abord), la plus proche du but selon D (si D est
  // donné), sinon la première trouvée. null s'il n'y en a pas.
  function caseSureProche(G, fx, fy, D) {
    var NF = G.NF, best = null, bd = -1;
    for (var r = 0; r <= 2 && !best; r++) {
      for (var dy = -r; dy <= r; dy++) for (var dx = -r; dx <= r; dx++) {
        if (abs(dx) !== r && abs(dy) !== r) continue;
        var x = fx + dx, y = fy + dy;
        if (x < 0 || y < 0 || x >= NF || y >= NF || !G.sur[y * NF + x]) continue;
        var d = D ? D[y * NF + x] : 0;
        if (D && d < 0) continue;
        if (!best || d < bd) { best = [x, y]; bd = d; }
      }
    }
    return best;
  }

  // Le point vers lequel marcher pour aller en (bx, by) : centre d'une case sûre, deux pas plus loin sur le
  // plus court chemin. null si le but est atteint ou hors d'atteinte.
  function etape(e, G, c, bx, by) {
    var b = caseDe(G, bx, by), cb = caseSureProche(G, b[0], b[1], null);
    if (!cb) return null;
    var D = distances(G, cb[0], cb[1]), p = caseDe(G, e.px[c], e.py[c]), cp = caseSureProche(G, p[0], p[1], D);
    if (!cp) return null;
    var x = cp[0], y = cp[1], NF = G.NF;
    for (var s = 0; s < 2; s++) {
      var d = D[y * NF + x];
      if (d <= 0) break;
      for (var k = 0; k < 8; k++) {
        var nx = x + VX[k], ny = y + VY[k], n = ny * NF + nx;
        if (D[n] !== d - 1) continue;
        if (VX[k] && VY[k] && (!G.sur[y * NF + nx] || !G.sur[ny * NF + x])) continue;
        x = nx; y = ny; break;
      }
    }
    var w = centreCase(G, x, y);
    var dx = w[0] - e.px[c], dy = w[1] - e.py[c];
    if (D[y * NF + x] === 0 && dx * dx + dy * dy < 200 * 200) return null;
    return w;
  }

  // Une nouvelle pièce à fouiller, au hasard, de préférence ni trop près ni trop loin (de 2 à 9 m) : un robot
  // fouille d'abord son coin de l'arène.
  function nouvellePiece(e, G, c, alea, k) {
    var n = G.pieces.length / 2, i = 0, x = 0, y = 0;
    for (var essai = 0; essai < 6; essai++) {
      i = alea(n); x = G.pieces[2 * i]; y = G.pieces[2 * i + 1];
      var dx = x - e.px[c], dy = y - e.py[c], d2 = dx * dx + dy * dy;
      if (d2 >= 2000 * 2000 && d2 <= 9000 * 9000) break;
    }
    e.rex[c] = x; e.rey[c] = y; e.rek[c] = k;
  }

  // Hasard propre à chaque robot (graine dans l'état, e.rr) : l'ordre dans lequel le moteur fait réfléchir
  // les robots ne change rien à leurs tirages (mêmes calculs que le hasard du moteur).
  function aleaRobot(e, c) {
    return function (n) {
      n = n | 0;
      if (n <= 1) return 0;
      var a = ((e.rr[c] >>> 0) + 0x6D2B79F5) >>> 0;
      e.rr[c] = a;
      var t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) % n;
    };
  }

  function bot(e, c, niveau) {
    var ordres = [], alea = aleaRobot(e, c);
    if (e.ph !== 1 || !e.vi[c]) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3], G = grille(e);
    var ennemis = ennemisDe(e, c), aVue = e.lv[c] & ennemis, vus = e.vu[e.eq[c]] & ennemis;
    var dir = null, tir = false, but = null;

    if (aVue) {
      // Un adversaire en vue : le repérer (temps de réaction), se tourner vers lui, tirer.
      var o = plusProche(e, c, aVue);
      // Délai de réaction : de F.re à 3 F.re ticks (premier tir au plus tôt F.re ticks après l'avoir vu). Il
      // varie assez d'un robot à l'autre pour que deux robots qui se découvrent ensemble tirent rarement au
      // même tick (ils sortiraient tous les deux).
      if (o !== e.rb_[c]) { e.rb_[c] = o; e.rv[c] = k + alea(2 * F.re + 1); }
      e.rmx[c] = e.px[o]; e.rmy[c] = e.py[o]; e.rmk[c] = k;
      var d = cranVers(e.px[o] - e.px[c], e.py[o] - e.py[c]);
      if (k - e.rv[c] >= F.re) {
        dir = d;
        if (k >= e.rc[c] && (e.gx[c] === d[0] && e.gy[c] === d[1] || F.chasse >= 2) && alea(100) < F.tir) {
          tir = true;
          // Erreur de visée : le tir part un cran à côté.
          if (alea(100) < F.err) { var j = DIRS.indexOf(d[0] * 3 + d[1]); var a = DIRS[(j + (alea(2) ? 1 : 7)) % 8]; var sx = Math.round(a / 3) | 0; dir = [sx, (a - 3 * sx) | 0]; }
        }
      } else if (F.chasse >= 1) but = [e.px[o], e.py[o]];
    } else {
      e.rb_[c] = -1;
      if (vus && F.chasse >= 1) {
        // Un coéquipier voit un adversaire : y aller.
        var v = plusProche(e, c, vus);
        e.rmx[c] = e.px[v]; e.rmy[c] = e.py[v]; e.rmk[c] = k;
        but = [e.px[v], e.py[v]];
      } else if (e.rmk[c] >= 0 && F.chasse >= 1 && k - e.rmk[c] <= F.mem) {
        // Souvenir récent : aller voir là où il était.
        var mx = e.rmx[c] - e.px[c], my = e.rmy[c] - e.py[c];
        if (mx * mx + my * my < 700 * 700) e.rmk[c] = -1; else but = [e.rmx[c], e.rmy[c]];
      }
      if (!but) {
        // Fouiller l'arène, une pièce après l'autre.
        var ex = e.rex[c] - e.px[c], ey = e.rey[c] - e.py[c];
        if (e.rek[c] < 0 || k - e.rek[c] > 400) nouvellePiece(e, G, c, alea, k);
        else if (ex * ex + ey * ey < 700 * 700) {
          // Arrivé : il s'arrête un moment pour regarder autour de lui, puis repart ailleurs.
          e.ra[c] = k + F.pause + alea(F.pause + 1);
          nouvellePiece(e, G, c, alea, k);
        }
        if (k < e.ra[c]) dir = [0, 0]; else but = [e.rex[c], e.rey[c]];
      }
    }

    // Immobile alors qu'il veut avancer (coincé contre un autre joueur) : une autre pièce.
    if (k >= e.rpk[c] && k >= e.ra[c]) {
      var qx = e.px[c] - e.rpx[c], qy = e.py[c] - e.rpy[c];
      if (!aVue && qx * qx + qy * qy < 300 * 300 && e.rpk[c] > 0) { nouvellePiece(e, G, c, alea, k); but = [e.rex[c], e.rey[c]]; e.rmk[c] = -1; }
      e.rpx[c] = e.px[c]; e.rpy[c] = e.py[c]; e.rpk[c] = k + 30;
    }

    if (but && (k >= e.rk[c] || !(e.jx[c] || e.jy[c]))) {
      e.rk[c] = k + F.d;
      var w = etape(e, G, c, but[0], but[1]);
      if (w) dir = cranVers(w[0] - e.px[c], w[1] - e.py[c]);
      else if (!aVue) { nouvellePiece(e, G, c, alea, k); e.rmk[c] = -1; }
    }
    if (dir && (dir[0] !== e.jx[c] || dir[1] !== e.jy[c] || (dir[0] || dir[1]) && (dir[0] !== e.gx[c] || dir[1] !== e.gy[c]))) ordres.push([1, dir[0] * 100, dir[1] * 100]);
    else if (!dir && k < e.ra[c] && (e.jx[c] || e.jy[c])) ordres.push([1, 0, 0]);
    if (tir) ordres.push([2]);
    return ordres;
  }
  // Les huit crans, dans l'ordre du tour (codés 3 sx + sy).
  var DIRS = [3, 4, 1, -2, -3, -4, -1, 2];
