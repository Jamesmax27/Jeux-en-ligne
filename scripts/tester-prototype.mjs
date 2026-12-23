#!/usr/bin/env node
// ==========================================================================
// tester-prototype.mjs — essais, sans navigateur ni réseau, du prototype des
// jeux de la boucle de nuit : décisions du testeur (scripts/prototype.mjs) et
// gestes, niveaux et bilan de l'outil d'essai (scripts/essai-jeu.mjs).
//   node scripts/tester-prototype.mjs
// Lancé par scripts/tester-idees.mjs (donc par validate.yml).
// ==========================================================================

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decider, fiche, lireAvis, retenir } from './prototype.mjs';
import { juger, lireNiveaux, programmer } from './essai-jeu.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let reussis = 0, rates = 0;
const essai = (nom, f) => { try { f(); reussis++; console.log(`  ✓ ${nom}`); } catch (e) { rates++; console.log(`  ✗ ${nom}\n    ${e.message}`); } };
const avis = (plaisir, beaute, plus = {}) => lireAvis({ note_plaisir: plaisir, note_beaute: beaute, garder: [], corrections: ['x'], raison: 'le geste lasse', ...plus });

console.log('Prototype et outil d\'essai :');
essai('premier essai : gardé à 7 et 6,5, repris dessous', () => {
  assert.equal(decider(avis(7, 6.5)).suite, 'garder');
  assert.equal(decider(avis(6.9, 9)).suite, 'reprendre');
  assert.equal(decider(avis(9, 6.4)).suite, 'reprendre');
  assert.equal(decider(avis(2, 2)).suite, 'reprendre');
});
essai('un niveau jamais gagné demande une reprise, même si le jeu plaît', () => {
  assert.equal(decider(avis(8, 8), { niveauxRates: [3] }).suite, 'reprendre');
  assert.equal(decider(null, { niveauxRates: [3] }).suite, 'reprendre');
});
essai('après la reprise : gardé à 6,5 et 6, abandonné dessous avec la raison du testeur', () => {
  assert.equal(decider(avis(6.5, 6), { reprise: true }).suite, 'garder');
  const d = decider(avis(6, 8), { reprise: true });
  assert.equal(d.suite, 'abandonner');
  assert.match(d.motif, /plaisir 6\/10, beauté 8\/10\. le geste lasse/);
  assert.equal(decider(avis(8, 8), { reprise: true, niveauxRates: [3] }).suite, 'garder');
});
essai('testeur en panne : le jeu continue, le relecteur final tranchera', () => {
  assert.equal(decider(null).suite, 'garder');
  assert.equal(decider(null, { reprise: true }).suite, 'garder');
});
essai('avis illisible ou note hors échelle : pas d\'avis', () => {
  for (const x of [null, {}, { note_plaisir: '8', note_beaute: 7 }, { note_plaisir: 11, note_beaute: 7 }, { note_plaisir: 7 }]) assert.equal(lireAvis(x), null);
  assert.equal(avis(7, 7, { raison: 'a\nb'.repeat(200) }).raison.length, 200);
});
essai('corrections données en objets, ou en une seule phrase : rien n\'est perdu', () => {
  assert.deepEqual(avis(7, 7, { corrections: [{ ou: 'niveau 2', quoi: 'saut trop court' }, ' ', null, 'texte coupé'] }).corrections, ['niveau 2 : saut trop court', 'texte coupé']);
  assert.deepEqual(avis(7, 7, { corrections: 'texte coupé' }).corrections, ['texte coupé']);
});
essai('seules les idées au prototype gardé sont terminées', () => {
  const jeux = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const r = [{ idee: 'a', jeu: 'jeu-a', decision: 'garder' }, { idee: 'b', jeu: 'jeu-b', decision: 'abandonner' }, { idee: 'c', jeu: '', decision: 'garder' }];
  assert.deepEqual(retenir(jeux, r).map((j) => j.id), ['a']);
});
essai('fiche de l\'idée : une ligne par champ rempli, retours à la ligne retirés', () => {
  const t = fiche({ id: 'x', titre: 'Titre', description: 'un\n- faux champ', genre: 'arcade', univers: [], temps_reel: true, multijoueur: true, places: 6 });
  assert.match(t, /Description :\*\* un - faux champ\n/);
  assert.match(t, /Univers :\*\* à choisir/);
  assert.match(t, /TEMPS RÉEL, 6 joueurs/);
  assert.ok(!t.includes('Accroche'));
});
essai('commandes : avis, résultat et choix, comme dans le workflow', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'prototype-'));
  try {
    const lancer = (args, env = {}) => execFileSync(process.execPath, [path.join(RACINE, 'scripts/prototype.mjs'), ...args], { cwd: d, encoding: 'utf8', env: { ...process.env, GITHUB_OUTPUT: path.join(d, 'sortie'), GITHUB_STEP_SUMMARY: path.join(d, 'resume'), ...env } });
    const ecrire = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); };
    const idee = { id: 'idee-a', titre: 'Idée A' };
    ecrire('games/jeu-a/index.html', '<p>'); ecrire('i18n-jeu/jeu-a/fr.json', '{}'); ecrire('conception.md', 'cahier');
    ecrire('captures/jeu-a/essais/niveaux.json', '[{"niveau":1,"ok":true}]');
    ecrire('essai.json', '{"note_plaisir":5,"note_beaute":7,"raison":"mou"}'); ecrire('essai.md', 'avis');
    lancer(['avis', 'jeu-a']);
    assert.match(fs.readFileSync(path.join(d, 'sortie'), 'utf8'), /suite=reprendre/);
    assert.ok(!fs.existsSync(path.join(d, 'essai.json')) && fs.existsSync(path.join(d, 'captures/notes/essai.md')));
    lancer(['resultat', 'jeu-a', 'archive'], { IDEE: JSON.stringify(idee) });
    assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'archive/resultat.json'))).decision, 'reprendre');
    lancer(['retenir', 'archive'], { JEUX: JSON.stringify([idee]) });   // reprise jamais jugée : le jeu n'est pas terminé
    assert.match(fs.readFileSync(path.join(d, 'sortie'), 'utf8'), /jeux=\[\]\n$/);
    lancer(['retenir', 'archive', '--reprendre'], { JEUX: JSON.stringify([idee, { id: 'idee-b' }]) });
    assert.match(fs.readFileSync(path.join(d, 'sortie'), 'utf8'), /jeux=\[\{"id":"idee-a","titre":"Idée A"\}\]\n$/);
    ecrire('essai.json', '{"note_plaisir":7,"note_beaute":7,"raison":"mou"}');
    lancer(['avis', 'jeu-a', '--reprise']);
    fs.rmSync(path.join(d, 'archive'), { recursive: true });
    lancer(['resultat', 'jeu-a', 'archives/prototype-idee-a'], { IDEE: JSON.stringify(idee) });
    const r = JSON.parse(fs.readFileSync(path.join(d, 'archives/prototype-idee-a/resultat.json')));
    assert.deepEqual([r.decision, r.jeu, r.plaisir, r.reprise], ['garder', 'jeu-a', 7, true]);
    for (const f of ['games/jeu-a/index.html', 'i18n-jeu/jeu-a/fr.json', 'conception.md', 'captures/notes/essai.md']) assert.ok(fs.existsSync(path.join(d, 'archives/prototype-idee-a', f)), f);
    lancer(['resultat', '-', 'archives/prototype-idee-b', '--rate'], { IDEE: '{"id":"idee-b","titre":"B"}' });
    lancer(['retenir', 'archives'], { JEUX: JSON.stringify([idee, { id: 'idee-b' }]) });
    assert.match(fs.readFileSync(path.join(d, 'sortie'), 'utf8'), /jeux=\[\{"id":"idee-a","titre":"Idée A"\}\]\n$/);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
