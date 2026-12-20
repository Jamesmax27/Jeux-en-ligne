#!/usr/bin/env node
// Guerre des Circuits : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/guerre-des-circuits/outils/sim.mjs              modes en ligne (victoires par place, parts, pirates)
//   node sources/guerre-des-circuits/outils/sim.mjs carriere     chaque niveau : victoires du joueur (robot de force 2,
//                                                                3 ou 5 à sa place) et étoiles 2 et 3 obtenues
//   node sources/guerre-des-circuits/outils/sim.mjs plan [n]     dessin en lettres des huit circuits pour n drones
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
const parEquipe = (e, champ) => { const r = new Array(e.nt).fill(0); for (let c = 0; c < e.nc; c++) r[e.eq[c]] += e[champ][c]; return r; };

if (quoi === 'plan') {
  // Dessin : # composant, P socle, = piste (réseau), . cuivre nu (, : un robot n'y passe pas), x : hors de
  // portée de tout drone, chiffre : place de départ.
  const n = Number(process.argv[3] || 8), cartes = process.argv[4] ? process.argv[4].split(',').map(Number) : [0, 1, 2, 3, 4, 5, 6, 7];
  for (const ca of cartes) {
    const G = O.tailleGrille(n), pl = O.plateau(ca, G), lignes = [];
    const net = new Set();
    for (const p of pl.procs) for (const c of p.net) net.add(c);
    const e = { HS: pl.HS, np8: n <= 2 ? 2 : n <= 4 ? 4 : 8 };
    const dep = new Map();
    for (let s = 0; s < n; s++) { const p = O.caseDepart(e, s); dep.set(Math.floor((p[1] + pl.HS) / O.CELL) * G + Math.floor((p[0] + pl.HS) / O.CELL), s); }
    // Places à la demi-cellule où un drone tient, reliées au premier départ ; cuivre à portée de pinceau.
    const m = 2 * G - 1, pas = O.CELL >> 1, X = (a) => (a - (G - 1)) * pas, at = new Uint8Array(m * m);
    const ok = (a, b) => O.libre(pl, X(a), X(b), O.PR);
    const d0 = O.caseDepart(e, 0), a0 = Math.round(d0[0] / pas) + G - 1, b0 = Math.round(d0[1] / pas) + G - 1, pile = [b0 * m + a0];
    at[b0 * m + a0] = 1;
    while (pile.length) {
      const u = pile.pop(), ua = u % m, ub = (u - ua) / m;
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const va = ua + da, vb = ub + db;
        if (va < 0 || vb < 0 || va >= m || vb >= m || at[vb * m + va] || !ok(va, vb)) continue;
        at[vb * m + va] = 1; pile.push(vb * m + va);
      }
    }
    const portee = (i, j) => {
      for (let b = Math.max(0, 2 * j - 3); b <= Math.min(m - 1, 2 * j + 3); b++) for (let a = Math.max(0, 2 * i - 3); a <= Math.min(m - 1, 2 * i + 3); a++) {
        const dx = X(a) - X(2 * i), dy = X(b) - X(2 * j);
        if (at[b * m + a] && dx * dx + dy * dy <= O.RB * O.RB) return true;
      }
      return false;
    };
    for (let j = 0; j < G; j++) {
      let l = '';
      for (let i = 0; i < G; i++) {
        const c = j * G + i;
        l += dep.has(c) ? String(dep.get(c)) : pl.t[c] === 1 ? '#' : pl.t[c] === 2 ? 'P' : !portee(i, j) ? 'x' : net.has(c) ? '=' : pl.nav[c] ? '.' : ',';
      }
      lignes.push(l);
    }
    const tailles = pl.procs.map((p) => p.net.length);
    console.log(`${O.CARTES[ca]} (${G} × ${G}, ${pl.P} cellules à peindre, ${pl.procs.length} processeurs, réseaux ${tailles.join(' ')})`);
    console.log(lignes.join('\n') + '\n');
  }
} else if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const n = sim.modes[mode].equipes.length, nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, pirates = 0, surt = 0, ticks = 0, efface = 0, ms = 0;
    const parts = new Array(nt).fill(0);
    const N = Number(process.argv[3] || 30);
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const t0 = performance.now(), s = jouer(g * 7919, config), e = s.etat;
      ms += performance.now() - t0;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { pirates += e.nh[c]; surt += e.ns[c]; efface += e.bz[c]; }
      for (let t = 0; t < nt; t++) parts[t] += e.tt[t];
      ticks += s.k();
    }
    const parManche = (x) => (x / N / 3).toFixed(1);
    const moy = parts.map((p) => (p / N / 3 / 1000).toFixed(0)).join('/');
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · par manche : pirates ${parManche(pirates)}, surtensions ${parManche(surt)}, effacées ${parManche(efface)} · points ${moy} · partie ${(ticks / N / 20).toFixed(0)} s · ${(ms * 1000 / ticks).toFixed(0)} µs par tick (robots compris)`);
  }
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
  // 40e et 60e centiles de sa meilleure part (%) et de ses pirates aident à régler les objectifs a et b.
  const filtre = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const N = 20, parts = [], pir = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        if (e.mx[e.eq[0]] >= L.a * 10) e2++;
        if (e.nh[0] >= L.b) e3++;
        parts.push(Math.floor(e.mx[e.eq[0]] / 10)); pir.push(e.nh[0]);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(gagnes).padStart(2)}/${N} ★2 ${String(e2).padStart(2)} ★3 ${String(e3).padStart(2)}`);
      if (f === 2) detail = `  [f3 part ${centile(parts, 0.4)}-${centile(parts, 0.6)} %, pirates ${centile(pir, 0.4)}-${centile(pir, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}${detail}`);
  }
}
void parEquipe;
