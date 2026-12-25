#!/usr/bin/env node
// ==========================================================================
// tester-temps-reel.mjs — robot de contrôle des jeux en temps réel
// (docs/cadrage-temps-reel.md, section 10)
//
//   node scripts/tester-temps-reel.mjs [<id>…]               simulation + Worker (faux Durable Objects)
//   node scripts/tester-temps-reel.mjs [<id>…] --wrangler     + deux clients contre « wrangler dev »
//                                                             (latence 0, 150, 400 ms, pertes, déconnexions)
//   node scripts/tester-temps-reel.mjs [<id>…] --navigateur   + jeu dans le lanceur (Playwright) :
//                                                             joueur seul, hors ligne, pair-à-pair, relais forcé
//   --tout : les deux. --ticks <n> : ticks des parties « wrangler » (2000 par défaut).
//
// 1. Simulation : mots interdits dans jel-sim, état entièrement entier à chaque
//    tick, journal d'ordres rejoué deux fois = mêmes hachages (et depuis un
//    instantané), robots des 3 niveaux (le difficile bat le facile, variété,
//    équité des deux camps).
// 2. Worker avec de faux Durable Objects : recherche et compteur, appariement,
//    pair-à-pair, relais (le Duel cadence, simule et compare les hachages),
//    refus au-delà du budget, absence → robot, reprise par instantané, secours.
// 3. --wrangler : vrai Worker local (npx wrangler dev, rien n'est déployé) :
//    test 4 (2 clients, 2 000 ticks, 3 latences, pertes simulées : sans écart)
//    et test 5 (déconnexion de plus de 10 s : robot, puis retour et reprise de
//    la main). Mesures des parties (durée, messages) dans captures/temps-reel/.
// 4. --navigateur : tests 2 et 3 (partie contre le robot en moins de 16 s, sans
//    aucune requête pendant la partie ; pair-à-pair réussi ; pair-à-pair forcé
//    en échec et bascule sur le relais) ; test 6 : coupures réseau (réseau muet
//    quelques secondes, comme un écran en veille ou un passage du wifi à la 4G) :
//    bandeau chez soi et chez l'adversaire, reconnexion dès le retour du réseau,
//    robot en attendant après une longue coupure puis retour dans la vraie partie,
//    en relais et en pair-à-pair (coupure de chacun des deux pairs) ; test 9 (jeu
//    d'affrontement) : partie privée à deux par code de salon (bouton
//    data-tr="creer", puis data-tr="ouvrir" si le jeu fait d'abord régler le salon,
//    pavé data-touche, code dans #trCode, code inconnu refusé dans
//    #trCodeMessage), obligatoire pour les jeux ajoutés depuis PRIVEE_DEPUIS ;
//    test 10 (jeu à rôles cachés) : salon qui reste ouvert (un ami attend pendant
//    la partie des autres, départ automatique ; --salon : retour après la partie, long).
// Simulation : "places" de game.json (2 si absent) = vrais joueurs du plus grand mode.
// Jeu COOPÉRATIF (tous les joueurs dans la même équipe contre la simulation :
// sim.essais.cooperatif = true, ex. le-dernier-sas) : pas de duel entre robots.
// À la place : parties à 1, 2, 3 et 4 vrais joueurs rejouées à l'identique (un
// joueur part puis revient), partie entre robots qui finit par une défaite, des
// robots de niveau 3 qui vont plus loin que ceux de niveau 1, variété ; Worker :
// partie rapide lancée à 2 et à 3 (robots aux places libres), groupe complet de
// 4, ordres groupés, partie privée par code de salon, départ d'un joueur ;
// --wrangler et --navigateur : les mêmes parcours avec le vrai Worker local et
// le jeu dans le lanceur (boutons data-tr="rapide", "creer", "rejoindre",
// touches data-touche, code affiché dans #trCode, bouton #trLancer).
// Jeu coopératif sans robots coéquipiers (sim.essais.placesVides = true, ex.
// casse-en-douce : une place libre reste vide) : au lieu de comparer des niveaux
// de robots, la partie sans joueur doit finir seule et les missions jouées par
// les joueurs d'essai (essais.ordres) doivent finir, avec un score par camp.
// Jeu d'affrontement dont le mode par défaut (le premier) a plus de 2 places (ex.
// volcan-boum, arène à 4 ou à 8) : deux joueurs ne partent pas d'eux-mêmes, le
// dernier arrivé « lance » (comme un jeu coopératif) ; il passe aussi le parcours
// du Worker d'un jeu coopératif (salle d'attente, partie privée, départ d'un
// joueur), un groupe complet de 8 s'il a un mode à 8, et le test 8 du navigateur.
// Pseudos du profil (Rencontre, ticket signé : multijoueur/src/ticket.js) : bon
// ticket montré aux autres, ticket d'un autre jeu, expiré ou mal signé ignoré,
// groupe sans pseudo inchangé.
// Les tests du Worker, de wrangler et du navigateur portent sur le premier jeu
// d'affrontement de la liste, puis sur le premier jeu coopératif, puis sur le
// premier jeu d'affrontement réuni par « lancer ».
// Sans réseau Internet pour 1 et 2 ; 3 et 4 ne touchent que la machine locale
// (le premier lancement de wrangler le télécharge).
// Code de sortie : 0 tout est bon ; 1 problèmes du jeu ; 2 panne de l'outil (navigateur,
// Playwright, wrangler dev ou construction du site impossibles à lancer : rien n'est
// décidé sur le jeu, comme tester-multijoueur.mjs ; la boucle de nuit ne refuse pas un
// jeu pour une panne).
// ==========================================================================

import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const TOUT = args.includes('--tout');
const SEULEMENT_COUPURES = args.includes('--coupures');   // mise au point : seulement le test 6 du navigateur
const RAPIDE = args.includes('--rapide');                 // mise au point : sans les parties entre robots (forces, équité)
const AVEC_WRANGLER = TOUT || args.includes('--wrangler');
const AVEC_NAVIGATEUR = TOUT || args.includes('--navigateur') || SEULEMENT_COUPURES;
const iTicks = args.indexOf('--ticks');
const TICKS_WRANGLER = iTicks >= 0 ? Number(args[iTicks + 1]) : 2000;
const iEssai = args.indexOf('--essai');
const ESSAI = iEssai >= 0 ? args[iEssai + 1] : null;   // simulation seule (mise au point) : id « essai-tr »
const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--ticks' && args[i - 1] !== '--essai');
const WRANGLER = 'wrangler@4.155.0';
// Partie privée par code exigée des jeux d'affrontement ajoutés depuis cette date (jeux de fête de la
// boucle de nuit, docs/gabarit-temps-reel.md) ; remarque seulement pour les plus anciens.
const PRIVEE_DEPUIS = '2026-12-19';

globalThis.window = globalThis;
await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
const TR = globalThis.JEL_TR;
const { texteSim, creerLot } = await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'lanceur.js')).href);

let problemes = 0, pannes = 0;
const lignes = [];
function probleme(sujet, texte) { problemes++; console.log(`  ✗  ${sujet} : ${texte}`); }
// Panne de l'outil (code de sortie 2) : ce n'est pas la faute du jeu.
class PanneOutil extends Error {}
function panne(sujet, texte) { pannes++; console.log(`  ⚠  panne de l'outil (${sujet}) : ${texte}`); }
const surErreur = (sujet) => (e) => (e instanceof PanneOutil ? panne(sujet, e.message) : probleme(sujet, e.stack || e.message));
function ok(texte) { lignes.push(texte); console.log(`  ✓  ${texte}`); }
// Remarque sans effet sur le résultat (règle qui ne s'applique pas encore à ce jeu).
function attention(sujet, texte) { console.log(`  ⚠  ${sujet} : ${texte}`); }
const copie = (x) => JSON.parse(JSON.stringify(x));
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
// « Créer une partie privée » : certains jeux montrent d'abord les réglages du salon (mode, robots ; jeux de
// fête) et l'ouvrent par un bouton data-tr="ouvrir". Sans ce bouton, le code doit venir tout seul.
async function creerSalon(cadre) {
  await cadre.click('[data-tr="creer"]');
  await attendre(400);
  const ouvrir = await cadre.$('[data-tr="ouvrir"]');
  if (ouvrir && await ouvrir.isVisible()) await ouvrir.click();
}

// --------------------------------------------------------------------------
// Jeux temps réel du dépôt
// --------------------------------------------------------------------------

async function jeuxTempsReel() {
  if (ESSAI) return [{ id: 'essai-tr', fiche: {}, html: '', texte: (await readFile(ESSAI, 'utf8')).split('\r\n').join('\n').trim() }];
  const dossiers = ids.length ? ids : (await readdir(path.join(RACINE, 'games'), { withFileTypes: true }))
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('_')).map((e) => e.name).sort();
  const jeux = [];
  for (const id of dossiers) {
    const fiche = path.join(RACINE, 'games', id, 'game.json');
    if (!existsSync(fiche)) continue;
    const f = JSON.parse((await readFile(fiche, 'utf8')).replace(/^﻿/, ''));
    if (f.temps_reel !== true) continue;
    const html = await readFile(path.join(RACINE, 'games', id, 'index.html'), 'utf8');
    jeux.push({ id, fiche: f, html, texte: texteSim(html) });
  }
  return jeux;
}

// Simulation d'un jeu, chargée comme dans le Worker (globaux réseau et page masqués).
const MASQUES = ['self', 'globalThis', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'navigator', 'location', 'document', 'localStorage', 'indexedDB'];
function chargerSim(texte) {
  // eslint-disable-next-line no-new-func
  const f = new Function('window', ...MASQUES, `"use strict";\n${texte}\nreturn window.JEL_SIM;`);
  return f({ JEL_TR: TR });
}

// --------------------------------------------------------------------------
// 1. Simulation
// --------------------------------------------------------------------------

const INTERDITS = [
  [/\bMath\.random\b/, 'Math.random'], [/\bDate\b/, 'Date'], [/\bperformance\b/, 'performance'],
  [/\bset(?:Timeout|Interval)\b/, 'minuterie'], [/\brequestAnimationFrame\b/, 'requestAnimationFrame'],
  [/\bMath\.(?:sin|cos|tan|asin|acos|atan2?|exp|expm1|log\w*|pow|hypot|sqrt|cbrt|sinh|cosh|tanh|fround)\b/, 'fonction mathématique non garantie (Math.sin, sqrt, pow… : JEL_TR.flottant)'],
  [/\*\*/, 'puissance ** (non garantie : multiplier, ou JEL_TR.flottant.carre)'],
  [/\b(?:document|localStorage|sessionStorage|indexedDB|fetch|XMLHttpRequest|WebSocket|RTCPeerConnection|parent|top)\b/, 'accès à la page ou au réseau'],
  [/\beval\b|\bnew\s+Function\b/, 'eval'], [/\bfor\s*\([^)]*\bin\b/, 'boucle for…in (ordre non garanti)'],
  [/\bJEL_SAVE\b|\bFMG\b/, 'module du site'],
];

// Ordres « humains » plausibles : ceux d'un robot moyen, tirés d'un hasard à part (jamais celui de l'état).
// paisible : seulement vers des planètes neutres ou à soi (la partie ne finit pas par une conquête :
// le test 4 dure ainsi ses 2 000 ticks). Un jeu dont les robots jouent dans le pas (bot() vide) donne
// ses propres ordres d'essai : sim.essais.ordres(etat, camp, alea, paisible), qui ne modifie pas l'état.
function ordresHumains(sim, etat, camp, hasard, paisible = false) {
  const alea = (n) => (n > 1 ? Math.floor(hasard() * n) : 0);
  if (sim.essais && typeof sim.essais.ordres === 'function') {
    try { return sim.essais.ordres(etat, camp, alea, paisible) || []; } catch { return []; }
  }
  const e = copie(etat);
  let o = [];
  try { o = (sim.bot(e, camp, 2, alea) || []).slice(0, 2); } catch { o = []; }
  if (paisible && Array.isArray(etat.pl)) {
    o = o.filter((x) => x[0] !== 1 || (etat.pl[x[2]] && etat.pl[x[2]].c !== 1 - camp));
    const miennes = etat.pl.map((p, i) => (p.c === camp ? i : -1)).filter((i) => i >= 0);
    if (miennes.length >= 2 && alea(2) === 0) o.push([1, miennes[alea(miennes.length)], miennes[alea(miennes.length)], 25]);
  }
  return o;
}

function hasardGraine(g) { return TR.aleaDe({ a: g >>> 0 }); }

// Chemin du premier nombre non fini (NaN, infini) d'un objet JSON, ou null (état en nombres à virgule).
function premierNonFini(x, chemin = 'etat') {
  if (typeof x === 'number') return Number.isFinite(x) ? null : `${chemin} = ${x}`;
  if (!x || typeof x !== 'object') return null;
  for (const [k, v] of Object.entries(x)) { const p = premierNonFini(v, `${chemin}.${k}`); if (p) return p; }
  return null;
}

function testerSimulation(jeu) {
  const sujet = jeu.id;
  if (!jeu.texte) { probleme(sujet, 'bloc <script id="jel-sim"> absent'); return null; }
  for (const [re, nom] of INTERDITS) if (re.test(jeu.texte.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ''))) probleme(sujet, `simulation : ${nom} interdit dans jel-sim`);
  let sim;
  try { sim = chargerSim(jeu.texte); } catch (e) { probleme(sujet, `simulation illisible : ${e.message}`); return null; }
  const p = TR.problemesSim(sim);
  if (p.length) { for (const x of p) probleme(sujet, x); return null; }
  // "places" de game.json (2 si absent) : vrais joueurs du plus grand mode (catalogue, JSON-LD, idée de la boucle).
  if (jeu.fiche && jeu.fiche.temps_reel === true) {
    const modes = sim.modes ? Object.keys(sim.modes) : [null];
    const joueurs = Math.max(...modes.map((k) => TR.placesHumaines(sim, k).length));
    const places = Number.isInteger(jeu.fiche.places) ? jeu.fiche.places : 2;
    if (joueurs !== places) probleme(sujet, `game.json : "places" vaut ${places}, mais le plus grand mode réunit ${joueurs} joueur(s) (les deux doivent être égaux)`);
  }
  if (estCooperatif(sim)) return testerCooperatif(sim, sujet);

  // Parties robot contre « humain » scripté, avec des ordres réels dans le journal, jusqu'à 6 000 ticks en tout.
  let total = 0;
  for (const [graine, niveau] of [[0xC0FFEE, 3], [12345, 2], [777, 3], [4242, 1], [9001, 3], [31337, 2], [2718, 3], [1618, 2]]) {
    if (total >= 6000) break;
    const fait = partieJournal(sim, sujet, graine, { ligne: 1, ctl: [0, niveau] });
    if (!fait) return null;
    total += fait;
  }
  ok(`${sujet} : déterminisme vérifié sur ${total} ticks (journaux d'ordres rejoués deux fois et depuis un instantané)`);
  testerModes(sim, sujet);
  return RAPIDE ? sim : robots(sim, sujet);
}

const estCooperatif = (sim) => !!(sim && sim.essais && sim.essais.cooperatif === true);
// Partie réunie par « lancer » (le dernier arrivé lance) : jeu coopératif, ou jeu d'affrontement dont le
// mode par défaut (le premier) a plus de 2 places (ex. volcan-boum) : deux joueurs ne partent pas d'eux-mêmes.
const reunionLancee = (sim) => estCooperatif(sim) || (!!sim && !!sim.modes && TR.placesHumaines(sim, Object.keys(sim.modes)[0]).length > 2);

// Jeu coopératif : parties à 4, 2, 1 et 3 vrais joueurs (les autres camps tenus par des robots), avec
// de vrais ordres dans le journal ; un joueur part puis revient ; rejeu et reprise identiques.
function testerCooperatif(sim, sujet) {
  if (!sim.modes) { probleme(sujet, 'jeu coopératif : "modes" attendu (un mode où tous les camps sont dans la même équipe)'); return null; }
  const mode = Object.keys(sim.modes)[0], m = sim.modes[mode];
  if (m.equipes.some((e) => e !== m.equipes[0])) probleme(sujet, `jeu coopératif : le mode ${mode} doit mettre tous les camps dans la même équipe (${m.equipes})`);
  const places = TR.placesHumaines(sim, mode).length;
  let total = 0;
  for (const [graine, humains, niveau] of [[0xC0FFEE, places, 2], [12345, 2, 3], [777, 1, 1], [4242, Math.min(3, places), 2], [9001, 2, 1], [31337, places, 3], [2718, 1, 3], [1618, 2, 2]]) {
    if (total >= 6000) break;
    const fait = partieJournal(sim, sujet, graine, TR.configMode(sim, { mode, niveau }, humains, graine), true);
    if (!fait) return null;
    total += fait;
  }
  ok(`${sujet} : déterminisme vérifié sur ${total} ticks (parties en coopération à 1, 2, 3 et ${places} joueurs, journaux rejoués deux fois et depuis un instantané)`);
  testerModes(sim, sujet);
  return RAPIDE ? sim : robotsCooperatifs(sim, sujet, mode);
}

// Jeu coopératif SANS robots coéquipiers (sim.essais.placesVides = true, ex. casse-en-douce : une place
// libre reste vide, un joueur parti est « absent ») : comparer des niveaux de robots n'a pas de sens.
// À la place : la partie où il n'y a plus aucun joueur finit toute seule (abandon), sans équipe gagnante ;
// des missions jouées par les joueurs d'essai (essais.ordres) à 1, 2, 3 et 4 finissent, avec un score par
// camp ; les débuts de partie varient d'une graine à l'autre.
function placesVides(sim, sujet, mode) {
  const limite = (sim.essais && sim.essais.ticksFin) || 60000;
  const tickMs = (sim.reglages && sim.reglages.tickMs) || TR.REGLAGES.tickMs;
  const places = TR.placesHumaines(sim, mode).length;
  // 1. Plus aucun joueur : la partie s'arrête d'elle-même.
  const vide = TR.configMode(sim, { mode, niveau: 2 }, 1, 1);
  vide.ctl = vide.ctl.map(() => 2);
  const sv = new TR.Simulation(sim, 12345, vide);
  while (!sv.resultat && sv.k() < limite) sv.avancer([]);
  if (!sv.resultat) probleme(sujet, `places vides : sans aucun joueur, la partie ne finit pas (${sv.k()} ticks)`);
  else if (sv.resultat.gagnant !== -1) probleme(sujet, `places vides : jeu coopératif, pas d'équipe gagnante attendue (gagnant ${sv.resultat.gagnant})`);
  // 2. Missions jouées par les joueurs d'essai.
  const P = (sim.essais && sim.essais.parties) || 4;
  let finies = 0, score = 0, ticks = 0;
  const raisons = new Map();
  for (let g = 1; g <= P; g++) for (let humains = 1; humains <= places; humains++) {
    const graine = (g * 2654435761 + humains * 97) >>> 0;
    const cfg = TR.configMode(sim, { mode, niveau: 1 + ((g + humains) % 3) }, humains, graine);
    const s = new TR.Simulation(sim, graine, cfg);
    const cad = new TR.Cadenceur({ camps: s.etat.ctl.length, systeme: sim.camps, delai: s.r.delaiEntree, depart: 0, envoyer: () => {} });
    const hasard = hasardGraine(graine ^ 0x9e3779b9);
    let seq = 0;
    while (!s.resultat && s.k() < limite) {
      if (s.k() % 7 === 0) for (let c = 0; c < s.etat.ctl.length; c++) if (s.etat.ctl[c] === 0) for (const o of ordresHumains(sim, s.etat, c, () => hasard(1000000) / 1000000)) cad.recevoir(c, ++seq, o);
      s.avancer(cad.pas().o);
    }
    const r = s.resultat;
    if (!r) { probleme(sujet, `places vides : mission à ${humains} joueur(s) d'essai pas finie au bout de ${s.k()} ticks (graine ${graine})`); continue; }
    if (r.gagnant !== -1) probleme(sujet, `places vides : gagnant ${r.gagnant} (−1 attendu, jeu coopératif)`);
    if (!Array.isArray(r.scores) || r.scores.length !== cfg.ctl.length) probleme(sujet, `places vides : un score par camp attendu (${JSON.stringify(r.scores)})`);
    const nonFini = premierNonFini(s.instantane().etat);
    if (nonFini) probleme(sujet, `places vides : nombre non fini dans l'état à la fin (${nonFini})`);
    finies++; ticks += s.k(); score += (r.scores || []).reduce((a, b) => a + b, 0);
    raisons.set(r.raison || 'fin', (raisons.get(r.raison || 'fin') || 0) + 1);
  }
  if (finies) ok(`${sujet} : places vides — sans joueur, la partie finit seule (${sv.resultat ? sv.resultat.raison || 'fin' : '?'}, ${Math.round(sv.k() * tickMs / 1000)} s) ; ${finies} missions jouées par 1 à ${places} joueurs d'essai, toutes finies (${[...raisons].map(([k, v]) => `${k} × ${v}`).join(', ')}), ${Math.round(ticks / finies * tickMs / 1000)} s et ${Math.round(score / finies)} points en moyenne`);
  // 3. Variété des débuts de partie.
  const empreintes = new Set();
  for (let g = 1; g <= 6; g++) {
    const cfg = TR.configMode(sim, { mode, niveau: 3 }, 1, g);
    const sm = new TR.Simulation(sim, g * 104729, cfg);
    for (let k = 0; k < 600 && !sm.resultat; k++) sm.avancer([]);
    empreintes.add(TR.hacher(typeof sim.essais.variete === 'function' ? sim.essais.variete(sm.etat) : sm.instantane().etat));
  }
  if (empreintes.size < 5) probleme(sujet, 'places vides : les parties se ressemblent trop (débuts identiques)');
  else ok(`${sujet} : variété — ${empreintes.size} débuts de partie différents sur 6 graines`);
  return sim;
}

