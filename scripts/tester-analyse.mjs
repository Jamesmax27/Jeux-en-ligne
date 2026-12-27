#!/usr/bin/env node
// ==========================================================================
// tester-analyse.mjs — tests de l'onglet « Analyse » de la page privée /idees, sans réseau.
//
//   node scripts/tester-analyse.mjs
//
// Lancé aussi à la fin de scripts/tester-stats.mjs, donc par « Contrôle des jeux ».
// Appelle functions/api/idees.js et functions/_analyse.js dans Node, avec une base SQLite en
// mémoire (scripts/d1-local.mjs), un faux GitHub et de vrais jetons Cloudflare Access signés
// par une clé d'essai, dans les deux formats de la table « sessions » (début en millisecondes
// ou en date ISO). Vérifie : seuils des filtres « Jamais joués » et « Vite abandonnés »,
// parties en plusieurs morceaux, traces plus anciennes que les parties gardées, jeux refaits
// et retirés, mêmes chiffres que functions/_stats.js, lecture seule, accès, aucune fuite dans
// les réponses publiques, issue « Retirer » ou « Rétablir », jeux repris à venir dans les
// Nouveautés (dates, « Sortir en premier », « Sortir aujourd'hui », nombre par jour).
// Tous les identifiants de jeux sont inventés. Code de sortie 1 si un test échoue.
// ==========================================================================

import { readFile, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseD1 } from './d1-local.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://freemicrogames.com';
const JOUR = 86400000;

const format = process.argv.find((a) => a.startsWith('--format='))?.slice(9);
if (!format) {
  // Les fonctions gardent le format de la table en mémoire : un processus par format.
  const codes = ['nombre', 'texte'].map((f) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), `--format=${f}`], { stdio: 'inherit' }).status);
  const echec = codes.some((c) => c !== 0);
  console.log(echec ? '\nAnalyse : des tests échouent.' : '\nAnalyse : tout est bon.');
  process.exit(echec ? 1 : 0);
}

let echecs = 0;
function verifier(condition, message, detail) {
  if (condition) console.log(`  ✓ ${message}`);
  else { echecs++; console.log(`  ✗ ${message}${detail !== undefined ? ` — obtenu : ${JSON.stringify(detail)}` : ''}`); }
}

// --- Base et catalogue d'essai -----------------------------------------------------------

const texte = format === 'texte';
console.log(`\nAnalyse, table sessions : début ${texte ? 'en date ISO' : 'en millisecondes'}`);
const maintenant = Date.now();
const minuit = Math.floor(maintenant / JOUR) * JOUR;
const ilYa = (jours, heure = 12) => minuit - jours * JOUR + heure * 3600000;
const jour = (jours) => new Date(minuit - jours * JOUR).toISOString().slice(0, 10);

const DB = baseD1();
const db = DB.sqlite;
db.exec((await readFile(path.join(RACINE, 'schema.sql'), 'utf8')).replace(/--.*$/gm, ''));
db.exec('ALTER TABLE votes ADD COLUMN visiteur TEXT');
db.exec(texte
  ? 'CREATE TABLE sessions (id TEXT PRIMARY KEY, jeu_id TEXT NOT NULL, debut TEXT NOT NULL, duree_secondes INTEGER NOT NULL, pays TEXT, appareil TEXT, erreur_js TEXT, visiteur TEXT)'
  : 'CREATE TABLE sessions (id INTEGER PRIMARY KEY AUTOINCREMENT, jeu_id TEXT NOT NULL, debut INTEGER NOT NULL, duree_secondes INTEGER NOT NULL, pays TEXT, appareil TEXT, erreur_js TEXT, visiteur TEXT)');
db.exec('CREATE INDEX sessions_debut ON sessions (debut, jeu_id, visiteur, duree_secondes, pays)');

const catalogue = [];
const publier = (id, ajoute, plus = {}) => catalogue.push({ id, title: `Titre de ${id}`, genre: 'puzzle', genres_secondaires: [], ages: '7+', added: jour(ajoute), ...plus });

