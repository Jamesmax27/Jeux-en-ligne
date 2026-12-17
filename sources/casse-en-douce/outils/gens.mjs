#!/usr/bin/env node
// ==========================================================================
// gens.mjs — planche-contact des personnages (poses et costumes), pour les juger hors du jeu.
//   node sources/casse-en-douce/outils/gens.mjs <sortie.png> [--c 320] [--cols 6] [--lacet 25] [--seul 0,3,5] [--tete] [--t 1.2]
// ==========================================================================
import { writeFile } from 'node:fs/promises';
import { ouvrirPage } from './charger.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const c = Number(opt('c', 320)), cols = Number(opt('cols', 6));
const { nav, page } = await ouvrirPage(c, c);
const r = await page.evaluate(async (o) => {
  const m = window.CED_GL.creer(document.getElementById('c'), { capture: true, qualite: 2 }); m.taille(o.c, o.c, 1);
  const G = window.CED_PERSONNAGES.creer(m), J = [0.95, 0.75, 0.15], B = [0.2, 0.75, 0.95], R = [0.95, 0.35, 0.55], V = [0.45, 0.9, 0.4];
  const P = [
    ['voleur', { type: 'voleur', teinte: J, v: 0 }], ['marche', { type: 'voleur', teinte: B, v: 1, marche: 1.2, vit: 0.6, torche: true, sac: 0.3 }], ['accroupi', { type: 'voleur', teinte: R, v: 2, accroupi: 1, marche: 0.9, vit: 0.5, sac: 0.8 }],
    ['course', { type: 'voleur', teinte: V, v: 3, marche: 1.5, vit: 1, sac: 1 }], ['porte', { type: 'voleur', teinte: J, v: 4, porte: true }], ['attrapé', { type: 'voleur', teinte: B, v: 0, attrape: true }],
    ['garde', { type: 'garde', v: 0, torche: true }], ['garde marche', { type: 'garde', v: 1, torche: true, marche: 1.4, vit: 0.6 }], ['garde court', { type: 'garde', v: 2, torche: true, marche: 4.4, vit: 1 }],
    ['habitant', { type: 'habitant', v: 0, teinte: [0.45, 0.6, 0.8], cheveux: [0.3, 0.2, 0.12] }], ['habitante', { type: 'habitant', v: 1, teinte: [0.75, 0.5, 0.6], cheveux: [0.75, 0.6, 0.3], marche: 1.3, vit: 0.6 }], ['panique', { type: 'habitant', v: 3, teinte: [0.5, 0.65, 0.5], cheveux: [0.15, 0.12, 0.1], panique: true }],
    ['dort', { d: 1, v: 0, teinte: [0.45, 0.6, 0.8], cheveux: [0.3, 0.2, 0.12] }], ['réveillé', { d: 2, v: 1, teinte: [0.75, 0.5, 0.6], cheveux: [0.75, 0.6, 0.3] }], ['chien', { c: 1 }], ['chien couché', { c: 2 }],
    ['degarni', { type: 'habitant', v: 2, teinte: [0.5, 0.6, 0.5], cheveux: [0.7, 0.7, 0.68] }], ['queue', { type: 'habitant', v: 4, teinte: [0.7, 0.6, 0.4], cheveux: [0.5, 0.22, 0.12] }],
  ].filter((q, i) => !o.seul.length || o.seul.includes(i));
  const toile = document.createElement('canvas'), lg = Math.ceil(P.length / o.cols); toile.width = o.c * o.cols; toile.height = (o.c + 18) * lg; const x2 = toile.getContext('2d'); x2.fillStyle = '#15151a'; x2.fillRect(0, 0, toile.width, toile.height); x2.font = '13px sans-serif';
  const f = m.geo(); f.lumiere = (x, y, z, nx, ny, nz, L) => { L[0] = L[1] = 0.2; L[2] = 0.24; L[3] = 0.9; }; f.placer(0, 0, 0, 0); f.couleur(0.42, 0.42, 0.45); f.boite(0, -0.02, 0, 12, 0.04, 12, 4, 0); const sol = m.lot(f), infos = [];
  for (let i = 0; i < P.length; i++) {
    const [nom, q] = P[i], lampes = new Float32Array([-1.2, 2.4, 1.6, 1]), lum = { amb: [0.2, 0.21, 0.25], lampes, niv: 0.6, lampe: 1 }, t = o.t, a = Math.PI / 2, la = -o.lacet * Math.PI / 180; sol.lampes = lampes;
    const bas = q.d || q.c === 2, hc = o.tete ? (q.attrape ? 1.15 : q.accroupi ? 1.15 : 1.64) : bas ? 0.15 : q.c ? 0.4 : 0.88, d = o.tete ? 0.95 : bas ? 2.1 : q.c ? 1.9 : 2.55, ta = bas ? -0.6 : -0.08;
    m.debut({ x: -Math.sin(la) * Math.cos(ta) * d, y: hc - Math.sin(ta) * d, z: Math.cos(la) * Math.cos(ta) * d, lacet: la, tangage: ta, fov: 0.84, temps: t, brume: [0.02, 0.02, 0.03], densite: 0.0001 });
    G.debut(); if (q.d === 1) G.dormeur(0, 0, 0, a, { ...q, t }, lum); else if (q.d === 2) G.reveille(0, 0, 0, a, { ...q, t }, lum); else if (q.c) G.chien(0, 0, 0, a, q.c === 1, t, lum); else G.corps(0, 0, 0, a, { ...q, t }, lum);
    m.dessinerLot(sol, 1); let n = 0; for (const e of G.liste) { m.maille(e.lot, e.m, e.o); n += e.lot.n0; } m.fin();
    const gx = (i % o.cols) * o.c, gy = Math.floor(i / o.cols) * (o.c + 18); x2.drawImage(document.getElementById('c'), gx, gy + 18, o.c, o.c); x2.fillStyle = '#e8e0c8'; x2.fillText(nom + ' · ' + n + ' · ' + G.liste.length, gx + 4, gy + 13); infos.push(nom + ' ' + n);
  }
  return { image: toile.toDataURL('image/png'), infos, total: G.sommets(), gl: m.gl.getError() };
}, { c, cols, lacet: Number(opt('lacet', 25)), seul: opt('seul', '').split(',').filter(Boolean).map(Number), tete: args.includes('--tete'), t: Number(opt('t', 1.2)) });
await writeFile(args[0], Buffer.from(r.image.split(',')[1], 'base64'));
console.log(r.infos.join(' · ') + `\ntotal ${r.total} sommets, erreur GL ${r.gl} → ${args[0]}`);
await nav.close();
