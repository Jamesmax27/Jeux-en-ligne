#!/usr/bin/env node
// ==========================================================================
// tester-moteurs.mjs — essais des ateliers communs des jeux (dossier moteurs/),
// de l'outil qui les pose (scripts/moteurs-jeu.mjs) et de leur mode d'emploi
//   node scripts/tester-moteurs.mjs                sans navigateur (lancé par tester-idees.mjs, donc par validate.yml)
//   node scripts/tester-moteurs.mjs --navigateur   en plus : exemples de docs/boucle/moteurs.md joués, ambiances,
//                                                  personnages, sons (images dans captures/moteurs/)
// À lancer avec --navigateur après toute retouche d'un atelier. Playwright et CHROMIUM_PATH comme les autres essais.
// ==========================================================================

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { BLOCS, CHOIX, lignesDuJeu, poser, presents } from './moteurs-jeu.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => readFileSync(path.join(RACINE, 'moteurs', f), 'utf8').replace(/\r\n/g, '\n');
const doc = readFileSync(path.join(RACINE, 'docs/boucle/moteurs.md'), 'utf8').replace(/\r\n/g, '\n');
const exemple = (nom) => { const m = new RegExp('```js ' + nom + '\\n([\\s\\S]*?)```').exec(doc); assert.ok(m, `exemple ${nom} absent de docs/boucle/moteurs.md`); return m[1]; };
let reussis = 0, rates = 0;
const essai = async (nom, f) => { try { await f(); reussis++; console.log(`  ✓ ${nom}`); } catch (e) { rates++; console.log(`  ✗ ${nom}\n    ${e.message.split('\n').slice(0, 4).join('\n    ')}`); } };

/** Charge un atelier sans navigateur : seulement ce qu'il définit au chargement. */
function charger(...fichiers) {
  const fenetre = { addEventListener() {}, devicePixelRatio: 1 };
  const contexte = vm.createContext({ window: fenetre, document: { addEventListener() {}, createElementNS: () => ({}), createElement: () => ({ style: {}, getContext: () => null }) }, console, performance, navigator: { userAgent: '' }, self: fenetre });
  for (const f of fichiers) vm.runInContext(lire(f), contexte, { filename: f });
  return fenetre;
}
const listeDoc = (avant, apres) => { const i = doc.indexOf(avant); assert.ok(i >= 0, `« ${avant} » absent du mode d'emploi`); return [...doc.slice(i, doc.indexOf(apres, i)).matchAll(/`([a-zA-Z]+)`/g)].map((m) => m[1]); };

