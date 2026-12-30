#!/usr/bin/env node
// Essai des commandes des jeux de fête sur un téléphone et un ordinateur simulés (navigateur, lancé à la main) :
// choix « au doigt » ou « flèches » (F.regles.commandes, jeu/45-manette.js).
//
//   CHROMIUM_PATH="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" \
//   node sources/fete-commun/outils/essai-commandes.mjs [id…] [--captures <dossier>] [--ensemble <n>] [--parties <liste>]
//
// --parties : telephone (gestes, bouton du haut, choix gardé), manches (doigt tenu d'une manche à l'autre),
// haut (haut de l'écran sur trois petits téléphones), ordinateur ; toutes par défaut.
// Sans identifiant : tous les jeux de fête assemblés dans games/. Un jeu qui ne propose pas le choix est
// contrôlé aussi : aucun bouton en haut, ses commandes d'avant intactes. Densité 1 : à densité 2, Chrome et
// Edge récents décalent les touchers.
import { readFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const args = process.argv.slice(2);
const option = (nom, defaut) => { const i = args.indexOf(nom); return i < 0 ? defaut : args.splice(i, 2)[1]; };
const captures = option('--captures', '');
const ENSEMBLE = Number(option('--ensemble', 4));
const PARTIES = option('--parties', 'telephone,manches,haut,ordinateur').split(',');
const jeux = args.length ? args : readdirSync(path.join(RACINE, 'sources'))
  .filter((id) => { const f = path.join(RACINE, 'sources', id, 'assembler.mjs'); return id !== 'fete-commun' && existsSync(f) && readFileSync(f, 'utf8').includes('fete-commun'); });
if (captures) mkdirSync(captures, { recursive: true });

const pause = (ms) => new Promise((r) => { setTimeout(r, ms); });
const TELEPHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 1 };
let ratees = 0;

