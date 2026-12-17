#!/usr/bin/env node
// ==========================================================================
// vue.mjs — mise au point du rendu : dessine un lieu depuis un ou plusieurs points de vue, sans le jeu.
//
//   node sources/casse-en-douce/outils/vue.mjs <lieu> <étage>,<x>,<z>,<lacet°>[,<tangage°>[,<hauteur>]] … [--lampes 0|1|2] [--torche]
//        [--q 0|1|2] [--l 1280 --h 720] [--nom n] [--sans-cuisson] [--logiciel] [--mesure]
//
// lacet : 0 = vers le nord (z décroissant), 90 = vers l'est. Images : captures/casse-en-douce/<nom>-<lieu>-<n>.png
// --q : niveau de qualité du moteur ; --mesure : temps de calcul d'une image (carte graphique comprise).
// ==========================================================================
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RACINE, ouvrirPage } from './charger.mjs';

const args = process.argv.slice(2), AVEC = ['lampes', 'q', 'l', 'h', 'nom'];
const opt = (nom, def) => { const i = args.indexOf(`--${nom}`); return i >= 0 ? args[i + 1] : def; };
const reste = args.filter((a, i) => !a.startsWith('--') && !AVEC.includes((args[i - 1] || '').slice(2)));
const lieu = reste[0] || 'maison';
const vues = reste.slice(1).map((v) => v.split(',').map(Number));
if (!vues.length) vues.push([1, 27, 30, 0, 0]);
const L = Number(opt('l', 1280)), H = Number(opt('h', 720)), lampes = opt('lampes', null), nom = opt('nom', 'vue'), q = Number(opt('q', 2));

const { nav, page } = await ouvrirPage(L, H, { logiciel: args.includes('--logiciel') });
await page.addScriptTag({ content: `
window.preparer = function (lieu, lampes, q, sansCuisson, ouvrir) {
  var S = window.JEL_SIM, TR = window.JEL_TR;
  var s = new TR.Simulation(S, 7, TR.configMode(S, { mode: 'coop', carte: lieu, niveau: 3 }, 1, 7));
  for (var i = 0; i < 40; i++) s.avancer([]);
  var N = S.outils.lieuBati(lieu);
  if (lampes !== null) for (var k = 0; k < s.etat.pi.length; k++) if (!N.pieces[k].ext) s.etat.pi[k] = lampes;
  if (ouvrir) { for (var ko = 0; ko < s.etat.ct.length; ko++) s.etat.ct[ko] |= 1; for (ko = 0; ko < s.etat.po.length; ko++) if (ouvrir > 1) s.etat.po[ko] |= 1; }
  var t0 = performance.now(), m = window.CED_GL.creer(document.getElementById('c'), { capture: true, qualite: q });
  if (!m) return { erreur: 'WebGL2 : ' + window.CED_GL.erreur };
  if (sansCuisson) m.peutCuire = false;
  m.taille(innerWidth, innerHeight, 1);
  var px = new Uint8Array(4), gl = m.gl; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  var t1 = performance.now(), monde = window.CED_MONDE.creer(m, N, S);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  window.ctx = { S: S, s: s, N: N, m: m, monde: monde, scene: window.CED_SCENE ? window.CED_SCENE.creer(m, monde, N, S) : null };
  return { carte: m.nom, niveau: m.niveau, moteurMs: Math.round(t1 - t0), lieuMs: Math.round(performance.now() - t1), detail: monde.temps, lots: monde.lots.length, habillage: monde.habillage, facades: monde.facades, sommets: monde.sommets, triangles: monde.triangles, lumiere: monde.cuisson && [monde.cuisson.l, monde.cuisson.h], erreurGL: gl.getError() };
};
window.dessiner = function (e, x, z, lacet, tangage, hauteur, torche, n) {
  var X = window.ctx, HE = X.S.donnees.HE, la = lacet * Math.PI / 180, ta = (tangage || 0) * Math.PI / 180, ext, t0 = performance.now(), gl = X.m.gl;
  for (var i = 0; i < (n || 2); i++) {
    var vue = { e: e, x: x, z: z, y: e * HE + (hauteur || 1.62), h: 0, t: 3, dt: 1, alpha: 1 };
    var k = X.N.piece[e * X.N.n + Math.floor(z) * X.N.W + Math.floor(x)]; ext = k < 0 || X.N.pieces[k].ext;
    X.m.debut({ x: x, y: vue.y, z: z, lacet: la, tangage: ta, fov: 1.12, temps: 3, brume: [0.004, 0.006, 0.015], densite: ext ? 0.011 : 0.02 });
    X.monde.situer(vue);
    if (X.scene) X.scene.lumieres(X.s.etat, vue, { moi: -1, lampe: torche, lacet: la, tangage: ta, tout: true });
    X.monde.dessinerFixe(X.s.etat, vue);
    if (X.scene) X.scene.dessiner(X.s.etat, vue, { moi: -1, lacet: la, tangage: ta });
    X.monde.dessinerVerre();
    X.m.fin();
    if (n) { var px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  }
  return { dessines: X.monde.dessines, ms: n ? ((performance.now() - t0) / n).toFixed(1) : undefined, perdues: X.m.perdues, erreurGL: gl.getError() };
};` });
console.log('préparation :', JSON.stringify(await page.evaluate(([l, la, qq, sc, ou]) => window.preparer(l, la === null ? null : Number(la), qq, sc, ou), [lieu, lampes, q, args.includes('--sans-cuisson'), args.includes('--ouvrir-tout') ? 2 : args.includes('--ouvrir') ? 1 : 0])));
const sortie = path.join(RACINE, 'captures', 'casse-en-douce');
await mkdir(sortie, { recursive: true });
let i = 0;
for (const v of vues) {
  const r = await page.evaluate(([v2, t]) => window.dessiner(v2[0], v2[1], v2[2], v2[3], v2[4], v2[5], t), [v, args.includes('--torche')]);
  if (args.includes('--mesure')) { await page.evaluate(([v2, t]) => window.dessiner(v2[0], v2[1], v2[2], v2[3], v2[4], v2[5], t, 5), [v, args.includes('--torche')]); r.ms = (await page.evaluate(([v2, t]) => window.dessiner(v2[0], v2[1], v2[2], v2[3], v2[4], v2[5], t, 20), [v, args.includes('--torche')])).ms; }
  const f = path.join(sortie, `${nom}-${lieu}-${++i}.png`);
  await writeFile(f, await page.screenshot());
  console.log(`vue ${i} (${v.join(', ')}) : ${JSON.stringify(r)} → ${path.relative(RACINE, f)}`);
}
await nav.close();
