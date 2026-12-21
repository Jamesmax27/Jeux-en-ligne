  /* Grand Prix des Lucioles — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.pl.slice(0, e.nc), e.nch.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, RV: RV, HL: HL, VMAX: VMAX, ROT: ROT, TOURS: TOURS, NV: NV, VOIE: VOIE,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, CIRCUITS: CIRCUITS, BITS: BITS, TOUT: TOUT, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, APRES_PREMIER: APRES_PREMIER, DUREE_EN_LIGNE: DUREE_EN_LIGNE,
      TURBO: TURBO, TURBO_PCT: TURBO_PCT, BRINDILLE_PCT: BRINDILLE_PCT, FLAQUE_ROT: FLAQUE_ROT, CULBUTE: CULBUTE, AVERT: AVERT, GOUTTE_R: GOUTTE_R, CHOC_CAILLOU: CHOC_CAILLOU, CHOC_MUR: CHOC_MUR,
      LIGNE_D: LIGNE_D, RANG_D: RANG_D, ARRIVE_PCT: ARRIVE_PCT,
      EV: { TURBO: EV_TURBO, CAILLOU: EV_CAILLOU, GOUTTE: EV_GOUTTE, TAMPON: EV_TAMPON, MUR: EV_MUR, TOUR: EV_TOUR, ARRIVEE: EV_ARRIVEE,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, GLISSE: EV_GLISSE, BRINDILLE: EV_BRINDILLE, PLOUF: EV_PLOUF, DEBOUT: EV_DEBOUT },
      piste: piste, trace: trace, pointPiste: pointPiste, situer: situer, ecartS: ecartS, ligneDe: ligneDe, viser: viser, voieD: voieD,
      phaseGoutte: phaseGoutte, avantGoutte: avantGoutte, goutteAnnoncee: goutteAnnoncee, dansFlaque: dansFlaque,
      cosF: cosF, sinF: sinF, angleDe: angleDe, ecartAngle: ecartAngle, grille: grille, caseDepart: caseDepart,
      forceDe: forceDe, allure: allure, devant: devant, chocsEquipe: chocsEquipe, enCulbute: enCulbute, enCourse: enCourse,
    },
  };
})();
