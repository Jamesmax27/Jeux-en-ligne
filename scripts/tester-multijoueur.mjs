#!/usr/bin/env node
// ==========================================================================
// tester-multijoueur.mjs — robot de contrôle des jeux multijoueurs
//
//   node scripts/tester-multijoueur.mjs                moteur, Worker et tous les jeux multijoueurs
//   node scripts/tester-multijoueur.mjs <id>…          … seulement ces jeux
//   … --navigateur   en plus, chaque jeu dans le lanceur (Playwright) avec un
//                    faux serveur : salon d'attente, arrivée de vrais joueurs
//                    jusqu'à la table pleine, lancement par le chef (bouton
//                    data-multi="lancer"), départs, coupure du réseau
//                    (le jeu doit continuer contre des robots locaux) ;
//                    captures dans captures/multijoueur/<id>/
//   … --moteur       seulement le moteur et le Worker (jeu d'essai intégré)
//
// Sans réseau ni Cloudflare : le Worker (multijoueur/src/) tourne ici avec de
// faux Durable Objects. Contrôles (docs/multijoueur.md, « Critères de validation ») :
//   - règles (bloc jel-regles) : fonctions pures, sans réseau, ni date, ni
//     Math.random (le hasard passe par alea) ; places de 2 à 10, égal à
//     "places" de game.json ;
//   - mêmes états sur le serveur et sur chaque appareil (seules les actions
//     circulent) ; chaque manche se termine ; résultat bien formé ;
//   - remplacement robot → joueur et joueur → robot ; départ de n'importe
//     quel joueur sans interrompre la partie ; robot qui joue à la place d'un
//     joueur trop long ; table pleine ; manches qui s'enchaînent ;
//   - robots qu'on peut battre (un joueur fort gagne au moins une manche
//     sur 10) et qui ne jouent pas toujours pareil ;
//   - Worker : sites permis, règles et protocole identiques, répartition
//     entre parties, limite globale MAX_JOUEURS, partie libérée au départ du
//     dernier joueur ;
//   - amis (docs/consigne-amis.md) : nom de la partie donné au lanceur,
//     pseudos des places (noms), partie d'un ami rejointe ou pleine, /partie ;
//     --navigateur : pseudos reçus par le jeu, et pour un jeu "rejoindre",
//     salon de la partie de l'ami ouvert tout seul, partie pleine → message ;
//   - --navigateur : pseudos lisibles en entier dans le salon plein et à table
//     pleine (pseudo de 16 caractères, ni ellipse, ni débordement caché, ni
//     raccourci par le jeu) ; bloquant pour un jeu ajouté depuis
//     PSEUDOS_ENTIERS_DEPUIS, avertissement pour les plus anciens.
// Code de sortie : 0 = tout est bon, 1 = problème(s), 2 = panne de l'outil.
// Le mode --navigateur nécessite Playwright (ou CHROMIUM_PATH, ex. Edge).
// Téléphone imité en densité d'écran 1, et non 2 comme un vrai téléphone : à
// densité 2, les navigateurs récents (Edge 159 sur le PC du propriétaire, Chrome 159
// de certaines machines de GitHub) affichent par moments le cadre du jeu à moitié de
// sa taille et y envoient les touchers à côté du bouton visé. Le jeu se met alors en
// page pour une fenêtre minuscule : pseudos coupés lettre par lettre, plateau de
// taille négative (erreur « roundRect … Radius value … is negative » dans
// expedition-photo-de-la-savane, le-marathon-de-minuit et
// le-scriptorium-du-moine-sans-ombre), autant de faux défauts (décembre 2026 :
// « Contrôler le multijoueur » en échec sur GitHub ; mêmes échecs en local à
// densité 2, aucun à densité 1 ; même choix dans scripts/tester-sauvegarde.mjs).
// Coupure du réseau : le moteur ne passe en solo qu'une fois sa file d'affichage
// vidée (5 s relevées pour le-marathon-de-minuit) ; le test l'attend ATTENTE_SOLO_MS
// au plus. La partie doit reprendre au même point si la manche était en cours sur
// le serveur ; coupée entre deux manches (salon), elle recommence une manche contre
// des robots, comme prévu par le moteur.
// Temps maximal par jeu dans le navigateur (DELAI_JEU_MS) : au-delà, ou si la page
// du jeu plante (Playwright peut alors attendre sans fin), le jeu est nommé en échec
// et le navigateur relancé pour les jeux suivants. Sur GitHub, chaque problème
// devient une annotation ::error:: et la version du navigateur une annotation
// ::notice:: (lisibles sans les droits qu'exige le journal).
// ==========================================================================

import { readFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { jeuxMultijoueurs, contenuWorker } from './multijoueur.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT_TEST = 8126;
const MANCHES = 12;                 // manches simulées par contrôle
const ACTIONS_MAX = 3000;           // actions au plus par manche
const DELAI_JEU_MS = 180000;        // temps maximal d'un jeu dans le navigateur (voir l'en-tête)
const ATTENTE_SOLO_MS = 15000;      // connexion coupée : attente du passage en solo
const SUR_GITHUB = !!process.env.GITHUB_ACTIONS;
// Pseudos coupés (salon plein, table pleine) : bloquant pour les jeux ajoutés à partir de
// cette date ("added" de game.json) ; simple avertissement pour les plus anciens, publiés
// avant ce contrôle (décision du propriétaire, 12 novembre 2026 : à corriger à part).
const PSEUDOS_ENTIERS_DEPUIS = '2026-11-13';

const args = process.argv.slice(2);
const avecNavigateur = args.includes('--navigateur');
const moteurSeul = args.includes('--moteur');
const idsDemandes = args.filter((a) => !a.startsWith('--'));

const problemes = new Map();        // sujet → [messages]
const notes = new Map();
const probleme = (sujet, m) => (problemes.get(sujet) || problemes.set(sujet, []).get(sujet)).push(m);
const noter = (sujet, m) => (notes.get(sujet) || notes.set(sujet, []).get(sujet)).push(m);

await import('../public/multijoueur/moteur.js');
const { Arbitre, hasard, copie, problemesRegles, PROTOCOLE } = globalThis.JEL_MULTI;

// --------------------------------------------------------------------------
// Jeu d'essai du moteur : on retire 1 à 3 jetons ; parfois (hasard) un jeton
// revient ; celui qui prend le dernier jeton gagne.
// --------------------------------------------------------------------------
const REGLES_ESSAI = `window.JEL_REGLES = {
  places: 3,
  delaiBot: 300,
  depart: function (alea, places, options) { return { tas: 9 + Math.floor(alea() * 6), tour: Math.floor(alea() * places), pris: [0, 0, 0], gagnant: -1 }; },
  aQui: function (e) { return e.tour; },
  valide: function (e, s, a) { return e.gagnant < 0 && Number.isInteger(a) && a >= 1 && a <= 3 && a <= e.tas; },
  jouer: function (e, s, a, alea) {
    e.tas -= a; e.pris[s] += a;
    if (e.tas === 0) { e.gagnant = s; return e; }
    if (e.tas > 4 && alea() < 0.25) e.tas += 1;
    e.tour = (e.tour + 1) % 3;
    return e;
  },
  bot: function (e, s, alea, force) {
    var bon = e.tas % 4;
    if (bon && alea() < force) return bon;
    return 1 + Math.floor(alea() * Math.min(3, e.tas));
  },
  fin: function (e) {
    if (e.gagnant < 0) return null;
    var autres = [0, 1, 2].filter(function (s) { return s !== e.gagnant; });
    return { classement: [e.gagnant].concat(autres), scores: [0, 1, 2].map(function (s) { return s === e.gagnant ? 1 : 0; }) };
  }
};`;

// --------------------------------------------------------------------------
// 1. Règles : lecture dans un contexte isolé, mots interdits
// --------------------------------------------------------------------------

const INTERDITS = [
  [/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|importScripts|sendBeacon)\b/, 'accès au réseau'],
  [/\b(?:localStorage|sessionStorage|indexedDB|document|parent|postMessage|JEL_SAVE|JEL_I18N|FMG)\b/, 'page, stockage ou site (les règles ne font que calculer)'],
  [/\b(?:eval|Function)\s*\(|\bnew\s+Function\b|\bimport\s*\(/, 'code fabriqué à la volée (eval, Function, import)'],
  [/\b(?:setTimeout|setInterval|requestAnimationFrame)\b/, 'minuterie (l\'arbitre décide du temps)'],
  [/\bDate\b|\bperformance\b/, 'heure (même résultat sur le serveur et sur chaque appareil : pas de Date)'],
  [/\bMath\.random\b|\bcrypto\b/, 'hasard non reproductible (utiliser alea, donné par l\'arbitre)'],
];

function lireRegles(texte, sujet) {
  // Les commentaires ne comptent pas pour les mots interdits.
  const code = texte.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:"'\\])\/\/.*$/gm, '$1');
  for (const [motif, quoi] of INTERDITS) {
    const m = motif.exec(code);
    if (m) probleme(sujet, `règles (jel-regles) : « ${m[0].trim()} » interdit — ${quoi}`);
  }
  try {
    // Mode strict, comme dans le Worker (module ES) ; window = objet vide.
    const r = vm.runInNewContext(`"use strict"; (function (window) {\n${texte}\n;return window.JEL_REGLES; })({})`, {}, { timeout: 3000 });
    const p = problemesRegles(r);
    for (const x of p) probleme(sujet, `règles (jel-regles) : ${x}`);
    return p.length ? null : r;
  } catch (e) {
    probleme(sujet, `règles (jel-regles) : erreur à la lecture (${e.message})`);
    return null;
  }
}

// --------------------------------------------------------------------------
// 2. Arbitre : parties simulées
// --------------------------------------------------------------------------

// Horloge et hasard reproductibles pour l'arbitre.
function banc(r, reglages = {}) {
  let t = 1_000_000;
  const graine = hasard(reglages.graine ?? 7);
  const boites = new Map();      // cle → messages reçus (null = tous)
  const tous = [];
  const arbitre = new Arbitre(r, {
    maintenant: () => t,
    alea: graine,
    envoyer: (cle, m) => {
      const copieM = copie(m);
      if (cle === null) { tous.push(copieM); for (const b of boites.values()) b.push(copieM); }
      else (boites.get(cle) || boites.set(cle, []).get(cle)).push(copieM);
    },
    ...reglages,
  });
  return {
    arbitre, tous, boites,
    avancerHorloge(ms) { t += ms; },
    heure: () => t,
    boite(cle) { return boites.get(cle) || boites.set(cle, []).get(cle); },
  };
}

// Copie d'un appareil : refait l'état à partir des seuls messages.
function replique(r) {
  const c = { etat: null, n: 0, ecarts: [] };
  c.appliquer = (m) => {
    if (m.t === 'bienvenue') { c.etat = copie(m.etat); c.n = m.n; }
    else if (m.t === 'manche') { c.etat = r.depart(hasard(m.g), r.places, copie(m.o)); c.n = m.n; }
    else if (m.t === 'action') {
      if (m.n !== c.n + 1) c.ecarts.push(`message ${m.n} reçu après ${c.n}`);
      c.etat = r.jouer(copie(c.etat), m.s, copie(m.a), hasard(m.g));
      c.n = m.n;
    }
  };
  return c;
}

// Fait jouer les vrais joueurs (cles) avec le robot des règles, jusqu'à la fin
// de la manche en cours. Renvoie false si la manche ne se termine pas.
function jouerManche(b, r, joueurs, force = 0.5, alea = hasard(99)) {
  const a = b.arbitre;
  for (let i = 0; i < ACTIONS_MAX && a.phase === 'jeu'; i++) {
    const s = r.aQui(a.etat);
    const cle = a.sieges[s];
    if (cle === null || !joueurs.includes(cle)) return a.phase !== 'jeu';
    const action = r.bot(copie(a.etat), s, alea, force);
    a.recevoir(cle, { t: 'action', n: a.n, a: action });
  }
  return a.phase !== 'jeu';
}

function resultatBienForme(res, places) {
  if (!res || !Array.isArray(res.classement) || !res.classement.length) return 'fin(etat) : "classement" (liste des places, du 1er au dernier) manquant';
  if (res.classement.some((s) => !Number.isInteger(s) || s < 0 || s >= places) || new Set(res.classement).size !== res.classement.length) return 'fin(etat) : "classement" contient une place invalide ou en double';
  if (res.scores !== undefined && (!Array.isArray(res.scores) || res.scores.length !== places || res.scores.some((x) => typeof x !== 'number'))) return 'fin(etat) : "scores" doit donner un nombre par place';
  return null;
}

function testerArbitre(r, sujet) {
  const places = r.places;
  const regles = globalThis.JEL_MULTI.completer(r);

  // a) Déterminisme : même graine, même départ et mêmes coups.
  for (let g = 1; g <= 5; g++) {
    const e1 = JSON.stringify(r.depart(hasard(g), places, { manche: 1 }));
    const e2 = JSON.stringify(r.depart(hasard(g), places, { manche: 1 }));
    if (e1 !== e2) { probleme(sujet, 'depart() ne donne pas le même état avec la même graine (hasard hors de alea ?)'); break; }
  }

  // b) Manches complètes, un vrai joueur, robots partout ailleurs ; une copie
  //    d'appareil doit suivre exactement l'état du serveur.
  {
    const b = banc(r, { graine: 11 });
    const a = b.arbitre;
    const copieA = replique(r);
    const s0 = a.rejoindre('A');
    if (s0 !== 0 && !(Number.isInteger(s0) && s0 >= 0)) probleme(sujet, `premier joueur : place ${s0} au lieu d'une place de robot`);
    a.demarrer();
    let resultats = 0;
    let identiques = true;
    for (let m = 0; m < MANCHES; m++) {
      if (!jouerManche(b, r, ['A'])) { probleme(sujet, `manche ${a.manche} : ne se termine pas (${ACTIONS_MAX} actions)`); break; }
      for (const msg of b.boite('A').splice(0)) copieA.appliquer(msg);
      if (JSON.stringify(copieA.etat) !== JSON.stringify(a.etat)) { identiques = false; break; }
      const err = resultatBienForme(r.fin(a.etat), places);
      if (err) { probleme(sujet, err); break; }
      resultats++;
      b.avancerHorloge(regles.pauseManche + 50000);
      if (a.prochainReveil() === null) { probleme(sujet, 'fin de manche : aucun réveil prévu pour la manche suivante'); break; }
      a.reveil();
      if (a.phase !== 'jeu') { probleme(sujet, 'la manche suivante ne commence pas après la pause'); break; }
    }
    if (!identiques) probleme(sujet, 'l\'état refait sur l\'appareil (messages seuls) diffère de celui du serveur : jouer() ou depart() utilisent autre chose que leurs arguments et alea');
    if (copieA.ecarts.length) probleme(sujet, `messages manquants : ${copieA.ecarts[0]}`);
    noter(sujet, `${resultats} manches complètes (1 vrai joueur, ${places - 1} robots), états identiques sur le serveur et l'appareil`);
  }

  // c) Remplacement dans les deux sens et départs.
  {
    const b = banc(r, { graine: 23, delaiJoueur: 20000 });
    const a = b.arbitre;
    a.rejoindre('A');
    a.demarrer();
    const sB = a.rejoindre('B');
    const copieB = replique(r);
    for (const m of b.boite('B').splice(0)) copieB.appliquer(m);
    if (regles.remplacement === 'tour') {
      if (!(Number.isInteger(sB) && sB >= 0) || a.sieges[sB] !== 'B') probleme(sujet, 'arrivée d\'un 2e joueur : il ne prend pas la place d\'un robot');
      else if (a.flagsSieges().filter(Boolean).length !== 2) probleme(sujet, 'arrivée d\'un 2e joueur : les places annoncées ne comptent pas 2 vrais joueurs');
    } else {
      if (sB !== -1) probleme(sujet, 'remplacement « manche » : le 2e joueur devrait attendre la manche suivante');
      jouerManche(b, r, ['A']);
      b.avancerHorloge(regles.pauseManche + 1);
      a.reveil();
      if (!a.sieges.includes('B')) probleme(sujet, 'remplacement « manche » : le 2e joueur n\'a pas de place à la manche suivante');
    }
    for (const m of b.boite('B').splice(0)) copieB.appliquer(m);
    if (JSON.stringify(copieB.etat) !== JSON.stringify(a.etat)) probleme(sujet, 'arrivée en cours de partie : l\'état envoyé au nouveau joueur ne correspond pas');
    // A s'en va pendant la manche : un robot reprend, la manche continue jusqu'au bout.
    jouerManche(b, r, ['B']);
    const avant = a.n;
    a.quitter('A');
    if (a.sieges.includes('A')) probleme(sujet, 'départ d\'un joueur : sa place n\'est pas rendue à un robot');
    if (!jouerManche(b, r, ['B'])) probleme(sujet, 'départ d\'un joueur : la manche ne va plus au bout');
    if (a.n <= avant && a.phase === 'jeu') probleme(sujet, 'départ d\'un joueur : la partie s\'est arrêtée');
    a.quitter('B');
    if (!a.estVide()) probleme(sujet, 'départ de tous les joueurs : la partie n\'est pas vide');
    noter(sujet, `remplacement robot → joueur et joueur → robot (${regles.remplacement === 'tour' ? 'tout de suite' : 'à la manche suivante'}), départs sans interruption`);
  }

  // d) Table pleine, puis joueur trop long : son robot joue à sa place.
  {
    const b = banc(r, { graine: 31 });
    const a = b.arbitre;
    const cles = [];
    for (let i = 0; i < places; i++) { cles.push(`J${i}`); a.rejoindre(`J${i}`); if (i === 0) a.demarrer(); }
    if (a.rejoindre('trop') !== null) probleme(sujet, `table pleine (${places} vrais joueurs) : un joueur de plus est accepté`);
    if (regles.remplacement === 'tour' && a.flagsSieges().some((x) => !x)) probleme(sujet, 'table pleine : il reste des robots alors que tous les joueurs sont arrivés');
    if (a.phase === 'jeu') {
      const avant = a.n;
      // Temps laissé au joueur, compté après l'affichage des coups des robots.
      if (a.prochainReveil() === null) probleme(sujet, 'tour d\'un vrai joueur : aucun réveil prévu (temps laissé au joueur)');
      b.avancerHorloge(Math.max(regles.delaiJoueur, (a.prochainReveil() ?? 0) - b.heure()) + 1);
      a.reveil();
      if (a.n === avant && a.phase === 'jeu') probleme(sujet, 'joueur trop long : son robot ne joue pas à sa place');
      else if (!b.tous.some((m) => m.t === 'action' && m.auto)) probleme(sujet, 'joueur trop long : l\'action n\'est pas marquée « auto »');
    }
    noter(sujet, `table pleine à ${places} vrais joueurs ; robot à la place d'un joueur après ${regles.delaiJoueur / 1000} s`);
  }

  // f) Salon d'attente (en ligne) : pas de manche avant le lancement par le chef, arrivées dans le
  //    salon, seul le chef lance, retour au salon après la manche, chef remplacé à son départ,
  //    lancement automatique au bout de attenteSalon.
  {
    const b = banc(r, { graine: 41, salon: true });
    const a = b.arbitre;
    const sA = a.rejoindre('A');
    a.demarrer();
    if (a.phase !== 'salon' || b.tous.some((m) => m.t === 'manche')) probleme(sujet, 'salon : la manche commence sans attendre le lancement');
    if (!b.tous.some((m) => m.t === 'salon')) probleme(sujet, 'salon : message « salon » absent');
    const sB = a.rejoindre('B');
    if (!(Number.isInteger(sB) && sB >= 0) || a.sieges[sB] !== 'B') probleme(sujet, 'salon : un arrivant ne prend pas la place d\'un robot');
    if (a.siegeChef() !== sA) probleme(sujet, 'salon : le premier arrivé n\'est pas le chef');
    a.recevoir('B', { t: 'lancer' });
    if (a.phase !== 'salon') probleme(sujet, 'salon : un joueur qui n\'est pas le chef a pu lancer la manche');
    a.recevoir('A', { t: 'lancer' });
    if (a.phase !== 'jeu') probleme(sujet, 'salon : le chef ne peut pas lancer la manche');
    if (!jouerManche(b, r, ['A', 'B'])) probleme(sujet, 'salon : la manche ne se termine pas');
    else if (a.phase !== 'salon') probleme(sujet, 'salon : après la manche, retour au salon attendu');
    a.quitter('A');
    if (a.siegeChef() !== sB) probleme(sujet, 'salon : au départ du chef, le joueur suivant ne devient pas chef');
    const derniers = b.tous.filter((m) => m.t === 'sieges');
    if (derniers[derniers.length - 1]?.chef !== sB) probleme(sujet, 'salon : le nouveau chef n\'est pas annoncé');
    b.avancerHorloge(globalThis.JEL_MULTI.completer(r).attenteSalon + 1);
    a.reveil();
    if (a.phase !== 'jeu') probleme(sujet, 'salon : la manche ne part pas seule au bout de l\'attente');
    noter(sujet, 'salon : arrivées, lancement par le chef seul, retour au salon, nouveau chef, lancement automatique');
  }

  // e) Robots : on peut les battre, et ils varient.
  {
    let victoiresFort = 0, total = 0;
    const gagnants = new Set();
    const empreintes = new Set();
    for (let m = 0; m < 40; m++) {
      const b = banc(r, { graine: 100 + m, enchainer: false });
      const a = b.arbitre;
      a.rejoindre('fort');
      a.demarrer();
      empreintes.add(JSON.stringify(b.tous.filter((x) => x.t === 'action').slice(0, 6).map((x) => x.a)));
      if (!jouerManche(b, r, ['fort'], 1, hasard(500 + m))) continue;
      const res = r.fin(a.etat);
      total++;
      if (res?.classement?.[0] === a.sieges.indexOf('fort')) victoiresFort++;
      if (res?.classement) gagnants.add(res.classement[0]);
    }
    if (total && victoiresFort / total < 0.1) probleme(sujet, `robots imbattables : un joueur qui joue au mieux ne gagne que ${victoiresFort} manche(s) sur ${total}`);
    if (empreintes.size < 3) probleme(sujet, 'robots trop prévisibles : les premiers coups sont presque toujours les mêmes');
    noter(sujet, `joueur fort contre ${places - 1} robots : ${victoiresFort} victoire(s) sur ${total} ; ${gagnants.size} gagnant(s) différent(s)`);
  }
}

// --------------------------------------------------------------------------
// 3. Worker (multijoueur/src/) avec de faux Durable Objects
// --------------------------------------------------------------------------

class FausseReponse {
  constructor(corps = null, init = {}) {
    this.status = init.status ?? 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.webSocket = init.webSocket ?? null;
    this.corps = corps;
    this.headers = new Map(Object.entries(init.headers || {}));
  }
  async json() { return JSON.parse(this.corps); }
  async text() { return String(this.corps ?? ''); }
}

class FausseRequete {
  constructor(entree, init = {}) {
    const base = entree instanceof FausseRequete ? entree : null;
    this.url = String(base ? (init.url || base.url) : entree);
    if (entree instanceof FausseRequete === false && init instanceof FausseRequete) {
      this.entetes = new Map(init.entetes);
      this.corps = init.corps;
    } else {
      this.entetes = new Map(Object.entries(init.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
      this.corps = init.body ?? null;
    }
    this.headers = { get: (n) => this.entetes.get(n.toLowerCase()) ?? null };
  }
  async json() { return JSON.parse(this.corps); }
}

class FausseSocket {
  constructor() { this.recus = []; this.fermee = false; this.attache = null; this.autre = null; }
  send(texte) { if (this.fermee) throw new Error('fermée'); this.autre.recus.push(JSON.parse(texte)); }
  close() { this.fermee = true; if (this.autre) this.autre.fermee = true; }
  serializeAttachment(x) { this.attache = JSON.parse(JSON.stringify(x)); }
  deserializeAttachment() { return this.attache; }
}

function fauxEtat() {
  const donnees = new Map();
  const sockets = [];
  return {
    alarme: null,
    sockets,
    storage: {
      get: async (k) => copie(donnees.get(k)),
      put: async (k, v) => { donnees.set(k, copie(v)); },
      deleteAll: async () => { donnees.clear(); },
      setAlarm: async function (t) { this.parent.alarme = t; },
      getAlarm: async function () { return this.parent.alarme; },
      deleteAlarm: async function () { this.parent.alarme = null; },
      taille: () => donnees.size,
    },
    acceptWebSocket(ws, tags) { ws.tags = tags; sockets.push(ws); },
    getWebSockets(tag) { return sockets.filter((ws) => !ws.fermee && (!tag || ws.tags.includes(tag))); },
    setWebSocketAutoResponse() {},
  };
}

// Worker monté avec de faux Durable Objects (un jeu d'essai, MAX_JOUEURS = 5).
async function monterWorker(jeuxDuWorker, envPlus = {}) {
  globalThis.Response = FausseReponse;
  globalThis.Request = FausseRequete;
  globalThis.WebSocketPair = function () { const c = new FausseSocket(), s = new FausseSocket(); c.autre = s; s.autre = c; this[0] = c; this[1] = s; };

  const { JEUX } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'jeux.js')).href);
  for (const [id, fiche] of Object.entries(jeuxDuWorker)) JEUX[id] = fiche;
  const worker = (await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'index.js')).href)).default;
  const { Partie } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'partie.js')).href);
  const { Accueil } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'accueil.js')).href);

  const objets = { PARTIE: new Map(), ACCUEIL: new Map() };
  const etats = new Map();
  const env = { MAX_JOUEURS: '5', ...envPlus };
  for (const [nom, Classe] of [['PARTIE', Partie], ['ACCUEIL', Accueil]]) {
    env[nom] = {
      idFromName: (n) => n,
      get: (n) => ({
        fetch: async (entree, init) => {
          if (!objets[nom].has(n)) { const e = fauxEtat(); e.storage.parent = e; etats.set(`${nom}:${n}`, e); objets[nom].set(n, new Classe(e, env)); }
          const req = entree instanceof FausseRequete ? entree : new FausseRequete(entree, init);
          return objets[nom].get(n).fetch(req);
        },
      }),
    };
  }
  const [id, fiche] = Object.entries(jeuxDuWorker)[0];
  const origine = 'https://freemicrogames.com';
  const connexion = (entetes = {}, params = {}) => worker.fetch(new FausseRequete(
    `https://multi.freemicrogames.com/ws?jeu=${params.jeu ?? id}&regles=${params.regles ?? fiche.empreinte}&proto=${params.proto ?? PROTOCOLE}${params.partie ? `&partie=${params.partie}` : ''}`,
    { headers: { Upgrade: 'websocket', Origin: origine, ...entetes } },
  ), env);
  return { worker, env, objets, etats, id, fiche, origine, connexion };
}

