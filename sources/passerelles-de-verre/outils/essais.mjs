// Passerelles de Verre : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent une manche où tous les funambules sont de vrais joueurs immobiles, sans fin de
// manche, posent un funambule sur une dalle choisie, puis font avancer le temps avec de vrais ordres. Les
// derniers font traverser des robots : chemins, passerelles symétriques, robots jamais coincés, durée des
// manches, équité, forces, carrière et difficulté.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;
  const { HAUT, DROITE, BAS, GAUCHE } = O;

  // Une manche en cours, sans chrono : tous les funambules sont de vrais joueurs immobiles, au balcon de départ.
  // Les évènements sont gardés au fur et à mesure (la simulation ne garde que les derniers).
  function manche(mode, carte, graine = 4242) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, graine, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return suivi(s);
  }
  function suivi(s) {
    let vu = s.etat.ne;
    const evs = [];
    return {
      s, e: s.etat, evs,
      pas(ordres = []) {
        s.avancer(ordres);
        for (const v of s.etat.ev) if (v[0] > vu) evs.push(v);
        vu = s.etat.ne;
      },
      attendre(n, ordres = []) { this.pas(ordres); for (let i = 1; i < n; i++) this.pas(); },
      de(type, a) { return evs.filter((v) => v[2] === type && (a === undefined || v[3] === a)); },
      tick() { return s.etat.k + 1; },
    };
  }
  let seq = 0;
  const o = (camp, d) => [camp, ++seq, 2, d];
  // Pose le funambule c sur la dalle i du chemin (−1 : le balcon), immobile.
  function poser(T, c, i) {
    const e = T.e;
    e.pi[c] = i; e.sf[c] = 0; e.tb[c] = 0; e.bf[c] = 0; e.ar[c] = 0;
    if (i > e.mx[c]) { e.mx[c] = i; e.mk[c] = e.k; }
  }
  // Direction vers une dalle piège voisine de la dalle i du chemin (0 si aucune).
  function versPiege(e, i) {
    for (let d = 1; d <= 4; d++) if (O.cibleDepuis(e, i, d) >= O.PIEGE) return d;
    return 0;
  }
  const xy = (e, q) => [q % e.W, Math.floor(q / e.W)];

  // Un appui, un saut : un ordre fait sauter d'une dalle en SAUT ticks ; un ordre donné en l'air est gardé
  // (un seul) et part à l'atterrissage ; les suivants sont oubliés.
  {
    const T = manche('duel', 'lanternes'), e = T.e;
    T.pas([o(0, HAUT)]);
    const enLAir = e.sf[0] > 0 && e.pi[0] === -1;
    T.attendre(O.SAUT);
    const un = e.pi[0], sauts1 = T.de(EV.SAUT, 0).length;
    // Deux ordres pendant le même saut : le premier est gardé, le second oublié.
    const d1 = O.directionVers(e, 0, 1), d2 = O.directionVers(e, 1, 2);
    T.pas([o(0, d1)]);
    T.pas([o(0, d2)]);
    T.pas([o(0, d2)]);
    T.attendre(2 * O.SAUT + 4);
    if (!enLAir || un !== 0 || sauts1 !== 1) probleme('un appui, un saut', `après un ordre : dalle ${un}, ${sauts1} saut(s)`);
    else if (e.pi[0] !== 2 || T.de(EV.SAUT, 0).length !== 3) probleme('un appui, un saut', `deux ordres pendant un saut : dalle ${e.pi[0]} (2 attendue), ${T.de(EV.SAUT, 0).length} sauts`);
    else ok(`un appui, un saut : ${O.SAUT * 50} ms par dalle ; un appui en l'air est gardé (un seul), le suivant oublié`);
  }

  // Dalle piège : elle casse, on tombe dans le filet, on rebondit et l'on revient au balcon de départ (jamais à
  // mi-chemin) ; la dalle cassée reste un trou jusqu'à la fin de la manche : on ne peut plus sauter dedans.
  {
    const T = manche('duel', 'lanternes'), e = T.e;
    let i = 6;
    while (!versPiege(e, i)) i++;
    poser(T, 0, i);
    const d = versPiege(e, i), q = O.cibleDepuis(e, i, d) - O.PIEGE;
    T.pas([o(0, d)]);
    T.attendre(O.SAUT + 1);
    const casse = T.de(EV.CASSE, 0)[0], trou = e.g[q];
    T.attendre(O.CHUTE + 2);
    const retour = T.de(EV.RETOUR, 0)[0], filet = T.de(EV.FILET, 0)[0];
    poser(T, 0, i);
    T.pas([o(0, d)]);
    T.attendre(O.SAUT + 2);
    const refus = T.de(EV.REFUS, 0)[0];
    if (!casse || casse[4] !== q || casse[5] !== 1 || trou !== -3) probleme('dalle piège', `casse ${JSON.stringify(casse)}, case ${q} = ${trou}`);
    else if (!filet || !retour || retour[1] - casse[1] !== O.CHUTE) probleme('dalle piège', `filet ${JSON.stringify(filet)}, retour ${JSON.stringify(retour)}`);
    else if (e.nrt[0] !== 1) probleme('dalle piège', `chutes comptées : ${e.nrt[0]}`);
    else if (!refus || refus[5] !== 2 || e.nrt[0] !== 1 || e.pi[0] !== i) probleme('dalle piège', `saut vers le trou : ${JSON.stringify(refus)}, chutes ${e.nrt[0]}`);
    else ok(`dalle piège : elle casse, chute de ${(O.CHUTE / 20).toFixed(1)} s dans le filet, retour au balcon de départ ; la dalle reste un trou (saut refusé)`);
  }

  // Une chute ramène toujours au départ, même tout près de l'arrivée (aucun point de passage).
  {
    const T = manche('duel', 'couronne'), e = T.e;
    let i = e.lp - 2;
    while (i > 0 && !versPiege(e, i)) i--;
    poser(T, 0, i);
    T.pas([o(0, versPiege(e, i))]);
    T.attendre(O.SAUT + O.CHUTE + 2);
    if (e.pi[0] !== -1 || !T.de(EV.RETOUR, 0).length) probleme('aucun point de passage', `après une chute sur la dalle ${i} de ${e.lp} : dalle ${e.pi[0]}`);
    else ok(`aucun point de passage : tombé à la dalle ${i + 1} sur ${e.lp}, on repart du balcon de départ`);
  }

  // Sauts refusés (rien ne se passe, aucune chute) : de côté ou en arrière depuis le balcon, au-delà du bord,
  // dans le vide entre deux poutres.
  {
    const T = manche('duel', 'jumelles'), e = T.e;
    T.pas([o(0, GAUCHE)]); T.pas([o(0, DROITE)]); T.pas([o(0, BAS)]);
    const balcon = T.de(EV.REFUS, 0).length === 3 && e.pi[0] === -1 && !T.de(EV.SAUT, 0).length;
    // Au bord : une dalle du chemin sur la première ou la dernière colonne.
    let bord = -1, dirBord = 0;
    for (let i = 0; i < e.lp && bord < 0; i++) {
      const [x] = xy(e, e.ch[i]);
      if (x === 0) { bord = i; dirBord = GAUCHE; } else if (x === e.W - 1) { bord = i; dirBord = DROITE; }
    }
    let r = 0;
    if (bord >= 0) { poser(T, 0, bord); r = T.de(EV.REFUS, 0).length; T.pas([o(0, dirBord)]); T.attendre(O.SAUT + 1); }
    // Le vide de la verrière (colonne du milieu des jumelles) : une dalle du chemin à côté.
    let pres = -1, dirVide = 0;
    for (let i = 0; i < e.lp && pres < 0; i++) {
      const [x, y] = xy(e, e.ch[i]);
      if (y >= 3 && y <= 10 && (x === e.cx - 1 || x === e.cx + 1)) { pres = i; dirVide = x < e.cx ? DROITE : GAUCHE; }
    }
    let r2 = 0;
    if (pres >= 0) { poser(T, 0, pres); r2 = T.de(EV.REFUS, 0).length; T.pas([o(0, dirVide)]); T.attendre(O.SAUT + 1); }
    if (!balcon) probleme('sauts refusés', 'depuis le balcon, un saut de côté ou en arrière n\'est pas refusé');
    else if (bord >= 0 && (T.de(EV.REFUS, 0).length <= r || e.pi[0] !== (pres >= 0 ? pres : bord))) probleme('sauts refusés', 'au bord, le saut vers l\'extérieur n\'est pas refusé');
    else if (pres >= 0 && T.de(EV.REFUS, 0).length <= r2) probleme('sauts refusés', 'le saut dans le vide de la verrière n\'est pas refusé');
    else if (T.de(EV.CASSE, 0).length || e.nrt[0]) probleme('sauts refusés', 'une chute sans dalle piège');
    else ok('sauts refusés : de côté ou en arrière depuis le balcon, au-delà du bord, dans le vide : rien ne se passe');
  }

  // Dalle foulée : la dalle sûre où quelqu'un pose le pied s'allume une seconde à sa couleur (le premier à la
  // fouler est retenu) ; une dalle cassée ne s'allume pas.
  {
    const T = manche('chacun4', 'lanternes'), e = T.e;
    poser(T, 1, 3);
    const d = O.directionVers(e, 3, 4);
    T.pas([o(1, d)]);
    T.attendre(O.SAUT);
    const k = T.tick() - 1, allume = e.li[4] - k, qui = e.lc[4], premier = e.pr[4];
    const pose = T.de(EV.POSE, 1).find((v) => v[4] === 4);
    poser(T, 2, 3);
    T.pas([o(2, d)]);
    T.attendre(O.SAUT);
    if (!pose || pose[5] !== 1 || allume < O.ALLUME - 2 || allume > O.ALLUME || qui !== 1 || premier !== 2) probleme('dalle foulée', `allumée ${allume} ticks par ${qui}, premier ${premier}`);
    else if (e.pr[4] !== 2 || T.de(EV.POSE, 2).find((v) => v[4] === 4)[5] !== 0 || e.lc[4] !== 2) probleme('dalle foulée', 'le second à fouler la dalle passe pour le premier');
    else ok(`dalle foulée : elle s'allume ${O.ALLUME / 20} s à la couleur de celui qui y pose le pied ; le premier à l'avoir foulée est retenu`);
  }

  // Pas de bousculade : deux funambules sur la même dalle, ou qui se croisent, ne se gênent jamais.
  {
    const T = manche('duel', 'lanternes'), e = T.e;
    poser(T, 0, 5); poser(T, 1, 6);
    T.pas([o(0, O.directionVers(e, 5, 6)), o(1, O.directionVers(e, 6, 5))]);
    T.attendre(O.SAUT + 1);
    const croise = e.pi[0] === 6 && e.pi[1] === 5;
    T.pas([o(0, O.directionVers(e, 6, 5))]);
    T.attendre(O.SAUT + 1);
    if (!croise || e.pi[0] !== 5 || e.pi[1] !== 5 || e.nrt[0] || e.nrt[1]) probleme('pas de bousculade', `dalles ${e.pi[0]} et ${e.pi[1]}`);
    else ok('pas de bousculade : les funambules se croisent et partagent une dalle sans se toucher');
  }

  // Rappel : toutes les RAPPEL ticks de manche, le chemin se rallume RAPPEL_DUREE ticks (jamais aux niveaux sans
  // rappel) ; le chemin est montré pendant le compte à rebours (VU ticks en ligne, durée du niveau en carrière).
  {
    const s = new TR.Simulation(sim, 31, { mode: 'duel', camps: 2, ctl: [0, 0] }), e = s.etat;
    let compte = 0;
    while (e.ph === 0) { s.avancer([]); compte++; }
    const t0 = e.t0, actifs = [];
    while (e.ph === 1 && e.k - t0 < 3 * O.RAPPEL + 40) { s.avancer([]); if (O.rappelActif(e, e.k)) actifs.push(e.k - t0); }
    const attendus = [];
    for (let r = 1; r <= 3; r++) for (let j = 0; j < O.RAPPEL_DUREE; j++) attendus.push(r * O.RAPPEL + j);
    const sans = new TR.Simulation(sim, 31, { niv: 1, camps: 2, ctl: [0, 1] }), f = sans.etat;
    while (f.ph === 0) sans.avancer([]);
    let rappelsSans = 0;
    while (f.ph === 1 && f.k - f.t0 < 2 * O.RAPPEL + 20) { sans.avancer([]); if (O.rappelActif(f, f.k)) rappelsSans++; }
    if (compte !== O.VU) probleme('chemin montré', `compte à rebours de ${compte} ticks en ligne (${O.VU} attendus)`);
    else if (actifs.join(',') !== attendus.join(',')) probleme('rappel', `rappel actif aux ticks ${actifs.slice(0, 20).join(',')}…`);
    else if (rappelsSans) probleme('rappel', 'un rappel au niveau 1 (sans rappel)');
    else ok(`chemin montré ${O.VU / 20} s avant chaque manche en ligne ; rappel toutes les ${O.RAPPEL / 20} s pendant ${O.RAPPEL_DUREE * 50} ms (aucun aux niveaux 1 et 2)`);
  }

  // Arrivée : depuis la dernière dalle, un saut vers l'avant ; la manche s'arrête 10 s après le premier arrivé,
  // ou 1,5 s après le dernier ; deux arrivées au même tick ont la même place.
  {
    const T = manche('chacun4', 'belvedere'), e = T.e, der = e.lp - 1;
    poser(T, 0, der); poser(T, 1, der);
    T.pas([o(0, HAUT), o(1, HAUT)]);
    T.attendre(O.SAUT + 1);
    const arr = T.de(EV.ARRIVEE);
    while (e.ph === 1 && e.k < arr[0][1] + O.APRES_PREMIER + 5) T.pas();
    const fin = T.de(EV.FIN_MANCHE)[0];
    const U = manche('duel', 'belvedere'), f = U.e;
    poser(U, 0, f.lp - 1); poser(U, 1, f.lp - 2);
    U.pas([o(0, HAUT), o(1, O.directionVers(f, f.lp - 2, f.lp - 1))]);
    U.attendre(O.SAUT + 1);
    U.pas([o(1, HAUT)]);
    U.attendre(O.SAUT + 2);
    const b = U.de(EV.ARRIVEE);
    while (f.ph === 1 && f.k < b[1][1] + 40) U.pas();
    const fin2 = U.de(EV.FIN_MANCHE)[0];
    if (arr.length !== 2 || arr[0][4] !== 1 || arr[1][4] !== 1) probleme('arrivée', `arrivées au même tick : ${JSON.stringify(arr)}`);
    else if (!fin || fin[1] !== arr[0][1] + O.APRES_PREMIER) probleme('arrivée', `fin au tick ${fin && fin[1]}, premier arrivé au tick ${arr[0][1]}`);
    else if (b.length !== 2 || b[0][4] !== 1 || b[1][4] !== 2) probleme('arrivée', `places ${JSON.stringify(b)}`);
    else if (!fin2 || fin2[1] !== b[1][1] + O.TOUS_ARRIVES) probleme('arrivée', `tous arrivés : fin au tick ${fin2 && fin2[1]}`);
    else ok(`arrivée : un saut vers l'avant depuis la dernière dalle ; fin ${O.APRES_PREMIER / 20} s après le premier, ${O.TOUS_ARRIVES / 20} s après le dernier ; même tick, même place`);
  }

  // Classement : les arrivés d'abord, puis la dalle la plus avancée de la manche (atteinte le plus tôt) ; à
  // égalité parfaite, la même place. En équipes, les places s'additionnent ; la plus petite somme gagne.
  {
    const T = manche('equipes', 'lanternes'), e = T.e, k = e.k;
    // 0 arrivé ; 1 et 2 à la dalle 9 (1 plus tôt) ; 3 et 4 à la dalle 4 au même tick ; 5 jamais parti ; 6 dalle 2 ; 7 dalle 7.
    e.ar[0] = k - 5; e.pi[0] = e.lp; e.pl[0] = 1; e.mx[0] = e.lp;
    const pos = [null, [9, k - 50], [9, k - 20], [4, k - 30], [4, k - 30], [-1, 0], [2, k - 10], [7, k - 40]];
    for (let c = 1; c < 8; c++) { e.pi[c] = pos[c][0]; e.mx[c] = pos[c][0]; e.mk[c] = pos[c][1]; }
    e.tE = T.tick();
    T.pas();
    const pl = e.pl.slice(0, 8).join(',');
    // Places : 0→1, 1→2, 2→3, 7→4, 3→5, 4→5, 6→7, 5→8. Équipe 0 (0,1,2,3) : 1+2+3+5 = 11 ; équipe 1 : 5+8+7+4 = 24.
    if (pl !== '1,2,3,5,5,8,7,4') probleme('classement', `places ${pl}`);
    else if (e.rb[0] !== 11 || e.rb[1] !== 24 || e.rp2[0] !== O.RANG_POINTS || e.rp2[1] !== 0) probleme('classement', `sommes ${e.rb[0]} et ${e.rb[1]}, trophées ${e.rp2[0]} et ${e.rp2[1]}`);
    else ok(`classement : arrivés, puis dalle la plus avancée (la plus tôt atteinte devant, égalité = même place) ; équipes : places additionnées, ${O.RANG_POINTS} trophées par équipe battue`);
  }

  // Chemins : il part de la dalle du milieu de la première rangée, avance d'une dalle à la fois (jamais vers le
  // départ), ne touche jamais une de ses dalles non voisines (une seule dalle sûre mène plus loin), atteint la
  // dernière rangée et serpente sur les côtés ; sa longueur suit le nombre de funambules ; nouveau à chaque manche.
  {
    const defauts = [], cotes = [], longs = { 2: [], 4: [], 8: [] };
    let hors = 0, total = 0;
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const P = O.PASSERELLES[ca];
      for (const n of [2, 4, 8]) {
        for (let g = 1; g <= 60; g++) {
          const e = { a: g * 7919 + ca * 31 + n, ca };
          const ch = O.tracer(e, TR.aleaDe(e), O.LONGUEURS[n]);
          total++;
          longs[n].push(ch.length);
          if (ch.length < O.LONGUEURS[n][0] || ch.length > O.LONGUEURS[n][1]) hors++;
          if (ch[0] !== P.cx) defauts.push(`${O.CARTES[ca]} : départ en ${ch[0]}`);
          if (Math.floor(ch[ch.length - 1] / P.W) !== P.L - 1) defauts.push(`${O.CARTES[ca]} : chemin qui n'atteint pas la dernière rangée`);
          let lat = 0;
          const cols = new Set();
          for (let i = 0; i < ch.length; i++) {
            const x = ch[i] % P.W, y = Math.floor(ch[i] / P.W);
            cols.add(x);
            if (!P.masque[ch[i]]) defauts.push(`${O.CARTES[ca]} : chemin dans le vide`);
            if (i) {
              const px = ch[i - 1] % P.W, py = Math.floor(ch[i - 1] / P.W);
              if (Math.abs(x - px) + Math.abs(y - py) !== 1 || y < py) defauts.push(`${O.CARTES[ca]} : pas ${i} irrégulier`);
              if (y === py) lat++;
            }
            for (let j = 0; j < i - 1; j++) {
              const qx = ch[j] % P.W, qy = Math.floor(ch[j] / P.W);
              if (Math.abs(x - qx) + Math.abs(y - qy) === 1) defauts.push(`${O.CARTES[ca]} : dalles ${j} et ${i} voisines`);
            }
          }
          cotes.push(cols.size);
          if (lat < 3) defauts.push(`${O.CARTES[ca]} : ${lat} pas de côté seulement`);
        }
      }
    }
    // Trois manches en ligne : trois chemins différents, sur trois passerelles différentes.
    const s = new TR.Simulation(sim, 99, { mode: 'chacun4', camps: 4, ctl: [2, 2, 2, 2] }), e = s.etat;
    const vus = [];
    while (!s.resultat && s.k() < 20000) { s.avancer([]); if (e.ph === 1 && vus.length === e.man) vus.push(e.ca + ':' + e.ch.slice(0, e.lp).join('.')); }
    const med = (l) => l.slice().sort((a, b) => a - b)[l.length >> 1];
    if (defauts.length) probleme('chemins', [...new Set(defauts)].slice(0, 4).join(' ; '));
    else if (hors > total / 50) probleme('chemins', `${hors} chemins sur ${total} hors de la longueur voulue`);
    else if (new Set(vus).size !== 3 || new Set(vus.map((v) => v.split(':')[0])).size !== 3) probleme('chemins', `manches en ligne : ${vus.length} chemins, ${new Set(vus).size} différents`);
    else ok(`chemins : ${total} tirés, réguliers, jamais collés à eux-mêmes, ${Math.min(...cotes)} à ${Math.max(...cotes)} colonnes parcourues ; longueur médiane ${med(longs[2])} dalles à 2, ${med(longs[4])} à 4, ${med(longs[8])} à 8 ; un chemin et une passerelle par manche`);
  }

  // Passerelles : huit formes symétriques (gauche-droite), au moins 5 dalles de front, jamais deux dalles seules
  // côte à côte ; une seule entrée (la dalle du milieu de la première rangée), la même pour tous ; elle mène à la
  // dernière rangée.
  {
    const defauts = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const P = O.PASSERELLES[ca], nom = O.CARTES[ca];
      let large = 0;
      for (let y = 0; y < P.L; y++) {
        let n = 0;
        for (let x = 0; x < P.W; x++) {
          if (P.masque[y * P.W + x] !== P.masque[y * P.W + P.W - 1 - x]) defauts.push(`${nom} : rangée ${y} non symétrique`);
          n += P.masque[y * P.W + x];
        }
        if (n > large) large = n;
        if (n < 3) defauts.push(`${nom} : rangée ${y} de ${n} dalles`);
      }
      if (P.W % 2 !== 1 || large < 5) defauts.push(`${nom} : ${large} dalles de front`);
      if (!P.masque[P.cx]) defauts.push(`${nom} : pas de dalle d'entrée`);
      const pc = O.plusCourt(P);
      if (Math.floor(pc[pc.length - 1] / P.W) !== P.L - 1) defauts.push(`${nom} : l'entrée ne mène pas au bout`);
    }
    if (defauts.length) probleme('passerelles', [...new Set(defauts)].join(' ; '));
    else ok(`passerelles : ${O.CARTES.length} formes symétriques de ${O.PASSERELLES.map((P) => P.W + '×' + P.L).join(', ')} dalles ; une seule entrée, la même pour tous`);
  }

  // Robots jamais coincés : sur chaque passerelle, à huit, chaque force finit par arriver (la fin de manche est
  // repoussée tant qu'il en reste) ; aucune exception, ordres toujours valides.
  {
    const defauts = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      for (const ctl of [1, 2, 3]) {
        const s = new TR.Simulation(sim, 900 + ca * 7 + ctl, { mode: 'chacun8', carte: O.CARTES[ca], camps: 8, ctl: new Array(8).fill(ctl) }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        const t0 = e.t0;
        while (e.ph === 1 && e.k - t0 < 6000) {
          s.avancer([]);
          let reste = 0;
          for (let c = 0; c < 8; c++) if (!e.ar[c]) reste++;
          if (reste && e.ph === 1) e.tE = 1e9;
        }
        const bloques = [];
        for (let c = 0; c < 8; c++) if (!e.ar[c]) bloques.push(`${c} sur la dalle ${e.pi[c]}`);
        if (bloques.length) defauts.push(`${O.CARTES[ca]}, niveau ${ctl} : ${bloques.join(', ')}`);
      }
    }
    for (const [mode, n] of [['chacun8', 8], ['duos', 8], ['duel', 2]]) {
      const s = new TR.Simulation(sim, 77, { mode, camps: n, ctl: new Array(n).fill(1) }), e = s.etat;
      while (!s.resultat && s.k() < 12000 && defauts.length < 3) {
        s.avancer([]);
        if (e.k % 3) continue;
        for (let c = 0; c < n; c++) {
          const copie = structuredClone(e);
          try {
            const l = sim.bot(copie, c, 1, TR.aleaDe(copie)) || [];
            if (l.length > 1) defauts.push(`${mode} : ${l.length} ordres d'un coup`);
            for (const x of l) if (!sim.valide(copie, c, x)) defauts.push(`${mode} : ordre refusé ${JSON.stringify(x)}`);
          } catch (err) { defauts.push(`${mode} : ${err.message}`); }
        }
      }
      if (!s.resultat) defauts.push(`${mode} : partie entre robots sans fin`);
    }
    if (defauts.length) probleme('robots', defauts.slice(0, 4).join(' ; '));
    else ok('robots : jamais coincés (8 passerelles × 3 niveaux, tous arrivent), aucune exception, un ordre à la fois, parties toujours finies');
  }

  // Robots : les faibles se trompent comme un joueur (sur une dalle voisine, jamais dans un trou ni dans le
  // vide) ; ils attendent parfois le rappel.
  {
    let fautes = 0, refus = 0, attentes = 0;
    for (let g = 0; g < 4; g++) {
      const s = new TR.Simulation(sim, 300 + g, { mode: 'chacun8', camps: 8, ctl: new Array(8).fill(1) }), e = s.etat;
      let vu = e.ne;
      while (!s.resultat && e.man === 0 && s.k() < 4000) {
        s.avancer([]);
        for (const v of e.ev) if (v[0] > vu) { if (v[2] === EV.CASSE) fautes++; if (v[2] === EV.REFUS) refus++; }
        vu = e.ne;
        if (e.ph === 1 && O.rappelActif(e, e.k)) for (let c = 0; c < 8; c++) if (e.hs[c]) attentes++;
      }
    }
    if (refus) probleme('robots', `${refus} sauts de robots refusés (vide ou trou)`);
    else if (!fautes || !attentes) probleme('robots', `${fautes} dalles pièges tentées, ${attentes} attentes du rappel`);
    else ok(`robots : faibles robots à huit, ${fautes} dalles pièges tentées en 4 manches, jamais un saut dans le vide ou un trou ; ils attendent parfois le rappel`);
  }

  // Manches en ligne : de 40 à 60 s entre robots moyens, à 2, 4 et 8.
  {
    const defauts = [], res = [];
    for (const mode of ['duel', 'chacun4', 'chacun8']) {
      const d = [];
      for (let g = 1; g <= 12; g++) {
        const s = new TR.Simulation(sim, g * 613, { mode, camps: sim.modes[mode].equipes.length, ctl: new Array(sim.modes[mode].equipes.length).fill(2) }), e = s.etat;
        while (e.ph !== 2 && s.k() < 5000) s.avancer([]);
        d.push((e.tf - O.ENTRACTE - e.t0) / 20);
      }
      d.sort((a, b) => a - b);
      const med = d[d.length >> 1];
      res.push(`${mode} ${d[0].toFixed(0)}-${med.toFixed(0)}-${d[d.length - 1].toFixed(0)} s`);
      if (med < 40 || med > 60) defauts.push(`${mode} : manche médiane de ${med} s`);
    }
    if (defauts.length) probleme('durée des manches', defauts.join(' ; '));
    else ok(`durée des manches en ligne (robots moyens, plus courte-médiane-plus longue) : ${res.join(', ')}`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour.
  for (const [mode, parties] of [['duel', 40], ['chacun4', 32], ['chacun8', 32], ['equipes', 24], ['duos', 24]]) {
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
    if (max > juste * 2.4 + 2) probleme(`équité (${mode})`, `victoires ${liste.join(', ')} sur ${parties}`);
    else ok(`équité (${mode}) : victoires par place ${liste.join(', ')} sur ${parties} (nuls ${nuls})`);
  }

  // Robots : les forts battent les faibles en duel.
  for (const [a, b, min] of [[3, 1, 48], [3, 2, 36], [2, 1, 36]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { mode: 'duel', camps: 2, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} parties sur 60 contre le ${nom[b]}`);
    else ok(`robots : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 60 (parties de 3 manches)`);
  }

  // Carrière et difficulté : un robot à la place du joueur (force 2, 3 ou 5) ; le plus fort gagne chaque niveau ;
  // plancher et plafond vérifiés sur peu de graines (la table complète : outils/sim.mjs niveaux).
  {
    const jouerNiveau = (niv, f, g) => {
      const L = O.NIVEAUX[niv - 1];
      const s = new TR.Simulation(sim, g * 104729 + niv * 31, { niv, camps: L.n, ctl: new Array(L.n).fill(1) });
      s.etat.fo[0] = f;
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      return s.resultat.gagnant === s.etat.eq[0];
    };
    const taux = (niv, f, N) => { let n = 0; for (let g = 1; g <= N; g++) if (jouerNiveau(niv, f, g)) n++; return Math.round(n * 100 / N); };
    const defauts = [], f5 = [], f3 = [], f2 = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const a = taux(niv, 5, 10); f5.push(a);
      if (a < 50) defauts.push(`niveau ${niv} : le robot le plus fort ne gagne que ${a} %`);
      const b = taux(niv, 3, 12); f3.push(b);
      if (niv <= 15 && b < 25) defauts.push(`niveau ${niv} : robot moyen ${b} % (plancher)`);
      if (niv > 15 && (b < 8 || b > 92)) defauts.push(`niveau ${niv} : robot moyen ${b} % (16 à 20 : ni trop facile ni trop dur)`);
      if (niv <= 5) { const c = taux(niv, 2, 16); f2.push(c); if (c < 30) defauts.push(`niveau ${niv} : robot facile ${c} % (plancher)`); }
    }
    if (defauts.length) probleme('carrière', defauts.slice(0, 5).join(' ; '));
    else ok(`carrière : victoires du robot à la place du joueur, force 5 : ${f5.join(' ')} ; force 3 : ${f3.join(' ')} ; force 2 (1 à 5) : ${f2.join(' ')} (%)`);
  }
}
