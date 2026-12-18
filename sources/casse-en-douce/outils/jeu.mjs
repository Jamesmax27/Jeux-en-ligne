#!/usr/bin/env node
// ==========================================================================
// jeu.mjs — mise au point : ouvre le jeu assemblé (seul, hors du lanceur) et suit un petit scénario.
//
//   node sources/casse-en-douce/outils/jeu.mjs [--tel | --paysage] [--lang en] [--apercu n | --affiche] étape…
//
// Étapes : clic:<sélecteur>   attendre:<ms>   capture:<nom>   touche:<code>   tenir:<code>:<ms>
//          js:<code>          (code évalué dans la page ; son résultat est affiché)
//          souris:<dx>,<dy>   (regard, en pixels)
// Captures : captures/casse-en-douce/jeu-<nom>.png. Les erreurs de la page sont affichées.
// ==========================================================================
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { RACINE } from './charger.mjs';

const args = process.argv.slice(2);
const TEL = args.includes('--tel'), PAYSAGE = args.includes('--paysage');
const iLang = args.indexOf('--lang'), lang = iLang >= 0 ? args[iLang + 1] : 'fr';
const iAp = args.indexOf('--apercu'), apercu = iAp >= 0 ? Number(args[iAp + 1]) : 0;
const AFFICHE = args.includes('--affiche');
const etapes = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--lang' && args[i - 1] !== '--apercu');
const html = await readFile(path.join(RACINE, 'games', 'casse-en-douce', 'index.html'), 'utf8');
const sortie = path.join(RACINE, 'captures', 'casse-en-douce');
await mkdir(sortie, { recursive: true });

const { chromium } = await import('playwright');
const nav = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' });
const viewport = AFFICHE ? { width: 600, height: 800 } : TEL ? { width: 390, height: 844 } : PAYSAGE ? { width: 844, height: 390 } : { width: 1280, height: 720 };
const ctx = await nav.newContext({ viewport, hasTouch: TEL || PAYSAGE, isMobile: TEL || PAYSAGE, deviceScaleFactor: 1, locale: 'fr-FR' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('  ✗ erreur :', e.message, (e.stack || '').split('\n').slice(1, 3).join(' | ')));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`  console ${m.type()} :`, m.text().slice(0, 300)); });
await page.addInitScript(([l, ap, af]) => { window.JEL_LANG = l; if (ap) window.JEL_APERCU = ap; if (af) window.JEL_AFFICHE = true; }, [lang, apercu, AFFICHE]);
// setContent ne relance pas les scripts d'initialisation : les drapeaux sont écrits en tête de la page
const drapeaux = `<script>window.JEL_LANG=${JSON.stringify(lang)};${apercu ? `window.JEL_APERCU=${apercu};` : ''}${AFFICHE ? 'window.JEL_AFFICHE=1;' : ''}</script>`;
await page.setContent(html.replace(/<head[^>]*>/i, (m) => m + drapeaux), { waitUntil: 'load' });
await page.waitForTimeout(700);
for (const e of etapes) {
  const i = e.indexOf(':'), genre = i < 0 ? e : e.slice(0, i), reste = i < 0 ? '' : e.slice(i + 1);
  try {
    if (genre === 'clic') await (TEL || PAYSAGE ? page.tap(reste, { timeout: 5000 }) : page.click(reste, { timeout: 5000 }));
    else if (genre === 'attendre') await page.waitForTimeout(Number(reste));
    else if (genre === 'capture') { await page.screenshot({ path: path.join(sortie, `jeu-${reste}.png`) }); console.log(`  capture → captures/casse-en-douce/jeu-${reste}.png`); }
    else if (genre === 'touche') await page.keyboard.press(reste);
    else if (genre === 'tenir') { const [code, ms] = reste.split(':'); await page.keyboard.down(code); await page.waitForTimeout(Number(ms)); await page.keyboard.up(code); }
    else if (genre === 'souris') { const [dx, dy] = reste.split(',').map(Number); await page.mouse.move(640, 360); await page.mouse.down(); await page.mouse.move(640 + dx, 360 + dy, { steps: 8 }); await page.mouse.up(); }
    else if (genre === 'js') console.log('  js →', JSON.stringify(await page.evaluate(reste)));
  } catch (err) { console.log(`  ✗ étape ${e} : ${err.message.split('\n')[0]}`); }
}
await nav.close();