essai('gestes : datés, bornés, et trop rapides signalés', () => {
  const { evenements, remarques } = programmer([{ t: 1, toucher: [0.5, 0.5] }, { t: 0.5, touche: 'Space' }, { t: 2, clic: 'Jouer' }]);
  assert.deepEqual(evenements.map((e) => e.a), ['touche-bas', 'touche-haut', 'bas', 'haut', 'clic']);
  assert.equal(remarques.length, 0);
  assert.match(programmer([{ t: 1, tapoter: [0.5, 0.5], tous: 0.05, fois: 10 }]).remarques[0], /9 geste\(s\)/);
  const g = programmer([{ t: 0, glisser: [[0, 0], [1, 0], [1, 1]], duree: 1 }]).evenements;
  assert.deepEqual([g[0].a, g.at(-1).a, g.at(-2).x, g.at(-2).y], ['bas', 'haut', 1, 1]);
  for (const faux of [{}, [{ toucher: [0.5, 0.5] }], [{ t: 1, toucher: [2, 0] }], [{ t: 1, glisser: [[0, 0]] }], [{ t: 1 }]]) assert.throws(() => programmer(faux));
});
essai('niveaux demandés', () => {
  assert.deepEqual(lireNiveaux('', 3), [1, 2, 3]);
  assert.deepEqual(lireNiveaux('1-3,7,30', 20), [1, 2, 3, 7]);
  assert.throws(() => lireNiveaux('a', 20));
});
essai('bilan d\'un niveau : gagné une fois au moins, bon numéro, étoiles', () => {
  const g = (niveau, etoiles = 3, duree = 40) => ({ etat: 'gagné', niveau, etoiles, duree }), p = { etat: 'perdu', niveau: 9, duree: 10 };
  assert.equal(juger(9, [p, g(9), p]).ok, true);
  assert.equal(juger(9, [p, p, p]).ok, false);
  assert.match(juger(2, [g(2), { ...p, niveau: 2 }, g(2)]).remarque, /trois premiers niveaux/);
  assert.match(juger(9, [g(1)]).remarque, /niveau 1 au lieu du 9/);
  assert.match(juger(9, [g(9, 2), g(9, 1)]).remarque, /2 étoile\(s\) au mieux/);
  assert.equal(juger(9, [g(9), { etat: 'erreur', detail: 'x', duree: 1 }]).ok, false);
  assert.match(juger(9, []).remarque, /pas encore joué/);
});
console.log(rates ? `${rates} essai(s) raté(s), ${reussis} réussi(s).` : `Prototype : ${reussis} essais réussis.`);
process.exitCode = rates ? 1 : 0;
