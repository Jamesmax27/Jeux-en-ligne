// Arène du Vide — film de la cinématique d'ouverture avec le son du jeu (MP4).
// Le jeu est ouvert dans Edge avec la carte graphique, une horloge virtuelle (celle des vidéos de promotion,
// scripts/videos/horloge.mjs, importée telle quelle : le temps du jeu n'avance que quand l'outil le demande,
// 1/60 s par pas) et un contexte audio hors ligne (OfflineAudioContext) à la place du vrai, que le jeu voit
// « en marche » : le rendu du son est suspendu à chaque pas, au même temps que l'image. Le film est lancé par
// le vrai bouton « Revoir » de l'écran titre. La vidéo a donc l'image et le son du jeu tels quels : ffmpeg
// ne fait qu'assembler les images et le son, puis encoder (aucun traitement du son).
//   node sources/arene-du-vide/outils/cine-video.mjs [--duree 36] [--l 1280 --h 720] [--sortie <dossier>] [--son-seul]
// --son-seul : seulement le son (WAV), sans images ni vidéo (pour mesurer le mélange : niveau, crête).
// Même graine, mêmes pas : deux passages donnent le même film, au même échantillon près.
// Sortie : captures/arene-du-vide/cine-video/ (images, cinematique.wav, cinematique.mp4).
import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RACINE } from './charger.mjs';
import { horlogeVirtuelle } from '../../../scripts/videos/horloge.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const L = +opt('l', 1280), H = +opt('h', 720), DUREE = +opt('duree', 36);
const SON_SEUL = args.includes('--son-seul');
const SORTIE = path.resolve(opt('sortie', path.join(RACINE, 'captures', 'arene-du-vide', 'cine-video')));
const IMAGES = path.join(SORTIE, 'images');
// 46 080 Hz : un pas de 1/60 s vaut 768 échantillons, soit 6 blocs de rendu de 128 : les suspensions
// tombent pile sur les pas, sans arrondi.
const TAUX = 46080;
const require = createRequire(path.join(RACINE, 'package.json'));
const { chromium } = require('playwright');
fs.mkdirSync(SORTIE, { recursive: true });

