// Arène du Vide — vignettes du choix de l'arène (sources/arene-du-vide/vignettes/<id>.webp, versionnées ;
// l'assembleur les recopie en base64 dans le bloc av-vignettes). Photo du jeu (qualité 2, carte graphique de
// la machine) prise en 960 × 540, réduite en 224 × 126 et enregistrée en WebP (ffmpeg).
// node sources/arene-du-vide/outils/vignettes.mjs [arène…]
// Vue : VUES ci-dessous, sinon la première vue de la définition de l'arène (P.vues), sinon une vue en biais.
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RACINE, chargerSim } from './charger.mjs';

// [x, y, z (œil), tx, ty, tz (point regardé)] dans le repère de la simulation
const VUES = {
  epave: [-6, 17, -33, 0, 0, 8],
  train: [-38, 6.4, 0.5, 20, 3, 0],
};

const sim = await chargerSim(), O = sim.outils;
const voulues = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const ids = voulues.length ? voulues : O.NOMS_ARENES;
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const SORTIE = path.join(RACINE, 'sources', 'arene-du-vide', 'vignettes');
const TMP = path.join(RACINE, 'captures', 'arene-du-vide', 'vignettes');
fs.mkdirSync(SORTIE, { recursive: true });
fs.mkdirSync(TMP, { recursive: true });
const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const ctx = await nav.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
await ctx.addInitScript(() => {
  window.JEL_DEBUG = 1;
  window.ADV_QUALITE = 2;
  window.JEL_SAUVEGARDES = { 'save_arene-du-vide': JSON.stringify({ v: 1, niveau: 1, score: 0, options: { qualite: 2 } }) };
});
const page = await ctx.newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(800);
await page.addStyleTag({ content: '.ecran, #hud, #reseau, .coin, button { visibility: hidden !important; }' });
let total = 0;
for (const id of ids) {
  const A = O.arene(id);
  const v = VUES[id] || (A.vues && A.vues[0].slice(1)) || [-A.borne * 0.7, 7, -A.borne * 0.7, 0, 1, 0];
  const [x, y, z, tx, ty, tz] = v;
  const l = Math.atan2(tx - x, -(tz - z)), t = Math.atan2(ty - y, Math.hypot(tx - x, tz - z) || 1e-3);
  const ok = await page.evaluate(([id, x, y, z, l, t]) => window.ADV_TEST && window.ADV_TEST.vue(id, x, y, z, l, t), [id, x, y, z, l, t]);
  if (!ok) { console.log('pas de mode test ou pas de WebGL2'); process.exit(1); }
  await page.waitForTimeout(700);
  const png = path.join(TMP, `${id}.png`), webp = path.join(SORTIE, `${id}.webp`);
  await page.screenshot({ path: png });
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', png, '-vf', 'scale=224:126:flags=lanczos', '-c:v', 'libwebp', '-quality', '62', '-compression_level', '6', webp]);
  if (r.status !== 0) { console.log(String(r.stderr)); process.exit(1); }
  const o = fs.statSync(webp).size;
  total += o;
  console.log(id.padEnd(12), (o / 1024).toFixed(1), 'Ko');
}
console.log('total', (total / 1024).toFixed(1), 'Ko · erreurs', erreurs.length ? [...new Set(erreurs)].join('\n') : 'aucune');
await nav.close();
