// Outil d'équilibre de « Banquise en Miettes » (Node, aucune dépendance).
//   node sources/banquise-en-miettes/outils/sim.mjs duels        forces des robots en duel, équité, temps de calcul
//   node sources/banquise-en-miettes/outils/sim.mjs niveaux [n]  chaque niveau de la carrière joué par un « joueur »
//                                                                 robot de force 2, 3 et 4 (victoires, poussés, sauts, étoiles)
//   node sources/banquise-en-miettes/outils/sim.mjs modes        parties en ligne entre robots (chaque mode)
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..', '..');

export function chargerMoteur() {
  const texte = readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8');
  const fenetre = {};
  // eslint-disable-next-line no-new-func
  new Function('window', 'self', 'globalThis', texte)(fenetre, fenetre, fenetre);
  return fenetre.JEL_TR;
}

export function texteSim() {
  const dossier = path.join(ICI, '..', 'sim');
  return readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
}

export function chargerSim(TR) {
  // eslint-disable-next-line no-new-func
  return new Function('window', `"use strict";\n${texteSim()}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
}

export function jouer(TR, sim, graine, config) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < 30000) s.avancer([]);
  return s;
}

// Étoiles d'un niveau de carrière (même calcul que le jeu) : gagner, pousser a pingouins à l'eau, sauter b fois par-dessus l'eau.
export function etoiles(sim, e, niv) {
  const L = sim.outils.NIVEAUX[niv - 1], r = sim.fin(e);
  const gagne = !!r && r.gagnant === e.eq[0];
  return { gagne, pousses: e.np[0], sauts: e.ns[0], n: gagne ? 1 + (e.np[0] >= L.a ? 1 : 0) + (e.ns[0] >= L.b ? 1 : 0) : 0 };
}

function duels(TR, sim) {
  const t0 = performance.now();
  let ticks = 0;
  const duel = (a, b, P = 40) => {
    let g = 0, nul = 0;
    for (let i = 1; i <= P; i++) for (const sens of [0, 1]) {
      const s = jouer(TR, sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      ticks += s.k();
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      if (s.resultat.gagnant < 0) nul++;
    }
    return `${Math.round(100 * g / (2 * P))} % (nuls ${nul})`;
  };
  console.log(`difficile contre facile ${duel(3, 1)}, moyen contre facile ${duel(2, 1)}, difficile contre moyen ${duel(3, 2)}`);
  let c0 = 0, nuls = 0;
  for (let g = 1; g <= 100; g++) { const s = jouer(TR, sim, g * 7 + 1, { ligne: 1, ctl: [2, 2] }); ticks += s.k(); if (s.resultat.gagnant === 0) c0++; if (s.resultat.gagnant < 0) nuls++; }
  console.log(`équité : camp 0 gagne ${c0} / 100 (nuls ${nuls})`);
  const ms = performance.now() - t0;
  console.log(`${ticks} ticks en ${Math.round(ms)} ms (${(1000 * ms / ticks).toFixed(1)} µs par tick)`);
  const s = jouer(TR, sim, 42, { ligne: 1, ctl: [2, 2] });
  const e = s.etat;
  console.log(`partie type : ${Math.round(s.k() * 50 / 1000)} s, points ${e.pt.slice(0, 2)}, tenue ${e.tt.slice(0, 2)}, poussés ${e.np.slice(0, 2)}, sauts ${e.nj.slice(0, 2)} dont par-dessus l'eau ${e.ns.slice(0, 2)}, glissades ${e.ng.slice(0, 2)}, plongeons ${e.nq.slice(0, 2)}`);
}

function niveaux(TR, sim, seul) {
  const N = sim.outils.NIVEAUX;
  for (let n = 1; n <= N.length; n++) {
    if (seul && n !== seul) continue;
    const L = N[n - 1], ligne = [];
    for (const f of [2, 3, 4, 5]) {
      let g = 0, et = 0, pou = 0, sau = 0, duree = 0;
      const P = 20;
      for (let i = 1; i <= P; i++) {
        const ctl = []; for (let c = 0; c < L.n; c++) ctl.push(c === 0 ? 3 : 2);
        const s = new TR.Simulation(sim, (i * 40503 + n) >>> 0, { niv: n, camps: L.n, ctl });
        s.etat.fo[0] = f;
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        const r = etoiles(sim, s.etat, n);
        if (r.gagne) g++;
        et += r.n; pou += r.pousses; sau += r.sauts; duree += s.k();
      }
      ligne.push(`f${f} ${String(Math.round(100 * g / P)).padStart(3)} % ★${(et / P).toFixed(1)} pou ${(pou / P).toFixed(1)} sau ${(sau / P).toFixed(1)} ${Math.round(duree / P / 20)} s`);
    }
    console.log(`niveau ${String(n).padStart(2)} (${L.n}${L.eq ? ' en équipes' : ''}, ${sim.outils.CARTES[L.ca]}, force ${L.fo}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}`);
  }
}

function modes(TR, sim) {
  for (const id of Object.keys(sim.modes)) {
    for (const niveau of [1, 2, 3]) {
      const t0 = performance.now();
      const cfg = TR.configMode(sim, { mode: id, niveau }, 1, 7);
      cfg.ctl = cfg.ctl.map(() => niveau);
      const s = jouer(TR, sim, 12345 + niveau, cfg);
      const e = s.etat;
      console.log(`${id.padEnd(8)} robots ${niveau} : ${s.k()} ticks (${Math.round(s.k() / 20)} s), ${Math.round(performance.now() - t0)} ms, gagnant ${s.resultat.gagnant}, points ${e.pt.slice(0, e.nt)}, poussés ${e.np.slice(0, e.nc)}, par-dessus l'eau ${e.ns.slice(0, e.nc)}, plongeons ${e.nq.slice(0, e.nc)}, poissons ${e.fi.slice(0, e.nc)}`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const TR = chargerMoteur();
  const sim = chargerSim(TR);
  const p = TR.problemesSim(sim);
  if (p.length) { console.log('Contrat jel-sim :', p); process.exit(1); }
  const quoi = process.argv[2] || 'duels';
  if (quoi === 'duels') duels(TR, sim);
  else if (quoi === 'niveaux') niveaux(TR, sim, Number(process.argv[3]) || 0);
  else if (quoi === 'modes') modes(TR, sim);
}
