#!/usr/bin/env node
// Produit games/faux-pas-en-direct/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/faux-pas-en-direct/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('faux-pas-en-direct').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