// Robots d'un jeu coopératif : la partie entre robots finit par une défaite (jamais d'équipe
// gagnante), les robots de niveau 3 vont plus loin que ceux de niveau 1, les débuts de partie varient.
// Jeu à rôles cachés (sim.essais.rolesCaches = true, ex. qui-a-jete-le-sort) : pour le moteur, tous les camps
// sont dans la même équipe (gagnant −1) et le camp qui gagne est dans fin().camp (0 ou 1). Comparer des scores
// par niveau n'a pas de sens (les robots jouent dans les deux camps). À la place : les parties entre robots
// finissent aux trois niveaux, avec un score par camp ; chacun des deux camps gagne au moins une fois ;
// les débuts de partie varient.
function rolesCaches(sim, sujet, mode) {
  const P = (sim.essais && sim.essais.parties) || 4;
  const limite = (sim.essais && sim.essais.ticksFin) || 60000;
  const tickMs = (sim.reglages && sim.reglages.tickMs) || TR.REGLAGES.tickMs;
  const gagnes = [0, 0], raisons = new Map();
  let finies = 0, ticks = 0;
  for (let niveau = 1; niveau <= 3; niveau++) for (let g = 1; g <= P; g++) {
    const cfg = TR.configMode(sim, { mode, niveau }, 1, g);
    cfg.ctl = cfg.ctl.map(() => niveau);
    const s = new TR.Simulation(sim, ((g + niveau * 31) * 2654435761) >>> 0, cfg);
    while (!s.resultat && s.k() < limite) s.avancer([]);
    const r = s.resultat;
    if (!r) { probleme(sujet, `rôles cachés, robots de niveau ${niveau} : la partie ne finit pas (${s.k()} ticks)`); continue; }
    if (r.gagnant !== -1) probleme(sujet, `rôles cachés : pas d'équipe gagnante pour le moteur (gagnant ${r.gagnant}, −1 attendu)`);
    if (r.camp !== 0 && r.camp !== 1) probleme(sujet, `rôles cachés : fin().camp doit dire quel camp gagne (0 ou 1), reçu ${JSON.stringify(r.camp)}`);
    else gagnes[r.camp]++;
    if (!Array.isArray(r.scores) || r.scores.length !== cfg.ctl.length) probleme(sujet, `rôles cachés : un score par camp attendu (${JSON.stringify(r.scores)})`);
    const nonFini = premierNonFini(s.instantane().etat);
    if (nonFini) probleme(sujet, `rôles cachés : nombre non fini dans l'état à la fin (${nonFini})`);
    finies++; ticks += s.k();
    raisons.set(r.raison || 'fin', (raisons.get(r.raison || 'fin') || 0) + 1);
  }
  if (finies && (!gagnes[0] || !gagnes[1])) probleme(sujet, `rôles cachés : un camp ne gagne jamais entre robots (camp 0 : ${gagnes[0]}, camp 1 : ${gagnes[1]} sur ${finies} parties)`);
  if (finies) ok(`${sujet} : rôles cachés — ${finies} parties entre robots (niveaux 1 à 3), toutes finies ; camp 0 : ${gagnes[0]}, camp 1 : ${gagnes[1]} (${[...raisons].map(([k, v]) => `${k} × ${v}`).join(', ')}) ; ${Math.round(ticks / finies * tickMs / 1000)} s en moyenne`);
  const empreintes = new Set();
  for (let g = 1; g <= 6; g++) {
    const cfg = TR.configMode(sim, { mode, niveau: 3 }, 1, g);
    cfg.ctl = cfg.ctl.map(() => 3);
    const sm = new TR.Simulation(sim, g * 104729, cfg);
    for (let k = 0; k < 600 && !sm.resultat; k++) sm.avancer([]);
    empreintes.add(TR.hacher(typeof sim.essais.variete === 'function' ? sim.essais.variete(sm.etat) : sm.instantane().etat));
  }
  if (empreintes.size < 5) probleme(sujet, 'rôles cachés : les parties se ressemblent trop (débuts identiques)');
  else ok(`${sujet} : variété — ${empreintes.size} débuts de partie différents sur 6 graines`);
  return sim;
}

function robotsCooperatifs(sim, sujet, mode) {
  if (sim.essais && sim.essais.placesVides === true) return placesVides(sim, sujet, mode);
  if (sim.essais && sim.essais.rolesCaches === true) return rolesCaches(sim, sujet, mode);
  const P = (sim.essais && sim.essais.parties) || 4;
  const limite = (sim.essais && sim.essais.ticksFin) || 60000;
  const tickMs = (sim.reglages && sim.reglages.tickMs) || TR.REGLAGES.tickMs;
  const mesurer = (niveau) => {
    let score = 0, ticks = 0, vagues = 0, finies = 0;
    for (let g = 1; g <= P; g++) {
      const cfg = TR.configMode(sim, { mode, niveau }, 1, g);
      cfg.ctl = cfg.ctl.map(() => niveau);
      const s = new TR.Simulation(sim, (g * 2654435761) >>> 0, cfg);
      while (!s.resultat && s.k() < limite) s.avancer([]);
      const r = s.resultat;
      if (!r) { probleme(sujet, `robots de niveau ${niveau} : la partie ne finit pas (${s.k()} ticks)`); continue; }
      if (r.gagnant !== -1) probleme(sujet, `robots de niveau ${niveau} : jeu coopératif, la partie doit finir par une défaite sans équipe gagnante (gagnant ${r.gagnant})`);
      if (!Array.isArray(r.scores) || r.scores.length !== cfg.ctl.length) probleme(sujet, `robots de niveau ${niveau} : un score par camp attendu (${JSON.stringify(r.scores)})`);
      const nonFini = premierNonFini(s.instantane().etat);
      if (nonFini) probleme(sujet, `robots de niveau ${niveau} : nombre non fini dans l'état à la fin (${nonFini})`);
      finies++; ticks += s.k(); vagues += Number.isFinite(r.vague) ? r.vague : 0;
      score += (r.scores || []).reduce((a, b) => a + b, 0);
    }
    return { score: finies ? score / finies : 0, secondes: finies ? ticks / finies * tickMs / 1000 : 0, vague: finies ? vagues / finies : 0 };
  };
  const n1 = mesurer(1), n2 = mesurer(2), n3 = mesurer(3);
  if (!(n3.score > n1.score)) probleme(sujet, `robots : ceux de niveau 3 ne vont pas plus loin que ceux de niveau 1 (scores ${Math.round(n3.score)} / ${Math.round(n1.score)})`);
  if (!(n2.score >= n1.score)) probleme(sujet, `robots : ceux de niveau 2 font moins bien que ceux de niveau 1 (scores ${Math.round(n2.score)} / ${Math.round(n1.score)})`);
  const texte = (n) => `${Math.round(n.score)} points${n.vague ? `, vague ${n.vague.toFixed(1)}` : ''}, ${Math.round(n.secondes)} s`;
  ok(`${sujet} : robots coéquipiers — la partie entre robots finit par une défaite ; niveau 1 : ${texte(n1)} ; niveau 2 : ${texte(n2)} ; niveau 3 : ${texte(n3)} (moyennes de ${P} parties)`);
  const empreintes = new Set();
  for (let g = 1; g <= 6; g++) {
    const cfg = TR.configMode(sim, { mode, niveau: 3 }, 1, g);
    cfg.ctl = cfg.ctl.map(() => 3);
    const sm = new TR.Simulation(sim, g * 104729, cfg);
    for (let k = 0; k < 600 && !sm.resultat; k++) sm.avancer([]);
    empreintes.add(TR.hacher(typeof sim.essais.variete === 'function' ? sim.essais.variete(sm.etat) : sm.instantane().etat));
  }
  if (empreintes.size < 5) probleme(sujet, 'robots : les parties se ressemblent trop (débuts identiques)');
  else ok(`${sujet} : variété — ${empreintes.size} débuts de partie différents sur 6 graines`);
  return sim;
}

// Modes à plusieurs (sim.modes) : configuration des places, partie où chaque vrai joueur donne des
// ordres (un joueur part en cours de route : robot), rejeu et reprise depuis un instantané ; puis,
// sauf --rapide, une partie entre robots jusqu'au bout dans chaque mode (elle finit, gagnant valide).
// Les ordres viennent d'un hasard à graine : même jeu, même verdict, sur toutes les machines. Une partie
// peut finir avant le départ du joueur (qui-a-jete-le-sort : le chef d'essai règle le salon au hasard, peu
// de tâches = partie gagnée en 15 à 30 s) : elle est alors rejouée avec d'autres ordres, ESSAIS_DEPART fois
// au plus, pour que le départ soit toujours vraiment joué et contrôlé.
const TICK_DEPART = 300, ESSAIS_DEPART = 10;
function testerModes(sim, sujet) {
  if (!sim.modes) return;
  const lignes = [];
  const cartes = Array.isArray(sim.cartes) ? sim.cartes : [];
  for (const [i, id] of Object.keys(sim.modes).entries()) {
    const m = sim.modes[id], robots = m.robots || [];
    const places = TR.placesHumaines(sim, id);
    const graine = (0x5EED + i * 7919) >>> 0;
    const cfg = TR.configMode(sim, { mode: id, carte: cartes[i % Math.max(1, cartes.length)], niveau: 2 }, places.length, graine);
    if (cfg.mode !== id || cfg.camps !== m.equipes.length || cfg.ctl.length !== m.equipes.length) { probleme(sujet, `mode ${id} : configuration ${JSON.stringify(cfg)}`); continue; }
    if (robots.some((c) => cfg.ctl[c] === 0) || places.some((c) => cfg.ctl[c] !== 0)) probleme(sujet, `mode ${id} : places des robots et des joueurs mal réparties (${cfg.ctl})`);
    if (cartes.length && cfg.carte !== cartes[i % cartes.length]) probleme(sujet, `mode ${id} : carte choisie non gardée (${cfg.carte})`);
    const seul = TR.configMode(sim, { mode: id, niveau: 3 }, 1, graine);
    if (seul.ctl[0] !== 0 || seul.ctl.filter((x) => x === 0).length !== 1 || (cartes.length && !cartes.includes(seul.carte))) probleme(sujet, `mode ${id} : partie seul contre les robots mal configurée (${JSON.stringify(seul)})`);
    const deux = TR.configMode(sim, { mode: id, niveau: 1 }, 2, graine);
    if (deux.ctl.filter((x) => x === 0).length !== 2 || deux.ctl[places[1]] !== 0) probleme(sujet, `mode ${id} : partie à deux joueurs mal configurée (${deux.ctl})`);
    const camps = new TR.Simulation(sim, graine, cfg).etat.ctl.length;
    if (camps !== m.equipes.length) { probleme(sujet, `mode ${id} : ${camps} camps dans l'état (${m.equipes.length} attendus)`); continue; }
    const N = RAPIDE ? 600 : 2400;
    let s, journal, ms, parti, graineOrdres, essai = 0;
    do {
      graineOrdres = ((graine ^ 0x9e3779b9) + essai * 104729) >>> 0;
      const hasard = hasardGraine(graineOrdres);
      s = new TR.Simulation(sim, graine, cfg);
      const cad = new TR.Cadenceur({ camps: cfg.camps, systeme: sim.camps, delai: s.r.delaiEntree, depart: 0, envoyer: () => {} });
      const seqs = {};
      journal = []; ms = 0; parti = false;
      for (let k = 0; k < N && !s.resultat; k++) {
        if (k % 7 === 0) for (const c of places) for (const o of ordresHumains(sim, s.etat, c, () => hasard(1000000) / 1000000)) cad.recevoir(c, (seqs[c] = (seqs[c] || 0) + 1), o);
        if (k === TICK_DEPART && places.length > 1) { cad.controle(places[1], 2); parti = true; }     // un joueur part : le robot prend sa place
        const p = cad.pas();
        journal.push([p.k, p.o]);
        const t0 = performance.now();
        s.avancer(p.o);
        ms += performance.now() - t0;
      }
      essai++;
    } while (places.length > 1 && !parti && essai < ESSAIS_DEPART);
    if (places.length > 1 && !parti) probleme(sujet, `mode ${id} : départ d'un joueur non contrôlé, la partie finit avant le tick ${TICK_DEPART} dans les ${ESSAIS_DEPART} essais (dernière : ${journal.length} ticks)`);
    else if (places.length > 1 && s.etat.ctl[places[1]] !== 2) probleme(sujet, `mode ${id} : le camp du joueur parti n'est pas passé au robot (graine ${graine}, ordres ${graineOrdres})`);
    const a = TR.rejouer(sim, graine, cfg, journal);
    if (a.hachage() !== s.hachage()) { probleme(sujet, `mode ${id} : rejeu différent`); continue; }
    const milieu = Math.floor(journal.length / 2);
    const c = TR.rejouer(sim, graine, cfg, journal.slice(0, milieu));
    const d = new TR.Simulation(sim, 1, cfg);
    d.restaurer(JSON.parse(JSON.stringify(c.instantane())));
    for (const [, o] of journal.slice(milieu)) d.avancer(o);
    if (d.hachage() !== s.hachage()) { probleme(sujet, `mode ${id} : reprise depuis un instantané différente`); continue; }
    const taille = JSON.stringify(s.instantane()).length;
    lignes.push(`${id} (${m.equipes.length} camps, ${places.length} joueurs) ${journal.length} ticks à ${(ms / journal.length).toFixed(2)} ms, instantané ${Math.round(taille / 1000)} Ko`);
  }
  ok(`${sujet} : modes — ${lignes.join(' ; ')} ; rejeu et reprise identiques`);
  // Plusieurs parties dans la même mémoire (un Durable Object, ou des parties voisines sur le même
  // serveur) : deux modes joués en alternance, tick par tick, donnent le même état que joués seuls.
  const ids = Object.keys(sim.modes);
  const [m1, m2] = [ids[0], ids.find((k) => sim.modes[k].equipes.length !== sim.modes[ids[0]].equipes.length) || ids[1] || ids[0]];
  const cfg1 = TR.configMode(sim, { mode: m1, niveau: 2 }, 1, 111), cfg2 = TR.configMode(sim, { mode: m2, niveau: 2 }, 1, 222);
  cfg1.ctl = cfg1.ctl.map(() => 2); cfg2.ctl = cfg2.ctl.map(() => 3);
  const seule = (cfg, g) => { const s = new TR.Simulation(sim, g, cfg); for (let k = 0; k < 600 && !s.resultat; k++) s.avancer([]); return s.hachage(); };
  const h1 = seule(cfg1, 111), h2 = seule(cfg2, 222);
  const a = new TR.Simulation(sim, 111, cfg1), b = new TR.Simulation(sim, 222, cfg2);
  for (let k = 0; k < 600; k++) { if (!a.resultat) a.avancer([]); if (!b.resultat) b.avancer([]); }
  if (a.hachage() !== h1 || b.hachage() !== h2) probleme(sujet, `deux parties (${m1}, ${m2}) jouées en alternance dans la même mémoire ne donnent pas le même état que seules (état partagé entre parties dans jel-sim ?)`);
  else ok(`${sujet} : deux parties de modes différents (${m1}, ${m2}) jouées en alternance dans la même mémoire : mêmes états que seules`);
  if (RAPIDE) return;
  const fins = [];
  for (const [i, id] of Object.keys(sim.modes).entries()) {
    const m = sim.modes[id];
    const cfg = TR.configMode(sim, { mode: id, niveau: 2 }, 1, 4000 + i);
    cfg.ctl = cfg.ctl.map(() => 2);
    const s = new TR.Simulation(sim, 4000 + i, cfg);
    const t0 = performance.now();
    while (!s.resultat && s.k() < ((sim.essais && sim.essais.ticksFin) || 20000)) s.avancer([]);
    const r = s.resultat;
    if (!r) { probleme(sujet, `mode ${id} : la partie entre robots ne finit pas (${s.k()} ticks)`); continue; }
    if (r.gagnant !== -1 && !m.equipes.includes(r.gagnant)) probleme(sujet, `mode ${id} : gagnant ${r.gagnant} (équipes ${m.equipes})`);
    if (Array.isArray(r.scores) && r.scores.length !== m.equipes.length) probleme(sujet, `mode ${id} : ${r.scores.length} scores pour ${m.equipes.length} camps`);
    fins.push(`${id} ${Math.round(s.k() * ((sim.reglages && sim.reglages.tickMs) || 100) / 1000)} s (${r.raison || 'fin'}, équipe ${r.gagnant}, ${Math.round(performance.now() - t0)} ms de calcul)`);
  }
  ok(`${sujet} : parties entre robots jusqu'au bout — ${fins.join(' ; ')}`);
}

// Une partie dont le journal est rejoué deux fois et depuis un instantané. Renvoie son nombre de ticks.
// coop : jeu coopératif — tous les vrais joueurs de la configuration donnent des ordres ; l'un d'eux
// part au tick 1 500 (robot à sa place) et revient au tick 2 500.
function partieJournal(sim, sujet, graine, config, coop = false) {
  const s = new TR.Simulation(sim, graine, config);
  const cad = new TR.Cadenceur({ camps: coop ? s.etat.ctl.length : sim.camps, systeme: sim.camps, delai: s.r.delaiEntree, depart: 0, envoyer: () => {} });
  const alea = Math.random;
  let seq = 0, flottant = null;
  const journal = [];
  const humains = coop ? s.etat.ctl.map((v, c) => (v === 0 ? c : -1)).filter((c) => c >= 0) : [0];
  const partant = coop ? humains.at(-1) : 1;
  for (let k = 0; k < 6000 && !s.resultat; k++) {
    if (k % 7 === 0) for (const c of humains) { if (s.etat.ctl[c] === 0) for (const o of ordresHumains(sim, s.etat, c, alea)) cad.recevoir(c, ++seq, o); }
    if (k === 1500 && !coop) cad.controle(1, 3);     // le camp 1 change de robot en cours de partie
    if (k === 1500 && coop && humains.length > 1) cad.controle(partant, 2);   // un joueur part : robot à sa place
    if (k === 2500 && coop && humains.length > 1) cad.controle(partant, 0);   // il revient
    if (k % 13 === 0) cad.recevoir(0, ++seq, [9, 9999, 0, 0]); // ordre invalide : ignoré
    const paquet = cad.pas();
    journal.push([paquet.k, paquet.o]);
    s.avancer(paquet.o);
    if (!flottant && (!sim.flottants || k % 500 === 0)) flottant = sim.flottants ? premierNonFini(s.instantane().etat) : TR.premierFlottant(s.etat);
  }
  if (flottant) probleme(sujet, sim.flottants ? `nombre non fini dans l'état : ${flottant}` : `état non entier : ${flottant}`);
  if (sim.exporter) {
    const exp = s.instantane().etat;
    if (Array.isArray(exp.inconnus) && exp.inconnus.length) probleme(sujet, `instantané : champs de l'état non exportés (${exp.inconnus.join(', ')})`);
    const texte = JSON.stringify(s.instantane());
    const t = new TR.Simulation(sim, 1, config);
    t.restaurer(JSON.parse(texte));
    if (JSON.stringify(t.instantane()) !== texte) probleme(sujet, 'instantané : exporter(importer(x)) ne redonne pas x');
    else if (t.hachage() !== s.hachage()) probleme(sujet, 'instantané : l\'état rebâti n\'a pas la même empreinte');
  }
  const ordres = journal.reduce((n, x) => n + x[1].length, 0);
  const a = TR.rejouer(sim, graine, config, journal), b = TR.rejouer(sim, graine, config, journal);
  const ha = a.hachage(), hb = b.hachage(), hs = s.hachage();
  if (ha !== hb || ha !== hs) probleme(sujet, `déterminisme : rejeu différent (${hs} / ${ha} / ${hb})`);
  else ok(`${sujet} : ${journal.length} ticks, ${ordres} ordres, rejoué deux fois → hachage final identique ${ha}`);
  const controles = a.hashes.every(([k, h]) => b.hashDe(k) === h);
  if (!controles) probleme(sujet, 'déterminisme : hachages des ticks de contrôle différents');
  // Depuis un instantané (reprise) : même état à la fin.
  const milieu = Math.floor(journal.length / 2);
  const c = TR.rejouer(sim, graine, config, journal.slice(0, milieu));
  const snap = c.instantane();
  const d = new TR.Simulation(sim, 1, config);
  d.restaurer(JSON.parse(JSON.stringify(snap)));
  for (const [, o] of journal.slice(milieu)) d.avancer(o);
  if (d.hachage() !== ha) probleme(sujet, 'reprise : rejouer depuis un instantané ne donne pas le même état');
  else ok(`${sujet} : reprise depuis l'instantané du tick ${snap.k} → même état final`);
  return journal.length;
}

