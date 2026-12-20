import { assembler } from '../fete-commun/assembler.mjs';
assembler('coups-de-tonnerre').catch((e) => { console.error('✗ ' + e.message); process.exit(1); });
