#!/usr/bin/env node
// Coups de Tonnerre : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/coups-de-tonnerre/outils/sim.mjs              modes en ligne (victoires par place, égalités, tirs, durées)
//   node sources/coups-de-tonnerre/outils/sim.mjs duel         duels du robot de contrôle (fort contre faible, équité)
//   node sources/coups-de-tonnerre/outils/sim.mjs niveaux [N] [3,7,12]
//                                                              chaque niveau, N graines (100 par défaut) : victoires du
//                                                              joueur (robot de force 2, 3 ou 5 à sa place, à la vitesse
//                                                              d'un vrai joueur) et étoiles 2 et 3 obtenues
//   node sources/coups-de-tonnerre/outils/sim.mjs nuages       les huit nuages à 2, 4 et 8 (cases, départs)
//   node sources/coups-de-tonnerre/outils/sim.mjs apercus      cherche de beaux moments pour les images du jeu
//   node sources/coups-de-tonnerre/outils/sim.mjs vitesse      µs par tick à 2, 4 et 8
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..', '..');
const fen = {};
new Function('window', 'self', 'globalThis', readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8'))(fen, fen, fen);
const TR = fen.JEL_TR;
const dossier = path.join(ICI, '..', 'sim');
const texte = readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
const sim = new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = sim.outils;

function jouer(graine, config, max = 40000) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < max) s.avancer([]);
  return s;
}
const quoi = process.argv[2] || 'modes';
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
const pc = (a, b) => `${Math.round(a * 100 / Math.max(1, b))} %`;

if (quoi === 'modes') {
  const N = Number(process.argv[3]) || 40;
  for (const mode of O.MODES) {
    const nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, tirs = 0, touches = 0, chutes = 0, creditees = 0, ticks = 0, lent = 0, egalManche = 0, manchesN = 0;
    const manches = [];
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let man = -1;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 2 && man !== e.man) {
          man = e.man; manches.push((s.k() - e.t0) / 20); manchesN++;
          // Égalité en tête de manche : plusieurs équipes au meilleur rang.
          const meilleur = Math.max(...e.rp.slice(0, e.nt));
          if (e.rp.slice(0, e.nt).filter((x) => x === meilleur).length > 1) egalManche++;
        }
      }
      const e = s.etat;
      if (!s.resultat) { lent++; continue; }
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { tirs += e.nti[c]; touches += e.nre[c]; creditees += e.npo[c]; }
      ticks += s.k();
    }
    const parManche = (x) => (x / Math.max(1, manchesN)).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls}${lent ? ' SANS FIN ' + lent : ''} · manches à égalité ${pc(egalManche, manchesN)} · par manche : tirs ${parManche(tirs)}, touches ${parManche(touches)}, chutes créditées ${parManche(creditees)} · manche ${centile(manches, 0.1)}-${centile(manches, 0.5)}-${centile(manches, 0.9)} s · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
} else if (quoi === 'duel') {
  // Les seuils du robot de contrôle (tester-temps-reel) : 3 contre 1 ≥ 80 %, 2 contre 1 ≥ 65 %, 3 contre 2 ≥ 50 %.
  const N = Number(process.argv[3]) || 40;
  for (const [a, b] of [[3, 1], [2, 1], [3, 2]]) {
    let g = 0;
    for (let i = 1; i <= N; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat && s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    console.log(`duel force ${a} contre ${b} : ${g} / ${2 * N} (${pc(g, 2 * N)})`);
  }
  let g0 = 0, nuls = 0;
  for (let i = 1; i <= 100; i++) {
    const s = jouer(i * 7 + 1, { ligne: 1, ctl: [2, 2] });
    if (s.resultat.gagnant === 0) g0++; else if (s.resultat.gagnant < 0) nuls++;
  }
  console.log(`équité force 2 contre 2 : camp 0 gagne ${g0} / 100, nuls ${nuls}`);
} else if (quoi === 'niveaux' || quoi === 'carriere') {
  // node sim.mjs niveaux [N] [3,7,12] : N graines par niveau ; seulement ces niveaux. Pour le joueur moyen (robot de
  // force 3), les 40e et 60e centiles de ses adversaires poussés et des touches reçues aident à régler a et b.
  const N = Number(process.argv[3]) || 100;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0, tout = 0;
      const po = [], to = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        const gagne = s.resultat && s.resultat.gagnant === e.eq[0], a = e.npo[0] >= L.a, b = e.nto[0] <= L.b;
        if (gagne) gagnes++;
        if (gagne && a) e2++;
        if (gagne && b) e3++;
        if (gagne && a && b) tout++;
        po.push(e.npo[0]); to.push(e.nto[0]);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(Math.round(gagnes * 100 / N)).padStart(3)} % ★2 ${String(Math.round(e2 * 100 / N)).padStart(3)} ★3 ${String(Math.round(e3 * 100 / N)).padStart(3)}`);
      if (f === 2) detail = `  [f3 poussés ${centile(po, 0.4)}-${centile(po, 0.6)}, touché ${centile(to, 0.4)}-${centile(to, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'nuages') {
  for (const n of [2, 4, 8]) {
    const H = O.demiTaille(n), mode = n === 2 ? 'duel' : n === 4 ? 'chacun4' : 'chacun8';
    for (let ca = 0; ca < 8; ca++) {
      const f = O.forme(ca, H), e = sim.depart(1, { mode });
      e.ca = ca; e.mc = [ca, ca, ca];
      const r = O.rayonDepart(e);
      console.log(`n ${n} · ${O.CARTES[ca]} : anneaux ${f.RM}, départ à ${r}`);
      if (process.argv[3] === 'dessin' && n === 4) {
        for (let j = -H; j <= H; j++) {
          let l = '';
          for (let i = -H; i <= H; i++) { const id = (j + H) * f.n + (i + H); l += f.s[id] ? String(f.r[id] % 10) : '.'; }
          console.log('   ' + l);
        }
      }
    }
  }
} else if (quoi === 'vitesse') {
  for (const mode of ['duel', 'chacun4', 'chacun8']) {
    const config = TR.configMode(sim, { mode, niveau: 3 }, 0, 99);
    config.ctl = config.ctl.map(() => 3);
    const s = new TR.Simulation(sim, 99, config);
    const t0 = performance.now();
    let n = 0;
    while (!s.resultat && n < 4000) { s.avancer([]); n++; }
    console.log(`${mode} : ${((performance.now() - t0) * 1000 / n).toFixed(1)} µs par tick (${n} ticks, robots compris)`);
  }
} else if (quoi === 'apercus') {
  // Moments où beaucoup de boules volent et où le nuage clignote : graine, tick, mode.
  for (const mode of ['chacun8', 'chacun4', 'equipes']) {
    const trouves = [];
    for (let g = 1; g <= 30; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 1, g);
      config.ctl = config.ctl.map((x) => x || 2);         // comme F.figer : le joueur tenu par un robot de niveau 2
      const s = new TR.Simulation(sim, g, config);
      while (!s.resultat && s.k() < 1600) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph !== 1 || e.man) continue;
        const debouts = e.ou.slice(0, e.nc).filter((x, c) => !x).length;
        const clignote = e.hs < e.ns && s.k() + 1 >= e.tr - O.CLIGNE;
        if (e.bx.length >= 3 && debouts >= Math.min(5, e.nc) && clignote && O.debout(e, 0) && e.tn[0]) trouves.push(`graine ${g} tick ${s.k()} boules ${e.bx.length} debout ${debouts}`);
      }
    }
    console.log(mode + ' : ' + (trouves.slice(0, 6).join(' ; ') || 'rien'));
  }
}
