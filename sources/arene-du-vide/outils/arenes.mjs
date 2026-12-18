#!/usr/bin/env node
// =============================================================================================
// Arène du Vide — contrôle des arènes (outils/controle-arenes.mjs, aussi lancé par le test dédié) : carte de
// navigation (points, liens par sorte), chemins aller et retour entre chaque point d'apparition et chaque
// objectif (objets, drapeaux, zones), drapeaux ramenés sans portail, symétrie, temps de calcul.
//
//   node sources/arene-du-vide/outils/arenes.mjs [arène] [--detail]
//
// --detail : composantes de la carte de navigation et îlots hors de la grande composante.
// Code de sortie 1 si un contrôle échoue.
// =============================================================================================
import { chargerSim } from './charger.mjs';
import { controlerArene } from './controle-arenes.mjs';

const sim = await chargerSim();
const O = sim.outils;
const seule = process.argv.slice(2).find((a) => !a.startsWith('--'));
let echec = false;
for (const id of O.NOMS_ARENES) {
  if (seule && id !== seule) continue;
  const { nav, objectifs, fautes, resume, drapeaux } = controlerArene(O, id);
  for (const l of drapeaux) console.log('  ' + l);
  // composantes fortement connexes (Tarjan, itératif) : la plus grande est l'arène « jouable »
  if (process.argv.includes('--detail')) {
    const N = nav.P.length, idx = new Int32Array(N).fill(-1), bas = new Int32Array(N), surPile = new Uint8Array(N), comp = new Int32Array(N).fill(-1);
    let compteur = 0, nc = 0; const pile = [];
    for (let s0 = 0; s0 < N; s0++) {
      if (idx[s0] >= 0) continue;
      const appels = [[s0, 0]]; idx[s0] = bas[s0] = compteur++; pile.push(s0); surPile[s0] = 1;
      while (appels.length) {
        const top = appels[appels.length - 1], v = top[0], vs = nav.P[v].v;
        if (top[1] < vs.length) {
          const w = vs[top[1]++];
          if (idx[w] < 0) { idx[w] = bas[w] = compteur++; pile.push(w); surPile[w] = 1; appels.push([w, 0]); }
          else if (surPile[w]) bas[v] = Math.min(bas[v], idx[w]);
        } else {
          appels.pop();
          if (appels.length) { const u = appels[appels.length - 1][0]; bas[u] = Math.min(bas[u], bas[v]); }
          if (bas[v] === idx[v]) { let w; do { w = pile.pop(); surPile[w] = 0; comp[w] = nc; } while (w !== v); nc++; }
        }
      }
    }
    const tailles = new Array(nc).fill(0); for (let i = 0; i < N; i++) tailles[comp[i]]++;
    const grande = tailles.indexOf(Math.max(...tailles));
    console.log(`   composantes : ${nc} ; la plus grande : ${tailles[grande]} points sur ${N}`);
    // îlots de plus de 2 points hors de la grande composante, avec leur boîte
    const ilots = {};
    for (let i = 0; i < N; i++) if (comp[i] !== grande) (ilots[comp[i]] = ilots[comp[i]] || []).push(i);
    const liste = Object.values(ilots).filter((l) => l.length >= 3).sort((a, b) => b.length - a.length).slice(0, 12);
    for (const l of liste) {
      const xs = l.map((i) => nav.P[i].x), ys = l.map((i) => nav.P[i].y), zs = l.map((i) => nav.P[i].z);
      // part de l'îlot : peut-on y entrer depuis la grande composante ? en sortir ?
      const dedans = new Set(l);
      let entre = false, sort = false;
      for (let i = 0; i < N; i++) for (const w of nav.P[i].v) { if (!dedans.has(i) && dedans.has(w) && comp[i] === grande) entre = true; if (dedans.has(i) && comp[w] === grande) sort = true; }
      console.log(`   îlot de ${l.length} points : x ${Math.min(...xs).toFixed(0)}…${Math.max(...xs).toFixed(0)}, y ${Math.min(...ys).toFixed(1)}…${Math.max(...ys).toFixed(1)}, z ${Math.min(...zs).toFixed(0)}…${Math.max(...zs).toFixed(0)} ; ${entre ? 'on y entre' : 'on n\'y entre pas'}, ${sort ? 'on en sort' : 'on n\'en sort pas'}`);
    }
    for (const o of objectifs) if (o.n >= 0 && comp[o.n] !== grande) { const q = nav.P[o.n]; console.log(`   hors de la grande composante : ${o.nom} (${q.x.toFixed(1)}, ${q.y.toFixed(1)}, ${q.z.toFixed(1)})`); }
  }
  console.log(`${id} : ${resume}`);
  if (fautes.length) { echec = true; for (const f of fautes.slice(0, 20)) console.log('   ✗ ' + f); if (fautes.length > 20) console.log(`   … ${fautes.length - 20} de plus`); }
}
console.log(echec ? '\nArènes : à revoir.' : '\nArènes : tout est joignable.');
process.exit(echec ? 1 : 0);
