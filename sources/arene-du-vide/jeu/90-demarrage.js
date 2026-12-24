  // =============================================================================================
  // Démarrage : boucle d'images, fond des menus (match de robots de jeu/85-demo.js, sinon une arène vue en
  // tournant : affiche, images du jeu, vue fixe du mode test), réglages lus
  // dans la sauvegarde (sans rien écrire), premier écran.
  // =============================================================================================
  const VUE = { dernier: 0, t: 0, fond: null, posee: null, fixe: null };
  // Mode test (?debug=1 dans le lanceur) : vue fixe d'une arène (outils/vues.mjs), triangles du maillage fixe,
  // décor seul dans le repère de la simulation et points de navigation (outils/controle-decor.mjs),
  // leçon animée d'un défi (outils/lecons.mjs).
  if (window.JEL_DEBUG) {
    window.ADV_TEST = {
      lecon(n) { P.vus = 0; return montrerLecon(n); },
      // cinématique : avance rapide jusqu'à t − 1,5 s, puis lecture ; fige : arrêt sur l'image t (outils/cine.mjs)
      cine(t, fige) { if (!lancerCine({ test: true })) return false; chercherCine(Math.max(0, t - 1.5)); CINE.cible = fige ? t : -1; return true; },
      cineEtat() { return { actif: CINE.actif, t: CINE.t, plan: CINE.plan }; },
      // marqueur de touche au viseur (0 touche, 1 tête, 2 élimination)
      marque(sorte) { marquer(sorte); return true; },
      vue(id, x, y, z, l, t) { if (!M) return false; VUE.fond = construireArene(id); VUE.fixe = { x, y, z, l, t }; return true; },
      triangles(id) { return M ? construireArene(id).triangles : 0; },
      // arènes gardées en mémoire graphique, et celles de la démonstration, de la partie, du fond et de la
      // cinématique (« libérée » : maillage rendu par oublierArene alors qu'elle sert encore, à ne jamais voir)
      arenes3d() {
        const nom = (ar) => (ar ? O.NOMS_ARENES[ar.num] + (ar.fixe._mort ? ' (libérée)' : '') : null);
        return { cache: Object.keys(ARENES_3D), demo: nom(DEMO.ar), partie: nom(JEUX.ar), fond: nom(VUE.fond), cine: nom(CINE.ar) };
      },
      demoSuivante() { DEMO.s = null; return true; },
      defi(n) { lancerDefi(n); return true; },
      quitter() { quitterPartie(); return true; },
      preparerTout() { for (const id of O.NOMS_ARENES) O.navDe(O.arene(id)); return true; },
      qualite() { return M ? { niveau: QUALITE.niveau, auto: QUALITE.auto, echelle: QUALITE.echelle, logiciel: !!M.logiciel } : null; },
      // autres pilotes : position dessinée, position visée et écart qui s'efface (essai de majAutres)
      autres() {
        const e = partie && partie.etat;
        if (!e) return null;
        return { camp: JEUX.camp, k: e.k, ctl: e.ctl.slice(), aff: e.p.map((p, c) => (AFF[c] && AFF[c].init ? { x: AFF[c].x, y: AFF[c].y, z: AFF[c].z, px: AFF[c].px, py: AFF[c].py, pz: AFF[c].pz, ex: AFF[c].ex, ey: AFF[c].ey, ez: AFF[c].ez, nv: p.nv, sx: p.x, sy: p.y, sz: p.z, kb: p.kb } : null)) };
      },
      decor(id) {
        if (!M) return null;
        const A = O.arene(id), g = M.geo();
        g.pousser(); g.echelle(1, 1, -1); tracerDecor(g, A, AMBIANCES[(A.ambiance && A.ambiance.ciel) | 0] || AMBIANCES[0], A.id); g.depiler();
        const pos = g._pos.slice();
        for (let i = 2; i < pos.length; i += 3) pos[i] = -pos[i];
        return { pos, idx: g._idx.slice(), nav: O.navDe(A).P.map((p) => [p.x, p.y, p.z]), triangles: g.triangles() };
      },
    };
  }

  function arenefond() {
    if (VUE.fond || !M) return VUE.fond;
    const n = window.JEL_APERCU ? 5 : (Math.random() * O.NOMS_ARENES.length) | 0;
    VUE.fond = construireArene(O.NOMS_ARENES[n]);
    return VUE.fond;
  }
  // Caméra qui tourne lentement autour du centre de l'arène, un peu au-dessus des plateformes.
  function dessinerFond(t) {
    const ar = arenefond();
    if (!ar) return;
    if (VUE.posee !== ar) { poserAmbiance(ar); VUE.posee = ar; }
    const A = ar.A, a = t * 0.06, r = A.borne * 0.82, F = VUE.fixe;
    CAM.x = Math.sin(a) * r; CAM.z = Math.cos(a) * r;
    CAM.y = (ar.boite[1] + ar.boite[4]) * 0.5 + 3;
    CAM.l = Math.atan2(-CAM.x, CAM.z); CAM.t = -0.22; CAM.secousse = 0;
    if (F) { CAM.x = F.x; CAM.y = F.y; CAM.z = F.z; CAM.l = F.l; CAM.t = F.t; }
    CAM.fov = fovVertical();
    M.debut({ x: CAM.x, y: CAM.y, z: -CAM.z, lacet: CAM.l, tangage: CAM.t, fov: CAM.fov, temps: t, secousse: 0 });
    dessinerArene(ar, null, t, null, -1);
    const proches = ar.lampes.slice().sort((p, q) => (Math.hypot(p.x - CAM.x, p.y - CAM.y, p.z - CAM.z) - p.p) - (Math.hypot(q.x - CAM.x, q.y - CAM.y, q.z - CAM.z) - q.p));
    for (let i = 0; i < proches.length && i < 6; i++) { const L = proches[i]; M.lumiere(L.x, L.y, -L.z, L.r, L.v, L.b, L.p); }
    M.fin();
  }

  function boucle(ms) {
    requestAnimationFrame(boucle);
    const dt = VUE.dernier ? borne((ms - VUE.dernier) / 1000, 0, 0.1) : 0.016;
    VUE.dernier = ms; VUE.t += dt;
    // affiche : la scène composée seule (jeu/87-vitrine.js)
    if (window.JEL_AFFICHE) { if (M) dessinerAffiche(VUE.t); return; }
    // cinématique d'ouverture (jeu/86-cinematique.js)
    if (CINE.actif) { if (M) dessinerCine(dt); mesurerImage(dt); return; }
    const enPartie = JEUX.actif && partie && partie.etat && (partie.mode === 'local' || partie.mode === 'en-ligne' || partie.mode === 'fin');
    if (enPartie) majPartie(dt);
    if (enPartie && window.JEL_APERCU) animerApercu(dt);
    if (!M) return;
    let fait = false;
    // l'ambiance posée est celle de la partie : le fond la repose au retour aux menus
    if (enPartie) { fait = dessinerPartie(VUE.t); if (fait) VUE.posee = 'partie'; }
    else if (demoPossible()) { avancerDemo(dt); fait = dessinerDemo(VUE.t, dt); }
    if (!fait) dessinerFond(VUE.t);
    // dans les menus, quelques millisecondes pour les cartes des robots (jeu/84-cartes.js)
    if (!enPartie && !window.JEL_APERCU) preparerCartes();
    if (!imagePreparee()) mesurerImage(dt);
  }

  function demarrer() {
    // Réglages du joueur (sensibilité, qualité, son) : lus sans rien écrire tant qu'il n'a pas joué.
    try { if (window.JEL_SAVE && window.JEL_SAVE.load) { const d = window.JEL_SAVE.load(JEU); if (d) chargerProgression(d); } } catch (e) { /* rien */ }
    if (!P.et.length) chargerProgression(null);
    reglerSon();
    creerMoteur();
    if (!M) $('titreRecord').textContent = T('titre.sansImage');
    creerPartie();
    // vitrine (robot seulement) : affiche sans interface, ou partie figée en pleine action
    if (window.JEL_AFFICHE) {
      aller(''); montrerEl('hud', false);
      document.querySelectorAll('.jel-langue').forEach((b) => { b.style.display = 'none'; });
      requestAnimationFrame(boucle);
      return;
    }
    if (window.JEL_APERCU) { ouvrirApercu(window.JEL_APERCU | 0); requestAnimationFrame(boucle); return; }
    // page fermée (même en pleine partie) : progression, réglages et leçons vues sont gardés
    try { if (window.JEL_SAVE && window.JEL_SAVE.surFermeture) window.JEL_SAVE.surFermeture(() => sauver()); } catch (e) { /* stockage indisponible */ }
    peindreTitre();
    if (!cineAuDemarrage() || !lancerCine({})) aller('titre');
    requestAnimationFrame(boucle);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer);
  else demarrer();
