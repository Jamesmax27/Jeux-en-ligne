#!/usr/bin/env node
// ==========================================================================
// tester-arene-du-vide.mjs — critères de réussite d'« Arène du Vide »
// (décisions du propriétaire ; docs/cadrage-arene-du-vide.md)
//
//   node scripts/tester-arene-du-vide.mjs            tous les contrôles (moins d'une minute)
//   node scripts/tester-arene-du-vide.mjs --defis    ajoute le détail de chaque défi
//
// Le test lit la simulation du jeu PUBLIÉ (bloc <script id="jel-sim"> de
// games/arene-du-vide/index.html) et la fait tourner sous Node, sans navigateur
// ni réseau, avec le moteur temps réel du site (public/temps-reel/moteur.js).
// Les modes joués jusqu'au bout, la force des robots, l'équité des camps et
// le serveur sont contrôlés par scripts/tester-temps-reel.mjs : pas ici.
//
//   1. Arènes     : objectifs joignables depuis chaque apparition (aller et
//                   retour), drapeaux ramenés sans portail, rien dans un mur ni
//                   dans le vide, symétrie de tout (carte des robots comprise) ;
//                   gravité faible au temple, dans l'épave, la Chute et le vaisseau ;
//                   21 arènes ; drapeau dans les 6 premières et les arènes à deux
//                   bases, zones ailleurs ; arène sans la règle remplacée (graine) ;
//                   carte des robots bâtie par morceaux (menus) = bâtie d'un coup.
//   2. Physique   : saut ≈ 1,15 m, double saut plus haut, pas de traversée de mur.
//   3. Positions  : BOUGER vraisemblable accepté ; trop loin, à travers un mur,
//                   ancienne vie ou portail sans sortie refusés ; recalage accepté.
//   4. Tirs       : le tireur a raison (position affichée 5 ticks plus tôt) ;
//                   cadence, origine, portée et point touché trop loin refusés ;
//                   deux pilotes s'éliminent au même tick ; égalité à la limite.
//   5. Drapeau    : prise, capture, drapeau lâché à l'entrée d'un portail ;
//                   entre robots : des captures dans chaque arène à drapeau,
//                   aucun portail.
//   6. Zones      : des zones prises dans chaque arène à zones, entre robots.
//   7. Équipes    : changement d'équipe pendant l'échauffement entre amis ;
//                   jamais contre des robots, jamais après l'échauffement.
//   8. Défis      : 35 défis, chacun sur son arène et avec sa règle, un par
//                   nouvelle arène (21 à 35) ; objectifs des étoiles possibles ;
//                   chaque défi gagné par un robot difficile à la place du
//                   joueur (quelques graines).
//   9. Textes     : mêmes clés et mêmes {variables} dans les 5 langues.
//  10. Code       : aucune fonction déclarée deux fois dans la portée commune
//                   (la seconde remplacerait la première sans erreur).
// ==========================================================================
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JEU = 'arene-du-vide';
const DETAIL_DEFIS = process.argv.includes('--defis');
const debut = performance.now();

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
const O = SIM.outils, R = O.R, TICK = O.TICK;
const { controlerArene } = await import(pathToFileURL(path.join(RACINE, 'sources', JEU, 'outils', 'controle-arenes.mjs')).href);

let echecs = 0;
function verifier(nom, condition, detail) {
  if (condition) console.log(`  ✓  ${nom}${detail ? ` — ${detail}` : ''}`);
  else { echecs++; console.log(`  ✗  ${nom}${detail ? ` — ${detail}` : ''}`); }
}
const f1 = (v) => v.toFixed(1).replace('.', ',');
const f2 = (v) => v.toFixed(2).replace('.', ',');
const cm = (v) => Math.round(v * 100);

