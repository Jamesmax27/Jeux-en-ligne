// Arène du Vide — photos des arènes avec la carte graphique de la machine (qualité 2), en mode test,
// sans interface : quatre vues par arène (dont une au niveau d'un pilote), dans captures/arene-du-vide/vues/.
// node sources/arene-du-vide/outils/vues.mjs [arène…] [--qualite 0|1|2] [--l 1280 --h 720]
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { RACINE, chargerSim } from './charger.mjs';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const L = +opt('l', 1280), H = +opt('h', 720), Q = +opt('qualite', 2);
const sim = await chargerSim(), O = sim.outils;
const voulues = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
const ids = voulues.length ? voulues : O.NOMS_ARENES;
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const SORTIE = path.join(RACINE, 'captures', 'arene-du-vide', 'vues');
fs.mkdirSync(SORTIE, { recursive: true });
const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1 });
await ctx.addInitScript((q) => {
  window.JEL_DEBUG = 1;
  window.ADV_QUALITE = q;   // qualité imposée : la baisse automatique ne joue pas pendant les photos
  window.JEL_SAUVEGARDES = { 'save_arene-du-vide': JSON.stringify({ v: 1, niveau: 1, score: 0, options: { qualite: q } }) };
}, Q);
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(800);
await page.addStyleTag({ content: '.ecran, #hud, #reseau, .coin, button { visibility: hidden !important; }' });
const rendu = await page.evaluate(() => { const c = document.querySelector('canvas'); const gl = c && c.getContext('webgl2'); const e = gl && gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?'; });
console.log('rendu :', rendu, '· qualité', Q);
for (const id of ids) {
  const A = O.arene(id), b = A.borne;
  // point d'apparition 0 (vue d'un pilote), puis trois vues hautes
  const ap = A.app[0];
  // arène intérieure : vues choisies dans sa définition (P.vues : [nom, x, y, z (œil), tx, ty, tz (point regardé)])
  const vise = (v) => [v[0], v[1], v[2], v[3], Math.atan2(v[4] - v[1], -(v[6] - v[3])), Math.atan2(v[5] - v[2], Math.hypot(v[4] - v[1], v[6] - v[3]) || 1e-3)];
  const vues = A.vues ? A.vues.map(vise).concat([['pilote', ap.x, ap.y + 1.6, ap.z, ap.l, -0.05]]) : [
    ['pilote', ap.x, ap.y + 1.6, ap.z, ap.l, -0.05],
    ['haut-nord', 0, 14, b * 0.95, 0, -0.42],
    ['haut-est', b * 0.95, 10, 0, -Math.PI / 2, -0.3],
    ['angle', -b * 0.7, 6, -b * 0.7, Math.PI * 0.75, -0.18],
    ['dessus', 0.01, b * 1.55, 0.01, 0, -1.55],
  ];
  for (const [nom, x, y, z, l, t] of vues) {
    const ok = await page.evaluate(([id, x, y, z, l, t]) => window.ADV_TEST && window.ADV_TEST.vue(id, x, y, z, l, t), [id, x, y, z, l, t]);
    if (!ok) { console.log('pas de mode test ou pas de WebGL2'); process.exit(1); }
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SORTIE, `${id}-${nom}.png`) });
  }
  const q = await page.evaluate(() => window.ADV_TEST.qualite());
  console.log(id, 'fait · qualité', q && q.niveau, '· échelle', q && q.echelle);
}
console.log('erreurs', erreurs.length ? [...new Set(erreurs)].join('\n') : 'aucune');
await nav.close();
