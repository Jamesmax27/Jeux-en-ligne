#!/usr/bin/env node
// ==========================================================================
// essai-jeu.mjs — jouer vraiment à un jeu, geste par geste, et prouver que
// ses niveaux sont faisables (boucle de nuit : créateur, testeur, relecteur)
//
// Le robot de contrôle (validate-games.mjs --jouer) touche l'écran au hasard :
// il voit les pannes, pas si l'on s'amuse ni si un niveau peut être gagné.
// Ici, le temps du jeu est virtuel (scripts/videos/horloge.mjs) : il n'avance
// que pendant l'essai, et la même liste de gestes redonne exactement la même
// partie. Une IA joue donc comme on rejoue une scène : elle écrit quelques
// gestes, regarde la planche d'images, ajoute les gestes suivants, relance.
// Le jeu n'est jamais modifié ; il est ouvert seul, sans aucun accès réseau.
//
// 1. Jouer :
//      node scripts/essai-jeu.mjs <id> [--niveau n] [--gestes <fichier.json>] [--duree s]
//                                 [--de s] [--a s] [--ecran telephone|ordinateur] [--graine n]
//    Ouvre le jeu au niveau demandé (sauvegarde posée, « Jouer » puis « Continuer »), joue les
//    gestes, et écrit dans captures/<id>/essais/ :
//      planche.png   8 images entre --de et --a (par défaut les 4 dernières secondes), avec leur heure ;
//      fin.png       la dernière image en grand, avec une grille de 0 à 1 pour viser.
//    --version a : joue captures/versions/<id>/a/index.html (deux versions d'un jeu comparées à l'aveugle,
//    docs/boucle/amelioration.md) ; les images vont alors dans captures/<id>/essais-a/.
//    Affiche les boutons visibles (texte et position), les fins de partie signalées par le jeu
//    (gagné ou perdu, et quand) et les erreurs JavaScript.
//    Gestes : liste JSON ; t en secondes depuis le début de la partie, positions de 0 à 1
//      { "t": 0.5, "toucher": [0.5, 0.6] }                    "duree" : maintien en secondes
//      { "t": 1, "glisser": [[0.5, 0.7], [0.2, 0.7]], "duree": 0.4 }
//      { "t": 2, "touche": "ArrowLeft", "duree": 0.5 }
//      { "t": 3, "clic": "Niveau suivant" }                   bouton dont le texte correspond
//      { "t": 0, "tapoter": [0.5, 0.6], "tous": 0.4, "fois": 10 }
//    Un jeu en 3D ne dessine que les images gardées, en pleine qualité (JEL_QUALITE = 2, moteurs/atelier3d.js).
//    Un humain voit, décide et touche en 0,25 s au mieux : des gestes plus rapprochés sont signalés.
//
// 2. Prouver les niveaux :
//      node scripts/essai-jeu.mjs <id> --niveaux [1-20] [--essais 3] [--delai 540]
//    Contrat du jeu : quand window.JEL_ESSAI vaut n (posé avant son code, comme JEL_APERCU), il ouvre
//    aussitôt le niveau n et un joueur automatique le joue avec les mêmes commandes que le joueur
//    (réflexes de 0,25 s, visée imparfaite ; puzzle : la solution trouvée par le solveur, coup par coup),
//    jusqu'à FMG.reportEnd (étoiles obtenues dans window.JEL_ESSAI_ETOILES). Contrat complet :
//    docs/boucle/exigences.md, section 3. Le tableau va aussi dans captures/<id>/essais/niveaux.json.
//    Pour aller vite, l'outil ne laisse dessiner qu'une image sur 20 (sansDessin).
//
// Code de sortie : 0 = tout va bien ; 1 = niveau jamais gagné, erreur du jeu ou gestes illisibles ;
// 2 = panne de l'outil (navigateur absent…). Nécessite Playwright (CHROMIUM_PATH = Chrome ou Edge).
// ==========================================================================

import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { elementsTouchables, horlogeVirtuelle } from './videos/horloge.mjs';
import { derogation } from './derogations-jeux.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAS = 1000 / 60;
const REFLEXE = 0.12;           // deux gestes plus rapprochés : au-dessus de ce que fait un joueur (tapotis compris)
const DUREE_MAX = 300;          // secondes de jeu par essai
const NIVEAU_LIMITE = 240;      // secondes de jeu laissées au joueur automatique pour finir un niveau
const PAGES = 4;                // niveaux joués en parallèle
const DELAI_S = 540;            // preuve des niveaux : l'outil rend la main avant la limite de 10 min d'une commande d'agent

