/*
 * JEL_3D (version 1) : l'atelier 3D des jeux de la boucle de nuit, posé après Three.js.
 * Mode d'emploi, exemples et pièges : docs/boucle/moteurs.md. Le jeu n'a pas à relire ce fichier.
 *   var M = JEL_3D.monde({ ambiance: 'jour' });  M.boucle(function (dt, t) { … });
 * Rien ici ne décide du jeu : lumière, ciel, matières, formes, personnages, particules, caméra, finesse.
 */
(function () {
  'use strict';
  var T = window.THREE;
  if (!T) return;
  var J = window.JEL_3D = { version: 1, T: T };
  var PI = Math.PI, TAU = PI * 2;
  var tmp = new T.Object3D(), c1 = new T.Color(), c2 = new T.Color(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion();

  // --- Petits outils ---------------------------------------------------------------------------
  J.borne = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  J.melange = function (a, b, f) { return a + (b - a) * f; };
  J.vers = function (a, b, vitesse, dt) { return b + (a - b) * Math.exp(-vitesse * dt); };       // approche douce, même allure à 30 ou 120 images/s
  J.versAngle = function (a, b, vitesse, dt) { var d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * (1 - Math.exp(-vitesse * dt)); };
  J.hasard = function (graine) { var s = graine | 0 || 1; return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  J.teinte = function (a, b, f) { return c1.setHex(a).lerp(c2.setHex(b), J.borne(f, 0, 1)).getHex(); };
  J.eclaircir = function (a, f) { return f >= 0 ? J.teinte(a, 0xffffff, f) : J.teinte(a, 0x000000, -f); };
  function grain(x, y) { var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  J.bruit = function (x, y) {
    var i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = grain(i, j), b = grain(i + 1, j), c = grain(i, j + 1), d = grain(i + 1, j + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  J.relief = function (x, y, n) { var s = 0, p = 1, f = 1, q = 0; for (var i = 0; i < (n || 4); i++) { s += J.bruit(x * f + i * 17.3, y * f - i * 9.1) * p; q += p; p *= 0.5; f *= 2.1; } return s / q; };
  function vec(p, sortie) { return Array.isArray(p) ? sortie.set(p[0], p[1] || 0, p[2] || 0) : sortie.copy(p.isVector3 ? p : p.position || p); }

  // --- Ambiances : ciel, soleil, lumière du ciel et du sol, brume, halo, bords assombris ---------
  J.AMBIANCES = {
    jour:   { haut: 0x2585e8, horizon: 0xbfeaff, bas: 0xa9dcb4, soleil: 0xfff0cf, force: 2.9, ciel: 0xd3ecff, sol: 0x9cc486, douce: 1.55, dir: [0.55, 1, 0.45], nuages: 0.55, lueur: 0.3, brume: 0.45, bords: 0.16 },
    matin:  { haut: 0x5aa7e8, horizon: 0xffe3c2, bas: 0xffcfae, soleil: 0xffdba6, force: 2.7, ciel: 0xffeedd, sol: 0xc9b48e, douce: 1.4, dir: [0.9, 0.62, 0.35], nuages: 0.45, lueur: 0.45, brume: 0.6, bords: 0.18 },
    soir:   { haut: 0x3b2a78, horizon: 0xff9a5a, bas: 0xb04a5e, soleil: 0xffa85c, force: 3.0, ciel: 0xc58adf, sol: 0x8a4f4a, douce: 1.35, dir: [-0.9, 0.5, -0.3], nuages: 0.5, lueur: 0.6, brume: 0.55, bords: 0.26 },
    nuit:   { haut: 0x070d2e, horizon: 0x2c4a94, bas: 0x101a3c, soleil: 0xa9c4ff, force: 2.0, ciel: 0x6f8fe6, sol: 0x35456f, douce: 1.45, dir: [-0.5, 0.9, 0.45], nuages: 0.18, etoiles: 1, lueur: 0.75, brume: 0.5, bords: 0.3 },
    neige:  { haut: 0x6db4ea, horizon: 0xeaf6ff, bas: 0xdcecf8, soleil: 0xfff2dc, force: 2.5, ciel: 0xd9ecff, sol: 0xb9cde6, douce: 1.5, dir: [0.7, 0.75, 0.4], nuages: 0.35, lueur: 0.35, brume: 0.6, bords: 0.16 },
    desert: { haut: 0x2f8ad6, horizon: 0xffe6b0, bas: 0xe8b878, soleil: 0xffe2a8, force: 3.3, ciel: 0xffe9c8, sol: 0xd9a866, douce: 1.3, dir: [0.8, 0.85, -0.3], nuages: 0.12, lueur: 0.4, brume: 0.55, bords: 0.2 },
    orage:  { haut: 0x1a2338, horizon: 0x71839c, bas: 0x3d4a5c, soleil: 0xcfe0ff, force: 1.9, ciel: 0x9fb4d0, sol: 0x4b5666, douce: 1.5, dir: [0.4, 1, -0.4], nuages: 0.95, lueur: 0.45, brume: 0.75, bords: 0.32 },
    grotte: { haut: 0x120d1e, horizon: 0x3b2c55, bas: 0x160f22, soleil: 0xffc78a, force: 2.3, ciel: 0x8a78c4, sol: 0x5a3f3a, douce: 1.35, dir: [0.3, 1, 0.55], nuages: 0, lueur: 0.8, brume: 0.7, bords: 0.38 },
    horreur: { haut: 0x100e22, horizon: 0x5d4a72, bas: 0x1f1728, soleil: 0xb9c8ff, force: 2.6, ciel: 0x9a9ad6, sol: 0x5d4848, douce: 1.75, dir: [-0.7, 0.75, -0.5], nuages: 0.5, etoiles: 0.3, lueur: 0.8, brume: 0.7, bords: 0.36 },
    espace: { haut: 0x04040f, horizon: 0x1c1440, bas: 0x090818, soleil: 0xffffff, force: 3.0, ciel: 0x7d7ff0, sol: 0x4a2f78, douce: 1.0, dir: [0.7, 0.6, 0.6], nuages: 0, etoiles: 1, lueur: 0.8, brume: 0, bords: 0.3 },
    neon:   { haut: 0x0a0620, horizon: 0x5a1a86, bas: 0x120830, soleil: 0xb7a4ff, force: 1.7, ciel: 0x8f6bff, sol: 0xff4fa0, douce: 1.25, dir: [-0.4, 1, 0.5], nuages: 0, etoiles: 0.5, lueur: 1.1, brume: 0.55, bords: 0.34 },
    bonbon: { haut: 0x8f7bf0, horizon: 0xffd0ea, bas: 0xffc2dc, soleil: 0xfff0d8, force: 2.6, ciel: 0xffe0f4, sol: 0xe8a0d0, douce: 1.6, dir: [0.5, 1, 0.5], nuages: 0.6, lueur: 0.4, brume: 0.3, bords: 0.12 },
    ocean:  { haut: 0x1470c8, horizon: 0xb4f0f4, bas: 0x3fb8cc, soleil: 0xfff2cc, force: 3.0, ciel: 0xc8f2ff, sol: 0x4fb0c4, douce: 1.5, dir: [0.4, 0.95, -0.5], nuages: 0.5, lueur: 0.4, brume: 0.5, bords: 0.16 },
    abysses: { haut: 0x0a4f86, horizon: 0x127a9e, bas: 0x041a38, soleil: 0xa8f0ff, force: 2.1, ciel: 0x5cc4e6, sol: 0x12466e, douce: 1.5, dir: [0.2, 1, 0.2], nuages: 0, lueur: 0.8, brume: 0.95, bords: 0.32 }
  };
  // Valeurs partagées par toutes les matières (reflets du ciel, vent, heure) : changées par l'ambiance, sans recompiler.
  var U = J.partage = { uCielH: { value: new T.Color(0xbfeaff) }, uCielB: { value: new T.Color(0x9cc486) }, uTemps: { value: 0 }, uVent: { value: 1 } };

  // --- Matières ---------------------------------------------------------------------------------
  // aspect : 'mat' (terre, tissu), 'doux' (peau, pâte à modeler), 'brillant' (jouet verni), 'metal', 'verre', 'glace', 'lumineux'.
  var ASPECTS = {
    mat: { rebord: 0.28, reflet: 0, eclat: 0, dur: 1 }, doux: { rebord: 0.5, reflet: 0.1, eclat: 0.12, dur: 14 },
    brillant: { rebord: 0.3, reflet: 0.62, eclat: 0.85, dur: 90 }, metal: { rebord: 0.15, reflet: 0.8, eclat: 1.2, dur: 60, metal: 1 },
    verre: { rebord: 0.5, reflet: 0.9, eclat: 1.4, dur: 160, opacite: 0.42 }, glace: { rebord: 0.7, reflet: 0.75, eclat: 1.1, dur: 110 }
  };
  J.matiere = function (couleur, o) {
    o = Object.assign({}, o || {});
    var nom = o.aspect || 'mat', a = ASPECTS[nom] || ASPECTS.mat;
    if (nom === 'lumineux') {
      var f = o.force === undefined ? 2.2 : o.force; delete o.aspect; delete o.force;
      var mb = new T.MeshBasicMaterial(Object.assign({ color: couleur }, o)); mb.color.multiplyScalar(f); return mb;
    }
    var plate = !!o.plate, rebord = o.rebord === undefined ? a.rebord : o.rebord, teinteR = new T.Color(o.teinteRebord === undefined ? 0xffffff : o.teinteRebord);
    var reflet = o.reflet === undefined ? a.reflet : o.reflet, metal = a.metal || 0, vent = o.vent || 0;
    ['aspect', 'rebord', 'teinteRebord', 'reflet', 'vent', 'plate'].forEach(function (k) { delete o[k]; });
    var base = { color: couleur === undefined ? 0xffffff : couleur, shininess: a.dur, specular: new T.Color(0xffffff).multiplyScalar(a.eclat * 0.35) };
    if (a.opacite) { base.transparent = true; base.opacity = a.opacite; }
    var m = new T.MeshPhongMaterial(Object.assign(base, o));
    m.onBeforeCompile = function (s) {
      s.uniforms.uCielH = U.uCielH; s.uniforms.uCielB = U.uCielB; s.uniforms.uTemps = U.uTemps; s.uniforms.uVent = U.uVent;
      s.uniforms.uJ = { value: new T.Vector4(rebord, reflet, metal, vent) }; s.uniforms.uTeinteR = { value: teinteR };
      if (vent) {
        s.vertexShader = 'uniform float uTemps; uniform float uVent; uniform vec4 uJ;\n' + s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n  vec3 jO = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;\n  #ifdef USE_INSTANCING\n  jO = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;\n  #endif\n' +
          '  float jB = sin(uTemps * 1.7 + jO.x * 0.35 + jO.z * 0.27) + 0.45 * sin(uTemps * 4.1 + jO.x * 1.3 + position.y);\n  transformed.x += jB * uJ.w * uVent * position.y * position.y * 0.35;\n  transformed.z += jB * uJ.w * uVent * position.y * position.y * 0.18;');
      }
      if (plate) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
      s.fragmentShader = 'uniform vec4 uJ; uniform vec3 uTeinteR; uniform vec3 uCielH; uniform vec3 uCielB;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
        '  vec3 jN = normalize(normal), jV = normalize(vViewPosition);\n  float jF = pow(1.0 - clamp(abs(dot(jN, jV)), 0.0, 1.0), 3.0);\n' +
        '  vec3 jR = inverseTransformDirection(reflect(-jV, jN), viewMatrix);\n  vec3 jC = mix(uCielB, uCielH, smoothstep(-0.2, 0.45, jR.y));\n  jC += vec3(0.5) * smoothstep(0.62, 0.95, jR.y);\n' +
        '  outgoingLight = mix(outgoingLight, jC * mix(vec3(1.0), diffuseColor.rgb * 1.25, uJ.z), uJ.y * mix(0.06 + 0.94 * jF, 0.72, uJ.z));\n' +
        '  outgoingLight += uTeinteR * uCielH * (uJ.x * jF) * (0.35 + 0.65 * diffuseColor.rgb);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = function () { return 'jel3d-' + (vent ? 'v' : '') + (plate ? 'p' : ''); };
    return m;
  };
  // Image peinte par le code, à poser sur une matière (map) : J.toile(256, function (ctx, taille) { … }, { repete: [4, 4] }).
  J.toile = function (taille, dessin, o) {
    var cv = document.createElement('canvas'); cv.width = cv.height = taille; dessin(cv.getContext('2d'), taille);
    var t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (o && o.repete) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(o.repete[0], o.repete[1]); }
    return t;
  };

  // --- Formes : arrondies, jamais d'arêtes nues --------------------------------------------------
  var F = J.formes = {};
  F.boite = function (l, h, p, r, detail) {
    r = Math.min(r === undefined ? Math.min(l, h, p) * 0.18 : r, l / 2, h / 2, p / 2);
    var n = (detail || 3) * 2 + 1, g = new T.BoxGeometry(1, 1, 1, n, n, n), a = g.attributes.position, b = g.attributes.normal;
    var bx = l / 2 - r, by = h / 2 - r, bz = p / 2 - r;
    for (var i = 0; i < a.count; i++) {
      v1.set(a.getX(i), a.getY(i), a.getZ(i)); v2.copy(v1).normalize();
      a.setXYZ(i, (v1.x > 0 ? bx : -bx) + v2.x * r, (v1.y > 0 ? by : -by) + v2.y * r, (v1.z > 0 ? bz : -bz) + v2.z * r);
      b.setXYZ(i, v2.x, v2.y, v2.z);
    }
    return g;
  };
  F.boule = function (r, detail) { return new T.SphereGeometry(r, detail || 28, Math.round((detail || 28) * 0.7)); };
  F.capsule = function (r, longueur) { return new T.CapsuleGeometry(r, longueur, 8, 20); };
  F.cylindre = function (r0, r1, h, bord) {                          // r0 en bas, r1 en haut, arêtes adoucies
    bord = Math.min(bord === undefined ? Math.min(r0, r1 || r0, h) * 0.18 : bord, h / 2);
    var pts = [new T.Vector2(0, -h / 2)], k, n = 4;
    for (k = 0; k <= n; k++) pts.push(new T.Vector2(Math.max(0, r0 - bord + Math.sin(k / n * PI / 2) * bord), -h / 2 + bord - Math.cos(k / n * PI / 2) * bord));
    for (k = 0; k <= n; k++) pts.push(new T.Vector2(Math.max(0, r1 - bord + Math.cos(k / n * PI / 2) * bord), h / 2 - bord + Math.sin(k / n * PI / 2) * bord));
    pts.push(new T.Vector2(0, h / 2));
    return new T.LatheGeometry(pts, 28);
  };
  F.oeuf = function (r, haut, pointe) {                              // pointe > 0 : plus étroit en haut
    var g = new T.SphereGeometry(r, 32, 24), p = pointe === undefined ? 0.22 : pointe;
    return J.deformer(g, function (v) { var k = 1 - p * (v.y / r) * (v.y > 0 ? 1 : 0.35); v.x *= k; v.z *= k; v.y *= (haut || r * 2.5) / (2 * r); });
  };
  function contour(points, epais, arrondi) {
    var s = new T.Shape(); points.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); s.closePath();
    var g = new T.ExtrudeGeometry(s, { depth: epais, bevelEnabled: true, bevelThickness: arrondi, bevelSize: arrondi, bevelSegments: 4, curveSegments: 12 });
    g.translate(0, 0, -epais / 2); return g;
  }
  F.etoile = function (r, creux, epais) {
    var pts = [], n = 5; for (var i = 0; i < n * 2; i++) { var a = i * PI / n + PI / 2, q = i % 2 ? r * (creux || 0.52) : r; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
    return contour(pts, epais || r * 0.3, r * 0.12);
  };
  F.coeur = function (r) {
    var pts = []; for (var i = 0; i < 40; i++) { var a = i / 40 * TAU; pts.push([16 * Math.pow(Math.sin(a), 3) * r / 17, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * r / 17]); }
    return contour(pts, r * 0.35, r * 0.14);
  };
  F.gemme = function (r) { var g = new T.CylinderGeometry(r * 0.62, r, r * 0.45, 8, 1), h = new T.ConeGeometry(r, r * 1.05, 8, 1); h.rotateX(PI); return J.fusion([[g, [0, r * 0.22, 0], 0xffffff], [h, [0, -r * 0.52, 0], 0xffffff]], { facettes: true }); };
  F.tube = function (points, r, ferme) { return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(function (p) { return new T.Vector3(p[0], p[1], p[2]); }), !!ferme), points.length * 8, r, 12, !!ferme); };
  F.galet = function (r, graine, creux) {                            // rocher ou caillou : boule cabossée
    var d = (graine || 1) * 7.3; return J.deformer(new T.IcosahedronGeometry(r, 3), function (v) { var k = 1 + (J.relief(v.x / r * 1.4 + d, v.y / r * 1.4 + v.z / r * 1.1 + d, 3) - 0.5) * (creux || 0.7); v.multiplyScalar(k); v.y *= 0.82; }, true);
  };
  J.deformer = function (g, fn, facettes) {
    if (facettes && g.index) g = g.toNonIndexed();
    var a = g.attributes.position; for (var i = 0; i < a.count; i++) { v1.set(a.getX(i), a.getY(i), a.getZ(i)); fn(v1, i); a.setXYZ(i, v1.x, v1.y, v1.z); }
    g.computeVertexNormals(); return g;
  };
  // Plusieurs formes en une seule, teintées sommet par sommet : un décor ou un objet entier en un dessin.
  // liste : [forme, place, teinte] ; place : null, [x, y, z], ou { p: [x,y,z], r: [rx,ry,rz], e: échelle ou [ex,ey,ez] } ;
  // teinte : 0xrrggbb ou fonction (x, y, z, nx, ny, nz) → teinte. La matière doit avoir vertexColors: true.
  J.fusion = function (liste, o) {
    var pos = [], nor = [], col = [], idx = [], base = 0, facettes = o && o.facettes;
    liste.forEach(function (x) {
      var g = facettes && x[0].index ? x[0].toNonIndexed() : x[0].clone(), pl = x[1], t = x[2], i;
      if (facettes) g.computeVertexNormals();
      if (pl) {
        var p0 = Array.isArray(pl) ? pl : pl.p || [0, 0, 0], r0 = pl.r || [0, 0, 0], e0 = pl.e === undefined ? 1 : pl.e;
        tmp.position.set(p0[0], p0[1], p0[2]); tmp.rotation.set(r0[0], r0[1], r0[2]);
        if (Array.isArray(e0)) tmp.scale.set(e0[0], e0[1], e0[2]); else tmp.scale.setScalar(e0);
        tmp.updateMatrix(); g.applyMatrix4(tmp.matrix);
      }
      var p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color, ix = g.index;
      if (typeof t === 'number') c1.setHex(t);
      for (i = 0; i < p.count; i++) {
        var a = p.getX(i), b = p.getY(i), d = p.getZ(i), na = n.getX(i), nb = n.getY(i), nd = n.getZ(i);
        if (typeof t === 'function') c1.setHex(t(a, b, d, na, nb, nd)); else if (t === undefined || t === null) { if (c) c1.setRGB(c.getX(i), c.getY(i), c.getZ(i)); else c1.setHex(0xffffff); }
        pos.push(a, b, d); nor.push(na, nb, nd); col.push(c1.r, c1.g, c1.b);
      }
      if (ix) for (i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base); else for (i = 0; i < p.count; i++) idx.push(i + base);
      base += p.count;
    });
    var r = new T.BufferGeometry();
    r.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); r.setAttribute('color', new T.Float32BufferAttribute(col, 3)); r.setIndex(idx);
    return r;
  };
  // Dégradé de bas en haut, à donner comme teinte à fusion().
  J.degrade = function (bas, haut, y0, y1) { return function (x, y) { return J.teinte(bas, haut, (y - y0) / (y1 - y0)); }; };

  // --- Décors tout faits : modèles posés sur y = 0, à répéter avec semer() --------------------------
  var MOD = J.modeles = {};
  MOD.sapin = function (o) {
    o = o || {}; var v = o.teinte || 0x2f8f5b, l = [[F.cylindre(0.16, 0.11, 0.7, 0.03), [0, 0.35, 0], 0x7a5230]];
    for (var i = 0; i < 4; i++) { var r = 0.95 - i * 0.2, y = 0.75 + i * 0.48; l.push([J.deformer(new T.ConeGeometry(r, 0.85, 14, 2), function (p) { if (p.y < 0) { var a = Math.atan2(p.z, p.x); var k = 1 + Math.sin(a * 7) * 0.09; p.x *= k; p.z *= k; p.y -= Math.abs(Math.sin(a * 3.5)) * 0.08; } }), { p: [0, y, 0], r: [0, i * 0.7, 0] }, o.neige ? (function (yy) { return function (x, y2, z, nx, ny) { return y2 - yy > -0.12 + 0.1 * Math.sin(x * 9 + z * 7) ? 0xf4fbff : J.eclaircir(v, -0.12); }; })(y) : J.degrade(J.eclaircir(v, -0.3), J.eclaircir(v, 0.22), y - 0.45, y + 0.45)]); }
    return J.fusion(l);
  };
  MOD.arbre = function (o) {
    o = o || {}; var v = o.teinte || 0x5fb84a, g = o.graine || 1, h = J.hasard(g * 91), l = [[F.cylindre(0.2, 0.12, 1.3, 0.04), [0, 0.65, 0], J.degrade(0x6d4526, 0x9a6a3c, 0, 1.3)]];
    [[0, 1.95, 0, 0.82], [0.52, 1.62, 0.18, 0.55], [-0.5, 1.7, -0.12, 0.56], [0.1, 1.6, -0.5, 0.52], [-0.12, 1.62, 0.52, 0.5]].forEach(function (b) { l.push([J.deformer(new T.IcosahedronGeometry(b[3], 3), function (p) { p.multiplyScalar(1 + (J.relief(p.x * 3 + g, p.y * 3 + p.z * 2, 2) - 0.5) * 0.35); }), [b[0] + (h() - 0.5) * 0.12, b[1], b[2]], J.degrade(J.eclaircir(v, -0.34), J.eclaircir(v, 0.28), 1.1, 2.7)]); });
    return J.fusion(l);
  };
  MOD.palmier = function (o) {
    o = o || {}; var v = o.teinte || 0x3fae5a, l = [[F.tube([[0, 0, 0], [0.12, 0.9, 0], [0.38, 1.7, 0], [0.75, 2.4, 0]], 0.13), null, J.degrade(0x8a6238, 0xb98d57, 0, 2.4)]];
    for (var i = 0; i < 7; i++) { var f = J.deformer(new T.SphereGeometry(1, 14, 8), function (p) { p.x = p.x * 0.75 + 0.7; p.y *= 0.05; p.z *= 0.2 * (1.15 - p.x * 0.5); p.y += 0.28 * Math.sin(p.x * 1.7) - p.x * p.x * 0.34; }); l.push([f, { p: [0.75, 2.4, 0], r: [0, i / 7 * TAU, 0] }, function (x, y) { return J.teinte(J.eclaircir(v, -0.3), J.eclaircir(v, 0.25), (y - 1.6) / 1.1); }]); }
    l.push([F.boule(0.13, 12), [0.68, 2.3, 0.14], 0x7a4a26], [F.boule(0.13, 12), [0.85, 2.28, -0.1], 0x8a5730]);
    return J.fusion(l);
  };
  MOD.buisson = function (o) { o = o || {}; var v = o.teinte || 0x4fa64a, l = []; [[0, 0.3, 0, 0.42], [0.36, 0.22, 0.1, 0.3], [-0.34, 0.24, 0.05, 0.32], [0.05, 0.22, 0.32, 0.28]].forEach(function (b) { l.push([new T.IcosahedronGeometry(b[3], 2), [b[0], b[1], b[2]], J.degrade(J.eclaircir(v, -0.32), J.eclaircir(v, 0.24), 0, 0.75)]); }); return J.fusion(l); };
  MOD.rocher = function (o) { o = o || {}; var v = o.teinte || 0x8f8a94, m = o.mousse; return J.fusion([[F.galet(0.6, o.graine || 2), [0, 0.32, 0], function (x, y, z, nx, ny) { return m && ny > 0.62 ? m : J.teinte(J.eclaircir(v, -0.3), J.eclaircir(v, 0.22), ny * 0.5 + 0.5); }]]); };
  MOD.cristal = function (o) { o = o || {}; var v = o.teinte || 0x7fe0ff, l = []; [[0, 0, 0.26, 1.5, 0, 0], [0.28, 0.1, 0.17, 0.95, 0.1, -0.42], [-0.26, 0.06, 0.18, 1.05, -0.12, 0.38], [0.02, -0.26, 0.14, 0.75, -0.45, 0]].forEach(function (b) { var g = J.fusion([[new T.CylinderGeometry(b[2], b[2] * 0.8, b[3] * 0.75, 6), [0, b[3] * 0.375, 0], null], [new T.ConeGeometry(b[2], b[3] * 0.3, 6), [0, b[3] * 0.9, 0], null]], { facettes: true }); l.push([g, { p: [b[0], 0, b[1]], r: [b[4], 0, b[5]] }, J.degrade(J.eclaircir(v, -0.4), J.eclaircir(v, 0.45), 0, 1.4)]); }); return J.fusion(l); };
  MOD.champignon = function (o) { o = o || {}; var v = o.teinte || 0xe8504a, l = [[F.cylindre(0.2, 0.15, 0.6, 0.05), [0, 0.3, 0], J.degrade(0xe8d8bc, 0xfff6e4, 0, 0.6)], [J.deformer(new T.SphereGeometry(0.52, 26, 14, 0, TAU, 0, PI * 0.56), function (p) { p.y *= 0.82; }), [0, 0.52, 0], J.degrade(J.eclaircir(v, -0.18), J.eclaircir(v, 0.14), 0.5, 1)]]; [[0, 0.95, 0.06], [0.3, 0.8, 0.2], [-0.32, 0.78, 0.18], [0.08, 0.76, 0.4], [-0.1, 0.8, -0.36], [0.34, 0.74, -0.18]].forEach(function (b, i) { l.push([new T.SphereGeometry(i ? 0.075 : 0.1, 12, 8), [b[0], b[1], b[2]], 0xfff6ea]); }); return J.fusion(l); };
  MOD.cactus = function (o) { o = o || {}; var v = o.teinte || 0x4f9e58, d = J.degrade(J.eclaircir(v, -0.25), J.eclaircir(v, 0.2), 0, 1.9); return J.fusion([[F.capsule(0.24, 1.3), [0, 0.88, 0], d], [F.tube([[0, 0.75, 0], [0.46, 0.76, 0], [0.55, 0.98, 0], [0.55, 1.35, 0]], 0.13), null, d], [F.tube([[0, 1.0, 0], [-0.4, 1.0, 0], [-0.5, 1.2, 0], [-0.5, 1.6, 0]], 0.12), null, d], [F.boule(0.13, 12), [0.55, 1.36, 0], d], [F.boule(0.12, 12), [-0.5, 1.61, 0], d], [F.boule(0.1, 10), [0, 1.78, 0], 0xff7eb0]]); };
  MOD.fleur = function (o) { o = o || {}; var v = o.teinte || 0xff8fb8, l = [[new T.CylinderGeometry(0.02, 0.03, 0.4, 6), [0, 0.2, 0], 0x4f9e48]]; for (var i = 0; i < 6; i++) l.push([new T.SphereGeometry(0.085, 10, 6), { p: [Math.cos(i / 6 * TAU) * 0.1, 0.42, Math.sin(i / 6 * TAU) * 0.1], e: [1, 0.45, 1] }, v]); l.push([new T.SphereGeometry(0.065, 10, 8), [0, 0.44, 0], 0xffd34d]); return J.fusion(l); };
  MOD.nuage = function (o) { o = o || {}; var v = o.teinte || 0xffffff, l = []; [[0, 0, 0, 1], [0.95, -0.12, 0.1, 0.72], [-0.95, -0.1, 0, 0.76], [0.45, 0.42, -0.1, 0.72], [-0.4, 0.36, 0.1, 0.66], [1.65, -0.25, 0, 0.42], [-1.65, -0.24, 0, 0.45]].forEach(function (b) { l.push([new T.SphereGeometry(b[3], 18, 12), { p: [b[0], b[1], b[2]], e: [1, 0.82, 1] }, J.degrade(J.teinte(v, 0x8fa9d8, 0.35), v, -0.7, 0.4)]); }); return J.fusion(l); };
  MOD.caisse = function (o) { o = o || {}; var v = o.teinte || 0xc98f4e, s = J.eclaircir(v, -0.28), l = [[F.boite(0.92, 0.92, 0.92, 0.05), [0, 0.5, 0], v]]; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var r = [0, Math.atan2(d[0], d[1]), 0]; [[0, 0.08], [0, 0.92]].forEach(function (y) { l.push([F.boite(1, 0.16, 0.08, 0.03, 1), { p: [d[0] * 0.47, y[1], d[1] * 0.47], r: r }, s]); }); l.push([F.boite(1.12, 0.14, 0.06, 0.03, 1), { p: [d[0] * 0.47, 0.5, d[1] * 0.47], r: [0, r[1], 0.78] }, s]); }); return J.fusion(l); };
  MOD.tonneau = function (o) { o = o || {}; var v = o.teinte || 0xb87440; return J.fusion([[J.deformer(new T.CylinderGeometry(0.4, 0.4, 1, 24, 8), function (p) { var k = 1 + 0.2 * (1 - 4 * p.y * p.y); p.x *= k; p.z *= k; }), [0, 0.5, 0], function (x, y, z) { return Math.floor((Math.atan2(z, x) + PI) * 3.2) % 2 ? v : J.eclaircir(v, -0.12); }], [new T.TorusGeometry(0.47, 0.035, 8, 28), { p: [0, 0.27, 0], r: [PI / 2, 0, 0] }, 0x5a6070], [new T.TorusGeometry(0.47, 0.035, 8, 28), { p: [0, 0.73, 0], r: [PI / 2, 0, 0] }, 0x5a6070]]); };
  MOD.maison = function (o) { o = o || {}; var m = o.mur || 0xfff0d6, t = o.toit || 0xe0604c, l = [[F.boite(1.5, 1.15, 1.3, 0.06), [0, 0.58, 0], J.degrade(J.eclaircir(m, -0.16), m, 0, 0.9)]]; var toit = contour([[-1.0, 0], [1.0, 0], [0, 0.92]], 1.5, 0.05); l.push([toit, [0, 1.12, 0], J.degrade(J.eclaircir(t, -0.2), J.eclaircir(t, 0.14), 1.1, 2)], [F.boite(0.2, 0.5, 0.2, 0.03), [0.45, 1.8, 0.2], 0xb9786a], [F.boite(0.36, 0.62, 0.08, 0.04), [0, 0.34, 0.65], 0x8a5a38], [F.boule(0.03, 8), [0.11, 0.34, 0.71], 0xffd34d]); [-0.48, 0.48].forEach(function (x) { l.push([F.boite(0.34, 0.34, 0.06, 0.03), [x, 0.68, 0.65], 0xffffff], [F.boite(0.26, 0.26, 0.06, 0.02), [x, 0.68, 0.67], 0x7fd0f5]); }); return J.fusion(l); };
  MOD.piece = function (o) { o = o || {}; var v = o.teinte || 0xffc933, g = F.cylindre(0.42, 0.42, 0.12, 0.05); g.rotateX(PI / 2); return J.fusion([[g, [0, 0.45, 0], v], [new T.TorusGeometry(0.31, 0.03, 8, 28), [0, 0.45, 0.055], J.eclaircir(v, -0.18)], [new T.TorusGeometry(0.31, 0.03, 8, 28), [0, 0.45, -0.055], J.eclaircir(v, -0.18)], [F.etoile(0.17, 0.5, 0.1), [0, 0.45, 0], J.eclaircir(v, 0.45)]]); };

  J.objet = function (geo, mat, o) { var m = new T.Mesh(geo, mat || J.matiere(0xffffff, { vertexColors: true })); m.castShadow = !(o && o.ombre === false); m.receiveShadow = !(o && o.recoit === false); if (o && o.p) m.position.set(o.p[0], o.p[1], o.p[2]); return m; };
  // Répéter un modèle en un seul dessin. places : [{ x, y, z, taille, cap, teinte }] (ou une fonction (i) → place, ou null pour passer).
  J.semer = function (geo, mat, places, n) {
    var l = []; if (typeof places === 'function') { for (var i = 0; i < n; i++) { var p = places(i); if (p) l.push(p); } } else l = places;
    var m = new T.InstancedMesh(geo, mat || J.matiere(0xffffff, { vertexColors: true }), Math.max(1, l.length)); m.count = l.length;
    l.forEach(function (p, k) { tmp.position.set(p.x || 0, p.y || 0, p.z || 0); tmp.rotation.set(p.penche || 0, p.cap || 0, 0); tmp.scale.setScalar(p.taille || 1); if (p.haut) tmp.scale.y *= p.haut; tmp.updateMatrix(); m.setMatrixAt(k, tmp.matrix); if (p.teinte !== undefined) m.setColorAt(k, c1.setHex(p.teinte)); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  };
  // Herbe qui bouge au vent : zone(i, hasard) → { x, y, z } ou null. Une touffe = 5 brins.
  J.herbe = function (n, zone, o) {
    o = o || {}; var h = o.hauteur || 0.36, b = J.hasard(o.graine || 5), brins = [], bas = o.bas || 0x58a944, haut = o.haut || 0xb4e878;
    for (var i = 0; i < 5; i++) { var g = new T.PlaneGeometry(0.06, 1, 1, 3); J.deformer(g, function (p) { p.y += 0.5; p.x *= 1 - p.y * 0.85; p.z += p.y * p.y * 0.28; p.y *= h; }); brins.push([g, { p: [(b() - 0.5) * 0.34, 0, (b() - 0.5) * 0.34], r: [0, b() * TAU, 0], e: 0.75 + b() * 0.5 }, J.degrade(bas, haut, 0, h)]); }
    var geo = J.fusion(brins), no = geo.attributes.normal; for (var k = 0; k < no.count; k++) no.setXYZ(k, 0, 1, 0);
    var m = J.semer(geo, J.matiere(0xffffff, { vertexColors: true, side: T.DoubleSide, vent: (o.vent || 1) * 1.6 / Math.max(0.2, h), rebord: 0, plate: true }), function (i2) { var p = zone(i2, b); if (!p) return null; p.cap = b() * TAU; p.taille = (p.taille || 1) * (0.7 + b() * 0.6); return p; }, n);
    m.castShadow = false; return m;
  };
  // Sol en relief. hauteur(x, z) facultative ; teinte(x, z, y, pente) → couleur ; bords arrondis vers le bas si o.ile.
  J.sol = function (o) {
    o = o || {}; var l = o.largeur || 60, p = o.profondeur || l, n = o.detail || 90, h = o.hauteur || function () { return 0; }, t0 = o.teinte === undefined ? 0x7cc35a : o.teinte;
    var g = new T.PlaneGeometry(l, p, n, Math.round(n * p / l)); g.rotateX(-PI / 2);
    J.deformer(g, function (v) { v.y = h(v.x, v.z); });
    var a = g.attributes.position, no = g.attributes.normal, col = [];
    for (var i = 0; i < a.count; i++) { var x = a.getX(i), z = a.getZ(i); c1.setHex(typeof t0 === 'function' ? t0(x, z, a.getY(i), 1 - no.getY(i)) : J.eclaircir(t0, (J.relief(x * 0.16, z * 0.16, 3) - 0.5) * 0.42)); col.push(c1.r, c1.g, c1.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    var m = new T.Mesh(g, J.matiere(0xffffff, { vertexColors: true, rebord: 0.05, map: o.map || null })); m.receiveShadow = true; m.castShadow = !!o.ombre; return m;
  };
  // Eau animée : vagues douces, reflet du ciel, éclats du soleil, écume au bord des vagues.
  J.eau = function (o) {
    o = o || {}; var g = new T.PlaneGeometry(o.largeur || 120, o.profondeur || o.largeur || 120, 1, 1); g.rotateX(-PI / 2);
    var m = new T.ShaderMaterial({ transparent: true, fog: false,
      uniforms: { uT: U.uTemps, uH: U.uCielH, uA: { value: new T.Color(o.teinte === undefined ? 0x1b9ed0 : o.teinte) }, uB: { value: new T.Color(o.fond === undefined ? 0x0b5f9a : o.fond) }, uS: { value: new T.Vector3(0.5, 1, 0.4).normalize() }, uE: { value: o.echelle || 1 }, uO: { value: o.opacite === undefined ? 0.94 : o.opacite } },
      vertexShader: 'varying vec3 vM; void main() { vec4 m = modelMatrix * vec4(position, 1.0); vM = m.xyz; gl_Position = projectionMatrix * viewMatrix * m; }',
      fragmentShader: 'uniform float uT, uE, uO; uniform vec3 uH, uA, uB, uS; varying vec3 vM;\n' +
        'float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n' +
        'float v(vec2 p) { return n2(p * 0.55 + uT * vec2(0.22, 0.13)) * 0.6 + n2(p * 1.4 - uT * vec2(0.2, 0.31)) * 0.3 + n2(p * 3.4 + uT * vec2(0.5, -0.4)) * 0.12; }\n' +
        'void main() { vec2 p = vM.xz * uE; float e = 0.08, a = v(p), dx = v(p + vec2(e, 0.0)) - a, dz = v(p + vec2(0.0, e)) - a;\n  vec3 n = normalize(vec3(-dx * 3.2, 1.0, -dz * 3.2)), w = normalize(cameraPosition - vM);\n  float f = pow(1.0 - max(dot(n, w), 0.0), 3.0);\n' +
        '  vec3 c = mix(uB, uA, smoothstep(0.25, 0.75, a)); c = mix(c, uH, 0.12 + 0.6 * f);\n  float s = pow(max(dot(reflect(-w, n), normalize(uS)), 0.0), 180.0); c += vec3(1.0, 0.95, 0.8) * s * 2.2;\n  float ec = n2(p * 2.6 - uT * vec2(0.3, 0.1)); c = mix(c, vec3(1.0), smoothstep(0.7, 0.78, a) * smoothstep(0.45, 0.7, ec) * 0.6);\n  gl_FragColor = vec4(c, uO);\n  #include <colorspace_fragment>\n}' });
    var me = new T.Mesh(g, m); me.renderOrder = 1; return me;
  };

  // --- Personnages : grands yeux, humeurs, marche, sauts, écrasement -------------------------------
  // creature({ corps: 'oeuf'|'haricot'|'boule'|'cube'|'goutte', couleur, ventre, oreilles: 'rondes'|'pointues'|'longues'|'cornes'|'antennes'|null,
  //   bras, pieds, queue, joues, chapeau: 'casque'|'couronne'|'pointu'|'haut'|null, accent, aspect, yeux: 1|2|3 })
  // → { objet, corps, tete, anime(dt, { vitesse, air, effort }), humeur(nom), regarder(x, y), choc(f), main(cote) }. Hauteur : 1 environ, pieds à y = 0, face vers +z.
  J.creature = function (o) {
    o = o || {}; var c = o.couleur === undefined ? 0xff8a4c : o.couleur, ventre = o.ventre === undefined ? J.eclaircir(c, 0.55) : o.ventre, accent = o.accent || 0xffd34d, forme = o.corps || 'oeuf', aspect = o.aspect || 'doux';
    var g = new T.Group(), rebond = new T.Group(), corps = new T.Group(); g.add(rebond); rebond.add(corps);
    var mat = J.matiere(0xffffff, { vertexColors: true, aspect: aspect }), pied = o.pieds === false ? 0 : 0.1, L = forme === 'haricot' ? 0.27 : forme === 'cube' ? 0.36 : 0.36, H = forme === 'haricot' ? 0.92 : forme === 'boule' ? 0.72 : forme === 'cube' ? 0.72 : 0.84;
    var y0 = pied + H / 2, teinteC = J.degrade(J.eclaircir(c, -0.16), J.eclaircir(c, 0.12), pied, pied + H), l = [];
    var gc = forme === 'haricot' ? F.capsule(L, H - L * 2) : forme === 'cube' ? F.boite(L * 2, H, L * 1.7, 0.14, 4) : forme === 'boule' ? F.boule(H / 2, 32) : F.oeuf(L, H, forme === 'goutte' ? 0.55 : 0.2);
    l.push([gc, [0, y0, 0], teinteC]);
    var pz = forme === 'cube' ? L * 0.85 : L;
    if (ventre !== null && ventre !== false) l.push([F.boule(1, 24), { p: [0, y0 - H * 0.24, pz * 0.32], e: [L * 0.68, H * 0.27, pz * 0.7] }, ventre]);
    var hy = pied + H;
    if (o.oreilles === 'rondes') [-1, 1].forEach(function (s) { l.push([F.boule(0.13, 18), { p: [s * L * 0.72, hy - 0.05, 0], e: [1, 1, 0.55] }, teinteC], [F.boule(0.08, 14), { p: [s * L * 0.72, hy - 0.05, 0.045], e: [1, 1, 0.5] }, ventre || accent]); });
    if (o.oreilles === 'pointues') [-1, 1].forEach(function (s) { l.push([F.cylindre(0.13, 0.02, 0.28, 0.02), { p: [s * L * 0.6, hy + 0.02, 0], r: [0, 0, -s * 0.35], e: [1, 1, 0.6] }, teinteC], [F.cylindre(0.08, 0.01, 0.18, 0.01), { p: [s * L * 0.6, hy, 0.05], r: [0, 0, -s * 0.35], e: [1, 1, 0.5] }, ventre || accent]); });
    if (o.oreilles === 'longues') [-1, 1].forEach(function (s) { l.push([F.capsule(0.085, 0.34), { p: [s * 0.14, hy + 0.17, -0.02], r: [-0.12, 0, -s * 0.2], e: [1, 1, 0.6] }, teinteC], [F.capsule(0.045, 0.26), { p: [s * 0.14, hy + 0.17, 0.028], r: [-0.12, 0, -s * 0.2], e: [1, 1, 0.5] }, ventre || accent]); });
    if (o.oreilles === 'cornes') [-1, 1].forEach(function (s) { l.push([F.tube([[s * L * 0.5, hy - 0.1, 0], [s * L * 0.95, hy + 0.05, 0], [s * L * 0.92, hy + 0.24, 0.03]], 0.055), null, 0xfff0d8], [F.boule(0.055, 10), [s * L * 0.92, hy + 0.24, 0.03], 0xfff0d8]); });
    if (o.oreilles === 'antennes') [-1, 1].forEach(function (s) { l.push([F.tube([[s * 0.1, hy - 0.06, 0], [s * 0.14, hy + 0.14, 0.02], [s * 0.24, hy + 0.26, 0.05]], 0.02), null, J.eclaircir(c, -0.3)], [F.boule(0.06, 12), [s * 0.24, hy + 0.28, 0.05], accent]); });
    if (o.queue) l.push([F.tube([[0, y0 - H * 0.28, -pz * 0.8], [0, y0 - H * 0.22, -pz * 1.5], [0, y0 + H * 0.12, -pz * 1.75]], 0.06), null, teinteC], [F.boule(0.09, 12), [0, y0 + H * 0.14, -pz * 1.75], ventre || accent]);
    if (o.chapeau === 'casque') l.push([new T.SphereGeometry(L * 0.98, 28, 12, 0, TAU, 0, PI * 0.46), { p: [0, hy - L * 0.7, -0.01], e: [1, 0.95, 1] }, accent], [F.cylindre(L * 1.1, L * 1.1, 0.05, 0.02), [0, hy - L * 0.62, 0.03], J.eclaircir(accent, -0.18)]);
    if (o.chapeau === 'couronne') { l.push([new T.CylinderGeometry(0.19, 0.17, 0.12, 20, 1, false), [0, hy + 0.02, 0], accent]); for (var k = 0; k < 6; k++) l.push([new T.ConeGeometry(0.045, 0.13, 8), [Math.cos(k / 6 * TAU) * 0.16, hy + 0.13, Math.sin(k / 6 * TAU) * 0.16], accent], [F.boule(0.026, 8), [Math.cos(k / 6 * TAU) * 0.16, hy + 0.2, Math.sin(k / 6 * TAU) * 0.16], 0xff5a7a]); }
    if (o.chapeau === 'pointu') l.push([F.cylindre(0.36, 0.36, 0.05, 0.02), [0, hy - 0.05, 0], accent], [J.deformer(new T.ConeGeometry(0.22, 0.52, 20, 6), function (p) { p.x += Math.max(0, p.y + 0.05) * 0.35; }), [0, hy + 0.2, 0], J.degrade(J.eclaircir(accent, -0.25), accent, hy, hy + 0.45)]);
    if (o.chapeau === 'haut') l.push([F.cylindre(0.33, 0.33, 0.045, 0.02), [0, hy - 0.04, 0], accent], [F.cylindre(0.2, 0.23, 0.36, 0.03), [0, hy + 0.15, 0], accent], [new T.CylinderGeometry(0.212, 0.206, 0.07, 24, 1, true), [0, hy + 0.04, 0], 0xff5a5a]);
    var tronc = new T.Mesh(J.fusion(l), mat); tronc.castShadow = tronc.receiveShadow = true; corps.add(tronc);

    // Yeux : globe, iris, reflet, paupière de la couleur du corps.
    var nY = o.yeux || 2, rY = (nY === 1 ? 0.17 : nY === 3 ? 0.085 : 0.115) * (o.tailleYeux || 1), tete = new T.Group(), globes = [], paup = []; corps.add(tete);
    var yY = y0 + H * (forme === 'haricot' ? 0.26 : 0.2), blanc = J.matiere(0xffffff, { aspect: 'brillant', reflet: 0.2 }), noir = J.matiere(o.iris || 0x1c1a2e, { aspect: 'brillant', reflet: 0.15 }), eclat = J.matiere(0xffffff, { aspect: 'lumineux', force: 1.1 }), matP = J.matiere(J.eclaircir(c, -0.06), { aspect: aspect });
    function devant(x) { var k = forme === 'cube' ? 0.88 : Math.sqrt(Math.max(0.1, 1 - Math.pow(x / L, 2))) * (forme === 'goutte' ? 0.86 : 0.95); return pz * k; }
    for (var e = 0; e < nY; e++) {
      var x = nY === 1 ? 0 : nY === 2 ? (e ? 1 : -1) * rY * 1.12 : (e - 1) * rY * 1.9, oe = new T.Group(); oe.position.set(x, yY + (nY === 3 && e === 1 ? rY * 0.7 : 0), devant(x) - rY * 0.5); oe.rotation.y = x * 0.9;
      var gl = new T.Mesh(new T.SphereGeometry(rY, 22, 16), blanc); gl.scale.set(1, 1.12, 0.8); oe.add(gl);
      var ir = new T.Group(), im = new T.Mesh(new T.SphereGeometry(rY * 0.62, 18, 14), noir); im.scale.z = 0.45; im.position.z = rY * 0.62; ir.add(im);
      var re = new T.Mesh(new T.SphereGeometry(rY * 0.2, 10, 8), eclat); re.position.set(-rY * 0.2, rY * 0.24, rY * 0.9); ir.add(re); oe.add(ir);
      var pa = new T.Mesh(new T.SphereGeometry(rY * 1.1, 20, 10, 0, TAU, 0, PI / 2), matP); pa.scale.set(1, 1.12, 0.92); oe.add(pa);
      tete.add(oe); globes.push(ir); paup.push(pa);
    }
    if (o.joues !== false) [-1, 1].forEach(function (s) { var j = new T.Mesh(new T.SphereGeometry(0.052, 12, 8), new T.MeshBasicMaterial({ color: 0xff7f8e, transparent: true, opacity: 0.55 })); var jx = s * Math.min(L * 0.66, rY * 2.3); j.position.set(jx, yY - rY * 1.35, devant(jx) - 0.012); j.scale.set(1.15, 0.7, 0.35); j.rotation.y = jx * 1.6; tete.add(j); });
    var matB = J.matiere(0x5a1f2e, { rebord: 0 }), sourire = new T.Mesh(new T.TorusGeometry(0.075, 0.016, 8, 18, PI), matB), rond = new T.Mesh(new T.SphereGeometry(0.052, 16, 12), matB), yB = yY - rY * 1.5, zB = devant(0) + 0.004;
    sourire.position.set(0, yB, zB); rond.position.set(0, yB - 0.03, zB - 0.012); rond.scale.z = 0.4; tete.add(sourire); tete.add(rond);

    var membres = [], bras = [], pieds = [];
    function membre(geo, x2, y2, z2, liste) { var p = new T.Group(); p.position.set(x2, y2, z2); var m = new T.Mesh(geo, mat); m.castShadow = true; p.add(m); rebond.add(p); liste.push(p); membres.push(p); return p; }
    if (o.bras !== false) [-1, 1].forEach(function (s) { var p = membre(J.fusion([[F.capsule(0.055, 0.16), [0, -0.11, 0], teinteC], [F.boule(0.075, 12), [0, -0.24, 0.01], o.gants || J.eclaircir(c, 0.1)]]), s * L * 0.95, y0 + H * 0.02, 0.02, bras); p.rotation.z = s * 0.5; });
    if (pied) [-1, 1].forEach(function (s) { membre(J.fusion([[F.boule(0.12, 16), { p: [0, 0.02, 0.05], e: [0.92, 0.62, 1.3] }, o.chaussures || J.eclaircir(c, -0.28)]]), s * L * 0.46, 0.055, 0, pieds); });

    var et = { phase: Math.random() * 6, cligne: 1 + Math.random() * 3, ferme: 0, ecr: 0, vit: 0, hum: 'calme', rx: 0, ry: 0, lx: 0, ly: 0, v: 0, air: 0, effort: 0, t: Math.random() * 9 };
    var HUM = { calme: [0.02, 0, 1, 0], joie: [0, 0, 1.5, 0], peur: [0, -0.2, 0, 0.9], surprise: [0, 0, 0, 1.25], colere: [0.4, 0.5, -0.8, 0], triste: [0.36, -0.45, -1, 0], effort: [0.46, 0.25, 0.7, 0], dort: [1, 0, 0.5, 0], ko: [0.66, 0, 0, 0.8] };
    var P = { objet: g, corps: corps, tete: tete, bras: bras, pieds: pieds, hauteur: pied + H };
    P.humeur = function (n) { et.hum = HUM[n] ? n : 'calme'; return P; };
    P.regarder = function (x2, y2) { et.lx = J.borne(x2, -1, 1); et.ly = J.borne(y2 || 0, -1, 1); return P; };
    P.choc = function (f) { et.vit += (f === undefined ? 1 : f) * 7; return P; };                 // > 0 : écrasé (atterrissage) ; < 0 : étiré (saut)
    P.main = function (i) { return bras[i ? 1 : 0] ? bras[i ? 1 : 0].children[0] : corps; };
    P.anime = function (dt, a) {
      a = a || {}; et.t += dt; et.v = J.vers(et.v, J.borne(a.vitesse || 0, 0, 1.6), 10, dt); et.air = J.vers(et.air, a.air ? 1 : 0, 14, dt); et.effort = J.vers(et.effort, a.effort || 0, 10, dt);
      et.phase += dt * (5 + et.v * 9) * (et.v > 0.03 ? 1 : 0); var marche = et.v * (1 - et.air), s = Math.sin(et.phase), h = HUM[et.hum];
      et.vit += (-et.ecr * 190 - et.vit * 13) * dt; et.ecr = J.borne(et.ecr + et.vit * dt, -0.42, 0.42);
      var souffle = Math.sin(et.t * 2.1) * 0.014 * (1 - Math.min(1, marche)), e1 = 1 - et.ecr + souffle, tremble = et.hum === 'peur' ? Math.sin(et.t * 46) * 0.012 : 0;
      rebond.scale.set(1 / Math.sqrt(e1), e1, 1 / Math.sqrt(e1));
      corps.position.set(tremble, Math.abs(s) * 0.07 * marche, 0); corps.rotation.set(0.16 * marche - 0.12 * et.air, 0, s * 0.07 * marche);
      if (bras[0]) for (var i = 0; i < 2; i++) { var cote = i ? 1 : -1; bras[i].rotation.x = cote * s * 0.95 * marche - et.effort * 1.5; bras[i].rotation.z = cote * (0.42 + et.air * 1.9 + (et.hum === 'joie' ? 1.7 + Math.sin(et.t * 11 + i) * 0.35 : 0) + (et.hum === 'peur' ? 1.2 : 0)); bras[i].position.y = y0 + H * 0.02 + corps.position.y; }
      if (pieds[0]) for (i = 0; i < 2; i++) { var q = Math.sin(et.phase + (i ? PI : 0)); pieds[i].position.y = 0.055 + Math.max(0, q) * 0.14 * marche; pieds[i].position.z = Math.cos(et.phase + (i ? PI : 0)) * 0.17 * marche; pieds[i].rotation.x = -Math.max(0, q) * 0.5 * marche + et.air * 0.5; }
      et.cligne -= dt; if (et.cligne < 0) { et.ferme = 1; et.cligne = 1.6 + Math.random() * 3.4; } et.ferme = Math.max(0, et.ferme - dt * 6.5);
      et.rx = J.vers(et.rx, et.lx, 9, dt); et.ry = J.vers(et.ry, et.ly, 9, dt);
      var f = Math.max(h[0], Math.sin(Math.min(1, et.ferme) * PI)); paup.forEach(function (p, k2) { var cote2 = nY === 1 ? 0 : k2 === 0 ? 1 : k2 === nY - 1 ? -1 : 0; p.rotation.x = J.melange(-1.62, 0.95, J.borne(f, 0, 1)); p.rotation.z = -cote2 * h[1]; });
      globes.forEach(function (ir2) { ir2.position.set(et.rx * rY * 0.34, et.ry * rY * 0.32, 0); var k3 = et.hum === 'peur' || et.hum === 'surprise' ? 0.68 : et.hum === 'joie' ? 1.12 : 1; ir2.scale.set(k3, k3, 1); });
      sourire.visible = Math.abs(h[2]) > 0.05; sourire.scale.set(1, Math.abs(h[2]) || 1, 1); sourire.rotation.z = h[2] > 0 ? PI : 0; sourire.position.y = yB + (h[2] > 0 ? 0.02 : -0.05);
      rond.visible = h[3] > 0; rond.scale.set(h[3], h[3] * 1.25, 0.4);
    };
    P.anime(0.001, {});
    return P;
  };

  // --- Le monde : rendu, ciel, soleil, ombres, halo, caméra, particules ------------------------------
  // monde({ dans, ambiance: 'jour' ou un objet, champ, ombres: demi-largeur couverte, qualite }) → M (null si la 3D est impossible).
  J.monde = function (o) {
    o = o || {};
    var dans = o.dans || document.body, toile = document.createElement('canvas');
    toile.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
    var rendu; try { rendu = new T.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: 'high-performance' }); } catch (e) { return null; }
    dans.insertBefore(toile, dans.firstChild);
    var gl = rendu.getContext(), logiciel = false;
    try { var inf = gl.getExtension('WEBGL_debug_renderer_info'); logiciel = /swiftshader|llvmpipe|software|basic render/i.test(inf ? gl.getParameter(inf.UNMASKED_RENDERER_WEBGL) : ''); } catch (e) { /* tant pis */ }
    var tactile = false; try { tactile = window.matchMedia('(pointer: coarse)').matches; } catch (e) { /* tant pis */ }
    var pose = !!(window.JEL_AFFICHE || window.JEL_APERCU), voulue = window.JEL_QUALITE !== undefined ? Number(window.JEL_QUALITE) : o.qualite;
    // 2 : ordinateur ; 1 : téléphone ; 0 : appareil lent (ni halo ni lissage). Affiche et images du jeu : toujours 2.
    var qualite = pose ? 2 : voulue !== undefined ? voulue : logiciel ? 0 : tactile ? 1 : 2, fixe = pose || window.JEL_QUALITE !== undefined, finesse = 1;
    var demi = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    rendu.shadowMap.enabled = true; rendu.shadowMap.type = T.PCFShadowMap; rendu.toneMapping = T.NoToneMapping;
    var scene = new T.Scene(), camera = new T.PerspectiveCamera(o.champ || 42, 1, 0.1, 600);
    scene.add(camera);

    var M = { T: T, scene: scene, camera: camera, rendu: rendu, toile: toile, temps: 0, vitesse: 1, largeur: 1, hauteur: 1 };
    Object.defineProperty(M, 'qualite', { get: function () { return qualite; } });

    // Ciel : dégradé, soleil ou lune, nuages, étoiles.
    var uC = { uH: { value: new T.Color() }, uM: U.uCielH, uB: { value: new T.Color() }, uS: { value: new T.Vector3(0, 1, 0) }, uCS: { value: new T.Color() }, uN: { value: 0 }, uE: { value: 0 }, uT: U.uTemps };
    var ciel = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: uC,
      vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uH, uM, uB, uS, uCS; uniform float uN, uE, uT; varying vec3 vP;\nfloat h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }\n' +
        'float fbm(vec2 p) { return n2(p) * 0.5 + n2(p * 2.1 + 3.7) * 0.27 + n2(p * 4.3 + 9.1) * 0.15 + n2(p * 8.7) * 0.08; }\n' +
        'void main() { vec3 d = normalize(vP); float h = d.y; vec3 c = h > 0.0 ? mix(uM, uH, pow(h, 0.62)) : mix(uM, uB, pow(min(1.0, -h * 2.2), 0.6));\n  float s = max(dot(d, uS), 0.0); c += uCS * (pow(s, 7.0) * 0.16 + pow(s, 60.0) * 0.34) + uCS * smoothstep(0.9984, 0.9991, s) * 2.6;\n' +
        '  if (uE > 0.0 && h > -0.12) { vec2 g = vec2(atan(d.z, d.x) * 26.0, h * 42.0), i = floor(g); float r = h2(i); vec2 p = fract(g) - 0.5 - (vec2(h2(i + 7.0), h2(i + 13.0)) - 0.5) * 0.6; float e = smoothstep(0.11, 0.0, length(p)) * step(0.8, r); c += vec3(0.85, 0.92, 1.0) * e * uE * (0.75 + 0.45 * sin(uT * (1.0 + r * 3.0) + r * 60.0)) * smoothstep(-0.12, 0.12, h) * 1.5; }\n' +
        '  if (uN > 0.0 && h > 0.015) { vec2 p = d.xz / (h + 0.14) * 0.85 + vec2(uT * 0.008, 0.0); float a = fbm(p), n = smoothstep(1.0 - uN * 0.62, 1.02 - uN * 0.32, a + 0.18); float o2 = smoothstep(0.0, 0.5, a - fbm(p + uS.xz * 0.16) + 0.22); vec3 cn = mix(mix(uM, uH, 0.35) * 0.86, mix(vec3(1.0), uCS, 0.3) * 1.04, o2); c = mix(c, cn, n * smoothstep(0.015, 0.2, h) * 0.9); }\n' +
        '  gl_FragColor = vec4(c, 1.0);\n}' }));
    ciel.frustumCulled = false; ciel.renderOrder = -100; scene.add(ciel);
    var soleil = new T.DirectionalLight(0xffffff, 2), douce = new T.HemisphereLight(0xffffff, 0x888888, 1.2), dirS = new T.Vector3(0, 1, 0), visee = new T.Vector3(), demiO = o.ombres || 16;
    scene.add(soleil, soleil.target, douce); soleil.castShadow = true; soleil.shadow.mapSize.setScalar(qualite > 1 ? 2048 : 1024); soleil.shadow.bias = -0.0005; soleil.shadow.normalBias = 0.035; soleil.shadow.radius = 2.2;
    M.soleil = soleil; M.douce = douce; M.ciel = ciel;
    M.ombres = function (d) { demiO = d; var c = soleil.shadow.camera; c.left = c.bottom = -d; c.right = c.top = d; c.near = 1; c.far = d * 6 + 40; c.updateProjectionMatrix(); return M; };
    M.ombres(demiO);
    var amb = null, fin = { lueur: 0.4, bords: 0.2, seuil: 1, expo: 1, satur: 1.06 };
    // Une ambiance par nom, ou un objet { base: 'soir', haut: 0x…, … } qui en change quelques valeurs. Peut changer en cours de jeu.
    M.ambiance = function (a) {
      var x = typeof a === 'object' && a ? Object.assign({}, J.AMBIANCES[a.base] || J.AMBIANCES.jour, a) : J.AMBIANCES[a] || J.AMBIANCES.jour; amb = x;
      uC.uH.value.setHex(x.haut); uC.uB.value.setHex(x.bas); U.uCielH.value.setHex(x.horizon); U.uCielB.value.setHex(x.sol); uC.uCS.value.setHex(x.soleil); uC.uN.value = x.nuages || 0; uC.uE.value = x.etoiles || 0;
      dirS.set(x.dir[0], x.dir[1], x.dir[2]).normalize(); uC.uS.value.copy(dirS); soleil.color.setHex(x.soleil); soleil.intensity = x.force; douce.color.setHex(x.ciel); douce.groundColor.setHex(x.sol); douce.intensity = x.douce;
      fin.lueur = x.lueur; fin.bords = x.bords; if (x.expo) fin.expo = x.expo; if (x.satur) fin.satur = x.satur;
      if (x.brume) { var l = x.portee || 90; if (!scene.fog) scene.fog = new T.Fog(x.horizon, 1, 100); scene.fog.color.setHex(x.horizon); scene.fog.near = l * (1 - x.brume) * 0.55; scene.fog.far = l * (1.9 - x.brume); } else if (scene.fog) { scene.fog.near = 900; scene.fog.far = 1000; }
      return M;
    };
    M.ambiance(o.ambiance || 'jour');

    // Image finale : la scène en haute dynamique, un halo sur ce qui brille, puis couleurs, bords et anti-bandes.
    var plein = new T.Mesh(new T.PlaneGeometry(2, 2)), scP = new T.Scene(), camP = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); plein.frustumCulled = false; scP.add(plein);
    var VS = 'varying vec2 vU; void main() { vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    function passe(fs, u) { return new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, fog: false }); }
    var mB = passe('uniform sampler2D tA; uniform vec2 uP; uniform float uSeuil; varying vec2 vU; vec3 l(vec2 d) { vec3 c = min(texture2D(tA, vU + d * uP).rgb, vec3(12.0)); if (uSeuil > 0.0) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(uSeuil * 0.82, uSeuil * 1.5, m); } return c; } void main() { gl_FragColor = vec4(l(vec2(0.0)) * 0.5 + (l(vec2(-1.0)) + l(vec2(1.0)) + l(vec2(1.0, -1.0)) + l(vec2(-1.0, 1.0))) * 0.125, 1.0); }', { tA: { value: null }, uP: { value: new T.Vector2() }, uSeuil: { value: 1 } });
    var mH = passe('uniform sampler2D tA; uniform vec2 uP; varying vec2 vU; vec3 l(vec2 d) { return texture2D(tA, vU + d * uP).rgb; } void main() { gl_FragColor = vec4((l(vec2(-2.0, 0.0)) + l(vec2(2.0, 0.0)) + l(vec2(0.0, 2.0)) + l(vec2(0.0, -2.0)) + 2.0 * (l(vec2(-1.0)) + l(vec2(1.0)) + l(vec2(1.0, -1.0)) + l(vec2(-1.0, 1.0)))) / 12.0, 1.0); }', { tA: { value: null }, uP: { value: new T.Vector2() } });
    mH.blending = T.AdditiveBlending; mH.transparent = true;
    var mF = passe('uniform sampler2D tA, tB; uniform float uL, uV, uX, uSa, uR, uT; uniform vec3 uF; varying vec2 vU;\n' +
      'vec3 neutre(vec3 c) { float d = 0.8 - 0.04, x = min(c.r, min(c.g, c.b)), o = x < 0.08 ? x - 6.25 * x * x : 0.04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < d) return c; float e = 1.0 - d, n = 1.0 - e * e / (p + e - d); c *= n / p; float g = 1.0 - 1.0 / (0.15 * (p - n) + 1.0); return mix(c, vec3(n), g); }\n' +
      'void main() { vec2 q = vU - 0.5; vec3 c = texture2D(tA, vU).rgb; c += texture2D(tB, vU).rgb * uL; c *= uX; float g = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(vec3(0.0), mix(vec3(g), c, uSa)); c = neutre(c);\n' +
      '  c *= 1.0 - uV * smoothstep(0.28, 0.86, length(q * vec2(1.0, 0.92))); c = mix(c, uF, uR * smoothstep(0.2, 0.75, length(q)));\n  c = mix(c * 12.92, 1.055 * pow(max(c, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));\n  c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }',
      { tA: { value: null }, tB: { value: null }, uL: { value: 0.3 }, uV: { value: 0.2 }, uX: { value: 1 }, uSa: { value: 1 }, uR: { value: 0 }, uF: { value: new T.Color(0xff2020) }, uT: { value: 0 } });
    var cible = null, halos = [], noirT = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); noirT.needsUpdate = true;
    function cibles() {
      if (cible) cible.dispose(); halos.forEach(function (h) { h.dispose(); }); halos = [];
      var d = Math.min(window.devicePixelRatio || 1, qualite > 1 ? 2 : qualite ? 1.75 : 1) * finesse, w = Math.max(2, Math.round(M.largeur * d)), h = Math.max(2, Math.round(M.hauteur * d)), type = demi ? T.HalfFloatType : T.UnsignedByteType;
      rendu.setPixelRatio(1); rendu.setSize(w, h, false);
      cible = new T.WebGLRenderTarget(w, h, { type: type, samples: qualite > 0 ? 4 : 0, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
      for (var i = 0, n = qualite > 1 ? 5 : 4; qualite > 0 && i < n; i++) halos.push(new T.WebGLRenderTarget(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)), { type: type, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }));
    }
    function dessiner(mat, vers, effacer) { plein.material = mat; rendu.setRenderTarget(vers); rendu.autoClear = effacer !== false; rendu.render(scP, camP); rendu.autoClear = true; }
    function image() {
      ciel.position.copy(camera.getWorldPosition(v1));
      rendu.setRenderTarget(cible); rendu.render(scene, camera);
      var i, src = cible;
      for (i = 0; i < halos.length; i++) { mB.uniforms.tA.value = src.texture; mB.uniforms.uP.value.set(1 / src.width, 1 / src.height); mB.uniforms.uSeuil.value = i ? 0 : (demi ? fin.seuil : 0.86); dessiner(mB, halos[i]); src = halos[i]; }
      for (i = halos.length - 1; i > 0; i--) { mH.uniforms.tA.value = halos[i].texture; mH.uniforms.uP.value.set(0.5 / halos[i].width, 0.5 / halos[i].height); dessiner(mH, halos[i - 1], false); }
      var u = mF.uniforms; u.tA.value = cible.texture; u.tB.value = halos.length ? halos[0].texture : noirT; u.uL.value = halos.length ? fin.lueur * 0.55 : 0; u.uV.value = fin.bords; u.uX.value = fin.expo; u.uSa.value = fin.satur; u.uR.value = alerte; u.uT.value = M.temps % 7; dessiner(mF, null);
    }

    // --- Caméra : cadrer une zone (menus, puzzles, arènes) ou suivre un héros ; secousse et élan.
    var rig = { mode: 'libre', p: new T.Vector3(), q: new T.Quaternion(), v: new T.Vector3(), neuf: true, o: {} }, trauma = 0, elan = 0, champ0 = camera.fov, alerte = 0;
    // cadre({ centre: [x,y,z], boite: [largeur, hauteur, profondeur], angle: 50 (degrés au-dessus du sol), cap: 0, marges: { haut, bas, cote } en pixels, souple })
    // La distance est calculée pour que la boîte tienne entière dans l'écran, droit ou couché.
    M.cadre = function (c) { rig.mode = 'cadre'; rig.o = Object.assign({ centre: [0, 0, 0], boite: [10, 2, 10], angle: 50, cap: 0, souple: 5 }, c || {}); calculerCadre(); if (c && c.sec) rig.neuf = true; return M; };
    function calculerCadre() {
      var c = rig.o, a = c.angle * PI / 180, ce = vec(c.centre, new T.Vector3()), dir = new T.Vector3(Math.sin(c.cap) * Math.cos(a), Math.sin(a), Math.cos(c.cap) * Math.cos(a)), m = c.marges || {};
      var mat = new T.Matrix4().lookAt(dir, new T.Vector3(), Math.abs(dir.y) > 0.995 ? new T.Vector3(-Math.sin(c.cap), 0, -Math.cos(c.cap)) : new T.Vector3(0, 1, 0)), q = new T.Quaternion().setFromRotationMatrix(mat), inv = q.clone().invert();
      var tv = Math.tan(champ0 * PI / 360), th = tv * M.largeur / M.hauteur, coins = [], i;
      for (i = 0; i < 8; i++) coins.push(new T.Vector3((i & 1 ? 0.5 : -0.5) * c.boite[0], (i & 2 ? 0.5 : -0.5) * c.boite[1], (i & 4 ? 0.5 : -0.5) * c.boite[2]).applyQuaternion(inv));
      var hautL = 1 - 2 * (m.haut || 0) / M.hauteur, basL = -1 + 2 * (m.bas || 0) / M.hauteur, coteL = 1 - 2 * (m.cote || 0) / M.largeur, mil = (hautL + basL) / 2, place = Math.max(0.1, (hautL - basL) / 2), dy = 0, d0 = 0.5, d1 = 500;
      function essai(d) { var t = 0, k, y0, y1, x; for (k = 0; k < 4; k++) { y0 = 9; y1 = -9; x = 0; for (var j = 0; j < 8; j++) { var z = d - coins[j].z; if (z < 0.2) return false; var y = (coins[j].y + t) / (z * tv); y0 = Math.min(y0, y); y1 = Math.max(y1, y); x = Math.max(x, Math.abs(coins[j].x) / (z * th)); } t += (mil - (y0 + y1) / 2) * d * tv; } dy = t; return x <= coteL && (y1 - y0) / 2 <= place; }
      for (i = 0; i < 26; i++) { var mi = (d0 + d1) / 2; if (essai(mi)) d1 = mi; else d0 = mi; } essai(d1);
      rig.q.copy(q); rig.p.copy(ce).addScaledVector(dir, d1).addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(q), -dy); visee.copy(ce);
    }
    // suivre(objet ou P.objet, { distance, hauteur, regard: 1 (hauteur visée), cap: 0 ou derriere: true, avance: 0.25 (regarde devant), largeur: monde visible au minimum, souple })
    M.suivre = function (cib, c) { rig.mode = 'suivre'; rig.o = Object.assign({ distance: 8, hauteur: 5, regard: 1, cap: 0, avance: 0.25, souple: 6 }, c || {}); rig.cible = cib.objet || cib; rig.ancien = null; rig.neuf = true; return M; };
    M.libre = function () { rig.mode = 'libre'; return M; };
    M.secouer = function (f) { trauma = Math.min(1, trauma + (f === undefined ? 0.4 : f)); return M; };
    M.elan = function (f) { elan = Math.max(elan, f === undefined ? 0.5 : f); return M; };                       // champ qui s'élargit d'un coup (turbo, coup puissant)
    M.alerte = function (f, couleur) { alerte = f; if (couleur !== undefined) mF.uniforms.uF.value.setHex(couleur); return M; };   // bords teintés (danger) : 0 à 1
    function bougerCamera(dt) {
      if (rig.mode === 'suivre' && rig.cible) {
        var c = rig.o, p = rig.cible.getWorldPosition(v1); if (!rig.ancien) { rig.ancien = p.clone(); rig.v.set(0, 0, 0); }
        if (dt > 0) { v2.copy(p).sub(rig.ancien).divideScalar(dt); if (v2.lengthSq() < 4e4) rig.v.lerp(v2, 1 - Math.exp(-5 * dt)); rig.ancien.copy(p); }
        var cap = c.derriere ? rig.cible.rotation.y + PI : c.cap, k = 1;
        if (c.largeur) { var vis = 2 * Math.hypot(c.distance, c.hauteur - c.regard) * Math.tan(champ0 * PI / 360) * M.largeur / M.hauteur; k = Math.max(1, c.largeur / vis); }
        visee.copy(p).addScaledVector(rig.v, c.avance); visee.y = p.y + c.regard;
        v3.set(p.x + Math.sin(cap) * c.distance * k + rig.v.x * c.avance, p.y + c.regard + (c.hauteur - c.regard) * k, p.z + Math.cos(cap) * c.distance * k + rig.v.z * c.avance);
        var f = rig.neuf ? 1 : 1 - Math.exp(-c.souple * dt); camera.position.lerp(v3, f);
        q1.setFromRotationMatrix(new T.Matrix4().lookAt(camera.position, visee, camera.up)); camera.quaternion.slerp(q1, rig.neuf ? 1 : 1 - Math.exp(-c.souple * 1.6 * dt)); rig.neuf = false;
      } else if (rig.mode === 'cadre') { var g = rig.neuf ? 1 : 1 - Math.exp(-rig.o.souple * dt); camera.position.lerp(rig.p, g); camera.quaternion.slerp(rig.q, g); rig.neuf = false; }
      else { camera.getWorldDirection(v2); visee.copy(camera.position).addScaledVector(v2, 14); }
      trauma = Math.max(0, trauma - dt * 1.7); elan = Math.max(0, elan - dt * 1.9);
      var ch = champ0 + elan * 14; if (Math.abs(camera.fov - ch) > 0.01) { camera.fov = ch; camera.updateProjectionMatrix(); }
    }
    M.champ = function (f) { champ0 = f; camera.fov = f; camera.updateProjectionMatrix(); if (rig.mode === 'cadre') calculerCadre(); return M; };

    // --- Particules : une planche de petits dessins, deux nuages (lumineux et mats).
    var CASES = ['rond', 'fumee', 'etoile', 'eclat', 'papier', 'goutte', 'coeur', 'feuille', 'flocon', 'anneau', 'bulle', 'plume', 'carre', 'croix', 'flamme', 'eclair'];
    var planche = J.toile(512, function (c, n) {
      var s = n / 4; c.fillStyle = '#fff'; c.strokeStyle = '#fff'; c.lineCap = c.lineJoin = 'round';
      CASES.forEach(function (nom, i) {
        c.save(); c.translate((i % 4 + 0.5) * s, (Math.floor(i / 4) + 0.5) * s); var r = s * 0.4, g, k;
        if (nom === 'rond' || nom === 'eclat') { g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, '#fff'); g.addColorStop(nom === 'rond' ? 0.45 : 0.16, nom === 'rond' ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-r, -r, 2 * r, 2 * r); }
        else if (nom === 'fumee') { var h = J.hasard(4); for (k = 0; k < 9; k++) { var a = k / 9 * TAU, x = Math.cos(a) * r * 0.36 * (k ? 1 : 0), y = Math.sin(a) * r * 0.36 * (k ? 1 : 0), q = r * (0.42 + h() * 0.2); g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,.62)'); g.addColorStop(0.6, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, TAU); c.fill(); } }
        else if (nom === 'etoile') { c.beginPath(); for (k = 0; k < 10; k++) { var b = k * PI / 5 - PI / 2, w = k % 2 ? r * 0.48 : r; c.lineTo(Math.cos(b) * w, Math.sin(b) * w); } c.closePath(); c.fill(); }
        else if (nom === 'papier') c.fillRect(-r * 0.7, -r * 0.42, r * 1.4, r * 0.84);
        else if (nom === 'goutte') { c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.25, -r * 0.4, r * 0.62, 0, r * 0.62, r * 0.36); c.arc(0, r * 0.36, r * 0.62, 0, PI); c.bezierCurveTo(-r * 0.62, 0, -r * 0.25, -r * 0.4, 0, -r); c.fill(); }
        else if (nom === 'coeur') { c.beginPath(); c.moveTo(0, r * 0.85); c.bezierCurveTo(-r * 1.5, -r * 0.1, -r * 0.75, -r * 1.15, 0, -r * 0.4); c.bezierCurveTo(r * 0.75, -r * 1.15, r * 1.5, -r * 0.1, 0, r * 0.85); c.fill(); }
        else if (nom === 'feuille' || nom === 'plume') { c.rotate(0.7); c.beginPath(); c.ellipse(0, 0, r * (nom === 'plume' ? 0.24 : 0.42), r, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'destination-out'; c.lineWidth = r * 0.07; c.beginPath(); c.moveTo(0, -r * 0.7); c.lineTo(0, r); c.stroke(); }
        else if (nom === 'flocon') { c.lineWidth = r * 0.13; for (k = 0; k < 6; k++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(-r * 0.24, -r * 0.82); c.lineTo(0, -r * 0.58); c.lineTo(r * 0.24, -r * 0.82); c.stroke(); } }
        else if (nom === 'anneau') { c.lineWidth = r * 0.16; c.beginPath(); c.arc(0, 0, r * 0.86, 0, TAU); c.stroke(); }
        else if (nom === 'bulle') { c.lineWidth = r * 0.1; c.globalAlpha = 0.85; c.beginPath(); c.arc(0, 0, r * 0.85, 0, TAU); c.stroke(); c.globalAlpha = 0.18; c.fill(); c.globalAlpha = 1; c.beginPath(); c.ellipse(-r * 0.34, -r * 0.38, r * 0.2, r * 0.12, -0.7, 0, TAU); c.fill(); }
        else if (nom === 'carre') { c.fillRect(-r * 0.62, -r * 0.62, r * 1.24, r * 1.24); }
        else if (nom === 'croix') { c.fillRect(-r, -r * 0.24, 2 * r, r * 0.48); c.fillRect(-r * 0.24, -r, r * 0.48, 2 * r); }
        else if (nom === 'flamme') { g = c.createRadialGradient(0, r * 0.3, 0, 0, r * 0.1, r); g.addColorStop(0, '#fff'); g.addColorStop(0.5, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * 0.3, -r * 0.5, r * 0.75, -r * 0.1, r * 0.6, r * 0.45); c.bezierCurveTo(r * 0.4, r, -r * 0.4, r, -r * 0.6, r * 0.45); c.bezierCurveTo(-r * 0.75, -r * 0.1, -r * 0.2, -r * 0.3, 0, -r); c.fill(); }
        else if (nom === 'eclair') { c.beginPath(); [[0.15, -1], [-0.55, 0.12], [-0.05, 0.12], [-0.2, 1], [0.55, -0.2], [0.05, -0.2]].forEach(function (p2) { c.lineTo(p2[0] * r, p2[1] * r); }); c.closePath(); c.fill(); }
        c.restore();
      });
    });
    planche.generateMipmaps = true;
    function nuage(max, add) {
      var g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = 0;
      var a = { P: 3, V: 4, C: 4, A: 3 }, t = {}; Object.keys(a).forEach(function (k) { t[k] = new Float32Array(max * a[k]); var b = new T.InstancedBufferAttribute(t[k], a[k]); b.setUsage(T.DynamicDrawUsage); g.setAttribute('a' + k, b); });
      var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { tA: { value: planche } },
        vertexShader: 'attribute vec3 aP; attribute vec4 aV; attribute vec4 aC; attribute vec3 aA; varying vec2 vU; varying vec4 vC; void main() { vC = aC; float i = aA.z; vU = (vec2(mod(i, 4.0), 3.0 - floor(i / 4.0)) + uv) / 4.0; vec4 m = viewMatrix * vec4(aP, 1.0); vec2 p = position.xy * aA.x; float an = aA.y; if (aV.w > 0.0) { vec2 d = (viewMatrix * vec4(aV.xyz, 0.0)).xy; float l = length(d); an = l > 0.001 ? atan(d.y, d.x) - 1.5708 : 0.0; p.y *= 1.0 + l * aV.w; } float s = sin(an), c = cos(an); m.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y); gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform sampler2D tA; varying vec2 vU; varying vec4 vC; void main() { float a = texture2D(tA, vU).a * vC.a; if (a < 0.004) discard; gl_FragColor = vec4(vC.rgb, a); }' });
      var me = new T.Mesh(g, m); me.frustumCulled = false; me.renderOrder = add ? 21 : 20; scene.add(me); return { g: g, t: t, max: max, l: [] };
    }
    var nMat = nuage(420, false), nLum = nuage(420, true);
    // Recettes : dessin(s), nombre, vitesse, montée, pesanteur, frottement, vie, taille début → fin, couleurs, lumineux, étirement, rotation.
    J.ECLATS = {
      poussiere:  { d: ['fumee'], n: 9, v: 1.7, m: 0.7, g: -0.3, f: 3, vie: 0.65, t: [0.35, 0.95], c: [0xffffff], a: 0.55 },
      fumee:      { d: ['fumee'], n: 8, v: 0.8, m: 1.6, g: -0.8, f: 1.6, vie: 1.4, t: [0.5, 1.8], c: [0x7b7f8c, 0x9aa0ad], a: 0.5 },
      etincelles: { d: ['eclat'], n: 16, v: 6.5, m: 2.6, g: 9, f: 1.2, vie: 0.6, t: [0.2, 0.05], c: [0xffc65a, 0xfff0b0], lum: 3, etire: 0.32 },
      etoiles:    { d: ['etoile'], n: 10, v: 3.6, m: 3, g: 5, f: 1.4, vie: 0.95, t: [0.34, 0.1], c: [0xffd94a, 0xfff1a0], lum: 1.5, r: 5 },
      confettis:  { d: ['papier', 'carre'], n: 40, v: 5, m: 6.5, g: 5.5, f: 1.9, vie: 2.2, t: [0.24, 0.2], c: [0xff5a7a, 0xffd34d, 0x4fd2ff, 0x7ee081, 0xb48cff], r: 9 },
      feu:        { d: ['flamme'], n: 12, v: 1.1, m: 2.6, g: -2, f: 1.4, vie: 0.6, t: [0.6, 0.12], c: [0xff7a1a, 0xffc23a, 0xff4a1a], lum: 2.2 },
      explosion:  { d: ['fumee', 'eclat'], n: 26, v: 6, m: 2.4, g: -0.6, f: 3.4, vie: 0.75, t: [0.9, 1.9], c: [0xffa53a, 0xff5a2a, 0xffe08a], lum: 1.8 },
      eau:        { d: ['goutte', 'rond'], n: 18, v: 3.4, m: 4.6, g: 12, f: 0.5, vie: 0.8, t: [0.24, 0.12], c: [0x9fe6ff, 0xffffff, 0x5cc8f5], a: 0.9, etire: 0.05 },
      bulles:     { d: ['bulle'], n: 9, v: 0.9, m: 1.5, g: -1.4, f: 1.5, vie: 1.5, t: [0.16, 0.34], c: [0xd8f6ff], a: 0.9 },
      coeurs:     { d: ['coeur'], n: 7, v: 1.5, m: 2.2, g: -0.5, f: 1.6, vie: 1.2, t: [0.32, 0.16], c: [0xff5a86, 0xff93b4] },
      feuilles:   { d: ['feuille'], n: 12, v: 2.6, m: 2.6, g: 2.6, f: 2.2, vie: 1.5, t: [0.28, 0.2], c: [0x7ec850, 0xa9dc62, 0xe0b04a], r: 6 },
      plumes:     { d: ['plume'], n: 10, v: 2.4, m: 2, g: 1.4, f: 2.8, vie: 1.8, t: [0.3, 0.24], c: [0xffffff, 0xf4ead6], r: 4 },
      neige:      { d: ['flocon', 'rond', 'fumee'], n: 16, v: 2.8, m: 2.6, g: 4.5, f: 1.8, vie: 0.95, t: [0.26, 0.1], c: [0xffffff, 0xd9f0ff], r: 3, a: 0.95 },
      debris:     { d: ['carre'], n: 14, v: 4.6, m: 4.4, g: 13, f: 0.4, vie: 0.95, t: [0.24, 0.13], c: [0xa9764a, 0x7d5532, 0xc99a68], r: 9 },
      eclairs:    { d: ['eclair'], n: 7, v: 3, m: 1.4, g: 0, f: 3, vie: 0.4, t: [0.5, 0.3], c: [0x9fe8ff, 0xffffff], lum: 3, r: 4 },
      magie:      { d: ['etoile', 'eclat', 'rond'], n: 18, v: 2.2, m: 1.8, g: -1.2, f: 1.8, vie: 1.1, t: [0.26, 0.04], c: [0xc79bff, 0x8fe3ff, 0xffb0f0], lum: 2, r: 4 },
      soin:       { d: ['croix'], n: 7, v: 0.9, m: 1.9, g: -0.6, f: 1.4, vie: 1, t: [0.26, 0.14], c: [0x86f08c, 0xd2ffd0], lum: 1.4 }
    };
    var P1 = {};
    // eclats('etincelles', position, { n, couleur ou couleurs, force: vitesse ×, taille ×, vie ×, vers: [x,y,z] direction, etale: rayon de départ })
    M.eclats = function (nom, pos, r) {
      var e = J.ECLATS[nom]; if (!e) return M; r = r || {}; var n = Math.max(1, Math.round((r.n || e.n) * (qualite ? 1 : 0.6))), nu = e.lum ? nLum : nMat, p0 = vec(pos, P1.v || (P1.v = new T.Vector3())), coul = r.couleurs || (r.couleur !== undefined ? [r.couleur, J.eclaircir(r.couleur, 0.35)] : e.c), f = r.force || 1, et = r.etale || 0;
      for (var i = 0; i < n; i++) {
        if (nu.l.length >= nu.max) nu.l.shift();
        var a = Math.random() * TAU, s = (0.35 + Math.random() * 0.75) * e.v * f, q = { x: p0.x + (Math.random() - 0.5) * 2 * et, y: p0.y + Math.random() * et * 0.6, z: p0.z + (Math.random() - 0.5) * 2 * et, vx: Math.cos(a) * s, vy: (0.35 + Math.random() * 0.8) * e.m * f, vz: Math.sin(a) * s, e: e, t: 0, vie: e.vie * (0.65 + Math.random() * 0.7) * (r.vie || 1), k: (r.taille || 1) * (0.75 + Math.random() * 0.5), r: Math.random() * TAU, vr: (Math.random() - 0.5) * 2 * (e.r || 0.6), d: CASES.indexOf(e.d[Math.random() * e.d.length | 0]) };
        if (r.vers) { q.vx = q.vx * 0.35 + r.vers[0] * s; q.vy = q.vy * 0.4 + r.vers[1] * s; q.vz = q.vz * 0.35 + r.vers[2] * s; }
        c1.setHex(coul[Math.random() * coul.length | 0]); q.cr = c1.r; q.cg = c1.g; q.cb = c1.b; nu.l.push(q);
      }
      return M;
    };
    function majNuage(nu, dt) {
      var l = nu.l, t = nu.t, n = 0;
      for (var i = 0; i < l.length; i++) {
        var p = l[i], e = p.e; p.t += dt; if (p.t >= p.vie) continue; var u = p.t / p.vie, fr = Math.exp(-e.f * dt);
        p.vx *= fr; p.vz *= fr; p.vy = p.vy * fr - e.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt; l[n] = p;
        var ta = (e.t[0] + (e.t[1] - e.t[0]) * (1 - (1 - u) * (1 - u))) * p.k * Math.min(1, p.t * 22), al = (e.a || 1) * (u > 0.6 ? 1 - (u - 0.6) / 0.4 : 1), lu = e.lum || 1;
        t.P[n * 3] = p.x; t.P[n * 3 + 1] = p.y; t.P[n * 3 + 2] = p.z; t.V[n * 4] = p.vx; t.V[n * 4 + 1] = p.vy; t.V[n * 4 + 2] = p.vz; t.V[n * 4 + 3] = e.etire || 0; t.C[n * 4] = p.cr * lu; t.C[n * 4 + 1] = p.cg * lu; t.C[n * 4 + 2] = p.cb * lu; t.C[n * 4 + 3] = al; t.A[n * 3] = ta; t.A[n * 3 + 1] = p.r; t.A[n * 3 + 2] = p.d; n++;
      }
      l.length = n; nu.g.instanceCount = n; if (n) ['P', 'V', 'C', 'A'].forEach(function (k) { nu.g.attributes['a' + k].needsUpdate = true; });
    }
    // Onde de choc au sol, traînées, textes qui s'envolent.
    var ondes = [], traines = [], textes = [];
    M.onde = function (pos, r) {
      r = r || {}; var o2 = ondes.filter(function (x) { return !x.m.visible; })[0];
      if (!o2) { if (ondes.length > 9) return M; o2 = { m: new T.Mesh(new T.RingGeometry(0.72, 1, 48), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, fog: false })) }; o2.m.rotation.x = -PI / 2; o2.m.renderOrder = 19; ondes.push(o2); scene.add(o2.m); }
      o2.m.position.copy(vec(pos, v1)); o2.m.position.y += 0.06; o2.t = 0; o2.vie = r.vie || 0.5; o2.r = r.rayon || 2.4; o2.m.material.color.setHex(r.couleur === undefined ? 0xffffff : r.couleur).multiplyScalar(1.5); o2.m.visible = true; return M;
    };
    M.trainee = function (cib, r) {
      r = Object.assign({ couleur: 0xffffff, largeur: 0.3, points: 22, lumineux: true, y: 0 }, r || {}); var n = r.points, g = new T.BufferGeometry(), po = new Float32Array(n * 6), co = new Float32Array(n * 8), ix = [];
      for (var i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setAttribute('position', new T.BufferAttribute(po, 3)); g.setAttribute('color', new T.BufferAttribute(co, 4));
      var m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, blending: r.lumineux ? T.AdditiveBlending : T.NormalBlending })); m.frustumCulled = false; m.renderOrder = 18; scene.add(m);
      var tr = { c: cib.objet || cib, l: [], n: n, g: g, m: m, o: r, active: true, couleur: function (h) { r.couleur = h; }, finir: function () { tr.active = false; }, vider: function () { tr.l.length = 0; } }; traines.push(tr); return tr;
    };
    function majEffets(dt) {
      ondes.forEach(function (o2) { if (!o2.m.visible) return; o2.t += dt; var u = o2.t / o2.vie; if (u >= 1) { o2.m.visible = false; return; } o2.m.scale.setScalar(o2.r * (1 - Math.pow(1 - u, 3)) + 0.01); o2.m.material.opacity = (1 - u) * 0.85; });
      for (var i = traines.length - 1; i >= 0; i--) {
        var tr = traines[i], l = tr.l, po = tr.g.attributes.position, co = tr.g.attributes.color, k;
        if (dt > 0) { if (tr.active) { var w = tr.c.getWorldPosition(new T.Vector3()); w.y += tr.o.y; l.unshift(w); } else l.pop(); if (l.length > tr.n) l.length = tr.n; }
        if (!tr.active && !l.length) { scene.remove(tr.m); tr.g.dispose(); tr.m.material.dispose(); traines.splice(i, 1); continue; }
        c1.setHex(tr.o.couleur).multiplyScalar(tr.o.lumineux ? 1.6 : 1);
        for (k = 0; k < tr.n; k++) { var a = l[Math.min(k, l.length - 1)], b = l[Math.min(k + 1, l.length - 1)]; if (!a) break; v1.copy(a).sub(b || a); v2.copy(camera.position).sub(a); v1.cross(v2); if (v1.lengthSq() < 1e-8) v1.set(0, 1, 0); v1.normalize().multiplyScalar(tr.o.largeur * 0.5 * (1 - k / tr.n)); po.setXYZ(k * 2, a.x + v1.x, a.y + v1.y, a.z + v1.z); po.setXYZ(k * 2 + 1, a.x - v1.x, a.y - v1.y, a.z - v1.z); var al = k < l.length - 1 ? Math.pow(1 - k / tr.n, 1.5) * 0.8 : 0; co.setXYZW(k * 2, c1.r, c1.g, c1.b, al); co.setXYZW(k * 2 + 1, c1.r, c1.g, c1.b, al); }
        po.needsUpdate = co.needsUpdate = true;
      }
      for (i = textes.length - 1; i >= 0; i--) { var x = textes[i]; x.t += dt; var u2 = x.t / x.vie; if (u2 >= 1) { x.el.remove(); textes.splice(i, 1); continue; } var e = M.ecran(x.p, x), s2 = u2 < 0.18 ? 0.4 + 0.8 * Math.sin(u2 / 0.18 * PI * 0.62) : 1; x.el.style.transform = 'translate(-50%,-50%) translate(' + e.x.toFixed(1) + 'px,' + (e.y - 46 * (1 - Math.pow(1 - u2, 2))).toFixed(1) + 'px) scale(' + s2.toFixed(3) + ')'; x.el.style.opacity = u2 > 0.65 ? ((1 - u2) / 0.35).toFixed(2) : '1'; }
    }
    // Texte qui s'envole d'un point du monde (« +10 », ou un mot déjà traduit par t()).
    M.flotte = function (texte, pos, r) {
      r = r || {}; if (textes.length > 14) { textes[0].el.remove(); textes.shift(); } var el = document.createElement('div'); el.textContent = texte;
      el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font:900 ' + (r.taille > 0 ? (r.taille < 8 ? r.taille * 30 : r.taille) : 30) + 'px/1 system-ui,sans-serif;color:' + (r.couleur || '#fff') + ';-webkit-text-stroke:5px rgba(20,16,40,.72);paint-order:stroke fill;z-index:3;will-change:transform'; dans.appendChild(el);
      textes.push({ el: el, p: vec(pos, new T.Vector3()).clone(), t: 0, vie: r.vie || 0.95, x: 0, y: 0 }); return M;
    };
    // Dans l'air, autour de la caméra : 'neige', 'pluie', 'poussiere', 'petales', 'cendres', 'lucioles', 'bulles', ou null.
    var air = null, AIR = { neige: [500, 'rond', 0xffffff, 0.13, -1.5, 0.7, 0, 0.95], pluie: [520, 'rond', 0xbfe0ff, 0.05, -17, 0.05, 1, 0.5], poussiere: [160, 'rond', 0xfff2cf, 0.07, 0.12, 0.6, 0, 0.6], petales: [170, 'feuille', 0xffc0da, 0.2, -0.9, 1.2, 0, 0.95], cendres: [220, 'rond', 0xff9a4a, 0.07, 0.9, 0.9, 0, 1], lucioles: [90, 'eclat', 0xd8ff7a, 0.26, 0.06, 0.9, 0, 1], bulles: [130, 'bulle', 0xd8f6ff, 0.17, 1.0, 0.4, 0, 0.8] };
    M.air = function (nom, r) {
      if (air) { scene.remove(air); air.geometry.dispose(); air.material.dispose(); air = null; } var a = AIR[nom]; if (!a) return M; r = r || {}; var n = Math.round((r.n || a[0]) * (qualite > 1 ? 1 : qualite ? 0.7 : 0.4)), g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1), s = new Float32Array(n * 4), h = J.hasard(11); for (var i = 0; i < n * 4; i++) s[i] = h();
      g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('aS', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = n; var lum = nom === 'lucioles' || nom === 'cendres', co = new T.Color(r.couleur === undefined ? a[2] : r.couleur).multiplyScalar(lum ? 2.4 : 1);
      air = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: lum ? T.AdditiveBlending : T.NormalBlending, uniforms: { tA: { value: planche }, uT: U.uTemps, uO: { value: visee }, uC: { value: co }, uR: { value: new T.Vector4(r.zone || 17, a[4] * (r.vitesse || 1), a[5], a[3] * (r.taille || 1)) }, uK: { value: new T.Vector3(CASES.indexOf(a[1]), a[6], a[7]) } },
        vertexShader: 'attribute vec4 aS; uniform float uT; uniform vec3 uO, uK; uniform vec4 uR; varying vec2 vU; varying float vA; void main() { vU = (vec2(mod(uK.x, 4.0), 3.0 - floor(uK.x / 4.0)) + uv) / 4.0; vec3 p = aS.xyz * uR.x * 2.0; p.y += uT * uR.y * (0.7 + aS.w * 0.6); p.x += sin(uT * (0.5 + aS.w) + aS.w * 40.0) * uR.z; p.z += cos(uT * (0.4 + aS.x) + aS.y * 40.0) * uR.z; p = mod(p - uO + uR.x, uR.x * 2.0) - uR.x + uO; vA = uK.z * (0.55 + 0.45 * sin(uT * (1.0 + aS.w * 2.0) + aS.x * 50.0)); vec4 m = viewMatrix * vec4(p, 1.0); vA *= smoothstep(0.6, 3.0, -m.z); float t = uR.w * (0.6 + aS.w * 0.8), a = uK.y > 0.5 ? 0.0 : uT * (aS.w - 0.5) * 2.4 + aS.x * 6.0, s = sin(a), c = cos(a); vec2 q = position.xy * t; if (uK.y > 0.5) q.y *= 16.0; m.xy += vec2(c * q.x - s * q.y, s * q.x + c * q.y); gl_Position = projectionMatrix * m; }',
        fragmentShader: 'uniform sampler2D tA; uniform vec3 uC; varying vec2 vU; varying float vA; void main() { float a = texture2D(tA, vU).a * vA; if (a < 0.004) discard; gl_FragColor = vec4(uC, a); }' }));
      air.frustumCulled = false; air.renderOrder = 22; scene.add(air); return M;
    };

    // --- Doigt ou souris → monde, monde → écran.
    var ray = new T.Raycaster(), nd = new T.Vector2(), plan = new T.Plane();
    function rayon(x, y) { var b = toile.getBoundingClientRect(); nd.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2); camera.updateMatrixWorld(); ray.setFromCamera(nd, camera); }
    M.auSol = function (x, y, h) { rayon(x, y); plan.set(v1.set(0, 1, 0), -(h || 0)); return ray.ray.intersectPlane(plan, new T.Vector3()); };                        // point touché sur le plan y = h (ou null)
    M.auMur = function (x, y, z) { rayon(x, y); plan.set(v1.set(0, 0, 1), -(z || 0)); return ray.ray.intersectPlane(plan, new T.Vector3()); };                       // point touché sur le plan z
    M.touche = function (x, y, objets) { rayon(x, y); var r = ray.intersectObjects(Array.isArray(objets) ? objets : [objets], true)[0]; return r ? { objet: r.object, point: r.point, numero: r.instanceId } : null; };
    M.ecran = function (p, sortie) { v1.copy(p.isVector3 ? p : vec(p, v2)).project(camera); sortie = sortie || {}; sortie.x = (v1.x * 0.5 + 0.5) * M.largeur; sortie.y = (0.5 - v1.y * 0.5) * M.hauteur; sortie.devant = v1.z < 1; return sortie; };

    // --- Boucle : une image, le temps qui se fige ou ralentit, la finesse qui s'adapte.
    var ref = 0, fige = 0, lent = { f: 1, t: 0 }, arrete = false, mes = [], fn = null;
    M.figer = function (ms) { fige = Math.max(fige, (ms || 60) / 1000); return M; };                                 // arrêt sur image au moment du choc
    M.ralenti = function (f, s) { lent.f = f; lent.t = s; return M; };
    M.pause = function (oui) { arrete = !!oui; return M; };
    M.mesurer = function () { var l = dans === document.body ? window.innerWidth : dans.clientWidth, h = dans === document.body ? window.innerHeight : dans.clientHeight; if (l < 2 || h < 2 || l === M.largeur && h === M.hauteur && cible) return; M.largeur = l; M.hauteur = h; camera.aspect = l / h; camera.updateProjectionMatrix(); if (rig.mode === 'cadre') { calculerCadre(); rig.neuf = true; } cibles(); if (M.quandTaille) M.quandTaille(l, h); };
    function adapter(ms) {
      if (fixe || document.hidden || ms > 400) return; mes.push(ms); if (mes.length < 75) return; mes.sort(function (a, b) { return a - b; }); var med = mes[37]; mes.length = 0;
      if (med > 23) { if (finesse > 0.62) finesse = Math.max(0.6, finesse * 0.82); else if (qualite > 0) { qualite--; finesse = 0.8; } else if (finesse > 0.45) finesse = 0.45; else return; cibles(); }
    }
    var decal = new T.Vector3(), base = new T.Quaternion(), eu = new T.Euler();
    function tour(ts) {
      requestAnimationFrame(tour); var brut = ref ? ts - ref : 16; ref = ts; adapter(brut); M.mesurer(); if (!cible) return;
      var dt = Math.min(0.05, Math.max(0, brut / 1000)); if (fige > 0) { fige -= dt; var reste = 0; dt = reste; } else if (lent.t > 0) { lent.t -= dt; dt *= lent.f; } dt = arrete ? 0 : dt * M.vitesse;
      M.temps += dt; U.uTemps.value = M.temps; if (fn) fn(dt, M.temps);
      bougerCamera(arrete ? 0 : Math.min(0.05, brut / 1000)); majNuage(nMat, dt); majNuage(nLum, dt); majEffets(dt);
      var pas = demiO / 512; soleil.target.position.set(Math.round(visee.x / pas) * pas, Math.round(visee.y / pas) * pas, Math.round(visee.z / pas) * pas); soleil.position.copy(soleil.target.position).addScaledVector(dirS, demiO * 2 + 14);
      decal.copy(camera.position); base.copy(camera.quaternion);
      if (trauma > 0.001) { var k = trauma * trauma, s = M.temps * 31 + ts * 0.02; camera.quaternion.multiply(q1.setFromEuler(eu.set(k * 0.05 * (J.bruit(s, 1) * 2 - 1), k * 0.05 * (J.bruit(s, 9) * 2 - 1), k * 0.09 * (J.bruit(s, 17) * 2 - 1)))); v1.set(J.bruit(s, 25) * 2 - 1, J.bruit(s, 33) * 2 - 1, 0).applyQuaternion(base).multiplyScalar(k * 0.4); camera.position.add(v1); }
      camera.updateMatrixWorld(); image(); camera.position.copy(decal); camera.quaternion.copy(base);
    }
    M.boucle = function (f) { var neuf = !fn; fn = f; if (neuf) { M.mesurer(); requestAnimationFrame(tour); } return M; };
    M.dessiner = function () { M.mesurer(); if (cible) { camera.updateMatrixWorld(); image(); } return M; };
    // Tout préparer d'avance (programmes de dessin) pour que rien ne gèle en pleine partie : à appeler une fois la scène bâtie.
    M.prechauffer = function () { M.mesurer(); var avant = rendu.getRenderTarget(); try { rendu.setRenderTarget(cible); rendu.compile(scene, camera); } catch (e) { /* tant pis */ } rendu.setRenderTarget(avant); return M; };
    // Vide la scène d'un niveau : retire un groupe et libère sa mémoire (matières partagées gardées si garder = true).
    M.retirer = function (ob, garder) { ob = ob.objet || ob; if (ob.parent) ob.parent.remove(ob); ob.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (!garder && x.material && x.material.dispose) x.material.dispose(); }); return M; };
    M.calculerCadre = calculerCadre;
    toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
    M.mesurer();
    return M;
  };
})();
