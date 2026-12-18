
  // --- Robots ---------------------------------------------------------------------
  // Un robot ne sait que ce qu'un joueur voit (positions, bombes, marqueurs) ; son hasard vient
  // de alea. Il ne garde aucune mémoire : la grille de l'île (cases de 1 m) est refaite depuis
  // l'état à chaque réflexion, dans des tampons de travail remis à zéro à chaque appel.
  var G = 52, MIL = 26, CASE = 256, NG = G * G;
  var SOL = new Int8Array(NG), DANGER = new Int8Array(NG), DV = new Int16Array(NG);
  var DIST = new Int16Array(NG), PREC = new Int16Array(NG), FILE = new Int16Array(NG);
  var VI = [1, -1, 0, 0, 1, 1, -1, -1], VJ = [0, 0, 1, -1, 1, -1, 1, -1];

  function caseDe(v) { return borne(Math.floor(v / CASE) + MIL, 0, G - 1); }
  function indexDe(x, y) { return caseDe(y) * G + caseDe(x); }
  function centre(i) { return (i - MIL) * CASE + 128; }

  // Met val dans les cases dont le centre est à moins de r du point (x, y).
  function rayer(tab, x, y, r, val) {
    var i0 = caseDe(x - r), i1 = caseDe(x + r), j0 = caseDe(y - r), j1 = caseDe(y + r), r2 = r * r;
    for (var j = j0; j <= j1; j++) {
      var cy = centre(j) - y;
      for (var i = i0; i <= i1; i++) {
        var cx = centre(i) - x;
        if (cx * cx + cy * cy < r2) tab[j * G + i] = val;
      }
    }
  }

  // Sol sûr de chaque case (centre à 0,25 m au moins du vide), puis distance au vide (en cases).
  function preparerGrille(e) {
    var B = borne(div(rayonIle(e), CASE) + 2, 2, MIL), a = MIL - B, b = MIL + B, i, j;
    SOL.fill(0); DANGER.fill(0);
    for (j = a; j < b; j++) for (i = a; i < b; i++) SOL[j * G + i] = surForme(e, centre(i), centre(j), 64) ? 1 : 0;
    var c = e.c;
    for (var k = 0; k < c.length; k += 3) rayer(SOL, c[k], c[k + 1], c[k + 2] + 64, 0);
    var tete = 0, queue = 0;
    for (i = 0; i < NG; i++) { if (SOL[i]) DV[i] = 99; else { DV[i] = 0; FILE[queue++] = i; } }
    while (tete < queue) {
      var x = FILE[tete++], d = DV[x] + 1;
      if (d > 8) continue;
      var xi = x % G;
      if (xi > 0 && DV[x - 1] === 99) { DV[x - 1] = d; FILE[queue++] = x - 1; }
      if (xi < G - 1 && DV[x + 1] === 99) { DV[x + 1] = d; FILE[queue++] = x + 1; }
      if (x >= G && DV[x - G] === 99) { DV[x - G] = d; FILE[queue++] = x - G; }
      if (x < NG - G && DV[x + G] === 99) { DV[x + G] = d; FILE[queue++] = x + G; }
    }
  }

  // Réglages d'un robot, ralentis sur les premiers niveaux du parcours solo (les adversaires
  // seulement : la place 0 du parcours est celle du joueur, jouée par un robot dans les essais).
  function reglages(e, niv, c) {
    var b = ROBOTS[borne(niv | 0, 1, 3) - 1], m = e.so && c === 0 ? 0 : e.mo;
    if (!m) return b;
    return { reaction: b.reaction + 3 * m, oubli: m >= 2 ? 3 : b.oubli || 6, erreur: b.erreur + 500 * m, anticipe: 0,
      delai: b.delai + 30 * m, cible: 0, ecart: b.ecart, prudent: 0 };
  }

  // Le robot a-t-il vu ce marqueur (temps de réaction, oubli) ?
  function connue(e, c, R, b) {
    if (b.o === c) return true;                                   // sa propre bombe : toujours sue
    if (e.t < b.k0 + R.reaction) return false;
    if (R.oubli && melange(b.i, c, e.sd) % R.oubli === 0) return false;
    return true;
  }

  // Cases à éviter : marqueurs vus, dalles qui se fissurent, bord de la marée qui monte.
  function marquerDangers(e, c, R) {
    var j;
    for (j = 0; j < e.bv.length; j++) {
      var b = e.bv[j];
      if (connue(e, c, R, b)) rayer(DANGER, b.x, b.y, (b.g === 1 ? C.cratereGros : C.cratere) + 160, 1);
    }
    for (j = 0; j < e.dl.length; j += 3) if (e.dl[j + 2] > 0) rayer(DANGER, e.dl[j], e.dl[j + 1], C.dalles.rayon + 128, 1);
    if (R.prudent && phaseMaree(e, e.t) > 0) {
      var lim = rayonIle(e) - e.er - C.maree.recul - 160, l2 = lim * lim;
      for (j = 0; j < NG; j++) {
        if (!SOL[j]) continue;
        var x = centre(j % G), y = centre((j - (j % G)) / G);
        if (x * x + y * y > l2) DANGER[j] = 1;
      }
    }
  }

  // Le point (x, y) est-il menacé pour ce robot ?
  function menace(e, c, R, x, y) {
    for (var j = 0; j < e.bv.length; j++) {
      var b = e.bv[j];
      if (!connue(e, c, R, b)) continue;
      var gros = b.g === 1, rc = (gros ? C.cratereGros : C.cratere) + 160, d2 = dist2(x, y, b.x, b.y);
      if (d2 < rc * rc) return true;
      if (R.prudent) {
        var rs = gros ? C.souffleGros : C.souffle;
        if (d2 < rs * rs) {
          var d = racine(d2);
          if (d > 8) {
            var force = div(C.recul * (rs - d), rs - rc + 160), pousse = force * 4;
            if (!solProche(e, x + div((x - b.x) * pousse, d), y + div((y - b.y) * pousse, d), 32)) return true;
          }
        }
      }
    }
    for (j = 0; j < e.dl.length; j += 3) {
      if (e.dl[j + 2] > 0 && dist2(x, y, e.dl[j], e.dl[j + 1]) < (C.dalles.rayon + 128) * (C.dalles.rayon + 128)) return true;
    }
    if (R.prudent && phaseMaree(e, e.t) > 0) {
      var lim = rayonIle(e) - e.er - C.maree.recul - 96;
      if (x * x + y * y > lim * lim && (e.g.t !== 2 || x * x + y * y > e.g.ri2 * e.g.ri2)) return true;
    }
    return false;
  }

  // Fuite : la direction qui sort le plus vite de toute menace, en restant sur le sol.
  // On essaie d'abord la direction en cours (pas de zigzag d'une réflexion à l'autre), puis celle qui
  // s'éloigne tout droit du marqueur le plus proche, puis ses voisines : à égalité, la première gagne.
  function fuite(e, c, R, f, alea) {
    var meilleure = -1, mp = 99, loin = alea(16), bd = 1e18;
    for (var j = 0; j < e.bv.length; j++) {
      var b = e.bv[j];
      if (!connue(e, c, R, b)) continue;
      var db = dist2(f.x, f.y, b.x, b.y);
      if (db < bd) { bd = db; loin = db > 64 ? dir16(f.x - b.x, f.y - b.y) : loin; }
    }
    for (var k = -1; k < 16; k++) {
      if (k < 0 && f.m < 0) continue;
      var d = k < 0 ? f.m : (loin + (k & 1 ? (k + 1) >> 1 : -(k >> 1)) + 16) & 15, vx = div(C.vitesse * cs(d * 4), 1024), vy = div(C.vitesse * sn(d * 4), 1024);
      var x = f.x, y = f.y;
      for (var s = 1; s <= 18 && s < mp; s++) {
        x += vx; y += vy;
        if (!solProche(e, x, y, 48)) break;
        if (!menace(e, c, R, x, y)) { mp = s; meilleure = d; break; }
      }
    }
    return meilleure;
  }

  // Parcours en largeur depuis la case du robot (8 voisins, sans couper les coins), hors danger.
  function parcourir(dep) {
    DIST.fill(-1);
    var tete = 0, queue = 0;
    DIST[dep] = 0; PREC[dep] = -1; FILE[queue++] = dep;
    while (tete < queue) {
      var x = FILE[tete++], i = x % G, j = (x - i) / G, d = DIST[x] + 1;
      for (var v = 0; v < 8; v++) {
        var di = VI[v], dj = VJ[v], ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= G || nj >= G) continue;
        var nb = nj * G + ni;
        if (DIST[nb] >= 0 || !SOL[nb] || DANGER[nb]) continue;
        if (di && dj && (!SOL[j * G + ni] || !SOL[nj * G + i])) continue;
        DIST[nb] = d; PREC[nb] = x; FILE[queue++] = nb;
      }
    }
  }

  // Direction (16) vers un but, par le chemin de la grille quand il existe.
  function allerVers(f, but) {
    var dx = but[0] - f.x, dy = but[1] - f.y;
    if (dx * dx + dy * dy < 8100) return -1;
    var cb = indexDe(but[0], but[1]);
    if (DIST[cb] <= 1) return dir16(dx, dy);
    var x = cb;
    while (DIST[x] > 2) x = PREC[x];
    var xi = x % G;
    return dir16(centre(xi) - f.x, centre((x - xi) / G) - f.y);
  }

  // Éviter le vide : jamais vers un point sans sol devant soi (portee : jusqu'où regarder).
  function prudence(e, f, dir, portee) {
    if (dir < 0) return dir;
    var p1 = portee < 160 ? portee : 160;
    for (var k = 0; k < 7; k++) {
      var d = (dir + (k & 1 ? (k + 1) >> 1 : -(k >> 1)) + 16) & 15, dd = d * 4;
      if (solProche(e, f.x + div(p1 * cs(dd), 1024), f.y + div(p1 * sn(dd), 1024), 24) &&
          solProche(e, f.x + div(portee * cs(dd), 1024), f.y + div(portee * sn(dd), 1024), 24)) return d;
    }
    return -1;
  }

  // Cible et point visé, ou null.
  function viser(e, c, R, alea) {
    var f = e.f[c], pm = porteeMax(e), gros = f.b === 2;
    var ecart = R.ecart > (gros ? C.cratereGros : C.cratere) + 220 ? R.ecart : (gros ? C.cratereGros : C.cratere) + 220;
    var meilleure = -1, ms = 1e18, loin = (pm + 384) * (pm + 384);
    for (var i = 0; i < e.n; i++) {
      var g = e.f[i];
      if (i === c || !g.v) continue;
      var d2 = dist2(f.x, f.y, g.x, g.y);
      if (d2 < ecart * ecart || d2 > loin) continue;
      var s = R.cible === 1 ? DV[indexDe(g.x, g.y)] * 1e9 + d2 : d2;
      if (s < ms) { ms = s; meilleure = i; }
    }
    if (meilleure < 0) return null;
    var cible = e.f[meilleure], vol = gros ? C.volGrosse : C.vol, px = cible.x, py = cible.y;
    if (cible.kt === 0 && cible.m >= 0 && R.anticipe) {
      var dm = cible.m * 4;
      px += div(C.vitesse * cs(dm) * vol * R.anticipe, 1024 * 1024);
      py += div(C.vitesse * sn(dm) * vol * R.anticipe, 1024 * 1024);
    }
    var a = alea(64), r = alea(R.erreur + 1);
    px += div(r * cs(a), 1024); py += div(r * sn(a), 1024);
    var p = pointDeLancer(e, f, px, py), rc = (gros ? C.cratereGros : C.cratere) + 128;
    if (dist2(p[0], p[1], f.x, f.y) < rc * rc) return null;      // jamais dans son propre cratère
    // prudent : jamais assez près pour se souffler soi-même (il visera de nouveau à la réflexion suivante)
    var rs = (gros ? C.souffleGros : C.souffle) - 64;
    if (R.prudent && dist2(p[0], p[1], f.x, f.y) < rs * rs) return null;
    return p;
  }

  // Case atteignable (à 2 m au moins du vide) la plus proche d'un adversaire debout, ou null.
  function approche(e, c) {
    var meilleure = -1, ms = 1e18, F = e.f;
    for (var x = 0; x < NG; x++) {
      if (DIST[x] < 0 || DV[x] < 2) continue;
      var xi = x % G, cx = centre(xi), cy = centre((x - xi) / G);
      for (var i = 0; i < e.n; i++) {
        if (i === c || !F[i].v) continue;
        var dd = dist2(cx, cy, F[i].x, F[i].y);
        if (dd < ms) { ms = dd; meilleure = x; }
      }
    }
    if (meilleure < 0) return null;
    var mi = meilleure % G;
    return [centre(mi), centre((meilleure - mi) / G)];
  }

  // Meilleure place : beaucoup de sol autour, loin des autres, pas trop loin de soi.
  function meilleurePlace(e, c) {
    var meilleure = -1, ms = -1e9, F = e.f;
    for (var x = 0; x < NG; x++) {
      var d = DIST[x];
      if (d < 0 || d > 14) continue;
      var xi = x % G, cx = centre(xi), cy = centre((x - xi) / G);
      var s = (DV[x] < 6 ? DV[x] : 6) * 40 - d * 3 + (melange(x, c, e.sd + e.r) % 16);
      for (var i = 0; i < e.n; i++) {
        if (i === c || !F[i].v) continue;
        var dd = dist2(cx, cy, F[i].x, F[i].y);
        if (dd < 2359296) s -= div(2359296 - dd, 40000);          // à moins de 6 m d'un autre
      }
      if (s > ms) { ms = s; meilleure = x; }
    }
    if (meilleure < 0) return null;
    var mi = meilleure % G;
    return [centre(mi), centre((meilleure - mi) / G)];
  }

  function bot(e, c, niv, alea) {
    var f = e.f[c];
    if (!f || c >= e.n || !f.v) return [];
    if (e.ph !== 1) return f.m !== -1 ? [[1, -1]] : [];
    var R = reglages(e, niv, c), ordres = [], dir = -2, i, j;
    cratereProches(e, f.x, f.y, 1792);
    preparerGrille(e);
    // 1. esquiver
    if (menace(e, c, R, f.x, f.y)) dir = fuite(e, c, R, f, alea);
    // 3. lancer (même en esquivant : lancer n'empêche pas de courir)
    var tir = null;
    if (f.b && f.kt === 0 && e.t - f.tp >= R.delai) {
      tir = viser(e, c, R, alea);
      if (tir) ordres.push([2, tir[0], tir[1]]);
    }
    if (dir === -2) {
      marquerDangers(e, c, R);
      parcourir(indexDe(f.x, f.y));
      var but = null, pm = porteeMax(e);
      if (!f.b || tir) {
        // 4. s'armer : la bombe au sol la plus proche qu'on peut atteindre
        var mb = 9999, md = 1e18;
        for (j = 0; j < e.bs.length; j++) {
          var b = e.bs[j], cb = indexDe(b.x, b.y);
          if (DIST[cb] < 0 || DANGER[cb]) continue;
          var dd = dist2(f.x, f.y, b.x, b.y);
          if (DIST[cb] < mb || (DIST[cb] === mb && dd < md)) { mb = DIST[cb]; md = dd; but = [b.x, b.y]; }
        }
      } else {
        // porte une bombe sans pouvoir lancer : se rapprocher d'un adversaire hors de portée
        var proche = -1, pd = 1e18;
        for (i = 0; i < e.n; i++) {
          if (i === c || !e.f[i].v) continue;
          var d2 = dist2(f.x, f.y, e.f[i].x, e.f[i].y);
          if (d2 < pd && DIST[indexDe(e.f[i].x, e.f[i].y)] >= 0) { pd = d2; proche = i; }
        }
        if (proche >= 0 && pd > (pm - 512) * (pm - 512)) but = [e.f[proche].x, e.f[proche].y];
        // personne à rejoindre à pied (île coupée par les cratères) : au plus près d'un adversaire, à portée de lancer
        else if (proche < 0) but = approche(e, c);
      }
      // 5. se placer
      if (!but) but = meilleurePlace(e, c);
      if (but) {
        var dist = racine(dist2(f.x, f.y, but[0], but[1]));
        dir = prudence(e, f, allerVers(f, but), dist + 48 < 384 ? dist + 48 : 384);
      } else dir = -1;
    }
    if (dir !== f.m) ordres.push([1, dir]);
    return ordres;
  }
