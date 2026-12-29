// ==========================================================================
// Free Micro Games — page de profil du joueur (/profil/, /en/profile/…)
//
// Affiche le profil gardé sur l'appareil (copie de la base, profil.js) puis
// le relit : avatar, pseudo (modifiable), niveau et expérience, rang de la
// semaine ; trois chiffres (série de jours consécutifs, étoiles, jeux terminés) ;
// puis des blocs qui se déplient, chacun avec son résumé sur la ligne fermée
// (docs/cadrage-fidelisation.md, 14.12) : jeux joués (ouvert par défaut ; derniers
// d'abord, filtres Tous / En cours / Terminés, temps passé, étoiles, check vert,
// « Continuer » ou « Rejouer »), badges, trophées (podiums du classement général :
// 14.9), parties en ligne, choix de l'avatar et du cadre, amis (nombre, rang
// parmi eux cette semaine, mode invisible : docs/consigne-amis.md), code de
// sauvegarde (afficher, copier, ou relier cet appareil à un autre profil).
// Une adresse en #bloc-<nom> (menu de la pastille, page Amis) ouvre ce bloc.
// Page générée par scripts/pages-seo.mjs (gabarits/profil.html), non indexée.
// ==========================================================================

import * as R from './profil-reglages.js';
import { lireCode } from './profil-code.js';
import {
  etat, rafraichir, surChangement, nomAffiche, demanderCode, restaurer, changerPseudo,
  changerApparence, classement, marquerTermines,
} from './profil.js';
import { peindreAvatar } from './avatars.js';
import { chargerTextes, t, langue, date, titrePeriode } from './profil-textes.js';
import { urlJeu, urlLanceur, urlClassement } from './chemins.js';
import { classementAmis, changerInvisible } from './amis.js';

const $ = (id) => document.getElementById(id);
let catalogue = new Map();
let retires = new Map();       // jeux retirés du site (« retires » de catalog.json) : leur titre
let tousLesTrophees = false;   // « Voir plus » touché : toute la liste des trophées
const TROPHEES_VISIBLES = 10;  // trophées listés avant « Voir plus »
const JEUX_VISIBLES = 6;       // jeux listés avant « Voir tous mes jeux »
let filtreJeux = 'tous';       // « tous », « enCours » ou « termines »
let tousLesJeux = false;       // « Voir tous mes jeux » touché
const MEDAILLE = { 1: '🥇', 2: '🥈', 3: '🥉' };

// Vitrine des trophées : par période (semaines, mois), le nombre de 1res, 2es et 3es places,
// puis la liste des périodes, plus récentes d'abord.
function afficherTrophees(e) {
  const trophees = Array.isArray(e.trophees) ? e.trophees : [];
  $('resume-trophees').textContent = t('profil.pli.trophees', { n: trophees.length });
  $('profil-trophees-resume').textContent = trophees.length ? t('profil.trophees.resume', { n: trophees.length }) : t('profil.trophees.vide');
  const vitrine = $('profil-trophees');
  vitrine.textContent = '';
  vitrine.hidden = !trophees.length;
  for (const periode of ['semaine', 'mois']) {
    const groupe = document.createElement('div');
    groupe.className = 'profil-trophees-groupe';
    const h = document.createElement('h3');
    h.textContent = t(periode === 'mois' ? 'profil.trophees.mois' : 'profil.trophees.semaines');
    const cases = document.createElement('ul');
    cases.className = 'profil-trophees-cases';
    for (const rang of [1, 2, 3]) {
      const n = trophees.filter((x) => x.periode === periode && x.rang === rang).length;
      const li = document.createElement('li');
      li.className = `profil-trophee-case${n ? '' : ' sans-trophee'}`;
      li.setAttribute('aria-label', t('profil.trophees.compteAria', { place: t(`classement.place.${rang}`), n }));
      li.innerHTML = '<span class="picto" aria-hidden="true"></span><span aria-hidden="true"></span>';
      li.firstChild.textContent = MEDAILLE[rang];
      li.lastChild.textContent = String(n);
      cases.append(li);
    }
    groupe.append(h, cases);
    vitrine.append(groupe);
  }
  const liste = $('profil-trophees-liste');
  liste.textContent = '';
  const montres = tousLesTrophees ? trophees : trophees.slice(0, TROPHEES_VISIBLES);
  for (const x of montres) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="picto" aria-hidden="true"></span><span class="sr-only"></span><span></span><span class="points"></span>';
    li.children[0].textContent = MEDAILLE[x.rang] || '';
    li.children[1].textContent = `${t(`classement.place.${x.rang}`)} : `;
    li.children[2].textContent = titrePeriode(x.periode, x.debut);
    li.children[3].textContent = t('classement.pointsXp', { n: x.points });
    liste.append(li);
  }
  const plus = $('profil-trophees-plus');
  plus.hidden = montres.length >= trophees.length;
  plus.onclick = () => { tousLesTrophees = true; afficherTrophees(e); };
}

