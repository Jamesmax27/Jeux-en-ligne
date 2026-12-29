// ==========================================================================
// Jeux-en-ligne — catalogue (page d'accueil)
// Charge catalog.json (généré par scripts/build-catalog.mjs) et affiche les
// jaquettes. Aucune dépendance. Les données des jeux ne sont jamais injectées
// en HTML brut : tout passe par textContent (sécurité).
//
// - Tri : Mieux notés (score de Wilson), Plus populaires (nombre de votes),
//   Populaires aujourd'hui, cette semaine, ce mois-ci (votes des dernières
//   24 h, des 7 et des 30 derniers jours), Nouveautés, De A à Z, Par âge.
//   Votes du monde entier.
// - Recherche juste au-dessus des jeux : les résultats s'affichent pendant la
//   frappe ; « Rechercher » (touche Entrée) ferme le clavier du téléphone.
// - Regroupements : tuiles des raccourcis (au hasard, jeux aimés, hors ligne,
//   multijoueur) et de l'âge, puis petites puces des genres et des univers (listes fermées
//   de taxonomie.js, une ligne chacune, du plus grand nombre de jeux au plus
//   petit, sans « autre » ; la ligne défile si elle ne tient pas). Combinables
//   entre eux, avec le tri et avec la recherche ; chaque tuile ou puce compte
//   ses jeux. Un genre compte les jeux dont c'est le genre principal ou
//   secondaire. Un regroupement encore vide est grisé (« Bientôt »).
// - Sans API des scores (hors connexion…) : tri par nouveautés, sans compteurs.
// - Les jeux déjà gardés sur l'appareil portent un badge « Disponible hors ligne » ;
//   les jeux multijoueurs, l'étiquette « Multi » (en haut à gauche de la jaquette).
//   Les jeux terminés reçoivent un check vert (profil joueur, liste lue sur
//   l'appareil) : posé sur toute carte « a.carte » de la page par
//   profil-pastille.js (marquerTermines de profil.js), y compris celles créées ici.
// - Première ligne (« vitrine »), sans tenir compte des filtres, en deux moitiés :
//   - à gauche, les Nouveautés : les NOUVEAUTES_NOMBRE derniers jeux ajoutés ou
//     repris (« remis », dès que ce jour est arrivé : dateNouveaute de taxonomie.js),
//     jeux pour adolescents compris (choix du propriétaire, 21 novembre 2026 :
//     on les voit arriver), aussi hors connexion ;
//   - à droite, les Tendances : TENDANCES_NOMBRE jeux parmi les plus joués des
//     7 derniers jours (/api/tendances, qui ne donne que leurs identifiants : ni
//     rang, ni chiffre), dans un ordre qui change chaque jour, sans jeu pour
//     adolescents, sans les NOUVEAUTES_EXCLUES premières Nouveautés ni plus de
//     TENDANCES_PAR_GENRE jeux du même genre.
//   Chaque moitié défile : au doigt, à la souris (on attrape la bande), au
//   clavier, avec la barre fine. Ni l'une ni l'autre ne montre de jeu des
//   Archives. Sans API ou sous TENDANCES_MIN jeux, pas de moitié Tendances :
//   les Nouveautés prennent la ligne.
// - Textes en 5 langues (langue.js, i18n/site/*.json). Le titre traduit du jeu
//   est affiché en bandeau sur sa jaquette (les jaquettes n'ont aucun texte).
//   Il y a un accueil par langue (/, /en/…, généré par scripts/pages-seo.mjs) :
//   changer de langue mène à l'accueil de cette langue.
// - Une carte mène à la fiche du jeu dans la langue de la page (chemins.js),
//   d'où le bouton « Jouer » ouvre le lanceur. « Au hasard » lance le jeu.
// - Adresses depuis la racine du site (/catalog.json, /api/…) : la page peut
//   être servie à /en/, /es/…
// ==========================================================================

import { votesEnAttente, envoyerEnAttente, mesVotes, monVote, voter } from './votes.js';
import { activerHorsLigne, jeuxHorsLigne } from './hors-ligne.js';
import { GENRES, UNIVERS, IDS_GENRES, IDS_UNIVERS, ID_AUTRE, TRANCHES_AGE, trancheDeAge, pourAdos, ordreAffichage, dateNouveaute, parNouveaute } from './taxonomie.js';
import { urlJeu, urlLanceur } from './chemins.js';
import {
  t, getLang, demarrerLangue, surChangementLangue, majSeo,
  nomGenre, nomUnivers, titreJeu, descriptionJeu, jeuDisponible, jeuEnFrancais,
} from './langue.js';

const NOUVEAU_JOURS = 7;          // un jeu est « nouveau » pendant 7 jours
const NOUVEAUX_EN_TETE = 2;       // nouveautés intercalées en haut du tri « Mieux notés »
const ARCHIVE_VOTES_MIN = 30;     // archives : plus de 30 votes…
const ARCHIVE_SCORE_MAX = 0.2;    // … et un score inférieur à 0,2 (votes du monde entier)
const DELAI_SCORES = 4000;        // au-delà, on affiche sans attendre l'API
const NOUVEAUTES_NOMBRE = 16;     // jeux de la moitié « Nouveautés » (elle défile ; 4 visibles dès 1 200 px)
const NOUVEAUTES_EXCLUES = 4;     // les 4 premières Nouveautés ne sont pas répétées dans les Tendances
const TENDANCES_NOMBRE = 16;      // jeux de la moitié « Tendances » (/api/tendances en donne 24)
const TENDANCES_MIN = 2;          // en dessous, pas de moitié « Tendances »
const TENDANCES_PAR_GENRE = 4;    // au plus 4 jeux du même genre principal dans « Tendances »
// Nouveautés : à date égale (la boucle de nuit ajoute plusieurs jeux le même jour),
// ordre tiré à chaque visite, pour que chacun passe à son tour dans la première ligne.
const GRAINE_VITRINE = Math.random().toString(36).slice(2);
const ID_JEU = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const GENRES_AFFICHES = IDS_GENRES.filter((id) => id !== ID_AUTRE);
const UNIVERS_AFFICHES = IDS_UNIVERS.filter((id) => id !== ID_AUTRE);
const JAQUETTES_PRIORITAIRES = 4; // premières jaquettes de la grille chargées tout de suite

