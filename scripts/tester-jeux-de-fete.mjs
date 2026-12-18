// Jeux de fête (docs/cadrage-jeux-de-fete.md) : simulation de chaque jeu testée en Node, sans navigateur.
//
//   node scripts/tester-jeux-de-fete.mjs [id…]
//
// Un jeu de fête est un dossier sources/<id>/ dont l'assembleur utilise sources/fete-commun/. Pour chacun :
//   - contrat : mode caché à 2 places en premier (mode par défaut du moteur), modes proposés au joueur
//     de 2 à 8 places, cartes, 20 niveaux au moins, fiche game.json d'accord (niveaux, étoiles, places) ;
//   - chaque mode en ligne joué entre robots jusqu'au bout (gagnant valide), rejoué à l'identique, et
//     repris depuis un instantané pris en cours de partie (même fin) ; état fait seulement d'entiers ;
//   - chaque niveau de la carrière joué jusqu'au bout ;
//   - puis les essais propres au jeu : sources/<id>/outils/essais.mjs (fonction par défaut, reçoit
//     { TR, sim, ok, probleme, jouer }).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demandes = process.argv.slice(2).filter((a) => !a.startsWith('--'));

let problemes = 0;
const ok = (texte) => console.log(`  ✓  ${texte}`);
const probleme = (sujet, texte) => { problemes++; console.log(`  ✗  ${sujet} : ${texte}`); };

function chargerMoteur() {
  const texte = readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8');
  const fenetre = {};
  // eslint-disable-next-line no-new-func
  new Function('window', 'self', 'globalThis', texte)(fenetre, fenetre, fenetre);
  return fenetre.JEL_TR;
}
function chargerSim(TR, id) {
  const dossier = path.join(RACINE, 'sources', id, 'sim');
  const texte = readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
  // eslint-disable-next-line no-new-func
  return new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
}
function jeuxDeFete() {
  return readdirSync(path.join(RACINE, 'sources'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'fete-commun')
    .map((d) => d.name)
    .filter((id) => {
      const f = path.join(RACINE, 'sources', id, 'assembler.mjs');
      return existsSync(f) && readFileSync(f, 'utf8').includes('fete-commun');
    })
    .sort();
}

// Toute valeur de l'état est un entier, une chaîne, un booléen, null, ou un tableau / objet de tels.
function nonEntier(v, chemin) {
  if (typeof v === 'number') return Number.isInteger(v) ? null : chemin;
  if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) { const r = nonEntier(v[i], `${chemin}[${i}]`); if (r) return r; } return null; }
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) { const r = nonEntier(v[k], `${chemin}.${k}`); if (r) return r; } return null; }
  return null;
}

function jouer(TR, sim, graine, config, limite = 30000) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < limite) s.avancer([]);
  return s;
}

