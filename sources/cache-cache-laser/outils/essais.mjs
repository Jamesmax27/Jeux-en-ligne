// Cache-Cache Laser : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent une manche où tous les joueurs sont de vrais joueurs immobiles, sans fin au
// chrono, les placent à la main, puis font avancer le temps (avec de vrais ordres). Les derniers font jouer des
// robots : labyrinthes, départ, chemins, équité par place, forces, carrière.
import { reveleMin, touchesAuDepart } from './depart.mjs';
export default async function essais({ TR, sim, ok, probleme, jouer }) {
  const O = sim.outils, EV = O.EV;

  // Une manche en cours, sans fin au chrono ; tous de vrais joueurs (aucun robot ne bouge).
  function manche(mode, carte = 'piliers') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return s;
  }
  // Place le joueur c au centre de la case de grille (fx, fy), regard (gx, gy).
  function placer(e, c, x, y, gx = 1, gy = 0) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.gx[c] = gx; e.gy[c] = gy; }
  // Range tous les joueurs hors de la scène (chacun dans un coin de pièce, loin de l'essai) : on les sort du jeu.
  function sortir(e, garder) { for (let c = 0; c < e.nc; c++) if (!garder.includes(c)) { e.vi[c] = 0; } }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const grille = (e) => O.grilleDe(e.ca, e.N);
  // Une ligne droite libre de cloisons, horizontale, d'au moins `long` mm : renvoie [x0, y, x1] (centres de cases).
  function couloir(e, long) {
    const G = grille(e);
    for (let fy = 2; fy < G.NF - 2; fy++) {
      let debut = -1;
      for (let fx = 1; fx < G.NF - 1; fx++) {
        if (G.sur[fy * G.NF + fx]) { if (debut < 0) debut = fx; if ((fx - debut) * O.CASE >= long) return [O.centreCase(G, debut, fy)[0], O.centreCase(G, 0, fy)[1], O.centreCase(G, fx, fy)[0]]; }
        else debut = -1;
      }
    }
    return null;
  }

  // Tir droit devant : le rayon part dans le sens de la dernière marche ; il touche l'adversaire devant, pas
  // celui qui est derrière, ni celui qui est trop à côté de l'axe.
  {
    const s = manche('chacun4'), e = s.etat;
    const l = couloir(e, 4000);
    if (!l) probleme('tir droit devant', 'aucun couloir de 4 m pour l\'essai');
    else {
      const [x0, y] = l;
      sortir(e, [0, 1, 2]);
      placer(e, 0, x0 + 1500, y, -1, 0);   // regarde vers la gauche…
      placer(e, 1, x0 + 1500 + 2500, y);  // …l'adversaire 1 est à droite (derrière)
      placer(e, 2, x0 - 100000, y);       // le 2 est hors de l'arène, loin : on le sort
      e.vi[2] = 0;
      attendre(s, 2, [o(0, 2)]);
      const rate = e.vi[1] === 1 && e.nv[0] === 1;
      // Il marche un pas vers la droite : son regard tourne, il tire, il touche.
      attendre(s, 1, [o(0, 1, 100, 0)]);
      attendre(s, 1, [o(0, 1, 0, 0)]);
      attendre(s, O.RECHARGE + 1);
      attendre(s, 2, [o(0, 2)]);
      const touche = e.vi[1] === 0 && e.th[0] === 1;
      if (!rate) probleme('tir droit devant', 'un adversaire placé derrière le tireur est touché');
      else if (!touche) probleme('tir droit devant', 'après un pas vers lui, le tir ne touche pas l\'adversaire en face');
      else ok('tir droit devant : le rayon suit la dernière marche (derrière : raté ; en face : touché)');
    }
  }

  // Visée assistée : petite tolérance (rayon épais, petite aide), mais pas au-delà de 22,5° de l'axe.
  {
    const s = manche('chacun4', 'galeries'), e = s.etat, G = grille(e);
    // Une pièce assez grande : on cherche deux points sûrs qui se voient, l'un à 3 m sur la diagonale proche.
    let essai = null;
    for (let fy = 2; fy < G.NF - 2 && !essai; fy++) for (let fx = 2; fx < G.NF - 8 && !essai; fx++) {
      const a = O.centreCase(G, fx, fy);
      const b = [a[0] + 3000, a[1] + 900], c2 = [a[0] + 3000, a[1] + 1700];
      if (!G.sur[fy * G.NF + fx]) continue;
      const cb = O.caseDe(G, b[0], b[1]), cc = O.caseDe(G, c2[0], c2[1]);
      if (!G.sur[cb[1] * G.NF + cb[0]] || !G.sur[cc[1] * G.NF + cc[0]]) continue;
      if (O.voit(G, a[0], a[1], b[0], b[1]) && O.voit(G, a[0], a[1], c2[0], c2[1])) essai = [a, b, c2];
    }
    if (!essai) probleme('visée assistée', 'aucune place pour l\'essai');
    else {
      sortir(e, [0, 1]);
      placer(e, 0, essai[0][0], essai[0][1], 1, 0);
      placer(e, 1, essai[1][0], essai[1][1]);   // à 17° de l'axe, 0,9 m sur le côté : accroché
      attendre(s, 2, [o(0, 2)]);
      const pres = e.vi[1] === 0;
      const s2 = manche('chacun4', 'galeries'), e2 = s2.etat;
      sortir(e2, [0, 1]);
      placer(e2, 0, essai[0][0], essai[0][1], 1, 0);
      placer(e2, 1, essai[2][0], essai[2][1]);  // à 30° de l'axe : raté
      attendre(s2, 2, [o(0, 2)]);
      const loin = e2.vi[1] === 1;
      if (!pres) probleme('visée assistée', 'un adversaire à 17° de l\'axe, à 3 m, n\'est pas touché');
      else if (!loin) probleme('visée assistée', 'un adversaire à 30° de l\'axe est touché');
      else ok('visée assistée : touché à 17° de l\'axe, raté à 30°');
    }
  }

  // Recharge : un deuxième tir avant RECHARGE ticks ne part pas.
  {
    const s = manche('duel'), e = s.etat;
    attendre(s, 1, [o(0, 2)]);
    attendre(s, 3, [o(0, 2)]);
    const avant = e.ns[0];
    attendre(s, O.RECHARGE);
    attendre(s, 1, [o(0, 2)]);
    if (avant !== 1) probleme('recharge', `${avant} tirs partis en 4 ticks`);
    else if (e.ns[0] !== 2) probleme('recharge', 'le tir ne revient pas après la recharge');
    else ok(`recharge : un tir toutes les ${(O.RECHARGE * 50 / 1000).toFixed(2).replace('.', ',')} s`);
  }

  // Pas de rebond : un tir dans une cloison s'arrête sur elle (le bout du rayon est dans la cloison ou contre elle).
  {
    const s = manche('duel'), e = s.etat, G = grille(e);
    sortir(e, [0]);
    attendre(s, 1, [o(0, 2)]);
    const t = evenements(e, EV.TIR).pop();
    const fin = t ? O.caseDe(G, t[4], t[5]) : null;
    let contre = false;
    if (fin) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (O.murEn(G, fin[0] + dx, fin[1] + dy)) contre = true;
    if (!t) probleme('pas de rebond', 'aucun tir');
    else if (!contre) probleme('pas de rebond', `le rayon finit loin de toute cloison (${t[4]}, ${t[5]})`);
    else ok('pas de rebond : le rayon s\'arrête sur la première cloison');
  }

  // Une touche met hors jeu jusqu'à la fin de la manche : plus de marche ni de tir ; de retour à la manche
  // suivante.
  {
    const s = manche('chacun4'), e = s.etat;
    const l = couloir(e, 3000);
    const [x0, y] = l;
    sortir(e, [0, 1]);
    placer(e, 0, x0, y, 1, 0);
    placer(e, 1, x0 + 2500, y);
    attendre(s, 1, [o(0, 2)]);
    const sorti = e.vi[1] === 0, px = e.px[1];
    attendre(s, 5, [o(1, 1, -100, 0), o(1, 2)]);
    const immobile = e.px[1] === px && e.ns[1] === 0;
    // Fin de manche (il ne reste qu'un joueur) puis manche suivante.
    while (e.ph !== 1 && !s.resultat || e.man === 0) { s.avancer([]); if (s.k() > 5000) break; }
    if (!sorti) probleme('hors jeu', 'le joueur touché reste en jeu');
    else if (!immobile) probleme('hors jeu', 'le joueur touché bouge ou tire encore');
    else if (e.man !== 1 || !e.vi[1]) probleme('hors jeu', 'le joueur touché ne revient pas à la manche suivante');
    else ok('hors jeu : le joueur touché ne bouge ni ne tire plus jusqu\'à la manche suivante, où il revient');
  }

  // Le dernier en jeu gagne la manche ; les autres sont classés dans l'ordre inverse de leur sortie.
  {
    const s = manche('chacun4'), e = s.etat;
    for (const c of [3, 1, 2]) { e.vi[c] = 0; e.ro[c] = ++e.el; s.avancer([]); }
    // e.vi[0] seul : la manche finit au pas suivant.
    let n = 0; while (e.ph === 1 && n++ < 5) s.avancer([]);
    const p = e.rp.slice(0, 4);
    if (e.ph !== 2) probleme('dernier en jeu', 'la manche continue avec un seul joueur en jeu');
    else if (!(p[0] === 3 * O.RANG_POINTS && p[2] === 2 * O.RANG_POINTS && p[1] === O.RANG_POINTS && p[3] === 0)) probleme('dernier en jeu', `trophées ${p.join('/')}`);
    else ok(`dernier en jeu : il gagne la manche ; trophées ${p.join('/')} (sorti le premier : 0)`);
  }

  // Au chrono : les joueurs encore en jeu sont classés par leurs touches de la manche.
  {
    const s = manche('chacun4'), e = s.etat;
    e.tc[0] = 0; e.tc[1] = 2; e.tc[2] = 1; e.ms[0] = 0; e.ms[1] = 2; e.ms[2] = 1;
    e.vi[3] = 0; e.ro[3] = ++e.el;
    e.tE = e.k + 2;
    attendre(s, 3);
    const p = e.rp.slice(0, 4);
    if (e.ph !== 2) probleme('au chrono', 'la manche ne finit pas au bout du temps');
    else if (!(p[1] > p[2] && p[2] > p[0] && p[0] > p[3])) probleme('au chrono', `trophées ${p.join('/')} pour des touches 0/2/1 et un joueur sorti`);
    else ok(`au chrono : les joueurs en jeu classés par touches (trophées ${p.join('/')})`);
  }

  // Coéquipiers : jamais touchés par un tir de leur équipe ; le rayon les traverse.
  {
    const s = manche('equipes'), e = s.etat;
    const l = couloir(e, 4500);
    const [x0, y] = l;
    // 0 et 1 sont de la même équipe ; 4 est adverse.
    sortir(e, [0, 1, 4]);
    placer(e, 0, x0, y, 1, 0);
    placer(e, 1, x0 + 1600, y);
    placer(e, 4, x0 + 3800, y);
    attendre(s, 1, [o(0, 2)]);
    if (e.vi[1] !== 1) probleme('coéquipiers', 'un tir touche un coéquipier');
    else if (e.vi[4] !== 0) probleme('coéquipiers', 'le rayon s\'arrête sur le coéquipier au lieu de toucher l\'adversaire derrière lui');
    else ok('coéquipiers : jamais touchés ; le rayon les traverse');
  }

  // Vue limitée : les cloisons cachent ; la vue est la même dans les deux sens (A voit B ⇔ B voit A) ;
  // l'équipe partage ce que voit chacun de ses joueurs.
  {
    let asym = 0, total = 0, cachees = 0;
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const G = O.grilleDe(ca, 11), sures = [];
      for (let i = 0; i < G.NF * G.NF; i++) if (G.sur[i]) sures.push(i);
      let a = 12345 + ca;
      const h = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a; };
      for (let i = 0; i < 400; i++) {
        const p = sures[h() % sures.length], q = sures[h() % sures.length];
        const P = O.centreCase(G, p % G.NF, Math.floor(p / G.NF)), Q = O.centreCase(G, q % G.NF, Math.floor(q / G.NF));
        const dx = (h() % 401) - 200, dy = (h() % 401) - 200;
        const ab = O.voit(G, P[0] + dx, P[1] + dy, Q[0], Q[1]), ba = O.voit(G, Q[0], Q[1], P[0] + dx, P[1] + dy);
        total++; if (ab !== ba) asym++; if (!ab) cachees++;
      }
    }
    const s = manche('equipes'), e = s.etat;
    const l = couloir(e, 3000), [x0, y] = l;
    sortir(e, [0, 1, 4]);
    placer(e, 0, x0, y); placer(e, 4, x0 + 2500, y);
    // Le coéquipier 1 est loin (là où il ne voit pas l'adversaire 4) : l'équipe voit quand même 4, grâce à 0.
    const G = grille(e);
    let loin = null;
    for (let i = 0; i < G.NF * G.NF && !loin; i++) if (G.sur[i]) { const P = O.centreCase(G, i % G.NF, Math.floor(i / G.NF)); if (!O.voit(G, P[0], P[1], x0 + 2500, y)) loin = P; }
    placer(e, 1, loin[0], loin[1]);
    s.avancer([]);
    const vu0 = (e.lv[0] >> 4) & 1, vu1 = (e.lv[1] >> 4) & 1, equipe = (e.vu[e.eq[0]] >> 4) & 1;
    if (asym) probleme('vue', `${asym} vues sur ${total} ne sont pas les mêmes dans les deux sens`);
    else if (cachees === 0 || cachees === total) probleme('vue', 'les cloisons ne cachent rien (ou tout)');
    else if (!vu0 || vu1 || !equipe) probleme('vue', `vue de l'équipe : 0 voit ${vu0}, 1 voit ${vu1}, équipe ${equipe}`);
    else ok(`vue : la même dans les deux sens (${total} paires, ${cachees} cachées par les cloisons), partagée par l'équipe`);
  }

  // Les robots ne savent que ce que voit leur équipe : déplacer un adversaire caché ne change rien à leurs ordres.
  {
    let pareil = 0, essais = 0;
    for (let g = 1; g <= 24; g++) {
      const cfg = TR.configMode(sim, { mode: g % 2 ? 'chacun8' : 'equipes', niveau: 3 }, 0, g);
      cfg.ctl = cfg.ctl.map(() => 3);
      const s = new TR.Simulation(sim, g * 101, cfg);
      while (s.k() < 90 + 7 * g) s.avancer([]);
      const e = s.etat;
      if (e.ph !== 1) continue;
      const G = grille(e);
      for (let c = 0; c < e.nc; c++) {
        if (!e.vi[c]) continue;
        // Un adversaire que l'équipe de c ne voit pas.
        let cache = -1;
        for (let x = 0; x < e.nc; x++) if (x !== c && e.vi[x] && e.eq[x] !== e.eq[c] && !((e.vu[e.eq[c]] >> x) & 1)) { cache = x; break; }
        if (cache < 0) continue;
        // Une autre place, elle aussi cachée de toute l'équipe de c, loin.
        let ailleurs = null;
        for (let i = 0; i < 400 && !ailleurs; i++) {
          const j = (i * 97 + c * 13) % (G.NF * G.NF);
          if (!G.sur[j]) continue;
          const P = O.centreCase(G, j % G.NF, Math.floor(j / G.NF));
          let vu = false;
          for (let m = 0; m < e.nc; m++) if (e.vi[m] && e.eq[m] === e.eq[c] && O.voit(G, e.px[m], e.py[m], P[0], P[1])) vu = true;
          if (!vu) ailleurs = P;
        }
        if (!ailleurs) continue;
        const a1 = JSON.parse(JSON.stringify(e)), a2 = JSON.parse(JSON.stringify(e));
        a2.px[cache] = ailleurs[0]; a2.py[cache] = ailleurs[1];
        const r1 = JSON.stringify(sim.bot(a1, c, 3, TR.aleaDe(a1))), r2 = JSON.stringify(sim.bot(a2, c, 3, TR.aleaDe(a2)));
        essais++;
        // Les souvenirs du robot ne doivent pas changer non plus.
        const m1 = JSON.stringify([a1.rmx[c], a1.rmy[c], a1.rmk[c], a1.rex[c], a1.rey[c]]), m2 = JSON.stringify([a2.rmx[c], a2.rmy[c], a2.rmk[c], a2.rex[c], a2.rey[c]]);
        if (r1 === r2 && m1 === m2) pareil++;
      }
    }
    if (essais < 10) probleme('robots', `trop peu de cas (${essais})`);
    else if (pareil !== essais) probleme('robots', `${essais - pareil} robots sur ${essais} changent d'avis quand un adversaire caché bouge`);
    else ok(`robots : ils ne savent que ce que voit leur équipe (${essais} cas, un adversaire caché déplacé : mêmes ordres)`);
  }

  // Les 8 labyrinthes : symétriques par quart de tour (et par miroir), toutes les pièces libres atteignables,
  // places de départ libres et hors de vue l'une de l'autre au « Partez ».
  {
    const fautes = [];
    const PAIRES = { 9: [], 11: [] };
    for (const l of [[0, 4], [0, 2, 4, 6], [0, 3, 5]]) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) PAIRES[9].push([l[i], l[j]]);
    for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) PAIRES[11].push([i, j]);
    for (let ca = 0; ca < O.CARTES.length; ca++) for (const N of [9, 11]) {
      const G = O.grilleDe(ca, N), NF = G.NF;
      for (let y = 0; y < NF; y++) for (let x = 0; x < NF; x++) {
        const m = G.mur[y * NF + x];
        if (G.mur[x * NF + (NF - 1 - y)] !== m || G.mur[y * NF + (NF - 1 - x)] !== m) { fautes.push(`${O.CARTES[ca]} ${N} : pas symétrique`); y = NF; break; }
      }
      const libres = [];
      for (let v = -N + 1; v < N; v += 2) for (let u = -N + 1; u < N; u += 2) if (G.sur[2 * (v + N) * NF + 2 * (u + N)]) libres.push(1);
      if (libres.length !== G.pieces.length / 2) fautes.push(`${O.CARTES[ca]} ${N} : ${libres.length - G.pieces.length / 2} pièces hors d'atteinte`);
      const pl = []; for (let i = 0; i < 8; i++) pl.push(O.placeAnneau(ca, N, i));
      for (const p of pl) { const c = O.caseDe(G, p[0], p[1]); if (!G.sur[c[1] * NF + c[0]]) fautes.push(`${O.CARTES[ca]} ${N} : départ dans une cloison`); }
      for (const [i, j] of PAIRES[N]) if (O.voit(G, pl[i][0], pl[i][1], pl[j][0], pl[j][1])) fautes.push(`${O.CARTES[ca]} ${N} : les places ${i} et ${j} se voient`);
    }
    // Au « Partez » d'une vraie partie à 8 et à 4 : personne ne voit d'adversaire.
    for (const mode of ['chacun8', 'chacun4', 'duel', 'equipes', 'duos']) for (const carte of O.CARTES) {
      const n = sim.modes[mode].equipes.length;
      const s = new TR.Simulation(sim, 7, { mode, carte, camps: n, ctl: new Array(n).fill(2) });
      while (s.etat.ph !== 1) s.avancer([]);
      const e = s.etat;
      for (let c = 0; c < e.nc; c++) if (e.vu[e.eq[c]]) { fautes.push(`${mode} ${carte} : un adversaire en vue au départ`); break; }
    }
    if (fautes.length) probleme('labyrinthes', fautes.slice(0, 4).join(' ; '));
    else ok(`labyrinthes : ${O.CARTES.length} plans symétriques par quart de tour, toutes les pièces atteignables, départs libres et hors de vue au « Partez »`);
  }

  // Pas de face-à-face dès le « Partez » : deux joueurs qui partent ensemble doivent marcher au moins 3 m
  // chacun avant de pouvoir se voir (chaque plan, 9 et 11 pièces), et, entre robots faciles, peu de touches
  // dans les 3 premières secondes d'une manche (au plus 15 %, à 2, à 4 et à 8).
  {
    const fautes = [], mins = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) for (const N of [9, 11]) {
      const r = reveleMin(O, ca, N);
      mins.push(r.min);
      if (r.min < 3) fautes.push(`${O.CARTES[ca]} ${N} : les places ${r.ou.join(' et ')} se voient après ${r.min} m`);
    }
    const mesures = [];
    for (const mode of ['duel', 'chacun4', 'chacun8']) {
      const r = touchesAuDepart(TR, sim, mode, { graines: 16, force: 2 });
      mesures.push(`${mode} ${Math.round(r.avant3 * 100)} % (1re touche : médiane ${r.mediane.toFixed(1)} s)`);
      if (r.avant3 > 0.15) fautes.push(`${mode} : ${Math.round(r.avant3 * 100)} % des touches avant 3 s`);
    }
    if (fautes.length) probleme('départ', fautes.slice(0, 4).join(' ; '));
    else ok(`départ : au moins ${Math.min(...mins)} m de marche avant de voir un adversaire ; touches avant 3 s : ${mesures.join(', ')}`);
  }

  // Robots jamais coincés : en partie, un robot en jeu ne reste pas plus de 8 s sur place (pauses comprises).
  {
    let coinces = 0, parties = 0;
    for (const mode of ['chacun8', 'equipes', 'duel']) for (let g = 1; g <= 8; g++) {
      const cfg = TR.configMode(sim, { mode, niveau: 1 + (g % 3), carte: O.CARTES[g % 8] }, 0, g);
      cfg.ctl = cfg.ctl.map((x, i) => 1 + ((i + g) % 3));
      const s = new TR.Simulation(sim, g * 977, cfg);
      const ref = [], depuis = [];
      parties++;
      while (!s.resultat && s.k() < 6000) {
        s.avancer([]);
        const e = s.etat;
        for (let c = 0; c < e.nc; c++) {
          if (e.ph !== 1 || !e.vi[c]) { depuis[c] = -1; continue; }
          if (depuis[c] === undefined || depuis[c] < 0) { ref[c] = [e.px[c], e.py[c]]; depuis[c] = e.k; continue; }
          const dx = e.px[c] - ref[c][0], dy = e.py[c] - ref[c][1];
          if (dx * dx + dy * dy > 600 * 600) { ref[c] = [e.px[c], e.py[c]]; depuis[c] = e.k; }
          else if (e.k - depuis[c] > 160) { coinces++; depuis[c] = -1; }
        }
      }
    }
    if (coinces) probleme('robots coincés', `${coinces} robots restés plus de 8 s sur place (${parties} parties)`);
    else ok(`robots : jamais coincés (${parties} parties, aucun robot immobile plus de 8 s)`);
  }

  // Équité : chaque place gagne autant que les autres entre robots égaux (duel, 4, 8, 4 contre 4, 4 équipes de 2).
  {
    const lignes = [], fautes = [];
    for (const [mode, N] of [['duel', 80], ['chacun4', 80], ['chacun8', 160], ['equipes', 60], ['duos', 64]]) {
      const eqs = sim.modes[mode].equipes, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0);
      let nuls = 0;
      for (let g = 1; g <= N; g++) {
        const cfg = TR.configMode(sim, { mode, niveau: 2, carte: O.CARTES[g % 8] }, 0, g * 31);
        cfg.ctl = cfg.ctl.map(() => 2);
        const r = jouer(g * 31, cfg).resultat;
        if (r.gagnant < 0) nuls++; else gains[r.gagnant]++;
      }
      const attendu = (N - nuls) / nt, ecart = Math.max(...gains.map((x) => Math.abs(x - attendu)));
      lignes.push(`${mode} ${gains.join('/')}${nuls ? ` (nuls ${nuls})` : ''}`);
      // Tolérance : trois écarts types du hasard (quelques dizaines de parties seulement ; 480 parties à 8 :
      // de 47 à 68 victoires par place pour 59 attendues, node sources/cache-cache-laser/outils/sim.mjs modes).
      if (ecart > Math.max(4, 3 * Math.sqrt(attendu * (1 - 1 / nt)))) fautes.push(`${mode} : ${gains.join('/')}`);
    }
    if (fautes.length) probleme('équité', fautes.join(' ; '));
    else ok(`équité par place (robots égaux) : ${lignes.join(', ')}`);
  }

  // Fort contre faible, en duel.
  {
    const res = [];
    for (const [a, b, mini] of [[3, 1, 0.8], [2, 1, 0.65], [3, 2, 0.5]]) {
      let g = 0;
      for (let i = 1; i <= 20; i++) for (const sens of [0, 1]) {
        const r = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] }).resultat;
        if (r.gagnant === (sens ? 1 : 0)) g++;
      }
      res.push([a, b, g, mini]);
    }
    const rate = res.filter(([, , g, mini]) => g < 40 * mini);
    if (rate.length) probleme('forces', rate.map(([a, b, g]) => `${a} contre ${b} : ${g}/40`).join(', '));
    else ok(`forces en duel : ${res.map(([a, b, g]) => `${a} contre ${b} ${g}/40`).join(', ')}`);
  }

  // Carrière : chaque niveau gagnable par le robot le plus fort à la place du joueur ; plancher et plafond de
  // difficulté pour un robot moyen (force 3) et facile (force 2), avec de la marge (peu de graines ici ;
  // la table complète : node sources/cache-cache-laser/outils/sim.mjs niveaux).
  {
    const G5 = 12, G3 = 24, fautes = [], table = [];
    const taux = (niv, f, n) => {
      const L = O.NIVEAUX[niv - 1];
      let g = 0;
      for (let i = 1; i <= n; i++) {
        const s = new TR.Simulation(sim, (i * 2246822519 + niv) >>> 0, { niv, ctl: new Array(L.n).fill(1) });
        s.etat.fo[0] = f;
        while (!s.resultat && s.k() < 20000) s.avancer([]);
        if (s.resultat.gagnant === s.etat.eq[0]) g++;
      }
      return g / n;
    };
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const t5 = taux(niv, 5, G5), t3 = taux(niv, 3, G3);
      table.push(`${niv}:${Math.round(t3 * 100)}`);
      if (t5 === 0) fautes.push(`niveau ${niv} jamais gagné par le plus fort`);
      if (niv <= 15 && t3 < 0.35) fautes.push(`niveau ${niv} trop dur (force 3 : ${Math.round(t3 * 100)} %)`);
      if (niv >= 16 && (t3 < 0.15 || t3 > 0.85)) fautes.push(`niveau ${niv} hors de la fourchette (force 3 : ${Math.round(t3 * 100)} %)`);
      if (niv <= 5) { const t2 = taux(niv, 2, G3); if (t2 < 0.42) fautes.push(`niveau ${niv} trop dur pour un débutant (force 2 : ${Math.round(t2 * 100)} %)`); }
    }
    if (fautes.length) probleme('carrière', fautes.join(' ; '));
    else ok(`carrière : chaque niveau gagné par le plus fort ; force 3 (en %) ${table.join(' ')}`);
  }
}
