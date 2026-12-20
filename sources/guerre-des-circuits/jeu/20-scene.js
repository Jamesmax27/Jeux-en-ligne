/*
 * 20-scene (Guerre des Circuits) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une carte électronique géante dans le noir : vernis sombre, pistes de cuivre, composants ; chaque cellule
 * prend la couleur de l'équipe qui l'a peinte (18-decor : un seul programme de dessin pour toute la carte).
 * Les drones survolent la carte, leur pinceau lumineux au sol ; les processeurs s'allument à la couleur de
 * leur pirate ; l'éclair de la surtension flotte au-dessus du circuit ; le faisceau du balayage traverse
 * sa bande.
 *
 * Caméra : du côté du départ du joueur, ramené à l'axe de la carte le plus proche (la grille reste droite à
 * l'écran, et « haut » sur la croix suit une rangée de cellules) ; son départ est en bas à droite, loin de la
 * croix des flèches. Elle montre tout le circuit quand il tient assez grand à l'écran ; sinon elle suit le
 * joueur sans tourner, et une flèche au bord de l'écran montre l'éclair hors de vue.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // Côté de la caméra pour la place de départ s : la direction de la place (64 pas), ramenée au quart de
  // tour suivant (sens direct). La place tombe alors en bas à droite de l'écran (bas = u, droite = (uy, −ux)).
  function coteDe(e, s) {
    var d = O.dirPlace(e.np8, s), q = (Math.ceil(d / 16) * 16) & 63, a = q * PI * 2 / 64;
    return [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
  }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 420);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x020507);
    R.scene.fog = new T3.Fog(new T3.Color(0x03090b), 46, 170);
    construire();
    S.taille();
    A.prechauffer(R.scene, R.camera);
    return true;
  };
  S.taille = function () {
    if (!R.renderer) return;
    var l = window.innerWidth || 360, h = window.innerHeight || 640;
    if (R.l === l && R.h === h && R.prFait === R.pr) return;
    R.l = l; R.h = h; R.prFait = R.pr;
    R.renderer.setPixelRatio(R.pr);
    R.renderer.setSize(l, h, false);
    R.camera.aspect = l / h;
    R.camera.updateProjectionMatrix();
    cadre.cle = '';
  };
  // Appareil lent : les étincelles et diodes d'abord, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, carte autour du terrain, lumières ---------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0x9cc8d8, 0x0a1411, 1.35); sc.add(G.hemi);
    G.lune = new T3.DirectionalLight(0xc6ecff, 1.35); G.lune.position.set(-0.45, 1, 0.3); sc.add(G.lune);
    G.contre = new T3.DirectionalLight(0x5fffd0, 0.55); G.contre.position.set(0.6, 0.45, -0.7); sc.add(G.contre);
    G.ciel = A.ciel(0x010306, 0x07211f, 0x010304, 330); sc.add(G.ciel);
    G.env = D.environnement(O.tailleGrille(8) * O.CELL / 2000 + 0.8); sc.add(G.env.groupe);
    G.plateaux = {}; G.cles = []; G.plateau = null;
    G.drones = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.drone(); G.drones.push(p); sc.add(p.g); }
    G.procs = [];
    G.eclairs = [D.eclair(), D.eclair()]; G.eclairs.forEach(function (o) { o.g.visible = false; sc.add(o.g); });
    G.faisceau = D.faisceau(); G.faisceau.g.visible = false; sc.add(G.faisceau.g);
    construireParticules();
    construireOndes();
  }

  // La carte d'un circuit et d'une taille : bâtie une fois, gardée ensuite (trois au plus).
  function choisirPlateau(e) {
    var nom = O.CARTES[e.ca], cle = e.ca + ':' + e.G;
    if (G.plateau) G.plateau.groupe.visible = false;
    if (!G.plateaux[cle]) {
      G.plateaux[cle] = D.plateau(O.plateauDe(e), nom);
      R.scene.add(G.plateaux[cle].groupe);
      G.cles.push(cle);
      while (G.cles.length > 3) { var vieux = G.cles.shift(); R.scene.remove(G.plateaux[vieux].groupe); G.plateaux[vieux].liberer(); delete G.plateaux[vieux]; }
      A.prechauffer();
    }
    G.plateau = G.plateaux[cle]; G.plateau.groupe.visible = true;
    G.plateau.props.effacer();
  }
  function procDe(i) {
    while (G.procs.length <= i) { var o = D.puce(); o.g.visible = false; R.scene.add(o.g); G.procs.push(o); }
    return G.procs[i];
  }

  // --- Particules (étincelles) et ondes au sol ------------------------------------------------------------
  var NP = 260, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.045, 0), D.additif(0xffffff, { opacity: 1 }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.6 + Math.random() * 1.2);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 1.0; p.g = gravite === undefined ? 7 : gravite;
      G.part.setColorAt(i, coul.setHex(couleur));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
  }
  S.emettre = emettre;
  function majParticules(dt) {
    var actif = false;
    for (var i = 0; i < NP; i++) {
      var p = P[i];
      if (p.vie <= 0) continue;
      actif = true;
      p.vie -= dt;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy = -p.vy * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }
  var NO = 10, ONDES = [];
  function construireOndes() {
    var geo = new T3.RingGeometry(0.86, 1, 40);
    for (var i = 0; i < NO; i++) {
      var m = new T3.Mesh(geo, D.additif(0xffffff, { opacity: 0, side: T3.DoubleSide }));
      m.position.y = 0.05; m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 4; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, z, couleur, taille) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, 0.05, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  S.onde = function (x, y, couleur, taille) { onde(x * K, y * K, couleur, taille); };
  function majOndes(dt) {
    ONDES.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / 0.6;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.3 + f * 1.7) * r.max);
      r.m.material.opacity = 0.9 * (1 - f);
    });
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, vp: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 26;                                  // un drone (0,84 m) doit faire au moins 22 pixels de large
  function projeteDans(d, tz, elev, u, pts, bornes) {
    var cam = R.camera;
    cam.position.set(u[0] * (tz + Math.cos(elev) * d), Math.sin(elev) * d, u[1] * (tz + Math.cos(elev) * d));
    cam.lookAt(u[0] * tz, 0, u[1] * tz);
    cam.updateMatrixWorld();
    var ymin = 9, ymax = -9, ok = true;
    for (var k = 0; k < pts.length; k++) {
      v3.set(pts[k][0], pts[k][1], pts[k][2]).project(cam);
      if (v3.x < -bornes.x || v3.x > bornes.x) ok = false;
      if (v3.y < ymin) ymin = v3.y; if (v3.y > ymax) ymax = v3.y;
    }
    if (ymin < bornes.bas || ymax > bornes.haut) ok = false;
    return { ok: ok, ymin: ymin, ymax: ymax };
  }
  // Pixels par mètre au point visé (largeur d'écran).
  function pixelsParMetre(cible, u) {
    var cam = R.camera, px = -u[1], pz = u[0];
    v3.set(cible[0], 0, cible[1]).project(cam); var x0 = v3.x;
    v3.set(cible[0] + px, 0, cible[1] + pz).project(cam);
    return Math.abs(v3.x - x0) * R.l / 2;
  }
  function cadrer(e, u) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = e.HS + ':' + l + ':' + h + ':' + u[0] + ':' + u[1];
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.15 : 1.0;
    // Haut : pastilles des équipes et barre des parts ; bas : rien (la croix est en bas à gauche, le
    // drone du joueur part en bas à droite).
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = e.HS * K + 0.35, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 0.8, j * H]); }
    var tz = 0, d = 30;
    for (var passe = 0; passe < 4; passe++) {
      var lo = 4, hi = 240;
      for (var it = 0; it < 28; it++) { var mi = (lo + hi) / 2; if (projeteDans(mi, tz, elev, u, pts, bornes).ok) hi = mi; else lo = mi; }
      d = hi;
      var r = projeteDans(d, tz, elev, u, pts, bornes);
      var milieu = (bornes.haut + bornes.bas) / 2, ecart = (r.ymin + r.ymax) / 2 - milieu;
      tz -= ecart * d * 0.32;
    }
    projeteDans(d, tz, elev, u, pts, bornes);
    var ppm = pixelsParMetre([u[0] * tz, u[1] * tz], u);
    cadre.suivi = ppm < PPM_MIN;
    if (cadre.suivi) {
      d = d * ppm / PPM_MIN; tz = 0;
      cadre.vu = l / 2 / PPM_MIN;                   // demi-largeur vue (m)
      cadre.vp = h / 2 / (PPM_MIN * Math.sin(elev)); // demi-profondeur vue au sol (m), plus courte en paysage
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tx, tz;
    if (orbite !== undefined) {
      var dd = d * 0.9, hz = Math.cos(el * 0.92) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.92) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur (un spectateur regarde le centre), sans sortir du circuit plus qu'il ne faut.
      var cible = moi >= 0 && e.ac[moi] ? G.drones[moi] : null, fx = cible ? cible.px : 0, fz = cible ? cible.pz : 0;
      // Bornes séparées sur le côté (axe p) et en profondeur (axe u) : un téléphone couché voit loin sur les
      // côtés mais peu en profondeur. En profondeur, on suit au moins autant que sur le côté.
      var px = -u[1], pz = u[0], bord = e.HS * K + 1.2;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      var limL = Math.max(0, bord - cadre.vu * 0.85), limP = Math.max(limL, bord - cadre.vp * 0.85);
      a = borne(a, -limP, limP); b = borne(b, -limL, limL);
      fx = a * u[0] + b * px; fz = a * u[1] + b * pz;
      if (!cadre.pret) { cadre.fx = fx; cadre.fz = fz; cadre.pret = true; }
      var f = Math.min(1, (dt || 0.016) * 4.5);
      cadre.fx += (fx - cadre.fx) * f; cadre.fz += (fz - cadre.fz) * f;
      tx = cadre.fx; tz = cadre.fz;
    } else { tx = u[0] * cadre.tz; tz = u[1] * cadre.tz; cadre.pret = false; }
    cam.position.set(tx + u[0] * Math.cos(el) * d, Math.sin(el) * d, tz + u[1] * Math.cos(el) * d);
    cam.lookAt(tx, 0, tz);
    cadre.cx = tx; cadre.cz = tz;
  }
  // Côté de la caméra (vers le bas de l'écran) pour le joueur moi.
  S.cote = function (e, moi) { return coteDe(e, moi >= 0 && e.sd[moi] >= 0 ? e.sd[moi] : 0); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranDrone = function (e, c) { var p = G.drones[c]; return ecran(p.px, p.corps.position.y + 0.45, p.pz); };
  // Étiquette du pseudo (52-noms) : au-dessus du drone, là où il est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.drones[c];
    if (!p || !p.g.visible) return null;
    return ecran(p.px, p.corps.position.y + 0.62, p.pz);
  };
  S.procVisible = function (e, i) {
    var o = G.procs[i];
    if (!o || !o.g.visible) return false;
    var s = ecran(o.g.position.x, 0.3, o.g.position.z);
    return !!s && s.x > 0 && s.x < R.l && s.y > 0 && s.y < R.h;
  };

  // --- Carte : couleurs des cellules, balayage -----------------------------------------------------------
  var PL = { cle: '' };
  function suivrePlateau(e) {
    var cle = e.ca + ':' + e.G;
    if (cle !== PL.cle) { choisirPlateau(e); PL.cle = cle; cadre.cle = ''; cadre.pret = false; }
  }
  function majCarte(e, alpha, maintenant) {
    var pl = G.plateau; if (!pl) return;
    var u = pl.mat.uniforms, kk = e.k + alpha;
    pl.props.maj(e);
    u.uT.value = maintenant % 1000;
    var fs = G.faisceau;
    if (e.bo < 0 || e.ph !== 1) { u.uBande.value[0] = -1; fs.g.visible = false; return; }
    var passage = e.k >= e.bt, prog = passage ? borne((kk - e.bt + 1) / O.BAL_PASSAGE, 0, 1) : 0;
    var ub = u.uBande.value; ub[0] = e.bo; ub[1] = e.bs; ub[2] = e.bw; ub[3] = e.bd;
    u.uBal.value.set(passage ? 1 : 0, prog);
    // Faisceau 3D : un mur de lumière en travers de la bande, et quatre bornes aux bouts de la bande.
    fs.g.visible = true;
    var c = O.CELL * K, HS = e.HS * K, a0 = e.bs * c - HS, a1 = (e.bs + e.bw) * c - HS, am = (a0 + a1) / 2;
    var pos = e.bd > 0 ? -HS + prog * 2 * HS : HS - prog * 2 * HS, B = HS + 0.42;
    fs.mur.visible = passage && prog < 1;
    fs.mur.scale.set(e.bw * c, 1.7, 1);
    if (e.bo === 0) { fs.mur.rotation.y = PI / 2; fs.mur.position.set(pos, 0.85, am); }
    else { fs.mur.rotation.y = 0; fs.mur.position.set(am, 0.85, pos); }
    var clin = passage ? 1 : Math.sin(maintenant * 19) > 0 ? 1 : 0.25;
    var places = e.bo === 0 ? [[-B, a0], [B, a0], [-B, a1], [B, a1]] : [[a0, -B], [a0, B], [a1, -B], [a1, B]];
    for (var i = 0; i < 4; i++) {
      var b = fs.bornes[i];
      b.position.set(places[i][0], 0, places[i][1]);
      b.lampe.material.color.setHex(passage ? 0xbff8ff : 0xff3344);
      b.halo.material.color.setHex(passage ? 0x9ff0ff : 0xff3344);
      b.halo.material.opacity = 0.8 * clin;
      b.halo.quaternion.copy(R.camera.quaternion);
    }
  }

  // --- Drones ------------------------------------------------------------------------------------------
  function majDrones(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k;
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.drones[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      var couleur = F.couleur(e, c), estMoi = c === moi;
      if (p.couleur !== couleur) {
        p.couleur = couleur;
        p.leds.material.color.setHex(couleur);
        p.lueur.material.color.setHex(couleur);
      }
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      p.px = wx; p.pz = wz;
      // Il regarde là où il veut aller, et penche dans le sens de sa vitesse.
      var cible = p.cap;
      if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * 9);
      var f = Math.min(1, dt * 8), vx = e.vx[c] * 0.02, vz = e.vy[c] * 0.02;   // m/s
      p.inclX += (vz * 0.09 - p.inclX) * f; p.inclZ += (-vx * 0.09 - p.inclZ) * f;
      p.corps.rotation.order = 'XZY';
      p.corps.rotation.set(p.inclX, p.cap, p.inclZ);
      var haut = 0.62 + 0.05 * Math.sin(maintenant * 3 + c * 1.7);
      p.corps.position.y = haut;
      p.g.position.set(wx, 0, wz);
      // Pinceau : le cercle des cellules qu'il peint ; blanc pour le mien.
      var surt = e.ph === 1 && e.su[c] > k, r = (surt ? O.RB_SURT : O.RB) * K;
      p.rayon = p.rayon ? p.rayon + (r - p.rayon) * Math.min(1, dt * 10) : r;
      p.pinceau.scale.setScalar(p.rayon);
      p.pinceau.material.color.setHex(estMoi ? 0xffffff : surt ? 0xbff8ff : couleur);
      p.pinceau.material.opacity = estMoi ? 0.75 + 0.2 * Math.sin(maintenant * 6) : surt ? 0.6 : 0.32;
      p.lueur.scale.setScalar(p.rayon * 2.6);
      p.lueur.material.opacity = surt ? 0.75 : estMoi ? 0.5 : 0.36;
      p.ombre.scale.setScalar(1 - (haut - 0.62) * 0.8);
      // Surtension : des étincelles bleutées jaillissent du drone.
      if (surt && Math.random() < dt * 30) emettre(wx, haut, wz, Math.random() < 0.5 ? 0xbff8ff : couleur, 1, 0.9, 0.35, 4);
    }
    var tex = D.textureHelice();
    tex.rotation = (maintenant * 47) % (PI * 2);
  }

  // --- Processeurs -------------------------------------------------------------------------------------------
  function majProcs(e, alpha, moi, maintenant) {
    var pl = O.plateauDe(e), kk = e.k + alpha, actif = !!(e.fl & O.F_PROC) && e.ph !== O.PH_CHOIX, i, c;
    for (i = 0; i < G.procs.length; i++) G.procs[i].g.visible = false;
    for (i = 0; i < pl.procs.length; i++) {
      var pr = pl.procs[i], o = procDe(i);
      o.g.visible = true;
      o.g.position.set(pr.x * K, 0, pr.y * K);
      var pret = e.k >= (e.xr[i] || 0), proprio = e.xo[i] || 0;
      var col = proprio ? F.couleur(e, proprio - 1) : 0xfff1c8;
      var pouls = 0.5 + 0.5 * Math.sin(maintenant * 4 + i);
      o.coeur.material.color.setHex(col);
      o.halo.material.color.setHex(col);
      o.halo.material.opacity = !actif ? 0.12 : pret ? 0.45 + 0.25 * pouls : 0.28;
      o.colonne.visible = actif && pret;
      o.colonne.material.color.setHex(col);
      o.colonne.material.opacity = 0.22 + 0.12 * pouls;
      // Compte d'une seconde : le drone le plus avancé sur le socle (blanc si c'est moi).
      var mieux = 0, qui = -1;
      if (actif && pret && e.ph === 1) for (c = 0; c < e.nc; c++) { var n = e.xk[i * O.CAMPS + c] || 0; if (n > mieux) { mieux = n; qui = c; } }
      if (qui >= 0) {
        D.partAnneau(o.compte, (mieux + alpha) / O.PROC_TEMPS);
        o.compte.material.color.setHex(qui === moi ? 0xffffff : F.couleur(e, qui));
      } else o.compte.visible = false;
      // Recharge : l'anneau se remplit ; plein et battant quand la puce est prête.
      if (!actif) o.recharge.visible = false;
      else if (!pret) {
        D.partAnneau(o.recharge, 1 - (e.xr[i] - kk) / O.PROC_RECHARGE);
        o.recharge.material.color.setHex(col); o.recharge.material.opacity = 0.7;
      } else {
        D.partAnneau(o.recharge, 1);
        o.recharge.material.color.setHex(0xfff1c8); o.recharge.material.opacity = 0.45 + 0.4 * pouls;
      }
      // La couleur file le long des pistes : une étincelle en tête.
      if (e.xq[i] >= 0 && e.ph === 1) {
        var net = pr.net, z = Math.min(net.length - 1, e.xq[i]), cell = net[z], ci = cell % e.G, cj = (cell - ci) / e.G;
        emettre(((2 * ci - e.G + 1) * O.CELL / 2) * K, 0.15, ((2 * cj - e.G + 1) * O.CELL / 2) * K, F.couleur(e, e.xc[i]), 2, 0.6, 0.4, 3);
      }
    }
  }
  // Piratage (évènement) : onde et gerbe sur la puce, étincelles semées le long de ses pistes.
  S.pirate = function (e, i, couleur) {
    var pl = O.plateauDe(e), pr = pl.procs[i];
    if (!pr) return;
    onde(pr.x * K, pr.y * K, couleur, 1.6);
    emettre(pr.x * K, 0.4, pr.y * K, couleur, 14, 1.4, 0.55, 4);
    var net = pr.net, pas = Math.max(1, Math.floor(net.length / 30));
    for (var z = 0; z < net.length; z += pas) {
      var ci = net[z] % e.G, cj = (net[z] - ci) / e.G;
      emettre(((2 * ci - e.G + 1) * O.CELL / 2) * K, 0.08, ((2 * cj - e.G + 1) * O.CELL / 2) * K, couleur, 1, 0.5, 0.5 + z / net.length * 0.4, 2);
    }
  };

  // --- Surtensions ---------------------------------------------------------------------------------------------
  function majEclairs(e, alpha, maintenant) {
    var kk = e.k + alpha, actif = !!(e.fl & O.F_SURT) && e.ph === 1;
    for (var s = 0; s < G.eclairs.length; s++) {
      var o = G.eclairs[s], vis = actif && s < e.sp.length && !!e.sp[s];
      if (vis && e.sk[s] - kk < 60) vis = Math.sin(maintenant * 16) > -0.3;   // elle va s'éteindre : elle clignote
      o.g.visible = vis;
      if (!vis) continue;
      var y = 0.95 + 0.12 * Math.sin(maintenant * 2.5 + s * 2);
      o.g.position.set(e.sx[s] * K, 0, e.sy[s] * K);
      o.haut.position.y = y;
      o.haut.quaternion.copy(R.camera.quaternion);
      o.eclair.rotation.z = 0.12 * Math.sin(maintenant * 3.1 + s);
      o.halo.position.y = y; o.halo.quaternion.copy(R.camera.quaternion);
      o.halo.material.opacity = 0.65 + 0.25 * Math.sin(maintenant * 9 + s);
      o.sol.scale.setScalar(1 + 0.12 * Math.sin(maintenant * 5 + s));
      if (Math.random() < 0.05) emettre(e.sx[s] * K, y, e.sy[s] * K, 0xbff8ff, 1, 0.5, 0.3, 1);
    }
  }
  S.eclat = function (e, c) {
    var p = G.drones[c];
    onde(p.px, p.pz, 0x8ff4ff, 1.4);
    emettre(p.px, 0.8, p.pz, 0xbff8ff, 16, 1.6, 0.5, 3);
  };

  // --- Flèche vers l'éclair (caméra qui suit, éclair hors de vue) ---------------------------------------------------
  var fleche = null;
  function majFleche(e, moi) {
    if (!fleche) {
      fleche = F.creer('div', 'fleche-eclair');
      fleche.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#bff8ff"/><path d="M33 20 23 11v18z" fill="#8ff4ff"/></svg>';
      var et = document.getElementById('etiquettes'); if (et) et.appendChild(fleche);
    }
    var montrer = false;
    if (cadre.suivi && e.ph === 1 && moi >= 0 && (e.fl & O.F_SURT) && !(e.su[moi] > e.k)) {
      var mieux = -1, dmin = 1e18, me = G.drones[moi];
      for (var s = 0; s < e.sp.length; s++) if (e.sp[s]) { var dx = e.sx[s] * K - me.px, dz = e.sy[s] * K - me.pz, d2 = dx * dx + dz * dz; if (d2 < dmin) { dmin = d2; mieux = s; } }
      if (mieux >= 0) {
        var X = e.sx[mieux] * K, Z = e.sy[mieux] * K, sc = ecran(X, 1, Z), m = 26;
        var dehors = !sc || sc.x < m || sc.x > R.l - m || sc.y < 110 || sc.y > R.h - m;
        if (dehors) {
          v3.set(X, 0, Z).project(R.camera);
          var vx = v3.x, vy = -v3.y; if (v3.z > 1) { vx = -vx; vy = -vy; }
          var l = Math.sqrt(vx * vx + vy * vy) || 1, ux = vx / l, uy = vy / l;
          var cx = R.l / 2, cy = R.h / 2 + 20, ax = (R.l / 2 - 34) / Math.max(0.001, Math.abs(ux)), ay = (R.h / 2 - 90) / Math.max(0.001, Math.abs(uy));
          var t = Math.min(ax, ay);
          fleche.style.transform = 'translate(' + Math.round(cx + ux * t) + 'px,' + Math.round(cy + uy * t) + 'px) translate(-50%,-50%) rotate(' + Math.atan2(uy, ux).toFixed(3) + 'rad)';
          montrer = true;
        }
      }
    }
    if (fleche.style.display !== (montrer ? 'block' : 'none')) fleche.style.display = montrer ? 'block' : 'none';
  }

  function decor(maintenant) {
    if (G.plateau) G.plateau.maj(maintenant);
    G.env.maj(maintenant);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { PL.cle = ''; cadre.cle = ''; cadre.pret = false; if (e) suivrePlateau(e); };
  S.quitter = function () { if (fleche) fleche.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivrePlateau(e);
    majDrones(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majCarte(e, alpha, maintenant);
    majProcs(e, alpha, moi, maintenant);
    majEclairs(e, alpha, maintenant);
    majParticules(dt); majOndes(dt);
    decor(maintenant);
    majFleche(e, moi);
  };

  // --- Menus : un circuit vivant derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.5, graine: 23 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 160; k++) demo.s.avancer([]);
    demo.acc = 0; PL.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (fleche) fleche.style.display = 'none';
    suivrePlateau(e);
    majDrones(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.05;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majCarte(e, alpha, maintenant);
    majProcs(e, alpha, -1, maintenant);
    majEclairs(e, alpha, maintenant);
    majParticules(dt); majOndes(dt);
    decor(maintenant);
  };

  // --- Affiche (window.JEL_AFFICHE) : le drone bleu, en surtension, file vers nous au ras du circuit ; derrière
  // lui, sa large traînée remonte jusqu'à la puce du centre, qu'il vient de pirater (ses pistes sont bleues) ;
  // un drone rouge lui coupe la route, un éclair flotte plus loin, et au fond le faisceau traverse sa bande.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'carrefour', camps: 4, ctl: [3, 3, 3, 3] });
    for (var k = 0; k < O.PREPARATION + 330; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, pl = O.plateauDe(e), GG = e.G, CE = O.CELL, c, i;
    e.ph = 1; e.fl = O.F_PROC | O.F_SURT | O.F_BAL;
    // Peint (w = camp + 1) les cellules dont le centre est à moins de r de (x, y).
    function disque(x, y, r, w) {
      for (var j = 0; j < GG; j++) for (var ii = 0; ii < GG; ii++) {
        var dx = (2 * ii - GG + 1) * CE / 2 - x, dy = (2 * j - GG + 1) * CE / 2 - y, n = j * GG + ii;
        if (dx * dx + dy * dy <= r * r && e.g[n] >= 0) e.g[n] = w;
      }
    }
    function chemin(pts, r0, r1, w) {
      for (var a = 0; a + 1 < pts.length; a++) {
        var x0 = pts[a][0], y0 = pts[a][1], x1 = pts[a + 1][0], y1 = pts[a + 1][1], l = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(l / 150));
        for (var b = 0; b <= n; b++) { var f = (a + b / n) / (pts.length - 1); disque(x0 + (x1 - x0) * b / n, y0 + (y1 - y0) * b / n, r0 + (r1 - r0) * f, w); }
      }
    }
    // Traces : le rouge arrive de la gauche ; le bleu remonte du fond, de plus en plus large (la surtension).
    chemin([[-6000, 4200], [-3400, 2400], [-1100, 600]], 600, 600, 2);
    chemin([[-6000, -5600], [-4400, -4300], [-3200, -2600]], 600, 600, 1);
    chemin([[-3200, -2600], [-1600, -200], [900, 1500]], 1100, 1800, 1);
    // Devant lui, vers nous, le circuit encore nu : le drone s'y détache.
    for (i = 0; i < GG * GG; i++) {
      var ci = i % GG, cj = (i - ci) / GG, ux = (2 * ci - GG + 1) * CE / 2 - 2900, uy = (2 * cj - GG + 1) * CE / 2 - 3900;
      if (e.g[i] > 0 && ux * ux + uy * uy < 3300 * 3300 && (ux - uy) > -2600) e.g[i] = 0;
    }
    // La puce du centre : piratée par le bleu, en recharge ; ses pistes sont bleues.
    var centre = 0, dmin = 1e18;
    for (i = 0; i < pl.procs.length; i++) { var d2 = pl.procs[i].x * pl.procs[i].x + pl.procs[i].y * pl.procs[i].y; if (d2 < dmin) { dmin = d2; centre = i; } }
    pl.procs[centre].net.forEach(function (n) { if (e.g[n] >= 0) e.g[n] = 1; });
    e.xo[centre] = 1; e.xc[centre] = 0; e.xr[centre] = e.k + 130; e.xq[centre] = -1;
    for (i = 0; i < O.CAMPS * pl.procs.length; i++) e.xk[i] = 0;
    // Balayage : au fond, le faisceau a parcouru la moitié de sa bande ; derrière lui, plus aucune couleur.
    e.bo = 0; e.bw = 6; e.bs = 1; e.bd = 1; e.bt = e.k - 12;
    var front = Math.floor(GG * 13 / O.BAL_PASSAGE);
    for (var jj = e.bs; jj < e.bs + e.bw; jj++) for (i = 0; i < front; i++) if (e.g[jj * GG + i] > 0) e.g[jj * GG + i] = 0;
    // Drones : places, caps et inclinaisons posés à la main.
    var pos = [[1700, 2300, 55, 83], [-1100, 600, 81, -58], [4300, -4200, -70, 70], [-4600, -5000, 90, 40]];
    for (c = 0; c < O.CAMPS; c++) {
      e.ac[c] = c < 4 ? 1 : 0;
      if (c >= 4) continue;
      e.px[c] = pos[c][0]; e.py[c] = pos[c][1]; e.dx[c] = pos[c][2]; e.dy[c] = pos[c][3]; e.vx[c] = 0; e.vy[c] = 0;
      e.su[c] = c === 0 ? e.k + 50 : 0;
      var p = G.drones[c];
      p.cap = Math.atan2(pos[c][2], pos[c][3]); p.rayon = 0;
    }
    G.drones[0].inclX = 0.16; G.drones[0].inclZ = -0.12;
    G.drones[1].inclX = -0.1; G.drones[1].inclZ = -0.14;
    // Un éclair flotte derrière la puce, à droite ; l'autre est éteint.
    e.sp[0] = 1; e.sx[0] = -300; e.sy[0] = -2500; e.sk[0] = e.k + 300;
    for (i = 1; i < e.sp.length; i++) e.sp[i] = 0;
    PL.cle = ''; suivrePlateau(e);
    G.plateau.props.effacer();
    for (var t = 0; t < 30; t++) majDrones(e, null, 0, -1, maintenant, 0.05);
    G.drones[0].corps.position.y = 0.8;
    majCarte(e, 0, maintenant); majProcs(e, 0, -1, maintenant);
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 46 : 38; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(2.65, 2.15, 4.05);
    cam.lookAt(-0.7, 0.1, -0.7);
    cam.updateMatrixWorld();
    cadre.cx = 0; cadre.cz = 0;
    majCarte(e, 0, maintenant);
    majEclairs(e, 0, maintenant);
    // Gerbe d'étincelles autour du drone en surtension.
    for (var n = 0; n < 16; n++) { emettre(1.7 + (Math.random() - 0.5) * 0.4, 0.72, 2.3 + (Math.random() - 0.5) * 0.4, n % 3 ? 0xbff8ff : 0x3d8bff, 1, 1.2, 0.9, 2.5); P[(prochaine + NP - 1) % NP].s *= 0.2; }
    majParticules(0.2);
    G.drones[0].pinceau.material.opacity = 0.45;
    decor(maintenant);
  };
})();
