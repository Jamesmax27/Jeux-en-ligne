#!/usr/bin/env node
// ==========================================================================
// tester-profil.mjs — tests du profil joueur (docs/cadrage-fidelisation.md),
// sans réseau.
//
//   node scripts/tester-profil.mjs
//
// Appelle les fonctions Cloudflare dans Node (functions/api/profil.js,
// classement.js, profil-multi.js, functions/_profil.js) avec une base SQLite
// en mémoire (scripts/d1-local.mjs) et une horloge simulée. Vérifie :
//   - code de sauvegarde : format, clé de contrôle, fautes de frappe, accents
//     et majuscules, génération aléatoire ;
//   - calcul d'expérience : courbe des niveaux, temps de jeu jamais plus long
//     que le temps écoulé (même avec beaucoup d'envois), aucun plafond par jour,
//     série de jours (tolérance d'un jour manqué, jour refusé), bonus du retour ;
//   - envois du même joueur qui se croisent (deux pages, deux appareils, manche en
//     ligne) : l'XP du profil reste égale à la somme des gains du classement, le
//     bonus du jour et une manche ne comptent qu'une fois ;
//   - jeu terminé et étoiles : durée minimale, bonus une seule fois, meilleur
//     résultat sans cumul, étoiles ≤ possibles, nombre possible imposé par le
//     catalogue, plafond du jour, badges ;
//   - code de sauvegarde côté serveur : création limitée, restauration avec
//     Turnstile, essais ratés et blocage progressif ;
//   - sauvegardes des jeux d'un appareil à l'autre : version, un seul appareil
//     qui change (gagne même plus bas), conflit (niveau, score, date), effacement,
//     envoi précédent reconnu, refus, tailles, écriture concurrente ;
//   - pseudos : filtre, unicité, signalements ;
//   - multijoueur (anti-triche) : ticket signé (falsifié, expiré, autre jeu),
//     présence réelle (durée, coups), un seul enregistrement par manche,
//     secret obligatoire, plafond du jour, badges ;
//   - classement : ordre, niveau minimal, position hors du top, périmètre ;
//   - classement des étoiles d'un jeu : ordre et égalités, top 100, position hors
//     du top, maximum du jeu, lecture par l'index, ancienne base mise à jour ;
//   - classements des jeux terminés et terminés à 100 % : jeux comptés, périodes,
//     « Au total », position hors du top, lecture par l'index ;
//   - indicateurs de fidélisation et effacements quotidiens ;
//   - provenance (autre site refusé).
// Code de sortie 1 si un test échoue.
// ==========================================================================

import { baseD1 } from './d1-local.mjs';
import * as R from '../public/profil-reglages.js';
import { lireCode, nouveauCode, normaliserCode } from '../public/profil-code.js';
import { MOTS } from '../public/profil-mots.js';
import { signerTicket, verifierTicket } from '../multijoueur/src/ticket.js';
import { resultatsManche, nouveauSuivi } from '../multijoueur/src/profil.js';

const SITE = 'https://freemicrogames.com';
const JOUR = 86400000;

let echecs = 0;
function verifier(condition, message, detail) {
  if (condition) console.log(`  ✓ ${message}`);
  else { echecs++; console.log(`  ✗ ${message}${detail !== undefined ? ` — obtenu : ${JSON.stringify(detail)}` : ''}`); }
}

// --- Horloge simulée et Turnstile simulé -------------------------------------------

let maintenant = Date.UTC(2026, 10, 2, 10, 0, 0); // lundi 2 novembre 2026, 10:00 UTC
const vraiNow = Date.now;
Date.now = () => maintenant;
const avancer = (ms) => { maintenant += ms; };
const jourLocal = () => new Date(maintenant).toISOString().slice(0, 10);

const vraiFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  if (String(url).includes('challenges.cloudflare.com')) {
    const jeton = options.body.get('response');
    return new Response(JSON.stringify({ success: jeton.startsWith('ok-'), action: jeton.split('-')[1] }));
  }
  return vraiFetch(url, options);
};

const CATALOGUE = {
  games: [
    { id: 'robot-max', title: 'Robot Max', etoiles: 72 },
    { id: 'grimpe', title: 'Grimpe', etoiles: 60 },
    { id: 'glissade', title: 'Glissade' },
    { id: 'sans-fin', title: 'Sans fin', sans_fin: true },
    { id: 'enclos-de-la-ferme', title: 'Enclos', multijoueur: true },
    { id: 'terres-cubiques', title: 'Terres Cubiques' },
    ...Array.from({ length: 14 }, (_, i) => ({ id: `jeu-${i + 1}`, title: `Jeu ${i + 1}` })),
  ],
  // Jeux retirés du site (jeux-retires.json).
  retires: [
    { id: 'ancien-jeu', title: 'Ancien jeu', etoiles: 10, vers: 'robot-max' },
    { id: 'ancien-multi', title: 'Ancien multi', multijoueur: true, vers: 'genre:strategie' },
  ],
};

const DB = baseD1();
const env = {
  DB,
  IP_SALT: 'sel',
  NOUVEAUTES_PREPAREES: 'non', // annonces préparées (functions/_nouveautes-preparees.js) : pas dans ces tests
  TURNSTILE_SECRET: 'secret-turnstile',
  MULTI_SECRET: 'secret-multi',
  ASSETS: { fetch: async () => new Response(JSON.stringify(CATALOGUE)) },
};

const { onRequestPost: apiProfil } = await import('../functions/api/profil.js');
const { onRequestPost: apiClassement } = await import('../functions/api/classement.js');
const { onRequestPost: apiMulti } = await import('../functions/api/profil-multi.js');
const { tacheQuotidienneProfil, archiverPodiums, finPeriode, periodePrecedente, badgesMerites, requetePoints, preparerSauvegardes } = await import('../functions/_profil.js');
const { empreinteSauvegarde } = await import('../public/sauvegardes-nuage.js');

let ipCourante = '203.0.113.1';
async function appeler(fonction, corps, { ip = ipCourante, entetes = {} } = {}) {
  const requete = new Request(`${SITE}/api/x`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip, Origin: SITE, ...entetes },
    body: JSON.stringify(corps),
  });
  const r = await fonction({ request: requete, env, waitUntil: () => {} });
  let donnees = null;
  try { donnees = await r.json(); } catch { /* vide */ }
  return { statut: r.status, ...donnees };
}
const profil = (corps, o) => appeler(apiProfil, corps, o);

// ==========================================================================
console.log('Code de sauvegarde');
verifier(MOTS.length === 2048 && new Set(MOTS).size === 2048 && MOTS.every((m) => /^[a-z]{3,7}$/.test(m)), 'liste de 2 048 mots uniques, sans accent');
const codes = Array.from({ length: 200 }, nouveauCode);
verifier(codes.every((c) => lireCode(c).ok), 'les codes tirés au hasard sont valides');
verifier(new Set(codes).size === codes.length, 'codes tous différents (200 tirages)');
const c = codes[0];
const [m1, m2, m3, m4, cle] = c.split('-');
verifier(lireCode(c.toUpperCase().replace(/-/g, '  ')).ok, 'majuscules et espaces acceptés');
verifier(normaliserCode('Chat—Lune / Fusée_Pomme 12') === 'chat-lune-fusee-pomme-12', 'accents et séparateurs normalisés');
verifier(lireCode(`${m1}-${m2}-${m3}`).raison === 'format', 'trois mots : format refusé');
verifier(lireCode(`${m1}x-${m2}-${m3}-${m4}-${cle}`).raison === 'mot' && lireCode(`${m1}x-${m2}-${m3}-${m4}-${cle}`).position === 1, 'mot mal écrit repéré avec sa position');
const autreMot = MOTS[(MOTS.indexOf(m2) + 1) % MOTS.length];
verifier(lireCode(`${m1}-${autreMot}-${m3}-${m4}-${cle}`).raison === 'cle', 'mot remplacé par un autre mot de la liste : clé fausse');
let inversions = 0;
let detectees = 0;
for (const code of codes) {
  const [a, b, x, y, k] = code.split('-');
  if (a === b) continue;
  inversions++;
  if (lireCode(`${b}-${a}-${x}-${y}-${k}`).raison === 'cle') detectees++;
}
verifier(detectees / inversions > 0.95, `deux mots inversés détectés (${detectees}/${inversions})`);
verifier(lireCode(`${m1}-${m2}-${m3}-${m4}-${String((Number(cle) + 1) % 97).padStart(2, '0')}`).raison === 'cle', 'chiffres faux : clé refusée');

// ==========================================================================
console.log('Courbe des niveaux');
verifier(R.seuilNiveau(1) === 0 && R.seuilNiveau(5) === 160 && R.seuilNiveau(6) === 250 && R.seuilNiveau(7) === 370, 'seuils 1, 5, 6, 7', [1, 5, 6, 7].map(R.seuilNiveau));
verifier(R.niveauPourXp(0) === 1 && R.niveauPourXp(159) === 4 && R.niveauPourXp(160) === 5 && R.niveauPourXp(1e9) === R.NIVEAU_MAX, 'niveau d\'après l\'XP');
verifier(R.seuilNiveau(5) / R.XP_PAR_MINUTE <= 20, 'les 5 premiers niveaux en une séance (20 min de jeu au plus)');

// ==========================================================================
console.log('Avatars, cadres et rangs');
{
  const { DESSINS } = await import('../public/avatars-dessins.js');
  const { CADRES_DESSINES, RANGS_DESSINES } = await import('../public/avatars.js');
  const textes = Object.fromEntries(await Promise.all(['fr', 'en', 'es', 'pt', 'de'].map(async (l) => {
    const { readFile } = await import('node:fs/promises');
    return [l, JSON.parse(await readFile(new URL(`../public/i18n/site/${l}.json`, import.meta.url), 'utf8'))];
  })));
  const sansTexte = (cles) => Object.entries(textes).flatMap(([l, d]) => cles.filter((k) => typeof d[k] !== 'string').map((k) => `${l}:${k}`));
  const ids = (liste) => liste.map((x) => x.id);
  verifier(new Set(ids(R.AVATARS)).size === R.AVATARS.length && new Set(ids(R.CADRES)).size === R.CADRES.length, 'identifiants des avatars et des cadres uniques');
  verifier(R.AVATARS[0].id === 'chat' && R.AVATARS[0].niveau === 1, 'avatar par défaut : chat, niveau 1');
  verifier(R.AVATARS.every((a) => (a.badge ? R.listeBadges().some((b) => b.id === a.badge) : a.niveau >= 1 && a.niveau <= R.NIVEAU_MAX))
    && R.CADRES.every((c) => (c.badge ? R.listeBadges().some((b) => b.id === c.badge) : c.niveau >= 1 && c.niveau <= R.NIVEAU_MAX)), 'déblocages : niveau possible ou badge existant');
  const niveaux = R.AVATARS.filter((a) => !a.badge).map((a) => a.niveau);
  verifier(niveaux.every((n, i) => i === 0 || n >= niveaux[i - 1]), 'avatars rangés par niveau croissant (badges à la fin)');
  const manquants = R.AVATARS.filter((a) => !DESSINS[a.id]).map((a) => a.id);
  verifier(!manquants.length, 'chaque avatar a son dessin', manquants);
  const interdit = /\bid=|url\(|href|<script|<text|<image|<use|<foreignObject|\son\w+=|style=|class=|Gradient|clipPath|<mask|<filter|javascript:/i;
  const fautifs = Object.entries(DESSINS).filter(([, svg]) => interdit.test(svg) || !/^<circle cx="50" cy="50" r="50" fill="#[0-9a-f]{3,6}"\/>/i.test(svg) || svg.length > 4000).map(([id]) => id);
  verifier(!fautifs.length, 'dessins sûrs : fond rond d\'abord, ni identifiant, ni adresse, ni script, ni texte, 4 000 caractères au plus', fautifs);
  verifier(Object.keys(DESSINS).every((id) => R.AVATARS.some((a) => a.id === id)), 'aucun dessin sans avatar dans les réglages');
  verifier(R.CADRES.every((c) => CADRES_DESSINES.includes(c.id)), 'chaque cadre est dessiné', R.CADRES.filter((c) => !CADRES_DESSINES.includes(c.id)).map((c) => c.id));
  verifier(R.RANGS[0].niveau === 1 && R.RANGS.every((r, i) => i === 0 || r.niveau > R.RANGS[i - 1].niveau) && R.RANGS.every((r) => RANGS_DESSINES.includes(r.id)), 'rangs croissants depuis le niveau 1, chacun avec son aura');
  verifier(R.rangPourNiveau(1).id === 'apprenti' && R.rangPourNiveau(9).id === 'apprenti' && R.rangPourNiveau(10).id === 'explorateur' && R.rangPourNiveau(52).id === 'legende' && R.rangPourNiveau(100).id === 'cosmique', 'rang d\'un niveau (1, 9, 10, 52, 100)');
  const cles = [...R.AVATARS.map((a) => `avatar.${a.id}`), ...R.CADRES.map((x) => `cadre.${x.id}`), ...R.RANGS.map((r) => `rang.${r.id}`)];
  verifier(!sansTexte(cles).length, 'noms des avatars, cadres et rangs dans les 5 langues', sansTexte(cles));
}

// ==========================================================================
console.log('Création et temps de jeu');
const refuse = await profil({ action: 'creer', jour: jourLocal() }, { entetes: { Origin: 'https://autre-site.example' } });
verifier(refuse.statut === 403, 'envoi depuis un autre site refusé', refuse.statut);
const a = await profil({ action: 'creer', jour: jourLocal() });
verifier(a.statut === 200 && typeof a.jeton === 'string' && a.etat.niveau === 1 && a.etat.pseudo === null && a.etat.numero >= R.NUMERO_MIN, 'profil créé : niveau 1, pseudo par défaut', a);
const jetonA = a.jeton;
const ligneAppareil = await DB.prepare('SELECT jeton FROM profils_appareils').first();
verifier(ligneAppareil.jeton !== jetonA && ligneAppareil.jeton.length === 64, 'la base ne garde que l\'empreinte du jeton');
verifier((await profil({ action: 'etat', jeton: 'x'.repeat(40) })).statut === 401, 'jeton inconnu : 401');

avancer(60000);
let s = await profil({ action: 'sync', jeton: jetonA, jour: jourLocal(), temps: [{ jeu: 'robot-max', secondes: 3000 }] });
verifier(s.etat.jeux[0].secondes <= 60 + R.TOLERANCE_TEMPS_S && s.etat.xp === 2 * R.XP_PAR_MINUTE, 'temps déclaré ramené au temps écoulé (1 min + tolérance)', s.etat);
avancer(5 * 60000);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourLocal(), temps: [{ jeu: 'robot-max', secondes: 180 }, { jeu: 'glissade', secondes: 120 }, { jeu: 'inconnu-xyz', secondes: 60 }] });
verifier(s.etat.jeux.length === 2 && s.etat.jeux.find((j) => j.id === 'glissade').secondes === 120, 'temps par jeu, jeu inconnu ignoré', s.etat.jeux);
verifier(s.etat.xp === 7 * R.XP_PAR_MINUTE, 'XP : 10 par minute', s.etat.xp);
avancer(3 * 3600000);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 3 * 3600 }] });
verifier(s.etat.aujourdhui.secondes === (7 + 180) * 60 && s.etat.xp === (7 + 180) * R.XP_PAR_MINUTE, 'aucun plafond par jour : 3 h 07 de jeu, 1 870 XP', s.etat.aujourdhui);
verifier(s.etat.jeux.find((j) => j.id === 'glissade').secondes === 120 + 3 * 3600, 'le même temps est noté pour le jeu');

