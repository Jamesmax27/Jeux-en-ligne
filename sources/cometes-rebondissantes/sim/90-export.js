  /* Comètes Rebondissantes — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

  window.JEL_SIM = {
    camps: CAMPS,
    periodeBot: 1,
    reglages: { tickMs: TICK, delaiEntree: 2 },
    cartes: ARENES,
    modes: { duel: { equipes: EQUIPES.duel }, chacun8: { equipes: EQUIPES.chacun8 }, chacun4: { equipes: EQUIPES.chacun4 }, equipes: { equipes: EQUIPES.equipes }, duos: { equipes: EQUIPES.duos } },
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: bot,
    fin: fin,
    essais: {
      variete: function (e) { return [e.ma, e.pp.slice(0, e.nc), e.nr.slice(0, e.nc), e.bt.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, CR: CR, GEOM: GEOM, POTEAU: POTEAU, PORTAIL: PORTAIL, LUNE_R: LUNE_R,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, ARENES: ARENES, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, FENETRE: FENETRE, RECHARGE: RECHARGE,
      F_FORT: F_FORT, F_DOREE: F_DOREE,
      C: { ID: C_ID, X: C_X, Y: C_Y, VX: C_VX, VY: C_VY, SP: C_SP, B: C_B, L: C_L, G: C_G, P: C_P, C: C_C, F: C_F, A: C_A },
      O: { ASTEROIDE: O_ASTEROIDE, PLANETE: O_PLANETE, PILIER: O_PILIER, POTEAU: O_POTEAU, LUNE: O_LUNE },
      EV: { RENVOI: EV_RENVOI, FORT: EV_FORT, BUT: EV_BUT, APPARU: EV_APPARU, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, OBSTACLE: EV_OBSTACLE, PORTAIL: EV_PORTAIL, ELAN: EV_ELAN, MUR: EV_MUR },
      geom: geom, axes: axes, versMonde: versMonde, profondeur: profondeur, decalage: decalage, dirCote: dirCote,
      forceDe: forceDe, vitesse: vitesse, devant: devant, encaissees: encaissees, vitesseBouclier: vitesseBouclier, obstaclesArene: obstaclesArene,
    },
  };
})();
