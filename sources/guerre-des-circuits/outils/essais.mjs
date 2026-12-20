// Guerre des Circuits : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent un circuit en pleine manche où tous les drones sont de vrais joueurs immobiles,
// sans surtension, sans balayage ni fin de manche, placent les drones à la main, puis font avancer le temps
// (et bouger les drones avec de vrais ordres). Les derniers font jouer des robots : chemins, équité, forces,
// carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV, CELL = O.CELL;

  // Un circuit en pleine manche : rien ne tombe du ciel, aucun balayage, pas de fin.
  // actifs : les drones gardés (les autres sont retirés du circuit : ils ne peignent rien).
  function circuit(mode, carte = 'carrefour', actifs = [0]) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tE = 1e9; e.bn = 1e9; e.bo = -1;
    for (let i = 0; i < e.sk.length; i++) { e.sp[i] = 0; e.sk[i] = 1e9; }
    // Tous les drones loin, sur une ligne du bord (ils ne touchent rien) ; on les place ensuite un par un.
    for (let c = 0; c < e.nc; c++) { placer(e, c, -e.HS + 300 + c * 700, -e.HS + 300); if (!actifs.includes(c)) e.ac[c] = 0; }
    return s;
  }
  function placer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.su[c] = 0; }
  const centre = (e, i) => (2 * i - e.G + 1) * (CELL >> 1);
  const cell = (e, i, j) => e.g[j * e.G + i];
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;

  // Une bande libre : ligne j et colonnes i0 … i0 + l − 1, avec `marge` lignes libres de part et d'autre
  // (aucun composant ni socle), assez loin du bord pour qu'un drone y file tout droit.
  function bandeLibre(e, l, marge) {
    const pl = O.plateauDe(e), G = e.G;
    for (let j = marge + 1; j < G - marge - 1; j++) {
      for (let i0 = 2; i0 + l < G - 2; i0++) {
        let bon = true;
        for (let dj = -marge; dj <= marge && bon; dj++) for (let i = i0 - 2; i < i0 + l + 2 && bon; i++) if (pl.t[(j + dj) * G + i] !== 0) bon = false;
        if (bon) return { j, i0 };
      }
    }
    return null;
  }
  // Le premier circuit (dans l'ordre des cartes) qui a une bande libre de l cellules, marge comprise.
  function trouver(mode, l, marge, actifs) {
    for (const carte of O.CARTES) {
      const s = circuit(mode, carte, actifs), b = bandeLibre(s.etat, l, marge);
      if (b) return { s, e: s.etat, b, carte };
    }
    return { s: null, e: null, b: null, carte: '' };
  }
  // Largeur de la trace dans la colonne i (cellules à la couleur de c autour de la ligne j).
  function largeur(e, c, i, j) {
    let n = 0;
    for (let jj = 0; jj < e.G; jj++) if (cell(e, i, jj) === c + 1) n++;
    return n;
  }

  // Trace : un drone qui file tout droit laisse une bande de 3 cellules de large.
  {
    const { s, e, b } = trouver('duel', 14, 2);
    if (!b) probleme('trace', 'aucune bande libre sur les circuits à deux');
    else {
      placer(e, 0, centre(e, b.i0), centre(e, b.j));
      attendre(s, 1, [o(0, 1, 100, 0)]);
      while (e.px[0] < centre(e, b.i0 + 11)) s.avancer([]);
      const l = largeur(e, 0, b.i0 + 6, b.j), avant = e.cc[0];
      if (l !== 3) probleme('trace', `largeur ${l} cellules au lieu de 3`);
      else if (e.cn[0] !== e.cc[0] || e.cc[0] < 30) probleme('trace', `comptes : équipe ${e.cn[0]}, drone ${e.cc[0]}`);
      else {
        // Repasser sur sa propre couleur ne compte rien de plus.
        placer(e, 0, centre(e, b.i0 + 2), centre(e, b.j));
        attendre(s, 20, [o(0, 1, 100, 0)]);
        if (e.cc[0] !== avant || largeur(e, 0, b.i0 + 6, b.j) !== 3) probleme('trace', `en repassant sur sa trace : ${avant} → ${e.cc[0]} cellules`);
        else ok(`trace : une bande de 3 cellules de ${CELL / 1000} m derrière le drone, comptée à l'équipe et au drone`);
      }
    }
  }

  // Recouvrir : la trace d'un drone recouvre celle d'un adversaire ; ses propres comptes montent, ceux de
  // l'autre baissent, une fois l'évènement « repris » par seconde au plus.
  {
    const { s, e, b } = trouver('duel', 14, 2);
    const G = e.G;
    for (let dj = -2; dj <= 2; dj++) for (let i = b.i0; i < b.i0 + 14; i++) {
      const n = (b.j + dj) * G + i;
      e.g[n] = 2; e.cn[1]++; e.cc[1]++;
    }
    const avant1 = e.cc[1];
    placer(e, 0, centre(e, b.i0), centre(e, b.j));
    attendre(s, 1, [o(0, 1, 100, 0)]);
    while (e.px[0] < centre(e, b.i0 + 11)) s.avancer([]);
    const repris = e.rv[0], ev = evenements(e, EV.RECOUVRE);
    if (largeur(e, 0, b.i0 + 6, b.j) !== 3) probleme('recouvrir', `largeur reprise : ${largeur(e, 0, b.i0 + 6, b.j)}`);
    else if (e.cc[1] !== avant1 - repris || e.cn[1] !== e.cc[1] || repris < 30) probleme('recouvrir', `cellules reprises ${repris}, adversaire ${avant1} → ${e.cc[1]}`);
    else if (!ev.length || ev[0][3] !== 0 || ev[0][4] !== 1 || ev.length > 2) probleme('recouvrir', `évènements ${JSON.stringify(ev)}`);
    else ok(`recouvrir : la trace prend la couleur de l'adversaire (${repris} cellules reprises), ses comptes baissent d'autant`);
  }

  // Repeindre sur place : un drone immobile reprend les cellules qu'un adversaire vient de peindre sous lui,
  // mais sans évènement « repris » (ni conseil, ni « Repris ! », ni bip pour un joueur qui ne joue pas).
  {
    const { s, e, b } = trouver('duel', 14, 2);
    const G = e.G;
    placer(e, 0, centre(e, b.i0 + 5), centre(e, b.j));
    attendre(s, 3);
    for (let dj = -2; dj <= 2; dj++) for (let i = b.i0 + 2; i < b.i0 + 9; i++) {
      const n = (b.j + dj) * G + i, v = e.g[n];
      if (v === 1) { e.cn[e.eq[0]]--; e.cc[0]--; }
      if (v !== 2) { e.g[n] = 2; e.cn[1]++; e.cc[1]++; }
    }
    const avant = e.cc[0], k0 = tick(e);
    attendre(s, 10);
    const ev = evenements(e, EV.RECOUVRE).filter((v) => v[1] >= k0);
    if (e.cc[0] <= avant) probleme('repeindre sur place', `le drone immobile n'a rien repris (${avant} → ${e.cc[0]})`);
    else if (ev.length) probleme('repeindre sur place', `évènement « repris » pour un drone immobile : ${JSON.stringify(ev)}`);
    else ok(`repeindre sur place : le drone immobile reprend ses ${e.cc[0] - avant} cellules sans évènement « repris »`);
  }

  // Coéquipiers : la trace d'un drone ne recouvre jamais celle de son coéquipier.
  {
    const { s, e, b } = trouver('equipes', 14, 2), G = e.G;
    const ami = e.eq.findIndex((t, c) => c > 0 && c < e.nc && t === e.eq[0]);
    for (let dj = -2; dj <= 2; dj++) for (let i = b.i0; i < b.i0 + 14; i++) { e.g[(b.j + dj) * G + i] = ami + 1; e.cn[e.eq[ami]]++; e.cc[ami]++; }
    const avant = e.cc[ami], equipe = e.cn[e.eq[0]];
    placer(e, 0, centre(e, b.i0), centre(e, b.j));
    attendre(s, 1, [o(0, 1, 100, 0)]);
    while (e.px[0] < centre(e, b.i0 + 11)) s.avancer([]);
    if (e.cc[ami] !== avant || e.cn[e.eq[0]] < equipe || e.rv[0]) probleme('coéquipiers', `coéquipier ${avant} → ${e.cc[ami]}, repris ${e.rv[0]}`);
    else ok('coéquipiers : même couleur, la trace de l\'un ne remplace pas celle de l\'autre');
  }

  // Les drones se traversent : pas de bousculade, pas de charge (règle refusée), chacun garde sa vitesse.
  {
    const { s, e, b } = trouver('duel', 16, 2, [0, 1]);
    placer(e, 0, centre(e, b.i0), centre(e, b.j)); placer(e, 1, centre(e, b.i0 + 15), centre(e, b.j));
    attendre(s, 1, [o(0, 1, 100, 0), o(1, 1, -100, 0)]);
    // L'inertie amène la vitesse à un palier (un peu sous VMAX, par arrondi entier) : on vérifie que ce palier
    // ne bouge plus pendant tout le croisement, et que les deux drones vont aussi vite l'un que l'autre.
    let pire = 0, v0 = 0;
    for (let i = 0; i < 40; i++) {
      s.avancer([]);
      if (i === 14) v0 = e.vx[0];
      if (i > 14) pire = Math.max(pire, Math.abs(e.vx[0] - v0), Math.abs(e.vx[1] + v0), Math.abs(e.vy[0]), Math.abs(e.vy[1]));
    }
    if (pire > 0 || v0 < O.VMAX - 5 || e.px[0] <= e.px[1]) probleme('drones', `croisement : palier ${v0}, écart de vitesse ${pire}, positions ${e.px[0]} et ${e.px[1]}`);
    else ok('drones : ils se croisent sans se bousculer, à pleine vitesse (aucune charge)');
  }

  // Processeur : un drone posé dessus le pirate au bout d'une seconde ; la couleur file le long de son réseau
  // de pistes ; il se recharge 10 s ; quitter le socle remet le compte à zéro.
  {
    const s = circuit('chacun4', 'carrefour', [0, 1]), e = s.etat, pl = O.plateauDe(e);
    let p = 0;
    for (let q = 1; q < pl.procs.length; q++) if (pl.procs[q].net.length > pl.procs[p].net.length) p = q;
    const pr = pl.procs[p], k0 = tick(e);
    placer(e, 0, pr.x, pr.y);
    attendre(s, O.PROC_TEMPS - 1);
    const tot = e.xo[p];
    s.avancer([]);
    const pir = evenements(e, EV.PIRATE).pop(), kp = pir ? pir[1] : -1;
    attendre(s, Math.ceil(pr.net.length / O.PROC_VITESSE) + 2);
    let manque = 0;
    for (const n of pr.net) if (e.g[n] !== 1) manque++;
    if (tot !== 0) probleme('processeur', 'piraté avant une seconde');
    else if (!pir || pir[3] !== 0 || pir[4] !== p || kp - k0 !== O.PROC_TEMPS - 1 || e.xo[p] !== 1 || e.nh[0] !== 1) probleme('processeur', `évènement ${JSON.stringify(pir)}, pirate ${e.xo[p]}`);
    else if (manque) probleme('processeur', `${manque} cellules du réseau (${pr.net.length}) restent sans couleur`);
    else if (e.pp[0] !== pr.net.length) probleme('processeur', `cellules comptées au réseau : ${e.pp[0]} sur ${pr.net.length}`);
    else {
      // Recharge : le drone reste posé, un autre arrive ; personne ne le pirate avant 10 s.
      placer(e, 1, pr.x + 100, pr.y);
      let avantPret = 0;
      while (tick(e) < kp + O.PROC_RECHARGE) { s.avancer([]); if (e.xo[p] !== 1) avantPret++; }
      // Prêt : le premier à rester une seconde de plus le reprend (le drone 0 et le drone 1 recommencent à zéro).
      placer(e, 0, -e.HS + 300, -e.HS + 300);
      attendre(s, O.PROC_TEMPS + 1);
      const repris = e.xo[p] === 2 && evenements(e, EV.PROC_PRET).length > 0;
      // Contestation : le drone 0 reste 15 ticks, sort, revient : il lui faut de nouveau une seconde entière.
      const s2 = circuit('chacun4'), e2 = s2.etat;
      placer(e2, 0, pr.x, pr.y); attendre(s2, 15);
      placer(e2, 0, pr.x + 2 * O.PAD, pr.y); attendre(s2, 1);
      placer(e2, 0, pr.x, pr.y); attendre(s2, 15);
      const pasEncore = e2.xo[p] === 0;
      attendre(s2, 6);
      if (avantPret) probleme('recharge', `processeur repris pendant la recharge (${avantPret} ticks)`);
      else if (!repris) probleme('recharge', `après la recharge : pirate ${e.xo[p]}`);
      else if (!pasEncore || e2.xo[p] !== 1) probleme('processeur', `compte non remis à zéro en sortant du socle (pirate ${e2.xo[p]})`);
      else ok(`processeur : piraté après ${O.PROC_TEMPS / 20} s posé dessus, ${pr.net.length} cellules colorées le long des pistes en ${(Math.ceil(pr.net.length / O.PROC_VITESSE) / 20).toFixed(2)} s, recharge de ${O.PROC_RECHARGE / 20} s, compte remis à zéro en sortant`);
    }
  }

  // Surtension : la ramasser élargit la trace à 9 cellules pendant 4 s, puis elle redevient de 3.
  {
    const { s, e, b } = trouver('chacun8', 24, 5);
    if (!b) probleme('surtension', 'aucune bande assez large');
    else {
      e.fl |= O.F_SURT;
      e.sp[0] = 1; e.sx[0] = centre(e, b.i0 + 3); e.sy[0] = centre(e, b.j); e.sk[0] = tick(e) + 200;
      placer(e, 0, centre(e, b.i0), centre(e, b.j));
      attendre(s, 1, [o(0, 1, 100, 0)]);
      while (e.px[0] < centre(e, b.i0 + 12)) s.avancer([]);
      const pris = evenements(e, EV.SURT).pop(), l = largeur(e, 0, b.i0 + 9, b.j);
      const k0 = pris ? pris[1] : 0;
      // On le ramène pour la fin : sa trace doit être revenue à 3 cellules.
      while (tick(e) < k0 + O.SURT + 2) s.avancer([]);
      const fin = evenements(e, EV.SURT_FIN).pop();
      for (let jj = 0; jj < e.G; jj++) for (let ii = 0; ii < e.G; ii++) if (e.g[jj * e.G + ii] > 0) { e.cn[e.eq[e.g[jj * e.G + ii] - 1]]--; e.cc[e.g[jj * e.G + ii] - 1]--; e.g[jj * e.G + ii] = 0; }
      placer(e, 0, centre(e, b.i0), centre(e, b.j));
      attendre(s, 1, [o(0, 1, 100, 0)]);
      while (e.px[0] < centre(e, b.i0 + 12)) s.avancer([]);
      const apres = largeur(e, 0, b.i0 + 8, b.j);
      if (!pris || pris[3] !== 0 || e.ns[0] !== 1 || e.sp[0] !== 0) probleme('surtension', `ramassée ? ${JSON.stringify(pris)}`);
      else if (l !== 9) probleme('surtension', `largeur ${l} cellules au lieu de 9`);
      else if (!fin || fin[1] !== k0 + O.SURT || apres !== 3) probleme('surtension', `fin ${JSON.stringify(fin)}, largeur ensuite ${apres}`);
      else ok(`surtension : trace de 9 cellules (trois fois plus large) pendant ${O.SURT / 20} s, puis de nouveau 3`);
    }
  }

  // Balayage : une bande est annoncée 2 s (rien n'est effacé), puis le faisceau la traverse en
  // ${O.BAL_PASSAGE} ticks et l'efface ; le reste du circuit ne change pas.
  {
    const s = circuit('chacun4', 'carrefour', []), e = s.etat, G = e.G;
    let total = 0;
    for (let n = 0; n < G * G; n++) if (e.g[n] === 0) { const c = n % 4; e.g[n] = c + 1; e.cn[c]++; e.cc[c]++; total++; }
    e.fl |= O.F_BAL; e.bn = tick(e);
    attendre(s, 1);
    const an = evenements(e, EV.BAL_ANNONCE).pop();
    let efface = 0;
    for (let i = 0; i < O.BAL_ANNONCE - 2; i++) s.avancer([]);
    for (let n = 0; n < G * G; n++) if (e.g[n] === 0) efface++;
    while (e.bo >= 0) s.avancer([]);
    let dans = 0, hors = 0, rest = 0;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const v = e.g[j * G + i];
      const bande = an && (an[3] === 0 ? j : i) >= an[4] && (an[3] === 0 ? j : i) < an[4] + O.largeurBande(G);
      if (bande && v > 0) rest++;
      if (bande && v === 0 && O.plateauDe(e).t[j * G + i] === 0) dans++;
      if (!bande && v === 0 && O.plateauDe(e).t[j * G + i] === 0) hors++;
    }
    const fin = evenements(e, EV.BAL_FIN).pop();
    if (!an) probleme('balayage', 'pas d\'annonce');
    else if (efface) probleme('balayage', `${efface} cellules effacées pendant l'annonce`);
    else if (rest || hors || !dans || !fin || fin[3] !== dans) probleme('balayage', `bande : ${dans} effacées, ${rest} restées ; hors bande : ${hors} effacées ; fin ${JSON.stringify(fin)}`);
    else ok(`balayage : bande de ${O.largeurBande(G)} cellules annoncée ${O.BAL_ANNONCE / 20} s, puis effacée en ${(O.BAL_PASSAGE / 20).toFixed(1)} s (${dans} cellules), le reste ne change pas`);
  }

  // Points : chaque seconde, chaque équipe marque sa part du circuit en millièmes.
  {
    const s = circuit('chacun4'), e = s.etat, G = e.G;
    let mis = 0;
    for (let n = 0; n < G * G && mis < Math.trunc(e.P / 4); n++) if (e.g[n] === 0) { e.g[n] = 1; e.cn[0]++; e.cc[0]++; mis++; }
    while ((tick(e) - e.t0) % 20 !== 0) s.avancer([]);
    const m0 = e.ms[0], m1 = e.ms[1];
    s.avancer([]);
    const attendu = Math.floor(e.cn[0] * 1000 / e.P);
    if (e.ms[0] - m0 !== attendu || e.ms[1] !== m1) probleme('points', `+${e.ms[0] - m0} (attendu ${attendu}), autre équipe +${e.ms[1] - m1}`);
    else ok(`points : chaque seconde, la part de l'équipe en millièmes (${mis} cellules sur ${e.P} → ${attendu})`);
  }

  // En ligne : 3 manches, et la dernière ne compte pas double (règle refusée) : mêmes trophées à chaque manche.
  {
    const s = new TR.Simulation(sim, 77, { mode: 'chacun4', camps: 4, ctl: [2, 2, 2, 2] }), e = s.etat;
    const parManche = [];
    let vu = -1;
    while (!s.resultat && s.k() < 30000) {
      s.avancer([]);
      const f = evenements(e, EV.FIN_MANCHE).pop();
      if (f && f[0] !== vu) { vu = f[0]; parManche.push(e.rp.slice(0, 4).sort((a, b) => b - a).join(',')); }
    }
    const max = parManche.map((l) => Math.max(...l.split(',').map(Number)));
    if (parManche.length !== 3) probleme('manches', `${parManche.length} manches au lieu de 3`);
    else if (new Set(max).size !== 1 || max[0] !== 3 * O.RANG_POINTS) probleme('manches', `trophées par manche : ${parManche.join(' / ')}`);
    else ok(`manches : 3 manches, trophées ${parManche.join(' / ')} (la dernière ne compte pas double)`);
  }

  // Circuits : symétriques (les huit symétries du carré), départs libres et à égale distance du milieu, tout le
  // cuivre atteignable (chaque cellule à peindre est à portée de pinceau d'une place où un drone tient, reliée à
  // tous les départs), chaque socle de processeur atteignable.
  {
    const faux = [];
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const s = new TR.Simulation(sim, 99, { mode, carte, camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const pl = O.plateauDe(e), G = e.G, nom = `${carte} à ${n}`;
        let asym = 0;
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
          const v = pl.t[j * G + i];
          if (v !== pl.t[i * G + j] || v !== pl.t[j * G + (G - 1 - i)] || v !== pl.t[(G - 1 - j) * G + i]) asym++;
        }
        if (asym) faux.push(`${nom} : ${asym} cellules sans leur symétrique`);
        // Places à la demi-cellule où le drone tient.
        const m = 2 * G - 1, pas = CELL >> 1, X = (a) => (a - (G - 1)) * pas;
        const tient = new Uint8Array(m * m), atteint = new Uint8Array(m * m);
        for (let b = 0; b < m; b++) for (let a = 0; a < m; a++) tient[b * m + a] = O.libre(pl, X(a), X(b), O.PR) ? 1 : 0;
        const r = Math.trunc(O.DEPART * e.HS / 1000), dep = [];
        for (let c = 0; c < n; c++) {
          const [x, y] = O.caseDepart(e, e.sd[c]), d = Math.round(Math.sqrt(x * x + y * y));
          if (!O.libre(pl, x, y, O.PR + 100)) faux.push(`${nom} : départ ${c} contre un composant`);
          if (Math.abs(d - r) > 20) faux.push(`${nom} : départ ${c} à ${d} du milieu (et non ${r})`);
          for (const pr of pl.procs) if (Math.max(Math.abs(x - pr.x), Math.abs(y - pr.y)) < O.PAD + O.PR) faux.push(`${nom} : départ ${c} sur un socle`);
          dep.push([x, y]);
        }
        // Remplissage depuis le premier départ (place la plus proche).
        const proche = (x, y) => Math.min(m - 1, Math.max(0, Math.round(x / pas) + (G - 1)));
        const a0 = proche(dep[0][0]), b0 = proche(dep[0][1]);
        if (!tient[b0 * m + a0]) faux.push(`${nom} : place du premier départ bloquée`);
        const pile = [b0 * m + a0]; atteint[b0 * m + a0] = 1;
        while (pile.length) {
          const u = pile.pop(), ua = u % m, ub = (u - ua) / m;
          for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const va = ua + da, vb = ub + db, v = vb * m + va;
            if (va < 0 || vb < 0 || va >= m || vb >= m || atteint[v] || !tient[v]) continue;
            atteint[v] = 1; pile.push(v);
          }
        }
        for (let c = 1; c < n; c++) if (!atteint[proche(dep[c][1]) * m + proche(dep[c][0])]) faux.push(`${nom} : départ ${c} coupé du départ 0`);
        let horsPortee = 0;
        for (let j = 0; j < G && horsPortee < 4; j++) for (let i = 0; i < G && horsPortee < 4; i++) {
          if (pl.t[j * G + i] !== 0) continue;
          const cx = centre(e, i), cy = centre(e, j);
          let vu = false;
          for (let b = Math.max(0, 2 * j - 3); b <= Math.min(m - 1, 2 * j + 3) && !vu; b++) for (let a = Math.max(0, 2 * i - 3); a <= Math.min(m - 1, 2 * i + 3) && !vu; a++) {
            const dx = X(a) - cx, dy = X(b) - cy;
            if (atteint[b * m + a] && dx * dx + dy * dy <= O.RB * O.RB) vu = true;
          }
          if (!vu) { horsPortee++; faux.push(`${nom} : cellule (${i}, ${j}) hors de portée`); }
        }
        for (let p = 0; p < pl.procs.length; p++) {
          const pr = pl.procs[p], a = proche(pr.x), b = proche(pr.y);
          if (!atteint[b * m + a]) faux.push(`${nom} : socle ${p} inaccessible`);
        }
        if (pl.procs.length < 4) faux.push(`${nom} : ${pl.procs.length} processeurs`);
      }
    }
    if (faux.length) probleme('circuits', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`circuits : ${O.CARTES.length} circuits à 2, 4 et 8, symétriques, départs libres, hors des socles et à égale distance du milieu, tout le cuivre et chaque socle à portée`);
  }

  // Chemins des robots : sur chaque circuit, un robot seul (les autres drones, de vrais joueurs immobiles, à
  // leur place) peint au moins 30 % du circuit en 50 s, pirate au moins un processeur, et ne reste jamais plus
  // de 2 s à pousser contre un composant.
  {
    const faux = [];
    let pireBloque = 0, moinsPeint = 100;
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        for (const robot of n === 8 ? [0, 3] : [0]) {
          const ctl = new Array(n).fill(0); ctl[robot] = 2;
          const s = new TR.Simulation(sim, 31 + robot, { mode, carte, camps: n, ctl }), e = s.etat;
          while (e.ph !== 1) s.avancer([]);
          e.tE = e.t0 + 1000; e.bn = 1e9;
          let bloque = 0, max = 0, x = e.px[robot], y = e.py[robot];
          while (e.ph === 1) {
            s.avancer([]);
            const d = Math.abs(e.px[robot] - x) + Math.abs(e.py[robot] - y);
            if ((e.jx[robot] || e.jy[robot]) && d < 15) bloque++; else bloque = 0;
            if (bloque > max) max = bloque;
            x = e.px[robot]; y = e.py[robot];
          }
          const part = Math.round(e.mx[e.eq[robot]] / 10);
          if (max > pireBloque) pireBloque = max;
          if (part < moinsPeint) moinsPeint = part;
          if (max > 40) faux.push(`${carte} à ${n} (place ${robot}) : bloqué ${(max / 20).toFixed(1)} s`);
          if (part < 30) faux.push(`${carte} à ${n} (place ${robot}) : ${part} % du circuit seulement`);
          if (!e.nh[robot]) faux.push(`${carte} à ${n} (place ${robot}) : aucun processeur piraté`);
        }
      }
    }
    if (faux.length) probleme('chemins', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`chemins : sur chaque circuit, un robot seul peint au moins ${moinsPeint} % en 50 s et pirate des processeurs ; poussé contre un composant ${(pireBloque / 20).toFixed(2)} s au plus`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour.
  for (const [mode, parties] of [['duel', 60], ['chacun4', 80], ['chacun8', 80], ['equipes', 60]]) {
    const n = sim.modes[mode].equipes.length, gains = [];
    let nuls = 0;
    for (let g = 1; g <= parties; g++) {
      const s = new TR.Simulation(sim, g * 104729, { mode, camps: n, ctl: new Array(n).fill(2) });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      const r = s.resultat.gagnant;
      if (r < 0) nuls++; else gains[r] = (gains[r] || 0) + 1;
    }
    const nt = Math.max(...sim.modes[mode].equipes) + 1, juste = (parties - nuls) / nt;
    const liste = Array.from({ length: nt }, (_, t) => gains[t] || 0), max = Math.max(...liste);
    if (max > juste * 2.2) probleme(`équité (${mode})`, `victoires ${liste.join(', ')} sur ${parties}`);
    else ok(`équité (${mode}) : victoires ${liste.join(', ')} sur ${parties} (nuls ${nuls})`);
  }

  // Robots : les forts battent les faibles.
  for (const [a, b, min] of [[3, 1, 54], [3, 2, 45], [2, 1, 45]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} duels sur 60 contre le ${nom[b]}`);
    else ok(`robots : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 60`);
  }

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort).
  {
    const durs = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      let gagnes = 0;
      for (let g = 1; g <= 20 && !gagnes; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
      }
      if (!gagnes) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné par le robot le plus fort (20 essais au plus)');
  }
}
