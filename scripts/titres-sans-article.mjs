// ==========================================================================
// titres-sans-article.mjs — titres de jeux sans article au début
//
// Règle du propriétaire (29 novembre 2026) : le titre d'un jeu ne commence
// jamais par un article défini ou indéfini, dans aucune des 5 langues
// (« Petit renard des neiges », pas « Le petit renard des neiges »). Les
// articles à l'intérieur du titre restent (« Tour de Contrôle »).
//
// Utilisé par :
//   scripts/regles-seo.mjs  contrôle du champ "title" de game.json (bloquant)
//   scripts/idees.mjs       titre des idées de jeux, corrigé à l'ajout
//
//   articleEnTete(titre, langue)  → l'article trouvé au début, ou null
//   sansArticle(titre, langue)    → le titre sans cet article, première
//                                   lettre en majuscule ; en allemand,
//                                   l'adjectif qui suit prend la forme sans
//                                   article (« Der kleine Fuchs » → « Kleiner
//                                   Fuchs ») : à relire, c'est une aide.
//
// CLI : node scripts/titres-sans-article.mjs "<titre>" [langue]
// Aucune dépendance.
// ==========================================================================

// Articles qui ne doivent pas ouvrir un titre, par langue. Les prépositions
// contractées (du, au, aux, del, zum…) ne sont pas des articles : elles restent
// permises (« Au pays des… » garderait un sens).
const ARTICLES = {
  fr: /^(?:(le|la|les|un|une|des)\s+|(l['’])\s*)/i,
  en: /^(the|an?)\s+/i,
  es: /^(el|la|los|las|un|una|unos|unas)\s+/i,
  pt: /^(o|a|os|as|um|uma|uns|umas)\s+/i,
  de: /^(der|die|das|ein|eine)\s+/i,
};

export const LANGUES_ARTICLES = Object.keys(ARTICLES);

// Titres permis malgré leur premier mot : il n'y est pas un article
// (« Un pas » = un seul pas, comme dans « un, deux, trois… »). Vaut aussi pour
// un titre_seo qui commence par l'un d'eux.
const TITRES_PERMIS = new Set([
  'Un Pas, Ils Avancent', 'One Step, They Advance', 'Un paso, ellos avanzan',
  'Um passo, eles avançam', 'Ein Schritt, sie kommen näher',
].map((t) => t.toLowerCase()));
const permis = (titre) => [...TITRES_PERMIS].some((t) => titre.trim().toLowerCase().startsWith(t));

export function articleEnTete(titre, langue = 'fr') {
  const re = ARTICLES[langue];
  if (!re || typeof titre !== 'string') return null;
  if (permis(titre)) return null;
  const m = titre.trim().match(re);
  return m ? (m[1] || m[2]) : null;
}

function majuscule(texte) {
  return texte ? texte.charAt(0).toLocaleUpperCase() + texte.slice(1) : texte;
}

export function sansArticle(titre, langue = 'fr') {
  if (typeof titre !== 'string') return titre;
  const re = ARTICLES[langue];
  const propre = titre.trim();
  if (permis(propre)) return titre;
  const m = re && propre.match(re);
  if (!m) return titre;
  let reste = propre.slice(m[0].length);
  if (langue === 'de') reste = declinaisonForte(m[1].toLowerCase(), reste);
  return majuscule(reste);
}

// Allemand : sans article, l'adjectif épithète prend la déclinaison forte.
// L'adjectif est le premier mot s'il finit par -e ou -en et que le mot suivant
// commence par une majuscule (le nom) : der kleine Fuchs → kleiner Fuchs,
// das große Derby → großes Derby, die kleinen Köche (pluriel) → kleine Köche,
// die große Reise (féminin) ne change pas, der Oberste Draht → Oberster Draht.
function declinaisonForte(article, reste) {
  const m = reste.match(/^(\p{L}[\p{L}-]*?)(en|e)(\s+\p{Lu})/u);
  if (!m) return reste;
  const [tout, racine, fin, suite] = m;
  let nouvelle = racine + fin;
  if (article === 'der' && fin === 'e') nouvelle = racine + 'er';
  else if (article === 'das' && fin === 'e') nouvelle = racine + 'es';
  else if (article === 'die' && fin === 'en') nouvelle = racine + 'e';
  return nouvelle + suite + reste.slice(tout.length);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('titres-sans-article.mjs')) {
  const [titre, langue = 'fr'] = process.argv.slice(2);
  if (titre) console.log(sansArticle(titre, langue));
}
