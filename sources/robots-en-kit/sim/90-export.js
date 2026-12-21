  /* Robots en Kit — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.pk.slice(0, e.nc), e.ms.slice(0, e.nt), e.gs]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, SR: SR, VMAX: VMAX, HS: HS, PORTEE: PORTEE, GESTE: GESTE, NSOL: NSOL, SOL_DUREE: SOL_DUREE,
      AFFICHE: AFFICHE, TAILLE_MIN: TAILLE_MIN, TAILLE_MAX: TAILLE_MAX, SORTES: SORTES, PIECES: PIECES,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, OBJETS: OBJETS, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL, PLUSIEURS: PLUSIEURS,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DUREE_EN_LIGNE: DUREE_EN_LIGNE, MANCHES_EN_LIGNE: MANCHES_EN_LIGNE,
      CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, CULBUTE: CULBUTE, ETOURDI: ETOURDI, PRISE_ATTENTE: PRISE_ATTENTE,
      EV: { CHARGE: EV_CHARGE, CHOC: EV_CHOC, DOUBLE: EV_DOUBLE, DEBOUT: EV_DEBOUT, BOUSCULE: EV_BOUSCULE, PREND: EV_PREND, REPOSE: EV_REPOSE,
        LACHE: EV_LACHE, POSE: EV_POSE, REFUS: EV_REFUS, REUSSI: EV_REUSSI, RATE: EV_RATE, COMMANDE: EV_COMMANDE, DISPARU: EV_DISPARU,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE },
      demiCote: demiCote, carte: carte, image: image, COTE_PLACE: COTE_PLACE, placesDe: placesDe, caseDepart: caseDepart, libre: libre, sansObstacle: sansObstacle,
      grille: grille, distances: distances, carteDistances: carteDistances, DR: DR, caseDe: caseDe, centreCase: centreCase, forceDe: forceDe, devant: devant, devantManche: devantManche,
      enCharge: enCharge, enCulbute: enCulbute, vitesseMax: vitesseMax, geste: geste, presEtabli: presEtabli, bacAPortee: bacAPortee, pieceAPortee: pieceAPortee,
      melange: melange, demandee: demandee, montree: montree, cleCommande: cleCommande, equipePresente: equipePresente, taille: taille, champ: champ, pointsDe: pointsDe, valeur: valeur, besoin: besoin,
    },
  };
})();