// Raccourcis du haut : des « collections » (noms : clés de traduction). « J'ai aimé » et
// « Hors ligne » sont propres à l'appareil ; « Multijoueur » regroupe les jeux marqués
// "multijoueur" dans le catalogue (docs/multijoueur.md), juste à droite de « Hors ligne ».
const COLLECTIONS = {
  aimes: { nom: 'collection.aimes', picto: '👍', teinte: 230, vide: 'collection.aimesVide' },
  'hors-ligne': { nom: 'collection.horsLigne', picto: '📶', teinte: 200, vide: 'collection.horsLigneVide' },
  multi: { nom: 'collection.multi', picto: '👥', teinte: 290, vide: 'collection.multiVide' },
};

const SANS_VOTE = { up: 0, down: 0, score: 0, jour: 0, semaine: 0, mois: 0 };

// Tris possibles sans les votes (hors connexion, API en panne) ; les autres
// reviennent aux Nouveautés.
const TRIS_SANS_VOTES = ['nouveautes', 'alpha', 'age'];

const etat = {
  tous: [],               // tout le catalogue (catalog.json)
  jeux: [],               // jeux proposés dans la langue courante
  scores: null,           // { gameId: { up, down, score, jour, semaine, mois } } ; null = API indisponible
  tendances: undefined,   // [{ id }] : jeux des tendances, sans ordre ; undefined = pas encore chargées, null = API indisponible
  horsLigne: new Set(),   // jeux gardés sur l'appareil
  aimes: new Set(),       // jeux que j'ai notés 👍 sur cet appareil
  tri: 'notes',           // 'notes' | 'votes' | 'jour' | 'semaine' | 'mois' | 'nouveautes' | 'alpha' | 'age'
  collection: null,       // 'aimes' | 'hors-ligne' | 'multi' | null
  age: null,              // tranche d'âge (TRANCHES_AGE), ou null
  genre: null,            // genre sélectionné (GENRES), ou null
  univers: null,          // univers sélectionné (UNIVERS), ou null
  texte: '',              // recherche
  erreur: false,          // le catalogue n'a pas pu être chargé
};

const el = {
  grille: document.getElementById('grille'),
  archives: document.getElementById('archives'),
  grilleArchives: document.getElementById('grille-archives'),
  compte: document.getElementById('compte'),
  note: document.getElementById('note-tri'),
  vide: document.getElementById('vide'),
  videTitre: document.getElementById('vide-titre'),
  videTexte: document.getElementById('vide-texte'),
  recherche: document.getElementById('recherche'),
  formRecherche: document.getElementById('form-recherche'),
  tri: document.getElementById('tri'),
  resultats: document.getElementById('resultats'),
  titre: document.getElementById('titre-texte'),
  actifs: document.getElementById('filtres-actifs'),
  raccourcis: document.getElementById('raccourcis'),
  ages: document.getElementById('ages'),
  genres: document.getElementById('genres'),
  univers: document.getElementById('univers'),
  langue: document.getElementById('langue'),
  vitrine: document.getElementById('vitrine'),
  nouveautesListe: document.getElementById('nouveautes-liste'),
  tendances: document.getElementById('tendances'),
  tendancesListe: document.getElementById('tendances-liste'),
};

// --- Outils ----------------------------------------------------------------