async function essayer(nav, id, partie) {
  const dit = [];
  const verifier = (bon, texte, detail) => { if (!bon) ratees++; dit.push(`  ${bon ? '✓' : '✗'}  ${texte}${bon || detail === undefined ? '' : ` — ${JSON.stringify(detail)}`}`); };
  const adresse = pathToFileURL(path.join(RACINE, 'games', id, 'index.html')).href;
  const erreurs = [];
  async function ouvrir(contexte, lang = 'fr') {
    const page = await contexte.newPage();
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.addInitScript((l) => { window.JEL_LANG = l; }, lang);
    await page.goto(adresse);
    await page.waitForFunction(() => window.FETE && window.FETE.ecran === 'titre', null, { timeout: 30000 });
    return page;
  }
  const doigts = new Map();
  async function toucher(page, type, points) {
    if (!doigts.has(page)) doigts.set(page, await page.context().newCDPSession(page));
    await doigts.get(page).send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, n]) => ({ x, y, id: n || 0 })) });
  }
  const lire = (page) => page.evaluate(() => {
    const F = window.FETE, vu = (q) => { const el = document.querySelector(q); if (!el) return null; const r = el.getBoundingClientRect(); return r.width && r.height && getComputedStyle(el).visibility !== 'hidden' ? { x: r.left, y: r.top, d: r.right, b: r.bottom } : null; };
    return { choix: F.manette.choix(), dir: F.manette.direction(), fleches: vu('#fleches'), manette: getComputedStyle(document.getElementById('manette')).display !== 'none',
      bouton: vu('#b-commande'), pause: vu('#b-pause'), centre: vu('#hudCentre'), moi: vu('#hudMoi'), scores: vu('#hudScores'), note: vu('#hudMoiNote'), pastilles: [...document.querySelectorAll('#hudScores .score-eq')].map((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, d: r.right, b: r.bottom }; }), geste: vu('#geste'), action: vu('#actions .action'), ecran: F.ecran, op: F.P.op.fleches };
  });
  const toucherBouton = async (page, q) => { await page.locator(q).tap({ timeout: 5000 }); await pause(120); };
  // Niveau 1 de la carrière, jusqu'au « Partez ! ».
  async function partir(page, clic) {
    await clic('#bJouer');
    if (await page.locator('.jel-reprise, [data-reprise]').count().catch(() => 0)) { /* fenêtre « Continuer » : non utilisée ici */ }
    await clic('#leconGo');
    await page.waitForFunction(() => window.FETE.partie.etat && window.FETE.partie.etat.ph === 1, null, { timeout: 20000 });
  }
  const croise = (a, b) => a && b && a.x < b.d - 0.5 && b.x < a.d - 0.5 && a.y < b.b - 0.5 && b.y < a.b - 0.5;

  const choix = /\n    commandes: '/.test(readFileSync(path.join(RACINE, 'sources', id, 'jeu', '30-regles.js'), 'utf8'));
  let page, e;

  // --- Téléphone tenu droit -------------------------------------------------------------------------
  if (partie === 'telephone') {
  const tel = await nav.newContext({ ...TELEPHONE, viewport: { width: 390, height: 760 } });
  page = await ouvrir(tel);
  await partir(page, (q) => toucherBouton(page, q));
  e = await lire(page);
  verifier(e.choix === choix, 'le jeu assemblé suit ses sources (F.regles.commandes)');
  if (!choix) {
    verifier(!e.bouton && !e.geste, 'pas de choix dans ce jeu : ni bouton en haut, ni geste montré', e);
    dit.push(`     flèches à l'écran : ${e.fleches ? 'oui' : 'non'}`);
  } else {
    verifier(!!e.bouton && e.bouton.d - e.bouton.x >= 44 && e.bouton.b - e.bouton.y >= 44, 'bouton du haut montré, 44 px au moins', e.bouton);
    verifier(!e.fleches && !!e.geste, 'au départ : au doigt, sans flèches, le geste est montré', e);
    if (captures) await page.screenshot({ path: path.join(captures, `${id}-1-geste.png`) });
    // Un glissement vers la droite, n'importe où sur la moitié basse.
    const y = 560;
    await toucher(page, 'touchStart', [[120, y]]);
    for (let i = 1; i <= 6; i++) { await toucher(page, 'touchMove', [[120 + i * 9, y]]); await pause(20); }
    await pause(150);
    e = await lire(page);
    verifier(e.dir[0] === 100 && e.dir[1] === 0 && e.manette, 'le doigt glisse à droite : le joueur part à droite, la manette se voit', e.dir);
    verifier(!e.geste, 'premier glissement : le geste ne se montre plus');
    // Vers le haut, sans lever le doigt.
    for (let i = 1; i <= 10; i++) { await toucher(page, 'touchMove', [[174 - i * 5, y - i * 12]]); await pause(20); }
    await pause(100);
    e = await lire(page);
    verifier(e.dir[1] < -70, 'sans lever le doigt, vers le haut', e.dir);
    if (captures) await page.screenshot({ path: path.join(captures, `${id}-2-doigt.png`) });
    // Un second doigt sur le bouton d'action pendant que le premier dirige.
    // (Bouton pas encore donné au niveau 1 : le même geste en partie libre, où tous les boutons sont là.)
    const auNiveau1 = !!e.action || !(await page.locator('#actions .action').count());
    if (!auNiveau1) {
      await toucher(page, 'touchEnd', []);
      await page.evaluate(() => { const F = window.FETE; F.menus.pause(); document.getElementById('b-accueil').click(); F.aller('titre'); document.getElementById('bLibre').click(); document.getElementById('libGo').click(); });
      await page.waitForFunction(() => window.FETE.ecran === 'jeu' && window.FETE.partie.etat && window.FETE.partie.etat.ph === 1, null, { timeout: 30000 });
      await toucher(page, 'touchStart', [[124, y]]);
      for (let i = 1; i <= 10; i++) { await toucher(page, 'touchMove', [[124, y - i * 12]]); await pause(20); }
      await pause(100);
      e = await lire(page);
      verifier(!!e.action, 'partie libre : le bouton d’action, absent au niveau 1, est là');
    }
    if (e.action) {
      await page.evaluate(() => { const F = window.FETE, avant = F.jeu.action; window.__actions = 0; F.jeu.action = function (n) { window.__actions++; return avant.call(F.jeu, n); }; });
      const cx = (e.action.x + e.action.d) / 2, cy = (e.action.y + e.action.b) / 2;
      await toucher(page, 'touchStart', [[124, y - 120], [cx, cy, 1]]);
      await pause(120);
      const e2 = await lire(page), n = await page.evaluate(() => window.__actions);
      verifier(n >= 1 && e2.dir[1] < -70, 'un second doigt sur le bouton d’action : l’action part, la direction reste', { n, dir: e2.dir });
      await toucher(page, 'touchMove', [[124, y - 120]]);          // un point en moins : ce doigt-là s'est levé
      await pause(60);
      verifier((await lire(page)).dir[1] < -70, 'le doigt de l’action se lève : la direction reste');
    }
    await toucher(page, 'touchEnd', []);
    await pause(100);
    e = await lire(page);
    verifier(!e.dir[0] && !e.dir[1] && !e.manette, 'doigt levé : arrêt', e.dir);

    // Doigt posé, puis bouton du haut : plus rien ne dirige, les flèches arrivent.
    await toucher(page, 'touchStart', [[120, y]]);
    await toucher(page, 'touchMove', [[170, y]]);
    await pause(60);
    await page.evaluate(() => document.getElementById('b-commande').click());
    await pause(150);
    e = await lire(page);
    verifier(!!e.fleches && !e.manette && !e.dir[0] && e.op === true, 'bouton du haut : les flèches arrivent, le doigt resté posé est lâché', e);
    await toucher(page, 'touchEnd', []);
    await toucher(page, 'touchStart', [[195, 420]]);
    await toucher(page, 'touchMove', [[260, 420]]);
    await pause(80);
    e = await lire(page);
    verifier(!e.manette && !e.dir[0], 'aux flèches : glisser sur l’écran ne dirige pas', e.dir);
    await toucher(page, 'touchEnd', []);
    const fx = e.fleches.d - 24, fy = (e.fleches.y + e.fleches.b) / 2;
    await toucher(page, 'touchStart', [[fx, fy]]);
    await pause(80);
    verifier((await lire(page)).dir[0] === 100, 'aux flèches : la flèche de droite dirige');
    if (captures) await page.screenshot({ path: path.join(captures, `${id}-3-fleches.png`) });
    await toucher(page, 'touchEnd', []);

    // Le choix est gardé : on ferme, on rouvre, on continue.
    await page.close();
    page = await ouvrir(tel);
    e = await lire(page);
    verifier(e.op === true, 'jeu rouvert : toujours les flèches', e.op);
    // Options depuis l'écran titre, avant toute partie : retour au doigt, gardé aussi.
    await toucherBouton(page, '#bOptions');
    const avant = await page.locator('#optCommande').textContent();
    await toucherBouton(page, '#optCommande');
    const apres = await page.locator('#optCommande').textContent();
    verifier(avant !== apres && /flèches/.test(avant) && /doigt/.test(apres), 'options : « Commandes » change', { avant, apres });
    await toucherBouton(page, '#optRetour');
    await page.close();
    page = await ouvrir(tel);
    verifier((await lire(page)).op === false, 'choix fait dans les options : gardé après réouverture');
  }
  await tel.close();
  }

  if (choix && partie === 'manches') {
    // --- Doigt tenu d'une manche à l'autre (partie en 3 manches, reprise juste avant la fin de la première) ---
    const tel2 = await nav.newContext({ ...TELEPHONE, viewport: { width: 390, height: 760 } });
    page = await ouvrir(tel2);
    // Entre dans une vraie partie en 3 manches, `recul` pas de simulation avant la fin de la première.
    const entrer = async (pasAvant) => {
      await page.evaluate((recul) => {
        const F = window.FETE, TR = F.TR, SIM = F.SIM, cfg = TR.configMode(SIM, { mode: F.MODES[0], niveau: 1 }, 1, 7);
        const c2 = JSON.parse(JSON.stringify(cfg)); c2.ctl = c2.ctl.map((x) => x || 2);
        const s = new TR.Simulation(SIM, 7, c2), gardes = [];
        while (!s.resultat && s.etat.ph < 2) {
          if (s.etat.ph === 1 && s.k() % 5 === 0) { gardes.push(s.instantane()); if (gardes.length > 20) gardes.shift(); }
          s.avancer([]);
        }
        const g = gardes[Math.max(0, gardes.length - 1 - Math.round(recul / 5))];
        g.etat.ctl[0] = cfg.ctl[0];
        F.jeu.M = null;
        F.partie.local({ graine: 7, config: cfg, camp: 0, snap: g });
      }, pasAvant);
      // Le doigt se pose une fois entré dans la partie (l'entrée lâche tous les doigts).
      await page.waitForFunction(() => window.FETE.jeu.M && window.FETE.ecran === 'jeu', null, { timeout: 20000 });
      await pause(200);
    };
    const glisser = async (y) => { await toucher(page, 'touchStart', [[150, y]]); for (let i = 1; i <= 6; i++) { await toucher(page, 'touchMove', [[150 + i * 9, y]]); await pause(20); } };
    const manche2 = async () => {
      await page.waitForFunction(() => window.FETE.partie.etat.man === 1 && window.FETE.partie.etat.ph === 1, null, { timeout: 40000 }).catch(() => {});
      // Mesuré dans la page : combien de temps après « Partez ! » la direction du doigt part (3 s au plus).
      const s = await page.evaluate(() => new Promise((fini) => {
        const t0 = performance.now(); let images = 0;
        (function voir() {
          const F = window.FETE, x = F.partie.etat, ms = Math.round(performance.now() - t0), envoyee = (F.jeu.M && F.jeu.M.dirEnvoyee) || '';
          const partie = /[1-9]/.test(envoyee.split(',').slice(1).join(''));
          if (partie || ms > 3000) fini({ man: x.man, ph: x.ph, dir: F.manette.direction(), envoyee, partie, ms, images }); else { images++; requestAnimationFrame(voir); }
        })();
      }));
      return { bon: s.man === 1 && s.dir[0] === 100 && s.partie, s };
    };
    await entrer(50);
    await glisser(560);
    let r2 = await manche2();
    verifier(r2.bon, 'doigt gardé depuis la première manche : la manche 2 commence avec sa direction', r2.s);
    dit.push(`     direction partie ${r2.s.ms} ms après « Partez ! » (${r2.s.images} images)`);
    await toucher(page, 'touchEnd', []);
    // En plein entracte, le doigt se pose sur la carte des résultats.
    await entrer(5);
    await page.waitForFunction(() => window.FETE.partie.etat.ph === 2 && document.querySelector('#entracte .carte').getBoundingClientRect().height > 0, null, { timeout: 20000 });
    const carte = await page.evaluate(() => { const r = document.querySelector('#entracte .carte').getBoundingClientRect(); return { h: r.top, b: r.bottom, ph: window.FETE.partie.etat.ph }; });
    await glisser(Math.round((carte.h + carte.b) / 2));
    r2 = await manche2();
    verifier(carte.ph === 2 && carte.b > carte.h && r2.bon, 'doigt posé sur la carte de l’entracte : la manche 2 commence avec sa direction', { carte, s: r2.s });
    await toucher(page, 'touchEnd', []);
    await tel2.close();
  }

  // --- Le haut de l'écran ne se chevauche pas (petits téléphones, droits et couchés, français et allemand) ---
  if (choix && partie === 'haut') {
    for (const [l, h, lang] of [[360, 640, 'de'], [667, 331, 'de'], [844, 340, 'fr']]) {
      const c = await nav.newContext({ ...TELEPHONE, viewport: { width: l, height: h } });
      page = await ouvrir(c, lang);
      // Partie à 8 : la ligne des scores est la plus longue.
      await page.evaluate(() => { const F = window.FETE; F.P.lib.mode = F.MODES.indexOf('ffa8') >= 0 ? 'ffa8' : F.MODES[F.MODES.length - 1]; });
      await page.evaluate(() => { document.getElementById('bLibre').click(); });
      await page.evaluate(() => { const F = window.FETE; F.P.lib.mode = F.MODES.indexOf('ffa8') >= 0 ? 'ffa8' : F.MODES[F.MODES.length - 1]; document.getElementById('libGo').click(); });
      await page.waitForFunction(() => window.FETE.jeu.M && window.FETE.ecran === 'jeu', null, { timeout: 20000 });
      await pause(captures ? 4200 : 500);
      for (const mode of ['doigt', 'fleches']) {
        e = await lire(page);
        const chocs = [['bouton', 'pause'], ['bouton', 'centre'], ['bouton', 'scores'], ['bouton', 'moi'], ['centre', 'moi'], ['centre', 'scores'], ['pause', 'scores']].filter(([a, b]) => croise(e[a], e[b])).map((x) => x.join('/'));
        if (e.note && e.pastilles.some((p) => croise(p, { ...e.note, b: e.note.b - 3 }))) chocs.push('une pastille couvre le texte du joueur');
        verifier(!chocs.length && e.pause && e.pause.d <= l && e.bouton.x >= 0, `${l} × ${h} (${lang}, ${mode}) : le haut de l’écran ne se chevauche pas`, chocs);
        if (captures) await page.screenshot({ path: path.join(captures, `${id}-4-${l}-${mode}.png`) });
        await page.evaluate(() => document.getElementById('b-commande').click());
        await pause(150);
      }
      await c.close();
    }
  }

  // --- Ordinateur : rien ne change ------------------------------------------------------------------------
  if (partie === 'ordinateur') {
  const pc = await nav.newContext({ viewport: { width: 1280, height: 720 } });
  page = await ouvrir(pc);
  await partir(page, async (q) => { await page.locator(q).click(); await pause(120); });
  e = await lire(page);
  verifier(!e.bouton && !e.geste && !e.fleches, 'ordinateur : ni bouton, ni geste, ni flèches', e);
  await page.keyboard.down('ArrowRight');
  await pause(120);
  verifier((await lire(page)).dir[0] === 100, 'ordinateur : la flèche du clavier dirige');
  await page.keyboard.up('ArrowRight');
  if (choix) {
    await page.mouse.move(500, 400); await page.mouse.down(); await page.mouse.move(600, 400, { steps: 5 });
    await pause(80);
    e = await lire(page);
    verifier(!e.dir[0] && !e.manette, 'ordinateur : la souris ne fait pas apparaître la manette', e.dir);
    await page.mouse.up();
    await page.evaluate(() => { window.FETE.menus.pause(); });
    verifier(!(await page.locator('#pauseCommande').isVisible()), 'ordinateur : pas de réglage « Commandes » dans la pause');
  }
  await pc.close();
  }
  verifier(!erreurs.length, 'aucune erreur JavaScript', erreurs.slice(0, 3));
  return dit;
}

const nav = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const file = jeux.flatMap((id) => PARTIES.map((partie) => [id, partie]));
await Promise.all(Array.from({ length: Math.min(ENSEMBLE, file.length) }, async () => {
  while (file.length) {
    const [id, partie] = file.shift(), t0 = Date.now();
    let dit, coupe = false;
    try { dit = await essayer(nav, id, partie); } catch (er) { ratees++; coupe = true; dit = [`  ✗  essai interrompu : ${er.message.split('\n').slice(0, 3).join(' ')}`]; }
    if (coupe || dit.length > 1) console.log(`${id}, ${partie} (${Math.round((Date.now() - t0) / 1000)} s)\n${dit.join('\n')}`);
  }
}));
await nav.close();
console.log(ratees ? `✗ ${ratees} contrôle(s) raté(s)` : '✓ commandes : tout est bon');
process.exit(ratees ? 1 : 0);
