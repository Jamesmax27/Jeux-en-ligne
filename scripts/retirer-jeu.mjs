#!/usr/bin/env node
// ==========================================================================
// retirer-jeu.mjs — retirer un jeu du site, le rétablir, le remettre en avant
//
//   node scripts/retirer-jeu.mjs retirer <id> [--vers <id|genre:g>] [--raison "…"]
//   node scripts/retirer-jeu.mjs retablir <id>
//   node scripts/retirer-jeu.mjs remettre <id> [--le AAAA-MM-JJ]
//   node scripts/retirer-jeu.mjs liste
//   node scripts/retirer-jeu.mjs traiter <demandes.json> <resultats.json>
//
// retirer    écrit le jeu dans jeux-retires.json (scripts/retraits.mjs). Rien d'autre
//            ne change : games/<id>/ reste entier. Au build suivant, le jeu sort du
//            catalogue, des pages, du sitemap ; ses adresses mènent en 301 à « vers »
//            (sans --vers : le jeu publié le plus proche, comme les « jeux similaires »
//            de sa page ; à défaut, son genre). Étoiles, expérience et badges restent.
// retablir   enlève le jeu de jeux-retires.json : le site redevient ce qu'il était.
// remettre   pose "remis" dans game.json : à partir de ce jour, le jeu repasse dans les
//            Nouveautés comme s'il venait d'arriver ("added" ne change jamais). Trois jeux
//            par jour au plus : sans --le, la première date libre à partir d'aujourd'hui.
// traiter    demandes du workflow retirer-jeu.yml : liste [{ issue, id, action, raison }]
//            lue dans un fichier (jamais dans une commande) ; écrit
//            [{ issue, id, titre, action, statut, message }], statut « fait », « deja »
//            (rien à faire) ou « refus ».
//
// Ensuite : node scripts/build-catalog.mjs, ou le build de Cloudflare après la fusion.
// Le dépôt est public : "raison" l'est aussi.
// Code de sortie : 0 = fait, 1 = refusé (rien n'est écrit), 2 = commande mal écrite.
// Aucune dépendance : Node.js 18 ou plus suffit.
// ==========================================================================

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDS_GENRES, IDS_UNIVERS, ID_AUTRE } from '../public/taxonomie.js';
import { aujourdhui, ajouterJours } from './inspirations.mjs';
import { jeuxSimilaires } from './pages-seo.mjs';
import { DATE_VALIDE, ID_VALIDE, cibleFinale, ecrireRetires, genreCible, lireRetires } from './retraits.mjs';

export const REMIS_PAR_JOUR = 3;
const RAISON_MAX = 300;
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cheminFiche = (id) => path.join(RACINE, 'games', id, 'game.json');

/** Refus attendu (demande impossible) : message pour l'auteur, rien n'est écrit. */
class Refus extends Error {
  constructor(message, statut = 'refus') { super(message); this.statut = statut; }
}

const dateReelle = (d) => DATE_VALIDE.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const uneLigne = (t, max) => String(t ?? '').replace(/[\s\p{Cc}]+/gu, ' ').trim().slice(0, max);

// Fiches de games/, avec les champs que lit le calcul des jeux similaires.
function lireJeux() {
  const jeux = new Map();
  for (const e of readdirSync(path.join(RACINE, 'games'), { withFileTypes: true })) {
    if (!e.isDirectory() || /^[._]/.test(e.name) || !existsSync(cheminFiche(e.name))) continue;
    let f;
    try { f = JSON.parse(readFileSync(cheminFiche(e.name), 'utf8').replace(/^﻿/, '')); } catch { continue; } // le build l'ignore aussi
    const liste = (v, permis) => (Array.isArray(v) ? v : []).filter((x) => permis.includes(x));
    jeux.set(e.name, {
      id: e.name, titre: String(f.title || e.name), genre: IDS_GENRES.includes(f.genre) ? f.genre : '',
      genres_secondaires: liste(f.genres_secondaires, IDS_GENRES), univers: liste(f.univers, IDS_UNIVERS),
      ages: String(f.ages || ''), added: String(f.added || ''), remis: typeof f.remis === 'string' ? f.remis : '',
    });
  }
  return jeux;
}

function trouver(jeux, id) {
  if (!ID_VALIDE.test(String(id ?? ''))) throw new Refus(`« ${uneLigne(id, 80)} » n'est pas l'identifiant d'un jeu`);
  const jeu = jeux.get(id);
  if (!jeu) throw new Refus(`jeu inconnu : games/${id}/ n'existe pas`);
  return jeu;
}

