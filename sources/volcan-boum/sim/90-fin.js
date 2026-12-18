
  // --- Fin de partie ---------------------------------------------------------------
  // Classement d'un match : points, puis manches gagnées, puis rang de la dernière manche.
  function classer(e) {
    var ids = [];
    for (var i = 0; i < e.n; i++) ids.push(i);
    ids.sort(function (a, b) {
      var A = e.f[a], B = e.f[b];
      return B.p - A.p || B.vm - A.vm || A.rd - B.rd || a - b;
    });
    return ids;
  }
  function egaux(A, B) { return A.p === B.p && A.vm === B.vm && A.rd === B.rd; }

  // Rang final de chaque place (des ex æquo partagent la meilleure place).
  function rangsFinaux(e, ids) {
    var rangs = [];
    for (var k = 0; k < ids.length; k++) {
      rangs[ids[k]] = k > 0 && egaux(e.f[ids[k]], e.f[ids[k - 1]]) ? rangs[ids[k - 1]] : k + 1;
    }
    return rangs;
  }

  function fin(e) {
    if (!e || !e.f) return null;
    var n = e.n, scores = [], equipes = [], i;
    for (i = 0; i < n; i++) { scores.push(e.f[i].p); equipes.push(i); }
    if (e.so) {
      // Parcours solo : une manche ; la chute du joueur finit le niveau tout de suite.
      var moi = e.f[0];
      if (e.ph !== 3 && (moi.v || !moi.rg)) return null;
      var gagne = moi.rg === 1, rangs = [];
      for (i = 0; i < n; i++) rangs.push(e.f[i].rg);
      return { gagnant: gagne ? 0 : -1, scores: scores, equipes: equipes, rangs: rangs, raison: gagne ? 'victoire' : 'chute',
        etoiles: gagne ? (moi.so === 0 ? 3 : moi.so <= 2 ? 2 : 1) : 0, souffles: moi.so, rang: moi.rg };
    }
    if (e.ph !== 3) return null;
    var ids = classer(e), egal = ids.length > 1 && egaux(e.f[ids[0]], e.f[ids[1]]);
    return { gagnant: egal ? -1 : ids[0], scores: scores, equipes: equipes, rangs: rangsFinaux(e, ids), ordre: ids, raison: 'manches' };
  }

  return {
    camps: 8,
    periodeBot: 4,
    reglages: { tickMs: 50, delaiEntree: 1, hashTous: 50, instantaneTous: 600 },
    modes: {
      ffa4: { equipes: [0, 1, 2, 3] },
      ffa8: { equipes: [0, 1, 2, 3, 4, 5, 6, 7] }
    },
    cartes: NOMS_CARTES.slice(),
    niveaux: NIVEAUX.length,
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: bot,
    fin: fin,
    essais: {
      parties: 12,
      equite: 40,
      ticksFin: 20000,
      variete: function (e) { return [e.c, e.f.map(function (f) { return [f.x, f.y]; })]; }
    },
    // Pour le jeu (affichage, commandes, parcours solo) : jamais utilisé par le moteur.
    outils: {
      C: C, CARTES: CARTES, NOMS_CARTES: NOMS_CARTES, NIVEAUX: NIVEAUX, ROBOTS: ROBOTS,
      configSolo: configSolo, sol: sol, surForme: surForme, rayonIle: rayonIle, phaseMaree: phaseMaree,
      porteeMax: porteeMax, pointDeLancer: pointDeLancer, classer: classer, rangsFinaux: rangsFinaux,
      sn: sn, cs: cs, dirVers: dirVers, dir16: dir16, racine: racine, sorties: sorties
    }
  };
})();
