#!/usr/bin/env node
// ==========================================================================
// assembler.mjs — produit games/casse-en-douce/index.html à partir de sources/casse-en-douce/
//
//   node sources/casse-en-douce/assembler.mjs
//
// 1. Recopie dans gabarit.html la simulation (sim/*.js, à la suite : bloc jel-sim), le rendu
//    (rendu/*.js, dans l'ordre de RENDU, outils/charger.mjs), les sons (jeu/son.js) et le jeu (jeu/NN-*.js, à la suite).
// 2. Lance scripts/i18n-jeu.mjs --assembler casse-en-douce --sources sources/casse-en-douce/textes :
//    textes des 5 langues, modules communs du site (jel-i18n, jel-sauvegarde, jel-tr) et fiche game.json.
// 3. Affiche le poids de index.html (limite du site : 2 Mo).
// ==========================================================================
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RENDU } from './outils/charger.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..');
const SORTIE = path.join(RACINE, 'games', 'casse-en-douce', 'index.html');
const lire = async (f) => (await readFile(path.join(ICI, f), 'utf8')).replace(/\r\n/g, '\n');
async function suite(dossier, filtre) {
  const fichiers = (await readdir(path.join(ICI, dossier))).filter((f) => f.endsWith('.js') && (!filtre || filtre(f))).sort();
  let texte = '';
  for (const f of fichiers) texte += (await lire(path.join(dossier, f))).replace(/\s+$/, '') + '\n';
  return texte;
}

const morceaux = {
  SIM: await suite('sim'),
  ...Object.fromEntries(await Promise.all(RENDU.map(async (f) => [f.replace('.js', '').toUpperCase(), await lire(`rendu/${f}`)]))),
  SON: await lire('jeu/son.js'),
  JEU: await suite('jeu', (f) => /^\d/.test(f)),
};
for (const [nom, contenu] of Object.entries(morceaux)) {
  if (/<\/script/i.test(contenu)) throw new Error(`${nom} contient « </script » : la page serait coupée`);
  if (/https?:\/\//i.test(contenu)) throw new Error(`${nom} contient une adresse Internet (interdit dans un jeu)`);
}
let html = await lire('gabarit.html');
for (const [nom, contenu] of Object.entries(morceaux)) {
  const marque = `/*CED:${nom}*/`;
  if (!html.includes(marque)) throw new Error(`gabarit.html : marque ${marque} absente`);
  html = html.split(marque).join(`\n${contenu.trim()}\n`);
}
await mkdir(path.dirname(SORTIE), { recursive: true });
await writeFile(SORTIE, html, 'utf8');

const r = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'i18n-jeu.mjs'), '--assembler', 'casse-en-douce', '--sources', path.join('sources', 'casse-en-douce', 'textes')], { cwd: RACINE, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
const final = await readFile(SORTIE, 'utf8');
console.log(`✓ games/casse-en-douce/index.html : ${(Buffer.byteLength(final, 'utf8') / 1024).toFixed(0)} Ko (limite : 2 048 Ko)`);
