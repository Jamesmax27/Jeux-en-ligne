#!/usr/bin/env node
// ==========================================================================
// validate-games.mjs — robot de contrôle qualité des jeux
//
//   node scripts/validate-games.mjs                 contrôle tous les jeux
//   node scripts/validate-games.mjs mon-jeu autre   contrôle seulement ceux-là
//   … --browser   lance aussi chaque jeu dans un vrai navigateur (Playwright),
//                 dans les mêmes conditions que sur le site (cadre isolé),
//                 au toucher sur téléphone, puis une 2e fois coupé du réseau
//   … --covers    fabrique cover.jpg par capture d'écran si la jaquette manque
//                 (textes masqués : la jaquette ne contient aucun texte)
//   … --jouer     (implique --browser) joue en plus 30 secondes au hasard sur
//                 téléphone et enregistre des captures d'écran dans captures/<id>/
//
// Avec --browser, chaque jeu est aussi lancé sur un ordinateur (1366 × 768) :
// largeur occupée pendant la partie (testerOrdinateur), et son affiche
// (window.JEL_AFFICHE, jaquette-sans-texte.mjs) est ouverte et mesurée.
// Bloquant pour les jeux ajoutés depuis ORDI_AFFICHE_DEPUIS, signalé pour les autres.
// Images du jeu (window.JEL_APERCU, apercu-1.webp à apercu-3.webp, scripts/apercus-jeu.mjs) :
// recapturées et contrôlées ; obligatoires pour les jeux ajoutés depuis APERCUS_DEPUIS.
//
// Jeux faits selon les consignes de 2026 (game.json : "consignes": 2, posé par
// la boucle de nuit) : au moins 20 niveaux, nombre déclaré dans game.json
// ("niveaux") ET donné par le jeu lui-même (window.JEL_NIVEAUX, lu dans le
// navigateur), présentation ("presentation"). Les jeux plus anciens, sans ce
// champ, ne sont pas concernés. Tous les jeux appellent window.FMG.reportEnd
// (statistiques de fin de partie), avec une garde (controlerFinDePartie), et
// window.FMG.reportComplete quand tout le jeu est terminé (profil joueur,
// "etoiles" ou "sans_fin" de game.json : controlerJeuTermine) ; dans
// le navigateur, le lanceur doit fournir window.FMG. Jeux multijoueurs ("multijoueur": true) :
// "places", moteur jel-multi à jour, règles jel-regles, bouton data-multi="jouer",
// pseudos des autres joueurs affichés, "rejoindre" (bouton « Rejoindre » d'un ami,
// obligatoire depuis REJOINDRE_DEPUIS : public/profil-reglages.js) et JEL_MULTI.invitation()
// (controlerMultijoueur ; parties simulées : scripts/tester-multijoueur.mjs). Les textes de référencement de tous les jeux
// (présentation, règles, titre et description pour Google…) et leurs longueurs
// sont contrôlés par scripts/regles-seo.mjs et scripts/verifier-seo.mjs.
//
// Code de sortie : 0 = tout est bon, 1 = au moins une erreur.
// Utilisé par l'agent qui crée les jeux, et par GitHub Actions.
// Les modes --browser et --jouer nécessitent :  npm install --no-save playwright
//                                               npx playwright install chromium
// (ou CHROMIUM_PATH = chemin d'un navigateur Chromium déjà installé, ex. Edge)
// ==========================================================================

import { readdir, readFile, stat, mkdir, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { problemesClassementJeu, RAPPEL_LISTES } from './controle-taxonomie.mjs';
import { REJOINDRE_DEPUIS } from '../public/profil-reglages.js';
import { problemesSlugs } from './slugs-jeux.mjs';
import { problemesClasses } from './classes-jeu.mjs';
import { derogation, ecranTelephone } from './derogations-jeux.mjs';
import { articleEnTete, sansArticle } from './titres-sans-article.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DOSSIER_JEUX = path.join(RACINE, 'games');

const ID_VALIDE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const JAQUETTES = ['cover.webp', 'cover.png', 'cover.jpg', 'cover.jpeg', 'cover.svg'];
// Images du jeu montrées sur sa page (scripts/apercus-jeu.mjs) : apercu-1.webp à apercu-3.webp.
const APERCUS_FICHIERS = ['apercu-1.webp', 'apercu-2.webp', 'apercu-3.webp'];
const TAILLE_MAX_APERCU = 200 * 1024;
const FICHIERS_AUTORISES = new Set(['index.html', 'game.json', ...JAQUETTES, ...APERCUS_FICHIERS]);
const TAILLE_MAX_JEU = 2 * 1024 * 1024;
const TAILLE_MAX_JAQUETTE = 300 * 1024;
const PORT_TEST = 8123;
// Consignes de 2026 (game.json "consignes": 2) : voir CONSIGNES-JEU.md.
const NIVEAUX_MIN = 20;
// Dérogations accordées à un jeu précis (poids, niveaux, paysage) : scripts/derogations-jeux.mjs.
const niveauxMin = (id) => derogation(id).niveauxMin || NIVEAUX_MIN;
const fiches = new Map();        // id → contenu de game.json (pour le test dans le navigateur)
const consignes2 = (id) => Number(fiches.get(id)?.consignes) >= 2;
// Jeux ajoutés depuis cette date (game.json "added") : écran d'ordinateur rempli et affiche
// (window.JEL_AFFICHE) obligatoires ; avant : simple avertissement (CONSIGNES-JEU.md, sections 3 et 5).
const ORDI_AFFICHE_DEPUIS = '2026-11-20';
const nouvellesRegles = (id) => String(fiches.get(id)?.added || '') >= ORDI_AFFICHE_DEPUIS;
const signaler = (id, msg) => (nouvellesRegles(id) ? erreur : avertir)(id, msg);
// Jeux ajoutés depuis cette date : 3 images du jeu (window.JEL_APERCU, apercu-1.webp à apercu-3.webp)
// obligatoires ; avant : demandées seulement si le jeu prépare ses images (CONSIGNES-JEU.md, section 5).
const APERCUS_DEPUIS = '2026-11-21';
const apercusObligatoires = (id) => String(fiches.get(id)?.added || '') >= APERCUS_DEPUIS;
const signalerApercus = (id, msg) => (apercusObligatoires(id) ? erreur : avertir)(id, msg);
// Ordinateur 1366 × 768 : part de la largeur que le jeu doit occuper pendant la partie.
const ORDI_PART_MIN = 0.7;
// Affiche (jaquette) : en dessous, l'image est trop sombre, trop plate ou trop vide (mesurerImage).
const AFFICHE_MIN = { luminosite: 45, contraste: 22, details: 0.2 };

const args = process.argv.slice(2);
const avecPartie = args.includes('--jouer');                     // partie au hasard + captures
const avecNavigateur = args.includes('--browser') || avecPartie;
const avecJaquettes = args.includes('--covers');
const idsDemandes = args.filter((a) => !a.startsWith('--'));

const erreurs = new Map();       // id → [messages]
const avertissements = new Map();
function erreur(id, msg) { (erreurs.get(id) || erreurs.set(id, []).get(id)).push(msg); }
function avertir(id, msg) { (avertissements.get(id) || avertissements.set(id, []).get(id)).push(msg); }

// --------------------------------------------------------------------------
// 1. Contrôles statiques (fichiers, fiche, contenu)
// --------------------------------------------------------------------------

function dateValide(texte) {
  if (typeof texte !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texte)) return false;
  const t = Date.parse(texte + 'T00:00:00Z');
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === texte;
}

