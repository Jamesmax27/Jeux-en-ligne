  /* Hologrammes Brouillés — simulation, partie 2 : la partie.
     Pendant pas() et ordre(), le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }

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

  // --- La grille ------------------------------------------------------------------------------------
  // Le morceau de la case i de l'équipe t est-il à sa place, et droit ?
  function juste(e, t, i) { var o = t * CASES_MAX + i; return e.g[o] === i && e.r[o] === 0; }
  // Morceaux restants sous lesquels on annonce « presque fini ».
  function presque(N) { return 2 + Math.trunc(N / 12); }
  // Minimum de coups pour une grille de N cases : N − 1 échanges (le mélange est un seul cycle), plus les
  // quarts de tour de la liste BESOINS.
  function coupsMin(N, tourne) {
    var q = 0;
    if (tourne) for (var i = 0; i < N; i++) q += BESOINS[i % 4];
    return N - 1 + q;
  }

  // Une case vient de changer : bien placés comptés, évènements.
  function compter(e, t, camp, i, avant) {
    var apres = juste(e, t, i);
    if (apres === avant) return;
    if (apres) { e.ok[t]++; e.npl[camp]++; evenement(e, EV_PLACE, camp, i, 0); }
    else { e.ok[t]--; e.nde[camp]++; evenement(e, EV_DEFAIT, camp, i, 0); }
    e.ms[t] = e.ok[t];
  }
  function verifierFin(e, t, camp, k) {
    if (!e.pq[t] && e.ok[t] >= e.N - presque(e.N) && e.ok[t] < e.N) { e.pq[t] = 1; evenement(e, EV_PRESQUE, t, 0, 0); }
    if (e.ok[t] === e.N && !e.fi[t]) { e.fi[t] = k; e.tc[t] = k - e.t0; evenement(e, EV_FINI, t, camp, 0); }
  }
  function echanger(e, camp, a, b, k) {
    var t = e.eq[camp], o = t * CASES_MAX, avA = juste(e, t, a), avB = juste(e, t, b), x;
    x = e.g[o + a]; e.g[o + a] = e.g[o + b]; e.g[o + b] = x;
    x = e.r[o + a]; e.r[o + a] = e.r[o + b]; e.r[o + b] = x;
    e.se[camp] = -1;
    e.nsw[camp]++; e.cp[t]++; e.cpt[camp]++;
    evenement(e, EV_ECHANGE, camp, a, b);
    compter(e, t, camp, a, avA);
    compter(e, t, camp, b, avB);
    verifierFin(e, t, camp, k);
  }
  function tourner(e, camp, a, k) {
    var t = e.eq[camp], o = t * CASES_MAX + a, av = juste(e, t, a);
    e.r[o] = (e.r[o] + 1) & 3;
    e.nro[camp]++; e.cp[t]++; e.cpt[camp]++;
    evenement(e, EV_TOURNE, camp, a, 0);
    compter(e, t, camp, a, av);
    verifierFin(e, t, camp, k);
  }

  // --- Manches -------------------------------------------------------------------------------------
  // Le mélange : un seul cycle (algorithme de Sattolo), chaque morceau hors de sa place, toujours N − 1
  // échanges nécessaires ; les quarts de tour de BESOINS distribués au hasard. Le même pour toutes les équipes.
  function preparerManche(e, k) {
    var alea = TR.aleaDe(e), N = e.N, p = [], q = [], i, j, x, t, c;
    e.ca = e.mc[e.man]; e.ho = e.mi[e.man];
    for (i = 0; i < N; i++) { p.push(i); q.push(e.fl & F_TOURNE ? BESOINS[i % 4] : 0); }
    for (i = N - 1; i > 0; i--) { j = alea(i); x = p[i]; p[i] = p[j]; p[j] = x; }
    for (i = N - 1; i > 0; i--) { j = alea(i + 1); x = q[i]; q[i] = q[j]; q[j] = x; }
    for (t = 0; t < CAMPS; t++) {
      for (i = 0; i < CASES_MAX; i++) {
        e.g[t * CASES_MAX + i] = i < N ? p[i] : i;
        e.r[t * CASES_MAX + i] = i < N ? (4 - q[i]) & 3 : 0;
      }
      e.ok[t] = 0; e.fi[t] = 0; e.tc[t] = 0; e.cp[t] = 0; e.pq[t] = 0; e.ms[t] = 0;
    }
    for (c = 0; c < CAMPS; c++) { e.se[c] = -1; e.rt[c] = -1; e.rk[c] = 0; }
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k, alea) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    // Les robots regardent l'image brouillée avant leur premier geste.
    for (var c = 0; c < e.nc; c++) {
      var f = forceDe(e, c);
      if (f) e.rk[c] = k + rechDe(e, f) + alea(10);
    }
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // Fin d'une manche : rang d'abord à l'image reconstituée (au même tick : à égalité), puis aux morceaux bien
  // placés ; RANG_POINTS trophées par équipe devancée.
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? (e.fi[t] ? e.N + 1 : e.ok[t]) : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
      if (e.fi[t]) e.nf[t]++;
    }
    for (var c = 0; c < CAMPS; c++) e.se[c] = -1;
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Ordre des vignettes des autres équipes à l'écran : coéquipiers côte à côte (par équipe, puis par numéro).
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
    var G = niv ? L.g : mo >= 0 ? GRILLES[MODES[mo]] : GRILLE_SANS_MODE;
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; };
    var g = [], r = [];
    for (i = 0; i < CAMPS * CASES_MAX; i++) { g.push(0); r.push(0); }
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, G: G, N: G * G,
      ac: z8(0), eq: z8(0), fo: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_TOURNE,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], mi: [], ca: 0, ho: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      g: g, r: r,
      ok: z8(0), fi: z8(0), tc: z8(0), cp: z8(0), pq: z8(0),
      ms: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0), nf: z8(0),
      se: z8(-1), nsw: z8(0), nro: z8(0), npl: z8(0), nde: z8(0), cpt: z8(0),
      rk: z8(0), rt: z8(-1),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Hologrammes des manches : la carrière impose le sien ; en ligne, trois collections différentes (celle
    // qu'a donnée la recherche d'abord), et l'un des deux hologrammes de chacune.
    if (niv) { e.mc.push(L.ho >> 1); e.mi.push(L.ho); }
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var x = alea(l.length); e.mc.push(l[x]); l.splice(x, 1); }
      for (i = 0; i < e.mc.length; i++) e.mi.push(e.mc[i] * 2 + alea(2));
    }
    // Forces des robots de la carrière (le camp 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    var N = e.N;
    if (o[0] === 1) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= -1 && o[1] < N;
    if (o[0] === 2) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= 0 && o[1] < N && o[2] >= 0 && o[2] < N && o[1] !== o[2];
    if (o[0] === 3) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < N;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e), t = e.eq[camp];
    if (o[0] === ORDRE_EQUIPE) { choisirEquipe(e, camp, o[1]); return; }
    if (o[0] === ORDRE_PRET) { direPret(e, camp); return; }
    if (e.ph !== 1 || e.fi[t]) return;
    if (o[0] === 1) e.se[camp] = o[1];
    else if (o[0] === 2) echanger(e, camp, o[1], o[2], k);
    else if (o[0] === 3 && (e.fl & F_TOURNE)) tourner(e, camp, o[1], k);
  }

  function pas(e, alea) {
    var k = tick(e), t;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k, alea); }
    else if (e.ph === 1) {
      var fini = false;
      for (t = 0; t < CAMPS; t++) if (e.fi[t]) fini = true;
      if (fini || k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // L'équipe t passe-t-elle devant u ? (trophées, puis rangs de toutes les manches, puis images
  // reconstituées) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    return e.nf[t] === e.nf[u] ? 0 : e.nf[t] > e.nf[u] ? 1 : -1;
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
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'image' };
  }
