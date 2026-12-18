#!/usr/bin/env node
// ==========================================================================
// tester-rotors-rivaux.mjs — contrôles propres à « Rotors Rivaux »
// (docs/cadrage-rotors-rivaux.md, section 5)
//
//   node scripts/tester-rotors-rivaux.mjs
//
// Le test lit la simulation du jeu PUBLIÉ (bloc <script id="jel-sim"> de
// games/rotors-rivaux/index.html) et la fait tourner sous Node, sans
// navigateur ni réseau, avec le moteur temps réel du site.
//
//   1. Arènes    : six arènes, roche symétrique (gauche-droite), points de
//                  départ et caisses dans l'air, tous les départs reliés entre
//                  eux pour un hélico, stalactites dans la glace, évents dans
//                  le volcan, assez de points libres pour les ballons.
//   2. Missions  : 20 missions ; chacune finit d'elle-même, même si le joueur
//                  ne touche à rien, et sans jamais être réussie ainsi quand
//                  il y a un objectif à atteindre ; chacune est gagnée au moins
//                  une fois par un robot à la place du joueur ; une mission
//                  rejouée donne le même état.
//   3. Modes     : duel, chacun pour soi à 4 et à 8 ; parties entre robots
//                  qui finissent en 3 manches, un classement par camp ;
//                  difficulté = niveau des robots, recherche par difficulté.
//                  Survie : 4 pilotes d'une même équipe, partie qui finit
//                  quand l'équipe tombe, une autre arène toutes les 3 vagues,
//                  plus de vagues en facile qu'en difficile.
//   4. Textes    : toutes les clés appelées par le jeu existent en français
//                  (clés écrites en entier et familles de clés calculées).
// ==========================================================================
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JEU = 'rotors-rivaux';

// --- chargement : le moteur du site, puis la simulation du jeu publié ---
globalThis.window = globalThis;
await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
const TR = globalThis.JEL_TR;
const page = await readFile(path.join(RACINE, 'games', JEU, 'index.html'), 'utf8');
const bloc = /<script id="jel-sim">([\s\S]*?)<\/script>/.exec(page);
if (!bloc) { console.error(`✗ ${JEU} : bloc jel-sim introuvable`); process.exit(1); }
const masques = ['self', 'globalThis', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'navigator', 'location', 'document', 'localStorage', 'indexedDB'];
// eslint-disable-next-line no-new-func
const SIM = new Function('window', ...masques, `"use strict";\n${bloc[1]}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const D = SIM.donnees, O = SIM.outils;

let echecs = 0;
function verifier(nom, condition, detail) {
  if (condition) console.log(`  ✓  ${nom}${detail ? ` — ${detail}` : ''}`);
  else { echecs++; console.log(`  ✗  ${nom}${detail ? ` — ${detail}` : ''}`); }
}
function jouer(graine, config, limite = 40000) {
  const s = new TR.Simulation(SIM, graine, config);
  while (!s.resultat && s.k() < limite) s.avancer([]);
  return s;
}

console.log(`Rotors Rivaux : simulation du jeu publié (${Math.round(bloc[1].length / 1024)} Ko)\n`);

// --------------------------------------------------------------------------
// 1. Arènes
// --------------------------------------------------------------------------
console.log('1. Arènes');
verifier('six arènes, deux par environnement', D.ARENES.length === 6 && [0, 1, 2].every((env) => D.ARENES.filter((a) => a.env === env).length === 2) && D.CARTES.length === 6);
for (let ia = 0; ia < D.ARENES.length; ia++) {
  const A = O.arene(ia), nom = `arène ${ia} (${A.id})`;
  const fautes = [];
  // Roche symétrique (la grille de collision, case par case).
  let asym = 0;
  for (let j = 0; j < A.gh; j++) for (let i = 0; i < A.gw; i++) if (A.g[j * A.gw + i] !== A.g[j * A.gw + (A.gw - 1 - i)]) asym++;
  if (asym) fautes.push(`${asym} case(s) de roche sans leur symétrique`);
  // Air tout autour des points de départ et des caisses (un hélico y tient).
  const navDe = (x, y) => Math.min(A.nh - 1, (y / (A.H / A.nh)) | 0) * A.nw + Math.min(A.nw - 1, (x / (A.W / A.nw)) | 0);
  const departs = A.departs.map(([x, y]) => navDe(x, y));
  A.departs.forEach(([x, y], k) => { if (!A.nav[departs[k]]) fautes.push(`départ ${k} (${x}, ${y}) dans la roche`); });
  if (A.departs.length < 8) fautes.push(`${A.departs.length} points de départ (8 attendus)`);
  A.caisses.forEach(([x, y], k) => { if (O.roche(A, x, y)) fautes.push(`caisse ${k} (${x}, ${y}) dans la roche`); });
  // Tous les départs reliés entre eux (8 voisins sur la grille de navigation des robots).
  const vu = new Int8Array(A.nw * A.nh), file = [departs[0]];
  vu[departs[0]] = 1;
  while (file.length) {
    const c = file.pop(), ci = c % A.nw, cj = (c / A.nw) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= A.nw || j >= A.nh) continue;
      const v = j * A.nw + i;
      if (!vu[v] && A.nav[v]) { vu[v] = 1; file.push(v); }
    }
  }
  departs.forEach((c, k) => { if (!vu[c]) fautes.push(`départ ${k} séparé des autres`); });
  A.caisses.forEach(([x, y], k) => { if (!vu[navDe(x, y)]) fautes.push(`caisse ${k} hors d'atteinte`); });
  // Dangers de l'environnement.
  if (A.env === D.ENV_GLACE && !A.stal.length) fautes.push('aucune stalactite');
  if (A.env === D.ENV_VOLCAN && !A.events.length) fautes.push('aucun évent de geyser');
  if (A.libres.length < 60) fautes.push(`seulement ${A.libres.length} points libres pour les ballons et les anneaux`);
  verifier(nom, !fautes.length, fautes.length ? fautes.join(' ; ') : `${A.W} × ${A.H} px, ${A.departs.length} départs reliés, ${A.caisses.length} caisses, ${A.libres.length} points libres${A.stal.length ? `, ${A.stal.length} stalactites` : ''}${A.events.length ? `, ${A.events.length} évents` : ''}`);
}

