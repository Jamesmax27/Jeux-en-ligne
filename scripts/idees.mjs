#!/usr/bin/env node
// ==========================================================================
// idees.mjs — file d'idées de jeux de la boucle de nuit
//
//   idees.json          idées à faire : statut "en_attente" ou "en_cours"
//   idees-archive.json  idées réalisées : statut "faite", "jeu_id" rempli
//   idees-ecartees.json mémoire des refus : idées de l'agent écartées par le jury, jeux ratés
//                       (voir « Mémoire des refus » plus bas)
//
// Une idée : id, titre, description, genre (1 genre principal),
// genres_secondaires (0 à 2, facultatif), univers (0 à 2 ; liste vide =
// l'agent créateur les choisit), ages (facultatif, voir ci-dessous), source
// ("humain" ou "agent"), date_ajout (AAAA-MM-JJ), statut et jeu_id (null tant
// que le jeu n'est pas publié).
// Genres et univers : identifiants des listes fermées de public/taxonomie.js,
// jamais d'autres (règles : scripts/controle-taxonomie.mjs). Champ facultatif
// "essais" : nombre de jeux de cette idée refusés par la vérification ; à
// ESSAIS_MAX, l'idée n'est plus choisie (le remettre à 0 pour la retenter).
// Champ facultatif "issue" : numéro de l'issue « idee-perso » d'où vient
// l'idée (page privée /idees) ; la boucle ferme cette issue quand la pull
// request du jeu est ouverte.
//
// Champ facultatif "ages" : âge minimum conseillé, « N+ » (ex. « 6+ »), même
// format que "ages" de game.json. Le jeu publié reprend l'âge de son idée
// (vérifié par « controler »). Les idées plus anciennes, sans "ages", le
// donnent à la fin de leur description (« Âge conseillé : 6+. ») : il est lu
// là en repli (ageDeIdee). Sans l'un ni l'autre, l'agent créateur le choisit.
//
// Champs facultatifs "multijoueur" (true : jeu multijoueur), "temps_reel" (true :
// en temps réel, docs/cadrage-temps-reel.md ; seulement avec "multijoueur") et
// "places" (nombre de places suggéré : 2 à 10 au tour par tour, 2 à 8 en temps
// réel ; l'agent créateur le fixe sinon). Le jeu publié doit être multijoueur si
// et seulement si son idée l'est, et du même type (vérifié par « controler ») :
// au tour par tour, game.json porte "multijoueur": true (docs/multijoueur.md) ;
// en temps réel, "temps_reel": true sans "multijoueur". La variable GitHub
// MULTI_BOUCLE donne le nombre de jeux multijoueurs par nuit (ex. 1 ; absente ou
// 0 : aucun) : la boucle en choisit autant (« choisir 2 --multi 1 ») et
// l'idéation en garde PASSAGES_D_AVANCE fois plus en attente (« manque-multi 2 »,
// « ajouter … --multi 2 »). Depuis le 17 décembre 2026 (décision du
// propriétaire), les jeux multijoueurs de l'agent sont en temps réel : « ajouter »
// refuse une idée multijoueur de l'agent sans "temps_reel", et ses anciennes
// idées au tour par tour ne sont plus choisies ni comptées (celles du
// propriétaire, de l'un ou l'autre type, restent choisies).
//
// Jeux pour adolescents (« ages » 13+, pourAdos de public/taxonomie.js) : la
// variable GitHub ADOS_BOUCLE donne leur nombre par nuit (0 à 5 ; 1 : un chaque nuit).
// La boucle en choisit autant (« choisir 2 --ados 1 ») et l'idéation en garde
// PASSAGES_D_AVANCE fois plus en attente (« manque-ados 2 », « ajouter … --ados 2 »).
// --ados 0 : les idées 13+ de l'agent attendent et l'idéation n'en ajoute plus.
// Les idées du propriétaire (source « humain » ou idée perso) ne sont jamais
// retenues par les quotas : elles passent d'abord et y comptent ; les quotas
// se remplissent sur les places restantes (multijoueurs, puis 13+).
// Sans --ados (variable absente ou illisible) : aucun quota, ordre habituel.
// Une idée multijoueur 13+ compte dans les deux quotas.
//
// Saisons et tendances (scripts/inspirations.mjs) : champs facultatifs
// "inspiration" (« saison:<id de calendrier-saisons.json> » ou
// « tendance:<id d'une recherche Google> ») et "pour_le" (AAAA-MM-JJ : date de
// la fête, ou fin de la fraîcheur de la tendance), posés par « ajouter », jamais
// par l'agent. La variable GitHub TENDANCES_BOUCLE donne le nombre d'idées
// inspirées par nuit (0 à 5 ; absente ou 0 : aucune) : la boucle
// en choisit autant (« choisir 2 --tendances 1 ») et l'idéation en garde
// PASSAGES_D_AVANCE fois plus en vue (« manque-tendances 1 », « ajouter …
// --tendances 1 »). Une idée inspirée « active » (fête dans sa fenêtre de
// fabrication, tendance encore fraîche) passe devant les autres idées de
// l'agent, la fête la plus proche d'abord. Une idée de saison hors de sa
// fenêtre n'est jamais choisie : fenêtre passée, « reconcilier » la reporte à
// la fête de l'année suivante. Une tendance qui n'est plus fraîche devient une
// idée ordinaire. Sans --tendances (ou 0) : les idées inspirées actives de
// l'agent attendent. Une idée à la fois multijoueur, 13+ et inspirée compte
// dans chacun des quotas.
//
// Jury (variable d'environnement JURY_IDEES=1, posée par boucle-de-nuit.yml) : une idée de
// l'agent n'est fabriquée que si elle gagne le concours d'idées. Depuis le 23 décembre 2026,
// trois juges aux regards différents (docs/boucle/jury.md) notent chaque idée et les rangent
// de la meilleure à la moins bonne : il faut la moyenne (SEUIL_NOTE), aucun critère essentiel
// sous PLANCHER_CRITERE, et la moitié haute du classement dans sa catégorie (13+, tout public
// solo, tout public multijoueur). Champs "note", "avis" et "jury" (JURY_VERSION : une idée
// notée par l'ancien juge unique est renotée ; en attendant, son ancienne note compte),
// "accroche", "premieres_secondes", "relance" et "visuel" (écrits par l'agent, transmis avec
// l'avis du jury au créateur du jeu). Les idées notées passent de la meilleure à la moins bonne ; sans
// idée retenue, aucun jeu n'est fabriqué. Les idées du propriétaire ne passent pas devant le jury.
//
// Une nuit = un jeu 13+ et un jeu tout public (décision du propriétaire du 23 décembre 2026) :
// la file garde RESERVE idées retenues par catégorie (« besoins »), RESERVE_MAX au plus : au-delà,
// les moins bien notées sortent (concours permanent). « choisir --alterne » : le jeu tout public
// est multijoueur une nuit sur deux, solo l'autre (jours UTC pairs et impairs : rien à retenir
// d'une nuit à l'autre) ; faute d'idée du bon type, l'autre type prend la place, jamais un
// deuxième 13+ de l'agent.
//
// Mémoire des refus (idees-ecartees.json, ECARTEES_MAX entrées) : { titre, accroche, motif,
// etape, note, date }. Étapes : "jury" (note ou classement insuffisant), "verification" (jeu
// fabriqué, corrigé, encore moyen : abandonné pour de bon), "essais" (ESSAIS_MAX jeux refusés).
// Lue par l'idéation et le jury (« ecartees ») pour ne pas reproposer la même idée sous un autre
// titre ; « ajouter » refuse un titre qui y figure. Seules les étapes b et e de la boucle
// l'écrivent. Pour redonner sa chance à une idée : la retirer de ce fichier à la main.
//
// Les textes pour les moteurs de recherche (titre_seo, description_seo,
// presentation, regles, competences, jaquette_alt de game.json) ne sont pas
// dans l'idée : l'agent créateur les rédige d'après le jeu fini. Les
// compétences suggérées par le formulaire GitHub vont dans la description
// (« Compétences travaillées : … »), comme une indication pour lui.
//
// Ordre de fabrication : d'abord les idées perso (champ "issue"), de la plus
// ancienne issue à la plus récente ; puis les idées "humain" dans l'ordre du
// fichier (ordre d'ajout ; une idée prioritaire du formulaire est placée en
// tête), puis les idées "agent", dans l'ordre du fichier.
//
// Le catalogue de référence est l'ensemble des games/*/game.json (dont
// public/catalog.json est tiré au build). Un jeu est relié à son idée par le
// champ "idee" de son game.json, qui vaut l'id de l'idée.
//
// Commandes (boucle-de-nuit.yml, idee-jeu.yml, ou à la main) :
//   verifier               contrôle idees.json et idees-archive.json
//   catalogue              titre, genres et univers de chaque jeu publié (et de
//                          chaque jeu retiré du site, marqué « retiré »), puis
//                          effectifs par genre et par univers, et combinaisons
//                          genre × univers déjà couvertes (jeux et idées)
//   archive                titres des idées déjà réalisées
//   ecartees               idées écartées ou jeux ratés, avec la raison (les plus
//                          récentes d'abord) : à ne pas reproposer
//   besoins [--multi <k>] [--ados <k>] [--tendances <k>]
//                          concepts à proposer par catégorie pour regarnir la réserve
//                          (lignes « clé=valeur » : total, ados, solo, multi, tendances)
//   manque                 nombre d'idées à ajouter pour en avoir 15 en attente
//   manque-multi <k>       nombre d'idées multijoueurs (en temps réel, ou du
//                          propriétaire) à ajouter pour en avoir
//                          PASSAGES_D_AVANCE × k en attente (k : jeux multijoueurs
//                          par passage ; accueillies même au-delà de 15)
//   manque-ados <k>        idem pour les idées 13+ (k : jeux 13+ par passage)
//   manque-tendances <k>   idem pour les idées inspirées (actives, ou fête dont
//                          la fenêtre ouvre dans moins de 3 semaines)
//   ajouter <fichier> [--multi <k>] [--ados <k>] [--tendances <k>]
//                          ajoute les idées proposées par l'agent d'idéation
//                          (liste JSON [{ titre, description, genre,
//                          genres_secondaires, univers, ages, multijoueur,
//                          temps_reel, places, inspiration }] ; "multijoueur",
//                          "temps_reel", "places" et "inspiration" facultatifs ;
//                          une idée multijoueur doit être en temps réel ; "ages"
//                          facultatif : à défaut, lu dans la description ;
//                          un âge illisible refuse l'idée ; --ados 0 refuse
//                          les idées 13+ ; sans --tendances, les idées
//                          inspirées sont refusées ; une 2e idée de la même
//                          fête ou de la même tendance aussi)
//   ajouter-humain         ajoute l'idée du formulaire (variables TITRE,
//                          PRINCIPE, GENRE, AGE, UNIVERS, COMPETENCES,
//                          PRIORITE ; genre et univers : identifiants ou
//                          libellés de taxonomie.js ; AGE « 6+ » obligatoire,
//                          rangé dans "ages" et rappelé dans la description ;
//                          COMPETENCES facultatif, ajouté à la description)
//   importer-perso <fichier>
//                          ajoute les idées des issues « idee-perso » (liste
//                          JSON [{ issue, titre, genre, ages, univers,
//                          description }] ; ages « 6+ » ; univers : liste
//                          ["ferme", …] ou texte « ferme, chevaux »,
//                          identifiants ou libellés ; ages et univers
//                          facultatifs, une valeur illisible est écartée)
//                          qui ne sont pas déjà dans idees.json ou l'archive
//   preparer-jury <nouvelles> <sortie>   fichier lu par le jury (nouvelles idées et file sans note)
//   noter <nouvelles> <dossier> <sortie-nouvelles> <sortie-file> <sortie-ecartees>
//                          réunit les avis des juges (un fichier .json par juge dans <dossier>) :
//                          nouvelles idées retenues, notes de la file, nouvelles idées écartées
//   appliquer-notes <file> [<ecartees>]
//                          range les notes dans idees.json ; les idées recalées vont dans
//                          idees-ecartees.json
//   quota <n> <k>          jeux d'un type (k par nuit) pour un passage de n jeux : k, n au plus
//   choisir <n> [--multi <k>] [--ados <k>] [--tendances <k>] [--alterne]
//                          passe n idées "en_cours" et écrit leur liste (JSON :
//                          id, titre, description, genre, genres_secondaires,
//                          univers, ages — « 6+ », ou "" quand l'idée n'en
//                          donne pas —, multijoueur, temps_reel, places, inspiration et
//                          saison — « Noël (25 décembre) », ou "" —, et issue
//                          pour une idée perso). --tendances k : k idées
//                          inspirées actives, complétées comme les autres
//                          quotas. Les idées du propriétaire (perso, puis
//                          humaines) passent d'abord, quels que soient les
//                          quotas, et y comptent. --multi k : k idées
//                          multijoueurs en tout, puis les autres, chacune dans
//                          l'ordre de fabrication ; s'il en manque d'un type,
//                          l'autre complète. Sans --multi, les idées
//                          multijoueurs ne sont pas choisies (même celles du
//                          propriétaire). --ados k : k idées 13+ en tout,
//                          complétées de même (jamais plus de k idées 13+ de
//                          l'agent) ; --ados 0 : aucune. --alterne : les idées
//                          multijoueurs une nuit sur deux seulement.
//   reconcilier [--ouvertes id,…] [--echecs id,…] [--ratees <fichier>]
//                          idée dont le jeu est sur main → archive ; idée
//                          "en_cours" sans pull request ouverte → "en_attente"
//                          (+1 essai pour celles de --echecs) ; idée de saison
//                          en attente dont la fenêtre est passée → fête de
//                          l'année suivante. --ratees : liste JSON [{ id, motif }]
//                          des jeux encore moyens après leur correction : idée de
//                          l'agent retirée pour de bon (mémoire des refus), idée du
//                          propriétaire remise en attente (+1 essai). Une idée de
//                          l'agent sous le seuil du jury, ou à ESSAIS_MAX essais,
//                          quitte aussi la file.
//   controler <jeu-id>     entrée de public/catalog.json conforme à l'idée
//                          (genre, univers, genres secondaires, âge,
//                          multijoueur ou temps réel, places, inspiration)
// ==========================================================================