// Robots : forces, variété, équité.
function robots(sim, sujet) {
  const duel = (n1, n2, parties) => {
    let gagne = 0, duree = 0;
    for (let g = 1; g <= parties; g++) for (const sens of [0, 1]) {
      const sm = new TR.Simulation(sim, (g * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [n2, n1] : [n1, n2] });
      while (!sm.resultat) sm.avancer([]);
      if (sm.resultat.gagnant === (sens ? 1 : 0)) gagne++;
      duree += sm.k();
    }
    return { taux: gagne / (2 * parties), duree: duree / (2 * parties) / 10 };
  };
  // Un jeu long (stratégie) réduit le nombre de parties : sim.essais.parties, sim.essais.equite.
  const P = (sim.essais && sim.essais.parties) || 40;
  const d31 = duel(3, 1, P), d21 = duel(2, 1, P), d32 = duel(3, 2, P);
  if (d31.taux < 0.8) probleme(sujet, `robots : le difficile ne bat le facile que ${Math.round(d31.taux * 100)} % du temps (80 % attendus)`);
  if (d21.taux < 0.65) probleme(sujet, `robots : le moyen ne bat le facile que ${Math.round(d21.taux * 100)} % du temps (65 % attendus)`);
  if (d32.taux < 0.5) probleme(sujet, `robots : le difficile perd plus souvent qu'il ne gagne contre le moyen (${Math.round(d32.taux * 100)} %)`);
  ok(`${sujet} : robots — difficile contre facile ${Math.round(d31.taux * 100)} %, moyen contre facile ${Math.round(d21.taux * 100)} %, difficile contre moyen ${Math.round(d32.taux * 100)} % (parties de ${Math.round(d31.duree)} à ${Math.round(d32.duree)} s)`);
  let c0 = 0;
  const N = (sim.essais && sim.essais.equite) || 100;
  for (let g = 1; g <= N; g++) { const sm = new TR.Simulation(sim, g * 7 + 1, { ligne: 1, ctl: [2, 2] }); while (!sm.resultat) sm.avancer([]); if (sm.resultat.gagnant === 0) c0++; }
  if (c0 < N * 0.35 || c0 > N * 0.65) probleme(sujet, `équité : le camp 0 gagne ${c0} parties sur ${N} entre robots égaux`);
  else ok(`${sujet} : équité des camps — le camp 0 gagne ${c0} parties sur ${N} entre deux robots moyens`);
  const empreintes = new Set();
  for (let g = 1; g <= 6; g++) {
    const sm = new TR.Simulation(sim, g * 104729, { ligne: 1, ctl: [3, 3] });
    for (let k = 0; k < 600 && !sm.resultat; k++) sm.avancer([]);
    empreintes.add(sim.essais && typeof sim.essais.variete === 'function' ? TR.hacher(sim.essais.variete(sm.etat)) : TR.hacher(sm.etat.f.map((f) => [f.c, f.a])) + sm.etat.pl.length);
  }
  if (empreintes.size < 5) probleme(sujet, 'robots : les parties se ressemblent trop (cartes ou coups identiques)');
  else ok(`${sujet} : variété — ${empreintes.size} débuts de partie différents sur 6 graines`);
  return sim;
}

// --------------------------------------------------------------------------
// Client simulé (Node) : la partie d'un appareil en mode relayé, sans navigateur.
// Il joue les paquets dans l'ordre, demande l'état s'il en manque, envoie ses
// ordres (ceux d'un robot moyen) et un hachage tous les 50 ticks.
// --------------------------------------------------------------------------

class ClientSimule {
  constructor({ sim, envoyer, nom, paisible = false }) {
    this.sim = sim; this.envoyer = envoyer; this.nom = nom; this.paisible = paisible;
    this.s = null; this.camp = 0; this.seq = 0; this.file = []; this.hashes = new Map();
    this.modes = []; this.refus = null; this.fin = null; this.snaps = 0; this.attendSnap = false;
    this.ordres = 0; this.hasard = Math.random; this.ctl = []; this.reseau = [];
  }
  trouve(m) { this.camp = m.camp; this.graine = m.graine; this.config = m.config; this.humains = m.humains; this.s = new TR.Simulation(this.sim, m.graine, m.config); }
  recevoir(m) {
    if (m.t === 'mode') this.modes.push(m.mode);
    else if (m.t === 'reseau') this.reseau.push(m);
    else if (m.t === 'refus') this.refus = m.raison;
    else if (m.t === 'fin') this.fin = m.resultat || 'duree';
    else if (m.t === 'snap') { this.snaps++; this.s.restaurer(m.snap); this.attendSnap = false; this.file = this.file.filter((p) => p.k > m.snap.k); this.jouer(); }
    else if (m.t === 'k') { this.file.push(m); this.jouer(); }
  }
  jouer() {
    if (!this.s) return;
    this.file.sort((a, b) => a.k - b.k);
    while (this.file.length && this.file[0].k <= this.s.k()) this.file.shift();
    while (this.file.length && this.file[0].k === this.s.k() + 1) {
      const p = this.file.shift();
      const h = this.s.avancer(p.o);
      this.ctl = this.s.etat.ctl.slice();
      if (h) { this.hashes.set(p.k, h); this.envoyer({ t: 'h', k: p.k, h }); }
      if (p.k % 9 === (this.camp * 4) % 9 && !this.s.resultat && this.s.etat.ctl[this.camp] === 0) {
        for (const o of ordresHumains(this.sim, this.s.etat, this.camp, this.hasard, this.paisible)) { this.ordres++; this.envoyer({ t: 'o', seq: ++this.seq, o }); }
      }
    }
    if (this.file.length && !this.attendSnap) { this.attendSnap = true; this.envoyer({ t: 'reprise', depuis: this.s.k() }); }
  }
  k() { return this.s ? this.s.k() : 0; }
}

// Écarts de hachage entre deux clients (aux ticks calculés par les deux).
function ecarts(a, b) {
  let communs = 0, diff = 0;
  for (const [k, h] of a.hashes) if (b.hashes.has(k)) { communs++; if (b.hashes.get(k) !== h) diff++; }
  return { communs, diff };
}

// --------------------------------------------------------------------------
// 2. Worker avec de faux Durable Objects
// --------------------------------------------------------------------------

class FausseReponse {
  constructor(corps = null, init = {}) {
    this.status = init.status ?? 200; this.ok = this.status >= 200 && this.status < 300;
    this.webSocket = init.webSocket ?? null; this.corps = corps;
  }
  async json() { return JSON.parse(this.corps); }
  async text() { return String(this.corps ?? ''); }
}
class FausseRequete {
  constructor(entree, init = {}) {
    if (entree instanceof FausseRequete) { this.url = String(entree.url); this.entetes = new Map(entree.entetes); this.corps = entree.corps; }
    else { this.url = String(entree); this.entetes = new Map(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v])); this.corps = init.body ?? null; }
    if (init instanceof FausseRequete) { this.entetes = new Map(init.entetes); this.corps = init.corps; }
    this.headers = { get: (n) => this.entetes.get(n.toLowerCase()) ?? null };
  }
  async json() { return JSON.parse(this.corps); }
}
// Une connexion : côté serveur (Durable Object) et côté client (test).
class FausseSocket {
  constructor() { this.fermee = false; this.attache = null; this.autre = null; this.tags = []; this.ecoute = null; this.objet = null; this.enAttente = []; }
  // Côté client : les messages arrivés avant que le test écoute sont gardés.
  get surMessage() { return this.ecoute; }
  set surMessage(f) { this.ecoute = f; const l = this.enAttente.splice(0); for (const t of l) f(t); }
  send(texte) {
    if (this.fermee) throw new Error('fermée');
    const autre = this.autre;
    // Comme un vrai WebSocket, un message envoyé juste avant la fermeture arrive quand même.
    if (autre.objet) queueMicrotask(() => autre.objet.webSocketMessage(autre, texte));
    else queueMicrotask(() => { if (autre.ecoute) autre.ecoute(texte); else autre.enAttente.push(texte); });
  }
  close() {
    if (this.fermee) return;
    this.fermee = true;
    const autre = this.autre;
    if (autre && !autre.fermee) { autre.fermee = true; if (autre.objet) queueMicrotask(() => autre.objet.webSocketClose?.(autre, 1000)); }
  }
  serializeAttachment(x) { this.attache = JSON.parse(JSON.stringify(x)); }
  deserializeAttachment() { return this.attache; }
}

function fauxEtat() {
  const donnees = new Map(), sockets = [];
  const e = {
    alarme: null, sockets,
    storage: {
      get: async (k) => copie(donnees.get(k) ?? null) ?? undefined,
      put: async (k, v) => { donnees.set(k, copie(v)); },
      deleteAll: async () => { donnees.clear(); },
      setAlarm: async (t) => { e.alarme = t; },
      getAlarm: async () => e.alarme,
      deleteAlarm: async () => { e.alarme = null; },
    },
    acceptWebSocket(ws, tags) { ws.tags = tags; sockets.push(ws); },
    getWebSockets(tag) { return sockets.filter((ws) => !ws.fermee && (!tag || ws.tags.includes(tag))); },
    setWebSocketAutoResponse() {},
  };
  return e;
}

async function monterWorker(jeuxTR, envPlus = {}) {
  globalThis.Response = FausseReponse;
  globalThis.Request = FausseRequete;
  globalThis.WebSocketPair = function () { const c = new FausseSocket(), s = new FausseSocket(); c.autre = s; s.autre = c; this[0] = c; this[1] = s; };
  const jeux = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'jeux.js')).href);
  for (const [id, fiche] of Object.entries(jeuxTR)) jeux.JEUX_TR[id] = fiche;
  const worker = (await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'index.js')).href)).default;
  const { Rencontre } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'temps-reel', 'rencontre.js')).href);
  const { Duel } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'temps-reel', 'duel.js')).href);
  const { Budget } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'temps-reel', 'budget.js')).href);
  const objets = {};
  const env = { ...envPlus };
  for (const [nom, Classe] of [['RENCONTRE', Rencontre], ['DUEL', Duel], ['BUDGET', Budget]]) {
    objets[nom] = new Map();
    env[nom] = {
      idFromName: (n) => n,
      get: (n) => ({
        fetch: async (entree, init) => {
          if (!objets[nom].has(n)) { const etat = fauxEtat(); const o = new Classe(etat, env); o.etatFaux = etat; objets[nom].set(n, o); }
          const o = objets[nom].get(n);
          const req = entree instanceof FausseRequete ? entree : new FausseRequete(entree, init);
          const rep = await o.fetch(req);
          if (rep.webSocket) {
            // Côté serveur de la paire : relié à l'objet (ses messages arrivent dans webSocketMessage).
            for (const ws of o.etatFaux.sockets) if (!ws.objet) ws.objet = o;
          }
          return rep;
        },
      }),
    };
  }
  const origine = 'https://freemicrogames.com';
  // Ouvre une connexion /tr/… et renvoie la socket du client (null si refusée, avec le statut).
  const ouvrir = async (chemin, entetes = {}) => {
    const rep = await worker.fetch(new FausseRequete(`https://multi.freemicrogames.com${chemin}`, { headers: { Upgrade: 'websocket', Origin: origine, ...entetes } }), env);
    return { statut: rep.status, ws: rep.webSocket };
  };
  return { worker, env, objets, ouvrir };
}

// Un appareil de test : recherche puis duel, en relais (aucun WebRTC dans Node).
async function appareil(W, jeu, empreinteSim, sim, { mode = 'relais', choix = {} } = {}) {
  const client = new ClientSimule({ sim, envoyer: (m) => client.duel && !client.duel.fermee && client.duel.send(JSON.stringify(m)) });
  client.attentes = [];
  const params = Object.entries(choix).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
  const r = await W.ouvrir(`/tr/ws?jeu=${jeu}&sim=${empreinteSim}&proto=${TR.PROTOCOLE}${params}`);
  if (r.statut !== 101) throw new Error(`recherche refusée (${r.statut})`);
  client.recherche = r.ws;
  client.trouvee = new Promise((ok) => {
    r.ws.surMessage = (t) => {
      const m = JSON.parse(t);
      if (m.t === 'attente') { client.attentes.push(m.n); client.max = m.max; client.salle = m; client.derniereAttente = m; }
      if (m.t === 'trouve') { client.infos = m; ok(m); }
      if (m.t === 'refus') { client.refusRecherche = m.raison; ok(null); }
    };
  });
  client.lier = async () => {
    const m = await client.trouvee;
    if (!m) return false;
    client.trouve(m);
    const d = await W.ouvrir(`/tr/duel?nom=${encodeURIComponent(m.duel)}&jeton=${m.jeton}`);
    if (d.statut !== 101) throw new Error(`duel refusé (${d.statut})`);
    client.duel = d.ws;
    d.ws.surMessage = (t) => client.recevoir(JSON.parse(t));
    await attendre(5);
    client.envoyer({ t: mode === 'p2p' ? 'p2p' : 'relais' });
    await attendre(5);
    client.envoyer({ t: 'pret' });
    return true;
  };
  return client;
}

// Ordres groupés du lanceur en relais (creerLot de public/temps-reel/lanceur.js), avec une fausse horloge.
function testerLots() {
  const sujet = 'ordres groupés du lanceur';
  let t = 0, prochain = 1;
  const minuteurs = new Map();
  const avancer = (fin) => {
    for (;;) {
      const [id, m] = [...minuteurs].sort((x, y) => x[1].quand - y[1].quand)[0] || [];
      if (!m || m.quand > fin) break;
      t = m.quand; minuteurs.delete(id); m.f();
    }
    t = fin;
  };
  const monter = (annonce) => {
    const x = { messages: [] };
    minuteurs.clear();
    x.lot = creerLot({ envoyer: (m) => x.messages.push({ t, m }), maintenant: () => t, armer: (f, ms) => { minuteurs.set(prochain, { f, quand: t + ms }); return prochain++; }, desarmer: (id) => minuteurs.delete(id) });
    x.rythme = x.lot.rythme(annonce);
    x.ordres = () => x.messages.flatMap(({ m }) => (m.t === 'ol' ? m.l : [[m.seq, m.o]]));
    return x;
  };
  const avant = problemes;
  // Rythme annoncé par le serveur : absent ou illisible → 100 ms (Worker d'avant), sinon entre 50 et 100.
  const rythmes = [undefined, null, '50', 50.5, 50, 80, 10, 0, 5000].map((a) => monter(a).rythme);
  if (rythmes.join() !== '100,100,100,100,50,80,50,50,100') probleme(sujet, `rythmes retenus : ${rythmes}`);
  // Un ordre isolé part aussitôt ; deux ordres de la même image partent ensemble.
  let x = monter(50);
  avancer(t + 1000);
  let depart = t;
  x.lot.ajouter(1, [1, 0]); avancer(t + 1); x.lot.ajouter(2, [2]); avancer(t + 500);
  if (x.messages.length !== 1 || x.messages[0].m.t !== 'ol' || x.messages[0].t - depart > 5) probleme(sujet, `deux ordres de la même image : ${JSON.stringify(x.messages)}`);
  depart = t; x.lot.ajouter(3, [1, 1]); avancer(t + 500);
  if (x.messages.length !== 2 || x.messages[1].m.t !== 'o' || x.messages[1].t - depart > 5) probleme(sujet, `ordre isolé : ${JSON.stringify(x.messages.slice(1))}`);
  // 10 s d'ordres sans arrêt (un toutes les 7 ms) : débit borné, chaque ordre une fois et dans l'ordre, attente bornée.
  const debits = [];
  for (const annonce of [50, undefined]) {
    x = monter(annonce); avancer(t + 1000); depart = t;
    let seq = 0, pire = 0;
    const donnes = [];
    while (t < depart + 10000) { donnes[++seq] = t; x.lot.ajouter(seq, [1, seq, 0]); avancer(t + 7); }
    avancer(t + 200);
    for (const { t: quand, m } of x.messages) for (const [s] of m.t === 'ol' ? m.l : [[m.seq]]) pire = Math.max(pire, quand - donnes[s]);
    const ecartMin = Math.min(...x.messages.slice(1).map((m, i) => m.t - x.messages[i].t));
    if (x.ordres().map((o) => o[0]).join() !== Array.from({ length: seq }, (_, i) => i + 1).join()) probleme(sujet, `ordres perdus, doublés ou mélangés (rythme ${x.rythme})`);
    if (x.messages.length > 10000 / x.rythme + 3 || ecartMin < x.rythme || pire > x.rythme) probleme(sujet, `rythme ${x.rythme} : ${x.messages.length} messages en 10 s, ${ecartMin} ms au moins entre deux, attente de ${pire} ms au plus`);
    debits.push(`${x.messages.length} messages en 10 s à ${x.rythme} ms`);
  }
  // Gros ordres : plusieurs messages, chacun sous la limite du Duel ; « oublier » n'envoie plus rien.
  x = monter(50); avancer(t + 1000);
  for (let i = 1; i <= 12; i++) x.lot.ajouter(i, [1, ...Array(150).fill(123)]);
  for (let i = 13; i <= 90; i++) x.lot.ajouter(i, [2]);
  avancer(t + 200);
  if (x.ordres().length !== 90 || x.messages.some(({ m }) => JSON.stringify(m).length > 2500 || (m.l && m.l.length > 60))) probleme(sujet, `gros ordres : ${x.messages.map(({ m }) => JSON.stringify(m).length)}`);
  const n = x.messages.length;
  x.lot.ajouter(91, [2]); x.lot.oublier(); avancer(t + 500);
  if (x.messages.length !== n) probleme(sujet, 'un lot oublié est parti quand même');
  if (problemes === avant) ok(`${sujet} : ordre isolé envoyé en 5 ms au plus, ordres d'une même image réunis, ${debits.join(', ')} (serveur sans annonce : 100 ms)`);
}

// Débit accepté par le Duel : le rythme annoncé, plus une coupure de 3 s qui arrive d'un coup ; au-delà, déconnexion.
async function testerDebit(jeux, id) {
  const fiches = fichesDe(jeux);
  const sujet = `Worker (débit, ${id})`;
  const { sim, empreinte } = fiches[id];
  const W = await monterWorker(fiches);
  const lancee = reunionLancee(sim);
  const a = await appareil(W, id, empreinte, sim), b = await appareil(W, id, empreinte, sim);
  await attendre(30);
  if (lancee) b.recherche.send(JSON.stringify({ t: 'lancer' }));
  const m = await a.trouvee;
  if (!m || !(await b.trouvee)) { probleme(sujet, 'partie non trouvée'); return; }
  const recus = [];
  const d = await W.ouvrir(`/tr/duel?nom=${encodeURIComponent(m.duel)}&jeton=${m.jeton}`);
  d.ws.surMessage = (t) => recus.push(JSON.parse(t));
  await attendre(20);
  const bienvenue = recus.find((x) => x.t === 'bienvenue');
  const lotMs = bienvenue && bienvenue.lotMs;
  if (!bienvenue || bienvenue.lots !== true || !Number.isInteger(lotMs) || lotMs < 50 || lotMs > 100) { probleme(sujet, `« bienvenue » : ${JSON.stringify(bienvenue)}`); return; }
  // En 10 s : ordres au rythme annoncé, 3 s de plus (coupure du réseau, MUET_RELAIS_MS du lanceur), un hachage par seconde.
  const permis = Math.ceil(13000 / lotMs) + 13;
  let seq = 0;
  for (let i = 0; i < permis; i++) d.ws.send(JSON.stringify({ t: 'ol', l: [[++seq, [1, 0]], [++seq, [1, 0]]] }));
  await attendre(100);
  if (d.ws.fermee) { probleme(sujet, `connexion fermée après ${permis} messages en 10 s au rythme annoncé (${lotMs} ms)`); return; }
  for (let i = 0; i < 400 && !d.ws.fermee; i++) { try { d.ws.send(JSON.stringify({ t: 'ol', l: [[++seq, [1, 0]]] })); } catch { break; } if (i % 50 === 0) await attendre(1); }
  await attendre(100);
  if (!d.ws.fermee) probleme(sujet, `${permis + 400} messages en 10 s acceptés : plus aucune limite de débit`);
  else ok(`débit : un message d'ordres toutes les ${lotMs} ms annoncé, ${permis} messages en 10 s acceptés, déconnexion bien au-delà`);
  a.recherche.close(); b.recherche.close();
}

// Fiches des jeux pour le faux Worker (comme multijoueur/src/jeux.js).
function fichesDe(jeux) {
  const fiches = {};
  for (const j of jeux) fiches[j.id] = { empreinte: createHash('sha256').update(j.texte).digest('hex'), sim: chargerSim(j.texte) };
  return fiches;
}

