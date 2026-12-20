#!/usr/bin/env node
// Minuit Pile : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/minuit-pile/outils/sim.mjs               modes en ligne (victoires par place, durée des manches)
//   node sources/minuit-pile/outils/sim.mjs duel          robots fort, moyen et faible en duel
//   node sources/minuit-pile/outils/sim.mjs niveaux [N]   chaque niveau : victoires du joueur (robot de force 2,
//                                                         3 ou 5 à sa place, à la vitesse d'un joueur), N graines
//                                                         (100 par défaut), étoiles 2 et 3 du robot de force 3
//   node sources/minuit-pile/outils/sim.mjs cadrans       durée d'une manche entre robots très forts, par cadran
//   node sources/minuit-pile/outils/sim.mjs vitesse       µs par tick à 2, 4 et 8
//   node sources/minuit-pile/outils/sim.mjs apercus       instants à montrer dans les images du jeu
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
// Outil seulement : sans exporter, le moteur recopie tout l'état à chaque tick pour le dessin (état précédent) ;
// ici, rien n'est dessiné, et les résultats ne changent pas.
sim.exporter = (e) => JSON.parse(JSON.stringify(e));
sim.importer = (d) => d;

function jouer(graine, config, max = 40000) {
  const s = new TR.Simulation(sim, graine, config);
  // Durée de chaque manche (du « Partez ! » à la fin).
  const durees = [];
  let ph = -1;
  while (!s.resultat && s.k() < max) {
    s.avancer([]);
    const e = s.etat;
    if (e.ph === 2 && ph === 1) durees.push(e.k - e.t0);
    ph = e.ph;
  }
  s.durees = durees;
  return s;
}
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
const quoi = process.argv[2] || 'modes';

if (quoi === 'modes') {
  const N = Number(process.argv[3]) || 40;
  for (const mode of O.MODES) {
    const n = sim.modes[mode].equipes.length, nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, ticks = 0, charges = 0, chocs = 0, sortis = 0, franchies = 0;
    const durees = [];
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = jouer(g * 7919, config), e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { charges += e.nb[c]; chocs += e.nh[c]; sortis += e.no[c]; franchies += e.fr[c]; }
      ticks += s.k();
      durees.push(...s.durees);
    }
    const parManche = (x) => (x / N / 3).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · manche ${(centile(durees, 0.1) / 20).toFixed(0)}-${(centile(durees, 0.5) / 20).toFixed(0)}-${(centile(durees, 0.9) / 20).toFixed(0)} s (10e, 50e, 90e centiles) · par manche : charges ${parManche(charges)}, coups ${parManche(chocs)}, sortis par un coup ${parManche(sortis)}, aiguilles franchies ${parManche(franchies)} · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
} else if (quoi === 'duel') {
  for (const [a, b] of [[3, 1], [3, 2], [2, 1], [1, 1], [2, 2], [3, 3]]) {
    let g = 0, n0 = 0;
    for (let i = 1; i <= 40; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      if (s.resultat.gagnant === 0) n0++;
    }
    console.log(`duel ctl ${a} contre ${b} : ${g} / 80 (camp 0 : ${n0})`);
  }
} else if (quoi === 'niveaux') {
  const N = Number(process.argv[3]) || 100, filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const fr = [], fp = [], durees = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        if (e.fr[0] >= L.a) e2++;
        if (e.fp[0] >= L.b) e3++;
        fr.push(e.fr[0]); fp.push(e.fp[0]); durees.push(...s.durees);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(Math.round(gagnes * 100 / N)).padStart(3)} %`);
      if (f === 2) detail = ` ★2 ${String(Math.round(e2 * 100 / N)).padStart(3)} % ★3 ${String(Math.round(e3 * 100 / N)).padStart(3)} % [f3 franchies ${centile(fr, 0.4)}-${centile(fr, 0.6)}, pile ${centile(fp, 0.4)}-${centile(fp, 0.6)}, manche ${(centile(durees, 0.5) / 20).toFixed(0)} s]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, fl ${L.fl}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'cadrans') {
  for (const carte of O.CARTES) {
    for (const [mode, ctl] of [['duel', 3], ['chacun8', 3], ['chacun8', 2]]) {
      const durees = [];
      for (let g = 1; g <= 20; g++) {
        const config = TR.configMode(sim, { mode, niveau: ctl, carte }, 0, g * 31);
        config.ctl = config.ctl.map(() => ctl);
        const s = new TR.Simulation(sim, g * 31, config);
        while (s.etat.ph !== 2 && s.k() < 5000) s.avancer([]);
        durees.push(s.etat.k - s.etat.t0);
      }
      process.stdout.write(`${carte.padEnd(11)} ${mode} ctl ${ctl} : ${(centile(durees, 0) / 20).toFixed(0)}-${(centile(durees, 0.5) / 20).toFixed(0)}-${(centile(durees, 1) / 20).toFixed(0)} s   `);
    }
    console.log('');
  }
} else if (quoi === 'vitesse') {
  for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
    const config = TR.configMode(sim, { mode, niveau: 2 }, 0, 99);
    config.ctl = config.ctl.map(() => 2);
    let ticks = 0, t = 0;
    for (let g = 1; g <= 10; g++) {
      const s = new TR.Simulation(sim, g, config);
      const t0 = process.hrtime.bigint();
      while (!s.resultat && s.k() < 40000) s.avancer([]);
      t += Number(process.hrtime.bigint() - t0) / 1000;
      ticks += s.k();
    }
    console.log(`${n} personnages : ${(t / ticks).toFixed(1)} µs par tick (robots compris)`);
  }
} else if (quoi === 'apercus') {
  // Instants où beaucoup de monde est encore en jeu, une aiguille près d'un personnage qui saute ou se baisse.
  for (const [mode, n] of [['chacun8', 8], ['equipes', 8], ['chacun4', 4]]) {
    for (let g = 1; g <= 40; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 1, g);
      config.ctl = config.ctl.map((x) => x || 2);           // comme F.figer : le joueur aussi tenu par un robot
      const s = new TR.Simulation(sim, g, config);
      while (!s.resultat && s.k() < 4000) {
        s.avancer([]);
        const e = s.etat, k = e.k;
        if (e.ph !== 1 || k - e.t0 < 300) continue;
        let deb = 0, gestes = 0;
        for (let c = 0; c < e.nc; c++) if (O.debout(e, c)) { deb++; if (O.geste(e, c, k)) gestes++; }
        if (deb >= n - 2 && gestes >= 2 && O.debout(e, 0) && O.geste(e, 0, k)) { console.log(`${mode} graine ${g} tick ${k} (PREPARATION + ${k - O.PREPARATION}) : ${deb} en jeu, ${gestes} gestes, ${e.ng} aiguilles, ${O.CARTES[e.ca]}`); break; }
      }
    }
  }
}