import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GENRES, UNIVERS, IDS_GENRES, IDS_UNIVERS, UNIVERS_MAX, pourAdos } from '../public/taxonomie.js';
import { problemesClassementIdee, RAPPEL_LISTES } from './controle-taxonomie.mjs';
// Jamais d'article au début d'un titre (« Petit renard des neiges ») : retiré des idées à l'ajout.
import { sansArticle } from './titres-sans-article.mjs';
import {
  aujourdhui, ajouterJours, chargerCalendrier, prochaineFete, fenetreOuverte, jeuRecentDeLaFete,
  INSPIRATION_VALIDE, FRAICHEUR_TENDANCE, AVANCE_IDEATION,
} from './inspirations.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FICHIER_IDEES = path.join(RACINE, 'idees.json');
const FICHIER_ARCHIVE = path.join(RACINE, 'idees-archive.json');
const FICHIER_ECARTEES = path.join(RACINE, 'idees-ecartees.json');
const FICHIER_RETIRES = path.join(RACINE, 'jeux-retires.json');
const DOSSIER_JEUX = path.join(RACINE, 'games');
const CATALOGUE_CONSTRUIT = path.join(RACINE, 'public', 'catalog.json');

// Jury des idées (boucle de nuit) : voir l'en-tête. Critères notés sur 10 et leur poids.
const JURY = process.env.JURY_IDEES === '1';
const SEUIL_NOTE = 7.5, PLANCHER_CRITERE = 6, LONGUEUR_PROMESSE = 300, LONGUEUR_AVIS = 900;
const JURY_VERSION = 2;   // concours à trois juges (décembre 2026) ; une idée sans "jury": 2 est (re)notée
const RESERVE = 3;        // idées retenues gardées d'avance par catégorie (13+, tout public solo, tout public multijoueur)
const RESERVE_MAX = 5;    // au-delà, les moins bien notées de la catégorie sortent de la file
const ECARTEES_MAX = 400, ECARTEES_LUES = 220;   // mémoire des refus : gardées, montrées à l'idéation et au jury
const CRITERES = { accroche: 0.25, relance: 0.25, clarte: 0.15, profondeur: 0.15, originalite: 0.1, faisabilite: 0.1 };
const CRITERES_ESSENTIELS = ['accroche', 'relance', 'clarte'];   // sous le plancher, l'idée est écartée
const IDEES_VISEES = JURY ? 6 : 15;   // idées "en_attente" que l'idéation maintient (avec le jury : 3 nuits d'avance)
const PASSAGES_D_AVANCE = 3;   // idées multijoueurs ou 13+ gardées en attente : de quoi faire 3 passages
// Idées multijoueurs (ou 13+) à garder en attente, pour k jeux de ce type par passage (--multi k, --ados k).
const multiVisees = (k) => PASSAGES_D_AVANCE * Math.max(0, Math.min(CHOIX_MAX, parseInt(k, 10) || 0));
const optionMulti = (args) => { const i = args.indexOf('--multi'); return i >= 0 ? args[i + 1] : 0; };
// --ados k : nombre de 0 à n ; null sans l'option (aucun quota).
const optionAdos = (args, n = CHOIX_MAX) => {
  const i = args.indexOf('--ados');
  return i >= 0 ? Math.max(0, Math.min(n, parseInt(args[i + 1], 10) || 0)) : null;
};
// --tendances k : nombre de 0 à n ; 0 sans l'option (TENDANCES_BOUCLE absente : aucune idée inspirée).
const optionTendances = (args, n = CHOIX_MAX) => {
  const i = args.indexOf('--tendances');
  return i >= 0 ? Math.max(0, Math.min(n, parseInt(args[i + 1], 10) || 0)) : 0;
};
const ESSAIS_MAX = 3;      // jeux refusés au-delà desquels une idée n'est plus choisie
const CHOIX_MAX = 5;       // idées choisies par passage (une tâche de fabrication chacune)
const PLACES_MIN = 2, PLACES_MAX = 10;   // places d'un jeu multijoueur au tour par tour (docs/multijoueur.md)
const PLACES_MAX_TR = 8;                 // en temps réel : 8 camps au plus (moteur jel-tr, docs/cadrage-temps-reel.md)
const ID_VALIDE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_VALIDE = /^\d{4}-\d{2}-\d{2}$/;
const AGE_VALIDE = /^\d{1,2}\+$/;   // « 6+ » : même format que "ages" de game.json (validate-games.mjs)
// Repli des idées sans "ages" : la phrase « Âge conseillé : 6+. » de la description.
const AGE_DANS_DESCRIPTION = /Âge\s+conseillé\s*:\s*(\d{1,2})\s*\+/i;
const ORDRE_CHAMPS = ['id', 'titre', 'description', 'genre', 'genres_secondaires', 'univers', 'ages', 'multijoueur', 'temps_reel', 'places', 'inspiration', 'pour_le', 'accroche', 'premieres_secondes', 'relance', 'visuel', 'note', 'avis', 'jury', 'source', 'date_ajout', 'statut', 'jeu_id', 'issue', 'essais'];
const placesValides = (n, tempsReel = false) => Number.isInteger(n) && n >= PLACES_MIN && n <= (tempsReel ? PLACES_MAX_TR : PLACES_MAX);
const estMulti = (i) => i?.multijoueur === true;
const estTempsReel = (i) => estMulti(i) && i?.temps_reel === true;
// Idée multijoueur que la boucle fabrique : en temps réel, ou venue du propriétaire (de l'un ou l'autre type).
// Une idée multijoueur de l'agent au tour par tour (d'avant le 17 décembre 2026) attend sans être choisie.
const multiDeLaBoucle = (i) => estTempsReel(i) || (estMulti(i) && duProprietaire(i));
// Idée pour adolescents : âge conseillé 13+ (champ "ages" ou phrase de la description).
const estAdos = (i) => pourAdos(ageDeIdee(i));
// Catégorie d'une idée : la place qu'elle peut prendre dans une nuit.
const CATEGORIES = { ados: '13+', solo: 'tout public solo', multi: 'tout public multijoueur' };
const categorie = (i) => (estAdos(i) ? 'ados' : estMulti(i) ? 'multi' : 'solo');
// Nuit « multijoueur » ou « solo » de la place tout public (--alterne) : un jour UTC sur deux.
const nuitMulti = (jour = aujourdhui()) => Math.floor(Date.parse(`${jour}T00:00:00Z`) / 86400000) % 2 === 0;

// Saisons et tendances (scripts/inspirations.mjs). Calendrier lu seulement quand une idée de saison existe.
const inspirationDe = (i) => (typeof i?.inspiration === 'string' ? i.inspiration : '');
const estSaison = (i) => inspirationDe(i).startsWith('saison:');
const estTendance = (i) => inspirationDe(i).startsWith('tendance:');
const fenetre = () => chargerCalendrier().fenetre;
const feteDe = (i) => chargerCalendrier().evenements.find((e) => `saison:${e.id}` === inspirationDe(i));
// Idée de saison hors de sa fenêtre de fabrication (trop tôt, ou fête passée) : jamais choisie.
const horsSaison = (i, jour = aujourdhui()) => estSaison(i) && !fenetreOuverte(i.pour_le, jour, fenetre());
// Idée inspirée active : fête dans sa fenêtre, ou tendance encore fraîche (prioritaire, comptée dans le quota).
const estInspiree = (i, jour = aujourdhui()) => (estSaison(i) && !horsSaison(i, jour))
  || (estTendance(i) && DATE_VALIDE.test(i.pour_le || '') && jour <= i.pour_le);
// Idée inspirée en vue (manque-tendances) : active, ou fête dont la fenêtre ouvre dans moins de AVANCE_IDEATION jours.
const enVue = (i, jour = aujourdhui()) => estInspiree(i, jour) || (estSaison(i) && DATE_VALIDE.test(i.pour_le || '')
  && ajouterJours(i.pour_le, -fenetre().avant - AVANCE_IDEATION) <= jour && jour <= ajouterJours(i.pour_le, -fenetre().fin));
