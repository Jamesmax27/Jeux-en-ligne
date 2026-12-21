#!/usr/bin/env node
// Passerelles de Verre : outil d'équilibre (à la main, rien de bloquant). Fait traverser des robots et résume :
//   node sources/passerelles-de-verre/outils/sim.mjs              modes en ligne (victoires par place, chutes,
//                                                                  premier arrivé, durée des manches, temps par tick)
//   node sources/passerelles-de-verre/outils/sim.mjs duels        duels fort contre faible
//   node sources/passerelles-de-verre/outils/sim.mjs niveaux [N] [3,7,12]
//                                                                  chaque niveau : victoires du joueur (robot de force
//                                                                  2, 3 ou 5 à sa place, N graines, 120 par défaut),
//                                                                  étoiles 2 et 3, arrivée et chutes
//   node sources/passerelles-de-verre/outils/sim.mjs chemins      longueur des chemins tirés, par passerelle
//   node sources/passerelles-de-verre/outils/sim.mjs apercus      moments à montrer dans les images du jeu
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..', '..');
export function chargerMoteur() {
  const fen = {};
  new Function('window', 'self', 'globalThis', readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8'))(fen, fen, fen);
  return fen.JEL_TR;
}
export function chargerSim(TR) {
  const dossier = path.join(ICI, '..', 'sim');
  const texte = readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
  return new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
}
const TR = chargerMoteur();
const sim = chargerSim(TR);
const O = sim.outils;

let tempsTicks = 0, nbTicks = 0;
export function jouer(graine, config, avant) {
  const s = new TR.Simulation(sim, graine, config);
  if (avant) avant(s);
  const t0 = process.hrtime.bigint();
  while (!s.resultat && s.k() < 40000) s.avancer([]);
  tempsTicks += Number(process.hrtime.bigint() - t0); nbTicks += s.k();
  return s;
}
const s1 = (t) => (t / 20).toFixed(1);
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t.length ? t[Math.min(t.length - 1, Math.floor(t.length * p))] : 0; };
// Durées d'une manche (s) : du « Partez ! » à la fin, et jusqu'au premier arrivé.
function suivreManches(s, sortie) {
  let man = -1, t0 = 0, pa = 0;
  const pasA = s.avancer.bind(s);
  s.avancer = (o) => {
    const e = s.etat;
    pasA(o);
    if (e.ph === 1 && e.man !== man) { man = e.man; t0 = e.t0; pa = 0; }
    if (e.ph === 1 && e.pa && !pa) pa = e.pa;
    if (e.ph === 2 && man >= 0 && sortie.vu !== man + ':' + e.tf) { sortie.vu = man + ':' + e.tf; sortie.durees.push((e.tf - (e.man + 1 < e.nm ? O.ENTRACTE : 50) - t0) / 20); sortie.premiers.push(pa ? (pa - t0) / 20 : 99); }
  };
}

const quoi = process.argv[2] || 'modes';