// --------------------------------------------------------------------------
// 2. Missions
// --------------------------------------------------------------------------
console.log('\n2. Missions');
const M = D.MISSIONS;
verifier('20 missions, réparties sur les trois environnements dans l\'ordre (glace, orage, volcan)', M.length === 20 && M.every((mi, i) => i === 0 || D.ARENES[mi.ar].env >= D.ARENES[M[i - 1].ar].env));
const types = new Set(M.map((mi) => mi.ob));
verifier('les six sortes d\'objectifs sont présentes', [D.OB_ANNEAUX, D.OB_BALLONS, D.OB_MANCHE, D.OB_ABATTRE, D.OB_SURVIE, D.OB_CHEF].every((t) => types.has(t)));
let inactifOk = 0, gagneesRobot = 0, etoilesMax = 0;
const tempsRobot = [];
for (let n = 1; n <= M.length; n++) {
  const mi = M[n - 1], limite = (mi.du + 30) * D.SEC + 600;
  // Joueur qui ne touche à rien : la mission doit finir d'elle-même, et ne pas être réussie si elle demande d'agir.
  const inactif = jouer(5000 + n, O.configMission(n), limite);
  const fini = !!inactif.resultat;
  const agir = mi.ob !== D.OB_SURVIE;
  if (fini && !(agir && inactif.resultat.reussi)) inactifOk++;
  else verifier(`mission ${n} : joueur immobile`, false, fini ? 'réussie sans rien faire' : `pas finie au bout de ${inactif.k()} ticks`);
  // Robot à la place du joueur (niveaux 2 et 3, 3 essais chacun) : au moins une victoire.
  let gagne = 0, meilleur = 0, t = 0;
  for (const niveau of [3, 2]) for (let essai = 1; essai <= 3; essai++) {
    const cfg = O.configMission(n);
    cfg.ctl[0] = niveau;
    const s = jouer(essai * 1000 + n, cfg, limite);
    if (!s.resultat) { verifier(`mission ${n} : robot ${niveau}, essai ${essai}`, false, `pas finie au bout de ${s.k()} ticks`); continue; }
    if (s.resultat.reussi) { gagne++; meilleur = Math.max(meilleur, s.resultat.etoiles | 0); t += s.etat.tf; }
  }
  if (gagne) { gagneesRobot++; etoilesMax += meilleur; tempsRobot.push(Math.round(t / gagne / D.SEC)); }
  else verifier(`mission ${n} : gagnable par un robot`, false, 'aucune victoire en 6 essais');
}
verifier('chaque mission finit d\'elle-même, joueur immobile compris, sans victoire gratuite', inactifOk === M.length, `${inactifOk} / ${M.length}`);
verifier('chaque mission est gagnée au moins une fois par un robot à la place du joueur', gagneesRobot === M.length, `${gagneesRobot} / ${M.length}, ${etoilesMax} étoiles au mieux, ${Math.min(...tempsRobot)} à ${Math.max(...tempsRobot)} s par mission gagnée`);
{
  const cfg = O.configMission(12);
  cfg.ctl[0] = 2;
  const cfgB = O.configMission(12);
  cfgB.ctl = cfg.ctl.slice();
  const a = jouer(777, cfg), b = jouer(777, cfgB);
  verifier('une mission rejouée donne le même état', a.hachage() === b.hachage() && a.k() === b.k(), `mission 12, ${a.k()} ticks`);
}