async function testerWorker(jeux, id) {
  const sujet = `Worker (faux Durable Objects, ${id})`;
  const fiches = fichesDe(jeux);
  const { empreinte, sim } = fiches[id];
  const W = await monterWorker(fiches, { BUDGET_RELAIS_GOS: '600' });
  // Mode par défaut à plus de 2 places : le second joueur lance la partie (sinon elle part d'elle-même).
  const lance = reunionLancee(sim);
  const lancerSiBesoin = async (y) => { if (lance) { await attendre(20); y.recherche.send(JSON.stringify({ t: 'lancer' })); } };

  // Contrôles d'entrée.
  if ((await W.ouvrir(`/tr/ws?jeu=${id}&sim=${empreinte}&proto=${TR.PROTOCOLE}`, { Origin: 'https://autre.exemple' })).statut !== 403) probleme(sujet, 'un autre site peut ouvrir une recherche');
  if ((await W.ouvrir(`/tr/ws?jeu=${id}&sim=0000&proto=${TR.PROTOCOLE}`)).statut !== 409) probleme(sujet, 'simulation différente acceptée');
  if ((await W.ouvrir(`/tr/ws?jeu=inconnu&sim=${empreinte}&proto=${TR.PROTOCOLE}`)).statut !== 404) probleme(sujet, 'jeu inconnu accepté');
  if ((await W.ouvrir(`/tr/duel?nom=${id}.00000000-0000-0000-0000-000000000000&jeton=00000000-0000-0000-0000-000000000000`)).statut !== 410) probleme(sujet, 'duel inexistant accepté');

  // Recherche seul : compteur à 1, puis 0 après fermeture ; /tr/attente.
  const seul = await appareil(W, id, empreinte, sim);
  await attendre(10);
  const compte = await (await W.worker.fetch(new FausseRequete(`https://multi.freemicrogames.com/tr/attente?jeu=${id}`), W.env)).json();
  if (compte.enRecherche !== 1 || seul.attentes.at(-1) !== 1) probleme(sujet, `compteur de recherche : ${compte.enRecherche} (1 attendu)`);
  seul.recherche.close();
  await attendre(10);
  const compte0 = await (await W.worker.fetch(new FausseRequete(`https://multi.freemicrogames.com/tr/attente?jeu=${id}`), W.env)).json();
  if (compte0.enRecherche !== 0) probleme(sujet, 'compteur : la recherche fermée compte encore');
  else ok('recherche : compteur des joueurs qui cherchent (1, puis 0 après départ), /tr/attente');

  // Deux joueurs : appariement, relais, partie identique sur le serveur et les deux appareils.
  const a = await appareil(W, id, empreinte, sim), b = await appareil(W, id, empreinte, sim);
  await lancerSiBesoin(b);
  const [ma, mb] = await Promise.all([a.trouvee, b.trouvee]);
  if (!ma || !mb || ma.duel !== mb.duel || ma.camp === mb.camp || ma.graine !== mb.graine) probleme(sujet, 'appariement : les deux joueurs ne sont pas dans la même partie');
  await Promise.all([a.lier(), b.lier()]);
  await attendre(7000);
  const duelObj = W.objets.DUEL.get(ma.duel);
  if (!a.modes.includes('relais') || !b.modes.includes('relais')) probleme(sujet, `relais non annoncé (${a.modes} / ${b.modes})`);
  const e = ecarts(a, b);
  if (a.k() < 25 || b.k() < 25) probleme(sujet, `relais : trop peu de ticks joués (${a.k()}, ${b.k()})`);
  else if (e.diff || !e.communs || duelObj.mesure.desync) probleme(sujet, `relais : états différents entre appareils et serveur (${e.diff} écart(s) sur ${e.communs}, serveur : ${duelObj.mesure.desync})`);
  else ok(`relais : ${a.k()} ticks en 7 s, ${a.ordres + b.ordres} ordres, mêmes hachages sur les deux appareils et le serveur (${e.communs} contrôles)`);

  // Absence : l'appareil b se tait et ferme → robot après 10 s ; retour → la main lui revient.
  b.duel.close();
  await attendre(11500);
  if (!a.reseau.some((m) => m.camp === mb.camp && m.ok === false)) probleme(sujet, `absence : l'autre joueur n'a pas été prévenu du problème de réseau (${JSON.stringify(a.reseau)})`);
  if (a.ctl[mb.camp] !== 2) probleme(sujet, `absence : le camp du joueur parti n'est pas passé au robot (${a.ctl})`);
  else ok('déconnexion de plus de 10 s : le camp du joueur parti passe au robot, la partie continue');
  const retour = await W.ouvrir(`/tr/duel?nom=${encodeURIComponent(mb.duel)}&jeton=${mb.jeton}`);
  b.duel = retour.ws;
  retour.ws.surMessage = (t) => b.recevoir(JSON.parse(t));
  b.envoyer({ t: 'reprise', depuis: b.k() });
  await attendre(1500);
  if (!a.reseau.some((m) => m.camp === mb.camp && m.ok === true)) probleme(sujet, `retour : l'autre joueur n'a pas été prévenu que le réseau est revenu (${JSON.stringify(a.reseau)})`);
  if (b.snaps < 1 || a.ctl[mb.camp] !== 0) probleme(sujet, `reprise : pas d'instantané (${b.snaps}) ou main pas rendue (${a.ctl})`);
  else if (Math.abs(a.k() - b.k()) > 3) probleme(sujet, `reprise : l'appareil revenu n'a pas rattrapé (${a.k()} / ${b.k()})`);
  else ok(`reconnexion : instantané + ticks suivants, le joueur reprend la main (ticks ${a.k()} / ${b.k()})`);
  const e2 = ecarts(a, b);
  if (e2.diff) probleme(sujet, `${e2.diff} écart(s) de hachage après la reprise`);
  a.duel.close(); b.duel.close();
  await attendre(11500);
  if (duelObj.minuteur) probleme(sujet, 'les deux joueurs partis : la boucle des ticks tourne encore');
  else ok('plus personne : la boucle des ticks s\'arrête (fin de la durée facturée)');

  // Pair-à-pair : les deux lanceurs annoncent p2p → mode p2p, aucune minuterie.
  const c = await appareil(W, id, empreinte, sim, { mode: 'p2p' }), d = await appareil(W, id, empreinte, sim, { mode: 'p2p' });
  await lancerSiBesoin(d);
  await Promise.all([c.lier(), d.lier()]);
  await attendre(300);
  const duelP2P = W.objets.DUEL.get(c.infos.duel);
  if (!c.modes.includes('p2p') || duelP2P.minuteur) probleme(sujet, 'pair-à-pair : mode non annoncé, ou minuterie lancée');
  else ok('pair-à-pair : mode annoncé aux deux, aucune minuterie sur le serveur (il peut hiberner)');
  // Signalisation : une offre de c arrive chez d.
  let recu = null;
  const ancien = d.duel.surMessage;
  d.duel.surMessage = (t) => { const m = JSON.parse(t); if (m.t === 'sdp') recu = m; else ancien(t); };
  const versAutre = c.infos.camp === 0 ? d.infos.camp : 0;
  c.duel.send(JSON.stringify({ t: 'sdp', d: { type: 'offer', sdp: 'v=0' }, vers: versAutre }));
  await attendre(20);
  if (!recu || recu.d.type !== 'offer') probleme(sujet, 'signalisation : l\'offre WebRTC n\'est pas transmise à l\'autre joueur');
  else ok('signalisation WebRTC : offres et candidats transmis d\'un joueur à l\'autre');
  d.duel.surMessage = ancien;
  // Secours : le pair-à-pair coupe, le serveur reprend la partie depuis l'instantané d'un appareil.
  c.duel.surMessage = (t) => { const m = JSON.parse(t); if (m.t === 'demande-snap') c.duel.send(JSON.stringify({ t: 'snap', snap: (() => { const s = new TR.Simulation(sim, c.graine, c.config); for (let i = 0; i < 120; i++) s.avancer([]); return s.instantane(); })() })); else c.recevoir(m); };
  c.duel.send(JSON.stringify({ t: 'secours', k: 120 }));
  await attendre(1500);
  if (!duelP2P.minuteur || c.snaps < 1 || d.snaps < 1 || c.k() < 125) probleme(sujet, `secours : le serveur n'a pas repris la partie (${c.snaps}, ${d.snaps}, tick ${c.k()})`);
  else ok(`secours : pair-à-pair coupé → relais depuis l'instantané du tick 120, partie reprise (tick ${c.k()})`);
  c.duel.close(); d.duel.close();

  // Budget : au-delà de 80 % (600 Go-s → 480, une partie en réserve 150), les relais suivants sont refusés.
  const refus = [];
  for (let i = 0; i < 3; i++) {
    const x = await appareil(W, id, empreinte, sim), y = await appareil(W, id, empreinte, sim);
    await lancerSiBesoin(y);
    await Promise.all([x.lier(), y.lier()]);
    await attendre(50);
    refus.push(x.refus);
    x.duel.close(); y.duel.close();
  }
  if (!refus.includes('budget')) probleme(sujet, `budget : aucun refus au-delà de 80 % (${refus})`);
  else ok(`budget : au-delà de 80 % du budget du jour, nouvelle partie relayée refusée (« budget » : jeu contre le robot) ; ${refus.filter((r) => r === 'budget').length} refus sur 3`);
  await attendre(11000);
  for (const o of W.objets.DUEL.values()) clearInterval(o.minuteur);
  if (sim.modes) await testerWorkerModes(fiches, id);
}

// Modes à plusieurs : groupes par mode et par carte, partie lancée avant d'être complète, relais à
// quatre, signalisation en étoile, départ volontaire, dernier joueur restant.
async function testerWorkerModes(fiches, id) {
  const sujet = 'Worker, modes à plusieurs';
  const { empreinte, sim } = fiches[id];
  const W = await monterWorker(fiches, { BUDGET_RELAIS_GOS: '100000' });
  const modes = Object.keys(sim.modes);
  const quatre = modes.find((k) => sim.modes[k].equipes.length === 4 && !(sim.modes[k].robots || []).length);
  const avecRobots = modes.find((k) => (sim.modes[k].robots || []).length);
  const cartes = sim.cartes || [];
  if (!quatre) { probleme(sujet, 'aucun mode à 4 vrais joueurs pour ce test'); return; }

  // Cartes : deux cartes différentes ne se mélangent pas ; « au hasard » rejoint une carte choisie.
  const x = await appareil(W, id, empreinte, sim, { choix: { mode: quatre, carte: cartes[0] } });
  const y = await appareil(W, id, empreinte, sim, { choix: { mode: quatre, carte: cartes[1] } });
  await attendre(20);
  const z = await appareil(W, id, empreinte, sim, { choix: { mode: quatre, carte: '*' } });
  await attendre(20);
  if (x.attentes.at(-1) !== 2 || y.attentes.at(-1) !== 1 || z.attentes.at(-1) !== 2 || x.max !== 4) probleme(sujet, `groupes par carte : ${x.attentes.at(-1)} / ${y.attentes.at(-1)} / ${z.attentes.at(-1)} (2 / 1 / 2 attendus, max ${x.max})`);
  else ok(`recherche par carte : deux cartes différentes ne sont pas mélangées, « au hasard » rejoint la carte choisie (groupes de 2 et 1, sur 4 places)`);
  // Lancer avant d'être au complet : 2 joueurs + 2 robots ; seul : refus « personne ».
  y.recherche.send(JSON.stringify({ t: 'lancer' }));
  z.recherche.send(JSON.stringify({ t: 'lancer' }));
  const [mx, my, mz] = await Promise.all([x.trouvee, y.trouvee, z.trouvee]);
  if (my !== null) probleme(sujet, 'seul dans son groupe, « lancer » devrait répondre « personne »');
  if (!mx || !mz || mx.duel !== mz.duel || mx.camp !== 0 || mz.camp !== 1 || mx.config.carte !== cartes[0] || mx.config.ctl.filter((v) => v > 0).length !== 2) probleme(sujet, `partie lancée à deux sur ${quatre} : ${JSON.stringify(mx && { camp: mx.camp, config: mx.config })}`);
  else ok(`« lancer » : partie à 2 joueurs sur la carte choisie (${mx.config.carte}), robots aux 2 places libres (${mx.config.ctl}) ; seul : « personne » (robots sur l'appareil)`);

  // Groupe complet de 4 : la partie commence d'elle-même ; relais à quatre, mêmes hachages partout.
  const joueurs = [];
  for (let i = 0; i < 4; i++) { joueurs.push(await appareil(W, id, empreinte, sim, { choix: { mode: quatre } })); await attendre(5); }
  const infos = await Promise.all(joueurs.map((j) => j.trouvee));
  const camps = infos.map((m) => m && m.camp).sort();
  if (infos.some((m) => !m || m.duel !== infos[0].duel) || camps.join() !== '0,1,2,3' || infos[0].config.ctl.some((v) => v !== 0)) { probleme(sujet, `groupe de 4 : ${JSON.stringify(infos.map((m) => m && [m.camp, m.duel.slice(-6)]))}`); return; }
  ok(`groupe complet de 4 joueurs : la partie commence d'elle-même, camps 0 à 3, aucun robot`);
  const parCamp = [];
  for (const j of joueurs) parCamp[j.infos.camp] = j;
  await Promise.all(joueurs.map((j) => j.lier()));
  await attendre(7000);
  const duel = W.objets.DUEL.get(infos[0].duel);
  const e = [1, 2, 3].map((c) => ecarts(parCamp[0], parCamp[c]));
  if (Math.min(...joueurs.map((j) => j.k())) < 25) probleme(sujet, `relais à quatre : trop peu de ticks (${joueurs.map((j) => j.k())})`);
  else if (e.some((x) => x.diff || !x.communs) || duel.mesure.desync) probleme(sujet, `relais à quatre : écarts ${JSON.stringify(e)}, serveur ${duel.mesure.desync}`);
  else ok(`relais à quatre : ${parCamp[0].k()} ticks, ${joueurs.reduce((n, j) => n + j.ordres, 0)} ordres, mêmes hachages sur les 4 appareils et le serveur`);
  // Départ volontaire du camp 3 : robot tout de suite (pas 10 s), les autres continuent.
  parCamp[3].envoyer({ t: 'quitte' });
  parCamp[3].duel.close();
  await attendre(800);
  if (parCamp[0].ctl[3] !== 2 || !duel.minuteur) probleme(sujet, `départ volontaire : camp 3 = ${parCamp[0].ctl[3]}, partie ${duel.minuteur ? 'en cours' : 'arrêtée'}`);
  else ok('départ volontaire en pleine partie : un robot prend la place tout de suite, la partie continue pour les 3 autres');
  // Les camps 1 et 2 partent aussi : le dernier joueur est prévenu (il continue sur son appareil) et le relais s'arrête.
  for (const c of [1, 2]) { parCamp[c].envoyer({ t: 'quitte' }); parCamp[c].duel.close(); await attendre(50); }
  await attendre(300);
  if (parCamp[0].refus !== 'adversaire' || duel.minuteur) probleme(sujet, `dernier joueur restant : refus ${parCamp[0].refus}, relais ${duel.minuteur ? 'toujours en cours' : 'arrêté'}`);
  else ok('dernier joueur restant : il continue contre les robots sur son appareil, le relais s\'arrête (plus de durée facturée)');
  parCamp[0].duel.close();

  // Pair-à-pair en étoile : tous annoncent p2p → mode p2p ; le camp 0 parle au camp 2, le camp 1 ne peut pas.
  const etoile = [];
  for (let i = 0; i < 4; i++) { etoile.push(await appareil(W, id, empreinte, sim, { mode: 'p2p', choix: { mode: quatre } })); await attendre(5); }
  await Promise.all(etoile.map((j) => j.lier()));
  await attendre(50);
  const pc = [];
  for (const j of etoile) pc[j.infos.camp] = j;
  const recus = [];
  for (const j of etoile) { const avant = j.duel.surMessage; j.duel.surMessage = (t) => { const m = JSON.parse(t); if (m.t === 'sdp') recus.push([j.infos.camp, m.de]); else avant(t); }; }
  pc[0].duel.send(JSON.stringify({ t: 'sdp', d: { type: 'offer', sdp: 'v=0' }, vers: 2 }));
  pc[2].duel.send(JSON.stringify({ t: 'sdp', d: { type: 'answer', sdp: 'v=0' }, vers: 0 }));
  pc[1].duel.send(JSON.stringify({ t: 'sdp', d: { type: 'offer', sdp: 'v=0' }, vers: 2 }));
  await attendre(30);
  const duelEtoile = W.objets.DUEL.get(etoile[0].infos.duel);
  if (!etoile.every((j) => j.modes.includes('p2p')) || duelEtoile.minuteur) probleme(sujet, 'pair-à-pair à quatre : mode non annoncé à tous, ou minuterie lancée');
  else if (JSON.stringify(recus.sort()) !== JSON.stringify([[0, 2], [2, 0]])) probleme(sujet, `signalisation en étoile : ${JSON.stringify(recus)}`);
  else ok('pair-à-pair à quatre : mode annoncé à tous quand chacun a son lien ; signalisation en étoile (le camp 0 parle à chacun, les autres seulement à lui)');
  for (const j of etoile) j.duel.close();

  // Arène à 8 (mode de 8 vrais joueurs) : le groupe complet part de lui-même ; relais à huit sans écart.
  const huit = modes.find((k) => sim.modes[k].equipes.length === 8 && !(sim.modes[k].robots || []).length);
  if (huit) {
    const js8 = [];
    for (let i = 0; i < 8; i++) { js8.push(await appareil(W, id, empreinte, sim, { choix: { mode: huit } })); await attendre(5); }
    const infos8 = await Promise.all(js8.map((j) => j.trouvee));
    const camps8 = infos8.map((m) => m && m.camp).sort((u, v) => u - v);
    if (infos8.some((m) => !m || m.duel !== infos8[0].duel) || camps8.join() !== '0,1,2,3,4,5,6,7' || infos8[0].config.ctl.length !== 8 || infos8[0].config.ctl.some((v) => v !== 0)) {
      probleme(sujet, `groupe de 8 : ${JSON.stringify(infos8.map((m) => m && [m.camp, m.config.ctl]))}`);
    } else {
      const p8 = [];
      for (const j of js8) p8[j.infos.camp] = j;
      await Promise.all(js8.map((j) => j.lier()));
      await attendre(6000);
      const d8 = W.objets.DUEL.get(infos8[0].duel);
      const e8 = p8.slice(1).map((j) => ecarts(p8[0], j));
      if (Math.min(...js8.map((j) => j.k())) < 25) probleme(sujet, `relais à huit : trop peu de ticks (${js8.map((j) => j.k())})`);
      else if (e8.some((x) => x.diff || !x.communs) || d8.mesure.desync) probleme(sujet, `relais à huit : écarts ${JSON.stringify(e8)}, serveur ${d8.mesure.desync}`);
      else ok(`groupe complet de 8 joueurs (${huit}) : la partie commence d'elle-même, camps 0 à 7, aucun robot ; relais à huit : ${p8[0].k()} ticks, ${js8.reduce((n, j) => n + j.ordres, 0)} ordres, mêmes hachages sur les 8 appareils et le serveur`);
      for (const j of js8) j.duel.close();
    }
  }

  // Mode avec robots adverses : le niveau des robots fait partie de la recherche.
  if (avecRobots) {
    const a = await appareil(W, id, empreinte, sim, { choix: { mode: avecRobots, niveau: 3 } });
    const b = await appareil(W, id, empreinte, sim, { choix: { mode: avecRobots, niveau: 1 } });
    await attendre(20);
    const c = await appareil(W, id, empreinte, sim, { choix: { mode: avecRobots, niveau: 3 } });
    const [ma, mc] = await Promise.all([a.trouvee, c.trouvee]);
    const robotsMode = sim.modes[avecRobots].robots;
    if (!ma || !mc || ma.duel !== mc.duel || b.infos || robotsMode.some((r) => ma.config.ctl[r] !== 3)) probleme(sujet, `${avecRobots} : niveau des robots adverses non respecté (${JSON.stringify(ma && ma.config)})`);
    else ok(`${avecRobots} : deux joueurs du même niveau réunis aussitôt, robots adverses au niveau choisi (${ma.config.ctl}) ; un joueur d'un autre niveau attend`);
    b.recherche.close();
  }
  await attendre(200);
  for (const o of W.objets.DUEL.values()) clearInterval(o.minuteur);
}

