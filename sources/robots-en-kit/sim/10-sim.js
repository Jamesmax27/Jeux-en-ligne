  /* Robots en Kit — simulation, partie 2 : la partie.
     Repère : centre de l'atelier en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre ; l'atelier
     est un carré de demi-côté HS bordé de murs. Pendant pas() et ordre(), le tick en cours de calcul vaut
     e.k + 1 (le moteur pose e.k après le pas). */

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

  // --- L'atelier -----------------------------------------------------------------------------------
  // Demi-côté de l'atelier : le même pour 2, 4 ou 8 mécaniciens (chacun trouve les pièces à la même distance).
  var HS = 8375;                     // 67 cases de 250 : la grille des robots est symétrique elle aussi
  function demiCote() { return HS; }
  var OBJETS = ['bac', 'etabli', 'statue', 'caisse', 'pilier', 'chariot', 'machine', 'fut', 'presse', 'tapis', 'cuve', 'armoire'];
  // Les huit symétries du carré : (x, y) → image ; les quatre qui échangent x et y échangent aussi les demi-côtés.
  var SYM = [[1, 0, 0, 1], [0, 1, 1, 0], [0, -1, 1, 0], [-1, 0, 0, 1], [-1, 0, 0, -1], [0, -1, -1, 0], [0, 1, -1, 0], [1, 0, 0, -1]];
  function image(s, x, y) { var m = SYM[s]; return [m[0] * x + m[1] * y, m[2] * x + m[3] * y]; }
  function echange(s) { return SYM[s][0] === 0; }
  // Places des établis (0 à 7) : sur les murs, chacune image de la place 0 par une symétrie.
  var ETABLI_X = HS - ETABLI_MUR, ETABLI_Y = Math.trunc(ETABLI_X * 424 / 1024);   // tangente de 22,5° × 1024
  // Côté de la caméra de chaque place (direction de la table du moteur) : le mur de son établi.
  var COTE_PLACE = [0, 16, 16, 32, 32, 48, 48, 0];
  // Places des équipes : à 2, les deux établis d'un même coin (images l'un de l'autre par la diagonale) ; à 4,
  // ceux de deux coins opposés ; à 8, toutes. Deux voisins de coin se disputent les bacs de la diagonale entre
  // eux : ils se croisent, et la bousculade a lieu (en face, ils ne se croisaient presque jamais).
  function placesDe(nt) { return nt <= 2 ? [0, 1] : nt <= 4 ? [0, 1, 4, 5] : [0, 1, 2, 3, 4, 5, 6, 7]; }
  function taille(e, t) { var m = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) m++; return m; }

  // L'atelier d'une partie : obstacles, bacs, établis. Il ne dépend que de l'atelier choisi et des équipes : bâti
  // une fois, il est gardé hors de l'état sous sa signature (comme une table ; deux parties différentes dans la
  // même mémoire du serveur ne se mélangent pas).
  //   ob : [sorte, x, y, a, b, objet] (sorte 0 : boîte de demi-côtés a et b ; 1 : cylindre de rayon a)
  //   kb : bacs [x, y, a, b, sorte de pièce] ;  bt : établis des équipes [x, y, a, b, nx, ny, place]
  //   de : décor [x, y, a, b, objet, rond] (dessin) ;  pl : places des équipes ; vides : places sans établi
  var ATELIERS = {};
  function signature(e) { var s = e.ca + ':' + e.nt; for (var t = 0; t < e.nt; t++) s += ',' + e.tp[t] + '/' + taille(e, t); return s; }
  // Dernier atelier rendu, pour le même état et le même atelier (les équipes ne changent pas pendant une partie) :
  // évite de recalculer la signature à chaque appel.
  var MEMO_E = null, MEMO_CA = -1, MEMO_A = null;
  function carte(e) {
    if (e === MEMO_E && e.ca === MEMO_CA) return MEMO_A;
    var A = carteSig(e);
    MEMO_E = e; MEMO_CA = e.ca; MEMO_A = A;
    return A;
  }
  function carteSig(e) {
    var cle = signature(e), A = ATELIERS[cle];
    if (A) return A;
    A = { cle: cle, ob: [], kb: [], bt: [], de: [], vides: [] };
    var i, s, t, def = FORMES[e.ca], vus = {};
    // Établis des équipes (contre les murs).
    for (t = 0; t < e.nt; t++) {
      var p = e.tp[t], L = ETABLI_LONG + ETABLI_PAR * (Math.max(1, taille(e, t)) - 1);
      var c0 = image(p, ETABLI_X, ETABLI_Y), n0 = image(p, -1, 0), a = ETABLI_PROF, b = L;
      if (echange(p)) { a = L; b = ETABLI_PROF; }
      A.bt.push(c0[0], c0[1], a, b, n0[0], n0[1], p);
      A.ob.push(0, c0[0], c0[1], a, b, 1);
    }
    for (p = 0; p < 8; p++) { var pris = false; for (t = 0; t < e.nt; t++) if (e.tp[t] === p) pris = true; if (!pris) A.vides.push(p); }
    // Éléments de la carte, recopiés par les huit symétries (sans doublon). Une étagère ('r') est un seul
    // obstacle, partagé en bacs égaux le long de son grand côté (une sorte de pièce par bac).
    A.rk = [];
    for (i = 0; i < def.length; i++) {
      var f = def[i];
      for (s = 0; s < 8; s++) {
        var q = image(s, f[1], f[2]), ga = f[3], gb = f[0] === 'c' ? f[3] : f[4];
        if (f[0] !== 'c' && echange(s)) { ga = f[4]; gb = f[3]; }
        var cle2 = f[0] + q[0] + ',' + q[1] + ',' + ga + ',' + gb;
        if (vus[cle2]) continue;
        vus[cle2] = 1;
        if (f[0] === 'r') {
          var nb = f.length - 5, long = f[3] >= f[4], h = Math.trunc((long ? f[3] : f[4]) / nb);
          A.ob.push(0, q[0], q[1], ga, gb, 0);
          A.rk.push(q[0], q[1], ga, gb, nb);
          for (var j = 0; j < nb; j++) {
            var u = -(long ? f[3] : f[4]) + (2 * j + 1) * h, cb = image(s, long ? f[1] + u : f[1], long ? f[2] : f[2] + u);
            var ha = long ? h : f[3], hb = long ? f[4] : h;
            if (echange(s)) { var x0 = ha; ha = hb; hb = x0; }
            A.kb.push(cb[0], cb[1], ha, hb, f[5 + j]);
          }
        } else if (f[0] === 'b') { A.ob.push(0, q[0], q[1], ga, gb, OBJETS.indexOf(f[5])); A.de.push(q[0], q[1], ga, gb, OBJETS.indexOf(f[5]), 0); }
        else { A.ob.push(1, q[0], q[1], ga, 0, OBJETS.indexOf(f[4])); A.de.push(q[0], q[1], ga, ga, OBJETS.indexOf(f[4]), 1); }
      }
    }
    return (ATELIERS[cle] = A);
  }

  // Le cercle (x, y, r) est-il dans l'atelier, sans toucher d'obstacle ?
  function libre(e, x, y, r) {
    var H = HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(e, x, y, r);
  }
  // Le cercle (x, y, r) ne touche-t-il aucun obstacle (les murs ne sont pas comptés) ?
  function sansObstacle(e, x, y, r) {
    var ob = carte(e).ob;
    for (var i = 0; i < ob.length; i += 6) {
      var dx, dy, rr;
      if (ob[i] === 0) { dx = x - borne(x, ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); dy = y - borne(y, ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); rr = r; }
      else { dx = x - ob[i + 1]; dy = y - ob[i + 2]; rr = r + ob[i + 3]; }
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }
  // Carré de la distance du point (x, y) à la boîte de centre (bx, by) et de demi-côtés a, b.
  function distBoite2(x, y, bx, by, a, b) {
    var dx = x - borne(x, bx - a, bx + a), dy = y - borne(y, by - b, by + b);
    return dx * dx + dy * dy;
  }

  // Départ du mécanicien c : devant l'établi de son équipe, côte à côte avec ses coéquipiers.
  function caseDepart(e, c) {
    var t = e.eq[c], p = e.tp[t], m = Math.max(1, taille(e, t)), j = e.sd[c];
    var x = ETABLI_X - ETABLI_PROF - PR - DEPART_RECUL, y = ETABLI_Y + (2 * j - (m - 1)) * 450;
    return image(p, x, y);
  }

  // --- Corps : déplacement, obstacles, charge et culbute ------------------------------------------
  // (Section commune aux jeux de fête où l'on court sur un sol plat : elle ne lit que px, py, vx, vy, jx, jy,
  // dx, dy, ch, cr, cu, ac, les obstacles et HS, et appelle vitesseMax(e, c).)

  // Pousse le cercle (x, y, r) hors des obstacles et dans l'atelier. Résultat dans SORTIE : x, y, et la
  // normale du dernier contact (× 1024 ; 0, 0 sans contact).
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(e, x, y, r) {
    var ob = carte(e).ob, nx = 0, ny = 0, H = HS - r;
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
  // Un mécanicien contre les obstacles et les murs : il glisse le long, sans rebondir.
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

  function bouger(e, c, k) {
    if (enCulbute(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * 13 / 16); e.vy[c] = Math.trunc(e.vy[c] * 13 / 16); }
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
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cr[b] = k + CULBUTE + ETOURDI;
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vy[b] = Math.trunc(uy * CULBUTE_VIT / 1024);
  }
  // --- Fin des corps ---

  // --- Commandes -----------------------------------------------------------------------------------
  // La commande numéro i d'une manche est un mélange des dix sortes, le même pour toutes les équipes (graine
  // de manche e.gs) : une équipe prend ses m premières pièces (m : 3, puis une de plus à chaque commande
  // réussie, 6 au plus). Chacun avance à son rythme dans cette même suite. Hachage entier : même résultat partout.
  function melange(gs, i) {
    var l = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], h = (gs ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0;
    for (var j = SORTES - 1; j > 0; j--) {
      h = Math.imul(h ^ (h >>> 16), 0x45D9F3B) >>> 0;
      h = Math.imul(h ^ (h >>> 16), 0x45D9F3B) >>> 0;
      h = (h ^ (h >>> 16)) >>> 0;
      var r = h % (j + 1), x = l[j]; l[j] = l[r]; l[r] = x;
    }
    return l;
  }
  function nouvelleCommande(e, t, k) {
    var m = Math.min(TAILLE_MAX, TAILLE_MIN + e.cs[t]), l = melange(e.gs, e.ci[t]);
    for (var i = 0; i < TAILLE_MAX; i++) e.cc[t * TAILLE_MAX + i] = i < m ? l[i] : -1;
    e.cn[t] = m; e.cb[t] = 0; e.bn[t] = 0; e.cv[t] = k;
    evenement(e, EV_COMMANDE, t, e.ci[t], m);
  }
  // La sorte s est-elle dans la commande de l'équipe t ?
  function demandee(e, t, s) { for (var i = 0; i < e.cn[t]; i++) if (e.cc[t * TAILLE_MAX + i] === s) return true; return false; }
  // Clé de la commande en cours (les robots savent ainsi qu'elle a changé).
  function cleCommande(e, t) { return e.man * 1000 + e.ci[t] + 1; }
  // La commande de l'équipe t est-elle encore montrée ?
  function montree(e, t, k) { return e.ph === 1 && k >= e.cv[t] && k < e.cv[t] + AFFICHE; }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c, t, i, alea = TR.aleaDe(e);
    e.ca = e.mc[e.man];
    e.gs = alea(1 << 30);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cu[c] = 0;
      e.pk[c] = -1; e.gk[c] = 0; e.gq[c] = 0;
      e.rk[c] = 0; e.rc[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0;
      e.rm[c] = 0; e.ri[c] = 0; e.rt[c] = -1; e.rg[c] = 0; e.rd[c] = 0; e.rbx[c] = 0; e.rby[c] = 0; e.rbk[c] = 0; e.rf[c] = 0; e.rq[c] = -1; e.rfin[c] = 0; e.rh[c] = 0; e.rn[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, c);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Il regarde vers le milieu de l'atelier, dos à son établi.
      var n = image(e.tp[e.eq[c]], -100, 0);
      e.dx[c] = n[0]; e.dy[c] = n[1];
    }
    for (t = 0; t < CAMPS; t++) { e.ms[t] = 0; e.mp[t] = 0; e.ls[t] = 0; e.ci[t] = 0; e.cn[t] = 0; e.cb[t] = 0; e.bn[t] = 0; e.cs[t] = 0; e.cv[t] = -1000; }
    for (i = 0; i < TAILLE_MAX * CAMPS; i++) e.cc[i] = -1;
    for (i = 0; i < NSOL; i++) { e.sk[i] = -1; e.sx[i] = 0; e.sy[i] = 0; e.svx[i] = 0; e.svy[i] = 0; e.sa[i] = 0; e.sf[i] = 0; }
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    evenement(e, EV_MANCHE, e.man, 0, 0);
    for (var t = 0; t < e.nt; t++) if (equipePresente(e, t)) nouvelleCommande(e, t, k);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Classement d'une manche : t passe-t-il devant u ? (points, puis pièces justes posées, puis le premier à
  // avoir marqué ses derniers points) : 1, 0 (égalité) ou −1.
  function devantManche(e, t, u) {
    if (e.ms[t] !== e.ms[u]) return e.ms[t] > e.ms[u] ? 1 : -1;
    if (e.mp[t] !== e.mp[u]) return e.mp[t] > e.mp[u] ? 1 : -1;
    if (e.ms[t] && e.ls[t] !== e.ls[u]) return e.ls[t] < e.ls[u] ? 1 : -1;
    return 0;
  }
  // Fin d'une manche : RANG_POINTS trophées par équipe devancée (à égalité parfaite, le même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? e.ms[t] : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && devantManche(e, t, u) > 0) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t]; e.tp2[t] += e.mp[t];
      if (e.ms[t]) e.tl[t] += e.ls[t] - e.t0;
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // --- Mécaniciens ---------------------------------------------------------------------------------
  // Le joueur court toujours à pleine vitesse ; un robot selon sa force (dans la carrière, le robot qui joue
  // à la place du joueur pour les mesures court aussi à pleine vitesse).
  function vitesseMax(e, c) {
    var v = VMAX, f = forceDe(e, c);
    if (f && !(e.niv && c === 0)) v = Math.trunc(v * FORCES[f].v / 100);
    return v;
  }

  // --- Pièces au sol ---------------------------------------------------------------------------------
  // Une place libre de la réserve ; s'il n'y en a plus, la pièce qui disparaîtra la première cède la sienne.
  function placeAuSol(e, k) {
    var i, vieille = 0;
    for (i = 0; i < NSOL; i++) if (e.sk[i] < 0) return i;
    for (i = 1; i < NSOL; i++) if (e.sf[i] < e.sf[vieille]) vieille = i;
    evenement(e, EV_DISPARU, vieille, e.sk[vieille], 0);
    return vieille;
  }
  function poserAuSol(e, s, x, y, vx, vy, k, attente) {
    var i = placeAuSol(e, k), p = sortir(e, x, y, SR);
    e.sk[i] = s; e.sx[i] = p.x; e.sy[i] = p.y; e.svx[i] = vx; e.svy[i] = vy; e.sa[i] = k + attente; e.sf[i] = k + SOL_DUREE;
    return i;
  }
  // Les pièces lâchées roulent, rebondissent sur les obstacles, s'arrêtent, puis disparaissent au bout de SOL_DUREE.
  function piecesAuSol(e, k) {
    for (var i = 0; i < NSOL; i++) {
      if (e.sk[i] < 0) continue;
      if (k >= e.sf[i]) { evenement(e, EV_DISPARU, i, e.sk[i], 0); e.sk[i] = -1; continue; }
      if (!e.svx[i] && !e.svy[i]) continue;
      e.sx[i] += e.svx[i]; e.sy[i] += e.svy[i];
      e.svx[i] = Math.trunc(e.svx[i] * ROULE_FREIN / 16); e.svy[i] = Math.trunc(e.svy[i] * ROULE_FREIN / 16);
      if (abs(e.svx[i]) < 8 && abs(e.svy[i]) < 8) { e.svx[i] = 0; e.svy[i] = 0; }
      var s = sortir(e, e.sx[i], e.sy[i], SR);
      e.sx[i] = s.x; e.sy[i] = s.y;
      if (s.nx || s.ny) {
        var vn = Math.trunc((e.svx[i] * s.nx + e.svy[i] * s.ny) / 1024);
        if (vn < 0) { e.svx[i] -= Math.trunc(vn * s.nx * 17 / 10240); e.svy[i] -= Math.trunc(vn * s.ny * 17 / 10240); }
      }
    }
  }

  // --- Ce que ferait le geste « Prendre / Poser » -----------------------------------------------------
  // Le mécanicien c est-il à portée de l'établi de son équipe ?
  function presEtabli(e, c) {
    var b = carte(e).bt, i = e.eq[c] * 7;
    return distBoite2(e.px[c], e.py[c], b[i], b[i + 1], b[i + 2], b[i + 3]) <= (PR + PORTEE) * (PR + PORTEE);
  }
  // Le bac le plus proche à portée de c (−1 : aucun) : bord du bac le plus près, puis son centre.
  function bacAPortee(e, c) { return bacPres(e, e.px[c], e.py[c]); }
  // Le bac le plus proche à portée d'un mécanicien en (x, y) (−1 : aucun).
  function bacPres(e, x, y) {
    var kb = carte(e).kb, qui = -1, mieux = 0, mieux2 = 0, lim = (PR + PORTEE) * (PR + PORTEE);
    for (var i = 0; i < kb.length; i += 5) {
      var d2 = distBoite2(x, y, kb[i], kb[i + 1], kb[i + 2], kb[i + 3]);
      if (d2 > lim) continue;
      var cx = x - kb[i], cy = y - kb[i + 1], c2 = cx * cx + cy * cy;
      if (qui < 0 || d2 < mieux || (d2 === mieux && c2 < mieux2)) { qui = i / 5; mieux = d2; mieux2 = c2; }
    }
    return qui;
  }
  // La pièce au sol la plus proche que c peut ramasser (−1 : aucune).
  function pieceAPortee(e, c, k) {
    var qui = -1, mieux = (PR + SR + PORTEE) * (PR + SR + PORTEE);
    for (var i = 0; i < NSOL; i++) {
      if (e.sk[i] < 0 || k < e.sa[i]) continue;
      var dx = e.sx[i] - e.px[c], dy = e.sy[i] - e.py[c], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; qui = i; }
    }
    return qui;
  }
  // Ce que ferait le geste de c : [quoi, indice] avec quoi = 1 poser à l'établi, 2 reposer ou échanger au bac
  // (indice du bac), 3 lâcher au sol, 4 ramasser au sol (indice de la pièce), 5 prendre au bac, 0 rien.
  function geste(e, c, k) {
    if (e.pk[c] >= 0) {
      if (presEtabli(e, c)) return [1, e.eq[c]];
      var b = bacAPortee(e, c);
      return b >= 0 ? [2, b] : [3, -1];
    }
    var s = pieceAPortee(e, c, k), b2 = bacAPortee(e, c);
    if (s >= 0 && b2 >= 0) {
      // Le plus proche des deux : la pièce au sol par son bord, le bac par son bord.
      var kb = carte(e).kb, j = b2 * 5, ds = TR.racineEntiere((e.sx[s] - e.px[c]) * (e.sx[s] - e.px[c]) + (e.sy[s] - e.py[c]) * (e.sy[s] - e.py[c])) - SR;
      var db = TR.racineEntiere(distBoite2(e.px[c], e.py[c], kb[j], kb[j + 1], kb[j + 2], kb[j + 3]));
      return ds < db ? [4, s] : [5, b2];
    }
    return s >= 0 ? [4, s] : b2 >= 0 ? [5, b2] : [0, -1];
  }

  // Une pièce juste ou fausse arrive sur l'établi de l'équipe t (posée par c).
  function poserEtabli(e, c, k) {
    var t = e.eq[c], s = e.pk[c];
    if ((e.cb[t] >> s) & 1) { evenement(e, EV_REFUS, c, s, 0); return; }        // déjà sur l'établi : elle reste dans ses mains
    e.pk[c] = -1;
    if (!demandee(e, t, s)) {
      // Mauvaise pièce : la commande est ratée, l'établi se vide, la suivante arrive.
      e.nmv[c]++; e.nko[t]++;
      evenement(e, EV_RATE, t, s, c);
      e.ci[t]++; nouvelleCommande(e, t, k);
      return;
    }
    e.cb[t] |= 1 << s; e.bn[t]++; e.mp[t]++; e.np[c]++;
    evenement(e, EV_POSE, c, s, t);
    if (e.bn[t] >= e.cn[t]) {
      // Commande complète : autant de points que de pièces, une pièce de plus à la suivante.
      e.ms[t] += e.cn[t]; e.ls[t] = k; e.cs[t]++; e.nok[t]++; e.nfi[c]++;
      evenement(e, EV_REUSSI, t, e.cn[t], c);
      e.ci[t]++; nouvelleCommande(e, t, k);
    }
  }
  // Devant soi, à un pas : là où tombe une pièce lâchée.
  function devantSoi(e, c) {
    var l = TR.racineEntiere(e.dx[c] * e.dx[c] + e.dy[c] * e.dy[c]) || 1;
    return [e.px[c] + Math.trunc(e.dx[c] * (PR + SR) / l), e.py[c] + Math.trunc(e.dy[c] * (PR + SR) / l)];
  }
  function fairGeste(e, c, k) {
    var g = geste(e, c, k), kb = carte(e).kb, s;
    if (g[0] === 1) poserEtabli(e, c, k);
    else if (g[0] === 2) {
      s = kb[g[1] * 5 + 4];
      if (s === e.pk[c]) { evenement(e, EV_REPOSE, c, s, g[1]); e.pk[c] = -1; }
      else { e.pk[c] = s; evenement(e, EV_PREND, c, s, 2); }
    } else if (g[0] === 3) {
      var d = devantSoi(e, c), i = poserAuSol(e, e.pk[c], d[0], d[1], 0, 0, k, 0);
      evenement(e, EV_LACHE, c, e.pk[c], i);
      e.pk[c] = -1;
    } else if (g[0] === 4) {
      s = e.sk[g[1]]; e.sk[g[1]] = -1; e.pk[c] = s;
      evenement(e, EV_PREND, c, s, 1);
    } else if (g[0] === 5) {
      s = kb[g[1] * 5 + 4]; e.pk[c] = s;
      evenement(e, EV_PREND, c, s, 0);
    }
  }
  // Les gestes demandés à ce tick, dans un ordre qui tourne (aucun numéro avantagé pour une pièce disputée).
  function gestes(e, k) {
    for (var i = 0; i < e.nc; i++) {
      var c = (i + k) % e.nc;
      if (!e.gq[c]) continue;
      e.gq[c] = 0;
      if (!e.ac[c] || enCulbute(e, c, k) || enCharge(e, c, k) || k < e.gk[c]) continue;
      e.gk[c] = k + GESTE;
      fairGeste(e, c, k);
    }
  }

  // --- Coups d'épaule ------------------------------------------------------------------------------
  // a, en pleine charge, touche l'adversaire b : b culbute et lâche la pièce qu'il porte.
  function toucher(e, a, b, k, alea) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vy[a] * e.vy[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), uy = Math.trunc(e.vy[a] * 1024 / l);
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vy[a] = Math.trunc(e.vy[a] / 4);
    if (enCharge(e, b, k) && e.rcible === a) {
      // Deux charges de face : les deux culbutent.
      culbuter(e, a, -ux, -uy, k); culbuter(e, b, ux, uy, k);
      e.nh[a]++; e.nh[b]++;
      evenement(e, EV_DOUBLE, a, b, 0);
      return;
    }
    var s = e.pk[b];
    culbuter(e, b, ux, uy, k);
    e.nh[a]++;
    if (s >= 0) {
      // La pièce lui échappe et roule dans le sens de la charge, un peu déviée.
      var dev = alea(41) - 20, dx = ux - Math.trunc(uy * dev / 100), dy = uy + Math.trunc(ux * dev / 100), m = TR.racineEntiere(dx * dx + dy * dy) || 1;
      e.pk[b] = -1;
      poserAuSol(e, s, e.px[b], e.py[b], Math.trunc(dx * ROULE_VIT / m), Math.trunc(dy * ROULE_VIT / m), k, PRISE_ATTENTE);
      e.nf[a]++; e.nl[b]++;
    }
    evenement(e, EV_CHOC, a, b, s + 1);
  }

  // L'adversaire debout le plus proche que la charge de a touche à ce tick (−1 : aucun). Un coéquipier
  // n'arrête jamais une charge et ne la sent pas.
  function cibleTouchee(e, a, k) {
    var cible = -1, mieux = (2 * PR + TOUCHE) * (2 * PR + TOUCHE);
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !e.ac[b] || enCulbute(e, b, k) || e.eq[b] === e.eq[a]) continue;
      var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }

  function chocs(e, k, alea) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un mécanicien. L'ordre des camps tourne à chaque tick.
    for (var i = 0; i < e.nc; i++) {
      a = (i + k) % e.nc;
      if (!e.ac[a] || !enCharge(e, a, k) || enCulbute(e, a, k)) continue;
      var cible = cibleTouchee(e, a, k);
      if (cible < 0) continue;
      e.rcible = enCharge(e, cible, k) ? cibleTouchee(e, cible, k) : -1;
      toucher(e, a, cible, k, alea);
    }
    e.rcible = -1;
    // Puis on écarte ceux qui se chevauchent (bousculade molle, sans culbute).
    var R2 = 4 * PR * PR;
    for (a = 0; a < e.nc; a++) {
      if (!e.ac[a]) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!e.ac[b]) continue;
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

  // Places de départ : coéquipiers côte à côte (rang de chacun dans son équipe).
  function placer(e) {
    var c, t;
    for (t = 0; t < CAMPS; t++) e.tp[t] = 0;
    var pl = placesDe(e.nt);
    for (t = 0; t < e.nt; t++) e.tp[t] = pl[t];
    for (c = 0; c < e.n; c++) {
      var j = 0;
      for (var d = 0; d < c; d++) if (e.eq[d] === e.eq[c]) j++;
      e.sd[c] = j;
    }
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
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; }, zs = function (v) { var l = []; for (var x = 0; x < NSOL; x++) l.push(v); return l; };
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, HS: HS,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(0), tp: z8(0),
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0, gs: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, rcible: -1,
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      ch: z8(0), cr: z8(0), cu: z8(0), pk: z8(-1), gk: z8(0), gq: z8(0),
      // Équipes : commande (numéro, taille, sortes, tick où elle est montrée, pièces posées), points.
      ci: z8(0), cn: z8(0), cc: [], cv: z8(-1000), cb: z8(0), bn: z8(0), cs: z8(0),
      ms: z8(0), mp: z8(0), ls: z8(0), pt: z8(0), tt: z8(0), tp2: z8(0), tl: z8(0), rp: z8(0), rb: z8(0), nok: z8(0), nko: z8(0),
      // Pièces au sol.
      sk: zs(-1), sx: zs(0), sy: zs(0), svx: zs(0), svy: zs(0), sa: zs(0), sf: zs(0),
      // Compteurs de chacun : pièces justes posées, mauvaises pièces, commandes terminées, charges, coups,
      // pièces fait tomber, pièces perdues.
      np: z8(0), nmv: z8(0), nfi: z8(0), nb: z8(0), nh: z8(0), nf: z8(0), nl: z8(0),
      // Mémoire des robots.
      rk: z8(0), rc: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0), rm: z8(0), ri: z8(0), rt: z8(-1), rg: z8(0),
      rd: z8(0), rbx: z8(0), rby: z8(0), rbk: z8(0), rf: z8(0), rq: z8(-1), rfin: z8(0), rh: z8(0), rn: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Ateliers des manches : la carrière impose le sien ; en ligne, trois ateliers différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le mécanicien 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des mécaniciens : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2 || o[0] === 3) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  // Charge : seulement les mains vides (on ne bouscule pas avec une pièce dans les bras).
  function charger(e, c, k) {
    if (e.ph !== 1 || e.pk[c] >= 0 || k < e.cr[c] || enCulbute(e, c, k) || enCharge(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && !enCharge(e, camp, k) && !enCulbute(e, camp, k)) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) charger(e, camp, k);
    else if (o[0] === 3) { if (e.ph === 1) e.gq[camp] = 1; }
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      for (c = 0; c < e.nc; c++) if (e.ac[c]) bouger(e, c, k);
      chocs(e, k, alea);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) coller(e, c);
      piecesAuSol(e, k);
      gestes(e, k);
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.cu[c] === k) evenement(e, EV_DEBOUT, c, 0, 0);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // L'équipe t passe-t-elle devant u au bout de la partie ? (trophées, puis points de toutes les manches, puis
  // pièces justes posées, puis le temps mis à marquer ses derniers points de chaque manche) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    if (e.tp2[t] !== e.tp2[u]) return e.tp2[t] > e.tp2[u] ? 1 : -1;
    if (e.tt[t] && e.tl[t] !== e.tl[u]) return e.tl[t] < e.tl[u] ? 1 : -1;
    return 0;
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
