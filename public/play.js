// ==========================================================================
// Jeux-en-ligne — lanceur de jeu (play.html?id=<id-du-jeu>, adresse « /play?id=… »)
// Trouve le jeu dans catalog.json et le charge dans le cadre isolé.
// On y arrive depuis la fiche du jeu (bouton « Jouer ») ; le lanceur n'est pas
// indexé (noindex), et son bouton retour ramène à cette fiche.
// Gère aussi les pouces 👍 / 👎 (voir votes.js) et la langue :
// - la langue du site est transmise au jeu (window.JEL_LANG, voir i18n/i18n.js),
//   car le cadre isolé n'a pas accès au stockage du site ;
// - le bouton de langue du jeu envoie un message « jel-langue » : le lanceur
//   enregistre le choix (partagé avec le catalogue) et relance le jeu.
// Et la sauvegarde des jeux (save.js) : gardée par le lanceur sous « save_<id> ».
// Et le suivi des parties (suivi.js) : temps de jeu, erreurs JavaScript et fins
// de partie (window.FMG.reportEnd dans le jeu), envoyés à /api/session pour les
// « Tendances » de l'accueil et l'onglet « Stats » de /idees.
// Et la mesure d'audience (mesure.js, Google Analytics, avec accord seulement) :
// évènements « game_start » (lancement du jeu) et « vote ».
// Et le bouton « Signaler » : formulaire public de demandes (/proposer/), avec ce jeu choisi.
// Et le multijoueur (multijoueur/lanceur.js) : pour un jeu "multijoueur", la
// connexion au Worker commun, ouverte quand le jeu la demande (message « jel-multi »).
// Et le profil joueur (profil.js, docs/cadrage-fidelisation.md) : temps de jeu
// visible (expérience), message « jeu terminé » du jeu (FMG.reportComplete,
// message « jel-termine ») et ticket d'entrée des parties en ligne ; la
// pastille du profil est dans la barre du haut (profil-pastille.js).
// Et les amis (amis.js, docs/consigne-amis.md) : présence « en jeu » (jeu
// affiché, partie en ligne en cours) ; bouton « Rejoindre » d'un ami
// (&rejoindre=<nom de sa partie>) : pour un jeu "rejoindre", on vérifie que sa
// partie a une place, puis le jeu l'ouvre directement (window.JEL_REJOINDRE) ;
// sinon, un message clair et « Ouvrir le jeu quand même ».
// Un jeu retiré du site (« retires » de catalog.json) ne s'ouvre plus : un message le
// dit et propose un jeu proche (afficherRetire).
// Et le comptoir de province (province/lanceur.js) : pour un jeu "province"
// (« Cités voisines » de Marmoria), les échanges avec les cités voisines,
// envoyés quand le jeu les demande (message « jel-province »).
// ==========================================================================

import { monVote, voter, votesEnAttente, envoyerEnAttente } from './votes.js';
import { activerHorsLigne, jeuxHorsLigne } from './hors-ligne.js';
import { SCRIPT_SUIVI, suivreJeu, noterErreur, noterFin } from './suivi.js';
import { suivreTemps, noterTermine, ticketMulti, sauvegardeAuLancement } from './profil.js';
import { noter as noterSauvegarde } from './sauvegardes-nuage.js';
import { brancherMultijoueur, verifierPartie, RE_PARTIE } from './multijoueur/lanceur.js';
// Jeux en temps réel 1 contre 1 (docs/cadrage-temps-reel.md) : recherche, WebRTC, relais.
import { brancherTempsReel } from './temps-reel/lanceur.js';
import { brancherProvince, RE_PROVINCE_AMI } from './province/lanceur.js';
import { annoncer } from './amis.js';
// Grosses données des jeux (stockage.js : mondes, plusieurs parties, fichiers exportés) : IndexedDB du site.
import { traiterStockage } from './stockage-lanceur.js';
import { urlJeu, urlAccueil, urlCategorie, urlProposer, urlAmis } from './chemins.js';
import {
  t, getLang, demarrerLangue, surChangementLangue, majSeo,
  titreJeu, presentationJeu, jeuEnFrancais, jeuDisponible, nomGenre,
} from './langue.js';

