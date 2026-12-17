#!/usr/bin/env node
// ==========================================================================
// tester-volcan-boum.mjs — critères de réussite de « Volcan Boum »
// (cahier des charges du propriétaire ; docs/cadrage-volcan-boum.md)
//
//   node scripts/tester-volcan-boum.mjs            tous les contrôles (moins d'une minute)
//   node scripts/tester-volcan-boum.mjs --niveaux  ajoute le détail de la difficulté de chaque niveau
//
// Le test lit la simulation du jeu PUBLIÉ (bloc <script id="jel-sim"> de
// games/volcan-boum/index.html) et la fait tourner sous Node, sans navigateur
// ni réseau, avec le moteur temps réel du site (public/temps-reel/moteur.js).
//
//   1. Bombe      : elle explose 20 ticks (1 s) après le lancer, à l'endroit du
//                   marqueur ; portée ramenée entre 2 et 10 m.
//   2. Esquive    : un dragonneau au centre du marqueur, qui part en courant
//                   0,3 s après le lancer, n'est pas dans le cratère.
//   3. Cratère    : il reste jusqu'à la fin de la manche ; un dragonneau sans
//                   sol sous les pieds tombe et prend son rang.
//   4. Points     : nombre de combattants − rang ; étoiles du parcours solo
//                   (aucun souffle d'adversaire : 3 ; 2 au plus : 2 ; sinon 1).
//   5. Manche     : si plus aucun vrai joueur n'est debout, l'île s'effondre
//                   tout de suite (parties entre robots non touchées).
//   6. Robots     : 100 manches à 4 et 100 à 8, toutes finies en 131 s au plus ;
//                   manche médiane de 60 à 120 s ; moins de 1 ms par tick à 8.
//   7. Niveaux    : un robot moyen à la place du joueur gagne presque toujours
//                   le niveau 1 et rarement le niveau 20.
// ==========================================================================
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JEU = 'volcan-boum';
const DETAIL_NIVEAUX = process.argv.includes('--niveaux');

