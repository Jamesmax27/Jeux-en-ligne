  /* Faux Pas en Direct — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.to, e.sq, e.vi.slice(0, e.nc), e.pr.slice(0, e.nc), e.pj.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, LONGUEUR_DEPART: LONGUEUR_DEPART, ANNONCE: ANNONCE, ECART: ECART, BRAVO: BRAVO, DECISION: DECISION,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, NIVEAUX: NIVEAUX, FORCES: FORCES, RYTHMES: RYTHMES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DUREE_EN_LIGNE: DUREE_EN_LIGNE, PIEGES_EN_LIGNE: PIEGES_EN_LIGNE,
      EV: { TOUR: EV_TOUR, FLECHE: EV_FLECHE, AVOUS: EV_AVOUS, PAS: EV_PAS, FINI: EV_FINI, TRAPPE: EV_TRAPPE, BRAVO: EV_BRAVO, GAGNE: EV_GAGNE,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, DERNIER: EV_DERNIER, SEUL: EV_SEUL },
      forceDe: forceDe, devant: devant, justes: justes, attendu: attendu, estPiege: estPiege, flecheMontree: flecheMontree, blanc: blanc,
      battement: battement, fenetre: fenetre, equipeEnJeu: equipeEnJeu, equipePresente: equipePresente, toursEquipe: toursEquipe, erreurPour: erreurPour,
    },
  };
})();