// Parties créées (creer + chef) : seul le créateur lance, même au complet ; ceux qui entrent prennent son
// mode et son niveau ; « Rejoindre une partie » (rejoindre) entre dans la plus ancienne partie ouverte ;
// le créateur parti, le joueur arrivé juste après lui prend la main (mêmes mode et niveau). Partie rapide :
// les niveaux se mélangent, le premier arrivé fixe celui des robots (choix du propriétaire, 18 décembre 2026).
// Fait sur n'importe quel jeu qui a un mode à 3 vrais joueurs au moins (docs/cadrage-temps-reel.md, section 25).
async function testerPartiesCreees(fiches, id) {
  const sujet = `Worker, parties créées (${id})`;
  const { empreinte, sim } = fiches[id];
  const W = await monterWorker(fiches, { BUDGET_RELAIS_GOS: '100000' });
  const modes = Object.keys(sim.modes || { '1v1': 0 });
  const places = (m) => TR.placesHumaines(sim, m).length;
  const grand = modes.reduce((a, b) => (places(b) > places(a) ? b : a), modes[0]);
  const autre = modes.find((m) => m !== grand) || grand;
  if (places(grand) < 3) { probleme(sujet, 'aucun mode à 3 vrais joueurs au moins pour ce test'); return; }
  const code = TR.codeSalon(), code2 = TR.codeSalon(), bidon = 'QQQQ';
  // Une partie créée privée (sans « ouverte ») : « Rejoindre une partie » ne la trouve pas.
  const prive = await appareil(W, id, empreinte, sim, { choix: { mode: grand, niveau: 1, salon: code2, creer: 1, chef: 1 } });
  await attendre(20);
  const rien = await appareil(W, id, empreinte, sim, { choix: { salon: bidon, rejoindre: 1 } });
  if ((await rien.trouvee) !== null || rien.refusRecherche !== 'salon-inconnu') probleme(sujet, `« Rejoindre une partie » sans partie ouverte : ${rien.refusRecherche} (« salon-inconnu » attendu)`);
  // Partie ouverte : le créateur (mode le plus grand, robots difficiles), un joueur sans code (autre mode, facile), un avec le code.
  const chef = await appareil(W, id, empreinte, sim, { choix: { mode: grand, niveau: 3, salon: code, creer: 1, chef: 1, ouvert: 1 } });
  await attendre(20);
  const j1 = await appareil(W, id, empreinte, sim, { choix: { mode: autre, niveau: 1, salon: bidon, rejoindre: 1 } });
  await attendre(20);
  const j2 = await appareil(W, id, empreinte, sim, { choix: { mode: autre, niveau: 2, salon: code } });
  await attendre(30);
  const s = j1.salle || {};
  if ((chef.salle || {}).chef !== 1 || s.chef !== undefined || (j2.salle || {}).chef !== undefined) probleme(sujet, `annonce d'attente : chef ${(chef.salle || {}).chef} chez le créateur (1 attendu), ${s.chef} / ${(j2.salle || {}).chef} chez les autres (rien attendu)`);
  if (chef.attentes.at(-1) !== 3 || j1.attentes.at(-1) !== 3 || j2.attentes.at(-1) !== 3 || s.mode !== grand || s.niveau !== 3 || s.code !== code || s.ouvert !== 1 || prive.attentes.at(-1) !== 1) probleme(sujet, `partie ouverte : ${chef.attentes.at(-1)} / ${j1.attentes.at(-1)} / ${j2.attentes.at(-1)} joueurs (3 attendus), salle ${JSON.stringify(s)} (mode ${grand}, niveau 3, code ${code}, ouverte attendus), partie privée ${prive.attentes.at(-1)} (1)`);
  // Un joueur qui n'a pas créé la partie ne la lance pas.
  j1.recherche.send(JSON.stringify({ t: 'lancer' }));
  await attendre(40);
  if (j1.infos || chef.infos || j1.refusRecherche) probleme(sujet, '« lancer » d\'un joueur qui n\'a pas créé la partie : la partie ne devrait pas commencer');
  chef.recherche.send(JSON.stringify({ t: 'lancer' }));
  const ms = await Promise.all([chef.trouvee, j1.trouvee, j2.trouvee]);
  const robotsAttendus = ms[0] && ms[0].config.ctl.filter((v, c) => c >= 3).every((v) => v === 3);
  if (ms.some((m) => !m || m.duel !== ms[0].duel) || ms.map((m) => m && m.camp).join() !== '0,1,2' || ms[0].config.mode !== grand || ms[0].config.niveau !== 3 || !robotsAttendus) probleme(sujet, `partie lancée par son créateur : ${JSON.stringify(ms.map((m) => m && [m.camp, m.config.mode, m.config.ctl]))}`);
  else ok(`partie créée ouverte : un joueur entre sans code (« Rejoindre une partie »), un autre avec le code, tous dans le mode et le niveau du créateur (${grand}, ${ms[0].config.ctl}) ; un autre joueur ne peut pas la lancer, le créateur la lance ; une partie privée n'est pas proposée sans code`);
  // Au complet : elle attend son créateur, puis le créateur s'en va et le joueur arrivé juste après lui
  // prend la main (mode le plus grand, robots difficiles, même si les autres ont choisi autre chose).
  const code3 = TR.codeSalon();
  const c3 = await appareil(W, id, empreinte, sim, { choix: { mode: grand, niveau: 3, salon: code3, creer: 1, chef: 1, ouvert: 1 } });
  await attendre(20);
  const plein = [];
  for (let i = 1; i < places(grand); i++) { plein.push(await appareil(W, id, empreinte, sim, { choix: { mode: autre, niveau: 1, salon: code3 } })); await attendre(5); }
  await attendre(40);
  const deTrop = await appareil(W, id, empreinte, sim, { choix: { salon: code3 } });
  await attendre(20);
  if (c3.infos || plein.some((j) => j.infos) || c3.attentes.at(-1) !== places(grand) || deTrop.refusRecherche !== 'salon-inconnu') probleme(sujet, `partie créée au complet (${grand}) : ${c3.infos ? 'commencée sans son créateur' : `${c3.attentes.at(-1)} joueurs`}, joueur de trop : ${deTrop.refusRecherche}`);
  c3.recherche.close();
  await attendre(30);
  const [p0, p1] = plein;
  const s0 = p0.salle || {}, s1 = p1.salle || {};
  if (plein.some((j) => j.refusRecherche) || s0.chef !== 1 || s1.chef !== undefined || p0.attentes.at(-1) !== places(grand) - 1 || s0.mode !== grand || s0.niveau !== 3 || s0.code !== code3 || s0.ouvert !== 1) probleme(sujet, `créateur parti : refus ${plein.map((j) => j.refusRecherche)}, salle du suivant ${JSON.stringify(s0)}, de l'autre ${JSON.stringify(s1)} (le suivant créateur, ${places(grand) - 1} joueurs, mode ${grand}, niveau 3, ouverte attendus)`);
  // L'autre ne lance pas ; le nouveau créateur lance, avec les choix du premier.
  p1.recherche.send(JSON.stringify({ t: 'lancer' }));
  await attendre(40);
  if (plein.some((j) => j.infos)) probleme(sujet, '« lancer » d\'un joueur qui n\'a pas pris la main : la partie ne devrait pas commencer');
  p0.recherche.send(JSON.stringify({ t: 'lancer' }));
  const ms2 = await Promise.all(plein.map((j) => j.trouvee));
  if (ms2.some((m) => !m || m.duel !== ms2[0].duel) || ms2[0].config.mode !== grand || ms2[0].config.niveau !== 3) probleme(sujet, `partie lancée par le nouveau créateur : ${JSON.stringify(ms2.map((m) => m && [m.camp, m.config.mode, m.config.niveau]))}`);
  else ok(`partie créée au complet (${grand}) : elle attend son créateur, un joueur de plus est refusé ; le créateur parti, le joueur arrivé juste après lui prend la main (${grand}, niveau 3) et lui seul la lance`);
  // Le dernier joueur d'une partie créée s'en va : elle disparaît (« Rejoindre une partie » ne la trouve plus).
  const code4 = TR.codeSalon();
  const seul = await appareil(W, id, empreinte, sim, { choix: { mode: grand, salon: code4, creer: 1, chef: 1, ouvert: 1 } });
  await attendre(20);
  seul.recherche.close();
  await attendre(30);
  const tard = await appareil(W, id, empreinte, sim, { choix: { salon: bidon, rejoindre: 1 } });
  await attendre(20);
  if (tard.refusRecherche !== 'salon-inconnu') probleme(sujet, `partie créée vidée : « Rejoindre une partie » → ${tard.refusRecherche} (« salon-inconnu » attendu)`);
  prive.recherche.close();
  await attendre(200);
  for (const o of W.objets.DUEL.values()) clearInterval(o.minuteur);
  // Partie rapide, dans un mode sans robot adverse imposé et à 4 places au moins (3 joueurs n'y suffisent pas à la lancer ; niveaux 1, 3, puis 1) :
  // les niveaux se mélangent, et le premier arrivé fixe celui des robots.
  const mq = modes.find((m) => !((sim.modes || {})[m] || {}).robots?.length && places(m) >= 4);
  if (mq) {
    const a = await appareil(W, id, empreinte, sim, { choix: { mode: mq, niveau: 1 } });
    await attendre(10);
    const b = await appareil(W, id, empreinte, sim, { choix: { mode: mq, niveau: 3 } });
    await attendre(10);
    const c = await appareil(W, id, empreinte, sim, { choix: { mode: mq, niveau: 1 } });
    await attendre(20);
    const vu = [a, b, c].map((j) => j.attentes.at(-1)).join(' / ');
    b.recherche.send(JSON.stringify({ t: 'lancer' }));
    const m3 = await Promise.all([a.trouvee, b.trouvee, c.trouvee]);
    const libres = m3[0] ? m3[0].config.ctl.filter((v, k) => !m3[0].humains.includes(k) && k < (m3[0].systeme ?? sim.camps)) : [];
    if (vu !== '3 / 3 / 3' || m3.some((m) => !m) || m3[0].config.niveau !== 1 || libres.some((v) => v !== 1)) probleme(sujet, `partie rapide (${mq}) : ${vu} joueurs (3 / 3 / 3 attendus), niveau ${m3[0] && m3[0].config.niveau}, robots ${libres} (1, celui du premier arrivé, attendu)`);
    else ok(`partie rapide (${mq}) : niveaux mélangés, le premier arrivé fixe celui des robots (${m3[0].config.ctl})`);
    await attendre(100);
    for (const o of W.objets.DUEL.values()) clearInterval(o.minuteur);
  }
  // Le Worker partagé retrouve la vraie fiche du jeu pour les tests suivants.
  await monterWorker(fiches);
}

// Jeu coopératif : partie rapide lancée à 2 puis à 3 (robots aux places libres), groupe complet de 4
// (relais sans écart, ordres groupés, départ d'un joueur), partie privée par code de salon.
// affrontement : jeu d'affrontement réuni par « lancer » (mode par défaut à plus de 2 places : volcan-boum),
// même parcours (salle d'attente, partie privée, départ d'un joueur).
async function testerWorkerCooperatif(jeux, id, affrontement = false) {
  const sujet = affrontement ? `Worker, salle d'attente (${id})` : `Worker, jeu coopératif (${id})`;
  const fiches = fichesDe(jeux);
  const { empreinte, sim } = fiches[id];
  const W = await monterWorker(fiches, { BUDGET_RELAIS_GOS: '100000' });
  const mode = Object.keys(sim.modes)[0];
  const max = TR.placesHumaines(sim, mode).length;
  const tickMs = (sim.reglages && sim.reglages.tickMs) || TR.REGLAGES.tickMs;
  const camps = sim.modes[mode].equipes.length;

  // Partie rapide à 2 : personne ne part tout seul ; « lancer » → 2 joueurs, robots aux places libres ; relais.
  const a = await appareil(W, id, empreinte, sim), b = await appareil(W, id, empreinte, sim);
  await attendre(30);
  if (a.attentes.at(-1) !== 2 || b.attentes.at(-1) !== 2 || a.max !== max || a.infos) probleme(sujet, `partie rapide : groupe de ${a.attentes.at(-1)} sur ${a.max} (2 sur ${max} attendus, sans départ automatique)`);
  b.recherche.send(JSON.stringify({ t: 'lancer' }));
  const [ma, mb] = await Promise.all([a.trouvee, b.trouvee]);
  if (!ma || !mb || ma.duel !== mb.duel || ma.camp !== 0 || mb.camp !== 1 || ma.config.camps !== camps || ma.config.ctl.filter((v) => v === 0).length !== 2 || ma.config.ctl[0] !== 0 || ma.config.ctl[1] !== 0) { probleme(sujet, `partie rapide lancée à 2 : ${JSON.stringify(ma && { camp: ma.camp, config: ma.config })}`); return; }
  await Promise.all([a.lier(), b.lier()]);
  await attendre(6000);
  const duel2 = W.objets.DUEL.get(ma.duel);
  const e2 = ecarts(a, b);
  if (a.k() < 3000 / tickMs) probleme(sujet, `relais à 2 : trop peu de ticks (${a.k()}, ${b.k()})`);
  else if (e2.diff || !e2.communs || duel2.mesure.desync) probleme(sujet, `relais à 2 : ${e2.diff} écart(s) sur ${e2.communs}, serveur ${duel2.mesure.desync}`);
  else ok(`partie rapide lancée à 2 : robots aux ${camps - 2} places libres (${ma.config.ctl}) ; relais : ${a.k()} ticks en 6 s, ${a.ordres + b.ordres} ordres, mêmes hachages sur les deux appareils et le serveur`);
  // Ordres groupés (« ol ») : tous reçus par le cadenceur, dans l'ordre.
  // (numéros de séquence pris loin devant ceux des ordres que l'appareil continue d'envoyer)
  const lot = ordresHumains(sim, a.s.etat, a.camp, Math.random, true).slice(0, 3);
  // Ordre de secours (aucun ordre du robot à cet instant) : le premier que la simulation accepte.
  const secours = [[1, 0, 0, 0, 0], [1, 0]].find((o) => { try { return sim.valide(a.s.etat, a.camp, o); } catch { return false; } }) || [1, 0, 0, 0, 0];
  while (lot.length < 3) lot.push(lot[0] || secours);
  const seqLot = a.seq + 1000;
  a.seq = seqLot + 2;
  a.envoyer({ t: 'ol', l: lot.map((o, i) => [seqLot + i, o]) });
  await attendre(300);
  const e2b = ecarts(a, b);
  if (!(duel2.cad.seqs[a.camp] >= seqLot + 2)) probleme(sujet, `ordres groupés : le serveur en est au numéro ${duel2.cad.seqs[a.camp]} (${seqLot + 2} au moins attendu)`);
  else if (e2b.diff || duel2.mesure.desync) probleme(sujet, 'ordres groupés : écart de hachage');
  else ok('ordres groupés d\'un jeu d\'action : un seul message pour trois ordres, tous joués, sans écart');
  a.duel.close(); b.duel.close();

  // Partie rapide à 3 : « lancer » → 3 joueurs et 1 robot.
  if (max >= 4) {
    const t3 = [];
    for (let i = 0; i < 3; i++) { t3.push(await appareil(W, id, empreinte, sim)); await attendre(5); }
    await attendre(20);
    t3[0].recherche.send(JSON.stringify({ t: 'lancer' }));
    const m3 = await Promise.all(t3.map((j) => j.trouvee));
    if (m3.some((m) => !m || m.duel !== m3[0].duel) || m3.map((m) => m && m.camp).join() !== '0,1,2' || m3[0].config.ctl.filter((v) => v === 0).length !== 3) probleme(sujet, `partie rapide lancée à 3 : ${JSON.stringify(m3.map((m) => m && [m.camp, m.config.ctl]))}`);
    else ok(`partie rapide lancée à 3 : camps 0, 1, 2 et un robot (${m3[0].config.ctl})`);
    for (const j of t3) j.recherche.close();
  }

  // Groupe complet : la partie commence d'elle-même ; relais sans écart ; départ d'un joueur.
  const joueurs = [];
  for (let i = 0; i < max; i++) { joueurs.push(await appareil(W, id, empreinte, sim)); await attendre(5); }
  const infos = await Promise.all(joueurs.map((j) => j.trouvee));
  if (infos.some((m) => !m || m.duel !== infos[0].duel) || infos[0].config.ctl.some((v) => v !== 0)) { probleme(sujet, `groupe complet de ${max} : ${JSON.stringify(infos.map((m) => m && [m.camp, m.config.ctl]))}`); return; }
  const parCamp = [];
  for (const j of joueurs) parCamp[j.infos.camp] = j;
  await Promise.all(joueurs.map((j) => j.lier()));
  await attendre(6000);
  const duel = W.objets.DUEL.get(infos[0].duel);
  const e = parCamp.slice(1).map((j) => ecarts(parCamp[0], j));
  if (Math.min(...joueurs.map((j) => j.k())) < 3000 / tickMs) probleme(sujet, `relais à ${max} : trop peu de ticks (${joueurs.map((j) => j.k())})`);
  else if (e.some((x) => x.diff || !x.communs) || duel.mesure.desync) probleme(sujet, `relais à ${max} : écarts ${JSON.stringify(e)}, serveur ${duel.mesure.desync}`);
  else ok(`groupe complet de ${max} joueurs : la partie commence d'elle-même, sans robot ; relais : ${parCamp[0].k()} ticks, ${joueurs.reduce((n, j) => n + j.ordres, 0)} ordres, mêmes hachages sur les ${max} appareils et le serveur`);
  const dernier = max - 1;
  parCamp[dernier].envoyer({ t: 'quitte' });
  parCamp[dernier].duel.close();
  await attendre(800);
  if (parCamp[0].ctl[dernier] !== 2 || !duel.minuteur) probleme(sujet, `départ d'un joueur : camp ${dernier} = ${parCamp[0].ctl[dernier]}, partie ${duel.minuteur ? 'en cours' : 'arrêtée'}`);
  else ok(`départ d'un joueur en pleine partie : un robot ${affrontement ? '' : 'coéquipier '}prend sa place tout de suite, la partie continue pour les autres`);
  await attendre(1500);
  const e3 = parCamp.slice(1, dernier).map((j) => ecarts(parCamp[0], j));
  if (e3.some((x) => x.diff) || duel.mesure.desync) probleme(sujet, `après le départ : écarts ${JSON.stringify(e3)}`);
  for (const j of joueurs) j.duel.close();

  // Partie privée : seuls les joueurs du même code sont réunis.
  const code = 'K7QP', autre = 'ZZ99';
  if ((await W.ouvrir(`/tr/ws?jeu=${id}&sim=${empreinte}&proto=${TR.PROTOCOLE}&salon=abcd`)).statut !== 400 || (await W.ouvrir(`/tr/ws?jeu=${id}&sim=${empreinte}&proto=${TR.PROTOCOLE}&salon=AB1O&creer=1`)).statut !== 400) probleme(sujet, 'partie privée : un code mal formé (minuscules, 1, O…) devrait être refusé (400)');
  if (!TR.salonValide(TR.codeSalon()) || !TR.salonValide(code) || TR.salonValide('ABC') || TR.salonValide('ABCDE')) probleme(sujet, 'partie privée : codeSalon() et salonValide() du moteur ne s\'accordent pas');
  const hote = await appareil(W, id, empreinte, sim, { choix: { salon: code, creer: 1 } });
  await attendre(20);
  const passant = await appareil(W, id, empreinte, sim);                                   // partie rapide : jamais mêlé au salon
  const inconnu = await appareil(W, id, empreinte, sim, { choix: { salon: autre } });      // code que personne n'a ouvert
  const doublon = await appareil(W, id, empreinte, sim, { choix: { salon: code, creer: 1 } });   // code déjà pris
  await attendre(30);
  const [mi, md] = await Promise.all([inconnu.trouvee, doublon.trouvee]);
  if (mi !== null || inconnu.refusRecherche !== 'salon-inconnu') probleme(sujet, `partie privée : code inconnu → ${inconnu.refusRecherche} (« salon-inconnu » attendu)`);
  if (md !== null || doublon.refusRecherche !== 'salon-pris') probleme(sujet, `partie privée : code déjà pris → ${doublon.refusRecherche} (« salon-pris » attendu)`);
  const ami1 = await appareil(W, id, empreinte, sim, { choix: { salon: code } });
  const ami2 = await appareil(W, id, empreinte, sim, { choix: { salon: code } });
  await attendre(30);
  const compte = await (await W.worker.fetch(new FausseRequete(`https://multi.freemicrogames.com/tr/attente?jeu=${id}`), W.env)).json();
  if (hote.attentes.at(-1) !== 3 || ami2.attentes.at(-1) !== 3 || passant.attentes.at(-1) !== 1 || compte.enRecherche !== 1) probleme(sujet, `partie privée : salon de ${hote.attentes.at(-1)} (3 attendus), partie rapide de ${passant.attentes.at(-1)} (1), « joueurs disponibles » ${compte.enRecherche} (1 : le salon n'est pas compté)`);
  // Un salon attend plus longtemps qu'une recherche : connexions vieillies d'une minute.
  const rencontre = W.objets.RENCONTRE.get(`rencontre:${id}`);
  for (const ws of rencontre.etatFaux.sockets) if (!ws.fermee && ws.attache) ws.attache.depuis -= 60000;
  await W.worker.fetch(new FausseRequete(`https://multi.freemicrogames.com/tr/attente?jeu=${id}`), W.env);
  await attendre(20);
  const ouverts = rencontre.etatFaux.sockets.filter((ws) => !ws.fermee && ws.attache && !ws.attache.pris);
  if (ouverts.length !== 3 || ouverts.some((ws) => ws.attache.salon !== code)) probleme(sujet, `partie privée : après une minute d'attente, ${ouverts.length} connexion(s) gardée(s) (les 3 du salon attendues, pas la recherche automatique)`);
  ami1.recherche.send(JSON.stringify({ t: 'lancer' }));
  const ms = await Promise.all([hote.trouvee, ami1.trouvee, ami2.trouvee]);
  if (ms.some((m) => !m || m.duel !== ms[0].duel) || ms.map((m) => m && m.camp).join() !== '0,1,2' || passant.infos || JSON.stringify(ms[0].config).includes(code)) probleme(sujet, `partie privée lancée à 3 : ${JSON.stringify(ms.map((m) => m && [m.camp, m.config.ctl]))}`);
  else ok(`partie privée (code de salon) : 3 joueurs du même code réunis et lancés par l'un d'eux (${ms[0].config.ctl}) ; code inconnu et code déjà pris refusés, code mal formé refusé ; un joueur de la partie rapide n'y entre jamais ; le salon attend plus de 25 s`);
  await attendre(200);
  for (const o of W.objets.DUEL.values()) clearInterval(o.minuteur);
}

