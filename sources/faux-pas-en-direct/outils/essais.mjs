// Faux Pas en Direct : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// La plupart des essais préparent un plateau où tous les candidats sont de vrais joueurs, avancent jusqu'à
// « À vous ! », puis font faire des pas (de vrais ordres [2, sens]) ou attendent. Les derniers font jouer
// des robots : jamais bloqués, équité par place, forces, carrière gagnable et difficulté de chaque niveau.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  const tick = (e) => e.k + 1;
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  // Un plateau en pleine manche, chrono arrêté, que de vrais joueurs (ils ne bougent que sur ordre).
  function plateau(mode, config = {}) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, config.graine || 4242, { mode, carte: 'plateau', camps: n, ctl: new Array(n).fill(0), ...config });
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return s;
  }
  // Avance jusqu'à « À vous ! » (le tour suivant si besoin).
  function jusquAVous(s) {
    const e = s.etat;
    let n = 0;
    while (e.et === 3 && n++ < 2000) s.avancer([]);
    while (e.et !== 3 && n++ < 4000) s.avancer([]);
    return e;
  }
  const juste = (e, c) => O.attendu(e.sq[e.pr[c]]);
  // Le candidat c refait toute la suite (un pas par tick).
  function refaire(s, c) { const e = s.etat; while (e.vi[c] && !e.fi[c] && e.et === 3) s.avancer([o(c, 2, juste(e, c))]); }

  // Un appui = un pas : chaque ordre avance d'une flèche, deux ordres dans le même tick font deux pas, et un
  // appui pendant que la suite est montrée ne fait rien.
  {
    const s = plateau('duel'), e = s.etat;
    while (e.et !== 1) s.avancer([]);
    attendre(s, 1, [o(0, 2, O.attendu(e.sq[0]))]);
    const pendant = e.pr[0] + evenements(e, EV.PAS).length + (e.vi[0] ? 0 : 1);
    jusquAVous(s);
    attendre(s, 1, [o(0, 2, juste(e, 0))]);
    const un = e.pr[0], pas1 = evenements(e, EV.PAS).length;
    attendre(s, 1, [o(0, 2, juste(e, 0)), o(0, 2, O.attendu(e.sq[2]))]);
    const deux = e.pr[0];
    if (pendant) probleme('un appui, un pas', 'un appui pendant que la suite est montrée a compté');
    else if (un !== 1 || pas1 !== 1) probleme('un appui, un pas', `après un appui : ${un} pas (${pas1} évènements)`);
    else if (deux !== 3) probleme('un appui, un pas', `deux appuis dans le même tick : ${deux - 1} pas`);
    else ok('un appui = un pas : chaque ordre avance d\'une flèche, deux appuis rapides font deux pas, rien pendant que la suite est montrée');
  }

  // Appui de trop : un double appui sur la dernière flèche (l'ordre arrive après la suite finie), ou un appui
  // d'un candidat déjà tombé, ne fait rien ; jamais une trappe.
  {
    const s = plateau('duel'), e = s.etat;
    jusquAVous(s);
    while (e.pr[0] < e.L - 1) s.avancer([o(0, 2, juste(e, 0))]);
    const der = juste(e, 0);
    attendre(s, 1, [o(0, 2, der), o(0, 2, der), o(0, 2, (der + 2) & 3)]);
    const fini = e.fi[0], debout = e.vi[0], trappes = evenements(e, EV.TRAPPE).filter((v) => v[3] === 0).length;
    attendre(s, 1, [o(1, 2, (juste(e, 1) + 1) & 3)]);
    const tombe = !e.vi[1], n = evenements(e, EV.TRAPPE).filter((v) => v[3] === 1).length;
    attendre(s, 1, [o(1, 2, juste(e, 1)), o(1, 2, (juste(e, 1) + 1) & 3)]);
    const n2 = evenements(e, EV.TRAPPE).filter((v) => v[3] === 1).length;
    if (!fini || !debout || trappes) probleme('appui de trop', `suite finie ${fini}, debout ${debout}, trappes ${trappes}`);
    else if (!tombe || n !== 1 || n2 !== 1) probleme('appui de trop', `candidat tombé : trappes ${n} puis ${n2}`);
    else ok('appui de trop : après la suite finie ou une chute, un appui ne fait rien (jamais une seconde trappe)');
  }

  // Faux pas : un pas vers la mauvaise dalle ouvre la trappe sous elle ; le candidat tombe et ne joue plus.
  {
    const s = plateau('chacun4'), e = s.etat;
    jusquAVous(s);
    const faux = (juste(e, 1) + 1) & 3;
    attendre(s, 1, [o(1, 2, faux)]);
    const t = evenements(e, EV.TRAPPE)[0];
    const avant = e.pr[1];
    attendre(s, 1, [o(1, 2, juste(e, 1))]);
    if (!t || t[3] !== 1 || t[4] !== faux || t[5] !== 1 || e.vi[1]) probleme('faux pas', `trappe ${JSON.stringify(t)}, en jeu ${e.vi[1]}`);
    else if (e.pr[1] !== avant) probleme('faux pas', 'un candidat tombé fait encore des pas');
    else ok('faux pas : la trappe s\'ouvre sous la mauvaise dalle, le candidat tombé ne joue plus');
  }

  // Trop tard : le premier pas a W + premier ticks, chacun des suivants W ticks ; passé ce temps, la trappe
  // s'ouvre au centre de la croix.
  {
    const R = O.RYTHMES[1];
    const s = plateau('chacun4'), e = s.etat;
    jusquAVous(s);
    const k0 = e.k, W = e.W;
    // Candidats 0 et 1 : premier pas au dernier tick permis, puis le deuxième au dernier tick permis.
    while (tick(e) < k0 + W + R.premier) s.avancer([]);
    attendre(s, 1, [o(0, 2, juste(e, 0)), o(1, 2, juste(e, 1))]);
    const k1 = e.k;
    while (tick(e) < k1 + W) s.avancer([]);
    attendre(s, 1, [o(0, 2, juste(e, 0)), o(1, 2, juste(e, 1))]);
    const encore = e.vi[0] && e.pr[0] === 2;
    // Les candidats 2 et 3 n'ont rien fait : tombés au tick d'après leur limite.
    const t = evenements(e, EV.TRAPPE).filter((v) => v[3] >= 2);
    const bons = t.length === 2 && t.every((v) => v[1] === k0 + W + R.premier + 1 && v[4] === 4 && v[5] === 2);
    // Puis le candidat 0 attend trop.
    const k2 = e.k;
    attendre(s, W + 2);
    const t0 = evenements(e, EV.TRAPPE).find((v) => v[3] === 0);
    if (!encore) probleme('trop tard', `un pas au dernier tick permis fait tomber (pas ${e.pr[0]})`);
    else if (!bons) probleme('trop tard', `chutes ${JSON.stringify(t)} (attendues au tick ${k0 + W + R.premier + 1}, au centre)`);
    else if (!t0 || t0[1] !== k2 + W + 1) probleme('trop tard', `pas suivant : chute ${JSON.stringify(t0)} (attendue au tick ${k2 + W + 1})`);
    else ok(`trop tard : ${((W + R.premier) / 20).toFixed(1)} s pour le premier pas, ${(W / 20).toFixed(1)} s pour chacun des suivants au premier tour, puis la trappe s'ouvre au centre`);
  }

  // Flèche piège : elle se fait dans le sens opposé ; faire le sens montré fait tomber.
  {
    let trouve = 0;
    for (let g = 1; g < 400 && trouve < 2; g++) {
      const s = plateau('duel', { graine: g }), e = s.etat;
      jusquAVous(s);
      const i = e.sq.findIndex((v) => v >= 4);
      if (i < 0) continue;
      // Candidat 0 : juste jusqu'au piège, puis le sens opposé ; candidat 1 : juste puis le sens montré.
      while (e.pr[0] < i) s.avancer([o(0, 2, juste(e, 0)), o(1, 2, juste(e, 1))]);
      const v = e.sq[i];
      attendre(s, 1, [o(0, 2, ((v & 3) + 2) & 3), o(1, 2, v & 3)]);
      const t = evenements(e, EV.TRAPPE).find((x) => x[3] === 1);
      if (!e.vi[0] || e.pr[0] !== i + 1 || e.npg[0] !== 1) { probleme('piège', `le sens opposé n'est pas accepté (graine ${g})`); trouve = 9; break; }
      if (e.vi[1] || !t || t[5] !== 3) { probleme('piège', `le sens montré ne fait pas tomber (graine ${g}) : ${JSON.stringify(t)}`); trouve = 9; break; }
      trouve++;
    }
    if (trouve === 2) ok('flèche piège : elle se fait dans le sens opposé ; faire le sens montré ouvre la trappe');
    else if (trouve < 2) probleme('piège', 'aucune flèche piège trouvée en ligne');
  }

  // La suite : trois flèches au premier tour, une de plus à chaque tour, neuve à chaque tour ; un piège n'est
  // jamais la première flèche ni deux fois de suite ; jamais trois fois de suite le même sens. Le battement
  // perd un tick par tour, le temps par pas trois ticks, jusqu'à leurs planchers.
  {
    const faux = [];
    let neuves = 0, tours = 0, pieges = 0, fleches = 0;
    for (let g = 1; g <= 30; g++) {
      const s = plateau('duel', { graine: g * 13 }), e = s.etat;
      let prec = null;
      for (let t = 1; t <= 9; t++) {
        jusquAVous(s);
        if (e.to !== t) { faux.push(`tour ${e.to} au lieu de ${t}`); break; }
        if (e.L !== O.LONGUEUR_DEPART + t - 1 || e.sq.length !== e.L) faux.push(`tour ${t} : ${e.L} flèches`);
        const R = O.RYTHMES[e.ry];
        if (e.P !== Math.max(R.Pmin, R.P0 - (t - 1)) || e.W !== Math.max(R.Wmin, R.W0 - 3 * (t - 1))) faux.push(`tour ${t} : battement ${e.P}, temps par pas ${e.W}`);
        if (e.sq[0] >= 4) faux.push(`tour ${t} : piège en première flèche`);
        for (let i = 1; i < e.L; i++) if (e.sq[i] >= 4 && e.sq[i - 1] >= 4) faux.push(`tour ${t} : deux pièges de suite`);
        for (let i = 2; i < e.L; i++) if ((e.sq[i] & 3) === (e.sq[i - 1] & 3) && (e.sq[i] & 3) === (e.sq[i - 2] & 3)) faux.push(`tour ${t} : trois fois le même sens`);
        for (const v of e.sq) { fleches++; if (v >= 4) pieges++; }
        if (prec && prec.some((v, i) => v !== e.sq[i])) neuves++;
        if (prec) tours++;
        prec = e.sq.slice();
        refaire(s, 0); refaire(s, 1);
      }
    }
    if (faux.length) probleme('suite', faux.slice(0, 6).join(' ; '));
    else if (neuves < tours * 0.9) probleme('suite', `la suite ne change presque jamais d'un tour à l'autre (${neuves} sur ${tours})`);
    else ok(`suite : 3 flèches puis une de plus à chaque tour, neuve à chaque tour (${neuves}/${tours}), battement et temps par pas qui raccourcissent, ${Math.round((100 * pieges) / fleches)} % de pièges en ligne`);
  }

  // Les flèches sont montrées en rythme : la flèche i s'allume au tick ts + i × P et s'éteint un peu avant la suivante.
  {
    const s = plateau('duel'), e = s.etat;
    while (e.et !== 1) s.avancer([]);
    const vus = [];
    while (e.et === 1) {
      const i = O.flecheMontree(e, e.k);
      if (i >= 0 && !vus.includes(i)) { vus.push(i); if (e.k - e.ts !== i * e.P) { probleme('rythme', `flèche ${i} allumée au tick ${e.k - e.ts} (attendu ${i * e.P})`); break; } }
      s.avancer([]);
    }
    const fl = evenements(e, EV.FLECHE);
    if (vus.length !== e.L || fl.length < e.L) probleme('rythme', `${vus.length} flèches vues, ${fl.length} évènements, pour ${e.L}`);
    else ok(`rythme : chaque flèche s'allume à son battement (${e.P * 50} ms au premier tour) puis s'éteint ${O.blanc(e.P) * 50} ms avant la suivante`);
  }

  // Spectateur : un candidat tombé regarde la fin de la manche, puis revient à la manche suivante.
  {
    const s = plateau('chacun4'), e = s.etat;
    jusquAVous(s);
    attendre(s, 1, [o(2, 2, (juste(e, 2) + 2) & 3)]);
    refaire(s, 0); refaire(s, 1); refaire(s, 3);
    jusquAVous(s);
    const absent = !e.vi[2] && e.dl[2] === 0;
    attendre(s, 1, [o(2, 2, juste(e, 2))]);
    const rien = e.pr[2] === 0;
    // Les deux derniers tombent : la manche suivante commence, tout le monde est de nouveau en jeu.
    attendre(s, 1, [o(1, 2, (juste(e, 1) + 1) & 3), o(3, 2, (juste(e, 3) + 1) & 3)]);
    let n = 0;
    while (e.man === 0 && n++ < 600) s.avancer([]);
    while (e.ph !== 1 && n++ < 1200) s.avancer([]);
    const revenus = [0, 1, 2, 3].every((c) => e.vi[c]);
    if (!absent || !rien) probleme('spectateur', 'un candidat tombé joue encore dans le tour suivant');
    else if (e.man !== 1 || !revenus) probleme('spectateur', `manche ${e.man}, en jeu ${e.vi.slice(0, 4)}`);
    else ok('spectateur : un candidat tombé regarde la fin de la manche et revient à la suivante');
  }

  // La dernière équipe en jeu gagne : la manche se décide dès qu'il n'en reste qu'une (2 trophées par équipe
  // devancée) ; les autres sont rangées au tour atteint, puis aux pas justes.
  {
    const s = plateau('chacun4'), e = s.etat;
    jusquAVous(s);
    // Candidat 3 tombe tout de suite ; candidat 2 fait un pas juste puis tombe ; candidat 1 fait deux pas justes puis tombe.
    attendre(s, 1, [o(3, 2, (juste(e, 3) + 1) & 3), o(2, 2, juste(e, 2)), o(1, 2, juste(e, 1)), o(0, 2, juste(e, 0))]);
    attendre(s, 1, [o(2, 2, (juste(e, 2) + 1) & 3), o(1, 2, juste(e, 1))]);
    attendre(s, 1, [o(1, 2, (juste(e, 1) + 1) & 3)]);
    const g = evenements(e, EV.GAGNE)[0];
    let n = 0;
    while (e.ph === 1 && n++ < 200) s.avancer([]);
    const rp = e.rp.slice(0, 4);
    if (!g || g[3] !== 0) probleme('dernier en jeu', `évènement ${JSON.stringify(g)}`);
    else if (e.ph !== 2) probleme('dernier en jeu', 'la manche ne s\'arrête pas');
    else if (rp.join() !== '6,4,2,0') probleme('dernier en jeu', `trophées ${rp.join(', ')} (attendu 6, 4, 2, 0)`);
    else ok(`dernier en jeu : la manche s'arrête ${(O.DECISION / 20).toFixed(1)} s après la dernière chute, trophées 6, 4, 2, 0 selon les pas justes`);
  }

  // En équipes : une équipe reste en jeu tant qu'un des siens n'est pas tombé.
  {
    const s = plateau('equipes'), e = s.etat;
    jusquAVous(s);
    attendre(s, 1, [0, 1, 2, 5, 6, 7].map((c) => o(c, 2, (juste(e, c) + 1) & 3)));
    const encore = !e.dec;
    attendre(s, 1, [o(4, 2, (juste(e, 4) + 1) & 3)]);
    const g = evenements(e, EV.GAGNE)[0];
    if (!encore) probleme('équipes', 'une équipe avec un seul candidat en jeu est déjà éliminée');
    else if (!g || g[3] !== 0) probleme('équipes', `gagnant ${JSON.stringify(g)} (attendu l'équipe 0, dont le candidat 3 est encore en jeu)`);
    else ok('équipes : une équipe reste en jeu tant qu\'un des siens tient ; la dernière en jeu gagne');
  }

  // Fin du temps : le tour en cours est le dernier ; ensuite, tour atteint puis pas justes ; à égalité, le même rang.
  {
    const s = plateau('chacun4'), e = s.etat;
    jusquAVous(s);
    refaire(s, 0); refaire(s, 1);
    attendre(s, 1, [o(2, 2, juste(e, 2))]);
    // Le candidat 2 a un pas juste, le 3 aucun : ils tombent trop tard ; 0 et 1 ont fini le tour.
    e.tE = e.k + 2;
    let n = 0, dernier = false;
    while (e.ph === 1 && n++ < 400) { s.avancer([]); if (evenements(e, EV.DERNIER).length) dernier = true; }
    const rp = e.rp.slice(0, 4);
    if (!dernier) probleme('fin du temps', 'pas d\'annonce du dernier tour');
    else if (e.to !== 1 || e.ph !== 2) probleme('fin du temps', `tour ${e.to}, phase ${e.ph} (un nouveau tour a commencé ?)`);
    else if (rp.join() !== '4,4,2,0') probleme('fin du temps', `trophées ${rp.join(', ')} (attendu 4, 4, 2, 0)`);
    else ok('fin du temps : le tour en cours est le dernier, puis tour atteint et pas justes départagent, égalité au même rang');
  }

  // Carrière : le joueur, dernier en jeu, continue seul pour les étoiles ; le classement est figé quand il gagne.
  {
    const s = new TR.Simulation(sim, 5, { niv: 2, camps: 2, ctl: [0, 0] }), e = s.etat;
    while (e.ph !== 1) s.avancer([]);
    jusquAVous(s);
    attendre(s, 1, [o(1, 2, (juste(e, 1) + 1) & 3)]);
    const seul = evenements(e, EV.SEUL).length === 1 && e.et === 3;
    refaire(s, 0);
    jusquAVous(s);
    const tour2 = e.to === 2;
    refaire(s, 0);
    jusquAVous(s);
    attendre(s, 1, [o(0, 2, (juste(e, 0) + 1) & 3)]);
    let n = 0;
    while (!s.resultat && n++ < 400) s.avancer([]);
    if (!seul || !tour2) probleme('carrière', `le joueur ne continue pas seul (seul ${seul}, tour ${e.to})`);
    else if (!s.resultat || s.resultat.gagnant !== 0 || e.ntr[0] !== 2) probleme('carrière', `résultat ${JSON.stringify(s.resultat)}, tours ${e.ntr[0]}`);
    else ok('carrière : dernier en jeu, le joueur continue seul pour les étoiles, et sa victoire reste acquise');
  }

  // Plateaux : en ligne, trois plateaux différents, le premier celui choisi ; aucun ne change les règles.
  {
    const faux = [];
    for (let g = 1; g <= 40; g++) {
      const carte = O.CARTES[g % 8];
      const s = new TR.Simulation(sim, g, { mode: 'chacun4', carte, camps: 4, ctl: [2, 2, 2, 2] }), e = s.etat;
      if (e.mc.length !== 3 || new Set(e.mc).size !== 3 || e.mc[0] !== g % 8) faux.push(`graine ${g} : ${e.mc}`);
    }
    if (faux.length) probleme('plateaux', faux.slice(0, 4).join(' ; '));
    else ok(`plateaux : ${O.CARTES.length} plateaux ; en ligne, trois différents, le premier celui choisi`);
  }

  // Robots jamais bloqués : les parties entre robots finissent toujours, chaque manche au plus le temps de la
  // manche plus un tour ; à chaque tour, les robots en jeu font tous au moins un pas.
  {
    let tours = 0, muets = 0, pire = 0, sansFin = 0;
    for (let g = 1; g <= 30; g++) {
      const s = new TR.Simulation(sim, g * 31, { mode: 'chacun8', camps: 8, ctl: Array.from({ length: 8 }, (_, c) => 1 + (c % 3)) }), e = s.etat;
      let ph = e.ph, et = e.et;
      while (!s.resultat && s.k() < 30000) {
        s.avancer([]);
        if (ph === 1 && e.ph === 2) pire = Math.max(pire, e.k - e.t0);
        if (et === 3 && e.et !== 3 && e.ph === 1) {
          tours++;
          for (let c = 0; c < 8; c++) if (e.vi[c] && e.pr[c] === 0) muets++;
        }
        ph = e.ph; et = e.et;
      }
      if (!s.resultat) sansFin++;
    }
    if (sansFin || muets) probleme('robots', `${sansFin} parties sans fin, ${muets} robots restés immobiles pendant un tour`);
    else ok(`robots : jamais bloqués (${tours} tours), manche la plus longue ${(pire / 20).toFixed(1)} s`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour.
  for (const [mode, parties] of [['duel', 60], ['chacun4', 80], ['chacun8', 80], ['equipes', 60], ['duos', 60]]) {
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

  // Carrière : chaque niveau est gagné par le robot le plus fort, et la difficulté reste dans les bornes du
  // cahier (robot à la place du joueur, avec le retard d'un vrai joueur ; 40 graines, marge de 10 points) :
  // force 2 au moins 60 % aux niveaux 1 à 5, force 3 au moins 50 % jusqu'au niveau 15, entre 33 et 70 % ensuite.
  {
    const durs = [], hors = [];
    const taux = (niv, f, N) => {
      const L = O.NIVEAUX[niv - 1];
      let g = 0;
      for (let i = 1; i <= N; i++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = new TR.Simulation(sim, i * 104729 + niv, { niv, camps: L.n, ctl });
        s.etat.rh = 2;
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat.gagnant === s.etat.eq[0]) g++;
      }
      return Math.round((100 * g) / N);
    };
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
      if (niv <= 5) { const t = taux(niv, 1, 40); if (t < 50) hors.push(`niveau ${niv} : force 2 ${t} %`); }
      const t3 = taux(niv, 2, 40);
      if (niv <= 15 && t3 < 40) hors.push(`niveau ${niv} : force 3 ${t3} %`);
      if (niv > 15 && (t3 < 23 || t3 > 80)) hors.push(`niveau ${niv} : force 3 ${t3} %`);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné par le robot le plus fort (20 essais au plus)');
    if (hors.length) probleme('difficulté', hors.join(' ; '));
    else ok('difficulté : chaque niveau dans les bornes du cahier (force 2 aux niveaux 1 à 5, force 3 partout)');
  }
}
