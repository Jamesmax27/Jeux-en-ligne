#!/usr/bin/env node
// ==========================================================================
// prototype.mjs — le prototype d'un jeu de la boucle de nuit : le garder,
// le reprendre une fois, ou l'abandonner
//
// Décision du propriétaire (23 décembre 2026) : trois niveaux d'abord, un testeur
// indépendant qui y joue vraiment (docs/boucle/testeur.md), et un jeu encore moyen
// après sa reprise n'est jamais terminé ni publié. Étapes : boucle-de-nuit.yml,
// tâche « prototype ».
//
// Commandes :
//   fiche            l'idée ($IDEE, JSON) en texte, pour les agents (captures/idee.md)
//   avis <id> [--reprise]
//                    lit essai.json et essai.md (écrits par le testeur à la racine), les range
//                    dans captures/notes/ et décide ; écrit suite=… dans $GITHUB_OUTPUT :
//                    garder, reprendre (premier essai) ou abandonner (après la reprise)
//   resultat <id|-> <dossier> [--rate]
//                    range dans <dossier> ce que la suite de la boucle lira : resultat.json,
//                    et pour un prototype gardé le jeu, ses textes, le cahier et l'avis
//   retenir <dossier> [--reprendre]
//                    liste des idées à terminer ($JEUX, JSON) d'après les resultat.json du passage ;
//                    --reprendre : celles que le testeur renvoie au créateur (tâche « reprendre_prototype »)
// ==========================================================================

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const SEUIL_PLAISIR = 7, SEUIL_BEAUTE = 6.5;   // docs/boucle/exigences.md, section 4
export const MARGE_REPRISE = 0.5;                     // après la reprise : le jeu complet a encore de quoi monter

const lire = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const json = (f, defaut = null) => { try { return JSON.parse(lire(f)); } catch { return defaut; } };
const uneLigne = (t, max) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const note = (n) => (typeof n === 'number' && n >= 0 && n <= 10 ? n : null);

/** L'idée en texte : ce sont des données, écrites dans un fichier et jamais dans le prompt. */
export function fiche(idee) {
  const liste = (v) => (Array.isArray(v) ? v.filter(Boolean) : []).join(', ');
  const mode = idee.temps_reel ? `multijoueur EN TEMPS RÉEL, ${idee.places || 4} joueurs au plus (docs/boucle/fabrication.md, section 9)`
    : idee.multijoueur ? `multijoueur au tour par tour, ${idee.places || 'de 2 à 10'} places (section 10)` : 'solo';
  const lignes = [
    ['Identifiant de l\'idée (champ "idee" de game.json)', idee.id],
    ['Titre', idee.titre],
    ['Description', idee.description],
    ['Accroche', idee.accroche],
    ['10 premières secondes', idee.premieres_secondes],
    ['Quand on rate, et envie de relancer', idee.relance],
    ['À l\'écran', idee.visuel],
    ['Avis du jury (réponds aux faiblesses)', idee.avis],
    ['Genre principal imposé', idee.genre],
    ['Genres secondaires', liste(idee.genres_secondaires) || 'à choisir, 0 à 2'],
    ['Univers', liste(idee.univers) || 'à choisir, 1 ou 2'],
    ['Âge conseillé', idee.ages || 'celui que donne la description, sinon à choisir (forme « 6+ »)'],
    ['Mode', mode],
    ['Jeu de saison', idee.saison],
  ];
  return `# L'idée à réaliser\n\n${lignes.filter(([, v]) => v).map(([k, v]) => `- **${k} :** ${uneLigne(v, 3000)}`).join('\n')}\n`;
}

// Notes des agents : à part, car le robot (validate-games.mjs --jouer) vide captures/<id>/ à chaque passage.
const NOTES = path.join('captures', 'notes');

/** Avis du testeur, relu et borné ; null s'il est illisible. */
export function lireAvis(brut) {
  const plaisir = note(brut?.note_plaisir), beaute = note(brut?.note_beaute);
  if (plaisir === null || beaute === null) return null;
  // Des objets au lieu de phrases ({ "ou": …, "quoi": … }) : leur contenu est gardé.
  const texte = (x) => (x && typeof x === 'object' ? Object.values(x).join(' : ') : String(x ?? ''));
  const phrases = (v) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => uneLigne(texte(x), 1200)).filter(Boolean).slice(0, 8);
  return { plaisir, beaute, garder: phrases(brut.garder), corrections: phrases(brut.corrections), raison: uneLigne(brut.raison, 200) };
}

/**
 * Suite à donner. Sans avis (testeur en panne) ou avec un niveau jamais gagné, on ne juge pas le plaisir :
 * premier essai → une reprise si un niveau est infaisable, sinon on garde ; le relecteur final tranchera.
 */
export function decider(avis, { reprise = false, niveauxRates = [] } = {}) {
  if (!avis) return { suite: !reprise && niveauxRates.length ? 'reprendre' : 'garder', motif: 'testeur en panne' };
  const marge = reprise ? MARGE_REPRISE : 0;
  const bon = avis.plaisir >= SEUIL_PLAISIR - marge && avis.beaute >= SEUIL_BEAUTE - marge;
  if (reprise) return bon ? { suite: 'garder', motif: '' } : { suite: 'abandonner', motif: `Prototype abandonné : plaisir ${avis.plaisir}/10, beauté ${avis.beaute}/10. ${avis.raison}`.trim() };
  return bon && !niveauxRates.length ? { suite: 'garder', motif: '' } : { suite: 'reprendre', motif: '' };
}