// Petite partie pilotée à la main : ordres [camp, ordre] du tick suivant.
function partie(config, graine) {
  const s = new TR.Simulation(SIM, graine, config);
  let seq = 0;
  return {
    s,
    get e() { return s.etat; },
    tick(ordres = []) { s.avancer(ordres.map(([c, o]) => [c, ++seq].concat(o))); O.sorties(); },
    ticks(n) { for (let i = 0; i < n; i++) this.tick(); },
    jusquAuJeu() { let n = 0; while (s.etat.ph !== 2 && n++ < 1000) this.tick(); },
  };
}
// Pose un pilote (sans passer par la simulation : contrôles seulement), immobile, au sol, accepté maintenant.
function poser(e, c, x, y, z) {
  const p = e.p[c];
  p.x = x; p.y = y; p.z = z; p.vx = 0; p.vy = 0; p.vz = 0; p.s = 1; p.d2 = 0; p.kb = e.k | 0;
}
const bouger = (p, x, y, z, tp = p.tp, nv = p.nv) => [O.O_BOUGER, cm(x), cm(y), cm(z), Math.round(O.angleNorm(p.l) * 1000), 0, 1, tp, nv, 0, 0, 0];
// Rayon tiré de l'œil de p vers le milieu du corps de la cible posée en (x, y, z) : [ordre, distance, zone].
function rayonVers(A, p, cible, x, y, z, kv) {
  const ox = p.x, oy = p.y + R.oeil, oz = p.z;
  const l = O.lacetDe(x - ox, z - oz), t = O.tangageDe(x - ox, y + 0.9 - oy, z - oz);
  const V = O.versDe(l, t, [0, 0, 0]);
  const mur = O.rayon(A, ox, oy, oz, V[0], V[1], V[2], R.portee);
  const h = O.rayonPilote(x, y, z, ox, oy, oz, V[0], V[1], V[2], mur);
  const d = h ? h[0] : mur, zone = h ? h[1] : 0;
  return [O.O_RAYON, h ? cible : -1, zone, cm(ox), cm(oy), cm(oz), Math.round(O.angleNorm(l) * 1000), Math.round(t * 1000), cm(d), kv];
}
// Deux points de navigation au même niveau, de vue dégagée, à une distance entre dmin et dmax.
function paireDegagee(A, nav, dmin, dmax) {
  for (let i = 0; i < nav.P.length; i++) for (let j = i + 1; j < nav.P.length; j++) {
    const a = nav.P[i], b = nav.P[j];
    if (a.special || b.special || Math.abs(a.y - b.y) > 0.05 || O.graviteEn(A, a.x, a.y + 0.9, a.z) !== 1) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < dmin || d > dmax) continue;
    if (O.vueLibre(A, a.x, a.y + R.oeil, a.z, b.x, b.y + 0.9, b.z) && O.vueLibre(A, a.x, a.y + 0.9, a.z, b.x, b.y + 0.9, b.z) && O.libre(A, a.x, a.y + 0.05, a.z) && O.libre(A, b.x, b.y + 0.05, b.z)) return [a, b];
  }
  return null;
}
// Deux points de navigation au même niveau, à moins de 3,5 m, séparés par un mur aux deux hauteurs du corps.
function paireMur(A, nav) {
  for (let i = 0; i < nav.P.length; i++) for (let j = 0; j < nav.P.length; j++) {
    const a = nav.P[i], b = nav.P[j];
    if (i === j || a.special || b.special || Math.abs(a.y - b.y) > 0.05) continue;
    const d = Math.hypot(a.x - b.x, a.z - b.z);
    if (d < 1.5 || d > 3.5) continue;
    const ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
    if (O.rayon(A, a.x, a.y + 0.9, a.z, ux, 0, uz, d) < d - 0.5 && O.rayon(A, a.x, a.y + 1.35, a.z, ux, 0, uz, d) < d - 0.5) return [a, b];
  }
  return null;
}

