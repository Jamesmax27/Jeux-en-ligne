  /* Comètes Rebondissantes — simulation, partie 2 : la partie.
     Repère : centre de la station en (0, 0), y vers le bas. Le côté s a une normale sortante o_s
     (× 1024, table du moteur) et une tangente tg_s = (o_y, −o_x), la « droite » de son gardien quand
     il regarde vers le centre. Pour un point p : profondeur z = p·o / 1024, décalage t = p·tg / 1024.
     Pendant pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }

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

  // --- Géométrie -----------------------------------------------------------------------------------
  function geom(e) { return GEOM[e.S]; }
  function dirCote(S, s) { return 16 + s * (64 / S); }        // direction (table du moteur) de la normale du côté s
  function axes(S, s) {
    var i = dirCote(S, s), ox = TR.cosinus(i), oy = TR.sinus(i);
    return [ox, oy, oy, -ox];                                 // o (x, y), tg (x, y)
  }
  // Point du repère d'un côté (profondeur z, décalage t) → coordonnées de la station.
  function versMonde(S, s, z, t) {
    var a = axes(S, s);
    return [Math.trunc((a[0] * z + a[2] * t) / 1024), Math.trunc((a[1] * z + a[3] * t) / 1024)];
  }
  function profondeur(a, x, y) { return Math.trunc((x * a[0] + y * a[1]) / 1024); }
  function decalage(a, x, y) { return Math.trunc((x * a[2] + y * a[3]) / 1024); }

  // Côtés occupés : 2 robots face à face, sinon tout le tour (coéquipiers côte à côte).
  function cotesDe(S, n) {
    if (S === 4) return n <= 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3];
    var l = [0, 4, 2, 6, 1, 5, 3, 7].slice(0, n);
    return n === 8 ? [0, 1, 2, 3, 4, 5, 6, 7] : l.sort(function (a, b) { return a - b; });
  }

  // --- La station ----------------------------------------------------------------------------------
  // Obstacles d'une arène, dans le repère d'un côté ([z, t, rayon, sorte], recopiés devant chaque côté
  // pour que la station soit la même pour tous), plus ceux du centre. Les lunes tournent (lunes()).
  function obstaclesArene(id, S, R) {
    var parCote = [], centre = [], lunes = 0, portails = null;
    var p = function (f) { return Math.trunc(R * f / 100); };
    if (id === 1) centre.push([0, 0, S === 4 ? 1900 : 2400, O_PLANETE]);
    else if (id === 2) {
      if (S === 4) { parCote.push([p(50), p(33), 560, O_ASTEROIDE]); parCote.push([p(50), -p(33), 560, O_ASTEROIDE]); }
      else parCote.push([p(52), p(22), 620, O_ASTEROIDE]);
    } else if (id === 3) {
      if (S === 4) { parCote.push([p(36), p(36), 520, O_PILIER]); parCote.push([p(64), 0, 420, O_PILIER]); }
      else { parCote.push([p(38), p(16), 520, O_PILIER]); parCote.push([p(66), 0, 400, O_PILIER]); }
    } else if (id === 4) {
      portails = S === 4 ? [p(42), p(42)] : [p(46), p(19)];
    } else if (id === 5) {
      centre.push([0, 0, 900, O_PLANETE]);
      lunes = S === 4 ? 2 : 4;
    } else if (id === 6) {
      centre.push([0, 0, S === 4 ? 1300 : 1500, O_PLANETE]);
      if (S === 4) { parCote.push([p(56), p(20), 400, O_PILIER]); parCote.push([p(56), -p(20), 400, O_PILIER]); }
      else parCote.push([p(56), p(21), 430, O_PILIER]);
    } else if (id === 7) {
      if (S === 4) parCote.push([p(60), p(24), 520, O_ASTEROIDE]);
      else parCote.push([p(60), p(25), 560, O_ASTEROIDE]);
      lunes = S === 4 ? 2 : 4;
    }
    return { parCote: parCote, centre: centre, lunes: lunes, portails: portails };
  }

  // Orbite des lunes : rayon et rythme (un pas de table tous les 6 ticks, interpolé).
  var LUNE_PAS = 6, LUNE_R = 640;
  function rayonOrbite(e) { return Math.trunc(geom(e).R * 44 / 100); }
  function placerLunes(e, k) {
    var R = rayonOrbite(e), n = 0, sens = e.ar === 7 ? -1 : 1;
    for (var i = 0; i < e.ob.length; i++) {
      var o = e.ob[i];
      if (o[3] !== O_LUNE) continue;
      var base = Math.trunc(64 * n / e.nl) * LUNE_PAS + sens * k, q = Math.floor(base / LUNE_PAS), r = base - q * LUNE_PAS;
      var c0 = TR.cosinus(q), s0 = TR.sinus(q), c1 = TR.cosinus(q + 1), s1 = TR.sinus(q + 1);
      var cx = c0 * LUNE_PAS + (c1 - c0) * r, sy = s0 * LUNE_PAS + (s1 - s0) * r;
      o[0] = Math.trunc(cx * R / (1024 * LUNE_PAS)); o[1] = Math.trunc(sy * R / (1024 * LUNE_PAS));
      n++;
    }
  }

  function batirStation(e) {
    var g = geom(e), S = e.S, s, i, a = obstaclesArene(e.ar, S, g.R);
    e.ob = []; e.po = [];
    for (i = 0; i < a.centre.length; i++) e.ob.push(a.centre[i].slice());
    for (s = 0; s < S; s++) for (i = 0; i < a.parCote.length; i++) {
      var q = a.parCote[i], m = versMonde(S, s, q[0], q[1]);
      e.ob.push([m[0], m[1], q[2], q[3]]);
    }
    // Poteaux de chaque porte gardée.
    for (s = 0; s < S; s++) if (e.qs[s] >= 0) {
      var m1 = versMonde(S, s, g.R, g.G), m2 = versMonde(S, s, g.R, -g.G);
      e.ob.push([m1[0], m1[1], POTEAU, O_POTEAU]); e.ob.push([m2[0], m2[1], POTEAU, O_POTEAU]);
    }
    e.nl = a.lunes;
    for (i = 0; i < a.lunes; i++) e.ob.push([0, 0, LUNE_R, O_LUNE]);
    placerLunes(e, 0);
    if (a.portails) for (s = 0; s < S; s++) { var mp = versMonde(S, s, a.portails[0], a.portails[1]); e.po.push([mp[0], mp[1]]); }
    // Rayon d'apparition : à l'écart d'un obstacle du centre.
    e.ra = 0;
    for (i = 0; i < a.centre.length; i++) if (a.centre[i][2] + CR + 300 > e.ra) e.ra = a.centre[i][2] + CR + 300;
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c, s;
    e.ar = e.ma[e.man];
    batirStation(e);
    for (c = 0; c < CAMPS; c++) { e.pp[c] = 0; e.jx[c] = 0; e.pw[c] = 0; e.pr[c] = 0; e.rc[c] = -1; e.re[c] = 0; e.rk[c] = 0; e.rt[c] = 0; e.rf[c] = 0; }
    for (var t = 0; t < CAMPS; t++) e.bt[t] = 0;
    e.cm = [];
    // Ordre des portes visées : chaque porte reçoit autant de comètes, dans un ordre tiré au sort.
    var alea = TR.aleaDe(e);
    e.od = [];
    for (s = 0; s < e.S; s++) if (e.qs[s] >= 0) e.od.push(s);
    for (var i = e.od.length - 1; i > 0; i--) { var j = alea(i + 1), x = e.od[i]; e.od[i] = e.od[j]; e.od[j] = x; }
    e.cy = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0; e.na = 0; e.nd = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.tE = k + e.dur; e.na = k + 4;
    e.nd = (e.fl & F_DOREE) ? k + DOREE_PREMIERE : 0;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) {
      e.rp[t] = 0; e.rb[t] = e.bt[t];
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.bt[u] < e.bt[t]) e.rp[t]++;
      e.pt[t] += e.rp[t]; e.tt[t] += e.bt[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
    e.cm = [];
  }

  // --- Comètes -------------------------------------------------------------------------------------
  function vitesse(cm) {
    var v = Math.trunc(cm[C_B] * cm[C_SP] / 100);
    return cm[C_F] ? Math.trunc(v * FORT_PCT / 100) : v;
  }
  // Donne à la comète la direction (dx, dy) à sa vitesse du moment.
  function orienter(cm, dx, dy) {
    var m = TR.racineEntiere(dx * dx + dy * dy), v = vitesse(cm);
    if (m < 1) { dx = 0; dy = 1024; m = 1024; }
    cm[C_VX] = Math.trunc(dx * v / m); cm[C_VY] = Math.trunc(dy * v / m);
    if (!cm[C_VX] && !cm[C_VY]) cm[C_VY] = v || 1;
  }

  // Une nouvelle comète au centre (ou au bord de l'obstacle du centre), lancée vers une porte.
  function lancer(e, alea, k, doree) {
    if (!e.od.length) return;
    var s = e.od[e.cy % e.od.length];
    e.cy++;
    var i = dirCote(e.S, s) + alea(5) - 2, dx = TR.cosinus(i), dy = TR.sinus(i);
    var x = Math.trunc(dx * e.ra / 1024), y = Math.trunc(dy * e.ra / 1024);
    var g = geom(e);
    var cm = [e.ni++, x, y, 0, 0, 100, doree ? Math.trunc(g.VC * DOREE_PCT / 100) : g.VC, -1, doree ? 1 : 0, 0, k, 0, k + 18];
    orienter(cm, dx, dy);
    e.cm.push(cm);
    evenement(e, EV_APPARU, cm[C_ID], doree ? 1 : 0, s);
  }

  function gererApparitions(e, alea, k) {
    var n = 0, doree = false, i;
    for (i = 0; i < e.cm.length; i++) { if (e.cm[i][C_G]) doree = true; else n++; }
    if (k > e.tE - 50) return;
    if ((e.fl & F_DOREE) && !doree && k >= e.nd && e.nd > 0) { lancer(e, alea, k, true); e.nd = k + DOREE_PERIODE; return; }
    if (n < e.co && k >= e.na) { lancer(e, alea, k, false); e.na = k + 26 + alea(10); }
  }

  // Rebond sur un cercle (obstacle, poteau, lune) : renvoie vrai s'il y a eu choc.
  function rebondCercle(e, cm, ox, oy, r) {
    var dx = cm[C_X] - ox, dy = cm[C_Y] - oy, rr = r + CR, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return false;
    var d = TR.racineEntiere(d2);
    if (d < 1) { dx = 0; dy = -1024; d = 1024; }
    var nx = Math.trunc(dx * 1024 / d), ny = Math.trunc(dy * 1024 / d);
    var vn = Math.trunc((cm[C_VX] * nx + cm[C_VY] * ny) / 1024);
    cm[C_X] = ox + Math.trunc(nx * (rr + 2) / 1024); cm[C_Y] = oy + Math.trunc(ny * (rr + 2) / 1024);
    if (vn >= 0) return false;
    orienter(cm, cm[C_VX] - Math.trunc(2 * vn * nx / 1024), cm[C_VY] - Math.trunc(2 * vn * ny / 1024));
    return true;
  }

  // Renvoi par le bouclier du gardien c (côté s, repère a) : la comète repart vers le centre, plus ou
  // moins de biais selon l'endroit du bouclier qui la touche et le mouvement du bouclier.
  function renvoyer(e, cm, c, a, t, k) {
    var g = geom(e), off = borne(t - e.pp[c], -(g.PW + CR), g.PW + CR);
    var lat = borne(Math.trunc(off * 1100 / (g.PW + CR)) + e.jx[c] * 4, -1400, 1400);
    var fort = (e.fl & F_FORT) && e.pw[c] > k;
    var sp = Math.trunc(cm[C_SP] * RENVOI_PCT / 100);
    cm[C_SP] = Math.min(MAX_PCT, Math.max(sp, cm[C_SP] + 1));
    cm[C_F] = fort ? 1 : 0;
    cm[C_L] = c; cm[C_C] = k;
    var dx = Math.trunc((-a[0] * 1024 + a[2] * lat) / 1024), dy = Math.trunc((-a[1] * 1024 + a[3] * lat) / 1024);
    orienter(cm, dx, dy);
    e.nr[c]++;
    if (fort) { e.nf[c]++; evenement(e, EV_FORT, c, cm[C_ID], cm[C_G]); }
    else evenement(e, EV_RENVOI, c, cm[C_ID], cm[C_G]);
  }

  // But : la comète est entrée dans la porte du côté s.
  function marquer(e, cm, s) {
    var d = e.qs[s], l = cm[C_L], val = cm[C_G] ? 3 : 1;
    e.en[d]++;
    if (e.na < tick(e) + 20) e.na = tick(e) + 20;         // petite pause avant la comète suivante
    if (l >= 0 && e.eq[l] !== e.eq[d]) {
      e.bt[e.eq[l]] += val; e.nb[l]++; e.pb[l] += val;
      if (cm[C_G]) e.ng[l]++;
      evenement(e, EV_BUT, d, l, val);
    } else evenement(e, EV_BUT, d, -1, 0);
  }

  // Un sous-pas de la comète ; renvoie vrai si elle est entrée dans une porte.
  function sousPas(e, cm, mx, my, k) {
    var g = geom(e), S = e.S, i, s;
    cm[C_X] += mx; cm[C_Y] += my;
    // Obstacles.
    for (i = 0; i < e.ob.length; i++) {
      var o = e.ob[i];
      if (rebondCercle(e, cm, o[0], o[1], o[2])) evenement(e, EV_OBSTACLE, cm[C_ID], o[3], i);
    }
    // Portails : on ressort par le portail d'en face, à la même vitesse.
    if (e.po.length && k >= cm[C_P]) {
      for (i = 0; i < e.po.length; i++) {
        var dx = cm[C_X] - e.po[i][0], dy = cm[C_Y] - e.po[i][1];
        if (dx * dx + dy * dy < (PORTAIL - 200) * (PORTAIL - 200)) {
          cm[C_X] = -cm[C_X]; cm[C_Y] = -cm[C_Y]; cm[C_P] = k + 20;
          evenement(e, EV_PORTAIL, cm[C_ID], i, (i + (e.po.length >> 1)) % e.po.length);
          break;
        }
      }
    }
    // Boucliers, murs et portes, côté par côté.
    for (s = 0; s < S; s++) {
      var a = axes(S, s), z = profondeur(a, cm[C_X], cm[C_Y]), t = decalage(a, cm[C_X], cm[C_Y]);
      var vz = Math.trunc((cm[C_VX] * a[0] + cm[C_VY] * a[1]) / 1024), c = e.qs[s];
      if (c >= 0 && vz > 0 && z + CR >= g.DP - 120 && z - CR <= g.DP + 120 && t - e.pp[c] <= g.PW + (CR * 2 / 3 | 0) && e.pp[c] - t <= g.PW + (CR * 2 / 3 | 0)) {
        // Recule la comète juste devant le bouclier, puis renvoi.
        var recul = z + CR - (g.DP - 122);
        cm[C_X] -= Math.trunc(a[0] * recul / 1024); cm[C_Y] -= Math.trunc(a[1] * recul / 1024);
        renvoyer(e, cm, c, a, t, k);
        continue;
      }
      var porte = c >= 0 && t > -g.G && t < g.G;
      if (porte) { if (z > g.R + 60) { marquer(e, cm, s); return true; } continue; }
      if (z + CR > g.R && vz > 0) {
        var en = z + CR - g.R;
        cm[C_X] -= Math.trunc(a[0] * en / 1024); cm[C_Y] -= Math.trunc(a[1] * en / 1024);
        orienter(cm, cm[C_VX] - Math.trunc(2 * vz * a[0] / 1024), cm[C_VY] - Math.trunc(2 * vz * a[1] / 1024));
        evenement(e, EV_MUR, cm[C_ID], s, 0);
      } else if (z + CR > g.R + 400) {
        // Filet de sécurité : jamais hors de la station.
        var en2 = z + CR - g.R;
        cm[C_X] -= Math.trunc(a[0] * en2 / 1024); cm[C_Y] -= Math.trunc(a[1] * en2 / 1024);
      }
    }
    return false;
  }

  function avancerComete(e, cm, k) {
    if (k < cm[C_A]) return false;                     // elle s'allume encore au centre
    // Personne ne l'a touchée depuis longtemps : relancée vers une porte.
    if (k - cm[C_C] > CALME) {
      var s = e.od[e.cy % e.od.length]; e.cy++;
      var a = axes(e.S, s), dx = a[0] * geom(e).R / 1024 - cm[C_X], dy = a[1] * geom(e).R / 1024 - cm[C_Y];
      orienter(cm, Math.trunc(dx), Math.trunc(dy));
      cm[C_C] = k;
    }
    // Sous-pas de 170 au plus (le bouclier et les murs ne sont jamais sautés) ; après un rebond,
    // la suite du pas prend la nouvelle direction.
    var n = Math.max(1, Math.ceil(vitesse(cm) / 170));
    for (var i = 0; i < n; i++) {
      var vx = cm[C_VX], vy = cm[C_VY];
      if (sousPas(e, cm, Math.trunc(vx * (i + 1) / n) - Math.trunc(vx * i / n), Math.trunc(vy * (i + 1) / n) - Math.trunc(vy * i / n), k)) return true;
    }
    return false;
  }

  // --- Gardiens ------------------------------------------------------------------------------------
  function vitesseBouclier(e, c) {
    var f = forceDe(e, c), v = geom(e).PS;
    return f ? Math.trunc(v * FORCES[f].v / 100) : v;
  }
  function deplacerGardien(e, c) {
    var g = geom(e), lim = g.G - g.PW + 250;
    if (!e.jx[c]) return;
    e.pp[c] = borne(e.pp[c] + Math.trunc(vitesseBouclier(e, c) * e.jx[c] / 100), -lim, lim);
  }

  // Places (portes) : coéquipiers côte à côte (par équipe, puis par numéro).
  function placer(e) {
    var cotes = cotesDe(e.S, e.n), ordre = [], c;
    for (c = 0; c < e.n; c++) ordre.push(c);
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    for (var i = 0; i < e.n; i++) { e.sd[ordre[i]] = cotes[i]; e.qs[cotes[i]] = ordre[i]; }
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
      niv: niv, mo: mo, n: n, nc: n, nt: nt, S: n <= 4 ? 4 : 8,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1), qs: z8(-1),
      fl: niv ? L.fl : F_FORT | F_DOREE,
      co: niv ? L.co : n <= 2 ? 3 : n <= 4 ? 4 : 6,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, ma: [], ar: 0,
      ph: 0, tf: 0, tE: 0, na: 0, nd: 0, cy: 0, od: [], ra: 0, nl: 0,
      ob: [], po: [], cm: [], ni: 1,
      pp: z8(0), jx: z8(0), pw: z8(0), pr: z8(0),
      bt: z8(0), rb: z8(0), pt: z8(0), tt: z8(0), rp: z8(0),
      nb: z8(0), pb: z8(0), en: z8(0), nr: z8(0), nf: z8(0), ng: z8(0),
      rc: z8(-1), re: z8(0), rk: z8(0), rt: z8(0), rf: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Arènes des manches : la carrière impose la sienne ; en ligne, trois arènes différentes.
    if (niv) e.ma.push(L.ar);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = ARENES.indexOf(config.carte);
      if (choisi >= 0) { e.ma.push(choisi); l.splice(choisi, 1); }
      while (e.ma.length < e.nm) { var r = alea(l.length); e.ma.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le robot 0 est le joueur).
    if (niv) for (c = 1; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fo;
    // Apparence des petits robots : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 2 && o[1] >= -100 && o[1] <= 100;
    if (o[0] === 2) return o.length === 1;
    if (o[0] === 3) return o.length === 2 && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) e.jx[camp] = o[1];
    else if (o[0] === 2) {
      if ((e.fl & F_FORT) && e.ph === 1 && k >= e.pr[camp]) { e.pw[camp] = k + FENETRE; e.pr[camp] = k + RECHARGE; evenement(e, EV_ELAN, camp, 0, 0); }
    } else if (o[0] === 3) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), i;
    if (e.nl) placerLunes(e, k);
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      for (var c = 0; c < e.nc; c++) if (e.ac[c]) deplacerGardien(e, c);
      for (i = e.cm.length - 1; i >= 0; i--) if (avancerComete(e, e.cm[i], k)) e.cm.splice(i, 1);
      gererApparitions(e, alea, k);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Comètes encaissées par une équipe (toutes manches) : départage les égalités, la meilleure défense d'abord.
  function encaissees(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.en[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (points, puis buts, puis moins de comètes encaissées) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = encaissees(e, t), b = encaissees(e, u);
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
