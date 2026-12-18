#!/usr/bin/env node
// ==========================================================================
// tester-tempete-de-cocos.mjs — contrôles de « Tempête de cocos » (docs/cadrage-tempete-de-cocos.md), en Node,
// sans navigateur ni dépendance : la simulation (sources/tempete-de-cocos/sim/) avec le vrai moteur temps réel.
//
//   node scripts/tester-tempete-de-cocos.mjs
//
// 1. Données des 20 niveaux (modes, marins présents, équipes, manches, seuils des étoiles).
// 2. Jugement d'un geste : Parfait, Bien, Juste à l'heure du geste, frappe dans le vide et rame bloquée,
//    geste trop rapproché, trop loin dans le futur ou dans le passé refusé.
// 3. Renvoi chez l'adversaire et canon d'équipe.
// 4. Chaque niveau joué jusqu'au bout par des robots : partie finie, victoire et 3 étoiles possibles,
//    un « joueur » fort gagne plus qu'un faible.
// 5. Chaque mode en ligne joué entre robots : partie finie, résultat cohérent, robots forts devant les faibles.
// Le jeu réassemblé doit être identique à games/tempete-de-cocos/ (registre scripts/tests-jeux.json : node scripts/tests-jeux.mjs tempete-de-cocos).
// ==========================================================================
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = path.join(RACINE, 'sources', 'tempete-de-cocos');

function chargerMoteur() {
  const texte = readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8');
  const fenetre = {};
  new Function('window', 'self', 'globalThis', texte)(fenetre, fenetre, fenetre);
  return fenetre.JEL_TR;
}
function chargerSim(TR) {
  const dossier = path.join(SOURCES, 'sim');
  const texte = readdirSync(dossier).filter((f) => /^\d.*\.js$/.test(f)).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
  return new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
}

const TR = chargerMoteur();
const SIM = chargerSim(TR);
const O = SIM.outils;
let fautes = 0, ok = 0;
function verifier(cond, message) {
  if (cond) { ok++; console.log(`  ✓  ${message}`); }
  else { fautes++; console.log(`  ✗  ${message}`); }
}
function titre(t) { console.log(`\n${t}`); }

// Ordre d'un humain du camp c pour le prochain tick (format du journal du moteur : [camp, n°, …ordre]).
const humain = (c, o) => [c, 0, ...o];
function jouer(graine, config, max = 30000) {
  const s = new TR.Simulation(SIM, graine, config);
  while (!s.resultat && s.k() < max) s.avancer([]);
  return s;
}
function heure(s) { return (s.etat.k + 1) * O.TICK; }
function avancerJusqua(s, t) { while (heure(s) < t && !s.resultat) s.avancer([]); }
function evenementsDepuis(s, n) { return s.etat.ev.filter((v) => v[0] > n); }

// --------------------------------------------------------------------------
titre('1. Données des 20 niveaux');
{
  const N = O.NIVEAUX;
  verifier(N.length === 20, `20 niveaux (${N.length})`);
  let bons = true, raisons = [];
  N.forEach((L, i) => {
    const n = i + 1, eq = O.EQUIPES[L.m];
    const pb = (m) => { bons = false; raisons.push(`niveau ${n} : ${m}`); };
    if (!eq) return pb(`mode inconnu ${L.m}`);
    if (!L.n.includes(0)) pb('le joueur (marin 0) est absent');
    if (new Set(L.n).size !== L.n.length || L.n.some((c) => c < 0 || c >= eq.length)) pb('marins présents invalides');
    const equipes = new Set(L.n.map((c) => eq[c]));
    if (L.m !== 'geant' && equipes.size < 2) pb('une seule équipe');
    if (!(L.e[0] > 0 && L.e[0] < L.e[1] && L.e[1] <= 100)) pb('seuils des étoiles');
    if (!L.ma.length || L.ma.length > 3 || L.ma.some((x) => x < 0 || x > 2)) pb('manches');
    if (!(L.zo >= 1 && L.zo <= 3)) pb('hauteurs de frappe');
    if (!(L.d >= 20 && L.d <= 60)) pb('durée des manches');
    if ((L.fo && (L.fo < 1 || L.fo > 10)) || (L.fa && (L.fa < 1 || L.fa > 10))) pb('force des robots');
  });
  verifier(bons, `chaque niveau est cohérent${raisons.length ? ' — ' + raisons.join(' ; ') : ''}`);
  verifier(N[0].zo === 1 && N[1].zo === 2 && N[2].zo === 3, 'niveaux 1 à 3 : frappe en haut, puis en bas, puis les deux');
  verifier(N.some((L) => L.m === 'geant') && N[N.length - 1].m === 'geant', 'la Grande Pieuvre revient en dernier niveau');
  verifier([0, 1, 2, 3].every((f) => N.some((L) => O.FAMILLE[L.m] === f)), 'la carrière passe par les deux navires, le chacun pour soi, les duos et la Grande Pieuvre');
}

