#!/usr/bin/env node
// Produit games/guerre-des-circuits/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/guerre-des-circuits/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('guerre-des-circuits').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
