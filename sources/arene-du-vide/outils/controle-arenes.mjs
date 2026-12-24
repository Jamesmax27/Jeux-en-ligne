// =============================================================================================
// Arène du Vide — contrôles des arènes, partagés par outils/arenes.mjs et scripts/tester-arene-du-vide.mjs.
//
// controlerArene(O, id) → { id, fautes: [...], resume: '…', drapeaux: [...] } :
//   - chaque objectif (objets, drapeaux, zones, apparitions) a un point de navigation à moins de 4 m ;
//   - rien n'est posé sur un tremplin ou l'entrée d'un portail ; ni dans un mur, ni dans le vide ;
//   - sorties et entrées des portails sur un sol libre ;
//   - chemin aller et retour entre chaque apparition et chaque objectif ;
//   - chaque drapeau peut être ramené à pied à l'autre base (le porteur ne passe pas les portails) ;
//   - symétrie centrale (x, z) → (−x, −z) : solides, objets, tremplins, portails, apparitions, drapeaux,
//     zones, et carte de navigation des robots (points, liens et coûts) — sinon un camp serait avantagé.
// O = sim.outils (simulation publiée ou sources).
// =============================================================================================

const SORTES = ['marche', 'chute', 'saut', 'double', 'tremplin', 'portail', 'ascenseur'];

export function controlerArene(O, id) {
  const t0 = performance.now();
  const A = O.arene(id);
  const t1 = performance.now();
  const nav = O.navDe(A);
  const t2 = performance.now();
  const fautes = [], drapeaux = [];
  const sortes = SORTES.map(() => 0);
  let liens = 0;
  for (const p of nav.P) { liens += p.v.length; for (const m of p.m) sortes[m]++; }
  const point = (q) => O.plusProche(A, nav, q.x, q.y, q.z, Math.max(4, q.r || 0));
  const objectifs = [];
  for (const [nom, l] of [['objet', A.obj], ['drapeau', A.drap || []], ['zone', A.zones || []], ['apparition', A.app]]) l.forEach((q, i) => objectifs.push({ nom: `${nom} ${i}${q.t ? ' (' + q.t + ')' : ''}`, n: point(q) }));
  for (const o of objectifs) if (o.n < 0) fautes.push(`${o.nom} : aucun point de navigation à moins de 4 m`);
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
    else drapeaux.push(`drapeau ${i} → base ${j} sans portail : ${ch.length} points`);
  }
  // symétrie centrale de tout ce qui compte pour le jeu
  const miroir = (l, nom, egal) => {
    for (const a of l) if (!l.some((b) => Math.abs(b.x + a.x) < 0.01 && Math.abs(b.z + a.z) < 0.01 && Math.abs(b.y - a.y) < 0.01 && (!egal || egal(a, b)))) fautes.push(`${nom} (${a.x}, ${a.y}, ${a.z}) sans son symétrique`);
  };
  miroir(A.obj, 'objet', (a, b) => a.t === b.t);
  miroir(A.pads, 'tremplin');
  miroir(A.teles, 'portail', (a, b) => Math.abs(a.dx + b.dx) < 0.01 && Math.abs(a.dz + b.dz) < 0.01 && Math.abs(a.dy - b.dy) < 0.01);
  miroir(A.app, 'apparition');
  miroir(dr, 'drapeau');
  miroir(A.zones || [], 'zone');
  const sc = (s) => `${s.x0},${s.y0},${s.z0},${s.x1},${s.y1},${s.z1}`;
  const S = new Set(A.S.map(sc));
  let solSans = 0;
  for (const s of A.S) if (!S.has(`${-s.x1},${s.y0},${-s.z1},${-s.x0},${s.y1},${-s.z0}`)) solSans++;
  if (solSans) fautes.push(`${solSans} solides sans leur symétrique`);
  const cle = (x, y, z) => `${Math.round(x * 10)},${Math.round(y * 10)},${Math.round(z * 10)}`;
  const idx = new Map();
  nav.P.forEach((p, i) => idx.set(cle(p.x, p.y, p.z), i));
  let sansMiroir = 0, liensDiff = 0, coutDiff = 0;
  nav.P.forEach((p) => {
    const j = idx.get(cle(-p.x, p.y, -p.z));
    if (j === undefined) { sansMiroir++; return; }
    const q = nav.P[j];
    const lp = new Map(p.v.map((v, k) => { const w = nav.P[v]; return [cle(-w.x, w.y, -w.z), p.c[k]]; }));
    const lq = new Map(q.v.map((v, k) => { const w = nav.P[v]; return [cle(w.x, w.y, w.z), q.c[k]]; }));
    for (const [k, c] of lp) { if (!lq.has(k)) liensDiff++; else if (Math.abs(lq.get(k) - c) > 0.05) coutDiff++; }
  });
  if (sansMiroir || liensDiff || coutDiff) fautes.push(`carte de navigation asymétrique : ${sansMiroir} points, ${liensDiff} liens et ${coutDiff} coûts sans leur symétrique`);
  const resume = `${A.S.length} solides, ${nav.P.length} points, ${liens} liens (${SORTES.map((s, i) => `${s} ${sortes[i]}`).join(', ')}) ; ${A.pads.length} tremplins, ${A.teles.length} téléporteurs, ${A.obj.length} objets, ${A.app.length} apparitions ; arène ${(t1 - t0).toFixed(0)} ms, navigation ${(t2 - t1).toFixed(0)} ms ; chemins ${nb ? (somme / nb).toFixed(0) : '-'} points en moyenne, ${pire} au plus`;
  return { id, A, nav, objectifs, fautes: [...new Set(fautes)], resume, drapeaux };
}
