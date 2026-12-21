// Coups de Tonnerre : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent un nuage où tous les esprits sont de vrais joueurs immobiles, sans dissipation,
// placent les esprits à la main, puis font avancer le temps avec de vrais ordres. Les derniers font jouer des
// robots : nuages, chemins, équité, forces, carrière et difficulté.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  const tick = (e) => e.k + 1;
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const dernier = (e, type) => { const l = evenements(e, type); return l.length ? l[l.length - 1] : null; };

  // Un nuage en pleine manche, sans dissipation ; tous les esprits sont de vrais joueurs immobiles.
  function nuage(mode, carte = 'lune') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tr = 1e9; e.tE = 1e9;
    for (let c = 0; c < e.nc; c++) placer(e, c, -3000 + c * 800, -3000);
    return s;
  }
  function placer(e, c, x, y, dx = 100, dy = 0) {
    e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.dx[c] = dx; e.dy[c] = dy;
    e.tn[c] = 0; e.tl[c] = 0; e.cr[c] = 0; e.em[c] = 0; e.pq[c] = -1; e.pk[c] = 0;
  }
  // Jusqu'à l'arrêt de c (plus emporté, vitesse nulle) : la distance parcourue.
  function glisse(s, c, max = 120) {
    const e = s.etat, x0 = e.px[c], y0 = e.py[c];
    for (let i = 0; i < max && (e.vx[c] || e.vy[c] || O.emporte(e, c, tick(e))); i++) s.avancer([]);
    return Math.round(Math.hypot(e.px[c] - x0, e.py[c] - y0));
  }

  // Charge : la boule grossit tant que le bouton est tenu (CHARGE_MAX ticks au plus), part au lâcher ou toute
  // seule à pleine charge ; recharge entre deux tirs ; un lâcher pendant la recharge part dès qu'elle est finie.
  {
    const s = nuage('duel'), e = s.etat;
    placer(e, 0, -4000, 0); placer(e, 1, 4000, 3000);
    attendre(s, 1, [o(0, 2)]);
    const k0 = e.tn[0];
    attendre(s, 10);
    attendre(s, 1, [o(0, 3)]);
    const t1 = dernier(e, EV.TIR), q1 = t1 ? t1[4] : -1, r1 = e.bq.length ? O.rayonBoule(e.bq[0]) : 0, k1 = tick(e) - 1;
    attendre(s, 1, [o(0, 2)]);
    const attente = e.tn[0] - k1;
    let k2 = -1;
    for (let i = 0; i < 80 && k2 < 0; i++) { s.avancer([]); const t = dernier(e, EV.TIR); if (t && t[1] > k1) k2 = t[1]; }
    const t2 = dernier(e, EV.TIR), q2 = t2 ? t2[4] : -1;
    // Lâcher pendant la recharge : la boule part (charge nulle) au bout de la recharge.
    attendre(s, 1, [o(0, 2)]);
    const k3 = tick(e) - 1;
    attendre(s, 1, [o(0, 3)]);
    let k4 = -1;
    for (let i = 0; i < 40 && k4 < 0; i++) { s.avancer([]); const t = dernier(e, EV.TIR); if (t && t[1] > k3) k4 = t[1]; }
    const t4 = dernier(e, EV.TIR);
    if (q1 !== 11 || k0 <= 0) probleme('charge', `lâchée après 11 ticks : charge ${q1}`);
    else if (attente !== O.RECHARGE) probleme('charge', `recharge de ${attente} ticks (et non ${O.RECHARGE})`);
    else if (q2 !== O.CHARGE_MAX || k2 - (k1 + O.RECHARGE) !== O.CHARGE_MAX) probleme('charge', `pleine charge : boule de ${q2} partie au tick ${k2 - k1}`);
    else if (!t4 || t4[4] !== 0 || k4 - k2 !== O.RECHARGE) probleme('charge', `lâchée pendant la recharge : ${JSON.stringify(t4)} au tick ${k4 - k2}`);
    else if (r1 <= O.BR_MIN || O.rayonBoule(O.CHARGE_MAX) !== O.BR_MAX) probleme('charge', `rayon de la boule : ${r1}`);
    else ok(`charge : boule qui grossit jusqu'à ${O.CHARGE_MAX * 50} ms (rayon ${O.BR_MIN} à ${O.BR_MAX}), part au lâcher ou toute seule, recharge de ${O.RECHARGE * 50} ms`);
  }

  // On avance lentement pendant la charge.
  {
    const s = nuage('duel'), e = s.etat;
    placer(e, 0, -4000, -2000); placer(e, 1, -4000, 2000);
    attendre(s, 20, [o(0, 1, 100, 0), o(1, 1, 100, 0), o(1, 2)]);
    const libre = e.vx[0], charge = e.vx[1];
    const lent = Math.trunc(O.VMAX * O.LENT / 100);
    if (Math.abs(libre - O.VMAX) > 3 || Math.abs(charge - lent) > 3) probleme('allure', `vitesse ${libre} sans charge, ${charge} en chargeant (attendu ${O.VMAX} et ${lent})`);
    else ok(`allure : ${libre} sans charge, ${charge} en chargeant`);
  }

  // Le tir part droit devant : dans la dernière direction de marche, même à l'arrêt.
  {
    const s = nuage('duel'), e = s.etat;
    placer(e, 0, 0, 0); placer(e, 1, 4000, 3000);
    attendre(s, 2, [o(0, 1, -70, 70)]);
    attendre(s, 3, [o(0, 1, 0, 0)]);
    attendre(s, 1, [o(0, 2)]);
    attendre(s, 1, [o(0, 3)]);
    const i = e.bx.length - 1, ux = e.bux[i], uy = e.buy[i];
    if (i < 0 || Math.abs(ux + 724) > 12 || Math.abs(uy - 724) > 12) probleme('tir droit devant', `boule dans la direction (${ux}, ${uy})`);
    else ok('tir droit devant : la boule part dans la dernière direction de marche');
  }

  // La boule repousse sans aucun dégât ; plus elle est chargée, plus elle repousse loin.
  {
    const dist = [];
    let defaut = '';
    for (const q of [0, 12, O.CHARGE_MAX]) {
      const s = nuage('duel'), e = s.etat;
      placer(e, 0, -4500, 0); placer(e, 1, -2500, 0);
      attendre(s, 1, [o(0, 2)]);
      if (q) attendre(s, q);
      attendre(s, 1, [o(0, 3)]);
      let i = 0;
      while (!evenements(e, EV.TOUCHE).length && i++ < 40) s.avancer([]);
      const t = dernier(e, EV.TOUCHE);
      if (!t || t[3] !== 0 || t[4] !== 1) { defaut = `charge ${q} : touche ${JSON.stringify(t)}`; break; }
      dist.push(glisse(s, 1));
      if (!O.debout(e, 1)) { defaut = `charge ${q} : l'esprit touché au milieu du nuage est tombé`; break; }
    }
    if (defaut) probleme('poussée', defaut);
    else if (!(dist[0] < dist[1] && dist[1] < dist[2]) || dist[0] < 200) probleme('poussée', `distances ${dist.join(', ')}`);
    else ok(`poussée sans dégât : un esprit touché glisse de ${dist.join(', ')} (charge nulle, moyenne, pleine)`);
  }

  // Un tir n'a aucun effet sur un coéquipier : la boule le traverse et touche l'adversaire derrière lui.
  {
    const s = nuage('equipes'), e = s.etat;
    placer(e, 0, -4000, 0); placer(e, 1, -2000, 0); placer(e, 4, 0, 0);
    attendre(s, 1, [o(0, 2)]);
    attendre(s, 1, [o(0, 3)]);
    let i = 0;
    while (!evenements(e, EV.TOUCHE).length && i++ < 40) s.avancer([]);
    const t = dernier(e, EV.TOUCHE);
    if (!t || t[4] !== 4) probleme('coéquipiers', `boule : ${JSON.stringify(t)}`);
    else if (e.px[1] !== -2000 || e.py[1] !== 0 || e.nto[1]) probleme('coéquipiers', 'le coéquipier a été poussé');
    else ok('coéquipiers : la boule traverse un coéquipier et repousse l\'adversaire derrière lui');
  }

  // Chute : l'esprit poussé dans le vide sort de la manche ; crédité au dernier adversaire qui l'a touché dans
  // les 3 s ; tombé, il ne bouge plus et ne tire plus ; sa charge repart de zéro ; il revient à la manche suivante.
  {
    const s = nuage('chacun4'), e = s.etat, H = O.demiTaille(4) * O.CASE;
    placer(e, 0, H - 3000, 0); placer(e, 1, H - 500, 0);
    attendre(s, 1, [o(0, 2)]);
    attendre(s, 16);
    attendre(s, 1, [o(0, 3), o(1, 2)]);
    let i = 0;
    while (O.debout(e, 1) && i++ < 60) s.avancer([]);
    const chute = dernier(e, EV.CHUTE);
    const credit = chute && chute[3] === 1 && chute[4] === 0 && e.npo[0] === 1;
    const charge = e.tn[1];
    // Tombé : ses ordres ne font plus rien.
    const x = e.px[1], y = e.py[1], tirs = e.nti[1];
    attendre(s, 20, [o(1, 1, -100, 0), o(1, 2)]);
    attendre(s, 1, [o(1, 3)]);
    const fige = e.px[1] === x && e.py[1] === y && e.nti[1] === tirs && !e.bc.includes(1);
    // Touché il y a plus de 3 s puis tombé : personne n'est crédité.
    placer(e, 2, 0, 0);
    e.pq[2] = 3; e.pk[2] = tick(e) - O.CREDIT - 2;
    e.px[2] = 9 * O.CASE;
    attendre(s, 1);
    const tard = dernier(e, EV.CHUTE);
    // Le dernier debout gagne la manche ; à la suivante, tous reviennent.
    e.px[3] = -9 * O.CASE;
    attendre(s, 1);
    let j = 0;
    while (e.ph !== 1 && j++ < 400) s.avancer([]);
    const retour = e.man === 1 && [0, 1, 2, 3].every((c) => O.debout(e, c) && e.tn[c] === 0) && e.rp[0] === 3 * O.RANG_POINTS;
    if (!credit) probleme('chute', `crédit : ${JSON.stringify(chute)}, ${e.npo[0]} poussé`);
    else if (charge) probleme('chute', 'la charge de l\'esprit tombé ne repart pas de zéro');
    else if (!fige) probleme('chute', 'un esprit tombé bouge ou tire encore');
    else if (!tard || tard[3] !== 2 || tard[4] !== -1) probleme('chute', `chute après plus de 3 s : ${JSON.stringify(tard)}`);
    else if (!retour) probleme('chute', `manche suivante : manche ${e.man}, points ${e.rp.slice(0, 4).join(', ')}`);
    else ok(`chute : créditée au tireur (3 s au plus), l'esprit tombé regarde sans jouer, le dernier debout prend ${3 * O.RANG_POINTS} trophées, tous reviennent à la manche suivante`);
  }

  // En équipes : la dernière équipe sur le nuage gagne la manche.
  {
    const s = nuage('equipes'), e = s.etat;
    for (const c of [4, 5, 6]) e.px[c] = 12 * O.CASE;
    attendre(s, 1);
    const encore = e.ph === 1;
    e.px[7] = -12 * O.CASE;
    attendre(s, 1);
    if (!encore || e.ph !== 2 || e.rp[0] !== O.RANG_POINTS || e.rp[1] !== 0) probleme('équipes', `phase ${e.ph}, trophées ${e.rp[0]} et ${e.rp[1]}`);
    else ok('équipes : la manche finit quand une seule équipe reste sur le nuage, elle prend les trophées');
  }

  // Pierres de foudre : elles arrêtent les boules et l'on ne passe pas au travers.
  {
    const s = nuage('duel', 'piliers'), e = s.etat, f = O.formeDe(e), px = f.ob[0], py = f.ob[1];
    placer(e, 0, px - 2500, py); placer(e, 1, px + 2000, py);
    attendre(s, 1, [o(0, 2)]);
    attendre(s, 1, [o(0, 3)]);
    let i = 0;
    while (e.bx.length && i++ < 40) s.avancer([]);
    const arret = dernier(e, EV.ARRET), touche = evenements(e, EV.TOUCHE).length;
    placer(e, 0, px - 1500, py);
    attendre(s, 40, [o(0, 1, 100, 0)]);
    const d = Math.hypot(e.px[0] - px, e.py[0] - py);
    if (!arret || touche) probleme('pierres', `boule : arrêt ${JSON.stringify(arret)}, ${touche} touche`);
    else if (d < O.PR + O.OBR - 5) probleme('pierres', `un esprit entre dans une pierre (à ${Math.round(d)} de son centre)`);
    else ok('pierres de foudre : elles arrêtent les boules, on les contourne');
  }

  // Le nuage se dissipe du bord vers le cœur : chaque étape clignote avant de partir (parties entre robots) ;
  // la dernière case part de 40 à 60 s après le début de la manche (en ligne et à chaque niveau), et il ne reste rien.
  {
    const defauts = [], durees = [];
    const cas = [['duel', null], ['chacun4', null], ['chacun8', null]];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) cas.push([null, niv]);
    for (const [mode, niv] of cas) {
      const n = mode ? sim.modes[mode].equipes.length : O.NIVEAUX[niv - 1].n, nom = mode || `niveau ${niv}`;
      const config = mode ? { mode, camps: n, ctl: new Array(n).fill(2) } : { niv, camps: n, ctl: new Array(n).fill(2) };
      const s = new TR.Simulation(sim, 77 + (niv || 0), config), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      const f = O.formeDe(e), D = O.heure(e, e.ns - 1) - e.t0;
      durees.push(D);
      if (D < 800 || D > 1200) defauts.push(`${nom} : nuage disparu en ${D / 20} s`);
      for (let h = 1; h < e.ns; h++) if (O.heure(e, h) <= O.heure(e, h - 1) + O.CLIGNE) defauts.push(`${nom} : étapes ${h - 1} et ${h} trop proches`);
      let reste = 0;
      for (let j = -f.H; j <= f.H; j++) for (let i = -f.H; i <= f.H; i++) if (O.solideA(e, f, i, j, e.ns)) reste++;
      if (reste) defauts.push(`${nom} : ${reste} cases restent à la fin`);
      const annonces = {}, parts = [];
      while (e.ph === 1) {
        s.avancer([]);
        for (const v of e.ev) {
          if (v[2] === EV.ANNONCE && annonces[v[3]] === undefined) annonces[v[3]] = v[1];
          if (v[2] === EV.DISSIPE && !parts.some((p) => p[0] === v[3])) parts.push([v[3], v[1]]);
        }
      }
      for (const [h, k] of parts) if (annonces[h] === undefined || k - annonces[h] !== O.CLIGNE) defauts.push(`${nom} : étape ${h} sans annonce de ${O.CLIGNE} ticks`);
      if (mode && !parts.length) defauts.push(`${nom} : rien ne s'est dissipé`);
    }
    if (defauts.length) probleme('dissipation', defauts.slice(0, 6).join(' ; '));
    else ok(`dissipation : chaque étape clignote ${O.CLIGNE * 50} ms puis se dissipe, du bord vers le cœur ; nuage disparu en ${Math.min(...durees) / 20} à ${Math.max(...durees) / 20} s`);
  }

  // Les huit nuages, à 2, 4 et 8 : symétriques (les huit symétries du carré), d'un seul tenant, départs à la même
  // distance du centre, sur le nuage, loin des pierres, chacun relié au centre par des cases où l'on marche.
  {
    const faux = [];
    for (const n of [2, 4, 8]) {
      const H = O.demiTaille(n), mode = n === 2 ? 'duel' : n === 4 ? 'chacun4' : 'chacun8';
      for (let ca = 0; ca < O.CARTES.length; ca++) {
        const f = O.forme(ca, H), nom = `${O.CARTES[ca]} à ${n}`, id = (i, j) => (j + H) * f.n + (i + H);
        for (let j = -H; j <= H; j++) for (let i = -H; i <= H; i++) {
          const v = f.s[id(i, j)];
          if (v !== f.s[id(-i, j)] || v !== f.s[id(i, -j)] || v !== f.s[id(j, i)]) { faux.push(`${nom} : pas symétrique en (${i}, ${j})`); j = H + 1; break; }
        }
        const vu = new Uint8Array(f.n * f.n), pile = [id(0, 0)];
        vu[id(0, 0)] = 1;
        while (pile.length) {
          const u = pile.pop(), ux = u % f.n, uy = (u - ux) / f.n;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const vx = ux + dx, vy = uy + dy, v = vy * f.n + vx;
            if (vx < 0 || vy < 0 || vx >= f.n || vy >= f.n || vu[v] || !f.s[v]) continue;
            vu[v] = 1; pile.push(v);
          }
        }
        let isoles = 0;
        for (let u = 0; u < f.n * f.n; u++) if (f.s[u] && !vu[u]) isoles++;
        if (isoles) faux.push(`${nom} : ${isoles} cases coupées du centre`);
        const s = new TR.Simulation(sim, 5, { mode, carte: O.CARTES[ca], camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const P = O.profondeurs(e, 0), prof = new Set();
        for (let c = 0; c < n; c++) {
          const x = e.px[c], y = e.py[c], d = Math.round(Math.hypot(x, y));
          if (Math.abs(d - e.rd) > 3) faux.push(`${nom} : départ ${c} à ${d} du centre (et non ${e.rd})`);
          if (!O.sous(e, x, y)) faux.push(`${nom} : départ ${c} dans le vide`);
          for (let p = 0; p < f.ob.length; p += 4) if (Math.hypot(x - f.ob[p], y - f.ob[p + 1]) < O.PR + O.OBR + 200) faux.push(`${nom} : départ ${c} contre une pierre`);
          const i = O.caseDe(x), j = O.caseDe(y);
          if (!vu[id(i, j)]) faux.push(`${nom} : départ ${c} coupé du centre`);
          prof.add(P.d[id(i, j)]);
        }
        if (prof.size > 1) faux.push(`${nom} : départs plus ou moins près du bord`);
      }
    }
    if (faux.length) probleme('nuages', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`nuages : ${O.CARTES.length} nuages à 2, 4 et 8, symétriques, d'un seul tenant, départs équivalents et reliés au centre`);
  }

  // Chemins des robots : sur chaque nuage, un robot seul fait tomber des joueurs immobiles restés à leur place
  // (il les rejoint, se place et tire) ; et, pendant des parties entre robots, aucun robot ne reste coincé.
  {
    const rates = [];
    let pire = 0;
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const ctl = new Array(n).fill(0);
        ctl[0] = 2;
        const s = new TR.Simulation(sim, 31, { mode, carte, camps: n, ctl }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        e.tr = 1e9;
        const t0 = e.t0;
        while (e.ph === 1 && !e.npo[0] && tick(e) - t0 < 600) s.avancer([]);
        const t = tick(e) - t0;
        if (t > pire) pire = t;
        if (!e.npo[0] || t > 400) rates.push(`${carte} à ${n} : ${e.npo[0] ? (t / 20).toFixed(1) + ' s' : 'personne en 30 s'}`);
      }
    }
    if (rates.length) probleme('chasse', rates.join(' ; '));
    else ok(`chasse : sur chaque nuage, un robot fait tomber un joueur immobile en ${(pire / 20).toFixed(1)} s au plus`);

    const coinces = [];
    let parties = 0;
    for (const mode of ['chacun4', 'chacun8', 'duos']) {
      for (let g = 1; g <= 4; g++) {
        const n = sim.modes[mode].equipes.length;
        const s = new TR.Simulation(sim, g * 6007, { mode, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) }), e = s.etat;
        const ici = new Array(n).fill(null);
        parties++;
        while (!s.resultat && s.k() < 20000) {
          s.avancer([]);
          if (e.ph !== 1) { ici.fill(null); continue; }
          for (let c = 0; c < n; c++) {
            if (!O.debout(e, c) || Math.hypot(e.rex[c] - e.px[c], e.rey[c] - e.py[c]) < 900) { ici[c] = null; continue; }
            if (!ici[c] || Math.hypot(e.px[c] - ici[c][0], e.py[c] - ici[c][1]) > 400) ici[c] = [e.px[c], e.py[c], tick(e)];
            else if (tick(e) - ici[c][2] > 120) { coinces.push(`${mode} ${g}, robot ${c} sur ${O.CARTES[e.ca]} en (${e.px[c]}, ${e.py[c]})`); ici[c] = [e.px[c], e.py[c], 1e9]; }
          }
        }
      }
    }
    if (coinces.length) probleme('robots coincés', coinces.slice(0, 6).join(' ; '));
    else ok(`robots : jamais coincés plus de 6 s loin de leur but (${parties} parties entre robots)`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour.
  for (const [mode, parties] of [['duel', 60], ['chacun4', 60], ['chacun8', 48], ['equipes', 40], ['duos', 40]]) {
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
  for (const [a, b, min] of [[3, 1, 30], [3, 2, 24], [2, 1, 28]]) {
    let g = 0;
    for (let i = 1; i <= 20; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} duels sur 40 contre le ${nom[b]}`);
    else ok(`robots : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 40`);
  }

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort).
  function partieNiveau(niv, f, g) {
    const L = O.NIVEAUX[niv - 1];
    const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
    const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
    while (!s.resultat && s.k() < 30000) s.avancer([]);
    return s.resultat && s.resultat.gagnant === s.etat.eq[0];
  }
  {
    const durs = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      let gagne = false;
      for (let g = 1; g <= 20 && !gagne; g++) gagne = partieNiveau(niv, 3, g);
      if (!gagne) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné par le robot le plus fort (20 essais au plus)');
  }

  // Difficulté : plancher (le premier niveau, gagné par un joueur débutant) et plafond (le dernier, ni
  // imprenable ni donné pour un joueur moyen). Robot de force 2 ou 3 à la place du joueur, à sa vitesse.
  {
    let debut = 0, fin = 0;
    for (let g = 1; g <= 20; g++) { if (partieNiveau(1, 1, 500 + g)) debut++; if (partieNiveau(O.NIVEAUX.length, 2, 500 + g)) fin++; }
    if (debut < 14) probleme('difficulté', `niveau 1 : le joueur débutant ne gagne que ${debut} parties sur 20`);
    else if (fin < 4 || fin > 16) probleme('difficulté', `niveau ${O.NIVEAUX.length} : le joueur moyen gagne ${fin} parties sur 20 (attendu de 4 à 16)`);
    else ok(`difficulté : niveau 1 gagné ${debut} fois sur 20 par un débutant, niveau ${O.NIVEAUX.length} ${fin} fois sur 20 par un joueur moyen`);
  }
}