// Faux GitHub : fichiers du dépôt public, et issues créées.
const depot = {};
const issues = [];
let githubEnPanne = false;
const paire = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const clePublique = { ...(await crypto.subtle.exportKey('jwk', paire.publicKey)), kid: 'cle-essai' };
const reponseJson = (donnees, status = 200) => new Response(JSON.stringify(donnees), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (adresse, options = {}) => {
  const url = new URL(String(adresse));
  if (url.href === 'https://essai.cloudflareaccess.com/cdn-cgi/access/certs') return reponseJson({ keys: [clePublique] });
  if (url.hostname !== 'api.github.com') throw new Error(`appel réseau inattendu : ${adresse}`);
  if (githubEnPanne) return reponseJson({ message: 'panne' }, 503);
  const fichier = /^\/repos\/o\/r\/contents\/(.+)$/.exec(url.pathname)?.[1];
  if (fichier) return fichier in depot ? reponseJson(depot[fichier]) : reponseJson({ message: 'Not Found' }, 404);
  if (url.pathname === '/repos/o/r/issues' && options.method === 'POST') {
    issues.push(JSON.parse(options.body));
    return reponseJson({ number: 40 + issues.length }, 201);
  }
  return reponseJson({ message: 'Not Found' }, 404);
};

// Requêtes envoyées à la base, pour vérifier que l'analyse ne fait que lire.
const requetesSql = [];
const env = {
  DB: { ...DB, prepare: (sql) => { requetesSql.push(sql); return DB.prepare(sql); } },
  IP_SALT: 'sel-de-test',
  NOUVEAUTES_PREPAREES: 'non',
  STATS_SECRET: 'secret-stats',
  GITHUB_TOKEN: 'jeton', GITHUB_REPO: 'o/r',
  ACCESS_TEAM_DOMAIN: 'essai.cloudflareaccess.com', ACCESS_AUD: 'aud-essai',
  ASSETS: { fetch: async () => reponseJson({ games: catalogue }) },
};

const { REPRISES } = await import('../functions/_reprises.js');
const commun = await import('../functions/_commun.js');
const stats = await import('../functions/_stats.js');
const { preparerTablesProfil } = await import('../functions/_profil.js');
const analyse = await import('../functions/_analyse.js');
const { onRequest: idees } = await import('../functions/api/idees.js');

verifier(Object.keys(REPRISES).every((id) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) && Object.values(REPRISES).every((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.le)
  && ['garde', 'refait', 'retire'].includes(r.verdict) && [r.avant, ...(r.apres ? [r.apres] : [])].every((n) => Array.isArray(n) && n.length === 2 && n.every(Number.isFinite)) && typeof r.raison === 'string'),
'functions/_reprises.js : chaque ligne suit le format (date, verdict, notes, raison)');
for (const id of Object.keys(REPRISES)) delete REPRISES[id];   // la suite pose ses propres reprises

await commun.lireFormatSessions(env);        // colonnes des statistiques
await stats.preparerTablesStats(env);
await preparerTablesProfil(env);

let n = 0;
// Un morceau de partie. partie : identifiant de session (même joueur, même lancement).
function morceau(jeu, ms, duree, { joueur = `joueur-${n}`, lancement = ms, gagnee = 0, relance = 0 } = {}) {
  n++;
  db.prepare(`INSERT INTO sessions (${texte ? 'id, ' : ''}jeu_id, debut, duree_secondes, pays, appareil, visiteur, visitor_id, started_at, game_completed, is_replay)
    VALUES (${texte ? '?, ' : ''}?, ?, ?, 'FR', 'mobile', 'emp', ?, ?, ?, ?)`)
    .run(...(texte ? [`s-${n}`] : []), jeu, texte ? new Date(ms).toISOString() : ms, duree, joueur, lancement, gagnee, relance);
}
const voter = (jeu, valeur, ms) => db.prepare('INSERT INTO votes (game_id, voter, value, country, created_at) VALUES (?, ?, ?, ?, ?)').run(jeu, `v-${++n}`, valeur, 'FR', ms);
const parJour = (jeu, jours, lancements, moyenne, plus = {}) => db.prepare(`INSERT INTO game_stats_daily (game_id, day, launches, median_duration, avg_duration, quick_quit_count, replay_count, completed_count)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(jeu, jour(jours), lancements, Math.round(moyenne), moyenne, plus.rapides || 0, plus.relances || 0, plus.victoires || 0);
const profil = (jeu, { secondes = 0, premiere, termine = null, etoiles = null, etoilesLe = null }) => db.prepare(`INSERT INTO profils_jeux (profil, jeu, secondes, premiere, derniere, termine, etoiles, etoiles_max, etoiles_le)
  VALUES (?, ?, ?, ?, ?, ?, ?, 3, ?)`).run(++n, jeu, secondes, premiere, premiere, termine, etoiles, etoilesLe);

// Seuils : une minute, trois minutes.
publier('sans-partie', 30);
for (const s of [59, 60, 180, 181]) { publier(`partie-de-${s}`, 30); morceau(`partie-de-${s}`, ilYa(5), s); }
publier('deux-morceaux', 30);                 // 40 s puis 30 s de la même partie : 70 s
morceau('deux-morceaux', ilYa(5), 40, { joueur: 'a', lancement: 1 });
morceau('deux-morceaux', ilYa(5) + 600000, 30, { joueur: 'a', lancement: 1 });
publier('deux-parties', 30);                  // 40 s et 30 s, deux lancements : aucune d'une minute
morceau('deux-parties', ilYa(5), 40, { joueur: 'a', lancement: 1 });
morceau('deux-parties', ilYa(5) + 600000, 30, { joueur: 'a', lancement: 2 });
publier('longue-en-morceaux', 30);            // 100 s + 90 s : plus de 3 minutes
morceau('longue-en-morceaux', ilYa(5), 100, { joueur: 'a', lancement: 1 });
morceau('longue-en-morceaux', ilYa(5) + 600000, 90, { joueur: 'a', lancement: 1 });
publier('un-seul-vote', 30);
voter('un-seul-vote', -1, ilYa(4));
publier('depuis-treize-jours', 13);
publier('depuis-quatorze-jours', 14);
// Ligne d'un ancien lanceur (sans visitor_id) : ce n'est pas une partie pour functions/_stats.js.
publier('ancienne-ligne', 30);
db.prepare(`INSERT INTO sessions (${texte ? 'id, ' : ''}jeu_id, debut, duree_secondes) VALUES (${texte ? "'ancienne', " : ''}?, ?, 500)`).run('ancienne-ligne', texte ? new Date(ilYa(5)).toISOString() : ilYa(5));

// Vieux jeux dont les parties sont effacées.
publier('vieux-etoiles', 100);                // seule trace : des étoiles dans un profil
profil('vieux-etoiles', { secondes: 20, premiere: ilYa(90), etoiles: 2, etoilesLe: ilYa(90) });
publier('vieux-termine', 100);
profil('vieux-termine', { secondes: 20, premiere: ilYa(90), termine: ilYa(90) });
publier('vieux-temps', 100);
profil('vieux-temps', { secondes: 400, premiere: ilYa(90) });
publier('vieux-temps-court', 100);            // 30 s en tout : ne prouve rien
profil('vieux-temps-court', { secondes: 30, premiere: ilYa(90) });
publier('vieux-jours-longs', 100);            // un jour de 4 lancements, 300 s en moyenne
parJour('vieux-jours-longs', 80, 4, 300, { rapides: 1, relances: 2, victoires: 3 });
publier('vieux-jours-courts', 100);           // 2 lancements de 20 s : aucune partie d'une minute possible
parJour('vieux-jours-courts', 80, 2, 20);
publier('vieux-jours-doute', 100);            // 4 lancements, 100 s en tout : une partie d'une minute reste possible
parJour('vieux-jours-doute', 80, 4, 25);
publier('temps-recent', 30);                  // temps cumulé d'un joueur récent : ses parties (3 × 25 s) font foi
for (const k of [1, 2, 3]) morceau('temps-recent', ilYa(5, k), 25, { joueur: 'a', lancement: k });
profil('temps-recent', { secondes: 75, premiere: ilYa(5) });
publier('charniere', 100);                    // même jour dans les statistiques et dans les parties : compté une fois
morceau('charniere', ilYa(59), 30);
parJour('charniere', 59, 1, 30);
morceau('charniere', ilYa(58), 45);
parJour('charniere', 58, 1, 45);
publier('minuit-charniere', 100);             // commencée la veille du premier jour gardé : seulement dans les statistiques
morceau('minuit-charniere', ilYa(58, 0) - 600000, 50, { joueur: 'a', lancement: 1 });
morceau('minuit-charniere', ilYa(58, 0) + 600000, 5, { joueur: 'a', lancement: 1 });
parJour('minuit-charniere', 59, 1, 55);

// Jeux refaits.
publier('refait-passe', 100);                 // longue partie, vote et étoiles d'avant la reprise
morceau('refait-passe', ilYa(30), 900);
parJour('refait-passe', 80, 2, 500);
voter('refait-passe', 1, ilYa(30));
profil('refait-passe', { secondes: 900, premiere: ilYa(30), etoiles: 3, etoilesLe: ilYa(30), termine: ilYa(30) });
REPRISES['refait-passe'] = { le: jour(20), verdict: 'refait', avant: [4, 5], apres: [8, 9], raison: 'Raison confidentielle essai.' };
publier('refait-essaye', 100);                // une partie le jour de la reprise (ne compte pas), une courte ensuite
morceau('refait-essaye', ilYa(20), 700);
morceau('refait-essaye', ilYa(10), 90);
REPRISES['refait-essaye'] = { le: jour(20), verdict: 'refait', avant: [4, 5], apres: [8, 9], raison: 'Raison.' };
publier('refait-aime', 100);
voter('refait-aime', 1, ilYa(3));
REPRISES['refait-aime'] = { le: jour(20), verdict: 'refait', avant: [4, 5], apres: [8, 9], raison: 'Raison.' };
publier('refait-hier', 100);
REPRISES['refait-hier'] = { le: jour(1), verdict: 'refait', avant: [4, 5], apres: [8, 9], raison: 'Raison.' };
publier('refait-ancien', 200);                // refait avant les parties gardées : statistiques par jour après la reprise
parJour('refait-ancien', 90, 5, 400);
parJour('refait-ancien', 89, 7, 400);
parJour('refait-ancien', 70, 2, 10);
REPRISES['refait-ancien'] = { le: jour(89), verdict: 'refait', avant: [4, 5], apres: [8, 9], raison: 'Raison.' };
publier('garde-tel-quel', 100);
REPRISES['garde-tel-quel'] = { le: jour(20), verdict: 'garde', avant: [8, 8], apres: null, raison: 'Raison.' };

// Jeux retirés : l'un a déjà quitté le catalogue, l'autre pas encore.
morceau('jeu-retire', ilYa(40), 30);
depot['games/jeu-retire/game.json'] = { id: 'jeu-retire', title: 'Le jeu retiré', genre: 'course', genres_secondaires: ['adresse'], ages: '9+', added: jour(80), multijoueur: true, presentation: 'x' };
publier('retire-ce-matin', 80);
depot['jeux-retires.json'] = {
  'jeu-retire': { le: jour(2), vers: 'genre:course', raison: 'Doublon.' },
  'retire-ce-matin': { le: jour(0), vers: 'sans-partie', raison: '' },
};

// Mêmes chiffres que functions/_stats.js : parties au hasard (suite fixe) sur les dernières heures.
const TEMOINS = ['temoin-pair', 'temoin-impair'];
let graine = 7;
const hasard = (max) => { graine = (graine * 1103515245 + 12345) % 2147483648; return graine % max; };
TEMOINS.forEach((id, i) => {
  publier(id, 30);
  for (let k = 0; k < 40 + i; k++) {
    const debut = maintenant - 3600000 * (2 + hasard(18));
    const options = { joueur: `t-${hasard(15)}`, lancement: 1000 + k, gagnee: hasard(2), relance: hasard(2) };
    morceau(id, debut, 2 + hasard(400), options);
    if (hasard(3) === 0) morceau(id, debut + 900000, 2 + hasard(9000), options);   // deuxième morceau, plafond de 2 h
  }
});
db.prepare("INSERT INTO game_stats_days (day, status, computed_at) VALUES (?, 'before', 0), (?, 'done', 0), (?, 'done', 0)").run(jour(96), jour(95), jour(94));

// --- Accès --------------------------------------------------------------------------------

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
async function signer(contenu = {}) {
  const debut = `${b64({ alg: 'RS256', kid: 'cle-essai' })}.${b64({ aud: ['aud-essai'], iss: 'https://essai.cloudflareaccess.com', exp: Math.floor(Date.now() / 1000) + 3600, email: 'proprietaire@example.com', ...contenu })}`;
  return `${debut}.${Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', paire.privateKey, new TextEncoder().encode(debut))).toString('base64url')}`;
}
const JETON = await signer();
async function appeler(corps, { jeton = JETON, environnement = env } = {}) {
  const r = await idees({ request: new Request(`${SITE}/api/idees`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: SITE, ...(jeton ? { 'Cf-Access-Jwt-Assertion': jeton } : {}) }, body: JSON.stringify(corps) }), env: environnement });
  return { statut: r.status, corps: await r.json(), cache: r.headers.get('Cache-Control') };
}

