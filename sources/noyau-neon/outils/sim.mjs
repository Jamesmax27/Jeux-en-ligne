#!/usr/bin/env node
// Noyau Néon : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/noyau-neon/outils/sim.mjs            modes en ligne (victoires par place, prises, charges)
//   node sources/noyau-neon/outils/sim.mjs carriere   chaque niveau : victoires du joueur (robot de force 2, 3
//                                                     ou 5 à sa place) et étoiles 2 et 3 obtenues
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
const quoi = process.argv[2] || 'modes';

if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const n = sim.modes[mode].equipes.length, nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, prises = 0, charges = 0, chocs = 0, vols = 0, ticks = 0, zone = 0, possession = 0;
    const N = 40;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = jouer(g * 7919, config), e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { prises += e.npr[c]; charges += e.nb[c]; chocs += e.nh[c]; vols += e.nvo[c]; zone += e.pz[c]; possession += e.ps[c]; }
      ticks += s.k();
    }
    const parManche = (x) => (x / N / 3).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · par manche : prises ${parManche(prises)}, charges ${parManche(charges)}, coups ${parManche(chocs)}, vols ${parManche(vols)}, possession ${(possession / N / 3 / 20).toFixed(1)} s dont zone ${(zone / N / 3 / 20).toFixed(1)} s · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
  // Duel : fort contre faible.
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    console.log(`duel force ${a} contre ${b} : ${g} / 60`);
  }
} else {
  // node sim.mjs carriere [3,7,12] : seulement ces niveaux. Pour le joueur moyen (robot de force 3), les
  // 40e et 60e centiles de sa possession (s) et de ses prises aident à régler les objectifs a et b.
  const filtre = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const N = 20, poss = [], prises = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        if (e.ps[0] >= L.a * 20) e2++;
        if (e.npr[0] >= L.b) e3++;
        poss.push(Math.floor(e.ps[0] / 20)); prises.push(e.npr[0]);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(gagnes).padStart(2)}/${N} ★2 ${String(e2).padStart(2)} ★3 ${String(e3).padStart(2)}`);
      if (f === 2) detail = `  [f3 possession ${centile(poss, 0.4)}-${centile(poss, 0.6)} s, prises ${centile(prises, 0.4)}-${centile(prises, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}${detail}`);
  }
}
