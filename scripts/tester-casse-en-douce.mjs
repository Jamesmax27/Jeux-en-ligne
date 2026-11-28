#!/usr/bin/env node
// ==========================================================================
// tester-casse-en-douce.mjs — critères de validation de « Casse en Douce »
// (cahier des charges du propriétaire, section 9 ; docs/cadrage-casse-en-douce.md)
//
//   node scripts/tester-casse-en-douce.mjs
//
// Le test lit la simulation du jeu PUBLIÉ (bloc <script id="jel-sim"> de
// games/casse-en-douce/index.html) et la fait tourner sous Node, sans
// navigateur ni réseau, avec le moteur temps réel du site.
//
//   1. Lieux      : plans sans défaut, au moins 2 entrées et 1 sortie, plusieurs
//                   rondes, butin et gardes placés autrement à chaque graine,
//                   un seul objet rare, à l'endroit prévu.
//   2. Détection  : un garde voit un voleur dans son cône, jamais dans son dos
//                   de loin, jamais à travers un mur (tous les murs de tous les
//                   lieux, plus des tirages au hasard contrôlés par un calcul
//                   à part).
//   3. Échec      : un voleur pris seul fait échouer la mission, qui ne rapporte
//                   rien (l'argent et les rangs du joueur ne sont jamais
//                   retirés : la mission ne sait qu'ajouter).
//   4. Missions   : une mission complète réussie dans chaque lieu, seul ; à 2, 3
//                   et 4, l'argent de chacun vaut la somme des objets sortis
//                   divisée par le nombre de joueurs.
//   5. Rangs      : plus de cinq rangs, prix croissants, sac qui grandit, rang
//                   appliqué à la mission, capacité « Fantôme » qui marche au
//                   bon rang seulement.
//   6. À quatre   : la même partie rejouée donne le même état, au bit près.
// ==========================================================================
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JEU = 'casse-en-douce';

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
const D = SIM.donnees, O = SIM.outils, R = D.R, A = D.A;
const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

let echecs = 0;
function verifier(nom, condition, detail) {
  if (condition) console.log(`  ✓  ${nom}${detail ? ` — ${detail}` : ''}`);
  else { echecs++; console.log(`  ✗  ${nom}${detail ? ` — ${detail}` : ''}`); }
}
function partie(lieu, niveau, joueurs, graine) {
  const cfg = TR.configMode(SIM, { mode: 'coop', carte: lieu, niveau }, joueurs, graine);
  return { s: new TR.Simulation(SIM, graine, cfg), cfg };
}
/** Joue une mission avec les voleurs d'essai du jeu. ordresEnPlus(k) : ordres ajoutés au tick k. */
function jouer(lieu, niveau, joueurs, graine, limite = 12000, ordresEnPlus = null) {
  const { s, cfg } = partie(lieu, niveau, joueurs, graine);
  const cad = new TR.Cadenceur({ camps: 4, systeme: SIM.camps, delai: 1, depart: 0, envoyer: () => {} });
  const hasard = TR.aleaDe({ a: graine ^ 0x5bd1e995 });
  let seq = 0;
  while (!s.resultat && s.k() < limite) {
    if (ordresEnPlus) for (const [camp, o] of ordresEnPlus(s.k(), s.etat) || []) cad.recevoir(camp, ++seq, o);
    if (s.k() % 7 === 0) for (let c = 0; c < 4; c++) if (s.etat.ctl[c] === 0) for (const o of SIM.essais.ordres(s.etat, c, hasard, false)) cad.recevoir(c, ++seq, o);
    s.avancer(cad.pas().o);
  }
  return { s, cfg, r: s.resultat };
}
/** Valeur des objets sortis, recomptée ici à partir de l'état final. */
function butinSorti(etat) {
  let total = 0;
  for (let i = 0; i < etat.ot.length; i++) {
    if (etat.os[i] !== 4 && etat.os[i] !== 5) continue;
    total += Math.round(D.OBJETS[D.CLES_OBJETS[etat.ot[i]]][0] * D.MULT[etat.niv] / 10) * 10;
  }
  return total;
}

const LIEUX = SIM.cartes;
console.log(`Casse en Douce : ${LIEUX.length} lieux (${LIEUX.join(', ')}), simulation de ${(bloc[1].length / 1024).toFixed(0)} Ko`);

