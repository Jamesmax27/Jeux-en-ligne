// Banquise en Miettes : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Chaque essai prépare une banquise où tous les pingouins sont de vrais joueurs immobiles, sans vague, sans
// poisson doré ni grande fonte, place les pingouins et les glaçons à la main, puis fait avancer le temps (et bouger le
// pingouin 0 avec de vrais ordres).
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, G = O.G, V = O.V;

  function banquise(mode, carte = 'carree') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.pv = 1e9; e.tE = 1e9; e.pfn = 0; e.fl = O.F_SAUT | O.F_GLISSE;
    return s;
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  function evenements(e, type) { return e.ev.filter((v) => v[2] === type); }
  // Indice du glaçon de la colonne gx et de la ligne gy, en écart au centre.
  const ici = (e, dx, dy) => { const m = (e.NG - 1) >> 1; return (dy + m) * e.NG + dx + m; };
  // Place le pingouin c au centre du glaçon (dx, dy), immobile ; les autres sont rangés loin dans un coin.
  function placer(e, c, dx, dy) { e.px[c] = dx * O.TS; e.py[c] = dy * O.TS; e.vx[c] = 0; e.vy[c] = 0; }
  function ranger(e, garder) {
    let r = 0;
    for (let c = 0; c < e.nc; c++) if (!garder.includes(c)) { placer(e, c, -3 + (r % 2) * 6, -3 + (r >> 1) % 2 * 6); r++; }
  }
  function couler(e, dx, dy) { const i = ici(e, dx, dy); e.gs[i] = G.EAU; e.gt[i] = 0; e.gp[i] = 1; }

  // Plouf : un pingouin au-dessus de l'eau tombe, nage jusqu'à la rive ; son équipe n'est plus sur la glace.
  {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, [0]); placer(e, 0, 0, 0); couler(e, 0, 0);
    attendre(s, 2);
    const plouf = evenements(e, O.EV.PLOUF);
    if (e.vi[0] !== V.EAU || !plouf.length) probleme('plouf', `pingouin dans l'état ${e.vi[0]} au-dessus de l'eau`);
    else if (plouf[0][4] !== -1 || e.np.some((x) => x)) probleme('plouf', 'une chute sans contact est comptée comme une poussée');
    else if (e.bt[e.eq[0]] !== 0 || !e.sv[e.eq[0]]) probleme('plouf', 'son équipe est encore comptée sur la glace');
    else {
      attendre(s, O.NAGE + 2);
      if (e.vi[0] !== V.RIVE) probleme('plouf', 'le pingouin ne regagne pas la rive');
      else ok('plouf : au-dessus de l\'eau, le pingouin tombe, nage jusqu\'à la rive et sa manche est finie');
    }
  }

  // Saut par-dessus l'eau : on passe un glaçon d'eau et on retombe sur la glace d'en face (compté pour la 3e étoile).
  {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, [0]); placer(e, 0, 0, 0); e.px[0] = 380; couler(e, 1, 0);
    attendre(s, 1, [o(0, 1, 100, 0)]);
    attendre(s, 1, [o(0, 2)]);
    attendre(s, O.SAUT_DUREE + 6);
    const i = O.tuile(e, e.px[0], e.py[0]);
    if (e.vi[0] !== V.GLACE) probleme('saut', 'le pingouin est tombé dans l\'eau qu\'il sautait');
    else if (i !== ici(e, 2, 0) && i !== ici(e, 3, 0)) probleme('saut', `retombé sur le glaçon ${i}, pas de l'autre côté de l'eau`);
    else if (e.ns[0] !== 1 || e.nj[0] !== 1) probleme('saut', `sauts ${e.nj[0]}, dont par-dessus l'eau ${e.ns[0]} (1 et 1 attendus)`);
    else ok('saut : on passe un glaçon d\'eau, on retombe sur la glace d\'en face, et le saut compte pour l\'étoile');
  }

  // Sans saut au-dessus de l'eau : on tombe en marchant dessus.
  {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, [0]); placer(e, 0, 0, 0); couler(e, 1, 0);
    attendre(s, 30, [o(0, 1, 100, 0)]);
    if (e.vi[0] === V.GLACE) probleme('marche dans l\'eau', 'le pingouin a traversé l\'eau à pied');
    else ok('sans sauter, un pingouin qui marche sur l\'eau tombe');
  }

  // Saut : une recharge entre deux sauts ; interdit sans la règle (premiers niveaux).
  {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, [0]); placer(e, 0, 0, 0);
    attendre(s, O.SAUT_DUREE + 2, [o(0, 2)]);
    attendre(s, 1, [o(0, 2)]);
    const nRecharge = e.nj[0];
    e.fl = O.F_SAUT;
    attendre(s, O.SAUT_RECHARGE + 2);
    attendre(s, 1, [o(0, 3)]);
    if (nRecharge !== 1) probleme('saut', `${nRecharge} sauts pendant la recharge (1 attendu)`);
    else if (e.ng[0] !== 0) probleme('règles', 'glissade permise alors que le niveau ne l\'a pas');
    else ok(`saut : ${String(O.SAUT_RECHARGE / 20).replace('.', ',')} s de recharge ; glissade refusée quand le niveau ne l'a pas`);
  }

  // Glissade qui pousse : l'adversaire touché part loin et tombe à l'eau ; la poussée est au nom du glisseur.
  {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, [0, 1]); placer(e, 0, -2, 0); placer(e, 1, 0, 0); couler(e, 2, 0); couler(e, 3, 0);
    attendre(s, 1, [o(0, 1, 100, 0)]);
    attendre(s, 1, [o(0, 3)]);
    attendre(s, 30);
    const pousse = evenements(e, O.EV.POUSSE).filter((v) => v[3] === 0 && v[4] === 1 && v[5] === 1);
    const plouf = evenements(e, O.EV.PLOUF).filter((v) => v[3] === 1);
    if (!pousse.length) probleme('glissade', 'la glissade n\'a pas touché l\'adversaire');
    else if (!plouf.length || plouf[0][4] !== 0) probleme('glissade', 'l\'adversaire n\'est pas tombé, ou la chute n\'est pas au nom du glisseur');
    else if (e.np[0] !== 1 || e.vi[0] !== V.GLACE) probleme('glissade', `poussés ${e.np[0]}, glisseur dans l'état ${e.vi[0]}`);
    else ok('glissade : l\'adversaire touché file sur la glace, tombe à l\'eau, et la poussée compte pour le glisseur');
  }

  // Coéquipier : une glissade ne le pousse pas fort, et sa chute ne compte pour personne.
  {
    const s = banquise('equipes'), e = s.etat;
    const ami = [...e.eq.keys()].find((c) => c > 0 && c < e.nc && e.eq[c] === e.eq[0]);
    ranger(e, [0, ami]); placer(e, 0, -2, 0); placer(e, ami, 0, 0); couler(e, 2, 0); couler(e, 3, 0);
    attendre(s, 1, [o(0, 1, 100, 0)]);
    attendre(s, 1, [o(0, 3)]);
    attendre(s, 40);
    const fort = evenements(e, O.EV.POUSSE).filter((v) => v[5] === 1);
    if (fort.length) probleme('coéquipier', 'une glissade pousse un coéquipier comme un adversaire');
    else if (e.np[0]) probleme('coéquipier', 'la chute d\'un coéquipier compte comme une poussée');
    else ok('coéquipier : la glissade ne le projette pas, et sa chute ne compte pour personne');
  }

  // Bousculade : un pingouin qui tombe peu après un contact avec un adversaire compte comme poussé ; plus tard, non.
  for (const [delai, attendu] of [[10, 1], [O.CREDIT + 20, 0]]) {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, [0, 1]); placer(e, 0, 0, 0); placer(e, 1, 3, 0);
    e.pq[1] = 0; e.pk[1] = e.k - delai;
    couler(e, 3, 0);
    attendre(s, 2);
    if (e.np[0] !== attendu) probleme('poussée', `contact ${delai} ticks avant la chute : ${e.np[0]} poussée (${attendu} attendue)`);
    else if (attendu) ok(`poussée : une chute moins de ${String(O.CREDIT / 20).replace('.', ',')} s après un contact compte pour l'adversaire`);
    else ok('poussée : une chute longtemps après le contact ne compte pour personne');
  }

  // Glaçons : fissure, puis eau, puis regel (le pingouin dessus pendant la fissure ne tombe pas encore).
  {
    const s = banquise('chacun4'), e = s.etat, i = ici(e, 0, 0);
    ranger(e, [0]); placer(e, 0, 0, 0);
    e.gs[i] = G.FISSURE; e.gt[i] = e.k + 10;
    attendre(s, 5);
    const debout = e.vi[0] === V.GLACE;
    attendre(s, 7);
    const coule = e.gs[i] === G.EAU && e.vi[0] === V.EAU;
    attendre(s, O.EAU_DUREE);
    const regel = e.gs[i] === G.REGEL;
    attendre(s, O.REGEL_DUREE + 2);
    if (!debout) probleme('glaçons', 'le pingouin tombe dès la fissure');
    else if (!coule) probleme('glaçons', 'le glaçon fissuré ne coule pas, ou le pingouin dessus ne tombe pas');
    else if (!regel || e.gs[i] !== G.SOLIDE) probleme('glaçons', `glaçon dans l'état ${e.gs[i]} après l'eau et le regel`);
    else ok(`glaçons : fissure, puis eau ${String(O.EAU_DUREE / 20).replace('.', ',')} s, puis regel, puis glace solide`);
  }

  // Grande fonte : elle part du bord, ne regèle jamais, et finit par tout avaler.
  {
    // Deux adversaires restent au centre : la manche dure jusqu'au dernier glaçon.
    const s = banquise('chacun4', 'carree'), e = s.etat, m = (e.NG - 1) >> 1;
    ranger(e, [0, 1]); placer(e, 0, 0, 0); placer(e, 1, 0, 0); e.px[1] = 1;
    e.tE = e.k + 1;
    attendre(s, 2);
    const coin = ici(e, m, m - 1), milieu = ici(e, 0, 0);
    const bordFissure = e.gs[coin] === G.FISSURE && e.gp[coin];
    const centreIntact = e.gs[milieu] === G.SOLIDE;
    let regel = 0;
    while (e.ph === 1 && s.k() < 20000) {
      s.avancer([]);
      if (e.vi[0] === V.GLACE) for (let j = 0; j < e.gm.length; j++) if (e.gp[j] && e.gs[j] >= G.REGEL) regel++;
      if (e.vi[0] === V.GLACE && e.vi[1] === V.GLACE) for (let j = 0; j < e.gm.length; j++) if (e.gp[j] && e.gs[j] === G.SOLIDE) regel++;
    }
    const restants = e.gm.filter((x, j) => x && e.gs[j] !== G.EAU).length;
    if (!bordFissure || !centreIntact) probleme('grande fonte', 'elle ne commence pas par le bord');
    else if (regel) probleme('grande fonte', 'des glaçons fondus pour de bon ont regelé');
    else if (restants) probleme('grande fonte', `${restants} glaçons tiennent encore quand le centre a fondu`);
    else if (e.ph === 1 || e.vi.slice(0, e.nc).some((v) => v === V.GLACE)) probleme('grande fonte', 'la manche ne s\'est pas finie');
    else ok('grande fonte : du bord vers le centre, sans regel, jusqu\'à ce que tout le monde soit à l\'eau');
  }

  // Vagues : il reste toujours de la glace solide, même au plus fort (parties entre robots).
  {
    let pire = 1e9, ou = '';
    for (const carte of O.CARTES) for (const mode of ['duel', 'chacun8']) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, 31 + carte.length * 7, { mode, carte, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) });
      while (!s.resultat && s.k() < 20000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph !== 1 || e.k >= e.tE) continue;
        let solides = 0;
        for (let i = 0; i < e.gm.length; i++) if (e.gm[i] && e.gs[i] === G.SOLIDE) solides++;
        if (solides < pire) { pire = solides; ou = `${carte} (${mode})`; }
      }
    }
    if (pire < 4) probleme('vagues', `seulement ${pire} glaçons solides avant la grande fonte (${ou})`);
    else ok(`vagues : au pire ${pire} glaçons solides avant la grande fonte (${ou})`);
  }

  // Banquises : la même vue de chaque pingouin (quart de tour), départs sur la glace, à la même distance du centre.
  {
    const faux = [];
    for (const carte of O.CARTES) for (const n of [2, 4, 8]) {
      const NG = O.tailleGrille(n), m = (NG - 1) >> 1, ca = O.CARTES.indexOf(carte);
      let cases = 0;
      for (let dy = -m; dy <= m; dy++) for (let dx = -m; dx <= m; dx++) {
        if (O.dansForme(ca, m, dx, dy)) cases++;
        if (O.dansForme(ca, m, dx, dy) !== O.dansForme(ca, m, -dy, dx)) { faux.push(`${carte} (${NG} × ${NG}) n'a pas la symétrie d'un quart de tour`); dy = m + 1; break; }
      }
      if (cases < 2 * n + 6) faux.push(`${carte} (${NG} × ${NG}) : ${cases} glaçons seulement`);
      const e = { ca, NG }, places = [];
      for (let s = 0; s < n; s++) {
        const p = O.caseDepart(e, s, n);
        if (!O.dansForme(ca, m, p[0], p[1])) faux.push(`${carte} : départ ${s} sur ${n} dans l'eau`);
        if (places.some((q) => q[0] === p[0] && q[1] === p[1])) faux.push(`${carte} : deux départs sur le même glaçon (${n} pingouins)`);
        places.push(p);
      }
      const d = places.map((p) => p[0] * p[0] + p[1] * p[1]);
      const pairs = d.filter((_, s) => s % 2 === 0), impairs = d.filter((_, s) => s % 2 === 1);
      if (new Set(n === 8 ? pairs : d).size > 1 || (n === 8 && new Set(impairs).size > 1)) faux.push(`${carte} : départs pas à la même distance du centre (${n} pingouins)`);
    }
    if (faux.length) probleme('banquises', faux.slice(0, 6).join(' ; '));
    else ok(`banquises : les ${O.CARTES.length} formes sont les mêmes vues de chaque pingouin, départs sur la glace et à égale distance du centre`);
  }

  // Trophées d'une manche : 2 par équipe devancée (tenir plus longtemps sur la glace), 1 par poisson doré.
  for (const mode of ['chacun4', 'duos']) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 777, { mode, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) });
    while (s.etat.ph !== 2 && s.k() < 20000) s.avancer([]);
    const e = s.etat, faux = [];
    for (let t = 0; t < e.nt; t++) {
      let attendu = 0;
      for (let u = 0; u < e.nt; u++) if (u !== t && e.rb[u] < e.rb[t]) attendu++;
      attendu = attendu * O.RANG_POINTS + e.rf[t];
      if (e.rp[t] !== attendu || e.pt[t] !== attendu) faux.push(`équipe ${t} : ${e.rp[t]} trophées pour ${e.rb[t]} ticks sur la glace et ${e.rf[t]} poissons (${attendu} attendus)`);
    }
    if (faux.length) probleme(`points (${mode})`, faux.join(' ; '));
    else ok(`trophées de la manche (${mode}) : tenue ${e.rb.slice(0, e.nt).join(', ')}, poissons ${e.rf.slice(0, e.nt).join(', ')} → trophées ${e.rp.slice(0, e.nt).join(', ')}`);
  }

  // Poisson doré : le pingouin qui le touche l'attrape (un trophée pour son équipe, tout de suite).
  {
    const s = banquise('duos'), e = s.etat;
    ranger(e, [0]); placer(e, 0, 0, 0);
    e.pf = ici(e, 2, 0); e.pft = e.k + 400;
    attendre(s, 6);
    const avant = e.fi[0];
    attendre(s, 40, [o(0, 1, 100, 0)]);
    const pris = evenements(e, O.EV.PRIS);
    if (avant) probleme('poisson', 'attrapé à deux glaçons de distance');
    else if (e.fi[0] !== 1 || e.pf !== -1 || !pris.length || pris[0][3] !== 0) probleme('poisson', `non attrapé en marchant dessus (poissons ${e.fi[0]}, glaçon ${e.pf})`);
    else if (e.pt[e.eq[0]] !== 1 || e.rf[e.eq[0]] !== 1 || e.pt.some((v, t) => t !== e.eq[0] && v)) probleme('poisson', `trophées ${e.pt.slice(0, e.nt)} après un poisson (1 pour l'équipe 0 attendu)`);
    else ok('poisson doré : le pingouin qui le touche l\'attrape, son équipe gagne un trophée');
  }

  // Poisson doré : il repart au bout de 7 s, ou dès que son glaçon coule.
  {
    const s = banquise('chacun4'), e = s.etat;
    ranger(e, []);
    e.pf = ici(e, 0, 0); e.pft = e.k + O.POISSON_DUREE;
    attendre(s, O.POISSON_DUREE - 4);
    const encore = e.pf;
    attendre(s, 8);
    const parti = evenements(e, O.EV.PARTI);
    const s2 = banquise('chacun4'), e2 = s2.etat;
    ranger(e2, []);
    e2.pf = ici(e2, 0, 0); e2.pft = e2.k + 400;
    attendre(s2, 3); couler(e2, 0, 0); attendre(s2, 2);
    const coule = evenements(e2, O.EV.PARTI);
    if (encore < 0 || e.pf !== -1 || !parti.length || parti[0][4] !== 0) probleme('poisson', `il ne repart pas au bout de ${O.POISSON_DUREE} ticks`);
    else if (e2.pf !== -1 || !coule.length || coule[0][4] !== 1) probleme('poisson', 'il reste sur un glaçon qui a coulé');
    else if (e.fi.some((v) => v) || e2.fi.some((v) => v)) probleme('poisson', 'compté sans avoir été attrapé');
    else ok('poisson doré : il repart au bout de 7 s, ou quand son glaçon coule');
  }

  // Poisson doré : il saute sur un glaçon solide, à deux glaçons au moins de tout pingouin.
  {
    const faux = [];
    let vus = 0;
    for (let g = 1; g <= 30; g++) {
      const mode = ['chacun8', 'chacun4', 'equipes', 'duos'][g % 4], n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, g * 5099, { mode, camps: n, ctl: new Array(n).fill(2) });
      let dernier = 0;
      while (!s.resultat && s.k() < 30000) {
        s.avancer([]);
        const e = s.etat;
        for (const ev of e.ev) {
          if (ev[2] !== O.EV.POISSON || ev[0] <= dernier) continue;
          dernier = ev[0]; vus++;
          const p = O.centreTuile(e, ev[3]);
          if (e.gs[ev[3]] !== G.SOLIDE) faux.push(`graine ${g} : glaçon dans l'état ${e.gs[ev[3]]}`);
          for (let c = 0; c < e.nc; c++) if (e.vi[c] === V.GLACE && Math.hypot(e.px[c] - p[0], e.py[c] - p[1]) < 2000 - 1) faux.push(`graine ${g} : à ${Math.round(Math.hypot(e.px[c] - p[0], e.py[c] - p[1]))} du pingouin ${c}`);
        }
      }
    }
    if (faux.length) probleme('poisson', faux.slice(0, 3).join(' ; '));
    else if (vus < 60) probleme('poisson', `${vus} poissons seulement en 30 parties de 3 manches`);
    else ok(`poisson doré : ${vus} poissons en 30 parties, toujours sur un glaçon solide, à 2 glaçons au moins de chacun`);
  }

  // Poissons par manche : aucun aux niveaux 1 à 3, 1 en duel, 2 sinon, 3 en ligne à cinq équipes ou plus.
  {
    const compte = (config) => { const s = new TR.Simulation(sim, 5, config); return s.etat.pfm; };
    const c8 = sim.modes.chacun8.equipes.length;
    const l = [compte({ niv: 1, camps: 2, ctl: [0, 1] }), compte({ niv: 3, camps: 2, ctl: [0, 1] }), compte({ niv: 7, camps: 2, ctl: [0, 1] }),
      compte({ niv: 4, camps: 4, ctl: [0, 1, 1, 1] }), compte({ niv: 9, camps: 8, ctl: [0, 1, 1, 1, 1, 1, 1, 1] }),
      compte({ mode: 'chacun8', camps: c8, ctl: new Array(c8).fill(1) }), compte({ mode: 'equipes', camps: 8, ctl: new Array(8).fill(1) }), compte({ mode: 'chacun4', camps: 4, ctl: new Array(4).fill(1) })];
    if (l.join() !== '0,0,1,2,2,3,2,2') probleme('poisson', `poissons par manche ${l.join(', ')} (0, 0, 1, 2, 2, 3, 2, 2 attendus)`);
    else ok('poissons par manche : aucun aux niveaux 1 à 3, 1 en duel, 2 sinon, 3 en ligne à huit');
  }

  // Carrière (une manche) : les poissons ne font jamais gagner une autre équipe que la dernière sur la glace.
  {
    const faux = [];
    let parties = 0, poissons = 0;
    for (const niv of [4, 9, 14, 16, 19, 20]) for (let g = 1; g <= 25; g++) {
      const L = O.NIVEAUX[niv - 1];
      const s = new TR.Simulation(sim, g * 613 + niv, { niv, camps: L.n, ctl: new Array(L.n).fill(3) });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      const e = s.etat, max = Math.max(...e.rb.slice(0, e.nt)), derniers = [];
      for (let t = 0; t < e.nt; t++) if (e.rb[t] === max) derniers.push(t);
      parties++; poissons += e.fi.reduce((a, b) => a + b, 0);
      if (derniers.length === 1 && s.resultat.gagnant !== derniers[0]) faux.push(`niveau ${niv}, graine ${g} : gagnant ${s.resultat.gagnant}, dernier sur la glace ${derniers[0]} (trophées ${e.pt.slice(0, e.nt)})`);
    }
    if (faux.length) probleme('poisson', faux.slice(0, 3).join(' ; '));
    else if (!poissons) probleme('poisson', 'aucun poisson attrapé par les robots de la carrière');
    else ok(`carrière : sur ${parties} parties (${poissons} poissons attrapés), la dernière équipe sur la glace gagne toujours`);
  }

  // Équité : sur 60 parties entre robots de même force, chaque place gagne à son tour.
  for (const mode of ['duel', 'chacun4', 'equipes']) {
    const n = sim.modes[mode].equipes.length, gains = [];
    let nuls = 0;
    for (let g = 1; g <= 60; g++) {
      const s = new TR.Simulation(sim, g * 104729, { mode, camps: n, ctl: new Array(n).fill(2) });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      const r = s.resultat.gagnant;
      if (r < 0) nuls++; else gains[r] = (gains[r] || 0) + 1;
    }
    const nt = Math.max(...sim.modes[mode].equipes) + 1, juste = (60 - nuls) / nt;
    const max = Math.max(...Array.from({ length: nt }, (_, t) => gains[t] || 0));
    if (max > juste * 2.2) probleme(`équité (${mode})`, `victoires ${Array.from({ length: nt }, (_, t) => gains[t] || 0).join(', ')} sur 60`);
    else ok(`équité (${mode}) : victoires ${Array.from({ length: nt }, (_, t) => gains[t] || 0).join(', ')} sur 60 (nuls ${nuls})`);
  }

  // Robots : les forts battent les faibles.
  {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [1, 3] : [3, 1] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    if (g < 45) probleme('robots', `le robot difficile ne gagne que ${g} parties sur 60 contre le facile`);
    else ok(`robots : le difficile bat le facile ${g} fois sur 60`);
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
