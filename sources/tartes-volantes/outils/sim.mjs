#!/usr/bin/env node
// Tartes Volantes : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/tartes-volantes/outils/sim.mjs            modes en ligne (victoires par place, égalités,
//                                                         durée des manches, toques perdues, renvois)
//   node sources/tartes-volantes/outils/sim.mjs carriere   chaque niveau : victoires du joueur (robot de
//                                                         force 2, 3 ou 5 à sa place) et étoiles 2 et 3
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
const O = sim.outils, EV = O.EV;

// Joue une partie et relève les évènements de chaque manche au passage (ils ne restent que 60 ticks).
function jouer(graine, config) {
  const s = new TR.Simulation(sim, graine, config);
  const vus = new Set(), m = { touches: 0, renvois: 0, prises: 0, elimines: 0, manches: [], debut: 0, tirs: 0, ecrases: 0 };
  while (!s.resultat && s.k() < 40000) {
    s.avancer([]);
    for (const v of s.etat.ev) {
      if (vus.has(v[0])) continue;
      vus.add(v[0]);
      if (v[2] === EV.TOUCHE) { m.touches++; if (v[4] >= 0) m.prises++; }
      else if (v[2] === EV.RENVOI) m.renvois++;
      else if (v[2] === EV.ELIMINE) m.elimines++;
      else if (v[2] === EV.TIR) m.tirs++;
      else if (v[2] === EV.ECRASE) m.ecrases++;
      else if (v[2] === EV.MANCHE) m.debut = v[1];
      else if (v[2] === EV.FIN_MANCHE) {
        const e = s.etat;
        let debout = 0;
        for (let c = 0; c < e.nc; c++) if (O.debout(e, c)) debout++;
        m.manches.push({ duree: v[1] - m.debut, debout, avantChrono: v[1] - m.debut < e.dur });
      }
    }
  }
  return { s, m };
}
const quoi = process.argv[2] || 'modes';
const N = Number(process.argv[3]) || 40;

