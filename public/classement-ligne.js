// ==========================================================================
// Free Micro Games — ligne d'un classement (rang, avatar, pseudo, niveau, points)
//
// Composant commun à la page du classement (classement.js) et au classement
// des étoiles de la page d'un jeu (classement-jeu.js) : mêmes classes CSS
// (bloc « classement » de style.css), médailles des 3 premiers qui ont un
// pseudo (« Joueur <nombre> » garde son rang, sans médaille : même règle que le
// podium, PODIUM_AVEC_PSEUDO_DEPUIS de profil-reglages.js), ligne du joueur mise en avant, bouton 🚩 pour signaler un pseudo (functions/api/profil.js).
// Les textes doivent être chargés avant (chargerTextes de profil-textes.js).
// ==========================================================================

import * as R from './profil-reglages.js';
import { signaler } from './profil.js';
import { peindreAvatar } from './avatars.js';
import { t } from './profil-textes.js';

export const MEDAILLES = { 1: 'or', 2: 'argent', 3: 'bronze' };

/**
 * Médailles d'une liste rangée dans l'ordre du classement : Map id → 1, 2 ou 3, seulement
 * pour les joueurs qui ont choisi un pseudo (décision du propriétaire du 12 décembre 2026 :
 * « Joueur <nombre> » reste dans le classement, sans médaille ni podium). Comme le podium
 * enregistré en fin de période (calculerPodium, functions/_profil.js) : egalites = même
 * nombre de points, même médaille ; sinon (étoiles d'un jeu) chacun sa place.
 */
export function medailles(lignes, { egalites = true } = {}) {
  const m = new Map();
  let i = 0;
  let rang = 0;
  let precedent = null;
  for (const l of lignes) {
    if (!l.pseudo) continue;
    i++;
    if (!egalites || l.points !== precedent) { rang = i; precedent = l.points; }
    if (!MEDAILLES[rang]) break;
    m.set(l.id, rang);
  }
  return m;
}

/** Pseudo affiché : celui du joueur, sinon « Joueur <nombre> ». */
export function nom(ligne) {
  return ligne.pseudo || t('profil.pseudoDefaut', { n: ligne.numero });
}

/**
 * <li> d'un joueur. ligne : { rang, id, pseudo, numero, avatar, cadre, niveau } ;
 * points : texte des points, déjà écrit ; moiId : profil de l'appareil ;
 * avantNom : élément placé avant le pseudo (couronne), facultatif ;
 * medaille : 1, 2, 3 ou null (medailles() de la liste entière).
 */
export function ligneClassement(ligne, { points, moiId = null, sansSignaler = false, avantNom = null, medaille = null } = {}) {
  const li = document.createElement('li');
  li.className = 'classement-ligne';
  if (MEDAILLES[medaille]) li.classList.add(`medaille-${MEDAILLES[medaille]}`);
  if (ligne.id === moiId) { li.classList.add('moi'); li.id = 'classement-ma-ligne'; }
  li.innerHTML = `<span class="classement-rang"></span><span class="classement-avatar" aria-hidden="true"></span>
    <span class="classement-nom"></span><span class="classement-niveau"></span><span class="classement-points"></span>`;
  li.querySelector('.classement-rang').textContent = t('classement.rang', { n: ligne.rang });
  peindreAvatar(li.querySelector('.classement-avatar'), { avatar: ligne.avatar, cadre: ligne.cadre, niveau: ligne.niveau });
  li.querySelector('.classement-nom').textContent = nom(ligne) + (ligne.id === moiId ? ` (${t('classement.toi')})` : '');
  if (avantNom) li.querySelector('.classement-nom').prepend(avantNom);
  li.querySelector('.classement-niveau').textContent = t('classement.niveau', { n: ligne.niveau });
  li.querySelector('.classement-points').textContent = points;
  if (ligne.id !== moiId && !sansSignaler) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'classement-signaler';
    b.textContent = '🚩';
    b.setAttribute('aria-label', t('classement.signalerAria', { nom: nom(ligne) }));
    b.title = t('classement.signaler');
    b.addEventListener('click', async () => {
      if (b.dataset.confirme !== '1') { b.dataset.confirme = '1'; b.textContent = t('classement.signalerConfirmer'); return; }
      b.disabled = true;
      const r = await signaler(ligne.id);
      b.textContent = r.ok ? t('classement.signale') : t(r.erreur === 'niveau' ? 'classement.signalerNiveau' : 'profil.erreur', { n: R.SIGNALER_NIVEAU_MIN });
    });
    li.append(b);
  }
  return li;
}
