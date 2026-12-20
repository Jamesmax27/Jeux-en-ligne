  /* Hologrammes Brouillés — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.mi, e.g.slice(0, e.nt * CASES_MAX), e.r.slice(0, e.nt * CASES_MAX), e.ok.slice(0, e.nt), e.cp.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, CASES_MAX: CASES_MAX,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, GRILLES: GRILLES, CARTES: CARTES, HOLOS: HOLOS, NIVEAUX: NIVEAUX,
      FORCES: FORCES, FORCE_CTL: FORCE_CTL, PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS,
      F_TOURNE: F_TOURNE, BESOINS: BESOINS,
      EV: { ECHANGE: EV_ECHANGE, TOURNE: EV_TOURNE, PLACE: EV_PLACE, DEFAIT: EV_DEFAIT, FINI: EV_FINI, PRESQUE: EV_PRESQUE, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE },
      juste: juste, coupsMin: coupsMin, presque: presque, devant: devant, forceDe: forceDe, rechDe: rechDe,
    },
  };
})();
