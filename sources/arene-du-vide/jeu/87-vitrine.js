  // =============================================================================================
  // Vitrine du jeu (CONSIGNES-JEU.md, section 5), posée par le robot seulement :
  //   window.JEL_AFFICHE : affiche sans interface ni texte, d'où la jaquette est tirée : dans la forge, un
  //     pilote vu de trois quarts tire au rayon depuis une passerelle, la planète orange derrière lui ;
  //   window.JEL_APERCU = 1, 2, 3 : une vraie partie, figée en pleine action, avec son interface :
  //     1 = défi 1 dans la forge, 2 = drapeau dans le train à 8 (défi 34, une arène de la version 3),
  //     3 = zones de l'épave (défi 17, vue d'ordinateur).
  //     La partie est jouée d'avance par des robots (camp du joueur compris),
  //     reprise à un moment où un adversaire est en vue, puis mise en pause ; le rayon part en boucle.
  // Rien n'est écrit dans la sauvegarde (sauver() s'en garde), aucun son (10-son.js).
  // =============================================================================================
  // Affiche : positions dans le repère de la simulation (arène « forge » : passerelle à 1,6 m, planète
  // orange vers -x -z). L'adversaire, hors du cadre derrière la caméra, reçoit le rayon.
  const AFFICHE = {
    arene: 'forge',
    heros: [3.6, 1.6, 2.5, -2.968],     // x, y (pieds), z, lacet : tourné de trois quarts vers la caméra
    ennemi: [1.5, 0, 14.3, 0],
    cam: [6.4, 1.7, 5.6],
    regard: [-0.5, 3.3, -0.9],         // pilote à droite : le rayon traverse la moitié gauche
    fov: 54,
    appoint: [1.3, 1.05, 0.85],        // lumière d'appoint côté caméra (couleur)
    expo: 1.05,                        // exposition (0,9 en partie)
  };
  // mode test : réglages essayés par outils/affiche.mjs
  if (window.JEL_DEBUG && window.ADV_AFFICHE) Object.assign(AFFICHE, window.ADV_AFFICHE);
  const COUL_HEROS = [0.2, 0.85, 1], COUL_ENNEMI = [1, 0.3, 0.55];
  function dessinerAffiche(t) {
    if (!VUE.affiche) { VUE.affiche = construireArene(AFFICHE.arene); poserAmbiance(VUE.affiche); M.vider(); }
    const ar = VUE.affiche, P = AFFICHE, H = P.heros, E = P.ennemi;
    CAM.x = P.cam[0]; CAM.y = P.cam[1]; CAM.z = P.cam[2];
    const bx = P.regard[0] - CAM.x, by = P.regard[1] - CAM.y, bz = P.regard[2] - CAM.z;
    CAM.l = O.lacetDe(bx, bz); CAM.t = Math.atan2(by, Math.hypot(bx, bz)); CAM.fov = P.fov; CAM.secousse = 0;
    M.debut({ x: CAM.x, y: CAM.y, z: -CAM.z, lacet: CAM.l, tangage: CAM.t, fov: CAM.fov, temps: t, secousse: 0, exposition: P.expo });
    dessinerArene(ar, null, t, null, -1);
    // le héros en plein saut (jambes écartées), l'adversaire touché (éclat)
    M.poser(modelePilote(COUL_HEROS), H[0], H[1], -H[2], H[3], 1, 1, 1, 1, 0.1, 0.9, 1, 0, 1);
    M.poser(modelePilote(COUL_ENNEMI), E[0], E[1], -E[2], E[3], 1, 1.1, 0.9, 1, 0.45 + 0.1 * Math.sin(t * 18), 2.3, 0.8, 0, 1);
    // rayon de la bouche du héros à la poitrine de l'adversaire, étincelles à l'impact
    const fx = Math.sin(H[3]), fz = -Math.cos(H[3]);
    const mx = H[0] + fx * 0.86 + Math.cos(H[3]) * 0.05, my = H[1] + 1.31, mz = H[2] + fz * 0.86 + Math.sin(H[3]) * 0.05;
    const ix = E[0], iy = E[1] + 1.25, iz = E[2];
    M.traceur(mx, my, -mz, ix, iy, -iz, 0.1, COUL_HEROS[0], COUL_HEROS[1], COUL_HEROS[2], 0.05);
    M.traceur(mx, my, -mz, ix, iy, -iz, 0.03, 1, 1, 1, 0.05);
    for (let i = 0; i < 3; i++) {
      M.particule(ix, iy, -iz, (Math.random() - 0.5) * 6, Math.random() * 3.5, (Math.random() - 0.5) * 6, 0.3, 0.1, 0.01, 1, 0.8, 0.95, 1, 6, 1);
      const k = Math.random();
      M.particule(mx + (ix - mx) * k, my + (iy - my) * k, -(mz + (iz - mz) * k), 0, 0.2, 0, 0.3, 0.07, 0.01, COUL_HEROS[0], COUL_HEROS[1], COUL_HEROS[2], 0.8, 0, 1);
    }
    // lumières : bouche du héros, impact, puis les lampes de l'arène les plus proches
    M.lumiere(mx, my, -mz, 0.5, 1.6, 2, 6);
    // lumière d'appoint côté caméra : le héros vu de face reste lisible
    const ax = H[0] + (CAM.x - H[0]) * 0.45, az = H[2] + (CAM.z - H[2]) * 0.45;
    M.lumiere(ax, H[1] + 2.2, -az, P.appoint[0], P.appoint[1], P.appoint[2], 7);
    M.lumiere(ix, iy, -iz, 2.2, 1, 1.6, 7);
    const proches = ar.lampes.slice().sort((p, q) => (Math.hypot(p.x - CAM.x, p.y - CAM.y, p.z - CAM.z) - p.p) - (Math.hypot(q.x - CAM.x, q.y - CAM.y, q.z - CAM.z) - q.p));
    for (let i = 0; i < proches.length && i < 4; i++) { const L = proches[i]; M.lumiere(L.x, L.y, -L.z, L.r, L.v, L.b, L.p); }
    M.fin();
    return true;
  }

  // --- Images du jeu ------------------------------------------------------------------------------
  const APERCUS = { 1: { defi: 1, apres: 420 }, 2: { defi: 34, apres: 1500 }, 3: { defi: 17, apres: 2200 } };
  const VITRINE = { cible: -1, tir: 0 };
  function ouvrirApercu(n) {
    const V = APERCUS[n] || APERCUS[1], defi = V.defi, graine = 4242 + n;
    const config = O.configDefi(defi), essai = Object.assign({}, config, { ctl: config.ctl.slice() });
    essai.ctl[0] = 3;
    const s = new TR.Simulation(SIM, graine, essai), A = O.arene(O.NOMS_ARENES[O.DEFIS[defi - 1].ar]);
    // le meilleur moment : le pilote du joueur en vie, un adversaire en vue à 6-16 m (10 m de préférence)
    let snap = null, note = -1, cible = -1;
    for (let k = 0; k < V.apres + 1200 && !s.resultat; k++) {
      s.avancer([]); O.sorties();
      if (k < V.apres || k % 5) continue;
      const e = s.etat, p = e.p[0];
      if (p.v <= 0 || e.ph !== 2 || !p.s) continue;
      for (let c = 1; c < e.p.length; c++) {
        const q = e.p[c];
        if (!O.ennemis(e, 0, c) || q.v <= 0) continue;
        const d = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
        if (d < 6 || d > 16 || !O.vueLibre(A, p.x, p.y + R.oeil, p.z, q.x, q.y + 1, q.z)) continue;
        // autres pilotes visibles en plus : la scène est plus vivante
        let vus = 0;
        for (let o = 1; o < e.p.length; o++) if (o !== c && e.p[o].v > 0 && O.vueLibre(A, p.x, p.y + R.oeil, p.z, e.p[o].x, e.p[o].y + 1, e.p[o].z)) vus++;
        const nn = 20 - Math.abs(d - 10) + Math.min(vus, 3) * 2;
        if (nn > note) { note = nn; snap = s.instantane(); cible = c; }
      }
      if (note >= 24) break;
    }
    ctx.genre = 'defi'; ctx.defi = defi;
    if (snap && snap.etat && Array.isArray(snap.etat.ctl)) snap.etat.ctl[0] = 0;
    VITRINE.cible = cible;
    creerPartie().local(snap ? { graine, config, camp: 0, snap } : { graine, config, camp: 0 });
  }
  // Appelé au début de la partie (événement « debut ») : regard sur la cible, partie figée.
  function figerApercu() {
    const e = etatCourant();
    if (!e) return;
    IU.pause = true;
    if (partie && partie.mode === 'local') partie.pause(true);
    const p = e.p[JEUX.camp], q = VITRINE.cible >= 0 ? e.p[VITRINE.cible] : null;
    if (q) {
      const dx = q.x - p.x, dy = q.y + 1.1 - (p.y + R.oeil), dz = q.z - p.z;
      MOI.l = O.lacetDe(dx, dz); MOI.t = Math.atan2(dy, Math.hypot(dx, dz));
    }
  }
  // Le rayon part en boucle vers la cible (effets seulement : aucun ordre).
  function animerApercu(dt) {
    VITRINE.tir -= dt;
    const e = etatCourant();
    if (VITRINE.tir > 0 || !e || VITRINE.cible < 0 || !AFF[VITRINE.cible] || !AFF[VITRINE.cible].init) return;
    VITRINE.tir = 0.2;            // le rayon (0,22 s de vie) reste toujours visible
    const a = AFF[VITRINE.cible], b = bouche();
    traceurRayon(b[0], b[1], b[2], a.x, a.y + 1.15, a.z, couleurPilote(e, JEUX.camp), true);
    impact(a.x, a.y + 1.15, a.z, true);
    PRED.flash = 0.07; PRED.recul = 1; PRED.flashBoule = false;
  }