// « Noël (25 décembre) » : rappel donné à l'agent créateur.
function libelleSaison(i) {
  const e = feteDe(i);
  if (!e || !DATE_VALIDE.test(i.pour_le || '')) return '';
  return `${e.nom} (${new Date(`${i.pour_le}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })})`;
}

// --------------------------------------------------------------------------
// Outils
// --------------------------------------------------------------------------

const nfc = (t) => String(t ?? '').normalize('NFC');
const uneLigne = (t, max) => nfc(t).replace(/\s+/g, ' ').trim().slice(0, max);
const sansAccents = (t) => nfc(t).normalize('NFD').replace(/[̀-ͯ]/g, '');

// Clé de comparaison des titres : sans accents, majuscules, ponctuation ni article.
function cle(titre) {
  return sansAccents(titre).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/^(le|la|les|l|un|une|des) /, '');
}

function slug(titre) {
  const s = sansAccents(titre).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (s.length > 50 ? s.slice(0, 50).replace(/-[^-]*$/, '') : s) || 'idee';
}

function idUnique(base, pris) {
  if (!pris.has(base)) return base;
  for (let n = 2; ; n++) if (!pris.has(`${base}-${n}`)) return `${base}-${n}`;
}

// Liste de textes : sans espaces autour, sans doublon (les identifiants hors liste sont gardés, pour être signalés).
function nettoyerListe(liste) {
  if (!Array.isArray(liste)) return [];
  return [...new Set(liste.filter((t) => typeof t === 'string').map((t) => uneLigne(t, 40)).filter(Boolean))];
}

const memesListes = (a, b) => {
  const x = new Set(nettoyerListe(a)), y = new Set(nettoyerListe(b));
  return x.size === y.size && [...x].every((t) => y.has(t));
};

// Identifiant d'un genre ou d'un univers, donné par son identifiant ou son libellé
// (complet ou court, sans tenir compte des accents ni des majuscules) ; '' si hors liste.
function identifiant(texte, liste) {
  const c = sansAccents(uneLigne(texte, 60)).toLowerCase();
  if (!c) return '';
  return liste.find((x) => x.id === c || [x.libelle, x.court].some((l) => sansAccents(l).toLowerCase() === c))?.id || '';
}

// Âge conseillé donné « 6+ », « 6 + », « 6 » ou 6 → « 6+ » ; '' s'il est absent ou illisible.
function normaliserAge(valeur) {
  if (typeof valeur !== 'string' && typeof valeur !== 'number') return '';
  const m = /^(\d{1,2})\s*\+?$/.exec(nfc(valeur).trim());
  return m ? `${parseInt(m[1], 10)}+` : '';
}

// Âge conseillé d'une idée : champ "ages", sinon (idées plus anciennes) la phrase
// « Âge conseillé : 6+ » de sa description ; '' si l'idée n'en donne pas.
function ageDeIdee(idee) {
  if (typeof idee?.ages === 'string' && AGE_VALIDE.test(idee.ages)) return idee.ages;
  const m = AGE_DANS_DESCRIPTION.exec(nfc(idee?.description));
  return m ? `${parseInt(m[1], 10)}+` : '';
}

// Univers donnés en liste ou en texte « Ferme, Chevaux » (identifiants ou libellés), sans les
// mentions « _Aucun univers_ » des issues ; '' pour chaque valeur hors liste (à signaler).
function universDonnes(valeur) {
  const bruts = nettoyerListe(Array.isArray(valeur) ? valeur : String(valeur ?? '').split(/[,;]/))
    .filter((u) => !/^_.*_$/.test(u));
  return { bruts, univers: [...new Set(bruts.map((u) => identifiant(u, UNIVERS)))] };
}

// Ordre de fabrication : idées perso (issue la plus ancienne d'abord), idées humaines, puis idées de l'agent :
// les idées inspirées actives d'abord (la date la plus proche en tête), puis les autres, dans l'ordre du fichier.
const retenueParJury = (i) => !JURY || duProprietaire(i) || (typeof i.note === 'number' && i.note >= SEUIL_NOTE);
const choisissables = (idees) => idees.filter((i) => i.statut === 'en_attente' && (i.essais || 0) < ESSAIS_MAX && retenueParJury(i));
const estPerso = (i) => Number.isInteger(i.issue);
const duProprietaire = (i) => estPerso(i) || i.source === 'humain';
const ordreDeFabrication = (idees) => {
  const libres = choisissables(idees);
  const perso = libres.filter(estPerso).sort((a, b) => a.issue - b.issue);
  const autres = libres.filter((i) => !estPerso(i));
  const agent = autres.filter((i) => i.source !== 'humain');
  const inspirees = agent.filter((i) => estInspiree(i)).sort((a, b) => a.pour_le.localeCompare(b.pour_le));
  return [...perso, ...autres.filter((i) => i.source === 'humain'), ...inspirees, ...agent.filter((i) => !estInspiree(i)).sort((a, b) => (b.note ?? 0) - (a.note ?? 0))];
};

// --------------------------------------------------------------------------
// Lecture, contrôle et écriture des deux fichiers
// --------------------------------------------------------------------------

function problemesIdee(idee, fichier, statutsPermis) {
  if (!idee || typeof idee !== 'object' || Array.isArray(idee)) return [`${fichier} : chaque idée doit être un objet { … }`];
  const p = [];
  if (typeof idee.id !== 'string' || !ID_VALIDE.test(idee.id)) p.push('"id" : minuscules sans accents, chiffres et tirets');
  if (typeof idee.titre !== 'string' || idee.titre.trim().length < 2 || idee.titre.length > 80) p.push('"titre" : 2 à 80 caractères');
  if (typeof idee.description !== 'string' || idee.description.trim().length < 10 || idee.description.length > 2000) p.push('"description" : 10 à 2 000 caractères');
  // Genre, genres secondaires et univers : listes fermées (archive : 1 ou 2 univers obligatoires).
  const classement = problemesClassementIdee(idee, { universObligatoire: idee.statut === 'faite' });
  p.push(...classement);
  if (classement.length) p.push(`listes permises (public/taxonomie.js) — ${RAPPEL_LISTES}`);
  if (!['humain', 'agent'].includes(idee.source)) p.push('"source" : "humain" ou "agent"');
  if (typeof idee.date_ajout !== 'string' || !DATE_VALIDE.test(idee.date_ajout)) p.push('"date_ajout" : date AAAA-MM-JJ');
  if (!statutsPermis.includes(idee.statut)) p.push(`"statut" : ${statutsPermis.map((s) => `"${s}"`).join(' ou ')}`);
  if (idee.statut === 'faite') {
    if (typeof idee.jeu_id !== 'string' || !ID_VALIDE.test(idee.jeu_id)) p.push('"jeu_id" : id du jeu publié');
  } else if (idee.jeu_id !== null && idee.jeu_id !== undefined) p.push('"jeu_id" : null tant que le jeu n\'est pas publié');
  if (idee.essais !== undefined && !(Number.isInteger(idee.essais) && idee.essais >= 0)) p.push('"essais" : nombre entier ≥ 0');
  if (idee.issue !== undefined && !(Number.isInteger(idee.issue) && idee.issue > 0)) p.push('"issue" : numéro d\'issue GitHub');
  if (idee.ages !== undefined && !(typeof idee.ages === 'string' && AGE_VALIDE.test(idee.ages))) {
    p.push('"ages" (facultatif) : âge minimum conseillé au format "6+"');
  }
  if (idee.multijoueur !== undefined && typeof idee.multijoueur !== 'boolean') p.push('"multijoueur" (facultatif) : true ou false');
  if (idee.temps_reel !== undefined && !(idee.temps_reel === true && estMulti(idee)) && idee.temps_reel !== false) {
    p.push('"temps_reel" (facultatif) : true, seulement avec "multijoueur": true');
  }
  if (idee.places !== undefined && !(estMulti(idee) && placesValides(idee.places, estTempsReel(idee)))) {
    p.push(`"places" (facultatif, idée multijoueur seulement) : nombre entier de ${PLACES_MIN} à ${estTempsReel(idee) ? PLACES_MAX_TR : PLACES_MAX}`);
  }
  // Saisons et tendances : posés par « ajouter » (scripts/inspirations.mjs).
  if (idee.inspiration !== undefined && !(typeof idee.inspiration === 'string' && INSPIRATION_VALIDE.test(idee.inspiration))) {
    p.push('"inspiration" (facultatif) : « saison:<id de calendrier-saisons.json> » ou « tendance:<id> »');
  }
  if ((idee.inspiration !== undefined || idee.pour_le !== undefined) && !(typeof idee.pour_le === 'string' && DATE_VALIDE.test(idee.pour_le))) {
    p.push('"pour_le" : date AAAA-MM-JJ, avec "inspiration" seulement');
  }
  if (idee.pour_le !== undefined && idee.inspiration === undefined) p.push('"pour_le" sans "inspiration"');
  if (idee.note !== undefined && !(typeof idee.note === 'number' && idee.note >= 0 && idee.note <= 10)) p.push('"note" (facultatif) : nombre de 0 à 10');
  for (const k of ['accroche', 'premieres_secondes', 'relance', 'visuel', 'avis']) {
    const max = k === 'avis' ? LONGUEUR_AVIS : LONGUEUR_PROMESSE;
    if (idee[k] !== undefined && !(typeof idee[k] === 'string' && idee[k].length <= max)) p.push(`"${k}" (facultatif) : texte de ${max} caractères au plus`);
  }
  if (idee.jury !== undefined && !(Number.isInteger(idee.jury) && idee.jury > 0)) p.push('"jury" (facultatif) : version du jury qui a noté l\'idée');
  return p.map((x) => `${fichier}, idée ${JSON.stringify(idee.id ?? idee.titre ?? '?')} : ${x}`);
}

async function lireListe(fichier, obligatoire) {
  const nom = path.basename(fichier);
  if (!existsSync(fichier)) {
    if (obligatoire) throw new Error(`${nom} introuvable`);
    return [];
  }
  let donnees;
  // Un éditeur Windows peut ajouter une marque d'ordre des octets (BOM) en tête : elle est ignorée.
  try { donnees = JSON.parse((await readFile(fichier, 'utf8')).replace(/^﻿/, '')); }
  catch (e) { throw new Error(`${nom} illisible (JSON invalide) : ${e.message}`); }
  if (!Array.isArray(donnees)) throw new Error(`${nom} doit contenir une liste [ … ] d'idées`);
  return donnees;
}

async function charger() {
  const idees = await lireListe(FICHIER_IDEES, true);
  const archive = await lireListe(FICHIER_ARCHIVE, false);
  const problemes = [
    ...idees.flatMap((i) => problemesIdee(i, 'idees.json', ['en_attente', 'en_cours'])),
    ...archive.flatMap((i) => problemesIdee(i, 'idees-archive.json', ['faite'])),
  ];
  const vus = new Set();
  for (const i of [...idees, ...archive]) {
    if (!i || typeof i.id !== 'string') continue;
    if (vus.has(i.id)) problemes.push(`"id" en double : ${i.id}`);
    vus.add(i.id);
  }
  if (problemes.length) throw new Error(`idées invalides :\n  - ${problemes.join('\n  - ')}`);
  return { idees, archive };
}

// Champs dans l'ordre habituel ; "essais" seulement s'il est utile ; un champ ajouté à la main est gardé.
function ranger(idee) {
  const o = {};
  for (const k of ORDRE_CHAMPS) {
    if (k === 'jeu_id') o.jeu_id = idee.jeu_id ?? null;
    else if (k === 'univers') o.univers = idee.univers ?? [];
    else if (k === 'genres_secondaires') { if (idee.genres_secondaires?.length) o.genres_secondaires = idee.genres_secondaires; }
    else if (k === 'ages') { if (idee.ages) o.ages = idee.ages; }
    else if (k === 'multijoueur') { if (estMulti(idee)) o.multijoueur = true; }
    else if (k === 'temps_reel') { if (estTempsReel(idee)) o.temps_reel = true; }
    else if (k === 'places') { if (estMulti(idee) && idee.places !== undefined) o.places = idee.places; }
    else if (k === 'essais') { if (idee.essais > 0) o.essais = idee.essais; }
    else if (idee[k] !== undefined) o[k] = idee[k];
  }
  for (const k of Object.keys(idee)) if (!ORDRE_CHAMPS.includes(k)) o[k] = idee[k];
  return o;
}

async function ecrire(fichier, liste) {
  const texte = JSON.stringify(liste.map(ranger), null, 2)
    // Listes de textes (genres secondaires, univers) sur une seule ligne, plus lisibles.
    .replace(/\[\n\s+("(?:[^"\\]|\\.)*"(?:,\n\s+"(?:[^"\\]|\\.)*")*)\n\s+\]/g, (_, contenu) => `[${contenu.split(/,\n\s+/).join(', ')}]`) + '\n';
  const avant = existsSync(fichier) ? await readFile(fichier, 'utf8') : '';
  if (texte !== avant) await writeFile(fichier, texte, 'utf8');
}

