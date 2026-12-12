// ==========================================================================
// Nouveautés — logique du serveur (docs/cadrage-fidelisation.md, section 14.15)
//
// Le propriétaire écrit des annonces dans la page privée /idees (onglet
// « Nouveautés », functions/api/idees.js, derrière Cloudflare Access) ; elles
// sont montrées en bannière en haut de l'accueil (public/nouveautes.js).
// Elles arrivent sur l'appareil avec l'état du profil (etatComplet et
// synchroniser de functions/_profil.js) : aucun appel au serveur en plus.
//
// Table nouveautes (créée par preparerTablesProfil, functions/_profil.js ;
// référence : migrations/0008_nouveautes.sql) :
//   textes        JSON { fr: { titre, texte, details }, en: {…}, es, pt, de } ;
//                 le français est obligatoire, les autres langues facultatives
//   cible         'tous' | 'sans-pseudo' | 'avec-pseudo'
//   action        bouton de la bannière, liste fermée (NOUVEAUTES_ACTIONS)
//   rappel_jours  croix : la bannière revient au bout de N jours (0 : jamais)
//   debut, fin    ms ; fin NULL : sans fin
//   active        0 : retirée (gardée dans la liste de /idees)
// Aucune donnée sur les joueurs : ce qui a été vu ou fermé reste sur l'appareil.
// Les textes ne sont jamais interprétés comme du HTML (textContent côté page).
// ==========================================================================

import * as R from '../public/profil-reglages.js';

// --- Contrôle d'une nouveauté envoyée par /idees ----------------------------------

// Texte d'un champ : espaces et retours à la ligne gardés, caractères de contrôle retirés.
function propre(valeur, multiligne = false) {
  if (typeof valeur !== 'string') return '';
  let s = valeur.replace(/\r\n?/g, '\n').normalize('NFC');
  s = multiligne
    ? s.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').replace(/\n{3,}/g, '\n\n')
    : s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ');
  return s.trim();
}

const longueur = (s) => [...s].length;

/**
 * Nouveauté proposée → { nouveaute } (prête à enregistrer) ou { erreur } (message en français,
 * affiché dans /idees). corps : { textes, cible, action, rappel, debut, fin, active }.
 */
export function controlerNouveaute(corps) {
  const brut = corps?.textes && typeof corps.textes === 'object' ? corps.textes : {};
  const textes = {};
  for (const lang of R.NOUVEAUTES_LANGUES) {
    const t = brut[lang] && typeof brut[lang] === 'object' ? brut[lang] : {};
    const titre = propre(t.titre);
    const texte = propre(t.texte);
    const details = propre(t.details, true);
    if (!titre && !texte && !details) continue;
    const nom = lang.toUpperCase();
    if (!titre || !texte) return { erreur: `${nom} : le titre et la phrase vont ensemble (ou laisse la langue vide).` };
    if (longueur(titre) > R.NOUVEAUTE_TITRE_MAX) return { erreur: `${nom} : titre de ${R.NOUVEAUTE_TITRE_MAX} caractères au plus.` };
    if (longueur(texte) > R.NOUVEAUTE_TEXTE_MAX) return { erreur: `${nom} : phrase de ${R.NOUVEAUTE_TEXTE_MAX} caractères au plus.` };
    if (longueur(details) > R.NOUVEAUTE_DETAILS_MAX) return { erreur: `${nom} : texte complet de ${R.NOUVEAUTE_DETAILS_MAX} caractères au plus.` };
    textes[lang] = details ? { titre, texte, details } : { titre, texte };
  }
  if (!textes.fr) return { erreur: 'Le titre et la phrase en français sont obligatoires.' };
  const cible = R.NOUVEAUTES_CIBLES.includes(corps?.cible) ? corps.cible : null;
  if (!cible) return { erreur: 'Choisis qui voit la nouveauté.' };
  const action = R.NOUVEAUTES_ACTIONS.includes(corps?.action) ? corps.action : null;
  if (!action) return { erreur: 'Bouton inconnu.' };
  const rappel = Number(corps?.rappel ?? 0);
  if (!Number.isInteger(rappel) || rappel < 0 || rappel > R.NOUVEAUTE_RAPPEL_MAX) {
    return { erreur: `Retour après la croix : de 0 à ${R.NOUVEAUTE_RAPPEL_MAX} jours.` };
  }
  const debut = Number(corps?.debut);
  if (!Number.isSafeInteger(debut) || debut <= 0) return { erreur: 'Date de début invalide.' };
  const fin = corps?.fin == null || corps.fin === '' ? null : Number(corps.fin);
  if (fin !== null && (!Number.isSafeInteger(fin) || fin <= debut)) return { erreur: 'La fin doit venir après le début.' };
  return { nouveaute: { textes, cible, action, rappel_jours: rappel, debut, fin, active: corps?.active === false ? 0 : 1 } };
}

