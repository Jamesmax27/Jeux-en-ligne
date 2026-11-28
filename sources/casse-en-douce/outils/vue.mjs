#!/usr/bin/env node
// ==========================================================================
// vue.mjs — mise au point du rendu : dessine un lieu depuis un ou plusieurs points de vue, sans le jeu.
//
//   node sources/casse-en-douce/outils/vue.mjs <lieu> <étage>,<x>,<z>,<lacet°>[,<tangage°>[,<hauteur>]] … [--lampes 0|1|2] [--l 1280 --h 720] [--nom n]
//
// lacet : 0 = vers le nord (z décroissant), 90 = vers l'est. Images : captures/casse-en-douce/vue-<lieu>-<n>.png
// ==========================================================================
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { texteSim, RACINE, SOURCES } from './charger.mjs';

const args = process.argv.slice(2);
const opt = (nom, def) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? args[i + 1] : def; };
const reste = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const lieu = reste[0] || 'maison';
const vues = reste.slice(1).map((v) => v.split(',').map(Number));
if (!vues.length) vues.push([1, 27, 30, 0, 0]);
const L = Number(opt('l', 1280)), Hh = Number(opt('h', 720)), lampes = opt('lampes', null), nom = opt('nom', 'vue');

const lire = (f) => readFile(f, 'utf8');
const moteurTR = await lire(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'));
const sim = await texteSim();
const gl = await lire(path.join(SOURCES, 'rendu', 'gl.js'));
const modeles = await lire(path.join(SOURCES, 'rendu', 'modeles.js'));
const monde = await lire(path.join(SOURCES, 'rendu', 'monde.js'));
let scene = '';
try { scene = await lire(path.join(SOURCES, 'rendu', 'scene.js')); } catch { /* pas encore écrit */ }

const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="c"></canvas>
<script>${moteurTR}</script><script>${sim}</script><script>${gl}</script><script>${modeles}</script><script>${monde}</script><script>${scene}</script>
<script>
window.erreurs = [];
window.addEventListener('error', function (e) { window.erreurs.push(e.message); });
window.preparer = function (lieu, lampes) {
  var S = window.JEL_SIM, TR = window.JEL_TR;
  var cfg = TR.configMode(S, { mode: 'coop', carte: lieu, niveau: 3 }, 1, 7);
  var s = new TR.Simulation(S, 7, cfg);
  for (var i = 0; i < 40; i++) s.avancer([]);
  var N = S.outils.lieuBati(lieu);
  if (lampes !== null) for (var k = 0; k < s.etat.pi.length; k++) if (!N.pieces[k].ext) s.etat.pi[k] = lampes;
  var c = document.getElementById('c');
  var m = window.CED_GL.creer(c, { capture: true });
  if (!m) { window.erreurs.push('WebGL2 : ' + window.CED_GL.erreur); return null; }
  m.taille(innerWidth, innerHeight, 1);
  var t0 = performance.now();
  var monde = window.CED_MONDE.creer(m, N, S);
  window.ctx = { S: S, s: s, N: N, m: m, monde: monde, scene: window.CED_SCENE ? window.CED_SCENE.creer(m, monde, N, S) : null };
  return { lots: monde.lots.length, sommets: monde.sommets, ms: Math.round(performance.now() - t0) };
};
window.dessiner = function (e, x, z, lacet, tangage, hauteur) {
  var X = window.ctx, HE = X.S.donnees.HE;
  var vue = { e: e, x: x, z: z, y: e * HE + (hauteur || 1.62), h: 0, t: 3, dt: 1, alpha: 1 };
  var la = lacet * Math.PI / 180, ta = (tangage || 0) * Math.PI / 180;
  X.m.debut({ x: x, y: vue.y, z: z, lacet: la, tangage: ta, fov: 1.25, temps: 3, brume: [0.012, 0.018, 0.04], densite: 0.012 });
  X.monde.situer(vue);
  if (X.scene) X.scene.lumieres(X.s.etat, vue, { moi: -1, lampe: !!window.LAMPE, lacet: la, tangage: ta });
  X.monde.dessinerFixe(X.s.etat, vue);
  if (X.scene) X.scene.dessiner(X.s.etat, vue, { moi: -1 });
  X.monde.dessinerVerre();
  X.m.fin();
  return { dessines: X.monde.dessines };
};
</script></body></html>`;

const { chromium } = await import('playwright');
const nav = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' });
const page = await nav.newPage({ viewport: { width: L, height: Hh } });
page.on('console', (m) => { if (m.type() === 'error') console.log('console :', m.text()); });
await page.setContent(html);
if (args.includes('--torche')) await page.evaluate(() => { window.LAMPE = 1; });
const info = await page.evaluate(([l, la]) => window.preparer(l, la === null ? null : Number(la)), [lieu, lampes]);
console.log('préparation :', JSON.stringify(info), 'erreurs :', JSON.stringify(await page.evaluate(() => window.erreurs)));
const sortie = path.join(RACINE, 'captures', 'casse-en-douce');
await mkdir(sortie, { recursive: true });
let i = 0;
for (const v of vues) {
  const r = await page.evaluate((q) => window.dessiner(q[0], q[1], q[2], q[3], q[4], q[5]), v);
  const f = path.join(sortie, `${nom}-${lieu}-${++i}.png`);
  await writeFile(f, await page.screenshot());
  console.log(`vue ${i} (${v.join(', ')}) : ${JSON.stringify(r)} → ${path.relative(RACINE, f)}`);
}
console.log('erreurs :', JSON.stringify(await page.evaluate(() => window.erreurs)));
await nav.close();