// Mémoire des refus (idees-ecartees.json) : une entrée par ligne, les plus anciennes sortent au-delà de ECARTEES_MAX.
const ETAPES_REFUS = ['jury', 'verification', 'essais'];
async function chargerEcartees() {
  const liste = await lireListe(FICHIER_ECARTEES, false);
  return liste.filter((e) => e && typeof e === 'object' && typeof e.titre === 'string' && e.titre.trim());
}
// Ajoute un refus ; le même titre n'y est qu'une fois (le refus le plus récent remplace l'ancien).
function ecarter(ecartees, idee, etape, motif) {
  const titre = uneLigne(idee?.titre, 80);
  if (!titre) return;
  const k = ecartees.findIndex((e) => cle(e.titre) === cle(titre));
  if (k >= 0) ecartees.splice(k, 1);
  ecartees.push({
    titre, accroche: uneLigne(idee.accroche || idee.description, 200), motif: uneLigne(motif, 300), etape,
    ...(typeof idee.note === 'number' ? { note: idee.note } : {}), date: aujourdhui(),
  });
}
async function ecrireEcartees(ecartees) {
  const lignes = ecartees.slice(-ECARTEES_MAX).map((e) => `  ${JSON.stringify(e)}`);
  const texte = lignes.length ? `[\n${lignes.join(',\n')}\n]\n` : '[]\n';
  const avant = existsSync(FICHIER_ECARTEES) ? await readFile(FICHIER_ECARTEES, 'utf8') : '[]\n';
  if (texte !== avant) await writeFile(FICHIER_ECARTEES, texte, 'utf8');
}

// Jeux déjà faits : games/<id>/game.json (les dossiers en . ou _ sont ignorés, comme au build).
// Un jeu retiré du site (jeux-retires.json, scripts/retirer-jeu.mjs) garde son dossier : il est
// lu aussi, marqué "retire", et son titre reste pris.
async function lireCatalogue() {
  if (!existsSync(DOSSIER_JEUX)) return [];
  const retires = lireJsonFacultatif(FICHIER_RETIRES, 'jeux-retires.json') || {};
  const dossiers = (await readdir(DOSSIER_JEUX, { withFileTypes: true }))
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('_'))
    .map((e) => e.name).sort();
  const jeux = [];
  for (const nom of dossiers) {
    let f;
    try { f = JSON.parse((await readFile(path.join(DOSSIER_JEUX, nom, 'game.json'), 'utf8')).replace(/^﻿/, '')); }
    catch { continue; } // fiche absente ou illisible : le build ignore aussi ce jeu
    const genre = typeof f.genre === 'string' ? f.genre.trim() : '';
    jeux.push({
      id: nom,
      titre: uneLigne(f.title || nom, 80),
      genre: IDS_GENRES.includes(genre) ? genre : '',
      genres_secondaires: nettoyerListe(f.genres_secondaires).filter((g) => IDS_GENRES.includes(g)),
      univers: nettoyerListe(f.univers).filter((u) => IDS_UNIVERS.includes(u)),
      ages: typeof f.ages === 'string' && AGE_VALIDE.test(f.ages.trim()) ? f.ages.trim() : '',
      idee: typeof f.idee === 'string' ? f.idee.trim() : '',
      multijoueur: f.multijoueur === true,
      temps_reel: f.temps_reel === true,
      places: (f.multijoueur === true || f.temps_reel === true) && placesValides(f.places, f.temps_reel === true) ? f.places : null,
      inspiration: typeof f.inspiration === 'string' ? f.inspiration : '',
      added: typeof f.added === 'string' ? f.added : '',
      retire: Object.hasOwn(retires, nom),
    });
  }
  return jeux;
}

const libelleGenre = (id) => GENRES.find((g) => g.id === id)?.libelle || id;
const libelleUnivers = (id) => UNIVERS.find((u) => u.id === id)?.libelle || id;

// --------------------------------------------------------------------------
// Commandes
// --------------------------------------------------------------------------

async function verifier() {
  const { idees, archive } = await charger();
  const n = (s) => idees.filter((i) => i.statut === s).length;
  const deCote = idees.filter((i) => (i.essais || 0) >= ESSAIS_MAX);
  console.log(`idees.json : ${idees.length} idée(s), ${n('en_attente')} en attente, ${n('en_cours')} en cours.`);
  console.log(`idees-archive.json : ${archive.length} idée(s) réalisée(s).`);
  const ecartees = await chargerEcartees();
  const douteuses = ecartees.filter((e) => !ETAPES_REFUS.includes(e.etape) || !DATE_VALIDE.test(e.date || '') || !e.motif);
  if (douteuses.length) throw new Error(`idees-ecartees.json : "etape", "motif" ou "date" manquant ou inconnu (${douteuses.map((e) => e.titre).join(', ')})`);
  console.log(`idees-ecartees.json : ${ecartees.length} idée(s) écartée(s).`);
  for (const i of deCote) console.log(`Mise de côté (${i.essais} jeux refusés) : ${i.titre} — remettre "essais" à 0 pour la retenter.`);
  const sansAge = idees.filter((i) => !ageDeIdee(i));
  if (sansAge.length) console.log(`Sans âge conseillé ("ages" ni « Âge conseillé : N+ » dans la description, l'agent créateur le choisira) : ${sansAge.map((i) => i.id).join(', ')}`);
}

// Résumé du catalogue pour l'idéation et la fabrication : titre, genres et univers de chaque
// jeu, effectifs par genre et par univers, combinaisons genre × univers déjà couvertes.
// Identifiants entre crochets : ce sont eux qu'on écrit dans les idées et les fiches.
// Un jeu retiré est dans la liste, marqué (concept déjà fait) ; les effectifs ne comptent que les jeux publiés.
async function catalogue() {
  const tous = await lireCatalogue();
  const jeux = tous.filter((j) => !j.retire);
  const nbRetires = tous.length - jeux.length;
  const { idees } = await charger();
  const compter = (liste, cles) => {
    const m = new Map();
    for (const x of liste) for (const k of cles(x)) m.set(k, (m.get(k) || 0) + 1);
    return m;
  };
  const tousGenres = (x) => [x.genre, ...(x.genres_secondaires || [])].filter(Boolean);
  const lignes = [
    'Listes fermées (public/taxonomie.js) : aucun autre genre ni univers n\'est permis.',
    '',
    `Catalogue : ${jeux.length} jeu(x) publié(s)${nbRetires ? ` et ${nbRetires} retiré(s) du site, marqué(s) « retiré » : concepts déjà faits, à ne pas reproposer` : ''} — titre | genre principal (+ secondaires) | univers`,
  ];
  for (const j of tous) {
    const sec = j.genres_secondaires.length ? ` (+ ${j.genres_secondaires.join(', ')})` : '';
    const multi = j.multijoueur ? ` | multijoueur au tour par tour, ${j.places ?? '?'} places`
      : j.temps_reel ? ` | multijoueur en temps réel${j.places ? `, ${j.places} places` : ''}` : '';
    lignes.push(`- ${j.titre} | ${j.genre || 'sans genre'}${sec} | ${j.univers.join(', ') || 'sans univers'}${multi}${j.retire ? ' | retiré' : ''}`);
  }
  // Jeux multijoueurs : publiés (au tour par tour, docs/multijoueur.md ; en temps réel, docs/cadrage-temps-reel.md) et prévus.
  const titres = (l) => (l.length ? ` (${l.map((x) => x.titre).join(' ; ')})` : '');
  const trJeux = jeux.filter((j) => j.temps_reel), tourJeux = jeux.filter((j) => j.multijoueur), trIdees = idees.filter(estTempsReel);
  lignes.push('', `Jeux multijoueurs en temps réel : ${trJeux.length} publié(s)${titres(trJeux)}, ${trIdees.length} idée(s) prévue(s)${titres(trIdees)}.`);
  lignes.push(`Jeux multijoueurs au tour par tour (plus proposés par la boucle) : ${tourJeux.length} publié(s).`);

  const gJeux = compter(jeux, (j) => [j.genre]), gSec = compter(jeux, (j) => j.genres_secondaires), gIdees = compter(idees, (i) => [i.genre]);
  lignes.push('', 'Genres [identifiant] — jeux publiés en genre principal / en genre secondaire / idées déjà prévues (idees.json) :');
  for (const g of GENRES) lignes.push(`- ${g.libelle} [${g.id}] : ${gJeux.get(g.id) || 0} / ${gSec.get(g.id) || 0} / ${gIdees.get(g.id) || 0}`);

  const uJeux = compter(jeux, (j) => j.univers), uIdees = compter(idees, (i) => i.univers || []);
  lignes.push('', 'Univers [identifiant] (vide = puce grisée « Bientôt » sur l\'accueil) — jeux publiés / idées prévues :');
  for (const u of UNIVERS) lignes.push(`- ${u.libelle} [${u.id}] : ${uJeux.get(u.id) || 0} / ${uIdees.get(u.id) || 0}`);

  // Âges conseillés (« ages » des fiches ; idées : champ "ages" ou phrase de la description).
  const aJeux = compter(jeux, (j) => (j.ages ? [j.ages] : [])), aIdees = compter(idees, (i) => [ageDeIdee(i)].filter(Boolean));
  const ages = [...new Set([...aJeux.keys(), ...aIdees.keys()])].sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  lignes.push('', 'Âges conseillés — jeux publiés / idées prévues :');
  lignes.push(ages.map((a) => `${a} (${aJeux.get(a) || 0}/${aIdees.get(a) || 0})`).join(' ; ') || '(aucun)');

  // Combinaisons genre × univers (tous les genres d'un jeu ou d'une idée, principal et secondaires).
  const paires = (x) => tousGenres(x).flatMap((g) => (x.univers || []).map((u) => `${g} × ${u}`));
  const cJeux = compter(jeux, paires), cIdees = compter(idees, paires);
  const couvertes = [...new Set([...cJeux.keys(), ...cIdees.keys()])].sort((a, b) => a.localeCompare(b, 'fr'));
  lignes.push('', `Combinaisons genre × univers déjà couvertes (${couvertes.length} sur ${GENRES.length * UNIVERS.length}) — jeux / idées prévues ; toutes les autres sont libres :`);
  lignes.push(couvertes.map((c) => `${c} (${cJeux.get(c) || 0}/${cIdees.get(c) || 0})`).join(' ; ') || '(aucune)');
  const vides = (liste, a, b) => liste.filter((x) => !(a.get(x.id) || 0) && !(b.get(x.id) || 0)).map((x) => x.id);
  lignes.push('', `Genres sans aucun jeu ni idée : ${vides(GENRES, compter(jeux, tousGenres), compter(idees, tousGenres)).join(', ') || '(aucun)'}`);
  lignes.push(`Univers sans aucun jeu ni idée : ${vides(UNIVERS, uJeux, uIdees).join(', ') || '(aucun)'}`);
  console.log(lignes.join('\n'));
}

async function titresArchive() {
  const { archive } = await charger();
  console.log(`Idées déjà réalisées : ${archive.length}`);
  for (const i of archive) console.log(`- ${i.titre}`);
}

// Mémoire des refus, pour l'idéation et le jury : titre, accroche et raison, les plus récents d'abord.
async function listerEcartees() {
  const ecartees = await chargerEcartees();
  const quoi = { jury: 'écartée par le jury', verification: 'jeu fabriqué puis abandonné', essais: 'jeux refusés plusieurs fois' };
  console.log(`Idées écartées : ${ecartees.length} (à ne pas reproposer, même sous un autre titre ou un autre décor)`);
  for (const e of ecartees.slice(-ECARTEES_LUES).reverse()) {
    console.log(`- ${e.titre}${e.accroche ? ` : ${uneLigne(e.accroche, 140)}` : ''} [${quoi[e.etape] || e.etape}${typeof e.note === 'number' ? `, ${e.note}/10` : ''} : ${uneLigne(e.motif, 160)}]`);
  }
}

