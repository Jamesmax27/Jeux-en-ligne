// Arène du Vide — temps de calcul : construction de la carte de navigation de chaque arène (une fois par
// appareil et par arène), puis ticks de 3 modes × 6 arènes, robots forts partout (carte déjà construite).
// node sources/arene-du-vide/outils/perf.mjs
import { chargerSim, moteur } from './charger.mjs';
const TR = await moteur(); const sim = await chargerSim(); const O = sim.outils;
for (const carte of sim.cartes) {
  const a = performance.now(); O.navDe(O.arene(carte)); console.log(`carte de navigation ${carte} : ${(performance.now() - a).toFixed(0)} ms`);
}
for (const id of ['r3elim', 'cps8', 'e4drap']) for (const carte of sim.cartes) {
  const cfg = TR.configMode(sim, { mode: id, carte, niveau: 3 }, 1, 9);
  cfg.ctl = cfg.ctl.map(() => 3);
  const s = new TR.Simulation(sim, 9, cfg);
  s.avancer([]);
  const t0 = performance.now();
  let pire = 0, kp = 0; const durees = [];
  while (!s.resultat && s.k() < 6000) { const a = performance.now(); s.avancer([]); const d = performance.now() - a; durees.push(d); if (d > pire && s.k() > 5) { pire = d; kp = s.k(); } }
  durees.sort((x, y) => x - y);
  const q = (p) => durees[Math.min(durees.length - 1, Math.floor(durees.length * p))].toFixed(2);
  console.log(`${id} ${carte}: ${s.k()} ticks, ${((performance.now() - t0) / s.k()).toFixed(3)} ms/tick (médiane ${q(0.5)}, 99 % ${q(0.99)}, 99,9 % ${q(0.999)}), pire ${pire.toFixed(1)} ms au tick ${kp}, ${s.resultat ? s.resultat.raison + ' ' + s.resultat.totaux : 'pas fini'}`);
}
