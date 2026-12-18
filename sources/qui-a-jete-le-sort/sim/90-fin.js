
  // ==========================================================================
  // JOUEUR D'ESSAI (contrôles seulement) : il joue comme un robot, par les mêmes ordres. Ne modifie jamais
  // l'état (il réfléchit sur une copie) ; son hasard (alea) n'est pas celui de l'état.
  // ==========================================================================
  function ordresEssai(etat, camp, alea, paisible) {
    if (etat.ph === PH_PREP) {
      var l = [];
      if (alea(4) === 0) l.push([O_STYLE, alea(9), alea(NB_CHAPEAUX), alea(NB_FAMILIERS + 1)]);
      if (camp === 0 && alea(3) === 0) l.push([O_REGLER, 1].concat(REG.map(function (x) { return x[1] + alea(x[2] - x[1] + 1); })));
      return l;
    }
    if (paisible) return etat.ph === PH_JEU ? [[O_ALLER, alea(65)]] : [];
    if (etat.ph === PH_FIN || !present(etat, camp)) return [];
    var E = copie(etat);
    E.j[camp].b.a = 0;
    return cerveau(E, camp, alea);
  }

  // Étoiles d'une mission pour le camp c (0 à 3) : gagner, puis deux défis selon le rôle.
  function etoiles(E, c) {
    if (E.ph !== PH_FIN || !E.fi) return [false, false, false];
    var J = E.j[c], gagne = E.fi.c === J.r, k, tout = true;
    for (k = 0; k < J.tl.length; k++) if (!J.tl[k][2]) tout = false;
    if (E.R[R_MODE] === 1) {
      if (J.r === FARFADET) return [gagne, gagne && J.ki >= 2, gagne && E.sb * 4 >= E.sm];
      return [gagne, gagne && J.v === V_VIVANT, gagne && tout];
    }
    if (J.r === FARFADET) return [gagne, gagne && J.v !== V_RENVOYE, gagne && J.ki >= 2];
    return [gagne, gagne && tout, gagne && (J.v === V_VIVANT || J.vf > 0)];
  }

  // Ce que le personnage c peut faire là où il est (boutons de l'interface).
  function actions(E, c) {
    var A = { tache: -1, outil: -1, cloche: false, reparer: -1, signaler: false, sort: -1, miroir: -1, pouvoir: -1 };
    if (E.ph !== PH_JEU || !present(E, c)) return A;
    var J = E.j[c], C = carteDe(E), k, x, md = 0, d;
    for (k = 0; k < C.postes.length; k++) {
      var P = C.postes[k];
      if (!aPortee(J, P.px, P.py, PORTEE)) continue;
      d = dist2(J.x, J.y, P.px, P.py);
      if (P.g < G_CLOCHE) { if (peutTache(E, c, k) && (A.tache < 0 || d < md)) { A.tache = k; md = d; } }
      else if ((P.g === G_PLAN || P.g === G_TABLEAUX || P.g === G_REGISTRE) && J.v === V_VIVANT && J.mi < 0 && pres(E, c, P)) A.outil = k;
    }
    A.cloche = peutCloche(E, c);
    A.reparer = posteReparation(E, c);
    A.signaler = corpsProche(E, c) >= 0;
    A.sort = cibleSort(E, c);
    if (J.mi < 0 && peutMiroir(E, c)) A.miroir = miroirProche(E, c);
    if (J.sp === SP_GARDIEN || J.sp === SP_METAMORPHE) {
      md = 0;
      for (x = 0; x < E.n; x++) {
        if (!peutPouvoir(E, c, x)) continue;
        if (J.sp === SP_METAMORPHE && !voit(E, c, x)) continue;
        d = dist2(J.x, J.y, E.j[x].x, E.j[x].y);
        if (A.pouvoir < 0 || d < md) { A.pouvoir = x; md = d; }
      }
    }
    return A;
  }

  // ==========================================================================
  // CONTRAT jel-sim (docs/cadrage-temps-reel.md, sections 5, 16, 17 et 21)
  // Rôles cachés : pour le moteur, les huit camps sont dans la même « équipe » (gagnant −1) ; le camp qui
  // gagne (apprentis ou farfadets) est dans fin().camp. Les robots jouent dans le pas (bot() ne renvoie rien).
  // ==========================================================================
  var SIM = {
    camps: CAMPS,
    periodeBot: 10,
    reglages: { tickMs: 100, delaiEntree: 1 },
    modes: { partie: { equipes: [0, 0, 0, 0, 0, 0, 0, 0], robots: [] } },
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: function () { return []; },
    fin: fin,
    essais: {
      cooperatif: true, rolesCaches: true, parties: 6, ticksFin: T_MAX + 200,
      ordres: ordresEssai,
      variete: function (etat) { return [etat.ca, etat.j.map(function (J) { return [J.r, J.co, J.x >> 6, J.y >> 6]; })]; },
    },
  };
  // Lecture seule pour le jeu (dessin, commandes, interface) et les outils : jamais lue par la simulation elle-même.
  SIM.donnees = {
    U: U, CAMPS: CAMPS, PLANS: PLANS, CARTES: CARTES, TYPES: TYPES, VISIBLES: VISIBLES, REG: REG, MISSIONS: MISSIONS, FAMILLES: FAMILLES,
    PHRASES_MAX: PHRASES_MAX, ENTEND: ENTEND, PORTEE_SORT: PORTEE_SORT, NB_CHAPEAUX: NB_CHAPEAUX, NB_FAMILIERS: NB_FAMILIERS, RAYON: RAYON, PORTEE: PORTEE, VITESSE: VITESSE, T_MAX: T_MAX, CHERCHE: CHERCHE, RECHARGE_AUTO: RECHARGE_AUTO,
    PH: { PREP: PH_PREP, JEU: PH_JEU, REUNION: PH_REUNION, FIN: PH_FIN },
    RE: { ANNONCE: RE_ANNONCE, DEBAT: RE_DEBAT, VOTE: RE_VOTE, VERDICT: RE_VERDICT },
    O: { ALLER: O_ALLER, TACHE: O_TACHE, SORT: O_SORT, SIGNALER: O_SIGNALER, CLOCHE: O_CLOCHE, DIRE: O_DIRE, VOTER: O_VOTER, SABOTER: O_SABOTER,
      REPARER: O_REPARER, MIROIR: O_MIROIR, POUVOIR: O_POUVOIR, STYLE: O_STYLE, REGLER: O_REGLER, PRET: O_PRET, OUTIL: O_OUTIL, VERS: O_VERS },
    G: { CLOCHE: G_CLOCHE, PLAN: G_PLAN, TABLEAUX: G_TABLEAUX, REGISTRE: G_REGISTRE, CANDELABRE: G_CANDELABRE, PERCHOIR: G_PERCHOIR, LEVIER_A: G_LEVIER_A, LEVIER_B: G_LEVIER_B },
    S: { CHANDELLES: S_CHANDELLES, CHAUDRON: S_CHAUDRON, HIBOUX: S_HIBOUX, PORTES: S_PORTES },
    ROLE: { APPRENTI: APPRENTI, FARFADET: FARFADET, DEVIN: SP_DEVIN, GARDIEN: SP_GARDIEN, METAMORPHE: SP_METAMORPHE },
    V: { VIVANT: V_VIVANT, GRENOUILLE: V_GRENOUILLE, RENVOYE: V_RENVOYE, ABSENT: V_ABSENT },
    EV: { ROLES: EV_ROLES, SORT: EV_SORT, BOUCLIER: EV_BOUCLIER, TACHE: EV_TACHE, VISIBLE: EV_VISIBLE, REUNION: EV_REUNION, DIT: EV_DIT, VOTE: EV_VOTE,
      VERDICT: EV_VERDICT, SABOTAGE: EV_SABOTAGE, REPARE: EV_REPARE, MIROIR: EV_MIROIR, FIN: EV_FIN, JEU: EV_JEU, DEVIN: EV_DEVIN,
      METAMORPHE: EV_METAMORPHE, GARDE: EV_GARDE, PORTES: EV_PORTES, RUEE: EV_RUEE, ETAPE: EV_ETAPE },
    F: { J_ETAIS: F_J_ETAIS, J_AI_VU: F_J_AI_VU, SUSPECT: F_SUSPECT, INNOCENT: F_INNOCENT, ACCUSE_SORT: F_ACCUSE_SORT, ACCUSE_MIROIR: F_ACCUSE_MIROIR,
      AVEC: F_AVEC, OU_ETAIS: F_OU_ETAIS, CORPS: F_CORPS, TACHE: F_TACHE, PERSONNE: F_PERSONNE, PASSER: F_PASSER, VOTE_POUR: F_VOTE_POUR,
      D_ACCORD: F_D_ACCORD, MENT: F_MENT, SUIVAIT: F_SUIVAIT, PAS_MOI: F_PAS_MOI, G_BRAVO: G_BRAVO, G_OH_NON: G_OH_NON, G_COURAGE: G_COURAGE, G_SAVAIS: G_SAVAIS },
    R: { CARTE: R_CARTE, MODE: R_MODE, PERSOS: R_PERSOS, FARFADETS: R_FARFADETS, NIVEAU: R_NIVEAU, VITESSE: R_VITESSE, VISION_A: R_VISION_A,
      VISION_F: R_VISION_F, RECHARGE: R_RECHARGE, COMMUNES: R_COMMUNES, LONGUES: R_LONGUES, COURTES: R_COURTES, CLOCHES: R_CLOCHES, DEBAT: R_DEBAT,
      VOTE: R_VOTE, ANONYME: R_ANONYME, REVELER: R_REVELER, BARRE: R_BARRE, SPECIAUX: R_SPECIAUX, SABOTAGES: R_SABOTAGES, MIROIRS: R_MIROIRS },
  };
  SIM.outils = {
    carte: carte, carteDe: carteDe, caseDe: caseDe, salleEn: salleEn, bloque: bloque, ligneLibre: ligneLibre, tient: tient, champ: champ, versCase: versCase,
    placeTable: placeTable, reglagesDefaut: reglagesDefaut, reglagesSurs: reglagesSurs, reglagesMission: reglagesMission,
    present: present, vivant: vivant, compte: compte, apparent: apparent, rayon: rayon, voit: voit, voitPoint: voitPoint, pres: pres,
    tacheAuPoste: tacheAuPoste, peutTache: peutTache, corpsProche: corpsProche, peutCloche: peutCloche, peutSort: peutSort, cibleSort: cibleSort,
    miroirProche: miroirProche, peutMiroir: peutMiroir, posteReparation: posteReparation, peutSaboter: peutSaboter, peutPouvoir: peutPouvoir,
    avancement: avancement, accusations: accusations, etoiles: etoiles, actions: actions, cerveau: cerveau, dirVers: dirVers, bouger: bouger, vitesseDe: vitesseDe, valide: valide,
  };
  window.JEL_SIM = SIM;
})();