const ID_VALIDE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Règle de sécurité des jeux : aucun accès réseau.
// Identique à celle de public/_headers et de scripts/serve.mjs.
const CSP_JEU = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; worker-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'";

const el = {
  retour: document.getElementById('retour'),
  titre: document.getElementById('titre-jeu'),
  cadre: document.getElementById('cadre-jeu'),
  scene: document.getElementById('scene'),
  pleinEcran: document.getElementById('plein-ecran'),
  signaler: document.getElementById('signaler'),
  votePlus: document.getElementById('vote-plus'),
  voteMoins: document.getElementById('vote-moins'),
  infoVote: document.getElementById('info-vote'),
  message: document.getElementById('message'),
  messageTitre: document.getElementById('message-titre'),
  messageTexte: document.getElementById('message-texte'),
  voirTous: document.querySelector('#message a.bouton:not(.message-proche)'),
  proche: document.getElementById('message-proche'),
  procheTitre: document.getElementById('message-proche-titre'),
  procheJaquette: document.getElementById('message-proche-jaquette'),
  rejoindre: document.getElementById('rejoindre'),
  rejoindreTitre: document.getElementById('rejoindre-titre'),
  rejoindreTexte: document.getElementById('rejoindre-texte'),
  rejoindreOuvrir: document.getElementById('rejoindre-ouvrir'),
  rejoindreRetour: document.getElementById('rejoindre-retour'),
};

let jeuCourant = null;   // fiche du jeu affiché (catalog.json)
let htmlJeu = null;      // code du jeu, gardé pour le relancer dans une autre langue
let message = null;      // { titre, texte } : clés du message affiché à la place du jeu
let retire = null;       // { jeu, proche, genre } : jeu retiré du site, et où aller à la place
let multi = null;        // connexion multijoueur du jeu affiché (jeux "multijoueur" seulement)
let tempsReel = null;    // connexions d'un jeu en temps réel ("temps_reel" seulement)
let province = null;     // comptoir de province d'un jeu "province" (« Cités voisines »)
let invitation = null;   // { partie } : partie d'un ami à rejoindre (bouton « Rejoindre »), une seule fois

// Bouton « Rejoindre » d'un ami (page Amis, classement entre amis) : nom de sa partie en ligne.
const PARTIE_AMI = (() => {
  const nom = new URLSearchParams(location.search).get('rejoindre') || '';
  return RE_PARTIE.test(nom) || RE_PROVINCE_AMI.test(nom) ? nom : null;
})();

function afficherMessage(titre, texte) {
  message = { titre, texte };
  el.titre.textContent = t('site.nom');
  el.messageTitre.textContent = t(titre);
  el.messageTexte.textContent = t(texte);
  el.message.hidden = false;
  el.cadre.hidden = true;
}

// Jeu retiré du site (jeux-retires.json, « retires » de catalog.json) : ancien lien, favori,
// appli installée, avec ou sans connexion, même s'il est encore gardé sur l'appareil. On le
// dit simplement, avec un gros bouton vers le jeu proche, sinon vers les jeux de son genre,
// et toujours un bouton vers tous les jeux.
async function trouverSuite(jeu, jeux) {
  // Hors connexion, on n'envoie que vers un jeu déjà gardé sur l'appareil.
  const horsConnexion = navigator.onLine === false;
  const gardes = horsConnexion ? await jeuxHorsLigne() : null;
  const proche = jeux.find((j) => j.id === jeu.vers && (!gardes || gardes.has(j.id)));
  const id = /^genre:([a-z-]+)$/.exec(jeu.vers || '')?.[1];
  const genre = !horsConnexion && jeux.some((j) => j.genre === id && jeuDisponible(j)) ? id : null;
  return { jeu, proche, genre };
}

