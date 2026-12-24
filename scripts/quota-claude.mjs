#!/usr/bin/env node
// ==========================================================================
// quota-claude.mjs — part de l'abonnement Claude utilisée par la boucle de nuit
//
// Décision du propriétaire (23 décembre 2026) : la boucle peut prendre jusqu'à 25 % de la limite
// de la semaine (variable GitHub QUOTA_BOUCLE, 25 par défaut). Au-delà, elle fabrique moins de
// jeux, ou aucun, jusqu'à ce que les passages les plus anciens sortent des 7 derniers jours.
//
// Mesure : l'action de Claude écrit la session de chaque agent dans
// $RUNNER_TEMP/claude-execution-output.json (réécrit à chaque agent). On y lit le coût équivalent
// en dollars (rien n'est facturé : c'est un abonnement), le nombre de tours, la durée, le contexte
// de départ et le pourcentage de la semaine déjà utilisé par tout le compte. Ce pourcentage avance
// par pas de 1 % et compte aussi l'usage du propriétaire : la part de la boucle est donc tirée du
// coût (COUT_PAR_POINT dollars pour 1 % de la semaine).
//
// Commandes (boucle-de-nuit.yml) :
//   relever <agent> [--fichier <f>] [--dossier <d>]
//          après chaque agent : range son relevé dans <d>/<agent>.json (par défaut
//          $RUNNER_TEMP/quota) ; une session déjà relevée (agent sauté) est ignorée. Ne fait jamais
//          échouer la boucle.
//   permis <historique> <nombre> [--budget <pct>] [--dossier <relevés du passage>]
//          nombre de jeux que le budget permet encore (0 à <nombre>), sur la sortie standard ;
//          l'explication sur la sortie d'erreur.
//   bilan <dossier> <historique> [--budget <pct>] [--passage <n°>] [--jeux <n>]
//          ajoute le passage à l'historique (JSON, HISTORIQUE_JOURS jours) et écrit le tableau du
//          résumé du passage (markdown) sur la sortie standard.
// ==========================================================================

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const BUDGET = 25;             // % de la semaine
// Mesuré du 20 au 23 décembre 2026 : 173 $ équivalents pour 5 points en 4 passages. À refaire si l'abonnement change.
export const COUT_PAR_POINT = 35;
export const COUT_JEU = 70;           // $ équivalents d'un jeu tant que l'historique n'en a mesuré aucun (mesuré le 24 décembre 2026 sur quatre jeux : 50 à 75 en solo, 90 en temps réel)
export const SEMAINE_PLEINE = 0.93;   // tout le compte : au-delà, un jeu commencé risque d'être coupé en route
const HISTORIQUE_JOURS = 35;
const JOUR = 24 * 3600 * 1000;

const lire = (f, defaut) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return defaut; } };
const arrondi = (n, d = 1) => Number(n.toFixed(d));

/** Relevé d'une session : liste de messages écrite par l'action (tableau JSON), ou résultat seul. */
export function resumer(messages, agent, maintenant = Date.now()) {
  const liste = Array.isArray(messages) ? messages : [messages];
  const resultat = liste.findLast((m) => m?.type === 'result') || {};
  const semaine = [];
  for (const m of liste) {
    const s = m?.type === 'rate_limit_event' ? m.rate_limit_info?.unifiedWindows?.seven_day : null;
    if (typeof s?.utilization === 'number') semaine.push({ part: s.utilization, fin: Number(s.resetsAt) * 1000 || null });
  }
  const premier = liste.find((m) => m?.type === 'assistant' && m.message?.usage)?.message.usage;
  return {
    agent,
    session: resultat.session_id || liste.find((m) => m?.session_id)?.session_id || '',
    // Le modèle qui a fait le travail : Claude Code en appelle parfois un petit, nommé en premier, pour un détail.
    modele: Object.entries(resultat.modelUsage || {}).sort((x, y) => (y[1].costUSD || 0) - (x[1].costUSD || 0))[0]?.[0] || '',
    tours: resultat.num_turns || 0,
    minutes: arrondi((resultat.duration_ms || 0) / 60000),
    cout: arrondi(resultat.total_cost_usd || 0, 2),
    depart: premier ? (premier.input_tokens || 0) + (premier.cache_creation_input_tokens || 0) + (premier.cache_read_input_tokens || 0) : 0,
    erreur: resultat.type ? Boolean(resultat.is_error) || resultat.subtype !== 'success' : true,
    semaine: semaine.length ? { debut: semaine[0].part, fin: semaine.at(-1).part, remise: semaine.at(-1).fin } : null,
    date: new Date(maintenant).toISOString(),
  };
}

