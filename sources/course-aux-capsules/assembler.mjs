#!/usr/bin/env node
// Produit games/course-aux-capsules/index.html (enveloppe commune des jeux de fête : sources/fete-commun/assembler.mjs).
//   node sources/course-aux-capsules/assembler.mjs
import { assembler } from '../fete-commun/assembler.mjs';
assembler('course-aux-capsules').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