// Met en minuscules et retire les accents : « Équitation » → « equitation »
function normaliser(texte) {
  return String(texte ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

function joursDepuis(dateIso) {
  const t = Date.parse(dateIso);
  if (Number.isNaN(t)) return Infinity;
  return (Date.now() - t) / 86400000;
}

// Jeu ajouté, ou repris (« remis »), depuis moins de NOUVEAU_JOURS jours.
function estNouveau(jeu) {
  return joursDepuis(dateNouveaute(jeu)) < NOUVEAU_JOURS;
}

const nomAge = (tranche) => t(`age.${tranche.id}`);

// Jeux que j'ai notés 👍 sur cet appareil.
function jeuxAimes() {
  return new Set(Object.entries(mesVotes()).filter(([, v]) => v === 1).map(([id]) => id));
}

// --- Scores pris en compte --------------------------------------------------

// Sans API, seuls les tris qui n'utilisent pas les votes gardent leur sens ;
// les autres reviennent aux Nouveautés.
function triEffectif() {
  return etat.scores || TRIS_SANS_VOTES.includes(etat.tri) ? etat.tri : 'nouveautes';
}

function estArchive(jeu) {
  const s = etat.scores?.[jeu.id];
  return !!s && s.up + s.down > ARCHIVE_VOTES_MIN && s.score < ARCHIVE_SCORE_MAX;
}

// --- Tri ---------------------------------------------------------------------

// Nouveautés d'abord, jeux repris compris (parNouveaute de taxonomie.js). Départage final
// par le titre français : le même ordre dans toutes les langues.
function parDate(a, b) {
  return parNouveaute(a, b) || a.title.localeCompare(b.title, 'fr');
}

// Âge minimum conseillé (« 6+ » → 6) ; illisible : en dernier.
function ageDuJeu(jeu) {
  const age = parseInt(jeu.ages, 10);
  return Number.isNaN(age) ? Infinity : age;
}

// En cas d'égalité, on départage par le score, puis le nombre de votes, puis la date.
function comparateur(tri, scores) {
  const s = (jeu) => scores?.[jeu.id] || SANS_VOTE;
  const total = (jeu) => s(jeu).up + s(jeu).down;
  const parPeriode = (champ) => (a, b) => s(b)[champ] - s(a)[champ] || s(b).score - s(a).score || total(b) - total(a) || parDate(a, b);
  switch (tri) {
    case 'notes':
      return (a, b) => s(b).score - s(a).score || total(b) - total(a) || parDate(a, b);
    case 'votes':
      return (a, b) => total(b) - total(a) || s(b).score - s(a).score || parDate(a, b);
    case 'jour':
    case 'semaine':
    case 'mois':
      return parPeriode(tri);
    case 'alpha': {
      // Titre affiché, dans la langue de la page (« É » rangé avec « E »).
      const ordre = new Intl.Collator(getLang(), { sensitivity: 'base', numeric: true });
      return (a, b) => ordre.compare(titreJeu(a), titreJeu(b)) || parDate(a, b);
    }
    case 'age':
      return (a, b) => ageDuJeu(a) - ageDuJeu(b) || s(b).score - s(a).score || parDate(a, b);
    default:
      return parDate;
  }
}

// Quelques nouveautés remontées en 2e et 4e position, pour récolter leurs premiers votes
// (jamais un jeu pour adolescents : il reste à sa place dans le tri).
function intercalerNouveautes(liste) {
  const nouveaux = liste.filter((jeu) => estNouveau(jeu) && !pourAdos(jeu.ages)).sort(parDate).slice(0, NOUVEAUX_EN_TETE);
  const resultat = liste.filter((j) => !nouveaux.includes(j));
  nouveaux.forEach((jeu, i) => resultat.splice(Math.min(1 + i * 2, resultat.length), 0, jeu));
  return resultat;
}

// --- Regroupements ---------------------------------------------------------

// Identifiants valides d'une liste du catalogue (taxonomie.js), sans doublon.
function idsValides(liste, permis) {
  return Array.isArray(liste) ? [...new Set(liste.filter((x) => permis.includes(x)))] : [];
}

function dansCollection(jeu, collection) {
  if (collection === 'aimes') return etat.aimes.has(jeu.id);
  if (collection === 'multi') return jeu.multijoueur === true;
  return etat.horsLigne.has(jeu.id);
}

// Le jeu passe-t-il tous les filtres choisis, sauf celui de la famille « sauf » ?
// (Sert aussi à compter les jeux de chaque tuile en tenant compte des autres filtres.)
function correspond(jeu, recherche, sauf = null) {
  if (sauf !== 'collection' && etat.collection && !dansCollection(jeu, etat.collection)) return false;
  if (sauf !== 'age' && etat.age && jeu.tranche !== etat.age) return false;
  if (sauf !== 'genre' && etat.genre && !jeu.genres.includes(etat.genre)) return false;
  if (sauf !== 'univers' && etat.univers && !jeu.univers.includes(etat.univers)) return false;
  return !recherche || jeu.texte.includes(recherche);
}

function rechercheNormalisee() {
  return normaliser(etat.texte).trim();
}

function filtreActif() {
  return !!(etat.collection || etat.age || etat.genre || etat.univers || rechercheNormalisee());
}

// --- Filtrage et tri --------------------------------------------------------

// Renvoie { principaux, archives } (archives : seulement quand les votes sont connus).
function jeuxVisibles() {
  const recherche = rechercheNormalisee();
  const liste = etat.jeux.filter((j) => correspond(j, recherche));

  const tri = triEffectif();
  const comparer = comparateur(tri, etat.scores);
  const archives = liste.filter(estArchive).sort(comparer);
  let principaux = liste.filter((j) => !estArchive(j)).sort(comparer);
  if (tri === 'notes') principaux = intercalerNouveautes(principaux);
  return { principaux, archives };
}

// --- Affichage --------------------------------------------------------------

// Jaquette d'une carte : image, titre traduit en bandeau, badges « Nouveau » (en haut à
// droite) et « Multi » (jeu multijoueur, en haut à gauche, sur le même modèle).
// prioritaire : jaquette visible dès l'arrivée (chargée tout de suite, pas en différé).
// badge : false pour la première ligne (Nouveautés et Tendances), jaquettes seules sans badge.
// Texte alternatif : le titre (le lien de la carte a son propre aria-label, plus complet).
function creerJaquette(jeu, prioritaire = false, badge = true) {
  const jaquette = document.createElement('div');
  jaquette.className = 'jaquette';

  const img = document.createElement('img');
  img.src = `/${jeu.cover}`;
  img.alt = titreJeu(jeu);
  if (prioritaire) img.fetchPriority = 'high';
  else img.loading = 'lazy';
  img.decoding = 'async';
  img.width = 600;
  img.height = 800;
  img.addEventListener('error', () => { img.src = '/assets/sans-jaquette.svg'; }, { once: true });
  jaquette.append(img);

  // Titre traduit, en bandeau sur le bas de la jaquette (elle ne contient aucun texte).
  const titre = document.createElement('h2');
  titre.className = 'carte-titre';
  titre.lang = getLang();
  titre.textContent = titreJeu(jeu);
  jaquette.append(titre);

  if (badge && estNouveau(jeu)) {
    const nouveau = document.createElement('span');
    nouveau.className = 'badge-nouveau';
    nouveau.textContent = t('carte.nouveau');
    jaquette.append(nouveau);
  }
  if (badge && jeu.multijoueur === true) {
    const multi = document.createElement('span');
    multi.className = 'badge-multi';
    multi.textContent = t('carte.multi');
    jaquette.append(multi);
  }
  return jaquette;
}

// Pouce cliquable d'une jaquette : vote sans ouvrir le jeu. Même règle que le
// lanceur (play.js, activerVotes) : toucher le même pouce une 2e fois annule,
// toucher l'autre remplace. Hors du lien de la carte (ci-dessous), pour
// rester un vrai bouton (imbriquer un bouton dans un lien n'est pas permis).
function creerBoutonVote(gameId, pouce, libelle) {
  const bouton = document.createElement('button');
  bouton.type = 'button';
  bouton.className = pouce === 1 ? 'pouce-bouton pouce-haut' : 'pouce-bouton pouce-bas';
  bouton.setAttribute('aria-label', libelle);
  bouton.setAttribute('aria-pressed', String(monVote(gameId) === pouce));
  bouton.addEventListener('click', (evenement) => {
    evenement.preventDefault();
    const valeur = monVote(gameId) === pouce ? 0 : pouce;
    voterDepuisCarte(gameId, valeur);
  });
  return bouton;
}

// Après un clic, met à jour tous les exemplaires de cette carte (grille et
// archives peuvent montrer le même jeu) : pouces enfoncés et compteurs.
function voterDepuisCarte(gameId, valeur) {
  const avant = monVote(gameId);
  if (avant === valeur) return; // déjà en cours (2 clics très rapprochés)
  const scores = { ...(etat.scores?.[gameId] || SANS_VOTE) };
  if (avant === 1) scores.up -= 1;
  if (avant === -1) scores.down -= 1;
  if (valeur === 1) scores.up += 1;
  if (valeur === -1) scores.down += 1;
  if (etat.scores) etat.scores = { ...etat.scores, [gameId]: scores };

  for (const pouces of document.querySelectorAll(`.carte-pouces[data-pouces="${gameId}"]`)) {
    const haut = pouces.querySelector('.pouce-haut');
    const bas = pouces.querySelector('.pouce-bas');
    haut.setAttribute('aria-pressed', String(valeur === 1));
    bas.setAttribute('aria-pressed', String(valeur === -1));
    haut.textContent = String(scores.up);
    bas.textContent = String(scores.down);
  }
  voter(gameId, valeur); // envoi en arrière-plan (file d'attente hors connexion : votes.js)
}

function creerCarte(jeu, scores, prioritaire = false) {
  const li = document.createElement('li');
  li.className = 'carte-item';
  const titreAffiche = titreJeu(jeu);

  const lien = document.createElement('a');
  lien.className = 'carte';
  lien.href = urlJeu(jeu, getLang());
  lien.dataset.jeu = jeu.id; // check vert « terminé » (profil.js) : l'adresse est traduite

  const jaquette = creerJaquette(jeu, prioritaire);

  const horsLigne = etat.horsLigne.has(jeu.id);
  if (horsLigne) {
    const badge = document.createElement('span');
    badge.className = 'badge-hors-ligne';
    badge.textContent = t('carte.horsLigne');
    jaquette.append(badge);
  }

  const texte = document.createElement('div');
  texte.className = 'carte-texte';

  const infos = document.createElement('p');
  infos.className = 'carte-infos';
  // Genre principal et premier univers, en libellés courts.
  const themes = [jeu.genre && nomGenre(jeu.genre, true), jeu.univers[0] && nomUnivers(jeu.univers[0], true)].filter(Boolean);
  const enFrancais = jeuEnFrancais(jeu) ? `(${t('carte.enFrancais')})` : '';
  infos.textContent = [themes.join(' · '), jeu.ages, enFrancais].filter(Boolean).join(' — ');
  texte.append(infos);

  lien.append(jaquette, texte);
  let votes = '';
  if (scores) votes = t('carte.votesAria', scores[jeu.id] || SANS_VOTE);
  lien.setAttribute('aria-label', [
    `${titreAffiche}.`, jeu.multijoueur === true && t('carte.multiAria'), descriptionJeu(jeu), enFrancais, votes, horsLigne && t('carte.horsLigneAria'),
  ].filter(Boolean).join(' '));
  li.append(lien);

  // Pouces cliquables, seulement quand l'API répond (jamais hors connexion).
  if (scores) {
    const { up, down } = scores[jeu.id] || SANS_VOTE;
    const pouces = document.createElement('div');
    pouces.className = 'carte-pouces';
    pouces.dataset.pouces = jeu.id;
    pouces.setAttribute('role', 'group');
    pouces.setAttribute('aria-label', titreAffiche);
    const haut = creerBoutonVote(jeu.id, 1, t('jeu.jaime'));
    haut.textContent = String(up);
    const bas = creerBoutonVote(jeu.id, -1, t('jeu.jaimePas'));
    bas.textContent = String(down);
    pouces.append(haut, bas);
    li.append(pouces);
  }
  return li;
}

function afficherGrille() {
  const { scores } = etat;
  const { principaux: liste, archives } = jeuxVisibles();
  el.grille.replaceChildren(...liste.map((jeu, i) => creerCarte(jeu, scores, i < JAQUETTES_PRIORITAIRES)));
  el.grilleArchives.replaceChildren(...archives.map((jeu) => creerCarte(jeu, scores)));
  el.archives.hidden = archives.length === 0;

  const total = liste.length + archives.length;
  el.titre.textContent = filtreActif() ? t('resultats.trouves') : t('resultats.tous');
  el.compte.textContent = nombreDeJeux(total); // « · » devant : style.css (ordinateur seulement)
  el.vide.hidden = total > 0;
  el.videTitre.textContent = t('vide.titre');
  el.videTexte.textContent = t('vide.texte');
}

// --- Première ligne : Nouveautés et Tendances --------------------------------

// Aucun chiffre ni rang dans les Tendances : un temps de jeu ou une 1re place
// affichés donneraient une cible à qui voudrait fausser le classement.

// Petit hachage (FNV-1a, 32 bits) d'un texte.
function hachage(texte) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// Carte compacte : la jaquette seule, titre traduit en bandeau, sans badge
// « Nouveau » (le titre « Nouveautés » le dit déjà).
// cleAria : texte lu par les lecteurs d'écran (« …, parmi les nouveautés. »).
function creerCarteVitrine(jeu, cleAria) {
  const li = document.createElement('li');
  const lien = document.createElement('a');
  lien.className = 'carte carte-vitrine';
  lien.href = urlJeu(jeu, getLang());
  lien.dataset.jeu = jeu.id; // check vert « terminé » (profil.js) : l'adresse est traduite
  lien.append(creerJaquette(jeu, false, false));
  const enFrancais = jeuEnFrancais(jeu) ? `(${t('carte.enFrancais')})` : '';
  lien.setAttribute('aria-label', [t(cleAria, { titre: titreJeu(jeu) }), descriptionJeu(jeu), enFrancais].filter(Boolean).join(' '));
  li.append(lien);
  return li;
}

// Jeux des tendances proposés dans la langue courante, sans les Archives, les jeux
// pour adolescents ni les jeux de exclus (ceux des Nouveautés), rangés dans l'ordre du jour : hachage de
// « date UTC + id », le même toute la journée pour tout le monde, nouveau chaque
// jour. Au plus TENDANCES_PAR_GENRE jeux du même genre principal.
function choisirTendances(exclus) {
  const parId = new Map(etat.jeux.map((jeu) => [jeu.id, jeu]));
  const jour = new Date().toISOString().slice(0, 10);
  const ordre = (jeu) => hachage(`${jour}|${jeu.id}`);
  const parGenre = new Map();
  return (etat.tendances || [])
    .map((x) => parId.get(x.id))
    .filter((jeu) => jeu && !estArchive(jeu) && !pourAdos(jeu.ages) && !exclus.has(jeu.id))
    .sort((a, b) => ordre(a) - ordre(b) || a.id.localeCompare(b.id))
    .filter((jeu) => {
      const n = parGenre.get(jeu.genre) || 0;
      parGenre.set(jeu.genre, n + 1);
      return n < TENDANCES_PAR_GENRE;
    })
    .slice(0, TENDANCES_NOMBRE);
}

// Remplit la première ligne. Deux moitiés quand il y a au moins TENDANCES_MIN
// Tendances, ou tant qu'on attend les Tendances vues à la visite précédente
// (classe avec-tendances posée par le script de tête : leur moitié reste
// réservée, invisible) ; sinon les Nouveautés prennent toute la ligne.
// La classe avec-tendances de <html> suit l'état choisi (style.css).
function afficherVitrine() {
  // Ancienne page d'accueil encore gardée par le service worker : pas de première ligne.
  if (!el.vitrine || !el.nouveautesListe || !el.tendances || !el.tendancesListe) return;
  const racine = document.documentElement;
  const ordre = (jeu) => hachage(`${GRAINE_VITRINE}|${jeu.id}`);
  const nouveautes = etat.jeux
    .filter((jeu) => !estArchive(jeu)) // jeux 13+ compris (pourAdos : Tendances seulement)
    .sort((a, b) => parNouveaute(a, b) || ordre(a) - ordre(b) || a.id.localeCompare(b.id));
  const tendances = choisirTendances(new Set(nouveautes.slice(0, NOUVEAUTES_EXCLUES).map((jeu) => jeu.id)));
  const avecTendances = tendances.length >= TENDANCES_MIN;
  const double = avecTendances || (etat.tendances === undefined && racine.classList.contains('avec-tendances'));
  const montrees = nouveautes.slice(0, NOUVEAUTES_NOMBRE);

  el.nouveautesListe.replaceChildren(...montrees.map((jeu) => creerCarteVitrine(jeu, 'nouveautes.carteAria')));
  el.tendancesListe.replaceChildren(...(avecTendances ? tendances.map((jeu) => creerCarteVitrine(jeu, 'tendances.carteAria')) : []));
  el.tendances.hidden = !avecTendances;
  el.vitrine.hidden = montrees.length === 0;
  racine.classList.toggle('avec-tendances', double);
  if (!montrees.length) racine.classList.remove('avec-vitrine');
  // Place des Tendances gardée à la prochaine visite (script de tête), ou rendue.
  // Sans réponse de l'API (hors connexion…), on ne change pas ce qui est noté.
  if (etat.tendances) {
    try { localStorage.setItem('tendances', avecTendances ? '1' : '0'); } catch { /* stockage refusé */ }
  }
  // La grille change de colonnes avec la classe : on attend la mise en page.
  requestAnimationFrame(() => [el.nouveautesListe, el.tendancesListe].forEach(majSuite));
}

// Fondu sur le bord droit d'une moitié seulement s'il reste des jeux à voir (classe suite).
function majSuite(liste) {
  liste.classList.toggle('suite', liste.scrollLeft + liste.clientWidth < liste.scrollWidth - 2);
}

// À la souris, on attrape la bande et on la fait glisser, comme au doigt. Après un
// glissement, le clic qui suit n'ouvre pas le jeu sous le pointeur.
function glisserALaSouris(liste) {
  let depart = null;
  let bloquerClic = false;
  liste.addEventListener('dragstart', (evenement) => evenement.preventDefault()); // images et liens
  liste.addEventListener('pointerdown', (evenement) => {
    if (evenement.pointerType !== 'mouse' || evenement.button !== 0) return;
    depart = { x: evenement.clientX, gauche: liste.scrollLeft, id: evenement.pointerId, bouge: false };
  });
  liste.addEventListener('pointermove', (evenement) => {
    if (!depart || evenement.pointerId !== depart.id) return;
    const ecart = evenement.clientX - depart.x;
    if (!depart.bouge) {
      if (Math.abs(ecart) < 6) return;
      depart.bouge = true;
      liste.classList.add('glisse');
      try { liste.setPointerCapture(evenement.pointerId); } catch { /* pointeur déjà relâché */ }
    }
    liste.scrollLeft = depart.gauche - ecart;
  });
  const finir = () => {
    if (!depart) return;
    bloquerClic = depart.bouge;
    depart = null;
    liste.classList.remove('glisse');
    setTimeout(() => { bloquerClic = false; }, 0);
  };
  liste.addEventListener('pointerup', finir);
  liste.addEventListener('pointercancel', finir);
  liste.addEventListener('click', (evenement) => {
    if (!bloquerClic) return;
    evenement.preventDefault();
    evenement.stopPropagation();
  }, true);
}

// Menu de tri : sans API, seuls les tris qui n'utilisent pas les votes restent possibles.
function afficherTri() {
  const avecVotes = !!etat.scores;
  for (const option of el.tri.options) option.disabled = !avecVotes && !TRIS_SANS_VOTES.includes(option.value);
  el.tri.value = triEffectif();
}

// Petite phrase sous le nombre de jeux, quand le tri choisi a dû céder la place
// aux Nouveautés faute de votes (hors connexion, API en panne).
function afficherNote() {
  const note = !etat.scores && !TRIS_SANS_VOTES.includes(etat.tri)
    ? t(navigator.onLine === false ? 'note.horsConnexion' : 'note.votesIndisponibles')
    : '';
  el.note.textContent = note;
  el.note.hidden = !note;
}

function afficher() {
  afficherTri();
  afficherNote();
  rafraichir();
}

// « 0 jeu », « 1 jeu », « 2 jeux » (pluriels selon la langue)
function nombreDeJeux(n) {
  return t('nombre.jeux', { n });
}

// Tuile d'un regroupement. compte : jeux avec les autres filtres choisis ;
// total : jeux du catalogue entier (0 = regroupement encore vide, grisé).
function creerTuile({ cle, picto, nom, teinte, actif, compte, total, vide = t('tuile.bientot'), aide, action }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'tuile';
  b.dataset.cle = cle;
  if (teinte !== undefined) b.style.setProperty('--teinte', teinte);

  const icone = document.createElement('span');
  icone.className = 'tuile-picto';
  icone.setAttribute('aria-hidden', 'true');
  icone.textContent = picto;

  const titre = document.createElement('span');
  titre.className = 'tuile-nom';
  titre.lang = getLang();
  titre.textContent = nom;

  const sous = document.createElement('span');
  sous.className = 'tuile-compte';
  b.append(icone, titre, sous);

  if (actif !== undefined) b.setAttribute('aria-pressed', String(actif));
  if (total === 0) {
    b.disabled = true;
    b.classList.add('tuile-bientot');
    sous.textContent = vide;
    b.setAttribute('aria-label', t('tuile.aria', { nom, etat: vide.toLocaleLowerCase(getLang()) }));
  } else if (compte !== undefined) {
    sous.textContent = nombreDeJeux(compte);
    if (compte === 0 && !actif) b.classList.add('tuile-zero');
    b.setAttribute('aria-label', t('tuile.aria', { nom: aide || nom, etat: nombreDeJeux(compte) }));
  } else {
    sous.textContent = aide;
  }
  b.addEventListener('click', action);
  return b;
}

function creerPuce(texte, picto, actif, action, etiquetteAria) {
  const b = document.createElement('button');
  b.className = 'puce';
  b.type = 'button';
  if (picto) {
    const icone = document.createElement('span');
    icone.className = 'puce-picto';
    icone.setAttribute('aria-hidden', 'true');
    icone.textContent = picto;
    b.append(icone);
  }
  b.append(texte);
  if (actif !== null) b.setAttribute('aria-pressed', String(actif));
  if (etiquetteAria) b.setAttribute('aria-label', etiquetteAria);
  b.addEventListener('click', action);
  return b;
}

// Petite puce d'un genre ou d'un univers : pictogramme, libellé court et nombre
// de jeux (selon les autres filtres), sans retour à la ligne ; libellé complet
// dans la bulle d'aide et pour les lecteurs d'écran. total = 0 : regroupement
// encore vide, grisé, sans nombre.
function creerPuceFiltre({ cle, picto, nom, nomComplet, teinte, actif, compte, total, action }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'puce-filtre';
  b.dataset.cle = cle;
  b.style.setProperty('--teinte', teinte);

  const icone = document.createElement('span');
  icone.className = 'puce-filtre-picto';
  icone.setAttribute('aria-hidden', 'true');
  icone.textContent = picto;

  const texte = document.createElement('span');
  texte.lang = getLang();
  texte.textContent = nom;
  b.append(icone, texte);
  b.setAttribute('aria-pressed', String(actif));

  let etatTexte = nombreDeJeux(compte);
  if (total === 0) {
    b.disabled = true;
    b.classList.add('puce-bientot');
    etatTexte = t('tuile.bientot').toLocaleLowerCase(getLang());
  } else {
    const nombre = document.createElement('span');
    nombre.className = 'puce-filtre-compte';
    nombre.setAttribute('aria-hidden', 'true');
    nombre.textContent = window.JEL_I18N.nombre(compte);
    b.append(nombre);
    if (compte === 0 && !actif) b.classList.add('puce-zero');
  }
  b.title = t('tuile.aria', { nom: nomComplet, etat: etatTexte });
  b.setAttribute('aria-label', b.title);
  b.addEventListener('click', action);
  return b;
}

// Remplit la ligne de puces d'un groupe. La ligne reste en place : elle garde
// sa position de défilement ; fondu à droite s'il reste des puces à voir.
function remplirRangee(rangee, puces) {
  rangee.replaceChildren(...puces);
  majSuite(rangee);
}

// Choisit (ou retire, si déjà choisi) un filtre, puis met tout à jour.
function choisir(famille, valeur) {
  etat[famille] = etat[famille] === valeur ? null : valeur;
  rafraichir();
  if (etat[famille]) montrerResultats();
}

// Ancre #multijoueur (bouton « Jeux multijoueur » d'une nouveauté, public/nouveautes.js) :
// la rubrique Multijoueur est choisie et les jeux défilent à l'écran, puis l'ancre est
// retirée de l'adresse (un second clic sur le bouton marche encore). Attend le catalogue :
// lue à la fin du démarrage et à chaque changement d'ancre.
const ANCRE_MULTI = '#multijoueur';
function suivreAncre() {
  if (location.hash !== ANCRE_MULTI || etat.erreur || !etat.tous.length) return;
  try { history.replaceState(history.state, '', location.pathname + location.search); } catch { /* adresse gardée */ }
  etat.collection = 'multi';
  rafraichir();
  montrerResultats();
}
addEventListener('hashchange', suivreAncre);

// Après le choix d'une tuile, fait défiler jusqu'aux jeux s'ils sont hors de vue.
function montrerResultats() {
  if (el.resultats.getBoundingClientRect().top < innerHeight * 0.7) return;
  const doux = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.resultats.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'start' });
}