// --------------------------------------------------------------------------
console.log('1. Arènes');
// Dans les menus, le jeu bâtit la carte des robots par morceaux (jeu/84-cartes.js) ; le serveur et les autres
// appareils la bâtissent d'un coup. Elle doit être la même : bâtie ici à tour de rôle, par morceaux de taille
// variable, dans une seconde copie de la simulation, puis comparée.
{
  // eslint-disable-next-line no-new-func
  const O2 = new Function('window', ...masques, `"use strict";\n${bloc[1]}\nreturn window.JEL_SIM;`)({ JEL_TR: TR }).outils;
  const ids = ['temple', 'caserne', 'train'], reste = ids.slice();
  let h = 7, tours = 0;
  while (O2.navPreparer && reste.length && tours < 1e6) {
    for (const id of reste.slice()) {
      h = (h * 1103515245 + 12345) >>> 0;
      if (O2.navPreparer(O2.arene(id), 1 + (h >>> 8) % 9)) reste.splice(reste.indexOf(id), 1);
    }
    tours++;
  }
  const empreinte = (nav) => JSON.stringify({ o: nav.o, n: nav.n, T: Array.from(nav.T), H: nav.H, P: nav.P, pads: nav.pads, teles: nav.teles, ascs: nav.ascs });
  const differentes = reste.length ? [] : ids.filter((id) => empreinte(O2.navDe(O2.arene(id))) !== empreinte(O.navDe(O.arene(id))));
  verifier('carte des robots bâtie par morceaux = bâtie d\'un coup', !!O2.navPreparer && !reste.length && !differentes.length,
    !O2.navPreparer ? 'navPreparer absent' : reste.length ? `pas finie : ${reste.join(', ')}` : differentes.length ? `différente : ${differentes.join(', ')}` : `${ids.join(', ')} en ${tours} tours`);
}
for (const id of O.NOMS_ARENES) {
  const r = controlerArene(O, id);
  verifier(`${id} : objectifs joignables, drapeaux sans portail, symétrie`, !r.fautes.length, r.fautes.length ? r.fautes.slice(0, 6).join(' ; ') : `${r.nav.P.length} points de navigation, ${r.A.teles.length} portails, ${r.A.pads.length} tremplins`);
}
for (const id of ['temple', 'epave', 'chute', 'vaisseau']) {
  const A = O.NOMS_ARENES.includes(id) ? O.arene(id) : null;
  verifier(`${id} : gravité faible`, A && A.grav.some((g) => g.g < 1), A ? A.grav.map((g) => f2(g.g)).join(', ') : 'arène absente');
}
verifier('21 arènes, déclarées comme cartes', O.NOMS_ARENES.length === 21 && SIM.cartes.length === 21 && SIM.cartes.every((c, i) => c === O.NOMS_ARENES[i]), SIM.cartes.join(', '));
// Règles de chaque arène (décision du propriétaire) : le drapeau dans les 6 premières et dans les arènes à deux
// bases ; des zones partout ailleurs. Une arène qui n'a pas la règle demandée est remplacée, d'après la graine.
{
  const drap = O.cartesPour(O.RG_DRAP).map((i) => O.NOMS_ARENES[i]), zone = O.cartesPour(O.RG_ZONE).map((i) => O.NOMS_ARENES[i]);
  const sansRegle = O.NOMS_ARENES.filter((id) => !drap.includes(id) && !zone.includes(id));
  verifier('drapeau dans les 6 premières arènes', O.NOMS_ARENES.slice(0, 6).every((id) => drap.includes(id)), `drapeau : ${drap.join(', ')}`);
  verifier('arènes sans drapeau : des zones', !sansRegle.length, sansRegle.length ? `sans règle : ${sansRegle.join(', ')}` : `zones : ${zone.length} arènes`);
  const fautes = [];
  for (const [mode, l] of [['e2drap', drap], ['e2zone', zone]]) {
    for (const carte of O.NOMS_ARENES) for (const graine of [7, 4242, 90001]) {
      const a = new TR.Simulation(SIM, graine, TR.configMode(SIM, { mode, carte, niveau: 2 }, 1, graine)).etat.ar;
      const b = new TR.Simulation(SIM, graine, TR.configMode(SIM, { mode, carte, niveau: 2 }, 1, graine)).etat.ar;
      const nom = O.NOMS_ARENES[a];
      if (a !== b) fautes.push(`${mode} ${carte} : remplacement différent d'un appareil à l'autre`);
      else if (!l.includes(nom)) fautes.push(`${mode} ${carte} → ${nom}, sans la règle`);
      else if (l.includes(carte) && nom !== carte) fautes.push(`${mode} ${carte} → ${nom} sans raison`);
    }
  }
  verifier('arène sans la règle remplacée par une arène qui l\'a, d\'après la graine', !fautes.length, fautes.slice(0, 4).join(' ; '));
}