/** Idées dont le prototype est gardé ; celles qui n'ont pas de résultat (tâche en panne) sont laissées de côté. */
export function retenir(jeux, resultats, decision = 'garder') {
  const gardes = new Set(resultats.filter((r) => r?.decision === decision && r.jeu).map((r) => r.idee));
  return jeux.filter((j) => gardes.has(j.id));
}

function sortie(cle, valeur) {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `${cle}=${valeur}\n`);
  console.log(`${cle}=${valeur}`);
}

function commandeAvis(id, reprise) {
  fs.mkdirSync(NOTES, { recursive: true });
  const avis = lireAvis(json('essai.json'));
  const niveauxRates = json(path.join('captures', id, 'essais', 'niveaux.json'), []).filter((n) => !n.ok).map((n) => n.niveau);
  const d = decider(avis, { reprise, niveauxRates });
  for (const f of ['essai.md', 'essai.json']) {
    if (fs.existsSync(f)) { fs.copyFileSync(f, path.join(NOTES, f)); fs.rmSync(f); }
  }
  if (niveauxRates.length) fs.appendFileSync(path.join(NOTES, 'essai.md'), `\n\n## Niveaux jamais gagnés par le joueur automatique\n\n${niveauxRates.join(', ')} (détail : captures/${id}/essais/niveaux.json).\n`);
  fs.writeFileSync(path.join(NOTES, 'avis.json'), JSON.stringify({ ...(avis || {}), ...d, reprise, niveauxRates }, null, 2));
  console.log(avis ? `Testeur : plaisir ${avis.plaisir}/10, beauté ${avis.beaute}/10${reprise ? ' (après la reprise)' : ''}.` : 'Testeur : pas d\'avis exploitable.');
  sortie('suite', d.suite);
}

function commandeResultat(id, dossier, rate) {
  const idee = JSON.parse(process.env.IDEE || '{}');
  fs.mkdirSync(dossier, { recursive: true });
  const jeu = id === '-' ? '' : id;
  const avis = jeu ? json(path.join(NOTES, 'avis.json')) : null;
  // « reprendre » : la tâche suivante fait la reprise et remplace ce résultat. S'il est encore là à la fin du passage,
  // la reprise ou son essai n'est pas allé au bout : rien n'est décidé.
  const decision = rate ? 'rate' : !jeu || !avis ? 'panne' : avis.suite;
  const r = { idee: idee.id, titre: uneLigne(idee.titre, 80), jeu, decision, plaisir: avis?.plaisir ?? null, beaute: avis?.beaute ?? null, reprise: !!avis?.reprise, motif: uneLigne(avis?.motif, 300) };
  fs.writeFileSync(path.join(dossier, 'resultat.json'), JSON.stringify(r, null, 2));
  if (jeu) {
    const copier = (de, vers) => { if (fs.existsSync(de)) fs.cpSync(de, path.join(dossier, vers), { recursive: true }); };
    copier(path.join('games', jeu), path.join('games', jeu));
    copier(path.join('i18n-jeu', jeu), path.join('i18n-jeu', jeu));
    copier('conception.md', 'conception.md');
    copier(path.join('captures', jeu), path.join('captures', jeu));
    copier(NOTES, NOTES);
  }
  const notes = r.plaisir === null ? '' : ` : plaisir ${r.plaisir}/10, beauté ${r.beaute}/10${r.reprise ? ' après une reprise' : ''}`;
  const texte = { garder: 'gardé, le jeu est terminé dans la foulée', reprendre: 'renvoyé au créateur pour une reprise', abandonner: 'abandonné, rien n\'est publié', rate: 'jamais terminé', panne: 'interrompu (rien n\'est décidé)' }[decision];
  const resume = `Prototype « ${r.titre} » ${texte}${notes}.`;
  console.log(resume);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${resume.replace(/</g, '&lt;')}\n\n${lire(path.join(NOTES, 'essai.md')).slice(0, 8000)}\n`);
}

function commandeRetenir(dossier, reprendre) {
  const resultats = [];
  for (const e of fs.existsSync(dossier) ? fs.readdirSync(dossier, { withFileTypes: true }) : []) {
    const r = json(path.join(dossier, e.name, 'resultat.json')) || (e.name === 'resultat.json' ? json(path.join(dossier, e.name)) : null);
    if (r) resultats.push(r);
  }
  const liste = retenir(JSON.parse(process.env.JEUX || '[]'), resultats, reprendre ? 'reprendre' : 'garder');
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `jeux=${JSON.stringify(liste)}\n`);
  console.log(`Prototypes ${reprendre ? 'à reprendre' : 'gardés'} : ${liste.map((j) => j.titre).join(', ') || 'aucun'}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [commande, ...a] = process.argv.slice(2);
  const idValide = (x) => /^[a-z0-9-]+$/.test(x || '');
  if (commande === 'fiche') process.stdout.write(fiche(JSON.parse(process.env.IDEE)));
  else if (commande === 'avis' && idValide(a[0])) commandeAvis(a[0], a.includes('--reprise'));
  else if (commande === 'resultat' && idValide(a[0]) && a[1]) commandeResultat(a[0], a[1], a.includes('--rate'));
  else if (commande === 'retenir' && a[0]) commandeRetenir(a[0], a.includes('--reprendre'));
  else { console.error('usage : prototype.mjs fiche | avis <id> [--reprise] | resultat <id|-> <dossier> [--rate] | retenir <dossier> [--reprendre]'); process.exitCode = 2; }
}
