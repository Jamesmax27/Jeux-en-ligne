/*
 * 20-scene (Tartes Volantes) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une grande cuisine carrelée, bordée d'un comptoir où sont posées les machines à pâtisserie ; autour, une
 * salle au parquet clair, des gradins de commis qui encouragent, un mur bas à étagères, puis le jardin
 * (formes dans 18-decor, outils dans 15-atelier). Les marmitons portent la couleur de leur équipe sur le
 * tablier et le foulard, leurs toques en tour sur la tête, une poêle dans la main droite.
 *
 * Caméra : du côté du départ du joueur (son départ est en bas de l'écran), en plongée. Elle montre toute la
 * cuisine quand elle tient assez grand à l'écran ; sinon, elle suit le joueur sans tourner, et des flèches
 * au bord de l'écran montrent les machines allumées qui le visent hors de vue.
 *
 * Alertes au sol : une machine allumée montre où elle va tirer (bande rouge de la tomate, éventail vert des
 * petits pois, cible rose de la tarte) ; une tarte en vol a son ombre là où elle va tomber.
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
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3(), quat = new T3.Quaternion();
  var hash = F.hash;
  var TARTE = O.TARTE, TOMATE = O.TOMATE, POIS = O.POIS, PLATE = O.PLATE;
  var TEINTE_SORTE = [0xfff6e6, 0xe8283c, 0x6fd14a, 0xfff6e6];       // éclaboussures : crème, tomate, pois
  var ALERTE = [0xff5c93, 0xff3b30, 0x36b82f];                         // alertes au sol : tarte, tomate, pois

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function basique(c, o) { o = o || {}; o.color = c; return new T3.MeshBasicMaterial(o); }
  function lisse(f) { f = borne(f, 0, 1); return f * f * (3 - 2 * f); }

  // Direction (dans la cuisine) de la place de départ s : la caméra de ce joueur est de ce côté.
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
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 420);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0xcfe9fb);
    R.scene.fog = new T3.Fog(new T3.Color(0xe6f2fb), 42, 175);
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
  // Appareil lent : les ombres au prochain moment calme, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, lumières, marmitons, machines, projectiles ----------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xfff8ec, 0xd8a77a, 1.5); sc.add(G.hemi);
    // Soleil d'après-midi (il porte les ombres) et un léger contre-jour bleuté.
    G.soleil = new T3.DirectionalLight(0xfff0d6, 2.25); G.soleil.position.set(0.55, 1, 0.38); sc.add(G.soleil);
    A.soleil(G.soleil, 12);
    G.contre = new T3.DirectionalLight(0xcfe6ff, 0.4); G.contre.position.set(-0.6, 0.5, -0.7); sc.add(G.contre);
    G.ciel = A.ciel(0x4fa3e8, 0xfff1dc, 0xe6f2fb, 330); sc.add(G.ciel);
    G.cuisines = {}; G.cuisine = null; G.salles = {}; G.salle = null;
    G.marmitons = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.marmiton(); G.marmitons.push(p); sc.add(p.g); }
    G.toquesVol = []; for (var t = 0; t < 8; t++) { var tq = D.toque(); sc.add(tq); G.toquesVol.push({ m: tq, vie: 0 }); }
    G.machines = [[], [], []];
    for (var s = 0; s < 3; s++) for (var i = 0; i < 4; i++) { var m = D.machine(s); m.g.visible = false; sc.add(m.g); G.machines[s].push(m); }
    construireProjectiles();
    construireAlertes();
    construireTaches();
    construireParticules();
    construireRonds();
  }

  // La cuisine (carrelage, comptoir, meubles) d'une carte et d'une taille, et la salle d'une taille : bâties
  // une fois, gardées ensuite.
  function choisirCuisine(e) {
    var cle = e.ca + ':' + e.HS, H = e.HS * K, cs = String(e.HS);
    if (G.cuisine) G.cuisine.groupe.visible = false;
    if (!G.cuisines[cle]) { G.cuisines[cle] = D.cuisine(e, e.ca); R.scene.add(G.cuisines[cle].groupe); }
    G.cuisine = G.cuisines[cle]; G.cuisine.groupe.visible = true;
    if (G.salle) G.salle.groupe.visible = false;
    if (!G.salles[cs]) { G.salles[cs] = D.salle(H); R.scene.add(G.salles[cs].groupe); }
    G.salle = G.salles[cs]; G.salle.groupe.visible = true;
    A.prechauffer();
  }
  // Chaque commis porte les couleurs du marmiton dont le départ est le plus près de sa place.
  function teindreFoule(e) {
    var dirs = [];
    for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.sd[c] >= 0) dirs.push([dirPlace(e, e.sd[c]), F.couleur(e, c)]);
    if (!dirs.length || !G.salle) return;
    G.salle.teindre(function (p) {
      var mieux = -9, couleur = 0xffffff, ux = Math.cos(p.angle), uz = Math.sin(p.angle);
      for (var i = 0; i < dirs.length; i++) { var s = dirs[i][0][0] * ux + dirs[i][0][1] * uz; if (s > mieux) { mieux = s; couleur = dirs[i][1]; } }
      return couleur;
    });
  }
  // La foule acclame : f de 0 à 1, s secondes ; couleur : les supporters de cette équipe sautent plus haut.
  S.acclamer = function (f, s, couleur, t) { if (G.salle) G.salle.acclamer(f, s, couleur, t); };

  // --- Particules (éclaboussures, étoiles du renvoi) et ronds au sol ---------------------------------------
  var NP = 240, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.06, 0), A.matiere(0xffffff, { bord: 0.2 }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.8 + Math.random() * 1.2);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.7 + Math.random() * 1.1; p.g = gravite === undefined ? 7 : gravite;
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
      if (p.y < 0.02) { p.y = 0.02; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }
  var NR = 10, RONDS = [];
  function construireRonds() {
    var geo = new T3.RingGeometry(0.82, 1, 32);
    for (var i = 0; i < NR; i++) {
      var m = maille(geo, basique(0xffffff, { transparent: true, opacity: 0, depthWrite: false }), 0, 0.02, 0);
      m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 3; R.scene.add(m);
      RONDS.push({ m: m, t: 9, max: 1 });
    }
  }
  var rondSuivant = 0;
  function rond(x, y, z, couleur, taille) {
    var r = RONDS[rondSuivant]; rondSuivant = (rondSuivant + 1) % NR;
    r.m.position.set(x, y, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  S.rond = function (x, y, couleur, taille) { rond(x * K, 0.02, y * K, couleur, taille); };
  function majRonds(dt) {
    RONDS.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / 0.6;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.25 + f * 1.3) * r.max);
      r.m.material.opacity = 0.85 * (1 - f);
    });
  }

  // --- Éclaboussures au sol et sur le comptoir --------------------------------------------------------------
  var NT = 28, TACHES = [], tacheSuivante = 0;
  function construireTaches() {
    var geo = new T3.PlaneGeometry(1, 1); geo.rotateX(-PI / 2);
    var mat = new T3.MeshLambertMaterial({ map: D.tache(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    G.taches = new T3.InstancedMesh(geo, mat, NT);
    G.taches.frustumCulled = false; G.taches.renderOrder = 1; G.taches.receiveShadow = true;
    for (var i = 0; i < NT; i++) { TACHES.push({ t: -99 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.taches.setMatrixAt(i, tmp.matrix); G.taches.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.taches);
  }
  // Une éclaboussure en (x, y) (millièmes), de la sorte s ; place : 0 carrelage, 1 meuble, 2 comptoir du bord.
  S.eclabousser = function (e, x, y, s, place) {
    var wx = x * K, wz = y * K, h = place === 2 ? D.PLAN + 0.01 : place === 1 ? 1.02 : 0.012;
    var c = TEINTE_SORTE[s] || 0xffffff;
    emettre(wx, h + 0.15, wz, c, s === POIS ? 6 : 14, s === POIS ? 0.8 : 1.3, 0.55);
    if (s !== POIS) emettre(wx, h + 0.15, wz, s === TOMATE ? 0xff7a6a : 0xf3c27a, 5, 1.0, 0.5);
    if (place === 1) return;                                    // sur un meuble : seulement des gouttes
    var i = tacheSuivante; tacheSuivante = (tacheSuivante + 1) % NT;
    var T = TACHES[i];
    T.t = performance.now() / 1000; T.x = wx; T.y = h; T.z = wz; T.r = hash(i * 7 + Math.floor(T.t)) * PI * 2;
    T.taille = s === TARTE ? 1.55 : s === PLATE ? 1.1 : s === TOMATE ? 0.85 : 0.45;
    G.taches.setColorAt(i, coul.setHex(c));
    if (G.taches.instanceColor) G.taches.instanceColor.needsUpdate = true;
  };
  function majTaches(maintenant) {
    for (var i = 0; i < NT; i++) {
      var T = TACHES[i], age = maintenant - T.t;
      var s = age < 0.12 ? age / 0.12 : age > 9 ? 0 : age > 7.5 ? 1 - (age - 7.5) / 1.5 : 1;
      if (s <= 0 && T.vide) continue;
      T.vide = s <= 0;
      tmp.position.set(T.x || 0, s > 0 ? T.y : -50, T.z || 0); tmp.rotation.set(0, T.r || 0, 0); tmp.scale.setScalar(Math.max(0.0001, s * (T.taille || 1)));
      tmp.updateMatrix(); G.taches.setMatrixAt(i, tmp.matrix);
    }
    G.taches.instanceMatrix.needsUpdate = true;
  }
  function viderTaches() { for (var i = 0; i < NT; i++) TACHES[i].t = -99; }

  // --- Projectiles -------------------------------------------------------------------------------------------
  var QMAX = O.QMAX;
  function construireProjectiles() {
    var mat = A.matiere(0xffffff, { vertexColors: true, bord: 0.3 });
    G.qTarte = new T3.InstancedMesh(D.tarte(), mat, QMAX);
    G.qTomate = new T3.InstancedMesh(D.tomate(), mat, QMAX);
    G.qPois = new T3.InstancedMesh(D.pois(), mat, QMAX);
    [G.qTarte, G.qTomate, G.qPois].forEach(function (q) { q.frustumCulled = false; q.castShadow = true; q.count = 0; R.scene.add(q); });
    // Ombre et cible sous chaque tarte en vol.
    G.ombres = [];
    var geoO = new T3.CircleGeometry(0.5, 20); geoO.rotateX(-PI / 2);
    var geoC = new T3.PlaneGeometry(2, 2); geoC.rotateX(-PI / 2);
    var tex = D.cible();
    for (var i = 0; i < 12; i++) {
      var g = new T3.Group();
      var o = maille(geoO, basique(0x5a3a2a, { transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.016, 0);
      var c = maille(geoC, basique(ALERTE[TARTE], { map: tex, transparent: true, opacity: 0.8, depthWrite: false }), 0, 0.02, 0);
      o.renderOrder = 2; c.renderOrder = 2; g.add(o); g.add(c); g.visible = false; R.scene.add(g);
      G.ombres.push({ g: g, o: o, c: c });
    }
  }
  function majProjectiles(e, prec, alpha, kk, maintenant) {
    var idx = null, i, n = [0, 0, 0], nOmbre = 0;
    if (prec && prec.qi && prec.man === e.man && prec.ph === e.ph) { idx = {}; for (i = 0; i < prec.qi.length; i++) idx[prec.qi[i]] = i; }
    for (i = 0; i < e.qi.length; i++) {
      var s = e.qk[i], x, y, h, mesh, j;
      if (s === TARTE) {
        var f = borne((kk - e.q0[i]) / Math.max(1, e.q1[i] - e.q0[i]), 0, 1);
        var sx = e.qsx[i] * K, sz = e.qsy[i] * K, tx = e.qtx[i] * K, tz = e.qty[i] * K;
        var d = Math.sqrt((tx - sx) * (tx - sx) + (tz - sz) * (tz - sz)), haut = 1.6 + d * 0.24;
        x = sx + (tx - sx) * f; y = sz + (tz - sz) * f; h = 1.75 + (0.3 - 1.75) * f + 4 * haut * f * (1 - f);
        tmp.position.set(x, h, y);
        tmp.rotation.set(Math.sin(maintenant * 5 + i) * 0.35, maintenant * 2 + i, Math.cos(maintenant * 4 + i) * 0.3);
        tmp.scale.setScalar(1.35);
        tmp.updateMatrix(); G.qTarte.setMatrixAt(n[0]++, tmp.matrix);
        // Ombre qui grandit, cible qui se resserre.
        var om = G.ombres[nOmbre++];
        if (om) {
          om.g.visible = true; om.g.position.set(tx, 0, tz);
          om.o.scale.setScalar(0.4 + 1.3 * f); om.o.material.opacity = 0.15 + 0.35 * f;
          var r = O.TARTE_RAYON * K;
          om.c.scale.setScalar(r * (1.25 - 0.25 * f)); om.c.material.opacity = 0.45 + 0.4 * (f > 0.7 && Math.sin(maintenant * 28) > 0 ? 1 : 0.5);
          om.c.rotation.y = maintenant * 1.5;
        }
        continue;
      }
      x = e.qx[i]; y = e.qy[i];
      j = idx ? idx[e.qi[i]] : undefined;
      var x0, y0;
      if (j !== undefined && prec.qn[j] === e.qn[i]) { x0 = prec.qx[j]; y0 = prec.qy[j]; }
      else { x0 = x - e.qvx[i]; y0 = y - e.qvy[i]; }
      x = (x0 + (x - x0) * alpha) * K; y = (y0 + (y - y0) * alpha) * K;
      if (e.qn[i] === 0) {
        var dx = x - e.qsx[i] * K, dy = y - e.qsy[i] * K, dd = Math.sqrt(dx * dx + dy * dy);
        h = 0.95 + 0.75 * Math.max(0, 1 - dd / 2);
      } else h = 1.0;
      tmp.position.set(x, h, y);
      if (s === PLATE) { tmp.rotation.set(0.2, maintenant * 16, 0); tmp.scale.setScalar(1.35); mesh = G.qTarte; j = 0; }
      else if (s === TOMATE) { tmp.rotation.set(maintenant * 9 + i, maintenant * 4, 0); tmp.scale.setScalar(1.35); mesh = G.qTomate; j = 1; }
      else { tmp.rotation.set(maintenant * 7, i, 0); tmp.scale.setScalar(1.5); mesh = G.qPois; j = 2; }
      tmp.updateMatrix(); mesh.setMatrixAt(n[j]++, tmp.matrix);
      // Un projectile renvoyé laisse une traînée de petites étoiles.
      if (e.qn[i] > 0 && Math.random() < 0.5) emettre(x, h, y, 0xffffff, 1, 0.15, 0.25, 0);
    }
    G.qTarte.count = n[0]; G.qTomate.count = n[1]; G.qPois.count = n[2];
    [G.qTarte, G.qTomate, G.qPois].forEach(function (q) { if (q.count) q.instanceMatrix.needsUpdate = true; });
    for (i = nOmbre; i < G.ombres.length; i++) G.ombres[i].g.visible = false;
  }

  // --- Alertes au sol des machines allumées ------------------------------------------------------------------
  function construireAlertes() {
    G.bandes = [];
    var geo = new T3.PlaneGeometry(1, 1); geo.rotateX(-PI / 2); geo.translate(0, 0, 0.5);   // de l'origine vers +z
    var src = D.chevrons();
    for (var i = 0; i < 30; i++) {
      var tex = src.clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = 1000;
      var m = maille(geo, basique(0xffffff, { map: tex, transparent: true, opacity: 0.7, depthWrite: false }), 0, 0.022, 0);
      m.renderOrder = 2; m.visible = false; R.scene.add(m);
      G.bandes.push(m);
    }
    G.cibles = [];
    var geoC = new T3.PlaneGeometry(2, 2); geoC.rotateX(-PI / 2);
    var texC = D.cible();
    for (var c = 0; c < 8; c++) {
      var mc = maille(geoC, basique(ALERTE[TARTE], { map: texC, transparent: true, opacity: 0.8, depthWrite: false }), 0, 0.024, 0);
      mc.renderOrder = 2; mc.visible = false; R.scene.add(mc);
      G.cibles.push(mc);
    }
  }
  // Partie d'un rayon (départ p, direction d) qui traverse la cuisine [−H, H]² : [entrée, sortie] ou null.
  function traverse(px, pz, dx, dz, H) {
    var t0 = -1e9, t1 = 1e9;
    var axes = [[px, dx], [pz, dz]];
    for (var a = 0; a < 2; a++) {
      var p = axes[a][0], d = axes[a][1];
      if (Math.abs(d) < 1e-6) { if (p < -H || p > H) return null; continue; }
      var u = (-H - p) / d, v = (H - p) / d;
      if (u > v) { var w = u; u = v; v = w; }
      if (u > t0) t0 = u; if (v < t1) t1 = v;
    }
    return t1 > t0 && t1 > 0 ? [Math.max(0, t0), t1] : null;
  }
  function majAlertes(e, kk, moi, maintenant) {
    var nb = 0, nc = 0, H = e.HS * K, m;
    if (e.ph === 1) for (m = 0; m < e.mx.length; m++) {
      if (!e.ma[m]) continue;
      var s = e.mk[m], f = borne(1 - (e.ma[m] - kk) / O.ANNONCE, 0, 1), visee = e.mcb[m] === moi;
      var clign = f > 0.6 ? (Math.sin(maintenant * 30) > 0 ? 1 : 0.55) : 1;
      var x0 = e.mx[m] * K, z0 = e.my[m] * K, tx = e.mtx[m] * K, tz = e.mty[m] * K;
      if (s === TARTE) {
        var c = G.cibles[nc++]; if (!c) continue;
        c.visible = true; c.position.set(tx, 0.024, tz);
        var r = O.TARTE_RAYON * K;
        c.scale.setScalar(r * (1.6 - 0.6 * lisse(f)));
        c.rotation.y = maintenant * 1.5;
        c.material.opacity = (visee ? 0.95 : 0.7) * clign * (0.35 + 0.65 * lisse(f * 2));
        continue;
      }
      var dx = tx - x0, dz = tz - z0, l = Math.sqrt(dx * dx + dz * dz) || 1; dx /= l; dz /= l;
      var nbr = s === POIS ? O.POIS_NB : 1, mi = (nbr - 1) >> 1, largeur = s === POIS ? 0.32 : 0.5;
      for (var p = 0; p < nbr; p++) {
        var a = (p - mi) * O.POIS_ECART * PI * 2 / 64, co = Math.cos(a), si = Math.sin(a);
        var rx = dx * co - dz * si, rz = dx * si + dz * co;
        var t = traverse(x0, z0, rx, rz, H), b = G.bandes[nb];
        if (!t || !b) continue;
        nb++;
        b.visible = true;
        b.position.set(x0 + rx * t[0], 0.022 + p * 0.001, z0 + rz * t[0]);
        b.rotation.y = Math.atan2(rx, rz);
        var long = (t[1] - t[0]) * Math.min(1, 0.25 + f * 1.5);
        b.scale.set(largeur, 1, long);
        b.material.color.setHex(ALERTE[s]);
        b.material.map.repeat.set(1, long / 0.9);
        b.material.map.offset.y = -maintenant * 2.4;
        b.material.opacity = (visee ? 0.85 : 0.6) * clign;
      }
    }
    for (; nb < G.bandes.length; nb++) G.bandes[nb].visible = false;
    for (; nc < G.cibles.length; nc++) G.cibles[nc].visible = false;
  }

  // --- Machines ------------------------------------------------------------------------------------------------
  function majMachines(e, kk, maintenant, dt) {
    var cpt = [0, 0, 0], m;
    for (m = 0; m < e.mx.length; m++) {
      var s = e.mk[m], o = G.machines[s][cpt[s]++];
      if (!o) continue;
      var x = e.mx[m] * K, z = e.my[m] * K, allumee = e.ma[m] > 0 && e.ph === 1, permise = ((e.fl >> s) & 1) === 1;
      o.g.visible = true;
      o.g.position.set(x, D.PLAN, z);
      var cible = allumee ? Math.atan2(e.mtx[m] * K - x, e.mty[m] * K - z) : Math.atan2(-x, -z);
      if (!o.pret) { o.cap = cible; o.pret = true; }
      var ec = cible - o.cap; while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      o.cap += ec * Math.min(1, dt * (allumee ? 14 : 3));
      o.tete.rotation.y = o.cap;
      // Recul après le tir (d'après le moment du tir gardé par la simulation).
      var depuis = e.mr[m] > 0 ? kk - (e.mr[m] - O.REPOS) : 99, f = allumee ? borne(1 - (e.ma[m] - kk) / O.ANNONCE, 0, 1) : 0;
      var recul = depuis >= 0 && depuis < 8 ? 1 - depuis / 8 : 0;
      o.tete.position.set(-Math.sin(o.cap) * recul * 0.12, Math.sin(Math.min(1, depuis / 3) * PI) * 0.04 * recul, -Math.cos(o.cap) * recul * 0.12);
      if (s === TARTE) {
        var th = 0;
        if (depuis >= 0 && depuis < O.REPOS) { var u = depuis / O.REPOS; th = u < 0.12 ? -0.3 + 2.4 * lisse(u / 0.12) : 2.1 * (1 - lisse((u - 0.12) / 0.88)); }
        else if (allumee) th = -0.3 * lisse(f);
        o.piece.rotation.x = th;
        o.charge.visible = !(depuis >= 0 && depuis < O.REPOS * 0.8) && permise;
      } else if (s === TOMATE) {
        o.piece.rotation.y += dt * (allumee ? 4 + 14 * f : 0.8);
      } else {
        o.piece.position.z = 0.18 - recul * 0.16;
        o.piece.rotation.z = allumee ? Math.sin(maintenant * 40) * 0.03 * f : 0;
      }
      // Lampe : elle clignote de plus en plus vite pendant l'alerte.
      var lampe = o.lampe.material;
      if (allumee) {
        var vite = 10 + 26 * f, on = Math.sin(maintenant * vite) > -0.2;
        lampe.emissive.setHex(on ? 0xffa400 : 0x663a00);
        o.halo.material.opacity = on ? 0.55 + 0.35 * f : 0.15;
        o.halo.scale.setScalar(0.9 + 0.6 * f);
      } else {
        lampe.emissive.setHex(0x000000);
        lampe.color.setHex(permise ? 0xfff6d8 : 0xb8bcc6);
        o.halo.material.opacity = 0;
      }
      if (o.halo.material.opacity > 0) o.halo.quaternion.copy(o.tete.quaternion).invert().multiply(R.camera.quaternion);
    }
    for (s = 0; s < 3; s++) for (var i = cpt[s]; i < 4; i++) G.machines[s][i].g.visible = false;
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, vp: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 30;                                  // un marmiton doit faire au moins 24 pixels de large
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
    // Téléphone tenu droit : la cuisine se cadre au-dessus des flèches à l'écran et du bouton de la poêle.
    var fl = portrait && F.manette && F.manette.basFleches ? F.manette.basFleches() : 0;
    var cle = e.HS + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3) + ':' + fl;
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.08 : 0.94;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? Math.max(30, fl + 8) : 14;
    cadre.bas = basPx;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    // La cuisine et le bord du comptoir, où sont les machines.
    var H = e.HS * K + 0.9, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 1.3, j * H]); }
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
    cadre.decale = 0;
    if (cadre.suivi) {
      d = d * ppm / PPM_MIN; tz = 0;
      cadre.vu = l / 2 / PPM_MIN;                   // demi-largeur vue (m)
      // Demi-profondeur vue au sol (m), entre le haut de l'écran et les flèches ; plus courte en paysage.
      cadre.vp = (h - (portrait ? hautPx + basPx : 0)) / 2 / (PPM_MIN * Math.sin(elev));
      // Téléphone tenu droit : le joueur suivi est au milieu de la place libre, pas sous les flèches.
      if (portrait) cadre.decale = (basPx - hautPx) / 2 / (PPM_MIN * Math.sin(elev));
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tx, tz;
    if (orbite !== undefined) {
      var dd = d * 0.95, hz = Math.cos(el * 0.9) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur ; sorti, le milieu des marmitons encore debout.
      var fx = 0, fz = 0, n = 0, c;
      if (moi >= 0 && O.debout(e, moi)) { fx = G.marmitons[moi].px; fz = G.marmitons[moi].pz; n = 1; }
      else for (c = 0; c < e.nc; c++) if (O.debout(e, c)) { fx += G.marmitons[c].px; fz += G.marmitons[c].pz; n++; }
      if (n > 1) { fx /= n; fz /= n; }
      // Bornes séparées sur le côté et en profondeur (voir Noyau Néon) : la cuisine ne sort pas plus qu'il ne faut.
      var px = -u[1], pz = u[0], bord = e.HS * K + 1.4;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      var limL = Math.max(0, bord - cadre.vu * 0.85), limP = Math.max(limL, bord - cadre.vp * 0.85);
      a = borne(a, -limP, limP); b = borne(b, -limL, limL);
      fx = a * u[0] + b * px; fz = a * u[1] + b * pz;
      if (!cadre.pret) { cadre.fx = fx; cadre.fz = fz; cadre.pret = true; }
      var f = Math.min(1, (dt || 0.016) * 4.5);
      cadre.fx += (fx - cadre.fx) * f; cadre.fz += (fz - cadre.fz) * f;
      tx = cadre.fx + u[0] * cadre.decale; tz = cadre.fz + u[1] * cadre.decale;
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
  S.ecranMarmiton = function (e, c) { var p = G.marmitons[c]; return ecran(p.px, p.g.position.y + 2.1, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Étiquette du pseudo (52-noms) : au-dessus des toques, là où le marmiton est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.marmitons[c];
    if (!p || !p.g.visible) return null;
    return ecran(p.px, p.g.position.y + 2.35, p.pz);
  };

  // --- Marmitons -------------------------------------------------------------------------------------------
  // Place d'un marmiton sorti, sur le comptoir, du côté de son départ (à côté de la machine du milieu).
  function placeAuBord(e, c) {
    var d = dirPlace(e, e.sd[c] >= 0 ? e.sd[c] : 0), H = e.HS * K, m = Math.max(Math.abs(d[0]), Math.abs(d[1]));
    var x = d[0] / m * (H + 0.75), z = d[1] / m * (H + 0.75);
    if (Math.abs(Math.abs(d[0]) - Math.abs(d[1])) > 0.3) {
      // Place au milieu d'un côté : on se pousse le long du comptoir, loin de la machine du milieu.
      var dec = 0.26 * H;
      if (Math.abs(d[0]) > Math.abs(d[1])) z += dec; else x += dec;
    } else { x -= Math.sign(x) * 0.15; z -= Math.sign(z) * 0.15; }
    return [x, z];
  }
  var moiPoele = -9;                                // heure du dernier coup de poêle envoyé (pour l'animer tout de suite)
  S.ordreEnvoye = function (o, t) { if (o && o[0] === 2) moiPoele = t / 1000; };
  function majMarmitons(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.marmitons[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) { p.vi = -1; continue; }
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var vi = e.vi[c], estMoi = c === moi;
      if (p.man !== e.man) { p.man = e.man; p.nt = e.to[c]; p.vi = -1; }
      if (vi !== p.vi) { p.depuis = maintenant; if (vi === O.V_BORD) { p.bordDe = [p.px, p.pz, p.g.position.y]; p.bordA = placeAuBord(e, c); } p.vi = vi; }
      // Toque perdue : elle s'envole de la tête.
      if (e.to[c] < p.nt) lancerToque(p, e, c);
      p.nt = e.to[c];
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K, hy = 0, cible = p.cap;
      if (vi === O.V_BORD) {
        // Il saute sur le comptoir et encourage les autres.
        var fb = Math.min(1, (maintenant - p.depuis) / 0.7), q = p.bordA;
        wx = p.bordDe[0] + (q[0] - p.bordDe[0]) * lisse(fb); wz = p.bordDe[1] + (q[1] - p.bordDe[1]) * lisse(fb);
        hy = D.PLAN * lisse(fb) + Math.sin(fb * PI) * 1.1;
        if (fb >= 1) hy += Math.abs(Math.sin(maintenant * 7 + c)) * 0.14;
        cible = Math.atan2(-wx, -wz);
      } else if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]);
      var dxp = wx - p.px, dzp = wz - p.pz, dist = Math.sqrt(dxp * dxp + dzp * dzp);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 && vi === O.V_PISTE ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * 14);
      p.corps.rotation.set(0, p.cap, 0);
      p.corps.position.set(0, 0, 0);
      p.corps.scale.set(1, 1, 1);
      p.tete.rotation.set(0, 0, 0);
      p.g.position.set(wx, hy, wz);
      // Poêle levée : coup de la simulation, ou coup que je viens d'envoyer (montré sans attendre).
      var leve = e.ph === 1 && vi === O.V_PISTE && e.pk[c] <= kk + 0.5 && kk <= e.pw[c] + 1, debutCoup = leve ? (kk - e.pk[c]) * O.TICK / 1000 : 9;
      if (estMoi && vi === O.V_PISTE && maintenant - moiPoele < 0.42) { var tl = maintenant - moiPoele; if (!leve || tl < debutCoup) { leve = true; debutCoup = tl; } }
      var marche = Math.min(1, p.vitesse / 2.4);
      p.phase += dt * (5 + p.vitesse * 3.2);
      var s = Math.sin(p.phase);
      if (vi === O.V_KO) {
        // Sonné : assis par terre, la tête qui tourne, des étoiles autour.
        var fk = Math.min(1, (maintenant - p.depuis) / 0.25);
        p.corps.position.y = -0.18 * fk; p.corps.rotation.x = -0.35 * fk;
        p.bras[0].rotation.set(-0.4, 0, 1.2); p.bras[1].rotation.set(-0.4, 0, -1.2);
        p.tete.rotation.z = Math.sin(maintenant * 8 + c) * 0.25;
        p.pieds[0].position.z = 0.25; p.pieds[1].position.z = 0.25;
      } else if (vi === O.V_BORD) {
        var bat = Math.sin(maintenant * 9 + c * 1.7);
        p.bras[0].rotation.set(-2.7 + bat * 0.3, 0, 0.35); p.bras[1].rotation.set(-2.7 - bat * 0.3, 0, -0.35);
        p.corps.rotation.z = bat * 0.08;
        p.pieds[0].position.z = 0; p.pieds[1].position.z = 0;
      } else {
        // Il trottine en se dandinant.
        p.corps.rotation.z = s * 0.1 * marche;
        p.corps.position.y = Math.abs(s) * 0.07 * marche;
        p.pieds[0].position.z = s * 0.16 * marche; p.pieds[1].position.z = -s * 0.16 * marche;
        p.bras[0].rotation.set(-s * 0.7 * marche - 0.1, 0, 0.12);
        if (leve) {
          // Coup de poêle : le bras monte vite au-dessus de la tête, la poêle face à ce qui arrive.
          var fs = Math.min(1, debutCoup / 0.07);
          p.bras[1].rotation.set(-0.35 - 1.95 * lisse(fs), 0, -0.25);
          p.corps.rotation.y = p.cap + 0.28 * lisse(fs);
        } else p.bras[1].rotation.set(s * 0.7 * marche - 0.35, 0, -0.12);
      }
      // Trace blanche au début du coup.
      var trace = leve && debutCoup < 0.3;
      p.souffle.visible = trace;
      if (trace) p.souffle.material.opacity = 0.75 * (1 - debutCoup / 0.3);
      // Touché : il s'écrase un instant, barbouillé ; à l'abri, il clignote.
      var abri = vi === O.V_PISTE && O.aLAbri(e, c, k + 1);
      var touche = e.ba[c] >= 0 && e.bk[c] > 0 && (vi !== O.V_PISTE || k < e.im[c] + 14);
      var tache = touche ? (e.ba[c] === TOMATE ? 1 : e.ba[c] === POIS ? 2 : 0) : -1;
      for (var t = 0; t < 3; t++) p.taches[t].visible = t === tache;
      var depuisCoup = kk - e.bk[c];
      if (touche && depuisCoup >= 0 && depuisCoup < 6) { var sq = Math.sin(depuisCoup / 6 * PI) * 0.18; p.corps.scale.set(1 + sq, 1 - sq, 1 + sq); }
      p.corps.visible = !abri || S.modeAffiche || Math.floor(maintenant * 11) % 3 !== 0;
      // Toques sur la tête.
      for (var n = 0; n < 3; n++) p.toques[n].visible = n < e.to[c];
      p.etoiles.visible = vi === O.V_KO;
      if (p.etoiles.visible) p.etoiles.rotation.y += dt * 6;
      p.anneau.visible = vi === O.V_PISTE;
      p.anneau.scale.setScalar(estMoi ? 1.1 + 0.08 * Math.sin(maintenant * 5) : 0.95);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.anneau.material.opacity = abri ? 0.45 : 0.95;
      p.chevron.visible = estMoi && vi === O.V_PISTE;
      p.ombre.visible = sansOmbres || vi === O.V_BORD;
      p.ombre.position.y = 0.006 - (vi === O.V_BORD ? hy - D.PLAN * lisse(Math.min(1, (maintenant - p.depuis) / 0.7)) : hy);
      if (vi === O.V_PISTE && p.vitesse > 2.3 && Math.random() < dt * 5) emettre(wx, 0.05, wz, 0xffffff, 1, 0.3, 0.3, 4);
    }
  }
  // Une toque qui s'envole (on vient d'en perdre une).
  var toqueSuivante = 0;
  function lancerToque(p, e, c) {
    var T = G.toquesVol[toqueSuivante]; toqueSuivante = (toqueSuivante + 1) % G.toquesVol.length;
    var a = Math.random() * PI * 2;
    T.x = p.px; T.y = p.g.position.y + 1.35 + 0.17 * e.to[c] * 1.08; T.z = p.pz;
    T.vx = Math.cos(a) * 1.3; T.vz = Math.sin(a) * 1.3; T.vy = 3.6; T.vie = 1.2; T.rot = 0;
    T.m.visible = true; T.m.scale.setScalar(1.08);
  }
  function majToques(dt) {
    G.toquesVol.forEach(function (T) {
      if (T.vie <= 0) { T.m.visible = false; return; }
      T.vie -= dt; T.vy -= 9 * dt; T.x += T.vx * dt; T.y += T.vy * dt; T.z += T.vz * dt; T.rot += dt * 9;
      if (T.y < 0.1) { T.y = 0.1; T.vy = 0; T.vx *= 0.8; T.vz *= 0.8; }
      T.m.position.set(T.x, T.y, T.z); T.m.rotation.set(T.rot, 0, T.rot * 0.6);
      T.m.scale.setScalar(1.08 * Math.min(1, T.vie / 0.3));
    });
  }

  // --- Flèches vers les machines qui me visent hors de vue -----------------------------------------------------
  var fleches = [];
  function majFleches(e, moi) {
    if (!fleches.length) {
      var et = document.getElementById('etiquettes');
      for (var i = 0; i < 3; i++) {
        var f = F.creer('div', 'fleche-tarte');
        f.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="18" cy="20" r="11" fill="#fff"/><circle cx="18" cy="20" r="6.5" fill="#ff8a1f"/><path d="M38 20 27 11v18z" fill="#fff"/></svg>';
        f.style.display = 'none'; if (et) et.appendChild(f); fleches.push(f);
      }
    }
    var n = 0;
    // Bas de la place libre : une machine cachée sous les flèches à l'écran compte comme hors de vue.
    var bas = R.h - Math.max(26, (cadre.bas || 0) - 4), basF = R.h - Math.max(70, (cadre.bas || 0) + 26);
    if (moi >= 0 && e.ph === 1 && O.debout(e, moi)) {
      for (var m = 0; m < e.mx.length && n < 3; m++) {
        if (!e.ma[m] || e.mcb[m] !== moi) continue;
        var x = e.mx[m] * K, z = e.my[m] * K, s = ecran(x, D.PLAN + 0.8, z), mg = 26;
        if (s && s.x > mg && s.x < R.l - mg && s.y > 110 && s.y < bas) continue;
        v3.set(x, D.PLAN, z).project(R.camera);
        var vx = v3.x, vy = -v3.y; if (v3.z > 1) { vx = -vx; vy = -vy; }
        var l = Math.sqrt(vx * vx + vy * vy) || 1, ux = vx / l, uy = vy / l;
        var cx = R.l / 2, cy = (110 + basF) / 2, ax = (R.l / 2 - 34) / Math.max(0.001, Math.abs(ux)), ay = (basF - 110) / 2 / Math.max(0.001, Math.abs(uy));
        var t = Math.min(ax, ay), fl = fleches[n++];
        fl.style.transform = 'translate(' + Math.round(cx + ux * t) + 'px,' + Math.round(cy + uy * t) + 'px) translate(-50%,-50%) rotate(' + Math.atan2(uy, ux).toFixed(3) + 'rad)';
        if (fl.style.display !== 'block') fl.style.display = 'block';
      }
    }
    for (; n < 3; n++) if (fleches[n].style.display !== 'none') fleches[n].style.display = 'none';
  }

  // Bouton de la poêle : grisé pendant la recharge, hors de la manche, ou quand on est sorti.
  var bouton = null;
  function majBouton(e, moi, maintenant) {
    var b = bouton || (bouton = document.getElementById('act-poele'));
    if (!b) return;
    var attente = moi < 0 || e.ph !== 1 || !O.debout(e, moi) || e.pr[moi] > e.k + 1 || maintenant - moiPoele < 0.3;
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
  }

  // --- Cuisine de la manche ------------------------------------------------------------------------------------
  var CU = { cle: '' };
  function cleCuisine(e) { return e.man + ':' + e.ca + ':' + e.HS + ':' + (e.ph === O.PH_CHOIX ? 'choix' : e.eq.slice(0, e.nc).join(',') + ':' + e.sd.join(',')); }
  function suivreCuisine(e) {
    var cle = cleCuisine(e);
    if (cle === CU.cle) return;
    var avant = CU.cle.split(':');
    CU.cle = cle;
    if (avant[1] !== String(e.ca) || avant[2] !== String(e.HS) || !G.cuisine) choisirCuisine(e);
    teindreFoule(e);
    viderTaches();
    G.machines.forEach(function (l) { l.forEach(function (o) { o.pret = false; }); });
    cadre.cle = ''; cadre.pret = false;
  }
  function decor(maintenant) { if (G.salle) G.salle.maj(maintenant); }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { CU.cle = ''; cadre.cle = ''; cadre.pret = false; moiPoele = -9; if (e) suivreCuisine(e); };
  S.quitter = function () { fleches.forEach(function (f) { f.style.display = 'none'; }); };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1, kk = e.k + alpha;
    suivreCuisine(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majMarmitons(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majMachines(e, kk, maintenant, dt);
    majAlertes(e, kk, moi, maintenant);
    majProjectiles(e, prec, alpha, kk, maintenant);
    majToques(dt);
    majParticules(dt); majRonds(dt); majTaches(maintenant);
    decor(maintenant);
    majBouton(e, moi, maintenant);
    majFleches(e, moi);
  };

  // --- Menus : une cuisine vivante derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11, ev: 0 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 60; k++) demo.s.avancer([]);
    demo.acc = 0; CU.cle = ''; cadre.cle = ''; demo.ev = demo.s.etat.ne;
  }
  // Effets des évènements de la démo (sans sons) : éclaboussures et étoiles.
  function effetsDemo(e) {
    for (var i = 0; i < e.ev.length; i++) {
      var ev = e.ev[i];
      if (ev[0] <= demo.ev) continue;
      demo.ev = ev[0];
      if (ev[2] === O.EV.ECRASE) S.eclabousser(e, ev[3], ev[4], ev[5] & 7, ev[5] >> 3);
      else if (ev[2] === O.EV.TOUCHE) emettre(e.px[ev[3]] * K, 1.2, e.py[ev[3]] * K, TEINTE_SORTE[ev[5]] || 0xffffff, 12, 1.2, 0.5);
      else if (ev[2] === O.EV.RENVOI) emettre(e.px[ev[3]] * K, 1.4, e.py[ev[3]] * K, 0xfff3a8, 10, 1.0, 0.4, 3);
    }
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS, kk = e.k + alpha;
    fleches.forEach(function (f) { f.style.display = 'none'; });
    suivreCuisine(e);
    effetsDemo(e);
    majMarmitons(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majMachines(e, kk, maintenant, dt);
    majAlertes(e, kk, -1, maintenant);
    majProjectiles(e, demo.s.prec, alpha, kk, maintenant);
    majToques(dt);
    majParticules(dt); majRonds(dt); majTaches(maintenant);
    decor(maintenant);
  };

  // --- Affiche (window.JEL_AFFICHE) : au premier plan, un marmiton renvoie d'un coup de poêle une tarte qui
  // arrive sur lui ; derrière, un autre vient d'être barbouillé de crème, un troisième esquive une tomate ; les
  // machines du comptoir sont allumées, les commis acclament.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'ilots', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 40; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c, K0 = e.k;
    CU.cle = ''; suivreCuisine(e);
    // Héros au premier plan, de trois quarts, qui renvoie une tarte d'un coup de poêle ; au fond, un marmiton
    // barbouillé de crème et deux autres qui courent.
    var pos = AFFICHE.pos, dirs = AFFICHE.dirs;
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.vi[c] = O.V_PISTE; e.to[c] = 3; e.im[c] = 0; e.ba[c] = -1; e.bk[c] = 0; e.pk[c] = 1; e.pw[c] = 0;
    }
    e.st[0] = 6; e.st[1] = 21; e.st[2] = 42; e.st[3] = 13;
    e.to[1] = 1; e.ba[1] = TARTE; e.bk[1] = K0 - 30; e.im[1] = K0 + 2;   // barbouillé de crème
    e.to[2] = 2;
    // Projectiles : une tomate qui file au milieu, des petits pois en éventail au fond.
    e.qi = [2, 3, 4, 5]; e.qk = [TOMATE, POIS, POIS, POIS]; e.qn = [0, 0, 0, 0]; e.qo = [-1, -1, -1, -1];
    e.qx = AFFICHE.qx; e.qy = AFFICHE.qy; e.qvx = [-400, 60, 0, -60]; e.qvy = [60, 300, 300, 300];
    e.qsx = [7800, 0, 0, 0]; e.qsy = [1500, -7800, -7800, -7800]; e.qtx = e.qsx.slice(); e.qty = e.qsy.slice(); e.q0 = [0, 0, 0, 0]; e.q1 = [0, 0, 0, 0];
    // Machines du fond allumées.
    for (var m = 0; m < e.mx.length; m++) { e.ma[m] = 0; e.mr[m] = 0; }
    for (m = 0; m < e.mx.length; m++) if (e.my[m] < -e.HS || e.mx[m] > e.HS) { e.ma[m] = K0 + 6; e.mtx[m] = e.px[1]; e.mty[m] = e.py[1]; e.mcb[m] = 1; }
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.marmitons[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = c >= 2 ? 2.4 : 0.3; p.phase = 1.2 + c * 0.9; p.man = e.man; p.nt = e.to[c]; p.vi = e.vi[c];
    }
    majMarmitons(e, null, 0, -1, maintenant, 0.016);
    // Pose du héros : bras levé, poêle tournée vers la tarte qu'il vient de frapper.
    var h = G.marmitons[0], b = AFFICHE.bras;
    h.bras[1].rotation.set(b[0], b[1], b[2]); h.corps.rotation.y = h.cap + AFFICHE.torse;
    h.bras[0].rotation.set(-0.9, 0, 0.7);
    G.marmitons.forEach(function (q) { q.anneau.visible = false; q.chevron.visible = false; q.souffle.visible = false; });
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(AFFICHE.cam[0], AFFICHE.cam[1], AFFICHE.cam[2]);
    cam.lookAt(AFFICHE.vise[0], AFFICHE.vise[1], AFFICHE.vise[2]);
    cadre.cx = 0.5; cadre.cz = 2;
    majMachines(e, K0, maintenant, 0.5);
    majAlertes(e, K0 + 0.5, -1, maintenant);
    G.bandes.forEach(function (bd) { bd.visible = false; });
    majProjectiles(e, null, 0, K0, maintenant);
    // La tarte, juste partie de la poêle, et sa traînée d'étincelles.
    R.scene.updateMatrixWorld(true);
    var pp = new T3.Vector3(); h.poele.getWorldPosition(pp);
    var tarte = new T3.Mesh(G.qTarte.geometry, G.qTarte.material), d = AFFICHE.tarte;
    tarte.position.set(pp.x + d[0], pp.y + d[1], pp.z + d[2]); tarte.rotation.set(d[3], d[4], d[5]); tarte.scale.setScalar(d[6]);
    R.scene.add(tarte);
    // Une tomate et des petits pois qui volent au fond.
    AFFICHE.volants.forEach(function (v) {
      var mv = new T3.Mesh(v[0] ? G.qPois.geometry : G.qTomate.geometry, G.qTarte.material);
      mv.position.set(v[1], v[2], v[3]); mv.rotation.set(v[4], v[4] * 2, 0); mv.scale.setScalar(v[5]); R.scene.add(mv);
    });
    for (var n = 0; n < 8; n++) {
      var q = P[n], u = (n + 3) / 11;
      q.x = pp.x + d[0] * u + Math.sin(n * 2.1) * 0.08; q.y = pp.y + d[1] * u + Math.cos(n * 1.7) * 0.08; q.z = pp.z + d[2] * u;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.35 + (n % 3) * 0.12;
      G.part.setColorAt(n, coul.setHex(0xffffff));
    }
    // Gouttes de crème autour du marmiton barbouillé.
    for (n = 8; n < 24; n++) {
      var q2 = P[n], a = n * 2.4;
      q2.x = pos[1][0] + Math.cos(a) * (0.3 + (n % 4) * 0.12); q2.z = pos[1][1] + Math.sin(a) * 0.3; q2.y = 0.8 + (n % 5) * 0.18;
      q2.vx = q2.vy = q2.vz = 0; q2.g = 0; q2.vie = q2.max = 30; q2.s = 0.6;
      G.part.setColorAt(n, coul.setHex(0xfff6e6));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    S.eclabousser(e, pos[1][0] * 1000 + 600, pos[1][1] * 1000 + 300, TARTE, 0); S.eclabousser(e, 3600, -1500, TOMATE, 0);
    majTaches(maintenant + 1);
    S.acclamer(0.9, 999, undefined, maintenant); decor(maintenant);
    R.scene.fog.near = 30; R.scene.fog.far = 150;
  };
  // Réglages de l'affiche (positions en m, angles en radians).
  var AFFICHE = {
    pos: [[0.5, 0.6], [-3.2, -1.8], [3.0, -2.4], [0.8, -4.6]],
    dirs: [[-90, 30], [60, 80], [-70, 60], [40, 90]],
    qx: [2200, -1800, -600, 600], qy: [-1200, -3800, -4100, -3800],
    bras: [-1.8, 0.2, -1.15], torse: 0.3,
    tarte: [-1.3, 0.62, 0.05, 0.6, 0.4, -0.35, 1.3],
    volants: [[0, 2.6, 2.3, -2.6, 0.6, 1.3], [1, -2.4, 1.35, -3.4, 0.2, 1.6], [1, -1.7, 1.5, -3.7, 1.1, 1.6], [1, -1.0, 1.4, -3.9, 2.0, 1.6]],
    cam: [-2.0, 1.3, 3.05], vise: [-0.15, 1.05, 0.3],
  };
})();
