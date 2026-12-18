
  // ==========================================================================
  // AMEUBLEMENT : chaque pièce est meublée d'après la recette de son type, avec un hasard fixe
  // (même décor pour tous les joueurs, à chaque partie). Les passages entre les portes restent libres.
  // ==========================================================================

  function blocDe(T) { return [Math.max(1, Math.ceil(T.l - 0.1)), Math.max(1, Math.ceil(T.p - 0.1))]; }

  // Pose un meuble : centre (x, y), face tournée vers r. cases : cases occupées (indices dans l'étage).
  function poserMeuble(N, cle, e, x, y, r, piece, cases, o) {
    var T = MEUBLES[cle];
    if (!T) throw new Error(N.id + ' : meuble inconnu « ' + cle + ' »');
    var m = { i: N.meubles.length, t: cle, T: T, e: e, x: x, y: y, r: r, piece: piece, o: o || {}, cont: -1, cach: -1, emps: [] };
    N.meubles.push(m);
    var i, haut = T.h >= 1.5 && !T.verre;
    if (T.b === 1 && cases) for (i = 0; i < cases.length; i++) N.occ[e * N.n + cases[i]] = haut ? O_HAUT : O_BAS;
    // meuble sans obstacle pour les gardes (chaise, buisson…) : sa case reste libre, mais plus rien d'autre n'y est posé
    if (T.b !== 1 && cases) for (i = 0; i < cases.length; i++) N.res[e * N.n + cases[i]] = 1;
    // repère du meuble : f = avant, u = largeur
    var fx = DX[r], fy = DY[r], ux = -fy, uy = fx;
    var demiL = T.l / 2, demiP = T.p / 2;
    var hx = (r === 0 || r === 2) ? demiL : demiP, hy = (r === 0 || r === 2) ? demiP : demiL;
    m.x0 = x - hx; m.x1 = x + hx; m.y0 = y - hy; m.y1 = y + hy;
    if (T.b) N.boites.push({ e: e, x0: m.x0, y0: m.y0, x1: m.x1, y1: m.y1, h: T.h, m: m.i });
    // conteneur (tiroirs, vitrine, coffre, casier)
    if (T.ge) {
      m.cont = N.conts.length;
      N.conts.push({ i: m.cont, m: m.i, ge: T.ge, e: e, x: x, y: y, emps: [], rare: !!(o && o.rare) });
    }
    var emp = T.emp || [], j;
    for (j = 0; j < emp.length; j++) {
      var q = emp[j], ge = q[3];
      var sous = ge === 'V' || ge === 'R';
      ajouterEmp(N, m, x + ux * q[0] + fx * q[1], y + uy * q[0] + fy * q[1], q[2], ge, sous ? m.cont : -1);
    }
    // objets cachés (à fouiller) : au-dessus du meuble, une fois sortis
    if (T.fo && T.ge !== 'vitrine') {
      for (j = 0; j < T.fo; j++) {
        var dec = (j - (T.fo - 1) / 2) * Math.min(0.32, (T.l - 0.2) / T.fo);
        ajouterEmp(N, m, x + ux * dec + fx * (demiP * 0.3), y + uy * dec + fy * (demiP * 0.3), Math.min(T.h, 1.25) + 0.02, 'C', m.cont);
      }
    }
    if (T.ca) { m.cach = N.cachettes.length; N.cachettes.push({ i: m.cach, m: m.i, type: T.ca, e: e, x: x, y: y, fx: fx, fy: fy }); }
    if (T.lu) N.lumieres.push({ e: e, x: x, y: y, z: T.lu[2], r: T.lu[0], i: T.lu[1], piece: piece, m: m.i, ext: piece >= 0 && N.pieces[piece].ext });
    if (T.role) { (N.roles[T.role] = N.roles[T.role] || []).push(m.i); if (T.role === 'lit') N.lits.push(m.i); }
    return m;
  }
  function ajouterEmp(N, m, x, y, z, ge, cont) {
    var k = { i: N.emps.length, e: m.e, x: x, y: y, z: z, g: ge, m: m.i, cont: cont, piece: m.piece, ob: (m.o && m.o.ob) || m.T.ob || null, acces: -1 };
    N.emps.push(k);
    m.emps.push(k.i);
    if (cont >= 0) N.conts[cont].emps.push(k.i);
    return k;
  }

  function meubler(N, plan) {
    var W = N.W, n = N.n, i, j;

    // a) Cases à garder libres : seuils des portes, et un chemin entre eux dans chaque pièce.
    for (i = 0; i < N.pieces.length; i++) {
      var P = N.pieces[i];
      if (P.type === 'escalier' || P.type === 'tremie' || P.type === 'mer' || P.type === 'piscine') continue;
      var seuils = [], vus = {};
      for (j = 0; j < P.cases.length; j++) {
        var c = P.cases[j], y = (c / W) | 0, x = c - y * W;
        for (var d = 0; d < 4; d++) {
          var code = areteCode(N, P.e, x, y, d), v = pieceEn(N, P.e, x + DX[d], y + DY[d]);
          if (v === i || v < 0) continue;
          if (code !== A_RIEN && code !== A_PORTE && code !== A_FEN) continue;
          var Pv = N.pieces[v];
          if (Pv.type === 'mer' || Pv.type === 'piscine') continue;
          if (!vus[c]) { vus[c] = 1; seuils.push(c); }
          N.res[P.e * n + c] = 1;
          if (code === A_PORTE || code === A_FEN) {
            // la case d'après, vers l'intérieur
            var xi = x - DX[d], yi = y - DY[d];
            if (pieceEn(N, P.e, xi, yi) === i) N.res[P.e * n + yi * W + xi] = 1;
          }
        }
      }
      P.seuils = seuils;
      if (!seuils.length) continue;
      // parcours en largeur depuis le premier seuil
      var pere = {}, file = [seuils[0]], t = 0;
      pere[seuils[0]] = -1;
      while (t < file.length) {
        var c0 = file[t++], y0 = (c0 / W) | 0, x0 = c0 - y0 * W;
        for (var d2 = 0; d2 < 4; d2++) {
          var x2 = x0 + DX[d2], y2 = y0 + DY[d2];
          if (pieceEn(N, P.e, x2, y2) !== i || areteCode(N, P.e, x0, y0, d2) !== A_RIEN) continue;
          var c2 = y2 * W + x2;
          if (pere[c2] === undefined) { pere[c2] = c0; file.push(c2); }
        }
      }
      var cibles = seuils.slice(1);
      if (seuils.length > 14) { cibles = []; for (j = 1; j < seuils.length; j += 5) cibles.push(seuils[j]); }
      // toujours un chemin vers le milieu de la pièce
      var mx = (P.x0 + P.x1) >> 1, my = (P.y0 + P.y1) >> 1;
      if (pieceEn(N, P.e, mx, my) === i) cibles.push(my * W + mx);
      for (j = 0; j < cibles.length; j++) {
        var cc = cibles[j];
        while (cc !== undefined && cc >= 0) { N.res[P.e * n + cc] = 1; cc = pere[cc]; }
      }
    }

    // points du plan à garder libres : départ, extraction, grappins, points de ronde écrits en cases
    (function () {
      var X = plan.extraction, q, k2;
      for (var yy = X[2]; yy < X[2] + X[4]; yy++) for (var xx = X[1]; xx < X[1] + X[3]; xx++) N.res[gDe(N, X[0], xx, yy)] = 1;
      for (k2 = 0; k2 < (plan.depart || []).length; k2++) N.res[gDe(N, X[0], plan.depart[k2][0], plan.depart[k2][1])] = 1;
      for (k2 = 0; k2 < (plan.grappins || []).length; k2++) { q = plan.grappins[k2]; N.res[gDe(N, q[0], q[1], q[2])] = 1; N.res[gDe(N, q[3], q[4], q[5])] = 1; }
      var listes = (plan.rondes || []).concat((plan.postes || []).map(function (p0) { return [p0[0]]; }));
      for (k2 = 0; k2 < listes.length; k2++) for (var k3 = 0; k3 < listes[k2].length; k3++) { q = listes[k2][k3]; if (typeof q !== 'string') N.res[gDe(N, q[0], q[1], q[2])] = 1; }
    })();

    // b) Meubles écrits dans le plan : [meuble, case x, case y, côté, options]
    //    côté N, E, S ou O : dos contre ce côté de la case ; n, e, s, o : posé au milieu de son bloc, tourné vers ce côté.
    for (var e = 0; e < N.E; e++) {
      var Ms = plan.etages[e].meubles || [];
      for (i = 0; i < Ms.length; i++) {
        var q = Ms[i], T = MEUBLES[q[0]];
        if (!T) throw new Error(N.id + ' : meuble inconnu « ' + q[0] + ' »');
        var cote = q[3] || 'S', piece = pieceEn(N, e, q[1], q[2]);
        if (piece < 0) { N.problemes.push('meuble ' + q[0] + ' en ' + q[1] + ',' + q[2] + ' : hors de toute pièce'); continue; }
        if ('NESO'.indexOf(cote) >= 0) {
          var cand = blocMur(N, e, piece, T, q[1], q[2], COTES[cote], true);
          if (!cand) { N.problemes.push('meuble ' + q[0] + ' en ' + q[1] + ',' + q[2] + ' : pas la place'); continue; }
          poserBloc(N, q[0], e, piece, cand, q[4]);
        } else {
          var r = 'neso'.indexOf(cote);
          var cz = blocMilieu(N, e, piece, T, q[1], q[2], r < 0 ? 2 : r, true);
          if (!cz) { N.problemes.push('meuble ' + q[0] + ' en ' + q[1] + ',' + q[2] + ' : pas la place'); continue; }
          poserBloc(N, q[0], e, piece, cz, q[4]);
        }
      }
    }

    // c) Recettes des types de pièce.
    for (i = 0; i < N.pieces.length; i++) {
      var Pi = N.pieces[i];
      if (Pi.o.nu) continue;
      var rec = (Pi.o.rec0 || Pi.T.rec).concat(Pi.o.rec || []);
      var h = Hasard(graineDe(N.id + '/m/' + Pi.id));
      for (j = 0; j < rec.length; j++) appliquer(N, Pi, rec[j], h);
    }

    // d) Interrupteurs : près de la première porte de chaque pièce éclairée.
    for (i = 0; i < N.pieces.length; i++) {
      var Pe = N.pieces[i];
      if (Pe.ext || !Pe.T.lum[0] || Pe.type === 'escalier' || Pe.type === 'tremie' || !Pe.seuils) continue;
      var fait = false;
      for (j = 0; j < Pe.seuils.length && !fait; j++) {
        var cs = Pe.seuils[j], ys = (cs / W) | 0, xs = cs - ys * W;
        for (var ds = 0; ds < 4 && !fait; ds++) {
          if (areteCode(N, Pe.e, xs, ys, ds) !== A_PORTE) continue;
          for (var sens = 1; sens <= 3 && !fait; sens += 2) {
            var tt = (ds + sens) & 3, xv = xs + DX[tt], yv = ys + DY[tt];
            if (pieceEn(N, Pe.e, xv, yv) !== i || areteCode(N, Pe.e, xv, yv, ds) !== A_MUR) continue;
            Pe.inter = N.inters.length;
            N.inters.push({ i: Pe.inter, piece: i, e: Pe.e, x: xv + 0.5 + DX[ds] * 0.44 - DX[tt] * 0.25, y: yv + 0.5 + DY[ds] * 0.44 - DY[tt] * 0.25, d: ds });
            fait = true;
          }
        }
      }
    }

    // e) Accès de chaque emplacement et de chaque meuble utile : la case libre d'où on l'atteint.
    for (i = 0; i < N.emps.length; i++) {
      var k = N.emps[i];
      k.acces = accesDe(N, k.e, k.x, k.y);
    }
  }

  // Case libre d'où l'on atteint le point (x, y) : la plus proche, sans mur entre les deux.
  function accesDe(N, e, x, y) {
    var cx = Math.floor(x), cy = Math.floor(y), meilleur = -1, md = 1e9;
    for (var yy = cy - 2; yy <= cy + 2; yy++) for (var xx = cx - 2; xx <= cx + 2; xx++) {
      if (xx < 0 || yy < 0 || xx >= N.W || yy >= N.H) continue;
      var g = gDe(N, e, xx, yy);
      if (N.occ[g] !== O_LIBRE) continue;
      var dd = dist2(xx + 0.5, yy + 0.5, x, y);
      if (dd > (R.portee - 0.15) * (R.portee - 0.15) || dd >= md) continue;
      if (!sansMur(N, e, xx + 0.5, yy + 0.5, x, y)) continue;
      md = dd; meilleur = g;
    }
    return meilleur;
  }

  // Bloc d'un meuble contre un mur : la case (x, y) est la première le long du mur, côté d = le mur.
  // force : meuble du plan (on ne demande ni mur, ni case non réservée).
  function blocMur(N, e, piece, T, x, y, d, force) {
    var b = blocDe(T), k = b[0], dp = b[1], t = (d + 1) & 3, od = (d + 2) & 3, cases = [], i, j;
    for (i = 0; i < k; i++) {
      var ax = x + DX[t] * i, ay = y + DY[t] * i;
      if (!force) { var code = areteCode(N, e, ax, ay, d); if (code !== A_MUR && code !== A_HAIE) return null; }
      for (j = 0; j < dp; j++) {
        var bx = ax + DX[od] * j, by = ay + DY[od] * j;
        if (pieceEn(N, e, bx, by) !== piece) return null;
        var g = gDe(N, e, bx, by);
        if (N.occ[g] !== O_LIBRE) return null;
        if (!force && N.res[g]) return null;
        if (j > 0 && areteCode(N, e, bx, by, d) !== A_RIEN) return null;
        if (i > 0 && areteCode(N, e, bx, by, (t + 2) & 3) !== A_RIEN) return null;
        cases.push(by * N.W + bx);
      }
    }
    // centre : au milieu le long du mur, le dos contre le mur
    var mx = x + 0.5 + DX[t] * (k - 1) / 2 + DX[d] * 0.5 - DX[d] * (T.p / 2 + 0.06);
    var my = y + 0.5 + DY[t] * (k - 1) / 2 + DY[d] * 0.5 - DY[d] * (T.p / 2 + 0.06);
    return { x: mx, y: my, r: od, cases: cases, ax: x, ay: y, d: d, t: t, k: k, dp: dp };
  }
  // Bloc d'un meuble posé au milieu : (x, y) = première case (coin nord-ouest), face vers r.
  function blocMilieu(N, e, piece, T, x, y, r, force) {
    var b = blocDe(T), lx = (r === 0 || r === 2) ? b[0] : b[1], ly = (r === 0 || r === 2) ? b[1] : b[0], cases = [];
    for (var j = 0; j < ly; j++) for (var i = 0; i < lx; i++) {
      var bx = x + i, by = y + j;
      if (pieceEn(N, e, bx, by) !== piece) return null;
      var g = gDe(N, e, bx, by);
      if (N.occ[g] !== O_LIBRE) return null;
      if (!force && N.res[g]) return null;
      if (!force) for (var d = 0; d < 4; d++) if (areteCode(N, e, bx, by, d) !== A_RIEN) return null;
      if (i > 0 && areteCode(N, e, bx, by, 3) !== A_RIEN) return null;
      if (j > 0 && areteCode(N, e, bx, by, 0) !== A_RIEN) return null;
      cases.push(by * N.W + bx);
    }
    return { x: x + lx / 2, y: y + ly / 2, r: r, cases: cases, ax: x, ay: y, lx: lx, ly: ly };
  }
  function poserBloc(N, cle, e, piece, bloc, o) { return poserMeuble(N, cle, e, bloc.x, bloc.y, bloc.r, piece, bloc.cases, o); }

  // Tous les blocs possibles d'un meuble contre les murs d'une pièce (coin : seulement dans un angle).
  function candidatsMur(N, P, T, coin) {
    var liste = [], W = N.W;
    for (var j = 0; j < P.cases.length; j++) {
      var c = P.cases[j], y = (c / W) | 0, x = c - y * W;
      for (var d = 0; d < 4; d++) {
        var bl = blocMur(N, P.e, P.i, T, x, y, d, false);
        if (!bl) continue;
        if (coin) {
          var t = bl.t, fx = x + DX[t] * (bl.k - 1), fy = y + DY[t] * (bl.k - 1);
          var c1 = areteCode(N, P.e, x, y, (t + 2) & 3), c2 = areteCode(N, P.e, fx, fy, t);
          if (c1 !== A_MUR && c2 !== A_MUR && c1 !== A_HAIE && c2 !== A_HAIE) continue;
        }
        liste.push(bl);
      }
    }
    return liste;
  }
  function candidatsMilieu(N, P, T, strict) {
    var liste = [], W = N.W;
    for (var j = 0; j < P.cases.length; j++) {
      var c = P.cases[j], y = (c / W) | 0, x = c - y * W;
      for (var r = 1; r <= 2; r++) {
        var bl = blocMilieu(N, P.e, P.i, T, x, y, r, false);
        if (!bl) continue;
        if (strict) {
          // personne autour (une case de marge)
          var libre = true;
          for (var yy = y - 1; yy <= y + bl.ly && libre; yy++) for (var xx = x - 1; xx <= x + bl.lx && libre; xx++) {
            if (xx >= x && xx < x + bl.lx && yy >= y && yy < y + bl.ly) continue;
            if (pieceEn(N, P.e, xx, yy) !== P.i) continue;
            var o = N.occ[gDe(N, P.e, xx, yy)];
            if (o === O_BAS || o === O_HAUT) libre = false;
          }
          if (!libre) continue;
        }
        liste.push(bl);
      }
    }
    return liste;
  }

  function nombre(v, h) { return Array.isArray(v) ? v[0] + h(v[1] - v[0] + 1) : (v === undefined ? 1 : v); }

  function appliquer(N, P, pas, h) {
    var mode = pas[0], cle = pas[1], T = cle ? MEUBLES[cle] : null, nb, k, l, bl, m;
    if (mode === 'M' || mode === 'C') {
      nb = nombre(pas[2], h);
      if (!nb) return;
      if (P.ext && P.cases.length > 700) nb = Math.min(nb * 5, Math.round(nb * P.cases.length / 600));
      if (!T) throw new Error(N.id + ' : meuble inconnu « ' + cle + ' » (recette de ' + P.type + ')');
      for (k = 0; k < nb; k++) {
        l = candidatsMur(N, P, T, mode === 'C');
        if (!l.length && mode === 'C') l = candidatsMur(N, P, T, false);
        if (!l.length) return;
        poserBloc(N, cle, P.e, P.i, l[h(l.length)]);
      }
      return;
    }
    if (mode === 'Z') {
      nb = nombre(pas[2], h);
      if (!nb) return;
      // un grand espace de dehors (parc, rue) reçoit plus d'arbres, de bancs, de lampadaires
      if (P.ext && P.cases.length > 700) nb = Math.min(nb * 6, Math.round(nb * P.cases.length / 600));
      if (!T) throw new Error(N.id + ' : meuble inconnu « ' + cle + ' » (recette de ' + P.type + ')');
      for (k = 0; k < nb; k++) {
        if (T.b === 0 && !T.ca) {
          // décor sans obstacle (tapis, borne) : n'importe quelle case de la pièce, loin des murs si possible
          var cz = P.cases[h(P.cases.length)], zy = (cz / N.W) | 0, zx = cz - zy * N.W;
          poserMeuble(N, cle, P.e, zx + 0.5, zy + 0.5, 1 + h(2), P.i, null);
          continue;
        }
        l = candidatsMilieu(N, P, T, true);
        if (!l.length) l = candidatsMilieu(N, P, T, false);
        if (!l.length) return;
        poserBloc(N, cle, P.e, P.i, l[h(l.length)]);
      }
      return;
    }
    if (mode === 'G') {
      if (!T) throw new Error(N.id + ' : meuble inconnu « ' + cle + ' »');
      var px = pas[2] || 3, py = pas[3] || 3, b = blocDe(T);
      var large = P.x1 - P.x0 + 1, haut = P.y1 - P.y0 + 1;
      var r = large >= haut ? 2 : 1;
      var lx = r === 2 ? b[0] : b[1], ly = r === 2 ? b[1] : b[0];
      // grille centrée dans la pièce
      var nx = Math.max(1, Math.floor((large - 3 - lx) / px) + 1), ny = Math.max(1, Math.floor((haut - 3 - ly) / py) + 1);
      var ox = P.x0 + ((large - ((nx - 1) * px + lx)) >> 1), oy = P.y0 + ((haut - ((ny - 1) * py + ly)) >> 1);
      for (var gy = 0; gy < ny; gy++) for (var gx = 0; gx < nx; gx++) {
        bl = blocMilieu(N, P.e, P.i, T, ox + gx * px, oy + gy * py, r, false);
        if (bl) poserBloc(N, cle, P.e, P.i, bl);
      }
      return;
    }
    if (mode === 'T') {
      nb = nombre(pas[2], h);
      if (!T) throw new Error(N.id + ' : meuble inconnu « ' + cle + ' »');
      var murs = [];
      for (k = 0; k < P.cases.length; k++) {
        var c = P.cases[k], y = (c / N.W) | 0, x = c - y * N.W, g = gDe(N, P.e, x, y);
        if (N.occ[g] !== O_LIBRE) continue;
        for (var d = 0; d < 4; d++) {
          if (areteCode(N, P.e, x, y, d) !== A_MUR) continue;
          if (N.murPris && N.murPris[g * 4 + d]) continue;
          murs.push([x, y, d, g]);
        }
      }
      N.murPris = N.murPris || {};
      for (k = 0; k < nb && murs.length; k++) {
        var qi = h(murs.length), q = murs[qi];
        murs.splice(qi, 1);
        N.murPris[q[3] * 4 + q[2]] = 1;
        poserMeuble(N, cle, P.e, q[0] + 0.5 + DX[q[2]] * 0.46, q[1] + 0.5 + DY[q[2]] * 0.46, (q[2] + 2) & 3, P.i, null);
      }
      return;
    }
    if (mode === 'L') {
      l = candidatsMur(N, P, T, false);
      if (!l.length) return;
      // de préférence loin de la porte : le candidat le plus éloigné du premier seuil parmi quelques tirages
      bl = l[h(l.length)];
      if (P.seuils && P.seuils.length) {
        var s0 = P.seuils[0], sy = (s0 / N.W) | 0, sx = s0 - sy * N.W, md = -1;
        for (k = 0; k < 6; k++) { var cand = l[h(l.length)], dd = dist2(cand.x, cand.y, sx + 0.5, sy + 0.5); if (dd > md) { md = dd; bl = cand; } }
      }
      m = poserBloc(N, cle, P.e, P.i, bl);
      // chevets de chaque côté
      for (var cote = -1; cote <= 1; cote += 2) {
        var cx = bl.ax + DX[bl.t] * (cote < 0 ? -1 : bl.k), cy = bl.ay + DY[bl.t] * (cote < 0 ? -1 : bl.k);
        var bc = blocMur(N, P.e, P.i, MEUBLES.chevet, cx, cy, bl.d, false);
        if (bc) poserBloc(N, 'chevet', P.e, P.i, bc);
      }
      return;
    }
    if (mode === 'S') {
      l = candidatsMilieu(N, P, T, true);
      if (!l.length) l = candidatsMilieu(N, P, T, false);
      if (!l.length) return;
      bl = l[h(l.length)];
      m = poserBloc(N, cle, P.e, P.i, bl);
      nb = pas[2] || 4;
      var fx = DX[m.r], fy = DY[m.r], ux = -fy, uy = fx, parCote = nb >> 1;
      for (k = 0; k < parCote; k++) {
        var u = (k - (parCote - 1) / 2) * Math.min(0.75, (T.l - 0.3) / parCote);
        poserMeuble(N, 'chaise', P.e, m.x + ux * u + fx * (T.p / 2 + 0.22), m.y + uy * u + fy * (T.p / 2 + 0.22), (m.r + 2) & 3, P.i, null);
        poserMeuble(N, 'chaise', P.e, m.x + ux * u - fx * (T.p / 2 + 0.22), m.y + uy * u - fy * (T.p / 2 + 0.22), m.r, P.i, null);
      }
      return;
    }
    if (mode === 'B') {
      l = candidatsMur(N, P, T, false);
      if (!l.length) return;
      bl = l[h(l.length)];
      m = poserBloc(N, cle, P.e, P.i, bl);
      poserMeuble(N, 'fauteuil_bureau', P.e, m.x + DX[m.r] * (T.p / 2 + 0.38), m.y + DY[m.r] * (T.p / 2 + 0.38), (m.r + 2) & 3, P.i, null);
      return;
    }
    if (mode === 'X') {
      // coin salon : canapé contre un mur, table basse devant, fauteuil de côté
      var Tc = MEUBLES.canape;
      l = candidatsMur(N, P, Tc, false);
      var bons = [];
      for (k = 0; k < l.length; k++) {
        bl = l[k];
        var od = (bl.d + 2) & 3, ok = true;
        for (var i = 0; i < bl.k && ok; i++) for (var j = 1; j <= 2 && ok; j++) {
          var bx = bl.ax + DX[bl.t] * i + DX[od] * j, by = bl.ay + DY[bl.t] * i + DY[od] * j;
          if (pieceEn(N, P.e, bx, by) !== P.i || N.occ[gDe(N, P.e, bx, by)] !== O_LIBRE) ok = false;
        }
        if (ok) bons.push(bl);
      }
      if (!bons.length) { if (l.length) poserBloc(N, 'canape', P.e, P.i, l[h(l.length)]); return; }
      bl = bons[h(bons.length)];
      m = poserBloc(N, 'canape', P.e, P.i, bl);
      var o2 = (bl.d + 2) & 3, casesT = [], reserve = false;
      for (k = 0; k < bl.k; k++) { var tx = bl.ax + DX[bl.t] * k + DX[o2], ty = bl.ay + DY[bl.t] * k + DY[o2]; if (N.res[gDe(N, P.e, tx, ty)]) reserve = true; casesT.push(ty * N.W + tx); }
      if (!reserve) poserMeuble(N, 'table_basse', P.e, m.x + DX[o2] * 1.15, m.y + DY[o2] * 1.15, o2, P.i, casesT);
      // fauteuil au bout de la table, tourné vers elle
      var ex = bl.ax + DX[bl.t] * bl.k + DX[o2], ey = bl.ay + DY[bl.t] * bl.k + DY[o2];
      if (pieceEn(N, P.e, ex, ey) === P.i) {
        var ge = gDe(N, P.e, ex, ey);
        if (N.occ[ge] === O_LIBRE && !N.res[ge]) poserMeuble(N, 'fauteuil', P.e, ex + 0.5, ey + 0.5, (bl.t + 2) & 3, P.i, [ey * N.W + ex]);
      }
      return;
    }
    throw new Error(N.id + ' : recette inconnue « ' + mode + ' »');
  }

  // ==========================================================================
  // LUMIÈRE : plafonniers de chaque pièce, lampes, lune et fenêtres. Une valeur par case (0 à 100).
  // ==========================================================================
  function eclairer(N, plan) {
    var W = N.W, i, j;
    // plafonniers : un tous les 4 à 5 mètres
    for (i = 0; i < N.pieces.length; i++) {
      var P = N.pieces[i];
      if (P.ext || !P.T.lum[0] || P.type === 'tremie') continue;
      var large = P.x1 - P.x0 + 1, haut = P.y1 - P.y0 + 1;
      var nx = Math.max(1, Math.round(large / 4.6)), ny = Math.max(1, Math.round(haut / 4.6));
      for (var b = 0; b < ny; b++) for (var a = 0; a < nx; a++) {
        var lx = P.x0 + Math.floor((a + 0.5) * large / nx), ly = P.y0 + Math.floor((b + 0.5) * haut / ny);
        if (pieceEn(N, P.e, lx, ly) !== i) continue;
        N.lumieres.push({ e: P.e, x: lx + 0.5, y: ly + 0.5, z: 2.72, r: 5.6, i: P.T.lum[0], piece: i, m: -1, ext: false, plafond: true });
      }
    }
    for (i = 0; i < N.lumieres.length; i++) {
      var L = N.lumieres[i];
      L.i0 = i;
      if (L.piece >= 0) N.pieces[L.piece].lums.push(i);
      var r2 = L.r * L.r, x0 = Math.max(0, Math.floor(L.x - L.r)), x1 = Math.min(W - 1, Math.floor(L.x + L.r));
      var y0 = Math.max(0, Math.floor(L.y - L.r)), y1 = Math.min(N.H - 1, Math.floor(L.y + L.r));
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) {
        var g = gDe(N, L.e, x, y), k = N.piece[g];
        if (k < 0) continue;
        if (L.ext ? !N.pieces[k].ext : k !== L.piece) continue;
        var d2 = dist2(x + 0.5, y + 0.5, L.x, L.y);
        if (d2 >= r2) continue;
        var v = Math.round(L.i * (1 - d2 / r2));
        if (L.ext) N.amb[g] = Math.min(100, N.amb[g] + v);
        else N.lum[g] = Math.min(100, N.lum[g] + v);
      }
    }
    // lune dehors, pénombre dedans, clarté près des fenêtres
    for (var g2 = 0; g2 < N.n * N.E; g2++) {
      var kp = N.piece[g2];
      if (kp < 0) continue;
      var base = N.pieces[kp].ext ? 13 : 2;
      if (N.amb[g2] < base) N.amb[g2] = base;
    }
    for (i = 0; i < N.fenetres.length; i++) {
      var f = N.fenetres[i], k2 = pieceEn(N, f.e, f.x, f.y);
      if (k2 < 0) continue;
      for (var yy = f.y - 3; yy <= f.y + 3; yy++) for (var xx = f.x - 3; xx <= f.x + 3; xx++) {
        if (pieceEn(N, f.e, xx, yy) !== k2) continue;
        var dist = Math.abs(xx - f.x) + Math.abs(yy - f.y), val = 15 - 4 * dist, g3 = gDe(N, f.e, xx, yy);
        if (val > N.amb[g3]) N.amb[g3] = val;
      }
    }
  }