function afficherRetire() {
  const { jeu, proche, genre } = retire;
  const titre = t('jeu.retire.titre', { titre: titreJeu(jeu) });
  afficherMessage('jeu.introuvable', 'jeu.retire.texte');
  el.messageTitre.textContent = titre;
  majSeo({ titre: t('jeu.titreDocument', { titre: titreJeu(jeu) }), description: titre });
  // Lanceur gardé d'une version plus ancienne (service worker) : sans ce bouton, « Voir tous les jeux » suffit.
  if (!el.proche || !(proche || genre)) return;
  if (proche) {
    el.messageTexte.textContent = `${t('jeu.retire.texte')} ${t('jeu.retire.proche')}`;
    el.proche.href = urlJeu(proche, jeuDisponible(proche) ? getLang() : 'fr');
    el.procheTitre.textContent = t('jeu.retire.bouton', { titre: titreJeu(proche) });
    el.procheJaquette.src = `/${proche.cover}`;
  } else {
    el.proche.href = urlCategorie('genre', genre, getLang());
    el.procheTitre.textContent = t('jeu.retire.genre', { genre: nomGenre(genre, true) });
  }
  el.procheJaquette.hidden = !proche;
  el.proche.hidden = false;
  el.voirTous.classList.add('bouton-secondaire');
}

// Arrivée hors connexion depuis une fiche qui n'était pas gardée (sw.js) : le
// retour vers cette fiche tournerait en rond, il mène donc à l'accueil.
const SANS_FICHE = new URLSearchParams(location.search).has('depuis');
// « ?debug=1 » tapé à la main dans l'adresse : mode test du jeu (le cadre isolé ne voit pas l'adresse).
// Rien d'autre ne l'active ; un jeu qui n'a pas de mode test l'ignore.
const MODE_TEST = new URLSearchParams(location.search).get('debug') === '1';

// Textes du lanceur qui dépendent de la langue (titre, plein écran, onglet),
// et bouton retour : vers la fiche du jeu dans la langue choisie (en français
// si le jeu n'est pas proposé dans cette langue), sinon l'accueil.
function afficherTextes() {
  el.retour.href = jeuCourant && !SANS_FICHE
    ? urlJeu(jeuCourant, jeuDisponible(jeuCourant) ? getLang() : 'fr')
    : urlAccueil(getLang());
  if (el.voirTous) el.voirTous.href = urlAccueil(getLang());
  // Formulaire public de demandes, avec ce jeu déjà choisi.
  if (el.signaler) {
    el.signaler.hidden = !jeuCourant;
    el.signaler.href = urlProposer(getLang(), jeuCourant?.id);
  }
  if (jeuCourant) {
    const titre = titreJeu(jeuCourant);
    el.titre.textContent = titre;
    el.cadre.title = titre;
    majSeo({ titre: t('jeu.titreDocument', { titre }), description: presentationJeu(jeuCourant) });
  } else {
    el.cadre.title = t('jeu.cadre');
    majSeo({ titre: t('jeu.titrePage'), description: t('meta.description') });
    if (retire) afficherRetire();
    else if (message) afficherMessage(message.titre, message.texte);
    else el.titre.textContent = t('jeu.chargement');
  }
  el.pleinEcran.setAttribute('aria-label', document.fullscreenElement ? t('jeu.quitterPleinEcran') : t('jeu.pleinEcran'));
}

// --- Plein écran (indisponible sur iPhone : le bouton reste alors caché) ----

if (document.fullscreenEnabled) {
  el.pleinEcran.hidden = false;
  el.pleinEcran.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el.scene.requestFullscreen();
    } catch (e) {
      console.warn('Plein écran refusé :', e);
    }
  });
  document.addEventListener('fullscreenchange', () => {
    el.pleinEcran.setAttribute('aria-label', document.fullscreenElement ? t('jeu.quitterPleinEcran') : t('jeu.pleinEcran'));
    el.cadre.focus();
  });
}

// --- Mesure d'audience (mesure.js) -------------------------------------------
// Nom du jeu en français (racine de game.json) : le même dans toutes les langues.
// Sans accord du visiteur, mesure.js n'envoie rien.
function mesurer(nom, parametres = {}) {
  if (!jeuCourant) return;
  window.FMG_MESURE?.evenement(nom, { game_id: jeuCourant.id, game_name: jeuCourant.title, ...parametres });
}

