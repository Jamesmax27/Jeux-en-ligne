/*
 * 18-decor (Cache-Cache Laser) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - joueur()  : un joueur casqué (visière sombre, aucun visage), gilet à capteurs lumineux à la couleur de
 *                sa place, pistolet rond de jeu tenu à deux mains ; articulé pour marcher, tirer, s'éteindre ;
 *  - arene()   : le labyrinthe d'une manche, bâti d'après la grille de la simulation (cloisons peintes de
 *                motifs fluo sous la lumière noire, néons en haut et au pied, piliers, blocs, reflets) ;
 *  - salle()   : la salle autour (enceinte peinte, galeries de spectateurs, murs à fresques, tubes de lumière
 *                noire, rampe de projecteurs et leurs faisceaux, brume au ras du sol) ;
 *  - brumer()  : l'ombre de la vision limitée, posée dans les matières de l'arène (masque dessiné par 20-scene).
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le sol est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés : les fresques sont des formes (éclairs, étoiles, spirales…).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  // r1 : rayon du haut, r2 : rayon du bas ; ouvert : sans couvercles.
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;

  // Néons de chaque labyrinthe : haut des cloisons, pied des cloisons et piliers.
  var PALETTES = {
    piliers: [0x2ef2ff, 0xff3bd4],
    bastions: [0x8bff3a, 0xb05bff],
    salles: [0xffe03a, 0x2e9bff],
    alveoles: [0xff7a2e, 0x2effc8],
    chicanes: [0xff3b7a, 0x5ef2ff],
    galeries: [0xc65bff, 0xfff04a],
    croix: [0x3dffa0, 0xff5fd0],
    anneau: [0x4d9bff, 0xffa02e],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.piliers; };
  var FLUO = ['#ff3bd4', '#8bff3a', '#fff04a', '#2ef2ff', '#ff7a2e', '#b05bff'];

  // --- Ombre de la vision limitée -------------------------------------------------------------------
  // Le masque (une petite toile peinte par 20-scene) couvre le carré [−C, C]² de l'arène : rouge = vu en ce
  // moment, vert = déjà vu pendant la manche. Les matières de l'arène s'y assombrissent : un peu là où l'on a
  // déjà regardé (les cloisons restent dessinées), beaucoup là où l'on n'a jamais regardé. uCadre : décalage
  // (x, z), échelle (1 / côté couvert) et force de l'ombre (0 : tout est éclairé, 1 : vision limitée).
  // Faces des cloisons (genres « mur » et « lum ») : on lit le masque un peu devant la face, du côté où elle
  // regarde ; la face tournée vers une pièce vue s'éclaire, celle tournée vers une pièce cachée reste sombre.
  // Le dessus (tourné vers le ciel) se lit sur place : les rayons de 20-scene entrent dans la cloison.
  var BRUME = D.BRUME = { uMasque: { value: null }, uCadre: { value: new Float32Array([-12, -12, 1 / 24, 0]) } };   // tableau : pas de Vector4 dans le Three.js réduit
  // Éclairement de chaque genre de matière : [jamais vu, déjà vu] (1 quand c'est vu en ce moment). Facteurs
  // linéaires, avant le passage en sRGB : 0,02 s'affiche à peu près à 15 % de la clarté, 0,14 à 40 %.
  var SOMBRE = { sol: [0.018, 0.13], mur: [0.022, 0.15], lum: [0.012, 0.14], air: [0.03, 0.1] };
  D.brumer = function (m, genre) {
    var avant = m.onBeforeCompile, cleAvant = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
    var s = SOMBRE[genre] || SOMBRE.sol, face = genre === 'mur' || genre === 'lum';
    m.onBeforeCompile = function (sh, r) {
      if (avant) avant.call(this, sh, r);
      sh.uniforms.uMasque = BRUME.uMasque; sh.uniforms.uCadre = BRUME.uCadre;
      sh.vertexShader = 'varying vec2 vBrume;\n' + sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvec4 pBrume = vec4(transformed, 1.0);\n' + (face ? 'vec3 nBrume = normal;\n' : '') +
        '#ifdef USE_INSTANCING\npBrume = instanceMatrix * pBrume;\n' + (face ? 'nBrume = mat3(instanceMatrix) * nBrume;\n' : '') + '#endif\n' +
        'vBrume = (modelMatrix * pBrume).xz;\n' + (face ? 'nBrume = mat3(modelMatrix) * nBrume;\nvBrume += normalize(nBrume + vec3(0.0, 0.0001, 0.0)).xz * 0.16;\n' : ''));
      sh.fragmentShader = 'uniform sampler2D uMasque;\nuniform vec4 uCadre;\nvarying vec2 vBrume;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
        'if (uCadre.w > 0.001) {\nvec2 mB = texture2D(uMasque, (vBrume - uCadre.xy) * uCadre.z).rg;\n' +
        'float fB = mix(mix(' + s[0].toFixed(3) + ', ' + s[1].toFixed(3) + ', mB.g), 1.0, mB.r);\n' +
        'vec3 tB = mix(vec3(0.55, 0.6, 1.0), vec3(1.0), mB.r);\n' +
        'outgoingLight *= mix(vec3(1.0), tB * fB, uCadre.w);\n}\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = function () { return 'ccl-brume-' + genre + '|' + cleAvant; };
    return m;
  };

  // --- Toiles peintes par le code -------------------------------------------------------------------
  function tube(c, couleur, largeur, trace) {
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = couleur; c.globalAlpha = 0.35; c.lineWidth = largeur * 2.6; c.shadowColor = couleur; c.shadowBlur = largeur * 3;
    c.beginPath(); trace(c); c.stroke();
    c.globalAlpha = 1; c.lineWidth = largeur; c.shadowBlur = largeur;
    c.beginPath(); trace(c); c.stroke();
    c.restore();
  }
  function etoile(c, x, y, r, n) {
    for (var k = 0; k <= 2 * n; k++) {
      var a = -PI / 2 + k * PI / n, rr = k % 2 ? r * 0.45 : r;
      if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
  }
  // Sol de l'arène : dalles de caoutchouc sombre (1 m), grain, et taches de peinture fluo (4 m de côté).
  var texSol = null;
  function textureSol() {
    if (texSol) return texSol;
    texSol = A.toile(512, function (c, n) {
      c.fillStyle = '#1b1b30'; c.fillRect(0, 0, n, n);
      var d = n / 4, i, j, k;
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) {
        var v = 30 + Math.floor(hash(i * 7 + j * 31 + 5) * 10);
        c.fillStyle = 'rgb(' + v + ',' + v + ',' + (v + 20) + ')'; c.fillRect(i * d + 2, j * d + 2, d - 4, d - 4);
        for (k = 0; k < 90; k++) {
          var gx = i * d + hash(i * 97 + j * 13 + k * 3) * d, gy = j * d + hash(i * 41 + j * 77 + k * 5) * d, l = 40 + Math.floor(hash(k + i * 3 + j) * 30);
          c.fillStyle = 'rgba(' + l + ',' + l + ',' + (l + 30) + ',0.5)'; c.fillRect(gx, gy, 2, 2);
        }
      }
      // Projections de peinture fluo (petites gouttes) et quelques formes tracées au pinceau lumineux.
      for (k = 0; k < 70; k++) {
        c.fillStyle = FLUO[k % FLUO.length]; c.globalAlpha = 0.35 + hash(k * 3) * 0.35;
        c.beginPath(); c.arc(hash(k * 11 + 1) * n, hash(k * 13 + 2) * n, 1.5 + hash(k * 17) * 3.5, 0, PI * 2); c.fill();
      }
      c.globalAlpha = 0.55;
      tube(c, FLUO[3], 3, function (g) { g.arc(n * 0.28, n * 0.3, n * 0.08, 0.3, PI * 1.6); });
      tube(c, FLUO[0], 3, function (g) { etoile(g, n * 0.74, n * 0.7, n * 0.06, 5); });
      tube(c, FLUO[1], 3, function (g) { g.moveTo(n * 0.6, n * 0.18); g.lineTo(n * 0.68, n * 0.26); g.lineTo(n * 0.62, n * 0.3); g.lineTo(n * 0.72, n * 0.4); });
      tube(c, FLUO[2], 3, function (g) { g.moveTo(n * 0.15, n * 0.78); g.lineTo(n * 0.25, n * 0.66); g.lineTo(n * 0.33, n * 0.8); g.closePath(); });
      c.globalAlpha = 1;
      // Joints entre les dalles.
      c.strokeStyle = '#0d0d18'; c.lineWidth = 4;
      for (i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * d, 0); c.lineTo(i * d, n); c.stroke(); c.beginPath(); c.moveTo(0, i * d); c.lineTo(n, i * d); c.stroke(); }
    });
    texSol.wrapS = texSol.wrapT = 1000;
    return texSol;
  }
  // Cloisons : panneaux sombres (2 m × 2 m) couverts de motifs fluo ; le coin (0, 0) reste sombre (dessus).
  var texPan = null;
  function texturePanneau() {
    if (texPan) return texPan;
    texPan = A.toile(512, function (c, n) {
      var g = c.createLinearGradient(0, 0, 0, n);
      g.addColorStop(0, '#3a3470'); g.addColorStop(0.55, '#2b2a5a'); g.addColorStop(1, '#232248');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
      // Joints des panneaux (tous les 50 cm), petits rivets.
      c.fillStyle = 'rgba(10,10,30,0.7)';
      for (var i = 0; i < 4; i++) c.fillRect(i * n / 4, 0, 3, n);
      c.fillStyle = 'rgba(150,150,220,0.35)';
      for (i = 0; i < 4; i++) for (var j = 0; j < 8; j++) c.fillRect(i * n / 4 + 8, j * n / 8 + 10, 3, 3);
      // Motifs peints à la peinture fluo : zigzag, cercles, étoiles, flèches, gouttes.
      var b = n * 0.5;   // la cloison fait 1,05 m : la moitié basse de la toile (v de 0 à 0,525) se voit surtout
      tube(c, FLUO[1], 6, function (q) { q.moveTo(n * 0.04, b + n * 0.22); for (var k = 0; k < 7; k++) q.lineTo(n * (0.1 + k * 0.06), b + n * (k % 2 ? 0.12 : 0.24)); });
      tube(c, FLUO[0], 6, function (q) { q.arc(n * 0.66, b + n * 0.2, n * 0.08, 0, PI * 2); q.moveTo(n * 0.66 + n * 0.035, b + n * 0.2); q.arc(n * 0.66, b + n * 0.2, n * 0.035, 0, PI * 2); });
      tube(c, FLUO[2], 5, function (q) { etoile(q, n * 0.86, b + n * 0.34, n * 0.06, 5); });
      tube(c, FLUO[3], 5, function (q) { for (var k = 0; k < 3; k++) { var x = n * (0.47 + k * 0.05); q.moveTo(x, b + n * 0.3); q.lineTo(x + n * 0.04, b + n * 0.36); q.lineTo(x, b + n * 0.42); } });
      tube(c, FLUO[4], 5, function (q) { q.moveTo(n * 0.06, b + n * 0.4); q.bezierCurveTo(n * 0.16, b + n * 0.3, n * 0.24, b + n * 0.48, n * 0.36, b + n * 0.38); });
      tube(c, FLUO[5], 5, function (q) { q.moveTo(n * 0.3, b + n * 0.05); q.lineTo(n * 0.38, b + n * 0.13); q.lineTo(n * 0.46, b + n * 0.05); q.closePath(); });
      for (i = 0; i < 26; i++) { c.fillStyle = FLUO[i % FLUO.length]; c.beginPath(); c.arc(hash(i * 7 + 3) * n, b + hash(i * 5 + 1) * n * 0.48, 2 + hash(i) * 4, 0, PI * 2); c.fill(); }
      // Bande lumineuse en haut de la cloison (sous le néon) et coin sombre pour le dessus.
      c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, b - 8, n, 8);
      c.fillStyle = '#15142c'; c.fillRect(0, 0, 10, 10);
    });
    texPan.wrapS = texPan.wrapT = 1000;
    return texPan;
  }
  // Fresques de l'enceinte et des murs de la salle (4 m × 2 m) : grandes formes fluo, sans texte.
  var texFresque = null;
  function textureFresque() {
    if (texFresque) return texFresque;
    texFresque = A.toile(512, function (c, n) {
      c.fillStyle = '#17152e'; c.fillRect(0, 0, n, n);
      var h = n / 2;
      // Deux rangées de dessins (la toile est carrée : 4 m de large, 2 m par rangée).
      for (var r = 0; r < 2; r++) {
        var y0 = r * h;
        tube(c, FLUO[(r * 3) % 6], 7, function (q) { q.arc(n * 0.16, y0 + h * 0.5, h * 0.3, 0, PI * 2); });
        tube(c, FLUO[(r * 3 + 1) % 6], 6, function (q) { q.ellipse(n * 0.16, y0 + h * 0.5, h * 0.5, h * 0.12, -0.4, 0, PI * 2); });
        tube(c, FLUO[(r * 3 + 2) % 6], 7, function (q) { q.moveTo(n * 0.42, y0 + h * 0.12); q.lineTo(n * 0.36, y0 + h * 0.52); q.lineTo(n * 0.46, y0 + h * 0.5); q.lineTo(n * 0.4, y0 + h * 0.9); });
        tube(c, FLUO[(r * 3 + 3) % 6], 6, function (q) { etoile(q, n * 0.62, y0 + h * 0.45, h * 0.26, 4); });
        tube(c, FLUO[(r * 3 + 4) % 6], 6, function (q) { for (var a = 0; a < 26; a++) { var rr = h * 0.02 + a * h * 0.013, ang = a * 0.55; var x = n * 0.85 + Math.cos(ang) * rr, y = y0 + h * 0.5 + Math.sin(ang) * rr; if (a) q.lineTo(x, y); else q.moveTo(x, y); } });
        for (var i = 0; i < 18; i++) { c.fillStyle = FLUO[(i + r) % 6]; c.beginPath(); c.arc(hash(i * 9 + r) * n, y0 + hash(i * 3 + r * 7) * h, 2 + hash(i + r) * 5, 0, PI * 2); c.fill(); }
      }
      c.fillStyle = '#0c0b1a'; c.fillRect(0, 0, 10, 10);
    });
    texFresque.wrapS = texFresque.wrapT = 1000;
    return texFresque;
  }
  // Dégradé le long d'un plan (de 1 à 0) : ligne de visée, faisceaux.
  var texLong = null;
  function textureLongue() {
    if (texLong) return texLong;
    texLong = A.toile(64, function (c, n) {
      for (var y = 0; y < n; y++) {
        var f = y / (n - 1);
        for (var x = 0; x < n; x++) {
          var bord = 1 - Math.abs(x / (n - 1) * 2 - 1);
          var a = Math.pow(f, 1.4) * Math.pow(bord, 0.8);
          c.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')'; c.fillRect(x, y, 1, 1);
        }
      }
    });
    return texLong;
  }
  D.textureLongue = textureLongue;
  // Coeur d'un rayon : brillant au milieu, doux sur les bords (le long : uniforme).
  var texRayon = null;
  D.textureRayon = function () {
    if (texRayon) return texRayon;
    texRayon = A.toile(64, function (c, n) {
      var g = c.createLinearGradient(0, 0, n, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.35, 'rgba(255,255,255,0.5)'); g.addColorStop(0.5, 'rgba(255,255,255,1)');
      g.addColorStop(0.65, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
    });
    return texRayon;
  };

  // Uv d'une boîte à l'échelle d'une toile de « taille » mètres ; le dessus et le dessous prennent le coin sombre.
  function uvBoite(geo, l, h, p, taille, du) {
    var u = geo.attributes.uv;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4), su, sv;
      if (face === 2 || face === 3) { u.setXY(i, 0.005, 0.995); continue; }
      su = face < 2 ? p / taille : l / taille; sv = h / taille;
      u.setXY(i, (du || 0) + u.getX(i) * su, u.getY(i) * sv);
    }
    return geo;
  }

  // --- Joueur ----------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      bassin: cyl(0.17, 0.15, 0.2, 14),
      torse: cyl(0.2, 0.17, 0.5, 14),
      gilet: cyl(0.232, 0.212, 0.4, 16),
      giletBord: cyl(0.236, 0.236, 0.035, 16, true),
      epaule: new T3.SphereGeometry(0.085, 12, 8, 0, PI * 2, 0, PI / 2),
      capteur: cyl(0.068, 0.068, 0.03, 16),
      col: cyl(0.1, 0.12, 0.1, 12),
      casque: new T3.SphereGeometry(0.172, 18, 14),
      casqueBande: new T3.TorusGeometry(0.175, 0.018, 6, 20, PI),
      visiere: new T3.SphereGeometry(0.182, 18, 8, PI / 2 - 0.95, 1.9, 1.08, 0.72),
      visiereBord: new T3.TorusGeometry(0.183 * Math.sin(1.08) + 0.004, 0.011, 5, 20, 1.9),
      bras: cyl(0.06, 0.054, 0.48, 10),
      gant: new T3.SphereGeometry(0.066, 10, 8),
      jambe: cyl(0.085, 0.07, 0.56, 10),
      chaussure: boite(0.13, 0.1, 0.26),
      semelle: boite(0.14, 0.028, 0.27),
      pCorps: new T3.SphereGeometry(0.11, 16, 12),
      pCanon: cyl(0.044, 0.056, 0.2, 14),
      pBague: new T3.TorusGeometry(0.052, 0.016, 6, 16),
      pBout: new T3.SphereGeometry(0.036, 10, 8),
      pCrosse: boite(0.05, 0.13, 0.06),
      pAileron: boite(0.022, 0.06, 0.13),
      etoile: new T3.IcosahedronGeometry(0.05, 0),
    };
  }
  var ECHELLE = 1.05;
  D.ECHELLE = ECHELLE;
  var matCombi = null, matCasque = null, matVisiere = null;
  D.joueur = function () {
    if (!formes) fabriquer();
    if (!matCombi) {
      matCombi = A.matiere(0xffffff, { vertexColors: true, bord: 0.55, teinteBord: 0x9fb0ff });
      matCasque = A.matiere(0xeef1ff, { bord: 0.6, teinteBord: 0xc8d4ff });
      matVisiere = new T3.MeshBasicMaterial({ color: 0x0b0e22 });
    }
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.75; corps.position.y = -0.75;
    // Matières propres au joueur : néons de sa couleur, pistolet de jouet (couleur vive éclaircie).
    var neon = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var jouet = A.matiere(0x9fc4ff, { bord: 0.6, teinteBord: 0xffffff });
    var COMBI = 0x34395a, GILET = 0x4a5070, SOMBRE = 0x1d2036;
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(A.fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? 0xffffff : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Tronc, gilet et ses capteurs lumineux (poitrine, dos, épaules, bord du gilet).
    piece(corps, matCombi, [[formes.bassin, M(0, 0.66, 0), COMBI]], true);
    var torse = new T3.Group(); torse.position.y = 0.72; corps.add(torse);
    piece(torse, matCombi, [[formes.torse, M(0, 0.25, 0), COMBI], [formes.gilet, M(0, 0.29, 0, 0, 0, 0, 1, 1, 0.92), GILET], [formes.col, M(0, 0.53, 0), SOMBRE]], true);
    piece(torse, neon, [
      [formes.capteur, M(0, 0.33, 0.205, PI / 2, 0, 0)], [formes.capteur, M(0, 0.33, -0.205, PI / 2, 0, 0, 0.8, 1, 0.8)],
      [formes.epaule, M(-0.2, 0.47, 0, 0, 0, 0.35)], [formes.epaule, M(0.2, 0.47, 0, 0, 0, -0.35)],
      [formes.giletBord, M(0, 0.1, 0, 0, 0, 0, 1, 1, 0.92)], [formes.giletBord, M(0, 0.47, 0, 0, 0, 0, 0.93, 1, 0.86)],
    ]);
    // Tête : casque clair, bande lumineuse, visière sombre bordée de néon (aucun visage).
    var tete = new T3.Group(); tete.position.y = 0.6; torse.add(tete);
    piece(tete, matCasque, [[formes.casque, M(0, 0.1, 0)]], true);
    piece(tete, matVisiere, [[formes.visiere, M(0, 0.1, 0)]]);
    piece(tete, neon, [[formes.casqueBande, M(0, 0.1, 0, 0, PI / 2, 0)], [formes.visiereBord, M(0, 0.1 + 0.183 * Math.cos(1.08), 0, PI / 2, 0, PI / 2 - 0.95)], [formes.visiereBord, M(0, 0.1 + 0.183 * Math.cos(1.8), 0, PI / 2, 0, PI / 2 - 0.95)]]);
    // Bras tendus vers le pistolet, tenu à deux mains devant la poitrine.
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.45, 0.02); torse.add(m);
      piece(m, matCombi, [[formes.bras, M(0, -0.24, 0), COMBI], [formes.gant, M(0, -0.5, 0), SOMBRE]], true);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.62, 0); corps.add(m);
      piece(m, matCombi, [[formes.jambe, M(0, -0.28, 0), COMBI], [formes.chaussure, M(0, -0.57, 0.04), 0xdfe3f0]], true);
      piece(m, neon, [[formes.semelle, M(0, -0.615, 0.04)]]);
      return m;
    }
    var brasG = bras(-0.24), brasD = bras(0.24), jambeG = jambe(-0.1), jambeD = jambe(0.1);
    // Pistolet rond de jeu : corps en boule, canon court, bague et bout lumineux, petit aileron.
    var arme = new T3.Group(); arme.position.set(0.02, 0.3, 0.36); torse.add(arme);
    piece(arme, jouet, [[formes.pCorps, M(0, 0, 0, 0, 0, 0, 0.95, 0.85, 1.2)], [formes.pCanon, M(0, 0.01, 0.17, PI / 2, 0, 0)], [formes.pCrosse, M(0, -0.1, -0.03, -0.25, 0, 0), 0x6a7090]], true);
    piece(arme, neon, [[formes.pBague, M(0, 0.01, 0.255)], [formes.pAileron, M(0, 0.1, -0.01)]]);
    var bout = maille(formes.pBout, new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 }), 0, 0.01, 0.285);
    arme.add(bout);
    // Étoiles quand on vient d'être touché.
    var etoiles = new T3.Group(); etoiles.position.y = 2.15;
    var matEtoile = new T3.MeshBasicMaterial({ color: 0xfff3a8 });
    for (var s = 0; s < 4; s++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(s * PI / 2) * 0.26, 0, Math.sin(s * PI / 2) * 0.26));
    etoiles.visible = false; g.add(etoiles);
    // Colonne de lumière quand on sort de la manche.
    var geoC = D.degradeVertical(cyl(0.42, 0.5, 2.6, 18, true), 2.6); geoC.translate(0, 1.3, 0);
    var colonne = maille(geoC, additif(0xffffff, { vertexColors: true, opacity: 0, side: T3.DoubleSide }));
    colonne.visible = false; g.add(colonne);
    // Ligne de visée au sol (seulement pour le joueur) : où part le rayon.
    var visee = maille(new T3.PlaneGeometry(0.2, 2.8), additif(0xffffff, { map: textureLongue(), opacity: 0.5 }), 0, 0.035, 1.75);
    visee.rotation.x = -PI / 2; visee.visible = false; dir.add(visee);
    // Ombre ronde (appareil sans ombres portées), anneau et halo à la couleur du joueur.
    var ombre = maille(new T3.CircleGeometry(0.34, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.42, 0.52, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.016, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.9, 1.9), additif(0x3d8bff, { map: A.halo(), opacity: 0.4 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD, arme: arme, bout: bout,
      neon: neon, jouet: jouet, etoiles: etoiles, colonne: colonne, visee: visee, ombre: ombre, anneau: anneau, lueur: lueur,
      phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, couleur: -1, eteint: -1, recul: 0, sortie: -1, prete: false };
  };
  // Couleur de la place ; eteint : gilet éteint (joueur touché).
  D.habiller = function (p, couleur, eteint) {
    var cle = eteint ? 1 : 0;
    if (p.couleur === couleur && p.eteint === cle) return;
    p.couleur = couleur; p.eteint = cle;
    var c = eteint ? A.melange(couleur, 0x4a4e60, 0.8) : couleur;
    p.neon.color.setHex(c); p.lueur.material.color.setHex(c);
    p.jouet.color.setHex(A.melange(couleur, 0xffffff, eteint ? 0.6 : 0.38));
    p.colonne.material.color.setHex(couleur);
  };

  // --- Formes communes --------------------------------------------------------------------------------
  // Teinte de 1 (pied) à 0 (sommet) ; inverse : de 1 (sommet) à 0 (pied). La forme est centrée sur y = 0.
  function degradeVertical(geo, haut, inverse) {
    var p = geo.attributes.position, col = [];
    for (var i = 0; i < p.count; i++) { var f = Math.max(0, Math.min(1, p.getY(i) / haut + 0.5)); var v = Math.pow(inverse ? f : 1 - f, 1.6); col.push(v, v, v); }
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    return geo;
  }
  D.degradeVertical = degradeVertical;

  // --- Arène d'une manche -----------------------------------------------------------------------------
  // Les cloisons viennent de la grille de la simulation (cases de 50 cm) : on réunit les cases en rectangles
  // qui ne se chevauchent pas (aucun reflet qui scintille), puis chaque rectangle devient une cloison, un
  // bloc (au moins 3 × 3 cases) ou un pilier (case seule).
  var HC = 1.05, HB = 1.25, HP = 1.35;          // hauteurs : cloison, bloc, pilier (sous les épaules : on voit les joueurs dessinés derrière)
  D.HAUTEUR = HC;
  function rectangles(G) {
    var NF = G.NF, mur = G.mur, pris = new Uint8Array(NF * NF), r = [], x, y, w, h, i;
    function libre(fx, fy) { return fx > 0 && fy > 0 && fx < NF - 1 && fy < NF - 1 && mur[fy * NF + fx] === 1 && !pris[fy * NF + fx]; }
    for (y = 1; y < NF - 1; y++) for (x = 1; x < NF - 1; x++) {
      if (!libre(x, y)) continue;
      for (w = 1; libre(x + w, y); w++);
      for (h = 1; ; h++) { var ok = true; for (i = 0; i < w; i++) if (!libre(x + i, y + h)) { ok = false; break; } if (!ok) break; }
      for (var yy = y; yy < y + h; yy++) for (i = 0; i < w; i++) pris[yy * NF + x + i] = 1;
      var seul = w === 1 && h === 1;
      if (seul) for (var dy = -1; dy <= 1 && seul; dy++) for (var dx = -1; dx <= 1; dx++) if ((dx || dy) && mur[(y + dy) * NF + x + dx]) { seul = false; break; }
      r.push({ fx: x, fy: y, w: w, h: h, genre: seul ? 'pilier' : w >= 3 && h >= 3 ? 'bloc' : 'cloison' });
    }
    return r;
  }
  var matPan = null, matSol = null;
  D.arene = function (ca, N) {
    var nom = O.CARTES[ca], P = D.palette(nom), G = O.grilleDe(ca, N), g = new T3.Group();
    var demi = N + 0.25;                                   // l'anneau de cases du bord est la face intérieure de l'enceinte (±(N − 0,25)) ; le sol passe dessous
    if (!matPan) {
      matPan = D.brumer(A.matiere(0xffffff, { map: texturePanneau(), emissive: 0xffffff, emissiveMap: texturePanneau(), emissiveIntensity: 0.55, bord: 0.25, teinteBord: 0xb9b0ff }), 'mur');
      matSol = D.brumer(new T3.MeshLambertMaterial({ map: textureSol(), color: 0xc8c4e8, emissive: 0xffffff, emissiveMap: textureSol(), emissiveIntensity: 0.35 }), 'sol');
    }
    // Sol (la toile fait 4 m).
    var geoSol = new T3.PlaneGeometry(2 * demi, 2 * demi), uv = geoSol.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * demi / 2, uv.getY(i) * demi / 2);
    var sol = maille(geoSol, matSol); sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    // Cloisons, blocs, piliers.
    var mat = [], lum = [], reflets = [], k = 0;
    rectangles(G).forEach(function (r) {
      var x0 = (r.fx - 2 * N) * 0.5 - 0.25, z0 = (r.fy - 2 * N) * 0.5 - 0.25, lx = r.w * 0.5, lz = r.h * 0.5, cx = x0 + lx / 2, cz = z0 + lz / 2;
      var du = hash(r.fx * 31 + r.fy * 7 + ca) * 4;
      if (r.genre === 'pilier') {
        mat.push([cyl(0.25, 0.27, HP, 16), M(cx, HP / 2, cz), 0xb8b2ff]);
        lum.push([cyl(0.275, 0.275, 0.06, 16), M(cx, HP - 0.05, cz), P[0]]);
        lum.push([cyl(0.278, 0.278, 0.05, 16), M(cx, 0.55, cz), P[1]]);
        lum.push([cyl(0.29, 0.29, 0.03, 16), M(cx, 0.015, cz), P[1]]);
        lum.push([new T3.IcosahedronGeometry(0.13, 0), M(cx, HP + 0.12, cz, 0.4, 0.3, 0), P[0]]);
      } else {
        var H = r.genre === 'bloc' ? HB : HC;
        mat.push([uvBoite(boite(lx, H, lz), lx, H, lz, 2, du), M(cx, H / 2, cz), 0xffffff]);
        if (r.genre === 'bloc') {
          // Couronne lumineuse sur les quatre bords du dessus, et un losange au milieu (vu d'en haut).
          lum.push([boite(lx + 0.03, 0.05, 0.06), M(cx, H + 0.02, z0), P[0]], [boite(lx + 0.03, 0.05, 0.06), M(cx, H + 0.02, z0 + lz), P[0]]);
          lum.push([boite(0.06, 0.05, lz + 0.03), M(x0, H + 0.02, cz), P[0]], [boite(0.06, 0.05, lz + 0.03), M(x0 + lx, H + 0.02, cz), P[0]]);
          lum.push([boite(lx * 0.42, 0.03, lz * 0.42), M(cx, H + 0.01, cz, 0, PI / 4, 0), P[1]]);
        } else lum.push([boite(lx + 0.02, 0.05, lz + 0.02), M(cx, H + 0.025, cz), P[0]]);
        lum.push([boite(lx + 0.05, 0.035, lz + 0.05), M(cx, 0.018, cz), P[1]]);
      }
      reflets.push([cx, cz, lx + 1.3, lz + 1.3, k++ % 2 ? P[1] : P[0]]);
    });
    var solide = maille(A.fusion(mat, { uv: true }), matPan);
    solide.castShadow = A.qualite > 1; solide.receiveShadow = true; g.add(solide);
    g.add(maille(A.fusion(lum), D.brumer(new T3.MeshBasicMaterial({ vertexColors: true }), 'lum')));
    // Reflets des néons sur le sol : taches de lumière couchées.
    var lr = reflets.map(function (r) { return [new T3.PlaneGeometry(1, 1), M(r[0], 0.01, r[1], -PI / 2, 0, 0, r[2], r[3], 1), A.melange(0x000000, r[4], 0.16)]; });
    var mr = maille(A.fusion(lr, { uv: true }), D.brumer(additif(0xffffff, { map: A.halo(), vertexColors: true }), 'lum'));
    mr.renderOrder = 1; g.add(mr);
    g.visible = false;
    return { groupe: g, P: P, N: N, ca: ca };
  };

  // --- La salle autour : enceinte, galeries, murs, projecteurs (une par taille d'arène) ----------------
  D.salle = function (N) {
    var g = new T3.Group(), E = N - 0.25, mat = [], lum = [], i, s;   // E : face intérieure de l'enceinte (bord des cases de cloison du pourtour)
    var matF = A.matiere(0xffffff, { map: textureFresque(), emissive: 0xffffff, emissiveMap: textureFresque(), emissiveIntensity: 0.7, bord: 0.2 });
    // Enceinte de l'arène : mur de 2 m peint de fresques côté intérieur, néon en haut et au pied, piliers d'angle.
    var HE = 2.0, ep = 0.45, L = 2 * E + 2 * ep;
    [[0, -E - ep / 2, L, ep, 0], [0, E + ep / 2, L, ep, 1], [-E - ep / 2, 0, ep, L, 2], [E + ep / 2, 0, ep, L, 3]].forEach(function (p) {
      mat.push([uvBoite(boite(p[2], HE, p[3]), p[2], HE, p[3], 4, p[4] * 1.3), M(p[0], HE / 2, p[1]), 0xffffff]);
      var lx = p[2] > p[3] ? p[2] : 0.06, lz = p[2] > p[3] ? 0.06 : p[3];
      var ix = p[0] ? p[0] - Math.sign(p[0]) * ep / 2 : 0, iz = p[1] ? p[1] - Math.sign(p[1]) * ep / 2 : 0;
      lum.push([boite(lx, 0.06, lz), M(ix, HE - 0.08, iz), 0xb05bff]);
      lum.push([boite(lx, 0.04, lz), M(ix, 0.03, iz), 0x2ef2ff]);
      lum.push([boite(p[2] + 0.02, 0.05, p[3] + 0.02), M(p[0], HE + 0.025, p[1]), 0xff3bd4]);
    });
    for (i = 0; i < 4; i++) {
      var cx = (i & 1 ? 1 : -1) * (E + ep / 2), cz = (i & 2 ? 1 : -1) * (E + ep / 2);
      mat.push([cyl(0.42, 0.46, HE + 0.5, 16), M(cx, (HE + 0.5) / 2, cz), 0x8a86c8]);
      lum.push([cyl(0.47, 0.47, 0.07, 16), M(cx, HE + 0.4, cz), 0x2ef2ff], [cyl(0.47, 0.47, 0.07, 16), M(cx, 1.0, cz), 0xff3bd4]);
    }
    var enceinte = maille(A.fusion(mat, { uv: true }), matF);
    enceinte.receiveShadow = true; g.add(enceinte);
    // Sol de la salle (béton sombre) et lignes lumineuses autour de l'enceinte.
    var sol = maille(new T3.PlaneGeometry(90, 90), new T3.MeshLambertMaterial({ color: 0x15142a }), 0, -0.02, 0);
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    for (s = 0; s < 4; s++) {
      var a = s * PI / 2, r = E + 1.6;
      lum.push([boite(2 * r, 0.02, 0.06), M(Math.sin(a) * r, 0.005, Math.cos(a) * r, 0, a, 0), 0x6a5bff]);
    }
    // Galeries surélevées sur les quatre côtés, rambarde lumineuse, spectateurs.
    var G0 = E + 3.2, larg = 3.0, Lg = 2 * E + 2, places = [], galeries = [];
    for (s = 0; s < 4; s++) {
      var an = s * PI / 2, ux = Math.sin(an), uz = Math.cos(an);
      var gx = ux * (G0 + larg / 2), gz = uz * (G0 + larg / 2);
      galeries.push([boite(Lg, 1.0, larg), M(gx, 0.5, gz, 0, an, 0), 0x2a2850]);
      galeries.push([boite(Lg, 0.08, 0.08), M(ux * G0, 1.95, uz * G0, 0, an, 0), 0x55507a]);
      for (i = 0; i < 9; i++) galeries.push([cyl(0.03, 0.03, 0.95, 6), M(ux * G0 + Math.cos(an) * (-Lg / 2 + i * Lg / 8), 1.48, uz * G0 - Math.sin(an) * (-Lg / 2 + i * Lg / 8)), 0x55507a]);
      lum.push([boite(Lg, 0.035, 0.035), M(ux * (G0 - 0.02), 1.99, uz * (G0 - 0.02), 0, an, 0), 0x2ef2ff]);
      lum.push([boite(Lg, 0.05, 0.05), M(ux * (G0 - 0.03), 1.0, uz * (G0 - 0.03), 0, an, 0), 0xb05bff]);
      for (i = 0; i < 12; i++) {
        var t = -Lg / 2 + 0.9 + i * (Lg - 1.8) / 11 + (hash(i * 7 + s) - 0.5) * 0.4, rang = hash(i * 13 + s * 5) > 0.5 ? 0.7 : 1.6;
        places.push({ x: ux * (G0 + rang) + Math.cos(an) * t, y: 1.0, z: uz * (G0 + rang) - Math.sin(an) * t, cap: an + PI, couleur: F.COULEURS[(i + s * 3) % 8], taille: 0.95 + hash(i + s * 11) * 0.15 });
      }
    }
    g.add(maille(A.fusion(galeries), A.matiere(0xffffff, { vertexColors: true, bord: 0.3 })));
    // Murs de la salle : grandes fresques, tubes de lumière noire.
    var W = G0 + larg + 1.2, HW = 7, mw = [];
    for (s = 0; s < 4; s++) {
      var b = s * PI / 2;
      mw.push([uvBoite(boite(2 * W + 2, HW, 0.4), 2 * W + 2, HW, 0.4, 4, s * 0.7), M(Math.sin(b) * (W + 0.2), HW / 2, Math.cos(b) * (W + 0.2), 0, b, 0), 0xffffff]);
      lum.push([boite(2 * W, 0.08, 0.08), M(Math.sin(b) * W, 4.6, Math.cos(b) * W, 0, b, 0), 0x8f5bff]);
      lum.push([boite(2 * W, 0.08, 0.08), M(Math.sin(b) * W, 2.6, Math.cos(b) * W, 0, b, 0), 0x8f5bff]);
    }
    g.add(maille(A.fusion(mw, { uv: true }), matF));
    g.add(maille(A.fusion(lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    // Spectateurs : corps sombre et casque clair (une forme), bracelet lumineux de couleur (l'autre forme).
    var corps = A.fusion([[cyl(0.17, 0.2, 0.62, 10), M(0, 0.31, 0), 0x2b2d48], [new T3.SphereGeometry(0.15, 12, 10), M(0, 0.78, 0), 0xdfe2f2], [new T3.SphereGeometry(0.155, 12, 6, PI / 2 - 0.8, 1.6, 1.1, 0.6), M(0, 0.78, 0), 0x101326]]);
    var habit = A.fusion([[cyl(0.205, 0.205, 0.07, 10, true), M(0, 0.48, 0), 0xffffff], [cyl(0.06, 0.06, 0.05, 8), M(0.22, 0.95, 0, 0, 0, 0.3), 0xffffff]]);
    var foule = A.foule(corps, habit, places, { matHabit: new T3.MeshBasicMaterial({ color: 0xffffff }), saut: 0.06, sautFort: 0.3 });
    g.add(foule.groupe);
    // Rampe de projecteurs au plafond et leurs faisceaux qui balaient doucement la salle.
    var Ht = 7.2, R = E + 2.2, rampe = [], faisceaux = [];
    for (s = 0; s < 4; s++) {
      var c2 = s * PI / 2;
      rampe.push([boite(2 * R, 0.25, 0.25), M(Math.sin(c2) * R, Ht, Math.cos(c2) * R, 0, c2, 0), 0x3a3a52]);
    }
    var COINS = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
    for (i = 0; i < 8; i++) {
      var ax = COINS[i][0] * R, az = COINS[i][1] * R;
      rampe.push([cyl(0.14, 0.18, 0.3, 10), M(ax, Ht - 0.3, az), 0x22222e]);
      faisceaux.push({ x: ax, y: Ht - 0.45, z: az, ph: hash(i * 5 + 1) * 6, v: 0.18 + hash(i * 3) * 0.2, c: [0x2ef2ff, 0xff3bd4, 0x8bff3a, 0xfff04a, 0xb05bff, 0xff7a2e, 0x2ef2ff, 0xff3bd4][i] });
    }
    g.add(maille(A.fusion(rampe), A.matiere(0xffffff, { vertexColors: true, bord: 0.2 })));
    // Cône couché le long de +z (de la lampe vers le sol), clair à la lampe : on l'oriente par lookAt.
    var geoF = degradeVertical(cyl(0.08, 1.1, 8, 14, true), 8, true); geoF.translate(0, -4, 0); geoF.rotateX(-PI / 2);
    var vise = new T3.Vector3();
    faisceaux.forEach(function (f) {
      var m = maille(geoF, additif(f.c, { vertexColors: true, opacity: 0.09, side: T3.DoubleSide }), f.x, f.y, f.z);
      m.renderOrder = 5; f.m = m; g.add(m);
    });
    return {
      groupe: g, foule: foule,
      maj: function (t) {
        faisceaux.forEach(function (f) {
          vise.set(Math.sin(t * f.v + f.ph) * E * 0.75, 0, Math.cos(t * f.v * 0.8 + f.ph * 1.7) * E * 0.75);
          f.m.lookAt(vise);
          f.m.material.opacity = 0.07 + 0.025 * Math.sin(t * 1.3 + f.ph);
        });
        foule.maj(t);
      },
    };
  };

  // --- Brume légère au ras du sol (points doux qui dérivent), assombrie comme le reste là où l'on ne voit pas.
  D.brume = function (n) {
    var pos = new Float32Array(n * 3), geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    var mat = D.brumer(new T3.PointsMaterial({ size: 2.2, map: A.halo(), transparent: true, depthWrite: false, opacity: 0.07, color: 0xb9a8ff }), 'air');
    var pts = new T3.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 4;
    var B = [];
    for (var i = 0; i < n; i++) B.push({ x: hash(i * 3 + 1), z: hash(i * 7 + 2), y: 0.15 + hash(i * 11) * 0.9, v: 0.04 + hash(i * 5) * 0.06, a: hash(i * 13) * PI * 2 });
    return {
      points: pts,
      maj: function (t, demi) {
        var p = geo.attributes.position;
        for (var i = 0; i < n; i++) {
          var b = B[i], x = ((b.x + Math.cos(b.a) * b.v * t * 0.1) % 1 + 1) % 1, z = ((b.z + Math.sin(b.a) * b.v * t * 0.1) % 1 + 1) % 1;
          p.setXYZ(i, (x * 2 - 1) * demi, b.y + Math.sin(t * 0.7 + i) * 0.08, (z * 2 - 1) * demi);
        }
        p.needsUpdate = true;
      },
    };
  };
})();
