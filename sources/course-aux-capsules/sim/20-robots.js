
  /* Course aux Capsules — simulation, partie 3 : les robots coureurs.
     Un robot suit le plus court chemin vers les capsules sur une grille du couloir (calculée une fois par
     parcours ; deux grilles : l'une évite les conduits et les plaques, l'autre les prend). Il regarde quelques
     ticks devant lui (plus loin s'il est fort) : un trou, une plaque allumée ou un rayon sur son chemin, il
     saute (en se trompant parfois, d'autant plus qu'il est faible) ; le grand vide, il s'en écarte ; un
     adversaire à portée, il le bouscule de temps en temps (plus volontiers près du vide). S'il n'avance plus,
     il fait un pas de côté. Sa mémoire (e.rk, e.rwx, e.rwd, e.rj, e.rp0, e.rpd, e.rv, e.rbk, e.rbx) est dans
     l'état : tous les appareils le font jouer pareil. */

  // --- Chemins ---------------------------------------------------------------------------------------
  // Le couloir est vu comme une grille de cases de CASE unités ; une case est libre quand un coureur tient en son
  // centre sans toucher de mur ni de caisse, loin du grand vide. Chaque case garde sa distance (pondérée) à la
  // ligne d'arrivée. Les portes et les trous comptent comme libres (on attend, on saute).
  var CASE = 400, NX = Math.trunc(2 * HW / CASE), LOIN = 1 << 29, MUR = -1000;  // MUR : case où l'on ne passe pas
  function centreX(i) { return -HW + i * CASE + (CASE >> 1); }
  function centreD(j) { return FOND_D + j * CASE + (CASE >> 1); }
  function caseX(x) { return borne(Math.trunc((x + HW) / CASE), 0, NX - 1); }
  function caseD(C, d) { return borne(Math.trunc((d - FOND_D) / CASE), 0, C.ny - 1); }
  function dansConduit(P, x, d) {
    var l = seau(P, d);
    for (var i = 0; i < l.length; i++) if (l[i].s === 'c' && dans(l[i], x, d, 0)) return true;
    return false;
  }
  function plaqueIci(P, x, d) {
    var l = seau(P, d);
    for (var i = 0; i < l.length; i++) if (l[i].s === 'e' && dans(l[i], x, d, -PR)) return true;
    return false;
  }
  // Grille de distances (ose = 1 : le robot prend les conduits).
  function champ(P, ose) {
    var C = P.champs[ose];
    if (C) return C;
    var ny = Math.trunc((P.fin - FOND_D) / CASE), N = NX * ny, cout = new Int16Array(N), dist = new Int32Array(N), i, j, v;
    for (j = 0; j < ny; j++) {
      var cd = centreD(j);
      for (i = 0; i < NX; i++) {
        var cx = centreX(i), bloque = solideFixe(P, cx, cd, PR - 60) || videSous(P, cx, cd, MARGE_TROU - 300) === 2;
        var extra = 0;
        if (!bloque) {
          if (videSous(P, cx, cd, 0) === 1) extra += 6;
          if (plaqueIci(P, cx, cd)) extra += ose ? 3 : 14;
          if (!ose && dansConduit(P, cx, cd)) extra += 30;
          if (surTurbo(P, cx, cd)) extra -= 4;  // une dalle turbo attire (un écart de quelques mètres vaut la peine)
        }
        cout[j * NX + i] = bloque ? MUR : extra;
        dist[j * NX + i] = LOIN;
      }
    }
    // Dijkstra depuis les cases de la ligne d'arrivée (tas binaire).
    var tasC = new Int32Array(N * 9), tasV = new Int32Array(N * 9), nt = 0;
    function pousser(c, x) {
      var p = nt++;
      while (p > 0) { var q = (p - 1) >> 1; if (tasC[q] <= c) break; tasC[p] = tasC[q]; tasV[p] = tasV[q]; p = q; }
      tasC[p] = c; tasV[p] = x;
    }
    function tirer() {
      var r = tasV[0], c = tasC[--nt], x = tasV[nt], p = 0;
      for (;;) {
        var g = 2 * p + 1;
        if (g >= nt) break;
        if (g + 1 < nt && tasC[g + 1] < tasC[g]) g++;
        if (tasC[g] >= c) break;
        tasC[p] = tasC[g]; tasV[p] = tasV[g]; p = g;
      }
      tasC[p] = c; tasV[p] = x;
      return r;
    }
    var jArr = caseD({ ny: ny }, P.long);
    for (j = jArr; j < ny; j++) for (i = 0; i < NX; i++) { v = j * NX + i; if (cout[v] !== MUR) { dist[v] = 0; pousser(0, v); } }
    while (nt > 0) {
      var c0 = tasC[0], u = tirer();
      if (c0 > dist[u]) continue;
      var ux = u % NX, uy = (u - ux) / NX;
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          var vx = ux + dx, vy = uy + dy;
          if (vx < 0 || vy < 0 || vx >= NX || vy >= ny) continue;
          v = vy * NX + vx;
          if (cout[v] === MUR) continue;
          if (dx && dy && (cout[uy * NX + vx] === MUR || cout[vy * NX + ux] === MUR)) continue;
          var nd = dist[u] + (dx && dy ? 14 : 10) + cout[v];
          if (nd < dist[v]) { dist[v] = nd; pousser(nd, v); }
        }
      }
    }
    return (P.champs[ose] = { ny: ny, dist: dist, cout: cout });
  }
  // Peut-on aller tout droit de (x0, d0) à (x1, d1) sans mur ni caisse, loin du grand vide ?
  function vue(P, x0, d0, x1, d1) {
    var dx = x1 - x0, dd = d1 - d0, n = Math.trunc(TR.racineEntiere(dx * dx + dd * dd) / 300) + 1;
    for (var s = 1; s <= n; s++) {
      var x = x0 + Math.trunc(dx * s / n), d = d0 + Math.trunc(dd * s / n);
      if (solideFixe(P, x, d, PR - 80) || videSous(P, x, d, MARGE_TROU - 390) === 2) return false;
    }
    return true;
  }
  // Prochaine étape de c : en descendant la grille, la case la plus lointaine que l'on voit d'ici.
  var VOISINS = [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, -1], [1, -1], [-1, -1]];
  function etape(e, P, C, c) {
    var x = e.px[c], d = e.pd[c], n = NX, cur = caseD(C, d) * n + caseX(x), i, v;
    if (C.dist[cur] >= LOIN) {
      // Hors de la grille (contre un mur, au bord du vide) : la case libre voisine la plus proche du but.
      var mieux = -1, cx0 = cur % n, cy0 = (cur - cx0) / n, cote = centreX(cx0) < 0 ? 1 : -1;
      for (var dy = -2; dy <= 2; dy++) for (var a = 0; a < 5; a++) {
        var dx = ((a + 1) >> 1) * (a & 1 ? cote : -cote), vx = cx0 + dx, vy = cy0 + dy;
        if (vx < 0 || vy < 0 || vx >= n || vy >= C.ny) continue;
        v = vy * n + vx;
        if (C.dist[v] < LOIN && (mieux < 0 || C.dist[v] < C.dist[mieux])) mieux = v;
      }
      if (mieux < 0) return [x, d + 2000];
      return [centreX(mieux % n), centreD((mieux - mieux % n) / n)];
    }
    var wx = x, wd = d + 1200, vu = false, px0 = -LOIN, pd0 = 0;
    for (var p = 0; p < 18 && C.dist[cur] > 0; p++) {
      var ux = cur % n, uy = (cur - ux) / n, suite = -1, best = C.dist[cur], m = centreX(ux) < 0 ? 1 : -1;
      // Voisins dans un ordre qui ne dépend que du côté du couloir (tout droit, puis vers le milieu, puis vers
      // le mur) : une égalité se départage pareil à gauche et à droite.
      for (i = 0; i < 8; i++) {
        var ddx = VOISINS[i][0] * m, ddy = VOISINS[i][1];
        var qx = ux + ddx, qy = uy + ddy;
        if (qx < 0 || qy < 0 || qx >= n || qy >= C.ny) continue;
        v = qy * n + qx;
        if (C.dist[v] < best) { best = C.dist[v]; suite = v; }
      }
      if (suite < 0) break;
      cur = suite;
      var sx = centreX(cur % n), sd = centreD((cur - cur % n) / n);
      if (px0 === -LOIN) { px0 = sx; pd0 = sd; }
      if (vue(P, x, d, sx, sd)) { wx = sx; wd = sd; vu = true; } else if (vu) break;
    }
    if (!vu && px0 !== -LOIN) { wx = px0; wd = pd0; }
    return [wx, wd];
  }
  function penser(e, P, c, F, alea) {
    var C = champ(P, e.rv[c]), w = choisirPorte(e, P, c) || etape(e, P, C, c), err = F.err;
    if (err) {
      var x = w[0] + alea(2 * err + 1) - err;
      if (vue(P, e.px[c], e.pd[c], x, w[1])) w[0] = x;
    }
    e.rwx[c] = w[0]; e.rwd[c] = w[1];
  }
  // Une rangée de portes blindées devant (à moins de 7 m) : la porte où il passera le plus tôt (trajet, puis
  // attente qu'elle s'ouvre assez longtemps pour passer). Si ce n'est pas celle d'en face, il va se placer
  // devant elle (résultat [x, d]) ; sinon null (la grille le mène à celle d'en face).
  function choisirPorte(e, P, c) {
    if (!P.portes) P.portes = P.pieces.filter(function (p) { return p.s === 'p'; });
    var x = e.px[c], d = e.pd[c], rang = LOIN, i, q;
    for (i = 0; i < P.portes.length; i++) {
      q = P.portes[i];
      if (q.d - q.b - PR > d - 100 && q.d < d + 7000 && q.d < rang) rang = q.d;
    }
    if (rang === LOIN) return null;
    var k = tick(e), rel = k - e.t0, vm = vitesseMax(e, c, k, false) || 1, mieux = null, cout = LOIN, ecartMieux = LOIN, face = null, ecartFace = LOIN;
    for (i = 0; i < P.portes.length; i++) {
      q = P.portes[i];
      if (q.d !== rang) continue;
      var bord = q.a - PR - 150, ecart = abs(q.x - x) - bord, devant = q.d - q.b - PR - 100 - d;
      if (ecart < 0) ecart = 0;
      if (devant < 0) devant = 0;
      if (ecart < ecartFace) { ecartFace = ecart; face = q; }
      var t = Math.trunc(TR.racineEntiere(ecart * ecart + devant * devant) / vm) + 1, w = 0;
      while (w < q.per && !(porteOuverte(q, rel + t + w) && porteOuverte(q, rel + t + w + 6))) w++;
      if (t + w < cout || (t + w === cout && ecart < ecartMieux)) { cout = t + w; mieux = q; ecartMieux = ecart; }
    }
    if (!mieux || mieux === face) return null;
    var cible = [mieux.x + borne(x - mieux.x, -(mieux.a - PR - 200), mieux.a - PR - 200), mieux.d - mieux.b - PR - 150];
    return vue(P, x, d, cible[0], cible[1]) ? cible : null;
  }
  // Direction (× 100) vers le point (tx, td).
  function diriger(e, c, tx, td) {
    var dx = tx - e.px[c], dd = td - e.pd[c], l = TR.racineEntiere(dx * dx + dd * dd);
    if (l < 60) return [0, 100];
    return [Math.trunc(dx * 100 / l), Math.trunc(dd * 100 / l)];
  }

  // Ce qui attend le coureur c s'il garde la direction j : [tick, sorte] du premier danger dans son regard
  // (sorte 1 : trou, 2 : rayon, 3 : plaque, 4 : grand vide), ou null. Le robot pense avant le pas du tick :
  // sa t-ième position à venir est celle du tick rel + t − 1.
  function regarder(e, P, c, j, regard, k, rel) {
    var vm = vitesseMax(e, c, k, sansGravite(P, e.px[c], e.pd[c])), vx = e.vx[c], vd = e.vd[c];
    if (vx * vx + vd * vd < (vm * vm >> 2)) { vx = Math.trunc(j[0] * vm / 100); vd = Math.trunc(j[1] * vm / 100); }
    var x0 = e.px[c], d0 = e.pd[c];
    for (var t = 1; t <= regard; t++) {
      var x = e.px[c] + vx * t, d = e.pd[c] + vd * t, s = videSous(P, x, d, MARGE_TROU - 120);
      if (s === 2) return [t, 4];
      if (s === 1) return [t, 1];
      if (k + t - 1 >= e.pp[c]) {
        if (rayonTouche(P, x0, d0, x, d, rel + t - 1)) return [t, 2];
        if (plaqueSous(P, x, d, rel + t - 1)) return [t, 3];
      }
      x0 = x; d0 = d;
    }
    return null;
  }
  // Le saut lancé maintenant dans la direction j retombe-t-il sur un sol sûr (ni vide, ni plaque allumée, ni
  // rayon au moment de toucher le sol) ?
  function atterrissageSur(e, P, c, j, k, rel) {
    var g = sansGravite(P, e.px[c], e.pd[c]), duree = g ? SAUT_G : SAUT, v = vitesseSaut(e.vx[c], e.vd[c], j[0], j[1], g);
    var x = e.px[c] + v[0] * (duree + 1), d = e.pd[c] + v[1] * (duree + 1);
    if (solideFixe(P, x, d, PR) || videSous(P, x, d, MARGE_TROU - 240)) return false;
    for (var t = 0; t <= 3; t++) {
      var xt = x + v[0] * t, dt = d + v[1] * t;
      if (plaqueSous(P, xt, dt, rel + duree + t) || rayonTouche(P, xt - v[0], dt - v[1], xt, dt, rel + duree + t)) return false;
    }
    return true;
  }
  // Une direction de saut sûre, la plus proche de j (null : aucune) ; à égalité, vers le milieu du couloir
  // d'abord (même choix à gauche et à droite).
  var ESSAIS_SAUT = [[0, 100], [35, 94], [-35, 94], [70, 71], [-70, 71]];
  function directionSaut(e, P, c, j, k, rel) {
    if (atterrissageSur(e, P, c, j, k, rel)) return j;
    var m = e.px[c] < 0 ? 1 : -1;
    for (var i = 0; i < ESSAIS_SAUT.length; i++) {
      var s = [ESSAIS_SAUT[i][0] * m, ESSAIS_SAUT[i][1]];
      if (atterrissageSur(e, P, c, s, k, rel)) return s;
    }
    return null;
  }
  // L'adversaire à bousculer : le plus proche, à portée, devant ou à côté (−1 : aucun).
  function proie(e, c, k) {
    var qui = -1, mieux = (2 * PR + TOUCHE + 700) * (2 * PR + TOUCHE + 700);
    for (var b = 0; b < e.nc; b++) {
      if (b === c || e.eq[b] === e.eq[c] || !bousculable(e, b, k) || k < e.pp[b]) continue;
      var dx = e.px[b] - e.px[c], dd = e.pd[b] - e.pd[c], d2 = dx * dx + dd * dd;
      if (dd < -PR || d2 >= mieux) continue;
      mieux = d2; qui = b;
    }
    return qui;
  }
  // La ruée de c dans la direction (ux, ud) × 1024, puis son essoufflement, restent-ils sur le sol, sans mur,
  // sans plaque allumée ni rayon (on ne saute pas pendant une ruée) ?
  function rueeSure(e, P, c, ux, ud, rel) {
    var x0 = e.px[c], d0 = e.pd[c], v = CHARGE_VIT;
    for (var t = 1; t <= CHARGE_DUREE + SOUFFLE; t++) {
      if (t > CHARGE_DUREE) v = Math.trunc(VMAX * SOUFFLE_PCT / 100);
      var x = x0 + Math.trunc(ux * v / 1024), d = d0 + Math.trunc(ud * v / 1024);
      if (videSous(P, x, d, 0) || solideFixe(P, x, d, PR - 60) || plaqueSous(P, x, d, rel + t - 1) || rayonTouche(P, x0, d0, x, d, rel + t - 1)) return false;
      x0 = x; d0 = d;
    }
    return true;
  }
  // Le vide est-il tout près, de l'autre côté de b quand on le pousse depuis c ?
  function videDerriere(e, P, c, b) {
    var dx = e.px[b] - e.px[c], dd = e.pd[b] - e.pd[c], l = TR.racineEntiere(dx * dx + dd * dd) || 1;
    for (var s = 1; s <= 3; s++) if (videSous(P, e.px[b] + Math.trunc(dx * 600 * s / l), e.pd[b] + Math.trunc(dd * 600 * s / l))) return true;
    return false;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || !enCourse(e, c)) {
      if (e.jx[c] || e.jd[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3], P = piste(e.ca), rel = k - e.t0;
    if (!e.rk[c]) { e.rv[c] = alea(100) < F.conduit ? 1 : 0; e.rp0[c] = k; e.rpd[c] = e.pd[c]; }
    if (enCulbute(e, c, k) || enCharge(e, c, k)) return ordres;
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(3); penser(e, P, c, F, alea); }
    else {
      var ax = e.rwx[c] - e.px[c], ad = e.rwd[c] - e.pd[c];
      if (ax * ax + ad * ad < 700 * 700 || ad < -600) penser(e, P, c, F, alea);
    }
    var j = diriger(e, c, e.rwx[c], e.rwd[c]), saut = false, charge = false;
    // Il n'avance plus (coincé contre un obstacle) : un pas de côté, du côté où il y a du sol.
    if (e.pd[c] > e.rpd[c] + 400) { e.rpd[c] = e.pd[c]; e.rp0[c] = k; }
    else if (k - e.rp0[c] > 60) {
      var cote = alea(2) ? 100 : -100;
      if (videSous(P, e.px[c] + cote * 15, e.pd[c], 0) || solideFixe(P, e.px[c] + cote * 15, e.pd[c], PR)) cote = -cote;
      e.rbk[c] = k + 16; e.rbx[c] = cote; e.rp0[c] = k; e.rpd[c] = e.pd[c];
    }
    if (k < e.rbk[c]) j = [e.rbx[c], -30];
    if (!enLAir(e, c, k)) {
      var dg = regarder(e, P, c, j, F.regard, k, rel);
      if (dg && dg[1] === 4) {
        // Le grand vide devant : il s'en écarte.
        var p = videPiece(P, e.px[c] + Math.trunc(e.vx[c] * dg[0]), e.pd[c] + Math.trunc(e.vd[c] * dg[0]), 0) || videPiece(P, e.px[c], e.pd[c] + 600, -400);
        var sens = p ? (e.px[c] >= p.x ? 100 : -100) : (e.px[c] >= 0 ? -100 : 100);
        if (p && p.a >= HW - 200) sens = e.px[c] >= 0 ? 100 : -100;
        j = [sens, dg[0] <= 2 ? -40 : 20];
      } else if (dg && dg[0] <= 2 && k - e.rj[c] > 8) {
        // Trou, rayon ou plaque tout près : il saute là où il retombera sur un sol sûr, une fois par obstacle
        // (et se trompe parfois) ; sans saut possible devant un rayon ou une plaque, il freine.
        var js = k >= e.sr[c] ? directionSaut(e, P, c, j, k, rel) : null;
        if (js || (dg[1] === 1 && k >= e.sr[c])) {
          e.rj[c] = k;
          if (alea(100) >= F.rate) { saut = true; if (js) j = js.slice(); }
        } else if (dg[1] !== 1) j = [0, -60];
      }
      // Bousculer un adversaire à portée (plus volontiers au bord du vide), si la ruée reste sur le sol.
      if (!saut && k >= e.cr[c] && !(dg && dg[0] <= 3)) {
        var b = proie(e, c, k);
        if (b >= 0) {
          var ose = videDerriere(e, P, c, b) ? F.ose * 2 : F.ose;
          if (alea(100) < ose) {
            var tx = e.px[b] + e.vx[b] * 2 - e.px[c], td = e.pd[b] + e.vd[b] * 2 - e.pd[c], l = TR.racineEntiere(tx * tx + td * td) || 1;
            if (rueeSure(e, P, c, Math.trunc(tx * 1024 / l), Math.trunc(td * 1024 / l), rel)) { j = [Math.trunc(tx * 100 / l), Math.trunc(td * 100 / l)]; charge = true; }
          }
        }
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (charge && !j[0] && !j[1]) charge = false;
    if (j[0] !== e.jx[c] || j[1] !== e.jd[c]) ordres.push([1, j[0], j[1]]);
    if (charge) ordres.push([2]);
    if (saut) ordres.push([3]);
    return ordres;
  }