// Amis (docs/consigne-amis.md) : nom de la partie donné au lanceur, pseudos des
// joueurs (ticket signé), partie d'un ami rejointe (« Rejoindre »), /partie.
async function testerWorkerAmis(sujet, jeuxDuWorker) {
  const { worker, env, objets, etats, id, fiche, origine, connexion } = await monterWorker(jeuxDuWorker, { MULTI_SECRET: 'secret-test', MAX_JOUEURS: '20' });
  const { signerTicket } = await import(pathToFileURL(path.join(RACINE, 'multijoueur', 'src', 'ticket.js')).href);
  const places = fiche.regles.places;
  const etatPartie = async (nom) => (await (await worker.fetch(new FausseRequete(`https://multi.freemicrogames.com/partie?jeu=${id}&nom=${nom}`, { headers: { Origin: origine } }), env)).json?.()) ?? null;

  const a = (await connexion()).webSocket;
  const nomA = [...objets.PARTIE.keys()][0];
  if (!a?.recus.some((m) => m.t === 'fmg-partie' && m.nom === nomA)) probleme(sujet, 'Worker : le lanceur ne reçoit pas le nom de sa partie ({ t: "fmg-partie" })');
  const sockets = () => etats.get(`PARTIE:${nomA}`).sockets;
  const serveurDe = (client) => sockets().find((x) => x.autre === client);
  const ticket = await signerTicket('secret-test', { profil: 7, jeu: id, expiration: Date.now() + 60000, pseudo: 'Léa', numero: 4821 });
  const partieA = objets.PARTIE.get(nomA);
  await partieA.webSocketMessage(serveurDe(a), JSON.stringify({ t: 'profil', ticket }));
  const siegeA = partieA.arbitre.sieges.indexOf(serveurDe(a).tags[0]);
  const noms = [...a.recus].reverse().find((m) => m.t === 'noms');
  if (!noms || noms.noms?.[siegeA]?.p !== 'Léa' || noms.noms[siegeA].u !== 4821) probleme(sujet, `Worker : pseudo du joueur (ticket) pas envoyé aux appareils ({ t: "noms" }) : ${JSON.stringify(noms)}`);

  // Une autre partie se crée à côté (table pleine), puis un ami demande la partie A précise.
  const etat1 = await etatPartie(nomA);
  if (etat1?.etat !== 'ouverte') probleme(sujet, `Worker : /partie d'une partie avec des places : ${JSON.stringify(etat1)} au lieu de « ouverte »`);
  const b = (await connexion({}, { partie: nomA })).webSocket;
  if (!b?.recus.some((m) => m.t === 'fmg-partie' && m.nom === nomA)) probleme(sujet, 'Worker : « Rejoindre » ne mène pas dans la partie de l\'ami');
  if (!b?.recus.some((m) => m.t === 'noms' && m.noms?.[siegeA]?.p === 'Léa')) probleme(sujet, 'Worker : l\'arrivant ne reçoit pas les pseudos des joueurs déjà là');
  for (let k = 2; k < places; k++) await connexion({}, { partie: nomA });
  const etat2 = await etatPartie(nomA);
  if (etat2?.etat !== 'pleine') probleme(sujet, `Worker : /partie d'une partie pleine : ${JSON.stringify(etat2)} au lieu de « pleine »`);
  const c = (await connexion({}, { partie: nomA })).webSocket;
  const nomC = c?.recus.find((m) => m.t === 'fmg-partie')?.nom;
  if (!nomC || nomC === nomA) probleme(sujet, 'Worker : partie de l\'ami pleine : le joueur devrait aller dans une autre partie (et le lanceur le voir)');
  const inconnue = await etatPartie(`${id}.00000000-0000-4000-8000-000000000000`);
  if (inconnue?.etat !== 'introuvable') probleme(sujet, `Worker : /partie d'une partie inconnue : ${JSON.stringify(inconnue)}`);
  // Départ du joueur au pseudo : les autres reçoivent la liste à jour.
  serveurDe(a).fermee = true;
  await partieA.webSocketClose(serveurDe(a) || sockets()[0], 1001);
  const apres = [...b.recus].reverse().find((m) => m.t === 'noms');
  if (apres?.noms?.some((x) => x?.p === 'Léa')) probleme(sujet, 'Worker : après le départ d\'un joueur, son pseudo reste affiché');
  noter(sujet, 'Worker (amis) : nom de la partie au lanceur, pseudos des joueurs, partie d\'un ami rejointe, partie pleine → autre partie, /partie');
}

