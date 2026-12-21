#!/usr/bin/env node
// Produit games/passerelles-de-verre/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/passerelles-de-verre/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('passerelles-de-verre').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
