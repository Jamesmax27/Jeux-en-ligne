
  // ==========================================================================
  // MISSIONS DU PARCOURS SOLO (le joueur est toujours le camp 0)
  //   c carte, m mode, n personnages, f farfadets, r rôle du joueur (0 apprenti, 1 farfadet, −1 au hasard),
  //   nv niveau des robots, s rôle spécial du joueur, sp rôles spéciaux, sab sabotages permis (bits),
  //   mir miroirs, clo cloches, cm / lg / ct tâches communes, longues, courtes, re recharge du sort,
  //   tut leçon montrée avant la mission (interface).
  // ==========================================================================
  var MISSIONS = [null,
    { c: 0, m: 0, n: 4, f: 1, r: 0, nv: 1, sab: 0, mir: 0, clo: 0, cm: 1, lg: 0, ct: 2, re: 35, tut: 'taches' },
    { c: 0, m: 0, n: 5, f: 1, r: 0, nv: 1, sab: 0, mir: 0, clo: 0, cm: 1, lg: 0, ct: 3, re: 30, tut: 'reunion' },
    { c: 0, m: 0, n: 5, f: 1, r: 0, nv: 1, sab: 0, mir: 0, clo: 1, cm: 1, lg: 0, ct: 3, re: 30, tut: 'cloche' },
    { c: 0, m: 0, n: 5, f: 1, r: 1, nv: 1, sab: 0, mir: 0, clo: 0, cm: 1, lg: 2, ct: 4, re: 17, tut: 'farfadet' },
    { c: 0, m: 0, n: 6, f: 1, r: 0, nv: 1, sab: 1, mir: 0, clo: 1, cm: 1, lg: 1, ct: 3, re: 28, tut: 'chandelles' },
    { c: 1, m: 0, n: 6, f: 1, r: 1, nv: 1, sab: 1, mir: 1, clo: 1, cm: 1, lg: 2, ct: 4, re: 14, tut: 'miroirs' },
    { c: 1, m: 0, n: 6, f: 1, r: 0, nv: 1, sab: 1, mir: 1, clo: 1, cm: 1, lg: 2, ct: 3, re: 28, tut: 'plan' },
    { c: 1, m: 0, n: 7, f: 2, r: 0, nv: 1, sab: 1, mir: 1, clo: 1, cm: 1, lg: 1, ct: 3, re: 45, tut: 'deux' },
    { c: 1, m: 0, n: 7, f: 2, r: 0, nv: 2, sab: 3, mir: 1, clo: 1, cm: 1, lg: 1, ct: 3, re: 58, tut: 'chaudron' },
    { c: 0, m: 1, n: 5, f: 1, r: 0, nv: 1, sab: 0, mir: 0, clo: 0, cm: 0, lg: 0, ct: 4, re: 25, tut: 'cache' },
    { c: 0, m: 1, n: 6, f: 1, r: 1, nv: 1, sab: 0, mir: 0, clo: 0, cm: 0, lg: 0, ct: 4, re: 25, tut: 'chasse' },
    { c: 1, m: 0, n: 7, f: 2, r: 0, nv: 2, sab: 7, mir: 1, clo: 1, cm: 1, lg: 1, ct: 3, re: 49, tut: 'hiboux' },
    { c: 2, m: 0, n: 8, f: 2, r: 0, nv: 2, sab: 7, mir: 1, clo: 1, cm: 1, lg: 1, ct: 4, re: 35, tut: 'chateau' },
    { c: 2, m: 0, n: 8, f: 2, r: 1, nv: 2, sab: 7, mir: 1, clo: 1, cm: 1, lg: 1, ct: 4, re: 22, tut: 'complice' },
    { c: 1, m: 0, n: 7, f: 2, r: 1, nv: 2, sab: 15, mir: 1, clo: 1, cm: 1, lg: 1, ct: 3, re: 22, tut: 'portes' },
    { c: 2, m: 0, n: 8, f: 2, r: 0, nv: 2, sab: 15, mir: 1, clo: 1, cm: 2, lg: 2, ct: 3, re: 48, tut: 'preuve' },
    { c: 1, m: 1, n: 7, f: 1, r: 0, nv: 2, sab: 0, mir: 0, clo: 0, cm: 0, lg: 0, ct: 5, re: 25, tut: '' },
    { c: 2, m: 0, n: 8, f: 2, r: 0, nv: 2, s: 1, sp: 1, sab: 15, mir: 1, clo: 1, cm: 1, lg: 1, ct: 4, re: 43, tut: 'devin' },
    { c: 2, m: 0, n: 8, f: 2, r: 0, nv: 2, s: 2, sp: 1, sab: 15, mir: 1, clo: 1, cm: 1, lg: 1, ct: 4, re: 34, tut: 'gardien' },
    { c: 2, m: 0, n: 8, f: 2, r: 1, nv: 2, s: 3, sp: 1, sab: 15, mir: 1, clo: 1, cm: 1, lg: 1, ct: 4, re: 22, tut: 'metamorphe' },
    { c: 2, m: 0, n: 8, f: 2, r: 0, nv: 3, sab: 15, mir: 1, clo: 1, cm: 1, lg: 2, ct: 4, re: 44, tut: '' },
    { c: 2, m: 0, n: 8, f: 2, r: 1, nv: 3, sab: 15, mir: 1, clo: 1, cm: 1, lg: 2, ct: 4, re: 25, tut: '' },
    { c: 2, m: 1, n: 8, f: 1, r: 1, nv: 3, sab: 0, mir: 0, clo: 0, cm: 0, lg: 0, ct: 5, re: 25, tut: '' },
    { c: 2, m: 0, n: 8, f: 2, r: -1, nv: 3, sp: 1, sab: 15, mir: 1, clo: 2, cm: 2, lg: 2, ct: 4, re: 25, tut: 'final' },
  ];

  function reglagesDefaut() { return REG.map(function (r) { return r[3]; }); }
  // Réglages rendus valides (chaque valeur dans ses bornes).
  function reglagesSurs(l) {
    var R = reglagesDefaut();
    if (Array.isArray(l)) for (var i = 0; i < REG.length; i++) if (Number.isInteger(l[i])) R[i] = borne(l[i], REG[i][1], REG[i][2]);
    return R;
  }
  function reglagesMission(M) {
    var R = reglagesDefaut();
    R[R_CARTE] = M.c; R[R_MODE] = M.m; R[R_PERSOS] = M.n; R[R_FARFADETS] = M.f; R[R_NIVEAU] = M.nv;
    R[R_RECHARGE] = M.re; R[R_COMMUNES] = M.cm; R[R_LONGUES] = M.lg; R[R_COURTES] = M.ct; R[R_CLOCHES] = M.clo;
    R[R_SPECIAUX] = M.sp ? 1 : 0; R[R_SABOTAGES] = M.sab; R[R_MIROIRS] = M.mir;
    R[R_DEBAT] = 40; R[R_VOTE] = 25;
    return R;
  }

  function personnage() {
    return {
      x: 0, y: 0, d: 0, ds: -1, co: 0, cq: 8, ch: 0, fa: 0, r: APPRENTI, sp: SP_AUCUN, v: V_VIVANT,
      rc: 0, cl: 0, tl: [], tc: -1, td: 0, te: -1, mi: -1, mr: 0, pv: 0, bo: 0, bg: -1, ap: -1, at: 0,
      vo: -2, pr: 0, np: 0, pt: 0, h0: 0, ou: 0, ki: 0, vf: 0, sr: 0, mt: 0, tu: -1,
      m: { vt: remplir(CAMPS, -9999), vs: remplir(CAMPS, 0), su: remplir(CAMPS, 0), tm: remplir(CAMPS, 0) },
      b: cerveauNeuf(),
    };
  }
  function cerveauNeuf() {
    return { a: 0, o: 0, c: -1, p: -1, w: 0, f: 0, q: 0, s: [], li: 0, vt: 0, pl: -1, bx: 0, by: 0, bl: 0, cu: 0, km: 0, dr: 0, dt: -9999, lr: 0, sa: 0, sn: 0, fu: 0, ch: -1, en: 0 };
  }

  // ==========================================================================
  // DÉPART : la partie commence par une courte préparation (réglages de l'hôte, couleurs demandées),
  // puis les rôles sont tirés (tirage). config : celle du moteur ({ ctl, … }) ; sur l'appareil, le jeu
  // peut y ajouter mission (1 à 24), ou r (réglages) et role (−1, 0, 1 : rôle du camp 0).
  // ==========================================================================
  function depart(graine, config) {
    config = config || {};
    var E = {
      a: graine >>> 0, ph: PH_PREP, t: 0, pd: T_PREP, R: reglagesDefaut(), rg: 0, rq: CAMPS, ms: 0, fr: -1, fs: 0,
      ca: -1, n: CAMPS, nf: 0, j: [], co: [], sab: { g: 0, t: 0, rc: 0, p: 0, s: 0, n: 0 }, pf: remplir(16, 0),
      cd: 0, nr: 0, reu: null, tf: 0, tt: 0, sb: 0, sm: 0, gel: 0, ru: 0, ev: [], hi: [], fi: null, sc: remplir(CAMPS, 0),
    };
    for (var c = 0; c < CAMPS; c++) E.j.push(personnage());
    var M = Number.isInteger(config.mission) && config.mission >= 1 && config.mission < MISSIONS.length ? MISSIONS[config.mission] : null;
    if (M) {
      E.ms = config.mission; E.R = reglagesMission(M); E.fr = M.r; E.fs = M.s || 0; E.rg = 9; E.pd = T_PREP_LOCAL;
    } else if (Array.isArray(config.r)) {
      E.R = reglagesSurs(config.r); E.rg = 9; E.pd = T_PREP_LOCAL;
      if (config.role === 0 || config.role === 1) E.fr = config.role;
    }
    return E;
  }

  function evenement(E, type, a, b, c) {
    E.ev.push([E.t, type, a === undefined ? 0 : a, b === undefined ? 0 : b, c === undefined ? 0 : c]);
    if (E.ev.length > 60) E.ev.shift();
  }
  function histoire(E, type, a, b) { if (E.hi.length < 60) E.hi.push([E.t, type, a, b]); }

  // Délai du sort « auto » : réglé d'après les parties entre robots (outils/equilibre.mjs), pour que chaque
  // camp garde ses chances quel que soit le nombre de personnages. k : sorts qu'il faut aux farfadets.
  // RECHARGE_AUTO[niveau des robots − 1][lieu][sorciers − 4] : tablée habituelle (1 farfadet jusqu'à 6 sorciers, 2 au-delà),
  // réglée par outils/regler.mjs pour que les farfadets gagnent près de 45 % des parties entre robots de ce niveau ;
  // autre nombre de farfadets : la formule qui suit.
  var RECHARGE_AUTO = [
    [[60, 26, 10, 42, 22], [77, 36, 17, 54, 29], [78, 41, 17, 67, 42]],
    [[64, 26, 11, 52, 32], [77, 39, 18, 67, 39], [90, 37, 21, 80, 52]],
    [[56, 22, 11, 50, 28], [64, 30, 12, 61, 37], [75, 30, 17, 75, 48]]];
  function rechargeAuto(n, nf, ca, nv) {
    var T = RECHARGE_AUTO[nv - 1] || RECHARGE_AUTO[1];
    if (nf === (n >= 7 ? 2 : 1) && T[ca]) return T[ca][n - 4];
    var k = n - 2 * nf;
    if (nf === 1) return (k <= 2 ? 56 : k === 3 ? 26 : k === 4 ? 13 : k === 5 ? 13 : 12) + (ca === 2 ? 4 : ca === 0 && k >= 4 ? -2 : 0);
    if (nf === 2) return (k <= 2 ? 60 : k === 3 ? 54 : 32) + (ca === 2 ? (k === 3 ? 16 : 8) : 0);
    return 70;
  }

  // Tirage des rôles, des couleurs, des tâches ; tout le monde autour de la table.
  function tirage(E, alea) {
    var c, k, R = E.R, dernier = -1;
    for (c = 0; c < CAMPS; c++) if (E.ctl[c] === 0) dernier = c;
    var n = borne(Math.max(R[R_PERSOS], dernier + 1), 4, Math.min(CAMPS, E.ctl.length));
    var mode = R[R_MODE];
    var nf = mode === 1 ? 1 : R[R_FARFADETS] > 0 ? R[R_FARFADETS] : (n >= 7 ? 2 : 1);
    // Jamais assez de farfadets pour gagner au premier sort : il leur en faut toujours deux au moins (n − 2 × farfadets ≥ 2).
    nf = borne(nf, 1, Math.max(1, (n - 2) >> 1));
    if (R[R_CARTE] > 2) R[R_CARTE] = n <= 5 ? 0 : n <= 6 ? 1 : 1 + alea(2);
    R[R_PERSOS] = n; R[R_FARFADETS] = nf;
    if (mode === 1) {
      // Cache-cache : le sablier laisse au chasseur à peu près le temps d'attraper tout le monde (délai du sort,
      // temps de recherche selon la carte, temps que les tâches retirent au sablier) ; réglé par les parties entre robots.
      if (R[R_RECHARGE] < 5) R[R_RECHARGE] = R[R_CARTE] === 2 ? 22 : 25;
      E.sm = 80 + (n - 2) * R[R_RECHARGE] * 10 + (n - 1) * (CHERCHE[R[R_CARTE]][n - 4] + 25 * (R[R_COURTES] + 1));
    } else if (R[R_RECHARGE] < 10) R[R_RECHARGE] = R[R_RECHARGE] > 0 ? 10 : rechargeAuto(n, nf, R[R_CARTE], R[R_NIVEAU]);
    E.n = n; E.nf = nf; E.ca = R[R_CARTE];
    var C = carte(E.ca);

    // Rôles : tirage équitable parmi les personnages présents (robots et joueurs confondus).
    var ordre = [];
    for (c = 0; c < n; c++) ordre.push(c);
    melanger(ordre, alea);
    var i0 = ordre.indexOf(0), x;
    if (E.fr === 1 && i0 >= nf) { k = alea(nf); x = ordre[k]; ordre[k] = 0; ordre[i0] = x; }
    if (E.fr === 0 && i0 < nf) { k = nf + alea(n - nf); x = ordre[k]; ordre[k] = 0; ordre[i0] = x; }
    for (k = 0; k < n; k++) E.j[ordre[k]].r = k < nf ? FARFADET : APPRENTI;
    if (R[R_SPECIAUX] && mode === 0) {
      var app = ordre.slice(nf), far = ordre.slice(0, nf);
      // Le joueur d'une mission à rôle spécial le reçoit ; les autres au hasard.
      if (E.fs === SP_DEVIN || E.fs === SP_GARDIEN) { app.splice(app.indexOf(0), 1); E.j[0].sp = E.fs; }
      if (E.fs === SP_METAMORPHE) { far.splice(far.indexOf(0), 1); E.j[0].sp = E.fs; }
      if (E.fs !== SP_DEVIN && app.length >= 3) E.j[app.shift()].sp = SP_DEVIN;
      if (E.fs !== SP_GARDIEN && app.length >= 3) E.j[app.shift()].sp = SP_GARDIEN;
      if (E.fs !== SP_METAMORPHE && far.length >= 1) E.j[far[0]].sp = SP_METAMORPHE;
    }

    // Couleurs : tirées au hasard ; chaque couleur demandée est donnée si elle est libre.
    var couleurs = melanger([0, 1, 2, 3, 4, 5, 6, 7], alea), dem = [], servi = remplir(CAMPS, 0);
    for (c = 0; c < CAMPS; c++) { E.j[c].co = couleurs[c]; if (c < n && E.j[c].cq < 8) dem.push(c); }
    melanger(dem, alea);
    for (k = 0; k < dem.length; k++) {
      c = dem[k];
      var veut = E.j[c].cq, qui = -1;
      for (x = 0; x < CAMPS; x++) if (E.j[x].co === veut) qui = x;
      if (qui === c) { servi[c] = 1; continue; }
      if (qui < 0 || servi[qui]) continue;
      E.j[qui].co = E.j[c].co; E.j[c].co = veut; servi[c] = 1;
    }

    // Tâches
    var communes = [], longues = [], courtes = [];
    for (k = 0; k < C.taches.length; k++) (C.taches[k].k === 2 ? communes : C.taches[k].k === 1 ? longues : courtes).push(k);
    melanger(communes, alea);
    communes = communes.slice(0, mode === 1 ? 0 : R[R_COMMUNES]);
    E.tf = 0; E.tt = 0;
    for (c = 0; c < CAMPS; c++) {
      var J = E.j[c];
      J.h0 = E.ctl[c] === 0 ? 1 : 0;
      if (c >= n) { J.v = V_ABSENT; J.x = U; J.y = U; continue; }
      if (E.ctl[c] !== 0 || J.ch >= NB_CHAPEAUX) { J.ch = alea(NB_CHAPEAUX); J.fa = alea(3) === 0 ? 1 + alea(NB_FAMILIERS) : 0; }
      var pris = {}, liste = [];
      var prendre = function (source, combien) {
        var l = melanger(source.slice(), alea), fait = 0;
        for (var q = 0; q < l.length && fait < combien; q++) {
          var e = C.taches[l[q]].e, libre = true;
          for (var z = 0; z < e.length; z++) if (pris[e[z]]) libre = false;
          if (!libre) continue;
          for (z = 0; z < e.length; z++) pris[e[z]] = 1;
          liste.push([l[q], 0, 0]); fait++;
        }
      };
      for (k = 0; k < communes.length; k++) { liste.push([communes[k], 0, 0]); pris[C.taches[communes[k]].e[0]] = 1; }
      if (mode === 0) prendre(longues, R[R_LONGUES]);
      prendre(courtes, R[R_COURTES] + (mode === 1 ? 1 : 0));
      J.tl = liste;
      if (J.r === APPRENTI) for (k = 0; k < liste.length; k++) E.tt += C.taches[liste[k][0]].e.length;
      var p = placeTable(C, c, n, false);
      J.x = p[0]; J.y = p[1];
      J.cl = R[R_CLOCHES];
      J.rc = J.r === FARFADET && mode === 0 ? R[R_RECHARGE] * 10 : 0;
      J.pv = J.sp ? 100 : 0;
      J.b = cerveauNeuf();
      J.b.f = alea(3);
    }
    E.cd = 150;
    E.sab.rc = 200;
    if (mode === 1) {
      // Cache-cache : le farfadet est connu de tous ; il attend quelques secondes avant de partir en chasse.
      E.sb = E.sm; E.gel = 80;
    }
    E.ph = PH_JEU;
    evenement(E, EV_ROLES, n, nf, E.ca);
  }

  // ==========================================================================
  // LECTURES COMMUNES (règles, robots, interface)
  // ==========================================================================
  function carteDe(E) { return carte(E.ca < 0 ? 0 : E.ca); }
  function present(E, c) { return c >= 0 && c < E.n && E.j[c].v !== V_ABSENT; }
  function vivant(E, c) { return c >= 0 && c < E.n && E.j[c].v === V_VIVANT; }
  function compte(E, role) { var n = 0; for (var c = 0; c < E.n; c++) if (E.j[c].v === V_VIVANT && E.j[c].r === role) n++; return n; }
  // Celui dont c a l'air (un métamorphe peut avoir pris l'apparence d'un autre).
  function apparent(E, c) { var J = E.j[c]; return J.ap >= 0 && J.at > 0 ? J.ap : c; }
  // Rayon du regard (1/256 de case).
  function rayon(E, c) {
    var J = E.j[c], R = E.R;
    if (R[R_MODE] === 1) return J.r === FARFADET ? VISION_CHASSE : ((VISION_A * R[R_VISION_A] / 100) | 0);
    if (J.r === FARFADET) return (VISION_F * R[R_VISION_F] / 100) | 0;
    if (E.sab.g === S_CHANDELLES) return VISION_NOIR;
    return (VISION_A * R[R_VISION_A] / 100) | 0;
  }
  // a voit-il le point (x, y) ?
  function voitPoint(E, a, x, y) {
    var A = E.j[a], r = rayon(E, a);
    if (dist2(A.x, A.y, x, y) > r * r) return false;
    return ligneLibre(carteDe(E), E, A.x, A.y, x, y);
  }
  // a (vivant ; même caché dans un miroir, il regarde la salle) voit-il b (vivant, hors d'un miroir) ?
  function voit(E, a, b) {
    var A = E.j[a], B = E.j[b];
    if (a === b || A.v !== V_VIVANT || B.v !== V_VIVANT || B.mi >= 0) return false;
    if (voitPoint(E, a, B.x, B.y)) return true;
    // Tableaux-espions : celui qui les regarde voit les salles surveillées.
    if (A.ou === G_TABLEAUX && E.sab.g !== S_HIBOUX) {
      var C = carteDe(E), s = salleEn(C, B.x, B.y);
      if (s > 0 && C.cameras.indexOf(s) >= 0) return true;
    }
    return false;
  }
  function aPortee(J, x, y, portee) { return dist2(J.x, J.y, x, y) <= portee * portee; }
  function pres(E, c, P) { var J = E.j[c]; return aPortee(J, P.px, P.py, PORTEE) && ligneLibre(carteDe(E), E, J.x, J.y, P.px, P.py); }

  // Étape en cours d'une tâche de la liste d'un personnage : indice dans J.tl dont le poste attendu est p, ou −1.
  function tacheAuPoste(E, c, p) {
    var J = E.j[c], C = carteDe(E);
    for (var k = 0; k < J.tl.length; k++) {
      var T = J.tl[k];
      if (!T[2] && C.taches[T[0]].e[T[1]] === p) return k;
    }
    return -1;
  }
  function peutTache(E, c, p) {
    var J = E.j[c];
    if (E.ph !== PH_JEU || !present(E, c) || J.mi >= 0 || p < 0 || p >= carteDe(E).postes.length) return false;
    if (tacheAuPoste(E, c, p) < 0) return false;
    // Un esprit farfadet ne fait plus semblant ; un esprit apprenti finit ses tâches.
    if (J.v !== V_VIVANT && J.r === FARFADET) return false;
    return J.v !== V_VIVANT ? aPortee(J, carteDe(E).postes[p].px, carteDe(E).postes[p].py, PORTEE) : pres(E, c, carteDe(E).postes[p]);
  }
  // Grenouille à signaler à portée de c (indice dans E.co), ou −1.
  function corpsProche(E, c) {
    var J = E.j[c];
    if (E.ph !== PH_JEU || J.v !== V_VIVANT || J.mi >= 0 || E.R[R_MODE] === 1) return -1;
    for (var k = 0; k < E.co.length; k++) {
      var B = E.co[k];
      if (aPortee(J, B.x, B.y, PORTEE) && ligneLibre(carteDe(E), E, J.x, J.y, B.x, B.y)) return k;
    }
    return -1;
  }
  function peutCloche(E, c) {
    var J = E.j[c], C = carteDe(E);
    return E.ph === PH_JEU && E.R[R_MODE] === 0 && J.v === V_VIVANT && J.mi < 0 && J.cl > 0 && E.cd <= 0 && E.sab.g !== S_CHAUDRON && C.cloche >= 0 && pres(E, c, C.postes[C.cloche]);
  }
  function peutSort(E, c, x) {
    var J = E.j[c];
    if (E.ph !== PH_JEU || J.v !== V_VIVANT || J.r !== FARFADET || J.rc > 0 || J.mi >= 0 || E.gel > 0) return false;
    if (!vivant(E, x) || x === c || E.j[x].r === FARFADET || E.j[x].mi >= 0) return false;
    var X = E.j[x];
    return aPortee(J, X.x, X.y, PORTEE_SORT) && ligneLibre(carteDe(E), E, J.x, J.y, X.x, X.y);
  }
  // Apprenti le plus proche que c peut transformer, ou −1.
  function cibleSort(E, c) {
    var m = -1, md = 0;
    for (var x = 0; x < E.n; x++) {
      if (!peutSort(E, c, x)) continue;
      var d = dist2(E.j[c].x, E.j[c].y, E.j[x].x, E.j[x].y);
      if (m < 0 || d < md) { m = x; md = d; }
    }
    return m;
  }
  // Miroir à portée de c, ou −1.
  function miroirProche(E, c) {
    var J = E.j[c], C = carteDe(E);
    for (var k = 0; k < C.miroirs.length; k++) if (pres(E, c, C.miroirs[k])) return k;
    return -1;
  }
  function peutMiroir(E, c) {
    var J = E.j[c];
    return E.ph === PH_JEU && E.R[R_MODE] === 0 && E.R[R_MIROIRS] === 1 && J.v === V_VIVANT && J.r === FARFADET && J.mr <= 0;
  }
  // Poste de réparation utile à portée de c, ou −1.
  function posteReparation(E, c) {
    var J = E.j[c], C = carteDe(E), g = E.sab.g, l = [];
    if (E.ph !== PH_JEU || J.v !== V_VIVANT || J.mi >= 0 || !g) return -1;
    if (g === S_CHANDELLES) l = [C.candelabre]; else if (g === S_HIBOUX) l = [C.perchoir]; else if (g === S_CHAUDRON) l = [C.levA, C.levB];
    for (var k = 0; k < l.length; k++) if (l[k] >= 0 && pres(E, c, C.postes[l[k]])) return l[k];
    return -1;
  }
  function peutSaboter(E, c, genre, salle) {
    var J = E.j[c], C = carteDe(E);
    if (E.ph !== PH_JEU || E.R[R_MODE] === 1 || !present(E, c) || J.r !== FARFADET || E.sab.rc > 0 || E.sab.g) return false;
    if (genre < 1 || genre > 4 || !(E.R[R_SABOTAGES] & (1 << (genre - 1)))) return false;
    if (genre === S_CHANDELLES) return C.candelabre >= 0;
    if (genre === S_HIBOUX) return C.perchoir >= 0;
    if (genre === S_CHAUDRON) return C.levA >= 0 && C.levB >= 0;
    return salle >= 1 && salle < C.salles.length && C.salles[salle].portes.length > 0 && !(E.pf[salle] > 0);
  }
  function peutPouvoir(E, c, x) {
    var J = E.j[c];
    if (E.ph !== PH_JEU || J.v !== V_VIVANT || J.mi >= 0 || J.pv > 0 || !vivant(E, x) || x === c) return false;
    if (J.sp === SP_GARDIEN) return E.j[x].mi < 0 && aPortee(J, E.j[x].x, E.j[x].y, PORTEE_POUVOIR) && ligneLibre(carteDe(E), E, J.x, J.y, E.j[x].x, E.j[x].y);
    return J.sp === SP_METAMORPHE;
  }
  // Barre des tâches (0 à 100).
  function avancement(E) { return E.tt > 0 ? ((E.tf * 100) / E.tt) | 0 : 0; }
