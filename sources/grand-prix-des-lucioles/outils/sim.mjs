#!/usr/bin/env node
// Grand Prix des Lucioles : outil d'équilibre (à la main, rien de bloquant). Fait rouler des robots et résume :
//   node sources/grand-prix-des-lucioles/outils/sim.mjs plan [dossier]  circuits : longueur, coins, écarts entre
//                                                                      parties ; avec un dossier, une image de
//                                                                      chaque circuit (Edge sans fenêtre, sans port)
//   node sources/grand-prix-des-lucioles/outils/sim.mjs modes           modes en ligne : victoires par place de
//                                                                      départ, chocs, durée, temps par tick
//   node sources/grand-prix-des-lucioles/outils/sim.mjs cases           chaque circuit : temps d'un robot fort seul
//                                                                      depuis chaque case de la grille
//   node sources/grand-prix-des-lucioles/outils/sim.mjs duel            forces en duel
//   node sources/grand-prix-des-lucioles/outils/sim.mjs niveaux [N] [1,5,…] chaque niveau de la carrière : victoires du
//                                                                      joueur (robot de force 2, 3 ou 5 à sa place,
//                                                                      à la vitesse d'un joueur), étoiles 2 et 3
//   node sources/grand-prix-des-lucioles/outils/sim.mjs apercus         moments pour les images du jeu
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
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

let tempsTicks = 0, nbTicks = 0;
function jouer(graine, config, limite = 40000) {
  const s = new TR.Simulation(sim, graine, config);
  const t0 = process.hrtime.bigint();
  while (!s.resultat && s.k() < limite) s.avancer([]);
  tempsTicks += Number(process.hrtime.bigint() - t0); nbTicks += s.k();
  return s;
}
const quoi = process.argv[2] || 'modes';
const s1 = (t) => (t / 20).toFixed(1);
const pc = (a, b) => (b ? Math.round((100 * a) / b) : 0) + ' %';

