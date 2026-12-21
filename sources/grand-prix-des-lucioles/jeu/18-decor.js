/*
 * 18-decor (Grand Prix des Lucioles) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - bolide()      : un petit bolide à la couleur de son équipe (capsule de bouteille, coque de noix ou petite
 *                    voiture de bois) et son pilote, un insecte casqué aux gros yeux ; phares et leur faisceau,
 *                    étoiles de la culbute, traînée du turbo, ombre, anneau au sol (blanc pour le joueur) ;
 *  - circuit(ca)   : la piste et le jardin autour, la nuit : sable clair entre deux bordures rayées, murets de
 *                    cailloux, ligne d'arrivée en damier sous une guirlande de lucioles, lucioles géantes qui
 *                    éclairent la piste, puis le décor du thème (herbe géante, cailloux, champignons qui
 *                    luisent, mare, racines, pots de fleurs, feuilles mortes, potager) ;
 *  - obstacles(P)  : dalles turbo, brindilles, cailloux, flaques, gouttes de rosée et leur brin d'herbe.
 * Repère : 1 = un mètre ; x vers la droite, z vers le bas de l'écran (le y de la simulation), y vers le haut ;
 * le sol est à y = 0. Aucune lettre ni aucun chiffre dessinés.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI, K = 1 / 1000;
  var D = F.decor = {};
  var hash = F.hash;
  var HL = O.HL * K;                                   // demi-largeur de la piste (m)
  var ECHELLE = 1.2;                                   // taille des bolides et de leurs pilotes
  D.ECHELLE = ECHELLE;
  // Plongée la plus faible des caméras (téléphone couché) : une forme haute ne doit jamais cacher la piste.
  var TAN_EL = Math.tan(46 * PI / 180);

  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  // --- Couleurs et fusion rapides ---------------------------------------------------------------------
  // Un circuit réunit 120 000 à 200 000 sommets : avec A.melange et A.fusion de l'enveloppe, le bâtir prenait
  // 0,5 à 0,9 s (première entrée dans une partie figée 2,5 s). Les deux fonctions ci-dessous donnent EXACTEMENT
  // le même résultat (mêmes calculs dans le même ordre que Three.js r187, vérifié octet par octet sur les 8
  // circuits), mais : les teintes déjà converties sont gardées (une conversion coûte trois puissances), le retour
  // en teinte se fait sans passer par un objet Color, et la fusion écrit directement dans des tableaux typés au
  // lieu de cloner chaque forme.
  var cMel = new T3.Color(), linCache = new Map();
  function lineaire(h) {                           // teinte (sRGB) → composantes de travail, comme Color.setHex
    var c = linCache.get(h);
    if (!c) { cMel.setHex(h); c = [cMel.r, cMel.g, cMel.b]; linCache.set(h, c); }
    return c;
  }
  // Une composante de travail → 0..255, comme Color.getHex (conversion vers le sRGB puis arrondi borné).
  function octetCalcule(r) {
    var x = (r < 0.0031308 ? r * 12.92 : 1.055 * Math.pow(r, 0.41666) - 0.055) * 255;
    return Math.round(Math.max(0, Math.min(255, x)));
  }
  // De 0 à 1, c'est un escalier de 256 marches : le bord de chaque marche est cherché une fois (dichotomie
  // poussée jusqu'à deux nombres voisins, donc exacte) ; DEPART donne la marche au début de chacune des 4 096
  // cases de 0 à 1 (une case ne franchit jamais plus d'une marche). Quatre fois plus rapide, même résultat
  // (vérifié sur 30 millions de valeurs et au ras de chaque bord).
  var MARCHES = new Float64Array(257), DEPART = new Uint8Array(4097);
  (function () {
    for (var k = 1; k < 256; k++) {
      var lo = 0, hi = 1;
      for (;;) { var m = (lo + hi) / 2; if (m <= lo || m >= hi) break; if (octetCalcule(m) >= k) hi = m; else lo = m; }
      MARCHES[k] = hi;
    }
    MARCHES[256] = Infinity;
    for (var i = 0; i <= 4096; i++) DEPART[i] = octetCalcule(i / 4096);
  })();
  function octet(r) {
    if (!(r >= 0 && r <= 1)) return octetCalcule(r);
    var o = DEPART[(r * 4096) | 0];
    while (MARCHES[o + 1] <= r) o++;
    return o;
  }
  // Même calcul que A.melange : setHex(a).lerp(setHex(b), f borné).getHex().
  function mel(a, b, f) {
    f = f < 0 ? 0 : f > 1 ? 1 : f;
    var p = lineaire(a), q = lineaire(b);
    return octet(p[0] + (q[0] - p[0]) * f) * 65536 + octet(p[1] + (q[1] - p[1]) * f) * 256 + octet(p[2] + (q[2] - p[2]) * f);
  }
  D.mel = mel;
  var matNormale = new T3.Object3D().normalMatrix;      // une Matrix3 (le Three.js réduit n'exporte pas la classe)
  // Fusion par morceaux : même résultat que A.fusion(liste, o) de l'enveloppe ; avancer(limite) travaille jusqu'à l'heure
  // limite (performance.now()), puis rend la main ; geo() rend la forme une fois tout écrit.
  function Fusion(liste, o) {
    var avecUv = !!(o && o.uv), nv = 0, ni = 0, i;
    for (i = 0; i < liste.length; i++) { var g0 = liste[i][0], n0 = g0.attributes.position.count; nv += n0; ni += g0.index ? g0.index.count : n0; }
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = avecUv ? new Float32Array(nv * 2) : null;
    var idx = nv - 1 >= 65535 ? new Uint32Array(ni) : new Uint16Array(ni);      // comme setIndex d'un tableau
    var a = 0, v = 0, q = 0, geo = null;
    function forme(x) {
      var g = x[0], m = x[1], t = x[2], P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv;
      var ix = g.index, cnt = g.attributes.position.count, fn = typeof t === 'function', c = fn ? null : lineaire(t === undefined ? 0xffffff : t);
      var e = null, ne = null, j, k;
      if (m) { e = m.elements; matNormale.getNormalMatrix(m); ne = matNormale.elements; }
      for (j = 0; j < cnt; j++) {
        var o3 = (v + j) * 3, j3 = j * 3, px = P[j3], py = P[j3 + 1], pz = P[j3 + 2], nx = N[j3], ny = N[j3 + 1], nz = N[j3 + 2];
        if (m) {
          // Vector3.applyMatrix4, puis applyMatrix3 de la matrice normale et normalize (BufferGeometry.applyMatrix4).
          var w = 1 / (e[3] * px + e[7] * py + e[11] * pz + e[15]);
          pos[o3] = (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w;
          pos[o3 + 1] = (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w;
          pos[o3 + 2] = (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w;
          var NX = ne[0] * nx + ne[3] * ny + ne[6] * nz, NY = ne[1] * nx + ne[4] * ny + ne[7] * nz, NZ = ne[2] * nx + ne[5] * ny + ne[8] * nz;
          var inv = 1 / (Math.sqrt(NX * NX + NY * NY + NZ * NZ) || 1);
          nor[o3] = NX * inv; nor[o3 + 1] = NY * inv; nor[o3 + 2] = NZ * inv;
        } else { pos[o3] = px; pos[o3 + 1] = py; pos[o3 + 2] = pz; nor[o3] = nx; nor[o3 + 1] = ny; nor[o3 + 2] = nz; }
        if (fn) c = lineaire(t(pos[o3], pos[o3 + 1], pos[o3 + 2], nor[o3], nor[o3 + 1], nor[o3 + 2]));
        col[o3] = c[0]; col[o3 + 1] = c[1]; col[o3 + 2] = c[2];
        if (avecUv) { uv[(v + j) * 2] = U ? U.getX(j) : 0; uv[(v + j) * 2 + 1] = U ? U.getY(j) : 0; }
      }
      if (ix) { var I = ix.array; for (k = 0; k < ix.count; k++) idx[q++] = I[k] + v; }
      else for (k = 0; k < cnt; k++) idx[q++] = k + v;
      v += cnt;
    }
    return {
      avancer: function (limite) {
        while (a < liste.length) {
          forme(liste[a++]);
          if ((a & 15) === 0 && performance.now() >= limite) return false;
        }
        return true;
      },
      geo: function () {
        if (geo) return geo;
        this.avancer(Infinity);
        geo = new T3.BufferGeometry();
        geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
        geo.setAttribute('normal', new T3.BufferAttribute(nor, 3));
        geo.setAttribute('color', new T3.BufferAttribute(col, 3));
        if (avecUv) geo.setAttribute('uv', new T3.BufferAttribute(uv, 2));
        geo.setIndex(new T3.BufferAttribute(idx, 1));
        return geo;
      },
    };
  }
  function fusion(liste, o) { return Fusion(liste, o).geo(); }
  D.Fusion = Fusion; D.fusion = fusion;
  // Cylindre d'axe vertical qui va du point p au point q (matrice), rayon r.
  function entre(p, q, r) {
    var dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
    var vx = dx / l, vy = dy / l, vz = dz / l, a = Math.acos(borne(vy, -1, 1)), b = Math.atan2(vz, -vx);
    return M((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2, 0, b, a, r, l, r);
  }

  // --- Formes de base (partagées) ---------------------------------------------------------------------
  var Fo = null;
  function formes() {
    if (Fo) return Fo;
    var brin = new T3.ConeGeometry(1, 1, 3); brin.translate(0, 0.5, 0);
    var cone = new T3.ConeGeometry(1, 1, 8); cone.translate(0, 0.5, 0);
    var disque = new T3.CircleGeometry(1, 28); disque.rotateX(-PI / 2);
    var plan = new T3.PlaneGeometry(1, 1); plan.rotateX(-PI / 2);
    var tore = new T3.TorusGeometry(1, 0.12, 6, 28); tore.rotateX(PI / 2);
    Fo = {
      brin: brin, cone: cone, disque: disque, plan: plan, tore: tore,
      cail: new T3.IcosahedronGeometry(1, 1), cail0: new T3.IcosahedronGeometry(1, 0),
      sph: new T3.SphereGeometry(1, 10, 7), sphB: new T3.SphereGeometry(1, 8, 5), sphF: new T3.SphereGeometry(1, 16, 10),
      demi: new T3.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2),
      cyl: new T3.CylinderGeometry(1, 1, 1, 10), cyl6: new T3.CylinderGeometry(1, 1, 1, 6),
      boite: new T3.BoxGeometry(1, 1, 1),
    };
    return Fo;
  }

  // --- Textures peintes par le code ----------------------------------------------------------------------
  var tex = {};
  // Sable tassé de la piste (4 m par image) : grains clairs et sombres, quelques petits cailloux.
  function textureSable() {
    if (tex.sable) return tex.sable;
    tex.sable = A.toile(256, function (c, n) {
      c.fillStyle = '#c9b48c'; c.fillRect(0, 0, n, n);
      for (var i = 0; i < 2600; i++) {
        var x = hash(i * 3 + 1) * n, y = hash(i * 7 + 2) * n, l = hash(i * 11 + 5);
        c.fillStyle = l > 0.55 ? 'rgba(250,236,200,' + (0.25 + l * 0.35).toFixed(2) + ')' : 'rgba(110,88,58,' + (0.18 + l * 0.4).toFixed(2) + ')';
        c.fillRect(x, y, l > 0.97 ? 3 : 1.5, l > 0.97 ? 3 : 1.5);
      }
      for (var k = 0; k < 9; k++) {
        var px = hash(k * 31 + 9) * n, py = hash(k * 17 + 4) * n, r = 3 + hash(k) * 4;
        c.fillStyle = 'rgba(90,76,60,0.55)'; c.beginPath(); c.ellipse(px + 1, py + 1.5, r, r * 0.8, 0, 0, PI * 2); c.fill();
        c.fillStyle = 'rgba(228,214,188,0.9)'; c.beginPath(); c.ellipse(px, py, r, r * 0.8, 0, 0, PI * 2); c.fill();
      }
    });
    tex.sable.wrapS = tex.sable.wrapT = 1000;
    return tex.sable;
  }
  // Sol du jardin (6 m par image) : mousse et terre en taches, petits brins.
  function textureSol() {
    if (tex.sol) return tex.sol;
    tex.sol = A.toile(512, function (c, n) {
      c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, n, n);
      for (var y = 0; y < n; y += 8) for (var x = 0; x < n; x += 8) {
        var v = Math.round(110 + 90 * (A.relief(x / 90, y / 90, 3) - 0.5) + 40 * (A.bruit(x / 22, y / 22) - 0.5));
        c.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; c.fillRect(x, y, 8, 8);
      }
      c.lineCap = 'round';
      for (var i = 0; i < 900; i++) {
        var bx = hash(i * 5 + 3) * n, by = hash(i * 13 + 1) * n, l = 4 + hash(i * 7) * 9, a = -PI / 2 + (hash(i * 3) - 0.5) * 1.2;
        c.strokeStyle = hash(i * 17) > 0.5 ? 'rgba(220,220,220,0.35)' : 'rgba(40,40,40,0.35)'; c.lineWidth = 1.5;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(a) * l, by + Math.sin(a) * l); c.stroke();
      }
    });
    tex.sol.wrapS = tex.sol.wrapT = 1000;
    return tex.sol;
  }
  // Chevrons dorés des dalles turbo (pointés vers le haut de l'image : le sens de la course).
  function textureChevrons() {
    if (tex.chevrons) return tex.chevrons;
    tex.chevrons = A.toile(128, function (c, n) {
      c.fillStyle = '#5a3a00'; c.fillRect(0, 0, n, n);
      c.fillStyle = '#ffcf33';
      c.beginPath(); c.moveTo(n * 0.5, n * 0.06); c.lineTo(n * 0.95, n * 0.48); c.lineTo(n * 0.95, n * 0.76); c.lineTo(n * 0.5, n * 0.34); c.lineTo(n * 0.05, n * 0.76); c.lineTo(n * 0.05, n * 0.48); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,225,0.85)';
      c.beginPath(); c.moveTo(n * 0.5, n * 0.12); c.lineTo(n * 0.88, n * 0.48); c.lineTo(n * 0.88, n * 0.54); c.lineTo(n * 0.5, n * 0.2); c.lineTo(n * 0.12, n * 0.54); c.lineTo(n * 0.12, n * 0.48); c.closePath(); c.fill();
    });
    tex.chevrons.wrapS = tex.chevrons.wrapT = 1000;
    return tex.chevrons;
  }
  // Damier de la ligne d'arrivée (deux rangées de huit cases).
  function textureDamier() {
    if (tex.damier) return tex.damier;
    tex.damier = A.toile(128, function (c, n) {
      var l = n / 8;
      for (var i = 0; i < 8; i++) for (var j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#1a1c24' : '#f4f1e6'; c.fillRect(i * l, j * n / 2, l, n / 2); }
    });
    return tex.damier;
  }
  // Eau (flaques, mare) : bleu de nuit, rides claires, reflets de lumière.
  function textureEau() {
    if (tex.eau) return tex.eau;
    tex.eau = A.toile(256, function (c, n) {
      c.fillStyle = '#16365c'; c.fillRect(0, 0, n, n);
      c.lineCap = 'round';
      for (var i = 0; i < 40; i++) {
        var x = hash(i * 7 + 1) * n, y = hash(i * 11 + 3) * n, l = 14 + hash(i * 3) * 36;
        c.strokeStyle = 'rgba(150,200,255,' + (0.15 + hash(i * 5) * 0.3).toFixed(2) + ')'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 4, x + l, y); c.stroke();
      }
      for (var k = 0; k < 14; k++) {
        var px = hash(k * 19 + 2) * n, py = hash(k * 23 + 6) * n, g = c.createRadialGradient(px, py, 0, px, py, 10);
        g.addColorStop(0, 'rgba(255,250,200,0.9)'); g.addColorStop(1, 'rgba(255,250,200,0)');
        c.fillStyle = g; c.fillRect(px - 10, py - 10, 20, 20);
      }
    });
    tex.eau.wrapS = tex.eau.wrapT = 1000;
    return tex.eau;
  }

  // --- Matières partagées --------------------------------------------------------------------------------
  var Ma = null;
  function matieres() {
    if (Ma) return Ma;
    Ma = {
      solide: A.matiere(0xffffff, { vertexColors: true, bord: 0.28, teinteBord: 0xa8c0ff }),
      lum: new T3.MeshBasicMaterial({ vertexColors: true }),
      piste: A.matiere(0xffffff, { vertexColors: true, map: textureSable(), bord: 0, emissive: 0x2a2214 }),
      sol: A.matiere(0xffffff, { vertexColors: true, map: textureSol(), bord: 0 }),
      eau: new T3.MeshBasicMaterial({ color: 0xbfd8ff, map: textureEau(), transparent: true, opacity: 0.94, depthWrite: false }),
      turbo: new T3.MeshBasicMaterial({ map: textureChevrons(), transparent: true, opacity: 0.95, depthWrite: false }),
      damier: new T3.MeshBasicMaterial({ map: textureDamier(), color: 0xd8d4c8 }),
      flaques: additif(0xffffff, { vertexColors: true, map: A.halo() }),
    };
    Ma.eau.map = textureEau().clone(); Ma.eau.map.needsUpdate = true; Ma.eau.map.wrapS = Ma.eau.map.wrapT = 1000;
    return Ma;
  }
  D.matieres = matieres;

  // =========================================================================================================
  // Bolide et pilote
  // =========================================================================================================
  var Fb = null;
  var SOMBRE = 0x2a2420, BOIS = 0xd9b27a, CREME = 0xf3e6c4;
  function formesBolide() {
    if (Fb) return Fb;
    var f = formes(), i, a;
    // Capsule de bouteille retournée : la cuve et ses crans tout autour.
    var capsule = [[new T3.CylinderGeometry(0.47, 0.5, 0.28, 26), M(0, 0.25, 0)]];
    for (i = 0; i < 21; i++) { a = i / 21 * PI * 2; capsule.push([f.boite, M(Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5, 0, -a, 0, 0.08, 0.3, 0.09), 0xdddddd]); }
    capsule.push([new T3.TorusGeometry(0.47, 0.04, 6, 26), M(0, 0.39, 0, PI / 2, 0, 0)]);
    var capsuleN = [[new T3.CylinderGeometry(0.42, 0.42, 0.02, 24), M(0, 0.37, 0), CREME]];
    // Coque de noix : une demi-coque ridée, son bord clair.
    var coqueG = new T3.SphereGeometry(0.5, 20, 9, 0, PI * 2, PI / 2, PI / 2);
    var coque = [[coqueG, M(0, 0.44, 0, 0, 0, 0, 1.28, 0.74, 0.98), function (x, y, z) { return mel(0xffffff, 0x8a8a8a, 0.55 * Math.abs(Math.sin(z * 26 + x * 3))); }],
      [new T3.TorusGeometry(0.5, 0.045, 6, 28), M(0, 0.44, 0, PI / 2, 0, 0, 1.28, 0.98, 1), 0xe6e6e6]];
    var coqueN = [[new T3.CircleGeometry(0.46, 22), M(0, 0.4, 0, -PI / 2, 0, 0, 1.25, 0.95, 1), 0x6b4a30]];
    // Petite voiture de bois : caisse, nez arrondi, dossier, aileron sur deux montants.
    var jouet = [[f.boite, M(0.02, 0.3, 0, 0, 0, 0, 0.98, 0.22, 0.6)], [f.cyl, M(0.5, 0.3, 0, PI / 2, 0, 0, 0.11, 0.6, 0.11)],
      [f.boite, M(-0.3, 0.48, 0, 0, 0, 0, 0.18, 0.22, 0.52)], [f.boite, M(-0.5, 0.62, 0, 0, 0, 0, 0.16, 0.05, 0.72)],
      [f.boite, M(0.3, 0.43, 0, 0, 0, 0.5, 0.05, 0.12, 0.5), 0xcfe6ff]];
    var jouetN = [[f.boite, M(-0.5, 0.52, 0.24, 0, 0, 0, 0.05, 0.16, 0.05), BOIS], [f.boite, M(-0.5, 0.52, -0.24, 0, 0, 0, 0.05, 0.16, 0.05), BOIS],
      [f.boite, M(0.05, 0.42, 0, 0, 0, 0, 0.4, 0.04, 0.46), 0x5a3a24]];
    // Roues : petites et sombres (capsule), glands (coque), disques de bois (jouet).
    function roues(x, z, r, l, teinte, moyeu) {
      var l2 = [];
      [[x, z], [x, -z], [-x, z], [-x, -z]].forEach(function (p) {
        l2.push([f.cyl, M(p[0], r, p[1], PI / 2, 0, 0, r, l, r), teinte]);
        l2.push([f.cyl6, M(p[0], r, p[1] + (p[1] > 0 ? l / 2 : -l / 2), PI / 2, 0, 0, r * 0.45, 0.02, r * 0.45), moyeu]);
      });
      return l2;
    }
    capsuleN = capsuleN.concat(roues(0.3, 0.46, 0.13, 0.1, SOMBRE, 0xbfbfbf));
    coqueN = coqueN.concat(roues(0.36, 0.43, 0.14, 0.12, 0x7a4e26, 0xd8a24a));
    jouetN = jouetN.concat(roues(0.32, 0.36, 0.17, 0.1, BOIS, 0x5a3a24));
    // Phares : deux petites boules claires à l'avant.
    function phares(x, y, z) { return [[f.sph, M(x, y, z, 0, 0, 0, 0.06), 0xfff6cc], [f.sph, M(x, y, -z, 0, 0, 0, 0.06), 0xfff6cc]]; }
    // Pilote : tête d'insecte, gros yeux, antennes ; casque à la couleur de l'équipe.
    var tete = [[f.sphF, M(0, 0, 0, 0, 0, 0, 0.19, 0.18, 0.19)], [f.sph, M(0.15, -0.08, 0, 0, 0, 0, 0.06, 0.04, 0.12)]];
    var antennes = [];
    [1, -1].forEach(function (s) {
      var p0 = [-0.02, 0.16, s * 0.06], p1 = [-0.06, 0.32, s * 0.15], p2 = [-0.16, 0.42, s * 0.24];
      antennes.push([f.cyl6, entre(p0, p1, 0.018)], [f.cyl6, entre(p1, p2, 0.016)], [f.sph, M(p2[0], p2[1], p2[2], 0, 0, 0, 0.045), 0x3a3030]);
    });
    var yeux = [];
    [1, -1].forEach(function (s) {
      yeux.push([f.sphF, M(0.12, 0.04, s * 0.085, 0, 0, 0, 0.085), 0xffffff], [f.sph, M(0.19, 0.05, s * 0.1, 0, 0, 0, 0.045), 0x121018],
        [f.sph, M(0.215, 0.07, s * 0.085, 0, 0, 0, 0.016), 0xffffff]);
    });
    var casque = [[new T3.SphereGeometry(0.215, 16, 8, 0, PI * 2, 0, PI * 0.42), M(-0.02, 0.02, 0)],
      [new T3.TorusGeometry(0.2, 0.025, 6, 22), M(-0.02, 0.06, 0, PI / 2, 0, 0, 1, 1, 1), 0xcccccc]];
    Fb = {
      corps: [fusion(capsule), fusion(coque), fusion(jouet)],
      sombre: [fusion(capsuleN.concat(phares(0.46, 0.3, 0.2))), fusion(coqueN.concat(phares(0.58, 0.38, 0.22))), fusion(jouetN.concat(phares(0.6, 0.32, 0.2)))],
      siege: [[0, 0.56, 0], [-0.02, 0.66, 0], [-0.08, 0.64, 0]],
      tete: fusion(tete.concat(antennes.map(function (x) { return [x[0], x[1], x[2] === undefined ? 0xffffff : x[2]]; }))),
      yeux: fusion(yeux),
      casque: fusion(casque),
      etoiles: (function () {
        var l = [];
        for (var s = 0; s < 5; s++) { var b = s / 5 * PI * 2; l.push([f.cail0, M(Math.cos(b) * 0.42, Math.sin(s * 2.3) * 0.06, Math.sin(b) * 0.42, s, s * 2, 0, 0.09), 0xfff3a8]); }
        return fusion(l);
      })(),
    };
    return Fb;
  }
  // Teintes des pilotes (tenue st : (st >> 2) & 3) : sauterelle, scarabée doré, criquet violet, puceron d'eau.
  var PEAUX = [0x86d95e, 0xf0b23a, 0xa98aff, 0x52d1c2];

  D.bolide = function () {
    var fb = formesBolide(), Mm = matieres();
    var g = new T3.Group(), dir = new T3.Group(), caisse = new T3.Group(), modele = new T3.Group();
    g.add(dir); dir.add(caisse); caisse.add(modele);
    modele.scale.setScalar(ECHELLE);
    caisse.position.y = 0.3; modele.position.y = -0.3;
    var equipe = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.4, teinteBord: 0xffffff });
    var casqueM = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.5, teinteBord: 0xffffff });
    var peau = A.matiere(0x86d95e, { vertexColors: true, bord: 0.35 });
    var neutre = A.matiere(0xffffff, { vertexColors: true, bord: 0.25 });
    var types = [];
    for (var t = 0; t < 3; t++) {
      var grp = new T3.Group();
      grp.add(new T3.Mesh(fb.corps[t], equipe));
      grp.add(new T3.Mesh(fb.sombre[t], neutre));
      grp.visible = false; modele.add(grp); types.push(grp);
    }
    var pilote = new T3.Group(); modele.add(pilote);
    pilote.add(new T3.Mesh(fb.tete, peau));
    pilote.add(new T3.Mesh(fb.yeux, neutre));
    pilote.add(new T3.Mesh(fb.casque, casqueM));
    // Faisceau des phares au sol, traînée du turbo.
    var faisceau = maille(new T3.PlaneGeometry(2.4, 1.7), additif(0xfff0b0, { map: A.halo(), opacity: 0.32 }), 1.55, 0.03, 0);
    faisceau.rotation.x = -PI / 2; dir.add(faisceau);
    var turbo = maille(new T3.PlaneGeometry(2.0, 1.1), additif(0xffc21f, { map: A.halo(), opacity: 0.7 }), -1.05, 0.12, 0);
    turbo.rotation.x = -PI / 2; turbo.visible = false; dir.add(turbo);
    // Étoiles de la culbute (une couronne qui tourne au-dessus du bolide).
    var etoiles = maille(fb.etoiles, new T3.MeshBasicMaterial({ vertexColors: true }), 0, 1.55, 0);
    etoiles.visible = false; g.add(etoiles);
    // Ombre ronde, anneau (blanc pour le joueur), lueur de la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.66, 20), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false }), 0, 0.045, 0);
    ombre.rotation.x = -PI / 2; ombre.scale.set(1.15, 0.85, 1); dir.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.8, 0.98, 40), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.05, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(2.4, 2.4), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.04, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, caisse: caisse, modele: modele, types: types, pilote: pilote, equipe: equipe, casque: casqueM, peau: peau,
      faisceau: faisceau, turbo: turbo, etoiles: etoiles, ombre: ombre, anneau: anneau, lueur: lueur,
      cap: 0, px: 0, pz: 0, vitesse: 0, virage: 0, tenue: -1, couleur: -1, type: -1, bosse: 0 };
  };
  D.habiller = function (b, couleur, st) {
    if (b.couleur !== couleur) {
      b.couleur = couleur;
      b.equipe.color.setHex(couleur);
      b.casque.color.setHex(mel(couleur, 0xffffff, 0.3));
      b.lueur.material.color.setHex(couleur);
    }
    if (st !== b.tenue) {
      b.tenue = st;
      var t = st % 3;
      if (t !== b.type) {
        b.types.forEach(function (x, i) { x.visible = i === t; });
        var s = Formes().siege[t]; b.pilote.position.set(s[0], s[1], s[2]);
        b.type = t;
      }
      b.peau.color.setHex(PEAUX[(st >> 2) & 3]);
    }
  };
  function Formes() { return formesBolide(); }

  // =========================================================================================================
  // Circuit et jardin
  // =========================================================================================================
  // Échantillons de la ligne médiane tous les `pas` mètres environ (n multiple de 4) : position, sens (unité), s.
  function echantillons(G, pas) {
    var n = Math.max(32, Math.round(G.L * K / pas / 4) * 4), X = [], Z = [], S = [], TX = [], TZ = [], i;
    for (i = 0; i < n; i++) { var s = Math.round(i * G.L / n), q = O.pointPiste(G, s, 0); X.push(q.x * K); Z.push(q.y * K); S.push(s * K); }
    for (i = 0; i < n; i++) {
      var a = (i + n - 1) % n, b = (i + 1) % n, dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.sqrt(dx * dx + dz * dz) || 1;
      TX.push(dx / l); TZ.push(dz / l);
    }
    return { n: n, X: X, Z: Z, S: S, TX: TX, TZ: TZ, L: G.L * K };
  }
  D.echantillons = echantillons;
  // Ruban le long de la piste, de l'écart d0 à d1 (à droite positif), à la hauteur y. teinte(i, s) → couleur.
  // Arrêtes franches : chaque intervalle a ses propres sommets (bordures rayées).
  function ruban(E, d0, d1, y, teinte, uv) {
    var pos = [], nor = [], col = [], tx = [], idx = [], c = new T3.Color(), n = E.n;
    for (var i = 0; i < n; i++) {
      var j = (i + 1) % n, sj = j ? E.S[j] : E.L, b = pos.length / 3;
      var pts = [[i, d0, E.S[i]], [i, d1, E.S[i]], [j, d1, sj], [j, d0, sj]];
      c.setHex(teinte(i, E.S[i]));
      for (var k = 0; k < 4; k++) {
        var q = pts[k][0], d = pts[k][1];
        pos.push(E.X[q] - E.TZ[q] * d, y, E.Z[q] + E.TX[q] * d);
        nor.push(0, 1, 0); col.push(c.r, c.g, c.b);
        tx.push(d / 4, -pts[k][2] / 4);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);     // face tournée vers le haut (d0 à gauche, d1 à droite)
    }
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    if (uv) g.setAttribute('uv', new T3.Float32BufferAttribute(tx, 2));
    g.setIndex(idx);
    return g;
  }

  // Thèmes : teinte du sol, de l'herbe (pied, pointe), et poids des petits décors.
  var THEMES = [
    { sol: 0x4c7a4a, herbe: [0x1f4a26, 0x8fd06a], gros: 'briques', pet: { herbe: 5, caillou: 2, fleur: 2, mousse: 1, gland: 1, trefle: 1 } },
    { sol: 0x3f6f56, herbe: [0x1e4430, 0x7fc88a], gros: 'champignons', pet: { herbe: 3, champi: 3, mousse: 2, caillou: 1, fleur: 1 } },
    { sol: 0x3b6a58, herbe: [0x1d4232, 0x7cc29a], gros: 'mare', pet: { herbe: 4, caillou: 2, trefle: 2, fleur: 1, mousse: 1 } },
    { sol: 0x5b5a3a, herbe: [0x2c3f20, 0x9ab868], gros: 'racines', pet: { mousse: 3, gland: 2, champi: 1, feuille: 2, herbe: 2, caillou: 1 } },
    { sol: 0x7a6a56, herbe: [0x284a26, 0x8cc86a], gros: 'pots', pet: { caillou: 4, fleur: 2, herbe: 2, feuille: 1, mousse: 1 } },
    { sol: 0x6a5634, herbe: [0x3a4a20, 0xc0b060], gros: 'feuilles', pet: { feuille: 6, gland: 2, herbe: 1, champi: 1, caillou: 1 } },
    { sol: 0x5a4630, herbe: [0x284a1e, 0x9ad060], gros: 'potager', pet: { laitue: 2, herbe: 2, trefle: 2, caillou: 1, fleur: 1 } },
    { sol: 0x4a7448, herbe: [0x1f4628, 0x8ccc70], gros: 'grandtour', pet: { herbe: 3, caillou: 2, champi: 2, fleur: 2, feuille: 2, mousse: 1, gland: 1 } },
  ];
  var FLEURS = [0xb48cff, 0xff8fc8, 0xf2f0ff, 0x7fb4ff, 0xffd86a, 0xff9f6a];
  var LUEURS = [0x56e8ff, 0xb98bff, 0xff7ad0, 0x7dff9e];
  var ROCHES = [0x8f8a84, 0xa89a82, 0x7e8794, 0x9a9488];
  var FEUILLES = [0xc8621e, 0xd8a02a, 0x9a3a1e, 0x8a9a2a, 0xb0481a];

  // Chantier d'un circuit : le même travail que D.circuit, découpé en étapes (sol et piste, grands décors,
  // une colonne de petits décors, fusions par morceaux, assemblage). avancer(limite) travaille jusqu'à
  // l'heure limite (performance.now()) et rend true une fois le circuit prêt (resultat). Le hasard est tiré
  // dans le même ordre : le circuit est identique, qu'il soit bâti d'un coup ou sur plusieurs images.
  D.chantier = function (ca) {
    var f = formes(), Mm = matieres(), G = O.trace(ca), th = THEMES[ca] || THEMES[0];
    var groupe = new T3.Group(), S = [], L = [], P = [], i, j, k;      // S : solide, L : lumineux, P : flaques de lumière au sol
    var graine = (ca * 7919 + 17) >>> 0;
    function alea() { graine = (Math.imul(graine, 1103515245) + 12345) >>> 0; return graine / 4294967296; }
    function entreAB(a, b) { return a + (b - a) * alea(); }
    var E = echantillons(G, 1.0), E6 = echantillons(G, 0.62);
    // Points de la piste (centre et bords) pour les distances et les vues cachées.
    var px = [], pz = [];
    for (i = 0; i < E.n; i++) for (k = -1; k <= 1; k++) { px.push(E.X[i] - E.TZ[i] * HL * k); pz.push(E.Z[i] + E.TX[i] * HL * k); }
    var minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (i = 0; i < E.n; i++) { minX = Math.min(minX, E.X[i]); maxX = Math.max(maxX, E.X[i]); minZ = Math.min(minZ, E.Z[i]); maxZ = Math.max(maxZ, E.Z[i]); }
    // Distance au centre de la piste.
    function dist(x, z) {
      var m = 1e9;
      for (var a = 0; a < E.n; a++) { var dx = x - E.X[a], dz = z - E.Z[a], d = dx * dx + dz * dz; if (d < m) m = d; }
      return Math.sqrt(m);
    }
    // Hauteur permise en (x, z) pour une forme de rayon r : vue en plongée, elle ne cache aucun point de la piste.
    function hauteur(x, z, r) {
      var h = 99;
      for (var a = 0; a < px.length; a++) {
        if (Math.abs(px[a] - x) > r + 0.6) continue;
        var dz = z - r - pz[a];
        if (dz < -2 * r - 0.5) continue;
        if (dz <= 0.2) return 0;
        var hh = dz * TAN_EL - 0.4;
        if (hh < h) h = hh;
      }
      return h;
    }
    // Disques déjà pris par les grands décors.
    var pris = [];
    function libre(x, z, r) { for (var a = 0; a < pris.length; a++) { var p = pris[a], dx = x - p[0], dz = z - p[1]; if (dx * dx + dz * dz < (r + p[2]) * (r + p[2])) return false; } return true; }
    // Cherche une place pour un grand décor (rayon r, hauteur voulue h, h0 au moins) ; dedans : du côté de
    // l'intérieur du circuit d'abord si interieur.
    function chercher(r, h, h0, marge, essais, filtre) {
      for (var e = 0; e < (essais || 400); e++) {
        var x = entreAB(minX - 18, maxX + 18), z = entreAB(minZ - 18, maxZ + 18);
        if (filtre && !filtre(x, z)) continue;
        var d = dist(x, z);
        if (d < HL + 2.0 + r + (marge || 0) || d > 26 || !libre(x, z, r + 0.6)) continue;
        var hp = hauteur(x, z, r);
        if (hp < h0) continue;
        return { x: x, z: z, h: Math.min(h, hp), d: d };
      }
      return null;
    }

    var etapes = [], lanternes = [];
    // --- Sol, piste, bordures, murets ------------------------------------------------------------------
    etapes.push(function () {
    var marge = 46, lx = maxX - minX + marge * 2, lz = maxZ - minZ + marge * 2, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var geoSol = new T3.PlaneGeometry(lx, lz, 24, 24); geoSol.rotateX(-PI / 2);
    var uvs = geoSol.attributes.uv, posS = geoSol.attributes.position, colS = [], cc = new T3.Color();
    for (i = 0; i < posS.count; i++) {
      var sx = posS.getX(i) + cx, sz = posS.getZ(i) + cz;
      uvs.setXY(i, sx / 6, -sz / 6);
      // Plus sombre loin de la piste (la nuit), plus clair au bord (la lumière des lucioles).
      var dd = dist(sx, sz), v = borne(1.18 - (dd - HL) / 26, 0.42, 1.12);
      cc.setHex(mel(0x000000, th.sol, v)); colS.push(cc.r, cc.g, cc.b);
    }
    geoSol.setAttribute('color', new T3.Float32BufferAttribute(colS, 3));
    var sol = maille(geoSol, Mm.sol, cx, -0.02, cz); groupe.add(sol);
    // Piste : sable clair, un peu plus sombre au milieu (le passage des roues).
    groupe.add(new T3.Mesh(ruban(E6, -HL, HL, 0.012, function (q, s) { return mel(0xd9c7a2, 0xb5a27e, 0.6 * A.bruit(s * 0.35, ca)); }, true), Mm.piste));
    // Traces de roues : deux bandes plus sombres.
    var traces = [];
    [-1.2, 1.2].forEach(function (d) { traces.push(ruban(E6, d - 0.45, d + 0.45, 0.016, function () { return 0x000000; })); });
    traces.forEach(function (g) { groupe.add(new T3.Mesh(g, new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.08, depthWrite: false }))); });
    // Bordures rayées (corail et crème) et liseré clair au bord de la piste.
    var bord = [];
    [-1, 1].forEach(function (s) {
      var a = s < 0 ? -HL - 0.55 : HL, b = s < 0 ? -HL : HL + 0.55;
      bord.push(ruban(E6, a, b, 0.03, function (q) { return (q >> 1) & 1 ? 0xe2d8bc : 0xe0503e; }));
      bord.push(ruban(E6, s < 0 ? -HL : HL - 0.1, s < 0 ? -HL + 0.1 : HL, 0.032, function () { return 0xfff4dc; }));
    });
    bord.forEach(function (g) { groupe.add(new T3.Mesh(g, Mm.lum)); });
    // Murets : des galets tout le long, des deux côtés.
    for (i = 0; i < E6.n; i++) {
      if (i % 2) continue;
      [-1, 1].forEach(function (s) {
        var h1 = hash(ca * 997 + i * 7 + (s > 0 ? 3 : 0)), r = 0.34 + h1 * 0.14, d = s * (HL + 0.9 + h1 * 0.12);
        var x = E6.X[i] - E6.TZ[i] * d, z = E6.Z[i] + E6.TX[i] * d;
        S.push([f.sph, M(x, r * 0.25, z, h1 * 3, h1 * 7, 0, r, r * 0.72, r * 0.9), (function (base) {
          return function (x2, y2, z2, nx, ny) { return mel(base, 0xf2ecde, borne(ny * 0.45 + 0.1, 0, 0.55)); };
        })(ROCHES[Math.floor(h1 * 4)])]);
      });
    }
    // Ligne d'arrivée en damier, deux tiges d'herbe et une guirlande de petites lucioles.
    var q0 = O.pointPiste(G, 0, 0), a0 = Math.atan2(G.TY[q0.g], G.TX[q0.g]), x0 = q0.x * K, z0 = q0.y * K;
    var rx = -Math.sin(a0), rz = Math.cos(a0);
    var damier = maille(new T3.PlaneGeometry(2 * HL, 1.1), Mm.damier, x0, 0.036, z0);
    damier.rotation.set(-PI / 2, 0, 0); damier.rotation.order = 'YXZ'; damier.rotation.y = -a0 - PI / 2; groupe.add(damier);
    var poteaux = [];
    [-1, 1].forEach(function (s) {
      var x = x0 + rx * s * (HL + 1.5), z = z0 + rz * s * (HL + 1.5);
      poteaux.push([x, z]);
      S.push([f.cyl, M(x, 2.3, z, 0, 0, s * 0.05, 0.13, 4.6, 0.13), function (x2, y2) { return mel(th.herbe[0], th.herbe[1], y2 / 4.6); }]);
      L.push([f.sph, M(x, 4.7, z, 0, 0, 0, 0.22), 0xfff2a0]);
      P.push([x, z, 3.2, 0xfff0b0, 0.35]);
    });
    for (k = 1; k < 12; k++) {
      var u = k / 12, gx = poteaux[0][0] + (poteaux[1][0] - poteaux[0][0]) * u, gz = poteaux[0][1] + (poteaux[1][1] - poteaux[0][1]) * u;
      var gy = 4.5 - Math.sin(u * PI) * 0.7;
      L.push([f.sph, M(gx, gy, gz, 0, 0, 0, 0.11), k % 3 === 0 ? 0xffe27a : k % 3 === 1 ? 0xd8ff8a : 0xfff7c8]);
    }
    for (k = 0; k < 12; k++) {
      var u1 = k / 12, u2 = (k + 1) / 12;
      var p1 = [poteaux[0][0] + (poteaux[1][0] - poteaux[0][0]) * u1, 4.5 - Math.sin(u1 * PI) * 0.7 + 0.08, poteaux[0][1] + (poteaux[1][1] - poteaux[0][1]) * u1];
      var p2 = [poteaux[0][0] + (poteaux[1][0] - poteaux[0][0]) * u2, 4.5 - Math.sin(u2 * PI) * 0.7 + 0.08, poteaux[0][1] + (poteaux[1][1] - poteaux[0][1]) * u2];
      S.push([f.cyl6, entre(p1, p2, 0.025), 0x3a4a30]);
    }

    // --- Lucioles géantes le long de la piste (animées) et leurs flaques de lumière ----------------------
    var pasL = 9.5, nl = Math.max(8, Math.round(E.L / pasL));
    for (i = 0; i < nl; i++) {
      var s0 = (i + 0.5) * E.L / nl, cote = i % 2 ? 1 : -1, q = O.pointPiste(G, Math.round(s0 * 1000), Math.round(cote * (HL + 2.0) * 1000));
      var lx2 = q.x * K, lz2 = q.y * K;
      // Pas trop près d'une autre partie de la piste.
      if (dist(lx2, lz2) < HL + 1.6) continue;
      var qp = O.pointPiste(G, Math.round(s0 * 1000), Math.round(cote * HL * 0.25 * 1000));
      lanternes.push({ x: lx2, z: lz2, h: 2.6 + hash(ca * 31 + i) * 0.5, ph: hash(i * 13 + ca) * 6.28, cote: cote });
      P.push([qp.x * K, qp.y * K, 5.2, i % 3 === 0 ? 0xffe9a0 : i % 3 === 1 ? 0xe4ff9a : 0xfff4c8, 0.22]);
    }
    });

    // --- Grands décors du thème --------------------------------------------------------------------------
    var eau = [];
    function champignon(x, z, h, R, lumineux, couleur) {
      var cap = lumineux ? L : S;
      S.push([f.cyl, M(x, h / 2, z, 0, 0, 0, R * 0.24, h, R * 0.24), function (x2, y2) { return mel(0xcfc4ae, 0xf4ecdc, y2 / h); }]);
      cap.push([f.demi, M(x, h * 0.9, z, 0, 0, 0, R, R * 0.6, R), lumineux ? mel(couleur, 0x000000, 0.2) : function (x2, y2, z2, nx, ny) { return mel(couleur, mel(couleur, 0xffffff, 0.25), ny); }]);
      S.push([f.disque, M(x, h * 0.9 - 0.02, z, PI, 0, 0, R * 0.96), 0xb8a88c]);
      var np = Math.round(4 + R * 2);
      for (var a = 0; a < np; a++) {
        var tt = hash(x * 13 + a * 7) * PI * 2, ph = 0.35 + hash(z * 7 + a * 3) * 0.75;
        var ex = x + Math.cos(tt) * Math.sin(ph) * R * 0.97, ey = h * 0.9 + Math.cos(ph) * R * 0.6, ez = z + Math.sin(tt) * Math.sin(ph) * R * 0.97;
        (lumineux ? L : S).push([f.sphB, M(ex, ey, ez, ph * Math.cos(tt), 0, -ph * Math.sin(tt), R * 0.13, R * 0.05, R * 0.13), lumineux ? 0xffffff : 0xf6f1e4]);
      }
      if (lumineux) P.push([x, z, R * 2.6 + 1.5, couleur, 0.32]);
    }
    function caillou(x, z, r, h) {
      var b = ROCHES[Math.floor(hash(x * 17 + z * 3) * 4)];
      S.push([f.cail, M(x, r * 0.2, z, hash(x) * 3, hash(z) * 6, 0, r, Math.min(h || 99, r * 0.62), r * 0.86), function (x2, y2, z2, nx, ny) { return mel(mel(b, 0x000000, 0.25), 0xeae4d6, borne(ny * 0.55, 0, 0.5)); }]);
    }
    function touffe(x, z, h, nb) {
      nb = nb || 3 + Math.floor(alea() * 4);
      for (var a = 0; a < nb; a++) {
        var hh = h * (0.55 + alea() * 0.45), w = 0.18 + alea() * 0.16, phi = alea() * PI * 2, tilt = 0.1 + alea() * 0.35;
        S.push([f.brin, M(x + (alea() - 0.5) * 0.6, 0, z + (alea() - 0.5) * 0.6, 0, phi, tilt, w, hh, w * 0.3), function (x2, y2) { return mel(th.herbe[0], th.herbe[1], borne(y2 / 4.2, 0, 1)); }]);
      }
    }
    function fleur(x, z, h, R) {
      var c = FLEURS[Math.floor(alea() * FLEURS.length)];
      S.push([f.cyl6, M(x, h / 2, z, 0, 0, 0, 0.07, h, 0.07), 0x3c7a3a]);
      for (var a = 0; a < 5; a++) {
        var t2 = a / 5 * PI * 2 + alea();
        L.push([f.sphB, M(x + Math.cos(t2) * R * 0.55, h + 0.02, z + Math.sin(t2) * R * 0.55, 0, -t2, 0.25, R * 0.55, 0.07, R * 0.28), mel(c, 0x000000, 0.18)]);
      }
      L.push([f.sph, M(x, h + 0.1, z, 0, 0, 0, R * 0.26, 0.14, R * 0.26), 0xffe37a]);
      P.push([x, z, R * 2.2 + 0.8, c, 0.16]);
    }
    function feuille(x, z, l, ang, c) {
      S.push([f.sph, M(x, 0.05, z, 0, ang, 0.04, l * 0.5, 0.05, l * 0.21), function (x2, y2, z2) { return mel(c, 0x2a1a0a, 0.25 * A.bruit(x2 * 0.8, z2 * 0.8)); }]);
      S.push([f.boite, M(x, 0.1, z, 0, ang, 0.04, l * 0.9, 0.03, 0.06), mel(c, 0xffffff, 0.3)]);
      for (var a = -2; a <= 2; a++) {
        if (!a) continue;
        var ox = Math.cos(ang) * a * l * 0.17, oz = -Math.sin(ang) * a * l * 0.17;
        S.push([f.boite, M(x + ox, 0.09, z + oz, 0, ang + 0.75, 0, l * 0.26, 0.02, 0.04), mel(c, 0xffffff, 0.22)]);
        S.push([f.boite, M(x + ox, 0.09, z + oz, 0, ang - 0.75, 0, l * 0.26, 0.02, 0.04), mel(c, 0xffffff, 0.22)]);
      }
    }
    function mousse(x, z, r) {
      S.push([f.demi, M(x, -0.05, z, 0, 0, 0, r, r * 0.42, r), function (x2, y2, z2) { return mel(0x2f6a32, 0x7cc65a, borne(y2 / (r * 0.42), 0, 1) * 0.8 + 0.2 * A.bruit(x2 * 3, z2 * 3)); }]);
      for (var a = 0; a < 4; a++) { var t2 = alea() * PI * 2; L.push([f.sph, M(x + Math.cos(t2) * r * 0.5, r * 0.4, z + Math.sin(t2) * r * 0.5, 0, 0, 0, 0.06), 0xd8ff9a]); }
    }
    function gland(x, z, s) {
      var ang = alea() * PI * 2;
      S.push([f.sph, M(x, 0.45 * s, z, 0, ang, PI / 2.3, 0.42 * s, 0.55 * s, 0.42 * s), function (x2, y2, z2, nx, ny) { return mel(0x9a6a2a, 0xe0b060, borne(ny, 0, 1)); }]);
      S.push([f.demi, M(x - Math.cos(ang) * 0.32 * s, 0.5 * s, z + Math.sin(ang) * 0.32 * s, 0, ang, PI / 2.3 + PI / 2, 0.46 * s, 0.3 * s, 0.46 * s), 0x6a4a2a]);
    }
    function trefle(x, z, h) {
      S.push([f.cyl6, M(x, h / 2, z, 0, 0, 0, 0.05, h, 0.05), 0x3a7a3a]);
      for (var a = 0; a < 3; a++) { var t2 = a / 3 * PI * 2; S.push([f.disque, M(x + Math.cos(t2) * 0.42, h, z + Math.sin(t2) * 0.42, 0, 0, 0, 0.48), 0x4ea24a]); }
    }
    function laitue(x, z, r) {
      for (var a = 0; a < 7; a++) {
        var t2 = a / 7 * PI * 2;
        S.push([f.sphB, M(x + Math.cos(t2) * r * 0.45, r * 0.32, z + Math.sin(t2) * r * 0.45, 0, -t2, 0.5, r * 0.6, r * 0.34, r * 0.45), function (x2, y2) { return mel(0x3f8a2a, 0xb6e870, borne(y2 / r, 0, 1)); }]);
      }
      S.push([f.sph, M(x, r * 0.45, z, 0, 0, 0, r * 0.42, r * 0.4, r * 0.42), 0xc8f088]);
    }
    function racine(xa, za, xb, zb, r, h) {
      var pts = [], n = 9;
      for (var a = 0; a <= n; a++) {
        var u2 = a / n;
        pts.push([xa + (xb - xa) * u2 + Math.sin(u2 * 5 + xa) * 0.4, -0.3 + 4 * h * u2 * (1 - u2), za + (zb - za) * u2 + Math.cos(u2 * 4 + za) * 0.4]);
      }
      for (a = 0; a < n; a++) {
        var rr = r * (1 - 0.45 * a / n);
        S.push([f.cyl, entre(pts[a], pts[a + 1], rr), function (x2, y2, z2, nx, ny) { return mel(0x4a3020, 0x9a7a58, borne(ny * 0.7 + 0.1 * A.bruit(x2 * 2, y2 * 4), 0, 1)); }]);
        S.push([f.sph, M(pts[a + 1][0], pts[a + 1][1], pts[a + 1][2], 0, 0, 0, rr), function (x2, y2, z2, nx, ny) { return mel(0x4a3020, 0x9a7a58, borne(ny * 0.7, 0, 1)); }]);
      }
    }
    function pot(x, z, R, h) {
      var corps = new T3.CylinderGeometry(R, R * 0.8, h, 28, 1, true);
      S.push([corps, M(x, h / 2, z), function (x2, y2) { return mel(0x8a3a1e, 0xd47a4a, borne(y2 / h, 0, 1) * 0.8 + (Math.abs(y2 - h * 0.62) < 0.25 ? 0.2 : 0)); }]);
      S.push([f.tore, M(x, h, z, 0, 0, 0, R * 1.02, R * 2.2, R * 1.02), 0xc8683a]);
      S.push([f.disque, M(x, h - 0.06, z, 0, 0, 0, R * 0.98), 0x3a2a1e]);
      // Une plante : tiges et grandes fleurs lumineuses.
      for (var a = 0; a < 4; a++) {
        var t2 = a / 4 * PI * 2 + alea(), rr = R * 0.45, tx = x + Math.cos(t2) * rr, tz = z + Math.sin(t2) * rr, th2 = 1.4 + alea() * 1.2;
        S.push([f.cyl6, entre([x, h, z], [tx, h + th2, tz], 0.09), 0x3c7a3a]);
        var c = FLEURS[Math.floor(alea() * FLEURS.length)];
        for (var b = 0; b < 6; b++) { var t3 = b / 6 * PI * 2; L.push([f.sphB, M(tx + Math.cos(t3) * 0.5, h + th2, tz + Math.sin(t3) * 0.5, 0, -t3, 0, 0.55, 0.08, 0.28), mel(c, 0x000000, 0.15)]); }
        L.push([f.sph, M(tx, h + th2 + 0.08, tz, 0, 0, 0, 0.26, 0.14, 0.26), 0xffe37a]);
      }
      P.push([x, z, R * 2.4, 0xffd8a0, 0.22]);
    }
    function citrouille(x, z, R) {
      for (var a = 0; a < 8; a++) { var t2 = a / 8 * PI * 2; S.push([f.sph, M(x + Math.cos(t2) * R * 0.42, R * 0.7, z + Math.sin(t2) * R * 0.42, 0, -t2, 0, R * 0.55, R * 0.7, R * 0.42), function (x2, y2, z2, nx, ny) { return mel(0xb85a12, 0xffa040, borne(ny * 0.6 + 0.35, 0, 1)); }]); }
      S.push([f.cyl6, M(x, R * 1.42, z, 0.3, 0, 0.2, 0.12, 0.5, 0.12), 0x5a6a2a]);
    }
    function briques(x, z, ang, n) {
      for (var a = 0; a < n; a++) {
        var bx = x + Math.cos(ang) * a * 3.3, bz = z - Math.sin(ang) * a * 3.3, hh = hauteur(bx, bz, 1.6);
        if (hh < 0.8 || dist(bx, bz) < HL + 3) continue;
        S.push([f.boite, M(bx, Math.min(1.5, hh) / 2, bz, 0, ang, 0, 3.15, Math.min(1.5, hh), 1.5), function (x2, y2, z2, nx, ny) { return mel(0x7a2e1e, 0xc86048, borne(ny * 0.5 + 0.3 + 0.2 * A.bruit(x2 * 2, z2 * 2), 0, 1)); }]);
      }
    }
    function etang(x, z, R) {
      var g = new T3.CircleGeometry(R, 48); g.rotateX(-PI / 2);
      eau.push(maille(g, Mm.eau, x, 0.02, z));
      S.push([f.tore, M(x, 0.02, z, 0, 0, 0, R + 0.2, 2.4, R + 0.2), 0x4a3a2a]);
      for (var a = 0; a < 7; a++) {
        var t2 = alea() * PI * 2, rr = alea() * R * 0.7, nx2 = x + Math.cos(t2) * rr, nz2 = z + Math.sin(t2) * rr, rn = 0.8 + alea() * 0.8;
        S.push([f.cyl, M(nx2, 0.06, nz2, 0, 0, 0, rn, 0.04, rn), function (x3, y3, z3) { return mel(0x2f7a3a, 0x6ac25a, A.bruit(x3 * 2, z3 * 2)); }]);
        if (a % 3 === 0) { for (var b = 0; b < 6; b++) { var t3 = b / 6 * PI * 2; L.push([f.sph, M(nx2 + Math.cos(t3) * 0.3, 0.2, nz2 + Math.sin(t3) * 0.3, 0, -t3, 0.5, 0.35, 0.07, 0.16), 0xe894c8]); } L.push([f.sph, M(nx2, 0.26, nz2, 0, 0, 0, 0.12), 0xffe080]); }
      }
      // Roseaux autour.
      for (a = 0; a < Math.round(R * 2.2); a++) {
        var t4 = alea() * PI * 2, rx2 = x + Math.cos(t4) * (R + 0.5 + alea()), rz2 = z + Math.sin(t4) * (R + 0.5 + alea()), hh = Math.min(4.5, hauteur(rx2, rz2, 0.3));
        if (hh < 1.5 || dist(rx2, rz2) < HL + 2) continue;
        S.push([f.cyl6, M(rx2, hh / 2, rz2, 0, 0, (alea() - 0.5) * 0.15, 0.06, hh, 0.06), 0x4a7a3a]);
        S.push([f.cyl, M(rx2, hh - 0.3, rz2, 0, 0, 0, 0.15, 0.7, 0.15), 0x6a4024]);
      }
      P.push([x, z, R * 2.2, 0x80c0ff, 0.12]);
    }

    function interieur(x, z) {
      // Le point est-il entouré par la piste ? (nombre de traversées d'une demi-droite vers la droite)
      var n = 0;
      for (var a = 0; a < E.n; a++) {
        var b = (a + 1) % E.n, za = E.Z[a], zb = E.Z[b];
        if ((za > z) !== (zb > z)) { var xi = E.X[a] + (z - za) / (zb - za) * (E.X[b] - E.X[a]); if (xi > x) n++; }
      }
      return n % 2 === 1;
    }
    etapes.push(function () {
    var g0 = th.gros, p;
    if (g0 === 'champignons' || g0 === 'grandtour') {
      for (i = 0; i < (g0 === 'champignons' ? 12 : 5); i++) {
        var Rm = 1.4 + alea() * 1.8;
        p = chercher(Rm, 3 + Rm * 1.5, 1.6, 0, 300, g0 === 'champignons' && i < 7 ? interieur : null);
        if (!p) continue;
        pris.push([p.x, p.z, Rm]);
        champignon(p.x, p.z, p.h, Math.min(Rm, p.h * 0.7), i % 2 === 0, i % 2 === 0 ? LUEURS[i % 4] : [0xc8402a, 0xd8782a, 0x8a5a3a][i % 3]);
      }
    }
    if (g0 === 'mare' || g0 === 'grandtour') {
      var Re = g0 === 'mare' ? 7.5 : 4;
      for (k = 0; k < 2; k++) {
        p = chercher(Re, 0, 0, 0.5, 600, interieur);
        if (!p) { Re *= 0.75; continue; }
        pris.push([p.x, p.z, Re + 1.2]);
        etang(p.x, p.z, Re);
        if (g0 === 'mare') { Re = 4.5; continue; }
        break;
      }
    }
    if (g0 === 'racines') {
      for (i = 0; i < 6; i++) {
        p = chercher(1.5, 3, 1.5, 3, 300);
        if (!p) continue;
        var ang = alea() * PI, lr = 6 + alea() * 6, xa = p.x - Math.cos(ang) * lr / 2, za = p.z - Math.sin(ang) * lr / 2, xb = p.x + Math.cos(ang) * lr / 2, zb = p.z + Math.sin(ang) * lr / 2;
        var ok = true, hmax = 99;
        for (k = 0; k <= 8; k++) {
          var ux = xa + (xb - xa) * k / 8, uz = za + (zb - za) * k / 8;
          if (dist(ux, uz) < HL + 2.2) { ok = false; break; }
          hmax = Math.min(hmax, hauteur(ux, uz, 0.8));
        }
        if (!ok || hmax < 1.2) continue;
        pris.push([p.x, p.z, lr / 2]);
        racine(xa, za, xb, zb, 0.7 + alea() * 0.4, Math.min(2.8, hmax - 0.6));
      }
    }
    if (g0 === 'pots' || g0 === 'grandtour') {
      for (i = 0; i < (g0 === 'pots' ? 4 : 1); i++) {
        var Rp = 2.6 + alea() * 1.6;
        p = chercher(Rp, Rp * 1.5, 2.4, 1, 500);
        if (!p) continue;
        pris.push([p.x, p.z, Rp + 1]);
        pot(p.x, p.z, Rp, p.h);
      }
    }
    if (g0 === 'feuilles' || g0 === 'grandtour') {
      for (i = 0; i < (g0 === 'feuilles' ? 34 : 10); i++) {
        var lf = 3 + alea() * 4;
        p = chercher(lf * 0.4, 0, 0, -1.2, 80);
        if (!p) continue;
        feuille(p.x, p.z, lf, alea() * PI * 2, FEUILLES[Math.floor(alea() * FEUILLES.length)]);
      }
    }
    if (g0 === 'potager') {
      for (i = 0; i < 3; i++) {
        p = chercher(2, 3, 2, 1, 300);
        if (!p) continue;
        pris.push([p.x, p.z, 2.2]); citrouille(p.x, p.z, Math.min(2, p.h / 1.6));
      }
      // Sillons de terre.
      for (i = 0; i < 10; i++) {
        p = chercher(1, 0, 0, 0, 200);
        if (!p) continue;
        var ang2 = alea() * PI;
        S.push([f.cyl, M(p.x, 0, p.z, 0, ang2, PI / 2, 0.45, 5, 0.3), 0x3a2818]);
      }
    }
    if (g0 === 'briques') {
      for (i = 0; i < 3; i++) {
        p = chercher(1.6, 1.5, 0.8, 1, 200);
        if (!p) continue;
        briques(p.x, p.z, alea() * PI, 4 + Math.floor(alea() * 4));
      }
    }
    });

    // --- Petits décors partout (densité selon la qualité) ------------------------------------------------
    // Une colonne par passage : le chantier peut rendre la main entre deux colonnes.
    var poids = th.pet, noms = Object.keys(poids), total = 0, pasD = 0, gx2 = null;
    noms.forEach(function (n2) { total += poids[n2]; });
    etapes.push(function () {
      if (gx2 === null) { pasD = A.qualite > 1 ? 2.3 : 2.8; gx2 = minX - 22; }
      if (!(gx2 < maxX + 22)) return true;
      for (var gz2 = minZ - 22; gz2 < maxZ + 22; gz2 += pasD) {
        var x = gx2 + (alea() - 0.5) * pasD, z = gz2 + (alea() - 0.5) * pasD, d = dist(x, z);
        if (d > 24 || d < HL + 1.6) continue;
        if (!libre(x, z, 0.8)) continue;
        if (alea() < (d < HL + 4 ? 0.35 : 0.2)) continue;
        var r0 = alea() * total, type = noms[0];
        for (j = 0; j < noms.length; j++) { r0 -= poids[noms[j]]; if (r0 <= 0) { type = noms[j]; break; } }
        var hp2 = hauteur(x, z, 0.6), pres = d < HL + 3.2;
        if (type === 'herbe') { var hh2 = Math.min(pres ? 1.6 : 4.6, hp2); if (hh2 > 0.6) touffe(x, z, hh2); }
        else if (type === 'caillou') { var rc = pres ? 0.3 + alea() * 0.3 : 0.5 + alea() * 1.3; if (hauteur(x, z, rc) > rc * 0.5) caillou(x, z, rc, hauteur(x, z, rc)); }
        else if (type === 'champi') { var hc = Math.min(1 + alea() * 2.2, hp2); if (hc > 0.7) champignon(x, z, hc, Math.min(0.5 + alea() * 0.7, hc * 0.6), alea() < 0.55, alea() < 0.55 ? LUEURS[Math.floor(alea() * 4)] : 0xc8402a); }
        else if (type === 'fleur') { var hf = Math.min(1 + alea() * 2.4, hp2 - 0.3); if (hf > 0.6) fleur(x, z, hf, 0.6 + alea() * 0.5); }
        else if (type === 'feuille') { if (!pres) feuille(x, z, 1.6 + alea() * 2.4, alea() * PI * 2, FEUILLES[Math.floor(alea() * FEUILLES.length)]); }
        else if (type === 'mousse') { var rm = 0.6 + alea() * 1.1; if (hauteur(x, z, rm) > rm * 0.5) mousse(x, z, rm); }
        else if (type === 'gland') { if (hp2 > 1.2 && !pres) gland(x, z, 1 + alea() * 0.6); }
        else if (type === 'trefle') { var ht = Math.min(0.5 + alea() * 0.9, hp2 - 0.2); if (ht > 0.3) trefle(x, z, ht); }
        else if (type === 'laitue') { var rl = 1 + alea() * 0.8; if (!pres && hauteur(x, z, rl) > rl) laitue(x, z, rl); }
      }
      gx2 += pasD;
      return !(gx2 < maxX + 22);
    });

    // --- Réunion en quelques formes ----------------------------------------------------------------------
    // Les deux grandes fusions, par morceaux.
    var fS = null, fL = null, c3 = null;
    etapes.push(function (limite) { if (!S.length) return true; fS = fS || Fusion(S); return fS.avancer(limite); });
    etapes.push(function (limite) { if (!L.length) return true; fL = fL || Fusion(L); return fL.avancer(limite); });
    // Sphères englobantes calculées ici plutôt qu'au premier dessin (150 000 sommets à parcourir).
    etapes.push(function () { if (S.length) fS.geo().computeBoundingSphere(); });
    etapes.push(function () { if (L.length) fL.geo().computeBoundingSphere(); });
    etapes.push(function () {
    if (S.length) groupe.add(new T3.Mesh(fS.geo(), Mm.solide));
    if (L.length) groupe.add(new T3.Mesh(fL.geo(), Mm.lum));
    eau.forEach(function (m) { groupe.add(m); });
    // Flaques de lumière : des disques doux, ajoutés à la lumière du sol.
    var lumSol = [];
    P.forEach(function (q2) { lumSol.push([f.plan, M(q2[0], 0.05, q2[1], 0, 0, 0, q2[2] * 2, 1, q2[2] * 2), mel(0x000000, q2[3], q2[4] / 0.35)]); });
    var flaquesLum = new T3.Mesh(fusion(lumSol, { uv: true }), Mm.flaques);
    groupe.add(flaquesLum);

    // Lucioles géantes : corps sombre, ailes pâles, ventre qui brille et son halo (tournés vers la caméra).
    var nb = lanternes.length;
    var corps = new T3.InstancedMesh(fusion([[f.sph, M(0.2, 0, 0, 0, 0, 0, 0.32, 0.2, 0.2), 0x3a3428], [f.sph, M(0.5, 0.04, 0, 0, 0, 0, 0.15), 0x2a2420],
      [f.cyl6, entre([0.55, 0.1, 0.06], [0.75, 0.34, 0.16], 0.02), 0x2a2420], [f.cyl6, entre([0.55, 0.1, -0.06], [0.75, 0.34, -0.16], 0.02), 0x2a2420]]), Mm.solide, nb);
    var ventre = new T3.InstancedMesh(new T3.SphereGeometry(0.3, 12, 8), new T3.MeshBasicMaterial({ color: 0xf2ff8a }), nb);
    var ailes = new T3.InstancedMesh(fusion([[f.plan, M(0.12, 0.18, 0.34, 0, 0.3, 0, 0.55, 1, 0.42), 0xffffff], [f.plan, M(0.12, 0.18, -0.34, 0, -0.3, 0, 0.55, 1, 0.42), 0xffffff]], { uv: true }),
      additif(0xcfe8ff, { map: A.halo(), opacity: 0.45, side: T3.DoubleSide }), nb);
    var halo = new T3.InstancedMesh(new T3.PlaneGeometry(3.2, 3.2), additif(0xe8ff9a, { map: A.halo(), opacity: 0.75 }), nb);
    [corps, ventre, ailes, halo].forEach(function (m) { m.frustumCulled = false; groupe.add(m); });
    var tmp = new T3.Object3D();
    function majLanternes(t, el) {
      for (var a = 0; a < nb; a++) {
        var l = lanternes[a], y = l.h + Math.sin(t * 1.7 + l.ph) * 0.18, dx = Math.sin(t * 0.6 + l.ph) * 0.25, br = 0.8 + 0.2 * Math.sin(t * 3.1 + l.ph * 2);
        var rot = l.cote > 0 ? PI : 0;
        tmp.position.set(l.x + dx, y + 0.22, l.z); tmp.rotation.set(0, rot + Math.sin(t + l.ph) * 0.3, 0.25); tmp.scale.setScalar(1); tmp.updateMatrix();
        corps.setMatrixAt(a, tmp.matrix);
        tmp.rotation.set(Math.sin(t * 30 + a) * 0.5, rot, 0); tmp.updateMatrix(); ailes.setMatrixAt(a, tmp.matrix);
        tmp.position.set(l.x + dx - Math.cos(rot) * 0.15, y, l.z); tmp.rotation.set(0, 0, 0); tmp.scale.set(1.1, 0.85, 0.85); tmp.updateMatrix(); ventre.setMatrixAt(a, tmp.matrix);
        tmp.rotation.set(-el, 0, 0); tmp.scale.setScalar(br); tmp.updateMatrix(); halo.setMatrixAt(a, tmp.matrix);
      }
      corps.instanceMatrix.needsUpdate = true; ventre.instanceMatrix.needsUpdate = true; ailes.instanceMatrix.needsUpdate = true; halo.instanceMatrix.needsUpdate = true;
    }
    majLanternes(0, 0.9);

    c3 = { groupe: groupe, E: E, lanternes: lanternes, eau: eau, minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ,
      maj: function (o) {
        majLanternes(o.t, o.el);
        Mm.eau.map.offset.set(Math.sin(o.t * 0.12) * 0.2, o.t * 0.02);
        Mm.flaques.opacity = 0.9 + 0.1 * Math.sin(o.t * 2.3);
      } };
    });

    var n = 0;
    var ch = {
      fini: false, resultat: null, ca: ca,
      avancer: function (limite) {
        if (ch.fini) return true;
        while (n < etapes.length) {
          if (etapes[n](limite) !== false) n++;
          if (n < etapes.length && performance.now() >= limite) return false;
        }
        ch.fini = true; ch.resultat = c3;
        // Les listes de formes ne servent plus (le circuit fini les garderait sinon en mémoire).
        etapes = []; S = L = P = pris = fS = fL = null;
        return true;
      },
    };
    return ch;
  };
  // Circuit bâti d'un coup (affiche, essais).
  D.circuit = function (ca) { var ch = D.chantier(ca); ch.avancer(Infinity); return ch.resultat; };

  // =========================================================================================================
  // Obstacles d'un circuit (selon le masque de la carrière)
  // =========================================================================================================
  D.obstacles = function (P) {
    var f = formes(), Mm = matieres(), groupe = new T3.Group(), S = [], L = [], i, k, q;
    function point(s, d) { var r = O.pointPiste(P, s, d); return { x: r.x * K, z: r.y * K, a: Math.atan2(P.TY[r.g], P.TX[r.g]) }; }
    // Dalles turbo : plaques de chevrons tournées dans le sens de la course.
    var turbos = [];
    P.turbos.forEach(function (t) {
      var p = point(t.s, t.d);
      turbos.push([f.plan, M(p.x, 0.045, p.z, 0, -p.a - PI / 2, 0, 1.7, 1, 1.7), 0xffffff]);
      L.push([f.boite, M(p.x, 0.03, p.z, 0, -p.a, 0, 1.86, 0.02, 1.86), 0x8a5a00]);
    });
    var matTurbo = Mm.turbo;
    if (turbos.length) groupe.add(new T3.Mesh(fusion(turbos, { uv: true }), matTurbo));
    var haloT = [];
    P.turbos.forEach(function (t) { var p = point(t.s, t.d); haloT.push([f.plan, M(p.x, 0.06, p.z, 0, 0, 0, 3.6, 1, 3.6), 0xffb020]); });
    var matHaloT = additif(0xffffff, { vertexColors: true, map: A.halo(), opacity: 0.55 });
    if (haloT.length) groupe.add(new T3.Mesh(fusion(haloT, { uv: true }), matHaloT));
    // Brindilles : une branchette en travers, deux rameaux et une feuille.
    P.brindilles.forEach(function (b, n) {
      var p0 = point(b.s, b.d0 - 350), p1 = point(b.s, b.d1 + 350), y = 0.16;
      var bois = function (x2, y2, z2, nx, ny) { return mel(0x5a3a22, 0xc89a68, borne(ny * 0.6 + 0.3, 0, 1)); };
      S.push([f.cyl, entre([p0.x, y, p0.z], [p1.x, y + 0.05, p1.z], 0.15), bois]);
      for (k = 0; k < 2; k++) {
        var u = 0.3 + k * 0.4, bx = p0.x + (p1.x - p0.x) * u, bz = p0.z + (p1.z - p0.z) * u, sg = k ? 1 : -1;
        var ex = bx + Math.cos(p0.a) * sg * 0.9 + (p1.x - p0.x) * 0.06, ez = bz + Math.sin(p0.a) * sg * 0.9 + (p1.z - p0.z) * 0.06;
        S.push([f.cyl, entre([bx, y, bz], [ex, y + 0.12, ez], 0.07), bois]);
        S.push([f.sph, M(ex, y + 0.16, ez, 0, -p0.a, 0, 0.36, 0.04, 0.18), 0x5aa03a]);
      }
      S.push([f.sph, M(p0.x, y, p0.z, 0, 0, 0, 0.17), 0x8a6a48], [f.sph, M(p1.x, y + 0.05, p1.z, 0, 0, 0, 0.13), 0x8a6a48]);
    });
    // Cailloux : un gros galet et deux petits.
    P.cailloux.forEach(function (c) {
      var x = c.x * K, z = c.y * K, r = c.r * K;
      S.push([f.cail, M(x, r * 0.28, z, c.s % 3, c.s % 7, 0, r * 1.02, r * 0.78, r * 0.96), function (x2, y2, z2, nx, ny) { return mel(0x6e6a66, 0xf0ece2, borne(ny * 0.65 + 0.1, 0, 1)); }]);
      S.push([f.cail0, M(x + r * 1.1, 0.08, z + r * 0.4, 0, 0, 0, 0.18, 0.12, 0.16), 0x9a948a], [f.cail0, M(x - r * 0.9, 0.07, z - r * 0.8, 0, 1, 0, 0.14, 0.1, 0.12), 0x9a948a]);
      L.push([f.disque, M(x, 0.02, z, 0, 0, 0, r * 1.45), 0x0c0a0a]);
    });
    // Flaques : ellipses d'eau dans le sens de la piste, bord de boue.
    var flaques = [];
    P.flaques.forEach(function (fl) {
      var p = point(fl.s, fl.d), ls = fl.ls * K, ld = fl.ld * K;
      flaques.push([f.disque, M(p.x, 0.04, p.z, 0, -p.a, 0, ls, 1, ld), 0xffffff]);
      S.push([f.disque, M(p.x, 0.034, p.z, 0, -p.a, 0, ls + 0.28, 1, ld + 0.24), 0x4a3a2a]);
    });
    var matFlaque = new T3.MeshBasicMaterial({ color: 0xcfe2ff, map: textureEau(), transparent: true, opacity: 0.95, depthWrite: false });
    if (flaques.length) {
      var gf = fusion(flaques, { uv: true });
      // L'image de l'eau suit le monde (rides à la même taille partout).
      var pp = gf.attributes.position, uvf = gf.attributes.uv;
      for (i = 0; i < pp.count; i++) uvf.setXY(i, pp.getX(i) / 3, pp.getZ(i) / 3);
      groupe.add(new T3.Mesh(gf, matFlaque));
    }
    // Gouttes de rosée : un brin d'herbe arqué au-dessus de la piste, la goutte au bout, son ombre au sol.
    var gouttes = [];
    var matGoutte = new T3.MeshLambertMaterial({ color: 0xa8e4ff, emissive: 0x2a6a9a, transparent: true, opacity: 0.86 });
    var matOmbre = new T3.MeshBasicMaterial({ color: 0x061020, transparent: true, opacity: 0.4, depthWrite: false });
    P.gouttes.forEach(function (g, n) {
      var x = g.x * K, z = g.y * K, cote = g.d > 0 ? 1 : g.d < 0 ? -1 : (n % 2 ? 1 : -1);
      var base = point(g.s, cote * (O.HL + 2300)), H = 4.3;
      // Le brin : une suite de plats verts, du pied (hors de la piste) jusqu'au-dessus de la goutte.
      var pts = [];
      for (k = 0; k <= 10; k++) {
        var u = k / 10, bx = base.x + (x - base.x) * u, bz = base.z + (z - base.z) * u;
        pts.push([bx, H * Math.sin(u * PI * 0.62) / Math.sin(PI * 0.62) + 0.35 * Math.sin(u * PI) - (u > 0.85 ? (u - 0.85) * 1.5 : 0), bz]);
      }
      for (k = 0; k < 10; k++) {
        var w = 0.34 * (1 - k / 13);
        S.push([f.cyl6, entre(pts[k], pts[k + 1], 1), function (x2, y2) { return mel(0x2a6a2a, 0x9ae07a, borne(y2 / H, 0, 1)); }]);
        S[S.length - 1][1] = (function (m, ww) { var s = new T3.Matrix4().makeScale(ww, 1, ww * 0.35); return m.clone().multiply(s); })(S[S.length - 1][1], w);
      }
      var bout = pts[10];
      var goutte = maille(new T3.SphereGeometry(0.42, 16, 12), matGoutte, x, bout[1] - 0.5, z);
      var reflet = maille(f.sph, additif(0xffffff, { opacity: 0.8 }), -0.12, 0.14, -0.12); reflet.scale.set(0.1, 0.07, 0.07); goutte.add(reflet);
      groupe.add(goutte);
      var ombre = maille(new T3.CircleGeometry(O.GOUTTE_R * K, 32), matOmbre.clone(), x, 0.05, z); ombre.rotation.x = -PI / 2; groupe.add(ombre);
      var cercle = maille(new T3.RingGeometry(O.GOUTTE_R * K - 0.12, O.GOUTTE_R * K, 40), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false }), x, 0.06, z);
      cercle.rotation.x = -PI / 2; groupe.add(cercle);
      var eclabousse = maille(new T3.RingGeometry(0.7, 1, 32), additif(0xbfeaff, { opacity: 0 }), x, 0.07, z);
      eclabousse.rotation.x = -PI / 2; eclabousse.visible = false; groupe.add(eclabousse);
      gouttes.push({ g: g, x: x, z: z, y0: bout[1] - 0.5, goutte: goutte, ombre: ombre, cercle: cercle, eclabousse: eclabousse });
    });
    if (S.length) groupe.add(new T3.Mesh(fusion(S), Mm.solide));
    if (L.length) groupe.add(new T3.Mesh(fusion(L), Mm.lum));

    var AV = O.AVERT, PER0 = 20;
    function majGoutte(o, gt) {
      var g = gt.g, r = o.rel, per = g.per, f2 = ((r + g.ph) % per + per) % per;
      var prochaine = r + (per - f2), derniere = r - f2, actif = prochaine - per >= PER0 || derniere >= PER0;
      var avant = per - f2, tombe = derniere >= PER0 ? (r - derniere) : 999;
      var gm = gt.goutte, y = gt.y0, taille = 1, ombreF = 0.25, ombreO = 0.18, cercleO = 0.22, cercleC = 0xffffff;
      var annoncee = prochaine >= PER0 && avant <= AV;
      if (prochaine >= PER0 && avant < 4) {
        // Elle tombe.
        var u = 1 - avant / 4;
        y = gt.y0 - (gt.y0 - 0.35) * u * u;
        taille = 1;
      } else {
        // Elle grossit au bout du brin après chaque chute.
        taille = tombe < per ? borne(0.25 + tombe / (per * 0.55), 0.25, 1) : 1;
        if (annoncee) { var w = (1 - avant / AV); gm.position.x = gt.x + Math.sin(o.t * 40) * 0.04 * w; }
        else gm.position.x = gt.x;
      }
      if (annoncee) {
        var v = 1 - avant / AV;
        ombreF = 0.35 + 0.65 * v; ombreO = 0.3 + 0.35 * v;
        cercleO = 0.55 + 0.4 * Math.abs(Math.sin(o.t * 9)); cercleC = v > 0.5 ? 0xff7a3a : 0xffd080;
      }
      gm.position.y = y; gm.scale.setScalar(taille * 1.0);
      gm.visible = true;
      gt.ombre.scale.setScalar(ombreF); gt.ombre.material.opacity = ombreO;
      gt.cercle.material.opacity = cercleO; gt.cercle.material.color.setHex(cercleC);
      // Éclaboussure après la chute.
      if (tombe < 12) {
        var e2 = tombe / 12;
        gt.eclabousse.visible = true; gt.eclabousse.scale.setScalar(0.6 + e2 * 1.6); gt.eclabousse.material.opacity = 0.85 * (1 - e2);
      } else gt.eclabousse.visible = false;
      if (!actif && derniere < PER0) gm.position.y = gt.y0;
    }
    return { groupe: groupe, gouttes: gouttes,
      maj: function (o) {
        matTurbo.map.offset.y = ((matTurbo.map.offset.y - o.dt * 1.4) % 1 + 1) % 1;
        matTurbo.opacity = 0.82 + 0.16 * Math.sin(o.t * 6);
        matHaloT.opacity = 0.42 + 0.22 * Math.sin(o.t * 6);
        matFlaque.map.offset.set(o.t * 0.03, Math.sin(o.t * 0.4) * 0.05);
        for (var a = 0; a < gouttes.length; a++) majGoutte(o, gouttes[a]);
      } };
  };
})();
