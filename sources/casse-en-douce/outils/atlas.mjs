#!/usr/bin/env node
// atlas.mjs — mise au point : peint l'atlas des images (rendu/images.js) et, avec --matieres, la planche des matières en relief.
//   node sources/casse-en-douce/outils/atlas.mjs [--matieres]      → captures/casse-en-douce/atlas.png, matieres.png
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { RACINE, ouvrirPage } from './charger.mjs';
const { nav, page } = await ouvrirPage(1600, 1000);
const S = path.join(RACINE, 'captures', 'casse-en-douce');
await mkdir(S, { recursive: true });
const png = async (nom, url) => writeFile(path.join(S, nom), Buffer.from(url.split(',')[1], 'base64'));
const a = await page.evaluate(() => { const t0 = performance.now(), c = window.CED_IMAGES.peindre(4096), t = performance.now() - t0; const d = document.createElement('canvas'); d.width = 2048; d.height = 1024; const x = d.getContext('2d'); x.fillStyle = '#445'; x.fillRect(0, 0, 2048, 1024); x.drawImage(c, 0, 0, 2048, 1024); return { url: d.toDataURL('image/png'), bas: window.CED_IMAGES.bas, ms: Math.round(t), n: window.CED_IMAGES.noms.length }; });
console.log(`atlas : ${a.n} images, bas ${a.bas} / 2048, peint en ${a.ms} ms`);
await png('atlas.png', a.url);
if (process.argv.includes('--matieres')) {
  // deux rangées par matière : teinte (avec une couleur type), puis relief
  const url = await page.evaluate(() => {
    const cv = document.getElementById('c'), m = window.CED_GL.creer(cv, { qualite: 2, capture: true }), gl = m.gl, n = window.CED_MATIERES.LISTE.length, C = 11, T = 180, R = Math.ceil(n / C);
    m.taille(C * T, R * T, 1);
    const g = m.geo(); g.placer(0, 0, 0, 0); g.bis = 0;
    for (let i = 0; i < n; i++) { const t = window.CED_MATIERES.TAILLE[i], x = (i % C) - C / 2 + 0.5, y = R / 2 - 0.5 - Math.floor(i / C); g.couleur(0.72, 0.62, 0.5).matiere(i); g.quad(x - 0.48, y - 0.48, 0, x + 0.48, y - 0.48, 0, x + 0.48, y + 0.48, 0, x - 0.48, y + 0.48, 0, 0, 0, 1, [0, 0, t * 1.5, 0, t * 1.5, t * 1.5, 0, t * 1.5]); }
    const lot = m.lot(g); lot.lampes = new Float32Array([-6, 5, 5, 1.6]);
    m.debut({ x: 0, y: 0, z: 20, lacet: 0, tangage: 0, fov: 2 * Math.atan(R / 2 / 20), temps: 0, brume: [0, 0, 0], densite: 0 });
    m.lumiere(-8, 6, 9, 0.6, -0.45, -0.66, -2, 40, 3, 3, 3, null, 0); m.maille(lot, m.mat.identite(), { amb: [0.5, 0.5, 0.5], lampe: 0 }); m.fin();
    return cv.toDataURL('image/png');
  });
  await png('matieres.png', url); console.log('matieres.png');
}
await nav.close();
