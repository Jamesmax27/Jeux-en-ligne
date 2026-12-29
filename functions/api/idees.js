// ==========================================================================
// POST /api/idees — page privée /idees : idée de jeu, demande de modification
// d'un jeu, et décisions sur les demandes du formulaire public
//
// Corps : { "titre": "...", "genre": "...", "ages": "6+", "univers": ["ferme", ...],
//           "description": "..." }
//
// - Réservé aux personnes connectées par Cloudflare Access : le jeton
//   Cf-Access-Jwt-Assertion est vérifié (verifierJetonAccess, functions/_commun.js :
//   signature RS256 avec les clés de https://<ACCESS_TEAM_DOMAIN>/cdn-cgi/access/certs,
//   audience ACCESS_AUD, émetteur, dates). Jeton absent ou invalide : 403.
// - Champs : titre de 3 à 100 caractères, description de 2 000 au plus,
//   genre : identifiant de la liste fermée (public/taxonomie.js) ;
//   ages (obligatoire) : âge minimum conseillé « N+ », de « 4+ » à « 12+ » ;
//   univers (facultatif) : 0 à 2 identifiants de la liste fermée, sans
//   doublon, « autre » seul. Les textes pour les moteurs de recherche ne sont
//   pas demandés : l'agent créateur les rédige d'après le jeu fini.
// - Crée une issue « Idée : <titre> » dans GITHUB_REPO (étiquettes
//   « idee-perso » et le genre). La boucle de nuit (boucle-de-nuit.yml,
//   étape b) la transforme en idée prioritaire, puis la ferme avec le lien
//   de la pull request du jeu. Le corps de l'issue suit le format qu'elle lit
//   (corpsIdee, functions/_demandes.js : rubriques « ### Genre », « ### Âge »,
//   « ### Univers », « ### Description », « ### Auteur », dans cet ordre ;
//   l'âge et les univers passent ensuite par scripts/idees.mjs importer-perso).
// - GITHUB_TOKEN (secret) ne sert qu'ici : il n'est jamais renvoyé au navigateur.
//
// Demande de modification d'un jeu (même page, même accès) :
//   corps { "type": "demande", "jeu": "<id du jeu>", "texte": "..." }
// - jeu : identifiant d'un jeu publié (public/catalog.json) ; texte de 10 à
//   2 000 caractères. Pas de type à choisir : l'IA classe la demande.
// - Crée une issue « [Demande] <titre du jeu> » (étiquette « demande-ia »),
//   rubriques « ### Jeu », « ### Demande », « ### Auteur », dans cet ordre.
//   Elle est traitée aussitôt par .github/workflows/demande-modification.yml
//   (voir DEMANDES.md).
//
// Demandes du formulaire public (onglet « Demandes publiques », même accès ;
// circuit complet : functions/_demandes.js et DEMANDES.md) :
//   { "type": "publiques" }  → { ok, demandes: [...], enModeration: n }
//       demandes validées par l'IA (étiquette valide-ia), en attente d'une décision ;
//   { "type": "publique-accepter", "numero": n, "genre", "ages", "univers" }
//       (genre, âge et univers : nouveau jeu seulement) ;
//   { "type": "publique-refuser", "numero": n, "bannir": true | false } ;
//   { "type": "blocages" }   → { ok, blocages: [...] } empreintes bloquées ou bannies ;
//   { "type": "blocage", "visiteur": "<empreinte>", "action": "debloquer" | "bannir" }.
//
// Statistiques des jeux (onglet « Stats », même accès ; calcul : functions/_stats.js) :
//   { "type": "stats", "periode": "24h" | "7j" | "30j" }
//   → { ok, periode, du, au, global, precedent, jeux: { <id>: {...} }, courbe, jours, rattrapes }
//   24 h : sessions brutes ; 7 et 30 jours : statistiques par jour (game_stats_daily).
//   Ne demande pas GitHub, seulement la base DB.
// Indicateurs de fidélisation (profil joueur, même onglet ; calcul quotidien
// par /api/stats-jour, functions/_profil.js) :
//   { "type": "fidelisation" } → { ok, profils, jours: [{ jour, actifs, nouveaux, retour, series, … }] }
//
// Analyse du catalogue (onglet « Analyse », même accès ; calcul : functions/_analyse.js) :
//   { "type": "analyse" } → { ok, jour, detailDepuis, statsDepuis, retiresLus, jeux: [{ id, titre, …, total, depuis }] }
//       une ligne par jeu du catalogue, repris ou retiré ; lecture seule de la base DB ;
//   { "type": "analyse", "fiches": ["<id>", …] } → { ok, fiches: { <id>: { titre, genres, ages, … } } }
//       fiches des jeux retirés, absents du catalogue (40 au plus, lues dans le dépôt public) ;
//   { "type": "retrait", "jeu": "<id>", "action": "premier" | "maintenant" }   passage d'un jeu repris dans les Nouveautés
//   { "type": "retrait", "action": "rythme", "nombre": 0 à 3 }                jeux repris par jour (0 : pause)
//       → issue « [Nouveautés] … », même étiquette et même workflow que ci-dessous (sorties.json)
//   { "type": "retrait", "jeu": "<id>", "action": "retirer" | "retablir", "raison": "..." (facultative) }
//       → issue « [Retrait] <titre> » ou « [Rétablir] <titre> » (étiquette « retrait-jeu »), traitée par
//       .github/workflows/retirer-jeu.yml. Retirer : jeu du catalogue ; rétablir : jeu de jeux-retires.json.
//
// Nouveautés (onglet « Nouveautés », même accès ; bannière de l'accueil, functions/_nouveautes.js,
// docs/cadrage-fidelisation.md, section 14.15). Ne demande pas GitHub, seulement la base DB :
//   { "type": "nouveautes" } → { ok, nouveautes: [{ id, textes, cible, action, rappel, debut, fin, active, … }] }
//   { "type": "nouveaute-enregistrer", "id": n (facultatif : modification), "textes": { fr: { titre, texte,
//     details }, en, es, pt, de }, "cible", "action", "rappel", "debut": ms, "fin": ms | null, "active" } → { ok, id }
//   { "type": "nouveaute-effacer", "id": n } → { ok }
//
// Réponse : { "ok": true, "numero": n } ou { "erreur": "..." }
// ==========================================================================

