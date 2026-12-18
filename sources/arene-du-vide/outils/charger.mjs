// Arène du Vide — lecture des sources (assembleur, test dédié, outils d'essai).
// texteSim() : les fichiers de sim/ recopiés à la suite (bloc jel-sim) ; chargerSim() : la simulation
// chargée comme dans le Worker (window = { JEL_TR }), avec le moteur temps réel du site.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const SOURCES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const RACINE = path.resolve(SOURCES, '..', '..');

async function concatener(dossier) {
  const noms = (await readdir(path.join(SOURCES, dossier))).filter((n) => n.endsWith('.js')).sort();
  let t = '';
  for (const n of noms) t += (await readFile(path.join(SOURCES, dossier, n), 'utf8')).split('\r\n').join('\n').replace(/\s+$/, '') + '\n\n';
  return t.trim() + '\n';
}

export const texteSim = () => concatener('sim');
export const texteDossier = (d) => concatener(d);

let TR = null;
export async function moteur() {
  if (TR) return TR;
  globalThis.window = globalThis.window || globalThis;
  await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
  TR = globalThis.JEL_TR;
  return TR;
}

export async function chargerSim(texte) {
  const tr = await moteur();
  const t = texte || (await texteSim());
  // eslint-disable-next-line no-new-func
  const f = new Function('window', `"use strict";\n${t}\nreturn window.JEL_SIM;`);
  return f({ JEL_TR: tr });
}
