#!/usr/bin/env node
// Guerre des Circuits : cherche de bons instants pour les images du jeu (window.JEL_APERCU), en rejouant des
// parties entre robots exactement comme figer de jeu/90-fin.js (le joueur tenu par un robot de niveau 2).
// Les meilleurs instants (graine, tick) vont dans apercu de jeu/30-regles.js. À la main, rien de bloquant :
//   node sources/guerre-des-circuits/outils/apercus.mjs
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const fen = {};
new Function('window', 'self', 'globalThis', readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8'))(fen, fen, fen);
const TR = fen.JEL_TR;
const dossier = path.join(RACINE, 'sources', 'guerre-des-circuits', 'sim');
const texte = readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
const SIM = new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = SIM.outils;

function cases(e) { let n = 0, p = 0; for (const v of e.g) { if (v >= 0) n++; if (v > 0) p++; } return p / n; }
function cellule(e, x, y) { return [Math.floor((x + e.HS) / O.CELL), Math.floor((y + e.HS) / O.CELL)]; }

function chercher(mode, graines, note, k0, k1) {
  const res = [];
  for (const graine of graines) {
    const cfg = TR.configMode(SIM, { mode, niveau: 2 }, 1, graine);
    const c2 = JSON.parse(JSON.stringify(cfg));
    c2.ctl = c2.ctl.map((x) => x || 2);
    const s = new TR.Simulation(SIM, graine, c2);
    while (s.k() < k1 && !s.resultat) {
      s.avancer([]);
      const k = s.k();
      if (k < k0) continue;
      const v = note(s.etat);
      if (v > 0) res.push({ graine, k, v });
    }
  }
  res.sort((a, b) => b.v - a.v);
  // Un seul moment par graine.
  const vus = new Set(), out = [];
  for (const r of res) { if (vus.has(r.graine)) continue; vus.add(r.graine); out.push(r); if (out.length >= 6) break; }
  return out;
}

const P = O.PREPARATION;
// 1 (téléphone, huit drones) : une bande annoncée qui passe près de moi, circuit bien peint, moi en surtension ou
// un éclair proche.
const n1 = chercher('chacun8', Array.from({ length: 40 }, (_, i) => i + 1), (e) => {
  if (e.ph !== 1 || e.bo < 0 || e.k >= e.bt || e.bt - e.k > 30 || e.bt - e.k < 12) return 0;
  const [i, j] = cellule(e, e.px[0], e.py[0]), a = e.bo === 0 ? j : i;
  const d = a < e.bs ? e.bs - a : a >= e.bs + e.bw ? a - (e.bs + e.bw - 1) : 0;
  if (d < 1 || d > 4) return 0;
  const p = cases(e); if (p < 0.5) return 0;
  return p + (e.su[0] > e.k ? 0.5 : 0) + (e.cc[0] > 60 ? 0.2 : 0);
}, P + 300, P + 1400);
// 2 (téléphone, quatre contre quatre) : je suis posé sur une puce, l'anneau à moitié plein ; circuit à moitié peint.
const n2 = chercher('equipes', Array.from({ length: 40 }, (_, i) => i + 1), (e) => {
  if (e.ph !== 1) return 0;
  const pl = O.plateauDe(e);
  let ok = 0;
  for (let p = 0; p < pl.procs.length; p++) { const x = e.xk[p * O.CAMPS + 0]; if (x >= 8 && x <= 14) ok = 1; }
  if (!ok) return 0;
  const p = cases(e); if (p < 0.4) return 0;
  return p + (e.bo >= 0 ? 0.3 : 0);
}, P + 200, P + 1400);
// 3 (ordinateur, quatre drones) : le faisceau à mi-chemin, circuit très peint, une surtension en cours.
const n3 = chercher('chacun4', Array.from({ length: 40 }, (_, i) => i + 1), (e) => {
  if (e.ph !== 1 || e.bo < 0 || e.k < e.bt) return 0;
  const f = (e.k - e.bt + 1) / O.BAL_PASSAGE; if (f < 0.35 || f > 0.6) return 0;
  const p = cases(e); if (p < 0.55) return 0;
  let su = 0; for (let c = 0; c < e.nc; c++) if (e.su[c] > e.k) su = 1;
  return p + su * 0.4;
}, P + 300, P + 1300);
console.log('1', JSON.stringify(n1));
console.log('2', JSON.stringify(n2));
console.log('3', JSON.stringify(n3));