import { json, lireJeux, titreJeu, creerIssueGitHub, verifierJetonAccess } from '../_commun.js';
import {
  corpsIdee, problemeClassement, listerPubliques, accepterPublique, refuserPublique,
  preparerTables, listerBlocages, debloquer, bannir,
} from '../_demandes.js';
import { lireStats, PERIODES } from '../_stats.js';
import { preparerTablesProfil } from '../_profil.js';
import { ACTIONS_SORTIE, attendSortie, lireAnalyse, lireFiches, lireRetires, lireSorties, nettoyerRaison, problemeRetrait, issueRetrait } from '../_analyse.js';
import { controlerNouveaute, listerNouveautes, enregistrerNouveaute, effacerNouveaute } from '../_nouveautes.js';

const ETIQUETTE = 'idee-perso';
const ETIQUETTE_DEMANDE = 'demande-ia';
const DEMANDE_MIN = 10;     // longueur du texte d'une demande de modification
const DEMANDE_MAX = 2000;

// --- Issue GitHub --------------------------------------------------------------

const creerIssue = (env, titre, idee) =>
  creerIssueGitHub(env, { title: `Idée : ${titre}`, body: corpsIdee(idee), labels: [ETIQUETTE, idee.genre] });

// « Demande » doit rester juste avant « Auteur » : le workflow lit le texte entre les deux.
function corpsDemande({ jeu, texte, auteur }) {
  return [
    '### Jeu', '', jeu, '',
    '### Demande', '', texte, '',
    '### Auteur', '', auteur, '',
    '---',
    "_Demande envoyée depuis la page privée /idees. L'IA la classe et la traite aussitôt (DEMANDES.md) ; le résultat arrive en commentaire._",
  ].join('\n');
}