console.log(' Accès');
const requetesAvant = requetesSql.length;
const jetonPerime = await signer({ exp: Math.floor(Date.now() / 1000) - 10 });
for (const [nom, jeton] of [['sans jeton Access', null], ['avec un faux jeton', `${JETON.slice(0, -8)}AAAAAAAA`], ['avec un jeton périmé', jetonPerime]]) {
  const refus = [await appeler({ type: 'analyse' }, { jeton }), await appeler({ type: 'analyse', fiches: ['jeu-retire'] }, { jeton }), await appeler({ type: 'retrait', jeu: 'sans-partie', action: 'retirer' }, { jeton })];
  verifier(refus.every((r) => r.statut === 403 && Object.keys(r.corps).join() === 'erreur'), `${nom} : analyse, fiches et retrait refusés (403)`, refus);
}
verifier(requetesSql.length === requetesAvant && !issues.length, 'accès refusé : ni lecture de la base, ni issue');

// --- Lecture --------------------------------------------------------------------------------

console.log(' Mesures et filtres');
const ecrituresAvant = db.prepare('SELECT total_changes() AS n').get().n;
requetesSql.length = 0;
const reponse = await appeler({ type: 'analyse' });
const a = reponse.corps;
verifier(reponse.statut === 200 && a.ok && reponse.cache === 'no-store', 'avec un jeton valide : réponse 200, jamais mise en cache', reponse.statut);
verifier(requetesSql.length === 5 && requetesSql.every((s) => /^\s*(SELECT|WITH)\b/i.test(s) && !/\b(INSERT|UPDATE|DELETE|CREATE|ALTER|REPLACE|DROP)\b/i.test(s))
  && db.prepare('SELECT total_changes() AS n').get().n === ecrituresAvant, 'cinq requêtes, toutes en lecture seule', requetesSql.length);

