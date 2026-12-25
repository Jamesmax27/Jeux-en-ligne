// ==========================================================================
// retraits.mjs — jeux retirés du site (jeux-retires.json) : lecture et cible
//
// jeux-retires.json, à la racine du dépôt, écrit par scripts/retirer-jeu.mjs :
//   { "<id>": { "le": "AAAA-MM-JJ", "vers": "<id d'un jeu>" | "genre:<genre>", "raison": "…" } }
// Le dossier games/<id>/ reste entier : enlever l'entrée rétablit le jeu. Lu par
// le build (build-catalog.mjs, pages-seo.mjs) et le contrôle du référencement.
//
// « vers » a pu être retiré à son tour : cibleFinale() suit jusqu'à un jeu publié.
// Aucune dépendance : Node.js 18 ou plus suffit.
// ==========================================================================

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { IDS_GENRES, ID_AUTRE } from '../public/taxonomie.js';

export const FICHIER_RETIRES = 'jeux-retires.json';
export const ID_VALIDE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DATE_VALIDE = /^\d{4}-\d{2}-\d{2}$/;

/** Genre d'une cible « genre:<id> » (liste fermée de taxonomie.js, sans « autre »), ou null. */
export function genreCible(vers) {
  const id = /^genre:(.+)$/.exec(String(vers ?? ''))?.[1];
  return id && id !== ID_AUTRE && IDS_GENRES.includes(id) ? id : null;
}

/** Problèmes de jeux-retires.json (liste de phrases, vide si tout est bon). */
export function problemesRetires(retires) {
  if (!retires || typeof retires !== 'object' || Array.isArray(retires)) return ['un objet { "<id>": { … } } est attendu'];
  const p = [];
  for (const [id, r] of Object.entries(retires)) {
    if (!ID_VALIDE.test(id)) { p.push(`« ${id} » : identifiant de jeu mal écrit`); continue; }
    if (!r || typeof r !== 'object') { p.push(`${id} : un objet est attendu`); continue; }
    if (!DATE_VALIDE.test(r.le)) p.push(`${id} : "le" doit être une date AAAA-MM-JJ`);
    if (!genreCible(r.vers) && !ID_VALIDE.test(r.vers)) p.push(`${id} : "vers" doit être l'identifiant d'un jeu ou « genre:<genre> »`);
    if (r.vers === id) p.push(`${id} : "vers" ne peut pas être le jeu lui-même`);
    if (typeof r.raison !== 'string') p.push(`${id} : "raison" doit être un texte (vide permis)`);
  }
  return p;
}

/** Contenu de jeux-retires.json ({} s'il manque). Un fichier illisible arrête tout : rien n'est publié à moitié. */
export function lireRetires(racine) {
  const fichier = path.join(racine, FICHIER_RETIRES);
  if (!existsSync(fichier)) return {};
  let retires;
  try { retires = JSON.parse(readFileSync(fichier, 'utf8').replace(/^﻿/, '')); }
  catch (e) { throw new Error(`${FICHIER_RETIRES} illisible : ${e.message}`); }
  const problemes = problemesRetires(retires);
  if (problemes.length) throw new Error(`${FICHIER_RETIRES} : ${problemes.join(' ; ')}`);
  return retires;
}

/** Écrit jeux-retires.json, jeux par ordre alphabétique. */
export function ecrireRetires(racine, retires) {
  const tries = Object.fromEntries(Object.entries(retires).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(path.join(racine, FICHIER_RETIRES), `${JSON.stringify(tries, null, 2)}\n`, 'utf8');
}

/**
 * Où mène un jeu retiré : l'identifiant d'un jeu publié, en suivant les retraits
 * successifs, sinon « genre:<genre> » (celui demandé, à défaut celui du jeu), sinon null.
 *   publie(id) : ce jeu est-il au catalogue ?  genre : genre principal du jeu retiré.
 */
export function cibleFinale(id, retires, publie, genre) {
  const demande = genreCible(retires[id]?.vers);
  const vus = new Set([id]);
  for (let ici = retires[id]?.vers; ici && !vus.has(ici) && !genreCible(ici); ici = retires[ici]?.vers) {
    if (publie(ici)) return ici;
    vus.add(ici);
  }
  if (demande) return `genre:${demande}`;
  return genreCible(`genre:${genre}`) ? `genre:${genre}` : null;
}
