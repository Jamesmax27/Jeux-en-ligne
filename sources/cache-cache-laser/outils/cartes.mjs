#!/usr/bin/env node
// Cache-Cache Laser : aide au dessin des labyrinthes (à la main, rien de bloquant). Tire au hasard des plans
// symétriques par les huit symétries du carré, les juge à 7, 9 et 11 pièces de côté (toutes les pièces libres
// atteignables, aucune vue entre deux places de départ, ouverture, vue la plus longue) et affiche les meilleurs,
// prêts à recopier dans sim/00-donnees.js. Le jeu n'utilise plus que 9 et 11 pièces (la place de départ à 7,
// d[0] des plans, n'est jamais lue) ; la marche avant de voir un adversaire se mesure ensuite avec
// node sources/cache-cache-laser/outils/sim.mjs depart (3 m au moins, contrôlé par essais.mjs).
//   node sources/cache-cache-laser/outils/cartes.mjs <thème> [essais] [graine]
// Thèmes : colonnes, cellules, cloisons, mixte.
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

const theme = process.argv[2] || 'mixte', ESSAIS = Number(process.argv[3]) || 3000;
let graine = Number(process.argv[4]) || 12345;
function hasard() { graine = (graine + 0x6D2B79F5) >>> 0; let z = graine; z = Math.imul(z ^ (z >>> 15), z | 1); z ^= z + Math.imul(z ^ (z >>> 7), z | 61); return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }

// Éléments du huitième u ≥ v ≥ 0 (coordonnées doublées, jusqu'à 10).
const PIECES = [], MURS = [], POTEAUX = [];
for (let u = 0; u <= 10; u += 2) for (let v = 0; v <= u; v += 2) PIECES.push([u, v]);
for (let u = 1; u <= 9; u += 2) for (let v = 0; v <= 10; v += 2) if (v <= u + 1) MURS.push(['v', u, v]);
for (let u = 0; u <= 10; u += 2) for (let v = 1; v <= 9; v += 2) if (v <= u + 1) MURS.push(['h', u, v]);
for (let u = 1; u <= 9; u += 2) for (let v = 1; v <= u; v += 2) POTEAUX.push([u, v]);
const PROBA = {
  colonnes: { b: 0.22, m: 0.06, p: 0.1 },
  cellules: { b: 0.03, m: 0.42, p: 0.0 },
  cloisons: { b: 0.06, m: 0.3, p: 0.05 },
  mixte: { b: 0.12, m: 0.22, p: 0.06 },
}[theme];

function tirer() {
  const m = [];
  for (const [u, v] of PIECES) if (hasard() < PROBA.b) m.push(['b', u - 1, v - 1, u + 1, v + 1]);
  for (const [t, u, v] of MURS) if (hasard() < PROBA.m) m.push(t === 'v' ? ['m', u, v - 1, u, v + 1] : ['m', u - 1, v, u + 1, v]);
  for (const [u, v] of POTEAUX) if (hasard() < PROBA.p) m.push(['p', u, v]);
  return m;
}

const DEPARTS = { 7: [[6, 2], [6, 4], [4, 2]], 9: [[8, 2], [8, 4], [8, 6], [6, 2], [6, 4]], 11: [[10, 2], [10, 4], [10, 6], [10, 8], [8, 2], [8, 4], [8, 6]] };
// Paires de places qui partent ensemble : de 2 à 4 joueurs à 9 pièces, de 5 à 8 à 11 (7 : ancienne taille).
const PAIRES = { 7: [[0, 4]], 9: [[0, 2], [0, 4], [0, 6], [2, 4], [2, 6], [4, 6], [0, 3], [0, 5], [3, 5]], 11: [] };
for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) PAIRES[11].push([i, j]);
const CIBLE = { 7: 0.2, 9: 0.15, 11: 0.12 };

