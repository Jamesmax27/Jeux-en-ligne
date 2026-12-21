#!/usr/bin/env node
// Produit games/pyramide-mouvante/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/pyramide-mouvante/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('pyramide-mouvante').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
