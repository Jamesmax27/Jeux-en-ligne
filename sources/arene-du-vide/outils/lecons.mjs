// Arène du Vide — photographie les leçons animées des défis (mode test du jeu, sans partie) :
// captures/arene-du-vide/lecons/<défi>-<largeur>.png, en souris puis au doigt.
// node sources/arene-du-vide/outils/lecons.mjs [largeur] [hauteur] [tactile]
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
const L = Number(process.argv[2] || 1280), H = Number(process.argv[3] || 720), TOUCHE = process.argv[4] === 'tactile';
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const SORTIE = path.join(RACINE, 'captures', 'arene-du-vide', 'lecons');
const fs = await import('node:fs');
fs.mkdirSync(SORTIE, { recursive: true });
const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, hasTouch: TOUCHE, isMobile: TOUCHE, deviceScaleFactor: 1 });
await ctx.addInitScript(() => { window.JEL_DEBUG = 1; });
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(1200);
for (const n of [1, 2, 3, 4, 5, 6, 7]) {
  const ok = await page.evaluate((k) => window.ADV_TEST.lecon(k), n);
  await page.waitForTimeout(1100);
  await page.screenshot({ path: path.join(SORTIE, `${n}-${L}.png`) });
  if (!ok) erreurs.push(`leçon ${n} non montrée`);
}
console.log(`photos dans ${path.relative(RACINE, SORTIE)}`);
console.log('erreurs', erreurs.length ? '\n' + erreurs.join('\n') : 'aucune');
await nav.close();