// Demande de modification d'un jeu publié : issue « [Demande] <titre> », étiquette demande-ia.
async function traiterDemande(env, request, corps, auteur) {
  const jeu = typeof corps?.jeu === 'string' ? corps.jeu.trim() : '';
  const texte = typeof corps?.texte === 'string' ? corps.texte.replace(/\r\n?/g, '\n').trim() : '';
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(jeu)) {
    return json({ erreur: 'Choisis un jeu.' }, 400);
  }
  if (texte.length < DEMANDE_MIN || texte.length > DEMANDE_MAX) {
    return json({ erreur: `La demande doit faire entre ${DEMANDE_MIN} et 2 000 caractères.` }, 400);
  }
  const titre = await titreJeu(env, request, jeu);
  if (!titre) {
    return json({ erreur: 'Jeu inconnu : recharge la page.' }, 400);
  }
  const numero = await creerIssueGitHub(env, {
    title: `[Demande] ${titre}`,
    body: corpsDemande({ jeu, texte, auteur }),
    labels: [ETIQUETTE_DEMANDE],
  });
  if (!numero) {
    return json({ erreur: "La demande n'a pas pu être enregistrée sur GitHub. Réessaie plus tard." }, 502);
  }
  return json({ ok: true, numero });
}

// --- Analyse du catalogue : lecture, puis « Retirer » et « Rétablir » ----------------

async function traiterAnalyse(env, request, corps) {
  if (Array.isArray(corps.fiches)) return json({ ok: true, fiches: await lireFiches(env, corps.fiches) });
  if (!env.DB) return json({ erreur: 'Base DB non configurée.' }, 503);
  try {
    const jeux = await lireJeux(env, request);
    if (!jeux) return json({ erreur: 'Catalogue illisible. Réessaie plus tard.' }, 503);
    return json({ ok: true, ...(await lireAnalyse(env, jeux)) });
  } catch (erreur) {
    console.error("Lecture de l'analyse impossible :", erreur);
    return json({ erreur: 'Analyse indisponible pour le moment. Réessaie plus tard.' }, 503);
  }
}

async function traiterRetrait(env, request, corps) {
  const demande = { jeu: corps.jeu, action: corps.action, raison: nettoyerRaison(corps.raison), nombre: corps.nombre };
  const probleme = problemeRetrait(demande);
  if (probleme) return json({ erreur: probleme }, 400);
  let titre;
  if (demande.action === 'rythme') {
    titre = null;                                        // aucun jeu en particulier
  } else if (ACTIONS_SORTIE.includes(demande.action)) {
    const sorties = await lireSorties(env);
    if (!sorties) return json({ erreur: 'Dates des jeux repris illisibles (GitHub ne répond pas). Réessaie plus tard.' }, 502);
    if (!attendSortie(sorties.dates.get(demande.jeu), new Date().toISOString().slice(0, 10))) return json({ erreur: "Ce jeu n'attend plus son passage dans les Nouveautés : recharge la page." }, 400);
    titre = await titreJeu(env, request, demande.jeu);
    if (!titre) return json({ erreur: 'Jeu inconnu : recharge la page.' }, 400);
  } else if (demande.action === 'retirer') {
    titre = await titreJeu(env, request, demande.jeu);
    if (!titre) return json({ erreur: 'Jeu inconnu : recharge la page.' }, 400);
  } else {
    const retires = await lireRetires(env);
    if (!retires) return json({ erreur: 'Liste des jeux retirés illisible (GitHub ne répond pas). Réessaie plus tard.' }, 502);
    if (!Object.hasOwn(retires, demande.jeu)) return json({ erreur: "Ce jeu n'est pas dans la liste des jeux retirés : recharge la page." }, 400);
    titre = (await lireFiches(env, [demande.jeu]))[demande.jeu]?.titre || demande.jeu;
  }
  const numero = await creerIssueGitHub(env, issueRetrait({ ...demande, titre }));
  if (!numero) return json({ erreur: "La demande n'a pas pu être enregistrée sur GitHub. Réessaie plus tard." }, 502);
  return json({ ok: true, numero });
}

// --- Demandes du formulaire public --------------------------------------------------

const EMPREINTE = /^[0-9a-f]{64}$/;

