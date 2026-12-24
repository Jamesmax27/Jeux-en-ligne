#!/usr/bin/env node
// =============================================================================================
// Arène du Vide — essai maison du jalon 1 : des parties de 8 appareils relayées par le vrai Worker local
// (wrangler dev), avec le client du jeu tel qu'il joue : chaque appareil déplace SON corps sans attendre
// (O.mouvoir, 60 images par seconde, sauts et doubles sauts), envoie sa position toutes les 50 ms (comme le jeu
// depuis la version 2 ; --envoi 100 : comme la version 1) et
// tire au rayon sur ce qu'il voit, ordres groupés par le code du lanceur (creerLot : départ immédiat, puis un
// message par lotMs au plus, annoncé par le Duel ; --ancien : comme avant le 23 décembre 2026, 100 ms d'attente).
// Une partie par latence (0, 150, 400 ms, gigue de 40 %), en même temps.
//
// Contrôles : 8 vrais joueurs réunis ; aucune connexion fermée (débit : DEBIT_MAX du Duel) ; mêmes
// hachages sur les 8 appareils ; ticks à l'heure ; ordres BOUGER refusés seulement autour d'une
// réapparition (numéro de vie changé) ; part des rayons visés qui touchent (le tireur a raison).
// Mesure : délai entre un ordre donné et l'arrivée, sur le même appareil, du tick qui le contient (aller-retour,
// attente du lanceur, tick et délai d'entrée compris), pour tous les ordres et pour les tirs.
//
//   node sources/arene-du-vide/outils/essai-reseau.mjs [secondes] [--latences 0,150,400] [--appareils 8] [--cartes station,temple…] [--envoi 50] [--ancien]
//   (moins de 8 appareils : le dernier lance la partie, des robots prennent les places libres ; le serveur
//   les fait alors penser lui aussi)
//
// Outil de mise au point (jamais lancé par « Contrôle des jeux » : il démarre wrangler dev).
// =============================================================================================
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { RACINE } from './charger.mjs';

const args = process.argv.slice(2);
const DUREE = Number(args.find((a) => /^\d+$/.test(a)) || 60) * 1000;
const iL = args.indexOf('--latences');
const LATENCES = (iL >= 0 ? args[iL + 1] : '0,150,400').split(',').map(Number);
const iA = args.indexOf('--appareils');
const NB = iA >= 0 ? Math.max(2, Math.min(8, Number(args[iA + 1]) || 8)) : 8;
const iC = args.indexOf('--cartes');
const CARTES = iC >= 0 ? args[iC + 1].split(',') : ['station', 'temple', 'geante', 'epave', 'forge', 'glace'];
const iE = args.indexOf('--envoi');
const ENVOI = (iE >= 0 ? Number(args[iE + 1]) || 50 : 50) / 1000;   // s entre deux positions envoyées
const ANCIEN = args.includes('--ancien');
const PORT = 8798;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

