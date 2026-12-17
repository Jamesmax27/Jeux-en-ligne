// Rotors Rivaux : plan des arènes en texte, pour régler les données de sim/10-arenes.js.
//   node sources/rotors-rivaux/outils/carte.mjs [numéro d'arène…] [--pas 48]
// # roche, . air, 0 à 7 départs des camps, C caisses, V stalactites, G évents de geysers, ~ courants chauds,
// ! départ ou caisse dans la roche (à corriger). Vérifie aussi que toutes les cases libres se rejoignent.
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '../../..');

export async function chargerInternes() {
  const moteur = await readFile(path.join(RACINE, 'public/temps-reel/moteur.js'), 'utf8');
  const fen = {};
  new Function('window', 'globalThis', moteur)(fen, fen);
  const dossier = path.join(ICI, '../sim');
  const fichiers = (await readdir(dossier)).filter((f) => f.endsWith('.js') && f !== '90-fin.js').sort();
  let texte = '';
  for (const f of fichiers) texte += (await readFile(path.join(dossier, f), 'utf8')) + '\n';
  texte += 'window.__RR = { ARENES: ARENES, arene: arene, rocheBrute: rocheBrute, roche: roche, champ: champ, caseNav: caseNav };\n})();\n';
  new Function('window', texte)(fen);
  return { TR: fen.JEL_TR, ...fen.__RR };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const iPas = args.indexOf('--pas');
  const pas = iPas >= 0 ? Number(args[iPas + 1]) : 48;
  const choix = args.filter((a, i) => /^\d+$/.test(a) && !(iPas >= 0 && i === iPas + 1)).map(Number);
  const I = await chargerInternes();
  const liste = choix.length ? choix : I.ARENES.map((_, i) => i);
  for (const ia of liste) {
    const A = I.arene(ia);
    const W = A.W, H = A.H, cw = Math.ceil(W / pas), ch = Math.ceil(H / pas);
    const g = [];
    for (let j = 0; j < ch; j++) {
      const l = [];
      for (let i = 0; i < cw; i++) l.push(I.roche(A, i * pas + pas / 2, j * pas + pas / 2) ? '#' : '.');
      g.push(l);
    }
    const poser = (x, y, c) => {
      const i = Math.floor(x / pas), j = Math.floor(y / pas);
      if (j >= 0 && j < ch && i >= 0 && i < cw) g[j][i] = I.roche(A, x, y) && c !== 'V' && c !== 'G' ? '!' : c;
    };
    A.courants.forEach(([a, b]) => { for (let x = a; x < b; x += pas) for (let j = 0; j < ch; j++) if (g[j][Math.floor(x / pas)] === '.') g[j][Math.floor(x / pas)] = '~'; });
    A.stal.forEach(([x, y]) => poser(x, y + 8, 'V'));
    A.events.forEach(([x, y]) => poser(x, y - 8, 'G'));
    A.caisses.forEach(([x, y]) => poser(x, y, 'C'));
    A.departs.forEach(([x, y], c) => poser(x, y, String(c)));
    // Toutes les cases de navigation libres se rejoignent-elles ? (depuis le départ 0)
    const d = I.champ(A, I.caseNav(A, A.departs[0][0], A.departs[0][1]));
    let libres = 0, atteintes = 0;
    for (let k = 0; k < A.nav.length; k++) if (A.nav[k]) { libres++; if (d[k] >= 0) atteintes++; }
    const loin = A.departs.map(([x, y]) => d[I.caseNav(A, x, y)]);
    const fausses = A.departs.filter(([x, y]) => I.roche(A, x, y)).length + A.caisses.filter(([x, y]) => I.roche(A, x, y)).length;
    console.log(`\n${ia} ${A.id} (${W} × ${H}, env ${A.env}) — navigation : ${atteintes}/${libres} cases jointes ; distance des départs au départ 0 : ${loin.join(' ')} ; stalactites ${A.stal.length}, évents ${A.events.length}, caisses ${A.caisses.length}${fausses ? ` ; ${fausses} DANS LA ROCHE` : ''}`);
    console.log(g.map((l) => l.join('')).join('\n'));
  }
}