// --------------------------------------------------------------------------
console.log('2. Physique');
{
  const A = O.arene('forge'), nav = O.navDe(A);
  // point au sol, gravité normale, 3 m libres au-dessus
  const P = nav.P.find((q) => !q.special && O.graviteEn(A, q.x, q.y + 0.9, q.z) === 1 && O.libre(A, q.x, q.y + 2.6, q.z) && O.libre(A, q.x, q.y + 1.6, q.z));
  const corps = () => ({ x: P.x, y: P.y, z: P.z, vx: 0, vy: 0, vz: 0, s: 1, d2: 0, l: 0, pd: 0, tc: 0, tp: 0 });
  // saut simple
  let c = corps(), haut = 0;
  O.mouvoir(A, c, 0, 0, 1, TICK, 1);
  for (let i = 0; i < 40; i++) { O.mouvoir(A, c, 0, 0, 0, TICK, 1); haut = Math.max(haut, c.y - P.y); }
  verifier('saut : environ 1,15 m (pas de 50 ms)', haut > 1.05 && haut < 1.3, `${f2(haut)} m, retombé au sol : ${c.s ? 'oui' : 'non'}`);
  // double saut au sommet du premier
  c = corps(); let haut2 = 0;
  O.mouvoir(A, c, 0, 0, 1, TICK, 1);
  for (let i = 0; i < 50; i++) { O.mouvoir(A, c, 0, 0, c.vy <= 0 && !c.d2 ? 1 : 0, TICK, 1); haut2 = Math.max(haut2, c.y - P.y); }
  verifier('double saut : plus haut que le saut', haut2 > haut + 0.8, `${f2(haut2)} m`);
  // course vers un mur : on ne passe pas
  let traverse = 0, essais = 0;
  for (const id of O.NOMS_ARENES) {
    const A2 = O.arene(id), paire = paireMur(A2, O.navDe(A2));
    if (!paire) continue;
    essais++;
    const [a, b] = paire, d = Math.hypot(b.x - a.x, b.z - a.z), k = { x: a.x, y: a.y, z: a.z, vx: 0, vy: 0, vz: 0, s: 1, d2: 0, l: 0, pd: 0, tc: 0, tp: 0 };
    for (let i = 0; i < 40; i++) O.mouvoir(A2, k, (b.x - a.x) / d, (b.z - a.z) / d, 0, TICK, 1);
    if (k.tp === 0 && O.vueLibre(A2, k.x, k.y + 0.9, k.z, b.x, b.y + 0.9, b.z) && Math.hypot(k.x - b.x, k.z - b.z) < d - 0.3) traverse++;
  }
  verifier('course de 2 s droit sur un mur : il arrête le pilote', essais >= 5 && traverse === 0, `${essais} arènes, ${traverse} traversée(s)`);
}

// --------------------------------------------------------------------------
console.log('3. Positions envoyées par l\'appareil (ordre BOUGER)');
{
  const g = partie({ ligne: 1, camps: 2, ctl: [0, 0] }, 4242);
  g.jusquAuJeu();
  const e = g.e, A = O.areneDe(e), nav = O.navDe(A), p = e.p[0];
  const [a] = paireDegagee(A, nav, 4, 12);
  poser(e, 0, a.x, a.y, a.z);
  g.tick([[0, bouger(p, a.x + 0.4, a.y, a.z)]]);
  verifier('déplacement vraisemblable accepté', Math.abs(p.x - (a.x + 0.4)) < 0.01, `x ${f2(p.x)}`);
  const x0 = p.x;
  g.tick([[0, bouger(p, a.x + 40, a.y, a.z)]]);
  verifier('40 m en un tick : refusé', p.x === x0);
  g.tick([[0, bouger(p, a.x + 0.8, a.y, a.z, p.tp, (p.nv + 999) % 1000)]]);
  verifier('position d\'une vie précédente : refusée', p.x === x0);
  const tp0 = p.tp, sansSortie = nav.P.find((q) => A.teles.every((t) => Math.hypot(q.x - t.dx, q.y - t.dy, q.z - t.dz) > 10));
  g.tick([[0, bouger(p, sansSortie.x, sansSortie.y, sansSortie.z, (tp0 + 1) % 1000)]]);
  verifier('portail annoncé loin de toute sortie : refusé', p.x === x0 && p.tp === tp0);
  const t = A.teles[0];
  g.tick([[0, bouger(p, t.dx, t.dy, t.dz, (tp0 + 1) % 1000)]]);
  verifier('portail annoncé à une sortie : accepté', Math.abs(p.x - t.dx) < 0.01 && p.tp === (tp0 + 1) % 1000);
  // à travers un mur : refusé, puis recalage (retour à la position de la simulation) accepté
  const paire = paireMur(A, nav) || (() => { const A2 = O.arene(O.NOMS_ARENES[e.ar === 0 ? 2 : 0]); return paireMur(A2, O.navDe(A2)); })();
  const [m1, m2] = paire;
  poser(e, 0, m1.x, m1.y, m1.z);
  g.tick([[0, bouger(p, m2.x, m2.y, m2.z)]]);
  verifier('à travers un mur : refusé', Math.abs(p.x - m1.x) < 0.01 && Math.abs(p.z - m1.z) < 0.01, `mur entre (${f1(m1.x)}, ${f1(m1.z)}) et (${f1(m2.x)}, ${f1(m2.z)})`);
  g.ticks(35);
  g.tick([[0, bouger(p, m1.x + 0.1, m1.y, m1.z + 0.1)]]);
  verifier('recalage de l\'appareil après un refus : accepté', Math.abs(p.x - (m1.x + 0.1)) < 0.01);
}