// ==========================================================================
console.log('Jours consécutifs');
const jourPlus = (n) => new Date(Date.UTC(2026, 10, 2) + n * JOUR).toISOString().slice(0, 10);
verifier(s.etat.serie === 1 && s.etat.dernierJour === jourPlus(0), 'série de 1 jour à la création', [s.etat.serie, s.etat.dernierJour]);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourPlus(5) });
verifier(s.gains.bienvenue === null && s.etat.serie === 1, 'jour trop loin de la date du serveur : refusé', s.gains);
maintenant = Date.UTC(2026, 10, 3, 9, 0);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourPlus(1) });
verifier(s.etat.serie === 2 && s.gains.bienvenue.bonus === 2 * R.BONUS_SERIE_PAR_JOUR, 'lendemain : série de 2, bonus 20 XP', s.gains);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourPlus(1) });
verifier(s.gains.bienvenue === null, 'même jour : pas de second bonus');
maintenant = Date.UTC(2026, 10, 5, 9, 0);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourPlus(3) });
verifier(s.etat.serie === 3 && s.etat.badges.some((b) => b.id === 'serie-3') && s.gains.bienvenue.bonus === 3 * R.BONUS_SERIE_PAR_JOUR + R.BONUS_PALIER_SERIE, 'un jour manqué toléré : série de 3, badge et bonus du palier', s.gains);
maintenant = Date.UTC(2026, 10, 9, 9, 0);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourPlus(7) });
verifier(s.etat.serie === 1 && s.etat.serieRecord === 3, 'trois jours manqués : nouvelle série, record gardé', [s.etat.serie, s.etat.serieRecord]);
s = await profil({ action: 'sync', jeton: jetonA, jour: jourPlus(6) });
verifier(s.etat.dernierJour === jourPlus(7), 'jour antérieur au dernier jour : ignoré');

// ==========================================================================
console.log('Jeu terminé et étoiles');
const b = await profil({ action: 'creer', jour: jourLocal() });
const jetonB = b.jeton;
avancer(30000);
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), temps: [{ jeu: 'robot-max', secondes: 30 }], termines: [{ jeu: 'robot-max', etoiles: 50, max: 72 }] });
verifier(s.gains.termines[0].statut === 'trop-court' && !s.etat.jeux[0].termine, 'moins d\'une minute de jeu : « trop court »', s.gains.termines);
avancer(60000);
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), temps: [{ jeu: 'robot-max', secondes: 60 }], termines: [{ jeu: 'robot-max', etoiles: 80, max: 72 }] });
verifier(s.gains.termines[0].statut === 'refuse', 'plus d\'étoiles que possible : refusé');
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'robot-max', etoiles: 50, max: 60 }] });
verifier(s.gains.termines[0].statut === 'refuse', 'étoiles possibles différentes du catalogue (72) : refusé');
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'robot-max' }] });
verifier(s.gains.termines[0].statut === 'refuse', 'jeu à étoiles sans étoiles : refusé');
const xpAvant = s.etat.xp;
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'robot-max', etoiles: 50, max: 72 }] });
const fin = s.etat.jeux.find((j) => j.id === 'robot-max');
verifier(s.gains.termines[0].statut === 'ok' && fin.termine && fin.etoiles === 50 && fin.max === 72, 'jeu terminé : 50 / 72 étoiles', s.gains);
verifier(s.etat.xp - xpAvant === R.BONUS_TERMINE + 50 * R.XP_PAR_ETOILE, 'XP : bonus + 5 par étoile', s.etat.xp - xpAvant);
verifier(s.etat.badges.some((x) => x.id === 'collection-1') && s.etat.badges.some((x) => x.id === 'etoiles-50'), 'badges « premier jeu terminé » et « 50 étoiles »');
let x0 = s.etat.xp;
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'robot-max', etoiles: 40, max: 72 }] });
verifier(s.gains.termines[0].statut === 'deja' && s.etat.xp === x0 && s.etat.jeux.find((j) => j.id === 'robot-max').etoiles === 50, 'rejouer moins bien : rien de plus, meilleur résultat gardé');
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'robot-max', etoiles: 72, max: 72 }] });
verifier(s.etat.xp === x0 + 22 * R.XP_PAR_ETOILE && s.etat.jeux.find((j) => j.id === 'robot-max').etoiles === 72, 'rejouer mieux : seulement les étoiles en plus (sans cumul)', s.etat.xp - x0);
verifier(s.etat.badges.some((x) => x.id === 'etoiles-parfait'), 'badge « sans faute » (toutes les étoiles)');
x0 = s.etat.xp;
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'sans-fin' }] });
verifier(s.gains.termines[0].statut === 'refuse', 'jeu « sans_fin » : refusé');
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 60 }] });
avancer(120000);
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 61 }], termines: [{ jeu: 'glissade' }] });
verifier(s.gains.termines[0].statut === 'ok' && s.etat.jeux.find((j) => j.id === 'glissade').max === null, 'jeu sans étoiles terminé (aucune étoile comptée)', s.gains.termines);
// Plafond du jour : 10 premières fins par jour.
for (let i = 1; i <= 14; i++) {
  avancer(70000);
  await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), temps: [{ jeu: `jeu-${i}`, secondes: 70 }] });
}
s = await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: Array.from({ length: 14 }, (_, i) => ({ jeu: `jeu-${i + 1}` })) });
const plafond = s.gains.termines.filter((t) => t.statut === 'plafond').length;
verifier(plafond === 14 - (R.TERMINES_MAX_JOUR - 2) && s.etat.aujourdhui.termines === R.TERMINES_MAX_JOUR, `plafond de ${R.TERMINES_MAX_JOUR} jeux terminés par jour`, s.gains.termines.map((t) => t.statut));

// ==========================================================================
console.log('Jeu retiré du site');
{
  const { jeton, etat } = await profil({ action: 'creer', jour: jourLocal() });
  avancer(70000);
  let e = await profil({
    action: 'sync', jeton, jour: jourLocal(), temps: [{ jeu: 'ancien-jeu', secondes: 70 }], termines: [{ jeu: 'ancien-jeu', etoiles: 10, max: 10 }],
    sauvegardes: [{ jeu: 'ancien-jeu', base: 0, donnees: JSON.stringify({ v: 1, niveau: 4, score: 10, date: 1 }) }],
  });
  const j = e.etat.jeux.find((x) => x.id === 'ancien-jeu');
  verifier(e.gains.termines[0].statut === 'ok' && j.termine && j.etoiles === 10 && e.etat.xp > 0, 'partie finie avant le retrait, envoyée après : étoiles et expérience comptées', e.gains);
  verifier(e.etat.badges.some((x) => x.id === 'collection-1') && e.etat.badges.some((x) => x.id === 'etoiles-parfait'), 'badges gagnés avec un jeu retiré : acquis', e.etat.badges);
  verifier(e.sauvegardes[0].statut === 'ok' && e.sauvegardes[0].version === 1, 'sauvegarde d\'un jeu retiré : gardée (il peut être rétabli)', e.sauvegardes);
  e = await profil({ action: 'sync', jeton, jour: jourLocal(), termines: [{ jeu: 'ancien-jeu', etoiles: 11, max: 11 }] });
  verifier(e.gains.termines[0].statut === 'refuse', 'le nombre d\'étoiles d\'un jeu retiré reste contrôlé', e.gains.termines);
  verifier((await profil({ action: 'ticket', jeton, jeu: 'ancien-multi', turnstileToken: 'ok-multi' })).ticket, 'partie en ligne d\'un jeu retiré encore ouvert : ticket donné');
  const m = await appeler(apiMulti, { resultats: [{ partie: 'ancien-multi.p1#1', profil: etat.id, jeu: 'ancien-multi', victoire: true, humains: 2, duree: 600, actions: 30 }] }, { entetes: { Authorization: 'Bearer secret-multi' } });
  verifier(m.statuts?.[0] === 'ok', 'manche en ligne d\'un jeu retiré, arrivée en retard : enregistrée', m);
  verifier((await appeler(apiClassement, { perimetre: 'jeu:ancien-jeu', jeton })).statut === 200, 'classement d\'un jeu retiré (page encore ouverte) : pas d\'erreur');
  const lignes = async (perimetre) => (await DB.prepare(`SELECT points FROM (${requetePoints(perimetre, '2020-01-01').sql}) WHERE profil = ?`).bind(requetePoints(perimetre, '2020-01-01').valeurs[0], etat.id).first())?.points;
  verifier(await lignes('termines') === 1 && await lignes('parfaits') === 1 && await lignes('etoiles') === 10, 'classements étoiles, jeux terminés et 100 % : le jeu retiré compte toujours');
}

