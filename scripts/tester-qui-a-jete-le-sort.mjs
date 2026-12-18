#!/usr/bin/env node
// ==========================================================================
// tester-qui-a-jete-le-sort.mjs — critères de réussite de « Qui a jeté le sort ? »
// (cahier des charges du propriétaire, section 12 ; docs/cadrage-qui-a-jete-le-sort.md)
//
//   node scripts/tester-qui-a-jete-le-sort.mjs [--long]
//
// Le test lit la simulation du jeu PUBLIÉ (bloc <script id="jel-sim"> de
// games/qui-a-jete-le-sort/index.html) et le filtre de la vue des sources
// (sources/qui-a-jete-le-sort/jeu/15-vue.js ; validate.yml vérifie que le jeu
// publié est bien l'assemblage des sources). Tout tourne sous Node, sans
// navigateur ni réseau, avec le moteur temps réel du site.
//
//   1. Contenu   : 3 lieux sans défaut (cases atteignables, postes, miroirs
//                  reliés dans les deux sens), 15 types de mini-jeux au moins,
//                  4 mauvais tours, 2 modes, 3 rôles spéciaux, 20 missions au
//                  moins, une nouveauté toutes les 3 missions au plus, textes
//                  de chaque salle, tâche, leçon et phrase.
//   2. Tirage    : 1 farfadet jusqu'à 6 personnages, 2 au-delà ; chaque place
//                  (joueur ou robot) reçoit le rôle de farfadet aussi souvent
//                  que les autres ; le rôle imposé d'une mission est respecté.
//   3. Vue       : rien de ce qui part à l'écran ne dit le rôle d'un autre, ni
//                  qui est un robot — la vue d'un apprenti ne change pas quand
//                  on échange en secret les rôles et les pilotes des autres ;
//                  personne n'est montré derrière un mur.
//   4. Parties   : des parties entières entre robots finissent toutes, dans
//                  chaque lieu et chaque mode ; les farfadets gagnent entre
//                  25 et 65 % des parties (fourchette large : peu de parties ;
//                  les mesures sur 300 parties sont dans le cadrage) ; la même
//                  partie rejouée donne le même état.
//   5. Robots    : au niveau facile, un robot assis à la place du joueur gagne
//                  les premières missions (les robots faciles sont battables) ;
//                  un joueur parti garde son rôle, tenu par un robot.
// ==========================================================================
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JEU = 'qui-a-jete-le-sort';
const LONG = process.argv.includes('--long');