function titre(jeu, id) {
  if (!jeu) return id;
  return jeu.i18n?.[langue()]?.title || jeu.title;
}

function duree(secondes) {
  const minutes = Math.round(secondes / 60);
  if (minutes < 60) return t('profil.duree.minutes', { n: Math.max(1, minutes) });
  return t('profil.duree.heures', { h: Math.floor(minutes / 60), m: minutes % 60 });
}

function barre(element, valeur, max) {
  const pourcent = max > 0 ? Math.max(0, Math.min(100, Math.round((valeur / max) * 100))) : 0;
  element.setAttribute('aria-valuenow', String(pourcent));
  element.querySelector('span').style.width = `${pourcent}%`;
}

// --- Rendu ------------------------------------------------------------------------

function afficher() {
  const e = etat();
  if (!e) {
    $('profil-etat').textContent = navigator.onLine === false ? t('profil.horsLigne') : t('profil.chargement');
    return;
  }
  $('profil-etat').textContent = '';
  const badges = new Set(e.badges.map((b) => b.id));

  // Carte : avatar avec l'aura de son rang, nom, niveau et rang, expérience.
  const rang = R.rangPourNiveau(e.niveau);
  peindreAvatar($('profil-avatar'), { avatar: e.avatar, cadre: e.cadre, niveau: e.niveau, aura: true, anime: true });
  $('profil-nom').textContent = nomAffiche(e, t);
  // Sans pseudo : pas de médaille ni de podium au classement (rappel sous le nom).
  $('profil-pseudo-rappel').hidden = !!e.pseudo;
  const niveau = $('profil-niveau');
  niveau.textContent = `${t('profil.niveau', { n: e.niveau })} · `;
  const nomRang = document.createElement('span');
  nomRang.className = 'profil-rang-nom';
  nomRang.dataset.rang = rang.id;
  nomRang.textContent = t(`rang.${rang.id}`);
  niveau.append(nomRang);
  if (e.suivant) {
    barre($('profil-barre-xp'), e.xp - e.seuil, e.suivant - e.seuil);
    $('profil-barre-xp').setAttribute('aria-label', t('profil.xpAria'));
    $('profil-xp').textContent = t('profil.xp', { xp: e.xp, reste: e.suivant - e.xp, n: e.niveau + 1 });
  } else {
    barre($('profil-barre-xp'), 1, 1);
    $('profil-xp').textContent = t('profil.xpMax', { xp: e.xp });
  }

  // Trois chiffres : série de jours consécutifs, étoiles, jeux terminés.
  const palier = R.PALIERS_SERIE.find((p) => p > e.serie);
  $('profil-serie-n').textContent = String(e.serie);
  $('profil-serie-libelle').textContent = t('profil.chiffre.serie', { n: e.serie });
  $('profil-serie-record').textContent = t('profil.chiffre.record', { n: e.serieRecord });
  $('profil-serie-prochain').textContent = palier ? t('profil.serie.prochain', { n: palier }) : '';

  // Étoiles : total des jeux terminés qui ont des étoiles.
  const avecEtoiles = e.jeux.filter((j) => j.termine && j.max);
  const gagnees = avecEtoiles.reduce((s, j) => s + (j.etoiles || 0), 0);
  const possibles = avecEtoiles.reduce((s, j) => s + j.max, 0);
  $('profil-etoiles-n').textContent = String(gagnees);
  $('profil-etoiles-libelle').textContent = t('profil.chiffre.etoiles', { n: gagnees });
  $('profil-etoiles-sur').textContent = possibles ? t('profil.chiffre.etoilesSur', { max: possibles }) : '';
  barre($('profil-barre-etoiles'), gagnees, possibles);
  $('profil-barre-etoiles').setAttribute('aria-label', possibles ? t('profil.etoiles.total', { n: gagnees, max: possibles }) : t('profil.etoiles.aucune'));

  const termines = e.jeux.filter((j) => j.termine).length;
  $('profil-termines-n').textContent = String(termines);
  $('profil-termines-libelle').textContent = t('profil.chiffre.termines', { n: termines });
  $('profil-termines-joues').textContent = t('profil.chiffre.joues', { n: e.jeux.length });

  // Jeux joués, derniers d'abord, selon le filtre choisi ; les premiers seulement
  // jusqu'à « Voir tous mes jeux ».
  $('resume-jeux').textContent = t('profil.pli.jeux', { n: e.jeux.length });
  const filtres = $('profil-jeux-filtres');
  filtres.hidden = e.jeux.length === 0;
  for (const b of filtres.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.filtre === filtreJeux));
  // Jeu retiré du site : il garde son temps, ses étoiles et son badge, sans lien ni bouton ; après les
  // jeux encore proposés, et jamais dans « En cours » (on ne peut plus le continuer).
  const retire = (j) => catalogue.size > 0 && !catalogue.has(j.id);
  const choisis = e.jeux.filter((j) => (filtreJeux === 'enCours' ? !j.termine && !retire(j) : filtreJeux === 'termines' ? !!j.termine : true))
    .sort((a, b) => Number(retire(a)) - Number(retire(b)));
  const montres = tousLesJeux ? choisis : choisis.slice(0, JEUX_VISIBLES);
  const plus = $('profil-jeux-plus');
  plus.hidden = montres.length >= choisis.length;
  plus.textContent = t('profil.jeux.plus', { n: choisis.length });
  const liste = $('profil-jeux');
  liste.textContent = '';
  const vide = $('profil-jeux-vide');
  vide.hidden = choisis.length > 0;
  vide.textContent = t(e.jeux.length ? 'profil.jeux.videFiltre' : 'profil.jeux.vide');
  for (const j of montres) {
    const fiche = catalogue.get(j.id);
    const nom = titre(fiche || retires.get(j.id), j.id);
    const li = document.createElement('li');
    li.className = `profil-jeu${retire(j) ? ' profil-jeu-retire' : ''}`;
    li.dataset.jeu = j.id;
    const lien = document.createElement(retire(j) ? 'div' : 'a');
    lien.className = 'profil-jeu-lien';
    // Slugs traduits du catalogue ; sans lui (hors connexion), le lanceur, qui ne demande que l'identifiant.
    if (!retire(j)) lien.href = fiche ? urlJeu(fiche, langue()) : urlLanceur(j.id, langue());
    const jaquette = document.createElement('div');
    jaquette.className = 'jaquette';
    const img = document.createElement('img');
    img.src = fiche ? `/${fiche.cover}` : '/assets/sans-jaquette.svg';
    img.alt = '';
    img.width = 600;
    img.height = 800;
    img.loading = 'lazy';
    img.decoding = 'async';
    jaquette.append(img);
    lien.append(jaquette);
    const texte = document.createElement('div');
    texte.className = 'profil-jeu-texte';
    const h = document.createElement('h3');
    h.textContent = nom;
    const infos = document.createElement('p');
    infos.textContent = [
      j.termine ? t('profil.jeux.termine', { date: date(j.termine) }) : retire(j) ? '' : t('profil.jeux.enCours'),
      t('profil.jeux.temps', { duree: duree(j.secondes) }),
      j.max ? t('profil.jeux.etoiles', { n: j.etoiles || 0, max: j.max }) : '',
    ].filter(Boolean).join(' · ');
    texte.append(h, infos);
    if (j.termine) {
      const badge = document.createElement('p');
      badge.className = 'profil-jeu-badge';
      badge.textContent = t('profil.jeux.badge');
      texte.append(badge);
    }
    if (retire(j)) {
      const plusPropose = document.createElement('p');
      plusPropose.textContent = t('profil.jeux.retire');
      texte.append(plusPropose);
      li.append(lien, texte);
      liste.append(li);
      continue;
    }
    const rejouer = document.createElement('a');
    rejouer.className = `bouton profil-rejouer${j.termine ? ' bouton-secondaire' : ''}`;
    rejouer.href = urlLanceur(j.id, langue());
    rejouer.textContent = t(j.termine ? 'profil.jeux.rejouer' : 'profil.jeux.continuer');
    rejouer.setAttribute('aria-label', t(j.termine ? 'profil.jeux.rejouerAria' : 'profil.jeux.continuerAria', { titre: nom }));
    li.append(lien, texte, rejouer);
    liste.append(li);
  }
  marquerTermines(liste, t('profil.termine'));

  afficherTrophees(e);

  // Badges : rares (débloqués en couleur, les autres grisés avec leur condition).
  const listeBadges = $('profil-badges');
  listeBadges.textContent = '';
  const rares = R.listeBadges();
  $('resume-badges').textContent = t('profil.pli.badges', { n: rares.filter((b) => badges.has(b.id)).length, max: rares.length });
  $('profil-badges-resume').textContent = t('profil.badges.resume', { n: e.badges.length, termines });
  // Badges gagnés d'abord, puis ceux qui restent (même ordre que les réglages).
  for (const b of [...rares.filter((x) => badges.has(x.id)), ...rares.filter((x) => !badges.has(x.id))]) {
    const li = document.createElement('li');
    const obtenu = badges.has(b.id);
    li.className = `profil-badge famille-${b.famille}${obtenu ? ' obtenu' : ''}`;
    li.innerHTML = '<span class="profil-badge-picto" aria-hidden="true"></span><span class="profil-badge-nom"></span><span class="profil-badge-aide"></span>';
    li.querySelector('.profil-badge-picto').textContent = { collection: '🏆', etoiles: '⭐', serie: '🔥', niveau: '🎖️', multi: '🎮', podium: '🏅' }[b.famille];
    li.querySelector('.profil-badge-nom').textContent = t(`badge.${b.id}`);
    li.querySelector('.profil-badge-aide').textContent = obtenu ? t('profil.badges.obtenu') : t(`badge.${b.id}.aide`);
    listeBadges.append(li);
  }

  // Amis : nombre, mode invisible (le rang parmi les amis : afficherRangAmis).
  const amis = e.amis || { amis: 0, recues: 0, invisible: false };
  $('profil-amis-compte').textContent = t('profil.amis.compte', { n: amis.amis });
  $('resume-amis').textContent = t('profil.pli.amis', { n: amis.amis });
  $('profil-invisible').checked = amis.invisible;

  // Parties en ligne.
  $('profil-multi').textContent = e.multi.parties
    ? t('profil.multi.resume', { n: e.multi.parties, v: e.multi.victoires, h: e.multi.humains })
    : t('profil.multi.aucune');
  $('resume-multi').textContent = t('profil.pli.multi', { n: e.multi.victoires || 0 });

  // Prochain avatar à débloquer par le niveau : silhouette, niveau, distance.
  const prochain = R.AVATARS.find((a) => !a.badge && a.niveau > e.niveau);
  $('resume-apparence').textContent = prochain ? t('profil.pli.apparence', { n: prochain.niveau }) : '';
  $('profil-prochain').hidden = !prochain;
  if (prochain) {
    const image = $('profil-prochain-avatar');
    peindreAvatar(image, { avatar: prochain.id, cadre: null });
    image.classList.add('silhouette');
    $('profil-prochain-niveau').textContent = t('profil.prochain.niveau', { n: prochain.niveau });
    $('profil-prochain-nom').textContent = t(`avatar.${prochain.id}`);
    const depart = Math.max(1, ...R.AVATARS.filter((a) => !a.badge && a.niveau <= e.niveau).map((a) => a.niveau));
    barre($('profil-prochain-barre'), e.niveau - depart, prochain.niveau - depart);
    $('profil-prochain-barre').setAttribute('aria-label', t('profil.prochain.titre'));
    $('profil-prochain-reste').textContent = t('profil.prochain.reste', { n: prochain.niveau - e.niveau });
  }

  // Avatars et cadres : débloqués ou non (avatar pas encore débloqué : silhouette).
  const choix = (conteneur, liste, actuel, champ) => {
    conteneur.textContent = '';
    for (const x of liste) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `profil-choix-bouton${champ === 'cadre' ? ' cadre' : ''}`;
      const libre = R.estDebloque(x, e.niveau, badges);
      b.disabled = !libre;
      b.setAttribute('aria-pressed', String(x.id === actuel));
      const nom = t(`${champ}.${x.id}`);
      const condition = x.badge ? t('profil.apparence.badge', { badge: t(`badge.${x.badge}`) }) : t('profil.apparence.niveau', { n: x.niveau });
      b.setAttribute('aria-label', libre ? nom : `${nom} — ${condition}`);
      b.title = libre ? nom : `${nom} — ${condition}`;
      const image = document.createElement('span');
      if (champ === 'avatar') {
        peindreAvatar(image, { avatar: x.id, cadre: null });
        image.classList.toggle('silhouette', !libre);
      } else {
        peindreAvatar(image, { avatar: e.avatar, cadre: x.id, anime: libre });
      }
      b.append(image);
      if (!libre) {
        const verrou = document.createElement('span');
        verrou.className = 'profil-verrou';
        verrou.textContent = x.badge ? '🔒' : String(x.niveau);
        b.append(verrou);
      }
      b.addEventListener('click', async () => {
        const r = await changerApparence({ [champ]: x.id });
        if (r.erreur) $('profil-etat').textContent = t(r.erreur === 'hors' ? 'profil.horsLigne' : 'profil.erreur');
      });
      li.append(b);
      conteneur.append(li);
    }
  };
  choix($('profil-avatars'), R.AVATARS, e.avatar, 'avatar');
  choix($('profil-cadres'), R.CADRES, e.cadre, 'cadre');
}