// Lance un jeu au hasard parmi ceux affichés (donc en respectant les filtres).
function jouerAuHasard() {
  const { principaux } = jeuxVisibles();
  const liste = principaux.length ? principaux : etat.jeux;
  const jeu = liste[Math.floor(Math.random() * liste.length)];
  if (jeu) location.href = urlLanceur(jeu.id, getLang());
}

// Nombre de jeux par valeur, en tenant compte des autres filtres (compte)
// et sur le catalogue entier (total).
function compter(famille, valeursDuJeu) {
  const recherche = rechercheNormalisee();
  const compte = new Map();
  const total = new Map();
  for (const jeu of etat.jeux) {
    const valeurs = valeursDuJeu(jeu);
    const retenu = correspond(jeu, recherche, famille);
    for (const v of valeurs) {
      total.set(v, (total.get(v) || 0) + 1);
      if (retenu) compte.set(v, (compte.get(v) || 0) + 1);
    }
  }
  return { compte: (v) => compte.get(v) || 0, total: (v) => total.get(v) || 0 };
}

function afficherRegroupements() {
  // Les tuiles sont recréées : on rend le focus clavier à celle qui l'avait.
  const cleFocus = document.activeElement?.dataset?.cle;

  // Raccourcis : au hasard, jeux aimés, jeux hors ligne, jeux multijoueurs.
  const collections = compter('collection', (j) => Object.keys(COLLECTIONS).filter((c) => dansCollection(j, c)));
  el.raccourcis.replaceChildren(
    creerTuile({
      cle: 'hasard', picto: '🎲', nom: t('raccourci.hasard'), teinte: 265, aide: t('raccourci.hasardAide'),
      total: etat.jeux.length, vide: t('raccourci.aucunJeu'), action: jouerAuHasard,
    }),
    ...Object.entries(COLLECTIONS).map(([id, c]) => creerTuile({
      cle: `collection:${id}`, picto: c.picto, nom: t(c.nom), teinte: c.teinte, vide: t(c.vide),
      actif: etat.collection === id, compte: collections.compte(id), total: collections.total(id),
      action: () => choisir('collection', id),
    })),
  );

  // Âge conseillé.
  const ages = compter('age', (j) => (j.tranche ? [j.tranche] : []));
  el.ages.replaceChildren(...TRANCHES_AGE.map((tr) => creerTuile({
    cle: `age:${tr.id}`, picto: tr.picto, nom: nomAge(tr), aide: t(`age.${tr.id}.aide`),
    actif: etat.age === tr.id, compte: ages.compte(tr.id), total: ages.total(tr.id),
    action: () => choisir('age', tr.id),
  })));

  // Genres (principal ou secondaire) et univers : listes fermées de taxonomie.js,
  // du plus grand nombre de jeux au plus petit (catalogue entier : les puces ne
  // bougent pas quand on choisit un filtre), sans « autre ».
  const genres = compter('genre', (j) => j.genres);
  remplirRangee(el.genres, ordreAffichage(GENRES, genres.total).map((g) => creerPuceFiltre({
    cle: `genre:${g.id}`, picto: g.picto, nom: nomGenre(g.id, true), nomComplet: nomGenre(g.id), teinte: g.teinte,
    actif: etat.genre === g.id, compte: genres.compte(g.id), total: genres.total(g.id),
    action: () => choisir('genre', g.id),
  })));

  const univers = compter('univers', (j) => j.univers);
  remplirRangee(el.univers, ordreAffichage(UNIVERS, univers.total).map((u) => creerPuceFiltre({
    cle: `univers:${u.id}`, picto: u.picto, nom: nomUnivers(u.id, true), nomComplet: nomUnivers(u.id), teinte: u.teinte,
    actif: etat.univers === u.id, compte: univers.compte(u.id), total: univers.total(u.id),
    action: () => choisir('univers', u.id),
  })));

  if (cleFocus) document.querySelector(`[data-cle="${CSS.escape(cleFocus)}"]`)?.focus();
}

