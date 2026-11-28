#!/usr/bin/env node
// ==========================================================================
// plan.mjs — dessine le plan bâti d'un lieu de Casse en Douce (une image par étage)
//
//   node sources/casse-en-douce/outils/plan.mjs [<lieu>…] [--svg]
//
// Images dans captures/casse-en-douce/plan-<lieu>-<étage>.png (dossier ignoré par git).
// Affiche aussi les problèmes trouvés par le contrôle du lieu (verifierLieu) et quelques nombres.
// --svg : seulement les fichiers .svg (sans navigateur).
// ==========================================================================
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chargerSim, RACINE } from './charger.mjs';

const args = process.argv.slice(2);
const SVG_SEUL = args.includes('--svg');
const { sim } = await chargerSim();
const O = sim.outils;
const ids = args.filter((a) => !a.startsWith('--'));
const lieux = ids.length ? ids : Object.keys(O.plans);
const sortie = path.join(RACINE, 'captures', 'casse-en-douce');
await mkdir(sortie, { recursive: true });

const C = 22;   // pixels par case
const COULEURS_ARETE = { 1: '#1c1c22', 2: '#39c5f0', 3: '#8a6a3a', 4: '#b0b0b8', 5: '#ff8a1c', 6: '#1f6b2a', 7: '#666', 8: '#00e0ff', 9: '#c0f', 10: '#ddd' };
const teinte = (P) => {
  if (P.type === 'mer' || P.type === 'piscine') return '#9fd3ff';
  if (P.type === 'tremie') return '#ffffff';
  if (P.type === 'escalier') return '#e9c9ff';
  if (P.ext) return P.type === 'jardin' || P.type === 'parc' ? '#cfe8bf' : '#dcdcd2';
  let h = 0;
  for (const c of P.type) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${h} 45% 86%)`;
};

const pages = [];
let erreurs = 0;
for (const id of lieux) {
  let N;
  try { N = O.lieuBati(id); } catch (e) { console.log(`✗ ${id} : ${e.message}`); erreurs++; continue; }
  const pb = O.verifierLieu(N);
  erreurs += pb.length;
  const libres = N.occ.reduce((n, o) => n + (o === 0 ? 1 : 0), 0);
  console.log(`${pb.length ? '✗' : '✓'} ${id} : ${N.W} × ${N.H} × ${N.E} étages, ${N.pieces.length} pièces, ${N.portes.length} portes, ${N.meubles.length} meubles, ${N.emps.length} emplacements, ${N.conts.length} conteneurs, ${N.cachettes.length} cachettes, ${N.lumieres.length} lumières, ${N.cameras.length} caméras, ${N.lasers.length} lasers, ${N.rondes.length} rondes, ${libres} cases libres`);
  for (const p of pb) console.log(`    - ${p}`);
  for (let e = 0; e < N.E; e++) {
    const L = [];
    L.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${N.W * C + 20}" height="${N.H * C + 40}" font-family="sans-serif">`);
    L.push(`<rect width="100%" height="100%" fill="#f4f4f0"/><text x="10" y="16" font-size="13">${id} — étage ${e}${e === N.sol ? ' (rez-de-chaussée)' : ''}</text><g transform="translate(10,26)">`);
    for (let y = 0; y < N.H; y++) for (let x = 0; x < N.W; x++) {
      const g = O.gDe(N, e, x, y), k = N.piece[g];
      if (k < 0) continue;
      L.push(`<rect x="${x * C}" y="${y * C}" width="${C}" height="${C}" fill="${teinte(N.pieces[k])}"/>`);
      if (N.res[g]) L.push(`<circle cx="${x * C + C / 2}" cy="${y * C + C / 2}" r="1.5" fill="#999"/>`);
      const lum = Math.max(N.lum[g], N.amb[g]);
      if (lum > 20) L.push(`<rect x="${x * C}" y="${y * C}" width="${C}" height="${C}" fill="#ffe14a" opacity="${(lum / 400).toFixed(2)}"/>`);
    }
    // meubles
    for (const m of N.meubles) {
      if (m.e !== e) continue;
      const haut = m.T.h >= 1.5 && !m.T.verre;
      const fill = m.T.mur ? '#d33' : m.T.b === 0 ? 'none' : m.T.b === 2 ? '#c9b89a' : haut ? '#6b5540' : '#a58a66';
      L.push(`<rect x="${(m.x0 * C).toFixed(1)}" y="${(m.y0 * C).toFixed(1)}" width="${((m.x1 - m.x0) * C).toFixed(1)}" height="${((m.y1 - m.y0) * C).toFixed(1)}" fill="${fill}" stroke="#40301c" stroke-width="0.6" opacity="0.9"><title>${m.t}</title></rect>`);
      // face avant
      const fx = [0, 1, 0, -1][m.r], fy = [-1, 0, 1, 0][m.r];
      L.push(`<line x1="${(m.x * C).toFixed(1)}" y1="${(m.y * C).toFixed(1)}" x2="${((m.x + fx * 0.35) * C).toFixed(1)}" y2="${((m.y + fy * 0.35) * C).toFixed(1)}" stroke="#fff" stroke-width="1.2"/>`);
    }
    for (const k of N.emps) if (k.e === e) L.push(`<circle cx="${(k.x * C).toFixed(1)}" cy="${(k.y * C).toFixed(1)}" r="2.6" fill="${k.g === 'R' ? '#f0f' : k.g === 'C' ? '#f7c400' : k.g === 'V' ? '#00b7ff' : k.g === 'M' ? '#e11' : '#fff36b'}" stroke="#333" stroke-width="0.5"/>`);
    for (const c of N.cachettes) if (c.e === e) L.push(`<circle cx="${(c.x * C).toFixed(1)}" cy="${(c.y * C).toFixed(1)}" r="4.5" fill="none" stroke="#7a2bd6" stroke-width="1.4"/>`);
    for (const l of N.lumieres) if (l.e === e) L.push(`<circle cx="${(l.x * C).toFixed(1)}" cy="${(l.y * C).toFixed(1)}" r="3" fill="#ffd400" stroke="#a80" stroke-width="0.6"/>`);
    for (const s of N.inters) if (s.e === e) L.push(`<rect x="${(s.x * C - 2).toFixed(1)}" y="${(s.y * C - 2).toFixed(1)}" width="4" height="4" fill="#0a0"/>`);
    // arêtes
    for (let y = 0; y < N.H; y++) for (let x = 0; x < N.W; x++) {
      const g = O.gDe(N, e, x, y);
      const cn = N.mN[g], co = N.mO[g];
      if (cn) L.push(`<line x1="${x * C}" y1="${y * C}" x2="${(x + 1) * C}" y2="${y * C}" stroke="${COULEURS_ARETE[cn]}" stroke-width="${cn === 1 ? 3 : 2.4}"/>`);
      if (co) L.push(`<line x1="${x * C}" y1="${y * C}" x2="${x * C}" y2="${(y + 1) * C}" stroke="${COULEURS_ARETE[co]}" stroke-width="${co === 1 ? 3 : 2.4}"/>`);
    }
    for (const p of N.portes) if (p.e === e) {
      const cx = p.cote === 0 ? p.x + 0.5 : p.x, cy = p.cote === 0 ? p.y : p.y + 0.5;
      L.push(`<circle cx="${cx * C}" cy="${cy * C}" r="4" fill="${p.verrou ? '#d00' : '#fff'}" stroke="#ff8a1c" stroke-width="1.6"><title>${p.genre}</title></circle>`);
    }
    for (const s of N.escaliers) {
      if (s.e !== e && s.e + 1 !== e) continue;
      const cx = (s.x + s.w / 2) * C, cy = (s.y + s.h / 2) * C, dx = [0, 1, 0, -1][s.d] * s.len * C * 0.4, dy = [-1, 0, 1, 0][s.d] * s.len * C * 0.4;
      L.push(`<line x1="${cx - dx}" y1="${cy - dy}" x2="${cx + dx}" y2="${cy + dy}" stroke="#80c" stroke-width="2.5" marker-end="url(#f)"/><circle cx="${cx + dx}" cy="${cy + dy}" r="4" fill="#80c"/>`);
    }
    for (const c of N.cameras) if (c.e === e) {
      L.push(`<path d="M${c.x * C},${c.y * C} L${(c.x + Math.cos(c.a - 0.5) * 8) * C},${(c.y + Math.sin(c.a - 0.5) * 8) * C} L${(c.x + Math.cos(c.a + 0.5) * 8) * C},${(c.y + Math.sin(c.a + 0.5) * 8) * C} Z" fill="#f00" opacity="0.13"/><circle cx="${c.x * C}" cy="${c.y * C}" r="4" fill="#f00"/>`);
    }
    for (const l of N.lasers) if (l.e === e) L.push(`<line x1="${l.x1 * C}" y1="${l.y1 * C}" x2="${l.x2 * C}" y2="${l.y2 * C}" stroke="#f02" stroke-width="1.6" stroke-dasharray="${l.motif ? '4 3' : ''}"/>`);
    N.rondes.forEach((r, i) => {
      const pts = r.map((g) => ({ e: Math.floor(g / N.n), x: (g % N.n) % N.W + 0.5, y: Math.floor((g % N.n) / N.W) + 0.5 }));
      const coul = `hsl(${i * 67 % 360} 80% 40%)`;
      pts.forEach((p, j) => { if (p.e === e) L.push(`<circle cx="${p.x * C}" cy="${p.y * C}" r="5" fill="none" stroke="${coul}" stroke-width="2"/><text x="${p.x * C + 6}" y="${p.y * C - 4}" font-size="9" fill="${coul}">${i}.${j}</text>`); });
    });
    for (const h of N.habitants) if (h.e === e) L.push(`<text x="${h.x * C - 5}" y="${h.y * C + 4}" font-size="12">😴</text>`);
    if (N.chien && N.chien.e === e) L.push(`<text x="${N.chien.x * C - 5}" y="${N.chien.y * C + 4}" font-size="12">🐕</text>`);
    for (const gr of N.grappins) {
      if (gr.e0 === e) L.push(`<text x="${gr.x0 * C - 5}" y="${gr.y0 * C + 4}" font-size="12">🪝</text>`);
      if (gr.e1 === e) L.push(`<text x="${gr.x1 * C - 5}" y="${gr.y1 * C + 4}" font-size="12">⚓</text>`);
    }
    const X = N.extraction;
    if (X.e === e) L.push(`<rect x="${X.x0 * C}" y="${X.y0 * C}" width="${(X.x1 - X.x0) * C}" height="${(X.y1 - X.y0) * C}" fill="none" stroke="#0a0" stroke-width="2" stroke-dasharray="5 3"/>`);
    for (const P of N.pieces) if (P.e === e && P.type !== 'tremie' && P.cases.length) {
      L.push(`<text x="${((P.x0 + P.x1 + 1) / 2) * C}" y="${((P.y0 + P.y1 + 1) / 2) * C}" font-size="9" text-anchor="middle" fill="#124" opacity="0.85">${P.id}</text>`);
    }
    L.push('</g></svg>');
    const svg = L.join('\n');
    const nom = `plan-${id}-${e}`;
    await writeFile(path.join(sortie, `${nom}.svg`), svg, 'utf8');
    pages.push({ nom, svg, w: N.W * C + 20, h: N.H * C + 40 });
  }
}

if (!SVG_SEUL && pages.length) {
  const { chromium } = await import('playwright');
  const nav = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'msedge' });
  for (const p of pages) {
    const page = await nav.newPage({ viewport: { width: p.w, height: p.h } });
    await page.setContent(`<body style="margin:0">${p.svg}</body>`);
    await page.screenshot({ path: path.join(sortie, `${p.nom}.png`) });
    await page.close();
  }
  await nav.close();
  console.log(`${pages.length} image(s) dans captures/casse-en-douce/`);
}
process.exit(erreurs ? 1 : 0);
