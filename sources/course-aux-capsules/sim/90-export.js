  /* Course aux Capsules — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.pd.slice(0, e.nc), e.ss.slice(0, e.nc), e.nr.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, HW: HW, VMAX: VMAX, FOND_D: FOND_D, DEPART_D: DEPART_D, BAIE: BAIE, RETOUR: RETOUR,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, PLANS: PLANS, TRONCONS: TRONCONS, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, APRES_PREMIER: APRES_PREMIER, DUREE_EN_LIGNE: DUREE_EN_LIGNE,
      SAUT: SAUT, SAUT_G: SAUT_G, CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, SOUFFLE: SOUFFLE, CULBUTE: CULBUTE, TURBO: TURBO, RATE: RATE, PROTEGE: PROTEGE, AVERT: AVERT, RAYON_EP: RAYON_EP, MARGE_TROU: MARGE_TROU,
      EV: { SAUT: EV_SAUT, CHARGE: EV_CHARGE, CHOC: EV_CHOC, DOUBLE: EV_DOUBLE, RATE: EV_RATE, RETOUR: EV_RETOUR, SAS: EV_SAS, TURBO: EV_TURBO, ARRIVEE: EV_ARRIVEE,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, DEBOUT: EV_DEBOUT, BOUSCULE: EV_BOUSCULE, ATTERRIT: EV_ATTERRIT, PROTEGE: EV_PROTEGE },
      piste: piste, porteOuverte: porteOuverte, plaqueActive: plaqueActive, plaqueAlerte: plaqueAlerte, ventActif: ventActif, rayonD: rayonD, angle: angle, cosF: cosF, sinF: sinF,
      videSous: videSous, sansGravite: sansGravite, solideFixe: solideFixe, champ: champ, avancee: avancee, couloirDepart: couloirDepart,
      regarder: regarder, directionSaut: directionSaut, brasTouche: brasTouche, rayonTouche: rayonTouche, plaqueSous: plaqueSous,
      forceDe: forceDe, devant: devant, ratesEquipe: ratesEquipe, enCharge: enCharge, enCulbute: enCulbute, enLAir: enLAir, enCourse: enCourse, vitesseMax: vitesseMax,
    },
  };
})();
