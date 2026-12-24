  // =============================================================================================
  // La partie vue de l'appareil : le pilote du joueur bouge sans attendre (même fonction que la
  // simulation, O.mouvoir), sa position part 10 fois par seconde (ordre BOUGER), ses tirs partent
  // aussitôt avec ce qu'il a vu toucher (le tireur a raison). Les autres pilotes : dernière position
  // reçue prolongée par leur vitesse (vrais joueurs) ou entre les deux derniers ticks (robots), lissée.
  // =============================================================================================
  let partie = null;
  const JEUX = { actif: false, A: null, ar: null, camp: 0, genre: '', enLigne: false, fini: false, defi: 0, t0: 0 };
  // Corps du pilote du joueur (même forme que dans la simulation) et ce qui l'entoure.
  const CORPS = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 1, d2: 0, l: 0, pd: 0, tc: 0, tp: 0 };
  const PRED = {
    nv: -1, ic: -1, vivant: false, envoi: 0, force: false, cd1: 0, cd2: 0,
    marche: 0, balance: 0, recul: 0, flash: 0, tueur: -1, typeMort: 0, mortA: 0, sansAccord: 0, kAccord: 0,
    sautVoulu: 0, auBord: 0, fov: 0, fovVitesse: 0,
  };
  // Affichage des autres pilotes : { x, y, z, l, t, nv, marche, vit, init, flash } ; la position affichée est la
  // position visée (dernière connue, prolongée par la vitesse) plus un écart qui s'efface (ex, ey, ez, el) :
  // une nouvelle position reçue ne fait pas sauter le pilote, et rien ne traîne derrière lui.
  const AFF = [];
  const LUMS = [];         // éclairs passagers : { x, y, z, r, v, b, portee, vie, age }
  const V3 = [0, 0, 0];

  function creerPartie() { if (!partie) partie = window.JEL_TR.creer({ sim: SIM, surEvenement }); return partie; }
  function etatCourant() { return partie && partie.etat; }

  // Entrée dans une partie (événement « debut » du moteur) : arène, corps, interface.
  function entrerPartie() {
    const e = etatCourant();
    if (!e) return;
    JEUX.actif = true; JEUX.fini = false;
    JEUX.camp = partie.camp;
    JEUX.A = O.areneDe(e);
    creerMoteur();
    if (M) { const avant = JEUX.ar; JEUX.ar = construireArene(O.NOMS_ARENES[e.ar]); if (avant !== JEUX.ar) oublierArene(avant); poserAmbiance(JEUX.ar); M.vider(); }
    AFF.length = 0; LUMS.length = 0;
    for (let c = 0; c < e.p.length; c++) AFF.push({ x: 0, y: 0, z: 0, l: 0, t: 0, nv: -1, marche: 0, vit: 0, init: false, flash: 0,
      vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, pl: 0, ex: 0, ey: 0, ez: 0, el: 0 });
    PRED.nv = -1; PRED.ic = -1; PRED.tueur = -1; PRED.cd1 = 0; PRED.cd2 = 0; PRED.sautVoulu = 0; PRED.auBord = 0; PRED.fov = 0; PRED.fovVitesse = 0;
    recaler(e.p[JEUX.camp]);
    O.sorties();                  // sorties d'avant l'entrée : oubliées
    FIL.length = 0; vider($('fil'));
    HUD.cle = '';
    IU.tableau = false; IU.pause = false;
    preparerCommandes();
    aller('');
    JEUX.t0 = performance.now();
  }
  function quitterJeu() {
    JEUX.actif = false;
    try { if (partie) partie.quitter(); } catch (e) { /* déjà arrêtée */ }
    montrerEl('reseau', false);
    sortirPointeur();
  }

  // Corps remis sur la position de la simulation (apparition, téléportation refusée, longue divergence).
  function recaler(p) {
    CORPS.x = p.x; CORPS.y = p.y; CORPS.z = p.z; CORPS.vx = p.vx || 0; CORPS.vy = p.vy || 0; CORPS.vz = p.vz || 0;
    CORPS.s = p.s; CORPS.d2 = p.d2; CORPS.l = p.l; CORPS.pd = 0; CORPS.tc = 0; CORPS.tp = p.tp;
    if (p.nv !== PRED.nv) { MOI.l = p.l; MOI.t = 0; }
    PRED.nv = p.nv; PRED.ic = p.ic; PRED.sansAccord = 0;
  }

  // --- Ordres ---------------------------------------------------------------------------------
  const cmR = (v) => Math.round(v * 100);
  const vitR = (v) => Math.round(borne(v, -90, 90) * 100);
  function envoyerPosition() {
    partie.ordre([O.O_BOUGER, cmR(CORPS.x), cmR(CORPS.y), cmR(CORPS.z), Math.round(O.angleNorm(MOI.l) * 1000), Math.round(MOI.t * 1000),
      (CORPS.s ? 1 : 0) | (CORPS.d2 ? 2 : 0), CORPS.tp, PRED.nv, vitR(CORPS.vx), vitR(CORPS.vy), vitR(CORPS.vz)]);
    PRED.envoi = 0;
  }

  // Rayon : ce que le tireur voit toucher (positions affichées), aide à la visée légère au doigt.
  function tirerRayon(e) {
    const A = JEUX.A, ox = CORPS.x, oy = CORPS.y + R.oeil, oz = CORPS.z;
    O.versDe(MOI.l, MOI.t, V3);
    const dx = V3[0], dy = V3[1], dz = V3[2];
    const mur = O.rayon(A, ox, oy, oz, dx, dy, dz, R.portee);
    let cible = -1, zone = 0, dist = mur;
    for (let c = 0; c < e.p.length; c++) {
      if (!O.ennemis(e, JEUX.camp, c) || e.p[c].v <= 0 || !AFF[c].init) continue;
      const a = AFF[c], h = O.rayonPilote(a.x, a.y, a.z, ox, oy, oz, dx, dy, dz, dist);
      if (h) { cible = c; dist = h[0]; zone = h[1]; }
    }
    if (cible < 0 && TACTILE) {
      // aide à la visée : un ennemi à moins de 3° du viseur, à découvert
      let best = 0.052;
      for (let c = 0; c < e.p.length; c++) {
        if (!O.ennemis(e, JEUX.camp, c) || e.p[c].v <= 0 || !AFF[c].init) continue;
        const a = AFF[c], vx = a.x - ox, vy = a.y + 1 - oy, vz = a.z - oz, d = Math.hypot(vx, vy, vz);
        if (d < 1 || d > R.portee) continue;
        const ang = Math.acos(borne((vx * dx + vy * dy + vz * dz) / d, -1, 1));
        if (ang < best && O.vueLibre(A, ox, oy, oz, a.x, a.y + 1, a.z)) { best = ang; cible = c; dist = d; zone = 0; }
      }
    }
    envoyerPosition();
    partie.ordre([O.O_RAYON, cible, zone, cmR(ox), cmR(oy), cmR(oz), Math.round(O.angleNorm(MOI.l) * 1000), Math.round(borne(MOI.t, -1.5, 1.5) * 1000), Math.round(Math.min(dist, R.portee) * 100), e.k | 0]);
    // effets tout de suite
    const hx = ox + dx * dist, hy = oy + dy * dist, hz = oz + dz * dist;
    const b = bouche();
    traceurRayon(b[0], b[1], b[2], hx, hy, hz, couleurPilote(e, JEUX.camp), true);
    impact(hx, hy, hz, cible >= 0);
    PRED.flash = 0.07; PRED.recul = 1; PRED.flashBoule = false;
    jouerSon('rayon');
    if (cible >= 0 && e.p[cible].pr > 0) {
      // cible encore protégée (elle vient d'apparaître) : pas de marque, des étincelles sur son bouclier
      if (M) for (let i = 0; i < 9; i++) M.particule(hx, hy, -hz, (Math.random() - 0.5) * 4, Math.random() * 2.5, (Math.random() - 0.5) * 4, 0.3, 0.1, 0.01, 0.55, 0.9, 1, 1, 3, 1);
    } else if (cible >= 0) {
      marquer(zone === 1 ? 1 : 0); jouerSon(zone === 1 ? 'tete' : 'touche');
      AFF[cible].flash = 0.12;
    }
  }
  function tirerBoule() {
    envoyerPosition();
    partie.ordre([O.O_BOULE, cmR(CORPS.x), cmR(CORPS.y + R.oeil), cmR(CORPS.z), Math.round(O.angleNorm(MOI.l) * 1000), Math.round(borne(MOI.t, -1.5, 1.5) * 1000)]);
    PRED.flash = 0.06; PRED.recul = 1.3; PRED.flashBoule = true;
    jouerSon('boule');
  }
  // Bouche de l'arme dans le monde (repère de la simulation) : le point de l'écran où l'on voit le bout du
  // canon (la vue de l'arme a son propre champ, ARME.fov), reporté à 0,75 m devant l'œil avec le champ de
  // la caméra : le rayon part bien du canon qu'on voit, quelle que soit la forme de l'écran.
  function bouche(boule) {
    const pl = placeArme(), b = boule ? ARME.bout2 : ARME.bout1, d = 0.75;
    const pz = pl[2] + b[2], k = Math.tan(CAM.fov * Math.PI / 360) / Math.tan(ARME.fov * Math.PI / 360) * d / pz;
    const ox = (pl[0] + b[0]) * k, oy = (pl[1] + b[1]) * k;
    const sl = Math.sin(MOI.l), cl = Math.cos(MOI.l), st = Math.sin(MOI.t), ct = Math.cos(MOI.t);
    const av = [sl * ct, st, -cl * ct], dr = [cl, 0, sl];
    // haut = droite × avant
    const ha = [dr[1] * av[2] - dr[2] * av[1], dr[2] * av[0] - dr[0] * av[2], dr[0] * av[1] - dr[1] * av[0]];
    return [CAM.x + av[0] * d + dr[0] * ox + ha[0] * oy, CAM.y + av[1] * d + dr[1] * ox + ha[1] * oy, CAM.z + av[2] * d + dr[2] * ox + ha[2] * oy];
  }

  // --- Le pilote du joueur, à chaque image ----------------------------------------------------
  function majPilote(dt, e) {
    const p = e.p[JEUX.camp], A = JEUX.A;
    if (p.nv !== PRED.nv) recaler(p);
    if (p.v <= 0) {
      if (PRED.vivant) { PRED.vivant = false; PRED.mortA = performance.now(); }
      return;
    }
    PRED.vivant = true;
    // recul d'une explosion, calculé par la simulation
    if (p.ic !== PRED.ic) {
      CORPS.vx += p.ix; CORPS.vy += p.iy; CORPS.vz += p.iz;
      if (p.iy > 0.5) CORPS.s = 0;
      PRED.ic = p.ic;
    }
    const libre = IU.ecran === 'jeu' && e.ph !== 1 && e.ph !== 4;
    let av = 0, co = 0;
    if (libre) [av, co] = deplacementVoulu();
    const sl = Math.sin(MOI.l), cl = Math.cos(MOI.l);
    const mx = sl * av + cl * co, mz = -cl * av + sl * co;
    // Saut gardé 0,14 s : un appui juste avant d'atterrir saute dès le contact (le double saut déjà pris).
    // Saut au bord : 0,1 s après avoir quitté un bord en marchant, c'est encore un saut du sol (le double reste).
    if (libre && ENTREE.saut) PRED.sautVoulu = 0.14;
    else if (!libre) PRED.sautVoulu = 0;
    ENTREE.saut = false;
    CORPS.l = MOI.l;
    const vit = p.bo[O.B_VITESSE] > 0 ? R.vitesseBonus : 1;
    const x0 = CORPS.x, z0 = CORPS.z;
    let reste = Math.min(dt, 0.1), ev = 0;
    while (reste > 1e-4) {
      const h = Math.min(reste, 1 / 60);
      let s = 0;
      if (PRED.sautVoulu > 0) {
        if (!CORPS.s && PRED.auBord > 0) CORPS.s = 1;
        if (CORPS.s || !CORPS.d2) { s = 1; PRED.sautVoulu = 0; }
      }
      const e1 = O.mouvoir(A, CORPS, mx, mz, s, h, vit);
      ev |= e1;
      if (CORPS.s) PRED.auBord = 0.1;
      else PRED.auBord = e1 & 15 ? 0 : PRED.auBord - h;   // sauté, tremplin, portail : plus de saut au bord
      PRED.sautVoulu -= h; reste -= h;
    }
    if (CORPS.y < A.vide - 8) { CORPS.y = A.vide - 8; CORPS.vy = 0; CORPS.vx = 0; CORPS.vz = 0; }
    if (ev & 2) { MOI.l = CORPS.l; PRED.force = true; jouerSon('portail'); eclatPortail(CORPS.x, CORPS.y, CORPS.z); PRED.fov = Math.max(PRED.fov, 9); }
    if (ev & 1) { jouerSon('tremplin'); PRED.force = true; PRED.fov = Math.max(PRED.fov, 7); }
    if (ev & 4) jouerSon('saut');
    if (ev & 8) { jouerSon('double'); propulseurs(); PRED.fov = Math.max(PRED.fov, 3); }
    if (ev & 16) { jouerSon('atterrir'); PRED.balance = -0.06; }
    const d = Math.hypot(CORPS.x - x0, CORPS.z - z0);
    if (CORPS.s) PRED.marche += d * 1.9;
    // la simulation n'accepte plus nos positions (mur, téléporteur refusé) : on revient à la sienne.
    // 30 ticks (1,5 s) sans position acceptée, plus de 0,5 m d'écart, pendant 0,35 s de suite
    // (mesuré en temps, pas en images : un téléphone à 20 images par seconde recale aussi vite qu'un ordinateur).
    // Une position refusée une fois (mur entre la dernière acceptée et la nouvelle) le serait ensuite toujours.
    const ecart = Math.hypot(p.x - CORPS.x, p.y - CORPS.y, p.z - CORPS.z);
    if ((e.k | 0) - p.kb > 30 && ecart > 0.5) { PRED.sansAccord += dt; if (PRED.sansAccord > 0.35) recaler(p); } else PRED.sansAccord = 0;
    // envoi de la position : 20 fois par seconde (un tick sur un), et tout de suite après un portail ou un tremplin.
    // En relais, le lanceur groupe les ordres par 100 ms : le dernier envoi d'un groupe n'a plus que 50 ms au plus.
    PRED.envoi += dt;
    if (PRED.envoi >= 0.05 || PRED.force) { PRED.force = false; envoyerPosition(); }
    // tirs (tenus : répétés à leur cadence ; un appui bref ou un peu en avance part dès que possible)
    PRED.cd1 -= dt; PRED.cd2 -= dt;
    if (!libre || e.ph === 4) return;
    if (tir1Demande() && PRED.cd1 <= 0) { ENTREE.appui1 = 0; PRED.cd1 = R.rayonRecharge * TICK + 0.02; tirerRayon(e); }
    if (tir2Demande() && PRED.cd2 <= 0) { ENTREE.appui2 = 0; PRED.cd2 = R.bouleRecharge * TICK + 0.02; tirerBoule(); }
  }

  // --- Les autres pilotes ---------------------------------------------------------------------
  // Position visée : vrai joueur, sa dernière position reçue prolongée par sa vitesse (0,15 s au plus, comme
  // avant : le tireur reste à moins de 3 m de ce que la simulation juge) ; robot, entre les deux derniers ticks.
  // Le pilote est dessiné sur la position visée, plus un écart qui s'efface en 0,1 s environ : seul ce qui
  // change d'un coup (nouvelle position reçue, rattrapage de plusieurs ticks) passe par l'écart.
  const EFFACE = 0.08;   // s : temps d'effacement de l'écart (constante de temps)
  function majAutres(dt, e) {
    const prec = partie.prec, a = partie.alpha(), garde = Math.exp(-dt / EFFACE), G = JEUX.A;
    for (let c = 0; c < e.p.length; c++) {
      if (c === JEUX.camp) continue;
      const p = e.p[c], f = AFF[c];
      f.flash = Math.max(0, f.flash - dt);
      let x, y, z, l, t, vx, vy, vz;
      if (e.ctl[c] === 0) {
        const age = borne(((e.k | 0) - p.kb + a) * TICK, 0, 0.15), g = p.s ? 0 : R.gravite * O.graviteEn(G, p.x, p.y, p.z);
        x = p.x + p.vx * age; z = p.z + p.vz * age;
        y = p.s ? p.y : p.y + p.vy * age - 0.5 * g * age * age;
        // au-delà de 0,15 s, la position visée ne bouge plus
        const va = age < 0.15 ? 1 : 0;
        vx = p.vx * va; vz = p.vz * va; vy = p.s ? 0 : (p.vy - g * age) * va;
        l = p.l; t = p.t;
      } else {
        const q = prec && prec.p && prec.p[c] && prec.p[c].nv === p.nv ? prec.p[c] : p;
        x = lerp(q.x, p.x, a); y = lerp(q.y, p.y, a); z = lerp(q.z, p.z, a);
        vx = (p.x - q.x) / TICK; vy = (p.y - q.y) / TICK; vz = (p.z - q.z) / TICK;
        l = q.l + angleCourt(p.l - q.l) * a; t = lerp(q.t, p.t, a);
      }
      let saute = false;   // nouvelle vie ou portail : pas de vitesse de marche calculée sur ce saut
      if (!f.init || f.nv !== p.nv) {
        f.ex = f.ey = f.ez = f.el = 0; f.vit = 0; f.nv = p.nv; f.init = true; saute = true;
      } else {
        // ce que la position visée aurait dû devenir sans nouvelle : la différence passe dans l'écart
        // (position visée immobile : partie en pause ou en attente de ticks, rien ne passe dans l'écart)
        const fige = x === f.px && y === f.py && z === f.pz ? 0 : 1;
        const jx = (f.px + f.vx * dt - x) * fige, jy = (f.py + f.vy * dt - y) * fige, jz = (f.pz + f.vz * dt - z) * fige;
        if (Math.hypot(jx + f.ex, jy + f.ey, jz + f.ez) > 3.5) {
          // grand saut (portail) : on suit tout de suite
          if (p.v > 0) { eclatPortail(f.x, f.y, f.z); eclatPortail(x, y, z); jouerSon('portail', x, y, z); }
          f.ex = f.ey = f.ez = 0; saute = true;
        } else { f.ex = (f.ex + jx) * garde; f.ey = (f.ey + jy) * garde; f.ez = (f.ez + jz) * garde; }
        f.el = (f.el + angleCourt(f.pl - l)) * garde;
      }
      f.px = x; f.py = y; f.pz = z; f.pl = l; f.vx = vx; f.vy = vy; f.vz = vz;
      const ox = f.x, oz = f.z;
      f.x = x + f.ex; f.y = y + f.ey; f.z = z + f.ez; f.l = l + f.el; f.t = t;
      const v = saute ? 0 : Math.hypot(f.x - ox, f.z - oz) / Math.max(dt, 1e-3);
      f.vit += (Math.min(v, 20) - f.vit) * Math.min(1, dt * 10);
      if (p.s) f.marche += v * dt * 1.9;
    }
  }

  // --- Effets ---------------------------------------------------------------------------------
  function enMoteur(x, y, z) { return [x, y, -z]; }
  function lumiereBreve(x, y, z, c, portee, vie) { LUMS.push({ x, y, z, r: c[0], v: c[1], b: c[2], portee, vie, age: 0 }); if (LUMS.length > 12) LUMS.shift(); }
  function traceurRayon(x1, y1, z1, x2, y2, z2, c, moi) {
    if (!M) return;
    const cl = [Math.min(1, c[0] * 0.55 + 0.45), Math.min(1, c[1] * 0.55 + 0.45), Math.min(1, c[2] * 0.55 + 0.45)];
    // lueur large qui s'attarde, gaine colorée, cœur blanc
    M.traceur(x1, y1, -z1, x2, y2, -z2, moi ? 0.15 : 0.2, cl[0] * 0.45, cl[1] * 0.45, cl[2] * 0.45, 0.38);
    M.traceur(x1, y1, -z1, x2, y2, -z2, moi ? 0.06 : 0.08, cl[0], cl[1], cl[2], 0.22);
    M.traceur(x1, y1, -z1, x2, y2, -z2, moi ? 0.016 : 0.022, 1, 1, 1, 0.12);
    // étincelles en spirale autour du rayon, qui s'écartent en s'éteignant
    const dx = x2 - x1, dy = y2 - y1, dz = z2 - z1, L = Math.hypot(dx, dy, dz) || 1;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    let ax = -uz, ay = 0, az = ux;                       // perpendiculaire (rayon presque vertical : autre axe)
    if (Math.hypot(ax, az) < 0.2) { ax = 1; ay = 0; az = 0; }
    const al = Math.hypot(ax, ay, az); ax /= al; ay /= al; az /= al;
    const bx = uy * az - uz * ay, by = uz * ax - ux * az, bz = ux * ay - uy * ax;
    const n = Math.min(18, 6 + Math.round(L / 3)), tours = L / 1.6, ph = Math.random() * 6.283;
    for (let i = 1; i < n; i++) {
      const k = i / n, a = ph + k * tours * 6.283, ca = Math.cos(a), sa = Math.sin(a);
      const ox = ax * ca + bx * sa, oy = ay * ca + by * sa, oz = az * ca + bz * sa;
      M.particule(x1 + dx * k + ox * 0.06, y1 + dy * k + oy * 0.06, -(z1 + dz * k + oz * 0.06), ox * 0.7, oy * 0.7, -oz * 0.7,
        0.32 + Math.random() * 0.2, 0.075, 0.01, cl[0], cl[1], cl[2], 0.85, 0, 1);
    }
    lumiereBreve(x1, y1, z1, cl, 6, 0.09);
  }
  function impact(x, y, z, chair) {
    if (!M) return;
    M.particule(x, y, -z, 0, 0, 0, 0.1, 0.5, 0.08, 1, 0.92, 0.75, 1, 0, 1);   // éclair du point d'impact
    M.particule(x, y, -z, 0, 0.2, 0, 0.45, 0.12, 0.05, 1, 0.6, 0.25, 0.9, 0, 1); // braise qui rougeoie
    for (let i = 0; i < (chair ? 10 : 7); i++) {
      M.particule(x, y, -z, (Math.random() - 0.5) * 5, Math.random() * 3, (Math.random() - 0.5) * 5, 0.25 + Math.random() * 0.25, 0.09, 0.01, 1, chair ? 0.85 : 0.75, chair ? 0.5 : 0.4, 1, 6, 1);
    }
    lumiereBreve(x, y, z, [1, 0.8, 0.5], 4, 0.1);
  }
  function explosionVue(x, y, z, c) {
    if (!M) return;
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.283, b = Math.random() * 3.14, s = 3 + Math.random() * 7;
      M.particule(x, y, -z, Math.cos(a) * Math.sin(b) * s, Math.cos(b) * s, Math.sin(a) * Math.sin(b) * s, 0.35 + Math.random() * 0.35, 0.35, 0.05, Math.min(1, c[0] * 0.5 + 0.6), Math.min(1, c[1] * 0.5 + 0.5), Math.min(1, c[2] * 0.5 + 0.5), 1, 2, 1);
    }
    for (let i = 0; i < 8; i++) M.particule(x, y, -z, (Math.random() - 0.5) * 2, Math.random() * 1.5, (Math.random() - 0.5) * 2, 1.2, 0.6, 1.6, 0.2, 0.2, 0.24, 0.5, -0.4, 0);
    // boule de lumière au centre, onde de choc (coquille rapide et brève), braises qui retombent
    M.particule(x, y, -z, 0, 0, 0, 0.16, 2.6, 0.6, 1, 0.95, 0.85, 1, 0, 1);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283, b = (Math.random() - 0.5) * 1.1;
      M.particule(x, y, -z, Math.cos(a) * Math.cos(b) * 14, Math.sin(b) * 14, Math.sin(a) * Math.cos(b) * 14, 0.2, 0.3, 0.06, Math.min(1, c[0] * 0.4 + 0.65), Math.min(1, c[1] * 0.4 + 0.6), Math.min(1, c[2] * 0.4 + 0.6), 0.7, 0, 1);
    }
    for (let i = 0; i < 10; i++) M.particule(x, y, -z, (Math.random() - 0.5) * 7, 2 + Math.random() * 4, (Math.random() - 0.5) * 7, 0.8 + Math.random() * 0.5, 0.07, 0.03, 1, 0.55, 0.2, 1, 6, 1);
    lumiereBreve(x, y, z, [Math.min(1, c[0] + 0.35), Math.min(1, c[1] + 0.35), Math.min(1, c[2] + 0.35)], 12, 0.45);
    const d = Math.hypot(x - CAM.x, y - CAM.y, z - CAM.z);
    if (d < 9) CAM.secousse = Math.max(CAM.secousse, (9 - d) / 9 * 1.6);
  }
  function eclatPortail(x, y, z) {
    if (!M) return;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.283;
      M.particule(x + Math.cos(a) * 0.5, y + 0.2 + Math.random() * 1.6, -(z + Math.sin(a) * 0.5), Math.cos(a) * 1.2, 1 + Math.random(), -Math.sin(a) * 1.2, 0.5, 0.14, 0.01, 0.8, 0.5, 1, 1, 0, 1);
    }
  }
  function desintegrer(x, y, z, c) {
    if (!M) return;
    for (let i = 0; i < 40; i++) {
      M.particule(x + (Math.random() - 0.5) * 0.7, y + Math.random() * 1.8, -(z + (Math.random() - 0.5) * 0.7), (Math.random() - 0.5) * 3, 0.5 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.6 + Math.random() * 0.6, 0.12, 0.02, Math.min(1, c[0] * 0.6 + 0.4), Math.min(1, c[1] * 0.6 + 0.4), Math.min(1, c[2] * 0.6 + 0.4), 1, -1.5, 1);
    }
    lumiereBreve(x, y + 1, z, c, 6, 0.4);
  }
  function apparitionVue(x, y, z, c, colonne) {
    if (!M) return;
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * 6.283, r = 0.3 + Math.random() * 0.5;
      M.particule(x + Math.cos(a) * r, y + Math.random() * 0.4, -(z + Math.sin(a) * r), 0, 2 + Math.random() * 3, 0, 0.6, 0.12, 0.02, c[0], c[1], c[2], 1, 0, 1);
    }
    // colonne de lumière à l'endroit de l'apparition (un autre pilote, pas tout contre la caméra)
    if (colonne && Math.hypot(x - CAM.x, z - CAM.z) > 4) {
      M.traceur(x, y, -z, x, y + 5, -z, 0.7, c[0] * 0.6, c[1] * 0.6, c[2] * 0.6, 0.5);
      M.traceur(x, y, -z, x, y + 3.2, -z, 0.18, 1, 1, 1, 0.3);
    }
    lumiereBreve(x, y + 1, z, c, 6, 0.5);
  }
  function propulseurs() {
    if (!M) return;
    for (let i = 0; i < 10; i++) M.particule(CORPS.x + (Math.random() - 0.5) * 0.4, CORPS.y + 0.6, -(CORPS.z + (Math.random() - 0.5) * 0.4), (Math.random() - 0.5), -3 - Math.random() * 3, (Math.random() - 0.5), 0.3, 0.2, 0.04, 0.5, 0.85, 1, 1, 0, 1);
  }
  // Marque du viseur : elle grossit à chaque touche rapprochée (série), rouge pour un tir à la tête,
  // dorée et bien plus grande à l'élimination (sorte 0 corps, 1 tête, 2 élimination).
  let marqueFin = 0, marqueSerie = 0, marqueDerniere = 0;
  function marquer(sorte) {
    const m = $('marque'), t = performance.now();
    marqueSerie = t - marqueDerniere < 650 ? Math.min(marqueSerie + 1, 5) : 1;
    marqueDerniere = t;
    const ech = sorte === 2 ? 2.2 : 1 + 0.17 * (marqueSerie - 1) + (sorte === 1 ? 0.25 : 0);
    m.style.transform = 'scale(' + ech.toFixed(2) + ')';
    m.classList.add('vu'); m.classList.toggle('tete', sorte === 1); m.classList.toggle('elim', sorte === 2);
    if (m.animate) m.animate([{ transform: 'scale(' + (ech * (sorte === 2 ? 1.6 : 1.35)).toFixed(2) + ')' }, { transform: 'scale(' + ech.toFixed(2) + ')' }], { duration: sorte === 2 ? 240 : 120, easing: 'ease-out' });
    marqueFin = t + (sorte === 2 ? 560 : sorte === 1 ? 240 : 170);
    if (sorte !== 2) vibrer(12);
  }

  // --- Sorties de la simulation : sons, effets, annonces --------------------------------------
  const FIL = [];
  function nomDe(c) {
    if (c === JEUX.camp) return IU.noms[c] || T('hud.toi');
    if (IU.noms[c] && IU.humains.indexOf(c) >= 0) return IU.noms[c];
    return IU.pseudosRobots[c] || T('hud.joueur', { n: c + 1 });
  }
  function ajouterFil(texte, moi) {
    FIL.push({ texte, moi, fin: performance.now() + 5200 });
    while (FIL.length > 5) FIL.shift();
    HUD.fil = true;
  }
  function lireSorties(e) {
    const l = O.sorties(), moi = JEUX.camp, A = JEUX.A;
    for (const s of l) {
      switch (s.type) {
        case 'apparition': {
          const c = couleurPilote(e, s.a);
          apparitionVue(s.b, s.c, s.d, c, s.a !== moi);
          jouerSon('apparition', s.b, s.c, s.d);
          if (s.a === moi) { montrerEl('mort', false); PRED.tueur = -1; }
          break;
        }
        case 'rayon':
          if (s.a === moi) break;
          if (AFF[s.a] && AFF[s.a].init) {
            const f = AFF[s.a];
            traceurRayon(f.x, f.y + 1.3, f.z, s.e, s.f, s.g, couleurPilote(e, s.a), false);
          }
          jouerSon('rayonLoin', s.b, s.c, s.d);
          break;
        case 'boule': if (s.a !== moi) jouerSon('boule', s.b, s.c, s.d); break;
        case 'rebond': jouerSon('rebond', s.a, s.b, s.c); if (M) for (let i = 0; i < 5; i++) M.particule(s.a, s.b, -s.c, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.25, 0.08, 0.01, 1, 0.5, 0.9, 1, 3, 1); break;
        case 'explosion': explosionVue(s.b, s.c, s.d, couleurPilote(e, s.a)); jouerSon('explosion', s.b, s.c, s.d); break;
        case 'touche':
          if (s.b === moi && s.a !== moi && s.c > 0) { HUD.degats = Math.min(1, HUD.degats + s.c / 60); jouerSon('aie'); vibrer(30); HUD.dirDegats = s.a; HUD.dirFin = performance.now() + 900; }
          else if (s.b === moi && s.c > 0) { HUD.degats = Math.min(1, HUD.degats + s.c / 90); }
          if (s.a === moi && s.b !== moi && s.e === 2) { marquer(0); jouerSon('touche'); }
          break;
        case 'protege': if (s.a === moi) jouerSon('protege'); break;
        case 'elim': surElimination(e, s.a, s.b, s.c, s.d); break;
        case 'annonce': surAnnonce(e, s.a, s.b, s.c, s.d); break;
        case 'objet': {
          const ob = A.obj[s.b];
          if (s.a === moi) { jouerSon(s.c >= 3 ? 'bonus' : 'objet'); toast(T('objet.' + O.OBJETS[s.c]), s.c >= 3 ? 'or' : '', 1600); HUD.flashObjet = 0.3; }
          else if (ob) jouerSon('objet', ob.x, ob.y, ob.z);
          break;
        }
        case 'objetRevient': { const ob = A.obj[s.a]; if (ob) { jouerSon('apparition', ob.x, ob.y, ob.z); apparitionVue(ob.x, ob.y, ob.z, COULEURS_OBJETS[ob.t] || [1, 1, 1]); } break; }
        case 'portail': if (s.a !== moi) { jouerSon('portail', s.b, s.c, s.d); eclatPortail(s.b, s.c, s.d); } break;
        case 'saut': if (s.a !== moi && AFF[s.a]) jouerSon(s.b === 2 ? 'double' : 'saut', AFF[s.a].x, AFF[s.a].y, AFF[s.a].z); break;
        case 'porte': { const d = A.portes[s.a]; if (d) jouerSon(s.b ? 'porteOuvre' : 'porteFerme', d.cx, d.cy + 1.3, d.cz); break; }
        case 'equipe': ajouterFil(T('fil.equipe', { nom: nomDe(s.a), e: T('equipe.' + s.b) }), s.a === moi); break;
      }
    }
  }
  function surElimination(e, v, a, type, zone) {
    const moi = JEUX.camp, f = AFF[v];
    const pos = v === moi ? [CORPS.x, CORPS.y, CORPS.z] : f && f.init ? [f.x, f.y, f.z] : null;
    if (pos) { desintegrer(pos[0], pos[1], pos[2], couleurPilote(e, v)); jouerSon('desintegration', pos[0], pos[1], pos[2]); }
    let texte;
    if (a < 0 || a === v) texte = T(type === 9 ? 'fil.vide' : type === 8 ? 'fil.danger' + (zone | 0) : 'fil.seul', { v: nomDe(v) });
    else texte = T(type === 9 ? 'fil.pousse' : type === 8 ? 'fil.dangerPar' + (zone | 0) : type === 2 ? 'fil.boule' : zone === 1 ? 'fil.tete' : 'fil.rayon', { a: nomDe(a), v: nomDe(v) });
    ajouterFil(texte, v === moi || a === moi);
    if (a === moi && v !== moi) {
      marquer(2); jouerSon('elim'); vibrer(40);
      montrerMessage(T('hud.elimine', { v: nomDe(v) }), 1500);
    }
    if (v === moi) {
      PRED.tueur = a; PRED.typeMort = type;
      jouerSon(type === 9 ? 'vide' : 'mort'); vibrer(120);
      HUD.degats = 1;
    }
  }
  // Annonces en grand (avec leur son) : les siennes, et celles de toute la partie (drapeau, zones…).
  function surAnnonce(e, quoi, b, c, d) {
    const moi = JEUX.camp;
    const equipeNom = (i) => T('equipe.' + (i & 1));
    switch (quoi) {
      case 'premier': if (b === moi) annoncer(T('annonce.premier')); else ajouterFil(T('fil.premier', { a: nomDe(b) }), false); break;
      case 'multi': if (b === moi) annoncer(T('annonce.multi' + Math.min(5, c))); break;
      case 'serie': if (b === moi) annoncer(T('annonce.serie', { n: c })); else ajouterFil(T('fil.serie', { a: nomDe(b), n: c }), false); break;
      case 'tete': if (b === moi) annoncer(T('annonce.tete'), '', true); break;
      case 'drapPris': annoncer(b === moi ? T('annonce.drapToi') : T('annonce.drapPris', { a: nomDe(b), e: equipeNom(c) }), '', false, 'drapeau'); break;
      case 'drapLache': annoncer(T('annonce.drapLache', { e: equipeNom(b) }), '', false, 'alerte'); break;
      case 'drapRendu': annoncer(T('annonce.drapRendu', { a: nomDe(b), e: equipeNom(c) }), '', false, 'drapeau'); break;
      case 'drapRentre': annoncer(T('annonce.drapRentre', { e: equipeNom(b) }), '', false, 'drapeau'); break;
      case 'capture': annoncer(T('annonce.capture', { e: equipeNom(c) }), T('annonce.par', { a: nomDe(b) }), false, 'drapeau'); break;
      case 'zone': annoncer(T('annonce.zone', { e: equipeNom(b), z: LETTRES[c] || '' }), '', false, 'zone'); break;
      case 'bonus': if (b !== moi) ajouterFil(T('fil.bonus', { a: nomDe(b), o: T('objet.' + O.OBJETS[c]) }), false); break;
      case 'pret': annoncer(T('annonce.pret')); break;
      case 'debut': annoncer(T('annonce.debut'), '', false, 'go'); break;
      case 'prolongation': annoncer(T('annonce.prolongation'), T('annonce.prolongationAide'), false, 'alerte'); break;
      case 'fin': break;
    }
  }
  const LETTRES = ['A', 'B', 'C', 'D'];
  let annonceFin = 0;
  function annoncer(texte, sous, petit, son) {
    const z = $('annonce');
    vider(z);
    z.appendChild(document.createTextNode(texte));
    if (sous) z.appendChild(creer('small', '', sous));
    z.style.fontSize = petit ? 'clamp(22px, 5vw, 44px)' : '';
    z.classList.remove('pale');
    annonceFin = performance.now() + 1900;
    jouerSon(son || 'annonce');
  }
  let messageFin = 0;
  function montrerMessage(texte, ms) { $('message').textContent = texte; messageFin = performance.now() + (ms || 1800); }

  // --- Interface de jeu ---------------------------------------------------------------------
  const HUD = { cle: '', degats: 0, flashObjet: 0, fil: false, dirDegats: -1, dirFin: 0, decompte: -1 };
  function pointsDe(e, c) { return O.points(e.p[c]); }
  function majInterface(dt, e) {
    const moi = JEUX.camp, p = e.p[moi], maintenant = performance.now();
    // temps
    let temps = '';
    if (e.ph === 0) temps = duree(e.t * TICK);
    else if (e.ph === 1) temps = '';
    else if (e.ph === 2) temps = duree(e.t * TICK);
    else if (e.ph === 3) temps = T('hud.prolongation') + ' ' + duree(e.t * TICK);
    const tE = $('hTemps');
    if (tE.textContent !== temps) tE.textContent = temps;
    // décompte du départ
    if (e.ph === 1) {
      const n = Math.ceil(e.t * TICK);
      if (n !== HUD.decompte && n > 0) { HUD.decompte = n; annoncer(String(n), T('annonce.departAide'), false, 'bip'); }
    } else HUD.decompte = -1;
    // phase
    let phase = '';
    if (e.ph === 0) phase = T('hud.echauffement');
    else if (p.dra >= 0) phase = T('hud.porteur');
    const ph = $('hPhase');
    if (ph.textContent !== phase) ph.textContent = phase;
    montrerEl('bEquipe', e.ph === 0 && e.rg !== O.RG_CPS && JEUX.enLigne && O.robotDEquipe(e, 1 - (e.eq[moi] & 1)) >= 0);
    // scores (refaits seulement s'ils changent)
    const cle = e.sc.join(',') + '|' + pointsDe(e, moi) + '|' + e.rg + '|' + (e.rg === O.RG_ZONE ? e.zn.map((z) => z.e + ':' + Math.round(z.p / 6) + ':' + z.q).join(',') : '') + (e.rg === O.RG_DRAP ? e.dr.map((d) => d.e + ':' + d.c).join(',') : '');
    if (cle !== HUD.cle) { HUD.cle = cle; peindreScores(e); }
    // vie, armure, bonus
    const vie = Math.max(0, p.v), ar = Math.max(0, p.ar);
    const hv = $('hVie'), hvb = hv.querySelector('b');
    if (hvb.textContent !== String(vie)) hvb.textContent = String(vie);
    hv.classList.toggle('bas', vie > 0 && vie <= 30);
    const hab = $('hArmure').querySelector('b');
    if (hab.textContent !== String(ar)) hab.textContent = String(ar);
    const bo = [];
    for (let i = 0; i < 4; i++) if (p.bo[i] > 0) bo.push(i + ':' + Math.ceil(p.bo[i] * TICK));
    if (p.pr > 0) bo.push('p');
    const cb = bo.join(',');
    const hb = $('hBonus');
    if (hb.dataset.cle !== cb) {
      hb.dataset.cle = cb; vider(hb);
      const noms = ['degats', 'bouclier', 'vitesse', 'invisible'];
      for (let i = 0; i < 4; i++) if (p.bo[i] > 0) { const s = creer('span', '', T('bonus.' + noms[i]) + ' ' + Math.ceil(p.bo[i] * TICK)); s.style.color = css(COULEURS_OBJETS[noms[i]]); hb.appendChild(s); }
      if (p.pr > 0) hb.appendChild(creer('span', '', T('bonus.protection')));
    }
    // recharge des deux tirs : arcs autour du viseur (rayon à gauche, boule à droite), vifs pendant la recharge
    arcRecharge('rch1', 0, 1 - borne(PRED.cd1 / (R.rayonRecharge * TICK), 0, 1));
    arcRecharge('rch2', 1, 1 - borne(PRED.cd2 / (R.bouleRecharge * TICK), 0, 1));
    // d'où vient le dernier coup reçu : arc rouge autour du viseur, tourné vers le tireur
    const dd = $('dirDegats'), f = HUD.dirDegats >= 0 ? AFF[HUD.dirDegats] : null;
    if (f && f.init && maintenant < HUD.dirFin && p.v > 0) {
      const dx = f.x - CORPS.x, dz = f.z - CORPS.z, sl = Math.sin(MOI.l), cl = Math.cos(MOI.l);
      dd.style.transform = 'rotate(' + Math.atan2(dx * cl + dz * sl, dx * sl - dz * cl).toFixed(3) + 'rad)';
      dd.style.opacity = Math.min(1, (HUD.dirFin - maintenant) / 350).toFixed(2);
    } else if (dd.style.opacity !== '0') dd.style.opacity = '0';
    // voiles
    HUD.degats = Math.max(0, HUD.degats - dt * 1.6);
    $('voileDegats').style.opacity = String(HUD.degats * 0.85);
    $('voileInvisible').style.opacity = p.bo[O.B_INVISIBLE] > 0 ? '1' : '0';
    if (marqueFin && maintenant > marqueFin) { $('marque').classList.remove('vu'); marqueFin = 0; marqueSerie = 0; }
    if (annonceFin && maintenant > annonceFin) { $('annonce').classList.add('pale'); annonceFin = 0; }
    if (messageFin && maintenant > messageFin) { $('message').textContent = ''; messageFin = 0; }
    // fil des éliminations
    let change = HUD.fil;
    while (FIL.length && FIL[0].fin < maintenant) { FIL.shift(); change = true; }
    if (change) {
      HUD.fil = false;
      const z = $('fil'); vider(z);
      for (const f of FIL) z.appendChild(creer('div', f.moi ? 'moi' : '', f.texte));
    }
    // écran d'élimination
    const mort = p.v <= 0 && e.ph !== 4;
    montrerEl('mort', mort);
    if (mort) {
      $('mortTitre').textContent = T('mort.titre');
      const reste = Math.max(0, p.m * TICK);
      const par = PRED.tueur >= 0 && PRED.tueur !== moi ? T('mort.par', { a: nomDe(PRED.tueur) }) : PRED.typeMort === 9 ? T('mort.vide') : PRED.typeMort === 8 ? T('mort.danger') : '';
      $('mortTexte').textContent = (par ? par + ' · ' : '') + T('mort.retour', { s: reste.toFixed(1) });
    }
    // tableau des scores
    montrerEl('tableau', IU.tableau && e.ph !== 4);
    if (IU.tableau) peindreTableau(e, $('tableau'), false);
  }
  const ARCS = [-1, -1];
  function arcRecharge(id, i, f) {
    const q = Math.round(f * 50);
    if (q === ARCS[i]) return;
    ARCS[i] = q;
    const el = $(id);
    el.style.strokeDashoffset = String(100 - q * 2);
    el.style.opacity = q >= 50 ? '0.22' : '0.9';
  }
  // Scores du haut : équipes, ou son rang et les points du premier (chacun pour soi) ; objectifs.
  function peindreScores(e) {
    const z = $('hScores'), moi = JEUX.camp;
    vider(z);
    if (e.rg === O.RG_CPS) {
      const ordre = e.p.map((_, i) => i).sort((a, b) => pointsDe(e, b) - pointsDe(e, a) || a - b);
      const rang = ordre.indexOf(moi) + 1, chef = ordre[0] === moi ? ordre[1] : ordre[0];
      const s1 = creer('span', 'moi'); s1.appendChild(creer('i', 'pt')).style.background = css(couleurPilote(e, moi));
      s1.appendChild(document.createTextNode(T('hud.rang', { r: rang, n: e.p.length }) + ' · ' + pointsDe(e, moi)));
      z.appendChild(s1);
      if (chef !== undefined) {
        const s2 = creer('span'); s2.appendChild(creer('i', 'pt')).style.background = css(couleurPilote(e, chef));
        s2.appendChild(document.createTextNode((ordre[0] === moi ? T('hud.second') : T('hud.premier')) + ' · ' + pointsDe(e, chef)));
        z.appendChild(s2);
      }
      z.appendChild(creer('span', '', T('hud.limite', { n: e.li })));
    } else {
      for (let i = 0; i < 2; i++) {
        const s = creer('span', (e.eq[moi] & 1) === i ? 'moi' : '');
        s.appendChild(creer('i', 'pt')).style.background = css(EQUIPES[i]);
        s.appendChild(document.createTextNode(String(e.sc[i])));
        z.appendChild(s);
      }
      z.appendChild(creer('span', '', T('hud.limite', { n: e.li })));
    }
    const ob = $('hObjectif');
    vider(ob);
    if (e.rg === O.RG_ZONE) {
      e.zn.forEach((zn, i) => {
        const d = creer('span', 'zoneEtat', LETTRES[i]);
        d.style.borderColor = zn.e >= 0 ? css(EQUIPES[zn.e]) : '#8899b3';
        if (zn.e >= 0) d.style.color = css(EQUIPES[zn.e]);
        if (zn.q >= 0 && zn.p > 0) { const b = creer('b'); b.style.width = Math.round(zn.p / R.zoneCapture * 100) + '%'; b.style.background = css(EQUIPES[zn.q]); d.appendChild(b); }
        ob.appendChild(d);
      });
    } else if (e.rg === O.RG_DRAP) {
      e.dr.forEach((d, i) => {
        const s = creer('span', 'zoneEtat', d.e === 0 ? '⚑' : d.e === 1 ? '➜' : '!');
        s.style.borderColor = css(EQUIPES[i]); s.style.color = css(EQUIPES[i]);
        s.title = T('drap.etat' + d.e);
        ob.appendChild(s);
      });
    }
  }
  // Tableau des scores (en partie : Tab ou ☰ ; au bilan avec les robots révélés).
  function peindreTableau(e, z, bilan) {
    const moi = JEUX.camp;
    const cle = (bilan ? 'b' : 't') + e.p.map((p, i) => i + ':' + O.points(p) + ':' + p.k + ':' + p.d + ':' + e.eq[i] + ':' + e.ctl[i]).join(',');
    if (z.dataset.cle === cle) return;
    z.dataset.cle = cle;
    vider(z);
    const ligne = (i) => {
      const p = e.p[i], d = creer('div', 'fiche' + (i === moi ? ' moi' : ''));
      d.appendChild(creer('span', 'place', ''));
      d.appendChild(creer('i', 'pt')).style.background = css(couleurPilote(e, i));
      const nom = creer('span', 'nom', nomDe(i));
      if (bilan && e.ctl[i] !== 0 && IU.humains.indexOf(i) < 0 && i !== moi) nom.appendChild(creer('span', 'statut', ' · ' + T('bilan.robot')));
      d.appendChild(nom);
      d.appendChild(creer('span', 'num', String(p.k)));
      d.appendChild(creer('span', 'num', String(p.d)));
      d.appendChild(creer('span', 'num', String(O.points(p))));
      return d;
    };
    const tete = () => {
      const d = creer('div', 'fiche tete');
      d.append(creer('span', 'place', ''), creer('span', '', ''), creer('span', '', T('tab.pilote')), creer('span', 'num', T('tab.elims')), creer('span', 'num', T('tab.morts')), creer('span', 'num', T('tab.points')));
      return d;
    };
    const tri = (l) => l.sort((a, b) => O.points(e.p[b]) - O.points(e.p[a]) || e.p[b].dg - e.p[a].dg || a - b);
    if (e.rg === O.RG_CPS) {
      z.appendChild(tete());
      tri(e.p.map((_, i) => i)).forEach((i, r) => { const d = ligne(i); d.firstChild.textContent = String(r + 1); z.appendChild(d); });
    } else {
      for (const eq of [e.eq[moi] & 1, 1 - (e.eq[moi] & 1)]) {
        const t = creer('div', 'equipeTitre', T('equipe.' + eq) + ' · ' + e.sc[eq]);
        t.style.color = css(EQUIPES[eq]);
        z.appendChild(t);
        z.appendChild(tete());
        tri(e.p.map((_, i) => i).filter((i) => (e.eq[i] & 1) === eq)).forEach((i, r) => { const d = ligne(i); d.firstChild.textContent = String(r + 1); z.appendChild(d); });
      }
    }
  }

  // --- Mise à jour d'une image -----------------------------------------------------------------
  function majPartie(dt) {
    const e = etatCourant();
    if (!JEUX.actif || !e) return;
    if (!(IU.pause && partie.mode === 'local')) majPilote(dt, e);
    majAutres(dt, e);
    lireSorties(e);
    majInterface(dt, e);
    for (let i = LUMS.length - 1; i >= 0; i--) { LUMS[i].age += dt; if (LUMS[i].age > LUMS[i].vie) LUMS.splice(i, 1); }
    PRED.flash = Math.max(0, PRED.flash - dt);
    PRED.recul = Math.max(0, PRED.recul - dt * 7);
    PRED.balance += (0 - PRED.balance) * Math.min(1, dt * 8);
    CAM.secousse = Math.max(0, CAM.secousse - dt * 3);
    // champ de vision : coup d'élan (tremplin, portail, double saut) qui s'efface, et ouverture à grande vitesse
    PRED.fov *= Math.exp(-dt * 4.5);
    const vh = Math.hypot(CORPS.vx, CORPS.vz), vise = PRED.vivant ? borne((vh - R.vitesse * 1.1) / (R.vitesse * 1.6), 0, 1) * 8 : 0;
    PRED.fovVitesse += (vise - PRED.fovVitesse) * Math.min(1, dt * 3);
  }

  // --- Dessin --------------------------------------------------------------------------------
  const MARME = new Float32Array(16), MTMP = new Float32Array(16), MROT = new Float32Array(16), PROCHES = [];
  function fovVertical() {
    const asp = innerWidth / Math.max(1, innerHeight);
    return borne(2 * Math.atan(Math.tan(50 * Math.PI / 180) / asp) * 180 / Math.PI, 62, 100);
  }
  function placerCamera(e, t) {
    const p = e.p[JEUX.camp];
    if (p.v > 0 || !PRED.mortA) {
      const bob = CORPS.s ? Math.sin(PRED.marche * 2.2) * 0.035 * borne(Math.hypot(CORPS.vx, CORPS.vz) / R.vitesse, 0, 1) : 0;
      CAM.x = CORPS.x; CAM.y = CORPS.y + R.oeil + bob + PRED.balance; CAM.z = CORPS.z; CAM.l = MOI.l; CAM.t = MOI.t;
    } else {
      // éliminé : la caméra s'élève doucement et se tourne vers celui qui a tiré
      const k = Math.min(1, (performance.now() - PRED.mortA) / 1000);
      CAM.y = CORPS.y + R.oeil + k * 1.2;
      const f = PRED.tueur >= 0 && AFF[PRED.tueur] && AFF[PRED.tueur].init ? AFF[PRED.tueur] : null;
      if (f) { CAM.l += angleCourt(O.lacetDe(f.x - CAM.x, f.z - CAM.z) - CAM.l) * 0.06; CAM.t += (-0.25 - CAM.t) * 0.05; }
    }
    CAM.fov = fovVertical() + PRED.fov + PRED.fovVitesse;
    M.debut({ x: CAM.x, y: CAM.y, z: -CAM.z, lacet: CAM.l, tangage: CAM.t, fov: CAM.fov, temps: t, secousse: CAM.secousse });
  }
  function dessinerPartie(t) {
    const e = etatCourant();
    if (!M || !JEUX.actif || !e || !JEUX.ar) return false;
    placerCamera(e, t);
    const A = JEUX.A, ar = JEUX.ar, moi = JEUX.camp, alpha = partie.alpha(), p0 = e.p[moi];
    dessinerArene(ar, e, t, p0 && p0.v > 0 ? CORPS : null, moi);
    // pilotes
    for (let c = 0; c < e.p.length; c++) {
      if (c === moi) continue;
      const p = e.p[c], f = AFF[c];
      if (p.v <= 0 || !f.init) continue;
      const col = couleurPilote(e, c), m = modelePilote(col);
      let fondu = 1;
      if (p.bo[O.B_INVISIBLE] > 0) fondu = O.ennemis(e, moi, c) ? 0.13 : 0.45;
      let eclat = 0;
      if (p.pr > 0) eclat = 0.35 + 0.25 * Math.sin(t * 20);
      else if (p.bo[O.B_BOUCLIER] > 0) eclat = 0.18 + 0.1 * Math.sin(t * 6);
      // touché par mon rayon (vu tout de suite, sans attendre la simulation) : il s'illumine un instant
      if (f.flash > 0) eclat = Math.max(eclat, 0.65 * f.flash / 0.12);
      const ampli = p.s ? borne(f.vit / R.vitesse, 0, 1) : 0.25;
      const te = p.bo[O.B_DEGATS] > 0 ? 0.35 + 0.25 * Math.sin(t * 9) : 0;
      M.poser(m, f.x, f.y, -f.z, f.l, 1, 1 + te, 1 - te * 0.6, 1 + te * 0.4, eclat, f.marche, ampli, te, fondu);
      if (p.dra >= 0) M.poser(modeleDrapeau(p.dra & 1), f.x - Math.sin(f.l) * 0.25, f.y + 0.3, -(f.z + Math.cos(f.l) * 0.25), f.l, 0.7);
    }
    // boules d'énergie (prolongées dans le tick courant), avec leur traînée et leur lumière
    const BOULES = [];
    for (const b of e.b) {
      const k = alpha * TICK;
      const x = b.x + b.vx * k, y = b.y + b.vy * k, z = b.z + b.vz * k, col = couleurPilote(e, b.c);
      const cl = [Math.min(1, col[0] * 0.6 + 0.4), Math.min(1, col[1] * 0.6 + 0.4), Math.min(1, col[2] * 0.6 + 0.4)];
      M.poser(modeleBoule(col), x, y, -z, t * 4, b.f > 1 ? 1.35 : 1);
      M.particule(x, y, -z, 0, 0, 0, 0.22, 0.26, 0.02, cl[0], cl[1], cl[2], 0.75, 0, 1);
      if (Math.random() < 0.6) M.particule(x + (Math.random() - 0.5) * 0.2, y + (Math.random() - 0.5) * 0.2, -(z + (Math.random() - 0.5) * 0.2), (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0.4, 0.07, 0.01, 1, 1, 1, 0.9, 0, 1);
      BOULES.push([x, y, z, cl, Math.hypot(x - CAM.x, y - CAM.y, z - CAM.z)]);
    }
    BOULES.sort((p, q) => p[4] - q[4]);
    // bonus
    for (let i = 0; i < A.obj.length; i++) {
      const ob = A.obj[i];
      if (e.o[i] > 0) continue;
      if (!e.bn && ob.t !== 'sante' && ob.t !== 'mega' && ob.t !== 'armure') continue;
      M.poser(modeleObjet(ob.t), ob.x, ob.y + 0.85 + Math.sin(t * 2.4 + i) * 0.1, -ob.z, t * 1.6 + i, 1);
    }
    // drapeaux et zones
    if (e.rg === O.RG_DRAP) {
      for (let i = 0; i < e.dr.length; i++) {
        const d = e.dr[i];
        if (d.e === 1) continue;
        M.poser(modeleDrapeau(i), d.x, d.y + (d.e === 2 ? 0 : 0.1), -d.z, t * (d.e === 2 ? 1.5 : 0.2), 1);
      }
    }
    if (e.rg === O.RG_ZONE) {
      for (let i = 0; i < A.zones.length; i++) {
        const Z = A.zones[i], zn = e.zn[i], c = zn.e >= 0 ? EQUIPES[zn.e] : zn.q >= 0 ? EQUIPES[zn.q] : [0.75, 0.8, 0.9];
        const k = zn.e >= 0 ? 1 : 0.55 + 0.45 * Math.sin(t * 5);
        M.poser(modeleZone(), Z.x, Z.y + 0.02, -Z.z, t * 0.3, Z.r, c[0] * k, c[1] * k, c[2] * k, 0, 0, 0, 1);
        ADV_GL.mat.trs(MTMP, Z.x, Z.y, -Z.z, -t * 0.5, Z.r, 1, Z.r);
        // caméra dans la colonne ou tout contre : on ne la dessine pas (un mur de lumière couvrirait l'écran ;
        // le disque au sol marque toujours la zone), et elle s'efface en approchant
        const fondu = borne((Math.hypot(Z.x - CAM.x, Z.z - CAM.z) - Z.r - 1.2) / 2.5, 0, 1);
        if (fondu > 0.05) M.poserMat(modeleColonne(), MTMP, c[0], c[1], c[2], 0, 0, 0, 0.8, fondu);
      }
    }
    // lumières : éclairs passagers d'abord, puis les lampes de l'arène les plus proches
    let n = 0;
    for (let i = LUMS.length - 1; i >= 0 && n < 4; i--, n++) {
      const L = LUMS[i], k = 1 - L.age / L.vie;
      M.lumiere(L.x, L.y, -L.z, L.r * k, L.v * k, L.b * k, L.portee);
    }
    for (let i = 0; i < BOULES.length && n < 4 && BOULES[i][4] < 45; i++, n++) {
      const B = BOULES[i];
      M.lumiere(B[0], B[1], -B[2], B[3][0] * 0.8, B[3][1] * 0.8, B[3][2] * 0.8, 6);
    }
    // (distance calculée une fois par lampe, pas à chaque comparaison du tri)
    PROCHES.length = 0;
    for (const L of ar.lampes) { L.cle = Math.hypot(L.x - CAM.x, L.y - CAM.y, L.z - CAM.z) - L.p; PROCHES.push(L); }
    PROCHES.sort((a, b) => a.cle - b.cle);
    for (let i = 0; i < PROCHES.length && n < 6; i++, n++) { const L = PROCHES[i]; M.lumiere(L.x, L.y, -L.z, L.r, L.v, L.b, L.p); }
    // arme à la première personne
    const p = e.p[moi];
    if (p.v > 0) {
      const vit = borne(Math.hypot(CORPS.vx, CORPS.vz) / R.vitesse, 0, 1) * (CORPS.s ? 1 : 0.3);
      const bx = Math.sin(PRED.marche * 1.1) * 0.012 * vit, by = Math.abs(Math.cos(PRED.marche * 1.1)) * 0.012 * vit;
      const pl = placeArme(), z = pl[2] - PRED.recul * 0.04;
      ADV_GL.mat.translation(MTMP, pl[0] + bx, pl[1] - by + PRED.balance * 0.4, z);
      ADV_GL.mat.rotX(MROT, PRED.recul * 0.1);
      ADV_GL.mat.mul(MARME, MTMP, MROT);
      const te = p.bo[O.B_DEGATS] > 0 ? 0.5 : 0;
      M.vueArme(modeleArme(), MARME, PRED.flash > 0 ? 0.2 : 0, 1 + te, 1 - te * 0.5, 1 + te * 0.3);
      if (PRED.flash > 0) {
        const b = PRED.flashBoule ? ARME.bout2 : ARME.bout1;
        if (PRED.flashBoule) M.eclairArme(pl[0] + b[0] + bx, pl[1] + b[1] - by, z + b[2] + 0.02, 0.16, 1, 0.45, 0.85, 1);
        else M.eclairArme(pl[0] + b[0] + bx, pl[1] + b[1] - by, z + b[2] + 0.02, 0.2, 0.6, 0.95, 1, 1);
      }
    }
    M.fin();
    return true;
  }
