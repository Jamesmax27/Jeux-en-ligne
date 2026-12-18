// Arène du Vide — photos du match de robots qui passe derrière les menus (jeu/85-demo.js), menus cachés,
// avec la carte graphique de la machine : captures/arene-du-vide/demo/<n>.png (ignoré par git).
// node sources/arene-du-vide/outils/demo.mjs [nombre de photos] [largeur] [hauteur]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
const N = Number(process.argv[2] || 6), L = Number(process.argv[3] || 1280), H = Number(process.argv[4] || 720);
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const SORTIE = path.join(RACINE, 'captures', 'arene-du-vide', 'demo');
fs.mkdirSync(SORTIE, { recursive: true });
const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1 })).newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erreurs.push(m.type() + ': ' + m.text()); });
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(2500);
await page.addStyleTag({ content: '.ecran { display: none !important; }' });
for (let i = 1; i <= N; i++) {
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(SORTIE, `${i}.png`) });
}
console.log(`${N} photos dans ${path.relative(RACINE, SORTIE)}`);
console.log('erreurs', erreurs.length ? '\n' + [...new Set(erreurs)].join('\n') : 'aucune');
await nav.close();
