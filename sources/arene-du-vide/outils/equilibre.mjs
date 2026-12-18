#!/usr/bin/env node
// =============================================================================================
// Arène du Vide — équilibre des règles : des matchs entre robots, chaque règle sur chaque arène,
// jusqu'au bout (limite, temps, prolongation, départage). Pour régler la durée des matchs.
//
//   node sources/arene-du-vide/outils/equilibre.mjs [niveau 1–3] [graines par case] [modes séparés par des virgules]
//
// Affiche, par mode et par arène : durée moyenne (min), raisons de fin, score moyen du gagnant et du perdant ;
// au drapeau : drapeaux pris, captures, et drapeaux lâchés en passant un portail (les robots les évitent : 0 attendu).
// =============================================================================================
import { chargerSim, moteur } from './charger.mjs';

const args = process.argv.slice(2);
const NIV = Number(args[0] || 2), GRAINES = Number(args[1] || 3);
const MODES = (args[2] || 'cps8,cps4,e4elim,e4drap,e4zone,e2drap,e2zone').split(',');
const TR = await moteur(); const sim = await chargerSim();
const O = sim.outils, TICK = O.TICK;

let total = 0;
for (const id of MODES) {
  const lignes = [];
  for (const carte of sim.cartes) {
    const res = [];
    for (let g = 0; g < GRAINES; g++) {
      const graine = 1000 + g * 7919;
      const cfg = TR.configMode(sim, { mode: id, carte, niveau: NIV }, 1, graine);
      cfg.ctl = cfg.ctl.map(() => NIV);
      const s = new TR.Simulation(sim, graine, cfg);
      let pris = 0, auPortail = 0;
      while (!s.resultat && s.k() < 20000) {
        const e = s.etat, avant = e.dr.map((d) => d.e === 1 ? [d.c, e.p[d.c].tp] : null);
        s.avancer([]);
        e.dr.forEach((d, i) => {
          const a = avant[i];
          if (!a && d.e === 1) pris++;
          if (a && d.e === 2 && s.etat.p[a[0]].tp !== a[1] && s.etat.p[a[0]].v > 0) auPortail++;
        });
      }
      total += s.k();
      const r = s.resultat || { raison: 'pas fini', totaux: s.etat.sc };
      const sc = (r.totaux || s.etat.sc).slice().sort((a, b) => b - a);
      res.push({ pris, auPortail, min: s.k() * TICK / 60, raison: r.raison, haut: sc[0], bas: sc[sc.length - 1], cap: s.etat.p.reduce((n, p) => n + p.cap, 0), k: s.etat.p.reduce((n, p) => n + p.k, 0) });
    }
    const moy = (f) => (res.reduce((n, r) => n + f(r), 0) / res.length);
    const raisons = {};
    for (const r of res) raisons[r.raison] = (raisons[r.raison] || 0) + 1;
    lignes.push(`  ${carte.padEnd(8)} ${moy((r) => r.min).toFixed(1).padStart(4)} min · ${Object.entries(raisons).map(([k, v]) => v + ' ' + k).join(', ').padEnd(28)} · score ${moy((r) => r.haut).toFixed(0)} contre ${moy((r) => r.bas).toFixed(0)} · ${moy((r) => r.k).toFixed(0)} élim.${/drap/.test(id) ? ` · ${moy((r) => r.pris).toFixed(1)} pris, ${moy((r) => r.cap).toFixed(1)} captures, ${res.reduce((n, r) => n + r.auPortail, 0)} lâchés au portail` : ''}`);
  }
  console.log(`${id} (robots de niveau ${NIV}, ${GRAINES} matchs par arène)`);
  for (const l of lignes) console.log(l);
}
console.log(`\n${total} ticks joués.`);