// node sim.mjs apercus : cherche, pour chaque image du jeu (regles.apercu), la graine et le tick où il se passe le
// plus de choses près du joueur (tarte, tomate et petits pois en vol, machines allumées, un renvoi), tous debout.
if (quoi === 'apercus') {
  const IMAGES = [
    { nom: 1, config: () => ({ niv: 5, camps: 4, ctl: [0, 1, 1, 1] }) },
    { nom: 2, config: (g) => TR.configMode(sim, { mode: 'equipes', niveau: 2 }, 1, g) },
    { nom: 3, config: (g) => TR.configMode(sim, { mode: 'chacun8', niveau: 2 }, 1, g) },
  ];
  const note = (e) => {
    if (e.ph !== 1 || e.vi[0] !== O.V_PISTE || e.to[0] < 2) return -1;
    const loin = e.nc >= 8 ? 6500 : 1e9, px = e.px[0], py = e.py[0];
    const pres = (x, y) => Math.abs(x - px) < loin && Math.abs(y - py) < loin * 0.8;
    let tar = 0, tom = 0, poi = 0, ret = 0, lit = 0, deb = 0;
    for (let i = 0; i < e.qi.length; i++) {
      const k = e.qk[i], x = k === O.TARTE ? e.qtx[i] : e.qx[i], y = k === O.TARTE ? e.qty[i] : e.qy[i];
      if (!pres(x, y)) continue;
      if (k === O.TARTE) tar++; else if (k === O.TOMATE) tom++; else if (k === O.POIS) poi++;
      if (e.qn[i] > 0 || k === O.PLATE) ret++;
    }
    for (let m = 0; m < e.ma.length; m++) if (e.ma[m] > e.k) lit++;
    for (let c = 0; c < e.nc; c++) if (e.vi[c] === O.V_PISTE) deb++;
    const sortes = (tar > 0) + (tom > 0) + (poi > 0);
    return sortes * 3 + Math.min(tar, 3) + Math.min(tom, 2) + Math.min(poi, 5) * 0.3 + Math.min(lit, 4) * 0.6 + (ret ? 3 : 0) - (e.nc - deb) * 1.5;
  };
  for (const im of IMAGES) {
    const meilleurs = [];
    for (let g = 1; g <= N; g++) {
      const cfg = im.config(g); cfg.ctl = cfg.ctl.map((x) => x || 2);
      const s = new TR.Simulation(sim, g, cfg);
      while (!s.resultat && s.k() < O.PREPARATION + 700) {
        s.avancer([]);
        if (s.k() < O.PREPARATION + 120 || s.k() % 2) continue;
        const v = note(s.etat);
        if (v > 0) meilleurs.push([v, g, s.k() - O.PREPARATION]);
      }
    }
    meilleurs.sort((x, y) => y[0] - x[0]);
    console.log('image ' + im.nom + ' : ' + meilleurs.slice(0, 6).map((m) => 'graine ' + m[1] + ' PREPARATION + ' + m[2] + ' (' + m[0].toFixed(1) + ')').join(' · '));
  }
  process.exit(0);
}
if (quoi === 'modes') {
  for (const mode of O.MODES) {
    const n = sim.modes[mode].equipes.length, nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, ticks = 0, touches = 0, renvois = 0, prises = 0, elimines = 0, manches = 0, duree = 0, avant = 0, debout = 0, tirs = 0;
    let mancheEgale = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const { s, m } = jouer(g * 7919, config);
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      ticks += s.k(); touches += m.touches; renvois += m.renvois; prises += m.prises; elimines += m.elimines; tirs += m.tirs;
      for (const x of m.manches) { manches++; duree += x.duree; if (x.avantChrono) avant++; debout += x.debout; }
      // Manche à égalité parfaite (deux équipes au même rang) : vu dans e.rp à la fin de la dernière manche.
      const e = s.etat, rps = [];
      for (let t = 0; t < e.nt; t++) rps.push(e.rp[t]);
      if (new Set(rps).size < rps.length) mancheEgale++;
    }
    const pm = (x) => (x / Math.max(1, manches)).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls}/${N} (dernière manche à rang partagé ${mancheEgale}) · par manche : tirs ${pm(tirs)}, toques perdues ${pm(touches)} dont prises par renvoi ${pm(prises)}, renvois ${pm(renvois)}, éliminés ${pm(elimines)}, debout à la fin ${pm(debout)} · manche ${(duree / Math.max(1, manches) / 20).toFixed(1)} s, finie avant le chrono ${avant}/${manches} · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
  // Duel : fort contre faible, puis équité des deux places à force égale.
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const { s } = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    console.log(`duel force ${a} contre ${b} : ${g} / 60`);
  }
} else {
  // node sim.mjs carriere 20 [3,7,12] : N parties par niveau, seulement ces niveaux.
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    for (const f of [1, 2, 3]) {
      let gagne = 0, e2 = 0, e3 = 0, duree = 0;
      for (let g = 1; g <= N; g++) {
        const ctl = [f]; for (let c = 1; c < L.n; c++) ctl.push(1);
        const { s } = jouer(niv * 1000 + g, { niv, camps: L.n, ctl });
        const e = s.etat, r = s.resultat;
        duree += s.k();
        const victoire = r.gagnant === e.eq[0];
        if (victoire) gagne++;
        if (victoire && e.to[0] >= L.a) e2++;
        if (victoire && e.nr[0] >= L.b) e3++;
      }
      ligne.push(`force ${f} : ${gagne}/${N} (★2 ${e2}, ★3 ${e3})`);
      if (f === 3) ligne.push(`${(duree / N / 20).toFixed(0)} s`);
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n} ${L.eq ? 'équipes' : 'seuls'}, ${O.CARTES[L.ca]}) : ${ligne.join(' · ')}`);
  }
}