// Pseudos du profil (Rencontre) : ticket signé (multijoueur/src/ticket.js, secret MULTI_SECRET), pseudo montré
// aux autres membres de la salle d'attente (avec la place de chacun) puis dans « trouve » (un par camp) ; ticket
// d'un autre jeu, expiré, mal signé ou trafiqué : ignoré ; un second ticket ne change pas le pseudo ; un groupe
// sans aucun pseudo reçoit les messages d'avant.
async function testerPseudos(jeux, id) {
  const sujet = `Worker, pseudos du profil (${id})`;
  const fiches = fichesDe(jeux);
  const { empreinte, sim } = fiches[id];
  const { signerTicket } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'ticket.js')).href);
  const SECRET = 'secret-des-essais';
  const W = await monterWorker(fiches, { BUDGET_RELAIS_GOS: '100000', MULTI_SECRET: SECRET });
  const lance = reunionLancee(sim);
  const modes = sim.modes ? Object.keys(sim.modes) : [];
  const mode = modes.find((k) => TR.placesHumaines(sim, k).length > 2);   // salle d'attente à plusieurs, s'il y en a une
  const ticket = (x, secret = SECRET) => signerTicket(secret, { profil: x.profil || 7, jeu: x.jeu || id, expiration: x.expiration || Date.now() + 600000, pseudo: x.pseudo, numero: x.numero });
  const profil = async (client, t) => { client.recherche.send(JSON.stringify({ t: 'profil', ticket: await t })); await attendre(30); };
  const texte = (x) => JSON.stringify(x);
  const CAPITAINE = { p: 'Capitaine Comète' };

  // 1. Sans ticket : messages d'avant (aucun champ « noms »).
  const x = await appareil(W, id, empreinte, sim), y = await appareil(W, id, empreinte, sim);
  if (lance) { await attendre(20); y.recherche.send(JSON.stringify({ t: 'lancer' })); }
  const [mx, my] = await Promise.all([x.trouvee, y.trouvee]);
  if (!mx || !my || 'noms' in mx || 'noms' in my || (x.derniereAttente && 'noms' in x.derniereAttente)) probleme(sujet, `sans ticket : ${texte({ attente: x.derniereAttente, trouve: mx && mx.noms })}`);
  else ok('sans ticket : messages de la salle d\'attente et de la partie inchangés (aucun pseudo)');

  // 2. Bon ticket : pseudo montré dès la salle d'attente ; un second ticket ne le change pas.
  const choix = mode ? { mode } : {};
  const a = await appareil(W, id, empreinte, sim, { choix });
  await attendre(20);
  await profil(a, ticket({ pseudo: CAPITAINE.p, numero: 4242 }));
  const attA = a.derniereAttente;
  await profil(a, ticket({ pseudo: 'Autre Nom', profil: 9 }));
  if (!attA || texte(attA.noms) !== texte([CAPITAINE]) || attA.moi !== 0) probleme(sujet, `bon ticket : ${texte(attA)}`);
  else if (texte(a.derniereAttente.noms) !== texte([CAPITAINE])) probleme(sujet, `un second ticket a changé le pseudo (${texte(a.derniereAttente.noms)})`);
  else ok('bon ticket : pseudo du profil montré dès la salle d\'attente, avec la place de chacun ; un second ticket ne le change pas');

  // 3. Tickets refusés (autre jeu, expiré, autre secret, données trafiquées, n'importe quoi) ; pseudo par défaut (numéro).
  const b = await appareil(W, id, empreinte, sim, { choix });
  await attendre(20);
  const bon = await ticket({ pseudo: 'Pirate', profil: 11 });
  const trafique = bon.replace(/^[^.]+/, () => Buffer.from(JSON.stringify({ p: 11, j: id, e: Date.now() + 600000, n: 'Pirate trafiqué' })).toString('base64url'));
  if (mode) {
    for (const t of [ticket({ pseudo: 'Pirate', jeu: 'autre-jeu' }), ticket({ pseudo: 'Pirate', expiration: Date.now() - 1000 }), ticket({ pseudo: 'Pirate' }, 'mauvais-secret'), trafique, 'pas-un-ticket']) await profil(b, t);
    const places = TR.placesHumaines(sim, mode).length;
    let c = null;
    if (places >= 4) { c = await appareil(W, id, empreinte, sim, { choix }); await attendre(20); await profil(c, ticket({ numero: 1234, profil: 8 })); }
    const attendu = c ? [CAPITAINE, null, { u: 1234 }] : [CAPITAINE, null];
    const dernier = c || b;
    if (texte(b.derniereAttente && b.derniereAttente.noms) !== texte(attendu) || b.derniereAttente.moi !== 1 || texte(dernier.derniereAttente.noms) !== texte(attendu) || dernier.derniereAttente.moi !== attendu.length - 1) {
      probleme(sujet, `tickets refusés ou pseudo par défaut : ${texte({ b: b.derniereAttente, dernier: dernier.derniereAttente })} (${texte(attendu)} attendu)`);
    } else ok(`ticket d'un autre jeu, expiré, mal signé ou trafiqué : ignoré (« Joueur n » dans le jeu)${c ? ' ; pseudo par défaut transmis par son numéro' : ''}`);
    dernier.recherche.send(JSON.stringify({ t: 'lancer' }));
    const ms = await Promise.all([a.trouvee, b.trouvee, ...(c ? [c.trouvee] : [])]);
    const camps = ms.map((m) => m && m.camp);
    const voulu = ms[0] && ms[0].config.ctl.map(() => null);
    if (voulu) { voulu[camps[0]] = CAPITAINE; if (c) voulu[camps[2]] = { u: 1234 }; }
    if (ms.some((m) => !m || texte(m.noms) !== texte(voulu))) probleme(sujet, `partie trouvée : ${texte(ms.map((m) => m && [m.camp, m.noms]))}`);
    else ok(`partie trouvée : un pseudo par camp (${texte(voulu)}), null pour les robots et les joueurs sans ticket`);
  } else {
    // Mode à 2 places : la partie part dès le second joueur (son ticket arriverait trop tard).
    const [ma, mb] = await Promise.all([a.trouvee, b.trouvee]);
    const voulu = ma && ma.config.ctl.map(() => null);
    if (voulu) voulu[ma.camp] = CAPITAINE;
    if (!ma || !mb || texte(ma.noms) !== texte(voulu) || texte(mb.noms) !== texte(voulu)) probleme(sujet, `partie trouvée : ${texte([ma && ma.noms, mb && mb.noms])}`);
    else ok(`partie trouvée : un pseudo par camp (${texte(voulu)}), null pour le joueur sans ticket`);
  }
  // 4. Partie créée (section 25) : les pseudos s'ajoutent aux champs de la partie ; chef: 1 chez son créateur seulement.
  const codeCree = TR.codeSalon(), modeCree = mode || modes[0];
  const cr = await appareil(W, id, empreinte, sim, { choix: { ...(modeCree ? { mode: modeCree } : {}), niveau: 2, salon: codeCree, creer: 1, chef: 1 } });
  await attendre(20);
  await profil(cr, ticket({ pseudo: CAPITAINE.p, profil: 21 }));
  const en = await appareil(W, id, empreinte, sim, { choix: { salon: codeCree } });
  await attendre(20);
  await profil(en, ticket({ numero: 77, profil: 22 }));
  const sc = cr.derniereAttente || {}, se = en.derniereAttente || {}, nomsCree = texte([CAPITAINE, { u: 77 }]);
  if (sc.chef !== 1 || 'chef' in se || sc.code !== codeCree || se.code !== codeCree || texte(sc.noms) !== nomsCree || texte(se.noms) !== nomsCree || sc.moi !== 0 || se.moi !== 1) probleme(sujet, `partie créée avec pseudos : ${texte({ createur: sc, entre: se })}`);
  else ok('partie créée avec pseudos : champs de la partie, chef: 1 chez son créateur seulement, pseudos et place de chacun dans la même annonce');
  cr.recherche.send(JSON.stringify({ t: 'lancer' }));
  await Promise.all([cr.trouvee, en.trouvee]);
  await attendre(50);
  for (const o of W.objets.DUEL.values()) clearInterval(o.minuteur);
}

// --------------------------------------------------------------------------
// 3. Vrai Worker local (wrangler dev) : tests 4 et 5
// --------------------------------------------------------------------------

// Lien réseau simulé : latence (et gigue) dans chaque sens, ordre gardé comme sur TCP.
class Lien {
  constructor(latence, gigue) { this.latence = latence; this.gigue = gigue; this.prochain = 0; }
  passer(f) {
    const t = Math.max(this.prochain, Date.now() + this.latence + Math.random() * this.gigue);
    this.prochain = t;
    setTimeout(f, Math.max(0, t - Date.now()));
  }
}

async function demarrerWrangler(port) {
  // Un ancien wrangler dev encore ouvert sur ce port répondrait à la place du nouveau (avec l'ancien code).
  try { const r = await fetch(`http://127.0.0.1:${port}/etat`); if (r) throw new Error('occupé'); }
  catch (e) { if (e.message === 'occupé') throw new PanneOutil(`le port ${port} est déjà pris (ancien wrangler dev ?) : arrêtez-le avant le test`); }
  const dossier = path.join(RACINE, 'multijoueur');
  const persist = path.join(RACINE, 'captures', 'temps-reel', 'wrangler-etat');
  const enfant = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', [
    '--yes', WRANGLER, 'dev', '--port', String(port), '--ip', '127.0.0.1', '--persist-to', persist,
    '--var', 'ORIGINES:http://localhost:8080,http://127.0.0.1:8080', '--var', 'BUDGET_RELAIS_GOS:100000',
  ], { cwd: dossier, shell: process.platform === 'win32', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
  const journal = [];
  // Les morceaux de sortie peuvent couper une ligne en deux : on les recolle ligne par ligne.
  const reste = { out: '', err: '' };
  const lecteur = (cle) => (b) => {
    const t = reste[cle] + String(b);
    const morceaux = t.split(/\r?\n/);
    reste[cle] = morceaux.pop();
    for (const l of morceaux) if (l.trim()) journal.push(l);
  };
  enfant.stdout.on('data', lecteur('out'));
  enfant.stderr.on('data', lecteur('err'));
  enfant.on('exit', () => { for (const cle of ['out', 'err']) if (reste[cle].trim()) journal.push(reste[cle]); });
  const debut = Date.now();
  while (Date.now() - debut < 180000) {
    try { const r = await fetch(`http://127.0.0.1:${port}/etat`); if (r.ok) return { enfant, journal }; } catch { /* pas encore prêt */ }
    if (enfant.exitCode !== null) break;
    await attendre(1000);
  }
  arreterProcessus(enfant, port);
  throw new PanneOutil(`wrangler dev n'a pas démarré :\n${journal.slice(-20).join('\n')}`);
}

// Arrêt de wrangler dev : l'arbre de processus, puis (Windows) tout ce qui écoute encore sur son port
// ou porte « --port <port> » (npx lance wrangler, qui lance workerd : taskkill seul en laisse filer).
function arreterProcessus(enfant, port) {
  if (process.platform !== 'win32') { enfant.kill('SIGTERM'); return; }
  spawnSync('taskkill', ['/pid', String(enfant.pid), '/T', '/F'], { stdio: 'ignore' });
  if (port) {
    spawnSync('powershell', ['-NoProfile', '-Command',
      `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'wrangler.*--port ${port} ' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; ` +
      `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`,
    ], { stdio: 'ignore' });
  }
}

// Un appareil relié au vrai Worker local, à travers un lien simulé.
function appareilReseau(port, jeu, empreinteSim, sim, { latence = 0, gigue = 0, pertes = 0, nom, paisible = false, choix = {} }) {
  const montant = new Lien(latence, gigue), descendant = new Lien(latence, gigue);
  const origine = 'http://localhost:8080';
  const c = new ClientSimule({ sim, nom, paisible, envoyer: (m) => {
    const ws = c.ws;
    if (!ws || ws.readyState !== 1) return;
    const t = JSON.stringify(m);
    montant.passer(() => { if (ws.readyState === 1) ws.send(t); });
  } });
  c.coupures = 0;
  const ouvrir = (url, surMessage) => new Promise((ok, ko) => {
    const ws = new WebSocket(url, { headers: { Origin: origine } });
    ws.onopen = () => ok(ws);
    ws.onerror = () => ko(new Error(`connexion impossible : ${url}`));
    ws.onmessage = (e) => { if (e.data !== 'pong') descendant.passer(() => surMessage(JSON.parse(e.data))); };
  });
  c.chercher = async () => {
    const trouve = await new Promise((ok, ko) => {
      const params = Object.entries(choix).map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');
      c.recherche = ouvrir(`ws://127.0.0.1:${port}/tr/ws?jeu=${jeu}&sim=${empreinteSim}&proto=${TR.PROTOCOLE}${params}`, (m) => { if (m.t === 'trouve') ok(m); if (m.t === 'refus') ko(new Error(m.raison)); });
      c.recherche.catch(ko);
    });
    c.infos = trouve;
    c.trouve(trouve);
    await c.rejoindre();
    c.envoyer({ t: 'relais' });
    c.envoyer({ t: 'pret' });
  };
  // Partie à plus de 2 (ou jeu coopératif) : commencer avec les joueurs déjà réunis.
  c.lancer = async () => { const ws = await c.recherche; ws.send(JSON.stringify({ t: 'lancer' })); };
  c.rejoindre = async () => {
    c.ws = await ouvrir(`ws://127.0.0.1:${port}/tr/duel?nom=${encodeURIComponent(c.infos.duel)}&jeton=${c.infos.jeton}`, (m) => c.recevoir(m));
    c.ws.onclose = () => { c.ws = null; };
  };
  // Pertes simulées : sur TCP, une perte devient un retard ou une coupure ; on coupe parfois la connexion.
  c.minuteurPertes = pertes ? setInterval(async () => {
    if (!c.ws || Math.random() > pertes || c.fin) return;
    c.coupures++;
    try { c.ws.close(); } catch { /* fermée */ }
    c.ws = null;
    await attendre(500 + Math.random() * 2500);
    try { await c.rejoindre(); c.attendSnap = true; c.envoyer({ t: 'reprise', depuis: c.k() }); } catch { /* réessaiera */ }
  }, 10000) : 0;
  c.fermer = () => { clearInterval(c.minuteurPertes); try { c.ws?.close(); } catch { /* */ } };
  return c;
}

async function testerWrangler(jeux) {
  const port = 8797;
  const jeu = jeux[0];
  const empreinte = createHash('sha256').update(jeu.texte).digest('hex');
  const sim = chargerSim(jeu.texte);
  // Jeu coopératif, ou mode par défaut à plus de 2 places : deux joueurs ne partent pas d'eux-mêmes,
  // le dernier arrivé lance la partie.
  const lance = reunionLancee(sim);
  const tickMs = (sim.reglages && sim.reglages.tickMs) || TR.REGLAGES.tickMs;
  const reunir = async (js) => {
    const attentes = [];
    for (const j of js) { attentes.push(j.chercher()); await attendre(300); }
    if (lance) await js.at(-1).lancer();
    await Promise.all(attentes);
  };
  console.log(`\n— wrangler dev (${WRANGLER}, port ${port}, ${jeu.id}) : démarrage…`);
  const { enfant, journal } = await demarrerWrangler(port);
  const mesures = [];
  // Base d'observabilité locale vidée : seules les parties de ce test y seront.
  try { await fetch(`http://127.0.0.1:${port}/cdn-cgi/local/explorer/api/local/observability/clear`, { method: 'POST' }); } catch { /* ancienne version */ }
  try {
    const conditions = [
      { nom: 'latence 0 ms', latence: 0, gigue: 0, pertes: 0, paisible: true },
      { nom: 'latence 150 ms, gigue 60 ms, pertes', latence: 150, gigue: 60, pertes: 0.5, paisible: true },
      { nom: 'latence 400 ms, gigue 150 ms, pertes', latence: 400, gigue: 150, pertes: 0.5, paisible: true },
    ];
    const duels = [];
    for (const cond of conditions) {
      const a = appareilReseau(port, jeu.id, empreinte, sim, cond), b = appareilReseau(port, jeu.id, empreinte, sim, cond);
      // Appariés deux par deux : le second arrive pendant que le premier cherche.
      await reunir([a, b]);
      duels.push({ cond, a, b, debut: Date.now() });
    }
    // Test 4 à quatre : une partie relayée d'un mode à 4 vrais joueurs (latence 150 ms, pertes).
    const quatre = sim.modes && Object.keys(sim.modes).find((k) => sim.modes[k].equipes.length === 4 && !(sim.modes[k].robots || []).length);
    let groupe = null;
    if (quatre) {
      const cond = { nom: `${quatre}, 4 joueurs, latence 150 ms, pertes`, latence: 150, gigue: 60, pertes: 0.5, paisible: true, choix: { mode: quatre } };
      const js = [0, 1, 2, 3].map(() => appareilReseau(port, jeu.id, empreinte, sim, cond));
      const attentes = [];
      for (const j of js) { attentes.push(j.chercher()); await attendre(300); }
      await Promise.all(attentes);
      groupe = { cond, js };
    }
    // Partie réunie par « lancer » : partie privée à trois par code de salon (latence 150 ms), lancée par le dernier arrivé.
    let salon = null;
    if (lance) {
      const code = TR.codeSalon();
      const cond = { nom: `partie privée à 3 (code de salon), latence 150 ms`, latence: 150, gigue: 60, pertes: 0, paisible: true };
      const js = [0, 1, 2].map((i) => appareilReseau(port, jeu.id, empreinte, sim, { ...cond, choix: i === 0 ? { salon: code, creer: 1 } : { salon: code } }));
      await reunir(js);
      salon = { cond, js };
    }
    // Test 5 : un joueur coupé plus de 10 s → robot, puis retour.
    const x = appareilReseau(port, jeu.id, empreinte, sim, { nom: 'déconnexion' }), y = appareilReseau(port, jeu.id, empreinte, sim, { nom: 'déconnexion' });
    await reunir([x, y]);
    console.log(`  …  ${duels.length + 1 + (groupe ? 1 : 0) + (salon ? 1 : 0)} parties relayées en cours (${TICKS_WRANGLER} ticks, environ ${Math.round(TICKS_WRANGLER * tickMs / 1000)} s)`);
    await attendre(20000);
    const campY = y.camp;
    y.ws.close(); y.ws = null;
    await attendre(12500);
    const robot = x.ctl[campY] === 2;
    const prevenu = x.reseau.some((m) => m.camp === campY && m.ok === false);
    if (!prevenu) probleme('test 5', `l'autre joueur n'a pas été prévenu du problème de réseau (${JSON.stringify(x.reseau)})`);
    await y.rejoindre(); y.attendSnap = true; y.envoyer({ t: 'reprise', depuis: y.k() });
    await attendre(3000);
    const rendue = x.ctl[campY] === 0 && Math.abs(x.k() - y.k()) <= 5;
    if (!robot) probleme('test 5', `le camp du joueur coupé 12 s n'est pas passé au robot (${x.ctl})`);
    else if (!rendue) probleme('test 5', `au retour, le joueur n'a pas repris la main ou pas rattrapé (${x.ctl}, ticks ${x.k()} / ${y.k()})`);
    else ok(`test 5 : coupure de 12,5 s → robot à sa place ; retour → instantané, rattrapage (ticks ${x.k()} / ${y.k()}), il reprend la main`);

    // Attente de la fin des parties (ticks voulus).
    const finVoulue = Date.now() + (TICKS_WRANGLER * 100) + 30000;
    while (Date.now() < finVoulue && (duels.some((d) => Math.min(d.a.k(), d.b.k()) < TICKS_WRANGLER && !d.a.fin) || (groupe && Math.min(...groupe.js.map((j) => j.k())) < TICKS_WRANGLER && !groupe.js[0].fin) || (salon && Math.min(...salon.js.map((j) => j.k())) < TICKS_WRANGLER && !salon.js[0].fin))) await attendre(2000);
    if (salon) {
      const [a, ...autres] = salon.js;
      const e = autres.map((b) => ecarts(a, b));
      const ticks = Math.min(...salon.js.map((j) => j.k()));
      const sujet = `test 4 (${salon.cond.nom})`;
      if (ticks < TICKS_WRANGLER && !a.fin) probleme(sujet, `seulement ${ticks} ticks joués`);
      else if (e.some((x) => x.diff || !x.communs)) probleme(sujet, `écarts de hachage : ${JSON.stringify(e)}`);
      else if (a.ctl.filter((v) => v === 0).length !== 3) probleme(sujet, `camps ${a.ctl} (3 joueurs et un robot attendus)`);
      else ok(`${sujet} : ${ticks} ticks, ${salon.js.reduce((n, j) => n + j.ordres, 0)} ordres, 3 joueurs et un robot (${a.ctl}), aucun écart sur les 3 appareils`);
      for (const j of salon.js) j.fermer();
    }
    if (groupe) {
      const [a, ...autres] = groupe.js;
      const e = autres.map((b) => ecarts(a, b));
      const ticks = Math.min(...groupe.js.map((j) => j.k()));
      const sujet = `test 4 (${groupe.cond.nom})`;
      if (ticks < TICKS_WRANGLER && !a.fin) probleme(sujet, `seulement ${ticks} ticks joués`);
      else if (e.some((x) => x.diff)) probleme(sujet, `écarts de hachage : ${JSON.stringify(e)}`);
      else ok(`${sujet} : ${ticks} ticks${a.fin ? ' (partie finie)' : ''}, ${groupe.js.reduce((n, j) => n + j.ordres, 0)} ordres, ${groupe.js.reduce((n, j) => n + j.coupures, 0)} coupure(s), aucun écart sur les 4 appareils`);
      for (const j of groupe.js) j.fermer();
    }
    for (const d of duels) {
      const e = ecarts(d.a, d.b);
      const ticks = Math.min(d.a.k(), d.b.k());
      if (ticks < TICKS_WRANGLER && !d.a.fin) probleme(`test 4 (${d.cond.nom})`, `seulement ${ticks} ticks joués`);
      else if (e.diff) probleme(`test 4 (${d.cond.nom})`, `${e.diff} écart(s) de hachage sur ${e.communs}`);
      else ok(`test 4 (${d.cond.nom}) : ${ticks} ticks${d.a.fin ? ' (partie finie)' : ''}, ${d.a.ordres + d.b.ordres} ordres, ${d.a.coupures + d.b.coupures} coupure(s), ${e.communs} contrôles de hachage, aucun écart`);
      d.a.fermer(); d.b.fermer();
    }
    x.fermer(); y.fermer();
    await attendre(13000);   // la boucle des ticks voit l'absence et s'arrête : ligne de mesure
    // wrangler dev garde les console.log des Durable Objects dans sa base d'observabilité locale.
    try {
      const r = await fetch(`http://127.0.0.1:${port}/cdn-cgi/local/explorer/api/local/observability/query`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: "SELECT * FROM logs WHERE CAST(message AS TEXT) LIKE '%temps réel%' LIMIT 500" }),
      });
      const texte = await r.text();
      journal.push(`[observabilité] ${r.status} ${texte.slice(0, 200)}`);
      const fouiller = (x) => {
        if (typeof x === 'string') { if (x.includes('[temps réel]')) journal.push(x); }
        else if (Array.isArray(x)) x.forEach(fouiller);
        else if (x && typeof x === 'object') Object.values(x).forEach(fouiller);
      };
      try { fouiller(JSON.parse(texte)); } catch { journal.push(texte); }
    } catch (e) { journal.push(`[observabilité] ${e.message}`); }
    await new Promise((ok) => { enfant.once('exit', ok); arreterProcessus(enfant, port); setTimeout(ok, 8000); });
    for (const l of journal) {
      const i = l.indexOf('[temps réel] mesure');
      if (i >= 0) {
        // Ligne de la base d'observabilité : ["[temps réel] mesure", "{…}"] ; sinon texte brut.
        try { const x = JSON.parse(l); mesures.push(JSON.parse(x[1])); continue; } catch { /* texte brut */ }
        try { mesures.push(JSON.parse(l.slice(l.indexOf('{', i)))); } catch { /* ligne coupée */ }
      }
      if (l.includes('[temps réel] désynchronisation')) probleme('Worker', `désynchronisation signalée par le serveur : ${l.slice(0, 300)}`);
    }
    await mkdir(path.join(RACINE, 'captures', 'temps-reel'), { recursive: true });
    await writeFile(path.join(RACINE, 'captures', 'temps-reel', 'journal-wrangler.txt'), journal.join(String.fromCharCode(10)));
    await writeFile(path.join(RACINE, 'captures', 'temps-reel', 'mesures-wrangler.json'), JSON.stringify({ date: new Date().toISOString(), ticks: TICKS_WRANGLER, mesures }, null, 2));
    if (mesures.length) ok(`mesures du serveur (captures/temps-reel/mesures-wrangler.json) : ${mesures.map((m) => `${m.secondes} s, ${m.recus} messages reçus, ${m.envoyes} envoyés, ${m.ticks} ticks, ${m.desync} écart(s)`).join(' ; ')}`);
  } finally {
    arreterProcessus(enfant, port);
  }
}