async function testerWorker(sujet, jeuxDuWorker) {
  const { worker, env, objets, etats, fiche, connexion } = await monterWorker(jeuxDuWorker);

  const etatRep = await worker.fetch(new FausseRequete('https://multi.freemicrogames.com/etat'), env);
  if (etatRep.status !== 200 || !(await etatRep.json()).version) probleme(sujet, 'Worker : /etat ne répond pas');
  if ((await connexion({ Origin: 'https://autre-site.example' })).status !== 403) probleme(sujet, 'Worker : une connexion d\'un autre site est acceptée');
  if ((await connexion({}, { regles: '0'.repeat(64) })).status !== 409) probleme(sujet, 'Worker : des règles différentes sont acceptées');
  if ((await connexion({}, { proto: 999 })).status !== 409) probleme(sujet, 'Worker : un autre protocole est accepté');
  if ((await connexion({}, { jeu: 'jeu-inconnu' })).status !== 404) probleme(sujet, 'Worker : un jeu inconnu est accepté');

  // Joueurs : les premiers se retrouvent dans la même partie, la suivante s'ouvre quand elle est pleine.
  const places = fiche.regles.places;
  const clients = [];
  for (let i = 0; i < 5; i++) {
    const r = await connexion();
    if (r.status !== 101) { probleme(sujet, `Worker : joueur ${i + 1} refusé (${r.status})`); break; }
    clients.push(r.webSocket);
  }
  const parties = [...objets.PARTIE.keys()];
  if (parties.length !== Math.ceil(5 / places)) probleme(sujet, `Worker : 5 joueurs pour des parties de ${places} places devraient ouvrir ${Math.ceil(5 / places)} partie(s) (${parties.length})`);
  const premier = clients[0];
  if (!premier?.recus.some((m) => m.t === 'bienvenue')) probleme(sujet, 'Worker : pas de message de bienvenue');
  if (!premier?.recus.some((m) => m.t === 'salon')) probleme(sujet, 'Worker : pas de salon d\'attente à l\'arrivée');
  if (premier?.recus.some((m) => m.t === 'manche')) probleme(sujet, 'Worker : la manche commence avant le lancement par le chef');

  // Limite globale : MAX_JOUEURS = 5.
  if (clients.length === 5 && (await connexion()).status !== 503) probleme(sujet, 'Worker : la limite MAX_JOUEURS n\'est pas respectée');

  // Le chef (premier arrivé) lance la manche : places vides tenues par des robots.
  const nomPartie = parties[0];
  const partie = objets.PARTIE.get(nomPartie);
  const socketDe = (cle) => etats.get(`PARTIE:${nomPartie}`).sockets.find((x) => x.tags.includes(cle));
  const chef = partie.arbitre?.chef();
  if (chef) await partie.webSocketMessage(socketDe(chef), JSON.stringify({ t: 'lancer' }));
  if (partie.arbitre?.phase !== 'jeu' && partie.arbitre?.phase !== 'salon') probleme(sujet, 'Worker : phase inattendue après le lancement');
  if (!premier?.recus.some((m) => m.t === 'manche')) probleme(sujet, 'Worker : le chef ne peut pas lancer la manche');

  // Un coup d'un vrai joueur parvient à tous ceux de sa partie.
  const a = partie.arbitre;
  if (a && a.phase === 'jeu') {
    const s = fiche.regles.aQui(a.etat);
    const cle = a.sieges[s];
    const ws = socketDe(cle);
    if (ws) {
      const action = fiche.regles.bot(copie(a.etat), s, hasard(3), 0.5);
      const avant = a.n;
      await partie.webSocketMessage(ws, JSON.stringify({ t: 'action', n: a.n, a: action }));
      if (partie.arbitre.n <= avant) probleme(sujet, 'Worker : le coup d\'un joueur n\'est pas joué');
      const autre = clients.find((c) => c !== ws.autre && etats.get(`PARTIE:${nomPartie}`).sockets.some((x) => x.autre === c));
      if (autre && !autre.recus.some((m) => m.t === 'action' && m.n === avant + 1)) probleme(sujet, 'Worker : les autres joueurs ne reçoivent pas le coup');
    }
  }

  // Joueur trop long (alarme) puis départ de tous : partie libérée, accueil à jour.
  const etatPartie = etats.get(`PARTIE:${nomPartie}`);
  if (partie.arbitre?.echeance) {
    partie.arbitre.echeance.quand = Date.now() - 1;
    const avant = partie.arbitre.n;
    await partie.alarm();
    if (partie.arbitre && partie.arbitre.n === avant && partie.arbitre.phase === 'jeu') probleme(sujet, 'Worker : à l\'alarme, le robot ne joue pas à la place du joueur trop long');
  }
  for (const ws of [...etatPartie.sockets]) { ws.fermee = true; await partie.webSocketClose(ws, 1001); }
  if (etatPartie.storage.taille() !== 0 || etatPartie.alarme !== null) probleme(sujet, 'Worker : partie sans joueur pas libérée (stockage ou alarme restants)');
  const accueil = objets.ACCUEIL.get('accueil');
  if (accueil?.parties?.[nomPartie]) probleme(sujet, 'Worker : l\'accueil garde une partie vide');
  noter(sujet, 'Worker : sites permis, règles et protocole contrôlés, répartition entre parties, limite globale, salon et lancement par le chef, coups transmis, alarme, partie libérée');
}

