  /* Noyau Néon — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.nq, e.nx, e.ny, e.ms.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, NR: NR, VMAX: VMAX, PORTEUR: PORTEUR,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, OBJETS: OBJETS, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DEPART: DEPART,
      CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, CULBUTE: CULBUTE, IMMUNITE: IMMUNITE, PRISE_ATTENTE: PRISE_ATTENTE,
      ZONE_PART: ZONE_PART, ETOURDI: ETOURDI, ZONE_DUREE: ZONE_DUREE, ZONE_ANNONCE: ZONE_ANNONCE, ZONE_PREMIERE: ZONE_PREMIERE, F_ZONE: F_ZONE,
      EV: { CHARGE: EV_CHARGE, CHOC: EV_CHOC, PRIS: EV_PRIS, PASSE: EV_PASSE, BOUCLIER: EV_BOUCLIER, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE,
        ANNONCE: EV_ANNONCE, ZONE: EV_ZONE, DEBOUT: EV_DEBOUT, REBOND: EV_REBOND, BOUSCULE: EV_BOUSCULE, DOUBLE: EV_DOUBLE },
      demiCote: demiCote, dirPlace: dirPlace, caseDepart: caseDepart, libre: libre, sansObstacle: sansObstacle, grille: grille, distances: distances, caseDe: caseDe, centreCase: centreCase, dansZone: dansZone, forceDe: forceDe, devant: devant, pris: pris,
      enCharge: enCharge, enCulbute: enCulbute, vitesseMax: vitesseMax,
    },
  };
})();
