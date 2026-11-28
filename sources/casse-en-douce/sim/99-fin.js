
  // ==========================================================================
  // Ce que voient le moteur, le jeu et les contrôles.
  // ==========================================================================
  var SIM = CONTRAT;
  // Lecture seule pour le jeu (rendu, commandes, interface) et les outils : jamais lue par la simulation elle-même.
  SIM.donnees = {
    R: R, RANGS: RANGS, OBJETS: OBJETS, CLES_OBJETS: CLES_OBJETS, MEUBLES: MEUBLES, TYPES: TYPES, LIEUX: LIEUX, INFOS_LIEUX: INFOS_LIEUX,
    HE: HE, TICK: TICK, MULT: MULT,
    O: { BOUGER: O_BOUGER, AGIR: O_AGIR, ARRETER: O_ARRETER, PORTE: O_PORTE, LACHER: O_LACHER, GADGET: O_GADGET, MARQUER: O_MARQUER, EQUIPER: O_EQUIPER },
    AC: { PRENDRE: AC_PRENDRE, FOUILLER: AC_FOUILLER, DECOUPER: AC_DECOUPER, FORCER: AC_FORCER, PERCER: AC_PERCER, CROCHETER: AC_CROCHETER, LIBERER: AC_LIBERER,
      VIDER: AC_VIDER, SORTIR: AC_SORTIR, GRAPPIN: AC_GRAPPIN, BOITIER: AC_BOITIER, INTER: AC_INTER, CACHER: AC_CACHER, POSER: AC_POSER },
    EV: { BRUIT: EV_BRUIT, PORTE: EV_PORTE, PRIS: EV_PRIS, SOUPCON: EV_SOUPCON, REPERE: EV_REPERE, ALARME: EV_ALARME, ATTRAPE: EV_ATTRAPE, LIBERE: EV_LIBERE,
      ABOI: EV_ABOI, CONTENEUR: EV_CONTENEUR, REVEIL: EV_REVEIL, CAMERA: EV_CAMERA, LASER: EV_LASER, DEPOT: EV_DEPOT, SORTI: EV_SORTI, GADGET: EV_GADGET,
      LUMIERE: EV_LUMIERE, COURANT: EV_COURANT, BIP: EV_BIP, LACHE: EV_LACHE, BOITIER: EV_BOITIER, ANOMALIE: EV_ANOMALIE, MARQUE: EV_MARQUE, CLE: EV_CLE,
      CRI: EV_CRI, CACHE: EV_CACHE, REFUS: EV_REFUS },
    G: { RONDE: G_RONDE, CURIEUX: G_CURIEUX, ENQUETE: G_ENQUETE, FOUILLE: G_FOUILLE, POURSUITE: G_POURSUITE, RETOUR: G_RETOUR, MENOTTE: G_MENOTTE, POSTE: G_POSTE, COURANT: G_COURANT },
    A: { RIEN: A_RIEN, MUR: A_MUR, VITRE: A_VITRE, BAS: A_BAS, GARDE: A_GARDE, PORTE: A_PORTE, HAIE: A_HAIE, GRILLE: A_GRILLE, FEN: A_FEN, MONTEE: A_MONTEE, BORD: A_BORD },
    OCC: { LIBRE: O_LIBRE, BAS: O_BAS, HAUT: O_HAUT, VIDE: O_VIDE, EAU: O_EAU, RAMPE: O_RAMPE },
  };
  SIM.outils = {
    lieuBati: lieuBati, verifierLieu: verifierLieu, plans: PLANS, areteCode: areteCode, aretePorte: aretePorte, pieceEn: pieceEn, gDe: gDe,
    voit: voit, sansMur: sansMur, franchit: franchit, trajetVoleur: trajetVoleur, hauteurEn: hauteurEn, lumiereCase: lumiereCase,
    passage: passage, champ: champ, caseLibrePres: caseLibrePres, angleCamera: angleCamera, laserActif: laserActif, tauxVue: tauxVue,
    capaciteSac: capaciteSac, seuilButin: seuilButin, valeurObjet: valeurObjet, tailleObjet: tailleObjet, dansExtraction: dansExtraction,
    aPortee: aPortee, cibleAction: cibleAction, POS: POS,
  };
  window.JEL_SIM = SIM;
})();