// --------------------------------------------------------------------------
// 3. Modes en ligne
// --------------------------------------------------------------------------
console.log('\n3. Modes en ligne');
verifier('modes duel, chacun pour soi à 4 et à 8, sans robot adverse imposé', ['duel', 'melee4', 'melee'].every((m) => SIM.modes[m] && !(SIM.modes[m].robots || []).length) && SIM.modes.melee.equipes.length === 8 && SIM.modes.melee4.equipes.length === 4 && SIM.modes.duel.equipes.length === 2);
for (const mode of ['duel', 'melee4', 'melee']) {
  const cfg = TR.configMode(SIM, { mode, carte: '*', niveau: 2 }, 1, 99);
  cfg.ctl = cfg.ctl.map((_, i) => 1 + (i % 3));
  const s = jouer(99, cfg);
  const r = s.resultat;
  const ok = r && Array.isArray(r.scores) && r.scores.length === cfg.ctl.length && s.etat.ar.length === D.MANCHES && Array.isArray(r.classement);
  verifier(`${mode} : partie entre robots jusqu'au bout`, ok, r ? `${Math.round(s.k() / D.SEC)} s, ${s.etat.ar.length} manches (${s.etat.ar.map((a) => D.CARTES[a]).join(', ')}), ${r.scores.join('/')} points` : `pas finie (${s.k()} ticks)`);
  const envs = new Set(s.etat.ar.map((a) => D.ARENES[a].env));
  verifier(`${mode} : une manche dans chaque environnement`, envs.size === 3);
}
// Difficulté : les robots prennent le niveau choisi, la recherche groupe par difficulté.
verifier('difficulté : les robots prennent le niveau choisi (facile, moyen, difficile)', [1, 2, 3].every((n) => {
  const c = TR.configMode(SIM, { mode: 'melee4', niveau: n }, 1, 7);
  return c.niveau === n && c.ctl[0] === 0 && c.ctl.slice(1).every((x) => x === n);
}));
// Partie rapide : difficultés mélangées, celle du premier arrivé (choix du propriétaire, 18 décembre 2026).
verifier('difficulté : la partie rapide mélange les difficultés (pas de séparation par niveau)', !('rechercheParNiveau' in SIM));

