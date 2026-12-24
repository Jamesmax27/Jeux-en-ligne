#!/usr/bin/env node
// ==========================================================================
// tester-joueurs.mjs — résumé des joueurs (joueurs.mjs) et amélioration d'un jeu publié (ameliorer-jeu.mjs)
//   node scripts/tester-joueurs.mjs                sans navigateur ni réseau (lancé par tester-idees.mjs)
//   node scripts/tester-joueurs.mjs --navigateur   en plus, une vraie sauvegarde relue par une version abîmée
// ==========================================================================

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEFAUTS, GAIN_PLAISIR, comparerSauvegardes, decider, exclus, ficheFinie, garnir, pertes } from './ameliorer-jeu.mjs';
import { resumer } from './joueurs.mjs';

let ok = 0, ko = 0;
const test = async (nom, f) => { try { await f(); ok++; console.log(`✓ ${nom}`); } catch (e) { ko++; console.error(`✗ ${nom}\n  ${e.message}`); } };
const fiche = (o = {}) => ({ title: 'Jeu', genre: 'arcade', univers: ['espace'], ages: '7+', description: 'Un jeu.', ...o });

await test('résumé : une famille au-dessus, une au-dessous, une moyenne ; aucun nombre de parties', () => {
  const jeux = new Map([['a', fiche({ title: 'Aimé' })], ['b', fiche({ title: 'Boudé' })], ['c', fiche({ title: 'Un vote' })]]);
  const egal = { attrait: 'egal', accroche: 'egal', relance: 'egal', fin: 'egal', duree: 'egal', avis: 'egal' };
  const texte = resumer({
    jeux, scores: { a: { up: 6, down: 0 }, b: { up: 1, down: 4 }, c: { up: 1, down: 0 }, inconnu: { up: 9, down: 0 } }, tendances: { jeux: [{ id: 'a' }] },
    resume: { du: '2026-10-24', au: '2026-12-22', familles: [
      { type: 'genre', id: 'course', jeux: 20, ...egal, relance: 'plus', accroche: 'moins' }, { type: 'genre', id: 'quiz', jeux: 9, ...egal }, { type: 'mode', id: 'temps-reel', jeux: 20, ...egal, attrait: 'plus' }] },
  });
  assert.match(texte, /Course[^\n]*✅ on relance aussitôt une partie ; ⚠️ on part souvent dans les 10 premières secondes/);
  assert.match(texte, /Comme la moyenne du site : Quiz/);
  assert.match(texte, /Multijoueur en temps réel\*\* : ✅ on les lance plus/);
  assert.match(texte, /mieux notés[\s\S]*Aimé[\s\S]*moins aimés[\s\S]*Boudé/);
  assert.ok(!texte.includes('Un vote'), 'un seul vote ne fait pas un exemple');
});