class ErreurEssai extends Error {}

export const ECRANS = {
  telephone: { largeur: 390, hauteur: 790, tactile: true },     // 844 px moins la barre du lanceur
  paysage: { largeur: 844, hauteur: 336, tactile: true },       // jeux en paysage (derogations-jeux.mjs)
  ordinateur: { largeur: 1280, hauteur: 670, tactile: false },
};

// --------------------------------------------------------------------------
// Gestes : de la liste écrite à des événements datés en pas de 1/60 s.
// --------------------------------------------------------------------------

export function programmer(gestes) {
  if (!Array.isArray(gestes)) throw new ErreurEssai('gestes : une liste JSON est attendue');
  const evenements = [], remarques = [];
  const pas = (t) => Math.max(0, Math.round(t * 60));
  const poser = (t, ev) => evenements.push({ p: pas(t), n: evenements.length, ...ev });
  const point = (g, p) => {
    if (!Array.isArray(p) || p.length !== 2 || p.some((v) => typeof v !== 'number' || v < 0 || v > 1)) throw new ErreurEssai(`geste illisible (positions de 0 à 1) : ${JSON.stringify(g)}`);
    return { x: p[0], y: p[1] };
  };
  const contacts = [];
  let doigt = 0;
  for (const g of gestes) {
    const t = Number(g?.t);
    if (!Number.isFinite(t) || t < 0) throw new ErreurEssai(`geste sans "t" valable : ${JSON.stringify(g)}`);
    if (g.touche) { poser(t, { a: 'touche-bas', k: g.touche }); poser(t + (g.duree ?? 0.1), { a: 'touche-haut', k: g.touche }); contacts.push(t); }
    else if (g.toucher) { const d = ++doigt; poser(t, { a: 'bas', d, ...point(g, g.toucher) }); poser(t + Math.max(0.05, g.duree ?? 0.08), { a: 'haut', d }); contacts.push(t); }
    else if (g.tapoter) {
      const n = Math.min(400, Math.max(1, g.fois ?? 5)), tous = Math.max(0.05, g.tous ?? 0.4);
      for (let i = 0; i < n; i++) { const d = ++doigt; poser(t + i * tous, { a: 'bas', d, ...point(g, g.tapoter) }); poser(t + i * tous + Math.min(0.08, tous / 2), { a: 'haut', d }); contacts.push(t + i * tous); }
    } else if (g.glisser) {
      const points = g.glisser.map((p) => point(g, p));
      if (points.length < 2) throw new ErreurEssai(`glisser : deux points au moins : ${JSON.stringify(g)}`);
      const d = ++doigt, duree = Math.max(0.05, g.duree ?? 0.4), n = Math.max(points.length, Math.round(duree * 20));   // 20 positions par seconde : chacune coûte une pause réelle
      for (let i = 0; i <= n; i++) {
        const s = (i / n) * (points.length - 1), k = Math.min(points.length - 2, Math.floor(s)), f = s - k;
        poser(t + (i / n) * duree, { a: i ? 'bouge' : 'bas', d, x: points[k].x + (points[k + 1].x - points[k].x) * f, y: points[k].y + (points[k + 1].y - points[k].y) * f });
      }
      poser(t + duree + (g.tenir ?? 0) + 1 / 60, { a: 'haut', d });
      contacts.push(t);
    } else if (g.clic) poser(t, { a: 'clic', texte: String(g.clic) });
    else throw new ErreurEssai(`geste inconnu (toucher, tapoter, glisser, touche ou clic) : ${JSON.stringify(g)}`);
  }
  contacts.sort((a, b) => a - b);
  const vifs = contacts.filter((t, i) => i && t - contacts[i - 1] < REFLEXE).length;
  if (vifs) remarques.push(`${vifs} geste(s) à moins de ${REFLEXE} s du précédent : plus vite qu'un joueur, ne pas en conclure que le niveau est facile`);
  evenements.sort((a, b) => a.p - b.p || a.n - b.n);
  return { evenements, remarques, fin: evenements.length ? evenements.at(-1).p / 60 : 0 };
}