const SENS_VOTE = { 1: 'up', '-1': 'down', 0: 'cancel' };

// --- Votes ------------------------------------------------------------------

let minuteurInfo;

function afficherInfoVote(texte, duree = 2500) {
  el.infoVote.textContent = texte;
  el.infoVote.hidden = false;
  clearTimeout(minuteurInfo);
  minuteurInfo = setTimeout(() => { el.infoVote.hidden = true; }, duree);
}

function afficherMonVote(valeur) {
  el.votePlus.setAttribute('aria-pressed', String(valeur === 1));
  el.voteMoins.setAttribute('aria-pressed', String(valeur === -1));
}

function activerVotes(gameId) {
  afficherMonVote(monVote(gameId));
  el.votePlus.hidden = false;
  el.voteMoins.hidden = false;

  const cliquer = async (pouce) => {
    // Même pouce une 2e fois = annulation ; l'autre pouce = remplacement.
    const valeur = monVote(gameId) === pouce ? 0 : pouce;
    afficherMonVote(valeur); // l'affichage change tout de suite, même hors ligne
    mesurer('vote', { vote_direction: SENS_VOTE[valeur] });
    const horsConnexion = navigator.onLine === false;
    if (horsConnexion) {
      // Pas d'erreur : le vote est gardé sur l'appareil et partira au retour du réseau.
      afficherInfoVote(valeur === 0 ? t('vote.annulationPlusTard') : t('vote.plusTard'), 4000);
    } else {
      afficherInfoVote(valeur === 0 ? t('vote.annule') : t('vote.merci'));
    }
    const resultat = await voter(gameId, valeur);
    if (!horsConnexion && resultat === 'en-attente' && monVote(gameId) === valeur) {
      afficherInfoVote(t('vote.garde'), 4000);
    }
    el.cadre.focus(); // le clavier revient au jeu
  };
  el.votePlus.addEventListener('click', () => cliquer(1));
  el.voteMoins.addEventListener('click', () => cliquer(-1));
}

// --- Chargement du jeu --------------------------------------------------------
// Le lanceur lit lui-même le fichier du jeu, puis l'affiche dans le cadre isolé
// (srcdoc). Un cadre sandbox sans allow-same-origin échappe en effet au service
// worker : chargé par son adresse, le jeu ne pourrait pas marcher hors connexion.
// Lu ici, il passe par le service worker et reste jouable sans réseau.

// --- Sauvegarde des jeux (save.js) ---------------------------------------------
// Le cadre isolé n'a pas de stockage : le lanceur garde la sauvegarde du jeu
// dans le localStorage du site, sous « save_<id> ». Il la donne au jeu au
// démarrage (window.JEL_SAUVEGARDES) et enregistre les messages
// « jel-sauvegarde » du jeu, pour sa seule clé. Chaque changement est aussi
// noté pour le serveur (sauvegardes-nuage.js : la progression suit d'un
// appareil à l'autre avec le profil) ; au lancement, la sauvegarde du serveur
// est relue d'abord si le profil est relié à plusieurs appareils.
const SAUVEGARDE_MAX = 100000; // caractères (même limite que save.js)

function cleSauvegarde() { return jeuCourant ? `save_${jeuCourant.id}` : null; }

function lireSauvegarde() {
  const cle = cleSauvegarde();
  if (!cle) return {};
  try {
    const valeur = localStorage.getItem(cle);
    return typeof valeur === 'string' ? { [cle]: valeur } : {};
  } catch { return {}; } // stockage refusé : le jeu repart de zéro
}

function enregistrerSauvegarde(cle, valeur) {
  if (!cle || cle !== cleSauvegarde()) return;
  try {
    if (valeur === null) localStorage.removeItem(cle);
    else if (typeof valeur === 'string' && valeur.length <= SAUVEGARDE_MAX) localStorage.setItem(cle, valeur);
    else return;
    noterSauvegarde(jeuCourant.id);
  } catch (e) {
    console.warn('Sauvegarde du jeu impossible :', e);
  }
}

