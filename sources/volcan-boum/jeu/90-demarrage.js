
  // --- Démonstration de l'écran titre : 6 robots sur l'appareil, derrière les menus -------------
  const VUE = { tPlus: 0, dernier: 0, images: 0, cumul: 0, mesure: 0, carte: 0 };
  const DEMO = { s: null, acc: 0 };
  function demarrerDemo() {
    const graine = (Math.random() * 0x7fffffff) >>> 0;
    const carte = O.NOMS_CARTES[graine % O.NOMS_CARTES.length];
    DEMO.s = new TR.Simulation(SIM, graine, { ligne: 1, camps: 6, carte, ctl: [2, 2, 3, 1, 2, 3] }, SIM.reglages);
    DEMO.acc = 0;
  }
  function avancerDemo(dt) {
    if (!DEMO.s) demarrerDemo();
    DEMO.acc += dt * 1000;
    let n = 0;
    while (DEMO.acc >= SIM.reglages.tickMs && n < 4) { DEMO.s.avancer([]); DEMO.acc -= SIM.reglages.tickMs; n++; }
    if (DEMO.acc > SIM.reglages.tickMs * 4) DEMO.acc = 0;
    if (DEMO.s.resultat) demarrerDemo();
  }

  // La partie affichée : celle du joueur pendant une partie, sinon la démonstration.
  const ECRANS_PARTIE = ['jeu', 'pause', 'classement', 'bilan', 'podium'];
  function partieAffichee() {
    return JEUX.contexte !== 'titre' && partie && partie.s && partie.etat && partie.mode !== 'arret' && partie.mode !== 'recherche' && partie.mode !== 'connexion' && ECRANS_PARTIE.includes(JEUX.ecran);
  }

  // --- Boucle d'affichage --------------------------------------------------------------------
  function boucle(maintenant) {
    requestAnimationFrame(boucle);
    const dt = VUE.dernier ? clamp((maintenant - VUE.dernier) / 1000, 0, 0.1) : 0.016;
    VUE.dernier = maintenant;
    R3.temps += dt;
    if (!R3.ok) return;
    let e, prec, alpha, moi;
    const jeu = partieAffichee() && !window.JEL_AFFICHE;
    if (jeu) {
      e = partie.etat; prec = partie.prec; alpha = partie.alpha(); moi = JEUX.camp;
      if (partie.mode === 'fin') VUE.tPlus += dt * 20;
      majDeplacement(dt); majVisee(dt); majManettes();
    } else if (window.JEL_AFFICHE && AFFICHE.e) {
      e = AFFICHE.e; prec = null; alpha = 1; moi = -1;
    } else {
      avancerDemo(dt);
      e = DEMO.s.etat; prec = DEMO.s.prec; alpha = clamp(DEMO.acc / SIM.reglages.tickMs, 0, 1); moi = -1;
      VISEE.actif = false;
    }
    traiterSorties(e, moi, jeu);
    dessinerEtat(e, prec, alpha, moi, dt, jeu ? VUE.tPlus : 0);
    dessinerVisee(e, moi);
    placerCamera(e, moi, dt);
    animerParticules(dt);
    animerEclats(dt);
    if (R3.lave) R3.lave.uniforms.temps.value = R3.temps;
    if (window.JEL_AFFICHE) animerAffiche(dt);
    if (jeu) majInterface(e, moi);
    else if (!$('calque').dataset.vide) { $('calque').getContext('2d').clearRect(0, 0, $('calque').width, $('calque').height); $('calque').dataset.vide = '1'; majEtiquettes(e, -1); }
    R3.renderer.render(R3.scene, R3.camera);
    qualiteAuto(dt);
  }

  function majInterface(e, moi) {
    $('calque').dataset.vide = '';
    majVignettes(e);
    majInfos(e);
    if ((VUE.carte = (VUE.carte + 1) % 2) === 0) majCarte(e, moi);
    majCalque(e, moi, HORLOGE.rendu || 0);
    majEtiquettes(e, moi);
    majAnnonce();
    majConsigne(e);
    majElimine(e);
    // changements de phase : classement entre deux manches, manche suivante
    if (JEUX.contexte === 'ligne') {
      if (e.ph === 2 && HUD.ph !== 2 && !JEUX.fini) afficherClassement(e);
      if (e.ph !== 2 && JEUX.ecran === 'classement') montrer(null);
    }
    if (e.ph === 0 && HUD.r !== e.r) { HUD.r = e.r; regarderDepart(); }
    HUD.ph = e.ph;
  }

  // Qualité réglée seule : un appareil qui peine dessine une image moins fine.
  function qualiteAuto(dt) {
    if (window.JEL_AFFICHE || window.JEL_APERCU) return;
    VUE.cumul += dt; VUE.images++;
    if (VUE.cumul < 2.5) return;
    const ips = VUE.images / VUE.cumul;
    VUE.cumul = 0; VUE.images = 0;
    if (document.hidden) return;
    if (ips < 38 && R3.pixelRatio > 0.75) {
      R3.pixelRatio = Math.max(0.75, R3.pixelRatio - 0.25);
      redimensionner();
    } else if (ips > 57 && R3.pixelRatio < Math.min(window.devicePixelRatio || 1, 2) - 0.2 && VUE.mesure++ > 3) {
      R3.pixelRatio = Math.min(R3.pixelRatio + 0.25, 2);
      VUE.mesure = 0;
      redimensionner();
    }
  }

  // --- Affiche du jeu (window.JEL_AFFICHE) : une scène composée, sans interface ni texte ---------
  const AFFICHE = { e: null, t: 0, n: 0 };
  const HEROS_AFFICHE = 1;            // le dragonneau bleu : il ressort sur la lave
  function preparerAffiche() {
    let s = null;
    for (let essai = 0; essai < 12 && !AFFICHE.e; essai++) {
      s = new TR.Simulation(SIM, 4242 + essai * 97, { ligne: 1, camps: 6, carte: 'caldeira', ctl: [3, 2, 2, 3, 2, 2] }, SIM.reglages);
      for (let k = 0; k < 2400 && !s.resultat; k++) {
        s.avancer([]);
        const e = s.etat;
        if (e.ph !== 1 || e.t < 380) continue;
        let debout = 0;
        for (const f of e.f) if (f.v) debout++;
        if (e.bv.length >= 2 && e.f[HEROS_AFFICHE].v && debout >= 5 && e.c.length >= 12) { AFFICHE.e = JSON.parse(JSON.stringify(e)); break; }
      }
    }
    if (!AFFICHE.e) AFFICHE.e = JSON.parse(JSON.stringify(s.etat));
    const e = AFFICHE.e, h = e.f[HEROS_AFFICHE];
    h.v = 1; h.b = 1; h.m = -1; h.kt = 0;
    // les autres dragonneaux s'écartent un peu : le héros reste seul au premier plan
    for (let i = 0; i < e.n; i++) {
      const g = e.f[i];
      if (i === HEROS_AFFICHE || !g.v) continue;
      const dx = g.x - h.x, dy = g.y - h.y, d = Math.hypot(dx, dy) || 1;
      if (d >= 5 * U) continue;
      for (const r of [5.5, 6.5, 7.5, 4.5]) {
        const x = Math.round(h.x + dx / d * r * U), y = Math.round(h.y + dy / d * r * U);
        if (O.sol(e, x, y, 0)) { g.x = x; g.y = y; break; }
      }
    }
    O.sorties.length = 0;
    // le héros regarde vers le centre de l'île ; la caméra, basse et proche, le voit de trois quarts,
    // au milieu de l'image, avec le lac de lave et les explosions derrière lui
    const a = Math.atan2(-h.y, -h.x);
    h.d = Math.round(a / (Math.PI * 2) * 64) & 63;
    const hx = h.x / U, hz = h.y / U, ca = a + 0.5;
    CAM.pose = { px: hx + Math.cos(ca) * 2.7, py: 1.25, pz: hz + Math.sin(ca) * 2.7, lx: hx - Math.cos(a) * 0.3, ly: 0.8, lz: hz - Math.sin(a) * 0.3 };
    // explosions derrière le héros, de part et d'autre (x, z, puis direction de côté)
    AFFICHE.cible = [hx - Math.cos(a - 0.5) * 3.6, hz - Math.sin(a - 0.5) * 3.6, -Math.sin(a - 0.5), Math.cos(a - 0.5)];
    // plus de lumière : l'affiche doit rester lisible en petit
    if (R3.ciel) R3.ciel.intensity = 1.7;
    if (R3.lune) R3.lune.intensity = 1.6;
    for (const el of ['hud', 'reseau']) $(el).classList.add('cache');
    montrer(null);
    JEUX.ecran = 'affiche';
  }
  function animerAffiche(dt) {
    AFFICHE.t -= dt;
    if (AFFICHE.t > 0) return;
    AFFICHE.t = 0.55;
    const c = AFFICHE.cible, cote = (AFFICHE.n++ % 2) ? 1 : -1;
    explosion(c[0] + cote * c[2] * 1.6 + (Math.random() - 0.5), c[1] + cote * c[3] * 1.6 + (Math.random() - 0.5), true, false);
    jaillir(0, 0.4, 0, 30, 7, '#ff9a2a', 2);
  }

  // --- Images du jeu (window.JEL_APERCU = 1, 2 ou 3) : une vraie partie, déjà commencée -----------
  // Le dragonneau du joueur est tenu par un robot : il bouge, ramasse et lance tout seul.
  function preparerApercu(n) {
    const niveau = n === 1 ? 1 : n === 2 ? 9 : 19;
    const ticks = n === 1 ? 60 + 150 : n === 2 ? 60 + 820 : 60 + 1250;
    let choisi = null;
    for (let essai = 0; essai < 30 && !choisi; essai++) {
      const graine = 9100 + n * 131 + essai * 17;
      const cfg = O.configSolo(niveau);
      cfg.ctl = cfg.ctl.slice(); cfg.ctl[0] = 3;
      const s = new TR.Simulation(SIM, graine, cfg, SIM.reglages);
      let ok = true;
      for (let k = 0; k < ticks; k++) { s.avancer([]); if (s.resultat || !s.etat.f[0].v) { ok = false; break; } }
      if (!ok) continue;
      let debout = 0;
      for (const f of s.etat.f) if (f.v) debout++;
      if (debout < Math.min(3, s.etat.n) || (n > 1 && s.etat.bv.length < 1)) continue;
      // pas de victoire ni de chute dans les 3 secondes qui suivent
      const essaiSuite = new TR.Simulation(SIM, graine, cfg, SIM.reglages);
      essaiSuite.restaurer(s.instantane());
      for (let k = 0; k < 70 && ok; k++) { essaiSuite.avancer([]); if (essaiSuite.resultat || !essaiSuite.etat.f[0].v) ok = false; }
      if (ok) choisi = { graine, cfg, snap: s.instantane() };
    }
    if (!choisi) { lancerNiveau(niveau); return; }
    JEUX.contexte = 'solo';
    JEUX.niveau = niveau; JEUX.camp = 0; JEUX.noms = []; JEUX.humains = [];
    JEUX.tuto = niveau === 1 ? 1 : 0;
    JEUX.tutoFait = { bouge: false, ramasse: false, lance: false, lanceA: 0 };
    O.sorties.length = 0;
    entrerJeu();
    partie.local({ graine: choisi.graine, config: choisi.cfg, camp: 0, snap: choisi.snap });
    regarderDepart();
    const f = partie.etat.f[0];
    CAM.x = f.x / U; CAM.z = f.y / U;
    // la caméra regarde vers l'adversaire le plus proche
    let best = null, bd = Infinity;
    for (let i = 1; i < partie.etat.n; i++) {
      const g = partie.etat.f[i];
      if (!g.v) continue;
      const d = (g.x - f.x) ** 2 + (g.y - f.y) ** 2;
      if (d < bd) { bd = d; best = g; }
    }
    if (best) CAM.yaw = Math.atan2(best.y - f.y, best.x - f.x);
  }

  // --- Démarrage ---------------------------------------------------------------------------
  function demarrer() {
    chargerProgression();
    JEUX.debug = !!window.JEL_DEBUG;
    let doigt = false;
    try { doigt = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches); } catch (err) { doigt = false; }
    modeTactile(doigt);
    if (!creerScene()) {
      const t = $('titre-etoiles');
      if (t) t.textContent = tr('webgl');
    }
    partie = window.JEL_TR.creer({ sim: SIM, surEvenement });
    brancherTactile(); brancherSouris(); brancherClavier(); brancherLigne();
    clic('b-jouer', jouer);
    clic('b-niveaux', () => { audioPret(); SON.clic(); ouvrirNiveaux(); });
    clic('b-regles', () => { audioPret(); SON.clic(); ouvrirRegles(); });
    clic('niveaux-retour', () => { SON.clic(); afficherTitre(); });
    clic('b-pause', () => { SON.clic(); basculerPause(); });
    clic('b-reprendre', () => { SON.clic(); basculerPause(); });
    clic('b-recommencer', () => { SON.clic(); JEUX.pause = false; lancerNiveau(JEUX.niveau); });
    clic('b-accueil', () => { SON.clic(); quitterPartie(); });
    for (const id of ['b-son', 'b-son-titre', 'b-son-pause']) clic(id, () => { audioPret(); basculerSon(); });
    majSon();
    majAideClavier();
    window.addEventListener('resize', () => { redimensionner(); placerCarte(); HUD.sig = ''; });
    // Page cachée pendant un niveau : pause (la partie en ligne, elle, continue).
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && JEUX.ecran === 'jeu' && partie && partie.mode === 'local' && JEUX.contexte !== 'titre') basculerPause();
    });
    try {
      if (window.JEL_SAVE && window.JEL_SAVE.surFermeture) {
        // Page fermée pendant un niveau, ou sur la présentation du niveau choisi : on reprendra à ce niveau.
        window.JEL_SAVE.surFermeture(() => {
          if (JEUX.contexte === 'solo' && !JEUX.fini && JEUX.ecran !== 'intro') enregistrer(JEUX.niveau);
          else if (JEUX.ecran === 'intro' && JEUX.introNiveau > 0) enregistrer(JEUX.introNiveau);
        });
      }
    } catch (err) { /* stockage indisponible */ }
    if (R3.ok) {
      if (window.JEL_AFFICHE) preparerAffiche();
      else if (window.JEL_APERCU) preparerApercu(clamp(window.JEL_APERCU | 0, 1, 3));
      else afficherTitre();
    } else afficherTitre();
    requestAnimationFrame(boucle);
  }
