#!/usr/bin/env node
// =============================================================================================
// Arène du Vide — contrôle des arènes : carte de navigation (points, liens par sorte), chemins aller et
// retour entre chaque point d'apparition et chaque objectif (objets, drapeaux, zones), temps de calcul.
//
//   node sources/arene-du-vide/outils/arenes.mjs [arène]
//
// Code de sortie 1 si un objectif ne peut pas être atteint depuis une apparition, ou pas quitté.
// =============================================================================================
import { chargerSim } from './charger.mjs';

const sim = await chargerSim();
const O = sim.outils;
const SORTES = ['marche', 'chute', 'saut', 'double', 'tremplin', 'portail'];
const seule = process.argv.slice(2).find((a) => !a.startsWith('--'));
let echec = false;
for (const id of O.NOMS_ARENES) {
  if (seule && id !== seule) continue;
  const t0 = performance.now();
  const A = O.arene(id);
  const t1 = performance.now();
  const nav = O.navDe(A);
  const t2 = performance.now();
  const sortes = SORTES.map(() => 0);
  let liens = 0;
  for (const p of nav.P) { liens += p.v.length; for (const m of p.m) sortes[m]++; }
  const point = (q) => O.plusProche(A, nav, q.x, q.y, q.z, Math.max(4, q.r || 0));
  const objectifs = [];
  for (const [nom, l] of [['objet', A.obj], ['drapeau', A.drap || []], ['zone', A.zones || []], ['apparition', A.app]]) l.forEach((q, i) => objectifs.push({ nom: `${nom} ${i}${q.t ? ' (' + q.t + ')' : ''}`, n: point(q) }));
  const fautes = [];
  for (const o of objectifs) if (o.n < 0) fautes.push(`${o.nom} : aucun point de navigation à moins de 4 m`);
  // rien posé sur un tremplin ou l'entrée d'un portail ; apparitions et objets dans le vide ou dans un mur
  for (const [nom, l] of [['objet', A.obj], ['drapeau', A.drap || []], ['apparition', A.app]]) l.forEach((q, i) => {
    for (const d of [...A.pads, ...A.teles]) if (Math.hypot(q.x - d.x, q.z - d.z) < 1.8 && Math.abs(q.y - d.y) < 1.5) fautes.push(`${nom} ${i} posé sur un tremplin ou un portail`);
    if (!O.libre(A, q.x, q.y + 0.05, q.z)) fautes.push(`${nom} ${i} dans un mur`);
    if (O.solSous(A, q.x, q.y + 0.3, q.z, 0.6, 0.15) <= -1e8) fautes.push(`${nom} ${i} dans le vide`);
  });
  A.teles.forEach((t, i) => {
    if (!O.libre(A, t.dx, t.dy + 0.05, t.dz)) fautes.push(`sortie du portail ${i} dans un mur`);
    if (O.solSous(A, t.dx, t.dy + 0.3, t.dz, 0.6, 0.15) <= -1e8) fautes.push(`sortie du portail ${i} dans le vide`);
    if (O.solSous(A, t.x, t.y + 0.3, t.z, 0.6, 0.15) <= -1e8) fautes.push(`entrée du portail ${i} dans le vide`);
  });
  let pire = 0, somme = 0, nb = 0;
  for (let a = 0; a < A.app.length; a++) {
    const da = point(A.app[a]);
    if (da < 0) continue;
    for (const o of objectifs) {
      if (o.n < 0 || o.n === da) continue;
      const aller = O.chemin(nav, da, o.n), retour = O.chemin(nav, o.n, da);
      if (!aller || !aller.length) fautes.push(`apparition ${a} → ${o.nom} : pas de chemin`);
      if (!retour || !retour.length) fautes.push(`${o.nom} → apparition ${a} : pas de chemin`);
      if (aller && aller.length) { pire = Math.max(pire, aller.length); somme += aller.length; nb++; }
    }
  }
  // le porteur du drapeau ne passe pas les portails : chaque drapeau doit pouvoir être ramené à pied
  const dr = A.drap || [];
  for (let i = 0; i < dr.length; i++) for (let j = 0; j < dr.length; j++) {
    if (i === j) continue;
    const di = point(dr[i]), dj = point(dr[j]);
    if (di < 0 || dj < 0) continue;
    const ch = O.chemin(nav, di, dj, true);
    if (!ch || !ch.length) fautes.push(`drapeau ${i} → base ${j} : pas de chemin sans portail`);
    else console.log(`  drapeau ${i} → base ${j} sans portail : ${ch.length} points`);
  }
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
  const uniques = [...new Set(fautes)];
  console.log(`${id} : ${A.S.length} solides, ${nav.P.length} points, ${liens} liens (${SORTES.map((s, i) => `${s} ${sortes[i]}`).join(', ')}) ; ${A.pads.length} tremplins, ${A.teles.length} téléporteurs, ${A.obj.length} objets, ${A.app.length} apparitions ; arène ${(t1 - t0).toFixed(0)} ms, navigation ${(t2 - t1).toFixed(0)} ms ; chemins ${nb ? (somme / nb).toFixed(0) : '-'} points en moyenne, ${pire} au plus`);
  if (uniques.length) { echec = true; for (const f of uniques.slice(0, 20)) console.log('   ✗ ' + f); if (uniques.length > 20) console.log(`   … ${uniques.length - 20} de plus`); }
}
console.log(echec ? '\nArènes : à revoir.' : '\nArènes : tout est joignable.');
process.exit(echec ? 1 : 0);
