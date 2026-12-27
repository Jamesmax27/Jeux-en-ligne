#!/usr/bin/env node
// ==========================================================================
// tester-retrait.mjs — retirer un jeu, le rétablir, le remettre en avant
//
//   node scripts/tester-retrait.mjs
//
// Construit, dans un dossier temporaire, une petite copie du site avec des jeux
// inventés, puis y lance les vraies commandes (scripts/retirer-jeu.mjs,
// build-catalog.mjs, idees.mjs, multijoueur.mjs), puis les fonctions du site avec
// une base en mémoire. Les fichiers du dépôt ne sont jamais touchés. Étoiles,
// badges et classements d'un jeu retiré : scripts/tester-profil.mjs. Sans réseau ni navigateur, quelques secondes.
// Lancé par scripts/verifier-seo.mjs quand il contrôle tout le site (« Contrôle
// des jeux », validate.yml) et par .github/workflows/retirer-jeu.yml.
// Code de sortie : 0 = tout est bon, 1 = au moins un échec.
// ==========================================================================

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LANGUES, urlCategorie, urlJeu } from '../public/chemins.js';
import { dateNouveaute, parNouveaute } from '../public/taxonomie.js';
import { DERNIER_AJOUT_REDIRIGE, SORTIES } from './pages-seo.mjs';
import { planifier } from './sorties.mjs';
import { ARRET_REDIRECTIONS, MAX_MOTIFS, MAX_REDIRECTIONS, compacter, controlerNombre, lireRedirections, suivre, texteRedirections } from './redirections.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BAC = mkdtempSync(path.join(os.tmpdir(), 'fmg-retrait-'));
const dans = (...f) => path.join(BAC, ...f);

// --- La copie du site ----------------------------------------------------------

const IGNORES = new Set([...SORTIES, 'games', 'catalog.json'].map((f) => path.join(RACINE, 'public', f)));
cpSync(path.join(RACINE, 'public'), dans('public'), { recursive: true, filter: (f) => !IGNORES.has(f) });
cpSync(path.join(RACINE, 'gabarits'), dans('gabarits'), { recursive: true });
cpSync(path.join(RACINE, 'multijoueur'), dans('multijoueur'), { recursive: true });
mkdirSync(dans('scripts'));
for (const f of readdirSync(path.join(RACINE, 'scripts'))) if (/\.(?:mjs|js|json)$/.test(f)) cpSync(path.join(RACINE, 'scripts', f), dans('scripts', f));
for (const f of ['package.json', 'calendrier-saisons.json']) cpSync(path.join(RACINE, f), dans(f));
for (const f of ['idees.json', 'idees-archive.json']) writeFileSync(dans(f), '[]\n');
writeFileSync(dans('jeux-retires.json'), '{}\n');
// Notes inventées, au format de functions/_reprises.js : elles donnent l'ordre des sorties.
mkdirSync(dans('functions'));
const NOTES = { 'essai-autre-1': [6, 6], 'essai-autre-2': [8, 8], 'essai-autre-3': [7, 7], 'essai-simple': [7.5, 7], 'essai-fusee': [5, 5] };
writeFileSync(dans('functions/_reprises.js'), `export const REPRISES = ${JSON.stringify(Object.fromEntries(Object.entries(NOTES).map(([id, n]) => [id, { le: '2026-12-01', verdict: 'refait', avant: [5, 5], apres: n, raison: '' }])))};\n`);