// ==========================================================================
console.log('Code de sauvegarde (serveur)');
const code1 = await profil({ action: 'code', jeton: jetonB });
verifier(code1.statut === 200 && lireCode(code1.code).ok, 'code créé à la demande', code1);
verifier((await profil({ action: 'code', jeton: jetonB })).code === code1.code, 'le même code est redonné');
verifier((await profil({ action: 'restaurer', code: code1.code, turnstileToken: 'non' })).statut === 403, 'restauration sans Turnstile valide : refusée');
verifier((await profil({ action: 'restaurer', code: code1.code, turnstileToken: 'ok-vote' })).statut === 403, 'jeton Turnstile d\'une autre action : refusé');
const r1 = await profil({ action: 'restaurer', code: code1.code.toUpperCase(), turnstileToken: 'ok-code' }, { ip: '198.51.100.7' });
verifier(r1.statut === 200 && r1.etat.id === b.etat.id && r1.jeton !== jetonB, 'restauration : nouvel appareil relié au même profil', r1.statut);
const eB = await profil({ action: 'etat', jeton: jetonB });
verifier(eB.statut === 200, 'l\'ancien appareil garde son accès');
ipCourante = '192.0.2.50';
let dernier;
for (let i = 0; i < R.CODE_ESSAIS_RATES_HEURE; i++) dernier = await profil({ action: 'restaurer', code: nouveauCode(), turnstileToken: 'ok-code' });
verifier(dernier.statut === 429 && dernier.bloqueJusqua === maintenant + R.CODE_BLOCAGES_MINUTES[0] * 60000, `${R.CODE_ESSAIS_RATES_HEURE} essais ratés : blocage d'une heure`, dernier);
verifier((await profil({ action: 'restaurer', code: code1.code, turnstileToken: 'ok-code' })).statut === 429, 'pendant le blocage, même le bon code est refusé');
avancer(61 * 60000);
for (let i = 0; i < R.CODE_ESSAIS_RATES_HEURE; i++) dernier = await profil({ action: 'restaurer', code: 'mauvais-code', turnstileToken: 'ok-code' });
verifier(dernier.bloqueJusqua === maintenant + R.CODE_BLOCAGES_MINUTES[1] * 60000, 'récidive : blocage plus long (4 h)', dernier);
ipCourante = '203.0.113.9';
let limite = null;
for (let i = 0; i <= R.CODES_CREES_JOUR; i++) {
  const p = await profil({ action: 'creer', jour: jourLocal() });
  limite = await profil({ action: 'code', jeton: p.jeton });
}
verifier(limite.statut === 429, `création de codes limitée à ${R.CODES_CREES_JOUR} par adresse et par jour`, limite.statut);

// ==========================================================================
console.log('Sauvegardes des jeux (d\'un appareil à l\'autre)');
{
  // Deux appareils du même profil : jetonB (le premier) et r1.jeton (relié par le code).
  const pc = jetonB, tel = r1.jeton;
  const sv = (niveau, score, date = maintenant, extra = {}) => JSON.stringify({ v: 1, niveau, score, options: {}, date, ...extra });
  const sauve = (jeton, article) => profil({ action: 'sauvegarde', jeton, ...article });
  const lue = async (jeu) => DB.prepare('SELECT version, donnees FROM profils_sauvegardes WHERE profil = ? AND jeu = ?').bind(r1.etat.id, jeu).first();

  verifier((await profil({ action: 'etat', jeton: pc })).etat.appareils === 2, 'état : nombre d\'appareils du profil (2)');
  verifier(b.etat.appareils === 1, 'profil sur un seul appareil : 1');

  // Envoi avec « sync » : premier envoi, accepté.
  let s = await profil({ action: 'sync', jeton: pc, jour: jourLocal(), sauvegardes: [{ jeu: 'grimpe', base: 0, donnees: sv(5, 100) }] });
  verifier(s.statut === 200 && s.sauvegardes?.[0]?.statut === 'ok' && s.sauvegardes[0].version === 1, 'sync : première sauvegarde acceptée (version 1)', s.sauvegardes);
  verifier(!('sauvegardes' in (await profil({ action: 'sync', jeton: pc, jour: jourLocal() }))), 'sync sans sauvegardes : pas de réponse « sauvegardes »');

  // L'autre appareil la relit au lancement.
  let l = await sauve(tel, { jeu: 'grimpe', base: 0, lire: true });
  verifier(l.sauvegarde.statut === 'perdu' && l.sauvegarde.version === 1 && JSON.parse(l.sauvegarde.donnees).niveau === 5, 'lancement sur l\'autre appareil : sauvegarde du serveur donnée', l.sauvegarde);
  l = await sauve(tel, { jeu: 'grimpe', base: 1, lire: true });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 1 && !('donnees' in l.sauvegarde), 'version déjà connue : rien à recopier', l.sauvegarde);

  // « Nouvelle partie » sur un seul appareil : la sauvegarde plus basse gagne (pas de conflit).
  avancer(60000);
  l = await sauve(tel, { jeu: 'grimpe', base: 1, donnees: sv(2, 10) });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 2 && (await lue('grimpe')).version === 2, 'un seul appareil a changé : sa sauvegarde plus basse est gardée', l.sauvegarde);

  // Conflit : les deux ont joué. La plus avancée gagne.
  avancer(60000);
  s = await profil({ action: 'sync', jeton: pc, jour: jourLocal(), sauvegardes: [{ jeu: 'grimpe', base: 1, donnees: sv(7, 50) }] });
  verifier(s.sauvegardes[0].statut === 'ok' && s.sauvegardes[0].version === 3, 'conflit : le niveau le plus haut gagne (appareil)', s.sauvegardes);
  l = await sauve(tel, { jeu: 'grimpe', base: 2, donnees: sv(4, 999) });
  verifier(l.sauvegarde.statut === 'perdu' && l.sauvegarde.version === 3 && JSON.parse(l.sauvegarde.donnees).niveau === 7, 'conflit perdu : la sauvegarde du serveur (niveau 7) est renvoyée', l.sauvegarde);
  // Niveau égal : le score, puis la date.
  const t0 = maintenant;
  await sauve(pc, { jeu: 'glissade', base: 0, donnees: sv(3, 10, t0) });
  l = await sauve(tel, { jeu: 'glissade', base: 0, donnees: sv(3, 20, t0 - 5000) });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 2, 'conflit à niveau égal : le meilleur score gagne', l.sauvegarde);
  l = await sauve(pc, { jeu: 'glissade', base: 1, donnees: sv(3, 20, t0 + 5000) });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 3, 'niveau et score égaux : la plus récente gagne', l.sauvegarde);
  l = await sauve(tel, { jeu: 'glissade', base: 2, donnees: sv(3, 20, t0 - 9000) });
  verifier(l.sauvegarde.statut === 'perdu' && l.sauvegarde.version === 3, '… et la plus ancienne perd', l.sauvegarde);

  // Effacement : suit sur l'autre appareil ; battu par une sauvegarde lors d'un conflit.
  l = await sauve(pc, { jeu: 'grimpe', base: 3, donnees: null });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 4 && (await lue('grimpe')).donnees === null, 'effacement accepté (un seul appareil)', l.sauvegarde);
  l = await sauve(tel, { jeu: 'grimpe', base: 3, lire: true });
  verifier(l.sauvegarde.statut === 'perdu' && l.sauvegarde.donnees === null, 'effacement transmis à l\'autre appareil', l.sauvegarde);
  await sauve(pc, { jeu: 'robot-max', base: 0, donnees: sv(2, 5) });
  l = await sauve(tel, { jeu: 'robot-max', base: 0, donnees: null });
  verifier(l.sauvegarde.statut === 'perdu' && JSON.parse(l.sauvegarde.donnees).niveau === 2, 'conflit : une sauvegarde qui existe bat un effacement', l.sauvegarde);
  l = await sauve(pc, { jeu: 'jeu-2', base: 0, donnees: null });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 0 && !(await lue('jeu-2')), 'effacement d\'une sauvegarde inconnue du serveur : rien d\'écrit');

  // Envoi précédent sans réponse lue (sendBeacon) : reconnu, pas de faux conflit.
  const parti = sv(9, 900);
  await sauve(pc, { jeu: 'jeu-1', base: 0, donnees: parti });
  l = await sauve(pc, { jeu: 'jeu-1', base: 0, donnees: sv(1, 0), envoye: empreinteSauvegarde(parti) });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === 2, 'envoi précédent reconnu par son empreinte : la nouvelle partie plus basse passe', l.sauvegarde);
  l = await sauve(pc, { jeu: 'jeu-1', base: 0, donnees: sv(0, 0), envoye: empreinteSauvegarde('autre chose') });
  verifier(l.sauvegarde.statut === 'perdu', 'empreinte qui ne correspond pas : conflit ordinaire', l.sauvegarde);
  const avant = await lue('jeu-1');
  l = await sauve(tel, { jeu: 'jeu-1', base: 0, donnees: avant.donnees });
  verifier(l.sauvegarde.statut === 'ok' && l.sauvegarde.version === avant.version && (await lue('jeu-1')).version === avant.version, 'même contenu que le serveur : version notée, rien de réécrit', l.sauvegarde);

  // Refus : jeux gardés sur l'appareil, jeu inconnu, sauvegarde illisible ou trop grosse.
  for (const [article, quoi] of [
    [{ jeu: 'terres-cubiques', base: 0, donnees: sv(1, 0) }, 'Terres Cubiques (sauvegarde gardée sur l\'appareil)'],
    [{ jeu: 'pas-au-catalogue', base: 0, donnees: sv(1, 0) }, 'jeu absent du catalogue'],
    [{ jeu: 'jeu-3', base: 0, donnees: 'pas du JSON' }, 'texte illisible'],
    [{ jeu: 'jeu-3', base: 0, donnees: JSON.stringify({ v: 2, niveau: 3 }) }, 'autre format que save.js'],
    [{ jeu: 'jeu-3', base: 0, donnees: sv(1, 0, maintenant, { gros: 'x'.repeat(R.SAUVEGARDE_SERVEUR_MAX) }) }, `plus de ${R.SAUVEGARDE_SERVEUR_MAX} caractères`],
  ]) {
    l = await sauve(pc, article);
    verifier(l.sauvegarde?.statut === 'refuse', `refusé : ${quoi}`, l.sauvegarde);
  }
  verifier((await sauve(pc, { jeu: 'jeu-3', base: 0 })).statut === 400, 'action « sauvegarde » sans données ni lecture : refusée');
  verifier((await DB.prepare("SELECT COUNT(*) AS n FROM profils_sauvegardes WHERE jeu IN ('terres-cubiques', 'pas-au-catalogue', 'jeu-3')").first()).n === 0, 'rien d\'écrit pour les refus');

  // Taille des envois : 256 Ko pour « sync » et « sauvegarde », 16 Ko pour le reste.
  const grosses = Array.from({ length: 3 }, (_, i) => ({ jeu: `jeu-${4 + i}`, base: 0, donnees: sv(1, i, maintenant, { carte: 'y'.repeat(60000) }) }));
  s = await profil({ action: 'sync', jeton: pc, jour: jourLocal(), sauvegardes: grosses });
  verifier(s.statut === 200 && s.sauvegardes.every((x) => x.statut === 'ok'), 'sync de 180 000 caractères acceptée', s.statut);
  verifier((await profil({ action: 'etat', jeton: pc, bourrage: 'z'.repeat(20000) })).statut === 400, 'autre action de plus de 16 Ko : refusée');
  const trop = Array.from({ length: R.SAUVEGARDES_PAR_ENVOI + 3 }, (_, i) => ({ jeu: `jeu-${(i % 14) + 1}`, base: 99, lire: true }));
  s = await profil({ action: 'sync', jeton: pc, jour: jourLocal(), sauvegardes: trop });
  verifier(s.sauvegardes.length <= R.SAUVEGARDES_PAR_ENVOI, `au plus ${R.SAUVEGARDES_PAR_ENVOI} sauvegardes traitées par envoi`, s.sauvegardes.length);

  // Écriture concurrente (deux appareils au même instant) : « reessayer », rien d'écrasé.
  const connu = (id) => CATALOGUE.games.some((g) => g.id === id);
  const prepa = await preparerSauvegardes(env, r1.etat.id, [{ jeu: 'glissade', base: 3, donnees: sv(1, 1) }], connu, maintenant);
  await sauve(tel, { jeu: 'glissade', base: 3, donnees: sv(8, 8) });
  const res = prepa.finir(await DB.batch(prepa.ecritures));
  verifier(res[0].statut === 'reessayer' && JSON.parse((await lue('glissade')).donnees).niveau === 8, 'écriture concurrente : « reessayer », la sauvegarde de l\'autre appareil reste', res);
}