const nomCible = (vers, jeux) => (genreCible(vers) ? `la page du genre « ${genreCible(vers)} »` : `« ${jeux.get(vers)?.titre || vers} » (${vers})`);

/** Retire un jeu. Renvoie { titre, message }. */
export function retirer(id, { vers = null, raison = '' } = {}) {
  const jeux = lireJeux();
  const retires = lireRetires(RACINE);
  const jeu = trouver(jeux, id);
  if (Object.hasOwn(retires, id)) throw new Refus(`« ${jeu.titre} » est déjà retiré (depuis le ${retires[id].le})`, 'deja');
  const publies = [...jeux.values()].filter((j) => j.id !== id && !Object.hasOwn(retires, j.id));

  let cible = vers;
  if (cible === null) {
    cible = jeuxSimilaires(jeu, publies, 1)[0]?.id || (jeu.genre && jeu.genre !== ID_AUTRE ? `genre:${jeu.genre}` : null);
    if (!cible) throw new Refus(`aucun jeu proche de « ${jeu.titre} » : choisir la cible avec --vers`);
  } else if (String(cible).startsWith('genre:')) {
    const genre = genreCible(cible);
    if (!genre || !publies.some((j) => j.genre === genre || j.genres_secondaires.includes(genre))) throw new Refus(`cible inconnue : aucun jeu publié dans « ${uneLigne(cible, 60)} »`);
  } else {
    if (cible === id) throw new Refus('la cible est le jeu lui-même');
    if (!jeux.has(cible)) throw new Refus(`cible inconnue : « ${uneLigne(cible, 80)} »`);
    if (Object.hasOwn(retires, cible)) throw new Refus(`la cible « ${jeux.get(cible).titre} » est elle-même retirée`);
  }
  ecrireRetires(RACINE, { ...retires, [id]: { le: aujourdhui(), vers: cible, raison: uneLigne(raison, RAISON_MAX) } });
  return { titre: jeu.titre, message: `« ${jeu.titre} » est retiré : ses adresses mènent à ${nomCible(cible, jeux)}` };
}

/** Rétablit un jeu retiré. */
export function retablir(id) {
  const jeux = lireJeux();
  const retires = lireRetires(RACINE);
  const jeu = trouver(jeux, id);
  if (!Object.hasOwn(retires, id)) throw new Refus(`« ${jeu.titre} » n'est pas retiré`, 'deja');
  const { [id]: _, ...restent } = retires;
  ecrireRetires(RACINE, restent);
  return { titre: jeu.titre, message: `« ${jeu.titre} » est rétabli, à ses adresses d'avant` };
}

// "remis" dans le texte de la fiche, juste après "added", sans toucher au reste.
function poserRemis(texte, date) {
  const attendu = JSON.stringify({ ...JSON.parse(texte.replace(/^﻿/, '')), remis: date }, null, 2);
  const essai = /^[ \t]*"remis"\s*:/m.test(texte)
    ? texte.replace(/^([ \t]*"remis"\s*:\s*)"[^"]*"/m, `$1"${date}"`)
    : texte.replace(/^([ \t]*)"added"\s*:\s*"[^"]*"/m, (ligne, marge) => `${ligne},${texte.includes('\r\n') ? '\r\n' : '\n'}${marge}"remis": "${date}"`);
  const pareil = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
  try { if (pareil(JSON.parse(essai.replace(/^﻿/, '')), JSON.parse(attendu))) return essai; } catch { /* mise en forme inattendue */ }
  return `${attendu}\n`;
}

