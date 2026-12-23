  // =============================================================================================
  // Le match : modes, départ, ordres, pas, fin.
  // =============================================================================================

  // --- Modes (identifiants : lettres minuscules et chiffres) ---------------------------------
  // Chaque camp a une équipe de départ (« equipes ») ; les équipes réelles sont dans l'état (eq) :
  // pendant l'échauffement d'une partie entre amis, un joueur peut changer d'équipe avec un robot.
  var MODES = {}, INFOS = {};
  function mode(id, equipes, robots, rg, format) {
    MODES[id] = robots.length ? { equipes: equipes, robots: robots } : { equipes: equipes };
    INFOS[id] = { rg: rg, format: format };
  }
  mode('cps8', [0, 1, 2, 3, 4, 5, 6, 7], [], RG_CPS, 'cps8');
  mode('cps4', [0, 1, 2, 3], [], RG_CPS, 'cps4');
  var NOMS_REGLES = ['elim', 'drap', 'zone'], CODES_REGLES = [RG_ELIM, RG_DRAP, RG_ZONE];
  var FORMATS = [
    ['e2', [0, 1, 0, 1], []],
    ['e4', [0, 1, 0, 1, 0, 1, 0, 1], []],
    ['r2', [0, 0, 1, 1], [2, 3]],
    ['r3', [0, 0, 0, 1, 1, 1], [3, 4, 5]],
    ['r4', [0, 0, 0, 0, 1, 1, 1, 1], [4, 5, 6, 7]]
  ];
  for (var fi = 0; fi < FORMATS.length; fi++) for (var ri = 0; ri < 3; ri++) mode(FORMATS[fi][0] + NOMS_REGLES[ri], FORMATS[fi][1], FORMATS[fi][2], CODES_REGLES[ri], FORMATS[fi][0]);

  // Durées (ticks) et limites de chaque règle.
  // Toutes les règles durent 3 minutes (choix du propriétaire, version 3), puis 1 minute de prolongation au plus.
  var LIMITES = [
    { duree: 3600, limite: 12, prol: 1200 },    // chacun pour soi : 3 min ou 12 éliminations
    { duree: 3600, limite: 25, prol: 1200 },    // par équipes : 3 min ou 25 éliminations
    { duree: 3600, limite: 2, prol: 1200 },     // drapeau : 3 min ou 2 captures
    { duree: 3600, limite: 150, prol: 1200 }    // zones : 3 min ou 150 points
  ];
  var DUEL = { duree: 2400, limite: 5, prolongation: 1200 };   // 1 contre 1 du robot de contrôle (sans mode)

  // --- Départ ------------------------------------------------------------------------------
  function entier(v, a, b, d) { return Number.isInteger(v) && v >= a && v <= b ? v : d; }

  function pilote(c) {
    return {
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, l: 0, t: 0, s: 1, d2: 0, pd: 0, tc: 0, tp: 0, nv: 0,
      v: 0, ar: 0, m: 1, pr: 0, r1: 0, r2: 0, bo: [0, 0, 0, 0],
      k: 0, d: 0, su: 0, dg: 0, sr: 0, ms: 0, ca: 0, mk: 0, mt: -INF, ht: 0, bk: 0, cap: 0, zp: 0,
      dt: -1, dk: -INF, ic: 0, ix: 0, iy: 0, iz: 0, kb: 0, ka: 0, dra: -1, ia: 0
    };
  }

  function depart(graine, config) {
    config = config || {};
    var camps = Array.isArray(config.ctl) && config.ctl.length >= 2 ? Math.min(8, config.ctl.length) : 2;
    var id = typeof config.mode === 'string' && MODES[config.mode] ? config.mode : '';
    var defi = entier(config.defi, 1, DEFIS.length, 0);
    var rg, eq, duree, limite, ar, duel = 0, prol = R.prolongationMax, i;
    if (defi) {
      var D = DEFIS[defi - 1];
      rg = D.rg; eq = D.eq.slice(0, camps); duree = D.duree; limite = D.limite; ar = D.ar >= 0 ? D.ar : graine % NOMS_ARENES.length; prol = D.prol || prol;
    } else if (id) {
      rg = INFOS[id].rg; eq = MODES[id].equipes.slice(0, camps); duree = LIMITES[rg].duree; limite = LIMITES[rg].limite; prol = LIMITES[rg].prol;
      ar = NOMS_ARENES.indexOf(config.carte);
      if (ar < 0) ar = graine % NOMS_ARENES.length;
    } else {
      // 1 contre 1 : une des deux petites arènes, tirée de la graine
      duel = 1; rg = RG_CPS; eq = [0, 1]; duree = DUEL.duree; limite = DUEL.limite; prol = DUEL.prolongation;
      ar = NOMS_ARENES.indexOf((graine >>> 3) % 2 ? 'temple' : 'forge');
    }
    while (eq.length < camps) eq.push(eq.length);
    // partie libre : règle, arène, durée et limite au choix
    if (config.libre && typeof config.libre === 'object') {
      var L = config.libre;
      if (Number.isInteger(L.arene) && L.arene >= 0 && L.arene < NOMS_ARENES.length) ar = L.arene;
      duree = entier(L.duree, 1200, 36000, duree);
      limite = entier(L.limite, 1, 999, limite);
    }
    // une arène qui n'a pas ce qu'il faut pour la règle (deux bases pour le drapeau, des zones) est remplacée par
    // une autre, tirée de la graine : même choix sur tous les appareils
    ar = areneAutorisee(rg, ar, graine);
    var equipes = rg === RG_CPS ? camps : 2;
    if (rg === RG_CPS) for (i = 0; i < camps; i++) eq[i] = i;
    var humains = 0;
    for (i = 0; i < camps; i++) if (Array.isArray(config.ctl) && config.ctl[i] === 0) humains++;
    var etat = {
      ar: ar, rg: rg, du: duel, df: defi, eq: eq, ne: equipes, sc: [], li: limite, du2: duree, pm: prol,
      ph: 1, t: R.compteARebours, tj: 0, p: [], b: [], o: [], dr: [], zn: [], cp: [], ng: graine % 100000,
      pre: 0, res: 0, bn: config.libre && config.libre.bonus === 0 ? 0 : 1, an: 0, po: [],
      hi: []    // positions des derniers ticks (cm) : [tick % historique][camp] → x, y, z à la suite
    };
    // échauffement de 10 s (changement d'équipe) : équipes, au moins deux vrais joueurs ; jamais « contre des
    // robots » (les joueurs y restent tous du même côté)
    if (rg !== RG_CPS && humains >= 2 && !defi && !(id && MODES[id].robots)) { etat.ph = 0; etat.t = R.preparationEquipes; }
    for (i = 0; i < equipes; i++) etat.sc.push(0);
    var A = arene(NOMS_ARENES[ar]);
    for (i = 0; i < A.obj.length; i++) etat.o.push(0);
    for (i = 0; i < A.portes.length; i++) etat.po.push(0);
    if (rg === RG_DRAP) for (i = 0; i < 2; i++) etat.dr.push({ e: 0, x: A.drap[i].x, y: A.drap[i].y, z: A.drap[i].z, c: -1, t: 0 });
    if (rg === RG_ZONE) for (i = 0; i < A.zones.length; i++) etat.zn.push({ e: -1, p: 0, q: -1 });
    for (i = 0; i < camps; i++) etat.p.push(pilote(i));
    for (i = 0; i < camps; i++) apparaitre(etat, A, i, null, true);
    for (i = 0; i < camps; i++) etat.p[i].ka = 0;
    for (i = 0; i < R.historique * camps * 3; i++) etat.hi.push(0);
    for (i = 0; i < R.historique; i++) noterPositions(etat, i);
    // carte de navigation des robots construite tout de suite (40 à 150 ms sur un ordinateur, une fois par
    // arène et par appareil) : au départ plutôt qu'au premier tick des robots, en pleine partie
    navDe(A);
    return etat;
  }

  function areneDe(etat) { return arene(NOMS_ARENES[etat.ar]); }

  // Règles qu'une arène accueille : chacun pour soi et équipes partout ; le drapeau sur une arène à deux bases,
  // les zones sur une arène qui a des zones.
  function reglePermise(A, rg) { return rg === RG_DRAP ? A.drap.length === 2 : rg === RG_ZONE ? A.zones.length > 0 : true; }
  var CARTES_REGLE = [];
  function cartesPour(rg) {
    if (CARTES_REGLE[rg]) return CARTES_REGLE[rg];
    var l = [];
    for (var i = 0; i < NOMS_ARENES.length; i++) if (reglePermise(arene(NOMS_ARENES[i]), rg)) l.push(i);
    CARTES_REGLE[rg] = l;
    return l;
  }
  function areneAutorisee(rg, ar, graine) {
    var l = cartesPour(rg);
    if (l.indexOf(ar) >= 0 || !l.length) return ar;
    return l[(graine >>> 5) % l.length];
  }

  // Historique des positions (le tireur a raison) : ligne du tick k, en centimètres.
  function noterPositions(etat, k) {
    var n = etat.p.length, b = (k % R.historique) * n * 3;
    for (var c = 0; c < n; c++) {
      var p = etat.p[c];
      etat.hi[b + c * 3] = Math.round(p.x * 100); etat.hi[b + c * 3 + 1] = Math.round(p.y * 100); etat.hi[b + c * 3 + 2] = Math.round(p.z * 100);
    }
  }
  // Écart (m) entre le point touché et le milieu du corps du pilote c au tick k.
  function ecartAuTick(etat, c, k, hx, hy, hz) {
    var b = (k % R.historique) * etat.p.length * 3 + c * 3;
    return F.sqrt(dist2(hx, hy, hz, etat.hi[b] / 100, etat.hi[b + 1] / 100 + 0.9, etat.hi[b + 2] / 100));
  }
  function ennemis(etat, a, b) { return a !== b && etat.eq[a] !== etat.eq[b]; }
  function enJeu(etat) { return etat.ph === 2 || etat.ph === 3; }

  // --- Apparition ------------------------------------------------------------------------
  // Point le plus sûr : le plus loin des ennemis vivants ; côté de son équipe dans les règles d'équipes.
  function apparaitre(etat, A, c, alea, premiere) {
    var p = etat.p[c], liste, i, j;
    if (etat.rg === RG_CPS) liste = null; else liste = A.appE[etat.eq[c] & 1];
    var n = liste ? liste.length : A.app.length, best = -1, bs = -INF;
    if (premiere) {
      // première apparition : places réparties d'avance (côtés alternés, puis les suivantes), sans hasard
      var rang = 0;
      if (etat.rg === RG_CPS) { best = (c & 1 ? A.appE[1] : A.appE[0])[(c >> 1) % A.appE[0].length]; }
      else { for (j = 0; j < c; j++) if (etat.eq[j] === etat.eq[c]) rang++; best = liste[rang % liste.length]; }
    } else {
      for (i = 0; i < n; i++) {
        var k = liste ? liste[i] : i, a = A.app[k], m = INF;
        for (j = 0; j < etat.p.length; j++) {
          var q = etat.p[j];
          if (j === c || q.v <= 0) continue;
          var d = dist2(a.x, a.y, a.z, q.x, q.y, q.z);
          if (ennemis(etat, c, j)) { if (d < m) m = d; } else if (d < 1.2) m = m < 0.5 ? m : 0.5;
        }
        var score = (m > 900 ? 900 : m) + (alea ? alea(60) : 0);
        if (score > bs) { bs = score; best = k; }
      }
    }
    var ap = A.app[best];
    p.x = ap.x; p.y = ap.y; p.z = ap.z; p.vx = 0; p.vy = 0; p.vz = 0; p.l = ap.l; p.t = 0;
    p.s = 1; p.d2 = 0; p.pd = 0; p.tc = 0;
    p.v = R.vie; p.ar = 0; p.m = 0; p.pr = premiere ? 0 : R.protection; p.r1 = 0; p.r2 = 0;
    p.bo[0] = 0; p.bo[1] = 0; p.bo[2] = 0; p.bo[3] = 0;
    p.dt = -1; p.dk = -INF; p.kb = etat.k | 0; p.ka = (etat.k | 0) + 1; p.dra = -1;
    p.nv = (p.nv + 1) % 1000;
    if (p.ia) { p.ia.ch = []; p.ia.pi = 0; p.ia.rc = 0; p.ia.c = -1; }
    if (!premiere) sortie('apparition', c, p.x, p.y, p.z);
  }

  // --- Validation des ordres ---------------------------------------------------------------
  // BOUGER  [1, x, y, z (cm), lacet, tangage (mrad), drapeaux (1 au sol, 2 double saut fait), tp, nv, vx, vy, vz (cm/s)]
  // RAYON   [2, cible (−1 : rien), zone (0 corps, 1 tête), ox, oy, oz (cm), lacet, tangage (mrad), distance (cm), tick affiché]
  // BOULE   [3, ox, oy, oz (cm), lacet, tangage (mrad)]
  // EQUIPE  [4, équipe voulue]
  function origineProche(p, ox, oy, oz) {
    return dist2(ox, oy, oz, p.x, p.y + R.oeil, p.z) < 4.5 * 4.5;
  }
  function valide(etat, camp, o) {
    if (etat.res) return false;
    var p = etat.p[camp];
    if (!p) return false;
    var A = areneDe(etat);
    if (o[0] === O_BOUGER) {
      if (o.length !== 12 || p.v <= 0 || o[8] !== p.nv) return false;
      var x = o[1] / 100, y = o[2] / 100, z = o[3] / 100;
      if (abs(x) > A.borne + 30 || abs(z) > A.borne + 30 || y < A.vide - 30 || y > 120) return false;
      var dk = (etat.k | 0) - p.kb;
      if (dk < 1) dk = 1; else if (dk > 40) dk = 40;
      var d2 = dist2(p.x, p.y, p.z, x, y, z), dmax = A.vmax * (dk * TICK + 0.15) + R.marge;
      if (o[7] === (p.tp + 1) % 1000) {
        // téléporté : la nouvelle position doit être près d'une sortie de portail
        var pres = false;
        for (var i = 0; i < A.teles.length; i++) { var t = A.teles[i]; if (dist2(x, y, z, t.dx, t.dy, t.dz) < 6 * 6) { pres = true; break; } }
        if (!pres) return false;
        return true;
      }
      if (o[7] !== p.tp) return false;
      if (d2 > dmax * dmax) return false;
      // pas de traversée de mur (deux hauteurs, avec un peu de marge)
      if (d2 > 0.04) {
        var dd = F.sqrt(d2), ux = (x - p.x) / dd, uy = (y - p.y) / dd, uz = (z - p.z) / dd;
        if (rayon(A, p.x, p.y + 0.9, p.z, ux, uy, uz, dd) < dd - 0.25 && rayon(A, p.x, p.y + 1.35, p.z, ux, uy, uz, dd) < dd - 0.25) return false;
      }
      return true;
    }
    if (o[0] === O_RAYON) {
      if (o.length !== 10 || p.v <= 0 || p.r1 > 4 || etat.ph === 1) return false;
      if (o[8] < 0 || o[8] > R.portee * 100) return false;
      return origineProche(p, o[3] / 100, o[4] / 100, o[5] / 100);
    }
    if (o[0] === O_BOULE) {
      if (o.length !== 6 || p.v <= 0 || p.r2 > 4 || etat.ph === 1) return false;
      return origineProche(p, o[1] / 100, o[2] / 100, o[3] / 100);
    }
    if (o[0] === O_EQUIPE) {
      if (o.length !== 2 || etat.ph !== 0 || etat.rg === RG_CPS || (o[1] !== 0 && o[1] !== 1) || etat.eq[camp] === o[1]) return false;
      return robotDEquipe(etat, o[1]) >= 0;
    }
    return false;
  }
  // Un robot de l'équipe e (camp le plus haut), ou −1.
  function robotDEquipe(etat, e) {
    for (var c = etat.p.length - 1; c >= 0; c--) if (etat.eq[c] === e && etat.ctl[c] !== 0) return c;
    return -1;
  }

  // --- Application des ordres --------------------------------------------------------------
  var VD = [0, 0, 0];
  function ordre(etat, camp, o) {
    var p = etat.p[camp], A = areneDe(etat);
    if (o[0] === O_BOUGER) {
      if (p.dra >= 0 && o[7] === (p.tp + 1) % 1000) lacherDrapeau(etat, A, camp, false);
      p.x = o[1] / 100; p.y = o[2] / 100; p.z = o[3] / 100;
      p.l = angleNorm(o[4] / 1000); p.t = borne(o[5] / 1000, -1.55, 1.55);
      p.s = o[6] & 1; p.d2 = (o[6] >> 1) & 1; p.tp = o[7];
      p.vx = borne(o[9], -9000, 9000) / 100; p.vy = borne(o[10], -9000, 9000) / 100; p.vz = borne(o[11], -9000, 9000) / 100;
      p.kb = etat.k | 0;
      return;
    }
    if (o[0] === O_RAYON) {
      p.r1 = (p.r1 > 0 ? p.r1 : 0) + R.rayonRecharge; p.pr = 0;
      var ox = o[3] / 100, oy = o[4] / 100, oz = o[5] / 100, dist = o[8] / 100;
      versDe(o[6] / 1000, o[7] / 1000, VD);
      var hx = ox + VD[0] * dist, hy = oy + VD[1] * dist, hz = oz + VD[2] * dist, cible = o[1], touche = -1;
      if (Number.isInteger(cible) && cible >= 0 && cible < etat.p.length && cible !== camp) {
        var q = etat.p[cible], K = etat.k | 0;
        // tick que l'appareil affichait (entre l'état précédent et le dernier) : 1,5 s au plus en arrière
        var kv = o[9] > K ? K : o[9];
        if (kv < K - R.historique + 2) kv = K - R.historique + 2;
        if (q.v > 0 && ennemis(etat, camp, cible) && kv >= q.ka) {
          var e1 = ecartAuTick(etat, cible, kv, hx, hy, hz), e0 = kv - 1 >= q.ka ? ecartAuTick(etat, cible, kv - 1, hx, hy, hz) : e1;
          if ((e0 < e1 ? e0 : e1) < R.ecartTir && rayon(A, ox, oy, oz, VD[0], VD[1], VD[2], dist) >= dist - 0.35) touche = cible;
        }
      }
      if (touche >= 0) etat.cp.push([camp, touche, o[2] === 1 ? R.rayonTete : R.rayonDegats, 1, o[2] === 1 ? 1 : 0]);
      sortie('rayon', camp, ox, oy, oz, hx, hy, hz);
      return;
    }
    if (o[0] === O_BOULE) {
      p.r2 = (p.r2 > 0 ? p.r2 : 0) + R.bouleRecharge; p.pr = 0;
      lancerBoule(etat, A, camp, o[1] / 100, o[2] / 100, o[3] / 100, o[4] / 1000, o[5] / 1000);
      return;
    }
    if (o[0] === O_EQUIPE) {
      var r = robotDEquipe(etat, o[1]);
      if (r < 0) return;
      var e = etat.eq[camp];
      etat.eq[camp] = o[1]; etat.eq[r] = e;
      apparaitre(etat, A, camp, null, false);
      apparaitre(etat, A, r, null, false);
      etat.p[camp].pr = 0; etat.p[r].pr = 0;
      sortie('equipe', camp, o[1]);
    }
  }

  // --- Boules d'énergie --------------------------------------------------------------------
  function lancerBoule(etat, A, c, ox, oy, oz, l, t) {
    if (etat.b.length >= 40) return;
    versDe(l, t, VD);
    var v = R.bouleVitesse, x = ox + VD[0] * 0.5, y = oy + VD[1] * 0.5, z = oz + VD[2] * 0.5;
    // départ dans un mur : la boule part de l'œil
    if (!vueLibreP(A, etat.po, ox, oy, oz, x, y, z)) { x = ox; y = oy; z = oz; }
    var p = etat.p[c];
    etat.b.push({ x: x, y: y, z: z, vx: VD[0] * v, vy: VD[1] * v, vz: VD[2] * v, c: c, t: R.bouleVie, n: R.bouleRebonds, f: p.bo[B_DEGATS] > 0 ? 2 : 1, a: 0 });
    sortie('boule', c, x, y, z);
  }

  // Le point (x, y, z), boule de rayon r, est-il dans une porte fermée ? (indice ou −1)
  function dansPorte(etat, A, x, y, z, r) {
    for (var i = 0; i < A.portes.length; i++) {
      if (etat.po[i]) continue;
      var s = A.portes[i];
      if (x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && y + r > s.y0 && y - r < s.y1) return i;
    }
    return -1;
  }
  // Le point (x, y, z), boule de rayon r, est-il dans un solide ? (indice ou −1)
  function dansSolide(A, x, y, z, r) {
    var nb = requete(A, x - r, x + r, z - r, z + r);
    for (var i = 0; i < nb; i++) {
      var s = A.S[A.res[i]];
      if (x + r <= s.x0 || x - r >= s.x1 || z + r <= s.z0 || z - r >= s.z1 || y + r <= s.y0) continue;
      var h = s.r ? hautEn(s, x, z) : s.y1;
      if (y - r < h) return A.res[i];
    }
    return -1;
  }

  // Avance les boules : rebonds, contact d'un pilote, explosion.
  function pasBoules(etat, A) {
    for (var i = etat.b.length - 1; i >= 0; i--) {
      var b = etat.b[i], boom = false, direct = -1;
      b.t--; b.a++;
      var n = 3, e = TICK / n, r = R.bouleRayon;
      for (var s = 0; s < n && !boom; s++) {
        // axe par axe : rebond contre les faces des blocs
        var nx = b.x + b.vx * e;
        if (dansSolide(A, nx, b.y, b.z, r) >= 0 || (A.portes.length && dansPorte(etat, A, nx, b.y, b.z, r) >= 0)) { b.vx = -b.vx * 0.82; b.n--; sortie('rebond', b.x, b.y, b.z); } else b.x = nx;
        var nz = b.z + b.vz * e;
        if (dansSolide(A, b.x, b.y, nz, r) >= 0 || (A.portes.length && dansPorte(etat, A, b.x, b.y, nz, r) >= 0)) { b.vz = -b.vz * 0.82; b.n--; sortie('rebond', b.x, b.y, b.z); } else b.z = nz;
        var ny = b.y + b.vy * e, sd = dansSolide(A, b.x, ny, b.z, r);
        if (sd < 0 && A.portes.length && dansPorte(etat, A, b.x, ny, b.z, r) >= 0) { b.vy = -b.vy * 0.82; b.n--; sortie('rebond', b.x, b.y, b.z); }
        else if (sd >= 0) {
          var S = A.S[sd];
          if (S.r) {
            // rampe : rebond sur la pente (normale du plan)
            var kk = S.r === 1 ? (S.h1 - S.h0) / (S.x1 - S.x0) : (S.h1 - S.h0) / (S.z1 - S.z0);
            var nn = F.sqrt(1 + kk * kk), nX = S.r === 1 ? -kk / nn : 0, nZ = S.r === 2 ? -kk / nn : 0, nY = 1 / nn;
            var pv = b.vx * nX + b.vy * nY + b.vz * nZ;
            if (pv < 0) { b.vx -= 1.82 * pv * nX; b.vy -= 1.82 * pv * nY; b.vz -= 1.82 * pv * nZ; }
            b.y = hautEn(S, b.x, b.z) + r + 0.01;
          } else b.vy = -b.vy * 0.82;
          b.n--; sortie('rebond', b.x, b.y, b.z);
        } else b.y = ny;
        if (b.n < 0) boom = true;
        // contact d'un pilote (pas le sien pendant les premiers ticks)
        for (var c = 0; c < etat.p.length && !boom; c++) {
          var p = etat.p[c];
          if (p.v <= 0 || (c === b.c && b.a < 6)) continue;
          if (c !== b.c && !ennemis(etat, b.c, c)) continue;
          var py = b.y < p.y + 0.3 ? p.y + 0.3 : b.y > p.y + 1.5 ? p.y + 1.5 : b.y;
          if (dist2(b.x, b.y, b.z, p.x, py, p.z) < (0.5 + r) * (0.5 + r)) { boom = true; direct = c; }
        }
      }
      if (b.vy > -R.chuteMax) b.vy -= R.gravite * 0.18 * graviteEn(A, b.x, b.y, b.z) * TICK;   // légère retombée
      if (b.t <= 0 || b.y < A.vide - 10) boom = true;
      if (boom) { exploser(etat, A, b, direct); etat.b.splice(i, 1); }
    }
  }

  function exploser(etat, A, b, direct) {
    var Z = R.bouleZone;
    sortie('explosion', b.c, b.x, b.y, b.z);
    for (var c = 0; c < etat.p.length; c++) {
      var p = etat.p[c];
      if (p.v <= 0) continue;
      var cx = p.x, cy = p.y + 0.9, cz = p.z, d2 = dist2(b.x, b.y, b.z, cx, cy, cz);
      if (c !== direct && d2 > Z * Z) continue;
      if (c !== direct && !vueLibreP(A, etat.po, b.x, b.y, b.z, cx, cy, cz)) continue;
      var d = F.sqrt(d2), k = c === direct ? 1 : 1 - d / Z * 0.75;
      if (k < 0) k = 0;
      if (c === b.c || ennemis(etat, b.c, c)) {
        var dg = Math.round(R.bouleDegats * k * b.f * (c === b.c ? R.soiMeme : 1));
        if (dg > 0) etat.cp.push([b.c, c, dg, 2, 0]);
      }
      // recul (aussi sur soi : saut à la boule)
      var ux = cx - b.x, uy = cy - b.y + 0.6, uz = cz - b.z, un = F.sqrt(ux * ux + uy * uy + uz * uz);
      if (un < 0.01) { ux = 0; uy = 1; uz = 0; un = 1; }
      var f = R.bouleRecul * (c === direct ? 0.7 : k);
      pousser(etat, c, ux / un * f, uy / un * f, uz / un * f);
    }
  }

  // Recul : un robot le subit tout de suite ; l'appareil d'un vrai joueur l'applique (compteur ic).
  function pousser(etat, c, ix, iy, iz) {
    var p = etat.p[c];
    if (etat.ctl[c] !== 0) {
      p.vx += ix; p.vy += iy; p.vz += iz;
      if (iy > 0.5) p.s = 0;
    } else {
      p.ic = (p.ic + 1) % 1000; p.ix = ix; p.iy = iy; p.iz = iz;
    }
  }

  // --- Dégâts et éliminations --------------------------------------------------------------
  function resoudreCoups(etat, A) {
    var cp = etat.cp, i, morts = [];
    if (!cp.length) return;
    for (i = 0; i < cp.length; i++) {
      var a = cp[i][0], v = cp[i][1], dg = cp[i][2], type = cp[i][3], zone = cp[i][4];
      var p = etat.p[v];
      if (p.v <= 0) continue;
      if (etat.ph !== 2 && etat.ph !== 3) { sortie('touche', a, v, 0, zone, type); continue; }   // échauffement : sans dégâts
      if (p.pr > 0) { sortie('protege', a, v); continue; }
      var pa = etat.p[a];
      if (a !== v && type === 1 && pa.bo[B_DEGATS] > 0) dg *= 2;
      if (p.bo[B_BOUCLIER] > 0) dg = Math.round(dg * R.bouclierDegats);
      var ab = Math.round(dg * R.absorbe);
      if (ab > p.ar) ab = p.ar;
      p.ar -= ab;
      var reste = dg - ab;
      var avant = p.v;
      p.v -= reste;
      if (a !== v) { pa.dg += dg; p.dt = a; p.dk = etat.k | 0; }
      sortie('touche', a, v, dg, zone, type);
      if (avant > 0 && p.v <= 0) { p.v = 0; morts.push(v); tuer(etat, A, v, a, type, zone); }
    }
    etat.cp = [];
  }

  function tuer(etat, A, v, a, type, zone) {
    var p = etat.p[v];
    p.v = 0; p.m = R.reapparition; p.d++; p.sr = 0;
    if (p.dra >= 0) lacherDrapeau(etat, A, v, type === 9 || type === 8);
    var suicide = a < 0 || a === v;
    if (suicide) {
      p.su++;
      if (etat.rg === RG_CPS) etat.sc[etat.eq[v]] -= 1;
      sortie('elim', v, -1, type, zone);
      return;
    }
    var pa = etat.p[a], k = etat.k | 0;
    pa.k++; pa.sr++;
    if (pa.sr > pa.ms) pa.ms = pa.sr;
    if (type === 1 && zone === 1) pa.ht++;
    if (type === 2) pa.bk++;
    if (etat.rg === RG_CPS || etat.rg === RG_ELIM) etat.sc[etat.eq[a]]++;
    // multi-éliminations : à moins de 3 s de la précédente
    if (k - pa.mt <= 60) pa.mk++; else pa.mk = 1;
    pa.mt = k;
    sortie('elim', v, a, type, zone);
    if (!etat.pre) { etat.pre = 1; sortie('annonce', 'premier', a); }
    if (pa.mk >= 2) sortie('annonce', 'multi', a, pa.mk > 5 ? 5 : pa.mk);
    if (pa.sr % 5 === 0) sortie('annonce', 'serie', a, pa.sr);
    if (zone === 1 && type === 1) sortie('annonce', 'tete', a);
  }

  // --- Drapeaux ----------------------------------------------------------------------------
  function lacherDrapeau(etat, A, c, dansLeVide) {
    var p = etat.p[c], d = etat.dr[p.dra];
    p.dra = -1;
    if (!d) return;
    if (dansLeVide || p.y < A.vide + 2 || (A.dangers.length && dangerEn(A, p.x, p.y, p.z) >= 0)) { rentrerDrapeau(etat, A, d, etat.dr.indexOf(d)); return; }
    d.e = 2; d.c = -1; d.x = p.x; d.y = p.y; d.z = p.z; d.t = R.drapeauRetour;
    sortie('annonce', 'drapLache', etat.dr.indexOf(d));
  }
  function rentrerDrapeau(etat, A, d, i) {
    d.e = 0; d.c = -1; d.x = A.drap[i].x; d.y = A.drap[i].y; d.z = A.drap[i].z; d.t = 0;
  }
  function pasDrapeaux(etat, A) {
    var R2 = R.drapeauPrise * R.drapeauPrise;
    for (var i = 0; i < etat.dr.length; i++) {
      var d = etat.dr[i];
      if (d.e === 1) {
        var porteur = etat.p[d.c];
        if (!porteur || porteur.v <= 0) { d.e = 2; d.t = R.drapeauRetour; d.c = -1; continue; }
        d.x = porteur.x; d.y = porteur.y; d.z = porteur.z;
        // capture : le porteur touche la base de son équipe, son propre drapeau à sa place
        var mien = etat.dr[etat.eq[d.c]], base = A.drap[etat.eq[d.c]];
        if (mien && mien.e === 0 && dist2h(porteur.x, porteur.z, base.x, base.z) < R2 && abs(porteur.y - base.y) < 2.2) {
          etat.sc[etat.eq[d.c]]++; porteur.ca += 5; porteur.cap++; porteur.dra = -1;
          sortie('annonce', 'capture', d.c, etat.eq[d.c]);
          rentrerDrapeau(etat, A, d, i);
        }
        continue;
      }
      if (d.e === 2 && --d.t <= 0) { rentrerDrapeau(etat, A, d, i); sortie('annonce', 'drapRentre', i); continue; }
      for (var c = 0; c < etat.p.length; c++) {
        var p = etat.p[c];
        if (p.v <= 0 || dist2h(p.x, p.z, d.x, d.z) > R2 || abs(p.y - d.y) > 2.2) continue;
        if (etat.eq[c] === i) {
          if (d.e === 2) { rentrerDrapeau(etat, A, d, i); p.ca += 1; sortie('annonce', 'drapRendu', c, i); break; }
        } else if (p.dra < 0) {
          d.e = 1; d.c = c; p.dra = i; p.bo[B_INVISIBLE] = 0;
          if (p.ia) { p.ia.rc = 0; p.ia.pi = p.ia.ch.length; }   // robot : nouveau chemin, sans portail
          sortie('annonce', 'drapPris', c, i);
          break;
        }
      }
    }
  }

  // --- Zones à tenir -----------------------------------------------------------------------
  var PRES = [0, 0];
  function pasZones(etat, A) {
    for (var i = 0; i < etat.zn.length; i++) {
      // chaque zone rapporte à son tour (décalées de 7 ticks) : deux équipes n'atteignent jamais la limite au même tick
      var point = ((etat.tj + i * 7) % R.zonePoint) === 0;
      var z = etat.zn[i], Z = A.zones[i], r2 = Z.r * Z.r;
      PRES[0] = 0; PRES[1] = 0;
      for (var c = 0; c < etat.p.length; c++) {
        var p = etat.p[c];
        if (p.v <= 0 || dist2h(p.x, p.z, Z.x, Z.z) > r2 || p.y < Z.y - 1.5 || p.y > Z.y + 3) continue;
        PRES[etat.eq[c] & 1]++;
      }
      var seul = PRES[0] > 0 && PRES[1] === 0 ? 0 : PRES[1] > 0 && PRES[0] === 0 ? 1 : -1;
      if (seul >= 0 && z.e !== seul) {
        if (z.q !== seul) { z.q = seul; z.p = 0; }
        z.p += PRES[seul] > 3 ? 3 : PRES[seul];
        if (z.p >= R.zoneCapture) {
          z.e = seul; z.p = 0; z.q = -1;
          for (c = 0; c < etat.p.length; c++) {
            p = etat.p[c];
            if (p.v > 0 && etat.eq[c] === seul && dist2h(p.x, p.z, Z.x, Z.z) <= r2) { p.ca += 2; p.zp++; }
          }
          sortie('annonce', 'zone', seul, i);
        }
      } else if (seul < 0 && PRES[0] === 0 && PRES[1] === 0 && z.p > 0) z.p--;
      if (point && z.e >= 0 && enJeu(etat)) etat.sc[z.e]++;
    }
  }

  // --- Objets ------------------------------------------------------------------------------
  function pasObjets(etat, A) {
    var n = etat.p.length, R2 = R.ramasser * R.ramasser, dep = (etat.k | 0) % n;
    for (var i = 0; i < A.obj.length; i++) {
      if (etat.o[i] > 0) { etat.o[i]--; if (etat.o[i] === 0) sortie('objetRevient', i); continue; }
      var ob = A.obj[i], t = ob.t;
      if (!etat.bn && (t === 'degats' || t === 'bouclier' || t === 'vitesse' || t === 'invisible')) continue;
      for (var j = 0; j < n; j++) {
        var c = (dep + j) % n, p = etat.p[c];
        if (p.v <= 0 || dist2h(p.x, p.z, ob.x, ob.z) > R2 || p.y < ob.y - 1.2 || p.y > ob.y + 1.6) continue;
        if (t === 'sante' && p.v >= R.vieMax) continue;
        if (t === 'armure' && p.ar >= R.armureMax) continue;
        if (t === 'mega' && p.v >= R.megaMax) continue;
        if (t === 'sante') p.v = Math.min(R.vieMax, p.v + 25);
        else if (t === 'mega') p.v = Math.min(R.megaMax, p.v + 100);
        else if (t === 'armure') p.ar = Math.min(R.armureMax, p.ar + 50);
        else if (t === 'degats') p.bo[B_DEGATS] = R.bonusDuree;
        else if (t === 'bouclier') p.bo[B_BOUCLIER] = R.bonusDuree;
        else if (t === 'vitesse') p.bo[B_VITESSE] = R.bonusDuree;
        else if (t === 'invisible') { if (p.dra >= 0) continue; p.bo[B_INVISIBLE] = R.invisibleDuree; }
        etat.o[i] = R.reapparitionObjet[t];
        sortie('objet', c, i, OBJETS.indexOf(t));
        if (t === 'mega' || t === 'degats' || t === 'bouclier' || t === 'vitesse' || t === 'invisible') sortie('annonce', 'bonus', c, OBJETS.indexOf(t));
        break;
      }
    }
  }

  // --- Pas ---------------------------------------------------------------------------------
  function pas(etat, alea) {
    if (etat.res) return;
    var A = areneDe(etat), n = etat.p.length, c, p, i;
    // phases
    if (etat.ph === 0) {
      if (--etat.t <= 0) {
        etat.ph = 1; etat.t = R.compteARebours;
        for (c = 0; c < n; c++) { var q = etat.p[c]; q.k = 0; q.d = 0; q.su = 0; q.dg = 0; q.sr = 0; q.ms = 0; q.ca = 0; q.ht = 0; q.bk = 0; q.cap = 0; q.zp = 0; apparaitre(etat, A, c, null, true); }
        for (i = 0; i < etat.o.length; i++) etat.o[i] = 0;
        etat.b = []; etat.cp = [];
        sortie('annonce', 'pret', -1);
      }
    } else if (etat.ph === 1) {
      if (--etat.t <= 0) { etat.ph = 2; etat.t = etat.du2; sortie('annonce', 'debut', -1); }
    } else {
      etat.tj++;
      if (--etat.t <= 0) {
        if (etat.ph === 2) {
          if (meneurUnique(etat) >= 0) return terminer(etat, meneurUnique(etat), 1);
          etat.ph = 3; etat.t = etat.pm; sortie('annonce', 'prolongation', -1);
        } else return terminer(etat, departage(etat, alea), 3);
      }
    }
    // pilotes : délais, bonus, réapparition
    for (c = 0; c < n; c++) {
      p = etat.p[c];
      if (p.r1 > 0) p.r1--;
      if (p.r2 > 0) p.r2--;
      if (p.pr > 0) p.pr--;
      for (i = 0; i < 4; i++) if (p.bo[i] > 0) p.bo[i]--;
      if (p.v <= 0) {
        if (p.m > 0 && --p.m === 0) apparaitre(etat, A, c, alea, false);
        continue;
      }
      if (p.v > R.vieMax && (etat.k | 0) % R.megaPerte === 0) p.v--;
    }
    // robots (pensée et déplacement)
    if (etat.ph !== 1) pasRobots(etat, A, alea);
    else for (c = 0; c < n; c++) if (etat.ctl[c] !== 0) { p = etat.p[c]; p.vx = 0; p.vz = 0; }
    // boules, coups, chutes
    pasBoules(etat, A);
    resoudreCoups(etat, A);
    for (c = 0; c < n; c++) {
      p = etat.p[c];
      if (p.v > 0 && p.y < A.vide) {
        var a = (etat.k | 0) - p.dk <= R.credit ? p.dt : -1;
        p.v = 0;
        tuer(etat, A, c, a, 9, 0);
      }
    }
    // lave, acide, plasma : la vie fond à chaque pas (armure ignorée), seulement pendant le jeu ; l'élimination
    // revient à celui qui a touché le pilote juste avant (comme une chute dans le vide)
    if (A.dangers.length && enJeu(etat)) for (c = 0; c < n; c++) {
      p = etat.p[c];
      if (p.v <= 0 || p.pr > 0) continue;
      var sd = dangerEn(A, p.x, p.y, p.z);
      if (sd < 0) continue;
      p.v -= R.danger[sd];
      if (p.v <= 0) { p.v = 0; tuer(etat, A, c, (etat.k | 0) - p.dk <= R.credit ? p.dt : -1, 8, sd); }
    }
    // portes automatiques : ouvertes tant qu'un pilote vivant est tout près
    for (i = 0; i < A.portes.length; i++) {
      var D = A.portes[i], ouv = 0;
      for (c = 0; c < n && !ouv; c++) {
        p = etat.p[c];
        if (p.v > 0 && dist2h(p.x, p.z, D.cx, D.cz) < R.porteDistance * R.porteDistance && abs(p.y - D.cy) < R.porteHauteur) ouv = 1;
      }
      if (ouv !== etat.po[i]) { etat.po[i] = ouv; sortie('porte', i, ouv); }
    }
    noterPositions(etat, (etat.k | 0) + 1);
    if (etat.ph === 1) return;
    pasObjets(etat, A);
    if (etat.rg === RG_DRAP) pasDrapeaux(etat, A);
    if (etat.rg === RG_ZONE) pasZones(etat, A);
    // limite atteinte
    if (enJeu(etat)) {
      var m = meneurUnique(etat);
      if (m >= 0 && etat.sc[m] >= etat.li) return terminer(etat, m, 0);
      if (etat.ph === 3 && m >= 0) return terminer(etat, m, 2);
    }
  }

  // Équipe (ou camp, chacun pour soi) en tête seule, ou −1.
  function meneurUnique(etat) {
    var best = -1, bs = -INF, ex = false;
    for (var e = 0; e < etat.sc.length; e++) {
      if (etat.rg === RG_CPS && e >= etat.p.length) break;
      if (etat.sc[e] > bs) { bs = etat.sc[e]; best = e; ex = false; } else if (etat.sc[e] === bs) ex = true;
    }
    return ex ? -1 : best;
  }
  // Fin de la prolongation : dégâts infligés, puis tirage au sort parmi les meneurs.
  function departage(etat, alea) {
    var bs = -INF, e, l = [];
    for (e = 0; e < etat.sc.length; e++) if (etat.sc[e] > bs) bs = etat.sc[e];
    var dg = [], md = -1;
    for (e = 0; e < etat.sc.length; e++) {
      dg.push(0);
      if (etat.sc[e] !== bs) continue;
      for (var c = 0; c < etat.p.length; c++) if (etat.eq[c] === e) dg[e] += etat.p[c].dg;
      if (dg[e] > md) md = dg[e];
    }
    for (e = 0; e < etat.sc.length; e++) if (etat.sc[e] === bs && dg[e] === md) l.push(e);
    return l.length === 1 ? l[0] : l[alea(l.length)];
  }
  var RAISONS = ['limite', 'temps', 'prolongation', 'departage'];
  function terminer(etat, gagnant, raison) {
    etat.res = [gagnant, raison];
    etat.ph = 4;
    sortie('annonce', 'fin', gagnant, raison);
  }

  // Points personnels : éliminations, objectifs, moins les sorties dans le vide de soi-même.
  function points(p) { return p.k + p.ca - p.su; }

  function fin(etat) {
    if (!etat.res) return null;
    var scores = [], i;
    for (i = 0; i < etat.p.length; i++) scores.push(points(etat.p[i]));
    var ordre = [];
    for (i = 0; i < etat.p.length; i++) ordre.push(i);
    ordre.sort(function (a, b) { return scores[b] - scores[a] || etat.p[b].dg - etat.p[a].dg || a - b; });
    return { gagnant: etat.res[0], scores: scores, equipes: etat.eq.slice(), raison: RAISONS[etat.res[1]] || 'fin', classement: ordre, totaux: etat.sc.slice() };
  }
