#!/usr/bin/env node
// ==========================================================================
// sons.mjs — prépare les échantillons sonores du jeu (sources/arene-du-vide/sons/*.mp3)
//
//   node sources/arene-du-vide/outils/sons.mjs <dossier exporté>
//
// Le dossier exporté vient de la bibliothèque locale d'assets (packs Kenney CC0 « Sci-Fi Sounds »,
// « Impact Sounds » et « Digital Audio »), copiés par C:\GameAssets\tools\export_assets.py. Chaque
// échantillon est coupé, passé en mono 32 kHz, filtré, amené à −1 dB de crête, adouci à la fin, puis
// enregistré en MP3 à 48 kbit/s (lu par tous les navigateurs, anciens iPhone compris). Les MP3 et
// CREDITS.md sont versionnés ; l'assembleur les recopie en base64 dans le bloc av-sons du jeu.
// Le jeu y ajoute ses couches calculées (basse, claquement, écho, position gauche-droite) : jeu/10-son.js.
// Demande ffmpeg (avec libmp3lame). Les machines de GitHub n'ont pas la bibliothèque : outil local.
// ==========================================================================
import { readdir, mkdir, stat, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const SONS = path.resolve(ICI, '..', 'sons');

// nom dans le jeu, fichier Kenney, début et durée gardée (s), filtres ffmpeg en plus
const TABLE = [
  { nom: 'rayon', fichier: 'laserSmall_001.ogg', debut: 0, duree: 0.3, filtre: 'highpass=f=120' },
  { nom: 'rayonLoin', fichier: 'laserSmall_003.ogg', debut: 0, duree: 0.3, filtre: 'highpass=f=150' },
  { nom: 'boule', fichier: 'forceField_001.ogg', debut: 0, duree: 0.5, filtre: '' },
  { nom: 'rebond', fichier: 'impactMetal_004.ogg', debut: 0, duree: 0.3, filtre: 'highpass=f=200' },
  { nom: 'explosion', fichier: 'explosionCrunch_000.ogg', debut: 0, duree: 0.78, filtre: '' },
  { nom: 'grondement', fichier: 'lowFrequency_explosion_001.ogg', debut: 0, duree: 0.9, filtre: 'lowpass=f=900' },
  { nom: 'touche', fichier: 'impactMetal_heavy_002.ogg', debut: 0, duree: 0.12, filtre: 'highpass=f=300' },
  { nom: 'tete', fichier: 'impactGlass_heavy_000.ogg', debut: 0, duree: 0.24, filtre: 'highpass=f=400' },
  { nom: 'elim', fichier: 'impactBell_heavy_004.ogg', debut: 0, duree: 0.3, filtre: '' },
  { nom: 'desintegration', fichier: 'forceField_002.ogg', debut: 0, duree: 0.6, filtre: 'highpass=f=150' },
  { nom: 'aie', fichier: 'impactGeneric_light_001.ogg', debut: 0, duree: 0.12, filtre: '' },
  { nom: 'porteOuvre', fichier: 'doorOpen_000.ogg', debut: 0, duree: 0.53, filtre: '' },
  { nom: 'porteFerme', fichier: 'doorClose_000.ogg', debut: 0, duree: 0.53, filtre: '' },
];

const source = process.argv[2];
if (!source) { console.error('Usage : node sources/arene-du-vide/outils/sons.mjs <dossier exporté>'); process.exit(2); }

async function trouver(dossier, nom) {
  for (const f of await readdir(dossier, { withFileTypes: true })) {
    const p = path.join(dossier, f.name);
    if (f.isDirectory()) { const r = await trouver(p, nom); if (r) return r; } else if (f.name === nom) return p;
  }
  return null;
}
function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.slice(-800));
  return r.stderr;
}

await mkdir(SONS, { recursive: true });
let total = 0;
const lignes = [];
for (const e of TABLE) {
  const f = await trouver(source, e.fichier);
  if (!f) throw new Error(`${e.fichier} absent de ${source}`);
  const base = [e.filtre, `atrim=start=${e.debut}:duration=${e.duree}`, 'asetpts=PTS-STARTPTS'].filter(Boolean).join(',');
  // 1er passage : crête du morceau gardé
  const mesure = ffmpeg(['-i', f, '-af', `${base},volumedetect`, '-f', 'null', '-']);
  const crete = Number((/max_volume: (-?[\d.]+) dB/.exec(mesure) || [])[1] || 0);
  const fondu = Math.min(0.06, e.duree / 4).toFixed(3);
  const filtres = `${base},volume=${(-1 - crete).toFixed(2)}dB,afade=t=out:st=${(e.duree - fondu).toFixed(3)}:d=${fondu}`;
  const sortie = path.join(SONS, `${e.nom}.mp3`);
  ffmpeg(['-y', '-i', f, '-af', filtres, '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', '48k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '0', sortie]);
  const o = (await stat(sortie)).size;
  total += o;
  lignes.push(`- \`${e.nom}.mp3\` : ${e.fichier}`);
  console.log(`${e.nom.padEnd(15)} ${e.fichier.padEnd(32)} crête ${crete} dB → ${(o / 1024).toFixed(1)} Ko`);
}
await writeFile(path.join(SONS, 'CREDITS.md'), `# Sons d'Arène du Vide

Échantillons tirés des packs de Kenney (www.kenney.nl), licence CC0 1.0 (domaine public) :
« Sci-Fi Sounds », « Impact Sounds » et « Digital Audio ». Coupés, filtrés et réencodés par
\`outils/sons.mjs\` ; le jeu leur ajoute ses propres couches calculées.

${lignes.join('\n')}
`, 'utf8');
console.log(`Total : ${(total / 1024).toFixed(1)} Ko (${((total * 4) / 3 / 1024).toFixed(1)} Ko en base64)`);
