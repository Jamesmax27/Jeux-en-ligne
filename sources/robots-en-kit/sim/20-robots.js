
  /* Robots en Kit — simulation, partie 3 : les robots mécaniciens.
     Un robot regarde la commande pendant qu'elle est montrée et la retient, plus ou moins bien selon sa force
     (une pièce oubliée, ou retenue de travers) ; plus la commande est longue, plus il se trompe. Puis il
     réfléchit à intervalles réguliers (plus souvent s'il est fort) :
       - il porte une pièce qu'il croit demandée : il la rapporte à son établi ;
       - il porte une pièce inutile : il l'échange au bac d'une pièce qui manque (ou la repose) ;
       - les mains vides : il va au bac (ou à la pièce tombée) le plus proche d'une pièce qui manque, sans
         prendre celle qu'un coéquipier porte ou va chercher ;
       - il ne se souvient plus de ce qui manque : il attend un peu, puis devine une pièce ;
       - les mains vides, sa charge prête, il va bousculer un porteur adverse à sa portée (plus loin s'il est
         fort ; surtout quand la pièce portée lui manque : elle roule au sol et il la ramasse ; jamais un
         coéquipier, jamais à deux sur le même porteur) ; les forts visent là où sera le porteur ;
       - en route, il bouscule un adversaire chargé d'une pièce qui passe à sa portée ;
       - les forts, quand ils portent une pièce, font un pas de côté devant une charge qui arrive droit sur eux.
     Il suit le plus court chemin sur une grille de l'atelier. Sa mémoire (rm, ri, rt, rq, rk, rex, rey, rwx,
     rwy…) est dans l'état : tous les appareils le font jouer pareil. */

  // Le chemin droit depuis (x0, y0), direction u (× 1024), sur « loin » unités, est-il dégagé ?
  function degage(e, x0, y0, ux, uy, loin) {
    for (var s = 1; s <= 3; s++) {
      var d = Math.trunc(loin * s / 3);
      if (!libre(e, x0 + Math.trunc(ux * d / 1024), y0 + Math.trunc(uy * d / 1024), PR - 60)) return false;
    }
    return true;
  }

  // --- Chemins ---------------------------------------------------------------------------------------
  // L'atelier est vu comme une grille de cases de CASE unités : une case est libre quand un mécanicien tient en
  // son centre sans toucher d'obstacle. La grille, les points d'accès et les champs de distance ne dépendent que
  // de l'atelier : calculés une fois, gardés avec lui (hors de l'état, comme une table).
  var CASE = 250, NG = Math.trunc(2 * HS / CASE), DIST = new Int32Array(NG * NG), FILE = new Int32Array(NG * NG), DR = new Int32Array(NG * NG);
  function centreCase(e, i) { return -HS + i * CASE + (CASE >> 1); }
  function caseDe(e, n, v) { var i = Math.trunc((v + HS) / CASE); return i < 0 ? 0 : i >= n ? n - 1 : i; }
  function caseXY(x, y) { return caseDe(null, NG, y) * NG + caseDe(null, NG, x); }
  function grille(e) {
    var A = carte(e);
    if (A.g) return A.g;
    var n = NG, l = new Uint8Array(n * n);
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) l[j * n + i] = libre(e, centreCase(e, i), centreCase(e, j), PR - 40) ? 1 : 0;
    A.g = { n: n, l: l };
    acces(e, A);
    return A.g;
  }
  // Les points d'accès [x, y, case] : devant le milieu de chaque côté libre d'un bac (ak, par bac), et le long de
  // l'établi de chaque équipe (ab, par équipe). Une case libre est cherchée tout près si celle du point ne l'est pas.
  function pointAcces(e, g, x, y) {
    if (!libre(e, x, y, PR)) return null;
    var n = g.n, i = caseDe(e, n, x), j = caseDe(e, n, y);
    if (g.l[j * n + i]) return [x, y, j * n + i];
    for (var v = 0; v < 8; v++) {
      var a = i + (v === 0 || v === 4 || v === 6 ? 1 : v === 1 || v === 5 || v === 7 ? -1 : 0), b = j + (v === 2 || v === 4 || v === 5 ? 1 : v === 3 || v === 6 || v === 7 ? -1 : 0);
      if (a >= 0 && b >= 0 && a < n && b < n && g.l[b * n + a]) return [x, y, b * n + a];
    }
    return null;
  }
  function acces(e, A) {
    var g = A.g, kb = A.kb, i, s, p, D = PR + 80;
    A.ak = [];
    for (i = 0; i < kb.length; i += 5) {
      var l = [], x = kb[i], y = kb[i + 1], a = kb[i + 2], b = kb[i + 3];
      var cotes = [[x + a + D, y], [x - a - D, y], [x, y + b + D], [x, y - b - D]];
      for (s = 0; s < 4; s++) {
        // Un côté collé à un autre bac (même étagère) n'est pas un accès.
        var mx = s === 0 ? x + a + 10 : s === 1 ? x - a - 10 : x, my = s === 2 ? y + b + 10 : s === 3 ? y - b - 10 : y, colle = false;
        for (var j = 0; j < kb.length; j += 5) if (j !== i && distBoite2(mx, my, kb[j], kb[j + 1], kb[j + 2], kb[j + 3]) === 0) colle = true;
        if (colle) continue;
        p = pointAcces(e, g, cotes[s][0], cotes[s][1]);
        // De ce point, le geste doit prendre ce bac-là (et non un bac voisin plus proche).
        if (p && bacPres(e, p[0], p[1]) === i / 5) l.push(p[0], p[1], p[2]);
      }
      A.ak.push(l);
    }
    A.ab = [];
    for (var t = 0; t < A.bt.length / 7; t++) {
      // Tous les 30 cm depuis le milieu de l'établi, autant d'un côté que de l'autre (points symétriques).
      var bt = A.bt, o = t * 7, la = [], long = bt[o + 4] ? bt[o + 3] : bt[o + 2], prof = bt[o + 4] ? bt[o + 2] : bt[o + 3];
      var U = Math.trunc((long - 300) / 300) * 300;
      for (var u = -U; u <= U; u += 300) {
        var px = bt[o] + bt[o + 4] * (prof + D) + (bt[o + 4] ? 0 : u), py = bt[o + 1] + bt[o + 5] * (prof + D) + (bt[o + 4] ? u : 0);
        p = pointAcces(e, g, px, py);
        if (p) la.push(p[0], p[1], p[2]);
      }
      A.ab.push(la);
    }
  }
  // Les points d'accès d'un champ : id < SORTES, les bacs de cette sorte ; sinon l'établi de l'équipe id − SORTES.
  function pointsDe(e, id) {
    var A = carte(e);
    grille(e);
    if (id >= SORTES) return A.ab[id - SORTES];
    if (!A.pa) A.pa = [];
    if (A.pa[id]) return A.pa[id];
    var l = [];
    for (var i = 0; i < A.kb.length; i += 5) if (A.kb[i + 4] === id) l = l.concat(A.ak[i / 5]);
    return (A.pa[id] = l);
  }
  // Champ de distance depuis les points d'accès d'un champ, sur huit voisins (5 par case droite, 7 en diagonale,
  // sans couper un coin) ; −1 : pas atteinte. Calculé par un tas (plus court chemin), une fois par atelier.
  var DXV = [1, -1, 0, 0, 1, 1, -1, -1], DYV = [0, 0, 1, -1, 1, -1, 1, -1], TAS = new Int32Array(NG * NG * 8 + 8);
  function tasMettre(m, v) {
    var i = m;
    TAS[m] = v;
    while (i > 0) { var p = (i - 1) >> 1; if (TAS[p] <= TAS[i]) break; var t = TAS[p]; TAS[p] = TAS[i]; TAS[i] = t; i = p; }
  }
  function tasPrendre(m) {
    var v = TAS[0], i = 0;
    TAS[0] = TAS[m - 1];
    m--;
    for (;;) {
      var a = 2 * i + 1, b = a + 1, p = i;
      if (a < m && TAS[a] < TAS[p]) p = a;
      if (b < m && TAS[b] < TAS[p]) p = b;
      if (p === i) break;
      var t = TAS[p]; TAS[p] = TAS[i]; TAS[i] = t; i = p;
    }
    return v;
  }
  function champ(e, id) {
    var A = carte(e), g = grille(e);
    if (!A.ch) A.ch = [];
    if (A.ch[id]) return A.ch[id];
    var n = g.n, l = g.l, N = n * n, D = new Int32Array(N), m = 0, src = pointsDe(e, id), i;
    for (i = 0; i < N; i++) D[i] = -1;
    for (i = 0; i < src.length; i += 3) if (D[src[i + 2]] < 0) { D[src[i + 2]] = 0; tasMettre(m++, src[i + 2]); }
    while (m > 0) {
      var cle = tasPrendre(m--), u = cle & 8191, du = cle >> 13;
      if (du > D[u]) continue;
      var ux = u % n, uy = (u - ux) / n;
      for (var v = 0; v < 8; v++) {
        var vx = ux + DXV[v], vy = uy + DYV[v];
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var w = vy * n + vx;
        if (!l[w]) continue;
        if (v >= 4 && (!l[uy * n + vx] || !l[vy * n + ux])) continue;
        var dw = du + (v >= 4 ? 7 : 5);
        if (D[w] >= 0 && D[w] <= dw) continue;
        D[w] = dw; tasMettre(m++, dw * 8192 + w);
      }
    }
    return (A.ch[id] = D);
  }
  // Valeur d'un champ là où est c (5 par case ; sa case touche peut-être un obstacle : on prend alors la
  // meilleure voisine).
  function valeur(e, c, D) {
    var n = NG, cur = caseXY(e.px[c], e.py[c]), v = D[cur];
    if (v >= 0) return v;
    var ci = cur % n, cj = (cur - ci) / n, m = -1;
    for (var dj = -1; dj <= 1; dj++) for (var di = -1; di <= 1; di++) {
      var a = ci + di, b = cj + dj;
      if (a < 0 || b < 0 || a >= n || b >= n) continue;
      var w = D[b * n + a];
      if (w >= 0 && (m < 0 || w + 7 < m)) m = w + 7;
    }
    return m;
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher d'obstacle (un mécanicien un peu aminci) ?
  function vue(e, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 300) + 1;
    for (var s = 1; s <= n; s++) if (!sansObstacle(e, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), PR - 60)) return false;
    return true;
  }
  // Prochaine étape de c vers le champ id. Parmi les cases proches (fenêtre de FENETRE cases) et les points
  // d'accès proches, celle qui minimise « trajet droit jusqu'à elle + distance restante du champ », en vue ;
  // à égalité, la plus lointaine. Ce choix ne dépend que des distances : deux mécaniciens placés en miroir
  // font des chemins en miroir (un ordre de parcours des voisins avantagerait certaines places).
  // Résultat dans ETAPE : x, y, et fin (1 : c'est un point d'accès).
  var FENETRE = 7, ETAPE = { x: 0, y: 0, fin: 0 }, CAND = new Float64Array(512);
  function descendre(e, c, id) {
    var D = champ(e, id), n = NG, x = e.px[c], y = e.py[c], ci = caseDe(e, n, x), cj = caseDe(e, n, y), m = 0, i, j, dx, dy, r;
    for (j = Math.max(0, cj - FENETRE); j <= Math.min(n - 1, cj + FENETRE); j++) {
      for (i = Math.max(0, ci - FENETRE); i <= Math.min(n - 1, ci + FENETRE); i++) {
        var d = D[j * n + i];
        if (d <= 0) continue;    // les cases du bout sont remplacées par les points d'accès eux-mêmes
        dx = centreCase(e, i) - x; dy = centreCase(e, j) - y; r = TR.racineEntiere(dx * dx + dy * dy);
        CAND[m++] = (Math.trunc(r * 48 / CASE) + 10 * d) * 4194304 + (2047 - Math.min(2047, r >> 1)) * 2048 + (j - cj + FENETRE) * 32 + (i - ci + FENETRE);
      }
    }
    var pts = pointsDe(e, id), lim = (FENETRE + 1) * CASE;
    for (i = 0; i < pts.length && m < 512; i += 3) {
      dx = pts[i] - x; dy = pts[i + 1] - y;
      if (dx > lim || dx < -lim || dy > lim || dy < -lim) continue;
      r = TR.racineEntiere(dx * dx + dy * dy);
      CAND[m++] = Math.trunc(r * 48 / CASE) * 4194304 + (2047 - Math.min(2047, r >> 1)) * 2048 + 1024 + i / 3;
    }
    var tri = CAND.subarray(0, m);
    tri.sort();
    for (var q = 0; q < m && q < 24; q++) {
      var code = tri[q] % 2048, tx, ty;
      if (code >= 1024) { tx = pts[(code - 1024) * 3]; ty = pts[(code - 1024) * 3 + 1]; }
      else { tx = centreCase(e, ci - FENETRE + code % 32); ty = centreCase(e, cj - FENETRE + (code >> 5)); }
      if (vue(e, x, y, tx, ty)) { ETAPE.x = tx; ETAPE.y = ty; ETAPE.fin = code >= 1024 ? 1 : 0; return ETAPE; }
    }
    // Rien en vue (collé à un obstacle) : la case voisine la plus basse du champ.
    var bw = -1;
    for (j = -1; j <= 1; j++) for (i = -1; i <= 1; i++) {
      var a = ci + i, b = cj + j;
      if (a < 0 || b < 0 || a >= n || b >= n || D[b * n + a] < 0) continue;
      if (bw < 0 || D[b * n + a] < D[bw]) bw = b * n + a;
    }
    if (bw < 0) { ETAPE.x = x; ETAPE.y = y; ETAPE.fin = 1; return ETAPE; }
    ETAPE.x = centreCase(e, bw % n); ETAPE.y = centreCase(e, (bw - bw % n) / n); ETAPE.fin = 0;
    return ETAPE;
  }
  // Distances (en cases) depuis la case du but, jusqu'à atteindre la case « depuis » (pour un but quelconque).
  function distances(g, but, depuis) {
    var n = g.n, l = g.l, N = n * n, tete = 0, queue = 0;
    for (var i = 0; i < N; i++) DIST[i] = -1;
    DIST[but] = 0; FILE[queue++] = but;
    while (tete < queue && DIST[depuis] < 0) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n, du = DIST[u] + 1;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = uy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (DIST[v] >= 0 || (!l[v] && v !== depuis)) continue;
        DIST[v] = du; FILE[queue++] = v;
      }
    }
    return DIST[depuis] >= 0;
  }
  // Prochaine étape vers un point quelconque (une pièce au sol, un adversaire) : le point s'il est en vue,
  // sinon la première case du plus court chemin.
  function etape(e, c, tx, ty) {
    var x = e.px[c], y = e.py[c];
    if (vue(e, x, y, tx, ty)) return [tx, ty];
    var g = grille(e), n = g.n, moi = caseXY(x, y);
    if (!distances(g, caseXY(tx, ty), moi)) return [tx, ty];
    var cur = moi, px = tx, py = ty;
    for (var p = 0; p < 6 && DIST[cur] > 0; p++) {
      var cx = cur % n, cy = (cur - cx) / n, suite = -1;
      for (var v4 = 0; v4 < 4 && suite < 0; v4++) {
        var vx = cx + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = cy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx >= 0 && vy >= 0 && vx < n && vy < n && DIST[vy * n + vx] === DIST[cur] - 1) suite = vy * n + vx;
      }
      if (suite < 0) break;
      cur = suite; px = centreCase(e, cur % n); py = centreCase(e, (cur - cur % n) / n);
      if (!vue(e, x, y, px, py)) break;
    }
    return [px, py];
  }
  // Distances (en cases) de toute la grille depuis la case de c (dans DR ; −1 : pas atteinte). Pour les contrôles.
  function carteDistances(e, c) {
    var g = grille(e), n = g.n, l = g.l, N = n * n, tete = 0, queue = 0, d = caseXY(e.px[c], e.py[c]);
    for (var i = 0; i < N; i++) DR[i] = -1;
    DR[d] = 0; FILE[queue++] = d;
    while (tete < queue) {
      var u = FILE[tete++], ux = u % n, uy = (u - ux) / n, du = DR[u] + 1;
      for (var v4 = 0; v4 < 4; v4++) {
        var vx = ux + (v4 === 0 ? 1 : v4 === 1 ? -1 : 0), vy = uy + (v4 === 2 ? 1 : v4 === 3 ? -1 : 0);
        if (vx < 0 || vy < 0 || vx >= n || vy >= n) continue;
        var v = vy * n + vx;
        if (DR[v] >= 0 || !l[v]) continue;
        DR[v] = du; FILE[queue++] = v;
      }
    }
  }
  // Direction (× 100) vers le point (tx, ty), ralentie tout près du but final.
  function diriger(e, c, tx, ty, final) {
    var dx = tx - e.px[c], dy = ty - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    if (d < 90) return [0, 0];
    var mag = !final || d >= 600 ? 100 : Math.max(35, Math.trunc(d * 100 / 600));
    return [Math.trunc(dx * mag / d), Math.trunc(dy * mag / d)];
  }

  // --- Mémoire --------------------------------------------------------------------------------------
  // Un allié de la carrière (coéquipier du joueur) ne retient jamais une pièce de travers et ne devine pas :
  // il peut oublier, jamais faire rater la commande de son équipe.
  function allie(e, c) { return !!e.niv && c !== 0 && e.eq[c] === e.eq[0]; }
  function retenir(e, c, F, alea) {
    var t = e.eq[c], err = F.mem + F.memPlus * (e.cn[t] - TAILLE_MIN), m = 0, faux = 0, i, s;
    for (i = 0; i < e.cn[t]; i++) {
      s = e.cc[t * TAILLE_MAX + i];
      if (alea(1000) >= err) { m |= 1 << s; continue; }
      // En équipe, chacun ne retient de travers qu'à proportion (sinon une équipe de quatre se tromperait sans cesse).
      if (!allie(e, c) && alea(100 * taille(e, t)) < F.faux) faux++;
    }
    // Pièce retenue de travers : une sorte qui n'est pas dans la commande.
    for (; faux > 0; faux--) {
      var l = [];
      for (s = 0; s < SORTES; s++) if (!demandee(e, t, s) && !((m >> s) & 1)) l.push(s);
      if (l.length) m |= 1 << l[alea(l.length)];
    }
    e.rm[c] = m; e.ri[c] = cleCommande(e, t);
  }
  // Les sortes que c doit encore aller chercher : ce qu'il croit demandé, ni posé, ni porté par un coéquipier,
  // ni cherché par un coéquipier robot.
  function besoin(e, c) {
    var t = e.eq[c], b = e.rm[c] & ~e.cb[t];
    for (var d = 0; d < e.nc; d++) {
      if (d === c || !e.ac[d] || e.eq[d] !== t) continue;
      if (e.pk[d] >= 0) b &= ~(1 << e.pk[d]);
      if (e.ctl && e.ctl[d] && e.rt[d] >= 0 && e.ri[d] === e.ri[c]) b &= ~(1 << e.rt[d]);
    }
    return b;
  }

  // Un coéquipier porte-t-il une pièce, ou en cherche-t-il une ? (on le laisse finir avant de deviner)
  function equipeOccupee(e, c) {
    for (var d = 0; d < e.nc; d++) if (d !== c && e.ac[d] && e.eq[d] === e.eq[c] && (e.pk[d] >= 0 || (e.ctl && e.ctl[d] && e.rt[d] >= 0))) return true;
    return false;
  }

  // --- Décider ---------------------------------------------------------------------------------------
  // La sorte du masque dont un bac est le plus près de c (−1 : aucune), et sa distance (dans PROCHE).
  var PROCHE = { s: -1, d: 0 };
  function sorteProche(e, c, masque) {
    PROCHE.s = -1; PROCHE.d = 0;
    for (var s = 0; s < SORTES; s++) {
      if (!((masque >> s) & 1)) continue;
      var d = valeur(e, c, champ(e, s));
      if (d >= 0 && (PROCHE.s < 0 || d < PROCHE.d)) { PROCHE.s = s; PROCHE.d = d; }
    }
    return PROCHE;
  }
  // Une pièce tombée d'une sorte du masque, en vue et plus près que le bac le plus proche (−1 : aucune).
  function pieceProche(e, c, masque, loin, k) {
    var qui = -1, mieux = loin * loin;
    for (var i = 0; i < NSOL; i++) {
      if (e.sk[i] < 0 || !((masque >> e.sk[i]) & 1) || e.sf[i] - k < 60) continue;
      var dx = e.sx[i] - e.px[c], dy = e.sy[i] - e.py[c], d2 = dx * dx + dy * dy;
      if (d2 < mieux && vue(e, e.px[c], e.py[c], e.sx[i], e.sy[i])) { mieux = d2; qui = i; }
    }
    return qui;
  }
  // L'adversaire debout le plus proche de c qui porte une pièce, à moins de « loin » (−1 : aucun).
  function porteurProche(e, c, loin, k) {
    var qui = -1, mieux = loin * loin;
    for (var b = 0; b < e.nc; b++) {
      if (!e.ac[b] || e.eq[b] === e.eq[c] || e.pk[b] < 0 || enCulbute(e, b, k)) continue;
      var dx = e.px[b] - e.px[c], dy = e.py[b] - e.py[c], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; qui = b; }
    }
    return qui;
  }
  // --- Chasse : aller bousculer un porteur adverse ----------------------------------------------------
  // Un autre robot chasse-t-il déjà q ? (on ne s'y met pas à plusieurs sur le même porteur)
  function dejaChasse(e, c, q, k) {
    for (var d = 0; d < e.nc; d++) if (d !== c && e.ac[d] && e.rf[d] === 5 && e.rc[d] === q && k < e.rh[d]) return true;
    return false;
  }
  // Chances de charger à plusieurs : celles d'un duel, fois PLUSIEURS[0] / (PLUSIEURS[1] + adversaires présents +
  // équipes adverses présentes).
  function chances(e, c, p) {
    var na = 0, vues = 0;
    for (var d = 0; d < e.nc; d++) {
      if (!e.ac[d] || e.eq[d] === e.eq[c]) continue;
      na++;
      if (!((vues >> e.eq[d]) & 1)) { vues |= 1 << e.eq[d]; na++; }
    }
    return Math.trunc(p * PLUSIEURS[0] / (PLUSIEURS[1] + na));
  }
  // Un coéquipier de c chasse-t-il déjà ? (une équipe ne lâche pas tout son travail pour bousculer)
  function equipeChasse(e, c, k) {
    for (var d = 0; d < e.nc; d++) if (d !== c && e.ac[d] && e.eq[d] === e.eq[c] && e.rf[d] === 5 && k < e.rh[d]) return true;
    return false;
  }
  // c peut-il rattraper q ? Oui s'il est déjà à portée de charge, ou si q ne s'éloigne pas de lui plus vite que
  // les trois quarts de sa propre course.
  function rattrapable(e, c, q, F) {
    var dx = e.px[c] - e.px[q], dy = e.py[c] - e.py[q], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
    if (d <= F.lance) return true;
    var fuit = -Math.trunc((e.vx[q] * dx + e.vy[q] * dy) / d);
    return fuit < Math.trunc(vitesseMax(e, c) * 3 / 4);
  }
  // Le porteur adverse que c irait chasser (−1 : aucun) : à moins de F.chasse, rattrapable, chassé par personne ;
  // le plus proche, une pièce qui manque à c comptant comme deux fois plus près.
  function proie(e, c, F, k, b) {
    var qui = -1, mieux = 0;
    for (var q = 0; q < e.nc; q++) {
      if (!e.ac[q] || e.eq[q] === e.eq[c] || e.pk[q] < 0 || enCulbute(e, q, k)) continue;
      var dx = e.px[q] - e.px[c], dy = e.py[q] - e.py[c], d2 = dx * dx + dy * dy;
      if (d2 > F.chasse * F.chasse || dejaChasse(e, c, q, k) || !rattrapable(e, c, q, F)) continue;
      var sc = (b >> e.pk[q]) & 1 ? Math.trunc(d2 / 4) : d2;
      if (qui < 0 || sc < mieux) { qui = q; mieux = sc; }
    }
    return qui;
  }
  // Où viser q : là où il est (vise 0), ou là où il sera quand c l'atteindra à la vitesse vit (vise 1).
  var VISE = { x: 0, y: 0, d: 0 };
  function pointVise(e, c, q, F, vit) {
    var dx = e.px[q] - e.px[c], dy = e.py[q] - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy);
    var t = F.vise ? Math.min(20, Math.trunc(d / vit)) : 1;
    VISE.x = e.px[q] + e.vx[q] * t; VISE.y = e.py[q] + e.vy[q] * t;
    dx = VISE.x - e.px[c]; dy = VISE.y - e.py[c]; VISE.d = TR.racineEntiere(dx * dx + dy * dy);
    return VISE;
  }
  // Pas de côté (forts, une pièce dans les bras) : un adversaire vient de lancer une charge droit sur c.
  function esquiver(e, c, F, alea, k) {
    var toucheLarge = 2 * PR + TOUCHE + 120;
    for (var b = 0; b < e.nc; b++) {
      if (!e.ac[b] || e.eq[b] === e.eq[c] || !enCharge(e, b, k) || k - (e.ch[b] - CHARGE_DUREE) !== 1) continue;
      var vx = e.vx[b], vy = e.vy[b], v = TR.racineEntiere(vx * vx + vy * vy) || 1;
      var rx = e.px[c] - e.px[b], ry = e.py[c] - e.py[b];
      var long = Math.trunc((rx * vx + ry * vy) / v), cote = Math.trunc((vx * ry - vy * rx) / v);
      if (long <= 0 || long > CHARGE_VIT * CHARGE_DUREE + toucheLarge || abs(cote) >= toucheLarge) continue;
      if (alea(100) >= F.esq) return;
      // Sur le côté où il est déjà (s'il est pile dans l'axe : le côté libre), perpendiculaire à la charge.
      var s = cote >= 0 ? 1 : -1, nx = Math.trunc(-vy * 1024 / v), ny = Math.trunc(vx * 1024 / v);
      if (!degage(e, e.px[c], e.py[c], nx * s, ny * s, 900)) {
        if (abs(cote) > 300 || !degage(e, e.px[c], e.py[c], -nx * s, -ny * s, 900)) return;
        s = -s;
      }
      e.rd[c] = k + 8;
      e.rex[c] = e.px[c] + Math.trunc(nx * s * 1500 / 1024); e.rey[c] = e.py[c] + Math.trunc(ny * s * 1500 / 1024);
      return;
    }
  }

  // Vise le champ id (une sorte, ou son établi) : prochaine étape en descendant le champ.
  function viser(e, c, id) {
    var p = descendre(e, c, id);
    e.rq[c] = id; e.rwx[c] = p.x; e.rwy[c] = p.y; e.rfin[c] = p.fin;
  }
  // Vise un point quelconque.
  function viserPoint(e, c, tx, ty) {
    var w = etape(e, c, tx, ty);
    e.rq[c] = -1; e.rex[c] = tx; e.rey[c] = ty; e.rwx[c] = w[0]; e.rwy[c] = w[1]; e.rfin[c] = w[0] === tx && w[1] === ty ? 1 : 0;
  }

  // Ce que veut faire c (rf : 1 poser, 2 échanger ou reposer au bac, 3 prendre au bac, 4 ramasser, 5 chasser,
  // 0 attendre) et où ; rt : sorte qu'il va chercher.
  function penser(e, c, F, alea, k) {
    var t = e.eq[c], s = e.pk[c], P;
    if (e.ri[c] !== cleCommande(e, t)) {
      if (montree(e, t, k)) retenir(e, c, F, alea);
      else { e.rm[c] = 0; e.ri[c] = cleCommande(e, t); }    // arrivé après coup (un joueur parti) : il n'a rien vu
    }
    var b = besoin(e, c);
    // Il ne se souvient plus de ce qui manque : après un temps de doute, il devine une pièce.
    if (!b && s < 0 && e.bn[t] < e.cn[t] && !(e.rm[c] & ~e.cb[t]) && !allie(e, c) && !equipeOccupee(e, c) && k >= e.cv[t] + AFFICHE + F.doute) {
      var l = [];
      for (var x = 0; x < SORTES; x++) if (!((e.cb[t] >> x) & 1) && !((e.rm[c] >> x) & 1)) l.push(x);
      if (l.length) { e.rm[c] |= 1 << l[alea(l.length)]; b = besoin(e, c); }
    }
    var avant = e.rf[c] === 5 ? e.rc[c] : -1;
    e.rf[c] = 0; e.rt[c] = -1; e.rc[c] = -1;
    // Les mains vides, sa charge prête : la chasse en cours continue, ou il en commence une (au dé).
    if (s < 0 && F.chasse && k + 6 >= e.cr[c]) {
      var q = -1;
      if (avant >= 0 && k < e.rh[c] && e.ac[avant] && e.pk[avant] >= 0 && !enCulbute(e, avant, k) && rattrapable(e, c, avant, F)) {
        var ax = e.px[avant] - e.px[c], ay = e.py[avant] - e.py[c];
        if (ax * ax + ay * ay <= F.chasse * F.chasse * 2) q = avant;
      } else if (k >= e.rn[c] && !equipeChasse(e, c, k)) {
        q = proie(e, c, F, k, b);
        if (q >= 0 && alea(100) >= chances(e, c, (b >> e.pk[q]) & 1 ? F.pu : F.pa)) { q = -1; e.rn[c] = k + CHASSE_PAUSE; }
        else if (q >= 0) e.rh[c] = k + CHASSE_MAX;
      }
      if (q >= 0) {
        var V = pointVise(e, c, q, F, vitesseMax(e, c));
        e.rf[c] = 5; e.rc[c] = q; viserPoint(e, c, V.x, V.y);
        return;
      }
      if (avant >= 0) e.rn[c] = k + CHASSE_PAUSE;
    }
    if (s >= 0 && ((e.rm[c] & ~e.cb[t]) >> s) & 1) {
      // Une pièce qu'il croit demandée : à l'établi.
      e.rf[c] = 1; e.rt[c] = s; viser(e, c, SORTES + t);
      return;
    }
    if (s >= 0) {
      // Une pièce inutile : échangée au bac d'une pièce qui manque, sinon reposée dans son bac.
      P = sorteProche(e, c, b || (1 << s));
      if (P.s < 0) P = sorteProche(e, c, 1 << s);
      if (P.s >= 0) { e.rf[c] = 2; e.rt[c] = P.s === s ? -1 : P.s; viser(e, c, P.s); return; }
    } else if (b) {
      P = sorteProche(e, c, b);
      var ps = pieceProche(e, c, b, P.s >= 0 ? Math.trunc(P.d * CASE / 5) + 400 : 1e6, k);
      if (ps >= 0) { e.rf[c] = 4; e.rt[c] = e.sk[ps]; e.rc[c] = ps; viserPoint(e, c, e.sx[ps], e.sy[ps]); return; }
      if (P.s >= 0) { e.rf[c] = 3; e.rt[c] = P.s; viser(e, c, P.s); return; }
    }
    // Rien à chercher : il attend devant son établi.
    viser(e, c, SORTES + t);
  }

  // Le geste de c ferait-il ce qu'il veut ?
  function gesteVoulu(e, c, k) {
    var g = geste(e, c, k), f = e.rf[c], kb = carte(e).kb, s;
    if (f === 1) return g[0] === 1;
    if (f === 2) {
      // Au bac : on y repose sa pièce, ou on l'échange contre une pièce qui manque.
      if (g[0] !== 2) return false;
      s = kb[g[1] * 5 + 4];
      return s === e.pk[c] || ((besoin(e, c) >> s) & 1) === 1;
    }
    // Les mains vides : le bac ou la pièce tombée que le geste prendrait doit être d'une sorte qui manque.
    if (f !== 3 && f !== 4) return false;
    if (g[0] === 5) s = kb[g[1] * 5 + 4]; else if (g[0] === 4) s = e.sk[g[1]]; else return false;
    return ((besoin(e, c) >> s) & 1) === 1;
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1) {
      if (e.jx[c] || e.jy[c]) ordres.push([1, 0, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (enCulbute(e, c, k) || enCharge(e, c, k)) return ordres;
    if (F.esq && e.pk[c] >= 0 && k >= e.rd[c]) esquiver(e, c, F, alea, k);
    // Bloqué (bousculade dans un passage) : un petit détour sur le côté.
    if (k >= e.rbk[c] + 30) {
      var mx = e.px[c] - e.rbx[c], my = e.py[c] - e.rby[c], ax0 = e.rwx[c] - e.px[c], ay0 = e.rwy[c] - e.py[c];
      if (e.rbk[c] && k >= e.rd[c] && mx * mx + my * my < 250 * 250 && ax0 * ax0 + ay0 * ay0 > 700 * 700) {
        var cote = alea(2) ? 1 : -1, l0 = TR.racineEntiere(ax0 * ax0 + ay0 * ay0) || 1;
        e.rd[c] = k + 16;
        e.rex[c] = e.px[c] + Math.trunc((-ay0 * cote + Math.trunc(ax0 / 3)) * 1400 / l0); e.rey[c] = e.py[c] + Math.trunc((ax0 * cote + Math.trunc(ay0 / 3)) * 1400 / l0);
      }
      e.rbk[c] = k; e.rbx[c] = e.px[c]; e.rby[c] = e.py[c];
    }
    if (k >= e.rk[c] && k >= e.rd[c]) { e.rk[c] = k + F.d + alea(3); penser(e, c, F, alea, k); }
    var j, charge = false, geste1 = false;
    if (k < e.rd[c]) j = diriger(e, c, e.rex[c], e.rey[c], false);
    else if (e.rf[c] >= 1 && e.rf[c] <= 4 && gesteVoulu(e, c, k)) {
      // Arrivé : il s'arrête et fait le geste.
      j = [0, 0];
      if (k >= e.rg[c] && k >= e.gk[c]) { geste1 = true; e.rg[c] = k + 5; e.rk[c] = Math.min(e.rk[c], k + 3); }
    } else {
      if (!e.rfin[c]) {
        // En route vers une étape : arrivé près d'elle, la suivante.
        var ax = e.rwx[c] - e.px[c], ay = e.rwy[c] - e.py[c];
        if (ax * ax + ay * ay < 500 * 500) {
          if (e.rq[c] >= 0) viser(e, c, e.rq[c]);
          else { var w = etape(e, c, e.rex[c], e.rey[c]); e.rwx[c] = w[0]; e.rwy[c] = w[1]; e.rfin[c] = w[0] === e.rex[c] && w[1] === e.rey[c] ? 1 : 0; }
        }
      }
      j = diriger(e, c, e.rwx[c], e.rwy[c], e.rfin[c] === 1);
      if (!j[0] && !j[1] && e.rfin[c] && (e.rf[c] === 2 || e.rf[c] === 3) && e.rq[c] >= 0 && e.rq[c] < SORTES) {
        // Arrivé, mais le geste prendrait un autre bac : il avance tout doucement vers le bon.
        var kb = carte(e).kb, bi = -1, bd = 0;
        for (var i = 0; i < kb.length; i += 5) {
          if (kb[i + 4] !== e.rq[c]) continue;
          var d2 = distBoite2(e.px[c], e.py[c], kb[i], kb[i + 1], kb[i + 2], kb[i + 3]);
          if (bi < 0 || d2 < bd) { bi = i; bd = d2; }
        }
        if (bi >= 0) { var ux = kb[bi] - e.px[c], uy = kb[bi + 1] - e.py[c], lu = TR.racineEntiere(ux * ux + uy * uy) || 1; j = [Math.trunc(ux * 40 / lu), Math.trunc(uy * 40 / lu)]; }
      }
      // En chasse : droit sur le porteur s'il est en vue, et la charge à portée.
      var q5 = e.rf[c] === 5 ? e.rc[c] : -1;
      if (q5 >= 0 && e.pk[q5] >= 0 && !enCulbute(e, q5, k) && e.pk[c] < 0) {
        var V5 = pointVise(e, c, q5, F, vitesseMax(e, c));
        e.rex[c] = V5.x; e.rey[c] = V5.y;
        if (vue(e, e.px[c], e.py[c], V5.x, V5.y)) { e.rwx[c] = V5.x; e.rwy[c] = V5.y; e.rfin[c] = 1; j = diriger(e, c, V5.x, V5.y, false); }
        if (k >= e.cr[c]) {
          V5 = pointVise(e, c, q5, F, CHARGE_VIT);
          if (V5.d <= F.lance && V5.d > 0) {
            var cx5 = V5.x - e.px[c], cy5 = V5.y - e.py[c];
            if (degage(e, e.px[c], e.py[c], Math.trunc(cx5 * 1024 / V5.d), Math.trunc(cy5 * 1024 / V5.d), Math.min(V5.d, 2400))) {
              j = [Math.trunc(cx5 * 100 / V5.d), Math.trunc(cy5 * 100 / V5.d)]; charge = true;
            }
          }
        }
      }
      // Les mains vides, il bouscule un adversaire chargé d'une pièce à sa portée.
      if (!charge && e.pk[c] < 0 && k >= e.cr[c] && alea(100) < chances(e, c, F.ose)) {
        var b = porteurProche(e, c, F.portee, k);
        if (b >= 0) {
          var dx = e.px[b] + e.vx[b] * 2 - e.px[c], dy = e.py[b] + e.vy[b] * 2 - e.py[c], d = TR.racineEntiere(dx * dx + dy * dy) || 1;
          if (degage(e, e.px[c], e.py[c], Math.trunc(dx * 1024 / d), Math.trunc(dy * 1024 / d), Math.min(d, 2400))) {
            j = [Math.trunc(dx * 100 / d), Math.trunc(dy * 100 / d)]; charge = true;
          }
        }
      }
    }
    j[0] = Math.trunc(j[0] / 5) * 5; j[1] = Math.trunc(j[1] / 5) * 5;
    if (charge && !j[0] && !j[1]) charge = false;
    if (j[0] !== e.jx[c] || j[1] !== e.jy[c]) ordres.push([1, j[0], j[1]]);
    if (charge) ordres.push([2]);
    if (geste1) ordres.push([3]);
    return ordres;
  }