async function testerJeu(TR, id) {
  console.log(`\n— ${id}`);
  const sim = chargerSim(TR, id);
  const fiche = JSON.parse(readFileSync(path.join(RACINE, 'games', id, 'game.json'), 'utf8'));
  const O = sim.outils || {};
  const modes = Object.keys(sim.modes || {});
  const menu = O.MODES_MENU || [];
  const places = (m) => sim.modes[m].equipes.length;

  // 1. Contrat.
  const defauts = [];
  if (!modes.length || places(modes[0]) !== 2) defauts.push(`le premier mode (${modes[0]}) doit avoir 2 places : c'est le mode par défaut du moteur`);
  if (!menu.length) defauts.push('outils.MODES_MENU manque');
  for (const m of menu) if (!sim.modes[m] || places(m) < 2 || places(m) > 8) defauts.push(`mode proposé « ${m} » absent ou hors de 2 à 8 places`);
  if (menu.includes(modes[0])) defauts.push(`le mode « ${modes[0]} » est caché : il ne doit pas être proposé`);
  const max = Math.max(...menu.map(places));
  if (fiche.places !== max) defauts.push(`game.json « places » vaut ${fiche.places}, ${max} attendu`);
  if (!Array.isArray(sim.cartes) || sim.cartes.length < 2) defauts.push('au moins deux cartes (sim.cartes) : le serveur groupe les joueurs par carte');
  const niveaux = (O.NIVEAUX || []).length;
  if (niveaux < 20) defauts.push(`${niveaux} niveaux (20 au moins)`);
  if (fiche.niveaux !== niveaux) defauts.push(`game.json « niveaux » vaut ${fiche.niveaux}, ${niveaux} attendu`);
  if (fiche.etoiles !== 3 * niveaux) defauts.push(`game.json « etoiles » vaut ${fiche.etoiles}, ${3 * niveaux} attendu`);
  if (fiche.temps_reel !== true) defauts.push('game.json : « temps_reel » manque');
  if (defauts.length) probleme('contrat', defauts.join(' ; '));
  else ok(`contrat : mode caché « ${modes[0]} », ${menu.length} modes proposés (${menu.map((m) => `${m} ${places(m)}`).join(', ')}), ${sim.cartes.length} cartes, ${niveaux} niveaux`);

  // 2. Modes en ligne entre robots : fin, gagnant, rejeu, reprise, entiers.
  for (const m of menu) {
    const sujet = `mode ${m}`;
    const n = places(m);
    const graine = 20261217 + n;
    const config = TR.configMode(sim, { mode: m, niveau: 2 }, 0, graine);
    config.ctl = config.ctl.map((_, c) => 1 + (c % 3));
    const a = jouer(TR, sim, graine, config);
    if (!a.resultat) { probleme(sujet, `pas finie au tick ${a.k()}`); continue; }
    const r = a.resultat, equipes = new Set(sim.modes[m].equipes);
    if (!(r.gagnant === -1 || equipes.has(r.gagnant))) { probleme(sujet, `gagnant ${r.gagnant} hors des équipes`); continue; }
    if (!Array.isArray(r.scores) || r.scores.length !== n) { probleme(sujet, `scores ${JSON.stringify(r.scores)} (un par place attendu)`); continue; }
    const b = jouer(TR, sim, graine, config);
    if (b.hachage() !== a.hachage() || b.k() !== a.k()) { probleme(sujet, 'deux parties de même graine diffèrent'); continue; }
    // Reprise depuis un instantané pris à mi-partie.
    const c = new TR.Simulation(sim, graine, config);
    while (c.k() < Math.floor(a.k() / 2)) c.avancer([]);
    const snap = JSON.parse(JSON.stringify(c.instantane()));
    const d = new TR.Simulation(sim, graine, config);
    d.restaurer(snap);
    while (!d.resultat && d.k() < 30000) d.avancer([]);
    if (d.hachage() !== a.hachage()) { probleme(sujet, `reprise au tick ${snap.k} : fin différente`); continue; }
    const fautif = nonEntier(a.etat, 'etat');
    if (fautif) { probleme(sujet, `nombre non entier dans l'état (${fautif})`); continue; }
    ok(`${sujet} (${n} places) : finie au tick ${a.k()} (${Math.round(a.k() * ((sim.reglages && sim.reglages.tickMs) || 100) / 1000)} s), gagnant ${r.gagnant}, rejouée et reprise à l'identique`);
  }

  // 3. Carrière : chaque niveau finit (le joueur remplacé par un robot fort).
  const lents = [];
  for (let n = 1; n <= niveaux; n++) {
    const L = O.NIVEAUX[n - 1], camps = L.n || L.camps || 2, ctl = [];
    for (let c = 0; c < camps; c++) ctl.push(c === 0 ? 3 : 1);
    const s = jouer(TR, sim, 1000 + n, { niv: n, camps, ctl });
    if (!s.resultat) lents.push(n);
  }
  if (lents.length) probleme('carrière', `niveaux sans fin : ${lents.join(', ')}`);
  else ok(`carrière : les ${niveaux} niveaux finissent`);

  // 4. Essais propres au jeu.
  const fichier = path.join(RACINE, 'sources', id, 'outils', 'essais.mjs');
  if (existsSync(fichier)) {
    const { default: essais } = await import(pathToFileURL(fichier).href);
    await essais({ TR, sim, ok, probleme, jouer: (g, c, l) => jouer(TR, sim, g, c, l) });
  } else probleme('essais', `sources/${id}/outils/essais.mjs manque (règles propres au jeu)`);
}

const TR = chargerMoteur();
const tous = jeuxDeFete();
const ids = demandes.length ? demandes : tous;
for (const id of ids) {
  if (!tous.includes(id)) { probleme(id, 'pas un jeu de fête (sources/<id>/assembler.mjs avec fete-commun)'); continue; }
  await testerJeu(TR, id);
}
console.log(problemes ? `\nJeux de fête : ${problemes} problème(s).` : `\nJeux de fête : tout est bon (${ids.length} jeu(x)).`);
process.exit(problemes ? 1 : 0);
