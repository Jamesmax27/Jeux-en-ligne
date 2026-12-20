// Pare-Chocs et Confettis : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent une piste en pleine manche où toutes les autos sont de vrais joueurs, sans vague
// de bonus ni fin de manche ; les autos inutiles sont retirées, les autres placées à la main (une auto « tenue »
// est remise à sa place à chaque tick : elle sert de cible immobile) ; puis le temps avance avec de vrais ordres
// (flèches, tir). Les derniers font jouer des robots : pistes, chemins, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  const tick = (e) => e.k + 1;
  const evts = (e, type, depuis = 0) => e.ev.filter((v) => v[2] === type && v[1] >= depuis);

  // Une piste en pleine manche, sans vague ni chrono ; seules les autos de « garder » restent en jeu.
  function piste(mode, garder, carte = 'piste') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tE = 1e9; e.vt = 1e9;
    for (let b = 0; b < 8; b++) e.bk[b] = 0;
    for (let c = 0; c < e.nc; c++) if (!garder.includes(c)) e.ac[c] = 0;
    return s;
  }
  // Place l'auto c en (x, y), cap h, à l'arrêt, sans flèche.
  function poser(e, c, x, y, h = 0) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.hd[c] = h; e.cg[c] = -1; e.jx[c] = 0; e.jy[c] = 0; }
  // Un tick ; les autos tenues ([c, x, y, h]) sont remises à leur place juste avant.
  function pas1(s, ordres = [], tenues = []) {
    for (const [c, x, y, h] of tenues) poser(s.etat, c, x, y, h);
    s.avancer(ordres);
  }
  function attendre(s, n, tenues = [], ordres = []) { pas1(s, ordres, tenues); for (let i = 1; i < n; i++) pas1(s, [], tenues); }
  function vider(e) { for (const t of ['qi', 'qx', 'qy', 'qvx', 'qvy', 'qo', 'q0']) e[t].length = 0; }
  function charger(e, c, n = O.TIRS) { e.mu[c] = n; e.rt[c] = 0; }
  function remettre(e, c) { e.ko[c] = 0; e.pr[c] = 0; e.bc[c] = 0; }
  function poserBonus(e, s, sorte) { e.bk[s] = sorte; e.ba[s] = tick(e); e.bv[s] = tick(e) + O.VIE_BONUS; }
  // Laisse voler les boules jusqu'à ce qu'il n'y en ait plus (30 ticks au plus).
  function finirVol(s, tenues) { for (let i = 0; i < 40 && s.etat.qi.length; i++) pas1(s, [], tenues); }

  // --- Conduite : l'auto avance toute seule, tourne vers la flèche avec un rayon de braquage --------------
  {
    const s = piste('duel', [0]), e = s.etat;
    poser(e, 0, -5000, 0, 0);
    attendre(s, 30);
    const avance = e.px[0] + 5000, droit = e.py[0], vitesse = e.vx[0];
    const h0 = e.hd[0], y0 = e.py[0];
    s.avancer([o(0, 1, -100, 0)]);
    let n = 1, lent = 1e9;
    while (e.hd[0] !== 512 && n < 40) { s.avancer([]); n++; lent = Math.min(lent, Math.hypot(e.vx[0], e.vy[0])); }
    const ecart = e.py[0] - y0;
    s.avancer([o(0, 1, 0, 0)]);
    attendre(s, 10);
    const garde = e.hd[0], roule = Math.hypot(e.vx[0], e.vy[0]);
    if (avance < 3000 || droit !== 0 || vitesse < O.VMAX - 12) probleme('conduite', `sans flèche : ${avance} unités en 1,5 s, écart ${droit}, vitesse ${vitesse}`);
    else if (h0 !== 0 || n > 20) probleme('conduite', `demi-tour en ${n} ticks`);
    else if (lent < 80) probleme('conduite', `l'auto s'arrête presque dans le virage (vitesse ${Math.round(lent)})`);
    else if (ecart < 800 || ecart > 3000) probleme('conduite', `rayon de braquage hors de mesure (écart de ${ecart} unités sur un demi-tour)`);
    else if (garde !== 512 || roule < O.VMAX - 12) probleme('conduite', 'flèche lâchée : l\'auto ne garde pas son cap ou s\'arrête');
    else ok(`conduite : l'auto avance seule (${(O.VMAX / 50).toFixed(1)} m/s), demi-tour en ${(n / 20).toFixed(2)} s sur ${(ecart / 1000).toFixed(1)} m (rayon de braquage ${(ecart / 2000).toFixed(2)} m), flèche lâchée : tout droit`);
  }

  // --- Sans bonus de tir, pas de tir ; un canon à confettis donne TIRS tirs, RECHARGE ticks entre deux -------
  {
    const s = piste('duel', [0, 1]), e = s.etat, t1 = [1, 3000, 5200, 0];
    poser(e, 0, 0, 3225, 0);
    attendre(s, 1, [t1], [o(0, 2)]);
    const sansCanon = evts(e, EV.TIR).length + e.qi.length;
    vider(e);
    // Un canon posé sous l'auto 0 (place 0 des bonus).
    poser(e, 0, e.bp[0], e.bp[1], 0);
    poserBonus(e, 0, O.BONUS_CANON);
    const k0 = tick(e);
    attendre(s, 1, [t1]);
    const prise = evts(e, EV.PRIS, k0).find((v) => v[3] === 0);
    const apres = e.mu[0];
    const tirs = [];
    for (let i = 0; i < 4 * O.RECHARGE + 6; i++) {
      const k = tick(e);
      pas1(s, [o(0, 2)], [t1]);
      if (evts(e, EV.TIR, k).length) tirs.push(k);
    }
    const ecarts = tirs.slice(1).map((k, i) => k - tirs[i]);
    if (sansCanon) probleme('canon', 'une auto sans canon tire');
    else if (!prise || prise[4] !== O.BONUS_CANON || apres !== O.TIRS || e.bk[0]) probleme('canon', `canon pris : ${JSON.stringify(prise)}, tirs ${apres}`);
    else if (tirs.length !== O.TIRS || ecarts.some((d) => d !== O.RECHARGE) || e.mu[0] !== 0) probleme('canon', `${tirs.length} tirs (écarts ${ecarts.join(', ')}), il en reste ${e.mu[0]}`);
    else ok(`canon : sans bonus, aucun tir ; un canon donne ${O.TIRS} tirs, ${O.RECHARGE * 50} ms entre deux, puis plus rien`);
  }

  // --- Le tir part tout droit devant l'auto ; tolérance de visée mesurée (aide à la visée étroite) -------------
  {
    const s = piste('duel', [0, 1]), e = s.etat;
    // Personne dans l'axe : la boule part exactement dans le sens du cap, pour quelques caps.
    const fautes = [];
    for (const h of [0, 100, 256, 600, 900]) {
      vider(e); poser(e, 0, 0, 0, h); charger(e, 0);
      attendre(s, 1, [[1, 6500, 6500, 0]], [o(0, 2)]);
      const V = O.vecteur(h), vx = e.qvx[0], vy = e.qvy[0];
      if (e.qi.length !== 1 || vx !== Math.trunc(V.x * O.QV / 1024) || vy !== Math.trunc(V.y * O.QV / 1024)) fautes.push(`cap ${h} : boule (${vx}, ${vy})`);
    }
    // Tolérance : cible immobile à D devant, décalée de L sur le côté ; plus grand décalage encore touché.
    const tolerance = {};
    const touche = (D, L) => {
      vider(e); remettre(e, 1); poser(e, 0, -5000, 0, 0); charger(e, 0);
      const avant = e.nh[1], ten = [[0, -5000, 0, 0], [1, -5000 + D, L, 512]];
      attendre(s, 1, ten, [o(0, 2)]);
      finirVol(s, ten);
      return e.nh[1] > avant;
    };
    for (const D of [3000, 6000, 9000]) {
      let max = -1;
      for (let L = 0; L <= 3000; L += 50) { if (touche(D, L)) max = L; else if (max >= 0 && L > max + 300) break; }
      tolerance[D] = max;
    }
    const a6 = Math.round(Math.atan2(tolerance[6000], 6000) * 180 / Math.PI);
    if (fautes.length) probleme('tir droit', fautes.join(' ; '));
    else if (tolerance[3000] < 600 || tolerance[6000] < 800 || tolerance[6000] > 1800 || tolerance[9000] < 600 || tolerance[9000] > 1600) probleme('visée', `décalage touché au plus : ${JSON.stringify(tolerance)}`);
    else ok(`tir : tout droit dans le sens du cap ; visée : une cible immobile est touchée jusqu'à ${(tolerance[3000] / 1000).toFixed(2)} m de côté à 3 m, ${(tolerance[6000] / 1000).toFixed(2)} m à 6 m (${a6}°), ${(tolerance[9000] / 1000).toFixed(2)} m à 9 m`);
  }

  // --- Touchée : tourbillon de TOURNIS ticks (intouchable, sans tir ni bonus), puis protection ; 1 point ------
  {
    const s = piste('duel', [0, 1]), e = s.etat;
    const t0 = [0, -4000, 0, 0];
    poser(e, 1, 1000, 0, 512); charger(e, 1, 2);
    charger(e, 0);
    let kT = -1;
    for (let i = 0; i < 30 && kT < 0; i++) {
      const k = tick(e);
      pas1(s, i === 0 ? [o(0, 2)] : [], [t0, [1, 1000, 0, 512]]);
      const t = evts(e, EV.TOUCHE, k)[0];
      if (t) kT = t[1];
    }
    const t = evts(e, EV.TOUCHE)[0];
    const etatOk = t && t[3] === 1 && t[4] === 0 && e.ko[1] === kT + O.TOURNIS && e.pr[1] === kT + O.TOURNIS + O.PROTECTION;
    const point = e.nk[0] === 1 && e.ms[e.eq[0]] === 1 && e.nh[1] === 1 && e.mh[e.eq[1]] === 1, canonVide = e.mu[1] === 0;
    // Pendant le tourbillon : pas de tir, pas de bonus, les boules passent au travers.
    charger(e, 1); vider(e);
    attendre(s, 1, [t0, [1, 1000, 0, 512]], [o(1, 2)]);
    const sansTir = !evts(e, EV.TIR).some((v) => v[3] === 1) && !e.qi.length;
    e.mu[1] = 0;
    poserBonus(e, 1, O.BONUS_CANON);
    attendre(s, 1, [t0, [1, e.bp[2], e.bp[3], 0]]);
    const sansBonus = e.bk[1] === O.BONUS_CANON && !e.mu[1];
    e.bk[1] = 0;
    charger(e, 0);
    const ten = [t0, [1, 1000, 0, 512]];
    attendre(s, 1, ten, [o(0, 2)]);
    finirVol(s, ten);
    const traverse = e.nh[1] === 1 && e.nk[0] === 1;
    // Retour à la fin du tourbillon, puis protection (les boules passent encore), puis de nouveau touchable.
    while (tick(e) <= kT + O.TOURNIS) pas1(s, [], ten);
    const retour = evts(e, EV.RETOUR).some((v) => v[3] === 1 && v[1] === kT + O.TOURNIS);
    charger(e, 0);
    attendre(s, 1, ten, [o(0, 2)]);
    finirVol(s, ten);
    const protegee = e.nh[1] === 1;
    while (tick(e) <= kT + O.TOURNIS + O.PROTECTION) pas1(s, [], ten);
    charger(e, 0);
    attendre(s, 1, ten, [o(0, 2)]);
    finirVol(s, ten);
    const encore = e.nh[1] === 2 && e.nk[0] === 2;
    // Tirer met fin à sa propre protection.
    remettre(e, 1); e.pr[1] = tick(e) + 40; charger(e, 1); vider(e);
    attendre(s, 1, [t0, [1, 1000, 3000, 0]], [o(1, 2)]);
    const finProtection = e.pr[1] === 0;
    if (!etatOk) probleme('touchée', `événement ${JSON.stringify(t)}, tourbillon jusqu'à ${e.ko[1]}, protection ${e.pr[1]}`);
    else if (!point) probleme('touchée', `points : tireur ${e.nk[0]}, équipe ${e.ms[e.eq[0]]}, touchée ${e.nh[1]}`);
    else if (!canonVide) probleme('touchée', 'l\'auto touchée garde ses tirs');
    else if (!sansTir) probleme('tourbillon', 'une auto en tourbillon tire');
    else if (!sansBonus) probleme('tourbillon', 'une auto en tourbillon prend un bonus');
    else if (!traverse) probleme('tourbillon', 'une auto en tourbillon est touchée de nouveau');
    else if (!retour) probleme('tourbillon', 'pas de retour à la fin du tourbillon');
    else if (!protegee) probleme('protection', 'une auto protégée est touchée');
    else if (!encore) probleme('protection', 'après la protection, l\'auto n\'est plus touchable');
    else if (!finProtection) probleme('protection', 'tirer ne met pas fin à la protection');
    else ok(`touchée : 1 point au tireur, tourbillon de ${O.TOURNIS / 20} s (ni tir, ni bonus, intouchable), tirs perdus, puis ${O.PROTECTION / 20} s de protection (finie si l'on tire)`);
  }

  // --- Un bonus à la fois ; le bouclier arrête un tir ou s'éteint au bout de BOUCLIER ticks ; pas de cumul ------
  {
    const s = piste('duel', [0, 1]), e = s.etat;
    const ici = (c) => [c, e.bp[0], e.bp[1], 0];
    const prend = (c, sorte) => { poserBonus(e, 0, sorte); attendre(s, 1, [ici(c), [1 - c, -6000, -6000, 0]]); const pris = !e.bk[0]; e.bk[0] = 0; return pris; };
    remettre(e, 0); e.mu[0] = 2;
    const tirsPuisCanon = prend(0, O.BONUS_CANON), tirsPuisBouclier = prend(0, O.BONUS_BOUCLIER);
    e.mu[0] = 0; e.bc[0] = tick(e) + 100;
    const bc0 = e.bc[0];
    const bouclierPuisCanon = prend(0, O.BONUS_CANON), bouclierPuisBouclier = prend(0, O.BONUS_BOUCLIER);
    const cumul = e.bc[0] !== bc0 || e.mu[0] !== 0;
    e.bc[0] = 0;
    const k0 = tick(e), libre = prend(0, O.BONUS_BOUCLIER), finBouclier = e.bc[0] === k0 + O.BOUCLIER;
    // Un tir sur l'auto au bouclier : arrêté, sans point ; le suivant touche.
    vider(e); charger(e, 1);
    const ten = [[0, 1000, 0, 512], [1, -4000, 0, 0]];
    attendre(s, 1, ten, [o(1, 2)]);
    finirVol(s, ten);
    const pare = evts(e, EV.PARE).some((v) => v[3] === 0 && v[4] === 1) && e.bc[0] === 0 && e.nh[0] === 0 && e.nk[1] === 0 && !O.tourbillon(e, 0, tick(e));
    e.rt[1] = 0;
    attendre(s, 1, ten, [o(1, 2)]);
    finirVol(s, ten);
    const ensuite = e.nh[0] === 1 && e.nk[1] === 1;
    // Un bouclier que rien n'arrête s'éteint au bout de BOUCLIER ticks.
    remettre(e, 0); e.mu[0] = 0;
    const k1 = tick(e);
    prend(0, O.BONUS_BOUCLIER);
    let kFin = -1;
    for (let i = 0; i < O.BOUCLIER + 5 && kFin < 0; i++) { pas1(s, [], [ici(0), [1, -6000, -6000, 0]]); const f = evts(e, EV.FIN_BOUCLIER).find((v) => v[3] === 0); if (f) kFin = f[1]; }
    if (tirsPuisCanon || tirsPuisBouclier || bouclierPuisCanon || bouclierPuisBouclier || cumul) probleme('un bonus à la fois', `pris alors qu'on porte déjà un bonus : ${[tirsPuisCanon, tirsPuisBouclier, bouclierPuisCanon, bouclierPuisBouclier].join(', ')}`);
    else if (!libre || !finBouclier) probleme('bouclier', `pris ${libre}, fin au tick ${e.bc[0]} (attendu ${k0 + O.BOUCLIER})`);
    else if (!pare) probleme('bouclier', 'le bouclier n\'arrête pas le tir, ou le tireur marque');
    else if (!ensuite) probleme('bouclier', 'le tir suivant ne touche pas');
    else if (kFin !== k1 + O.BOUCLIER) probleme('bouclier', `s'éteint au tick ${kFin} (attendu ${k1 + O.BOUCLIER})`);
    else ok(`bonus : un seul à la fois (ni canon ni bouclier de plus tant qu'on en porte un) ; le bouclier arrête un tir sans point, ou s'éteint au bout de ${O.BOUCLIER / 20} s`);
  }

  // --- Bousculade : deux autos qui se cognent rebondissent, sans point ni tourbillon --------------------------
  {
    const s = piste('duel', [0, 1]), e = s.etat;
    poser(e, 0, -1500, 0, 0); poser(e, 1, 1500, 0, 512);
    e.vx[0] = O.VMAX; e.vx[1] = -O.VMAX;
    let choc = null;
    for (let i = 0; i < 30 && !choc; i++) { s.avancer([]); choc = evts(e, EV.CHOC)[0]; }
    const d = Math.hypot(e.px[1] - e.px[0], e.py[1] - e.py[0]), recul = e.vx[0] < 0 && e.vx[1] > 0;
    // Une auto qui en heurte une autre par le côté la pousse de travers.
    poser(e, 0, -3000, 2000, 0); poser(e, 1, -1800, 2000, 256); e.vx[0] = O.VMAX;
    let choc2 = null, v1 = 0;
    for (let i = 0; i < 20 && !choc2; i++) { s.avancer([]); choc2 = evts(e, EV.CHOC).find((v) => v[1] === e.k); v1 = e.vx[1]; }
    if (!choc || d < 2 * O.PR - 40 || !recul) probleme('bousculade', `choc ${JSON.stringify(choc)}, distance ${Math.round(d)}, vitesses ${e.vx[0]}, ${e.vx[1]}`);
    else if (e.nk[0] || e.nk[1] || e.ms[0] || e.ms[1] || O.tourbillon(e, 0, tick(e)) || O.tourbillon(e, 1, tick(e))) probleme('bousculade', 'un choc rapporte un point ou fait tourbillonner');
    else if (!choc2 || v1 < 80) probleme('bousculade', `l'auto heurtée n'est pas poussée (vitesse de côté ${v1})`);
    else ok('bousculade : deux autos qui se cognent rebondissent et se poussent, sans point ni tourbillon');
  }

  // --- Coéquipiers : un tir ne touche jamais un coéquipier (la boule le traverse) ; l'équipe additionne ---------
  {
    const s = piste('equipes', [0, 1, 4]), e = s.etat;
    if (e.eq[0] !== e.eq[1] || e.eq[0] === e.eq[4]) { probleme('coéquipiers', `équipes ${e.eq.join(',')}`); }
    else {
      charger(e, 0);
      const ten = [[0, -6000, 0, 0], [1, -3000, 0, 512], [4, 0, 0, 512]];
      attendre(s, 1, ten, [o(0, 2)]);
      const vise = evts(e, EV.TIR)[0];
      finirVol(s, ten);
      const traverse = e.nh[1] === 0 && e.nh[4] === 1 && e.nk[0] === 1;
      // Le coéquipier touche à son tour : l'équipe compte les deux.
      remettre(e, 4); vider(e); charger(e, 1);
      const ten2 = [[0, -6000, 3000, 0], [1, -3000, 0, 0], [4, 0, 0, 512]];
      attendre(s, 1, ten2, [o(1, 2)]);
      finirVol(s, ten2);
      const somme = e.ms[e.eq[0]] === e.nk[0] + e.nk[1] && e.ms[e.eq[0]] === 2;
      if (!vise || vise[5] !== 4) probleme('coéquipiers', `l'aide à la visée choisit ${vise ? vise[5] : 'rien'} au lieu de l'adversaire`);
      else if (!traverse) probleme('coéquipiers', `touches : coéquipier ${e.nh[1]}, adversaire ${e.nh[4]}`);
      else if (!somme) probleme('équipes', `l'équipe compte ${e.ms[e.eq[0]]} (touches ${e.nk[0]} + ${e.nk[1]})`);
      else ok('coéquipiers : jamais visés, jamais touchés (la boule les traverse) ; l\'équipe additionne les touches de ses autos');
    }
  }

  // --- Ni piège ni prime : seuls le canon et le bouclier existent ; toucher le meneur rapporte 1 point -------
  {
    const s = piste('chacun4', [0, 1, 2]), e = s.etat;
    e.ms[e.eq[0]] = 5; e.nk[0] = 5;
    const ten = [[0, 1000, 0, 512], [1, -4000, 0, 0], [2, 6000, 6000, 0]];
    charger(e, 1);
    attendre(s, 1, ten, [o(1, 2)]);
    finirVol(s, ten);
    const surMeneur = e.ms[e.eq[1]] === 1 && e.ms[e.eq[0]] === 5;
    remettre(e, 0); remettre(e, 2); vider(e); charger(e, 0);
    const ten2 = [[0, -4000, 3000, 0], [1, 6000, -6000, 0], [2, 0, 3000, 512]];
    attendre(s, 1, ten2, [o(0, 2)]);
    finirVol(s, ten2);
    const surDernier = e.ms[e.eq[0]] === 6;
    // Des parties entières : seules deux sortes de bonus, et les points d'une équipe = ses touches.
    const sortes = new Set();
    let ecart = 0;
    for (const mode of ['chacun8', 'equipes']) {
      const n = sim.modes[mode].equipes.length;
      const p = new TR.Simulation(sim, 77, { mode, camps: n, ctl: new Array(n).fill(2) }), f = p.etat;
      while (!p.resultat && p.k() < 30000) {
        p.avancer([]);
        for (const v of f.ev) if (v[2] === EV.APPARU && v[1] === f.k) sortes.add(v[4]);
      }
      for (let t = 0; t < f.nt; t++) { let n2 = 0; for (let c = 0; c < f.nc; c++) if (f.eq[c] === t) n2 += f.nk[c]; if (n2 !== f.tt[t]) ecart++; }
    }
    if (!surMeneur || !surDernier) probleme('prime', `toucher le meneur : ${e.ms[e.eq[1]]} point(s), le meneur garde ${e.ms[e.eq[0]]} ; toucher un dernier : ${e.ms[e.eq[0]]}`);
    else if ([...sortes].sort().join(',') !== `${O.BONUS_CANON},${O.BONUS_BOUCLIER}`) probleme('bonus', `sortes vues : ${[...sortes].join(', ')}`);
    else if (ecart) probleme('points', 'les points d\'une équipe ne sont pas ses touches');
    else ok('ni piège ni prime : seulement le canon et le bouclier ; toucher le meneur rapporte 1 point, comme toucher un autre ; une équipe marque ses touches, rien d\'autre');
  }

  // --- Manche : le plus de touches gagne ; à égalité, le premier arrivé à ce nombre, puis le moins touché ;
  //     trophées : RANG_POINTS par équipe devancée ; en ligne, 3 manches sur 3 pistes différentes ----------------
  {
    const s = piste('chacun4', [0, 1, 2, 3]), e = s.etat;
    e.ms[0] = 3; e.mk[0] = 500; e.ms[1] = 3; e.mk[1] = 400; e.ms[2] = 1; e.mh[2] = 2; e.ms[3] = 1; e.mh[3] = 2;
    e.tE = tick(e);
    s.avancer([]);
    const rp = e.rp.slice(0, 4).join(',');
    const pistes = [];
    let toutes = true;
    for (const carte of O.CARTES) {
      const p = new TR.Simulation(sim, 1234 + carte.length, { mode: 'chacun4', carte, camps: 4, ctl: [2, 2, 2, 2] });
      const mc = p.etat.mc;
      if (mc.length !== 3 || mc[0] !== O.CARTES.indexOf(carte) || new Set(mc).size !== 3) toutes = false;
      pistes.push(mc.join(''));
    }
    const p = new TR.Simulation(sim, 99, { mode: 'duel', camps: 2, ctl: [2, 2] });
    const debuts = [];
    while (!p.resultat && p.k() < 30000) { p.avancer([]); for (const v of p.etat.ev) if (v[2] === EV.MANCHE && v[1] === p.etat.k) debuts.push(v[1]); }
    // Les équipes 0 et 1 ont 3 touches, l'équipe 1 les a eues la première ; 2 et 3 : à égalité parfaite.
    const attendu = `${2 * O.RANG_POINTS},${3 * O.RANG_POINTS},0,0`;
    const duree = debuts.length > 1 ? debuts[1] - debuts[0] : 0;
    // Départage par les fois touchée : à touches égales et arrivées au même tick, la moins touchée passe devant.
    e.ms[2] = 2; e.mk[2] = 700; e.mh[2] = 1; e.ms[3] = 2; e.mk[3] = 700; e.mh[3] = 4;
    const moinsTouchee = O.devantManche(e, 2, 3) === 1;
    if (rp !== attendu) probleme('manche', `trophées ${rp} (attendu ${attendu})`);
    else if (!moinsTouchee) probleme('manche', 'à touches égales, la moins touchée ne passe pas devant');
    else if (!toutes) probleme('pistes', `pistes des manches ${pistes.join(' ')}`);
    else if (debuts.length !== 3) probleme('manches', `${debuts.length} manches`);
    else ok(`manches : le plus de touches gagne (puis le premier arrivé à ce nombre, puis le moins touché), ${O.RANG_POINTS} trophées par équipe devancée ; en ligne, 3 manches (une toutes les ${(duree / 20).toFixed(1)} s, entracte compris) sur 3 pistes différentes, la première choisie`);
  }

  // --- Pistes : symétriques par quart de tour, départs libres et à égale distance du milieu, vagues de bonus
  //     identiques vues de chaque place, piste d'un seul tenant (bonus et départs reliés) -------------------------
  {
    const faux = [];
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const s = new TR.Simulation(sim, 7, { mode, carte, camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const nom = `${carte} à ${n}`;
        // Obstacles : chacun a son image par un quart de tour.
        const ob = [];
        for (let i = 0; i < e.ob.length; i += 6) ob.push(e.ob.slice(i, i + 6));
        for (const [so, x, y, a, b] of ob) {
          const ix = -y, iy = x, ia = so === 0 ? b : a, ib = so === 0 ? a : b;
          if (!ob.some((q) => q[0] === so && Math.abs(q[1] - ix) <= 2 && Math.abs(q[2] - iy) <= 2 && Math.abs(q[3] - ia) <= 2 && Math.abs(q[4] - ib) <= 2)) { faux.push(`${nom} : obstacle (${x}, ${y}) sans son quart de tour`); break; }
        }
        // Départs.
        const r0 = Math.trunc(O.DEPART * e.HS / 1000);
        const departs = [];
        for (let c = 0; c < n; c++) {
          const [x, y] = O.caseDepart(e, c), d = Math.round(Math.hypot(x, y));
          departs.push([x, y]);
          if (!O.libre(e, x, y, O.PR + 100)) faux.push(`${nom} : départ ${c} contre un obstacle`);
          if (Math.abs(d - r0) > 20) faux.push(`${nom} : départ ${c} à ${d} du milieu`);
        }
        // Vagues : les places de chaque vague sont à la même distance de chaque départ (à 1 cm près).
        while (e.ph !== 1) s.avancer([]);
        for (let c = 0; c < n; c++) e.ac[c] = 0;
        const sortes = [], intervalles = [];
        let dernier = -1;
        for (let w = 0; w < 6; w++) {
          let ap = null;
          for (let i = 0; i < 400 && !ap; i++) { s.avancer([]); ap = evts(e, EV.APPARU).find((v) => v[1] === e.k); }
          if (!ap) { faux.push(`${nom} : vague ${w} absente`); break; }
          const masque = ap[3];
          sortes.push(ap[4]);
          if (dernier >= 0) intervalles.push(ap[1] - dernier);
          else if (ap[1] - e.t0 !== O.VAGUE_PREMIERE) faux.push(`${nom} : première vague ${ap[1] - e.t0} ticks après le départ`);
          dernier = ap[1];
          const places = [];
          for (let p = 0; p < 8; p++) if ((masque >> p) & 1) places.push([e.bp[2 * p], e.bp[2 * p + 1]]);
          if (places.length !== O.VAGUES[e.np8][1]) faux.push(`${nom} : vague ${w} de ${places.length} bonus`);
          // À 8, les départs des axes et ceux des diagonales ne se voient pas par un quart de tour : on compare
          // chaque départ aux autres de sa famille (l'équité entre familles est mesurée plus bas, en jouant).
          const listes = departs.map(([x, y]) => places.map(([bx, by]) => Math.round(Math.hypot(bx - x, by - y))).sort((u, v) => u - v));
          for (let c = 0; c < n; c++) {
            const r = c % (n === 8 ? 2 : 1), l = listes[c], l0 = listes[r];
            if (l.some((d, i) => Math.abs(d - l0[i]) > 10)) { faux.push(`${nom} : vague ${w} plus proche du départ ${r} que du départ ${c}`); break; }
          }
          for (const [bx, by] of places) if (!O.libre(e, bx, by, O.PR)) faux.push(`${nom} : bonus (${bx}, ${by}) contre un obstacle`);
          for (let p = 0; p < 8; p++) e.bk[p] = 0;
        }
        if (intervalles.some((d) => d !== O.VAGUES[e.np8][0])) faux.push(`${nom} : vagues toutes les ${intervalles.join(', ')} ticks`);
        if (sortes.join('') !== '112112') faux.push(`${nom} : sortes des vagues ${sortes.join('')}`);
        // D'un seul tenant : depuis le départ 0, la grille des robots atteint les autres départs et les bonus.
        const g = O.grille(e), vu = new Uint8Array(g.n * g.n), pile = [];
        const cas = (x, y) => O.caseDe(g, y) * g.n + O.caseDe(g, x);
        vu[cas(...departs[0])] = 1; pile.push(cas(...departs[0]));
        while (pile.length) {
          const u = pile.pop(), ux = u % g.n, uy = (u - ux) / g.n;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const vx = ux + dx, vy = uy + dy, v = vy * g.n + vx;
            if (vx < 0 || vy < 0 || vx >= g.n || vy >= g.n || vu[v] || !g.l[v]) continue;
            vu[v] = 1; pile.push(v);
          }
        }
        const atteint = (x, y) => {
          const i = O.caseDe(g, x), j = O.caseDe(g, y);
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const a = i + di, b = j + dj;
            if (a >= 0 && b >= 0 && a < g.n && b < g.n && vu[b * g.n + a]) return true;
          }
          return false;
        };
        for (let c = 1; c < n; c++) if (!atteint(...departs[c])) faux.push(`${nom} : départ ${c} coupé du départ 0`);
        for (let p = 0; p < 8; p++) if (!atteint(e.bp[2 * p], e.bp[2 * p + 1])) faux.push(`${nom} : place de bonus ${p} coupée`);
      }
    }
    if (faux.length) probleme('pistes', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`pistes : ${O.CARTES.length} pistes à 2, 4 et 8, symétriques par quart de tour, départs libres et à égale distance du milieu, vagues de bonus régulières (canon, canon, bouclier) à la même distance de chaque départ, piste d'un seul tenant`);
  }

  // --- Chemins des robots : seul sur la piste, un robot prend le premier bonus ; armé, il touche une cible
  //     immobile placée n'importe où ; dans une vraie partie à 8, il ne reste jamais coincé ----------------------
  {
    const lents = [];
    let pire = 0;
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        for (const robot of n === 8 ? [0, 5] : [0, 1]) {
          const ctl = new Array(n).fill(0);
          ctl[robot] = 2;
          const s = new TR.Simulation(sim, 31 + robot, { mode, carte, camps: n, ctl }), e = s.etat;
          while (e.ph !== 1) s.avancer([]);
          for (let c = 0; c < n; c++) if (c !== robot) e.ac[c] = 0;
          const t0 = e.t0;
          while (!e.nb[robot] && tick(e) - t0 < 400) s.avancer([]);
          const t = tick(e) - t0;
          if (t > pire) pire = t;
          if (!e.nb[robot] || t > 200) lents.push(`${carte} à ${n} (place ${robot}) : ${e.nb[robot] ? (t / 20).toFixed(1) + ' s' : 'jamais'}`);
        }
      }
    }
    if (lents.length) probleme('chemins', lents.join(' ; '));
    else ok(`chemins : sur chaque piste, un robot seul prend un bonus ${(pire / 20).toFixed(1)} s au plus après « Partez ! » (premier bonus prenable à ${((O.VAGUE_PREMIERE + O.ANNONCE) / 20).toFixed(1)} s)`);
  }
  {
    const rates = [];
    let pire = 0;
    for (const carte of O.CARTES) {
      for (let essai = 0; essai < 5; essai++) {
        const s = new TR.Simulation(sim, 1000 + essai, { mode: 'duel', carte, camps: 2, ctl: [0, 2] }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        let x = 0, y = 0, a = 12345 + essai * 977 + carte.length * 31;
        for (let i = 0; i < 200; i++) {
          a = (a * 1103515245 + 12345) & 0x7fffffff;
          x = (a % (2 * e.HS - 2400)) - e.HS + 1200;
          a = (a * 1103515245 + 12345) & 0x7fffffff;
          y = (a % (2 * e.HS - 2400)) - e.HS + 1200;
          if (O.libre(e, x, y, O.PR + 200) && Math.hypot(x - e.px[1], y - e.py[1]) > 4000) break;
        }
        const t0 = tick(e);
        while (!e.nh[0] && tick(e) - t0 < 400) { if (!e.mu[1]) charger(e, 1); pas1(s, [], [[0, x, y, 0]]); }
        const t = tick(e) - t0;
        if (t > pire) pire = t;
        if (!e.nh[0]) rates.push(`${carte} (${x}, ${y})`);
      }
    }
    if (rates.length) probleme('chasse', `cible immobile jamais touchée en 20 s : ${rates.join(' ; ')}`);
    else ok(`chasse : sur chaque piste, un robot armé touche une cible immobile placée n'importe où (${O.CARTES.length * 5} essais, ${(pire / 20).toFixed(1)} s au plus)`);
  }
  {
    // Une auto de robot hors tourbillon qui roule au pas (moins de 60 unités par tick, le tiers de sa vitesse)
    // pendant 10 ticks : seule, elle serait coincée contre une bordure ou un obstacle (jamais permis) ; avec une
    // autre auto à moins de 1,4 m, c'est une mêlée d'autos tamponneuses, qui doit se défaire en moins de 3 s.
    let seule = 0, pire = 0, ticksMelee = 0;
    const ou = [];
    for (const carte of O.CARTES) {
      const s = new TR.Simulation(sim, 900 + carte.length, { mode: 'chacun8', carte, camps: 8, ctl: new Array(8).fill(2) }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      const lent = new Array(8).fill(0);
      while (e.ph === 1) {
        const ax = e.px.slice(), ay = e.py.slice();
        s.avancer([]);
        for (let c = 0; c < 8; c++) {
          if (e.k < e.ko[c] || Math.hypot(e.px[c] - ax[c], e.py[c] - ay[c]) > 60) { lent[c] = 0; continue; }
          lent[c]++;
          if (lent[c] > pire) pire = lent[c];
          if (lent[c] < 10) continue;
          let proche = false;
          for (let b = 0; b < 8; b++) if (b !== c && Math.hypot(e.px[b] - e.px[c], e.py[b] - e.py[c]) < 1400) proche = true;
          if (proche) ticksMelee++;
          else { seule++; if (ou.length < 4) ou.push(`${carte} auto ${c} en ${e.px[c]}, ${e.py[c]}`); }
        }
      }
    }
    if (seule) probleme('robots', `coincés seuls ${seule} ticks (${ou.join(' ; ')})`);
    else if (pire > 60) probleme('robots', `une mêlée dure ${(pire / 20).toFixed(1)} s`);
    else ok(`robots : jamais coincés contre une bordure ou un obstacle (une manche à 8 sur chaque piste) ; mêlées d'autos défaites en ${(pire / 20).toFixed(1)} s au plus`);
  }

  // --- Équité : entre robots de même force, chaque place gagne à son tour, et chaque place touche autant ---------
  //     (chaque manche compte : trois par partie)
  for (const [mode, parties] of [['duel', 40], ['chacun4', 40], ['chacun8', 24], ['equipes', 24], ['duos', 24]]) {
    const eqs = sim.modes[mode].equipes, n = eqs.length, nt = Math.max(...eqs) + 1;
    const gains = new Array(nt).fill(0), touches = new Array(n).fill(0);
    let nuls = 0, manches = 0;
    for (let g = 1; g <= parties; g++) {
      const s = new TR.Simulation(sim, g * 104729, { mode, camps: n, ctl: new Array(n).fill(2) }), e = s.etat;
      while (!s.resultat && s.k() < 30000) {
        s.avancer([]);
        if (e.ev.some((v) => v[2] === EV.FIN_MANCHE && v[1] === e.k)) {
          manches++;
          const max = Math.max(...e.rp.slice(0, nt)), tetes = [];
          for (let t = 0; t < nt; t++) if (e.rp[t] === max) tetes.push(t);
          if (tetes.length === 1) gains[tetes[0]]++; else nuls++;
        }
      }
      for (let c = 0; c < n; c++) touches[c] += e.nk[c];
    }
    const juste = (manches - nuls) / nt, max = Math.max(...gains), min = Math.min(...gains);
    const tmoy = touches.reduce((a, b) => a + b, 0) / n, tmax = Math.max(...touches), tmin = Math.min(...touches);
    const t = touches.map((x) => (x / parties / 3).toFixed(1)).join('/');
    if (max > juste * 1.8 || min < juste * 0.4) probleme(`équité (${mode})`, `manches gagnées ${gains.join(', ')} sur ${manches}`);
    else if (nuls > manches / 8) probleme(`équité (${mode})`, `${nuls} manches à égalité en tête sur ${manches}`);
    else if (tmax > tmoy * 1.3 || tmin < tmoy * 0.7) probleme(`équité (${mode})`, `touches par place et par manche ${t}`);
    else ok(`équité (${mode}) : manches gagnées ${gains.join(', ')} sur ${manches} (égalités ${nuls}) ; touches par place et par manche ${t}`);
  }

  // --- Forces : les forts battent les faibles (duels en ligne, 3 manches) ------------------------------------
  for (const [a, b, min] of [[3, 1, 50], [3, 2, 36], [2, 1, 40]]) {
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

  // --- Carrière : difficulté (le joueur remplacé par un robot à pleine vitesse, force 2, 3 ou 5) -------------
  //     plancher : force 2 ≥ 50 % aux niveaux 1 à 5 ; force 3 ≥ 40 % aux niveaux 1 à 15, entre 20 et 80 % aux
  //     niveaux 16 à 20 (mesure complète, 100 graines : outils/sim.mjs niveaux) ; chaque niveau gagné par la force 5.
  {
    const N = 24, defauts = [], taux = [];
    const jouerNiveau = (niv, f, g) => {
      const L = O.NIVEAUX[niv - 1];
      const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
      const s = new TR.Simulation(sim, g * 104729 + niv * 31, { niv, camps: L.n, ctl });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      return s.resultat && s.resultat.gagnant === s.etat.eq[0];
    };
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      let g3 = 0, g5 = 0, g2 = 0;
      for (let g = 1; g <= N; g++) if (jouerNiveau(niv, 2, g)) g3++;
      for (let g = 1; g <= 20 && !g5; g++) if (jouerNiveau(niv, 3, g + 500)) g5++;
      if (niv <= 5) for (let g = 1; g <= N; g++) if (jouerNiveau(niv, 1, g)) g2++;
      const p3 = Math.round(100 * g3 / N), p2 = Math.round(100 * g2 / N);
      taux.push(p3);
      if (!g5) defauts.push(`niveau ${niv} jamais gagné par la force 5`);
      if (niv <= 5 && p2 < 50) defauts.push(`niveau ${niv} : force 2 à ${p2} %`);
      if (niv <= 15 && p3 < 40) defauts.push(`niveau ${niv} : force 3 à ${p3} %`);
      if (niv > 15 && (p3 < 20 || p3 > 80)) defauts.push(`niveau ${niv} : force 3 à ${p3} %`);
    }
    if (defauts.length) probleme('carrière', defauts.join(' ; '));
    else ok(`carrière : chaque niveau est gagné par la force 5 ; force 3 (${N} graines) : ${taux.join(', ')} %`);
  }
}