/** « 1-20 », « 3 » ou « 1,5,20 » → liste de niveaux. */
export function lireNiveaux(texte, nombre) {
  if (!texte) return Array.from({ length: nombre }, (_, i) => i + 1);
  const liste = String(texte).split(',').flatMap((m) => {
    const [a, b] = m.split('-').map(Number);
    if (!Number.isInteger(a) || a < 1 || (b !== undefined && (!Number.isInteger(b) || b < a))) throw new ErreurEssai(`niveaux illisibles : « ${texte} » (ex. 1-20 ou 1,5,20)`);
    return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i);
  });
  return [...new Set(liste)].filter((n) => !nombre || n <= nombre);
}

// --------------------------------------------------------------------------
// Navigateur et page du jeu
// --------------------------------------------------------------------------

export async function lancerNavigateur() {
  let playwright;
  try { playwright = await import('playwright'); } catch { throw Object.assign(new Error('Playwright absent (npm install --no-save playwright)'), { panne: true }); }
  try {
    return await playwright.chromium.launch({
      ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
      args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--autoplay-policy=no-user-gesture-required'],
    });
  } catch (e) { throw Object.assign(new Error(`navigateur impossible à lancer : ${e.message.split('\n')[0]}`), { panne: true }); }
}

/**
 * Dessins sautés. Preuve des niveaux : le dessin prend presque tout le temps de calcul sans carte graphique, et personne ne
 * regarde. Envoyée dans la page : les fonctions de dessin ne font rien quand window.__essaiSaute est vrai.
 * Les toiles hors de la page (dessins préparés, cartes de collision) dessinent toujours, et tout est rétabli
 * si le jeu relit les pixels d'une toile affichée (coloriage).
 * Gestes : seule la 3D est concernée (tout y est redessiné à chaque image), entre deux images gardées.
 */
function sansDessin(tout) {
  let permis = true;
  const poser = (Classe, noms) => {
    if (!Classe) return;
    for (const nom of noms) {
      const vrai = Classe.prototype[nom];
      if (typeof vrai !== 'function') continue;
      Classe.prototype[nom] = function (...a) { return permis && window.__essaiSaute && this.canvas && this.canvas.isConnected ? undefined : vrai.apply(this, a); };
    }
  };
  if (tout) poser(window.CanvasRenderingContext2D, ['fill', 'stroke', 'fillRect', 'strokeRect', 'clearRect', 'drawImage', 'fillText', 'strokeText']);
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) poser(C, ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements', 'clear']);
  if (!tout) return;
  const animations = document.getAnimations.bind(document);
  document.getAnimations = () => (window.__essaiSaute ? [] : animations());
  const lire = CanvasRenderingContext2D.prototype.getImageData;
  CanvasRenderingContext2D.prototype.getImageData = function (...a) { if (this.canvas && this.canvas.isConnected) permis = false; return lire.apply(this, a); };
}

export async function servir(html) {
  const serveur = createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' }).end(html); });
  await new Promise((ok) => serveur.listen(0, '127.0.0.1', ok));
  return { adresse: `http://127.0.0.1:${serveur.address().port}/`, fermer: () => new Promise((ok) => { serveur.closeAllConnections?.(); serveur.close(ok); }) };
}

