/*
 * Casse en Douce : tout ce qui bouge ou change (portes, objets, personnages, caméras, lasers, lumières mobiles) -> window.CED_SCENE
 *
 *   const scene = CED_SCENE.creer(moteur, monde, N, JEL_SIM);
 *   scene.lumieres(etat, vue, o)        à appeler après moteur.debut et avant monde.dessinerFixe : lampes torches (gardes, joueurs)
 *   scene.dessiner(etat, vue, o)        après monde.dessinerFixe : instances, voiles, halos
 *     vue : { e, x, z, t (secondes), dt, alpha (0 à 1 entre deux ticks) }
 *     o   : { moi (camp non dessiné), cible ({ genre, i } : ce que le joueur vise), lampe (sa lampe est allumée), lacet, tangage }
 *   scene.pos(liste, i, sortie)         position interpolée [x, y, e, a] d'un personnage ('vo', 'ga', 'ha')
 */
(function () {
  'use strict';
  var OR = [0.95, 0.76, 0.24], ARGENT = [0.8, 0.82, 0.86], NOIR = [0.07, 0.07, 0.08], BLANC = [0.93, 0.93, 0.9], VERT = [0.36, 0.6, 0.4], ROUGE = [0.75, 0.12, 0.14],
    BLEU = [0.16, 0.32, 0.7], BOIS = [0.48, 0.31, 0.18], CUIR = [0.42, 0.26, 0.14], GRIS = [0.4, 0.42, 0.46], CREME = [0.9, 0.85, 0.7], VIOLET = [0.5, 0.2, 0.6], TURQUOISE = [0.15, 0.6, 0.6];
  // Formes des objets : [forme (b boîte, c cylindre, s boule), dx, dy, dz, sx, sy, sz, couleur, émissif]. dy : bas de la pièce au-dessus du support.
  var F = {
    liasse: [['b', 0, 0, 0, 0.16, 0.05, 0.08, VERT], ['b', 0, 0.02, 0, 0.03, 0.055, 0.085, BLANC]],
    portefeuille: [['b', 0, 0, 0, 0.12, 0.03, 0.09, CUIR]],
    montre: [['c', 0, 0, 0, 0.06, 0.02, 0.06, OR], ['b', 0, 0, 0, 0.03, 0.012, 0.16, CUIR], ['c', 0, 0.02, 0, 0.045, 0.004, 0.045, BLANC]],
    bague: [['c', 0, 0, 0, 0.035, 0.012, 0.035, OR], ['s', 0, 0.012, 0, 0.03, 0.03, 0.03, 'T', 0.3]],
    collier: [['c', 0, 0, 0, 0.13, 0.012, 0.11, OR], ['s', 0, 0.006, 0.05, 0.035, 0.03, 0.035, 'T', 0.3]],
    bracelet: [['c', 0, 0, 0, 0.08, 0.025, 0.08, OR], ['c', 0, 0.002, 0, 0.06, 0.03, 0.06, NOIR]],
    boucles: [['s', -0.03, 0, 0, 0.03, 0.03, 0.03, 'T', 0.3], ['s', 0.03, 0, 0, 0.03, 0.03, 0.03, 'T', 0.3]],
    bourse: [['s', 0, 0, 0, 0.11, 0.1, 0.11, CUIR], ['c', 0, 0.09, 0, 0.05, 0.03, 0.05, OR]],
    telephone: [['b', 0, 0, 0, 0.075, 0.012, 0.15, NOIR], ['b', 0, 0.012, 0, 0.065, 0.002, 0.13, [0.15, 0.35, 0.5], 0.4]],
    stylo: [['c', 0, 0, 0, 0.016, 0.016, 0.14, OR]],
    flacon: [['c', 0, 0, 0, 0.05, 0.08, 0.05, [0.8, 0.5, 0.7]], ['c', 0, 0.08, 0, 0.025, 0.03, 0.025, OR]],
    album: [['b', 0, 0, 0, 0.22, 0.03, 0.28, [0.4, 0.12, 0.15]], ['b', 0, 0.03, 0, 0.14, 0.003, 0.08, OR]],
    gemme: [['s', 0, 0, 0, 0.07, 0.06, 0.07, 'T', 0.45], ['c', 0, 0, 0, 0.09, 0.012, 0.09, NOIR]],
    perle: [['s', 0, 0, 0, 0.055, 0.055, 0.055, [0.95, 0.93, 0.88], 0.25], ['c', 0, 0, 0, 0.08, 0.01, 0.08, [0.2, 0.1, 0.3]]],
    medaille: [['c', 0, 0, 0, 0.08, 0.012, 0.08, OR], ['b', 0, 0, -0.07, 0.05, 0.006, 0.08, ROUGE]],
    broche: [['c', 0, 0, 0, 0.07, 0.014, 0.05, ARGENT], ['s', 0, 0.01, 0, 0.03, 0.025, 0.03, 'T', 0.3]],
    figurine: [['c', 0, 0, 0, 0.06, 0.02, 0.06, NOIR], ['c', 0, 0.02, 0, 0.04, 0.11, 0.04, 'T'], ['s', 0, 0.13, 0, 0.05, 0.05, 0.05, 'T']],
    cristal: [['c', 0, 0, 0, 0.08, 0.015, 0.08, NOIR], ['b', 0, 0.015, 0, 0.06, 0.14, 0.06, [0.7, 0.9, 1], 0.4]],
    cle: [['b', 0, 0, 0, 0.022, 0.01, 0.07, ARGENT], ['b', 0, 0, 0.03, 0.022, 0.012, 0.02, ROUGE, 0.3]],
    jetons: [['c', -0.04, 0, 0, 0.05, 0.05, 0.05, ROUGE], ['c', 0.03, 0, 0.02, 0.05, 0.07, 0.05, BLEU], ['c', 0, 0, -0.05, 0.05, 0.035, 0.05, NOIR]],
    plaque: [['b', 0, 0, 0, 0.12, 0.012, 0.08, [0.85, 0.2, 0.5]], ['b', 0, 0.012, 0, 0.06, 0.003, 0.04, OR]],
    tablette: [['b', 0, 0, 0, 0.18, 0.012, 0.26, GRIS], ['b', 0, 0.012, 0, 0.16, 0.002, 0.24, [0.12, 0.3, 0.45], 0.35]],
    ordinateur: [['b', 0, 0, 0, 0.34, 0.018, 0.24, ARGENT], ['b', 0, 0.018, -0.115, 0.34, 0.22, 0.012, ARGENT], ['b', 0, 0.03, -0.108, 0.3, 0.19, 0.004, [0.14, 0.32, 0.5], 0.4]],
    console: [['b', 0, 0, 0, 0.3, 0.06, 0.22, NOIR], ['b', 0.1, 0.06, 0, 0.06, 0.004, 0.02, [0.2, 0.5, 1], 0.8]],
    appareil: [['b', 0, 0, 0, 0.14, 0.09, 0.07, NOIR], ['c', 0, 0.02, 0.05, 0.07, 0.07, 0.06, GRIS], ['b', -0.04, 0.09, 0, 0.04, 0.02, 0.03, ARGENT]],
    argenterie: [['b', 0, 0, 0, 0.3, 0.03, 0.2, [0.3, 0.1, 0.12]], ['c', -0.07, 0.03, 0, 0.06, 0.1, 0.06, ARGENT], ['c', 0.07, 0.03, 0, 0.08, 0.05, 0.08, ARGENT]],
    vase: [['c', 0, 0, 0, 0.1, 0.05, 0.1, 'T'], ['s', 0, 0.03, 0, 0.2, 0.22, 0.2, 'T'], ['c', 0, 0.22, 0, 0.08, 0.1, 0.08, 'T']],
    statuette: [['c', 0, 0, 0, 0.1, 0.03, 0.1, NOIR], ['c', 0, 0.03, 0, 0.06, 0.16, 0.06, 'T'], ['s', 0, 0.17, 0, 0.1, 0.1, 0.08, 'T'], ['s', 0, 0.27, 0, 0.06, 0.07, 0.06, 'T']],
    horloge: [['b', 0, 0, 0, 0.22, 0.04, 0.1, BOIS], ['b', 0, 0.04, 0, 0.18, 0.2, 0.08, BOIS], ['c', 0, 0.09, 0.03, 0.13, 0.13, 0.03, CREME]],
    violon: [['b', 0, 0, 0, 0.26, 0.09, 0.62, NOIR], ['b', 0, 0.09, 0, 0.2, 0.01, 0.5, [0.3, 0.1, 0.1]]],
    trophee: [['b', 0, 0, 0, 0.12, 0.05, 0.12, NOIR], ['c', 0, 0.05, 0, 0.03, 0.08, 0.03, OR], ['c', 0, 0.13, 0, 0.13, 0.14, 0.13, OR]],
    lingot: [['b', 0, 0, 0, 0.2, 0.06, 0.09, OR, 0.12], ['b', 0, 0.06, 0, 0.16, 0.012, 0.06, [1, 0.86, 0.36], 0.15]],
    coffret: [['b', 0, 0, 0, 0.22, 0.1, 0.15, [0.35, 0.12, 0.16]], ['b', 0, 0.1, 0, 0.23, 0.03, 0.16, [0.42, 0.15, 0.2]], ['b', 0, 0.07, 0.076, 0.04, 0.04, 0.01, OR]],
    masque: [['b', 0, 0, 0, 0.12, 0.02, 0.1, NOIR], ['s', 0, 0.02, 0, 0.2, 0.28, 0.1, 'T'], ['b', -0.04, 0.17, 0.045, 0.04, 0.02, 0.02, NOIR], ['b', 0.04, 0.17, 0.045, 0.04, 0.02, 0.02, NOIR]],
    amphore: [['c', 0, 0, 0, 0.08, 0.06, 0.08, [0.7, 0.42, 0.25]], ['s', 0, 0.04, 0, 0.26, 0.34, 0.26, [0.72, 0.44, 0.26]], ['c', 0, 0.34, 0, 0.09, 0.16, 0.09, [0.7, 0.42, 0.25]], ['c', 0, 0.18, 0, 0.28, 0.03, 0.28, NOIR]],
    bouteille: [['c', 0, 0, 0, 0.075, 0.2, 0.075, [0.1, 0.22, 0.12]], ['c', 0, 0.2, 0, 0.03, 0.1, 0.03, [0.1, 0.22, 0.12]], ['c', 0, 0.06, 0, 0.078, 0.08, 0.078, CREME]],
    caisse: [['b', 0, 0, 0, 0.36, 0.2, 0.26, BOIS], ['c', -0.09, 0.2, 0, 0.06, 0.08, 0.06, OR], ['c', 0.03, 0.2, 0.03, 0.06, 0.08, 0.06, OR], ['c', 0.11, 0.2, -0.05, 0.06, 0.08, 0.06, OR]],
    jumelles: [['c', -0.04, 0, 0, 0.06, 0.07, 0.13, NOIR], ['c', 0.04, 0, 0, 0.06, 0.07, 0.13, NOIR]],
    sextant: [['b', 0, 0, 0, 0.16, 0.02, 0.12, BOIS], ['c', 0, 0.02, 0, 0.14, 0.016, 0.14, OR], ['b', 0, 0.036, 0, 0.02, 0.06, 0.1, OR]],
    globe: [['c', 0, 0, 0, 0.12, 0.03, 0.12, BOIS], ['c', 0, 0.03, 0, 0.02, 0.06, 0.02, OR], ['s', 0, 0.08, 0, 0.22, 0.22, 0.22, [0.2, 0.42, 0.6]]],
    livre: [['b', 0, 0, 0, 0.2, 0.06, 0.27, [0.35, 0.16, 0.1]], ['b', 0.005, 0.008, 0, 0.19, 0.044, 0.25, CREME], ['b', 0, 0.06, 0, 0.1, 0.003, 0.04, OR]],
    parchemin: [['c', 0, 0, 0, 0.05, 0.05, 0.3, CREME], ['b', 0, 0.02, 0, 0.055, 0.02, 0.04, ROUGE]],
    fossile: [['b', 0, 0, 0, 0.26, 0.05, 0.2, [0.5, 0.45, 0.38]], ['c', 0, 0.05, 0, 0.15, 0.03, 0.15, [0.75, 0.7, 0.6]], ['c', 0, 0.08, 0, 0.07, 0.02, 0.07, [0.5, 0.45, 0.38]]],
    sceptre: [['b', 0, 0, 0, 0.1, 0.03, 0.44, [0.4, 0.1, 0.14]], ['c', 0, 0.03, 0, 0.03, 0.03, 0.4, OR], ['s', 0, 0.03, 0.2, 0.07, 0.07, 0.07, 'T', 0.4]],
    calice: [['c', 0, 0, 0, 0.09, 0.02, 0.09, OR], ['c', 0, 0.02, 0, 0.025, 0.09, 0.025, OR], ['c', 0, 0.11, 0, 0.11, 0.09, 0.11, OR, 0.1]],
    sac: [['s', 0, 0, 0, 0.28, 0.26, 0.26, [0.6, 0.55, 0.42]], ['c', 0, 0.22, 0, 0.08, 0.08, 0.08, [0.5, 0.45, 0.33]]],
    mallette: [['b', 0, 0, 0, 0.42, 0.3, 0.11, [0.12, 0.12, 0.14]], ['b', 0, 0.3, 0, 0.12, 0.03, 0.03, NOIR], ['b', -0.12, 0.24, 0.056, 0.03, 0.03, 0.01, OR], ['b', 0.12, 0.24, 0.056, 0.03, 0.03, 0.01, OR]],
    drone: [['b', 0, 0.03, 0, 0.14, 0.05, 0.14, GRIS], ['c', -0.13, 0.06, -0.13, 0.12, 0.01, 0.12, NOIR], ['c', 0.13, 0.06, -0.13, 0.12, 0.01, 0.12, NOIR], ['c', -0.13, 0.06, 0.13, 0.12, 0.01, 0.12, NOIR], ['c', 0.13, 0.06, 0.13, 0.12, 0.01, 0.12, NOIR]],
    enceinte: [['c', 0, 0, 0, 0.12, 0.2, 0.12, [0.15, 0.15, 0.2]], ['c', 0, 0.2, 0, 0.1, 0.006, 0.1, [0.2, 0.6, 0.9], 0.5]],
    eventail: [['b', 0, 0, 0, 0.2, 0.02, 0.08, NOIR], ['b', 0, 0.02, 0, 0.3, 0.16, 0.012, [0.8, 0.3, 0.35]]],
    dague: [['b', 0, 0, 0, 0.1, 0.02, 0.34, [0.3, 0.08, 0.1]], ['b', 0, 0.02, 0.04, 0.025, 0.008, 0.22, ARGENT], ['b', 0, 0.02, -0.1, 0.07, 0.016, 0.02, OR], ['c', 0, 0.02, -0.13, 0.025, 0.025, 0.06, OR]],
    couronne: [['b', 0, 0, 0, 0.26, 0.03, 0.26, [0.4, 0.08, 0.12]], ['c', 0, 0.03, 0, 0.2, 0.1, 0.2, OR, 0.15], ['s', 0, 0.11, 0.09, 0.04, 0.04, 0.04, ROUGE, 0.5], ['s', 0.08, 0.11, -0.05, 0.04, 0.04, 0.04, BLEU, 0.5], ['s', -0.08, 0.11, -0.05, 0.04, 0.04, 0.04, [0.2, 0.7, 0.3], 0.5], ['s', 0, 0.12, 0, 0.14, 0.1, 0.14, [0.5, 0.1, 0.15]]],
    television: [['b', 0, 0, 0, 0.4, 0.03, 0.2, NOIR], ['b', 0, 0.03, 0, 0.06, 0.08, 0.05, NOIR], ['b', 0, 0.1, 0, 1.15, 0.66, 0.05, NOIR], ['b', 0, 0.12, 0.026, 1.1, 0.62, 0.004, [0.08, 0.12, 0.18], 0.12]],
    coffre: [['b', 0, 0, 0, 0.5, 0.5, 0.44, [0.3, 0.32, 0.36]], ['b', 0, 0.06, 0.224, 0.4, 0.38, 0.012, [0.4, 0.42, 0.46]], ['c', 0, 0.2, 0.24, 0.1, 0.1, 0.03, ARGENT]],
    sculpture: [['b', 0, 0, 0, 0.4, 0.1, 0.4, NOIR], ['s', 0, 0.1, 0, 0.36, 0.5, 0.3, BLANC], ['s', 0.08, 0.5, 0, 0.26, 0.36, 0.22, BLANC], ['s', -0.04, 0.82, 0, 0.18, 0.22, 0.18, BLANC]],
    armure: [['b', 0, 0, 0, 0.4, 0.06, 0.3, NOIR], ['b', -0.1, 0.06, 0, 0.14, 0.7, 0.16, ARGENT], ['b', 0.1, 0.06, 0, 0.14, 0.7, 0.16, ARGENT], ['b', 0, 0.76, 0, 0.44, 0.5, 0.26, ARGENT], ['s', 0, 1.26, 0, 0.24, 0.28, 0.24, ARGENT], ['b', 0, 1.34, 0.11, 0.16, 0.03, 0.03, NOIR]],
    sarcophage: [['b', 0, 0, 0, 0.6, 0.4, 1.7, OR, 0.06], ['b', 0, 0.4, 0.1, 0.5, 0.12, 1.4, [0.15, 0.3, 0.6]], ['s', 0, 0.44, -0.62, 0.36, 0.2, 0.36, OR, 0.1]],
    palette: [['b', 0, 0, 0, 0.9, 0.1, 0.7, BOIS], ['b', 0, 0.1, 0, 0.8, 0.36, 0.6, VERT], ['b', 0, 0.46, 0, 0.82, 0.02, 0.62, BLANC], ['b', 0, 0.2, 0, 0.82, 0.03, 0.62, BLANC]],
    roue: [['b', 0, 0, 0, 0.5, 0.08, 0.3, NOIR], ['b', 0, 0.08, 0, 0.08, 0.5, 0.08, OR], ['c', 0, 0.36, 0.03, 0.86, 0.86, 0.06, OR, 0.15], ['c', 0, 0.71, 0.07, 0.16, 0.16, 0.04, ROUGE, 0.3]],
    malle: [['b', 0, 0, 0, 0.8, 0.44, 0.46, CUIR], ['b', -0.25, 0, 0, 0.06, 0.45, 0.47, [0.25, 0.15, 0.08]], ['b', 0.25, 0, 0, 0.06, 0.45, 0.47, [0.25, 0.15, 0.08]], ['b', 0, 0.3, 0.232, 0.1, 0.1, 0.012, OR]],
    statue: [['b', 0, 0, 0, 0.5, 0.2, 0.5, [0.8, 0.78, 0.74]], ['c', 0, 0.2, 0, 0.3, 0.6, 0.3, BLANC], ['s', 0, 0.75, 0, 0.42, 0.5, 0.3, BLANC], ['s', 0, 1.22, 0, 0.22, 0.26, 0.22, BLANC]],
    grand_tableau: [['b', 0, 0, 0, 1.5, 1.05, 0.07, OR], ['b', 0, 0.06, 0.036, 1.38, 0.93, 0.004, 'P']],
    ecrin: [['b', 0, 0, 0, 0.16, 0.06, 0.12, [0.12, 0.14, 0.3]], ['b', 0, 0.06, -0.05, 0.16, 0.1, 0.02, [0.12, 0.14, 0.3]], ['s', 0, 0.06, 0, 0.06, 0.05, 0.06, [0.25, 0.45, 1], 0.7]],
    gemme_geante: [['c', 0, 0, 0, 0.16, 0.03, 0.16, NOIR], ['s', 0, 0.03, 0, 0.16, 0.14, 0.16, [0.8, 0.95, 1], 0.8]],
    masque_or: [['b', 0, 0, 0, 0.2, 0.03, 0.14, NOIR], ['s', 0, 0.03, 0, 0.3, 0.4, 0.14, OR, 0.25], ['b', -0.06, 0.25, 0.06, 0.06, 0.03, 0.03, NOIR], ['b', 0.06, 0.25, 0.06, 0.06, 0.03, 0.03, NOIR], ['s', 0, 0.4, 0, 0.1, 0.1, 0.08, TURQUOISE, 0.4]],
    oeuf: [['c', 0, 0, 0, 0.12, 0.05, 0.12, OR], ['s', 0, 0.05, 0, 0.16, 0.22, 0.16, [0.2, 0.55, 0.5], 0.3], ['c', 0, 0.14, 0, 0.165, 0.02, 0.165, OR, 0.2], ['s', 0, 0.26, 0, 0.04, 0.04, 0.04, ROUGE, 0.6]],
    lingot_geant: [['b', 0, 0, 0, 0.36, 0.12, 0.18, OR, 0.3], ['b', 0, 0.12, 0, 0.3, 0.02, 0.13, [1, 0.88, 0.4], 0.35]],
    mallette_or: [['b', 0, 0, 0, 0.46, 0.32, 0.12, OR, 0.2], ['b', 0, 0.32, 0, 0.12, 0.03, 0.03, NOIR], ['b', 0, 0.14, 0.062, 0.08, 0.06, 0.01, [0.6, 0.1, 0.1], 0.4]],
    jackpot: [['c', 0, 0, 0, 0.3, 0.05, 0.3, NOIR], ['c', 0, 0.05, 0, 0.06, 0.12, 0.06, OR], ['c', 0, 0.17, 0, 0.3, 0.2, 0.3, OR, 0.3], ['s', 0, 0.36, 0, 0.14, 0.14, 0.14, [1, 0.3, 0.3], 0.7]],
  };
  var TEINTES = { diamant: [0.85, 0.95, 1], rubis: [0.85, 0.1, 0.15], emeraude: [0.1, 0.7, 0.3], saphir: [0.15, 0.3, 0.9], bague: [0.85, 0.2, 0.3], collier: [0.3, 0.6, 0.9], boucles: [0.9, 0.85, 0.5],
    pendentif: [0.2, 0.7, 0.5], broche: [0.7, 0.3, 0.7], vase: [0.25, 0.4, 0.7], statuette: [0.55, 0.45, 0.25], figurine: [0.8, 0.5, 0.2], masque_antique: [0.6, 0.45, 0.25], sceptre: [0.8, 0.15, 0.2], tiare: [0.9, 0.9, 1] };
  var TAILLE_TABLEAU = { tableau_petit: [0.62, 0.5], tableau: [0.95, 0.72], icone: [0.46, 0.6], masque_antique: [0.36, 0.44], grand_tableau: [1.5, 1.05] };

  function creer(moteur, monde, N, sim) {
    var O = sim.outils, D = sim.donnees, HE = D.HE, mat = moteur.mat, h2 = window.CED_MODELES.h2;
    var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    var m4 = new Float32Array(16), L = [0, 0, 0], L2 = [0, 0, 0];
    var S = {};
    var animPortes = [], animConts = [], avant = { t: -1, vo: [], ga: [], ha: [] }, cour = { t: -1, vo: [], ga: [], ha: [] };
    var ombres = [], q;
    for (q = 0; q < 6; q++) ombres.push(new Float32Array(moteur.OMBRE_N));
    var ombreDe = {}, lampeDe = [];
    // tableaux décoratifs : emplacements « M » sans objet au départ
    var decor = null;

    function copier(etat, B) {
      B.t = etat.t;
      ['vo', 'ga', 'ha'].forEach(function (cle) {
        var src = etat[cle], dst = B[cle];
        dst.length = src.length;
        for (var i = 0; i < src.length; i++) { var o = dst[i] || (dst[i] = [0, 0, 0, 0, 0]); o[0] = src[i].x; o[1] = src[i].y; o[2] = src[i].e; o[3] = src[i].a; o[4] = src[i].tp || 0; }
      });
    }
    // position interpolée d'un personnage : [x, z, e, a, hauteur]
    S.pos = function (cle, i, alpha, s) {
      var a = avant[cle][i], c = cour[cle][i];
      if (!c) return null;
      if (!a || a[2] !== c[2] || a[4] !== c[4] || Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) > 3) a = c;
      s[0] = a[0] + (c[0] - a[0]) * alpha; s[1] = a[1] + (c[1] - a[1]) * alpha; s[2] = c[2];
      var da = c[3] - a[3];
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      s[3] = a[3] + da * alpha;
      s[4] = O.hauteurEn(N, s[2], s[0], s[1]);
      return s;
    };
    S.suivre = function (etat) {
      if (etat.t === cour.t) return;
      if (etat.t === cour.t + 1) { var tmp = avant; avant = cour; cour = tmp; copier(etat, cour); }
      else { copier(etat, cour); copier(etat, avant); }
    };

    // pièce d'un modèle : repère (bx, by, bz) tourné de lacet ; (dx, dy, dz) local, dy = centre
    var bx = 0, by = 0, bz = 0, bc = 1, bs = 0, blacet = 0;
    function repere(x, y, z, lacet) { bx = x; by = y; bz = z; blacet = lacet; bc = Math.cos(lacet); bs = Math.sin(lacet); }
    function piece(forme, dx, dy, dz, sx, sy, sz, c, em, tang, roul, ma) {
      mat.trs(m4, bx + dx * bc + dz * bs, by + dy, bz - dx * bs + dz * bc, blacet, sx, sy, sz, tang || 0, roul || 0);
      (forme === 'c' ? moteur.cylindre : forme === 's' ? moteur.boule : moteur.boite)(m4, c[0], c[1], c[2], L[0], L[1], L[2], em || 0, ma || 0);
    }

    // Un objet à voler, posé en (x, y, z).
    function objet(etat, i, x, y, z, angle, echelle) {
      var cle = D.CLES_OBJETS[etat.ot[i]], forme = D.OBJETS[cle][3], P = F[forme] || F.coffret, t = TEINTES[cle] || TEINTES[forme] || CREME, k;
      repere(x, y, z, angle);
      for (k = 0; k < P.length; k++) {
        var p = P[k], c = p[7] === 'T' ? t : p[7] === 'P' ? [0.25 + h2(i, 1) * 0.5, 0.25 + h2(i, 2) * 0.5, 0.3 + h2(i, 3) * 0.5] : p[7];
        piece(p[0], p[1] * echelle, (p[2] + p[5] / 2) * echelle, p[3] * echelle, p[4] * echelle, p[5] * echelle, p[6] * echelle, c, p[8] || 0);
      }
    }
    // Un tableau au mur (objet de valeur, ou simple décor).
    function tableau(x, y, z, r, larg, haut, hz, precieux) {
      repere(x, y, z, Math.atan2(DX[r], DY[r]));
      piece('b', 0, 0, 0, larg, haut, 0.05, precieux ? OR : [0.16, 0.12, 0.1], precieux ? 0.06 : 0);
      piece('b', 0, 0, 0.027, larg - 0.1, haut - 0.1, 0.006, [0.2 + h2(hz, 4) * 0.55, 0.2 + h2(hz, 5) * 0.55, 0.25 + h2(hz, 6) * 0.55]);
      for (var k = 0; k < 3; k++) {
        var w = (larg - 0.14) * (0.25 + h2(hz, 20 + k) * 0.35), hh = (haut - 0.14) * (0.25 + h2(hz, 30 + k) * 0.4);
        piece('b', (h2(hz, 40 + k) - 0.5) * (larg - 0.16 - w), (h2(hz, 50 + k) - 0.5) * (haut - 0.16 - hh), 0.031 + k * 0.001, w, hh, 0.002, [h2(hz, 7 + k * 3), h2(hz, 8 + k * 3), h2(hz, 9 + k * 3)]);
      }
    }

    // Un personnage debout en (x, y, z), tourné vers l'angle a (simulation). o : type, teinte, marche, vit, accroupi, porte, attrape, sac, torche.
    function corps(x, y, z, a, o) {
      repere(x, y, z, Math.PI / 2 - a);
      var acc = o.accroupi || 0, hanche = o.attrape ? 0.5 : 0.9 - acc * 0.38, ph = o.marche || 0, amp = o.vit || 0;
      var sw = Math.sin(ph) * amp, penche = acc * 0.55 + (o.porte ? 0.18 : 0);
      var hab = o.type === 'garde' ? [0.12, 0.16, 0.32] : o.type === 'habitant' ? o.teinte : [0.1, 0.1, 0.13];
      var bas = o.type === 'garde' ? [0.08, 0.1, 0.18] : o.type === 'habitant' ? [o.teinte[0] * 0.8, o.teinte[1] * 0.8, o.teinte[2] * 0.8] : [0.07, 0.07, 0.09];
      var peau = [0.86, 0.68, 0.54];
      // jambes
      var hj = o.attrape ? 0.5 : hanche;
      piece('b', -0.11, hj / 2, sw * 0.16, 0.16, hj, 0.18, bas, 0, -sw * 0.45);
      piece('b', 0.11, hj / 2, -sw * 0.16, 0.16, hj, 0.18, bas, 0, sw * 0.45);
      // tronc
      var ty = hanche + 0.29, tz = penche * 0.16;
      piece('b', 0, ty, tz, 0.42, 0.58, 0.25, hab, 0, penche);
      if (o.type === 'voleur') { piece('b', 0, ty - 0.06, tz + 0.002, 0.43, 0.1, 0.26, o.teinte, 0, penche); piece('b', 0, ty + 0.12, tz + 0.002, 0.43, 0.08, 0.26, o.teinte, 0, penche); }
      if (o.type === 'garde') { piece('b', 0, hanche + 0.03, tz * 0.3, 0.44, 0.08, 0.27, NOIR, 0, penche); piece('b', 0.11, ty + 0.14, tz + 0.13, 0.07, 0.08, 0.02, OR, 0.15, penche); }
      // bras
      var by2 = hanche + 0.3, lever = o.attrape ? 3.0 : o.porte ? -1.25 : 0;
      if (o.attrape || o.porte) {
        piece('b', -0.27, by2 + (o.attrape ? 0.42 : 0.1), tz + (o.porte ? 0.26 : 0), 0.11, 0.56, 0.12, hab, 0, lever);
        piece('b', 0.27, by2 + (o.attrape ? 0.42 : 0.1), tz + (o.porte ? 0.26 : 0), 0.11, 0.56, 0.12, hab, 0, lever);
      } else {
        piece('b', -0.27, by2, tz - sw * 0.14, 0.11, 0.56, 0.12, hab, 0, sw * 0.5 + penche);
        if (o.torche) piece('b', 0.27, by2 + 0.1, tz + 0.2, 0.11, 0.5, 0.12, hab, 0, -1.2);
        else piece('b', 0.27, by2, tz + sw * 0.14, 0.11, 0.56, 0.12, hab, 0, -sw * 0.5 + penche);
      }
      // tête
      var hy = hanche + 0.72 - acc * 0.04, hz = penche * 0.34;
      piece('s', 0, hy, hz, 0.25, 0.27, 0.25, peau);
      if (o.type === 'voleur') { piece('s', 0, hy + 0.065, hz - 0.01, 0.27, 0.2, 0.27, [0.12, 0.12, 0.15]); piece('c', 0, hy + 0.035, hz - 0.01, 0.282, 0.05, 0.282, o.teinte); piece('b', 0, hy - 0.005, hz + 0.1, 0.235, 0.075, 0.06, NOIR); piece('b', -0.05, hy + 0.005, hz + 0.132, 0.045, 0.03, 0.01, BLANC, 0.2); piece('b', 0.05, hy + 0.005, hz + 0.132, 0.045, 0.03, 0.01, BLANC, 0.2); }
      else if (o.type === 'garde') { piece('c', 0, hy + 0.13, hz, 0.27, 0.09, 0.27, [0.1, 0.13, 0.26]); piece('b', 0, hy + 0.1, hz + 0.15, 0.2, 0.02, 0.12, NOIR); piece('b', -0.05, hy, hz + 0.12, 0.03, 0.03, 0.01, NOIR); piece('b', 0.05, hy, hz + 0.12, 0.03, 0.03, 0.01, NOIR); }
      else { piece('s', 0, hy + 0.07, hz - 0.03, 0.27, 0.2, 0.27, o.cheveux || [0.3, 0.2, 0.12]); piece('b', -0.05, hy, hz + 0.12, 0.03, 0.03, 0.01, NOIR); piece('b', 0.05, hy, hz + 0.12, 0.03, 0.03, 0.01, NOIR); }
      // sac du voleur, lampe du garde
      if (o.type === 'voleur') { var gs = 0.7 + 0.5 * (o.sac || 0); piece('s', 0, ty - 0.02, tz - 0.21 - gs * 0.05, 0.36 * gs, 0.46 * gs, 0.27 * gs, [0.38, 0.33, 0.24], 0, penche); piece('c', 0, ty - 0.02 + 0.22 * gs, tz - 0.2 - gs * 0.03, 0.1 * gs, 0.07 * gs, 0.1 * gs, [0.24, 0.2, 0.15], 0, penche); piece('s', 0, ty + 0.03 + 0.26 * gs, tz - 0.2 - gs * 0.03, 0.15 * gs, 0.09 * gs, 0.13 * gs, [0.38, 0.33, 0.24], 0, penche); }
      if (o.torche) { piece('c', 0.27, by2 + 0.02, tz + 0.48, 0.06, 0.06, 0.2, NOIR, 0, 1.5708); piece('c', 0.27, by2 + 0.02, tz + 0.59, 0.075, 0.075, 0.03, [1, 0.95, 0.8], 1, 1.5708); }
    }
    function dormeur(x, y, z, r, teinte, cheveux) {
      // sous la couette : une bosse et une tête sur l'oreiller
      repere(x, y, z, Math.atan2(DX[r], DY[r]));
      piece('b', 0, 0.12, 0.25, 0.5, 0.22, 1.2, teinte);
      piece('s', 0, 0.12, -0.62, 0.24, 0.22, 0.26, [0.86, 0.68, 0.54]);
      piece('s', 0, 0.16, -0.7, 0.26, 0.2, 0.22, cheveux);
    }
    function chien(x, y, z, a, eveille, t) {
      repere(x, y, z, Math.PI / 2 - a);
      var c = [0.55, 0.38, 0.2], c2 = [0.9, 0.86, 0.78];
      if (!eveille) {
        piece('b', 0, 0.14, 0, 0.3, 0.24, 0.62, c); piece('b', 0.08, 0.13, 0.36, 0.22, 0.2, 0.26, c); piece('b', 0.08, 0.08, 0.5, 0.12, 0.1, 0.12, c2);
        piece('b', -0.03, 0.2, 0.3, 0.06, 0.1, 0.1, [0.35, 0.22, 0.1]); piece('b', 0.2, 0.2, 0.3, 0.06, 0.1, 0.1, [0.35, 0.22, 0.1]); piece('b', -0.1, 0.08, -0.36, 0.07, 0.07, 0.24, c);
        return;
      }
      var saut = Math.abs(Math.sin(t * 9)) * 0.05;
      piece('b', 0, 0.42 + saut, 0, 0.3, 0.3, 0.66, c);
      piece('b', 0, 0.66 + saut, 0.4, 0.24, 0.24, 0.28, c); piece('b', 0, 0.6 + saut, 0.56, 0.13, 0.12, 0.14, c2); piece('b', 0, 0.63 + saut, 0.635, 0.05, 0.04, 0.02, NOIR);
      piece('b', -0.1, 0.8 + saut, 0.34, 0.07, 0.14, 0.06, [0.35, 0.22, 0.1]); piece('b', 0.1, 0.8 + saut, 0.34, 0.07, 0.14, 0.06, [0.35, 0.22, 0.1]);
      piece('b', -0.11, 0.14, 0.24, 0.08, 0.3, 0.08, c); piece('b', 0.11, 0.14, 0.24, 0.08, 0.3, 0.08, c); piece('b', -0.11, 0.14, -0.25, 0.08, 0.3, 0.08, c); piece('b', 0.11, 0.14, -0.25, 0.08, 0.3, 0.08, c);
      piece('b', 0, 0.62 + saut, -0.4, 0.06, 0.06, 0.26, c, 0, -0.8 + Math.sin(t * 20) * 0.3);
    }

    var P5 = [0, 0, 0, 0, 0], AV = [0, 0, 0];
    // Lampes torches : gardes les plus proches, lampe du joueur et de ses coéquipiers.
    S.lumieres = function (etat, vue, o) {
      S.suivre(etat);
      var i, n = 0, liste = [];
      if (o.lampe) {
        var cl = Math.cos(o.lacet), sl = Math.sin(o.lacet), cp = Math.cos(o.tangage), sp = Math.sin(o.tangage);
        monde.ombre(etat, vue.e, vue.x, vue.z, ombres[n], 16);
        moteur.lumiere(vue.x, vue.y, vue.z, sl * cp, sp, -cl * cp, 0.8, 16, 1.5, 1.4, 1.15, ombres[n], vue.e * HE + vue.h);
        n++;
      }
      for (i = 0; i < etat.ga.length; i++) {
        var G = etat.ga[i];
        if (Math.abs(G.e - vue.e) > 0 && !vue.dehors) continue;
        var d2 = (G.x - vue.x) * (G.x - vue.x) + (G.y - vue.z) * (G.y - vue.z);
        if (d2 < 1600) liste.push([d2, i, 0]);
      }
      for (i = 0; i < etat.vo.length; i++) {
        var v = etat.vo[i];
        if (i === o.moi || v.st !== 0 || v.ab || !(v.f & 4) || v.e !== vue.e) continue;
        liste.push([(v.x - vue.x) * (v.x - vue.x) + (v.y - vue.z) * (v.y - vue.z), i, 1]);
      }
      liste.sort(function (a, b) { return a[0] - b[0]; });
      for (i = 0; i < liste.length && n < moteur.lumMax; i++) {
        var p = S.pos(liste[i][2] ? 'vo' : 'ga', liste[i][1], vue.alpha, P5);
        if (!p) continue;
        var ca = Math.cos(p[3]), sa = Math.sin(p[3]), sol = p[2] * HE + p[4];
        monde.ombre(etat, p[2], p[0] + ca * 0.3, p[1] + sa * 0.3, ombres[n], 12);
        if (liste[i][2]) moteur.lumiere(p[0] + ca * 0.3, sol + 1.3, p[1] + sa * 0.3, ca * 0.98, -0.15, sa * 0.98, 0.8, 14, 1.3, 1.2, 1.0, ombres[n], sol);
        else moteur.lumiere(p[0] + ca * 0.45, sol + 1.25, p[1] + sa * 0.45, ca * 0.97, -0.22, sa * 0.97, 0.84, 12, 1.5, 1.35, 1.0, ombres[n], sol);
        n++;
      }
      // caméras proches : une lueur rouge sur le sol
      if (etat.sy & 4 && etat.cou <= 0) for (i = 0; i < N.cameras.length && n < moteur.lumMax; i++) {
        var C = N.cameras[i], K = etat.cm[i];
        if (!K.on || K.br > etat.t || C.e !== vue.e) continue;
        if ((C.x - vue.x) * (C.x - vue.x) + (C.y - vue.z) * (C.y - vue.z) > 400) continue;
        var ac = O.angleCamera(C, etat.t + vue.alpha);
        moteur.lumiere(C.x, C.e * HE + C.z, C.y, Math.cos(ac) * 0.8, -0.6, Math.sin(ac) * 0.8, 0.86, 13, K.d > 0 ? 1.6 : 0.9, K.d > 0 ? 0.5 : 0.1, 0.08, null, C.e * HE);
        n++;
      }
    };

    S.dessiner = function (etat, vue, o) {
      S.suivre(etat);
      var i, k, M, t = vue.t, dt = vue.dt || 0.016, alpha = vue.alpha === undefined ? 1 : vue.alpha;
      var cible = o.cible || null;
      function loin(e, x, z, portee) { if (e !== vue.e && !vue.dehors && Math.abs(e - vue.e) > 1) return true; var dx = x - vue.x, dz = z - vue.z; return dx * dx + dz * dz > portee * portee; }
      for (i = 0; i < monde.lots.length; i++) if (monde.lots[i].k >= 0) lampeDe[monde.lots[i].k] = monde.lots[i].lampe;

      // --- portes et fenêtres ouvrables ---
      for (i = 0; i < N.portes.length; i++) {
        var P = N.portes[i], ouverte = etat.po[i] & 1;
        if (animPortes[i] === undefined) animPortes[i] = ouverte;
        animPortes[i] += (ouverte - animPortes[i]) * Math.min(1, dt * 7);
        var mx = P.cote === 0 ? P.x + 0.5 : P.x, mz = P.cote === 0 ? P.y : P.y + 0.5;
        if (loin(P.e, mx, mz, 40)) continue;
        var th0 = P.cote === 0 ? 0 : Math.PI / 2, sens = (i % 2 ? 1 : -1), ang = th0 + animPortes[i] * 1.5 * sens;
        // charnière à un bout de l'arête ; le battant part de là
        var hx = mx - Math.cos(th0) * 0.43, hz = mz - Math.sin(th0) * 0.43, ux = Math.cos(ang), uz = Math.sin(ang), y0 = P.e * HE;
        monde.lumiereEn(etat, P.e, mx, mz, L);
        var vise = cible && cible.genre === 'porte' && cible.i === i;
        if (vise) { L[0] += 0.25; L[1] += 0.25; L[2] += 0.2; }
        if (P.genre === 'fen') {
          mat.trs(m4, hx + ux * 0.43, y0 + 1.5, hz + uz * 0.43, -ang, 0.86, 1.12, 0.04);
          moteur.boite(m4, 0.9, 0.9, 0.88, L[0] * 0.5, L[1] * 0.5, L[2] * 0.5, 0, 0);
          mat.trs(m4, hx + ux * 0.43, y0 + 1.5, hz + uz * 0.43, -ang, 0.76, 1.02, 0.05);
          moteur.boite(m4, 0.16, 0.22, 0.3, L[0], L[1], L[2], 0.05, 0);
        } else if (P.genre === 'grille') {
          for (k = 0; k < 6; k++) { mat.trs(m4, hx + ux * (0.08 + k * 0.15), y0 + 1.0, hz + uz * (0.08 + k * 0.15), -ang, 0.03, 1.9, 0.03); moteur.boite(m4, 0.12, 0.12, 0.13, L[0], L[1], L[2], 0, 16); }
          mat.trs(m4, hx + ux * 0.43, y0 + 1.9, hz + uz * 0.43, -ang, 0.86, 0.05, 0.04); moteur.boite(m4, 0.12, 0.12, 0.13, L[0], L[1], L[2], 0, 16);
          mat.trs(m4, hx + ux * 0.43, y0 + 0.2, hz + uz * 0.43, -ang, 0.86, 0.05, 0.04); moteur.boite(m4, 0.12, 0.12, 0.13, L[0], L[1], L[2], 0, 16);
        } else {
          var cp = P.genre === 'blindee' ? [0.5, 0.52, 0.56] : P.genre === 'badge' ? [0.55, 0.57, 0.6] : P.genre === 'alarme' ? [0.2, 0.32, 0.46] : P.genre === 'vitree' ? [0.88, 0.88, 0.86] : [0.52, 0.36, 0.22];
          var ep = P.genre === 'blindee' ? 0.22 : 0.05;
          mat.trs(m4, hx + ux * 0.43, y0 + 1.01, hz + uz * 0.43, -ang, 0.86, 2.0, ep);
          moteur.boite(m4, cp[0], cp[1], cp[2], L[0], L[1], L[2], 0, P.genre === 'blindee' || P.genre === 'badge' ? 16 : P.genre === 'vitree' ? 0 : 10);
          if (P.genre === 'vitree') { mat.trs(m4, hx + ux * 0.43, y0 + 1.1, hz + uz * 0.43, -ang, 0.66, 1.6, 0.06); moteur.boite(m4, 0.16, 0.22, 0.3, L[0], L[1], L[2], 0.05, 0); }
          if (P.genre === 'blindee') { mat.trs(m4, hx + ux * 0.43, y0 + 1.1, hz + uz * 0.43, -ang, 0.5, 0.5, 0.3); moteur.cylindre(m4, 0.75, 0.76, 0.8, L[0], L[1], L[2], 0, 16); }
          // poignée et voyant du verrou
          for (var cote = -1; cote <= 1; cote += 2) {
            var nxp = -uz * cote * (ep / 2 + 0.03), nzp = ux * cote * (ep / 2 + 0.03);
            mat.trs(m4, hx + ux * 0.76 + nxp, y0 + 1.0, hz + uz * 0.76 + nzp, -ang, 0.1, 0.03, 0.04); moteur.boite(m4, 0.8, 0.72, 0.4, L[0], L[1], L[2], 0, 16);
            var verrou = etat.po[i] & 2;
            mat.trs(m4, hx + ux * 0.76 + nxp, y0 + 1.12, hz + uz * 0.76 + nzp, -ang, 0.035, 0.035, 0.02);
            moteur.boite(m4, verrou ? 1 : 0.15, verrou ? 0.12 : 0.9, 0.15, 0.2, 0.2, 0.2, 1, 0);
          }
        }
      }

      // --- objets ---
      if (!decor) {
        decor = [];
        var pris = {};
        for (i = 0; i < etat.oe.length; i++) pris[etat.oe[i]] = 1;
        for (i = 0; i < N.emps.length; i++) if (N.emps[i].g === 'M' && !pris[i]) decor.push(i);
        S.decorPour = etat.a;
      }
      for (i = 0; i < decor.length; i++) {
        var kd = N.emps[decor[i]];
        if (loin(kd.e, kd.x, kd.y, 26)) continue;
        M = N.meubles[kd.m];
        monde.lumiereEn(etat, kd.e, kd.x + DX[M.r] * 0.3, kd.y + DY[M.r] * 0.3, L);
        tableau(kd.x, kd.e * HE + kd.z, kd.y, M.r, 0.5 + h2(decor[i], 1) * 0.35, 0.4 + h2(decor[i], 2) * 0.3, decor[i] * 1.37, false);
      }
      for (i = 0; i < etat.ot.length; i++) {
        var st = etat.os[i], ox, oy, oz, oe, emp = null;
        if (st === 0) {
          emp = N.emps[etat.oe[i]];
          if (emp.cont >= 0 && emp.g === 'C' && !(etat.ct[emp.cont] & 1)) continue;
          ox = emp.x; oz = emp.y; oe = emp.e; oy = oe * HE + emp.z + O.hauteurEn(N, oe, ox, oz);
        } else if (st === 3) {
          var sl = null;
          for (k = 0; k < etat.sol.length; k++) if (etat.sol[k][0] === i) sl = etat.sol[k];
          if (!sl) continue;
          ox = sl[1]; oz = sl[2]; oe = sl[3]; oy = oe * HE + O.hauteurEn(N, oe, ox, oz);
        } else if (st === 2) {
          var porteur = etat.ok[i];
          if (porteur === o.moi) continue;
          var pp = S.pos('vo', porteur, alpha, P5);
          if (!pp) continue;
          ox = pp[0] + Math.cos(pp[3]) * 0.55; oz = pp[1] + Math.sin(pp[3]) * 0.55; oe = pp[2]; oy = oe * HE + pp[4] + 0.75;
        } else continue;
        if (loin(oe, ox, oz, 30)) continue;
        monde.lumiereEn(etat, oe, ox, oz, L);
        var cleO = D.CLES_OBJETS[etat.ot[i]], visee = cible && cible.genre === 'objet' && cible.i === i;
        if (visee) { L[0] += 0.5; L[1] += 0.45; L[2] += 0.3; }
        if (emp && emp.g === 'M' && TAILLE_TABLEAU[cleO]) {
          M = N.meubles[emp.m];
          monde.lumiereEn(etat, oe, ox + DX[M.r] * 0.3, oz + DY[M.r] * 0.3, L);
          if (visee) { L[0] += 0.5; L[1] += 0.45; L[2] += 0.3; }
          tableau(ox, oy, oz, M.r, TAILLE_TABLEAU[cleO][0], TAILLE_TABLEAU[cleO][1], i * 3.71 + 0.5, true);
        } else objet(etat, i, ox, oy, oz, h2(i, 9) * 6.28, D.OBJETS[cleO][1] >= 9 ? 1 : 1.3);
        // scintillement : on repère le butin dans la pénombre
        var dxo = ox - vue.x, dzo = oz - vue.z, d2o = dxo * dxo + dzo * dzo;
        if (d2o < 200) {
          var rare = D.OBJETS[cleO][4] === 'R', pu = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7);
          moteur.halo(ox, oy + 0.12, oz, rare ? 0.5 : 0.22, rare ? 1 : 1, rare ? 0.6 : 0.85, rare ? 1 : 0.45, (visee ? 0.5 : 0.16) + pu * (rare ? 0.3 : 0.12));
        }
      }

      // --- conteneurs : tiroir tiré, vitrine (verre), coffre ouvert ---
      for (i = 0; i < N.conts.length; i++) {
        var Ct = N.conts[i];
        M = N.meubles[Ct.m];
        if (loin(M.e, M.x, M.y, 24)) continue;
        var ouvert = etat.ct[i] & 1;
        if (animConts[i] === undefined) animConts[i] = ouvert;
        animConts[i] += (ouvert - animConts[i]) * Math.min(1, dt * 6);
        var fx = DX[M.r], fz = DY[M.r], ym = M.e * HE + O.hauteurEn(N, M.e, M.x, M.y), T = M.T;
        var viseC = cible && cible.genre === 'cont' && cible.i === i;
        if (Ct.ge === 'vitrine') {
          if (animConts[i] > 0.9) continue;
          // verre : quatre faces et le dessus, en lumière ajoutée
          var hs = T.h < 1.3 ? T.h - 0.28 : (T.role === 'rare' ? 0.98 : 0.75), a = viseC ? 0.12 : 0.05, lx = T.l / 2 - 0.01, lz = T.p / 2 - 0.01;
          var ux2 = -fz, uz2 = fx, c00 = [M.x - ux2 * lx - fx * lz, M.y - uz2 * lx - fz * lz], c10 = [M.x + ux2 * lx - fx * lz, M.y + uz2 * lx - fz * lz], c11 = [M.x + ux2 * lx + fx * lz, M.y + uz2 * lx + fz * lz], c01 = [M.x - ux2 * lx + fx * lz, M.y - uz2 * lx + fz * lz];
          var ya = ym + hs, ybb = ym + T.h, coins = [c00, c10, c11, c01];
          for (k = 0; k < 4; k++) { var A1 = coins[k], B1 = coins[(k + 1) % 4]; moteur.voile([A1[0], ya, A1[1], B1[0], ya, B1[1], B1[0], ybb, B1[1], A1[0], ya, A1[1], B1[0], ybb, B1[1], A1[0], ybb, A1[1]], 0.5, 0.7, 0.9, a); }
          moteur.voile([c00[0], ybb, c00[1], c10[0], ybb, c10[1], c11[0], ybb, c11[1], c00[0], ybb, c00[1], c11[0], ybb, c11[1], c01[0], ybb, c01[1]], 0.5, 0.7, 0.9, a * 1.4);
        } else if (animConts[i] > 0.02) {
          monde.lumiereEn(etat, M.e, M.x + fx * (T.p / 2 + 0.3), M.y + fz * (T.p / 2 + 0.3), L);
          if (Ct.ge === 'tiroir') {
            var sortie = animConts[i] * 0.26, lt = Math.min(T.l - 0.1, 0.6), ht = Math.min(0.2, T.h * 0.25);
            mat.trs(m4, M.x + fx * (T.p / 2 + sortie / 2), ym + Math.min(T.h * 0.62, 0.7), M.y + fz * (T.p / 2 + sortie / 2), Math.atan2(fx, fz), lt, ht, sortie);
            moteur.boite(m4, 0.34, 0.24, 0.15, L[0], L[1], L[2], 0, 10);
          } else {
            // porte du coffre ou du casier entrouverte
            var ao = animConts[i] * 1.3, pl = Math.min(T.l - 0.12, 0.8), cxp = M.x + fx * (T.p / 2) - (-fz) * (pl / 2), czp = M.y + fz * (T.p / 2) - fx * (pl / 2);
            var base = Math.atan2(fz, fx) - Math.PI / 2, angP = base + ao;
            mat.trs(m4, cxp + Math.cos(angP) * pl / 2, ym + T.h * 0.5, czp + Math.sin(angP) * pl / 2, -angP, pl, T.h * 0.8, 0.05);
            moteur.boite(m4, 0.42, 0.44, 0.48, L[0], L[1], L[2], 0, 16);
            mat.trs(m4, M.x + fx * (T.p / 2 - 0.02), ym + T.h * 0.5, M.y + fz * (T.p / 2 - 0.02), Math.atan2(fx, fz), pl, T.h * 0.8, 0.02);
            moteur.boite(m4, 0.03, 0.03, 0.04, 0.1, 0.1, 0.1, 0, 0);
          }
        }
        if (viseC && Ct.ge !== 'vitrine') moteur.halo(M.x + fx * T.p / 2, ym + Math.min(T.h, 1.2) * 0.7, M.y + fz * T.p / 2, 0.5, 1, 0.9, 0.5, 0.22);
      }

      // --- voleurs ---
      for (i = 0; i < etat.vo.length; i++) {
        var v = etat.vo[i];
        if (i === o.moi || v.st === 1 || v.st === 3 || v.st === 4 || v.ab) continue;
        var pv = S.pos('vo', i, alpha, P5);
        if (!pv || loin(pv[2], pv[0], pv[1], 45)) continue;
        monde.lumiereEn(etat, pv[2], pv[0], pv[1], L);
        var tv = TEINTES_JOUEURS[v.tn % TEINTES_JOUEURS.length];
        var bouge = v.lu > 0 ? (v.lu === 3 ? 1 : 0.6) : 0;
        corps(pv[0], pv[2] * HE + pv[4], pv[1], pv[3], { type: 'voleur', teinte: tv, marche: t * (v.lu === 3 ? 13 : 8) + i, vit: bouge, accroupi: (v.f & 1) ? 1 : 0, porte: v.po >= 0, attrape: v.st === 2, sac: Math.min(1, v.pl / 10) });
        if (v.inv > 0) moteur.halo(pv[0], pv[2] * HE + pv[4] + 1, pv[1], 1.2, 0.5, 0.8, 1, 0.25);
        if (v.st === 2) moteur.halo(pv[0], pv[2] * HE + pv[4] + 1.9, pv[1], 0.35, 1, 0.25, 0.2, 0.5 + 0.3 * Math.sin(t * 6));
      }
      // --- gardes ---
      for (i = 0; i < etat.ga.length; i++) {
        var G = etat.ga[i], pg = S.pos('ga', i, alpha, P5);
        if (!pg || loin(pg[2], pg[0], pg[1], 50)) continue;
        monde.lumiereEn(etat, pg[2], pg[0], pg[1], L);
        L[0] += 0.06; L[1] += 0.06; L[2] += 0.08;
        var marcheG = G.m === D.G.POSTE || G.m === D.G.CURIEUX || G.m === D.G.MENOTTE || (G.m === D.G.RONDE && G.at > 0) ? 0 : 1;
        var yg = pg[2] * HE + pg[4];
        corps(pg[0], yg, pg[1], pg[3], { type: 'garde', marche: t * (G.m === D.G.POURSUITE ? 14 : 7) + i * 2, vit: marcheG * (G.m === D.G.POURSUITE ? 1 : 0.6), torche: true });
        // humeur au-dessus de la tête : jaune (il cherche), rouge (il poursuit)
        if (G.m === D.G.POURSUITE) moteur.halo(pg[0], yg + 2.1, pg[1], 0.34, 1, 0.15, 0.1, 0.75 + 0.25 * Math.sin(t * 12));
        else if (G.m === D.G.CURIEUX || G.m === D.G.ENQUETE || G.m === D.G.FOUILLE || G.dt > 150) moteur.halo(pg[0], yg + 2.1, pg[1], 0.28, 1, 0.8, 0.15, 0.5 + 0.2 * Math.sin(t * 6));
        // faisceau de sa lampe (voile léger)
        var ca = Math.cos(pg[3]), sa = Math.sin(pg[3]), lx0 = pg[0] + ca * 0.5, lz0 = pg[1] + sa * 0.5, ly0 = yg + 1.25, portee = 5.5, ouv = 0.4;
        var gx1 = lx0 + Math.cos(pg[3] - ouv) * portee, gz1 = lz0 + Math.sin(pg[3] - ouv) * portee, gx2 = lx0 + Math.cos(pg[3] + ouv) * portee, gz2 = lz0 + Math.sin(pg[3] + ouv) * portee;
        moteur.voile([lx0, ly0, lz0, gx1, yg + 0.2, gz1, gx2, yg + 0.2, gz2], 1, 0.92, 0.7, 0.035);
      }
      // --- habitants et chien ---
      for (i = 0; i < etat.ha.length; i++) {
        var Hh = etat.ha[i], Hb = N.habitants[Hh.i], th = i % 2 ? [0.75, 0.5, 0.6] : [0.45, 0.6, 0.8], ch = i % 3 === 0 ? [0.3, 0.2, 0.12] : i % 3 === 1 ? [0.75, 0.6, 0.3] : [0.15, 0.12, 0.1];
        if (Hh.m === 0 || Hh.m === 1) {
          if (loin(Hb.e, Hb.x, Hb.y, 30)) continue;
          monde.lumiereEn(etat, Hb.e, Hb.x, Hb.y, L);
          var Mb = N.meubles[Hb.lit];
          if (Hh.m === 0) { dormeur(Hb.x, Hb.e * HE + Mb.T.h, Hb.y, Hb.r, th, ch); if (Math.sin(t * 1.3 + i) > 0.2) moteur.halo(Hb.x, Hb.e * HE + 1.3 + (t * 0.3 + i) % 0.5, Hb.y, 0.14, 0.7, 0.8, 1, 0.3); }
          else { corps(Hb.x, Hb.e * HE + Mb.T.h - 0.5, Hb.y, Hh.a, { type: 'habitant', teinte: th, cheveux: ch, vit: 0 }); moteur.halo(Hb.x, Hb.e * HE + 2.0, Hb.y, 0.3, 1, 0.8, 0.15, 0.6); }
        } else {
          var ph = S.pos('ha', i, alpha, P5);
          if (!ph || loin(ph[2], ph[0], ph[1], 40)) continue;
          monde.lumiereEn(etat, ph[2], ph[0], ph[1], L);
          var yh = ph[2] * HE + ph[4];
          corps(ph[0], yh, ph[1], ph[3], { type: 'habitant', teinte: th, cheveux: ch, marche: t * (Hh.m === 3 ? 13 : 6), vit: Hh.at > 0 && Hh.m !== 3 ? 0 : 0.6, attrape: Hh.m === 3 && Hh.at > 0 });
          if (Hh.m === 3) moteur.halo(ph[0], yh + 2.1, ph[1], 0.34, 1, 0.15, 0.1, 0.8);
          else if (Hh.dt > 100) moteur.halo(ph[0], yh + 2.1, ph[1], 0.28, 1, 0.8, 0.15, 0.6);
        }
      }
      if (etat.ch && !loin(etat.ch.e, etat.ch.x, etat.ch.y, 30)) {
        var Dg = etat.ch;
        monde.lumiereEn(etat, Dg.e, Dg.x, Dg.y, L);
        chien(Dg.x, Dg.e * HE + 0.2, Dg.y, Dg.a, Dg.m === 1, t);
        if (Dg.m === 1) moteur.halo(Dg.x, Dg.e * HE + 1.3, Dg.y, 0.3, 1, 0.3, 0.1, 0.5 + 0.4 * Math.sin(t * 14));
        else if (Dg.ev > 30) moteur.halo(Dg.x, Dg.e * HE + 0.9, Dg.y, 0.22, 1, 0.8, 0.15, Dg.ev / 160);
      }

      // --- caméras : voyant et cône ---
      for (i = 0; i < N.cameras.length; i++) {
        var C = N.cameras[i], K = etat.cm[i];
        if (!K.on || loin(C.e, C.x, C.y, 35)) continue;
        var active = (etat.sy & 4) && etat.cou <= 0 && K.br <= etat.t, yc = C.e * HE + C.z;
        if (!active) { moteur.halo(C.x, yc - 0.12, C.y, 0.1, 0.3, 0.3, 0.3, 0.4); continue; }
        var ac = O.angleCamera(C, etat.t + alpha), alerte = K.d > 0;
        moteur.halo(C.x + Math.cos(ac) * 0.1, yc - 0.03, C.y + Math.sin(ac) * 0.1, 0.16, 1, alerte ? 0.5 : 0.1, 0.08, 0.9);
        var rc = 9, o1 = ac - 0.46, o2 = ac + 0.46, ysol = C.e * HE + 0.05;
        moteur.voile([C.x, yc, C.y, C.x + Math.cos(o1) * rc, ysol, C.y + Math.sin(o1) * rc, C.x + Math.cos(o2) * rc, ysol, C.y + Math.sin(o2) * rc], 1, alerte ? 0.45 : 0.12, 0.1, alerte ? 0.09 : 0.045);
      }
      // --- lasers ---
      for (i = 0; i < N.lasers.length; i++) {
        var La = N.lasers[i];
        if (loin(La.e, (La.x1 + La.x2) / 2, (La.y1 + La.y2) / 2, 30) || !O.laserActif(etat, La)) continue;
        var yl = La.e * HE + La.h, ep2 = 0.018;
        moteur.voile([La.x1, yl - ep2, La.y1, La.x2, yl - ep2, La.y2, La.x2, yl + ep2, La.y2, La.x1, yl - ep2, La.y1, La.x2, yl + ep2, La.y2, La.x1, yl + ep2, La.y1], 1, 0.08, 0.1, 0.9);
        var nx2 = -(La.y2 - La.y1), nz2 = La.x2 - La.x1, nl = Math.sqrt(nx2 * nx2 + nz2 * nz2) || 1;
        nx2 = nx2 / nl * ep2; nz2 = nz2 / nl * ep2;
        moteur.voile([La.x1 - nx2, yl, La.y1 - nz2, La.x2 - nx2, yl, La.y2 - nz2, La.x2 + nx2, yl, La.y2 + nz2, La.x1 - nx2, yl, La.y1 - nz2, La.x2 + nx2, yl, La.y2 + nz2, La.x1 + nx2, yl, La.y1 + nz2], 1, 0.08, 0.1, 0.9);
        moteur.halo(La.x1, yl, La.y1, 0.14, 1, 0.1, 0.1, 0.8); moteur.halo(La.x2, yl, La.y2, 0.14, 1, 0.1, 0.1, 0.8);
      }
      // --- extraction : colonne de lumière verte ---
      var X = N.extraction, exx = (X.x0 + X.x1) / 2, exz = (X.y0 + X.y1) / 2, ey = X.e * HE;
      if (!loin(X.e, exx, exz, 70)) {
        var pu2 = 0.5 + 0.5 * Math.sin(t * 2.2), demi = 0.9;
        for (k = 0; k < 4; k++) {
          var a0 = k * 1.5708 + t * 0.4, a1 = a0 + 1.5708;
          moteur.voile([exx + Math.cos(a0) * demi, ey + 0.05, exz + Math.sin(a0) * demi, exx + Math.cos(a1) * demi, ey + 0.05, exz + Math.sin(a1) * demi, exx + Math.cos(a1) * demi, ey + 2.6, exz + Math.sin(a1) * demi,
            exx + Math.cos(a0) * demi, ey + 0.05, exz + Math.sin(a0) * demi, exx + Math.cos(a1) * demi, ey + 2.6, exz + Math.sin(a1) * demi, exx + Math.cos(a0) * demi, ey + 2.6, exz + Math.sin(a0) * demi], 0.2, 1, 0.45, 0.03 + pu2 * 0.02);
        }
        moteur.halo(exx, ey + 3.0, exz, 0.6, 0.2, 1, 0.45, 0.35 + pu2 * 0.2);
      }
      // --- grappins : anneau et corde ---
      for (i = 0; i < N.grappins.length; i++) {
        var Gr = N.grappins[i];
        if (!loin(Gr.e0, Gr.x0, Gr.y0, 30)) moteur.halo(Gr.x0, Gr.e0 * HE + 1.0, Gr.y0, 0.3, 0.3, 0.7, 1, 0.3 + 0.2 * Math.sin(t * 3));
        if (!loin(Gr.e1, Gr.x1, Gr.y1, 30)) moteur.halo(Gr.x1, Gr.e1 * HE + 1.0, Gr.y1, 0.3, 0.3, 0.7, 1, 0.3 + 0.2 * Math.sin(t * 3));
        if (etat.gr[i]) {
          var w = 0.02, ya2 = Gr.e0 * HE + 0.1, yb2 = Gr.e1 * HE + 1.0;
          moteur.voile([Gr.x0 - w, ya2, Gr.y0, Gr.x0 + w, ya2, Gr.y0, Gr.x1 + w, yb2, Gr.y1, Gr.x0 - w, ya2, Gr.y0, Gr.x1 + w, yb2, Gr.y1, Gr.x1 - w, yb2, Gr.y1], 0.8, 0.7, 0.5, 0.8);
          moteur.voile([Gr.x0, ya2, Gr.y0 - w, Gr.x0, ya2, Gr.y0 + w, Gr.x1, yb2, Gr.y1 + w, Gr.x0, ya2, Gr.y0 - w, Gr.x1, yb2, Gr.y1 + w, Gr.x1, yb2, Gr.y1 - w], 0.8, 0.7, 0.5, 0.8);
        }
      }
      // --- marqueurs des joueurs ---
      for (i = 0; i < etat.mq.length; i++) {
        var Mq = etat.mq[i], mxq = Mq[1] / 1000, mzq = Mq[2] / 1000, cq = TEINTES_JOUEURS[etat.vo[Mq[0]] ? etat.vo[Mq[0]].tn % TEINTES_JOUEURS.length : 0];
        if (loin(Mq[3], mxq, mzq, 60)) continue;
        var yq = Mq[3] * HE, w2 = 0.05;
        moteur.voile([mxq - w2, yq, mzq, mxq + w2, yq, mzq, mxq + w2, yq + 2.4, mzq, mxq - w2, yq, mzq, mxq + w2, yq + 2.4, mzq, mxq - w2, yq + 2.4, mzq], cq[0], cq[1], cq[2], 0.5);
        moteur.halo(mxq, yq + 2.5, mzq, 0.4, cq[0], cq[1], cq[2], 0.7 + 0.3 * Math.sin(t * 8));
      }
      // --- lueur des lampes allumées ---
      var nbH = 0;
      for (i = 0; i < N.lumieres.length && nbH < 60; i++) {
        var Lm = N.lumieres[i];
        if (Lm.ext) { if (!loin(Lm.e, Lm.x, Lm.y, 60)) { moteur.halo(Lm.x, Lm.e * HE + Lm.z, Lm.y, Lm.z > 2 ? 0.9 : 0.3, 1, 0.9, 0.6, 0.3); nbH++; } continue; }
        var la = lampeDe[Lm.piece] || 0;
        if (la < 0.03 || loin(Lm.e, Lm.x, Lm.y, 24) || Lm.e !== vue.e) continue;
        moteur.halo(Lm.x, Lm.e * HE + Lm.z - 0.05, Lm.y, 0.55, 1, 0.9, 0.65, 0.22 * la);
        nbH++;
      }
      void AV; void L2;
    };
    S.oublier = function () { decor = null; animPortes = []; animConts = []; cour.t = -1; avant.t = -1; };
    return S;
  }
  var TEINTES_JOUEURS = [[0.95, 0.75, 0.15], [0.2, 0.75, 0.95], [0.95, 0.35, 0.55], [0.45, 0.9, 0.4], [0.75, 0.5, 0.95], [0.95, 0.5, 0.2], [0.9, 0.9, 0.9], [0.3, 0.85, 0.75]];

  window.CED_SCENE = { creer: creer, TEINTES_JOUEURS: TEINTES_JOUEURS };
})();
