#!/usr/bin/env node
// ==========================================================================
// cine-musique.mjs — calcule la musique de la cinématique et l'enregistre en MP3 pour le jeu.
//
//   node sources/arene-du-vide/outils/cine-musique.mjs [--qualite 6]
//
// 1. Ouvre Edge (sans fenêtre), y charge outils/cine-partition.js et calcule toute la musique d'un coup
//    dans un OfflineAudioContext à 46 080 Hz, comme le jeu la calculait pendant le film (même partition,
//    mêmes instruments, même chaîne jusqu'au fader « niveau » ; hasard à graine : deux passages donnent
//    le même son, aux arrondis du navigateur près, sous −100 dB).
// 2. La divise par CINE_MUSIQUE.gain (jeu/86-cinematique.js, qui la remultiplie en la jouant), pour que
//    le MP3 ne sature pas, et vérifie qu'aucun échantillon ne dépasse −1 dB.
// 3. ffmpeg ne fait que rééchantillonner (44 100 Hz) et encoder : aucun traitement du son. MP3 à débit
//    variable (LAME -V6, environ 90 kbit/s ici) : à débit fixe (96 kbit/s, et même 192), l'encodeur baissait
//    toute la musique de 0,4 dB. Résultat : sources/arene-du-vide/musique/cinematique.mp3, recopié par l'assembleur dans le bloc
//    av-musique du jeu. Copie de travail en WAV : captures/arene-du-vide/cine-musique/.
// 4. Décode le MP3 dans Edge et le compare au calcul : décalage du début (qui doit valoir
//    CINE_MUSIQUE.decalage du jeu), rapport signal sur bruit de l'encodage, crête.
// Puis : node sources/arene-du-vide/assembler.mjs (poids du jeu : limite du site 2 Mo).
// Demande ffmpeg (avec libmp3lame) et Edge : outil local, comme outils/sons.mjs.
// ==========================================================================
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const SOURCES = path.resolve(ICI, '..');
const RACINE = path.resolve(SOURCES, '..', '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const QUALITE = +opt('qualite', 6);
const TAUX = 46080, DUREE = 36.3;   // le film dure 36 s ; un peu de marge pour la dernière cloche
const TRAVAIL = path.join(RACINE, 'captures', 'arene-du-vide', 'cine-musique');
const MP3 = path.join(SOURCES, 'musique', 'cinematique.mp3');
mkdirSync(TRAVAIL, { recursive: true });
mkdirSync(path.dirname(MP3), { recursive: true });

// Réglages lus dans le jeu : gain rendu à la lecture, décalage du début du MP3 (secondes).
const jeu = readFileSync(path.join(SOURCES, 'jeu', '86-cinematique.js'), 'utf8');
const m = /const CINE_MUSIQUE = \{ gain: ([\d.]+), decalage: ([\d.]+) \}/.exec(jeu);
if (!m) throw new Error('jeu/86-cinematique.js : « const CINE_MUSIQUE = { gain: …, decalage: … } » introuvable');
const GAIN = +m[1], DECALAGE = +m[2];

const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
const nav = await chromium.launch({ channel: 'msedge' });
const page = await nav.newPage();
await page.setContent('<!DOCTYPE html><meta charset="utf-8"><title>musique</title>');
await page.addScriptTag({ content: readFileSync(path.join(ICI, 'cine-partition.js'), 'utf8') });

// 1 et 2 : calcul, division par le gain, crête ; le résultat reste dans la page pour la comparaison.
const calcul = await page.evaluate(async ({ taux, duree, gain }) => {
  const a = new OfflineAudioContext(2, Math.ceil(taux * duree), taux);
  const debut = performance.now();
  window.AV_MUSIQUE_CINE(a, a.destination);
  const b = await a.startRendering();
  const ms = performance.now() - debut;
  const can = [b.getChannelData(0), b.getChannelData(1)], n = b.length;
  // fondu de 50 ms à la toute fin (jamais entendu : le film coupe le son à 36 s)
  const f = Math.round(taux * 0.05);
  for (const c of can) for (let i = 0; i < f; i++) c[n - 1 - i] *= i / f;
  let crete = 0;
  for (const c of can) for (let i = 0; i < n; i++) { c[i] /= gain; const v = Math.abs(c[i]); if (v > crete) crete = v; }
  window.__source = can;
  // WAV en flottants 32 bits (aucune perte avant l'encodeur), en base64
  const dv = new DataView(new ArrayBuffer(58 + n * 8));
  const ecr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
  ecr(0, 'RIFF'); dv.setUint32(4, 50 + n * 8, true); ecr(8, 'WAVE'); ecr(12, 'fmt ');
  dv.setUint32(16, 18, true); dv.setUint16(20, 3, true); dv.setUint16(22, 2, true); dv.setUint32(24, taux, true);
  dv.setUint32(28, taux * 8, true); dv.setUint16(32, 8, true); dv.setUint16(34, 32, true); dv.setUint16(36, 0, true);
  ecr(38, 'fact'); dv.setUint32(42, 4, true); dv.setUint32(46, n, true);
  ecr(50, 'data'); dv.setUint32(54, n * 8, true);
  for (let i = 0, o = 58; i < n; i++, o += 8) { dv.setFloat32(o, can[0][i], true); dv.setFloat32(o + 4, can[1][i], true); }
  const u = new Uint8Array(dv.buffer);
  let bin = '';
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return { b64: btoa(bin), crete, ms };
}, { taux: TAUX, duree: DUREE, gain: GAIN });
const wav = path.join(TRAVAIL, 'musique.wav');
writeFileSync(wav, Buffer.from(calcul.b64, 'base64'));
const creteDb = 20 * Math.log10(calcul.crete);
console.log(`calcul : ${(calcul.ms / 1000).toFixed(1)} s ; crête après division par ${GAIN} : ${calcul.crete.toFixed(3)} (${creteDb.toFixed(1)} dB)`);
if (creteDb > -1) { await nav.close(); throw new Error(`crête au-dessus de −1 dB : augmenter CINE_MUSIQUE.gain (au moins ${(GAIN * calcul.crete / 0.89).toFixed(2)})`); }

// 3 : rééchantillonnage et encodage seulement.
const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-loglevel', 'error', '-y', '-i', wav, '-ar', '44100', '-c:a', 'libmp3lame', '-q:a', String(QUALITE),
  '-map_metadata', '-1', '-id3v2_version', '0', MP3], { encoding: 'utf8' });