export async function ouvrir(navigateur, adresse, { ecran, graine, sauvegardes = {}, essai = 0 }) {
  const contexte = await navigateur.newContext({
    viewport: { width: ecran.largeur, height: ecran.hauteur }, deviceScaleFactor: 1,
    isMobile: ecran.tactile, hasTouch: ecran.tactile, locale: 'fr-FR', timezoneId: 'Europe/Paris', serviceWorkers: 'block',
  });
  const page = await contexte.newPage();
  const erreurs = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  await page.route('**/*', (route) => (route.request().url().startsWith(adresse) ? route.continue() : route.abort()));
  await page.addInitScript(horlogeVirtuelle, { graine, sauvegardes });
  await page.addInitScript((n) => { window.JEL_LANG = 'fr'; if (n) window.JEL_ESSAI = n; }, essai);
  if (!essai) await page.addInitScript(() => { window.JEL_QUALITE = 2; });
  await page.addInitScript(sansDessin, !!essai);
  // Un jeu qui tire sa graine de l'heure change aussi de hasard à chaque essai (l'horloge virtuelle part d'une date fixe).
  await page.addInitScript((g) => { const heure = Date.now; Date.now = () => heure() + g * 1009; }, graine);
  await page.goto(`${adresse}?lang=fr`, { waitUntil: 'load' });
  if (!essai) await page.evaluate(() => {   // sons demandés aux ateliers (moteurs/sons.js) : personne ne les entend, on les compte
    const s = window.JEL_SON; if (!s) return;
    window.__essaiSons = {};
    for (const nom of ['jouer', 'voix', 'musique', 'boucle']) { const vrai = s[nom]; s[nom] = function (quoi, ...a) { if (quoi) { const cle = nom === 'jouer' ? quoi : `${nom} ${quoi}`; window.__essaiSons[cle] = (window.__essaiSons[cle] || 0) + 1; } return vrai.call(s, quoi, ...a); }; }
  });
  await page.waitForTimeout(essai ? 100 : 400);   // polices et images intégrées décodées
  // gardee : une image va être prise juste après ; sinon, un jeu en 3D peut sauter son dessin.
  const avancer = (n, gardee = false) => page.evaluate(({ k, pas, essai: e, g }) => { for (let i = 0; i < k; i++) { window.__essaiSaute = e ? i % 20 !== 0 : !(g && i >= k - 2); window.__fmgHorloge.avancer(pas); } }, { k: n, pas: PAS, essai: !!essai, g: gardee });
  return {
    page, contexte, erreurs, avancer,
    etat: () => page.evaluate(() => window.__fmgHorloge.etat()),
    souffle: () => page.evaluate(() => window.__fmgHorloge.souffle()),
    boutons: (cible = {}) => page.evaluate(elementsTouchables, cible),
  };
}

function pointeurs(jeu, cdp, ecran) {
  const doigts = new Map();
  const px = (ev) => ({ x: Math.round(ev.x * ecran.largeur), y: Math.round(ev.y * ecran.hauteur) });
  const contact = (id, p) => ({ id: id % 10, x: p.x, y: p.y, radiusX: 9, radiusY: 9, force: 1 });
  const points = () => [...doigts].map(([id, p]) => contact(id, p));
  if (ecran.tactile) {
    return {
      bas: async (ev) => { doigts.set(ev.d, px(ev)); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points() }); },
      bouge: async (ev) => { if (!doigts.has(ev.d)) return; doigts.set(ev.d, px(ev)); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points() }); },
      haut: async (ev) => { const p = doigts.get(ev.d); if (!p) return; doigts.delete(ev.d); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: doigts.size ? [contact(ev.d, p)] : [] }); },
    };
  }
  return {
    bas: async (ev) => { const p = px(ev); doigts.set(ev.d, p); await jeu.page.mouse.move(p.x, p.y); await jeu.page.mouse.down(); },
    bouge: async (ev) => { if (!doigts.has(ev.d)) return; const p = px(ev); await jeu.page.mouse.move(p.x, p.y); },
    haut: async (ev) => { if (doigts.delete(ev.d)) await jeu.page.mouse.up(); },
  };
}

/** Boutons touchés comme un joueur, et passage de l'écran titre à la partie (« Jouer », puis « Continuer »). */
export async function commandes(jeu, ecran) {
  const cdp = await jeu.contexte.newCDPSession(jeu.page);
  const doigt = pointeurs(jeu, cdp, ecran);
  const taper = async (el) => { const ev = { d: 999, x: el.x / ecran.largeur, y: el.y / ecran.hauteur }; await doigt.bas(ev); await jeu.souffle(); await jeu.avancer(4); await doigt.haut(ev); await jeu.souffle(); };
  const cliquer = async (textes, attente = 1.5) => {
    for (let t = 0; t <= attente; t += 0.1) {
      for (const texte of textes) { const [el] = await jeu.boutons({ texte }); if (el) { await taper(el); return texte; } }
      await jeu.avancer(6);
    }
    return null;
  };
  const demarrer = async (reprendre) => {
    const jouer = await cliquer(['Jouer', 'Commencer', "C'est parti", 'Démarrer', 'Partir', 'Go']);
    if (reprendre) await jeu.avancer(12);
    const continuer = reprendre ? await cliquer(['Continuer']) : null;
    await jeu.avancer(6);
    return { jouer, continuer };
  };
  return { cdp, doigt, taper, cliquer, demarrer };
}

