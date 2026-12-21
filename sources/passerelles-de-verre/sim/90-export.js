  /* Passerelles de Verre — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
    // Instantané et reprise : une simple copie. Fournis, ils évitent au moteur de garder une copie de l'état
    // à chaque tick (le dessin place lui-même les funambules entre deux ticks, d'après leurs sauts).
    exporter: function (e) { return JSON.parse(JSON.stringify(e)); },
    importer: function (d) { return d; },
    essais: {
      variete: function (e) { return [e.mc, e.lp, e.ch.slice(0, e.lp), e.pi.slice(0, e.nc), e.nrt.slice(0, e.nc), e.ar.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, NG: NG, SAUT: SAUT, ALLUME: ALLUME, RAPPEL: RAPPEL, RAPPEL_DUREE: RAPPEL_DUREE, CHUTE: CHUTE, FILET: FILET, VU: VU,
      HAUT: HAUT, DROITE: DROITE, BAS: BAS, GAUCHE: GAUCHE, DX: DX, DY: DY,
      BALCON: BALCON, ARRIVEE: ARRIVEE, REFUS_VIDE: REFUS_VIDE, REFUS_TROU: REFUS_TROU, PIEGE: PIEGE,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, PASSERELLES: PASSERELLES, LONGUEURS: LONGUEURS, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, APRES_PREMIER: APRES_PREMIER, TOUS_ARRIVES: TOUS_ARRIVES, DUREE_EN_LIGNE: DUREE_EN_LIGNE, MANCHES_EN_LIGNE: MANCHES_EN_LIGNE,
      EV: { SAUT: EV_SAUT, POSE: EV_POSE, CASSE: EV_CASSE, FILET: EV_FILET, RETOUR: EV_RETOUR, REFUS: EV_REFUS, RAPPEL: EV_RAPPEL, ARRIVEE: EV_ARRIVEE,
        MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE },
      forceDe: forceDe, profil: profil, connait: connait, caseDe: caseDe, cible: cible, cibleDepuis: cibleDepuis, directionVers: directionVers,
      tracer: tracer, tracerUn: tracerUn, plusCourt: plusCourt, rappelActif: rappelActif, prochainRappel: prochainRappel, enJeu: enJeu, libre: libre,
      candidats: candidats, sure: sure, devant: devant, devantSurPasserelle: devantSurPasserelle, chutesEquipe: chutesEquipe,
    },
  };
})();
