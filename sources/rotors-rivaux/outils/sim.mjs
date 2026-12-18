// Rotors Rivaux : essais rapides de la simulation (sans assembler le jeu).
//   node sources/rotors-rivaux/outils/sim.mjs duels [parties]     forces des robots (1 contre 1), équité
//   node sources/rotors-rivaux/outils/sim.mjs missions [essais]   chaque mission jouée par un robot à la place du joueur
//   node sources/rotors-rivaux/outils/sim.mjs melee                partie à 8 robots, temps de calcul
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '../../..');

export async function chargerSim() {
  const moteur = await readFile(path.join(RACINE, 'public/temps-reel/moteur.js'), 'utf8');
  const fen = {};
  new Function('window', 'globalThis', moteur)(fen, fen);
  const dossier = path.join(ICI, '../sim');
  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.js')).sort();
  let texte = '';
  for (const f of fichiers) texte += (await readFile(path.join(dossier, f), 'utf8')) + '\n';
  new Function('window', `"use strict";\n${texte}`)(fen);
  return { TR: fen.JEL_TR, sim: fen.JEL_SIM };
}

function jouer(TR, sim, graine, config, max = 20000) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < max) s.avancer([]);
  return s;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [quoi = 'duels', nb] = process.argv.slice(2);
  const { TR, sim } = await chargerSim();
  if (quoi === 'duels') {
    const P = Number(nb) || 8;
    const duel = (n1, n2) => {
      let g = 0, eg = 0, k = 0, ab = 0, roc = 0;
      for (let p = 1; p <= P; p++) for (const sens of [0, 1]) {
        const s = jouer(TR, sim, (p * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [n2, n1] : [n1, n2] });
        if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
        if (s.resultat.gagnant === -1) eg++;
        k += s.k(); ab += s.etat.h[0].K + s.etat.h[1].K; roc += s.etat.h[0].roc + s.etat.h[1].roc;
      }
      return `${Math.round(100 * g / (2 * P))} % (égalités ${eg}, ${Math.round(k / (2 * P) / 20)} s, ${(ab / (2 * P)).toFixed(1)} abattus, ${(roc / (2 * P)).toFixed(1)} chocs par partie)`;
    };
    const t0 = performance.now();
    console.log('difficile contre facile', duel(3, 1));
    console.log('moyen contre facile', duel(2, 1));
    console.log('difficile contre moyen', duel(3, 2));
    let c0 = 0, eg = 0;
    for (let g = 1; g <= P * 2; g++) { const s = jouer(TR, sim, g * 7 + 1, { ligne: 1, ctl: [2, 2] }); if (s.resultat.gagnant === 0) c0++; if (s.resultat.gagnant === -1) eg++; }
    console.log(`équité : camp 0 gagne ${c0} sur ${P * 2} (égalités ${eg})`);
    console.log(`${Math.round(performance.now() - t0)} ms`);
  } else if (quoi === 'missions') {
    const E = Number(nb) || 4;
    const M = sim.donnees.MISSIONS;
    for (let m = 1; m <= M.length; m++) {
      const res = [];
      for (const niv of [2, 3]) {
        let ok = 0, et = 0, t = 0;
        for (let g = 1; g <= E; g++) {
          const cfg = sim.outils.configMission(m);
          cfg.ctl[0] = niv;
          const s = jouer(TR, sim, g * 1000 + m, cfg);
          if (s.resultat && s.resultat.reussi) { ok++; et += s.resultat.etoiles; t += s.etat.tf; }
        }
        res.push(`robot ${niv} : ${ok}/${E}${ok ? ` (${(et / ok).toFixed(1)} ★, ${Math.round(t / ok / 20)} s)` : ''}`);
      }
      const mi = M[m - 1];
      console.log(`${String(m).padStart(2)} ar ${mi.ar} ob ${mi.ob} n ${mi.n} rob [${mi.rob}] — ${res.join(' ; ')}`);
    }
  } else if (quoi === 'melee') {
    const cfg = TR.configMode(sim, { mode: 'melee', niveau: 2 }, 1, 42);
    cfg.ctl = cfg.ctl.map((_, i) => 1 + (i % 3));
    const t0 = performance.now();
    const s = jouer(TR, sim, 42, cfg);
    const ms = performance.now() - t0;
    console.log(`${s.k()} ticks, ${(ms / s.k()).toFixed(3)} ms par tick, instantané ${Math.round(JSON.stringify(s.instantane()).length / 1000)} Ko`);
    console.log('résultat', JSON.stringify(s.resultat));
    console.log(s.etat.h.map((h, c) => `camp ${c} (niv ${cfg.ctl[c]}) : ${h.P} pts, ${h.K} abattus, ${h.Mo} chutes, ${h.Dg} dégâts, ${h.roc} chocs`).join('\n'));
  }
}