export function lireReleves(dossier) {
  const releves = [];
  const parcourir = (d) => {
    if (!dossier || !fs.existsSync(d)) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) parcourir(p);
      else if (e.name.endsWith('.json')) { const r = lire(p, null); if (r?.agent) releves.push(r); }
    }
  };
  parcourir(dossier);
  return releves.sort((a, b) => a.date.localeCompare(b.date));
}

const lireHistorique = (f) => { const h = lire(f, []); return Array.isArray(h) ? h.filter((p) => p && p.date && Number.isFinite(p.cout)) : []; };
const recents = (historique, maintenant) => historique.filter((p) => maintenant - Date.parse(p.date) < 7 * JOUR);
const total = (liste) => liste.reduce((s, x) => s + (x.cout || 0), 0);

/** Nombre de jeux permis par le budget des 7 derniers jours. */
export function permis({ historique, nombre, budget = BUDGET, releves = [], maintenant = Date.now() }) {
  const utilise = (total(recents(historique, maintenant)) + total(releves)) / COUT_PAR_POINT;
  const mesures = historique.filter((p) => p.jeux > 0).slice(-5);
  const parJeu = (mesures.length ? total(mesures) / mesures.reduce((s, p) => s + p.jeux, 0) : COUT_JEU) / COUT_PAR_POINT;
  const semaine = releves.map((r) => r.semaine).filter(Boolean).at(-1);
  if (semaine && semaine.fin >= SEMAINE_PLEINE && (!semaine.remise || semaine.remise > maintenant)) {
    return { jeux: 0, utilise, parJeu, raison: `la limite de la semaine du compte est utilisée à ${Math.round(semaine.fin * 100)} % : un jeu commencé risquerait d'être coupé en route` };
  }
  let jeux = nombre;
  while (jeux > 0 && utilise + jeux * parJeu > budget) jeux--;
  const detail = `boucle : ${arrondi(utilise)} % de la semaine sur 7 jours, budget ${budget} %, environ ${arrondi(parJeu)} % par jeu`;
  return { jeux, utilise, parJeu, raison: jeux < nombre ? `budget de la semaine atteint (${detail})` : detail };
}

