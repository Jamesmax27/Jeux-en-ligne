#!/usr/bin/env node
// Cristaux à la Chaîne : outil d'équilibre (à la main, rien de bloquant). Fait jouer des robots et résume :
//   node sources/cristaux-a-la-chaine/outils/sim.mjs [modes] [parties]
//        modes en ligne : victoires par place, nuls, prises, roches pièges, charges ; duels fort contre faible
//   node sources/cristaux-a-la-chaine/outils/sim.mjs niveaux [graines] [3,7,12]
//        chaque niveau : victoires du joueur (robot de force 2, 3 ou 5 à sa place, à la vitesse d'un vrai
//        joueur), étoiles 2 et 3, et les centiles des points et des roches pièges du joueur moyen
//   node sources/cristaux-a-la-chaine/outils/sim.mjs egalites [parties]
//        manches où deux équipes finissent premières ex aequo, et ce qui les départagerait
//   node sources/cristaux-a-la-chaine/outils/sim.mjs campeur [parties]
//        un joueur qui reste posté en haut d'une voie sans jamais s'écarter des roches, contre des robots
//   node sources/cristaux-a-la-chaine/outils/sim.mjs apercus
//        graines et ticks des trois images du jeu (window.JEL_APERCU)
//   node sources/cristaux-a-la-chaine/outils/sim.mjs vitesse
//        microsecondes par tick à 2, 4 et 8 mineurs (robots moyens)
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
const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };

if (quoi === 'modes') {
  const N = Number(process.argv[3]) || 40;
  for (const mode of O.MODES) {
    const eqs = sim.modes[mode].equipes, n = eqs.length, nt = Math.max(...eqs) + 1, gains = new Array(nt).fill(0), places = new Array(n).fill(0);
    let nuls = 0, prises = 0, pieges = 0, charges = 0, coups = 0, ticks = 0, egaux = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let ph = s.etat.ph;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        // Fin d'une manche : les deux premières équipes sont-elles à égalité (mêmes points, au même moment) ?
        if (e.ph === 2 && ph !== 2) { const l = e.rp.slice(0, e.nt).sort((x, y) => y - x); if (l[0] === l[1]) egaux++; }
        ph = e.ph;
      }
      const e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      // Places : la place de départ du mineur gagnant (premier de l'équipe gagnante), pour l'équité.
      for (let c = 0; c < e.nc; c++) if (e.eq[c] === s.resultat.gagnant) places[e.sd[c]]++;
      for (let c = 0; c < e.nc; c++) { prises += e.nk[c]; pieges += e.np[c]; charges += e.nb[c]; coups += e.nh[c]; }
      // Manches à égalité de points en tête.
      ticks += s.k();
    }
    const parManche = (x) => (x / N / 3 / n).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · places ${places.join('/')} · par mineur et par manche : prises ${parManche(prises)}, roches ${parManche(pieges)}, charges ${parManche(charges)}, coups ${parManche(coups)} · manches à égalité en tête ${(egaux * 100 / N / 3).toFixed(0)} % · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
  // Duel : fort contre faible.
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    console.log(`duel force ${a} contre ${b} : ${g} / 60`);
  }
} else if (quoi === 'niveaux' || quoi === 'carriere') {
  // Le joueur est le mineur 0 (robot de force 2, 3 ou 5 à sa place, à la vitesse d'un vrai joueur). Les 40e
  // et 60e centiles des points et des roches du joueur moyen (force 3) aident à régler les objectifs a et b.
  const N = Number(process.argv[3]) || 100;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const points = [], roches = [], gros = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        if (e.sc[0] >= L.a) e2++;
        if (L.b !== undefined ? e.np[0] <= L.b : e.ng[0] >= L.g) e3++;
        points.push(e.sc[0]); roches.push(e.np[0]); gros.push(e.ng[0]);
      }
      ligne.push(`f${[0, 2, 3, 5][f]} ${String(Math.round(gagnes * 100 / N)).padStart(3)} % ★2 ${String(Math.round(e2 * 100 / N)).padStart(3)} ★3 ${String(Math.round(e3 * 100 / N)).padStart(3)}`);
      if (f === 2) detail = `  [f3 points ${centile(points, 0.4)}-${centile(points, 0.6)}, roches ${centile(roches, 0.4)}-${centile(roches, 0.6)}, gros ${centile(gros, 0.4)}-${centile(gros, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n}${L.eq ? ' équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} ${L.b !== undefined ? 'b ' + L.b : 'g ' + L.g}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'egalites') {
  // Manches où deux équipes finissent premières ex aequo (mêmes points, atteints au même tick) : combien
  // seraient départagées par les gros cristaux, puis par le moins de roches pièges de la manche ?
  const N = Number(process.argv[3]) || 80;
  for (const mode of O.MODES) {
    let manches = 0, egales = 0, parGros = 0, parRoches = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = new TR.Simulation(sim, g * 7919, config);
      let ph = s.etat.ph, ng0 = null, np0 = null;
      while (!s.resultat && s.k() < 40000) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph === 1 && ph !== 1) { ng0 = e.ng.slice(); np0 = e.np.slice(); }
        if (e.ph === 2 && ph !== 2) {
          manches++;
          const haut = Math.max(...e.rp.slice(0, e.nt)), tetes = [];
          for (let t = 0; t < e.nt; t++) if (e.rp[t] === haut) tetes.push(t);
          if (tetes.length > 1) {
            egales++;
            const somme = (l, l0, t) => { let n = 0; for (let c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += l[c] - l0[c]; return n; };
            const gros = tetes.map((t) => somme(e.ng, ng0, t)), roches = tetes.map((t) => somme(e.np, np0, t));
            const gMax = Math.max(...gros), avecG = tetes.filter((_, i) => gros[i] === gMax);
            if (avecG.length === 1) parGros++;
            else {
              const r = avecG.map((t) => roches[tetes.indexOf(t)]), rMin = Math.min(...r);
              if (r.filter((x) => x === rMin).length === 1) parRoches++;
            }
          }
        }
        ph = e.ph;
      }
    }
    console.log(`${mode.padEnd(8)} manches ${manches} · premières places partagées ${egales} (${(egales * 100 / manches).toFixed(1)} %) · départagées par les gros cristaux ${parGros}, puis par les roches ${parRoches}, encore égales ${egales - parGros - parRoches}`);
  }
} else if (quoi === 'campeur') {
  // Le mineur 0 court au premier poste de la voie la plus proche et n'en bouge plus (il prend tout ce qui
  // passe, roches comprises) ; les autres sont des robots moyens.
  const N = Number(process.argv[3]) || 60;
  for (const mode of ['duel', 'chacun4', 'chacun8']) {
    let gagnes = 0, points = 0, autres = 0, roches = 0;
    const n = sim.modes[mode].equipes.length;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 1, g * 31337);
      config.ctl = config.ctl.map((_, c) => (c ? 2 : 0));
      const s = new TR.Simulation(sim, g * 31337, config), e = s.etat;
      let seq = 0, but = null, manche = -1;
      while (!s.resultat && s.k() < 40000) {
        const ordres = [];
        if (e.ph === 1) {
          if (manche !== e.man) {
            manche = e.man;
            // Premier poste (le plus haut sur sa voie) parmi les plus proches.
            const P = O.postes(e);
            let mieux = 1e18;
            for (let p = 0; p < P.x.length; p++) {
              const d = (P.x[p] - e.px[0]) ** 2 + (P.y[p] - e.py[0]) ** 2 + P.s[p] * P.s[p];
              if (d < mieux) { mieux = d; but = [P.x[p] - P.nx[p] * 200, P.y[p] - P.ny[p] * 200]; }
            }
          }
          const dx = but[0] - e.px[0], dy = but[1] - e.py[0], d = Math.round(Math.hypot(dx, dy));
          const j = d < 150 ? [0, 0] : [Math.round(dx * 100 / d), Math.round(dy * 100 / d)];
          if (j[0] !== e.jx[0] || j[1] !== e.jy[0]) ordres.push([0, ++seq, 1, j[0], j[1]]);
        }
        s.avancer(ordres);
      }
      if (s.resultat.gagnant === e.eq[0]) gagnes++;
      points += e.sc[0]; roches += e.np[0];
      for (let c = 1; c < n; c++) autres += e.sc[c] / (n - 1);
    }
    console.log(`campeur ${mode.padEnd(8)} : victoires ${gagnes}/${N} · points ${(points / N / 3).toFixed(1)} par manche (robots moyens : ${(autres / N / 3).toFixed(1)}) · roches ${(roches / N / 3).toFixed(1)} par manche`);
  }
} else if (quoi === 'apercus') {
  // Image 1 : début de la carrière (niveau 2, à deux) ; image 2 : en ligne à 8, les roches pièges en route ;
  // image 3 (ordinateur) : 4 contre 4 en fin de manche, les wagonnets rapides. On cherche le tick où le plus de
  // cristaux sont en route près du joueur.
  const cas = [
    { nom: 'image 1', config: { niv: 3, camps: 2, ctl: [2, 1] }, de: 500, a: 700 },
    { nom: 'image 2', config: { mode: 'chacun8', camps: 8, ctl: [2, 2, 2, 2, 2, 2, 2, 2], carte: 'trieuse' }, de: 420, a: 700 },
    { nom: 'image 3', config: { mode: 'equipes', camps: 8, ctl: [2, 2, 2, 2, 2, 2, 2, 2], carte: 'entonnoirs' }, de: 750, a: 1000 },
  ];
  for (const c of cas) {
    let mieux = null;
    for (let g = 1; g <= 12; g++) {
      const s = new TR.Simulation(sim, g, c.config), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      for (let t = 0; t < c.a; t++) {
        s.avancer([]);
        if (t < c.de || t % 5) continue;
        // Seuls comptent les chargements qu'on peut prendre (hors tunnel, hors passerelle), à moins de 3,2 m du
        // joueur ; un gros cristal et une roche piège en vue ajoutent à la note.
        let note = 0, roches = 0, gros = 0;
        const g0 = O.geo(e);
        for (let i = 0; i < O.CMAX; i++) {
          if (e.cs[i] < 0 || !e.cm[i]) continue;
          g0.voies.forEach((V, v) => {
            if (!(e.cm[i] & (1 << v)) || !O.prenable(V, e.cs[i])) return;
            const p = O.pointVoie(V, e.cs[i]);
            const d = Math.hypot(p[0] - e.px[0], p[1] - e.py[0]);
            if (d < 3200) { if (e.co[i] === O.PIEGE) roches++; else { note += e.co[i]; if (e.co[i] === 3) gros++; } }
          });
        }
        if (roches) note += 2;
        if (gros) note += 2;
        if (!mieux || note > mieux.note) mieux = { note, graine: g, ticks: s.k(), k: e.k };
      }
    }
    console.log(`${c.nom} : graine ${mieux.graine}, ticks ${mieux.ticks} (e.k ${mieux.k}, note ${mieux.note})`);
  }
} else if (quoi === 'vitesse') {
  for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
    let total = 0, ticks = 0;
    for (let g = 1; g <= 6; g++) {
      const s = new TR.Simulation(sim, g * 17, { mode, camps: n, ctl: new Array(n).fill(2) });
      const t0 = process.hrtime.bigint();
      while (!s.resultat && s.k() < 40000) s.avancer([]);
      total += Number(process.hrtime.bigint() - t0) / 1000; ticks += s.k();
    }
    console.log(`${mode} (${n} mineurs) : ${(total / ticks).toFixed(1)} µs par tick`);
  }
}
