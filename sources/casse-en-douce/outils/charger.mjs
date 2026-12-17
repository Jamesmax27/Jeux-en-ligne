// Charge la simulation de Casse en Douce sous Node, comme le font le Worker et les contrôles du site.
//   import { chargerSim, texteSim } from './charger.mjs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ICI = path.dirname(fileURLToPath(import.meta.url));
export const SOURCES = path.resolve(ICI, '..');
export const RACINE = path.resolve(SOURCES, '..', '..');

/** Texte du bloc jel-sim : les fichiers de sim/ recopiés à la suite, dans l'ordre de leur nom. */
export async function texteSim() {
  const dossier = path.join(SOURCES, 'sim');
  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.js')).sort();
  let texte = '';
  for (const f of fichiers) texte += (await readFile(path.join(dossier, f), 'utf8')).replace(/\r\n/g, '\n').replace(/\s+$/, '') + '\n';
  return texte.trim();
}

/** { sim, TR, texte } : la simulation chargée sans accès à la page ni au réseau. */
export async function chargerSim() {
  if (!globalThis.JEL_TR) {
    globalThis.window = globalThis;
    await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
  }
  const TR = globalThis.JEL_TR;
  const texte = await texteSim();
  const masques = ['self', 'globalThis', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'navigator', 'location', 'document', 'localStorage', 'indexedDB'];
  // eslint-disable-next-line no-new-func
  const f = new Function('window', ...masques, `"use strict";\n${texte}\nreturn window.JEL_SIM;`);
  return { sim: f({ JEL_TR: TR }), TR, texte };
}

/** Fichiers du rendu, dans l'ordre de chargement (le même dans assembler.mjs). */
export const RENDU = ['matieres.js', 'images.js', 'geo.js', 'gl.js', 'modeles.js', 'meubles-maison.js', 'meubles-lieux.js', 'ouvrants.js', 'grandes-salles.js', 'habillage.js', 'facades.js', 'monde.js', 'objets.js', 'personnages.js', 'scene.js'];

/** Une page Edge (carte graphique comprise) avec la simulation et le rendu chargés, sans le jeu. */
export async function ouvrirPage(l, h, { logiciel = false } = {}) {
  const lire = (f) => readFile(f, 'utf8');
  const morceaux = [await lire(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')), await texteSim()];
  for (const f of RENDU) { try { morceaux.push(await lire(path.join(SOURCES, 'rendu', f))); } catch { /* pas encore écrit */ } }
  const { chromium } = await import('playwright');
  const args = logiciel ? ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'];
  const nav = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' }), args });
  const page = await nav.newPage({ viewport: { width: l, height: h } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`console ${m.type()} :`, m.text().slice(0, 600)); });
  page.on('pageerror', (e) => console.log('erreur :', e.message, (e.stack || '').split('\n')[1] || ''));
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block;width:100vw;height:100vh}</style></head><body><canvas id="c"></canvas>${morceaux.map((m) => `<script>${m}</script>`).join('\n')}</body></html>`);
  return { nav, page };
}