if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const n = sim.modes[mode].equipes.length, nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, chutes = 0, sauts = 0, ticks = 0;
    const N = Number(process.argv[3]) || 40, sortie = { durees: [], premiers: [], vu: '' };
    tempsTicks = 0; nbTicks = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      suivreManches(s, sortie);
      const t0 = process.hrtime.bigint();
      while (!s.resultat && s.k() < 40000) s.avancer([]);
      tempsTicks += Number(process.hrtime.bigint() - t0); nbTicks += s.k();
      const e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { chutes += e.nrt[c]; sauts += e.ns[c]; }
      ticks += s.k();
    }
    const parManche = (x) => (x / N / 3 / n).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · par funambule et par manche : chutes ${parManche(chutes)}, sauts ${parManche(sauts)} · manche ${centile(sortie.durees, 0.1).toFixed(0)}-${centile(sortie.durees, 0.5).toFixed(0)}-${centile(sortie.durees, 0.9).toFixed(0)} s, premier ${centile(sortie.premiers, 0.1).toFixed(0)}-${centile(sortie.premiers, 0.5).toFixed(0)}-${centile(sortie.premiers, 0.9).toFixed(0)} s · partie ${(ticks / N / 20).toFixed(0)} s · ${(tempsTicks / nbTicks / 1000).toFixed(1)} µs par tick`);
  }
} else if (quoi === 'duels') {
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let g = 0, nuls = 0;
    const N = Number(process.argv[3]) || 60;
    for (let i = 1; i <= N; i++) for (const sens of [0, 1]) {
      const config = TR.configMode(sim, { mode: 'duel', niveau: 2 }, 0, i);
      config.ctl = sens ? [b, a] : [a, b];
      const s = jouer((i * 2654435761) >>> 0, config);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      else if (s.resultat.gagnant < 0) nuls++;
    }
    console.log(`duel force ${[0, 2, 3, 5][a]} contre ${[0, 2, 3, 5][b]} : ${g} / ${2 * N} (nuls ${nuls})`);
  }
} else if (quoi === 'niveaux') {
  const N = Number(process.argv[3]) || 120;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [2, 3, 5]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const temps = [], chutes = [], durees = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, () => 1);
        const s = jouer(g * 104729 + niv * 31, { niv, camps: L.n, ctl }, (s0) => { s0.etat.fo[0] = f; });
        const e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        const ar = e.ar[0];
        if (ar > 0 && ar - e.t0 <= L.a * 20) e2++;
        if (ar > 0 && e.nrt[0] <= L.b) e3++;
        temps.push(ar > 0 ? +s1(ar - e.t0) : 99); chutes.push(e.nrt[0]);
        durees.push((e.pa ? Math.min(e.tE, e.pa + O.APRES_PREMIER) : e.tE) - e.t0);
      }
      ligne.push(`f${f} ${String(Math.round(gagnes * 100 / N)).padStart(3)} % ★2 ${String(Math.round(e2 * 100 / N)).padStart(3)} ★3 ${String(Math.round(e3 * 100 / N)).padStart(3)}`);
      if (f === 3) detail = `  [f3 arrivée ${centile(temps, 0.4)}-${centile(temps, 0.6)} s, chutes ${centile(chutes, 0.4)}-${centile(chutes, 0.6)}, manche ${s1(centile(durees, 0.5))} s`;
      if (f === 5) detail += ` · f5 arrivée ${centile(temps, 0.4)}-${centile(temps, 0.6)} s]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, vu ${L.vu / 20} s${L.rp ? '' : ', sans rappel'}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'chemins') {
  // Longueur des chemins tirés sur chaque passerelle, pour 2, 4 et 8 funambules en ligne.
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    const P = O.PASSERELLES[ca], l = [];
    for (const n of [2, 4, 8]) {
      const lo = O.LONGUEURS[n], longs = [];
      let hors = 0;
      for (let g = 1; g <= 300; g++) {
        const e = { a: g * 7919 + 1, ca };
        const ch = O.tracer(e, TR.aleaDe(e), lo);
        longs.push(ch.length); if (ch.length < lo[0] || ch.length > lo[1]) hors++;
      }
      l.push(`${n} : ${centile(longs, 0.1)}-${centile(longs, 0.5)}-${centile(longs, 0.9)} (voulu ${lo.join('-')}, hors plage ${hors}/300)`);
    }
    console.log(`${O.CARTES[ca].padEnd(10)} ${P.W}×${P.L} · ${l.join(' · ')}`);
  }
} else if (quoi === 'longueurs') {
  // Premier arrivé et durée de la manche selon la longueur du chemin (forcée) et le nombre de funambules
  // (robots moyens, une manche en ligne sur la passerelle donnée).
  const carte = process.argv[3] || 'lanternes';
  for (const mode of ['duel', 'chacun4', 'chacun8']) {
    const l = [], n = sim.modes[mode].equipes.length, lo0 = O.LONGUEURS[n];
    for (let lg = Number(process.argv[4]) || 17; lg <= (Number(process.argv[5]) || 29); lg += 3) {
      O.LONGUEURS[n] = [lg, lg + 1];
      const premiers = [], durees = [], longs = [];
      for (let g = 1; g <= 40; g++) {
        const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g); config.carte = carte; config.ctl = config.ctl.map(() => 2);
        const s = new TR.Simulation(sim, g * 31 + lg, config);
        while (s.etat.ph !== 2 && s.k() < 5000) s.avancer([]);
        const e = s.etat;
        premiers.push(e.pa ? (e.pa - e.t0) / 20 : 99); durees.push((e.tf - O.ENTRACTE - e.t0) / 20); longs.push(e.lp);
      }
      l.push(`${centile(longs, 0.5)} dalles : premier ${centile(premiers, 0.25).toFixed(0)}-${centile(premiers, 0.5).toFixed(0)}-${centile(premiers, 0.75).toFixed(0)} s, manche ${centile(durees, 0.5).toFixed(0)} s`);
    }
    O.LONGUEURS[n] = lo0;
    console.log(mode.padEnd(8), l.join(' | '));
  }
} else if (quoi === 'apercus') {
  // Moments où le joueur (camp 0) vient de poser le pied, d'autres funambules autour, une dalle cassée.
  for (const [mode, carte] of [['chacun8', 'lanternes'], ['chacun4', 'losange'], ['chacun8', 'couronne'], ['duos', 'jumelles']]) {
    const res = [];
    for (let g = 1; g <= 60; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 1, g); config.carte = carte; config.ctl = config.ctl.map((x) => x || 2);
      const s = new TR.Simulation(sim, g, config);
      while (!s.resultat && s.k() < 4000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph !== 1 || e.man !== 0) continue;
        const rel = e.k - e.t0;
        if (rel < 160 || rel > 700) continue;
        let trous = 0, surGrille = 0, enChute = 0;
        for (let q = 0; q < O.NG; q++) if (e.g[q] === -3) trous++;
        for (let c = 0; c < e.nc; c++) { if (e.pi[c] >= 0 && e.pi[c] < e.lp) surGrille++; if (e.tb[c]) enChute++; }
        // Une image lisible : beaucoup de funambules sur la passerelle, quelques trous, une ou deux chutes (pas toutes),
        // le joueur au milieu de la traversée, debout.
        const score = surGrille * 3 + Math.min(trous, 5) * 2 + Math.min(enChute, 2) * 3 - Math.max(0, enChute - 3) * 3 + (e.pi[0] >= 4 && e.pi[0] < e.lp - 2 && !e.tb[0] ? 8 : 0) + (O.rappelActif(e, e.k) ? 4 : 0);
        res.push({ g, ticks: e.k, score, rel, trous, surGrille, enChute, moi: e.pi[0] });
      }
    }
    res.sort((a, b) => b.score - a.score);
    console.log(mode, carte, JSON.stringify(res.slice(0, 4)));
  }
}