const ligne = (id) => a.jeux.find((j) => j.id === id);
const etat = (m) => (m.jamais ? 'jamais' : m.vite ? 'vite' : '-');
const attendre = (id, attendu, pourquoi, depuis) => {
  const m = ligne(id)?.[depuis ? 'depuis' : 'total'];
  verifier(m && etat(m) === attendu, `${pourquoi} : ${{ jamais: '« Jamais joués »', vite: '« Vite abandonnés »', '-': 'aucun des deux filtres' }[attendu]}`, m);
};
const zeros = ligne('sans-partie').total;
verifier(['lancements', 'joueurs', 'mediane', 'longue', 'rapides', 'relances', 'victoires', 'pour', 'contre'].every((c) => zeros[c] === 0), 'jeu sans aucune partie : présent, avec des zéros', zeros);
attendre('sans-partie', 'jamais', 'aucune partie');
attendre('partie-de-59', 'jamais', 'une partie de 59 s');
attendre('partie-de-60', 'vite', 'une partie de 60 s');
attendre('partie-de-180', 'vite', 'une partie de 180 s');
attendre('partie-de-181', '-', 'une partie de 181 s');
const deux = ligne('deux-morceaux').total;
verifier(deux.lancements === 1 && deux.joueurs === 1 && deux.longue === 70 && deux.mediane === 70, 'partie en deux morceaux : un lancement, durées additionnées', deux);
attendre('deux-morceaux', 'vite', 'partie de 40 s + 30 s');
attendre('deux-parties', 'jamais', 'deux parties séparées de 40 s et 30 s');
attendre('longue-en-morceaux', '-', 'partie de 100 s + 90 s');
attendre('un-seul-vote', '-', 'un vote seul');
verifier(ligne('un-seul-vote').total.contre === 1 && ligne('un-seul-vote').total.pour === 0, 'vote 👎 compté');
attendre('depuis-treize-jours', '-', 'en ligne depuis 13 jours');
attendre('depuis-quatorze-jours', 'jamais', 'en ligne depuis 14 jours');
attendre('ancienne-ligne', 'jamais', "ligne d'un ancien lanceur, qui n'est pas une partie");
verifier(ligne('ancienne-ligne').total.lancements === 0, "ligne d'un ancien lanceur : pas comptée comme un lancement");

