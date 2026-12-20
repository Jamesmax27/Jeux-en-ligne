#!/usr/bin/env node
// Produit games/alerte-virus/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/alerte-virus/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('alerte-virus').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
