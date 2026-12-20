#!/usr/bin/env node
// Produit games/cristaux-a-la-chaine/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/cristaux-a-la-chaine/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('cristaux-a-la-chaine').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
