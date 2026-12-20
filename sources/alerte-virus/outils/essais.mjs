// Alerte Virus : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// La plupart des essais préparent une salle où tous les programmes sont de vrais joueurs immobiles, rangés loin du
// milieu, choisissent l'infecté et son compte à rebours à la main, puis font avancer le temps (et bouger les
// programmes avec de vrais ordres). Les derniers font jouer des robots : chasse, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;

  // Une salle en pleine manche ; l'infecté est c (−1 : personne), sans fin de compte à rebours.
  function salle(mode, carte = 'ouvert', infecte = -1) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    for (let c = 0; c < e.nc; c++) placer(e, c, ...coin(e, c));
    donner(e, infecte);
    return s;
  }
  // Une place libre loin du milieu pour le programme c (sur un cercle à 80 % du demi-côté, chacun la sienne).
  function coin(e, c) {
    for (let i = 0; i < 64; i++) {
      const d = (c * 8 + i) % 64, r = Math.trunc(e.HS * 80 / 100);
      const x = Math.trunc(TR.cosinus(d) * r / 1024), y = Math.trunc(TR.sinus(d) * r / 1024);
      if (O.libre(e, x, y, O.PR + 50)) return [x, y];
    }
    return [0, 0];
  }
  function placer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cu[c] = 0; e.cr[c] = 0; e.lt[c] = 0; }
  // c porte le virus, que personne ne vient de lui donner ; son compte à rebours ne finit pas.
  function donner(e, c) { e.iq = c; e.dn = -1; e.dt = 0; e.tE = 1e9; }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;
  // Purge tout de suite l'infecté c, puis attend que le virus soit retombé (s'il le faut) et le donne à « suivant ».
  function purger(s, c, suivant = -1) {
    const e = s.etat;
    donner(e, c); e.tE = tick(e);
    s.avancer([]);
    if (e.ph !== 1) return;
    while (e.pz) s.avancer([]);
    if (suivant >= 0) donner(e, suivant);
  }

  // Charge : ruée de CHARGE_DUREE ticks, puis recharge de CHARGE_RECHARGE avant la suivante.
  {
    const s = salle('duel'), e = s.etat;
    placer(e, 0, -3000, 0); placer(e, 1, 3000, 4000);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    const v1 = e.vx[0], debut = evenements(e, EV.CHARGE).length;
    attendre(s, O.CHARGE_DUREE + 14);
    const v2 = e.vx[0];
    attendre(s, 2, [o(0, 2)]);
    const tropTot = e.nb[0];
    attendre(s, O.CHARGE_RECHARGE);
    attendre(s, 1, [o(0, 2)]);
    if (debut !== 1 || v1 < 300) probleme('charge', `départ : ${debut} charge, vitesse ${v1}`);
    else if (v2 > O.VMAX + 10) probleme('charge', `la ruée dure trop : vitesse ${v2} après ${O.CHARGE_DUREE + 14} ticks`);
    else if (tropTot !== 1) probleme('charge', 'une deuxième charge part avant la recharge');
    else if (e.nb[0] !== 2) probleme('charge', 'la charge ne revient pas après la recharge');
    else ok(`charge : ruée de ${O.CHARGE_DUREE * 50} ms, recharge de ${O.CHARGE_RECHARGE / 20} s`);
  }

  // Charge ordinaire (personne n'a le virus parmi eux) : culbute d'une seconde, puis le programme se relève,
  // étourdi ; le virus ne bouge pas.
  {
    const s = salle('chacun4', 'ouvert', 3), e = s.etat;
    placer(e, 0, -1200, 0); placer(e, 1, 200, 0);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let k0 = -1;
    for (let i = 0; i < 10 && k0 < 0; i++) { s.avancer([]); const c = evenements(e, EV.CHOC); if (c.length) k0 = c[0][1]; }
    const choc = evenements(e, EV.CHOC)[0];
    if (!choc || choc[3] !== 0 || choc[4] !== 1) probleme('bousculade', `choc ${JSON.stringify(choc)}`);
    else if (e.cu[1] - k0 !== O.CULBUTE || e.cr[1] - k0 !== O.CULBUTE + O.ETOURDI) probleme('bousculade', `culbute de ${e.cu[1] - k0} ticks, charge de retour après ${e.cr[1] - k0}`);
    else if (e.iq !== 3 || e.vx[1] <= 0) probleme('bousculade', `virus chez ${e.iq}, vitesse du bousculé ${e.vx[1]}`);
    else {
      let debout = false;
      for (let i = 0; i < O.CULBUTE + 2; i++) { s.avancer([]); if (evenements(e, EV.DEBOUT).some((v) => v[3] === 1)) debout = true; }
      if (!debout) probleme('bousculade', 'le programme bousculé ne se relève pas');
      else ok(`bousculade : culbute de ${O.CULBUTE / 20} s, relevé, charge de retour ${O.ETOURDI / 20} s plus tard ; le virus ne bouge pas`);
    }
  }

  // Transmission : la charge de l'infecté passe le virus, sans culbute ; il ne peut pas revenir tout de suite (la
  // charge du nouvel infecté passe à travers celui qui le lui a donné), puis il le peut.
  {
    const s = salle('duel', 'ouvert', 0), e = s.etat;
    e.tE = tick(e) + 600;
    const tE = e.tE;
    placer(e, 0, -1200, 0); placer(e, 1, 200, 0);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let k0 = -1;
    for (let i = 0; i < 10 && k0 < 0; i++) { s.avancer([]); const v = evenements(e, EV.VIRUS).filter((x) => x[3] === 1); if (v.length) k0 = v[0][1]; }
    const pass = evenements(e, EV.VIRUS).find((x) => x[3] === 1);
    if (!pass || pass[4] !== 0 || pass[5] !== 0) probleme('transmission', `évènement ${JSON.stringify(pass)}`);
    else if (e.iq !== 1 || e.np[0] !== 1 || e.dn !== 0 || e.dt - k0 !== O.RENVOI) probleme('transmission', `infecté ${e.iq}, transmis ${e.np[0]}, donneur ${e.dn}, interdit ${e.dt - k0} ticks`);
    else if (O.enCulbute(e, 1, tick(e)) || O.enCulbute(e, 0, tick(e))) probleme('transmission', 'la charge de l\'infecté fait culbuter');
    else if (e.tE !== tE) probleme('transmission', 'le compte à rebours repart de zéro quand le virus change de porteur');
    else {
      // Retour immédiat : interdit.
      placer(e, 1, 1200, 0); placer(e, 0, -200, 0);
      attendre(s, 1, [o(1, 1, -100, 0), o(1, 2)]);
      attendre(s, 10);
      const bloque = evenements(e, EV.BLOQUE).some((x) => x[3] === 1 && x[4] === 0);
      if (e.iq !== 1 || !bloque) probleme('sans retour', `virus revenu à ${e.iq} (bloqué : ${bloque})`);
      else {
        while (tick(e) < e.dt || tick(e) < e.cr[1]) s.avancer([]);
        placer(e, 1, 1200, 0); placer(e, 0, -200, 0);
        attendre(s, 1, [o(1, 1, -100, 0), o(1, 2)]);
        attendre(s, 10);
        if (e.iq !== 0) probleme('sans retour', `après ${O.RENVOI / 20} s, le virus ne revient toujours pas (infecté ${e.iq})`);
        else ok(`transmission : la charge de l'infecté passe le virus sans culbute, sans remettre le compte à rebours ; pas de retour avant ${O.RENVOI / 20} s`);
      }
    }
  }

  // Deux charges de face (l'une de l'infecté) : les deux culbutent et le virus passe.
  {
    const s = salle('duel', 'ouvert', 0), e = s.etat;
    placer(e, 0, -1100, 0); placer(e, 1, 1100, 0);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2), o(1, 1, -100, 0), o(1, 2)]);
    attendre(s, 8);
    const d = evenements(e, EV.DOUBLE).length;
    if (!d || e.iq !== 1 || !(e.cu[0] > tick(e) - 8) || !(e.cu[1] > tick(e) - 8)) probleme('face à face', `double ${d}, infecté ${e.iq}, culbutes ${e.cu[0]}, ${e.cu[1]}`);
    else ok('face à face : deux charges qui se rencontrent font culbuter les deux, le virus passe');
  }

  // Compte à rebours : 12 s, puis 2 s de moins à chaque tour, 7 s au moins ; après une purge, la salle perd un
  // anneau (jusqu'à 8 × 8 dalles), les programmes du bord sont poussés dedans, le virus retombe 2 s plus tard ;
  // le purgé reste un camp présent (farceur), son curseur part de son corps.
  {
    const n = 8, s = new TR.Simulation(sim, 77, { mode: 'chacun8', carte: 'salle', camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
    while (e.ph !== 1) s.avancer([]);
    const durees = [], faux = [];
    let debut = tick(e) - 1, HT = e.HT;
    if (e.HT !== O.demiDalles(8)) faux.push(`salle de ${e.HT * 2} dalles à 8`);
    while (e.ph === 1 && durees.length < 8) {
      const avant = e.iq, x = e.px[avant], y = e.py[avant];
      while (e.ph === 1 && e.iq === avant) s.avancer([]);
      const purge = evenements(e, EV.PURGE).pop();
      if (!purge || purge[3] !== avant) { faux.push(`purge attendue de ${avant}`); break; }
      durees.push((purge[1] - debut) / 20);
      if (e.vi[avant] || !e.ac[avant] || e.ux[avant] !== x || e.uy[avant] !== y) faux.push(`purgé ${avant} : debout ${e.vi[avant]}, présent ${e.ac[avant]}, curseur (${e.ux[avant]}, ${e.uy[avant]}) au lieu de (${x}, ${y})`);
      if (e.ph !== 1) break;
      const k0 = purge[1];
      while (e.pz) s.avancer([]);
      const v = evenements(e, EV.VIRUS).pop();
      if (!v || v[1] - k0 !== O.PAUSE || v[5] !== 1) faux.push(`virus retombé ${v ? v[1] - k0 : '?'} ticks après la purge`);
      if (e.HT !== Math.max(O.DEMI_MIN, HT - 1) || e.HS !== e.HT * O.DALLE) faux.push(`salle : ${e.HT} dalles (${e.HS}) après la purge ${durees.length}`);
      for (let c = 0; c < n; c++) if (O.debout(e, c) && (Math.abs(e.px[c]) > e.HS - O.PR || Math.abs(e.py[c]) > e.HS - O.PR)) faux.push(`programme ${c} hors de la salle`);
      for (let i = 0; i < e.ob.length; i += 7) if (O.meubleLa(e, i) && e.ob[i + 6] > e.HT) faux.push(`meuble ${i / 7} encore là hors de la salle`);
      HT = e.HT; debut = v[1];
    }
    const attendu = [12, 10, 8, 7, 7, 7, 7];
    if (durees.join() !== attendu.join()) faux.push(`tours de ${durees.join(', ')} s (attendu ${attendu.join(', ')})`);
    if (e.ph !== 2 || e.HT !== O.DEMI_MIN) faux.push(`fin : phase ${e.ph}, salle de ${e.HT * 2} dalles`);
    if (faux.length) probleme('compte à rebours', faux.slice(0, 6).join(' ; '));
    else ok(`compte à rebours : tours de ${durees.join(', ')} s ; la salle passe de ${O.demiDalles(8) * 2} à ${O.DEMI_MIN * 2} dalles de côté ; virus retombé ${O.PAUSE / 20} s après chaque purge`);
  }

  // Farceurs : le curseur suit la croix (sans sortir de la salle), le piège attend 2 s après la purge, puis un
  // toutes les 6 s ; il ralentit le premier programme d'une autre équipe qui passe dessus et s'use ; il disparaît
  // au bout de 12 s ; jamais de piège avant le niveau 4 de la carrière.
  {
    const s = salle('chacun4', 'ouvert', 0), e = s.etat;
    purger(s, 3, 0);
    const faux = [];
    // Le curseur.
    const ux = e.ux[3];
    attendre(s, 1, [o(3, 1, 100, 0)]);
    if (e.ux[3] - ux !== Math.min(O.CURSEUR_VIT, e.HS - 300 - ux)) faux.push(`curseur de ${e.ux[3] - ux} par tick`);
    attendre(s, 200);
    if (e.ux[3] !== e.HS - 300) faux.push(`curseur à ${e.ux[3]} (bord ${e.HS - 300})`);
    attendre(s, 1, [o(3, 1, 0, 0)]);
    // Piège posé sur le programme 1 (en mouvement, il le traverse).
    placer(e, 1, -2000, 2000); placer(e, 2, 5000, -5000); placer(e, 0, -5000, -5000);
    e.ux[3] = -1000; e.uy[3] = 2000; e.pr[3] = 0;
    attendre(s, 1, [o(1, 1, 100, 0), o(3, 2)]);
    const pose = evenements(e, EV.PIEGE).length;
    attendre(s, 1, [o(3, 2)]);
    const second = e.npg[3];
    attendre(s, 20);
    const pris = evenements(e, EV.PIEGE_PRIS).find((v) => v[3] === 1);
    if (pose !== 1 || second !== 1) faux.push(`pièges posés : ${pose} puis ${second}`);
    if (!pris || pris[5] !== 3 || e.npp[3] !== 1 || e.nl[1] !== 1) faux.push(`piège pris ${JSON.stringify(pris)}, compteurs ${e.npp[3]}, ${e.nl[1]}`);
    if (e.gf.some((g) => g)) faux.push('le piège pris est encore là');
    const vLent = e.vx[1];
    if (vLent > Math.trunc(O.VMAX * O.LENT / 100) + 4) faux.push(`ralenti à ${vLent} (et non ${Math.trunc(O.VMAX * O.LENT / 100)})`);
    attendre(s, O.LENT_DUREE);
    if (e.vx[1] < O.VMAX - 6) faux.push(`plus ralenti après ${O.LENT_DUREE / 20} s : vitesse ${e.vx[1]}`);
    // Un piège que personne ne prend disparaît.
    attendre(s, 1, [o(1, 1, 0, 0)]);
    while (tick(e) < e.pr[3]) s.avancer([]);
    e.ux[3] = 0; e.uy[3] = -6500;
    attendre(s, 1, [o(3, 2)]);
    const p = e.gf.findIndex((g) => g);
    const fin = p >= 0 ? e.gf[p] - tick(e) + 1 : -1;
    attendre(s, O.PIEGE_VIE);
    if (fin !== O.PIEGE_VIE || e.gf[p]) faux.push(`piège oublié : durée ${fin}, encore là ${e.gf[p]}`);
    if (faux.length) probleme('farceurs', faux.join(' ; '));
    else ok(`farceurs : curseur de ${O.CURSEUR_VIT * 20 / 1000} m/s, un piège toutes les ${O.PIEGE_RECHARGE / 20} s qui ralentit à ${O.LENT} % pendant ${O.LENT_DUREE / 20} s, oublié au bout de ${O.PIEGE_VIE / 20} s`);
  }
  {
    // Carrière, niveau 3 : pas de pièges.
    const s = new TR.Simulation(sim, 5, { niv: 3, camps: 4, ctl: [0, 0, 0, 0] }), e = s.etat;
    while (e.ph !== 1) s.avancer([]);
    purger(s, 3, 0);
    e.pr[3] = 0;
    attendre(s, 1, [o(3, 2)]);
    if (e.npg[3] || e.gf.some((g) => g)) probleme('farceurs', 'un piège est posé au niveau 3');
    else ok('farceurs : pas de piège avant le niveau 4 de la carrière');
  }

  // Équipes : rien entre coéquipiers (ni virus, ni culbute, ni piège) ; la manche finit quand une seule équipe
  // a encore un programme debout.
  {
    const s = salle('equipes', 'ouvert', 0), e = s.etat, faux = [];
    placer(e, 0, -1200, 0); placer(e, 1, 200, 0);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    attendre(s, 10);
    if (e.iq !== 0 || O.enCulbute(e, 1, tick(e)) || e.nh[0]) faux.push(`charge sur un coéquipier : virus chez ${e.iq}, choc ${e.nh[0]}`);
    while (tick(e) < e.cr[0]) s.avancer([]);
    placer(e, 0, -1200, 0); placer(e, 4, 200, 0); placer(e, 1, -6000, -6000);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    attendre(s, 10);
    if (e.iq !== 4) faux.push(`charge sur un adversaire : virus chez ${e.iq}`);
    // Piège d'un farceur de l'équipe 1 : ses coéquipiers passent, un adversaire est pris.
    purger(s, 7, 0);
    placer(e, 5, -2000, 2000); placer(e, 2, 2000, 2000);
    e.ux[7] = -2000; e.uy[7] = 2000; e.pr[7] = 0;
    attendre(s, 1, [o(7, 2)]);
    attendre(s, 3);
    const libreAmi = !O.ralenti(e, 5, tick(e)) && e.gf.some((g) => g);
    for (let i = 0; i < 40; i++) s.avancer([]);
    e.pr[7] = 0; e.ux[7] = 2000; e.uy[7] = 2000;
    attendre(s, 1, [o(7, 2)]);
    if (!libreAmi || !O.ralenti(e, 2, tick(e))) faux.push(`piège : coéquipier ralenti ${!libreAmi}, adversaire ralenti ${O.ralenti(e, 2, tick(e))}`);
    // Fin de manche : l'équipe 1 est purgée entièrement.
    for (const c of [4, 5, 6]) purger(s, c, c === 6 ? -1 : 0);
    if (e.ph !== 2 || e.rp[0] !== O.RANG_POINTS || e.rp[1] !== 0 || e.pt[0] !== O.RANG_POINTS) faux.push(`fin : phase ${e.ph}, trophées ${e.rp[0]} et ${e.rp[1]}`);
    if (faux.length) probleme('équipes', faux.join(' ; '));
    else ok('équipes : ni virus, ni culbute, ni piège entre coéquipiers ; la dernière équipe debout gagne la manche');
  }

  // Trophées d'une manche : RANG_POINTS par équipe purgée avant la sienne ; rang d'arrivée gardé.
  {
    const s = salle('chacun4', 'ouvert', 0), e = s.etat;
    purger(s, 3, 0); purger(s, 2, 0); purger(s, 1, -1);
    const attendu = [3, 2, 1, 0].map((x) => x * O.RANG_POINTS);
    if (e.ph !== 2 || e.rp.slice(0, 4).join() !== attendu.join() || e.pt.slice(0, 4).join() !== attendu.join()) probleme('trophées', `phase ${e.ph}, trophées ${e.rp.slice(0, 4).join(', ')}`);
    else ok(`trophées : ${attendu.join(', ')} du dernier debout au premier purgé`);
  }

  // Salles : à 2, 4 et 8, départs libres et à égale distance du milieu ; à chaque taille (jusqu'à la plus petite),
  // la salle est d'un seul tenant pour un programme et les départs y sont reliés.
  {
    const faux = [];
    for (const n of [2, 4, 8]) {
      const mode = n === 2 ? 'duel' : n === 4 ? 'chacun4' : 'chacun8';
      for (const nom of O.CARTES) {
        const s = new TR.Simulation(sim, 9, { mode, carte: nom, camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const r = Math.trunc(O.DEPART * e.HT0 * O.DALLE / 1000);
        for (let HT = e.HT0; HT >= Math.max(O.DEMI_MIN, e.HT0 - (n - 2)); HT--) {
          e.HT = HT; e.HS = HT * O.DALLE;
          // Cases où un programme tient tout entier (meubles et murs), sur la grille des robots. On compte
          // seulement les cases dont le centre peut porter celui d'un programme (à un rayon des murs au moins).
          const g = O.grille(e), N = g.n * g.n, l = new Uint8Array(N), H = HT * O.DALLE - O.PR;
          let libres = 0, dedans = 0;
          for (let i = 0; i < N; i++) {
            const cx = O.centreCase(e, i % g.n), cy = O.centreCase(e, Math.trunc(i / g.n));
            if (Math.abs(cx) > H || Math.abs(cy) > H) continue;
            dedans++;
            if (g.l[i] && O.libre(e, cx, cy, O.PR)) { l[i] = 1; libres++; }
          }
          // Parties d'un seul tenant (quatre voisins) : la plus grande est la salle ; un coin de quelques cases
          // fermé par un meuble posé contre les deux murs (on n'y entre ni n'en sort) est permis, plus grand
          // c'est un défaut.
          const partie = new Int32Array(N).fill(-1), tailles = [];
          for (let i = 0; i < N; i++) {
            if (!l[i] || partie[i] >= 0) continue;
            const p = tailles.length, pile = [i];
            partie[i] = p; let t = 1;
            while (pile.length) {
              const u = pile.pop(), ux = u % g.n, uy = (u - ux) / g.n;
              for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const vx = ux + dx, vy = uy + dy, v = vy * g.n + vx;
                if (vx < 0 || vy < 0 || vx >= g.n || vy >= g.n || partie[v] >= 0 || !l[v]) continue;
                partie[v] = p; t++; pile.push(v);
              }
            }
            tailles.push(t);
          }
          const salleP = tailles.indexOf(Math.max(...tailles)), atteintes = tailles[salleP];
          const vu = new Uint8Array(N);
          for (let i = 0; i < N; i++) if (partie[i] === salleP) vu[i] = 1;
          const autres = tailles.filter((t, p) => p !== salleP), grande = autres.length ? Math.max(...autres) : 0;
          if (grande > 4) faux.push(`${nom} à ${n}, ${HT * 2} dalles : une partie de ${grande} cases coupée du reste`);
          if (libres < dedans * 0.6) faux.push(`${nom} à ${n}, ${HT * 2} dalles : seulement ${Math.round(libres * 100 / dedans)} % de place libre`);
          if (libres - atteintes > 16) faux.push(`${nom} à ${n}, ${HT * 2} dalles : ${libres - atteintes} cases dans des coins fermés`);
          if (HT === e.HT0) {
            for (let c = 0; c < n; c++) {
              const [x, y] = O.caseDepart(e, e.sd[c]), d = Math.round(Math.sqrt(x * x + y * y));
              if (!O.libre(e, x, y, O.PR + 100)) faux.push(`${nom} : départ ${c} à ${n} contre un meuble`);
              if (Math.abs(d - r) > 20) faux.push(`${nom} : départ ${c} à ${d} du milieu (et non ${r})`);
              if (!vu[O.caseDe(e, g.n, y) * g.n + O.caseDe(e, g.n, x)]) faux.push(`${nom} : départ ${c} à ${n} coupé du reste`);
            }
          }
        }
      }
    }
    if (faux.length) probleme('salles', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`salles : ${O.CARTES.length} salles à 2, 4 et 8, départs libres et à égale distance du milieu, d'un seul tenant à chaque taille (hors coins fermés de 4 cases au plus)`);
  }

  // Chasse : sur chaque salle, un robot infecté (le plus fort) donne le virus à un programme immobile placé
  // n'importe où, en moins de 15 s.
  {
    const rates = [];
    let pire = 0;
    for (const carte of O.CARTES) {
      for (let essai = 0; essai < 6; essai++) {
        const s = new TR.Simulation(sim, 1000 + essai, { mode: 'duel', carte, camps: 2, ctl: [0, 3] }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        donner(e, 1);
        let x = 0, y = 0, a = 12345 + essai * 977 + carte.length * 31;
        for (let i = 0; i < 200; i++) {
          a = (a * 1103515245 + 12345) & 0x7fffffff;
          x = (a % (2 * e.HS - 1600)) - e.HS + 800;
          a = (a * 1103515245 + 12345) & 0x7fffffff;
          y = (a % (2 * e.HS - 1600)) - e.HS + 800;
          if (O.libre(e, x, y, O.PR + 200) && Math.abs(x - e.px[1]) + Math.abs(y - e.py[1]) > 3000) break;
        }
        placer(e, 0, x, y);
        const t0 = tick(e);
        while (e.iq === 1 && tick(e) - t0 < 300) s.avancer([]);
        if (e.iq === 1) rates.push(`${carte} (${x}, ${y})`);
        else pire = Math.max(pire, tick(e) - t0);
      }
    }
    if (rates.length) probleme('chasse', `programme immobile jamais atteint en 15 s : ${rates.join(' ; ')}`);
    else ok(`chasse : sur chaque salle, un robot infecté atteint un programme immobile en ${(pire / 20).toFixed(1)} s au plus (${O.CARTES.length * 6} essais)`);
  }

  // Fuite : un robot sain (moyen) tient plus longtemps qu'un programme immobile face au même robot infecté (fort).
  {
    let tient = 0, immobile = 0;
    for (const carte of O.CARTES) for (let essai = 0; essai < 4; essai++) {
      for (const robot of [2, 0]) {
        const s = new TR.Simulation(sim, 300 + carte.length + essai * 7717, { mode: 'duel', carte, camps: 2, ctl: [robot, 3] }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        donner(e, 1);
        const t0 = tick(e);
        while (e.iq === 1 && tick(e) - t0 < 400) s.avancer([]);
        if (robot) tient += tick(e) - t0; else immobile += tick(e) - t0;
      }
    }
    const M = 20 * O.CARTES.length * 4;
    if (tient <= immobile * 1.3) probleme('fuite', `le robot qui fuit tient ${(tient / M).toFixed(1)} s en moyenne, l'immobile ${(immobile / M).toFixed(1)} s`);
    else ok(`fuite : le robot qui fuit tient ${(tient / M).toFixed(1)} s en moyenne face au chasseur, un programme immobile ${(immobile / M).toFixed(1)} s`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour.
  for (const [mode, parties] of [['duel', 60], ['chacun4', 60], ['chacun8', 40], ['equipes', 40], ['duos', 40]]) {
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

  // Robots : les forts battent les faibles (mêmes parties et mêmes seuils que scripts/tester-temps-reel.mjs ; un duel
  // d'Alerte Virus se joue sur un seul compte à rebours par manche, le hasard y pèse plus qu'ailleurs).
  for (const [a, b, min] of [[3, 1, 64], [3, 2, 40], [2, 1, 52]]) {
    let g = 0;
    for (let i = 1; i <= 40; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} duels sur 80 contre le ${nom[b]}`);
    else ok(`robots : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 80`);
  }

  // Carrière : chaque niveau peut être gagné, et avec ses trois étoiles (le joueur remplacé par le robot le plus fort).
  {
    const durs = [], sansTout = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      let gagnes = 0, tout = 0;
      for (let g = 1; g <= 20 && !tout; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === e.eq[0]) {
          gagnes++;
          if (e.np[0] >= L.a && Math.floor(e.ti[0] / 20) <= L.b) tout++;
        }
      }
      if (!gagnes) durs.push(niv); else if (!tout) sansTout.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else if (sansTout.length) probleme('carrière', `niveaux jamais gagnés avec trois étoiles sur 20 parties : ${sansTout.join(', ')}`);
    else ok('carrière : chaque niveau est gagné, trois étoiles comprises, par le robot le plus fort (20 essais au plus)');
  }
}
