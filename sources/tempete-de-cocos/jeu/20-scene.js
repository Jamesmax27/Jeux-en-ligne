/*
 * 20-scene : la scène 3D (Three.js réduit, bloc tc-three) — ciel, mer, île aux palmiers, bateaux,
 * Grande Pieuvre, météo des manches, caméra et postes des marins.
 *
 * Repère : y vers le haut, mer à y = 0, île (ou Grande Pieuvre) au centre. Chaque marin a un poste :
 * S (pieds), f (vers l'île ou l'adversaire), r (à sa droite, donc à droite de l'écran puisque la
 * caméra est derrière lui), et deux anneaux de frappe : H[0] en haut à gauche, H[1] en bas à droite.
 */
(function () {
  'use strict';
  var TC = window.TC, T3 = TC.T3, O = TC.O;
  var S = TC.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0 };
  var HAUT = new T3.Vector3(0, 1, 0);
  var PI = Math.PI;

  function lambert(c, o) { return new T3.MeshLambertMaterial(Object.assign({ color: c }, o || {})); }
  function basique(c, o) { return new T3.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  S.lambert = lambert; S.basique = basique; S.maille = maille;
  function lisse(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  S.lisse = lisse;

  // --- Décors (« cartes ») : lagon de jour, récif au coucher du soleil, baie de brume la nuit ----------
  var DECORS = [
    { cielHaut: 0x2a86de, cielBas: 0xc6ecff, soleil: [0.42, 0.55, -0.72], soleilC: 0xfff0c8, hemi: 1.75, dir: 1.7, hemiSol: 0xa6d8c8,
      mer: 0x0f5f9e, merClair: 0x1f9bc4, lagon: 0x45dccb, brume: 0xc6ecff, pres: 70, loin: 330, nuit: 0, sable: 0xffe1a1 },
    { cielHaut: 0x40468f, cielBas: 0xffa071, soleil: [-0.62, 0.16, -0.77], soleilC: 0xffb36b, hemi: 1.45, dir: 1.9, hemiSol: 0xd48a7a,
      mer: 0x264a86, merClair: 0x3c6ea8, lagon: 0x3fc2b6, brume: 0xf2a07e, pres: 60, loin: 300, nuit: 0, sable: 0xffcf96 },
    { cielHaut: 0x070d2a, cielBas: 0x24345e, soleil: [0.35, 0.45, -0.82], soleilC: 0xc9d8ff, hemi: 1.05, dir: 0.75, hemiSol: 0x2c4a6a,
      mer: 0x0a2547, merClair: 0x14406e, lagon: 0x1f7f8f, brume: 0x24345e, pres: 30, loin: 190, nuit: 1, sable: 0xb9b08f },
  ];
  // Météo des manches : 0 grain léger, 1 coup de vent, 2 grande tempête.
  var METEO = [
    { vague: 0.32, pluie: 0, sombre: 0, eclairs: 0, nuages: 0.25, vent: 0.3 },
    { vague: 0.55, pluie: 0.35, sombre: 0.18, eclairs: 0, nuages: 0.55, vent: 1 },
    { vague: 0.9, pluie: 1, sombre: 0.42, eclairs: 1, nuages: 1, vent: 0.8 },
  ];
  S.DECORS = DECORS; S.METEO = METEO;

  // Hauteur de la mer (même calcul que le shader) : les bateaux montent et descendent avec elle.
  var amp = 0.32, tempsMer = 0;
  function hauteurMer(x, z, t) {
    var h = Math.sin(x * 0.21 + z * 0.13 + t * 1.1) * 0.55 + Math.sin(-x * 0.17 + z * 0.27 + t * 1.4) * 0.35
      + Math.sin(x * 0.37 - z * 0.31 + t * 2.1) * 0.18 + Math.sin(-x * 0.61 - z * 0.43 + t * 2.9) * 0.08;
    return h * amp;
  }
  S.hauteurMer = function (x, z) { return hauteurMer(x, z, tempsMer); };

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(55, 1, 0.2, 1200);
    R.scene = new T3.Scene();
    construireMonde();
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
    R.camera.fov = l < h ? 62 : 46;
    R.camera.updateProjectionMatrix();
  };
  // Appareil lent : on réduit la finesse de l'image (jamais en dessous de 1).
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent > 90 && R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };

  // --- Le monde fixe : ciel, mer, île, îles lointaines, nuages, pluie --------------------------------
  var M = S.M = {};
  function construireMonde() {
    var sc = R.scene;
    sc.fog = new T3.Fog(new T3.Color(0xc6ecff), 70, 330);
    M.hemi = new T3.HemisphereLight(0xffffff, 0xa6d8c8, 1.75); sc.add(M.hemi);
    M.soleil = new T3.DirectionalLight(0xfff0c8, 1.7); M.soleil.position.set(0.42, 0.55, -0.72); sc.add(M.soleil);
    M.contre = new T3.DirectionalLight(0xbfd8ff, 0.35); M.contre.position.set(-0.4, 0.3, 0.8); sc.add(M.contre);
    ciel(); mer(); ile(); lointain(); nuages(); pluie(); recifs();
  }

  function ciel() {
    M.cielMat = new T3.ShaderMaterial({
      side: T3.BackSide, depthWrite: false, fog: false,
      uniforms: { uHaut: { value: new T3.Color() }, uBas: { value: new T3.Color() }, uSol: { value: new T3.Vector3(0.4, 0.5, -0.7) },
        uSolC: { value: new T3.Color() }, uNuit: { value: 0 }, uEclair: { value: 0 }, uSombre: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: [
        'uniform vec3 uHaut; uniform vec3 uBas; uniform vec3 uSol; uniform vec3 uSolC; uniform float uNuit; uniform float uEclair; uniform float uSombre;',
        'varying vec3 vDir;',
        'void main(){',
        '  vec3 d = normalize(vDir); float h = d.y;',
        '  vec3 c = mix(uBas, uHaut, smoothstep(-0.02, 0.55, h));',
        '  float s = max(dot(d, normalize(uSol)), 0.0);',
        '  float disque = smoothstep(0.9985 - uNuit * 0.0005, 0.9992, s);',
        '  c += uSolC * (disque * (2.4 - uNuit * 1.2) + pow(s, 10.0) * (0.45 - uNuit * 0.25)) * (1.0 - uSombre);',
        '  if (uNuit > 0.5) { vec3 p = floor(d * 190.0); float n = fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453);',
        '    c += vec3(step(0.9972, n)) * smoothstep(0.04, 0.35, h) * 0.85 * (1.0 - uSombre); }',
        '  c = mix(c, c * vec3(0.55, 0.6, 0.68), uSombre);',
        '  c = mix(c, vec3(0.92, 0.95, 1.0), uEclair);',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <colorspace_fragment>',
        '}'].join('\n'),
    });
    M.ciel = new T3.Mesh(new T3.SphereGeometry(600, 32, 16), M.cielMat);
    M.ciel.renderOrder = -10;
    R.scene.add(M.ciel);
  }

  function mer() {
    var geo = new T3.PlaneGeometry(420, 420, 140, 140);
    geo.rotateX(-PI / 2);
    M.merMat = new T3.ShaderMaterial({
      fog: false,
      uniforms: {
        uT: { value: 0 }, uAmp: { value: 0.32 }, uCam: { value: new T3.Vector3() }, uSol: { value: new T3.Vector3(0.4, 0.5, -0.7) },
        uMer: { value: new T3.Color() }, uClair: { value: new T3.Color() }, uLagon: { value: new T3.Color() }, uHaut: { value: new T3.Color() },
        uBas: { value: new T3.Color() }, uSolC: { value: new T3.Color() }, uBrume: { value: new T3.Color() }, uPres: { value: 70 }, uLoin: { value: 330 },
        uIle: { value: 1 }, uEclair: { value: 0 }, uNuit: { value: 0 }, uSombre: { value: 0 },
      },
      vertexShader: [
        'uniform float uT; uniform float uAmp; varying vec3 vPos; varying vec3 vN; varying float vH;',
        'float H(vec2 p){ return (sin(p.x * 0.21 + p.y * 0.13 + uT * 1.1) * 0.55 + sin(-p.x * 0.17 + p.y * 0.27 + uT * 1.4) * 0.35',
        '  + sin(p.x * 0.37 - p.y * 0.31 + uT * 2.1) * 0.18 + sin(-p.x * 0.61 - p.y * 0.43 + uT * 2.9) * 0.08) * uAmp; }',
        'void main(){',
        '  vec4 w = modelMatrix * vec4(position, 1.0);',
        '  float h = H(w.xz); w.y += h; vH = h;',
        '  float e = 0.6; float hx = H(w.xz + vec2(e, 0.0)) - H(w.xz - vec2(e, 0.0)); float hz = H(w.xz + vec2(0.0, e)) - H(w.xz - vec2(0.0, e));',
        '  vN = normalize(vec3(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));',
        '  vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;',
        '}'].join('\n'),
      fragmentShader: [
        'uniform float uT; uniform float uAmp; uniform vec3 uCam; uniform vec3 uSol; uniform vec3 uMer; uniform vec3 uClair; uniform vec3 uLagon;',
        'uniform vec3 uHaut; uniform vec3 uBas; uniform vec3 uSolC; uniform vec3 uBrume; uniform float uPres; uniform float uLoin; uniform float uIle;',
        'uniform float uEclair; uniform float uNuit; uniform float uSombre;',
        'varying vec3 vPos; varying vec3 vN; varying float vH;',
        'float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
        'float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
        '  return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }',
        'void main(){',
        '  vec3 n = normalize(vN + vec3(bruit(vPos.xz * 0.9 + uT * 0.6) - 0.5, 0.0, bruit(vPos.zx * 0.8 - uT * 0.5) - 0.5) * 0.18);',
        '  vec3 v = normalize(uCam - vPos); float dist = length(uCam - vPos);',
        '  float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);',
        '  float d = length(vPos.xz);',
        '  vec3 c = mix(uMer, uClair, 0.35 + 0.65 * bruit(vPos.xz * 0.04 + uT * 0.03));',
        '  c = mix(uLagon, c, mix(1.0, smoothstep(5.5, 13.0, d), uIle));',
        '  vec3 ciel = mix(uBas, uHaut, 0.35);',
        '  c = mix(c, ciel, fr * 0.55);',
        '  vec3 L = normalize(uSol); float sp = pow(max(dot(reflect(-L, n), v), 0.0), 90.0);',
        '  c += uSolC * sp * (1.4 - uNuit * 0.7) * (1.0 - uSombre * 0.8);',
        '  float crete = smoothstep(0.45, 0.95, vH / max(uAmp, 0.01)) * smoothstep(0.35, 0.75, bruit(vPos.xz * 0.55 + uT * 0.4));',
        '  float rive = uIle * (1.0 - smoothstep(0.0, 0.9, abs(d - 5.25 - 0.25 * sin(atan(vPos.z, vPos.x) * 7.0 + uT * 1.3))));',
        '  c = mix(c, vec3(0.95, 0.98, 1.0), clamp(crete * 0.75 + rive * 0.85, 0.0, 1.0));',
        '  c = mix(c, c * vec3(0.6, 0.66, 0.74), uSombre);',
        '  c = mix(c, uBrume, smoothstep(uPres, uLoin, dist));',
        '  c = mix(c, vec3(0.85, 0.9, 1.0), uEclair * 0.5);',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <colorspace_fragment>',
        '}'].join('\n'),
    });
    M.mer = new T3.Mesh(geo, M.merMat);
    M.mer.renderOrder = -5;
    R.scene.add(M.mer);
  }

  // Palmier : tronc courbe en anneaux, couronne de palmes, grappe de noix de coco. Renvoie la cime.
  var matTronc = lambert(0x8a5a2e), matTronc2 = lambert(0x6e4520), matPalme = lambert(0x3fb24f), matPalme2 = lambert(0x2e8f3e), matCoco = lambert(0x6b3f1d);
  var geoAnneau = new T3.CylinderGeometry(0.26, 0.32, 0.62, 8), geoPalme = new T3.BoxGeometry(2.6, 0.06, 0.62), geoCoco = new T3.SphereGeometry(0.26, 10, 8);
  function palmier(groupe, x, z, hauteur, penche, angle, echelle) {
    var g = new T3.Group(), n = Math.round(hauteur / 0.55), px = 0, py = 0;
    for (var i = 0; i < n; i++) {
      var a = penche * (i / n) * (i / n);
      var m = new T3.Mesh(geoAnneau, i % 2 ? matTronc : matTronc2);
      m.position.set(px, py + 0.3, 0); m.rotation.z = -a; m.scale.setScalar(1 - i * 0.025);
      g.add(m);
      px += Math.sin(a) * 0.55; py += Math.cos(a) * 0.55;
    }
    var cime = new T3.Vector3(px, py + 0.2, 0);
    for (var k = 0; k < 7; k++) {
      var p = new T3.Group(); p.position.copy(cime); p.rotation.y = k * 2 * PI / 7 + 0.3;
      var f = new T3.Mesh(geoPalme, k % 2 ? matPalme : matPalme2); f.position.x = 1.2; f.rotation.z = -0.45 - (k % 3) * 0.12; f.position.y = -0.3;
      p.add(f); g.add(p);
    }
    for (var c = 0; c < 3; c++) g.add(maille(geoCoco, matCoco, cime.x + Math.cos(c * 2.1) * 0.28, cime.y - 0.35, Math.sin(c * 2.1) * 0.28));
    g.position.set(x, 0, z); g.rotation.y = angle; g.scale.setScalar(echelle || 1);
    groupe.add(g);
    g.updateMatrixWorld(true);
    return g.localToWorld(cime.clone());
  }
  S.palmier = palmier;

  function ile() {
    var g = M.ile = new T3.Group();
    M.sableMat = lambert(0xffe1a1);
    var sable = new T3.Mesh(new T3.SphereGeometry(5.2, 32, 14), M.sableMat); sable.scale.set(1, 0.3, 1); sable.position.y = -0.15; g.add(sable);
    var mouille = new T3.Mesh(new T3.CylinderGeometry(5.3, 5.9, 0.5, 32), lambert(0xd8b878)); mouille.position.y = -0.25; g.add(mouille);
    M.cimes = [];
    M.cimes.push(palmier(g, -1.6, 0.6, 5.0, 0.55, 2.6, 1.05));
    M.cimes.push(palmier(g, 1.4, -0.7, 5.8, 0.42, -0.4, 1));
    M.cimes.push(palmier(g, 0.3, 1.9, 4.2, 0.62, 1.2, 0.92));
    M.cimes.push(palmier(g, 2.4, 1.6, 3.6, 0.7, 0.4, 0.8));
    // Coffre, rochers, drapeau à la noix de coco (aucun texte).
    var coffre = maille(new T3.BoxGeometry(1.1, 0.7, 0.75), lambert(0x8b4f22), -2.6, 1.15, -1.4); coffre.rotation.y = 0.5; g.add(coffre);
    var couvercle = maille(new T3.CylinderGeometry(0.38, 0.38, 1.1, 10, 1, false, 0, PI), lambert(0xa8642b), -2.6, 1.5, -1.4);
    couvercle.rotation.set(0, 0.5, PI / 2); g.add(couvercle);
    var bande = maille(new T3.BoxGeometry(0.14, 0.75, 0.8), lambert(0xffc93c), -2.6, 1.2, -1.4); bande.rotation.y = 0.5; g.add(bande);
    var roc = new T3.IcosahedronGeometry(0.7, 0), matRoc = lambert(0x8d8f8a);
    [[3.6, -1.9, 0.9], [-3.9, 1.6, 0.7], [-0.8, -3.7, 1.1], [3.0, 3.0, 0.6]].forEach(function (r) {
      var m = maille(roc, matRoc, r[0], 0.45, r[1]); m.scale.setScalar(r[2]); m.rotation.set(r[0], r[1], 0); g.add(m);
    });
    var mat = maille(new T3.CylinderGeometry(0.07, 0.07, 4.2, 6), lambert(0xe8e0d0), 0.9, 2.6, 2.9); g.add(mat);
    M.drapeauIle = maille(new T3.BoxGeometry(1.5, 0.95, 0.04), new T3.MeshLambertMaterial({ map: textureDrapeau(), side: T3.DoubleSide }), 1.65, 4.2, 2.9);
    g.add(M.drapeauIle);
    R.scene.add(g);
    g.updateMatrixWorld(true);
  }

  function textureDrapeau() {
    var c = document.createElement('canvas'); c.width = 96; c.height = 64;
    var x = c.getContext('2d');
    x.fillStyle = '#10202e'; x.fillRect(0, 0, 96, 64);
    x.fillStyle = '#7a4a22'; x.beginPath(); x.arc(48, 34, 18, 0, 6.3); x.fill();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(41, 30, 4.5, 0, 6.3); x.arc(55, 30, 4.5, 0, 6.3); x.fill();
    x.fillStyle = '#10202e'; x.beginPath(); x.arc(42, 31, 2.2, 0, 6.3); x.arc(56, 31, 2.2, 0, 6.3); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.arc(48, 37, 7, 0.3, PI - 0.3); x.stroke();
    x.strokeStyle = '#ffc93c'; x.lineWidth = 4; x.beginPath(); x.moveTo(14, 12); x.lineTo(82, 56); x.moveTo(82, 12); x.lineTo(14, 56); x.stroke();
    var t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return t;
  }

  // Îles lointaines (elles donnent du relief jusqu'aux bords de l'écran, même sur un grand écran).
  function lointain() {
    var g = M.lointain = new T3.Group(), matS = lambert(0xe9cf92), matV = lambert(0x2f8f4a), matR = lambert(0x6f7a80);
    var geoS = new T3.SphereGeometry(1, 16, 8), geoR = new T3.IcosahedronGeometry(1, 0);
    var l = [[0.3, 150, 14, 1], [1.2, 180, 22, 0], [2.1, 140, 10, 1], [2.9, 200, 26, 0], [3.7, 160, 16, 1], [4.6, 175, 12, 0], [5.4, 145, 18, 1], [6.0, 210, 30, 0]];
    l.forEach(function (d, i) {
      var x = Math.cos(d[0]) * d[1], z = Math.sin(d[0]) * d[1];
      var s = maille(geoS, matS, x, -d[2] * 0.15, z); s.scale.set(d[2], d[2] * 0.38, d[2] * 0.8); g.add(s);
      var v = maille(geoS, matV, x, d[2] * 0.08, z); v.scale.set(d[2] * 0.7, d[2] * 0.45, d[2] * 0.55); g.add(v);
      if (d[3]) for (var k = 0; k < 3; k++) palmier(g, x + (k - 1) * d[2] * 0.35, z + (k % 2) * 3, 6 + k * 2, 0.5, i + k, 1.6);
      var r = maille(geoR, matR, x + d[2] * 1.1, 0, z - d[2] * 0.4); r.scale.set(d[2] * 0.25, d[2] * 0.5, d[2] * 0.25); g.add(r);
    });
    R.scene.add(g);
  }

  // Récifs de corail (décor « récif ») : boules roses et orangées à fleur d'eau autour de l'île.
  function recifs() {
    var g = M.recifs = new T3.Group(), geo = new T3.IcosahedronGeometry(1, 1);
    var mats = [lambert(0xff7a8a), lambert(0xffa05a), lambert(0xc678e0), lambert(0xffd36b)];
    for (var i = 0; i < 26; i++) {
      var a = i * 2.39996, d = 6.8 + (i * 7 % 5) * 0.6;
      var m = maille(geo, mats[i % 4], Math.cos(a) * d, -0.35 + (i % 3) * 0.12, Math.sin(a) * d);
      m.scale.set(0.5 + (i % 4) * 0.15, 0.35 + (i % 3) * 0.12, 0.5 + (i % 5) * 0.1);
      g.add(m);
    }
    g.visible = false;
    R.scene.add(g);
  }

  function nuages() {
    var n = 70;
    M.nuagesMat = basique(0xffffff, { fog: false, transparent: true, opacity: 0.92 });
    M.nuages = new T3.InstancedMesh(new T3.IcosahedronGeometry(1, 1), M.nuagesMat, n);
    M.nuagesBase = [];
    var o = new T3.Object3D();
    for (var i = 0; i < n; i++) {
      var amas = Math.floor(i / 5), a = amas * 0.45 + 0.2, d = 170 + (amas * 37 % 90);
      var b = { x: Math.cos(a) * d + ((i % 5) - 2) * 9, y: 46 + (amas * 13 % 30) + (i % 2) * 4, z: Math.sin(a) * d + (i % 3) * 5, s: 9 + (i * 7 % 6) };
      M.nuagesBase.push(b);
      o.position.set(b.x, b.y, b.z); o.scale.set(b.s * 1.6, b.s * 0.7, b.s); o.updateMatrix();
      M.nuages.setMatrixAt(i, o.matrix);
    }
    M.nuages.frustumCulled = false;
    R.scene.add(M.nuages);
  }

  // Pluie : des gouttes qui tombent autour de la caméra.
  var NPLUIE = 1600;
  function pluie() {
    var geo = new T3.BufferGeometry(), p = new Float32Array(NPLUIE * 3);
    for (var i = 0; i < NPLUIE; i++) { p[i * 3] = (TC.hash(i * 3 + 1) - 0.5) * 60; p[i * 3 + 1] = TC.hash(i * 3 + 2) * 30; p[i * 3 + 2] = (TC.hash(i * 3 + 3) - 0.5) * 60; }
    geo.setAttribute('position', new T3.BufferAttribute(p, 3).setUsage(T3.DynamicDrawUsage));
    M.pluie = new T3.Points(geo, new T3.PointsMaterial({ color: 0xcfe6ff, size: 0.12, transparent: true, opacity: 0.7, depthWrite: false }));
    M.pluie.frustumCulled = false;
    M.pluie.visible = false;
    R.scene.add(M.pluie);
  }

  // --- Couleurs du moment (décor + météo) -------------------------------------------------------
  var etatMeteo = { de: 0, me: 0, eclair: 0, prochainEclair: 0, pluie: 0, sombre: 0, vague: 0.32, nuages: 0.25, vent: 0.3 };
  var cA = new T3.Color(), cB = new T3.Color();
  S.decor = function (de, me) { etatMeteo.de = de | 0; etatMeteo.me = me | 0; };
  S.meteo = etatMeteo;
  function appliquerDecor(dt) {
    var D = DECORS[etatMeteo.de] || DECORS[0], W = METEO[etatMeteo.me] || METEO[0], k = Math.min(1, dt * 0.8);
    etatMeteo.pluie += (W.pluie - etatMeteo.pluie) * k;
    etatMeteo.sombre += (W.sombre - etatMeteo.sombre) * k;
    etatMeteo.vague += (W.vague - etatMeteo.vague) * k;
    etatMeteo.nuages += (W.nuages - etatMeteo.nuages) * k;
    etatMeteo.vent = W.vent;
    amp = etatMeteo.vague;
    var u = M.merMat.uniforms, c = M.cielMat.uniforms;
    c.uHaut.value.setHex(D.cielHaut); c.uBas.value.setHex(D.cielBas); c.uSolC.value.setHex(D.soleilC);
    c.uSol.value.set(D.soleil[0], D.soleil[1], D.soleil[2]); c.uNuit.value = D.nuit; c.uSombre.value = etatMeteo.sombre;
    u.uMer.value.setHex(D.mer); u.uClair.value.setHex(D.merClair); u.uLagon.value.setHex(D.lagon); u.uHaut.value.setHex(D.cielHaut);
    u.uBas.value.setHex(D.cielBas); u.uSolC.value.setHex(D.soleilC); u.uSol.value.copy(c.uSol.value);
    cA.setHex(D.brume); cB.setHex(0x55606e); cA.lerp(cB, etatMeteo.sombre * 0.7);
    u.uBrume.value.copy(cA); R.scene.fog.color.copy(cA);
    var pres = D.pres * (1 - etatMeteo.sombre * 0.45), loin = D.loin * (1 - etatMeteo.sombre * 0.4);
    u.uPres.value = pres; u.uLoin.value = loin; R.scene.fog.near = pres; R.scene.fog.far = loin;
    u.uAmp.value = amp; u.uNuit.value = D.nuit; u.uSombre.value = etatMeteo.sombre;
    M.hemi.color.setHex(0xffffff); M.hemi.groundColor.setHex(D.hemiSol);
    var lum = 1 - etatMeteo.sombre * 0.45;
    M.hemi.intensity = D.hemi * lum + etatMeteo.eclair * 3; M.soleil.intensity = D.dir * lum; M.soleil.color.setHex(D.soleilC);
    M.soleil.position.set(D.soleil[0], Math.max(0.25, D.soleil[1]), D.soleil[2]);
    M.sableMat.color.setHex(D.sable);
    M.recifs.visible = etatMeteo.de === 1;
    M.nuagesMat.color.setHex(D.nuit ? 0x3a4870 : etatMeteo.de === 1 ? 0xffc9a8 : 0xffffff);
    if (etatMeteo.sombre > 0.05) { cA.copy(M.nuagesMat.color); cB.setHex(0x6c7684); M.nuagesMat.color.copy(cA.lerp(cB, etatMeteo.sombre)); }
    c.uEclair.value = etatMeteo.eclair; u.uEclair.value = etatMeteo.eclair;
  }

  // Éclairs de la grande tempête (le tonnerre suit).
  function eclairs(t, dt) {
    var W = METEO[etatMeteo.me] || METEO[0];
    etatMeteo.eclair = Math.max(0, etatMeteo.eclair - dt * 4);
    if (!W.eclairs || window.JEL_APERCU || document.body.classList.contains('affiche')) return;
    if (!etatMeteo.prochainEclair) etatMeteo.prochainEclair = t + 4 + Math.random() * 6;
    if (t > etatMeteo.prochainEclair) {
      etatMeteo.prochainEclair = t + 5 + Math.random() * 9;
      etatMeteo.eclair = 0.85;
      setTimeout(function () { TC.jouerSon('tonnerre'); }, 250 + Math.random() * 700);
    }
  }

  function majPluie(dt) {
    var vis = etatMeteo.pluie > 0.05;
    M.pluie.visible = vis;
    if (!vis) return;
    M.pluie.material.opacity = 0.75 * etatMeteo.pluie;
    var p = M.pluie.geometry.attributes.position.array, cam = R.camera.position, n = Math.floor(NPLUIE * etatMeteo.pluie);
    var vx = etatMeteo.vent * 6 * dt;
    for (var i = 0; i < NPLUIE; i++) {
      var j = i * 3;
      if (i >= n) { p[j + 1] = -50; continue; }
      p[j] += vx; p[j + 1] -= dt * 24;
      if (p[j + 1] < -1 || p[j] - cam.x > 30 || p[j] - cam.x < -30 || p[j + 2] - cam.z > 30 || p[j + 2] - cam.z < -30) {
        p[j] = cam.x + (Math.random() - 0.5) * 60; p[j + 1] = 14 + Math.random() * 18; p[j + 2] = cam.z + (Math.random() - 0.5) * 60;
      }
    }
    M.pluie.geometry.attributes.position.needsUpdate = true;
  }

  // --- Bateaux -------------------------------------------------------------------------------------
  var matBois = lambert(0x7a4a24), matBoisClair = lambert(0xc88d52), matPont = lambert(0xd9a86a), matFer = lambert(0x2b2b30), matOr = lambert(0xffc93c, { emissive: 0x3a2400 });
  var matVoile = lambert(0xfaf3e0), geoBoite = new T3.BoxGeometry(1, 1, 1);
  function boite(g, mat, sx, sy, sz, x, y, z) { var m = new T3.Mesh(geoBoite, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); g.add(m); return m; }
  function voileTexture(hex, galion) {
    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
    var x = c.getContext('2d');
    x.fillStyle = '#faf3e0'; x.fillRect(0, 0, 64, 64);
    x.fillStyle = TC.css(hex);
    for (var i = 0; i < 64; i += 16) x.fillRect(i, 0, 8, 64);
    if (galion) { x.fillStyle = '#ffc93c'; x.beginPath(); x.arc(32, 32, 12, 0, 6.3); x.fill(); }
    var t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return t;
  }
  // Canon : fût noir sur un affût de bois, tourné vers l'avant du bateau (+z local).
  function canon(g, x, y, z) {
    var c = new T3.Group();
    boite(c, matBois, 0.8, 0.35, 0.9, 0, 0.17, 0);
    var fut = maille(new T3.CylinderGeometry(0.2, 0.26, 1.4, 10), matFer, 0, 0.5, 0.35); fut.rotation.x = PI / 2 - 0.25; c.add(fut);
    c.add(maille(new T3.SphereGeometry(0.24, 8, 6), matFer, 0, 0.42, -0.25));
    c.position.set(x, y, z);
    g.add(c);
    return c;
  }
  // Bateau générique. Longueur selon l'axe x, avant (vers l'adversaire) en +z local, pont à y = pont.
  // genre : 'navire', 'barque', 'chaloupe', 'galion'.
  function bateau(genre, L, W, couleur, xm0) {
    var g = new T3.Group(), haut, pont, coque = genre === 'galion' ? lambert(0x6a3c1c) : matBois;
    var bande = lambert(couleur);
    if (genre === 'barque' || genre === 'chaloupe') {
      haut = genre === 'barque' ? 0.8 : 0.9; pont = 0.42;
      boite(g, lambert(couleur), L, haut, W, 0, 0.05, 0);
      boite(g, matBoisClair, L - 0.3, 0.1, W - 0.3, 0, pont, 0);
      var pointe = boite(g, lambert(couleur), W * 0.72, haut, W * 0.72, L / 2, 0.05, 0); pointe.rotation.y = PI / 4;
      var poupe = boite(g, lambert(couleur), W * 0.5, haut, W * 0.5, -L / 2, 0.05, 0); poupe.rotation.y = PI / 4;
      boite(g, matBoisClair, L, 0.12, 0.12, 0, haut / 2 + 0.06, W / 2 - 0.06);
      boite(g, matBoisClair, L, 0.12, 0.12, 0, haut / 2 + 0.06, -W / 2 + 0.06);
      // Petit mât à l'arrière, fanion à la couleur du marin.
      var xm = -L / 2 + 0.35, zm = -W / 2 + 0.25;
      g.add(maille(new T3.CylinderGeometry(0.05, 0.05, 2.6, 5), matBoisClair, xm, 1.5, zm));
      var f = boite(g, bande, 0.9, 0.5, 0.03, xm + 0.47, 2.55, zm);
      g.userData.fanions = [f];
      g.userData.canon = canon(g, L / 2 - 0.55, pont, 0.05);
      g.userData.canon.scale.setScalar(0.6);
    } else {
      var gal = genre === 'galion';
      haut = gal ? 2.4 : 2.0; pont = haut / 2;
      boite(g, coque, L, haut, W, 0, 0, 0);
      boite(g, bande, L + 0.04, 0.35, W + 0.04, 0, pont - 0.45, 0);
      if (gal) boite(g, matOr, L + 0.06, 0.12, W + 0.06, 0, pont - 0.05, 0);
      boite(g, matPont, L - 0.3, 0.12, W - 0.3, 0, pont, 0);
      var avant = boite(g, coque, W * 0.72, haut, W * 0.72, L / 2, 0, 0); avant.rotation.y = PI / 4;
      boite(g, coque, 3.2, 1.5, W, -L / 2 + 1.6, pont + 0.75, 0);                   // château arrière
      boite(g, bande, 3.24, 0.25, W + 0.04, -L / 2 + 1.6, pont + 1.35, 0);
      var arriere = boite(g, coque, W * 0.6, haut + 1.4, W * 0.6, -L / 2, 0.7, 0); arriere.rotation.y = PI / 4;
      // Bastingage côté adversaire (bas, pour ne pas cacher les marins) et côté mer.
      boite(g, matBoisClair, L - 3.4, 0.14, 0.16, 0.5, pont + 0.55, W / 2 - 0.1);
      boite(g, matBoisClair, L - 3.4, 0.14, 0.16, 0.5, pont + 0.55, -W / 2 + 0.1);
      for (var p = -L / 2 + 3.6; p < L / 2 - 1; p += 1.6) boite(g, matBoisClair, 0.12, 0.55, 0.12, p, pont + 0.27, W / 2 - 0.1);
      // Mâts aux deux bouts du pont, voiles à bandes, fanion en haut.
      var mats = [xm0, -xm0], voile = new T3.MeshLambertMaterial({ map: voileTexture(couleur, gal) });
      g.userData.fanions = [];
      mats.forEach(function (xm, i) {
        var h = gal ? 13 : 11;
        g.add(maille(new T3.CylinderGeometry(0.16, 0.24, h, 8), matBois, xm, pont + h / 2, -0.6));
        boite(g, voile, 3.4, 3.4, 0.08, xm, pont + h * 0.58, -0.5).rotation.y = 0.12 * (i ? 1 : -1);
        boite(g, voile, 2.6, 2.3, 0.08, xm, pont + h * 0.86, -0.5).rotation.y = 0.12 * (i ? 1 : -1);
        boite(g, matBois, 0.12, 0.12, 4.0, xm, pont + h * 0.75, -0.55).rotation.y = PI / 2;
        g.userData.fanions.push(boite(g, bande, 1.4, 0.75, 0.04, xm + 0.72, pont + h + 0.2, -0.6));
      });
      // Lanternes (allumées la nuit).
      g.userData.lanternes = [];
      [[-L / 2 + 0.5, pont + 1.9, W / 2 - 0.4], [L / 2 - 0.6, pont + 0.9, W / 2 - 0.3]].forEach(function (q) {
        g.userData.lanternes.push(maille(new T3.SphereGeometry(0.22, 8, 6), basique(0xffd77a), q[0], q[1], q[2]));
        g.add(g.userData.lanternes[g.userData.lanternes.length - 1]);
      });
      g.userData.canon = canon(g, L / 2 - 1.7, pont, W / 2 - 0.8);
    }
    g.userData.pont = pont;
    g.userData.genre = genre;
    return g;
  }

  // --- Grande Pieuvre ---------------------------------------------------------------------------
  var BRAS = 8, SEG = 9;
  function pieuvre() {
    var g = new T3.Group();
    var mat = lambert(0xa94fd0), mat2 = lambert(0xd889f0), matV = lambert(0xff8fd6);
    var corps = maille(new T3.SphereGeometry(3.2, 28, 18), mat, 0, 2.6, 0); corps.scale.set(1, 1.18, 0.95); g.add(corps);
    var tache = new T3.SphereGeometry(0.45, 8, 6);
    [[1.6, 4.6, 1.6], [-1.9, 3.9, 1.9], [0.4, 5.6, 0.9], [-0.8, 5.2, -1.6], [2.2, 3.4, -1.4]].forEach(function (q) { g.add(maille(tache, mat2, q[0], q[1], q[2])); });
    var blanc = basique(0xffffff), noir = basique(0x101018);
    g.userData.yeux = [];
    [-1.15, 1.15].forEach(function (x) {
      var o = maille(new T3.SphereGeometry(0.78, 14, 10), blanc, x, 3.1, 2.55); g.add(o);
      var p = maille(new T3.SphereGeometry(0.4, 10, 8), noir, x * 1.02, 3.05, 3.2); g.add(p);
      g.userData.yeux.push(p);
    });
    var bouche = maille(new T3.TorusGeometry(0.55, 0.14, 8, 16, PI), lambert(0x5a1f6e), 0, 1.75, 2.85); bouche.rotation.z = PI; g.add(bouche);
    g.userData.bouche = bouche;
    g.userData.corps = corps;
    g.userData.mat = mat;
    var geoS = new T3.SphereGeometry(1, 10, 8);
    g.userData.bras = [];
    for (var b = 0; b < BRAS; b++) {
      var bras = [];
      for (var s = 0; s < SEG; s++) {
        var m = new T3.Mesh(geoS, s % 2 ? mat : matV);
        var r = 0.95 - s * 0.08; m.scale.setScalar(r);
        g.add(m); bras.push(m);
      }
      g.userData.bras.push(bras);
    }
    return g;
  }
  // Position du bout du bras b à l'heure t (secondes) dans le repère du monde (la Pieuvre est au centre).
  var _v = new T3.Vector3();
  function bras(b, s, t, out, levee) {
    var a = b * 2 * PI / BRAS + 0.2, r = 2.6 + s * 0.78;
    var lev = levee * (s / (SEG - 1)) * (s / (SEG - 1)) * 6.5;
    var y = 0.25 + Math.sin(s * 0.55 + t * 1.6 + b) * 0.35 * s / SEG + lev;
    var lat = Math.sin(s * 0.45 + t * 1.2 + b * 1.7) * 0.5 * s / SEG;
    out.set(Math.cos(a) * r - Math.sin(a) * lat, y, Math.sin(a) * r + Math.cos(a) * lat);
    if (P.pieuvre) out.y += P.pieuvre.position.y;
    return out;
  }
  function levee(b, t) { return 0.45 + 0.45 * Math.sin(t * 0.9 + b * 1.9); }
  S.boutBras = function (b, t, out) { return bras(b % BRAS, SEG - 1, t, out || new T3.Vector3(), levee(b % BRAS, t)); };

  // --- Postes des marins pour une partie -------------------------------------------------------
  // P : la partie dessinée. P.postes[c] = { S, f, r, H: [H0, H1], b (bateau), local (position sur le pont) }.
  var P = S.P = { bateaux: [], postes: [], md: 0, pieuvre: null, groupe: null };
  function vider() {
    if (P.groupe) { R.scene.remove(P.groupe); }
    P.groupe = new T3.Group(); R.scene.add(P.groupe);
    P.bateaux = []; P.postes = []; P.pieuvre = null;
  }
  function poserBateau(b, x, z, angle) {
    b.position.set(x, 0, z); b.rotation.y = angle;
    b.userData.x = x; b.userData.z = z; b.userData.angle = angle; b.userData.phase = x * 0.13 + z * 0.07;
    P.groupe.add(b); P.bateaux.push(b);
    b.updateMatrixWorld(true);
    return b;
  }
  // Poste d'un marin sur le bateau b, à la position locale (lx, lz), regard vers +z local.
  function poste(c, b, lx, lz) {
    var loc = new T3.Vector3(lx, b.userData.pont, lz);
    var Sv = b.localToWorld(loc.clone());
    var f = new T3.Vector3(0, 0, 1).applyAxisAngle(HAUT, b.rotation.y).normalize();
    var r = new T3.Vector3().crossVectors(f, HAUT).normalize();
    var H0 = Sv.clone().addScaledVector(HAUT, 1.95).addScaledVector(r, -0.72).addScaledVector(f, 0.7);
    var H1 = Sv.clone().addScaledVector(HAUT, 0.62).addScaledVector(r, 0.78).addScaledVector(f, 0.85);
    P.postes[c] = { S: Sv, f: f, r: r, H: [H0, H1], b: b, local: loc };
  }
  function actifs(e) { var l = []; for (var c = 0; c < O.CAMPS; c++) if (e.ac[c]) l.push(c); return l; }

  // Construit la partie : bateaux, Pieuvre, marins (TC.marins) et postes.
  S.construire = function (e) {
    vider();
    var md = P.md = e.md, l = actifs(e), c, i;
    M.ile.visible = md !== 3;
    if (md === 0) {
      var par = [[], []];
      l.forEach(function (x) { par[e.eq[x] & 1].push(x); });
      var n = Math.max(par[0].length, par[1].length, 1), xmax = (n - 1) / 2 * 3.2, L = Math.max(11, 2 * (xmax + 5));
      for (var t = 0; t < 2; t++) {
        var b = poserBateau(bateau('navire', L, 5.6, TC.COULEURS[t], xmax + 2.4), 0, t ? -15 : 15, t ? 0 : PI);
        // Les marins de même rang se font face (vis-à-vis c ^ 1) ; l'équipe d'en face est vue de l'autre côté.
        par[t].sort(function (a, b2) { return a - b2; });
        for (i = 0; i < par[t].length; i++) {
          var rang = par[t][i] >> 1, x = (rang - (n - 1) / 2) * 3.2;
          if (par[t].length < n) x = (i - (par[t].length - 1) / 2) * 3.2;
          poste(par[t][i], b, t ? x : -x, 5.6 / 2 - 1.25);
        }
      }
    } else if (md === 1) {
      for (i = 0; i < l.length; i++) {
        var a = PI / 2 + i * 2 * PI / l.length, bq = poserBateau(bateau('barque', 3.4, 1.8, TC.COULEURS[l[i]]), Math.cos(a) * 11.5, Math.sin(a) * 11.5, 0);
        bq.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); bq.updateMatrixWorld(true);
        poste(l[i], bq, 0, 0);
      }
    } else if (md === 2) {
      var eqs = [];
      l.forEach(function (x) { if (eqs.indexOf(e.eq[x]) < 0) eqs.push(e.eq[x]); });
      eqs.sort();
      for (i = 0; i < eqs.length; i++) {
        var a2 = PI / 2 + i * 2 * PI / eqs.length, ch = poserBateau(bateau('chaloupe', 5.4, 2.5, TC.COULEURS[eqs[i]]), Math.cos(a2) * 12.5, Math.sin(a2) * 12.5, 0);
        ch.rotation.y = Math.atan2(-Math.cos(a2), -Math.sin(a2)); ch.updateMatrixWorld(true);
        var dans = l.filter(function (x) { return e.eq[x] === eqs[i]; });
        for (var k = 0; k < dans.length; k++) poste(dans[k], ch, dans.length === 1 ? 0 : (dans[k] >> 2 ? 1.35 : -1.35), 0.1);
      }
    } else {
      var ng = l.length, xg = (ng - 1) / 2 * 2.5, Lg = Math.max(13, 2 * (xg + 5));
      var gal = poserBateau(bateau('galion', Lg, 6.4, TC.OR, xg + 2.4), 0, 16, PI);
      for (i = 0; i < ng; i++) poste(l[i], gal, -(i - (ng - 1) / 2) * 2.5, 6.4 / 2 - 1.3);
      P.pieuvre = pieuvre(); P.groupe.add(P.pieuvre);
    }
    // Les marins sur leur poste.
    for (c = 0; c < O.CAMPS; c++) {
      var po = P.postes[c];
      if (!po) continue;
      po.m = TC.marins.creer(e.st[c], TC.COULEURS[c & 7]);
      po.m.groupe.position.copy(po.local);
      po.b.add(po.m.groupe);
    }
    S.lanternes();
  };
  // Tenue d'un marin changée en cours de partie (ordre STYLE d'un joueur en ligne).
  S.habiller = function (c, st) {
    var po = P.postes[c];
    if (!po || !po.m || po.m.st === st) return;
    po.b.remove(po.m.groupe);
    po.m = TC.marins.creer(st, TC.COULEURS[c & 7]);
    po.m.groupe.position.copy(po.local);
    po.b.add(po.m.groupe);
  };
  S.lanternes = function () {
    var nuit = (DECORS[etatMeteo.de] || DECORS[0]).nuit;
    P.bateaux.forEach(function (b) { (b.userData.lanternes || []).forEach(function (l) { l.visible = !!nuit; }); });
  };

  // Balancement des bateaux (houle) : décalage vertical et roulis.
  var tBat = 0;
  function bercer(b, t) {
    var u = b.userData, h = hauteurMer(u.x, u.z, t);
    b.position.y = h * 0.85 - (u.genre === 'barque' ? 0.05 : 0);
    b.rotation.z = Math.sin(t * 0.9 + u.phase) * 0.025 * (amp / 0.32);
    b.rotation.x = Math.sin(t * 0.7 + u.phase * 2) * 0.018 * (amp / 0.32);
  }
  // Décalage du poste c dû à la houle (les anneaux et la caméra suivent le bateau).
  S.houle = function (c) { var po = P.postes[c]; return po ? po.b.position.y : 0; };

  // Point de départ d'un objet de la tempête : cime d'un palmier (en haut), surface de la mer près de
  // l'île (en bas, un poisson qui saute), bras de la Pieuvre (géant).
  S.origine = function (o, out, t) {
    var c = o[1], zone = o[2], id = o[0], po = P.postes[c], h = TC.hash(id * 7 + 3);
    if (!po) return out.set(0, 2, 0);
    if (P.md === 3) {
      var b = Math.floor(h * BRAS);
      // Bras tourné vers le galion, plutôt du côté du marin visé.
      var a = Math.atan2(po.S.z, po.S.x), meilleur = 0, md = 9;
      for (var k = 0; k < BRAS; k++) { var ak = k * 2 * PI / BRAS + 0.2, d = Math.abs(Math.atan2(Math.sin(ak - a), Math.cos(ak - a))) + (k === b ? -0.4 : 0); if (d < md) { md = d; meilleur = k; } }
      return bras(meilleur, SEG - 1, t, out, levee(meilleur, t));
    }
    if (zone === 0) {
      var ci = M.cimes[Math.floor(h * M.cimes.length)];
      return out.set(ci.x + (TC.hash(id) - 0.5) * 0.8, ci.y - 0.3, ci.z + (TC.hash(id + 1) - 0.5) * 0.8);
    }
    var dx = po.S.x, dz = po.S.z, dd = Math.sqrt(dx * dx + dz * dz) || 1, ang = (h - 0.5) * 1.1, ca = Math.cos(ang), sa = Math.sin(ang);
    var nx = (dx * ca - dz * sa) / dd, nz = (dx * sa + dz * ca) / dd;
    return out.set(nx * 6.2, -0.4, nz * 6.2);
  };

  // --- Caméra ------------------------------------------------------------------------------------
  var cam = { pos: new T3.Vector3(0, 10, 32), vise: new T3.Vector3(0, 2, 0), secousse: 0, mode: 'menu', t: 0 };
  S.cam = cam;
  var _p = new T3.Vector3(), _q = new T3.Vector3(), _r = new T3.Vector3(), _s = new T3.Vector3();
  S.secouer = function (f) { cam.secousse = Math.max(cam.secousse, f); };
  function cibleJeu(c, pos, vise) {
    var po = P.postes[c];
    if (!po) { pos.set(0, 10, 30); vise.set(0, 2, 0); return; }
    var hy = po.b.position.y * 0.6;
    pos.copy(po.S).addScaledVector(po.f, -5.4).addScaledVector(HAUT, 3.05 + hy);
    vise.copy(po.S).addScaledVector(po.f, 9).addScaledVector(HAUT, 0.7 + hy * 0.5);
    if (R.l > R.h) { pos.addScaledVector(HAUT, -0.25); vise.addScaledVector(HAUT, 0.4); }
  }
  // mode : 'menu' (tour lent de l'île), 'jeu' (derrière le marin c), 'vestiaire' (face au marin de l'essayage),
  // 'affiche' (par-dessus l'épaule du marin c).
  S.camera = function (mode, c) { cam.mode = mode; cam.c = c; };
  // Affiche : recul, côté, hauteur de l'œil ; visée devant, côté, hauteur (le long de la ligne marin → Pieuvre).
  var AFF = [2.7, 1.1, 1.4, 9, -0.85, 2.9];
  function majCamera(dt, t) {
    var pos = _p, vise = _q, k;
    if (cam.mode === 'jeu') { cibleJeu(cam.c, pos, vise); k = cam.instant ? 1 : 1 - Math.pow(0.0015, dt); }
    else if (cam.mode === 'vestiaire') {
      var v = M.essai;
      pos.set(v.position.x + Math.sin(t * 0.25) * 0.6, 2.45, v.position.z + 6.2);
      vise.set(v.position.x, R.l > R.h ? 1.75 : 0.95, v.position.z);
      k = 1 - Math.pow(0.02, dt);
    } else if (cam.mode === 'affiche') {
      // Affiche (jaquette) : par-dessus l'épaule du marin c, un peu en contre-plongée, la Pieuvre au fond.
      var pa = P.postes[cam.c] || P.postes[0];
      var vers = _r.copy(P.pieuvre ? P.pieuvre.position : _r.copy(pa.S).addScaledVector(pa.f, 10)).sub(pa.S); vers.y = 0; vers.normalize();
      var cote = _s.crossVectors(vers, HAUT).normalize();
      pos.copy(pa.S).addScaledVector(vers, -AFF[0]).addScaledVector(cote, AFF[1]).addScaledVector(HAUT, AFF[2]);
      vise.copy(pa.S).addScaledVector(vers, AFF[3]).addScaledVector(cote, AFF[4]).addScaledVector(HAUT, AFF[5]);
      k = 1;
    } else {
      var a = t * 0.045 + 0.6;
      pos.set(Math.sin(a) * 34, 10.5 + Math.sin(t * 0.2) * 1.2, Math.cos(a) * 34);
      vise.set(0, 3.2, 0);
      k = 1 - Math.pow(0.08, dt);
    }
    cam.instant = false;
    cam.pos.lerp(pos, k); cam.vise.lerp(vise, k);
    R.camera.position.copy(cam.pos);
    if (cam.secousse > 0) {
      R.camera.position.x += (Math.random() - 0.5) * cam.secousse; R.camera.position.y += (Math.random() - 0.5) * cam.secousse;
      cam.secousse = Math.max(0, cam.secousse - dt * 2.5);
    }
    R.camera.lookAt(cam.vise);
  }
  S.caleCamera = function () { cam.instant = true; };

  // --- Essayage (vestiaire) : un marin seul sur la plage de l'île ------------------------------
  S.essayer = function (st) {
    if (M.essai) R.scene.remove(M.essai);
    var m = TC.marins.creer(st, TC.COULEURS[0]);
    M.essai = m.groupe; M.essaiM = m;
    m.groupe.position.set(0, 0.95, 3.6);
    m.groupe.scale.setScalar(1.25);
    R.scene.add(m.groupe);
  };
  S.finEssai = function () { if (M.essai) { R.scene.remove(M.essai); M.essai = null; M.essaiM = null; } };

  // --- Projection pour les étiquettes et les bulles ----------------------------------------------
  var _e = new T3.Vector3();
  S.versEcran = function (v) {
    _e.copy(v).project(R.camera);
    return { x: (_e.x + 1) / 2 * R.l, y: (1 - _e.y) / 2 * R.h, vis: _e.z < 1 && _e.z > -1 };
  };

  // --- Image -------------------------------------------------------------------------------------
  var tPrec = 0;
  S.maj = function (dt, t) {
    tempsMer = t; tBat = t;
    appliquerDecor(dt);
    eclairs(t, dt);
    M.merMat.uniforms.uT.value = t;
    // La mer suit la caméra (par pas de 3 unités, pour que les vagues restent en place).
    M.mer.position.set(Math.round(R.camera.position.x / 3) * 3, 0, Math.round(R.camera.position.z / 3) * 3);
    M.merMat.uniforms.uCam.value.copy(R.camera.position);
    M.merMat.uniforms.uIle.value = M.ile.visible ? 1 : 0;
    M.ciel.position.copy(R.camera.position);
    var vent = etatMeteo.vent;
    M.drapeauIle.rotation.y = Math.sin(t * 3) * 0.25 * vent;
    // Nuages qui dérivent.
    var o = M.objNuage || (M.objNuage = new T3.Object3D()), nb = Math.round(70 * (0.35 + 0.65 * etatMeteo.nuages));
    for (var i = 0; i < 70; i++) {
      var b = M.nuagesBase[i];
      var x = ((b.x + t * (1.5 + vent * 4) + 260) % 520 + 520) % 520 - 260;
      o.position.set(x, i < nb ? b.y : -400, b.z); o.scale.set(b.s * 1.6, b.s * 0.7, b.s); o.updateMatrix();
      M.nuages.setMatrixAt(i, o.matrix);
    }
    M.nuages.instanceMatrix.needsUpdate = true;
    P.bateaux.forEach(function (bt) {
      bercer(bt, t);
      (bt.userData.fanions || []).forEach(function (f, k) { f.rotation.y = Math.sin(t * 5 + k) * 0.35 * (0.4 + vent); });
    });
    if (P.pieuvre) majPieuvre(t, dt);
    majPluie(dt);
    majCamera(dt, t);
    tPrec = t;
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // Grande Pieuvre : bras qui ondulent, yeux qui suivent le galion, couleur selon ses forces.
  var pv = { coup: 0, plongee: 0, rire: 0 };
  S.pieuvre = pv;
  function majPieuvre(t, dt) {
    var g = P.pieuvre, u = g.userData;
    pv.coup = Math.max(0, pv.coup - dt * 3);
    g.position.y = -pv.plongee * 9 + Math.sin(t * 0.8) * 0.25 + pv.rire * Math.abs(Math.sin(t * 9)) * 0.5;
    if (S.tJeu !== undefined) t = S.tJeu;
    g.rotation.y = Math.sin(t * 0.3) * 0.12;
    for (var b = 0; b < BRAS; b++) {
      var lv = levee(b, t);
      for (var s = 0; s < SEG; s++) { bras(b, s, t, _v, lv); _v.y -= g.position.y; u.bras[b][s].position.copy(_v); }
    }
    u.mat.emissive.setRGB(pv.coup * 0.7, 0, pv.coup * 0.2);
    u.corps.scale.set(1 + pv.coup * 0.06, 1.18 - pv.coup * 0.08, 0.95);
    u.bouche.scale.y = 1 + pv.rire * 0.6;
  }
})();
