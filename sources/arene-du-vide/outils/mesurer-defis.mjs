#!/usr/bin/env node
// Mesure la difficulté des 20 défis : un robot de niveau 1, 2 puis 3 prend la place du
// joueur, sur plusieurs graines ; affiche le taux de victoire et les étoiles moyennes.
//   node sources/arene-du-vide/outils/mesurer-defis.mjs [graines=12] [défis=1-20]
// Sert à régler la courbe (sim/60-defis.js) : outil de travail, hors des contrôles.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const JEU = 'arene-du-vide';
const GRAINES = Number(process.argv[2]) || 12;
const [de, a] = (process.argv[3] || '1-20').split('-').map(Number);

globalThis.window = globalThis;
await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
const TR = globalThis.JEL_TR;
const page = await readFile(path.join(RACINE, 'games', JEU, 'index.html'), 'utf8');
const bloc = /<script id="jel-sim">([\s\S]*?)<\/script>/.exec(page);
// eslint-disable-next-line no-new-func
const SIM = new Function('window', `"use strict";\n${bloc[1]}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = SIM.outils;

console.log(`défi  niveau 1        niveau 2        niveau 3     (victoires / ${GRAINES}, étoiles moyennes, minutes)`);
for (let n = de; n <= (a || de); n++) {
  const D = O.DEFIS[n - 1], cols = [];
  for (const niv of [1, 2, 3]) {
    let v = 0, et = 0, min = 0;
    for (let k = 0; k < GRAINES; k++) {
      const cfg = O.configDefi(n);
      cfg.ctl[0] = niv;
      const s = new TR.Simulation(SIM, 9000 + k * 131 + n * 7, cfg);
      while (!s.resultat && s.k() < D.duree + 3000) { s.avancer([]); O.sorties(); }
      if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) { v++; et += O.etoilesDefi(s.etat); }
      min += s.k() * O.TICK / 60;
    }
    cols.push(`${String(v).padStart(2)}  ${(v ? et / v : 0).toFixed(1)}★ ${(min / GRAINES).toFixed(1)}m`);
  }
  console.log(`${String(n).padStart(3)}   ${cols.join('   ')}`);
}
