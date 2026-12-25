// ==========================================================================
// Free Micro Games — pastille du profil joueur (toutes les pages du site)
//
// Petite pastille dans le coin haut de l'écran (en-tête des pages, barre du
// lanceur) : avatar et niveau du joueur. Un toucher ouvre un menu : en tête, l'avatar,
// le pseudo, le niveau et la barre d'expérience (lien « Mon profil »), puis « Mes jeux »,
// « Mes badges », « Classement », « Amis », « Changer mon avatar » et « Sauvegarder
// mon profil » ; les entrées du profil ouvrent le bon bloc de la page (#bloc-…)
// (docs/cadrage-fidelisation.md, sections 2, 8 et 14.12 ; docs/consigne-amis.md,
// section 2). Un point doré sur la
// pastille signale une demande d'ami en attente ; une annonce le dit aussi,
// une fois, quand une nouvelle demande arrive.
// Sur les pages du site (pas le lanceur, qui le fait lui-même), elle annonce la
// présence « en ligne » aux amis (amis.js : seulement avec au moins un ami,
// page visible).
// Elle crée aussi le profil dès la première visite, envoie ce qui attend
// (profil.js), affiche les gains (niveau, badges, jeu terminé), le message de
// bienvenue au retour d'un jour à l'autre (accueil) et le check vert des jeux
// terminés sur les vignettes de la page.
// Elle compte les jours de visite et, sur l'accueil, lance la bannière des
// nouveautés (nouveautes.js, docs/cadrage-fidelisation.md, 14.15), puis
// l'invitation à choisir un pseudo (invite-pseudo.js, 14.14), qui rouvre
// ensuite ce menu une fois (ouvrirMenu). Les nouveautés décident d'abord : un
// seul encart à la fois, et la nouveauté passe avant.
// Chargée par toutes les pages générées (scripts/pages-seo.mjs) et par le lanceur.
// ==========================================================================

import * as R from './profil-reglages.js';
import {
  etat, rafraichir, surChangement, marquerTermines, nomAffiche, derniereVisite, noterVisite,
} from './profil.js';
import { peindreAvatar } from './avatars.js';
import { chargerTextes, t, langue, surChangementLangue } from './profil-textes.js';
import { urlProfil, urlClassement, urlAmis, urlJeu } from './chemins.js';
import { dateNouveaute, parNouveaute } from './taxonomie.js';
import { annoncer as annoncerPresence } from './amis.js';
import { compterJour, demarrer as demarrerInvite } from './invite-pseudo.js';
import { demarrer as demarrerNouveautes } from './nouveautes.js';

const DUREE_TOAST = 4500;
let bouton = null;
let menu = null;

function creerPastille() {
  const lanceur = document.querySelector('.barre-jeu');
  const entete = document.querySelector('.entete-haut');
  const boite = document.createElement('div');
  boite.className = 'pastille-profil';
  boite.innerHTML = `
    <button type="button" class="pastille-bouton" aria-haspopup="true" aria-expanded="false">
      <span class="pastille-avatar" aria-hidden="true"></span><span class="pastille-niveau" aria-hidden="true"></span>
      <span class="pastille-demande" aria-hidden="true" hidden></span>
    </button>
    <div class="pastille-menu" role="menu" hidden>
      <a role="menuitem" class="pastille-tete" data-lien="profil">
        <span class="pastille-tete-avatar" aria-hidden="true"></span>
        <span class="pastille-tete-texte">
          <span class="pastille-tete-titre"></span>
          <strong class="pastille-tete-nom"></strong>
          <span class="pastille-tete-niveau"></span>
          <span class="profil-barre" aria-hidden="true"><span></span></span>
        </span>
      </a>
      <a role="menuitem" class="pastille-lien" data-lien="jeux"><span></span><span class="pastille-compte"></span></a>
      <a role="menuitem" class="pastille-lien" data-lien="badges"><span></span><span class="pastille-compte"></span></a>
      <a role="menuitem" class="pastille-lien" data-lien="classement"></a>
      <a role="menuitem" class="pastille-lien" data-lien="amis"></a>
      <span class="pastille-separ" role="separator"></span>
      <a role="menuitem" class="pastille-lien" data-lien="avatar"></a>
      <a role="menuitem" class="pastille-lien" data-lien="sauvegarde"></a>
    </div>`;
  if (lanceur) {
    boite.classList.add('dans-lanceur');
    lanceur.insertBefore(boite, document.getElementById('plein-ecran') || null);
  } else if (entete) {
    entete.insertBefore(boite, entete.querySelector('.entete-langue, .langues') || null);
  } else {
    boite.classList.add('flottante');
    document.body.append(boite);
  }
  bouton = boite.querySelector('.pastille-bouton');
  menu = boite.querySelector('.pastille-menu');
  const fermer = () => { menu.hidden = true; bouton.setAttribute('aria-expanded', 'false'); };
  bouton.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
    bouton.setAttribute('aria-expanded', String(!menu.hidden));
    if (!menu.hidden) menu.querySelector('a')?.focus();
  });
  document.addEventListener('click', (e) => { if (!boite.contains(e.target)) fermer(); });
  // Un lien vers un bloc de la page de profil déjà ouverte ne change pas de page : on ferme.
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { fermer(); bouton.focus(); } });
}

