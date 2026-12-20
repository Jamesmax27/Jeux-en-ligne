  /* Tartes Volantes — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.to.slice(0, e.nc), e.nqi, e.nr.slice(0, e.nc), e.pt.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, VMAX: VMAX, VIES: VIES, ABRI: ABRI, KO: KO,
      POELE: POELE, POELE_RECHARGE: POELE_RECHARGE, POELE_PORTEE: POELE_PORTEE,
      ANNONCE: ANNONCE, REPOS: REPOS, MUR: MUR, TIR_MIN: TIR_MIN,
      TARTE: TARTE, TOMATE: TOMATE, POIS: POIS, PLATE: PLATE, TARTE_RAYON: TARTE_RAYON, TOMATE_R: TOMATE_R, POIS_R: POIS_R, PLATE_R: PLATE_R,
      POIS_NB: POIS_NB, POIS_ECART: POIS_ECART, TOMATE_VIT: TOMATE_VIT, POIS_VIT: POIS_VIT, QMAX: QMAX,
      F_TARTE: F_TARTE, F_TOMATE: F_TOMATE, F_POIS: F_POIS, F_TOUT: F_TOUT,
      V_ABSENT: V_ABSENT, V_PISTE: V_PISTE, V_KO: V_KO, V_BORD: V_BORD,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, OBJETS: OBJETS, MACHINES: MACHINES, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DEPART: DEPART, FIN_DELAI: FIN_DELAI,
      EV: { ALLUME: EV_ALLUME, TIR: EV_TIR, TOUCHE: EV_TOUCHE, RENVOI: EV_RENVOI, ECRASE: EV_ECRASE, ELIMINE: EV_ELIMINE, POELE: EV_POELE,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, BOUSCULE: EV_BOUSCULE, BORD: EV_BORD },
      demiCote: demiCote, dirPlace: dirPlace, caseDepart: caseDepart, libre: libre, sansObstacle: sansObstacle, forceDe: forceDe,
      devant: devant, devantManche: devantManche, prises: prises, debout: debout, aLAbri: aLAbri, poeleLevee: poeleLevee,
      adversaireDansAxe: adversaireDansAxe, dureeVol: dureeVol, rayonDe: rayonDe, dureeTour: dureeTour, vitesseMax: vitesseMax,
      batirCuisine: batirCuisine, menaces: menaces, passage: passage,
    },
  };
})();