// Toutes les fiches de games/ (pour l'unicité des slugs), lues une fois ; celle
// du jeu contrôlé est remplacée par la version qu'on vient de lire.
let fichesDuDepot = null;
async function toutesLesFiches(id, f) {
  if (!fichesDuDepot) {
    fichesDuDepot = [];
    for (const e of await readdir(DOSSIER_JEUX, { withFileTypes: true })) {
      if (!e.isDirectory() || /^[._]/.test(e.name)) continue;
      try { fichesDuDepot.push({ id: e.name, ...JSON.parse((await readFile(path.join(DOSSIER_JEUX, e.name, 'game.json'), 'utf8')).replace(/^﻿/, '')) }); } catch { /* signalé par son propre contrôle */ }
    }
  }
  return [...fichesDuDepot.filter((x) => x.id !== id), { ...f, id }];
}

async function controlerFiche(id, dossier) {
  const chemin = path.join(dossier, 'game.json');
  if (!existsSync(chemin)) return erreur(id, 'game.json manquant');
  let f;
  try { f = JSON.parse(await readFile(chemin, 'utf8')); }
  catch (e) { return erreur(id, `game.json illisible : ${e.message}`); }

  if (f.id !== id) erreur(id, `game.json : "id" doit valoir "${id}" (nom du dossier)`);
  if (typeof f.title !== 'string' || f.title.trim().length < 2 || f.title.length > 60) erreur(id, 'game.json : "title" obligatoire, 60 caractères maximum');
  if (typeof f.description !== 'string' || f.description.trim().length < 10 || f.description.length > 200) erreur(id, 'game.json : "description" obligatoire, 10 à 200 caractères');
  // Genre, genres secondaires et univers : listes fermées de public/taxonomie.js.
  const classement = problemesClassementJeu(f);
  for (const p of classement) erreur(id, `game.json : ${p}`);
  if (classement.length) erreur(id, `game.json : listes permises (public/taxonomie.js) — ${RAPPEL_LISTES}`);
  if (typeof f.ages !== 'string' || !/^\d{1,2}\+$/.test(f.ages)) erreur(id, 'game.json : "ages" au format "6+"');
  if (typeof f.author !== 'string' || !f.author.trim()) erreur(id, 'game.json : "author" obligatoire');
  if (!dateValide(f.added)) erreur(id, 'game.json : "added" doit être une date AAAA-MM-JJ');
  else if (Date.parse(f.added) > Date.now() + 86400000) erreur(id, 'game.json : "added" est dans le futur');
  if (!Number.isInteger(f.version) || f.version < 1) erreur(id, 'game.json : "version" doit être un entier ≥ 1');
  // Jeu multijoueur (docs/multijoueur.md) : nombre fixe de places, de 2 à 10.
  if (f.multijoueur !== undefined && typeof f.multijoueur !== 'boolean') erreur(id, 'game.json : "multijoueur" doit valoir true ou false');
  if (f.multijoueur === true && !(Number.isInteger(f.places) && f.places >= 2 && f.places <= 10)) erreur(id, 'game.json : "places" (jeu multijoueur) doit être un nombre entier de 2 à 10, le même que dans les règles');
  if (f.multijoueur !== true && f.temps_reel !== true && f.province !== true && f.places !== undefined) erreur(id, 'game.json : "places" n\'existe que pour un jeu multijoueur ("multijoueur": true), en temps réel ou à province');
  // Jeu à province (dérogation, scripts/derogations-jeux.mjs) : 2 à 4 places, sans moteur du site.
  if (f.province !== undefined && (f.province !== true || !derogation(id).province)) erreur(id, 'game.json : "province" vaut true, et seulement pour un jeu qui a cette dérogation (scripts/derogations-jeux.mjs)');
  if (f.province === true && (f.multijoueur !== undefined || f.temps_reel !== undefined)) erreur(id, 'game.json : un jeu "province" n\'a ni "multijoueur" ni "temps_reel" (le catalogue ajoute "multijoueur" de lui-même)');
  if (f.province === true && !(Number.isInteger(f.places) && f.places >= 2 && f.places <= 4)) erreur(id, 'game.json : "places" (jeu à province) : cités d\'une province, entier de 2 à 4');
  // Jeu en temps réel (docs/cadrage-temps-reel.md) : son propre moteur (jel-tr), jamais avec "multijoueur" ;
  // "places" (facultatif) : joueurs d'une partie en ligne au plus (2 par défaut).
  if (f.temps_reel === true && f.places !== undefined && !(Number.isInteger(f.places) && f.places >= 2 && f.places <= 8)) erreur(id, 'game.json : "places" (jeu en temps réel, facultatif) : joueurs d\'une partie en ligne au plus, entier de 2 à 8');
  if (f.temps_reel !== undefined && f.temps_reel !== true) erreur(id, 'game.json : "temps_reel" vaut true (jeu en temps réel), ou est absent');
  if (f.temps_reel === true && f.multijoueur !== undefined) erreur(id, 'game.json : un jeu "temps_reel" n\'a pas de champ "multijoueur" (le catalogue l\'ajoute de lui-même)');
  // Bouton « Rejoindre » d'un ami (docs/consigne-amis.md, section 3) : obligatoire pour les nouveaux jeux multijoueurs.
  if (f.rejoindre !== undefined && (f.rejoindre !== true || f.multijoueur !== true)) erreur(id, 'game.json : "rejoindre" vaut true, et seulement pour un jeu multijoueur (le jeu sait ouvrir la partie d\'un ami)');
  if (f.multijoueur === true && f.rejoindre !== true && dateValide(f.added) && f.added >= REJOINDRE_DEPUIS) {
    erreur(id, 'game.json : un nouveau jeu multijoueur doit accepter le bouton « Rejoindre » d\'un ami : "rejoindre": true, et JEL_MULTI.invitation() lue à l\'ouverture (docs/multijoueur.md, section 3)');
  }
  // Profil joueur (CONSIGNES-JEU.md, « Jeu terminé et étoiles ») : étoiles possibles, ou jeu sans fin.
  if (f.etoiles !== undefined && !(Number.isInteger(f.etoiles) && f.etoiles >= 1 && f.etoiles <= 1500)) erreur(id, 'game.json : "etoiles" (étoiles possibles dans tout le jeu) doit être un entier de 1 à 1500');
  if (f.sans_fin !== undefined && f.sans_fin !== true) erreur(id, 'game.json : "sans_fin" vaut true (jeu qui ne se termine jamais) ou est absent');
  if (f.sans_fin === true && f.etoiles !== undefined) erreur(id, 'game.json : un jeu "sans_fin" n\'a pas d\'"etoiles" (il n\'envoie jamais « jeu terminé »)');
  // Saison ou tendance de l'idée (scripts/inspirations.mjs), posée par la boucle de nuit.
  if (f.inspiration !== undefined && !(typeof f.inspiration === 'string' && f.inspiration.length <= 80 && /^(saison|tendance):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(f.inspiration))) {
    erreur(id, 'game.json : "inspiration" (facultatif) vaut « saison:<id> » ou « tendance:<id> » (scripts/inspirations.mjs)');
  }
  // Slugs traduits de la fiche (adresses /en/games/<slug>/… : scripts/slugs-jeux.mjs) :
  // présents, bien écrits, uniques dans leur langue parmi tous les jeux de games/.
  for (const p of problemesSlugs(await toutesLesFiches(id, f)).filter((x) => x.id === id)) erreur(id, `game.json : ${p.message}`);
  // Classes de l'école (facultatives, pages école : scripts/classes-jeu.mjs).
  for (const p of problemesClasses(f)) erreur(id, `game.json : ${p}`);
  fiches.set(id, f);

  // Consignes de 2026 : jeu riche (20 niveaux au moins) et présentation (sa
  // longueur et les autres textes de la page du jeu : scripts/regles-seo.mjs).
  if (f.consignes !== undefined && (!Number.isInteger(f.consignes) || f.consignes < 1)) erreur(id, 'game.json : "consignes" doit être un entier (2 pour les nouveaux jeux)');
  if (Number(f.consignes) >= 2) {
    if (!Number.isInteger(f.niveaux) || f.niveaux < niveauxMin(id)) erreur(id, `game.json : "niveaux" doit indiquer le nombre de niveaux du jeu, ${niveauxMin(id)} au moins`);
    if (typeof f.presentation !== 'string' || !f.presentation.trim()) {
      erreur(id, 'game.json : "presentation" obligatoire (« À propos du jeu », 70 à 150 mots : voir CONSIGNES-JEU.md)');
    }
  }
}

