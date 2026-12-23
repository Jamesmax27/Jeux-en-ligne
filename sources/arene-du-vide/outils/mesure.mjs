// Arène du Vide — temps d'image sans plafond d'écran (synchronisation coupée), qualité imposée, sur une
// scène fixe : une image du jeu (JEL_APERCU 1 à 3, partie figée et graine fixe) ou un défi joué par les
// robots (--defi n, la caméra suit le joueur immobile). Carte graphique de la machine (Edge).
// « travail » : durée de la fonction d'image du jeu suivie de gl.finish() (calcul + carte graphique),
// indépendante du rythme de l'écran et du compositeur de Windows ; c'est la mesure à comparer.
// node sources/arene-du-vide/outils/mesure.mjs [--qualite 0|1|2] [--l 1366 --h 768] [--telephone]
//      [--apercu 1|2|3 | --defi 1..20] [--secondes 8]
// --telephone : 390 × 844, densité 2, écran tactile (comme un téléphone tenu droit).
// --cpu : sans gl.finish() : seulement le calcul fait par le processeur (JavaScript et appels WebGL).
// --page <fichier> : une autre version du jeu (par exemple celle de main, pour comparer avant et après).
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const TEL = args.includes('--telephone'), CPU = args.includes('--cpu');
const L = +opt('l', TEL ? 390 : 1366), H = +opt('h', TEL ? 844 : 768), Q = +opt('qualite', 2);
const APERCU = +opt('apercu', 0), DEFI = +opt('defi', 0) || (APERCU ? 0 : 16), S = +opt('secondes', 8);
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const nav = await chromium.launch({ channel: 'msedge', headless: false,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', `--window-size=${L + 40},${H + 140}`] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: TEL ? 2 : 1, hasTouch: TEL, isMobile: TEL });
await ctx.addInitScript(([q, ap, cpuSeul]) => {
  if (cpuSeul) window.name = 'cpu';
  window.JEL_DEBUG = 1; window.ADV_QUALITE = q;
  // la même qualité par la sauvegarde, pour une version du jeu qui ne connaît pas ADV_QUALITE
  window.JEL_SAUVEGARDES = { 'save_arene-du-vide': JSON.stringify({ v: 1, niveau: 1, score: 0, av: { op: { qualite: q } } }) }; const cpu = window.name === "cpu";
  // contexte WebGL2 du jeu, et durée de chaque image du jeu jusqu'à la fin du travail de la carte graphique
  let gl = null;
  const gc = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, o) { const c = gc.call(this, t, o); if (t === 'webgl2' && c && !gl) gl = c; return c; };
  window.__travail = [];
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => raf((t) => {
    if (cb.name !== 'boucle') return cb(t);
    const a = performance.now(); cb(t); if (gl && !cpu) gl.finish();
    window.__travail.push(performance.now() - a);
  });
  if (ap) window.JEL_APERCU = ap;
}, [Q, APERCU, CPU]);
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(pathToFileURL(path.resolve(opt('page', path.join(RACINE, 'games', 'arene-du-vide', 'index.html')))).href);
await page.waitForTimeout(2500);
if (!APERCU) {
  // défi joué par les robots autour du joueur : mode test, tous les défis ouverts
  await page.click('#bJouer');
  await page.waitForTimeout(400);
  const nouv = page.locator('jel-sauvegarde').getByRole('button', { name: /Nouvelle partie/i });
  if (await nouv.count()) { await nouv.first().click(); await page.waitForTimeout(300); }
  await page.locator('#grilleDefis button').nth(DEFI - 1).click();
  await page.waitForTimeout(300);
  await page.click('#briefGo');
  await page.waitForTimeout(5500);
}
await page.evaluate(() => { window.__travail.length = 0; });
const r = await page.evaluate((s) => new Promise((ok) => {
  const d = []; let prec = performance.now(); const fin = prec + s * 1000;
  function f(now) { d.push(now - prec); prec = now; if (now < fin) requestAnimationFrame(f); else ok(d); }
  requestAnimationFrame(f);
}), S);
const q = await page.evaluate(() => window.ADV_TEST && window.ADV_TEST.qualite ? window.ADV_TEST.qualite() : null);
const w = await page.evaluate(() => window.__travail.slice());
const cent = (t, p) => { const u = t.slice().sort((a, b) => a - b); return u[Math.min(u.length - 1, Math.floor(u.length * p))].toFixed(2); };
console.log(`${L}×${H}${TEL ? ' téléphone (densité 2)' : ''} · qualité ${q ? q.niveau : Q + ' (demandée)'} · ${APERCU ? 'image ' + APERCU : 'défi ' + DEFI}`);
console.log(`  ${CPU ? 'calcul (processeur)' : 'travail'} par image : médiane ${cent(w, 0.5)} ms, 90 % ${cent(w, 0.9)} ms, 99 % ${cent(w, 0.99)} ms (${w.length} images)`);
console.log(`  écart entre images : médiane ${cent(r, 0.5)} ms, 90 % ${cent(r, 0.9)} ms (${r.length} images en ${S} s)`);
console.log('erreurs', erreurs.length ? [...new Set(erreurs)].join('\n') : 'aucune');
await nav.close();
