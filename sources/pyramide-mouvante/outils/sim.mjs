#!/usr/bin/env node
// Pyramide Mouvante : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/pyramide-mouvante/outils/sim.mjs labys            les 8 labyrinthes à 9, 11 et 13 cases (dessin)
//   node sources/pyramide-mouvante/outils/sim.mjs modes            modes en ligne (victoires par place, prises…)
//   node sources/pyramide-mouvante/outils/sim.mjs duels            duels fort contre faible
//   node sources/pyramide-mouvante/outils/sim.mjs niveaux [1,5] [N] chaque niveau : victoires du joueur (robot de
//                                                                  force 2, 3 ou 5 à sa place, à la vitesse d'un
//                                                                  vrai joueur) et étoiles, sur N graines (100)
//   node sources/pyramide-mouvante/outils/sim.mjs apercus          moments pour les images du jeu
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
// Parties entre robots sans la copie de l'état à chaque tick (elle ne sert qu'au dessin) : mêmes règles, plus vite.
const simR = Object.assign({}, sim, { exporter: (e) => JSON.parse(JSON.stringify(e)), importer: (d) => d });

function jouer(graine, config, avant) {
  const s = new TR.Simulation(simR, graine, config);
  if (avant) avant(s.etat);
  while (!s.resultat && s.k() < 40000) s.avancer([]);
  return s;
}
const quoi = process.argv[2] || 'modes';

// Dessin d'un labyrinthe : # mur fixe, = ou | mur mobile (place de départ), : ou ! sa place d'arrivée,
// o colonne, T trappe, D départ, * dalle.
function dessiner(ca, N) {
  const L = O.labyrinthe(ca, N), lignes = [];
  const mob = {};
  for (let w = 0; w < L.M; w++) {
    const o = w * 5;
    mob[O.idBord(L, L.mob[o], L.mob[o + 1])] = 'A';
    mob[O.idBord(L, L.mob[o + 2], L.mob[o + 3])] = 'B';
  }
  const cols = {};
  for (let i = 0; i < L.cols.length; i += 2) cols[L.cols[i] + ',' + L.cols[i + 1]] = 1;
  for (let b = -N; b <= N; b++) {
    let l = '';
    for (let a = -N; a <= N; a++) {
      const odd = (x) => (x & 1) !== 0;
      if (odd(a) && odd(b)) l += cols[a + ',' + b] ? 'o' : '+';
      else if (odd(a) !== odd(b)) {
        const n = O.idBord(L, a, b), v = odd(a);
        if (L.m[n]) l += v ? '|' : '-';
        else if (mob[n] === 'A') l += v ? '!' : '=';
        else if (mob[n] === 'B') l += v ? ':' : '~';
        else l += ' ';
      } else {
        const u = a >> 1, w = b >> 1;
        let ch = ' ';
        if (!u && !w) ch = '*';
        for (const p of L.pas) if (p[0] === u && p[1] === w) ch = 'T';
        for (const p of L.dep) if (p[0] === u && p[1] === w) ch = 'D';
        l += ch;
      }
    }
    lignes.push(l);
  }
  return { L, texte: lignes.join('\n') };
}