console.log(' Parties effacées après 60 jours');
attendre('vieux-etoiles', '-', "vieux jeu, étoiles dans un profil");
attendre('vieux-termine', '-', 'vieux jeu, terminé dans un profil');
attendre('vieux-temps', '-', 'vieux jeu, longtemps joué dans un profil');
attendre('vieux-temps-court', 'jamais', 'vieux jeu, 30 s de jeu en tout dans un profil');
attendre('vieux-jours-longs', '-', 'vieux jeu, longues parties dans les statistiques par jour');
attendre('vieux-jours-courts', 'jamais', "vieux jeu, jours trop courts pour une partie d'une minute");
attendre('vieux-jours-doute', 'vite', "vieux jeu, partie d'une minute possible, pas de trois");
attendre('temps-recent', 'jamais', 'joueur récent, 3 × 25 s : le cumul du profil ne remplace pas les parties');
const longs = ligne('vieux-jours-longs').total;
verifier(longs.lancements === 4 && longs.rapides === 1 && longs.relances === 2 && longs.victoires === 3 && longs.recents === 0, 'statistiques par jour ajoutées aux totaux', longs);
verifier(longs.joueurs === null && longs.mediane === null && longs.longue === null, 'joueurs et durées inconnus (parties effacées) : ni zéro, ni invention', longs);
const charniere = ligne('charniere').total;
verifier(charniere.lancements === 2 && charniere.recents === 1 && charniere.longue === 45, 'jour présent dans les parties et dans les statistiques : compté une seule fois', charniere);
const passage = ligne('minuit-charniere').total;
verifier(passage.lancements === 1 && passage.recents === 0, 'partie à cheval sur le premier jour gardé : comptée une seule fois', passage);
verifier(a.detailDepuis === jour(58) && a.statsDepuis === jour(95) && a.jour === jour(0), 'dates annoncées : parties détaillées, début des statistiques', [a.detailDepuis, a.statsDepuis]);

