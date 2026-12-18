// Outil d'équilibre de « Tempête de cocos » (Node, aucune dépendance).
//   node sources/tempete-de-cocos/outils/sim.mjs duels      forces des robots en duel, temps de calcul
//   node sources/tempete-de-cocos/outils/sim.mjs niveaux [n] chaque niveau joué par un « joueur » robot
//                                                            de force 3, 4 et 5 (victoires, précision, étoiles)
//   node sources/tempete-de-cocos/outils/sim.mjs modes      parties en ligne entre robots (chaque mode)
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

function jouer(TR, sim, graine, config) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < 20000) s.avancer([]);
  return s;
}

function duels(TR, sim) {
  const t0 = performance.now();
  let ticks = 0;
  const duel = (a, b, P = 40) => {
    let g = 0;
    for (let i = 1; i <= P; i++) for (const sens of [0, 1]) {
      const s = jouer(TR, sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      ticks += s.k();
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    return Math.round(100 * g / (2 * P));
  };
  console.log(`difficile contre facile ${duel(3, 1)} %, moyen contre facile ${duel(2, 1)} %, difficile contre moyen ${duel(3, 2)} %`);
  let c0 = 0;
  for (let g = 1; g <= 100; g++) { const s = jouer(TR, sim, g * 7 + 1, { ligne: 1, ctl: [2, 2] }); ticks += s.k(); if (s.resultat.gagnant === 0) c0++; }
  console.log(`équité : camp 0 gagne ${c0} / 100`);
  const ms = performance.now() - t0;
  console.log(`${ticks} ticks en ${Math.round(ms)} ms (${(1000 * ms / ticks).toFixed(2)} µs par tick)`);
  const s = jouer(TR, sim, 42, { ligne: 1, ctl: [2, 2] });
  const e = s.etat;
  console.log(`partie type : ${Math.round(s.k() * 50 / 1000)} s, scores ${e.sc.slice(0, 2)}, objets reçus ${[0, 1].map((c) => e.np[c] + e.nb[c] + e.nj[c] + e.nr[c])}, renvois ${e.nv.slice(0, 2)}, fièvres ${e.nf.slice(0, 2)}, canons ${e.nc.slice(0, 2)}`);
}

function niveaux(TR, sim, seul) {
  const O = sim.outils;
  const P = 30;
  for (let n = 1; n <= O.NIVEAUX.length; n++) {
    if (seul && n !== seul) continue;
    const L = O.NIVEAUX[n - 1];
    const ligne = [];
    for (const f0 of [4, 5, 7, 9]) {
      let gagne = 0, note = 0, e2 = 0, e3 = 0, duree = 0, raisons = {};
      for (let g = 1; g <= P; g++) {
        const s = jouer(TR, sim, (g * 40503 + n * 977) >>> 0, { ligne: 1, niv: n, f0, ctl: [2, 1, 1, 1, 1, 1, 1, 1] });
        const r = s.resultat, e = s.etat;
        const v = L.m === 'geant' ? r.gagnant === 0 : r.gagnant === e.eq[0];
        const nt = O.note(e, 0);
        if (v) { gagne++; if (nt >= L.e[0]) e2++; if (nt >= L.e[1]) e3++; }
        note += nt; duree += s.k() * 50 / 1000;
        raisons[r.raison] = (raisons[r.raison] || 0) + 1;
      }
      ligne.push(`f${f0} ${Math.round(100 * gagne / P)}% n${Math.round(note / P)} ★★${Math.round(100 * e2 / P)} ★★★${Math.round(100 * e3 / P)}`);
      if (f0 === 7) ligne.push(`${Math.round(duree / P)} s${L.m === 'geant' ? ' ' + JSON.stringify(raisons) : ''}`);
    }
    console.log(`niveau ${String(n).padStart(2)} ${L.m.padEnd(7)} ${String(L.n.length)} marins : ${ligne.join(' | ')}`);
  }
}

function modes(TR, sim) {
  for (const id of Object.keys(sim.modes)) {
    for (const niveau of [1, 2, 3]) {
      let v = 0, duree = 0, raisons = {};
      const P = 10;
      for (let g = 1; g <= P; g++) {
        const cfg = TR.configMode(sim, { mode: id, niveau }, 1, g);
        cfg.ctl = cfg.ctl.map(() => niveau);
        const s = jouer(TR, sim, g * 99991, cfg);
        if (s.resultat.gagnant === 0) v++;
        duree += s.k() * 50 / 1000;
        raisons[s.resultat.raison] = (raisons[s.resultat.raison] || 0) + 1;
      }
      console.log(`${id} niveau ${niveau} : équipe 0 gagne ${v}/${P}, ${Math.round(duree / P)} s, ${JSON.stringify(raisons)}`);
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith("sim.mjs")) principal();
function principal() {
const TR = chargerMoteur();
const sim = chargerSim(TR);
const [quoi = 'duels', arg] = process.argv.slice(2);
if (quoi === 'duels') duels(TR, sim);
else if (quoi === 'niveaux') niveaux(TR, sim, arg ? Number(arg) : 0);
else if (quoi === 'modes') modes(TR, sim);
}