// ==========================================================================
console.log('Pseudos');
ipCourante = '203.0.113.20';
let p = await profil({ action: 'pseudo', jeton: jetonA, pseudo: 'Lapin Bleu' });
verifier(p.statut === 200 && p.etat.pseudo === 'Lapin Bleu', 'pseudo accepté');
p = await profil({ action: 'pseudo', jeton: jetonB, pseudo: 'lapin-bleu' });
verifier(p.statut === 409 && p.raison === 'pris', 'pseudo déjà pris (sans tenir compte des majuscules et tirets)', p);
for (const [mauvais, raison] of [['M3rd3', 'grossier'], ['Admin', 'reserve'], ['Joueur4821', 'reserve'], ['ab', 'longueur'], ['tel0612345678', 'chiffres'], ['<b>x</b>', 'caracteres']]) {
  p = await profil({ action: 'pseudo', jeton: jetonB, pseudo: mauvais });
  verifier(p.statut === 400 && p.raison === raison, `« ${mauvais} » refusé (${raison})`, p);
}
// Signalements : 3 joueurs différents de niveau suffisant → pseudo par défaut.
const auteurs = [];
for (let i = 0; i < R.SIGNALEMENTS_MAX; i++) {
  const q = await profil({ action: 'creer', jour: jourLocal() });
  await DB.prepare('UPDATE profils SET xp = 1000, niveau = 7 WHERE id = ?').bind(q.etat.id).run();
  auteurs.push(q.jeton);
}
const novice = await profil({ action: 'creer', jour: jourLocal() });
verifier((await profil({ action: 'signaler', jeton: novice.jeton, cible: a.etat.id })).statut === 403, 'signalement refusé sous le niveau minimal');
for (const j of auteurs) await profil({ action: 'signaler', jeton: j, cible: a.etat.id });
await profil({ action: 'signaler', jeton: auteurs[0], cible: a.etat.id });
verifier((await profil({ action: 'etat', jeton: jetonA })).etat.pseudo === null, `${R.SIGNALEMENTS_MAX} signalements : le pseudo redevient « Joueur <nombre> »`);
p = await profil({ action: 'apparence', jeton: novice.jeton, avatar: 'dragon' });
verifier(p.statut === 400, 'avatar pas encore débloqué : refusé');
p = await profil({ action: 'apparence', jeton: auteurs[0], avatar: 'koala', cadre: 'bronze' });
verifier(p.statut === 200 && p.etat.avatar === 'koala' && p.etat.cadre === 'bronze', 'avatar et cadre débloqués : acceptés');

// ==========================================================================
console.log('Multijoueur : ticket et anti-triche');
const t1 = await profil({ action: 'ticket', jeton: jetonA, jeu: 'enclos-de-la-ferme', turnstileToken: 'ok-multi' });
verifier(t1.statut === 200 && typeof t1.ticket === 'string', 'ticket délivré après Turnstile', t1.statut);
verifier((await profil({ action: 'ticket', jeton: jetonA, jeu: 'robot-max', turnstileToken: 'ok-multi' })).statut === 400, 'pas de ticket pour un jeu qui n\'est pas multijoueur');
verifier((await profil({ action: 'ticket', jeton: jetonA, jeu: 'enclos-de-la-ferme', turnstileToken: 'non' })).statut === 403, 'pas de ticket sans Turnstile');
const lu = await verifierTicket('secret-multi', t1.ticket, 'enclos-de-la-ferme', maintenant);
verifier(lu?.profil === a.etat.id, 'ticket relu par le Worker : bon profil');
verifier(await verifierTicket('secret-multi', t1.ticket, 'autre-jeu', maintenant) === null, 'ticket d\'un autre jeu : refusé');
verifier(await verifierTicket('secret-multi', t1.ticket, 'enclos-de-la-ferme', maintenant + R.MULTI_TICKET_MINUTES * 60000 + 1) === null, 'ticket expiré : refusé');
verifier(await verifierTicket('autre-secret', t1.ticket, 'enclos-de-la-ferme', maintenant) === null, 'ticket signé avec un autre secret : refusé');
const [donnees, signature] = t1.ticket.split('.');
const falsifie = `${Buffer.from(JSON.stringify({ p: 1, j: 'enclos-de-la-ferme', e: maintenant + 1e9 })).toString('base64url')}.${signature}`;
verifier(await verifierTicket('secret-multi', falsifie, 'enclos-de-la-ferme', maintenant) === null && donnees, 'ticket modifié : refusé');
const forge = await signerTicket('secret-multi', { profil: 5, jeu: 'x', expiration: maintenant + 1000 });
verifier((await verifierTicket('secret-multi', forge, 'x', maintenant))?.profil === 5, 'signature et lecture symétriques');

const regles = { fin: (e) => (e.fini ? { classement: [1, 0, 2, 3], scores: [1, 2, 0, 0] } : null) };
const suivi = nouveauSuivi(1, maintenant - 120000);
suivi.actions = { cleA: 5, cleB: 1, cleC: 6 };
const sieges = ['cleA', 'cleC', null, 'cleB'];
const profils = (k) => ({ cleA: 11, cleB: 12, cleC: null }[k] ?? null);
let res = resultatsManche({ regles, etat: { fini: true }, sieges, profils, suivi, nom: 'enclos.uuid', jeu: 'enclos-de-la-ferme', maintenant });
verifier(res.length === 1 && res[0].profil === 11 && res[0].victoire === false && res[0].humains === 3 && res[0].partie === 'enclos.uuid#1', 'résultats : seuls les joueurs avec profil et assez de coups', res);
res = resultatsManche({ regles, etat: { fini: true }, sieges, profils, suivi: { ...suivi, debut: maintenant - 10000 }, nom: 'n', jeu: 'j', maintenant });
verifier(res.length === 0, 'manche trop courte : aucun résultat');
res = resultatsManche({ regles, etat: { fini: false }, sieges, profils, suivi, nom: 'n', jeu: 'j', maintenant });
verifier(res.length === 0, 'manche arrêtée sans résultat des règles : rien');
verifier(resultatsManche({ regles, etat: { fini: true }, sieges, profils, suivi: { ...suivi, rapportee: true }, nom: 'n', jeu: 'j', maintenant }).length === 0, 'une manche n\'est rapportée qu\'une fois');

const multi = (corps, secret = 'secret-multi') => appeler(apiMulti, corps, { entetes: { Authorization: `Bearer ${secret}` } });
const idA = a.etat.id;
const resultat = (n, extra = {}) => ({ partie: `p#${n}`, profil: idA, jeu: 'enclos-de-la-ferme', victoire: true, humains: 1, duree: 300, actions: 10, ...extra });
verifier((await multi({ resultats: [resultat(1)] }, 'mauvais')).statut === 401, 'résultats sans le bon secret : refusés');
const xpA = (await profil({ action: 'etat', jeton: jetonA })).etat.xp;
let m = await multi({ resultats: [resultat(1), resultat(1)] });
verifier(m.statuts[0] === 'ok' && m.statuts[1] === 'deja', 'un seul enregistrement par manche et par joueur', m.statuts);
let eA = (await profil({ action: 'etat', jeton: jetonA })).etat;
verifier(eA.xp === xpA + R.MULTI_XP_VICTOIRE_ROBOTS && eA.badges.some((x) => x.id === 'multi-robot') && eA.multi.robots === 1, 'victoire contre des robots : 20 XP et badge', eA.multi);
m = await multi({ resultats: [resultat(2, { duree: 5 }), resultat(3, { actions: 1 }), resultat(4, { jeu: 'robot-max' })] });
verifier(m.statuts.join() === 'court,court,inconnu', 'présence insuffisante ou jeu non multijoueur : ignorés', m.statuts);
m = await multi({ resultats: [resultat(5, { humains: 3 }), resultat(6, { humains: 2 })] });
eA = (await profil({ action: 'etat', jeton: jetonA })).etat;
verifier(eA.multi.humains === 2 && eA.multi.serie === 3 && eA.badges.some((x) => x.id === 'multi-serie') && eA.badges.some((x) => x.id === 'multi-victoires-3'), 'victoires contre de vrais joueurs, série de 3 : badges', eA.multi);
for (let i = 10; i < 30; i++) await multi({ resultats: [resultat(i, { humains: 2 })] });
const jourM = new Date(maintenant).toISOString().slice(0, 10);
const g = await DB.prepare('SELECT multi_xp FROM profils_gains WHERE profil = ? AND jour = ?').bind(idA, jourM).first();
verifier(g.multi_xp === R.MULTI_XP_MAX_JOUR, `plafond de ${R.MULTI_XP_MAX_JOUR} XP multijoueur par jour`, g);
m = await multi({ resultats: [resultat(40, { victoire: false })] });
eA = (await profil({ action: 'etat', jeton: jetonA })).etat;
verifier(eA.multi.serie === 0, 'défaite : la série de victoires repart de zéro');

// ==========================================================================
console.log('Classement');
const cl = await appeler(apiClassement, { perimetre: 'general', periode: 'semaine', jeton: jetonA });
verifier(cl.statut === 200 && cl.debut === '2026-11-09' && cl.top.length > 0, 'semaine : depuis le lundi', cl.debut);
verifier(cl.top.every((l, i) => i === 0 || cl.top[i - 1].points >= l.points), 'top rangé par points décroissants');
verifier(cl.top.every((l) => l.niveau >= R.CLASSEMENT_NIVEAU_MIN), `seuls les profils de niveau ${R.CLASSEMENT_NIVEAU_MIN} ou plus`);
verifier(cl.moi?.id === idA && cl.moi.rang === cl.top.find((l) => l.id === idA)?.rang, 'position du joueur = sa ligne du top', cl.moi);
const mois = await appeler(apiClassement, { perimetre: 'general', periode: 'mois', jeton: jetonB });
verifier(mois.debut === '2026-11-01' && mois.top.some((l) => l.id === b.etat.id), 'mois : depuis le 1er, gains de la semaine précédente compris');
const cm = await appeler(apiClassement, { perimetre: 'multi:enclos-de-la-ferme', periode: 'semaine', jeton: jetonA });
verifier(cm.top.length === 1 && cm.top[0].id === idA && cm.top[0].points === R.MULTI_XP_MAX_JOUR, 'classement d\'un jeu multijoueur', cm.top);
verifier((await appeler(apiClassement, { perimetre: 'multi:robot-max', periode: 'semaine' })).statut === 400, 'périmètre d\'un jeu non multijoueur : refusé');
const ce = await appeler(apiClassement, { perimetre: 'etoiles', periode: 'mois', jeton: jetonB });
verifier(ce.top[0]?.id === b.etat.id && ce.top[0].points === 72, 'classement des étoiles (brutes)', ce.top[0]);

// ==========================================================================
console.log('Classement des étoiles d\'un jeu');
const cj = (jeu, jeton) => appeler(apiClassement, { perimetre: `jeu:${jeu}`, jeton });
const ligneB = await DB.prepare("SELECT etoiles, etoiles_le, termine FROM profils_jeux WHERE profil = ? AND jeu = 'robot-max'").bind(b.etat.id).first();
verifier(ligneB.etoiles === 72 && Number.isInteger(ligneB.etoiles_le) && ligneB.etoiles_le >= ligneB.termine, 'date du meilleur nombre d\'étoiles enregistrée', ligneB);
await profil({ action: 'sync', jeton: jetonB, jour: jourLocal(), termines: [{ jeu: 'robot-max', etoiles: 10, max: 72 }] });
verifier((await DB.prepare("SELECT etoiles_le FROM profils_jeux WHERE profil = ? AND jeu = 'robot-max'").bind(b.etat.id).first()).etoiles_le === ligneB.etoiles_le, 'résultat moins bon : la date ne bouge pas');
let rj = await cj('robot-max', jetonB);
verifier(rj.statut === 200 && rj.max === 72 && rj.top[0]?.id === b.etat.id && rj.top[0].points === 72 && rj.top[0].rang === 1, 'jeu à étoiles : top avec le maximum du jeu', rj.top?.[0]);
verifier(rj.moi?.id === b.etat.id && rj.moi.rang === 1 && rj.moi.points === 72, 'joueur dans le top : sa position est celle de sa ligne', rj.moi);
verifier((await cj('robot-max')).moi === null, 'sans jeton : pas de position');
verifier((await cj('glissade')).statut === 400 && (await cj('sans-fin')).statut === 400 && (await cj('inconnu')).statut === 400 && (await cj('Robot Max')).statut === 400,
  'jeu sans étoiles, sans fin ou inconnu : refusé');

