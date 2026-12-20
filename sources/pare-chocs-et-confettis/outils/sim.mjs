#!/usr/bin/env node
// Pare-Chocs et Confettis : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/pare-chocs-et-confettis/outils/sim.mjs              modes en ligne (victoires, touches, tirs…)
//   node sources/pare-chocs-et-confettis/outils/sim.mjs duel         robots fort contre faible, équité du duel
//   node sources/pare-chocs-et-confettis/outils/sim.mjs equite [N]   victoires par place dans chaque mode
//   node sources/pare-chocs-et-confettis/outils/sim.mjs niveaux [3,7] [N]   chaque niveau : victoires du joueur
//                                     (robot de force 2, 3 ou 5 à sa place, à pleine vitesse), étoiles 2 et 3
//   node sources/pare-chocs-et-confettis/outils/sim.mjs temps        temps de calcul d'un tick à 2, 4 et 8
//   node sources/pare-chocs-et-confettis/outils/sim.mjs apercus      moments de partie pour les images du jeu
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

function jouer(graine, config) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < 40000) s.avancer([]);
  return s;
}
const quoi = process.argv[2] || 'modes';
const somme = (l) => l.reduce((a, b) => a + b, 0);

if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const eqs = sim.modes[mode].equipes, n = eqs.length, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, touches = 0, tirs = 0, bonus = 0, pares = 0, ticks = 0, egauxManche = 0, manches = 0, zeros = 0;
    const N = 30;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let manchePrec = -1;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 2 && e.man !== manchePrec) {
          manchePrec = e.man; manches++;
          // Égalité parfaite en tête de manche ?
          const rangs = []; for (let t = 0; t < e.nt; t++) rangs.push(e.rp[t]);
          const max = Math.max(...rangs);
          if (rangs.filter((r) => r === max).length > 1) egauxManche++;
          for (let c = 0; c < e.nc; c++) if (!e.ms[e.eq[c]]) zeros++;
        }
      }
      const e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < e.nc; c++) { touches += e.nk[c]; tirs += e.nf[c]; bonus += e.nb[c]; pares += e.npa[c]; }
      ticks += s.k();
    }
    const pm = (x) => (x / N / 3 / n).toFixed(2);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · par auto et par manche : touches ${pm(touches)}, tirs ${pm(tirs)} (réussite ${Math.round(100 * touches / Math.max(1, tirs))} %), bonus ${pm(bonus)}, boucliers utiles ${pm(pares)} · manches à égalité en tête ${egauxManche}/${manches} · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
} else if (quoi === 'duel') {
  for (const [a, b] of [[3, 1], [2, 1], [3, 2], [1, 1], [2, 2], [3, 3]]) {
    let g = 0, nuls = 0, duree = 0;
    const P = 60;
    for (let i = 1; i <= P; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
      if (s.resultat.gagnant < 0) nuls++;
      duree += s.k();
    }
    console.log(`duel niveau ${a} contre ${b} : ${g} / ${2 * P} (${Math.round(50 * g / P)} %), nuls ${nuls}, partie ${Math.round(duree / 2 / P / 20)} s`);
  }
  let c0 = 0, nuls = 0;
  for (let g = 1; g <= 100; g++) { const s = jouer(g * 7 + 1, { ligne: 1, ctl: [2, 2] }); if (s.resultat.gagnant === 0) c0++; if (s.resultat.gagnant < 0) nuls++; }
  console.log(`équité du duel (deux robots moyens, 100 parties) : camp 0 gagne ${c0}, nuls ${nuls}`);
} else if (quoi === 'equite') {
  const N = Number(process.argv[3]) || 200;
  for (const mode of O.MODES) {
    const eqs = sim.modes[mode].equipes, n = eqs.length, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0), touches = new Array(n).fill(0);
    let nuls = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 104729);
      config.ctl = config.ctl.map(() => 2);
      const s = jouer(g * 104729 + 3, config);
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let c = 0; c < n; c++) touches[c] += s.etat.nk[c];
    }
    console.log(`${mode.padEnd(8)} ${N} parties : victoires par équipe ${gains.join('/')} (juste : ${Math.round((N - nuls) / nt)}), nuls ${nuls} · touches par place ${touches.map((t) => (t / N).toFixed(1)).join('/')}`);
  }
} else if (quoi === 'niveaux') {
  const filtre = process.argv[3] && process.argv[3] !== 'tous' ? process.argv[3].split(',').map(Number) : null;
  const N = Number(process.argv[4]) || 100;
  const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const ko = [], hit = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv * 31, { niv, camps: L.n, ctl }), e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        if (e.nk[0] >= L.a) e2++;
        if (e.nh[0] <= L.b) e3++;
        ko.push(e.nk[0]); hit.push(e.nh[0]);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(Math.round(100 * gagnes / N)).padStart(3)} % ★2 ${String(Math.round(100 * e2 / N)).padStart(3)} ★3 ${String(Math.round(100 * e3 / N)).padStart(3)}`);
      if (f >= 2) detail += `  [f${[0, 2, 3, 5][f]} touches ${centile(ko, 0.4)}-${centile(ko, 0.6)}, touché ${centile(hit, 0.4)}-${centile(hit, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} b ${L.b}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'temps') {
  for (const mode of ['duel', 'chacun4', 'chacun8']) {
    const config = TR.configMode(sim, { mode, niveau: 3 }, 0, 4242);
    config.ctl = config.ctl.map(() => 3);
    const s = new TR.Simulation(sim, 4242, config);
    for (let k = 0; k < 200; k++) s.avancer([]);
    const t0 = performance.now(); let n = 0;
    while (!s.resultat && n < 2000) { s.avancer([]); n++; }
    console.log(`${mode} (${config.camps} autos, robots forts) : ${(1000 * (performance.now() - t0) / n).toFixed(1)} µs par tick (${n} ticks)`);
  }
} else if (quoi === 'apercus') {
  // Moments lisibles : des boules en vol, une ou deux autos en tourbillon (pas une mêlée), les autos étalées sur
  // la piste, le joueur (camp 0) armé et hors tourbillon, aucune vague de bonus qui vient d'être annoncée.
  for (const [mode, carte] of [['chacun8', 'manege'], ['chacun4', 'stands'], ['equipes', 'piste'], ['duos', 'kiosque']]) {
    let meilleur = null;
    for (let g = 1; g <= 40; g++) {
      const config = TR.configMode(sim, { mode, carte, niveau: 2 }, 1, g);
      config.ctl = config.ctl.map((x) => x || 2);
      const s = new TR.Simulation(sim, g, config);
      let apparu = -100;
      while (!s.resultat && s.k() < 1000) {
        s.avancer([]);
        const e = s.etat, k = s.k();
        if (e.ev.some((v) => v[2] === O.EV.APPARU && v[1] === k)) apparu = k;
        if (e.ph !== 1 || k < 300 || k - apparu < 30 || k < e.ko[0]) continue;
        let tour = 0, mx = 0, my = 0, ecart = 0;
        for (let c = 0; c < e.nc; c++) { if (k < e.ko[c]) tour++; mx += e.px[c] / e.nc; my += e.py[c] / e.nc; }
        for (let c = 0; c < e.nc; c++) ecart += Math.hypot(e.px[c] - mx, e.py[c] - my) / e.nc / e.HS;
        const val = e.qi.length * 3 + (tour >= 1 && tour <= 2 ? 5 : tour > 3 ? -8 : 0) + ecart * 12 + (e.mu[0] ? 3 : 0) + somme(e.bk.map((b) => (b ? 0.5 : 0)));
        if (!meilleur || val > meilleur.val) meilleur = { val, g, k, boules: e.qi.length, tour, ecart: ecart.toFixed(2) };
      }
    }
    console.log(`${mode} / ${carte} : graine ${meilleur.g}, tick ${meilleur.k} (${meilleur.boules} boules, ${meilleur.tour} en tourbillon, écart moyen ${meilleur.ecart} du demi-côté)`);
  }
}
