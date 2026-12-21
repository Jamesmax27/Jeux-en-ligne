// Robots en Kit : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent un atelier où tous les mécaniciens sont de vrais joueurs immobiles, sans fin de
// manche, placent les mécaniciens et les pièces à la main, puis font avancer le temps (avec de vrais ordres).
// Les derniers font jouer des robots : ateliers, chemins, chasse, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;

  // Un atelier en pleine manche, sans fin de manche ; tous les mécaniciens sont de vrais joueurs.
  function atelier(mode, carte = 'allees') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return s;
  }
  function placer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cu[c] = 0; e.cr[c] = 0; e.gk[c] = 0; }
  // Un point d'où le mécanicien c a le bac de la sorte s à portée (et aucun autre plus près).
  function aupresDuBac(e, c, s) {
    const l = O.pointsDe(e, s), kb = O.carte(e).kb;
    for (let j = 0; j < l.length; j += 3) {
      placer(e, c, l[j], l[j + 1]);
      const b = O.bacAPortee(e, c);
      if (b >= 0 && kb[b * 5 + 4] === s && !O.presEtabli(e, c)) return [l[j], l[j + 1]];
    }
    return null;
  }
  // Un point devant l'établi de l'équipe t (le i-ième point d'accès).
  function devantEtabli(e, c, i = 0) {
    const l = O.pointsDe(e, O.SORTES + e.eq[c]);
    const j = (i * 3) % l.length;
    placer(e, c, l[j], l[j + 1]);
    return [l[j], l[j + 1]];
  }
  // Un couloir horizontal libre de « long » unités (pour une charge), loin des bacs et des établis : [x0, y].
  function couloir(e, long, c = 0) {
    for (let y = -e.HS + 1200; y < e.HS - 1200; y += 125) {
      for (let x0 = -e.HS + 1200; x0 + long < e.HS - 1200; x0 += 125) {
        let bon = true;
        for (let x = x0; x <= x0 + long && bon; x += 100) if (!O.libre(e, x, y, O.PR + 120)) bon = false;
        if (!bon) continue;
        placer(e, c, x0, y);
        if (O.bacAPortee(e, c) >= 0 || O.presEtabli(e, c)) continue;
        placer(e, c, x0 + long, y);
        if (O.bacAPortee(e, c) >= 0 || O.presEtabli(e, c)) continue;
        return [x0, y];
      }
    }
    return null;
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;
  // Un geste de c (attend la fin du geste précédent).
  function geste(s, c) { attendre(s, O.GESTE + 1, [o(c, 3)]); }
  // Les sortes de la commande de l'équipe t.
  const commande = (e, t) => e.cc.slice(t * O.TAILLE_MAX, t * O.TAILLE_MAX + e.cn[t]);

  // Prendre au bac, échanger, reposer.
  {
    const s = atelier('duel'), e = s.etat;
    const p = aupresDuBac(e, 0, 4);
    if (!p) probleme('bacs', 'aucun accès au bac 4 sur les allées');
    else {
      geste(s, 0);
      const pris = e.pk[0], ev1 = evenements(e, EV.PREND).pop();
      aupresDuBac(e, 0, 7);
      geste(s, 0);
      const echange = e.pk[0], ev2 = evenements(e, EV.PREND).pop();
      geste(s, 0);
      const repose = e.pk[0], ev3 = evenements(e, EV.REPOSE).pop();
      if (pris !== 4 || !ev1 || ev1[5] !== 0) probleme('bacs', `prise au bac : pièce ${pris}, évènement ${JSON.stringify(ev1)}`);
      else if (echange !== 7 || !ev2 || ev2[5] !== 2) probleme('bacs', `échange au bac : pièce ${echange}, évènement ${JSON.stringify(ev2)}`);
      else if (repose !== -1 || !ev3 || ev3[4] !== 7) probleme('bacs', `pièce reposée : ${repose}, évènement ${JSON.stringify(ev3)}`);
      else ok('bacs : une pièce à la fois, prise au bac, échangée contre celle d\'un autre bac, reposée dans le sien');
    }
  }

  // Lâcher au sol, ramasser, disparition au bout de SOL_DUREE.
  {
    const s = atelier('duel'), e = s.etat, p = couloir(e, 600);
    if (!p) probleme('sol', 'aucun coin libre');
    else {
      placer(e, 0, p[0], p[1]); e.pk[0] = 3; e.dx[0] = 100; e.dy[0] = 0;
      geste(s, 0);
      const lache = evenements(e, EV.LACHE).pop(), i = lache ? lache[5] : -1, auSol = i >= 0 ? e.sk[i] : -1;
      geste(s, 0);
      const ramasse = e.pk[0], ev = evenements(e, EV.PREND).pop(), vide = i >= 0 ? e.sk[i] : 0;
      geste(s, 0);
      const lache2 = evenements(e, EV.LACHE).pop() || [], j = lache2[5], k0 = lache2[1];
      placer(e, 0, p[0] + 600, p[1]);
      let parti = -1;
      for (let n = 0; n < 450 && parti < 0; n++) { s.avancer([]); if (evenements(e, EV.DISPARU).some((v) => v[3] === j)) parti = tick(e) - k0; }
      if (e.pk[0] !== -1 || auSol !== 3 || !lache) probleme('sol', `pièce lâchée : ${JSON.stringify(lache)}, au sol ${auSol}`);
      else if (ramasse !== 3 || vide !== -1 || !ev || ev[5] !== 1) probleme('sol', `pièce ramassée : ${ramasse}, place ${vide}, évènement ${JSON.stringify(ev)}`);
      else if (Math.abs(parti - O.SOL_DUREE) > 2) probleme('sol', `pièce disparue après ${parti} ticks (${O.SOL_DUREE} attendus)`);
      else ok(`sol : une pièce posée ailleurs qu'à l'établi tombe au sol, se ramasse, et disparaît au bout de ${O.SOL_DUREE / 20} s`);
    }
  }

  // Commande : pièces justes posées, pièce déjà posée refusée (elle reste dans les mains), commande complète =
  // autant de points que de pièces, la suivante (même suite pour tous) a une pièce de plus, 6 au plus.
  {
    const s = atelier('chacun4'), e = s.etat, defauts = [];
    const departs = [0, 1, 2, 3].map((t) => commande(e, t).join());
    if (new Set(departs).size !== 1) defauts.push(`premières commandes différentes : ${departs.join(' | ')}`);
    if (e.cn[0] !== O.TAILLE_MIN) defauts.push(`première commande de ${e.cn[0]} pièces`);
    if (!O.montree(e, 0, tick(e))) defauts.push('commande pas montrée au début');
    devantEtabli(e, 0);
    let points = 0;
    for (let n = 0; n < 6 && !defauts.length; n++) {
      const cmd = commande(e, 0), taille = cmd.length, ci = e.ci[0];
      for (let i = 0; i < taille; i++) {
        e.pk[0] = cmd[i];
        geste(s, 0);
        if (i < taille - 1) {
          const pose = evenements(e, EV.POSE).pop();
          if (e.pk[0] !== -1 || e.bn[0] !== i + 1 || !pose || pose[4] !== cmd[i]) { defauts.push(`commande ${n} : pièce ${i} pas posée`); break; }
          if (i === 0 && n === 0) {
            // La même pièce une deuxième fois : refusée, gardée dans les mains.
            e.pk[0] = cmd[0];
            geste(s, 0);
            if (e.pk[0] !== cmd[0] || e.bn[0] !== 1 || !evenements(e, EV.REFUS).length) defauts.push('pièce déjà posée acceptée une deuxième fois');
            e.pk[0] = -1;
          }
        }
      }
      if (defauts.length) break;
      const r = evenements(e, EV.REUSSI).pop();
      points += taille;
      if (!r || r[3] !== 0 || r[4] !== taille || r[5] !== 0) defauts.push(`commande ${n} : évènement ${JSON.stringify(r)}`);
      else if (e.ms[0] !== points) defauts.push(`commande ${n} : ${e.ms[0]} points (${points} attendus)`);
      else if (e.ci[0] !== ci + 1 || e.cn[0] !== Math.min(O.TAILLE_MAX, taille + 1)) defauts.push(`commande ${n} : suivante n° ${e.ci[0]} de ${e.cn[0]} pièces`);
      else if (commande(e, 0).join() !== O.melange(e.gs, e.ci[0]).slice(0, e.cn[0]).join()) defauts.push(`commande ${n} : la suivante n'est pas celle de la suite commune`);
      else if (!O.montree(e, 0, tick(e)) || O.montree(e, 0, e.cv[0] + O.AFFICHE)) defauts.push(`commande ${n} : la suivante n'est pas montrée ${O.AFFICHE / 20} s`);
      else if (commande(e, 1).join() !== departs[0]) defauts.push('la commande d\'une autre équipe a changé');
    }
    if (defauts.length) probleme('commandes', defauts.join(' ; '));
    else ok(`commandes : même suite pour tous, montrée ${O.AFFICHE / 20} s, ${O.TAILLE_MIN} pièces puis une de plus (6 au plus), pièce en double refusée, points = pièces (${points} en 6 commandes)`);
  }

  // Mauvaise pièce : la commande est ratée (établi vidé, aucun point), la suivante arrive, de même taille.
  {
    const s = atelier('duel'), e = s.etat;
    devantEtabli(e, 0);
    const cmd = commande(e, 0);
    e.pk[0] = cmd[0]; geste(s, 0);
    let faux = 0;
    while (cmd.includes(faux)) faux++;
    e.pk[0] = faux; geste(s, 0);
    const r = evenements(e, EV.RATE).pop();
    if (!r || r[3] !== 0 || r[4] !== faux || r[5] !== 0) probleme('mauvaise pièce', `évènement ${JSON.stringify(r)}`);
    else if (e.bn[0] !== 0 || e.cb[0] !== 0 || e.ms[0] !== 0 || e.pk[0] !== -1) probleme('mauvaise pièce', `établi ${e.bn[0]} pièce(s), ${e.ms[0]} points, mains ${e.pk[0]}`);
    else if (e.ci[0] !== 1 || e.cn[0] !== O.TAILLE_MIN || !O.montree(e, 0, tick(e))) probleme('mauvaise pièce', `suivante n° ${e.ci[0]} de ${e.cn[0]} pièces`);
    else ok('mauvaise pièce : commande ratée, établi vidé, aucun point, la suivante est montrée (même taille)');
  }

  // Équipe : un seul établi, une seule commande, les pièces de chacun comptent ensemble.
  {
    const s = atelier('equipes'), e = s.etat, eqs = sim.modes.equipes.equipes;
    const a = 0, b = eqs.indexOf(eqs[0], 1);
    devantEtabli(e, a, 0); devantEtabli(e, b, 2);
    const cmd = commande(e, eqs[0]);
    e.pk[a] = cmd[0]; e.pk[b] = cmd[1];
    attendre(s, O.GESTE + 1, [o(a, 3), o(b, 3)]);
    e.pk[a] = cmd[2]; geste(s, a);
    const r = evenements(e, EV.REUSSI).pop();
    if (!r || r[3] !== eqs[0] || e.ms[eqs[0]] !== cmd.length || e.np[a] !== 2 || e.np[b] !== 1) probleme('équipes', `établi commun : ${JSON.stringify(r)}, points ${e.ms[eqs[0]]}, pièces ${e.np[a]} et ${e.np[b]}`);
    else ok('équipes : un établi et une commande par équipe, les pièces des coéquipiers comptent ensemble');
  }

  // Charge : ruée de CHARGE_DUREE ticks, recharge, jamais une pièce dans les bras.
  {
    const s = atelier('duel'), e = s.etat, p = couloir(e, 3000);
    placer(e, 0, p[0], p[1]); placer(e, 1, -e.HS + 600, -e.HS + 600);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    const v1 = e.vx[0], debut = evenements(e, EV.CHARGE).length;
    attendre(s, O.CHARGE_DUREE + 14);
    const v2 = e.vx[0];
    attendre(s, 2, [o(0, 2)]);
    const tropTot = e.nb[0];
    attendre(s, O.CHARGE_RECHARGE);
    e.pk[0] = 5;
    attendre(s, 2, [o(0, 2)]);
    const avecPiece = e.nb[0];
    e.pk[0] = -1;
    attendre(s, 1, [o(0, 2)]);
    if (debut !== 1 || v1 < 300) probleme('charge', `départ : ${debut} charge, vitesse ${v1}`);
    else if (v2 > O.VMAX + 10) probleme('charge', `la ruée dure trop : vitesse ${v2}`);
    else if (tropTot !== 1) probleme('charge', 'une deuxième charge part avant la recharge');
    else if (avecPiece !== 1) probleme('charge', 'une charge part avec une pièce dans les bras');
    else if (e.nb[0] !== 2) probleme('charge', 'la charge ne revient pas après la recharge');
    else ok(`charge : ruée de ${O.CHARGE_DUREE * 50} ms, recharge de ${O.CHARGE_RECHARGE / 20} s, jamais une pièce dans les bras`);
  }

  // Coup d'épaule sur un porteur : culbute d'une seconde, pièce lâchée qui roule, personne ne la ramasse tout de
  // suite ; relevé, il est étourdi (sa charge revient ETOURDI ticks plus tard).
  {
    const s = atelier('duel'), e = s.etat, p = couloir(e, 1800);
    placer(e, 0, p[0], p[1]); placer(e, 1, p[0] + 1400, p[1]); e.pk[1] = 6;
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let k0 = -1;
    for (let i = 0; i < 12 && k0 < 0; i++) { s.avancer([]); const c = evenements(e, EV.CHOC); if (c.length) k0 = c[0][1]; }
    const choc = evenements(e, EV.CHOC)[0];
    let i = -1;
    for (let j = 0; j < O.NSOL; j++) if (e.sk[j] === 6) i = j;
    if (!choc || choc[3] !== 0 || choc[4] !== 1 || choc[5] !== 7) probleme('coup d\'épaule', `choc ${JSON.stringify(choc)}`);
    else if (e.pk[1] !== -1 || i < 0 || e.svx[i] <= 0) probleme('coup d\'épaule', `pièce : mains ${e.pk[1]}, au sol ${i}`);
    else if (e.cu[1] - k0 !== O.CULBUTE) probleme('coup d\'épaule', `culbute de ${e.cu[1] - k0} ticks`);
    else if (e.sa[i] - k0 !== O.PRISE_ATTENTE) probleme('coup d\'épaule', `pièce ramassable après ${e.sa[i] - k0} ticks`);
    else if (e.cr[1] - k0 !== O.CULBUTE + O.ETOURDI) probleme('coup d\'épaule', `charge revenue ${e.cr[1] - k0} ticks après le choc`);
    else if (e.nf[0] !== 1 || e.nl[1] !== 1 || e.nh[0] !== 1) probleme('coup d\'épaule', `compteurs : ${e.nf[0]} pièce fait tomber, ${e.nl[1]} perdue`);
    else {
      // Un coup d'épaule sans pièce : culbute quand même.
      const s2 = atelier('duel'), e2 = s2.etat, p2 = couloir(e2, 1800);
      placer(e2, 0, p2[0], p2[1]); placer(e2, 1, p2[0] + 1400, p2[1]);
      attendre(s2, 14, [o(0, 1, 100, 0), o(0, 2)]);
      const c2 = evenements(e2, EV.CHOC)[0];
      if (!c2 || c2[5] !== 0 || !O.enCulbute(e2, 1, tick(e2))) probleme('coup d\'épaule', `sans pièce : ${JSON.stringify(c2)}`);
      else ok(`coup d'épaule : culbute de ${O.CULBUTE / 20} s, la pièce portée roule au sol (ramassable après ${O.PRISE_ATTENTE * 50} ms), étourdi ${O.ETOURDI / 20} s`);
    }
  }

  // Coéquipier : une charge le traverse sans effet.
  {
    const s = atelier('equipes'), e = s.etat, eqs = sim.modes.equipes.equipes, b = eqs.indexOf(eqs[0], 1), p = couloir(e, 1800);
    for (let c = 0; c < e.nc; c++) if (c !== 0 && c !== b) placer(e, c, -e.HS + 500 + c * 600, -e.HS + 500);
    placer(e, 0, p[0], p[1]); placer(e, b, p[0] + 1200, p[1]); e.pk[b] = 2;
    attendre(s, 20, [o(0, 1, 100, 0), o(0, 2)]);
    if (evenements(e, EV.CHOC).some((v) => v[4] === b) || e.pk[b] !== 2 || O.enCulbute(e, b, tick(e))) probleme('coéquipier', `chargé par son coéquipier : mains ${e.pk[b]}`);
    else ok('coéquipier : une charge ne le fait jamais tomber ni lâcher sa pièce');
  }

  // Ateliers : sortes et bacs symétriques, départs libres, chaque pièce et l'établi atteignables, à la même
  // distance (champ des robots) pour chaque mécanicien de même rang dans son équipe ; chaque bac a un accès.
  {
    const faux = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      for (const mode of O.MODES) {
        const n = sim.modes[mode].equipes.length;
        const s = new TR.Simulation(sim, 77, { mode, carte: O.CARTES[ca], camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const A = O.carte(e), nom = `${O.CARTES[ca]} (${mode})`;
        O.grille(e);
        const sortes = new Set(), bacs = new Map(), cle = (x, y, a, b) => `${x},${y},${a},${b}`;
        for (let i = 0; i < A.kb.length; i += 5) { sortes.add(A.kb[i + 4]); bacs.set(cle(A.kb[i], A.kb[i + 1], A.kb[i + 2], A.kb[i + 3]), A.kb[i + 4]); }
        if (sortes.size !== O.SORTES) faux.push(`${nom} : ${sortes.size} sortes`);
        for (let i = 0; i < A.kb.length; i += 5) {
          if (!A.ak[i / 5].length) faux.push(`${nom} : bac (${A.kb[i]}, ${A.kb[i + 1]}) sans accès`);
          for (let sy = 0; sy < 8; sy++) {
            const q = O.image(sy, A.kb[i], A.kb[i + 1]), sw = sy === 1 || sy === 2 || sy === 5 || sy === 6;
            if (bacs.get(cle(q[0], q[1], sw ? A.kb[i + 3] : A.kb[i + 2], sw ? A.kb[i + 2] : A.kb[i + 3])) !== A.kb[i + 4]) { faux.push(`${nom} : bac (${A.kb[i]}, ${A.kb[i + 1]}) sans image ${sy}`); break; }
          }
        }
        const parRang = {};
        for (let c = 0; c < e.nc; c++) {
          if (!O.libre(e, e.px[c], e.py[c], O.PR)) faux.push(`${nom} : départ ${c} pas libre`);
          const ligne = [];
          for (let so = 0; so <= O.SORTES; so++) {
            const d = O.valeur(e, c, O.champ(e, so < O.SORTES ? so : O.SORTES + e.eq[c]));
            if (d < 0) faux.push(`${nom} : ${so < O.SORTES ? 'pièce ' + O.PIECES[so] : 'établi'} hors d'atteinte du mécanicien ${c}`);
            ligne.push(d);
          }
          (parRang[e.sd[c]] = parRang[e.sd[c]] || []).push([c, ligne.join(' ')]);
        }
        for (const r in parRang) for (const [c, l] of parRang[r]) if (l !== parRang[r][0][1]) faux.push(`${nom} : distances inégales, ${parRang[r][0][0]} [${parRang[r][0][1]}] et ${c} [${l}]`);
      }
    }
    if (faux.length) probleme('ateliers', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`ateliers : ${O.CARTES.length} ateliers dans les ${O.MODES.length} modes, ${O.SORTES} sortes en bacs symétriques, chaque bac accessible, chaque pièce et l'établi à la même distance pour chaque place`);
  }

  // Chemins des robots : sur chaque atelier, un robot seul (les autres mécaniciens, de vrais joueurs, immobiles
  // devant leur établi) termine trois commandes en moins de 50 s.
  {
    const lents = [];
    let pire = 0;
    for (const [mode, n] of [['duel', 2], ['chacun8', 8], ['equipes', 8]]) {
      for (const carte of O.CARTES) {
        for (const robot of n === 8 ? [0, 3] : [1]) {
          const ctl = new Array(n).fill(0);
          ctl[robot] = 3;
          const s = new TR.Simulation(sim, 31 + robot, { mode, carte, camps: n, ctl }), e = s.etat;
          while (e.ph !== 1) s.avancer([]);
          e.tE = 1e9;
          const t0 = e.t0, t = e.eq[robot];
          while (e.nok[t] < 3 && tick(e) - t0 < 1000) s.avancer([]);
          const d = tick(e) - t0;
          if (d > pire) pire = d;
          if (e.nok[t] < 3) lents.push(`${carte} à ${n} (place ${robot}) : ${e.nok[t]} commande(s) en 50 s`);
        }
      }
    }
    if (lents.length) probleme('chemins', lents.join(' ; '));
    else ok(`chemins : sur chaque atelier, un robot seul termine trois commandes en ${(pire / 20).toFixed(1)} s au plus`);
  }

  // Chasse : un robot fort bouscule un porteur adverse qui passe à sa portée.
  {
    const rates = [];
    for (const carte of O.CARTES) {
      const s = new TR.Simulation(sim, 909, { mode: 'duel', carte, camps: 2, ctl: [0, 3] }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      e.tE = 1e9;
      // Une place libre à 1 200 – 1 800 du robot, en ligne droite.
      let trouve = null;
      for (let d = 0; d < 64 && !trouve; d++) {
        for (const r of [1500, 1300, 1800]) {
          const x = e.px[1] + Math.trunc(TR.cosinus(d) * r / 1024), y = e.py[1] + Math.trunc(TR.sinus(d) * r / 1024);
          let bon = O.libre(e, x, y, O.PR + 150);
          for (let f = 1; f < 10 && bon; f++) bon = O.libre(e, e.px[1] + Math.trunc((x - e.px[1]) * f / 10), e.py[1] + Math.trunc((y - e.py[1]) * f / 10), O.PR);
          if (bon) { trouve = [x, y]; break; }
        }
      }
      if (!trouve) { rates.push(`${carte} : pas de place`); continue; }
      placer(e, 0, trouve[0], trouve[1]); e.pk[0] = 1;
      let touche = false;
      for (let i = 0; i < 80 && !touche; i++) { s.avancer([]); touche = evenements(e, EV.CHOC).some((v) => v[3] === 1 && v[4] === 0); }
      if (!touche) rates.push(carte);
    }
    if (rates.length) probleme('chasse', `porteur à portée jamais bousculé en 4 s : ${rates.join(' ; ')}`);
    else ok(`chasse : sur chaque atelier, un robot fort bouscule un porteur adverse qui passe à sa portée`);
  }

  // Chasse de loin : les mains vides, un robot moyen va charger un porteur adverse à 4 m (sur chaque atelier) ;
  // il ne s'en prend jamais à un coéquipier qui porte une pièce, même tout près. Les dés de la chasse sont forcés
  // (il s'y met à chaque décision) : l'essai vérifie la portée et la règle ; la fréquence se mesure avec sim.mjs chasse.
  const F3 = O.FORCES[O.FORCE_CTL[2]], des = [F3.pu, F3.pa];
  F3.pu = 100; F3.pa = 100;
  try {
    const rates = [], fautes = [];
    // Une place libre à environ r du mécanicien c.
    const placeA = (e, c, r) => {
      for (const rr of [r, r - 400, r + 400]) for (let d = 0; d < 64; d++) {
        const x = e.px[c] + Math.trunc(TR.cosinus(d) * rr / 1024), y = e.py[c] + Math.trunc(TR.sinus(d) * rr / 1024);
        if (Math.abs(x) < e.HS - 900 && Math.abs(y) < e.HS - 900 && O.libre(e, x, y, O.PR + 150)) return [x, y];
      }
      return null;
    };
    for (const carte of O.CARTES) {
      // Adversaire : le joueur (immobile) porte une pièce de la commande à 4 m du robot.
      const s = new TR.Simulation(sim, 515, { mode: 'duel', carte, camps: 2, ctl: [0, 2] }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      e.tE = 1e9;
      const p = placeA(e, 1, 4000);
      if (!p) { rates.push(`${carte} : pas de place`); continue; }
      placer(e, 0, p[0], p[1]); e.pk[0] = commande(e, 0)[0];
      let touche = false;
      for (let i = 0; i < 200 && !touche; i++) { s.avancer([]); touche = evenements(e, EV.CHOC).some((v) => v[3] === 1 && v[4] === 0); }
      if (!touche) rates.push(carte);
      // Coéquipier : en 4 contre 4, le joueur porte une pièce à 2 m d'un robot de son équipe ; les adversaires,
      // immobiles, ne portent rien. Le robot ne charge pas et ne le prend jamais pour cible.
      const s2 = new TR.Simulation(sim, 515, { mode: 'equipes', carte, camps: 8, ctl: [0, 2, 0, 0, 0, 0, 0, 0] }), e2 = s2.etat;
      while (e2.ph !== 1) s2.avancer([]);
      e2.tE = 1e9;
      const p2 = placeA(e2, 1, 2000);
      if (!p2) { fautes.push(`${carte} : pas de place`); continue; }
      placer(e2, 0, p2[0], p2[1]); e2.pk[0] = commande(e2, 0)[0];
      let vise = false;
      for (let i = 0; i < 200; i++) { s2.avancer([]); if (e2.rf[1] === 5 && e2.eq[e2.rc[1]] === e2.eq[1]) vise = true; }
      if (vise || e2.nb[1] > 0 || evenements(e2, EV.CHOC).length) fautes.push(carte);
    }
    if (rates.length) probleme('chasse de loin', `porteur adverse à 4 m jamais bousculé en 10 s : ${rates.join(' ; ')}`);
    else ok('chasse de loin : sur chaque atelier, un robot moyen va bousculer un porteur adverse à 4 m');
    if (fautes.length) probleme('chasse de loin', `un robot charge ou vise un coéquipier : ${fautes.join(' ; ')}`);
    else ok('chasse de loin : jamais contre un coéquipier, même à 2 m avec une pièce');
  } finally { F3.pu = des[0]; F3.pa = des[1]; }

  // Équité : entre robots de même force, sur une manche par partie, chaque place marque autant que les autres.
  for (const [mode, parties] of [['duel', 40], ['chacun4', 32], ['chacun8', 24], ['equipes', 24], ['duos', 24]]) {
    const eqs = sim.modes[mode].equipes, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0), points = new Array(nt).fill(0);
    let nuls = 0;
    for (let g = 1; g <= parties; g++) {
      const s = new TR.Simulation(sim, g * 104729, { mode, carte: O.CARTES[g % O.CARTES.length], camps: eqs.length, ctl: new Array(eqs.length).fill(2) });
      s.etat.nm = 1;
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      const r = s.resultat.gagnant;
      if (r < 0) nuls++; else gains[r]++;
      for (let t = 0; t < nt; t++) points[t] += s.etat.tt[t];
    }
    const juste = (parties - nuls) / nt, moyenne = points.reduce((a, b) => a + b, 0) / nt;
    const ecart = Math.max(...points.map((p) => Math.abs(p - moyenne) / moyenne));
    const texte = `victoires ${gains.join(', ')} sur ${parties} (nuls ${nuls}), points ${points.map((p) => (p / parties).toFixed(1)).join(', ')} par manche`;
    if (Math.max(...gains) > juste * 2.5 || ecart > 0.25) probleme(`équité (${mode})`, texte);
    else ok(`équité (${mode}) : ${texte}`);
  }

  // Robots : les forts battent les faibles (une manche par duel).
  for (const [a, b, min] of [[3, 1, 24], [3, 2, 21], [2, 1, 17]]) {
    let g = 0;
    for (let i = 1; i <= 15; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { mode: 'duel', carte: O.CARTES[i % O.CARTES.length], camps: 2, ctl: sens ? [b, a] : [a, b] });
      s.etat.nm = 1;
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = (x) => `robot de force ${O.FORCE_CTL[x]}`;
    if (g < min) probleme('robots', `le ${nom(a)} ne gagne que ${g} duels sur 30 contre le ${nom(b)}`);
    else ok(`robots : le ${nom(a)} bat le ${nom(b)} ${g} fois sur 30`);
  }

  // Carrière : un robot moyen à la place du joueur (à sa vitesse) gagne parfois chaque niveau, jamais à coup sûr
  // les derniers ; le robot le plus fort gagne chaque niveau.
  {
    const durs = [], faciles = [], imprenables = [], table = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      const partie = (g, f) => {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        return s.resultat && s.resultat.gagnant === s.etat.eq[0];
      };
      let moyen = 0;
      for (let g = 1; g <= 8; g++) if (partie(g, 2)) moyen++;
      table.push(moyen);
      if (moyen < (niv <= 15 ? 2 : 1)) durs.push(`${niv} (${moyen}/8)`);
      if (niv >= 16 && moyen > 7) faciles.push(niv);
      let fort = false;
      for (let g = 1; g <= 10 && !fort; g++) fort = partie(100 + g, 3);
      if (!fort) imprenables.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux trop durs pour un robot moyen : ${durs.join(', ')}`);
    else if (faciles.length) probleme('carrière', `derniers niveaux gagnés à coup sûr par un robot moyen : ${faciles.join(', ')}`);
    else if (imprenables.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort en 10 parties : ${imprenables.join(', ')}`);
    else ok(`carrière : victoires d'un robot moyen sur 8 parties, niveau par niveau : ${table.join(' ')} ; le plus fort gagne chaque niveau`);
  }
}