// --------------------------------------------------------------------------
// 4. Dans le lanceur (--navigateur) : faux serveur qui arbitre avec les règles du jeu
// --------------------------------------------------------------------------

async function testerNavigateur(jeux) {
  let playwright;
  try { playwright = await import('playwright'); }
  catch { console.error('Le mode --navigateur nécessite Playwright : npm install --no-save playwright'); process.exit(2); }
  const build = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'build-catalog.mjs')], { encoding: 'utf8' });
  if (build.status !== 0) { console.error(build.stdout, build.stderr); process.exit(2); }
  const serveur = spawn(process.execPath, [path.join(RACINE, 'scripts', 'serve.mjs')], { env: { ...process.env, PORT: String(PORT_TEST) }, stdio: 'ignore' });
  const base = `http://localhost:${PORT_TEST}`;
  const lancerNavigateur = () => playwright.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  let navigateur = await lancerNavigateur();
  // Version du navigateur : les défauts de la densité 2 dépendent d'elle (voir l'en-tête).
  console.log(`${SUR_GITHUB ? '::notice::' : ''}multijoueur testé avec le navigateur ${navigateur.version()}`);
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(base)).ok) break; } catch { /* pas prêt */ } await attendre(100); }
    for (const { id, regles: r } of jeux) {
      // DELAI_JEU_MS au plus par jeu ; page plantée ou test sans réponse : jeu nommé en échec,
      // navigateur relancé. Le test abandonné continue sur le navigateur fermé : ses problèmes
      // et ses notes sont ignorés (etat.abandonne).
      const etat = { etape: 'ouverture du contexte', abandonne: false };
      let minuteur, plante;
      const delai = new Promise((ok) => { minuteur = setTimeout(() => ok('delai'), DELAI_JEU_MS); });
      const plantage = new Promise((ok) => { plante = () => ok('plantage'); });
      const essai = testerJeuNavigateur(navigateur, base, id, r, etat, () => plante())
        .then(() => 'fini', (err) => { if (!etat.abandonne) probleme(id, `navigateur : ${String(err?.message).split('\n')[0]}`); return 'fini'; });
      const fin = await Promise.race([essai, delai, plantage]);
      clearTimeout(minuteur);
      if (fin === 'fini') continue;
      etat.abandonne = true;
      probleme(id, `navigateur : test abandonné, ${fin === 'plantage' ? 'page du jeu plantée' : `plus de ${DELAI_JEU_MS / 1000} s sur ce jeu`} (étape « ${etat.etape} ») ; navigateur relancé pour les jeux suivants`);
      await Promise.race([navigateur.close().catch(() => {}), attendre(15000)]);
      // Sur GitHub (machine jetable), un navigateur figé qui ne se ferme pas est arrêté de force.
      if (SUR_GITHUB) spawnSync('pkill', ['-9', '-f', '--', '--remote-debugging-pipe']);
      navigateur = await lancerNavigateur();
    }
  } finally {
    await Promise.race([navigateur.close().catch(() => {}), attendre(15000)]);
    serveur.kill();
  }
}

