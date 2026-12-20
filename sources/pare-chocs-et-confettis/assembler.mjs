#!/usr/bin/env node
// Produit games/pare-chocs-et-confettis/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/pare-chocs-et-confettis/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('pare-chocs-et-confettis').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
