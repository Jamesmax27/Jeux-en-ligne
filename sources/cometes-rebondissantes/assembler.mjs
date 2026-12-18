#!/usr/bin/env node
// Produit games/cometes-rebondissantes/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/cometes-rebondissantes/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('cometes-rebondissantes').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
