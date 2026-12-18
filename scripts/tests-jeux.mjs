#!/usr/bin/env node
// ==========================================================================
// tests-jeux.mjs — registre des jeux à test dédié (scripts/tests-jeux.json).
//
// Certains jeux ont un test en Node à eux (simulation, critères du cahier des
// charges) et, souvent, des sources dans sources/<id>/ assemblées dans
// games/<id>/ par un assembleur. Jusqu'en décembre 2026, chaque jeu de ce genre
// ajoutait ses propres lignes dans .github/workflows/validate.yml ; or une
// modification de ce workflow y vaut « outil de contrôle modifié », donc TOUS
// les jeux repassaient dans le navigateur (plus de 4 heures de machine sur
// 8 lots) à chaque nouveau gros jeu. Le registre évite ça : le workflow ne
// change plus, seul ce fichier JSON reçoit une entrée.
//
//   node scripts/tests-jeux.mjs --verifier           registre cohérent (fait au début de tous les modes)
//   node scripts/tests-jeux.mjs --quoi [id…] < liste  ce qu'il faut contrôler d'après les fichiers modifiés
//                                                    (un chemin par ligne sur l'entrée standard ; id… = jeux
//                                                    modifiés déjà connus). Écrit deux lignes :
//                                                    « dedies=<ids> » : jeux dont le test dédié doit tourner ;
//                                                    « robot=<ids> »  : jeux dont les sources ont changé, à
//                                                    passer aussi au robot (validate-games) ;
//   node scripts/tests-jeux.mjs --tous               tous les jeux du registre (lancement à la main) ;
//   node scripts/tests-jeux.mjs <id…>                lance le test dédié de ces jeux, réassemble et compare.
//
// Registre : un objet JSON, une entrée par identifiant de jeu (les clés qui
// commencent par « _ » sont ignorées). Champs, tous facultatifs sauf qu'il faut
// au moins « test » ou « assembleur » :
//   "test"       : ["scripts/tester-<x>.mjs", "argument", …]  lancé avec node depuis la racine ;
//   "assembleur" : "sources/<id>/assembler.mjs"               lancé avec node, puis games/<id>/index.html
//                                                             et game.json doivent être identiques à ce
//                                                             qui est enregistré (git diff --exit-code) ;
//   "fichiers"   : ["sources/fete-commun/"]                   autres chemins (préfixes) qui concernent ce jeu
//                                                             (dossier commun à plusieurs jeux, par exemple).
// Chemins surveillés d'office : games/<id>/, le dossier de l'assembleur, le script du test.
//   - un chemin surveillé modifié                → le test dédié du jeu tourne ;
//   - dossier de l'assembleur ou « fichiers »    → le jeu assemblé passe aussi au robot.
//   - ce script lui-même modifié                 → le test dédié de tous les jeux du registre tourne
//                                                  (le lanceur change : il se prouve sur GitHub) ; une
//                                                  entrée ajoutée au registre ne concerne que son jeu.
// Garde-fou : tout sources/<id>/ ou scripts/tester-<id>.mjs d'un jeu publié doit avoir son entrée
// (sauf HORS_REGISTRE, dont le test tourne ailleurs).
// Code de sortie : 0 = tout est bon, 1 = au moins un problème.
// ==========================================================================

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRE = 'scripts/tests-jeux.json';
const CE_SCRIPT = 'scripts/tests-jeux.mjs';
// Fichiers de games/<id>/ comparés après le réassemblage (ce que les assembleurs écrivent).
const COMPARES = ['index.html', 'game.json'];
const ID_VALIDE = /^[a-z0-9-]+$/;
const CLES = ['test', 'assembleur', 'fichiers'];
// Jeux qui ont un scripts/tester-<id>.mjs sans entrée ici : leur test tourne dans le
// job « jeux » de validate.yml, avec le navigateur (tester-terres-cubiques.mjs --seulement).
const HORS_REGISTRE = ['terres-cubiques'];

const existe = (chemin) => existsSync(path.join(RACINE, ...chemin.split('/')));