// ---------------------------------------------------------------------------
console.log('\n1. Lieux');
verifier('les trois lieux de la version 1 et le yacht sont là', ['maison', 'musee', 'banque', 'yacht'].every((l) => LIEUX.includes(l)));
for (const lieu of LIEUX) {
  const N = O.lieuBati(lieu);
  const defauts = O.verifierLieu(N);
  const entrees = N.portes.filter((p) => N.pieces[p.a] && N.pieces[p.b] && N.pieces[p.a].ext !== N.pieces[p.b].ext).length + N.grappins.length;
  const X = N.extraction;
  const departs = new Set(), butins = new Set();
  let rareOk = true;
  for (let g = 1; g <= 6; g++) {
    const { s } = partie(lieu, 2, 1, g * 101);
    departs.add(s.etat.ga.map((G) => `${G.x.toFixed(1)},${G.y.toFixed(1)},${G.e}`).join(';') + '|' + s.etat.ha.map((H) => `${H.x},${H.y}`).join(';'));
    butins.add(s.etat.oe.join(','));
    if (D.CLES_OBJETS[s.etat.ot[0]] !== D.INFOS_LIEUX[lieu].rare || s.etat.oe[0] !== N.rare) rareOk = false;
    for (let i = 1; i < s.etat.ot.length; i++) if (D.CLES_OBJETS[s.etat.ot[i]] === D.INFOS_LIEUX[lieu].rare) rareOk = false;
  }
  verifier(`${lieu} : plan sans défaut, ${N.pieces.length} pièces sur ${N.E} niveaux, ${entrees} entrées, 1 sortie`,
    defauts.length === 0 && entrees >= 2 && X && X.x1 > X.x0 && X.y1 > X.y0, defauts.slice(0, 2).join(' ; '));
  verifier(`${lieu} : butin placé autrement à chaque partie (${butins.size} placements sur 6), un seul objet rare, à sa place`, butins.size >= 5 && rareOk);
  if (N.rondes.length > 1) verifier(`${lieu} : ${N.rondes.length} rondes, gardes placés autrement selon la partie (${departs.size} débuts sur 6)`, departs.size >= 3);
}