// Ajoute la règle de sécurité avant tout le code du jeu (juste après <!doctype>,
// pour ne pas changer son mode d'affichage), puis la langue choisie sur le site,
// la sauvegarde du jeu et le script commun de suivi (suivi.js : erreurs du jeu
// et window.FMG.reportEnd).
function proteger(html) {
  const debut = /^﻿?(?:\s|<!--[\s\S]*?-->)*(?:<!doctype[^>]*>)?/i.exec(html)[0];
  // « < » échappé : une sauvegarde ne peut pas fermer la balise <script>.
  const sauvegardes = JSON.stringify(lireSauvegarde()).replace(/</g, '\\u003c');
  // Invitation « Rejoindre » (une seule fois : un jeu relancé dans une autre langue n'y retourne pas).
  const rejoindre = invitation ? `window.JEL_REJOINDRE=${JSON.stringify(invitation)};` : '';
  invitation = null;
  // JEL_STOCKAGE : le lanceur garde les grosses données du jeu (stockage.js) dans l'IndexedDB du site.
  const reglages = `<script>window.JEL_LANG=${JSON.stringify(getLang())};window.JEL_SAUVEGARDES=${sauvegardes};window.JEL_STOCKAGE=1;${MODE_TEST ? 'window.JEL_DEBUG=1;' : ''}${rejoindre}</script>`;
  return `${debut}<meta http-equiv="Content-Security-Policy" content="${CSP_JEU}">${reglages}${SCRIPT_SUIVI}${html.slice(debut.length)}`;
}

function afficherJeu() {
  multi?.fermer(); // jeu relancé (autre langue) : il redemandera sa partie en ligne
  tempsReel?.fermer();
  el.cadre.addEventListener('load', () => el.cadre.focus(), { once: true });
  el.cadre.srcdoc = proteger(htmlJeu);
}

// Partie d'un ami pleine, terminée ou impossible à joindre : message clair, puis
// « Ouvrir le jeu quand même » (sans invitation) ou retour à la page Amis.
function proposerQuandMeme(etat) {
  return new Promise((ok) => {
    const cle = { pleine: 'pleine', complet: 'pleine', introuvable: 'terminee' }[etat] || 'indisponible';
    el.rejoindreTitre.textContent = t(`amis.lanceur.${cle}.titre`);
    el.rejoindreTexte.textContent = t(`amis.lanceur.${cle}.texte`);
    el.rejoindreRetour.href = urlAmis(getLang());
    el.rejoindre.hidden = false;
    el.cadre.hidden = true;
    el.rejoindreOuvrir.focus();
    el.rejoindreOuvrir.addEventListener('click', () => { el.rejoindre.hidden = true; el.cadre.hidden = false; ok(); }, { once: true });
  });
}

