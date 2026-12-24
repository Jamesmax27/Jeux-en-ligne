// ==========================================================================
// POST /api/stats-boucle — ce que les chiffres des joueurs apprennent à la boucle de nuit
// Appelé par GitHub Actions (scripts/joueurs.mjs), jamais par un navigateur.
//
// En-tête : Authorization: Bearer <STATS_SECRET> (même secret que /api/stats-jour).
// Corps :
//   { "demande": "familles" }
//       → { "du", "au", "familles": [{ "type", "id", "jeux", "attrait", "accroche", "relance", "fin",
//           "duree", "avis" }] } : chaque famille (genre, univers, âge, façon de jouer) comparée à la
//         moyenne du site, « plus », « egal » ou « moins » ;
//   { "demande": "ameliorer", "exclure": ["id", …] }
//       → { "jeu": { "id", "defauts": […] } | null } : le bon jeu à améliorer cette semaine.
//
// Le dépôt est public, les journaux de ses workflows aussi : jamais de nombre ni de classement de jeux dans
// la réponse (functions/_stats.js, « Résumé pour la boucle de nuit »). Lecture seule.
// ==========================================================================

import { json, bonSecret, lireJeux } from '../_commun.js';
import { familles, jeuAAmeliorer } from '../_stats.js';
import { trancheDeAge } from '../../public/taxonomie.js';

export async function onRequest({ request, env }) {
  if (request.method !== 'POST') return json({ erreur: 'Méthode non autorisée.' }, 405, { Allow: 'POST' });
  if (!env.STATS_SECRET || !env.DB) {
    console.error('STATS_SECRET ou la base DB ne sont pas configurés.');
    return json({ erreur: 'Indisponible.' }, 503);
  }
  if (!(await bonSecret(request, env.STATS_SECRET))) return json({ erreur: 'Accès refusé.' }, 401);
  const corps = await request.json().catch(() => null);
  if (!['familles', 'ameliorer'].includes(corps?.demande)) return json({ erreur: 'Demande inconnue.' }, 400);

  try {
    const jeux = await lireJeux(env, request);
    if (!jeux) return json({ erreur: 'Catalogue illisible.' }, 503);
    if (corps.demande === 'familles') return json(await familles(env, jeux, trancheDeAge));
    const exclus = new Set((Array.isArray(corps.exclure) ? corps.exclure : []).slice(0, 5000).map(String));
    return json({ jeu: await jeuAAmeliorer(env, jeux, exclus) });
  } catch (erreur) {
    console.error('Résumé pour la boucle impossible :', erreur);
    return json({ erreur: 'Calcul impossible pour le moment.' }, 503);
  }
}
