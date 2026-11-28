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
