/*
 * 20-scene (Banquise en Miettes) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une banquise de glaçons enneigés flotte sur une mer froide ; autour, la rive de neige, des igloos et
 * des sapins. Les glaçons se fissurent (fêlures, tremblements), coulent, puis regèlent en fine plaque.
 * Les pingouins portent l'écharpe de leur équipe ; tombés à l'eau, ils nagent jusqu'à la rive et
 * encouragent les autres. Caméra fixe en plongée, du côté du pingouin du joueur : son départ est
 * toujours en bas de l'écran (dans les menus, la caméra tourne lentement).
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut. Le glaçon (gx, gy) a son centre en (gx − m, gy − m).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, GS = O.G, V = O.V;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000, MAXG = 13 * 13, HAUT = 0.17;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coul2 = new T3.Color(), v3 = new T3.Vector3();
  var hash = F.hash;

  function lambert(c, o) { return new T3.MeshLambertMaterial(Object.assign({ color: c }, o || {})); }
  function basique(c, o) { return new T3.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function rebond(t) { t = Math.max(0, Math.min(1, t)); var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function vider(gr) { while (gr.children.length) gr.remove(gr.children[0]); }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // Direction (sur la banquise) du départ d'une place : la caméra et la rive de ce pingouin sont de ce côté.
  function dirPlace(e, s) { var a = O.dirPlace(e.np8, s) * PI * 2 / 64; return [Math.cos(a), Math.sin(a)]; }
  S.dirPlace = dirPlace;
  function rayonRive(e) { return ((e.NG - 1) >> 1) + 2.3; }

  // Assemble plusieurs géométries (chacune placée par une matrice et teintée) en une seule.
  function fusion(liste) {
    var pos = [], nor = [], col = [], idx = [], base = 0;
    liste.forEach(function (x) {
      var g = x[0].clone();
      if (x[1]) g.applyMatrix4(x[1]);
      var p = g.attributes.position, n = g.attributes.normal, ix = g.index, i;
      coul.setHex(x[2] === undefined ? 0xffffff : x[2]);
      for (i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(coul.r, coul.g, coul.b); }
      if (ix) for (i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
      else for (i = 0; i < p.count; i++) idx.push(i + base);
      base += p.count;
    });
    var r = new T3.BufferGeometry();
    r.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    r.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    r.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    r.setIndex(idx);
    return r;
  }
  function matrice(x, y, z, rx, ry, rz, sx, sy, sz) {
    tmp.position.set(x || 0, y || 0, z || 0); tmp.rotation.set(rx || 0, ry || 0, rz || 0);
    tmp.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
    tmp.updateMatrix();
    return tmp.matrix.clone();
  }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 400);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0xbfe3f6);
    R.scene.fog = new T3.Fog(new T3.Color(0xbfe3f6), 40, 120);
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

  // --- Monde fixe : mer, rive, décor ---------------------------------------------------------------
  var G = S.G = {};
  function textureVagues() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 256;
    var c = cv.getContext('2d');
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(205,238,255,0.9)'; c.lineWidth = 3; c.lineCap = 'round';
    for (var i = 0; i < 26; i++) {
      var x = hash(i * 5 + 1) * 256, y = hash(i * 5 + 2) * 256, l = 18 + hash(i * 5 + 3) * 34;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 5, x + l, y); c.stroke();
    }
    var t = new T3.CanvasTexture(cv);
    t.wrapS = t.wrapT = 1000; t.repeat.set(36, 36);   // 1000 : RepeatWrapping (absent du Three.js réduit)
    t.colorSpace = T3.SRGBColorSpace;
    return t;
  }
  function textureFelures() {
    var cv = document.createElement('canvas'); cv.width = cv.height = 128;
    var c = cv.getContext('2d');
    c.lineCap = 'round'; c.lineJoin = 'round';
    // Ligne brisée de (x0, y0) à (x1, y1) : n segments, écart perpendiculaire tiré de hash(graine).
    function zigzag(x0, y0, x1, y1, n, ecart, graine) {
      var l = [[x0, y0]], dx = x1 - x0, dy = y1 - y0, d = Math.sqrt(dx * dx + dy * dy) || 1;
      for (var k = 1; k < n; k++) { var f = k / n, j = (hash(graine + k) - 0.5) * 2 * ecart; l.push([x0 + dx * f - dy / d * j, y0 + dy * f + dx / d * j]); }
      l.push([x1, y1]);
      return l;
    }
    function tracer(l, ep, couleur, ox, oy) {
      c.strokeStyle = couleur; c.lineWidth = ep; c.beginPath();
      l.forEach(function (p, k) { if (k) c.lineTo(p[0] + ox, p[1] + oy); else c.moveTo(p[0] + ox, p[1] + oy); });
      c.stroke();
    }
    var grande = zigzag(4, 34, 124, 92, 7, 11, 3), b1 = zigzag(grande[3][0], grande[3][1], 46, 124, 4, 7, 17), b2 = zigzag(grande[5][0], grande[5][1], 110, 6, 4, 7, 29);
    var b3 = zigzag(grande[2][0], grande[2][1], 18, 4, 3, 5, 41);
    // Reflet clair décalé : la glace s'ouvre, on voit l'épaisseur de la fente.
    [[grande, 6], [b1, 4], [b2, 4], [b3, 3]].forEach(function (x) { tracer(x[0], x[1] + 2, 'rgba(235,248,255,0.9)', 1.5, 1.5); });
    [[grande, 6], [b1, 4], [b2, 4], [b3, 3]].forEach(function (x) { tracer(x[0], x[1], 'rgba(28,78,128,0.95)', 0, 0); });
    var t = new T3.CanvasTexture(cv);
    t.colorSpace = T3.SRGBColorSpace;
    return t;
  }
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xffffff, 0x6fa7c8, 1.7); sc.add(G.hemi);
    G.soleil = new T3.DirectionalLight(0xfff4e2, 1.5); G.soleil.position.set(0.45, 1, 0.3); sc.add(G.soleil);
    G.contre = new T3.DirectionalLight(0xbfe0ff, 0.4); G.contre.position.set(-0.5, 0.45, -0.6); sc.add(G.contre);

    // Mer.
    G.texVagues = textureVagues();
    G.matMer = lambert(0x3fa3d6, { map: G.texVagues, emissive: 0x0b3d63 });
    G.mer = maille(new T3.PlaneGeometry(400, 400), G.matMer, 0, -0.02, 0);
    G.mer.rotation.x = -PI / 2; sc.add(G.mer);

    // Glaçons : bloc de glace bleutée et couche de neige (une instance par glaçon).
    var bloc = new T3.BoxGeometry(0.96, 0.3, 0.96), neige = new T3.BoxGeometry(0.9, 0.07, 0.9), bord = new T3.BoxGeometry(0.98, 0.04, 0.98);
    var geoGlacon = fusion([[bloc, matrice(0, -0.06, 0), 0xa9dcf2], [bord, matrice(0, 0.08, 0), 0xd2eefa], [neige, matrice(0, 0.12, 0), 0xffffff]]);
    G.glacons = new T3.InstancedMesh(geoGlacon, lambert(0xffffff, { vertexColors: true }), MAXG);
    G.glacons.frustumCulled = false; sc.add(G.glacons);
    // Fêlures sur les glaçons qui vont céder.
    G.texFelures = textureFelures();
    G.felures = new T3.InstancedMesh(new T3.PlaneGeometry(0.9, 0.9), basique(0xffffff, { map: G.texFelures, transparent: true, depthWrite: false }), MAXG);
    G.felures.frustumCulled = false; sc.add(G.felures);

    G.rive = new T3.Group(); sc.add(G.rive);
    G.pingouins = []; for (var c = 0; c < O.CAMPS; c++) { var p = pingouin(c); G.pingouins.push(p); sc.add(p.g); }
    construireParticules();
    construireRonds();
    G.geo = {
      sphere: new T3.SphereGeometry(1, 16, 10), cone: new T3.ConeGeometry(1, 1, 9), boite: new T3.BoxGeometry(1, 1, 1),
      dome: new T3.SphereGeometry(1, 18, 9, 0, PI * 2, 0, PI / 2), cylindre: new T3.CylinderGeometry(1, 1, 1, 14),
      bloc: new T3.IcosahedronGeometry(1, 0),
    };
    G.mat = {
      neige: lambert(0xf6fbff), neige2: lambert(0xe3f1fa), glace: lambert(0xaee0f5, { flatShading: true }),
      sapin: lambert(0x2f8a5a, { flatShading: true }), sapin2: lambert(0x3fa36a, { flatShading: true }), tronc: lambert(0x7a5236),
      porte: lambert(0x2a4a66), bois: lambert(0xc08a52), rouge: lambert(0xe2574c),
    };
  }

  // Rive de neige, igloos, sapins, blocs de glace (selon la taille de la banquise).
  function batirRive(e) {
    vider(G.rive);
    var Rr = rayonRive(e), i;
    var sol = maille(new T3.RingGeometry(Rr, Rr + 60, 72, 1), G.mat.neige, 0, 0.2, 0);
    sol.rotation.x = -PI / 2; G.rive.add(sol);
    var talus = maille(new T3.CylinderGeometry(Rr, Rr + 0.35, 0.26, 72, 1, true), G.mat.neige2, 0, 0.08, 0);
    G.rive.add(talus);
    // Bosses de neige au bord.
    for (i = 0; i < 40; i++) {
      var a = i / 40 * PI * 2 + hash(i * 3 + 1) * 0.1, r = Rr + 0.5 + hash(i * 7) * 0.6, s = 0.25 + hash(i * 11) * 0.35;
      var b = maille(G.geo.sphere, G.mat.neige, Math.cos(a) * r, 0.2, Math.sin(a) * r); b.scale.set(s * 1.6, s * 0.55, s * 1.2); b.rotation.y = a; G.rive.add(b);
    }
    // Décor plus loin : igloos, sapins enneigés, blocs de glace.
    for (i = 0; i < 34; i++) {
      var h = hash(i * 31 + e.NG), h2 = hash(i * 17 + 5), an = i / 34 * PI * 2 + h * 0.15, rr = Rr + 2.2 + h2 * 9;
      var x = Math.cos(an) * rr, z = Math.sin(an) * rr;
      if (h < 0.18) igloo(x, z, an + PI, 0.9 + h2 * 0.5);
      else if (h < 0.72) sapin(x, z, 0.8 + h2 * 1.1, h);
      else { var bl = maille(G.geo.bloc, G.mat.glace, x, 0.4, z); bl.scale.set(0.5 + h2 * 0.6, 0.4 + h * 0.5, 0.5 + h * 0.4); bl.rotation.y = h * 6; G.rive.add(bl); }
    }
    // Icebergs au large.
    for (i = 0; i < 7; i++) {
      var ai = hash(i * 41 + 9) * PI * 2, ri = Rr + 26 + hash(i * 23) * 30, si = 2 + hash(i * 5) * 4;
      var ib = maille(G.geo.bloc, G.mat.glace, Math.cos(ai) * ri, si * 0.3, Math.sin(ai) * ri); ib.scale.set(si * 1.4, si, si); ib.rotation.y = ai; G.rive.add(ib);
    }
  }
  function igloo(x, z, ang, s) {
    var g = new T3.Group(); g.position.set(x, 0.2, z); g.rotation.y = ang; g.scale.setScalar(s);
    g.add(maille(G.geo.dome, G.mat.neige2, 0, 0, 0));
    var entree = maille(new T3.CylinderGeometry(0.36, 0.36, 0.7, 12, 1, false, 0, PI), G.mat.neige, 0, 0, 0.85); entree.rotation.set(PI / 2, 0, PI / 2); g.add(entree);
    var trou = maille(G.geo.sphere, G.mat.porte, 0, 0.02, 1.2); trou.scale.set(0.24, 0.26, 0.05); g.add(trou);
    G.rive.add(g);
  }
  function sapin(x, z, s, h) {
    var g = new T3.Group(); g.position.set(x, 0.2, z); g.scale.setScalar(s);
    var tr = maille(G.geo.cylindre, G.mat.tronc, 0, 0.15, 0); tr.scale.set(0.08, 0.3, 0.08); g.add(tr);
    var c1 = maille(G.geo.cone, h < 0.45 ? G.mat.sapin : G.mat.sapin2, 0, 0.55, 0); c1.scale.set(0.5, 0.7, 0.5); g.add(c1);
    var c2 = maille(G.geo.cone, G.mat.sapin, 0, 0.95, 0); c2.scale.set(0.36, 0.55, 0.36); g.add(c2);
    var n1 = maille(G.geo.cone, G.mat.neige, 0, 1.18, 0); n1.scale.set(0.16, 0.2, 0.16); g.add(n1);
    var n2 = maille(G.geo.cone, G.mat.neige, 0, 0.76, 0); n2.scale.set(0.3, 0.12, 0.3); g.add(n2);
    G.rive.add(g);
  }

  // --- Pingouin ------------------------------------------------------------------------------------
  var PLUMES = [0x1f2a3d, 0x2b2b34, 0x45566c, 0x3a2f4c];
  var BECS = [0xff9a2e, 0xffc23d, 0xff7a4a, 0xf2a65a];
  function pingouin(c) {
    var g = new T3.Group(), corps = new T3.Group(), haut = new T3.Group();
    g.add(corps);
    var plume = lambert(PLUMES[0]), blanc = lambert(0xfdfdf8), bec = lambert(BECS[0]), noir = basique(0x15151c), equipe = lambert(0x3d8bff);
    var sphere = new T3.SphereGeometry(1, 16, 12);
    var dos = maille(sphere, plume, 0, 0.36, -0.02); dos.scale.set(0.3, 0.37, 0.27); corps.add(dos);
    var ventre = maille(sphere, blanc, 0, 0.33, 0.07); ventre.scale.set(0.24, 0.31, 0.22); corps.add(ventre);
    corps.add(haut); haut.position.y = 0.62;
    var tete = maille(sphere, plume, 0, 0.08, 0); tete.scale.set(0.21, 0.2, 0.2); haut.add(tete);
    var face = maille(sphere, blanc, 0, 0.06, 0.07); face.scale.set(0.16, 0.14, 0.15); haut.add(face);
    var oeilG = maille(sphere, noir, -0.07, 0.11, 0.18), oeilD = maille(sphere, noir, 0.07, 0.11, 0.18);
    oeilG.scale.setScalar(0.032); oeilD.scale.setScalar(0.032); haut.add(oeilG); haut.add(oeilD);
    var reflet = basique(0xffffff);
    var rG = maille(sphere, reflet, -0.06, 0.125, 0.205), rD = maille(sphere, reflet, 0.08, 0.125, 0.205);
    rG.scale.setScalar(0.011); rD.scale.setScalar(0.011); haut.add(rG); haut.add(rD);
    var b = maille(new T3.ConeGeometry(0.055, 0.14, 8), bec, 0, 0.04, 0.24); b.rotation.x = PI / 2; haut.add(b);
    var joue = lambert(0xffa3b5);
    var jG = maille(sphere, joue, -0.12, 0.03, 0.14), jD = maille(sphere, joue, 0.12, 0.03, 0.14);
    jG.scale.setScalar(0.03); jD.scale.setScalar(0.03); haut.add(jG); haut.add(jD);
    // Écharpe à la couleur de l'équipe (et son pan).
    var echarpe = maille(new T3.TorusGeometry(0.17, 0.045, 8, 20), equipe, 0, 0.6, 0.01); echarpe.rotation.x = PI / 2; corps.add(echarpe);
    var pan = maille(new T3.BoxGeometry(0.07, 0.2, 0.035), equipe, 0.1, 0.48, 0.16); pan.rotation.z = 0.25; corps.add(pan);
    // Ailerons et pattes.
    var aileG = new T3.Group(), aileD = new T3.Group();
    aileG.position.set(-0.27, 0.48, 0); aileD.position.set(0.27, 0.48, 0);
    var ag = maille(sphere, plume, 0, -0.14, 0); ag.scale.set(0.05, 0.17, 0.1); aileG.add(ag);
    var ad = maille(sphere, plume, 0, -0.14, 0); ad.scale.set(0.05, 0.17, 0.1); aileD.add(ad);
    aileG.rotation.z = -0.25; aileD.rotation.z = 0.25;
    corps.add(aileG); corps.add(aileD);
    var piedG = maille(sphere, bec, -0.1, 0.02, 0.08), piedD = maille(sphere, bec, 0.1, 0.02, 0.08);
    piedG.scale.set(0.08, 0.03, 0.11); piedD.scale.set(0.08, 0.03, 0.11); corps.add(piedG); corps.add(piedD);
    // Chapeaux : bonnet à pompon, cache-oreilles, plumes en crête, bandeau à nœud (d'après la tenue).
    var chapeaux = [];
    var c0 = new T3.Group(); var bonnet = maille(new T3.SphereGeometry(0.2, 14, 8, 0, PI * 2, 0, PI / 2), equipe, 0, 0.12, 0); bonnet.scale.set(1.05, 0.9, 1.05); c0.add(bonnet);
    var revers = maille(new T3.TorusGeometry(0.19, 0.035, 6, 18), blanc, 0, 0.13, 0); revers.rotation.x = PI / 2; c0.add(revers);
    var pompon = maille(sphere, blanc, 0, 0.33, 0); pompon.scale.setScalar(0.06); c0.add(pompon); chapeaux.push(c0);
    var c1 = new T3.Group(); var arceau = maille(new T3.TorusGeometry(0.21, 0.018, 6, 18, PI), lambert(0x9aa6b8), 0, 0.08, 0); arceau.rotation.y = PI / 2; c1.add(arceau);
    [-1, 1].forEach(function (s) { var o = maille(sphere, equipe, s * 0.21, 0.06, 0); o.scale.set(0.05, 0.08, 0.08); c1.add(o); }); chapeaux.push(c1);
    var c2 = new T3.Group(); for (var q = 0; q < 3; q++) { var pl = maille(sphere, lambert(0xffd23a), (q - 1) * 0.05, 0.27, -0.02 - q * 0.03); pl.scale.set(0.025, 0.09, 0.03); pl.rotation.z = (q - 1) * 0.5; c2.add(pl); } chapeaux.push(c2);
    var c3 = new T3.Group(); var bandeau = maille(new T3.TorusGeometry(0.2, 0.025, 6, 20), equipe, 0, 0.12, 0); bandeau.rotation.x = PI / 2 - 0.2; c3.add(bandeau);
    [-1, 1].forEach(function (s) { var n = maille(sphere, equipe, s * 0.06, 0.2, -0.17); n.scale.set(0.06, 0.04, 0.03); c3.add(n); }); chapeaux.push(c3);
    chapeaux.forEach(function (h) { haut.add(h); });
    // Étoiles quand il est étourdi.
    var etoiles = new T3.Group(); etoiles.position.y = 0.98;
    for (var s = 0; s < 3; s++) { var et = maille(new T3.IcosahedronGeometry(0.05, 0), basique(0xffe14d), Math.cos(s * 2.1) * 0.22, 0, Math.sin(s * 2.1) * 0.22); etoiles.add(et); }
    etoiles.visible = false; corps.add(etoiles);
    // Ombre et anneau au sol.
    var ombre = maille(new T3.CircleGeometry(0.3, 16), basique(0x2a4a66, { transparent: true, opacity: 0.28, depthWrite: false }), 0, 0.005, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.34, 0.44, 24), basique(0xffffff, { transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.01, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    g.scale.setScalar(1.25);
    g.visible = false;
    return { g: g, corps: corps, haut: haut, plume: plume, bec: bec, equipe: equipe, chapeaux: chapeaux, aileG: aileG, aileD: aileD, piedG: piedG, piedD: piedD,
      etoiles: etoiles, ombre: ombre, anneau: anneau, phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, vi: -1, depuis: 0 };
  }
  function habiller(p, couleur, st) {
    p.equipe.color.setHex(couleur);
    p.anneau.material.color.setHex(couleur);
    if (st !== p.tenue) {
      p.tenue = st;
      p.chapeaux.forEach(function (h, i) { h.visible = i === (st & 3); });
      p.plume.color.setHex(PLUMES[(st >> 2) & 3]);
      p.bec.color.setHex(BECS[(st >> 4) & 3]);
    }
  }

  // --- Particules (éclaboussures, neige) et ronds dans l'eau ---------------------------------------
  var NP = 200, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.06, 0), basique(0xffffff), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (1 + Math.random() * 1.2);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 0.9; p.g = gravite === undefined ? 7 : gravite;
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
      if (p.y < 0) { p.y = 0; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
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
      var m = maille(geo, basique(0xffffff, { transparent: true, opacity: 0, depthWrite: false }), 0, 0.01, 0);
      m.rotation.x = -PI / 2; m.visible = false; R.scene.add(m);
      RONDS.push({ m: m, t: 9, max: 1 });
    }
  }
  var rondSuivant = 0;
  function rond(x, z, taille) {
    var r = RONDS[rondSuivant]; rondSuivant = (rondSuivant + 1) % NR;
    r.m.position.set(x, 0.01, z); r.t = 0; r.max = taille || 1; r.m.visible = true;
  }
  function majRonds(dt) {
    RONDS.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / 0.9;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.25 + f * 1.1) * r.max);
      r.m.material.opacity = 0.75 * (1 - f);
    });
  }
  // Plouf : gerbe d'eau et ronds.
  S.plouf = function (x, z, fort) {
    emettre(x, 0.1, z, 0xe8f8ff, fort ? 22 : 12, fort ? 1.6 : 1.1, 0.7);
    emettre(x, 0.1, z, 0x7cc8ee, fort ? 10 : 6, fort ? 1.3 : 0.9, 0.6);
    rond(x, z, fort ? 1.1 : 0.8);
    setTimeout(function () { rond(x, z, fort ? 0.8 : 0.6); }, 180);
  };

  // --- La banquise d'une manche ---------------------------------------------------------------------
  var B = { cle: '', NG: 0, vu: [], depuis: [], visibles: [] };
  function cleBanquise(e) { return e.man + ':' + e.ca + ':' + e.NG + ':' + e.mc.join(','); }
  function nouvelleBanquise(e, maintenant) {
    var N = e.NG * e.NG;
    if (B.NG !== e.NG) { B.NG = e.NG; batirRive(e); }
    B.vu = []; B.depuis = []; B.visibles = [];
    for (var i = 0; i < N; i++) { B.vu.push(e.gs[i]); B.depuis.push(maintenant - 9); if (e.gm[i]) B.visibles.push(i); }
    G.glacons.count = B.visibles.length; G.felures.count = B.visibles.length;
    cadre.cle = '';
  }
  // Un glaçon : position et teinte selon son état (fissure qui tremble, coulée, regel qui remonte).
  function poserGlacon(e, n, i, kk, maintenant) {
    var m = (e.NG - 1) >> 1, x = (i % e.NG) - m, z = ((i / e.NG) | 0) - m, s = e.gs[i], h = hash(i * 7 + e.ca * 3 + 1);
    var y = 0, sy = 1, sxz = 1, rx = 0, rz = 0, ox = 0, oz = 0, fel = 0;
    var teinte = 0.96 + h * 0.04, bleu = 0, depuis = maintenant - B.depuis[i];
    if (s === GS.SOLIDE) {
      if (B.vu[i] === GS.SOLIDE && depuis < 0.35) { sxz = 0.7 + 0.3 * rebond(depuis / 0.35); }
    } else if (s === GS.FISSURE) {
      var reste = e.gt[i] - kk, f = borne(1 - reste / 40, 0, 1);
      bleu = 0.2 + 0.5 * f;
      var amp = reste < 14 ? 0.05 * (1 - reste / 14) + 0.01 : 0.008;
      ox = Math.sin(maintenant * 47 + i) * amp; oz = Math.cos(maintenant * 53 + i * 2) * amp;
      rx = Math.sin(maintenant * 31 + i) * amp * 0.6; rz = Math.cos(maintenant * 29 + i) * amp * 0.6;
      y = -0.02 * f;
      fel = 0.45 + 0.55 * f;
    } else if (s === GS.EAU) {
      if (depuis < 0.7) { var q = depuis / 0.7; y = -0.15 - q * 0.6; rx = (h - 0.5) * 0.9 * q; rz = (hash(i + 5) - 0.5) * 0.9 * q; bleu = 0.6; }
      else sxz = 0;
    } else {
      // Regel : une fine plaque monte à la surface.
      var r = borne(1 - (e.gt[i] - kk) / O.REGEL_DUREE, 0, 1);
      y = -0.17 + 0.07 * r; sy = 0.35 + 0.3 * r; sxz = 0.7 + 0.25 * r; bleu = 0.75 - 0.4 * r;
    }
    tmp.position.set(x + ox, y, z + oz); tmp.rotation.set(rx, h * 0.02, rz); tmp.scale.set(sxz || 0.0001, sy, sxz || 0.0001); tmp.updateMatrix();
    G.glacons.setMatrixAt(n, tmp.matrix);
    coul.setRGB(teinte, teinte, teinte).lerp(coul2.setHex(0x6fb6e0), bleu);
    G.glacons.setColorAt(n, coul);
    tmp.position.set(x + ox, HAUT + 0.006 + y, z + oz); tmp.rotation.set(-PI / 2 + rx, 0, h * 6 + rz); tmp.scale.setScalar(fel || 0.0001); tmp.updateMatrix();
    G.felures.setMatrixAt(n, tmp.matrix);
  }
  function majBanquise(e, alpha, maintenant) {
    var kk = e.k + alpha;
    for (var n = 0; n < B.visibles.length; n++) {
      var i = B.visibles[n], s = e.gs[i];
      if (s !== B.vu[i]) {
        // Le glaçon vient de couler : éclaboussure ; de regeler : petites étincelles.
        var m = (e.NG - 1) >> 1, x = (i % e.NG) - m, z = ((i / e.NG) | 0) - m;
        if (s === GS.EAU && B.vu[i] === GS.FISSURE) { emettre(x, 0.1, z, 0xe8f8ff, 4, 0.8, 0.5); rond(x, z, 0.7); }
        if (s === GS.SOLIDE) emettre(x, 0.25, z, 0xffffff, 2, 0.4, 0.5, 1);
        B.vu[i] = s; B.depuis[i] = maintenant;
      }
      poserGlacon(e, n, i, kk, maintenant);
    }
    G.glacons.instanceMatrix.needsUpdate = true; if (G.glacons.instanceColor) G.glacons.instanceColor.needsUpdate = true;
    G.felures.instanceMatrix.needsUpdate = true;
  }
  function suivreBanquise(e, maintenant) {
    var cle = cleBanquise(e);
    if (cle !== B.cle) { B.cle = cle; nouvelleBanquise(e, maintenant); }
  }
  // La mer ondule.
  function mer(maintenant) {
    G.texVagues.offset.set(maintenant * 0.012, maintenant * 0.008);
    G.matMer.emissive.setHex(0x0b3d63).multiplyScalar(0.85 + 0.2 * Math.sin(maintenant * 1.3));
  }

  // --- Caméra : du côté du pingouin du joueur, cadre toute la banquise ------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1 };
  // Contour réel de la banquise : par secteur d'angle, le coin de glaçon le plus éloigné du centre
  // (un cercle sous-estimait les coins d'une banquise carrée, coupée sur les bords d'un téléphone).
  function contour(e) {
    var m = (e.NG - 1) >> 1, sect = [], NS = 24;
    for (var i = 0; i < e.NG * e.NG; i++) {
      if (!e.gm[i]) continue;
      var x = (i % e.NG) - m, z = ((i / e.NG) | 0) - m;
      for (var c = 0; c < 4; c++) {
        var px = x + (c & 1 ? 0.55 : -0.55), pz = z + (c & 2 ? 0.55 : -0.55), r2 = px * px + pz * pz;
        var s = Math.floor((Math.atan2(pz, px) / (PI * 2) + 1) * NS) % NS;
        if (!sect[s] || sect[s][2] < r2) sect[s] = [px, pz, r2];
      }
    }
    var pts = [];
    sect.forEach(function (p) { if (p) { pts.push([p[0], 0, p[1]]); pts.push([p[0], 1.1, p[1]]); } });
    if (!pts.length) pts.push([0, 0, 0]);
    return pts;
  }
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
  function cadrer(e, u) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = e.NG + ':' + e.man + ':' + e.ca + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 46 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.16 : 0.96;
    var hautPx = portrait ? (l < 520 ? 104 : 90) : (h < 520 ? 52 : 80), basPx = portrait ? 34 : 16;
    var bornes = { x: 1 - 2 * 8 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var tz = 0, d = 30, pts = contour(e);
    for (var passe = 0; passe < 4; passe++) {
      var lo = 4, hi = 220;
      for (var it = 0; it < 28; it++) { var mi = (lo + hi) / 2; if (projeteDans(mi, tz, elev, u, pts, bornes).ok) hi = mi; else lo = mi; }
      d = hi;
      var r = projeteDans(d, tz, elev, u, pts, bornes);
      var milieu = (bornes.haut + bornes.bas) / 2, ecart = (r.ymin + r.ymax) / 2 - milieu;
      tz -= ecart * d * 0.32;
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tz = cadre.tz;
    if (orbite === undefined) {
      cam.position.set(u[0] * (tz + Math.cos(el) * d), Math.sin(el) * d, u[1] * (tz + Math.cos(el) * d));
      cam.lookAt(u[0] * tz, 0, u[1] * tz);
      if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
      return;
    }
    var dd = d * 0.95, hz = Math.cos(el * 0.92) * dd;
    cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.92) * dd, Math.cos(orbite) * hz);
    cam.lookAt(0, 0, 0);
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
  S.ecranPingouin = function (e, c) { var p = G.pingouins[c]; return ecran(p.px, 1.5, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };

  // --- Pingouins à l'écran ------------------------------------------------------------------------------
  function pointRive(e, c) { var u = dirPlace(e, e.sd[c]), r = rayonRive(e) + 0.85; return [u[0] * r, u[1] * r]; }
  function majPingouins(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha;
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.pingouins[c], vis = c < e.nc && !!e.ac[c] && e.vi[c] !== V.ABSENT;
      p.g.visible = vis;
      if (!vis) continue;
      habiller(p, F.couleur(e, c), e.st[c]);
      if (e.vi[c] !== p.vi) { p.vi = e.vi[c]; p.depuis = maintenant; }
      var x = e.px[c], y = e.py[c], wx, wz, hy = 0, sur = e.vi[c] === V.GLACE;
      if (sur && prec && prec.px && prec.man === e.man && prec.vi && prec.vi[c] === V.GLACE) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var etourdi = sur && e.et[c] > k, glisse = sur && e.gl[c] > k, enLAir = sur && e.sa[c] > k;
      var nage = e.vi[c] === V.EAU, rive = e.vi[c] === V.RIVE;
      if (sur) { wx = x * K; wz = y * K; hy = HAUT; }
      else {
        var q = rive ? 1 : borne((kk - e.fk[c]) / O.NAGE, 0, 1), pr = pointRive(e, c), fx = e.fx[c] * K, fz = e.fy[c] * K;
        // Il coule un instant, puis nage jusqu'à la rive.
        var nageF = borne((q - 0.18) / 0.82, 0, 1);
        wx = fx + (pr[0] - fx) * nageF; wz = fz + (pr[1] - fz) * nageF;
        hy = rive ? 0.2 : -0.42 + (q < 0.18 ? 0.25 * (1 - q / 0.18) : 0.04 * Math.sin(maintenant * 6 + c));
        if (rive) hy += Math.max(0, Math.sin(maintenant * 7 + c * 1.7)) * 0.12;
      }
      // Saut : une belle courbe.
      if (enLAir) { var t = borne(1 - (e.sa[c] - kk) / O.SAUT_DUREE, 0, 1); hy += Math.sin(t * PI) * 0.85; }
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      // Il regarde où il veut aller (sa direction dans la simulation), sur la rive vers la banquise.
      var cible = p.cap;
      if (sur) { if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]); }
      else if (rive) cible = Math.atan2(-wx, -wz);
      else if (dist > 0.002) cible = Math.atan2(dx, dz);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * (etourdi ? 4 : 12));
      if (etourdi) p.cap += dt * 9;
      p.g.position.set(wx, hy, wz);
      p.corps.rotation.y = p.cap;
      // Attitudes : dandine en marchant, à plat ventre en glissade, ailes levées en l'air, la tête hors de l'eau à la nage.
      var marche = sur && !glisse && !enLAir ? Math.min(1, p.vitesse / 2) : 0;
      p.phase += dt * (5 + p.vitesse * 4);
      var dand = Math.sin(p.phase) * 0.2 * marche;
      p.corps.rotation.z = dand;
      p.corps.rotation.x = glisse ? 1.25 : nage ? 0.5 : enLAir ? -0.15 : 0;
      p.corps.position.y = glisse ? 0.06 : Math.abs(Math.sin(p.phase)) * 0.04 * marche;
      p.piedG.position.z = 0.08 + Math.sin(p.phase) * 0.06 * marche; p.piedD.position.z = 0.08 - Math.sin(p.phase) * 0.06 * marche;
      var ailes = enLAir ? 1.3 : glisse ? 0.1 : rive ? 0.9 + Math.sin(maintenant * 14 + c) * 0.5 : nage ? 0.6 + Math.sin(maintenant * 8 + c) * 0.5 : 0.25 + Math.abs(dand) * 1.5;
      p.aileG.rotation.z = -ailes; p.aileD.rotation.z = ailes;
      p.etoiles.visible = etourdi;
      if (etourdi) p.etoiles.rotation.y += dt * 8;
      var estMoi = c === moi;
      p.anneau.visible = sur && !enLAir;
      p.ombre.visible = sur;
      p.ombre.position.y = enLAir ? -hy + HAUT + 0.005 : 0.005;
      p.anneau.scale.setScalar(estMoi ? 1.12 + 0.1 * Math.sin(maintenant * 5) : 0.95);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      if (glisse && Math.random() < dt * 30) emettre(wx, 0.25, wz, 0xffffff, 1, 0.5, 0.4);
      if (nage && Math.random() < dt * 6) rond(wx, wz, 0.35);
    }
  }

  // Étiquette « Toi » au-dessus de son pingouin.
  var etiq = null;
  function majEtiquette(e, moi) {
    if (!etiq) { etiq = F.creer('div', 'etiq3d moi'); document.getElementById('etiquettes').appendChild(etiq); }
    if (moi === null || moi === undefined || moi < 0 || !e.ac[moi] || e.vi[moi] === V.ABSENT) { etiq.style.display = 'none'; return; }
    if (etiq.textContent !== F.T('nom.toi')) etiq.textContent = F.T('nom.toi');
    var p = G.pingouins[moi], s = ecran(p.px, p.g.position.y + 1.45, p.pz);
    if (!s) { etiq.style.display = 'none'; return; }
    etiq.style.display = 'block';
    etiq.style.left = s.x + 'px'; etiq.style.top = s.y + 'px';
  }

  // Boutons du saut et de la glissade : cachés si le niveau ne les a pas, grisés pendant la recharge.
  var boutons = {};
  function majBouton(id, permis, attente) {
    var b = boutons[id] || (boutons[id] = document.getElementById('act-' + id));
    if (!b) return;
    if (b.style.display !== (permis ? '' : 'none')) b.style.display = permis ? '' : 'none';
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
  }
  function majBoutons(e, moi) {
    var ici = moi >= 0 && e.vi[moi] === V.GLACE && e.ph === 1;
    majBouton('saut', !!(e.fl & O.F_SAUT), !ici || e.sr[moi] > e.k || e.sa[moi] > e.k);
    majBouton('glisse', !!(e.fl & O.F_GLISSE), !ici || e.gr[moi] > e.k || e.sa[moi] > e.k);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { B.cle = ''; cadre.cle = ''; if (e) suivreBanquise(e, performance.now() / 1000); };
  S.quitter = function () { if (etiq) etiq.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreBanquise(e, maintenant);
    secousse.f = Math.max(0, secousse.f - dt * 1.2);
    placerCamera(e, S.cote(e, moi));
    majBanquise(e, alpha, maintenant);
    majPingouins(e, prec, alpha, moi, maintenant, dt);
    majParticules(dt); majRonds(dt);
    mer(maintenant);
    majEtiquette(e, moi);
    majBoutons(e, moi);
  };

  // --- Menus : une banquise vivante derrière les écrans (quatre robots jouent) ------------------------
  var demo = { s: null, acc: 0, angle: 0.4, graine: 13 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 60; k++) demo.s.avancer([]);
    demo.acc = 0; B.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (etiq) etiq.style.display = 'none';
    suivreBanquise(e, maintenant);
    demo.angle += dt * 0.07;
    placerCamera(e, [0, 1], demo.angle);
    majBanquise(e, alpha, maintenant);
    majPingouins(e, demo.s.prec, alpha, -1, maintenant, dt);
    majParticules(dt); majRonds(dt);
    mer(maintenant);
  };

  // --- Affiche (window.JEL_AFFICHE) : un pingouin file sur le ventre, un autre fait plouf ---------------
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261217, { mode: 'chacun4', carte: 'ronde', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 30; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, m = (e.NG - 1) >> 1, i;
    B.cle = ''; suivreBanquise(e, maintenant - 5);
    // Quelques glaçons coulés et fissurés autour de la scène.
    var trous = [[2, 0], [3, 0], [2, -1], [-2, 2], [-3, 1], [0, -3], [1, -3]], felures = [[1, 1], [-1, 0], [0, 2], [2, 2]];
    trous.forEach(function (q) { i = (q[1] + m) * e.NG + q[0] + m; e.gs[i] = GS.EAU; e.gt[i] = 0; B.vu[i] = GS.EAU; B.depuis[i] = maintenant - 9; });
    felures.forEach(function (q) { i = (q[1] + m) * e.NG + q[0] + m; e.gs[i] = GS.FISSURE; e.gt[i] = e.k + 8; B.vu[i] = GS.FISSURE; });
    // Le héros (0) glisse vers la droite ; le 1 tombe à l'eau ; les autres regardent.
    var HX = 0.45, HZ = 0.7, TX = 1.95, TZ = -0.45;   // héros (devant, à gauche) ; pingouin qui tombe (derrière, à droite)
    var pos = [[HX, HZ], [TX, TZ], [-0.45, -1.7], [0.95, -2.35]];
    for (var c = 0; c < 4; c++) { e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.vi[c] = V.GLACE; e.sa[c] = 0; e.et[c] = 0; e.gl[c] = 0; }
    e.gl[0] = e.k + 5; e.dx[0] = 45; e.dy[0] = 90;   // file vers l'avant, à droite : on voit sa tête
    e.dx[2] = 60; e.dy[2] = 80; e.dx[3] = -20; e.dy[3] = 100;
    e.vi[1] = V.EAU; e.fk[1] = e.k - 2; e.fx[1] = e.px[1]; e.fy[1] = e.py[1];
    for (c = 0; c < O.CAMPS; c++) { G.pingouins[c].px = e.px[c] * K; G.pingouins[c].pz = e.py[c] * K; G.pingouins[c].cap = Math.atan2(e.dx[c] || 0, e.dy[c] || 1); }
    majBanquise(e, 0, maintenant);
    majPingouins(e, null, 0, -1, maintenant, 0.016);
    var h = G.pingouins[0];
    h.anneau.visible = false; h.corps.rotation.x = 0.62; h.aileG.rotation.z = -1.1; h.aileD.rotation.z = 1.1;   // penché en avant, ailes ouvertes
    var t1 = G.pingouins[1];
    t1.g.position.set(TX, -0.1, TZ); t1.corps.rotation.x = -0.35; t1.aileG.rotation.z = -1.5; t1.aileD.rotation.z = 1.5; t1.corps.rotation.y = -2.2;
    // Gerbe d'eau figée autour du pingouin qui tombe, neige derrière le héros (même affiche à chaque fois).
    var graine = 4242, n = 0;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (n = 0; n < 34; n++) {
      var p = P[n], a = hasard() * PI * 2, r = 0.2 + hasard() * 0.7;
      p.x = TX + Math.cos(a) * r; p.z = TZ + Math.sin(a) * r * 0.6; p.y = 0.05 + hasard() * 1.0 * (1 - r * 0.6);
      p.vx = p.vy = p.vz = 0; p.g = 0; p.vie = p.max = 30; p.s = 0.6 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xe8f8ff : 0x8fd3f2));
    }
    for (; n < 54; n++) {
      var q2 = P[n], d = 0.3 + hasard() * 0.9;
      q2.x = HX - d * 0.45 + (hasard() - 0.5) * 0.3; q2.z = HZ - d * 0.9 + (hasard() - 0.5) * 0.4; q2.y = 0.2 + hasard() * 0.35;
      q2.vx = q2.vy = q2.vz = 0; q2.g = 0; q2.vie = q2.max = 30; q2.s = 0.4 + hasard() * 0.6;
      G.part.setColorAt(n, coul.setHex(0xffffff));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    rond(TX, TZ, 1.1); RONDS[0].t = 0.25; majRonds(0.0001);
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 44 : 36; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(0.8, 2.3, 4.3);
    cam.lookAt(1.0, 0.3, 0.1);
    R.scene.fog.near = 30; R.scene.fog.far = 90;
  };
})();
