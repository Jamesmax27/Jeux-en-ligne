#!/usr/bin/env node
// ==========================================================================
// assembler.mjs — produit games/arene-du-vide/index.html à partir de sources/arene-du-vide/
//
//   node sources/arene-du-vide/assembler.mjs
//
// 1. Recopie dans gabarit.html la simulation (sim/*.js, à la suite : bloc jel-sim), le moteur 3D
//    (rendu/gl.js) et le jeu (jeu/NN-*.js, à la suite : une seule fonction, ouverte par 00-base.js
//    et fermée par 99-fin.js), et les échantillons sonores (sons/*.mp3, en base64 : bloc av-sons,
//    préparés par outils/sons.mjs), la musique de la cinématique (musique/*.mp3 : bloc av-musique, calculée
//    par outils/cine-musique.mjs) et les vignettes des arènes (vignettes/*.webp : bloc av-vignettes,
//    préparées par outils/vignettes.mjs).
// 2. Lance scripts/i18n-jeu.mjs --assembler arene-du-vide --sources sources/arene-du-vide/textes :
//    textes des 5 langues, modules communs du site (jel-i18n, jel-sauvegarde, jel-tr) et fiche game.json.
// 3. Affiche le poids de index.html (limite du site : 2 Mo).
// On ne modifie jamais games/arene-du-vide/index.html à la main : « Contrôle des jeux » réassemble et
// compare (registre scripts/tests-jeux.json).
// ==========================================================================
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ID = 'arene-du-vide';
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

// tranche : un « > » tous les `tranche` caractères. scripts/check-i18n.js cherche les boutons du CSS
// avec une expression qui parcourt toute suite de caractères sans accolade ni chevron, en un temps qui
// croît comme le carré de sa longueur : les 540 000 caractères de la musique d'un seul tenant lui
// demandaient plus de dix minutes, contre 2 s en tranches de 1 000. Le jeu retire ces « > » avant de
// décoder (decoderMusique, jeu/86-cinematique.js).
async function base64(dossier, ext, tranche = 0) {
  const tab = {};
  let fichiers = [];
  try { fichiers = await readdir(path.join(ICI, dossier)); } catch (e) { fichiers = []; }
  for (const f of fichiers.filter((n) => n.endsWith(ext)).sort()) {
    let b64 = (await readFile(path.join(ICI, dossier, f))).toString('base64');
    if (tranche) b64 = b64.replace(new RegExp(`.{${tranche}}`, 'g'), '$&>');
    tab[f.slice(0, -ext.length)] = b64;
  }
  return JSON.stringify(tab);
}

const morceaux = {
  SIM: await suite('sim'),
  GL: await lire(path.join('rendu', 'gl.js')),
  JEU: await suite('jeu'),
  SONS: await base64('sons', '.mp3'),
  MUSIQUE: await base64('musique', '.mp3', 1000),
  VIGNETTES: await base64('vignettes', '.webp'),
};
for (const [nom, contenu] of Object.entries(morceaux)) {
  if (/<\/script/i.test(contenu)) throw new Error(`${nom} contient « </script » : la page serait coupée`);
  if (/https?:\/\//i.test(contenu)) throw new Error(`${nom} contient une adresse Internet (interdit dans un jeu)`);
}
let html = await lire('gabarit.html');
for (const [nom, contenu] of Object.entries(morceaux)) {
  const marque = `/*AV:${nom}*/`;
  if (!html.includes(marque)) throw new Error(`gabarit.html : marque ${marque} absente`);
  html = html.split(marque).join(`\n${contenu.trim()}\n`);
}
await mkdir(path.dirname(SORTIE), { recursive: true });
await writeFile(SORTIE, html, 'utf8');

const r = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'i18n-jeu.mjs'), '--assembler', ID, '--sources', path.join('sources', ID, 'textes')], { cwd: RACINE, stdio: 'inherit' });
if (r.status !== 0) process.exit(r.status || 1);
const final = await readFile(SORTIE, 'utf8');
console.log(`✓ games/${ID}/index.html : ${(Buffer.byteLength(final, 'utf8') / 1024).toFixed(0)} Ko (limite : 2 048 Ko)`);