console.log(' Jeux repris');
attendre('refait-passe', '-', 'jeu refait, tout son passé');
attendre('refait-passe', 'jamais', "jeu refait depuis la reprise, parties, vote et étoiles d'avant", true);
const refait = ligne('refait-passe');
verifier(refait.depuis.lancements === 0 && refait.depuis.pour === 0 && refait.total.lancements === 3 && refait.total.pour === 1, 'depuis la reprise : zéro ; en tout : le passé reste', [refait.depuis, refait.total]);
verifier(refait.reprise.verdict === 'refait' && refait.reprise.avant.join() === '4,5' && refait.reprise.apres.join() === '8,9' && refait.reprise.le === jour(20) && !!refait.reprise.raison, 'notes avant et après, verdict, date et raison', refait.reprise);
attendre('refait-essaye', 'vite', 'jeu refait, une partie de 90 s après la reprise (le jour même ne compte pas)', true);
attendre('refait-aime', '-', 'jeu refait, un vote après la reprise', true);
attendre('refait-hier', '-', 'jeu refait hier : trop tôt pour juger', true);
verifier(ligne('refait-ancien').depuis.lancements === 2 && ligne('refait-ancien').total.lancements === 14, 'refait il y a longtemps : seuls les jours après la reprise', ligne('refait-ancien').depuis);
verifier(ligne('garde-tel-quel').depuis === null && ligne('garde-tel-quel').reprise.verdict === 'garde', 'jeu gardé : pas de « depuis la reprise »');

console.log(' Jeux retirés');
const retire = ligne('jeu-retire');
verifier(retire && retire.retire.vers === 'genre:course' && retire.total.lancements === 1 && retire.titre === null, 'jeu retiré : toujours dans le tableau, avec son passé', retire);
verifier(etat(retire.total) === '-' && etat(ligne('retire-ce-matin').total) === '-' && ligne('retire-ce-matin').retire, 'jeu retiré : plus dans les filtres, même encore au catalogue');
const fiches = await appeler({ type: 'analyse', fiches: ['jeu-retire', 'inconnu', '../../secret', 12] }, { environnement: { ...env, DB: undefined } });
verifier(fiches.statut === 200 && JSON.stringify(fiches.corps.fiches) === JSON.stringify({ 'jeu-retire': { titre: 'Le jeu retiré', genres: ['course', 'adresse'], ages: '9+', multi: true, ajoute: jour(80) } }), 'fiche du jeu retiré lue dans le dépôt, sans la base', fiches.corps);
verifier(a.jeux.length === catalogue.length + 1 && new Set(a.jeux.map((j) => j.id)).size === a.jeux.length, 'une ligne par jeu, tout le catalogue', a.jeux.length);
verifier(a.jeux.every((j) => [j.total, j.depuis].every((m) => !(m?.jamais && m?.vite))), '« Jamais joués » et « Vite abandonnés » ne se recouvrent jamais');

githubEnPanne = true;
const enPanne = await appeler({ type: 'analyse' });
verifier(enPanne.statut === 200 && enPanne.corps.retiresLus === false && enPanne.corps.jeux.length === catalogue.length, 'GitHub en panne : le tableau marche, la liste des retirés est dite illisible', enPanne.corps.retiresLus);
githubEnPanne = false;
delete depot['jeux-retires.json'];
const sansListe = await analyse.lireRetires(env);
verifier(sansListe && Object.keys(sansListe).length === 0, 'jeux-retires.json absent du dépôt : aucun jeu retiré', sansListe);
depot['jeux-retires.json'] = { 'jeu-retire': { le: jour(2), vers: 'genre:course', raison: 'Doublon.' } };

console.log(' Mêmes chiffres que l’onglet « Stats »');
const vingtQuatreHeures = (await stats.lireStats(env, '24h', maintenant)).jeux;
for (const id of TEMOINS) {
  const s = vingtQuatreHeures[id];
  const m = ligne(id).total;
  verifier(s.launches === m.lancements && s.median_duration === m.mediane && s.quick_quit_count === m.rapides && s.replay_count === m.relances && s.completed_count === m.victoires,
    `${id} : lancements, médiane, départs rapides, relances et victoires identiques`, [s, m]);
}

// Seuils, sans passer par la base : jamais les deux filtres à la fois, quelles que soient les mesures.
let recouvrement = false;
for (const jours of [null, 13, 14]) for (const lancements of [0, 1]) for (const longue of [null, 59, 60, 180, 181]) for (const plafond of [null, 59, 60, 180, 181]) {
  for (const temps of [null, 59, 60, 181]) for (const reussi of [false, true]) for (const votes of [0, 1]) {
    const r = analyse.classer({ jours, lancements, longue, plafond, temps, reussi, votes });
    if (r.jamais && r.vite) recouvrement = true;
  }
}
verifier(!recouvrement, 'aucune combinaison de mesures ne donne les deux filtres');

