/*
 * 20-scene (Cristaux à la Chaîne) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une mine de cristaux, la nuit, sous terre : galeries creusées dans la roche, cristaux géants qui brillent dans
 * les parois, étais et lampes, rails en tranchée où roulent les wagonnets (formes dans 18-decor, outils dans
 * 15-atelier). Les mineurs portent la couleur de leur équipe sur le casque, les bretelles et le foulard ; leur
 * lampe frontale éclaire le sol devant eux. Un cristal pris s'envole jusqu'aux mains de celui qui l'attrape.
 *
 * Caméra : en plongée, placée pour que les wagonnets de la galerie du joueur arrivent du haut de l'écran
 * (on les voit venir). Elle montre toute la mine quand elle tient assez grand à l'écran ; sinon (téléphone tenu
 * droit), elle suit le joueur sans tourner, un peu en avant de lui, du côté d'où viennent les wagonnets.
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
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 300);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x0d0912);
    R.scene.fog = new T3.Fog(new T3.Color(0x150e1c), 24, 80);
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
  // Appareil lent : la poussière d'abord, les ombres au prochain moment calme, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; if (G.poussiere) G.poussiere.objet.visible = false; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : lumières, mineurs, wagonnets ---------------------------------------------------------
  var G = S.G = {};
  var NW = O.CMAX * 8, NV = 12;
  function construire() {
    var sc = R.scene;
    // Lumière froide d'en haut (lueur des cristaux) et chaude d'en bas (lampes, terre) ; lampe principale chaude
    // qui porte les ombres ; reflet cyan des cristaux géants de l'autre côté.
    G.hemi = new T3.HemisphereLight(0x9aa6f0, 0x4a3020, 1.45); sc.add(G.hemi);
    G.lampe = new T3.DirectionalLight(0xffd6a8, 1.55); G.lampe.position.set(-0.4, 1, 0.3); sc.add(G.lampe);
    A.soleil(G.lampe, 9.5);
    G.reflet = new T3.DirectionalLight(0x6fe0ff, 0.55); G.reflet.position.set(0.6, 0.5, -0.7); sc.add(G.reflet);
    G.mines = {}; G.mine = null;
    G.mineurs = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.mineur(); G.mineurs.push(p); sc.add(p.g); }
    construireWagons();
    construireParticules();
    construireOndes();
    if (A.qualite > 0) { G.poussiere = D.poussiere(A.qualite > 1 ? 220 : 110); sc.add(G.poussiere.objet); }
  }

  // Wagonnets, cristaux, roches pièges : une forme pour beaucoup d'exemplaires (InstancedMesh) ; halos en points.
  function construireWagons() {
    var sc = R.scene;
    G.wag = new T3.InstancedMesh(D.geoWagon(), A.matiere(0xffffff, { vertexColors: true, bord: 0.4, teinteBord: 0xffd0a0 }), NW);
    G.wag.castShadow = A.qualite > 1; G.wag.frustumCulled = false; G.wag.count = 0; sc.add(G.wag);
    G.cri = [null];
    for (var t = 1; t <= 3; t++) {
      var m = new T3.InstancedMesh(D.geoCristal(t), new T3.MeshBasicMaterial({ vertexColors: true }), NW + NV);
      for (var i = 0; i < NW + NV; i++) m.setColorAt(i, coul.setHex(D.COULEURS_CRISTAL[t]));
      m.frustumCulled = false; m.count = 0; sc.add(m); G.cri.push(m);
    }
    G.roc = new T3.InstancedMesh(D.geoRoche(), new T3.MeshBasicMaterial({ vertexColors: true }), NW);
    G.roc.frustumCulled = false; G.roc.count = 0; sc.add(G.roc);
    var nh = NW + NV, pos = new Float32Array(nh * 3), col = new Float32Array(nh * 3), geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3).setUsage(T3.DynamicDrawUsage));
    geo.setAttribute('color', new T3.BufferAttribute(col, 3).setUsage(T3.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    G.halo = new T3.Points(geo, new T3.PointsMaterial({ size: 1.75, map: A.halo(), vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    G.halo.frustumCulled = false; G.halo.renderOrder = 7; sc.add(G.halo);
  }

  // La mine d'une carte et d'un nombre de places : bâtie une fois, gardée ensuite.
  function choisirMine(e) {
    var nom = O.CARTES[e.ca], cle = e.ca + ':' + e.np8;
    if (G.mine) G.mine.groupe.visible = false;
    if (!G.mines[cle]) { G.mines[cle] = D.mine(e, nom); R.scene.add(G.mines[cle].groupe); A.prechauffer(); }
    G.mine = G.mines[cle]; G.mine.groupe.visible = true;
  }
  // Les autres mines de la partie : notées à l'entrée, bâties ensuite une à une pendant l'entracte (jamais pendant
  // une manche), une seule par image. L'entrée ne bâtit que la mine de la manche en cours : elle ne gèle pas.
  var A_BATIR = [];
  function preparerMines(e) {
    A_BATIR = [];
    (e.mc && e.mc.length ? e.mc.slice(e.man || 0) : [e.ca]).forEach(function (ca) {
      if (!G.mines[ca + ':' + e.np8] && A_BATIR.indexOf(ca) < 0) A_BATIR.push(ca);
    });
  }
  function batirSuivante(e) {
    while (A_BATIR.length) {
      var ca = A_BATIR.shift(), cle = ca + ':' + e.np8;
      if (G.mines[cle]) continue;
      var e2 = Object.create(e); e2.ca = ca;          // l'état de la partie n'est pas touché
      G.mines[cle] = D.mine(e2, O.CARTES[ca]); G.mines[cle].groupe.visible = false; R.scene.add(G.mines[cle].groupe);
      A.prechauffer();
      return;
    }
  }

  // --- Particules (étincelles, éclats) et ondes au sol ------------------------------------------------------
  var NP = 260, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.05, 0), D.additif(0xffffff, { opacity: 1 }), NP);
    G.part.frustumCulled = false; G.part.renderOrder = 8;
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
      if (p.y < 0.02 && p.y > -0.3) { p.y = 0.02; p.vy = -p.vy * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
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
      var m = maille(geo, D.additif(0xffffff, { opacity: 0 }), 0, 0.03, 0);
      m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 7; R.scene.add(m);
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
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, vp: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 30;                                  // un mineur doit faire au moins 20 pixels de large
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
  function pixelsParMetre(cible, u) {
    var cam = R.camera, px = -u[1], pz = u[0];
    v3.set(cible[0], 0, cible[1]).project(cam); var x0 = v3.x;
    v3.set(cible[0] + px, 0, cible[1] + pz).project(cam);
    return Math.abs(v3.x - x0) * R.l / 2;
  }
  // Ce qu'on doit voir : la salle et les galeries ouvertes (jusqu'aux parois).
  function pointsMine(e) {
    var g = O.geo(e), W = g.W * K, HC = g.HC * K, H = O.DEMI * K, pts = [], q;
    function coin(x, z) { pts.push([x, 0, z]); pts.push([x, 0.8, z]); }
    coin(-HC, -HC); coin(HC, -HC); coin(-HC, HC); coin(HC, HC);
    (O.GALERIES[e.np8] || [0]).forEach(function (q) {
      var a = tourner(-W, -H, q), b = tourner(W, -H, q);
      coin(a[0] * 1, a[1] * 1); coin(b[0], b[1]);
    });
    return pts;
  }
  function cadrer(e, u) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = e.ca + ':' + e.np8 + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.12 : 1.0;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var pts = pointsMine(e);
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
      var dd = d * 0.92, hz = Math.cos(el * 0.92) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.92) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur, un peu en avant vers le haut de l'écran (d'où viennent les wagonnets).
      var cible = moi >= 0 && e.ac[moi] ? G.mineurs[moi] : null, fx = 0, fz = 0;
      if (cible) { fx = cible.px - u[0] * 1.3; fz = cible.pz - u[1] * 1.3; }
      var px = -u[1], pz = u[0], bord = O.DEMI * K + 0.6;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      // Quand la mine tient en hauteur (téléphone droit), on ne suit le joueur qu'en largeur : pas de roche vide.
      var limL = Math.max(0, bord - cadre.vu * 0.85), limP = Math.max(0, bord - cadre.vp * 0.85);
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
  // Côté de la caméra (vers le bas de l'écran) pour le joueur moi : les wagonnets de sa galerie arrivent du haut.
  S.cote = function (e, moi) {
    var s = moi >= 0 && e.sd[moi] >= 0 ? e.sd[moi] : 0, q = O.quartPlace(e.np8, s), dq = tourner(0, -1, q), m = O.MINES[e.ca];
    return m.src ? [dq[0], dq[1]] : [-dq[0], -dq[1]];
  };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranMineur = function (e, c) { var p = G.mineurs[c]; return ecran(p.px, p.g.position.y + 2.15, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  S.positionEcran = function (e, c) {
    var p = G.mineurs[c];
    if (!p || !p.g.visible) return null;
    // Au bord de l'écran (téléphone, caméra qui suit), l'étiquette reste entière : elle est ramenée dedans.
    var r = ecran(p.px, p.g.position.y + 2.4, p.pz);
    if (!r) return r;
    if (r.x < -60 || r.x > R.l + 60) return null;
    r.x = Math.max(46, Math.min(R.l - 46, r.x));
    return r;
  };

  // --- Mineurs ------------------------------------------------------------------------------------------
  function majMineurs(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.mineurs[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      var culbute = e.cu[c] > k, charge = e.ch[c] > k && !culbute, etourdi = !culbute && e.et[c] > k;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      var cible = p.cap;
      if (culbute) { if (e.vx[c] || e.vy[c]) cible = Math.atan2(e.vx[c], e.vy[c]); }
      else if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * (culbute ? 30 : charge ? 25 : 12));
      p.dir.rotation.y = p.cap;
      var hy = 0, prise = maintenant - p.prise < 0.32;
      if (culbute) {
        // Culbute de dessin animé : un saut, un tour complet en avant, et il retombe sur ses pieds.
        var q = borne(1 - (e.cu[c] - kk) / O.CULBUTE, 0, 1);
        p.pivot.rotation.x = q * PI * 2;
        hy = Math.sin(q * PI) * 0.42;
        p.torse.rotation.set(0.4, 0, 0); p.brasG.rotation.set(-2.6, 0, 0.4); p.brasD.rotation.set(-2.6, 0, -0.4);
        p.jambeG.rotation.x = -1.2; p.jambeD.rotation.x = -1.0;
        p.corps.position.y = -0.75;
      } else {
        p.pivot.rotation.x = 0;
        var marche = etourdi ? 0 : Math.min(1, p.vitesse / 2.3);
        p.phase += dt * (4 + p.vitesse * 3.4);
        var s = Math.sin(p.phase);
        if (charge) {
          // Coup d'épaule : penché en avant, l'épaule en avant, les bras serrés.
          p.torse.rotation.set(0.6, 0.35, 0);
          p.brasG.rotation.set(0.5, 0, 0.15); p.brasD.rotation.set(-0.9, 0, -0.5);
          p.jambeG.rotation.x = 0.9; p.jambeD.rotation.x = -0.7;
          p.corps.position.y = -0.7;
        } else if (etourdi) {
          // Étourdi par une roche piège : il vacille, les bras ballants.
          var w = Math.sin(maintenant * 11 + c);
          p.torse.rotation.set(0.05, 0, w * 0.18);
          p.brasG.rotation.set(0.2, 0, 0.35 + w * 0.2); p.brasD.rotation.set(0.2, 0, -0.35 + w * 0.2);
          p.jambeG.rotation.x = 0; p.jambeD.rotation.x = 0;
          p.corps.position.y = -0.78;
        } else {
          p.torse.rotation.set(0.1 + 0.16 * marche, 0, 0);
          p.jambeG.rotation.x = s * 0.85 * marche; p.jambeD.rotation.x = -s * 0.85 * marche;
          if (prise) { p.brasG.rotation.set(-1.9, 0, 0.25); p.brasD.rotation.set(-1.9, 0, -0.25); }
          else { p.brasG.rotation.set(-s * 0.8 * marche, 0, 0.08); p.brasD.rotation.set(s * 0.8 * marche, 0, -0.08); }
          p.corps.position.y = -0.75 + Math.abs(s) * 0.06 * marche;
        }
      }
      p.tete.rotation.z = etourdi ? Math.sin(maintenant * 13 + c) * 0.3 : 0;
      p.g.position.set(wx, hy, wz);
      var releve = !culbute && k < e.cu[c] + 8 && e.cu[c] > 0;
      p.etoiles.visible = culbute || releve;
      if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 2.05 + (culbute ? 0.1 : 0); }
      p.crepite.visible = etourdi;
      if (etourdi) { p.crepite.rotation.y -= dt * 9; p.crepite.children.forEach(function (m, j) { m.visible = Math.random() > 0.35; m.position.y = (j & 1) * 0.08 + Math.random() * 0.06; }); }
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - kk) / O.CHARGE_DUREE, 0, 1) + 0.15;
      var estMoi = c === moi;
      p.anneau.visible = !culbute;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.anneau.material.opacity = estMoi ? 0.95 : 0.7;
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.45 : 0.3;
      p.tache.visible = !culbute;
      p.tache.material.opacity = etourdi ? 0.12 : 0.42;
      p.faisceau.material.opacity = etourdi ? 0.03 : 0.1;
      p.ombre.visible = sansOmbres;
      p.ombre.position.y = 0.006 - hy;
      if (!culbute && p.vitesse > 2.4 && Math.random() < dt * 6) emettre(wx, 0.05, wz, 0xb8a48c, 1, 0.45, 0.35, 6);
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
      if (etourdi && Math.random() < dt * 14) emettre(wx, 1.9, wz, D.COULEUR_PIEGE, 1, 0.6, 0.25, 4);
    }
  }

  // --- Wagonnets et ce qu'ils portent ------------------------------------------------------------------------
  // Un wagonnet est caché quand il est encore dans le tunnel ou la machine (il en sort), ou déjà dedans.
  function cache(mine, V, s) {
    if (mine.src) return s < (mine.bout === 'ascenseur' ? 40 : 200) || s > V.L - 150;
    return s < 150 || s > V.L - (mine.bout === 'fosse' ? 50 : 200);
  }
  // Position (m) de ce que porte le wagonnet du départ i sur la voie v, au moment s (dans PT).
  var PT = { x: 0, y: 0, z: 0, ux: 0, uz: 0 };
  function pointCharge(mine, V, s) {
    var p = O.pointVoie(V, s);
    PT.ux = O.DIR[0]; PT.uz = O.DIR[1];
    PT.x = p[0] * K; PT.z = p[1] * K; PT.y = D.hauteurRail(mine, V, s);
    return PT;
  }
  var VOLS = []; for (var vi = 0; vi < NV; vi++) VOLS.push({ t: 9, taille: 1 });
  function majWagons(e, prec, alpha, maintenant, dt) {
    var g = O.geo(e), mine = O.MINES[e.ca], nW = 0, nC = [0, 0, 0, 0], nR = 0, nH = 0;
    var hp = G.halo.geometry.attributes.position, hc = G.halo.geometry.attributes.color;
    if (e.ph === 1 || e.ph === 2 || e.ph === 3) {
      for (var i = 0; i < O.CMAX; i++) {
        var s = e.cs[i];
        if (s < 0) continue;
        if (prec && prec.cid && prec.man === e.man && prec.cid[i] === e.cid[i] && prec.cs[i] >= 0 && e.ph === 1) s = prec.cs[i] + (s - prec.cs[i]) * alpha;
        for (var v = 0; v < g.voies.length; v++) {
          var V = g.voies[v];
          if (V.gr !== e.cf[i] || cache(mine, V, s)) continue;
          // Tangage : la pente de la voie sous le wagonnet (plongée sous une passerelle, fosse, monte-charge).
          var pt = pointCharge(mine, V, s), y2 = D.hauteurRail(mine, V, s + 150);
          var tangage = Math.max(-0.6, Math.min(0.6, Math.atan2(y2 - pt.y, 0.15))), cap = Math.atan2(pt.ux, pt.uz), bal = Math.sin(maintenant * 13 + i * 1.7 + v) * 0.012;
          tmp.position.set(pt.x, pt.y + bal, pt.z); tmp.rotation.set(-tangage, cap, Math.sin(maintenant * 9 + i + v * 2) * 0.012, 'YXZ'); tmp.scale.setScalar(1); tmp.updateMatrix();
          G.wag.setMatrixAt(nW++, tmp.matrix);
          if (!(e.cm[i] & (1 << v))) continue;
          // Sous une passerelle ou dans une fosse, le chargement rapetisse (D.echelleCharge) ; il se balance un peu.
          var o = e.co[i], yc = pt.y + bal + D.HAUT_CHARGE, rf = D.echelleCharge(mine, V, s);
          tmp.position.set(pt.x, yc, pt.z); tmp.rotation.set(0, cap + 0.18 * Math.sin(maintenant * 1.7 + i * 1.3), 0, 'YXZ');
          var c, ha;
          if (o === O.PIEGE) {
            tmp.position.y = yc + 0.22 * rf; tmp.scale.setScalar(rf * (1 + 0.04 * Math.sin(maintenant * 17 + i))); tmp.updateMatrix();
            G.roc.setMatrixAt(nR++, tmp.matrix);
            c = D.COULEUR_PIEGE; ha = 0.75 + 0.25 * (Math.sin(maintenant * 23 + i * 3) > 0 ? 1 : 0.3);
            if (Math.random() < dt * 9) emettre(pt.x, yc + 0.25, pt.z, Math.random() < 0.5 ? D.COULEUR_PIEGE : 0xffa070, 1, 0.9, 0.3, 5);
          } else {
            tmp.scale.setScalar(rf); tmp.updateMatrix();
            G.cri[o].setMatrixAt(nC[o]++, tmp.matrix);
            c = D.COULEURS_CRISTAL[o]; ha = [0, 0.55, 0.75, 1][o] * (0.88 + 0.12 * Math.sin(maintenant * 4 + i));
          }
          coul.setHex(c); ha *= rf;
          hp.setXYZ(nH, pt.x, yc + 0.45 * rf, pt.z); hc.setXYZ(nH, coul.r * ha, coul.g * ha, coul.b * ha); nH++;
        }
      }
    }
    // Cristaux qui s'envolent vers celui qui les attrape.
    for (var j = 0; j < NV; j++) {
      var vo = VOLS[j];
      if (vo.t >= 1) continue;
      vo.t += dt / 0.36;
      if (vo.t >= 1) continue;
      var m = G.mineurs[vo.c], f = vo.t, ff = f * f * (3 - 2 * f);
      var xx = vo.x + (m.px - vo.x) * ff, zz = vo.z + (m.pz - vo.z) * ff, yy = vo.y + (m.g.position.y + 1.9 - vo.y) * ff + Math.sin(f * PI) * 0.9;
      var sc = 1 - 0.35 * f;
      tmp.position.set(xx, yy, zz); tmp.rotation.set(0, f * 9, 0, 'YXZ'); tmp.scale.setScalar(sc); tmp.updateMatrix();
      G.cri[vo.taille].setMatrixAt(nC[vo.taille]++, tmp.matrix);
      coul.setHex(D.COULEURS_CRISTAL[vo.taille]);
      hp.setXYZ(nH, xx, yy + 0.2, zz); hc.setXYZ(nH, coul.r, coul.g, coul.b); nH++;
      if (Math.random() < dt * 30) emettre(xx, yy, zz, D.COULEURS_CRISTAL[vo.taille], 1, 0.25, 0.3, 1);
    }
    G.wag.count = nW; G.wag.instanceMatrix.needsUpdate = true;
    for (var t = 1; t <= 3; t++) { G.cri[t].count = nC[t]; G.cri[t].instanceMatrix.needsUpdate = true; }
    G.roc.count = nR; G.roc.instanceMatrix.needsUpdate = true;
    G.halo.geometry.setDrawRange(0, nH); hp.needsUpdate = true; hc.needsUpdate = true;
  }
  // Le mineur c vient d'attraper un cristal (taille 1 à 3) du départ i sur la voie v : il s'envole vers lui.
  S.prise = function (e, c, taille, code) {
    var g = O.geo(e), v = code >> 4, i = code & 15, V = g.voies[v], m = G.mineurs[c];
    if (!V || !m || e.cs[i] < 0) return;
    var pt = pointCharge(O.MINES[e.ca], V, Math.min(e.cs[i], V.L));
    var vo = null;
    for (var j = 0; j < NV; j++) if (VOLS[j].t >= 1) { vo = VOLS[j]; break; }
    if (!vo) vo = VOLS[0];
    vo.t = 0; vo.c = c; vo.taille = taille; vo.x = pt.x; vo.y = pt.y + D.HAUT_CHARGE; vo.z = pt.z;
    m.prise = performance.now() / 1000;
    emettre(pt.x, pt.y + 0.6, pt.z, D.COULEURS_CRISTAL[taille], 6 + taille * 4, 1.1, 0.45, 4);
    onde(pt.x, pt.z, D.COULEURS_CRISTAL[taille], 0.5 + taille * 0.25);
  };
  // Le mineur c vient de toucher une roche piège : elle éclate en étincelles rouges.
  S.piege = function (e, c, code) {
    var g = O.geo(e), v = code >> 4, i = code & 15, V = g.voies[v], m = G.mineurs[c];
    var x = m ? m.px : 0, y = 0.8, z = m ? m.pz : 0;
    if (V && e.cs[i] >= 0) { var pt = pointCharge(O.MINES[e.ca], V, Math.min(e.cs[i], V.L)); x = pt.x; y = pt.y + D.HAUT_CHARGE + 0.2; z = pt.z; }
    emettre(x, y, z, D.COULEUR_PIEGE, 18, 1.8, 0.55, 5);
    emettre(x, y, z, 0x2a2228, 10, 1.4, 0.6, 7);
    if (m) emettre(m.px, 1.6, m.pz, 0xffa070, 8, 1.2, 0.4, 4);
    onde(x, z, D.COULEUR_PIEGE, 1.2);
  };

  // Bouton de la charge : caché tant que le coup d'épaule n'est pas en jeu ; grisé pendant la recharge.
  var bouton = null;
  function majBouton(e, moi) {
    var b = bouton || (bouton = document.getElementById('act-charge'));
    if (!b) return;
    var k = e.k + 1, absent = !(e.fl & O.F_CHARGE);
    if (b.classList.contains('absent') !== absent) b.classList.toggle('absent', absent);
    var attente = moi < 0 || e.ph !== 1 || e.cr[moi] > k || e.cu[moi] > k || e.et[moi] > k || e.ch[moi] > k;
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
  }

  // --- Mine de la manche ------------------------------------------------------------------------------------
  var MM = { cle: '' };
  function suivreMine(e) {
    var cle = e.ca + ':' + e.np8;
    if (cle !== MM.cle) { MM.cle = cle; choisirMine(e); cadre.cle = ''; cadre.pret = false; }
  }
  function decor(maintenant) {
    if (G.mine) G.mine.maj(maintenant);
    if (G.poussiere && G.poussiere.objet.visible) G.poussiere.maj(maintenant);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) {
    MM.cle = ''; cadre.cle = ''; cadre.pret = false;
    VOLS.forEach(function (v) { v.t = 9; });
    if (e) { preparerMines(e); suivreMine(e); }
  };
  S.quitter = function () { VOLS.forEach(function (v) { v.t = 9; }); };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreMine(e);
    // Entracte : la mine suivante se bâtit une fois le résultat affiché (une demi-seconde après la fin de manche).
    if (A_BATIR.length && e.ph === 2 && e.tf - (e.k | 0) < O.ENTRACTE - 10) batirSuivante(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majMineurs(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majWagons(e, prec, alpha, maintenant, dt);
    majParticules(dt); majOndes(dt);
    decor(maintenant);
    majBouton(e, moi);
  };

  // --- Menus : une mine vivante derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 120; k++) demo.s.avancer([]);
    demo.acc = 0; MM.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    suivreMine(e);
    majMineurs(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majWagons(e, demo.s.prec, alpha, maintenant, dt);
    majParticules(dt); majOndes(dt);
    decor(maintenant);
  };

  // --- Affiche (window.JEL_AFFICHE) : dans la mine du grand puits, le héros attrape à bout de bras un gros
  // cristal qui passe dans un wagonnet ; une rivale arrive en le chargeant ; derrière, un mineur culbute sous ses
  // étoiles ; une roche piège crépite dans le wagonnet suivant. Vue du quai d'en face, un peu en hauteur : le
  // héros de trois quarts face, la passerelle devant, la salle du puits et son chevalement au fond.
  var S_GROS = 1600, S_PIEGE = 850;
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261221, { mode: 'chacun4', carte: 'puits', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 40; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    MM.cle = ''; suivreMine(e);
    var g = O.geo(e), mine = O.MINES[e.ca], V = null, vv = 0;
    // La voie du côté x > 0 de la galerie du haut.
    for (var v = 0; v < g.voies.length; v++) if (g.voies[v].q === 0 && g.voies[v].m === 0) { V = g.voies[v]; vv = v; }
    // Un convoi : gros cristal en face du héros, roche piège derrière lui (vers le tunnel).
    for (var i = 0; i < O.CMAX; i++) { e.cs[i] = -1; e.cm[i] = 0; }
    function convoi(i, s0, objet) { e.cs[i] = s0; e.cf[i] = V.gr; e.co[i] = objet; e.cm[i] = 1 << vv; e.cid[i] = i + 1; }
    convoi(0, S_GROS, 3); convoi(1, S_PIEGE, O.PIEGE);
    var p0 = O.pointVoie(V, S_GROS);
    // Héros sur le quai, face à la voie ; rivale qui arrive en chargeant ; un troisième qui culbute derrière ;
    // un quatrième au loin.
    var cote = Math.sign(p0[0]) || 1;
    var pos = [[p0[0] - cote * 900, p0[1]], [p0[0] - cote * 1900, p0[1] - 750], [p0[0] - cote * 750, p0[1] - 1250], [p0[0] - cote * 2900, p0[1] + 700]];
    var dirs = [[cote * 100, 0], [cote * 100, 60], [0, 0], [cote * 70, -60]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0]; e.py[c] = pos[c][1]; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.cu[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.et[c] = 0; e.vx[c] = 0; e.vy[c] = 0;
    }
    e.st[0] = 1; e.st[1] = 6;
    e.ch[1] = e.k + 5;
    e.cu[2] = e.k + 9; e.vx[2] = 120; e.vy[2] = -120;
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.mineurs[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = c === 3 ? 2.2 : 0.4; p.phase = 1.2 + c * 0.9;
    }
    G.mineurs[0].prise = maintenant;
    majMineurs(e, null, 0, -1, maintenant, 0.016);
    // Bras tendus vers le gros cristal.
    var h = G.mineurs[0]; h.brasG.rotation.set(-1.75, 0, 0.3); h.brasD.rotation.set(-1.95, 0, -0.2); h.torse.rotation.set(0.25, 0, 0);
    majWagons(e, null, 0, maintenant, 0.016);
    // Les faisceaux des lampes frontales feraient de grands voiles blancs devant l'objectif.
    for (c = 0; c < O.CAMPS; c++) G.mineurs[c].faisceau.visible = false;
    // Caméra sur le quai d'en face, côté tunnel, un peu en hauteur, tournée vers la salle : le gros cristal au
    // premier plan, le héros de trois quarts face qui tend les bras, les autres derrière lui.
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    var hx = e.px[0] * K, hz = e.py[0] * K;
    cam.position.set(hx + cote * 2.25, 2.6, hz + 1.85);
    cam.lookAt(hx + cote * 0.02, 0.85, hz - 0.8);
    cadre.cx = hx; cadre.cz = hz;
    // Éclats figés : étincelles rouges de la roche, poussière de cristal autour du gros cristal pris.
    var pg = pointCharge(mine, V, S_PIEGE), pc = pointCharge(mine, V, S_GROS);
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 60; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.15 + hasard() * 0.6, rouge = n < 26;
      var bx = rouge ? pg.x : pc.x, by = (rouge ? pg.y : pc.y) + D.HAUT_CHARGE + 0.2, bz = rouge ? pg.z : pc.z;
      q.x = bx + Math.cos(a) * r; q.z = bz + Math.sin(a) * r; q.y = by + hasard() * (rouge ? 0.7 : 1.2);
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.6 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(rouge ? (n & 1 ? D.COULEUR_PIEGE : 0xffa070) : D.COULEURS_CRISTAL[3]));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    decor(maintenant);
    G.hemi.intensity = 1.9;
    R.scene.fog.near = 14; R.scene.fog.far = 60;
  };
})();