function lireRegistre() {
  let brut;
  try {
    brut = JSON.parse(readFileSync(path.join(RACINE, REGISTRE), 'utf8'));
  } catch (e) {
    console.log(`✗ ${REGISTRE} illisible : ${e.message}`);
    process.exit(1);
  }
  const registre = new Map();
  if (brut && typeof brut === 'object' && !Array.isArray(brut)) {
    for (const [id, entree] of Object.entries(brut)) if (!id.startsWith('_')) registre.set(id, entree);
  } else {
    console.log(`✗ ${REGISTRE} : un objet { "<id>": { … } } est attendu`);
    process.exit(1);
  }
  return registre;
}

// Chemins surveillés d'une entrée : « dedie » relance le test dédié, « robot »
// (sources changées) envoie aussi le jeu assemblé au robot.
function surveilles(id, e) {
  const sources = [];
  if (typeof e.assembleur === 'string') sources.push(path.posix.dirname(e.assembleur) + '/');
  if (Array.isArray(e.fichiers)) for (const f of e.fichiers) if (typeof f === 'string') sources.push(f);
  const dedie = [`games/${id}/`, ...sources];
  if (Array.isArray(e.test) && typeof e.test[0] === 'string') dedie.push(e.test[0]);
  return { dedie, robot: sources };
}

function verifier(registre) {
  const problemes = [];
  for (const [id, e] of registre) {
    const sujet = `${REGISTRE} : ${id}`;
    if (!ID_VALIDE.test(id)) { problemes.push(`${sujet} : identifiant invalide (minuscules, chiffres et tirets)`); continue; }
    if (!existe(`games/${id}/game.json`)) problemes.push(`${sujet} : games/${id}/game.json introuvable`);
    if (!e || typeof e !== 'object' || Array.isArray(e)) { problemes.push(`${sujet} : l'entrée doit être un objet`); continue; }
    for (const cle of Object.keys(e)) if (!CLES.includes(cle)) problemes.push(`${sujet} : clé inconnue « ${cle} » (${CLES.join(', ')})`);
    if (e.test !== undefined) {
      if (!Array.isArray(e.test) || !e.test.length || e.test.some((a) => typeof a !== 'string' || !a)) problemes.push(`${sujet} : « test » doit être un tableau de chaînes, le script en premier`);
      else if (!existe(e.test[0])) problemes.push(`${sujet} : script de test introuvable : ${e.test[0]}`);
    }
    if (e.assembleur !== undefined && (typeof e.assembleur !== 'string' || !existe(e.assembleur))) problemes.push(`${sujet} : assembleur introuvable : ${e.assembleur}`);
    if (e.fichiers !== undefined && (!Array.isArray(e.fichiers) || e.fichiers.some((f) => typeof f !== 'string' || !f || f.includes('..') || f.includes('\\') || f.startsWith('/')))) problemes.push(`${sujet} : « fichiers » doit être une liste de chemins relatifs à la racine, avec des barres obliques`);
    if (e.test === undefined && e.assembleur === undefined) problemes.push(`${sujet} : ni « test » ni « assembleur »`);
  }
  // Garde-fou : un jeu publié qui a des sources ou un script de test à lui doit être inscrit.
  const dossierSources = path.join(RACINE, 'sources');
  if (existsSync(dossierSources)) {
    for (const d of readdirSync(dossierSources, { withFileTypes: true })) {
      if (d.isDirectory() && existe(`games/${d.name}/game.json`) && !registre.has(d.name)) problemes.push(`sources/${d.name}/ existe pour un jeu publié, mais « ${d.name} » n'est pas dans ${REGISTRE}`);
    }
  }
  for (const f of readdirSync(path.join(RACINE, 'scripts'))) {
    const m = /^tester-([a-z0-9-]+)\.mjs$/.exec(f);
    if (m && !HORS_REGISTRE.includes(m[1]) && existe(`games/${m[1]}/game.json`) && !registre.has(m[1])) problemes.push(`scripts/${f} existe pour un jeu publié, mais « ${m[1]} » n'est pas dans ${REGISTRE}`);
  }
  return problemes;
}

