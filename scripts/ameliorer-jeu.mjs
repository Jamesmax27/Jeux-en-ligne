#!/usr/bin/env node
// ==========================================================================
// ameliorer-jeu.mjs — améliorer chaque semaine un bon jeu déjà publié
// (.github/workflows/ameliorer-jeu.yml, consignes docs/boucle/amelioration.md)
//
// Décision du propriétaire (23 décembre 2026) : une fois par semaine, la boucle choisit seule, d'après
// les chiffres des joueurs, un jeu qui marche mais qui a un défaut net, l'améliore et publie la nouvelle
// version si tous les contrôles et le testeur sont d'accord. Le doute profite toujours à la version en
// ligne : elle a déjà ses joueurs, ses votes et ses sauvegardes.
//
// Commandes :
//   choisir [--jeu <id>] [--ouverts id,id]
//        le jeu de la semaine (secret STATS_SECRET, /api/stats-boucle), ou celui demandé à la main ;
//        écrit jeu=, titre= et defauts= dans $GITHUB_OUTPUT (jeu vide : rien à faire)
//   preparer <id> <dossier> [--defauts a,b]
//        met de côté la version publiée (<dossier>/avant, et captures/versions/<id>/avant pour y rejouer :
//        essai-jeu.mjs --version avant) et écrit captures/notes/demande.md
//   finir <id> <dossier>
//        après l'agent : champs fixes remis, version +1, date du jour
//   sauvegarde <id> [<dossier>]
//        une partie sauvegardée avec l'ancienne version se reprend avec la nouvelle, sans rien perdre
//        (navigateur) ; code 1 : quelque chose est perdu, 2 : panne de l'outil. Sans <dossier> (développeur) :
//        ancienne version prise dans captures/versions/<id>/avant
//   versions <id> <dossier>
//        les deux versions dans captures/versions/<id>/a et b, dans un ordre tiré au sort et caché
//        (<dossier>/ordre.json)
//   decider <id> <dossier>
//        lit comparaison.json (écrit par le testeur à la racine) ; écrit publier=oui|non dans
//        $GITHUB_OUTPUT et <dossier>/decision.json
//   noter <id> <resultat> [<dossier>] [--pr n]
//        ajoute le résultat au registre ameliorations.json : publie, propose (pull request laissée au
//        propriétaire, FUSION_AUTO), refuse (la version en ligne était meilleure) ou controles
// ==========================================================================

import fs from 'node:fs';
import path from 'node:path';
import { randomInt } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DEROGATIONS, derogation } from './derogations-jeux.mjs';
import { demander } from './joueurs.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRE = 'ameliorations.json';
const JOUR = 24 * 3600 * 1000;

export const REPOS_JOURS = 180;          // un jeu repris, publié ou non, attend avant de l'être encore
export const GAIN_PLAISIR = 0.5;         // la nouvelle version doit être nettement plus amusante
// Terres Cubiques et Poussière d'Empire : changements seulement avec l'accord du propriétaire (rattrapage-affiches.mjs).
const JAMAIS = ['terres-cubiques', 'poussiere-d-empire'];
// Champs que l'amélioration ne change pas : l'adresse, l'âge et la famille du jeu, ses places dans les classements
// (étoiles, niveaux). Le titre reste aussi, dans toutes les langues : les joueurs le connaissent.
const FIXES = ['id', 'title', 'genre', 'genres_secondaires', 'univers', 'ages', 'author', 'added', 'idee', 'inspiration', 'consignes', 'niveaux', 'etoiles',
  'sans_fin', 'slugs', 'anciens_slugs', 'classes', 'non_traduisible', 'multijoueur', 'temps_reel', 'places', 'rejoindre'];

export const DEFAUTS = {
  accroche: 'beaucoup de joueurs partent dans les 10 premières secondes : ce qu\'on voit en arrivant ne donne pas envie, ou on ne comprend pas quoi faire',
  relance: 'on relance rarement une partie : rater n\'est ni drôle ni rapide, ou rien ne donne envie de faire mieux',
  duree: 'on y joue peu de temps : le jeu se vide vite, ou les niveaux se ressemblent',
  fin: 'beaucoup partent sans avoir gagné un seul niveau : le début est trop dur, trop long ou pas clair',
  avis: 'des joueurs ont mis un pouce en bas',
};