// --------------------------------------------------------------------------
titre('2. Jugement d\'un geste');
{
  // Duel en ligne : le marin 0 est un humain, le 1 un robot.
  const cfg = TR.configMode(SIM, { mode: 'duel', niveau: 2 }, 1, 11);
  const essai = (ecart) => {
    const s = new TR.Simulation(SIM, 11, cfg);
    let o = null;
    while (!o && s.k() < 2000) { s.avancer([]); o = s.etat.ph === 1 && s.etat.ob.find((x) => x[O.O.C] === 0 && x[O.O.TA] > heure(s) + 300 && x[O.O.SRC] < 0); }
    const id = o[O.O.ID], tG = o[O.O.TA] + ecart, zone = o[O.O.Z];
    avancerJusqua(s, tG - 100);
    const n0 = s.etat.ne;
    s.avancer([humain(0, [1, zone, Math.floor(tG / O.TICK), tG % O.TICK])]);
    const ev = evenementsDepuis(s, n0).find((v) => v[2] === O.EV.COUP && v[3] === 0 && v[4] === id);
    return ev ? ev[5] : 0;
  };
  verifier(essai(0) === 1, 'geste pile à l\'heure : Parfait');
  verifier(essai(40) === 1 && essai(-40) === 1, 'geste à 40 ms : Parfait');
  verifier(essai(100) === 2 && essai(-100) === 2, 'geste à 100 ms : Bien');
  verifier(essai(170) === 3 && essai(-170) === 3, 'geste à 170 ms : Juste');

  // Frappe dans le vide, rame bloquée, geste trop rapproché, trop tôt ou trop tard.
  const s = new TR.Simulation(SIM, 11, cfg);
  while (s.etat.ph !== 1) s.avancer([]);
  avancerJusqua(s, s.etat.t0 + 300);
  let t = heure(s), n0 = s.etat.ne;
  s.avancer([humain(0, [1, 0, Math.floor(t / O.TICK), 0])]);
  const vide = evenementsDepuis(s, n0).some((v) => v[2] === O.EV.VIDE && v[3] === 0);
  verifier(vide && s.etat.bl[0] > t, 'frappe dans le vide : la rame se bloque un instant');
  const dg = s.etat.dg[0];
  s.avancer([humain(0, [1, 1, Math.floor((t + 60) / O.TICK), (t + 60) % O.TICK])]);
  verifier(s.etat.dg[0] === dg, `geste 60 ms après le précédent : refusé (${O.ECART_GESTE} ms au moins)`);
  t = heure(s);
  const loin = t + O.FUTUR + 200;
  verifier(SIM.valide(s.etat, 0, [1, 0, Math.floor(loin / O.TICK), loin % O.TICK]) === false, 'geste trop loin dans le futur : refusé');
  avancerJusqua(s, t + O.PASSE + 600);
  const vieux = t + 200;
  verifier(SIM.valide(s.etat, 0, [1, 0, Math.floor(vieux / O.TICK), vieux % O.TICK]) === false, 'geste trop loin dans le passé : refusé');
  verifier(SIM.valide(s.etat, 1, [1, 0, Math.floor(heure(s) / O.TICK), 0]) === true || s.etat.ctl[1] !== 0, 'ordre d\'un robot : la simulation joue elle-même ses coups');
}

