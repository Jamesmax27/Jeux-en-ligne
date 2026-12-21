#!/usr/bin/env node
// Robots en Kit : outil d'équilibre et de contrôle des ateliers (à la main, rien de bloquant).
//   node sources/robots-en-kit/outils/sim.mjs carte [n]          un atelier dessiné en lettres et ses contrôles
//                                                                 (sans n : tous, contrôles seulement)
//   node sources/robots-en-kit/outils/sim.mjs modes              modes en ligne : victoires par place, commandes, charges
//   node sources/robots-en-kit/outils/sim.mjs niveaux [N] [3,7]  carrière : victoires d'un robot de force 2, 3 et 5 à la
//                                                                 place du joueur (N graines par niveau, 100 par défaut)
//   node sources/robots-en-kit/outils/sim.mjs vitesse            durée d'un tick à 2, 4 et 8 mécaniciens
//   node sources/robots-en-kit/outils/sim.mjs apercus            graines et instants des images du jeu
//   node sources/robots-en-kit/outils/sim.mjs chasse [N] [3,7]   3e étoile : un joueur imité qui ne fait que bousculer les
//                                                                 porteurs adverses (N graines, 50 par défaut) ; charges des
//                                                                 robots adverses contre un robot moyen à la place du joueur
//   node sources/robots-en-kit/outils/sim.mjs equite <mode> [N] [niveau]  première manche de chaque atelier : points et
//                                                                 premières places par équipe (N graines par atelier, 30)
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..', '..', '..');
const fen = {};
new Function('window', 'self', 'globalThis', readFileSync(path.join(RACINE, 'public', 'temps-reel', 'moteur.js'), 'utf8'))(fen, fen, fen);
const TR = fen.JEL_TR;
const dossier = path.join(ICI, '..', 'sim');
const texte = readdirSync(dossier).filter((f) => f.endsWith('.js')).sort().map((f) => readFileSync(path.join(dossier, f), 'utf8')).join('\n');
const sim = new Function('window', `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = sim.outils;

function jouer(graine, config, max = 40000) {
  const s = new TR.Simulation(sim, graine, config);
  while (!s.resultat && s.k() < max) s.avancer([]);
  return s;
}
const quoi = process.argv[2] || 'modes';

// Un état prêt à jouer sur l'atelier ca, pour un mode (tous les camps : de vrais joueurs immobiles).
export function atelier(ca, mode) {
  const n = sim.modes[mode].equipes.length;
  const s = new TR.Simulation(sim, 77, { mode, carte: O.CARTES[ca], camps: n, ctl: new Array(n).fill(0) });
  return s;
}

// Contrôles d'un atelier (renvoie une liste de fautes) et, sur demande, son dessin en lettres.
export function controlerAtelier(ca, dessin) {
  const fautes = [];
  const FORMES = O.FORMES[ca];
  for (const f of FORMES) {
    if (f[0] === 'r') {
      const nb = f.length - 5, long = Math.max(f[3], f[4]);
      if (long % nb) fautes.push(`étagère ${JSON.stringify(f)} : ${long} ne se partage pas en ${nb} bacs`);
      if (f[2] === 0 && f[4] > f[3] && f.slice(5).join() !== f.slice(5).reverse().join()) fautes.push(`étagère ${JSON.stringify(f)} sur l'axe, en travers`);
      if (f[1] === f[2] && (f[3] !== f[4] || nb > 1)) fautes.push(`étagère ${JSON.stringify(f)} sur la diagonale, pas carrée`);
      if (f[2] > f[1] || f[2] < 0) fautes.push(`élément hors du huitième 0 ≤ y ≤ x : ${JSON.stringify(f)}`);
    }
  }
  for (const mode of ['chacun8', 'chacun4', 'duel', 'equipes', 'duos']) {
    const s = atelier(ca, mode), e = s.etat, A = O.carte(e);
    // Sortes présentes, bacs symétriques (chaque image d'un bac est un bac de la même sorte).
    const sortes = new Set();
    const cle = (x, y, a, b) => `${x},${y},${a},${b}`;
    const bacs = new Map();
    for (let i = 0; i < A.kb.length; i += 5) { sortes.add(A.kb[i + 4]); bacs.set(cle(A.kb[i], A.kb[i + 1], A.kb[i + 2], A.kb[i + 3]), A.kb[i + 4]); }
    if (sortes.size !== O.SORTES) fautes.push(`${mode} : ${sortes.size} sortes de pièces sur ${O.SORTES}`);
    for (let i = 0; i < A.kb.length; i += 5) {
      for (let sy = 0; sy < 8; sy++) {
        const q = O.image(sy, A.kb[i], A.kb[i + 1]), sw = sy === 1 || sy === 2 || sy === 5 || sy === 6;
        const k2 = cle(q[0], q[1], sw ? A.kb[i + 3] : A.kb[i + 2], sw ? A.kb[i + 2] : A.kb[i + 3]);
        if (bacs.get(k2) !== A.kb[i + 4]) { fautes.push(`${mode} : bac (${A.kb[i]}, ${A.kb[i + 1]}) sans image ${sy} de même sorte`); break; }
      }
    }
    // Obstacles qui se touchent ou passages trop étroits pour un mécanicien.
    const ob = A.ob, bt = [];
    for (let i = 0; i < ob.length; i += 6) bt.push(ob.slice(i, i + 6));
    const ecart = (p, q) => {
      if (p[0] === 1 && q[0] === 1) return Math.hypot(p[1] - q[1], p[2] - q[2]) - p[3] - q[3];
      if (p[0] === 1 || q[0] === 1) {
        const [c, b] = p[0] === 1 ? [p, q] : [q, p];
        const dx = Math.max(0, Math.abs(c[1] - b[1]) - b[3]), dy = Math.max(0, Math.abs(c[2] - b[2]) - b[4]);
        return Math.hypot(dx, dy) - c[3];
      }
      const dx = Math.max(0, Math.abs(p[1] - q[1]) - p[3] - q[3]), dy = Math.max(0, Math.abs(p[2] - q[2]) - p[4] - q[4]);
      return Math.hypot(dx, dy);
    };
    for (let i = 0; i < bt.length; i++) for (let j = i + 1; j < bt.length; j++) {
      const g = ecart(bt[i], bt[j]);
      if (g > 0.5 && g < 2 * O.PR + 20) fautes.push(`${mode} : passage de ${Math.round(g)} entre ${O.OBJETS[bt[i][5]]} (${bt[i][1]}, ${bt[i][2]}) et ${O.OBJETS[bt[j][5]]} (${bt[j][1]}, ${bt[j][2]})`);
    }
    // Les murs : un passage le long d'un mur doit laisser passer, ou être fermé.
    for (const b of bt) {
      const ext = b[0] === 1 ? [b[1] + b[3], b[2] + b[3]] : [Math.abs(b[1]) + b[3], Math.abs(b[2]) + b[4]];
      for (const v of [Math.max(Math.abs(b[1]) + (b[0] === 1 ? b[3] : b[3]), 0), Math.abs(b[2]) + (b[0] === 1 ? b[3] : b[4])]) {
        const g = O.HS - v;
        if (g > 0 && g < 2 * O.PR + 20 && b[5] !== 1) fautes.push(`${mode} : ${Math.round(g)} entre ${O.OBJETS[b[5]]} (${b[1]}, ${b[2]}) et le mur`);
      }
      void ext;
    }
    // Départs libres, et chaque pièce atteignable depuis chaque départ, à la même distance pour chaque équipe.
    const table = [];
    for (let c = 0; c < e.nc; c++) {
      if (!O.libre(e, e.px[c], e.py[c], O.PR)) fautes.push(`${mode} : départ ${c} pas libre`);
      O.grille(e);
      O.carteDistances(e, c);
      const ligne = [];
      for (let so = 0; so < O.SORTES; so++) {
        let m = -1;
        for (let i = 0; i < A.kb.length; i += 5) if (A.kb[i + 4] === so) for (let j = 0; j < A.ak[i / 5].length; j += 3) { const d = O.DR[A.ak[i / 5][j + 2]]; if (d >= 0 && (m < 0 || d < m)) m = d; }
        ligne.push(m);
        if (m < 0) fautes.push(`${mode} : la pièce ${O.PIECES[so]} est hors d'atteinte du mécanicien ${c}`);
      }
      // Distance au propre établi.
      let mb = -1;
      const l = A.ab[e.eq[c]];
      for (let j = 0; j < l.length; j += 3) { const d = O.DR[l[j + 2]]; if (d >= 0 && (mb < 0 || d < mb)) mb = d; }
      if (mb < 0) fautes.push(`${mode} : établi hors d'atteinte du mécanicien ${c}`);
      table.push({ c, t: e.eq[c], j: e.sd[c], ligne, mb });
      for (let i = 0; i < A.kb.length; i += 5) if (!A.ak[i / 5].length) fautes.push(`${mode} : bac (${A.kb[i]}, ${A.kb[i + 1]}) sans accès`);
    }
    // Même distance à chaque sorte pour les mécaniciens de même rang dans leur équipe.
    const parRang = {};
    for (const r of table) (parRang[r.j] = parRang[r.j] || []).push(r);
    for (const j in parRang) {
      const l = parRang[j], ref = l[0];
      for (const r of l) if (r.ligne.join() !== ref.ligne.join()) fautes.push(`${mode} : distances inégales, mécanicien ${ref.c} [${ref.ligne}] et ${r.c} [${r.ligne}]`);
    }
    if (dessin && mode === 'chacun8') {
      const pas = 300, n = Math.ceil(2 * O.HS / pas);
      const lignes = [];
      for (let j = 0; j < n; j++) {
        let l = '';
        for (let i = 0; i < n; i++) {
          const x = -O.HS + i * pas + pas / 2, y = -O.HS + j * pas + pas / 2;
          let ch = '.';
          if (!O.libre(e, Math.round(x), Math.round(y), 1)) {
            ch = '#';
            for (let k = 0; k < A.kb.length; k += 5) if (Math.abs(x - A.kb[k]) <= A.kb[k + 2] && Math.abs(y - A.kb[k + 1]) <= A.kb[k + 3]) ch = String(A.kb[k + 4]);
            for (let k = 0; k < A.bt.length; k += 7) if (Math.abs(x - A.bt[k]) <= A.bt[k + 2] && Math.abs(y - A.bt[k + 1]) <= A.bt[k + 3]) ch = 'E';
          } else if (!O.libre(e, Math.round(x), Math.round(y), O.PR)) ch = ' ';
          for (let c = 0; c < e.nc; c++) if (Math.abs(x - e.px[c]) < pas / 2 && Math.abs(y - e.py[c]) < pas / 2) ch = 'o';
          l += ch;
        }
        lignes.push(l);
      }
      console.log(lignes.join('\n'));
      console.log('distances (cases) de chaque départ à chaque sorte :');
      for (const r of table) console.log(`  ${r.c} (équipe ${r.t}) : ${r.ligne.join(' ')} · établi ${r.mb}`);
    }
  }
  return [...new Set(fautes)];
}