const lire = (f, defaut = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return defaut; } };
const ecrire = (f, o) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, `${JSON.stringify(o, null, 2)}\n`); };
const sortie = (o) => { for (const [k, v] of Object.entries(o)) { console.log(`${k}=${v}`); if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); } };
const uneLigne = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const lireRegistre = (racine) => { const r = lire(path.join(racine, REGISTRE), []); return Array.isArray(r) ? r : []; };

/**
 * Jeux que l'amélioration automatique laisse tranquilles, avec la raison : à plusieurs (le serveur commun est en
 * jeu), assemblés à partir de sources ou à test dédié, à dérogation, déjà touchés par une pull request ouverte.
 */
export function exclus({ jeux, tests = {}, ouverts = [], registre = [], maintenant = Date.now() }) {
  const raisons = new Map();
  for (const [id, f] of jeux) {
    const recent = registre.find((r) => r.jeu === id && maintenant - Date.parse(r.date) < REPOS_JOURS * JOUR);
    const raison = JAMAIS.includes(id) ? 'changements avec l\'accord du propriétaire seulement'
      : f.temps_reel || f.multijoueur || f.province ? 'jeu à plusieurs'
        : tests[id] ? 'jeu à sources ou à test dédié'
          : DEROGATIONS[id] ? 'jeu à dérogation'
            : ouverts.includes(id) ? 'pull request ouverte'
              : recent ? `déjà repris le ${recent.date}` : '';
    if (raison) raisons.set(id, raison);
  }
  return raisons;
}

/** Fiche de la nouvelle version : champs fixes de l'ancienne, version +1, date du jour. */
export function ficheFinie(avant, apres, jour) {
  const f = { ...apres };
  for (const c of FIXES) { if (c in avant) f[c] = avant[c]; else delete f[c]; }
  for (const [langue, textes] of Object.entries(f.i18n || {})) if (avant.i18n?.[langue]?.title) f.i18n[langue] = { ...textes, title: avant.i18n[langue].title };
  return { ...f, version: (Number(avant.version) || 1) + 1, maj: jour };
}

// --------------------------------------------------------------------------
// Une sauvegarde de l'ancienne version, relue par la nouvelle
// --------------------------------------------------------------------------

/** Sauvegarde écrite par le jeu, garnie comme celle d'un joueur arrivé au niveau n : étoiles et records des niveaux gagnés. */
export function garnir(sauvegarde, n) {
  const s = structuredClone(sauvegarde);
  const visiter = (o, sousEtoiles) => {
    for (const cle of Object.keys(o)) {
      const etoiles = sousEtoiles || /etoile|star/i.test(cle), note = etoiles || /record|meilleur|best/i.test(cle);
      const v = o[cle];
      if (!note || v === null || typeof v !== 'object') { if (v && typeof v === 'object' && !Array.isArray(v)) visiter(v, false); continue; }
      const valeur = (i) => (etoiles ? 3 - (i % 2) : 40 + i);
      if (Array.isArray(v)) { if (v.every((x) => typeof x === 'number' || x == null)) for (let i = 0; i < n - 1; i++) v[i] = valeur(i); }
      else if (Object.values(v).every((x) => typeof x === 'number')) for (let i = 1; i < n; i++) v[i] = valeur(i);
      else visiter(v, etoiles);
    }
  };
  visiter(s, false);
  return s;
}

/** Valeurs d'un objet, à plat : « etoiles.3 » → 2. La date et la version de format n'en font pas partie. */
export function aPlat(o, debut = '') {
  const l = {};
  for (const [k, v] of Object.entries(o || {})) {
    if (!debut && (k === 'date' || k === 'v')) continue;
    if (v && typeof v === 'object') Object.assign(l, aPlat(v, `${debut}${k}.`)); else l[`${debut}${k}`] = v;
  }
  return l;
}