// --------------------------------------------------------------------------
console.log('4. Tirs');
{
  const g = partie({ ligne: 1, camps: 2, ctl: [0, 0] }, 777);
  g.jusquAuJeu();
  const e = g.e, A = O.areneDe(e), nav = O.navDe(A), [a, b] = paireDegagee(A, nav, 8, 20);
  const [P0, P1] = e.p;
  poser(e, 0, a.x, a.y, a.z); poser(e, 1, b.x, b.y, b.z);
  g.ticks(3);
  g.tick([[0, rayonVers(A, P0, 1, b.x, b.y, b.z, e.k)]]);
  verifier('rayon vraisemblable : il touche', P1.v === R.vie - R.rayonDegats || P1.v === R.vie - R.rayonTete, `vie ${P1.v}`);
  let v = P1.v;
  g.tick([[0, rayonVers(A, P0, 1, b.x, b.y, b.z, e.k)]]);
  verifier('second rayon avant la recharge : refusé', P1.v === v);
  g.ticks(R.rayonRecharge + 2);
  const loin = rayonVers(A, P0, 1, b.x, b.y, b.z, e.k);
  loin[3] += 1000;
  g.tick([[0, loin]]);
  verifier('rayon tiré à 10 m du tireur : refusé', P1.v === v && P0.r1 === 0);
  const long = rayonVers(A, P0, 1, b.x, b.y, b.z, e.k);
  long[8] = R.portee * 100 + 100;
  g.tick([[0, long]]);
  verifier('rayon plus long que la portée : refusé', P1.v === v && P0.r1 === 0);
  // la cible s'est déplacée de 6 m il y a longtemps : le tir sur son ancienne place ne touche pas
  P1.v = R.vie; v = P1.v;
  poser(e, 1, b.x + 0, b.y, b.z);
  const [c2] = nav.P.filter((q) => !q.special && Math.abs(q.y - b.y) < 0.05 && Math.hypot(q.x - b.x, q.z - b.z) > 6 && Math.hypot(q.x - b.x, q.z - b.z) < 10 && O.vueLibre(A, a.x, a.y + R.oeil, a.z, q.x, q.y + 0.9, q.z));
  if (c2) {
    poser(e, 1, c2.x, c2.y, c2.z);
    g.ticks(R.historique + 2);
    g.tick([[0, rayonVers(A, P0, 1, b.x, b.y, b.z, e.k)]]);
    verifier('point touché à plus de 3 m de la cible : aucun dégât', P1.v === v);
    // le tireur a raison : la cible était encore à l'ancienne place 5 ticks plus tôt, sur l'écran du tireur
    g.ticks(R.rayonRecharge + 2);
    poser(e, 1, b.x, b.y, b.z);
    g.ticks(6);
    const kv = e.k - 5;
    poser(e, 1, c2.x, c2.y, c2.z);
    g.ticks(5);
    g.tick([[0, rayonVers(A, P0, 1, b.x, b.y, b.z, kv)]]);
    verifier('le tireur a raison : cible touchée où il la voyait, 5 ticks plus tôt', P1.v < v, `vie ${P1.v}`);
  } else verifier('point de comparaison pour l\'historique des positions', false, 'aucun point à 6–10 m en vue');
}
{
  // éliminations simultanées, égalité à la limite (1 contre 1 du contrôle : limite 5)
  const g = partie({ ligne: 1, camps: 2, ctl: [0, 0] }, 31337);
  g.jusquAuJeu();
  const e = g.e, A = O.areneDe(e), nav = O.navDe(A), [a, b] = paireDegagee(A, nav, 8, 20);
  const [P0, P1] = e.p;
  poser(e, 0, a.x, a.y, a.z); poser(e, 1, b.x, b.y, b.z);
  g.ticks(3);
  P0.v = 30; P1.v = 30; P0.ar = 0; P1.ar = 0; e.sc[0] = e.li - 1; e.sc[1] = e.li - 1;
  g.tick([[0, rayonVers(A, P0, 1, b.x, b.y, b.z, e.k)], [1, rayonVers(A, P1, 0, a.x, a.y, a.z, e.k)]]);
  verifier('deux rayons au même tick : les deux pilotes éliminés', P0.v === 0 && P1.v === 0 && P0.k === 1 && P1.k === 1, `vies ${P0.v} et ${P1.v}, éliminations ${P0.k} et ${P1.k}`);
  verifier('égalité à la limite : le match continue', !e.res && e.sc[0] === e.li && e.sc[1] === e.li, `scores ${e.sc.join(' à ')}`);
  g.ticks(R.reapparition + 2);
  poser(e, 0, a.x, a.y, a.z); poser(e, 1, b.x, b.y, b.z);
  P1.pr = 0; P1.v = 30; P1.ar = 0;
  g.ticks(2);
  g.tick([[0, rayonVers(A, P0, 1, b.x, b.y, b.z, e.k)]]);
  const r = SIM.fin(e);
  verifier('un point d\'avance après la limite : victoire', r && r.gagnant === 0 && r.raison === 'limite', r ? `gagnant ${r.gagnant}, ${r.raison}` : 'pas fini');
}