/** Passage à ranger dans l'historique et tableau du résumé. */
export function bilan({ releves, historique, budget = BUDGET, passage = '', jeux = 0, maintenant = Date.now() }) {
  const garde = historique.filter((p) => maintenant - Date.parse(p.date) < HISTORIQUE_JOURS * JOUR && (!passage || p.passage !== passage));
  const suite = releves.length
    ? [...garde, { passage, date: new Date(maintenant).toISOString(), jeux, cout: arrondi(total(releves), 2), agents: releves.length }]
    : garde;
  const lignes = ['## Quota Claude', ''];
  if (!releves.length) lignes.push('Aucun agent lancé pendant ce passage.');
  else {
    lignes.push('| Agent | Modèle | Tours | Durée | Départ | Coût équivalent |', '| --- | --- | ---: | ---: | ---: | ---: |');
    for (const r of releves) {
      lignes.push(`| ${r.agent}${r.erreur ? ' ⚠️' : ''} | ${r.modele || '?'} | ${r.tours} | ${r.minutes} min | ${Math.round(r.depart / 1000)} k | ${r.cout.toFixed(2)} $ |`);
    }
    const cout = total(releves);
    lignes.push('', `**Ce passage :** environ ${arrondi(cout / COUT_PAR_POINT)} % de la limite de la semaine (${cout.toFixed(0)} $ équivalents, compris dans l'abonnement).`);
  }
  const semaine = total(recents(suite, maintenant)) / COUT_PAR_POINT;
  lignes.push('', `**7 derniers jours :** environ ${arrondi(semaine)} % pour la boucle, sur ${budget} % permis (variable \`QUOTA_BOUCLE\`).`);
  const compte = releves.map((r) => r.semaine).filter(Boolean).at(-1);
  if (compte) lignes.push('', `**Tout le compte :** ${Math.round(compte.fin * 100)} % de la semaine utilisés${compte.remise ? `, remise à zéro le ${new Date(compte.remise).toISOString().slice(0, 16).replace('T', ' à ')} UTC` : ''}.`);
  return { historique: suite, texte: `${lignes.join('\n')}\n` };
}

function options(args) {
  const o = { _: [] };
  for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i]; else o._.push(args[i]);
  return o;
}
const budgetDe = (v) => { const n = parseInt(String(v ?? '').replace(/[^\d]/g, ''), 10); return n > 0 && n <= 100 ? n : BUDGET; };

function principal([commande, ...reste]) {
  const o = options(reste);
  const temp = process.env.RUNNER_TEMP || '.';
  if (commande === 'relever') {
    // Jamais bloquant : un relevé manquant ne doit pas faire perdre un jeu.
    try {
      const agent = String(o._[0] || 'agent').replace(/[^a-z0-9-]/gi, '-');
      const messages = lire(o.fichier || path.join(temp, 'claude-execution-output.json'), null);
      if (!messages) { console.log(`Quota (${agent}) : pas de session à relever.`); return 0; }
      const dossier = o.dossier || path.join(temp, 'quota');
      const r = resumer(messages, agent);
      if (r.session && lireReleves(dossier).some((x) => x.session === r.session)) { console.log(`Quota (${agent}) : session déjà relevée.`); return 0; }
      fs.mkdirSync(dossier, { recursive: true });
      fs.writeFileSync(path.join(dossier, `${agent}.json`), JSON.stringify(r, null, 2));
      console.log(`Quota (${agent}) : ${r.modele || '?'}, ${r.tours} tours, ${r.minutes} min, ${r.cout} $ équivalents, départ à ${Math.round(r.depart / 1000)} k tokens${r.semaine ? `, compte à ${Math.round(r.semaine.fin * 100)} % de la semaine` : ''}`);
    } catch (e) { console.log(`::warning::Relevé du quota impossible : ${e.message}`); }
    return 0;
  }
  if (commande === 'permis') {
    const nombre = Math.max(0, parseInt(o._[1], 10) || 0);
    const r = permis({ historique: lireHistorique(o._[0]), nombre, budget: budgetDe(o.budget), releves: lireReleves(o.dossier) });
    console.error(`Quota Claude : ${r.raison}. Jeux permis : ${r.jeux} sur ${nombre}.`);
    console.log(r.jeux);
    return 0;
  }
  if (commande === 'bilan') {
    const r = bilan({ releves: lireReleves(o._[0]), historique: lireHistorique(o._[1]), budget: budgetDe(o.budget), passage: o.passage || '', jeux: parseInt(o.jeux, 10) || 0 });
    fs.mkdirSync(path.dirname(path.resolve(o._[1])), { recursive: true });
    fs.writeFileSync(o._[1], JSON.stringify(r.historique, null, 1));
    process.stdout.write(r.texte);
    return 0;
  }
  console.error('Commandes : relever <agent> ; permis <historique> <nombre> ; bilan <dossier> <historique>');
  return 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) process.exitCode = principal(process.argv.slice(2));