// --------------------------------------------------------------------------
// 4. Navigateur : jeu dans le lanceur (tests 2 et 3)
// --------------------------------------------------------------------------

async function testerNavigateur(jeux) {
  const { chromium } = await import('playwright').catch((e) => { throw new PanneOutil(`Playwright absent : ${e.message}`); });
  const jeu = jeux[0];
  // Jeu coopératif : « Jouer en ligne » ouvre un choix (partie rapide, partie privée) ; deux joueurs
  // réunis ne partent pas d'eux-mêmes (4 places) : l'un d'eux touche « Lancer ».
  const coop = estCooperatif(chargerSim(jeu.texte));
  // Partie réunie par « lancer » (coopératif, ou mode par défaut à plus de 2 places) : l'un des joueurs lance.
  const lance = reunionLancee(chargerSim(jeu.texte));
  const rolesSecrets = !!((chargerSim(jeu.texte).essais || {}).rolesCaches);      // test 10 : salon qui reste ouvert
  const portSite = 8080, portWorker = 8798;
  const executable = process.env.CHROMIUM_PATH || undefined;
  console.log('\n— navigateur : construction du site et serveurs locaux…');
  await new Promise((ok, ko) => { const b = spawn(process.execPath, ['scripts/build-catalog.mjs'], { cwd: RACINE, stdio: 'ignore', env: { ...process.env, AVEC_RETIRES: '1' } }); b.on('exit', (c) => (c === 0 ? ok() : ko(new PanneOutil('construction du site en échec')))); });
  const site = spawn(process.execPath, ['scripts/serve.mjs'], { cwd: RACINE, env: { ...process.env, PORT: String(portSite) }, stdio: 'ignore' });
  let worker, navigateur;
  try {
    ({ enfant: worker } = await demarrerWrangler(portWorker));
    navigateur = await chromium.launch({ executablePath: executable, args: ['--use-fake-ui-for-media-stream'] })
      .catch((e) => { throw new PanneOutil(`navigateur impossible à lancer : ${e.message}`); });
  } catch (e) {
    if (worker) arreterProcessus(worker, portWorker);
    site.kill();
    throw e;
  }
  const dossierCaptures = path.join(RACINE, 'captures', 'temps-reel');
  await mkdir(dossierCaptures, { recursive: true });
  try {
    await attendre(1500);
    const base = `http://localhost:${portSite}/play?id=${jeu.id}&lang=fr`;
    const ouvrirJeu = async (contexte, suffixe = '') => {
      const page = await contexte.newPage();
      const journal = [];
      page.on('console', (m) => journal.push(m.text()));
      await page.goto(base + suffixe);
      const cadre = await (await page.waitForSelector('iframe', { timeout: 20000 })).contentFrame();
      await cadre.waitForFunction(() => !!window.JEL_TR, null, { timeout: 20000 });
      return { page, cadre, journal };
    };
    const etatPartie = (cadre) => cadre.evaluate(() => { const p = window.JEL_TR.derniere; return p ? { mode: p.mode, connexion: p.connexion, k: p.etat ? p.etat.k : 0, h: p.s ? p.s.hachage() : null, ctl: p.etat ? p.etat.ctl.slice() : null } : null; });
    const cliquerJouer = async (cadre, mode) => {
      await cadre.click('[data-tr="jouer"]', { timeout: 15000 });
      if (coop) { await cadre.click('[data-tr="rapide"]', { timeout: 5000 }); return; }
      // Mode à plusieurs (écran du jeu : boutons data-act="trMode") : choisi avant la recherche.
      if (mode) await cadre.click(`[data-act="trMode"][data-v="${mode}"]`, { timeout: 5000 });
      // Le jeu peut demander le niveau du robot de secours avant de chercher : on prend le choix proposé.
      for (let i = 0; i < 4; i++) {
        const p = await etatPartie(cadre);
        if (p && p.mode !== 'arret') return;
        const suite = await cadre.$('[data-tr="chercher"]');
        if (suite) await suite.click();
        await attendre(300);
      }
    };

    // Bouton « Lancer avec n joueurs » de l'écran de recherche (dès 2 joueurs réunis).
    const lancer = async (cadre) => {
      await cadre.waitForSelector('#trLancer:not(.hidden)', { timeout: 10000 });
      await cadre.click('#trLancer');
    };

    // Test 2 : personne d'autre → partie contre le robot en moins de 16 s, aucune requête pendant la partie.
    if (!SEULEMENT_COUPURES) {
      const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const { page, cadre } = await ouvrirJeu(contexte, `&multi=ws://localhost:${portWorker}`);
      await cliquerJouer(cadre);
      // Délai compté depuis le début de la recherche (le joueur a pu prendre son temps pour choisir le robot).
      const t0 = Date.now() - await cadre.evaluate(() => { const p = window.JEL_TR.derniere; return p && p.mode === 'recherche' ? Math.max(0, p.r.rechercheMs - (p.finRecherche - performance.now())) : 0; });
      await cadre.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'local', null, { timeout: 17000 });
      const delai = (Date.now() - t0) / 1000;
      const requetes = [];
      page.on('request', (r) => requetes.push(r.url()));
      contexte.on('websocket', (w) => requetes.push(w.url()));
      await attendre(6000);
      const p = await etatPartie(cadre);
      await page.screenshot({ path: path.join(dossierCaptures, 'seul-robot.png') });
      if (delai > 16) probleme('test 2', `partie contre le robot après ${delai.toFixed(1)} s`);
      else if (requetes.length) probleme('test 2', `requêtes pendant la partie contre le robot : ${requetes.slice(0, 5).join(', ')}`);
      else if (!(p.k > 40)) probleme('test 2', `la partie contre le robot n'avance pas (tick ${p.k})`);
      else ok(`test 2 : personne en ligne → partie contre le robot en ${delai.toFixed(1)} s, ${p.k} ticks joués en 6 s sans aucune requête réseau`);
      await contexte.close();
    }
    // Test 2 bis : hors ligne → partie contre le robot tout de suite.
    if (!SEULEMENT_COUPURES) {
      const contexte = await navigateur.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
      const { page, cadre } = await ouvrirJeu(contexte, `&multi=ws://localhost:${portWorker}`);
      await contexte.setOffline(true);
      const t0 = Date.now();
      await cliquerJouer(cadre);
      await cadre.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'local', null, { timeout: 17000 });
      const delai = (Date.now() - t0) / 1000;
      await attendre(2000);
      await page.screenshot({ path: path.join(dossierCaptures, 'hors-ligne-paysage.png') });
      if (delai > 3) probleme('test 2 (hors ligne)', `partie contre le robot après ${delai.toFixed(1)} s`);
      else ok(`test 2 : hors ligne → partie contre le robot en ${delai.toFixed(1)} s (téléphone en paysage)`);
      await contexte.close();
    }
    // Test 3 : deux joueurs → pair-à-pair ; puis pair-à-pair forcé en échec → relais.
    for (const [nom, suffixe, attendu] of SEULEMENT_COUPURES ? [] : [['pair-à-pair', '', 'p2p'], ['pair-à-pair forcé en échec', '&p2p=non', 'relais']]) {
      const c1 = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const c2 = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const j1 = await ouvrirJeu(c1, `&multi=ws://localhost:${portWorker}${suffixe}`);
      const j2 = await ouvrirJeu(c2, `&multi=ws://localhost:${portWorker}${suffixe}`);
      await cliquerJouer(j1.cadre);
      await attendre(500);
      await cliquerJouer(j2.cadre);
      if (lance) await lancer(j2.cadre);
      const enLigne = (c) => c.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'en-ligne', null, { timeout: 20000 });
      try { await Promise.all([enLigne(j1.cadre), enLigne(j2.cadre)]); } catch { /* vérifié ci-dessous */ }
      await attendre(12000);
      const [p1, p2] = await Promise.all([etatPartie(j1.cadre), etatPartie(j2.cadre)]);
      await j1.page.screenshot({ path: path.join(dossierCaptures, `${attendu}-joueur1.png`) });
      await j2.page.screenshot({ path: path.join(dossierCaptures, `${attendu}-joueur2.png`) });
      // Même état au même tick : on compare le hachage des deux appareils au tick de contrôle commun le plus récent.
      const kCommun = Math.floor(Math.min(p1.k, p2.k) / 50) * 50;
      const [h1, h2] = await Promise.all([j1.cadre, j2.cadre].map((c) => c.evaluate((k) => window.JEL_TR.derniere.s.hashDe(k), kCommun)));
      const journaux = [...j1.journal, ...j2.journal].filter((l) => l.includes('[temps réel]'));
      if (p1.mode !== 'en-ligne' || p2.mode !== 'en-ligne') probleme(`test 3 (${nom})`, `pas de partie en ligne (${p1.mode} / ${p2.mode}) — ${journaux.slice(-6).join(' | ')}`);
      else if (p1.connexion !== attendu || p2.connexion !== attendu) probleme(`test 3 (${nom})`, `mode ${p1.connexion} / ${p2.connexion} (${attendu} attendu)`);
      else if (!h1 || h1 !== h2) probleme(`test 3 (${nom})`, `états différents au tick ${kCommun} (${h1} / ${h2})`);
      else ok(`test 3 (${nom}) : partie en ligne en mode ${attendu}, ${Math.min(p1.k, p2.k)} ticks, même état sur les deux appareils (tick ${kCommun})`);
      await c1.close(); await c2.close();
      await attendre(500);
    }

    // Test 7 : modes à plusieurs (sim.modes) — 3 joueurs en étoile (pair-à-pair, puis relais forcé),
    // et une partie à 4 places lancée à 2 (bouton « Lancer » : robots aux places libres).
    const sim = chargerSim(jeu.texte);
    const modes = sim.modes ? Object.keys(sim.modes) : [];
    const trois = modes.find((k) => sim.modes[k].equipes.length === 3 && !(sim.modes[k].robots || []).length);
    const quatre = modes.find((k) => sim.modes[k].equipes.length === 4 && !(sim.modes[k].robots || []).length);
    const memeEtatTous = async (js) => {
      const ps = await Promise.all(js.map((j) => etatPartie(j.cadre)));
      const k = Math.floor((Math.min(...ps.map((x) => x.k)) - 5) / 50) * 50;
      const hs = await Promise.all(js.map((j) => j.cadre.evaluate((x) => window.JEL_TR.derniere.s.hashDe(x), k)));
      return { ok: !!hs[0] && hs.every((h) => h === hs[0]), k, ps };
    };
    for (const [nom, suffixe, attendu] of SEULEMENT_COUPURES || !trois ? [] : [['pair-à-pair en étoile', '', 'p2p'], ['relais forcé', '&p2p=non', 'relais']]) {
      const ctx = [], js = [];
      try {
        for (let i = 0; i < 3; i++) { ctx.push(await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })); js.push(await ouvrirJeu(ctx[i], `&multi=ws://localhost:${portWorker}${suffixe}`)); }
        for (const j of js) { await cliquerJouer(j.cadre, trois); await attendre(400); }
        await Promise.all(js.map((j) => j.cadre.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'en-ligne', null, { timeout: 30000 })));
        await attendre(12000);
        const m = await memeEtatTous(js);
        const liens = await Promise.all(js.map((j) => j.page.evaluate(() => window.__fmgTempsReel.etat())));
        await js[0].page.screenshot({ path: path.join(dossierCaptures, `${trois}-${attendu}-joueur1.png`) });
        const sujet = `test 7 (${trois}, ${nom})`;
        if (m.ps.some((x) => x.connexion !== attendu)) probleme(sujet, `mode ${m.ps.map((x) => x.connexion)} (${attendu} attendu)`);
        else if (m.ps.some((x) => x.ctl.length !== 3 || x.ctl.some((v) => v !== 0))) probleme(sujet, `camps ${JSON.stringify(m.ps.map((x) => x.ctl))}`);
        else if (attendu === 'p2p' && liens.find((l) => l.camp === 0).liens !== 2) probleme(sujet, `le pair horloge devrait avoir 2 liens directs (${JSON.stringify(liens)})`);
        else if (!m.ok) probleme(sujet, `états différents au tick ${m.k} (${m.ps.map((x) => x.k)})`);
        else ok(`${sujet} : 3 joueurs en ligne (${attendu}${attendu === 'p2p' ? ', 2 liens directs depuis le pair horloge' : ''}), même état sur les 3 appareils au tick ${m.k}`);
      } catch (e) {
        probleme(`test 7 (${trois}, ${nom})`, e.message);
        for (const j of js) console.log(`    journal : ${j.journal.filter((l) => l.includes('[temps réel]')).slice(-10).join(' | ')}`);
      } finally {
        for (const c of ctx) await c.close();
        await attendre(500);
      }
    }
    if (!SEULEMENT_COUPURES && quatre) {
      const ctx = [], js = [];
      const sujet = `test 7 (${quatre} lancé à 2)`;
      try {
        for (let i = 0; i < 2; i++) { ctx.push(await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })); js.push(await ouvrirJeu(ctx[i], `&multi=ws://localhost:${portWorker}`)); }
        for (const j of js) { await cliquerJouer(j.cadre, quatre); await attendre(400); }
        // Le bouton « Lancer avec 2 joueurs » apparaît chez les deux ; l'un d'eux le touche.
        await js[1].cadre.waitForSelector('#trLancer:not(.hidden)', { timeout: 8000 });
        await js[0].page.screenshot({ path: path.join(dossierCaptures, `${quatre}-recherche.png`) });
        await js[1].cadre.click('#trLancer');
        await Promise.all(js.map((j) => j.cadre.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'en-ligne', null, { timeout: 20000 })));
        await attendre(9000);
        const m = await memeEtatTous(js);
        await js[0].page.screenshot({ path: path.join(dossierCaptures, `${quatre}-lance-a-deux.png`) });
        const ctl = m.ps[0].ctl;
        if (ctl.length !== 4 || ctl.filter((v) => v === 0).length !== 2 || ctl[0] !== 0 || ctl[1] !== 0) probleme(sujet, `camps ${ctl} (2 joueurs, 2 robots attendus)`);
        else if (!m.ok) probleme(sujet, `états différents au tick ${m.k}`);
        else ok(`${sujet} : bouton « Lancer » → partie en ligne à 2 joueurs et 2 robots (${ctl}), même état sur les deux appareils au tick ${m.k} (${m.ps[0].connexion})`);
      } catch (e) {
        probleme(sujet, e.message);
        for (const j of js) console.log(`    journal : ${j.journal.filter((l) => l.includes('[temps réel]')).slice(-10).join(' | ')}`);
      } finally {
        for (const c of ctx) await c.close();
        await attendre(500);
      }
    }

    // Test 8 (partie réunie par « lancer ») : partie privée à trois par code de salon (touches à l'écran),
    // code inconnu refusé, puis départ d'un joueur par le menu : un robot prend sa place chez les autres.
    if (lance && !SEULEMENT_COUPURES) {
      const ctx = [], js = [];
      const sujet = 'test 8 (partie privée à 3 par code de salon)';
      try {
        for (let i = 0; i < 3; i++) { ctx.push(await navigateur.newContext({ viewport: i === 2 ? { width: 844, height: 390 } : { width: 390, height: 844 }, hasTouch: true, isMobile: true })); js.push(await ouvrirJeu(ctx[i], `&multi=ws://localhost:${portWorker}`)); }
        const taper = async (cadre, code) => { for (const lettre of code) await cadre.click(`[data-touche="${lettre}"]`); };
        await js[0].cadre.click('[data-tr="jouer"]');
        await creerSalon(js[0].cadre);
        await js[0].cadre.waitForFunction(() => { const el = document.getElementById('trCode'); return el && /^[A-Z2-9]{4}$/.test(el.textContent.trim()); }, null, { timeout: 8000 });
        const code = (await js[0].cadre.evaluate(() => document.getElementById('trCode').textContent)).trim();
        await js[0].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-hote.png') });
        // Un code que personne n'a ouvert : message, pas de partie.
        const faux = code[0] === 'Z' ? `Y${code.slice(1)}` : `Z${code.slice(1)}`;
        await js[1].cadre.click('[data-tr="jouer"]');
        await js[1].cadre.click('[data-tr="rejoindre"]');
        await js[1].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-pave.png') });
        await taper(js[1].cadre, faux);
        await js[1].cadre.waitForFunction(() => { const el = document.getElementById('trCodeMessage'); return el && el.textContent.trim().length > 0; }, null, { timeout: 8000 });
        const refuse = await etatPartie(js[1].cadre);
        await js[1].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-code-inconnu.png') });
        if (refuse && refuse.mode !== 'arret') probleme(sujet, `code inconnu : une partie a commencé (mode ${refuse.mode})`);
        await taper(js[1].cadre, code);
        await js[2].cadre.click('[data-tr="jouer"]');
        await js[2].cadre.click('[data-tr="rejoindre"]');
        await js[2].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-pave-paysage.png') });
        await taper(js[2].cadre, code);
        await js[0].cadre.waitForFunction(() => { const el = document.getElementById('trJoueurs'); return el && /3/.test(el.textContent); }, null, { timeout: 8000 });
        await js[0].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-3-joueurs.png') });
        await js[2].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-invite-paysage.png') });
        await lancer(js[0].cadre);
        await Promise.all(js.map((j) => j.cadre.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'en-ligne', null, { timeout: 30000 })));
        await attendre(9000);
        const m = await memeEtatTous(js);
        await js[0].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-partie.png') });
        await js[2].page.screenshot({ path: path.join(dossierCaptures, 'salon-prive-partie-paysage.png') });
        const ctl = m.ps[0].ctl;
        if (ctl.filter((v) => v === 0).length !== 3) probleme(sujet, `camps ${ctl} (3 joueurs et un robot attendus)`);
        else if (!m.ok) probleme(sujet, `états différents au tick ${m.k} (${m.ps.map((x) => x.k)})`);
        else ok(`${sujet} : code ${code} saisi au pavé de touches par deux invités, partie lancée par l'hôte, 3 joueurs et un robot (${ctl}), même état sur les 3 appareils au tick ${m.k} (${m.ps[0].connexion}) ; code inconnu refusé avec un message`);
        // Départ du troisième joueur par le menu : robot à sa place chez les deux autres, qui continuent.
        const campParti = await js[2].page.evaluate(() => window.__fmgTempsReel.etat().camp);
        await js[2].cadre.click('#b-pause');
        await js[2].cadre.click('#b-accueil');
        await attendre(2500);
        const apres = await Promise.all([etatPartie(js[0].cadre), etatPartie(js[1].cadre)]);
        const m2 = await memeEtatTous(js.slice(0, 2));
        if (apres.some((x) => x.mode !== 'en-ligne' || x.ctl[campParti] === 0)) probleme('test 8 (départ d\'un joueur)', `camp ${campParti} : ${JSON.stringify(apres.map((x) => [x.mode, x.ctl]))}`);
        else if (!m2.ok) probleme('test 8 (départ d\'un joueur)', `états différents au tick ${m2.k}`);
        else ok(`test 8 : un joueur quitte la partie par le menu → un robot tient son camp (${apres[0].ctl}) chez les deux autres, qui continuent en ligne avec le même état`);
      } catch (e) {
        probleme(sujet, e.message);
        for (const j of js) console.log(`    journal : ${j.journal.filter((l) => l.includes('[temps réel]')).slice(-10).join(' | ')}`);
      } finally {
        for (const c of ctx) await c.close();
        await attendre(500);
      }
    }

    // Test 9 (jeu d'affrontement) : partie privée à deux par code de salon (pavé de touches data-touche, code
    // dans #trCode), code inconnu refusé avec un message (#trCodeMessage), partie lancée, même état sur les deux
    // appareils. Obligatoire pour les jeux ajoutés depuis PRIVEE_DEPUIS (jeux de fête de la boucle de nuit,
    // docs/gabarit-temps-reel.md) ; pour les plus anciens, un échec n'est qu'une remarque.
    if (!coop && !SEULEMENT_COUPURES) {
      const sujet = 'test 9 (partie privée à 2 par code de salon)';
      // Sans date d'ajout (fiche pas encore complète pendant la fabrication) : traité comme un jeu nouveau.
      const ajout = String((jeu.fiche && jeu.fiche.added) || '');
      const exige = !ajout || ajout >= PRIVEE_DEPUIS;
      const ctx = [], js = [];
      try {
        for (let i = 0; i < 2; i++) { ctx.push(await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })); js.push(await ouvrirJeu(ctx[i], `&multi=ws://localhost:${portWorker}`)); }
        await js[0].cadre.click('[data-tr="jouer"]', { timeout: 15000 });
        await attendre(400);
        if (!(await js[0].cadre.$('[data-tr="creer"]'))) {
          if (exige) probleme(sujet, 'aucun bouton « Créer une partie privée » (data-tr="creer") après « Jouer en ligne »');
          else attention(sujet, 'pas de partie privée (data-tr="creer") : contrôle sauté');
        } else {
          const taper = async (cadre, code) => { for (const lettre of code) await cadre.click(`[data-touche="${lettre}"]`, { timeout: 5000 }); };
          await creerSalon(js[0].cadre);
          await js[0].cadre.waitForFunction(() => { const el = document.getElementById('trCode'); return el && /^[A-Z2-9]{4}$/.test(el.textContent.trim()); }, null, { timeout: 8000 });
          const code = (await js[0].cadre.evaluate(() => document.getElementById('trCode').textContent)).trim();
          await js[0].page.screenshot({ path: path.join(dossierCaptures, 'prive-hote.png') });
          // Un code que personne n'a ouvert : message, pas de partie.
          const faux = code[0] === 'Z' ? `Y${code.slice(1)}` : `Z${code.slice(1)}`;
          await js[1].cadre.click('[data-tr="jouer"]', { timeout: 15000 });
          await js[1].cadre.click('[data-tr="rejoindre"]', { timeout: 5000 });
          await js[1].page.screenshot({ path: path.join(dossierCaptures, 'prive-pave.png') });
          await taper(js[1].cadre, faux);
          await js[1].cadre.waitForFunction(() => { const el = document.getElementById('trCodeMessage'); return el && el.textContent.trim().length > 0; }, null, { timeout: 8000 });
          const refuse = await etatPartie(js[1].cadre);
          if (refuse && refuse.mode !== 'arret') throw new Error(`code inconnu : une partie a commencé (mode ${refuse.mode})`);
          await taper(js[1].cadre, code);
          // Mode à 2 places : la partie part seule ; sinon l'hôte touche « Lancer avec 2 joueurs ».
          const limite = Date.now() + 30000;
          let partis = false;
          while (Date.now() < limite) {
            const ps = await Promise.all(js.map((j) => etatPartie(j.cadre)));
            if (ps.every((x) => x && x.mode === 'en-ligne')) { partis = true; break; }
            const bouton = await js[0].cadre.$('#trLancer:not(.hidden)');
            if (bouton && await bouton.isVisible()) await bouton.click().catch(() => {});
            await attendre(700);
          }
          if (!partis) throw new Error('la partie privée n\'a pas commencé en ligne sur les deux appareils (30 s)');
          await attendre(6000);
          const m = await memeEtatTous(js);
          await js[1].page.screenshot({ path: path.join(dossierCaptures, 'prive-partie.png') });
          const humains = m.ps[0].ctl.filter((v) => v === 0).length;
          if (humains < 2) throw new Error(`camps ${m.ps[0].ctl} (2 joueurs attendus)`);
          if (!m.ok) throw new Error(`états différents au tick ${m.k}`);
          ok(`${sujet} : code ${code} saisi au pavé de touches, code inconnu refusé avec un message, partie lancée (${m.ps[0].ctl}), même état sur les 2 appareils au tick ${m.k} (${m.ps[0].connexion})`);
        }
      } catch (e) {
        if (exige) probleme(sujet, e.message); else attention(sujet, `${e.message} (jeu ajouté avant le ${PRIVEE_DEPUIS} : remarque seulement)`);
        for (const j of js) console.log(`    journal : ${j.journal.filter((l) => l.includes('[temps réel]')).slice(-10).join(' | ')}`);
      } finally {
        for (const c of ctx) await c.close();
        await attendre(500);
      }
    }

    // Test 10 (jeu à rôles cachés) : le salon reste ouvert sans que le serveur change. Un ami arrive avec
    // le code pendant la partie des autres : code refusé, « Attendre ici » (il ouvre le salon du même code),
    // un autre arrivant l'y rejoint, la partie part seule au bout de 30 s. La première partie n'est pas
    // touchée. --salon (long, hors contrôle automatique) : les deux premiers finissent leur partie,
    // touchent « Rejouer ensemble » et se retrouvent dans le salon du même code.
    if (coop && rolesSecrets && !SEULEMENT_COUPURES) {
      const ctx = [], js = [];
      const sujet = 'test 10 (salon qui reste ouvert)';
      try {
        for (let i = 0; i < 4; i++) { ctx.push(await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })); js.push(await ouvrirJeu(ctx[i], `&multi=ws://localhost:${portWorker}`)); }
        const taper = async (cadre, code) => { for (const lettre of code) await cadre.click(`[data-touche="${lettre}"]`); };
        const reunis = (cadre, n) => cadre.waitForFunction((k) => { const el = document.getElementById('trJoueurs'); return el && el.offsetParent && String(el.textContent).includes(String(k)); }, n, { timeout: 10000 });
        const enLigne = (j, ms) => j.cadre.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'en-ligne', null, { timeout: ms });
        await js[0].cadre.click('[data-tr="jouer"]');
        await creerSalon(js[0].cadre);
        await js[0].cadre.waitForFunction(() => { const el = document.getElementById('trCode'); return el && /^[A-Z2-9]{4}$/.test(el.textContent.trim()); }, null, { timeout: 8000 });
        const code = (await js[0].cadre.evaluate(() => document.getElementById('trCode').textContent)).trim();
        await js[1].cadre.click('[data-tr="jouer"]');
        await js[1].cadre.click('[data-tr="rejoindre"]');
        await taper(js[1].cadre, code);
        await reunis(js[0].cadre, 2);
        await lancer(js[0].cadre);
        await Promise.all([enLigne(js[0], 30000), enLigne(js[1], 30000)]);
        // L'ami arrive pendant la partie : le serveur ne connaît plus ce code.
        await js[2].cadre.click('[data-tr="jouer"]');
        await js[2].cadre.click('[data-tr="rejoindre"]');
        await taper(js[2].cadre, code);
        await js[2].cadre.waitForSelector('[data-tr="attendre"]:not(.hidden)', { timeout: 8000 });
        await js[2].page.screenshot({ path: path.join(dossierCaptures, 'salon-ouvert-code-en-partie.png') });
        await js[2].cadre.click('[data-tr="attendre"]');
        await js[2].cadre.waitForFunction((c) => { const el = document.getElementById('trCode'); return el && el.offsetParent && el.textContent.trim() === c; }, code, { timeout: 8000 });
        await js[2].page.screenshot({ path: path.join(dossierCaptures, 'salon-ouvert-attente.png') });
        await js[3].cadre.click('[data-tr="jouer"]');
        await js[3].cadre.click('[data-tr="rejoindre"]');
        await taper(js[3].cadre, code);
        await reunis(js[2].cadre, 2);
        const t0 = Date.now();
        await Promise.all([enLigne(js[2], 50000), enLigne(js[3], 50000)]);      // personne ne touche « Lancer »
        const delai = Math.round((Date.now() - t0) / 1000);
        await attendre(7000);
        const m1 = await memeEtatTous(js.slice(0, 2)), m2 = await memeEtatTous(js.slice(2, 4));
        const humains = (m) => m.ps[0].ctl.filter((v) => v === 0).length;
        if (m1.ps.some((x) => x.mode !== 'en-ligne') || !m1.ok) probleme(sujet, `la première partie a été dérangée (${m1.ps.map((x) => x.mode)}, tick ${m1.k})`);
        else if (humains(m2) !== 2 || !m2.ok) probleme(sujet, `seconde partie : camps ${m2.ps[0].ctl}, états ${m2.ok ? 'égaux' : 'différents'} au tick ${m2.k}`);
        else if (delai < 20) probleme(sujet, `départ automatique au bout de ${delai} s (30 s attendues)`);
        else ok(`${sujet} : code ${code} refusé pendant la partie, « Attendre ici », un second arrivant, départ automatique au bout de ${delai} s, 2 joueurs et des robots (${m2.ps[0].ctl}), même état au tick ${m2.k} ; première partie intacte`);
        if (args.includes('--salon')) {
          const sujet2 = 'test 10 (retour au salon après la partie)';
          await Promise.all(js.slice(0, 2).map((j) => j.cadre.waitForSelector('#bilanRejouer', { state: 'visible', timeout: 16 * 60000 })));
          await js[0].page.screenshot({ path: path.join(dossierCaptures, 'salon-ouvert-bilan.png') });
          await js[0].cadre.click('#bilanRejouer');
          await attendre(1500);
          await js[1].cadre.click('#bilanRejouer');
          await reunis(js[0].cadre, 2);
          await js[0].page.screenshot({ path: path.join(dossierCaptures, 'salon-ouvert-retour.png') });
          const codes = await Promise.all(js.slice(0, 2).map((j) => j.cadre.evaluate(() => document.getElementById('trCode').textContent.trim())));
          await Promise.all([enLigne(js[0], 50000), enLigne(js[1], 50000)]);
          await attendre(7000);
          const m3 = await memeEtatTous(js.slice(0, 2));
          if (codes.some((c) => c !== code)) probleme(sujet2, `codes ${codes} (attendu ${code})`);
          else if (humains(m3) !== 2 || !m3.ok) probleme(sujet2, `camps ${m3.ps[0].ctl}, états ${m3.ok ? 'égaux' : 'différents'} au tick ${m3.k}`);
          else ok(`${sujet2} : les deux joueurs se retrouvent dans le salon ${code}, nouvelle partie partie seule, même état au tick ${m3.k}`);
        }
      } catch (e) {
        probleme(sujet, e.message);
        for (const j of js) console.log(`    journal : ${j.journal.filter((l) => l.includes('[temps réel]')).slice(-10).join(' | ')}`);
      } finally {
        for (const c of ctx) await c.close();
        await attendre(500);
      }
    }

    // Test 6 : coupures réseau (crochet __fmgTempsReel du lanceur, actif seulement en local).
    const duo = async (suffixe) => {
      const c1 = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const c2 = await navigateur.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      const a = await ouvrirJeu(c1, `&multi=ws://localhost:${portWorker}${suffixe}`);
      const b = await ouvrirJeu(c2, `&multi=ws://localhost:${portWorker}${suffixe}`);
      await cliquerJouer(a.cadre); await attendre(500); await cliquerJouer(b.cadre);
      if (lance) await lancer(b.cadre);
      // 40 s : la toute première connexion réveille wrangler dev (démarrage à froid).
      const enLigne = (c) => c.waitForFunction(() => window.JEL_TR.derniere && window.JEL_TR.derniere.mode === 'en-ligne', null, { timeout: 40000 });
      await Promise.all([enLigne(a.cadre), enLigne(b.cadre)]);
      a.contexte = c1; b.contexte = c2;
      return [a, b];
    };
    // Bandeau de réseau du jeu : #reseau, caché par la classe « cache » ou « hidden » ; texte dans #reseauTexte s'il
    // existe, sinon dans #reseau lui-même (Casse en Douce).
    const bandeau = (c) => c.evaluate(() => {
      const el = document.getElementById('reseau');
      if (!el || el.classList.contains('cache') || el.classList.contains('hidden')) return '';
      return (document.getElementById('reseauTexte') || el).textContent;
    });
    const camp = (j) => j.page.evaluate(() => window.__fmgTempsReel.etat().camp);
    // Même état sur les deux appareils, au tick de contrôle commun le plus récent (on attend qu'il soit joué des deux côtés).
    const memeEtat = async (a, b) => {
      await attendre(6500);
      const [p1, p2] = await Promise.all([etatPartie(a.cadre), etatPartie(b.cadre)]);
      const k = Math.floor((Math.min(p1.k, p2.k) - 5) / 50) * 50;
      const [h1, h2] = await Promise.all([a.cadre, b.cadre].map((c) => c.evaluate((x) => window.JEL_TR.derniere.s.hashDe(x), k)));
      return { ok: !!h1 && h1 === h2, k, p1, p2 };
    };
    const scenarios = [
      { nom: 'relais, coupure de 9 s', suffixe: '&p2p=non', qui: 'b', ms: 9000, adversaire: true },
      { nom: 'relais, coupure de 16 s (robot en attendant)', suffixe: '&p2p=non', qui: 'b', ms: 16000, long: true },
      { nom: 'pair-à-pair, coupure du pair non horloge (6 s)', suffixe: '', qui: 'camp1', ms: 6000 },
      { nom: 'pair-à-pair, coupure du pair horloge (6 s)', suffixe: '', qui: 'camp0', ms: 6000 },
    ];
    const choix = process.env.SCENARIO ? [scenarios[Number(process.env.SCENARIO)]] : scenarios;
    for (const sc of choix) {
      let a, b;
      try {
        [a, b] = await duo(sc.suffixe);
        await attendre(3000);
        // coupe : l'appareil coupé ; autre : l'autre.
        let coupe = b, autre = a;
        if (sc.qui === 'camp0' || sc.qui === 'camp1') {
          const ca = await camp(a);
          if ((sc.qui === 'camp0') === (ca === 0)) { coupe = a; autre = b; }
        }
        const t0 = Date.now();
        await coupe.page.evaluate((ms) => window.__fmgTempsReel.couper(ms), sc.ms);
        await attendre(6000);
        const bandeauMoi = await bandeau(coupe.cadre);
        const nomCapture = sc.nom.replace(/[^a-z0-9]+/gi, '-');
        await coupe.page.screenshot({ path: path.join(dossierCaptures, `bandeau-moi-${nomCapture}.png`) });
        let bandeauAutre = '';
        if (sc.adversaire) {
          await attendre(Math.max(0, t0 + 8500 - Date.now()));
          bandeauAutre = await bandeau(autre.cadre);
          await autre.page.screenshot({ path: path.join(dossierCaptures, `bandeau-adversaire-${nomCapture}.png`) });
        }
        let modeLong = null, robotChezAutre = false;
        if (sc.long) {
          await attendre(Math.max(0, t0 + 13500 - Date.now()));
          modeLong = (await etatPartie(coupe.cadre)).mode;
          robotChezAutre = (await etatPartie(autre.cadre)).ctl.some((x, i) => x > 0);
        }
        await attendre(Math.max(0, t0 + sc.ms + 4000 - Date.now()));
        const apres = await etatPartie(coupe.cadre);
        const bandeauApres = await bandeau(coupe.cadre);
        const m = await memeEtat(a, b);
        await coupe.page.screenshot({ path: path.join(dossierCaptures, `coupure-${sc.nom.replace(/[^a-z0-9]+/gi, '-')}.png`) });
        const sujet = `test 6 (${sc.nom})`;
        if (!bandeauMoi) probleme(sujet, 'pas de bandeau « connexion perdue » sur l\'appareil coupé');
        else if (sc.adversaire && !bandeauAutre) probleme(sujet, 'pas de bandeau « problème de réseau » chez l\'adversaire');
        else if (sc.long && modeLong !== 'local') probleme(sujet, `après 13,5 s de coupure, la partie devrait continuer contre le robot (mode ${modeLong})`);
        else if (sc.long && !robotChezAutre) probleme(sujet, 'chez l\'adversaire, le robot n\'a pas pris la place du joueur coupé');
        else if (apres.mode !== 'en-ligne') probleme(sujet, `pas de retour dans la partie en ligne après la coupure (mode ${apres.mode})`);
        else if (bandeauApres) probleme(sujet, `le bandeau reste affiché après le retour du réseau (« ${bandeauApres} »)`);
        else if (!m.ok) probleme(sujet, `états différents après la reprise (tick ${m.k} ; ${m.p1.k} / ${m.p2.k})`);
        else ok(`${sujet} : bandeau « ${bandeauMoi} »${sc.adversaire ? ` ; chez l'adversaire : « ${bandeauAutre} »` : ''}${sc.long ? ' ; robot en attendant des deux côtés' : ''} ; retour en ligne aussitôt le réseau revenu, même état au tick ${m.k} (mode ${m.p1.connexion} / ${m.p2.connexion})`);
      } catch (e) {
        probleme(`test 6 (${sc.nom})`, e.message);
      } finally {
        if (problemes && (a || b)) for (const j of [a, b]) if (j) console.log(`    journal : ${j.journal.filter((l) => l.includes('[temps réel]')).slice(process.env.SCENARIO ? -60 : -12).join(' | ')}`);
        if (problemes && process.env.SCENARIO) {
          try {
            const r = await fetch(`http://127.0.0.1:${portWorker}/cdn-cgi/local/explorer/api/local/observability/query`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sql: "SELECT ts_ms, message FROM logs WHERE CAST(message AS TEXT) LIKE '%temps réel%' ORDER BY ts_ms DESC LIMIT 40" }) });
            await writeFile(path.join(dossierCaptures, 'observabilite.json'), await r.text());
            console.log('    serveur : captures/temps-reel/observabilite.json');
          } catch (e) { console.log('    serveur :', e.message); }
        }
        await a?.contexte.close(); await b?.contexte.close();
        await attendre(500);
      }
    }
  } finally {
    await navigateur.close();
    arreterProcessus(worker, portWorker);
    site.kill();
  }
}