await test('résumé : sans réponse du site, le concours a lieu quand même', () => {
  const texte = resumer({ jeux: new Map(), scores: null, tendances: null, resume: null });
  assert.match(texte, /Pas de mesure disponible/);
  assert.match(texte, /Pas d'exemple disponible/);
});

await test('jeux laissés tranquilles : à plusieurs, à sources, à dérogation, pull request ouverte, repris récemment', () => {
  const jeux = new Map([['solo', fiche()], ['fete', fiche({ temps_reel: true })], ['tour', fiche({ multijoueur: true })], ['gros', fiche()], ['marmoria', fiche()], ['ouvert', fiche()],
    ['repris', fiche()], ['vieux', fiche()], ['terres-cubiques', fiche()]]);
  const r = exclus({ jeux, tests: { gros: {} }, ouverts: ['ouvert'], maintenant: Date.parse('2026-12-23'), registre: [{ jeu: 'repris', date: '2026-12-01', resultat: 'refuse' }, { jeu: 'vieux', date: '2026-01-01', resultat: 'publie' }] });
  assert.deepEqual([...r.keys()].sort(), ['fete', 'gros', 'marmoria', 'ouvert', 'repris', 'terres-cubiques', 'tour']);
});

await test('fiche finie : titre, âge, étoiles et adresse gardés, textes de la page mis à jour, version +1', () => {
  const avant = { id: 'x', title: 'Titre', ages: '7+', niveaux: 20, etoiles: 60, version: 4, slugs: { en: 'title' }, presentation: 'avant', i18n: { en: { title: 'Title', presentation: 'before' } } };
  const apres = { ...avant, title: 'Autre', ages: '9+', niveaux: 25, etoiles: 75, version: 9, multijoueur: true, slugs: { en: 'other' }, presentation: 'après', i18n: { en: { title: 'Other', presentation: 'after' } } };
  const f = ficheFinie(avant, apres, '2026-12-27');
  assert.deepEqual([f.title, f.ages, f.niveaux, f.etoiles, f.slugs.en, f.i18n.en.title], ['Titre', '7+', 20, 60, 'title', 'Title']);
  assert.deepEqual([f.version, f.maj, f.presentation, f.i18n.en.presentation, 'multijoueur' in f], [5, '2026-12-27', 'après', 'after', false]);
});

await test('sauvegarde garnie comme celle d\'un joueur du niveau 4', () => {
  const s = garnir({ v: 1, niveau: 4, options: { son: true, prog: { etoiles: [0, 0, 0, 0] } }, etoiles: {}, records: [null, null], noms: ['a'] }, 4);
  assert.deepEqual(s.options, { son: true, prog: { etoiles: [3, 2, 3, 0] } });
  assert.deepEqual([s.etoiles, s.records, s.noms], [{ 1: 2, 2: 3, 3: 2 }, [40, 41, 42], ['a']]);
});

await test('progression perdue : valeur baissée, effacée ou niveau changé ; un nombre peut monter', () => {
  const donnee = { v: 1, date: 1, niveau: 4, score: 100, options: { son: false }, etoiles: [3, 2], decor: 'mer' };
  assert.deepEqual(pertes(donnee, donnee, { ...donnee, date: 2, score: 120, nouveau: 1 }), []);
  const p = pertes(donnee, { ...donnee, decor: 'ciel' }, { v: 1, niveau: 5, score: 90, options: {}, etoiles: [3, 0], decor: 'autre' });
  assert.deepEqual(p.map((x) => x.split(' ')[0]).sort(), ['etoiles.1', 'niveau', 'options.son', 'score']);
});

await test('comparaison à l\'aveugle : publiée seulement si la nouvelle est préférée, plus amusante, aussi belle et entière', () => {
  const v = (p, b, casse = []) => ({ note_plaisir: p, note_beaute: b, casse });
  const ordre = { a: 'apres', b: 'avant' };
  assert.equal(decider({ a: v(7, 7), b: v(7 - GAIN_PLAISIR, 7), preferee: 'a' }, ordre).publier, true);
  assert.equal(decider({ b: v(7, 7), a: v(6, 7), preferee: 'b' }, ordre).publier, false, 'la version en ligne est préférée');
  assert.equal(decider({ a: v(7, 7), b: v(6, 7), preferee: 'egal' }, ordre).publier, false, 'hésitation');
  assert.equal(decider({ a: v(7, 7), b: v(6.8, 7), preferee: 'a' }, ordre).publier, false, 'trop peu de mieux');
  assert.equal(decider({ a: v(8, 6), b: v(6, 7), preferee: 'a' }, ordre).publier, false, 'moins belle');
  assert.equal(decider({ a: v(8, 7, ['le niveau 3 est bloqué']), b: v(6, 7), preferee: 'a' }, ordre).publier, false, 'cassée');
  assert.deepEqual([decider(null, ordre).panne, decider({ a: v(8, 7), preferee: 'a' }, ordre).panne], [true, true]);
});

await test('défauts : mêmes noms côté site et côté boucle', () => {
  const serveur = readFileSync(new URL('../functions/_stats.js', import.meta.url), 'utf8');
  for (const d of Object.keys(DEFAUTS)) assert.match(serveur, new RegExp(`\\b${d}:`), d);
});

if (process.argv.includes('--navigateur')) {
  await test('navigateur : version identique, étoiles renommées, progression non relue', async () => {
    const id = 'vallee-des-clans', page = readFileSync(new URL(`../games/${id}/index.html`, import.meta.url), 'utf8');
    const coupe = page.indexOf('</script>', page.indexOf('<script id="jel-sauvegarde">'));
    const abimer = (f) => page.slice(0, coupe) + f(page.slice(coupe));
    const [intact, renomme, oublie] = await Promise.all([page, abimer((t) => t.replace(/\betoiles\b(?=\s*:)/g, 'astres').replace(/\.etoiles\b/g, '.astres')),
      abimer((t) => t.replace('JEL_SAVE.load(JEU) || {}', '{}'))].map((h) => comparerSauvegardes(id, page, h, 20)));
    assert.deepEqual(intact.problemes, []);
    assert.ok(intact.champs.some((c) => c.startsWith('etoiles')), 'étoiles suivies');
    assert.match(renomme.problemes.join('\n'), /« etoiles » .* ne le lit plus/);
    assert.match(oublie.problemes.join('\n'), /etoiles\.0/);
  });
}

console.log(ko ? `${ko} échec(s) sur ${ok + ko}` : `Joueurs et amélioration : tout est bon (${ok} essais)`);
process.exitCode = ko ? 1 : 0;