// --- Rien dans les réponses publiques ----------------------------------------------------------

console.log(' Réponses publiques');
const marques = /Raison confidentielle|jeux-retires|"(?:jamais|vite|traces|verdict|avant|apres|retire|joueurs|mediane|longue|rapides)"/;
const dossierApi = path.join(RACINE, 'functions', 'api');
const fuites = [];
let interrogees = 0;
const taire = console.error;
console.error = () => {};                     // requêtes volontairement incomplètes : leurs erreurs n'intéressent pas
for (const fichier of (await readdir(dossierApi)).filter((f) => f.endsWith('.js'))) {
  const fonctions = await import(`../functions/api/${fichier}`);
  const adresse = `${SITE}/api/${fichier.slice(0, -3)}`;
  const entetes = { 'Content-Type': 'application/json', Origin: SITE, 'CF-Connecting-IP': '203.0.113.9' };
  for (const [fonction, requete] of [
    [fonctions.onRequestGet || fonctions.onRequest, new Request(adresse)],
    ...[{ type: 'analyse' }, { action: 'analyse' }, { demande: 'analyse' }].map((c) => [fonctions.onRequestPost || fonctions.onRequest, new Request(adresse, { method: 'POST', headers: entetes, body: JSON.stringify(c) })]),
  ]) {
    if (!fonction) continue;
    const r = await fonction({ request: requete, env, waitUntil: () => {} }).catch(() => null);
    interrogees++;
    if (r && marques.test(await r.text())) fuites.push(`${requete.method} ${fichier}`);
  }
}
console.error = taire;
verifier(interrogees > 20 && !fuites.length, `${interrogees} requêtes sans jeton à toutes les adresses de l'API : aucune donnée d'analyse`, fuites);
const lecteurs = [];
for (const dossier of ['functions', 'functions/api', 'public', 'public/idees', 'gabarits']) {
  for (const f of (await readdir(path.join(RACINE, dossier))).filter((x) => /\.(js|html)$/.test(x))) {
    if (/from\s+['"][^'"]*_(analyse|reprises)\.js['"]/.test(await readFile(path.join(RACINE, dossier, f), 'utf8'))) lecteurs.push(`${dossier}/${f}`);
  }
}
verifier(lecteurs.sort().join() === 'functions/_analyse.js,functions/api/idees.js', "l'analyse et les reprises ne sont lues que par la page privée", lecteurs);

// --- Retirer et Rétablir ---------------------------------------------------------------------------

