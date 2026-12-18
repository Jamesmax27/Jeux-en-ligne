// Réglage des valeurs « auto » d'après des parties entre robots (les mêmes graines pour chaque essai) :
//   node sources/qui-a-jete-le-sort/outils/regler.mjs cache     [--cas lieu:sorciers,…] [--parties 100] [--graine n]
//       cache-cache : temps de recherche par caché, CHERCHE[lieu][sorciers − 4] (sim/00-base.js) ; une valeur pour
//       les trois niveaux de robots (le niveau y compte peu), cherchée sur leur moyenne.
//   node sources/qui-a-jete-le-sort/outils/regler.mjs classique [--cas lieu:sorciers,…] [--niveaux 1,2,3] [--parties 200] [--graine n]
//       partie classique : délai du sort, RECHARGE_AUTO[niveau − 1][lieu][sorciers − 4] (sim/20-regles.js) ; une
//       valeur par niveau de robots, de 10 à 90 s.
// Pour chaque tablée, on part de la valeur en place ; si elle met déjà les farfadets à 45 % (--cible) à 3 points
// près (--marge), elle reste. Sinon on cherche par moitiés. La ligne « → » donne la valeur retenue ; elle se
// recopie à la main dans la simulation, puis se vérifie avec d'autres graines (outils/equilibre.mjs,
// scripts/tester-qui-a-jete-le-sort.mjs --long).
import { SIM } from './sim.mjs';
import { serie } from './equilibre.mjs';
const arg = (nom, d) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : d; };
const cache = process.argv[2] === 'cache';
const N = Number(arg('parties', cache ? 100 : 200)), graine = Number(arg('graine', 70000));
const CIBLE = Number(arg('cible', 45)), MARGE = Number(arg('marge', 3));
const { R, CHERCHE, RECHARGE_AUTO } = SIM.donnees;
const cas = String(arg('cas', '0:4,0:5,0:6,0:7,0:8,1:4,1:5,1:6,1:7,1:8,2:4,2:5,2:6,2:7,2:8')).split(',').map((x) => x.split(':').map(Number));
const NIVEAUX = String(arg('niveaux', '1,2,3')).split(',').map(Number);
const MIN = cache ? 0 : 10, MAX = cache ? 640 : 90;

function mesurer(c, p, niveaux, v) {
  if (cache) CHERCHE[c][p - 4] = v;
  let duree = 0;
  const parNiveau = niveaux.map((nv) => {
    const r = serie(N, (x) => { x[R.CARTE] = c; x[R.PERSOS] = p; x[R.MODE] = cache ? 1 : 0; x[R.NIVEAU] = nv; if (!cache) x[R.RECHARGE] = v; }, graine + 1000 * nv);
    duree += r.n ? r.ticks / r.n / 10 / niveaux.length : 0;
    return r.n ? Math.round(100 * r.far / r.n) : -1;
  });
  return { v, parNiveau, duree: Math.round(duree), moyenne: parNiveau.reduce((a, b) => a + b, 0) / parNiveau.length };
}
// Cache-cache : plus de temps de recherche, plus le chasseur gagne. Classique : plus le délai est long, moins les farfadets gagnent.
function chercher(c, p, niveaux) {
  const nom = `lieu ${c}, ${p} sorciers${cache ? '' : `, niveau ${niveaux.join('+')}`}`;
  let meilleur = null;
  const essai = (v) => {
    const m = mesurer(c, p, niveaux, v);
    console.log(`  ${nom}, ${cache ? 'recherche' : 'délai'} ${v} : ${m.parNiveau.join(' / ')} %${niveaux.length > 1 ? ` (moyenne ${m.moyenne.toFixed(1)})` : ''}, ${m.duree} s`);
    if (!meilleur || Math.abs(m.moyenne - CIBLE) < Math.abs(meilleur.moyenne - CIBLE)) meilleur = m;
    return m;
  };
  const fin = () => console.log(`→ ${nom} : ${meilleur.v} (${meilleur.parNiveau.join(' / ')} %, ${meilleur.duree} s)`);
  // monte(v) : vrai si une valeur plus grande rapproche de la cible.
  const monte = (m) => (m.moyenne > CIBLE) !== cache;
  const v0 = cache ? CHERCHE[c][p - 4] : RECHARGE_AUTO[niveaux[0] - 1][c][p - 4];
  let m = essai(v0);
  if (Math.abs(m.moyenne - CIBLE) <= MARGE || (monte(m) ? v0 >= MAX : v0 <= MIN)) return fin();
  // Encadrement : on double (ou on divise par deux) jusqu'à passer de l'autre côté de la cible, ou jusqu'à la borne.
  let bas, haut;
  if (monte(m)) {
    bas = v0; haut = v0;
    do { bas = haut; haut = Math.min(MAX, Math.max(haut + 6, haut * 2)); m = essai(haut); } while (monte(m) && haut < MAX);
    if (monte(m)) return fin();
  } else {
    bas = v0; haut = v0;
    do { haut = bas; bas = Math.max(MIN, Math.min(bas - 6, bas >> 1)); m = essai(bas); } while (!monte(m) && bas > MIN);
    if (!monte(m)) return fin();
  }
  while (haut - bas > Math.max(1, bas >> 4) && Math.abs(meilleur.moyenne - CIBLE) > 1) {
    const v = (bas + haut) >> 1;
    m = essai(v);
    if (monte(m)) bas = v; else haut = v;
  }
  fin();
}
for (const [c, p] of cas) {
  if (cache) chercher(c, p, NIVEAUX);
  else for (const nv of NIVEAUX) chercher(c, p, [nv]);
}