console.log('Ateliers communs des jeux :');
await essai('fichiers prêts à être recopiés dans une page', () => {
  for (const b of BLOCS) {
    const code = lire(b.fichier);
    assert.ok(!/<\/script/i.test(code), `${b.fichier} contient « </script »`);
    assert.deepEqual([...new Set(code.match(/https?:\/\/[^\s"'`)]+/g) || [])].filter((u) => !u.startsWith('http://www.w3.org/')), [], `${b.fichier} : adresse externe`);
    assert.doesNotThrow(() => new vm.Script(code), b.fichier);
  }
  assert.match(lire('three.js').slice(0, 400), /licence MIT/);
  const total = BLOCS.reduce((s, b) => s + Buffer.byteLength(lire(b.fichier)), 0);
  assert.ok(total < 900000, `ateliers trop lourds : ${total} octets`);
});
await essai('pose, mise à jour et retrait : le code du jeu ne bouge pas', () => {
  const jeu = '<!DOCTYPE html>\n<html><head><title>x</title>\n<script id="jel-i18n">a</script>\n<script id="jel-sauvegarde">\nb\n</script>\n</head>\n<body>\n<script>\nconst prix = "$& $1";\n</script>\n</body></html>\n';
  const faux = (f) => `/* ${f} $& */\nok();\n`;
  const un = poser(jeu, [...CHOIX['3d'], ...CHOIX.son], faux);
  assert.deepEqual(presents(un), ['jel-three', 'jel-3d', 'jel-son']);
  assert.equal(poser(un, presents(un), faux), un, 'poser deux fois change la page');
  assert.ok(un.indexOf('jel-sauvegarde') < un.indexOf('jel-three') && un.indexOf('jel-three') < un.indexOf('jel-3d') && un.indexOf('jel-son') < un.indexOf('const prix'));
  assert.equal(poser(un, [], faux), jeu, 'le retrait ne rend pas la page d\'origine');
  const lignes = un.split('\n'), code = lignesDuJeu(un).flatMap(([a, b]) => lignes.slice(a - 1, b)).join('\n');
  assert.ok(code.includes('const prix') && !code.includes('ok();') && !code.includes('jel-3d'));
  const nu = poser('<html><head></head><body><script>jeu()</script></body></html>', CHOIX['2d'], faux);
  assert.ok(nu.indexOf('jel-2d') < nu.indexOf('jeu()'));
});
const A3 = charger('three.js', 'atelier3d.js').JEL_3D, A2 = charger('atelier2d.js').JEL_2D, SON = charger('sons.js').JEL_SON;
await essai('mêmes ambiances et mêmes éclats en 2D et en 3D, tous dans le mode d\'emploi', () => {
  assert.deepEqual(Object.keys(A2.AMBIANCES).sort(), Object.keys(A3.AMBIANCES).sort());
  assert.deepEqual(listeDoc('- Ambiances (mêmes noms', '\n- Éclats').sort(), Object.keys(A3.AMBIANCES).sort());
  assert.deepEqual(listeDoc('- Éclats (mêmes noms)', '. Options').sort(), Object.keys(A2.ECLATS).sort());
  for (const nom of listeDoc('**Modèles** (`J.modeles`', '`J.sol(').filter((n) => n !== 'teinte')) assert.equal(typeof A3.modeles[nom], 'function', `modèle ${nom}`);
});
await essai('sons, boucles et musiques annoncés par le mode d\'emploi', () => {
  const sons = listeDoc('**Interface** :', '\n- Varie').filter((n) => n !== 'n');
  assert.deepEqual([...new Set(sons)].sort(), Object.keys(SON.SONS).sort());
  assert.deepEqual(listeDoc('.musique(\'aventure\'', '. La `graine`').sort(), Object.keys(SON.STYLES).sort());
});
await essai('un air par jeu : le même à chaque fois, chantable, sur les accords', () => {
  const air = (nom, graine) => SON._composer(nom, { graine }).mesures.filter((m) => m.m).map((m) => m.m.map((n) => [n.s, m.dec + n.d]));
  assert.deepEqual(air('course', 3), air('course', 3));
  assert.notDeepEqual(air('course', 3), air('course', 4));
  for (const nom of Object.keys(SON.STYLES)) for (let g = 1; g < 30; g++) {
    const st = SON._composer(nom, { graine: g });
    assert.equal(st.mesures.length, 28);
    let avant = null;
    for (const me of st.mesures) for (const n of me.m || []) {
      if (n.s % 4 === 0) assert.ok([0, 2, 4].includes(((n.d % 7) + 7) % 7), `${nom} ${g} : temps fort hors de l'accord`);
      const d = me.dec + n.d; if (avant !== null) assert.ok(Math.abs(d - avant) <= 11, `${nom} ${g} : saut de ${Math.abs(d - avant)} degrés`); avant = d;
    }
    for (const b of Object.values(st.bat)) assert.equal(b.length, 16, `${nom} : batterie de 16 pas`);
  }
});
await essai('les exemples du mode d\'emploi sont lisibles', () => { for (const n of ['exemple-3d', 'exemple-2d']) assert.doesNotThrow(() => new vm.Script(exemple(n))); });

if (process.argv.includes('--navigateur')) {
  const { chromium } = await import('playwright');
  const navigateur = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), args: ['--autoplay-policy=no-user-gesture-required'] });
  const dossier = path.join(RACINE, 'captures', 'moteurs'); mkdirSync(dossier, { recursive: true });
  const ouvrir = async (choix, code, { l = 390, h = 780, avant = 'window.JEL_QUALITE = 2;' } = {}) => {
    const page = await navigateur.newPage({ viewport: { width: l, height: h }, deviceScaleFactor: 1 });
    page.fautes = []; page.on('pageerror', (e) => page.fautes.push(e.message)); page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver/i.test(m.text()) && page.fautes.push(m.text()));
    await page.setContent(poser(`<!DOCTYPE html><html><head><style>body{margin:0;overflow:hidden;background:#000}</style><script>${avant}</script></head><body><script id="code">${code}</script></body></html>`, choix.flatMap((c) => CHOIX[c]), lire), { waitUntil: 'load' });
    return page;
  };
  /** Image remplie : assez claire et variée (un écran noir ou uni serait une panne). */
  const regarder = async (page, nom) => {
    const im = (await page.screenshot({ path: path.join(dossier, `${nom}.png`) })).toString('base64');
    const v = await page.evaluate(async (b) => { const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode(); const c = document.createElement('canvas'); c.width = 60; c.height = 100; const d = c.getContext('2d'); d.drawImage(i, 0, 0, 60, 100); const p = d.getImageData(0, 0, 60, 100).data; let s = 0, s2 = 0; for (let k = 0; k < p.length; k += 4) { const y = 0.3 * p[k] + 0.59 * p[k + 1] + 0.11 * p[k + 2]; s += y; s2 += y * y; } const n = p.length / 4, m = s / n; return { clair: m, varie: Math.sqrt(s2 / n - m * m) }; }, im);
    assert.deepEqual(page.fautes, [], nom); assert.ok(v.clair > 25 && v.varie > 9, `${nom} : image vide ou trop sombre (${v.clair.toFixed(0)}, ${v.varie.toFixed(0)})`);
  };
  const lots = [];
  for (const [nom, choix, geste] of [['exemple-3d', ['3d', 'son'], [280, 420]], ['exemple-2d', ['2d', 'son'], [200, 400]]]) for (const [suffixe, l, h] of [['telephone', 390, 780], ['ordinateur', 1280, 700]]) lots.push([`${nom} (${suffixe}) : joué au doigt, sans erreur`, async () => {
    const page = await ouvrir(choix, exemple(nom), { l, h });
    for (let i = 0; i < 5; i++) { await page.mouse.click(geste[0] * l / 390, geste[1] * h / 780 + (i % 2) * 60); await page.waitForTimeout(500); }
    await regarder(page, `${nom}-${suffixe}`); await page.close();
  }]);
  const noms = Object.keys(A3.AMBIANCES);
  lots.push(['ambiances et personnages en 3D', async () => {
    const page = await ouvrir(['3d'], `var M = JEL_3D.monde({}), J = JEL_3D; M.scene.add(J.sol({ largeur: 40 })); var l = ['oeuf','haricot','boule','cube','goutte'].map(function (c, i) { var p = J.creature({ corps: c, couleur: [0xff8a4c, 0x6ad06a, 0x9b6dff, 0x4fb4ff, 0xff6f9c][i], oreilles: ['rondes','antennes','cornes','pointues','longues'][i], chapeau: [null,'casque','couronne','pointu','haut'][i] }); p.objet.position.set(i % 2 ? 0.8 : -0.8, 0, i - 2); M.scene.add(p.objet); return p; }); M.cadre({ boite: [3, 1.6, 5], angle: 30 }); M.boucle(function (dt) { l.forEach(function (p) { p.anime(dt, {}); }); });`);
    for (const [i, nom] of noms.entries()) { await page.evaluate(([n, h]) => { M.ambiance(n); l.forEach((p) => p.humeur(h)); }, [nom, ['calme', 'joie', 'peur', 'surprise', 'colere', 'triste', 'effort', 'dort', 'ko'][i % 9]]); await page.waitForTimeout(250); await regarder(page, `3d-${nom}`); }
    await page.close();
  }]);
  // Les programmes préparés d'avance sont ceux de la première image : préparés pour l'écran, ils étaient tous refaits d'un bloc (gel d'une demi-seconde à une seconde et demie).
  lots.push(['préchauffage : rien à refaire à la première image', async () => {
    const page = await ouvrir(['3d'], `var J = JEL_3D, M = J.monde({}); M.scene.add(J.sol({ largeur: 40 })); var p = J.creature({ corps: 'oeuf', couleur: 0xff8a4c }); M.scene.add(p.objet); M.prechauffer();
      var compte = function () { return M.rendu.info.programs.filter(function (x) { return /^Mesh(?!Depth|Distance)/.test(x.type); }).length; }, avant = compte(), images = 0; M.boucle(function () { images++; });`);
    await page.waitForFunction(() => images > 3); const [avant, apres] = await page.evaluate(() => [avant, compte()]);
    assert.ok(avant > 0, 'rien n\'a été préparé'); assert.equal(apres, avant, `${apres - avant} programme(s) refait(s)`); assert.deepEqual(page.fautes, []); await page.close();
  }]);
  lots.push(['ambiances en 2D', async () => {
    const page = await ouvrir(['2d'], `var J = JEL_2D, M = J.monde({}), p = J.creature({ corps: 'oeuf', couleur: '#ff8a4c', oreilles: 'rondes' }); M.boucle(function (dt, t, c) { M.fond({ x: t * 20 }); M.sol(M.h * 0.74, { x: t * 60 }); p.maj(dt, { vitesse: 1 }); p.dessiner(c, M.l / 2, M.h * 0.74, 30 * M.u); M.effets(); });`);
    for (const nom of noms) { await page.evaluate((n) => M.ambiance(n), nom); await page.waitForTimeout(150); await regarder(page, `2d-${nom}`); }
    await page.close();
  }]);
  const genres = { son: Object.keys(SON.SONS), voix: ['joie', 'calme', 'surprise', 'peur', 'colere', 'triste', 'effort', 'dort', 'ko'], mus: Object.keys(SON.STYLES) };
  for (const [genre, liste] of Object.entries(genres)) lots.push([`${{ son: 'bruitages', voix: 'cris', mus: 'musiques' }[genre]} : audibles, sans saturation`, async () => {
    const page = await ouvrir(['son'], '');
    for (const nom of liste) {
      const r = await page.evaluate(async ([g, n]) => { const sr = 24000, du = g === 'mus' ? 12 : 2.2, c = new OfflineAudioContext(2, sr * du, sr); await JEL_SON._essai(c, g, n, g === 'mus' ? { graine: 3 } : { n: 4 }, du); const d = (await c.startRendering()).getChannelData(0); let pic = 0, s = 0; for (const x of d) { pic = Math.max(pic, Math.abs(x)); s += x * x; } return { pic, moyen: Math.sqrt(s / d.length) }; }, [genre, nom]);
      assert.ok(r.pic > 0.08 && r.pic < 1, `${nom} : crête ${r.pic.toFixed(2)}`);
      if (genre === 'mus') assert.ok(r.moyen > 0.035 && r.moyen < 0.16, `${nom} : volume moyen ${r.moyen.toFixed(3)}`);
    }
    assert.deepEqual(page.fautes, []); await page.close();
  }]);
  lots.push(['musique en vrai : elle joue, s\'intensifie, se feutre et s\'arrête', async () => {
    const page = await ouvrir(['son'], 'JEL_SON.musique("joyeux", { graine: 5 }); var b = JEL_SON.boucle("moteur", { v: 0.5 });');
    await page.mouse.click(100, 100); await page.waitForTimeout(700);
    await page.evaluate(() => { JEL_SON.jouer('piece').voix('joie').intensite(1).feutrer(true); b.regler({ h: 2 }); }); await page.waitForTimeout(400);
    await page.evaluate(() => { JEL_SON.feutrer(false).regler({ musique: false, son: true }); b.arreter(); JEL_SON.musique('course'); JEL_SON.musique(null); }); await page.waitForTimeout(200);
    assert.deepEqual(page.fautes, []); await page.close();
  }]);
  // Quatre pages à la fois : plus vite, sans étouffer la machine.
  await Promise.all(Array.from({ length: 4 }, async () => { for (let l; (l = lots.shift());) await essai(...l); }));
  await navigateur.close();
}
console.log(rates ? `${rates} essai(s) en échec, ${reussis} réussi(s).` : `Ateliers : tout est bon (${reussis} essais).`);
process.exitCode = rates ? 1 : 0;