// Concepts à proposer cette nuit, par catégorie : de quoi regarnir la réserve, le jury n'en retenant qu'une partie.
// Une idée de l'agent pas encore notée par ce jury ne compte pas : le premier essai (décembre 2026) a recalé les six de la file.
// k multijoueurs, 13+ et inspirés par nuit : 0 ferme la catégorie (ados null : pas de quota, l'agent varie les âges).
async function besoins(args) {
  const { idees } = await charger();
  const libres = choisissables(idees).filter((i) => !horsSaison(i));
  const multi = Math.max(0, parseInt(optionMulti(args), 10) || 0), ados = optionAdos(args), tendances = optionTendances(args);
  const ouverte = { ados: ados > 0, solo: true, multi: multi > 0 };
  const proposer = {};
  for (const c of Object.keys(CATEGORIES)) {
    const retenues = libres.filter((i) => categorie(i) === c && (c !== 'multi' || multiDeLaBoucle(i)) && (duProprietaire(i) || (i.jury || 0) >= JURY_VERSION)).length;
    const manquent = ouverte[c] ? Math.max(0, RESERVE - retenues) : 0;
    proposer[c] = manquent ? Math.min(6, 2 * manquent + 2) : 0;
  }
  // Tout est à regarnir : 5 par catégorie au plus, un lot trop long est moins travaillé.
  if (Object.values(proposer).every((n) => n > 5)) for (const c of Object.keys(proposer)) proposer[c] = 5;
  const inspirees = Math.max(0, multiVisees(tendances) - libres.filter((i) => enVue(i)).length);
  const total = proposer.ados + proposer.solo + proposer.multi;
  console.log(`total=${total}\nados=${proposer.ados}\nsolo=${proposer.solo}\nmulti=${proposer.multi}\ntendances=${total ? Math.min(inspirees, 3) : 0}`);
}

async function manque() {
  const { idees } = await charger();
  console.log(Math.max(0, IDEES_VISEES - choisissables(idees).length));
}

async function manqueMulti(k) {
  const { idees } = await charger();
  console.log(Math.max(0, multiVisees(k) - choisissables(idees).filter(multiDeLaBoucle).length));
}

async function manqueAdos(k) {
  const { idees } = await charger();
  console.log(Math.max(0, multiVisees(k) - choisissables(idees).filter(estAdos).length));
}

async function manqueTendances(k) {
  const { idees } = await charger();
  console.log(Math.max(0, multiVisees(k) - choisissables(idees).filter((i) => enVue(i)).length));
}

// Idées proposées par l'agent d'idéation : contrôlées une à une, ajoutées jusqu'à 15 en attente.
// ados : jeux 13+ par passage (null : aucun quota ; 0 : idées 13+ refusées).
// tendances : idées inspirées par passage (0 : refusées) ; "inspiration" déjà contrôlée par
// scripts/inspirations.mjs controler-idees (étape a), "pour_le" calculé ici.
async function ajouter(fichier, k = 0, ados = null, tendances = 0) {
  if (!fichier) throw new Error('fichier des idées proposées manquant : node scripts/idees.mjs ajouter <fichier>');
  const { idees, archive } = await charger();
  let propositions;
  try { propositions = JSON.parse((await readFile(fichier, 'utf8')).replace(/^﻿/, '')); }
  catch (e) { throw new Error(`${fichier} illisible : ${e.message}`); }
  if (!Array.isArray(propositions)) propositions = Array.isArray(propositions?.idees) ? propositions.idees : [];

  const jeux = await lireCatalogue();
  const titresPris = new Set([...jeux.map((j) => j.titre), ...idees.map((i) => i.titre), ...archive.map((i) => i.titre)].map(cle));
  const ecartees = await chargerEcartees();
  const titresEcartes = new Set(ecartees.map((e) => cle(e.titre)));
  const ids = new Set([...idees, ...archive].map((i) => i.id));
  let place = Math.max(0, IDEES_VISEES - choisissables(idees).length);
  // Idées multijoueurs : accueillies même file pleine, jusqu'à multiVisees(k) en attente.
  let placeMulti = Math.max(0, multiVisees(k) - choisissables(idees).filter(multiDeLaBoucle).length);
  // Idées 13+ : de même, jusqu'à multiVisees(ados) en attente.
  let placeAdos = Math.max(0, multiVisees(ados) - choisissables(idees).filter(estAdos).length);
  // Idées inspirées : de même, jusqu'à multiVisees(tendances) en vue.
  let placeTendances = Math.max(0, multiVisees(tendances) - choisissables(idees).filter((i) => enVue(i)).length);
  const jour = aujourdhui();
  let ajoutees = 0;

  for (const p of propositions) {
    const titre = sansArticle(uneLigne(p?.titre, 80), 'fr');
    const description = uneLigne(p?.description, 2000);
    // Identifiants (ou libellés) des listes fermées ; une valeur inconnue refuse l'idée entière.
    const genre = identifiant(p?.genre, GENRES);
    const secondairesBruts = nettoyerListe(p?.genres_secondaires);
    const universBruts = nettoyerListe(p?.univers);
    const genres_secondaires = secondairesBruts.map((g) => identifiant(g, GENRES));
    const univers = universBruts.map((u) => identifiant(u, UNIVERS));
    const classement = problemesClassementIdee({ genre, genres_secondaires, univers }, { universObligatoire: true });
    // Âge : champ "ages" (« 6+ »), sinon la phrase « Âge conseillé : 6+. » de la description.
    const ageDonne = (typeof p?.ages === 'string' && p.ages.trim() !== '') || typeof p?.ages === 'number';
    const ages = ageDonne ? normaliserAge(p.ages) : ageDeIdee({ description });
    const multijoueur = p?.multijoueur === true;
    const tempsReel = p?.temps_reel === true;
    const places = p?.places === undefined || p?.places === null || p?.places === '' ? undefined : Number(p.places);
    const ados13 = pourAdos(ages);
    // Saison ou tendance : fête du calendrier (une idée par fête, pas deux jeux de la même fête dans
    // l'année) ou recherche Google (une idée par recherche) ; "pour_le" calculé ici, jamais par l'agent.
    const inspiration = p?.inspiration === undefined || p?.inspiration === null || p?.inspiration === '' ? '' : String(p.inspiration).trim().toLowerCase();
    const memeInspiration = (x) => inspirationDe(x) === inspiration;
    let pour_le = '';
    let refusInspiration = '';
    if (inspiration) {
      if (tendances === 0) refusInspiration = 'idée inspirée (saison ou tendance) alors que TENDANCES_BOUCLE vaut 0 ou est absente';
      else if (!INSPIRATION_VALIDE.test(inspiration)) refusInspiration = '"inspiration" : « saison:<id> » ou « tendance:<id> »';
      else if (idees.some(memeInspiration)) refusInspiration = `${inspiration} déjà prévue dans idees.json`;
      else if (inspiration.startsWith('tendance:') && jeux.some(memeInspiration)) refusInspiration = `${inspiration} : un jeu en est déjà tiré`;
      else if (inspiration.startsWith('saison:')) {
        const fete = chargerCalendrier().evenements.find((e) => `saison:${e.id}` === inspiration);
        const jeuRecent = fete ? jeuRecentDeLaFete(jeux, inspiration, jour) : '';
        pour_le = fete ? prochaineFete(fete, jour, fenetre()) : '';
        if (!fete) refusInspiration = `${inspiration} absente de calendrier-saisons.json`;
        else if (jeuRecent) refusInspiration = `un jeu de cette fête est déjà publié cette année (${jeuRecent})`;
        else if (!pour_le) refusInspiration = `${inspiration} : fête passée, sans date à venir`;
      } else pour_le = ajouterJours(jour, FRAICHEUR_TENDANCE);
    }
    const note = JURY && typeof p?.note === 'number' ? p.note : undefined;
    const promesse = Object.fromEntries(['accroche', 'premieres_secondes', 'relance', 'visuel', ...(note !== undefined ? ['avis'] : [])]
      .map((k) => [k, uneLigne(p?.[k], k === 'avis' ? LONGUEUR_AVIS : LONGUEUR_PROMESSE)]).filter(([, v]) => v));
    let refus = '';
    if (JURY && !(note >= SEUIL_NOTE && note <= 10)) refus = 'note du jury absente ou sous le seuil';
    else if (ados13 && ados === 0) refus = 'idée 13+ alors que ADOS_BOUCLE vaut 0';
    else if (refusInspiration) refus = refusInspiration;
    // Avec le jury : toute idée retenue entre, puis les moins bien notées sortent (concours permanent, plus bas).
    else if (!JURY && place === 0 && !(multijoueur && placeMulti > 0) && !(ados13 && placeAdos > 0) && !(inspiration && placeTendances > 0)) refus = `déjà ${IDEES_VISEES} idées en attente`;
    else if (p?.multijoueur !== undefined && typeof p.multijoueur !== 'boolean') refus = '"multijoueur" : true ou false';
    else if (p?.temps_reel !== undefined && typeof p.temps_reel !== 'boolean') refus = '"temps_reel" : true ou false';
    else if (tempsReel && !multijoueur) refus = '"temps_reel": true seulement avec "multijoueur": true';
    else if (multijoueur && !tempsReel) refus = 'idée multijoueur au tour par tour : les jeux multijoueurs de la boucle sont en temps réel ("temps_reel": true, docs/cadrage-temps-reel.md)';
    else if (places !== undefined && !(multijoueur && placesValides(places, tempsReel))) refus = `"places" : nombre entier de ${PLACES_MIN} à ${tempsReel ? PLACES_MAX_TR : PLACES_MAX}, pour une idée multijoueur`;
    else if (titre.length < 2) refus = 'titre manquant';
    else if (titresPris.has(cle(titre))) refus = 'titre déjà pris (jeu publié ou idée)';
    else if (titresEcartes.has(cle(titre))) refus = 'idée déjà écartée (idees-ecartees.json)';
    else if (description.length < 80) refus = 'description trop courte (80 caractères au moins)';
    else if (!genre) refus = `genre hors liste (« ${uneLigne(p?.genre, 40)} ») : aucun nouveau genre n'est permis`;
    else if (genres_secondaires.includes('')) refus = `genre secondaire hors liste (${secondairesBruts.join(', ')}) : aucun nouveau genre n'est permis`;
    else if (univers.includes('')) refus = `univers hors liste (${universBruts.join(', ')}) : aucun nouvel univers n'est permis`;
    else if (classement.length) refus = classement.join(' ; ');
    else if (ageDonne && !ages) refus = `âge illisible (« ${uneLigne(String(p.ages), 10)} ») : format « 6+ »`;
    if (refus) { console.log(`Refusée : ${titre || '(sans titre)'} — ${refus}`); continue; }

    const id = idUnique(slug(titre), ids);
    idees.push({
      id, titre, description, genre, genres_secondaires, univers, ...(ages ? { ages } : {}),
      ...(multijoueur ? { multijoueur: true, ...(tempsReel ? { temps_reel: true } : {}), ...(places !== undefined ? { places } : {}) } : {}),
      ...(inspiration ? { inspiration, pour_le } : {}),
      ...promesse, ...(note !== undefined ? { note, jury: JURY_VERSION } : {}),
      source: 'agent', date_ajout: jour, statut: 'en_attente', jeu_id: null,
    });
    ids.add(id); titresPris.add(cle(titre)); ajoutees++;
    place = Math.max(0, place - 1);
    if (multijoueur) placeMulti = Math.max(0, placeMulti - 1);
    if (ados13) placeAdos = Math.max(0, placeAdos - 1);
    if (inspiration) placeTendances = Math.max(0, placeTendances - 1);
    const sec = genres_secondaires.length ? ` + ${genres_secondaires.join(', ')}` : '';
    const multi = multijoueur ? ` ; multijoueur${tempsReel ? ' en temps réel' : ''}${places !== undefined ? `, ${places} places` : ''}` : '';
    const insp = inspiration ? ` ; ${inspiration}, pour le ${pour_le}` : '';
    console.log(`Ajoutée : ${titre} (${genre}${sec} ; ${univers.join(', ')} ; âge ${ages || 'non précisé'}${multi}${insp})`);
  }
  // Concours permanent : RESERVE_MAX idées de l'agent au plus par catégorie, les mieux notées. Une idée de saison ou
  // d'actualité encore utile n'est pas comptée : elle a sa date.
  let restent = idees;
  if (JURY) {
    for (const c of Object.keys(CATEGORIES)) {
      const enTrop = choisissables(restent).filter((i) => !duProprietaire(i) && categorie(i) === c && !enVue(i, jour) && !horsSaison(i, jour))
        .sort((a, b) => b.note - a.note).slice(RESERVE_MAX);
      for (const i of enTrop) {
        ecarter(ecartees, i, 'jury', `Bonne idée, dépassée par ${RESERVE_MAX} meilleures dans la réserve (${CATEGORIES[c]}).`);
        console.log(`Sortie de la réserve (${CATEGORIES[c]}, ${i.note}/10) : ${i.titre}`);
      }
      restent = restent.filter((i) => !enTrop.includes(i));
    }
    await ecrireEcartees(ecartees);
  }
  await ecrire(FICHIER_IDEES, restent);
  console.log(`${ajoutees} idée(s) ajoutée(s) ; ${choisissables(restent).length} en attente.`);
}

