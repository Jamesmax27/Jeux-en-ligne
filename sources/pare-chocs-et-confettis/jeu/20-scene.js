/*
 * 20-scene (Pare-Chocs et Confettis) : la scène 3D (Three.js réduit, bloc fete-three).
 * La piste d'autos tamponneuses d'une fête foraine, la nuit : plancher d'acier, boudins de caoutchouc, grille
 * du plafond où crépitent les perches, guirlandes d'ampoules ; autour, la foule, la grande roue, le manège de
 * chevaux de bois et les chaises volantes (formes dans 18-decor, outils dans 15-atelier). Chaque auto porte la
 * couleur de sa place ; son canon à confettis sort quand elle a des tirs.
 *
 * Caméra : du côté du départ du joueur (son départ est en bas de l'écran), en plongée, sans jamais tourner.
 * Elle montre toute la piste quand elle tient assez grand à l'écran ; sinon (grande piste sur un téléphone
 * tenu droit), elle suit le joueur, et une flèche au bord de l'écran montre le bonus le plus proche.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut. Cap de la simulation : 1 024 pas par tour, 0 = vers +x.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3(), q4 = new T3.Quaternion();

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  // Angle (radians) du cap fin de la simulation, et l'angle de rotation.y qui tourne +z vers ce cap.
  function angleCap(h) { return h * PI * 2 / 1024; }
  function rotY(a) { return Math.atan2(Math.cos(a), Math.sin(a)); }

  // Direction (sur la piste) de la place de départ s : la caméra de ce joueur est de ce côté.
  function dirPlace(e, s) { var a = O.dirPlace(e.np8, s) * PI * 2 / 64; return [Math.cos(a), Math.sin(a)]; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 460);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x0b0820);
    R.scene.fog = new T3.Fog(new T3.Color(0x1d1236), 34, 170);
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
  // Appareil lent : la foule et les manèges d'abord (A.baisser), les ombres au prochain moment calme, puis
  // la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, fête foraine, lumières -------------------------------------------------------
  var G = S.G = {};
  var NQ = 32;
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xb8b0ff, 0x4a2a20, 1.45); sc.add(G.hemi);
    // Les projecteurs du plafond (ils portent les ombres), puis deux lumières de couleur des manèges.
    G.plafond = new T3.DirectionalLight(0xfff2dc, 1.75); G.plafond.position.set(0.3, 1, 0.45); sc.add(G.plafond);
    A.soleil(G.plafond, 12);
    G.rose = new T3.DirectionalLight(0xff7ad8, 0.55); G.rose.position.set(-0.7, 0.5, 0.4); sc.add(G.rose);
    G.bleu = new T3.DirectionalLight(0x6ad8ff, 0.45); G.bleu.position.set(0.6, 0.45, -0.7); sc.add(G.bleu);
    G.ciel = A.ciel(0x060420, 0x3a1a52, 0x140a1c, 340); sc.add(G.ciel);
    G.foire = D.foire(); sc.add(G.foire.groupe);
    G.pistes = {}; G.piste = null;
    G.autos = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.auto(); G.autos.push(p); sc.add(p.g); }
    G.boules = []; for (var i = 0; i < NQ; i++) { var b = D.boule(); G.boules.push(b); sc.add(b.g); }
    G.bonus = []; for (i = 0; i < 8; i++) { var bo = D.bonus(); G.bonus.push(bo); sc.add(bo.g); }
    construireConfettis();
    construireEtincelles();
    construireOndes();
  }

  // La piste (plancher, bords, obstacles, plafond) d'une carte et d'une taille : bâtie une fois, gardée ensuite.
  function choisirPiste(e) {
    var nom = O.CARTES[e.ca], cle = e.ca + ':' + e.HS;
    if (G.piste) G.piste.groupe.visible = false;
    if (!G.pistes[cle]) { G.pistes[cle] = D.piste(e, nom); R.scene.add(G.pistes[cle].groupe); A.prechauffer(); }
    G.piste = G.pistes[cle]; G.piste.groupe.visible = true;
  }

  // --- Confettis (petits papiers qui volent et tombent en tournoyant) ----------------------------------
  var NC = 460, C = [];
  function construireConfettis() {
    G.conf = new T3.InstancedMesh(new T3.PlaneGeometry(0.1, 0.06), new T3.MeshBasicMaterial({ color: 0xffffff, side: T3.DoubleSide }), NC);
    G.conf.frustumCulled = false;
    for (var i = 0; i < NC; i++) { C.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.conf.setMatrixAt(i, tmp.matrix); G.conf.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.conf);
  }
  var prochainC = 0;
  // n confettis lancés de (x, y, z) ; dx, dz : direction privilégiée (0, 0 : en gerbe tout autour).
  function confettis(x, y, z, n, force, dx, dz, duree) {
    for (var k = 0; k < n; k++) {
      var i = prochainC, p = C[i]; prochainC = (prochainC + 1) % NC;
      var a = Math.random() * PI * 2, v = force * (0.3 + Math.random() * 0.9);
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * v + (dx || 0) * force * (0.6 + Math.random()); p.vz = Math.sin(a) * v + (dz || 0) * force * (0.6 + Math.random());
      p.vy = force * (0.5 + Math.random() * 1.3);
      p.vie = p.max = (duree || 1.6) * (0.6 + Math.random() * 0.7); p.s = 0.7 + Math.random() * 0.9;
      p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.wx = 4 + Math.random() * 9; p.wy = 3 + Math.random() * 7;
      G.conf.setColorAt(i, coul.setHex(D.CONFETTIS[Math.floor(Math.random() * D.CONFETTIS.length)]));
    }
    if (G.conf.instanceColor) G.conf.instanceColor.needsUpdate = true;
  }
  S.confettis = function (x, y, n, force, dx, dy, duree, h) { confettis(x * K, h || 0.7, y * K, n, force, dx || 0, dy || 0, duree); };
  function majConfettis(dt) {
    var actif = false;
    for (var i = 0; i < NC; i++) {
      var p = C[i];
      if (p.vie <= 0) continue;
      actif = true;
      p.vie -= dt;
      // Le papier freine dans l'air et tombe doucement en tournoyant.
      var fr = Math.max(0, 1 - dt * 2.4);
      p.vx *= fr; p.vz *= fr; p.vy = p.vy * Math.max(0, 1 - dt * 1.6) - 6 * dt;
      if (p.vy < -1.4) p.vy = -1.4;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vx = 0; p.vz = 0; p.vy = 0; p.wx = 0; p.wy = 0; }
      p.rx += p.wx * dt; p.ry += p.wy * dt;
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.25)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.rx, p.ry, p.rx * 0.5); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.conf.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.conf.instanceMatrix.needsUpdate = true;
  }

  // --- Étincelles (perches contre la grille, chocs) ----------------------------------------------------
  var NE = 160, E = [];
  function construireEtincelles() {
    G.etin = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.035, 0), D.additif(0xffffff, { opacity: 1 }), NE);
    G.etin.frustumCulled = false;
    for (var i = 0; i < NE; i++) { E.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.etin.setMatrixAt(i, tmp.matrix); G.etin.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.etin);
    // Éclair bleuté au point de contact (quelques plaques qui regardent la caméra).
    G.eclairs = [];
    var geo = new T3.PlaneGeometry(0.7, 0.7);
    for (i = 0; i < 6; i++) { var m = maille(geo, D.additif(0xbfe4ff, { map: A.halo(), opacity: 0 })); m.visible = false; R.scene.add(m); G.eclairs.push({ m: m, t: 9 }); }
  }
  var prochainE = 0, prochainEclair = 0;
  function etincelles(x, y, z, couleur, n, force, duree) {
    for (var k = 0; k < n; k++) {
      var i = prochainE, p = E[i]; prochainE = (prochainE + 1) % NE;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (Math.random() * 0.8 - 0.3);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 0.9;
      G.etin.setColorAt(i, coul.setHex(couleur));
    }
    if (G.etin.instanceColor) G.etin.instanceColor.needsUpdate = true;
  }
  function eclair(x, y, z) {
    var c = G.eclairs[prochainEclair]; prochainEclair = (prochainEclair + 1) % G.eclairs.length;
    c.m.position.set(x, y, z); c.t = 0; c.m.visible = true;
  }
  S.etincelles = function (x, y, couleur, n, force, duree, h) { etincelles(x * K, h || 0.5, y * K, couleur, n, force, duree); };
  function majEtincelles(dt) {
    var actif = false;
    for (var i = 0; i < NE; i++) {
      var p = E[i];
      if (p.vie <= 0) continue;
      actif = true;
      p.vie -= dt; p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy = -p.vy * 0.3; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.5)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.etin.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.etin.instanceMatrix.needsUpdate = true;
    G.eclairs.forEach(function (c) {
      if (!c.m.visible) return;
      c.t += dt;
      if (c.t > 0.14) { c.m.visible = false; return; }
      c.m.quaternion.copy(R.camera.quaternion);
      c.m.material.opacity = 0.9 * (1 - c.t / 0.14);
      c.m.scale.setScalar(0.6 + Math.random() * 0.8);
    });
  }

  // --- Ondes au sol ------------------------------------------------------------------------------------
  var NO = 10, ONDES = [];
  function construireOndes() {
    var geo = new T3.RingGeometry(0.86, 1, 40);
    for (var i = 0; i < NO; i++) {
      var m = maille(geo, D.additif(0xffffff, { opacity: 0 }), 0, 0.03, 0);
      m.rotation.x = -PI / 2; m.visible = false; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, z, couleur, taille) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, 0.03, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  S.onde = function (x, y, couleur, taille) { onde(x * K, y * K, couleur, taille); };
  function majOndes(dt) {
    ONDES.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / 0.55;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.3 + f * 1.6) * r.max);
      r.m.material.opacity = 0.9 * (1 - f);
    });
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 28;                                  // une auto doit faire au moins 36 pixels de large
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
    var cle = e.HS + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.12 : 0.98;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = e.HS * K + 0.4, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 0.9, j * H]); }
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
      cadre.vu = l / 2 / PPM_MIN;
      cadre.vp = h / 2 / (PPM_MIN * Math.sin(elev));
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tx, tz;
    if (orbite !== undefined) {
      var dd = d * 0.92, hz = Math.cos(el * 0.82) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.82) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur (un spectateur suit le centre de la piste), sans trop sortir de la piste.
      var cible = moi >= 0 && e.ac[moi] ? G.autos[moi] : null, fx = 0, fz = 0;
      if (cible) { fx = cible.px; fz = cible.pz; }
      var px = -u[1], pz = u[0], bord = e.HS * K + 1.4;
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
    if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  // Côté de la caméra (vers le bas de l'écran) pour le joueur moi.
  S.cote = function (e, moi) { return dirPlace(e, moi >= 0 && e.sd[moi] >= 0 ? e.sd[moi] : 0); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranAuto = function (e, c) { var p = G.autos[c]; return ecran(p.px, 1.75, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Étiquette du pseudo (52-noms) : au-dessus du pilote, là où l'auto est dessinée.
  S.positionEcran = function (e, c) {
    var p = G.autos[c];
    if (!p || !p.g.visible) return null;
    return ecran(p.px, 2.05, p.pz);
  };
  // Coup de canon : l'auto recule un peu, et le canon tressaute.
  S.recul = function (c) { var p = G.autos[c]; if (p) p.recul = 1; };
  S.choc = function (c, f) { var p = G.autos[c]; if (p) p.choc = Math.max(p.choc || 0, f); };

  // --- Autos -------------------------------------------------------------------------------------------
  var POINTE = -0.43 * D.ECHELLE;                  // la perche est derrière le pilote
  function majAutos(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres(), HC = D.HAUT_PLAFOND;
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.autos[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var x = e.px[c], y = e.py[c], h = e.hd[c];
      var meme = prec && prec.px && prec.man === e.man && prec.ph === e.ph;
      if (meme) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
        var dh = ((h - prec.hd[c]) % 1024 + 1536) % 1024 - 512;
        h = prec.hd[c] + dh * alpha;
      }
      var wx = x * K, wz = y * K;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 8);
      var a = angleCap(h);
      p.cap = rotY(a);
      p.dir.rotation.y = p.cap;
      var tourne = k < e.ko[c], protege = !tourne && k < e.pr[c], bouclier = e.bc[c] > 0;
      // Secousses : le recul du canon, les chocs (la caisse penche et rebondit sur ses ressorts).
      p.recul = Math.max(0, (p.recul || 0) - dt * 5);
      p.choc = Math.max(0, (p.choc || 0) - dt * 3);
      var rebond = Math.sin(maintenant * 26) * 0.05 * p.choc;
      p.tourne.rotation.x = -0.1 * p.recul + rebond;
      p.tourne.rotation.z = Math.sin(maintenant * 21 + c) * 0.04 * p.choc;
      p.tourne.position.z = -0.08 * p.recul;
      p.tourne.position.y = Math.abs(rebond) * 0.4 + Math.sin(maintenant * 7 + c * 1.3) * 0.006 * Math.min(1, p.vitesse);
      // Le pilote se balance ; tête qui tourne quand il est en tourbillon.
      p.tete.rotation.z = tourne ? Math.sin(maintenant * 14 + c) * 0.35 : Math.sin(maintenant * 2 + c) * 0.05;
      p.tete.rotation.y = tourne ? Math.sin(maintenant * 9) * 0.5 : 0;
      p.echarpe.rotation.x = 0.35 + Math.min(1, p.vitesse / 3) * 0.6 + Math.sin(maintenant * 13 + c) * 0.12;
      p.echarpe.rotation.y = Math.sin(maintenant * 6 + c) * 0.15;
      // Canon : il sort (et rentre) en un instant ; une pastille allumée par tir restant.
      var arme = e.mu[c] > 0 && !tourne;
      p.sortie += ((arme ? 1 : 0) - p.sortie) * Math.min(1, dt * 12);
      p.canon.visible = p.sortie > 0.03;
      if (p.canon.visible) {
        p.canon.scale.setScalar(0.3 + 0.7 * p.sortie);
        p.corpsCanon.position.z = -0.1 * p.recul;
        for (var t = 0; t < 3; t++) p.pastilles[t].visible = t < e.mu[c];
      }
      // Tourbillon de confettis autour de l'auto touchée.
      p.tourbillon.visible = tourne;
      if (tourne) {
        var q = borne((e.ko[c] - kk) / O.TOURNIS, 0, 1);
        p.tourbillon.rotation.y += dt * 9;
        p.tourbillon.position.set(wx, 0.55 + (1 - q) * 0.2, wz);
        p.tourbillon.scale.setScalar(0.8 + 0.5 * Math.sin(q * PI));
        if (Math.random() < dt * 30) confettis(wx, 1.0, wz, 1, 1.2, 0, 0, 1.0);
      }
      // Protection après un tourbillon : un voile clair qui clignote.
      p.voile.visible = protege;
      if (protege) p.voile.material.opacity = Math.sin(maintenant * 18) > 0 ? 0.2 : 0.07;
      // Bouclier : une bulle qui ondule ; elle clignote quand il va finir.
      p.bouclier.visible = bouclier;
      if (bouclier) {
        var reste = e.bc[c] - kk, fin = reste < 50 && Math.sin(maintenant * 20) < 0;
        p.bulle.material.opacity = fin ? 0.06 : 0.16 + 0.06 * Math.sin(maintenant * 6);
        p.cercleBulle.rotation.z = maintenant * 2;
        p.cercleBulle.rotation.x = PI / 2 + Math.sin(maintenant * 1.7) * 0.4;
        p.bouclier.scale.setScalar(1 + 0.04 * Math.sin(maintenant * 9));
      }
      var estMoi = c === moi;
      p.anneau.visible = true;
      p.anneau.scale.setScalar(estMoi ? 1.06 + 0.07 * Math.sin(maintenant * 5) : 0.9);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.anneau.material.opacity = estMoi ? 0.95 : 0.6;
      p.lueur.material.opacity = estMoi ? 0.5 : 0.32;
      p.ombre.visible = sansOmbres;
      p.g.position.set(wx, 0, wz);
      // La perche frotte sur la grille : étincelles et petits éclairs au sommet.
      if (e.ph === 1 && Math.random() < dt * (1.2 + Math.min(3, p.vitesse))) {
        var sx = wx + Math.sin(p.cap) * POINTE, sz = wz + Math.cos(p.cap) * POINTE;
        etincelles(sx, HC - 0.02, sz, Math.random() < 0.5 ? 0xbfe4ff : 0xfff6c8, 2 + Math.floor(Math.random() * 3), 1.4, 0.35);
        if (Math.random() < 0.35) eclair(sx, HC - 0.05, sz);
      }
    }
  }

  // --- Boules de confettis en vol ------------------------------------------------------------------------
  var tirs = [];
  function majBoules(e, prec, alpha, maintenant, dt) {
    var vus = 0, b, i;
    for (i = 0; i < NQ; i++) G.boules[i].vu = false;
    if (e.ph === 1 || e.ph === 2) {
      for (i = 0; i < e.qi.length; i++) {
        var id = e.qi[i], B = G.boules[id % NQ];
        B.vu = true; vus++;
        var x = (e.qx[i] + e.qvx[i] * alpha) * K, z = (e.qy[i] + e.qvy[i] * alpha) * K;
        var nouveau = B.id !== id;
        B.id = id;
        B.g.visible = true;
        B.g.position.set(x, 0.66, z);
        B.g.rotation.y = Math.atan2(e.qvx[i], e.qvy[i]);
        B.coeur.rotation.set(maintenant * 9 + id, maintenant * 7, 0);
        B.halo.quaternion.copy(R.camera.quaternion);
        B.halo.quaternion.premultiply(q4.copy(B.g.quaternion).invert());
        B.trace.position.set(0, -0.2, -0.75);
        B.trace.material.opacity = nouveau ? 0.2 : 0.45;
        // Une traînée de papiers derrière la boule.
        if (Math.random() < dt * 40) confettis(x, 0.66, z, 1, 0.5, -e.qvx[i] / 420, -e.qvy[i] / 420, 0.9);
      }
    }
    for (i = 0; i < NQ; i++) { b = G.boules[i]; if (!b.vu) { b.g.visible = false; b.id = -1; } }
    return vus;
  }

  // --- Bonus ---------------------------------------------------------------------------------------------
  function majBonus(e, alpha, maintenant) {
    var k = e.k, kk = k + alpha;
    for (var s = 0; s < 8; s++) {
      var B = G.bonus[s], sorte = e.bk[s];
      var vis = (e.ph === 1 || e.ph === 2) && sorte > 0;
      B.g.visible = vis;
      if (!vis) continue;
      B.g.position.set(e.bp[2 * s] * K, 0, e.bp[2 * s + 1] * K);
      var annonce = kk < e.ba[s], f = annonce ? borne(1 - (e.ba[s] - kk) / O.ANNONCE, 0, 1) : 1;
      var canon = sorte === O.BONUS_CANON, teinte = canon ? 0xffd27a : 0x8ff6ff;
      B.canon.visible = canon; B.bouclier.visible = !canon;
      B.faisceau.visible = annonce || kk < e.ba[s] + 8;
      B.faisceau.material.opacity = annonce ? 0.25 + 0.3 * f : 0.5 * (1 - (kk - e.ba[s]) / 8);
      B.faisceau.material.color.setHex(teinte);
      B.disque.material.color.setHex(teinte); B.cercle.material.color.setHex(teinte); B.halo.material.color.setHex(canon ? 0xffe0a0 : 0xa8fbff);
      // Il s'éteint bientôt : il clignote.
      var fin = e.bv[s] - kk < 60 && Math.sin(maintenant * 22) < 0;
      var pulse = 0.8 + 0.2 * Math.sin(maintenant * 5 + s);
      B.disque.material.opacity = (annonce ? 0.25 * f : 0.55 * pulse) * (fin ? 0.3 : 1);
      B.cercle.material.opacity = annonce ? (Math.sin(maintenant * 24) > 0 ? 0.9 : 0.25) : 0.85 * pulse;
      B.cercle.scale.setScalar(annonce ? 1 + (1 - f) * 1.4 : 1 + 0.05 * Math.sin(maintenant * 6));
      B.objet.visible = !fin || annonce;
      B.objet.scale.setScalar(annonce ? 0.2 + 0.6 * f : 1);
      B.objet.position.y = 0.8 + Math.sin(maintenant * 2.6 + s) * 0.12;
      B.objet.rotation.y = maintenant * 1.8 + s;
      B.canon.rotation.x = -0.35;
      B.anneauB.rotation.x = PI / 2 + Math.sin(maintenant * 1.3 + s) * 0.6;
      B.coeurB.rotation.set(maintenant * 2, maintenant * 1.5, 0);
      B.halo.quaternion.copy(R.camera.quaternion);
      B.halo.quaternion.premultiply(q4.copy(B.objet.quaternion).invert());
      B.halo.material.opacity = 0.45 + 0.2 * Math.sin(maintenant * 7 + s);
    }
  }
  // Un bonus vient d'être pris (s : place) : gerbe à sa place.
  S.bonusPris = function (e, s, sorte) {
    var x = e.bp[2 * s] * K, z = e.bp[2 * s + 1] * K;
    onde(x, z, sorte === O.BONUS_CANON ? 0xffd27a : 0x8ff6ff, 1.3);
    if (sorte === O.BONUS_CANON) confettis(x, 0.9, z, 22, 2.2, 0, 0, 1.3);
    else etincelles(x, 0.9, z, 0xbffcff, 16, 2.2, 0.5);
  };

  // --- Flèche vers le bonus le plus proche (caméra qui suit, bonus hors de vue) ------------------------------
  var fleche = null;
  function majFleche(e, moi) {
    if (!fleche) {
      fleche = F.creer('div', 'fleche-bonus');
      fleche.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#ffd27a"/><path d="M33 20 23 11v18z" fill="#fff4c8"/></svg>';
      var et = document.getElementById('etiquettes'); if (et) et.appendChild(fleche);
    }
    var montrer = false;
    if (cadre.suivi && e.ph === 1 && moi >= 0 && e.ac[moi] && !e.mu[moi] && !e.bc[moi]) {
      var meilleur = -1, md = 0;
      for (var s = 0; s < 8; s++) {
        if (!e.bk[s]) continue;
        var dx = e.bp[2 * s] - e.px[moi], dy = e.bp[2 * s + 1] - e.py[moi], d2 = dx * dx + dy * dy;
        if (meilleur < 0 || d2 < md) { meilleur = s; md = d2; }
      }
      if (meilleur >= 0) {
        var bx = e.bp[2 * meilleur] * K, bz = e.bp[2 * meilleur + 1] * K, sc = ecran(bx, 0.8, bz), m = 26;
        var dehors = !sc || sc.x < m || sc.x > R.l - m || sc.y < 110 || sc.y > R.h - m;
        if (dehors) {
          v3.set(bx, 0, bz).project(R.camera);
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

  // Bouton Tirer : grisé sans canon (ou pendant la recharge, un tourbillon, hors de la manche) ; trois
  // pastilles montrent les tirs qui restent.
  var bouton = null, pastilles = null, dernierN = -1;
  function majBouton(e, moi) {
    var b = bouton || (bouton = document.getElementById('act-tirer'));
    if (!b) return;
    if (!pastilles) {
      pastilles = F.creer('span', 'munitions');
      pastilles.innerHTML = '<i></i><i></i><i></i>';
      b.appendChild(pastilles);
    }
    var k = e.k + 1, n = moi >= 0 && e.ph === 1 ? e.mu[moi] : 0;
    var attente = moi < 0 || e.ph !== 1 || !O.peutTirer(e, moi, k);
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
    var vide = n <= 0;
    if (b.classList.contains('vide') !== vide) b.classList.toggle('vide', vide);
    if (n !== dernierN) { dernierN = n; pastilles.className = 'munitions n' + Math.max(0, Math.min(3, n)); }
  }

  // --- Piste de la manche ------------------------------------------------------------------------------------
  var PT = { cle: '' };
  function suivrePiste(e) {
    var cle = e.ca + ':' + e.HS;
    if (cle !== PT.cle) { PT.cle = cle; choisirPiste(e); cadre.cle = ''; cadre.pret = false; }
  }
  function decor(e, maintenant, dt) {
    if (G.piste) {
      G.piste.maj(maintenant);
      // Les poteaux crépitent au plafond de temps en temps.
      var l = G.piste.etincelles;
      if (l.length && Math.random() < dt * 2.5) {
        var p = l[Math.floor(Math.random() * l.length)];
        etincelles(p[0], p[1] - 0.05, p[2], 0xbfe4ff, 4, 1.6, 0.4);
        eclair(p[0], p[1] - 0.05, p[2]);
      }
    }
    G.foire.maj(maintenant, dt);
  }
  S.acclamer = function (f, s, couleur) { if (G.foire) G.foire.foule.acclamer(f, s, couleur); };

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { PT.cle = ''; cadre.cle = ''; cadre.pret = false; dernierN = -1; if (e) suivrePiste(e); };
  S.quitter = function () { if (fleche) fleche.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivrePiste(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majAutos(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majBoules(e, prec, alpha, maintenant, dt);
    majBonus(e, alpha, maintenant);
    majConfettis(dt); majEtincelles(dt); majOndes(dt);
    decor(e, maintenant, dt);
    majBouton(e, moi);
    majFleche(e, moi);
  };

  // --- Menus : une piste vivante derrière les écrans (quatre robots jouent) ------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 80; k++) demo.s.avancer([]);
    demo.acc = 0; PT.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) {
      demo.acc -= tickS; demo.s.avancer([]);
      // Les évènements de la démo : confettis et étincelles (sans son).
      var e0 = demo.s.etat;
      for (var i = 0; i < e0.ev.length; i++) {
        var ev = e0.ev[i];
        if (ev[1] !== e0.k) continue;
        if (ev[2] === O.EV.TOUCHE) confettis(e0.px[ev[3]] * K, 0.9, e0.py[ev[3]] * K, 26, 2.4, 0, 0, 1.6);
        else if (ev[2] === O.EV.PRIS) S.bonusPris(e0, ev[5], ev[4]);
        else if (ev[2] === O.EV.TIR) S.recul(ev[3]);
      }
    }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (fleche) fleche.style.display = 'none';
    suivrePiste(e);
    majAutos(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majBoules(e, demo.s.prec, alpha, maintenant, dt);
    majBonus(e, alpha, maintenant);
    majConfettis(dt); majEtincelles(dt); majOndes(dt);
    decor(e, maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : mon auto au premier plan tire une boule de confettis sur une auto
  // rouge, qui tourbillonne déjà dans un nuage de papiers ; une troisième fonce, bouclier allumé ; derrière,
  // les ampoules de la piste, la foule et la grande roue.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'piste', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 40; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    PT.cle = ''; suivrePiste(e);
    // Places (m) et caps (pas de 1 024) choisis dans le champ de la caméra.
    var pos = [[-1.2, 4.2], [-0.2, -0.6], [2.6, 1.4], [-4.2, -2.4]];
    var caps = [780, 320, 560, 900];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.hd[c] = caps[c];
      e.vx[c] = 0; e.vy[c] = 0; e.ko[c] = 0; e.pr[c] = 0; e.bc[c] = 0; e.mu[c] = 0;
    }
    e.mu[0] = 2; e.st[0] = 1;
    e.ko[1] = e.k + 30; e.bc[2] = e.k + 100; e.mu[3] = 3;
    // Une boule en vol entre mon canon et l'auto rouge.
    e.qi = [7]; e.qx = [-0.75 * 1000]; e.qy = [1.9 * 1000]; e.qvx = [90]; e.qvy = [-410]; e.qo = [0]; e.q0 = [e.k];
    for (k = 0; k < 8; k++) e.bk[k] = 0;
    e.bk[1] = O.BONUS_CANON; e.ba[1] = e.k - 50; e.bv[1] = e.k + 200;
    e.bk[4] = O.BONUS_BOUCLIER; e.ba[4] = e.k - 50; e.bv[4] = e.k + 200;
    for (c = 0; c < O.CAMPS; c++) { var p = G.autos[c]; p.px = e.px[c] * K; p.pz = e.py[c] * K; p.vitesse = 2; p.sortie = 1; }
    majAutos(e, null, 0, -1, maintenant, 0.016);
    G.autos[0].recul = 0.7;
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(-2.4, 3.1, 8.6);
    cam.lookAt(0.3, 0.5, 0.4);
    cadre.cx = 0; cadre.cz = 1;
    majAutos(e, null, 0, -1, maintenant, 0.016);
    majBoules(e, null, 0, maintenant, 0.016);
    majBonus(e, 0, maintenant);
    // Nuage de confettis figé autour de l'auto qui tourbillonne, et la gerbe du canon.
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 160; n++) {
      var q = C[n], a = hasard() * PI * 2, r = 0.3 + hasard() * 1.5, autour = n < 110;
      if (autour) { q.x = -0.2 + Math.cos(a) * r; q.z = -0.6 + Math.sin(a) * r * 0.8; q.y = 0.3 + hasard() * 2.0; }
      else { var f = hasard(); q.x = -1.05 + f * 0.5 + (hasard() - 0.5) * 0.5; q.z = 3.4 - f * 1.6 + (hasard() - 0.5) * 0.5; q.y = 0.6 + (hasard() - 0.3) * 0.5; }
      q.vx = q.vy = q.vz = 0; q.wx = q.wy = 0; q.rx = hasard() * 6; q.ry = hasard() * 6; q.vie = q.max = 30; q.s = 1.2 + hasard() * 1.0;
      G.conf.setColorAt(n, coul.setHex(D.CONFETTIS[n % D.CONFETTIS.length]));
    }
    if (G.conf.instanceColor) G.conf.instanceColor.needsUpdate = true;
    majConfettis(0.0001);
    for (n = 0; n < 30; n++) { etincelles(G.autos[n % 4].px + Math.sin(G.autos[n % 4].cap) * POINTE, D.HAUT_PLAFOND - 0.1, G.autos[n % 4].pz + Math.cos(G.autos[n % 4].cap) * POINTE, 0xbfe4ff, 1, 1.4, 30); }
    majEtincelles(0.05);
    decor(e, maintenant, 0.016);
    R.scene.fog.near = 30; R.scene.fog.far = 160;
  };
})();
