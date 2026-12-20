#!/usr/bin/env node
// Produit games/robots-en-kit/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/robots-en-kit/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('robots-en-kit').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
