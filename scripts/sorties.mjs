// ==========================================================================
// sorties.mjs — jeux repris : quel jour chacun repasse dans les Nouveautés
//
// sorties.json, à la racine du dépôt, écrit par scripts/retirer-jeu.mjs :
//   {
//     "par_jour": 1,                 jeux repris par jour (0 : pause)
//     "premiers": ["<id>", …],       à sortir avant les autres, dans cet ordre
//     "dates": { "<id>": "AAAA-MM-JJ" | null }    null : en attente d'une date (pause)
//   }
// Une date arrivée ne bouge plus. Les dates à venir sont recalculées d'un coup
// (planifier) dès que la file, le rythme ou une priorité change : les sorties restent
// régulières, un jeu à la fois, sans tâche quotidienne. Le jeu, lui, est en ligne tout le
// temps : seul son passage dans les Nouveautés attend. Le build recopie la date dans
// catalog.json (« remis » ; dateNouveaute de public/taxonomie.js : sans effet avant le jour dit).
//
// Ordre : les « premiers », puis les mieux notés (functions/_reprises.js), en changeant si
// possible d'âge et de genre d'un jour à l'autre.
// Aucune dépendance : Node.js 18 ou plus suffit.
// ==========================================================================

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { trancheDeAge } from '../public/taxonomie.js';
import { DATE_VALIDE, ID_VALIDE } from './retraits.mjs';

export const FICHIER_SORTIES = 'sorties.json';
export const PAR_JOUR_MAX = 3;
const VIDE = { par_jour: 1, premiers: [], dates: {} };
const NOTE_INCONNUE = 14;      // plaisir + beauté d'un jeu sans note : au milieu des autres

export const rythmeValide = (n) => Number.isInteger(n) && n >= 0 && n <= PAR_JOUR_MAX;
export const lendemain = (jour, n = 1) => new Date(Date.parse(jour) + n * 86400000).toISOString().slice(0, 10);
const dateReelle = (d) => DATE_VALIDE.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;

/** Problèmes de sorties.json (liste de phrases, vide si tout est bon). */
export function problemesSorties(s) {
  const objet = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!objet(s) || !objet(s.dates) || !Array.isArray(s.premiers)) return ['{ "par_jour", "premiers": […], "dates": { … } } est attendu'];
  const p = [];
  if (!rythmeValide(s.par_jour)) p.push(`"par_jour" doit être un nombre entier de 0 à ${PAR_JOUR_MAX}`);
  for (const id of [...s.premiers, ...Object.keys(s.dates)]) if (!ID_VALIDE.test(id)) p.push(`« ${id} » : identifiant de jeu mal écrit`);
  for (const [id, d] of Object.entries(s.dates)) if (d !== null && !dateReelle(d)) p.push(`${id} : une date AAAA-MM-JJ, ou null, est attendue`);
  return p;
}

/** Contenu de sorties.json (aucune sortie s'il manque). Un fichier illisible arrête tout. */
export function lireSorties(racine) {
  const fichier = path.join(racine, FICHIER_SORTIES);
  if (!existsSync(fichier)) return structuredClone(VIDE);
  let s;
  try { s = JSON.parse(readFileSync(fichier, 'utf8').replace(/^﻿/, '')); }
  catch (e) { throw new Error(`${FICHIER_SORTIES} illisible : ${e.message}`); }
  const problemes = problemesSorties(s);
  if (problemes.length) throw new Error(`${FICHIER_SORTIES} : ${problemes.join(' ; ')}`);
  return s;
}

// Par date, puis par identifiant ; les jeux sans date à la fin.
const parDate = ([a, da], [b, db]) => (da ?? '9').localeCompare(db ?? '9') || (a < b ? -1 : 1);

/** Écrit sorties.json, dans l'ordre des sorties. */
export function ecrireSorties(racine, { par_jour, premiers, dates }) {
  const s = { par_jour, premiers, dates: Object.fromEntries(Object.entries(dates).sort(parDate)) };
  writeFileSync(path.join(racine, FICHIER_SORTIES), `${JSON.stringify(s, null, 2)}\n`, 'utf8');
}

/** Jeux pas encore sortis, dans l'ordre des dates. */
export const enAttente = (s, jour) => Object.entries(s.dates).filter(([, d]) => d === null || d > jour).sort(parDate).map(([id]) => id);

/**
 * Recalcule les dates à venir ; ne touche pas aux dates arrivées. Pure : renvoie un nouvel objet.
 *   jeux : Map id → { genre, ages, added } des jeux publiés (un jeu absent sort de la file) ;
 *   note(id) : plaisir + beauté, ou null ; jour : aujourd'hui (AAAA-MM-JJ, UTC).
 */
export function planifier(s, { jeux, note = () => null, jour }) {
  const file = enAttente(s, jour).filter((id) => jeux.has(id));
  const premiers = [...new Set(s.premiers)].filter((id) => file.includes(id));
  const dates = Object.fromEntries(Object.entries(s.dates).filter(([, d]) => d !== null && d <= jour));

  const valeur = (id) => note(id) ?? NOTE_INCONNUE;
  const reste = file.filter((id) => !premiers.includes(id)).sort((a, b) => valeur(b) - valeur(a) || (a < b ? -1 : 1));
  // Le jeu sorti juste avant : la file change d'âge et de genre à partir de lui.
  let avant = Object.entries(dates).filter(([id]) => jeux.has(id)).sort(parDate).at(-1)?.[0];
  const ordre = [];
  const ajouter = (id) => { ordre.push(id); avant = id; };
  premiers.forEach(ajouter);
  while (reste.length) {
    const [a, autre] = [jeux.get(avant), (cle) => (id) => !a || cle(jeux.get(id)) !== cle(a)];
    const age = autre((j) => trancheDeAge(j.ages));
    const genre = autre((j) => j.genre);
    const choix = reste.find((id) => age(id) && genre(id)) ?? reste.find(genre) ?? reste[0];
    reste.splice(reste.indexOf(choix), 1);
    ajouter(choix);
  }

  const pris = (d) => Object.values(dates).filter((x) => x === d).length;
  let date = jour;
  for (const id of ordre) {
    if (!s.par_jour) { dates[id] = null; continue; }
    while (pris(date) >= s.par_jour) date = lendemain(date);
    dates[id] = date;
  }
  return { par_jour: s.par_jour, premiers: premiers.filter((id) => dates[id] === null || dates[id] > jour), dates };
}
