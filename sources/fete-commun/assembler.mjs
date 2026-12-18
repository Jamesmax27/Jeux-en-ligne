#!/usr/bin/env node
// ==========================================================================
// assembler.mjs — produit games/<id>/index.html pour les jeux de fête (Jardin des Couleurs,
// Comètes Rebondissantes, Banquise en Miettes) à partir de l'enveloppe commune et des sources du jeu.
//
//   node sources/fete-commun/assembler.mjs <id>      (ou node sources/<id>/assembler.mjs)
//
// 1. gabarit.html (commun) reçoit :
//    - la simulation du jeu (sources/<id>/sim/NN-*.js, à la suite : bloc jel-sim) ;
//    - Three.js réduit (three.js commun, licence MIT : bloc fete-three) ;
//    - le code de l'écran : fichiers jeu/NN-*.js du dossier commun ET du jeu, rangés ensemble par nom
//      (un fichier du jeu de même nom remplace celui de l'enveloppe) : bloc fete-jeu ;
//    - le style propre au jeu (sources/<id>/style.css) et ses éléments d'interface (sources/<id>/hud.html).
// 2. Textes : ceux de l'enveloppe (sources/fete-commun/textes/<langue>.json) complétés par ceux du jeu
//    (sources/<id>/textes/<langue>.json, qui l'emportent), rangés dans un dossier temporaire, puis
//    scripts/i18n-jeu.mjs --assembler <id> --sources <ce dossier> : textes des 5 langues, modules communs
//    du site (jel-i18n, jel-sauvegarde, jel-tr) et fiche game.json.
// 3. Affiche le poids de index.html (limite du site : 2 Mo).
// On ne modifie jamais games/<id>/index.html à la main (scripts/tests-jeux.mjs réassemble et compare).
// ==========================================================================
import { readFile, writeFile, mkdir, readdir, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const COMMUN = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(COMMUN, '..', '..');
const LANGUES = ['fr', 'en', 'es', 'pt', 'de'];
const lire = async (f) => (await readFile(f, 'utf8')).replace(/\r\n/g, '\n');

async function fichiersNumerotes(dossier) {
  if (!existsSync(dossier)) return [];
  return (await readdir(dossier)).filter((f) => /^\d.*\.js$/.test(f));
}

export async function assembler(id) {
  if (!/^[a-z0-9-]+$/.test(id || '')) throw new Error('usage : node sources/fete-commun/assembler.mjs <id>');
  const JEU = path.join(RACINE, 'sources', id);
  const SORTIE = path.join(RACINE, 'games', id, 'index.html');
  if (!existsSync(JEU)) throw new Error(`sources/${id} introuvable`);

  // Simulation du jeu.
  let sim = '';
  for (const f of (await fichiersNumerotes(path.join(JEU, 'sim'))).sort()) sim += (await lire(path.join(JEU, 'sim', f))).replace(/\s+$/, '') + '\n';
  // Écran : enveloppe + jeu, rangés par nom de fichier.
  const parNom = new Map();
  for (const f of await fichiersNumerotes(path.join(COMMUN, 'jeu'))) parNom.set(f, path.join(COMMUN, 'jeu', f));
  for (const f of await fichiersNumerotes(path.join(JEU, 'jeu'))) parNom.set(f, path.join(JEU, 'jeu', f));
  let jeu = '';
  for (const f of [...parNom.keys()].sort()) jeu += (await lire(parNom.get(f))).replace(/\s+$/, '') + '\n';
  const style = existsSync(path.join(JEU, 'style.css')) ? await lire(path.join(JEU, 'style.css')) : '';
  const hud = existsSync(path.join(JEU, 'hud.html')) ? await lire(path.join(JEU, 'hud.html')) : '';

  const morceaux = { SIM: sim, THREE: await lire(path.join(COMMUN, 'three.js')), JEU: jeu, STYLE: style, HUD: hud };
  for (const [nom, contenu] of Object.entries(morceaux)) {
    if (/<\/script/i.test(contenu)) throw new Error(`${nom} contient « </script » : la page serait coupée`);
    // Three.js nomme l'espace de noms XHTML (aucune requête) ; toute autre adresse est interdite dans un jeu.
    const adresses = (contenu.match(/https?:\/\/[^\s"'`)]*/gi) || []).filter((a) => !(nom === 'THREE' && a === 'http://www.w3.org/1999/xhtml'));
    if (adresses.length) throw new Error(`${nom} contient une adresse Internet (interdit dans un jeu) : ${adresses[0]}`);
  }

  // Textes : enveloppe puis jeu.
  const tmp = await mkdtemp(path.join(os.tmpdir(), `fete-${id}-`));
  let titre = id;
  try {
    for (const lang of LANGUES) {
      const fc = path.join(COMMUN, 'textes', `${lang}.json`), fj = path.join(JEU, 'textes', `${lang}.json`);
      if (!existsSync(fj)) continue;
      const c = existsSync(fc) ? JSON.parse(await lire(fc)) : { textes: {} };
      const j = JSON.parse(await lire(fj));
      const textes = { ...(c.textes || {}), ...(j.textes || {}) };
      if (lang === 'fr') {
        titre = (j.meta && j.meta.title) || textes.titre || id;
        // Une clé de l'enveloppe sans traduction dans une langue serait signalée par check-i18n : on le dit tout de suite.
      }
      await writeFile(path.join(tmp, `${lang}.json`), JSON.stringify({ meta: j.meta || {}, textes }, null, 1), 'utf8');
    }
    if (!existsSync(path.join(tmp, 'fr.json'))) throw new Error(`sources/${id}/textes/fr.json introuvable`);

    let html = await lire(path.join(COMMUN, 'gabarit.html'));
    html = html.split('@@ID@@').join(id).split('@@TITRE@@').join(titre.replace(/&/g, '&amp;').replace(/</g, '&lt;'));
    for (const [nom, contenu] of Object.entries(morceaux)) {
      const marque = nom === 'HUD' ? '<!--F:HUD-->' : `/*F:${nom}*/`;
      if (!html.includes(marque)) throw new Error(`gabarit.html : marque ${marque} absente`);
      html = html.split(marque).join(contenu.trim() ? `\n${contenu.trim()}\n` : '');
    }
    await mkdir(path.dirname(SORTIE), { recursive: true });
    await writeFile(SORTIE, html, 'utf8');

    const r = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'i18n-jeu.mjs'), '--assembler', id, '--sources', tmp], { cwd: RACINE, stdio: 'inherit' });
    if (r.status !== 0) throw new Error('i18n-jeu.mjs --assembler a échoué');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  const final = await readFile(SORTIE, 'utf8');
  console.log(`✓ games/${id}/index.html : ${(Buffer.byteLength(final, 'utf8') / 1024).toFixed(0)} Ko (limite : 2 048 Ko)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  assembler(process.argv[2]).catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
}