// --------------------------------------------------------------------------
console.log('5. Drapeau');
{
  const g = partie({ mode: 'e2drap', carte: 'station', ctl: [0, 0, 0, 0] }, 99);
  g.jusquAuJeu();
  const e = g.e, A = O.areneDe(e), p = e.p[0];
  verifier('quatre vrais joueurs par équipes : échauffement puis match', e.ph === 2 && e.eq.join() === '0,1,0,1');
  // les autres loin des deux bases
  const loin = A.app.filter((q) => A.drap.every((d) => Math.hypot(q.x - d.x, q.z - d.z) > 8));
  for (let c = 1; c < 4; c++) poser(e, c, loin[c].x, loin[c].y, loin[c].z);
  const D1 = A.drap[1], D0 = A.drap[0];
  poser(e, 0, D1.x, D1.y, D1.z);
  g.tick();
  verifier('drapeau adverse pris au passage', e.dr[1].e === 1 && e.dr[1].c === 0 && p.dra === 1);
  poser(e, 0, D0.x, D0.y, D0.z);
  g.tick();
  verifier('ramené à sa base, son drapeau à sa place : capture', e.sc[0] === 1 && p.cap === 1 && e.dr[1].e === 0 && p.dra === -1, `score ${e.sc.join(' à ')}`);
  poser(e, 0, D1.x, D1.y, D1.z);
  g.tick();
  const ax = p.x, ay = p.y, az = p.z, t = A.teles[0];
  g.tick([[0, bouger(p, ax + 0.3, ay, az)]]);
  verifier('le porteur marche : le drapeau le suit', p.dra === 1 && e.dr[1].e === 1 && Math.abs(e.dr[1].x - p.x) < 0.01);
  const bx = p.x;
  g.tick([[0, bouger(p, t.dx, t.dy, t.dz, (p.tp + 1) % 1000)]]);
  const d = e.dr[1];
  verifier('le porteur prend un portail : le drapeau tombe à l\'entrée', p.dra === -1 && d.e === 2 && Math.abs(d.x - bx) < 0.01 && Math.abs(d.z - az) < 0.01 && Math.abs(p.x - t.dx) < 0.01, `drapeau en (${f1(d.x)}, ${f1(d.z)}), pilote en (${f1(p.x)}, ${f1(p.z)})`);
}
{
  // entre robots : des captures dans chaque arène, jamais un drapeau lâché à un portail
  const lignes = [];
  let sansCapture = [], auPortail = 0;
  for (const carte of O.cartesPour(O.RG_DRAP).map((i) => O.NOMS_ARENES[i])) {
    let cap = 0;
    for (const graine of [1000, 8919]) {
      const cfg = TR.configMode(SIM, { mode: 'e2drap', carte, niveau: 2 }, 1, graine);
      cfg.ctl = cfg.ctl.map(() => 2);
      const s = new TR.Simulation(SIM, graine, cfg);
      while (!s.resultat && s.k() < 12000) {
        const st = s.etat, avant = st.dr.map((d) => d.e === 1 ? [d.c, st.p[d.c].tp] : null);
        s.avancer([]); O.sorties();
        st.dr.forEach((d, i) => { const av = avant[i]; if (av && d.e === 2 && s.etat.p[av[0]].tp !== av[1] && s.etat.p[av[0]].v > 0) auPortail++; });
      }
      cap += s.etat.p.reduce((n, q) => n + q.cap, 0);
    }
    lignes.push(`${carte} ${cap}`);
    if (!cap) sansCapture.push(carte);
  }
  verifier('robots au drapeau : des captures dans chaque arène', !sansCapture.length, `captures sur 2 matchs : ${lignes.join(', ')}`);
  verifier('robots au drapeau : jamais lâché à un portail', auPortail === 0, `${auPortail} fois`);
}