// Jeux inventés, avec les textes d'un vrai jeu (conformes aux règles de référencement : ils
// sont donc dans le sitemap). ages, genre et univers décident du jeu le plus proche.
const MODELE = JSON.parse(readFileSync(path.join(RACINE, 'games', 'pommes-du-poney', 'game.json'), 'utf8').replace(/^﻿/, ''));
const REGLES_MULTI = '<script id="jel-regles">\nwindow.JEL_REGLES = { places: 4 };\n</script>';
const cheminFiche = (id) => dans('games', id, 'game.json');
function inventer(id, nom, plus = {}, html = '') {
  const f = { ...structuredClone(MODELE), id, title: nom, added: '2026-10-01', maj: undefined, ...plus };
  f.slugs = {};
  for (const l of LANGUES.filter((x) => x !== 'fr')) {
    f.i18n[l].title = `${nom} ${l.toUpperCase()}`;
    f.slugs[l] = `${id}-${l}`;
  }
  mkdirSync(dans('games', id), { recursive: true });
  writeFileSync(cheminFiche(id), `${JSON.stringify(f, null, 2)}\n`);
  writeFileSync(dans('games', id, 'index.html'), `<!doctype html><html><title>${nom}</title>${html}</html>\n`);
  writeFileSync(dans('games', id, 'cover.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>\n');
  return f;
}
const CHEVAUX = { genre: 'arcade', univers: ['chevaux'], ages: '4+' };
const ESPACE = { genre: 'puzzle', univers: ['espace'], ages: '8+' };
inventer('essai-simple', 'Essai simple', { ...CHEVAUX, anciens_slugs: { en: ['essai-tout-premier'] } });
inventer('essai-voisin', 'Essai voisin', CHEVAUX);
inventer('essai-troisieme', 'Essai troisième', { ...CHEVAUX, genre: 'course', genres_secondaires: ['arcade'] });
inventer('essai-multi', 'Essai à plusieurs', { ...ESPACE, genre: 'strategie', etoiles: undefined, multijoueur: true, places: 4 }, REGLES_MULTI);
inventer('essai-orbite', 'Essai en orbite', { ...ESPACE, genre: 'strategie' });
inventer('essai-fusee', 'Essai fusée', { genre: 'arcade', univers: ['espace'], ages: '10+' });
inventer('essai-recent', 'Essai récent', { ...ESPACE, added: '2027-01-02' });
inventer('essai-nuit', 'Essai de la nuit', { ...ESPACE, added: new Date().toISOString().slice(0, 10) });
for (let n = 1; n <= 8; n++) inventer(`essai-autre-${n}`, `Essai autre ${n}`, { genre: 'puzzle', univers: ['cuisine'], ages: '9+', added: `2026-09-0${n}` });

// --- Outils ---------------------------------------------------------------------

function lancer(script, args = [], env = {}) {
  const e = { ...process.env, ...env };
  for (const k of ['CF_PAGES', 'SITE_URL', 'AVEC_RETIRES', 'GITHUB_WORKFLOW', 'GITHUB_JOB', 'BOUCLE_AUJOURDHUI']) if (!(k in env)) delete e[k];
  const r = spawnSync(process.execPath, [dans('scripts', script), ...args], { cwd: BAC, env: e, encoding: 'utf8' });
  return { code: r.status, texte: `${r.stdout}${r.stderr}`, sortie: r.stdout };
}
const outil = (...args) => lancer('retirer-jeu.mjs', args);
function reussir(...args) { const r = outil(...args); assert.equal(r.code, 0, `${args.join(' ')} : ${r.texte}`); return r.texte; }
function refuser(motif, ...args) {
  const avant = etatEcrit();
  const r = outil(...args);
  assert.equal(r.code, 1, `${args.join(' ')} aurait dû être refusé : ${r.texte}`);
  assert.match(r.texte, motif);
  assert.equal(etatEcrit(), avant, 'un refus ne doit rien écrire');
}
const lire = (f) => readFileSync(dans(f), 'utf8');
const sorties = () => JSON.parse(lire('sorties.json'));
const etatEcrit = () => empreinte(dans('games')) + lire('jeux-retires.json') + (existsSync(dans('sorties.json')) ? lire('sorties.json') : '');
const retires = () => JSON.parse(lire('jeux-retires.json'));
const catalogue = () => JSON.parse(lire('public/catalog.json'));
const jour = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

function fichiers(dossier, liste = []) {
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const f = path.join(dossier, e.name);
    if (e.isDirectory()) fichiers(f, liste); else liste.push(f);
  }
  return liste;
}
// Contenu entier d'un dossier (la date de construction du catalogue ne compte pas).
function empreinte(dossier) {
  const h = createHash('sha256');
  for (const f of fichiers(dossier).sort()) {
    const contenu = f.endsWith('catalog.json') ? readFileSync(f, 'utf8').replace(/"generatedAt": "[^"]*"/, '') : readFileSync(f);
    h.update(path.relative(dossier, f)).update('\0').update(contenu).update('\0');
  }
  return h.digest('hex');
}

