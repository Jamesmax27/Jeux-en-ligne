// ==========================================================================
// Free Micro Games — nouveautés (bannière en haut de l'accueil)
// (docs/cadrage-fidelisation.md, section 14.15 ; choix du propriétaire du
// 12 décembre 2026 : bannière comme « Installer l'appli », écrite depuis /idees)
//
// Le propriétaire écrit une annonce dans la page privée /idees (onglet
// « Nouveautés ») : titre, phrase, texte complet facultatif dans les 5 langues,
// joueurs visés (tous, sans pseudo, avec pseudo), bouton d'action, dates, retour
// après la croix. Les nouveautés actives arrivent avec l'état du profil
// (functions/_nouveautes.js) : rien n'est demandé au serveur en plus.
// - Bannière (#nouveaute-banniere, gabarits/accueil.html) : titre, phrase,
//   « En savoir plus » (s'il y a un texte complet, fenêtre #nouveaute-fenetre),
//   bouton d'action, croix. « Choisir mon pseudo » ouvre la fenêtre de
//   l'invitation au pseudo (invite-pseudo.js) ; les autres boutons sont des
//   liens vers des pages du site (jamais vers un autre site).
// - Croix : la bannière revient au bout de « rappel » jours (0 : jamais), tant
//   que la nouveauté est active et vise encore le joueur (un joueur qui choisit
//   son pseudo ne voit plus une nouveauté « sans pseudo »). Un bouton qui mène
//   à une page vaut lecture : la nouveauté ne revient plus.
// - Quand : jamais le jour de la toute première visite (NOUVEAUTES_JOURS_VISITE),
//   entre la date de début et la date de fin (vérifiées ici aussi : l'état du
//   profil gardé sur l'appareil peut dater d'une demi-heure).
// - Un seul encart à la fois : la nouveauté passe avant « Choisis ton pseudo »
//   et « Installer l'appli » (elle décide la première, profil-pastille.js).
//   La bannière montrée pendant la visite est notée sur <html data-encart="…"> :
//   une fois prise, la place reste à elle jusqu'à la visite suivante, même après
//   la croix ; installer.js écoute l'évènement fmg-nouveaute.
// - Stockage refusé : jamais montrée (la croix ne pourrait pas être retenue).
// Textes : jamais interprétés comme du HTML (textContent). Langue de la page,
// sinon l'anglais, sinon le français.
// Mémoire sur l'appareil (stockage technique, politique de cookies) :
// fmg-nouveautes = { masquees: { <id>: ms jusqu'auquel elle est cachée, ou -1 : pour
// toujours }, montree: <id> | null, hauteur: px, largeur: px } (montree : la bannière
// était là ; sa place est gardée à la visite suivante par le script de tête de l'accueil,
// classe avec-nouveaute, à sa hauteur mesurée si la largeur de l'écran n'a pas changé).
// ==========================================================================

import * as R from './profil-reglages.js';
import { etat, surChangement } from './profil.js';
import { t, langue } from './profil-textes.js';
import { urlAccueil, urlProfil, urlClassement, urlAmis, urlProposer } from './chemins.js';
import { joursDeVisite, ouvrirChoixPseudo } from './invite-pseudo.js';

const CLE = 'fmg-nouveautes';
const JOUR_MS = 86400000;
const MEMOIRE_MAX = 30;       // nouveautés retenues au plus (les plus anciennes sont oubliées)

// --- Mémoire --------------------------------------------------------------------------

function lire() {
  try {
    const v = JSON.parse(localStorage.getItem(CLE) || 'null');
    return v && typeof v === 'object' ? v : {};
  } catch { return {}; }
}

function ecrire(changements) {
  try { localStorage.setItem(CLE, JSON.stringify({ ...lire(), ...changements })); } catch { /* stockage refusé */ }
}

function stockageOk() {
  try {
    localStorage.setItem(`${CLE}-essai`, '1');
    localStorage.removeItem(`${CLE}-essai`);
    return true;
  } catch { return false; }
}

// --- Choix de la nouveauté (sans page : aussi utilisé par les tests) ---------------------

/** Textes dans la langue voulue, sinon l'anglais, sinon le français : { titre, texte, details? } ou null. */
export function textesPour(n, lang) {
  const x = n?.textes && typeof n.textes === 'object' ? n.textes : {};
  for (const l of [lang, 'en', 'fr']) {
    const v = x[l];
    if (v && typeof v.titre === 'string' && v.titre && typeof v.texte === 'string' && v.texte) return v;
  }
  return null;
}