async function afficherRang() {
  const r = await classement('general', 'semaine');
  const p = $('profil-rang');
  if (r.erreur || !r.moi?.rang) { p.hidden = true; return; }
  p.hidden = false;
  p.textContent = '';
  const a = document.createElement('a');
  a.href = urlClassement(langue());
  a.textContent = t('profil.rang', { n: r.moi.rang });
  p.append(a);
}

// Rang parmi les amis cette semaine (classement entre amis, sans présence), avec un lien.
async function afficherRangAmis() {
  const p = $('profil-amis-rang');
  if (!etat()?.amis?.amis) { p.hidden = true; return; }
  const r = await classementAmis('general', 'semaine', false);
  const moi = r.ok ? r.donnees.lignes?.find((l) => l.id === r.donnees.moi) : null;
  if (!moi) { p.hidden = true; return; }
  p.hidden = false;
  p.textContent = '';
  const a = document.createElement('a');
  a.href = `${urlClassement(langue())}?portee=amis`;
  a.textContent = t('profil.amis.rang', { n: moi.rang });
  p.append(a);
}

function brancherInvisible() {
  $('profil-invisible').addEventListener('change', async (ev) => {
    const voulu = ev.target.checked;
    $('profil-amis-message').textContent = t('profil.envoi');
    const r = await changerInvisible(voulu);
    if (!r.ok) {
      ev.target.checked = !voulu;
      $('profil-amis-message').textContent = t(r.hors ? 'profil.horsLigne' : 'profil.erreur');
      return;
    }
    $('profil-amis-message').textContent = '';
  });
}