// Filtres choisis, rappelés au-dessus des jeux : une puce ✕ pour retirer chacun.
function afficherFiltresActifs() {
  const actifs = [];
  const ajouter = (picto, nom, retirer) => actifs.push(
    creerPuce(nom, picto, null, () => { retirer(); rafraichir(); }, t('filtres.retirer', { nom })),
  );
  if (etat.collection) {
    const c = COLLECTIONS[etat.collection];
    ajouter(c.picto, t(c.nom), () => { etat.collection = null; });
  }
  if (etat.age) {
    const tr = TRANCHES_AGE.find((x) => x.id === etat.age);
    ajouter(tr.picto, nomAge(tr), () => { etat.age = null; });
  }
  if (etat.genre) {
    const g = GENRES.find((x) => x.id === etat.genre);
    ajouter(g.picto, nomGenre(g.id), () => { etat.genre = null; });
  }
  if (etat.univers) {
    const u = UNIVERS.find((x) => x.id === etat.univers);
    ajouter(u.picto, nomUnivers(u.id), () => { etat.univers = null; });
  }
  if (rechercheNormalisee()) {
    ajouter('🔎', t('filtres.recherche', { texte: etat.texte.trim() }), () => { etat.texte = ''; el.recherche.value = ''; });
  }
  for (const puce of actifs) puce.classList.add('puce-active');

  if (actifs.length > 1) {
    const tout = creerPuce(t('filtres.toutEffacer'), null, null, () => {
      Object.assign(etat, { collection: null, age: null, genre: null, univers: null, texte: '' });
      el.recherche.value = '';
      rafraichir();
    });
    tout.classList.add('puce-effacer');
    actifs.push(tout);
  }
  el.actifs.replaceChildren(...actifs);
  el.actifs.hidden = actifs.length === 0;
}

