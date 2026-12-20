#!/usr/bin/env node
// Hologrammes Brouillés : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/hologrammes-brouilles/outils/sim.mjs            modes en ligne (victoires par place, images
//                                                                finies, durée des manches) et duels
//   node sources/hologrammes-brouilles/outils/sim.mjs carriere   chaque niveau : victoires du joueur (robot de
//                                                                force 2, 3, 4 ou 5 à sa place), temps et coups
//                                                                du robot moyen (pour régler les étoiles a et b)
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..', '..');
const fen = {};
new Function('window', 'self', 'globalThis', readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8'))(fen, fen, fen);
const TR = fen.JEL_TR;
const dossier = path.join(ICI, '..', 'sim');
const texte = readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
const sim = new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = sim.outils;

function jouer(graine, config) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < 40000) s.avancer([]);
  return s;
}
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
const quoi = process.argv[2] || 'modes';

if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, finies = 0, manches = 0;
    const durees = [];
    const N = 30;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let man = -1;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 2 && man !== e.man) {
          man = e.man; manches++;
          durees.push((e.k - e.t0) / 20);
          for (let t = 0; t < e.nt; t++) if (e.fi[t]) { finies++; break; }
        }
      }
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
    }
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · manches finies par une image ${finies}/${manches} · durée médiane ${centile(durees, 0.5)} s (${centile(durees, 0.1)} à ${centile(durees, 0.9)})`);
  }
  for (const [a, b] of [[3, 1], [3, 2], [2, 1], [2, 2]]) {
    let g = 0, nuls = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++; else if (s.resultat.gagnant < 0) nuls++;
    }
    console.log(`duel niveau ${a} contre ${b} : ${g} / 60 (${nuls} nuls)`);
  }
} else {
  // node sim.mjs carriere [3,7,12] : seulement ces niveaux.
  const filtre = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [2, 3, 4, 5]) {
      let g = 0, e2 = 0, e3 = 0;
      const temps = [], coups = [];
      const N = 24;
      for (let i = 1; i <= N; i++) {
        const ctl = []; for (let c = 0; c < L.n; c++) ctl.push(c === 0 ? 3 : 1);
        const s = new TR.Simulation(sim, i * 977 + niv, { niv, camps: L.n, ctl });
        s.etat.fo[0] = f;
        while (!s.resultat && s.k() < 40000) s.avancer([]);
        const e = s.etat, t = e.eq[0];
        if (s.resultat.gagnant === t) g++;
        if (e.fi[t]) { temps.push(e.tc[t] / 20); coups.push(e.cp[t]); if (e.tc[t] <= L.a * 20) e2++; if (e.cp[t] <= L.b) e3++; }
      }
      ligne.push(`f${f} ${String(Math.round(g * 100 / N)).padStart(3)} %`);
      if (f === 3 || f === 4) detail += ` · f${f} : temps ${centile(temps, 0.5)} s (40e ${centile(temps, 0.4)}), coups ${centile(coups, 0.5)}, ★2 ${e2}/${N} ★3 ${e3}/${N}`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n} joueurs, ${L.g}×${L.g}${L.fl ? ' tournés' : ''}, a ${L.a} s, b ${L.b}, min ${O.coupsMin(L.g * L.g, !!L.fl)}) : ${ligne.join('  ')}${detail}`);
  }
}