globalThis.window = globalThis;
await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
const TR = globalThis.JEL_TR;
const page = await readFile(path.join(RACINE, 'games', JEU, 'index.html'), 'utf8');
const bloc = /<script id="jel-sim">([\s\S]*?)<\/script>/.exec(page);
if (!bloc) { console.error(`✗ ${JEU} : bloc jel-sim introuvable`); process.exit(1); }
const masques = ['self', 'globalThis', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'navigator', 'location', 'document', 'localStorage', 'indexedDB'];
// eslint-disable-next-line no-new-func
const SIM = new Function('window', ...masques, `"use strict";\n${bloc[1]}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const D = SIM.donnees, O = SIM.outils, R = D.R, PH = D.PH, V = D.V, ROLE = D.ROLE;
// Le filtre de la vue : même fichier que dans le jeu, chargé sans la page.
const fenetre = { JEL_SIM: SIM };
// eslint-disable-next-line no-new-func
new Function('window', ...masques, await readFile(path.join(RACINE, 'sources', JEU, 'jeu', '15-vue.js'), 'utf8'))(fenetre);
const vue = fenetre.QJS.vue;
const textes = JSON.parse(await readFile(path.join(RACINE, 'sources', JEU, 'textes', 'fr.json'), 'utf8')).textes;

let echecs = 0;
function verifier(nom, condition, detail) {
  if (condition) console.log(`  ✓  ${nom}${detail ? ` — ${detail}` : ''}`);
  else { echecs++; console.log(`  ✗  ${nom}${detail ? ` — ${detail}` : ''}`); }
}
const graineDe = (g) => ((g + 1) * 2654435761) >>> 0;
const reglages = (f) => { const r = D.REG.map((x) => x[3]); if (f) f(r); return r; };
function partie(config, graine) { return new TR.Simulation(SIM, graine, config); }
/** Joue une partie jusqu'au bout (ou jusqu'à la limite). surEtat(E, k) à chaque tick. */
function jouer(config, graine, surEtat, limite = D.T_MAX + 300) {
  const s = partie(config, graine);
  while (!s.resultat && s.k() < limite) { s.avancer([]); if (surEtat) surEtat(s.etat, s.k()); }
  return s;
}
const robots = (n = 2) => [n, n, n, n, n, n, n, n];

// ==========================================================================
console.log('\n1. Contenu');
// ==========================================================================
{
  const types = new Set(), salles = new Set();
  let fautes = [];
  for (let i = 0; i < D.PLANS.length; i++) {
    const C = O.carte(i);
    const f = O.champ(C, C.table.cell);
    for (let c = 0; c < C.n; c++) if (C.sol[c] && f[c] < 0) { fautes.push(`${C.id} : case ${c % C.W},${(c / C.W) | 0} inatteignable`); break; }
    C.postes.forEach((p, k) => { if (!C.sol[p.cell] || C.pc[p.cell]) fautes.push(`${C.id} : poste ${k} dans un mur ou sur une porte`); });
    C.miroirs.forEach((p, k) => {
      if (!C.sol[p.cell] || p.s < 1) fautes.push(`${C.id} : miroir ${k} mal placé`);
      p.liens.forEach((l) => { if (!C.miroirs[l] || !C.miroirs[l].liens.includes(k)) fautes.push(`${C.id} : miroir ${k} → ${l} sans retour`); });
    });
    C.salles.forEach((s, k) => { salles.add(s.id); if (k && (s.cell < 0 || !s.portes.length)) fautes.push(`${C.id} : salle ${s.id} sans centre ou sans porte`); });
    for (const nom of ['cloche', 'plan', 'tableaux', 'registre', 'candelabre', 'perchoir', 'levA', 'levB']) if (C[nom] < 0) fautes.push(`${C.id} : pas de ${nom}`);
    C.taches.forEach((t, k) => t.e.forEach((p) => { if (!C.postes[p] || C.postes[p].g >= 20) fautes.push(`${C.id} : tâche ${k} → poste ${p} qui n'est pas un mini-jeu`); else types.add(C.postes[p].g); }));
    if (C.miroirs.length < 2) fautes.push(`${C.id} : moins de 2 miroirs`);
  }
  verifier('3 lieux au moins, sans défaut', D.PLANS.length >= 3 && !fautes.length, fautes.length ? fautes.slice(0, 4).join(' ; ') : `${D.PLANS.length} lieux, ${salles.size - 1} salles différentes`);
  verifier('15 types de mini-jeux au moins', types.size >= 15, `${types.size} types`);
  verifier('4 mauvais tours, 2 modes, 3 rôles spéciaux', Object.keys(D.S).length >= 4 && D.REG[R.MODE][2] === 1 && ROLE.DEVIN > 0 && ROLE.GARDIEN > 0 && ROLE.METAMORPHE > 0);
  const M = D.MISSIONS.slice(1);
  let sansNouveaute = 0, pire = 0;
  for (const m of M.slice(0, 20)) { sansNouveaute = m.tut ? 0 : sansNouveaute + 1; pire = Math.max(pire, sansNouveaute); }
  verifier('20 missions au moins, une nouveauté toutes les 3 missions au plus', M.length >= 20 && pire <= 2, `${M.length} missions, ${M.filter((m) => m.tut).length} leçons`);
  const manque = [];
  for (const s of salles) if (!textes[`salle.${s}`]) manque.push(`salle.${s}`);
  for (const g of types) for (const x of ['nom', 'aide']) if (!textes[`tache.${g}.${x}`]) manque.push(`tache.${g}.${x}`);
  for (const m of M) if (m.tut && !textes[`lecon.${m.tut}`]) manque.push(`lecon.${m.tut}`);
  for (const v of Object.values(D.F)) if (!textes[`phrase.${v}`]) manque.push(`phrase.${v}`);
  for (let k = 1; k <= 4; k++) if (!textes[`sab.${k}.nom`]) manque.push(`sab.${k}.nom`);
  verifier('un texte pour chaque salle, tâche, leçon, phrase et mauvais tour', !manque.length, manque.slice(0, 6).join(', '));
}