// Tout ce qui dépend des filtres : tuiles (et leurs comptes), rappel des filtres, jeux.
function rafraichir() {
  if (etat.erreur) return;
  afficherRegroupements();
  afficherFiltresActifs();
  afficherGrille();
}

// --- Langue -----------------------------------------------------------------

function afficherSeo() {
  majSeo({ titre: t('meta.titre'), description: t('meta.description') });
}

// Jeux proposés dans la langue courante, avec leur texte de recherche
// (titre et description en français et dans la langue courante, noms affichés
// des genres et des univers, complets et courts).
function preparerJeux() {
  etat.jeux = etat.tous.filter(jeuDisponible);
  for (const jeu of etat.jeux) {
    jeu.texte = normaliser([
      jeu.title, jeu.description, titreJeu(jeu), descriptionJeu(jeu),
      ...jeu.genres.flatMap((g) => [nomGenre(g), nomGenre(g, true)]),
      ...jeu.univers.flatMap((u) => [nomUnivers(u), nomUnivers(u, true)]),
    ].join(' '));
  }
}

surChangementLangue(() => {
  afficherSeo();
  if (etat.erreur) {
    afficherErreurCatalogue();
    return;
  }
  preparerJeux();
  afficher();
  afficherVitrine();
});

// --- Scores -----------------------------------------------------------------