// --------------------------------------------------------------------------
console.log('6. Zones');
{
  const lignes = [], sans = [];
  for (const carte of O.cartesPour(O.RG_ZONE).map((i) => O.NOMS_ARENES[i])) {
    const cfg = TR.configMode(SIM, { mode: 'e2zone', carte, niveau: 2 }, 1, 2024);
    cfg.ctl = cfg.ctl.map(() => 2);
    const s = new TR.Simulation(SIM, 2024, cfg);
    while (!s.resultat && s.k() < 12000) { s.avancer([]); O.sorties(); }
    const pris = s.etat.p.reduce((n, q) => n + q.zp, 0), r = s.resultat;
    lignes.push(`${carte} ${pris} (${r ? r.raison : 'pas fini'})`);
    if (!pris || !r) sans.push(carte);
  }
  verifier('robots aux zones : des zones prises et un vainqueur dans chaque arène', !sans.length, lignes.join(', '));
}

// --------------------------------------------------------------------------
console.log('7. Équipes');
{
  const g = partie({ mode: 'e2elim', carte: 'forge', ctl: [0, 0, 2, 2] }, 5);
  const e = g.e;
  verifier('par équipes, deux vrais joueurs : échauffement de 10 s', e.ph === 0 && e.t === R.preparationEquipes);
  g.tick([[0, [O.O_EQUIPE, 1]]]);
  verifier('changement d\'équipe pendant l\'échauffement : un robot prend l\'autre côté', e.eq[0] === 1 && e.eq[3] === 0, `équipes ${e.eq.join(',')}`);
  g.jusquAuJeu();
  g.tick([[0, [O.O_EQUIPE, 0]]]);
  verifier('après l\'échauffement : refusé', e.eq[0] === 1);
  const h = partie({ mode: 'r2elim', carte: 'forge', ctl: [0, 0, 2, 2] }, 5);
  verifier('deux joueurs contre des robots : pas d\'échauffement', h.e.ph === 1);
  h.tick([[0, [O.O_EQUIPE, 1]]]);
  verifier('deux joueurs contre des robots : jamais de changement d\'équipe', h.e.eq.join() === '0,0,1,1', `équipes ${h.e.eq.join(',')}`);
}

// --------------------------------------------------------------------------
console.log('8. Défis');
{
  verifier('35 défis', O.DEFIS.length === 35 && SIM.modes && Object.keys(SIM.modes).length === 17, `${O.DEFIS.length} défis, ${Object.keys(SIM.modes || {}).length} modes`);
  // chaque défi joue sur l'arène écrite (jamais remplacée : la règle y est permise) ; un défi par nouvelle arène
  const arenesDefis = O.DEFIS.map((D) => D.ar), mal = [];
  O.DEFIS.forEach((D, i) => { if (!(D.ar >= 0 && D.ar < O.NOMS_ARENES.length) || !O.reglePermise(O.arene(O.NOMS_ARENES[D.ar]), D.rg)) mal.push(i + 1); });
  verifier('chaque défi sur son arène, avec sa règle', !mal.length, mal.length ? `défis ${mal.join(', ')}` : '');
  const nouvelles = O.NOMS_ARENES.slice(6), couvertes = new Set(arenesDefis.slice(20).map((a) => O.NOMS_ARENES[a]));
  verifier('défis 21 à 35 : un par nouvelle arène', nouvelles.every((id) => couvertes.has(id)) && couvertes.size === 15, nouvelles.filter((id) => !couvertes.has(id)).join(', '));
  // objectifs des étoiles possibles avant la limite et la durée
  const fautes = [];
  O.DEFIS.forEach((D, i) => {
    for (const [type, n] of [D.e2, D.e3]) {
      if (['elims', 'tetes', 'boules', 'serie'].includes(type) && D.rg <= O.RG_ELIM && n > D.limite) fautes.push(`défi ${i + 1} : ${type} ${n} > limite ${D.limite}`);
      if (type === 'captures' && (D.rg !== O.RG_DRAP || n > D.limite)) fautes.push(`défi ${i + 1} : captures`);
      if (type === 'zones' && D.rg !== O.RG_ZONE) fautes.push(`défi ${i + 1} : zones hors des zones`);
      if (type === 'temps' && n * 20 >= D.duree) fautes.push(`défi ${i + 1} : temps ${n} s ≥ durée`);
    }
    if (D.niv[0] !== 0 || D.niv.slice(1).some((n) => n < 1 || n > 3) || D.eq.length !== D.niv.length) fautes.push(`défi ${i + 1} : camps`);
  });
  verifier('objectifs des étoiles possibles (limite, durée, règle)', !fautes.length, fautes.join(' ; '));
  // un robot difficile à la place du joueur gagne chaque défi (quelques graines)
  const perdus = [], details = [];
  const t0 = performance.now();
  for (let n = 1; n <= O.DEFIS.length; n++) {
    const D = O.DEFIS[n - 1], essais = D.niv.length >= 6 || D.niv.slice(1).some((x) => x === 3) ? 10 : 4;
    let gagne = 0, etoiles = 0, nb = 0, duree = 0;
    for (let k = 0; k < essais && !gagne; k++) {
      const cfg = O.configDefi(n);
      cfg.ctl[0] = 3;
      const s = new TR.Simulation(SIM, 500 + k * 97 + n, cfg);
      while (!s.resultat && s.k() < D.duree + 3000) { s.avancer([]); O.sorties(); }
      nb++;
      duree = s.k() * TICK;
      if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) { gagne = 1; etoiles = O.etoilesDefi(s.etat); }
    }
    details.push(`${n}: ${gagne ? `gagné au ${nb}e essai, ${etoiles} étoile${etoiles > 1 ? 's' : ''}` : `perdu ${nb} fois`} (${f1(duree / 60)} min)`);
    if (!gagne) perdus.push(n);
  }
  if (DETAIL_DEFIS) for (const d of details) console.log('     ' + d);
  verifier('chaque défi gagné par un robot difficile à la place du joueur', !perdus.length, perdus.length ? `perdus : ${perdus.join(', ')}` : `${((performance.now() - t0) / 1000).toFixed(0)} s de calcul`);
}

