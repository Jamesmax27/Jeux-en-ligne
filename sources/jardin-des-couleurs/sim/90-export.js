  /* Jardin des Couleurs — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

  window.JEL_SIM = {
    camps: CAMPS,
    periodeBot: 2,
    reglages: { tickMs: TICK, delaiEntree: 2 },
    cartes: JARDINS,
    modes: { duel: { equipes: EQUIPES.duel }, chacun8: { equipes: EQUIPES.chacun8 }, chacun4: { equipes: EQUIPES.chacun4 }, equipes: { equipes: EQUIPES.equipes }, duos: { equipes: EQUIPES.duos } },
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: bot,
    fin: fin,
    essais: {
      variete: function (e) { return [e.ma, e.x.slice(0, e.nc), e.y.slice(0, e.nc), comptes(e)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, U: U, DEMI: DEMI, MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, JARDINS: JARDINS, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, TURBO: TURBO, PELLE: PELLE, BONUS_VIE: BONUS_VIE,
      F_BOUCLE: F_BOUCLE, F_BONUS: F_BONUS, B_ARROSOIR: B_ARROSOIR, B_TURBO: B_TURBO, B_PELLE: B_PELLE,
      D: { ROCHER: D_ROCHER, EAU: D_EAU, HAIE: D_HAIE, ARBRE: D_ARBRE, KIOSQUE: D_KIOSQUE },
      EV: { BOUCLE: EV_BOUCLE, BONUS: EV_BONUS, APPARU: EV_APPARU, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, PELLE: EV_PELLE, ARROSE: EV_ARROSE, BLOQUE: EV_BLOQUE, PLEIN: EV_PLEIN },
      PLEIN_DELAI: PLEIN_DELAI, ARROSOIR_MIN: ARROSOIR_MIN, terreLibre: terreLibre,
      comptes: comptes, forceDe: forceDe, vitesseDe: vitesseDe, placesDepart: placesDepart, batirJardin: batirJardin,
    },
  };
})();
