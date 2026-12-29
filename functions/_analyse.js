// ==========================================================================
// Analyse du catalogue : une ligne par jeu, pour l'onglet « Analyse » de la page
// privée /idees. Utilisé seulement par functions/api/idees.js ({ "type": "analyse" },
// après le contrôle Cloudflare Access). Lecture seule : aucune écriture.
// Ce fichier n'exporte aucun onRequest… : il ne crée aucune adresse.
//
// D'où viennent les chiffres (une partie = une session de functions/_stats.js : lignes de
// mêmes visitor_id, started_at et jeu_id, 2 h au plus, comptée au début de sa première ligne) :
//   - depuis « detailDepuis » (DETAIL_JOURS jours) : les parties elles-mêmes (table sessions,
//     gardée 60 jours) ; joueurs différents, durée médiane et plus longue partie n'existent que là ;
//   - avant : les statistiques par jour (game_stats_daily, gardées sans limite), ajoutées aux
//     lancements, départs rapides, relances et victoires. Les deux périodes ne se recouvrent pas ;
//   - votes : tous ceux qui sont encore dans la base.
//
// Filtres (jeu en ligne depuis AGE_MIN_JOURS jours au moins, sans aucun vote) :
//   - jamais : aucune partie d'une minute ou plus ;
//   - vite   : au moins une partie, aucune de plus de 3 minutes, et pas « jamais ».
// Les parties de plus de 60 jours sont effacées : le doute profite alors au jeu, qui n'entre
// dans un filtre que si ce qui reste prouve qu'il y a sa place.
//   - Statistiques par jour : la durée de chaque partie est perdue, mais aucune n'a pu durer plus
//     que le temps total du jour (moyenne × lancements). C'est ce total qui est comparé aux seuils.
//   - Profils (profils_jeux) : une étoile ou un jeu terminé prouvent qu'on y a joué. Le temps de
//     jeu, lui, est un cumul : il ne compte que si le joueur a commencé avant « detailDepuis »,
//     quand des parties ont pu être effacées (après, les parties elles-mêmes font foi).
//
// Jeu refait (functions/_reprises.js) : les mêmes mesures une deuxième fois, « depuis la
// reprise », avec les seules parties et les seuls votes des jours qui suivent la date de reprise.
//
// Jeux retirés : jeux-retires.json et games/<id>/game.json ; jeux repris qui attendent leur
// passage dans les Nouveautés : sorties.json (scripts/sorties.mjs). Lus sur la branche principale du
// dépôt public par l'API de GitHub. Pas d'import de ces JSON dans la fonction : la version de
// l'outil qui assemble les fonctions chez Cloudflare n'est pas connue du dépôt, et une syntaxe
// refusée bloquerait la publication de tout le site. Le retrait se voit aussi plus tôt.
// ==========================================================================

import { lireFormatSessions, valeurDebut, CONSERVATION_SESSIONS_JOURS } from './_commun.js';
import { REPRISES } from './_reprises.js';

const JOUR_MS = 86400000;
const MARGE_MS = 6 * 3600000;                              // une session se prolonge quelques heures (functions/_stats.js)
const DUREE_PARTIE_MAX = 2 * 3600;                         // secondes, même plafond que functions/_stats.js
const DEPART_RAPIDE_S = 10;
const DETAIL_JOURS = CONSERVATION_SESSIONS_JOURS - 2;      // au-delà, une partie peut être déjà effacée en partie
export const AGE_MIN_JOURS = 14;
export const VRAIE_PARTIE_S = 60;
export const PARTIE_COURTE_S = 180;
export const FICHES_MAX = 40;                              // Cloudflare : 50 appels extérieurs au plus par requête

const ID_JEU = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const jourTexte = (ms) => new Date(ms).toISOString().slice(0, 10);

// --- Dépôt public ------------------------------------------------------------------

