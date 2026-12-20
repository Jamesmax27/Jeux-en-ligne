// Noyau Néon : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// La plupart des essais préparent un toit où tous les coureurs sont de vrais joueurs immobiles, sans zone de
// puissance ni fin de manche, placent les coureurs et le noyau à la main, puis font avancer le temps (et bouger
// les coureurs avec de vrais ordres). Les derniers font jouer des robots : chemins, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;

  // Un toit en pleine manche, sans zone ni chrono ; tous les coureurs sont rangés loin du milieu.
  function toit(mode, carte = 'heliport') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tE = 1e9; e.zt = 0; e.zi = -1; e.zn = -1; e.na = 1e9;
    for (let c = 0; c < e.nc; c++) placer(e, c, ...coin(e, c));
    return s;
  }
  // Une place libre loin du milieu pour le coureur c (sur un cercle à 80 % du demi-côté, chacun la sienne).
  function coin(e, c) {
    for (let i = 0; i < 64; i++) {
      const d = (c * 8 + i) % 64, r = Math.trunc(e.HS * 80 / 100);
      const x = Math.trunc(TR.cosinus(d) * r / 1024), y = Math.trunc(TR.sinus(d) * r / 1024);
      if (O.libre(e, x, y, O.PR + 50)) return [x, y];
    }
    return [0, 0];
  }
  function placer(e, c, x, y) { deplacer(e, c, x, y); e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cu[c] = 0; e.cr[c] = 0; }
  // Déplace le coureur c sans toucher à ses chronos (culbute, recharge).
  function deplacer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; }
  // Le coureur c porte le noyau (sans bouclier).
  function donner(e, c) { e.nq = c; e.im[c] = 0; e.nx = e.px[c]; e.ny = e.py[c]; e.nvx = 0; e.nvy = 0; e.ns = 0; }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;

  // Charge : ruée de CHARGE_DUREE ticks, puis recharge de CHARGE_RECHARGE avant la suivante.
  {
    const s = toit('duel'), e = s.etat;
    placer(e, 0, -3000, 0);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    const v1 = e.vx[0], debut = e.ev.filter((v) => v[2] === EV.CHARGE).length;
    attendre(s, O.CHARGE_DUREE + 14);
    const v2 = e.vx[0];
    attendre(s, 2, [o(0, 2)]);
    const tropTot = e.nb[0];
    attendre(s, O.CHARGE_RECHARGE, []);
    attendre(s, 1, [o(0, 2)]);
    if (debut !== 1 || v1 < 300) probleme('charge', `départ : ${debut} charge, vitesse ${v1}`);
    else if (v2 > O.VMAX + 10) probleme('charge', `la ruée dure trop : vitesse ${v2} après ${O.CHARGE_DUREE + 14} ticks`);
    else if (tropTot !== 1) probleme('charge', 'une deuxième charge part avant la recharge');
    else if (e.nb[0] !== 2) probleme('charge', 'la charge ne revient pas après la recharge');
    else ok(`charge : ruée de ${O.CHARGE_DUREE * 50} ms, recharge de ${O.CHARGE_RECHARGE / 20} s`);
  }

  // Coup d'épaule sur le porteur : culbute d'une seconde, noyau lâché qui roule, personne ne l'attrape tout de
  // suite ; le coureur relevé est étourdi (sa charge revient ETOURDI ticks plus tard).
  {
    const s = toit('duel'), e = s.etat;
    placer(e, 0, -1200, 0); placer(e, 1, 200, 0); donner(e, 1);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let k0 = -1;
    for (let i = 0; i < 10 && k0 < 0; i++) { s.avancer([]); const c = evenements(e, EV.CHOC); if (c.length) k0 = c[0][1]; }
    const choc = evenements(e, EV.CHOC)[0];
    const lache = e.nq === -1, roule = e.nvx > 0, culbute = O.enCulbute(e, 1, tick(e)), attente = e.na - k0;
    if (!choc || choc[3] !== 0 || choc[4] !== 1 || choc[5] !== 1) probleme('coup d\'épaule', `choc ${JSON.stringify(choc)}`);
    else if (!lache || !roule) probleme('coup d\'épaule', `noyau : porteur ${e.nq}, vitesse ${e.nvx}, ${e.nvy}`);
    else if (!culbute || e.cu[1] - k0 !== O.CULBUTE) probleme('coup d\'épaule', `culbute de ${e.cu[1] - k0} ticks`);
    else if (attente !== O.PRISE_ATTENTE) probleme('coup d\'épaule', `noyau attrapable après ${attente} ticks`);
    else if (e.nf[0] !== 1 || e.nh[0] !== 1) probleme('coup d\'épaule', `compteurs du chargeur : ${e.nf[0]} noyau fait lâcher, ${e.nh[0]} coup`);
    else {
      // Le noyau roule puis s'arrête ; les deux coureurs sont écartés pour qu'il reste libre.
      deplacer(e, 0, -5000, 0); deplacer(e, 1, -5000, 3000);
      const x0 = e.nx;
      let n = 0, debout = false;
      const avancer = () => { s.avancer([]); if (evenements(e, EV.DEBOUT).some((v) => v[3] === 1)) debout = true; };
      while ((e.nvx || e.nvy) && n < 60) { avancer(); n++; }
      const roulee = e.nx - x0;
      // Relevé à k0 + CULBUTE, étourdi jusqu'à k0 + CULBUTE + ETOURDI.
      const avant = e.nb[1];
      while (tick(e) < k0 + O.CULBUTE + O.ETOURDI - 2) avancer();
      attendre(s, 1, [o(1, 2)]);
      const etourdi = e.nb[1] === avant;
      while (tick(e) < k0 + O.CULBUTE + O.ETOURDI + 1) s.avancer([]);
      attendre(s, 1, [o(1, 2)]);
      if (n >= 60 || roulee < 500) probleme('noyau', `il roule ${roulee} unités en ${n} ticks`);
      else if (!debout) probleme('culbute', 'le coureur ne se relève pas');
      else if (!etourdi || e.nb[1] !== avant + 1) probleme('étourdi', `charges du coureur relevé : ${e.nb[1] - avant} (une attendue, après ${O.ETOURDI / 20} s)`);
      else ok(`coup d'épaule : culbute de ${O.CULBUTE / 20} s, noyau qui roule ${(roulee / 1000).toFixed(1)} m en ${(n / 20).toFixed(1)} s, attrapable après ${O.PRISE_ATTENTE * 50} ms, charge revenue ${O.ETOURDI / 20} s après la culbute`);
    }
  }

  // Le noyau libre : le coureur le plus proche l'attrape ; un vol compte pour le voleur.
  {
    const s = toit('chacun4'), e = s.etat;
    e.nq = -1; e.nx = 0; e.ny = 0; e.nvx = 0; e.nvy = 0; e.na = 0; e.ns = 0; e.nd = 1;
    placer(e, 0, 500, 0); placer(e, 2, -560, 0);
    attendre(s, 1);
    const p = evenements(e, EV.PRIS).pop();
    if (e.nq !== 0 || !p || p[3] !== 0 || p[4] !== 1 || p[5] !== 1) probleme('prise', `porteur ${e.nq}, évènement ${JSON.stringify(p)}`);
    else if (e.npr[0] !== 1 || e.nvo[0] !== 1) probleme('prise', `prises ${e.npr[0]}, vols ${e.nvo[0]}`);
    else ok('noyau libre : le coureur le plus proche l\'attrape, la prise et le vol sont comptés');
  }

  // Bouclier : qui vient d'attraper le noyau ne peut pas le perdre pendant IMMUNITE ticks.
  {
    const s = toit('duel'), e = s.etat;
    placer(e, 0, -1200, 0); placer(e, 1, 200, 0); donner(e, 1); e.im[1] = tick(e) + O.IMMUNITE;
    attendre(s, 8, [o(0, 1, 100, 0), o(0, 2)]);
    if (!evenements(e, EV.BOUCLIER).length || e.nq !== 1 || O.enCulbute(e, 1, tick(e))) probleme('bouclier', `porteur ${e.nq}, culbute ${O.enCulbute(e, 1, tick(e))}`);
    else ok(`bouclier : le noyau ne se perd pas pendant ${O.IMMUNITE / 20} s après l'avoir attrapé`);
  }

  // Le porteur ne charge pas, et court à PORTEUR % de sa vitesse.
  {
    const s = toit('duel'), e = s.etat;
    placer(e, 0, -4000, 0); donner(e, 0);
    attendre(s, 30, [o(0, 1, 100, 0), o(0, 2)]);
    const vp = e.vx[0], charges = e.nb[0];
    e.nq = -1; e.na = 1e9; e.nx = 0; e.ny = 4000;
    placer(e, 1, -4000, 1500);
    attendre(s, 30, [o(1, 1, 100, 0)]);
    const v = e.vx[1], attendu = Math.trunc(O.VMAX * O.PORTEUR / 100);
    if (charges) probleme('porteur', 'le porteur a pu charger');
    else if (Math.abs(vp - attendu) > 3 || Math.abs(v - O.VMAX) > 3) probleme('porteur', `vitesses ${vp} (porteur) et ${v} (attendu ${attendu} et ${O.VMAX})`);
    else ok(`porteur : il ne charge pas, il court à ${O.PORTEUR} % de sa vitesse`);
  }

  // Points : 1 par tick au porteur, le double dans la zone de puissance.
  {
    const s = toit('duel'), e = s.etat;
    placer(e, 0, 0, 0); donner(e, 0);
    e.zp = [0, 0, 4000, 0]; e.zi = 1; e.zt = 1e9;
    attendre(s, 10);
    const dehors = e.sc[0];
    e.zi = 0;
    attendre(s, 10);
    if (dehors !== 10 || e.sc[0] - dehors !== 20 || e.pz[0] !== 10 || e.ps[0] !== 20) probleme('points', `dehors ${dehors}, dedans ${e.sc[0] - dehors}, zone ${e.pz[0]}, possession ${e.ps[0]}`);
    else if (e.ms[e.eq[0]] !== 30) probleme('points', `points de l'équipe ${e.ms[e.eq[0]]}`);
    else ok('points : 1 par seconde (au 20e de seconde) pour le porteur, 2 dans la zone de puissance');
  }

  // Zone de puissance : la première s'allume ZONE_PREMIERE ticks après « Partez ! », chacune est annoncée
  // ZONE_ANNONCE ticks avant, dure ZONE_DUREE, et la suivante n'est jamais à la même place.
  {
    const s = new TR.Simulation(sim, 777, { mode: 'chacun4', carte: 'terrasse', camps: 4, ctl: [0, 0, 0, 0] });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat, t0 = e.t0, annonces = [], zones = [];
    e.tE = 1e9;
    while (zones.length < 6) {
      s.avancer([]);
      for (const v of e.ev) {
        if (v[2] === EV.ANNONCE && !annonces.some((a) => a[0] === v[0])) annonces.push([v[0], v[1], v[3]]);
        if (v[2] === EV.ZONE && !zones.some((a) => a[0] === v[0])) zones.push([v[0], v[1], v[3]]);
      }
    }
    const faux = [];
    if (zones[0][1] - t0 !== O.ZONE_PREMIERE) faux.push(`première zone au tick ${zones[0][1] - t0}`);
    for (let i = 0; i < zones.length; i++) {
      if (!annonces[i] || zones[i][1] - annonces[i][1] !== O.ZONE_ANNONCE) faux.push(`zone ${i} annoncée ${annonces[i] ? zones[i][1] - annonces[i][1] : '?'} ticks avant`);
      if (annonces[i] && annonces[i][2] !== zones[i][2]) faux.push(`zone ${i} pas à la place annoncée`);
      if (i && zones[i][1] - zones[i - 1][1] !== O.ZONE_DUREE) faux.push(`zone ${i} après ${zones[i][1] - zones[i - 1][1]} ticks`);
      if (i && zones[i][2] === zones[i - 1][2]) faux.push(`zone ${i} à la même place que la précédente`);
    }
    if (faux.length) probleme('zone', faux.join(' ; '));
    else ok(`zone de puissance : annoncée ${O.ZONE_ANNONCE / 20} s avant, ${O.ZONE_DUREE / 20} s chacune, jamais deux fois de suite au même endroit`);
  }

  // Équipes : charger son coéquipier porteur lui prend le noyau sans culbute (et ne compte pas comme une prise) ;
  // un coéquipier qui ne porte pas n'arrête pas la charge.
  {
    const s = toit('equipes'), e = s.etat;
    placer(e, 0, -1200, 0); placer(e, 1, 200, 0); donner(e, 1);
    attendre(s, 8, [o(0, 1, 100, 0), o(0, 2)]);
    const passe = evenements(e, EV.PASSE)[0];
    if (!passe || e.nq !== 0 || O.enCulbute(e, 1, tick(e))) probleme('passe', `porteur ${e.nq}, évènement ${JSON.stringify(passe)}`);
    else if (e.npr[0] !== 0) probleme('passe', 'reprendre le noyau à un coéquipier compte comme une prise');
    else {
      const s2 = toit('equipes'), f = s2.etat;
      placer(f, 0, -2500, 0); placer(f, 2, -1200, 0); placer(f, 4, 1000, 0); donner(f, 4);
      attendre(s2, 14, [o(0, 1, 100, 0), o(0, 2)]);
      const chocs = evenements(f, EV.CHOC);
      if (chocs.some((v) => v[4] === 2) || O.enCulbute(f, 2, tick(f))) probleme('équipes', 'un coéquipier qui ne porte pas le noyau est bousculé par la charge');
      else ok('équipes : on prend le noyau à son coéquipier sans le faire tomber, et la charge ne le renverse jamais');
    }
  }

  // Deux charges de face : les deux coureurs culbutent.
  {
    const s = toit('duel'), e = s.etat;
    placer(e, 0, -1100, 0); placer(e, 1, 1100, 0);
    attendre(s, 8, [o(0, 1, 100, 0), o(0, 2), o(1, 1, -100, 0), o(1, 2)]);
    const d = evenements(e, EV.DOUBLE)[0];
    if (!d || !O.enCulbute(e, 0, tick(e)) || !O.enCulbute(e, 1, tick(e))) probleme('face à face', `évènement ${JSON.stringify(d)}`);
    else ok('face à face : deux charges qui se rencontrent font culbuter les deux coureurs');
  }

  // Parapet : le noyau lâché près du bord reste sur le toit.
  {
    const s = toit('duel'), e = s.etat, H = e.HS;
    placer(e, 0, H - 2600, 2500); placer(e, 1, H - 1300, 2500); donner(e, 1);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let dehors = 0, choc = false, rebond = false;
    for (let i = 0; i < 80; i++) {
      s.avancer([]);
      if (Math.abs(e.nx) > H - O.NR || Math.abs(e.ny) > H - O.NR) dehors++;
      if (evenements(e, EV.CHOC).length) choc = true;
      if (evenements(e, EV.REBOND).length) rebond = true;
    }
    if (!choc || !rebond || dehors) probleme('parapet', `choc ${choc}, rebond ${rebond}, noyau hors du toit ${dehors} fois`);
    else ok('parapet : le noyau rebondit sur le bord et reste sur le toit');
  }

  // Toits : départs libres et à la même distance du milieu, milieu libre, places de zone libres, et tout le toit
  // d'un seul tenant : de chaque départ on rejoint le milieu ; partout où le noyau peut s'arrêter, un coureur
  // peut venir l'attraper.
  {
    const faux = [];
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const s = new TR.Simulation(sim, 99, { mode, carte, camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const r = Math.trunc(O.DEPART * e.HS / 1000), nom = `${carte} à ${n}`;
        if (!O.libre(e, 0, 0, O.NR + 100)) faux.push(`${nom} : milieu occupé`);
        if ((e.zp.length >> 1) < 4) faux.push(`${nom} : ${e.zp.length >> 1} places de zone`);
        const g = O.grille(e), centre = O.caseDe(e, g.n, 0) * g.n + O.caseDe(e, g.n, 0);
        // Cases atteintes depuis le milieu.
        const atteinte = new Uint8Array(g.n * g.n), file = [centre];
        atteinte[centre] = 1;
        while (file.length) {
          const u = file.pop(), ux = u % g.n, uy = (u - ux) / g.n;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const vx = ux + dx, vy = uy + dy, v = vy * g.n + vx;
            if (vx < 0 || vy < 0 || vx >= g.n || vy >= g.n || atteinte[v] || !g.l[v]) continue;
            atteinte[v] = 1; file.push(v);
          }
        }
        const proche = (x, y) => {
          const i = O.caseDe(e, g.n, x), j = O.caseDe(e, g.n, y);
          for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
            const a = i + di, b = j + dj;
            if (a >= 0 && b >= 0 && a < g.n && b < g.n && atteinte[b * g.n + a]) return true;
          }
          return false;
        };
        for (let c = 0; c < n; c++) {
          const [x, y] = O.caseDepart(e, e.sd[c]), d = Math.round(Math.sqrt(x * x + y * y));
          if (!O.libre(e, x, y, O.PR + 100)) faux.push(`${nom} : départ ${c} contre un obstacle`);
          if (Math.abs(d - r) > 20) faux.push(`${nom} : départ ${c} à ${d} du milieu (et non ${r})`);
          if (!proche(x, y)) faux.push(`${nom} : départ ${c} coupé du milieu`);
        }
        for (let z = 0; z < e.zp.length; z += 2) if (!proche(e.zp[z], e.zp[z + 1])) faux.push(`${nom} : place de zone ${z >> 1} coupée du milieu`);
        // Le noyau : chaque place où il peut rouler depuis le milieu (grille de 10 cm) doit avoir, à moins de PR + NR,
        // une place de coureur reliée au milieu.
        const P = 100, m = Math.trunc(2 * e.HS / P), roule = new Uint8Array(m * m), pile = [];
        const cel = (v) => Math.min(m - 1, Math.max(0, Math.trunc((v + e.HS) / P))), centreP = (i) => -e.HS + i * P + (P >> 1);
        roule[cel(0) * m + cel(0)] = 1; pile.push(cel(0) * m + cel(0));
        while (pile.length) {
          const u = pile.pop(), ux = u % m, uy = (u - ux) / m;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const vx = ux + dx, vy = uy + dy, v = vy * m + vx;
            if (vx < 0 || vy < 0 || vx >= m || vy >= m || roule[v] || !O.libre(e, centreP(vx), centreP(vy), O.NR)) continue;
            roule[v] = 1; pile.push(v);
          }
        }
        let coince = 0;
        for (let j = 0; j < m && coince < 3; j += 2) {
          for (let i = 0; i < m && coince < 3; i += 2) {
            if (!roule[j * m + i]) continue;
            const x = centreP(i), y = centreP(j);
            let trouve = false;
            for (let d = 0; d < 64 && !trouve; d++) {
              for (const rr of [0, 100, 200, 300, 400, 500, 580]) {
                const cx = x + Math.trunc(TR.cosinus(d) * rr / 1024), cy = y + Math.trunc(TR.sinus(d) * rr / 1024);
                if (O.libre(e, cx, cy, O.PR) && proche(cx, cy)) { trouve = true; break; }
              }
            }
            if (!trouve) { coince++; faux.push(`${nom} : noyau hors d'atteinte en (${x}, ${y})`); }
          }
        }
      }
    }
    if (faux.length) probleme('toits', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`toits : ${O.CARTES.length} toits à 2, 4 et 8, départs libres et à égale distance du milieu, toit d'un seul tenant, noyau toujours atteignable`);
  }

  // Chemins des robots : sur chaque toit, un robot seul part de sa place et attrape le noyau au milieu en moins de
  // 8 s (les autres coureurs, de vrais joueurs, restent immobiles à leur place).
  {
    const lents = [];
    let pire = 0;
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        for (const robot of n === 8 ? [0, 1] : [0]) {
          const ctl = new Array(n).fill(0);
          ctl[robot] = 2;
          const s = new TR.Simulation(sim, 31 + robot, { mode, carte, camps: n, ctl }), e = s.etat;
          while (e.ph !== 1) s.avancer([]);
          const t0 = e.t0;
          while (e.nq !== robot && tick(e) - t0 < 300) s.avancer([]);
          const t = tick(e) - t0;
          if (t > pire) pire = t;
          if (e.nq !== robot || t > 160) lents.push(`${carte} à ${n} (place ${robot}) : ${e.nq === robot ? (t / 20).toFixed(1) + ' s' : 'jamais'}`);
        }
      }
    }
    if (lents.length) probleme('chemins', lents.join(' ; '));
    else ok(`chemins : sur chaque toit, un robot rejoint le noyau en ${(pire / 20).toFixed(1)} s au plus`);
  }

  // Chemins des robots (suite) : un robot attrape et fait tomber un porteur immobile placé n'importe où.
  {
    const rates = [];
    for (const carte of O.CARTES) {
      for (let essai = 0; essai < 6; essai++) {
        const s = new TR.Simulation(sim, 1000 + essai, { mode: 'duel', carte, camps: 2, ctl: [0, 2] }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        e.tE = 1e9; e.zt = 0; e.zi = -1; e.zn = -1;
        // Une place libre tirée de la graine.
        let x = 0, y = 0, a = 12345 + essai * 977 + carte.length * 31;
        for (let i = 0; i < 200; i++) {
          a = (a * 1103515245 + 12345) & 0x7fffffff;
          x = (a % (2 * e.HS - 1600)) - e.HS + 800;
          a = (a * 1103515245 + 12345) & 0x7fffffff;
          y = (a % (2 * e.HS - 1600)) - e.HS + 800;
          if (O.libre(e, x, y, O.PR + 200) && Math.abs(x - e.px[1]) + Math.abs(y - e.py[1]) > 3000) break;
        }
        placer(e, 0, x, y); donner(e, 0);
        const t0 = tick(e);
        while (e.nq === 0 && tick(e) - t0 < 400) s.avancer([]);
        if (e.nq === 0) rates.push(`${carte} (${x}, ${y})`);
      }
    }
    if (rates.length) probleme('chasse', `porteur immobile jamais renversé en 20 s : ${rates.join(' ; ')}`);
    else ok(`chasse : sur chaque toit, un robot renverse un porteur immobile placé n'importe où (${O.CARTES.length * 6} essais)`);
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