async function traiterPublique(env, request, corps, auteur) {
  const resultat = (r) => (r.erreur ? json({ erreur: r.erreur }, r.statut || 400) : json(r));
  switch (corps.type) {
    case 'publiques': {
      const liste = await listerPubliques(env, (id) => titreJeu(env, request, id));
      if (!liste) return json({ erreur: 'Liste des demandes indisponible (GitHub ne répond pas). Réessaie plus tard.' }, 502);
      return json({ ok: true, ...liste });
    }
    case 'publique-accepter': {
      const univers = corps.univers ?? [];
      const classement = { genre: typeof corps.genre === 'string' ? corps.genre.trim() : '', ages: typeof corps.ages === 'string' ? corps.ages.replace(/\s+/g, '') : '', univers };
      return resultat(await accepterPublique(env, { numero: Number(corps.numero), classement, auteur }));
    }
    case 'publique-refuser': {
      if (corps.bannir === true && !env.DB) return json({ erreur: 'Base DB non configurée : bannissement impossible.' }, 503);
      if (corps.bannir === true) await preparerTables(env);
      return resultat(await refuserPublique(env, { numero: Number(corps.numero), bannir: corps.bannir === true, auteur }));
    }
    case 'blocages': {
      if (!env.DB) return json({ erreur: 'Base DB non configurée.' }, 503);
      await preparerTables(env);
      return json({ ok: true, blocages: await listerBlocages(env) });
    }
    case 'blocage': {
      if (!env.DB) return json({ erreur: 'Base DB non configurée.' }, 503);
      const visiteur = typeof corps.visiteur === 'string' ? corps.visiteur : '';
      if (!EMPREINTE.test(visiteur)) return json({ erreur: 'Empreinte invalide.' }, 400);
      await preparerTables(env);
      if (corps.action === 'debloquer') await debloquer(env, visiteur);
      else if (corps.action === 'bannir') await bannir(env, visiteur, `banni à la main par ${auteur}`);
      else return json({ erreur: 'Action inconnue.' }, 400);
      return json({ ok: true });
    }
    default:
      return null;
  }
}

// --- Nouveautés (bannière de l'accueil) ---------------------------------------------

const ID_NOUVEAUTE = (v) => Number.isSafeInteger(Number(v)) && Number(v) > 0;

async function traiterNouveautes(env, corps) {
  switch (corps.type) {
    case 'nouveautes':
      return json({ ok: true, nouveautes: await listerNouveautes(env) });
    case 'nouveaute-enregistrer': {
      const id = corps.id == null || corps.id === '' ? null : corps.id;
      if (id !== null && !ID_NOUVEAUTE(id)) return json({ erreur: 'Nouveauté inconnue.' }, 400);
      const { nouveaute, erreur } = controlerNouveaute(corps);
      if (erreur) return json({ erreur }, 400);
      const enregistree = await enregistrerNouveaute(env, nouveaute, id === null ? null : Number(id));
      if (!enregistree) return json({ erreur: 'Nouveauté introuvable : recharge la liste.' }, 404);
      return json({ ok: true, id: enregistree });
    }
    case 'nouveaute-effacer': {
      if (!ID_NOUVEAUTE(corps.id)) return json({ erreur: 'Nouveauté inconnue.' }, 400);
      await effacerNouveaute(env, Number(corps.id));
      return json({ ok: true });
    }
    default:
      return json({ erreur: 'Type de requête inconnu.' }, 400);
  }
}