// --------------------------------------------------------------------------
// 1. Jouer des gestes
// --------------------------------------------------------------------------

async function jouer(navigateur, adresse, id, o) {
  const ecran = ECRANS[o.ecran];
  const { evenements, remarques, fin } = programmer(o.gestes);
  const duree = Math.min(DUREE_MAX, o.duree ?? Math.max(4, fin + 2));
  const a = Math.min(duree, o.a ?? duree), de = Math.max(0, Math.min(a, o.de ?? a - 4));
  const sauvegardes = o.niveau > 1 ? { [`save_${id}`]: JSON.stringify({ v: 1, niveau: o.niveau, score: 0, options: {} }) } : {};
  const jeu = await ouvrir(navigateur, adresse, { ecran, graine: o.graine, sauvegardes });
  const { cdp, doigt, taper, demarrer } = await commandes(jeu, ecran);
  // Jusqu'en pleine partie : « Jouer », puis « Continuer » (sauvegarde du niveau demandé).
  await jeu.avancer(60);
  if (!o.titre) {
    const { jouer: lance, continuer } = await demarrer(o.niveau > 1);
    if (o.niveau > 1 && !continuer) remarques.push('fenêtre « Continuer » absente : le jeu a peut-être démarré au niveau 1');
    if (!lance) remarques.push('aucun bouton « Jouer » trouvé : le temps 0 est l\'écran titre');
  }
  await jeu.avancer(2, true);   // première image dessinée
  const depart = (await jeu.etat()).t;
  const total = Math.round(duree * 60);
  const vues = Array.from({ length: 8 }, (_, i) => Math.min(total - 1, Math.round((de + ((a - de) * i) / 7) * 60)));
  const images = [];
  const photo = async () => (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 82, captureBeyondViewport: false, optimizeForSpeed: true })).data;
  let p = 0, k = 0, v = 0;
  while (p < total) {
    let geste = false;
    for (; k < evenements.length && evenements[k].p <= p; k++) {
      const ev = evenements[k];
      if (ev.a === 'touche-bas') await jeu.page.keyboard.down(ev.k);
      else if (ev.a === 'touche-haut') await jeu.page.keyboard.up(ev.k);
      else if (ev.a === 'clic') { const [el] = await jeu.boutons({ texte: ev.texte }); if (el) await taper(el); else remarques.push(`à ${(p / 60).toFixed(1)} s, pas de bouton « ${ev.texte} » à l'écran`); }
      else await doigt[ev.a](ev);
      geste = true;
    }
    if (geste) await jeu.souffle();
    while (v < vues.length && vues[v] <= p) { images.push({ t: p / 60, data: await photo() }); v++; }
    const suivant = Math.min(total, evenements[k]?.p ?? total, vues[v] > p ? vues[v] : total, p + 30);
    const n = Math.max(1, suivant - p);
    await jeu.avancer(n, p + n === vues[v] || p + n >= total);
    p += n;
  }
  const etat = await jeu.etat();
  const derniere = await photo();
  const sons = await jeu.page.evaluate(() => window.__essaiSons || null);
  const boutons = (await jeu.boutons()).slice(0, 25).map((b) => ({ texte: b.texte || b.id || b.classe, x: +(b.x / ecran.largeur).toFixed(3), y: +(b.y / ecran.hauteur).toFixed(3), largeur: b.l, hauteur: b.h }));
  await jeu.contexte.close();
  return {
    duree, images, derniere, boutons, remarques, sons,
    fins: etat.fins.map((f) => ({ t: +((f.t - depart) / 1000).toFixed(2), gagne: f.gagne, niveau: f.niveau })),
    erreurs: [...new Set([...jeu.erreurs, ...etat.erreurs])].slice(0, 5),
  };
}

