// Arène du Vide — temps de calcul de la simulation : 3 modes × 6 arènes, robots forts partout.
// node sources/arene-du-vide/outils/perf.mjs
import { chargerSim, moteur } from './charger.mjs';
const TR = await moteur(); const sim = await chargerSim();
for (const id of ['r3elim', 'cps8', 'e4drap']) for (const carte of sim.cartes) {
  const cfg = TR.configMode(sim, { mode: id, carte, niveau: 3 }, 1, 9);
  cfg.ctl = cfg.ctl.map(() => 3);
  const s = new TR.Simulation(sim, 9, cfg);
  s.avancer([]);
  const t0 = performance.now();
  let pire = 0;
  while (!s.resultat && s.k() < 6000) { const a = performance.now(); s.avancer([]); const d = performance.now() - a; if (d > pire && s.k() > 5) pire = d; }
  console.log(`${id} ${carte}: ${s.k()} ticks, ${((performance.now() - t0) / s.k()).toFixed(3)} ms/tick, pire ${pire.toFixed(1)} ms, ${s.resultat ? s.resultat.raison + ' ' + s.resultat.totaux : 'pas fini'}`);
}
