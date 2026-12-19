// Arène du Vide — le décor sans collision ne gêne-t-il personne ? Le décor de chaque arène est bâti dans le
// navigateur (mode test), puis chaque triangle est échantillonné (tous les 0,25 m) et comparé à des sondes :
//   · colonne de chaque point de navigation (pilote debout et qui saute ; plus haute en gravité faible) ;
//   · trajectoire de chaque tremplin (corps du pilote en vol) ;
//   · sorties des portails, points d'apparition, bonus.
// Le décor collé aux murs (0,3 m au plus) n'entre pas dans ces sondes, étroites au centre du pilote.
// node sources/arene-du-vide/outils/controle-decor.mjs [arène…]     (code 1 si une sonde est touchée)
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { RACINE, chargerSim } from './charger.mjs';

const args = process.argv.slice(2);
const sim = await chargerSim(), O = sim.outils, R = O.R;
const ids = args.filter((a) => !a.startsWith('--')).length ? args.filter((a) => !a.startsWith('--')) : O.NOMS_ARENES;

// Sondes : [x, y, z, rayon horizontal, bas, haut, nom] (bas et haut relatifs à y).
function sondes(id) {
  const A = O.arene(id), nav = O.navDe(A), l = [];
  for (const p of nav.P) {
    const faible = O.graviteEn(A, p.x, p.y + 0.9, p.z) < 1;
    l.push([p.x, p.y, p.z, 0.15, 0.12, faible ? 9 : 3.05, 'nav']);
  }
  for (const p of A.pads) {
    let px = p.x, py = p.y + 0.05, pz = p.z, wy = p.vy;
    for (let n = 0; n < 600; n++) {
      wy -= R.gravite * O.graviteEn(A, px, py + 0.9, pz) * O.TICK;
      if (wy < -R.chuteMax) wy = -R.chuteMax;
      px += p.vx * O.TICK; py += wy * O.TICK; pz += p.vz * O.TICK;
      if (n % 2 === 0) l.push([px, py, pz, 0.4, 0, 1.8, 'tremplin']);
      if (wy < 0 && py <= p.ty) break;
    }
  }
  for (const t of A.teles) l.push([t.dx, t.dy, t.dz, 0.5, 0.1, 2.2, 'portail']);
  for (const a of A.app) l.push([a.x, a.y, a.z, 0.5, 0.1, 2.2, 'apparition']);
  for (const o of A.obj) l.push([o.x, o.y, o.z, 0.5, 0.2, 1.6, 'bonus']);
  for (const d of A.drap) l.push([d.x, d.y, d.z, 0.5, 0.15, 2.2, 'drapeau']);
  return l;
}

const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await (await nav.newContext({ viewport: { width: 640, height: 360 } })).newPage();
const erreurs = [];
page.on('pageerror', (e) => erreurs.push(e.message));
await page.addInitScript(() => { window.JEL_DEBUG = 1; });
await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
await page.waitForTimeout(600);

let fautes = 0;
for (const id of ids) {
  const B = O.arene(id).S.filter((s) => !s.r).map((s) => [s.x0, s.y0, s.z0, s.x1, s.y1, s.z1]);
  const res = await page.evaluate(({ id, S, B }) => {
    const d = window.ADV_TEST && window.ADV_TEST.decor(id);
    if (!d) return null;
    const grille = new Map();
    S.forEach((s, k) => {
      for (let i = Math.floor(s[0] - s[3]); i <= Math.floor(s[0] + s[3]); i++) for (let j = Math.floor(s[2] - s[3]); j <= Math.floor(s[2] + s[3]); j++) {
        const c = i + ',' + j;
        if (!grille.has(c)) grille.set(c, []);
        grille.get(c).push(k);
      }
    });
    const P = d.pos, I = d.idx, touchees = new Map();
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ax = P[a], ay = P[a + 1], az = P[a + 2], bx = P[b], by = P[b + 1], bz = P[b + 2], cx = P[c], cy = P[c + 1], cz = P[c + 2];
      const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz);
      const y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
      const cands = new Set();
      for (let i = Math.floor(x0); i <= Math.floor(x1); i++) for (let j = Math.floor(z0); j <= Math.floor(z1); j++) {
        const l = grille.get(i + ',' + j);
        if (l) for (const k of l) { const s = S[k]; if (y1 > s[1] + s[4] && y0 < s[1] + s[5]) cands.add(k); }
      }
      if (!cands.size) continue;
      const L = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
      const n = Math.max(1, Math.ceil(L / 0.25));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
        const u = i / n, v = j / n;
        const x = ax + (bx - ax) * u + (cx - ax) * v, y = ay + (by - ay) * u + (cy - ay) * v, z = az + (bz - az) * u + (cz - az) * v;
        for (const k of cands) {
          const s = S[k];
          if (touchees.has(k) || !(Math.abs(x - s[0]) < s[3] && Math.abs(z - s[2]) < s[3] && y > s[1] + s[4] && y < s[1] + s[5])) continue;
          // décor plaqué sur un solide (à 6 cm au plus) : il ne gêne pas plus que le solide lui-même
          if (B.some((q) => x > q[0] - 0.06 && x < q[3] + 0.06 && y > q[1] - 0.06 && y < q[4] + 0.06 && z > q[2] - 0.06 && z < q[5] + 0.06)) continue;
          touchees.set(k, [x, y, z].map((q) => Math.round(q * 100) / 100));
        }
      }
    }
    return { triangles: d.triangles, total: window.ADV_TEST.triangles(id), touchees: [...touchees].map(([k, p]) => ({ sonde: S[k].map((q) => (typeof q === 'number' ? Math.round(q * 100) / 100 : q)), point: p })) };
  }, { id, S: sondes(id), B });
  if (!res) { console.log(id + ' : pas de rendu (WebGL2 absent ?)'); fautes++; continue; }
  console.log(`${id} : décor ${res.triangles} triangles, maillage fixe ${res.total} triangles, sondes touchées ${res.touchees.length}`);
  for (const t of res.touchees.slice(0, 25)) console.log(`   ${t.sonde[6]} (${t.sonde.slice(0, 3).join(', ')}) ← décor en (${t.point.join(', ')})`);
  if (res.touchees.length > 25) console.log(`   … et ${res.touchees.length - 25} autres`);
  fautes += res.touchees.length;
}
if (erreurs.length) { console.log('erreurs de la page :', erreurs.slice(0, 5).join(' | ')); fautes++; }
await nav.close();
console.log(fautes ? 'Décor : à corriger' : 'Décor : rien ne gêne les pilotes');
process.exit(fautes ? 1 : 0);
