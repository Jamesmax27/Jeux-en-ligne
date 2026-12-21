  /* Cristaux à la Chaîne — simulation, partie 2 : la partie.
     Repère : centre de la salle en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre ; la salle
     est un carré de demi-côté e.HS bordé de parois. Pendant pas() et ordre(), le tick en cours de calcul vaut
     e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }
  function signe(v) { return v > 0 ? 1 : v < 0 ? -1 : 0; }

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

  // --- La mine -------------------------------------------------------------------------------------
  // Tout ce qui ne dépend que de la mine et du nombre de galeries (voies, tranchées, passerelles, obstacles,
  // places de départ) est calculé une fois et gardé hors de l'état sous la clé « mine × 10 + places », comme une
  // table : deux parties sur des mines différentes dans la même mémoire du serveur ne se mélangent pas.
  //   voies[v] : { x[], y[], l[] (abscisse de chaque point), L (longueur), q (quart), m (côté : 0 x > 0, 1 miroir),
  //               gr (flot : 0 ou 1), ponts[] (abscisse du milieu de chaque passerelle) }
  //   ob       : obstacles à plat [sorte, x, y, a, b, objet] (sorte 0 : boîte de demi-côtés a et b ; 1 : cylindre
  //              de rayon a ; objet : indice dans OBJETS, −1 pour un morceau de tranchée)
  //   ponts    : passerelles [v, s, x, y, demi-largeur en x, demi-largeur en y]
  //   places   : [x, y] de chaque place de départ ; quarts : quart de la galerie de chaque voie active
  var OBJETS = ['roche', 'puits', 'pilier', 'trieuse', 'tremie', 'entonnoir', 'ascenseur', 'caisses', 'fosse', 'geode'];
  // Galeries ouvertes selon le nombre de places (2, 4 ou 8).
  var GALERIES = { 2: [0], 4: [0, 2], 8: [0, 1, 2, 3] };
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  function cleMine(e) { return e.ca * 10 + e.np8; }
  var MINES_BATIES = {};
  // La dernière mine demandée est gardée à part : la plupart des appels la redemandent.
  var DER_CLE = -1, DER_MINE = null;
  function geo(e) {
    var cle = cleMine(e);
    if (cle === DER_CLE) return DER_MINE;
    DER_MINE = MINES_BATIES[cle] || (MINES_BATIES[cle] = batirMine(e.ca, e.HS, e.np8)); DER_CLE = cle;
    return DER_MINE;
  }

  function batirMine(ca, H, np8) {
    var M = MINES[ca], voies = [], ob = [], ponts = [], actifs = GALERIES[np8], i, j, q, m, v, gi;
    // Ajoute une boîte ou un cylindre (coordonnées absolues), sans doublon.
    function poser(sorte, x, y, a, b, objet) {
      for (var u = 0; u < ob.length; u += 6) if (ob[u] === sorte && ob[u + 1] === x && ob[u + 2] === y && ob[u + 3] === a && ob[u + 4] === b) return;
      ob.push(sorte, x, y, a, b, objet);
    }
    // Pose un obstacle donné pour le quart du haut, en miroir et dans les quarts demandés.
    function recopier(f, quarts) {
      for (var mm = 0; mm < (f[1] !== 0 ? 2 : 1); mm++) {
        for (var k = 0; k < quarts.length; k++) {
          var qq = quarts[k], r = tourner(mm ? -f[1] : f[1], f[2], qq), da = f[3], db = f[4];
          if (f[0] === 'b' && (qq & 1)) { da = f[4]; db = f[3]; }
          poser(f[0] === 'b' ? 0 : 1, r[0], r[1], da, db, OBJETS.indexOf(f[5]));
        }
      }
    }
    var A = M.a, W = A + TW + M.qe, HC = M.h, tous = [0, 1, 2, 3];
    // Voies : dans chaque galerie ouverte, celle du côté x > 0 (premier flot) et sa jumelle en miroir (second flot).
    for (gi = 0; gi < actifs.length; gi++) {
      q = actifs[gi];
      for (m = 0; m < 2; m++) {
        var x0 = m ? -A : A, p0 = tourner(x0, M.src ? -HC : -H, q), p1 = tourner(x0, M.src ? -H : -HC, q);
        voies.push({ x: [p0[0], p1[0]], y: [p0[1], p1[1]], l: [0, H - HC], L: H - HC, q: q, m: m, gr: m, ponts: [] });
      }
    }
    // Passerelles.
    for (v = 0; v < voies.length; v++) {
      var V = voies[v];
      for (i = 0; i < M.ponts.length; i++) {
        var s = M.ponts[i], pt = pointVoie(V, s);
        V.ponts.push(s);
        ponts.push(v, s, pt[0], pt[1], pt[2] ? PONT >> 1 : TW, pt[2] ? TW : PONT >> 1);
      }
    }
    // Roche : les coins de la salle hors des galeries et de la salle centrale, et les galeries fermées.
    var RH = (H - HC) >> 1;
    for (q = 0; q < 4; q++) {
      for (m = 0; m < 2; m++) {
        var c = tourner(m ? -((W + H) >> 1) : (W + H) >> 1, -(H + HC) >> 1, q), ra = (H - W) >> 1;
        poser(0, c[0], c[1], q & 1 ? RH : ra, q & 1 ? ra : RH, 0);
      }
      if (actifs.indexOf(q) < 0) { var cg = tourner(0, -(H + HC) >> 1, q); poser(0, cg[0], cg[1], q & 1 ? RH : W, q & 1 ? W : RH, 0); }
    }
    // Ce qui reçoit ou envoie les wagonnets, au bord de la salle, et les obstacles des galeries ouvertes.
    var bout = M.bout === 'entonnoir' ? ['b', 0, -HC, A + BOUT_T, BOUT_L, 'entonnoir'] : ['b', A, -HC, BOUT_T, BOUT_L, M.bout];
    recopier(bout, actifs);
    for (i = 0; i < M.gal.length; i++) recopier(M.gal[i], actifs);
    for (i = 0; i < M.salle.length; i++) recopier(M.salle[i], tous);
    // Tranchées : une boîte par voie, coupée aux passerelles.
    for (v = 0; v < voies.length; v++) {
      var Wv = voies[v], morceaux = [0, Wv.L];
      for (var k = 0; k < Wv.ponts.length; k++) {
        var c0 = Wv.ponts[k] - (PONT >> 1), c1 = Wv.ponts[k] + (PONT >> 1), suite = [];
        for (var u = 0; u < morceaux.length; u += 2) {
          var b0 = morceaux[u], b1 = morceaux[u + 1];
          if (c1 <= b0 || c0 >= b1) { suite.push(b0, b1); continue; }
          if (c0 > b0) suite.push(b0, c0);
          if (c1 < b1) suite.push(c1, b1);
        }
        morceaux = suite;
      }
      var ux = signe(Wv.x[1] - Wv.x[0]), uy = signe(Wv.y[1] - Wv.y[0]);
      for (u = 0; u < morceaux.length; u += 2) {
        var xa = Wv.x[0] + ux * morceaux[u], ya = Wv.y[0] + uy * morceaux[u], xb = Wv.x[0] + ux * morceaux[u + 1], yb = Wv.y[0] + uy * morceaux[u + 1];
        var demiL = (abs(xb - xa) + abs(yb - ya) + 1) >> 1;
        ob.push(0, Math.trunc((xa + xb) / 2), Math.trunc((ya + yb) / 2), ux ? demiL : TW, ux ? TW : demiL, -1);
      }
    }
    // Places de départ : dans chaque galerie ouverte, la place en miroir puis celle du modèle.
    var places = [], quarts = [];
    for (gi = 0; gi < actifs.length; gi++) {
      var pM = tourner(-M.dp[0], M.dp[1], actifs[gi]), pB = tourner(M.dp[0], M.dp[1], actifs[gi]);
      places.push(pM[0], pM[1], pB[0], pB[1]);
      quarts.push(actifs[gi], actifs[gi]);
    }
    return { voies: voies, ob: ob, ponts: ponts, places: places, quarts: quarts, A: A, W: W, HC: HC };
  }

  // Point de la voie V à l'abscisse s : [x, y, axe] (axe 1 : tronçon horizontal), et sens du tronçon dans DIR.
  var DIR = [0, 0];
  function pointVoie(V, s) {
    var n = V.x.length, j = 0;
    while (j + 2 < n && s > V.l[j + 1]) j++;
    var ux = signe(V.x[j + 1] - V.x[j]), uy = signe(V.y[j + 1] - V.y[j]);
    DIR[0] = ux; DIR[1] = uy;
    return [V.x[j] + ux * (s - V.l[j]), V.y[j] + uy * (s - V.l[j]), ux ? 1 : 0];
  }
  // Le wagonnet à l'abscisse s de la voie V passe-t-il sous une passerelle ?
  function sousPont(V, s) {
    for (var i = 0; i < V.ponts.length; i++) if (abs(s - V.ponts[i]) <= (PONT >> 1) + 100) return true;
    return false;
  }
  // Le point (x, y) est-il sur une passerelle ?
  function surPont(g, x, y) {
    var p = g.ponts;
    for (var i = 0; i < p.length; i += 6) if (abs(x - p[i + 2]) <= p[i + 4] && abs(y - p[i + 3]) <= p[i + 5]) return true;
    return false;
  }
  // On peut prendre l'objet d'un wagonnet à l'abscisse s de la voie V (hors de la galerie, du puits, des passerelles).
  function prenable(V, s) { return s >= ZONE_TUNNEL && s <= V.L - ZONE_FIN && !sousPont(V, s); }

  // Le cercle (x, y, r) est-il dans la salle, sans toucher d'obstacle ni de tranchée ?
  function libre(e, x, y, r) {
    var H = e.HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(e, x, y, r);
  }
  // Le cercle (x, y, r) ne touche-t-il aucun obstacle ni aucune tranchée (les parois ne sont pas comptées) ?
  function sansObstacle(e, x, y, r) {
    var ob = geo(e).ob;
    for (var i = 0; i < ob.length; i += 6) {
      var dx, dy, rr;
      if (ob[i] === 0) { dx = x - borne(x, ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); dy = y - borne(y, ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); rr = r; }
      else { dx = x - ob[i + 1]; dy = y - ob[i + 2]; rr = r + ob[i + 3]; }
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }

  // Place de départ de la place s : [x, y].
  function caseDepart(e, s) { var l = geo(e).places; return [l[2 * s], l[2 * s + 1]]; }
  // Quart de la galerie de la place s (0 : en haut, 1 : à droite, 2 : en bas, 3 : à gauche) : la caméra de cette
  // place se met de ce côté.
  function quartPlace(np8, s) { return GALERIES[np8][s >> 1]; }

  // --- Corps : déplacement, obstacles, charge et culbute ------------------------------------------
  // Pousse le cercle (x, y, r) hors des obstacles et des tranchées, et dans la salle. Résultat dans SORTIE : x, y,
  // et la normale du dernier contact (× 1024 ; 0, 0 sans contact).
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(e, x, y, r) {
    var ob = geo(e).ob, nx = 0, ny = 0, H = e.HS - r;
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
  // Un mineur contre les obstacles, les tranchées et les parois : il glisse le long, sans rebondir.
  function coller(e, c) {
    var s = sortir(e, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (s.nx || s.ny) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vy[c] * s.ny) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vy[c] -= Math.trunc(vn * s.ny / 1024); }
    }
  }

  function enCharge(e, c, k) { return k < e.ch[c]; }
  function enCulbute(e, c, k) { return k < e.cu[c]; }
  function etourdi(e, c, k) { return k < e.et[c]; }
  // Ni culbute ni étourdi : il court, attrape et charge.
  function debout(e, c, k) { return k >= e.cu[c] && k >= e.et[c]; }

  function vitesseMax(e, c) {
    // En carrière, le mineur 0 est le joueur : il court à la vitesse d'un vrai joueur, même tenu par un robot.
    if (e.niv && c === 0) return VMAX;
    var v = VMAX, f = forceDe(e, c);
    if (f) v = Math.trunc(v * FORCES[f].v / 100);
    return v;
  }

  function bouger(e, c, k) {
    if (!debout(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * 13 / 16); e.vy[c] = Math.trunc(e.vy[c] * 13 / 16); }
    else if (!enCharge(e, c, k)) {
      var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
      e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
      e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
      if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 6 && abs(e.vy[c]) < 6) { e.vx[c] = 0; e.vy[c] = 0; }
    }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  // Direction voulue (× 100) : celle du doigt, sinon celle où il regarde.
  function directionVoulue(e, c) {
    var dx = e.jx[c] || e.jy[c] ? e.jx[c] : e.dx[c], dy = e.jx[c] || e.jy[c] ? e.jy[c] : e.dy[c];
    if (!dx && !dy) dy = -100;
    return [dx, dy];
  }
  function lancerCharge(e, c, k) {
    var d = directionVoulue(e, c), l = TR.racineEntiere(d[0] * d[0] + d[1] * d[1]) || 1;
    e.vx[c] = Math.trunc(d[0] * CHARGE_VIT / l); e.vy[c] = Math.trunc(d[1] * CHARGE_VIT / l);
    e.dx[c] = Math.trunc(d[0] * 100 / l); e.dy[c] = Math.trunc(d[1] * 100 / l);
    e.ch[c] = k + CHARGE_DUREE; e.cr[c] = k + CHARGE_RECHARGE;
  }
  // Coup d'épaule : b culbute dans le sens de la charge de a (u : direction × 1024).
  function culbuter(e, b, ux, uy, k) {
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cr[b] = Math.max(e.cr[b], k + CULBUTE + APRES_CULBUTE);
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vy[b] = Math.trunc(uy * CULBUTE_VIT / 1024);
  }

  // a, en pleine charge, touche b (jamais un coéquipier : cibleTouchee ne le propose pas).
  function toucher(e, a, b, k) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vy[a] * e.vy[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), uy = Math.trunc(e.vy[a] * 1024 / l);
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vy[a] = Math.trunc(e.vy[a] / 4);
    if (enCharge(e, b, k) && e.rcible === a) {
      // Deux charges de face : les deux culbutent.
      culbuter(e, a, -ux, -uy, k); culbuter(e, b, ux, uy, k);
      e.nh[a]++; e.nh[b]++;
      evenement(e, EV_DOUBLE, a, b, 0);
      return;
    }
    culbuter(e, b, ux, uy, k);
    e.nh[a]++;
    evenement(e, EV_CHOC, a, b, 0);
  }

  // Le mineur adverse le plus proche que la charge de a touche à ce tick (−1 : aucun). Une charge n'a
  // jamais d'effet sur un coéquipier : elle le traverse.
  function cibleTouchee(e, a, k) {
    var cible = -1, mieux = (2 * PR + TOUCHE) * (2 * PR + TOUCHE);
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !e.ac[b] || enCulbute(e, b, k) || e.eq[b] === e.eq[a]) continue;
      var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }

  function chocs(e, k) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un mineur. L'ordre des camps tourne à chaque tick :
    // quand deux charges arrivent ensemble, aucun numéro de camp n'est avantagé.
    for (var i = 0; i < e.nc; i++) {
      a = (i + k) % e.nc;
      if (!e.ac[a] || !enCharge(e, a, k) || enCulbute(e, a, k)) continue;
      var cible = cibleTouchee(e, a, k);
      if (cible < 0) continue;
      e.rcible = enCharge(e, cible, k) ? cibleTouchee(e, cible, k) : -1;
      toucher(e, a, cible, k);
    }
    e.rcible = -1;
    // Puis on écarte ceux qui se chevauchent (bousculade molle, sans culbute). Une charge traverse un coéquipier.
    var R2 = 4 * PR * PR;
    for (a = 0; a < e.nc; a++) {
      if (!e.ac[a]) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!e.ac[b] || (e.eq[a] === e.eq[b] && (enCharge(e, a, k) || enCharge(e, b, k)))) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;
        var d = TR.racineEntiere(d2), nx, ny, rec;
        if (d < 1) { nx = 0; ny = 1024; rec = PR; }
        else { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); rec = (2 * PR - d + 1) >> 1; }
        e.px[a] -= Math.trunc(nx * rec / 1024); e.py[a] -= Math.trunc(ny * rec / 1024);
        e.px[b] += Math.trunc(nx * rec / 1024); e.py[b] += Math.trunc(ny * rec / 1024);
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (rv >= 0) continue;
        var J = Math.trunc(-rv / 2);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
        if (-rv > 120) evenement(e, EV_BOUSCULE, a, b, 0);
      }
    }
  }

  // --- Wagonnets -------------------------------------------------------------------------------------
  // Avancement de la manche, de 0 (début) à 100 (fin du chrono).
  function avancement(e, k) { return borne(Math.trunc((k - e.t0) * 100 / Math.max(1, e.dur)), 0, 100); }
  // Vitesse des wagonnets (unités par tick) et écart habituel entre deux départs (ticks), au tick k.
  function vitesseWagon(e, k) { return Math.trunc((V_DEBUT + Math.trunc((V_FIN - V_DEBUT) * avancement(e, k) / 100)) * e.vg / 100); }
  function ecartDeparts(e, k) { return Math.trunc((I_DEBUT + Math.trunc((I_FIN - I_DEBUT) * avancement(e, k) / 100)) * 100 / e.vg); }

  // Prochain objet du flot f : une roche piège (si elles sont en jeu), sinon un cristal petit, moyen ou gros.
  function tirerObjet(e, f, alea) {
    if (e.gf[f]) { var o = e.gf[f]; e.gf[f] = 0; return o; }
    if ((e.fl & F_PIEGE) && alea(100) < PART_PIEGE) return PIEGE;
    var r = alea(100);
    return r < PART_TAILLE[1] ? 1 : r < PART_TAILLE[1] + PART_TAILLE[2] ? 2 : 3;
  }
  // Départs. Deux flots indépendants, tirés de l'état. Un départ met un wagonnet sur chaque voie du flot, au même
  // moment, avec le même objet : c'est un « convoi » de l'état, cs (abscisse sur les voies, −1 : place libre), cf
  // (flot), co (objet), cm (voies où l'objet est encore là : bit v pour la voie v de la mine), cid (numéro). Chaque
  // galerie a une voie de chaque flot : chaque place voit passer exactement les mêmes objets aux mêmes moments.
  function departs(e, k, alea) {
    var g = geo(e), f, v, i;
    for (f = 0; f < 2; f++) {
      if (k < e.gt[f]) continue;
      var o = tirerObjet(e, f, alea), base = ecartDeparts(e, k);
      var ecart = Math.trunc(base * (80 + alea(41)) / 100);
      // Après un gros cristal, une roche piège le suit parfois de près.
      if (o === 3 && (e.fl & F_PIEGE) && alea(100) < APRES_GROS) { e.gf[f] = PIEGE; ecart = Math.trunc(base * ECART_PIEGE / 100); }
      e.gt[f] = k + Math.max(6, ecart);
      for (i = 0; i < CMAX && e.cs[i] >= 0; i++);
      if (i === CMAX) continue;
      var m = 0;
      for (v = 0; v < g.voies.length; v++) if (g.voies[v].gr === f) m |= 1 << v;
      e.cs[i] = 0; e.cf[i] = f; e.co[i] = o; e.cm[i] = m; e.cid[i] = ++e.nw;
      evenement(e, EV_DEPART, o, f, i);
    }
  }

  // Les wagonnets avancent ; chaque objet à portée de bras d'un mineur debout, sur un quai, est pris par le plus
  // proche (à égalité, l'ordre des camps tourne à chaque tick : aucun numéro avantagé).
  function wagons(e, k) {
    var g = geo(e), vt = vitesseWagon(e, k), B2 = BRAS * BRAS, i, c, v;
    var peut = [0, 0, 0, 0, 0, 0, 0, 0];
    for (c = 0; c < e.nc; c++) peut[c] = e.ac[c] && debout(e, c, k) && !surPont(g, e.px[c], e.py[c]) ? 1 : 0;
    for (i = 0; i < CMAX; i++) {
      if (e.cs[i] < 0) continue;
      e.cs[i] += vt;
      var s = e.cs[i];
      if (s >= g.voies[0].L) { e.cs[i] = -1; e.cm[i] = 0; e.co[i] = 0; continue; }
      if (!e.cm[i] || !prenable(g.voies[0], s)) continue;
      for (v = 0; v < g.voies.length; v++) {
        if (!(e.cm[i] & (1 << v))) continue;
        var p = pointVoie(g.voies[v], s), qui = -1, mieux = B2;
        for (var j = 0; j < e.nc; j++) {
          c = (j + k) % e.nc;
          if (!peut[c]) continue;
          var dx = e.px[c] - p[0], dy = e.py[c] - p[1], d2 = dx * dx + dy * dy;
          if (d2 < mieux) { mieux = d2; qui = c; }
        }
        if (qui >= 0) prendre(e, qui, i, v, k);
      }
    }
  }

  // Le mineur c prend l'objet du départ i sur la voie v.
  function prendre(e, c, i, v, k) {
    var o = e.co[i];
    e.cm[i] &= ~(1 << v);
    if (o === PIEGE) {
      var perte = Math.min(PIEGE_PERTE, e.pm[c]);
      e.pm[c] -= perte; e.sc[c] -= perte; e.ms[e.eq[c]] -= perte; if (perte) e.mt[e.eq[c]] = k;
      e.np[c]++;
      e.et[c] = k + PIEGE_ETOURDI; e.ch[c] = k; e.cr[c] = Math.max(e.cr[c], k + PIEGE_ETOURDI);
      e.vx[c] = Math.trunc(e.vx[c] / 3); e.vy[c] = Math.trunc(e.vy[c] / 3);
      evenement(e, EV_PIEGE, c, perte, v * 16 + i);
      return;
    }
    var p = VALEUR[o];
    e.pm[c] += p; e.sc[c] += p; e.ms[e.eq[c]] += p; e.mt[e.eq[c]] = k;
    e.nk[c]++;
    if (o === 3) e.ng[c]++;
    evenement(e, EV_PRIS, c, o, v * 16 + i);
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cu[c] = 0; e.et[c] = 0; e.pm[c] = 0;
      e.rk[c] = 0; e.rc[c] = -1; e.rq[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Regarde vers le centre.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
      e.rwx[c] = p[0]; e.rwy[c] = p[1]; e.rex[c] = p[0]; e.rey[c] = p[1];
    }
    for (var t = 0; t < CAMPS; t++) { e.ms[t] = 0; e.mt[t] = 0; }
    for (var i = 0; i < CMAX; i++) { e.cs[i] = -1; e.cf[i] = 0; e.co[i] = 0; e.cm[i] = 0; e.cid[i] = 0; }
    e.gt[0] = 1e9; e.gt[1] = 1e9; e.gf[0] = 0; e.gf[1] = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    // Le second flot part une demi-attente après le premier.
    e.ph = 1; e.t0 = k; e.tE = k + e.dur; e.gt[0] = k; e.gt[1] = k + (ecartDeparts(e, k) >> 1);
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : RANG_POINTS trophées par équipe devancée. Une équipe en devance une autre si elle a marqué
  // plus de points ; à égalité de points, si elle est arrivée la première à ce total (e.mt : tick du dernier
  // changement de ses points) ; tout pareil : le même rang.
  function avantManche(e, t, u) { return e.rb[t] > e.rb[u] || (e.rb[t] === e.rb[u] && e.mt[t] < e.mt[u]); }
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? e.ms[t] : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && avantManche(e, t, u)) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Places de départ. Chaque galerie accueille deux mineurs (places 2g et 2g + 1) : autant que possible, deux
  // adversaires. Deux équipes : l'une du côté miroir de chaque galerie, l'autre de l'autre côté. Équipes de deux
  // (plus de deux équipes) : l'équipe t a une place dans la galerie t et une dans la galerie précédente.
  function placer(e) {
    var ordre = [], c, i, ng = e.n >> 1, taille = [0, 0, 0, 0, 0, 0, 0, 0];
    for (c = 0; c < e.n; c++) { ordre.push(c); taille[e.eq[c]]++; }
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    var deux = e.nt > 2 && e.nt * 2 === e.n;
    for (c = 0; c < e.nt; c++) if (taille[c] !== (deux ? 2 : e.n / e.nt)) deux = false;
    if (e.nt === 2 && taille[0] === ng && taille[1] === ng) {
      for (i = 0; i < e.n; i++) { c = ordre[i]; e.sd[c] = e.eq[c] === 0 ? 2 * i : 2 * (i - ng) + 1; }
    } else if (deux) {
      for (i = 0; i < e.n; i++) { c = ordre[i]; var t = e.eq[c]; e.sd[c] = i & 1 ? 2 * ((t + ng - 1) % ng) : 2 * t + 1; }
    } else for (i = 0; i < e.n; i++) e.sd[ordre[i]] = i;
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
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; }, zw = function (v) { var l = []; for (var x = 0; x < CMAX; x++) l.push(v); return l; };
    var np8 = n <= 2 ? 2 : n <= 4 ? 4 : 8;
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, HS: demiCote(n),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_TOUT, vg: niv ? L.vg : 100,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, rcible: -1,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      ch: z8(0), cr: z8(0), cu: z8(0), et: z8(0),
      sc: z8(0), pm: z8(0), ms: z8(0), mt: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      nk: z8(0), ng: z8(0), np: z8(0), nb: z8(0), nh: z8(0),
      rk: z8(0), rc: z8(-1), rq: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0),
      cs: zw(-1), cf: zw(0), co: zw(0), cm: zw(0), cid: zw(0), nw: 0, gt: [0, 0], gf: [0, 0],
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Mines des manches : la carrière impose la sienne ; en ligne, trois mines différentes.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le mineur 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des mineurs : au hasard ; celle du joueur d'après config.st.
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

  function charger(e, c, k) {
    if (e.ph !== 1 || !(e.fl & F_CHARGE) || k < e.cr[c] || !debout(e, c, k) || enCharge(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && !enCharge(e, camp, k) && debout(e, camp, k)) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) charger(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      departs(e, k, alea);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) bouger(e, c, k);
      chocs(e, k);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) coller(e, c);
      wagons(e, k);
      for (c = 0; c < e.nc; c++) if (e.ac[c] && ((e.cu[c] === k && k >= e.et[c]) || (e.et[c] === k && k >= e.cu[c]))) evenement(e, EV_DEBOUT, c, 0, 0);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Somme d'un compteur des mineurs de l'équipe t (toutes manches).
  function somme(e, l, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += l[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis points de toutes les manches, puis gros cristaux, puis le
  // moins de roches pièges touchées) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = somme(e, e.ng, t), b = somme(e, e.ng, u);
    if (a !== b) return a > b ? 1 : -1;
    a = somme(e, e.np, t); b = somme(e, e.np, u);
    return a === b ? 0 : a < b ? 1 : -1;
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
