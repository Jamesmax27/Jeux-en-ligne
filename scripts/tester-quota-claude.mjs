#!/usr/bin/env node
// Tests de quota-claude.mjs (sans réseau) ; lancés aussi à la fin de tester-idees.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { COUT_PAR_POINT, bilan, lireReleves, permis, resumer } from './quota-claude.mjs';

const T = Date.parse('2026-12-24T03:00:00Z');
const H = 3600 * 1000;
const session = (id, cout, part = 0.5) => [
  { type: 'system', subtype: 'init', session_id: id },
  { type: 'assistant', session_id: id, message: { usage: { input_tokens: 10, cache_creation_input_tokens: 5000, cache_read_input_tokens: 10000 } } },
  { type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { seven_day: { utilization: part, resetsAt: (T + 48 * H) / 1000 } } } },
  { type: 'rate_limit_event', rate_limit_info: { unifiedWindows: { seven_day: { utilization: part + 0.01, resetsAt: (T + 48 * H) / 1000 } } } },
  { type: 'result', subtype: 'success', is_error: false, session_id: id, num_turns: 42, duration_ms: 600000, total_cost_usd: cout, modelUsage: { 'claude-haiku-5-5': { costUSD: 0.0002 }, 'claude-opus-5-6': { costUSD: cout } } },
];
const tests = {
  'relevé d’une session : coût, tours, départ, semaine du compte'() {
    const r = resumer(session('a', 12.345), 'fabrication', T);
    assert.deepEqual([r.agent, r.session, r.modele, r.tours, r.minutes, r.cout, r.depart, r.erreur], ['fabrication', 'a', 'claude-opus-5-6', 42, 10, 12.35, 15010, false]);
    assert.deepEqual(r.semaine, { debut: 0.5, fin: 0.51, remise: T + 48 * H });
  },
  'session coupée (sans résultat) : relevé en erreur, sans planter'() {
    const r = resumer([{ type: 'system', subtype: 'init', session_id: 'x' }], 'jury', T);
    assert.equal(r.erreur, true);
    assert.equal(r.cout, 0);
    assert.equal(r.semaine, null);
  },
  'budget : 2 jeux, puis 1, puis aucun quand la semaine se remplit'() {
    const passages = (points) => [{ passage: '1', date: new Date(T - 30 * H).toISOString(), jeux: 2, cout: points * COUT_PAR_POINT }];
    const jeu = (p) => permis({ historique: [...p, { date: new Date(T - 20 * 24 * H).toISOString(), jeux: 1, cout: 0 }], nombre: 2, budget: 25, maintenant: T });
    assert.equal(jeu(passages(3)).jeux, 2);
    const plein = [...Array(6)].map((_, i) => ({ passage: String(i), date: new Date(T - (i + 1) * 24 * H + H).toISOString(), jeux: 2, cout: 4 * COUT_PAR_POINT }));
    const r = permis({ historique: plein, nombre: 2, budget: 25, maintenant: T });   // 24 % utilisés, 2 % par jeu
    assert.equal(r.jeux, 0);
    assert.match(r.raison, /budget/);
    assert.equal(permis({ historique: plein, nombre: 2, budget: 26, maintenant: T }).jeux, 1);
    assert.equal(permis({ historique: plein, nombre: 2, budget: 25, maintenant: T + 3 * 24 * H }).jeux, 2);
  },
  'compte presque à sa limite : aucun jeu, sauf si la semaine vient de repartir'() {
    const releve = (fin, remise) => [{ agent: 'jury', cout: 1, semaine: { debut: fin, fin, remise } }];
    assert.equal(permis({ historique: [], nombre: 2, releves: releve(0.95, T + H), maintenant: T }).jeux, 0);
    assert.equal(permis({ historique: [], nombre: 2, releves: releve(0.95, T - H), maintenant: T }).jeux, 2);
    assert.equal(permis({ historique: [], nombre: 2, releves: releve(0.6, T + H), maintenant: T }).jeux, 2);
  },
  'bilan : passage rangé une seule fois, vieux passages oubliés, texte du résumé'() {
    const releves = [resumer(session('a', 70), 'fabrication', T)];
    const vieux = { passage: '0', date: new Date(T - 40 * 24 * H).toISOString(), jeux: 2, cout: 50 };
    const un = bilan({ releves, historique: [vieux], passage: '88', jeux: 1, maintenant: T });
    assert.equal(un.historique.length, 1);
    assert.match(un.texte, /environ 2 % de la limite/);
    assert.match(un.texte, /Tout le compte :\*\* 51 %/);
    assert.equal(bilan({ releves, historique: un.historique, passage: '88', jeux: 1, maintenant: T }).historique.length, 1);
    assert.equal(bilan({ releves: [], historique: un.historique, passage: '89', maintenant: T }).historique.length, 1);
  },
  'en ligne de commande : agent sauté ignoré, fichier absent sans erreur'() {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'quota-'));
    const script = fileURLToPath(new URL('./quota-claude.mjs', import.meta.url));
    const lancer = (...a) => execFileSync(process.execPath, [script, ...a], { encoding: 'utf8', env: { ...process.env, RUNNER_TEMP: d }, stdio: ['ignore', 'pipe', 'ignore'] });
    try {
      assert.match(lancer('relever', 'idees'), /pas de session/);
      fs.writeFileSync(path.join(d, 'claude-execution-output.json'), JSON.stringify(session('s1', 3)));
      lancer('relever', 'idees');
      assert.match(lancer('relever', 'jury'), /déjà relevée/);
      assert.equal(lireReleves(path.join(d, 'quota')).length, 1);
      assert.equal(lancer('permis', path.join(d, 'absent.json'), '2', '--budget', '', '--dossier', path.join(d, 'quota')).trim(), '2');
      lancer('bilan', path.join(d, 'quota'), path.join(d, 'h.json'), '--passage', '9', '--jeux', '2');
      assert.equal(JSON.parse(fs.readFileSync(path.join(d, 'h.json'), 'utf8'))[0].cout, 3);
    } finally { fs.rmSync(d, { recursive: true, force: true }); }
  },
};
let ko = 0;
for (const [nom, f] of Object.entries(tests)) {
  try { f(); console.log(`✓ ${nom}`); } catch (e) { ko++; console.log(`✗ ${nom}\n  ${e.message}`); }
}
console.log(ko ? `${ko} test(s) en échec` : `Quota Claude : ${Object.keys(tests).length} tests, tout est bon`);
process.exitCode = ko ? 1 : 0;