// Idée du formulaire « Nouvelle idée de jeu » (idee-jeu.yml). Écrit le résultat en JSON.
async function ajouterHumain() {
  const { idees, archive } = await charger();
  const env = process.env;
  const titre = sansArticle(uneLigne(env.TITRE, 60), 'fr');
  let principe = uneLigne(env.PRINCIPE, 1500).replace(/[\s.]+$/, '');
  // Le formulaire donne les libellés (« Puzzle et logique ») ; les identifiants sont aussi acceptés.
  const genre = identifiant(env.GENRE, GENRES);
  const ages = normaliserAge(uneLigne(env.AGE, 6));
  const universBruts = nettoyerListe(String(env.UNIVERS || '').split(/[,;]/));
  const univers = universBruts.map((u) => identifiant(u, UNIVERS));
  // Compétences suggérées (facultatives) : une indication pour l'agent créateur, qui rédige
  // lui-même le champ "competences" de la fiche d'après le jeu fini.
  const competences = uneLigne(env.COMPETENCES, 200).replace(/[\s.,;:]+$/, '');
  const priorite = /^(1|oui|true)$/i.test(String(env.PRIORITE || '').trim());
  const repondre = (r) => console.log(JSON.stringify(r));

  if (titre.length < 2 || principe.length < 5 || !genre || !ages) {
    return repondre({ resultat: 'invalide', message: 'titre, principe, genre ou âge manquant' });
  }
  if (univers.includes('')) {
    return repondre({ resultat: 'invalide', message: `univers inconnu (${universBruts.join(', ')}) : choisis dans la liste du formulaire` });
  }
  const classement = problemesClassementIdee({ genre, univers });
  if (classement.length) {
    return repondre({ resultat: 'invalide', message: `${classement.join(' ; ')} (${UNIVERS_MAX} univers au plus)` });
  }
  if ([...idees, ...archive].some((i) => cle(i.titre) === cle(titre))) {
    return repondre({ resultat: 'doublon', message: `« ${titre} » est déjà dans les idées` });
  }
  if ((await lireCatalogue()).some((j) => cle(j.titre) === cle(titre))) {
    return repondre({ resultat: 'doublon', message: `un jeu « ${titre} » existe déjà sur le site` });
  }

  principe = principe.charAt(0).toUpperCase() + principe.slice(1);
  // L'âge est rangé dans "ages" et rappelé en fin de description, comme dans les idées plus anciennes.
  const description = [
    `${principe}${/[!?]$/.test(principe) ? '' : '.'}`,
    competences && `Compétences travaillées : ${competences}.`,
    `Âge conseillé : ${ages}.`,
  ].filter(Boolean).join(' ');
  const idee = {
    id: idUnique(slug(titre), new Set([...idees, ...archive].map((i) => i.id))),
    titre, description, genre, univers, ages, source: 'humain', date_ajout: aujourdhui(), statut: 'en_attente', jeu_id: null,
  };
  // Priorité : en tête de la file, donc fabriquée au prochain passage. Sinon : à la fin.
  if (priorite) idees.unshift(idee); else idees.push(idee);
  await ecrire(FICHIER_IDEES, idees);
  const avant = ordreDeFabrication(idees).findIndex((i) => i.id === idee.id);
  repondre({
    resultat: 'ajoutee', id: idee.id, titre, description, genre, univers, ages, competences, avant,
    genreLibelle: libelleGenre(genre), universLibelles: univers.map(libelleUnivers),
  });
}

// Idées de la page privée /idees : issues ouvertes « idee-perso », lues par boucle-de-nuit.yml (étape b).
// Une issue déjà importée (champ "issue" dans idees.json ou l'archive) est ignorée : elle reste ouverte
// jusqu'à l'ouverture de la pull request de son jeu.
async function importerPerso(fichier) {
  if (!fichier) throw new Error('fichier des issues manquant : node scripts/idees.mjs importer-perso <fichier>');
  const { idees, archive } = await charger();
  let issues;
  try { issues = JSON.parse((await readFile(fichier, 'utf8')).replace(/^﻿/, '')); }
  catch (e) { throw new Error(`${fichier} illisible : ${e.message}`); }
  if (!Array.isArray(issues)) issues = [];

  const dejaImportees = new Set([...idees, ...archive].filter(estPerso).map((i) => i.issue));
  const ids = new Set([...idees, ...archive].map((i) => i.id));
  let ajoutees = 0;
  for (const p of issues) {
    const issue = Number(p?.issue);
    if (!Number.isInteger(issue) || issue <= 0 || dejaImportees.has(issue)) continue;
    const titre = sansArticle(uneLigne(String(p?.titre ?? '').replace(/^\s*idée\s*:\s*/i, ''), 80), 'fr');
    // Identifiant de public/taxonomie.js (le libellé est aussi accepté).
    const genre = identifiant(p?.genre, GENRES);
    let description = uneLigne(p?.description, 2000);
    if (titre.length < 2) { console.log(`Issue #${issue} ignorée : titre manquant`); continue; }
    if (!genre) { console.log(`Issue #${issue} ignorée : genre hors liste (« ${uneLigne(p?.genre, 40)} »)`); continue; }

    // Âge et univers (rubriques « ### Âge » et « ### Univers », contrôlées par functions/api/idees.js) :
    // absents des issues plus anciennes. Une valeur illisible est écartée sans perdre l'idée :
    // l'agent créateur choisit alors lui-même.
    let ages = normaliserAge(p?.ages);
    if (!ages && p?.ages !== undefined && p?.ages !== null && String(p.ages).trim() !== '') {
      console.log(`Issue #${issue} : âge illisible (« ${uneLigne(String(p.ages), 10)} ») écarté`);
    }
    if (!ages) ages = ageDeIdee({ description });
    const donnes = universDonnes(p?.univers);
    let univers = donnes.univers;
    if (univers.includes('') || problemesClassementIdee({ genre, univers }).length) {
      console.log(`Issue #${issue} : univers écartés (${donnes.bruts.join(', ')}) : ${UNIVERS_MAX} au plus, dans la liste de public/taxonomie.js`);
      univers = [];
    }
    // Description facultative sur la page : à défaut, le titre guide l'agent créateur.
    if (description.length < 10) description = `Idée de jeu : ${titre}.`;

    // Univers vides : l'agent créateur les choisit (comme pour une idée du formulaire sans univers).
    const id = idUnique(slug(titre), ids);
    idees.push({
      id, titre, description, genre, univers, ...(ages ? { ages } : {}),
      source: 'humain', date_ajout: aujourdhui(), statut: 'en_attente', jeu_id: null, issue,
    });
    ids.add(id); dejaImportees.add(issue); ajoutees++;
    console.log(`Idée perso ajoutée (issue #${issue}) : ${titre} (${genre} ; ${univers.join(', ') || 'univers au choix de l\'agent'} ; âge ${ages || 'au choix de l\'agent'})`);
  }
  await ecrire(FICHIER_IDEES, idees);
  console.log(`${ajoutees} idée(s) perso ajoutée(s).`);
}

// Choix des idées à fabriquer : statut "en_cours". Seule sortie standard : la liste en JSON.
async function choisir(n, args = []) {
  const nombre = Math.max(0, Math.min(CHOIX_MAX, parseInt(n, 10) || 0));
  const i = args.indexOf('--multi');
  // --alterne : la place tout public est multijoueur une nuit sur deux ; l'autre nuit, les idées multijoueurs
  // ne servent qu'à compléter.
  const alterne = args.includes('--alterne');
  const voulus = i >= 0 && !(alterne && !nuitMulti()) ? Math.max(0, Math.min(nombre, parseInt(args[i + 1], 10) || 0)) : 0;
  if (alterne) console.error(`Nuit « ${nuitMulti() ? 'multijoueur' : 'solo'} » pour le jeu tout public.`);
  const ados = optionAdos(args, nombre);   // null : aucun quota de jeux 13+
  const tendances = optionTendances(args, nombre);   // 0 : aucune idée inspirée
  const { idees } = await charger();
  // Sans --multi (MULTI_BOUCLE absente ou 0) : les idées multijoueurs attendent. Avec : celles de l'agent au tour
  // par tour attendent toujours (multiDeLaBoucle).
  // --ados 0 : les idées 13+ de l'agent attendent (celles du propriétaire passent).
  // Idée de saison hors de sa fenêtre : attend toujours. Sans --tendances : les idées inspirées actives
  // de l'agent attendent (une tendance qui n'est plus fraîche redevient une idée ordinaire).
  const ordre = ordreDeFabrication(idees)
    .filter((x) => (i >= 0 ? !estMulti(x) || multiDeLaBoucle(x) : !estMulti(x)) && !(ados === 0 && estAdos(x) && !duProprietaire(x))
      && !horsSaison(x) && !(tendances === 0 && estInspiree(x) && !duProprietaire(x)));
  const pris = new Set();
  const nbMulti = () => [...pris].filter(estMulti).length;
  const nbAdos = () => [...pris].filter(estAdos).length;
  const nbInspirees = () => [...pris].filter((x) => estInspiree(x)).length;
  // Une idée 13+ de l'agent n'entre dans les quotas que s'il reste de la place dans celui des jeux 13+.
  const adosPermis = (x) => ados === null || !estAdos(x) || duProprietaire(x) || nbAdos() < ados;
  // De même, une idée inspirée de l'agent, dans celui des saisons et tendances.
  const inspireePermise = (x) => !estInspiree(x) || duProprietaire(x) || nbInspirees() < tendances;
  // Prend, dans l'ordre de fabrication, au plus max idées qui passent le filtre (n au total).
  const prendre = (filtre, max) => {
    for (const x of ordre) {
      if (pris.size >= nombre || max <= 0) return;
      if (!pris.has(x) && filtre(x)) { pris.add(x); max--; }
    }
  };
  // 0. Idées du propriétaire (perso, puis humaines) d'abord, quels que soient les quotas ;
  //    elles comptent dans les quotas, qui se remplissent ensuite sur les places restantes.
  prendre(duProprietaire, nombre);
  prendre((x) => estMulti(x) && adosPermis(x) && inspireePermise(x), voulus - nbMulti());                       // 1. multijoueurs
  if (ados !== null) prendre((x) => !estMulti(x) && estAdos(x) && adosPermis(x) && inspireePermise(x), ados - nbAdos());   // 2. 13+
  prendre((x) => !estMulti(x) && estInspiree(x) && adosPermis(x) && inspireePermise(x), tendances - nbInspirees());  // 3. saisons et tendances
  prendre((x) => !estMulti(x) && (ados === null || !estAdos(x) || duProprietaire(x))
    && (!estInspiree(x) || duProprietaire(x)), nombre);                                                        // 4. autres
  // 5. S'il manque des idées d'un type, les autres complètent (multijoueurs ou inspirées en plus du quota ;
  //    jamais plus de 13+ que demandé : une place vide vaut mieux qu'un deuxième jeu pour adolescents).
  prendre(adosPermis, nombre);
  const choix = ordre.filter((x) => pris.has(x));
  for (const x of choix) x.statut = 'en_cours';
  await ecrire(FICHIER_IDEES, idees);
  for (const x of choix) console.error(`Choisie : ${x.titre} (${x.source}${estMulti(x) ? `, multijoueur${estTempsReel(x) ? ' en temps réel' : ''}` : ''}${estAdos(x) ? ', 13+' : ''}${estInspiree(x) ? `, ${x.inspiration}` : ''})`);
  if (!choix.length) console.error('Aucune idée choisie.');
  // "ages" : toujours présent, « 6+ » ou "" (idée sans âge : l'agent créateur le choisit) ; il va
  // jusqu'à l'agent et à l'étape « Fiche du jeu ».
  // "issue" (idées perso) : la tâche de fabrication ferme l'issue une fois la pull request ouverte.
  // "multijoueur", "temps_reel" et "places" toujours présents (false / null pour un jeu solo) : l'étape de
  // fabrication s'en sert pour donner les consignes multijoueurs (docs/multijoueur.md, ou
  // docs/cadrage-temps-reel.md en temps réel).
  // "inspiration" (recopiée dans game.json) et "saison" (rappel pour l'agent créateur) : "" sans inspiration.
  console.log(JSON.stringify(choix.map((x) => ({
    id: x.id, titre: x.titre, description: x.description, genre: x.genre,
    genres_secondaires: x.genres_secondaires || [], univers: x.univers || [], ages: ageDeIdee(x),
    multijoueur: estMulti(x), temps_reel: estTempsReel(x),
    places: estMulti(x) && placesValides(x.places, estTempsReel(x)) ? x.places : null,
    inspiration: inspirationDe(x), saison: estSaison(x) ? libelleSaison(x) : '',
    accroche: x.accroche || '', premieres_secondes: x.premieres_secondes || '', relance: x.relance || '', visuel: x.visuel || '', avis: x.avis || '',
    ...(estPerso(x) ? { issue: x.issue } : {}),
  }))));
}