/** Planche des images datées et dernière image avec sa grille, composées dans le navigateur. */
async function composer(navigateur, dossier, r, ecran) {
  const page = await (await navigateur.newContext({ deviceScaleFactor: 1 })).newPage();
  const large = ecran.largeur > ecran.hauteur;
  const l = large ? 480 : 260, h = Math.round((l * ecran.hauteur) / ecran.largeur), colonnes = large ? 2 : 4;
  await page.setViewportSize({ width: colonnes * (l + 6) + 6, height: Math.ceil(r.images.length / colonnes) * (h + 28) + 6 });
  await page.setContent(`<body style="margin:0;background:#222;font:700 16px sans-serif;color:#fff"><div style="display:grid;grid-template-columns:repeat(${colonnes},${l}px);gap:6px;padding:6px">${
    r.images.map((i) => `<figure style="margin:0"><figcaption style="height:22px">${i.t.toFixed(2)} s</figcaption><img width="${l}" height="${h}" src="data:image/jpeg;base64,${i.data}"></figure>`).join('')}</div></body>`, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(dossier, 'planche.png') });
  await page.setViewportSize({ width: ecran.largeur, height: ecran.hauteur });
  const traits = Array.from({ length: 9 }, (_, i) => (i + 1) / 10).map((x) => {
    const px = Math.round(x * ecran.largeur), py = Math.round(x * ecran.hauteur);
    return `<i style="left:${px}px;top:0;width:1px;height:100%"></i><i style="top:${py}px;left:0;height:1px;width:100%"></i><b style="left:${px + 2}px;top:1px">${x.toFixed(1)}</b><b style="top:${py + 1}px;left:2px">${x.toFixed(1)}</b>`;
  }).join('');
  await page.setContent(`<style>body{margin:0;overflow:hidden}i{position:absolute;background:#fff8;outline:1px solid #0003}b{position:absolute;font:700 11px sans-serif;color:#fff;background:#000a;padding:0 2px}</style><img style="display:block" width="${ecran.largeur}" height="${ecran.hauteur}" src="data:image/jpeg;base64,${r.derniere}">${traits}`, { waitUntil: 'load' });
  await page.screenshot({ path: path.join(dossier, 'fin.png') });
  await page.context().close();
}

// --------------------------------------------------------------------------
// 2. Joueur automatique : chaque niveau est-il faisable ?
// --------------------------------------------------------------------------

async function essayerNiveau(navigateur, adresse, ecran, niveau, graine, limiteReelle) {
  const jeu = await ouvrir(navigateur, adresse, { ecran, graine, essai: niveau });
  try {
    for (let s = 0; s < NIVEAU_LIMITE; s += 1) {
      if (Date.now() > limiteReelle) return { etat: 'interrompu', duree: s };
      await jeu.avancer(60);
      const { fins, erreurs, t } = await jeu.etat();
      const casse = [...jeu.erreurs, ...erreurs][0];
      if (casse) return { etat: 'erreur', duree: t / 1000, detail: casse };
      if (fins.length) {
        const etoiles = await jeu.page.evaluate(() => window.JEL_ESSAI_ETOILES);
        return { etat: fins[0].gagne ? 'gagné' : 'perdu', duree: fins[0].t / 1000, niveau: fins[0].niveau, etoiles: fins[0].gagne && Number.isFinite(etoiles) ? etoiles : null };
      }
    }
    return { etat: 'sans fin', duree: NIVEAU_LIMITE };
  } finally { await jeu.contexte.close(); }
}

/** Bilan d'un niveau d'après ses essais : ok (gagné au moins une fois), rate, attention. */
export function juger(niveau, essais) {
  const gagnes = essais.filter((e) => e.etat === 'gagné');
  const erreur = essais.find((e) => e.etat === 'erreur');
  const mauvais = essais.find((e) => e.niveau != null && e.niveau !== niveau);
  const r = { niveau, gagnes: gagnes.length, essais: essais.length, duree: gagnes.length ? Math.round(gagnes.reduce((s, e) => s + e.duree, 0) / gagnes.length) : null, etoiles: gagnes.some((e) => e.etoiles != null) ? Math.max(...gagnes.map((e) => e.etoiles ?? 0)) : null, etats: essais.map((e) => e.etat), ok: gagnes.length > 0 && !erreur, remarque: '' };
  if (!essais.length) r.remarque = 'pas encore joué : délai de l\'outil atteint (relancer avec moins de niveaux ou --delai)';
  else if (erreur) r.remarque = `erreur JavaScript : ${erreur.detail}`;
  else if (mauvais) { r.ok = false; r.remarque = `le jeu a joué le niveau ${mauvais.niveau} au lieu du ${niveau} (JEL_ESSAI)`; }
  else if (!gagnes.length) r.remarque = essais.every((e) => e.etat === 'sans fin') ? `aucune fin en ${NIVEAU_LIMITE} s de jeu : JEL_ESSAI ignoré, ou joueur automatique bloqué` : essais.some((e) => e.etat === 'interrompu') ? 'essai interrompu (temps de l\'outil)' : 'jamais gagné par le joueur automatique';
  else if (niveau <= 3 && gagnes.length < essais.length) r.remarque = 'un des trois premiers niveaux : devrait se gagner à chaque fois';
  else if (r.duree > 180) r.remarque = 'plus de 3 minutes';
  else if (r.etoiles !== null && r.etoiles < 3) r.remarque = `${r.etoiles} étoile(s) au mieux : montrer que 3 sont possibles`;
  return r;
}

