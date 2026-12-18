#!/usr/bin/env node
// ==========================================================================
// tester-invite-pseudo.mjs — bannière « Choisis ton pseudo » de l'accueil
// (public/invite-pseudo.js, docs/cadrage-fidelisation.md, section 14.14)
//
//   node scripts/tester-invite-pseudo.mjs [--captures] [--sans-build]
//
// Construit le site (node scripts/build-catalog.mjs, sauf --sans-build), puis,
// dans le navigateur, sert public/ avec la vraie API du profil
// (functions/api/profil.js, base SQLite en mémoire) et vérifie :
// - jours de visite : rien aux jours 1 et 2 (un jour compté une fois, sur
//   toutes les pages), la bannière au 3e ; un habitué (record de 3 jours de
//   suite) la voit tout de suite ;
// - place gardée à la visite suivante : même hauteur que la vraie bannière ;
// - fenêtre : nom actuel, démonstration animée, fermeture sans valider (la
//   bannière reste), pseudo trop court, pseudo déjà pris, pseudo accepté
//   (« Bienvenue », tout se ferme, le menu de la pastille s'ouvre, plus de
//   bannière ensuite) ;
// - croix : cachée, encore cachée 2 jours plus tard, de retour au bout de 3 jours ;
// - jamais sur la page d'un jeu ni dans le lanceur ; jamais en même temps que
//   « Installer l'appli » (iPhone imité), dont la place n'est pas gardée ;
// - téléphone 390 px, 360 px en allemand, ordinateur 1 280 px (pas de
//   débordement), mouvement réduit (démonstration figée), stockage refusé
//   (rien d'affiché, aucune erreur).
// Nouveautés (public/nouveautes.js, docs/cadrage-fidelisation.md, section 14.15),
// avec le vrai texte de l'annonce du podium : rien à la toute première visite,
// montrée au 2e jour, avant « Choisis ton pseudo » et « Installer l'appli » ;
// place gardée à sa hauteur réelle ; « En savoir plus » ; croix (retour au bout
// de « rappel » jours, l'autre bannière à la visite suivante) ; « Choisir mon
// pseudo » (fenêtre du pseudo, l'annonce « sans pseudo » disparaît) ; annonce
// « avec pseudo » et bouton vers une page (lu pour toujours) ; annonce arrivée
// pendant une visite (attend la suivante) ; allemand 360 px, ordinateur, page
// d'un jeu, stockage refusé, langue sans texte (anglais).
// Onglet « Nouveautés » de /idees (vraie fonction, jeton Cloudflare Access
// d'essai, heure de Paris) : saisie de la vraie annonce dans les 5 langues, fin
// enregistrée en UTC, carte, Modifier, Retirer, Effacer, autres onglets intacts.
// Médailles (podium réservé aux joueurs avec un pseudo) : classement de la
// semaine et classement des étoiles d'un jeu avec la vraie fonction, rappel
// « Choisir mon pseudo » et adresse /profil/#pseudo.
// --captures : images dans captures/invite-pseudo/ (bannière, fenêtre, trois
// moments de la démonstration, bienvenue, menu ouvert, annonces).
// Nécessite Playwright (npm install --no-save playwright) et Chromium
// (npx playwright install chromium, ou CHROMIUM_PATH = chemin de Chrome/Edge).
// Code de sortie : 0 = tout est bon, 1 = au moins un problème.
// ==========================================================================

import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseD1 } from './d1-local.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(RACINE, 'public');
const CAPTURES = path.join(RACINE, 'captures', 'invite-pseudo');
const BASE = 'http://jel.test';
const AVEC_CAPTURES = process.argv.includes('--captures');
const JOUR_MS = 86400000;

let echecs = 0;
function verifier(condition, message, detail) {
  if (condition) console.log(`  ✓ ${message}`);
  else { echecs++; console.log(`  ✗ ${message}${detail !== undefined ? ` — obtenu : ${JSON.stringify(detail)}` : ''}`); }
}

if (!process.argv.includes('--sans-build')) {
  console.log('Construction du site…');
  execFileSync(process.execPath, [path.join(RACINE, 'scripts', 'build-catalog.mjs')], { cwd: RACINE, stdio: 'ignore' });
}
if (!existsSync(path.join(PUBLIC, 'index.html'))) {
  console.error('public/index.html manque : lancer node scripts/build-catalog.mjs');
  process.exit(1);
}
const R = await import('../public/profil-reglages.js');
const textes = JSON.parse(await readFile(path.join(PUBLIC, 'i18n', 'site', 'fr.json'), 'utf8'));
const CATALOGUE = await readFile(path.join(PUBLIC, 'catalog.json'), 'utf8');
const unJeu = JSON.parse(CATALOGUE).games.find((j) => existsSync(path.join(PUBLIC, 'jeux', j.id, 'index.html')));

let playwright;
try { playwright = await import('playwright'); }
catch {
  console.error('Playwright manque : npm install --no-save playwright');
  process.exit(1);
}

// Serveur imité : fichiers de public/, vraie fonction du profil, base en mémoire.
// Annonces préparées (functions/_nouveautes-preparees.js) : pas ici, le test pose les siennes.
const env = { DB: baseD1(), IP_SALT: 'sel', NOUVEAUTES_PREPAREES: 'non', ASSETS: { fetch: async () => new Response(CATALOGUE) } };
const { onRequestPost: apiProfil } = await import('../functions/api/profil.js');
async function appelApi(corps, ip = '192.0.2.1') {
  const r = await apiProfil({
    request: new Request(`${BASE}/api/profil`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE, 'CF-Connecting-IP': ip }, body: JSON.stringify(corps) }),
    env, waitUntil: () => {},
  });
  let donnees = {};
  try { donnees = await r.json(); } catch { /* réponse vide */ }
  return { statut: r.status, donnees };
}

// /api/classement (vraie fonction) et /api/idees derrière Cloudflare Access : jeton
// signé par une clé d'essai, clés publiques servies à la place de Cloudflare.
const { onRequestPost: apiClassement } = await import('../functions/api/classement.js');
const { onRequest: apiIdees } = await import('../functions/api/idees.js');
const paireAccess = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const cleAccess = { ...(await crypto.subtle.exportKey('jwk', paireAccess.publicKey)), kid: 'cle-essai' };
env.ACCESS_TEAM_DOMAIN = 'essai.cloudflareaccess.com';
env.ACCESS_AUD = 'aud-essai';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const enteteJeton = `${b64({ alg: 'RS256', kid: 'cle-essai' })}.${b64({ aud: ['aud-essai'], iss: 'https://essai.cloudflareaccess.com', exp: Math.floor(Date.now() / 1000) + 86400, email: 'proprietaire@example.com' })}`;
const JETON_ACCESS = `${enteteJeton}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', paireAccess.privateKey, new TextEncoder().encode(enteteJeton))).toString('base64url')}`;
const fetchReseau = globalThis.fetch;
globalThis.fetch = async (url, options) => (String(url) === 'https://essai.cloudflareaccess.com/cdn-cgi/access/certs'
  ? new Response(JSON.stringify({ keys: [cleAccess] })) : fetchReseau(url, options));

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const navigateur = await playwright.chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
let ipSuivante = 10;

