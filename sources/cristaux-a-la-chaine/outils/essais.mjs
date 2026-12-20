// Cristaux à la Chaîne : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// La plupart des essais préparent une mine où tous les mineurs sont de vrais joueurs immobiles, sans départ de
// wagonnet ni fin de manche, posent les mineurs et les wagonnets à la main, puis font avancer le temps (et bouger
// les mineurs avec de vrais ordres). Les derniers font jouer des robots : chemins, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;

  // Une mine en pleine manche, sans départ ni chrono ; les mineurs restent à leur place de départ.
  function mine(mode, carte = 'puits') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tE = 1e9; e.gt[0] = 1e9; e.gt[1] = 1e9;
    for (let i = 0; i < O.CMAX; i++) { e.cs[i] = -1; e.cm[i] = 0; e.co[i] = 0; }
    return s;
  }
  function placer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cu[c] = 0; e.cr[c] = 0; e.et[c] = 0; }
  // Un départ du flot f (objet o) à l'abscisse s, sur toutes les voies du flot.
  function convoi(e, f, o, s) {
    let i = 0;
    while (e.cs[i] >= 0) i++;
    let m = 0;
    O.geo(e).voies.forEach((V, v) => { if (V.gr === f) m |= 1 << v; });
    e.cs[i] = s; e.cf[i] = f; e.co[i] = o; e.cm[i] = m; e.cid[i] = ++e.nw;
    return i;
  }
  // Point à la distance d du rail de la voie v, à l'abscisse s, côté quai central (ou côté roche : dehors).
  function bord(e, v, s, d, dehors = false) {
    const V = O.geo(e).voies[v], p = O.pointVoie(V, s), ux = O.DIR[0], uy = O.DIR[1];
    const a = [p[0] - uy * d, p[1] + ux * d], b = [p[0] + uy * d, p[1] - ux * d];
    const pa = a[0] * a[0] + a[1] * a[1], pb = b[0] * b[0] + b[1] * b[1];
    // Le quai central est du côté de l'axe de la galerie : le point le plus proche du centre de la salle.
    return (pa < pb) !== dehors ? a : b;
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;
  const QUAI = O.TW + O.PR + 40;

  // Charge : ruée de CHARGE_DUREE ticks, puis recharge de CHARGE_RECHARGE avant la suivante.
  {
    const s = mine('duel'), e = s.etat;
    placer(e, 0, -2600, -1500);
    attendre(s, 1, [o(0, 1, 0, 100), o(0, 2)]);
    const v1 = e.vy[0], debut = evenements(e, EV.CHARGE).length;
    attendre(s, O.CHARGE_DUREE + 14);
    const v2 = e.vy[0];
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

  // Coup d'épaule : culbute d'une seconde (ni course, ni prise, ni charge), puis le mineur se relève.
  {
    const s = mine('duel'), e = s.etat;
    placer(e, 0, -3000, 2400); placer(e, 1, -1800, 2400);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let k0 = -1;
    for (let i = 0; i < 10 && k0 < 0; i++) { s.avancer([]); const c = evenements(e, EV.CHOC); if (c.length) k0 = c[0][1]; }
    const choc = evenements(e, EV.CHOC)[0];
    if (!choc || choc[3] !== 0 || choc[4] !== 1) probleme('coup d\'épaule', `choc ${JSON.stringify(choc)}`);
    else if (e.cu[1] - k0 !== O.CULBUTE || !O.enCulbute(e, 1, tick(e))) probleme('coup d\'épaule', `culbute de ${e.cu[1] - k0} ticks`);
    else if (e.nh[0] !== 1) probleme('coup d\'épaule', `coups du chargeur : ${e.nh[0]}`);
    else {
      // Pendant la culbute : ni charge ni prise ; un cristal qui passe devant lui n'est pas pris.
      const p = bord(e, 1, 1500, QUAI);
      e.px[1] = p[0]; e.py[1] = p[1]; e.vx[1] = 0; e.vy[1] = 0;
      placer(e, 0, -2600, 2400);
      convoi(e, 1, 2, 300);
      attendre(s, 1, [o(1, 2)]);
      const chargeEnCulbute = e.nb[1];
      while (O.enCulbute(e, 1, tick(e))) s.avancer([]);
      const pris = e.nk[1];
      let debout = false;
      for (let i = 0; i < 4; i++) { s.avancer([]); if (evenements(e, EV.DEBOUT).some((v) => v[3] === 1)) debout = true; }
      if (chargeEnCulbute) probleme('culbute', 'un mineur à terre a pu charger');
      else if (pris) probleme('culbute', 'un mineur à terre a attrapé un cristal');
      else if (!debout) probleme('culbute', 'le mineur ne se relève pas');
      else ok(`coup d'épaule : culbute de ${O.CULBUTE / 20} s, sans charge ni prise, puis le mineur se relève`);
    }
  }

  // Deux charges de face : les deux mineurs culbutent.
  {
    const s = mine('duel'), e = s.etat;
    placer(e, 0, -3100, 2400); placer(e, 1, -900, 2400);
    attendre(s, 8, [o(0, 1, 100, 0), o(0, 2), o(1, 1, -100, 0), o(1, 2)]);
    const d = evenements(e, EV.DOUBLE)[0];
    if (!d || !O.enCulbute(e, 0, tick(e)) || !O.enCulbute(e, 1, tick(e))) probleme('face à face', `évènement ${JSON.stringify(d)}`);
    else ok('face à face : deux charges qui se rencontrent font culbuter les deux mineurs');
  }

  // Équipes : la charge traverse un coéquipier sans effet et renverse l'adversaire derrière lui.
  {
    const s = mine('equipes'), e = s.etat;
    placer(e, 0, -3200, 2500); placer(e, 2, -2300, 2500); placer(e, 4, -1300, 2500);
    attendre(s, 14, [o(0, 1, 100, 0), o(0, 2)]);
    const chocs = evenements(e, EV.CHOC);
    if (chocs.some((v) => v[4] === 2) || e.cu[2]) probleme('équipes', 'la charge a renversé un coéquipier');
    else if (!chocs.some((v) => v[4] === 4)) probleme('équipes', `l'adversaire derrière le coéquipier n'est pas renversé (${JSON.stringify(chocs)})`);
    else ok('équipes : une charge n\'a jamais d\'effet sur un coéquipier');
  }

  // Prise : au bord du quai, le mineur attrape à bout de bras le cristal qui passe ; un petit vaut 1 point, un moyen
  // 2, un gros 3 ; rien avant la sortie du tunnel ; le plus proche des deux l'attrape ; trop loin, rien.
  {
    const faux = [];
    for (const taille of [1, 2, 3]) {
      const s = mine('duel'), e = s.etat, p = bord(e, 0, 1500, QUAI);
      placer(e, 0, p[0], p[1]);
      const i = convoi(e, 0, taille, 0);
      let sPrise = -1;
      for (let t = 0; t < 80 && !e.nk[0]; t++) { s.avancer([]); if (e.nk[0]) sPrise = e.cs[i]; }
      const ev = evenements(e, EV.PRIS).pop();
      if (e.sc[0] !== O.VALEUR[taille] || e.ms[e.eq[0]] !== O.VALEUR[taille]) faux.push(`taille ${taille} : ${e.sc[0]} points`);
      else if (!ev || ev[3] !== 0 || ev[4] !== taille) faux.push(`taille ${taille} : évènement ${JSON.stringify(ev)}`);
      else if (sPrise < O.ZONE_TUNNEL) faux.push(`taille ${taille} : pris à ${sPrise}, avant la sortie du tunnel (${O.ZONE_TUNNEL})`);
      else if (e.cm[i]) faux.push(`taille ${taille} : l'objet reste dans le wagonnet`);
    }
    {
      // Deux mineurs de part et d'autre du rail : le plus proche l'attrape.
      const s = mine('duel'), e = s.etat, a = bord(e, 0, 1500, QUAI), b = bord(e, 0, 1500, QUAI + 120, true);
      placer(e, 0, b[0], b[1]); placer(e, 1, a[0], a[1]);
      convoi(e, 0, 2, 0);
      attendre(s, 40);
      if (e.nk[1] !== 1 || e.nk[0]) faux.push(`plus proche : prises ${e.nk[0]} et ${e.nk[1]}`);
    }
    {
      // Trop loin du rail : le wagonnet file jusqu'au bout avec son cristal.
      const s = mine('duel'), e = s.etat, p = bord(e, 0, 1500, O.BRAS + 60);
      placer(e, 0, p[0], p[1]);
      const i = convoi(e, 0, 3, 0);
      let vu = false;
      while (e.cs[i] >= 0) { s.avancer([]); if (e.cs[i] >= 0) vu = true; }
      if (!vu || e.nk[0]) faux.push(`trop loin : ${e.nk[0]} prise`);
    }
    if (faux.length) probleme('prise', faux.join(' ; '));
    else ok(`prise : à bout de bras (${O.BRAS / 1000} m) au bord du quai, ${O.VALEUR.slice(1).join(', ')} points selon la taille, le plus proche d'abord, rien dans le tunnel`);
  }

  // Passerelle : un mineur posté sur une passerelle n'attrape rien ; descendu sur le quai, il attrape.
  {
    const s = mine('duel', 'puits'), e = s.etat, g = O.geo(e), V = g.voies[0], sp = V.ponts[0];
    const deck = O.pointVoie(V, sp);
    placer(e, 0, deck[0], deck[1]);
    const i = convoi(e, 0, 2, sp - 1200);
    while (e.cs[i] >= 0 && e.cs[i] < sp + 1200) s.avancer([]);
    const surPont = e.nk[0];
    const s2 = mine('duel', 'puits'), f = s2.etat, q = bord(f, 0, sp + 900, QUAI);
    placer(f, 0, q[0], q[1]);
    const j = convoi(f, 0, 2, sp - 1200);
    while (f.cs[j] >= 0 && !f.nk[0]) s2.avancer([]);
    if (!O.surPont(g, deck[0], deck[1])) probleme('passerelle', 'le milieu de la passerelle n\'est pas reconnu');
    else if (surPont) probleme('passerelle', 'un mineur sur la passerelle a attrapé un cristal');
    else if (f.nk[0] !== 1) probleme('passerelle', 'sur le quai, après la passerelle, le cristal n\'est pas pris');
    else ok('passerelle : on traverse les voies dessus, mais on n\'attrape rien depuis une passerelle');
  }

  // Roche piège : étourdi PIEGE_ETOURDI ticks (sans prise ni charge), PIEGE_PERTE points perdus, jamais sous zéro.
  {
    const s = mine('duel'), e = s.etat, p = bord(e, 0, 1500, QUAI);
    placer(e, 0, p[0], p[1]);
    e.pm[0] = 1; e.sc[0] = 1; e.ms[e.eq[0]] = 1;
    convoi(e, 0, O.PIEGE, 0);
    let k0 = -1;
    for (let t = 0; t < 60 && k0 < 0; t++) { s.avancer([]); const v = evenements(e, EV.PIEGE); if (v.length) k0 = v[0][1]; }
    const ev = evenements(e, EV.PIEGE)[0];
    const etourdi = e.et[0] - k0;
    // Un cristal passe pendant qu'il est étourdi : il ne le prend pas ; il ne peut pas charger non plus.
    convoi(e, 0, 3, 900);
    attendre(s, 1, [o(0, 2)]);
    const charge = e.nb[0];
    while (O.etourdi(e, 0, tick(e))) s.avancer([]);
    const pendant = e.nk[0];
    convoi(e, 0, 2, 200);
    attendre(s, 40);
    if (!ev || ev[3] !== 0 || ev[4] !== 1) probleme('roche piège', `évènement ${JSON.stringify(ev)}`);
    else if (e.pm[0] < 0 || e.np[0] !== 1) probleme('roche piège', `points ${e.pm[0]}, roches ${e.np[0]}`);
    else if (etourdi !== O.PIEGE_ETOURDI) probleme('roche piège', `étourdi ${etourdi} ticks`);
    else if (charge || pendant) probleme('roche piège', `étourdi, il a chargé (${charge}) ou attrapé (${pendant})`);
    else if (e.nk[0] !== 1) probleme('roche piège', 'remis, il n\'attrape plus rien');
    else {
      const s2 = mine('duel'), f = s2.etat, q = bord(f, 0, 1500, QUAI);
      placer(f, 0, q[0], q[1]); f.pm[0] = 9; f.sc[0] = 9;
      convoi(f, 0, O.PIEGE, 0);
      attendre(s2, 40);
      if (f.pm[0] !== 9 - O.PIEGE_PERTE) probleme('roche piège', `${9 - f.pm[0]} points perdus (attendu ${O.PIEGE_PERTE})`);
      else ok(`roche piège : ${O.PIEGE_PERTE} points perdus (jamais sous zéro), ${O.PIEGE_ETOURDI / 20} s étourdi sans prise ni charge`);
    }
  }

  // Accélération : les wagonnets roulent de plus en plus vite et partent de plus en plus souvent.
  {
    const s = mine('duel'), e = s.etat;
    e.tE = e.t0 + e.dur;
    const v0 = O.vitesseWagon(e, e.t0), v1 = O.vitesseWagon(e, e.t0 + e.dur), i0 = O.ecartDeparts(e, e.t0), i1 = O.ecartDeparts(e, e.t0 + e.dur);
    if (!(v1 > v0 * 17 / 10 && i1 * 17 / 10 < i0)) probleme('accélération', `vitesse ${v0} → ${v1}, écart ${i0} → ${i1} ticks`);
    else ok(`accélération : vitesse des wagonnets de ${(v0 / 50).toFixed(1)} à ${(v1 / 50).toFixed(1)} m/s, un départ toutes les ${(i0 / 20).toFixed(1)} s puis ${(i1 / 20).toFixed(1)} s par flot`);
  }

  // Mines : départs libres et hors de portée des rails ; chaque place a le même accès aux deux flots ; aucun point
  // n'est à portée de deux voies à la fois ; de chaque place, on rejoint tous les bords de voie de sa galerie.
  {
    const faux = [];
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const s = new TR.Simulation(sim, 99, { mode, carte, camps: n, ctl: new Array(n).fill(0) }), e = s.etat, g = O.geo(e), nom = `${carte} à ${n}`;
        const P = O.postes(e), G = O.grille(e);
        // Points prenables de chaque voie, tous les 100.
        const pts = g.voies.map((V) => { const l = []; for (let a = 0; a <= V.L; a += 100) if (O.prenable(V, a)) { const p = O.pointVoie(V, a); l.push(p[0], p[1]); } return l; });
        const plusPres = (l, x, y) => { let m = 1e18; for (let i = 0; i < l.length; i += 2) m = Math.min(m, (l[i] - x) ** 2 + (l[i + 1] - y) ** 2); return Math.round(Math.sqrt(m)); };
        let acces = null;
        for (let pl = 0; pl < n; pl++) {
          const [x, y] = O.caseDepart(e, pl);
          if (!O.libre(e, x, y, O.PR + 100)) faux.push(`${nom} : départ ${pl} contre un obstacle`);
          const q = O.quartPlace(n, pl), siennes = g.voies.map((V, v) => v).filter((v) => g.voies[v].q === q);
          if (siennes.length !== 2 || g.voies[siennes[0]].gr === g.voies[siennes[1]].gr) faux.push(`${nom} : galerie de la place ${pl} sans une voie de chaque flot`);
          const d = siennes.map((v) => plusPres(pts[v], x, y));
          if (Math.min(...d) <= O.BRAS + 20) faux.push(`${nom} : départ ${pl} à portée d'une voie`);
          const cle = d.slice().sort((a, b) => a - b).join(',');
          if (acces === null) acces = cle; else if (cle !== acces) faux.push(`${nom} : départ ${pl} à ${cle} des voies (et non ${acces})`);
          // Tous les postes des voies de sa galerie sont atteignables.
          const moi = O.caseDe(e, G.n, y) * G.n + O.caseDe(e, G.n, x);
          for (const v of siennes) for (let p = P.deb[v]; p < P.fin[v]; p++) if (O.distCase(O.champPoste(e, P, p), G.n, moi) === O.INF) { faux.push(`${nom} : poste ${p} hors d'atteinte du départ ${pl}`); break; }
          for (const v of siennes) if (P.fin[v] - P.deb[v] < 3) faux.push(`${nom} : voie ${v} avec ${P.fin[v] - P.deb[v]} postes`);
        }
        // Aucun point libre à portée de deux voies prenables.
        let doubles = 0;
        for (let x = -e.HS; x <= e.HS && !doubles; x += 200) for (let y = -e.HS; y <= e.HS; y += 200) {
          if (!O.libre(e, x, y, O.PR)) continue;
          let nb = 0;
          for (const l of pts) if (plusPres(l, x, y) < O.BRAS) nb++;
          if (nb > 1) { doubles++; faux.push(`${nom} : (${x}, ${y}) à portée de ${nb} voies`); break; }
        }
      }
    }
    if (faux.length) probleme('mines', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`mines : ${O.CARTES.length} mines à 2, 4 et 8, départs libres hors de portée des rails, même accès aux deux flots pour chaque place, jamais deux voies à portée, tous les bords de voie atteignables`);
  }

  // Flux identique, prises au bon endroit et robots jamais coincés : parties entre robots sur chaque mine.
  {
    const faux = [];
    let coinces = 0, parties = 0;
    for (const carte of O.CARTES) {
      for (const [mode, n] of [['chacun8', 8], ['duel', 2]]) {
        const s = new TR.Simulation(sim, 500 + carte.length, { mode, carte, camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) }), e = s.etat;
        const vu = new Set(), bloque = new Array(n).fill(0), ancien = [];
        parties++;
        while (!s.resultat && e.man === 0) {
          s.avancer([]);
          const g = O.geo(e);
          for (const v of e.ev) {
            if (vu.has(v[0])) continue;
            vu.add(v[0]);
            if (v[2] === EV.DEPART) {
              // Le départ : un wagonnet sur chaque voie du flot, le même objet partout ; chaque galerie a le sien.
              const i = v[5], m = e.cm[i], f = v[4];
              const voies = g.voies.map((V, w) => w).filter((w) => m & (1 << w));
              const quarts = new Set(voies.map((w) => g.voies[w].q));
              if (voies.some((w) => g.voies[w].gr !== f) || quarts.size !== voies.length || voies.length !== g.voies.length / 2) faux.push(`${carte} à ${n} : départ ${JSON.stringify(v)} sur les voies ${voies}`);
            } else if (v[2] === EV.PRIS || v[2] === EV.PIEGE) {
              const i = v[5] & 15, w = v[5] >> 4;
              if (!O.prenable(g.voies[w], e.cs[i])) faux.push(`${carte} à ${n} : objet pris à l'abscisse ${e.cs[i]} de la voie ${w}`);
            }
          }
          // Coincé : debout, il veut avancer (manette poussée) et ne bouge pas pendant 3 s.
          if (e.ph === 1 && e.k % 20 === 0) for (let c = 0; c < n; c++) {
            const a = ancien[c], k = e.k;
            const veut = Math.abs(e.jx[c]) + Math.abs(e.jy[c]) >= 60 && O.debout(e, c, k);
            if (a && veut && Math.abs(e.px[c] - a[0]) + Math.abs(e.py[c] - a[1]) < 120) bloque[c] += 20; else bloque[c] = 0;
            ancien[c] = [e.px[c], e.py[c]];
            if (bloque[c] >= 60) { coinces++; faux.push(`${carte} à ${n} : robot ${c} coincé en (${e.px[c]}, ${e.py[c]})`); bloque[c] = -1e9; }
          }
        }
      }
    }
    if (faux.length) probleme('robots en partie', faux.slice(0, 6).join(' ; ') + (faux.length > 6 ? ` (et ${faux.length - 6} autres)` : ''));
    else ok(`flux identique : chaque départ met le même objet sur une voie de chaque galerie ; prises toujours hors tunnel, fin de voie et passerelles ; aucun robot coincé (${parties} manches)`);
  }

  // Chemins des robots : sur chaque mine, un robot seul (les autres mineurs, de vrais joueurs, restent à leur place)
  // attrape au moins 8 cristaux pendant les 40 premières secondes.
  {
    const lents = [];
    let pire = 1e9;
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        for (const robot of n === 8 ? [0, 5] : [n - 1]) {
          const ctl = new Array(n).fill(0);
          ctl[robot] = 2;
          const s = new TR.Simulation(sim, 31 + robot, { mode, carte, camps: n, ctl }), e = s.etat;
          while (e.ph !== 1) s.avancer([]);
          const t0 = e.t0;
          while (tick(e) - t0 < 800) s.avancer([]);
          pire = Math.min(pire, e.nk[robot]);
          if (e.nk[robot] < 8) lents.push(`${carte} à ${n} (place ${robot}) : ${e.nk[robot]} cristaux`);
        }
      }
    }
    if (lents.length) probleme('chemins', lents.join(' ; '));
    else ok(`chemins : sur chaque mine, un robot seul attrape au moins ${pire} cristaux en 40 s`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour.
  for (const [mode, parties] of [['duel', 32], ['chacun4', 40], ['chacun8', 40], ['equipes', 24], ['duos', 24]]) {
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
    if (max > juste * 2.2 || nuls > parties / 10) probleme(`équité (${mode})`, `victoires ${liste.join(', ')} sur ${parties}, nuls ${nuls}`);
    else ok(`équité (${mode}) : victoires ${liste.join(', ')} sur ${parties} (nuls ${nuls})`);
  }

  // Robots : les forts battent les faibles.
  for (const [a, b, min] of [[3, 1, 36], [3, 2, 32], [2, 1, 29]]) {
    let g = 0;
    for (let i = 1; i <= 24; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} duels sur 48 contre le ${nom[b]}`);
    else ok(`robots : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 48`);
  }

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort) ; plancher et plafond
  // de difficulté (le joueur remplacé par un robot facile aux niveaux 1 à 5, moyen ensuite ; 20 parties par niveau ;
  // plancher à chaque niveau, plafond aux niveaux 16 à 20 ; bornes plus larges que celles du réglage, mesuré sur 100
  // parties avec outils/sim.mjs niveaux).
  {
    const durs = [], bornes = [];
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
      const f = niv <= 5 ? 1 : 2, N = 20;
      let v = 0;
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = new TR.Simulation(sim, g * 104729 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat.gagnant === s.etat.eq[0]) v++;
      }
      const taux = Math.round(v * 100 / N), min = niv <= 15 ? 25 : 15, max = niv <= 15 ? 100 : 90;
      if (taux < min || taux > max) bornes.push(`niveau ${niv} : ${taux} % (robot ${f === 1 ? 'facile' : 'moyen'}, attendu ${min} à ${max} %)`);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else if (bornes.length) probleme('carrière', `difficulté hors des bornes : ${bornes.join(' ; ')}`);
    else ok('carrière : chaque niveau est gagné par le robot le plus fort, et la difficulté reste entre le plancher et le plafond');
  }
}