function scoresValides(donnees) {
  const scores = {};
  if (!donnees || typeof donnees !== 'object') return scores;
  for (const [id, s] of Object.entries(donnees)) {
    scores[id] = {
      up: Number(s?.up) || 0,
      down: Number(s?.down) || 0,
      score: Number(s?.score) || 0,
      jour: Number(s?.jour) || 0,
      semaine: Number(s?.semaine) || 0,
      mois: Number(s?.mois) || 0,
    };
  }
  return scores;
}

// Ne lève jamais d'erreur. Renvoie les scores, ou null si l'API ne répond pas.
async function chargerScores() {
  // Hors connexion : pas de votes, même si le navigateur en garde une copie récente.
  if (navigator.onLine === false) return null;
  try {
    const reponse = await fetch('/api/scores', {
      signal: AbortSignal.timeout ? AbortSignal.timeout(DELAI_SCORES) : undefined,
    });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    return scoresValides(await reponse.json());
  } catch (erreur) {
    console.warn('Scores indisponibles :', erreur);
    return null;
  }
}

// Ne lève jamais d'erreur. Renvoie les jeux des tendances ([{ id }]), ou null si
// l'API ne répond pas. Seuls les identifiants sont lus (une ancienne réponse
// encore en cache peut porter d'autres champs).
async function chargerTendances() {
  if (navigator.onLine === false) return null;
  try {
    const reponse = await fetch('/api/tendances', {
      signal: AbortSignal.timeout ? AbortSignal.timeout(DELAI_SCORES) : undefined,
    });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const donnees = await reponse.json();
    return (Array.isArray(donnees?.jeux) ? donnees.jeux : [])
      .map((x) => (typeof x === 'string' ? x : x?.id))
      .filter((id) => typeof id === 'string' && ID_JEU.test(id))
      .map((id) => ({ id }));
  } catch (erreur) {
    console.warn('Tendances indisponibles :', erreur);
    return null;
  }
}