if (r.status !== 0) { await nav.close(); throw new Error('ffmpeg : ' + r.stderr.slice(-800)); }
const octets = statSync(MP3).size;
console.log(`MP3 (LAME -V${QUALITE}, ${(octets * 8 / DUREE / 1000).toFixed(0)} kbit/s en moyenne) : ${(octets / 1024).toFixed(0)} Ko, ${(Math.ceil(octets / 3) * 4 / 1024).toFixed(0)} Ko en base64 dans le jeu`);

// 4 : décodage dans Edge et comparaison au calcul.
const comp = await page.evaluate(async ({ b64, taux }) => {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  const b = await new OfflineAudioContext(2, 1, taux).decodeAudioData(u.buffer);
  const src = window.__source, dec = [b.getChannelData(0), b.getChannelData(1)];
  // décalage : corrélation de la somme des deux voies, de 8 à 10 s (dévoilement de la station)
  const i0 = Math.round(8 * taux), N = Math.round(2 * taux), MAX = 4000;
  let meilleur = -Infinity, dec0 = 0;
  for (let k = -MAX; k <= MAX; k++) {
    let s = 0;
    for (let i = 0; i < N; i += 2) s += (src[0][i0 + i] + src[1][i0 + i]) * (dec[0][i0 + i + k] + dec[1][i0 + i + k]);
    if (s > meilleur) { meilleur = s; dec0 = k; }
  }
  // signal sur bruit de l'encodage, décalage compensé, sur tout le film
  let sig = 0, err = 0, crete = 0;
  const n = Math.min(src[0].length, dec[0].length - Math.max(0, dec0)) - 1;
  for (let c = 0; c < 2; c++) for (let i = Math.max(0, -dec0); i < n; i++) {
    const x = src[c][i], y = dec[c][i + dec0];
    sig += x * x; err += (x - y) * (x - y);
    if (Math.abs(y) > crete) crete = Math.abs(y);
  }
  let xy = 0;
  for (let c = 0; c < 2; c++) for (let i = Math.max(0, -dec0); i < n; i++) xy += src[c][i] * dec[c][i + dec0];
  return { decalage: dec0, rsb: 10 * Math.log10(sig / err), gain: 20 * Math.log10(xy / sig), crete, duree: b.duration };
}, { b64: readFileSync(MP3).toString('base64'), taux: TAUX });
await nav.close();
const mesure = comp.decalage / TAUX;
console.log(`décodé par Edge : ${comp.duree.toFixed(2)} s ; décalage du début ${comp.decalage} échantillons (${(mesure * 1000).toFixed(1)} ms) ; signal/bruit de l'encodage ${comp.rsb.toFixed(1)} dB ; niveau ${comp.gain >= 0 ? '+' : ''}${comp.gain.toFixed(2)} dB ; crête ${comp.crete.toFixed(3)}`);
console.log(`✓ ${path.relative(RACINE, MP3)}`);
if (comp.crete >= 1) { console.error('✗ le MP3 décodé sature : augmenter CINE_MUSIQUE.gain'); process.exit(1); }
if (Math.abs(mesure - DECALAGE) > 1.5 / TAUX) {
  console.error(`✗ décalage mesuré ${mesure.toFixed(5)} s, le jeu a ${DECALAGE} s : mettre « decalage: ${mesure.toFixed(5)} » dans CINE_MUSIQUE (jeu/86-cinematique.js)`);
  process.exit(1);
}
console.log('Ensuite : node sources/arene-du-vide/assembler.mjs');