// Ouvre un bloc dépliable et y défile en douceur : adresse en #bloc-<nom> (menu de
// la pastille : « Mes jeux », « Mes badges », « Changer mon avatar », « Sauvegarder
// mon profil » ; page Amis), aussi quand l'adresse change sur cette page même, et
// bouton « Changer mon avatar » de la carte. Sans JavaScript, le lien mène au bloc fermé.
function ouvrirBloc(id, doux = true) {
  const bloc = document.getElementById(id);
  if (!bloc || bloc.tagName !== 'DETAILS') return false;
  bloc.open = true;
  const resume = bloc.querySelector('summary');
  const sansMouvement = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  bloc.scrollIntoView({ behavior: doux && !sansMouvement ? 'smooth' : 'auto', block: 'start' });
  resume?.focus({ preventScroll: true });
  return true;
}

function brancherBlocs() {
  const depuisAdresse = (doux) => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) ouvrirBloc(id, doux);
  };
  window.addEventListener('hashchange', () => depuisAdresse(true));
  // Lien vers le bloc déjà visé par l'adresse : pas de « hashchange », on ouvre quand même.
  document.addEventListener('click', (ev) => {
    const lien = ev.target.closest?.('a[href*="#bloc-"]');
    if (!lien || lien.pathname !== location.pathname) return;
    const id = lien.hash.slice(1);
    if (lien.hash === location.hash && ouvrirBloc(id)) ev.preventDefault();
  });
  depuisAdresse(false);
}