async function chargerJeu(jeu) {
  // En même temps que le fichier du jeu : la sauvegarde du serveur (profil sur plusieurs appareils, 2 s au plus).
  const sauvegardeRelue = sauvegardeAuLancement(jeu.id);
  const reponse = await fetch(jeu.play); // ex. « games/saut-obstacles/?v=1 »
  if (!reponse.ok) throw Object.assign(new Error(`HTTP ${reponse.status}`), { statut: reponse.status });
  htmlJeu = await reponse.text();
  if (jeu.province) {
    // « Cités voisines » : comptoir de province (requêtes HTTP au Worker multijoueur, à la demande du jeu).
    province = brancherProvince({
      jeu, cadre: el.cadre, ticket: () => ticketMulti(jeu.id),
      surProvince: (nom) => annoncer({ etat: 'jeu', jeu: jeu.id, partie: nom }),
    });
    // Bouton « Rejoindre » d'un ami : sa province ; le jeu ouvre l'écran d'arrivée avec le code.
    const ami = PARTIE_AMI && PARTIE_AMI.startsWith(`${jeu.id}.`) ? RE_PROVINCE_AMI.exec(PARTIE_AMI) : null;
    if (ami) invitation = { province: ami[1] };
  } else if (jeu.temps_reel) {
    // Jeu en temps réel : son propre lanceur (le jeu ne parle pas le protocole du tour par tour).
    // ticket et nommer : pseudos des joueurs, seulement pour un jeu qui les demande (config.noms).
    tempsReel = brancherTempsReel({
      jeu, html: htmlJeu, cadre: el.cadre, ticket: () => ticketMulti(jeu.id),
      nommer: (n) => t('profil.pseudoDefaut', { n }),
    });
    addEventListener('pagehide', () => tempsReel?.fermer());
  } else if (jeu.multijoueur) {
    multi = brancherMultijoueur({
      jeu, html: htmlJeu, cadre: el.cadre, ticket: () => ticketMulti(jeu.id),
      nommer: (n) => t('profil.pseudoDefaut', { n }),
      // Partie en ligne rejointe ou quittée : présence des amis (bouton « Rejoindre » chez eux).
      surPartie: (nom, demandee) => {
        annoncer({ etat: 'jeu', jeu: jeu.id, partie: nom });
        if (nom && demandee && nom !== demandee) afficherInfoVote(t('amis.lanceur.autrePartie'), 6000);
      },
    });
    // Bouton « Rejoindre » d'un ami : la même partie, si ce jeu sait l'ouvrir et qu'elle a une place.
    if (PARTIE_AMI && PARTIE_AMI.startsWith(`${jeu.id}.`)) {
      if (jeu.rejoindre === true) {
        el.titre.textContent = t('amis.lanceur.verification');
        const etat = await verifierPartie(jeu.id, PARTIE_AMI);
        el.titre.textContent = titreJeu(jeu);
        if (etat === 'ouverte') invitation = { partie: PARTIE_AMI };
        else await proposerQuandMeme(etat);
      } else {
        setTimeout(() => afficherInfoVote(t('amis.lanceur.pasAdapte'), 7000), 1500);
      }
    }
  }
  await sauvegardeRelue;
  afficherJeu();
}

// Première visite (arrivée par une fiche, sans service worker encore actif) : le
// jeu a été lu avant que le service worker ne contrôle la page. On le relit dès
// qu'il prend la main (clients.claim) : il est alors gardé pour le hors-ligne.
function garderPourHorsLigne(jeu) {
  if (!('serviceWorker' in navigator) || navigator.serviceWorker.controller) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    fetch(jeu.play).catch(() => { /* hors connexion : tant pis */ });
  }, { once: true });
}

// Messages du jeu :
// - « jel-langue » (bouton de langue) : on enregistre le choix et on relance le jeu ;
// - « jel-erreur » (SCRIPT_SUIVI) : erreur JavaScript, notée pour le suivi ;
// - « jel-fin » (SCRIPT_SUIVI, FMG.reportEnd) : victoire ou défaite, avec le niveau ;
// - « jel-termine » (SCRIPT_SUIVI, FMG.reportComplete) : tout le jeu est terminé, avec ses étoiles (profil.js) ;
// - « jel-sauvegarde » (save.js) : progression du jeu à garder sur l'appareil ;
// - « jel-stockage » (stockage.js) : grosses données du jeu (IndexedDB du site), fichier à exporter ;
// - « jel-multi » (multijoueur/moteur.js) : partie en ligne d'un jeu multijoueur ;
// - « jel-tr » (temps-reel/moteur.js) : partie en ligne d'un jeu en temps réel ;
// - « jel-province » : échanges d'un jeu « province » avec son comptoir (province/lanceur.js).
addEventListener('message', (evenement) => {
  if (evenement.source !== el.cadre.contentWindow) return;
  const donnees = evenement.data;
  if (donnees?.type === 'jel-province' && typeof donnees.op === 'string') {
    if (province) province.recevoir(donnees);
    else el.cadre.contentWindow.postMessage({ type: 'jel-province', id: donnees.id, ok: false, erreur: 'jeu' }, '*');
    return;
  }
  if (donnees?.type === 'jel-tr' && typeof donnees.op === 'string') {
    if (tempsReel) tempsReel.recevoir(donnees);
    else el.cadre.contentWindow.postMessage({ type: 'jel-tr', etat: 'solo', raison: 'jeu' }, '*');
    return;
  }
  if (donnees?.type === 'jel-multi' && typeof donnees.op === 'string') {
    if (multi) multi.recevoir(donnees);
    else el.cadre.contentWindow.postMessage({ type: 'jel-multi', etat: 'solo', raison: 'jeu' }, '*');
    return;
  }
  if (donnees?.type === 'jel-erreur' && typeof donnees.message === 'string') {
    noterErreur(donnees.message);
    return;
  }
  if (donnees?.type === 'jel-fin') {
    noterFin({ completed: donnees.completed === true, level: donnees.level });
    return;
  }
  if (donnees?.type === 'jel-termine') {
    if (jeuCourant) noterTermine(jeuCourant.id, donnees.stars, donnees.maxStars);
    return;
  }
  if (donnees?.type === 'jel-sauvegarde' && typeof donnees.cle === 'string') {
    enregistrerSauvegarde(donnees.cle, donnees.valeur);
    return;
  }
  if (donnees?.type === 'jel-stockage' && Number.isInteger(donnees.id) && typeof donnees.op === 'string') {
    const fenetre = evenement.source, jeuId = jeuCourant?.id;
    traiterStockage(donnees, jeuId).then((reponse) => {
      // le jeu a pu être relancé entre-temps (autre langue) : la réponse ne va qu'à la fenêtre qui a demandé
      try { fenetre.postMessage({ type: 'jel-stockage', id: donnees.id, ...reponse }, '*'); } catch { /* fenêtre fermée */ }
    });
    return;
  }
  if (!donnees || donnees.type !== 'jel-langue' || typeof donnees.lang !== 'string') return;
  window.JEL_I18N.setLang(donnees.lang).then(() => {
    if (htmlJeu) afficherJeu();
  });
});

