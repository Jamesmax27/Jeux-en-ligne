/*
 * 18-decor (Coups de Tonnerre) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - esprit()   : un petit esprit du tonnerre (corps de lumière en goutte, queue en volute, grands yeux,
 *                 crête électrique selon sa tenue, étincelles qui tournent autour de lui), et la boule
 *                 qu'il charge entre ses mains ;
 *  - boule()    : une boule d'électricité en vol (cœur blanc, coque à la couleur du tireur, arcs) ;
 *  - nuage(e)   : le nuage d'orage d'une manche, découpé en morceaux qui se dissipent l'un après l'autre
 *                 (anneaux du bord, puis les quatre quarts du cœur, puis le centre), avec leurs bourrelets
 *                 et les pierres de foudre ;
 *  - petitNuage(): le petit nuage qui ramène un esprit tombé (il regarde la fin de la manche) ;
 *  - mer()      : la mer de nuages d'orage en contrebas, où brillent des éclairs ;
 *  - ciel()     : étoiles et lune (vues depuis le menu et sur l'affiche) ;
 *  - pluie()    : la pluie qui tombe le long du nuage.
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; le dessus du nuage est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  function sphere(r, a, b) { return new T3.SphereGeometry(r, a || 12, b || 8); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;
  // Dégradé de haut en bas d'une forme (sommets clairs en haut) : teinte de fusion.
  function degrade(bas, haut) {
    var f = function (x, y, z, nx, ny) { return A.melange(bas, haut, (ny + 1) / 2); };
    f.bas = bas; f.haut = haut;                    // lus par fusionVite (calcul direct, sans appel par sommet)
    return f;
  }

  // Fusion rapide (nuages des manches). A.fusion (enveloppe) recopie chaque forme, la déplace, puis la relit
  // sommet par sommet : sûr, mais un nuage à 8 compte 110 000 sommets, soit une demi-seconde d'un seul bloc
  // à l'entrée dans la partie. Ici, le même résultat est écrit directement dans des tableaux typés :
  //  - positions déplacées par la matrice ;
  //  - normales par l'inverse transposée de sa partie 3 × 3 (cofacteurs), puis normalisées ;
  //  - dégradé calculé dans l'espace linéaire, comme A.melange (sans l'arrondi à 8 bits, invisible).
  // Élément : [forme, matrice ou null, teinte, uvSol] ; uvSol : coordonnées d'image prises au sol (x / 4, −z / 4).
  var IDENT = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  var cBas = new T3.Color(), cHaut = new T3.Color(), cUni = new T3.Color();
  function fusionVite(liste, avecUv) {
    var nS = 0, nI = 0, k, i, j;
    for (k = 0; k < liste.length; k++) {
      var g0 = liste[k][0];
      nS += g0.attributes.position.count; nI += g0.index ? g0.index.count : g0.attributes.position.count;
    }
    var pos = new Float32Array(nS * 3), nor = new Float32Array(nS * 3), col = new Float32Array(nS * 3);
    // Indices toujours écrits en 32 bits (une boucle d'un seul type reste rapide ; avec deux types, la
    // première grande forme à 8 esprits la faisait repartir au ralenti), ramenés à 16 bits à la fin si possible.
    var uv = avecUv ? new Float32Array(nS * 2) : null, idx = new Uint32Array(nI);
    var s = 0, ii = 0;
    for (k = 0; k < liste.length; k++) {
      var x = liste[k], g = x[0], t = x[2], uvSol = !!x[3], cnt = g.attributes.position.count;
      var P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null;
      var e = x[1] ? x[1].elements : IDENT;
      var a11 = e[0], a21 = e[1], a31 = e[2], a12 = e[4], a22 = e[5], a32 = e[6], a13 = e[8], a23 = e[9], a33 = e[10];
      var tx = e[12], ty = e[13], tz = e[14];
      var c11 = a22 * a33 - a23 * a32, c12 = a23 * a31 - a21 * a33, c13 = a21 * a32 - a22 * a31;
      var c21 = a13 * a32 - a12 * a33, c22 = a11 * a33 - a13 * a31, c23 = a12 * a31 - a11 * a32;
      var c31 = a12 * a23 - a13 * a22, c32 = a13 * a21 - a11 * a23, c33 = a11 * a22 - a12 * a21;
      var deg = typeof t === 'function' && t.bas !== undefined, fn = typeof t === 'function' && !deg;
      if (deg) { cBas.setHex(t.bas); cHaut.setHex(t.haut); } else if (!fn) cUni.setHex(t === undefined ? 0xffffff : t);
      for (i = 0; i < cnt; i++) {
        var i3 = i * 3, px = P[i3], py = P[i3 + 1], pz = P[i3 + 2], nx = N[i3], ny = N[i3 + 1], nz = N[i3 + 2];
        var X = a11 * px + a12 * py + a13 * pz + tx, Y = a21 * px + a22 * py + a23 * pz + ty, Z = a31 * px + a32 * py + a33 * pz + tz;
        var NX = c11 * nx + c12 * ny + c13 * nz, NY = c21 * nx + c22 * ny + c23 * nz, NZ = c31 * nx + c32 * ny + c33 * nz;
        var l = Math.sqrt(NX * NX + NY * NY + NZ * NZ) || 1;
        NX /= l; NY /= l; NZ /= l;
        var o = (s + i) * 3;
        pos[o] = X; pos[o + 1] = Y; pos[o + 2] = Z;
        nor[o] = NX; nor[o + 1] = NY; nor[o + 2] = NZ;
        if (deg) {
          var f = (NY + 1) / 2; f = f < 0 ? 0 : f > 1 ? 1 : f;
          col[o] = cBas.r + (cHaut.r - cBas.r) * f; col[o + 1] = cBas.g + (cHaut.g - cBas.g) * f; col[o + 2] = cBas.b + (cHaut.b - cBas.b) * f;
        } else {
          if (fn) cUni.setHex(t(X, Y, Z, NX, NY, NZ));
          col[o] = cUni.r; col[o + 1] = cUni.g; col[o + 2] = cUni.b;
        }
        if (avecUv) {
          var o2 = (s + i) * 2;
          if (uvSol) { uv[o2] = X / 4; uv[o2 + 1] = -Z / 4; }
          else if (U) { uv[o2] = U[i * 2]; uv[o2 + 1] = U[i * 2 + 1]; }
        }
      }
      if (g.index) { var I = g.index.array, nIdx = g.index.count; for (j = 0; j < nIdx; j++) idx[ii++] = I[j] + s; }
      else for (j = 0; j < cnt; j++) idx[ii++] = j + s;
      s += cnt;
    }
    var r = new T3.BufferGeometry();
    r.setAttribute('position', new T3.BufferAttribute(pos, 3));
    r.setAttribute('normal', new T3.BufferAttribute(nor, 3));
    r.setAttribute('color', new T3.BufferAttribute(col, 3));
    if (avecUv) r.setAttribute('uv', new T3.BufferAttribute(uv, 2));
    r.setIndex(new T3.BufferAttribute(nS > 65535 ? idx : new Uint16Array(idx), 1));
    return r;
  }

  // --- Textures peintes par le code ---------------------------------------------------------------------
  // Dessus du nuage : des bouffées rondes, claires au sommet et ombrées dessous, en carrelage (4 m de côté).
  var texNuage = null;
  function textureNuage() {
    if (texNuage) return texNuage;
    texNuage = A.toile(256, function (c, n) {
      c.fillStyle = '#c9c4e6'; c.fillRect(0, 0, n, n);
      function bouffee(x, y, r, clair) {
        for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
          var px = x + dx * n, py = y + dy * n;
          if (px + r < 0 || px - r > n || py + r < 0 || py - r > n) continue;
          var g = c.createRadialGradient(px - r * 0.25, py - r * 0.3, r * 0.1, px, py, r);
          g.addColorStop(0, clair); g.addColorStop(0.7, 'rgba(214,210,240,0.35)'); g.addColorStop(1, 'rgba(120,112,170,0)');
          c.fillStyle = g; c.beginPath(); c.arc(px, py, r, 0, PI * 2); c.fill();
        }
      }
      // Ombres entre les bouffées, puis les bouffées elles-mêmes.
      for (var i = 0; i < 26; i++) {
        var x = hash(i * 7 + 3) * n, y = hash(i * 13 + 5) * n, r = n * (0.08 + hash(i * 3 + 1) * 0.1);
        var g = c.createRadialGradient(x, y + r * 0.4, 0, x, y + r * 0.4, r * 1.3);
        g.addColorStop(0, 'rgba(92,84,150,0.32)'); g.addColorStop(1, 'rgba(92,84,150,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y + r * 0.4, r * 1.3, 0, PI * 2); c.fill();
      }
      for (i = 0; i < 46; i++) bouffee(hash(i * 17 + 2) * n, hash(i * 29 + 9) * n, n * (0.05 + hash(i * 5 + 4) * 0.09), 'rgba(250,248,255,' + (0.55 + hash(i) * 0.4).toFixed(2) + ')');
    });
    texNuage.wrapS = texNuage.wrapT = 1000;
    return texNuage;
  }

  // --- Esprit du tonnerre -----------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    formes = {
      corps: sphere(0.3, 18, 14),
      queue: new T3.ConeGeometry(0.21, 0.46, 14, 1, true),
      ventre: sphere(0.2, 14, 10),
      aura: sphere(0.44, 16, 12),
      oeil: sphere(0.085, 12, 10),
      pupille: sphere(0.046, 10, 8),
      reflet: sphere(0.018, 6, 4),
      bouche: new T3.TorusGeometry(0.055, 0.013, 4, 10, PI),
      main: sphere(0.085, 10, 8),
      eclat: new T3.IcosahedronGeometry(0.04, 0),
      trait: boite(0.06, 0.2, 0.05),
      corne: new T3.ConeGeometry(0.05, 0.2, 8),
      tige: new T3.CylinderGeometry(0.014, 0.018, 0.26, 6),
      perle: sphere(0.06, 10, 8),
      coeurBoule: sphere(1, 16, 12),
      coqueBoule: sphere(1.35, 16, 12),
      arc: new T3.TorusGeometry(1.25, 0.06, 4, 24),
      halo: new T3.PlaneGeometry(1, 1),
      anneau: new T3.RingGeometry(0.44, 0.55, 32),
      ombre: new T3.CircleGeometry(0.36, 18),
      lueur: new T3.PlaneGeometry(1.9, 1.9),
    };
  }
  var ECHELLE = 1.2;
  D.ECHELLE = ECHELLE;
  var matYeux = null;
  // Crêtes (tenue & 3) : éclair, deux cornes, couronne de pointes, antenne à perle.
  function crete(n) {
    var l = [];
    if (n === 0) {
      l.push([formes.trait, M(0.02, 0.9, 0.02, 0, 0, -0.5)], [formes.trait, M(-0.02, 1.04, 0.0, 0, 0, 0.6)], [formes.trait, M(0.03, 1.17, -0.02, 0, 0, -0.45, 0.8, 0.9, 0.8)]);
    } else if (n === 1) {
      l.push([formes.corne, M(-0.13, 0.86, 0.02, 0.1, 0, 0.5)], [formes.corne, M(0.13, 0.86, 0.02, 0.1, 0, -0.5)]);
    } else if (n === 2) {
      l.push([formes.corne, M(0, 0.92, 0.04, 0.15, 0, 0)], [formes.corne, M(-0.1, 0.88, -0.03, -0.1, 0, 0.35, 0.8, 0.8, 0.8)], [formes.corne, M(0.1, 0.88, -0.03, -0.1, 0, -0.35, 0.8, 0.8, 0.8)]);
    } else {
      l.push([formes.tige, M(0, 0.95, -0.02, -0.25, 0, 0)], [formes.perle, M(0, 1.08, -0.06)]);
    }
    return A.fusion(l);
  }
  D.esprit = function () {
    if (!formes) fabriquer();
    if (!matYeux) matYeux = new T3.MeshBasicMaterial({ vertexColors: true });
    var g = new T3.Group(), dir = new T3.Group(), corps = new T3.Group();
    g.add(dir); dir.add(corps);
    dir.scale.setScalar(ECHELLE);
    // Corps : la goutte de lumière (couleur de la place, un peu lumineuse par elle-même) et sa queue en volute.
    var peau = A.matiere(0x3d8bff, { bord: 0.9, teinteBord: 0xffffff, emissive: 0x3d8bff, emissiveIntensity: 0.38, vertexColors: true });
    var geoCorps = A.fusion([
      [formes.corps, M(0, 0.58, 0, 0, 0, 0, 1, 1.1, 1), degrade(0xb8b8c8, 0xffffff)],
      [formes.queue, M(0, 0.26, -0.05, PI - 0.25, 0, 0), degrade(0xa0a0b8, 0xffffff)],
    ]);
    var tronc = maille(geoCorps, peau); tronc.castShadow = true; corps.add(tronc);
    var ventre = maille(formes.ventre, new T3.MeshBasicMaterial({ color: 0xffffff }), 0, 0.52, 0.16);
    ventre.scale.set(0.95, 1.05, 0.55); corps.add(ventre);
    var aura = maille(formes.aura, additif(0x3d8bff, { opacity: 0.16 }), 0, 0.58, 0);
    aura.scale.set(1, 1.12, 1); corps.add(aura);
    // Visage : deux grands yeux ronds (aucun visage humain), petite bouche.
    var visage = new T3.Group(); visage.position.set(0, 0.64, 0); corps.add(visage);
    var yeux = maille(A.fusion([
      [formes.oeil, M(-0.11, 0, 0.23, 0, 0, 0, 0.85, 1.2, 0.55), 0xffffff], [formes.oeil, M(0.11, 0, 0.23, 0, 0, 0, 0.85, 1.2, 0.55), 0xffffff],
      [formes.pupille, M(-0.105, -0.015, 0.275, 0, 0, 0, 1, 1.25, 0.6), 0x14102a], [formes.pupille, M(0.105, -0.015, 0.275, 0, 0, 0, 1, 1.25, 0.6), 0x14102a],
      [formes.reflet, M(-0.09, 0.02, 0.3), 0xffffff], [formes.reflet, M(0.12, 0.02, 0.3), 0xffffff],
      [formes.bouche, M(0, -0.13, 0.25, PI, 0, 0, 1, 0.8, 1), 0x14102a],
    ]), matYeux);
    visage.add(yeux);
    // Crêtes : une seule visible, selon la tenue.
    var matCrete = new T3.MeshBasicMaterial({ color: 0xfff3a0 });
    var cretes = [0, 1, 2, 3].map(function (n) { var c = maille(crete(n), matCrete); c.visible = false; corps.add(c); return c; });
    // Mains (sans bras) : elles tiennent la boule pendant la charge.
    var mainG = maille(formes.main, peau, -0.32, 0.5, 0.06), mainD = maille(formes.main, peau, 0.32, 0.5, 0.06);
    corps.add(mainG); corps.add(mainD);
    // Étincelles qui tournent autour de l'esprit.
    var eclats = new T3.Group(); eclats.position.y = 0.6; corps.add(eclats);
    var matEclat = new T3.MeshBasicMaterial({ color: 0xfff7c0 });
    for (var s = 0; s < 3; s++) eclats.add(maille(formes.eclat, matEclat, Math.cos(s * 2.1) * 0.46, Math.sin(s * 1.7) * 0.18, Math.sin(s * 2.1) * 0.46));
    // La boule en charge, devant les mains : cœur blanc, coque et halo à la couleur de l'esprit, deux arcs.
    var charge = new T3.Group(); charge.position.set(0, 0.52, 0.5); corps.add(charge);
    var cBoule = maille(formes.coeurBoule, new T3.MeshBasicMaterial({ color: 0xffffff }));
    var coque = maille(formes.coqueBoule, additif(0x3d8bff, { opacity: 0.55 }));
    var matArc = new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
    var arcs = [maille(formes.arc, matArc), maille(formes.arc, matArc)];
    arcs[1].rotation.x = PI / 2;
    var halo = maille(formes.halo, additif(0x3d8bff, { map: A.halo(), opacity: 0.9 }));
    halo.scale.setScalar(5);
    charge.add(cBoule); charge.add(coque); charge.add(arcs[0]); charge.add(arcs[1]); charge.add(halo);
    charge.visible = false;
    // Ombre ronde (sans ombres portées), anneau au sol (blanc pour le joueur), lueur à la couleur de l'esprit.
    var ombre = maille(formes.ombre, new T3.MeshBasicMaterial({ color: 0x0a0820, transparent: true, opacity: 0.4, depthWrite: false }), 0, 0.008, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(formes.anneau, new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.016, 0);
    anneau.rotation.x = -PI / 2; g.add(anneau);
    var lueur = maille(formes.lueur, additif(0x3d8bff, { map: A.halo(), opacity: 0.4 }), 0, 0.012, 0);
    lueur.rotation.x = -PI / 2; g.add(lueur);
    g.visible = false;
    return { g: g, dir: dir, corps: corps, tronc: tronc, peau: peau, ventre: ventre, aura: aura, visage: visage, yeux: yeux,
      cretes: cretes, matCrete: matCrete, mainG: mainG, mainD: mainD, eclats: eclats, charge: charge, coque: coque, arcs: arcs, halo: halo,
      ombre: ombre, anneau: anneau, lueur: lueur,
      px: 0, pz: 0, cap: 0, vitesse: 0, phase: 0, cligne: 0, couleur: -1, tenue: -1 };
  };
  // Couleur de la place et tenue (st : 0 à 63 ; crête = st & 3, teinte du ventre = (st >> 2) & 3).
  D.habiller = function (p, couleur, st) {
    if (p.couleur !== couleur) {
      p.couleur = couleur;
      p.peau.color.setHex(couleur); p.peau.emissive.setHex(couleur);
      p.aura.material.color.setHex(couleur); p.coque.material.color.setHex(couleur);
      p.halo.material.color.setHex(couleur); p.lueur.material.color.setHex(couleur);
      p.tenue = -1;
    }
    if (st !== p.tenue) {
      p.tenue = st;
      p.cretes.forEach(function (c, i) { c.visible = i === (st & 3); });
      var v = (st >> 2) & 3;
      p.ventre.material.color.setHex(A.melange(couleur, 0xffffff, [0.55, 0.7, 0.4, 0.85][v]));
      p.matCrete.color.setHex([0xfff3a0, A.melange(couleur, 0xffffff, 0.7), 0xffffff, 0xffe066][(st >> 4) & 3]);
    }
  };

  // --- Boule d'électricité en vol -----------------------------------------------------------------------
  D.boule = function () {
    if (!formes) fabriquer();
    var g = new T3.Group();
    var coeur = maille(formes.coeurBoule, new T3.MeshBasicMaterial({ color: 0xffffff }));
    var coque = maille(formes.coqueBoule, additif(0x3d8bff, { opacity: 0.6 }));
    var matArc = new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    var arcs = [maille(formes.arc, matArc), maille(formes.arc, matArc)];
    arcs[1].rotation.y = PI / 2;
    var halo = maille(formes.halo, additif(0x3d8bff, { map: A.halo(), opacity: 0.85 }));
    halo.scale.setScalar(5.5);
    g.add(coeur); g.add(coque); g.add(arcs[0]); g.add(arcs[1]); g.add(halo);
    var sol = maille(formes.lueur, additif(0x3d8bff, { map: A.halo(), opacity: 0.5 }), 0, 0, 0);
    sol.rotation.x = -PI / 2;
    g.visible = false; sol.visible = false;
    return { g: g, sol: sol, coque: coque, arcs: arcs, halo: halo, couleur: -1 };
  };
  D.teindreBoule = function (b, couleur) {
    if (b.couleur === couleur) return;
    b.couleur = couleur;
    b.coque.material.color.setHex(couleur); b.halo.material.color.setHex(couleur); b.sol.material.color.setHex(couleur);
  };

  // --- Nuage d'une manche ----------------------------------------------------------------------------------
  // Morceaux (identifiants fixes d'une forme) : anneau r ≥ 2 → r ; quart p du cœur → 100 + p ; centre → 200.
  // L'étape où chacun se dissipe dépend de la manche (ordre des quarts tiré par la simulation) : etape().
  function sidDe(f, id) { var r = f.r[id]; return r >= 2 ? r : r === 1 ? 100 + f.p[id] : 200; }
  D.etape = function (e, f, sid) { return sid < 100 ? f.RM - sid : sid < 200 ? e.nr + e.po[sid - 100] : e.nr + 4; };
  var COULEUR_EMISSIVE = 0x2a2358;
  // Formes communes à tous les nuages, bâties une fois : la bouffée (dessous et bourrelets) et la dalle d'une
  // case, couchée au sol, avec un léger bombé au milieu (normales calculées sur ce bombé).
  var formeBouffee = null, formeDalle = null;
  function bouffeeNuage() { return formeBouffee || (formeBouffee = sphere(1, 9, 6)); }
  function dalleNuage() {
    if (formeDalle) return formeDalle;
    var pl = new T3.PlaneGeometry(1, 1, 2, 2), p;
    pl.rotateX(-PI / 2);
    p = pl.attributes.position;
    for (var k = 0; k < p.count; k++) if (Math.abs(p.getX(k)) < 0.01 && Math.abs(p.getZ(k)) < 0.01) p.setY(k, 0.03);
    pl.computeVertexNormals();
    return (formeDalle = pl);
  }
  D.nuage = function (ca, H) {
    if (!formes) fabriquer();
    var f = O.forme(ca, H), n = f.n, g = new T3.Group();
    var groupes = {}, ordre = [];
    function groupe(sid) {
      if (groupes[sid]) return groupes[sid];
      var mat = A.matiere(0xffffff, { map: textureNuage(), vertexColors: true, bord: 0.35, teinteBord: 0xd9c8ff, emissive: COULEUR_EMISSIVE });
      var G = { sid: sid, mat: mat, dessus: [], bords: {}, pierres: [], lum: [], cases: [], g: new T3.Group(), maillesBords: [] };
      groupes[sid] = G; ordre.push(sid);
      return G;
    }
    var bouffee = bouffeeNuage(), dalle = dalleNuage();
    function solide(i, j) { if (i < -H || i > H || j < -H || j > H) return false; return f.s[(j + H) * n + (i + H)] === 1; }
    for (var j = -H; j <= H; j++) for (var i = -H; i <= H; i++) {
      var id = (j + H) * n + (i + H);
      if (f.s[id] !== 1) continue;
      var sid = sidDe(f, id), G = groupe(sid);
      G.cases.push(i, j);
      // Dessus : une dalle de 1 m, coordonnées d'image prises au sol (le carrelage se suit d'une case à l'autre).
      G.dessus.push([dalle, M(i, 0, j), 0xffffff, true]);
      // Dessous : une grosse bouffée sombre (le nuage a de l'épaisseur).
      var h = hash(i * 31 + j * 17 + ca * 7);
      G.dessus.push([bouffee, M(i, -0.42 - h * 0.12, j, 0, h * 3, 0, 0.66, 0.42, 0.66), degrade(0x4a4478, 0xb9b3dc)]);
      // Bourrelets des bords : vers chaque voisin d'un autre morceau (ou le vide), rangés par ce voisin.
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var vi = i + d[0], vj = j + d[1], autre = solide(vi, vj) ? sidDe(f, (vj + H) * n + (vi + H)) : -1;
        if (autre === sid) return;
        var l = G.bords[autre] || (G.bords[autre] = []);
        var ex = i + d[0] * 0.5, ez = j + d[1] * 0.5, tx = d[1], tz = d[0];
        for (var q = -1; q <= 1; q += 2) {
          var hh = hash(i * 13 + j * 7 + q * 5 + d[0] * 3 + d[1] * 11);
          l.push([bouffee, M(ex + tx * q * 0.26 - d[0] * 0.08, -0.12, ez + tz * q * 0.26 - d[1] * 0.08, 0, hh * 3, 0, 0.32 + hh * 0.05, 0.2, 0.32 + hh * 0.05), degrade(0x6e68a4, 0xfbfaff)]);
        }
        l.push([bouffee, M(ex - d[0] * 0.02, -0.46, ez - d[1] * 0.02, 0, 0, 0, 0.4, 0.3, 0.4), degrade(0x3a3466, 0x9d97c8)]);
      });
    }
    // Pierres de foudre : roche sombre en aiguilles, veines lumineuses ; elles partent avec leur anneau.
    var ob = f.ob;
    for (var o = 0; o < ob.length; o += 4) {
      var x = ob[o] / 1000, z = ob[o + 1] / 1000, R = ob[o + 2] / 1000, Gp = groupe(ob[o + 3] >= 2 ? ob[o + 3] : 200);
      var rot = hash(o * 7 + 3) * PI;
      Gp.pierres.push([new T3.CylinderGeometry(R * 0.55, R, 0.5, 7), M(x, 0.25, z, 0, rot, 0), 0x3b3658]);
      Gp.pierres.push([new T3.ConeGeometry(R * 0.62, 1.25, 6), M(x, 1.1, z, 0.06, rot, -0.04), 0x4a4470]);
      Gp.pierres.push([new T3.ConeGeometry(R * 0.4, 0.8, 5), M(x + R * 0.45, 0.62, z - R * 0.2, 0.1, rot + 1, 0.35), 0x423d66]);
      Gp.pierres.push([new T3.ConeGeometry(R * 0.36, 0.7, 5), M(x - R * 0.42, 0.55, z + R * 0.25, -0.15, rot + 2, -0.3), 0x3f3a60]);
      Gp.lum.push([boite(0.05, 0.9, 0.05), M(x + R * 0.18, 0.9, z + R * 0.42, 0.12, 0, -0.08), 0x8ff4ff]);
      Gp.lum.push([boite(0.04, 0.55, 0.04), M(x - R * 0.3, 0.55, z + R * 0.3, -0.2, 0, 0.3), 0x8ff4ff]);
      Gp.lum.push([new T3.IcosahedronGeometry(0.14, 0), M(x, 1.82, z), 0xd8fcff]);
      Gp.lum.push([new T3.PlaneGeometry(1.4, 1.4), M(x, 0.02, z, -PI / 2, 0, 0), 0x2a6a7a]);
    }
    var matPierre = null;
    ordre.forEach(function (sid) {
      var G = groupes[sid];
      var base = maille(fusionVite(G.dessus, true), G.mat);
      base.receiveShadow = true; G.g.add(base);
      Object.keys(G.bords).forEach(function (cle) {
        var m = maille(fusionVite(G.bords[cle], true), G.mat);
        m.receiveShadow = true; m.visible = false; m.userData.autre = +cle;
        G.g.add(m); G.maillesBords.push(m);
      });
      if (G.pierres.length) {
        if (!matPierre) matPierre = A.matiere(0xffffff, { vertexColors: true, bord: 0.5, teinteBord: 0x8ff4ff });
        var pr = maille(A.fusion(G.pierres), matPierre); pr.castShadow = true; pr.receiveShadow = true; G.g.add(pr);
        // Veines (opaques) et reflet au sol (halo).
        var veines = G.lum.filter(function (x) { return !(x[0] instanceof T3.PlaneGeometry); });
        var reflets = G.lum.filter(function (x) { return x[0] instanceof T3.PlaneGeometry; });
        G.g.add(maille(A.fusion(veines), new T3.MeshBasicMaterial({ vertexColors: true })));
        if (reflets.length) G.g.add(maille(A.fusion(reflets, { uv: true }), additif(0xffffff, { vertexColors: true, map: A.halo() })));
      }
      g.add(G.g);
    });
    return { groupe: g, f: f, groupes: groupes, ordre: ordre, ca: ca, H: H };
  };

  // --- Petit nuage des spectateurs ---------------------------------------------------------------------
  var matPetit = null, geoPetit = null;
  D.petitNuage = function () {
    if (!formes) fabriquer();
    if (!geoPetit) {
      var b = sphere(1, 10, 7), l = [];
      [[0, 0, 0, 0.62, 0.32], [0.45, -0.04, 0.12, 0.4, 0.26], [-0.45, -0.04, -0.08, 0.42, 0.27], [0.1, -0.05, 0.42, 0.38, 0.24], [-0.12, -0.06, -0.42, 0.38, 0.24], [0, -0.2, 0, 0.5, 0.22]].forEach(function (s) {
        l.push([b, M(s[0], s[1] - 0.08, s[2], 0, 0, 0, s[3], s[4], s[3]), degrade(0x5a5490, 0xf4f2ff)]);
      });
      geoPetit = A.fusion(l);
      matPetit = A.matiere(0xffffff, { vertexColors: true, bord: 0.5, teinteBord: 0xd9c8ff, emissive: COULEUR_EMISSIVE });
    }
    var m = maille(geoPetit, matPetit);
    m.visible = false;
    return m;
  };

  // --- Mer de nuages en contrebas, éclairs au loin ------------------------------------------------------------
  // Des bancs de nuages sombres tout autour et loin dessous ; des lueurs d'éclair s'y allument (eclairer).
  D.mer = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), l = [], b = sphere(1, 16, 9), lueurs = [];
    // Bancs de nuages loin dessous : chacun fait de trois bouffées aplaties, sombres, au dessus à peine
    // éclairé par la lune (le brouillard les fond dans la nuit).
    for (var k = 0; k < 150; k++) {
      var a = hash(k * 7 + 1) * PI * 2, d = 16 + Math.pow(hash(k * 13 + 2), 0.75) * 125, y = -30 - hash(k * 5 + 3) * 12 - d * 0.1;
      var r = 5 + hash(k * 11 + 4) * 6 + d * 0.05, x = Math.cos(a) * d, z = Math.sin(a) * d;
      for (var q = 0; q < 3; q++) {
        var aq = a + (q - 1) * 1.7, rq = r * (q === 1 ? 1 : 0.68), o = (q === 1 ? 0 : r * 0.75);
        l.push([b, M(x + Math.cos(aq + PI / 2) * o, y - (q === 1 ? 0 : r * 0.08), z + Math.sin(aq + PI / 2) * o, 0, a, 0, rq, rq * 0.42, rq * 0.85), degrade(0x0b0a20, 0x332e66)]);
      }
    }
    // Le dessous, droit sous le nuage : une nappe plus basse (on la voit entre les morceaux qui partent).
    for (k = 0; k < 26; k++) {
      var a2 = hash(k * 19 + 5) * PI * 2, d2 = hash(k * 23 + 6) * 11;
      l.push([b, M(Math.cos(a2) * d2, -40 - hash(k * 3) * 5, Math.sin(a2) * d2, 0, 0, 0, 8, 2.4, 8), degrade(0x0a0920, 0x2c2858)]);
    }
    var mer = maille(A.fusion(l), A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0x6f62d8, emissive: 0x06051a }));
    g.add(mer);
    // Lueurs d'éclair dans la mer de nuages (halos qui s'allument un instant).
    var matL = [];
    for (k = 0; k < 7; k++) {
      var a3 = (k / 7) * PI * 2 + hash(k * 5) * 0.6, d3 = 25 + hash(k * 9 + 1) * 60;
      var mat = additif(0xd6ccff, { map: A.halo(), opacity: 0, fog: false });
      var pl = maille(formes.halo, mat, Math.cos(a3) * d3, -28 - hash(k) * 10, Math.sin(a3) * d3);
      pl.scale.setScalar(26 + hash(k * 3) * 18);
      g.add(pl); lueurs.push(pl); matL.push(mat);
    }
    // Éclairs : quatre zigzags de lumière, plantés dans les nuages, allumés à tour de rôle.
    var traits = [];
    for (k = 0; k < 4; k++) {
      var seg = [], x = 0, y = 0, zz = 0;
      for (var s = 0; s < 9; s++) {
        var nx = x + (hash(k * 41 + s * 3) - 0.5) * 3.2, ny = y - 2 - hash(k * 7 + s) * 1.6, nz = zz + (hash(k * 13 + s * 5) - 0.5) * 1.5;
        var dx = nx - x, dy = ny - y, dz = nz - zz, lg = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var bx = boite(0.18, lg, 0.18);
        var q = new T3.Quaternion().setFromUnitVectors(new T3.Vector3(0, 1, 0), new T3.Vector3(dx / lg, dy / lg, dz / lg));
        var m4 = new T3.Matrix4().compose(new T3.Vector3((x + nx) / 2, (y + ny) / 2, (zz + nz) / 2), q, new T3.Vector3(1, 1, 1));
        seg.push([bx, m4, 0xffffff]);
        // Petite branche.
        if (s === 3 || s === 6) seg.push([boite(0.1, 2.2, 0.1), M(nx + 0.6, ny - 0.8, nz, 0, 0, 0.6 * (s === 3 ? 1 : -1)), 0xe8e2ff]);
        x = nx; y = ny; zz = nz;
      }
      var a4 = (k / 4) * PI * 2 + 0.4, d4 = 55 + k * 12;
      var tr = maille(A.fusion(seg), new T3.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false }), Math.cos(a4) * d4, 6, Math.sin(a4) * d4);
      tr.scale.setScalar(1.6);
      g.add(tr); traits.push(tr);
    }
    // Éclair en cours : f (force de 0 à 1) qui retombe ; lueurs et traits allumés selon f.
    var etat = { f: 0, lueur: -1, trait: -1, prochain: 3, double: 0 };
    return {
      groupe: g,
      // dt : secondes ; renvoie la force de l'éclair (0 à 1) pour la lumière de la scène.
      maj: function (dt, t) {
        etat.prochain -= dt;
        if (etat.prochain <= 0) {
          etat.f = 1; etat.lueur = Math.floor(Math.random() * lueurs.length);
          etat.trait = Math.random() < 0.55 ? Math.floor(Math.random() * traits.length) : -1;
          etat.prochain = 2.5 + Math.random() * 5.5; etat.double = Math.random() < 0.5 ? 0.18 : 0;
          if (etat.trait >= 0) { var tr = traits[etat.trait]; tr.rotation.y = Math.random() * PI * 2; }
        }
        if (etat.double > 0) { etat.double -= dt; if (etat.double <= 0) etat.f = 0.85; }
        etat.f = Math.max(0, etat.f - dt * 3.2);
        var vacille = etat.f > 0 ? etat.f * (0.75 + 0.25 * Math.sin(t * 60)) : 0;
        for (var i = 0; i < lueurs.length; i++) matL[i].opacity = i === etat.lueur ? vacille * 0.85 : 0;
        for (i = 0; i < traits.length; i++) { traits[i].visible = i === etat.trait && vacille > 0.05; traits[i].material.opacity = vacille; }
        return vacille;
      },
      eclairer: function () { etat.prochain = 0; },
      // Affiche : un éclair figé en (x, y, z), sa lueur dans les nuages en dessous.
      figer: function (x, y, z, s) {
        for (var i = 0; i < traits.length; i++) traits[i].visible = i === 0;
        traits[0].position.set(x, y, z); traits[0].scale.setScalar(s); traits[0].rotation.y = 0.3; traits[0].material.opacity = 1;
        for (i = 0; i < lueurs.length; i++) matL[i].opacity = 0;
        lueurs[0].position.set(x, y - 34 * s / 1.6, z); lueurs[0].scale.setScalar(60); matL[0].opacity = 0.75;
      },
    };
  };

  // --- Ciel : étoiles et lune (vues de biais : menu, affiche) -----------------------------------------------
  D.ciel = function () {
    var g = new T3.Group(), n = 260, pos = new Float32Array(n * 3);
    for (var k = 0; k < n; k++) {
      var a = hash(k * 3 + 1) * PI * 2, h = 0.08 + hash(k * 5 + 2) * 0.9, r = 280;
      pos[k * 3] = Math.cos(a) * Math.cos(h) * r; pos[k * 3 + 1] = Math.sin(h) * r; pos[k * 3 + 2] = Math.sin(a) * Math.cos(h) * r;
    }
    var geo = new T3.BufferGeometry(); geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    var etoiles = new T3.Points(geo, new T3.PointsMaterial({ color: 0xdfe4ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, depthWrite: false }));
    etoiles.renderOrder = -9; etoiles.frustumCulled = false;
    g.add(etoiles);
    var lune = maille(new T3.PlaneGeometry(60, 60), additif(0xb8c4ff, { map: A.halo(), opacity: 0.6, fog: false }), -110, 95, -150);
    lune.lookAt(0, 0, 0); lune.renderOrder = -8; g.add(lune);
    var disque = maille(new T3.CircleGeometry(7, 40), new T3.MeshBasicMaterial({ color: 0xf2f0ff, fog: false, transparent: true, opacity: 0.95, depthWrite: false }), -109, 94.5, -149);
    disque.lookAt(0, 0, 0); disque.renderOrder = -7; g.add(disque);
    return { groupe: g, lune: lune, disque: disque };
  };

  // --- Pluie ------------------------------------------------------------------------------------------------
  // n gouttes dans une boîte de demi-largeur d autour du point suivi ; elles passent le long du nuage et
  // continuent vers la mer de nuages. Éclaboussures sur le nuage (surNuage(x, z) : la case porte-t-elle ?).
  D.pluie = function (n, d) {
    var gouttes = new T3.InstancedMesh(new T3.BoxGeometry(0.014, 0.7, 0.014), additif(0xb4c2ff, { opacity: 0.38 }), n);
    gouttes.frustumCulled = false;
    var G = [];
    for (var i = 0; i < n; i++) G.push({ x: (hash(i * 3 + 1) - 0.5) * 2 * d, y: 12 - hash(i * 7 + 2) * 26, z: (hash(i * 11 + 3) - 0.5) * 2 * d, v: 14 + hash(i) * 5 });
    var NE = 30, ecl = new T3.InstancedMesh(new T3.RingGeometry(0.6, 1, 14), additif(0xc8d2ff, { opacity: 0.45, side: T3.DoubleSide }), NE);
    ecl.frustumCulled = false;
    var E = []; for (i = 0; i < NE; i++) E.push({ t: hash(i * 5), x: 0, z: 0, ok: false });
    var tmp = new T3.Object3D(), g = new T3.Group(); g.add(gouttes); g.add(ecl);
    var vent = 0.22;
    return {
      groupe: g,
      maj: function (dt, cx, cz, demi, surNuage) {
        for (var i = 0; i < n; i++) {
          var p = G[i];
          p.y -= p.v * dt; p.x += vent * p.v * dt * 0.1;
          if (p.y < -14) { p.y += 26; p.x = (Math.random() - 0.5) * 2 * d; p.z = (Math.random() - 0.5) * 2 * d; }
          tmp.position.set(cx + p.x, p.y, cz + p.z); tmp.rotation.set(0, 0, -vent * 0.1); tmp.scale.set(1, 1, 1); tmp.updateMatrix();
          gouttes.setMatrixAt(i, tmp.matrix);
        }
        gouttes.instanceMatrix.needsUpdate = true;
        for (i = 0; i < NE; i++) {
          var e = E[i];
          e.t += dt * 2.4;
          if (e.t >= 1) { e.t -= 1; e.x = (Math.random() * 2 - 1) * demi; e.z = (Math.random() * 2 - 1) * demi; e.ok = !surNuage || surNuage(e.x, e.z); }
          var s = e.ok ? 0.04 + e.t * 0.15 : 0;
          tmp.position.set(e.x, 0.04, e.z); tmp.rotation.set(-PI / 2, 0, 0); tmp.scale.set(s, s, 1); tmp.updateMatrix();
          ecl.setMatrixAt(i, tmp.matrix);
        }
        ecl.instanceMatrix.needsUpdate = true;
      },
    };
  };
})();