// --- Point d'entrée --------------------------------------------------------------

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') {
    return json({ erreur: 'Méthode non autorisée.' }, 405, { Allow: 'POST' });
  }

  // Envoi venu d'un autre site (formulaire caché…) : refusé, en plus du jeton Access.
  const origine = request.headers.get('Origin');
  if (origine && origine !== new URL(request.url).origin) {
    return json({ erreur: 'Origine refusée.' }, 403);
  }
  if (!(request.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) {
    return json({ erreur: 'Requête invalide.' }, 400);
  }

  const acces = await verifierJetonAccess(request.headers.get('Cf-Access-Jwt-Assertion'), env);
  if (!acces) {
    return json({ erreur: 'Accès refusé : connexion Cloudflare Access absente ou expirée. Recharge la page.' }, 403);
  }
  const auteur = acces.email || acces.common_name || 'inconnu';

  let corps;
  try {
    corps = await request.json();
  } catch {
    return json({ erreur: 'Requête invalide.' }, 400);
  }

  if (corps?.type === 'stats') {
    if (!Object.hasOwn(PERIODES, corps.periode)) return json({ erreur: 'Période inconnue.' }, 400);
    if (!env.DB) return json({ erreur: 'Base DB non configurée.' }, 503);
    try {
      return json({ ok: true, ...(await lireStats(env, corps.periode)) });
    } catch (erreur) {
      console.error('Lecture des statistiques impossible :', erreur);
      return json({ erreur: 'Statistiques indisponibles pour le moment. Réessaie plus tard.' }, 503);
    }
  }

  if (corps?.type === 'fidelisation') {
    if (!env.DB) return json({ erreur: 'Base DB non configurée.' }, 503);
    try {
      await preparerTablesProfil(env);
      const { results } = await env.DB.prepare('SELECT jour, donnees FROM fidelisation_jour ORDER BY jour DESC LIMIT 60').all();
      const jours = (results || []).map((l) => ({ jour: l.jour, ...JSON.parse(l.donnees) }));
      const total = await env.DB.prepare('SELECT COUNT(*) AS n FROM profils').first();
      return json({ ok: true, jours, profils: total?.n || 0 });
    } catch (erreur) {
      console.error('Lecture des indicateurs de fidélisation impossible :', erreur);
      return json({ erreur: 'Indicateurs indisponibles pour le moment.' }, 503);
    }
  }

  if (corps?.type === 'analyse') return traiterAnalyse(env, request, corps);

  if (typeof corps?.type === 'string' && corps.type.startsWith('nouveaute')) {
    if (!env.DB) return json({ erreur: 'Base DB non configurée.' }, 503);
    try {
      await preparerTablesProfil(env);
      return await traiterNouveautes(env, corps);
    } catch (erreur) {
      console.error('Action sur les nouveautés impossible :', erreur);
      return json({ erreur: 'Action impossible pour le moment. Réessaie plus tard.' }, 503);
    }
  }

  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) {
    console.error('GITHUB_TOKEN ou GITHUB_REPO ne sont pas configurés.');
    return json({ erreur: 'Envoi indisponible pour le moment (GitHub non configuré).' }, 503);
  }

  if (corps?.type === 'demande') {
    return traiterDemande(env, request, corps, auteur);
  }
  if (corps?.type === 'retrait') return traiterRetrait(env, request, corps);
  if (typeof corps?.type === 'string') {
    try {
      const reponse = await traiterPublique(env, request, corps, auteur);
      if (reponse) return reponse;
    } catch (erreur) {
      console.error('Action sur les demandes publiques impossible :', erreur);
      return json({ erreur: 'Action impossible pour le moment. Réessaie plus tard.' }, 503);
    }
    return json({ erreur: 'Type de requête inconnu.' }, 400);
  }

  const titre = typeof corps?.titre === 'string' ? corps.titre.replace(/\s+/g, ' ').trim() : '';
  const genre = typeof corps?.genre === 'string' ? corps.genre.trim() : '';
  const description = typeof corps?.description === 'string' ? corps.description.replace(/\r\n?/g, '\n').trim() : '';
  const ages = typeof corps?.ages === 'string' ? corps.ages.replace(/\s+/g, '') : '';
  const univers = corps?.univers ?? [];

  if (titre.length < 3 || titre.length > 100) {
    return json({ erreur: 'Le titre doit faire entre 3 et 100 caractères.' }, 400);
  }
  if (description.length > 2000) {
    return json({ erreur: 'La description ne doit pas dépasser 2 000 caractères.' }, 400);
  }
  // Genre, âge (« N+ », de 4+ à 12+) et univers : listes fermées de public/taxonomie.js
  // (mêmes règles que scripts/controle-taxonomie.mjs).
  const probleme = problemeClassement({ genre, ages, univers });
  if (probleme) {
    return json({ erreur: probleme }, 400);
  }

  const numero = await creerIssue(env, titre, { genre, ages: `${parseInt(ages, 10)}+`, univers, description, auteur });
  if (!numero) {
    return json({ erreur: "L'idée n'a pas pu être enregistrée sur GitHub. Réessaie plus tard." }, 502);
  }
  return json({ ok: true, numero });
}
