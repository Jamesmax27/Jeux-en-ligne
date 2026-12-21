#!/usr/bin/env node
// Cache-Cache Laser : outil d'équilibre et de mesure (à la main, rien de bloquant). Fait jouer des robots :
//   node sources/cache-cache-laser/outils/sim.mjs cartes [n°]   labyrinthes dessinés en lettres, pièces
//                                                               atteignables, vues entre places de départ
//   node sources/cache-cache-laser/outils/sim.mjs depart [N]    chaque plan : mètres à marcher avant de voir un
//                                                               adversaire ; chaque mode : moment des touches
//   node sources/cache-cache-laser/outils/sim.mjs modes         modes en ligne (victoires par place, durée,
//                                                               manches finies au chrono, touches)
//   node sources/cache-cache-laser/outils/sim.mjs duels         robots forts contre faibles (duel)
//   node sources/cache-cache-laser/outils/sim.mjs niveaux [N] [liste]  chaque niveau, N graines : victoires
//                                                               du joueur (robot de force 2, 3 ou 5 à sa place)
//   node sources/cache-cache-laser/outils/sim.mjs perf          microsecondes par tick à 2, 4 et 8
//   node sources/cache-cache-laser/outils/sim.mjs apercus       moments de partie pour les images du jeu
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { paires, revele, touchesAuDepart } from './depart.mjs';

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

