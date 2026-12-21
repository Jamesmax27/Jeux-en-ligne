#!/usr/bin/env node
// Produit games/grand-prix-des-lucioles/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/grand-prix-des-lucioles/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('grand-prix-des-lucioles').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
