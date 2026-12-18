/*
 * 20-scene (Comètes Rebondissantes) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une station spatiale en forme de polygone (4 ou 8 côtés) flotte au-dessus d'une planète ; chaque
 * porte est gardée par un petit robot qui tient un bouclier d'énergie ; les comètes laissent une traînée
 * à la couleur du dernier robot qui les a touchées. Caméra fixe en plongée, derrière la porte du joueur :
 * sa porte est toujours en bas de l'écran (dans les menus, la caméra tourne lentement).
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, C = O.C, A = F.atelier;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coul2 = new T3.Color(), v3 = new T3.Vector3();
  var hash = F.hash;

  function lambert(c, o) { return new T3.MeshLambertMaterial(Object.assign({ color: c }, o || {})); }
  function basique(c, o) { return new T3.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function lueur(c, op) { return basique(c, { transparent: true, opacity: op === undefined ? 0.6 : op, depthWrite: false, blending: T3.AdditiveBlending }); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function rebond(t) { t = Math.max(0, Math.min(1, t)); var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function vider(gr) { while (gr.children.length) gr.remove(gr.children[0]); }

  // Repère d'un côté dans la scène : normale sortante (ox, oz) et tangente (tx, tz).
  function axe(Sc, s) { var a = O.axes(Sc, s); return { ox: a[0] / 1024, oz: a[1] / 1024, tx: a[2] / 1024, tz: a[3] / 1024 }; }
  function pointCote(a, z, t) { return [a.ox * z + a.tx * t, a.oz * z + a.tz * t]; }

  // Polygone plat (éventail) de rayon r au sommet, à la hauteur y, avec coordonnées de texture.
  function polygone(Sc, r, y) {
    var pos = [0, y, 0], nor = [0, 1, 0], uv = [0.5, 0.5], idx = [], k;
    for (k = 0; k < Sc; k++) {
      var a = PI / 2 + PI / Sc + k * 2 * PI / Sc, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, y, z); nor.push(0, 1, 0); uv.push(0.5 + x / (2 * r), 0.5 + z / (2 * r));
    }
    for (k = 0; k < Sc; k++) idx.push(0, 1 + ((k + 1) % Sc), 1 + k);
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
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
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 600);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x070b22);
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
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent > 90 && R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel étoilé, planète, lumières -----------------------------------------------------
  var G = S.G = {};
  function textureSol() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 512;
    var c = cv.getContext('2d');
    var g = c.createRadialGradient(256, 256, 20, 256, 256, 300);
    g.addColorStop(0, '#3a4a86'); g.addColorStop(0.6, '#283464'); g.addColorStop(1, '#1d2550');
    c.fillStyle = g; c.fillRect(0, 0, 512, 512);
    // Plaques de la station.
    c.strokeStyle = 'rgba(150,180,255,0.16)'; c.lineWidth = 2;
    for (var i = 0; i <= 512; i += 42.7) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 512); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(512, i); c.stroke(); }
    c.fillStyle = 'rgba(160,190,255,0.22)';
    for (var a = 0; a <= 512; a += 42.7) for (var b = 0; b <= 512; b += 42.7) { c.beginPath(); c.arc(a, b, 2.2, 0, PI * 2); c.fill(); }
    // Cercles et étoile au centre (là où naissent les comètes).
    c.strokeStyle = 'rgba(140,220,255,0.35)'; c.lineWidth = 5;
    c.beginPath(); c.arc(256, 256, 46, 0, PI * 2); c.stroke();
    c.lineWidth = 2; c.beginPath(); c.arc(256, 256, 70, 0, PI * 2); c.stroke();
    c.strokeStyle = 'rgba(140,220,255,0.12)'; c.lineWidth = 3; c.beginPath(); c.arc(256, 256, 160, 0, PI * 2); c.stroke();
    c.fillStyle = 'rgba(170,230,255,0.5)';
    c.beginPath();
    for (var k = 0; k < 10; k++) { var r = k & 1 ? 12 : 30, an = k * PI / 5 - PI / 2; c[k ? 'lineTo' : 'moveTo'](256 + Math.cos(an) * r, 256 + Math.sin(an) * r); }
    c.closePath(); c.fill();
    var t = new T3.CanvasTexture(cv);
    t.colorSpace = T3.SRGBColorSpace;
    return t;
  }
  function textureTourbillon() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128;
    var c = cv.getContext('2d');
    var g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 5;
    for (var b = 0; b < 3; b++) {
      c.beginPath();
      for (var i = 0; i <= 40; i++) { var r = 6 + i * 1.4, a = b * 2.09 + i * 0.16; c[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
      c.stroke();
    }
    return new T3.CanvasTexture(cv);
  }
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xc8d8ff, 0x3a2f66, 1.5); sc.add(G.hemi);
    G.soleil = new T3.DirectionalLight(0xfff0dc, 1.7); G.soleil.position.set(0.4, 1, 0.3); sc.add(G.soleil);
    G.contre = new T3.DirectionalLight(0x8fb4ff, 0.55); G.contre.position.set(-0.6, 0.35, -0.5); sc.add(G.contre);

    // Étoiles.
    var pos = [], col = [];
    for (var i = 0; i < 900; i++) {
      var u = hash(i * 3 + 1) * 2 - 1, th = hash(i * 3 + 2) * PI * 2, r = 220 + hash(i * 7) * 60, q = Math.sqrt(1 - u * u);
      pos.push(Math.cos(th) * q * r, u * r * 0.8 - 20, Math.sin(th) * q * r);
      var b = 0.55 + hash(i * 11) * 0.45, teinte = hash(i * 13);
      col.push(b * (teinte < 0.2 ? 1 : 0.85), b * 0.9, b * (teinte > 0.8 ? 0.7 : 1));
    }
    var ge = new T3.BufferGeometry();
    ge.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    ge.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    G.etoiles = new T3.Points(ge, new T3.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true }));
    sc.add(G.etoiles);
    // Planète lointaine sous la station, avec son anneau, et une petite lune.
    G.planete = new T3.Group();
    G.planete.add(maille(new T3.SphereGeometry(46, 40, 28), lambert(0x6a5bd8, { emissive: 0x1a1240 })));
    var bande = maille(new T3.SphereGeometry(46.4, 40, 10, 0, PI * 2, PI * 0.42, PI * 0.1), lambert(0x9a8bff, { transparent: true, opacity: 0.55 }));
    G.planete.add(bande);
    var anneau = maille(new T3.RingGeometry(58, 80, 64), lambert(0xc3b6ff, { side: T3.DoubleSide, transparent: true, opacity: 0.45 }));
    anneau.rotation.x = -PI / 2 + 0.25; G.planete.add(anneau);
    G.planete.position.set(-30, -78, -70); G.planete.rotation.z = 0.25;
    sc.add(G.planete);
    G.lune = maille(new T3.IcosahedronGeometry(6, 2), lambert(0xd8d2c8, { flatShading: true }), 70, 30, -120);
    sc.add(G.lune);

    G.station = new T3.Group(); sc.add(G.station);
    G.obstacles = new T3.Group(); sc.add(G.obstacles);
    G.robots = []; for (var c = 0; c < O.CAMPS; c++) { var ro = robot(c); G.robots.push(ro); sc.add(ro.g); }
    G.cometes = new T3.Group(); sc.add(G.cometes);
    G.texSol = textureSol();
    G.texTourbillon = textureTourbillon();
    construireParticules();
    G.geo = {
      asteroide: new T3.IcosahedronGeometry(1, 1), caillou: new T3.IcosahedronGeometry(1, 0), sphere: new T3.SphereGeometry(1, 24, 16),
      cylindre: new T3.CylinderGeometry(1, 1, 1, 18), anneau: new T3.RingGeometry(1.25, 1.75, 40), tore: new T3.TorusGeometry(1, 0.12, 10, 36),
      boite: new T3.BoxGeometry(1, 1, 1), disque: new T3.CircleGeometry(1, 32), coeur: new T3.SphereGeometry(1, 16, 12),
    };
    G.mat = {
      roche: lambert(0x8c7f74, { flatShading: true }), roche2: lambert(0x6f655e, { flatShading: true }),
      metal: lambert(0xc9d3e6), metalSombre: lambert(0x56628a), bord: lambert(0x6c7bb0), lampe: basique(0x9ff1ff),
      lune: lambert(0xcfd3dc, { flatShading: true }), planeteA: lambert(0xff9a52, { emissive: 0x3a1600 }), planeteB: lambert(0x45d1c2, { emissive: 0x062a26 }),
      anneauP: lambert(0xffe3b0, { side: T3.DoubleSide, transparent: true, opacity: 0.8 }),
    };
  }

  // --- Petit robot gardien ------------------------------------------------------------------------------
  var TEINTES = [0xeef3fb, 0xfff2d8, 0xdff7ef, 0xf3e6ff];
  var YEUX = [0x8ff6ff, 0xfff38a, 0xb6ff9e, 0xffb3e0];
  function robot(c) {
    var g = new T3.Group(), corps = new T3.Group(), mat = lambert(TEINTES[0]), equipe = lambert(0x3d8bff, { emissive: 0x0a1a40 });
    g.add(corps);
    var tete = maille(new T3.SphereGeometry(0.34, 20, 14), mat, 0, 0, 0); tete.scale.set(1, 0.92, 1); corps.add(tete);
    var ceinture = maille(new T3.TorusGeometry(0.335, 0.06, 8, 26), equipe, 0, -0.06, 0); ceinture.rotation.x = PI / 2; corps.add(ceinture);
    var visiere = maille(new T3.SphereGeometry(0.3, 18, 10, -PI * 0.38, PI * 0.76, PI * 0.28, PI * 0.36), basique(0x16213f), 0, 0.03, 0.06);
    corps.add(visiere);
    var oeil = basique(YEUX[0]);
    var oeilG = maille(new T3.SphereGeometry(0.05, 10, 8), oeil, -0.1, 0.06, 0.33), oeilD = maille(oeilG.geometry, oeil, 0.1, 0.06, 0.33);
    oeilG.scale.set(1, 1.35, 0.5); oeilD.scale.set(1, 1.35, 0.5);
    corps.add(oeilG); corps.add(oeilD);
    // Coiffes : antenne, oreilles, hélice, crête (d'après l'apparence tirée par la simulation).
    var coiffes = [];
    var c0 = new T3.Group(); c0.add(maille(new T3.CylinderGeometry(0.018, 0.018, 0.22, 6), lambert(0x9aa6c4), 0, 0.4, 0)); c0.add(maille(new T3.SphereGeometry(0.06, 10, 8), equipe, 0, 0.53, 0)); coiffes.push(c0);
    var c1 = new T3.Group(); [-1, 1].forEach(function (s) { var o = maille(new T3.ConeGeometry(0.08, 0.18, 8), equipe, s * 0.2, 0.32, 0); o.rotation.z = -s * 0.5; c1.add(o); }); coiffes.push(c1);
    var c2 = new T3.Group(); c2.add(maille(new T3.CylinderGeometry(0.02, 0.02, 0.12, 6), lambert(0x9aa6c4), 0, 0.36, 0));
    var helice = new T3.Group(); helice.position.y = 0.43; [0, 1].forEach(function (q) { var p = maille(new T3.BoxGeometry(0.42, 0.015, 0.06), equipe); p.rotation.y = q * PI / 2; helice.add(p); }); c2.add(helice); coiffes.push(c2);
    var c3 = new T3.Group(); for (var q = 0; q < 3; q++) { var cr = maille(new T3.SphereGeometry(0.06, 8, 6), equipe, 0, 0.32 + q * 0.02, -0.12 + q * 0.12); cr.scale.set(0.6, 1.3, 1); c3.add(cr); } coiffes.push(c3);
    coiffes.forEach(function (h) { corps.add(h); });
    // Bras et mains (ils tiennent le bouclier).
    var mainG = maille(new T3.SphereGeometry(0.075, 10, 8), mat, -0.38, -0.08, 0.3), mainD = maille(mainG.geometry, mat, 0.38, -0.08, 0.3);
    corps.add(mainG); corps.add(mainD);
    // Réacteur sous le robot, petite flamme.
    corps.add(maille(new T3.ConeGeometry(0.13, 0.16, 12), lambert(0x7d89aa), 0, -0.36, 0));
    var flamme = maille(new T3.ConeGeometry(0.09, 0.32, 10), lueur(0xffb347, 0.85), 0, -0.56, 0); flamme.rotation.x = PI; corps.add(flamme);
    // Bouclier d'énergie : lame translucide et liseré lumineux.
    var bouclier = new T3.Group();
    // Vu presque d'en haut : une barre épaisse au liseré blanc, et une bande de lumière au sol devant elle.
    var lame = maille(new T3.BoxGeometry(1, 0.34, 0.34), basique(0x3d8bff, { transparent: true, opacity: 0.8, depthWrite: false }));
    var lisere = maille(new T3.BoxGeometry(1.02, 0.06, 0.36), basique(0xffffff), 0, 0.19, 0);
    var lisere2 = maille(new T3.BoxGeometry(1.02, 0.05, 0.36), lisere.material, 0, -0.19, 0);
    var halo = maille(new T3.BoxGeometry(1.08, 0.8, 0.6), lueur(0x3d8bff, 0.0));
    var solB = maille(new T3.PlaneGeometry(1, 0.7), lueur(0x3d8bff, 0.22), 0, -0.5, 0.3);
    solB.rotation.x = -PI / 2;
    bouclier.add(lame); bouclier.add(lisere); bouclier.add(lisere2); bouclier.add(halo); bouclier.add(solB);
    // Ombre et anneau au sol.
    var ombre = maille(new T3.CircleGeometry(0.44, 18), basique(0x05081a, { transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.02, 0);
    ombre.rotation.x = -PI / 2;
    var anneauSol = maille(new T3.RingGeometry(0.52, 0.64, 26), basique(0xffffff, { transparent: true, opacity: 0.9, depthWrite: false }), 0, 0.03, 0);
    anneauSol.rotation.x = -PI / 2;
    g.add(ombre); g.add(anneauSol); g.add(bouclier);
    corps.scale.setScalar(1.3);
    g.visible = false;
    return { g: g, corps: corps, mat: mat, equipe: equipe, oeil: oeil, coiffes: coiffes, helice: helice, flamme: flamme, mainG: mainG, mainD: mainD,
      bouclier: bouclier, lame: lame, lisere: lisere, halo: halo, solB: solB, anneau: anneauSol, ombre: ombre, tenue: -1, pp: 0, choc: -9, px: 0, pz: 0, hp: [] };
  }
  function habiller(ro, couleur, st) {
    ro.equipe.color.setHex(couleur);
    ro.equipe.emissive.setHex(couleur).multiplyScalar(0.25);
    ro.lame.material.color.setHex(couleur);
    ro.halo.material.color.setHex(couleur);
    ro.solB.material.color.setHex(couleur);
    if (st !== ro.tenue) {
      ro.tenue = st;
      ro.coiffes.forEach(function (h, i) { h.visible = i === (st & 3); });
      ro.mat.color.setHex(TEINTES[(st >> 2) & 3]);
      ro.oeil.color.setHex(YEUX[(st >> 4) & 3]);
    }
  }

  // --- Particules (étincelles) ---------------------------------------------------------------------------------
  var NP = 220, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.07, 0), basique(0xffffff, { transparent: true, opacity: 0.95, depthWrite: false, blending: T3.AdditiveBlending }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.3 + Math.random() * 0.9);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 0.9; p.g = gravite === undefined ? 3 : gravite;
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
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.5)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }

  // --- La station d'une manche ---------------------------------------------------------------------------
  var ST = { cle: '', Sc: 0, portails: [], lunes: [], fixes: [] };
  var COULEURS_PORTAILS = [0x5ff3ff, 0xff7af0, 0xb6ff5c, 0xffb347];
  function batir(e) {
    var g = O.geom(e), Sc = e.S, Rw = g.R * K, Rv = Rw / Math.cos(PI / Sc), s, i, m;
    vider(G.station); vider(G.obstacles);
    ST.Sc = Sc; ST.portails = []; ST.lunes = []; ST.fixes = [];
    // Coque de la station sous le pont, et le pont.
    var coque = maille(new T3.CylinderGeometry(Rv + 0.4, Rv * 0.72, 1.6, Sc, 1, false, -PI / Sc), lambert(0x39456f), 0, -0.82, 0);
    G.station.add(coque);
    var dessous = maille(new T3.CylinderGeometry(Rv * 0.5, 0.6, 2.4, Sc, 1, false, -PI / Sc), lambert(0x2a3256), 0, -2.8, 0);
    G.station.add(dessous);
    G.station.add(maille(new T3.SphereGeometry(0.55, 14, 10), lueur(0x7fe3ff, 0.9), 0, -4.1, 0));
    // Hublots lumineux autour de la coque.
    for (s = 0; s < Sc; s++) {
      var aa = axe(Sc, s);
      for (var h = -1; h <= 1; h++) {
        var p = pointCote(aa, Rw + 0.2, h * Rw * Math.tan(PI / Sc) * 0.55);
        var hublot = maille(G.geo.sphere, lueur(0x9fe8ff, 0.8), p[0] * 0.98, -0.8, p[1] * 0.98);
        hublot.scale.setScalar(0.12); G.station.add(hublot);
      }
    }
    var pont = maille(polygone(Sc, Rv + 0.4, 0), lambert(0xffffff, { map: G.texSol }));
    G.station.add(pont);
    // Côtés : murs (hors des portes) et portes gardées.
    var mur = lambert(0x7f8fc4), haut = basique(0x9feaff), murSombre = lambert(0x4c5a8c);
    for (s = 0; s < Sc; s++) {
      var a = axe(Sc, s), ang = Math.atan2(a.tx, a.tz), MS = g.MS * K, c = e.qs[s], G2 = g.G * K;
      var morceaux = c >= 0 ? [[-MS - 0.3, -G2], [G2, MS + 0.3]] : [[-MS - 0.3, MS + 0.3]];
      morceaux.forEach(function (q) {
        var lg = q[1] - q[0], mi = (q[0] + q[1]) / 2, pc = pointCote(a, Rw + 0.18, mi);
        var b = maille(G.geo.boite, mur, pc[0], 0.32, pc[1]); b.scale.set(0.36, 0.64, lg); b.rotation.y = ang; G.station.add(b);
        var t2 = maille(G.geo.boite, haut, pc[0], 0.66, pc[1]); t2.scale.set(0.12, 0.05, lg); t2.rotation.y = ang; G.station.add(t2);
        var pied = maille(G.geo.boite, murSombre, pc[0] + a.ox * 0.1, 0.06, pc[1] + a.oz * 0.1); pied.scale.set(0.5, 0.12, lg); pied.rotation.y = ang; G.station.add(pied);
      });
      if (c < 0) continue;
      // Porte : plateforme du hangar à la couleur du gardien, rideau d'énergie, poteaux à lampe.
      var couleur = F.couleur(e, c);
      var pf = pointCote(a, Rw + 0.9, 0);
      var sombre = new T3.Color(couleur).multiplyScalar(0.5).getHex();
      var plate = maille(G.geo.boite, lambert(sombre, { emissive: sombre, emissiveIntensity: 0.2 }), pf[0], -0.05, pf[1]); plate.scale.set(1.8, 0.1, G2 * 2); plate.rotation.y = ang; G.station.add(plate);
      var fond = maille(G.geo.boite, murSombre, pointCote(a, Rw + 1.85, 0)[0], 0.45, pointCote(a, Rw + 1.85, 0)[1]); fond.scale.set(0.25, 0.9, G2 * 2 + 0.5); fond.rotation.y = ang; G.station.add(fond);
      var rideau = maille(G.geo.boite, lueur(couleur, 0.18), pointCote(a, Rw + 0.02, 0)[0], 0.35, pointCote(a, Rw + 0.02, 0)[1]); rideau.scale.set(0.04, 0.7, G2 * 2); rideau.rotation.y = ang; G.station.add(rideau);
      var ligne = maille(G.geo.boite, basique(couleur), pointCote(a, Rw, 0)[0], 0.02, pointCote(a, Rw, 0)[1]); ligne.scale.set(0.09, 0.02, G2 * 2); ligne.rotation.y = ang; G.station.add(ligne);
      // Rail du bouclier : la ligne où il glisse, devant la porte.
      var pr0 = pointCote(a, g.DP * K, 0);
      var rail = maille(G.geo.boite, basique(couleur, { transparent: true, opacity: 0.4, depthWrite: false }), pr0[0], 0.015, pr0[1]); rail.scale.set(0.05, 0.01, G2 * 2); rail.rotation.y = ang; G.station.add(rail);
      [-1, 1].forEach(function (cote) {
        var pp = pointCote(a, Rw, cote * G2), r = O.POTEAU * K;
        var po = maille(G.geo.cylindre, G.mat.metal, pp[0], 0.45, pp[1]); po.scale.set(r, 0.9, r); G.station.add(po);
        var la = maille(G.geo.sphere, basique(couleur), pp[0], 0.95, pp[1]); la.scale.setScalar(r * 0.9); G.station.add(la);
        var gl = maille(G.geo.sphere, lueur(couleur, 0.35), pp[0], 0.95, pp[1]); gl.scale.setScalar(r * 2.1); G.station.add(gl);
      });
    }
    // Obstacles de l'arène.
    var nLune = 0;
    for (i = 0; i < e.ob.length; i++) {
      var o = e.ob[i], x = o[0] * K, z = o[1] * K, r = o[2] * K, hh = hash(i * 17 + e.ar * 5 + 3);
      if (o[3] === O.O.POTEAU) continue;
      if (o[3] === O.O.ASTEROIDE) {
        m = maille(G.geo.asteroide, hh < 0.5 ? G.mat.roche : G.mat.roche2, x, r * 0.85, z);
        m.scale.set(r * 1.05, r * 0.85, r); m.rotation.set(hh * 4, hh * 9, hh * 2); G.obstacles.add(m);
        ST.fixes.push({ m: m, v: 0.3 + hh * 0.4 });
        var cai = maille(G.geo.caillou, G.mat.roche2, x + r * 0.9, 0.12, z - r * 0.4); cai.scale.setScalar(r * 0.22); G.obstacles.add(cai);
      } else if (o[3] === O.O.PLANETE) {
        var pl = new T3.Group(); pl.position.set(x, r * 0.75, z);
        var corpsP = maille(G.geo.sphere, e.ar === 5 ? G.mat.planeteB : G.mat.planeteA); corpsP.scale.setScalar(r * 0.98); pl.add(corpsP);
        if (r > 1.1) { var an = maille(G.geo.anneau, G.mat.anneauP); an.scale.setScalar(r); an.rotation.x = -PI / 2 + 0.35; pl.add(an); }
        var socle = maille(G.geo.cylindre, G.mat.metalSombre, 0, -r * 0.7, 0); socle.scale.set(r * 0.5, 0.2, r * 0.5); pl.add(socle);
        G.obstacles.add(pl); ST.fixes.push({ m: corpsP, v: 0.25 });
      } else if (o[3] === O.O.PILIER) {
        var pi = maille(G.geo.cylindre, G.mat.metal, x, 0.55, z); pi.scale.set(r, 1.1, r); G.obstacles.add(pi);
        var bague = maille(G.geo.cylindre, G.mat.bord, x, 0.15, z); bague.scale.set(r * 1.2, 0.3, r * 1.2); G.obstacles.add(bague);
        var cap = maille(G.geo.sphere, lueur(0x7fe3ff, 0.9), x, 1.12, z); cap.scale.set(r * 0.8, r * 0.35, r * 0.8); G.obstacles.add(cap);
      } else if (o[3] === O.O.LUNE) {
        var lu = maille(G.geo.asteroide, G.mat.lune, x, 0.62, z); lu.scale.setScalar(r * 0.98); G.obstacles.add(lu);
        var ombreL = maille(G.geo.disque, basique(0x05081a, { transparent: true, opacity: 0.35, depthWrite: false }), x, 0.02, z); ombreL.rotation.x = -PI / 2; ombreL.scale.setScalar(r); G.obstacles.add(ombreL);
        ST.lunes.push({ m: lu, o: ombreL, i: i, n: nLune++ });
      }
    }
    // Portails : anneau au sol, tourbillon, même couleur pour les deux portails d'une paire.
    var moitie = e.po.length >> 1;
    for (i = 0; i < e.po.length; i++) {
      var q2 = e.po[i], cp = COULEURS_PORTAILS[i % moitie % 4], rp = O.PORTAIL * K;
      var groupe = new T3.Group(); groupe.position.set(q2[0] * K, 0.04, q2[1] * K);
      var tore = maille(G.geo.tore, lambert(cp, { emissive: cp, emissiveIntensity: 0.6 })); tore.scale.setScalar(rp); tore.rotation.x = -PI / 2; groupe.add(tore);
      var tour = maille(G.geo.disque, basique(cp, { map: G.texTourbillon, transparent: true, opacity: 0.85, depthWrite: false, blending: T3.AdditiveBlending }), 0, 0.03, 0);
      tour.rotation.x = -PI / 2; tour.scale.setScalar(rp * 0.95); groupe.add(tour);
      G.obstacles.add(groupe); ST.portails.push({ tour: tour, sens: i < moitie ? 1 : -1, g: groupe });
    }
  }
  function cleStation(e) { return e.man + ':' + e.ar + ':' + e.S + ':' + e.qs.join(',') + ':' + e.eq.join(','); }
  function suivreStation(e) { var cle = cleStation(e); if (cle !== ST.cle) { ST.cle = cle; batir(e); viderCometes(); } }
  function animerStation(e, maintenant, dt) {
    ST.fixes.forEach(function (f) { f.m.rotation.y += dt * f.v; });
    ST.portails.forEach(function (p) { p.tour.rotation.z += dt * 2.4 * p.sens; });
    ST.lunes.forEach(function (l) {
      var o = e.ob[l.i];
      if (!o) return;
      l.m.position.x = o[0] * K; l.m.position.z = o[1] * K; l.m.rotation.y += dt * 0.6;
      l.o.position.x = o[0] * K; l.o.position.z = o[1] * K;
    });
    G.planete.rotation.y += dt * 0.01;
    G.lune.rotation.y += dt * 0.05;
  }

  // --- Horloge du dessin ----------------------------------------------------------------------------------
  // La simulation avance par ticks de 50 ms, qui n'arrivent jamais tout à fait à l'heure (minuterie du
  // navigateur, réseau). Dessiner « entre le tick d'avant et le dernier tick » fige alors l'image un
  // instant puis la fait sauter : les comètes semblent en retard. Le dessin suit donc sa propre horloge,
  // qui avance au rythme des images et se recale en douceur sur la simulation ; chaque comète et chaque
  // bouclier garde ses dernières positions, lues à l'heure de cette horloge (un tick en retard se
  // prolonge sur sa lancée, un tick au plus).
  var H = { rt: 0, k: -1, man: -1, tk: 0, sim: null };
  function horlogeDessin(e, alpha, dt, sim) {
    var tickS = O.TICK / 1000, cible = e.k - 1 + alpha, maintenant = performance.now() / 1000;
    if (e.k !== H.k) { H.k = e.k; H.tk = maintenant; }
    if (H.sim !== sim || H.man !== e.man || Math.abs(cible - H.rt) > 3) { H.rt = cible; H.man = e.man; H.sim = sim; return H.rt; }
    if (maintenant - H.tk > 0.2) H.rt += (cible - H.rt) * Math.min(1, dt * 10);        // simulation arrêtée (pause) : on se pose
    else { H.rt += dt / tickS; H.rt += (cible - H.rt) * Math.min(1, dt * 5); if (H.rt > e.k + 1) H.rt = e.k + 1; }
    return H.rt;
  }
  // Positions récentes d'un objet : [tick, a, b]. pa, pb : sa position au tick d'avant, si on la connaît.
  function noter(h, k, a, b, pa, pb) {
    var n = h.length;
    if (n && (h[n - 1][0] > k || k - h[n - 1][0] > 4)) { h.length = 0; n = 0; }
    if (n && h[n - 1][0] === k) return;
    if (pa !== null && pa !== undefined && (!n || h[n - 1][0] < k - 1)) h.push([k - 1, pa, pb]);
    h.push([k, a, b]);
    while (h.length > 6) h.shift();
  }
  // Position à l'heure rt (dans lu[0], lu[1]). saut : au-delà de cet écart entre deux ticks, l'objet a été
  // déplacé d'un coup (portail) : on ne glisse pas de l'un à l'autre.
  var lu = [0, 0];
  function lire(h, rt, saut) {
    var n = h.length, i;
    if (n === 1 || rt <= h[0][0]) { lu[0] = h[0][1]; lu[1] = h[0][2]; return lu; }
    for (i = n - 1; i > 1; i--) if (rt >= h[i - 1][0]) break;
    var a = h[i - 1], b = h[i], f = (rt - a[0]) / (b[0] - a[0]), dx = b[1] - a[1], dy = b[2] - a[2];
    if (saut && dx * dx + dy * dy > saut * saut) { var q = f < 1 ? a : b; lu[0] = q[1]; lu[1] = q[2]; return lu; }
    if (f > 2) f = 2;
    lu[0] = a[1] + dx * f; lu[1] = a[2] + dy * f;
    return lu;
  }

  // --- Caméra : derrière la porte du joueur, cadre toute la station --------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1 };
  function projeteDans(d, tz, elev, a, Rv, bornes) {
    var cam = R.camera;
    cam.position.set(a.ox * (tz + Math.cos(elev) * d), Math.sin(elev) * d, a.oz * (tz + Math.cos(elev) * d));
    cam.lookAt(a.ox * tz, 0, a.oz * tz);
    cam.updateMatrixWorld();
    var ymin = 9, ymax = -9, ok = true;
    for (var k = 0; k < 16; k++) {
      var an = k / 16 * PI * 2, rr = k & 1 ? Rv : Rv + 0.4, y = k & 2 ? 0.7 : 0;
      v3.set(Math.cos(an) * rr, y, Math.sin(an) * rr).project(cam);
      if (v3.x < -bornes.x || v3.x > bornes.x) ok = false;
      if (v3.y < ymin) ymin = v3.y; if (v3.y > ymax) ymax = v3.y;
    }
    // Le hangar du joueur (derrière sa porte) reste visible.
    var Rw = Rv * Math.cos(PI / ST.Sc);
    v3.set(a.ox * (Rw + 1.9), 0, a.oz * (Rw + 1.9)).project(cam);
    if (v3.y < ymin) ymin = v3.y;
    if (ymin < bornes.bas || ymax > bornes.haut) ok = false;
    return { ok: ok, ymin: ymin, ymax: ymax };
  }
  function cadrer(e, a) {
    var l = R.l, h = R.h, portrait = l < h * 0.9, g = O.geom(e), Rv = g.R * K / Math.cos(PI / e.S) + 0.4;
    var cle = e.S + ':' + l + ':' + h + ':' + a.ox.toFixed(3) + ':' + a.oz.toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 46 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.2 : 0.98;
    var hautPx = portrait ? (l < 520 ? 104 : 90) : (h < 520 ? 52 : 80), basPx = portrait ? 30 : 16;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var tz = 0, d = 30;
    for (var passe = 0; passe < 4; passe++) {
      var lo = 4, hi = 300;
      for (var it = 0; it < 28; it++) { var mi = (lo + hi) / 2; if (projeteDans(mi, tz, elev, a, Rv, bornes).ok) hi = mi; else lo = mi; }
      d = hi;
      var r = projeteDans(d, tz, elev, a, Rv, bornes);
      var milieu = (bornes.haut + bornes.bas) / 2, ecart = (r.ymin + r.ymax) / 2 - milieu;
      tz -= ecart * d * 0.32;
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { t: 0, f: 0 };
  function placerCamera(e, a, orbite) {
    cadrer(e, a);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tz = cadre.tz;
    if (orbite === undefined) {
      cam.position.set(a.ox * (tz + Math.cos(el) * d), Math.sin(el) * d, a.oz * (tz + Math.cos(el) * d));
      cam.lookAt(a.ox * tz, 0, a.oz * tz);
      if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
      return;
    }
    var dd = d * 0.92, hz = Math.cos(el * 0.9) * dd;
    cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
    cam.lookAt(0, -0.5, 0);
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranRobot = function (e, c) { var ro = G.robots[c]; return ecran(ro.px, 1.2, ro.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  S.ecranPorte = function (e, c) { var g = O.geom(e), a = axe(e.S, e.sd[c]), p = pointCote(a, g.R * K, 0); return ecran(p[0], 1.1, p[1]); };
  S.pointPorte = function (e, c) { var g = O.geom(e), a = axe(e.S, e.sd[c]), p = pointCote(a, g.R * K + 0.2, 0); return p; };

  // --- Robots à l'écran ------------------------------------------------------------------------------------
  function majRobots(e, prec, rt, moi, maintenant, dt) {
    var g = O.geom(e), k = e.k;
    for (var c = 0; c < O.CAMPS; c++) {
      var ro = G.robots[c], vis = c < e.nc && !!e.ac[c] && e.sd[c] >= 0;
      ro.g.visible = vis;
      if (!vis) continue;
      habiller(ro, F.couleur(e, c), e.st[c]);
      var a = axe(e.S, e.sd[c]), pp = e.pp[c];
      if (rt !== null) { noter(ro.hp, e.k, pp, 0, prec && prec.pp && prec.man === e.man && prec.S === e.S ? prec.pp[c] : null, 0); pp = lire(ro.hp, rt, 0)[0]; }
      var t = pp * K, zb = g.DP * K;
      var pr = pointCote(a, zb + 0.8, t), pb = pointCote(a, zb - 0.02, t);
      ro.px = pr[0]; ro.pz = pr[1];
      var mouv = (pp - ro.pp) / Math.max(dt, 0.001) * K;
      ro.pp = pp;
      ro.g.position.set(pr[0], 0, pr[1]);
      ro.g.rotation.y = Math.atan2(-a.ox, -a.oz);
      ro.corps.position.y = 0.72 + Math.sin(maintenant * 3 + c * 1.3) * 0.05;
      ro.corps.rotation.z = Math.max(-0.35, Math.min(0.35, -mouv * 0.05));
      // Bouclier : devant le robot, à la largeur de la simulation.
      ro.bouclier.position.set(0, 0.55, 0.82);
      ro.bouclier.scale.set(g.PW * 2 * K, 1, 1);
      var charge = e.pw[c] > k, pret = (e.fl & O.F_FORT) && e.pr[c] <= k;
      var choc = maintenant - ro.choc, pulse = choc < 0.25 ? 1 + 0.35 * (1 - choc / 0.25) : 1;
      ro.lame.material.opacity = charge ? 0.95 : 0.74 + 0.08 * Math.sin(maintenant * 4 + c);
      ro.halo.material.opacity = charge ? 0.55 + 0.2 * Math.sin(maintenant * 40) : (choc < 0.25 ? 0.4 * (1 - choc / 0.25) : 0);
      ro.lisere.material.color.setHex(charge ? 0xfff38a : pret ? 0xffffff : 0xbfc8e6);
      ro.bouclier.scale.y = pulse * (charge ? 1.25 : 1);
      ro.mainG.position.x = -0.38 - (g.PW * K - 0.6) * 0.15; ro.mainD.position.x = -ro.mainG.position.x;
      ro.flamme.scale.y = 0.8 + 0.35 * Math.sin(maintenant * 30 + c) + Math.min(1.2, Math.abs(mouv) * 0.25);
      if (ro.coiffes[2].visible) ro.helice.rotation.y += dt * 18;
      var estMoi = c === moi;
      ro.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      ro.anneau.scale.setScalar(estMoi ? 1.12 + 0.1 * Math.sin(maintenant * 5) : 0.95);
      ro.anneau.material.opacity = estMoi ? 1 : 0.7;
      if (charge && Math.random() < dt * 30) emettre(pb[0] + (Math.random() - 0.5) * g.PW * 2 * K, 0.55, pb[1], 0xfff38a, 1, 0.6, 0.35, 0);
    }
  }
  S.choc = function (c) { G.robots[c].choc = performance.now() / 1000; };

  // --- Comètes à l'écran -------------------------------------------------------------------------------------
  // Une comète : un noyau de glace à facettes qui tourne, une lueur à la couleur du dernier robot qui l'a
  // touchée, une étoile de lumière, un reflet sur le pont et une queue en ruban qui s'effile.
  var cometes = {};
  var BLANC_GLACE = 0xbfe9ff, OR = 0xffcf3a, LG_RUBAN = 26;
  var OC = null;
  function outilsComete() {
    if (OC) return OC;
    var g = new T3.IcosahedronGeometry(1, 1), p = g.attributes.position, i;
    for (i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var f = 0.8 + 0.4 * hash((Math.round(x * 40) * 7 + Math.round(y * 40) * 131 + Math.round(z * 40) * 1999) | 0);
      p.setXYZ(i, x * f, y * f, z * f);
    }
    g.computeVertexNormals();
    var idx = [];
    for (i = 0; i < LG_RUBAN - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    OC = {
      noyau: g, plan: new T3.PlaneGeometry(1, 1), idx: idx,
      ruban: basique(0xffffff, { vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide }),
      // Étoile à quatre branches, fine, pour l'éclat.
      eclat: A.toile(128, function (c, n) {
        var m = n / 2, gr = c.createRadialGradient(m, m, 0, m, m, m);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, n, n);
        c.fillStyle = 'rgba(255,255,255,0.95)';
        for (var b = 0; b < 4; b++) {
          c.save(); c.translate(m, m); c.rotate(b * PI / 2);
          c.beginPath(); c.moveTo(0, -n * 0.035); c.quadraticCurveTo(n * 0.12, 0, m * 0.98, 0); c.quadraticCurveTo(n * 0.12, 0, 0, n * 0.035); c.closePath(); c.fill();
          c.restore();
        }
      }),
    };
    return OC;
  }
  function couleurComete(e, cm) {
    if (cm[C.G]) return OR;
    if (cm[C.L] < 0) return BLANC_GLACE;
    return F.couleur(e, cm[C.L]);
  }
  function modeleComete() {
    var o = outilsComete(), g = new T3.Group();
    var noyau = maille(o.noyau, lambert(0xffffff, { flatShading: true, emissive: 0xbfe9ff, emissiveIntensity: 0.75 })); noyau.scale.setScalar(0.3);
    var halo = maille(o.plan, basique(0xbfe9ff, { map: A.halo(), transparent: true, opacity: 0.9, depthWrite: false, blending: T3.AdditiveBlending })); halo.scale.setScalar(1.7);
    var eclat = maille(o.plan, basique(0xffffff, { map: o.eclat, transparent: true, opacity: 0.85, depthWrite: false, blending: T3.AdditiveBlending })); eclat.scale.setScalar(1.5);
    g.add(noyau); g.add(halo); g.add(eclat);
    // Reflet sur le pont, sous la comète.
    var sol = maille(o.plan, basique(0xbfe9ff, { map: A.halo(), transparent: true, opacity: 0.4, depthWrite: false, blending: T3.AdditiveBlending }));
    sol.rotation.x = -PI / 2; sol.scale.setScalar(1.9);
    var geo = new T3.BufferGeometry(), pos = new Float32Array(LG_RUBAN * 6), col = new Float32Array(LG_RUBAN * 6);
    var aPos = new T3.BufferAttribute(pos, 3), aCol = new T3.BufferAttribute(col, 3);
    aPos.setUsage(T3.DynamicDrawUsage); aCol.setUsage(T3.DynamicDrawUsage);
    geo.setAttribute('position', aPos); geo.setAttribute('color', aCol); geo.setIndex(o.idx); geo.setDrawRange(0, 0);
    var ruban = new T3.Mesh(geo, o.ruban); ruban.frustumCulled = false;
    G.cometes.add(g); G.cometes.add(sol); G.cometes.add(ruban);
    return { g: g, noyau: noyau, halo: halo, eclat: eclat, sol: sol, ruban: ruban, pos: pos, col: col, trace: [], h: [], ne: performance.now() / 1000, x: 0, z: 0, tour: hash(Math.floor(performance.now())) * 6 };
  }
  function oterComete(m) {
    G.cometes.remove(m.g); G.cometes.remove(m.sol); G.cometes.remove(m.ruban);
    m.ruban.geometry.dispose(); m.noyau.material.dispose(); m.halo.material.dispose(); m.eclat.material.dispose(); m.sol.material.dispose();
  }
  function viderCometes() { Object.keys(cometes).forEach(function (id) { oterComete(cometes[id]); delete cometes[id]; }); }
  // Queue en ruban : de la comète (tete) le long de ses positions récentes, large devant, effilée derrière.
  function tracerRuban(m, tx, ty, tz, couleur, lg, largeur) {
    var t = m.trace, n = Math.min(lg, t.length + 1), pos = m.pos, col = m.col, i;
    if (n < 2) { m.ruban.geometry.setDrawRange(0, 0); return; }
    coul.setHex(couleur);
    for (i = 0; i < n; i++) {
      var px = i ? t[i - 1][0] : tx, pz = i ? t[i - 1][1] : tz, py = i ? t[i - 1][2] : ty;
      var ax = i > 1 ? t[i - 2][0] : tx, az = i > 1 ? t[i - 2][1] : tz, bx = i < n - 1 ? t[i][0] : px, bz = i < n - 1 ? t[i][1] : pz;
      if (i === 0) { ax = tx; az = tz; }
      var dx = ax - bx, dz = az - bz, d = Math.sqrt(dx * dx + dz * dz) || 1, f = 1 - i / (lg - 1), w = largeur * (0.25 + 0.75 * f) * f;
      var nx = -dz / d * w, nz = dx / d * w, o = i * 6;
      pos[o] = px + nx; pos[o + 1] = py; pos[o + 2] = pz + nz; pos[o + 3] = px - nx; pos[o + 4] = py; pos[o + 5] = pz - nz;
      // Blanche près du noyau, à la couleur du robot ensuite, éteinte au bout.
      var blanc = Math.max(0, 1 - i / 4) * 0.55, e2 = f * f * 0.95;
      var r = (coul.r + (1 - coul.r) * blanc) * e2, v = (coul.g + (1 - coul.g) * blanc) * e2, b = (coul.b + (1 - coul.b) * blanc) * e2;
      col[o] = col[o + 3] = r; col[o + 1] = col[o + 4] = v; col[o + 2] = col[o + 5] = b;
    }
    m.ruban.geometry.attributes.position.needsUpdate = true; m.ruban.geometry.attributes.color.needsUpdate = true;
    m.ruban.geometry.setDrawRange(0, (n - 1) * 6);
  }
  function majCometes(e, prec, rt, maintenant, dt) {
    var vus = {}, avant = {}, k = e.k, cam = R.camera;
    if (prec && prec.cm && prec.man === e.man) prec.cm.forEach(function (cm) { avant[cm[C.ID]] = cm; });
    for (var i = 0; i < e.cm.length; i++) {
      var cm = e.cm[i], id = cm[C.ID], m = cometes[id];
      vus[id] = 1;
      if (!m) { m = cometes[id] = modeleComete(); }
      var p0 = avant[id];
      noter(m.h, k, cm[C.X] * K, cm[C.Y] * K, p0 ? p0[C.X] * K : null, p0 ? p0[C.Y] * K : null);
      var pl = lire(m.h, rt, 1.6), wx = pl[0], wz = pl[1];
      var couleur = couleurComete(e, cm), fort = !!cm[C.F], dor = !!cm[C.G];
      var attente = k < cm[C.A], age = maintenant - m.ne;
      var s = attente ? rebond(Math.min(1, age / 0.6)) : 1;
      var hauteur = 0.45 + (attente ? 0.25 * Math.sin(maintenant * 6) : 0);
      m.g.position.set(wx, hauteur, wz);
      var pulse = 1 + 0.1 * Math.sin(maintenant * (dor ? 14 : 8) + id);
      m.noyau.scale.setScalar(0.3 * s * (dor ? 1.15 : 1));
      m.noyau.rotation.set(maintenant * 2.1 + m.tour, maintenant * 3.3 + m.tour, 0);
      m.noyau.material.color.setHex(dor ? 0xffe9a0 : 0xffffff);
      m.noyau.material.emissive.setHex(couleur).lerp(coul2.setHex(0xffffff), dor ? 0.25 : 0.45);
      m.halo.material.color.setHex(couleur); m.sol.material.color.setHex(couleur);
      m.halo.quaternion.copy(cam.quaternion); m.eclat.quaternion.copy(cam.quaternion);
      m.eclat.rotateZ(maintenant * (dor ? 1.6 : 0.7) + m.tour);
      m.halo.scale.setScalar(1.7 * s * pulse * (fort ? 1.35 : 1) * (dor ? 1.2 : 1));
      m.eclat.scale.setScalar((dor ? 2.3 : fort ? 2.0 : 1.35) * s * (0.85 + 0.15 * Math.sin(maintenant * 11 + id)));
      m.eclat.material.color.setHex(dor ? 0xfff0b0 : 0xffffff);
      m.sol.position.set(wx, 0.03, wz); m.sol.scale.setScalar(1.9 * s * (fort ? 1.3 : 1));
      // Queue : positions récentes (pas pendant l'apparition).
      if (!attente) {
        var dernier = m.trace[0], lg = fort ? LG_RUBAN : dor ? 22 : 18;
        if (dernier && (wx - dernier[0]) * (wx - dernier[0]) + (wz - dernier[1]) * (wz - dernier[1]) > 9) m.trace = [];
        else if (!dernier || (wx - dernier[0]) * (wx - dernier[0]) + (wz - dernier[1]) * (wz - dernier[1]) > 0.012) m.trace.unshift([wx, wz, hauteur]);
        if (m.trace.length > lg) m.trace.length = lg;
        tracerRuban(m, wx, hauteur, wz, couleur, lg, fort ? 0.36 : dor ? 0.32 : 0.27);
        if (Math.random() < dt * (dor ? 28 : fort ? 40 : 9)) emettre(wx, hauteur, wz, dor ? 0xffe680 : fort ? 0xfff3c0 : couleur, 1, fort ? 0.9 : 0.45, dor ? 0.5 : 0.35, dor ? 0.5 : 0);
      } else { m.trace = []; m.ruban.geometry.setDrawRange(0, 0); }
    }
    Object.keys(cometes).forEach(function (id) { if (!vus[id]) { oterComete(cometes[id]); delete cometes[id]; } });
  }
  S.cometeEcran = function (e, id) { var m = cometes[id]; return m ? ecran(m.g.position.x, m.g.position.y + 0.5, m.g.position.z) : null; };
  S.cometeMonde = function (id) { var m = cometes[id]; return m ? [m.g.position.x, m.g.position.y, m.g.position.z] : null; };

  // Étiquette « Toi » derrière son robot, sur sa porte : au-dessus, elle cacherait le bouclier.
  var etiq = null, hautEtiq = 0;
  function majEtiquette(e, moi) {
    if (!etiq) { etiq = F.creer('div', 'etiq3d moi'); document.getElementById('etiquettes').appendChild(etiq); }
    if (moi === null || moi === undefined || moi < 0 || !e.ac[moi] || e.sd[moi] < 0) { etiq.style.display = 'none'; return; }
    if (etiq.textContent !== F.T('nom.toi')) { etiq.textContent = F.T('nom.toi'); hautEtiq = 0; }
    var ro = G.robots[moi], a = axe(e.S, e.sd[moi]), p = ecran(ro.px + a.ox * 0.75, 0, ro.pz + a.oz * 0.75);
    if (!p) { etiq.style.display = 'none'; return; }
    etiq.style.display = 'block';
    if (!hautEtiq) hautEtiq = etiq.offsetHeight || 20;
    etiq.style.left = p.x + 'px'; etiq.style.top = (p.y + hautEtiq) + 'px';
  }

  // Bouton du renvoi puissant : caché si le niveau ne l'a pas, grisé pendant la recharge.
  var boutonFort = null;
  function majBouton(e, moi) {
    if (!boutonFort) boutonFort = document.getElementById('act-fort');
    if (!boutonFort) return;
    var permis = !!(e.fl & O.F_FORT);
    if (boutonFort.style.display !== (permis ? '' : 'none')) boutonFort.style.display = permis ? '' : 'none';
    var attente = permis && moi >= 0 && e.pr[moi] > e.k;
    if (boutonFort.classList.contains('attente') !== attente) boutonFort.classList.toggle('attente', attente);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  var MOI = { a: null };
  S.entrer = function (e, M) { ST.cle = ''; cadre.cle = ''; if (e) suivreStation(e); };
  S.quitter = function () { if (etiq) etiq.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreStation(e);
    var a = axe(e.S, moi >= 0 && e.sd[moi] >= 0 ? e.sd[moi] : 0);
    secousse.f = Math.max(0, secousse.f - dt * 1.2);
    placerCamera(e, a);
    animerStation(e, maintenant, dt);
    var rt = horlogeDessin(e, alpha, dt, 'partie');
    majRobots(e, prec, rt, moi, maintenant, dt);
    majCometes(e, prec, rt, maintenant, dt);
    majParticules(dt);
    majEtiquette(e, moi);
    majBouton(e, moi);
    MOI.a = a;
  };

  // --- Menus : une station vivante derrière les écrans (quatre robots jouent) --------------------------------
  var demo = { s: null, acc: 0, angle: 0.3, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var cartes = O.ARENES, carte = cartes[demo.graine % cartes.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 80; k++) demo.s.avancer([]);
    demo.acc = 0; ST.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000;
    if (etiq) etiq.style.display = 'none';
    suivreStation(e);
    demo.angle += dt * 0.07;
    placerCamera(e, axe(e.S, 0), demo.angle);
    animerStation(e, maintenant, dt);
    var rt = horlogeDessin(e, demo.acc / tickS, dt, demo.s);
    majRobots(e, demo.s.prec, rt, -1, maintenant, dt);
    majCometes(e, demo.s.prec, rt, maintenant, dt);
    majParticules(dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : un petit robot renvoie une comète dorée, en gros plan ------------------
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261217, { mode: 'chacun4', carte: 'asteroides', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 300; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000;
    ST.cle = ''; suivreStation(e);
    e.pp[0] = 0;                                  // le héros au milieu de sa porte
    majRobots(e, null, null, -1, maintenant, 0.016);
    viderCometes();
    var g = O.geom(e), a = axe(e.S, e.sd[0]), ro = G.robots[0];
    // Le héros : le robot 0, bouclier chargé, qui frappe une comète dorée.
    ro.coiffes.forEach(function (h, i) { h.visible = i === 0; });
    ro.mat.color.setHex(TEINTES[0]);
    ro.lame.material.opacity = 0.62; ro.halo.material.opacity = 0.1; ro.lisere.material.color.setHex(0xfff38a);
    ro.bouclier.scale.y = 1.1; ro.bouclier.position.y = 0.42; ro.corps.rotation.z = -0.18; ro.corps.position.y = 0.78;
    ro.anneau.visible = false; ro.solB.visible = false; ro.ombre.visible = true;
    var D = g.DP * K;
    var pc = pointCote(a, D - 0.5, g.PW * K * 0.55);
    var cm = modeleComete(); cometes.affiche = cm;
    cm.g.position.set(pc[0], 0.85, pc[1]);
    cm.noyau.material.color.setHex(0xffe9a0); cm.noyau.material.emissive.setHex(0xffd94d); cm.noyau.scale.setScalar(0.27); cm.noyau.rotation.set(0.6, 0.9, 0);
    cm.halo.material.color.setHex(OR); cm.sol.material.color.setHex(OR); cm.eclat.material.color.setHex(0xfff0b0);
    cm.halo.scale.setScalar(1.5); cm.eclat.scale.setScalar(2.2); cm.sol.position.set(pc[0], 0.03, pc[1]); cm.sol.scale.setScalar(1.6);

    // Queue dorée : la comète arrivait du centre, de biais ; elle vient de toucher le bouclier.
    for (var q = 1; q < 22; q++) { var pt = pointCote(a, D - 0.5 - q * 0.24, g.PW * K * 0.55 + q * 0.13); cm.trace.push([pt[0], pt[1], 0.85 - q * 0.012]); }
    tracerRuban(cm, pc[0], 0.85, pc[1], OR, 22, 0.3);
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    var choc = pointCote(a, D - 0.3, g.PW * K * 0.5);
    for (var i = 0; i < 60; i++) {
      var p = P[i], an = hasard() * PI * 2, r = 0.15 + hasard() * 0.9;
      p.x = choc[0] + Math.cos(an) * r * 0.7; p.z = choc[1] + Math.sin(an) * r * 0.5; p.y = 0.45 + hasard() * 0.9;
      p.vx = p.vy = p.vz = 0; p.g = 0; p.vie = p.max = 30; p.s = 0.3 + hasard() * 0.5;
      G.part.setColorAt(i, coul.setHex(i % 3 ? 0xfff3a0 : 0xffffff));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    var cam = R.camera, l = R.l || 600, h = R.h || 800;
    cam.fov = l < h ? 44 : 36; cam.aspect = l / h; cam.updateProjectionMatrix();
    // Caméra basse, de trois quarts, côté centre de la station : le robot fait face, sa porte derrière lui,
    // et la grande planète violette au fond.
    var oeil = pointCote(a, D - 3.7, -2.4), vise = pointCote(a, D + 0.2, 0.42);
    cam.position.set(oeil[0], 2.0, oeil[1]);
    cam.lookAt(vise[0], 1.0, vise[1]);
    var loin = pointCote(a, D + 70, 22);
    G.planete.position.set(loin[0], -22, loin[1]);
    cm.halo.quaternion.copy(cam.quaternion); cm.eclat.quaternion.copy(cam.quaternion); cm.eclat.rotateZ(0.4);
  };
})();