async function controlerJeu(id, dossier) {
  const chemin = path.join(dossier, 'index.html');
  if (!existsSync(chemin)) return erreur(id, 'index.html manquant');

  const taille = (await stat(chemin)).size;
  const der = derogation(id);
  if (der.poidsMax === null) {
    // Dérogation : pas de limite de poids, mais un repère au-delà duquel on prévient.
    if (der.poidsRepere && taille > der.poidsRepere) avertir(id, `index.html pèse ${(taille / 1048576).toFixed(2)} Mo, au-delà du repère de ${(der.poidsRepere / 1048576).toFixed(0)} Mo (${der.source})`);
  } else if (taille > (der.poidsMax || TAILLE_MAX_JEU)) erreur(id, `index.html trop lourd (${(taille / 1048576).toFixed(2)} Mo, maximum ${((der.poidsMax || TAILLE_MAX_JEU) / 1048576).toFixed(0)} Mo)`);

  const html = await readFile(chemin, 'utf8');
  if (!/<html[\s>]/i.test(html)) erreur(id, 'index.html : balise <html> absente');
  if (!/<html[^>]*\blang\s*=\s*["']?fr/i.test(html)) avertir(id, 'index.html : ajouter lang="fr" sur la balise <html>');
  // Guillemets facultatifs : <meta name=viewport …> est du HTML valide.
  if (!/name\s*=\s*["']?viewport\b/i.test(html)) erreur(id, 'index.html : balise <meta name="viewport"> absente (affichage mobile)');
  // Titre du jeu sans article au début, comme "title" de game.json (scripts/titres-sans-article.mjs).
  const titreOnglet = (html.match(/<title\b[^>]*>([^<]*)<\/title>/i) || [])[1]?.trim();
  if (titreOnglet && articleEnTete(titreOnglet, 'fr')) erreur(id, `index.html : <title>${titreOnglet}</title> commence par un article ; écrire « ${sansArticle(titreOnglet, 'fr')} » (même règle sur l'écran titre)`);

  // Aucune adresse Internet, sauf les espaces de noms SVG/XML du W3C.
  const adresses = [...html.matchAll(/https?:\/\/[^\s"'<>)`]+/gi)]
    .map((m) => m[0])
    .filter((u) => !/^https?:\/\/www\.w3\.org\//i.test(u));
  if (adresses.length) erreur(id, `adresse(s) externe(s) interdite(s) : ${[...new Set(adresses)].slice(0, 3).join(', ')}`);
  if (/(?:src|href)\s*=\s*["']?\/\//i.test(html)) erreur(id, 'ressource externe interdite (adresse commençant par //)');

  if (/(?:^|[^.\w$])(?:window\.)?(alert|confirm|prompt)\s*\(/m.test(html)) erreur(id, 'alert(), confirm() et prompt() sont interdits : afficher les messages dans la page');
  if (/\bwindow\.open\s*\(/.test(html)) erreur(id, 'window.open() est interdit');
  if (/<form\b/i.test(html)) avertir(id, 'formulaire détecté : les envois de formulaire sont bloqués sur le site');
  if (/\b(localStorage|sessionStorage|indexedDB)\b/.test(html) && !/\btry\s*\{/.test(html)) {
    erreur(id, 'stockage local utilisé sans try/catch : le jeu plantera dans le cadre isolé du site');
  }
  controlerSauvegarde(id, html);
  controlerStockage(id, html);
  controlerFinDePartie(id, html);
  controlerJeuTermine(id, html);
  if (nouvellesRegles(id) && !/\bJEL_AFFICHE\b/.test(html)) {
    erreur(id, 'affiche absente : avec window.JEL_AFFICHE, le jeu doit dessiner une scène composée pour sa jaquette, sans interface ni texte (CONSIGNES-JEU.md, section 5, « Jaquette et affiche »)');
  }
  // Images du jeu (sa page) : le jeu les prépare (JEL_APERCU), les 3 fichiers sont là, légers.
  const prepareApercus = /\bJEL_APERCU\b/.test(html);
  const presents = APERCUS_FICHIERS.filter((f) => existsSync(path.join(DOSSIER_JEUX, id, f)));
  if (apercusObligatoires(id) && !prepareApercus) {
    erreur(id, 'images du jeu absentes : avec window.JEL_APERCU = 1, 2 ou 3, le jeu doit s\'ouvrir sur un vrai moment de partie (CONSIGNES-JEU.md, section 5, « Images du jeu »), capturé par node scripts/apercus-jeu.mjs');
  }
  if ((prepareApercus || presents.length) && presents.length !== APERCUS_FICHIERS.length) {
    signalerApercus(id, `images du jeu incomplètes (${presents.length} sur ${APERCUS_FICHIERS.length}) : lancer node scripts/apercus-jeu.mjs ${id}`);
  }
  for (const f of presents) {
    const t = (await stat(path.join(DOSSIER_JEUX, id, f))).size;
    if (t > TAILLE_MAX_APERCU) erreur(id, `${f} trop lourd (${Math.round(t / 1024)} Ko, maximum ${TAILLE_MAX_APERCU / 1024} Ko)`);
  }
  if (fiches.get(id)?.multijoueur === true) controlerMultijoueur(id, html);
  else if (/<script\b[^>]*\bid=["']jel-(?:multi|regles)["']/i.test(html)) erreur(id, 'blocs jel-multi ou jel-regles présents : ajouter "multijoueur": true et "places" dans game.json (ou retirer ces blocs)');
  if (fiches.get(id)?.temps_reel === true) controlerTempsReel(id, html);
  else if (/<script\b[^>]*\bid=["']jel-(?:tr|sim)["']/i.test(html)) erreur(id, 'blocs jel-tr ou jel-sim présents : ajouter "temps_reel": true dans game.json (ou retirer ces blocs)');
}

// Jeu en temps réel (docs/cadrage-temps-reel.md) : moteur commun à jour (public/temps-reel/moteur.js,
// recopié par i18n-jeu.mjs), simulation dans <script id="jel-sim"> (window.JEL_SIM), les deux avant
// le code du jeu ; partie créée avec JEL_TR.creer ; bouton de la partie en ligne data-tr="jouer" et
// bouton « Jouer contre un robot maintenant » data-tr="robot". La simulation elle-même (entiers,
// déterminisme, robots) : scripts/tester-temps-reel.mjs.
const RE_TR = /<script\b[^>]*\bid=["']jel-tr["'][^>]*>([\s\S]*?)<\/script>/i;
const RE_SIM = /<script\b[^>]*\bid=["']jel-sim["'][^>]*>([\s\S]*?)<\/script>/i;
const moduleTR = (await readFile(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8')).replace(/\r\n/g, '\n').trim();

function controlerTempsReel(id, html) {
  const moteur = RE_TR.exec(html);
  const sim = RE_SIM.exec(html);
  if (!moteur) erreur(id, 'temps réel : moteur <script id="jel-tr"> absent : lancer node scripts/i18n-jeu.mjs ' + id);
  else if (moteur[1].replace(/\r\n/g, '\n').trim() !== moduleTR) erreur(id, 'temps réel : moteur jel-tr pas à jour : lancer node scripts/i18n-jeu.mjs ' + id + ' (recopie public/temps-reel/moteur.js)');
  if (!sim) erreur(id, 'temps réel : simulation <script id="jel-sim"> absente (window.JEL_SIM, voir docs/cadrage-temps-reel.md)');
  else if (!/\bwindow\.JEL_SIM\s*=/.test(sim[1])) erreur(id, 'temps réel : le bloc jel-sim doit définir window.JEL_SIM = { … }');
  const premierScript = /<script\b(?![^>]*\bid=["']jel-(?:i18n|i18n-textes|sauvegarde|tr|sim)["'])(?![^>]*type=["']application\/json)[^>]*>/i.exec(html);
  for (const [bloc, nom] of [[moteur, 'jel-tr'], [sim, 'jel-sim']]) {
    if (bloc && premierScript && premierScript.index < bloc.index) erreur(id, `temps réel : le bloc ${nom} doit être chargé avant le code du jeu`);
  }
  if (moteur && sim && sim.index < moteur.index) erreur(id, 'temps réel : le bloc jel-sim se place après le moteur jel-tr');
  const code = html.replace(RE_BLOCS_GENERES, '').replace(RE_SIM, '');
  if (!/\bJEL_TR\.creer\s*\(/.test(code)) erreur(id, 'temps réel : le jeu ne crée pas sa partie avec JEL_TR.creer({ sim: window.JEL_SIM, … })');
  if (!/\bdata-tr\s*=\s*["']jouer["']/.test(code)) erreur(id, 'temps réel : le bouton « Jouer en ligne » doit porter data-tr="jouer" (écran titre)');
  if (!/\bdata-tr\s*=\s*["']robot["']/.test(code) || !/\.jouerRobot\s*\(/.test(code)) erreur(id, 'temps réel : l\'écran de recherche doit avoir le bouton « Jouer contre un robot maintenant » (data-tr="robot", partie.jouerRobot())');
  if (/\bnew\s+(?:WebSocket|RTCPeerConnection)\b|\bfetch\s*\(/.test(code)) erreur(id, 'temps réel : aucun accès réseau dans le jeu (c\'est le lanceur qui se connecte)');
}

// Jeu multijoueur (docs/multijoueur.md) : moteur commun à jour (public/multijoueur/moteur.js,
// recopié par i18n-jeu.mjs), règles dans <script id="jel-regles">, les deux avant le code du
// jeu ; partie créée avec JEL_MULTI.creer ; bouton de la partie en ligne repérable par
// data-multi="jouer" ; bouton du chef dans le salon d'attente, data-multi="lancer"
// (partie.lancerManche). Les règles elles-mêmes : scripts/tester-multijoueur.mjs.
const RE_MULTI = /<script\b[^>]*\bid=["']jel-multi["'][^>]*>([\s\S]*?)<\/script>/i;
const RE_REGLES = /<script\b[^>]*\bid=["']jel-regles["'][^>]*>([\s\S]*?)<\/script>/i;
const moduleMulti = (await readFile(path.join(RACINE, 'public', 'multijoueur', 'moteur.js'), 'utf8')).replace(/\r\n/g, '\n').trim();

function controlerMultijoueur(id, html) {
  const moteur = RE_MULTI.exec(html);
  const regles = RE_REGLES.exec(html);
  if (!moteur) erreur(id, 'multijoueur : moteur <script id="jel-multi"> absent : lancer node scripts/i18n-jeu.mjs ' + id);
  else if (moteur[1].replace(/\r\n/g, '\n').trim() !== moduleMulti) erreur(id, 'multijoueur : moteur jel-multi pas à jour : lancer node scripts/i18n-jeu.mjs ' + id + ' (recopie public/multijoueur/moteur.js)');
  if (!regles) erreur(id, 'multijoueur : règles <script id="jel-regles"> absentes (window.JEL_REGLES, voir docs/multijoueur.md)');
  else if (!/\bwindow\.JEL_REGLES\s*=/.test(regles[1])) erreur(id, 'multijoueur : le bloc jel-regles doit définir window.JEL_REGLES = { … }');
  const premierScript = /<script\b(?![^>]*\bid=["']jel-(?:i18n|i18n-textes|sauvegarde|multi|regles)["'])(?![^>]*type=["']application\/json)[^>]*>/i.exec(html);
  for (const [bloc, nom] of [[moteur, 'jel-multi'], [regles, 'jel-regles']]) {
    if (bloc && premierScript && premierScript.index < bloc.index) erreur(id, `multijoueur : le bloc ${nom} doit être chargé avant le code du jeu`);
  }
  if (moteur && regles && regles.index < moteur.index) erreur(id, 'multijoueur : le bloc jel-regles se place après le moteur jel-multi');
  // Code écrit pour le jeu : sans les modules recopiés (i18n.js charge les textes du site avec fetch).
  const code = html.replace(RE_BLOCS_GENERES, '').replace(RE_REGLES, '');
  if (!/\bJEL_MULTI\.creer\s*\(/.test(code)) erreur(id, 'multijoueur : le jeu ne crée pas sa partie avec JEL_MULTI.creer({ regles: window.JEL_REGLES, … })');
  if (!/\bdata-multi\s*=\s*["']jouer["']/.test(code)) erreur(id, 'multijoueur : le bouton qui lance la partie en ligne doit porter data-multi="jouer" (écran titre)');
  if (!/\bdata-multi\s*=\s*["']lancer["']/.test(code) || !/\.lancerManche\s*\(/.test(code)) {
    erreur(id, 'multijoueur : le salon d\'attente doit avoir le bouton du chef « Lancer la partie » (data-multi="lancer", partie.lancerManche())');
  }
  if (/\bnew\s+WebSocket\b|\bfetch\s*\(/.test(code)) erreur(id, 'multijoueur : aucun accès réseau dans le jeu (c\'est le lanceur qui se connecte, voir docs/multijoueur.md)');
  // Amis (docs/consigne-amis.md, section 3) : pseudos des autres joueurs à la place de « Joueur »,
  // et, avec "rejoindre": true, ouverture directe de la partie d'un ami.
  if (!/\.nom\b/.test(code) || !/\bsieges\s*\(\s*\)/.test(code)) {
    erreur(id, 'multijoueur : le jeu doit afficher le pseudo des autres joueurs (partie.sieges()[s].nom, ou partie.nom(s)) à la place du libellé « Joueur » (places, salon, classement de fin)');
  }
  if (fiches.get(id)?.rejoindre === true && !/\bJEL_MULTI\.invitation\s*\(\s*\)/.test(code)) {
    erreur(id, 'multijoueur : "rejoindre": true, mais le jeu ne lit pas JEL_MULTI.invitation() à l\'ouverture (il doit alors aller tout de suite dans la partie en ligne)');
  }
}

// Statistiques de fin de partie (CONSIGNES-JEU.md, section 3 « Fin de partie ») :
// le jeu appelle window.FMG.reportEnd({ completed, level }) à ses écrans de
// victoire et de défaite. FMG est fourni par le lanceur (SCRIPT_SUIVI de
// public/suivi.js) : ouvert seul, le jeu ne l'a pas, d'où la garde obligatoire
// sur la même ligne (if (window.FMG) …, window.FMG && …, window.FMG?.…).
const RE_BLOCS_GENERES = /<script\b[^>]*\bid=["']jel-(?:i18n|i18n-textes|sauvegarde|multi|tr)["'][^>]*>[\s\S]*?<\/script>/gi;

function controlerFinDePartie(id, html) {
  const lignes = html.replace(RE_BLOCS_GENERES, '').split('\n').filter((l) => /\bFMG\.reportEnd\s*\(/.test(l));
  if (!lignes.length) {
    return erreur(id, 'fin de partie : le jeu n\'appelle pas window.FMG.reportEnd({ completed, level }) à ses écrans de victoire et de défaite (voir CONSIGNES-JEU.md, « Fin de partie »)');
  }
  const sansGarde = lignes.filter((l) => !/\bwindow\.FMG\s*(?:\)|&&|\?\.)/.test(l));
  if (sansGarde.length) {
    erreur(id, `fin de partie : appel à FMG.reportEnd sans garde (écrire « if (window.FMG) window.FMG.reportEnd(…) ») : ${sansGarde[0].trim().slice(0, 100)}`);
  }
}

// Message « jeu terminé » du profil joueur (CONSIGNES-JEU.md, section 3 « Jeu
// terminé et étoiles », docs/cadrage-fidelisation.md) : quand tous les niveaux
// sont gagnés, le jeu appelle window.FMG.reportComplete({ stars, maxStars })
// (ou reportComplete({}) sans étoiles), avec la même garde que reportEnd. Un
// jeu qui déclare "etoiles" dans game.json envoie maxStars, et inversement.
// Jeu "sans_fin" (aucune fin possible) : pas de message.
function controlerJeuTermine(id, html) {
  const f = fiches.get(id) || {};
  const lignes = html.replace(RE_BLOCS_GENERES, '').split('\n').filter((l) => /\bFMG\.reportComplete\s*\(/.test(l));
  if (f.sans_fin === true) {
    if (lignes.length) erreur(id, 'jeu terminé : un jeu "sans_fin" n\'appelle pas FMG.reportComplete (retirer "sans_fin" de game.json s\'il a une fin)');
    return;
  }
  if (!lignes.length) {
    return erreur(id, 'jeu terminé : le jeu n\'appelle pas window.FMG.reportComplete({ stars, maxStars }) quand tous ses niveaux sont gagnés (voir CONSIGNES-JEU.md, « Jeu terminé et étoiles » ; jeu qui ne finit jamais : "sans_fin": true dans game.json)');
  }
  const sansGarde = lignes.filter((l) => !/\bwindow\.FMG\s*(?:\)|&&|\?\.)/.test(l));
  if (sansGarde.length) erreur(id, `jeu terminé : appel à FMG.reportComplete sans garde (écrire « if (window.FMG) window.FMG.reportComplete(…) ») : ${sansGarde[0].trim().slice(0, 100)}`);
  const avecEtoiles = lignes.some((l) => /\bmaxStars\b/.test(l));
  if (Number.isInteger(f.etoiles) && !avecEtoiles) erreur(id, 'jeu terminé : game.json déclare "etoiles" mais FMG.reportComplete n\'envoie pas { stars, maxStars }');
  if (!Number.isInteger(f.etoiles) && avecEtoiles) erreur(id, 'jeu terminé : FMG.reportComplete envoie des étoiles : indiquer leur nombre possible dans game.json ("etoiles", ex. 60 pour 20 niveaux × 3)');
}

// Sauvegarde de la progression (public/save.js, CONSIGNES-JEU.md « Sauvegarde ») :
// module commun à jour, chargé avant le code du jeu, et utilisé par le jeu
// (reprise au dernier niveau, écriture en fin de niveau et à la fermeture).
const RE_SAUVEGARDE = /<script\b[^>]*\bid=["']jel-sauvegarde["'][^>]*>([\s\S]*?)<\/script>/i;
const moduleSauvegarde = (await readFile(path.join(RACINE, 'public', 'save.js'), 'utf8')).replace(/\r\n/g, '\n').trim();

function controlerSauvegarde(id, html) {
  const bloc = RE_SAUVEGARDE.exec(html);
  if (!bloc) {
    return erreur(id, 'module de sauvegarde <script id="jel-sauvegarde"> absent : lancer node scripts/i18n-jeu.mjs ' + id + ' (voir CONSIGNES-JEU.md, « Sauvegarde »)');
  }
  if (bloc[1].replace(/\r\n/g, '\n').trim() !== moduleSauvegarde) {
    erreur(id, 'module de sauvegarde pas à jour : lancer node scripts/i18n-jeu.mjs ' + id + ' (recopie public/save.js)');
  }
  const premierScript = /<script\b(?![^>]*\bid=["']jel-(?:i18n|i18n-textes|sauvegarde)["'])(?![^>]*type=["']application\/json)[^>]*>/i.exec(html);
  if (premierScript && premierScript.index < bloc.index) erreur(id, 'le module de sauvegarde jel-sauvegarde doit être chargé avant le code du jeu (juste après jel-i18n)');
  const code = html.slice(0, bloc.index) + html.slice(bloc.index + bloc[0].length);
  const usages = [
    [/\bJEL_SAVE\.reprise\s*\(/, 'JEL_SAVE.reprise(…) (choix « Continuer » / « Nouvelle partie » au lancement)'],
    [/\bJEL_SAVE\.save\s*\(/, 'JEL_SAVE.save(…) (sauvegarde à chaque fin de niveau)'],
    [/\bJEL_SAVE\.surFermeture\s*\(/, 'JEL_SAVE.surFermeture(…) (sauvegarde à la fermeture de la page)'],
  ];
  for (const [motif, quoi] of usages) if (!motif.test(code)) erreur(id, `sauvegarde : le jeu n'appelle pas ${quoi}`);
}

// Stockage des grosses données (public/stockage.js, facultatif) : s'il est là, à jour
// et chargé juste après le module de sauvegarde, avant le code du jeu.
const RE_STOCKAGE = /<script\b[^>]*\bid=["']jel-stockage["'][^>]*>([\s\S]*?)<\/script>/i;
const moduleStockage = (await readFile(path.join(RACINE, 'public', 'stockage.js'), 'utf8')).replace(/\r\n/g, '\n').trim();

function controlerStockage(id, html) {
  const bloc = RE_STOCKAGE.exec(html);
  if (!bloc) return;
  if (bloc[1].replace(/\r\n/g, '\n').trim() !== moduleStockage) erreur(id, 'module de stockage pas à jour : lancer node scripts/i18n-jeu.mjs ' + id + ' (recopie public/stockage.js)');
  const sauvegarde = RE_SAUVEGARDE.exec(html);
  if (sauvegarde && bloc.index < sauvegarde.index) erreur(id, 'le module jel-stockage se place juste après jel-sauvegarde');
  const premierScript = /<script\b(?![^>]*\bid=["']jel-(?:i18n|i18n-textes|sauvegarde|stockage)["'])(?![^>]*type=["']application\/json)[^>]*>/i.exec(html);
  if (premierScript && premierScript.index < bloc.index) erreur(id, 'le module jel-stockage doit être chargé avant le code du jeu');
}

async function controlerDossier(id) {
  const dossier = path.join(DOSSIER_JEUX, id);
  if (!existsSync(dossier)) return erreur(id, `dossier games/${id}/ introuvable`);
  if (!ID_VALIDE.test(id)) erreur(id, 'nom de dossier invalide : minuscules sans accents, chiffres et tirets uniquement');

  const entrees = await readdir(dossier, { withFileTypes: true });
  for (const e of entrees) {
    if (e.isDirectory()) erreur(id, `sous-dossier interdit : ${e.name}/ (tout doit tenir dans index.html)`);
    else if (!FICHIERS_AUTORISES.has(e.name)) erreur(id, `fichier non autorisé : ${e.name}`);
  }

  await controlerFiche(id, dossier);
  await controlerJeu(id, dossier);

  const jaquette = JAQUETTES.find((n) => existsSync(path.join(dossier, n)));
  if (jaquette) {
    const t = (await stat(path.join(dossier, jaquette))).size;
    if (t > TAILLE_MAX_JAQUETTE) erreur(id, `jaquette trop lourde (${Math.round(t / 1024)} Ko, maximum 300 Ko)`);
  } else if (!avecJaquettes) {
    erreur(id, 'jaquette manquante (cover.webp, cover.png ou cover.jpg)');
  }
}

// --------------------------------------------------------------------------
// 2. Test dans un vrai navigateur (même cadre isolé que sur le site)
// --------------------------------------------------------------------------

async function attendreServeur(url, essais = 50) {
  for (let i = 0; i < essais; i++) {
    try { const r = await fetch(url); if (r.ok) return; } catch { /* pas encore prêt */ }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('le serveur de test ne démarre pas');
}

// Le jeu affiche-t-il quelque chose (texte ou dessin) ?
async function ecranVisible(cadre) {
  return cadre.evaluate(() => {
    const b = document.body;
    if (!b) return false;
    const texte = b.innerText.trim().length > 0;
    const dessin = [...document.querySelectorAll('canvas, svg, img')].some((e) => e.getBoundingClientRect().width > 20);
    return texte || dessin;
  }).catch(() => false);
}

// Requêtes réseau (http, https, ws) : seules celles vers le site de test sont permises.
function estReseau(url) { return /^(?:https?|wss?):/i.test(url); }

async function testerNavigateur(ids) {
  let playwright;
  try { playwright = await import('playwright'); }
  catch {
    console.error('\nLe mode --browser nécessite Playwright :\n  npm install --no-save playwright\n  npx playwright install chromium\n');
    process.exit(1);
  }

  // Le site doit être construit pour que play.html trouve les jeux.
  const build = spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'build-catalog.mjs')], { encoding: 'utf8' });
  if (build.status !== 0) { console.error(build.stdout, build.stderr); process.exit(1); }
  const catalogue = JSON.parse(await readFile(path.join(RACINE, 'public', 'catalog.json'), 'utf8'));
  const publies = new Set(catalogue.games.map((g) => g.id));

  const serveur = spawn(process.execPath, [path.join(RACINE, 'scripts', 'serve.mjs')], {
    env: { ...process.env, PORT: String(PORT_TEST) }, stdio: 'ignore',
  });
  const base = `http://localhost:${PORT_TEST}`;
  const navigateur = await playwright.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});

  try {
    await attendreServeur(`${base}/`);
    for (const id of ids) {
      if (!publies.has(id)) { erreur(id, 'le jeu n\'apparaît pas dans le catalogue construit'); continue; }

      const contexte = await navigateur.newContext({ viewport: ecranTelephone(id), isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'fr-FR' });
      const page = await contexte.newPage();
      const problemes = [];
      page.on('pageerror', (e) => problemes.push(`erreur JavaScript : ${e.message}`));
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        const t = m.text();
        if (/Content Security Policy/i.test(t)) problemes.push(`ressource bloquée : ${t.slice(0, 160)}`);
        else problemes.push(`erreur console : ${t.slice(0, 160)}`);
      });
      page.on('request', (r) => {
        if (estReseau(r.url()) && !r.url().startsWith(`${base}/`)) problemes.push(`appel réseau externe interdit : ${r.url().slice(0, 120)}`);
      });

      await page.goto(`${base}/play.html?id=${id}`);
      await page.waitForTimeout(2500);
      // Le lanceur affiche le jeu via srcdoc : son cadre a pour adresse about:srcdoc.
      const cadre = page.frames().find((f) => f.url() === 'about:srcdoc');
      if (!cadre) {
        erreur(id, 'le jeu ne se charge pas dans le lanceur');
      } else {
        if (!(await ecranVisible(cadre))) erreur(id, 'écran vide au démarrage');
        // Script commun de suivi placé par le lanceur (public/suivi.js, SCRIPT_SUIVI).
        if (!(await cadre.evaluate(() => typeof window.FMG?.reportEnd === 'function' && typeof window.FMG?.reportComplete === 'function').catch(() => false))) {
          erreur(id, 'window.FMG.reportEnd ou reportComplete absent dans le lanceur : le script commun de suivi (SCRIPT_SUIVI, public/suivi.js) n\'est pas chargé');
        }

        // Consignes de 2026 : le jeu donne lui-même son nombre réel de niveaux.
        if (consignes2(id)) {
          const n = await cadre.evaluate(() => window.JEL_NIVEAUX).catch(() => undefined);
          const annonce = fiches.get(id).niveaux;
          if (!Number.isInteger(n)) erreur(id, 'window.JEL_NIVEAUX absent : le jeu doit donner son nombre réel de niveaux (ex. window.JEL_NIVEAUX = NIVEAUX.length)');
          else if (n < niveauxMin(id)) erreur(id, `le jeu n'a que ${n} niveaux (window.JEL_NIVEAUX) : ${niveauxMin(id)} au moins`);
          else if (n !== annonce) erreur(id, `nombre de niveaux différent : ${n} dans le jeu (window.JEL_NIVEAUX), ${annonce} dans game.json ("niveaux")`);
        }

        // Un toucher au centre puis un peu de jeu, pour détecter les erreurs au lancement.
        const boite = await page.locator('#cadre-jeu').boundingBox();
        if (boite) {
          await page.touchscreen.tap(boite.x + boite.width / 2, boite.y + boite.height / 2);
          await page.waitForTimeout(400);
          await page.touchscreen.tap(boite.x + boite.width / 2, boite.y + boite.height * 0.7);
          await page.keyboard.press('Space');
          await page.keyboard.press('ArrowRight');
          await page.waitForTimeout(1500);
        }
        const debordement = await cadre.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2).catch(() => false);
        if (debordement) avertir(id, 'la page déborde en largeur sur téléphone (défilement horizontal)');
      }
      for (const p of [...new Set(problemes)].slice(0, 5)) erreur(id, p);
      await contexte.close();

      await testerHorsLigne(navigateur, id);
      if (avecPartie) await jouerPartie(navigateur, base, id);
      await testerOrdinateur(navigateur, base, id);

      // Jaquette automatique, format portrait 600 × 800, SANS AUCUN TEXTE (le site affiche le titre
      // traduit par-dessus) : l'affiche du jeu (window.JEL_AFFICHE) s'il en a une, sinon une capture
      // du jeu au démarrage. Voir jaquette-sans-texte.mjs.
      const dossier = path.join(DOSSIER_JEUX, id);
      const { capturerSansTexte, convertir, aUneAffiche, mesurerImage } = await import('./jaquette-sans-texte.mjs');
      const affiche = aUneAffiche(await readFile(path.join(dossier, 'index.html'), 'utf8'));
      let pngAffiche = null;
      if (affiche) {
        const { png, boutons } = await capturerSansTexte(navigateur, `${base}/games/${id}/?lang=fr`, { affiche: true, details: true });
        pngAffiche = png;
        if (avecPartie) await writeFile(path.join(RACINE, 'captures', id, '9-affiche.png'), png);
        if (boutons) signaler(id, `affiche (window.JEL_AFFICHE) : ${boutons} bouton(s) ou lien(s) encore visibles ; l'affiche ne montre aucune interface`);
        const m = await mesurerImage(navigateur, png);
        const defauts = [
          m.luminosite < AFFICHE_MIN.luminosite && `trop sombre (luminosité ${m.luminosite}, ${AFFICHE_MIN.luminosite} au moins : éclaire le sujet, même la nuit)`,
          m.contraste < AFFICHE_MIN.contraste && `trop plate (contraste ${m.contraste}, ${AFFICHE_MIN.contraste} au moins)`,
          m.details < AFFICHE_MIN.details && `trop vide (${Math.round(m.details * 100)} % de l'image occupée, ${AFFICHE_MIN.details * 100} % au moins : sujet plus grand, décor plus riche)`,
        ].filter(Boolean);
        if (defauts.length) signaler(id, `affiche ${defauts.join(', ')} (CONSIGNES-JEU.md, section 5)`);
        console.log(`  🖼  ${id} : affiche mesurée (luminosité ${m.luminosite}, contraste ${m.contraste}, occupée ${Math.round(m.details * 100)} %, couleur ${m.couleur})`);
      }
      // Images du jeu (window.JEL_APERCU) : 3 vrais moments de partie, remplis, différents, sans écran
      // titre ni tutoriel (scripts/apercus-jeu.mjs). Avec --jouer : captures/<id>/10-apercu-<n>.png.
      const { aDesApercus, capturerApercus } = await import('./apercus-jeu.mjs');
      if (aDesApercus(await readFile(path.join(dossier, 'index.html'), 'utf8'))) {
        const { images, problemes } = await capturerApercus(navigateur, `${base}/games/${id}/`, { paysage: !!derogation(id).paysage });
        if (avecPartie) for (const im of images) await writeFile(path.join(RACINE, 'captures', id, `10-apercu-${im.n}.png`), im.png);
        for (const p of problemes) signalerApercus(id, `images du jeu (window.JEL_APERCU) : ${p}`);
        console.log(`  📷 ${id} : images du jeu capturées (${images.map((im) => `occupée ${Math.round(im.mesures.details * 100)} %`).join(', ')})`);
      }
      if (avecJaquettes && !erreurs.has(id) && !JAQUETTES.some((n) => existsSync(path.join(dossier, n)))) {
        const png = pngAffiche || await capturerSansTexte(navigateur, `${base}/games/${id}/?lang=fr`);
        await writeFile(path.join(dossier, 'cover.jpg'), await convertir(navigateur, png, 'jpeg', 82));
        console.log(`  🖼  ${id} : jaquette cover.jpg (sans texte) créée automatiquement${pngAffiche ? ' depuis son affiche' : ''}`);
      }
    }
  } finally {
    await navigateur.close();
    serveur.kill();
  }
}

// Ordinateur (1366 × 768, souris) : le jeu est lancé dans le lanceur, puis on mesure la largeur qu'il
// occupe vraiment pendant la partie, à l'image : en partant de chaque bord, les colonnes de pixels toutes
// identiques à leur voisine sont des bandes vides (fond uni, ou simple dégradé du haut vers le bas). Sous
// ORDI_PART_MIN, c'est une « colonne de téléphone » au milieu de l'écran. (Mesurer les éléments de la page
// ne marche pas : un fond plein écran en dégradé ou un voile de fenêtre de règles passent pour un décor.)
// Avec --jouer, la capture est gardée dans captures/<id>/8-ordinateur-partie.png.
async function testerOrdinateur(navigateur, base, id) {
  const contexte = await navigateur.newContext({ viewport: { width: 1366, height: 768 }, locale: 'fr-FR' });
  try {
    const page = await contexte.newPage();
    await page.goto(`${base}/play.html?id=${id}`);
    await page.waitForTimeout(2500);
    const cadre = page.frames().find((f) => f.url() === 'about:srcdoc');
    const boite = await page.locator('#cadre-jeu').boundingBox();
    if (!cadre || !boite) return;
    // Lancer la partie : « Jouer » (ou équivalent), puis une éventuelle fenêtre de règles.
    const appuyer = async (motif) => {
      const b = cadre.getByRole('button', { name: motif }).first();
      if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(1200); return true; }
      return false;
    };
    if (!(await appuyer(/jouer|commencer|c.est parti|démarrer|nouvelle partie/i))) await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2);
    for (let i = 0; i < 2; i++) await appuyer(/compris|c.est parti|commencer|action|suivant|go\b|ok\b|nouvelle partie|jouer/i);
    await page.waitForTimeout(1500);
    const png = await page.screenshot({ clip: boite });
    if (avecPartie) {
      await mkdir(path.join(RACINE, 'captures', id), { recursive: true });
      await writeFile(path.join(RACINE, 'captures', id, '8-ordinateur-partie.png'), png);
    }
    const image = await page.evaluate(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const W = img.naturalWidth, H = img.naturalHeight;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, W, H).data;
      const pareilles = (x1, x2) => {
        for (let y = 0; y < H; y += 2) {
          const a = (y * W + x1) * 4, b = (y * W + x2) * 4;
          for (let k = 0; k < 3; k++) if (Math.abs(d[a + k] - d[b + k]) > 3) return false;
        }
        return true;
      };
      let gauche = 0;
      while (gauche < W / 2 && pareilles(gauche, gauche + 1)) gauche++;
      let droite = W - 1;
      while (droite > W / 2 && pareilles(droite, droite - 1)) droite--;
      return Math.max(0, droite - gauche) / W;
    }, `data:image/png;base64,${png.toString('base64')}`);
    const part = image;
    console.log(`  🖥  ${id} : sur ordinateur, ${Math.round(part * 100)} % de la largeur occupée pendant la partie`);
    if (part < ORDI_PART_MIN) {
      signaler(id, `sur ordinateur (1366 × 768), le jeu n'occupe que ${Math.round(part * 100)} % de la largeur pendant la partie : bandes vides de chaque côté, comme une colonne de téléphone. Le décor doit remplir tout l'écran et la zone de jeu s'élargir (CONSIGNES-JEU.md, section 3, « Ordinateur »)`);
    }
  } catch (e) {
    avertir(id, `test sur ordinateur interrompu : ${e.message.split('\n')[0]}`);
  } finally {
    await contexte.close();
  }
}

// Hors ligne : le jeu seul (sans le site autour), navigateur coupé du réseau.
// Il doit s'afficher et réagir sans erreur, sans tenter le moindre appel réseau.
async function testerHorsLigne(navigateur, id) {
  const html = await readFile(path.join(DOSSIER_JEUX, id, 'index.html'), 'utf8');
  const ecranTel = ecranTelephone(id);
  const contexte = await navigateur.newContext({ viewport: ecranTel, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'fr-FR', offline: true });
  const page = await contexte.newPage();
  const problemes = [];
  page.on('pageerror', (e) => problemes.push(`hors ligne : erreur JavaScript : ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') problemes.push(`hors ligne : erreur console : ${m.text().slice(0, 160)}`); });
  page.on('request', (r) => { if (estReseau(r.url())) problemes.push(`hors ligne : appel réseau interdit : ${r.url().slice(0, 120)}`); });

  try {
    await page.setContent(html, { waitUntil: 'load', timeout: 15000 });
    await page.waitForTimeout(1500);
    if (!(await ecranVisible(page.mainFrame()))) problemes.push('hors ligne : écran vide au démarrage');
    await page.touchscreen.tap(ecranTel.width / 2, ecranTel.height / 2);
    await page.waitForTimeout(400);
    await page.touchscreen.tap(ecranTel.width / 2, ecranTel.height * 0.7);
    await page.keyboard.press('Space');
    await page.waitForTimeout(1000);
  } catch (e) {
    problemes.push(`hors ligne : le jeu ne se charge pas (${e.message.split('\n')[0]})`);
  }
  for (const p of [...new Set(problemes)].slice(0, 3)) erreur(id, p);
  await contexte.close();
}

// --------------------------------------------------------------------------
// 3. Partie au hasard (--jouer) : 30 s d'actions variées sur téléphone, avec
//    des captures d'écran à regarder ensuite (captures/<id>/, ignoré par git).
// --------------------------------------------------------------------------

async function jouerPartie(navigateur, base, id) {
  const dossier = path.join(RACINE, 'captures', id);
  await rm(dossier, { recursive: true, force: true });
  await mkdir(dossier, { recursive: true });
  const problemes = [];
  let nbCaptures = 0;
  const surveiller = (page) => {
    page.on('pageerror', (e) => problemes.push(`erreur JavaScript pendant la partie : ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') problemes.push(`erreur console pendant la partie : ${m.text().slice(0, 160)}`); });
  };
  const capturer = async (page, nom) => { await page.screenshot({ path: path.join(dossier, nom) }); nbCaptures++; };

  // Téléphone : accueil, démarrage (tutoriel attendu), puis 100 actions au hasard (≈ 30 s).
  const tel = await navigateur.newContext({ viewport: ecranTelephone(id), isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'fr-FR' });
  const page = await tel.newPage();
  surveiller(page);
  await page.goto(`${base}/play.html?id=${id}`);
  await page.waitForTimeout(2000);
  await capturer(page, '1-accueil.png');
  const boite = await page.locator('#cadre-jeu').boundingBox();
  if (boite) {
    // Démarrer : bouton « Jouer » (ou équivalent) s'il existe, sinon un toucher au centre.
    const cadre = page.frames().find((f) => f.url() === 'about:srcdoc');
    const bouton = cadre?.getByRole('button', { name: /jouer|commencer|c.est parti|démarrer|play|jugar|jogar|spielen/i }).first();
    if (bouton && await bouton.isVisible().catch(() => false)) await bouton.tap().catch(() => bouton.click());
    else await page.touchscreen.tap(boite.x + boite.width / 2, boite.y + boite.height / 2);
    await page.waitForTimeout(2500);
    await capturer(page, '2-debut.png');

    // Hasard reproductible : la même partie à chaque lancement.
    let graine = 42;
    const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    const touches = ['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    for (let i = 1; i <= 100; i++) {
      const x = boite.x + boite.width * (0.1 + 0.8 * hasard());
      const y = boite.y + boite.height * (0.1 + 0.85 * hasard());
      const r = hasard();
      if (r < 0.55) await page.touchscreen.tap(x, y);
      else if (r < 0.8) {                       // glissé
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + (hasard() - 0.5) * 240, y + (hasard() - 0.5) * 240, { steps: 6 });
        await page.mouse.up();
      } else await page.keyboard.press(touches[Math.floor(hasard() * touches.length)]);
      await page.waitForTimeout(300);
      if (i % 25 === 0) await capturer(page, `${2 + i / 25}-partie-${Math.round(i * 0.3)}s.png`);
    }
  }
  await tel.close();

  // Ordinateur : la mise en page doit aussi tenir sur grand écran.
  const pc = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, locale: 'fr-FR' });
  const pagePc = await pc.newPage();
  surveiller(pagePc);
  await pagePc.goto(`${base}/play.html?id=${id}`);
  await pagePc.waitForTimeout(2000);
  await capturer(pagePc, '7-ordinateur.png');
  await pc.close();

  for (const p of [...new Set(problemes)].slice(0, 5)) erreur(id, p);
  console.log(`  📸 ${id} : ${nbCaptures} captures dans captures/${id}/`);
}

// --------------------------------------------------------------------------
// Programme principal
// --------------------------------------------------------------------------

async function main() {
  let ids = idsDemandes;
  if (ids.length === 0) {
    ids = (await readdir(DOSSIER_JEUX, { withFileTypes: true }))
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('_'))
      .map((e) => e.name).sort();
  }
  if (ids.length === 0) { console.log('Aucun jeu à contrôler.'); return; }

  for (const id of ids) await controlerDossier(id);
  const sansErreur = ids.filter((id) => !erreurs.has(id));
  if (avecNavigateur && sansErreur.length) await testerNavigateur(sansErreur);

  console.log(`\nContrôle de ${ids.length} jeu(x) :`);
  for (const id of ids) {
    const e = erreurs.get(id) || [];
    const a = avertissements.get(id) || [];
    console.log(`\n${e.length ? '✗' : '✓'} ${id}`);
    for (const m of e) console.log(`    ERREUR : ${m}`);
    for (const m of a) console.log(`    attention : ${m}`);
  }
  const nbErreurs = [...erreurs.values()].reduce((n, l) => n + l.length, 0);
  console.log(nbErreurs ? `\n${nbErreurs} erreur(s) à corriger.\n` : '\nTout est bon.\n');
  process.exit(nbErreurs ? 1 : 0);
}

main().catch((e) => { console.error('Le contrôle a échoué :', e); process.exit(1); });
