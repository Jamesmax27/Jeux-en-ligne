  /* Faux Pas en Direct — simulation, partie 3 : les robots candidats.
     Un robot « regarde » la suite comme tout le monde, puis la refait au même rythme qu'un joueur : un pas
     toutes les d à d + r ticks. Au moment de commencer, il tire une fois pour toutes la flèche où il se
     trompera (ou aucune) : sa mémoire tient sans peine sp flèches, puis l'erreur grimpe à chaque flèche de
     plus ; un piège le trompe plus souvent (il fait alors le sens montré), et une suite montrée très vite
     aussi. À la flèche fautive, soit il se trompe de dalle, soit il hésite trop longtemps. Sa mémoire
     (e.rk, e.rt, e.re, e.rx) est dans l'état : tous les appareils le font jouer pareil. */

  // Chance (pour mille) de se tromper à la flèche i de la suite.
  function erreurPour(e, F, i) {
    var p = F.e;
    if (i >= F.sp) p += (i - F.sp + 1) * F.pe;
    if (e.sq[i] >= 4) p += F.pg;
    if (e.P < 10) p += (10 - e.P) * F.rv;
    return p;
  }

  // Le candidat 0 de la carrière, quand un robot joue à sa place (outil d'équilibre), arrive avec le
  // retard d'un vrai joueur (e.rh ticks, l'ordre d'un joueur part deux ticks plus tard).
  function retard(e, c) { return c === 0 ? e.rh | 0 : 0; }

  function planifier(e, c, F, alea, k) {
    e.rt[c] = e.to;
    e.re[c] = e.L;
    for (var i = e.pr[c]; i < e.L; i++) if (alea(1000) < erreurPour(e, F, i)) { e.re[c] = i; break; }
    e.rx[c] = e.re[c] < e.L && e.sq[e.re[c]] < 4 && alea(100) < F.tard ? 1 : 0;
    e.rk[c] = k + F.d + alea(F.r + 1) + (e.pr[c] ? 0 : F.pr) + retard(e, c);
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || e.et !== 3 || !e.vi[c] || e.fi[c]) return ordres;
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3];
    if (e.rt[c] !== e.to) planifier(e, c, F, alea, k);
    if (k < e.rk[c]) return ordres;
    var i = e.pr[c], v = e.sq[i], d = attendu(v);
    if (i === e.re[c]) {
      // Il hésite : la trappe s'ouvrira quand son temps sera passé.
      if (e.rx[c]) { e.rk[c] = 1000000000; return ordres; }
      // Il se trompe de dalle (sur un piège : il fait le sens montré).
      d = v >= 4 ? v & 3 : (d + 1 + alea(3)) & 3;
    }
    ordres.push([2, d]);
    e.rk[c] = k + F.d + alea(F.r + 1) + retard(e, c);
    return ordres;
  }