/**
 * Ce que l'ancienne version garde d'une sauvegarde, la nouvelle doit le garder : mêmes valeurs, un nombre peut monter.
 * donnee : la sauvegarde posée ; ancienne, nouvelle : ce que chaque version a réécrit en la reprenant.
 */
export function pertes(donnee, ancienne, nouvelle) {
  const d = aPlat(donnee), a = aPlat(ancienne), b = aPlat(nouvelle);
  return Object.keys(d).filter((k) => a[k] === d[k])
    .filter((k) => (k !== 'niveau' && typeof d[k] === 'number' && typeof b[k] === 'number' ? b[k] < d[k] : b[k] !== d[k]))
    .map((k) => `${k} : ${JSON.stringify(d[k])} avec l'ancienne version, ${b[k] === undefined ? 'perdu' : JSON.stringify(b[k])} avec la nouvelle`);
}

/**
 * Le module save.js garde dans le fichier les champs que le jeu n'écrit plus : la sauvegarde paraît intacte alors que le
 * jeu ne la lit plus. Le module de la page est donc suivi : chaque champ rendu au jeu note qu'il a été lu.
 */
export function suivreLectures(html) {
  const texte = String(html), debut = texte.search(/<script id=["']jel-sauvegarde["']/), fin = texte.indexOf('</script>', debut);
  if (debut < 0) return texte;
  const suivi = `
  window.__essaiLus = {};
  var muet = false;
  function suivre(o, chemin) {
    if (muet || !o || typeof o !== 'object' || Array.isArray(o)) return o;
    var cles = Object.keys(o), r = {};
    if (cles.length && cles.every(function (k) { return /^\\d+$/.test(k); })) return o;
    cles.forEach(function (k) {
      var v = suivre(o[k], chemin + k + '.');
      Object.defineProperty(r, k, { enumerable: true, configurable: true, get: function () { window.__essaiLus[chemin + k] = 1; return v; }, set: function (x) { v = x; } });
    });
    return r;
  }
`;
  const module = texte.slice(debut, fin)
    .replace(/'use strict';/, (m) => `${m}${suivi}`)
    .replace('return propre;', 'return suivre(propre, \'\');')
    .replace('var tout = load(jeu);', 'muet = true; var tout; try { tout = load(jeu); } finally { muet = false; }');
  return texte.slice(0, debut) + module + texte.slice(fin);
}

/** Ouvre le jeu avec une sauvegarde, reprend la partie, ferme la page : ce que le jeu a lu et enregistré. */
async function reprendre(outils, navigateur, html, id, donnee) {
  const cle = `save_${id}`, ecran = outils.ECRANS[derogation(id).paysage ? 'paysage' : 'telephone'];
  const serveur = await outils.servir(suivreLectures(html));
  const jeu = await outils.ouvrir(navigateur, serveur.adresse, { ecran, graine: 7, sauvegardes: { [cle]: JSON.stringify(donnee) } });
  try {
    await jeu.avancer(60);
    const { continuer } = await (await outils.commandes(jeu, ecran)).demarrer(true);
    await jeu.avancer(60);
    await jeu.page.evaluate(() => { window.dispatchEvent(new Event('pagehide')); });
    const { texte, lus } = await jeu.page.evaluate((c) => ({ texte: localStorage.getItem(c), lus: Object.keys(window.__essaiLus || {}) }), cle);
    const { erreurs } = await jeu.etat();
    let ecrite = null;
    try { ecrite = JSON.parse(texte); } catch { /* illisible */ }
    return { continuer: Boolean(continuer), ecrite, lus, erreurs: [...new Set([...jeu.erreurs, ...erreurs])] };
  } finally { await jeu.contexte.close(); await serveur.fermer(); }
}

export async function comparerSauvegardes(id, ancien, nouveau, niveaux) {
  const outils = await import('./essai-jeu.mjs');
  const navigateur = await outils.lancerNavigateur();
  try {
    const n = Math.max(2, Math.min(6, Math.ceil((niveaux || 6) / 2)));
    // 1. L'ancienne version complète une sauvegarde de base avec ses propres champs ; on la garnit d'étoiles et de records.
    const base = await reprendre(outils, navigateur, ancien, id, { v: 1, niveau: n, score: 120, options: {} });
    const donnee = garnir({ v: 1, niveau: n, score: 120, options: {}, ...(base.ecrite || {}) }, n);
    // 2. Chaque version la reprend et la réécrit.
    const a = await reprendre(outils, navigateur, ancien, id, donnee);
    const b = await reprendre(outils, navigateur, nouveau, id, donnee);
    const problemes = b.erreurs.filter((e) => !a.erreurs.includes(e)).map((e) => `erreur JavaScript en reprenant une ancienne sauvegarde : ${e}`);
    if (a.continuer && !b.continuer) problemes.push('« Continuer » n\'est plus proposé à un joueur qui a une ancienne sauvegarde');
    if (a.ecrite && !b.ecrite) problemes.push('la partie n\'est plus enregistrée à la fermeture de la page');
    if (a.ecrite && b.ecrite) problemes.push(...pertes(donnee, a.ecrite, b.ecrite));
    problemes.push(...a.lus.filter((k) => !b.lus.includes(k)).map((k) => `« ${k} » est dans la sauvegarde des joueurs, mais la nouvelle version ne le lit plus en reprenant la partie`));
    return { problemes, champs: Object.keys(aPlat(donnee)).filter((k) => aPlat(a.ecrite)[k] === aPlat(donnee)[k]) };
  } finally { await navigateur.close().catch(() => {}); }
}

// --------------------------------------------------------------------------
// Comparaison à l'aveugle
// --------------------------------------------------------------------------

const note = (n) => (typeof n === 'number' && n >= 0 && n <= 10 ? n : null);
const phrases = (v) => (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => uneLigne(x, 600)).slice(0, 8);

/** Décision : la nouvelle version ne remplace l'ancienne que si elle est nettement meilleure et ne casse rien. */
export function decider(brut, ordre) {
  const nouvelle = ['a', 'b'].find((x) => ordre?.[x] === 'apres'), ancienne = ['a', 'b'].find((x) => ordre?.[x] === 'avant');
  const lireVersion = (x) => ({ plaisir: note(brut?.[x]?.note_plaisir), beaute: note(brut?.[x]?.note_beaute), casse: phrases(brut?.[x]?.casse) });
  if (!nouvelle || !ancienne || !brut) return { publier: false, panne: true, motif: 'comparaison absente ou illisible' };
  const n = lireVersion(nouvelle), v = lireVersion(ancienne);
  if ([n.plaisir, n.beaute, v.plaisir, v.beaute].includes(null)) return { publier: false, panne: true, motif: 'notes de la comparaison illisibles' };
  const motifs = [];
  if (brut.preferee !== nouvelle) motifs.push(brut.preferee === ancienne ? 'le testeur préfère la version en ligne' : 'le testeur ne préfère aucune des deux versions');
  if (n.plaisir < v.plaisir + GAIN_PLAISIR) motifs.push(`plaisir ${n.plaisir}/10 contre ${v.plaisir}/10 : pas assez de mieux`);
  if (n.beaute < v.beaute) motifs.push(`moins belle (${n.beaute}/10 contre ${v.beaute}/10)`);
  if (n.casse.length) motifs.push(`quelque chose ne marche pas : ${n.casse.join(' ; ')}`);
  return { publier: !motifs.length, panne: false, motif: motifs.join(' ; '), avant: v, apres: n, raison: uneLigne(brut.raison, 400) };
}

// --------------------------------------------------------------------------

async function choisir(o) {
  const { fiches } = await import('./joueurs.mjs');
  const jeux = await fiches(RACINE);
  const tests = Object.fromEntries(Object.entries(lire(path.join(RACINE, 'scripts/tests-jeux.json'), {})).filter(([id]) => jeux.has(id)));
  const ouverts = String(o.ouverts || '').split(',').filter(Boolean);
  const raisons = exclus({ jeux, tests, ouverts, registre: lireRegistre(RACINE) });
  let choix = null;
  if (o.jeu) {
    // Demande à la main : seul le délai de repos est oublié.
    const raison = !jeux.has(o.jeu) ? 'jeu inconnu' : raisons.get(o.jeu);
    if (raison && !raison.startsWith('déjà repris')) { console.log(`::error::« ${o.jeu} » ne peut pas être amélioré automatiquement : ${raison}.`); return 1; }
    choix = { id: o.jeu, defauts: [] };
  } else if (!process.env.STATS_SECRET) console.log('::warning::STATS_SECRET absent : pas de jeu choisi cette semaine.');
  else choix = (await demander('/api/stats-boucle', { demande: 'ameliorer', exclure: [...raisons.keys()] }, process.env.STATS_SECRET))?.jeu ?? null;
  if (choix && (!jeux.has(choix.id) || (raisons.has(choix.id) && !o.jeu))) { console.log('::warning::Le site a proposé un jeu qui ne peut pas être repris.'); choix = null; }
  if (!choix) console.log('Aucun jeu à améliorer cette semaine.');
  sortie({ jeu: choix?.id ?? '', titre: choix ? uneLigne(jeux.get(choix.id).title, 80) : '', defauts: (choix?.defauts || []).filter((d) => DEFAUTS[d]).join(',') });
  return 0;
}

// Notes des agents et versions à part : le robot (validate-games.mjs --jouer) vide captures/<id>/ à chaque passage.
const NOTES = path.join(RACINE, 'captures', 'notes');
const versionDe = (id, x) => path.join(RACINE, 'captures', 'versions', id, x);

function preparer(id, dossier, o) {
  fs.rmSync(path.join(dossier, 'avant'), { recursive: true, force: true });
  fs.cpSync(path.join(RACINE, 'games', id), path.join(dossier, 'avant'), { recursive: true });
  const fiche = lire(path.join(RACINE, 'games', id, 'game.json'));
  const defauts = String(o.defauts || '').split(',').filter((d) => DEFAUTS[d]);
  fs.mkdirSync(NOTES, { recursive: true });
  fs.mkdirSync(versionDe(id, 'avant'), { recursive: true });
  fs.copyFileSync(path.join(dossier, 'avant', 'index.html'), path.join(versionDe(id, 'avant'), 'index.html'));
  fs.writeFileSync(path.join(NOTES, 'demande.md'), [
    `# « ${fiche.title} » (games/${id}/)`, '',
    'Un jeu déjà publié, que des joueurs aiment. Il est repris pour être rendu nettement meilleur, sans changer ce qu\'il est.', '',
    '## Ce que disent les chiffres des joueurs', '',
    ...(defauts.length ? defauts.map((d) => `- ${DEFAUTS[d]}.`) : ['- (demande faite à la main, sans indication particulière)']), '',
  ].join('\n'));
  return 0;
}

function finir(id, dossier) {
  const f = path.join(RACINE, 'games', id, 'game.json');
  ecrire(f, ficheFinie(lire(path.join(dossier, 'avant', 'game.json')), lire(f), new Date().toISOString().slice(0, 10)));
  return 0;
}

function versions(id, dossier) {
  const ordre = randomInt(2) ? { a: 'avant', b: 'apres' } : { a: 'apres', b: 'avant' };
  // Plus rien de ce qui dirait laquelle est la nouvelle : demande, rapports, images des essais précédents. Le résumé des
  // changements est gardé pour la pull request.
  if (fs.existsSync(path.join(NOTES, 'changements.md'))) fs.copyFileSync(path.join(NOTES, 'changements.md'), path.join(dossier, 'changements.md'));
  for (const d of [NOTES, path.join(RACINE, 'captures', id), versionDe(id, '.')]) fs.rmSync(d, { recursive: true, force: true });
  for (const [x, quoi] of Object.entries(ordre)) {
    fs.mkdirSync(versionDe(id, x), { recursive: true });
    fs.copyFileSync(path.join(quoi === 'avant' ? path.join(dossier, 'avant') : path.join(RACINE, 'games', id), 'index.html'), path.join(versionDe(id, x), 'index.html'));
  }
  ecrire(path.join(dossier, 'ordre.json'), ordre);
  console.log('Deux versions prêtes, ordre tiré au sort.');
  return 0;
}

function conclure(id, dossier) {
  const brut = lire(path.join(RACINE, 'comparaison.json'));
  if (fs.existsSync(path.join(RACINE, 'comparaison.json'))) fs.renameSync(path.join(RACINE, 'comparaison.json'), path.join(dossier, 'comparaison.json'));
  const d = decider(brut, lire(path.join(dossier, 'ordre.json')));
  ecrire(path.join(dossier, 'decision.json'), d);
  if (d.avant) console.log(`Version en ligne : plaisir ${d.avant.plaisir}, beauté ${d.avant.beaute}. Nouvelle version : plaisir ${d.apres.plaisir}, beauté ${d.apres.beaute}.`);
  console.log(d.publier ? 'La nouvelle version est nettement meilleure.' : `La version en ligne reste : ${d.motif}.`);
  sortie({ publier: d.publier ? 'oui' : 'non', panne: d.panne ? 'oui' : 'non' });
  return 0;
}

function noter(id, resultat, dossier, o) {
  const d = (dossier && lire(path.join(dossier, 'decision.json'))) || {};
  const entree = { jeu: id, date: new Date().toISOString().slice(0, 10), resultat };
  if (d.avant) entree.notes = { avant: [d.avant.plaisir, d.avant.beaute], apres: [d.apres.plaisir, d.apres.beaute] };
  if (['refuse', 'controles'].includes(resultat)) entree.motif = uneLigne(resultat === 'refuse' ? d.motif : 'contrôles du robot ou de la relecture encore en échec après une réparation', 300);
  if (o.pr) entree.pr = Number(o.pr);
  ecrire(path.join(RACINE, REGISTRE), [...lireRegistre(RACINE), entree]);
  return 0;
}

async function sauvegarde(id, dossier) {
  const fiche = lire(path.join(RACINE, 'games', id, 'game.json'));
  const ancienne = dossier ? path.join(dossier, 'avant', 'index.html') : path.join(versionDe(id, 'avant'), 'index.html');
  const r = await comparerSauvegardes(id, fs.readFileSync(ancienne, 'utf8'), fs.readFileSync(path.join(RACINE, 'games', id, 'index.html'), 'utf8'), fiche.niveaux);
  console.log(`Sauvegarde d'un joueur de la version en ligne, reprise par la nouvelle : ${r.champs.length} valeur(s) suivie(s) (${r.champs.slice(0, 12).join(', ')}${r.champs.length > 12 ? '…' : ''}).`);
  for (const p of r.problemes) console.log(`ERREUR : ${p}`);
  console.log(r.problemes.length ? `${r.problemes.length} problème(s) : les joueurs perdraient leur progression.` : 'Sauvegarde : tout est bon.');
  return r.problemes.length ? 1 : 0;
}

function options(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i]; else o._.push(args[i]);
  return o;
}

async function principal([commande, ...reste]) {
  const o = options(reste), [id, x, y] = o._;
  if (commande === 'choisir') return choisir(o);
  if (!id || !/^[a-z0-9-]+$/.test(id) || !fs.existsSync(path.join(RACINE, 'games', id, 'game.json'))) { console.error(`Jeu introuvable : « ${id || ''} » (usage en tête du fichier)`); return 2; }
  if (commande === 'noter' && ['publie', 'propose', 'refuse', 'controles'].includes(x)) return noter(id, x, y, o);
  const actions = { preparer, finir, sauvegarde, versions, decider: conclure };
  if (!actions[commande] || (!x && commande !== 'sauvegarde')) { console.error('Usage en tête du fichier : choisir, preparer, finir, sauvegarde, versions, decider, noter'); return 2; }
  return actions[commande](id, x ? path.resolve(x) : '', o);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  principal(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(`Panne de l'outil : ${e.stack || e.message}`); process.exitCode = 2; });
}