// Ouvre le menu sans toucher la pastille (après un pseudo choisi dans l'invitation).
function ouvrirMenu() {
  if (!menu) return;
  menu.hidden = false;
  bouton.setAttribute('aria-expanded', 'true');
  menu.querySelector('a')?.focus();
}

function afficher() {
  if (!bouton) return;
  const e = etat();
  const lang = langue();
  peindreAvatar(bouton.querySelector('.pastille-avatar'), {
    avatar: e?.avatar, cadre: e?.cadre || 'aucun', niveau: e ? e.niveau : null, anime: true,
  });
  bouton.querySelector('.pastille-niveau').textContent = e ? String(e.niveau) : '·';
  // Demandes d'ami en attente : point doré sur la pastille, nombre dans le menu.
  const demandes = e?.amis?.recues || 0;
  bouton.querySelector('.pastille-demande').hidden = !demandes;
  const aria = e
    ? t('profil.pastilleAria', { nom: nomAffiche(e, t), n: e.niveau, rang: t(`rang.${R.rangPourNiveau(e.niveau).id}`) })
    : t('profil.pastille');
  bouton.setAttribute('aria-label', demandes ? `${aria} · ${t('amis.pastilleDemandes', { n: demandes })}` : aria);
  bouton.title = bouton.getAttribute('aria-label');
  const lien = (nom) => menu.querySelector(`[data-lien="${nom}"]`);
  const profil = urlProfil(lang);

  // En tête : avatar, pseudo, niveau et rang, barre d'expérience ; mène au profil.
  const tete = lien('profil');
  tete.href = profil;
  tete.querySelector('.pastille-tete-titre').textContent = t('profil.monProfil');
  peindreAvatar(tete.querySelector('.pastille-tete-avatar'), {
    avatar: e?.avatar, cadre: e?.cadre || 'aucun', niveau: e ? e.niveau : null,
  });
  const nom = tete.querySelector('.pastille-tete-nom');
  const niveau = tete.querySelector('.pastille-tete-niveau');
  const piste = tete.querySelector('.profil-barre');
  nom.hidden = niveau.hidden = piste.hidden = !e;
  if (e) {
    nom.textContent = nomAffiche(e, t);
    niveau.textContent = `${t('profil.niveau', { n: e.niveau })} · ${t(`rang.${R.rangPourNiveau(e.niveau).id}`)}`;
    const pourcent = e.suivant ? Math.max(0, Math.min(100, Math.round(((e.xp - e.seuil) / (e.suivant - e.seuil)) * 100))) : 100;
    piste.firstElementChild.style.width = `${pourcent}%`;
    tete.setAttribute('aria-label', `${t('profil.monProfil')} · ${nomAffiche(e, t)} · ${niveau.textContent}`);
  } else {
    tete.removeAttribute('aria-label');
  }

  // Entrées qui ouvrent un bloc de la page de profil, avec leur compte.
  const jeux = lien('jeux');
  jeux.href = `${profil}#bloc-jeux`;
  jeux.firstElementChild.textContent = t('profil.menu.jeux');
  jeux.lastElementChild.textContent = e?.jeux?.length ? String(e.jeux.length) : '';
  const badges = lien('badges');
  badges.href = `${profil}#bloc-badges`;
  badges.firstElementChild.textContent = t('profil.menu.badges');
  const rares = R.listeBadges();
  const obtenus = new Set((e?.badges || []).map((b) => b.id));
  badges.lastElementChild.textContent = e ? t('profil.pli.badges', { n: rares.filter((b) => obtenus.has(b.id)).length, max: rares.length }) : '';
  lien('avatar').href = `${profil}#bloc-apparence`;
  lien('avatar').textContent = t('profil.apparence.changer');
  lien('sauvegarde').href = `${profil}#bloc-code`;
  lien('sauvegarde').textContent = t('profil.menu.sauvegarde');

  const classement = lien('classement');
  const amis = lien('amis');
  classement.href = urlClassement(lang);
  classement.textContent = t('classement.titre');
  amis.href = urlAmis(lang);
  amis.textContent = demandes ? t('amis.menuDemandes', { n: demandes }) : t('amis.menu');
  amis.classList.toggle('avec-demande', !!demandes);
  marquerTermines(document, t('profil.termine'));
  signalerDemandes(demandes);
}

