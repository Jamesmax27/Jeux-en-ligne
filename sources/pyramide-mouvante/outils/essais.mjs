// Pyramide Mouvante : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent une manche où tous les explorateurs sont de vrais joueurs immobiles, sans fin
// de manche, sans scarabée qui apparaît ni mur qui coulisse tout seul, placent explorateurs et scarabées à la
// main, puis font avancer le temps (et bouger les explorateurs avec de vrais ordres). Viennent ensuite les huit
// labyrinthes (symétries, jamais d'enfermement), puis des parties entre robots : murs jamais traversés,
// chemins, équité, forces, carrière et difficulté.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV, C = O.CELLULE;
  // Pour les parties entre robots : la même simulation, sans la copie de l'état à chaque tick (elle ne sert
  // qu'au dessin) ; les règles et les robots sont exactement ceux du jeu.
  const simR = Object.assign({}, sim, { exporter: (e) => JSON.parse(JSON.stringify(e)), importer: (d) => d });

  // Une manche en cours : vrais joueurs immobiles, sans fin, sans apparition, sans coulissement programmé.
  function salle(mode, carte = 'vestibule') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tE = 1e9; e.sn = 1e9; e.gk = 1e9; e.ga = -1;
    for (let i = 0; i < O.POOL; i++) e.sv[i] = 0;
    return s;
  }
  function placer(e, c, x, y) {
    e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0;
    e.ch[c] = 0; e.cu[c] = 0; e.cr[c] = 0; e.pz[c] = -1; e.dz[c] = 0;
  }
  // Une ligne droite libre de longueur long, vers +x, depuis le centre d'une case (loin de la dalle, sans
  // trappe, sans explorateur garé près d'elle).
  function couloir(e, long, garer = []) {
    const L = O.lab(e);
    for (let v = -L.h; v <= L.h; v++) for (let u = -L.h; u <= L.h; u++) {
      if (!v) continue;
      const x = u * C, y = v * C;
      if (!O.vue(e, L, x, y, x + long, y, O.PR + 10)) continue;
      let mauvais = false;
      for (let t = 0; t <= long; t += 200) if (O.trappeSous(L, x + t, y) >= 0) mauvais = true;
      for (const c of garer) if (Math.abs(e.py[c] - y) < 1500 && e.px[c] > x - 1500 && e.px[c] < x + long + 1500) mauvais = true;
      if (!mauvais) return [x, y];
    }
    return null;
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;
  const enVol = (e) => { let n = 0; for (let i = 0; i < O.POOL; i++) if (e.sv[i] === 2) n++; return n; };
  const auSol = (e) => { let n = 0; for (let i = 0; i < O.POOL; i++) if (e.sv[i] === 1) n++; return n; };

  // Ramasser : on prend un scarabée posé en passant dessus ; un scarabée en vol ne se prend qu'une fois posé.
  {
    const s = salle('duel'), e = s.etat, p = couloir(e, 3000);
    placer(e, 0, p[0], p[1]);
    e.sv[0] = 1; e.sx[0] = p[0] + O.PRISE + 40; e.sy[0] = p[1];
    attendre(s, 2);
    const loin = e.sv[0] === 1 && e.sc[0] === 0;
    e.px[0] = p[0] + 100;
    attendre(s, 1);
    const pris = evenements(e, EV.PRIS).pop();
    e.sv[1] = 2; e.sx[1] = e.px[0]; e.sy[1] = e.py[0]; e.so[1] = tick(e) + 4;
    attendre(s, 3);
    const vole = e.sv[1] === 2 && e.sc[0] === 1;
    attendre(s, 2);
    if (!loin) probleme('ramasser', 'un scarabée est pris de trop loin');
    else if (!pris || pris[3] !== 0 || e.pk[0] < 1) probleme('ramasser', `rien de pris en passant dessus (${JSON.stringify(pris)})`);
    else if (!vole) probleme('ramasser', 'un scarabée en vol est pris avant de se poser');
    else if (e.sc[0] !== 2 || e.sv[1] !== 0) probleme('ramasser', `le scarabée posé n'est pas pris (${e.sc[0]})`);
    else ok(`ramasser : on prend un scarabée à moins de ${O.PRISE / 10} cm, un scarabée lâché seulement une fois posé`);
  }

  // Charger : la victime culbute une seconde et lâche 3 scarabées (ou tous s'il en a moins), qui volent
  // VOL ticks puis se posent dans sa case ou une case voisine ouverte, hors des murs ; le chargeur ne gagne rien.
  for (const [avait, lache] of [[5, 3], [2, 2], [0, 0]]) {
    const s = salle('duel'), e = s.etat, p = couloir(e, 3000), L = O.lab(e);
    placer(e, 0, p[0], p[1]); placer(e, 1, p[0] + 1300, p[1]); e.sc[1] = avait;
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    let choc = null;
    for (let i = 0; i < 10 && !choc; i++) { choc = evenements(e, EV.CHOC)[0]; if (!choc) s.avancer([]); }
    const k0 = choc ? choc[1] : 0, vol = enVol(e), cu = e.cu[1] - k0, gagne = e.sc[0];
    while (tick(e) <= k0 + O.VOL) s.avancer([]);
    // Les scarabées lâchés se ramassent : le chargeur, resté tout près, peut en prendre une fois posés.
    const poses = evenements(e, EV.POSE).length, faux = [], total = e.sc[0] + e.sc[1] + auSol(e);
    for (let i = 0; i < O.POOL; i++) {
      if (e.sv[i] !== 1) continue;
      if (O.dansMur(e, L, e.sx[i], e.sy[i], 150)) faux.push(`scarabée dans un mur en (${e.sx[i]}, ${e.sy[i]})`);
      if (!O.vue(e, L, e.sx[i], e.sy[i], e.px[1], e.py[1], 1) && Math.abs(e.sx[i] - e.px[1]) + Math.abs(e.sy[i] - e.py[1]) > 2 * C + 1000) faux.push('scarabée trop loin');
    }
    if (!choc || choc[3] !== 0 || choc[4] !== 1 || choc[5] !== lache) probleme('charger', `${avait} scarabées : choc ${JSON.stringify(choc)}`);
    else if (cu !== O.CULBUTE) probleme('charger', `culbute de ${cu} ticks`);
    else if (e.sc[1] !== avait - lache || vol !== lache || poses !== lache) probleme('charger', `${avait} scarabées : il en garde ${e.sc[1]}, ${vol} en vol, ${poses} posés`);
    else if (gagne !== 0 || e.nh[0] !== 1) probleme('charger', 'le chargeur gagne des scarabées en bousculant');
    else if (total !== avait) probleme('charger', `${avait} scarabées avant, ${total} après`);
    else if (faux.length) probleme('charger', faux.join(' ; '));
    else ok(`charger : avec ${avait} scarabées, culbute d'une seconde, ${lache} lâché${lache > 1 ? 's' : ''}, posé${lache > 1 ? 's' : ''} hors des murs après ${O.VOL * 50} ms`);
  }

  // La charge revient après CHARGE_RECHARGE ; l'explorateur bousculé est étourdi (sa charge revient plus tard).
  {
    const s = salle('duel'), e = s.etat, p = couloir(e, 4000);
    placer(e, 0, p[0], p[1]);
    attendre(s, 1, [o(0, 1, 100, 0), o(0, 2)]);
    attendre(s, 3, [o(0, 2)]);
    const tropTot = e.nb[0];
    while (tick(e) < e.cr[0]) s.avancer([]);
    attendre(s, 1, [o(0, 2)]);
    if (tropTot !== 1) probleme('recharge', 'une deuxième charge part avant la recharge');
    else if (e.nb[0] !== 2) probleme('recharge', 'la charge ne revient pas');
    else ok(`charge : ruée de ${O.CHARGE_DUREE * 50} ms, puis ${O.CHARGE_RECHARGE / 20} s avant la suivante`);
  }

  // Équipes : la charge traverse un coéquipier sans effet (ni culbute, ni scarabée lâché, ni poussée).
  {
    const s = salle('equipes'), e = s.etat, garer = [2, 3, 4, 5, 6, 7], p = couloir(e, 3000, garer);
    placer(e, 0, p[0], p[1]); placer(e, 1, p[0] + 1300, p[1]); e.sc[1] = 5;
    attendre(s, 12, [o(0, 1, 100, 0), o(0, 2)]);
    if (!p) probleme('équipes', 'pas de couloir libre');
    else if (evenements(e, EV.CHOC).length || O.enCulbute(e, 1, tick(e)) || e.sc[1] !== 5) probleme('équipes', `coéquipier bousculé : ${e.sc[1]} scarabées`);
    else if (Math.abs(e.px[1] - (p[0] + 1300)) > 250 || Math.abs(e.py[1] - p[1]) > 250) probleme('équipes', 'le coéquipier est poussé par la charge');
    else ok('équipes : la charge passe à travers un coéquipier, sans culbute, sans scarabée lâché');
  }

  // Deux charges de face : les deux culbutent et lâchent leurs scarabées.
  {
    const s = salle('duel'), e = s.etat, p = couloir(e, 3000);
    placer(e, 0, p[0], p[1]); placer(e, 1, p[0] + 2200, p[1]); e.sc[0] = 4; e.sc[1] = 4;
    attendre(s, 6, [o(0, 1, 100, 0), o(0, 2), o(1, 1, -100, 0), o(1, 2)]);
    const d = evenements(e, EV.DOUBLE)[0];
    if (!d || !O.enCulbute(e, 0, tick(e)) || !O.enCulbute(e, 1, tick(e)) || e.sc[0] !== 1 || e.sc[1] !== 1) probleme('face à face', `évènement ${JSON.stringify(d)}, scarabées ${e.sc[0]} et ${e.sc[1]}`);
    else ok('face à face : deux charges qui se rencontrent font culbuter les deux explorateurs');
  }

  // Un mur entre deux explorateurs : la charge ne le traverse pas et ne touche pas l'autre côté.
  {
    const s = salle('duel'), e = s.etat, L = O.lab(e);
    let trouve = null;
    for (let v = -L.h + 1; v <= L.h - 1 && !trouve; v++) for (let u = -L.h; u < L.h && !trouve; u++) {
      if (!v || !L.m[O.idBord(L, 2 * u + 1, 2 * v)]) continue;
      const xm = u * C + (C >> 1);
      if (O.dansMur(e, L, xm - 545, v * C, O.PR) || O.dansMur(e, L, xm + 545, v * C, O.PR)) continue;
      trouve = [xm, v * C];
    }
    placer(e, 0, trouve[0] - 545, trouve[1]); placer(e, 1, trouve[0] + 545, trouve[1]); e.sc[1] = 5;
    let traverse = false;
    s.avancer([o(0, 1, 100, 0), o(0, 2)]);
    for (let i = 0; i < 12; i++) { s.avancer([]); if (e.px[0] > trouve[0] - O.MT - O.PR + 5) traverse = true; }
    if (evenements(e, EV.CHOC).length || e.sc[1] !== 5) probleme('mur', 'une charge touche à travers un mur');
    else if (traverse) probleme('mur', `la charge entre dans le mur (${e.px[0]} pour un mur en ${trouve[0]})`);
    else ok('mur : une charge contre un mur s\'y arrête et ne touche pas l\'explorateur de l\'autre côté');
  }

  // Un mur mobile ne se ferme jamais sur un explorateur : il attend qu'il s'en aille, puis finit son chemin.
  {
    const faux = [];
    for (const [mode, carte] of [['duel', 'galeries'], ['chacun4', 'vestibule'], ['chacun8', 'dedale']]) {
      const s = salle(mode, carte), e = s.etat, L = O.lab(e);
      const w = 0, g = L.mg[w], T = 1000 - e.gt[g], porte = O.centreMobile(L, w, T);
      placer(e, 0, porte[0], porte[1]);
      e.gt[g] = T; e.gv++;
      attendre(s, 30);
      const arrete = e.wp[w] !== T, dedans = O.dansMur(e, L, e.px[0], e.py[0], O.PR - 5);
      const autres = L.mg.every((gg, ww) => gg !== g || ww === w || e.wp[ww] === T);
      // Il s'en va : le mur finit son chemin.
      const u = O.caseDe(L, porte[0]), v = O.caseDe(L, porte[1]);
      placer(e, 0, u * C, v * C);
      if (O.dansMur(e, L, u * C, v * C, O.PR)) placer(e, 0, ...O.caseDepart(e, e.sd[0]));
      attendre(s, 14);
      if (!arrete || dedans) faux.push(`${carte} : le mur se ferme sur l'explorateur (place ${e.wp[w]}, dans le mur : ${dedans})`);
      else if (e.wp[w] !== T) faux.push(`${carte} : le mur ne repart pas (place ${e.wp[w]})`);
      else if (!autres) faux.push(`${carte} : les autres murs du groupe ne bougent pas`);
    }
    if (faux.length) probleme('mur mobile', faux.join(' ; '));
    else ok('murs mobiles : un mur qui coulisse s\'arrête devant un explorateur et repart quand il s\'en va');
  }

  // Passages secrets : entrer sur une trappe fait ressortir sur celle d'en face ; pas de retour tant qu'on y
  // reste ; pas pendant une culbute.
  {
    const s = salle('duel', 'sanctuaire'), e = s.etat, L = O.lab(e);
    const a = L.pas[0], b = L.pas[1];
    placer(e, 0, a[0] * C, a[1] * C);
    attendre(s, 1);
    const p1 = evenements(e, EV.PASSAGE)[0], arrive = e.px[0] === b[0] * C && e.py[0] === b[1] * C;
    attendre(s, 20);
    const reste = e.px[0] === b[0] * C && e.py[0] === b[1] * C && e.np[0] === 1;
    placer(e, 0, ...O.caseDepart(e, e.sd[0])); attendre(s, 1);
    placer(e, 0, b[0] * C, b[1] * C); attendre(s, 1);
    const retour = e.px[0] === a[0] * C && e.py[0] === a[1] * C && e.np[0] === 2;
    placer(e, 0, ...O.caseDepart(e, e.sd[0])); attendre(s, 1);
    placer(e, 0, a[0] * C, a[1] * C); e.cu[0] = tick(e) + 10;
    attendre(s, 1);
    const pasEnCulbute = e.np[0] === 2;
    if (!p1 || !arrive) probleme('passages', `pas de passage (${JSON.stringify(p1)})`);
    else if (!reste) probleme('passages', 'l\'explorateur repart aussitôt par la trappe de sortie');
    else if (!retour) probleme('passages', 'le passage ne marche pas dans l\'autre sens');
    else if (!pasEnCulbute) probleme('passages', 'un explorateur en culbute passe par la trappe');
    else ok('passages secrets : on ressort sur la trappe d\'en face, sans repartir tant qu\'on y reste');
  }

  // Dalle : y entrer fait coulisser tous les murs mobiles d'un coup (et annule le coulissement annoncé), ne
  // rapporte rien, puis elle remonte DALLE_RECHARGE ticks plus tard.
  {
    const s = salle('chacun4', 'colonnade'), e = s.etat, L = O.lab(e), dep = O.caseDepart(e, e.sd[0]);
    placer(e, 0, ...dep); attendre(s, 1);
    e.ga = 0; e.gk = tick(e) + 8;
    const avant = e.gt.slice();
    placer(e, 0, 0, 0); attendre(s, 1);
    const k0 = tick(e) - 1, d1 = evenements(e, EV.DALLE)[0];
    const tous = e.gt.every((t, g) => t === 1000 - avant[g]), annule = e.ga === -1 && e.gk === k0 + O.GLISSE_PERIODE;
    e.gk = 1e9;
    placer(e, 0, ...dep); attendre(s, 1); placer(e, 0, 0, 0); attendre(s, 1);
    const tropTot = e.nd[0] === 1 && e.gt.every((t, g) => t === 1000 - avant[g]);
    placer(e, 0, ...dep);
    let prete = false;
    while (tick(e) <= k0 + O.DALLE_RECHARGE) { s.avancer([]); if (evenements(e, EV.DALLE_PRETE).length) prete = true; }
    e.gk = 1e9;
    placer(e, 0, 0, 0); attendre(s, 1);
    if (!d1 || d1[3] !== 0 || !tous) probleme('dalle', `murs ${avant.join(',')} → ${e.gt.join(',')}, évènement ${JSON.stringify(d1)}`);
    else if (!annule) probleme('dalle', 'le coulissement annoncé a lieu quand même');
    else if (!tropTot) probleme('dalle', 'la dalle marche encore avant de remonter');
    else if (!prete || e.nd[0] !== 2 || !e.gt.every((t, g) => t === avant[g])) probleme('dalle', `la dalle ne remonte pas (prête ${prete}, ${e.nd[0]} fois, murs ${avant.join(',')} → ${e.gt.join(',')})`);
    else if (e.sc[0] !== 0) probleme('dalle', 'la dalle rapporte des scarabées');
    else ok(`dalle : tous les murs mobiles coulissent d'un coup, la dalle remonte ${O.DALLE_RECHARGE / 20} s plus tard, sans rien rapporter`);
  }

  // Coulissements programmés : le premier 5 s après « Partez ! », puis toutes les 6 s à une demi-seconde près,
  // chacun annoncé 1 s avant, jamais le même groupe deux fois de suite ; le mur fait son chemin en 0,5 s.
  {
    const faux = [];
    for (const [mode, carte] of [['duel', 'urnes'], ['chacun8', 'puits']]) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, 777, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
      while (s.etat.ph !== 1) s.avancer([]);
      const e = s.etat, t0 = e.t0, L = O.lab(e), annonces = [], glisses = [];
      e.tE = 1e9;
      let duree = 0;
      while (glisses.length < 8) {
        s.avancer([]);
        for (const v of e.ev) {
          if (v[2] === EV.ANNONCE && !annonces.some((x) => x[0] === v[0])) annonces.push([v[0], v[1], v[3]]);
          if (v[2] === EV.GLISSE && !glisses.some((x) => x[0] === v[0])) { glisses.push([v[0], v[1], v[3]]); duree = -1; }
        }
        if (duree < 0 && e.wp.every((p, w) => p === e.gt[L.mg[w]])) duree = tick(e) - 1 - glisses[glisses.length - 1][1];
      }
      if (glisses[0][1] - t0 !== 100) faux.push(`${carte} : premier coulissement au tick ${glisses[0][1] - t0}`);
      for (let i = 0; i < glisses.length; i++) {
        if (!annonces[i] || glisses[i][1] - annonces[i][1] !== O.GLISSE_ANNONCE || annonces[i][2] !== glisses[i][2]) faux.push(`${carte} : coulissement ${i} mal annoncé`);
        if (i && Math.abs(glisses[i][1] - glisses[i - 1][1] - O.GLISSE_PERIODE) > 10) faux.push(`${carte} : coulissement ${i} après ${glisses[i][1] - glisses[i - 1][1]} ticks`);
        if (i && glisses[i][2] === glisses[i - 1][2]) faux.push(`${carte} : le même groupe deux fois de suite`);
      }
      if (duree > 1000 / O.GLISSE_PAS + 1) faux.push(`${carte} : un mur met ${duree} ticks à coulisser`);
    }
    if (faux.length) probleme('coulissements', faux.join(' ; '));
    else ok(`coulissements : un groupe de murs toutes les ${O.GLISSE_PERIODE / 20} s environ, annoncé ${O.GLISSE_ANNONCE / 20} s avant, jamais deux fois de suite le même`);
  }

  // Apparitions : chaque volée de scarabées est symétrique (quart de tour et reflet du labyrinthe), donc aussi
  // près de chaque départ ; un scarabée lâché, lui, n'apparaît pas (il vole d'abord).
  {
    const faux = [];
    let volees = 0;
    for (const [mode, carte] of [['duel', 'galeries'], ['chacun4', 'sanctuaire'], ['chacun8', 'dedale']]) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, 99, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
      const e = s.etat;
      let avant = e.sv.slice();
      for (let i = 0; i < 1200 && e.ph !== 2; i++) {
        s.avancer([]);
        const nouveaux = [];
        for (let j = 0; j < O.POOL; j++) if (avant[j] === 0 && e.sv[j] === 1) nouveaux.push(e.sx[j] + ',' + e.sy[j]);
        avant = e.sv.slice();
        if (!nouveaux.length) continue;
        volees++;
        const ens = new Set(nouveaux);
        for (const p of nouveaux) {
          const [x, y] = p.split(',').map(Number);
          if (!ens.has(-y + ',' + x) || !ens.has(y + ',' + x)) { faux.push(`${carte} : volée de ${nouveaux.length} non symétrique`); break; }
        }
      }
    }
    if (!volees) probleme('apparitions', 'aucun scarabée n\'apparaît');
    else if (faux.length) probleme('apparitions', faux.slice(0, 3).join(' ; '));
    else ok(`apparitions : ${volees} volées de scarabées, toutes symétriques par quart de tour et par reflet`);
  }

  // Équipes : les scarabées des coéquipiers s'additionnent ; c'est l'équipe, pas le meilleur explorateur, qui
  // gagne la manche (4 contre 4, puis 4 équipes de 2).
  {
    const faux = [];
    for (const mode of ['equipes', 'duos']) {
      const s = salle(mode), e = s.etat, a = e.eq[0];
      const b = e.eq.slice(0, e.nc).find((t) => t !== a);
      const membresA = [], membresB = [];
      for (let c = 0; c < e.nc; c++) { if (e.eq[c] === a) membresA.push(c); else if (e.eq[c] === b) membresB.push(c); }
      for (let c = 0; c < e.nc; c++) e.sc[c] = 0;
      // Équipe a : 3 chacun ; équipe b : un seul explorateur, avec plus que chacun d'eux mais moins que leur somme.
      for (const c of membresA) e.sc[c] = 3;
      const somme = 3 * membresA.length;
      e.sc[membresB[0]] = somme - 1;
      e.tE = tick(e);
      attendre(s, 2);
      if (e.ph !== 2) faux.push(`${mode} : la manche ne finit pas`);
      else if (e.ms[a] !== somme || e.ms[b] !== somme - 1) faux.push(`${mode} : scarabées d'équipe ${e.ms[a]} et ${e.ms[b]} (attendu ${somme} et ${somme - 1})`);
      else if (!(e.rp[a] > e.rp[b])) faux.push(`${mode} : l'équipe qui a la plus grosse somme ne passe pas devant (${e.rp[a]} contre ${e.rp[b]})`);
    }
    if (faux.length) probleme('équipes', faux.join(' ; '));
    else ok('équipes : les scarabées des coéquipiers s\'additionnent et décident de la manche (4 contre 4, 4 équipes de 2)');
  }

  // En ligne : trois labyrinthes différents, celui qu'on a choisi en premier ; « au hasard » en tire trois ; la
  // deuxième manche se joue bien sur le deuxième.
  {
    const faux = [];
    for (const carte of [...O.CARTES, 'hasard']) {
      for (const graine of [1, 2, 3]) {
        const s = new TR.Simulation(sim, graine, { mode: 'chacun4', carte, camps: 4, ctl: [0, 0, 0, 0] });
        const mc = s.etat.mc;
        if (mc.length !== 3 || new Set(mc).size !== 3) faux.push(`${carte} : labyrinthes ${JSON.stringify(mc)}`);
        else if (carte !== 'hasard' && O.CARTES[mc[0]] !== carte) faux.push(`${carte} : premier labyrinthe ${O.CARTES[mc[0]]}`);
      }
    }
    const s = new TR.Simulation(simR, 5, { mode: 'chacun4', carte: 'puits', camps: 4, ctl: [1, 1, 1, 1] });
    const e = s.etat;
    while (e.man < 1 && e.ph !== 3) s.avancer([]);
    if (e.ca !== e.mc[1] || O.CARTES[e.mc[0]] !== 'puits') faux.push(`deuxième manche sur ${O.CARTES[e.ca]} au lieu de ${O.CARTES[e.mc[1]]}`);
    if (faux.length) probleme('labyrinthes en ligne', faux.slice(0, 4).join(' ; '));
    else ok(`en ligne : trois labyrinthes différents par partie, le choisi d'abord (${O.CARTES.length} choix et « au hasard »)`);
  }

  // Les huit labyrinthes, à 9, 11 et 13 cases : symétriques par les huit symétries du carré (murs fixes, murs
  // mobiles, colonnes, trappes, départs), d'un seul tenant quelle que soit la place des murs mobiles (sur leur
  // bord de départ, d'arrivée, ou à mi-chemin : les deux fermés), départs à la même distance du centre.
  {
    const faux = [];
    let configs = 0;
    for (let ca = 0; ca < O.CARTES.length; ca++) for (const N of [9, 11, 13]) {
      const L = O.labyrinthe(ca, N), h = L.h, nom = `${O.CARTES[ca]} à ${N}`;
      const voulus = N <= 9 ? 2 : 3;
      if (L.G < voulus) faux.push(`${nom} : ${L.G} groupes de murs mobiles`);
      // Murs fixes.
      for (let b = -N; b <= N; b++) for (let a = -N; a <= N; a++) {
        if (!((a ^ b) & 1) || !L.m[O.idBord(L, a, b)]) continue;
        for (let g = 1; g < 8; g++) { const p = O.image(g, a, b); if (!L.m[O.idBord(L, p[0], p[1])]) { faux.push(`${nom} : mur fixe (${a}, ${b}) sans son image`); g = 8; } }
      }
      // Murs mobiles : chaque mur a ses images dans le même groupe.
      const cle = (w) => `${L.mob[w * 5]},${L.mob[w * 5 + 1]}>${L.mob[w * 5 + 2]},${L.mob[w * 5 + 3]}`, groupe = {};
      for (let w = 0; w < L.M; w++) groupe[cle(w)] = L.mg[w];
      for (let w = 0; w < L.M; w++) for (let g = 1; g < 8; g++) {
        const p = O.image(g, L.mob[w * 5], L.mob[w * 5 + 1]), q = O.image(g, L.mob[w * 5 + 2], L.mob[w * 5 + 3]);
        if (groupe[`${p[0]},${p[1]}>${q[0]},${q[1]}`] !== L.mg[w]) { faux.push(`${nom} : mur mobile ${w} sans son image`); break; }
      }
      // Colonnes, trappes, départs.
      const ens = (l) => new Set(l.map((p) => p.join(',')));
      const cols = []; for (let i = 0; i < L.cols.length; i += 2) cols.push([L.cols[i], L.cols[i + 1]]);
      // Les deux départs du duel se correspondent par le demi-tour et la diagonale (symétries 3, 4 et 7).
      for (const [nomL, l, demi, syms] of [['colonne', cols, 1, [1, 2, 3, 4, 5, 6, 7]], ['trappe', L.pas, 2, [1, 2, 3, 4, 5, 6, 7]], ['départ', L.dep, 2, N <= 9 ? [3, 4, 7] : [1, 2, 3, 4, 5, 6, 7]]]) {
        const s = ens(l);
        for (const p of l) for (const g of syms) {
          const q = O.image(g, p[0] * demi, p[1] * demi);
          if (!s.has(`${q[0] / demi},${q[1] / demi}`)) { faux.push(`${nom} : ${nomL} (${p}) sans son image ${g}`); break; }
        }
      }
      for (let t = 0; t < L.pas.length; t++) if (L.pas[t ^ 1][0] !== -L.pas[t][0] || L.pas[t ^ 1][1] !== -L.pas[t][1]) faux.push(`${nom} : trappes ${t} mal appariées`);
      const nd = N <= 9 ? 2 : N <= 11 ? 4 : 8;
      if (ens(L.dep).size !== nd || L.dep.length !== nd) faux.push(`${nom} : ${L.dep.length} départs`);
      for (const d of L.dep) {
        if (!d[0] && !d[1]) faux.push(`${nom} : départ sur la dalle`);
        if (L.pasCase[O.indiceCase(L, d[0], d[1])] >= 0) faux.push(`${nom} : départ sur une trappe`);
      }
      // Toutes les places des murs mobiles, groupe par groupe : 0 (départ), 1 (arrivée), 2 (à mi-chemin).
      const NC = N * N;
      for (let combi = 0; combi < 3 ** L.G; combi++) {
        configs++;
        const etat = [];
        for (let g = 0, x = combi; g < L.G; g++, x = Math.trunc(x / 3)) etat.push(x % 3);
        const e = { wp: L.mg.map((g) => (etat[g] === 0 ? 0 : etat[g] === 1 ? 1000 : 500)) };
        const dist = new Array(NC).fill(-1), file = [O.indiceCase(L, 0, 0)];
        dist[file[0]] = 0;
        for (let i = 0; i < file.length; i++) {
          const w = file[i], u = (w % N) - h, v = Math.trunc(w / N) - h;
          for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nu = u + du, nv = v + dv;
            if (nu < -h || nu > h || nv < -h || nv > h) continue;
            if (O.bordFerme(e, L, O.idBord(L, 2 * u + du, 2 * v + dv))) continue;
            const n2 = O.indiceCase(L, nu, nv);
            if (dist[n2] < 0) { dist[n2] = dist[w] + 1; file.push(n2); }
          }
        }
        if (file.length !== NC) { faux.push(`${nom} : ${NC - file.length} cases enfermées (murs ${etat.join('')})`); continue; }
        const dd = new Set(L.dep.map((d) => dist[O.indiceCase(L, d[0], d[1])]));
        if (dd.size !== 1) faux.push(`${nom} : départs à des distances différentes du centre (${[...dd]})`);
      }
    }
    if (faux.length) probleme('labyrinthes', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`labyrinthes : ${O.CARTES.length} labyrinthes à 9, 11 et 13 cases, symétriques, jamais d'enfermement (${configs} places des murs mobiles essayées), départs équivalents`);
  }

  // Parties entre robots forts (ils chargent beaucoup) : à chaque tick, personne dans un mur, aucun passage à
  // travers un mur (hors passage secret), aucun coup à travers un mur, scarabées au sol hors des murs et des
  // trappes, scarabées apparus loin des explorateurs ; aucun robot immobile longtemps.
  {
    const faux = [];
    let ticks = 0, coups = 0, coince = 0;
    const MODES = [['chacun8', 'dedale'], ['chacun4', 'colonnade'], ['duel', 'sanctuaire'], ['equipes', 'obelisques'], ['duos', 'galeries'], ['chacun8', 'urnes']];
    for (let m = 0; m < MODES.length; m++) {
      const [mode, carte] = MODES[m], n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(simR, 900 + m, { mode, carte, camps: n, ctl: new Array(n).fill(3) });
      const e = s.etat;
      e.nm = 1;
      const immobile = new Array(n).fill(0), garde = [];
      let vus = 0;
      while (!s.resultat && s.k() < 3000) {
        const L = O.lab(e), avant = { wp: e.wp.slice() }, cases = [], svAvant = e.sv.slice();
        for (let c = 0; c < n; c++) cases.push([O.caseDe(L, e.px[c]), O.caseDe(L, e.py[c]), e.px[c], e.py[c]]);
        s.avancer([]);
        if (e.ph !== 1) continue;
        ticks++;
        const nouveaux = e.ev.filter((v) => v[0] > vus);
        if (e.ev.length) vus = e.ev[e.ev.length - 1][0];
        const teleporte = new Set(nouveaux.filter((v) => v[2] === EV.PASSAGE).map((v) => v[3]));
        for (let c = 0; c < n; c++) {
          if (O.dansMur(e, L, e.px[c], e.py[c], O.PR - 40)) faux.push(`${carte} : explorateur ${c} dans un mur`);
          // Le chemin du centre pendant le tick ne passe jamais dans un mur : deux centres hors des murs (à un
          // rayon au moins) reliés par moins de 50 cm restent à plus de 10 cm de tout mur, sauf à travers lui.
          const [, , x0, y0] = cases[c];
          if (!teleporte.has(c)) {
            for (let t = 1; t < 8; t++) {
              const x = x0 + Math.trunc((e.px[c] - x0) * t / 8), y = y0 + Math.trunc((e.py[c] - y0) * t / 8);
              if (O.dansMur(e, L, x, y, 100) && (avant.wp === e.wp || O.dansMur(Object.assign({}, e, { wp: avant.wp }), L, x, y, 100))) { faux.push(`${carte} : explorateur ${c} traverse un mur en (${x}, ${y})`); break; }
            }
          }
          // Robot immobile : il ne bouge pas de plus de 20 cm en 4 s, hors culbute.
          if (garde[c] === undefined || s.k() % 20 === 0) {
            if (garde[c] && Math.abs(e.px[c] - garde[c][0]) + Math.abs(e.py[c] - garde[c][1]) < 200 && !O.enCulbute(e, c, tick(e))) immobile[c] += 20; else immobile[c] = 0;
            garde[c] = [e.px[c], e.py[c]];
            if (immobile[c] >= 80) { coince++; immobile[c] = 0; }
          }
        }
        for (const v of nouveaux) {
          if (v[2] === EV.CHOC || v[2] === EV.DOUBLE) {
            coups++;
            // Le coup se joue avant les trappes : si l'un des deux a pris un passage secret juste après, on
            // regarde où ils étaient au début du tick.
            const [, , ax, ay] = cases[v[3]], [, , bx, by] = cases[v[4]];
            const vu = teleporte.has(v[3]) || teleporte.has(v[4]) ? O.vue(e, L, ax, ay, bx, by, 1) : O.vue(e, L, e.px[v[3]], e.py[v[3]], e.px[v[4]], e.py[v[4]], 1);
            if (!vu) faux.push(`${carte} : coup à travers un mur`);
          }
        }
        // Scarabées apparus (places passées de libre à posé : les lâchés passent par le vol).
        for (let i = 0; i < O.POOL; i++) {
          if (svAvant[i] !== 0 || e.sv[i] !== 1) continue;
          for (let c = 0; c < n; c++) {
            const dx = e.sx[i] - e.px[c], dy = e.sy[i] - e.py[c];
            if (dx * dx + dy * dy < O.LOIN * O.LOIN) faux.push(`${carte} : scarabée apparu à ${Math.round(Math.sqrt(dx * dx + dy * dy))} d'un explorateur`);
          }
        }
        for (let i = 0; i < O.POOL; i++) {
          if (e.sv[i] !== 1) continue;
          if (O.dansMur(e, L, e.sx[i], e.sy[i], 150)) faux.push(`${carte} : scarabée dans un mur`);
          if (O.trappeSous(L, e.sx[i], e.sy[i]) >= 0) faux.push(`${carte} : scarabée sur une trappe`);
        }
        if (faux.length > 20) break;
      }
      if (!s.resultat) faux.push(`${carte} : la manche ne finit pas`);
    }
    if (faux.length) probleme('murs et coups', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else if (coince > 2) probleme('robots coincés', `${coince} fois un robot immobile 4 s`);
    else ok(`murs et coups : ${ticks} ticks entre robots forts, ${coups} coups, personne dans un mur ni à travers, scarabées hors des murs et des trappes ; robots immobiles 4 s : ${coince} fois`);
  }

  // Chemins des robots : sur chaque labyrinthe, un robot moyen seul (les autres, de vrais joueurs immobiles à
  // leur départ) ramasse des scarabées dans les 30 premières secondes, murs mobiles, dalle et passages compris.
  {
    const lents = [];
    let pire = 1e9;
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const ctl = new Array(n).fill(0);
        ctl[n - 1] = 2;
        const s = new TR.Simulation(simR, 31 + n, { mode, carte, camps: n, ctl }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        const t0 = e.t0;
        while (tick(e) - t0 < 600) s.avancer([]);
        if (e.pk[n - 1] < pire) pire = e.pk[n - 1];
        if (e.pk[n - 1] < 6) lents.push(`${carte} à ${n} : ${e.pk[n - 1]} ramassés`);
      }
    }
    if (lents.length) probleme('chemins', lents.join(' ; '));
    else ok(`chemins : sur chaque labyrinthe, un robot moyen seul ramasse au moins ${pire} scarabées en 30 s`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour (une manche par partie, labyrinthe tiré
  // de la graine).
  for (const [mode, parties] of [['duel', 80], ['chacun4', 60], ['chacun8', 48], ['equipes', 40], ['duos', 40]]) {
    const n = sim.modes[mode].equipes.length, gains = [];
    let nuls = 0;
    for (let g = 1; g <= parties; g++) {
      const s = new TR.Simulation(simR, g * 104729, { mode, camps: n, ctl: new Array(n).fill(2) });
      s.etat.nm = 1;
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      const r = s.resultat.gagnant;
      if (r < 0) nuls++; else gains[r] = (gains[r] || 0) + 1;
    }
    const nt = Math.max(...sim.modes[mode].equipes) + 1, juste = (parties - nuls) / nt;
    const liste = Array.from({ length: nt }, (_, t) => gains[t] || 0), max = Math.max(...liste);
    if (max > juste * 2.2) probleme(`équité (${mode})`, `victoires ${liste.join(', ')} sur ${parties}`);
    else ok(`équité (${mode}) : victoires ${liste.join(', ')} sur ${parties} manches (nuls ${nuls})`);
  }

  // Robots : les forts battent les faibles (en duel, une manche).
  for (const [a, b, min] of [[3, 1, 48], [3, 2, 36], [2, 1, 40]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(simR, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      s.etat.nm = 1;
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} manches sur 60 contre le ${nom[b]}`);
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
        const s = new TR.Simulation(simR, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
      }
      if (!gagnes) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné par le robot le plus fort (20 essais au plus)');
  }

  // Difficulté (peu de graines ; la mesure complète est dans outils/sim.mjs niveaux) : le joueur remplacé par
  // un robot de force 2 gagne souvent les niveaux 1 à 5 ; un robot de force 3 ni toujours ni jamais les
  // niveaux 16 à 20.
  {
    const faux = [], lignes = [];
    const taux = (niv, f, N) => {
      const L = O.NIVEAUX[niv - 1];
      let g = 0;
      for (let i = 1; i <= N; i++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(simR, i * 104729 + niv, { niv, camps: L.n, ctl });
        s.etat.fo[0] = f;
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat.gagnant === s.etat.eq[0]) g++;
      }
      return Math.round(g * 100 / N);
    };
    for (let niv = 1; niv <= 5; niv++) { const t = taux(niv, 2, 16); lignes.push(`${niv}:${t}`); if (t < 45) faux.push(`niveau ${niv} : ${t} % (force 2)`); }
    for (let niv = 16; niv <= 20; niv++) { const t = taux(niv, 3, 16); lignes.push(`${niv}:${t}`); if (t < 20 || t > 85) faux.push(`niveau ${niv} : ${t} % (force 3)`); }
    if (faux.length) probleme('difficulté', faux.join(' ; '));
    else ok(`difficulté (16 graines) : niveaux 1 à 5 en force 2, 16 à 20 en force 3 : ${lignes.join(' ')} %`);
  }
}
