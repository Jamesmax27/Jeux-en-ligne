#!/usr/bin/env node
// Produit games/hologrammes-brouilles/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/hologrammes-brouilles/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('hologrammes-brouilles').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