// ---------------------------------------------------------------------------
console.log('\n2. Détection : le cône, jamais à travers un mur');
/** Un mur plein entre deux points ? Calcul à part : on avance par petits pas et on lit l'arête entre deux cases voisines. */
function murEntre(N, e, x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.01);
  let cx = Math.floor(x0), cy = Math.floor(y0), franc = true, mur = false;
  for (let i = 1; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, nx = Math.floor(x), ny = Math.floor(y);
    if (nx === cx && ny === cy) continue;
    if (nx !== cx && ny !== cy) franc = false;                       // passage par un coin : cas écarté
    else if (O.areteCode(N, e, cx, cy, nx > cx ? 1 : nx < cx ? 3 : ny > cy ? 2 : 0) === A.MUR) mur = true;
    cx = nx; cy = ny;
  }
  return franc ? mur : null;
}
let mursTestes = 0, mursPerces = 0, tirages = 0, tiragesPerces = 0, ouverts = 0, ouvertsVus = 0;
for (const lieu of LIEUX) {
  const N = O.lieuBati(lieu);
  const { s } = partie(lieu, 2, 1, 7);
  const etat = s.etat;
  for (let k = 0; k < etat.pi.length; k++) etat.pi[k] = 2;                                 // tout est allumé : le pire cas pour le voleur
  const voleur = (x, y, e) => Object.assign(JSON.parse(JSON.stringify(etat.vo[0])), { x, y, e, st: 0, ab: 0, inv: 0, f: 4, lu: 3 });
  const dedans = (e, x, y) => x >= 0 && y >= 0 && x < N.W && y < N.H && O.pieceEn(N, e, Math.floor(x), Math.floor(y)) >= 0;
  const taux = (e, gx, gy, vx, vy) => O.tauxVue(N, etat, { x: gx, y: gy, e, a: Math.atan2(vy - gy, vx - gx) }, voleur(vx, vy, e), R.gPortee, R.gDemiCone, true);
  // a) chaque mur plein, vu de face, des deux côtés
  for (let e = 0; e < N.E; e++) for (let y = 0; y < N.H; y++) for (let x = 0; x < N.W; x++) {
    if (O.pieceEn(N, e, x, y) < 0) continue;
    for (const d of [1, 2]) {
      if (O.areteCode(N, e, x, y, d) !== A.MUR) continue;
      const gx = x + 0.5 - DX[d] * 0.3, gy = y + 0.5 - DY[d] * 0.3, vx = x + 0.5 + DX[d] * 1.3, vy = y + 0.5 + DY[d] * 1.3;
      if (!dedans(e, vx, vy)) continue;
      mursTestes += 2;
      if (taux(e, gx, gy, vx, vy) > 0) mursPerces++;
      if (taux(e, vx, vy, gx, gy) > 0) mursPerces++;
    }
  }
  // b) tirages au hasard, contrôlés par le calcul à part
  const alea = TR.aleaDe({ a: 12345 + N.W });
  for (let i = 0; i < 4000; i++) {
    const e = alea(N.E), gx = alea(N.W * 10) / 10 + 0.05, gy = alea(N.H * 10) / 10 + 0.05, vx = gx + (alea(240) - 120) / 10, vy = gy + (alea(240) - 120) / 10;
    if (!dedans(e, gx, gy) || !dedans(e, vx, vy)) continue;
    const mur = murEntre(N, e, gx, gy, vx, vy);
    if (mur === null) continue;
    const t = taux(e, gx, gy, vx, vy);
    if (mur) { tirages++; if (t > 0) tiragesPerces++; }
    else if (Math.hypot(vx - gx, vy - gy) < 5 && O.voit(N, etat, e, gx, gy, vx, vy, false)) { ouverts++; if (t > 0) ouvertsVus++; }
  }
}
verifier(`aucun garde ne voit à travers un mur, mur par mur (${mursTestes} essais sur ${LIEUX.length} lieux)`, mursTestes > 2000 && mursPerces === 0, mursPerces ? `${mursPerces} murs percés` : '');
verifier(`aucun garde ne voit à travers un mur, au hasard (${tirages} tirages avec un mur sur le trajet)`, tirages > 1000 && tiragesPerces === 0, tiragesPerces ? `${tiragesPerces} cas` : '');
verifier(`sans obstacle, à moins de 5 m et en pleine lumière, le voleur est vu (${ouvertsVus} cas sur ${ouverts})`, ouverts > 500 && ouvertsVus === ouverts);
{
  const N = O.lieuBati('musee');
  const { s } = partie('musee', 2, 1, 7);
  const etat = s.etat, k = N.parId.grande_galerie;
  for (let i = 0; i < etat.pi.length; i++) etat.pi[i] = 2;
  const P = N.pieces[k];
  // un point de la galerie d'où l'on voit à 6 m vers l'est
  let pt = null;
  for (let y = 0; y < N.H && !pt; y++) for (let x = 0; x < N.W - 7 && !pt; x++) {
    if (O.pieceEn(N, P.e, x, y) === k && O.pieceEn(N, P.e, x + 6, y) === k && O.voit(N, etat, P.e, x + 0.5, y + 0.5, x + 6.5, y + 0.5, false) && O.voit(N, etat, P.e, x + 0.5, y + 0.5, x + 1.5, y + 0.5, false)) pt = [x + 0.5, y + 0.5];
  }
  const v = (dx) => Object.assign(JSON.parse(JSON.stringify(etat.vo[0])), { x: pt[0] + dx, y: pt[1], e: P.e, st: 0, ab: 0, inv: 0, f: 0, lu: 2 });
  const garde = (a) => ({ x: pt[0], y: pt[1], e: P.e, a });
  const face = O.tauxVue(N, etat, garde(0), v(6), R.gPortee, R.gDemiCone, false);
  const bord = O.tauxVue(N, etat, garde(R.gDemiCone - 0.1), v(6), R.gPortee, R.gDemiCone, false);
  const hors = O.tauxVue(N, etat, garde(R.gDemiCone + 0.15), v(6), R.gPortee, R.gDemiCone, false);
  const dos = O.tauxVue(N, etat, garde(Math.PI), v(6), R.gPortee, R.gDemiCone, false);
  const loin = O.tauxVue(N, etat, garde(0), Object.assign(v(6), { x: pt[0] + R.gPortee + 2 }), R.gPortee, R.gDemiCone, false);
  const accroupi = O.tauxVue(N, etat, garde(0), Object.assign(v(6), { f: 1 }), R.gPortee, R.gDemiCone, false);
  const fantome = O.tauxVue(N, etat, garde(0), Object.assign(v(6), { inv: 50 }), R.gPortee, R.gDemiCone, false);
  for (let i = 0; i < etat.pi.length; i++) etat.pi[i] = 0;
  const noir = O.tauxVue(N, etat, garde(0), Object.assign(v(6), { f: 1, lu: 0 }), R.gPortee, R.gDemiCone, false);
  verifier('dans le cône : vu de face et au bord du cône ; hors du cône, dans le dos et hors de portée : rien', face > 0 && bord > 0 && hors === 0 && dos === 0 && loin === 0,
    `face ${face.toFixed(2)}, bord ${bord.toFixed(2)}, hors ${hors}, dos ${dos}, trop loin ${loin}`);
  verifier('accroupi, on est moins visible ; dans le noir, immobile et accroupi, encore moins ; invisible, pas du tout', accroupi < face && noir < accroupi && fantome === 0,
    `debout ${face.toFixed(2)}, accroupi ${accroupi.toFixed(2)}, dans le noir ${noir.toFixed(2)}`);
}