let redirections = null;
function construire(env = {}) {
  const r = lancer('build-catalog.mjs', [], env);
  assert.equal(r.code, 0, `le site ne se construit pas : ${r.texte}`);
  redirections = lireRedirections(lire('public/_redirects'));
  return r.texte;
}
const publiee = (adresse) => existsSync(dans('public', adresse, 'index.html'));
const fiche = (id) => JSON.parse(readFileSync(cheminFiche(id), 'utf8'));

/** Le jeu a disparu du site construit, et toutes ses adresses mènent à cible(langue), en un saut. */
function verifierRetire(id, cible) {
  const f = fiche(id);
  assert.ok(!catalogue().games.some((j) => j.id === id), `${id} est encore au catalogue`);
  assert.ok(catalogue().retires.some((j) => j.id === id), `${id} manque dans « retires » du catalogue`);
  assert.ok(!existsSync(dans('public/games', id)), `${id} est encore copié dans public/games/`);
  const adresses = LANGUES.flatMap((l) => [urlJeu(f, l), ...(f.added <= DERNIER_AJOUT_REDIRIGE ? [urlJeu(id, l)] : []), ...(f.anciens_slugs?.[l] || []).map((s) => urlJeu(s, l))].map((a) => [a, l]));
  for (const [adresse, l] of adresses) {
    assert.ok(!publiee(adresse), `${adresse} est encore une page`);
    const r = suivre(redirections, adresse);
    assert.equal(r?.code, 301, `${adresse} (${l}) n'est pas redirigée`);
    assert.equal(r.cible, cible(l), `${adresse} (${l})`);
    assert.ok(publiee(r.cible), `${adresse} mène à ${r.cible}, qui n'existe pas`);
    assert.equal(suivre(redirections, r.cible), null, `${adresse} → ${r.cible} : redirigée à nouveau`);
    // Sans « / » final : d'abord complétée, comme Cloudflare le fait pour une page existante.
    assert.equal(suivre(redirections, adresse.replace(/\/$/, ''))?.cible, adresse);
  }
  const traces = [...new Set(adresses.map(([a]) => a))].flatMap((a) => [`"${a}"`, `com${a}<`, `com${a}"`]).concat(`data-jeu="${id}"`, `id=${id}&`);
  for (const page of fichiers(dans('public')).filter((x) => /\.html$|sitemap\.xml$/.test(x) && !x.startsWith(dans('public', 'games')))) {
    const texte = readFileSync(page, 'utf8');
    for (const t of traces) assert.ok(!texte.includes(t), `${path.relative(BAC, page)} parle encore de ${id} (${t})`);
  }
}

let echecs = 0;
let reussis = 0;
function test(nom, f) {
  try { f(); reussis++; console.log(`  ok  ${nom}`); }
  catch (e) { echecs++; console.log(`  ÉCHEC  ${nom}\n        ${e.message}`); }
}

// --- Les essais -----------------------------------------------------------------