// Annonce d'une nouvelle demande d'ami : une fois par hausse du nombre (pas à chaque page).
const CLE_DEMANDES = 'fmg-amis-vues';
function signalerDemandes(n) {
  let vues = 0;
  try { vues = Number(localStorage.getItem(CLE_DEMANDES)) || 0; } catch { /* stockage refusé */ }
  if (n > vues && !document.body.classList.contains('page-amis')) toast(t('amis.toast.demandes', { n }));
  if (n !== vues) { try { localStorage.setItem(CLE_DEMANDES, String(n)); } catch { /* tant pis */ } }
}

// --- Annonces (niveau, badges, jeu terminé) ----------------------------------------

let zoneToasts = null;
// dessin (facultatif) : avatar montré dans l'annonce ({ avatar, cadre, niveau } de peindreAvatar).
function toast(texte, dessin = null) {
  if (!zoneToasts) {
    zoneToasts = document.createElement('div');
    zoneToasts.className = 'profil-toasts';
    zoneToasts.setAttribute('role', 'status');
    zoneToasts.setAttribute('aria-live', 'polite');
    document.body.append(zoneToasts);
  }
  const p = document.createElement('p');
  p.className = 'profil-toast';
  if (dessin) {
    p.classList.add('avec-avatar');
    const image = document.createElement('span');
    image.setAttribute('aria-hidden', 'true');
    peindreAvatar(image, { ...dessin, anime: true });
    const mots = document.createElement('span');
    mots.textContent = texte;
    p.append(image, mots);
  } else {
    p.textContent = texte;
  }
  zoneToasts.append(p);
  setTimeout(() => p.classList.add('part'), DUREE_TOAST);
  setTimeout(() => p.remove(), DUREE_TOAST + 600);
}

// Nouveau rang, avatars et cadres débloqués par un passage de niveau ou un badge.
function annoncerDeblocages(gains) {
  const e = etat();
  const moi = { avatar: e?.avatar, cadre: e?.cadre || 'aucun', niveau: gains.niveau };
  const avant = gains.niveauAvant || 1;
  const nouveaux = new Set(gains.badges || []);
  const debloque = (x) => (x.badge ? nouveaux.has(x.badge) : x.niveau > avant && x.niveau <= gains.niveau);
  if (gains.niveau > avant) {
    const rang = R.rangPourNiveau(gains.niveau);
    if (rang.id !== R.rangPourNiveau(avant).id) toast(t('profil.toast.rang', { rang: t(`rang.${rang.id}`) }), { ...moi, aura: true });
  }
  for (const a of R.AVATARS.filter(debloque)) toast(t('profil.toast.avatar', { nom: t(`avatar.${a.id}`) }), { avatar: a.id, cadre: null });
  for (const c of R.CADRES.filter(debloque)) toast(t('profil.toast.cadre', { nom: t(`cadre.${c.id}`) }), { ...moi, cadre: c.id, niveau: null });
}

