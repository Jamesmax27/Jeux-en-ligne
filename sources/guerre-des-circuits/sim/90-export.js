  /* Guerre des Circuits — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

  window.JEL_SIM = {
    camps: CAMPS,
    periodeBot: 1,
    reglages: { tickMs: TICK, delaiEntree: 2 },
    cartes: CARTES,
    modes: { duel: { equipes: EQUIPES.duel }, chacun8: { equipes: EQUIPES.chacun8 }, chacun4: { equipes: EQUIPES.chacun4 }, equipes: { equipes: EQUIPES.equipes }, duos: { equipes: EQUIPES.duos } },
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: bot,
    fin: fin,
    essais: {
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.cn.slice(0, e.nt), e.ms.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, CELL: CELL, PR: PR, VMAX: VMAX, RB: RB, RB_SURT: RB_SURT, PAD: PAD,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, OBJETS: OBJETS, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DEPART: DEPART, DUREE_EN_LIGNE: DUREE_EN_LIGNE,
      SURT: SURT, SURT_R: SURT_R, PROC_TEMPS: PROC_TEMPS, PROC_RECHARGE: PROC_RECHARGE, PROC_VITESSE: PROC_VITESSE,
      BAL_ANNONCE: BAL_ANNONCE, BAL_PASSAGE: BAL_PASSAGE, BAL_PERIODE: BAL_PERIODE,
      F_PROC: F_PROC, F_SURT: F_SURT, F_BAL: F_BAL, F_TOUT: F_TOUT,
      EV: { MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, SUR_PROC: EV_SUR_PROC, PIRATE: EV_PIRATE, PROC_PRET: EV_PROC_PRET,
        SURT_LA: EV_SURT_LA, SURT: EV_SURT, SURT_FIN: EV_SURT_FIN, SURT_PERDUE: EV_SURT_PERDUE,
        BAL_ANNONCE: EV_BAL_ANNONCE, BAL: EV_BAL, BAL_FIN: EV_BAL_FIN, RECOUVRE: EV_RECOUVRE },
      tailleGrille: tailleGrille, plateau: plateau, plateauDe: plateauDe, dirPlace: dirPlace, caseDepart: caseDepart, libre: libre, sansObstacle: sansObstacle,
      surSocle: surSocle, dansBande: dansBande, largeurBande: largeurBande, caseDe: caseDe, centre: centre, distances: distances,
      forceDe: forceDe, devant: devant, peintes: peintes, vitesseMax: vitesseMax, equipePresente: equipePresente,
    },
  };
})();
