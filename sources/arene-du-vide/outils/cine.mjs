// Arène du Vide — images de la cinématique d'ouverture (jeu/86-cinematique.js), avec la carte graphique
// de la machine (qualité 2), en mode test : pour chaque temps demandé, le film est rejoué depuis t − 1,5 s
// puis figé sur l'image t. Sortie : captures/arene-du-vide/cine/, et une planche-contact (cine-planche.png).
// node sources/arene-du-vide/outils/cine.mjs [t…] [--qualite 0|1|2] [--l 1280 --h 720] [--sans-planche]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const L = +opt('l', 1280), H = +opt('h', 720), Q = +opt('qualite', 2);
const AVEC_VALEUR = ['--qualite', '--l', '--h'];
const voulus = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && AVEC_VALEUR.includes(args[i - 1]))).map(Number).filter((x) => x >= 0);
const TEMPS = voulus.length ? voulus : [0.5, 2, 4, 6, 7.5, 8.8, 10.2, 11.6, 12.5, 13.4, 14.3, 15.6, 16.3, 17.2, 17.8, 19.5, 20.5, 21.6, 22.8, 25, 29, 33];
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const SORTIE = path.join(RACINE, 'captures', 'arene-du-vide', 'cine');
fs.mkdirSync(SORTIE, { recursive: true });
const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1 });
await ctx.addInitScript((q) => {
  window.JEL_DEBUG = 1;
  window.ADV_QUALITE = q;
  window.JEL_SAUVEGARDES = { 'save_arene-du-vide': JSON.stringify({ v: 1, niveau: 1, score: 0, options: { qualite: q } }) };
}, Q);
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(800);
const fichiers = [];
for (const t of TEMPS) {
  const ok = await page.evaluate((t) => window.ADV_TEST && window.ADV_TEST.cine(t, true), t);
  if (!ok) { console.log('pas de mode test ou pas de WebGL2'); process.exit(1); }
  const debut = Date.now();
  let etat = null;
  while (Date.now() - debut < 8000) {
    etat = await page.evaluate(() => window.ADV_TEST.cineEtat());
    if (!etat.actif || etat.t >= t - 1e-6) break;
    await page.waitForTimeout(50);
  }
  if (!etat || !etat.actif) { console.log('t =', t, ': la cinématique s\'est arrêtée avant'); erreurs.push('cinématique arrêtée avant ' + t); continue; }
  await page.waitForTimeout(160);          // deux ou trois images sur la pose figée (brume, lissage de la visée)
  const nom = `cine-${String(t.toFixed(1)).padStart(4, '0')}.png`;
  await page.screenshot({ path: path.join(SORTIE, nom) });
  fichiers.push([t, etat.plan, nom]);
  console.log('t =', t, '· plan', etat.plan);
}
const q = await page.evaluate(() => window.ADV_TEST.qualite && window.ADV_TEST.qualite());
console.log('qualité', q && q.niveau, '· échelle', q && q.echelle);
if (!args.includes('--sans-planche') && fichiers.length > 1) {
  // planche-contact : 4 images par ligne, temps et plan sous chaque image
  const html = `<html><body style="margin:0;background:#111;color:#ddd;font:14px sans-serif;display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:6px">${
    fichiers.map(([t, p, n]) => `<figure style="margin:0"><img src="${pathToFileURL(path.join(SORTIE, n)).href}" style="width:100%;display:block"><figcaption>${t.toFixed(1)} s · plan ${p}</figcaption></figure>`).join('')}</body></html>`;
  const fic = path.join(SORTIE, 'planche.html');
  fs.writeFileSync(fic, html);
  const p2 = await ctx.newPage();
  await p2.setViewportSize({ width: 1600, height: 400 });
  await p2.goto(pathToFileURL(fic).href);
  await p2.waitForTimeout(300);
  await p2.screenshot({ path: path.join(SORTIE, 'cine-planche.png'), fullPage: true });
  console.log('planche :', path.join(SORTIE, 'cine-planche.png'));
}
console.log('erreurs', erreurs.length ? [...new Set(erreurs)].join('\n') : 'aucune');
await nav.close();
process.exit(erreurs.length ? 1 : 0);