// --- Plan des circuits ---------------------------------------------------------------------------------
export function controlerCircuit(ca) {
  const G = O.trace(ca), src = O.CIRCUITS[ca].p, n = src.length, pb = [];
  // Chaque côté contient ses deux arrondis.
  for (let i = 0; i < n; i++) {
    const a = G.V[i], b = G.V[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (G.coins[i] + G.coins[(i + 1) % n] > l + 1) pb.push(`côté ${i} trop court pour ses arrondis (${(l / 1000).toFixed(1)} m)`);
  }
  for (let i = 0; i < n; i++) if (G.V[i][2] < 6000) pb.push(`coin ${i} : rayon ${G.V[i][2] / 1000} m (6 m au moins)`);
  // Écart entre deux parties qui ne se suivent pas (à plus de 20 m le long de la piste) : 9 m au moins.
  let min = 1e9, ou = null;
  for (let i = 0; i < G.M; i++) for (let j = i + 1; j < G.M; j++) {
    const ds = Math.min(Math.abs(G.A[i] - G.A[j]), G.L - Math.abs(G.A[i] - G.A[j]));
    if (ds < 20000) continue;
    const d = Math.hypot(G.X[i] - G.X[j], G.Y[i] - G.Y[j]);
    if (d < min) { min = d; ou = [G.A[i], G.A[j]]; }
  }
  if (min < 9000) pb.push(`deux parties à ${(min / 1000).toFixed(1)} m (s = ${(ou[0] / 1000).toFixed(0)} et ${(ou[1] / 1000).toFixed(0)} m)`);
  // Segments réguliers.
  let lmin = 1e9, lmax = 0;
  for (let i = 0; i < G.M; i++) { lmin = Math.min(lmin, G.LS[i]); lmax = Math.max(lmax, G.LS[i]); }
  if (lmin < 300) pb.push(`segment trop court (${lmin})`);
  // Ligne droite autour de la ligne : 6 m au moins avant (la grille), 3 m après.
  let avant = 0, apres = 0;
  for (let i = G.M - 1; i >= 0 && Math.abs(O.ecartAngle(G.AT[i], G.AT[(i + 1) % G.M])) < 8; i--) avant = G.L - G.A[i];
  for (let i = 0; i < G.M && Math.abs(O.ecartAngle(G.AT[i], G.AT[(i + 1) % G.M])) < 8; i++) apres = G.A[i + 1];
  if (avant < 6000) pb.push(`ligne droite avant la ligne : ${(avant / 1000).toFixed(1)} m (6 au moins)`);
  if (apres < 3000) pb.push(`ligne droite après la ligne : ${(apres / 1000).toFixed(1)} m (3 au moins)`);
  // Obstacles dans la piste et loin de la ligne et de la grille.
  for (const o of O.CIRCUITS[ca].o) {
    const s = o[1] * 1000;
    if (s < 4000 || s > G.L - 8000) pb.push(`obstacle ${o[0]} à ${o[1]} m : trop près de la ligne ou de la grille`);
    if (s >= G.L) pb.push(`obstacle ${o[0]} au-delà du tour`);
  }
  return { L: G.L, M: G.M, ecart: min, lmin, lmax, pb };
}

async function dessinerPlans(sortie) {
  mkdirSync(sortie, { recursive: true });
  const require = createRequire(path.join(RACINE, 'package.json'));
  const { chromium } = require('playwright');
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
  const p = await b.newPage({ viewport: { width: 900, height: 900 } });
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    const P = O.piste(ca), G = P.G, lg = O.ligneDe(P);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < G.M; i++) { x0 = Math.min(x0, G.X[i]); y0 = Math.min(y0, G.Y[i]); x1 = Math.max(x1, G.X[i]); y1 = Math.max(y1, G.Y[i]); }
    const m = 6000, w = x1 - x0 + 2 * m, h = y1 - y0 + 2 * m, k = 860 / Math.max(w, h);
    const X = (x) => ((x - x0 + m) * k).toFixed(1), Y = (y) => ((y - y0 + m) * k).toFixed(1);
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" style="background:#123">`;
    const pts = []; for (let i = 0; i <= G.M; i++) pts.push(`${X(G.X[i % G.M])},${Y(G.Y[i % G.M])}`);
    svg += `<polyline points="${pts.join(' ')}" fill="none" stroke="#c9b48a" stroke-width="${(2 * O.HL * k).toFixed(1)}" stroke-linejoin="round"/>`;
    svg += `<polyline points="${pts.join(' ')}" fill="none" stroke="#7a6a50" stroke-width="1"/>`;
    // Trajectoire des robots (depuis la voie du milieu).
    const tp = []; let kk = 4;
    for (let i = 0; i <= lg.ns; i++) { const j = i % lg.ns, d = O.voieD(kk); tp.push(`${X(lg.cx[j] + lg.nx[j] * d / 1024)},${Y(lg.cy[j] + lg.ny[j] * d / 1024)}`); kk = lg.suiv[j * 9 + kk]; }
    svg += `<polyline points="${tp.join(' ')}" fill="none" stroke="#ff4fd8" stroke-width="2"/>`;
    // Ligne, grille, obstacles.
    const q0 = O.pointPiste(G, 0, -O.HL), q1 = O.pointPiste(G, 0, O.HL);
    svg += `<line x1="${X(q0.x)}" y1="${Y(q0.y)}" x2="${X(O.pointPiste(G, 0, O.HL).x)}" y2="${Y(O.pointPiste(G, 0, O.HL).y)}" stroke="#fff" stroke-width="4"/>`;
    for (let i = 0; i < 8; i++) { const g = O.grille(P, i, 8), q = O.pointPiste(G, g[0], g[1]); svg += `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${(O.RV * k).toFixed(1)}" fill="#3d8bff"/>`; }
    for (const o of P.turbos) { const q = O.pointPiste(G, o.s, o.d); svg += `<rect x="${X(q.x - 800)}" y="${Y(q.y - 800)}" width="${(1600 * k).toFixed(1)}" height="${(1600 * k).toFixed(1)}" fill="#ffd23a"/>`; }
    for (const o of P.cailloux) svg += `<circle cx="${X(o.x)}" cy="${Y(o.y)}" r="${(o.r * k).toFixed(1)}" fill="#888"/>`;
    for (const o of P.flaques) { const q = O.pointPiste(G, o.s, o.d); svg += `<circle cx="${X(q.x)}" cy="${Y(q.y)}" r="${(o.ld * k).toFixed(1)}" fill="#3a8fd0" opacity=".7"/>`; }
    for (const o of P.brindilles) { const a = O.pointPiste(G, o.s, o.d0), a1 = [a.x, a.y], bq = O.pointPiste(G, o.s, o.d1); svg += `<line x1="${X(a1[0])}" y1="${Y(a1[1])}" x2="${X(bq.x)}" y2="${Y(bq.y)}" stroke="#8b5a2b" stroke-width="5"/>`; }
    for (const o of P.gouttes) svg += `<circle cx="${X(o.x)}" cy="${Y(o.y)}" r="${(O.GOUTTE_R * k).toFixed(1)}" fill="none" stroke="#9ff" stroke-width="2"/>`;
    // Repères tous les 10 m.
    for (let s = 10000; s < G.L; s += 10000) { const q = O.pointPiste(G, s, 0); svg += `<text x="${X(q.x)}" y="${Y(q.y)}" fill="#fff" font-size="11" font-family="sans-serif">${s / 1000}</text>`; }
    svg += `<text x="10" y="20" fill="#fff" font-size="16" font-family="sans-serif">${O.CARTES[ca]} : ${(G.L / 1000).toFixed(0)} m</text></svg>`;
    await p.setContent(`<body style="margin:0">${svg}</body>`);
    await p.screenshot({ path: path.join(sortie, `plan-${ca}-${O.CARTES[ca]}.png`) });
  }
  await b.close();
}