function juger(plan) {
  const idx = O.PLANS.length;
  O.PLANS.push({ d: [[6, 2], [8, 2], [10, 2]], m: plan });
  let note = 0;
  const d = [];
  for (const N of [7, 9, 11]) {
    const G = O.grilleDe(idx, N), NF = G.NF;
    // Pièces libres : centre sûr.
    const libres = [];
    for (let v = -N + 1; v < N; v += 2) for (let u = -N + 1; u < N; u += 2) {
      const cx = 2 * (u + N), cy = 2 * (v + N);
      if (G.sur[cy * NF + cx]) libres.push([cx, cy]);
    }
    if (libres.length < N * N * 0.55) { RAISONS.libres++; return null; }
    // Toutes atteignables.
    const D = O.distances(G, libres[0][0], libres[0][1]);
    for (const [x, y] of libres) if (D[y * NF + x] < 0) { RAISONS.poche++; return null; }
    // Départ : le premier sans vue entre places.
    let choisi = null;
    for (const dep of DEPARTS[N]) {
      const cx = 2 * (dep[0] + N), cy = 2 * (dep[1] + N);
      if (!G.sur[cy * NF + cx]) continue;
      O.PLANS[idx].d[(N - 7) >> 1] = dep;
      const pl = []; for (let i = 0; i < 8; i++) pl.push(O.placeAnneau(idx, N, i));
      let vue = false;
      for (const [i, j] of PAIRES[N]) if (O.voit(G, pl[i][0], pl[i][1], pl[j][0], pl[j][1])) { vue = true; break; }
      if (!vue) { choisi = dep; break; }
    }
    if (!choisi) { RAISONS['vue' + N]++; return null; }
    d.push(choisi);
    // Ouverture et vue la plus longue.
    const pts = libres.map(([x, y]) => O.centreCase(G, x, y));
    let vus = 0, total = 0, plus = 0;
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      total++;
      if (O.voit(G, pts[i][0], pts[i][1], pts[j][0], pts[j][1])) { vus++; const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1]; plus = Math.max(plus, dx * dx + dy * dy); }
    }
    const ouv = vus / total;
    note += Math.abs(ouv - CIBLE[N]) * 10 + Math.max(0, Math.sqrt(plus) / 1000 - (N === 11 ? 13 : N === 9 ? 11 : 9)) * 0.3;
  }
  return { note, d, plan };
}

const RAISONS = { libres: 0, poche: 0, vue7: 0, vue9: 0, vue11: 0 };
const bons = [];
// Connexe à 7, 9 et 11 ? (toutes les pièces libres atteignables)
function connexe(plan) {
  const idx = O.PLANS.length;
  O.PLANS.push({ d: [[6, 2], [8, 2], [10, 2]], m: plan });
  for (const N of [7, 9, 11]) {
    const G = O.grilleDe(idx, N), NF = G.NF, libres = [];
    for (let v = -N + 1; v < N; v += 2) for (let u = -N + 1; u < N; u += 2) { const cx = 2 * (u + N), cy = 2 * (v + N); if (G.sur[cy * NF + cx]) libres.push([cx, cy]); }
    if (!libres.length) return false;
    const D = O.distances(G, libres[0][0], libres[0][1]);
    for (const [x, y] of libres) if (D[y * NF + x] < 0) return false;
  }
  return true;
}
for (let i = 0; i < ESSAIS; i++) {
  const plan = tirer();
  let n = 0;
  while (!connexe(plan) && n++ < 60 && plan.length) plan.splice(Math.floor(hasard() * plan.length), 1);
  const j = juger(plan);
  if (j) bons.push(j);
}
bons.sort((a, b) => a.note - b.note);
console.log(`${theme} : ${bons.length} plans valables sur ${ESSAIS}`, RAISONS);
for (const b of bons.slice(0, 3)) {
  const idx = O.PLANS.length;
  O.PLANS.push({ d: b.d, m: b.plan });
  const G = O.grilleDe(idx, 11);
  const pl = []; for (let i = 0; i < 8; i++) pl.push(O.placeAnneau(idx, 11, i));
  const lignes = [];
  for (let y = 0; y < G.NF; y += 1) {
    let l = '';
    for (let x = 0; x < G.NF; x++) {
      let ch = G.mur[y * G.NF + x] ? '##' : '  ';
      for (let i = 0; i < 8; i++) { const c = O.caseDe(G, pl[i][0], pl[i][1]); if (c[0] === x && c[1] === y) ch = i + ' '; }
      l += ch;
    }
    lignes.push(l);
  }
  console.log(`note ${b.note.toFixed(2)} départs ${JSON.stringify(b.d)}`);
  console.log(JSON.stringify(b.plan));
  console.log(lignes.join('\n'));
}
