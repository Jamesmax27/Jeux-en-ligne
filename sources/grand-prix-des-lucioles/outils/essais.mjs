// Grand Prix des Lucioles : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent une course où tous les bolides sont de vrais joueurs (aucun robot), sans fin de
// manche, posent un bolide devant un obstacle choisi, puis font avancer le temps avec de vrais ordres (la
// flèche tenue). Les derniers font rouler des robots : grilles de départ, robots jamais coincés, équité par
// case de départ et par mode, forces, carrière (chaque niveau gagnable, plancher et plafond de difficulté).
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV, TICK = O.TICK, PI = Math.PI;
  const CA = (nom) => O.CARTES.indexOf(nom);
  const vitesse = (e, c) => Math.round(Math.hypot(e.vx[c], e.vy[c]));
  const deg = (h) => ((h % 4096) + 4096) % 4096;

  // Une course en pleine manche, sans chrono : les bolides sont de vrais joueurs ; seuls ceux de `actifs`
  // restent en piste. masque : obstacles présents (0 : piste nue).
  function course(carte, masque, actifs = [0], graine = 4242) {
    const s = new TR.Simulation(sim, graine, { mode: 'chacun4', carte, camps: 4, ctl: [0, 0, 0, 0] });
    const e = s.etat;
    e.om = masque;
    for (let c = 0; c < 4; c++) if (actifs.indexOf(c) < 0) e.ac[c] = 0;
    while (e.ph !== 1) s.avancer([]);
    e.tE = 1e9;
    return suivi(s);
  }
  function suivi(s) {
    let vu = s.etat.ne;
    const evs = [];
    return {
      s, e: s.etat, evs, get P() { return O.piste(s.etat.ca, s.etat.om); },
      pas(ordres = []) {
        s.avancer(ordres);
        for (const v of s.etat.ev) if (v[0] > vu) evs.push(v);
        vu = s.etat.ne;
      },
      attendre(n, ordres = []) { this.pas(ordres); for (let i = 1; i < n; i++) this.pas(); },
      de(type, a) { return evs.filter((v) => v[2] === type && (a === undefined || v[3] === a)); },
      // Prochain tick calculé, compté depuis « Partez ! ».
      rel() { return s.etat.k + 1 - s.etat.t0; },
      tick() { return s.etat.k + 1; },
    };
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  // Ordre « flèche vers le point (x, y) » pour le bolide c.
  function vers(e, c, x, y) {
    const dx = x - e.px[c], dy = y - e.py[c], l = Math.hypot(dx, dy) || 1;
    return o(c, 1, Math.round(dx * 100 / l), Math.round(dy * 100 / l));
  }
  // Ordre « flèche vers le point de la piste 3 m devant, à l'écart d » (pour suivre une voie dans les virages).
  function suivre(T, c, d) { const q = O.pointPiste(T.P, T.e.ss[c] + 3000, d); return vers(T.e, c, q.x, q.y); }
  // Pose le bolide c en (s, d) sur la piste, dans le sens de la course, à la vitesse v (millièmes par tick).
  function poser(T, c, s, d, v = 0) {
    const e = T.e, P = T.P, q = O.pointPiste(P, s, d), a = q.a, g = q.g;
    e.px[c] = q.x; e.py[c] = q.y; e.hd[c] = a; e.ja[c] = a; e.jt[c] = 0; e.sg[c] = g;
    e.vx[c] = Math.trunc(O.cosF(a) * v / 1024); e.vy[c] = Math.trunc(O.sinF(a) * v / 1024);
    e.to[c] = 0; e.mt[c] = 0; e.ss[c] = s; e.dl[c] = d; e.pr[c] = s;
    e.cu[c] = 0; e.tb[c] = 0; e.fl[c] = 0; e.br[c] = 0; e.mu[c] = 0; e.kc[c] = -100; e.kt[c] = -100;
  }
  // Point (s) d'une ligne droite : même sens de la piste de s − avant à s + apres.
  function droite(P, avant = 6000, apres = 14000, depuis = 0) {
    for (let s = depuis + avant; s < P.L - apres; s += 500) {
      const a = O.pointPiste(P, s, 0).a;
      let bon = true;
      for (let u = s - avant; u <= s + apres && bon; u += 500) if (Math.abs(O.ecartAngle(O.pointPiste(P, u, 0).a, a)) > 4) bon = false;
      if (bon) return s;
    }
    return -1;
  }

  // Direction : le bolide avance seul et tourne vers la flèche tenue, de ROT par tick au plus (un rayon de
  // virage) ; flèche lâchée, il file tout droit.
  {
    // Flèche lâchée : tout droit, sans rien toucher, au milieu d'une ligne droite.
    const T = course('bordure', 0), e = T.e, s0 = droite(T.P);
    poser(T, 0, s0, 0, O.VMAX);
    const h1 = e.hd[0];
    T.attendre(10, [o(0, 1, 0, 0)]);
    const droit = e.hd[0] === h1, v1 = vitesse(e, 0);
    // Flèche vers la droite de la piste, depuis le bord gauche (un quart de tour : rayon de virage).
    poser(T, 0, s0, -2400, O.VMAX);
    const a0 = e.hd[0], dx = -O.sinF(a0), dy = O.cosF(a0);
    T.pas([o(0, 1, Math.round(dx * 100 / 1024), Math.round(dy * 100 / 1024))]);
    const tour1 = Math.abs(O.ecartAngle(a0, e.hd[0]));
    T.attendre(12);
    const cible = deg(a0 + 1024), atteint = Math.abs(O.ecartAngle(e.hd[0], cible)) <= 2;
    const r = Math.round(O.VMAX * 4096 / (2 * PI * O.ROT));
    if (!droit) probleme('direction', 'le bolide tourne, flèche lâchée');
    else if (v1 < O.VMAX - 40) probleme('direction', `vitesse ${v1} (pointe ${O.VMAX})`);
    else if (tour1 !== O.ROT) probleme('direction', `premier pas de virage ${tour1} (attendu ${O.ROT})`);
    else if (!atteint) probleme('direction', `cap ${e.hd[0]} au lieu de ${cible} après 13 ticks`);
    else ok(`direction : il avance seul à ${(O.VMAX * 20 / 1000).toFixed(1)} m/s et tourne vers la flèche tenue (rayon de virage ${(r / 1000).toFixed(1)} m), tout droit flèche lâchée`);
  }

  // Dalle turbo : y rouler lance le bolide plus vite que sa pointe pendant TURBO ticks.
  {
    const T = course('bordure', O.BITS.u), e = T.e, t = T.P.turbos[0], q = { ...O.pointPiste(T.P, t.s, t.d) };
    poser(T, 0, t.s - 6000, t.d, O.VMAX);
    let vmax = 0, kT = 0;
    for (let i = 0; i < 80; i++) {
      T.pas(i < 20 ? [vers(e, 0, q.x, q.y)] : []);
      if (!kT && T.de(EV.TURBO, 0).length) kT = e.k;
      if (kT) vmax = Math.max(vmax, vitesse(e, 0));
      if (kT && e.k > kT + O.TURBO + 30) break;
    }
    const apres = vitesse(e, 0);
    if (!kT) probleme('turbo', 'la dalle ne lance pas le bolide (aucun évènement)');
    else if (vmax < O.VMAX * 1.3) probleme('turbo', `vitesse ${vmax} au plus sur la dalle (pointe ${O.VMAX})`);
    else if (apres > O.VMAX + 10) probleme('turbo', `encore ${apres} longtemps après la dalle`);
    else ok(`dalle turbo : jusqu'à ${(vmax * 20 / 1000).toFixed(1)} m/s (pointe ${(O.VMAX * 20 / 1000).toFixed(1)}) pendant ${(O.TURBO * TICK / 1000).toFixed(1)} s, puis retour à la pointe`);
  }

  // Brindille : rouler dessus freine ; le côté libre laisse passer sans freiner.
  {
    const T = course('bordure', O.BITS.b), e = T.e, b = T.P.brindilles[0];
    const mil = Math.trunc((b.d0 + b.d1) / 2), libre = b.d0 < -O.HL + 1500 ? Math.min(O.HL - 900, b.d1 + 1600) : Math.max(-O.HL + 900, b.d0 - 1600);
    poser(T, 0, b.s - 5000, mil, O.VMAX);
    let vmin = 1e9, vu = false;
    for (let i = 0; i < 40; i++) { T.pas([suivre(T, 0, mil)]); if (e.br[0]) { vu = true; vmin = Math.min(vmin, vitesse(e, 0)); } }
    const freine = T.de(EV.BRINDILLE, 0).length;
    const T2 = course('bordure', O.BITS.b), e2 = T2.e;
    poser(T2, 0, b.s - 5000, libre, O.VMAX);
    let vmin2 = 1e9;
    for (let i = 0; i < 40; i++) { T2.pas([suivre(T2, 0, libre)]); vmin2 = Math.min(vmin2, vitesse(e2, 0)); }
    const cap = Math.trunc(O.VMAX * O.BRINDILLE_PCT / 100);
    if (!vu || !freine) probleme('brindille', 'le bolide passe sur la brindille sans la toucher');
    else if (vmin > cap + 40) probleme('brindille', `vitesse ${vmin} sur la brindille (attendu ${cap} au plus)`);
    else if (T2.de(EV.BRINDILLE, 0).length || vmin2 < O.VMAX - 40) probleme('brindille', `le côté libre freine (${vmin2})`);
    else ok(`brindille : sur la brindille, ${Math.round(vmin * 100 / O.VMAX)} % de la pointe ; par le côté libre, aucun frein`);
  }

  // Caillou : foncer dedans arrête net (vitesse nulle) et compte un choc ; le frôler de côté ne fait rien.
  {
    const T = course('bordure', O.BITS.c), e = T.e, cq = T.P.cailloux[0];
    const sC = cq.s, dC = cq.d;
    poser(T, 0, sC - 6000, dC, O.VMAX);
    let stop = -1, v0 = -1;
    for (let i = 0; i < 40 && stop < 0; i++) { T.pas([vers(e, 0, cq.x, cq.y)]); if (T.de(EV.CAILLOU, 0).length) { stop = e.k; v0 = vitesse(e, 0); } }
    if (stop < 0) probleme('caillou', 'le bolide traverse le caillou');
    else if (v0 !== 0) probleme('caillou', `vitesse ${v0} après le choc (attendu 0)`);
    else if (e.nch[0] !== 1 || e.no[0] !== 1) probleme('caillou', `chocs comptés : ${e.nch[0]}`);
    else {
      T.attendre(30);
      if (vitesse(e, 0) < O.VMAX / 2) probleme('caillou', 'le bolide ne repart pas après le choc');
      else ok(`caillou : foncer dedans arrête net (vitesse 0, un choc compté), puis le bolide repart`);
    }
  }

  // Flaque : on y glisse (on tourne moins vite : FLAQUE_ROT par tick au lieu de ROT, on dérape).
  {
    const T = course('bordure', O.BITS.f), e = T.e, f = T.P.flaques[0];
    poser(T, 0, f.s - 4000, f.d, O.VMAX);
    let dedans = -1;
    for (let i = 0; i < 30 && dedans < 0; i++) { T.pas(); if (e.fl[0]) dedans = e.k; }
    const a0 = e.hd[0];
    T.pas([o(0, 1, Math.round(-O.sinF(a0) * 100 / 1024), Math.round(O.cosF(a0) * 100 / 1024))]);
    const tour = Math.abs(O.ecartAngle(a0, e.hd[0]));
    if (dedans < 0 || !T.de(EV.GLISSE, 0).length) probleme('flaque', 'le bolide n\'entre pas dans la flaque');
    else if (tour !== O.FLAQUE_ROT || O.FLAQUE_ROT >= O.ROT) probleme('flaque', `virage de ${tour} par tick dans la flaque (dehors : ${O.ROT})`);
    else ok(`flaque : on y tourne moins bien (${O.FLAQUE_ROT} au lieu de ${O.ROT} par tick) et l'on dérape`);
  }

  // Goutte de rosée : elle tombe à son rythme (période fixe), annoncée AVERT ticks avant (l'ombre grossit) ;
  // dessous au moment de la chute, le bolide fait la culbute (arrêté, un choc), puis repart ; à côté, rien.
  {
    const T = course('bordure', O.BITS.g, [0, 1]), e = T.e, P = T.P, g = P.gouttes[0];
    // Bolide 0 sous la goutte, bolide 1 à côté (hors d'atteinte) : posés et retenus jusqu'à la chute.
        const garder = () => {
      e.px[0] = g.x; e.py[0] = g.y; e.vx[0] = 0; e.vy[0] = 0;
      const q = O.pointPiste(P, g.s - (O.GOUTTE_R + O.RV + 900), g.d);
      e.px[1] = q.x; e.py[1] = q.y; e.vx[1] = 0; e.vy[1] = 0;
    };
    let annonce = -1;
    for (let i = 0; i < 400; i++) {
      const rel = T.rel();
      if (rel >= 20 && O.phaseGoutte(g, rel) === 0) break;
      if (annonce < 0 && O.goutteAnnoncee(g, rel)) annonce = O.avantGoutte(g, rel);
      garder(); T.pas();
    }
    garder();
    const kChute = T.tick(); T.pas();
    const touche = T.de(EV.GOUTTE, 0), voisin = T.de(EV.GOUTTE, 1), plouf = T.de(EV.PLOUF, 0);
    const arrete = vitesse(e, 0) === 0, cu = e.cu[0];
    // Prochaine chute : une période plus tard.
    for (let i = 0; i < g.per + 5; i++) T.pas();
    const plouf2 = T.de(EV.PLOUF, 0);
    const per = plouf2.length >= 2 ? plouf2[1][1] - plouf2[0][1] : -1;
    if (annonce !== O.AVERT) probleme('goutte', `chute annoncée ${annonce} ticks avant (attendu ${O.AVERT})`);
    else if (touche.length !== 1 || !arrete || cu !== kChute + O.CULBUTE) probleme('goutte', `bolide dessous : ${touche.length} culbute, vitesse ${vitesse(e, 0)}, fin ${cu}`);
    else if (voisin.length) probleme('goutte', 'le bolide à côté de la goutte fait aussi la culbute');
    else if (!plouf.length || per !== g.per) probleme('goutte', `rythme : chutes à ${per} ticks d'écart (période ${g.per})`);
    else if (!T.de(EV.DEBOUT, 0).length || vitesse(e, 0) < O.VMAX / 2) probleme('goutte', 'le bolide ne repart pas après la culbute');
    else ok(`goutte : chute toutes les ${(g.per * TICK / 1000).toFixed(1)} s, annoncée ${(O.AVERT * TICK / 1000).toFixed(1)} s avant ; dessous, culbute de ${(O.CULBUTE * TICK / 1000).toFixed(1)} s (un choc), à côté rien`);
  }

  // Tamponnage : un bolide qui en heurte un autre le pousse (sans arme ni culbute).
  {
    const T = course('bordure', 0, [0, 1]), e = T.e, s0 = droite(T.P);
    poser(T, 1, s0, 200, 0);
    poser(T, 0, s0, -1500, 0);
    const a = e.hd[0], dx = -O.sinF(a), dy = O.cosF(a);
    // Le bolide 0 se jette sur sa droite, droit sur le bolide 1 (arrêté).
    e.hd[0] = O.angleDe(dx, dy); e.ja[0] = e.hd[0];
    e.vx[0] = Math.trunc(O.cosF(e.hd[0]) * O.VMAX / 1024); e.vy[0] = Math.trunc(O.sinF(e.hd[0]) * O.VMAX / 1024);
    const d1 = e.dl[1];
    T.pas([o(0, 1, Math.round(dx * 100 / 1024), Math.round(dy * 100 / 1024))]);
    for (let i = 0; i < 12 && !T.de(EV.TAMPON).length; i++) T.pas();
    T.attendre(6);
    const tp = T.de(EV.TAMPON);
    if (!tp.length) probleme('tamponnage', 'aucun tamponnage');
    else if (e.dl[1] <= d1 + 300) probleme('tamponnage', `le bolide heurté n'est pas poussé (${d1} → ${e.dl[1]})`);
    else if (e.cu[0] || e.cu[1]) probleme('tamponnage', 'un tamponnage fait culbuter');
    else ok(`tamponnage : le bolide heurté est poussé de ${((e.dl[1] - d1) / 1000).toFixed(1)} m vers le bord, sans culbute`);
  }

  // Course : deux tours, la manche finit APRES_PREMIER ticks après la première arrivée (ou dès que tous sont
  // arrivés) ; places dans l'ordre d'arrivée.
  {
    const defauts = [];
    let duree = [];
    for (const [mode, n] of [['chacun8', 8], ['chacun4', 4], ['duel', 2]]) {
      const s = new TR.Simulation(sim, 31337 + n, { mode, camps: n, ctl: new Array(n).fill(2) }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      const t0 = e.t0;
      let finM = -1;
      while (s.k() < 8000) { s.avancer([]); if (e.ph === 2) { finM = e.k; break; } }
      const ar = e.ar.slice(0, n).filter((x) => x).sort((a, b) => a - b);
      if (finM < 0) { defauts.push(`${mode} : la manche ne finit pas`); continue; }
      if (!ar.length) { defauts.push(`${mode} : personne n'arrive`); continue; }
      const tous = ar.length === n;
      if (finM > ar[0] + O.APRES_PREMIER) defauts.push(`${mode} : fin ${finM - ar[0]} ticks après le premier`);
      if (!tous && finM !== ar[0] + O.APRES_PREMIER) defauts.push(`${mode} : fin ${finM - ar[0]} ticks après le premier (attendu ${O.APRES_PREMIER})`);
      for (let c = 0; c < n; c++) if (e.ar[c] && e.to[c] < O.TOURS) defauts.push(`${mode} : ${c} arrivé après ${e.to[c]} tours`);
      for (let c = 0; c < n; c++) for (let b = 0; b < n; b++) if (e.ar[c] && e.ar[b] && e.ar[c] < e.ar[b] && e.pl[c] > e.pl[b]) defauts.push(`${mode} : places dans le désordre`);
      duree.push((finM - t0) * TICK / 1000);
    }
    if (defauts.length) probleme('course', defauts.slice(0, 3).join(' ; '));
    else ok(`course : ${O.TOURS} tours, la manche finit ${O.APRES_PREMIER * TICK / 1000} s après la première arrivée (ou quand tous sont arrivés) ; manches de ${duree.map((d) => d.toFixed(0)).join(', ')} s (8, 4, 2 bolides moyens)`);
  }

  // Équipes : les places des coéquipiers s'additionnent ; la plus petite somme gagne la manche.
  {
    const defauts = [];
    for (const mode of ['equipes', 'duos']) {
      const n = 8, s = new TR.Simulation(sim, 2718 + mode.length, { mode, camps: n, ctl: new Array(n).fill(2) }), e = s.etat;
      while (e.ph !== 2 && s.k() < 8000) s.avancer([]);
      const somme = new Array(e.nt).fill(0);
      for (let c = 0; c < n; c++) somme[e.eq[c]] += e.pl[c];
      for (let t = 0; t < e.nt; t++) {
        if (somme[t] !== e.rb[t]) defauts.push(`${mode} : somme de l'équipe ${t} ${e.rb[t]} (places : ${somme[t]})`);
        let mieux = 0;
        for (let u = 0; u < e.nt; u++) if (somme[u] > somme[t]) mieux++;
        if (e.rp[t] !== mieux * O.RANG_POINTS) defauts.push(`${mode} : trophées de l'équipe ${t} ${e.rp[t]} (attendu ${mieux * O.RANG_POINTS})`);
      }
      const best = somme.indexOf(Math.min(...somme));
      if (e.rp[best] !== Math.max(...e.rp.slice(0, e.nt))) defauts.push(`${mode} : la plus petite somme n'a pas le plus de trophées`);
    }
    if (defauts.length) probleme('équipes', defauts.slice(0, 3).join(' ; '));
    else ok(`équipes : les places des coéquipiers s'additionnent, la plus petite somme gagne (${O.RANG_POINTS} trophées par équipe battue)`);
  }

  // Aucune aide aux derniers : la vitesse de pointe d'un bolide ne dépend que de sa force, jamais de sa place.
  {
    const s = new TR.Simulation(sim, 99, { mode: 'chacun8', camps: 8, ctl: [1, 2, 3, 1, 2, 3, 1, 2] }), e = s.etat;
    while (e.ph !== 1) s.avancer([]);
    for (let i = 0; i < 400; i++) s.avancer([]);
    const avant = Array.from({ length: 8 }, (_, c) => O.allure(e, c));
    const pr = e.pr.slice();
    for (let c = 0; c < 8; c++) e.pr[c] = pr[7 - c];
    const apres = Array.from({ length: 8 }, (_, c) => O.allure(e, c));
    for (let c = 0; c < 8; c++) e.pr[c] = pr[c];
    const parForce = {};
    for (let c = 0; c < 8; c++) { const f = e.ctl[c]; (parForce[f] = parForce[f] || new Set()).add(avant[c]); }
    if (avant.join() !== apres.join() || Object.values(parForce).some((x) => x.size !== 1)) probleme('aide aux derniers', `allures ${avant.join(', ')} → ${apres.join(', ')}`);
    else ok(`aucune aide aux derniers : la pointe ne dépend que de la force (${[1, 2, 3].map((f) => [...parForce[f]][0] + ' %').join(', ')}), jamais de la place ; ni raccourci ni bonus`);
  }

  // Grilles de départ : sur les 8 circuits, de 2 à 8 bolides, chaque case est dans la piste, loin des
  // obstacles et des autres cases ; au bout de 5 s, tous les robots ont quitté la grille.
  {
    const defauts = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const P = O.piste(ca, O.TOUT);
      for (const n of [2, 3, 4, 5, 6, 7, 8]) {
        const pts = [];
        for (let i = 0; i < n; i++) {
          const g = O.grille(P, i, n), q = O.pointPiste(P, g[0], g[1]);
          if (Math.abs(g[1]) > O.HL - O.RV - 50) defauts.push(`${O.CARTES[ca]} à ${n} : case ${i} au bord`);
          for (const c of P.cailloux) if (Math.hypot(q.x - c.x, q.y - c.y) < c.r + O.RV + 1500) defauts.push(`${O.CARTES[ca]} : case ${i} près d'un caillou`);
          for (const p of pts) if (Math.hypot(q.x - p[0], q.y - p[1]) < 2 * O.RV + 250) defauts.push(`${O.CARTES[ca]} à ${n} : cases collées`);
          pts.push([q.x, q.y]);
        }
      }
      const s = new TR.Simulation(sim, 600 + ca, { mode: 'chacun8', carte: O.CARTES[ca], camps: 8, ctl: new Array(8).fill(1) }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      const pr0 = e.pr.slice();
      for (let i = 0; i < 100; i++) s.avancer([]);
      for (let c = 0; c < 8; c++) if (e.pr[c] - pr0[c] < 15000) defauts.push(`${O.CARTES[ca]} : bolide ${c} encore près de la grille (${((e.pr[c] - pr0[c]) / 1000).toFixed(1)} m en 5 s)`);
    }
    if (defauts.length) probleme('grilles', [...new Set(defauts)].slice(0, 4).join(' ; '));
    else ok(`grilles : 8 circuits, de 2 à 8 bolides, cases dans la piste et libres (quinconce à plus de 4) ; tout le monde part`);
  }

  // Cases tournantes : en ligne, à chaque manche, chacun change de case de départ (les cases restent toutes
  // prises, une par bolide) ; la partie a 3 manches sur 3 circuits différents.
  {
    const defauts = [], vus = [];
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8], ['equipes', 8]]) {
      const s = new TR.Simulation(sim, 4711 + n, { mode, camps: n, ctl: new Array(n).fill(3) }), e = s.etat;
      const cases = [], cartes = [];
      let man = -1;
      while (!s.resultat && s.k() < 30000) {
        if (e.man !== man && e.ph === 0) {
          man = e.man; cartes.push(e.ca);
          cases.push(Array.from({ length: n }, (_, c) => O.caseDepart(e, c)));
        }
        s.avancer([]);
      }
      if (cases.length !== 3) { defauts.push(`${mode} : ${cases.length} manches`); continue; }
      if (new Set(cartes).size !== 3) defauts.push(`${mode} : circuits ${cartes.join(', ')}`);
      for (const l of cases) if (new Set(l).size !== n) defauts.push(`${mode} : cases ${l.join(', ')}`);
      for (let m = 1; m < 3; m++) for (let c = 0; c < n; c++) if (cases[m][c] === cases[m - 1][c]) defauts.push(`${mode} : le bolide ${c} garde sa case à la manche ${m + 1}`);
      vus.push(`${mode} ${cases.map((l) => l[0]).join('→')}`);
    }
    if (defauts.length) probleme('cases tournantes', defauts.slice(0, 3).join(' ; '));
    else ok(`cases tournantes : 3 manches sur 3 circuits, chacun change de case à chaque manche (case du bolide 0 : ${vus.join(', ')})`);
  }

  // Robots jamais coincés : sur chaque circuit, à huit, à chaque force, tous les robots finissent (la fin de
  // manche est repoussée tant qu'il en reste) ; durée de la course.
  {
    const defauts = [], premiers = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      for (const ctl of [1, 2, 3]) {
        const s = new TR.Simulation(sim, 900 + ca * 7 + ctl, { mode: 'chacun8', carte: O.CARTES[ca], camps: 8, ctl: new Array(8).fill(ctl) }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        const t0 = e.t0;
        while (e.ph === 1 && e.k - t0 < 3000) {
          s.avancer([]);
          let reste = 0;
          for (let c = 0; c < 8; c++) if (!e.ar[c]) reste++;
          if (reste && e.ph === 1) e.tE = 1e9;
        }
        const bloques = [];
        for (let c = 0; c < 8; c++) if (!e.ar[c]) bloques.push(`${c} (tour ${e.to[c]}, s = ${(e.ss[c] / 1000).toFixed(0)} m)`);
        if (bloques.length) defauts.push(`${O.CARTES[ca]}, niveau ${ctl} : ${bloques.join(', ')}`);
        else if (ctl === 2) premiers.push(Math.min(...e.ar.slice(0, 8)) - t0);
      }
    }
    const s = (l) => `${(Math.min(...l) * TICK / 1000).toFixed(0)} à ${(Math.max(...l) * TICK / 1000).toFixed(0)} s`;
    if (defauts.length) probleme('robots coincés', defauts.slice(0, 3).join(' ; '));
    else if (Math.min(...premiers) < 28 * 20 || Math.max(...premiers) > 50 * 20) probleme('durée', `premier arrivé (robots moyens, deux tours) : ${s(premiers)}`);
    else ok(`robots : jamais coincés (8 circuits × 3 forces, tous arrivent) ; deux tours en ${s(premiers)} pour le premier robot moyen`);
  }

  // Robots : jamais d'exception, ordres toujours valides.
  {
    const defauts = [];
    for (const [mode, n] of [['chacun8', 8], ['duos', 8], ['duel', 2]]) {
      const s = new TR.Simulation(sim, 77, { mode, camps: n, ctl: new Array(n).fill(3) }), e = s.etat;
      while (!s.resultat && s.k() < 12000 && defauts.length < 3) {
        s.avancer([]);
        if (e.k % 7) continue;
        for (let c = 0; c < n; c++) {
          const copie = structuredClone(e);
          try {
            const l = sim.bot(copie, c, 3, TR.aleaDe(copie)) || [];
            if (l.length > 4) defauts.push(`${mode} : ${l.length} ordres`);
            for (const x of l) if (!sim.valide(copie, c, x)) defauts.push(`${mode} : ordre refusé ${JSON.stringify(x)}`);
          } catch (err) { defauts.push(`${mode} : ${err.message}`); }
        }
      }
    }
    if (defauts.length) probleme('robots', defauts.slice(0, 3).join(' ; '));
    else ok('robots : aucune exception, ordres toujours valides');
  }

  // Équité par case de départ : un robot très fort seul en piste met presque le même temps (deux tours)
  // depuis chacune des huit cases, sur chaque circuit.
  {
    const defauts = [];
    let pire = 0;
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const tps = [];
      for (let i = 0; i < 8; i++) {
        let tot = 0;
        for (let g = 1; g <= 2; g++) {
          const s = new TR.Simulation(sim, g, { mode: 'chacun8', carte: O.CARTES[ca], camps: 8, ctl: new Array(8).fill(3) }), e = s.etat;
          for (let c = 0; c < 8; c++) if (O.caseDepart(e, c) !== i) e.ac[c] = 0;
          while (e.ph !== 2 && s.k() < 4000) s.avancer([]);
          let t = 9999;
          for (let c = 0; c < 8; c++) if (e.ac[c]) t = e.ar[c] ? e.ar[c] - e.t0 : 9999;
          tot += t;
        }
        tps.push(tot / 2);
      }
      const ecart = Math.max(...tps) / Math.min(...tps) - 1;
      pire = Math.max(pire, ecart);
      if (ecart > 0.05) defauts.push(`${O.CARTES[ca]} : ${tps.map((v) => (v * TICK / 1000).toFixed(1)).join(', ')} s`);
    }
    if (defauts.length) probleme('cases de départ', defauts.join(' ; '));
    else ok(`cases de départ : seul en piste, un robot fort met le même temps depuis chacune des 8 cases à ${(pire * 100).toFixed(1)} % près, sur les 8 circuits`);
  }

  // Équité par mode : entre robots de même force, chaque équipe gagne à son tour (les cases tournent).
  for (const [mode, parties] of [['duel', 24], ['chacun4', 24], ['chacun8', 40], ['equipes', 24], ['duos', 24]]) {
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
    if (max > Math.max(juste * 2.4, juste + 4)) probleme(`équité (${mode})`, `victoires ${liste.join(', ')} sur ${parties}`);
    else ok(`équité (${mode}) : victoires ${liste.join(', ')} sur ${parties} (nulles ${nuls})`);
  }

  // Forces : le fort bat le moyen et le faible, le moyen bat le faible.
  for (const [a, b, min] of [[3, 1, 18], [3, 2, 15], [2, 1, 13]]) {
    let g = 0;
    for (let i = 1; i <= 10; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { mode: 'duel', camps: 2, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'faible', 'moyen', 'fort'];
    if (g < min) probleme('forces', `le robot ${nom[a]} ne gagne que ${g} duels sur 20 contre le ${nom[b]}`);
    else ok(`forces : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 20`);
  }

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort, à la vitesse d'un
  // joueur), puis plancher et plafond de difficulté sur 24 graines fixes (robot de force 2 et 3 à sa place).
  {
    const durs = [], essais = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      let g = 0, gagne = false;
      while (g < 20 && !gagne) {
        g++;
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        gagne = !!s.resultat && s.resultat.gagnant === s.etat.eq[0];
      }
      essais.push(g);
      if (!gagne) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok(`carrière : chaque niveau est gagné par le robot le plus fort (essais : ${essais.join(' ')})`);
  }
  {
    const N = 24, defauts = [], taux = [];
    const gagne = (niv, ctl0) => {
      const L = O.NIVEAUX[niv - 1];
      let v = 0;
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? ctl0 : 1));
        const s = new TR.Simulation(sim, g * 104729 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) v++;
      }
      return Math.round(v * 100 / N);
    };
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const f3 = gagne(niv, 2), f2 = niv <= 5 ? gagne(niv, 1) : -1;
      taux.push(f2 >= 0 ? `${f2}/${f3}` : `${f3}`);
      if (niv <= 5 && f2 < 45) defauts.push(`niveau ${niv} : force 2 gagne ${f2} %`);
      if (niv <= 15 && f3 < 38) defauts.push(`niveau ${niv} : force 3 gagne ${f3} %`);
      if (niv >= 16 && (f3 < 20 || f3 > 85)) defauts.push(`niveau ${niv} : force 3 gagne ${f3} %`);
    }
    if (defauts.length) probleme('difficulté', defauts.join(' ; '));
    else ok(`difficulté (${N} graines, % de victoires du joueur ; force 2/3 jusqu'au niveau 5, puis force 3) : ${taux.join(' ')}`);
  }
}
