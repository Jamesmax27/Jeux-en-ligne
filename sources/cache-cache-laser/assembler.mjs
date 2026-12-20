#!/usr/bin/env node
// Produit games/cache-cache-laser/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/cache-cache-laser/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('cache-cache-laser').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
