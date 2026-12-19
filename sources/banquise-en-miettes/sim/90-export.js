  /* Banquise en Miettes — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.vi.slice(0, e.nc), e.bt.slice(0, e.nt)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, TS: TS, PR: PR, VMAX: VMAX,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, NAGE: NAGE, CREDIT: CREDIT, EAU_DUREE: EAU_DUREE, REGEL_DUREE: REGEL_DUREE,
      SAUT_DUREE: SAUT_DUREE, SAUT_RECHARGE: SAUT_RECHARGE, GLISSE_DUREE: GLISSE_DUREE, GLISSE_RECHARGE: GLISSE_RECHARGE,
      F_SAUT: F_SAUT, F_GLISSE: F_GLISSE, F_POISSON: F_POISSON,
      POISSON_DUREE: POISSON_DUREE, POISSON_PRISE: POISSON_PRISE, POISSON_NIVEAU: POISSON_NIVEAU, RANG_POINTS: RANG_POINTS,
      G: { SOLIDE: G_SOLIDE, FISSURE: G_FISSURE, EAU: G_EAU, REGEL: G_REGEL },
      V: { ABSENT: V_ABSENT, GLACE: V_GLACE, EAU: V_EAU, RIVE: V_RIVE },
      EV: { SAUT: EV_SAUT, ATTERRI: EV_ATTERRI, GLISSE: EV_GLISSE, POUSSE: EV_POUSSE, PLOUF: EV_PLOUF, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, VAGUE: EV_VAGUE, COULE: EV_COULE, GEL: EV_GEL, FONTE: EV_FONTE, RIVE: EV_RIVE, POISSON: EV_POISSON, PRIS: EV_PRIS, PARTI: EV_PARTI },
      tailleGrille: tailleGrille, dansForme: dansForme, tuile: tuile, centreTuile: centreTuile, eauSous: eauSous,
      caseDepart: caseDepart, dirPlace: dirPlace, forceDe: forceDe, devant: devant, tenue: tenue, pousses: pousses,
      enLAir: enLAir, glisse: glisse,
    },
  };
})();
