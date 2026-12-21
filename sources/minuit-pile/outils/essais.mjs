// Minuit Pile : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent un cadran où tous les personnages sont de vrais joueurs immobiles, arrêtent le
// programme de l'horloge, posent une aiguille et les personnages à la main, puis font avancer le temps (et
// sauter, se baisser, charger avec de vrais ordres). Les suivants regardent le programme des cadrans (rien
// n'y est à l'abri, tout est annoncé), puis des robots jouent : équité, forces, carrière, difficulté.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV, TOUR = O.TOUR;
  // Rien n'est dessiné ici : sans « exporter », le moteur recopierait tout l'état à chaque tick (état précédent,
  // pour le dessin). Les résultats ne changent pas ; on remet le contrat comme il était à la fin.
  sim.exporter = (e) => JSON.parse(JSON.stringify(e));
  sim.importer = (d) => d;
  try { await tout(); } finally { delete sim.exporter; delete sim.importer; }

  async function tout() {
    let seq = 0;
    const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
    const tick = (e) => e.k + 1;
    const evts = (e, type) => e.ev.filter((v) => v[2] === type);
    const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };

    // Un cadran en pleine manche, de vrais joueurs immobiles, l'horloge arrêtée et sans aiguille.
    function cadran(mode, carte = 'cadran', graine = 4242) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, graine, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
      while (s.etat.ph !== 1) s.avancer([]);
      const e = s.etat;
      e.pg = []; e.mn = -1; e.ng = 0; e.nr = 1;
      for (let r = 0; r < 2; r++) { e.aV[r] = 0; e.aW[r] = 0; e.aA[r] = 0; e.aS[r] = 1; e.aC[r] = 1; }
      // Chacun loin des autres, sur le cercle des départs.
      for (let c = 0; c < e.nc; c++) placer(e, c, ...point(c * (TOUR / e.nc) + TOUR / 4, O.rayonDepart(e)));
      return s;
    }
    // Une aiguille (sorte 0 basse, 1 haute) d'angle a, qui tourne de v par tick (dans le sens des angles).
    function aiguille(e, a, sorte, v) {
      e.ng = 1; e.gA[0] = a & (TOUR - 1); e.gT[0] = sorte; e.gR[0] = 0; e.gX[0] = 0; e.nr = 1;
      e.aA[0] = 0; e.aV[0] = v; e.aW[0] = v; e.aS[0] = 1; e.aC[0] = v;
    }
    function point(a, r) { const v = O.vecteur(a & (TOUR - 1)); return [Math.trunc(v[0] * r / 1024), Math.trunc(v[1] * r / 1024)]; }
    function placer(e, c, x, y) { deplacer(e, c, x, y); e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cu[c] = 0; e.cr[c] = 0; e.gk[c] = 0; e.ga[c] = -100; }
    function deplacer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; }
    function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
    // Avance jusqu'au tick k (celui qui va se jouer) : l'ordre part à ce tick-là.
    function jusqua(s, k, ordres = []) { while (tick(s.etat) < k) s.avancer([]); s.avancer(ordres); }

    // Une aiguille qui va passer sur le joueur 0 (chacun pour soi à 4, les autres derrière elle) : V par tick,
    // passage vers le 17e tick (assez tard pour essayer un geste 11 ticks avant).
    const V = Math.trunc(TOUR / 80);
    function scene(sorte) {
      const s = cadran('chacun4'), e = s.etat, r = O.rayonDepart(e);
      aiguille(e, 0, sorte, V);
      placer(e, 0, ...point(V * 16 + V / 2, r));
      for (let c = 1; c < 4; c++) placer(e, c, ...point(-V * (8 + c * 6), r + (c - 2) * 900));
      return { s, e };
    }
    function passage(sorte) {
      const { s, e } = scene(sorte);
      for (let i = 0; i < 40 && e.vi[0]; i++) s.avancer([]);
      const v = evts(e, EV.SORTI).find((x) => x[3] === 0);
      return v ? v[1] : -1;
    }
    // Le joueur 0 fait son geste (2 saut, 3 baisse) au tick kg ; résultat : 'franchi', 'pile' ou 'sorti'.
    function essayer(sorte, ordre, kg) {
      const { s, e } = scene(sorte);
      jusqua(s, kg, [o(0, ordre)]);
      for (let i = 0; i < 30 && e.vi[0] && !evts(e, EV.FRANCHI).some((x) => x[3] === 0); i++) s.avancer([]);
      const f = evts(e, EV.FRANCHI).find((x) => x[3] === 0);
      if (!e.vi[0]) return 'sorti';
      return f ? (f[5] ? 'pile' : 'franchi') : 'rien';
    }

    // 1. Sauter et se baisser : une aiguille basse se saute, une haute se passe accroupi ; le mauvais geste,
    // ou aucun, fait sortir. Protection des ticks PROTEGE_DE à PROTEGE_A après l'appui ; « pile » dans les
    // PILE premiers ticks.
    {
      const tb = passage(0), th = passage(1), faux = [];
      if (tb < 0 || th < 0) faux.push('l\'aiguille ne fait pas sortir un joueur immobile');
      else {
        const att = [
          [0, 2, tb - 6, 'franchi', 'saut sur une aiguille basse'], [0, 2, tb - 2, 'pile', 'saut au dernier moment'],
          [0, 3, tb - 6, 'sorti', 'baisse sous une aiguille basse'], [1, 3, tb - 6, 'franchi', 'baisse sous une aiguille haute'],
          [1, 3, th - 1, 'pile', 'baisse au dernier moment'], [1, 2, th - 6, 'sorti', 'saut devant une aiguille haute'],
          [0, 2, tb - O.PROTEGE_A, 'franchi', `saut ${O.PROTEGE_A} ticks avant`], [0, 2, tb - O.PROTEGE_A - 1, 'sorti', `saut ${O.PROTEGE_A + 1} ticks avant (retombé)`],
          [0, 2, tb - O.PILE, 'pile', `saut ${O.PILE} ticks avant`], [0, 2, tb - O.PILE - 1, 'franchi', `saut ${O.PILE + 1} ticks avant`],
          [0, 2, tb, 'sorti', 'saut au tick même du passage'],
        ];
        for (const [sorte, ordre, kg, voulu, nom] of att) { const r = essayer(sorte, ordre, kg); if (r !== voulu) faux.push(`${nom} : ${r} (${voulu} attendu)`); }
      }
      if (faux.length) probleme('sauter et se baisser', faux.join(' ; '));
      else ok(`sauter et se baisser : l'aiguille basse se saute, la haute se passe accroupi, le mauvais geste ou aucun fait sortir ; protégé de ${O.PROTEGE_DE} à ${O.PROTEGE_A} ticks après l'appui, « pile » dans les ${O.PILE} premiers`);
    }

    // 2. Un geste à la fois : le suivant attend la fin du geste et RECHARGE ticks ; accroupi, on avance moins vite.
    {
      const s = cadran('chacun4'), e = s.etat, faux = [];
      attendre(s, 1, [o(0, 2)]);
      const k0 = e.ga[0];
      jusqua(s, k0 + O.GESTE + O.RECHARGE - 1, [o(0, 2)]);
      if (evts(e, EV.SAUT).filter((v) => v[3] === 0).length !== 1) faux.push('deuxième saut accepté avant la reprise');
      jusqua(s, k0 + O.GESTE + O.RECHARGE, [o(0, 2)]);
      if (evts(e, EV.SAUT).filter((v) => v[3] === 0).length !== 2) faux.push('deuxième saut refusé après la reprise');
      // Accroupi : vitesse ACCROUPI %.
      const s2 = cadran('chacun4'), f = s2.etat;
      placer(f, 0, ...point(TOUR / 4, O.MOYEU + 2600));
      attendre(s2, 20, [o(0, 1, 100, 0)]);
      const debout = Math.abs(f.vx[0]);
      attendre(s2, 1, [o(0, 3)]); attendre(s2, 8);
      const bas = Math.abs(f.vx[0]), attendu = Math.trunc(O.VMAX * O.ACCROUPI / 100);
      if (Math.abs(debout - O.VMAX) > 3 || Math.abs(bas - attendu) > 12) faux.push(`vitesses ${debout} debout, ${bas} accroupi (${O.VMAX} et ${attendu} attendus)`);
      if (faux.length) probleme('gestes', faux.join(' ; '));
      else ok(`gestes : ${O.GESTE * 50} ms chacun, le suivant ${O.RECHARGE * 50} ms après ; accroupi, on avance à ${O.ACCROUPI} %`);
    }

    // 3. Charge : ruée de CHARGE_DUREE ticks, puis recharge de CHARGE_RECHARGE avant la suivante.
    {
      const s = cadran('chacun4'), e = s.etat;
      placer(e, 0, -3000, 4200);
      attendre(s, 1, [o(0, 1, 100, 0), o(0, 5)]);
      const v1 = e.vx[0], debut = evts(e, EV.CHARGE).length;
      attendre(s, O.CHARGE_DUREE + 14);
      const v2 = e.vx[0];
      attendre(s, 2, [o(0, 5)]);
      const tropTot = e.nb[0];
      attendre(s, O.CHARGE_RECHARGE);
      attendre(s, 1, [o(0, 5)]);
      if (debut !== 1 || v1 < 300) probleme('charge', `départ : ${debut} charge, vitesse ${v1}`);
      else if (v2 > O.VMAX + 10) probleme('charge', `la ruée dure trop : vitesse ${v2}`);
      else if (tropTot !== 1) probleme('charge', 'une deuxième charge part avant la recharge');
      else if (e.nb[0] !== 2) probleme('charge', 'la charge ne revient pas après la recharge');
      else ok(`charge : ruée de ${O.CHARGE_DUREE * 50} ms, recharge de ${O.CHARGE_RECHARGE / 20} s`);
    }

    // 4. Bousculade : le personnage touché culbute une seconde, ne peut ni sauter ni se baisser, se relève ; sa
    // charge revient ETOURDI ticks plus tard. Une aiguille qui le prend pendant la culbute compte pour le chargeur.
    {
      const s = cadran('chacun4'), e = s.etat, faux = [];
      placer(e, 0, -1200, 4200); placer(e, 1, 200, 4200);
      attendre(s, 1, [o(1, 2)]);                        // il saute : la culbute arrête son saut
      attendre(s, 1, [o(0, 1, 100, 0), o(0, 5)]);
      let k0 = -1;
      for (let i = 0; i < 10 && k0 < 0; i++) { s.avancer([]); const c = evts(e, EV.CHOC); if (c.length) k0 = c[0][1]; }
      const choc = evts(e, EV.CHOC)[0];
      if (!choc || choc[3] !== 0 || choc[4] !== 1) faux.push(`choc ${JSON.stringify(choc)}`);
      else {
        if (e.cu[1] - k0 !== O.CULBUTE) faux.push(`culbute de ${e.cu[1] - k0} ticks`);
        if (e.gk[1]) faux.push('le saut continue pendant la culbute');
        attendre(s, 1, [o(1, 2), o(1, 3)]);
        if (evts(e, EV.SAUT).some((v) => v[3] === 1 && v[1] > k0) || evts(e, EV.BAISSE).some((v) => v[3] === 1) || e.gk[1]) faux.push('il saute ou se baisse pendant la culbute');
        let debout = false;
        while (tick(e) < k0 + O.CULBUTE + 2) { s.avancer([]); if (evts(e, EV.DEBOUT).some((v) => v[3] === 1)) debout = true; }
        if (!debout) faux.push('il ne se relève pas');
        attendre(s, 1, [o(1, 2)]);
        if (!evts(e, EV.SAUT).some((v) => v[3] === 1 && v[1] > k0)) faux.push('relevé, il ne peut toujours pas sauter');
        const avant = e.nb[1];
        jusqua(s, k0 + O.CULBUTE + O.ETOURDI - 2, [o(1, 5)]);
        const etourdi = e.nb[1] === avant;
        jusqua(s, k0 + O.CULBUTE + O.ETOURDI + 1, [o(1, 5)]);
        if (!etourdi || e.nb[1] !== avant + 1) faux.push(`charges du personnage relevé : ${e.nb[1] - avant} (une, après ${O.ETOURDI / 20} s)`);
      }
      // Culbute sous une aiguille : il sort, et la sortie compte pour celui qui l'a bousculé.
      const s2 = cadran('chacun4'), f = s2.etat;
      placer(f, 0, -1200, 4200); placer(f, 1, 200, 4200);
      attendre(s2, 1, [o(0, 1, 100, 0), o(0, 5)]);
      for (let i = 0; i < 6 && !evts(f, EV.CHOC).length; i++) s2.avancer([]);
      const a1 = Math.atan2(f.py[1], f.px[1]) / (2 * Math.PI) * TOUR;
      aiguille(f, Math.round(a1) - 4 * V, 0, V);
      deplacer(f, 0, ...point(Math.round(a1) - TOUR / 3, 4000));
      attendre(s2, 2, [o(1, 2)]);
      for (let i = 0; i < 12 && f.vi[1]; i++) s2.avancer([]);
      const so = evts(f, EV.SORTI).find((v) => v[3] === 1);
      if (!so || so[5] !== 1 || f.no[0] !== 1) faux.push(`sortie pendant la culbute : ${JSON.stringify(so)}, sorties comptées au chargeur ${f.no[0]}`);
      if (faux.length) probleme('bousculade', faux.join(' ; '));
      else ok(`bousculade : culbute de ${O.CULBUTE / 20} s sans saut ni baisse, puis il se relève ; sa charge revient ${O.ETOURDI / 20} s après ; une aiguille qui le prend pendant la culbute compte pour le chargeur`);
    }

    // 5. Coéquipiers : la charge passe à côté d'eux sans les renverser (à portée de coup d'épaule, sans les
    // frôler) et touche l'adversaire derrière.
    {
      const s = cadran('equipes'), e = s.etat;
      placer(e, 0, -2600, 4400); placer(e, 2, -1300, 4400 + 2 * O.PR + 40); placer(e, 4, 400, 4400);
      attendre(s, 14, [o(0, 1, 100, 0), o(0, 5)]);
      const chocs = evts(e, EV.CHOC);
      if (chocs.some((v) => v[4] === 2) || O.enCulbute(e, 2, tick(e))) probleme('équipes', 'un coéquipier est renversé par la charge');
      else if (!chocs.some((v) => v[3] === 0 && v[4] === 4)) probleme('équipes', 'la charge ne touche pas l\'adversaire derrière le coéquipier');
      else ok('équipes : la charge traverse les coéquipiers sans les renverser, et touche l\'adversaire derrière');
    }

    // 6. Deux charges de face : les deux culbutent.
    {
      const s = cadran('chacun4'), e = s.etat;
      placer(e, 0, -1100, 4300); placer(e, 1, 1100, 4300);
      attendre(s, 8, [o(0, 1, 100, 0), o(0, 5), o(1, 1, -100, 0), o(1, 5)]);
      const d = evts(e, EV.DOUBLE)[0];
      if (!d || !O.enCulbute(e, 0, tick(e)) || !O.enCulbute(e, 1, tick(e))) probleme('face à face', `évènement ${JSON.stringify(d)}`);
      else ok('face à face : deux charges qui se rencontrent font culbuter les deux personnages');
    }

    // 7. Le moyeu et le bord : on ne monte pas sur le moyeu, on ne sort pas du cadran.
    {
      const faux = [];
      for (const mode of ['duel', 'chacun4', 'chacun8']) {
        const s = cadran(mode), e = s.etat;
        placer(e, 0, 0, O.MOYEU + 2000); placer(e, 1, 0, -(O.MOYEU + 2000));
        let dmin = 1e9, dmax = 0;
        s.avancer([o(0, 1, 0, -100), o(1, 1, 0, -100)]);
        for (let i = 0; i < 80; i++) { s.avancer([]); dmin = Math.min(dmin, Math.hypot(e.px[0], e.py[0])); dmax = Math.max(dmax, Math.hypot(e.px[1], e.py[1])); }
        if (dmin < O.MOYEU + O.PR - 2) faux.push(`${mode} : un personnage à ${Math.round(dmin)} du centre (moyeu ${O.MOYEU + O.PR})`);
        if (dmax > e.RD - O.PR + 2) faux.push(`${mode} : un personnage à ${Math.round(dmax)} du centre (bord ${e.RD - O.PR})`);
      }
      if (faux.length) probleme('moyeu et bord', faux.join(' ; '));
      else ok('moyeu et bord : le moyeu est un pilier où l\'on ne monte pas, et l\'on ne sort pas du cadran');
    }

    // 8. Spectateur : touché, on regarde depuis le rebord (hors du cadran), sans bouger ni sauter, jusqu'à la
    // manche suivante, où l'on revient à sa place de départ.
    {
      const s = new TR.Simulation(sim, 77, { mode: 'chacun4', camps: 4, ctl: [0, 0, 0, 0] }), e = s.etat, faux = [];
      while (e.ph !== 1) s.avancer([]);
      e.pg = []; e.ng = 0;
      for (let c = 0; c < 4; c++) placer(e, c, ...point(c * TOUR / 4 + TOUR / 8, O.rayonDepart(e)));
      aiguille(e, TOUR / 8 - 6 * V, 0, V);
      for (let i = 0; i < 30 && e.vi[0]; i++) s.avancer([]);
      const x = e.px[0], y = e.py[0], d = Math.hypot(x, y);
      if (e.vi[0]) faux.push('le joueur n\'est pas sorti');
      else {
        if (d < e.RD + O.PR) faux.push(`spectateur à ${Math.round(d)} du centre (cadran ${e.RD})`);
        attendre(s, 10, [o(0, 1, 100, 0), o(0, 2), o(0, 5)]);
        if (e.px[0] !== x || e.py[0] !== y || evts(e, EV.SAUT).some((v) => v[3] === 0) || evts(e, EV.CHARGE).some((v) => v[3] === 0)) faux.push('le spectateur bouge, saute ou charge');
        // Les autres sortent un à un ; à la manche suivante, il revient à sa place.
        while (e.ph === 1) s.avancer([]);
        const deb = [0, 1, 2, 3].filter((c) => O.debout(e, c)).length;
        if (deb !== 1) faux.push(`${deb} personnages debout à la fin de la manche (1 attendu)`);
        while (e.ph !== 0 || e.man !== 1) s.avancer([]);
        const dep = O.caseDepart(e, e.sd[0]);
        if (!e.vi[0] || e.px[0] !== dep[0] || e.py[0] !== dep[1]) faux.push('à la manche suivante, il ne revient pas à sa place');
      }
      if (faux.length) probleme('spectateur', faux.join(' ; '));
      else ok('spectateur : touché, on regarde depuis le rebord sans bouger ni sauter ni charger, et l\'on revient sur le cadran, à sa place de départ, à la manche suivante');
    }

    // 8 bis. En ligne, les places de départ tournent à chaque manche : à 4 et à 8, chacun part de trois places
    // différentes sur les trois manches (à 2, on change de côté) ; les coéquipiers restent côte à côte.
    {
      const faux = [];
      for (const mode of ['duel', 'chacun4', 'chacun8', 'equipes', 'duos']) {
        const n = sim.modes[mode].equipes.length;
        const s = new TR.Simulation(sim, 31, { mode, camps: n, ctl: new Array(n).fill(3) }), e = s.etat, places = [];
        while (!s.resultat && s.k() < 20000) {
          s.avancer([]);
          if (e.ph === 1 && places.length === e.man) places.push(Array.from(e.sd).slice(0, n));
        }
        if (places.length !== 3) { faux.push(`${mode} : ${places.length} manches vues`); continue; }
        for (let c = 0; c < n; c++) {
          const p = places.map((l) => l[c]);
          if (n >= 4 ? new Set(p).size !== 3 : p[0] === p[1]) faux.push(`${mode} : places du camp ${c} ${p.join(', ')}`);
        }
        for (const l of places) {
          if (new Set(l).size !== n) faux.push(`${mode} : deux camps à la même place`);
          // Une équipe occupe des places qui se suivent (en tournant autour du cadran).
          for (let t = 0; t < n; t++) {
            const pl = l.filter((x, c) => e.eq[c] === t);
            if (pl.length < 2) continue;
            const suit = pl.filter((x) => pl.includes((x + 1) % n)).length;
            if (suit !== pl.length - 1) faux.push(`${mode} : équipe ${t} pas côte à côte (${pl.join(', ')})`);
          }
        }
      }
      if (faux.length) probleme('places qui tournent', faux.join(' ; '));
      else ok('places qui tournent : en ligne, à 4 et à 8, chacun part de trois places différentes sur les trois manches (à 2, on change de côté) ; les coéquipiers restent côte à côte');
    }

    // 9. La dernière équipe en jeu gagne : la manche continue tant que deux équipes ont quelqu'un debout, et
    // s'arrête dès qu'il n'en reste qu'une, même avec plusieurs coéquipiers debout. Deux personnages touchés au
    // même tick : un seul sort, l'autre gagne (toujours un vainqueur).
    {
      const faux = [];
      const s = cadran('equipes'), e = s.etat, r = O.rayonDepart(e);
      aiguille(e, 0, 0, V);
      // Devant l'aiguille, dans l'ordre : 5, 6, 7 (équipe 1), 1 (équipe 0), puis 4 (dernier de l'équipe 1).
      [5, 6, 7, 1, 4].forEach((c, i) => placer(e, c, ...point(V * (6 + 5 * i), r)));
      [0, 2, 3].forEach((c, i) => placer(e, c, ...point(-V * (10 + 8 * i), r)));
      for (let i = 0; i < 40 && e.vi[1]; i++) s.avancer([]);
      if (e.vi[1] || e.ph !== 1) faux.push(`après la sortie d'un bleu, phase ${e.ph} (la manche doit continuer)`);
      for (let i = 0; i < 20 && e.ph === 1; i++) s.avancer([]);
      if (e.ph !== 2) faux.push(`dernier rouge sorti, phase ${e.ph}`);
      else if (e.rp[0] !== O.RANG_POINTS || e.rp[1] !== 0) faux.push(`trophées de la manche ${e.rp[0]} et ${e.rp[1]}`);
      // Même tick : même angle, deux distances.
      const s2 = cadran('duel'), f = s2.etat;
      aiguille(f, 0, 0, V);
      placer(f, 0, ...point(V * 8, O.MOYEU + 1500)); placer(f, 1, ...point(V * 8, f.RD - 900));
      for (let i = 0; i < 20 && f.ph === 1; i++) s2.avancer([]);
      const sorties = evts(f, EV.SORTI).length, deb = [0, 1].filter((c) => O.debout(f, c)).length;
      if (f.ph !== 2 || sorties !== 1 || deb !== 1) faux.push(`deux touchés au même tick : ${sorties} sortie(s), ${deb} debout, phase ${f.ph}`);
      else {
        // Le tick suivant (deux passages, l'ordre des camps tourne) : l'autre peut être celui qui sort.
        const s3 = cadran('duel', 'cadran', 4243), g = s3.etat;
        aiguille(g, 0, 0, V); placer(g, 0, ...point(V * 9, O.MOYEU + 1500)); placer(g, 1, ...point(V * 9, g.RD - 900));
        for (let i = 0; i < 20 && g.ph === 1; i++) s3.avancer([]);
        if (g.ph !== 2 || evts(g, EV.SORTI).length !== 1) faux.push('deux touchés au même tick (2e essai) : pas un seul vainqueur');
      }
      if (faux.length) probleme('dernière équipe', faux.join(' ; '));
      else ok(`dernière équipe : la manche continue tant que deux équipes ont quelqu'un debout et s'arrête dès qu'il n'en reste qu'une (${O.RANG_POINTS} trophées par équipe devancée) ; deux touchés au même tick : un seul sort`);
    }

    // 10. Cadrans : places de départ à égale distance du moyeu et régulièrement espacées (symétrie), sur le sol
    // libre, loin les unes des autres ; rebord hors du cadran ; aucune aiguille sur un départ avant 1,2 s.
    // Pas de coin à l'abri : chaque point du sol est balayé dans les 10 premières secondes, puis toutes les
    // 10 s au plus jusqu'à minuit (personnage immobile).
    {
      const faux = [];
      let pirePremier = 0, pireEcart = 0, departMin = 1e9;
      for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
        for (const carte of O.CARTES) {
          for (const graine of [1, 2, 3, 5]) {
            const s = new TR.Simulation(sim, graine, { mode, carte, camps: n, ctl: new Array(n).fill(0) }), e = s.etat, nom = `${carte} à ${n}`;
            const rd = O.rayonDepart(e), deps = [];
            for (let c = 0; c < n; c++) {
              const p = O.caseDepart(e, e.sd[c]), d = Math.hypot(p[0], p[1]), q = O.caseRebord(e, e.sd[c]);
              if (Math.abs(d - rd) > 8) faux.push(`${nom} : départ ${c} à ${Math.round(d)} du centre (et non ${rd})`);
              if (d < O.MOYEU + O.PR + 200 || d > e.RD - O.PR - 200) faux.push(`${nom} : départ ${c} contre le moyeu ou le bord`);
              if (Math.hypot(q[0], q[1]) < e.RD + O.PR) faux.push(`${nom} : place de spectateur ${c} sur le cadran`);
              deps.push([p[0], p[1], -1, -1, 0, 0]);
            }
            const angles = deps.map((p) => Math.atan2(p[1], p[0])).sort((a, b) => a - b);
            for (let i = 0; i < n; i++) {
              const ec = ((angles[(i + 1) % n] - angles[i]) + 2 * Math.PI) % (2 * Math.PI);
              if (Math.abs(ec - 2 * Math.PI / n) > 0.02) faux.push(`${nom} : départs mal espacés`);
            }
            // Balayage, comme pas() : à « Partez ! » (rel 0), le programme seul ; puis, à chaque tick, programme,
            // rotation et passages. Les départs pour chaque graine ; la grille du sol pour une graine (le balayage
            // ne dépend de la graine que par l'angle de la première aiguille, et la grille fait le tour).
            const pts = deps.slice();
            if (graine === 1) {
              for (let ri = 0; ri <= 8; ri++) {
                const r = O.MOYEU + O.PR + Math.trunc((e.RD - 2 * O.PR - O.MOYEU) * ri / 8);
                for (let a = 0; a < 48; a++) pts.push([...point(Math.trunc(a * TOUR / 48) + 3001, r), -1, -1, 0, 1]);
              }
            }
            const R = { aA: e.aA.slice(), aV: e.aV.slice(), aW: e.aW.slice(), aS: e.aS.slice(), aC: e.aC.slice(), mn: -1 };
            O.appliquer(R, e, 0, false);
            const fin = graine === 1 ? e.dur : 80;
            for (let rel = 1; rel < fin; rel++) {
              const A0 = R.aA.slice();
              O.appliquer(R, e, rel, false);
              for (let r = 0; r < e.nr; r++) O.tournerAnneau(R, r);
              for (const p of pts) {
                const ann = O.anneauDe(e, p[0], p[1]);
                for (let b = 0; b < e.ng; b++) {
                  if (e.gR[b] !== ann || !O.presente(e, b, rel - 1)) continue;
                  if (O.croise(A0[ann] + e.gA[b], R.aA[ann] + e.gA[b], p[0], p[1], p[0], p[1]) < 0) continue;
                  if (p[3] < 0) p[3] = rel; else p[4] = Math.max(p[4], rel - p[2]);
                  p[2] = rel;
                }
              }
            }
            for (let i = 0; i < n; i++) departMin = Math.min(departMin, deps[i][3] < 0 ? 1e9 : deps[i][3]);
            for (const p of pts) {
              if (!p[5]) continue;
              const premier = p[3] < 0 ? 1e9 : p[3], ecart = Math.max(p[4], e.dur - p[2]);
              pirePremier = Math.max(pirePremier, premier); pireEcart = Math.max(pireEcart, ecart);
              if (premier > 200 || ecart > 200) { faux.push(`${nom} : le point (${p[0]}, ${p[1]}) est à l'abri ${(Math.max(premier, ecart) / 20).toFixed(1)} s`); break; }
            }
          }
        }
      }
      if (departMin < 24) faux.push(`une aiguille passe sur un départ ${(departMin / 20).toFixed(2)} s après « Partez ! »`);
      if (faux.length) probleme('cadrans', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
      else ok(`cadrans : ${O.CARTES.length} cadrans à 2, 4 et 8, départs à égale distance du moyeu et régulièrement espacés, spectateurs hors du cadran, première aiguille sur un départ après ${(departMin / 20).toFixed(1)} s ; aucun coin à l'abri : chaque point balayé avant ${(pirePremier / 20).toFixed(1)} s, puis toutes les ${(pireEcart / 20).toFixed(1)} s au plus jusqu'à minuit`);
    }

    // 11. Programme des cadrans : toute aiguille nouvelle, tout changement de sens et minuit sont annoncés
    // ANNONCE ticks avant ; l'horloge accélère (paliers), puis s'emballe après minuit ; chaque anneau a au moins
    // deux aiguilles à minuit. En ligne, les trois manches ont trois cadrans différents.
    {
      const faux = [];
      for (const carte of O.CARTES) {
        const s = new TR.Simulation(sim, 9, { mode: 'chacun8', carte, camps: 8, ctl: new Array(8).fill(0) }), e = s.etat;
        const P = O.PROGRAMMES[O.CARTES.indexOf(carte)];
        e.ev = []; e.k = -1;
        const vit = [];
        for (let rel = 0; rel < e.dur + 220; rel++) {
          e.k = rel - 1;
          O.appliquer(e, e, rel, true);
          for (let r = 0; r < e.nr; r++) O.tournerAnneau(e, r);
          vit.push(Math.abs(e.aV[0]));
        }
        const l = e.ev, annonces = l.filter((v) => v[2] === EV.ANNONCE);
        const quoi = l.filter((v) => v[2] === EV.AIGUILLE || v[2] === EV.SENS || v[2] === EV.MINUIT);
        for (const v of quoi) {
          const sorte = v[2] === EV.AIGUILLE ? 2 : v[2] === EV.SENS ? 3 : 4;
          if (!annonces.some((a) => a[1] === v[1] - O.ANNONCE && a[3] === sorte && a[4] === v[3])) faux.push(`${carte} : ${['', '', 'aiguille', 'changement de sens', 'minuit'][sorte]} du tick ${v[1]} pas annoncé ${O.ANNONCE} ticks avant`);
        }
        if (annonces.length !== quoi.length) faux.push(`${carte} : ${annonces.length} annonces pour ${quoi.length} évènements`);
        const nb = (t) => l.filter((v) => v[2] === t).length;
        if (nb(EV.AIGUILLE) !== P.b.filter((b) => b[3] > 0).length || nb(EV.SENS) !== P.s.length || nb(EV.MINUIT) !== 1) faux.push(`${carte} : évènements du programme manquants`);
        for (let r = 0; r < e.nr; r++) if (P.b.filter((b) => b[0] === r && b[3] * 20 <= e.dur).length < 2) faux.push(`${carte} : anneau ${r} avec moins de deux aiguilles à minuit`);
        // Plus vite à l'approche de minuit qu'au début, et bien plus vite 10 s après.
        const v5 = vit[100], vm = Math.max(...vit.slice(e.dur - 60, e.dur)), v10 = vit[e.dur + 200];
        if (!(vm > v5 * 1.25)) faux.push(`${carte} : ${vm} à minuit contre ${v5} à 5 s (pas d'accélération)`);
        if (!(v10 > vm * 1.5)) faux.push(`${carte} : ${v10} 10 s après minuit contre ${vm} (pas d'emballement)`);
        if (Math.max(...vit) > Math.trunc(TOUR / O.PERIODE_MIN)) faux.push(`${carte} : plus d'un tour en ${O.PERIODE_MIN} ticks`);
        if (Math.max(...vit) > TOUR / 8) faux.push(`${carte} : plus d'un huitième de tour par tick`);
      }
      // Trois cadrans différents en ligne.
      for (let g = 1; g <= 60; g++) {
        const e = new TR.Simulation(sim, g * 31, { mode: 'chacun8', camps: 8, ctl: new Array(8).fill(2) }).etat;
        if (e.mc.length !== 3 || new Set(e.mc).size !== 3) { faux.push(`graine ${g * 31} : cadrans ${e.mc.join(', ')}`); break; }
      }
      if (faux.length) probleme('programme', faux.slice(0, 8).join(' ; '));
      else ok(`programme : aiguilles nouvelles, changements de sens et minuit annoncés ${O.ANNONCE / 20} s avant, l'horloge accélère puis s'emballe après minuit (un tour en ${O.PERIODE_MIN * 50} ms au plus vite), deux aiguilles au moins par anneau à minuit ; en ligne, trois cadrans différents`);
    }

    // 12. Annonces vues dans de vraies parties (robots) : chaque nouveauté a son annonce, au bon tick. Manches
    // de 40 à 60 s entre robots forts, toujours finies avec une seule équipe debout.
    {
      const faux = [], durees = [];
      let manches = 0;
      for (const carte of O.CARTES) {
        for (const g of [1, 2]) {
          const config = TR.configMode(sim, { mode: 'chacun8', niveau: 3, carte }, 0, g);
          config.ctl = config.ctl.map(() => 3);
          const s = new TR.Simulation(sim, g, config), e = s.etat, vus = new Map();
          let ph = 0;
          while (!s.resultat && s.k() < 20000) {
            s.avancer([]);
            for (const v of e.ev) if (!vus.has(v[0])) vus.set(v[0], v);
            if (e.ph === 2 && ph === 1) {
              manches++;
              durees.push(e.k - e.t0);
              let eqs = 0;
              for (let t = 0; t < e.nt; t++) if ([...Array(e.nc).keys()].some((c) => e.eq[c] === t && O.debout(e, c))) eqs++;
              if (eqs !== 1) faux.push(`${O.CARTES[e.ca]} : manche finie avec ${eqs} équipes debout`);
              if (e.k - e.t0 >= O.LIMITE) faux.push(`${O.CARTES[e.ca]} : manche arrêtée par la limite de sécurité`);
            }
            ph = e.ph;
          }
          const l = [...vus.values()];
          for (const v of l) {
            if (v[2] !== EV.AIGUILLE && v[2] !== EV.SENS && v[2] !== EV.MINUIT) continue;
            const sorte = v[2] === EV.AIGUILLE ? 2 : v[2] === EV.SENS ? 3 : 4;
            if (!l.some((a) => a[2] === EV.ANNONCE && a[1] === v[1] - O.ANNONCE && a[3] === sorte && a[4] === v[3])) faux.push(`${carte} : évènement ${v[2]} au tick ${v[1]} sans annonce`);
          }
        }
      }
      const p10 = centile(durees, 0.1) / 20, p50 = centile(durees, 0.5) / 20, p90 = centile(durees, 0.9) / 20;
      if (p50 < 40 || p50 > 62 || p90 > 75) faux.push(`manches de ${p10.toFixed(0)}, ${p50.toFixed(0)}, ${p90.toFixed(0)} s (10e, 50e, 90e centiles ; 40 à 60 s voulues)`);
      if (faux.length) probleme('parties', faux.slice(0, 6).join(' ; '));
      else ok(`parties : ${manches} manches entre robots forts à 8, chaque nouveauté annoncée à temps, une seule équipe debout à la fin ; manches de ${p10.toFixed(0)}, ${p50.toFixed(0)} et ${p90.toFixed(0)} s (10e, 50e, 90e centiles)`);
    }

    // 13. Robots : jamais d'erreur (appelés directement : le moteur avale leurs exceptions), jamais coincés
    // contre le moyeu ou le bord, jamais immobiles longtemps avant minuit.
    {
      const faux = [];
      let pireColle = 0, pireArret = 0;
      for (const [mode, ctl] of [['chacun8', 1], ['chacun8', 3], ['chacun4', 2], ['equipes', 3], ['duel', 2]]) {
        for (const g of [3, 4, 5]) {
          const config = TR.configMode(sim, { mode, niveau: ctl }, 0, g * 97);
          config.ctl = config.ctl.map(() => ctl);
          const s = new TR.Simulation(sim, g * 97, config), e = s.etat;
          const colle = new Array(8).fill(0), arret = new Array(8).fill(0);
          while (!s.resultat && s.k() < 20000) {
            if (e.k % 7 === 0 && e.ph === 1) {
              for (let c = 0; c < e.nc; c++) {
                try { const copie = JSON.parse(JSON.stringify(e)); sim.bot(copie, c, ctl, TR.aleaDe(copie)); } catch (er) { faux.push(`robot ${c} (${mode}) : ${er.message}`); break; }
              }
            }
            s.avancer([]);
            const k = e.k;
            for (let c = 0; c < e.nc; c++) {
              if (e.ph !== 1 || !O.debout(e, c) || O.enCulbute(e, c, k)) { colle[c] = 0; arret[c] = 0; continue; }
              const d = Math.hypot(e.px[c], e.py[c]);
              colle[c] = d < O.MOYEU + O.PR + 30 || d > e.RD - O.PR - 30 ? colle[c] + 1 : 0;
              arret[c] = !e.vx[c] && !e.vy[c] && k - e.t0 < e.dur ? arret[c] + 1 : 0;
              pireColle = Math.max(pireColle, colle[c]); pireArret = Math.max(pireArret, arret[c]);
            }
          }
        }
      }
      if (pireColle > 60) faux.push(`un robot reste ${(pireColle / 20).toFixed(1)} s contre le moyeu ou le bord`);
      if (pireArret > 120) faux.push(`un robot reste immobile ${(pireArret / 20).toFixed(1)} s avant minuit`);
      if (faux.length) probleme('robots', faux.slice(0, 5).join(' ; '));
      else ok(`robots : aucune erreur, jamais plus de ${(pireColle / 20).toFixed(1)} s contre le moyeu ou le bord, jamais plus de ${(pireArret / 20).toFixed(1)} s immobiles avant minuit`);
    }

    // 14. Équité : entre robots de même force, chaque place gagne à son tour.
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

    // 15. Robots : les forts battent les faibles (duels de trois manches).
    for (const [a, b, min] of [[3, 1, 50], [3, 2, 45], [2, 1, 36]]) {
      let g = 0;
      for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
        const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      }
      const nom = ['', 'facile', 'moyen', 'difficile'];
      if (g < min) probleme('forces', `le robot ${nom[a]} ne gagne que ${g} duels sur 60 contre le ${nom[b]}`);
      else ok(`forces : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 60`);
    }

    // 16. Carrière : le robot de la place du joueur court comme un joueur ; chaque niveau est gagné par le robot
    // le plus fort ; difficulté (moins de graines que l'outil d'équilibre, mêmes repères) : niveaux 1 à 5 gagnés
    // par un débutant (force 2) au moins 55 fois sur 100, niveaux 1 à 15 par un joueur moyen (force 3) au moins
    // 45 fois sur 100, niveaux 16 à 20 de 25 à 78 fois sur 100.
    {
      const L1 = O.NIVEAUX[0], e1 = new TR.Simulation(sim, 1, { niv: 1, camps: L1.n, ctl: [1, 1] }).etat;
      if (O.vitesseMax(e1, 0, 999) !== O.VMAX || O.vitesseMax(e1, 1, 999) >= O.VMAX) probleme('carrière', 'le robot à la place du joueur ne court pas comme un joueur');
      const durs = [], taux = (niv, ctl0, N, base) => {
        const L = O.NIVEAUX[niv - 1];
        let g = 0;
        for (let i = 1; i <= N; i++) {
          const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? ctl0 : 1));
          const s = new TR.Simulation(sim, i * base + niv, { niv, camps: L.n, ctl });
          while (!s.resultat && s.k() < 30000) s.avancer([]);
          if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) g++;
        }
        return Math.round(g * 100 / N);
      };
      const fort = [];
      for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
        let gagnes = 0;
        for (let g = 1; g <= 20 && !gagnes; g++) {
          const L = O.NIVEAUX[niv - 1], ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
          const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
          while (!s.resultat && s.k() < 30000) s.avancer([]);
          if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
        }
        if (!gagnes) fort.push(niv);
      }
      if (fort.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${fort.join(', ')}`);
      else ok('carrière : chaque niveau est gagné par le robot le plus fort (20 essais au plus), le robot du joueur court comme un joueur');
      const lignes = [];
      for (let niv = 1; niv <= 20; niv++) {
        const f2 = niv <= 5 ? taux(niv, 1, 40, 6007) : null, f3 = taux(niv, 2, 30, 4111);
        lignes.push(`${niv}:${f2 === null ? '' : f2 + '/'}${f3}`);
        if (f2 !== null && f2 < 55) durs.push(`niveau ${niv} : débutant ${f2} %`);
        if (niv <= 15 && f3 < 45) durs.push(`niveau ${niv} : joueur moyen ${f3} %`);
        if (niv >= 16 && (f3 < 25 || f3 > 78)) durs.push(`niveau ${niv} : joueur moyen ${f3} % (25 à 78 voulus)`);
      }
      if (durs.length) probleme('difficulté', durs.join(' ; '));
      else ok(`difficulté (victoires en %, débutant/moyen) : ${lignes.join(' ')}`);
    }
  }
}