// 130 joueurs dans « grimpe » (60 étoiles possibles), écrits directement dans la base.
const T0 = Date.UTC(2026, 9, 1);
const joueursJeu = [];
const ajouterJoueur = async (id, etoiles, le, niveau = 5) => {
  await DB.prepare('INSERT INTO profils (id, numero, xp, niveau, cree_le, vu_le, sync_le) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, id, R.seuilNiveau(niveau), niveau, T0, maintenant, T0).run();
  await DB.prepare("INSERT INTO profils_jeux (profil, jeu, secondes, premiere, derniere, termine, etoiles, etoiles_max, etoiles_le) VALUES (?, 'grimpe', 300, ?, ?, ?, ?, 60, ?)")
    .bind(id, T0, T0, T0, etoiles, le).run();
  if (niveau >= R.CLASSEMENT_NIVEAU_MIN && etoiles > 0) joueursJeu.push({ id, etoiles, le });
};
await ajouterJoueur(5001, 60, T0 + 5000);          // 60 étoiles, arrivé après 5002 et 5003
await ajouterJoueur(5002, 60, T0 + 1000);          // même date que 5003 : le plus petit numéro devant
await ajouterJoueur(5003, 60, T0 + 1000);
await ajouterJoueur(5004, 60, null);               // étoiles d'avant le classement (sans date) : devant
await ajouterJoueur(5005, 75, T0 + 9000);          // plus que le maximum (jeu raccourci depuis) : affiché 60
await ajouterJoueur(5006, 60, T0, 1);              // niveau 1 : absent
await ajouterJoueur(5007, 0, T0);                  // aucune étoile : absent
for (let i = 0; i < 125; i++) await ajouterJoueur(5100 + i, 59 - (i % 50), T0 + ((i * 7919) % 1000) * 1000);
const attenduJeu = [...joueursJeu].sort((x, y) => y.etoiles - x.etoiles || (x.le || 0) - (y.le || 0) || x.id - y.id);
rj = await cj('grimpe');
verifier(rj.top.length === R.CLASSEMENT_TAILLE && rj.max === 60, 'top limité à 100 joueurs', rj.top.length);
verifier(rj.top.map((l) => l.id).join() === attenduJeu.slice(0, 100).map((x) => x.id).join(), 'ordre : étoiles, puis premier arrivé, puis numéro de profil', rj.top.slice(0, 6).map((l) => l.id));
verifier(rj.top.slice(0, 5).map((l) => l.id).join() === '5005,5004,5002,5003,5001', 'égalités départagées (sans date, date, numéro)', rj.top.slice(0, 5).map((l) => l.id));
verifier(rj.top.every((l, i) => l.rang === i + 1), 'une place par joueur, de 1 à 100');
verifier(rj.top.every((l) => l.points >= 1 && l.points <= 60) && rj.top[0].points === 60, 'jamais plus d\'étoiles que le maximum du jeu', rj.top[0]);
verifier(!rj.top.some((l) => l.id === 5006 || l.id === 5007), 'niveau 1 et joueur sans étoile : absents');
verifier(JSON.stringify((await cj('grimpe')).top) === JSON.stringify(rj.top), 'même classement à chaque calcul');
// Position hors du top : joueur A, à égalité avec d'autres, arrivé entre eux.
const ajouterLigne = (id, etoiles, le) => DB.prepare("INSERT INTO profils_jeux (profil, jeu, secondes, premiere, derniere, termine, etoiles, etoiles_max, etoiles_le) VALUES (?, 'grimpe', 300, ?, ?, ?, ?, 60, ?)")
  .bind(id, T0, T0, T0, etoiles, le).run();
await ajouterLigne(idA, 12, T0 + 500000);
const rangAttendu = (id, etoiles, le) => attenduJeu.filter((x) => x.etoiles > etoiles || (x.etoiles === etoiles && ((x.le || 0) < le || ((x.le || 0) === le && x.id < id)))).length + 1;
rj = await cj('grimpe', jetonA);
verifier(rj.moi?.id === idA && rj.moi.rang === rangAttendu(idA, 12, T0 + 500000) && rj.moi.rang > 100 && rj.moi.points === 12 && !rj.top.some((l) => l.id === idA),
  'joueur hors du top 100 : sa position et ses étoiles', rj.moi);
await ajouterLigne(b.etat.id, 60, T0 + 2000);
rj = await cj('grimpe', jetonB);
verifier(rj.moi?.rang === 5 && rj.top[4].id === b.etat.id, 'joueur à égalité dans le top : placé d\'après sa date', rj.moi);
await ajouterLigne(novice.etat.id, 60, T0);
rj = await cj('grimpe', novice.jeton);
verifier(rj.moi?.rang === null && rj.moi.points === 60, `étoiles sans le niveau ${R.CLASSEMENT_NIVEAU_MIN} : pas de place`, rj.moi);
const sansEtoiles = await profil({ action: 'creer', jour: jourLocal() }, { ip: '203.0.113.77' });
rj = await cj('grimpe', sansEtoiles.jeton);
verifier(rj.statut === 200 && rj.moi?.rang === null && rj.moi.points === 0, 'joueur sans étoiles dans ce jeu : pas de place', rj.moi);
// Lecture économe : le top et les deux comptages suivent l'index, sans tri.
const planSql = (sql) => DB.sqlite.prepare(`EXPLAIN QUERY PLAN ${sql}`).all().map((l) => l.detail).join(' | ');
const planTop = planSql("SELECT p.id, j.etoiles FROM profils_jeux j JOIN profils p ON p.id = j.profil WHERE j.jeu = 'grimpe' AND j.etoiles > 0 AND p.niveau >= 2 ORDER BY j.etoiles DESC, j.etoiles_le, j.profil LIMIT 100");
verifier(/profils_jeux_etoiles/.test(planTop) && !/TEMP B-TREE/.test(planTop), 'top lu dans l\'ordre de l\'index, sans tri', planTop);
const planRang = planSql("SELECT COUNT(*) FROM profils_jeux j JOIN profils p ON p.id = j.profil WHERE j.jeu = 'grimpe' AND j.etoiles > 0 AND p.niveau >= 2 AND j.etoiles > 12");
verifier(/profils_jeux_etoiles \(jeu=\? AND etoiles>\?/.test(planRang), 'position : seuls les joueurs devant sont lus', planRang);
// Les autres classements ne changent pas.
verifier((await appeler(apiClassement, { perimetre: 'jeu:grimpe', periode: 'mois' })).top.length === 100 && (await appeler(apiClassement, { perimetre: 'etoiles', periode: 'mois' })).top[0]?.points === 72,
  'classement « Étoiles gagnées » de la période inchangé');
await DB.prepare("DELETE FROM profils_jeux WHERE jeu = 'grimpe'").run();
await DB.prepare('DELETE FROM profils WHERE id >= 5001 AND id < 5300').run();
await DB.prepare('DELETE FROM profils_appareils WHERE profil = ?').bind(sansEtoiles.etat.id).run();
await DB.prepare('DELETE FROM profils WHERE id = ?').bind(sansEtoiles.etat.id).run();
// Base d'avant le classement par jeu : colonne ajoutée, date reprise de la fin du jeu, index créé.
{
  const ancienne = baseD1();
  ancienne.sqlite.exec(`CREATE TABLE profils_jeux (profil INTEGER NOT NULL, jeu TEXT NOT NULL, secondes INTEGER NOT NULL DEFAULT 0,
    premiere INTEGER NOT NULL, derniere INTEGER NOT NULL, termine INTEGER, etoiles INTEGER, etoiles_max INTEGER, PRIMARY KEY (profil, jeu)) WITHOUT ROWID;
    INSERT INTO profils_jeux VALUES (1, 'grimpe', 100, 5, 9, 7, 40, 60), (2, 'grimpe', 100, 5, 9, NULL, NULL, NULL), (3, 'glissade', 100, 5, 9, 8, NULL, NULL);`);
  const neuf = await import('../functions/_profil.js?migration');
  await neuf.preparerTablesProfil({ DB: ancienne, NOUVEAUTES_PREPAREES: 'non' });
  const lignes = ancienne.sqlite.prepare('SELECT profil, etoiles_le FROM profils_jeux ORDER BY profil').all();
  const index = ancienne.sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'profils_jeux_etoiles'").get();
  verifier(lignes.map((l) => l.etoiles_le).join() === '7,,' && !!index, 'ancienne base : colonne et index ajoutés, date = fin du jeu', lignes);
  verifier(!!ancienne.sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'profils_jeux_termines'").get(), 'ancienne base : index des jeux terminés ajouté');
  const encore = await import('../functions/_profil.js?migration2');
  let erreurMigration = null;
  try { await encore.preparerTablesProfil({ DB: ancienne, NOUVEAUTES_PREPAREES: 'non' }); } catch (e) { erreurMigration = String(e); }
  verifier(erreurMigration === null, 'préparation relancée sur une base à jour : rien à faire', erreurMigration);
}

// ==========================================================================
console.log('Classements des jeux terminés et terminés à 100 %');
{
  const lire = (perimetre, periode, jeton) => appeler(apiClassement, { perimetre, periode, jeton });
  const repere = await lire('termines', 'semaine');
  const reperesMois = await lire('termines', 'mois');
  const SEMAINE = Date.parse(`${repere.debut}T00:00:00Z`) + 1000;       // pendant la semaine en cours
  const MOIS = Date.parse(`${repere.debut}T00:00:00Z`) - 1000;          // ce mois-ci, avant cette semaine
  const VIEUX = Date.parse(`${reperesMois.debut}T00:00:00Z`) - JOUR;     // avant ce mois-ci
  verifier(repere.statut === 200 && repere.periode === 'semaine' && MOIS > Date.parse(`${reperesMois.debut}T00:00:00Z`), 'semaine en cours, comme les autres classements', repere.debut);
  const joueur = (id, niveau = 5) => DB.prepare('INSERT INTO profils (id, numero, xp, niveau, cree_le, vu_le, sync_le) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(id, id, R.seuilNiveau(niveau), niveau, T0, maintenant, T0).run();
  const jeu = (id, nom, termine, etoiles, max, le) => DB.prepare('INSERT INTO profils_jeux (profil, jeu, secondes, premiere, derniere, termine, etoiles, etoiles_max, etoiles_le) VALUES (?, ?, 300, ?, ?, ?, ?, ?, ?)')
    .bind(id, `fin-${nom}`, T0, T0, termine, etoiles, max, le).run();
  for (const id of [6001, 6002, 6004, 6005]) await joueur(id);
  await joueur(6003, 1);
  await jeu(6001, 'a', VIEUX, 60, 60, VIEUX);        // 100 % il y a longtemps
  await jeu(6001, 'b', SEMAINE, 72, 72, SEMAINE);    // 100 % cette semaine
  await jeu(6001, 'sans-etoiles', SEMAINE, null, null, null); // jeu sans étoiles : jamais compté
  await jeu(6002, 'a', VIEUX, 60, 60, SEMAINE);      // terminé il y a longtemps, 100 % cette semaine
  await jeu(6002, 'b', MOIS, 10, 60, MOIS);          // terminé ce mois-ci, pas à 100 %
  await jeu(6003, 'a', SEMAINE, 60, 60, SEMAINE);    // niveau 1 : absent
  await jeu(6004, 'a', null, 60, 60, SEMAINE);       // pas terminé : absent
  await jeu(6005, 'a', MOIS, 60, 60, null);          // sans date des étoiles : date de fin du jeu
  const scores = (r) => r.top.filter((l) => l.id > 6000 && l.id < 6100).map((l) => `${l.id}:${l.points}`).sort().join(' ');
  const attendu = async (perimetre, periode, valeur, message) => {
    const r = await lire(perimetre, periode);
    verifier(scores(r) === valeur, message, scores(r));
    return r;
  };
  const total = await attendu('termines', 'total', '6001:2 6002:2 6005:1', 'terminés au total : jeux à étoiles seulement, niveau minimal');
  verifier(total.periode === 'total' && total.debut === R.CLASSEMENT_DEBUT_TOTAL, 'période « Au total » acceptée', total.periode);
  const l1 = total.top.find((l) => l.id === 6001);
  const l2 = total.top.find((l) => l.id === 6002);
  verifier(l1.rang === l2.rang && total.top.indexOf(l1) < total.top.indexOf(l2), 'égalité : même rang, puis numéro de profil', [l1.rang, l2.rang]);
  await attendu('termines', 'semaine', '6001:1', 'terminés cette semaine');
  await attendu('termines', 'mois', '6001:1 6002:1 6005:1', 'terminés ce mois-ci');
  await attendu('parfaits', 'total', '6001:2 6002:1 6005:1', '100 % au total : toutes les étoiles seulement');
  await attendu('parfaits', 'semaine', '6001:1 6002:1', '100 % cette semaine : date de la dernière étoile, pas de la fin du jeu');
  await attendu('parfaits', 'mois', '6001:1 6002:1 6005:1', '100 % ce mois-ci, sans date des étoiles : date de fin du jeu');
  verifier((await lire('termines', 'inconnue')).periode === 'semaine', 'période inconnue : la semaine');
  const general = await lire('general', 'total');
  verifier(general.statut === 200 && general.periode === 'semaine' && general.debut === repere.debut, '« Au total » sans effet sur le classement général', general.periode);
  verifier((await lire('etoiles', 'total')).periode === 'semaine', '« Au total » sans effet sur les étoiles');
  // Position : dans le top, puis hors du top 100.
  await jeu(idA, 'a', SEMAINE, 60, 60, SEMAINE);
  const nA = (await DB.prepare('SELECT COUNT(*) AS n FROM profils_jeux WHERE profil = ? AND termine IS NOT NULL AND etoiles_max > 0').bind(idA).first()).n;
  let r = await lire('termines', 'total', jetonA);
  verifier(r.moi?.id === idA && r.moi.points === nA && r.moi.rang === r.top.find((l) => l.id === idA)?.rang, 'joueur dans le top : sa position est celle de sa ligne', r.moi);
  for (let i = 0; i < 105; i++) {
    await joueur(6100 + i);
    for (let k = 0; k <= nA; k++) await jeu(6100 + i, `x${k}`, SEMAINE, 60, 60, SEMAINE);
  }
  r = await lire('termines', 'total', jetonA);
  verifier(r.top.length === R.CLASSEMENT_TAILLE && !r.top.some((l) => l.id === idA) && r.moi?.rang > R.CLASSEMENT_TAILLE && r.moi.points === nA, 'joueur hors du top 100 : sa position et son nombre de jeux', r.moi);
  const sansJeu = await profil({ action: 'creer', jour: jourLocal() }, { ip: '203.0.113.78' });
  r = await lire('parfaits', 'total', sansJeu.jeton);
  verifier(r.moi?.rang === null && r.moi.points === 0, 'joueur sans jeu terminé : pas de place', r.moi);
  // Lecture économe : seul l'index des jeux à étoiles terminés est parcouru.
  for (const perimetre of R.CLASSEMENT_PERIMETRES_JEUX) {
    const plan = planSql(requetePoints(perimetre, repere.debut).sql.replace('?', '0'));
    verifier(/COVERING INDEX profils_jeux_termines/.test(plan), `${perimetre} : lecture par l'index`, plan);
  }
  await DB.prepare("DELETE FROM profils_jeux WHERE jeu LIKE 'fin-%'").run();
  await DB.prepare('DELETE FROM profils WHERE id > 6000 AND id < 6300').run();
  await DB.prepare('DELETE FROM profils_appareils WHERE profil = ?').bind(sansJeu.etat.id).run();
  await DB.prepare('DELETE FROM profils WHERE id = ?').bind(sansJeu.etat.id).run();
}

// ==========================================================================
console.log('Podiums (historique des 3 premiers, trophées, badges)');
verifier(finPeriode('semaine', '2026-11-02') === '2026-11-08' && finPeriode('mois', '2026-02-01') === '2026-02-28' && finPeriode('mois', '2026-12-01') === '2026-12-31', 'fin d\'une semaine et d\'un mois');
verifier(periodePrecedente('semaine', '2026-11-02') === '2026-10-26' && periodePrecedente('mois', '2026-01-01') === '2025-12-01', 'période précédente (semaine, mois, changement d\'année)');
const merPodium = badgesMerites({ termines: 0, etoiles: 0, parfait: false, serieRecord: 0, niveau: 1, multi: { parties: 0, victoires: 0, humains: 0, robots: 0, serieMax: 0 },
  trophees: [{ periode: 'semaine', rang: 1 }, { periode: 'semaine', rang: 1 }, { periode: 'mois', rang: 3 }] });
verifier(merPodium.has('podium-semaine-1') && merPodium.has('podium-mois-3') && !merPodium.has('podium-semaine-2') && merPodium.has('podiums-3') && !merPodium.has('podium-victoires-3'),
  'badges des podiums : première fois à chaque place, paliers', [...merPodium]);
const attendu = (await DB.prepare(`SELECT g.profil, SUM(g.xp) AS points FROM profils_gains g JOIN profils p ON p.id = g.profil
  WHERE g.jour >= '2026-11-02' AND g.jour <= '2026-11-08' AND p.niveau >= ? GROUP BY g.profil HAVING points > 0 ORDER BY points DESC, g.profil LIMIT 3`).bind(R.CLASSEMENT_NIVEAU_MIN).all()).results;
// Déjà fait au passage par /api/classement (couronne) : la tâche quotidienne n'est pas indispensable.
await archiverPodiums(env, maintenant);
const periodesFaites = (await DB.prepare('SELECT periode, debut FROM podiums_periodes ORDER BY periode, debut').all()).results.map((x) => `${x.periode}:${x.debut}`);
verifier(periodesFaites.join() === 'semaine:2026-11-02', 'semaine terminée enregistrée (par /api/classement) ; aucun mois terminé avec des gains', periodesFaites);
verifier((await archiverPodiums(env, maintenant)).length === 0, 'une période n\'est enregistrée qu\'une fois');
const podium = (await DB.prepare("SELECT * FROM podiums WHERE periode = 'semaine' AND debut = '2026-11-02' ORDER BY place").all()).results;
verifier(attendu.length > 0 && podium.length === attendu.length && podium.every((x, i) => x.profil === attendu[i].profil && x.points === attendu[i].points && x.rang <= 3),
  'podium = 3 premiers du classement général de la semaine', { podium, attendu });
const premierId = podium[0].profil;
const jetonPremier = premierId === idA ? jetonA : jetonB;
s = await profil({ action: 'sync', jeton: jetonPremier, jour: jourLocal() });
verifier(s.gains?.badges?.includes('podium-semaine-1') && s.etat.trophees?.[0]?.debut === '2026-11-02' && s.etat.trophees[0].rang === 1 && s.etat.trophees[0].periode === 'semaine',
  'le 1er reçoit son badge et son trophée au prochain envoi', { badges: s.gains?.badges, trophees: s.etat.trophees });
let h = await appeler(apiClassement, { type: 'historique', periode: 'semaine' });
verifier(h.statut === 200 && h.periodes.length === 1 && h.periodes[0].debut === '2026-11-02' && h.periodes[0].fin === '2026-11-08' && h.periodes[0].podium[0].id === premierId && h.suite === null,
  'historique des semaines : période, dates, podium', h);
verifier((await appeler(apiClassement, { type: 'historique', periode: 'mois' })).periodes.length === 0, 'historique des mois vide tant qu\'aucun mois n\'est terminé');
verifier((await appeler(apiClassement, { type: 'historique', periode: 'semaine', avant: 'pas-une-date' })).statut === 400, 'historique : date « avant » invalide refusée');
const clc = await appeler(apiClassement, { perimetre: 'general', periode: 'semaine' });
verifier(clc.couronnes?.length === podium.length && clc.couronnes.every((x, i) => x.id === podium[i].profil && x.rang === podium[i].rang) && clc.couronnes[0].id === premierId,
  'couronnes or, argent, bronze : podium de la semaine précédente', clc.couronnes);
verifier((await appeler(apiClassement, { perimetre: 'etoiles', periode: 'semaine' })).couronnes.length === 0, 'pas de couronne hors du classement général');

// ==========================================================================
console.log('Indicateurs de fidélisation et effacements');
maintenant = Date.UTC(2026, 10, 10, 7, 0);
const jours = await tacheQuotidienneProfil(env, maintenant);
verifier(jours.includes('2026-11-09'), 'indicateurs calculés jusqu\'à la veille', jours);
const ind = JSON.parse((await DB.prepare("SELECT donnees FROM fidelisation_jour WHERE jour = '2026-11-03'").first()).donnees);
verifier(ind.actifs === 1 && ind.retour.j1.jour === '2026-11-02' && ind.retour.j1.taille === 1 && ind.retour.j1.revenus === 1, 'retour à 1 jour : le profil créé la veille est revenu', ind.retour.j1);
const ind9 = JSON.parse((await DB.prepare("SELECT donnees FROM fidelisation_jour WHERE jour = '2026-11-09'").first()).donnees);
verifier(ind9.retour.j7.jour === '2026-11-02' && ind9.retour.j7.revenus === 1, 'retour à 7 jours', ind9.retour.j7);
verifier(ind9.multi.manches > 0 && ind9.multi.contreRobots >= 1, 'parties en ligne comptées', ind9.multi);
verifier(ind9.codes.crees >= 1 && ind9.codes.restaurations === 1 && ind9.codes.profilsCrees >= 2, 'codes créés et restaurations comptés', ind9.codes);
// Mois terminé : podium du mois, cadre « Couronne » pour le 1er.
maintenant = Date.UTC(2026, 11, 2, 7, 0); // 2 décembre 2026
const faitesMois = await archiverPodiums(env, maintenant);
verifier(faitesMois.includes('mois:2026-11-01') && faitesMois.includes('semaine:2026-11-23'), 'mois de novembre et semaines suivantes enregistrés', faitesMois);
const premierMois = (await DB.prepare("SELECT profil FROM podiums WHERE periode = 'mois' AND debut = '2026-11-01' AND rang = 1").first())?.profil;
const jetonMois = premierMois === idA ? jetonA : jetonB;
verifier((await profil({ action: 'apparence', jeton: jetonMois, cadre: 'couronne' })).statut === 400, 'cadre « Couronne » refusé avant le badge');
s = await profil({ action: 'sync', jeton: jetonMois, jour: jourLocal() });
verifier(s.gains?.badges?.includes('podium-mois-1'), 'badge du 1er du mois', s.gains?.badges);
verifier((await profil({ action: 'apparence', jeton: jetonMois, cadre: 'couronne' })).etat?.cadre === 'couronne', 'cadre « Couronne » débloqué par le 1er du mois');
h = await appeler(apiClassement, { type: 'historique', periode: 'semaine' });
verifier(h.periodes.map((x) => x.debut).join() === '2026-11-09,2026-11-02', "semaines sans joueur classé (16 et 23 novembre) : absentes de l'historique", h.periodes.map((x) => x.debut));
maintenant += (R.PROFIL_INACTIF_JOURS + 1) * JOUR;
await tacheQuotidienneProfil(env, maintenant);
const restants = await DB.prepare('SELECT (SELECT COUNT(*) FROM profils) AS p, (SELECT COUNT(*) FROM profils_jeux) AS j, (SELECT COUNT(*) FROM profils_appareils) AS a, (SELECT COUNT(*) FROM profils_sauvegardes) AS s').first();
verifier(restants.p === 0 && restants.j === 0 && restants.a === 0 && restants.s === 0, 'profils inactifs depuis 2 ans effacés avec leurs données (sauvegardes des jeux comprises)', restants);
const podiumsRestants = (await DB.prepare('SELECT COUNT(*) AS n, COUNT(profil) AS lies FROM podiums').first());
verifier(podiumsRestants.n > 0 && podiumsRestants.lies === 0, 'podiums gardés, sans lien vers les profils effacés', podiumsRestants);
h = await appeler(apiClassement, { type: 'historique', periode: 'mois' });
verifier(h.periodes[0]?.podium.every((x) => x.id === null && x.pseudo === undefined), 'historique : profil effacé → « Ancien joueur »', h.periodes[0]);

// ==========================================================================
console.log('Podium réservé aux joueurs avec un pseudo (docs/cadrage-fidelisation.md, 14.15)');
{
  const { calculerPodium, podiumAvecPseudo } = await import('../functions/_profil.js');
  verifier(!podiumAvecPseudo('semaine', '2026-11-30') && podiumAvecPseudo('semaine', '2026-12-07') && podiumAvecPseudo('mois', '2026-12-01') && !podiumAvecPseudo('mois', '2026-11-01'),
    'règle : à partir de la semaine du 7 au 13 décembre 2026 et du mois de décembre', R.PODIUM_AVEC_PSEUDO_DEPUIS);
  maintenant = Date.UTC(2026, 11, 12, 15, 0); // samedi 12 décembre 2026
  const joueurs = [[7001, null, 500], [7002, 'Alpha', 400], [7003, null, 300], [7004, 'Bravo', 200], [7005, 'Charlie', 100], [7006, 'Delta', 100]];
  for (const [id, pseudo, points] of joueurs) {
    await DB.prepare('INSERT INTO profils (id, numero, pseudo, pseudo_norm, xp, niveau, cree_le, vu_le, sync_le) VALUES (?, ?, ?, ?, ?, 5, ?, ?, ?)')
      .bind(id, id, pseudo, pseudo ? pseudo.toLowerCase() : null, R.seuilNiveau(5), maintenant, maintenant, maintenant).run();
    for (const jour of ['2026-12-02', '2026-12-08']) {
      await DB.prepare('INSERT INTO profils_gains (profil, jour, xp) VALUES (?, ?, ?)').bind(id, jour, points).run();
    }
  }
  const places = (p) => p.map((x) => `${x.profil}:${x.rang}`).join(' ');
  const avant = await calculerPodium(env, 'semaine', '2026-11-30');
  verifier(places(avant) === '7001:1 7002:2 7003:3', 'semaine du 30 novembre : podium inchangé, joueurs sans pseudo compris', avant);
  const apres = await calculerPodium(env, 'semaine', '2026-12-07');
  verifier(places(apres) === '7002:1 7004:2 7005:3 7006:3', 'semaine du 7 décembre : 3 premiers parmi les joueurs avec un pseudo (égalité gardée)', apres);
  const mois = await calculerPodium(env, 'mois', '2026-12-01');
  verifier(places(mois) === '7002:1 7004:2 7005:3 7006:3', 'mois de décembre : même règle', mois);
  const top = await appeler(apiClassement, { perimetre: 'general', periode: 'semaine' });
  verifier(top.statut === 200 && top.top?.[0]?.id === 7001 && top.top.some((l) => l.id === 7003),
    'top 100 inchangé : les joueurs sans pseudo y restent, à leur place', top.top?.map((l) => l.id));
  await DB.prepare('DELETE FROM profils_gains WHERE profil BETWEEN 7001 AND 7006').run();
  await DB.prepare('DELETE FROM profils WHERE id BETWEEN 7001 AND 7006').run();
}

// ==========================================================================
console.log('Nouveautés (bannière de l\'accueil, onglet « Nouveautés » de /idees)');
{
  const { controlerNouveaute } = await import('../functions/_nouveautes.js');
  const base = {
    textes: { fr: { titre: 'Podium', texte: 'Choisis ton pseudo avant dimanche soir !' } },
    cible: 'sans-pseudo', action: 'pseudo', rappel: 3, debut: maintenant - 60000, fin: maintenant + 2 * JOUR,
  };
  verifier(controlerNouveaute(base).nouveaute?.textes.fr.titre === 'Podium', 'nouveauté correcte acceptée');
  verifier(!!controlerNouveaute({ ...base, textes: { en: { titre: 'News', texte: 'Text' } } }).erreur, 'français obligatoire');
  verifier(!!controlerNouveaute({ ...base, textes: { fr: { titre: 'Titre', texte: '' } } }).erreur, 'titre sans phrase refusé');
  verifier(!!controlerNouveaute({ ...base, textes: { fr: { titre: 'x'.repeat(R.NOUVEAUTE_TITRE_MAX + 1), texte: 'B' } } }).erreur, 'titre trop long refusé');
  verifier(!!controlerNouveaute({ ...base, cible: 'robots' }).erreur && !!controlerNouveaute({ ...base, action: 'https://ailleurs.example' }).erreur, 'joueurs visés et bouton : listes fermées');
  verifier(!!controlerNouveaute({ ...base, rappel: R.NOUVEAUTE_RAPPEL_MAX + 1 }).erreur && !!controlerNouveaute({ ...base, rappel: 1.5 }).erreur, 'retour après la croix : entier de 0 à 30 jours');
  verifier(!!controlerNouveaute({ ...base, fin: base.debut }).erreur, 'fin avant le début refusée');
  const propre = controlerNouveaute({ ...base, textes: { fr: { titre: '  Po\u0007dium ', texte: 'a\n  b', details: 'x\n\n\n\ny' }, de: { titre: ' ', texte: '' } } }).nouveaute;
  verifier(propre?.textes.fr.titre === 'Po dium' && propre.textes.fr.texte === 'a b' && propre.textes.fr.details === 'x\n\ny' && !propre.textes.de,
    'textes nettoyés (caractères de contrôle, espaces, lignes vides), langue vide ignorée', propre?.textes);

  // /api/idees derrière Cloudflare Access : jeton signé par une clé d'essai.
  const { onRequest: apiIdees } = await import('../functions/api/idees.js');
  const paire = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = { ...(await crypto.subtle.exportKey('jwk', paire.publicKey)), kid: 'cle-essai' };
  env.ACCESS_TEAM_DOMAIN = 'essai.cloudflareaccess.com';
  env.ACCESS_AUD = 'aud-essai';
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const tete = b64({ alg: 'RS256', kid: 'cle-essai' });
  const contenu = b64({ aud: ['aud-essai'], iss: 'https://essai.cloudflareaccess.com', exp: Math.floor(maintenant / 1000) + 30 * 86400, email: 'proprietaire@example.com' });
  const signature = Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', paire.privateKey, new TextEncoder().encode(`${tete}.${contenu}`))).toString('base64url');
  const fetchAvant = globalThis.fetch;
  globalThis.fetch = async (url, options) => (String(url) === 'https://essai.cloudflareaccess.com/cdn-cgi/access/certs'
    ? new Response(JSON.stringify({ keys: [jwk] })) : fetchAvant(url, options));
  const idees = async (corps, acces = true) => {
    const r = await apiIdees({ env, request: new Request(`${SITE}/api/idees`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: SITE, ...(acces ? { 'Cf-Access-Jwt-Assertion': `${tete}.${contenu}.${signature}` } : {}) },
      body: JSON.stringify(corps),
    }) });
    return { statut: r.status, ...(await r.json()) };
  };
  verifier((await idees({ type: 'nouveautes' }, false)).statut === 403, 'sans connexion Access : refusé (403)');
  let r = await idees({ type: 'nouveautes' });
  verifier(r.statut === 200 && r.nouveautes.length === 0, 'liste vide au départ (sans GitHub : seulement la base)', r);
  r = await idees({ type: 'nouveaute-enregistrer', ...base });
  const id1 = r.id;
  verifier(r.statut === 200 && Number.isInteger(id1), 'nouveauté enregistrée', r);
  verifier((await idees({ type: 'nouveaute-enregistrer', ...base, textes: {} })).statut === 400, 'nouveauté incomplète refusée (400)');
  verifier((await idees({ type: 'nouveaute-enregistrer', ...base, id: 99999 })).statut === 404, 'modification d\'une nouveauté inconnue : 404');
  const id2 = (await idees({ type: 'nouveaute-enregistrer', ...base, cible: 'tous', action: 'classement', debut: maintenant + 3 * JOUR, fin: null })).id;
  const id3 = (await idees({ type: 'nouveaute-enregistrer', ...base, cible: 'tous', active: false })).id;
  r = await idees({ type: 'nouveautes' });
  verifier(r.nouveautes.length === 3 && r.nouveautes.find((x) => x.id === id3)?.active === false && r.nouveautes.find((x) => x.id === id1)?.rappel === 3,
    'liste complète pour /idees, nouveauté retirée comprise', r.nouveautes);

  // Arrivée sur l'appareil avec l'état du profil (création, état, envoi).
  const p = await profil({ action: 'creer', jour: jourLocal() }, { ip: '203.0.113.201' });
  verifier(p.statut === 200 && p.etat.nouveautes?.map((x) => x.id).join() === String(id1),
    'état du profil : nouveautés en cours seulement (ni à venir dans plus d\'un jour, ni retirée)', p.etat?.nouveautes);
  const envoyee = p.etat?.nouveautes?.[0] || {};
  verifier(!('active' in envoyee) && !('creeLe' in envoyee) && envoyee.rappel === 3 && envoyee.cible === 'sans-pseudo' && envoyee.textes?.fr?.titre === 'Podium',
    'champs envoyés aux appareils (sans les champs de /idees)', envoyee);
  const sy = await profil({ action: 'sync', jeton: p.jeton, jour: jourLocal() });
  verifier(sy.etat?.nouveautes?.length === 1, 'aussi dans la réponse d\'un envoi', sy.etat?.nouveautes);
  await idees({ type: 'nouveaute-enregistrer', ...base, id: id2, cible: 'tous', action: 'classement', debut: maintenant + 3600000, fin: null });
  const e2 = await profil({ action: 'etat', jeton: p.jeton });
  verifier(e2.etat?.nouveautes?.map((x) => x.id).join() === `${id2},${id1}`, 'nouveauté qui commence dans l\'heure : envoyée d\'avance, la plus récente d\'abord (modification prise aussitôt)', e2.etat?.nouveautes?.map((x) => x.id));
  maintenant = base.fin + 1000;
  const e3 = await profil({ action: 'etat', jeton: p.jeton });
  verifier(e3.etat?.nouveautes?.map((x) => x.id).join() === String(id2), 'nouveauté terminée : plus envoyée (la liste est relue au plus une minute après)', e3.etat?.nouveautes?.map((x) => x.id));
  verifier((await idees({ type: 'nouveaute-effacer', id: id2 })).statut === 200, 'nouveauté effacée');
  r = await idees({ type: 'nouveautes' });
  verifier(r.nouveautes.length === 2 && !r.nouveautes.some((x) => x.id === id2), 'effacée de la liste', r.nouveautes.map((x) => x.id));
  verifier((await idees({ type: 'nouveaute-effacer', id: 'abc' })).statut === 400, 'effacement : numéro invalide refusé');
  globalThis.fetch = fetchAvant;
}

// ==========================================================================
console.log('Annonces préparées (functions/_nouveautes-preparees.js) et boutons des nouveautés');
{
  const { controlerNouveaute, semerNouveautes, nouveautesPubliques } = await import('../functions/_nouveautes.js');
  const { NOUVEAUTES_PREPAREES: P } = await import('../functions/_nouveautes-preparees.js');
  const ms = (iso) => (iso == null ? null : Date.parse(iso));
  const cles = P.map((p) => p.cle);
  verifier(P.length > 0 && new Set(cles).size === cles.length, 'annonces préparées : clés uniques', cles);
  for (const p of P) {
    const c = controlerNouveaute({ ...p, debut: ms(p.debut), fin: ms(p.fin) });
    verifier(!c.erreur && R.NOUVEAUTES_LANGUES.every((l) => c.nouveaute?.textes[l]?.details),
      `${p.cle} : acceptée par le contrôle de /idees, 5 langues avec texte complet`, c.erreur);
  }
  for (const action of ['code', 'multijoueur', 'proposer']) {
    verifier(!controlerNouveaute({ textes: P[0].textes, cible: 'tous', action, rappel: 3, debut: 1000, fin: null }).erreur, `bouton « ${action} » accepté`);
  }
  // Une place gardée pour une annonce du propriétaire : jamais plus de NOUVEAUTES_ENVOYEES_MAX − 1
  // annonces préparées envoyées en même temps (envoyées un jour avant leur début).
  const debuts = P.map((p) => ms(p.debut));
  const fins = P.map((p) => ms(p.fin) ?? Infinity);
  let pire = 0;
  for (let h = Math.min(...debuts) - R.NOUVEAUTES_AVANCE_MS; h < Math.max(...debuts) + 30 * JOUR; h += 3600000) {
    pire = Math.max(pire, P.filter((_, i) => debuts[i] - R.NOUVEAUTES_AVANCE_MS <= h && h < fins[i]).length);
  }
  verifier(pire <= R.NOUVEAUTES_ENVOYEES_MAX - 1, `au plus ${R.NOUVEAUTES_ENVOYEES_MAX - 1} annonces préparées envoyées à la fois`, pire);

  // Base neuve : la préparation des tables ajoute toutes les annonces, une seule fois.
  const compter = (b, table = 'nouveautes') => b.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
  const b1 = baseD1();
  const M1 = await import('../functions/_profil.js?preparees');
  await M1.preparerTablesProfil({ DB: b1 });
  verifier(compter(b1) === P.length && compter(b1, 'nouveautes_graines') === P.length, 'première préparation des tables : toutes les annonces ajoutées, clés notées', compter(b1));
  const famille = P.find((p) => p.action === 'multijoueur');
  const ligne = b1.sqlite.prepare("SELECT * FROM nouveautes WHERE action = 'multijoueur'").get();
  verifier(ligne?.debut === ms(famille.debut) && ligne.fin === ms(famille.fin) && ligne.active === 1 && ligne.rappel_jours === famille.rappel
    && JSON.parse(ligne.textes).de?.titre === famille.textes.de.titre, 'annonce enregistrée telle que préparée (dates, retour, textes)', ligne);
  const actions = async (iso) => (await nouveautesPubliques({ DB: b1 }, ms(iso))).map((n) => n.action).join();
  verifier(await actions('2026-12-20T12:00:00Z') === 'multijoueur,classement,pseudo', 'le 20/12 : famille, puis podium de la semaine, puis pseudo', await actions('2026-12-20T12:00:00Z'));
  verifier(await actions('2026-12-24T20:00:00Z') === 'code,multijoueur,classement,pseudo', 'le soir du 24/12 : nouveau téléphone passe devant', await actions('2026-12-24T20:00:00Z'));
  verifier(await actions('2027-01-15T12:00:00Z') === 'classement,proposer,classement,pseudo', 'le 15/01 : jeux à 100 %, idée de jeu, podium, pseudo', await actions('2027-01-15T12:00:00Z'));
  verifier(await semerNouveautes({ DB: b1 }) === 0 && compter(b1) === P.length, 'deuxième passage : rien de plus');
  b1.sqlite.exec("DELETE FROM nouveautes WHERE action = 'multijoueur'");
  verifier(await semerNouveautes({ DB: b1 }) === 0 && compter(b1) === P.length - 1, 'annonce effacée dans /idees : jamais remise');
  // Deux instances du serveur en même temps : la seconde a lu la liste des clés avant l'ajout.
  const vueAncienne = { DB: {
    prepare: (sql) => (sql.startsWith('SELECT cle FROM nouveautes_graines') ? { all: async () => ({ results: [] }) } : b1.prepare(sql)),
    batch: (l) => b1.batch(l),
  } };
  verifier(await semerNouveautes(vueAncienne) === 0 && compter(b1) === P.length - 1, 'deux instances en même temps : pas de doublon (clé relue dans la transaction)');

  // Annonce déjà posée à la main (même titre français, sans fin) : sautée, clé notée quand même.
  const pseudo = P.find((p) => p.action === 'pseudo');
  const poser = (b, fin) => b.sqlite.prepare(`INSERT INTO nouveautes (textes, cible, action, rappel_jours, debut, fin, active, cree_le, maj_le)
    VALUES (?, 'sans-pseudo', 'pseudo', 3, ?, ?, 1, 1, 1)`).run(JSON.stringify({ fr: { titre: pseudo.textes.fr.titre, texte: 'x' } }), ms('2026-12-12T12:00:00Z'), fin);
  const b2 = baseD1();
  const M2 = await import('../functions/_profil.js?preparees2');
  await M2.preparerTablesProfil({ DB: b2, NOUVEAUTES_PREPAREES: 'non' });
  verifier(compter(b2) === 0 && compter(b2, 'nouveautes_graines') === 0, 'NOUVEAUTES_PREPAREES = non : rien d\'ajouté');
  poser(b2, ms(pseudo.debut));  // annonce 1 du 12/12, finie au début de l'annonce 2 : ne compte pas
  poser(b2, null);              // annonce 2 posée à la main
  verifier(await semerNouveautes({ DB: b2 }) === P.length - 1 && compter(b2) === P.length + 1 && compter(b2, 'nouveautes_graines') === P.length,
    'annonce déjà posée à la main (même titre, encore en cours) : sautée, les autres ajoutées', compter(b2));
  const b3 = baseD1();
  const M3 = await import('../functions/_profil.js?preparees3');
  await M3.preparerTablesProfil({ DB: b3, NOUVEAUTES_PREPAREES: 'non' });
  poser(b3, ms(pseudo.debut));
  verifier(await semerNouveautes({ DB: b3 }) === P.length, 'même titre mais annonce finie avant : l\'annonce préparée est ajoutée');
}

// ==========================================================================
console.log('Envois du même joueur qui se croisent');
{
  const { synchroniser, appliquerResultatMulti } = await import('../functions/_profil.js');
  const catalogue = new Map(CATALOGUE.games.map((g) => [g.id, g]));
  const lire = (id) => DB.prepare('SELECT * FROM profils WHERE id = ?').bind(id).first();
  const bilan = async (id) => {
    const p = await lire(id);
    const g = await DB.prepare('SELECT COALESCE(SUM(xp), 0) AS xp, COALESCE(SUM(secondes), 0) AS secondes FROM profils_gains WHERE profil = ?').bind(id).first();
    const j = await DB.prepare('SELECT COALESCE(SUM(secondes), 0) AS secondes FROM profils_jeux WHERE profil = ?').bind(id).first();
    return { profil: p.xp, classement: g.xp, secondes: g.secondes, jeux: j.secondes, niveau: p.niveau, multi: JSON.parse(p.multi) };
  };
  const juste = (b) => b.profil === b.classement && b.secondes === b.jeux && b.niveau === R.niveauPourXp(b.profil);
  const nouveau = async () => (await profil({ action: 'creer', jour: jourLocal() })).etat.id;
  const envoi = (jour, temps = [], termines = []) => ({ action: 'sync', jour, temps, termines });
  const manche = (id, n) => ({ partie: `croise#${id}-${n}`, profil: id, jeu: 'enclos-de-la-ferme', victoire: true, humains: 1, duree: 300, actions: 10 });
  ipCourante = '203.0.113.77';

  // Fermeture d'un jeu, puis page suivante : la seconde a lu le profil avant l'écriture de la première.
  let id = await nouveau();
  avancer(310000);
  let ancien = await lire(id);
  await synchroniser(env, await lire(id), envoi(jourLocal(), [{ jeu: 'glissade', secondes: 300 }]), catalogue, maintenant);
  let r = await synchroniser(env, ancien, envoi(jourLocal()), catalogue, maintenant + 50);
  let b = await bilan(id);
  verifier(juste(b) && b.profil === 50 && r.etat.xp === 50, 'page suivante pendant l\'envoi : aucune XP perdue', b);

  // Premier passage du jour par deux pages à la fois : un seul bonus.
  avancer(JOUR);
  ancien = await lire(id);
  await synchroniser(env, await lire(id), envoi(jourLocal()), catalogue, maintenant);
  r = await synchroniser(env, ancien, envoi(jourLocal()), catalogue, maintenant + 50);
  b = await bilan(id);
  verifier(juste(b) && b.profil === 50 + 2 * R.BONUS_SERIE_PAR_JOUR && r.gains.bienvenue === null, 'bonus du retour quotidien : compté une seule fois', b);

  // Deux envois à la même milliseconde.
  avancer(310000);
  ancien = await lire(id);
  await synchroniser(env, ancien, envoi(jourLocal(), [{ jeu: 'glissade', secondes: 120 }]), catalogue, maintenant);
  await synchroniser(env, ancien, envoi(jourLocal(), [], [{ jeu: 'glissade' }]), catalogue, maintenant);
  b = await bilan(id);
  const finie = await DB.prepare('SELECT secondes, termine FROM profils_jeux WHERE profil = ? AND jeu = ?').bind(id, 'glissade').first();
  verifier(juste(b) && finie.secondes === 420 && finie.termine > 0, 'deux envois à la même milliseconde : temps et fin du jeu gardés tous les deux', { b, finie });

  // Temps de jeu et résultat d'une manche en ligne en même temps, dans les deux sens.
  id = await nouveau();
  avancer(310000);
  ancien = await lire(id);
  await appliquerResultatMulti(env, manche(id, 1), catalogue, maintenant);
  await synchroniser(env, ancien, envoi(jourLocal(), [{ jeu: 'glissade', secondes: 300 }]), catalogue, maintenant);
  b = await bilan(id);
  verifier(b.profil === b.classement && b.profil === 50 + R.MULTI_XP_VICTOIRE_ROBOTS && b.multi.parties === 1, 'manche en ligne pendant un envoi : les deux comptent', b);
  const statuts = await Promise.all([1, 2, 2, 3].map((n) => appliquerResultatMulti(env, manche(id, n), catalogue, maintenant)));
  b = await bilan(id);
  verifier(statuts.filter((x) => x === 'ok').length === 2 && b.multi.parties === 3 && b.profil === b.classement, 'résultats en double ou simultanés : chaque manche une seule fois', { statuts, b });

  // Mélange de tout, par l'API, pour plusieurs joueurs : l'XP du profil = la somme des gains.
  // La base répond avec un délai, comme en ligne : les requêtes se croisent vraiment.
  const lente = (objet, noms) => new Proxy(objet, { get: (o, k) => (k === 'prepare' ? (sql) => lente(o.prepare(sql), noms)
    : k === 'bind' ? (...v) => lente(o.bind(...v), noms)
      : noms.includes(k) ? async (...args) => { await new Promise(setImmediate); return o[k](...args); } : o[k]) });
  env.DB = lente(DB, ['first', 'all', 'run', 'batch']);
  const fautes = [];
  for (let k = 0; k < 12; k++) {
    const { jeton, etat } = await profil({ action: 'creer', jour: jourLocal() }, { ip: `198.51.100.${k + 20}` });
    for (let tour = 0; tour < 4; tour++) {
      avancer(tour === 2 ? JOUR : 400000);
      await Promise.all([
        () => profil({ action: 'sync', jeton, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 90 + 7 * k }] }),
        () => profil({ action: 'sync', jeton, jour: jourLocal() }),
        () => profil({ action: 'sync', jeton, jour: jourLocal(), temps: [{ jeu: 'robot-max', secondes: 100 }], termines: [{ jeu: 'robot-max', etoiles: 10 * tour + k, max: 72 }] }),
        () => appliquerResultatMulti(env, manche(etat.id, tour), catalogue, maintenant),
      ].slice(0, 2 + (k + tour) % 3).map((f) => f()));
    }
    const fin = await bilan(etat.id);
    if (!juste(fin)) fautes.push(fin);
  }
  env.DB = DB;
  verifier(!fautes.length, 'envois simultanés de 12 joueurs : XP du profil = somme des gains, temps par jeu juste', fautes.slice(0, 3));

  // Beaucoup d'envois rapprochés : la tolérance (TOLERANCE_TEMPS_S) ne sert qu'une fois.
  const { jeton: pressee } = await profil({ action: 'creer', jour: jourLocal() });
  let e;
  for (let i = 0; i < 100; i++) {
    avancer(1000);
    e = await profil({ action: 'sync', jeton: pressee, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 60 }] });
  }
  verifier(e.etat.aujourdhui.secondes <= 100 + R.TOLERANCE_TEMPS_S && e.etat.xp <= 2 * R.XP_PAR_MINUTE,
    '100 envois d\'une minute en 100 secondes : jamais plus que le temps écoulé et une seule tolérance', e.etat.aujourdhui);
  // Un vrai joueur qui envoie toutes les 5 minutes ne perd rien.
  avancer(3600000);
  const avant = e.etat.aujourdhui.secondes;
  for (let i = 0; i < 24; i++) {
    avancer(5 * 60000);
    e = await profil({ action: 'sync', jeton: pressee, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 300 }] });
  }
  verifier(e.etat.aujourdhui.secondes - avant === 2 * 3600, 'deux heures de jeu envoyées toutes les 5 minutes : tout est compté', e.etat.aujourdhui.secondes - avant);

  // Absent trois jours, puis des envois de 3 h à la chaîne : la réserve est bornée.
  avancer(3 * JOUR);
  for (let i = 0; i < 10; i++) e = await profil({ action: 'sync', jeton: pressee, jour: jourLocal(), temps: [{ jeu: 'glissade', secondes: 3 * 3600 }] });
  verifier(e.etat.aujourdhui.secondes <= R.SECONDES_MAX_ENVOI + R.TOLERANCE_TEMPS_S, 'après trois jours d\'absence : pas plus de 3 h créditées d\'un coup', e.etat.aujourdhui);

  // L'envoi vide de la page suivante arrive avant l'envoi de fermeture du jeu.
  id = await nouveau();
  avancer(610000);
  await synchroniser(env, await lire(id), envoi(jourLocal()), catalogue, maintenant - 5);
  await synchroniser(env, await lire(id), envoi(jourLocal(), [{ jeu: 'glissade', secondes: 600 }]), catalogue, maintenant);
  b = await bilan(id);
  verifier(juste(b) && b.secondes === 600 && b.profil === 100, 'envoi de fermeture arrivé après celui de la page suivante : 10 minutes comptées en entier', b);

  // Une vraie panne de la base n'est ni cachée ni réessayée sans fin.
  id = await nouveau();
  let essais = 0;
  const enPanne = { ...env, DB: { ...DB, batch: async () => { essais++; throw new Error('panne'); } } };
  const panne = await synchroniser(enPanne, await lire(id), envoi(jourLocal()), catalogue, maintenant).then(() => null, (e) => e.message);
  verifier(panne === 'panne' && essais === 1, 'panne de la base : erreur rendue, l\'appareil renverra', { panne, essais });
}

Date.now = vraiNow;
console.log(echecs ? `\n${echecs} test(s) en échec.` : '\nProfil joueur : tout est bon.');
process.exit(echecs ? 1 : 0);