function paireUtile(N, i, j) {
  if (N === 9) return [0, 2, 4, 6].includes(i) && [0, 2, 4, 6].includes(j) || [0, 3, 5].includes(i) && [0, 3, 5].includes(j);
  return true;
}
if (quoi === 'cartes') {
  // node sim.mjs cartes [n°] [N] : chaque labyrinthe, à 9 et 11 pièces de côté ; dessin du N demandé
  // (11 par défaut). ouverture : part moyenne de l'arène vue d'un point (cases sûres) ; vue la plus longue.
  const seul = process.argv[3] !== undefined ? Number(process.argv[3]) : -1, taille = Number(process.argv[4]) || 11;
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    if (seul >= 0 && ca !== seul) continue;
    for (const N of [9, 11]) {
      const G = O.grilleDe(ca, N), places = [];
      for (let i = 0; i < 8; i++) places.push(O.placeAnneau(ca, N, i));
      const vues = [];
      // Seules comptent les places qui partent ensemble : de 2 à 4 joueurs à 9 pièces, de 5 à 8 à 11.
      for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (paireUtile(N, i, j) && O.voit(G, places[i][0], places[i][1], places[j][0], places[j][1])) vues.push(i + '-' + j);
      let nlibres = 0;
      for (let v = -N + 1; v < N; v += 2) for (let u = -N + 1; u < N; u += 2) if (G.sur[2 * (v + N) * G.NF + 2 * (u + N)]) nlibres++;
      const libres = places.filter((p) => { const c = O.caseDe(G, p[0], p[1]); return G.sur[c[1] * G.NF + c[0]]; }).length;
      // Ouverture.
      const pts = [];
      for (let y = 2; y < G.NF - 1; y += 2) for (let x = 2; x < G.NF - 1; x += 2) if (G.sur[y * G.NF + x]) pts.push(O.centreCase(G, x, y));
      let vus = 0, total = 0, plus = 0;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        total++;
        if (O.voit(G, pts[i][0], pts[i][1], pts[j][0], pts[j][1])) { vus++; const dx = pts[i][0] - pts[j][0], dy = pts[i][1] - pts[j][1]; plus = Math.max(plus, Math.sqrt(dx * dx + dy * dy)); }
      }
      console.log(O.CARTES[ca].padEnd(9) + ' N=' + String(N).padEnd(2) + ' : pièces ' + G.pieces.length / 2 + ' / ' + N * N + (nlibres !== G.pieces.length / 2 ? ' (POCHES : ' + nlibres + ' libres)' : '') + ', départs libres ' + libres + '/8, ouverture ' + (100 * vus / total).toFixed(1) + ' %, vue la plus longue ' + (plus / 1000).toFixed(1) + ' m' + (vues.length ? ' · VUES ENTRE DÉPARTS ' + vues.join(' ') : ''));
      if (N === taille && seul >= 0) {
        const lignes = [];
        for (let y = 0; y < G.NF; y++) {
          let l = '';
          for (let x = 0; x < G.NF; x++) {
            let ch = G.mur[y * G.NF + x] ? '#' : G.sur[y * G.NF + x] ? '.' : ' ';
            for (let i = 0; i < 8; i++) { const c = O.caseDe(G, places[i][0], places[i][1]); if (c[0] === x && c[1] === y) ch = String(i); }
            l += ch + (G.mur[y * G.NF + x] ? '#' : ' ');
          }
          lignes.push(l);
        }
        console.log(lignes.join('\n'));
      }
    }
  }
} else if (quoi === 'depart') {
  // Pour chaque plan : mètres que deux joueurs partis ensemble doivent marcher (chacun) avant de pouvoir se
  // voir, paire la plus proche à 9 et à 11 pièces. Puis, pour chaque mode et chaque plan, entre robots de
  // force 2 : part des touches dans les 3 premières secondes d'une manche et médiane de la première touche.
  const G = Number(process.argv[3]) || 24;
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    const l = [];
    for (const N of [9, 11]) {
      let min = Infinity, ou = '';
      for (const [i, j] of paires(N)) { const m = revele(O, ca, N, i, j); if (m < min) { min = m; ou = i + '-' + j; } }
      l.push(`${N} pièces : ${min.toFixed(1)} m (${ou})`);
    }
    console.log(`${O.CARTES[ca].padEnd(9)} ${l.join(' · ')}`);
  }
  for (const mode of O.MODES) {
    const r = touchesAuDepart(TR, sim, mode, { graines: G, force: 2 }), parCarte = [];
    for (const carte of O.CARTES) { const c = touchesAuDepart(TR, sim, mode, { graines: Math.max(4, G >> 2), force: 2, carte }); parCarte.push(`${carte} ${Math.round(c.avant3 * 100)} %/${c.mediane.toFixed(1)} s`); }
    console.log(`${mode.padEnd(8)} touches avant 3 s ${(r.avant3 * 100).toFixed(1)} %, 1re touche médiane ${r.mediane.toFixed(1)} s (${r.manches} manches) · ${parCarte.join(', ')}`);
  }
} else if (quoi === 'modes') {
  const N = Number(process.argv[3]) || 40;
  for (const mode of O.MODES) {
    const eqs = sim.modes[mode].equipes, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, ticks = 0, manches = 0, chrono = 0, vides = 0, touches = 0, tirs = 0, places = new Array(eqs.length).fill(0);
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let man = -1, ph = -1;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 2 && ph === 1) {
          manches++;
          if (e.k + 1 >= e.tE || s.etat.k >= e.tE - 1) {
            let vivants = 0; for (let t = 0; t < nt; t++) if (O.equipeEnJeu(e, t)) vivants++;
            if (vivants > 1) chrono++;
          }
          let t0 = 0; for (let c = 0; c < e.nc; c++) t0 += e.tc[c];
          if (t0 === 0) vides++;
        }
        ph = e.ph; man = e.man;
      }
      const e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { touches += e.th[c]; tirs += e.ns[c]; }
      ticks += s.k();
      void man; void places;
    }
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · manches ${manches} dont au chrono ${chrono}, sans touche ${vides} · touches par manche ${(touches / manches).toFixed(1)}, tirs ${(tirs / manches).toFixed(1)} · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
} else if (quoi === 'duels') {
  const N = Number(process.argv[3]) || 50;
  for (const [a, b] of [[3, 1], [2, 1], [3, 2], [2, 2], [3, 3]]) {
    let g = 0, nuls = 0, duree = 0;
    for (let i = 1; i <= N; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      if (s.resultat.gagnant < 0) nuls++;
      duree += s.k();
    }
    console.log(`duel niveau ${a} contre ${b} : ${g} / ${2 * N} (nuls ${nuls}) · partie ${(duree / 2 / N / 20).toFixed(0)} s`);
  }
  // Manches d'un duel en ligne (manches de 50 s) entre robots de même force : durée jusqu'à la touche,
  // manches finies au chrono sans touche.
  for (const [niv, f] of [[1, 2], [2, 3], [3, 5]]) {
    const durees = [];
    let chrono = 0;
    for (let i = 1; i <= 40; i++) {
      const cfg = TR.configMode(sim, { mode: 'duel', niveau: niv }, 0, i * 40503);
      cfg.ctl = [niv, niv];
      const s = new TR.Simulation(sim, (i * 40503) >>> 0, cfg);
      let ph = -1, t0 = 0;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 1 && ph !== 1) t0 = e.k;
        if (e.ph !== 1 && ph === 1) {
          durees.push((e.k - t0) * O.TICK / 1000);
          if (O.equipeEnJeu(e, 0) && O.equipeEnJeu(e, 1)) chrono++;
        }
        ph = e.ph;
      }
    }
    durees.sort((x, y) => x - y);
    const q = (p) => durees[Math.floor(p * (durees.length - 1))].toFixed(1);
    console.log(`manche de duel en ligne, forces ${f} contre ${f} : ${durees.length} manches, médiane ${q(0.5)} s, 10e centile ${q(0.1)} s, 90e ${q(0.9)} s, finies au chrono sans sortie ${chrono}`);
  }
} else if (quoi === 'niveaux') {
  const N = Number(process.argv[3]) || 100;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    for (const f of [2, 3, 5]) {
      let g = 0, a = 0, b = 0;
      for (let i = 1; i <= N; i++) {
        const ctl = [1]; for (let c = 1; c < L.n; c++) ctl.push(1);
        const s = new TR.Simulation(sim, (i * 2246822519 + niv) >>> 0, { niv, ctl });
        s.etat.fo[0] = f;
        while (!s.resultat && s.k() < 20000) s.avancer([]);
        const e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) g++;
        if (e.th[0] >= L.a) a++;
        if (e.nv[0] <= L.b && e.ns[0] > 0) b++;
      }
      ligne.push(`force ${f} : ${String(Math.round(100 * g / N)).padStart(3)} % (étoile a ${String(Math.round(100 * a / N)).padStart(3)} %, b ${String(Math.round(100 * b / N)).padStart(3)} %)`);
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n} joueurs${L.eq ? ', équipes' : ''}) · ${ligne.join(' · ')}`);
  }
} else if (quoi === 'perf') {
  for (const mode of ['duel', 'chacun4', 'chacun8']) {
    const config = TR.configMode(sim, { mode, niveau: 3 }, 0, 99);
    config.ctl = config.ctl.map(() => 3);
    let ticks = 0, t0 = process.hrtime.bigint();
    for (let g = 1; g <= 6; g++) {
      const s = new TR.Simulation(sim, g * 31337, config);
      while (!s.resultat && s.k() < 40000) s.avancer([]);
      ticks += s.k();
    }
    const us = Number(process.hrtime.bigint() - t0) / 1000 / ticks;
    console.log(`${mode.padEnd(8)} ${us.toFixed(1)} µs par tick (robots compris), ${ticks} ticks`);
  }
} else if (quoi === 'apercus') {
  // node sim.mjs apercus [mode] [graines] : moments parlants vus par le camp 0 (celui des images du jeu) :
  // un tir de son équipe vers un adversaire en vue, de préférence une touche, avec du monde autour.
  // Colonnes : graine, tick (à donner à F.regles.apercu, ticks), manche, tireur, touché ?, longueur du rayon
  // (3 m au moins), adversaires vus, joueurs en jeu.
  const mode = process.argv[3] || 'chacun8', G = Number(process.argv[4]) || 30;
  for (let g = 1; g <= G; g++) {
    const config = TR.configMode(sim, { mode, niveau: 2 }, 1, g);
    config.ctl = config.ctl.map((x) => x || 2);
    const s = new TR.Simulation(sim, g, config);
    const moments = [];
    let vu = 0;
    while (!s.resultat && s.k() < 6000) {
      s.avancer([]);
      const e = s.etat;
      for (const ev of e.ev) if (ev[0] > vu) {
        vu = ev[0];
        if (ev[2] !== O.EV.TIR || e.ph !== 1 || !e.vi[0] || e.eq[ev[3]] !== e.eq[0]) continue;
        let vus = 0, enJeu = 0;
        for (let c = 0; c < e.nc; c++) { if (e.vi[c]) enJeu++; if ((e.vu[e.eq[0]] >> c) & 1) vus++; }
        const lg = Math.hypot(ev[4] - e.px[ev[3]], ev[5] - e.py[ev[3]]) / 1000;
        if (!vus || lg < 3) continue;                 // un rayon assez long pour se voir sur l'image
        const touche = e.ev.some((x) => x[2] === O.EV.TOUCHE && x[4] === ev[3] && x[1] >= ev[1] && x[1] <= ev[1] + 1);
        moments.push(`${s.k()} (m${e.man + 1}, ${ev[3] === 0 ? 'moi' : 'équipe ' + ev[3]}${touche ? ', touché' : ''}, rayon ${lg.toFixed(1)} m, vus ${vus}, en jeu ${enJeu})`);
      }
    }
    if (moments.length) console.log(`graine ${g} carte ${config.carte} : ${moments.slice(0, 6).join(' · ')}`);
  }
}

