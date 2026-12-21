#!/usr/bin/env node
// Produit games/minuit-pile/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/minuit-pile/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('minuit-pile').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
