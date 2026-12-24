  // =============================================================================================
  // Cartes des robots préparées en arrière-plan. Bâtir d'un coup la carte d'une grande arène prend jusqu'à
  // 0,6 s sur ordinateur et de 3 à 6 s sur un téléphone lent (caserne, Edge au processeur ralenti 4 et
  // 6 fois) : l'écran se figerait au début d'une démonstration ou d'un match. Dans les menus (salle
  // d'attente comprise), le jeu en bâtit quelques points par image : d'abord les arènes que le joueur a
  // choisies (en ligne, partie libre, prochain défi), puis toutes les autres dans l'ordre. La carte obtenue
  // est la même que d'un coup (sim/30-nav.js) ; une arène pas encore prête au début d'un match est finie
  // d'un coup, comme avant.
  // =============================================================================================
  const PREPA = { budget: 3, vu: -1 };
  function cartePrete(id) { return !!O.navPrete && O.navPrete(O.arene(id)); }
  // Arènes voulues bientôt, dans l'ordre : celle de la recherche en ligne, celle de la partie libre, celle
  // du prochain défi.
  function arenesVoulues() {
    const l = [];
    if (P.ligne && P.ligne.carte && P.ligne.carte !== '*') l.push(P.ligne.carte);
    if (P.lib && P.lib.arene && P.lib.arene !== '*') l.push(P.lib.arene);
    const d = O.DEFIS[Math.max(1, Math.min(NB_DEFIS, P.prochain | 0 || 1)) - 1];
    if (d) l.push(O.NOMS_ARENES[d.ar]);
    return l.filter((id) => O.NOMS_ARENES.indexOf(id) >= 0);
  }
  // Quelques millisecondes de préparation ; vrai si du travail a été fait.
  function preparerCartes() {
    if (!O.navPreparer) return false;
    let id = '';
    for (const v of arenesVoulues()) if (!cartePrete(v)) { id = v; break; }
    if (!id) for (const n of O.NOMS_ARENES) if (!cartePrete(n)) { id = n; break; }
    if (!id) return false;
    const A = O.arene(id), t0 = performance.now();
    while (performance.now() - t0 < PREPA.budget) if (O.navPreparer(A, 1)) break;
    PREPA.vu = VUE.t;
    return true;
  }
  // Une image où l'on a préparé une carte (ou la suivante, qui en porte le temps) ne compte pas dans la
  // mesure de la qualité : elle n'en dit rien sur le rendu.
  function imagePreparee() { return PREPA.vu >= 0 && VUE.t - PREPA.vu < 0.1; }
