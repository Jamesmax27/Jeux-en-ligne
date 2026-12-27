#!/usr/bin/env node
// ==========================================================================
// retirer-jeu.mjs — retirer un jeu du site, le rétablir, le remettre en avant
//
//   node scripts/retirer-jeu.mjs retirer <id> [--vers <id|genre:g>] [--raison "…"]
//   node scripts/retirer-jeu.mjs retablir <id>
//   node scripts/retirer-jeu.mjs remettre <id> [--quand premier|maintenant]
//   node scripts/retirer-jeu.mjs rythme <n>
//   node scripts/retirer-jeu.mjs planifier
//   node scripts/retirer-jeu.mjs liste
//   node scripts/retirer-jeu.mjs traiter <demandes.json> <resultats.json>
//
// retirer    écrit le jeu dans jeux-retires.json (scripts/retraits.mjs). Rien d'autre
//            ne change : games/<id>/ reste entier. Au build suivant, le jeu sort du
//            catalogue, des pages, du sitemap ; ses adresses mènent en 301 à « vers »
//            (sans --vers : le jeu publié le plus proche, comme les « jeux similaires »
//            de sa page ; à défaut, son genre). Étoiles, expérience et badges restent.
// retablir   enlève le jeu de jeux-retires.json : le site redevient ce qu'il était.
// remettre   met le jeu dans la file de sorties.json (scripts/sorties.mjs) : à la date
//            calculée, il repasse dans les Nouveautés comme s'il venait d'arriver ("added" ne
//            change jamais). « premier » : avant les autres ; « maintenant » : aujourd'hui.
// rythme     jeux repris par jour dans les Nouveautés (0 : pause) ; les dates à venir suivent.
// planifier  recalcule les dates à venir (après un changement de notes dans _reprises.js).
// traiter    demandes du workflow retirer-jeu.yml : liste [{ issue, id, action, raison }]
//            lue dans un fichier (jamais dans une commande) ; écrit
//            [{ issue, id, titre, action, statut, message }], statut « fait », « deja »
//            (rien à faire) ou « refus ». Actions : retirer, retablir, premier, maintenant,
//            et rythme (le nombre est alors dans « id »).
//
// Ensuite : node scripts/build-catalog.mjs, ou le build de Cloudflare après la fusion.
// Le dépôt est public : "raison" l'est aussi.
// Code de sortie : 0 = fait, 1 = refusé (rien n'est écrit), 2 = commande mal écrite.
// Aucune dépendance : Node.js 18 ou plus suffit.
// ==========================================================================

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { REPRISES } from '../functions/_reprises.js';
import { IDS_GENRES, IDS_UNIVERS, ID_AUTRE } from '../public/taxonomie.js';
import { aujourdhui } from './inspirations.mjs';
import { jeuxSimilaires } from './pages-seo.mjs';
import { ID_VALIDE, cibleFinale, ecrireRetires, genreCible, lireRetires } from './retraits.mjs';
import { PAR_JOUR_MAX, ecrireSorties, enAttente, lendemain, lireSorties, planifier, rythmeValide } from './sorties.mjs';

const REPOS_JOURS = 30;        // un jeu sorti depuis moins longtemps ne repasse pas
const RAISON_MAX = 300;
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cheminFiche = (id) => path.join(RACINE, 'games', id, 'game.json');

/** Refus attendu (demande impossible) : message pour l'auteur, rien n'est écrit. */
class Refus extends Error {
  constructor(message, statut = 'refus') { super(message); this.statut = statut; }
}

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
      ages: String(f.ages || ''), added: String(f.added || ''),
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
  const sorties = lireSorties(RACINE);
  if (enAttente(sorties, aujourdhui()).includes(id)) replanifier(sorties, jeux);   // il quitte la file des sorties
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

// --- Sorties : passage d'un jeu repris dans les Nouveautés (scripts/sorties.mjs) ---

const note = (id) => {
  const r = Object.hasOwn(REPRISES, id) ? REPRISES[id].apres ?? REPRISES[id].avant : null;
  return r ? r[0] + r[1] : null;
};

/** Recalcule les dates à venir et les écrit ; renvoie la nouvelle file. */
function replanifier(sorties, jeux = lireJeux()) {
  const retires = lireRetires(RACINE);
  const s = planifier(sorties, { jeux: new Map([...jeux].filter(([id]) => !Object.hasOwn(retires, id))), note, jour: aujourdhui() });
  ecrireSorties(RACINE, s);
  return s;
}