// ==========================================================================
console.log('\n2. Tirage des rôles');
// ==========================================================================
{
  // Nombre de farfadets selon le nombre de personnages (réglage « auto »).
  const attendu = { 4: 1, 5: 1, 6: 1, 7: 2, 8: 2 }, vus = {};
  for (let n = 4; n <= 8; n++) {
    const s = jouer({ ctl: robots(), r: reglages((r) => { r[R.PERSOS] = n; }) }, graineDe(n), null, 40);
    vus[n] = s.etat.j.slice(0, s.etat.n).filter((J) => J.r === ROLE.FARFADET).length;
  }
  verifier('1 farfadet jusqu\'à 6 personnages, 2 au-delà', Object.keys(attendu).every((n) => vus[n] === attendu[n]), JSON.stringify(vus));

  // Équité : sur beaucoup de tirages, chaque place est farfadet aussi souvent (joueurs aux places 0 et 3).
  for (const [n, N] of [[8, 2400], [5, 2400]]) {
    const compte = new Array(n).fill(0);
    for (let g = 0; g < N; g++) {
      const cfg = TR.configMode(SIM, { mode: 'partie', niveau: 2 }, 2, graineDe(g));
      cfg.ctl = cfg.ctl.map((x, c) => (c === 0 || c === 3 ? 0 : 2));
      if (n !== 8) cfg.r = reglages((r) => { r[R.PERSOS] = n; });
      const s = jouer(cfg, graineDe(g * 7 + n), null, 70);
      if (s.etat.ph !== PH.JEU) { compte[0] = -N; break; }
      s.etat.j.slice(0, n).forEach((J, c) => { if (J.r === ROLE.FARFADET) compte[c]++; });
    }
    const part = compte.map((x) => 100 * x / N), cible = 100 * (n >= 7 ? 2 : 1) / n;
    verifier(`tirage équitable à ${n} (${cible.toFixed(1)} % par place, à 3,5 points près)`, part.every((p) => Math.abs(p - cible) <= 3.5), part.map((p) => p.toFixed(1)).join(' '));
  }

  // Rôle imposé des missions (le joueur est le camp 0).
  let bons = 0, total = 0;
  for (let m = 1; m < D.MISSIONS.length; m++) {
    const Mi = D.MISSIONS[m];
    for (let g = 0; g < 6; g++) {
      const cfg = TR.configMode(SIM, { mode: 'partie', niveau: Mi.nv }, 1, graineDe(g));
      cfg.mission = m;
      const E = jouer(cfg, graineDe(g + m * 31), null, 30).etat;
      total++;
      if (E.ph === PH.JEU && E.n === Mi.n && E.ca === Mi.c && (Mi.r < 0 || E.j[0].r === Mi.r) && (!Mi.s || E.j[0].sp === Mi.s)) bons++;
    }
  }
  verifier('chaque mission donne au joueur le rôle, le lieu et le nombre de sorciers prévus', bons === total, `${bons} sur ${total}`);
}

