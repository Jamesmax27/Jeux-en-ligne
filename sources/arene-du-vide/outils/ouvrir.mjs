// Arène du Vide — ouvre le jeu assemblé directement (sans lanceur) dans Edge, relève les erreurs,
// joue quelques secondes du défi 1 et garde des captures dans captures/arene-du-vide/ (ignoré par git).
// node sources/arene-du-vide/outils/ouvrir.mjs [largeur] [hauteur] [tactile]
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
const WT = RACINE;
const L = Number(process.argv[2] || 1280), H = Number(process.argv[3] || 720), TOUCHE = process.argv[4] === 'tactile';
const require = createRequire(path.join(WT, 'package.json'));
const { chromium } = require('playwright');
const SORTIE = path.join(WT, 'captures', 'arene-du-vide');
const fs = await import('node:fs');
fs.mkdirSync(SORTIE, { recursive: true });

// carte graphique de la machine (ADV_LOGICIEL=1 : rendu logiciel, comme sur les machines de GitHub)
const nav = await chromium.launch({ channel: 'msedge', args: process.env.ADV_LOGICIEL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, hasTouch: TOUCHE, isMobile: TOUCHE, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') erreurs.push(m.type() + ': ' + m.text()); });
await page.goto(pathToFileURL(path.join(WT, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(SORTIE, `1-titre-${L}.png`) });
const info = await page.evaluate(() => ({ ecran: document.querySelector('.ecran:not(.cache)')?.id, gl: !!window.ADV_GL, niveaux: window.JEL_NIVEAUX }));
console.log('titre', info);
await page.click('#bJouer');
await page.waitForTimeout(400);
// fenêtre de reprise éventuelle
const cont = await page.$('text=Nouvelle partie');
if (cont) await cont.click();
await page.waitForTimeout(400);
await page.screenshot({ path: path.join(SORTIE, `2-defis-${L}.png`) });
await page.click('#grilleDefis button');
await page.waitForTimeout(300);
await page.screenshot({ path: path.join(SORTIE, `3-brief-${L}.png`) });
await page.click('#briefGo');
// leçon animée du premier défi : photo, puis un toucher la ferme
await page.waitForTimeout(1800);
await page.screenshot({ path: path.join(SORTIE, `4-lecon-${L}.png`) });
if (await page.$('#lecon:not(.cache)')) await page.click('#leconGo');
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(SORTIE, `4-depart-${L}.png`) });
// quelques gestes : avancer, tourner, sauter, tirer
await page.keyboard.down('KeyW');
await page.mouse.move(L / 2, H / 2);
for (let i = 0; i < 20; i++) { await page.mouse.move(L / 2 + i * 6, H / 2); await page.waitForTimeout(30); }
await page.keyboard.press('Space');
await page.waitForTimeout(150);
await page.keyboard.press('Space');
await page.mouse.down(); await page.waitForTimeout(600); await page.mouse.up();
await page.keyboard.up('KeyW');
await page.waitForTimeout(2500);
await page.screenshot({ path: path.join(SORTIE, `5-combat-${L}.png`) });
const etat = await page.evaluate(() => {
  const p = window.JEL_TR && window.JEL_TR.derniere;
  if (!p || !p.etat) return null;
  const e = p.etat;
  return { mode: p.mode, k: e.k, ph: e.ph, t: e.t, sc: e.sc, moi: { x: e.p[0].x, y: e.p[0].y, z: e.p[0].z, v: e.p[0].v, k: e.p[0].k, d: e.p[0].d }, autre: { x: e.p[1].x, y: e.p[1].y, z: e.p[1].z, v: e.p[1].v, k: e.p[1].k, d: e.p[1].d } };
});
console.log('partie', JSON.stringify(etat));
await page.waitForTimeout(8000);
await page.screenshot({ path: path.join(SORTIE, `6-combat2-${L}.png`) });
const etat2 = await page.evaluate(() => { const e = window.JEL_TR.derniere.etat; return { k: e.k, ph: e.ph, sc: e.sc, p: e.p.map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.z), p.v, p.k, p.d]) }; });
console.log('partie2', JSON.stringify(etat2));
console.log('erreurs', erreurs.length ? '\n' + [...new Set(erreurs)].slice(0, 30).join('\n') : 'aucune');
await nav.close();
