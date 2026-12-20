  /* Alerte Virus — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.iq, e.tq, e.vi.slice(0, e.nc), e.ux.slice(0, e.nc), e.pt.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, VMAX: VMAX, DALLE: DALLE, DEMI_MIN: DEMI_MIN,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, OBJETS: OBJETS, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DEPART: DEPART, MANCHES_EN_LIGNE: MANCHES_EN_LIGNE,
      CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, CULBUTE: CULBUTE, ETOURDI: ETOURDI, RENVOI: RENVOI, TOUCHE: TOUCHE,
      COMPTE: COMPTE, COMPTE_PAS: COMPTE_PAS, COMPTE_MIN: COMPTE_MIN, PAUSE: PAUSE, CLIGNE: CLIGNE,
      CURSEUR_VIT: CURSEUR_VIT, PIEGE_RAYON: PIEGE_RAYON, PIEGE_RECHARGE: PIEGE_RECHARGE, PIEGE_VIE: PIEGE_VIE, PIEGE_MAX: PIEGE_MAX,
      LENT: LENT, LENT_DUREE: LENT_DUREE, INFECTE: INFECTE, F_PIEGE: F_PIEGE,
      EV: { CHARGE: EV_CHARGE, CHOC: EV_CHOC, DOUBLE: EV_DOUBLE, VIRUS: EV_VIRUS, PURGE: EV_PURGE, ANNEAU: EV_ANNEAU, ETEINT: EV_ETEINT,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, DEBOUT: EV_DEBOUT, BOUSCULE: EV_BOUSCULE, PIEGE: EV_PIEGE, PIEGE_PRIS: EV_PIEGE_PRIS, BLOQUE: EV_BLOQUE },
      demiDalles: demiDalles, dirPlace: dirPlace, caseDepart: caseDepart, libre: libre, sansObstacle: sansObstacle, meubleLa: meubleLa,
      grille: grille, distances: distances, caseDe: caseDe, centreCase: centreCase,
      forceDe: forceDe, devant: devant, passes: passes, debout: debout, compteDuTour: compteDuTour, equipesDebout: equipesDebout, nDebout: nDebout,
      enCharge: enCharge, enCulbute: enCulbute, ralenti: ralenti, vitesseMax: vitesseMax,
    },
  };
})();
