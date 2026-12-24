#!/usr/bin/env node
// ==========================================================================
// moteurs-jeu.mjs — pose dans un jeu les ateliers communs (dossier moteurs/)
//
//   node scripts/moteurs-jeu.mjs <id> 3d son     pose l'atelier 3D (avec Three.js) et les sons
//   node scripts/moteurs-jeu.mjs <id> 2d son     pose l'atelier 2D et les sons
//   node scripts/moteurs-jeu.mjs <id>            remet à jour ceux déjà posés, dit où commence le code du jeu
//   node scripts/moteurs-jeu.mjs <id> --retirer 3d
//
// Un jeu publié tient dans un seul fichier : chaque atelier y est recopié, dans son bloc
// <script id="jel-three|jel-3d|jel-2d|jel-son">, après les modules communs (langue, sauvegarde, temps réel)
// et avant le code du jeu. Ces blocs ne s'écrivent ni ne se retouchent à la main. Un jeu publié garde la
// version des ateliers avec laquelle il a été essayé. Mode d'emploi des ateliers : docs/boucle/moteurs.md.
// ==========================================================================

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const BLOCS = [
  { id: 'jel-three', fichier: 'three.js', nom: 'Three.js' },
  { id: 'jel-3d', fichier: 'atelier3d.js', nom: 'atelier 3D' },
  { id: 'jel-2d', fichier: 'atelier2d.js', nom: 'atelier 2D' },
  { id: 'jel-son', fichier: 'sons.js', nom: 'sons' },
];
export const CHOIX = { '3d': ['jel-three', 'jel-3d'], '2d': ['jel-2d'], son: ['jel-son'] };
const COMMUNS = ['jel-i18n-textes', 'jel-i18n', 'jel-sauvegarde', 'jel-stockage', 'jel-multi', 'jel-tr'];

const reBloc = (id) => new RegExp(`\\n?[ \\t]*<script\\b[^>]*\\bid=["']${id}["'][^>]*>[\\s\\S]*?</script>`, 'i');

/** Retire puis repose les ateliers demandés, dans l'ordre de BLOCS, juste avant le code du jeu. */
export function poser(html, ids, lire) {
  let page = html;
  for (const b of BLOCS) page = page.replace(reBloc(b.id), '');
  const code = BLOCS.filter((b) => ids.includes(b.id)).map((b) => `\n<script id="${b.id}">\n${lire(b.fichier).replace(/\r\n/g, '\n').trimEnd()}\n</script>`).join('');
  if (!code) return page;
  let ici = -1;
  for (const id of COMMUNS) { const m = reBloc(id).exec(page); if (m) ici = Math.max(ici, m.index + m[0].length); }
  if (ici < 0) { const tete = page.search(/<\/head>/i), premier = page.search(/<script\b/i); ici = premier >= 0 && (tete < 0 || premier < tete) ? premier : tete; }
  if (ici < 0) throw new Error('page sans <head> : écrire d\'abord le squelette du jeu');
  return page.slice(0, ici) + code + (page[ici] === '\n' ? '' : '\n') + page.slice(ici);
}

export const presents = (html) => BLOCS.filter((b) => reBloc(b.id).test(html)).map((b) => b.id);

/** Lignes du code propre au jeu : tout ce qui n'est ni un atelier ni un module commun. */
export function lignesDuJeu(html) {
  const total = html.split('\n').length, pris = [];
  for (const id of [...COMMUNS, ...BLOCS.map((b) => b.id)]) {
    const m = reBloc(id).exec(html); if (!m) continue;
    const debut = html.slice(0, m.index + (m[0].startsWith('\n') ? 1 : 0)).split('\n').length;
    pris.push([debut, debut + m[0].replace(/^\n/, '').split('\n').length - 1]);
  }
  pris.sort((a, b) => a[0] - b[0]);
  const libres = []; let l = 1;
  for (const [a, b] of pris) { if (a > l) libres.push([l, a - 1]); l = b + 1; }
  if (l <= total) libres.push([l, total]);
  return libres;
}

function principal(args) {
  const [id, ...reste] = args, retirer = reste.includes('--retirer'), choix = reste.filter((x) => !x.startsWith('--'));
  const fichier = path.join(RACINE, 'games', id || '', 'index.html');
  if (!/^[a-z0-9-]+$/.test(id || '') || !existsSync(fichier)) { console.log(`Jeu introuvable : « ${id || ''} ». Usage : node scripts/moteurs-jeu.mjs <id> [3d] [2d] [son]`); return 1; }
  for (const c of choix) if (!CHOIX[c]) { console.log(`Atelier inconnu : « ${c} » (3d, 2d ou son)`); return 1; }
  const html = readFileSync(fichier, 'utf8').replace(/\r\n/g, '\n'), vises = choix.flatMap((c) => CHOIX[c]);
  const ids = retirer ? presents(html).filter((x) => !vises.includes(x)) : [...new Set([...presents(html), ...vises])];
  const page = poser(html, ids, (f) => readFileSync(path.join(RACINE, 'moteurs', f), 'utf8'));
  if (page !== html) writeFileSync(fichier, page);
  const noms = BLOCS.filter((b) => ids.includes(b.id)).map((b) => b.nom).join(', ');
  console.log(`${id} : ${noms || 'aucun atelier'}${page === html ? ' (déjà à jour)' : ' posé(s)'}. Page de ${Math.round(Buffer.byteLength(page) / 1024)} Ko (2 000 au plus).`);
  console.log(`Code du jeu : lignes ${lignesDuJeu(page).filter(([a, b]) => page.split('\n').slice(a - 1, b).join('').trim()).map(([a, b]) => `${a} à ${b}`).join(', ')}. Ne lis que celles-là : le reste est commun à tous les jeux.`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = principal(process.argv.slice(2));
