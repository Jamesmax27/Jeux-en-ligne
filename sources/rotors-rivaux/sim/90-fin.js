
  // ==========================================================================
  // CONTRAT jel-sim
  // ==========================================================================
  var SIM = {
    camps: CAMPS,
    periodeBot: PERIODE_BOT,
    reglages: { tickMs: 50, delaiEntree: 1 },
    // Modes en ligne : duel à 2, chacun pour soi à 8 (places libres tenues par des robots), ou à 4 ;
    // survie : 1 à 4 pilotes ensemble contre des vagues de robots (places libres : robots alliés).
    // Le duel est le premier : c'est le mode d'une recherche qui n'en précise aucun.
    modes: {
      duel: { equipes: [0, 1], robots: [] },
      melee: { equipes: [0, 1, 2, 3, 4, 5, 6, 7], robots: [] },
      melee4: { equipes: [0, 1, 2, 3], robots: [] },
      survie: { equipes: [0, 0, 0, 0], robots: [], survie: 1 },
    },
    cartes: CARTES,
    // La partie rapide réunit seulement les joueurs de la même difficulté (niveau des robots, 1 à 3).
    rechercheParNiveau: true,
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: bot,
    fin: fin,
    essais: {
      parties: 10,
      equite: 50,
      variete: function (e) {
        var l = [e.ar.join(',')];
        for (var c = 0; c < e.n; c++) l.push([pxd(e.h[c].x), pxd(e.h[c].y), e.h[c].K, e.h[c].Mo]);
        return l;
      },
    },
    // Pour l'interface (lecture seule) : constantes et outils de dessin.
    donnees: {
      F: F, CASE: CASE, SEC: SEC, ARENES: ARENES, MISSIONS: MISSIONS, CARTES: CARTES,
      PV: PV, PV_CHEF: PV_CHEF, R_ROCHE: R_ROCHE, R_CHEF: R_CHEF, R_ANNEAU: R_ANNEAU, R_BALLON: R_BALLON, R_CAISSE: R_CAISSE,
      R_MINE: R_MINE, R_DECLENCHE: R_DECLENCHE, CHAUFFE_MAX: CHAUFFE_MAX, MORT: MORT, INVULNERABLE: INVULNERABLE,
      T_INTRO: T_INTRO, T_ENTRE: T_ENTRE, T_MANCHE: T_MANCHE, MANCHES: MANCHES, BONUS_MANCHE: BONUS_MANCHE, CADENCE: CADENCE,
      ECLAIR_LARGE: ECLAIR_LARGE, GEYSER_LARGE: GEYSER_LARGE, GEYSER_HAUT: GEYSER_HAUT, TILT: TILT,
      ENV_GLACE: ENV_GLACE, ENV_ORAGE: ENV_ORAGE, ENV_VOLCAN: ENV_VOLCAN,
      PH_INTRO: PH_INTRO, PH_JEU: PH_JEU, PH_ENTRE: PH_ENTRE, PH_FIN: PH_FIN,
      O_PILOTER: O_PILOTER, O_TIRER: O_TIRER, O_BONUS: O_BONUS,
      B_ROQUETTE: B_ROQUETTE, B_MINE: B_MINE, B_TRIPLE: B_TRIPLE, B_BOUCLIER: B_BOUCLIER, B_TURBO: B_TURBO,
      P_BALLE: P_BALLE, P_ROQUETTE: P_ROQUETTE,
      OB_ANNEAUX: OB_ANNEAUX, OB_BALLONS: OB_BALLONS, OB_MANCHE: OB_MANCHE, OB_ABATTRE: OB_ABATTRE, OB_SURVIE: OB_SURVIE, OB_CHEF: OB_CHEF,
      C_TIR: C_TIR, C_ROQUETTE: C_ROQUETTE, C_MINE: C_MINE, C_ROCHE: C_ROCHE, C_STALACTITE: C_STALACTITE, C_ECLAIR: C_ECLAIR, C_GEYSER: C_GEYSER,
      EV: { ABATTU: EV_ABATTU, TOUCHE: EV_TOUCHE, ROCHE: EV_ROCHE, BONUS: EV_BONUS, CAISSE: EV_CAISSE, EXPLOSION: EV_EXPLOSION, TIR: EV_TIR,
        STAL_CHUTE: EV_STAL_CHUTE, STAL_BRIS: EV_STAL_BRIS, ECLAIR_ALERTE: EV_ECLAIR_ALERTE, ECLAIR: EV_ECLAIR, RAFALE_ALERTE: EV_RAFALE_ALERTE,
        RAFALE: EV_RAFALE, GEYSER_ALERTE: EV_GEYSER_ALERTE, GEYSER: EV_GEYSER, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE,
        REAPPARITION: EV_REAPPARITION, SURCHAUFFE: EV_SURCHAUFFE, BALLON: EV_BALLON, ANNEAU: EV_ANNEAU, FIN: EV_FIN, GO: EV_GO,
        MINE_POSEE: EV_MINE_POSEE, BOUCLIER: EV_BOUCLIER, VAGUE: EV_VAGUE, VAGUE_FIN: EV_VAGUE_FIN },
      SV_VIES: SV_VIES, SV_VIES_MAX: SV_VIES_MAX, SV_PAUSE: SV_PAUSE, SV_CHEF: SV_CHEF, SV_ARENE: SV_ARENE, SV_BONUS_CHEF: SV_BONUS_CHEF,
    },
    outils: {
      arene: arene, rocheBrute: rocheBrute, roche: roche, configMission: configMission, classement: classement,
      angleTir: angleTir, enVol: enVol, ennemis: ennemis, bruit: bruit, hache: hache,
    },
  };

  window.JEL_SIM = SIM;
})();
