// Parties entre robots : qui gagne, pourquoi, en combien de temps.
//   node sources/qui-a-jete-le-sort/outils/equilibre.mjs [parties] [--carte n] [--persos n] [--mode n] [--niveau n] [--cas carte:persos,…] [--recharge s] [--farfadets n] [--graine n]
//   node sources/qui-a-jete-le-sort/outils/equilibre.mjs [parties] --missions [--graine n] [--seule m]   (un robot à la place du joueur)
import { SIM, TR } from './sim.mjs';
const arg = (nom, d) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? Number(process.argv[i + 1]) : d; };
const N = Number(process.argv[2]) > 0 ? Number(process.argv[2]) : 60;
const { REG, R } = SIM.donnees;
const RAISONS = { r1: 'farfadets renvoyés', r2: 'farfadets en nombre', r3: 'tâches finies', r4: 'chaudron', r5: 'sablier', r6: 'tous attrapés', r7: 'temps' };
export function serie(n, regler, graine0 = 1) {
  const res = { n: 0, far: 0, raisons: {}, ticks: 0, reunions: 0, sorts: 0, renvois: 0, bons: 0, ms: 0, nonFinies: 0, av: 0, roles: [0, 0, 0, 0, 0, 0, 0, 0] };
  for (let g = 0; g < n; g++) {
    const r = REG.map((x) => x[3]);
    regler(r);
    const cfg = { ctl: [2, 2, 2, 2, 2, 2, 2, 2], r };
    const s = new TR.Simulation(SIM, ((graine0 + g) * 2654435761) >>> 0, cfg);
    const t0 = performance.now();
    while (!s.resultat && s.k() < 9000) s.avancer([]);
    res.ms += performance.now() - t0;
    if (!s.resultat) { res.nonFinies++; continue; }
    const E = s.etat;
    res.n++; res.av += E.tt ? 100 * E.tf / E.tt : 0; res.far += s.resultat.camp; res.raisons[s.resultat.raison] = (res.raisons[s.resultat.raison] || 0) + 1; res.ticks += s.k();
    for (const h of E.hi) { if (h[1] === 1) res.sorts++; if (h[1] === 2) res.reunions++; if (h[1] === 3) { res.renvois++; if (E.j[h[2]].r === 1) res.bons++; } }
    E.j.forEach((J, c) => { if (J.r === 1 && J.v !== 3) res.roles[c]++; });
  }
  return res;
}
export function texte(nom, r) {
  const m = (x) => (r.n ? (x / r.n).toFixed(1) : '-');
  return `${nom} : farfadets ${r.n ? Math.round(100 * r.far / r.n) : '-'} % sur ${r.n} parties (${Object.entries(r.raisons).map(([k, v]) => `${RAISONS[k]} ${v}`).join(', ')}) ; ${r.n ? Math.round(r.ticks / r.n / 10) : '-'} s, ${m(r.sorts)} sorts, ${m(r.reunions)} réunions, ${m(r.renvois)} renvois dont ${r.renvois ? Math.round(100 * r.bons / r.renvois) : 0} % de farfadets, tâches ${r.n ? Math.round(r.av / r.n) : '-'} % ; ${(r.ms / Math.max(1, r.ticks)).toFixed(3)} ms par tick${r.nonFinies ? ` ; ${r.nonFinies} NON FINIES` : ''}`;
}
// Parcours : chaque mission jouée par un robot à la place du joueur. Il joue au niveau de la mission : tous les
// robots d'une partie ont le même niveau (réglage « niveau »), le paramètre « joueur » ne le change pas.
export function missions(n, joueur = 2, graine0 = 1, seule = 0) {
  const { MISSIONS } = SIM.donnees, O = SIM.outils, lignes = [];
  for (let m = 1; m < MISSIONS.length; m++) {
    if (seule && m !== seule) continue;
    const Mi = MISSIONS[m];
    let gagne = 0, finies = 0, ticks = 0, et = 0, hors = 0;
    for (let g = 0; g < n; g++) {
      const graine = ((graine0 + g) * 2654435761 + m * 97) >>> 0;
      const cfg = TR.configMode(SIM, { mode: 'partie', niveau: Mi.nv }, 1, graine);
      cfg.mission = m; cfg.ctl = cfg.ctl.map((x, c) => (c === 0 ? joueur : Mi.nv));
      const s = new TR.Simulation(SIM, graine, cfg);
      while (!s.resultat && s.k() < 9000) s.avancer([]);
      if (!s.resultat) continue;
      const E = s.etat, e3 = O.etoiles(E, 0);
      finies++; ticks += s.k();
      if (s.resultat.camp === E.j[0].r) gagne++;
      if (E.j[0].v !== 0) hors++;
      et += e3.filter(Boolean).length;
    }
    lignes.push({ m, genre: Mi.m === 1 ? (Mi.r === 1 ? 'chasseur' : 'cache') : Mi.r === 1 ? 'farfadet' : Mi.r === 0 ? 'apprenti' : 'surprise', nv: Mi.nv, gagne: finies ? Math.round(100 * gagne / finies) : -1, etoiles: finies ? +(et / finies).toFixed(2) : 0, hors: finies ? Math.round(100 * hors / finies) : 0, duree: finies ? Math.round(ticks / finies / 10) : 0, finies });
  }
  return lignes;
}
if (process.argv[1] && process.argv[1].endsWith('equilibre.mjs') && process.argv.includes('--missions')) {
  for (const l of missions(N, arg('joueur', 2), arg('graine', 1), arg('seule', 0))) console.log(`mission ${String(l.m).padStart(2)} (${l.genre}, robots ${l.nv}) : gagnée ${l.gagne} %, ${l.etoiles} étoile(s), joueur hors jeu ${l.hors} %, ${l.duree} s`);
} else if (process.argv[1] && process.argv[1].endsWith('equilibre.mjs')) {
  const carte = arg('carte', -1), persos = arg('persos', -1), mode = arg('mode', 0), niveau = arg('niveau', -1);
  const cas = [];
  const iCas = process.argv.indexOf('--cas');
  const liste = iCas > 0 ? process.argv[iCas + 1].split(',').map((x) => x.split(':').map(Number)) : carte >= 0 ? [[carte, persos > 0 ? persos : 8]] : [[0, 5], [1, 7], [2, 8]];
  for (const nv of niveau > 0 ? [niveau] : [1, 2, 3]) for (const [c, p] of liste) cas.push([nv, c, p]);
  for (const [nv, c, p] of cas) {
    const r = serie(N, (x) => { x[R.CARTE] = c; x[R.PERSOS] = p; x[R.MODE] = mode; x[R.NIVEAU] = nv; if (arg('recharge', 0) > 0) x[R.RECHARGE] = arg('recharge', 0); if (arg('farfadets', 0) > 0) x[R.FARFADETS] = arg('farfadets', 0); }, arg('graine', 1));
    console.log(texte(`niveau ${nv}, carte ${c}, ${p} persos${mode ? ', cache-cache' : ''}`, r));
  }
}