// Un jeu dans le lanceur : salon, table pleine, départs, coupure du réseau, puis
// « Rejoindre ». etat.etape : étape en cours (nommée si le jeu est abandonné).
async function testerJeuNavigateur(navigateur, base, id, r, etat, surPlantage) {
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const sujet = id;
  const pb = (m) => { if (!etat.abandonne) probleme(sujet, m); };
  const nt = (m) => { if (!etat.abandonne) noter(sujet, m); };
  const dossier = path.join(RACINE, 'captures', 'multijoueur', id);
  await rm(dossier, { recursive: true, force: true });
  await mkdir(dossier, { recursive: true });
  const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'fr-FR' });
  const page = await contexte.newPage();
  page.on('crash', surPlantage);
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(`erreur JavaScript : ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(`erreur console : ${m.text().slice(0, 160)}`); });

  // Faux serveur : un arbitre en mémoire, la page est le joueur « page ».
  let route = null;
  const faux = new Set();          // faux joueurs ajoutés par le test
  const arbitre = new Arbitre(r, {
    salon: true,
    delaiJoueur: 4000,
    envoyer: (cle, m) => {
      if ((cle === null || cle === 'page') && route) { try { route.send(JSON.stringify(m)); } catch { /* fermée */ } }
    },
  });
  // Les faux joueurs jouent leur tour avec le robot des règles.
  const fauxJouent = setInterval(() => {
    if (arbitre.phase !== 'jeu') return;
    const s = r.aQui(arbitre.etat);
    const cle = arbitre.sieges[s];
    if (faux.has(cle)) arbitre.recevoir(cle, { t: 'action', n: arbitre.n, a: r.bot(copie(arbitre.etat), s, Math.random, 0.5) });
  }, 500);
  const reveils = setInterval(() => { if ((arbitre.prochainReveil() ?? Infinity) <= Date.now()) arbitre.reveil(); }, 200);
  await page.routeWebSocket(/\/multi\/ws\?/, (ws) => {
    route = ws;
    ws.onMessage((texte) => {
      if (texte === 'ping') { ws.send('pong'); return; }
      try { arbitre.recevoir('page', JSON.parse(texte)); } catch { /* illisible */ }
    });
    ws.onClose(() => { arbitre.quitter('page'); route = null; });
    arbitre.rejoindre('page');
    arbitre.demarrer();
  });

  const etatJeu = (cadre) => cadre.evaluate(() => {
    const p = window.JEL_MULTI?.derniere;
    return p ? { mode: p.mode, n: p.n, sieges: p.sieges(), phase: p.phase, siege: p.siege } : null;
  }).catch(() => null);
  const capturer = (nom) => page.screenshot({ path: path.join(dossier, nom) });
  // Pseudos coupés (docs/multijoueur.md, section 3, « Amis ») : chaque texte de la page qui
  // contient un pseudo des faux joueurs doit se lire en entier. Coupé = raccourci par le code
  // du jeu (début du pseudo suivi de « … »), ellipse (le texte déborde d'un élément en
  // text-overflow: ellipsis) ou texte qui sort d'un parent en overflow hidden/clip.
  // Les pseudos dessinés sur un canvas ne sont pas vus ici (relecture des captures).
  const pseudosCoupes = (cadre, noms) => cadre.evaluate((noms) => {
    const coupes = [];
    const sansBlancs = (t) => String(t).replace(/[\s  ]/g, '');
    const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      const el = n.parentElement;
      if (!el || /^(SCRIPT|STYLE|TEMPLATE)$/.test(el.tagName)) continue;
      if (el.checkVisibility && !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      const texte = sansBlancs(n.textContent);
      const raccourci = noms.find((x) => {
        const nx = sansBlancs(x);
        if (texte.includes(nx)) return false;
        for (let k = nx.length - 1; k >= 2; k--) if (texte.includes(nx.slice(0, k) + '…') || texte.includes(nx.slice(0, k) + '...')) return true;
        return false;
      });
      if (raccourci) { coupes.push(`« ${raccourci} » (raccourci par le jeu : « ${n.textContent.trim().slice(0, 40)} »)`); continue; }
      const nom = noms.find((x) => texte.includes(sansBlancs(x)));
      if (!nom) continue;
      const plage = document.createRange();
      plage.selectNodeContents(n);
      const rt = plage.getBoundingClientRect();
      if (!rt.width || !rt.height) continue;
      for (let a = el; a && a !== document.body && a !== document.documentElement; a = a.parentElement) {
        const s = getComputedStyle(a);
        if (s.textOverflow === 'ellipsis' && a.scrollWidth > a.clientWidth + 1) { coupes.push(`« ${nom} » (ellipse sur ${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).trim().split(/\s+/).join('.') : ''})`); break; }
        const cx = /hidden|clip/.test(s.overflowX), cy = /hidden|clip/.test(s.overflowY);
        if (!cx && !cy) continue;
        const ra = a.getBoundingClientRect();
        if ((cx && (rt.left < ra.left - 1 || rt.right > ra.right + 1)) || (cy && (rt.top < ra.top - 1 || rt.bottom > ra.bottom + 1))) {
          coupes.push(`« ${nom} » (déborde de ${a.tagName.toLowerCase()}${a.className ? '.' + String(a.className).trim().split(/\s+/).join('.') : ''}, overflow hidden)`);
          break;
        }
      }
    }
    return [...new Set(coupes)];
  }, noms).catch(() => []);
  // Toucher un bouton du jeu. Si le navigateur refuse le toucher (élément posé par-dessus,
  // hors de l'écran… : ça arrive sur les machines de GitHub, dont les polices Linux décalent
  // la mise en page), la raison et une capture sont notées, puis le bouton est actionné
  // directement : le test vérifie quand même ce qu'il déclenche.
  const toucher = async (locator, nom) => {
    try {
      await locator.click({ timeout: 8000 });
    } catch (err) {
      const raison = String(err.message).split('\n').filter((l) => /intercepts|outside|not stable|not visible|disabled|detached|waiting/i.test(l)).slice(-3).join(' | ');
      nt(`navigateur : clic refusé sur ${nom} (${raison || String(err.message).split('\n')[0]}) : bouton actionné directement ; capture ${nom}-refuse.png`);
      await capturer(`${nom}-refuse.png`).catch(() => {});
      await locator.evaluate((el) => el.click());
    }
  };
  // Les messages passent par la file d'affichage du jeu (coups espacés de delaiBot) :
  // on attend qu'elle soit vide avant de regarder (15 s au plus).
  const attendreFile = async (cadre) => {
    for (let k = 0; k < 75; k++) {
      await attendre(200);
      const vide = await cadre.evaluate(() => (window.JEL_MULTI?.derniere?.file?.length ?? 0) === 0).catch(() => true);
      if (vide) return;
    }
  };

  try {
    etat.etape = 'ouverture du jeu et salon';
    await page.goto(`${base}/play.html?id=${id}&multi=ws://localhost:${PORT_TEST}/multi`);
    await attendre(2500);
    const cadre = page.frames().find((f) => f.url() === 'about:srcdoc');
    if (!cadre) throw new Error('le jeu ne se charge pas dans le lanceur');
    const bouton = cadre.locator('[data-multi="jouer"]').first();
    if (!(await bouton.count())) throw new Error('aucun bouton data-multi="jouer" (partie en ligne) sur l\'écran titre');
    await toucher(bouton, 'jouer');
    await attendre(3000);
    let e = await etatJeu(cadre);
    if (e?.mode !== 'en-ligne') pb(`navigateur : la partie ne passe pas en ligne avec le serveur (mode : ${e?.mode ?? 'aucune partie JEL_MULTI'})`);
    if (e?.phase !== 'salon') pb(`navigateur : pas de salon d'attente à l'arrivée (phase : ${e?.phase})`);
    await capturer('1-salon.png');

    etat.etape = 'salon plein';
    // Le salon se remplit de vrais joueurs (nombre maximum de joueurs), puis le chef (la page) lance.
    for (let k = 2; k <= r.places; k++) { faux.add(`faux-${k}`); arbitre.rejoindre(`faux-${k}`); }
    // Pseudos des vrais joueurs (comme partie.js : pseudo choisi, ou nombre du pseudo par défaut).
    // « Capitaine Comète » : 16 caractères, la longueur maximale d'un pseudo (PSEUDO_MAX).
    const PSEUDOS = ['Léa', 'Tom Pouce', null, 'Capitaine Comète', 'Malik', 'Inès', 'Hugo', 'Sacha', 'Lou'];
    route?.send(JSON.stringify({ t: 'noms', noms: arbitre.sieges.map((c, s) => (c === null || c === 'page' ? null : PSEUDOS[s % PSEUDOS.length] ? { p: PSEUDOS[s % PSEUDOS.length] } : { u: 4821 })) }));
    await attendre(1000);
    await attendreFile(cadre);
    e = await etatJeu(cadre);
    const humains = e?.sieges?.filter((x) => x.humain).length ?? 0;
    if (humains !== r.places) pb(`navigateur : ${r.places} vrais joueurs dans le salon, le jeu en montre ${humains}`);
    const nommes = e?.sieges?.filter((x) => x.humain && !x.moi && x.nom).length ?? 0;
    // Pseudos tels que le jeu les a reçus (« Joueur 4 821 », traduit par le lanceur, compris).
    const nomsAttendus = [...new Set((e?.sieges || []).filter((x) => x.humain && !x.moi && x.nom).map((x) => String(x.nom)))];
    // Bloquant pour un jeu récent, avertissement pour un jeu publié avant le contrôle.
    const ajoute = String(fiches.get(id)?.added || '');
    const signalerCoupes = (m) => (ajoute && ajoute < PSEUDOS_ENTIERS_DEPUIS
      ? nt(`attention (jeu ajouté le ${ajoute}, avant le ${PSEUDOS_ENTIERS_DEPUIS} : non bloquant) : ${m}`)
      : pb(m));
    if (nommes !== r.places - 1) pb(`navigateur : pseudos des autres joueurs non reçus par le jeu (${nommes} sur ${r.places - 1})`);
    await capturer('2-salon-plein.png');
    const coupesSalon = await pseudosCoupes(cadre, nomsAttendus);
    if (coupesSalon.length) signalerCoupes(`navigateur : pseudos coupés dans le salon plein (capture 2-salon-plein.png) : ${coupesSalon.join(' ; ')}. Un pseudo (16 caractères au plus) doit se lire en entier sur 390 px : pas de white-space: nowrap + text-overflow: ellipsis sur le nom, le laisser passer à la ligne (white-space: normal; overflow-wrap: anywhere), police plus petite ou nom sous l'avatar`);
    etat.etape = 'lancement par le chef, table pleine';
    const lancer = cadre.locator('[data-multi="lancer"]').first();
    if (!(await lancer.isVisible().catch(() => false))) pb('navigateur : le chef ne voit pas de bouton data-multi="lancer" dans le salon');
    else await toucher(lancer, 'lancer');
    await attendre(1500);
    await attendreFile(cadre);
    e = await etatJeu(cadre);
    if (e?.phase !== 'jeu' && arbitre.phase === 'salon') pb('navigateur : le bouton du chef ne lance pas la manche');
    await capturer('3-table-pleine.png');
    const coupesTable = await pseudosCoupes(cadre, nomsAttendus);
    if (coupesTable.length) signalerCoupes(`navigateur : pseudos coupés à table pleine (capture 3-table-pleine.png) : ${coupesTable.join(' ; ')}. Un pseudo (16 caractères au plus) doit se lire en entier sur 390 px dans les places, le tour en cours et le classement : le laisser passer à la ligne (white-space: normal; overflow-wrap: anywhere) ou réduire la police, jamais d'ellipse`);
    const nAvant = e?.n ?? 0;
    await attendre(6000);
    e = await etatJeu(cadre);
    if ((e?.n ?? 0) <= nAvant && e?.phase === 'jeu') pb('navigateur : la partie n\'avance pas avec tous les joueurs (coups des autres non affichés ?)');
    await capturer('4-partie.png');
    etat.etape = 'départ des autres joueurs';
    for (const cle of faux) arbitre.quitter(cle);
    faux.clear();
    await attendre(500);
    await attendreFile(cadre);
    e = await etatJeu(cadre);
    if (e?.sieges?.filter((x) => x.humain).length !== 1) pb('navigateur : après le départ des autres joueurs, le jeu ne montre pas leurs places reprises par des robots');

    // Réseau coupé : le jeu continue contre des robots sur l'appareil. Le moteur ne passe
    // en solo qu'une fois sa file d'affichage vidée : on l'attend ATTENTE_SOLO_MS au plus.
    etat.etape = 'coupure du réseau';
    const nCoupe = e?.n ?? 0;
    const phaseCoupe = arbitre.phase;   // phase du faux serveur au moment de la coupure
    await route?.close();
    const debutCoupure = Date.now();
    do {
      await attendre(500);
      e = await etatJeu(cadre);
    } while (e?.mode !== 'solo' && Date.now() - debutCoupure < ATTENTE_SOLO_MS);
    const delaiSolo = (Date.now() - debutCoupure) / 1000;
    if (e?.mode !== 'solo') pb(`navigateur : connexion coupée, le jeu ne passe pas en solo en ${ATTENTE_SOLO_MS / 1000} s (mode : ${e?.mode})`);
    else if (delaiSolo > 3) nt(`navigateur : solo ${delaiSolo.toFixed(1)} s après la coupure (file d'affichage vidée d'abord)`);
    // Le joueur de l'appareil laisse passer son tour : en solo, rien ne joue à sa place, on vérifie
    // donc seulement que la partie a gardé son état et qu'elle répond. Coupée entre deux manches
    // (salon du serveur), elle recommence une manche contre des robots, comme prévu par le moteur.
    if (!e) pb('navigateur : la partie ne répond plus après la coupure');
    else if (phaseCoupe === 'jeu' && e.n < nCoupe) pb('navigateur : la partie repart de zéro après la coupure');
    else if (phaseCoupe !== 'jeu') nt(`navigateur : coupure hors d'une manche (phase « ${phaseCoupe} » du serveur) : nouvelle manche contre des robots`);
    await capturer('5-apres-coupure.png');
  } catch (err) {
    pb(`navigateur : ${err.message.split('\n')[0]}`);
  } finally {
    clearInterval(fauxJouent);
    clearInterval(reveils);
  }
  for (const m of [...new Set(erreurs)].slice(0, 5)) pb(`navigateur : ${m}`);
  nt(`navigateur : captures dans captures/multijoueur/${id}/`);
  await contexte.close();
  if (fiches.get(id)?.rejoindre === true) await testerRejoindre(navigateur, base, id, r, dossier, pb, nt, etat, surPlantage);
}