// Survie : 4 pilotes, une équipe ; le joueur est remplacé par un robot moyen.
verifier('survie : 4 pilotes d\'une même équipe, sans robot adverse imposé', SIM.modes.survie && SIM.modes.survie.equipes.length === 4 && SIM.modes.survie.equipes.every((q) => q === 0) && !(SIM.modes.survie.robots || []).length);
const vaguesPar = {};
for (const niveau of [1, 2, 3]) {
  vaguesPar[niveau] = [];
  for (let g = 1; g <= 4; g++) {
    const graine = 1000 * niveau + g;
    const cfg = TR.configMode(SIM, { mode: 'survie', niveau }, 1, graine);
    cfg.ctl[0] = 2;
    const s = jouer(graine, cfg, 60000);
    const r = s.resultat;
    vaguesPar[niveau].push(r ? r.vague : 0);
    if (g > 1) continue;
    const ok = r && r.raison === 'survie' && r.gagnant === -1 && r.niveau === niveau && r.vague >= 1 && r.scores.length === 4 && Array.isArray(r.classement);
    verifier(`survie ${niveau} : partie entre robots jusqu'au bout`, ok, r ? `${Math.round(s.k() / D.SEC)} s, vague ${r.vague}, ${r.abattus} ennemis abattus, ${s.etat.ar.length} arène(s)` : `pas finie (${s.k()} ticks)`);
    if (r) verifier(`survie ${niveau} : une autre arène toutes les 3 vagues`, s.etat.ar.length === 1 + Math.floor((r.vague - 1) / 3), `${s.etat.ar.map((a) => D.CARTES[a]).join(', ')}`);
  }
}
const moyenne = (l) => l.reduce((a, b) => a + b, 0) / l.length;
verifier('survie : plus de vagues tenues en facile qu\'en difficile', moyenne(vaguesPar[1]) > moyenne(vaguesPar[3]), `facile ${vaguesPar[1].join(' ')}, moyen ${vaguesPar[2].join(' ')}, difficile ${vaguesPar[3].join(' ')}`);
// Une survie rejouée avec la même graine donne le même état.
{
  const cfg = TR.configMode(SIM, { mode: 'survie', niveau: 2 }, 1, 4242);
  cfg.ctl[0] = 2;
  const a = jouer(4242, cfg, 3000), b = jouer(4242, cfg, 3000);
  verifier('survie : rejouée, même état', a.hachage() === b.hachage());
}

// --------------------------------------------------------------------------
// 4. Textes
// --------------------------------------------------------------------------
console.log('\n4. Textes');
const textes = JSON.parse(await readFile(path.join(RACINE, 'sources', JEU, 'textes', 'fr.json'), 'utf8')).textes;
const jeu = page.replace(/<script id="jel-sim">[\s\S]*?<\/script>/, '');
const utilisees = new Set();
for (const m of jeu.matchAll(/\bT\(\s*'([a-zA-Z0-9_.]+)'\s*[,)]/g)) utilisees.add(m[1]);
for (const m of jeu.matchAll(/data-i18n(?:-html|-aria|-title|-placeholder)?="([a-zA-Z0-9_.]+)"/g)) utilisees.add(m[1]);
// Familles de clés calculées par le jeu.
for (let n = 1; n <= M.length; n++) utilisees.add(`mission.${n}`);
for (const c of D.CARTES) utilisees.add(`arene.${c}`);
for (let c = 0; c < 8; c++) utilisees.add(`couleur.${c}`);
for (let b = 1; b <= 5; b++) utilisees.add(`bonus.${b}`);
for (let o = 1; o <= 6; o++) { utilisees.add(`obj.long.${o}`); utilisees.add(`obj.court.${o}`); }
for (let e = 0; e < 3; e++) utilisees.add(`brief.dangers.${e}`);
for (let n = 1; n <= 3; n++) utilisees.add(`niveau.${n}`);
for (const m of Object.keys(SIM.modes)) utilisees.add(`mode.${m}`);
for (const mi of M) for (const d of [mi.e2, mi.e3]) utilisees.add(`defi.${d[0]}${d[1] === 0 ? '0' : ''}`);
const manquantes = [...utilisees].filter((k) => !(k in textes));
verifier('toutes les clés de texte appelées par le jeu existent', !manquantes.length, manquantes.length ? manquantes.join(', ') : `${utilisees.size} clés`);
verifier('aucune image de texte : le canvas n\'écrit jamais de texte', !/\.(fillText|strokeText)\s*\(/.test(jeu));

console.log(echecs ? `\nRotors Rivaux : ${echecs} problème(s).` : '\nRotors Rivaux : tout est bon.');
process.exit(echecs ? 1 : 0);