console.log('Retrait, rétablissement et remise en avant d\'un jeu');
try {
  construire();
  const siteAvant = empreinte(dans('public'));
  const jeuxAvant = empreinte(dans('games'));
  const workerAvant = lancer('multijoueur.mjs', ['--version']).sortie;
  const reglesAvant = redirections.fixes.size;

  test('au départ : aucun jeu retiré, tous au catalogue et dans le sitemap', () => {
    assert.deepEqual(catalogue().retires, []);
    assert.equal(catalogue().games.length, 16);
    for (const l of LANGUES) assert.ok(lire('public/sitemap.xml').includes(`${urlJeu(fiche('essai-simple'), l)}<`));
  });

  test('jeu simple : jeu le plus proche choisi, 5 langues et anciennes adresses en un saut', () => {
    reussir('retirer', 'essai-simple', '--raison', 'Remplacé par un jeu refait.');
    assert.deepEqual(retires(), { 'essai-simple': { le: jour(0), vers: 'essai-voisin', raison: 'Remplacé par un jeu refait.' } });
    construire();
    verifierRetire('essai-simple', (l) => urlJeu(fiche('essai-voisin'), l));
    assert.equal(empreinte(dans('games')), jeuxAvant, 'games/ ne doit pas changer');
    // 5 règles de plus (une par langue) : les anciennes adresses en avaient déjà une chacune.
    // Les motifs « /jeux/:id » prennent au plus 5 places aux catégories, qui repassent en règles fixes.
    assert.ok(redirections.fixes.size - reglesAvant <= 5 + 10, `${redirections.fixes.size - reglesAvant} règles de plus`);
  });

  test('le catalogue garde le titre traduit, les étoiles et la cible du jeu retiré', () => {
    const j = catalogue().retires[0];
    assert.equal(j.title, 'Essai simple');
    assert.equal(j.i18n.de.title, 'Essai simple DE');
    assert.equal(j.slugs.de, 'essai-simple-de');
    assert.equal(j.etoiles, 60);
    assert.equal(j.vers, 'essai-voisin');
    assert.equal(j.raison, undefined, 'la raison reste dans jeux-retires.json');
  });

  test('un jeu retiré n\'est plus parmi les jeux similaires', () => {
    assert.ok(!lire('public/jeux/essai-voisin/index.html').includes('essai-simple'));
    assert.ok(lire('public/jeux/essai-voisin/index.html').includes('/jeux/essai-troisieme/'));
  });

  test('jeu à plusieurs vers un genre : le serveur multijoueur ne change pas', () => {
    reussir('retirer', 'essai-multi', '--vers', 'genre:strategie');
    construire();
    verifierRetire('essai-multi', (l) => urlCategorie('genre', 'strategie', l));
    assert.equal(catalogue().retires.find((j) => j.id === 'essai-multi').multijoueur, true);
    assert.equal(lancer('multijoueur.mjs', ['--version']).sortie, workerAvant);
    assert.match(lancer('multijoueur.mjs', ['--liste']).sortie, /essai-multi : 4 places/);
  });

  test('jeu dont un autre retiré dépendait : tout mène au jeu suivant, sans chaîne', () => {
    reussir('retirer', 'essai-voisin', '--vers', 'essai-troisieme');
    construire();
    verifierRetire('essai-voisin', (l) => urlJeu(fiche('essai-troisieme'), l));
    verifierRetire('essai-simple', (l) => urlJeu(fiche('essai-troisieme'), l));
    assert.match(reussir('liste'), /essai-simple, « Essai simple ».*vers « Essai troisième » \(essai-troisieme\) \(essai-voisin n'est plus publié\)/);
  });

  test('plus aucun jeu publié au bout : la page du genre de chaque jeu', () => {
    reussir('retirer', 'essai-troisieme', '--vers', 'genre:puzzle');
    construire();
    verifierRetire('essai-troisieme', (l) => urlCategorie('genre', 'puzzle', l));
    verifierRetire('essai-voisin', (l) => urlCategorie('genre', 'arcade', l));
    verifierRetire('essai-simple', (l) => urlCategorie('genre', 'arcade', l));
  });

  test('jeu récent : jamais publié à son identifiant, donc une seule règle par langue', () => {
    reussir('retirer', 'essai-recent', '--vers', 'essai-orbite');
    construire();
    verifierRetire('essai-recent', (l) => urlJeu(fiche('essai-orbite'), l));
    assert.equal([...redirections.fixes.keys()].filter((s) => s.includes('/essai-recent')).length, LANGUES.length);
    assert.equal(suivre(redirections, urlJeu('essai-recent', 'en')), null);
  });

  test('AVEC_RETIRES=1 : le site construit comme si rien n\'était retiré (essais dans le lanceur)', () => {
    construire({ AVEC_RETIRES: '1' });
    assert.equal(empreinte(dans('public')), siteAvant);
  });

  test('concours d\'idées : le jeu retiré est montré, marqué, et son titre reste pris', () => {
    const liste = lancer('idees.mjs', ['catalogue']).sortie;
    assert.match(liste, /- Essai simple \|.*\| retiré$/m);
    assert.doesNotMatch(liste, /- Essai en orbite \|.*retiré/);
    writeFileSync(dans('prop.json'), JSON.stringify([{ titre: 'Essai simple', description: MODELE.description.repeat(2), genre: 'arcade', univers: ['chevaux'], ages: '6+' }]));
    assert.match(lancer('idees.mjs', ['ajouter', 'prop.json']).sortie, /Refusée : Essai simple/);
    assert.equal(lire('idees.json'), '[]\n');
  });

  test('refus : inconnu, déjà retiré, cible inconnue, retirée, elle-même, genre vide', () => {
    refuser(/jeu inconnu/, 'retirer', 'jamais-vu');
    refuser(/pas l'identifiant/, 'retirer', '../essai');
    refuser(/déjà retiré/, 'retirer', 'essai-simple');
    refuser(/cible inconnue/, 'retirer', 'essai-autre-1', '--vers', 'jamais-vu');
    refuser(/elle-même retirée/, 'retirer', 'essai-autre-1', '--vers', 'essai-voisin');
    refuser(/le jeu lui-même/, 'retirer', 'essai-autre-1', '--vers', 'essai-autre-1');
    refuser(/cible inconnue/, 'retirer', 'essai-autre-1', '--vers', 'genre:musique');
    refuser(/cible inconnue/, 'retirer', 'essai-autre-1', '--vers', 'genre:inconnu');
    refuser(/n'est pas retiré/, 'retablir', 'essai-autre-1');
    refuser(/rétablir d'abord/, 'remettre', 'essai-simple');
    assert.equal(outil('retirer', 'essai-autre-1', '--verse', 'x').code, 2);
    assert.equal(outil('effacer', 'essai-autre-1').code, 2);
  });

  test('rétablir : site identique, octet pour octet', () => {
    for (const id of Object.keys(retires())) reussir('retablir', id);
    assert.equal(lire('jeux-retires.json'), '{}\n');
    construire();
    assert.equal(empreinte(dans('public')), siteAvant);
    assert.equal(empreinte(dans('games')), jeuxAvant);
  });

  test('demandes du workflow : lues dans un fichier, une par une, texte inoffensif', () => {
    const piege = '"; touch piege; $(touch piege) `touch piege`\n### Action\nretablir';
    writeFileSync(dans('demandes.json'), JSON.stringify([
      { issue: 1, id: 'essai-simple', action: 'retirer', raison: piege },
      { issue: 2, id: 'essai-simple', action: 'retirer', raison: '' },
      { issue: 3, id: 'jamais-vu', action: 'retirer', raison: '' },
      { issue: 4, id: 'essai-voisin', action: 'effacer', raison: '' },
      { issue: 5, id: 'essai-simple', action: 'retablir', raison: '' },
      { issue: 6, id: 'essai-orbite', action: 'retirer', raison: piege },
    ]));
    assert.equal(outil('traiter', 'demandes.json', 'resultats.json').code, 0);
    const r = JSON.parse(lire('resultats.json'));
    assert.deepEqual(r.map((x) => [x.issue, x.statut]), [[1, 'fait'], [2, 'deja'], [3, 'refus'], [4, 'refus'], [5, 'fait'], [6, 'fait']]);
    assert.deepEqual(Object.keys(retires()), ['essai-orbite']);
    assert.ok(!retires()['essai-orbite'].raison.includes('\n'));
    assert.ok(!existsSync(dans('piege')));
    reussir('retablir', 'essai-orbite');
  });

  test('remettre : un jeu par jour, les mieux notés d\'abord ; aucune fiche ne change', () => {
    const jeuxAvant = empreinte(dans('games'));
    for (const n of [1, 2, 3]) reussir('remettre', `essai-autre-${n}`);
    assert.deepEqual(sorties(), { par_jour: 1, premiers: [], dates: { 'essai-autre-1': jour(0), 'essai-autre-2': jour(1), 'essai-autre-3': jour(2) } }, 'une date arrivée ne bouge plus');
    refuser(/déjà passé dans les Nouveautés/, 'remettre', 'essai-autre-1');
    refuser(/déjà dans la file/, 'remettre', 'essai-autre-2');
    refuser(/vient d'être ajouté/, 'remettre', 'essai-nuit');
    refuser(/jeu inconnu/, 'remettre', 'jamais-vu');
    refuser(/« premier » ou « maintenant » attendu/, 'remettre', 'essai-simple', '--quand', 'demain');
    reussir('remettre', 'essai-fusee');
    reussir('remettre', 'essai-simple');
    // Même genre et même âge d'un jour à l'autre : évité tant que la file le permet.
    assert.deepEqual(Object.keys(sorties().dates), ['essai-autre-1', 'essai-simple', 'essai-autre-2', 'essai-fusee', 'essai-autre-3']);
    assert.deepEqual(Object.values(sorties().dates), [0, 1, 2, 3, 4].map(jour));
    assert.equal(empreinte(dans('games')), jeuxAvant);
    construire();
    const accueil = /<ul class="plan-derniers">.*?<\/ul>/s.exec(lire('public/index.html'))[0];
    const rang = (id) => { const k = accueil.indexOf(`/jeux/${id}/`); return k < 0 ? Infinity : k; };
    assert.ok(rang('essai-nuit') < rang('essai-autre-1'), 'le jeu ajouté aujourd\'hui passe avant le jeu sorti aujourd\'hui');
    assert.ok(rang('essai-autre-1') < rang('essai-voisin'), 'le jeu sorti aujourd\'hui passe avant les plus anciens');
    assert.ok(rang('essai-autre-2') > rang('essai-voisin'), 'le jeu qui sort après-demain n\'a pas encore bougé');
    const j = catalogue().games.find((x) => x.id === 'essai-autre-2');
    assert.deepEqual([j.added, j.remis], ['2026-09-02', jour(2)]);
  });

  test('sorties : en premier, maintenant, rythme, pause ; un jeu retiré quitte la file', () => {
    const file = () => Object.entries(sorties().dates).filter(([, d]) => d === null || d > jour(0)).map(([id]) => id);
    assert.match(reussir('remettre', 'essai-autre-3', '--quand', 'premier'), new RegExp(jour(1)));
    assert.deepEqual([file()[0], sorties().premiers], ['essai-autre-3', ['essai-autre-3']]);
    assert.match(reussir('remettre', 'essai-fusee', '--quand', 'maintenant'), new RegExp(jour(0)));
    assert.equal(sorties().dates['essai-fusee'], jour(0));
    assert.deepEqual(Object.values(sorties().dates), [0, 0, 1, 2, 3].map(jour), 'les autres avancent, sans trou ni doublon');
    refuser(/nombre par jour illisible/, 'rythme', '9');
    refuser(/déjà de 1 par jour/, 'rythme', '1');
    assert.match(reussir('rythme', '2'), new RegExp(`dernière sortie prévue le ${jour(2)}`));
    assert.deepEqual(Object.values(sorties().dates), [0, 0, 1, 1, 2].map(jour));
    reussir('rythme', '0');
    assert.deepEqual(Object.values(sorties().dates), [jour(0), jour(0), null, null, null], 'pause : les dates arrivées restent');
    assert.match(reussir('remettre', 'essai-voisin'), /en pause/);
    construire();
    assert.equal(catalogue().games.find((x) => x.id === 'essai-autre-2').remis, undefined);
    assert.equal(catalogue().games.find((x) => x.id === 'essai-fusee').remis, jour(0));
    reussir('retirer', 'essai-autre-3');
    assert.ok(!file().includes('essai-autre-3') && !sorties().premiers.length);
    reussir('retablir', 'essai-autre-3');
    writeFileSync(dans('demandes.json'), JSON.stringify([{ issue: 1, id: '1', action: 'rythme' }, { issue: 2, id: 'essai-autre-3', action: 'premier' }, { issue: 3, id: 'essai-simple', action: 'maintenant' }, { issue: 4, id: '1; touch piege', action: 'rythme' }]));
    assert.equal(outil('traiter', 'demandes.json', 'resultats.json').code, 0);
    assert.deepEqual(JSON.parse(lire('resultats.json')).map((r) => r.statut), ['fait', 'fait', 'fait', 'refus']);
    assert.deepEqual([file()[0], sorties().dates['essai-simple'], sorties().dates['essai-autre-3']], ['essai-autre-3', jour(0), jour(1)]);
    const s = sorties();
    reussir('planifier');
    assert.deepEqual(sorties(), s, 'recalculer sans rien changer ne change rien');
  });

  test('sorties.json abîmé : le site se construit quand même, l\'outil refuse d\'y toucher', () => {
    const bon = lire('sorties.json');
    writeFileSync(dans('sorties.json'), '{ "par_jour": 12 }');
    assert.match(construire(), /aucun jeu repris dans les Nouveautés/);
    assert.equal(outil('remettre', 'essai-orbite').code, 1);
    assert.equal(lire('sorties.json'), '{ "par_jour": 12 }');
    writeFileSync(dans('sorties.json'), bon);
  });

  test('planifier : 90 jeux, un par jour, sans trou ; deux 13+ de suite seulement en fin de file', () => {
    const jeux = new Map(Array.from({ length: 90 }, (_, n) => [`j${n}`, { genre: ['arcade', 'puzzle', 'course'][n % 3], ages: ['5+', '8+', '13+'][Math.floor(n / 3) % 3], added: '2026-01-01' }]));
    const depart = { par_jour: 1, premiers: ['j40'], dates: Object.fromEntries([...jeux.keys()].map((id) => [id, null])) };
    const s = planifier(depart, { jeux, note: (id) => (Number(id.slice(1)) * 7) % 10, jour: '2026-12-28' });
    const dates = Object.values(s.dates).sort();
    assert.deepEqual([new Set(dates).size, dates[0], dates.at(-1), s.dates.j40], [90, '2026-12-28', '2027-03-27', '2026-12-28']);
    const suite = Object.entries(s.dates).sort(([, a], [, b]) => a.localeCompare(b)).map(([id]) => jeux.get(id));
    assert.ok(suite.slice(1, 60).every((j, k) => j.genre !== suite[k].genre && j.ages !== suite[k].ages));
  });

  test('"remis" dans le navigateur : sans effet avant le jour dit, même sans reconstruire le site', () => {
    const ajoute = { added: '2026-12-01' };
    const repris = { added: '2026-10-01', remis: '2026-12-01' };
    assert.equal(dateNouveaute(repris, '2026-11-30'), '2026-10-01');
    assert.equal(dateNouveaute(repris, '2026-12-01'), '2026-12-01');
    assert.ok(parNouveaute(ajoute, repris, '2026-12-01') < 0 && parNouveaute(repris, ajoute, '2026-12-01') > 0);
    assert.ok(parNouveaute(repris, { added: '2026-11-30' }, '2026-12-01') < 0);
    assert.ok(parNouveaute(repris, { added: '2026-11-30' }, '2026-11-30') > 0);
    assert.equal(dateNouveaute({ added: '2026-12-05', remis: '2026-12-01' }, '2026-12-31'), '2026-12-05');
  });

  test('redirections : un motif ne couvre jamais une page, et le build s\'arrête avant la limite', () => {
    const r = compacter({ doubles: [['/en/worlds/sport/', '/en/worlds/sports/'], ['/en/worlds/ferme/', '/en/worlds/animals/']], publiees: ['/en/worlds/sports/', '/en/worlds/animals/'] });
    assert.deepEqual(r.motifs, [['/en/worlds/ferme*', '/en/worlds/animals/']]);
    assert.equal(r.fixes.length, 2);
    const regles = lireRedirections(texteRedirections(r, 'essai'));
    for (const a of ['/en/worlds/ferme/', '/en/worlds/ferme']) assert.equal(suivre(regles, a).cible, '/en/worlds/animals/');
    for (const a of ['/en/worlds/sports/', '/en/worlds/animals/']) assert.equal(suivre(regles, a), null);
    const plein = compacter({ doubles: Array.from({ length: 150 }, (_, n) => [`/genres/x${n}y/`, '/genres/arcade/']) });
    assert.deepEqual([plein.motifs.length, plein.fixes.length], [MAX_MOTIFS, 100]);
    assert.ok(ARRET_REDIRECTIONS <= MAX_REDIRECTIONS - 100);
    assert.equal(controlerNombre({ fixes: ARRET_REDIRECTIONS, motifs: 10 }).arret, null);
    assert.match(controlerNombre({ fixes: ARRET_REDIRECTIONS + 1, motifs: 10 }).arret, /1901 règles fixes sur 2000/);
    assert.equal(controlerNombre({ fixes: ARRET_REDIRECTIONS + 1, motifs: 10 }, { surCloudflare: true }).arret, null);
    assert.ok(controlerNombre({ fixes: MAX_REDIRECTIONS + 1, motifs: 10 }, { surCloudflare: true }).arret);
    assert.ok(controlerNombre({ fixes: 10, motifs: MAX_MOTIFS + 1 }, { surCloudflare: true }).arret);
  });

  // Les vraies fonctions du site, avec une base en mémoire (scripts/d1-local.mjs).
  const [{ baseD1 }, commun, session, tendances] = await Promise.all(['./d1-local.mjs', '../functions/_commun.js', '../functions/api/session.js', '../functions/api/tendances.js'].map((f) => import(f)));
  const DB = baseD1();
  const CAT = { games: [{ id: 'reste', title: 'Reste' }], retires: [{ id: 'ancien', title: 'Ancien', vers: 'reste' }] };
  const env = { DB, IP_SALT: 'sel', ASSETS: { fetch: async () => new Response(JSON.stringify(CAT)) } };
  DB.sqlite.exec('CREATE TABLE sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, jeu_id TEXT NOT NULL, debut INTEGER NOT NULL, duree_secondes INTEGER NOT NULL, pays TEXT, appareil TEXT, erreur_js TEXT, visiteur TEXT)');
  const site = 'https://essai.example';
  const partie = (jeuId) => session.onRequestPost({ request: new Request(`${site}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.9' }, body: JSON.stringify({ jeuId, duree: 90, erreur: null }) }), env, waitUntil: () => {} });
  const statuts = [];
  for (const id of ['reste', 'ancien', 'jamais-vu']) statuts.push((await partie(id)).status);
  const demande = new Request(`${site}/api/x`);
  const connus = [];
  for (const id of ['reste', 'ancien', 'jamais-vu']) connus.push([await commun.jeuExiste(env, demande, id), await commun.jeuPublie(env, demande, id)]);
  test('partie ou vote qui arrive après le retrait : accepté ; demande sur ce jeu : plus proposée', () => {
    assert.deepEqual(statuts, [204, 204, 400]);
    assert.deepEqual(connus, [[true, true], [true, false], [false, false]]);
  });

  const midi = Math.floor(Date.now() / 86400000 - 3) * 86400000 + 43200000;
  for (const id of ['reste', 'ancien']) for (const v of ['v1', 'v2', 'v3']) DB.sqlite.prepare('INSERT INTO sessions (jeu_id, debut, duree_secondes, visiteur) VALUES (?, ?, 300, ?)').run(id, midi, v);
  const enVue = await (await tendances.onRequestGet({ request: new Request(`${site}/api/tendances`), env, waitUntil: () => {} })).json();
  test('un jeu retiré n\'est plus dans les Tendances', () => assert.deepEqual(enVue.jeux, [{ id: 'reste' }]));

  test('workflow retirer-jeu.yml : le texte de l\'issue n\'entre dans aucune commande', () => {
    const yml = readFileSync(path.join(RACINE, '.github', 'workflows', 'retirer-jeu.yml'), 'utf8');
    assert.doesNotMatch(yml, /\$\{\{[^}]*issue\.(?:title|body)/);
    // Tout fichier que l'outil peut changer est regardé, puis enregistré.
    for (const f of ['jeux-retires.json', 'sorties.json']) {
      assert.match(yml, new RegExp(`git diff --quiet -- [^;]*${f}`));
      assert.match(yml, new RegExp(`git add [^&]*${f}`));
    }
  });
} catch (e) {
  echecs++;
  console.log(`  ÉCHEC  ${e.message}`);
} finally {
  rmSync(BAC, { recursive: true, force: true });
}

console.log(`${reussis} réussi(s), ${echecs} échec(s).`);
process.exit(echecs ? 1 : 0);
