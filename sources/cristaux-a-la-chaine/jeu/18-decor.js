/*
 * 18-decor (Cristaux à la Chaîne) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - mineur()      : un petit mineur casqué (casque et bretelles à la couleur de son équipe, lampe frontale
 *                    qui éclaire le sol devant lui), articulé pour courir, attraper, charger et culbuter ;
 *  - mine(e, nom)  : la mine d'une manche, bâtie une fois : sol de terre battue, tranchées boisées, rails,
 *                    passerelles, roche et ses cristaux géants qui brillent, étais et lampes, tunnels, machines
 *                    du bout des voies (trémies, fosses, entonnoirs, trieuses, monte-charge), pièces de la salle
 *                    (puits et son chevalement, géodes, piliers, grande trieuse, tour du monte-charge, caisses) ;
 *  - geoWagon(), geoCristal(taille), geoRoche() : les wagonnets et ce qu'ils portent (dessinés en nombre, une forme pour tous, par 20-scene) ;
 *  - hauteurRail() : la hauteur des rails le long d'une voie (ils plongent sous les passerelles, dans les fosses,
 *                    et montent du fond du monte-charge).
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le sol des quais est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI, K = 1 / 1000;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  // Formes partagées pendant qu'on bâtit une mine : la fusion les recopie sans les modifier, une boîte ou un
  // cylindre de mêmes mesures n'est donc fabriqué qu'une fois (rails, poteaux, étais, lampes, rochers).
  // La réserve est vidée à chaque mine : rien ne s'accumule d'une partie à l'autre.
  var PARTAGE = {};
  function partage(cle, f) { return PARTAGE[cle] || (PARTAGE[cle] = f()); }
  function boiteP(l, h, p) { return partage('b' + l + ',' + h + ',' + p, function () { return boite(l, h, p); }); }
  function cylP(r1, r2, h, s, ouvert) { return partage('c' + r1 + ',' + r2 + ',' + h + ',' + s + ',' + !!ouvert, function () { return cyl(r1, r2, h, s, ouvert); }); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  function sombre(c, f) { return A.melange(c, 0x000000, f); }
  function clair(c, f) { return A.melange(c, 0xffffff, f); }

  // Réunit des formes en une seule : même résultat que A.fusion (mêmes sommets, mêmes teintes, même ordre),
  // mais sans copier chaque forme ni remplir des tableaux qui grandissent. Une mine compte des milliers de
  // pièces : bâtie ainsi, elle ne gèle plus l'image à l'entrée dans la partie.
  var cF = new T3.Color(), mN = new T3.Object3D().normalMatrix;   // Matrix3 (non exportée par le Three.js réduit)
  function fusion(liste, o) {
    var avecUv = !!(o && o.uv), nv = 0, ni = 0, k;
    for (k = 0; k < liste.length; k++) { var g0 = liste[k][0], n0 = g0.attributes.position.count; nv += n0; ni += g0.index ? g0.index.count : n0; }
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), uv = avecUv ? new Float32Array(nv * 2) : null;
    var idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), base = 0, ii = 0;
    for (k = 0; k < liste.length; k++) {
      var x = liste[k], g = x[0], m = x[1], t = x[2], fn = typeof t === 'function';
      var Pa = g.attributes.position.array, Na = g.attributes.normal.array, Ua = g.attributes.uv ? g.attributes.uv.array : null;
      var n = g.attributes.position.count, e = m ? m.elements : null, ne = m ? mN.getNormalMatrix(m).elements : null, i, j;
      if (!fn) cF.setHex(t === undefined ? 0xffffff : t);
      for (i = 0; i < n; i++) {
        var a = 3 * i, b = 3 * (base + i), px = Pa[a], py = Pa[a + 1], pz = Pa[a + 2], nx = Na[a], ny = Na[a + 1], nz = Na[a + 2];
        if (e) {
          pos[b] = e[0] * px + e[4] * py + e[8] * pz + e[12]; pos[b + 1] = e[1] * px + e[5] * py + e[9] * pz + e[13]; pos[b + 2] = e[2] * px + e[6] * py + e[10] * pz + e[14];
          var qx = ne[0] * nx + ne[3] * ny + ne[6] * nz, qy = ne[1] * nx + ne[4] * ny + ne[7] * nz, qz = ne[2] * nx + ne[5] * ny + ne[8] * nz;
          var inv = 1 / (Math.sqrt(qx * qx + qy * qy + qz * qz) || 1);
          nor[b] = qx * inv; nor[b + 1] = qy * inv; nor[b + 2] = qz * inv;
        } else { pos[b] = px; pos[b + 1] = py; pos[b + 2] = pz; nor[b] = nx; nor[b + 1] = ny; nor[b + 2] = nz; }
        if (fn) cF.setHex(t(pos[b], pos[b + 1], pos[b + 2], nor[b], nor[b + 1], nor[b + 2]));
        col[b] = cF.r; col[b + 1] = cF.g; col[b + 2] = cF.b;
        if (avecUv && Ua) { uv[2 * (base + i)] = Ua[2 * i]; uv[2 * (base + i) + 1] = Ua[2 * i + 1]; }
      }
      if (g.index) { var Ia = g.index.array; for (j = 0; j < Ia.length; j++) idx[ii++] = Ia[j] + base; }
      else for (j = 0; j < n; j++) idx[ii++] = j + base;
      base += n;
    }
    var r = new T3.BufferGeometry();
    r.setAttribute('position', new T3.BufferAttribute(pos, 3));
    r.setAttribute('normal', new T3.BufferAttribute(nor, 3));
    r.setAttribute('color', new T3.BufferAttribute(col, 3));
    if (avecUv) r.setAttribute('uv', new T3.BufferAttribute(uv, 2));
    r.setIndex(new T3.BufferAttribute(idx, 1));
    return r;
  }

  // Profondeurs : fond des tranchées, dessus des rails, plongée sous une passerelle.
  // Le bord du wagonnet affleure le quai et tout son chargement dépasse (on le lit de haut). Sous une
  // passerelle, la voie plonge d'un coup, seulement là où l'on ne peut rien prendre (sousPont : 650 millièmes
  // du milieu de la passerelle ; tablier : 550) : un cristal qu'on peut attraper garde toujours sa taille.
  var TROU = -1.85, Y_RAIL = -0.6, CREUX = 1.1, HAUT_ROCHE = 1.5, HAUT_BORD = 1.85;
  var PLONGE_DEBUT = 660, PLONGE_FIN = 555;   // distance (millièmes) au milieu de la passerelle
  D.TROU = TROU; D.Y_RAIL = Y_RAIL;
  // Couleurs des cristaux portés (petit, moyen, gros) et de la roche piège : la taille se lit aussi à la couleur.
  D.COULEURS_CRISTAL = [0xffffff, 0x46e8ff, 0xc06bff, 0x3dff8e];
  D.COULEUR_PIEGE = 0xff3a22;

  // Couleurs de chaque mine : deux teintes de cristaux des parois, la lumière des lampes (chaude), la lueur du fond.
  var PALETTES = {
    puits: [0x3fe6ff, 0x7a6bff, 0xffc27a, 0x2a8cff],
    trieuse: [0xb06bff, 0x3fffc8, 0xffb36b, 0x8a4dff],
    tremies: [0x3dff9a, 0x3fb8ff, 0xffd08a, 0x22d07a],
    entonnoirs: [0xff4fd8, 0x6b8bff, 0xffc07a, 0xd23fb8],
    ascenseur: [0x4f8bff, 0x3fffe0, 0xffa860, 0x2f6bff],
    fosses: [0xff6bb0, 0xa86bff, 0xffc27a, 0xb56bff],
    piliers: [0x3fffd0, 0xff6bd8, 0xffcf8a, 0x22d0b0],
    geodes: [0xc26bff, 0x4fe8ff, 0xffbf80, 0x9a4dff],
  };
  D.palette = function (nom) { return PALETTES[nom] || PALETTES.puits; };

  // Hauteur (m) du dessus des rails de la voie V à l'abscisse s (millièmes). mine : MINES[ca].
  D.hauteurRail = function (mine, V, s) {
    // La plus forte des plongées (deux passerelles proches ne s'additionnent pas).
    var creux = 0, i, d, f;
    for (i = 0; i < V.ponts.length; i++) {
      d = Math.abs(s - V.ponts[i]);
      if (d < PLONGE_DEBUT) { f = Math.min(1, (PLONGE_DEBUT - d) / (PLONGE_DEBUT - PLONGE_FIN)); creux = Math.max(creux, CREUX * f * f * (3 - 2 * f)); }
    }
    if (mine.bout === 'fosse' && V.L - s < 600) { f = 1 - (V.L - s) / 600; creux = Math.max(creux, 1.9 * f * f); }
    if (mine.bout === 'ascenseur' && s < 1000) { f = 1 - s / 1000; creux = Math.max(creux, 1.7 * f * f); }
    return Y_RAIL - creux;
  };
  // Taille du chargement (1 : entière) : il rapetisse en entrant sous une passerelle (pour ne pas percer le
  // tablier) ou en descendant dans une fosse, jamais ailleurs (on lit sa valeur à sa taille).
  D.echelleCharge = function (mine, V, s) {
    var r = 1, i, d;
    for (i = 0; i < V.ponts.length; i++) {
      d = Math.abs(s - V.ponts[i]);
      if (d < PLONGE_DEBUT) r = Math.min(r, Math.max(0.3, (d - PLONGE_FIN) / (PLONGE_DEBUT - PLONGE_FIN)));
    }
    if (mine.bout === 'fosse' && V.L - s < 600) r = Math.min(r, 1 - 0.6 * (1 - (V.L - s) / 600));
    if (mine.bout === 'ascenseur' && s < 1000) r = Math.min(r, 1 - 0.6 * (1 - s / 1000));
    return r;
  };

  // --- Textures peintes par le code ------------------------------------------------------------------
  // Sol : terre battue et gravier, quelques planches posées, traces de roues (4 m de côté).
  var texSol = null;
  function textureSol() {
    if (texSol) return texSol;
    texSol = A.toile(512, function (c, n) {
      c.fillStyle = '#4a3e36'; c.fillRect(0, 0, n, n);
      var i, j;
      for (i = 0; i < 64; i++) for (j = 0; j < 64; j++) {
        var v = A.relief(i / 9, j / 9, 3), l = 52 + Math.floor(v * 40);
        c.fillStyle = 'rgb(' + (l + 14) + ',' + (l + 2) + ',' + (l - 6) + ')'; c.fillRect(i * 8, j * 8, 8, 8);
      }
      // Gravier.
      for (i = 0; i < 1400; i++) {
        var gx = hash(i * 3 + 1) * n, gy = hash(i * 7 + 2) * n, s = 1 + hash(i * 11) * 3, t = 40 + Math.floor(hash(i * 13) * 70);
        c.fillStyle = 'rgba(' + (t + 20) + ',' + (t + 12) + ',' + (t + 14) + ',0.8)'; c.fillRect(gx, gy, s, s);
      }
      // Petites pierres plus claires, avec leur ombre.
      for (i = 0; i < 90; i++) {
        var px = hash(i * 17 + 5) * n, py = hash(i * 19 + 3) * n, r = 3 + hash(i * 23) * 6;
        c.fillStyle = 'rgba(20,14,12,0.45)'; c.beginPath(); c.ellipse(px + 2, py + 2, r, r * 0.7, 0, 0, PI * 2); c.fill();
        c.fillStyle = 'rgb(' + (110 + Math.floor(hash(i) * 40)) + ',100,98)'; c.beginPath(); c.ellipse(px, py, r, r * 0.7, hash(i * 3) * 3, 0, PI * 2); c.fill();
      }
      // Paillettes de cristal.
      for (i = 0; i < 70; i++) {
        var cx = hash(i * 29 + 7) * n, cy = hash(i * 31 + 9) * n, col = ['120,240,255', '210,150,255', '140,255,190'][i % 3];
        c.fillStyle = 'rgba(' + col + ',0.75)'; c.fillRect(cx, cy, 2, 2);
      }
    });
    texSol.wrapS = texSol.wrapT = 1000;
    return texSol;
  }
  // Roche : strates violettes et brunes, fissures, éclats clairs (2 m de côté).
  var texRoche = null;
  function textureRoche() {
    if (texRoche) return texRoche;
    texRoche = A.toile(256, function (c, n) {
      var i, j;
      for (i = 0; i < 64; i++) for (j = 0; j < 64; j++) {
        var v = A.relief(i / 7, j / 3.5, 3), s = Math.sin(j / 5 + v * 4) * 0.5 + 0.5, l = 70 + Math.floor(v * 50 + s * 22);
        c.fillStyle = 'rgb(' + (l + 4) + ',' + (l - 8) + ',' + (l + 10) + ')'; c.fillRect(i * 4, j * 4, 4, 4);
      }
      c.strokeStyle = 'rgba(20,12,24,0.7)'; c.lineWidth = 2;
      for (i = 0; i < 14; i++) {
        var x = hash(i * 61 + 4) * n, y = hash(i * 17 + 8) * n;
        c.beginPath(); c.moveTo(x, y);
        for (j = 0; j < 5; j++) { x += (hash(i * 9 + j) - 0.5) * 34; y += (hash(i * 13 + j * 7) - 0.3) * 28; c.lineTo(x, y); }
        c.stroke();
      }
      for (i = 0; i < 60; i++) { c.fillStyle = 'rgba(220,210,240,0.35)'; c.fillRect(hash(i * 5 + 1) * n, hash(i * 7 + 3) * n, 3, 2); }
    });
    texRoche.wrapS = texRoche.wrapT = 1000;
    return texRoche;
  }
  // Planches (passerelles, tablier) : lames de bois, joints sombres, clous (1 m de côté, lames en travers).
  var texPlanches = null;
  function texturePlanches() {
    if (texPlanches) return texPlanches;
    texPlanches = A.toile(128, function (c, n) {
      var lame = n / 6;
      for (var i = 0; i < 6; i++) {
        var h = hash(i * 7 + 3), r = 120 + Math.floor(h * 40);
        c.fillStyle = 'rgb(' + r + ',' + Math.floor(r * 0.68) + ',' + Math.floor(r * 0.42) + ')'; c.fillRect(0, i * lame, n, lame);
        for (var k = 0; k < 12; k++) { c.fillStyle = 'rgba(60,35,20,0.25)'; c.fillRect(0, i * lame + hash(i * 13 + k) * lame, n, 1); }
        c.fillStyle = '#2a1a10'; c.fillRect(0, i * lame, n, 2);
        c.fillStyle = '#d8d0c0'; c.fillRect(6, i * lame + lame / 2 - 1, 3, 3); c.fillRect(n - 9, i * lame + lame / 2 - 1, 3, 3);
      }
    });
    texPlanches.wrapS = texPlanches.wrapT = 1000;
    return texPlanches;
  }

  // Uv d'une boîte à l'échelle de la texture (taille : côté de l'image en mètres).
  function uvBoite(geo, l, h, p, taille) {
    var u = geo.attributes.uv, t = taille || 2;
    for (var i = 0; i < u.count; i++) {
      var face = Math.floor(i / 4), su, sv;
      if (face < 2) { su = p / t; sv = h / t; } else if (face < 4) { su = l / t; sv = p / t; } else { su = l / t; sv = h / t; }
      u.setXY(i, u.getX(i) * su, u.getY(i) * sv);
    }
    return geo;
  }

  // --- Cristaux, roche piège, wagonnet ---------------------------------------------------------------
  // Un prisme à six pans et sa pointe, debout (base en 0, hauteur 1, rayon 1), facettes ombrées par la couleur
  // des sommets (gris : la couleur vient de chaque exemplaire).
  var prismeBase = null;
  function prisme() {
    if (prismeBase) return prismeBase;
    var corps = cyl(1, 0.92, 0.72, 6); corps.translate(0, 0.36, 0);
    var pointe = new T3.ConeGeometry(1, 0.28, 6); pointe.translate(0, 0.86, 0);
    prismeBase = fusion([[corps, null, facette], [pointe, null, facette]]);
    return prismeBase;
  }
  function facette(x, y, z, nx, ny, nz) {
    var a = Math.atan2(nz, nx), f = 0.55 + 0.45 * Math.abs(Math.cos(a * 3 + 0.4));
    var v = Math.min(1, f * (0.62 + 0.38 * y) + (ny > 0.3 ? 0.25 : 0));
    var g = Math.round(v * 255);
    return (g << 16) | (g << 8) | g;
  }
  // Un prisme posé en (x, y, z), penché vers (dx, dz) de inc, de rayon r et de longueur l.
  var qt = new T3.Quaternion(), vHaut = new T3.Vector3(0, 1, 0), vDir = new T3.Vector3(), vPos = new T3.Vector3(), vEch = new T3.Vector3();
  function matPrisme(x, y, z, dx, dy, dz, r, l) {
    vDir.set(dx, dy, dz).normalize();
    qt.setFromUnitVectors(vHaut, vDir);
    return new T3.Matrix4().compose(vPos.set(x, y, z), qt, vEch.set(r, l, r));
  }
  D.matPrisme = matPrisme;
  // Amas de cristaux pour les wagonnets : petit (un cristal), moyen (trois), gros (cinq, plus larges).
  var AMAS = {
    1: [[0, 0, 0, 0.1, 0.34]],
    2: [[0, 0, 0, 0.1, 0.44], [0.1, -0.03, 0.35, 0.075, 0.3], [-0.09, -0.02, -0.4, 0.07, 0.27]],
    3: [[0, 0, 0, 0.14, 0.62], [0.13, -0.03, 0.4, 0.1, 0.44], [-0.13, -0.03, -0.35, 0.1, 0.42], [0.05, -0.04, -0.15, 0.085, 0.34], [-0.06, -0.04, 0.12, 0.085, 0.32]],
  };
  // Le chargement est agrandi (ECHELLE_CHARGE) pour se lire de loin, vu d'en haut.
  var ECHELLE_CHARGE = 1.7;
  D.geoCristal = function (taille) {
    var l = AMAS[taille] || AMAS[1];
    // Les cristaux s'écartent en travers du wagonnet (x), presque pas dans sa longueur (z) : le chargement
    // reste court le long de la voie et passe sous les passerelles.
    var g = fusion(l.map(function (p, i) {
      var a = i * 2.4 + 0.5, inc = i ? 0.45 : 0.08;
      return [prisme(), matPrisme(p[0], p[1], p[2] * 0.25, Math.sin(a) * inc + p[0] * 1.6, 1, Math.cos(a) * inc * 0.25 + p[2] * 0.12, p[3], p[4]), 0xffffff];
    }));
    g.scale(ECHELLE_CHARGE, ECHELLE_CHARGE, ECHELLE_CHARGE);
    return g;
  };
  // Roche piège : bloc noir et bosselé, veiné de rouge qui luit (matière sans lumière : le rouge brille dans le noir).
  D.geoRoche = function () {
    var g = new T3.IcosahedronGeometry(0.22, 2), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 0.82 + 0.3 * A.relief(x * 9 + 3, z * 9 + y * 7, 2);
      p.setXYZ(i, x * f, y * f * 0.85, z * f);
    }
    g.computeVertexNormals();
    var f = fusion([[g, null, function (x, y, z) {
      var v = A.relief(x * 14 + y * 5, z * 14 - y * 6, 2), fil = Math.abs(v - 0.5);
      if (fil < 0.045) return 0xff4a1e;
      if (fil < 0.08) return 0x7a1408;
      return y > 0.1 ? 0x2a2228 : 0x161216;
    }]]);
    f.scale(ECHELLE_CHARGE, ECHELLE_CHARGE, ECHELLE_CHARGE);
    return f;
  };
  // Wagonnet : caisse de bois cerclée de fer, ouverte dessus, quatre roues ; origine sur le dessus des rails,
  // z local = sens de la marche. Un tas de gravier au fond (on y pose ce qu'il porte).
  D.HAUT_CHARGE = 0.44;
  D.geoWagon = function () {
    var BOIS = 0x8a5a34, BOIS2 = 0x6e4426, FER = 0x4a4f5c, FER2 = 0x30333c, l = [];
    l.push([boite(0.62, 0.05, 0.86), M(0, 0.17, 0), BOIS2]);
    l.push([boite(0.04, 0.32, 0.86), M(0.31, 0.33, 0), BOIS]);
    l.push([boite(0.04, 0.32, 0.86), M(-0.31, 0.33, 0), BOIS]);
    l.push([boite(0.62, 0.32, 0.04), M(0, 0.33, 0.43), BOIS2]);
    l.push([boite(0.62, 0.32, 0.04), M(0, 0.33, -0.43), BOIS2]);
    // Cerclages de fer : le haut des parois, deux bandes autour, les coins.
    l.push([boite(0.68, 0.035, 0.05), M(0, 0.495, 0.44), FER]); l.push([boite(0.68, 0.035, 0.05), M(0, 0.495, -0.44), FER]);
    l.push([boite(0.05, 0.035, 0.92), M(0.325, 0.495, 0), FER]); l.push([boite(0.05, 0.035, 0.92), M(-0.325, 0.495, 0), FER]);
    for (var b = -1; b <= 1; b += 2) {
      l.push([boite(0.66, 0.3, 0.035), M(0, 0.33, b * 0.22), FER2]);
      l.push([boite(0.05, 0.34, 0.05), M(0.32, 0.33, b * 0.43), FER]); l.push([boite(0.05, 0.34, 0.05), M(-0.32, 0.33, b * 0.43), FER]);
    }
    // Gravier au fond.
    l.push([boite(0.56, 0.12, 0.8), M(0, 0.25, 0), 0x3a302a]);
    // Roues et essieux, attelages.
    for (var r = -1; r <= 1; r += 2) {
      l.push([cyl(0.025, 0.025, 0.6, 6), M(0, 0.1, r * 0.28, 0, 0, PI / 2), FER2]);
      for (var s = -1; s <= 1; s += 2) {
        l.push([cyl(0.1, 0.1, 0.05, 14), M(s * 0.27, 0.1, r * 0.28, 0, 0, PI / 2), FER2]);
        l.push([cyl(0.045, 0.045, 0.06, 8), M(s * 0.27, 0.1, r * 0.28, 0, 0, PI / 2), 0x8a8f9c]);
      }
      l.push([boite(0.08, 0.06, 0.12), M(0, 0.2, r * 0.5), FER]);
    }
    // Agrandi pour se lire de haut : plus long, un peu plus large (il tient dans la tranchée de 0,86 m).
    var g = fusion(l);
    g.scale(1.2, 1.15, 1.4);
    return g;
  };

  // --- Mineur -----------------------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      bassin: cyl(0.17, 0.16, 0.2, 14),
      torse: cyl(0.2, 0.18, 0.5, 14),
      epaules: new T3.SphereGeometry(0.205, 14, 8, 0, PI * 2, 0, PI / 2),
      bretelle: boite(0.055, 0.5, 0.42),
      bande: cyl(0.205, 0.205, 0.05, 16, true),
      ceinture: cyl(0.185, 0.185, 0.06, 16),
      boucle: boite(0.07, 0.05, 0.02),
      foulard: cyl(0.13, 0.15, 0.08, 14),
      tete: new T3.SphereGeometry(0.16, 16, 12),
      oeil: new T3.SphereGeometry(0.024, 8, 6),
      nez: new T3.SphereGeometry(0.03, 8, 6),
      joue: new T3.SphereGeometry(0.03, 8, 6),
      casque: new T3.SphereGeometry(0.19, 18, 10, 0, PI * 2, 0, PI * 0.5),
      bordCasque: cyl(0.22, 0.22, 0.025, 20),
      visiere: boite(0.26, 0.025, 0.12),
      arete: boite(0.05, 0.05, 0.36),
      cretes: new T3.SphereGeometry(0.05, 10, 8),
      boitier: boite(0.1, 0.075, 0.06),
      ampoule: cyl(0.032, 0.032, 0.025, 12),
      bras: cyl(0.062, 0.055, 0.5, 10),
      gant: new T3.SphereGeometry(0.07, 10, 8),
      jambe: cyl(0.085, 0.072, 0.56, 10),
      botte: boite(0.14, 0.16, 0.27),
      sac: boite(0.26, 0.3, 0.13),
      manche: cyl(0.018, 0.018, 0.7, 6),
      pic: boite(0.42, 0.04, 0.035),
      etoile: new T3.IcosahedronGeometry(0.058, 0),
    };
  }
  var ECHELLE = 1.2;
  D.ECHELLE = ECHELLE;
  var COMBIS = [0x5b6478, 0x6e5a44, 0x55644c, 0x5e4c66];
  var PEAUX = [0xf2c9a4, 0xd9a07a, 0xa8714d, 0x7a4f36];
  D.mineur = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), dir = new T3.Group(), pivot = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(pivot); pivot.add(corps);
    dir.scale.setScalar(ECHELLE);
    pivot.position.y = 0.75; corps.position.y = -0.75;
    // Matières : la combinaison (gants, bottes, sac en sombre par la couleur des sommets), la peau, le casque à la
    // couleur de l'équipe (un peu lumineux : on le lit dans la pénombre), et les bandes lumineuses de l'équipe.
    var combi = A.matiere(0x5b6478, { vertexColors: true, bord: 0.45, teinteBord: 0xffd6a8 });
    var peau = A.matiere(0xf2c9a4, { vertexColors: true, bord: 0.25, teinteBord: 0xffe0c0 });
    var casqueM = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.5, teinteBord: 0xffffff, emissive: 0x000000 });
    var bandeM = new T3.MeshBasicMaterial({ color: 0x3d8bff });
    var CLAIR = 0xffffff, SOMBRE = 0x2b2622, CUIR = 0x4a3426, FER = 0x6a6e78;
    function piece(parent, mat, l, ombre) {
      var m = new T3.Mesh(fusion(l.map(function (x) { return [x[0], x[1], x[2] === undefined ? CLAIR : x[2]]; })), mat);
      m.castShadow = !!ombre; parent.add(m); return m;
    }
    // Tronc : bassin, torse (pivot aux hanches), ceinture, sac au dos ; bretelles et bande à la couleur de l'équipe.
    piece(corps, combi, [[formes.bassin, M(0, 0.66, 0)], [formes.ceinture, M(0, 0.74, 0), CUIR], [formes.boucle, M(0, 0.74, 0.185), 0xb8bcc8]], true);
    var torse = new T3.Group(); torse.position.y = 0.72; corps.add(torse);
    piece(torse, combi, [[formes.torse, M(0, 0.25, 0)], [formes.epaules, M(0, 0.48, 0, 0, 0, 0, 1, 0.45, 0.85)],
      [formes.sac, M(0, 0.27, -0.22), CUIR]], true);
    var pioche = piece(torse, combi, [[formes.manche, M(0.05, 0.3, -0.3, 0, 0, 0.5), 0x8a5a34], [formes.pic, M(0.21, 0.6, -0.3, 0, 0, 0.5), FER]]);
    piece(torse, bandeM, [[formes.bretelle, M(0.09, 0.25, 0.012, 0, 0, 0, 1, 1, 0.97)], [formes.bretelle, M(-0.09, 0.25, 0.012, 0, 0, 0, 1, 1, 0.97)],
      [formes.bande, M(0, 0.12, 0, 0, 0, 0, 1, 1, 1)]]);
    // Tête de dessin animé : yeux en points, petit nez rond ; foulard ; casque et sa lampe frontale.
    var tete = new T3.Group(); tete.position.y = 0.66; torse.add(tete);
    piece(tete, peau, [[formes.tete, M(0, 0.0, 0.0)], [formes.nez, M(0, -0.01, 0.16), 0xe8a88a],
      [formes.oeil, M(0.058, 0.035, 0.138), 0x1a1418], [formes.oeil, M(-0.058, 0.035, 0.138), 0x1a1418],
      [formes.joue, M(0.1, -0.03, 0.115, 0, 0, 0, 1, 0.6, 0.4), 0xf08a8a], [formes.joue, M(-0.1, -0.03, 0.115, 0, 0, 0, 1, 0.6, 0.4), 0xf08a8a]], true);
    var foulard = piece(tete, bandeM, [[formes.foulard, M(0, -0.16, 0)]]);
    var casqueBas = piece(tete, casqueM, [[formes.casque, M(0, 0.04, 0)], [formes.bordCasque, M(0, 0.045, 0)]], true);
    var coiffes = [
      [[formes.visiere, M(0, 0.05, 0.2, 0.15, 0, 0)]],
      [[formes.arete, M(0, 0.2, -0.02)]],
      [[formes.visiere, M(0, 0.05, 0.2, 0.15, 0, 0, 1.2, 1, 1.3)], [formes.visiere, M(0, 0.05, -0.19, -0.15, 0, 0, 1.1, 1, 0.9)]],
      [[formes.cretes, M(0, 0.23, 0)], [formes.arete, M(0, 0.17, 0, 0, 0, 0, 0.6, 0.6, 0.8)]],
    ].map(function (l) { var c = new T3.Group(); piece(c, casqueM, l, true); tete.add(c); return c; });
    // Lampe frontale : boîtier, ampoule blanche, faisceau, et la tache de lumière au sol devant lui.
    piece(tete, combi, [[formes.boitier, M(0, 0.12, 0.185), SOMBRE]]);
    var ampoule = maille(formes.ampoule, new T3.MeshBasicMaterial({ color: 0xfff6e0 }), 0, 0.12, 0.218);
    ampoule.rotation.x = PI / 2; tete.add(ampoule);
    var geoF = cyl(0.05, 0.34, 1.1, 14, true); geoF.translate(0, -0.55, 0);
    var faisceau = maille(geoF, additif(0xfff0cc, { opacity: 0.1, side: T3.DoubleSide }), 0, 0.12, 0.23);
    faisceau.rotation.x = -PI / 2 - 0.55; tete.add(faisceau);
    var tache = maille(new T3.PlaneGeometry(1.5, 1.9), additif(0xffe6b8, { map: A.halo(), opacity: 0.42 }), 0, 0.018 / ECHELLE, 1.05);
    tache.rotation.x = -PI / 2; dir.add(tache);
    // Bras (pivot à l'épaule) et jambes (pivot à la hanche).
    function bras(x) {
      var m = new T3.Group(); m.position.set(x, 0.45, 0); torse.add(m);
      piece(m, combi, [[formes.bras, M(0, -0.25, 0)], [formes.gant, M(0, -0.52, 0), CUIR]], true);
      return m;
    }
    function jambe(x) {
      var m = new T3.Group(); m.position.set(x, 0.62, 0); corps.add(m);
      piece(m, combi, [[formes.jambe, M(0, -0.28, 0)], [formes.botte, M(0, -0.55, 0.03), SOMBRE]], true);
      return m;
    }
    var brasG = bras(-0.255), brasD = bras(0.255), jambeG = jambe(-0.1), jambeD = jambe(0.1);
    // Étoiles de la culbute, qui tournent au-dessus de la tête.
    var etoiles = new T3.Group(); etoiles.position.y = 2.05;
    var matEtoile = new T3.MeshBasicMaterial({ color: 0xeaf6ff });
    for (var s = 0; s < 5; s++) etoiles.add(maille(formes.etoile, matEtoile, Math.cos(s * PI * 0.4) * 0.26, 0, Math.sin(s * PI * 0.4) * 0.26));
    etoiles.visible = false; g.add(etoiles);
    // Étincelles rouges de la roche piège (mineur étourdi).
    var crepite = new T3.Group(); crepite.position.y = 1.9;
    var matCrepite = additif(D.COULEUR_PIEGE, { opacity: 0.95 });
    for (s = 0; s < 6; s++) crepite.add(maille(new T3.IcosahedronGeometry(0.04, 0), matCrepite, Math.cos(s * PI / 3) * 0.3, (s & 1) * 0.08, Math.sin(s * PI / 3) * 0.3));
    crepite.visible = false; g.add(crepite);
    // Traînée de la charge.
    var trainee = new T3.Group();
    var matTrainee = additif(0x3d8bff, { opacity: 0, map: A.halo(), side: T3.DoubleSide });
    for (var t = 0; t < 2; t++) { var pl = maille(new T3.PlaneGeometry(0.7, 2.2), matTrainee, (t ? 0.16 : -0.16), 0.75 + t * 0.12, -1.1); pl.rotation.x = -PI / 2; trainee.add(pl); }
    trainee.visible = false; dir.add(trainee);
    // Ombre ronde (appareil sans ombres portées), anneau, lueur à la couleur de l'équipe.
    var ombre = maille(new T3.CircleGeometry(0.34, 18), new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.42, 0.52, 32), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(new T3.PlaneGeometry(1.8, 1.8), additif(0x3d8bff, { map: A.halo(), opacity: 0.35 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, pivot: pivot, corps: corps, torse: torse, tete: tete, coiffes: coiffes, brasG: brasG, brasD: brasD, jambeG: jambeG, jambeD: jambeD,
      combi: combi, peau: peau, casqueM: casqueM, bandeM: bandeM, pioche: pioche, foulard: foulard, casqueBas: casqueBas,
      etoiles: etoiles, crepite: crepite, trainee: trainee, matTrainee: matTrainee, faisceau: faisceau, tache: tache,
      ombre: ombre, anneau: anneau, lueur: lueur, phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, couleur: -1, prise: -9 };
  };
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.casqueM.color.setHex(couleur); p.casqueM.emissive.setHex(sombre(couleur, 0.72));
      p.bandeM.color.setHex(couleur); p.matTrainee.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.coiffes.forEach(function (c, i) { c.visible = i === (st & 3); });
      p.combi.color.setHex(COMBIS[(st >> 2) & 3]);
      p.peau.color.setHex(PEAUX[(st >> 4) & 3]);
      p.pioche.visible = ((st * 7) & 4) === 0;
    }
  };

  // --- La mine d'une manche ------------------------------------------------------------------------------
  // Listes fusionnées : sol (texturé), roche (texturée), solide (bois, fer, pierre), lum (lumineux : cristaux,
  // ampoules), taches (lumière couchée au sol), lueurs (points de halo), noirs (ouvertures sombres) ; pièces animées
  // (roues, cages, seaux, engrenages).
  D.mine = function (e, nom) {
    var g = O.geo(e), mine = O.MINES[e.ca], P = D.palette(nom), H = O.DEMI * K, grp = new T3.Group();
    var L = { roche: [], solide: [], lum: [], taches: [], lueurs: [], lueursG: [], noirs: [], anims: [] };
    var ob = g.ob, i, k, v;
    // Boîtes et cylindres de la mine : formes partagées (voir PARTAGE).
    PARTAGE = {};
    var boite = boiteP, cyl = cylP;
    function dedans(x, y, marge) {
      // (x, y) en millièmes : dans une boîte de roche ou une tranchée (marge en plus), ou hors de la mine ?
      if (Math.abs(x) > O.DEMI || Math.abs(y) > O.DEMI) return 2;
      for (var u = 0; u < ob.length; u += 6) {
        if (ob[u] !== 0 || (ob[u + 5] !== 0 && ob[u + 5] !== -1)) continue;
        var m = ob[u + 5] === -1 ? marge : 0;
        if (Math.abs(x - ob[u + 1]) <= ob[u + 3] + m && Math.abs(y - ob[u + 2]) <= ob[u + 4] + m) return ob[u + 5] === -1 ? 3 : 1;
      }
      return 0;
    }
    function lampe(x, y, z, couleur, sol) {
      L.lum.push([partage('lampe', function () { return new T3.SphereGeometry(0.07, 10, 8); }), M(x, y, z), 0xfff4d8]);
      L.lueurs.push([x, y, z, couleur || P[2]]);
      if (sol !== false) L.taches.push([x, z, 2.6, 2.6, couleur || P[2], 0.32]);
    }
    // Amas de cristaux géants (pied en x, y, z ; penchés vers dx, dz), couleur c. Leur éclat est voilé :
    // les cristaux des wagonnets, purs et entourés d'un halo, doivent ressortir sur ceux du décor.
    function amas(x, y, z, dx, dz, taille, c, n) {
      n = n || 4; c = A.melange(c, 0x4a4060, 0.48);
      for (var j = 0; j < n; j++) {
        var a = j * 2.3 + x * 3 + z * 5, inc = j ? 0.5 + hash(j + x * 7) * 0.5 : 0.15;
        var r = taille * (j ? 0.55 + hash(j * 3 + z) * 0.3 : 1) * 0.18, l = taille * (j ? 0.5 + hash(j * 5 + x) * 0.35 : 1);
        L.lum.push([prisme(), matPrisme(x + Math.cos(a) * r * 0.8, y, z + Math.sin(a) * r * 0.8, dx + Math.cos(a) * inc, 1, dz + Math.sin(a) * inc, r, l), j % 3 === 2 ? clair(c, 0.35) : c]);
      }
      L.lueursG.push([x + dx * taille * 0.3, y + taille * 0.35, z + dz * taille * 0.3, c]);
    }

    // Sol : rectangles découpés par les tranchées (hors roche et hors passerelles), en terre battue.
    var xs = [-O.DEMI, O.DEMI], ys = [-O.DEMI, O.DEMI];
    for (i = 0; i < ob.length; i += 6) {
      if (ob[i + 5] === -1 || ob[i + 5] === 0) { xs.push(ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); ys.push(ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); }
    }
    for (i = 0; i < g.ponts.length; i += 6) { xs.push(g.ponts[i + 2] - g.ponts[i + 4], g.ponts[i + 2] + g.ponts[i + 4]); ys.push(g.ponts[i + 3] - g.ponts[i + 5], g.ponts[i + 3] + g.ponts[i + 5]); }
    function trier(l) { l = l.filter(function (x) { return x >= -O.DEMI && x <= O.DEMI; }).sort(function (a, b) { return a - b; }); return l.filter(function (x, j) { return !j || x !== l[j - 1]; }); }
    xs = trier(xs); ys = trier(ys);
    var pos = [], uv = [], idx = [], nb = 0;
    for (i = 0; i + 1 < xs.length; i++) for (k = 0; k + 1 < ys.length; k++) {
      var cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[k] + ys[k + 1]) / 2;
      if (dedans(cx, cy, 0)) continue;
      if (O.surPont(g, cx, cy)) continue;
      var x0 = xs[i] * K, x1 = xs[i + 1] * K, z0 = ys[k] * K, z1 = ys[k + 1] * K;
      pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0);
      uv.push(x0 / 4, -z0 / 4, x0 / 4, -z1 / 4, x1 / 4, -z1 / 4, x1 / 4, -z0 / 4);
      idx.push(nb, nb + 1, nb + 2, nb, nb + 2, nb + 3); nb += 4;
    }
    var geoSol = new T3.BufferGeometry();
    geoSol.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    geoSol.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    geoSol.setIndex(idx); geoSol.computeVertexNormals();
    var sol = maille(geoSol, A.matiere(0xc8b8a8, { map: textureSol(), bord: 0 }));
    sol.receiveShadow = true; grp.add(sol);

    // Tranchées : parois boisées, fond, ballast, traverses et rails qui suivent le profil de la voie.
    var BOIS = 0x7a5232, BOIS2 = 0x5e3d24, FER = 0x9aa0ad, FER2 = 0x3e3a38, BALLAST = 0x4a4240;
    g.voies.forEach(function (V) {
      var p0 = O.pointVoie(V, 0), ux = O.DIR[0], uz = O.DIR[1], Lm = V.L * K, ax = Math.abs(ux) > 0;
      var mx = (p0[0] * K) + ux * Lm / 2, mz = (p0[1] * K) + uz * Lm / 2, tw = O.TW * K;
      var px = -uz, pz = ux;   // en travers
      // Fond, parois (trois lames de chaque côté) et poteaux.
      // Fond (raccourci là où la voie plonge dans une fosse ou monte du puits du monte-charge : un trou noir dessous).
      var c0 = mine.bout === 'ascenseur' ? 0.9 : 0, c1 = mine.bout === 'fosse' ? 0.55 : 0, Lf = Lm - c0 - c1, mf = c0 + Lf / 2;
      L.solide.push([boite(ax ? Lf : 2 * tw, 0.05, ax ? 2 * tw : Lf), M(p0[0] * K + ux * mf, TROU, p0[1] * K + uz * mf), 0x2a2220]);
      if (c0 || c1) {
        var mt = c0 ? c0 / 2 : Lm - c1 / 2, lt = c0 || c1;
        L.noirs.push([boite(ax ? lt : 2 * tw, 3.2 + TROU, ax ? 2 * tw : lt), M(p0[0] * K + ux * mt, (TROU - 3.2) / 2, p0[1] * K + uz * mt)]);
      }
      [0, V.L].forEach(function (sb, j) {
        var pb = O.pointVoie(V, sb), bas = (c1 && j === 1) || (c0 && j === 0) ? -3.2 : TROU - 0.05, sg = j ? 0.02 : -0.02;
        L.noirs.push([boite(ax ? 0.04 : 2 * tw, -bas, ax ? 2 * tw : 0.04), M(pb[0] * K + ux * sg, bas / 2, pb[1] * K + uz * sg)]);
      });
      for (var c = -1; c <= 1; c += 2) {
        for (var la = 0; TROU + 0.04 + la * 0.45 < -0.05; la++) {
          var yy = Math.min(TROU + 0.25 + la * 0.45, -0.21), teinte = la & 1 ? BOIS : BOIS2;
          L.solide.push([boite(ax ? Lm : 0.05, 0.42, ax ? 0.05 : Lm), M(mx + px * c * (tw - 0.025), yy, mz + pz * c * (tw - 0.025)), teinte]);
        }
        for (var q = 0; q <= Lm; q += 1.2) {
          var qx = p0[0] * K + ux * q, qz = p0[1] * K + uz * q;
          L.solide.push([boite(0.1, -TROU + 0.06, 0.1), M(qx + px * c * (tw - 0.06), TROU / 2 + 0.03, qz + pz * c * (tw - 0.06)), BOIS2]);
        }
        // Bordure de bois sur le quai, le long de la tranchée.
        L.solide.push([boite(ax ? Lm : 0.12, 0.06, ax ? 0.12 : Lm), M(mx + px * c * (tw + 0.06), 0.03, mz + pz * c * (tw + 0.06)), 0x6a4a30]);
      }
      // Profil : un point tous les 25 cm.
      var pts = [];
      for (var s = 0; s <= V.L + 1; s += 250) { var ss = Math.min(s, V.L), pp = O.pointVoie(V, ss); pts.push([pp[0] * K, D.hauteurRail(mine, V, ss), pp[1] * K]); }
      // Rails et ballast : un morceau par pente ; sur le plat (la voie est droite), une seule barre jusqu'à la
      // prochaine plongée.
      for (k = 0; k + 1 < pts.length; ) {
        var k2 = k + 1;
        if (pts[k2][1] === pts[k][1]) while (k2 + 1 < pts.length && pts[k2 + 1][1] === pts[k][1]) k2++;
        var a = pts[k], b = pts[k2];
        for (var r = -1; r <= 1; r += 2) L.solide.push(barre(a[0] + px * r * 0.32, a[1] - 0.03, a[2] + pz * r * 0.32, b[0] + px * r * 0.32, b[1] - 0.03, b[2] + pz * r * 0.32, 0.05, 0.06, FER));
        L.solide.push(barre(a[0], a[1] - 0.17, a[2], b[0], b[1] - 0.17, b[2], 0.78, 0.16, BALLAST));
        k = k2;
      }
      // Traverses : une tous les 50 cm.
      for (k = 0; k + 1 < pts.length; k += 2) {
        var t2 = [(pts[k][0] + pts[k + 1][0]) / 2, (pts[k][1] + pts[k + 1][1]) / 2, (pts[k][2] + pts[k + 1][2]) / 2];
        L.solide.push([boite(ax ? 0.12 : 0.76, 0.06, ax ? 0.76 : 0.12), M(t2[0], t2[1] - 0.09, t2[2]), FER2]);
      }
    });
    // Passerelles : tablier de planches, poutres de rive, rambardes ; dessous, le noir où plongent les wagonnets.
    var matPont = A.matiere(0xffffff, { map: texturePlanches(), bord: 0.2, teinteBord: P[2] });
    var lp = [];
    for (i = 0; i < g.ponts.length; i += 6) {
      var bx = g.ponts[i + 2] * K, bz = g.ponts[i + 3] * K, hx = g.ponts[i + 4] * K, hz = g.ponts[i + 5] * K;
      var long = hx > hz;    // le long de la voie
      lp.push([uvBoite(new T3.BoxGeometry(2 * hx + 0.1, 0.08, 2 * hz + 0.1), 2 * hx + 0.1, 0.08, 2 * hz + 0.1, 1), M(bx, -0.035, bz), 0xffffff]);
      L.noirs.push([boite(2 * hx - 0.02, -TROU - 0.12, 2 * hz - 0.02), M(bx, TROU / 2 - 0.08, bz)]);
      // Rambardes aux deux bords du tablier (le long de la voie, de part et d'autre de la tranchée).
      for (var c2 = -1; c2 <= 1; c2 += 2) {
        var rx = long ? bx + c2 * (hx - 0.05) : bx, rz = long ? bz : bz + c2 * (hz - 0.05);
        var lx = long ? 0.06 : 2 * hx, lz = long ? 2 * hz : 0.06;
        // La rambarde est au-dessus de la tranchée, entre les quais : poteaux aux deux bouts, main courante.
        L.solide.push([boite(long ? 0.06 : 0.06, 0.62, long ? 0.06 : 0.06), M(rx + (long ? 0 : -hx + 0.05), 0.31, rz + (long ? -hz + 0.05 : 0)), BOIS2]);
        L.solide.push([boite(long ? 0.06 : 0.06, 0.62, long ? 0.06 : 0.06), M(rx + (long ? 0 : hx - 0.05), 0.31, rz + (long ? hz - 0.05 : 0)), BOIS2]);
        L.solide.push([boite(lx, 0.05, lz), M(rx, 0.6, rz), BOIS]);
        L.solide.push([boite(lx, 0.035, lz), M(rx, 0.32, rz), BOIS2]);
      }
    }
    if (lp.length) { var pont = maille(fusion(lp, { uv: true }), matPont); pont.receiveShadow = true; grp.add(pont); }

    // Roche : les boîtes de roche de la mine, et quatre grandes masses autour (au-delà des parois).
    var BLOCS = [];
    for (i = 0; i < ob.length; i += 6) if (ob[i] === 0 && ob[i + 5] === 0) BLOCS.push([ob[i + 1] * K, ob[i + 2] * K, ob[i + 3] * K, ob[i + 4] * K, HAUT_ROCHE]);
    var EXT = 40;
    BLOCS.push([0, -H - EXT / 2, H + EXT, EXT / 2, HAUT_BORD], [0, H + EXT / 2, H + EXT, EXT / 2, HAUT_BORD],
      [-H - EXT / 2, 0, EXT / 2, H, HAUT_BORD], [H + EXT / 2, 0, EXT / 2, H, HAUT_BORD]);
    BLOCS.forEach(function (b) {
      var l = 2 * b[2], p = 2 * b[3], h = b[4] + 1;
      L.roche.push([uvBoite(new T3.BoxGeometry(l, h, p), l, h, p, 2), M(b[0], b[4] - h / 2, b[1]), function (x, y, z, nx, ny) { return ny > 0.5 ? 0x8c8296 : y > b[4] - 0.4 ? 0xc0b6c8 : 0xa89eb0; }]);
    });
    // Faces de roche tournées vers la mine : rochers à demi enfoncés, cristaux géants, étais et lampes.
    var faces = [];
    BLOCS.forEach(function (b, bi) {
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (n) {
        var fx = b[0] + n[0] * b[2], fz = b[1] + n[1] * b[3], len = n[0] ? 2 * b[3] : 2 * b[2];
        var tx = n[0] ? 0 : 1, tz = n[0] ? 1 : 0;
        for (var t = -len / 2 + 0.4; t <= len / 2 - 0.4; t += 0.45) {
          var x = fx + tx * t, z = fz + tz * t;
          if (Math.abs(x) > H + 0.01 || Math.abs(z) > H + 0.01) continue;
          if (dedans(Math.round((x + n[0] * 0.3) * 1000), Math.round((z + n[1] * 0.3) * 1000), 0) !== 0) continue;
          faces.push([x, z, n[0], n[1], t, bi]);
        }
      });
    });
    // Près d'une tranchée (tunnels, bord de quai) : ni rocher, ni étai.
    function presTranchee(x, z, m) { return dedans(Math.round(x * 1000), Math.round(z * 1000), m) === 3; }
    var nEtai = 0;
    faces.forEach(function (f, j) {
      var x = f[0], z = f[1], nx = f[2], nz = f[3], h = hash(Math.round(x * 31 + z * 57));
      var pres = presTranchee(x + nx * 0.3, z + nz * 0.3, 420);
      if (!pres && h < 0.55) {
        var r = 0.16 + hash(j * 3 + 1) * 0.2;
        L.roche.push([partage('rocher', function () { return new T3.IcosahedronGeometry(1, 0); }), M(x + nx * (r * 0.35), r * 0.45, z + nz * (r * 0.35), h * 3, h * 5, 0, r * 1.2, r, r), 0x9a90a2]);
      }
      // Un cristal géant de temps en temps, plus haut sur la paroi.
      if (h > 0.72) amas(x + nx * 0.04, 0.25 + hash(j * 7) * 0.8, z + nz * 0.04, nx * 0.9, nz * 0.9, 0.45 + hash(j * 11) * 0.35, (j & 1) ? P[0] : P[1], 4);
      // Étai et lampe toutes les quatre places environ, hors des tunnels.
      if (!pres && (Math.round(f[4] / 0.45) % 4 === 0)) {
        nEtai++;
        L.solide.push([boite(0.16, 1.75, 0.16), M(x + nx * 0.08, 0.875, z + nz * 0.08), BOIS2]);
        L.solide.push([boite(nx ? 0.18 : 0.9, 0.14, nx ? 0.9 : 0.18), M(x + nx * 0.09, 1.72, z + nz * 0.09), BOIS]);
        if (nEtai % 2 === 0) {
          L.solide.push([boite(nx ? 0.42 : 0.05, 0.05, nx ? 0.05 : 0.42), M(x + nx * 0.29, 1.55, z + nz * 0.29), FER2]);
          L.solide.push([cyl(0.006, 0.006, 0.2, 4), M(x + nx * 0.48, 1.45, z + nz * 0.48), FER2]);
          L.solide.push([cyl(0.06, 0.09, 0.08, 10), M(x + nx * 0.48, 1.33, z + nz * 0.48), FER2]);
          lampe(x + nx * 0.48, 1.25, z + nz * 0.48);
        }
      }
    });
    // Sur la roche, autour de la mine : gros cristaux et éboulis (on les voit au bord de l'écran).
    for (i = 0; i < 46; i++) {
      var an = hash(i * 13 + e.ca) * PI * 2, d = H + 1.2 + hash(i * 7 + 3) * 9, sx = Math.cos(an) * d, sz = Math.sin(an) * d;
      if (Math.max(Math.abs(sx), Math.abs(sz)) < H + 0.8) continue;
      if (hash(i * 5) > 0.45) amas(sx, HAUT_BORD - 0.05, sz, (hash(i) - 0.5) * 0.6, (hash(i * 3) - 0.5) * 0.6, 0.6 + hash(i * 17) * 1.1, A.melange(i & 1 ? P[0] : P[1], 0x3a3050, 0.3), 5);
      else L.roche.push([partage('rocher', function () { return new T3.IcosahedronGeometry(1, 0); }), M(sx, HAUT_BORD, sz, i, i * 2, 0, 0.5 + hash(i) * 0.6, 0.35, 0.5 + hash(i * 9) * 0.5), 0x8c8296]);
    }
    // Sur les blocs de roche de la mine : quelques cristaux posés sur le dessus.
    BLOCS.forEach(function (b, bi) {
      if (b[4] !== HAUT_ROCHE) return;
      var n = Math.max(1, Math.round(b[2] * b[3] * 0.5));
      for (var j = 0; j < Math.min(5, n); j++) {
        var x = b[0] + (hash(bi * 7 + j * 3) - 0.5) * b[2] * 1.4, z = b[1] + (hash(bi * 11 + j * 5) - 0.5) * b[3] * 1.4;
        amas(x, HAUT_ROCHE - 0.05, z, 0, 0, 0.5 + hash(bi + j) * 0.5, (bi + j) & 1 ? P[0] : P[1], 4);
      }
    });

    // Bouts des voies : tunnels dans la paroi, machines au bord de la salle.
    g.voies.forEach(function (V) {
      var dbt = O.pointVoie(V, 0), ux = O.DIR[0], uz = O.DIR[1], fin = O.pointVoie(V, V.L);
      var paroi = mine.src ? fin : dbt, sens = mine.src ? 1 : -1;     // vers l'extérieur
      tunnel(paroi[0] * K, paroi[1] * K, ux * sens, uz * sens);
    });
    function tunnel(x, z, ox, oz) {
      var px = -oz, pz = ox, tw = O.TW * K;
      // Cadre de bois : deux montants, un linteau, une lampe ; ouverture noire dans la paroi.
      for (var c = -1; c <= 1; c += 2) L.solide.push([boite(0.18, 1.2, 0.18), M(x + px * c * (tw + 0.14) - ox * 0.08, 0.6, z + pz * c * (tw + 0.14) - oz * 0.08), BOIS2]);
      L.solide.push([boite(ox ? 0.2 : 2 * tw + 0.6, 0.2, ox ? 2 * tw + 0.6 : 0.2), M(x - ox * 0.08, 1.25, z - oz * 0.08), BOIS]);
      L.noirs.push([boite(ox ? 0.04 : 2 * tw + 0.1, 1.15 - TROU, ox ? 2 * tw + 0.1 : 0.04), M(x + ox * 0.03, (1.15 + TROU) / 2, z + oz * 0.03)]);
      L.solide.push([cyl(0.05, 0.08, 0.1, 10), M(x - ox * 0.25, 1.32, z - oz * 0.25), FER2]);
      lampe(x - ox * 0.25, 1.24, z - oz * 0.25, P[2]);
    }

    // Obstacles : machines du bout, pièces de la salle, étais des galeries.
    var NOMS = O.OBJETS, anim = { roues: [], cages: [], seaux: [], engrenages: [] };
    for (i = 0; i < ob.length; i += 6) {
      var nomO = NOMS[ob[i + 5]];
      if (!nomO || nomO === 'roche') continue;
      var X = ob[i + 1] * K, Z = ob[i + 2] * K, a = ob[i + 3] * K, b = ob[i + 4] * K, grand = Math.max(a, b) >= 1;
      if (nomO === 'tremie' || nomO === 'fosse' || nomO === 'entonnoir' || (!grand && (nomO === 'trieuse' || nomO === 'ascenseur'))) {
        // Axe de la voie : celui du plus petit côté ; l'extérieur (la galerie) du côté du signe de la coordonnée.
        var axeZ = a > b, oX = axeZ ? 0 : Math.sign(X) || 1, oZ = axeZ ? Math.sign(Z) || 1 : 0;
        machineBout(nomO, X, Z, oX, oZ, axeZ ? a : b);
      } else pieceSalle(nomO, X, Z, a, b, ob[i] === 1);
    }
    // Repère local d'une machine : z local vers l'extérieur (la galerie), x en travers.
    function repere(X, Z, oX, oZ) { var m = new T3.Matrix4().makeRotationY(Math.atan2(oX, oZ)); m.setPosition(X, 0, Z); return m; }
    function loc(base, x, y, z, rx, ry, rz, sx, sy, sz) { return base.clone().multiply(M(x, y, z, rx, ry, rz, sx, sy, sz)); }
    function machineBout(nomO, X, Z, oX, oZ, demiT) {
      var B = repere(X, Z, oX, oZ), tw = O.TW * K, w = nomO === 'entonnoir' ? demiT : tw + 0.12;
      function abri(cx, haut) {
        // Abri au-dessus du bout de la voie : il cache le wagonnet qui y entre.
        for (var c = -1; c <= 1; c += 2) {
          L.solide.push([boite(0.12, haut, 0.12), loc(B, cx + c * (tw + 0.08), haut / 2, 0.34), BOIS2]);
          L.solide.push([boite(0.12, haut, 0.12), loc(B, cx + c * (tw + 0.08), haut / 2, -0.28), BOIS2]);
          L.solide.push([boite(0.05, haut - 0.1, 0.62), loc(B, cx + c * (tw + 0.08), (haut - 0.1) / 2, 0.03), BOIS]);
        }
        L.solide.push([boite(2 * tw + 0.36, 0.1, 0.78), loc(B, cx, haut + 0.05, 0.03), 0x5a3a22]);
        L.noirs.push([boite(2 * tw + 0.1, haut - TROU, 0.04), loc(B, cx, (haut + TROU) / 2, -0.26)]);
      }
      if (nomO === 'tremie') {
        abri(0, 0.95);
        // La trémie : bac en entonnoir sur le toit de l'abri, cerclé de fer, plein de cristaux.
        L.solide.push([cyl(0.62, 0.26, 0.7, 4), loc(B, 0, 1.38, 0.03, 0, PI / 4, 0), BOIS]);
        L.solide.push([cyl(0.64, 0.64, 0.06, 4), loc(B, 0, 1.72, 0.03, 0, PI / 4, 0), 0x3a3e48]);
        L.solide.push([cyl(0.45, 0.45, 0.05, 4), loc(B, 0, 1.4, 0.03, 0, PI / 4, 0), 0x3a3e48]);
        for (var j = 0; j < 6; j++) L.lum.push([prisme(), new T3.Matrix4().multiplyMatrices(B, matPrisme((hash(j + X) - 0.5) * 0.6, 1.6, 0.03 + (hash(j * 3 + Z) - 0.5) * 0.6, hash(j) - 0.5, 1, hash(j * 7) - 0.5, 0.07, 0.3)), D.COULEURS_CRISTAL[1 + j % 3]]);
        L.lueurs.push([X + oX * 0.03, 1.75, Z + oZ * 0.03, P[0]]);
        lampeLoc(B, tw + 0.2, 0.95, 0.4);
      } else if (nomO === 'entonnoir') {
        var A2 = mine.a * K;
        abri(A2, 0.9); abri(-A2, 0.9);
        // Grand entonnoir entre les deux voies, ses deux goulottes, son cerclage.
        L.solide.push([cyl(0.9, 0.22, 1.0, 18), loc(B, 0, 1.6, -0.05), 0x7a6a5a]);
        L.solide.push([cyl(0.93, 0.93, 0.08, 18), loc(B, 0, 2.1, -0.05), 0x3a3e48]);
        L.solide.push([cyl(0.72, 0.72, 0.06, 18), loc(B, 0, 1.75, -0.05), 0x3a3e48]);
        L.solide.push([cyl(0.18, 0.18, 0.5, 12), loc(B, 0, 0.9, -0.05), 0x3a3e48]);
        for (var c3 = -1; c3 <= 1; c3 += 2) {
          L.solide.push([boite(A2 * 0.95, 0.14, 0.3), loc(B, c3 * A2 * 0.5, 1.05, 0.03, 0, 0, c3 * 0.35), 0x5a5e68]);
          L.solide.push([boite(0.14, 1.1, 0.14), loc(B, c3 * 0.7, 0.55, -0.05), BOIS2]);
        }
        for (j = 0; j < 9; j++) L.lum.push([prisme(), new T3.Matrix4().multiplyMatrices(B, matPrisme(Math.cos(j * 0.7) * 0.5 * hash(j + 1), 2.0, -0.05 + Math.sin(j * 0.7) * 0.5 * hash(j + 2), hash(j) - 0.5, 1, hash(j * 7) - 0.5, 0.08, 0.32)), D.COULEURS_CRISTAL[1 + j % 3]]);
        L.lueursG.push([X - oX * 0.05, 2.1, Z - oZ * 0.05, P[0]]);
        lampeLoc(B, 1.0, 1.0, 0.4); lampeLoc(B, -1.0, 1.0, 0.4);
      } else if (nomO === 'fosse') {
        // La fosse : cadre de poutres autour d'un trou sombre ; une lueur violette monte du fond ; un treuil.
        for (var c4 = -1; c4 <= 1; c4 += 2) {
          L.solide.push([boite(0.14, 0.14, 0.8), loc(B, c4 * (tw + 0.06), 0.07, -0.05), BOIS2]);
          L.solide.push([boite(2 * tw + 0.26, 0.14, 0.14), loc(B, 0, 0.07, c4 > 0 ? 0.36 : -0.36), BOIS]);
        }
        L.noirs.push([boite(2 * tw, 0.02, 0.34), loc(B, 0, 0.004, -0.19)]);
        L.solide.push([boite(0.12, 1.3, 0.12), loc(B, tw + 0.1, 0.65, -0.3), BOIS2]);
        L.solide.push([boite(0.5, 0.1, 0.1), loc(B, tw - 0.1, 1.3, -0.3), BOIS]);
        L.solide.push([new T3.TorusGeometry(0.16, 0.03, 6, 16), loc(B, tw - 0.25, 1.2, -0.3), FER2]);
        L.solide.push([cyl(0.008, 0.008, 1.5, 4), loc(B, tw - 0.41, 0.5, -0.3), FER2]);
        L.taches.push([X, Z, 1.6, 1.6, P[3], 0.6]);
        L.lueurs.push([X, 0.15, Z, P[3]]);
        lampeLoc(B, tw + 0.1, 1.15, -0.18);
      } else if (nomO === 'trieuse') {
        // La trieuse du bout : un caisson de fer à arche, son engrenage, sa cheminée ; les wagonnets en sortent.
        abri(0, 1.05);
        L.solide.push([boite(2 * tw + 0.4, 0.4, 0.85), loc(B, 0, 1.3, -0.02), 0x5a5e6a]);
        L.solide.push([cyl(0.09, 0.11, 0.6, 10), loc(B, 0.25, 1.75, -0.2), 0x3a3e48]);
        var eng = engrenage(0.3, 10, 0x8a8f9c);
        eng.applyMatrix4(loc(B, -(tw + 0.24), 0.95, 0.0, 0, PI / 2, 0));
        anim.engrenages.push(maille(eng, null)); anim.engrenages[anim.engrenages.length - 1].userData.axe = new T3.Vector3(oZ, 0, -oX);
        lampeLoc(B, 0, 1.55, 0.42);
      } else if (nomO === 'ascenseur') {
        // Le petit monte-charge : cage de poutres au-dessus du départ de la voie, poulie en haut.
        for (var c5 = -1; c5 <= 1; c5 += 2) for (var c6 = -1; c6 <= 1; c6 += 2) L.solide.push([boite(0.1, 1.7, 0.1), loc(B, c5 * (tw + 0.08), 0.85, c6 * 0.3), BOIS2]);
        for (c5 = -1; c5 <= 1; c5 += 2) {
          L.solide.push([boite(2 * tw + 0.26, 0.1, 0.1), loc(B, 0, 1.7, c5 * 0.3), BOIS]);
          L.solide.push([boite(0.1, 0.1, 0.7), loc(B, c5 * (tw + 0.08), 1.7, 0), BOIS]);
        }
        L.solide.push([new T3.TorusGeometry(0.2, 0.035, 6, 18), loc(B, 0, 1.92, 0, 0, PI / 2, 0), FER2]);
        L.noirs.push([boite(2 * tw, 0.02, 0.3), loc(B, 0, 0.004, -0.15)]);
        L.taches.push([X, Z, 1.6, 1.6, P[3], 0.5]);
        L.lueurs.push([X, 0.15, Z, P[3]]);
        lampeLoc(B, tw + 0.2, 1.4, 0.35);
      }
    }
    function lampeLoc(B, x, y, z) { var v3 = new T3.Vector3(x, y, z).applyMatrix4(B); L.solide.push([cyl(0.05, 0.08, 0.1, 10), M(v3.x, v3.y + 0.08, v3.z), FER2]); lampe(v3.x, v3.y, v3.z); }
    // Roue dentée (engrenage) : couronne, dents, rayons.
    function engrenage(r, dents, c) {
      var l = [[new T3.TorusGeometry(r, r * 0.14, 6, 24), null, c], [cyl(r * 0.22, r * 0.22, r * 0.25, 12), M(0, 0, 0, PI / 2, 0, 0), c]];
      for (var j = 0; j < dents; j++) { var a = j * PI * 2 / dents; l.push([boite(r * 0.22, r * 0.3, r * 0.18), M(Math.cos(a) * r * 1.12, Math.sin(a) * r * 1.12, 0, 0, 0, a), c]); }
      for (j = 0; j < 4; j++) l.push([boite(r * 2, r * 0.1, r * 0.08), M(0, 0, 0, 0, 0, j * PI / 4), c]);
      return fusion(l);
    }
    function pieceSalle(nomO, X, Z, a, b, rond) {
      var j;
      if (nomO === 'puits') {
        var r = a;
        // Margelle de pierre, bouche noire, lueur au fond ; chevalement de bois, roue et seau.
        L.solide.push([cyl(r, r + 0.05, 0.5, 40, true), M(X, 0.25, Z), 0x8a8494]);
        L.solide.push([cyl(r - 0.28, r - 0.28, 0.5, 40, true), M(X, 0.25, Z), 0x5a5462]);
        L.solide.push([new T3.RingGeometry(r - 0.3, r + 0.02, 40), M(X, 0.5, Z, -PI / 2, 0, 0), 0x9c96a6]);
        for (j = 0; j < 20; j++) { var aj = j * PI / 10; L.solide.push([boite(0.06, 0.52, 0.04), M(X + Math.cos(aj) * (r + 0.02), 0.25, Z + Math.sin(aj) * (r + 0.02), 0, -aj, 0), 0x6a6474]); }
        L.noirs.push([new T3.CircleGeometry(r - 0.27, 40), M(X, 0.004, Z, -PI / 2, 0, 0)]);
        L.taches.push([X, Z, 2 * r, 2 * r, P[3], 0.55]);
        L.lueursG.push([X, 0.25, Z, P[3]]);
        // Chevalement : deux chevalets de part et d'autre, l'axe, la roue.
        for (var c = -1; c <= 1; c += 2) {
          L.solide.push([boite(0.14, 2.7, 0.14), M(X + c * (r - 0.15), 1.25, Z - 0.5, 0.2, 0, -c * 0.32), BOIS2]);
          L.solide.push([boite(0.14, 2.7, 0.14), M(X + c * (r - 0.15), 1.25, Z + 0.5, -0.2, 0, -c * 0.32), BOIS2]);
          L.solide.push([boite(0.1, 0.1, 1.05), M(X + c * (r - 0.55), 1.3, Z), BOIS]);
        }
        L.solide.push([cyl(0.05, 0.05, 2 * r - 0.6, 8), M(X, 2.48, Z, 0, 0, PI / 2), FER2]);
        var roue = fusion([[new T3.TorusGeometry(0.55, 0.05, 6, 32), null, 0x6a4a30], [cyl(0.08, 0.08, 0.14, 10), M(0, 0, 0, PI / 2, 0, 0), FER2]].concat(
          [0, 1, 2, 3].map(function (q) { return [boite(1.1, 0.05, 0.05), M(0, 0, 0, 0, 0, q * PI / 4), 0x7a5232]; })));
        var mr = maille(roue, null, X, 2.48, Z); anim.roues.push(mr);
        var seau = fusion([[cyl(0.004, 0.004, 1, 4), M(0, 0.5, 0), FER2], [cyl(0.16, 0.12, 0.22, 12), M(0, 0, 0), 0x6a6e78],
          [new T3.TorusGeometry(0.12, 0.012, 4, 12), M(0, 0.18, 0, 0, PI / 2, 0), FER2]]);
        var ms = maille(seau, null, X + 0.55, 1.2, Z); ms.userData = { x: X + 0.55, y: 1.2, z: Z }; anim.seaux.push(ms);
        lampe(X + r - 0.15, 2.2, Z - 0.5, P[2], false); lampe(X - r + 0.15, 2.2, Z + 0.5, P[2], false);
      } else if (nomO === 'pilier') {
        if (a <= 0.5) {
          // Étai de bois : poteau, chapeau, jambes de force, une lanterne.
          L.solide.push([boite(2 * a * 0.6, 1.9, 2 * a * 0.6), M(X, 0.95, Z), BOIS2]);
          L.solide.push([boite(1.0, 0.14, 0.2), M(X, 1.9, Z), BOIS]);
          L.solide.push([boite(0.08, 0.6, 0.08), M(X + 0.22, 1.6, Z, 0, 0, -0.7), BOIS]);
          L.solide.push([boite(0.08, 0.6, 0.08), M(X - 0.22, 1.6, Z, 0, 0, 0.7), BOIS]);
          L.solide.push([cyl(a * 0.75, a * 0.9, 0.12, 12), M(X, 0.06, Z), 0x6a6474]);
          L.solide.push([cyl(0.06, 0.09, 0.1, 10), M(X, 1.35, Z + a * 0.6 + 0.08), FER2]);
          lampe(X, 1.27, Z + a * 0.6 + 0.08);
        } else {
          // Colonne de roche laissée par les mineurs, et ses cristaux.
          L.roche.push([cyl(a * 0.95, a, HAUT_ROCHE + 1, 12), M(X, (HAUT_ROCHE - 1) / 2, Z), 0xa89eb0]);
          for (j = 0; j < 7; j++) { var aa = j * PI * 2 / 7 + 0.3; amas(X + Math.cos(aa) * a * 0.96, 0.2 + hash(j) * 1.0, Z + Math.sin(aa) * a * 0.96, Math.cos(aa), Math.sin(aa), 0.4 + hash(j * 5) * 0.3, j & 1 ? P[0] : P[1], 3); }
          amas(X, HAUT_ROCHE - 0.05, Z, 0, 0, 1.0, P[0], 6);
        }
      } else if (nomO === 'geode') {
        // Géode : coque de roche ouverte sur le dessus, cristaux qui en jaillissent, lueur.
        var geoG = new T3.SphereGeometry(a, 22, 10, 0, PI * 2, PI * 0.28, PI * 0.22);
        L.roche.push([geoG, M(X, -a * 0.25, Z, 0, 0, 0, 1, 0.9, 1), 0xa89eb0]);
        L.roche.push([retourner(new T3.SphereGeometry(a * 0.86, 22, 10, 0, PI * 2, PI * 0.28, PI * 0.22)), M(X, -a * 0.25, Z, 0, 0, 0, 1, 0.9, 1), 0x6a5a7a]);
        var n = Math.round(4 + a * 6);
        for (j = 0; j < n; j++) {
          var ag = j * 2.39, rg = a * 0.55 * Math.sqrt((j + 0.5) / n);
          L.lum.push([prisme(), matPrisme(X + Math.cos(ag) * rg, 0, Z + Math.sin(ag) * rg, Math.cos(ag) * 0.5, 1, Math.sin(ag) * 0.5, 0.06 + a * 0.08, 0.35 + a * 0.5 * (1 - rg / a)), A.melange(j % 3 ? P[0] : clair(P[1], 0.2), 0x4a4060, 0.3)]);
        }
        L.lueursG.push([X, a * 0.4, Z, P[0]]);
        L.taches.push([X, Z, 3 * a + 1, 3 * a + 1, P[0], 0.45]);
      } else if (nomO === 'trieuse') {
        // Grande trieuse : socle, caisson, trémie pleine de cristaux, quatre goulottes, engrenages, cheminée.
        L.solide.push([boite(2 * a, 0.3, 2 * b), M(X, 0.15, Z), 0x5a5462]);
        L.solide.push([boite(2 * a * 0.62, 0.9, 2 * b * 0.62), M(X, 0.75, Z), 0x5e6270]);
        for (var ci = 0; ci < 4; ci++) {
          var ca = ci * PI / 2 + PI / 4;
          L.solide.push(barre(X + Math.cos(ca) * a * 0.3, 1.1, Z + Math.sin(ca) * b * 0.3, X + Math.cos(ca) * a * 0.95, 0.35, Z + Math.sin(ca) * b * 0.95, 0.34, 0.08, 0x7a7e8a));
          L.solide.push([boite(0.1, 1.3, 0.1), M(X + Math.cos(ca) * a * 0.62, 0.65, Z + Math.sin(ca) * b * 0.62), 0x3a3e48]);
          lampe(X + Math.cos(ca) * a * 0.62, 1.38, Z + Math.sin(ca) * b * 0.62, ci & 1 ? P[2] : P[0], ci === 0);
        }
        L.solide.push([cyl(a * 0.55, a * 0.25, 0.6, 4), M(X, 1.5, Z, 0, PI / 4, 0), 0x7a5232]);
        L.solide.push([cyl(a * 0.56, a * 0.56, 0.06, 4), M(X, 1.8, Z, 0, PI / 4, 0), 0x3a3e48]);
        for (j = 0; j < 10; j++) L.lum.push([prisme(), matPrisme(X + (hash(j + 2) - 0.5) * a * 0.6, 1.62, Z + (hash(j * 3 + 1) - 0.5) * b * 0.6, hash(j) - 0.5, 1, hash(j * 7) - 0.5, 0.08, 0.32), D.COULEURS_CRISTAL[1 + j % 3]]);
        L.solide.push([cyl(0.12, 0.14, 1.0, 10), M(X + a * 0.4, 1.7, Z - b * 0.4), 0x3a3e48]);
        L.lueursG.push([X, 1.9, Z, P[0]]);
        for (ci = 0; ci < 2; ci++) {
          var e2 = engrenage(0.42, 12, 0x8a8f9c);
          e2.applyMatrix4(M(X + (ci ? 1 : -1) * (a * 0.62 + 0.04), 0.85, Z, 0, PI / 2, 0));
          var me = maille(e2, null); me.userData.axe = new T3.Vector3(1, 0, 0); me.userData.sens = ci ? 1 : -1; anim.engrenages.push(me);
        }
      } else if (nomO === 'ascenseur') {
        // Tour du monte-charge : quatre poteaux, croisillons, cadre du haut, grande poulie ; la cage monte et descend.
        var s = a * 0.78;
        for (var cx2 = -1; cx2 <= 1; cx2 += 2) for (var cz2 = -1; cz2 <= 1; cz2 += 2) L.solide.push([boite(0.16, 2.7, 0.16), M(X + cx2 * s, 1.35, Z + cz2 * s), BOIS2]);
        for (cx2 = -1; cx2 <= 1; cx2 += 2) {
          L.solide.push([boite(2 * s + 0.16, 0.14, 0.14), M(X, 2.7, Z + cx2 * s), BOIS]);
          L.solide.push([boite(0.14, 0.14, 2 * s + 0.16), M(X + cx2 * s, 2.7, Z), BOIS]);
          L.solide.push([boite(0.06, 2.3, 0.06), M(X + cx2 * s, 1.35, Z, 0.68, 0, 0), BOIS]);
          L.solide.push([boite(0.06, 2.3, 0.06), M(X, 1.35, Z + cx2 * s, 0, 0, 0.68), BOIS]);
        }
        L.noirs.push([boite(2 * s - 0.2, 0.02, 2 * s - 0.2), M(X, 0.004, Z)]);
        L.taches.push([X, Z, 2 * s + 1, 2 * s + 1, P[3], 0.5]);
        L.lueurs.push([X, -0.5, Z, P[3]]);
        var poulie = fusion([[new T3.TorusGeometry(0.42, 0.06, 6, 28), null, 0x5a5e6a]].concat([0, 1, 2].map(function (q) { return [boite(0.84, 0.05, 0.05), M(0, 0, 0, 0, 0, q * PI / 3), 0x6a6e78]; })));
        var mp = maille(poulie, null, X, 3.0, Z); anim.roues.push(mp);
        L.solide.push([boite(0.1, 0.5, 0.1), M(X, 2.85, Z), BOIS2]);
        var cg = [];
        var cs = s - 0.2;
        for (cx2 = -1; cx2 <= 1; cx2 += 2) for (cz2 = -1; cz2 <= 1; cz2 += 2) cg.push([boite(0.06, 1.1, 0.06), M(cx2 * cs, 0.55, cz2 * cs), 0x3a3e48]);
        cg.push([boite(2 * cs, 0.06, 2 * cs), M(0, 0, 0), 0x6e4426], [boite(2 * cs, 0.06, 2 * cs), M(0, 1.1, 0), 0x3a3e48]);
        for (cx2 = -1; cx2 <= 1; cx2 += 2) { cg.push([boite(2 * cs, 0.04, 0.04), M(0, 0.55, cx2 * cs), 0x3a3e48]); cg.push([boite(0.04, 0.04, 2 * cs), M(cx2 * cs, 0.55, 0), 0x3a3e48]); }
        cg.push([cyl(0.006, 0.006, 3, 4), M(0, 2.6, 0), 0x2a2a30]);
        for (j = 0; j < 5; j++) cg.push([prisme(), matPrisme((hash(j) - 0.5) * cs, 0.03, (hash(j * 3) - 0.5) * cs, 0, 1, 0, 0.08, 0.3), D.COULEURS_CRISTAL[1 + j % 3]]);
        var mc = maille(fusion(cg), null, X, 0, Z); mc.userData.y0 = 0; anim.cages.push(mc);
        lampe(X + s, 2.55, Z + s, P[2], false); lampe(X - s, 2.55, Z - s, P[0], false);
      } else if (nomO === 'caisses') {
        // Caisses empilées, certaines ouvertes pleines de cristaux, tonneaux, une lanterne.
        var places = [[-0.5, -0.5, 0.8, 0.75], [0.45, -0.45, 0.7, 0.6], [-0.45, 0.5, 0.72, 0.65], [0.5, 0.5, 0.8, 0.8], [-0.5, -0.5, 0.6, 0.55, 0.75], [0.5, 0.5, 0.55, 0.5, 0.8]];
        places.forEach(function (p, q) {
          var bx = X + p[0] * a, bz = Z + p[1] * b, l = p[2] * a, h = p[3], y0 = p[4] || 0, bois = [0x8a5a34, 0x6e4426, 0x7a5a3a][q % 3];
          L.solide.push([boite(l, h, l), M(bx, y0 + h / 2, bz, 0, q * 0.2, 0), bois]);
          L.solide.push([boite(l + 0.02, 0.05, l + 0.02), M(bx, y0 + h * 0.2, bz, 0, q * 0.2, 0), sombre(bois, 0.45)]);
          L.solide.push([boite(l + 0.02, 0.05, l + 0.02), M(bx, y0 + h * 0.8, bz, 0, q * 0.2, 0), sombre(bois, 0.45)]);
          if (q === 1 || q === 2) for (var t = 0; t < 4; t++) L.lum.push([prisme(), matPrisme(bx + (hash(t + q) - 0.5) * l * 0.6, y0 + h - 0.05, bz + (hash(t * 3 + q) - 0.5) * l * 0.6, hash(t) - 0.5, 1, hash(t * 5) - 0.5, 0.07, 0.28), D.COULEURS_CRISTAL[1 + (t + q) % 3]]);
        });
        L.solide.push([cyl(0.22, 0.22, 0.6, 14), M(X, 0.3, Z + b * 0.05), 0x6e4426]);
        L.solide.push([cyl(0.23, 0.23, 0.04, 14), M(X, 0.45, Z + b * 0.05), FER2]);
        L.solide.push([cyl(0.06, 0.09, 0.1, 10), M(X + 0.5 * a, 1.65, Z + 0.5 * b), FER2]);
        lampe(X + 0.5 * a, 1.72, Z + 0.5 * b);
        L.lueursG.push([X, 1.0, Z, P[1]]);
      }
    }

    // --- Fusion ---
    var matSolide = A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: P[2] });
    var solide = maille(fusion(L.solide), matSolide);
    solide.castShadow = A.qualite > 1; solide.receiveShadow = true; grp.add(solide);
    var matRoche = A.matiere(0xffffff, { map: textureRoche(), vertexColors: true, bord: 0.4, teinteBord: P[0] });
    var roche = maille(fusion(L.roche, { uv: true }), matRoche);
    roche.castShadow = A.qualite > 1; roche.receiveShadow = true; grp.add(roche);
    var lum = maille(fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })); grp.add(lum);
    if (L.noirs.length) grp.add(maille(fusion(L.noirs.map(function (x) { return [x[0], x[1], 0x000000]; })), new T3.MeshBasicMaterial({ color: 0x050306 })));
    // Taches de lumière au sol (lampes, fosses, géodes), dessinées en dernier.
    var taches = null;
    if (L.taches.length) {
      taches = maille(fusion(L.taches.map(function (r) { return [partage('plan', function () { return new T3.PlaneGeometry(1, 1); }), M(r[0], 0.012, r[1], -PI / 2, 0, 0, r[2], r[3], 1), A.melange(0x000000, r[4], r[5])]; }), { uv: true }),
        additif(0xffffff, { map: A.halo(), vertexColors: true }));
      taches.renderOrder = 5; grp.add(taches);
    }
    // Lueurs (halos ronds toujours tournés vers la caméra) : petites (lampes), grandes (cristaux géants).
    function nuage(l, taille, opacite) {
      if (!l.length) return null;
      var p = [], c = [], col = new T3.Color();
      l.forEach(function (x) { p.push(x[0], x[1], x[2]); col.setHex(x[3]); c.push(col.r, col.g, col.b); });
      var geo = new T3.BufferGeometry();
      geo.setAttribute('position', new T3.Float32BufferAttribute(p, 3));
      geo.setAttribute('color', new T3.Float32BufferAttribute(c, 3));
      var pts = new T3.Points(geo, new T3.PointsMaterial({ size: taille, map: A.halo(), vertexColors: true, transparent: true, opacity: opacite, depthWrite: false, blending: T3.AdditiveBlending }));
      pts.renderOrder = 6; grp.add(pts);
      return pts;
    }
    var lueurs = nuage(L.lueurs, 1.3, 0.9), lueursG = nuage(L.lueursG, 2.6, 0.4);
    var matAnim = A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: P[2] });
    [].concat(anim.roues, anim.cages, anim.seaux, anim.engrenages).forEach(function (m) { m.material = matAnim; m.castShadow = A.qualite > 1; grp.add(m); });
    var t0 = hash(e.ca + 3) * 10, q0 = new T3.Quaternion();
    return {
      groupe: grp, P: P,
      maj: function (t) {
        var u = t + t0;
        anim.roues.forEach(function (m, j) { m.rotation.set(0, 0, u * (j ? -1.1 : 0.9)); });
        anim.cages.forEach(function (m) { m.position.y = 0.05 + 0.75 * (0.5 - 0.5 * Math.cos(u * 0.55)); });
        anim.seaux.forEach(function (m) { m.position.y = m.userData.y - 0.9 * (0.5 - 0.5 * Math.cos(u * 0.9)); });
        anim.engrenages.forEach(function (m) {
          // L'engrenage a été posé dans la forme : on le fait tourner sur place autour de son centre.
          if (!m.userData.c) { m.geometry.computeBoundingSphere(); m.userData.c = m.geometry.boundingSphere.center.clone(); }
          var c = m.userData.c;
          q0.setFromAxisAngle(m.userData.axe, u * 1.4 * (m.userData.sens || 1));
          m.position.copy(c).sub(c.clone().applyQuaternion(q0)); m.quaternion.copy(q0);
        });
        var f = 0.9 + 0.1 * Math.sin(u * 2.1) * Math.sin(u * 3.7);
        lum.material.color.setScalar(f);
        if (lueurs) lueurs.material.opacity = 0.75 + 0.15 * Math.sin(u * 5.3) * Math.sin(u * 2.9);
        if (lueursG) lueursG.material.opacity = 0.32 + 0.08 * Math.sin(u * 1.3);
      },
    };
  };
  // Barre d'un point à un autre (rail, ballast) : boîte de largeur w et de hauteur h.
  var vA = new T3.Vector3(), vB = new T3.Vector3(), vX = new T3.Vector3(1, 0, 0);
  function barre(x0, y0, z0, x1, y1, z1, w, h, c) {
    vA.set(x0, y0, z0); vB.set(x1, y1, z1);
    var l = vA.distanceTo(vB) + 0.01;
    vDir.subVectors(vB, vA).normalize();
    qt.setFromUnitVectors(vX, vDir);
    return [boiteP(1, h, w), new T3.Matrix4().compose(vPos.addVectors(vA, vB).multiplyScalar(0.5), qt, vEch.set(l, 1, 1)), c];
  }

  // Forme retournée : on en voit l'intérieur (coque d'une géode).
  function retourner(geo) {
    var ix = geo.index, n = geo.attributes.normal;
    for (var i = 0; i < ix.count; i += 3) { var a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a); }
    for (i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    return geo;
  }

  // Poussière qui flotte dans la lumière des lampes.
  D.poussiere = function (n) {
    var p = new Float32Array(n * 3), geo = new T3.BufferGeometry();
    for (var i = 0; i < n; i++) { p[3 * i] = (hash(i * 3 + 1) - 0.5) * 18; p[3 * i + 1] = 0.2 + hash(i * 7 + 2) * 2.6; p[3 * i + 2] = (hash(i * 11 + 3) - 0.5) * 18; }
    geo.setAttribute('position', new T3.BufferAttribute(p, 3));
    var pts = new T3.Points(geo, new T3.PointsMaterial({ size: 0.07, map: A.halo(), color: 0xffe2b8, transparent: true, opacity: 0.55, depthWrite: false, blending: T3.AdditiveBlending }));
    pts.frustumCulled = false; pts.renderOrder = 6;
    return {
      objet: pts,
      maj: function (t) {
        for (var i = 0; i < n; i++) {
          p[3 * i] += Math.sin(t * 0.3 + i) * 0.002; p[3 * i + 1] += 0.0015 + Math.sin(t * 0.7 + i * 1.3) * 0.001;
          if (p[3 * i + 1] > 2.9) p[3 * i + 1] = 0.15;
        }
        geo.attributes.position.needsUpdate = true;
      },
    };
  };
})();
