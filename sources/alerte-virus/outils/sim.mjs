#!/usr/bin/env node
// Alerte Virus : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/alerte-virus/outils/sim.mjs            modes en ligne (victoires par place, durées, virus transmis)
//   node sources/alerte-virus/outils/sim.mjs duel       duels du robot de contrôle (fort contre faible, équité)
//   node sources/alerte-virus/outils/sim.mjs carriere   chaque niveau : victoires du joueur (robot de force 2, 3
//                                                       ou 5 à sa place) et étoiles 2 et 3 obtenues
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

function jouer(graine, config, max = 40000) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < max) s.avancer([]);
  return s;
}
const quoi = process.argv[2] || 'modes';
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };

if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, passes = 0, charges = 0, chocs = 0, pieges = 0, pris = 0, ticks = 0, lent = 0;
    const N = 30, manches = [];
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let debut = 0, man = -1;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 1 && man !== e.man) { man = e.man; debut = s.k(); }
        if (e.ph === 2 && man === e.man) { manches.push((s.k() - debut) / 20); man = -2 - e.man; }
      }
      const e = s.etat;
      if (!s.resultat) { lent++; continue; }
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { passes += e.np[c]; charges += e.nb[c]; chocs += e.nh[c]; pieges += e.npg[c]; pris += e.npp[c]; }
      ticks += s.k();
    }
    const parManche = (x) => (x / N / 3).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls}${lent ? ' SANS FIN ' + lent : ''} · par manche : virus transmis ${parManche(passes)}, charges ${parManche(charges)}, chocs ${parManche(chocs)}, pièges ${parManche(pieges)} (pris ${parManche(pris)}) · manche ${centile(manches, 0.1)}-${centile(manches, 0.5)}-${centile(manches, 0.9)} s · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
} else if (quoi === 'duel') {
  // Les seuils du robot de contrôle (tester-temps-reel) : 3 contre 1 ≥ 80 %, 2 contre 1 ≥ 65 %, 3 contre 2 ≥ 50 %.
  for (const [a, b] of [[3, 1], [2, 1], [3, 2]]) {
    let g = 0;
    for (let i = 1; i <= 40; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat && s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    console.log(`duel force ${a} contre ${b} : ${g} / 80 (${Math.round(g * 100 / 80)} %)`);
  }
  let g0 = 0, nuls = 0;
  for (let i = 1; i <= 100; i++) {
    const s = jouer((i * 40503 + 7) >>> 0, { ligne: 1, ctl: [2, 2] });
    if (s.resultat.gagnant === 0) g0++; else if (s.resultat.gagnant < 0) nuls++;
  }
  console.log(`équité force 2 contre 2 : camp 0 gagne ${g0} / 100, nuls ${nuls}`);
} else {
  // node sim.mjs carriere [3,7,12] : seulement ces niveaux. Pour le joueur moyen (robot de force 3), les
  // 40e et 60e centiles de ses virus transmis et de ses secondes infecté aident à régler les objectifs a et b.
  const filtre = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0, tout = 0;
      const N = 20, np = [], ti = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        const gagne = s.resultat.gagnant === e.eq[0], a = e.np[0] >= L.a, b = Math.floor(e.ti[0] / 20) <= L.b;
        if (gagne) gagnes++;
        if (gagne && a) e2++;
        if (gagne && b) e3++;
        if (gagne && a && b) tout++;
        np.push(e.np[0]); ti.push(Math.floor(e.ti[0] / 20));
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(gagnes).padStart(2)}/${N} ★2 ${String(e2).padStart(2)} ★3 ${String(e3).padStart(2)} ★★★ ${String(tout).padStart(2)}`);
      if (f === 2) detail = `  [f3 transmis ${centile(np, 0.4)}-${centile(np, 0.6)}, infecté ${centile(ti, 0.4)}-${centile(ti, 0.6)} s]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}${detail}`);
  }
}
