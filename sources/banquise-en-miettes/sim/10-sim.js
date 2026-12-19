  /* Banquise en Miettes — simulation, partie 2 : la partie.
     Repère : centre de la banquise en (0, 0), x vers la droite, y vers le bas ; le glaçon (gx, gy) a son
     centre en ((gx − m) × TS, (gy − m) × TS), m = (NG − 1) / 2. Pendant pas() et ordre(), le tick en cours
     de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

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

  // --- La banquise ---------------------------------------------------------------------------------
  // Taille de la grille selon le nombre de pingouins : 9, 11 ou 13 glaçons de côté.
  function tailleGrille(n) { return n <= 2 ? 9 : n <= 4 ? 11 : 13; }

  // Forme d'une banquise : le glaçon (dx, dy) (écart au centre, en glaçons) en fait-il partie ?
  // Toutes les formes sont les mêmes après un quart de tour : chaque pingouin a la même banquise devant lui.
  function dansForme(ca, R, dx, dy) {
    var ax = abs(dx), ay = abs(dy), d2 = dx * dx + dy * dy, h;
    if (ax > R || ay > R) return false;
    if (ca === 0) return d2 <= R * R + R;                                    // ronde
    if (ca === 1) return !(ax === R && ay === R);                            // carrée aux coins coupés
    if (ca === 2) { h = R >> 1; return ax <= h || ay <= h; }                 // croix
    if (ca === 3) { h = R >= 6 ? 4 : 2; return d2 <= R * R + R && d2 > h; }   // anneau (trou au milieu)
    if (ca === 4) return d2 <= R * R + R && ax !== 2 && ay !== 2;            // archipel : îles séparées d'un glaçon d'eau
    if (ca === 5) return ax + ay <= R;                                       // losange
    if (ca === 6) {                                                          // étoile
      h = R >> 1;
      if (d2 <= h * h + 1) return true;
      if (ax <= 1 || ay <= 1) return true;
      return abs(ax - ay) <= 1 && ax + ay <= 2 * R - 2;
    }
    // fleur : quatre pétales autour du centre
    h = R >> 1;
    var r2 = h * h + 1;
    return d2 <= 2 || (dx - h) * (dx - h) + dy * dy <= r2 || (dx + h) * (dx + h) + dy * dy <= r2 ||
      dx * dx + (dy - h) * (dy - h) <= r2 || dx * dx + (dy + h) * (dy + h) <= r2;
  }

  function batirBanquise(e) {
    var NG = e.NG, m = (NG - 1) >> 1, i, gx, gy;
    e.gm = []; e.gs = []; e.gt = []; e.gp = [];
    e.nm0 = 0;
    for (gy = 0; gy < NG; gy++) for (gx = 0; gx < NG; gx++) {
      var dans = dansForme(e.ca, m, gx - m, gy - m) ? 1 : 0;
      e.gm.push(dans); e.gs.push(dans ? G_SOLIDE : G_EAU); e.gt.push(0); e.gp.push(dans ? 0 : 1);
      if (dans) e.nm0++;
    }
    // Grande fonte : rayon (en demi-glaçons) du premier anneau à fondre.
    var max = 0;
    for (i = 0; i < NG * NG; i++) if (e.gm[i]) {
      var dx = (i % NG) - m, dy = ((i / NG) | 0) - m, d = 4 * (dx * dx + dy * dy);
      if (d > max) max = d;
    }
    e.fr = TR.racineEntiere(max) + 1;
  }

  // Glaçon sous le point (x, y) : indice, ou −1 hors de la grille.
  function tuile(e, x, y) {
    var m = (e.NG - 1) >> 1, gx = Math.floor((x + m * TS + (TS >> 1)) / TS), gy = Math.floor((y + m * TS + (TS >> 1)) / TS);
    if (gx < 0 || gy < 0 || gx >= e.NG || gy >= e.NG) return -1;
    return gy * e.NG + gx;
  }
  function centreTuile(e, i) { var m = (e.NG - 1) >> 1; return [((i % e.NG) - m) * TS, (((i / e.NG) | 0) - m) * TS]; }
  // Le point (x, y) est-il au-dessus de l'eau ?
  function eauSous(e, x, y) { var i = tuile(e, x, y); return i < 0 || e.gs[i] >= G_EAU; }

  // Place de départ du pingouin de la place s (sur n) : on part d'un glaçon de base, tourné d'un quart de
  // tour autant de fois qu'il faut. Places 0, 2, 4… sur les axes ; avec 8 pingouins, places impaires en diagonale.
  function tourner(p, q) { var x = p[0], y = p[1]; for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  function baseDepart(e, diagonale) {
    var m = (e.NG - 1) >> 1, rs = m >= 6 ? 4 : m - 1, essais = [0, 1, -1, 2, -2, 3, -3];
    for (var i = 0; i < essais.length; i++) {
      var r = rs + essais[i];
      if (r < 1 || r > m) continue;
      var p = diagonale ? [-Math.max(1, r - 1), Math.max(1, r - 1)] : [0, r];
      if (dansForme(e.ca, m, p[0], p[1])) return p;
    }
    return diagonale ? [-1, 1] : [0, 1];
  }
  function caseDepart(e, s, n) {
    if (n === 8) return (s & 1) ? tourner(baseDepart(e, true), (s - 1) >> 1) : tourner(baseDepart(e, false), s >> 1);
    if (n === 2) return tourner(baseDepart(e, false), s * 2);
    return tourner(baseDepart(e, false), s);
  }
  // Direction (table du moteur, 64 pas) depuis le centre vers la place s : la caméra se met de ce côté.
  function dirPlace(n, s) { return 16 + s * (64 / (n === 2 ? 2 : n === 8 ? 8 : 4)); }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    batirBanquise(e);
    var m = (e.NG - 1) >> 1, n = e.np8;
    for (c = 0; c < CAMPS; c++) {
      e.jx[c] = 0; e.jy[c] = 0; e.vx[c] = 0; e.vy[c] = 0; e.sa[c] = 0; e.so[c] = 0; e.gl[c] = 0; e.gr[c] = 0; e.sr[c] = 0;
      e.et[c] = 0; e.pq[c] = -1; e.pk[c] = 0; e.fk[c] = 0; e.fx[c] = 0; e.fy[c] = 0;
      e.rk[c] = 0; e.rt[c] = -1; e.rs[c] = 0; e.rex[c] = 0; e.rey[c] = 0;
      if (!e.ac[c]) { e.vi[c] = V_ABSENT; continue; }
      var p = caseDepart(e, e.sd[c], n);
      e.px[c] = p[0] * TS; e.py[c] = p[1] * TS;
      e.vi[c] = V_GLACE;
      // Regarde vers le centre.
      var l = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / l); e.dy[c] = -Math.trunc(p[1] * 100 / l);
      if (!e.dx[c] && !e.dy[c]) e.dy[c] = -100;
    }
    for (var t = 0; t < CAMPS; t++) { e.bt[t] = 0; e.sv[t] = 0; e.rf[t] = 0; }
    for (c = 0; c < e.nc; c++) if (e.ac[c]) e.bt[e.eq[c]]++;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0; e.tX = 0; e.pv = 0; e.lv = -1; e.fs = -1; e.nf = 0; e.ft = 0;
    e.pf = -1; e.pft = 0; e.pfn = 0; e.pfi = 0; e.pfm = poissonsDeLaManche(e);
    e.m0 = m;
  }

  function commencerManche(e, k, alea) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur; e.pv = k + PREMIERE_VAGUE; e.tX = 0;
    e.pfn = e.pfm ? heurePoisson(e, alea) : 0;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  // Combien de temps l'équipe t a tenu sur la glace pendant la manche (ticks).
  function tenue(e, t, kFin) { return (e.sv[t] ? e.sv[t] : kFin + 1) - e.t0; }

  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) {
      e.rp[t] = 0; e.rb[t] = 0;
      if (!equipePresente(e, t)) continue;
      e.rb[t] = tenue(e, t, k);
    }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      // Les poissons de la manche sont déjà dans e.pt (comptés à la prise) ; rp : gain de la manche, poissons compris.
      e.pt[t] += e.rp[t] * RANG_POINTS; e.tt[t] += e.rb[t];
      e.rp[t] = e.rp[t] * RANG_POINTS + e.rf[t];
    }
    if (e.pf >= 0) { evenement(e, EV_PARTI, e.pf, 0, 0); e.pf = -1; }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // --- Vagues de craquement --------------------------------------------------------------------------
  // Avancement de la manche, de 0 (début) à 100 (grande fonte).
  function avancement(e, k) { return borne(Math.trunc((k - e.t0) * 100 / Math.max(1, e.dur)), 0, 100); }
  function delaiFissure(e, k) { return Math.max(16, Math.trunc((40 - Math.trunc(avancement(e, k) * 20 / 100)) * 100 / e.vg)); }
  function delaiVague(e, k) { return Math.max(34, Math.trunc((92 - Math.trunc(avancement(e, k) * 46 / 100)) * 100 / e.vg)); }

  function fissurer(e, i, k, delai, permanent) {
    if (!e.gm[i]) return;
    if (permanent) {
      e.gp[i] = 1;
      // Déjà sous l'eau (ou en train de regeler) : il y reste.
      if (e.gs[i] === G_EAU || e.gs[i] === G_REGEL) { e.gs[i] = G_EAU; e.gt[i] = 0; return; }
    }
    if (e.gs[i] === G_SOLIDE) { e.gs[i] = G_FISSURE; e.gt[i] = k + delai; }
  }

  // Choisit les glaçons d'une vague, sans jamais en fissurer au point de ne plus laisser de place.
  function vague(e, alea, k) {
    var NG = e.NG, m = (NG - 1) >> 1, p = avancement(e, k), liste = p < 30 ? VAGUES_DEBUT : p < 65 ? VAGUES_MILIEU : VAGUES_FIN;
    var sorte = liste[alea(liste.length)];
    if (sorte === e.lv) sorte = liste[(liste.indexOf(sorte) + 1 + alea(liste.length - 1)) % liste.length];
    e.lv = sorte;
    var choix = [], i, gx, gy, dx, dy, off = alea(3), r, c;
    var solides = 0;
    for (i = 0; i < NG * NG; i++) if (e.gm[i] && e.gs[i] === G_SOLIDE) solides++;
    function prendre(j) { if (j >= 0 && j < NG * NG && e.gm[j] && e.gs[j] === G_SOLIDE && choix.indexOf(j) < 0) choix.push(j); }
    if (sorte === P_TACHES) {
      var taches = 2 + (e.nv >> 1) + Math.trunc(p / 35);
      for (var q = 0; q < taches; q++) {
        gx = alea(NG - 1); gy = alea(NG - 1);
        prendre(gy * NG + gx); prendre(gy * NG + gx + 1); prendre((gy + 1) * NG + gx); prendre((gy + 1) * NG + gx + 1);
      }
    } else if (sorte === P_BANDES) {
      var pasB = p < 50 ? 3 : 2, ligne = alea(2) === 0;
      for (i = 0; i < NG * NG; i++) { gx = i % NG; gy = (i / NG) | 0; if (((ligne ? gy : gx) + off) % pasB === 0) prendre(i); }
    } else if (sorte === P_ANNEAU) {
      r = 1 + alea(Math.max(1, m - 1));
      for (i = 0; i < NG * NG; i++) { dx = (i % NG) - m; dy = ((i / NG) | 0) - m; var d2 = dx * dx + dy * dy; if (d2 >= r * r && d2 < (r + 1) * (r + 1)) prendre(i); }
    } else if (sorte === P_DAMIER) {
      for (i = 0; i < NG * NG; i++) { gx = i % NG; gy = (i / NG) | 0; if ((gx + gy + off) % 2 === 0) prendre(i); }
    } else if (sorte === P_PATTES) {
      // La glace craque sous les pattes : le glaçon de chaque pingouin et deux de ses voisins.
      for (c = 0; c < e.nc; c++) {
        if (e.vi[c] !== V_GLACE) continue;
        var t0 = tuile(e, e.px[c], e.py[c]);
        if (t0 < 0) continue;
        prendre(t0);
        gx = t0 % NG; gy = (t0 / NG) | 0;
        var voisins = [gx > 0 ? t0 - 1 : -1, gx < NG - 1 ? t0 + 1 : -1, gy > 0 ? t0 - NG : -1, gy < NG - 1 ? t0 + NG : -1];
        var v1 = alea(4), v2 = (v1 + 1 + alea(3)) % 4;
        prendre(voisins[v1]); prendre(voisins[v2]);
      }
    } else if (sorte === P_QUARTS) {
      var signe = alea(2) ? 1 : -1;
      for (i = 0; i < NG * NG; i++) { dx = (i % NG) - m; dy = ((i / NG) | 0) - m; if (dx * dy * signe > 0) prendre(i); }
    } else if (sorte === P_CENTRE) {
      r = Math.max(1, m >> 1);
      for (i = 0; i < NG * NG; i++) { dx = (i % NG) - m; dy = ((i / NG) | 0) - m; if (dx * dx + dy * dy <= r * r) prendre(i); }
    } else {
      for (i = 0; i < NG * NG; i++) { gx = i % NG; gy = (i / NG) | 0; if ((gx - gy + NG * 3 + off) % 3 === 0) prendre(i); }
    }
    // Toujours de la place : il reste au moins deux glaçons par pingouin et 40 % des glaçons solides.
    var garder = Math.max(2 * e.nv + 2, Math.trunc(solides * 40 / 100));
    while (choix.length && solides - choix.length < garder) choix.splice(alea(choix.length), 1);
    var delai = delaiFissure(e, k);
    for (i = 0; i < choix.length; i++) fissurer(e, choix[i], k, delai, false);
    if (choix.length) evenement(e, EV_VAGUE, sorte, choix.length, 0);
    e.pv = k + delaiVague(e, k) + alea(10);
  }

  // Grande fonte : un anneau de banquise de plus fond pour de bon, du bord vers le centre.
  function fonte(e, k) {
    var NG = e.NG, m = (NG - 1) >> 1, n = 0, delai = Math.max(18, delaiFissure(e, k));
    e.fr--;
    var seuil = e.fr * e.fr;
    for (var i = 0; i < NG * NG; i++) {
      if (!e.gm[i] || e.gp[i]) continue;
      var dx = (i % NG) - m, dy = ((i / NG) | 0) - m;
      if (4 * (dx * dx + dy * dy) >= seuil) { fissurer(e, i, k, delai, true); n++; }
    }
    evenement(e, EV_FONTE, e.nf, n, 0);
    e.nf++;
    e.ft = k + FONTE_PAS;
  }

  // Les glaçons changent d'état à l'heure dite.
  function glacons(e, k) {
    var coule = 0, gel = 0, NG = e.NG;
    for (var i = 0; i < NG * NG; i++) {
      if (!e.gm[i] || !e.gt[i] || k < e.gt[i]) continue;
      var s = e.gs[i];
      if (s === G_FISSURE) { e.gs[i] = G_EAU; e.gt[i] = e.gp[i] ? 0 : k + EAU_DUREE; coule++; }
      else if (s === G_EAU) { e.gs[i] = G_REGEL; e.gt[i] = k + REGEL_DUREE; }
      else if (s === G_REGEL) { e.gs[i] = G_SOLIDE; e.gt[i] = 0; gel++; }
    }
    if (coule) evenement(e, EV_COULE, coule, 0, 0);
    if (gel) evenement(e, EV_GEL, gel, 0, 0);
  }

  // --- Poissons dorés ----------------------------------------------------------------------------------
  // Poissons d'une manche : 1 en duel, 2 sinon, 3 en ligne à cinq équipes ou plus.
  function poissonsDeLaManche(e) {
    if (!(e.fl & F_POISSON)) return 0;
    return e.n <= 2 ? 1 : e.nt >= 5 && !e.niv ? 3 : 2;
  }
  // Heure du prochain poisson : le premier 7 s après « Partez ! » (une manche peut être courte), les autres
  // à intervalles égaux jusqu'à 7 s avant la grande fonte, à une seconde près.
  function heurePoisson(e, alea) { return e.t0 + POISSON_DUREE + e.pfi * Math.trunc((e.dur - 2 * POISSON_DUREE) / e.pfm) + alea(41) - 20; }

  // Le glaçon où saute le poisson : solide, loin de tous les pingouins et, si possible, à peu près aussi
  // loin des deux équipes les plus proches (on fait la course). −1 : pas de place pour l'instant.
  function glaconPoisson(e, alea) {
    var NG = e.NG, justes = [], loin = [];
    for (var i = 0; i < NG * NG; i++) {
      if (!e.gm[i] || e.gs[i] !== G_SOLIDE || e.gp[i]) continue;
      var p = centreTuile(e, i), d1 = 1e9, d2 = 1e9, t1 = -1;
      for (var c = 0; c < e.nc; c++) {
        if (e.vi[c] !== V_GLACE) continue;
        var dx = e.px[c] - p[0], dy = e.py[c] - p[1], d = TR.racineEntiere(dx * dx + dy * dy);
        if (d < d1) { if (t1 !== e.eq[c]) d2 = d1; d1 = d; t1 = e.eq[c]; }
        else if (d < d2 && e.eq[c] !== t1) d2 = d;
      }
      if (d1 < POISSON_LOIN) continue;
      loin.push(i);
      if (d2 - d1 <= POISSON_ECART) justes.push(i);
    }
    var l = justes.length ? justes : loin;
    return l.length ? l[alea(l.length)] : -1;
  }

  function poissons(e, alea, k) {
    if (e.pf >= 0) {
      // Le pingouin le plus près l'attrape, même en plein saut.
      var p = centreTuile(e, e.pf), qui = -1, mieux = POISSON_PRISE * POISSON_PRISE + 1;
      for (var c = 0; c < e.nc; c++) {
        if (e.vi[c] !== V_GLACE) continue;
        var dx = e.px[c] - p[0], dy = e.py[c] - p[1], d2 = dx * dx + dy * dy;
        if (d2 < mieux) { mieux = d2; qui = c; }
      }
      if (qui >= 0) {
        e.fi[qui]++; e.rf[e.eq[qui]]++; e.pt[e.eq[qui]]++;
        evenement(e, EV_PRIS, qui, e.pf, 0);
        e.pf = -1;
      } else if (e.gs[e.pf] >= G_EAU || k >= e.pft) {
        evenement(e, EV_PARTI, e.pf, e.gs[e.pf] >= G_EAU ? 1 : 0, 0);
        e.pf = -1;
      }
      return;
    }
    // Plus de poisson une fois la grande fonte commencée.
    if (!e.pfn || k < e.pfn || k >= e.tE) return;
    var i = glaconPoisson(e, alea);
    if (i < 0) { e.pfn = k + 10; return; }
    e.pf = i; e.pft = k + POISSON_DUREE; e.pfi++;
    e.pfn = e.pfi < e.pfm ? heurePoisson(e, alea) : 0;
    evenement(e, EV_POISSON, i, 0, 0);
  }

  // --- Pingouins -------------------------------------------------------------------------------------
  function vitesseMax(e, c) { var f = forceDe(e, c); return f ? Math.trunc(VMAX * FORCES[f].v / 100) : VMAX; }
  function enLAir(e, c, k) { return e.sa[c] > k; }
  function glisse(e, c, k) { return e.gl[c] > k; }

  function bouger(e, c, k) {
    if (e.vi[c] !== V_GLACE) return;
    if (enLAir(e, c, k)) {
      e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
      if (eauSous(e, e.px[c], e.py[c])) e.so[c] = 1;
      return;
    }
    if (e.et[c] > k) { e.vx[c] = Math.trunc(e.vx[c] * 15 / 16); e.vy[c] = Math.trunc(e.vy[c] * 15 / 16); }
    else if (glisse(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * 9 / 10); e.vy[c] = Math.trunc(e.vy[c] * 9 / 10); }
    else {
      var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
      e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
      e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
      if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 4 && abs(e.vy[c]) < 4) { e.vx[c] = 0; e.vy[c] = 0; }
    }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  // Chocs entre deux pingouins posés sur la glace.
  function chocs(e, k) {
    var R2 = 4 * PR * PR, a, b;
    for (a = 0; a < e.nc; a++) {
      if (e.vi[a] !== V_GLACE || enLAir(e, a, k)) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (e.vi[b] !== V_GLACE || enLAir(e, b, k)) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;
        var d = TR.racineEntiere(d2), nx, ny, rec;
        if (d < 1) { nx = 0; ny = 1024; rec = PR; }
        else { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); rec = (2 * PR - d + 1) >> 1; }
        // On les écarte de moitié chacun.
        e.px[a] -= Math.trunc(nx * rec / 1024); e.py[a] -= Math.trunc(ny * rec / 1024);
        e.px[b] += Math.trunc(nx * rec / 1024); e.py[b] += Math.trunc(ny * rec / 1024);
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (rv >= 0) continue;                                  // ils s'éloignent déjà
        var adversaires = e.eq[a] !== e.eq[b], ga = glisse(e, a, k), gb = glisse(e, b, k);
        if (adversaires && ga !== gb) {
          // Glissade : le glisseur s'arrête presque, celui qu'il touche part et ne se dirige plus.
          var g = ga ? a : b, cible = ga ? b : a, s = TR.racineEntiere(e.vx[g] * e.vx[g] + e.vy[g] * e.vy[g]);
          var sx = ga ? nx : -nx, sy = ga ? ny : -ny, imp = Math.trunc(s * POUSSEE / 100);
          e.vx[cible] = Math.trunc(e.vx[cible] / 3) + Math.trunc(sx * imp / 1024);
          e.vy[cible] = Math.trunc(e.vy[cible] / 3) + Math.trunc(sy * imp / 1024);
          e.vx[g] = Math.trunc(e.vx[g] / 4); e.vy[g] = Math.trunc(e.vy[g] / 4);
          e.gl[g] = k; e.et[cible] = k + ETOURDI;
          e.pq[cible] = g; e.pk[cible] = k;
          evenement(e, EV_POUSSE, g, cible, 1);
        } else {
          // Bousculade : on échange une partie des vitesses (rebond mou).
          var J = Math.trunc(-3 * rv / 4);
          e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
          e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
          if (adversaires) { e.pq[a] = b; e.pk[a] = k; e.pq[b] = a; e.pk[b] = k; }
          if (-rv > 40) evenement(e, EV_POUSSE, a, b, 0);
        }
      }
    }
  }

  function tomber(e, c, k) {
    var p = e.pq[c], credit = p >= 0 && k - e.pk[c] <= CREDIT && e.eq[p] !== e.eq[c] ? p : -1;
    e.vi[c] = V_EAU; e.fk[c] = k; e.fx[c] = e.px[c]; e.fy[c] = e.py[c];
    e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.sa[c] = 0; e.gl[c] = 0;
    e.nq[c]++;
    if (credit >= 0) e.np[credit]++;
    evenement(e, EV_PLOUF, c, credit, 0);
    var t = e.eq[c];
    e.bt[t]--;
    if (e.bt[t] <= 0) e.sv[t] = k;
  }

  // Atterrissages et chutes.
  function appuis(e, k) {
    for (var c = 0; c < e.nc; c++) {
      if (e.vi[c] === V_EAU && k >= e.fk[c] + NAGE) { e.vi[c] = V_RIVE; evenement(e, EV_RIVE, c, 0, 0); continue; }
      if (e.vi[c] !== V_GLACE || enLAir(e, c, k)) continue;
      if (e.sa[c] && e.sa[c] === k) {
        // Il vient de se poser.
        var eau = eauSous(e, e.px[c], e.py[c]);
        if (!eau && e.so[c]) e.ns[c]++;
        evenement(e, EV_ATTERRI, c, e.so[c] && !eau ? 1 : 0, 0);
        e.so[c] = 0;
        e.vx[c] = Math.trunc(e.vx[c] / 2); e.vy[c] = Math.trunc(e.vy[c] / 2);
      }
      if (eauSous(e, e.px[c], e.py[c])) tomber(e, c, k);
    }
  }

  function equipesSurLaGlace(e) { var n = 0; for (var t = 0; t < CAMPS; t++) if (e.bt[t] > 0) n++; return n; }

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
    var mo = MODES.indexOf(config.mode), eqs, c;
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
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: n <= 2 ? 2 : n <= 4 ? 4 : 8, NG: tailleGrille(n),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl | (niv >= POISSON_NIVEAU ? F_POISSON : 0) : F_SAUT | F_GLISSE | F_POISSON,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE, vg: niv ? L.vg : 100,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, tX: 0, pv: 0, lv: -1, fr: 0, nf: 0, ft: 0, nv: n, m0: 0, nm0: 0,
      pf: -1, pft: 0, pfn: 0, pfi: 0, pfm: 0,
      gm: [], gs: [], gt: [], gp: [],
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0), vi: z8(0),
      sa: z8(0), so: z8(0), gl: z8(0), gr: z8(0), sr: z8(0), et: z8(0), pq: z8(-1), pk: z8(0),
      fk: z8(0), fx: z8(0), fy: z8(0),
      bt: z8(0), sv: z8(0), rb: z8(0), pt: z8(0), tt: z8(0), rp: z8(0),
      np: z8(0), ns: z8(0), nq: z8(0), ng: z8(0), nj: z8(0), fi: z8(0), rf: z8(0),
      rk: z8(0), rt: z8(-1), rs: z8(0), rex: z8(0), rey: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Banquises des manches : la carrière impose la sienne ; en ligne, trois banquises différentes.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le pingouin 0 est le joueur).
    if (niv) for (c = 1; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fo;
    // Tenue des pingouins : au hasard ; celle du joueur d'après config.st.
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
    if (o[0] === 4) return o.length === 2 && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function sauter(e, c, k) {
    if (!(e.fl & F_SAUT) || e.ph !== 1 || e.vi[c] !== V_GLACE || enLAir(e, c, k) || k < e.sr[c] || e.et[c] > k) return;
    var vx = e.vx[c], vy = e.vy[c], s = TR.racineEntiere(vx * vx + vy * vy);
    if (s < SAUT_VIT && (e.jx[c] || e.jy[c] || s > 20)) {
      var dx = e.jx[c] || e.jy[c] ? e.jx[c] : e.dx[c], dy = e.jx[c] || e.jy[c] ? e.jy[c] : e.dy[c], l = TR.racineEntiere(dx * dx + dy * dy) || 1;
      vx = Math.trunc(dx * SAUT_VIT / l); vy = Math.trunc(dy * SAUT_VIT / l);
    } else if (s > SAUT_VMAX) { vx = Math.trunc(vx * SAUT_VMAX / s); vy = Math.trunc(vy * SAUT_VMAX / s); }
    e.vx[c] = vx; e.vy[c] = vy;
    e.sa[c] = k + SAUT_DUREE; e.sr[c] = k + SAUT_RECHARGE; e.so[c] = 0; e.gl[c] = 0;
    e.nj[c]++;
    evenement(e, EV_SAUT, c, 0, 0);
  }

  function glisser(e, c, k) {
    if (!(e.fl & F_GLISSE) || e.ph !== 1 || e.vi[c] !== V_GLACE || enLAir(e, c, k) || k < e.gr[c] || e.et[c] > k) return;
    var dx = e.jx[c] || e.jy[c] ? e.jx[c] : e.dx[c], dy = e.jx[c] || e.jy[c] ? e.jy[c] : e.dy[c], l = TR.racineEntiere(dx * dx + dy * dy) || 1;
    e.vx[c] = Math.trunc(dx * GLISSE_VIT / l); e.vy[c] = Math.trunc(dy * GLISSE_VIT / l);
    e.gl[c] = k + GLISSE_DUREE; e.gr[c] = k + GLISSE_RECHARGE;
    e.ng[c]++;
    evenement(e, EV_GLISSE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if (o[1] || o[2]) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) sauter(e, camp, k);
    else if (o[0] === 3) glisser(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k, alea); }
    else if (e.ph === 1) {
      glacons(e, k);
      e.nv = 0; for (c = 0; c < e.nc; c++) if (e.vi[c] === V_GLACE) e.nv++;
      if (k >= e.tE) { if (k >= e.ft && e.fr > 0) fonte(e, k); }
      else if (k >= e.pv) vague(e, alea, k);
      for (c = 0; c < e.nc; c++) bouger(e, c, k);
      chocs(e, k);
      appuis(e, k);
      poissons(e, alea, k);
      if (!e.tX && (equipesSurLaGlace(e) <= 1 || k > e.tE + SECURITE)) e.tX = k + FIN_DELAI;
      // tE : début de la grande fonte (le chrono de l'écran compte jusque-là) ; tX : fin de la manche.
      // Carrière : l'équipe du joueur est à l'eau, inutile de faire attendre (les autres finissent ex aequo).
      if (!e.tX && e.niv && e.bt[e.eq[0]] <= 0) e.tX = k + FIN_DELAI * 2;
      if (e.tX && k >= e.tX) finirManche(e, k);
    } else if (e.ph === 2) {
      for (c = 0; c < e.nc; c++) if (e.vi[c] === V_EAU && k >= e.fk[c] + NAGE) { e.vi[c] = V_RIVE; evenement(e, EV_RIVE, c, 0, 0); }
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Pingouins poussés à l'eau par une équipe (toutes manches) : départage les égalités.
  function pousses(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.np[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (points, puis temps passé sur la glace, puis pingouins poussés) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = pousses(e, t), b = pousses(e, u);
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