async function reconcilier(args) {
  const liste = (nom) => {
    const i = args.indexOf(nom);
    const valeur = i >= 0 ? args[i + 1] : '';
    return new Set(valeur && !valeur.startsWith('--') ? valeur.split(',').map((s) => s.trim()).filter(Boolean) : []);
  };
  const ouvertes = liste('--ouvertes'), echecs = liste('--echecs');
  const { idees, archive } = await charger();
  const ecartees = await chargerEcartees();
  // Jeux encore moyens après leur correction : { id → raison }.
  const kRatees = args.indexOf('--ratees');
  const brutes = kRatees >= 0 ? lireJsonFacultatif(args[kRatees + 1], 'jeux ratés') : null;
  const ratees = new Map((Array.isArray(brutes) ? brutes : []).filter((x) => typeof x?.id === 'string').map((x) => [x.id, uneLigne(x.motif, 300)]));

  // Jeux publiés sur main, par idée (champ "idee" de game.json).
  const publies = new Map();
  for (const j of await lireCatalogue()) if (j.idee && !publies.has(j.idee)) publies.set(j.idee, j);

  const restent = [];
  for (const i of idees) {
    if (publies.has(i.id)) {
      // L'archive garde le classement réel du jeu et son âge (choisis par l'agent si l'idée n'en avait pas).
      const jeu = publies.get(i.id);
      archive.push({
        ...i, genre: jeu.genre || i.genre, genres_secondaires: jeu.genres_secondaires,
        univers: jeu.univers.length ? jeu.univers : i.univers, ages: jeu.ages || i.ages,
        statut: 'faite', jeu_id: jeu.id, essais: undefined,
      });
      console.log(`Faite : ${i.titre} → ${jeu.id}`);
      continue;
    }
    if (i.statut === 'en_cours' && !ouvertes.has(i.id)) {
      if (ratees.has(i.id) && !duProprietaire(i)) {
        ecarter(ecartees, i, 'verification', ratees.get(i.id) || 'Jeu encore moyen après sa correction.');
        console.log(`Jeu abandonné, idée retirée : ${i.titre}`);
        continue;
      }
      i.statut = 'en_attente';
      if (echecs.has(i.id) || ratees.has(i.id)) {
        i.essais = (i.essais || 0) + 1;
        console.log(`Jeu refusé (${i.essais} sur ${ESSAIS_MAX}) : ${i.titre}${i.essais >= ESSAIS_MAX ? ' — idée mise de côté' : ' — remise en attente'}`);
      } else {
        console.log(`Remise en attente (aucune pull request ouverte) : ${i.titre}`);
      }
    }
    // Idée de l'agent recalée (note sous le seuil) ou refusée trop souvent : elle quitte la file, avec la raison.
    if (i.statut === 'en_attente' && !duProprietaire(i)) {
      if ((i.essais || 0) >= ESSAIS_MAX) {
        ecarter(ecartees, i, 'essais', `${i.essais} jeux fabriqués, tous refusés par les contrôles.`);
        console.log(`Retirée de la file (${i.essais} jeux refusés) : ${i.titre}`);
        continue;
      }
      if (JURY && typeof i.note === 'number' && i.note < SEUIL_NOTE) {
        ecarter(ecartees, i, 'jury', i.avis || `Note de ${i.note}/10, sous le seuil de ${SEUIL_NOTE}.`);
        console.log(`Retirée de la file (${i.note}/10) : ${i.titre}`);
        continue;
      }
    }
    // Idée de saison dont la fenêtre est passée sans jeu : elle attend la fête de l'année suivante.
    // Fête retirée du calendrier (ou sans date à venir) : l'idée devient ordinaire.
    if (i.statut === 'en_attente' && estSaison(i) && DATE_VALIDE.test(i.pour_le || '') && aujourdhui() > ajouterJours(i.pour_le, -fenetre().fin)) {
      const fete = feteDe(i);
      const suivante = fete ? prochaineFete(fete, aujourdhui(), fenetre()) : '';
      if (suivante) {
        i.pour_le = suivante;
        console.log(`Fête passée, reportée au ${suivante} : ${i.titre}`);
      } else {
        delete i.inspiration;
        delete i.pour_le;
        console.log(`Fête absente du calendrier (ou sans date à venir), idée devenue ordinaire : ${i.titre}`);
      }
    }
    restent.push(i);
  }
  await ecrire(FICHIER_IDEES, restent);
  await ecrire(FICHIER_ARCHIVE, archive);
  await ecrireEcartees(ecartees);
}

// Entrée du catalogue construit (public/catalog.json) : genre et univers présents et dans les
// listes fermées, et ceux de l'idée (genre ; univers, genres secondaires et âge si l'idée en
// donne : champ "ages" ou, en repli, « Âge conseillé : 6+ » de sa description).
// Erreurs au format de validate-games.mjs (« ERREUR : … »).
async function controler(jeuId) {
  if (!jeuId) throw new Error('id du jeu manquant : node scripts/idees.mjs controler <jeu-id>');
  if (!existsSync(CATALOGUE_CONSTRUIT)) throw new Error('public/catalog.json absent : lancer d\'abord node scripts/build-catalog.mjs');
  const erreurs = [];
  const entree = (JSON.parse(await readFile(CATALOGUE_CONSTRUIT, 'utf8')).games || []).find((g) => g.id === jeuId);
  let fiche = {};
  try { fiche = JSON.parse((await readFile(path.join(DOSSIER_JEUX, jeuId, 'game.json'), 'utf8')).replace(/^﻿/, '')); }
  catch { erreurs.push(`games/${jeuId}/game.json illisible`); }

  if (!entree) erreurs.push('catalogue : le jeu est absent du catalogue construit');
  else {
    if (!IDS_GENRES.includes(entree.genre)) erreurs.push('catalogue : genre absent ou hors liste (public/taxonomie.js)');
    if (!entree.univers?.length) erreurs.push('catalogue : aucun univers valide (public/taxonomie.js)');
    if (!memesListes(entree.univers, fiche.univers) || !memesListes(entree.genres_secondaires, fiche.genres_secondaires || [])) {
      erreurs.push('catalogue : des genres ou univers de game.json ont été écartés (hors liste ou en trop)');
    }
  }
  const { idees } = await charger();
  const idee = idees.find((i) => i.id === fiche.idee);
  if (!idee) erreurs.push(`game.json : "idee" (${JSON.stringify(fiche.idee ?? null)}) ne correspond à aucune idée de idees.json`);
  else {
    if (fiche.genre !== idee.genre) erreurs.push(`game.json : "genre" doit être celui de l'idée (« ${idee.genre} »)`);
    if (idee.univers?.length && !memesListes(fiche.univers, idee.univers)) erreurs.push(`game.json : "univers" doivent être ceux de l'idée (${idee.univers.join(', ')})`);
    if (idee.genres_secondaires?.length && !memesListes(fiche.genres_secondaires, idee.genres_secondaires)) {
      erreurs.push(`game.json : "genres_secondaires" doivent être ceux de l'idée (${idee.genres_secondaires.join(', ')})`);
    }
    const age = ageDeIdee(idee);
    if (age && fiche.ages !== age) erreurs.push(`game.json : "ages" doit être celui de l'idée (« ${age} »)`);
    // Multijoueur : le jeu l'est si et seulement si son idée l'est, et du même type. Au tour par tour :
    // "multijoueur": true (docs/multijoueur.md) ; en temps réel : "temps_reel": true, sans "multijoueur"
    // (docs/cadrage-temps-reel.md, section 3 ; le catalogue ajoute "multijoueur" de lui-même).
    if (estTempsReel(idee)) {
      if (fiche.temps_reel !== true) erreurs.push('game.json : l\'idée est un jeu multijoueur en temps réel : "temps_reel": true et "places" attendus, sans "multijoueur" (docs/cadrage-temps-reel.md)');
      if (fiche.multijoueur !== undefined) erreurs.push('game.json : un jeu en temps réel n\'a pas de champ "multijoueur" (le catalogue l\'ajoute de lui-même)');
    } else if (estMulti(idee)) {
      if (fiche.multijoueur !== true) erreurs.push('game.json : l\'idée est un jeu multijoueur au tour par tour : "multijoueur": true et "places" attendus (docs/multijoueur.md)');
      if (fiche.temps_reel === true) erreurs.push('game.json : "temps_reel": true alors que l\'idée est un jeu au tour par tour');
    } else {
      if (fiche.multijoueur === true) erreurs.push('game.json : "multijoueur": true alors que l\'idée est un jeu solo');
      if (fiche.temps_reel === true) erreurs.push('game.json : "temps_reel": true alors que l\'idée est un jeu solo');
    }
    if (estMulti(idee) && idee.places !== undefined && fiche.places !== idee.places) erreurs.push(`game.json : "places" doit être celui de l'idée (${idee.places})`);
    // Saison ou tendance (scripts/inspirations.mjs) : recopiée de l'idée, pour l'onglet « Stats » de /idees.
    if ((fiche.inspiration ?? '') !== inspirationDe(idee)) {
      erreurs.push(inspirationDe(idee) ? `game.json : "inspiration" doit être celle de l'idée (« ${idee.inspiration} »)` : 'game.json : "inspiration" alors que l\'idée n\'en a pas');
    }
  }
  for (const e of erreurs) console.log(`    ERREUR : ${e}`);
  if (!erreurs.length) {
    const sec = entree.genres_secondaires.length ? ` (+ ${entree.genres_secondaires.join(', ')})` : '';
    console.log(`✓ Entrée du catalogue conforme : genre « ${entree.genre} »${sec}, univers ${entree.univers.join(', ')}, âge ${fiche.ages || 'non précisé'}`);
  }
  process.exitCode = erreurs.length ? 1 : 0;
}

// --------------------------------------------------------------------------
// Jury des idées (étape a de la boucle) et quotas sur plusieurs passages
// --------------------------------------------------------------------------

