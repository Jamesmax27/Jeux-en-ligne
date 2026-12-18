/*
 * 20-scene (Jardin des Couleurs) : la scène 3D (Three.js réduit, bloc fete-three).
 * Le jardin est une grille de parterres : terre nue, ou fleurs à la couleur d'une équipe ; autour, une
 * clôture, la pelouse et quelques arbres. Les jardiniers marchent sur la grille (positions de la
 * simulation lissées entre deux ticks). Caméra fixe en plongée, qui cadre tout le jardin selon l'écran.
 *
 * Repère : y vers le haut ; la case (i, j) a son centre en x = i − W/2 + 0,5, z = j − W/2 + 0,5 ;
 * j grandit vers la caméra (le bas de l'écran), comme la manette (jy > 0 : vers le bas).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var U = O.U, D = O.D, PI = Math.PI;
  var MAXW = 22, MAXC = MAXW * MAXW, FLEURS = 3;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coul2 = new T3.Color(), v3 = new T3.Vector3();

  function lambert(c, o) { return new T3.MeshLambertMaterial(Object.assign({ color: c }, o || {})); }
  function basique(c, o) { return new T3.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function lisse(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function rebond(t) { t = Math.max(0, Math.min(1, t)); var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  var hash = F.hash;

  // Assemble plusieurs géométries (chacune placée par une matrice) en une seule.
  function fusion(liste) {
    var pos = [], nor = [], idx = [], base = 0;
    liste.forEach(function (x) {
      var g = x[0].clone();
      if (x[1]) g.applyMatrix4(x[1]);
      var p = g.attributes.position, n = g.attributes.normal, ix = g.index, i;
      for (i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
      if (ix) for (i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
      else for (i = 0; i < p.count; i++) idx.push(i + base);
      base += p.count;
    });
    var r = new T3.BufferGeometry();
    r.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    r.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    r.setIndex(idx);
    return r;
  }
  function matrice(x, y, z, rx, ry, rz, sx, sy, sz) {
    tmp.position.set(x || 0, y || 0, z || 0); tmp.rotation.set(rx || 0, ry || 0, rz || 0);
    tmp.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
    tmp.updateMatrix();
    return tmp.matrix.clone();
  }

  // Fleur à 5 pétales arrondis (disque bombé, très peu de sommets : jusqu'à 1 452 fleurs à l'écran).
  function geoFleur() {
    var pos = [0, 0.035, 0], nor = [0, 1, 0], idx = [], N = 20, i;
    for (i = 0; i < N; i++) {
      var a = i / N * PI * 2, r = 0.17 * (0.5 + 0.5 * Math.abs(Math.cos(a * 2.5)));
      pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      var nx = Math.cos(a) * 0.35, nz = Math.sin(a) * 0.35, l = Math.sqrt(nx * nx + 1 + nz * nz);
      nor.push(nx / l, 1 / l, nz / l);
    }
    for (i = 0; i < N; i++) idx.push(0, 1 + ((i + 1) % N), 1 + i);
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(48, 1, 0.3, 400);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0xa9dcff);
    R.scene.fog = new T3.Fog(new T3.Color(0xa9dcff), 45, 140);
    construire();
    S.taille();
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
  // Appareil lent : on réduit la finesse de l'image (jamais en dessous de 1).
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent > 90 && R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Construction du monde fixe --------------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xffffff, 0x7fae5c, 1.65); sc.add(G.hemi);
    G.soleil = new T3.DirectionalLight(0xfff1d2, 1.55); G.soleil.position.set(0.45, 1, 0.35); sc.add(G.soleil);
    G.contre = new T3.DirectionalLight(0xcfe3ff, 0.35); G.contre.position.set(-0.5, 0.4, -0.6); sc.add(G.contre);

    // Pelouse autour du jardin.
    var pelouse = maille(new T3.PlaneGeometry(400, 400), lambert(0x7cc451), 0, -0.01, 0);
    pelouse.rotation.x = -PI / 2; sc.add(pelouse);

    // Parterres : une dalle par case (couleur par case).
    G.dalles = new T3.InstancedMesh(new T3.BoxGeometry(0.96, 0.16, 0.96), lambert(0xffffff), MAXC);
    G.dalles.frustumCulled = false; sc.add(G.dalles);
    // Fleurs : pétales (couleur de l'équipe) et cœurs (crème), trois par case.
    G.petales = new T3.InstancedMesh(geoFleur(), lambert(0xffffff), MAXC * FLEURS);
    G.petales.frustumCulled = false; sc.add(G.petales);
    G.coeurs = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.05, 0), lambert(0xfff0a0), MAXC * FLEURS);
    G.coeurs.frustumCulled = false; sc.add(G.coeurs);
    // Feuilles sous les fleurs (vert, une touffe par case fleurie).
    var feuille = new T3.SphereGeometry(0.1, 6, 3);
    var touffe = fusion([[feuille, matrice(0.12, 0, 0.05, 0, 0.4, 0, 1.4, 0.35, 0.6)], [feuille, matrice(-0.1, 0, -0.08, 0, -0.7, 0, 1.3, 0.35, 0.6)], [feuille, matrice(-0.05, 0, 0.14, 0, 1.6, 0, 1.2, 0.35, 0.6)]]);
    G.feuilles = new T3.InstancedMesh(touffe, lambert(0x3f9a3a), MAXC);
    G.feuilles.frustumCulled = false; sc.add(G.feuilles);

    G.obstacles = new T3.Group(); sc.add(G.obstacles);
    G.cloture = new T3.Group(); sc.add(G.cloture);
    G.decor = new T3.Group(); sc.add(G.decor);
    G.jardiniers = []; for (var c = 0; c < O.CAMPS; c++) { var j = jardinier(c); G.jardiniers.push(j); sc.add(j.g); }
    G.bonus = new T3.Group(); sc.add(G.bonus);
    construireParticules();
    G.geo = {
      rocher: new T3.IcosahedronGeometry(0.36, 0), caillou: new T3.IcosahedronGeometry(0.16, 0),
      haie: new T3.BoxGeometry(0.98, 0.5, 0.98), boule: new T3.SphereGeometry(0.26, 8, 6),
      tronc: new T3.CylinderGeometry(0.07, 0.11, 0.7, 7), feuillage: new T3.IcosahedronGeometry(0.46, 1), pomme: new T3.SphereGeometry(0.05, 6, 4),
      eau: new T3.PlaneGeometry(1, 1), nenuphar: new T3.CircleGeometry(0.14, 10),
      poteau: new T3.BoxGeometry(0.09, 0.42, 0.09), planche: new T3.BoxGeometry(1, 0.06, 0.04),
      colonne: new T3.CylinderGeometry(0.06, 0.06, 1.1, 7), toit: new T3.ConeGeometry(1.3, 0.75, 8), sol: new T3.CylinderGeometry(1.05, 1.1, 0.12, 16), pointe: new T3.SphereGeometry(0.09, 8, 6),
    };
    G.mat = {
      rocher: lambert(0x9aa3ab, { flatShading: true }), haie: lambert(0x3d8d3f), haie2: lambert(0x4fa84b), tronc: lambert(0x8a5a33),
      feuillage: lambert(0x4cae4c, { flatShading: true }), feuillage2: lambert(0x3f9a43, { flatShading: true }), pomme: lambert(0xe8413a),
      eau: lambert(0x4cb4ec, { emissive: 0x0d3c66 }), nenuphar: lambert(0x58b84a, { side: T3.DoubleSide }), bois: lambert(0xc99359),
      blanc: lambert(0xfbf7ee), toit: lambert(0xe2574c, { flatShading: true }),
    };
  }

  // --- Jardinier --------------------------------------------------------------------------------------
  var PEAUX = [0xffd8b8, 0xf1bf92, 0xc98d5f, 0x8f5b39];
  var ARROSOIRS = [0x4aa8ff, 0x3fcf8e, 0xffc533, 0xff7aa8];
  function jardinier(c) {
    var g = new T3.Group(), corps = new T3.Group();
    g.add(corps);
    var habit = lambert(0x3d8bff), peau = lambert(PEAUX[0]), noir = basique(0x2a2230), bottes = lambert(0x6b4a2e), paille = lambert(0xf3d27a);
    var jambeG = maille(new T3.CylinderGeometry(0.055, 0.05, 0.2, 6), habit, -0.08, 0.14, 0);
    var jambeD = maille(jambeG.geometry, habit, 0.08, 0.14, 0);
    var botteG = maille(new T3.BoxGeometry(0.11, 0.08, 0.16), bottes, 0, -0.1, 0.02); jambeG.add(botteG);
    var botteD = maille(botteG.geometry, bottes, 0, -0.1, 0.02); jambeD.add(botteD);
    corps.add(jambeG); corps.add(jambeD);
    var torse = maille(new T3.CylinderGeometry(0.16, 0.21, 0.32, 10), habit, 0, 0.4, 0); corps.add(torse);
    var poche = maille(new T3.BoxGeometry(0.14, 0.1, 0.03), lambert(0xffffff), 0, 0.43, 0.18); corps.add(poche);
    var tete = maille(new T3.SphereGeometry(0.19, 12, 9), peau, 0, 0.73, 0); corps.add(tete);
    var oeilG = maille(new T3.SphereGeometry(0.026, 6, 4), noir, -0.07, 0.76, 0.17), oeilD = maille(oeilG.geometry, noir, 0.07, 0.76, 0.17);
    corps.add(oeilG); corps.add(oeilD);
    var joue = lambert(0xff9aa6);
    corps.add(maille(new T3.SphereGeometry(0.03, 6, 4), joue, -0.12, 0.7, 0.14)); corps.add(maille(new T3.SphereGeometry(0.03, 6, 4), joue, 0.12, 0.7, 0.14));
    var mainG = maille(new T3.SphereGeometry(0.055, 7, 5), peau, -0.24, 0.42, 0.02), mainD = maille(mainG.geometry, peau, 0.24, 0.42, 0.02);
    corps.add(mainG); corps.add(mainD);
    // Chapeaux : paille, casquette, bob, paille fleurie (d'après la tenue tirée par la simulation).
    var chapeaux = [];
    var c0 = new T3.Group(); c0.add(maille(new T3.CylinderGeometry(0.34, 0.34, 0.03, 14), paille, 0, 0.86, 0)); c0.add(maille(new T3.CylinderGeometry(0.15, 0.19, 0.15, 12), paille, 0, 0.94, 0));
    var ruban = maille(new T3.CylinderGeometry(0.195, 0.195, 0.04, 12), habit, 0, 0.885, 0); c0.add(ruban); chapeaux.push(c0);
    var c1 = new T3.Group(); c1.add(maille(new T3.SphereGeometry(0.2, 12, 6, 0, PI * 2, 0, PI / 2), habit, 0, 0.82, 0)); var visiere = maille(new T3.BoxGeometry(0.2, 0.025, 0.16), habit, 0, 0.83, 0.2); c1.add(visiere); chapeaux.push(c1);
    var c2 = new T3.Group(); c2.add(maille(new T3.CylinderGeometry(0.17, 0.27, 0.16, 12), lambert(0xf0e6cf), 0, 0.88, 0)); chapeaux.push(c2);
    var c3 = new T3.Group(); c3.add(maille(new T3.CylinderGeometry(0.32, 0.32, 0.03, 14), paille, 0, 0.86, 0)); c3.add(maille(new T3.CylinderGeometry(0.15, 0.18, 0.14, 12), paille, 0, 0.93, 0));
    var fleurC = maille(new T3.SphereGeometry(0.06, 7, 5), lambert(0xff6fa8), 0.14, 0.96, 0.1); c3.add(fleurC); chapeaux.push(c3);
    chapeaux.forEach(function (h) { corps.add(h); });
    // Arrosoir dans la main droite.
    var arrosoir = new T3.Group();
    var cuve = lambert(ARROSOIRS[0]);
    arrosoir.add(maille(new T3.CylinderGeometry(0.075, 0.075, 0.12, 9), cuve, 0, 0, 0));
    var bec = maille(new T3.CylinderGeometry(0.018, 0.022, 0.16, 6), cuve, 0, 0.03, 0.1); bec.rotation.x = 1.0; arrosoir.add(bec);
    arrosoir.position.set(0.28, 0.34, 0.06); corps.add(arrosoir);
    // Pelle (visible quand le bonus est actif).
    var pelle = new T3.Group();
    pelle.add(maille(new T3.CylinderGeometry(0.02, 0.02, 0.5, 6), lambert(0xb07a44), 0, 0.1, 0));
    pelle.add(maille(new T3.BoxGeometry(0.14, 0.16, 0.025), lambert(0xd6dde4, { emissive: 0x334455 }), 0, -0.2, 0));
    pelle.position.set(-0.26, 0.4, 0.08); pelle.rotation.x = 0.35; pelle.visible = false; corps.add(pelle);
    // Anneau au sol (couleur de l'équipe) et ombre.
    var ombre = maille(new T3.CircleGeometry(0.3, 16), basique(0x1d3a12, { transparent: true, opacity: 0.32, depthWrite: false }), 0, 0.175, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.33, 0.43, 24), basique(0xffffff, { transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.18, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    g.scale.setScalar(1.3);
    g.visible = false;
    return { g: g, corps: corps, habit: habit, peau: peau, cuve: cuve, chapeaux: chapeaux, jambeG: jambeG, jambeD: jambeD, mainG: mainG, mainD: mainD,
      pelle: pelle, anneau: anneau, arrosoir: arrosoir, phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1 };
  }
  function habiller(j, couleur, st) {
    j.habit.color.setHex(couleur);
    j.anneau.material.color.setHex(couleur);
    if (st !== j.tenue) {
      j.tenue = st;
      j.chapeaux.forEach(function (h, i) { h.visible = i === (st & 3); });
      j.peau.color.setHex(PEAUX[(st >> 2) & 3]);
      j.cuve.color.setHex(ARROSOIRS[(st >> 4) & 3]);
    }
  }

  // --- Particules (pétales qui s'envolent, étincelles) -------------------------------------------------
  var NP = 160, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.07, 0), basique(0xffffff), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree) {
    for (var k = 0; k < n; k++) {
      var p = P[prochaine]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.5 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (1.2 + Math.random()); p.vie = p.max = duree * (0.7 + Math.random() * 0.5);
      p.s = 0.7 + Math.random() * 0.7;
      G.part.setColorAt(prochaine === 0 ? NP - 1 : prochaine - 1, coul.setHex(couleur));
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
      p.vy -= 6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.2) { p.y = 0.2; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }

  // --- Le jardin d'une manche -------------------------------------------------------------------------
  var J = { cle: '', W: 0, vu: [], depuis: [], anim: [], couleurs: [], vagueT: -9, vagueC: 0 };
  function cx(i, W) { return i - W / 2 + 0.5; }
  function px(v, W) { return v / U - W / 2; }

  function vider(gr) { while (gr.children.length) gr.remove(gr.children[0]); }
  function batir(e) {
    var W = e.W, g = e.g, d = e.d, i, j, t;
    vider(G.obstacles);
    var kiosque = [];
    for (j = 0; j < W; j++) for (i = 0; i < W; i++) {
      t = j * W + i;
      if (g[t] >= 0) continue;
      var x = cx(i, W), z = cx(j, W), h = hash(t * 7 + e.jd * 131 + 3), m;
      if (d[t] === D.ROCHER) {
        m = maille(G.geo.rocher, G.mat.rocher, x, 0.24, z); m.rotation.set(h * 3, h * 9, h * 5); m.scale.set(1.15, 0.8, 1.05); G.obstacles.add(m);
        m = maille(G.geo.caillou, G.mat.rocher, x + 0.3 * (h - 0.5), 0.17, z + 0.3); m.rotation.set(h * 4, 0, h * 2); G.obstacles.add(m);
      } else if (d[t] === D.EAU) {
        m = maille(G.geo.eau, G.mat.eau, x, 0.06, z); m.rotation.x = -PI / 2; G.obstacles.add(m);
        if (h < 0.35) { m = maille(G.geo.nenuphar, G.mat.nenuphar, x + (h - 0.17) * 1.4, 0.075, z + 0.15); m.rotation.x = -PI / 2; G.obstacles.add(m); }
      } else if (d[t] === D.HAIE) {
        G.obstacles.add(maille(G.geo.haie, G.mat.haie, x, 0.33, z));
        m = maille(G.geo.boule, G.mat.haie2, x + (h - 0.5) * 0.4, 0.6, z); m.scale.set(1.3, 0.6, 1.3); G.obstacles.add(m);
      } else if (d[t] === D.ARBRE) {
        G.obstacles.add(maille(G.geo.tronc, G.mat.tronc, x, 0.45, z));
        m = maille(G.geo.feuillage, h < 0.5 ? G.mat.feuillage : G.mat.feuillage2, x, 1.05, z); m.rotation.y = h * 6; G.obstacles.add(m);
        m = maille(G.geo.feuillage, G.mat.feuillage, x + 0.15, 1.42, z - 0.08); m.scale.setScalar(0.62); G.obstacles.add(m);
        for (var p = 0; p < 3; p++) { var a = h * 6 + p * 2.1; G.obstacles.add(maille(G.geo.pomme, G.mat.pomme, x + Math.cos(a) * 0.4, 1.0 + p * 0.09, z + Math.sin(a) * 0.4)); }
      } else if (d[t] === D.KIOSQUE) kiosque.push([x, z]);
    }
    if (kiosque.length) {
      var kx = 0, kz = 0; kiosque.forEach(function (q) { kx += q[0]; kz += q[1]; }); kx /= kiosque.length; kz /= kiosque.length;
      var k = new T3.Group(); k.position.set(kx, 0, kz);
      k.add(maille(G.geo.sol, G.mat.blanc, 0, 0.18, 0));
      for (var c = 0; c < 6; c++) { var b = c / 6 * PI * 2 + 0.3; k.add(maille(G.geo.colonne, G.mat.blanc, Math.cos(b) * 0.85, 0.75, Math.sin(b) * 0.85)); }
      var toit = maille(G.geo.toit, G.mat.toit, 0, 1.65, 0); k.add(toit);
      k.add(maille(G.geo.pointe, G.mat.blanc, 0, 2.05, 0));
      G.obstacles.add(k);
    }
    if (J.W !== W) { J.W = W; cloture(W); decor(W); }
  }

  function cloture(W) {
    vider(G.cloture);
    var m = W / 2 + 0.25, n = W + 1;
    for (var s = 0; s < 4; s++) {
      for (var i = 0; i <= n; i++) {
        var a = -m + (2 * m) * i / n, x = s < 2 ? a : (s === 2 ? -m : m), z = s < 2 ? (s === 0 ? -m : m) : a;
        G.cloture.add(maille(G.geo.poteau, G.mat.bois, x, 0.21, z));
      }
      for (var r = 0; r < 2; r++) {
        var pl = maille(G.geo.planche, G.mat.bois, s < 2 ? 0 : (s === 2 ? -m : m), 0.18 + r * 0.16, s < 2 ? (s === 0 ? -m : m) : 0);
        pl.scale.x = 2 * m; if (s >= 2) pl.rotation.y = PI / 2;
        G.cloture.add(pl);
      }
    }
  }
  // Arbres et buissons autour (toujours les mêmes pour une taille de jardin).
  function decor(W) {
    vider(G.decor);
    var m = W / 2 + 1.4;
    for (var k = 0; k < 46; k++) {
      var h = hash(k * 31 + W), h2 = hash(k * 17 + 5), a = k / 46 * PI * 2 + h * 0.2, r = m + 1 + h2 * 9;
      var x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r;
      if (Math.abs(x) < m + 0.6 && Math.abs(z) < m + 0.6) continue;
      if (h < 0.55) {
        var t = new T3.Group(); t.position.set(x, 0, z); var s = 1.2 + h2 * 1.3; t.scale.setScalar(s);
        t.add(maille(G.geo.tronc, G.mat.tronc, 0, 0.35, 0));
        var f = maille(G.geo.feuillage, h2 < 0.5 ? G.mat.feuillage : G.mat.feuillage2, 0, 0.95, 0); f.rotation.y = h * 5; t.add(f);
        G.decor.add(t);
      } else {
        var b = maille(G.geo.boule, G.mat.haie2, x, 0.15, z); b.scale.set(1.6 + h2, 1.1, 1.6 + h2); G.decor.add(b);
      }
    }
  }

  // Couleur d'une dalle : terre (deux tons en damier), pelouse sous un obstacle, ou pastel de l'équipe.
  function couleurDalle(e, t, v) {
    if (v < 0) return coul.setHex(0x6fb44a);
    if (v === 0) { var i = t % e.W, j = (t - i) / e.W; return coul.setHex((i + j) & 1 ? 0x8f603b : 0x9a6a42); }
    coul.setHex(F.couleur(e, v - 1));
    return coul.lerp(coul2.setHex(0xffffff), 0.42);
  }
  function poserDalle(e, t) {
    var W = e.W, i = t % W, j = (t - i) / W, v = e.g[t];
    tmp.position.set(cx(i, W), 0.08, cx(j, W)); tmp.rotation.set(0, 0, 0);
    tmp.scale.set(1, 1, 1);
    if (v < 0 && e.d[t] === D.EAU) tmp.scale.set(0.001, 0.001, 0.001);
    tmp.updateMatrix(); G.dalles.setMatrixAt(t, tmp.matrix);
    G.dalles.setColorAt(t, couleurDalle(e, t, v));
  }
  // Fleurs d'une case, à la taille s (0 : cachées).
  function poserFleurs(e, t, s, maintenant) {
    var W = e.W, i = t % W, j = (t - i) / W, x = cx(i, W), z = cx(j, W);
    for (var f = 0; f < FLEURS; f++) {
      var h = hash(t * 3 + f + 11), a = f / FLEURS * PI * 2 + hash(t + 7) * 6, r = 0.2 + 0.06 * h;
      var fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r, k = t * FLEURS + f, sc = s * (0.95 + 0.3 * h);
      var bal = maintenant ? Math.sin(maintenant * 2 + t * 0.7 + f) * 0.06 : 0;
      tmp.position.set(fx, 0.2 + 0.03 * h, fz); tmp.rotation.set(bal, h * 6, bal * 0.5); tmp.scale.setScalar(sc || 0.0001); tmp.updateMatrix();
      G.petales.setMatrixAt(k, tmp.matrix);
      tmp.position.y += 0.03 * sc; tmp.scale.setScalar((sc || 0.0001) * (0.9 + 0.2 * h)); tmp.updateMatrix();
      G.coeurs.setMatrixAt(k, tmp.matrix);
    }
    tmp.position.set(x, 0.17, z); tmp.rotation.set(0, hash(t + 3) * 6, 0); tmp.scale.setScalar(Math.max(0.0001, Math.min(1, s * 1.4))); tmp.updateMatrix();
    G.feuilles.setMatrixAt(t, tmp.matrix);
  }
  function teindreFleurs(e, t, v) {
    if (v > 0) coul.setHex(F.couleur(e, v - 1)); else coul.setHex(0xffffff);
    for (var f = 0; f < FLEURS; f++) G.petales.setColorAt(t * FLEURS + f, coul);
  }
  function majTout() {
    G.dalles.instanceMatrix.needsUpdate = true; if (G.dalles.instanceColor) G.dalles.instanceColor.needsUpdate = true;
    G.petales.instanceMatrix.needsUpdate = true; if (G.petales.instanceColor) G.petales.instanceColor.needsUpdate = true;
    G.coeurs.instanceMatrix.needsUpdate = true; G.feuilles.instanceMatrix.needsUpdate = true;
  }

  // Nouvelle manche (ou nouvelle partie) : tout le jardin est repeint.
  function nouveauJardin(e, maintenant) {
    batir(e);
    var N = e.W * e.H;
    G.dalles.count = N; G.feuilles.count = N; G.petales.count = N * FLEURS; G.coeurs.count = N * FLEURS;
    J.vu = []; J.depuis = []; J.anim = [];
    for (var t = 0; t < N; t++) {
      var v = e.g[t];
      J.vu.push(v); J.depuis.push(maintenant - 1);
      poserDalle(e, t); teindreFleurs(e, t, v); poserFleurs(e, t, v > 0 ? 1 : 0, 0);
    }
    majTout();
    cadre.cle = '';
  }
  // Une case a changé : dalle repeinte, fleurs qui poussent (en vague depuis le centre d'une boucle).
  function majCases(e, maintenant) {
    var g = e.g, N = g.length, change = false, W = e.W;
    var vague = maintenant - J.vagueT < 0.15, vi = J.vagueC % W, vj = (J.vagueC - vi) / W;
    for (var t = 0; t < N; t++) {
      var v = g[t];
      if (v === J.vu[t]) continue;
      var avant = J.vu[t];
      J.vu[t] = v; change = true;
      poserDalle(e, t); teindreFleurs(e, t, v);
      var retard = 0;
      if (vague) { var i = t % W, j = (t - i) / W; retard = Math.sqrt((i - vi) * (i - vi) + (j - vj) * (j - vj)) * 0.035; }
      J.depuis[t] = maintenant + retard;
      if (J.anim.indexOf(t) < 0) J.anim.push(t);
      if (avant > 0 && v > 0) J.depuis[t] -= 0.08;          // fleurs volées : elles repoussent plus vite
    }
    if (change) { G.dalles.instanceMatrix.needsUpdate = true; if (G.dalles.instanceColor) G.dalles.instanceColor.needsUpdate = true; if (G.petales.instanceColor) G.petales.instanceColor.needsUpdate = true; }
    if (J.anim.length) {
      for (var a = J.anim.length - 1; a >= 0; a--) {
        var u = J.anim[a], x = (maintenant - J.depuis[u]) / 0.42;
        var s = J.vu[u] > 0 ? (x <= 0 ? 0 : rebond(x)) : 0;
        poserFleurs(e, u, s, 0);
        if (x >= 1) J.anim.splice(a, 1);
      }
      G.petales.instanceMatrix.needsUpdate = true; G.coeurs.instanceMatrix.needsUpdate = true; G.feuilles.instanceMatrix.needsUpdate = true;
    }
  }
  S.vague = function (centre) { J.vagueT = performance.now() / 1000; J.vagueC = centre; };

  // --- Caméra : cadre tout le jardin dans la place libre de l'écran -----------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 0.95 };
  function projeteDans(d, tz, elev, W, bornes) {
    var cam = R.camera, m = W / 2 + 0.6;
    cam.position.set(0, Math.sin(elev) * d, tz + Math.cos(elev) * d);
    cam.lookAt(0, 0, tz);
    cam.updateMatrixWorld();
    var pts = [[-m, 0, -m], [m, 0, -m], [-m, 0, m], [m, 0, m], [-m, 1.7, -m], [m, 1.7, -m]];
    var ymin = 9, ymax = -9, ok = true;
    for (var k = 0; k < pts.length; k++) {
      v3.set(pts[k][0], pts[k][1], pts[k][2]).project(cam);
      if (v3.x < -bornes.x || v3.x > bornes.x) ok = false;
      if (v3.y < ymin) ymin = v3.y; if (v3.y > ymax) ymax = v3.y;
    }
    if (ymin < bornes.bas || ymax > bornes.haut) ok = false;
    return { ok: ok, ymin: ymin, ymax: ymax };
  }
  function cadrer(W) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = W + ':' + l + ':' + h;
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 46 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.17 : 0.95;
    var hautPx = portrait ? (l < 520 ? 104 : 90) : (h < 520 ? 52 : 80), basPx = portrait ? 26 : 14;
    var bornes = { x: 1 - 2 * 8 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var tz = 0, d = 30;
    for (var passe = 0; passe < 4; passe++) {
      var lo = 4, hi = 220;
      for (var it = 0; it < 28; it++) { var mi = (lo + hi) / 2; if (projeteDans(mi, tz, elev, W, bornes).ok) hi = mi; else lo = mi; }
      d = hi;
      var r = projeteDans(d, tz, elev, W, bornes);
      var milieu = (bornes.haut + bornes.bas) / 2, ecart = (r.ymin + r.ymax) / 2 - milieu;
      tz -= ecart * d * 0.32;          // trop haut à l'écran (écart > 0) : la cible recule, le jardin descend
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  function placerCamera(W, orbite) {
    cadrer(W);
    var cam = R.camera, d = cadre.d, el = cadre.elev;
    if (orbite === undefined) { cam.position.set(0, Math.sin(el) * d, cadre.tz + Math.cos(el) * d); cam.lookAt(0, 0, cadre.tz); return; }
    var dd = d * 0.95, hz = Math.cos(el * 0.92) * dd;
    cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.92) * dd, Math.cos(orbite) * hz);
    cam.lookAt(0, 0, 0);
  }
  // Point du monde → pixels à l'écran (null s'il est derrière la caméra).
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranCase = function (e, t) { var i = t % e.W, j = (t - i) / e.W; return ecran(cx(i, e.W), 0.4, cx(j, e.W)); };
  S.ecranJardinier = function (e, c) { var j = G.jardiniers[c]; return ecran(j.px, 1.6, j.pz); };

  // --- Bonus ------------------------------------------------------------------------------------------
  var bonusMeshes = {};
  function modeleBonus(type) {
    var g = new T3.Group(), m;
    if (type === O.B_ARROSOIR) {
      var bleu = lambert(0x3d9bff, { emissive: 0x0b2a55 });
      g.add(maille(new T3.CylinderGeometry(0.17, 0.19, 0.26, 12), bleu, 0, 0, 0));
      m = maille(new T3.CylinderGeometry(0.035, 0.05, 0.34, 8), bleu, 0, 0.06, 0.2); m.rotation.x = 1.0; g.add(m);
      m = maille(new T3.SphereGeometry(0.07, 8, 5), lambert(0xd6e9ff), 0, 0.17, 0.34); m.scale.set(1, 0.5, 1); g.add(m);
      m = maille(new T3.TorusGeometry(0.12, 0.025, 6, 14, PI), bleu, 0, 0.16, -0.05); m.rotation.y = PI / 2; g.add(m);
    } else if (type === O.B_TURBO) {
      var sac = lambert(0xffb347, { emissive: 0x553000 });
      m = maille(new T3.SphereGeometry(0.2, 12, 9), sac, 0, 0, 0); m.scale.set(1, 1.15, 0.85); g.add(m);
      g.add(maille(new T3.ConeGeometry(0.1, 0.14, 8), sac, 0, 0.27, 0));
      g.add(maille(new T3.TorusGeometry(0.07, 0.02, 6, 12), lambert(0xe2574c), 0, 0.2, 0));
      for (var k = 0; k < 5; k++) { var a = k / 5 * PI * 2; g.add(maille(new T3.IcosahedronGeometry(0.035, 0), basique(0xfff36a), Math.cos(a) * 0.3, 0.05 + (k & 1) * 0.12, Math.sin(a) * 0.3)); }
    } else {
      var bois = lambert(0xb07a44), metal = lambert(0xdde5ec, { emissive: 0x2a3540 });
      g.add(maille(new T3.CylinderGeometry(0.028, 0.028, 0.52, 7), bois, 0, 0.12, 0));
      g.add(maille(new T3.BoxGeometry(0.2, 0.04, 0.05), lambert(0xe2574c), 0, 0.39, 0));
      m = maille(new T3.BoxGeometry(0.22, 0.24, 0.04), metal, 0, -0.24, 0); g.add(m);
      g.rotation.z = 0.35;
    }
    var socle = new T3.Group();
    var halo = maille(new T3.CircleGeometry(0.42, 20), basique(type === O.B_ARROSOIR ? 0x9fd2ff : type === O.B_TURBO ? 0xffe08a : 0xf0f4f8, { transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.19, 0);
    halo.rotation.x = -PI / 2;
    socle.add(halo);
    var porte = new T3.Group(); porte.add(g); socle.add(porte);
    socle.scale.setScalar(1.25);
    return { g: socle, porte: porte, halo: halo };
  }
  function majBonus(e, maintenant) {
    var vus = {};
    for (var b = 0; b < e.bo.length; b++) {
      var x = e.bo[b], id = x[0], m = bonusMeshes[id];
      vus[id] = 1;
      if (!m) { m = bonusMeshes[id] = modeleBonus(x[1]); m.ne = maintenant; G.bonus.add(m.g); var i = x[2] % e.W, j = (x[2] - i) / e.W; m.g.position.set(cx(i, e.W), 0, cx(j, e.W)); }
      var age = maintenant - m.ne, reste = (x[3] - e.k) * O.TICK / 1000;
      m.porte.position.y = 0.5 + Math.sin(maintenant * 3 + id) * 0.08;
      m.porte.rotation.y = maintenant * 1.6 + id;
      var s = rebond(age / 0.4);
      m.porte.scale.setScalar(Math.max(0.001, s));
      m.halo.material.opacity = 0.35 + 0.25 * Math.sin(maintenant * 5);
      m.g.visible = reste > 2 || Math.floor(maintenant * 6) % 2 === 0;
    }
    Object.keys(bonusMeshes).forEach(function (id) { if (!vus[id]) { G.bonus.remove(bonusMeshes[id].g); delete bonusMeshes[id]; } });
  }
  function viderBonus() { Object.keys(bonusMeshes).forEach(function (id) { G.bonus.remove(bonusMeshes[id].g); delete bonusMeshes[id]; }); }

  // --- Jardiniers à l'écran ----------------------------------------------------------------------------
  function majJardiniers(e, prec, alpha, moi, maintenant, dt) {
    var W = e.W, k = e.k;
    for (var c = 0; c < O.CAMPS; c++) {
      var j = G.jardiniers[c], vis = c < e.nc && !!e.ac[c];
      j.g.visible = vis;
      if (!vis) continue;
      habiller(j, F.couleur(e, c), e.st[c]);
      var x = e.x[c], y = e.y[c];
      if (prec && prec.x && prec.W === W && prec.man === e.man) {
        var x0 = prec.x[c], y0 = prec.y[c];
        if (Math.abs(x - x0) < 2 * U && Math.abs(y - y0) < 2 * U) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = px(x, W), wz = px(y, W);
      var dx = wx - j.px, dz = wz - j.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      j.px = wx; j.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      j.vitesse += (v - j.vitesse) * Math.min(1, dt * 10);
      if (dist > 0.002) {
        var cible = Math.atan2(dx, dz), ec = cible - j.cap;
        while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
        j.cap += ec * Math.min(1, dt * 14);
      }
      j.g.position.set(wx, 0, wz);
      j.corps.rotation.y = j.cap;
      var marche = Math.min(1, j.vitesse / 2.5);
      j.phase += dt * (6 + j.vitesse * 3.2);
      var sw = Math.sin(j.phase) * 0.6 * marche;
      j.jambeG.rotation.x = sw; j.jambeD.rotation.x = -sw;
      j.mainG.position.z = 0.02 - sw * 0.1; j.mainD.position.z = 0.02 + sw * 0.1;
      j.corps.position.y = Math.abs(Math.sin(j.phase)) * 0.05 * marche + (1 - marche) * Math.sin(maintenant * 2 + c) * 0.01;
      var pelle = e.pe[c] > k, turbo = e.tu[c] > k;
      j.pelle.visible = pelle;
      j.arrosoir.visible = !pelle;
      var estMoi = c === moi;
      var pulse = estMoi ? 1.12 + 0.1 * Math.sin(maintenant * 5) : 0.95;
      j.anneau.scale.setScalar(pulse);
      j.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      j.anneau.material.opacity = estMoi ? 1 : 0.85;
      if (turbo && marche > 0.3 && Math.random() < dt * 22) emettre(wx, 0.3, wz, 0xfff36a, 1, 0.9, 0.5);
      if (pelle && Math.random() < dt * 6) emettre(wx, 0.7, wz, 0xdde5ec, 1, 0.6, 0.4);
    }
  }

  // Étiquette « Toi » au-dessus de son jardinier.
  var etiq = null;
  function majEtiquette(e, moi) {
    if (!etiq) { etiq = F.creer('div', 'etiq3d moi'); document.getElementById('etiquettes').appendChild(etiq); }
    if (moi === null || moi === undefined || moi < 0 || !e.ac[moi]) { etiq.style.display = 'none'; return; }
    etiq.textContent = F.T('nom.toi');
    var j = G.jardiniers[moi], p = ecran(j.px, 1.55, j.pz);
    if (!p) { etiq.style.display = 'none'; return; }
    etiq.style.display = 'block';
    etiq.style.left = p.x + 'px'; etiq.style.top = p.y + 'px';
  }

  function cleJardin(e) { return e.man + ':' + e.jd + ':' + e.W + ':' + e.ma.join(','); }
  function suivreJardin(e, maintenant) {
    var cle = cleJardin(e);
    if (cle !== J.cle) { J.cle = cle; viderBonus(); nouveauJardin(e, maintenant); }
    else majCases(e, maintenant);
  }

  // L'eau scintille doucement.
  function eau(maintenant) { G.mat.eau.emissive.setHex(0x0d3c66).multiplyScalar(0.8 + 0.35 * Math.sin(maintenant * 1.7)); }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { J.cle = ''; cadre.cle = ''; if (e) suivreJardin(e, performance.now() / 1000); };
  S.quitter = function () { if (etiq) etiq.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000;
    suivreJardin(e, maintenant);
    placerCamera(e.W);
    majJardiniers(e, prec, alpha, M ? M.moi : -1, maintenant, dt);
    majBonus(e, maintenant);
    majParticules(dt);
    eau(maintenant);
    majEtiquette(e, M ? M.moi : -1);
  };

  // --- Menus : un jardin vivant derrière les écrans (quatre robots jouent) ------------------------------
  var demo = { s: null, acc: 0, angle: 0.4, graine: 7 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { camps: 4, ctl: [2, 3, 2, 3] });
    // On saute le compte à rebours et le début : le jardin est déjà bien fleuri.
    for (var k = 0; k < O.PREPARATION + 260; k++) demo.s.avancer([]);
    demo.acc = 0; J.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000;
    if (etiq) etiq.style.display = 'none';
    suivreJardin(e, maintenant);
    demo.angle += dt * 0.06;
    placerCamera(e.W, Math.sin(demo.angle) * 0.5);
    majJardiniers(e, demo.s.prec, demo.acc / tickS, -1, maintenant, dt);
    majBonus(e, maintenant);
    majParticules(dt);
    eau(maintenant);
  };

  // --- Affiche (window.JEL_AFFICHE) : un jardinier en grand au milieu de ses fleurs ---------------------
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261217, { mode: 'chacun4', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 700; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000;
    J.cle = '';
    suivreJardin(e, maintenant - 5);
    for (var c = 0; c < O.CAMPS; c++) G.jardiniers[c].px = px(e.x[c], e.W), G.jardiniers[c].pz = px(e.y[c], e.W);
    majJardiniers(e, null, 1, -1, maintenant, 0.016);
    // Le héros : le jardinier 0, de face, en pleine course, arrosoir en main.
    var j = G.jardiniers[0];
    j.cap = 0.5; j.corps.rotation.y = 0.5; j.phase = 1.2;
    j.jambeG.rotation.x = 0.55; j.jambeD.rotation.x = -0.55; j.corps.position.y = 0.04;
    j.anneau.visible = false;
    // Bonus en vue, pétales qui volent.
    var b = modeleBonus(O.B_ARROSOIR); b.g.position.set(j.px + 1.3, 0, j.pz - 0.9); b.porte.position.y = 0.55; b.porte.rotation.y = 0.8; G.bonus.add(b.g);
    // Pétales autour du héros, jamais entre lui et l'objectif (même affiche à chaque fois).
    var graine = 12345, n = 0;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    while (n < 26) {
      var ang = hasard() * Math.PI * 2, r = 0.9 + hasard() * 1.6, dx = Math.cos(ang) * r, dz = Math.sin(ang) * r;
      if (dx * 0.35 + dz * 0.94 > -0.1) continue;          // côté de l'objectif : on écarte
      emettre(j.px + dx, 0.5 + hasard() * 1.5, j.pz + dz, F.couleur(e, n & 3), 1, 0.01, 30);
      n++;
    }
    majParticules(0.001);
    var cam = R.camera, l = R.l || 600, h = R.h || 800;
    cam.fov = l < h ? 44 : 36; cam.aspect = l / h; cam.updateProjectionMatrix();
    cam.position.set(j.px + 1.1, 2.15, j.pz + 2.9);
    cam.lookAt(j.px - 0.25, 0.65, j.pz - 0.6);
    R.scene.fog.near = 30; R.scene.fog.far = 90;
  };
})();
