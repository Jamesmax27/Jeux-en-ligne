  /* Cache-Cache Laser — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.vi.slice(0, e.nc), e.ns.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, VMAX: VMAX, CASE: CASE, RECHARGE: RECHARGE, LARGEUR: LARGEUR, VISEE: VISEE, AIDE_MAX: AIDE_MAX,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, PLANS: PLANS, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DUREE_EN_LIGNE: DUREE_EN_LIGNE, MANCHES_EN_LIGNE: MANCHES_EN_LIGNE,
      EV: { TIR: EV_TIR, TOUCHE: EV_TOUCHE, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE },
      cotePieces: cotePieces, grilleDe: grilleDe, grille: grille, caseDe: caseDe, centreCase: centreCase, murEn: murEn, voit: voit, parcours: parcours,
      distances: distances, caseDepart: caseDepart, placeAnneau: placeAnneau, cibleDe: cibleDe, regard: regard, cranVers: cranVers,
      forceDe: forceDe, devant: devant, equipeEnJeu: equipeEnJeu, nEnJeu: nEnJeu, etape: etape, ennemisDe: ennemisDe,
    },
  };
})();
