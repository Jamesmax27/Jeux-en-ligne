// Charge la simulation des sources (sans la page) : import { SIM, TR } from './sim.mjs'
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..', '..');
const moteur = await readFile(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8');
const w = {};
new Function('window', 'globalThis', moteur)(w, w);
export const TR = w.JEL_TR;
const dossier = path.join(ICI, '..', 'sim');
let texte = '';
for (const f of (await readdir(dossier)).filter((x) => x.endsWith('.js')).sort()) texte += (await readFile(path.join(dossier, f), 'utf8')) + '\n';
new Function('window', texte)(w);
export const SIM = w.JEL_SIM;
export const TEXTE = texte;
