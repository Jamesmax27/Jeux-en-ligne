  /* Pyramide Mouvante — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.sc.slice(0, e.nc), e.wp]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, CELLULE: CELLULE, MT: MT, PR: PR, VMAX: VMAX, POOL: POOL, PRISE: PRISE, LACHE: LACHE, VOL: VOL, LOIN: LOIN,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, FORMES: FORMES, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, FIN_PARTIE: FIN_PARTIE, RANG_POINTS: RANG_POINTS, DUREE_EN_LIGNE: DUREE_EN_LIGNE, MANCHES_EN_LIGNE: MANCHES_EN_LIGNE,
      CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, CULBUTE: CULBUTE, ETOURDI: ETOURDI, TOUCHE: TOUCHE,
      GLISSE_PAS: GLISSE_PAS, GLISSE_ANNONCE: GLISSE_ANNONCE, GLISSE_PERIODE: GLISSE_PERIODE, DALLE_R: DALLE_R, DALLE_RECHARGE: DALLE_RECHARGE, PASSAGE_R: PASSAGE_R, COLONNE_R: COLONNE_R,
      F_CHARGE: F_CHARGE, F_MURS: F_MURS, F_DALLE: F_DALLE, F_PASSAGES: F_PASSAGES, F_TOUT: F_TOUT,
      EV: { CHARGE: EV_CHARGE, CHOC: EV_CHOC, PRIS: EV_PRIS, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, ANNONCE: EV_ANNONCE, GLISSE: EV_GLISSE,
        DALLE: EV_DALLE, DALLE_PRETE: EV_DALLE_PRETE, PASSAGE: EV_PASSAGE, APPARU: EV_APPARU, DEBOUT: EV_DEBOUT, BOUSCULE: EV_BOUSCULE, DOUBLE: EV_DOUBLE, POSE: EV_POSE },
      taille: taille, scarabeesMax: scarabeesMax, labyrinthe: labyrinthe, tracer: tracer, lab: lab, image: image, idBord: idBord, caseDe: caseDe, indiceCase: indiceCase,
      centreMobile: centreMobile, bordFerme: bordFerme, sortir: sortir, dansMur: dansMur, vue: vue, trappeSous: trappeSous, surDalle: surDalle,
      dirPlace: dirPlace, quartPlace: quartPlace, caseDepart: caseDepart, forceDe: forceDe, devant: devant, scarabeesEquipe: scarabeesEquipe, ramasses: ramasses,
      enCharge: enCharge, enCulbute: enCulbute, vitesseMax: vitesseMax, lacher: lacher, culbuter: culbuter, explorer: explorer, penser: penser,
    },
  };
})();