// Un appareil : un contexte de navigateur avec sa propre adresse IP.
async function appareil({ largeur = 390, hauteur = 844, locale = 'fr-FR', ua, mouvementReduit = false, sansStockage = false, fuseau } = {}) {
  const telephone = largeur < 720;
  const contexte = await navigateur.newContext({
    viewport: { width: largeur, height: hauteur }, isMobile: telephone, hasTouch: telephone, locale, ...(fuseau ? { timezoneId: fuseau } : {}),
    serviceWorkers: 'block', reducedMotion: mouvementReduit ? 'reduce' : 'no-preference', ...(ua ? { userAgent: ua } : {}),
  });
  const ip = `203.0.113.${ipSuivante++}`;
  await contexte.addInitScript((refus) => {
    if (refus) Object.defineProperty(window, 'localStorage', { get() { throw new Error('stockage refusé'); } });
    // Au chargement de la page (avant les réponses du serveur) : place gardée ou non.
    document.addEventListener('DOMContentLoaded', () => {
      const b = document.getElementById('invite-pseudo');
      const racine = document.documentElement;
      const n = document.getElementById('nouveaute-banniere');
      window.etatAuChargement = {
        invite: racine.classList.contains('avec-invite-pseudo'),
        installer: racine.classList.contains('avec-installer'),
        nouveaute: racine.classList.contains('avec-nouveaute'),
        hauteur: b ? b.getBoundingClientRect().height : null,
        hauteurNouveaute: n ? n.getBoundingClientRect().height : null,
        visible: b ? !b.hidden : null,
      };
    });
  }, sansStockage);
  await contexte.route(`${BASE}/**`, async (route) => {
    const requete = route.request();
    const url = new URL(requete.url());
    let p = decodeURIComponent(url.pathname);
    if (p === '/api/profil') {
      const r = await apiProfil({
        request: new Request(`${BASE}/api/profil`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE, 'CF-Connecting-IP': ip }, body: requete.postData() || '' }),
        env, waitUntil: () => {},
      });
      return route.fulfill({ status: r.status, contentType: 'application/json', body: await r.text() });
    }
    if (p === '/api/classement' || p === '/api/idees') {
      const fonction = p === '/api/idees' ? apiIdees : apiClassement;
      const entetes = { 'Content-Type': 'application/json', Origin: BASE, 'CF-Connecting-IP': ip, ...(p === '/api/idees' ? { 'Cf-Access-Jwt-Assertion': JETON_ACCESS } : {}) };
      const r = await fonction({ request: new Request(`${BASE}${p}`, { method: 'POST', headers: entetes, body: requete.postData() || '' }), env, waitUntil: () => {} });
      return route.fulfill({ status: r.status, contentType: 'application/json', body: await r.text() });
    }
    if (p.startsWith('/api/')) return route.fulfill({ status: 503, body: '' });
    if (p === '/play') p = '/play.html';
    const fichier = path.join(PUBLIC, p.endsWith('/') ? `${p}index.html` : p);
    if (!fichier.startsWith(PUBLIC) || !existsSync(fichier)) return route.fulfill({ status: 404, body: '' });
    return route.fulfill({ status: 200, contentType: TYPES[path.extname(fichier)] || 'application/octet-stream', body: await readFile(fichier) });
  });
  // Turnstile et services extérieurs : jamais appelés pendant ces essais.
  await contexte.route(/^https?:\/\/(?!jel\.test)/, (route) => route.abort());
  const page = await contexte.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  const a = {
    contexte, page, erreurs,
    async ouvrir(chemin = '/') {
      await page.goto(`${BASE}${chemin}`);
      if (sansStockage) { await page.waitForTimeout(1500); return; }
      await page.waitForFunction(() => {
        try { return !!JSON.parse(localStorage.getItem('fmg-profil') || '{}').etat; } catch { return false; }
      }, null, { timeout: 15000 });
      await page.waitForFunction(() => document.querySelector('.pastille-niveau')?.textContent !== '·', null, { timeout: 15000 });
      await page.waitForTimeout(300);
    },
    memoire: () => page.evaluate(() => JSON.parse(localStorage.getItem('fmg-invite-pseudo') || 'null')),
    poser: (valeur) => page.evaluate((v) => localStorage.setItem('fmg-invite-pseudo', JSON.stringify(v)), valeur),
    visible: () => page.evaluate(() => { const b = document.getElementById('invite-pseudo'); return !!b && !b.hidden; }),
    nouveauteVisible: () => page.evaluate(() => { const b = document.getElementById('nouveaute-banniere'); return !!b && !b.hidden; }),
    memoireNouveautes: () => page.evaluate(() => JSON.parse(localStorage.getItem('fmg-nouveautes') || 'null')),
    poserNouveautes: (valeur) => page.evaluate((v) => localStorage.setItem('fmg-nouveautes', JSON.stringify(v)), valeur),
    synchroniser: async () => { await page.evaluate(() => import('/profil.js').then((m) => m.synchroniser())); await page.waitForTimeout(300); },
    installerVisible: () => page.evaluate(() => { const b = document.getElementById('installer-banniere'); return !!b && !b.hidden; }),
    fenetreOuverte: () => page.evaluate(() => document.getElementById('invite-pseudo-fenetre')?.open === true),
    message: () => page.evaluate(() => document.querySelector('#invite-pseudo-fenetre .invite-message').textContent),
    profil: () => page.evaluate(() => JSON.parse(localStorage.getItem('fmg-profil') || '{}').etat),
    async capture(nom, options = {}) {
      if (!AVEC_CAPTURES) return;
      await mkdir(CAPTURES, { recursive: true });
      await page.screenshot({ path: path.join(CAPTURES, `${nom}.png`), ...options });
    },
  };
  return a;
}

// Troisième jour de visite : deux jours déjà comptés, le dernier avant aujourd'hui.
const DEUX_JOURS = { jours: 2, dernier: '2000-01-02' };
// Moment de la démonstration (ms de sa boucle de 6 s) : toutes ses animations figées à cet instant.
const figerDemo = (page, ms) => page.evaluate((t) => {
  for (const a of document.querySelector('#invite-pseudo-fenetre .invite-demo').getAnimations({ subtree: true })) { a.pause(); a.currentTime = t; }
}, ms);