// ---------------------------------------------------------------------------
console.log('\n3. Échec : rien de gagné, rien de perdu');
{
  // Le voleur reste planté sous le nez d'un garde, lumière allumée : repéré, poursuivi, pris.
  let conclu = null;
  for (let g = 1; g <= 12 && !conclu; g++) {
    const { s } = partie('musee', 1, 1, g * 37);
    const etat = s.etat, N = O.lieuBati('musee');
    for (let i = 0; i < 20; i++) s.avancer([]);
    const G = etat.ga.find((q) => q.m === D.G.RONDE && O.pieceEn(N, q.e, Math.floor(q.x + Math.cos(q.a) * 2.5), Math.floor(q.y + Math.sin(q.a) * 2.5)) >= 0
      && O.voit(N, etat, q.e, q.x, q.y, q.x + Math.cos(q.a) * 2.5, q.y + Math.sin(q.a) * 2.5, false));
    if (!G) continue;
    for (let i = 0; i < etat.pi.length; i++) etat.pi[i] = 2;
    const v = etat.vo[0];
    v.x = G.x + Math.cos(G.a) * 2.5; v.y = G.y + Math.sin(G.a) * 2.5; v.e = G.e; v.px = v.x; v.py = v.y; v.tp++;
    let alarme = false;
    for (let i = 0; i < 2400 && !s.resultat; i++) { s.avancer([]); if (etat.al > 0 || etat.aj) alarme = true; }
    if (s.resultat) conclu = { r: s.resultat, alarme, ticks: s.k() };
  }
  verifier('un voleur vu par un garde est poursuivi et pris ; seul, la mission échoue', !!conclu && conclu.r.reussi === 0, conclu ? `fin « ${conclu.r.raison} » au tick ${conclu.ticks}` : 'aucune partie conclue');
  verifier('une mission ratée ne rapporte rien : part 0, butin 0, aucune étoile', !!conclu && conclu.r.part === 0 && conclu.r.butin === 0 && conclu.r.etoiles === 0 && conclu.r.scores.every((x) => x === 0));
  const neg = [];
  for (const lieu of LIEUX) for (let g = 1; g <= 3; g++) { const { r } = jouer(lieu, 1 + (g % 3), 1 + (g % 2), g * 53 + 1, 4000); if (r && (r.part < 0 || r.scores.some((x) => x < 0) || (!r.reussi && r.part !== 0))) neg.push(`${lieu} ${g}`); }
  verifier(`aucune fin de mission ne retire d'argent (${LIEUX.length * 3} missions, réussies ou non)`, neg.length === 0, neg.join(', '));
}