/** La nouveauté vise-t-elle ce joueur ? */
export function viseJoueur(n, e) {
  if (n.cible === 'sans-pseudo') return !e.pseudo;
  if (n.cible === 'avec-pseudo') return !!e.pseudo;
  return true;
}

/**
 * Nouveauté à montrer maintenant à ce joueur (la plus récente qui convient), ou null.
 * e : état du profil (e.nouveautes : liste du serveur, plus récentes d'abord) ;
 * masquees : { <id>: ms | -1 } ; jours : jours de visite connus.
 */
export function nouveauteAMontrer(e, { masquees = {}, jours = 0, lang = 'fr', maintenant = Date.now() } = {}) {
  if (!e || !Array.isArray(e.nouveautes) || jours < R.NOUVEAUTES_JOURS_VISITE) return null;
  for (const n of e.nouveautes) {
    if (!n || !Number.isFinite(n.id) || !(n.debut <= maintenant)) continue;
    if (n.fin != null && n.fin <= maintenant) continue;
    if (!viseJoueur(n, e) || !textesPour(n, lang)) continue;
    const m = masquees[n.id];
    if (m === -1 || (Number.isFinite(m) && m > maintenant)) continue;
    return n;
  }
  return null;
}

// --- Bannière et fenêtre -------------------------------------------------------------------

const racine = document.documentElement;
let banniere = null;
let fenetre = null;
let actuelle = null;          // nouveauté montrée

// Adresse et texte du bouton d'action ; « pseudo » ouvre la fenêtre de l'invitation (sinon le profil).
// « code » : bloc du code de sauvegarde, ouvert par son ancre (profil-page.js) ; « multijoueur » :
// accueil de la même langue, ancre lue par app.js (rubrique Multijoueur choisie). Un bouton
// inconnu (nouveauté écrite après cette version du fichier) n'est pas montré.
function adresseAction(action, lang) {
  if (action === 'classement') return urlClassement(lang);
  if (action === 'profil') return urlProfil(lang);
  if (action === 'amis') return urlAmis(lang);
  if (action === 'pseudo') return `${urlProfil(lang)}#pseudo`;
  if (action === 'code') return `${urlProfil(lang)}#bloc-code`;
  if (action === 'multijoueur') return `${urlAccueil(lang)}#multijoueur`;
  if (action === 'proposer') return urlProposer(lang);
  return null;
}

function peindreAction(lien, n, lang) {
  const adresse = adresseAction(n.action, lang);
  lien.hidden = !adresse;
  if (!adresse) return;
  lien.href = adresse;
  lien.textContent = t(`nouveautes.action.${n.action}`);
}

// Texte complet : un paragraphe par ligne vide, retours à la ligne gardés (CSS).
function peindreDetails(boite, details) {
  boite.textContent = '';
  for (const morceau of String(details || '').split(/\n\s*\n/)) {
    if (!morceau.trim()) continue;
    const p = document.createElement('p');
    p.textContent = morceau.trim();
    boite.append(p);
  }
}

function peindre(n) {
  const lang = langue();
  const x = textesPour(n, lang);
  banniere.querySelector('.nouveaute-titre').textContent = x.titre;
  banniere.querySelector('.nouveaute-texte').textContent = x.texte;
  banniere.querySelector('[data-nouveaute="plus"]').hidden = !x.details;
  peindreAction(banniere.querySelector('[data-nouveaute="action"]'), n, lang);
  // Ni bouton ni « En savoir plus » : pas de ligne vide sous le texte (téléphone).
  banniere.querySelector('.nouveaute-actions').hidden = !x.details && !adresseAction(n.action, lang);
  fenetre.querySelector('.nouveaute-fenetre-titre').textContent = x.titre;
  fenetre.querySelector('.nouveaute-fenetre-texte').textContent = x.texte;
  peindreDetails(fenetre.querySelector('.nouveaute-details'), x.details);
  peindreAction(fenetre.querySelector('[data-nouveaute="action"]'), n, lang);
}

// Hauteur de la bannière à cette largeur d'écran : le script de tête garde exactement
// cette place à la visite suivante (le texte de l'annonce n'est pas dans la page).
function noterHauteur() {
  if (banniere.hidden) return;
  ecrire({ hauteur: Math.round(banniere.getBoundingClientRect().height), largeur: window.innerWidth });
}