if (quoi === 'carte') {
  const n = process.argv[3];
  const liste = n !== undefined ? [Number(n)] : O.CARTES.map((_, i) => i);
  for (const ca of liste) {
    const f = controlerAtelier(ca, n !== undefined);
    console.log(`${O.CARTES[ca]} : ${f.length ? f.length + ' faute(s)\n  ' + f.slice(0, 30).join('\n  ') : 'bon'}`);
  }
} else if (quoi === 'modes') {
  const N = Number(process.argv[3]) || 30;
  for (const mode of O.MODES) {
    const n = sim.modes[mode].equipes.length, nt = Math.max(...sim.modes[mode].equipes) + 1, gains = new Array(nt).fill(0);
    let nuls = 0, reussies = 0, ratees = 0, charges = 0, chocs = 0, tombees = 0, ticks = 0, points = 0;
    for (let g = 1; g <= N; g++) {
      const config = TR.configMode(sim, { mode, niveau: 2 }, 0, g * 7919);
      config.ctl = config.ctl.map(() => 2);
      const s = jouer(g * 7919, config), e = s.etat;
      if (s.resultat.gagnant < 0) nuls++; else gains[s.resultat.gagnant]++;
      for (let t = 0; t < nt; t++) { reussies += e.nok[t]; ratees += e.nko[t]; points += e.tt[t]; }
      for (let c = 0; c < e.nc; c++) { charges += e.nb[c]; chocs += e.nh[c]; tombees += e.nf[c]; }
      ticks += s.k();
    }
    const pm = (x) => (x / N / 3).toFixed(1), pe = (x) => (x / N / 3 / nt).toFixed(1);
    console.log(`${mode.padEnd(8)} victoires ${gains.join('/')} nuls ${nuls} · par équipe et par manche : commandes réussies ${pe(reussies)}, ratées ${pe(ratees)}, points ${pe(points)} · par manche : charges ${pm(charges)}, coups ${pm(chocs)}, pièces tombées ${pm(tombees)} · partie ${(ticks / N / 20).toFixed(0)} s`);
  }
  // Duels : fort contre faible.
  for (const [a, b] of [[3, 1], [3, 2], [2, 1]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = jouer((i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    console.log(`duel force ${O.FORCE_CTL[a]} contre ${O.FORCE_CTL[b]} : ${g} / 60`);
  }
} else if (quoi === 'niveaux') {
  const N = Number(process.argv[3]) || 100;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  const centile = (l, p) => { const t = l.slice().sort((x, y) => x - y); return t[Math.min(t.length - 1, Math.floor(t.length * p))]; };
  for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1], ligne = [];
    let detail = '';
    for (const f of [1, 2, 3]) {
      let gagnes = 0, e2 = 0, e3 = 0;
      const reussies = [], tombees = [];
      for (let g = 1; g <= N; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? f : 1));
        const s = jouer(g * 104729 + niv, { niv, camps: L.n, ctl }), e = s.etat;
        if (s.resultat.gagnant === e.eq[0]) gagnes++;
        if (e.nok[e.eq[0]] >= L.a) e2++;
        if (L.p ? e.np[0] >= L.p && !e.nmv[0] : e.nf[0] >= L.b) e3++;
        reussies.push(e.nok[e.eq[0]]); tombees.push(e.nf[0]);
      }
      ligne.push(`f${O.FORCE_CTL[f]} ${String(Math.round(gagnes * 100 / N)).padStart(3)} % ★2 ${String(Math.round(e2 * 100 / N)).padStart(3)} % ★3 ${String(Math.round(e3 * 100 / N)).padStart(3)} %`);
      if (f === 2) detail = `  [f3 commandes ${centile(reussies, 0.4)}-${centile(reussies, 0.6)}, pièces fait tomber ${centile(tombees, 0.4)}-${centile(tombees, 0.6)}]`;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n} mécaniciens${L.eq ? ' en équipes' : ''}, ${O.CARTES[L.ca]}, a ${L.a} ${L.p ? 'p ' + L.p : 'b ' + L.b}) : ${ligne.join(' · ')}${detail}`);
  }
} else if (quoi === 'vitesse') {
  for (const mode of ['duel', 'chacun4', 'chacun8']) {
    const config = TR.configMode(sim, { mode, niveau: 3 }, 0, 99);
    config.ctl = config.ctl.map(() => 3);
    const s = new TR.Simulation(sim, 99, config);
    while (s.etat.ph !== 1) s.avancer([]);
    const t0 = process.hrtime.bigint();
    let n = 0;
    while (s.etat.ph === 1 && n < 900) { s.avancer([]); n++; }
    const us = Number(process.hrtime.bigint() - t0) / 1000 / n;
    console.log(`${mode} : ${us.toFixed(0)} µs par tick (${n} ticks)`);
  }
} else if (quoi === 'apercus') {
  // Pour chaque image du jeu : la graine et l'instant de la partie (robots de force 3) où il se passe quelque chose.
  for (const [mode, niv] of [['chacun8', 2], ['equipes', 2], ['chacun8', 3]]) {
    for (let g = 1; g <= 6; g++) {
      const config = TR.configMode(sim, { mode, niveau: niv }, 0, g * 31);
      config.ctl = config.ctl.map(() => niv);
      const s = new TR.Simulation(sim, g * 31, config), e = s.etat;
      let vu = '';
      while (s.k() < 1200) {
        s.avancer([]);
        if (e.ph !== 1) continue;
        const portees = e.pk.slice(0, e.nc).filter((x) => x >= 0).length, sol = e.sk.filter((x) => x >= 0).length;
        if (!vu && portees >= 4 && e.bn[e.eq[0]] >= 2) vu = `tick ${s.k()} : ${portees} pièces portées, ${sol} au sol, établi 0 : ${e.bn[e.eq[0]]}/${e.cn[e.eq[0]]}`;
      }
      console.log(`${mode} graine ${g * 31} : ${vu || 'rien'}`);
    }
  }
} else if (quoi === 'chasse') {
  // Le mécanicien 0 est un vrai joueur imité qui ignore la commande : il court vers le porteur adverse le plus
  // proche (plus court chemin sur la grille des robots) et charge à moins de 1,1 m. Il mesure si la 3e étoile
  // (b : pièces que tu fais tomber) est à la portée d'un joueur qui la cherche.
  const N = Number(process.argv[3]) || 50;
  const filtre = process.argv[4] ? process.argv[4].split(',').map(Number) : null;
  const med = (l) => l.slice().sort((x, y) => x - y)[Math.floor(l.length / 2)];
  const VOISINS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const chasseur = (e, seq) => {
    const k = e.k + 1, c = 0, out = [];
    if (e.ph !== 1 || O.enCulbute(e, c, k)) return out;
    let b = -1, best = Infinity, b2 = -1, best2 = Infinity;
    for (let q = 0; q < e.nc; q++) {
      if (!e.ac[q] || e.eq[q] === e.eq[c]) continue;
      const dx = e.px[q] - e.px[c], dy = e.py[q] - e.py[c], d2 = dx * dx + dy * dy;
      if (e.pk[q] >= 0 && !O.enCulbute(e, q, k) && d2 < best) { best = d2; b = q; }
      if (d2 < best2) { best2 = d2; b2 = q; }
    }
    if (b < 0) b = b2;
    if (b < 0) return out;
    const dx = e.px[b] + e.vx[b] * 2 - e.px[c], dy = e.py[b] + e.vy[b] * 2 - e.py[c], d = Math.hypot(dx, dy) || 1;
    let jx = dx / d, jy = dy / d;
    if (d >= 1500) {
      const n = O.grille(e).n;
      O.carteDistances(e, b);
      const ci = O.caseDe(e, n, e.px[c]), cj = O.caseDe(e, n, e.py[c]);
      let bi = ci, bj = cj, bd = O.DR[cj * n + ci] < 0 ? 1e9 : O.DR[cj * n + ci];
      for (const [ox, oy] of VOISINS) {
        const i = ci + ox, j = cj + oy;
        if (i < 0 || j < 0 || i >= n || j >= n) continue;
        const v = O.DR[j * n + i];
        if (v >= 0 && v < bd) { bd = v; bi = i; bj = j; }
      }
      if (bi !== ci || bj !== cj) {
        const wx = O.centreCase(e, bi) - e.px[c], wy = O.centreCase(e, bj) - e.py[c], wl = Math.hypot(wx, wy) || 1;
        jx = wx / wl; jy = wy / wl;
      }
    }
    out.push([c, seq, 1, Math.trunc(jx * 20) * 5, Math.trunc(jy * 20) * 5]);
    if (d < 1100 && e.pk[b] >= 0 && k >= e.cr[c] && e.pk[c] < 0 && !O.enCharge(e, c, k)) out.push([c, seq + 1, 2]);
    return out;
  };
  for (let niv = 3; niv <= O.NIVEAUX.length; niv++) {
    if (filtre && !filtre.includes(niv)) continue;
    const L = O.NIVEAUX[niv - 1];
    const tombees = [];
    let atteint = 0, chargesRobots = 0, bouscule = 0, culbute = 0, coups = 0;
    for (let g = 1; g <= N; g++) {
      // Le chasseur.
      const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 0 : 1));
      const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl }), e = s.etat;
      let seq = 0;
      while (!s.resultat && s.k() < 40000) { seq += 2; s.avancer(chasseur(e, seq)); }
      tombees.push(e.nf[0]);
      if (e.nf[0] >= L.b) atteint++;
      // Un robot moyen à la place du joueur : les robots adverses le chargent-ils ?
      const s2 = new TR.Simulation(sim, g * 104729 + niv, { niv, camps: L.n, ctl: ctl.map((x, c) => (c === 0 ? 2 : 1)) }), e2 = s2.etat;
      let vu = 0, n0 = 0;
      while (!s2.resultat && s2.k() < 40000) {
        s2.avancer([]);
        for (const v of e2.ev) {
          if (v[0] <= vu) continue;
          vu = v[0];
          if ((v[2] === O.EV.CHOC && v[4] === 0) || (v[2] === O.EV.DOUBLE && (v[3] === 0 || v[4] === 0))) n0++;
        }
      }
      for (let q = 1; q < e2.nc; q++) if (e2.eq[q] !== e2.eq[0]) chargesRobots += e2.nb[q];
      if (e2.nl[0] > 0) bouscule++;
      if (n0 > 0) culbute++;
      coups += n0;
    }
    console.log(`niveau ${String(niv).padStart(2)} (${L.n} mécaniciens${L.eq ? ' en équipes' : ''}, ${O.CARTES[L.ca]}, b ${L.b ?? '-'}) : le chasseur fait tomber ${med(tombees)} pièces (médiane, ${Math.max(...tombees)} au plus), b atteint ${Math.round(atteint * 100 / N)} % · contre un robot moyen, charges des robots adverses ${(chargesRobots / N).toFixed(2)} par partie, joueur bousculé (culbute) dans ${Math.round(culbute * 100 / N)} % des parties (${(coups / N).toFixed(2)} fois par partie), pièce perdue dans ${Math.round(bouscule * 100 / N)} %`);
  }
} else if (quoi === 'equite') {
  // Première manche de chaque atelier entre robots de même force : points moyens et premières places par équipe
  // (égalité parfaite avec la première : comptée pour personne).
  const mode = process.argv[3] || 'duos', N = Number(process.argv[4]) || 30, niv = Number(process.argv[5]) || 2;
  const nt = Math.max(...sim.modes[mode].equipes) + 1;
  const tot = new Array(nt).fill(0), premiers = new Array(nt).fill(0);
  for (let ca = 0; ca < O.CARTES.length; ca++) {
    const pts = new Array(nt).fill(0), gag = new Array(nt).fill(0);
    for (let g = 1; g <= N; g++) {
      const graine = g * 977 + ca * 13;
      const config = TR.configMode(sim, { mode, niveau: niv }, 0, graine);
      config.ctl = config.ctl.map(() => niv);
      config.carte = O.CARTES[ca];
      const s = new TR.Simulation(sim, graine, config), e = s.etat;
      while (s.k() < 3000 && e.ph !== 2) s.avancer([]);
      let bt = -1;
      for (let t = 0; t < nt; t++) { pts[t] += e.ms[t]; if (bt < 0 || O.devantManche(e, t, bt) > 0) bt = t; }
      let egal = false;
      for (let t = 0; t < nt; t++) if (t !== bt && O.devantManche(e, t, bt) === 0) egal = true;
      if (!egal) gag[bt]++;
    }
    for (let t = 0; t < nt; t++) { tot[t] += pts[t]; premiers[t] += gag[t]; }
    console.log(`${O.CARTES[ca].padEnd(10)} points moyens ${pts.map((p) => (p / N).toFixed(1)).join(' / ')} · premières places ${gag.join(' / ')}`);
  }
  console.log(`${mode} (${O.CARTES.length * N} manches) : points moyens ${tot.map((p) => (p / N / O.CARTES.length).toFixed(1)).join(' / ')} · premières places ${premiers.join(' / ')}`);
}
