
  /* Pyramide Mouvante — simulation, partie 3 : les robots explorateurs.
     Un robot réfléchit à intervalles réguliers (plus souvent s'il est fort), et aussitôt quand des murs ont
     bougé ou que son but a disparu :
       - il cherche le plus court chemin dans le labyrinthe tel qu'il est (les murs mobiles à leur place du
         moment ; les plus forts comptent aussi avec les murs annoncés) ; il passe par les passages secrets
         s'il les connaît, sinon il les évite ;
       - il va ramasser les scarabées les plus proches (il en laisse un à un coéquipier qui y va déjà, et se
         méfie de ceux qu'un adversaire touche presque) ;
       - les plus forts vont bousculer un adversaire chargé de scarabées s'il n'est pas loin, et piétinent la
         dalle quand elle est à côté d'eux ;
       - il charge un adversaire qui porte des scarabées quand il est à portée et en vue ; les plus forts
         s'écartent d'une charge lancée sur eux.
     Sa mémoire (e.rk, e.rc, e.rq, e.rex, e.rey, e.rwx, e.rwy, e.rs, e.rsx, e.rsy, e.rg) est dans l'état : tous
     les appareils le font jouer pareil. Les tableaux ci-dessous ne sont que des brouillons, réécrits en entier
     à chaque usage. */

  var DI = new Int16Array(256), PAR = new Int16Array(256), ENT = new Int16Array(256), FI = new Int16Array(256), CHEMIN = new Int16Array(256);
  var VOIS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  var DIR8 = [[100, 0], [71, 71], [0, 100], [-71, 71], [-100, 0], [-71, -71], [0, -100], [71, -71]];

  // Repère de la place d'un robot : le quart de son départ (quart de tour r) et, à huit places, le reflet m
  // (x et y échangés) ; cadre = 2 r + m. Les départs se déduisent l'un de l'autre par ces symétries, comme
  // le labyrinthe : un robot parcourt les cases voisines et départage deux idées de même note dans l'ordre vu
  // depuis sa place. À sa place, chaque robot joue donc comme il jouerait à la première (aucune place n'est
  // avantagée par l'ordre des calculs).
  function cadre(e, c) {
    var s = e.sd[c] >= 0 ? e.sd[c] : 0;
    return (quartPlace(e.np8, s) << 1) | (e.np8 === 8 ? s & 1 : 0);
  }
  var VOISP = [];
  for (var fr0 = 0; fr0 < 8; fr0++) {
    VOISP.push([]);
    for (var d0 = 0; d0 < 4; d0++) {
      var v0 = VOIS[d0];
      VOISP[fr0].push(fr0 & 1 ? tourner(v0[1], v0[0], fr0 >> 1) : tourner(v0[0], v0[1], fr0 >> 1));
    }
  }
  // Coordonnées d'un point vues depuis la première place (pour départager deux idées).
  function canon(x, y, fr) { var p = tourner(x, y, (4 - (fr >> 1)) & 3); return fr & 1 ? [p[1], p[0]] : p; }
  // Direction n de DIR8 vue depuis la première place → direction réelle (reflet, puis quart de tour).
  function dirCadre(n, fr) { return ((fr & 1 ? 2 - n : n) + 2 * (fr >> 1)) & 7; }

  // Le bord n est-il fermé pour ce robot ? Les plus forts (prevoit) tiennent pour fermé un mur annoncé qui
  // va se fermer.
  function fermePour(e, L, n, F) {
    if (bordFerme(e, L, n)) return true;
    if (!F.prevoit || e.ga < 0) return false;
    var w = L.de[n];
    if (w >= 0 && L.mg[w] === e.ga && e.gt[e.ga] === 1000) return true;
    w = L.vers[n];
    return w >= 0 && L.mg[w] === e.ga && e.gt[e.ga] === 0;
  }
  // Distances (en cases) depuis la case du robot. Entrer dans une case à trappe, c'est arriver dans la case
  // d'en face (ENT garde la case où l'on a posé le pied) ; un robot qui ne connaît pas les passages les évite.
  function explorer(e, L, c, F) {
    var N = L.N, h = L.h, NC = N * N, avecPassages = !!(e.fl & F_PASSAGES), VOIS = VOISP[cadre(e, c)];
    for (var i = 0; i < NC; i++) DI[i] = -1;
    var s = indiceCase(L, caseDe(L, e.px[c]), caseDe(L, e.py[c])), tete = 0, queue = 0;
    DI[s] = 0; PAR[s] = -1; ENT[s] = s; FI[queue++] = s;
    while (tete < queue) {
      var n = FI[tete++], u = n % N - h, v = ((n - (n % N)) / N) - h;
      for (var d = 0; d < 4; d++) {
        var nu = u + VOIS[d][0], nv = v + VOIS[d][1];
        if (nu < -h || nu > h || nv < -h || nv > h) continue;
        if (fermePour(e, L, idBord(L, 2 * u + VOIS[d][0], 2 * v + VOIS[d][1]), F)) continue;
        var x = indiceCase(L, nu, nv), arrivee = x, t = avecPassages ? L.pasCase[x] : -1;
        if (t >= 0) {
          if (!F.passages) continue;
          arrivee = indiceCase(L, L.pas[t ^ 1][0], L.pas[t ^ 1][1]);
        }
        if (DI[arrivee] >= 0) continue;
        DI[arrivee] = DI[n] + 1; PAR[arrivee] = n; ENT[arrivee] = x; FI[queue++] = arrivee;
      }
    }
    return s;
  }
  function centreX(L, n) { return (n % L.N - L.h) * CELLULE; }
  function centreY(L, n) { return (((n - (n % L.N)) / L.N) - L.h) * CELLULE; }

  // Prochaine étape vers la case but (dernière explorée) et le point (tx, ty) dans cette case : le point le
  // plus loin du chemin que l'on voit d'ici, sans passer une trappe (on ne voit pas au-delà). Si même la
  // première case n'est pas en vue (le robot est dans un coin de sa case), il revient d'abord au centre de sa
  // case : de là, toute case voisine ouverte est en vue.
  function etape(e, L, c, s, but, tx, ty) {
    var x = e.px[c], y = e.py[c], n = 0, p = but;
    if (but === s) return [tx, ty];
    while (p >= 0 && p !== s && n < 255) { CHEMIN[n++] = p; p = PAR[p]; }
    if (p !== s) return [tx, ty];
    var wx = centreX(L, s), wy = centreY(L, s), vu = false;
    for (var i = n - 1; i >= 0 && i >= n - 6; i--) {
      var q = CHEMIN[i], tele = ENT[q] !== q, cx = centreX(L, ENT[q]), cy = centreY(L, ENT[q]);
      // Une trappe sous ses pieds (il vient d'en sortir) : il faut d'abord en descendre pour la reprendre.
      if (tele && ENT[q] === s) break;
      if (!i && !tele) { cx = tx; cy = ty; }
      if (!vue(e, L, x, y, cx, cy, PR - 60)) break;
      wx = cx; wy = cy; vu = true;
      if (tele) break;
    }
    if (!vu) {
      // Déjà au centre de sa case et la suite pas en vue (un explorateur gêne) : on vise la suite quand même.
      var ax = wx - x, ay = wy - y;
      if (ax * ax + ay * ay < 250 * 250) { wx = centreX(L, ENT[CHEMIN[n - 1]]); wy = centreY(L, ENT[CHEMIN[n - 1]]); }
    }
    return [wx, wy];
  }
  // Direction (× 100) vers le point (tx, ty), ralentie tout près du but final.
  function diriger(e, c, tx, ty, final) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < (final ? 60 : 120)) return [0, 0];
    var mag = !final || d >= 500 ? 100 : Math.max(40, Math.trunc(d * 100 / 500));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }
  function caseDuPoint(L, x, y) { return indiceCase(L, caseDe(L, x), caseDe(L, y)); }

  // Choisit un but (scarabée, porteur à bousculer, dalle, ou une case au hasard) et l'étape suivante.
  var IDEES = [];
  function penser(e, L, c, F, alea, k) {
    var s = explorer(e, L, c, F), i, b, d, sl, fr = cadre(e, c);
    IDEES.length = 0;
    function proposer(note, genre, q, x, y) { var p = canon(x, y, fr); IDEES.push([note, genre, q, x, y, p[0], p[1]]); }
    var meilleur = 99;
    // Scarabées posés (et, pour les plus forts, ceux qui volent encore : on court là où ils tombent).
    for (sl = 0; sl < POOL; sl++) {
      if (!e.sv[sl] || (e.sv[sl] === 2 && !F.prevoit)) continue;
      var cs = caseDuPoint(L, e.sx[sl], e.sy[sl]);
      d = DI[cs];
      if (d < 0) continue;
      // Un coéquipier robot y va déjà et en est plus près : je le lui laisse.
      var laisse = false;
      for (b = 0; b < e.nc && !laisse; b++) {
        if (b === c || !e.ac[b] || e.eq[b] !== e.eq[c] || !e.ctl || !e.ctl[b] || e.rc[b] !== 1 || e.rq[b] !== sl) continue;
        var bx = e.px[b] - e.sx[sl], by = e.py[b] - e.sy[sl], mx = e.px[c] - e.sx[sl], my = e.py[c] - e.sy[sl];
        if (bx * bx + by * by < mx * mx + my * my) laisse = true;
      }
      if (laisse) continue;
      var note = Math.trunc(100000 / (10 * d + 15));
      // Un adversaire en est bien plus près (à vol d'oiseau, en cases) : moins tentant.
      for (b = 0; b < e.nc; b++) {
        if (!e.ac[b] || e.eq[b] === e.eq[c]) continue;
        var db = abs(caseDe(L, e.px[b]) - caseDe(L, e.sx[sl])) + abs(caseDe(L, e.py[b]) - caseDe(L, e.sy[sl]));
        if (db + 1 < d) { note = note >> 1; break; }
      }
      if (d < meilleur) meilleur = d;
      proposer(note, 1, sl, e.sx[sl], e.sy[sl]);
    }
    // Adversaires chargés de scarabées, pas loin : on va les bousculer.
    if ((e.fl & F_CHARGE) && F.chasse && k + 10 >= e.cr[c]) {
      for (b = 0; b < e.nc; b++) {
        if (!e.ac[b] || e.eq[b] === e.eq[c] || !e.sc[b] || enCulbute(e, b, k)) continue;
        d = DI[caseDuPoint(L, e.px[b], e.py[b])];
        if (d < 0 || d > 6) continue;
        proposer(Math.trunc(Math.min(LACHE, e.sc[b]) * 4000 * F.chasse / 100 / (d + 2)), 2, b, e.px[b], e.py[b]);
      }
    }
    // La dalle : à côté, levée, et les scarabées sont loin.
    if ((e.fl & F_DALLE) && L.G && k >= e.dk && F.dalle && meilleur >= 4) {
      d = DI[indiceCase(L, 0, 0)];
      if (d >= 0 && d <= 3 && alea(100) < F.dalle) proposer(100000, 3, 0, 0, 0);
    }
    var genre = 4, q = -1, tx, ty;
    if (IDEES.length) {
      // Le but en cours garde la préférence (moitié de note en plus) : sans elle, le robot hésiterait d'une idée
      // à l'autre entre deux scarabées. Il ne tire au hasard (parmi ses err + 1 meilleures) qu'un nouveau but.
      for (i = 0; i < IDEES.length; i++) if (IDEES[i][1] === e.rc[c] && IDEES[i][2] === e.rq[c]) IDEES[i][0] = (IDEES[i][0] * 3) >> 1;
      IDEES.sort(function (p1, p2) { return p2[0] - p1[0] || p1[1] - p2[1] || p1[5] - p2[5] || p1[6] - p2[6] || p1[2] - p2[2]; });
      var garde = IDEES[0][1] === e.rc[c] && IDEES[0][2] === e.rq[c];
      var choix = garde ? IDEES[0] : IDEES[alea(Math.min(IDEES.length, F.err + 1))];
      genre = choix[1]; q = choix[2]; tx = choix[3]; ty = choix[4];
    } else {
      // Rien à faire : une place des scarabées au hasard (on attend qu'il en apparaisse).
      var orb = L.sp[alea(L.sp.length)], j = alea(orb.length >> 1);
      tx = orb[2 * j]; ty = orb[2 * j + 1];
    }
    var but = caseDuPoint(L, tx, ty);
    if (DI[but] < 0) { but = s; tx = centreX(L, s); ty = centreY(L, s); }
    e.rc[c] = genre; e.rq[c] = q; e.rex[c] = tx; e.rey[c] = ty; e.rg[c] = e.gv;
    var w = etape(e, L, c, s, but, tx, ty);
    e.rwx[c] = w[0]; e.rwy[c] = w[1];
  }
  // Nouvelle étape vers le même but (arrivé à l'étape, ou des murs ont bougé).
  function reprendre(e, L, c, F) {
    var s = explorer(e, L, c, F), but = caseDuPoint(L, e.rex[c], e.rey[c]);
    e.rg[c] = e.gv;
    if (DI[but] < 0) return false;
    var w = etape(e, L, c, s, but, e.rex[c], e.rey[c]);
    e.rwx[c] = w[0]; e.rwy[c] = w[1];
    return true;
  }

  // Une charge lancée arrive sur lui ? Pas de côté (× 100), ou null.
  function esquive(e, c, k) {
    for (var b = 0; b < e.nc; b++) {
      if (!e.ac[b] || e.eq[b] === e.eq[c] || !enCharge(e, b, k)) continue;
      var dx = e.px[c] - e.px[b], dy = e.py[c] - e.py[b];
      if (dx * dx + dy * dy > 2400 * 2400) continue;
      var v2 = e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b];
      if (!v2 || dx * e.vx[b] + dy * e.vy[b] <= 0) continue;
      var v = TR.racineEntiere(v2), cote = Math.trunc((dx * e.vy[b] - dy * e.vx[b]) / v);
      if (abs(cote) > 2 * PR + TOUCHE + 120) continue;
      var px = Math.trunc(-e.vy[b] * 100 / v), py = Math.trunc(e.vx[b] * 100 / v);
      if (cote < 0) { px = -px; py = -py; }
      return [px, py];
    }
    return null;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3], L = lab(e);
    if (enCulbute(e, c, k) || enCharge(e, c, k)) return ordres;
    // But disparu (scarabée ramassé, porteur à terre ou les mains vides), murs qui ont bougé, ou temps de
    // réfléchir.
    var g = e.rc[c], q = e.rq[c], perdu = false;
    if (g === 1) perdu = !e.sv[q] || e.sx[q] !== e.rex[c] || e.sy[q] !== e.rey[c];
    else if (g === 2) perdu = !e.sc[q] || enCulbute(e, q, k);
    else if (g === 3) perdu = k < e.dk;
    if (k >= e.rk[c] || perdu || !g) { e.rk[c] = k + F.d + alea(3); penser(e, L, c, F, alea, k); }
    else if (e.rg[c] !== e.gv) reprendre(e, L, c, F);
    else if (g === 2) {
      // Le porteur bouge : le but le suit ; dans la même case, on va droit sur lui.
      e.rex[c] = e.px[q] + e.vx[q] * 3; e.rey[c] = e.py[q] + e.vy[q] * 3;
      if (caseDuPoint(L, e.px[q], e.py[q]) === caseDuPoint(L, e.px[c], e.py[c])) { e.rwx[c] = e.rex[c]; e.rwy[c] = e.rey[c]; }
    }
    var final = e.rwx[c] === e.rex[c] && e.rwy[c] === e.rey[c];
    if (!final) {
      var ax = e.rwx[c] - e.px[c], ay = e.rwy[c] - e.py[c];
      if (ax * ax + ay * ay < 260 * 260) { reprendre(e, L, c, F); final = e.rwx[c] === e.rex[c] && e.rwy[c] === e.rey[c]; }
    }
    // Coincé (il veut avancer mais n'avance plus depuis 1,5 s ; par exemple dans le recoin que laissent deux
    // murs mobiles arrêtés à mi-chemin à cause de lui) : un pas de 70 cm dans une direction libre tirée au
    // hasard, puis il repense.
    if (k >= e.rs[c]) {
      var mx = e.px[c] - e.rsx[c], my = e.py[c] - e.rsy[c];
      if ((e.jx[c] || e.jy[c]) && mx * mx + my * my < 350 * 350) {
        var depart = alea(8), libre = -1, fr = cadre(e, c);
        for (var i8 = 0; i8 < 8 && libre < 0; i8++) {
          var dd = dirCadre((depart + i8) & 7, fr);
          if (vue(e, L, e.px[c], e.py[c], e.px[c] + DIR8[dd][0] * 7, e.py[c] + DIR8[dd][1] * 7, PR - 20)) libre = dd;
        }
        if (libre >= 0) { e.rwx[c] = e.px[c] + DIR8[libre][0] * 7; e.rwy[c] = e.py[c] + DIR8[libre][1] * 7; }
        else { e.rwx[c] = caseDe(L, e.px[c]) * CELLULE; e.rwy[c] = caseDe(L, e.py[c]) * CELLULE; }
        final = false;
        e.rk[c] = k + 14;
      }
      e.rs[c] = k + 30; e.rsx[c] = e.px[c]; e.rsy[c] = e.py[c];
    }
    var j = diriger(e, c, e.rwx[c], e.rwy[c], final), charge = false;
    if (F.esquive) { var s = esquive(e, c, k); if (s) j = s; }
    // Charger : l'adversaire porteur de scarabées le plus proche, à portée et en vue.
    if ((e.fl & F_CHARGE) && k >= e.cr[c] && alea(100) < F.ose) {
      var cible = -1, mieux = F.portee * F.portee;
      for (var b = 0; b < e.nc; b++) {
        if (!e.ac[b] || e.eq[b] === e.eq[c] || !e.sc[b] || enCulbute(e, b, k)) continue;
        var bx = e.px[b] - e.px[c], by = e.py[b] - e.py[c], d2 = bx * bx + by * by;
        if (d2 < mieux) { mieux = d2; cible = b; }
      }
      if (cible >= 0) {
        var dx = e.px[cible] + e.vx[cible] * 3 - e.px[c], dy = e.py[cible] + e.vy[cible] * 3 - e.py[c];
        var d = TR.racineEntiere(dx * dx + dy * dy) || 1;
        // Au contact, la charge touche à coup sûr (aucun mur ne peut être entre deux explorateurs si proches).
        if (mieux < (2 * PR + TOUCHE) * (2 * PR + TOUCHE) || vue(e, L, e.px[c], e.py[c], e.px[cible], e.py[cible], PR - 40)) {
          j = [Math.trunc(dx * 100 / d), Math.trunc(dy * 100 / d)]; charge = true;
        }
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (charge && !j[0] && !j[1]) charge = false;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (charge) ordres.push([2]);
    return ordres;
  }