// --------------------------------------------------------------------------
titre('3. Renvoi et canon d\'équipe');
{
  // Renvoi : un coup parfait en duel en ligne envoie un objet au marin d'en face.
  const cfg = TR.configMode(SIM, { mode: 'duel', niveau: 2 }, 1, 23);
  const s = new TR.Simulation(SIM, 23, cfg);
  let renvoi = false, essais = 0;
  while (!renvoi && essais < 12 && !s.resultat) {
    let o = null;
    while (!o && !s.resultat) { s.avancer([]); o = s.etat.ph === 1 && s.etat.ob.find((x) => x[O.O.C] === 0 && x[O.O.TA] > heure(s) + 300); }
    if (!o) break;
    const tG = o[O.O.TA], n0 = s.etat.ne;
    avancerJusqua(s, tG - 100);
    s.avancer([humain(0, [1, o[O.O.Z], Math.floor(tG / O.TICK), tG % O.TICK])]);
    const ev = evenementsDepuis(s, n0).find((v) => v[2] === O.EV.COUP && v[3] === 0 && v[4] === o[O.O.ID]);
    if (ev && ev[8] === 1 && ev[9] && s.etat.ob.some((x) => x[O.O.ID] === ev[9] && x[O.O.C] === 1 && x[O.O.SRC] === 0)) renvoi = true;
    essais++;
  }
  verifier(renvoi, 'coup parfait : l\'objet repart chez le marin d\'en face (il vient du marin 0)');

  // Canon : jauge pleine, le marin 0 appuie, son coéquipier aussi : deux boulets chez l'équipe adverse.
  const c2 = TR.configMode(SIM, { mode: 'deux', niveau: 2 }, 2, 5);
  const s2 = new TR.Simulation(SIM, 5, c2);
  while (s2.etat.ph !== 1) s2.avancer([]);
  avancerJusqua(s2, s2.etat.t0 + 500);
  const eq = s2.etat.eq[0], adv = 1 - eq;
  s2.etat.jg[eq] = s2.etat.jm[eq];
  const coeq = [1, 2, 3].find((c) => s2.etat.eq[c] === eq && s2.etat.ctl[c] === 0);
  verifier(O.canonPret(s2.etat, eq), 'jauge pleine : canon prêt');
  const n0 = s2.etat.ne;
  s2.avancer([humain(0, [2])]);
  verifier(evenementsDepuis(s2, n0).some((v) => v[2] === O.EV.CANON_OUVERT), 'le premier qui appuie ouvre la fenêtre du canon');
  if (coeq !== undefined) s2.avancer([humain(coeq, [2])]);
  avancerJusqua(s2, heure(s2) + O.CANON_FENETRE + 200);
  const tir = evenementsDepuis(s2, n0).find((v) => v[2] === O.EV.CANON_TIR);
  const boulets = s2.etat.ob.filter((x) => x[O.O.TY] === 4 && s2.etat.eq[x[O.O.C]] === adv).length;
  verifier(tir && tir[4] >= (coeq !== undefined ? 2 : 1) && boulets >= tir[4], `le canon tire un boulet par marin qui a appuyé (${tir ? tir[4] : 0} tirés, ${boulets} en vol chez l'adversaire)`);
}

