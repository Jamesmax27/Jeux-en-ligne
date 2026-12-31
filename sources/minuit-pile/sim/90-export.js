  /* Minuit Pile — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.vi.slice(0, e.nc), e.aA.slice(0, e.nr), e.fr.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, PR: PR, VMAX: VMAX, ACCROUPI: ACCROUPI, MOYEU: MOYEU, DEPART: DEPART, REBORD: REBORD, TOUR: TOUR,
      GESTE: GESTE, PROTEGE_DE: PROTEGE_DE, PROTEGE_A: PROTEGE_A, RECHARGE: RECHARGE, PILE: PILE, PERIODE_MIN: PERIODE_MIN, RALENTI: RALENTI, RALENTI_DEBUT: RALENTI_DEBUT, RALENTI_FIN: RALENTI_FIN,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, PROGRAMMES: PROGRAMMES, NIVEAUX: NIVEAUX, FORCES: FORCES, FORCE_CTL: FORCE_CTL,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, ANNONCE: ANNONCE, DEMARRAGE: DEMARRAGE, LIMITE: LIMITE,
      CHARGE_DUREE: CHARGE_DUREE, CHARGE_RECHARGE: CHARGE_RECHARGE, CHARGE_VIT: CHARGE_VIT, CULBUTE: CULBUTE, ETOURDI: ETOURDI, TOUCHE: TOUCHE,
      F_HAUTE: F_HAUTE, F_SENS: F_SENS, F_CHARGE: F_CHARGE, F_TOUT: F_TOUT,
      EV: { SAUT: EV_SAUT, BAISSE: EV_BAISSE, FRANCHI: EV_FRANCHI, SORTI: EV_SORTI, CHARGE: EV_CHARGE, CHOC: EV_CHOC, DOUBLE: EV_DOUBLE, DEBOUT: EV_DEBOUT,
        BOUSCULE: EV_BOUSCULE, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE, ANNONCE: EV_ANNONCE, AIGUILLE: EV_AIGUILLE, SENS: EV_SENS, VITESSE: EV_VITESSE, MINUIT: EV_MINUIT },
      rayonCadran: rayonCadran, dirPlace: dirPlace, caseDepart: caseDepart, caseRebord: caseRebord, rayonDepart: rayonDepart, anneauDe: anneauDe,
      vecteur: function (t) { vecteur(t); return [VX, VY]; }, croise: croise, presente: presente, appliquer: appliquer, tournerAnneau: tournerAnneau,
      forceDe: forceDe, devant: devant, franchies: franchies, debout: debout, equipesDebout: equipesDebout,
      enCharge: enCharge, enCulbute: enCulbute, geste: geste, enLair: enLair, accroupi: accroupi, protege: protege, peutGeste: peutGeste, peutCharger: peutCharger,
      vitesseMax: vitesseMax, prevoir: function (e, x, y, k, H, informe, max) { var p = prevoir(e, x, y, k, H, informe, max || 4); return { n: p.n, t: p.t.slice(0, p.n), s: p.s.slice(0, p.n) }; },
      planifier: function (p, F) { for (var i = 0; i < 6; i++) PLAN.saute[i] = 0; var r = planifier({ n: p.t.length, t: p.t, s: p.s }, F); return { ks: r.ks, t: r.t, s: r.s, fin: r.fin }; }, contourner: contourner,
    },
  };
})();