surChangementLangue(afficherTextes);

// --- Démarrage --------------------------------------------------------------

async function demarrer() {
  await demarrerLangue(null);
  afficherTextes();

  const id = new URLSearchParams(location.search).get('id') || '';
  if (!ID_VALIDE.test(id)) {
    afficherMessage('jeu.introuvable', 'jeu.lienIncorrect');
    return;
  }

  let jeu;
  let catalogue;
  try {
    const reponse = await fetch('catalog.json', { cache: 'no-cache' });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    catalogue = await reponse.json();
    jeu = (catalogue.games || []).find((j) => j.id === id);
  } catch (erreur) {
    console.error('Impossible de charger le catalogue :', erreur);
    afficherMessage('jeu.pasDeConnexion', 'jeu.verifieConnexion');
    return;
  }

  const ancien = !jeu && (catalogue.retires || []).find((j) => j.id === id);
  if (ancien) {
    retire = await trouverSuite(ancien, catalogue.games || []);
    afficherRetire();
    return;
  }
  if (!jeu) {
    afficherMessage('jeu.introuvable', 'jeu.introuvableTexte');
    return;
  }

  jeuCourant = jeu;
  afficherTextes();
  try {
    await chargerJeu(jeu);
  } catch (erreur) {
    console.error('Impossible de charger le jeu :', erreur);
    jeuCourant = null;
    if (erreur.statut === 404) {
      afficherMessage('jeu.introuvable', 'jeu.introuvableTexte');
    } else if (navigator.onLine === false) {
      afficherMessage('jeu.pasHorsLigne', 'jeu.pasHorsLigneTexte');
    } else {
      afficherMessage('jeu.neSeChargePas', 'jeu.reessaie');
    }
    return;
  }
  suivreJeu(jeu.id);
  suivreTemps(jeu.id);
  if (window.top === window && !window.opener) annoncer({ etat: 'jeu', jeu: jeu.id });   // présence : « en jeu » pour les amis
  mesurer('game_start');
  garderPourHorsLigne(jeu);
  activerVotes(jeu.id);

  // Jeu dont le contenu (mots, lettres…) reste en français : on le signale.
  if (jeuEnFrancais(jeu) || !jeuDisponible(jeu)) afficherInfoVote(t('jeu.enFrancais'), 4000);

  // Votes restés en attente (hors ligne lors d'une visite précédente).
  if (votesEnAttente()) envoyerEnAttente();
}

activerHorsLigne();
demarrer();
