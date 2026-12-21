// Cache-Cache Laser : mesures du départ d'une manche, partagées par les essais (essais.mjs) et l'outil
// d'équilibre (sim.mjs depart). Le jeu veut des coins et des face-à-face, pas un adversaire visible à
// quelques pas du « Partez » : deux joueurs de places voisines doivent marcher avant de pouvoir se voir.

// Places qui partent ensemble selon la taille de l'arène (9 pièces : 2 à 4 joueurs ; 11 : 5 à 8).
export const ENSEMBLES = { 9: [[0, 4], [0, 3, 5], [0, 2, 4, 6]], 11: [[0, 2, 3, 5, 6], [0, 1, 3, 4, 5, 7], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6, 7]] };

// Paires de places à mesurer (sans doublon).
export function paires(N) {
  const vu = new Set(), res = [];
  for (const l of ENSEMBLES[N]) for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) {
    const cle = l[a] + '-' + l[b];
    if (!vu.has(cle)) { vu.add(cle); res.push([l[a], l[b]]); }
  }
  return res;
}

// Mètres que chacun des deux joueurs des places i et j doit marcher (par le plus court chemin) avant qu'ils
// puissent se voir : le plus petit, sur tous les couples de cases, du plus grand des deux trajets. Au-delà
// de lim cases, on s'arrête (renvoie lim).
export function revele(O, ca, N, i, j, lim = 40) {
  const G = O.grilleDe(ca, N), NF = G.NF;
  const pi = O.placeAnneau(ca, N, i), pj = O.placeAnneau(ca, N, j);
  const ci = O.caseDe(G, pi[0], pi[1]), cj = O.caseDe(G, pj[0], pj[1]);
  const Di = Int32Array.from(O.distances(G, ci[0], ci[1])), Dj = Int32Array.from(O.distances(G, cj[0], cj[1]));
  const A = [], B = [];
  for (let n = 0; n < NF * NF; n++) { if (Di[n] >= 0 && Di[n] < lim) A.push(n); if (Dj[n] >= 0 && Dj[n] < lim) B.push(n); }
  A.sort((x, y) => Di[x] - Di[y]); B.sort((x, y) => Dj[x] - Dj[y]);
  let best = lim;
  for (const a of A) {
    if (Di[a] >= best) break;
    const pa = O.centreCase(G, a % NF, (a / NF) | 0);
    for (const b of B) {
      const m = Math.max(Di[a], Dj[b]);
      if (m >= best) break;
      const pb = O.centreCase(G, b % NF, (b / NF) | 0);
      if (O.voit(G, pa[0], pa[1], pb[0], pb[1])) { best = m; break; }
    }
  }
  return best * O.CASE / 1000;
}

// Plus petite distance de découverte (en mètres) d'un plan à une taille, et la paire en cause.
export function reveleMin(O, ca, N) {
  let min = Infinity, ou = null;
  for (const [i, j] of paires(N)) { const m = revele(O, ca, N, i, j); if (m < min) { min = m; ou = [i, j]; } }
  return { min, ou };
}

// Moments des touches (secondes depuis le « Partez » de la manche) dans des parties entre robots de même
// force : toutes les touches et la première de chaque manche.
export function touchesAuDepart(TR, sim, mode, { graines = 16, force = 2, carte = null } = {}) {
  const O = sim.outils, toutes = [], premieres = [];
  for (let g = 1; g <= graines; g++) {
    const cfg = TR.configMode(sim, Object.assign({ mode, niveau: force }, carte ? { carte } : { carte: O.CARTES[g % O.CARTES.length] }), 0, g * 13);
    cfg.ctl = cfg.ctl.map(() => force);
    const s = new TR.Simulation(sim, g * 13, cfg);
    let vu = 0, man = -1, prem = false;
    while (!s.resultat && s.k() < 40000) {
      s.avancer([]);
      const e = s.etat;
      if (e.ph === 1 && e.man !== man) { man = e.man; prem = false; }
      for (const ev of e.ev) if (ev[0] > vu) {
        vu = ev[0];
        if (ev[2] === O.EV.TOUCHE) {
          const t = (ev[1] - e.t0) * O.TICK / 1000;
          toutes.push(t);
          if (!prem) { prem = true; premieres.push(t); }
        }
      }
    }
  }
  toutes.sort((a, b) => a - b); premieres.sort((a, b) => a - b);
  const mediane = premieres.length ? premieres[Math.floor((premieres.length - 1) / 2)] : 0;
  const avant3 = toutes.length ? toutes.filter((t) => t < 3).length / toutes.length : 0;
  return { touches: toutes.length, manches: premieres.length, mediane, avant3 };
}
