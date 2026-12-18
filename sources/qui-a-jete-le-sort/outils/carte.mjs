// Dessine les cartes en texte et vérifie salles, portes, postes, miroirs.  node sources/qui-a-jete-le-sort/outils/carte.mjs
import { SIM } from './sim.mjs';
const { PLANS } = SIM.donnees, O = SIM.outils;
let fautes = 0;
for (let i = 0; i < PLANS.length; i++) {
  const C = O.carte(i);
  const g = [];
  for (let y = 0; y < C.H; y++) { let l = ''; for (let x = 0; x < C.W; x++) { const c = y * C.W + x; l += !C.sol[c] ? '#' : C.pc[c] ? '+' : C.sa[c] === 0 ? '.' : String.fromCharCode(96 + C.sa[c]); } g.push(l.split('')); }
  C.postes.forEach((p, k) => { g[p.y][p.x] = p.g >= 20 ? '!' : '*'; if (!C.sol[p.cell]) { console.log(`✗ ${C.id} : poste ${k} dans un mur`); fautes++; } if (C.pc[p.cell]) { console.log(`✗ ${C.id} : poste ${k} sur une porte`); fautes++; } if (p.s < 1 && p.g !== 1) { console.log(`✗ ${C.id} : poste ${k} hors d'une salle`); fautes++; } });
  C.miroirs.forEach((p, k) => { g[p.y][p.x] = 'M'; if (!C.sol[p.cell] || p.s < 1) { console.log(`✗ ${C.id} : miroir ${k} mal placé`); fautes++; } p.liens.forEach((l) => { if (!C.miroirs[l] || !C.miroirs[l].liens.includes(k)) { console.log(`✗ ${C.id} : miroir ${k} → ${l} sans retour`); fautes++; } }); });
  console.log(`\n${C.id} ${C.W}×${C.H}, ${C.salles.length - 1} salles, ${C.postes.length} postes, ${C.taches.length} tâches`);
  console.log(g.map((l) => l.join('')).join('\n'));
  const f = O.champ(C, C.table.cell);
  for (let c = 0; c < C.n; c++) if (C.sol[c] && f[c] < 0) { console.log(`✗ ${C.id} : case ${c % C.W},${(c / C.W) | 0} inatteignable`); fautes++; break; }
  C.salles.forEach((s, k) => { if (k && (s.cell < 0 || !s.portes.length)) { console.log(`✗ ${C.id} : salle ${s.id} sans centre ou sans porte`); fautes++; } });
  for (const nom of ['cloche', 'plan', 'tableaux', 'registre', 'candelabre', 'perchoir', 'levA', 'levB']) if (C[nom] < 0) { console.log(`✗ ${C.id} : pas de ${nom}`); fautes++; }
  C.taches.forEach((t, k) => t.e.forEach((p) => { if (!C.postes[p] || C.postes[p].g >= 20) { console.log(`✗ ${C.id} : tâche ${k} → poste ${p} qui n'est pas un mini-jeu`); fautes++; } }));
  const types = new Set(C.taches.flatMap((t) => t.e.map((p) => C.postes[p].g)));
  console.log(`types de mini-jeux : ${[...types].sort((a, b) => a - b).join(' ')} (${types.size})`);
  const utilises = new Set(C.taches.flatMap((t) => t.e));
  C.postes.forEach((p, k) => { if (p.g < 20 && !utilises.has(k)) console.log(`  (poste ${k} de genre ${p.g} sans tâche)`); });
}
console.log(fautes ? `\n${fautes} faute(s)` : '\nCartes : tout est bon');
process.exit(fautes ? 1 : 0);