// ==========================================================================
console.log('\n3. Vue du joueur (rien ne révèle le rôle d\'un autre)');
// ==========================================================================
{
  const copie = (x) => JSON.parse(JSON.stringify(x));
  let comparaisons = 0, fuites = [], derriere = [], montres = 0;
  // Une ligne droite libre, calculée à part de la simulation (un pas de 16 unités ; un coin de mur frôlé sur moins
  // d'un tiers de case est toléré : la simulation regarde tous les quarts de case).
  function libre(C, E, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 16);
    let suite = 0;
    for (let i = 1; i < n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n, c = Math.floor(y / D.U) * C.W + Math.floor(x / D.U);
      const mur = !C.sol[c] || (C.pc[c] > 0 && E.pf[C.pc[c]] > 0);
      suite = mur ? suite + 16 : 0;
      if (suite > 96) return false;
    }
    return true;
  }
  const cas = [[0, 5, 0, 0], [1, 7, 0, 0], [2, 8, 0, 1], [2, 8, 0, 0], [1, 6, 0, 1]];
  cas.forEach(([carte, persos, mode, speciaux], i) => {
    const cfg = { ctl: robots(2), r: reglages((r) => { r[R.CARTE] = carte; r[R.PERSOS] = persos; r[R.MODE] = mode; r[R.SPECIAUX] = speciaux; r[R.ANONYME] = i & 1; }) };
    cfg.ctl[1] = 3; cfg.ctl[2] = 1;
    jouer(cfg, graineDe(900 + i), (E, k) => {
      if (E.ph === PH.FIN || E.ph === PH.PREP || k % 23) return;
      const C = O.carteDe(E);
      for (let moi = 0; moi < E.n; moi++) {
        const Jm = E.j[moi];
        if (Jm.v === V.ABSENT || Jm.v === V.RENVOYE) continue;
        const v1 = vue(E, moi);
        // a) personne n'est montré derrière un mur (joueur en jeu, qui ne regarde pas les tableaux-espions)
        if (Jm.v === V.VIVANT && Jm.ou !== D.G.TABLEAUX) for (const p of v1.persos) {
          if (p.moi) continue;
          montres++;
          const X = E.j[p.cle];
          if (!libre(C, E, Jm.x, Jm.y, X.x, X.y)) derriere.push(`tick ${k} : ${moi} voit ${p.cle} à travers un mur`);
        }
        if (Jm.r !== ROLE.APPRENTI) continue;
        // b) on échange en secret les rôles, les rôles spéciaux et les pilotes des autres (sauf ceux dont le renvoi a
        //    révélé le rôle) : la vue de l'apprenti doit rester la même, au caractère près.
        const E2 = copie(E), autres = [];
        for (let c = 0; c < E.n; c++) if (c !== moi && E.j[c].v !== V.ABSENT && E.j[c].v !== V.RENVOYE) autres.push(c);
        const tour = autres.map((c) => [E.j[c].r, E.j[c].sp, E.j[c].h0, E.ctl[c]]);
        autres.forEach((c, n) => { const x = tour[(n + 1 + (k % 3)) % tour.length]; E2.j[c].r = x[0]; E2.j[c].sp = x[1]; E2.j[c].h0 = x[2]; E2.ctl[c] = x[3]; });
        comparaisons++;
        if (JSON.stringify(v1) !== JSON.stringify(vue(E2, moi))) {
          const a = v1, b = vue(E2, moi), cles = Object.keys(a).filter((x) => JSON.stringify(a[x]) !== JSON.stringify(b[x]));
          fuites.push(`tick ${k}, joueur ${moi} : ${cles.join(', ')}`);
        }
      }
    }, 2600);
  });
  verifier('la vue d\'un apprenti ne dépend ni du rôle ni du pilote des autres', comparaisons > 300 && !fuites.length, fuites.length ? `${fuites.length} fuite(s) : ${fuites.slice(0, 3).join(' ; ')}` : `${comparaisons} comparaisons`);
  verifier('personne n\'est montré derrière un mur', montres > 300 && !derriere.length, derriere.length ? derriere.slice(0, 3).join(' ; ') : `${montres} personnages montrés`);

  // Avant la fin, la liste ne dit jamais qui est un robot ; à la fin, tout est dit.
  const s = partie({ ctl: robots(2), r: reglages((r) => { r[R.CARTE] = 0; r[R.PERSOS] = 5; }) }, graineDe(4242));
  let cache = true;
  while (!s.resultat && s.k() < D.T_MAX + 300) { s.avancer([]); const v = vue(s.etat, 0); if (s.etat.ph !== PH.FIN && v.liste && v.liste.some((x) => x.robot !== -1 || (!x.moi && x.sp !== 0))) cache = false; }
  const vf = vue(s.etat, 0);
  verifier('robots et rôles cachés pendant la partie, révélés à l\'écran de fin', cache && !!vf.fin && vf.liste.every((x) => x.robot === 1 && x.role >= 0));
}

