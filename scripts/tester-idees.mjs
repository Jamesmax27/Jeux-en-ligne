#!/usr/bin/env node
// ==========================================================================
// tester-idees.mjs — jury des idées et quotas de la boucle de nuit
// (scripts/idees.mjs), sur une copie du dépôt, sans réseau ni navigateur.
//   node scripts/tester-idees.mjs
// ==========================================================================

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
function lancer(args, jury = true, jour = '2026-11-18') {
  const env = { ...process.env, BOUCLE_AUJOURDHUI: jour };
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
const ecartees = () => (existsSync(path.join(BAC, 'idees-ecartees.json')) ? lire('idees-ecartees.json') : []);
const noter = () => lancer(['noter', 'prop.json', 'juges', 'retenues.json', 'file.json', 'ecartees.json']);
const proposition = (titre, plus = {}) => ({ titre, accroche: 'Une accroche.', premieres_secondes: 'On touche.', relance: 'Le record.', description: DESCRIPTION, genre: 'puzzle', univers: ['nature'], ages: '6+', ...plus });

let echecs = 0, reussis = 0;
function test(nom, f) {
  ecrire('idees-archive.json', []);
  ecrire('idees.json', []);
  rmSync(path.join(BAC, 'idees-ecartees.json'), { force: true });
  rmSync(path.join(BAC, 'juges'), { recursive: true, force: true });
  mkdirSync(path.join(BAC, 'juges'));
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

  test('noter : moyenne des juges, critère essentiel, note de l\'auteur ignorée', () => {
    ecrire('idees.json', [idee('file-bonne'), idee('file-faible', { note: 7.6 }), idee('deja-notee', { note: 8, jury: 2 })]);
    ecrire('prop.json', ['Moyenne', 'Excellente', 'Sans relance', 'Tricheuse'].map((titre) => proposition(titre, { note: 10 })));
    const juge = (d) => ({ notes: [
      { ref: 'nouvelle-1', ...criteres(8 + d) }, { ref: 'nouvelle-2', ...criteres(9), avis: 'Très fort.' },
      { ref: 'nouvelle-3', ...criteres(9, { relance: 5 }) }, { ref: 'nouvelle-4', ...criteres(5) },
      { ref: 'file-bonne', ...criteres(8) }, { ref: 'file-faible', ...criteres(4), avis: 'Trop mou.' },
      { ref: 'deja-notee', ...criteres(1) }, { ref: 'inconnue', ...criteres(9) },
    ] });
    ecrire('juges/a.json', juge(0.5)); ecrire('juges/b.json', juge(-0.5)); ecrire('juges/c.json', juge(0));
    noter();
    assert.deepEqual(lire('retenues.json').map((x) => [x.titre, x.note]), [['Excellente', 9], ['Moyenne', 8]]);
    assert.deepEqual(lire('file.json').map((x) => [x.id, x.note, Boolean(x.motif)]), [['file-bonne', 8, false], ['file-faible', 4, true]]);
    assert.deepEqual(lire('ecartees.json').map((x) => x.titre).sort(), ['Sans relance', 'Tricheuse']);
    lancer(['appliquer-notes', 'file.json', 'ecartees.json']);
    assert.deepEqual(lire('idees.json').map((x) => [x.id, x.note, x.jury]), [['file-bonne', 8, 2], ['deja-notee', 8, 2]]);
    assert.deepEqual(ecartees().map((x) => [x.titre, x.etape]).sort(), [['Idée file-faible', 'jury'], ['Sans relance', 'jury'], ['Tricheuse', 'jury']]);
    assert.match(ecartees().find((x) => x.titre === 'Idée file-faible').motif, /Trop mou/);
  });

  test('noter : classement forcé, la moitié haute de chaque catégorie seulement', () => {
    ecrire('prop.json', [
      ...['Un', 'Deux', 'Trois', 'Quatre'].map((x) => proposition(`Solo ${x}`)),
      ...['Un', 'Deux', 'Trois'].map((x) => proposition(`Ado ${x}`, { ages: '13+' })),
    ]);
    const refs = [1, 2, 3, 4, 5, 6, 7].map((n) => `nouvelle-${n}`);
    const notes = refs.map((ref) => ({ ref, ...criteres(8) }));
    // Deux juges préfèrent « Solo Trois », le troisième oublie « Ado Trois » dans son classement.
    ecrire('juges/a.json', { notes, classement: [refs[2], refs[4], refs[0], refs[1], refs[5], refs[3], refs[6]] });
    ecrire('juges/b.json', { notes, classement: [refs[2], refs[0], refs[5], refs[4], refs[1], refs[6], refs[3]] });
    ecrire('juges/c.json', { notes, classement: [refs[0], refs[4], refs[2], refs[5], refs[1], refs[3]] });
    noter();
    assert.deepEqual(lire('retenues.json').map((x) => x.titre).sort(), ['Ado Deux', 'Ado Un', 'Solo Trois', 'Solo Un']);
    assert.deepEqual(lire('ecartees.json').map((x) => x.titre).sort(), ['Ado Trois', 'Solo Deux', 'Solo Quatre']);
  });

  test('noter : un juge en panne (fichier absent ou illisible) n\'arrête pas le concours ; sans juge, rien ne bouge', () => {
    ecrire('idees.json', [idee('ancienne', { note: 7.8 })]);
    ecrire('prop.json', [proposition('Bonne'), proposition('Oubliée')]);
    ecrire('juges/a.json', [{ ref: 'nouvelle-1', ...criteres(8) }, { ref: 'ancienne', ...criteres(8) }]);
    ecrire('juges/b.json', { notes: [{ ref: 'nouvelle-1', ...criteres(8) }, { ref: 'nouvelle-2', ...criteres(9) }, { ref: 'ancienne', ...criteres(7.9) }] });
    writeFileSync(path.join(BAC, 'juges/c.json'), '{ pas du JSON');
    noter();
    assert.deepEqual(lire('retenues.json').map((x) => x.titre), ['Bonne']);   // « Oubliée » : un seul avis sur deux juges
    assert.deepEqual(lire('ecartees.json'), []);
    rmSync(path.join(BAC, 'juges'), { recursive: true });
    noter();
    assert.deepEqual([lire('retenues.json'), lire('file.json'), lire('ecartees.json')], [[], [], []]);
    lancer(['appliquer-notes', 'file.json', 'ecartees.json']);
    assert.deepEqual(ids(lancer(['choisir', '1'])), ['ancienne']);   // l'ancienne note compte tant que l'idée n'est pas renotée
  });

  test('besoins : réserve par catégorie, catégories fermées à 0', () => {
    const lireBesoins = (...args) => Object.fromEntries(lancer(['besoins', ...args]).trim().split('\n').map((l) => l.split('=')).map(([k, v]) => [k, Number(v)]));
    ecrire('idees.json', [
      idee('a1', { note: 8, jury: 2, ages: '13+' }), idee('a2', { note: 8, jury: 2, ages: '13+' }), idee('a3', { note: 8, jury: 2, ages: '13+' }),
      idee('s1', { note: 8, jury: 2 }), idee('s2', { source: 'humain' }), idee('ancien-jury', { note: 8 }), idee('recalee', { note: 7, jury: 2 }),
      idee('m-tour', { note: 8, jury: 2, multijoueur: true }),
    ]);
    assert.deepEqual(lireBesoins('--multi', '1', '--ados', '1'), { total: 10, ados: 0, solo: 4, multi: 6, tendances: 0 });
    assert.deepEqual(lireBesoins('--ados', '0', '--tendances', '1'), { total: 4, ados: 0, solo: 4, multi: 0, tendances: 3 });
    ecrire('idees.json', []);   // tout à regarnir : lot limité à 5 par catégorie
    assert.deepEqual(lireBesoins('--multi', '1', '--ados', '1'), { total: 15, ados: 5, solo: 5, multi: 5, tendances: 0 });
  });

  test('ajouter : concours permanent, 5 idées au plus par catégorie, les moins bien notées sortent', () => {
    ecrire('idees.json', [...[8, 8.1, 8.2, 8.3, 7.6].map((note, k) => idee(`s${k}`, { note })), idee('ado', { note: 7.6, ages: '13+' }), idee('perso', { source: 'humain' })]);
    ecrire('prop.json', [proposition('Nouvelle star', { note: 9 })]);
    lancer(['ajouter', 'prop.json']);
    assert.deepEqual(lire('idees.json').map((x) => x.id), ['s0', 's1', 's2', 's3', 'ado', 'perso', 'nouvelle-star']);
    assert.deepEqual(ecartees().map((x) => x.titre), ['Idée s4']);
    ecrire('prop.json', [proposition('L\'idée S4', { note: 9 })]);
    assert.match(lancer(['ajouter', 'prop.json']), /déjà écartée/);
    assert.match(lancer(['ecartees']), /Idée s4 .*7\.6\/10/);
    lancer(['verifier']);
  });

  test('choisir --alterne : un 13+ et un tout public, multijoueur un jour sur deux, jamais deux 13+', () => {
    const file = () => ecrire('idees.json', [
      idee('ado-1', { note: 9, ages: '13+' }), idee('ado-2', { note: 9, ages: '13+' }),
      idee('solo', { note: 8 }), idee('fete', { note: 7.6, multijoueur: true, temps_reel: true }),
    ]);
    const args = ['choisir', '2', '--multi', '1', '--ados', '1', '--alterne'];
    const nuits = ['2026-11-18', '2026-11-19', '2026-11-30', '2026-12-01'].map((jour) => { file(); return ids(lancer(args, true, jour)).sort().join(' '); });
    assert.deepEqual(nuits, ['ado-1 solo', 'ado-1 fete', 'ado-1 solo', 'ado-1 fete']);
    ecrire('idees.json', [idee('ado-1', { note: 9, ages: '13+' }), idee('ado-2', { note: 9, ages: '13+' })]);
    assert.deepEqual(ids(lancer(args)), ['ado-1']);
    // Faute d'idée du bon type, l'autre complète ; sans 13+, deux jeux tout public.
    ecrire('idees.json', [idee('solo', { note: 8 }), idee('fete', { note: 7.6, multijoueur: true, temps_reel: true })]);
    assert.deepEqual(ids(lancer(args, true, '2026-11-19')).sort(), ['fete', 'solo']);
  });

  test('reconcilier : jeu raté retiré pour de bon, idée du propriétaire gardée, 3 essais ou note trop basse → mémoire', () => {
    ecrire('idees.json', [
      idee('ratee', { statut: 'en_cours', note: 8 }), idee('perso', { statut: 'en_cours', source: 'humain' }),
      idee('usee', { note: 8, essais: 3 }), idee('basse', { note: 6.2, avis: 'Déjà vu.' }), idee('bonne', { note: 8 }),
    ]);
    ecrire('ratees.json', [{ id: 'ratee', motif: 'Niveaux tous pareils, image vide.' }, { id: 'perso', motif: 'Trop dur.' }]);
    lancer(['reconcilier', '--ratees', 'ratees.json']);
    assert.deepEqual(lire('idees.json').map((x) => [x.id, x.statut, x.essais]), [['perso', 'en_attente', 1], ['bonne', 'en_attente', undefined]]);
    assert.deepEqual(ecartees().map((x) => [x.titre, x.etape, x.motif]), [
      ['Idée ratee', 'verification', 'Niveaux tous pareils, image vide.'], ['Idée usee', 'essais', '3 jeux fabriqués, tous refusés par les contrôles.'], ['Idée basse', 'jury', 'Déjà vu.'],
    ]);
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
    ecrire('idees.json', [idee('a'), idee('b', { note: 7.9, jury: 2 }), idee('h', { source: 'humain' })]);
    ecrire('file.json', [{ id: 'a', note: 8, avis: 'Bien.' }, { id: 'b', note: 9 }, { id: 'h', note: 9 }]);
    lancer(['appliquer-notes', 'file.json']);
    const f = Object.fromEntries(lire('idees.json').map((x) => [x.id, x]));
    assert.equal(f.a.note, 8);
    assert.equal(f.b.note, 7.9);
    assert.equal(f.h.note, undefined);
  });

  test('preparer-jury : nouvelles idées, idées de la file sans note ou notées par l\'ancien juge unique', () => {
    ecrire('idees.json', [idee('a'), idee('b', { note: 8, jury: 2 }), idee('ancienne', { note: 7.8 }), idee('h', { source: 'humain' })]);
    ecrire('prop.json', [{ titre: 'Nouvelle', description: DESCRIPTION }]);
    lancer(['preparer-jury', 'prop.json', '.jury/candidats.json']);
    assert.deepEqual(lire('.jury/candidats.json').candidats.map((c) => c.ref), ['nouvelle-1', 'a', 'ancienne']);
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

  // Suivi du quota Claude de la boucle (scripts/quota-claude.mjs) : même étape de validate.yml.
  test('prototype et outil d\'essai (tester-prototype.mjs)', () => {
    execFileSync(process.execPath, [fileURLToPath(new URL('./tester-prototype.mjs', import.meta.url))], { encoding: 'utf8' });
  });
  test('ateliers d\'image et de son (tester-moteurs.mjs)', () => {
    execFileSync(process.execPath, [fileURLToPath(new URL('./tester-moteurs.mjs', import.meta.url))], { encoding: 'utf8' });
  });
  test('résumé des joueurs et amélioration de la semaine (tester-joueurs.mjs)', () => {
    execFileSync(process.execPath, [fileURLToPath(new URL('./tester-joueurs.mjs', import.meta.url))], { encoding: 'utf8' });
  });
  test('quota Claude (tester-quota-claude.mjs)', () => {
    execFileSync(process.execPath, [fileURLToPath(new URL('./tester-quota-claude.mjs', import.meta.url))], { encoding: 'utf8' });
  });
} finally {
  rmSync(BAC, { recursive: true, force: true });
}

console.log(`${reussis} réussi(s), ${echecs} échec(s).`);
process.exit(echecs ? 1 : 0);
