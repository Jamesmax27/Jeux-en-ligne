#!/usr/bin/env node
// Faux Pas en Direct : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/faux-pas-en-direct/outils/sim.mjs                 modes en ligne (victoires par place, nuls,
//                                                                  durée des manches, tours) et duels
//   node sources/faux-pas-en-direct/outils/sim.mjs niveaux [N] [3,7]  chaque niveau : victoires du joueur (robot
//                                                                  de force 2, 3 ou 5 à sa place, avec le retard
//                                                                  d'un vrai joueur), nuls, étoiles 2 et 3, sur N graines
//   node sources/faux-pas-en-direct/outils/sim.mjs vitesse          microsecondes par tick à 2, 4 et 8 candidats
//   node sources/faux-pas-en-direct/outils/sim.mjs apercus          moments pour les images du jeu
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

function jouer(graine, config, avant) {
  const s = new TR.Simulation(sim, graine, config);
  if (avant) avant(s.etat);
  while (!s.resultat && s.k() < 40000) s.avancer([]);
  return s;
}
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
const pc = (x, n) => `${Math.round((100 * x) / n)} %`;
const quoi = process.argv[2] || 'modes';

if (quoi === 'modes') {
  const N = Number(process.argv[3]) || 60;
  for (const mode of O.MODES) {
    const nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, mancheNulle = 0, manches = 0, parDecision = 0;
    const durees = [], tours = [], parties = [];
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let man = -1;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 2 && man !== e.man) {
          man = e.man; manches++;
          durees.push((e.k - e.t0) / 20); tours.push(e.to);
          if (e.dec) parDecision++;
          if (e.dec && e.gt < 0) mancheNulle++;      // les derniers en jeu tombent au même tick
        }
      }
      parties.push(s.k() / 20);
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
    }
    console.log(`${mode.padEnd(8)} victoires par équipe ${gains.join('/')} nuls ${nuls}/${N} · manches décidées avant le temps ${parDecision}/${manches} (les autres départagées au tour puis aux pas justes), dont ${mancheNulle} où les derniers tombent ensemble · durée d'une manche ${centile(durees, 0.5)} s (${centile(durees, 0.1)} à ${centile(durees, 0.9)}) · dernier tour ${centile(tours, 0.5)} (${centile(tours, 0.1)} à ${centile(tours, 0.9)}) · partie ${centile(parties, 0.5)} s`);
  }
  for (const [a, b] of [[3, 1], [3, 2], [2, 1], [2, 2], [1, 1], [3, 3]]) {
    let g = 0, nuls = 0;
    const P = 60;
    for (let i = 1; i <= P; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++; else if (s.resultat.gagnant < 0) nuls++;
    }
    console.log(`duel niveau ${a} contre ${b} : ${g} / ${2 * P} (${pc(g, 2 * P)}, ${nuls} nuls)`);
  }
} else if (quoi === 'niveaux') {
  const N = Number(process.argv[3]) || 100;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  console.log(`niveau | candidats | force 2 : gagne (nuls) ★2 ★3 | force 3 : gagne (nuls) ★2 ★3 | force 5 : gagne (nuls) ★2 ★3   (${N} graines)`);
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, nuls = 0, e2 = 0, e3 = 0;
      const tours = [], bs = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }, (e) => { e.rh = 2; }), e = s.etat;
        const gagne = s.resultat.gagnant === e.eq[0];
        if (gagne) gagnes++; else if (s.resultat.gagnant < 0) nuls++;
        const b = L.pg ? e.npg[0] : e.npr[0];
        if (gagne && e.ntr[0] >= L.a) e2++;
        if (gagne && b >= L.b) e3++;
        tours.push(e.ntr[0]); bs.push(b);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${pc(gagnes, N).padStart(5)} (${nuls}) ★2 ${pc(e2, N).padStart(5)} ★3 ${pc(e3, N).padStart(5)}`);
      if (f === 2) detail = `  [f3 tours ${centile(tours, 0.4)}-${centile(tours, 0.6)}, ${L.pg ? 'pièges' : 'premiers'} ${centile(bs, 0.4)}-${centile(bs, 0.6)}]`;
    }
    console.log(`${String(niv).padStart(2)} | ${L.n}${L.eq ? ' éq.' : '    '} | ${ligne.join(' | ')}${detail}`);
  }
} else if (quoi === 'vitesse') {
  for (const n of [2, 4, 8]) {
    const config = { camps: n, ctl: Array.from({ length: n }, (_, c) => 1 + (c % 3)) };
    let ticks = 0;
    const t0 = process.hrtime.bigint();
    for (let g = 1; g <= 20; g++) { const s = jouer(g * 31 + n, config); ticks += s.k(); }
    const us = Number(process.hrtime.bigint() - t0) / 1000 / ticks;
    console.log(`${n} candidats : ${us.toFixed(2)} µs par tick (${ticks} ticks)`);
  }
} else if (quoi === 'apercus') {
  // Cherche des moments parlants (première manche) : 1 suite montrée à huit (une flèche piège à l'écran), 2 la
  // même chose de plus près, en duos, 3 à huit, tour avancé, peu de candidats encore en jeu.
  // Même configuration que F.regles.apercu (jeu/30-regles.js) : mode, carte, robots de niveau 2, le
  // joueur (camp 0) tenu par un robot de niveau 2 comme dans 90-fin (figer).
  const cherche = (mode, carte, test0, graines = 60) => {
    const test = (e) => e.man === 0 && test0(e);
    for (let g = 1; g <= graines; g++) {
      const config = TR.configMode(sim, { mode, carte, niveau: 2 }, 1, g);
      const cfg = JSON.parse(JSON.stringify(config));
      cfg.ctl = cfg.ctl.map((x) => x || 2);
      const s = new TR.Simulation(sim, g, cfg);
      while (!s.resultat && s.k() < 6000) { s.avancer([]); if (test(s.etat)) return { graine: g, ticks: s.k(), mode, carte, ca: s.etat.ca, to: s.etat.to, vivants: vivants(s.etat) }; }
    }
    return null;
  };
  const vivants = (e) => e.vi.filter((v, c) => v && c < e.nc).length;
  const tombe = (e, d) => e.ev.some((v) => v[2] === O.EV.TRAPPE && v[1] === e.k - d);
  // 1 : la suite à l'écran géant, une flèche piège montrée en grand, tout le monde encore debout.
  console.log('1', JSON.stringify(cherche('chacun8', 'lasers', (e) => e.to >= 3 && e.et === 1 && O.flecheMontree(e, e.k) >= 1 && e.sq[O.flecheMontree(e, e.k)] >= 4 && vivants(e) >= 6)));
  // 2 : quatre équipes de deux, presque tout le monde debout sur sa croix (des voisins dans l'image sur
  // téléphone droit), le tambour montre la suite : une flèche piège allumée depuis au moins 3 ticks (bien
  // visible), pas la première de la suite.
  const piegeAllume = (e) => { const i = O.flecheMontree(e, e.k); return i >= 2 && e.sq[i] >= 4 && O.flecheMontree(e, e.k - 3) === i; };
  console.log('2', JSON.stringify(cherche('duos', 'cabaret', (e) => e.to >= 3 && e.et === 1 && e.vi[0] && piegeAllume(e) && vivants(e) >= 7)));
  // 3 (ordinateur) : tour avancé à huit, trois à cinq candidats encore debout, une trappe vient de s'ouvrir.
  console.log('3', JSON.stringify(cherche('chacun8', 'fontaines', (e) => e.to >= 5 && e.et === 3 && e.vi[0] && e.pr[0] >= 2 && vivants(e) >= 3 && vivants(e) <= 5 && tombe(e, 8))));
}