// ==========================================================================
console.log('\n4. Parties entières entre robots');
// ==========================================================================
{
  const N = LONG ? 300 : 60;
  const cas = [[0, 5, 0], [1, 7, 0], [2, 8, 0], [0, 5, 1], [2, 8, 1]];
  const raisons = {};
  for (const [carte, persos, mode] of cas) {
    let far = 0, finies = 0, ticks = 0;
    for (let g = 0; g < N; g++) {
      const s = jouer({ ctl: robots(2), r: reglages((r) => { r[R.CARTE] = carte; r[R.PERSOS] = persos; r[R.MODE] = mode; }) }, graineDe(carte * 1000 + mode * 500 + g));
      if (!s.resultat) continue;
      finies++; far += s.resultat.camp; ticks += s.k(); raisons[s.resultat.raison] = (raisons[s.resultat.raison] || 0) + 1;
    }
    const p = finies ? Math.round(100 * far / finies) : -1, bas = LONG ? 35 : 25, haut = LONG ? 55 : 65;
    verifier(`${O.carte(carte).id}, ${persos} sorciers${mode ? ', cache-cache' : ''} : toutes finies, farfadets entre ${bas} et ${haut} %`, finies === N && p >= bas && p <= haut, `${p} % sur ${finies} parties, ${Math.round(ticks / Math.max(1, finies) / 10)} s en moyenne`);
  }
  verifier('plusieurs façons de finir (renvoi, nombre, tâches, sablier, tous attrapés)', ['r1', 'r2', 'r3', 'r5', 'r6'].every((r) => raisons[r] > 0), JSON.stringify(raisons));
  const cfg = () => ({ ctl: robots(2), r: reglages((r) => { r[R.CARTE] = 2; r[R.SPECIAUX] = 1; }) });
  const a = jouer(cfg(), 20261212), b = jouer(cfg(), 20261212);
  verifier('la même partie rejouée donne le même état', JSON.stringify(a.etat) === JSON.stringify(b.etat) && a.k() === b.k(), `${a.k()} ticks`);
}

// ==========================================================================
console.log('\n5. Robots');
// ==========================================================================
{
  // Robots faciles battables : un robot assis à la place du joueur (il joue au niveau de la mission, comme les autres)
  // gagne les premières missions.
  const N = LONG ? 120 : 40;
  for (const m of [1, 2, 3, 4]) {
    const Mi = D.MISSIONS[m];
    let gagne = 0;
    for (let g = 0; g < N; g++) {
      const cfg = TR.configMode(SIM, { mode: 'partie', niveau: Mi.nv }, 1, graineDe(g));
      cfg.mission = m; cfg.ctl = cfg.ctl.map((x, c) => (c === 0 ? 2 : Mi.nv));
      const s = jouer(cfg, graineDe(g * 13 + m));
      if (s.resultat && s.resultat.camp === s.etat.j[0].r) gagne++;
    }
    const seuil = Mi.r === 1 ? 35 : 55, p = Math.round(100 * gagne / N);
    verifier(`mission ${m} (${Mi.r === 1 ? 'farfadet' : 'apprenti'}) gagnée par un robot à la place du joueur dans ${seuil} % des cas au moins`, p >= seuil, `${p} % sur ${N} parties`);
  }
  // Un joueur qui part : sa place passe à un robot, qui garde son rôle et finit la partie.
  const cfg = { ctl: [0, 2, 2, 0, 2, 2, 2, 2], r: reglages((r) => { r[R.CARTE] = 1; r[R.PERSOS] = 7; }) };
  const s = partie(cfg, graineDe(77));
  while (s.etat.ph !== PH.JEU && s.k() < 100) s.avancer([]);
  const role = s.etat.j[3].r, x0 = s.etat.j[3].x, y0 = s.etat.j[3].y;
  for (let k = 0; k < 60; k++) s.avancer([]);
  const immobile = s.etat.j[3].x === x0 && s.etat.j[3].y === y0;
  s.etat.ctl[3] = 2;                                   // ce que fait le moteur quand un joueur quitte la partie
  let bouge = false;
  while (!s.resultat && s.k() < D.T_MAX + 300) { s.avancer([]); if (s.etat.j[3].x !== x0 || s.etat.j[3].y !== y0) bouge = true; }
  verifier('un joueur parti est remplacé par un robot qui garde son rôle', immobile && bouge && s.etat.j[3].r === role && !!s.resultat, `rôle ${role}, partie finie en ${s.k()} ticks`);
}

console.log(echecs ? `\n✗ Qui a jeté le sort ? : ${echecs} contrôle(s) en échec.` : '\nQui a jeté le sort ? : tout est bon.');
process.exit(echecs ? 1 : 0);