function lireJsonFacultatif(fichier, nom) {
  if (!fichier || !existsSync(fichier)) return null;
  try { return JSON.parse(readFileSync(fichier, 'utf8').replace(/^﻿/, '')); }
  catch (e) { console.error(`${nom} illisible, ignoré : ${e.message}`); return null; }
}
const propositionsDe = (v) => (Array.isArray(v) ? v : Array.isArray(v?.idees) ? v.idees : []);
const aNoter = (idees) => idees.filter((i) => i.statut === 'en_attente' && (i.essais || 0) < ESSAIS_MAX && !duProprietaire(i)
  && !(i.note !== undefined && (i.jury || 0) >= JURY_VERSION));

// Fichier lu par le jury : les nouvelles idées (ref « nouvelle-N ») et les idées de la file à (re)noter (ref = id).
async function preparerJury(fichierNouvelles, sortie) {
  if (!sortie) throw new Error('usage : node scripts/idees.mjs preparer-jury <nouvelles.json> <sortie.json>');
  const { idees } = await charger();
  const resume = (x, ref) => ({
    ref, titre: uneLigne(x?.titre, 80), accroche: uneLigne(x?.accroche, LONGUEUR_PROMESSE), premieres_secondes: uneLigne(x?.premieres_secondes, LONGUEUR_PROMESSE),
    relance: uneLigne(x?.relance, LONGUEUR_PROMESSE), visuel: uneLigne(x?.visuel, LONGUEUR_PROMESSE), description: uneLigne(x?.description, 2000), genre: uneLigne(x?.genre, 40),
    univers: nettoyerListe(x?.univers), ages: uneLigne(x?.ages, 6), multijoueur: x?.multijoueur === true,
    temps_reel: x?.multijoueur === true && x?.temps_reel === true, places: Number(x?.places) || null,
  });
  const candidats = [
    ...propositionsDe(lireJsonFacultatif(fichierNouvelles, 'nouvelles idées')).map((p, n) => resume(p, `nouvelle-${n + 1}`)),
    ...aNoter(idees).map((i) => resume(i, i.id)),
  ];
  console.log(`Idées à noter : ${candidats.length}`);
  if (!candidats.length) return;
  mkdirSync(path.dirname(path.resolve(sortie)), { recursive: true });
  writeFileSync(sortie, `${JSON.stringify({ candidats }, null, 2)}\n`);
}

// Avis d'un juge : { notes: [{ ref, <critères>, avis }], classement: [ref, …] } (une simple liste d'avis est acceptée).
// Un avis où il manque un critère est ignoré.
function lireJuge(fichier) {
  const brut = lireJsonFacultatif(fichier, `avis de ${path.basename(fichier)}`);
  const notes = new Map();
  for (const a of Array.isArray(brut) ? brut : Array.isArray(brut?.notes) ? brut.notes : []) {
    const ref = typeof a?.ref === 'string' ? a.ref : '';
    const complet = Object.keys(CRITERES).every((c) => typeof a?.[c] === 'number' && a[c] >= 0 && a[c] <= 10);
    if (!ref || notes.has(ref) || !complet) { console.log(`Avis ignoré : ${JSON.stringify(ref || '?')} (référence en double ou absente, ou critère manquant)`); continue; }
    notes.set(ref, a);
  }
  const classement = [...new Set((Array.isArray(brut?.classement) ? brut.classement : []).filter((r) => typeof r === 'string'))];
  return { nom: path.basename(fichier, '.json'), notes, classement };
}

// Réunit les juges (jamais une note écrite par l'auteur des idées). Une idée est retenue si sa moyenne atteint
// SEUIL_NOTE, si aucun critère essentiel n'est sous PLANCHER_CRITERE en moyenne, et si les juges la rangent dans la
// moitié haute de sa catégorie : les notes seules se tassent (7,5 à 8,3 en décembre 2026), le classement oblige à choisir.
async function noter(fichierNouvelles, dossier, sortieNouvelles, sortieFile, sortieEcartees) {
  if (!sortieEcartees) throw new Error('usage : node scripts/idees.mjs noter <nouvelles.json> <dossier des juges> <sortie-nouvelles.json> <sortie-file.json> <sortie-ecartees.json>');
  const { idees } = await charger();
  const juges = (existsSync(dossier) ? await readdir(dossier) : []).filter((f) => f.endsWith('.json')).sort()
    .map((f) => lireJuge(path.join(dossier, f))).filter((j) => j.notes.size);
  console.log(`Juges : ${juges.map((j) => `${j.nom} (${j.notes.size} avis)`).join(', ') || 'aucun'}`);
  const candidats = [
    ...propositionsDe(lireJsonFacultatif(fichierNouvelles, 'nouvelles idées')).map((p, n) => ({ ref: `nouvelle-${n + 1}`, nouvelle: true, idee: p })),
    ...aNoter(idees).map((i) => ({ ref: i.id, nouvelle: false, idee: i })),
  ];
  const arrondi = (n) => Math.round(n * 10) / 10;
  const juges2 = Math.min(2, juges.length);   // une idée oubliée par la plupart des juges reste sans note
  const notees = [];
  for (const c of candidats) {
    const avis = juges.map((j) => j.notes.get(c.ref)).filter(Boolean);
    if (!avis.length || avis.length < juges2) { console.log(`Sans note (${avis.length} avis) : ${uneLigne(c.idee?.titre, 80) || c.ref}`); continue; }
    const moyenne = (k) => avis.reduce((s, a) => s + a[k], 0) / avis.length;
    c.note = arrondi(Object.entries(CRITERES).reduce((s, [k, poids]) => s + moyenne(k) * poids, 0));
    c.faible = CRITERES_ESSENTIELS.find((k) => moyenne(k) < PLANCHER_CRITERE) || '';
    c.avis = uneLigne(avis.map((a) => uneLigne(a.avis, 280)).filter(Boolean).join(' / '), LONGUEUR_AVIS);
    // Rang moyen, de 0 (première) à 1 (dernière, ou oubliée dans le classement d'un juge).
    const rangs = juges.filter((j) => j.classement.length > 1)
      .map((j) => { const k = j.classement.indexOf(c.ref); return k < 0 ? 1 : k / (j.classement.length - 1); });
    c.rang = rangs.length ? rangs.reduce((s, x) => s + x, 0) / rangs.length : null;
    c.categorie = categorie(c.idee);
    notees.push(c);
  }
  for (const nom of Object.keys(CATEGORIES)) {
    const groupe = notees.filter((c) => c.categorie === nom).sort((a, b) => (a.rang ?? 0) - (b.rang ?? 0) || b.note - a.note);
    groupe.forEach((c, k) => {
      const haute = c.rang === null || k < Math.ceil(groupe.length / 2);
      c.motif = c.note < SEUIL_NOTE ? `${c.note}/10` : c.faible ? `critère « ${c.faible} » trop faible` : haute ? '' : `${k + 1}e sur ${groupe.length} au classement (${CATEGORIES[nom]})`;
    });
  }
  notees.sort((a, b) => Number(Boolean(a.motif)) - Number(Boolean(b.motif)) || b.note - a.note);
  const retenues = [], file = [], ecartees = [];
  for (const c of notees) {
    const titre = uneLigne(c.idee?.titre, 80) || c.ref;
    console.log(`${c.motif ? 'Écartée' : 'Retenue'} (${c.note}/10, ${CATEGORIES[c.categorie]}${c.motif ? ` ; ${c.motif}` : ''}) : ${titre}`);
    const motif = c.motif && uneLigne(`${c.motif}. ${c.avis}`, 300);
    if (!c.nouvelle) file.push({ id: c.ref, note: c.note, avis: c.avis, ...(motif ? { motif } : {}) });
    else if (!c.motif) retenues.push({ ...c.idee, note: c.note, avis: c.avis });
    else ecartees.push({ titre, accroche: uneLigne(c.idee?.accroche || c.idee?.description, 200), note: c.note, motif });
  }
  writeFileSync(sortieNouvelles, JSON.stringify(retenues));
  writeFileSync(sortieFile, JSON.stringify(file));
  writeFileSync(sortieEcartees, JSON.stringify(ecartees));
  console.log(`${retenues.length} nouvelle(s) idée(s) retenue(s) sur ${candidats.filter((c) => c.nouvelle).length} ; ${file.length} idée(s) de la file notée(s), dont ${file.filter((x) => x.motif).length} recalée(s).`);
}

// Étape b : range dans idees.json les notes données aux idées de la file (jamais deux fois par le même jury) et sort
// celles qu'il a recalées ; les nouvelles idées écartées rejoignent la mémoire des refus.
async function appliquerNotes(fichier, fichierEcartees) {
  const { idees } = await charger();
  const ecartees = await chargerEcartees();
  const liste = lireJsonFacultatif(fichier, 'notes de la file');
  const recalees = new Set();
  let n = 0;
  for (const x of Array.isArray(liste) ? liste : []) {
    const idee = aNoter(idees).find((i) => i.id === x?.id);
    if (!idee || typeof x.note !== 'number' || x.note < 0 || x.note > 10) continue;
    idee.note = x.note;
    idee.jury = JURY_VERSION;
    if (x.avis) idee.avis = uneLigne(x.avis, LONGUEUR_AVIS);
    if (x.motif) { recalees.add(idee); ecarter(ecartees, idee, 'jury', x.motif); console.log(`Retirée de la file : ${idee.titre} (${uneLigne(x.motif, 80)})`); }
    n++;
  }
  const nouvelles = lireJsonFacultatif(fichierEcartees, 'idées écartées');
  for (const e of Array.isArray(nouvelles) ? nouvelles : []) ecarter(ecartees, e, 'jury', e?.motif || 'Écartée par le jury.');
  await ecrire(FICHIER_IDEES, idees.filter((i) => !recalees.has(i)));
  await ecrireEcartees(ecartees);
  console.log(`${n} note(s) rangée(s) dans idees.json, ${recalees.size} idée(s) recalée(s) ; mémoire des refus : ${ecartees.length} idée(s).`);
}

// Quota d'un passage : MULTI_BOUCLE, ADOS_BOUCLE et TENDANCES_BOUCLE donnent un nombre de jeux par nuit (un
// seul passage par nuit), jamais plus que le nombre de jeux du passage. L'ancienne répartition « k sur 5 » sur
// plusieurs nuits donnait 0 certaines nuits, lu comme « aucun » : une idée 13+ bien notée était alors écartée.
function quotaDuPassage(nombre, k) {
  const n = Math.max(0, parseInt(nombre, 10) || 0), q = Math.max(0, Math.min(CHOIX_MAX, parseInt(k, 10) || 0));
  return Math.min(n, q);
}

// --------------------------------------------------------------------------
// Programme principal
// --------------------------------------------------------------------------

const [commande, ...args] = process.argv.slice(2);
const COMMANDES = {
  verifier,
  catalogue,
  archive: titresArchive,
  ecartees: listerEcartees,
  besoins: () => besoins(args),
  manque,
  'manque-multi': () => manqueMulti(args[0]),
  'manque-ados': () => manqueAdos(args[0]),
  'manque-tendances': () => manqueTendances(args[0]),
  ajouter: () => ajouter(args[0], optionMulti(args), optionAdos(args), optionTendances(args)),
  'ajouter-humain': ajouterHumain,
  'importer-perso': () => importerPerso(args[0]),
  'preparer-jury': () => preparerJury(args[0], args[1]),
  noter: () => noter(...args),
  'appliquer-notes': () => appliquerNotes(args[0], args[1]),
  quota: async () => console.log(quotaDuPassage(args[0], args[1])),
  choisir: () => choisir(args[0], args.slice(1)),
  reconcilier: () => reconcilier(args),
  controler: () => controler(args[0]),
};

if (!COMMANDES[commande]) {
  console.error(`Commande inconnue. Au choix : ${Object.keys(COMMANDES).join(', ')} (détails en tête de scripts/idees.mjs).`);
  process.exit(1);
}
COMMANDES[commande]().catch((e) => {
  console.error(`Erreur : ${e.message}`);
  process.exit(1);
});
