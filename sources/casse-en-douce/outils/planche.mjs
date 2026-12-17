#!/usr/bin/env node
// ==========================================================================
// planche.mjs — planche-contact des modèles : chaque meuble, luminaire ou objet dans sa case, pour juger s'il se reconnaît.
//
//   node sources/casse-en-douce/outils/planche.mjs <sortie.png> [--quoi meubles|luminaires|objets|habillage] [--cles a,b,c] [--piece chambre]
//        [--h 0.3] [--cols 6] [--c 300] [--lacet 28] [--dos] [--fil]
//
// Affiche aussi le nombre de sommets de chaque modèle et ses dimensions si elles débordent de la taille prévue.
// ==========================================================================
import { writeFile } from 'node:fs/promises';
import { ouvrirPage } from './charger.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const c = Number(opt('c', 300)), cols = Number(opt('cols', 6));
const { nav, page } = await ouvrirPage(c, c);
const r = await page.evaluate(async (o) => {
  const S = window.JEL_SIM, M = window.CED_MODELES, T = S.donnees.MEUBLES, infos = [];
  const m = window.CED_GL.creer(document.getElementById('c'), { capture: true, qualite: 2 });
  m.taille(o.c, o.c, 1);
  const cles = o.cles ? o.cles.split(',') : o.quoi === 'luminaires' ? M.LUMINAIRES : o.quoi === 'objets' ? window.CED_OBJETS.CLES : o.quoi === 'habillage' ? Object.keys(window.CED_HABILLAGE.OBJ) : Object.keys(T);
  cles.splice(0, cles.length, ...cles.filter((x) => o.quoi !== 'meubles' || T[x])); const toile = document.createElement('canvas'), lg = Math.ceil(cles.length / o.cols); toile.width = o.c * o.cols; toile.height = (o.c + 18) * lg;
  const x2 = toile.getContext('2d'); x2.fillStyle = '#15151a'; x2.fillRect(0, 0, toile.width, toile.height); x2.font = '13px sans-serif';
  const k = [-0.5, 0.72, 0.48], kl = Math.hypot(...k);
  const lum = (x, y, z, nx, ny, nz, L) => { const d = Math.max(0, (nx * k[0] + ny * k[1] + nz * k[2]) / kl), a = 0.2 + 0.12 * ny + 0.05 * nx; L[0] = a * 0.75; L[1] = a * 0.8; L[2] = a; L[3] = 0.16 + d * 1.15; };
  for (let i = 0; i < cles.length; i++) {
    const cle = cles[i], g = m.geo(), f = m.geo(); g.lumiere = lum; f.lumiere = lum; let t = T[cle], e = null;
    if (o.quoi === 'luminaires') { t = { l: 1.1, p: 1.1, h: 1 }; g.placer(0, 1.1, 0, 0); }
    try {
      if (o.quoi === 'luminaires') M.luminaire(g, cle, o.h, 0);
      else if (o.quoi === 'habillage') { t = { l: 1, p: 0, h: 1, mur: cle !== 'rosace' }; g.placer(0, 0, 0, 0); window.CED_HABILLAGE.OBJ[cle](g, { h: o.h, s: o.s, t: o.piece, mur: 'pierre', r: 1.6 }); }
      else if (o.quoi === 'objets') { t = window.CED_OBJETS.taille(cle); g.placer(0, 0, 0, 0); window.CED_OBJETS.dessiner(g, cle, o.h); }
      else { g.placer(0, 0, 0, 0); M.meuble(g, cle, t, { h: o.h, s: o.s, t: o.piece, fin: 1 }); if (o.emp) (t.emp || []).forEach((q) => { g.couleur(1, 0, 1).matiere(0).emissif(1); g.boite(q[0], q[2] + 0.05, q[1], 0.1, 0.1, 0.1); g.emissif(0); }); }
    } catch (er) { e = er.message + ' ' + (er.stack || '').split('\n')[1]; }
    if (g.pile.length) e = (e || '') + ' repère non refermé';
    const mur = t.mur, mn = g.min, mx = g.max, y0 = mur ? mn[1] - 0.2 : 0;
    f.placer(0, 0, 0, 0); f.couleur(0.42, 0.42, 0.45).matiere(0); if (o.quoi !== 'luminaires') { if (mur) f.boite(0, 1.5, -t.p / 2 - 0.02, 6, 6, 0.04, 16, 0); else f.boite(0, -0.02, 0, 12, 0.04, 12, 4, 0); }
    const lot = m.lot(g), sol = f.n ? m.lot(f) : null, cx = (mn[0] + mx[0]) / 2, cy = (mn[1] + mx[1]) / 2, cz = (mn[2] + mx[2]) / 2, ray = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2;
    let la = -(o.lacet) * Math.PI / 180 + (o.dos ? Math.PI : 0); const ta = o.quoi === 'luminaires' ? 0.25 : mur ? -0.05 : -0.32, d = ray / Math.sin(0.42) * 0.92;
    const cam = { x: cx - Math.sin(la) * Math.cos(ta) * d, y: cy - Math.sin(ta) * d, z: cz + Math.cos(la) * Math.cos(ta) * d };
    const la4 = new Float32Array([cx - 1.4, cy + 2.0, cz + 1.4, 1]); lot.lampes = la4; if (sol) sol.lampes = la4;
    m.debut({ x: cam.x, y: cam.y, z: cam.z, lacet: la, tangage: ta, fov: 0.84, temps: 3, brume: [0.02, 0.02, 0.03], densite: 0.0001 });
    if (sol) m.dessinerLot(sol, 1); m.dessinerLot(lot, 1); m.dessinerLotVerre(lot, 1); m.fin();
    const gx = (i % o.cols) * o.c, gy = Math.floor(i / o.cols) * (o.c + 18); x2.drawImage(document.getElementById('c'), gx, gy + 18, o.c, o.c); x2.fillStyle = e ? '#ff6060' : '#e8e0c8'; x2.fillText(cle + ' · ' + g.n, gx + 4, gy + 13);
    const deb = []; if (o.quoi === 'meubles' && !mur) { if (mx[0] - mn[0] > t.l + 0.16) deb.push('l ' + (mx[0] - mn[0]).toFixed(2) + '/' + t.l); if (mx[2] - mn[2] > t.p + 0.16) deb.push('p ' + (mx[2] - mn[2]).toFixed(2) + '/' + t.p); if (mn[1] < -0.03) deb.push('sous le sol ' + mn[1].toFixed(2)); if (Math.abs(mn[0] + mx[0]) / 2 > 0.1) deb.push('décalé x'); }
    if (!isFinite(g.min[0]) || g.f.slice(0, g.n * 10).some((v, j) => j % 10 < 3 && !isFinite(v))) e = (e || '') + ' point non fini';
    infos.push([cle, g.n, deb.join(', '), e]); m.liberer(lot); if (sol) m.liberer(sol);
  }
  return { image: toile.toDataURL('image/png'), infos, gl: m.gl.getError() };
}, { c, cols, quoi: opt('quoi', 'meubles'), cles: opt('cles', ''), piece: opt('piece', 'salon'), h: Number(opt('h', 0.3)), s: Number(opt('s', opt('h', 0.3))), lacet: Number(opt('lacet', 28)), dos: args.includes('--dos'), emp: args.includes('--emp') });
await writeFile(args[0], Buffer.from(r.image.split(',')[1], 'base64'));
for (const [cle, n, deb, e] of r.infos) if (e || deb || n > 4500) console.log(`${cle} : ${n} sommets${deb ? ' · déborde : ' + deb : ''}${e ? ' · ERREUR ' + e : ''}`);
console.log(`${r.infos.length} modèles, ${r.infos.reduce((a, b) => a + b[1], 0)} sommets, erreur GL ${r.gl} → ${args[0]}`);
await nav.close();