function montrer(n) {
  actuelle = n;
  peindre(n);
  if (!banniere.hidden && lire().montree === n.id) { noterHauteur(); return; }
  banniere.hidden = false;
  banniere.dataset.id = String(n.id);
  racine.classList.remove('avec-nouveaute'); // place gardée : la vraie bannière la prend
  racine.style.removeProperty('--nouveaute-hauteur');
  racine.dataset.encart = 'nouveaute';
  ecrire({ montree: n.id });
  noterHauteur();
  if (document.fonts?.ready) document.fonts.ready.then(noterHauteur).catch(() => {});
  // « Choisis ton pseudo » et « Installer l'appli » laissent la place (un seul encart à la fois).
  document.dispatchEvent(new CustomEvent('fmg-nouveaute'));
}

// Montrée puis fermée : l'encart reste pris jusqu'à la fin de la visite (data-encart).
function cacher() {
  actuelle = null;
  banniere.hidden = true;
  racine.classList.remove('avec-nouveaute');
  racine.style.removeProperty('--nouveaute-hauteur');
  if (lire().montree != null) ecrire({ montree: null });
}

// Encart déjà pris par une autre bannière montrée pendant cette visite (« Choisis ton
// pseudo », montrée avant l'arrivée de la nouveauté) : la nouveauté attend la visite suivante.
const encartPrisAilleurs = () => !!racine.dataset.encart && racine.dataset.encart !== 'nouveaute';

function decider() {
  const e = etat();
  const n = stockageOk() && !encartPrisAilleurs()
    ? nouveauteAMontrer(e, { masquees: lire().masquees || {}, jours: joursDeVisite(e), lang: langue() })
    : null;
  if (n) montrer(n);
  else cacher();
}

// Retient qu'une nouveauté est cachée (jusqu'à une date, ou -1 : pour toujours), en oubliant
// les plus anciennes au-delà de MEMOIRE_MAX.
function retenir(id, jusqua) {
  const masquees = { ...(lire().masquees || {}), [id]: jusqua };
  const ids = Object.keys(masquees).map(Number).sort((a, b) => b - a);
  for (const vieux of ids.slice(MEMOIRE_MAX)) delete masquees[vieux];
  ecrire({ masquees });
}

function masquer() {
  if (!actuelle) return;
  const rappel = Number(actuelle.rappel) || 0;
  retenir(actuelle.id, rappel > 0 ? Date.now() + rappel * JOUR_MS : -1);
  fermerFenetre();
  cacher();
}

function ouvrirFenetre() {
  if (typeof fenetre.showModal === 'function') {
    if (!fenetre.open) fenetre.showModal();
  } else {
    fenetre.setAttribute('open', ''); // très vieux navigateur : fenêtre simple
  }
}

function fermerFenetre() {
  if (typeof fenetre.close === 'function') { if (fenetre.open) fenetre.close(); }
  else fenetre.removeAttribute('open');
}

// Bouton d'action : « pseudo » ouvre la fenêtre du pseudo de l'accueil (la nouveauté
// disparaît d'elle-même une fois le pseudo choisi) ; un lien vers une page vaut lecture.
// « multijoueur » reste sur l'accueil (simple ancre) : la bannière se ferme aussitôt.
function agir(ev) {
  if (!actuelle) return;
  if (actuelle.action === 'pseudo') {
    fermerFenetre();
    if (ouvrirChoixPseudo()) ev.preventDefault();
    return;
  }
  const memePage = actuelle.action === 'multijoueur';
  retenir(actuelle.id, -1);
  if (memePage) { fermerFenetre(); cacher(); }
}

function brancher() {
  banniere.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nouveaute]');
    if (!b) return;
    if (b.dataset.nouveaute === 'plus') ouvrirFenetre();
    else if (b.dataset.nouveaute === 'masquer') masquer();
    else if (b.dataset.nouveaute === 'action') agir(e);
  });
  fenetre.addEventListener('click', (e) => {
    const b = e.target.closest('[data-nouveaute]');
    if (b?.dataset.nouveaute === 'fermer') { fermerFenetre(); return; }
    if (b?.dataset.nouveaute === 'action') { agir(e); return; }
    // Clic sur le fond (en dehors de la boîte) : on ferme.
    if (e.target === fenetre) {
      const r = fenetre.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) fermerFenetre();
    }
  });
}

/** Accueil seulement (appelé par profil-pastille.js quand #nouveaute-banniere est dans la page). */
export function demarrer() {
  banniere = document.getElementById('nouveaute-banniere');
  fenetre = document.getElementById('nouveaute-fenetre');
  if (!banniere || !fenetre) return;
  brancher();
  decider();                       // copie du profil gardée sur l'appareil : tout de suite
  surChangement(() => decider());  // puis après chaque réponse du serveur (nouvelle nouveauté, pseudo choisi…)
}