function annoncer(gains) {
  if (!gains) return;
  for (const f of gains.termines || []) {
    if (f.statut === 'ok') toast(t('profil.toast.termine', { xp: f.xp }));
    else if (f.statut === 'deja' && f.xp > 0) toast(t('profil.toast.etoiles', { xp: f.xp }));
  }
  if (gains.niveau > gains.niveauAvant) toast(t('profil.toast.niveau', { n: gains.niveau }));
  for (const b of gains.badges || []) toast(t('profil.toast.badge', { badge: t(`badge.${b}`) }));
  if (gains.niveau) annoncerDeblocages(gains);
  if (gains.bienvenue) bienvenue(gains.bienvenue);
}

// --- Bienvenue au retour (accueil) -----------------------------------------------------

async function bienvenue({ serie, bonus }) {
  const accueil = document.getElementById('vitrine');
  if (!accueil) {
    if (bonus) toast(t('profil.toast.serie', { n: serie, xp: bonus }));
    return;
  }
  const precedente = derniereVisite();
  noterVisite(new Date().toISOString().slice(0, 10));
  let nouveaux = [];
  if (precedente) {
    try {
      const catalogue = await (await fetch('/catalog.json')).json();
      nouveaux = (catalogue.games || []).filter((j) => dateNouveaute(j) > precedente && !String(j.ages || '').startsWith('13'))
        .sort((a, b) => parNouveaute(a, b));
    } catch { /* hors connexion : sans la liste */ }
  }
  const carte = document.createElement('section');
  carte.className = 'bienvenue';
  carte.setAttribute('aria-label', t('profil.bienvenue.titre'));
  const lang = langue();
  const titre = (j) => j.i18n?.[lang]?.title || j.title;
  carte.innerHTML = `
    <button type="button" class="bienvenue-fermer" aria-label="${t('profil.fermer')}">✕</button>
    <h2></h2>
    <p class="bienvenue-serie"></p>
    <p class="bienvenue-nouveaux" hidden></p>
    <ul class="bienvenue-jeux"></ul>`;
  carte.querySelector('h2').textContent = t('profil.bienvenue.titre');
  carte.querySelector('.bienvenue-serie').textContent = serie >= 2
    ? t('profil.bienvenue.serie', { n: serie, xp: bonus })
    : t('profil.bienvenue.nouvelleSerie');
  if (nouveaux.length) {
    const texte = carte.querySelector('.bienvenue-nouveaux');
    texte.hidden = false;
    texte.textContent = t('profil.bienvenue.nouveaux', { n: nouveaux.length });
    const liste = carte.querySelector('.bienvenue-jeux');
    for (const j of nouveaux.slice(0, 6)) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = urlJeu(j, lang);
      a.innerHTML = `<img src="/${j.cover}" alt="" width="600" height="800" loading="lazy" decoding="async"><span></span>`;
      a.querySelector('span').textContent = titre(j);
      li.append(a);
      liste.append(li);
    }
  }
  carte.querySelector('.bienvenue-fermer').addEventListener('click', () => carte.remove());
  accueil.parentNode.insertBefore(carte, accueil);
}

// --- Démarrage ----------------------------------------------------------------------------

async function demarrer() {
  await chargerTextes();
  creerPastille();
  afficher();
  surChangement((e, gains) => { afficher(); annoncer(gains); });
  surChangementLangue(afficher);
  // Le catalogue de l'accueil se remplit après : check vert sur les nouvelles cartes.
  let prevu = false;
  new MutationObserver(() => {
    if (prevu) return;
    prevu = true;
    requestAnimationFrame(() => { prevu = false; marquerTermines(document, t('profil.termine')); });
  }).observe(document.body, { childList: true, subtree: true });
  if (!derniereVisite()) noterVisite(new Date().toISOString().slice(0, 10));
  // Jours de visite (toutes les pages) et, sur l'accueil, la nouveauté du moment
  // puis « Choisis ton pseudo » (dans cet ordre : un seul encart, la nouveauté d'abord).
  compterJour();
  if (document.getElementById('nouveaute-banniere')) demarrerNouveautes();
  if (document.getElementById('invite-pseudo')) demarrerInvite({ ouvrirMenu });
  await rafraichir();
  // Présence « en ligne » pour les amis (le lanceur annonce lui-même « en jeu »).
  if (!document.querySelector('.barre-jeu')) annoncerPresence({ etat: 'site' });
}

demarrer();