globalThis.window = globalThis;
await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'moteur.js')).href);
const TR = globalThis.JEL_TR;
const { texteSim, creerLot } = await import(pathToFileURL(path.join(RACINE, 'public', 'temps-reel', 'lanceur.js')).href);
const DEBIT = Number(/const DEBIT_MAX = (\d+)/.exec(await readFile(path.join(RACINE, 'multijoueur', 'src', 'temps-reel', 'duel.js'), 'utf8'))[1]);
const html = await readFile(path.join(RACINE, 'games', 'arene-du-vide', 'index.html'), 'utf8');
const texte = texteSim(html);
const empreinte = createHash('sha256').update(texte, 'utf8').digest('hex');
const MASQUES = ['self', 'globalThis', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', 'caches', 'navigator', 'location', 'document', 'localStorage', 'indexedDB'];
const SIM = new Function('window', ...MASQUES, `"use strict";\n${texte}\nreturn window.JEL_SIM;`)({ JEL_TR: TR });
const O = SIM.outils, R = O.R, TICK = O.TICK;

// Comptage des ordres acceptés et refusés : seulement pendant les ticks joués par l'appareil 0 de chaque partie.
let compteur = null;
const valideOrig = SIM.valide;
SIM.valide = function (etat, camp, o) { const r = valideOrig.call(this, etat, camp, o); if (compteur) { compteur(etat, camp, o, r); examen(etat, camp, o, r); } return r; };
let examen = () => {};

// --- Worker local ---------------------------------------------------------------------------
spawnSync(process.execPath, [path.join(RACINE, 'scripts', 'multijoueur.mjs')], { cwd: RACINE, stdio: 'ignore' });
const journal = [];
const enfant = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['--yes', 'wrangler@4.155.0', 'dev', '--port', String(PORT), '--ip', '127.0.0.1',
  '--persist-to', path.join(RACINE, 'captures', 'arene-du-vide', 'wrangler-etat'),
  '--var', 'ORIGINES:http://localhost:8080', '--var', 'BUDGET_RELAIS_GOS:100000'],
{ cwd: path.join(RACINE, 'multijoueur'), shell: process.platform === 'win32', env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1' } });
enfant.stdout.on('data', (b) => journal.push(...String(b).split(/\r?\n/).filter(Boolean)));
enfant.stderr.on('data', (b) => journal.push(...String(b).split(/\r?\n/).filter(Boolean)));
function arreterWrangler() {
  if (process.platform !== 'win32') { enfant.kill('SIGTERM'); return; }
  spawnSync('taskkill', ['/pid', String(enfant.pid), '/T', '/F'], { stdio: 'ignore' });
  spawnSync('powershell', ['-NoProfile', '-Command', `Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }`], { stdio: 'ignore' });
}
let pret = false;
for (let i = 0; i < 180 && !pret; i++) { try { pret = (await fetch(`http://127.0.0.1:${PORT}/etat`)).ok; } catch { /* pas encore */ } if (!pret) await attendre(1000); }
if (!pret) { console.log('wrangler dev ne démarre pas\n' + journal.slice(-20).join('\n')); arreterWrangler(); process.exit(2); }

// --- Lien simulé : latence et gigue, ordre gardé (comme TCP) ------------------------------------
class Lien {
  constructor(latence) { this.latence = latence; this.prochain = 0; this.file = []; this.minuteur = 0; }
  passer(f) {
    const t = Math.max(this.prochain, Date.now() + this.latence * (1 + Math.random() * 0.4));
    this.prochain = t; this.file.push([t, f]);
    if (!this.minuteur) this.armer();
  }
  armer() {
    this.minuteur = setTimeout(() => {
      this.minuteur = 0;
      const now = Date.now();
      while (this.file.length && this.file[0][0] <= now + 1) this.file.shift()[1]();
      if (this.file.length) this.armer();
    }, Math.max(0, this.file[0][0] - Date.now()));
  }
}

// Ordres groupés du lanceur d'avant le 23 décembre 2026 : le premier ordre d'un lot attend toujours 100 ms.
function lotAncien(envoyer) {
  let lot = [], minuteur = 0;
  return {
    rythme() { return 100; },
    ajouter(seq, o) {
      lot.push([seq, o]);
      if (!minuteur) minuteur = setTimeout(() => {
        minuteur = 0;
        const l = lot; lot = [];
        envoyer(l.length === 1 ? { t: 'o', seq: l[0][0], o: l[0][1] } : { t: 'ol', l });
      }, 100);
    },
    oublier() { clearTimeout(minuteur); lot = []; },
  };
}

// --- Un appareil : le client du jeu, réduit à ce qui compte pour le réseau -------------------------
function appareil(partie, n) {
  const a = { n, partie, s: null, camp: -1, file: [], hashes: new Map(), seq: 0, envoyes: 0, fen: [], maxFenetre: 0, fermetures: [],
    lot: null, donnes: new Map(), delais: [], delaisTir: [], corps: null, nv: -1, but: -1, tBut: 0, envoi: 0, cd1: 0, ev: { tremplin: 0, portail: 0, saut: 0, double: 0, vitesse: 0 }, snaps: 0, attendSnap: false };
  const montant = new Lien(partie.latence), descendant = new Lien(partie.latence);
  const ouvrir = (url, surMessage) => new Promise((ok, ko) => {
    const ws = new WebSocket(url, { headers: { Origin: 'http://localhost:8080' } });
    ws.onopen = () => ok(ws); ws.onerror = () => ko(new Error('connexion ' + url));
    ws.onmessage = (e) => { if (e.data !== 'pong') descendant.passer(() => surMessage(JSON.parse(e.data))); };
    ws.onclose = (e) => { if (e.code !== 1000 && e.code !== 1005) a.fermetures.push(e.code + ' ' + e.reason); };
  });
  const envoyer = (m) => {
    if (!a.ws || a.ws.readyState !== 1) return;
    const t = JSON.stringify(m), now = Date.now();
    a.envoyes++; a.fen.push(now);
    while (a.fen.length && now - a.fen[0] > 10000) a.fen.shift();
    a.maxFenetre = Math.max(a.maxFenetre, a.fen.length);
    montant.passer(() => { if (a.ws && a.ws.readyState === 1) a.ws.send(t); });
  };
  // ordres groupés par le code du lanceur ; --ancien : tout attend 100 ms, comme avant
  a.lot = ANCIEN ? lotAncien(envoyer) : creerLot({ envoyer });
  const ordre = (o) => { a.donnes.set(++a.seq, [Date.now(), o[0] === O.O_RAYON]); a.lot.ajouter(a.seq, o); };
  a.chercher = async () => {
    const trouve = await new Promise((ok, ko) => {
      a.recherche = ouvrir(`ws://127.0.0.1:${PORT}/tr/ws?jeu=arene-du-vide&sim=${empreinte}&proto=${TR.PROTOCOLE}&mode=cps8&niveau=2&carte=${partie.carte}`, (m) => { if (m.t === 'trouve') ok(m); if (m.t === 'refus') ko(new Error(m.raison)); });
      a.recherche.catch(ko);
    });
    a.camp = trouve.camp;
    a.s = new TR.Simulation(SIM, trouve.graine, trouve.config);
    a.ws = await ouvrir(`ws://127.0.0.1:${PORT}/tr/duel?nom=${encodeURIComponent(trouve.duel)}&jeton=${trouve.jeton}`, recevoir);
    envoyer({ t: 'relais' }); envoyer({ t: 'pret' });
  };
  function recevoir(m) {
    if (m.t === 'snap') { a.snaps++; a.s.restaurer(m.snap); a.attendSnap = false; a.file = a.file.filter((p) => p.k > m.snap.k); jouer(); }
    else if (m.t === 'k') {
      const now = Date.now();
      if (a.tk) a.ecartMax = Math.max(a.ecartMax || 0, now - a.tk);
      a.tk = now; a.file.push(m);
      for (const [camp, seq] of m.o) {
        const x = camp === a.camp && a.donnes.get(seq);
        if (x) { a.donnes.delete(seq); a.delais.push(now - x[0]); if (x[1]) a.delaisTir.push(now - x[0]); }
      }
      jouer();
    }
    else if (m.t === 'bienvenue') partie.rythme = a.lot.rythme(m.lotMs);
    else if (m.t === 'fin') a.fin = true;
  }
  function jouer() {
    a.file.sort((x, y) => x.k - y.k);
    while (a.file.length && a.file[0].k <= a.s.k()) a.file.shift();
    while (a.file.length && a.file[0].k === a.s.k() + 1) {
      const p = a.file.shift();
      if (a.n === 0) { O.sorties(); compteur = partie.compter; examen = partie.examiner; }
      const h = a.s.avancer(p.o);
      if (a.n === 0) { compteur = null; partie.lireSorties(O.sorties(), a.s.etat); }
      if (!a.k0) { a.k0 = p.k; a.tk0 = Date.now(); }
      if (h) { a.hashes.set(p.k, h); envoyer({ t: 'h', k: p.k, h }); }
    }
    if (a.file.length && !a.attendSnap) { a.attendSnap = true; envoyer({ t: 'reprise', depuis: a.s.k() }); }
  }
  // Une image (1/60 s) : comme majPilote du jeu.
  let graine = (n * 7919 + partie.latence * 31 + 13) >>> 0;
  const hasard = (m) => { graine = (graine * 1103515245 + 12345) >>> 0; return (graine >>> 8) % m; };
  const envoyerPosition = () => {
    const c = a.corps;
    ordre([O.O_BOUGER, Math.round(c.x * 100), Math.round(c.y * 100), Math.round(c.z * 100), Math.round(O.angleNorm(c.l) * 1000), Math.round(a.t * 1000),
      (c.s ? 1 : 0) | (c.d2 ? 2 : 0), c.tp, a.nv, Math.round(Math.max(-90, Math.min(90, c.vx)) * 100), Math.round(Math.max(-90, Math.min(90, c.vy)) * 100), Math.round(Math.max(-90, Math.min(90, c.vz)) * 100)]);
    a.envoi = 0;
    partie.envois.bouger++;
  };
  const VE = [0, 0, 0];
  a.image = (dt) => {
    if (!a.s || a.fin || !a.ws) return;
    const e = a.s.etat, p = e.p[a.camp], A = O.areneDe(e);
    if (e.ctl[a.camp] !== 0) return;
    if (p.nv !== a.nv) {
      a.corps = { x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, s: p.s, d2: p.d2, l: p.l, pd: 0, tc: 0, tp: p.tp };
      a.nv = p.nv; a.t = 0; a.but = -1;
    }
    if (p.v <= 0 || e.ph === 1 || e.ph === 4) return;
    const c = a.corps, nav = O.navDe(A);
    // but : un point de passage voisin du plus proche (marche, sauts, tremplins, portails)
    a.tBut -= dt;
    if (a.but < 0 || a.tBut <= 0 || Math.hypot(nav.P[a.but].x - c.x, nav.P[a.but].z - c.z) < 1) {
      let best = 0, bd = Infinity;
      for (let i = 0; i < nav.P.length; i++) { const q = nav.P[i], d = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2; if (d < bd) { bd = d; best = i; } }
      const v = nav.P[best].v;
      a.but = v.length && hasard(5) ? v[hasard(v.length)] : hasard(nav.P.length);
      a.tBut = 4;
    }
    const b = nav.P[a.but], dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz) || 1;
    c.l = Math.atan2(dx, -dz);
    const saut = hasard(70) === 0 || (!c.s && !c.d2 && c.vy < -1 && hasard(20) === 0);
    const vit = p.bo[O.B_VITESSE] > 0 ? R.vitesseBonus : 1;
    if (vit > 1) a.ev.vitesse += dt;
    const ev = O.mouvoir(A, c, dx / d, dz / d, saut ? 1 : 0, dt, vit);
    if (ev & 1) { a.ev.tremplin++; envoyerPosition(); }
    if (ev & 2) { a.ev.portail++; envoyerPosition(); }
    if (ev & 4) a.ev.saut++;
    if (ev & 8) a.ev.double++;
    if (c.y < A.vide - 8) { c.y = A.vide - 8; c.vx = 0; c.vy = 0; c.vz = 0; }
    a.envoi += dt;
    if (a.envoi >= ENVOI) envoyerPosition();
    // tir au rayon : sur l'ennemi visible le plus proche, tel qu'il est affiché (état reçu), visée imparfaite
    a.cd1 -= dt;
    if (a.cd1 > 0) return;
    const ox = c.x, oy = c.y + R.oeil, oz = c.z;
    let cible = -1, bdist = Infinity;
    for (let i = 0; i < e.p.length; i++) {
      const q = e.p[i];
      if (!O.ennemis(e, a.camp, i) || q.v <= 0) continue;
      const dd = Math.hypot(q.x - ox, q.y + 1 - oy, q.z - oz);
      if (dd < bdist && dd < 60 && O.vueLibre(A, ox, oy, oz, q.x, q.y + 1, q.z)) { bdist = dd; cible = i; }
    }
    if (cible < 0) return;
    const q = e.p[cible];
    const l = O.lacetDe(q.x - ox, q.z - oz) + (hasard(201) - 100) / 1000 * 0.05, t = O.tangageDe(q.x - ox, q.y + 1 - oy, q.z - oz) + (hasard(201) - 100) / 1000 * 0.05;
    O.versDe(l, t, VE);
    const mur = O.rayon(A, ox, oy, oz, VE[0], VE[1], VE[2], R.portee), h = O.rayonPilote(q.x, q.y, q.z, ox, oy, oz, VE[0], VE[1], VE[2], mur);
    a.t = t;
    envoyerPosition();
    ordre([O.O_RAYON, h ? cible : -1, h ? h[1] : 0, Math.round(ox * 100), Math.round(oy * 100), Math.round(oz * 100), Math.round(O.angleNorm(l) * 1000), Math.round(t * 1000), Math.round((h ? h[0] : mur) * 100), e.k | 0]);
    if (h) partie.envois.vises++;
    partie.envois.rayons++;
    a.cd1 = R.rayonRecharge * TICK + 0.02;
  };
  a.fermer = () => { a.lot.oublier(); try { a.ws && a.ws.close(1000); } catch { /* */ } a.recherche && a.recherche.then((w) => w.close(1000), () => {}); };
  return a;
}

function nouvellePartie(latence, carte) {
  const P = { latence, carte, js: [], envois: { bouger: 0, rayons: 0, vises: 0 },
    ordres: {}, refusBouger: { vie: 0, autres: 0, raisons: {} }, touches: 0, proteges: 0 };
  P.compter = (etat, camp, o, ok) => {
    const nom = ['', 'bouger', 'rayon', 'boule', 'equipe'][o[0]] || 'autre';
    const c = (P.ordres[nom] = P.ordres[nom] || { ok: 0, non: 0 });
    if (ok) { c.ok++; return; }
    c.non++;
    if (o[0] === O.O_BOUGER) {
      const p = etat.p[camp];
      if (p.v <= 0 || o[8] !== p.nv) P.refusBouger.vie++;
      else {
        P.refusBouger.autres++;
        const r = o[7] !== p.tp ? (o[7] === (p.tp + 1) % 1000 ? 'portail' : 'compteur') : 'distance ou mur';
        P.refusBouger.raisons[r] = (P.refusBouger.raisons[r] || 0) + 1;
      }
    }
  };
  // Rayons visés sur une cible : pourquoi ils ne touchent pas (relevé au moment où la simulation les applique)
  P.rayons = {};
  P.noter = (cle) => { P.rayons[cle] = (P.rayons[cle] || 0) + 1; };
  P.examiner = (etat, camp, o, ok) => {
    if (o[0] !== O.O_RAYON || o[1] < 0) return;
    const p = etat.p[camp];
    if (!ok) {
      if (p.v <= 0) return P.noter('refus : tireur éliminé');
      if (p.r1 > 4) return P.noter('refus : cadence');
      if (etat.ph === 1) return P.noter('refus : compte à rebours');
      return P.noter('refus : origine loin du tireur');
    }
    const q = etat.p[o[1]], VD = [0, 0, 0];
    if (q.v <= 0) return P.noter('cible déjà éliminée');
    O.versDe(o[6] / 1000, o[7] / 1000, VD);
    const dist = o[8] / 100, hx = o[3] / 100 + VD[0] * dist, hy = o[4] / 100 + VD[1] * dist, hz = o[5] / 100 + VD[2] * dist;
    // même jugement que la simulation : au tick affiché par l'appareil (et au précédent)
    const K = etat.k | 0; let kv = Math.min(o[9], K); kv = Math.max(kv, K - R.historique + 2);
    if (kv < q.ka) return P.noter('cible réapparue depuis');
    const ecart = Math.min(O.ecartAuTick(etat, o[1], kv, hx, hy, hz), kv - 1 >= q.ka ? O.ecartAuTick(etat, o[1], kv - 1, hx, hy, hz) : Infinity);
    P.ecarts = P.ecarts || [];
    P.ecarts.push(ecart);
    P.retards = P.retards || [];
    P.retards.push(K - o[9]);
    if (ecart >= R.ecartTir) return P.noter('cible à plus de ' + R.ecartTir + ' m');
    if (O.rayon(O.areneDe(etat), o[3] / 100, o[4] / 100, o[5] / 100, VD[0], VD[1], VD[2], dist) < dist - 0.35) return P.noter('mur sur la ligne');
    if (q.pr > 0) return P.noter('cible protégée');
    return P.noter('touche');
  };
  P.lireSorties = (l) => { for (const s of l) { if (s.type === 'touche' && s.e === 1) P.touches++; if (s.type === 'protege') P.proteges++; } };
  return P;
}

// --- Les parties ---------------------------------------------------------------------------------
const parties = LATENCES.map((l, i) => nouvellePartie(l, CARTES[i % CARTES.length]));
let images = 0;
try {
  for (const P of parties) {
    for (let i = 0; i < NB; i++) P.js.push(appareil(P, i));
    const attentes = [];
    for (const j of P.js) { attentes.push(j.chercher()); await attendre(200); }
    if (NB < 8) { await attendre(1500); (await P.js[NB - 1].recherche).send(JSON.stringify({ t: 'lancer' })); }
    await Promise.all(attentes);
    console.log(`partie ${P.carte}, latence ${P.latence} ms : camps ${P.js.map((j) => j.camp).join(',')}, contrôle ${P.js[0].s.etat.ctl.join(',')}`);
  }
  let dernier = Date.now();
  images = setInterval(() => {
    const now = Date.now(), dt = Math.min(0.05, (now - dernier) / 1000);
    dernier = now;
    for (const P of parties) for (const j of P.js) j.image(dt);
  }, 16);
  const debut = Date.now();
  while (Date.now() - debut < DUREE) {
    await attendre(15000);
    console.log(`  ${Math.round((Date.now() - debut) / 1000)} s : ` + parties.map((P) => `${P.latence} ms tick ${P.js[0].s.k()} élim ${P.js[0].s.etat.p.reduce((n, p) => n + p.k, 0)}`).join(' · '));
  }
} catch (e) {
  console.log('ERREUR', e.stack || e.message);
}
clearInterval(images);
let echec = false;
console.log('\nRésultats');
for (const P of parties) {
  const ref = P.js[0];
  let communs = 0, diff = 0;
  for (const j of P.js.slice(1)) for (const [k, h] of ref.hashes) if (j.hashes.has(k)) { communs++; if (j.hashes.get(k) !== h) diff++; }
  const ferm = P.js.flatMap((j) => j.fermetures);
  const cad = P.js.map((j) => ((j.s.k() - j.k0) * TICK * 1000) / (Date.now() - j.tk0));
  const ev = P.js.reduce((s, j) => { for (const k in j.ev) s[k] = (s[k] || 0) + j.ev[k]; return s; }, {});
  const b = P.ordres.bouger || { ok: 0, non: 0 }, r = P.ordres.rayon || { ok: 0, non: 0 };
  const pire = Math.max(...P.js.map((j) => j.maxFenetre));
  console.log(`— ${P.carte}, latence ${P.latence} ms (gigue 40 %)`);
  console.log(`  hachages : ${communs} comparés, ${diff} écart(s) ; fermetures : ${ferm.join(' | ') || 'aucune'} ; instantanés : ${P.js.reduce((n, j) => n + j.snaps, 0)}`);
  console.log(`  débit : pire fenêtre de 10 s ${pire} messages (limite ${DEBIT}) ; cadence des ticks ${Math.min(...cad).toFixed(3)} à ${Math.max(...cad).toFixed(3)} ; plus long silence entre deux ticks reçus ${Math.max(...P.js.map((j) => j.ecartMax || 0))} ms (latence comprise)`);
  const delai = (l) => { l.sort((x, y) => x - y); return l.length ? `médiane ${l[l.length >> 1]} ms, 90 % ${l[Math.floor(0.9 * l.length)]} ms (${l.length})` : '-'; };
  console.log(`  délai ordre → tick reçu (un message par ${P.rythme} ms au plus${ANCIEN ? ', ancien regroupement' : ''}) : ${delai(P.js.flatMap((j) => j.delais))} ; tirs : ${delai(P.js.flatMap((j) => j.delaisTir))}`);
  console.log(`  BOUGER : ${b.ok} acceptés, ${b.non} refusés (${P.refusBouger.vie} autour d'une réapparition, ${P.refusBouger.autres} autres ${JSON.stringify(P.refusBouger.raisons)})`);
  console.log(`  RAYON : ${r.ok} acceptés, ${r.non} refusés ; ${P.envois.vises} visés sur une cible → ${P.touches} touches (${P.envois.vises ? Math.round(100 * P.touches / P.envois.vises) : 0} %), ${P.proteges} sur un pilote protégé`);
  const ec = (P.ecarts || []).sort((x, y) => x - y), qe = (q) => ec.length ? ec[Math.min(ec.length - 1, Math.floor(q * ec.length))].toFixed(1) : '-';
  console.log(`  rayons visés : ${JSON.stringify(P.rayons)} ; écart à la cible (m) : médiane ${qe(0.5)}, 90 % ${qe(0.9)}, 99 % ${qe(0.99)} ; retard du tick affiché : ${(() => { const r = (P.retards || []).sort((x, y) => x - y); return r.length ? r[Math.floor(r.length / 2)] + ' ticks (médiane), ' + r[Math.floor(0.95 * r.length)] + ' (95 %)' : '-'; })()}`);
  console.log(`  parcours : ${ev.saut} sauts, ${ev.double} doubles sauts, ${ev.tremplin} tremplins, ${ev.portail} portails, ${ev.vitesse.toFixed(1)} s avec le bonus de vitesse`);
  if (diff || ferm.length || pire > DEBIT || !communs) echec = true;
  if (b.ok && P.refusBouger.autres / (b.ok + b.non) > 0.02) echec = true;
}
for (const P of parties) for (const j of P.js) j.fermer();
await attendre(1500);
arreterWrangler();
console.log(echec ? '\nÀ revoir (voir ci-dessus).' : '\nEssai réseau : tout est bon.');
process.exit(echec ? 1 : 0);