// --------------------------------------------------------------------------
console.log('9. Textes');
{
  const langues = ['fr', 'en', 'es', 'pt', 'de'], textes = {};
  for (const l of langues) textes[l] = JSON.parse(await readFile(path.join(RACINE, 'sources', JEU, 'textes', `${l}.json`), 'utf8'));
  const plat = (o, pre = '', out = {}) => { for (const [k, v] of Object.entries(o)) { if (v && typeof v === 'object' && !Array.isArray(v)) plat(v, pre + k + '.', out); else out[pre + k] = v; } return out; };
  const ref = plat(textes.fr), fautes = [];
  const vars = (s) => (typeof s === 'string' ? (s.match(/\{[a-zA-Z0-9_]+\}/g) || []).sort().join() : JSON.stringify(s));
  for (const l of langues.slice(1)) {
    const t = plat(textes[l]);
    for (const k of Object.keys(ref)) { if (!(k in t)) fautes.push(`${l} : ${k} manque`); else if (vars(ref[k]) !== vars(t[k])) fautes.push(`${l} : ${k}, variables différentes`); }
    for (const k of Object.keys(t)) if (!(k in ref)) fautes.push(`${l} : ${k} en trop`);
  }
  verifier('mêmes clés et mêmes {variables} dans les 5 langues', !fautes.length, fautes.length ? fautes.slice(0, 8).join(' ; ') : `${Object.keys(ref).length} clés`);
}

// --------------------------------------------------------------------------
console.log('10. Code');
{
  // Les fichiers jeu/NN-*.js (et sim/NN-*.js) sont mis bout à bout dans une seule fonction : deux fonctions
  // du même nom ne font aucune erreur, la seconde remplace la première partout. Une seule déclaration par nom.
  const doubles = [];
  for (const id of ['jel-sim', 'av-jeu']) {
    const b = new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`).exec(page);
    if (!b) { doubles.push(`${id} introuvable`); continue; }
    const vus = new Map();
    for (const m of b[1].matchAll(/^  (?:async )?function\s+([A-Za-z_$][\w$]*)|^  (?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
      const n = m[1] || m[2];
      vus.set(n, (vus.get(n) || 0) + 1);
    }
    for (const [n, k] of vus) if (k > 1) doubles.push(`${id} : ${n} (${k} fois)`);
  }
  verifier('aucun nom déclaré deux fois dans la portée commune', !doubles.length, doubles.join(' ; '));
}

console.log(`\n${echecs ? `Arène du Vide : ${echecs} contrôle(s) en échec.` : 'Arène du Vide : tout est bon.'} (${((performance.now() - debut) / 1000).toFixed(0)} s)`);
process.exit(echecs ? 1 : 0);
