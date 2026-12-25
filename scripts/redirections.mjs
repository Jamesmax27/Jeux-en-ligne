// ==========================================================================
// redirections.mjs — règles de public/_redirects (Cloudflare Pages)
//
// Un seul endroit pour écrire, lire, suivre et compter les règles : le
// générateur (scripts/pages-seo.mjs), le serveur local (scripts/serve.mjs), le
// contrôle du référencement (scripts/verifier-seo.mjs) et le test du retrait
// (scripts/tester-retrait.mjs) voient donc la même chose que Cloudflare.
//
// Deux sortes de règles, comptées à part par Cloudflare :
//   - fixes : adresse exacte, avec ou sans « / » final (2 000 au plus) ;
//   - à motif : « * » (n'importe quelle suite de caractères) ou « :nom » (un
//     morceau d'adresse, sans « / ») ; 100 au plus. Une règle fixe placée après
//     une règle à motif compte comme une règle à motif : les fixes d'abord.
// Cloudflare essaie d'abord les règles fixes, puis les motifs dans l'ordre du
// fichier, même si une page existe à cette adresse : un motif ne doit donc
// jamais couvrir une page publiée (compacter() s'en assure).
//
// Économie : « /en/worlds/animaux/ » et « /en/worlds/animaux » tiennent en une
// règle, « /en/worlds/animaux* », prise sur les 100 motifs, libres sinon.
// Aucune dépendance : Node.js 18 ou plus suffit.
// ==========================================================================

export const MAX_REDIRECTIONS = 2000;      // limite Cloudflare Pages : règles fixes
export const MAX_MOTIFS = 100;             // limite Cloudflare Pages : règles à motif
export const ALERTE_REDIRECTIONS = 1800;   // avertissement dans le journal du build
export const ARRET_REDIRECTIONS = 1900;    // le build échoue (sauf sur Cloudflare) : 100 règles avant la limite

const A_MOTIF = /\*|:[A-Za-z]\w*/;
const echapperRegExp = (t) => t.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');

/**
 * Range des règles [source, cible] : { fixes, motifs }, deux listes de [source, cible].
 *   fixes      règles d'une seule adresse ;
 *   doubles    règles dont la source (terminée par « / ») vaut avec et sans « / » final :
 *              un motif « source* » tant qu'il reste de la place, sinon deux règles fixes ;
 *   motifs     motifs déjà écrits, prioritaires sur les places ;
 *   publiees   adresses des pages publiées : aucun motif ne doit en couvrir une.
 */
export function compacter({ fixes = [], doubles = [], motifs = [], publiees = [] }) {
  const autres = [...publiees, ...fixes.map(([s]) => s), ...doubles.map(([s]) => s)];
  const r = { fixes: [...fixes], motifs: [...motifs] };
  for (const [source, cible] of doubles) {
    const court = source.replace(/\/$/, '');
    // « /en/worlds/sport* » avalerait la page /en/worlds/sports/ : deux règles fixes dans ce cas.
    const sur = autres.every((a) => a === source || !a.startsWith(court));
    if (sur && r.motifs.length < MAX_MOTIFS) r.motifs.push([`${court}*`, cible]);
    else r.fixes.push([source, cible], [court, cible]);
  }
  return r;
}

/** Texte de _redirects : commentaire, règles fixes, puis motifs. */
export function texteRedirections({ fixes, motifs }, commentaire) {
  return `# ${commentaire}\n${[...fixes, ...motifs].map(([s, c]) => `${s} ${c} 301\n`).join('')}`;
}

/**
 * Règles d'un fichier _redirects, lues comme Cloudflare :
 * { fixes: Map source → { cible, code }, motifs: [{ source, cible, code, motif }], doublons: [source] }.
 */
export function lireRedirections(texte) {
  const fixes = new Map();
  const motifs = [];
  const doublons = [];
  const vues = new Set();
  for (const ligne of String(texte).split(/\r?\n/)) {
    const [source, cible, code] = ligne.trim().split(/\s+/);
    if (!source || source.startsWith('#')) continue;
    if (vues.has(source)) { doublons.push(source); continue; }
    vues.add(source);
    const regle = { cible, code: Number(code) || 302 };
    if (!motifs.length && !A_MOTIF.test(source)) { fixes.set(source, regle); continue; }
    const motif = source.split('*').map(echapperRegExp).join('(?<splat>.*)').replace(/:([A-Za-z]\w*)/g, '(?<$1>[^/]+)');
    motifs.push({ source, ...regle, motif: new RegExp(`^${motif}$`) });
  }
  return { fixes, motifs, doublons };
}

/** Redirection d'un chemin d'adresse : { cible, code, source }, ou null (la page est servie). */
export function suivre(regles, chemin) {
  const fixe = regles.fixes.get(chemin);
  if (fixe) return { ...fixe, source: chemin };
  for (const { source, cible, code, motif } of regles.motifs) {
    const m = motif.exec(chemin);
    if (!m) continue;
    let arrivee = cible;
    for (const [nom, valeur] of Object.entries(m.groups || {})) arrivee = arrivee.replaceAll(`:${nom}`, valeur);
    return { cible: arrivee, code, source };
  }
  return null;
}

/**
 * Trop de règles ? { arret: message | null, alerte: message | null }. Sur Cloudflare,
 * seule la vraie limite arrête le build : mieux vaut publier les jeux de la nuit ;
 * le contrôle, lui, s'arrête 100 règles plus tôt.
 */
export function controlerNombre({ fixes, motifs }, { surCloudflare = false } = {}) {
  const compte = `_redirects : ${fixes} règles fixes sur ${MAX_REDIRECTIONS} permises par Cloudflare Pages et ${motifs} à motif sur ${MAX_MOTIFS}`;
  const conseil = 'Cloudflare ignorerait les règles en trop : des adresses déjà connues de Google tomberaient en 404. Retirer moins de jeux, ou passer les plus anciennes règles dans les « Bulk Redirects » de Cloudflare (scripts/redirections.mjs)';
  if (fixes > MAX_REDIRECTIONS || motifs > MAX_MOTIFS) return { arret: `${compte}. ${conseil}`, alerte: null };
  if (fixes > ARRET_REDIRECTIONS) {
    const message = `${compte} : le contrôle s'arrête à ${ARRET_REDIRECTIONS}, avant la limite. ${conseil}`;
    return surCloudflare ? { arret: null, alerte: message } : { arret: message, alerte: null };
  }
  return { arret: null, alerte: fixes > ALERTE_REDIRECTIONS ? `${compte} (le contrôle s'arrête à ${ARRET_REDIRECTIONS})` : null };
}
