// Jeux de fête (docs/cadrage-jeux-de-fete.md) : simulation de chaque jeu testée en Node, sans navigateur.
//
//   node scripts/tester-jeux-de-fete.mjs [id…]
//
// Un jeu de fête est un dossier sources/<id>/ dont l'assembleur utilise sources/fete-commun/. Pour chacun :
//   - contrat : mode à 2 places en premier (mode par défaut du moteur ; caché dans les trois premiers jeux,
//     proposé dans les suivants), modes proposés au joueur de 2 à 8 places, cartes, 20 niveaux au moins,
//     fiche game.json d'accord (niveaux, étoiles, places) ;
//   - chaque mode en ligne joué entre robots jusqu'au bout (gagnant valide), rejoué à l'identique, et
//     repris depuis un instantané pris en cours de partie (même fin) ; état fait seulement d'entiers ;
//   - équipes en ligne : premiers arrivés dans la même équipe, choix des équipes (échange avec un robot,
//     « prêt », joueur parti, fin du temps, rejeu, reprise) ; bloc du choix identique d'un jeu à l'autre ;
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

// Bloc « Choix des équipes » de sim/10-sim.js : identique dans tous les jeux de fête.
const MARQUES = ['  // --- Choix des équipes en ligne', '  // --- Fin du choix des équipes ---'];
function blocChoix(id) {
  const t = readFileSync(path.join(RACINE, 'sources', id, 'sim', '10-sim.js'), 'utf8').replace(/\r\n/g, '\n');
  const a = t.indexOf(MARQUES[0]), b = t.indexOf(MARQUES[1]);
  return a >= 0 && b > a ? t.slice(a, b) : null;
}

// Partie avec des ordres écrits d'avance : script = { tick: [[camp, ordre…]…] } (camp sim.camps : contrôle).
function jouerScript(TR, sim, graine, config, script, jusqua = 30000) {
  const s = new TR.Simulation(sim, graine, config);
  let n = 0;
  while (!s.resultat && s.k() < jusqua) {
    const l = (script[s.k() + 1] || []).map((o) => [o[0], ++n, ...o.slice(1)]);
    s.avancer(l);
  }
  return s;
}

