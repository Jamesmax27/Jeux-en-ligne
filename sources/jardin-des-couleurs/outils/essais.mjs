// Jardin des Couleurs : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Chaque essai prépare un jardin vide où tous les jardiniers sont de vrais joueurs immobiles, place
// les fleurs et les jardiniers à la main, puis fait marcher le jardinier 0 avec de vrais ordres.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, U = O.U, DEMI = O.DEMI;

  function arene(mode) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    for (let i = 0; i < e.g.length; i++) { e.g[i] = 0; e.d[i] = 0; }
    e.bo = []; e.nb = 1e9;                                   // aucun bonus ne pousse tout seul
    // Les autres jardiniers rangés le long du bord du bas, loin de tout.
    for (let c = 1; c < e.nc; c++) placer(e, c, 1 + 2 * c, e.W - 1);
    return s;
  }
  function placer(e, c, i, j) { e.x[c] = i * U + (U >> 1); e.y[c] = j * U + (U >> 1); }
  function caseDe(e, i, j) { return e.g[j * e.W + i]; }
  function poserFleur(e, i, j, c) { e.g[j * e.W + i] = c + 1; }
  function marcher(s, jx, jy, ticks) {
    s.avancer([[0, 1, 1, jx, jy]]);
    for (let t = 1; t < ticks; t++) s.avancer([]);
    s.avancer([[0, 2, 1, 0, 0]]);
  }
  function evenements(e, type) { return e.ev.filter((v) => v[2] === type); }

  // Frontière : les fleurs d'une autre équipe arrêtent le jardinier, et ne changent pas de couleur.
  {
    const s = arene('chacun4'), e = s.etat;
    placer(e, 0, 5, 5); poserFleur(e, 7, 5, 1);
    marcher(s, 100, 0, 40);
    if (Math.floor((e.x[0] + DEMI) / U) >= 7) probleme('frontière', `le jardinier est entré dans les fleurs du jardinier 2 (x = ${e.x[0]})`);
    else if (caseDe(e, 7, 5) !== 2) probleme('frontière', 'les fleurs de l\'autre ont changé de couleur');
    else if (caseDe(e, 6, 5) !== 1) probleme('frontière', 'la case traversée n\'a pas fleuri');
    else if (!evenements(e, O.EV.BLOQUE).length) probleme('frontière', 'aucun évènement « bloqué » (son, rebond)');
    else ok('frontière : arrêté devant les fleurs d\'un adversaire, qui gardent leur couleur ; la case traversée fleurit');
  }

  // Coéquipiers : on marche sur leurs fleurs sans les prendre.
  {
    const s = arene('equipes'), e = s.etat;
    const ami = [...e.eq.keys()].find((c) => c > 0 && c < e.nc && e.eq[c] === e.eq[0]);
    placer(e, 0, 5, 5); poserFleur(e, 7, 5, ami);
    marcher(s, 100, 0, 20);
    if (Math.floor(e.x[0] / U) < 8) probleme('coéquipiers', `bloqué par les fleurs d'un coéquipier (x = ${e.x[0]})`);
    else if (caseDe(e, 7, 5) !== ami + 1) probleme('coéquipiers', 'les fleurs du coéquipier ont été prises');
    else ok('coéquipiers : on traverse leurs fleurs, qui restent les leurs');
  }

  // Boucle fermée : l'intérieur fleurit d'un coup.
  const anneau = (e) => {
    for (let i = 4; i <= 8; i++) for (let j = 4; j <= 8; j++) if (i === 4 || i === 8 || j === 4 || j === 8) poserFleur(e, i, j, 0);
    e.g[4 * e.W + 6] = 0;                                  // une porte en haut
    placer(e, 0, 6, 3);
  };
  const interieur = (e) => { let n = 0; for (let i = 5; i <= 7; i++) for (let j = 5; j <= 7; j++) if (caseDe(e, i, j) === 1) n++; return n; };
  {
    const s = arene('chacun4'), e = s.etat;
    anneau(e);
    marcher(s, 0, 100, 6);
    const boucles = evenements(e, O.EV.BOUCLE);
    if (interieur(e) !== 9) probleme('boucle', `${interieur(e)} cases sur 9 ont fleuri à l'intérieur`);
    else if (!boucles.length || boucles[0][4] < 9) probleme('boucle', 'aucun évènement « boucle » de 9 cases');
    else if (e.nl[0] !== 1) probleme('boucle', `compteur de boucles ${e.nl[0]}`);
    else ok('boucle fermée : les 9 cases de l\'intérieur fleurissent d\'un coup');
  }
  {
    const s = arene('chacun4'), e = s.etat;
    anneau(e); placer(e, 1, 6, 6);                         // un adversaire est dedans
    marcher(s, 0, 100, 6);
    if (interieur(e) > 1) probleme('boucle occupée', `${interieur(e)} cases ont fleuri alors qu'un adversaire est dedans`);
    else ok('boucle occupée : rien ne fleurit tant qu\'un adversaire est à l\'intérieur');
  }
  {
    const s = arene('equipes'), e = s.etat;
    const ami = [...e.eq.keys()].find((c) => c > 0 && c < e.nc && e.eq[c] === e.eq[0]);
    anneau(e);
    for (let i = 4; i <= 8; i++) poserFleur(e, i, 8, ami);  // le bas de l'anneau est au coéquipier
    marcher(s, 0, 100, 6);
    if (interieur(e) !== 9) probleme('boucle d\'équipe', `${interieur(e)} cases sur 9 avec les fleurs d'un coéquipier dans l'anneau`);
    else ok('boucle d\'équipe : les fleurs des coéquipiers ferment la boucle aussi');
  }

  // Bonus.
  {
    const s = arene('chacun4'), e = s.etat;
    placer(e, 0, 9, 9);
    e.bo = [[99, O.B_ARROSOIR, 9 * e.W + 10, e.k + 1000]];
    marcher(s, 100, 0, 4);
    let n = 0;
    for (let i = 8; i <= 12; i++) for (let j = 7; j <= 11; j++) if (caseDe(e, i, j) === 1) n++;
    if (n !== 25) probleme('arrosoir', `${n} cases sur 25 ont fleuri autour de l'arrosoir`);
    else if (e.bo.length) probleme('arrosoir', 'le bonus est resté au sol');
    else ok('arrosoir : un carré de 5 × 5 cases fleurit d\'un coup');
  }
  {
    const s = arene('chacun4'), e = s.etat;
    placer(e, 0, 5, 5); poserFleur(e, 7, 5, 1);
    e.bo = [[99, O.B_PELLE, 5 * e.W + 6, e.k + 1000]];
    marcher(s, 100, 0, 20);
    if (Math.floor(e.x[0] / U) < 8) probleme('pelle', `toujours arrêté avec la pelle (x = ${e.x[0]})`);
    else if (caseDe(e, 7, 5) !== 1 || e.nv[0] !== 1) probleme('pelle', 'les fleurs traversées avec la pelle n\'ont pas été prises');
    else ok(`pelle : pendant ${O.PELLE / 20} s, on traverse les fleurs des autres et on les prend`);
  }
  {
    const s = arene('chacun4'), e = s.etat;
    placer(e, 0, 3, 9);
    let x0 = e.x[0]; marcher(s, 100, 0, 1); const normal = e.x[0] - x0;
    e.tu[0] = e.k + 100;
    x0 = e.x[0]; marcher(s, 100, 0, 1); const turbo = e.x[0] - x0;
    if (!(turbo * 2 === normal * 3)) probleme('graines turbo', `pas de ${normal} puis ${turbo} (une fois et demie plus vite attendu)`);
    else ok(`graines turbo : ${normal} puis ${turbo} millièmes de case par tick`);
  }

  // Points d'une manche : autant de points que d'équipes devancées.
  {
    for (const mode of ['chacun4', 'duos']) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, 777, { mode, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) });
      while (s.etat.ph !== 2 && s.k() < 20000) s.avancer([]);
      const e = s.etat, faux = [];
      for (let t = 0; t < e.nt; t++) {
        let attendu = 0;
        for (let u = 0; u < e.nt; u++) if (u !== t && e.rc[u] < e.rc[t]) attendu++;
        if (e.rp[t] !== attendu || e.pt[t] !== attendu) faux.push(`équipe ${t} : ${e.rp[t]} points pour ${e.rc[t]} fleurs (${attendu} attendus)`);
      }
      if (faux.length) probleme(`points (${mode})`, faux.join(' ; '));
      else ok(`points de la manche (${mode}) : fleurs ${e.rc.slice(0, e.nt).join(', ')} → points ${e.rp.slice(0, e.nt).join(', ')}`);
    }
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
        while (!s.resultat && s.k() < 20000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
      }
      if (!gagnes) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 10 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné au moins une fois sur 10 par le robot le plus fort');
  }
}