function brancherFiltresJeux() {
  for (const b of $('profil-jeux-filtres').querySelectorAll('button')) {
    b.addEventListener('click', () => {
      filtreJeux = b.dataset.filtre;
      tousLesJeux = false;
      afficher();
    });
  }
  $('profil-jeux-plus').addEventListener('click', () => { tousLesJeux = true; afficher(); });
}

// --- Pseudo ------------------------------------------------------------------------------

function brancherPseudo() {
  const form = $('profil-pseudo');
  const champ = $('profil-pseudo-champ');
  const message = $('profil-pseudo-message');
  champ.maxLength = R.PSEUDO_MAX;
  champ.minLength = R.PSEUDO_MIN;
  const ouvrir = (oui) => {
    form.hidden = !oui;
    $('profil-pseudo-modifier').hidden = oui;
    message.textContent = '';
    if (oui) { champ.value = etat()?.pseudo || ''; champ.focus(); }
  };
  $('profil-pseudo-modifier').addEventListener('click', () => ouvrir(true));
  $('profil-pseudo-annuler').addEventListener('click', () => ouvrir(false));
  const envoyer = async (valeur) => {
    message.textContent = t('profil.envoi');
    const r = await changerPseudo(valeur);
    if (r.ok) { ouvrir(false); return; }
    message.textContent = t(r.erreur === 'hors' ? 'profil.horsLigne' : `profil.pseudo.erreur.${r.raison}`, { min: R.PSEUDO_MIN, max: R.PSEUDO_MAX });
  };
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const valeur = champ.value.trim();
    if ([...valeur].length < R.PSEUDO_MIN || [...valeur].length > R.PSEUDO_MAX) {
      message.textContent = t('profil.pseudo.erreur.longueur', { min: R.PSEUDO_MIN, max: R.PSEUDO_MAX });
      return;
    }
    envoyer(valeur);
  });
  $('profil-pseudo-defaut').addEventListener('click', () => envoyer(null));
  // Adresse en #pseudo (rappel du classement, nouveautés) : le champ du pseudo s'ouvre.
  const depuisAdresse = () => {
    if (location.hash !== '#pseudo') return;
    ouvrir(true);
    form.scrollIntoView({ block: 'center' });
  };
  window.addEventListener('hashchange', depuisAdresse);
  depuisAdresse();
}