// Bouton « Rejoindre » d'un ami (docs/consigne-amis.md, section 3) : le lanceur vérifie
// la partie (GET /partie), puis le jeu va tout seul dans son salon, en la demandant au
// serveur (&partie=…) ; partie pleine : message clair et « Ouvrir le jeu quand même ».
const fiches = new Map();
async function testerRejoindre(navigateur, base, id, r, dossier, pb, nt, etat, surPlantage) {
  const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const nom = `${id}.0123abcd-0123-4567-89ab-0123456789ab`;
  for (const etatPartie of ['ouverte', 'pleine']) {
    const contexte = await navigateur.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, locale: 'fr-FR' });
    etat.etape = `Rejoindre (partie ${etatPartie})`;
    const page = await contexte.newPage();
    page.on('crash', surPlantage);
    let adresseWs = null;
    await page.route(/\/multi\/partie\?/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ etat: etatPartie }) }));
    const arbitre = new Arbitre(r, { salon: true, envoyer: (cle, m) => { if ((cle === null || cle === 'page') && ws) { try { ws.send(JSON.stringify(m)); } catch { /* fermée */ } } } });
    let ws = null;
    await page.routeWebSocket(/\/multi\/ws\?/, (w) => {
      ws = w;
      adresseWs = w.url();
      w.onMessage((texte) => { if (texte === 'ping') w.send('pong'); else { try { arbitre.recevoir('page', JSON.parse(texte)); } catch { /* illisible */ } } });
      arbitre.rejoindre('page');
      arbitre.demarrer();
    });
    try {
      await page.goto(`${base}/play.html?id=${id}&multi=ws://localhost:${PORT_TEST}/multi&rejoindre=${nom}`);
      await attendre(4500);
      const cadre = page.frames().find((f) => f.url() === 'about:srcdoc');
      if (etatPartie === 'ouverte') {
        const e = await cadre?.evaluate(() => { const p = window.JEL_MULTI?.derniere; return p ? { mode: p.mode, phase: p.phase } : null; }).catch(() => null);
        if (e?.mode !== 'en-ligne' || e.phase !== 'salon') pb(`navigateur (Rejoindre) : le jeu ne va pas tout seul dans le salon de la partie de l'ami (${JSON.stringify(e)})`);
        if (!adresseWs || !adresseWs.includes(`partie=${encodeURIComponent(nom)}`)) pb(`navigateur (Rejoindre) : la partie de l'ami n'est pas demandée au serveur (${adresseWs})`);
        await page.screenshot({ path: path.join(dossier, '6-rejoindre.png') });
      } else {
        const visible = await page.locator('#rejoindre').isVisible().catch(() => false);
        if (!visible) pb('navigateur (Rejoindre) : partie de l\'ami pleine, pas de message clair dans le lanceur');
        await page.screenshot({ path: path.join(dossier, '7-rejoindre-pleine.png') });
        await page.locator('#rejoindre-ouvrir').click({ timeout: 5000 }).catch(() => {});
        await attendre(2500);
        const cadre2 = page.frames().find((f) => f.url() === 'about:srcdoc');
        const e = await cadre2?.evaluate(() => (window.JEL_MULTI?.derniere ? window.JEL_MULTI.derniere.mode : 'aucune')).catch(() => null);
        if (!cadre2 || adresseWs) pb(`navigateur (Rejoindre) : « Ouvrir le jeu quand même » n'ouvre pas le jeu normalement (partie : ${e}, connexion : ${adresseWs})`);
      }
    } catch (err) {
      pb(`navigateur (Rejoindre) : ${err.message.split('\n')[0]}`);
    }
    await contexte.close();
  }
  nt('navigateur : Rejoindre (salon de la partie de l\'ami, partie pleine → message et « Ouvrir le jeu quand même »)');
}