async function prouver(navigateur, adresse, ecran, niveaux, essais, delai) {
  const limite = Date.now() + delai * 1000;
  // Un premier essai de chaque niveau, puis un deuxième, puis un troisième : si le temps manque, chaque niveau a été joué.
  const file = Array.from({ length: essais }, (_, g) => niveaux.map((n) => ({ n, g: g + 1 }))).flat();
  const faits = new Map(niveaux.map((n) => [n, []]));
  await Promise.all(Array.from({ length: Math.min(PAGES, file.length) }, async () => {
    for (let t; (t = file.shift());) {
      const deja = faits.get(t.n);
      if (deja.some((x) => x.etat === 'erreur' || x.etat === 'sans fin') || (deja.length && Date.now() > limite)) continue;
      deja.push(await essayerNiveau(navigateur, adresse, ecran, t.n, t.g * 101 + t.n, limite));
    }
  }));
  return niveaux.map((n) => juger(n, faits.get(n).filter((x, _, tous) => x.etat !== 'interrompu' || tous.length === 1)));
}

// --------------------------------------------------------------------------

/** Fichier du jeu : celui du dépôt, ou une version préparée par scripts/ameliorer-jeu.mjs. */
const fichierDe = (o) => (o.version ? path.join(RACINE, 'captures', 'versions', o.id, o.version, 'index.html') : path.join(RACINE, 'games', o.id, 'index.html'));

function lireArguments(args) {
  const o = { ecran: '', graine: 1, niveau: 1, gestes: [], essais: 3, delai: DELAI_S, version: '' };
  const nombre = (v, nom) => { const n = Number(v); if (!Number.isFinite(n)) throw new ErreurEssai(`${nom} : nombre attendu`); return n; };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--niveaux') { o.niveaux = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : ''; }
    else if (a === '--gestes') o.fichier = args[++i];
    else if (a === '--ecran') o.ecran = args[++i];
    else if (a === '--version') { o.version = String(args[++i] || ''); if (!/^[a-z0-9]{1,12}$/.test(o.version)) throw new ErreurEssai(`version illisible : « ${o.version} »`); }
    else if (a === '--titre') o.titre = true;       // rester sur l'écran titre
    else if (['--niveau', '--duree', '--de', '--a', '--graine', '--essais', '--delai'].includes(a)) o[a.slice(2)] = nombre(args[++i], a);
    else if (a.startsWith('--')) throw new ErreurEssai(`option inconnue : ${a}`);
    else if (!o.id) o.id = a;
  }
  if (!o.id || !/^[a-z0-9-]+$/.test(o.id) || !existsSync(fichierDe(o))) throw new ErreurEssai(`jeu introuvable : « ${o.id || ''}${o.version ? `, version ${o.version}` : ''} » (usage en tête du fichier)`);
  if (!o.ecran) o.ecran = derogation(o.id).paysage ? 'paysage' : 'telephone';
  if (!ECRANS[o.ecran]) throw new ErreurEssai(`écran inconnu : ${o.ecran} (telephone, ordinateur ou paysage)`);
  return o;
}

