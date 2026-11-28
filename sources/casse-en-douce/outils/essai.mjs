#!/usr/bin/env node
// essai.mjs — mise au point : joue des missions avec le voleur d'essai et raconte ce qui se passe.
//   node sources/casse-en-douce/outils/essai.mjs [lieu] [--niveau n] [--joueurs n] [--graine g] [--parties n] [--journal]
import { chargerSim } from './charger.mjs';

const args = process.argv.slice(2);
const opt = (nom, def) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? Number(args[i + 1]) : def; };
const lieu = args.find((a) => !a.startsWith('--') && Number.isNaN(Number(a))) || 'maison';
const niveau = opt('niveau', 1), joueurs = opt('joueurs', 1), parties = opt('parties', 5), graine0 = opt('graine', 1);
const JOURNAL = args.includes('--journal');
const { sim, TR, texte } = await chargerSim();
const D = sim.donnees;
const NOMS_EV = Object.fromEntries(Object.entries(D.EV).map(([k, v]) => [v, k]));

console.log(`simulation : ${(texte.length / 1024).toFixed(0)} Ko ; problèmes du contrat : ${JSON.stringify(TR.problemesSim(sim))}`);
let msTotal = 0, ticksTotal = 0;
for (let p = 0; p < parties; p++) {
  const graine = graine0 + p * 7919;
  const cfg = TR.configMode(sim, { mode: 'coop', carte: lieu, niveau }, joueurs, graine);
  const s = new TR.Simulation(sim, graine, cfg);
  const cad = new TR.Cadenceur({ camps: 4, systeme: sim.camps, delai: 1, depart: 0, envoyer: () => {} });
  const hasard = TR.aleaDe({ a: graine ^ 0x5bd1e995 });
  let seq = 0, vus = 0;
  const journal = [];
  const t0 = performance.now();
  while (!s.resultat && s.k() < 12000) {
    if (s.k() % 7 === 0) for (let c = 0; c < 4; c++) if (s.etat.ctl[c] === 0) for (const o of sim.essais.ordres(s.etat, c, hasard, false)) cad.recevoir(c, ++seq, o);
    const paquet = cad.pas();
    journal.push([paquet.k, paquet.o]);
    s.avancer(paquet.o);
    if (JOURNAL) for (const ev of s.etat.ev) if (ev[0] === s.etat.t && ev[1] !== D.EV.BRUIT) console.log(`   t=${ev[0]} ${NOMS_EV[ev[1]]} ${ev.slice(2).join(' ')}`);
    vus = Math.max(vus, ...s.etat.vo.map((v) => v.vu));
  }
  const ms = performance.now() - t0;
  msTotal += ms; ticksTotal += s.k();
  const r = s.resultat || { raison: 'pas finie' };
  const taille = JSON.stringify(s.instantane()).length;
  const b = TR.rejouer(sim, graine, cfg, journal);
  console.log(`${lieu} n${niveau} j${joueurs} g${graine} : ${r.raison}${r.reussi ? ' ✓' : ' ✗'} butin ${r.butin} (seuil ${r.seuil}) part ${r.part} étoiles ${r.etoiles} objets ${r.objets}/${s.etat.ot.length} alarme ${r.alarme} méfiance ${s.etat.mf} — ${s.k()} ticks (${(s.k() / 20 / 60).toFixed(1)} min), ${(ms / s.k()).toFixed(3)} ms/tick, état ${(taille / 1024).toFixed(1)} Ko, rejeu ${b.hachage() === s.hachage() ? 'identique' : 'DIFFÉRENT'}`);
}
console.log(`moyenne : ${(msTotal / ticksTotal).toFixed(3)} ms par tick`);
