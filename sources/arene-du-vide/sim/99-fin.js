  // =============================================================================================
  // Contrat du moteur temps réel (jel-sim) et outils du jeu (physique de l'appareil, défis, textes).
  // =============================================================================================
  return {
    camps: 8,
    periodeBot: 4,
    flottants: true,
    // 20 ticks par seconde : en relais, les ordres partent groupés (10 messages par seconde au plus)
    reglages: { tickMs: 50, delaiEntree: 1, hashTous: 50, instantaneTous: 600 },
    modes: MODES,
    cartes: NOMS_ARENES.slice(),
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    // les robots pensent dans pas() (même physique que les joueurs, un tick sur un)
    bot: function () { return []; },
    fin: fin,
    essais: { parties: 12, equite: 40, ticksFin: 14000, ordres: ordresEssai, variete: variete },
    outils: {
      R: R, TICK: TICK, INFOS: INFOS, LIMITES: LIMITES, DEFIS: DEFIS, NOMS_ARENES: NOMS_ARENES, OBJETS: OBJETS, MATIERES: MATIERES,
      O_BOUGER: O_BOUGER, O_RAYON: O_RAYON, O_BOULE: O_BOULE, O_EQUIPE: O_EQUIPE,
      RG_CPS: RG_CPS, RG_ELIM: RG_ELIM, RG_DRAP: RG_DRAP, RG_ZONE: RG_ZONE,
      B_DEGATS: B_DEGATS, B_BOUCLIER: B_BOUCLIER, B_VITESSE: B_VITESSE, B_INVISIBLE: B_INVISIBLE,
      arene: arene, areneDe: areneDe, navDe: navDe, navPreparer: navPreparer, navPrete: navPrete, chemin: chemin, plusProche: plusProche,
      mouvoir: mouvoir, graviteEn: graviteEn, rayon: rayon, rayonPilote: rayonPilote, vueLibre: vueLibre, solSous: solSous, libre: libre,
      rayonPortes: rayonPortes, vueLibreP: vueLibreP, ascenseurEn: ascenseurEn, dangerEn: dangerEn, cartesPour: cartesPour, reglePermise: reglePermise,
      versDe: versDe, lacetDe: lacetDe, tangageDe: tangageDe, angleNorm: angleNorm, ennemis: ennemis, points: points,
      etoilesDefi: etoilesDefi, objectifAtteint: objectifAtteint, configDefi: configDefi, ecartAuTick: ecartAuTick, robotDEquipe: robotDEquipe,
      // sons, effets et annonces des ticks joués depuis la dernière lecture
      sorties: function () { var l = sorties.slice(); sorties.length = 0; return l; }
    }
  };
})();
