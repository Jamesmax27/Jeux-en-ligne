// Arène du Vide — affiche du jeu (window.JEL_AFFICHE) en 600 × 800, mesurée comme par le robot
// (luminosité, contraste, image occupée) : captures/arene-du-vide/affiche.png.
// node sources/arene-du-vide/outils/affiche.mjs ['{"cam":[x,y,z],"regard":[x,y,z],…}']   (réglages essayés)
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const { mesurerImage } = await import(pathToFileURL(path.join(RACINE, 'scripts', 'jaquette-sans-texte.mjs')).href);
const reglages = process.argv[2] ? JSON.parse(process.argv[2]) : null;
const SORTIE = path.join(RACINE, 'captures', 'arene-du-vide');
const fs = await import('node:fs');
fs.mkdirSync(SORTIE, { recursive: true });
const nav = await chromium.launch({ channel: 'msedge', args: process.env.ADV_LOGICIEL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 1 });
await ctx.addInitScript((r) => { window.JEL_AFFICHE = 1; if (r) { window.JEL_DEBUG = 1; window.ADV_AFFICHE = r; } }, reglages);
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(2200);
const png = await page.screenshot();
const fichier = path.join(SORTIE, process.env.ADV_NOM || 'affiche.png');
fs.writeFileSync(fichier, png);
const boutons = await page.evaluate(() => [...document.querySelectorAll('button, a, input')].filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden'; }).length);
const m = await mesurerImage(nav, png);
console.log(`${path.relative(RACINE, fichier)} : luminosité ${m.luminosite} (45 au moins), contraste ${m.contraste} (22 au moins), image occupée ${Math.round(m.details * 100)} % (20 % au moins), boutons visibles ${boutons}`);
console.log('erreurs', erreurs.length ? '\n' + erreurs.join('\n') : 'aucune');
await nav.close();
