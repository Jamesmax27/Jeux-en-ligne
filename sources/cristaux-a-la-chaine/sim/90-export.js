  /* Cristaux à la Chaîne — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.sc.slice(0, e.nc), e.ms.slice(0, e.nt), e.nw]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) et les essais : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, VMAX: VMAX, TW: TW, BRAS: BRAS, PONT: PONT, ZONE_TUNNEL: ZONE_TUNNEL, ZONE_FIN: ZONE_FIN, CMAX: CMAX, BOUT_L: BOUT_L, BOUT_T: BOUT_T, DEMI: DEMI, GALERIES: GALERIES,
      VALEUR: VALEUR, PIEGE: PIEGE, PIEGE_ETOURDI: PIEGE_ETOURDI, PIEGE_PERTE: PIEGE_PERTE,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, MINES: MINES, OBJETS: OBJETS, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DUREE_EN_LIGNE: DUREE_EN_LIGNE, MANCHES_EN_LIGNE: MANCHES_EN_LIGNE,
      CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, CULBUTE: CULBUTE,
      F_PIEGE: F_PIEGE, F_CHARGE: F_CHARGE, F_TOUT: F_TOUT,
      EV: { CHARGE: EV_CHARGE, CHOC: EV_CHOC, DOUBLE: EV_DOUBLE, PRIS: EV_PRIS, PIEGE: EV_PIEGE, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE,
        DEBOUT: EV_DEBOUT, BOUSCULE: EV_BOUSCULE, DEPART: EV_DEPART },
      demiCote: demiCote, geo: geo, pointVoie: pointVoie, DIR: DIR, prenable: prenable, sousPont: sousPont, surPont: surPont,
      caseDepart: caseDepart, quartPlace: quartPlace, libre: libre, sansObstacle: sansObstacle,
      grille: grille, remplir: remplir, distCase: distCase, champPoste: champPoste, INF: INF, caseDe: caseDe, centreCase: centreCase, postes: postes,
      avancement: avancement, vitesseWagon: vitesseWagon, ecartDeparts: ecartDeparts,
      forceDe: forceDe, devant: devant, somme: somme, debout: debout, etourdi: etourdi, enCharge: enCharge, enCulbute: enCulbute, vitesseMax: vitesseMax,
    },
  };
})();