// Fichier JSON de la branche principale : { statut, donnees } (donnees : null s'il est illisible).
async function lireFichierDepot(env, chemin) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return { statut: 0, donnees: null };
  try {
    const reponse = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/contents/${chemin}`, {
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github.raw+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'jeux-en-ligne-idees',
      },
      signal: AbortSignal.timeout(8000),
    });
    return { statut: reponse.status, donnees: reponse.ok ? await reponse.json() : null };
  } catch (erreur) {
    console.error(`Lecture de ${chemin} sur GitHub impossible :`, erreur);
    return { statut: 0, donnees: null };
  }
}

/** Jeux retirés : { <id>: { le, vers, raison } } ; null si la liste est illisible. Fichier absent : aucun. */
export async function lireRetires(env) {
  const { statut, donnees } = await lireFichierDepot(env, 'jeux-retires.json');
  if (statut === 404) return {};
  if (!donnees || typeof donnees !== 'object' || Array.isArray(donnees)) return null;
  return Object.fromEntries(Object.entries(donnees).filter(([id, r]) => ID_JEU.test(id) && r && typeof r === 'object'));
}

const JOUR_VALIDE = /^\d{4}-\d{2}-\d{2}$/;

/** Sorties des jeux repris : { parJour, dates: Map id → { le, premier } } ; null si illisible. le : null = en attente (pause). */
export async function lireSorties(env) {
  const { statut, donnees } = await lireFichierDepot(env, 'sorties.json');
  if (statut === 404) return { parJour: 1, dates: new Map() };
  if (!donnees || !Number.isInteger(donnees.par_jour) || !donnees.dates || typeof donnees.dates !== 'object') return null;
  const premiers = Array.isArray(donnees.premiers) ? donnees.premiers : [];
  return {
    parJour: donnees.par_jour,
    dates: new Map(Object.entries(donnees.dates).filter(([id, le]) => ID_JEU.test(id) && (le === null || JOUR_VALIDE.test(le)))
      .map(([id, le]) => [id, { le, premier: premiers.includes(id) }])),
  };
}

/** Le jeu attend-il encore son passage dans les Nouveautés ? */
export const attendSortie = (sortie, jour) => !!sortie && (sortie.le === null || sortie.le > jour);

// Ce que le tableau montre d'un jeu (mêmes champs dans catalog.json et dans game.json).
const ficheDe = (j) => ({
  titre: j.title,
  genres: [j.genre, ...(Array.isArray(j.genres_secondaires) ? j.genres_secondaires : [])].filter(Boolean),
  ages: j.ages || '',
  multi: !!(j.multijoueur || j.temps_reel || j.province),
  ajoute: j.added || null,
});

/** Fiches de jeux absents du catalogue (retirés) : { <id>: fiche }, FICHES_MAX au plus ; ne lit pas la base. */
export async function lireFiches(env, ids) {
  const demandes = [...new Set(ids)].filter((id) => typeof id === 'string' && id.length <= 80 && ID_JEU.test(id)).slice(0, FICHES_MAX);
  const lues = await Promise.all(demandes.map(async (id) => [id, (await lireFichierDepot(env, `games/${id}/game.json`)).donnees]));
  return Object.fromEntries(lues.filter(([, j]) => typeof j?.title === 'string').map(([id, j]) => [id, ficheDe(j)]));
}

// --- Requêtes ------------------------------------------------------------------------
// Chaque ligne porte « depuis » : 0 = tout ce que la base garde, 1 = depuis la reprise (jeux
// refaits seulement). « des » : premier instant (ou premier jour) après la date de reprise.

// Parties gardées. NOT INDEXED : la fenêtre couvre presque toute la table, et l'index
// sessions_debut ne contient pas visitor_id ; en passer par lui lirait chaque ligne deux fois.
const SQL_PARTIES = `
  WITH refaits AS (SELECT json_extract(value, '$[0]') AS jeu, json_extract(value, '$[1]') AS des FROM json_each(?)),
  parties AS MATERIALIZED (
    SELECT jeu_id AS jeu, visitor_id AS joueur, MIN(debut) AS debut, MIN(SUM(duree_secondes), ${DUREE_PARTIE_MAX}) AS duree,
      MAX(game_completed) AS gagnee, MAX(is_replay) AS relance
    FROM sessions NOT INDEXED
    WHERE debut >= ? AND visitor_id IS NOT NULL
    GROUP BY visitor_id, started_at, jeu_id
    HAVING MIN(debut) >= ?
  ),
  toutes AS (
    SELECT 0 AS depuis, jeu, joueur, duree, gagnee, relance FROM parties
    UNION ALL
    SELECT 1, p.jeu, p.joueur, p.duree, p.gagnee, p.relance FROM parties p JOIN refaits r ON r.jeu = p.jeu AND p.debut >= r.des
  ),
  rangees AS (
    SELECT *, ROW_NUMBER() OVER (PARTITION BY depuis, jeu ORDER BY duree) AS rang, COUNT(*) OVER (PARTITION BY depuis, jeu) AS nombre
    FROM toutes
  )
  SELECT depuis, jeu, COUNT(*) AS lancements, COUNT(DISTINCT joueur) AS joueurs, MAX(duree) AS longue,
    ROUND(AVG(CASE WHEN rang IN ((nombre + 1) / 2, (nombre + 2) / 2) THEN duree END)) AS mediane,
    SUM(duree < ${DEPART_RAPIDE_S}) AS rapides, SUM(relance) AS relances, SUM(gagnee) AS victoires
  FROM rangees GROUP BY depuis, jeu`;

// Jours plus anciens que les parties gardées : clé (game_id, day), jeu par jeu.
// « plafond » : le plus grand temps total d'un jour, qu'aucune partie n'a pu dépasser.
const SOMMES_JOURS = `SUM(d.launches) AS lancements, SUM(d.quick_quit_count) AS rapides, SUM(d.replay_count) AS relances,
    SUM(d.completed_count) AS victoires, MAX(ROUND(d.avg_duration * d.launches)) AS plafond`;
const SQL_JOURS = `
  SELECT 0 AS depuis, d.game_id AS jeu, ${SOMMES_JOURS}
  FROM json_each(?) j CROSS JOIN game_stats_daily d ON d.game_id = j.value AND d.day < ?
  GROUP BY d.game_id
  UNION ALL
  SELECT 1, d.game_id, ${SOMMES_JOURS}
  FROM json_each(?) r CROSS JOIN game_stats_daily d
    ON d.game_id = json_extract(r.value, '$[0]') AND d.day >= json_extract(r.value, '$[1]') AND d.day < ?
  GROUP BY d.game_id`;

const SQL_VOTES = `
  SELECT 0 AS depuis, game_id AS jeu, SUM(value = 1) AS pour, SUM(value = -1) AS contre FROM votes GROUP BY game_id
  UNION ALL
  SELECT 1, v.game_id, SUM(v.value = 1), SUM(v.value = -1)
  FROM json_each(?) r CROSS JOIN votes v ON v.game_id = json_extract(r.value, '$[0]') AND v.created_at >= json_extract(r.value, '$[1]')
  GROUP BY v.game_id`;

// Traces laissées dans les profils : étoile ou jeu terminé, et temps de jeu des joueurs
// qui ont commencé quand les parties ne sont plus gardées.
const SQL_PROFILS = `
  WITH refaits AS (SELECT json_extract(value, '$[0]') AS jeu, json_extract(value, '$[1]') AS des FROM json_each(?))
  SELECT p.jeu AS jeu, MAX(COALESCE(p.etoiles, 0) > 0 OR p.termine IS NOT NULL) AS reussi, MAX(CASE WHEN p.premiere < ? THEN p.secondes END) AS temps,
    MAX(COALESCE(p.etoiles_le, 0) >= r.des OR COALESCE(p.termine, 0) >= r.des) AS reussi_depuis,
    MAX(CASE WHEN p.premiere >= r.des AND p.premiere < ? THEN p.secondes END) AS temps_depuis
  FROM profils_jeux p LEFT JOIN refaits r ON r.jeu = p.jeu
  GROUP BY p.jeu`;

const SQL_PREMIER_JOUR = "SELECT day AS jour FROM game_stats_days WHERE status = 'done' ORDER BY day LIMIT 1";

// Lignes d'une requête. Table pas encore créée (base neuve : les tables naissent au premier
// usage, functions/_stats.js et _profil.js) : aucune ligne, plutôt que de la créer ici.
async function lire(env, sql, ...valeurs) {
  try {
    return (await env.DB.prepare(sql).bind(...valeurs).all()).results || [];
  } catch (erreur) {
    if (/no such (table|column)/i.test(String(erreur?.message || erreur))) return [];
    throw erreur;
  }
}

const parCle = (lignes) => new Map(lignes.map((l) => [`${l.depuis}|${l.jeu}`, l]));

// --- Filtres ---------------------------------------------------------------------------

/**
 * « Jamais joué » ou « vite abandonné » ? Au plus un des deux.
 * jours : jours en ligne (null : jeu retiré ou absent du site) ; longue : plus longue partie
 * gardée ; plafond, temps, reussi : traces plus anciennes (voir l'en-tête).
 */
export function classer({ jours, lancements, longue, plafond, temps, reussi, votes }) {
  if (jours === null || jours < AGE_MIN_JOURS || votes > 0) return { jamais: false, vite: false };
  const possible = Math.max(longue || 0, plafond || 0, temps || 0);   // durée qu'une partie a pu atteindre
  const jamais = possible < VRAIE_PARTIE_S && !reussi;
  return { jamais, vite: !jamais && lancements > 0 && possible <= PARTIE_COURTE_S };
}

// --- Lecture ------------------------------------------------------------------------------

/**
 * Données de l'onglet « Analyse ». jeux : Map id → entrée du catalogue (lireJeux).
 * Renvoie { jour, detailDepuis, statsDepuis, retiresLus, parJour, jeux: [{ id, titre, genres, ages,
 * multi, ajoute, jours, retire, reprise, sortie, total, depuis }] } ; titre null : fiche à demander
 * (lireFiches) ; parJour null : sorties.json illisible ; sortie : { le, premier } d'un jeu en attente.
 */
export async function lireAnalyse(env, jeux, maintenant = Date.now()) {
  const format = await lireFormatSessions(env);
  if (!format.stats) throw new Error('colonnes des statistiques absentes de la table sessions');
  const aujourdhui = Math.floor(maintenant / JOUR_MS) * JOUR_MS;
  const detail = aujourdhui - DETAIL_JOURS * JOUR_MS;
  const jourDetail = jourTexte(detail);

  // Le jour de la reprise mélange l'ancien jeu et le nouveau : on compte à partir du lendemain.
  const refaits = Object.entries(REPRISES).filter(([, r]) => r.verdict === 'refait' && Number.isFinite(Date.parse(r.le)))
    .map(([id, r]) => [id, Date.parse(r.le) + JOUR_MS]);
  const refaitsAvec = (valeur) => JSON.stringify(refaits.map(([id, ms]) => [id, valeur(ms)]));
  const refaitsMs = refaitsAvec((ms) => ms);

  const [retires, sorties] = await Promise.all([lireRetires(env), lireSorties(env)]);
  const jour = jourTexte(aujourdhui);
  const ids = [...new Set([...jeux.keys(), ...Object.keys(retires || {}), ...Object.keys(REPRISES)])];

  const [parties, joursAnciens, votes, profils, premier] = await Promise.all([
    lire(env, SQL_PARTIES, refaitsAvec((ms) => valeurDebut(format, ms)), valeurDebut(format, detail - MARGE_MS), valeurDebut(format, detail)).then(parCle),
    lire(env, SQL_JOURS, JSON.stringify(ids), jourDetail, refaitsAvec(jourTexte), jourDetail).then(parCle),
    lire(env, SQL_VOTES, refaitsMs).then(parCle),
    lire(env, SQL_PROFILS, refaitsMs, detail, detail).then((l) => new Map(l.map((x) => [x.jeu, x]))),
    lire(env, SQL_PREMIER_JOUR),
  ]);
  const statsDepuis = premier[0]?.jour ?? null;

  const mesurer = (id, depuis, jours) => {
    const p = parties.get(`${depuis}|${id}`);
    const a = joursAnciens.get(`${depuis}|${id}`);
    const v = votes.get(`${depuis}|${id}`);
    const f = profils.get(id);
    const somme = (cle) => (p?.[cle] || 0) + (a?.[cle] || 0);
    const lancements = somme('lancements');
    // Jamais lancé : 0. Lancé, mais toutes ses parties sont effacées : null (« on ne sait plus »).
    const detaille = (cle) => (p ? p[cle] : lancements ? null : 0);
    const pour = v?.pour || 0;
    const contre = v?.contre || 0;
    const traces = { plafond: a?.plafond ?? null, temps: (depuis ? f?.temps_depuis : f?.temps) ?? null, reussi: !!(depuis ? f?.reussi_depuis : f?.reussi) };
    return {
      lancements, joueurs: detaille('joueurs'), mediane: detaille('mediane'), longue: detaille('longue'),
      rapides: somme('rapides'), relances: somme('relances'), victoires: somme('victoires'), pour, contre,
      recents: p?.lancements || 0, traces,
      ...classer({ jours, lancements, longue: p?.longue, ...traces, votes: pour + contre }),
    };
  };

  const enLigneDepuis = (jour) => Math.floor((aujourdhui - Date.parse(jour)) / JOUR_MS);
  const lignes = ids.map((id) => {
    const publie = jeux.get(id);
    const reprise = Object.hasOwn(REPRISES, id) ? REPRISES[id] : null;
    // Retiré : dans la liste, ou absent du site alors qu'il a été repris.
    const retire = retires && Object.hasOwn(retires, id) ? { le: retires[id].le, vers: retires[id].vers, raison: retires[id].raison } : publie ? null : {};
    const fiche = publie ? ficheDe(publie) : { titre: null, genres: [], ages: '', multi: false, ajoute: null };
    const jours = retire || !fiche.ajoute ? null : enLigneDepuis(fiche.ajoute);
    const refait = refaits.some(([jeu]) => jeu === id);
    const sortie = publie ? sorties?.dates.get(id) : null;
    return {
      id, ...fiche, jours, retire, reprise, sortie: attendSortie(sortie, jour) ? sortie : null,
      total: mesurer(id, 0, jours),
      depuis: refait ? mesurer(id, 1, jours === null ? null : enLigneDepuis(reprise.le)) : null,
    };
  });
  return { jour, detailDepuis: jourDetail, statsDepuis, retiresLus: retires !== null, parJour: sorties?.parJour ?? null, jeux: lignes };
}

// --- Issues : retirer, rétablir, sorties dans les Nouveautés -----------------------------------
// Lues par .github/workflows/retirer-jeu.yml : rubriques « Jeu » (ou « Nombre » pour le rythme),
// « Action » et « Raison », rien d'autre. Dépôt public : ni auteur, ni chiffre de joueurs.

export const ETIQUETTE_RETRAIT = 'retrait-jeu';
export const RAISON_MAX = 200;
export const PAR_JOUR_MAX = 3;          // comme scripts/sorties.mjs
const ACTIONS = { retirer: 'Retrait', retablir: 'Rétablir', premier: 'Nouveautés', maintenant: 'Nouveautés', rythme: 'Nouveautés' };
/** Actions sur un jeu qui attend son passage dans les Nouveautés. */
export const ACTIONS_SORTIE = ['premier', 'maintenant'];

/** Raison sur une ligne, sans ce que GitHub ou le workflow liraient autrement (mention, balise, rubrique). */
export const nettoyerRaison = (texte) => String(texte ?? '').replace(/[<>@`]/g, '').replace(/\s+/g, ' ').replace(/^[\s#*_=-]+/, '').trim();

/** Problème d'une demande (texte à montrer), ou null. */
export function problemeRetrait({ jeu, action, raison, nombre }) {
  if (typeof action !== 'string' || !Object.hasOwn(ACTIONS, action)) return 'Action inconnue.';
  if (action === 'rythme') return Number.isInteger(nombre) && nombre >= 0 && nombre <= PAR_JOUR_MAX ? null : `Choisis de 0 à ${PAR_JOUR_MAX} jeux par jour.`;
  if (typeof jeu !== 'string' || !ID_JEU.test(jeu)) return 'Jeu inconnu : recharge la page.';
  if (raison.length > RAISON_MAX) return `La raison ne doit pas dépasser ${RAISON_MAX} caractères.`;
  if (/\p{N}/u.test(raison)) return "La raison est publique : écris-la sans aucun chiffre.";
  return null;
}

const PRECISIONS = { premier: ' : en premier', maintenant: ' : aujourd\'hui' };

export const issueRetrait = ({ jeu, titre, action, raison, nombre }) => {
  const rubriques = action === 'rythme' ? { Nombre: nombre, Action: action }
    : { Jeu: jeu, Action: action, ...(ACTIONS_SORTIE.includes(action) ? {} : { Raison: raison }) };
  const quoi = action === 'rythme' ? (nombre ? `${nombre} ${nombre > 1 ? 'jeux repris' : 'jeu repris'} par jour` : 'jeux repris en pause') : `${titre}${PRECISIONS[action] ?? ''}`;
  return {
    title: `[${ACTIONS[action]}] ${quoi}`,
    body: `${Object.entries(rubriques).map(([nom, texte]) => `### ${nom}\n\n${texte}`).join('\n\n').trimEnd()}\n`,
    labels: [ETIQUETTE_RETRAIT],
  };
};