/** Remet un jeu dans les Nouveautés, à la date « le » ou à la première date libre. */
export function remettre(id, { le = null } = {}) {
  const jeux = lireJeux();
  const jeu = trouver(jeux, id);
  if (Object.hasOwn(lireRetires(RACINE), id)) throw new Refus(`« ${jeu.titre} » est retiré : le rétablir d'abord`);
  const places = (jour) => REMIS_PAR_JOUR - [...jeux.values()].filter((j) => j.id !== id && j.remis === jour).length;
  let date = le;
  if (date === null) {
    date = aujourdhui();
    while (date <= jeu.added || places(date) <= 0) date = ajouterJours(date, 1);
  } else {
    if (!dateReelle(date)) throw new Refus(`date illisible (« ${uneLigne(date, 20)} ») : AAAA-MM-JJ attendu`);
    if (date <= jeu.added) throw new Refus(`« ${jeu.titre} » a été ajouté le ${jeu.added} : une date plus tardive est attendue`);
    if (places(date) <= 0) throw new Refus(`déjà ${REMIS_PAR_JOUR} jeux repris le ${date} : choisir un autre jour`);
  }
  writeFileSync(cheminFiche(id), poserRemis(readFileSync(cheminFiche(id), 'utf8'), date), 'utf8');
  return { titre: jeu.titre, message: `« ${jeu.titre} » repasse dans les Nouveautés le ${date}` };
}

function liste() {
  const jeux = lireJeux();
  const retires = lireRetires(RACINE);
  const ids = Object.keys(retires);
  console.log(`Jeux retirés : ${ids.length}`);
  for (const id of ids) {
    const r = retires[id];
    const fin = cibleFinale(id, retires, (x) => jeux.has(x) && !Object.hasOwn(retires, x), jeux.get(id)?.genre);
    const suite = fin === r.vers ? '' : ` (${r.vers} n'est plus publié)`;
    console.log(`- ${id}, « ${jeux.get(id)?.titre || '?'} », le ${r.le}, vers ${fin ? nomCible(fin, jeux) : 'aucune page'}${suite}${r.raison ? ` : ${r.raison}` : ''}`);
  }
  const remis = [...jeux.values()].filter((j) => j.remis >= ajouterJours(aujourdhui(), -7)).sort((a, b) => a.remis.localeCompare(b.remis) || a.id.localeCompare(b.id));
  console.log(`Jeux repris remis dans les Nouveautés (depuis 7 jours et à venir) : ${remis.length}`);
  for (const j of remis) console.log(`- ${j.remis} : ${j.id}, « ${j.titre} »`);
}

function traiter(fichier, sortie) {
  const demandes = JSON.parse(readFileSync(fichier, 'utf8'));
  const actions = { retirer: (d) => retirer(d.id, { raison: d.raison }), retablir: (d) => retablir(d.id) };
  const resultats = demandes.map((d) => {
    const base = { issue: d.issue, id: uneLigne(d.id, 80), action: uneLigne(d.action, 20) };
    try {
      if (!Object.hasOwn(actions, base.action)) throw new Refus(`action inconnue (« ${base.action} ») : « retirer » ou « retablir » attendu`);
      const { titre, message } = actions[base.action](d);
      return { ...base, titre, statut: 'fait', message };
    } catch (e) {
      if (!(e instanceof Refus)) throw e;
      return { ...base, titre: base.id, statut: e.statut, message: e.message };
    }
  });
  writeFileSync(sortie, `${JSON.stringify(resultats, null, 2)}\n`, 'utf8');
  for (const r of resultats) console.log(`#${r.issue} ${r.statut} : ${r.message}`);
}

// Options « --nom valeur » permises pour chaque commande ; une option inconnue ou sans valeur est refusée.
function options(args, permises) {
  const o = {};
  for (let i = 0; i < args.length; i += 2) {
    const nom = args[i].replace(/^--/, '');
    if (!args[i].startsWith('--') || !permises.includes(nom) || args[i + 1] === undefined) return null;
    o[nom] = args[i + 1];
  }
  return o;
}

function principal([commande, ...args]) {
  const permises = { retirer: ['vers', 'raison'], retablir: [], remettre: ['le'] };
  const mode = 'Usage : node scripts/retirer-jeu.mjs retirer <id> [--vers <id|genre:g>] [--raison "…"] | retablir <id> | remettre <id> [--le AAAA-MM-JJ] | liste';
  if (commande === 'liste' && !args.length) return liste();
  if (commande === 'traiter' && args.length === 2) return traiter(...args);
  const o = Object.hasOwn(permises, commande ?? '') && args.length ? options(args.slice(1), permises[commande]) : null;
  if (!o) { console.error(mode); process.exitCode = 2; return undefined; }
  try {
    console.log(`${{ retirer, retablir, remettre }[commande](args[0], o).message}.`);
  } catch (e) {
    console.error(e instanceof Refus ? `Refusé : ${e.message}.` : `Erreur : ${e.message}`);
    process.exitCode = 1;
  }
  return undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal(process.argv.slice(2));
