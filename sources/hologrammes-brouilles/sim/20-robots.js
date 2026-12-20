  /* Hologrammes Brouillés — simulation, partie 3 : les robots.
     Un robot fait comme un joueur, un geste à la fois : il cherche du regard la case à réparer (rech), choisit
     le morceau qui lui revient, l'échange avec elle, puis le redresse quart de tour par quart de tour (tape
     entre deux gestes). Un robot faible se trompe parfois de case (err) : le morceau part ailleurs, et il
     faudra le reprendre. Sa prochaine action dépend de l'état (case choisie se), plus le tick où il peut
     agir (rk) et la case visée (rt), gardés dans l'état : il ne reste jamais bloqué, et il revalide son plan
     à chaque geste. Sur une grille d'équipe, les robots ne visent pas la case visée par un coéquipier, ni le
     morceau qu'un coéquipier tient. */

  // Temps de recherche du prochain morceau : plus long sur une grande grille (× 0,71 en 3 × 3, × 1,38 en 5 × 5).
  function rechDe(e, f) { return Math.trunc(FORCES[f].rech * (e.N + 8) / 24); }

  // Le coéquipier de c vise-t-il la case i, ou tient-il la case j ?
  function prisParAutre(e, c, i, j) {
    for (var d = 0; d < e.nc; d++) {
      if (d === c || !e.ac[d] || e.eq[d] !== e.eq[c]) continue;
      if (i >= 0 && e.rt[d] === i && e.ctl && e.ctl[d] > 0) return true;
      if (j >= 0 && e.se[d] === j) return true;
    }
    return false;
  }

  // Un vrai joueur de l'équipe de c a-t-il choisi la case i ? (Pour un robot qui joue à la place d'un joueur,
  // le robot de contrôle du site : seulement un joueur de plus petit numéro, pour que deux d'entre eux ne
  // s'attendent pas l'un l'autre.)
  function caseDuJoueur(e, c, i) {
    for (var d = 0; d < e.nc; d++) {
      if (d === c || !e.ac[d] || e.eq[d] !== e.eq[c] || e.se[d] !== i) continue;
      if (e.ctl && e.ctl[d] === 0 && (e.ctl[c] > 0 || d < c)) return true;
    }
    return false;
  }

  function bot(e, c, niveau, alea) {
    if (e.ph !== 1) return [];
    var k = tick(e), t = e.eq[c];
    if (k < e.rk[c] || e.fi[t]) return [];
    var f = e.fo[c] || FORCE_CTL[niveau] || 3, F = FORCES[f], o = t * CASES_MAX, N = e.N, i, j;
    var tape = F.tape + alea(1 + (F.tape >> 1));
    var rech = rechDe(e, f);
    rech += alea(1 + (rech >> 1));

    // 1. Il tient un morceau qui n'est pas à sa place : il le pose (ou, raté, ailleurs).
    j = e.se[c];
    // Pas si un coéquipier tient ce morceau, ni si un vrai joueur a choisi la case où il va (il choisira un
    // autre morceau ; deux robots se croisent sans s'attendre : le second voit le coup du premier).
    if (j >= 0 && j < N && e.g[o + j] !== j && !prisParAutre(e, c, -1, j) && !caseDuJoueur(e, c, e.g[o + j])) {
      i = e.g[o + j];
      var cible = i;
      if (F.err && alea(100) < F.err) {
        var fausses = [];
        for (var x = 0; x < N; x++) if (x !== j && x !== i && e.g[o + x] !== x && !prisParAutre(e, c, x, x)) fausses.push(x);
        if (fausses.length) cible = fausses[alea(fausses.length)];
      }
      e.rt[c] = cible;
      // Posé à sa place mais de travers : il le redressera aussitôt ; sinon il cherche le suivant.
      e.rk[c] = k + (cible === i && e.r[o + j] !== 0 ? tape : rech);
      return [[2, j, cible]];
    }
    // Sur une grille d'équipe, chacun sa part des cases (case i pour le coéquipier de rang i modulo la taille
    // de l'équipe) : deux coéquipiers ne tournent pas le même morceau au même instant, et choisissent rarement
    // la même case. Ce qui reste hors de sa part, il le prend quand il n'a plus rien d'autre à faire.
    var rang = 0, taille = 0, d;
    for (d = 0; d < e.nc; d++) if (e.ac[d] && e.eq[d] === t) { if (d === c) rang = taille; taille++; }
    var tournes = [], aMoi = -1;
    // 2. Un morceau à sa place mais de travers : un quart de tour (d'abord celui qu'il vient de poser).
    if (e.fl & F_TOURNE) {
      if (e.rt[c] >= 0 && e.rt[c] < N && e.g[o + e.rt[c]] === e.rt[c] && e.r[o + e.rt[c]] !== 0) aMoi = e.rt[c];
      else {
        for (i = 0; i < N; i++) {
          if (e.g[o + i] !== i || e.r[o + i] === 0 || prisParAutre(e, c, i, i)) continue;
          if (i % taille === rang) { aMoi = i; break; }
          tournes.push(i);
        }
      }
    }
    if (aMoi >= 0) return tourner1(aMoi);
    // 3. Le prochain : une case fausse au hasard (ni visée ni tenue par un coéquipier), et le morceau qui lui
    // revient ; d'abord dans sa part.
    var cases = [], siennes = [];
    for (i = 0; i < N; i++) {
      if (e.g[o + i] === i) continue;
      for (j = 0; j < N && e.g[o + j] !== i; j++);
      if (j < N && !prisParAutre(e, c, i, j)) { cases.push(i); if (i % taille === rang) siennes.push(i); }
    }
    if (siennes.length) cases = siennes;
    if (!cases.length) {
      // Plus rien à placer : un morceau de travers hors de sa part, une fois sur deux (un coéquipier s'en occupe peut-être).
      if (tournes.length && alea(2) === 0) return tourner1(tournes[alea(tournes.length)]);
      e.rt[c] = -1; e.rk[c] = k + tape; return e.se[c] >= 0 ? [[1, -1]] : [];
    }
    i = cases[alea(cases.length)];
    for (j = 0; j < N && e.g[o + j] !== i; j++);
    e.rt[c] = i;
    e.rk[c] = k + tape;
    return [[1, j]];

    function tourner1(x) {
      e.rt[c] = x;
      e.rk[c] = k + (((e.r[o + x] + 1) & 3) !== 0 ? tape : rech);
      return [[3, x]];
    }
  }
