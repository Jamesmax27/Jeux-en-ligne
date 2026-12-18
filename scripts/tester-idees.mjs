#!/usr/bin/env node
// ==========================================================================
// tester-idees.mjs — jury des idées et quotas de la boucle de nuit
// (scripts/idees.mjs), sur une copie du dépôt, sans réseau ni navigateur.
//   node scripts/tester-idees.mjs
// ==========================================================================

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { articleEnTete, sansArticle } from './titres-sans-article.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BAC = mkdtempSync(path.join(os.tmpdir(), 'fmg-idees-'));
for (const f of ['scripts/idees.mjs', 'scripts/inspirations.mjs', 'scripts/controle-taxonomie.mjs', 'scripts/titres-sans-article.mjs', 'public/taxonomie.js', 'public/chemins.js', 'calendrier-saisons.json']) {
  mkdirSync(path.dirname(path.join(BAC, f)), { recursive: true });
  copyFileSync(path.join(RACINE, f), path.join(BAC, f));
}
mkdirSync(path.join(BAC, 'games'), { recursive: true });

const ecrire = (f, v) => writeFileSync(path.join(BAC, f), `${JSON.stringify(v, null, 2)}\n`);
const lire = (f) => JSON.parse(readFileSync(path.join(BAC, f), 'utf8'));
function lancer(args, jury = true) {
  const env = { ...process.env, BOUCLE_AUJOURDHUI: '2026-11-18' };
  if (jury) env.JURY_IDEES = '1'; else delete env.JURY_IDEES;
  return execFileSync(process.execPath, [path.join(BAC, 'scripts/idees.mjs'), ...args], { cwd: BAC, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}
const DESCRIPTION = 'Un geste simple, des mécaniques qui se combinent au fil de vingt niveaux, des étoiles et des objets à débloquer.';
const idee = (id, plus = {}) => ({
  id, titre: `Idée ${id}`, description: DESCRIPTION, genre: 'arcade', univers: ['nature'], ages: '6+',
  source: 'agent', date_ajout: '2026-11-01', statut: 'en_attente', jeu_id: null, ...plus,
});
const criteres = (n, plus = {}) => ({ accroche: n, clarte: n, relance: n, profondeur: n, originalite: n, faisabilite: n, ...plus });
const ids = (sortie) => JSON.parse(sortie).map((x) => x.id);

let echecs = 0, reussis = 0;
function test(nom, f) {
  ecrire('idees-archive.json', []);
  ecrire('idees.json', []);
  try { f(); reussis++; console.log(`  ok  ${nom}`); }
  catch (e) { echecs++; console.log(`  ÉCHEC  ${nom}\n        ${e.message}`); }
}

console.log('Jury des idées et quotas');
try {
  test('quota : k jeux par nuit, jamais plus que le passage', () => {
    const q = (n, k) => Number(lancer(['quota', n, k]).trim());
    assert.equal(q(2, 1), 1);
    assert.equal(q(2, 5), 2);
    assert.equal(q(2, 0), 0);
    assert.equal(q(1, 2), 1);
  });

  test('choisir --ados 1 : l\'idée 13+ retenue passe chaque nuit, même moins bien notée', () => {
    ecrire('idees.json', [idee('petits', { note: 8.2 }), idee('petits-2', { note: 8 }), idee('ados', { note: 7.9, ages: '13+' })]);
    assert.deepEqual(ids(lancer(['choisir', '2', '--ados', '1'])).sort(), ['ados', 'petits']);
  });

  test('manque : seules les idées retenues comptent, 6 visées', () => {
    ecrire('idees.json', [idee('a', { note: 8 }), idee('b', { note: 7 }), idee('c')]);
    assert.equal(lancer(['manque']).trim(), '5');
    assert.equal(lancer(['manque'], false).trim(), '12');
  });

  test('noter : calcule la note, retient, trie, recale sur un critère essentiel', () => {
    ecrire('idees.json', [idee('file-bonne'), idee('file-faible')]);
    ecrire('prop.json', ['Moyenne', 'Excellente', 'Sans relance', 'Tricheuse'].map((titre) => ({ titre, description: DESCRIPTION, genre: 'puzzle', univers: ['nature'], ages: '6+', note: 10 })));
    ecrire('notes.json', [
      { ref: 'nouvelle-1', ...criteres(8) }, { ref: 'nouvelle-2', ...criteres(9), avis: 'Très fort.' },
      { ref: 'nouvelle-3', ...criteres(9, { relance: 5 }) }, { ref: 'nouvelle-4', ...criteres(5) },
      { ref: 'file-bonne', ...criteres(8) }, { ref: 'file-faible', ...criteres(4) }, { ref: 'inconnue', ...criteres(9) },
    ]);
    lancer(['noter', 'prop.json', 'notes.json', 'retenues.json', 'file.json']);
    const retenues = lire('retenues.json');
    assert.deepEqual(retenues.map((x) => [x.titre, x.note]), [['Excellente', 9], ['Moyenne', 8]]);
    assert.deepEqual(lire('file.json').map((x) => [x.id, x.note]), [['file-bonne', 8], ['file-faible', 4]]);
  });

  test('ajouter : titre sans article au début', () => {
    ecrire('prop.json', [{ titre: 'Le petit renard des neiges', accroche: 'Une accroche.', premieres_secondes: 'On touche.', relance: 'Le record.', description: DESCRIPTION, genre: 'puzzle', univers: ['nature'], ages: '6+', note: 8.2, avis: 'Bien.' }]);
    lancer(['ajouter', 'prop.json']);
    assert.deepEqual(lire('idees.json').map((x) => x.titre), ['Petit renard des neiges']);
  });

  test('titres-sans-article : 5 langues, accord allemand, exception', () => {
    const cas = [
      ['fr', 'Le petit renard des neiges', 'Petit renard des neiges'], ['fr', "L'île aux œufs", 'Île aux œufs'],
      ['fr', 'Tour de Contrôle', 'Tour de Contrôle'], ['fr', 'Un Pas, Ils Avancent', 'Un Pas, Ils Avancent'],
      ['en', 'The Little Snow Fox', 'Little Snow Fox'], ['es', 'El pequeño zorro de las nieves', 'Pequeño zorro de las nieves'],
      ['pt', 'O raposinho das neves', 'Raposinho das neves'], ['de', 'Der kleine Schneefuchs', 'Kleiner Schneefuchs'],
      ['de', 'Das große Pony-Derby', 'Großes Pony-Derby'], ['de', 'Die kleinen Köche', 'Kleine Köche'],
      ['de', 'Die große Planetenreise', 'Große Planetenreise'], ['de', 'Die Höhlen von Brumefer', 'Höhlen von Brumefer'],
    ];
    for (const [l, avant, apres] of cas) assert.equal(sansArticle(avant, l), apres, `${l} : ${avant}`);
    assert.equal(articleEnTete('Labyrinthe de la souris', 'fr'), null);
    assert.equal(articleEnTete('Les Petites Planètes', 'fr'), 'Les');
  });

  test('ajouter : avec le jury, une idée sans note est refusée', () => {
    ecrire('prop.json', [
      { titre: 'Sans note', description: DESCRIPTION, genre: 'puzzle', univers: ['nature'], ages: '6+' },
      { titre: 'Notée', accroche: 'Une accroche.', premieres_secondes: 'On touche.', relance: 'Le record.', description: DESCRIPTION, genre: 'puzzle', univers: ['nature'], ages: '6+', note: 8.2, avis: 'Bien.' },
    ]);
    lancer(['ajouter', 'prop.json']);
    const file = lire('idees.json');
    assert.deepEqual(file.map((x) => x.titre), ['Notée']);
    assert.equal(file[0].note, 8.2);
    assert.equal(file[0].accroche, 'Une accroche.');
  });

  test('choisir : propriétaire d\'abord, puis meilleures notes, jamais une idée recalée ou sans note', () => {
    ecrire('idees.json', [
      idee('sans-note'), idee('recalee', { note: 7.4 }), idee('bonne', { note: 7.8 }), idee('meilleure', { note: 9, accroche: 'Accroche.' }),
      idee('humaine', { source: 'humain' }),
    ]);
    const choix = JSON.parse(lancer(['choisir', '2']));
    assert.deepEqual(choix.map((x) => x.id), ['meilleure', 'humaine'].sort((a, b) => (a === 'humaine' ? -1 : b === 'humaine' ? 1 : 0)));
    assert.equal(choix.find((x) => x.id === 'meilleure').accroche, 'Accroche.');
  });

  test('choisir : aucun jeu si rien n\'atteint le seuil', () => {
    ecrire('idees.json', [idee('a', { note: 6 }), idee('b')]);
    assert.deepEqual(ids(lancer(['choisir', '2'])), []);
  });

  test('appliquer-notes : range les notes sans écraser une note existante', () => {
    ecrire('idees.json', [idee('a'), idee('b', { note: 5 }), idee('h', { source: 'humain' })]);
    ecrire('file.json', [{ id: 'a', note: 8, avis: 'Bien.' }, { id: 'b', note: 9 }, { id: 'h', note: 9 }]);
    lancer(['appliquer-notes', 'file.json']);
    const f = Object.fromEntries(lire('idees.json').map((x) => [x.id, x]));
    assert.equal(f.a.note, 8);
    assert.equal(f.b.note, 5);
    assert.equal(f.h.note, undefined);
  });

  test('preparer-jury : nouvelles idées et idées de la file sans note', () => {
    ecrire('idees.json', [idee('a'), idee('b', { note: 8 }), idee('h', { source: 'humain' })]);
    ecrire('prop.json', [{ titre: 'Nouvelle', description: DESCRIPTION }]);
    lancer(['preparer-jury', 'prop.json', '.jury/candidats.json']);
    assert.deepEqual(lire('.jury/candidats.json').candidats.map((c) => c.ref), ['nouvelle-1', 'a']);
  });

  test('reconcilier : PR réparée (ouverte) gardée en cours, panne sans essai, refus avec un essai', () => {
    ecrire('idees.json', [
      idee('reparee', { statut: 'en_cours', essais: 1 }), idee('panne', { statut: 'en_cours' }),
      idee('refusee', { statut: 'en_cours', essais: 1 }), idee('attente'),
    ]);
    lancer(['reconcilier', '--ouvertes', 'reparee', '--echecs', 'refusee']);
    const f = Object.fromEntries(lire('idees.json').map((x) => [x.id, x]));
    assert.deepEqual([f.reparee.statut, f.reparee.essais], ['en_cours', 1]);
    assert.deepEqual([f.panne.statut, f.panne.essais], ['en_attente', undefined]);
    assert.deepEqual([f.refusee.statut, f.refusee.essais], ['en_attente', 2]);
    assert.equal(f.attente.statut, 'en_attente');
  });

  // Jeux multijoueurs de la boucle en temps réel (décision du propriétaire du 17 décembre 2026).
  const multiTR = (titre, plus = {}) => ({ titre, accroche: 'Accroche.', premieres_secondes: 'On touche.', relance: 'Revanche.', description: DESCRIPTION, genre: 'arcade', univers: ['nature'], ages: '7+', note: 8, multijoueur: true, ...plus });
  test('ajouter : idée multijoueur de l\'agent en temps réel (8 places au plus), jamais au tour par tour', () => {
    ecrire('prop.json', [
      multiTR('Fete en temps reel', { temps_reel: true, places: 8 }),
      multiTR('Tour par tour', { places: 4 }),
      multiTR('Trop de places', { temps_reel: true, places: 9 }),
      { ...multiTR('Temps reel sans multi', { temps_reel: true }), multijoueur: undefined },
    ]);
    lancer(['ajouter', 'prop.json', '--multi', '1']);
    const file = lire('idees.json');
    assert.deepEqual(file.map((x) => [x.titre, x.multijoueur, x.temps_reel, x.places]), [['Fete en temps reel', true, true, 8]]);
    assert.deepEqual(Object.keys(file[0]).slice(5, 9), ['ages', 'multijoueur', 'temps_reel', 'places']);
    lancer(['verifier']);
  });

  test('choisir --multi 1 : idée en temps réel choisie, ancienne idée de l\'agent au tour par tour jamais ; celle du propriétaire d\'abord', () => {
    ecrire('idees.json', [
      idee('tour-agent', { note: 9.5, multijoueur: true, places: 4 }),
      idee('tr-agent', { note: 8, multijoueur: true, temps_reel: true, places: 6 }),
      idee('solo', { note: 9 }),
    ]);
    const choix = JSON.parse(lancer(['choisir', '2', '--multi', '1']));
    assert.deepEqual(choix.map((x) => [x.id, x.multijoueur, x.temps_reel, x.places]).sort(), [['solo', false, false, null], ['tr-agent', true, true, 6]]);
    assert.equal(lancer(['manque-multi', '1']).trim(), '3');   // 3 visées, aucune en attente (tr-agent est en cours)
    ecrire('idees.json', [idee('tour-perso', { source: 'humain', multijoueur: true, places: 4 }), idee('tr-agent', { note: 8, multijoueur: true, temps_reel: true })]);
    assert.deepEqual(ids(lancer(['choisir', '1', '--multi', '1'])), ['tour-perso']);
    assert.equal(lancer(['manque-multi', '1']).trim(), '2');   // tr-agent compte, tour-perso est en cours
  });

  test('controler : un jeu en temps réel correspond à une idée en temps réel', () => {
    ecrire('idees.json', [idee('fete', { note: 8, multijoueur: true, temps_reel: true, places: 4, statut: 'en_cours' })]);
    mkdirSync(path.join(BAC, 'games/fete'), { recursive: true });
    mkdirSync(path.join(BAC, 'public'), { recursive: true });
    const fiche = { id: 'fete', idee: 'fete', genre: 'arcade', univers: ['nature'], ages: '6+', temps_reel: true, places: 4 };
    const entree = { id: 'fete', genre: 'arcade', genres_secondaires: [], univers: ['nature'], multijoueur: true, temps_reel: true, places: 4 };
    ecrire('public/catalog.json', { games: [entree] });
    const controler = (f) => { ecrire('games/fete/game.json', f); try { lancer(['controler', 'fete']); return 0; } catch (e) { return e.status; } };
    assert.equal(controler(fiche), 0);
    assert.equal(controler({ ...fiche, temps_reel: undefined, multijoueur: true }), 1);
    assert.equal(controler({ ...fiche, multijoueur: true }), 1);
    assert.equal(controler({ ...fiche, places: 8 }), 1);
    rmSync(path.join(BAC, 'games/fete'), { recursive: true, force: true });
    rmSync(path.join(BAC, 'public/catalog.json'), { force: true });
  });

  test('sans le jury : fonctionnement inchangé', () => {
    ecrire('idees.json', [idee('a'), idee('b')]);
    assert.deepEqual(ids(lancer(['choisir', '1'], false)), ['a']);
  });
} finally {
  rmSync(BAC, { recursive: true, force: true });
}

console.log(`${reussis} réussi(s), ${echecs} échec(s).`);
process.exit(echecs ? 1 : 0);