// --- Lecture et écriture (/idees) ----------------------------------------------------

function versObjet(l) {
  let textes = {};
  try { textes = JSON.parse(l.textes) || {}; } catch { /* ligne abîmée : sans textes */ }
  return {
    id: l.id, textes, cible: l.cible, action: l.action, rappel: l.rappel_jours,
    debut: l.debut, fin: l.fin ?? null, active: l.active === 1, creeLe: l.cree_le, majLe: l.maj_le,
  };
}

/** Toutes les nouveautés (onglet « Nouveautés » de /idees), les plus récentes d'abord. */
export async function listerNouveautes(env) {
  const { results } = await env.DB.prepare('SELECT * FROM nouveautes ORDER BY debut DESC, id DESC LIMIT 200').all();
  return (results || []).map(versObjet);
}

/** Crée (sans id) ou remplace (avec id) une nouveauté contrôlée. Renvoie son id, ou null si l'id n'existe pas. */
export async function enregistrerNouveaute(env, n, id = null, maintenant = Date.now()) {
  const textes = JSON.stringify(n.textes);
  if (id) {
    const r = await env.DB.prepare(`UPDATE nouveautes SET textes = ?, cible = ?, action = ?, rappel_jours = ?, debut = ?, fin = ?,
      active = ?, maj_le = ? WHERE id = ?`).bind(textes, n.cible, n.action, n.rappel_jours, n.debut, n.fin, n.active, maintenant, id).run();
    oublierCache();
    return r?.meta?.changes ? id : null;
  }
  const r = await env.DB.prepare(`INSERT INTO nouveautes (textes, cible, action, rappel_jours, debut, fin, active, cree_le, maj_le)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(textes, n.cible, n.action, n.rappel_jours, n.debut, n.fin, n.active, maintenant, maintenant).run();
  oublierCache();
  return r?.meta?.last_row_id ?? null;
}

/** Efface une nouveauté. */
export async function effacerNouveaute(env, id) {
  await env.DB.prepare('DELETE FROM nouveautes WHERE id = ?').bind(id).run();
  oublierCache();
}

// --- Nouveautés envoyées aux appareils ------------------------------------------------

// Copie gardée par cette instance du serveur (NOUVEAUTES_CACHE_S) : l'état du profil est
// demandé souvent, la liste change rarement. Une modification dans /idees vide la copie de
// l'instance qui l'a reçue ; les autres la relisent au plus une minute après.
let cache = { db: null, le: 0, liste: [] };
export function oublierCache() { cache = { db: null, le: 0, liste: [] }; }

/**
 * Nouveautés actives pour l'état du profil : en cours, ou qui commencent dans moins d'un jour
 * (l'appareil les montre à l'heure exacte), NOUVEAUTES_ENVOYEES_MAX au plus, les plus récentes
 * d'abord. [{ id, textes, cible, action, rappel, debut, fin }]. Une panne de lecture ne bloque
 * jamais le profil : liste vide.
 */
export async function nouveautesPubliques(env, maintenant = Date.now()) {
  // Même base, copie de moins d'une minute (une horloge qui recule : on relit).
  if (cache.db === env.DB && maintenant >= cache.le && maintenant - cache.le < R.NOUVEAUTES_CACHE_S * 1000) return cache.liste;
  try {
    const { results } = await env.DB.prepare(`SELECT * FROM nouveautes WHERE active = 1 AND debut <= ? AND (fin IS NULL OR fin > ?)
      ORDER BY debut DESC, id DESC LIMIT ?`).bind(maintenant + R.NOUVEAUTES_AVANCE_MS, maintenant, R.NOUVEAUTES_ENVOYEES_MAX).all();
    const liste = (results || []).map(versObjet).map(({ active, creeLe, majLe, ...n }) => n);
    cache = { db: env.DB, le: maintenant, liste };
    return liste;
  } catch (erreur) {
    console.error('Nouveautés illisibles :', erreur);
    return [];
  }
}
