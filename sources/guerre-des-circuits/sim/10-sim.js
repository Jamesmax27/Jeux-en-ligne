  /* Guerre des Circuits — simulation, partie 2 : la partie.
     Repère : centre de la carte en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre ; la carte
     est un carré de demi-côté e.HS, découpé en e.G × e.G cellules de CELL unités. La cellule (i, j) a pour
     centre ((2i − G + 1) × CELL / 2, (2j − G + 1) × CELL / 2). e.g[j × G + i] vaut −1 (composant : ni vol ni
     peinture), −2 (socle d'un processeur : on le survole, il ne se peint pas), 0 (cuivre nu) ou c + 1 (trace
     du drone c). Pendant pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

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

  // --- Le circuit ------------------------------------------------------------------------------------
  // Tout ce qui ne dépend que du circuit et de la taille de la grille (composants, socles, pistes, cases où un
  // robot peut passer) est calculé une fois et gardé hors de l'état sous la clé « circuit:taille », comme une
  // table : deux parties de tailles différentes dans la même mémoire du serveur ne se mélangent pas.
  // On y travaille en demi-cellules (u, v) depuis le centre : la cellule i a u = 2i − G + 1 (impair), le coin
  // entre deux cellules un u pair. Les huit symétries du carré changent seulement des signes et l'ordre de (u, v).
  var PLATEAUX = {};
  function celluleU(p, h) { var o = Math.min(h - 1, Math.floor((p < 0 ? -p : p) * h / 1000)); return p < 0 ? -(2 * o + 1) : 2 * o + 1; }
  function coinU(p, h) { var o = Math.min(h - 2, Math.floor(((p < 0 ? -p : p) * h + 500) / 1000)); return p < 0 ? -2 * o : 2 * o; }
  function image(q, u, v) {
    if (q & 4) { var t = u; u = v; v = t; }
    return [q & 1 ? -u : u, q & 2 ? -v : v];
  }
  // Cellules d'une ligne brisée à angle droit (en demi-cellules ; un coude si deux points ne sont pas alignés).
  function cellulesPiste(pts) {
    var l = [], i, u, v;
    function ajouter(a, b) { l.push(a, b); }
    for (i = 0; i + 1 < pts.length; i++) {
      var u0 = pts[i][0], v0 = pts[i][1], u1 = pts[i + 1][0], v1 = pts[i + 1][1];
      var du = u1 > u0 ? 2 : -2, dv = v1 > v0 ? 2 : -2;
      for (u = u0; u !== u1; u += du) ajouter(u, v0);
      for (v = v0; v !== v1; v += dv) ajouter(u1, v);
    }
    var der = pts[pts.length - 1];
    ajouter(der[0], der[1]);
    return l;
  }
  function plateau(ca, G) {
    var cle = ca + ':' + G, P = PLATEAUX[cle];
    if (P) return P;
    var h = G >> 1, N = G * G, t = [], ob = [], vus = {}, procs = [], i, j, q, f, def = FORMES[ca];
    for (i = 0; i < N; i++) t.push(0);
    function idx(u, v) { var a = (u + G - 1) >> 1, b = (v + G - 1) >> 1; return a < 0 || b < 0 || a >= G || b >= G ? -1 : b * G + a; }
    // Composants.
    for (var s = 0; s < def.length; s++) {
      f = def[s];
      if (f[0] === 'b') {
        var U0 = celluleU(f[1], h), V0 = celluleU(f[2], h), U1 = celluleU(f[3], h), V1 = celluleU(f[4], h);
        for (q = 0; q < 8; q++) {
          var a = image(q, U0, V0), b = image(q, U1, V1);
          var ua = Math.min(a[0], b[0]), ub = Math.max(a[0], b[0]), va = Math.min(a[1], b[1]), vb = Math.max(a[1], b[1]);
          var k1 = 'b' + ua + ',' + ub + ',' + va + ',' + vb;
          if (vus[k1]) continue;
          vus[k1] = 1;
          for (var vv = va; vv <= vb; vv += 2) for (var uu = ua; uu <= ub; uu += 2) { var n1 = idx(uu, vv); if (n1 >= 0) t[n1] = 1; }
          ob.push(0, (ua + ub) * (CELL >> 2), (va + vb) * (CELL >> 2), ((ub - ua) / 2 + 1) * (CELL >> 1), ((vb - va) / 2 + 1) * (CELL >> 1), OBJETS.indexOf(f[5]));
        }
      } else if (f[0] === 'c' || f[0] === 'o') {
        var Uc = f[0] === 'c' ? celluleU(f[1], h) : coinU(f[1], h), Vc = f[0] === 'c' ? celluleU(f[2], h) : coinU(f[2], h);
        var rc = Math.max(1, Math.floor((f[3] * h + 500) / 1000));
        for (q = 0; q < 8; q++) {
          var m = image(q, Uc, Vc), k2 = 'c' + m[0] + ',' + m[1];
          if (vus[k2]) continue;
          vus[k2] = 1;
          for (j = 0; j < G; j++) for (i = 0; i < G; i++) {
            var du = 2 * i - G + 1 - m[0], dv = 2 * j - G + 1 - m[1];
            if (du * du + dv * dv <= 4 * rc * rc) t[j * G + i] = 1;
          }
          ob.push(1, m[0] * (CELL >> 1), m[1] * (CELL >> 1), rc * CELL + 120, 0, OBJETS.indexOf(f[4]));
        }
      }
    }
    // Processeurs : socles, puis pistes (une piste ne passe ni sur un composant ni sur un socle).
    for (s = 0; s < def.length; s++) {
      f = def[s];
      if (f[0] !== 'p') continue;
      var Up = coinU(f[1], h), Vp = coinU(f[2], h), pistes = [];
      for (var l = 0; l < f[3].length; l++) {
        var pts = f[3][l].map(function (p) { return [celluleU(p[0], h), celluleU(p[1], h)]; });
        // Le premier point est au centre du socle : on part de la cellule du socle la plus proche de la suite.
        pistes.push(cellulesPiste(pts));
      }
      for (q = 0; q < 8; q++) {
        var c0 = image(q, Up, Vp), pr = null;
        for (var w = 0; w < procs.length; w++) if (procs[w].u === c0[0] && procs[w].v === c0[1]) pr = procs[w];
        if (!pr) {
          pr = { u: c0[0], v: c0[1], x: c0[0] * (CELL >> 1), y: c0[1] * (CELL >> 1), piste: [], vu: {} };
          procs.push(pr);
          for (var sv = -3; sv <= 3; sv += 2) for (var su = -3; su <= 3; su += 2) { var n2 = idx(c0[0] + su, c0[1] + sv); if (n2 >= 0) t[n2] = 2; }
        }
        for (l = 0; l < pistes.length; l++) {
          for (var z = 0; z < pistes[l].length; z += 2) {
            var im = image(q, pistes[l][z], pistes[l][z + 1]), n3 = idx(im[0], im[1]);
            if (n3 >= 0 && !pr.vu[n3]) { pr.vu[n3] = 1; pr.piste.push(n3); }
          }
        }
      }
    }
    // Réseau de chaque processeur : les pistes et les cellules qui les touchent (une bande de trois), sans
    // composant ni socle ; rangé par distance au socle (la couleur file dans cet ordre).
    var DI = [1, -1, 0, 0, 1, 1, -1, -1], DJ = [0, 0, 1, -1, 1, -1, 1, -1];
    for (var p = 0; p < procs.length; p++) {
      pr = procs[p];
      var dans = {}, net = [], pistes2 = [];
      for (z = 0; z < pr.piste.length; z++) {
        var n4 = pr.piste[z];
        if (t[n4] === 0) pistes2.push(n4);
        var pi = n4 % G, pj = (n4 - pi) / G;
        for (var d = -1; d < 8; d++) {
          var ni = d < 0 ? pi : pi + DI[d], nj = d < 0 ? pj : pj + DJ[d];
          if (ni < 0 || nj < 0 || ni >= G || nj >= G) continue;
          var n5 = nj * G + ni;
          if (t[n5] === 0 && !dans[n5]) dans[n5] = 1;
        }
      }
      // Parcours en largeur depuis les cellules qui touchent le socle.
      var dist = {}, file = [];
      for (j = 0; j < G; j++) for (i = 0; i < G; i++) {
        var n6 = j * G + i;
        if (!dans[n6]) continue;
        var cu = 2 * i - G + 1 - pr.u, cv = 2 * j - G + 1 - pr.v;
        if (cu >= -5 && cu <= 5 && cv >= -5 && cv <= 5) { dist[n6] = 1; file.push(n6); }
      }
      for (var tete = 0; tete < file.length; tete++) {
        var a6 = file[tete], ai = a6 % G, aj = (a6 - ai) / G;
        for (d = 0; d < 4; d++) {
          var bi = ai + DI[d], bj = aj + DJ[d];
          if (bi < 0 || bj < 0 || bi >= G || bj >= G) continue;
          var b6 = bj * G + bi;
          if (dans[b6] && !dist[b6]) { dist[b6] = dist[a6] + 1; file.push(b6); }
        }
      }
      for (j = 0; j < G; j++) for (i = 0; i < G; i++) { var n7 = j * G + i; if (dans[n7] && !dist[n7]) file.push(n7); }
      net = file;
      procs[p] = { u: pr.u, v: pr.v, x: pr.x, y: pr.y, piste: pistes2, net: net };
    }
    var nb = 0;
    for (i = 0; i < N; i++) if (t[i] === 0) nb++;
    P = { G: G, h: h, HS: G * (CELL >> 1), t: t, ob: ob, procs: procs, P: nb, nav: null };
    // Cases où un robot peut passer : un drone entier y tient, en son centre ou décalé d'un cinquième de
    // cellule (un couloir de deux cellules passe, un passage d'une seule cellule non).
    var nav = [], DEC = [0, 80, -80];
    for (j = 0; j < G; j++) for (i = 0; i < G; i++) {
      var cx = (2 * i - G + 1) * (CELL >> 1), cy = (2 * j - G + 1) * (CELL >> 1), tient = 0;
      for (var oy = 0; oy < 3 && !tient; oy++) for (var ox = 0; ox < 3 && !tient; ox++) if (libre(P, cx + DEC[ox], cy + DEC[oy], PR)) tient = 1;
      nav.push(tient);
    }
    P.nav = nav;
    return (PLATEAUX[cle] = P);
  }
  function plateauDe(e) { return plateau(e.ca, e.G); }

  // Le cercle (x, y, r) ne touche-t-il aucun composant (le bord n'est pas compté) ?
  function sansObstacle(pl, x, y, r) {
    var ob = pl.ob;
    for (var i = 0; i < ob.length; i += 6) {
      var dx, dy, rr;
      if (ob[i] === 0) { dx = x - borne(x, ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); dy = y - borne(y, ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); rr = r; }
      else { dx = x - ob[i + 1]; dy = y - ob[i + 2]; rr = r + ob[i + 3]; }
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }
  // Le cercle (x, y, r) est-il dans la carte, sans toucher de composant ?
  function libre(pl, x, y, r) {
    var H = pl.HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(pl, x, y, r);
  }

  // Place de départ s : sur un cercle autour du centre. À huit, les places sont décalées d'un huitième de
  // quart de tour par rapport aux axes : toutes se déduisent l'une de l'autre par une symétrie du carré.
  // Indice de direction (table du moteur, 64 pas) : la caméra de cette place est de ce côté.
  function dirPlace(np, s) { return np === 8 ? 4 + 8 * s : np === 4 ? 8 + 16 * s : 8 + 32 * s; }
  function caseDepart(e, s) {
    var r = Math.trunc(DEPART * e.HS / 1000);
    if (e.np8 === 8) {
      var a = Math.trunc(TR.cosinus(4) * r / 1024), b = Math.trunc(TR.sinus(4) * r / 1024);
      return [[a, b], [b, a], [-b, a], [-a, b], [-a, -b], [-b, -a], [b, -a], [a, -b]][s & 7];
    }
    var d = Math.trunc(TR.cosinus(8) * r / 1024);
    return e.np8 === 4 ? [[d, d], [-d, d], [-d, -d], [d, -d]][s & 3] : [[d, d], [-d, -d]][s & 1];
  }

  // --- Corps : déplacement contre les composants et le bord -----------------------------------------
  // Pousse le cercle (x, y, r) hors des composants et dans la carte. Résultat dans SORTIE : x, y, et la
  // normale du dernier contact (× 1024 ; 0, 0 sans contact).
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(pl, x, y, r) {
    var ob = pl.ob, nx = 0, ny = 0, H = pl.HS - r;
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
  // Un drone contre les composants et le bord : il glisse le long, sans rebondir.
  function coller(e, pl, c) {
    var s = sortir(pl, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (s.nx || s.ny) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vy[c] * s.ny) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vy[c] -= Math.trunc(vn * s.ny / 1024); }
    }
  }
  function vitesseMax(e, c) {
    var v = VMAX, f = forceDe(e, c);
    if (f) v = Math.trunc(v * FORCES[f].v / 100);
    return v;
  }
  function bouger(e, c) {
    var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
    e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
    e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
    if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 6 && abs(e.vy[c]) < 6) { e.vx[c] = 0; e.vy[c] = 0; }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  // --- Traces ------------------------------------------------------------------------------------------
  // Change la cellule n (de valeur v ≥ 0) en w (0 ou c + 1), en tenant les comptes des équipes et des drones.
  function changer(e, n, v, w) {
    if (v > 0) { e.cn[e.eq[v - 1]]--; e.cc[v - 1]--; }
    if (w > 0) { e.cn[e.eq[w - 1]]++; e.cc[w - 1]++; }
    e.g[n] = w;
  }
  // Le drone c peint les cellules dont le centre est à moins du rayon de son pinceau. Ses propres traces et
  // celles de ses coéquipiers ne changent pas ; celles des autres équipes sont recouvertes. L'évènement
  // « repris » ne part que si le drone s'est déplacé pendant ce tick : un drone immobile repeint sous lui
  // les cellules qu'un autre vient de lui prendre, sans conseil ni « Repris ! » pour un joueur qui ne joue pas.
  // Position de chaque drone au début du tick (calculée à chaque tick, hors de l'état).
  var AVANT_X = new Int32Array(8), AVANT_Y = new Int32Array(8);
  function peindre(e, c, k) {
    var r = k < e.su[c] ? RB_SURT : RB, G = e.G, x = e.px[c], y = e.py[c], moi = e.eq[c], g = e.g, autre = -1;
    var bouge = x !== AVANT_X[c] || y !== AVANT_Y[c];
    var i0 = Math.max(0, Math.floor((x - r + e.HS) / CELL)), i1 = Math.min(G - 1, Math.floor((x + r + e.HS) / CELL));
    var j0 = Math.max(0, Math.floor((y - r + e.HS) / CELL)), j1 = Math.min(G - 1, Math.floor((y + r + e.HS) / CELL));
    for (var j = j0; j <= j1; j++) {
      var dy = (2 * j - G + 1) * (CELL >> 1) - y;
      for (var i = i0; i <= i1; i++) {
        var dx = (2 * i - G + 1) * (CELL >> 1) - x;
        if (dx * dx + dy * dy > r * r) continue;
        var n = j * G + i, v = g[n];
        if (v < 0 || (v > 0 && e.eq[v - 1] === moi)) continue;
        if (v > 0) { if (bouge) autre = e.eq[v - 1]; e.rv[c]++; }
        changer(e, n, v, c + 1);
        e.pc[c]++;
      }
    }
    if (autre >= 0 && k >= e.ro[c]) { e.ro[c] = k + 20; evenement(e, EV_RECOUVRE, c, autre, 0); }
  }

  // --- Processeurs -------------------------------------------------------------------------------------
  function surSocle(pr, x, y) { return abs(x - pr.x) < PAD && abs(y - pr.y) < PAD; }
  // Chaque drone posé sur un processeur prêt compte ses ticks ; le premier qui reste PROC_TEMPS ticks le
  // pirate (à égalité, l'ordre des drones tourne à chaque tick : aucun numéro avantagé). Quitter le socle
  // remet son compte à zéro.
  function processeurs(e, pl, k) {
    if (!(e.fl & F_PROC)) return;
    for (var p = 0; p < pl.procs.length; p++) {
      var pr = pl.procs[p], qui = -1;
      if (k < e.xr[p]) continue;
      if (e.xr[p] && k === e.xr[p]) evenement(e, EV_PROC_PRET, p, 0, 0);
      for (var i = 0; i < e.nc; i++) {
        var c = (i + k) % e.nc, o = p * CAMPS + c;
        if (!e.ac[c] || !surSocle(pr, e.px[c], e.py[c])) { e.xk[o] = 0; continue; }
        e.xk[o]++;
        if (e.xk[o] === 1) evenement(e, EV_SUR_PROC, c, p, 0);
        if (e.xk[o] >= PROC_TEMPS && qui < 0) qui = c;
      }
      if (qui < 0) continue;
      for (i = 0; i < CAMPS; i++) e.xk[p * CAMPS + i] = 0;
      e.xo[p] = qui + 1; e.xr[p] = k + PROC_RECHARGE; e.xq[p] = 0; e.xc[p] = qui;
      e.nh[qui]++;
      evenement(e, EV_PIRATE, qui, p, pr.net.length);
    }
  }
  // La couleur du pirate file le long des pistes, PROC_VITESSE cellules par tick.
  function propager(e, pl) {
    for (var p = 0; p < pl.procs.length; p++) {
      if (e.xq[p] < 0) continue;
      var net = pl.procs[p].net, c = e.xc[p], moi = e.eq[c], fin = Math.min(net.length, e.xq[p] + PROC_VITESSE);
      for (var z = e.xq[p]; z < fin; z++) {
        var n = net[z], v = e.g[n];
        if (v < 0 || (v > 0 && e.eq[v - 1] === moi)) continue;
        changer(e, n, v, c + 1);
        e.pp[c]++;
      }
      e.xq[p] = fin >= net.length ? -1 : fin;
    }
  }

  // --- Surtensions ---------------------------------------------------------------------------------------
  // Une place libre pour une surtension : une cellule de cuivre où un drone tient, loin des socles et des drones.
  function placeSurtension(e, pl, alea) {
    var G = e.G, essai, n, i, j, x, y, p, c, ok;
    for (essai = 0; essai < 60; essai++) {
      n = alea(G * G); i = n % G; j = (n - i) / G;
      if (pl.t[n] !== 0 || !pl.nav[n]) continue;
      x = (2 * i - G + 1) * (CELL >> 1); y = (2 * j - G + 1) * (CELL >> 1);
      if (!libre(pl, x, y, PR)) continue;
      ok = true;
      for (p = 0; p < pl.procs.length && ok; p++) if (abs(x - pl.procs[p].x) < 3 * CELL && abs(y - pl.procs[p].y) < 3 * CELL) ok = false;
      for (c = 0; c < e.nc && ok; c++) if (e.ac[c] && abs(x - e.px[c]) < 4 * CELL && abs(y - e.py[c]) < 4 * CELL) ok = false;
      for (p = 0; p < e.sp.length && ok; p++) if (e.sp[p] && abs(x - e.sx[p]) < 6 * CELL && abs(y - e.sy[p]) < 6 * CELL) ok = false;
      if (ok) return [x, y];
    }
    return [0, 0];
  }
  function surtensions(e, pl, alea, k) {
    if (!(e.fl & F_SURT)) return;
    for (var s = 0; s < e.sp.length; s++) {
      if (!e.sp[s]) {
        if (k < e.sk[s]) continue;
        var p = placeSurtension(e, pl, alea);
        e.sp[s] = 1; e.sx[s] = p[0]; e.sy[s] = p[1]; e.sk[s] = k + SURT_VIE;
        evenement(e, EV_SURT_LA, s, 0, 0);
        continue;
      }
      var qui = -1, mieux = SURT_R * SURT_R;
      for (var i = 0; i < e.nc; i++) {
        var c = (i + k) % e.nc;
        if (!e.ac[c]) continue;
        var dx = e.px[c] - e.sx[s], dy = e.py[c] - e.sy[s], d2 = dx * dx + dy * dy;
        if (d2 < mieux) { mieux = d2; qui = c; }
      }
      if (qui >= 0) {
        e.su[qui] = k + SURT; e.ns[qui]++;
        e.sp[s] = 0; e.sk[s] = k + SURT_ATTENTE;
        evenement(e, EV_SURT, qui, s, 0);
      } else if (k >= e.sk[s]) {
        e.sp[s] = 0; e.sk[s] = k + 30;
        evenement(e, EV_SURT_PERDUE, s, 0, 0);
      }
    }
    for (var d = 0; d < e.nc; d++) if (e.ac[d] && e.su[d] === k) evenement(e, EV_SURT_FIN, d, 0, 0);
  }

  // --- Balayage de sécurité --------------------------------------------------------------------------------
  // Une bande (des lignes, ou des colonnes) est annoncée BAL_ANNONCE ticks avant ; puis un faisceau la
  // parcourt d'un bout à l'autre en BAL_PASSAGE ticks et efface les traces sur son passage.
  function largeurBande(G) { return Math.max(4, Math.floor(G * BAL_LARGEUR / 100)); }
  function dansBande(e, i, j) {
    if (e.bo < 0) return false;
    var a = e.bo === 0 ? j : i;
    return a >= e.bs && a < e.bs + e.bw;
  }
  function balayage(e, alea, k) {
    if (!(e.fl & F_BAL)) return;
    var G = e.G;
    if (e.bo < 0) {
      if (k < e.bn) return;
      if (k + BAL_ANNONCE + BAL_PASSAGE > e.tE) { e.bn = e.tE + 1; return; }
      e.bo = alea(2); e.bw = largeurBande(G); e.bs = alea(G - e.bw + 1); e.bd = alea(2) ? 1 : -1;
      e.bt = k + BAL_ANNONCE;
      evenement(e, EV_BAL_ANNONCE, e.bo, e.bs, e.bd);
      return;
    }
    if (k < e.bt) return;
    var f = k - e.bt + 1;
    if (f === 1) evenement(e, EV_BAL, e.bo, e.bs, e.bd);
    var a0 = Math.floor((f - 1) * G / BAL_PASSAGE), a1 = Math.floor(f * G / BAL_PASSAGE);
    for (var a = a0; a < a1; a++) {
      var L = e.bd > 0 ? a : G - 1 - a;
      for (var b = e.bs; b < e.bs + e.bw; b++) {
        var n = e.bo === 0 ? b * G + L : L * G + b, v = e.g[n];
        if (v <= 0) continue;
        e.be[e.eq[v - 1]]++; e.bz[v - 1]++; e.bf++;
        changer(e, n, v, 0);
      }
    }
    if (f >= BAL_PASSAGE) {
      evenement(e, EV_BAL_FIN, e.bf, 0, 0);
      e.bo = -1; e.bf = 0;
      e.bn = k + BAL_PERIODE - BAL_ANNONCE - BAL_PASSAGE + alea(81) - 40;
    }
  }

  // --- Points ----------------------------------------------------------------------------------------------
  // Chaque seconde, chaque équipe marque sa part du circuit en millièmes (le jeu affiche un point par
  // centième du circuit : 1 000 millièmes → 100 points par seconde) ; chaque drone, sa part à lui.
  function marquer(e) {
    for (var t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      var pm = Math.floor(e.cn[t] * 1000 / e.P);
      e.ms[t] += pm;
      if (pm > e.mx[t]) e.mx[t] = pm;
    }
    for (var c = 0; c < e.nc; c++) if (e.ac[c]) e.sc[c] += Math.floor(e.cc[c] * 1000 / e.P);
  }

  // --- Manches ---------------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c, i;
    e.ca = e.mc[e.man];
    var pl = plateauDe(e), np = pl.procs.length;
    e.g = []; for (i = 0; i < pl.t.length; i++) e.g.push(pl.t[i] === 1 ? -1 : pl.t[i] === 2 ? -2 : 0);
    e.P = pl.P;
    for (c = 0; c < CAMPS; c++) { e.cn[c] = 0; e.cc[c] = 0; e.ms[c] = 0; }
    e.xo = []; e.xr = []; e.xq = []; e.xc = []; e.xk = [];
    for (i = 0; i < np; i++) { e.xo.push(0); e.xr.push(0); e.xq.push(-1); e.xc.push(0); }
    for (i = 0; i < np * CAMPS; i++) e.xk.push(0);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.su[c] = 0; e.ro[c] = 0;
      e.rk[c] = 0; e.rq[c] = -1; e.rs[c] = 0; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0; e.rsx[c] = 0; e.rsy[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Regarde vers le centre.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
    }
    var ns = e.n > 4 ? 2 : 1;
    e.sp = []; e.sx = []; e.sy = []; e.sk = [];
    for (i = 0; i < ns; i++) { e.sp.push(0); e.sx.push(0); e.sy.push(0); e.sk.push(1e9); }
    e.bo = -1; e.bs = 0; e.bw = 0; e.bd = 1; e.bt = 0; e.bn = 1e9; e.bf = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    for (var s = 0; s < e.sk.length; s++) e.sk[s] = k + SURT_PREMIERE + 60 * s;
    e.bn = k + BAL_PREMIER - BAL_ANNONCE;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : RANG_POINTS trophées par équipe qui a marqué moins de points (à égalité, le même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? e.ms[t] : 0; e.rc[t] = equipePresente(e, t) ? e.cn[t] : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    for (var s = 0; s < e.sp.length; s++) { e.sp[s] = 0; e.sk[s] = 1e9; }
    for (var c = 0; c < CAMPS; c++) e.su[c] = 0;
    e.bo = -1; e.bn = 1e9;
    for (var p = 0; p < e.xq.length; p++) e.xq[p] = -1;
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
    var G = tailleGrille(n);
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: n <= 2 ? 2 : n <= 4 ? 4 : 8, G: G, HS: G * (CELL >> 1),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_TOUT,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      g: [], P: 1, cn: z8(0), cc: z8(0),
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0), su: z8(0), ro: z8(0),
      xo: [], xr: [], xq: [], xc: [], xk: [],
      sp: [], sx: [], sy: [], sk: [],
      bo: -1, bs: 0, bw: 0, bd: 1, bt: 0, bn: 0, bf: 0,
      ms: z8(0), mx: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0), rc: z8(0),
      sc: z8(0), pc: z8(0), rv: z8(0), pp: z8(0), nh: z8(0), ns: z8(0), be: z8(0), bz: z8(0),
      rk: z8(0), rq: z8(-1), rs: z8(0), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0), rsx: z8(0), rsy: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Circuits des manches : la carrière impose le sien ; en ligne, trois circuits différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le drone 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Forme des drones : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if (o[1] || o[2]) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c, i;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      var pl = plateauDe(e);
      for (c = 0; c < e.nc; c++) { AVANT_X[c] = e.px[c]; AVANT_Y[c] = e.py[c]; }
      for (c = 0; c < e.nc; c++) if (e.ac[c]) { bouger(e, c); coller(e, pl, c); }
      surtensions(e, pl, alea, k);
      processeurs(e, pl, k);
      // Ordre de peinture : il tourne à chaque tick (deux drones au même endroit : aucun numéro avantagé).
      for (i = 0; i < e.nc; i++) { c = (i + k) % e.nc; if (e.ac[c]) peindre(e, c, k); }
      propager(e, pl);
      balayage(e, alea, k);
      if ((k - e.t0) % 20 === 0) marquer(e);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Cellules peintes par une équipe (toutes manches) : départage les égalités.
  function peintes(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.pc[c] + e.pp[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis points de toutes les manches, puis cellules peintes) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = peintes(e, t), b = peintes(e, u);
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