// --- Code de sauvegarde ---------------------------------------------------------------------

function brancherCode() {
  const message = $('profil-code-message');
  $('profil-code-afficher').addEventListener('click', async () => {
    message.textContent = t('profil.envoi');
    const r = await demanderCode();
    if (r.erreur) { message.textContent = t(r.erreur === 'hors' ? 'profil.horsLigne' : r.erreur === 'limite' ? 'profil.code.limite' : 'profil.erreur'); return; }
    message.textContent = '';
    $('profil-code').hidden = false;
    $('profil-code-texte').textContent = r.code;
  });
  $('profil-code-copier').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('profil-code-texte').textContent);
      message.textContent = t('profil.code.copie');
    } catch {
      message.textContent = t('profil.code.copieImpossible');
    }
  });

  const form = $('profil-restaurer');
  const champ = $('profil-restaurer-champ');
  const retour = $('profil-restaurer-message');
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    // Contrôle à la saisie (format, mots, clé), avant tout envoi.
    const lu = lireCode(champ.value);
    if (!lu.ok) {
      retour.textContent = t(`profil.code.erreur.${lu.raison}`, { n: lu.position || 0 });
      return;
    }
    const remplace = !!etat() && (etat().xp > 0 || etat().jeux.length > 0);
    if (remplace && form.dataset.confirme !== lu.code) {
      form.dataset.confirme = lu.code;
      retour.textContent = t('profil.code.confirmer');
      return;
    }
    retour.textContent = t('profil.envoi');
    const r = await restaurer(lu.code);
    if (r.ok) {
      champ.value = '';
      delete form.dataset.confirme;
      retour.textContent = t('profil.code.restaure');
      afficherRang();
      return;
    }
    if (r.erreur === 'bloque' && r.bloqueJusqua) retour.textContent = t('profil.code.bloque', { heure: date(r.bloqueJusqua, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' }) });
    else retour.textContent = t({ code: 'profil.code.erreur.inconnu', robot: 'profil.code.erreur.robot', hors: 'profil.horsLigne' }[r.erreur] || 'profil.erreur');
  });
}

// --- Démarrage ----------------------------------------------------------------------------------

async function demarrer() {
  await chargerTextes();
  try {
    const c = await (await fetch('/catalog.json')).json();
    catalogue = new Map((c.games || []).map((j) => [j.id, j]));
    retires = new Map((c.retires || []).map((j) => [j.id, j]));
  } catch { /* hors connexion : identifiants à la place des titres */ }
  brancherPseudo();
  brancherFiltresJeux();
  brancherCode();
  brancherInvisible();
  afficher();
  brancherBlocs();
  surChangement(() => afficher());
  await rafraichir();
  afficher();
  afficherRang();
  afficherRangAmis();
}

demarrer();
