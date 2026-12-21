  /* Passerelles de Verre — simulation, partie 2 : la partie.
     Grille : case = y × W + x, x de 0 (gauche) à W − 1 (droite), y de 0 (côté départ) à L − 1 (côté arrivée).
     Un funambule est au balcon de départ (pi = −1), sur la dalle pi du chemin sûr (0 à lp − 1), ou arrivé
     (pi = lp) : il ne se tient jamais sur une dalle piège (elle casse sous lui). Pendant pas() et ordre(), le
     tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }

  function evenement(e, type, a, b, c) {
    e.ne++;
    e.ev.push([e.ne, tick(e), type, a | 0, b | 0, c | 0]);
  }

  // Force d'un robot (1 à 5) ; un vrai joueur compte comme un robot moyen pour sa mémoire (s'il part, le
  // robot qui le remplace sait ce qu'il aurait su).
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] | 0 : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 3;
  }
  function profil(e, c) { return FORCES[forceDe(e, c) || 3]; }

  // --- Mémoire des funambules (dans l'état : un robot qui prend la place d'un joueur en hérite) -------------
  // Quatre mots de 30 dalles par funambule (120 dalles au plus).
  function connait(e, c, i) { return i < 0 || ((e.mm[c * 4 + ((i / 30) | 0)] >> (i % 30)) & 1) === 1; }
  function apprendre(e, c, i) { if (i >= 0) e.mm[c * 4 + ((i / 30) | 0)] |= 1 << (i % 30); }
  function oublierTout(e, c) { for (var j = 0; j < 4; j++) e.mm[c * 4 + j] = 0; }

  // --- La grille ------------------------------------------------------------------------------------------
  var BALCON = -1, ARRIVEE = -2, REFUS_VIDE = -3, REFUS_TROU = -4, PIEGE = 1000;
  // Case où se tient le funambule c (BALCON au départ).
  function caseDe(e, c) { var i = e.pi[c]; return i < 0 ? BALCON : i >= e.lp ? ARRIVEE : e.ch[i]; }
  // Où mène un saut depuis la position i du chemin (−1 : le balcon) dans la direction d : rang ≥ 0 d'une
  // dalle sûre, PIEGE + case d'une dalle piège intacte, BALCON, ARRIVEE, REFUS_VIDE (le vide, le bord,
  // une poutre) ou REFUS_TROU (une dalle déjà cassée).
  function cibleDepuis(e, i, d) {
    if (i >= e.lp) return REFUS_VIDE;
    if (i < 0) return d === HAUT ? 0 : REFUS_VIDE;              // du balcon, on n'entre que tout droit
    var q = e.ch[i], x = q % e.W, y = (q / e.W) | 0, nx = x + DX[d], ny = y + DY[d];
    if (ny < 0) return i === 0 && nx === e.cx ? BALCON : REFUS_VIDE;
    if (ny >= e.L) return i === e.lp - 1 ? ARRIVEE : REFUS_VIDE;
    if (nx < 0 || nx >= e.W) return REFUS_VIDE;
    var v = e.g[ny * e.W + nx];
    if (v >= 0) return v;
    if (v === -1) return PIEGE + ny * e.W + nx;
    return v === -3 ? REFUS_TROU : REFUS_VIDE;
  }
  function cible(e, c, d) { return cibleDepuis(e, e.pi[c], d); }
  // Direction qui mène de la position i à la position j (voisines sur le chemin) ; 0 si aucune.
  function directionVers(e, i, j) {
    for (var d = 1; d <= 4; d++) if (cibleDepuis(e, i, d) === (j >= e.lp ? ARRIVEE : j < 0 ? BALCON : j)) return d;
    return 0;
  }

  // Le chemin sûr de la manche : il part de la dalle du milieu de la rangée 0, monte ou va de côté (jamais
  // en arrière), ne touche jamais une de ses propres dalles sauf la précédente (une seule dalle sûre à côté
  // de chaque dalle, hors celle d'où l'on vient), et finit dès qu'il atteint la dernière rangée. Sa longueur
  // est tirée dans lo ; plusieurs essais, on garde le plus proche ; en dernier recours, le plus court chemin.
  var MARQ = [];
  function tracerUn(P, alea, voulu) {
    var W = P.W, L = P.L, m = P.masque, ch = [P.cx], pos = P.cx, dh = 0, i, d;
    for (i = 0; i < NG; i++) MARQ[i] = -1;
    MARQ[pos] = 0;
    var cand = [0, 0, 0], poids = [0, 0, 0];
    for (var pas = 0; pas < NG; pas++) {
      var x = pos % W, y = (pos / W) | 0;
      if (y === L - 1) return ch;
      var besoin = voulu - (ch.length + (L - 1 - y)), n = 0, total = 0;
      for (var k = 0; k < 3; k++) {
        d = k === 0 ? HAUT : k === 1 ? DROITE : GAUCHE;
        var nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || nx >= W || ny >= L) continue;
        var q = ny * W + nx;
        if (!m[q] || MARQ[q] >= 0) continue;
        var collee = false;
        for (var v = 1; v <= 4 && !collee; v++) {
          var vx = nx + DX[v], vy = ny + DY[v];
          if (vx < 0 || vx >= W || vy < 0 || vy >= L) continue;
          var r = vy * W + vx;
          if (r !== pos && MARQ[r] >= 0) collee = true;
        }
        if (collee) continue;
        var p = d === HAUT ? (besoin > 0 ? 30 : 100) : besoin > 0 ? (d === dh ? 170 : 90) : 8;
        cand[n] = d; poids[n] = p; n++; total += p;
      }
      if (!n) return null;
      var t = alea(total), choisi = cand[0];
      for (k = 0; k < n; k++) { if (t < poids[k]) { choisi = cand[k]; break; } t -= poids[k]; }
      pos = (y + DY[choisi]) * W + x + DX[choisi];
      MARQ[pos] = ch.length; ch.push(pos);
      if (choisi !== HAUT) dh = choisi;
    }
    return null;
  }
  // Plus court chemin (montée ou côté) : il ne touche jamais ses propres dalles (un raccourci existerait).
  function plusCourt(P) {
    var W = P.W, L = P.L, m = P.masque, prec = [], file = [P.cx], i, q;
    for (i = 0; i < NG; i++) prec[i] = -2;
    prec[P.cx] = -1;
    for (var t = 0; t < file.length; t++) {
      q = file[t];
      var x = q % W, y = (q / W) | 0;
      if (y === L - 1) { var ch = []; for (var r = q; r >= 0; r = prec[r]) ch.unshift(r); return ch; }
      for (var d = 1; d <= 4; d++) {
        if (d === BAS) continue;
        var nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || nx >= W || ny >= L) continue;
        var s = ny * W + nx;
        if (m[s] && prec[s] === -2) { prec[s] = q; file.push(s); }
      }
    }
    return [P.cx];
  }
  function tracer(e, alea, lo) {
    var P = PASSERELLES[e.ca], voulu = lo[0] + alea(lo[1] - lo[0] + 1), meilleur = null, ecart = 1e9;
    for (var essai = 0; essai < 80 && ecart; essai++) {
      var ch = tracerUn(P, alea, voulu);
      if (!ch) continue;
      var ec = ch.length < lo[0] ? lo[0] - ch.length : ch.length > lo[1] ? ch.length - lo[1] : 0;
      if (ec < ecart) { ecart = ec; meilleur = ch; }
    }
    return meilleur || plusCourt(P);
  }

  // Pose la passerelle de la manche : grille, chemin, dalles éteintes, aucun trou.
  function poserPasserelle(e, alea) {
    var P = PASSERELLES[e.ca], i;
    e.W = P.W; e.L = P.L; e.cx = P.cx;
    var lo = e.niv ? NIVEAUX[e.niv - 1].lo : LONGUEURS[e.n];
    var ch = tracer(e, alea, lo);
    for (i = 0; i < NG; i++) { e.g[i] = i < P.W * P.L ? (P.masque[i] ? -1 : -2) : -2; e.ch[i] = -1; e.li[i] = 0; e.lc[i] = 0; e.pr[i] = 0; }
    for (i = 0; i < ch.length; i++) { e.ch[i] = ch[i]; e.g[ch[i]] = i; }
    e.lp = ch.length;
  }

  // --- Sauts ----------------------------------------------------------------------------------------------
  function enJeu(e, c) { return !!e.ac[c] && !e.ar[c]; }
  function libre(e, c) { return enJeu(e, c) && !e.sf[c] && !e.tb[c]; }
  // Rappel : le chemin se rallume RAPPEL_DUREE ticks toutes les RAPPEL ticks de manche (si la manche en a).
  function rappelActif(e, k) { var rel = k - e.t0; return !!e.rp && e.ph === 1 && rel >= RAPPEL && rel % RAPPEL < RAPPEL_DUREE; }
  function prochainRappel(e, k) { if (!e.rp) return 1e6; var rel = k - e.t0; return RAPPEL - (rel % RAPPEL); }

  // Lance un saut (ou le refuse : vide, bord, trou). Un saut demandé en l'air est gardé (un seul) : il part à
  // l'atterrissage ; les suivants sont oubliés.
  function sauter(e, c, d, k) {
    var r = cible(e, c, d);
    if (r === REFUS_VIDE || r === REFUS_TROU) { e.nf[c]++; evenement(e, EV_REFUS, c, d, r === REFUS_TROU ? 2 : 1); return false; }
    e.sa[c] = k; e.sf[c] = k + SAUT; e.jd[c] = d; e.ns[c]++;
    evenement(e, EV_SAUT, c, d, 0);
    return true;
  }
  function demander(e, c, d, k) {
    if (e.ph !== 1 || !enJeu(e, c) || e.tb[c]) return;
    if (e.sf[c]) { if (!e.bf[c]) e.bf[c] = d; return; }
    sauter(e, c, d, k);
  }

  // Une dalle sûre foulée s'allume ; les robots qui regardent devant eux la retiennent.
  function poser(e, c, i, k, alea) {
    e.pi[c] = i;
    apprendre(e, c, i);
    e.li[i] = k + ALLUME; e.lc[i] = c;
    var premier = 0;
    if (!e.pr[i]) { e.pr[i] = c + 1; e.no[c]++; premier = 1; }
    if (i > e.mx[c]) { e.mx[c] = i; e.mk[c] = k; }
    evenement(e, EV_POSE, c, i, premier);
    for (var o = 0; o < e.nc; o++) {
      if (o === c || !enJeu(e, o) || connait(e, o, i)) continue;
      var ec = i - e.pi[o];
      if (ec >= 1 && ec <= 3 && alea(100) < profil(e, o).vo) apprendre(e, o, i);
    }
  }
  function tomber(e, c, q, k, casse) {
    if (casse) { e.g[q] = -3; e.nk[c]++; }
    e.tb[c] = k + CHUTE; e.tc[c] = q; e.bf[c] = 0; e.nr[c]++; e.nrt[c]++;
    evenement(e, EV_CASSE, c, q, casse ? 1 : 0);
  }
  function atterrir(e, c, k, alea) {
    var d = e.jd[c], r = cible(e, c, d);
    e.sf[c] = 0;
    if (r >= PIEGE) { tomber(e, c, r - PIEGE, k, true); return; }
    if (r === REFUS_TROU) {
      // La dalle visée a cassé sous un autre pendant le saut : on passe par le trou.
      var i = e.pi[c], q = e.ch[i], nx = q % e.W + DX[d], ny = ((q / e.W) | 0) + DY[d];
      tomber(e, c, ny * e.W + nx, k, false); return;
    }
    if (r === BALCON) { e.pi[c] = -1; }
    else if (r === ARRIVEE) { e.pi[c] = e.lp; e.ar[c] = k; e.mx[c] = e.lp; e.mk[c] = k; e.bf[c] = 0; return; }
    else if (r >= 0) poser(e, c, r, k, alea);
    // Réaction du robot avant son saut suivant.
    var pf = profil(e, c);
    e.rw[c] = k + pf.reac + alea(3);
    var b = e.bf[c];
    if (b) { e.bf[c] = 0; sauter(e, c, b, k); }
  }
  function revenir(e, c, k, alea) {
    e.tb[c] = 0; e.pi[c] = -1; e.hs[c] = 0;
    e.rw[c] = k + profil(e, c).reac + 4 + alea(4);
    evenement(e, EV_RETOUR, c, 0, 0);
  }

  // Places des arrivés de ce tick (à égalité, la même place) ; le premier arrivé lance les dix dernières secondes.
  function arrivees(e, k) {
    var c, b, nouv = 0, reste = 0;
    for (c = 0; c < e.nc; c++) if (e.ac[c] && e.ar[c] === k) nouv++;
    if (!nouv) return;
    for (c = 0; c < e.nc; c++) {
      if (e.ac[c] && !e.ar[c]) reste++;
      if (!e.ac[c] || e.ar[c] !== k) continue;
      var pl = 1;
      for (b = 0; b < e.nc; b++) if (b !== c && e.ac[b] && e.ar[b] && e.ar[b] < k) pl++;
      e.pl[c] = pl;
      evenement(e, EV_ARRIVEE, c, pl, 0);
    }
    if (!e.pa) { e.pa = k; if (e.tE > k + APRES_PREMIER) e.tE = k + APRES_PREMIER; }
    if (!reste && e.tE > k + TOUS_ARRIVES) e.tE = k + TOUS_ARRIVES;
  }

  function traversee(e, k, alea) {
    var c, rel = k - e.t0;
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c] || !e.tb[c]) continue;
      if (k >= e.tb[c]) revenir(e, c, k, alea);
      else if (k === e.tb[c] - CHUTE + FILET) evenement(e, EV_FILET, c, 0, 0);
    }
    for (c = 0; c < e.nc; c++) if (e.ac[c] && e.sf[c] && k >= e.sf[c]) atterrir(e, c, k, alea);
    arrivees(e, k);
    // Rappel : chacun retient quelques dalles devant lui.
    if (e.rp && rel >= RAPPEL && rel % RAPPEL === 0) {
      evenement(e, EV_RAPPEL, (rel / RAPPEL) | 0, 0, 0);
      for (c = 0; c < e.nc; c++) {
        if (!enJeu(e, c)) continue;
        var pf = profil(e, c), n = pf.rc + alea(pf.rv + 1);
        for (var i = e.pi[c] + 1; i <= e.pi[c] + n && i < e.lp; i++) apprendre(e, c, i);
      }
    }
  }

  // --- Manches -------------------------------------------------------------------------------------
  // Le chemin montré (à la fin du compte à rebours) : chacun en retient le début, d'autant mieux qu'il a été
  // montré longtemps.
  function retenirChemin(e, alea) {
    for (var c = 0; c < CAMPS; c++) {
      oublierTout(e, c);
      if (!e.ac[c]) continue;
      var pf = profil(e, c), n = Math.trunc((pf.mem + alea(pf.memv + 1)) * e.vu / VU);
      for (var i = 0; i < n && i < e.lp; i++) apprendre(e, c, i);
    }
  }
  function preparerManche(e, k) {
    var c, alea = TR.aleaDe(e);
    e.ca = e.mc[e.man];
    poserPasserelle(e, alea);
    for (c = 0; c < CAMPS; c++) {
      e.pi[c] = -1; e.sa[c] = 0; e.sf[c] = 0; e.jd[c] = 0; e.bf[c] = 0; e.tb[c] = 0; e.tc[c] = 0;
      e.ar[c] = 0; e.pl[c] = 0; e.mx[c] = -1; e.mk[c] = 0; e.nr[c] = 0; e.rw[c] = 0; e.hs[c] = 0;
    }
    for (c = 0; c < CAMPS; c++) oublierTout(e, c);
    e.pa = 0; e.ph = 0; e.tf = k + e.vu; e.tE = 0;
  }

  function commencerManche(e, k, alea) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    retenirChemin(e, alea);
    for (var c = 0; c < e.nc; c++) e.rw[c] = k + profil(e, c).reac + alea(6);
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  // Avancée d'un funambule pas encore arrivé : sa dalle la plus avancée de la manche (une chute ne l'efface
  // pas), atteinte le plus tôt ; à égalité parfaite, la même place.
  function devantSurPasserelle(e, b, c) {
    if (e.ar[b] || e.ar[c]) return e.ar[b] && (!e.ar[c] || e.ar[b] < e.ar[c]);
    return e.mx[b] > e.mx[c] || (e.mx[b] === e.mx[c] && e.mx[b] >= 0 && e.mk[b] < e.mk[c]);
  }
  // Fin d'une manche : places (les arrivés dans l'ordre d'arrivée, puis les autres selon leur avancée),
  // somme des places de chaque équipe (moins, c'est mieux), RANG_POINTS trophées par équipe moins bien placée.
  function finirManche(e, k) {
    var c, b, t, u;
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c] || e.ar[c]) continue;
      var pl = 1;
      for (b = 0; b < e.nc; b++) if (b !== c && e.ac[b] && devantSurPasserelle(e, b, c)) pl++;
      e.pl[c] = pl;
    }
    for (t = 0; t < CAMPS; t++) { e.rp2[t] = 0; e.rb[t] = 0; }
    for (c = 0; c < e.nc; c++) if (e.ac[c]) { e.rb[e.eq[c]] += e.pl[c]; e.sp[c] += e.pl[c]; if (e.pl[c] === 1) e.nv[c]++; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] > e.rb[t]) e.rp2[t]++;
      e.rp2[t] *= RANG_POINTS;
      e.pt[t] += e.rp2[t]; e.tt[t] += e.rb[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Places au balcon de départ (pour le dessin) : coéquipiers côte à côte.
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
    var zg = function (v) { var l = []; for (var j = 0; j < NG; j++) l.push(v); return l; };
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE, vu: niv ? L.vu : VU, rp: niv ? L.rp : 1,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, pa: 0,
      W: 5, L: 11, cx: 2, lp: 0, g: zg(-2), ch: zg(-1), li: zg(0), lc: zg(0), pr: zg(0),
      pi: z8(-1), sa: z8(0), sf: z8(0), jd: z8(0), bf: z8(0), tb: z8(0), tc: z8(0),
      ar: z8(0), pl: z8(0), mx: z8(-1), mk: z8(0), nr: z8(0),
      pt: z8(0), tt: z8(0), rp2: z8(0), rb: z8(0),
      nrt: z8(0), sp: z8(0), nv: z8(0), ns: z8(0), nk: z8(0), no: z8(0), nf: z8(0),
      rw: z8(0), hs: z8(0), mm: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Passerelles des manches : la carrière impose la sienne ; en ligne, trois passerelles différentes.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le funambule 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des funambules : au hasard.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 2) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 1 && o[1] <= 4;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 2) demander(e, camp, o[1], k);
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e);
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k, alea); }
    else if (e.ph === 1) {
      traversee(e, k, alea);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Chutes d'une équipe (toutes manches) : départage les égalités.
  function chutesEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.nrt[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis somme des places de toutes les manches, puis chutes) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] < e.tt[u] ? 1 : -1;
    var a = chutesEquipe(e, t), b = chutesEquipe(e, u);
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