// --- chargement : le moteur du site, puis la simulation du jeu publié ---
globalThis.window = globalThis;
await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
const TR = globalThis.JEL_TR;
const page = await readFile(path.join(RACINE, 'games', JEU, 'index.html'), 'utf8');
const bloc = /<script id="jel-sim">([\s\S]*?)<\/script>/.exec(page);
if (!bloc) { console.error(`✗ ${JEU} : bloc jel-sim introuvable`); process.exit(1); }
const masques = ['self', 'globalThis', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'navigator', 'location', 'document', 'localStorage', 'indexedDB'];
// eslint-disable-next-line no-new-func
const SIM = new Function('window', ...masques, `"use strict";\n${bloc[1]}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = SIM.outils, C = O.C, U = 256, TICKS_S = 20;

let echecs = 0;
function verifier(nom, condition, detail) {
  if (condition) console.log(`  ✓  ${nom}${detail ? ` — ${detail}` : ''}`);
  else { echecs++; console.log(`  ✗  ${nom}${detail ? ` — ${detail}` : ''}`); }
}
const secondes = (t) => (t / TICKS_S).toFixed(1).replace('.', ',') + ' s';
const mediane = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };

// Petite partie pilotée à la main : ordres [camp, ordre] du tick suivant.
function partie(config, graine) {
  const s = new TR.Simulation(SIM, graine, config);
  let seq = 0;
  return {
    s,
    tick(ordres = []) { s.avancer(ordres.map(([c, o]) => [c, ++seq].concat(o))); O.sorties.length = 0; },
    jusquAuJeu() { while (s.etat.ph !== 1) this.tick(); },
  };
}
// Place un combattant (et le remet debout, immobile, sans recul).
function poser(f, x, y) { f.x = x; f.y = y; f.m = -1; f.kt = 0; f.kx = 0; f.ky = 0; f.v = 1; }
// Point de l'anneau de la Caldeira : rayon r (U), direction a (sur 64).
const point = (r, a) => [Math.trunc(r * O.cs(a) / 1024), Math.trunc(r * O.sn(a) / 1024)];

// --------------------------------------------------------------------------
console.log('1. Bombe');
{
  // deux joueurs humains, parcours solo niveau 1 (ni éruption, ni grosses bombes)
  const p = partie({ ligne: 1, so: 1, camps: 2, ctl: [0, 0] }, 1234);
  p.jusquAuJeu();
  const e = p.s.etat, [A, B] = e.f;
  e.bs.length = 0;
  poser(A, ...point(2688, 0)); poser(B, ...point(2688, 32));
  A.b = 1; A.d = 16;
  const cible = point(2688, 10);
  const attendu = O.pointDeLancer(e, A, cible[0], cible[1]);
  p.tick([[0, [2, cible[0], cible[1]]]]);
  const t0 = e.t, b = e.bv[0];
  verifier('la bombe part', e.bv.length === 1 && A.b === 0 && b.o === 0);
  verifier('elle vise le point du marqueur', b && b.x === attendu[0] && b.y === attendu[1], `${(Math.hypot(b.x - A.x, b.y - A.y) / U).toFixed(1)} m`);
  let tBoum = -1;
  for (let i = 0; i < 40 && tBoum < 0; i++) { const avant = e.c.length; p.tick(); if (e.c.length > avant) tBoum = e.t; }
  verifier('elle explose 1 s après le lancer', tBoum - (t0 - 1) === C.vol, `${tBoum - (t0 - 1)} ticks`);
  verifier('le cratère est au centre du marqueur', e.c[0] === attendu[0] && e.c[1] === attendu[1] && e.c[2] === C.cratere, `rayon ${(e.c[2] / U).toFixed(1)} m`);
  // portée : trop près → 2 m ; trop loin → 10 m (× échelle de l'île)
  const pres = O.pointDeLancer(e, A, A.x + 10, A.y), loin = O.pointDeLancer(e, A, A.x + 40 * U, A.y);
  verifier('portée minimale de 2 m', Math.abs(Math.hypot(pres[0] - A.x, pres[1] - A.y) - C.porteeMin) <= 2);
  verifier('portée maximale de 10 m', Math.abs(Math.hypot(loin[0] - A.x, loin[1] - A.y) - O.porteeMax(e)) <= 2 && O.porteeMax(e) === C.porteeMax);
  // ordre refusé sans bombe
  verifier('pas de lancer sans bombe', SIM.valide(e, 0, [2, 0, 0]) === false);
}

console.log('2. Esquive');
{
  const p = partie({ ligne: 1, so: 1, camps: 2, ctl: [0, 0] }, 77);
  p.jusquAuJeu();
  const e = p.s.etat, [A, B] = e.f;
  e.bs.length = 0;
  poser(A, ...point(2688, 0)); A.b = 1;
  const cible = point(2688, 9);
  poser(B, cible[0], cible[1]);
  p.tick([[0, [2, cible[0], cible[1]]]]);
  const marqueur = [e.bv[0].x, e.bv[0].y];
  // 0,3 s de réaction, puis course le long de l'anneau (sens qui s'éloigne du lanceur)
  for (let i = 0; i < 6; i++) p.tick();
  const dir = O.dir16(-O.sn(9), O.cs(9));   // tangente à l'anneau
  p.tick([[1, [1, dir]]]);
  for (let i = 0; i < 40; i++) p.tick();
  const d = Math.hypot(B.x - marqueur[0], B.y - marqueur[1]);
  verifier('le dragonneau sort du marqueur à temps', B.v === 1, `${(d / U).toFixed(1)} m du centre, cratère de ${(C.cratere / U).toFixed(1)} m`);
  verifier('le souffle l’a poussé (compté comme souffle d’adversaire)', B.so === 1 && A.lh === 1);
  verifier('le lanceur, à plus de 4 m, n’est pas soufflé', A.so === 0 && A.v === 1);
}

console.log('3. Cratère et chute');
{
  const p = partie({ ligne: 1, so: 1, camps: 3, ctl: [0, 0, 0] }, 99);
  p.jusquAuJeu();
  const e = p.s.etat, [A, B, Cc] = e.f;
  e.bs.length = 0;
  poser(A, ...point(2688, 0)); poser(B, ...point(2688, 21)); poser(Cc, ...point(2688, 42));
  A.b = 1;
  const cible = point(2688, 9);
  p.tick([[0, [2, cible[0], cible[1]]]]);
  for (let i = 0; i < 25; i++) p.tick();
  const [cx, cy, cr] = e.c;
  verifier('le cratère est creusé', e.c.length === 3 && !O.sol(e, cx, cy, 0));
  for (let i = 0; i < 600; i++) p.tick();
  verifier('il est toujours là 30 s plus tard', e.c.length >= 3 && e.c[0] === cx && e.c[1] === cy && e.c[2] === cr && !O.sol(e, cx, cy, 0));
  verifier('le sol autour reste du sol', O.sol(e, cx + cr + 64, cy, 0) || O.sol(e, cx - cr - 64, cy, 0));
  // un dragonneau posé dans le cratère tombe au tick suivant et prend le dernier rang
  poser(B, cx, cy);
  p.tick();
  verifier('un dragonneau sans sol tombe', B.v === 0 && B.tc === e.t);
  verifier('il prend le dernier rang des debout', B.rg === 3, `rang ${B.rg} sur 3`);
  // le dernier tombe : la manche finit, le survivant est 1er
  poser(Cc, cx, cy);
  p.tick();
  verifier('le dernier debout gagne la manche', A.rg === 1 && Cc.rg === 2 && e.ph === 3);
  verifier('points = combattants − rang', A.p === 2 && Cc.p === 1 && B.p === 0, `${A.p} / ${Cc.p} / ${B.p}`);
}

console.log('4. Étoiles du parcours solo');
{
  for (const [souffles, etoiles] of [[0, 3], [1, 2], [2, 2], [3, 1], [7, 1]]) {
    const p = partie({ ligne: 1, so: 5, camps: 2, ctl: [0, 0] }, 5 + souffles);
    p.jusquAuJeu();
    const e = p.s.etat;
    e.bs.length = 0; e.eu = 0;
    poser(e.f[0], ...point(2688, 0));
    e.f[0].so = souffles;
    e.c.push(e.f[1].x, e.f[1].y, C.cratere);
    p.tick();
    const r = p.s.resultat;
    verifier(`${souffles} souffle(s) d’adversaire : ${etoiles} étoile(s)`, r && r.gagnant === 0 && r.etoiles === etoiles);
  }
  const p = partie({ ligne: 1, so: 5, camps: 3, ctl: [0, 0, 0] }, 8);
  p.jusquAuJeu();
  const e = p.s.etat;
  e.c.push(e.f[0].x, e.f[0].y, C.cratere);
  p.tick();
  const r = p.s.resultat;
  verifier('la chute du joueur finit le niveau aussitôt (défaite, 0 étoile)', r && r.gagnant === -1 && r.etoiles === 0 && r.raison === 'chute');
}

console.log('5. Manche sans vrai joueur debout');
{
  // en ligne à 4 : un humain (place 0) et trois robots
  const p = partie({ ligne: 1, mode: 'ffa4', carte: 'caldeira', niveau: 2, camps: 4, ctl: [0, 2, 2, 2] }, 4242);
  p.jusquAuJeu();
  const e = p.s.etat;
  for (let i = 0; i < 100 && e.f[0].v; i++) p.tick();
  const debout = e.f.filter((f) => f.v).length;
  if (e.f[0].v) { e.c.push(e.f[0].x, e.f[0].y, C.cratere); p.tick(); }
  verifier('le joueur tombe', e.f[0].v === 0);
  p.tick();
  verifier('l’île s’effondre au tick suivant', e.te === e.f[0].tc + 1 && e.te < C.effondrement, `effondrement à ${secondes(e.te)} au lieu de ${secondes(C.effondrement)}`);
  let n = 0;
  while (e.ph === 1 && n < 2000) { p.tick(); n++; }
  verifier('la manche finit en quelques secondes', e.ph !== 1 && n <= 16 * TICKS_S, `${secondes(n)} (${debout - 1} robots encore debout au départ)`);
  // entre robots seuls : rien de tel
  const q = partie({ ligne: 1, mode: 'ffa4', carte: 'caldeira', niveau: 2, camps: 4, ctl: [2, 2, 2, 2] }, 4242);
  q.jusquAuJeu();
  q.tick();
  verifier('entre robots, l’effondrement garde son heure', q.s.etat.h0 === 0 && q.s.etat.te === C.effondrement);
}

console.log('6. Manches entre robots');
// Joue des matchs entiers entre robots ; renvoie la durée de chaque manche (ticks de jeu) et le temps de calcul.
function matchsEntreRobots(mode, places, niveau, matchs, graine0) {
  const durees = [];
  let ticks = 0, ms = 0;
  for (let m = 0; m < matchs; m++) {
    const carte = SIM.cartes[m % SIM.cartes.length];
    const s = new TR.Simulation(SIM, graine0 + m * 7919, { ligne: 1, mode, carte, niveau, camps: places, ctl: new Array(places).fill(niveau) });
    let phase = s.etat.ph;
    const t0 = performance.now();
    while (!s.resultat && s.k() < 5 * 3200) {
      s.avancer([]);
      O.sorties.length = 0;
      const e = s.etat;
      if (phase === 1 && e.ph !== 1) durees.push(e.t);
      phase = e.ph;
    }
    ms += performance.now() - t0;
    ticks += s.k();
    if (!s.resultat) durees.push(Infinity);
  }
  return { durees, msTick: ms / ticks };
}
const r4 = matchsEntreRobots('ffa4', 4, 2, 20, 1001);
const r8 = matchsEntreRobots('ffa8', 8, 2, 20, 2002);
for (const [nom, r] of [['à 4', r4], ['à 8', r8]]) {
  const max = Math.max(...r.durees);
  verifier(`${r.durees.length} manches ${nom}, toutes finies en 131 s au plus`, r.durees.length === 100 && max <= 131 * TICKS_S, `la plus longue : ${secondes(max)}`);
  const med = mediane(r.durees);
  verifier(`manche médiane ${nom} entre 60 et 120 s`, med >= 60 * TICKS_S && med <= 120 * TICKS_S, secondes(med));
}
verifier('moins de 1 ms de calcul par tick à 8', r8.msTick < 1, `${r8.msTick.toFixed(3).replace('.', ',')} ms (à 4 : ${r4.msTick.toFixed(3).replace('.', ',')} ms)`);

console.log('7. Difficulté du parcours solo (robot moyen à la place du joueur)');
// Le joueur est remplacé par un robot de niveau 2 (place 0) ; le niveau reste celui du parcours.
function tauxNiveau(niveau, essais) {
  let gagnes = 0, duree = 0;
  for (let k = 0; k < essais; k++) {
    const cfg = O.configSolo(niveau);
    cfg.ctl = [2].concat(cfg.ctl.slice(1));
    const s = new TR.Simulation(SIM, 9000 + niveau * 131 + k * 17, cfg);
    while (!s.resultat && s.k() < 3200) { s.avancer([]); O.sorties.length = 0; }
    if (s.resultat && s.resultat.gagnant === 0) gagnes++;
    duree += s.etat.t;
  }
  return { taux: gagnes / essais, duree: duree / essais };
}
const essais = DETAIL_NIVEAUX ? 60 : 24;
const taux = [];
for (let n = 1; n <= SIM.niveaux; n++) taux.push(tauxNiveau(n, essais));
if (DETAIL_NIVEAUX) for (let n = 1; n <= SIM.niveaux; n++) console.log(`     niveau ${String(n).padStart(2)} : ${Math.round(taux[n - 1].taux * 100)} % gagnés, ${secondes(taux[n - 1].duree)} en moyenne`);
const pct = (v) => Math.round(v * 100) + ' %';
verifier('niveau 1 gagné presque toujours', taux[0].taux >= 0.8, pct(taux[0].taux));
const debut = (taux[0].taux + taux[1].taux + taux[2].taux) / 3, finP = (taux[17].taux + taux[18].taux + taux[19].taux) / 3;
verifier('niveaux 18 à 20 gagnés rarement', finP <= 0.35, pct(finP));
verifier('le parcours devient plus dur', debut - finP >= 0.4, `${pct(debut)} au début, ${pct(finP)} à la fin`);

console.log(echecs ? `\n✗ ${echecs} contrôle(s) en échec` : '\n✓ Volcan Boum : tout est bon');
process.exit(echecs ? 1 : 0);