try {
  // Un autre joueur a déjà pris « Lina ».
  const lina = await appelApi({ action: 'creer', jour: '2026-11-26' }, '192.0.2.50');
  const linaPseudo = await appelApi({ action: 'pseudo', jeton: lina.donnees.jeton, pseudo: 'Lina' }, '192.0.2.50');
  verifier(linaPseudo.statut === 200, 'préparation : un autre joueur s\'appelle « Lina »', linaPseudo);

  console.log('Jours de visite (téléphone 390 px, français)');
  const tel = await appareil();
  await tel.ouvrir('/');
  verifier(!(await tel.visible()), 'jour 1 : pas de bannière');
  verifier((await tel.memoire())?.jours === 1, 'jour 1 compté', await tel.memoire());
  await tel.ouvrir('/');
  verifier((await tel.memoire())?.jours === 1, 'deuxième visite du même jour : toujours 1 jour', await tel.memoire());
  await tel.poser({ jours: 1, dernier: '2000-01-01' });
  await tel.ouvrir('/');
  verifier((await tel.memoire())?.jours === 2 && !(await tel.visible()), 'jour 2 : pas encore de bannière', await tel.memoire());
  await tel.poser(DEUX_JOURS);
  await tel.ouvrir('/');
  verifier(await tel.visible(), 'jour 3 : la bannière « Choisis ton pseudo » apparaît');
  verifier((await tel.memoire())?.montree === true, 'jour 3 : sa place sera gardée à la visite suivante', await tel.memoire());
  verifier(await tel.page.evaluate(() => document.querySelector('#invite-pseudo .invite-avatar')?.classList.contains('avatar')), 'jour 3 : l\'avatar du joueur est dans la bannière');
  const titreBanniere = await tel.page.textContent('#invite-pseudo-banniere-titre');
  verifier(titreBanniere === textes['invitePseudo.titre'], 'texte de la bannière en français', titreBanniere);
  await tel.capture('1-banniere-telephone', { clip: { x: 0, y: 0, width: 390, height: 300 } });

  // Visite suivante : place gardée dès le chargement, à la hauteur de la vraie bannière.
  await tel.ouvrir('/');
  const charge = await tel.page.evaluate(() => window.etatAuChargement);
  const hauteurReelle = await tel.page.evaluate(() => document.getElementById('invite-pseudo').getBoundingClientRect().height);
  verifier(charge.invite && !charge.installer && !charge.visible, 'visite suivante : place gardée par le script de tête, avant les scripts', charge);
  verifier(Math.abs(charge.hauteur - hauteurReelle) < 0.5 && hauteurReelle >= 64, `place gardée = hauteur de la bannière (${hauteurReelle} px) : rien ne bouge`, { charge, hauteurReelle });
  verifier(await tel.page.evaluate(() => !document.documentElement.classList.contains('avec-invite-pseudo')), 'bannière montrée : la place gardée est rendue');

  console.log('Fenêtre');
  await tel.page.click('[data-invite="choisir"]');
  verifier(await tel.fenetreOuverte(), '« Choisir » ouvre la fenêtre');
  const actuel = await tel.page.textContent('.invite-actuel');
  const etatTel = await tel.profil();
  // Le numéro est écrit à la française (« Joueur 63 914 ») : on compare ses chiffres.
  const [avantNom, apresNom] = textes['invitePseudo.actuel'].split('{nom}');
  const nomActuel = actuel.startsWith(avantNom) && actuel.endsWith(apresNom) ? actuel.slice(avantNom.length, actuel.length - apresNom.length) : '';
  verifier(nomActuel.startsWith('Joueur ') && nomActuel.replace(/\D/g, '') === String(etatTel.numero), 'la fenêtre rappelle le nom actuel « Joueur <nombre> »', actuel);
  const animations = await tel.page.evaluate(() => document.querySelector('#invite-pseudo-fenetre .invite-demo').getAnimations({ subtree: true }).length);
  verifier(animations >= 6, 'démonstration animée (doigt, pastille, menu, 3 lignes)', animations);
  const liens = await tel.page.evaluate(() => [...document.querySelectorAll('[data-invite-lien]')].map((a) => a.getAttribute('href')));
  verifier(liens[0] === '/profil/#bloc-apparence' && liens[1] === '/profil/#bloc-badges' && liens[2] === '/classement/', 'raccourcis : avatar, badges, classement', liens);
  await tel.capture('2-fenetre-telephone');
  for (const [nom, ms] of [['3-demo-toucher', 1560], ['4-demo-menu', 2700], ['5-demo-classement', 4800]]) {
    await figerDemo(tel.page, ms);
    if (AVEC_CAPTURES) await tel.page.locator('#invite-pseudo-fenetre .invite-demo').screenshot({ path: path.join(CAPTURES, `${nom}.png`) });
  }
  await tel.page.click('#invite-pseudo-fenetre [data-invite="fermer"]');
  verifier(!(await tel.fenetreOuverte()) && await tel.visible(), 'fenêtre fermée sans valider : la bannière reste');

  await tel.page.click('[data-invite="choisir"]');
  await tel.page.fill('#invite-pseudo-champ', 'ab');
  await tel.page.click('#invite-pseudo-fenetre [type="submit"]');
  const courtAttendu = textes['profil.pseudo.erreur.longueur'].replace('{min}', R.PSEUDO_MIN).replace('{max}', R.PSEUDO_MAX);
  verifier(await tel.message() === courtAttendu, 'pseudo trop court : message', await tel.message());
  await tel.page.fill('#invite-pseudo-champ', 'Lina');
  await tel.page.click('#invite-pseudo-fenetre [type="submit"]');
  await tel.page.waitForFunction((envoi) => document.querySelector('#invite-pseudo-fenetre .invite-message').textContent !== envoi, textes['profil.envoi']);
  verifier(await tel.message() === textes['profil.pseudo.erreur.pris'], 'pseudo déjà pris : message du serveur', await tel.message());
  await tel.capture('6-erreur-telephone');
  await tel.page.fill('#invite-pseudo-champ', '  Capitaine  ');
  await tel.page.click('#invite-pseudo-fenetre [type="submit"]');
  await tel.page.waitForFunction(() => !document.querySelector('#invite-pseudo-fenetre .invite-reussi').hidden, null, { timeout: 10000 });
  const bienvenue = await tel.page.textContent('.invite-reussi-texte');
  verifier(bienvenue === textes['invitePseudo.bienvenue'].replace('{pseudo}', 'Capitaine'), 'pseudo accepté : « Bienvenue, Capitaine ! »', bienvenue);
  await tel.capture('7-bienvenue-telephone');
  await tel.page.waitForFunction(() => !document.getElementById('invite-pseudo-fenetre').open, null, { timeout: 5000 });
  const apres = await tel.page.evaluate(() => ({
    menu: !document.querySelector('.pastille-menu').hidden,
    nom: document.querySelector('.pastille-tete-nom').textContent,
    banniere: !document.getElementById('invite-pseudo').hidden,
  }));
  verifier(apres.menu && !apres.banniere, 'ensuite : fenêtre et bannière fermées, le menu de la pastille s\'ouvre', apres);
  verifier(apres.nom === 'Capitaine', 'le menu montre le nouveau pseudo', apres.nom);
  await tel.capture('8-menu-ouvert-telephone', { clip: { x: 0, y: 0, width: 390, height: 520 } });
  verifier((await tel.profil()).pseudo === 'Capitaine', 'pseudo enregistré dans le profil');
  await tel.poser({ ...(await tel.memoire()), jours: 9, dernier: '2000-01-03' });
  await tel.ouvrir('/');
  verifier(!(await tel.visible()) && (await tel.memoire())?.montree === false, 'avec un pseudo : plus de bannière ni de place gardée', await tel.memoire());
  verifier(!tel.erreurs.length, 'aucune erreur JavaScript', tel.erreurs);
  await tel.contexte.close();

  console.log('Croix : retour au bout de 3 jours');
  const croix = await appareil();
  await croix.ouvrir('/');
  await croix.poser(DEUX_JOURS);
  await croix.ouvrir('/');
  verifier(await croix.visible(), 'jour 3 : bannière');
  const avant = Date.now();
  await croix.page.click('[data-invite="masquer"]');
  const m = await croix.memoire();
  const attendu = avant + R.INVITE_PSEUDO_RAPPEL_JOURS * JOUR_MS;
  verifier(!(await croix.visible()) && Math.abs(m.masqueeJusqua - attendu) < 60000 && m.montree === false, `croix : cachée ${R.INVITE_PSEUDO_RAPPEL_JOURS} jours`, m);
  await croix.ouvrir('/');
  const chargeCroix = await croix.page.evaluate(() => window.etatAuChargement);
  verifier(!(await croix.visible()) && !chargeCroix.invite, 'même jour : toujours cachée, aucune place gardée', chargeCroix);
  await croix.poser({ ...m, masqueeJusqua: Date.now() + JOUR_MS });
  await croix.ouvrir('/');
  verifier(!(await croix.visible()), '2 jours après la croix : toujours cachée');
  await croix.poser({ ...m, masqueeJusqua: Date.now() - 1000 });
  await croix.ouvrir('/');
  verifier(await croix.visible(), '3 jours après la croix : elle revient');

  console.log('Autres pages');
  await croix.poser({ jours: 5, dernier: '2000-01-04' });
  await croix.ouvrir(`/jeux/${unJeu.id}/`);
  verifier(!(await croix.page.$('#invite-pseudo, .invite-banniere')), `page d'un jeu (${unJeu.id}) : pas de bannière`);
  verifier((await croix.memoire())?.jours === 6, 'page d\'un jeu : le jour de visite est compté', await croix.memoire());
  await croix.ouvrir(`/play?id=${unJeu.id}&lang=fr`);
  verifier(!(await croix.page.$('#invite-pseudo, .invite-banniere')), 'lanceur : pas de bannière');
  verifier(!croix.erreurs.length, 'aucune erreur JavaScript', croix.erreurs);
  await croix.contexte.close();

  console.log('Habitué (record de 3 jours de suite)');
  const habitue = await appareil();
  await habitue.ouvrir('/');
  verifier(!(await habitue.visible()), 'premier jour compté sur cet appareil : pas de bannière');
  await env.DB.prepare('UPDATE profils SET serie_record = 3 WHERE id = ?').bind((await habitue.profil()).id).run();
  await habitue.page.evaluate(() => import('/profil.js').then((m) => m.synchroniser()));
  await habitue.page.waitForTimeout(300);
  verifier(await habitue.visible(), 'record de 3 jours de suite (joueur d\'avant la bannière) : elle apparaît sans attendre');
  await habitue.contexte.close();

  console.log('Avec « Installer l\'appli » (iPhone imité)');
  const iphone = await appareil({ ua: IPHONE });
  await iphone.ouvrir('/');
  verifier(await iphone.installerVisible() && !(await iphone.visible()), 'jour 1 : « Installer l\'appli » seule');
  await iphone.poser(DEUX_JOURS);
  await iphone.ouvrir('/');
  verifier(await iphone.visible() && !(await iphone.installerVisible()), 'jour 3 : « Choisis ton pseudo » prend la place, une seule bannière');
  verifier((await iphone.page.evaluate(() => JSON.parse(localStorage.getItem('fmg-installer') || '{}'))).montree === true, '« Installer l\'appli » garde sa mémoire (elle attend)');
  await iphone.ouvrir('/');
  const chargeIphone = await iphone.page.evaluate(() => window.etatAuChargement);
  verifier(chargeIphone.invite && !chargeIphone.installer, 'visite suivante : seule la place du pseudo est gardée', chargeIphone);
  verifier(await iphone.visible() && !(await iphone.installerVisible()), 'visite suivante : toujours une seule bannière');
  await iphone.page.click('[data-invite="masquer"]');
  verifier(!(await iphone.installerVisible()), 'croix du pseudo : « Installer l\'appli » attend la visite suivante');
  await iphone.ouvrir('/');
  verifier(await iphone.installerVisible() && !(await iphone.visible()), 'visite suivante : « Installer l\'appli » revient');
  verifier(!iphone.erreurs.length, 'aucune erreur JavaScript', iphone.erreurs);
  await iphone.contexte.close();

  console.log('Allemand, 360 px');
  const de = await appareil({ largeur: 360, hauteur: 780, locale: 'de-DE' });
  await de.ouvrir('/de/');
  await de.poser(DEUX_JOURS);
  await de.ouvrir('/de/');
  const textesDe = JSON.parse(await readFile(path.join(PUBLIC, 'i18n', 'site', 'de.json'), 'utf8'));
  verifier(await de.visible() && await de.page.textContent('#invite-pseudo-banniere-titre') === textesDe['invitePseudo.titre'], 'bannière en allemand');
  const deborde = await de.page.evaluate(() => {
    const b = document.getElementById('invite-pseudo');
    return { page: document.documentElement.scrollWidth > innerWidth, banniere: b.scrollWidth > b.clientWidth };
  });
  verifier(!deborde.page && !deborde.banniere, 'rien ne déborde à 360 px', deborde);
  await de.capture('9-banniere-allemand-360', { clip: { x: 0, y: 0, width: 360, height: 300 } });
  await de.page.click('[data-invite="choisir"]');
  const debordeFenetre = await de.page.evaluate(() => {
    const f = document.getElementById('invite-pseudo-fenetre');
    return [...f.querySelectorAll('.invite-demo-ligne, .invite-raccourcis a, .invite-saisie')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent.trim());
  });
  verifier(!debordeFenetre.length, 'fenêtre à 360 px : textes entiers', debordeFenetre);
  await figerDemo(de.page, 2700);
  await de.capture('10-fenetre-allemand-360');
  verifier(!de.erreurs.length, 'aucune erreur JavaScript', de.erreurs);
  await de.contexte.close();

  console.log('Ordinateur, 1 280 px');
  const ordi = await appareil({ largeur: 1280, hauteur: 800 });
  await ordi.ouvrir('/');
  await ordi.poser(DEUX_JOURS);
  await ordi.ouvrir('/');
  verifier(await ordi.visible(), 'bannière sur ordinateur');
  await ordi.capture('11-banniere-ordinateur', { clip: { x: 0, y: 0, width: 1280, height: 330 } });
  await ordi.page.click('[data-invite="choisir"]');
  verifier(await ordi.page.evaluate(() => document.activeElement?.id === 'invite-pseudo-champ'), 'ordinateur : le curseur est dans le champ');
  await figerDemo(ordi.page, 2700);
  await ordi.capture('12-fenetre-ordinateur');
  await ordi.contexte.close();

  console.log('Mouvement réduit');
  const calme = await appareil({ mouvementReduit: true });
  await calme.ouvrir('/');
  await calme.poser(DEUX_JOURS);
  await calme.ouvrir('/');
  await calme.page.click('[data-invite="choisir"]');
  const fige = await calme.page.evaluate(() => {
    const demo = document.querySelector('#invite-pseudo-fenetre .invite-demo');
    return { animations: demo.getAnimations({ subtree: true }).length, menu: getComputedStyle(demo.querySelector('.invite-demo-menu')).opacity };
  });
  verifier(fige.animations === 0 && fige.menu === '1', 'démonstration figée, menu ouvert', fige);
  await calme.contexte.close();

  console.log('Stockage refusé');
  const refus = await appareil({ sansStockage: true });
  await refus.ouvrir('/');
  await refus.page.waitForTimeout(1500);
  verifier(!(await refus.visible()), 'pas de bannière (la croix ne pourrait pas être retenue)');
  verifier(!refus.erreurs.length, 'aucune erreur JavaScript', refus.erreurs);
  await refus.contexte.close();

  // ------------------------------------------------------------------------
  // Nouveautés (public/nouveautes.js) : annonce écrite dans /idees, envoyée avec
  // l'état du profil. Texte réel de la première annonce (podium réservé aux
  // joueurs avec un pseudo, 12 décembre 2026) : la hauteur de la bannière en dépend.
  console.log('Nouveautés : annonce du podium (téléphone 390 px, français)');
  const { controlerNouveaute, enregistrerNouveaute, oublierCache } = await import('../functions/_nouveautes.js');
  const ANNONCE = {
    fr: {
      titre: 'Podium : il te faut un pseudo',
      texte: 'Cette semaine, seuls les joueurs avec un pseudo monteront sur le podium. Choisis le tien avant dimanche soir !',
      details: 'À partir de cette semaine, seuls les joueurs qui ont choisi un pseudo montent sur les podiums de la semaine et du mois, et reçoivent une médaille au classement.\n\nSans pseudo, tu restes dans le classement des 100 meilleurs sous le nom « Joueur » suivi de ton numéro, mais sans médaille ni podium.\n\nChoisir ton pseudo est gratuit et ne prend que quelques secondes.',
    },
    en: {
      titre: 'Podium: you need a nickname',
      texte: 'This week, only players with a nickname will make the podium. Choose yours before Sunday night!',
      details: 'Starting this week, only players who have chosen a nickname make the weekly and monthly podiums and get a medal on the leaderboard.\n\nWithout a nickname, you stay in the top 100 as "Player" followed by your number, but with no medal and no podium.\n\nChoosing your nickname is free and only takes a few seconds.',
    },
    es: {
      titre: 'Podio: necesitas un apodo',
      texte: 'Esta semana, solo los jugadores con apodo subirán al podio. ¡Elige el tuyo antes del domingo por la noche!',
      details: 'A partir de esta semana, solo los jugadores que eligieron un apodo suben a los podios de la semana y del mes, y reciben una medalla en la clasificación.\n\nSin apodo, sigues en la clasificación de los 100 mejores con el nombre «Jugador» y tu número, pero sin medalla ni podio.\n\nElegir tu apodo es gratis y solo toma unos segundos.',
    },
    pt: {
      titre: 'Pódio: você precisa de um apelido',
      texte: 'Nesta semana, só os jogadores com apelido vão subir ao pódio. Escolha o seu até domingo à noite!',
      details: 'A partir desta semana, só os jogadores que escolheram um apelido sobem aos pódios da semana e do mês e ganham uma medalha no ranking.\n\nSem apelido, você continua no ranking dos 100 melhores com o nome "Jogador" e o seu número, mas sem medalha nem pódio.\n\nEscolher seu apelido é grátis e leva só alguns segundos.',
    },
    de: {
      titre: 'Siegertreppchen nur mit Spielernamen',
      texte: 'Diese Woche kommen nur Spieler mit Spielernamen aufs Siegertreppchen. Wähle deinen bis Sonntagabend!',
      details: 'Ab dieser Woche kommen nur Spieler mit eigenem Spielernamen aufs Siegertreppchen der Woche und des Monats und bekommen eine Medaille in der Rangliste.\n\nOhne Spielernamen bleibst du als „Spieler“ mit deiner Nummer in der Rangliste der besten 100, aber ohne Medaille und ohne Siegertreppchen.\n\nDeinen Spielernamen zu wählen ist kostenlos und dauert nur ein paar Sekunden.',
    },
  };
  const PARDEFAUT = { textes: ANNONCE, cible: 'sans-pseudo', action: 'pseudo', rappel: 3, active: true };
  verifier(!controlerNouveaute({ ...PARDEFAUT, debut: 1, fin: 2 }).erreur, 'annonce réelle acceptée par /idees (5 langues, longueurs)', controlerNouveaute({ ...PARDEFAUT, debut: 1, fin: 2 }).erreur);
  // Écrite comme par /idees (contrôle puis enregistrement), commencée il y a une minute.
  async function ecrireNouveaute(champs = {}) {
    const c = controlerNouveaute({ ...PARDEFAUT, debut: Date.now() - 60000, fin: Date.now() + 7 * JOUR_MS, ...champs });
    if (c.erreur) throw new Error(c.erreur);
    return enregistrerNouveaute(env, c.nouveaute);
  }
  const activer = async (id, oui) => {
    await env.DB.prepare('UPDATE nouveautes SET active = ? WHERE id = ?').bind(oui ? 1 : 0, id).run();
    oublierCache();
  };
  const vueNouveaute = (page) => page.evaluate(() => {
    const b = document.getElementById('nouveaute-banniere');
    const action = b.querySelector('[data-nouveaute="action"]');
    return {
      id: b.dataset.id, titre: b.querySelector('.nouveaute-titre').textContent, texte: b.querySelector('.nouveaute-texte').textContent,
      action: action.hidden ? null : action.textContent, lien: action.getAttribute('href'),
      plus: !b.querySelector('[data-nouveaute="plus"]').hidden, encart: document.documentElement.dataset.encart || null,
    };
  });
  const hauteurNouveaute = (page) => page.evaluate(() => document.getElementById('nouveaute-banniere').getBoundingClientRect().height);
  const debordements = (page, selecteur) => page.evaluate((s) => {
    const boite = document.querySelector(s);
    return {
      page: document.documentElement.scrollWidth > innerWidth,
      elements: [boite, ...boite.querySelectorAll('*')].filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map((e) => e.className || e.tagName),
    };
  }, selecteur);

  const n1 = await ecrireNouveaute();
  const nv = await appareil();
  await nv.ouvrir('/');
  verifier((await nv.profil()).nouveautes?.some((n) => n.id === n1), 'l\'annonce arrive avec l\'état du profil', (await nv.profil()).nouveautes);
  verifier(!(await nv.nouveauteVisible()), 'toute première visite : pas d\'annonce');
  await nv.poser({ jours: 1, dernier: '2000-01-01' });
  await nv.ouvrir('/');
  const vue = await vueNouveaute(nv.page);
  verifier(await nv.nouveauteVisible() && !(await nv.visible()) && !(await nv.installerVisible()), `jour ${R.NOUVEAUTES_JOURS_VISITE} : l'annonce apparaît, seule`);
  verifier(vue.titre === ANNONCE.fr.titre && vue.texte === ANNONCE.fr.texte, 'titre et phrase en français', vue);
  verifier(vue.action === textes['nouveautes.action.pseudo'] && vue.plus, 'boutons « Choisir mon pseudo » et « En savoir plus »', vue);
  verifier(vue.encart === 'nouveaute', 'encart de la visite pris par l\'annonce', vue.encart);
  const memNv = await nv.memoireNouveautes();
  verifier(memNv?.montree === n1 && memNv.hauteur > 0 && memNv.largeur === 390, 'hauteur notée pour la visite suivante', memNv);
  await nv.capture('13-nouveaute-telephone', { clip: { x: 0, y: 0, width: 390, height: 320 } });

  await nv.ouvrir('/');
  const chargeNv = await nv.page.evaluate(() => window.etatAuChargement);
  const hauteurNv = await hauteurNouveaute(nv.page);
  verifier(chargeNv.nouveaute && !chargeNv.invite && !chargeNv.installer, 'visite suivante : place de l\'annonce gardée par le script de tête', chargeNv);
  verifier(Math.abs(chargeNv.hauteurNouveaute - hauteurNv) < 1 && hauteurNv >= 64, `place gardée = hauteur de l'annonce (${hauteurNv} px) : rien ne bouge`, { chargeNv, hauteurNv });
  verifier(await nv.page.evaluate(() => !document.documentElement.classList.contains('avec-nouveaute')), 'annonce montrée : la place gardée est rendue');

  await nv.page.click('#nouveaute-banniere [data-nouveaute="plus"]');
  const fen = await nv.page.evaluate(() => ({
    ouverte: document.getElementById('nouveaute-fenetre').open,
    paragraphes: document.querySelectorAll('#nouveaute-fenetre .nouveaute-details p').length,
    action: !document.querySelector('#nouveaute-fenetre [data-nouveaute="action"]').hidden,
  }));
  verifier(fen.ouverte && fen.paragraphes === 3 && fen.action, '« En savoir plus » : texte complet (3 paragraphes) et bouton d\'action', fen);
  await nv.capture('14-nouveaute-fenetre-telephone');
  await nv.page.click('#nouveaute-fenetre [data-nouveaute="fermer"]');
  verifier(!(await nv.page.evaluate(() => document.getElementById('nouveaute-fenetre').open)) && await nv.nouveauteVisible(), 'fenêtre fermée : l\'annonce reste');

  // Troisième jour : « Choisis ton pseudo » pourrait apparaître, l'annonce passe devant.
  await nv.poser(DEUX_JOURS);
  await nv.ouvrir('/');
  verifier(await nv.nouveauteVisible() && !(await nv.visible()), 'jour 3 : l\'annonce passe devant « Choisis ton pseudo »');
  const avantCroixNv = Date.now();
  await nv.page.click('#nouveaute-banniere [data-nouveaute="masquer"]');
  const memCroix = await nv.memoireNouveautes();
  const attenduNv = avantCroixNv + 3 * JOUR_MS;
  verifier(!(await nv.nouveauteVisible()) && Math.abs(memCroix.masquees?.[n1] - attenduNv) < 60000 && memCroix.montree === null, 'croix : annonce cachée 3 jours (réglage « rappel »)', memCroix);
  verifier(!(await nv.visible()) && !(await nv.installerVisible()), 'croix : pas d\'autre bannière pendant cette visite');
  await nv.ouvrir('/');
  const chargeCroixNv = await nv.page.evaluate(() => window.etatAuChargement);
  verifier(!chargeCroixNv.nouveaute && !(await nv.nouveauteVisible()) && await nv.visible(), 'visite suivante : « Choisis ton pseudo » à son tour', chargeCroixNv);
  await nv.poserNouveautes({ ...memCroix, masquees: { [n1]: Date.now() + JOUR_MS } });
  await nv.ouvrir('/');
  verifier(!(await nv.nouveauteVisible()), '2 jours après la croix : annonce toujours cachée');
  await nv.poserNouveautes({ ...memCroix, masquees: { [n1]: Date.now() - 1000 } });
  await nv.ouvrir('/');
  verifier(await nv.nouveauteVisible() && !(await nv.visible()), '3 jours après la croix : l\'annonce revient (avant « Choisis ton pseudo »)');
  verifier(await nv.page.evaluate(() => !document.documentElement.classList.contains('avec-invite-pseudo')) && (await nv.memoire())?.montree === false,
    'la place gardée pour « Choisis ton pseudo » est rendue', await nv.memoire());

  // Bouton « Choisir mon pseudo » : la fenêtre du pseudo de l'accueil, sans changer de page.
  await nv.page.click('#nouveaute-banniere [data-nouveaute="action"]');
  verifier(await nv.fenetreOuverte() && nv.page.url() === `${BASE}/`, '« Choisir mon pseudo » ouvre la fenêtre du pseudo, sur l\'accueil');
  await nv.page.fill('#invite-pseudo-champ', 'Etoile');
  await nv.page.click('#invite-pseudo-fenetre [type="submit"]');
  await nv.page.waitForFunction(() => !document.querySelector('#invite-pseudo-fenetre .invite-reussi').hidden, null, { timeout: 10000 });
  await nv.page.waitForFunction(() => !document.getElementById('invite-pseudo-fenetre').open, null, { timeout: 5000 });
  verifier(!(await nv.nouveauteVisible()) && !(await nv.visible()), 'pseudo choisi : l\'annonce « sans pseudo » disparaît');
  await nv.ouvrir('/');
  const chargePseudoNv = await nv.page.evaluate(() => window.etatAuChargement);
  verifier(!(await nv.nouveauteVisible()) && !chargePseudoNv.nouveaute && !chargePseudoNv.invite, 'visite suivante : ni annonce ni place gardée', chargePseudoNv);

  // Annonce pour les joueurs avec un pseudo, bouton vers une page : le toucher vaut lecture.
  const n2 = await ecrireNouveaute({ cible: 'avec-pseudo', action: 'classement', rappel: 0, textes: { fr: { titre: 'Classement des étoiles', texte: 'Chaque jeu a maintenant son classement des étoiles.' } } });
  await nv.synchroniser();
  const vue2 = await vueNouveaute(nv.page);
  verifier(await nv.nouveauteVisible() && vue2.id === String(n2) && vue2.lien === '/classement/' && !vue2.plus, 'annonce « avec pseudo » : montrée, bouton vers le classement, sans « En savoir plus »', vue2);
  await Promise.all([nv.page.waitForURL(`${BASE}/classement/`), nv.page.click('#nouveaute-banniere [data-nouveaute="action"]')]);
  verifier((await nv.memoireNouveautes())?.masquees?.[n2] === -1, 'bouton vers une page touché : annonce lue pour toujours', await nv.memoireNouveautes());
  await nv.ouvrir('/');
  verifier(!(await nv.nouveauteVisible()), 'retour à l\'accueil : l\'annonce lue ne revient pas');
  verifier(!nv.erreurs.length, 'aucune erreur JavaScript', nv.erreurs);
  await nv.contexte.close();

  console.log('Nouveautés : annonce arrivée pendant une visite');
  await activer(n1, false);
  const dim = await appareil();
  await dim.ouvrir('/');
  await dim.poser(DEUX_JOURS);
  await dim.ouvrir('/');
  verifier(await dim.visible() && !(await dim.nouveauteVisible()), 'sans annonce : « Choisis ton pseudo »');
  await activer(n1, true);
  await dim.synchroniser();
  verifier((await dim.profil()).nouveautes?.some((n) => n.id === n1), 'annonce reçue au passage suivant du serveur');
  verifier(await dim.visible() && !(await dim.nouveauteVisible()) && (await vueNouveaute(dim.page)).encart === 'invite', 'pendant cette visite : « Choisis ton pseudo » garde la place (rien ne saute)');
  await dim.ouvrir('/');
  verifier(await dim.nouveauteVisible() && !(await dim.visible()), 'visite suivante : l\'annonce passe devant');
  verifier((await vueNouveaute(dim.page)).id === String(n1), 'l\'annonce « avec pseudo », plus récente, n\'est pas montrée à un joueur sans pseudo');
  await dim.ouvrir('/');
  const chargeDim = await dim.page.evaluate(() => window.etatAuChargement);
  verifier(chargeDim.nouveaute && !chargeDim.invite, 'visite suivante : seule la place de l\'annonce est gardée', chargeDim);
  verifier(!dim.erreurs.length, 'aucune erreur JavaScript', dim.erreurs);
  await dim.contexte.close();

  console.log('Nouveautés : avec « Installer l\'appli » (iPhone imité)');
  const iphNv = await appareil({ ua: IPHONE });
  await iphNv.ouvrir('/');
  verifier(await iphNv.installerVisible() && !(await iphNv.nouveauteVisible()), 'toute première visite : « Installer l\'appli » seule');
  await iphNv.poser({ jours: 1, dernier: '2000-01-01' });
  await iphNv.ouvrir('/');
  verifier(await iphNv.nouveauteVisible() && !(await iphNv.installerVisible()), 'jour 2 : l\'annonce passe devant « Installer l\'appli »');
  verifier(await iphNv.page.evaluate(() => !document.documentElement.classList.contains('avec-installer')), 'la place gardée pour « Installer l\'appli » est rendue');
  await iphNv.page.click('#nouveaute-banniere [data-nouveaute="masquer"]');
  verifier(!(await iphNv.installerVisible()), 'croix de l\'annonce : « Installer l\'appli » attend la visite suivante');
  await iphNv.ouvrir('/');
  verifier(await iphNv.installerVisible() && !(await iphNv.nouveauteVisible()), 'visite suivante : « Installer l\'appli » revient');
  verifier(!iphNv.erreurs.length, 'aucune erreur JavaScript', iphNv.erreurs);
  await iphNv.contexte.close();

  console.log('Nouveautés : allemand, 360 px');
  const deNv = await appareil({ largeur: 360, hauteur: 780, locale: 'de-DE' });
  await deNv.ouvrir('/de/');
  await deNv.poser({ jours: 1, dernier: '2000-01-01' });
  await deNv.ouvrir('/de/');
  const vueDe = await vueNouveaute(deNv.page);
  verifier(await deNv.nouveauteVisible() && vueDe.titre === ANNONCE.de.titre && vueDe.action === textesDe['nouveautes.action.pseudo'], 'annonce en allemand', vueDe);
  const debordeDe = await debordements(deNv.page, '#nouveaute-banniere');
  verifier(!debordeDe.page && !debordeDe.elements.length, 'rien ne déborde à 360 px', debordeDe);
  console.log(`    hauteur de l'annonce : ${await hauteurNouveaute(deNv.page)} px (360 px, allemand), ${hauteurNv} px (390 px, français)`);
  await deNv.capture('15-nouveaute-allemand-360', { clip: { x: 0, y: 0, width: 360, height: 340 } });
  await deNv.page.click('#nouveaute-banniere [data-nouveaute="plus"]');
  const debordeFenDe = await debordements(deNv.page, '#nouveaute-fenetre');
  verifier(!debordeFenDe.elements.length, 'fenêtre « En savoir plus » à 360 px : textes entiers', debordeFenDe);
  await deNv.capture('16-nouveaute-fenetre-allemand-360');
  await deNv.page.click('#nouveaute-fenetre [data-nouveaute="fermer"]');
  await deNv.ouvrir('/de/');
  const chargeDe = await deNv.page.evaluate(() => window.etatAuChargement);
  const hauteurDe = await hauteurNouveaute(deNv.page);
  verifier(chargeDe.nouveaute && Math.abs(chargeDe.hauteurNouveaute - hauteurDe) < 1, `visite suivante : place gardée à la hauteur de l'annonce (${hauteurDe} px)`, { chargeDe, hauteurDe });
  verifier(!deNv.erreurs.length, 'aucune erreur JavaScript', deNv.erreurs);
  await deNv.contexte.close();

  console.log('Nouveautés : ordinateur 1 280 px, page d\'un jeu');
  const ordiNv = await appareil({ largeur: 1280, hauteur: 800 });
  await ordiNv.ouvrir('/');
  await ordiNv.poser({ jours: 1, dernier: '2000-01-01' });
  await ordiNv.ouvrir('/');
  verifier(await ordiNv.nouveauteVisible(), 'annonce sur ordinateur');
  const debordeOrdi = await debordements(ordiNv.page, '#nouveaute-banniere');
  verifier(!debordeOrdi.page && !debordeOrdi.elements.length, 'rien ne déborde', debordeOrdi);
  await ordiNv.capture('17-nouveaute-ordinateur', { clip: { x: 0, y: 0, width: 1280, height: 330 } });
  await ordiNv.ouvrir(`/jeux/${unJeu.id}/`);
  verifier(!(await ordiNv.page.$('#nouveaute-banniere')), `page d'un jeu (${unJeu.id}) : pas d'annonce`);
  verifier(!ordiNv.erreurs.length, 'aucune erreur JavaScript', ordiNv.erreurs);
  await ordiNv.contexte.close();

  console.log('Nouveautés : stockage refusé');
  const refusNv = await appareil({ sansStockage: true });
  await refusNv.ouvrir('/');
  await refusNv.page.waitForTimeout(1500);
  verifier(!(await refusNv.nouveauteVisible()), 'pas d\'annonce (la croix ne pourrait pas être retenue)');
  verifier(!refusNv.erreurs.length, 'aucune erreur JavaScript', refusNv.erreurs);
  await refusNv.contexte.close();

  console.log('Nouveautés : langue sans texte, sans bouton');
  await activer(n1, false);
  await activer(n2, false);
  const n3 = await ecrireNouveaute({ cible: 'tous', action: 'aucune', textes: { fr: { titre: 'Nouveaux jeux', texte: 'Trois nouveaux jeux cette semaine.' }, en: { titre: 'New games', texte: 'Three new games this week.' } } });
  const esNv = await appareil({ locale: 'es-ES' });
  await esNv.ouvrir('/es/');
  await esNv.poser({ jours: 1, dernier: '2000-01-01' });
  await esNv.ouvrir('/es/');
  const vueEs = await vueNouveaute(esNv.page);
  verifier(await esNv.nouveauteVisible() && vueEs.id === String(n3) && vueEs.titre === 'New games' && vueEs.action === null && !vueEs.plus, 'page en espagnol sans texte espagnol : l\'anglais, ni bouton ni « En savoir plus »', vueEs);
  verifier(!esNv.erreurs.length, 'aucune erreur JavaScript', esNv.erreurs);
  await esNv.contexte.close();
  await activer(n3, false);

  // Boutons ajoutés le 17 décembre 2026 (annonces des fêtes, functions/_nouveautes-preparees.js).
  console.log('Nouveautés : boutons « Jeux multijoueur », « Mon code de sauvegarde », « Proposer un jeu »');
  const bt = await appareil();
  await bt.ouvrir('/');
  await bt.poser({ jours: 1, dernier: '2000-01-01' });
  const n4 = await ecrireNouveaute({ cible: 'tous', action: 'multijoueur', textes: { fr: { titre: 'Joue en famille', texte: 'Des jeux à plusieurs, chacun sur son téléphone.' } } });
  await bt.synchroniser();
  await bt.ouvrir('/');
  const vue4 = await vueNouveaute(bt.page);
  verifier(await bt.nouveauteVisible() && vue4.id === String(n4) && vue4.lien === '/#multijoueur' && vue4.action === textes['nouveautes.action.multijoueur'],
    '« Jeux multijoueur » : lien vers la rubrique Multijoueur de l\'accueil', vue4);
  await bt.page.click('#nouveaute-banniere [data-nouveaute="action"]');
  const choisie = await bt.page.waitForFunction(() => document.querySelector('[data-cle="collection:multi"]')?.getAttribute('aria-pressed') === 'true', null, { timeout: 5000 }).then(() => true, () => false);
  await bt.page.waitForTimeout(1000); // défilement doux jusqu'aux jeux
  const vueMulti = () => bt.page.evaluate(() => ({
    cartes: document.querySelectorAll('#grille > *').length,
    multi: document.querySelectorAll('#grille .badge-multi').length,
    ancre: location.hash, chemin: location.pathname,
    haut: Math.round(document.getElementById('resultats').getBoundingClientRect().top),
    banniere: !document.getElementById('nouveaute-banniere').hidden,
  }));
  const apresMulti = await vueMulti();
  verifier(choisie && apresMulti.cartes > 0 && apresMulti.multi === apresMulti.cartes && apresMulti.ancre === '' && apresMulti.chemin === '/'
    && apresMulti.haut < 844 * 0.7 && !apresMulti.banniere,
  'toucher : rubrique Multijoueur choisie, jeux à l\'écran, ancre retirée, bannière fermée', apresMulti);
  verifier((await bt.memoireNouveautes())?.masquees?.[n4] === -1, '« Jeux multijoueur » touché : annonce lue pour toujours', await bt.memoireNouveautes());
  await bt.capture('20-nouveaute-multijoueur');
  await bt.ouvrir('/#multijoueur');
  await bt.page.waitForTimeout(800);
  const arrivee = await vueMulti();
  verifier(arrivee.cartes > 0 && arrivee.multi === arrivee.cartes && arrivee.ancre === '', 'arrivée par /#multijoueur : rubrique Multijoueur choisie', arrivee);
  await activer(n4, false);

  const n5 = await ecrireNouveaute({ cible: 'tous', action: 'code', textes: { fr: { titre: 'Nouveau téléphone ?', texte: 'Garde ta progression avec ton code de sauvegarde.' } } });
  await bt.synchroniser();
  await bt.ouvrir('/');
  const vue5 = await vueNouveaute(bt.page);
  verifier(await bt.nouveauteVisible() && vue5.id === String(n5) && vue5.lien === '/profil/#bloc-code' && vue5.action === textes['nouveautes.action.code'],
    '« Mon code de sauvegarde » : lien vers le bloc du code du profil', vue5);
  await Promise.all([bt.page.waitForURL(`${BASE}/profil/#bloc-code`), bt.page.click('#nouveaute-banniere [data-nouveaute="action"]')]);
  const blocOuvert = await bt.page.waitForFunction(() => document.getElementById('bloc-code')?.open === true, null, { timeout: 5000 }).then(() => true, () => false);
  verifier(blocOuvert, 'toucher : le profil s\'ouvre sur le bloc « Code de sauvegarde », déplié');
  await activer(n5, false);

  const n6 = await ecrireNouveaute({ cible: 'tous', action: 'proposer',
    textes: { fr: { titre: 'Ton idée peut devenir un jeu', texte: 'Raconte-nous ton idée.' }, de: { titre: 'Deine Idee', texte: 'Erzähl uns deine Idee.' } } });
  await bt.synchroniser();
  await bt.ouvrir('/');
  const vue6 = await vueNouveaute(bt.page);
  verifier(await bt.nouveauteVisible() && vue6.id === String(n6) && vue6.lien === '/proposer/' && vue6.action === textes['nouveautes.action.proposer'],
    '« Proposer un jeu » : lien vers le formulaire de demandes', vue6);
  await bt.ouvrir('/de/');
  const vue6de = await vueNouveaute(bt.page);
  verifier(vue6de.lien === '/de/vorschlagen/' && vue6de.action === textesDe['nouveautes.action.proposer'], 'en allemand : formulaire allemand, bouton traduit', vue6de);
  await Promise.all([bt.page.waitForURL(`${BASE}/de/vorschlagen/`), bt.page.click('#nouveaute-banniere [data-nouveaute="action"]')]);
  verifier((await bt.memoireNouveautes())?.masquees?.[n6] === -1, '« Proposer un jeu » touché : annonce lue pour toujours');
  verifier(!bt.erreurs.length, 'aucune erreur JavaScript', bt.erreurs);
  await bt.contexte.close();
  await activer(n6, false);

  // ------------------------------------------------------------------------
  // Onglet « Nouveautés » de /idees, comme le propriétaire le remplira : la vraie
  // annonce dans les 5 langues, fin « lundi 14 décembre 2099 01:00 » à l'heure de Paris (date fixe dans
  // l'avenir et en hiver : le formulaire refuse une fin passée).
  console.log('Onglet « Nouveautés » de /idees (heure de Paris)');
  const admin = await appareil({ largeur: 1280, hauteur: 900, fuseau: 'Europe/Paris' });
  await admin.page.goto(`${BASE}/idees/#nouveautes`);
  await admin.page.waitForFunction(() => /annonce/.test(document.getElementById('nouveautes-resume').textContent), null, { timeout: 15000 });
  const resumeAdmin = await admin.page.textContent('#nouveautes-resume');
  verifier(/^\d+ annonces? · \d+ en cours$/.test(resumeAdmin), 'liste des annonces chargée', resumeAdmin);
  const annoncesAvant = (await env.DB.prepare('SELECT COUNT(*) AS n FROM nouveautes').first()).n;
  await admin.page.click('#nouveautes-ajouter');
  const boutonsAdmin = await admin.page.$$eval('#nouveaute-action option', (os) => os.map((o) => o.value));
  verifier(['code', 'multijoueur', 'proposer'].every((v) => boutonsAdmin.includes(v)) && boutonsAdmin.every((v) => R.NOUVEAUTES_ACTIONS.includes(v)),
    'menu « Bouton » : « Mon code de sauvegarde », « Jeux multijoueur », « Proposer un jeu » proposés, rien d\'inconnu du serveur', boutonsAdmin);
  for (const [i, lang] of ['fr', 'en', 'es', 'pt', 'de'].entries()) {
    if (lang !== 'fr') await admin.page.click(`#nouveaute-langues > details:nth-child(${i + 1}) > summary`);
    for (const champ of ['titre', 'texte', 'details']) await admin.page.fill(`#nouveaute-${lang}-${champ}`, ANNONCE[lang][champ]);
  }
  verifier(await admin.page.textContent('#nouveaute-apercu-titre') === ANNONCE.fr.titre, 'aperçu du titre pendant la saisie');
  await admin.page.selectOption('#nouveaute-cible', 'sans-pseudo');
  await admin.page.selectOption('#nouveaute-action', 'pseudo');
  await admin.page.fill('#nouveaute-fin', '2099-12-14T01:00');
  await admin.capture('18-idees-formulaire');
  await admin.page.click('#nouveaute-enregistrer');
  await admin.page.waitForFunction(() => /enregistrée/.test(document.getElementById('nouveautes-message').textContent), null, { timeout: 10000 });
  const idAdmin = Number((await admin.page.textContent('#nouveautes-message')).match(/n° (\d+)/)?.[1]);
  const lireAnnonce = () => env.DB.prepare('SELECT * FROM nouveautes WHERE id = ?').bind(idAdmin).first();
  let ligneAdmin = await lireAnnonce();
  const finLundi = Date.UTC(2099, 11, 14, 0, 0);
  verifier(ligneAdmin?.fin === finLundi, 'fin « 14/12/2099 01:00 » à Paris = lundi 14 décembre 00:00 UTC (heure d\'hiver)', { fin: ligneAdmin?.fin, attendu: finLundi });
  verifier(ligneAdmin && Math.abs(ligneAdmin.debut - Date.now()) < 120000, 'début : maintenant (champ pré-rempli)', ligneAdmin?.debut);
  const textesAdmin = ligneAdmin ? JSON.parse(ligneAdmin.textes) : {};
  const identiques = Object.keys(ANNONCE).every((l) => ['titre', 'texte', 'details'].every((c) => textesAdmin[l]?.[c] === ANNONCE[l][c]));
  verifier(identiques && ligneAdmin.cible === 'sans-pseudo' && ligneAdmin.action === 'pseudo' && ligneAdmin.rappel_jours === 3 && ligneAdmin.active === 1,
    'enregistrée telle quelle : 5 langues (paragraphes gardés), joueurs sans pseudo, « Choisir mon pseudo », retour 3 jours', ligneAdmin);
  const carteAdmin = () => admin.page.locator('#nouveautes-liste article', { has: admin.page.locator('.demande-tete span', { hasText: new RegExp(`^n° ${idAdmin}$`) }) });
  const statutAttendu = Date.now() < finLundi ? 'en-cours' : 'terminee';
  verifier(await carteAdmin().locator(`.nouveaute-statut.${statutAttendu}`).count() === 1 && await carteAdmin().locator('h2').textContent() === ANNONCE.fr.titre,
    `carte de l'annonce : « ${statutAttendu === 'en-cours' ? 'En cours' : 'Terminée'} », titre français`);
  await admin.capture('19-idees-liste');

  await carteAdmin().getByRole('button', { name: 'Modifier' }).click();
  const formAdmin = await admin.page.evaluate(() => ({
    fin: document.getElementById('nouveaute-fin').value, cible: document.getElementById('nouveaute-cible').value,
    de: document.getElementById('nouveaute-de-titre').value, details: document.getElementById('nouveaute-fr-details').value,
  }));
  verifier(formAdmin.fin === '2099-12-14T01:00' && formAdmin.cible === 'sans-pseudo' && formAdmin.de === ANNONCE.de.titre && formAdmin.details === ANNONCE.fr.details,
    '« Modifier » : formulaire rempli (fin à l\'heure de Paris, allemand, texte complet)', formAdmin);
  await admin.page.fill('#nouveaute-rappel', '5');
  await admin.page.click('#nouveaute-enregistrer');
  await admin.page.waitForFunction(() => /enregistrée/.test(document.getElementById('nouveautes-message').textContent) && document.getElementById('nouveaute-form').hidden, null, { timeout: 10000 });
  ligneAdmin = await lireAnnonce();
  const nombreAnnonces = (await env.DB.prepare('SELECT COUNT(*) AS n FROM nouveautes').first()).n;
  verifier(ligneAdmin?.rappel_jours === 5 && ligneAdmin.fin === finLundi && nombreAnnonces === annoncesAvant + 1, 'modification enregistrée sur la même annonce (pas de doublon)', { rappel: ligneAdmin?.rappel_jours, nombreAnnonces });
  await carteAdmin().getByRole('button', { name: 'Retirer' }).click();
  await carteAdmin().locator('.nouveaute-statut.retiree').waitFor({ timeout: 10000 });
  verifier((await lireAnnonce())?.active === 0 && await carteAdmin().getByRole('button', { name: 'Activer' }).count() === 1, '« Retirer » : annonce retirée, bouton « Activer »');
  admin.page.once('dialog', (d) => d.accept());
  await carteAdmin().getByRole('button', { name: 'Effacer' }).click();
  await carteAdmin().waitFor({ state: 'detached', timeout: 10000 });
  verifier(!(await lireAnnonce()), '« Effacer » (après confirmation) : annonce effacée');
  await admin.page.click('#onglet-idee');
  verifier(await admin.page.isVisible('#formulaire'), 'onglet « Proposer une idée » toujours utilisable');
  await admin.page.click('#onglet-demande');
  verifier(await admin.page.isVisible('#formulaire-demande'), 'onglet « Modifier un jeu » toujours utilisable');
  verifier(!admin.erreurs.length, 'aucune erreur JavaScript', admin.erreurs);
  await admin.contexte.close();

  // ------------------------------------------------------------------------
  // Médailles : seulement aux joueurs avec un pseudo (classement de la semaine,
  // classement des étoiles d'un jeu) ; « Joueur <nombre> » garde son rang.
  console.log('Classements : médailles aux joueurs avec un pseudo');
  const jourUtc = new Date().toISOString().slice(0, 10);
  const jeuEtoiles = JSON.parse(CATALOGUE).games.find((j) => j.etoiles > 0 && !j.sans_fin && existsSync(path.join(PUBLIC, 'jeux', j.id, 'index.html')));
  const classes = [[9001, null, 900], [9002, 'Alpha', 800], [9003, null, 700], [9004, 'Bravo', 600], [9005, 'Charlie', 500], [9006, 'Delta', 400]];
  const ilYa = Date.now() - 3600000;
  for (const [i, [id, pseudo, points]] of classes.entries()) {
    await env.DB.prepare('INSERT INTO profils (id, numero, pseudo, pseudo_norm, xp, niveau, cree_le, vu_le, sync_le) VALUES (?, ?, ?, ?, ?, 5, ?, ?, ?)')
      .bind(id, id, pseudo, pseudo ? pseudo.toLowerCase() : null, R.seuilNiveau(5), ilYa, ilYa, ilYa).run();
    await env.DB.prepare('INSERT INTO profils_gains (profil, jour, xp) VALUES (?, ?, ?)').bind(id, jourUtc, points).run();
    await env.DB.prepare('INSERT INTO profils_jeux (profil, jeu, secondes, premiere, derniere, termine, etoiles, etoiles_max, etoiles_le) VALUES (?, ?, 600, ?, ?, ?, ?, ?, ?)')
      .bind(id, jeuEtoiles.id, ilYa, ilYa, ilYa, jeuEtoiles.etoiles - i, jeuEtoiles.etoiles, ilYa + i).run();
  }
  const ATTENDU = ['', 'or', '', 'argent', 'bronze', ''];
  const medaillesVues = (page, liste) => page.evaluate((s) => [...document.querySelectorAll(`${s} > li`)].slice(0, 6)
    .map((li) => (li.className.match(/medaille-(\w+)/) || [])[1] || ''), liste);
  const cls = await appareil();
  await cls.ouvrir('/');
  await cls.page.goto(`${BASE}/classement/`);
  await cls.page.waitForFunction(() => document.querySelectorAll('#classement-liste > li').length >= 6, null, { timeout: 15000 });
  const vuesGeneral = await medaillesVues(cls.page, '#classement-liste');
  verifier(JSON.stringify(vuesGeneral) === JSON.stringify(ATTENDU), 'classement de la semaine : 1er et 3e sans pseudo à leur rang, sans médaille ; or, argent, bronze aux joueurs avec un pseudo', vuesGeneral);
  verifier(await cls.page.isVisible('#classement-pseudo') && await cls.page.isVisible('.classement-regle'), 'règle affichée, rappel « Choisir mon pseudo » pour ce joueur sans pseudo');
  if (AVEC_CAPTURES) {
    // Joueur hors du top : sa position d'abord, la liste s'ouvre en la touchant.
    if (await cls.page.isHidden('#classement-liste')) await cls.page.click('#classement-moi');
    await cls.page.evaluate(() => { const c = document.getElementById('consentement'); if (c) c.hidden = true; }); // bandeau des cookies, pour l'image
    await mkdir(CAPTURES, { recursive: true });
    await cls.page.locator('#classement-liste').screenshot({ path: path.join(CAPTURES, '20-classement-medailles.png') });
  }
  await Promise.all([cls.page.waitForURL(`${BASE}/profil/#pseudo`), cls.page.click('#classement-pseudo a')]);
  await cls.page.waitForFunction(() => !document.getElementById('profil-pseudo').hidden, null, { timeout: 10000 }).catch(() => {});
  verifier(await cls.page.isVisible('#profil-pseudo') && await cls.page.isVisible('#profil-pseudo-rappel'), 'bouton du rappel : page du profil, champ du pseudo ouvert, rappel affiché');
  await cls.page.goto(`${BASE}/jeux/${jeuEtoiles.id}/`);
  await cls.page.locator('#classement-jeu').scrollIntoViewIfNeeded();
  await cls.page.waitForFunction(() => document.querySelectorAll('#classement-jeu-liste > li').length >= 6, null, { timeout: 15000 });
  const vuesJeu = await medaillesVues(cls.page, '#classement-jeu-liste');
  verifier(JSON.stringify(vuesJeu) === JSON.stringify(ATTENDU), `classement des étoiles (${jeuEtoiles.id}) : même règle`, vuesJeu);
  verifier(!cls.erreurs.length, 'aucune erreur JavaScript', cls.erreurs);
  await cls.contexte.close();
} finally {
  await navigateur.close();
}

console.log(echecs ? `\n${echecs} problème(s).` : '\nInvitation au pseudo : tout est bon.');
if (AVEC_CAPTURES) console.log(`Captures : ${CAPTURES}`);
process.exit(echecs ? 1 : 0);
