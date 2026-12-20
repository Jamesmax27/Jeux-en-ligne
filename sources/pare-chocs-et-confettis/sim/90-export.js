
  /* Pare-Chocs et Confettis — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.hd.slice(0, e.nc), e.mu.slice(0, e.nc), e.ms.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, VMAX: VMAX, TOURNE: TOURNE, QR: QR, QV: QV, QVIE: QVIE, QMAX: QMAX, PRISE: PRISE,
      TIRS: TIRS, RECHARGE: RECHARGE, TOURNIS: TOURNIS, PROTECTION: PROTECTION, BOUCLIER: BOUCLIER, ANNONCE: ANNONCE, VIE_BONUS: VIE_BONUS,
      AIDE_COS: AIDE_COS, AIDE_PORTEE: AIDE_PORTEE, VAGUES: VAGUES, VAGUE_PREMIERE: VAGUE_PREMIERE,
      BONUS_CANON: BONUS_CANON, BONUS_BOUCLIER: BONUS_BOUCLIER, F_BOUCLIER: F_BOUCLIER,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, BONUS: BONUS, OBJETS: OBJETS, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DEPART: DEPART, R_TOUR: R_TOUR,
      EV: { MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, TIR: EV_TIR, TOUCHE: EV_TOUCHE, PARE: EV_PARE, ECLATE: EV_ECLATE, APPARU: EV_APPARU,
        PRIS: EV_PRIS, CHOC: EV_CHOC, MUR: EV_MUR, RETOUR: EV_RETOUR, FIN_BOUCLIER: EV_FIN_BOUCLIER, ETEINT: EV_ETEINT },
      demiCote: demiCote, dirPlace: dirPlace, caseDepart: caseDepart, libre: libre, sansObstacle: sansObstacle, grille: grille, distances: distances,
      caseDe: caseDe, centreCase: centreCase, forceDe: forceDe, devant: devant, devantManche: devantManche, pris: pris, vecteur: vecteur, capVers: capVers,
      viser: viser, touchable: touchable, tourbillon: tourbillon, protegee: protegee, mainsLibres: mainsLibres, peutTirer: peutTirer, vitesseMax: vitesseMax,
      vue: vue, vueTir: vueTir, etape: etape,
    },
  };
})();
