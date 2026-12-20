  /* Faux Pas en Direct — simulation, partie 2 : la partie.
     Une manche est faite de tours. Chaque tour : annonce, la suite montrée flèche par flèche au rythme du
     battement e.P, « À vous ! », puis chacun la refait pas à pas (un ordre [2, sens] = un pas). Le sens est
     celui du candidat : 0 vers l'écran géant (haut), 1 droite, 2 bas, 3 gauche ; une flèche vaut sens + 4
     quand c'est un piège (elle se fait dans le sens opposé). Pendant pas() et ordre(), le tick en cours de
     calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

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

  // --- La suite --------------------------------------------------------------------------------------
  function estPiege(v) { return v >= 4; }
  // Le pas juste pour la flèche v : son sens, ou le sens opposé pour un piège.
  function attendu(v) { return v >= 4 ? (v + 2) & 3 : v & 3; }
  // Battement (ticks par flèche montrée) et temps laissé pour chaque pas, au tour e.to.
  function battement(e) { var R = RYTHMES[e.ry]; return Math.max(R.Pmin, R.P0 - (e.to - 1)); }
  function fenetre(e) { var R = RYTHMES[e.ry]; return Math.max(R.Wmin, R.W0 - 3 * (e.to - 1)); }
  // Rang de la flèche affichée au tick k (−1 : aucune). Chaque flèche reste allumée les trois quarts de son
  // battement, puis l'écran s'éteint un instant : deux flèches pareilles de suite se voient bien deux fois.
  function blanc(P) { return Math.max(2, P >> 2); }
  function flecheMontree(e, k) {
    if (e.ph !== 1 || e.et !== 1 || k < e.ts) return -1;
    var i = Math.trunc((k - e.ts) / e.P);
    if (i >= e.L) return -1;
    return k - e.ts - i * e.P < e.P - blanc(e.P) ? i : -1;
  }

  // Une suite neuve à chaque tour, d'une flèche plus longue que la précédente. Jamais trois fois de suite le
  // même sens ; un piège n'est jamais la première flèche, ni deux fois de suite.
  function nouvelleSuite(e, alea) {
    var L = Math.min(LONGUEUR_MAX, LONGUEUR_DEPART + e.to - 1), sq = [], i, d;
    for (i = 0; i < L; i++) {
      d = alea(4);
      if (i >= 2 && (sq[i - 1] & 3) === d && (sq[i - 2] & 3) === d) d = (d + 1 + alea(3)) & 3;
      if (e.pg && i > 0 && sq[i - 1] < 4 && alea(100) < e.pg) d += 4;
      sq.push(d);
    }
    e.sq = sq; e.L = L;
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c;
    e.ca = e.mc[e.man];
    for (c = 0; c < CAMPS; c++) {
      e.vi[c] = e.ac[c] ? 1 : 0;
      e.pr[c] = 0; e.fi[c] = 0; e.dl[c] = 0; e.pk[c] = -100; e.pd[c] = -1; e.pv[c] = 0;
      e.fk[c] = 0; e.fd[c] = -1; e.tr[c] = 0; e.pj[c] = 0;
      e.rk[c] = 0; e.rt[c] = 0; e.re[c] = 0; e.rx[c] = 0;
    }
    for (var t = 0; t < CAMPS; t++) { e.ms[t] = 0; e.rb[t] = 0; }
    e.to = 0; e.sq = []; e.L = 0; e.P = 0; e.W = 0; e.et = 0; e.tx = 0; e.ix = -1; e.ts = 0; e.pf = -1;
    e.dec = 0; e.gt = -1; e.der = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k, alea) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    evenement(e, EV_MANCHE, e.man, 0, 0);
    nouveauTour(e, k, alea);
  }

  function nouveauTour(e, k, alea) {
    e.to++;
    nouvelleSuite(e, alea);
    e.P = battement(e); e.W = fenetre(e);
    e.et = 0; e.tx = k + ANNONCE; e.ix = -1; e.pf = -1;
    for (var c = 0; c < CAMPS; c++) { e.pr[c] = 0; e.fi[c] = 0; e.dl[c] = 0; }
    evenement(e, EV_TOUR, e.to, e.L, 0);
  }

  // « À vous ! » : chacun a le temps d'un pas, plus un temps de réflexion, pour faire le premier.
  function aVous(e, k) {
    var R = RYTHMES[e.ry];
    e.et = 3; e.ix = -1;
    for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c]) { e.pr[c] = 0; e.fi[c] = 0; e.dl[c] = k + e.W + R.premier; }
    evenement(e, EV_AVOUS, e.to, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function equipeEnJeu(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && e.eq[c] === t) return true; return false; }

  // Classement d'une équipe dans la manche : encore en jeu, puis meilleur tour réussi par l'un des siens,
  // puis pas justes de toute l'équipe.
  function classer(e) {
    for (var t = 0; t < CAMPS; t++) {
      e.rb[t] = 0;
      if (!equipePresente(e, t)) continue;
      var tr = 0, pj = 0, vi = 0;
      for (var c = 0; c < e.nc; c++) {
        if (!e.ac[c] || e.eq[c] !== t) continue;
        if (e.tr[c] > tr) tr = e.tr[c];
        pj += e.pj[c];
        if (e.vi[c]) vi = 1;
      }
      e.rb[t] = vi * 1000000 + tr * 1000 + Math.min(999, pj);
    }
  }
  function toursEquipe(e, t) {
    var tr = 0;
    for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t && e.tr[c] > tr) tr = e.tr[c];
    return tr;
  }

  // La manche se décide quand il ne reste qu'une équipe en jeu (ou plus aucune). Le classement est figé à ce
  // moment-là. En carrière, si le joueur est encore en jeu dans l'équipe gagnante, il peut continuer seul
  // (pour les étoiles) jusqu'à son premier faux pas ou la fin du temps.
  function verifier(e, k) {
    var n = 0, t = -1, u;
    for (u = 0; u < e.nt; u++) if (equipeEnJeu(e, u)) { n++; t = u; }
    if (!e.dec && n <= 1) {
      classer(e);
      e.dec = 1; e.gt = n ? t : -1;
      evenement(e, EV_GAGNE, e.gt, 0, 0);
      if (n === 1 && e.niv && e.vi[0] && e.eq[0] === t) evenement(e, EV_SEUL, 0, 0, 0);
    }
    if (e.dec && e.et !== 5 && !(e.niv && e.vi[0])) { e.et = 5; e.tx = k + DECISION; }
  }

  // Fin d'une manche : RANG_POINTS trophées par équipe devancée (à égalité, le même rang).
  function finirManche(e, k) {
    var t, u;
    if (!e.dec) classer(e);
    for (t = 0; t < CAMPS; t++) {
      e.rp[t] = 0;
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += toursEquipe(e, t);
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2; e.et = 6;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // --- Les pas -------------------------------------------------------------------------------------
  function tomber(e, c, dalle, cause, k) {
    e.vi[c] = 0; e.fk[c] = k; e.fd[c] = dalle; e.nch[c]++;
    evenement(e, EV_TRAPPE, c, dalle, cause);
  }

  // Un appui = un pas vers la dalle du sens d, puis retour au centre. Hors du temps où l'on refait la suite,
  // ou pour un candidat tombé ou qui a fini, l'appui ne fait rien.
  function faireUnPas(e, c, d, k) {
    if (e.ph !== 1 || e.et !== 3 || !e.vi[c] || e.fi[c]) return;
    var v = e.sq[e.pr[c]];
    e.pk[c] = k; e.pd[c] = d;
    if (d !== attendu(v)) {
      e.pv[c] = 0;
      tomber(e, c, d, v >= 4 && d === (v & 3) ? 3 : 1, k);
      return;
    }
    e.pv[c] = 1;
    e.pr[c]++; e.pj[c]++; e.npj[c]++; e.ms[e.eq[c]]++;
    if (v >= 4) e.npg[c]++;
    evenement(e, EV_PAS, c, d, v >= 4 ? 2 : 1);
    if (e.pr[c] < e.L) { e.dl[c] = k + e.W; return; }
    e.fi[c] = 1; e.tr[c]++; e.ntr[c]++;
    var premier = e.pf < 0 && !e.dec ? 1 : 0;
    if (e.pf < 0) e.pf = c;
    if (premier) e.npr[c]++;
    evenement(e, EV_FINI, c, premier, 0);
  }

  function pasManche(e, k, alea) {
    var c;
    if (k === e.tE && !e.dec) { e.der = 1; evenement(e, EV_DERNIER, 0, 0, 0); }
    if (e.et === 0) {
      if (k >= e.tx) { e.et = 1; e.ts = k; e.ix = 0; evenement(e, EV_FLECHE, 0, e.sq[0], 0); }
    } else if (e.et === 1) {
      var i = Math.trunc((k - e.ts) / e.P);
      if (i < e.L && i !== e.ix) { e.ix = i; evenement(e, EV_FLECHE, i, e.sq[i], 0); }
      if (k >= e.ts + e.L * e.P + ECART) aVous(e, k);
    } else if (e.et === 3) {
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && !e.fi[c] && k > e.dl[c]) tomber(e, c, 4, 2, k);
      verifier(e, k);
      if (e.et === 3) {
        var reste = false;
        for (c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && !e.fi[c]) reste = true;
        if (!reste) { e.et = 4; e.tx = k + BRAVO; evenement(e, EV_BRAVO, e.to, 0, 0); }
      }
    } else if (e.et === 4) {
      // Le temps écoulé, le tour qui vient de finir était le dernier.
      if (k >= e.tx) { if (k >= e.tE) finirManche(e, k); else nouveauTour(e, k, alea); }
    } else if (e.et === 5) {
      if (k >= e.tx) finirManche(e, k);
    }
  }

  // Places : coéquipiers côte à côte (par équipe, puis par numéro).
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
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: n <= 2 ? 2 : n <= 4 ? 4 : 8,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      ry: niv ? L.ry : 1, pg: niv ? L.pg : PIEGES_EN_LIGNE,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      to: 0, sq: [], L: 0, P: 0, W: 0, et: 0, tx: 0, ix: -1, ts: 0, pf: -1, dec: 0, gt: -1, der: 0,
      vi: z8(0), pr: z8(0), fi: z8(0), dl: z8(0), pk: z8(-100), pd: z8(-1), pv: z8(0), fk: z8(0), fd: z8(-1),
      tr: z8(0), pj: z8(0), npj: z8(0), ntr: z8(0), npg: z8(0), npr: z8(0), nch: z8(0),
      ms: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      rk: z8(0), rt: z8(0), re: z8(0), rx: z8(0), rh: 0,
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Plateaux des manches : la carrière impose le sien ; en ligne, trois plateaux différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le candidat 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des candidats : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 2) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] <= 3;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 2) faireUnPas(e, camp, o[1], k);
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e);
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k, alea); }
    else if (e.ph === 1) pasManche(e, k, alea);
    else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Pas justes d'une équipe (toutes manches) : départage les égalités.
  function justes(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.npj[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis tours réussis de toutes les manches, puis pas justes) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = justes(e, t), b = justes(e, u);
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