// --------------------------------------------------------------------------
// Programme principal
// --------------------------------------------------------------------------

async function main() {
  // Moteur et Worker, avec le jeu d'essai.
  const essai = lireRegles(REGLES_ESSAI, 'moteur');
  if (essai) testerArbitre(essai, 'moteur');
  // Amis (docs/consigne-amis.md) : pseudos des places et invitation « Rejoindre », côté jeu.
  if (essai) {
    const p = globalThis.JEL_MULTI.creer({ regles: essai });
    p.mode = 'en-ligne';
    p.humains = [true, false, true];
    p.traiter({ t: 'noms', noms: ['Léa', 'Robot ?', 42] });
    const s = p.sieges();
    if (s[0].nom !== 'Léa' || s[1].nom !== null || s[2].nom !== null) probleme('moteur', `pseudos des places mal lus (sieges()[k].nom) : ${JSON.stringify(s)}`);
    globalThis.JEL_REJOINDRE = { partie: 'jeu-d-essai.0123abcd-0123-4567-89ab-0123456789ab' };
    if (globalThis.JEL_MULTI.invitation()?.partie !== globalThis.JEL_REJOINDRE.partie) probleme('moteur', 'JEL_MULTI.invitation() ne lit pas l\'invitation du lanceur');
    globalThis.JEL_REJOINDRE = { partie: 'pas une partie' };
    if (globalThis.JEL_MULTI.invitation() !== null) probleme('moteur', 'JEL_MULTI.invitation() accepte un nom de partie invalide');
    delete globalThis.JEL_REJOINDRE;
    noter('moteur', 'amis : pseudos des places (noms), invitation « Rejoindre »');
  }

  // Fichier des règles du Worker à jour (ignoré par git), comme au déploiement.
  const tous = await jeuxMultijoueurs();
  const { texte } = await contenuWorker(tous);
  await writeFile(path.join(RACINE, 'multijoueur', 'src', 'jeux.js'), texte, 'utf8');
  if (essai) await testerWorker('worker', { 'jeu-d-essai': { empreinte: 'e'.repeat(64), regles: essai } });
  if (essai) await testerWorkerAmis('worker', { 'jeu-d-essai-amis': { empreinte: 'f'.repeat(64), regles: essai } });

  const jeux = [];
  if (!moteurSeul) {
    const choisis = idsDemandes.length ? tous.filter((j) => idsDemandes.includes(j.id)) : tous;
    // Un jeu qui n'est pas multijoueur est ignoré (validate-games.mjs contrôle "multijoueur" et "places").
    for (const id of idsDemandes) if (!tous.some((j) => j.id === id)) noter(id, 'pas un jeu multijoueur ("multijoueur": true absent de game.json) : ignoré');
    for (const j of choisis) {
      if (!j.texte) { probleme(j.id, j.erreur ? `bloc jel-regles : ${j.erreur}` : 'bloc <script id="jel-regles"> absent (règles du jeu multijoueur)'); continue; }
      const r = lireRegles(j.texte, j.id);
      if (!r) continue;
      if (j.fiche.places !== r.places) probleme(j.id, `"places" : ${j.fiche.places} dans game.json, ${r.places} dans les règles (une seule valeur, de 2 à 10)`);
      fiches.set(j.id, j.fiche);
      testerArbitre(r, j.id);
      jeux.push({ id: j.id, regles: r });
    }
    if (avecNavigateur && jeux.length) await testerNavigateur(jeux.filter((j) => !problemes.has(j.id)));
  }

  const sujets = [...new Set([...notes.keys(), ...problemes.keys()])];
  for (const s of sujets) {
    const p = problemes.get(s) || [];
    console.log(`\n${p.length ? '✗' : '✓'} ${s}`);
    for (const m of p) console.log(`    PROBLÈME : ${m}`);
    if (SUR_GITHUB) for (const m of p) console.log(`::error::${annotation(`${s} : ${m}`)}`);
    for (const m of notes.get(s) || []) console.log(`    ${m}`);
  }
  const n = [...problemes.values()].reduce((x, l) => x + l.length, 0);
  console.log(n ? `\nMultijoueur : ${n} problème(s).\n` : '\nMultijoueur : tout est bon.\n');
  process.exit(n ? 1 : 0);
}

// Annotation GitHub : une ligne, sans couleurs du terminal, caractères réservés codés.
function annotation(texte) {
  return String(texte).replace(/\x1b\[[0-9;]*m/g, '').replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
}

main().catch((e) => {
  console.error('Panne du contrôle multijoueur :', e);
  if (SUR_GITHUB) console.log(`::error::${annotation(`Panne du contrôle multijoueur : ${e?.message ?? e}`)}`);
  process.exit(2);
});
