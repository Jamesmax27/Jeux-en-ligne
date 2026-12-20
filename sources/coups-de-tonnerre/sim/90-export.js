  /* Coups de Tonnerre — simulation, partie 4 : ce que voit le moteur (et, à part, le dessin). */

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
      variete: function (e) { return [e.mc, e.po, e.px.slice(0, e.nc), e.py.slice(0, e.nc), e.ou.slice(0, e.nc), e.bx.length, e.nti.slice(0, e.nc)]; },
    },
    // Pour l'appareil (dessin, carrière, bilan) : rien de ceci n'est appelé par le moteur.
    outils: {
      PH_CHOIX: PH_CHOIX, CHOIX: CHOIX, CHOIX_JOUEURS: CHOIX_JOUEURS, ORDRE_EQUIPE: ORDRE_EQUIPE, ORDRE_PRET: ORDRE_PRET, robotDEquipe: robotDEquipe, humain: humain,
      TICK: TICK, CAMPS: CAMPS, CASE: CASE, PR: PR, VMAX: VMAX, LENT: LENT, OBR: OBR,
      CHARGE_MAX: CHARGE_MAX, RECHARGE: RECHARGE, BR_MIN: BR_MIN, BR_MAX: BR_MAX, BV: BV, B_VIE: B_VIE, CREDIT: CREDIT,
      CLIGNE: CLIGNE, PREMIER: PREMIER, MORCEAU: MORCEAU,
      MODES: MODES, MODES_MENU: MODES_MENU, EQUIPES: EQUIPES, CARTES: CARTES, NIVEAUX: NIVEAUX, FORCES: FORCES,
      PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, RANG_POINTS: RANG_POINTS, DEPART: DEPART,
      EV: { TIR: EV_TIR, TOUCHE: EV_TOUCHE, CHUTE: EV_CHUTE, ANNONCE: EV_ANNONCE, DISSIPE: EV_DISSIPE, MANCHE: EV_MANCHE, FIN_MANCHE: EV_FIN_MANCHE,
        ARRET: EV_ARRET, BOUSCULE: EV_BOUSCULE, CHARGE: EV_CHARGE },
      demiTaille: demiTaille, forme: forme, formeDe: formeDe, etapeCase: etapeCase, caseDe: caseDe, solideA: solideA, sous: sous, pierreLa: pierreLa,
      heure: heure, dirPlace: dirPlace, pointPlace: pointPlace, rayonDepart: rayonDepart, rayonBoule: rayonBoule,
      debout: debout, emporte: emporte, vitesseMax: vitesseMax, forceDe: forceDe, devant: devant, poussees: poussees,
      equipeDebout: equipeDebout, equipesDebout: equipesDebout, profondeurs: profondeurs, dirX: dirX, dirY: dirY,
    },
  };
})();