async function passage(avecImages) {
  const nav = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
  const ctx = await nav.newContext({ viewport: { width: L, height: H }, deviceScaleFactor: 1 });
  await ctx.addInitScript(horlogeVirtuelle, { graine: 20261224, sauvegardes: {} });
  await ctx.addInitScript(({ taux, duree }) => {
    window.JEL_DEBUG = 1;
    window.ADV_QUALITE = 2;
    window.JEL_SAUVEGARDES = { 'save_arene-du-vide': JSON.stringify({ v: 1, niveau: 1, score: 0, options: { qualite: 2 } }) };
    const Hors = window.OfflineAudioContext;
    const reprendre = Hors.prototype.resume, suspendre = Hors.prototype.suspend;
    const SON = { ctx: null, attente: 0, decodes: 0, rendu: null, k: 0 };
    class ContexteFilme extends Hors {
      constructor() { super(2, Math.ceil(taux * duree), taux); SON.ctx = this; }
      get state() { return 'running'; }               // le jeu ne joue sa musique qu'avec un son « en marche »
      resume() { return Promise.resolve(); }
      decodeAudioData(buf, ok, ko) {
        SON.attente++;
        const p = super.decodeAudioData(buf);
        p.then((b) => { SON.attente--; SON.decodes++; if (ok) ok(b); }, (e) => { SON.attente--; if (ko) ko(e); });
        return p;
      }
    }
    window.AudioContext = window.webkitAudioContext = ContexteFilme;
    window.__film = {
      etat() { return { ctx: !!SON.ctx, attente: SON.attente, decodes: SON.decodes, k: SON.k }; },
      // un pas : l'image du jeu au temps du son actuel, puis le rendu du son jusqu'au pas suivant
      async pas() {
        window.__fmgHorloge.avancer(1000 / 60);
        const c = SON.ctx;
        if (!c) return;
        SON.k++;
        const t = SON.k / 60;
        if (t * c.sampleRate >= c.length - 256) return;
        const p = suspendre.call(c, t);
        if (!SON.rendu) SON.rendu = c.startRendering(); else reprendre.call(c);
        await p;
      },
      // fin : le reste du son est rendu, puis rendu en WAV 16 bits (base64)
      async son() {
        const c = SON.ctx;
        if (!c) return null;
        if (!SON.rendu) SON.rendu = c.startRendering(); else reprendre.call(c);
        const b = await SON.rendu, n = b.length, can = [b.getChannelData(0), b.getChannelData(1)];
        const dv = new DataView(new ArrayBuffer(44 + n * 4));
        const ecr = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
        ecr(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); ecr(8, 'WAVE'); ecr(12, 'fmt ');
        dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
        dv.setUint32(24, b.sampleRate, true); dv.setUint32(28, b.sampleRate * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
        ecr(36, 'data'); dv.setUint32(40, n * 4, true);
        let crete = 0, sature = 0;
        for (let i = 0, o = 44; i < n; i++) for (let k = 0; k < 2; k++, o += 2) {
          const v = can[k][i], a = Math.abs(v);
          if (a > crete) crete = a;
          if (a > 1) sature++;
          dv.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(v * 32767))), true);
        }
        const u = new Uint8Array(dv.buffer);
        let bin = '';
        for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        return { b64: btoa(bin), crete, sature, taux: b.sampleRate };
      },
    };
  }, { taux: TAUX, duree: DUREE + 0.4 });
  const page = await ctx.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
  await page.goto(pathToFileURL(path.join(RACINE, 'games', 'arene-du-vide', 'index.html')).href);
  // démarrage du jeu (sur l'horloge virtuelle), puis le vrai bouton « Revoir »
  for (let i = 0; i < 90; i++) await page.evaluate(() => window.__film.pas());
  const b = await page.evaluate(() => { const r = document.getElementById('bCine').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.click(b.x, b.y);           // vrai clic (les attentes de page.click suivent l'horloge réelle)
  const debut = Date.now();
  let e = null;
  do { await page.waitForTimeout(100); e = await page.evaluate(() => window.__film.etat()); } while ((e.attente > 0 || !e.decodes) && Date.now() - debut < 15000);
  if (!e.ctx) throw new Error('pas de contexte audio créé par le jeu');
  const N = Math.round(DUREE * 60);
  let images = 0, fin = -1, tFilm = 0;
  for (let k = 0; k < N; k++) {
    await page.evaluate(() => window.__film.pas());
    if (avecImages && k % 2 === 0) {
      await page.screenshot({ path: path.join(IMAGES, `img-${String(images).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
      images++;
    }
    if (k % 60 === 59) {
      const c = await page.evaluate(() => window.ADV_TEST.cineEtat());
      if (c.actif) tFilm = c.t;
      if (!c.actif && fin < 0) fin = k / 60;
      process.stdout.write(`\r${(k / 60).toFixed(0)} s / ${DUREE} s   `);
    }
  }
  const son = await page.evaluate(() => window.__film.son());
  await nav.close();
  console.log(`\r${images} images, film ${fin < 0 ? 'pas fini (temps du film ' + tFilm.toFixed(2) + ' s)' : 'fini à ' + fin.toFixed(1) + ' s'}, crête ${son.crete.toFixed(3)}, ${son.sature} échantillons au-delà de 1`);
  if (erreurs.length) console.log('erreurs :', erreurs.slice(0, 5));
  const wav = path.join(SORTIE, 'cinematique.wav');
  fs.writeFileSync(wav, Buffer.from(son.b64, 'base64'));
  return wav;
}

if (!SON_SEUL) { fs.rmSync(IMAGES, { recursive: true, force: true }); fs.mkdirSync(IMAGES, { recursive: true }); }
const wav = await passage(!SON_SEUL);
console.log('son :', wav);
if (!SON_SEUL) {
  const mp4 = path.join(SORTIE, 'cinematique.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(IMAGES, 'img-%05d.jpg'), '-i', wav,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
  if (r.status !== 0) { console.log('ffmpeg a échoué'); process.exit(1); }
  console.log('vidéo :', mp4, `(${(fs.statSync(mp4).size / 1e6).toFixed(1)} Mo)`);
}