function lireFichiersStdin() {
  if (process.stdin.isTTY) return [];
  let texte = '';
  try { texte = readFileSync(0, 'utf8'); } catch { return []; }
  return texte.split(/\r?\n/).map((l) => l.trim().replace(/\\/g, '/')).filter(Boolean);
}

const concerne = (fichiers, prefixes) => fichiers.some((f) => prefixes.some((p) => f === p || f.startsWith(p)));

function quoi(registre, fichiers, idsModifies) {
  const dedies = new Set();
  const robot = new Set();
  // Le lanceur lui-même a changé : tous les tests dédiés tournent, pour le prouver sur GitHub.
  const lanceurModifie = fichiers.includes(CE_SCRIPT);
  for (const [id, e] of registre) {
    const s = surveilles(id, e);
    if (lanceurModifie || idsModifies.includes(id) || concerne(fichiers, s.dedie)) dedies.add(id);
    if (concerne(fichiers, s.robot)) robot.add(id);
  }
  return { dedies: [...dedies].sort(), robot: [...robot].sort() };
}

function lancer(commande, args) {
  console.log(`$ ${commande === process.execPath ? 'node' : commande} ${args.join(' ')}`);
  const r = spawnSync(commande, args, { cwd: RACINE, stdio: 'inherit' });
  if (r.error) { console.log(`  ✗ ${r.error.message}`); return false; }
  return r.status === 0;
}

function executer(registre, ids) {
  const problemes = [];
  for (const id of ids) {
    const e = registre.get(id);
    if (!e) { problemes.push(`${id} : pas dans ${REGISTRE}`); continue; }
    console.log(`\n=== ${id} ===`);
    if (e.test && !lancer(process.execPath, e.test)) problemes.push(`${id} : le test dédié échoue (node ${e.test.join(' ')})`);
    if (e.assembleur) {
      if (!lancer(process.execPath, [e.assembleur])) problemes.push(`${id} : l'assembleur échoue (node ${e.assembleur})`);
      else if (!lancer('git', ['diff', '--stat', '--exit-code', '--', ...COMPARES.map((f) => `games/${id}/${f}`)])) problemes.push(`${id} : games/${id}/ n'est pas à jour des sources : lancer node ${e.assembleur}`);
    }
  }
  return problemes;
}

const args = process.argv.slice(2);
const registre = lireRegistre();
const defauts = verifier(registre);
if (defauts.length) {
  for (const p of defauts) console.log(`✗ ${p}`);
  console.log(`\n${defauts.length} problème(s) dans le registre.`);
  process.exit(1);
}

if (args[0] === '--verifier') {
  console.log(`✓ ${REGISTRE} : ${registre.size} jeu(x) à test dédié (${[...registre.keys()].sort().join(', ')})`);
  process.exit(0);
}
if (args[0] === '--quoi') {
  const r = quoi(registre, lireFichiersStdin(), args.slice(1));
  console.log(`dedies=${r.dedies.join(' ')}`);
  console.log(`robot=${r.robot.join(' ')}`);
  process.exit(0);
}
if (args[0] === '--tous') {
  console.log(`dedies=${[...registre.keys()].sort().join(' ')}`);
  console.log('robot=');
  process.exit(0);
}

const ids = [...new Set(args.filter((a) => !a.startsWith('--')))];
if (!ids.length) {
  console.log('Usage : node scripts/tests-jeux.mjs --verifier | --quoi [id…] | --tous | <id…>  (voir l\'en-tête du fichier)');
  process.exit(1);
}
const problemes = executer(registre, ids);
console.log('');
if (problemes.length) {
  for (const p of problemes) console.log(`✗ ${p}`);
  console.log(`\n${problemes.length} problème(s).`);
  process.exit(1);
}
console.log(`✓ Jeux à test dédié : tout est bon (${ids.join(', ')}).`);