if (quoi === 'plan') {
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    const r = controlerCircuit(ca);
    console.log(`${ca} ${O.CARTES[ca].padEnd(12)} ${(r.L / 1000).toFixed(1)} m, ${r.M} points (segments ${r.lmin} à ${r.lmax}), écart mini ${(r.ecart / 1000).toFixed(1)} m${r.pb.length ? ' ✗ ' + r.pb.join(' ; ') : ' ✓'}`);
  }
  if (process.argv[3]) await dessinerPlans(process.argv[3]);
}

// --- Modes en ligne ---------------------------------------------------------------------------------------
if (quoi === 'modes') {
  const N = +(process.argv[3] || 40);
  for (const mode of O.MODES) {
    const eqs = sim.modes[mode].equipes, n = eqs.length, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0), parCase = new Array(n).fill(0), pl1 = new Array(n).fill(0);
    let nuls = 0, chocs = 0, ticks = 0, prem = 0, nprem = 0;
    tempsTicks = 0; nbTicks = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = jouer(g * 7919, config), r = s.resultat, e = s.etat;
      ticks += s.k();
      if (!r) { console.log('  ✗ partie sans fin', mode, g); continue; }
      if (r.gagnant < 0) nuls++; else gains[r.gagnant]++;
      for (let c = 0; c < n; c++) chocs += e.nch[c];
    }
    // Victoires de manche selon la case de départ (une manche, toutes les graines).
    for (let g = 1; g <= N; g++) {
      for (let man = 0; man < 3; man++) {
        const config = TR.configMode(sim, { mode, niveau: 3 }, 0, g * 104729 + man);
        config.ctl = config.ctl.map(() => 3);
        const s = new TR.Simulation(sim, g * 104729 + man, config);
        const cases = []; for (let c = 0; c < n; c++) cases.push(O.caseDepart(s.etat, c));
        while (s.etat.ph !== 2 && s.k() < 5000) s.avancer([]);
        const e = s.etat;
        for (let c = 0; c < n; c++) if (e.pl[c] === 1) pl1[cases[c]]++;
        for (let c = 0; c < n; c++) if (e.ar[c]) { prem += e.ar[c] - e.t0; nprem++; break; }
      }
    }
    console.log(`${mode.padEnd(8)} ${N} parties : équipes ${gains.map((v) => pc(v, N)).join(' / ')}, nulles ${nuls} ; durée ${s1(ticks / N)} s ; chocs ${(chocs / N / n).toFixed(1)} par bolide ; ${(tempsTicks / Math.max(1, nbTicks) / 1000).toFixed(1)} µs/tick`);
    console.log(`         victoires de manche par case de départ (robots forts) : ${pl1.map((v) => v).join(' ')}`);
  }
}

// --- Temps depuis chaque case ---------------------------------------------------------------------------
if (quoi === 'cases') {
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    const tps = [];
    for (let i = 0; i < 8; i++) {
      let tot = 0, N = 6;
      for (let g = 1; g <= N; g++) {
        // Un seul bolide (le camp i), robot très fort, seul en piste, posé sur la case i d'une grille de 8.
        const s = new TR.Simulation(sim, g, { mode: 'chacun8', carte: O.CARTES[ca], camps: 8, ctl: [3, 3, 3, 3, 3, 3, 3, 3] });
        const e = s.etat;
        for (let c = 0; c < 8; c++) if (O.caseDepart(e, c) !== i) e.ac[c] = 0;
        while (s.etat.ph !== 2 && s.k() < 4000) s.avancer([]);
        const f = s.etat; let t = 0;
        for (let c = 0; c < 8; c++) if (f.ac[c]) t = f.ar[c] ? f.ar[c] - f.t0 : 9999;
        tot += t;
      }
      tps.push(tot / 6);
    }
    const mi = Math.min(...tps), ma = Math.max(...tps);
    console.log(`${O.CARTES[ca].padEnd(12)} ${tps.map(s1).join(' ')} s (écart ${s1(ma - mi)} s)`);
  }
}