/** Met un jeu dans la file des Nouveautés ; quand : null (à son tour), « premier » ou « maintenant ». */
export function remettre(id, { quand = null } = {}) {
  const jeux = lireJeux();
  const jeu = trouver(jeux, id);
  const jour = aujourdhui();
  if (![null, 'premier', 'maintenant'].includes(quand)) throw new Refus(`« ${uneLigne(quand, 20)} » : « premier » ou « maintenant » attendu`);
  if (Object.hasOwn(lireRetires(RACINE), id)) throw new Refus(`« ${jeu.titre} » est retiré : le rétablir d'abord`);
  const s = lireSorties(RACINE);
  const date = s.dates[id];
  if (date && date <= jour && lendemain(date, REPOS_JOURS) > jour) throw new Refus(`« ${jeu.titre} » est déjà passé dans les Nouveautés le ${date}`, 'deja');
  if (jeu.added >= jour) throw new Refus(`« ${jeu.titre} » vient d'être ajouté : il est déjà dans les Nouveautés`, 'deja');
  if (quand === null && enAttente(s, jour).includes(id)) throw new Refus(`« ${jeu.titre} » est déjà dans la file${date ? ` (sortie le ${date})` : ''}`, 'deja');
  const autres = s.premiers.filter((x) => x !== id);
  const nouvelle = replanifier({
    par_jour: s.par_jour,
    premiers: quand === 'premier' ? [id, ...autres] : autres,
    dates: { ...s.dates, [id]: quand === 'maintenant' ? jour : null },
  }, jeux).dates[id];
  return { titre: jeu.titre, message: nouvelle ? `« ${jeu.titre} » repasse dans les Nouveautés le ${nouvelle}` : `« ${jeu.titre} » attend dans la file : les sorties sont en pause` };
}

/** Jeux repris par jour dans les Nouveautés (0 : pause). */
export function rythme(nombre) {
  const n = /^\d$/.test(String(nombre ?? '')) ? Number(nombre) : NaN;
  if (!rythmeValide(n)) throw new Refus(`nombre par jour illisible (« ${uneLigne(nombre, 20)} ») : de 0 à ${PAR_JOUR_MAX} attendu`);
  const s = lireSorties(RACINE);
  const titre = 'Rythme des Nouveautés';
  if (s.par_jour === n) throw new Refus(n ? `le rythme est déjà de ${n} par jour` : 'les sorties sont déjà en pause', 'deja');
  const dates = Object.values(replanifier({ ...s, par_jour: n }).dates).filter(Boolean).sort();
  if (!n) return { titre, message: 'les sorties de jeux repris sont en pause' };
  return { titre, message: `${n} ${n > 1 ? 'jeux repris' : 'jeu repris'} par jour dans les Nouveautés${dates.at(-1) > aujourdhui() ? `, dernière sortie prévue le ${dates.at(-1)}` : ''}` };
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
  const s = lireSorties(RACINE);
  const file = enAttente(s, aujourdhui());
  console.log(`Jeux repris à venir dans les Nouveautés : ${file.length} (${s.par_jour ? `${s.par_jour} par jour` : 'pause'})`);
  for (const id of file) console.log(`- ${s.dates[id] ?? 'sans date'} : ${id}, « ${jeux.get(id)?.titre || '?'} »${s.premiers.includes(id) ? ' (en premier)' : ''}`);
}

function traiter(fichier, sortie) {
  const demandes = JSON.parse(readFileSync(fichier, 'utf8'));
  const actions = {
    retirer: (d) => retirer(d.id, { raison: d.raison }), retablir: (d) => retablir(d.id),
    premier: (d) => remettre(d.id, { quand: 'premier' }), maintenant: (d) => remettre(d.id, { quand: 'maintenant' }),
    rythme: (d) => rythme(d.id),
  };
  const resultats = demandes.map((d) => {
    const base = { issue: d.issue, id: uneLigne(d.id, 80), action: uneLigne(d.action, 20) };
    try {
      if (!Object.hasOwn(actions, base.action)) throw new Refus(`action inconnue (« ${base.action} ») : ${Object.keys(actions).map((a) => `« ${a} »`).join(', ')} attendu`);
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
  const permises = { retirer: ['vers', 'raison'], retablir: [], remettre: ['quand'], rythme: [] };
  const mode = 'Usage : node scripts/retirer-jeu.mjs retirer <id> [--vers <id|genre:g>] [--raison "…"] | retablir <id> | remettre <id> [--quand premier|maintenant] | rythme <n> | planifier | liste';
  if (commande === 'liste' && !args.length) return liste();
  if (commande === 'planifier' && !args.length) { replanifier(lireSorties(RACINE)); return liste(); }
  if (commande === 'traiter' && args.length === 2) return traiter(...args);
  const o = Object.hasOwn(permises, commande ?? '') && args.length ? options(args.slice(1), permises[commande]) : null;
  if (!o) { console.error(mode); process.exitCode = 2; return undefined; }
  try {
    console.log(`${{ retirer, retablir, remettre, rythme }[commande](args[0], o).message}.`);
  } catch (e) {
    console.error(e instanceof Refus ? `Refusé : ${e.message}.` : `Erreur : ${e.message}`);
    process.exitCode = 1;
  }
  return undefined;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal(process.argv.slice(2));
