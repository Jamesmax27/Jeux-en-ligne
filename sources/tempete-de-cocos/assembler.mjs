#!/usr/bin/env node
// ==========================================================================
// assembler.mjs — produit games/tempete-de-cocos/index.html à partir de sources/tempete-de-cocos/
//
//   node sources/tempete-de-cocos/assembler.mjs
//
// 1. Recopie dans gabarit.html la simulation (sim/*.js, à la suite : bloc jel-sim), Three.js réduit
//    (three.js : bloc tc-three, le même que Toboggan Turbo, licence MIT) et le jeu (jeu/NN-*.js, à la
//    suite : base, scène 3D, marins, objets, sons, partie, menus, leçons, démarrage).
// 2. Lance scripts/i18n-jeu.mjs --assembler tempete-de-cocos --sources sources/tempete-de-cocos/textes :
//    textes des 5 langues, modules communs du site (jel-i18n, jel-sauvegarde, jel-tr) et fiche game.json.
// 3. Affiche le poids de index.html (limite du site : 2 Mo).
// On ne modifie jamais games/tempete-de-cocos/index.html à la main (« Contrôle des jeux » réassemble et compare : registre scripts/tests-jeux.json).
// ==========================================================================
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = 'tempete-de-cocos';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..');
const SORTIE = path.join(RACINE, 'games', ID, 'index.html');
const lire = async (f) => (await readFile(path.join(ICI, f), 'utf8')).replace(/\r\n/g, '\n');
async function suite(dossier) {
  const fichiers = (await readdir(path.join(ICI, dossier))).filter((f) => /^\d.*\.js$/.test(f)).sort();
  let texte = '';
  for (const f of fichiers) texte += (await lire(path.join(dossier, f))).replace(/\s+$/, '') + '\n';
  return texte;
}

const morceaux = { SIM: await suite('sim'), THREE: await lire('three.js'), JEU: await suite('jeu') };
for (const [nom, contenu] of Object.entries(morceaux)) {
  if (/<\/script/i.test(contenu)) throw new Error(`${nom} contient « </script » : la page serait coupée`);
  // Three.js nomme l'espace de noms XHTML (aucune requête) ; toute autre adresse est interdite dans un jeu.
  const adresses = (contenu.match(/https?:\/\/[^\s"'`)]*/gi) || []).filter((a) => !(nom === 'THREE' && a === 'http://www.w3.org/1999/xhtml'));
  if (adresses.length) throw new Error(`${nom} contient une adresse Internet (interdit dans un jeu) : ${adresses[0]}`);
}
let html = await lire('gabarit.html');
for (const [nom, contenu] of Object.entries(morceaux)) {
  const marque = `/*TC:${nom}*/`;
  if (!html.includes(marque)) throw new Error(`gabarit.html : marque ${marque} absente`);
  html = html.split(marque).join(`\n${contenu.trim()}\n`);
}
await mkdir(path.dirname(SORTIE), { recursive: true });
await writeFile(SORTIE, html, 'utf8');

const r = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'i18n-jeu.mjs'), '--assembler', ID, '--sources', path.join('sources', ID, 'textes')], { cwd: RACINE, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
const final = await readFile(SORTIE, 'utf8');
console.log(`✓ games/${ID}/index.html : ${(Buffer.byteLength(final, 'utf8') / 1024).toFixed(0)} Ko (limite : 2 048 Ko)`);