// --------------------------------------------------------------------------

const jeux = await jeuxTempsReel();
console.log(`Temps réel : ${jeux.length} jeu(x)${jeux.length ? ` (${jeux.map((j) => j.id).join(', ')})` : ''}\n`);
if (!jeux.length) { console.log('Aucun jeu en temps réel ("temps_reel": true) : rien à contrôler.'); process.exit(0); }
testerLots();
const valides = jeux.filter((j) => testerSimulation(j));
if (valides.length) {
  // jeux.js doit contenir les simulations (comme au déploiement).
  const { contenuWorker, jeuxMultijoueurs } = await import(pathToFileURL(path.join(RACINE, 'scripts', 'multijoueur.mjs')).href);
  let texteJeux = (await contenuWorker(await jeuxMultijoueurs())).texte;
  if (ESSAI) {
    // Mise au point : la simulation seule est ajoutée au Worker sous l'id « essai-tr ».
    const j = valides[0];
    texteJeux += `\nJEUX_TR["essai-tr"] = {\n  empreinte: ${JSON.stringify(createHash('sha256').update(j.texte).digest('hex'))},\n  sim: (function (window, ${MASQUES.join(', ')}) {\n${j.texte}\n    return window.JEL_SIM;\n  })({ JEL_TR: globalThis.JEL_TR }),\n};\n`;
  }
  await writeFile(path.join(RACINE, 'multijoueur', 'src', 'jeux.js'), texteJeux, 'utf8');
  // Worker, wrangler et navigateur : le premier jeu d'affrontement (comme avant), puis le premier jeu coopératif.
  const coops = new Set(valides.filter((j) => estCooperatif(chargerSim(j.texte))).map((j) => j.id));
  const duel = valides.find((j) => !coops.has(j.id)), coop = valides.find((j) => coops.has(j.id));
  // Jeu d'affrontement réuni par « lancer » (mode par défaut à plus de 2 places : volcan-boum).
  const large = valides.find((j) => !coops.has(j.id) && reunionLancee(chargerSim(j.texte)));
  if (duel) { try { await testerWorker(valides, duel.id); } catch (e) { probleme('Worker', e.stack || e.message); } }
  if (coop) { try { await testerWorkerCooperatif(valides, coop.id); } catch (e) { probleme('Worker (jeu coopératif)', e.stack || e.message); } }
  if (large) { try { await testerWorkerCooperatif(valides, large.id, true); } catch (e) { probleme(`Worker (salle d'attente, ${large.id})`, e.stack || e.message); } }
  const premier = duel || coop;
  if (premier) { try { await testerDebit(valides, premier.id); } catch (e) { probleme(`Worker (débit, ${premier.id})`, e.stack || e.message); } }
  for (const jeu of [...new Set([duel, large].filter(Boolean))]) { try { await testerPseudos(valides, jeu.id); } catch (e) { probleme(`Worker (pseudos, ${jeu.id})`, e.stack || e.message); } }
  // Parties créées : le premier jeu qui a un mode à 3 vrais joueurs au moins.
  const aTrois = (j) => { const s = chargerSim(j.texte); return Object.keys(s.modes || {}).some((m) => TR.placesHumaines(s, m).length >= 3); };
  const pourCreees = valides.find(aTrois);
  if (pourCreees) { try { await testerPartiesCreees(fichesDe(valides), pourCreees.id); } catch (e) { probleme('Worker (parties créées)', e.stack || e.message); } }
  for (const jeu of [...new Set([duel, coop, large])]) {
    if (!jeu) continue;
    if (AVEC_WRANGLER) await testerWrangler([jeu]).catch(surErreur(`wrangler dev (${jeu.id})`));
    if (AVEC_NAVIGATEUR) await testerNavigateur([jeu]).catch(surErreur(`navigateur (${jeu.id})`));
  }
}
// Un problème du jeu l'emporte sur une panne (code 1) ; une panne seule : code 2, rien n'est décidé.
if (problemes) console.log(`\nTemps réel : ${problemes} problème(s).`);
else if (pannes) console.log(`\nTemps réel : panne de l'outil (${pannes}) : rien n'est décidé sur le jeu.`);
else console.log('\nTemps réel : tout est bon.');
process.exit(problemes ? 1 : pannes ? 2 : 0);