if (quoi === 'labys') {
  const filtre = process.argv[3] ? process.argv[3].split(',').map(Number) : null;
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    if (filtre && !filtre.includes(ca)) continue;
    for (const N of [9, 11, 13]) {
      const { L, texte } = dessiner(ca, N);
      console.log(`\n${O.CARTES[ca]} ${N}×${N} : ${L.G} groupes de murs mobiles (${L.M} murs), ${L.cols.length / 2} colonnes, ${L.sp.length} places de scarabées`);
      console.log(texte);
    }
  }
} else if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const eqs = sim.modes[mode].equipes, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0), placeGains = new Array(eqs.length).fill(0);
    let nuls = 0, prises = 0, charges = 0, chocs = 0, ticks = 0, dalles = 0, passages = 0, us = 0;
    const N = Number(process.argv[3]) || 40;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const t0 = process.hrtime.bigint();
      const s = jouer(g * 7919, config), e = s.etat;
      us += Number(process.hrtime.bigint() - t0) / 1000;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { prises += e.pkt[c]; charges += e.nb[c]; chocs += e.nh[c]; dalles += e.nd[c]; passages += e.np[c]; if (s.resultat.gagnant === e.eq[c]) placeGains[e.sd[c]]++; }
      ticks += s.k();
    }
    const parManche = (x) => (x / N / 3).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · par place de départ ${placeGains.join('/')} · par manche : ramassés ${parManche(prises)}, charges ${parManche(charges)}, coups ${parManche(chocs)}, dalle ${parManche(dalles)} · partie ${(ticks / N / 20).toFixed(0)} s · ${(us / ticks).toFixed(1)} µs/tick`);
  }
} else if (quoi === 'duels') {
  const N = Number(process.argv[3]) || 50;
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let g = 0, nuls = 0;
    for (let i = 1; i <= N; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      if (s.resultat.gagnant < 0) nuls++;
    }
    console.log(`duel niveau ${a} contre ${b} : ${g} / ${2 * N} (nuls ${nuls})`);
  }
  let g0 = 0, nuls = 0;
  for (let i = 1; i <= 100; i++) { const s = jouer((i * 40503) >>> 0, { ligne: 1, ctl: [2, 2] }); if (s.resultat.gagnant === 0) g0++; if (s.resultat.gagnant < 0) nuls++; }
  console.log(`équité du duel (niveau 2 contre 2) : camp 0 gagne ${g0} / 100 (nuls ${nuls})`);
} else if (quoi === 'niveaux') {
  const filtre = process.argv[3] && process.argv[3] !== 'tous' ? process.argv[3].split(',').map(Number) : null;
  const N = Number(process.argv[4]) || 100;
  const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [2, 3, 5]) {
      let gagnes = 0, e2 = 0, e3 = 0, nuls = 0;
      const prises = [], coups = [], ecarts = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }, (e) => { e.fo[0] = f; }), e = s.etat;
        const gagne = s.resultat.gagnant === e.eq[0];
        if (gagne) gagnes++;
        if (s.resultat.gagnant < 0) nuls++;
        let second = 0;
        for (let t = 0; t < e.nt; t++) if (t !== e.eq[0] && e.tt[t] > second) second = e.tt[t];
        const ecart = e.tt[e.eq[0]] - second;
        if (e.pkt[0] >= L.a) e2++;
        if (L.m ? gagne && ecart >= L.m : e.nh[0] >= L.b) e3++;
        prises.push(e.pkt[0]); coups.push(e.nh[0]); ecarts.push(ecart);
      }
      ligne.push(`f${f} ${String(Math.round(gagnes * 100 / N)).padStart(3)} %${nuls ? ` (nuls ${nuls})` : ''} ★2 ${String(Math.round(e2 * 100 / N)).padStart(3)} ★3 ${String(Math.round(e3 * 100 / N)).padStart(3)}`);
      if (f === 3) detail = `  [f3 ramassés ${centile(prises, 0.4)}-${centile(prises, 0.6)}, coups ${centile(coups, 0.4)}-${centile(coups, 0.6)}, écart ${centile(ecarts, 0.4)}-${centile(ecarts, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a}${L.m ? ' m ' + L.m : ' b ' + L.b}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'apercus') {
  // Images du jeu : comme l'enveloppe (90-fin), le joueur (ctl 0) est tenu par un robot moyen (2) et les autres
  // par des robots faciles (1). On cherche l'instant où beaucoup de scarabées sont au sol, où le joueur en porte
  // plusieurs et où un groupe de murs est annoncé, sur quelques graines.
  for (const niv of [4, 11, 20]) {
    const L = O.NIVEAUX[niv - 1];
    let meilleur = null;
    for (let graine = 1; graine <= 8; graine++) {
      const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 2 : 1));
      const s = new TR.Simulation(simR, graine, { niv, camps: L.n, ctl });
      while (!s.resultat && s.k() < 1400) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph !== 1 || e.k - e.t0 < 120 || e.tE - e.k < 240) continue;
        let sol = 0; for (let i = 0; i < O.POOL; i++) if (e.sv[i]) sol++;
        // Le joueur loin des bords (la caméra le suit) et d'autres explorateurs autour de lui.
        let proches = 0; for (let c = 1; c < e.nc; c++) if (Math.abs(e.px[c] - e.px[0]) < 5000 && Math.abs(e.py[c] - e.py[0]) < 6000) proches++;
        const bord = Math.max(Math.abs(e.px[0]), Math.abs(e.py[0])) > (e.N - 4) * 1000 ? 12 : 0;
        const note = sol + Math.min(e.sc[0], 8) * 2 + (e.ga >= 0 ? 6 : 0) + Math.min(proches, 3) * 4 - bord;
        if (!meilleur || note > meilleur.note) meilleur = { note, graine, ticks: s.k(), sc: e.sc[0], sol };
      }
    }
    console.log(`niveau ${niv} : graine ${meilleur.graine}, tick ${meilleur.ticks} (note ${meilleur.note}, ${meilleur.sc} portés, ${meilleur.sol} au sol)`);
  }
}
