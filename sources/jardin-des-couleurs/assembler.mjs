#!/usr/bin/env node
// Produit games/jardin-des-couleurs/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/jardin-des-couleurs/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('jardin-des-couleurs').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