// ---------------------------------------------------------------------------
console.log('\n4. Missions complètes, partage du butin');
for (const lieu of LIEUX) {
  let reussie = null, essais = 0;
  for (let g = 1; g <= 30 && !reussie; g++) {
    essais++;
    const { s, r } = jouer(lieu, 1, 1, g * 7919 + 1);
    if (r && r.reussi && r.raison === 'sortie' && r.butin > 0) reussie = { s, r };
  }
  verifier(`${lieu} : mission complète réussie en solo (entrée, butin, sortie, bilan)`, !!reussie,
    reussie ? `butin ${reussie.r.butin}, ${reussie.r.objets} objets, ${Math.round(reussie.r.duree * D.TICK)} s, ${essais} essai(s)` : `${essais} essais sans réussite`);
  if (reussie) verifier(`${lieu} : le butin du bilan est la somme des objets sortis`, reussie.r.butin === butinSorti(reussie.s.etat) && reussie.r.part === reussie.r.butin);
}
for (const joueurs of [2, 3, 4]) {
  let reussie = null;
  for (let g = 1; g <= 10 && !reussie; g++) { const p = jouer(g % 2 ? 'maison' : 'musee', 1, joueurs, g * 4099 + joueurs); if (p.r && p.r.reussi && p.r.butin > 0) reussie = p; }
  const r = reussie && reussie.r, total = reussie ? butinSorti(reussie.s.etat) : 0;
  verifier(`à ${joueurs} : chacun reçoit la somme des objets sortis divisée par ${joueurs}`,
    !!r && r.joueurs === joueurs && r.butin === total && r.part === Math.floor(total / joueurs) && r.scores.every((x, c) => x === (reussie.s.etat.vo[c].st === 4 ? 0 : r.part)),
    r ? `butin ${r.butin} → ${r.part} chacun` : 'aucune mission réussie');
}
{
  const s1 = D.INFOS_LIEUX.maison && O.seuilButin(LIEUX.indexOf('maison'), 1, 1), s4 = O.seuilButin(LIEUX.indexOf('maison'), 1, 4);
  const g1 = partie('musee', 2, 1, 5).s.etat, g4 = partie('musee', 2, 4, 5).s.etat;
  verifier('à plusieurs, il y a plus de gardes, plus de butin et un objectif plus haut', g4.ga.length > g1.ga.length && g4.ot.length > g1.ot.length && s4 > s1,
    `gardes ${g1.ga.length} → ${g4.ga.length}, objets ${g1.ot.length} → ${g4.ot.length}, objectif ${s1} → ${s4}`);
}

// ---------------------------------------------------------------------------
console.log('\n5. Rangs et capacités');
{
  const rangs = D.RANGS.slice(1);
  verifier(`${rangs.length} rangs (plus de cinq), prix croissants, sac qui ne rétrécit jamais`,
    rangs.length > 5 && rangs.every((r, i) => i === 0 || (r[0] > rangs[i - 1][0] && r[1] >= rangs[i - 1][1])) && rangs[rangs.length - 1][1] > rangs[0][1],
    `prix ${rangs.map((r) => r[0]).join(', ')}`);
  const essai = (rang) => {
    const { s } = partie('maison', 1, 1, 11);
    const cad = new TR.Cadenceur({ camps: 4, systeme: SIM.camps, delai: 1, depart: 0, envoyer: () => {} });
    cad.recevoir(0, 1, [D.O.EQUIPER, rang, 0]);
    for (let i = 0; i < 4; i++) s.avancer(cad.pas().o);
    const refuse = !SIM.valide(s.etat, 0, [D.O.EQUIPER, 10, 0]);
    cad.recevoir(0, 2, [D.O.GADGET, 3, 0, 0, 0]);
    for (let i = 0; i < 4; i++) s.avancer(cad.pas().o);
    return { rg: s.etat.vo[0].rg, inv: s.etat.vo[0].inv, cd: s.etat.vo[0].cd[2], refuse, sac: O.capaciteSac(s.etat.vo[0].rg) };
  };
  const debutant = essai(1), maitre = essai(10);
  verifier('le rang choisi au repaire s\'applique à la mission, une seule fois', debutant.rg === 1 && maitre.rg === 10 && maitre.refuse && maitre.sac > debutant.sac, `sac ${debutant.sac} → ${maitre.sac}`);
  verifier('la capacité « Fantôme » rend invisible au rang 10, puis se recharge ; au rang 1, elle ne fait rien', maitre.inv > 0 && maitre.cd > 0 && debutant.inv === 0 && debutant.cd === 0,
    `invisible ${maitre.inv} ticks, recharge ${maitre.cd} ticks`);
}

// ---------------------------------------------------------------------------
console.log('\n6. À quatre joueurs : la même partie, le même état');
{
  const a = jouer('banque', 2, 4, 2026, 1500), b = jouer('banque', 2, 4, 2026, 1500), c = jouer('banque', 2, 4, 2027, 1500);
  verifier('deux fois la même partie à 4 : même état final, au bit près', a.s.hachage() === b.s.hachage() && a.s.k() === b.s.k(), `${a.s.k()} ticks, hachage ${a.s.hachage()}`);
  verifier('une autre graine donne une autre partie', a.s.hachage() !== c.s.hachage());
}

console.log(echecs ? `\n${echecs} problème(s).` : '\nCasse en Douce : tout est bon.');
process.exit(echecs ? 1 : 0);
