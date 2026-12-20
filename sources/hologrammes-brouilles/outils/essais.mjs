// Hologrammes Brouillés : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais ouvrent une salle où tous les camps sont de vrais joueurs immobiles, attendent le début de
// la manche, puis jouent de vrais ordres (choisir, échanger, tourner) ou arrangent une grille à la main. Les
// derniers font jouer des robots : grilles d'équipe, ordres sans mémoire, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV, M = O.CASES_MAX;

  // Une salle en pleine manche, sans chrono ; tous les camps sont de vrais joueurs.
  function salle(mode, graine = 4242, config = {}) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, graine, Object.assign({ mode, carte: 'cosmos', camps: n, ctl: new Array(n).fill(0) }, config));
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return s;
  }
  // Un niveau de la carrière en pleine manche, le joueur (camp 0) seul vrai joueur, sans robots qui jouent.
  function niveau(n, graine = 99) {
    const L = O.NIVEAUX[n - 1], ctl = new Array(L.n).fill(0);
    const s = new TR.Simulation(sim, graine, { niv: n, camps: L.n, ctl });
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return s;
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const grille = (e, t) => e.g.slice(t * M, t * M + e.N);
  const tours = (e, t) => e.r.slice(t * M, t * M + e.N);
  // Coups pour finir une grille sans faute : chaque cycle de k morceaux coûte k − 1 échanges, plus les quarts de tour.
  function coutGrille(e, t) {
    const g = grille(e, t), r = tours(e, t), vu = new Array(e.N).fill(false);
    let echanges = 0, quarts = 0;
    for (let i = 0; i < e.N; i++) {
      quarts += (4 - r[i]) & 3;
      if (vu[i]) continue;
      let k = 0;
      for (let j = i; !vu[j]; j = g[j]) { vu[j] = true; k++; }
      echanges += k - 1;
    }
    return { echanges, quarts, cycles: e.N - echanges };
  }
  // Toutes les cases justes, sauf les cases a et b, échangées (et droites).
  function presqueFinie(e, t, a, b) {
    for (let i = 0; i < e.N; i++) { e.g[t * M + i] = i; e.r[t * M + i] = 0; }
    e.g[t * M + a] = b; e.g[t * M + b] = a;
    e.ok[t] = e.N - 2; e.ms[t] = e.N - 2; e.pq[t] = 1;
  }

  // Échange : les morceaux (et leurs quarts de tour) changent de case, la case choisie se vide, le coup compte.
  {
    const s = salle('duel'), e = s.etat;
    const g0 = grille(e, 0), r0 = tours(e, 0);
    attendre(s, 1, [o(0, 1, 2)]);
    const choisie = e.se[0];
    attendre(s, 1, [o(0, 2, 2, 5)]);
    const g1 = grille(e, 0), r1 = tours(e, 0), ev = evenements(e, EV.ECHANGE);
    if (choisie !== 2) probleme('échange', `case choisie ${choisie} (2 attendu)`);
    else if (g1[2] !== g0[5] || g1[5] !== g0[2] || r1[2] !== r0[5] || r1[5] !== r0[2]) probleme('échange', `grille ${g0} → ${g1}`);
    else if (e.se[0] !== -1) probleme('échange', `case choisie ${e.se[0]} après l'échange`);
    else if (e.cp[0] !== 1 || e.nsw[0] !== 1 || ev.length !== 1 || ev[0][3] !== 0 || ev[0][4] !== 2 || ev[0][5] !== 5) probleme('échange', `coups ${e.cp[0]}, évènements ${JSON.stringify(ev)}`);
    else if (grille(e, 1).join() !== g0.join()) probleme('échange', 'la grille de l\'adversaire a bougé');
    else ok('échange : deux morceaux changent de case avec leurs quarts de tour, la case choisie se vide, un coup compté, rien chez l\'adversaire');
  }

  // Tourner : un quart de tour dans le sens des aiguilles d'une montre (4 font le tour) ; sans la règle des
  // morceaux tournés (début de la carrière), l'ordre ne fait rien.
  {
    const s = salle('duel'), e = s.etat;
    const avant = e.r[3];
    attendre(s, 1, [o(0, 3, 3)]);
    const un = e.r[3];
    attendre(s, 1, [o(0, 3, 3)]); attendre(s, 1, [o(0, 3, 3)]); attendre(s, 1, [o(0, 3, 3)]);
    const s2 = niveau(1), e2 = s2.etat;
    const t2 = tours(e2, 0).join();
    attendre(s2, 1, [o(0, 3, 0)]);
    if (un !== ((avant + 1) & 3)) probleme('tourner', `quarts de tour ${avant} → ${un}`);
    else if (e.r[3] !== avant || e.cp[0] !== 4 || evenements(e, EV.TOURNE).length !== 4) probleme('tourner', `4 quarts de tour : ${avant} → ${e.r[3]}, ${e.cp[0]} coups`);
    else if (e2.fl & O.F_TOURNE || t2 !== tours(e2, 0).join() || /[123]/.test(t2) || e2.cp[0] !== 0) probleme('tourner', `niveau 1 : règle ${e2.fl}, quarts ${t2} → ${tours(e2, 0).join()}, coups ${e2.cp[0]}`);
    else ok('tourner : un quart de tour par ordre, quatre font le tour ; au niveau 1 (morceaux droits), l\'ordre ne fait rien');
  }

  // Mélange : un seul cycle (aucun morceau à sa place), donc N − 1 échanges nécessaires ; les quarts de tour
  // de BESOINS : le minimum de coups ne dépend que de la grille. La même chose pour toutes les équipes.
  {
    const defauts = [];
    let essais = 0;
    for (const [mode, G] of [['duel', 4], ['equipes', 5], ['duos', 5], ['chacun8', 4]]) {
      for (let g = 1; g <= 12; g++) {
        const s = new TR.Simulation(sim, g * 7919, TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919));
        for (let man = 0; man < 3; man++) {
          while (s.etat.ph !== 0 || s.etat.man !== man) s.avancer([]);
          const e = s.etat, c = coutGrille(e, 0);
          essais++;
          if (e.G !== G) defauts.push(`${mode} : grille de ${e.G} (${G} attendu)`);
          if (c.cycles !== 1 || grille(e, 0).some((x, i) => x === i)) defauts.push(`${mode} graine ${g} manche ${man} : ${c.cycles} cycles`);
          if (c.echanges + c.quarts !== O.coupsMin(e.N, true)) defauts.push(`${mode} graine ${g} : ${c.echanges} + ${c.quarts} coups au moins (${O.coupsMin(e.N, true)} attendus)`);
          for (let t = 1; t < e.nt; t++) if (grille(e, t).join() !== grille(e, 0).join() || tours(e, t).join() !== tours(e, 0).join()) defauts.push(`${mode} : équipe ${t} mélangée autrement`);
          if (e.ok.slice(0, e.nt).some((x) => x !== 0)) defauts.push(`${mode} : morceaux justes au départ`);
          if (e.ho >> 1 !== e.ca) defauts.push(`${mode} : hologramme ${e.ho} hors de la collection ${e.ca}`);
          while (s.etat.ph === 0) s.avancer([]);
        }
        const mc = s.etat.mc;
        if (new Set(mc).size !== 3) defauts.push(`${mode} graine ${g} : collections ${mc}`);
      }
    }
    // Carrière : grille et règle de chaque niveau.
    for (let n = 1; n <= O.NIVEAUX.length; n++) {
      const L = O.NIVEAUX[n - 1], e = new TR.Simulation(sim, 5, { niv: n, camps: L.n, ctl: new Array(L.n).fill(1) }).etat, c = coutGrille(e, 0);
      if (e.G !== L.g || e.ho !== L.ho) defauts.push(`niveau ${n} : grille ${e.G}, hologramme ${e.ho}`);
      if (c.cycles !== 1 || c.echanges + c.quarts !== O.coupsMin(e.N, !!(L.fl & O.F_TOURNE))) defauts.push(`niveau ${n} : ${c.cycles} cycles, ${c.echanges + c.quarts} coups`);
      if (L.b < O.coupsMin(e.N, !!(L.fl & O.F_TOURNE))) defauts.push(`niveau ${n} : 3e étoile à ${L.b} coups, impossible (${O.coupsMin(e.N, !!(L.fl & O.F_TOURNE))} au moins)`);
    }
    const holos = new Set(O.NIVEAUX.map((L) => L.ho));
    if (holos.size !== O.HOLOS.length) defauts.push(`carrière : ${holos.size} hologrammes sur ${O.HOLOS.length}`);
    if (defauts.length) probleme('mélange', defauts.slice(0, 6).join(' ; '));
    else ok(`mélange : ${essais} grilles d'un seul cycle, minimum de coups fixe (${O.coupsMin(9, true)}, ${O.coupsMin(16, true)}, ${O.coupsMin(25, true)} en 3, 4 et 5 de côté), même mélange pour toutes les équipes, trois collections par partie, les ${O.HOLOS.length} hologrammes dans la carrière`);
  }

  // Première image reconstituée : la manche s'arrête aussitôt, l'équipe passe devant toutes les autres.
  {
    const s = salle('chacun4'), e = s.etat;
    presqueFinie(e, 2, 4, 7);
    for (let t = 0; t < 4; t++) if (t !== 2) { e.ok[t] = 3 + t; }
    attendre(s, 1, [o(2, 2, 7, 4)]);
    const fini = e.fi[2], k = e.k;
    attendre(s, 1);
    const ev = evenements(e, EV.FINI);
    if (!fini || e.ok[2] !== e.N) probleme('image reconstituée', `fini ${fini}, ${e.ok[2]} morceaux justes`);
    else if (e.ph !== 2) probleme('image reconstituée', `phase ${e.ph} au tick ${e.k} (fini au tick ${k})`);
    else if (ev.length !== 1 || ev[0][3] !== 2 || ev[0][4] !== 2) probleme('image reconstituée', `évènement ${JSON.stringify(ev)}`);
    else if (e.rp[2] !== 3 * O.RANG_POINTS || e.rb[2] !== e.N + 1) probleme('image reconstituée', `rang ${e.rb[2]}, trophées ${e.rp.slice(0, 4)}`);
    else if (e.tc[2] !== fini - e.t0) probleme('image reconstituée', `durée ${e.tc[2]}`);
    else ok(`image reconstituée : la manche s'arrête aussitôt, ${e.rp[2]} trophées à l'équipe qui a fini, les autres rangées par morceaux justes (${e.rp.slice(0, 4).join(', ')})`);
  }

  // Fin au chrono : rangées par morceaux bien placés ; à égalité, mêmes trophées.
  {
    const s = salle('chacun4'), e = s.etat;
    e.ok[0] = 9; e.ok[1] = 4; e.ok[2] = 9; e.ok[3] = 12;
    e.tE = e.k + 2;
    attendre(s, 3);
    const rp = e.rp.slice(0, 4);
    if (e.ph !== 2) probleme('fin au chrono', `phase ${e.ph}`);
    else if (rp.join() !== [2, 0, 2, 6].map((x) => x * O.RANG_POINTS / 2).join()) probleme('fin au chrono', `trophées ${rp} pour 9, 4, 9, 12 morceaux justes`);
    else ok(`fin au chrono : rangées par morceaux bien placés (9, 4, 9, 12 → ${rp.join(', ')} trophées), égalité respectée`);
  }

  // Deux images reconstituées au même tick : même rang.
  {
    const s = salle('chacun4'), e = s.etat;
    presqueFinie(e, 0, 1, 2); presqueFinie(e, 3, 5, 9);
    e.ok[1] = 10; e.ok[2] = 2;
    attendre(s, 1, [o(0, 2, 1, 2), o(3, 2, 9, 5)]);
    attendre(s, 1);
    if (!e.fi[0] || e.fi[0] !== e.fi[3]) probleme('égalité', `finies aux ticks ${e.fi[0]} et ${e.fi[3]}`);
    else if (e.rp[0] !== e.rp[3] || e.rp[0] !== 2 * O.RANG_POINTS) probleme('égalité', `trophées ${e.rp.slice(0, 4)}`);
    else ok('égalité : deux images reconstituées au même tick prennent le même rang et les mêmes trophées');
  }

  // Grille d'équipe : un seul jeu de morceaux pour les coéquipiers, chacun voit la case choisie par l'autre,
  // les coups sont ceux de l'équipe ; l'autre équipe n'est pas touchée. « Plus rien » vide la case choisie.
  {
    const s = salle('equipes'), e = s.etat;
    const autre = grille(e, 1).join();
    attendre(s, 1, [o(0, 1, 6), o(1, 1, 11)]);
    const vu = [e.se[0], e.se[1]];
    attendre(s, 1, [o(1, 2, 11, 3)]);
    const g = grille(e, 0);
    attendre(s, 1, [o(2, 3, 6)]);
    attendre(s, 1, [o(0, 1, -1)]);
    if (vu.join() !== '6,11') probleme('grille d\'équipe', `cases choisies ${vu}`);
    else if (e.cp[0] !== 2 || e.cpt[1] !== 1 || e.cpt[2] !== 1) probleme('grille d\'équipe', `coups de l'équipe ${e.cp[0]}, des joueurs ${e.cpt.slice(0, 4)}`);
    else if (grille(e, 1).join() !== autre) probleme('grille d\'équipe', 'l\'autre équipe a bougé');
    else if (e.se[0] !== -1 || e.se[1] !== -1) probleme('grille d\'équipe', `cases choisies ${e.se.slice(0, 2)} après l'échange et « plus rien »`);
    else if (g[3] === grille(e, 1)[3]) probleme('grille d\'équipe', 'l\'échange du coéquipier n\'est pas sur la grille de l\'équipe');
    else ok('grille d\'équipe : coéquipiers sur la même grille, chacun voit la case choisie par l\'autre, coups comptés pour l\'équipe, rien chez l\'autre équipe');
  }

  // Ordres refusés : avant le départ, hors de la grille, après l'image reconstituée, échange d'une case avec elle-même.
  {
    const defauts = [];
    const n = 2, s = new TR.Simulation(sim, 77, { mode: 'duel', carte: 'abysses', camps: n, ctl: [0, 0] }), e = s.etat;
    const g0 = grille(e, 0).join();
    attendre(s, 1, [o(0, 2, 0, 1)]);
    if (grille(e, 0).join() !== g0) defauts.push('échange pendant le compte à rebours');
    while (e.ph !== 1) s.avancer([]);
    for (const x of [[2, 0, 0], [2, 0, e.N], [3, -1], [1, e.N], [3, 0, 1], [2, 1], [4]]) if (sim.valide(e, 0, x)) defauts.push(`ordre ${JSON.stringify(x)} accepté`);
    // Équipe de 4 : l'image est reconstituée par le premier ordre du tick ; l'ordre d'un coéquipier arrivé au
    // même tick ne la défait pas.
    const s2 = salle('equipes'), e2 = s2.etat;
    presqueFinie(e2, 0, 0, 1);
    attendre(s2, 1, [o(0, 2, 0, 1), o(1, 2, 2, 3), o(2, 3, 4)]);
    if (!e2.fi[0] || e2.ok[0] !== e2.N || grille(e2, 0).some((x, i) => x !== i)) defauts.push(`grille défaite au tick où l'image est reconstituée (${e2.ok[0]} justes)`);
    s2.avancer([o(1, 2, 2, 3)]);
    if (e2.ok[0] !== e2.N) defauts.push('grille changée après l\'image reconstituée');
    if (defauts.length) probleme('ordres refusés', defauts.join(' ; '));
    else ok('ordres refusés : pendant le compte à rebours, hors de la grille, échange d\'une case avec elle-même, après l\'image reconstituée');
  }

  // « Presque fini » : annoncé une fois, quand il ne reste que quelques morceaux.
  {
    const s = salle('duel'), e = s.etat;
    const reste = O.presque(e.N);
    for (let i = 0; i < e.N; i++) { e.g[i] = i; e.r[i] = 0; }
    // reste + 1 morceaux faux : un cycle, droits.
    const faux = [];
    for (let i = 0; i <= reste; i++) faux.push(i);
    for (let i = 0; i < faux.length; i++) e.g[faux[i]] = faux[(i + 1) % faux.length];
    e.ok[0] = e.N - faux.length;
    // L'échange qui place un morceau (le morceau de la case 0 va dans la case 1).
    attendre(s, 1, [o(0, 2, 0, 1)]);
    const un = evenements(e, EV.PRESQUE).length;
    attendre(s, 1, [o(0, 2, 0, 1)]); attendre(s, 1, [o(0, 2, 0, 1)]);
    if (un !== 1 || evenements(e, EV.PRESQUE).length !== 1) probleme('presque fini', `${un} puis ${evenements(e, EV.PRESQUE).length} annonces (${e.ok[0]} justes sur ${e.N})`);
    else ok(`presque fini : annoncé une seule fois, à ${reste} morceaux de la fin en 4 × 4`);
  }

  // Robots : ils finissent l'image seuls, à deux sur une grille comme à quatre, sans jamais se gêner (aucun
  // morceau juste dérangé par un robot sans faute de force 5).
  {
    const defauts = [];
    for (const mode of ['duel', 'duos', 'equipes']) {
      const n = sim.modes[mode].equipes.length;
      for (const g of [3, 8, 21]) {
        const s = new TR.Simulation(sim, g, { mode, carte: 'glaces', camps: n, ctl: new Array(n).fill(3) });
        const e = s.etat;
        for (let c = 0; c < n; c++) e.fo[c] = 5;
        while (e.ph !== 2 && s.k() < 4000) s.avancer([]);
        let finies = 0;
        for (let t = 0; t < e.nt; t++) if (e.fi[t]) finies++;
        const derangees = e.nde.slice(0, n).reduce((a, b) => a + b, 0);
        if (!finies) defauts.push(`${mode} graine ${g} : aucune image finie au tick ${s.k()} (justes ${e.ok.slice(0, e.nt)})`);
        if (derangees) defauts.push(`${mode} graine ${g} : ${derangees} morceaux justes dérangés`);
        for (let t = 0; t < e.nt; t++) if (e.fi[t] && e.cp[t] !== O.coupsMin(e.N, true)) defauts.push(`${mode} graine ${g} : équipe ${t} en ${e.cp[t]} coups (${O.coupsMin(e.N, true)} au mieux)`);
      }
    }
    if (defauts.length) probleme('robots', defauts.slice(0, 6).join(' ; '));
    else ok('robots : sans faute, ils reconstituent l\'image seuls, à 2 et à 4 sur une grille, au minimum de coups, sans déranger un morceau juste');
  }

  // Ordres d'un robot sans mémoire (ceux que le robot de contrôle du site prête aux vrais joueurs, tous les 7
  // ticks, sur une copie de l'état) : l'image avance quand même.
  {
    const s = new TR.Simulation(sim, 11, { mode: 'duos', carte: 'ciel', camps: 8, ctl: [0, 0, 2, 2, 2, 2, 2, 2] });
    const e = s.etat, h = TR.aleaDe({ a: 99 });
    let n = 0;
    while (e.ph !== 2 && s.k() < 4000) {
      const l = [];
      if (s.k() % 7 === 0) for (const c of [0, 1]) for (const x of (sim.bot(JSON.parse(JSON.stringify(e)), c, 2, h) || []).slice(0, 2)) l.push([c, ++n, ...x]);
      s.avancer(l);
    }
    if (e.ok[0] < e.N - 4 && !e.fi[0]) probleme('ordres sans mémoire', `équipe des deux joueurs : ${e.ok[0]} justes sur ${e.N} au tick ${s.k()}`);
    else ok(`ordres sans mémoire : deux joueurs « robots moyens » sans mémoire avancent leur grille (${e.ok[0]} justes sur ${e.N} à la fin de la manche)`);
  }

  // Forces : le fort bat le faible en duel ; deux robots égaux se partagent les victoires.
  {
    const duel = (a, b, nb) => {
      let g = 0, nuls = 0;
      for (let i = 1; i <= nb; i++) for (const sens of [0, 1]) {
        const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
        while (!s.resultat && s.k() < 20000) s.avancer([]);
        if (s.resultat.gagnant === (sens ? 1 : 0)) g++; else if (s.resultat.gagnant < 0) nuls++;
      }
      return [g, nuls];
    };
    const [g31] = duel(3, 1, 20), [g21] = duel(2, 1, 20), [g32] = duel(3, 2, 20), [g22, n22] = duel(2, 2, 20);
    if (g31 < 34 || g21 < 28 || g32 < 22) probleme('forces', `fort contre faible : 3-1 ${g31}/40, 2-1 ${g21}/40, 3-2 ${g32}/40`);
    else if (g22 < 12 || g22 > 28 || n22 > 8) probleme('forces', `deux robots moyens : ${g22}/40 pour le premier, ${n22} nuls`);
    else ok(`forces : en duel, Fort bat Facile ${g31}/40, Moyen bat Facile ${g21}/40, Fort bat Moyen ${g32}/40 ; deux Moyens : ${g22}/40 (${n22} nuls)`);
  }

  // Carrière : chaque niveau est gagnable (le joueur remplacé par un robot fort gagne au moins 2 fois sur 3),
  // et la 3e étoile (coups) est à la portée d'un joueur qui ne se trompe pas.
  {
    const defauts = [], parNiveau = [];
    for (let n = 1; n <= O.NIVEAUX.length; n++) {
      const L = O.NIVEAUX[n - 1];
      let g = 0;
      for (const graine of [101, 202, 303]) {
        const ctl = []; for (let c = 0; c < L.n; c++) ctl.push(c === 0 ? 3 : 1);
        const s = new TR.Simulation(sim, graine + n, { niv: n, camps: L.n, ctl });
        while (!s.resultat && s.k() < 20000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) g++;
      }
      parNiveau.push(g);
      if (g < 2) defauts.push(`niveau ${n} : ${g}/3`);
    }
    if (defauts.length) probleme('carrière', `niveaux peu gagnables par un robot fort : ${defauts.join(', ')}`);
    else ok(`carrière : chaque niveau gagné par un robot fort à la place du joueur (${parNiveau.join(' ')} sur 3)`);
  }
}