// --------------------------------------------------------------------------
titre('4. Les 20 niveaux joués par des robots');
{
  const P = 8;
  let finies = true, gagnables = [], etoiles3 = [], ordre = [], lents = [];
  for (let n = 1; n <= 20; n++) {
    const L = O.NIVEAUX[n - 1];
    const victoires = { 3: 0, 9: 0 };
    let trois = 0;
    for (const f0 of [3, 9]) {
      for (let g = 1; g <= P; g++) {
        const s = jouer((g * 40503 + n * 977) >>> 0, { niv: n, camps: 8, f0, ctl: [2, 1, 1, 1, 1, 1, 1, 1] });
        if (!s.resultat) { finies = false; continue; }
        const e = s.etat, v = s.resultat.gagnant >= 0 && s.resultat.gagnant === e.eq[0];
        if (v) { victoires[f0]++; if (f0 === 9 && O.note(e, 0) >= L.e[1]) trois++; }
        if (s.k() * O.TICK > (L.d * L.ma.length + 30) * 1000) lents.push(n);
      }
    }
    if (!victoires[9]) gagnables.push(n);
    if (!trois) etoiles3.push(n);
    if (victoires[9] < victoires[3]) ordre.push(n);
  }
  verifier(finies, 'chaque partie se termine');
  verifier(!lents.length, `chaque partie dure ce que prévoit le niveau${lents.length ? ' — trop longues : ' + [...new Set(lents)].join(', ') : ''}`);
  verifier(!gagnables.length, `chaque niveau peut être gagné par un bon joueur${gagnables.length ? ' — jamais gagné : ' + gagnables.join(', ') : ''}`);
  verifier(!etoiles3.length, `les 3 étoiles sont possibles à chaque niveau${etoiles3.length ? ' — jamais : ' + etoiles3.join(', ') : ''}`);
  verifier(!ordre.length, `un joueur précis gagne au moins aussi souvent qu'un joueur maladroit${ordre.length ? ' — sauf niveaux ' + ordre.join(', ') : ''}`);
  const premiers = O.NIVEAUX.slice(0, 3).map((L) => L.fo || 3), derniers = O.NIVEAUX.slice(15).map((L) => L.fo || L.fa || 3);
  verifier(Math.max(...premiers) < Math.min(...derniers), `robots plus forts en fin de carrière (début ${premiers.join('/')}, fin ${derniers.join('/')})`);
}

// --------------------------------------------------------------------------
titre('5. Modes en ligne entre robots');
{
  for (const mode of O.MODES) {
    let finies = 0, coherents = 0, forts = 0, P = 4;
    for (let g = 1; g <= P; g++) {
      const cfg = TR.configMode(SIM, { mode, niveau: 2 }, 1, g);
      cfg.ctl = cfg.ctl.map(() => 2);
      const s = jouer(g * 99991, cfg);
      if (!s.resultat) continue;
      finies++;
      const r = s.resultat, e = s.etat;
      const tot = O.totaux(e);
      if (mode === 'geant' ? (r.gagnant === 0 || r.gagnant === -1) : (r.gagnant === -1 || tot[r.gagnant] === Math.max(...tot))) coherents++;
      // Mêmes parties, le camp 0 seul fort (niveau 3) et ses adversaires faibles (niveau 1).
      if (mode !== 'geant') {
        const c2 = TR.configMode(SIM, { mode, niveau: 1 }, 1, g);
        c2.ctl = c2.ctl.map((x, c) => (e.eq[c] === e.eq[0] ? 3 : 1));
        const s2 = jouer(g * 99991, c2);
        if (s2.resultat && s2.resultat.gagnant === s2.etat.eq[0]) forts++;
      } else forts++;
    }
    verifier(finies === P && coherents === P, `${mode} : ${finies}/${P} parties finies, résultat cohérent`);
    verifier(forts >= P - 1, `${mode} : l'équipe des robots forts gagne ${forts}/${P}`);
  }
}

console.log(`\n${fautes ? `✗ ${fautes} contrôle(s) en échec` : `Tempête de cocos : tout est bon (${ok} contrôles)`}`);
process.exit(fautes ? 1 : 0);
