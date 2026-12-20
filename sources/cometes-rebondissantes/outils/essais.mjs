// Comètes Rebondissantes : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Chaque essai prépare une station où tous les gardiens sont de vrais joueurs immobiles et où aucune
// comète n'apparaît seule, pose une comète à la main, puis fait avancer le temps (et bouger le gardien 0
// avec de vrais ordres).
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, C = O.C;

  function station(mode, carte = 'ouverte') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.cm = []; e.na = 1e9; e.nd = 0; e.fl |= O.F_FORT;
    return s;
  }
  // Pose une comète au point (z, t) du repère du côté s, lancée vers (vz, vt) à la vitesse de départ.
  function comete(e, s, z, t, vz, vt, opts = {}) {
    const a = O.axes(e.S, s), p = O.versMonde(e.S, s, z, t), g = O.geom(e);
    const cm = [e.ni++, p[0], p[1], 0, 0, 100, opts.doree ? Math.trunc(g.VC * 112 / 100) : g.VC, opts.l ?? -1, opts.doree ? 1 : 0, 0, e.k, 0, 0];
    const dx = Math.trunc((a[0] * vz + a[2] * vt) / 1024), dy = Math.trunc((a[1] * vz + a[3] * vt) / 1024);
    const m = Math.round(Math.hypot(dx, dy)), v = Math.trunc(cm[C.B] * cm[C.SP] / 100);
    cm[C.VX] = Math.trunc(dx * v / m); cm[C.VY] = Math.trunc(dy * v / m);
    e.cm.push(cm);
    return cm;
  }
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  function evenements(e, type) { return e.ev.filter((v) => v[2] === type); }
  const coteDe = (e, c) => e.sd[c];

  // Renvoi : la comète repart vers le centre, plus vite, touchée par le gardien.
  {
    const s = station('chacun4'), e = s.etat, s0 = coteDe(e, 0), g = O.geom(e);
    const cm = comete(e, s0, g.DP - 3000, 0, 1000, 0);
    attendre(s, 25);
    const a = O.axes(e.S, s0), vz = Math.trunc((cm[C.VX] * a[0] + cm[C.VY] * a[1]) / 1024);
    if (!e.cm.includes(cm)) probleme('renvoi', 'la comète est entrée dans la porte malgré le bouclier');
    else if (vz >= 0) probleme('renvoi', 'la comète ne repart pas vers le centre');
    else if (cm[C.L] !== 0) probleme('renvoi', `dernier toucheur ${cm[C.L]} au lieu de 0`);
    else if (cm[C.SP] !== 106) probleme('renvoi', `vitesse ${cm[C.SP]} % au lieu de 106 %`);
    else if (!evenements(e, O.EV.RENVOI).length) probleme('renvoi', 'aucun évènement « renvoi »');
    else ok('renvoi : la comète repart vers le centre, 6 % plus vite, marquée au nom du gardien');
  }

  // Renvoi de biais : touchée au bout du bouclier, la comète part de côté.
  {
    const s = station('chacun4'), e = s.etat, s0 = coteDe(e, 0), g = O.geom(e);
    const cm = comete(e, s0, g.DP - 3000, g.PW - 100, 1000, 0);
    attendre(s, 25);
    const a = O.axes(e.S, s0), vt = Math.trunc((cm[C.VX] * a[2] + cm[C.VY] * a[3]) / 1024);
    if (vt < 100) probleme('renvoi de biais', `vitesse de côté ${vt} après un choc au bout droit du bouclier`);
    else ok('renvoi de biais : touchée au bout du bouclier, la comète part de côté');
  }

  // But : une comète touchée par un adversaire marque pour lui ; la dorée vaut 3 points.
  for (const doree of [false, true]) {
    const s = station('chacun4'), e = s.etat, s0 = coteDe(e, 0), g = O.geom(e);
    e.pp[0] = -(g.G - g.PW + 250);                           // bouclier poussé à gauche
    comete(e, s0, g.R - 3000, g.G - 900, 1000, 0, { l: 2, doree });
    attendre(s, 25);
    const buts = evenements(e, O.EV.BUT), val = doree ? 3 : 1;
    if (!buts.length) probleme('but', 'la comète n\'est pas entrée');
    else if (e.bt[e.eq[2]] !== val || e.pb[2] !== val || e.en[0] !== 1) probleme('but', `points ${e.bt[e.eq[2]]}, marqueur ${e.pb[2]}, encaissées ${e.en[0]} (${val}, ${val}, 1 attendus)`);
    else ok(doree ? 'comète dorée : 3 points pour le dernier qui l\'a touchée' : 'but : 1 point pour le dernier qui a touché la comète, 1 comète encaissée');
  }

  // Sa propre comète, celle d'un coéquipier ou une comète que personne n'a touchée : rien.
  for (const [mode, qui, texte] of [['chacun4', 0, 'sa propre comète'], ['equipes', 'ami', 'la comète d\'un coéquipier'], ['chacun4', -1, 'une comète que personne n\'a touchée']]) {
    const s = station(mode), e = s.etat, s0 = coteDe(e, 0), g = O.geom(e);
    const l = qui === 'ami' ? [...e.eq.keys()].find((c) => c > 0 && c < e.nc && e.eq[c] === e.eq[0]) : qui;
    e.pp[0] = -(g.G - g.PW + 250);
    comete(e, s0, g.R - 3000, g.G - 900, 1000, 0, { l });
    attendre(s, 25);
    const buts = evenements(e, O.EV.BUT), total = e.bt.reduce((x, y) => x + y, 0);
    if (!buts.length) probleme(texte, 'la comète n\'est pas entrée');
    else if (total !== 0 || buts[0][4] !== -1) probleme(texte, `${total} points marqués`);
    else ok(`${texte} dans sa porte : aucun point`);
  }

  // Murs : un côté sans gardien (1 contre 1) renvoie la comète, qui reste dans la station.
  {
    const s = station('duel'), e = s.etat, g = O.geom(e);
    const libre = [0, 1, 2, 3].find((c) => e.qs[c] < 0);
    const cm = comete(e, libre, g.R - 2500, 0, 1000, 0);
    attendre(s, 30);
    const a = O.axes(e.S, libre), z = O.profondeur(a, cm[C.X], cm[C.Y]);
    if (!e.cm.includes(cm)) probleme('mur', 'la comète est sortie par un côté sans porte');
    else if (z > g.R - 3000 + 200 && Math.trunc((cm[C.VX] * a[0] + cm[C.VY] * a[1]) / 1024) > 0) probleme('mur', 'la comète n\'a pas rebondi');
    else ok('murs : un côté sans gardien renvoie la comète');
  }

  // Renvoi puissant : bouclier chargé juste avant le choc, la comète part 1,65 fois plus vite ; recharge.
  {
    const s = station('chacun4'), e = s.etat, s0 = coteDe(e, 0), g = O.geom(e);
    const cm = comete(e, s0, g.DP - 1100, 0, 1000, 0);
    s.avancer([[0, 1, 2]]);
    attendre(s, 8);
    const v = O.vitesse(cm), normale = Math.trunc(cm[C.B] * cm[C.SP] / 100);
    if (!cm[C.F] || !evenements(e, O.EV.FORT).length) probleme('renvoi puissant', 'la comète n\'est pas partie en renvoi puissant');
    else if (v !== Math.trunc(normale * 165 / 100)) probleme('renvoi puissant', `vitesse ${v} pour ${normale} (1,65 fois attendu)`);
    else {
      const avant = e.pr[0];
      s.avancer([[0, 2, 2]]);
      if (e.pr[0] !== avant) probleme('renvoi puissant', 'rechargé avant la fin de la recharge');
      else ok(`renvoi puissant : 1,65 fois plus vite, puis ${String(O.RECHARGE / 20).replace('.', ',')} s de recharge`);
    }
  }

  // Bouclier : il glisse au doigt, sans sortir de sa porte.
  {
    const s = station('chacun4'), e = s.etat, g = O.geom(e);
    attendre(s, 80, [[0, 1, 1, 100]]);
    const lim = g.G - g.PW + 250;
    if (e.pp[0] !== lim) probleme('bouclier', `position ${e.pp[0]} après un long glissement (butée ${lim} attendue)`);
    else ok('bouclier : il glisse le long de la porte et s\'arrête au bout');
  }

  // Portails : la comète ressort par le portail d'en face.
  {
    const s = station('chacun4', 'portails'), e = s.etat;
    const p = e.po[0], cm = [e.ni++, p[0], p[1], 50, 0, 100, 250, -1, 0, 0, e.k, 0, 0];
    e.cm.push(cm);
    attendre(s, 1);
    const d = Math.hypot(cm[C.X] + p[0], cm[C.Y] + p[1]);
    if (!evenements(e, O.EV.PORTAIL).length || d > O.PORTAIL) probleme('portails', `la comète n'est pas ressortie par le portail d'en face (à ${Math.round(d)} de lui)`);
    else ok('portails : la comète ressort par le portail d\'en face, à la même vitesse');
  }

  // Stations : la même devant chaque porte (obstacles et portails tournent avec les côtés).
  {
    const faux = [];
    for (const carte of O.ARENES) for (const mode of ['chacun4', 'chacun8']) {
      const s = station(mode, carte), e = s.etat, S = e.S;
      const fixes = e.ob.filter((o) => o[3] !== O.O.LUNE && o[3] !== O.O.POTEAU);
      const cle = (x, y) => `${Math.round(x / 40)},${Math.round(y / 40)}`;
      const ici = new Set(fixes.map((o) => cle(o[0], o[1])));
      for (const o of fixes) {
        const a = O.axes(S, 0), z = O.profondeur(a, o[0], o[1]), t = O.decalage(a, o[0], o[1]);
        // Le même point vu depuis le côté suivant.
        const q = O.versMonde(S, 1, z, t);
        let trouve = false;
        for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) if (ici.has(`${Math.round(q[0] / 40) + dx},${Math.round(q[1] / 40) + dy}`)) trouve = true;
        if (!trouve) { faux.push(`${carte} (${mode})`); break; }
      }
    }
    if (faux.length) probleme('stations', `pas la même devant chaque porte : ${faux.join(', ')}`);
    else ok(`stations : les ${O.ARENES.length} arènes sont les mêmes devant chaque porte (4 et 8 côtés)`);
  }

  // Jamais de comète hors de la station (parties entières entre robots, chaque arène).
  {
    let pire = 0, ou = '';
    for (const carte of O.ARENES) for (const mode of ['duel', 'chacun8']) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, 99 + carte.length, { mode, carte, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) });
      while (!s.resultat && s.k() < 2000) {
        s.avancer([]);
        const e = s.etat, g = O.geom(e);
        for (const cm of e.cm) for (let c = 0; c < e.S; c++) {
          const a = O.axes(e.S, c), z = O.profondeur(a, cm[C.X], cm[C.Y]), t = O.decalage(a, cm[C.X], cm[C.Y]);
          const porte = e.qs[c] >= 0 && Math.abs(t) < g.G;
          if (!porte && z - g.R > pire) { pire = z - g.R; ou = `${carte} (${mode})`; }
        }
      }
    }
    if (pire > 0) probleme('station fermée', `une comète est sortie de ${pire} unités par un mur (${ou})`);
    else ok('station fermée : aucune comète ne passe un mur, dans aucune arène');
  }

  // Points d'une manche : autant de points que d'équipes devancées.
  for (const mode of ['chacun4', 'duos']) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 777, { mode, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) });
    while (s.etat.ph !== 2 && s.k() < 20000) s.avancer([]);
    const e = s.etat, faux = [];
    for (let t = 0; t < e.nt; t++) {
      let attendu = 0;
      for (let u = 0; u < e.nt; u++) if (u !== t && e.rb[u] < e.rb[t]) attendu++;
      if (e.rp[t] !== attendu || e.pt[t] !== attendu) faux.push(`équipe ${t} : ${e.rp[t]} points pour ${e.rb[t]} buts (${attendu} attendus)`);
    }
    if (faux.length) probleme(`points (${mode})`, faux.join(' ; '));
    else ok(`points de la manche (${mode}) : buts ${e.rb.slice(0, e.nt).join(', ')} → points ${e.rp.slice(0, e.nt).join(', ')}`);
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

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort).
  {
    const durs = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      let gagnes = 0;
      for (let g = 1; g <= 10; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
      }
      if (!gagnes) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 10 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné au moins une fois sur 10 par le robot le plus fort');
  }
}