function testerEquipes(TR, sim, id) {
  const O = sim.outils, sujet = 'équipes en ligne';
  const autres = jeuxDeFete().filter((j) => j !== id && blocChoix(j) !== null);
  const bloc = blocChoix(id);
  if (!bloc) { probleme(sujet, 'bloc « Choix des équipes en ligne » introuvable dans sim/10-sim.js'); return; }
  const differents = autres.filter((j) => blocChoix(j) !== bloc);
  if (differents.length) probleme(sujet, `le bloc « Choix des équipes » diffère de celui de ${differents.join(', ')} (il doit être identique)`);
  const modesEquipe = Object.keys(sim.modes).filter((m) => new Set(sim.modes[m].equipes).size < sim.modes[m].equipes.length);
  if (!modesEquipe.length) { probleme(sujet, 'aucun mode d\'équipes'); return; }
  const PH = O.PH_CHOIX, E = O.ORDRE_EQUIPE, P = O.ORDRE_PRET, SYS = sim.camps;
  const defauts = [];
  for (const m of modesEquipe) {
    const eqs = sim.modes[m].equipes, n = eqs.length, taille = eqs.filter((t) => t === eqs[0]).length;
    const nt = Math.max(...eqs) + 1;
    const compter = (e) => { const l = new Array(nt).fill(0); for (let c = 0; c < n; c++) l[e.eq[c]]++; return l.join(','); };
    const tailles = compter({ eq: eqs });
    // Les premiers arrivés (camps 0, 1, …) remplissent la même équipe.
    for (let c = 1; c < taille; c++) if (eqs[c] !== eqs[0]) defauts.push(`${m} : les camps 0 à ${taille - 1} doivent être de la même équipe`);
    const cfg = (h, g) => TR.configMode(sim, { mode: m, niveau: 2 }, h, g);
    const depart = (h) => new TR.Simulation(sim, 777 + h, cfg(h, 777 + h)).etat;
    // Pas de choix : seul, à 2 (déjà ensemble), sans robot.
    for (const h of [1, 2, n]) if (depart(h).ph === PH) defauts.push(`${m} : choix des équipes à ${h} joueur(s) (aucun attendu)`);
    if (depart(2).eq[0] !== depart(2).eq[1]) defauts.push(`${m} : 2 joueurs pas dans la même équipe`);
    const h3 = O.CHOIX_JOUEURS;
    if (depart(h3).ph !== PH) { defauts.push(`${m} : pas de choix des équipes à ${h3} joueurs`); continue; }
    // Équipe sans robot : refusée ; équipe avec un robot : le joueur prend sa place.
    const hp = taille + 1;
    if (hp < n) {
      const s = new TR.Simulation(sim, 31, cfg(hp, 31));
      const avant = s.etat.eq[taille];
      s.avancer([[taille, 1, E, eqs[0]]]);
      if (s.etat.eq[taille] !== avant) defauts.push(`${m} : un joueur est entré dans une équipe sans robot`);
    }
    {
      const s = new TR.Simulation(sim, 41, cfg(h3, 41));
      const cible = nt - 1, r = O.robotDEquipe(s.etat, cible), ancienne = s.etat.eq[0];
      s.avancer([[0, 1, E, cible]]);
      if (s.etat.eq[0] !== cible || s.etat.eq[r] !== ancienne) defauts.push(`${m} : le joueur n'a pas pris la place du robot ${r} dans l'équipe ${cible}`);
      if (compter(s.etat) !== tailles) defauts.push(`${m} : tailles des équipes changées par un échange`);
      // Tous prêts : la première manche se prépare aussitôt.
      s.avancer([[0, 2, P], [1, 3, P], [2, 4, P]]);
      if (s.etat.ph !== 0) defauts.push(`${m} : tous prêts, toujours en choix au tick ${s.k()}`);
      if (s.etat.eq[0] !== cible) defauts.push(`${m} : équipe choisie perdue à la fin du choix`);
    }
    {
      // Un joueur qui part (robot à sa place) n'est plus attendu.
      const s = new TR.Simulation(sim, 43, cfg(h3, 43));
      s.avancer([[0, 1, P], [1, 2, P], [SYS, 3, 0, 2, 2]]);
      s.avancer([]);
      if (s.etat.ph !== 0) defauts.push(`${m} : un joueur parti bloque la fin du choix`);
    }
    {
      // Sans rien : la manche se prépare au bout du temps.
      const s = new TR.Simulation(sim, 47, cfg(h3, 47));
      while (s.etat.ph === PH && s.k() < O.CHOIX + 5) s.avancer([]);
      if (s.k() !== O.CHOIX) defauts.push(`${m} : choix fini au tick ${s.k()} (${O.CHOIX} attendu)`);
      // Des ordres de choix hors du choix ne changent rien.
      const avant = s.etat.eq.join(',');
      s.avancer([[0, 1, E, nt - 1]]);
      if (s.etat.eq.join(',') !== avant) defauts.push(`${m} : équipe changée après le choix`);
    }
    // Partie entière avec des échanges : rejouée, puis reprise depuis un instantané pris pendant le choix.
    const script = { 3: [[0, E, nt - 1]], 9: [[1, E, nt - 1], [2, E, 1 % nt]], 30: [[1, E, 0]], 60: [[0, P], [2, P]] };
    const config = cfg(h3, 2027);
    const a = jouerScript(TR, sim, 2027, config, script), b = jouerScript(TR, sim, 2027, config, script);
    if (!a.resultat) defauts.push(`${m} : partie avec choix pas finie au tick ${a.k()}`);
    else if (a.hachage() !== b.hachage() || a.k() !== b.k()) defauts.push(`${m} : partie avec choix rejouée différemment`);
    else {
      const c = jouerScript(TR, sim, 2027, config, script, 20);
      if (c.etat.ph !== PH) defauts.push(`${m} : plus en choix au tick 20`);
      const snap = JSON.parse(JSON.stringify(c.instantane()));
      const d = new TR.Simulation(sim, 2027, config);
      d.restaurer(snap);
      let n2 = 100;
      while (!d.resultat && d.k() < 30000) d.avancer((script[d.k() + 1] || []).map((o) => [o[0], ++n2, ...o.slice(1)]));
      if (d.hachage() !== a.hachage()) defauts.push(`${m} : reprise pendant le choix : fin différente`);
      const fautif = nonEntier(a.etat, 'etat');
      if (fautif) defauts.push(`${m} : nombre non entier dans l'état (${fautif})`);
    }
  }
  if (defauts.length) probleme(sujet, defauts.join(' ; '));
  else ok(`${sujet} (${modesEquipe.join(', ')}) : premiers arrivés ensemble, pas de choix seul, à 2 ni sans robot, choix à ${O.CHOIX_JOUEURS} joueurs (${Math.round(O.CHOIX * O.TICK / 1000)} s), échange avec un robot seulement, fin quand tous sont prêts, joueur parti, rejeu et reprise${autres.length ? `, bloc identique à ${autres.join(', ')}` : ''}`);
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
  const max = Math.max(...menu.map(places));
  if (fiche.places !== max) defauts.push(`game.json « places » vaut ${fiche.places}, ${max} attendu`);
  if (!Array.isArray(sim.cartes) || sim.cartes.length < 2) defauts.push('au moins deux cartes (sim.cartes) : le serveur groupe les joueurs par carte');
  const niveaux = (O.NIVEAUX || []).length;
  if (niveaux < 20) defauts.push(`${niveaux} niveaux (20 au moins)`);
  if (fiche.niveaux !== niveaux) defauts.push(`game.json « niveaux » vaut ${fiche.niveaux}, ${niveaux} attendu`);
  if (fiche.etoiles !== 3 * niveaux) defauts.push(`game.json « etoiles » vaut ${fiche.etoiles}, ${3 * niveaux} attendu`);
  if (fiche.temps_reel !== true) defauts.push('game.json : « temps_reel » manque');
  if (defauts.length) probleme('contrat', defauts.join(' ; '));
  else ok(`contrat : mode par défaut « ${modes[0]} »${menu.includes(modes[0]) ? '' : ' (caché)'}, ${menu.length} modes proposés (${menu.map((m) => `${m} ${places(m)}`).join(', ')}), ${sim.cartes.length} cartes, ${niveaux} niveaux`);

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

  // 2 bis. Équipes en ligne : vrais joueurs ensemble, choix des équipes à partir de 3 joueurs.
  if (O.PH_CHOIX !== undefined) testerEquipes(TR, sim, id);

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
