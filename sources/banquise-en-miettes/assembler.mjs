#!/usr/bin/env node
// Produit games/banquise-en-miettes/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/banquise-en-miettes/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('banquise-en-miettes').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