// --- Duel : forces ---------------------------------------------------------------------------------------
if (quoi === 'duel') {
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let ga = 0, gb = 0, nul = 0;
    for (let g = 1; g <= 60; g++) {
      const sens = g % 2;
      const config = TR.configMode(sim, { mode: 'duel', niveau: 2 }, 0, g);
      config.ctl = sens ? [b, a] : [a, b];
      const r = jouer(g * 31 + 5, config).resultat;
      if (!r || r.gagnant < 0) nul++; else if (r.gagnant === (sens ? 1 : 0)) ga++; else gb++;
    }
    console.log(`niveau ${a} contre ${b} : ${ga} / ${gb} / ${nul} nulles`);
  }
}

// --- Carrière ---------------------------------------------------------------------------------------------
export function niveau(niv, f, N, g0 = 0) {
  const L = O.NIVEAUX[niv - 1];
  let v = 0, e2 = 0, e3 = 0;
  for (let g = 1; g <= N; g++) {
    const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
    const s = jouer((g + g0) * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat, r = s.resultat;
    const gagne = r && r.gagnant === e.eq[0];
    if (gagne) v++;
    if (e.ar[0] && e.ar[0] - e.t0 <= L.a * 20) e2++;
    if (e.ar[0] && e.no[0] <= L.b) e3++;
  }
  return { v, e2, e3 };
}
if (quoi === 'niveaux' || quoi === 'carriere') {
  const N = +(process.argv[3] || 100), liste = process.argv[4] ? process.argv[4].split(',').map(Number) : O.NIVEAUX.map((_, i) => i + 1);
  console.log(`niv  n  circuit       force 2   force 3   force 5   (défi temps, défi chocs : force 3)`);
  for (const niv of liste) {
    const L = O.NIVEAUX[niv - 1], r = [1, 2, 3].map((f) => niveau(niv, f, N));
    console.log(`${String(niv).padStart(3)} ${String(L.n).padStart(2)}  ${O.CARTES[L.ca].padEnd(12)} ${r.map((x) => pc(x.v, N).padStart(8)).join('  ')}   (${pc(r[1].e2, N)}, ${pc(r[1].e3, N)})`);
  }
}

// --- Images du jeu ----------------------------------------------------------------------------------------
if (quoi === 'apercus') {
  // Le joueur (camp 0) au milieu d'un peloton, près d'un obstacle devant lui. Même configuration que
  // F.regles.apercu (30-regles.js) : le joueur est mené par un robot de niveau 2, comme dans 90-fin.js.
  const ICI_OBST = (P, s) => {
    let n = 0;
    for (const nom of ['turbos', 'brindilles', 'cailloux', 'flaques', 'gouttes']) for (const o of P[nom]) { const d = ((o.s - s) % P.L + P.L) % P.L; if (d > 1500 && d < 9000) n++; }
    return n;
  };
  for (const [nom, spec, t0, t1] of [['image 1 (niveau 8)', { niv: 8 }, 90, 400], ['image 2 (4 contre 4, mare)', { mode: 'equipes', carte: 'mare' }, 250, 650], ['image 3 (8, grand tour)', { mode: 'chacun8', carte: 'grandtour' }, 300, 700]]) {
    let best = null;
    for (let g = 1; g <= 40; g++) {
      let config;
      if (spec.niv) { const L = O.NIVEAUX[spec.niv - 1]; config = { niv: spec.niv, camps: L.n, ctl: [2, 1, 2, 1, 2, 1, 2, 1].slice(0, L.n) }; }
      else { config = TR.configMode(sim, { mode: spec.mode, niveau: 2 }, 1, g); config.carte = spec.carte; config.ctl = config.ctl.map((x) => x || 2); }
      const s = new TR.Simulation(sim, g, config);
      while (s.etat.ph !== 1) s.avancer([]);
      const P = O.piste(s.etat.ca, s.etat.om);
      for (let t = 0; t < t1 && s.etat.ph === 1; t++) {
        s.avancer([]);
        const e = s.etat; if (e.ar[0] || t < t0 || e.cu[0] > e.k) continue;
        let n = 0;
        for (let c = 1; c < e.nc; c++) if (e.ac[c] && !e.ar[c] && Math.hypot(e.px[c] - e.px[0], e.py[c] - e.py[0]) < 6000) n++;
        const sc = Math.min(n, 5) * 2 + Math.min(ICI_OBST(P, e.ss[0]), 2) * 3;
        if (!best || sc > best.sc) best = { sc, graine: g, ticks: s.k(), proches: n };
      }
    }
    console.log(nom, JSON.stringify(best));
  }
}