// --- Événements -------------------------------------------------------------

el.tri.addEventListener('change', () => {
  etat.tri = el.tri.value;
  afficher();
});

el.recherche.addEventListener('input', () => {
  etat.texte = el.recherche.value;
  rafraichir();
});

// « Rechercher » (touche Entrée du clavier du téléphone) : les résultats sont
// déjà affichés ; on referme le clavier pour les montrer en entier. Au doigt
// seulement : au clavier d'un ordinateur, le champ garde le focus.
el.formRecherche.addEventListener('submit', (evenement) => {
  evenement.preventDefault();
  etat.texte = el.recherche.value;
  rafraichir();
  if (matchMedia('(pointer: coarse)').matches) el.recherche.blur();
});

// Retour de la connexion : on récupère les votes et les tendances s'ils manquaient.
addEventListener('online', async () => {
  if (etat.jeux.length === 0) return;
  if (etat.tendances === null) {
    chargerTendances().then((tendances) => {
      etat.tendances = tendances;
      afficherVitrine();
    });
  }
  if (etat.scores) return;
  const scores = await chargerScores();
  if (!scores) return;
  etat.scores = scores;
  afficher();
  afficherVitrine(); // les Archives sont maintenant connues
});

// Retour avec le bouton « Précédent » : la page réapparaît telle quelle,
// alors qu'un jeu vient peut-être d'être gardé hors ligne.
addEventListener('pageshow', async (evenement) => {
  if (!evenement.persisted || etat.jeux.length === 0) return;
  etat.horsLigne = await jeuxHorsLigne();
  etat.aimes = jeuxAimes();
  rafraichir();
});

// --- Démarrage --------------------------------------------------------------

function afficherErreurCatalogue() {
  // Plus de première ligne : sa place gardée est rendue.
  document.documentElement.classList.remove('avec-vitrine', 'avec-tendances');
  el.compte.textContent = '';
  el.vide.hidden = false;
  el.videTitre.textContent = t('catalogue.erreurTitre');
  el.videTexte.textContent = t('catalogue.erreurTexte');
}

async function demarrer() {
  const scores = chargerScores(); // en parallèle du catalogue et des textes
  const tendances = chargerTendances();
  const horsLigne = jeuxHorsLigne();
  const textes = demarrerLangue(el.langue);
  try {
    const reponse = await fetch('/catalog.json', { cache: 'no-cache' });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const catalogue = await reponse.json();
    // Seuls les identifiants des listes fermées (taxonomie.js) sont gardés, sans
    // « autre », jamais affiché (ni puce, ni libellé sur la carte, ni recherche).
    etat.tous = (catalogue.games || []).map((j) => {
      const genre = GENRES_AFFICHES.includes(j.genre) ? j.genre : '';
      const jeu = {
        ...j,
        genre,
        genres: idsValides([genre, ...(Array.isArray(j.genres_secondaires) ? j.genres_secondaires : [])], GENRES_AFFICHES),
        univers: idsValides(j.univers, UNIVERS_AFFICHES),
      };
      jeu.tranche = trancheDeAge(jeu.ages);
      return jeu;
    });
  } catch (erreur) {
    console.error('Impossible de charger le catalogue :', erreur);
    etat.erreur = true;
    await textes;
    afficherSeo();
    afficherErreurCatalogue();
    return;
  }
  await textes;
  afficherSeo();
  preparerJeux();
  etat.scores = await scores;
  etat.horsLigne = await horsLigne;
  etat.aimes = jeuxAimes();
  afficher();
  suivreAncre(); // arrivée par /#multijoueur

  // Votes restés en attente (faits hors ligne) : on retente l'envoi.
  if (votesEnAttente()) envoyerEnAttente();

  afficherVitrine(); // Nouveautés tout de suite ; moitié Tendances réservée si attendue

  // Les tendances s'ajoutent dès qu'elles arrivent, sans retarder le catalogue.
  etat.tendances = await tendances;
  afficherVitrine();
}

// Première ligne au clavier : la carte atteinte par Tab est amenée en entier
// dans sa moitié (le navigateur ne fait pas défiler une carte déjà en partie
// visible). Au doigt ou à la souris, rien : la bande défilerait sous le clic.
for (const liste of [el.nouveautesListe, el.tendancesListe].filter(Boolean)) {
  liste.addEventListener('focusin', (evenement) => {
    try { if (!evenement.target.matches(':focus-visible')) return; } catch { return; }
    evenement.target.closest('li')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  liste.addEventListener('scroll', () => majSuite(liste), { passive: true });
  glisserALaSouris(liste);
}
// Lignes des genres et des univers : même fondu et même glissement à la souris
// (leur barre de défilement est cachée).
for (const rangee of [el.genres, el.univers].filter(Boolean)) {
  rangee.addEventListener('scroll', () => majSuite(rangee), { passive: true });
  glisserALaSouris(rangee);
}
addEventListener('resize', () => [el.nouveautesListe, el.tendancesListe, el.genres, el.univers].filter(Boolean).forEach(majSuite));

activerHorsLigne();
demarrer();