async function principal(args) {
  const o = lireArguments(args);
  const html = await readFile(fichierDe(o));
  const essais = o.version ? `essais-${o.version}` : 'essais';
  const dossier = path.join(RACINE, 'captures', o.id, essais);
  await mkdir(dossier, { recursive: true });
  if (o.fichier) {
    let texte;
    try { texte = await readFile(path.resolve(o.fichier), 'utf8'); } catch { throw new ErreurEssai(`gestes introuvables : ${o.fichier}`); }
    try { o.gestes = JSON.parse(texte); } catch (e) { throw new ErreurEssai(`${o.fichier} : JSON illisible (${e.message})`); }
    programmer(o.gestes);   // erreurs de gestes signalées avant d'ouvrir le navigateur
  }
  const navigateur = await lancerNavigateur();
  const serveur = await servir(html);
  try {
    if (o.niveaux !== undefined) {
      if (!/\bJEL_ESSAI\b/.test(html)) { console.log('ERREUR : le jeu ne connaît pas window.JEL_ESSAI (joueur automatique, docs/boucle/exigences.md, section 3).'); return 1; }
      const fiche = JSON.parse(await readFile(path.join(RACINE, 'games', o.id, 'game.json'), 'utf8').catch(() => '{}'));
      const niveaux = lireNiveaux(o.niveaux, fiche.niveaux || 0);
      if (!niveaux.length) throw new ErreurEssai('aucun niveau à essayer ("niveaux" absent de game.json ?)');
      const r = await prouver(navigateur, serveur.adresse, ECRANS[o.ecran], niveaux, Math.max(1, Math.min(9, o.essais)), o.delai);
      await mkdir(dossier, { recursive: true });      // le robot (validate-games.mjs --jouer) vide captures/<id>/ : lancé en même temps, il faisait perdre toute la preuve
      await writeFile(path.join(dossier, 'niveaux.json'), JSON.stringify(r, null, 1));
      console.log('Niveau | Gagné | Durée | Étoiles | Remarque');
      for (const x of r) console.log(`${String(x.niveau).padStart(6)} | ${x.gagnes}/${x.essais}   | ${x.duree === null ? '  —  ' : `${String(x.duree).padStart(3)} s`} | ${String(x.etoiles ?? '—').padStart(4)}    | ${x.ok ? '' : '✗ '}${x.remarque}`);
      const rates = r.filter((x) => !x.ok);
      for (const x of rates) console.log(`ERREUR : niveau ${x.niveau} : ${x.remarque}`);
      console.log(rates.length ? `\n${rates.length} niveau(x) sans preuve : ${rates.map((x) => x.niveau).join(', ')}.` : `\nNiveaux : tout est bon (${r.length} gagné(s) par le joueur automatique).`);
      return rates.length ? 1 : 0;
    }
    const r = await jouer(navigateur, serveur.adresse, o.id, o);
    await composer(navigateur, dossier, r, ECRANS[o.ecran]);
    const ici = `captures/${o.id}/${essais}`;
    console.log(`${o.id}${o.version ? ` (version ${o.version})` : ''}, niveau ${o.niveau}, ${r.duree.toFixed(1)} s de jeu (${o.ecran}). Images : ${ici}/planche.png (de ${r.images[0]?.t.toFixed(1)} à ${r.images.at(-1)?.t.toFixed(1)} s), ${ici}/fin.png (grille).`);
    console.log(r.fins.length ? `Fins de partie : ${r.fins.map((f) => `${f.gagne ? 'GAGNÉ' : 'PERDU'} à ${f.t} s (niveau ou score ${f.niveau})`).join(' ; ')}` : 'Partie en cours : aucune fin signalée.');
    console.log(`Boutons visibles : ${r.boutons.map((b) => `« ${b.texte} » [${b.x}, ${b.y}] ${b.largeur}×${b.hauteur}`).join(' ; ') || 'aucun'}`);
    if (r.sons) console.log(`Sons demandés : ${Object.entries(r.sons).map(([nom, n]) => `${nom} ×${n}`).join(', ') || 'aucun (le jeu est muet)'}`);
    for (const m of r.remarques) console.log(`attention : ${m}`);
    for (const e of r.erreurs) console.log(`ERREUR : ${e}`);
    return r.erreurs.length ? 1 : 0;
  } finally {
    await serveur.fermer();
    await navigateur.close().catch(() => {});
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  principal(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => {
    console.error(e instanceof ErreurEssai ? `ERREUR : ${e.message}` : `Panne de l'outil : ${e.stack || e.message}`);
    process.exitCode = e instanceof ErreurEssai ? 1 : 2;
  });
}
