#!/usr/bin/env node
// Produit games/tartes-volantes/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/tartes-volantes/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('tartes-volantes').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