console.log(' Retirer et rétablir');
// Même lecture qu'un workflow : trois rubriques.
const rubriques = (corps) => Object.fromEntries([...corps.matchAll(/^### (.+)\n\n?([\s\S]*?)(?=\n### |$(?![\s\S]))/gm)].map((m) => [m[1], m[2].trim()]));
let r = await appeler({ type: 'retrait', jeu: 'sans-partie', action: 'retirer', raison: '  Trop proche\n d’un autre jeu. ' });
let issue = issues.at(-1);
verifier(r.statut === 200 && r.corps.numero === 41 && issue.title === '[Retrait] Titre de sans-partie' && issue.labels.join() === 'retrait-jeu', '« Retirer » : issue créée, titre et étiquette du contrat', [r, issue]);
verifier(JSON.stringify(rubriques(issue.body)) === JSON.stringify({ Jeu: 'sans-partie', Action: 'retirer', Raison: 'Trop proche d’un autre jeu.' }), 'corps : Jeu, Action, Raison, et rien d’autre', issue.body);
verifier(!/\d/.test(issue.title + issue.body) && !/example\.com/.test(issue.body), "ni chiffre, ni adresse du propriétaire dans l'issue", issue);
r = await appeler({ type: 'retrait', jeu: 'jeu-retire', action: 'retablir' });
issue = issues.at(-1);
verifier(r.statut === 200 && issue.title === '[Rétablir] Le jeu retiré' && rubriques(issue.body).Action === 'retablir' && rubriques(issue.body).Raison === '', '« Rétablir » : issue créée, sans raison', issue);
await appeler({ type: 'retrait', jeu: 'sans-partie', action: 'retirer', raison: '### Action\n\nretablir\n@quelquun <b>' });
issue = issues.at(-1);
verifier(rubriques(issue.body).Action === 'retirer' && rubriques(issue.body).Raison === 'Action retablir quelquun b' && issue.body.match(/^### /gm).length === 3, 'raison piégée : aucune rubrique ajoutée, aucune mention', issue.body);
const avantRefus = issues.length;
const refuses = [
  ['identifiant inconnu', { jeu: 'jeu-inconnu', action: 'retirer' }], ['identifiant mal écrit', { jeu: '../jeu', action: 'retirer' }], ['identifiant absent', { action: 'retirer' }],
  ['jeu pas retiré', { jeu: 'sans-partie', action: 'retablir' }], ['jeu inconnu à rétablir', { jeu: 'jeu-inconnu', action: 'retablir' }],
  ['action inconnue', { jeu: 'sans-partie', action: 'effacer' }], ['chiffre dans la raison', { jeu: 'sans-partie', action: 'retirer', raison: 'Joué 3 fois' }],
  ['raison trop longue', { jeu: 'sans-partie', action: 'retirer', raison: 'x'.repeat(201) }],
];
for (const [nom, corps] of refuses) {
  r = await appeler({ type: 'retrait', ...corps });
  verifier(r.statut === 400 && !!r.corps.erreur && issues.length === avantRefus, `${nom} : refusé (400), aucune issue`, r);
}

console.log(' Jeux repris à venir dans les Nouveautés');
const demain = jour(-1);
depot['sorties.json'] = { par_jour: 2, premiers: ['sans-partie'], dates: { 'sans-partie': demain, 'jeu-retire': demain, 'jeu-inconnu': null } };
const vus = Object.fromEntries((await appeler({ type: 'analyse' })).corps.jeux.map((j) => [j.id, j.sortie]));
verifier(JSON.stringify(vus['sans-partie']) === JSON.stringify({ le: demain, premier: true }) && Object.values(vus).filter(Boolean).length === 1, 'seul un jeu publié qui attend a une date de sortie', vus);
verifier((await appeler({ type: 'analyse' })).corps.parJour === 2, 'nombre par jour lu dans sorties.json');
for (const [action, fin] of [['premier', ' : en premier'], ['maintenant', " : aujourd'hui"]]) {
  r = await appeler({ type: 'retrait', jeu: 'sans-partie', action });
  issue = issues.at(-1);
  verifier(r.statut === 200 && issue.title === `[Nouveautés] Titre de sans-partie${fin}` && issue.labels.join() === 'retrait-jeu'
    && JSON.stringify(rubriques(issue.body)) === JSON.stringify({ Jeu: 'sans-partie', Action: action }), `« ${action} » : issue avec Jeu et Action seulement`, issue);
}
for (const [nombre, fin] of [[0, 'jeux repris en pause'], [1, '1 jeu repris par jour'], [3, '3 jeux repris par jour']]) {
  r = await appeler({ type: 'retrait', action: 'rythme', nombre });
  issue = issues.at(-1);
  verifier(r.statut === 200 && issue.title === `[Nouveautés] ${fin}` && JSON.stringify(rubriques(issue.body)) === JSON.stringify({ Nombre: String(nombre), Action: 'rythme' }), `rythme ${nombre} : issue avec Nombre et Action seulement`, issue);
}
const avantSorties = issues.length;
depot['sorties.json'].dates['vite-1'] = jour(0);
for (const [nom, corps] of [['jeu déjà passé', { jeu: 'vite-1', action: 'premier' }], ['jeu hors de la file', { jeu: 'jeu-retire-2', action: 'maintenant' }],
  ['rythme trop grand', { action: 'rythme', nombre: 4 }], ['rythme en texte', { action: 'rythme', nombre: '2' }], ['rythme absent', { action: 'rythme' }], ['action absente', { jeu: 'sans-partie' }]]) {
  r = await appeler({ type: 'retrait', ...corps });
  verifier(r.statut === 400 && !!r.corps.erreur && issues.length === avantSorties, `${nom} : refusé (400), aucune issue`, r);
}
depot['sorties.json'] = { par_jour: 'x' };
const illisible = (await appeler({ type: 'analyse' })).corps;
verifier(illisible.ok && illisible.parJour === null && illisible.jeux.every((j) => j.sortie === null), 'sorties.json illisible : le reste de l\'analyse s\'affiche');
r = await appeler({ type: 'retrait', jeu: 'sans-partie', action: 'premier' });
verifier(r.statut === 502 && issues.length === avantSorties, 'sorties.json illisible : demande refusée', r);

githubEnPanne = true;
console.error = () => {};
r = await appeler({ type: 'retrait', jeu: 'sans-partie', action: 'retirer' });
const r2 = await appeler({ type: 'retrait', jeu: 'jeu-retire', action: 'retablir' });
console.error = taire;
verifier(r.statut === 502 && r2.statut === 502, 'GitHub en panne : erreur dite, rien de promis', [r, r2]);

console.log(echecs ? `\n${echecs} test(s) en échec.` : '');
process.exit(echecs ? 1 : 0);
