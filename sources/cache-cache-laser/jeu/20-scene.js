/*
 * 20-scene (Cache-Cache Laser) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une arène de tir laser la nuit : cloisons peintes de motifs fluo sous la lumière noire, néons, brume légère,
 * galeries de spectateurs, faisceaux des projecteurs (formes dans 18-decor, outils dans 15-atelier).
 *
 * Vision limitée : la toile « masque » (rouge = vu maintenant, vert = déjà vu dans la manche) est peinte à
 * chaque tick d'après les lignes de vue des « yeux » du joueur (lui et ses coéquipiers en jeu, F.vue) ; les
 * matières de l'arène s'y assombrissent (D.brumer). Le masque n'est qu'un décor : qui est dessiné vient de la
 * simulation (F.vue.joueurVu, c'est-à-dire e.vu), jamais de la toile. Un joueur caché n'est pas dessiné, n'a
 * pas d'étiquette (positionEcran rend null) ; un rayon n'est dessiné que sur ses morceaux vus.
 *
 * Caméra : du côté (un des quatre axes) où le joueur a commencé la manche, en plongée. Elle montre toute
 * l'arène quand elle tient assez grand à l'écran ; sinon elle suit le joueur (sorti : un coéquipier en jeu ;
 * plus personne à suivre : toute l'arène).
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor, V = F.vue;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();
  var hash = F.hash;
  var HAUT_ARME = 1.08;                              // hauteur des rayons (le canon des pistolets)

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 320);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x07051a);
    R.scene.fog = new T3.Fog(new T3.Color(0x120c2e), 34, 130);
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
  // Appareil lent : la brume et les spectateurs d'abord, les ombres au prochain moment calme, puis la finesse.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; if (G.brume) G.brume.points.visible = false; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : lumières, joueurs, effets ----------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    // Lumière noire : un ciel violet, une lampe froide qui porte les ombres, un contre-jour rose.
    G.hemi = new T3.HemisphereLight(0x8d7dff, 0x1a0d33, 1.25); sc.add(G.hemi);
    G.lampe = new T3.DirectionalLight(0xc4ccff, 1.25); G.lampe.position.set(-0.4, 1, 0.3); sc.add(G.lampe);
    A.soleil(G.lampe, 12.5);
    G.rose = new T3.DirectionalLight(0xff5fd8, 0.55); G.rose.position.set(0.6, 0.5, -0.7); sc.add(G.rose);
    G.arenes = {}; G.arene = null; G.salles = {}; G.salle = null;
    G.joueurs = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.joueur(); G.joueurs.push(p); sc.add(p.g); }
    construireParticules();
    construireOndes();
    construireRayons();
    construireMasque();
    if (A.qualite > 0) { G.brume = D.brume(A.qualite > 1 ? 150 : 80); sc.add(G.brume.points); }
  }

  // L'arène (labyrinthe) d'une carte et d'une taille, et la salle autour : bâties une fois, gardées ensuite.
  function arene(ca, N) {
    var cle = ca + ':' + N;
    if (!G.arenes[cle]) { G.arenes[cle] = D.arene(ca, N); R.scene.add(G.arenes[cle].groupe); }
    if (!G.salles[N]) { G.salles[N] = D.salle(N); G.salles[N].groupe.visible = false; R.scene.add(G.salles[N].groupe); }
    return G.arenes[cle];
  }
  function choisirArene(e) {
    if (G.arene) G.arene.groupe.visible = false;
    if (G.salle) G.salle.groupe.visible = false;
    G.arene = arene(e.ca, e.N); G.arene.groupe.visible = true;
    G.salle = G.salles[e.N]; G.salle.groupe.visible = true;
  }

  // --- Particules (étincelles) et ondes au sol ------------------------------------------------------------
  var NP = 220, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.045, 0), D.additif(0xffffff, { opacity: 1 }), NP);
    G.part.frustumCulled = false; G.part.renderOrder = 6;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.3 + Math.random() * 1.0);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 1.0; p.g = gravite === undefined ? 6 : gravite;
      G.part.setColorAt(i, coul.setHex(couleur));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
  }
  S.emettre = function (x, y, couleur, n) { emettre(x * K, HAUT_ARME, y * K, couleur === undefined ? 0xffffff : couleur, n || 8, 1.2, 0.4, 4); };
  function majParticules(dt) {
    var actif = false;
    for (var i = 0; i < NP; i++) {
      var p = P[i];
      if (p.vie <= 0) continue;
      actif = true;
      p.vie -= dt;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy = -p.vy * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }
  var NO = 10, ONDES = [];
  function construireOndes() {
    var geo = new T3.RingGeometry(0.86, 1, 40);
    for (var i = 0; i < NO; i++) {
      var m = maille(geo, D.additif(0xffffff, { opacity: 0 }), 0, 0.03, 0);
      m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 6; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, z, couleur, taille) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, 0.03, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  S.onde = function (x, y, couleur, taille) { onde(x * K, y * K, couleur, taille); };
  function majOndes(dt) {
    ONDES.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / 0.55;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.3 + f * 1.6) * r.max);
      r.m.material.opacity = 0.9 * (1 - f);
    });
  }

  // --- Rayons ---------------------------------------------------------------------------------------------------
  // Réserve de 18 rayons (deux rubans couchés : un cœur blanc, une lueur de la couleur du tireur). Un tir peut
  // donner plusieurs morceaux (seulement ceux qui traversent la zone vue).
  var NR = 18, RAYONS = [], rayonSuivant = 0;
  function construireRayons() {
    var geo = new T3.PlaneGeometry(1, 1); geo.rotateX(-PI / 2);
    var tex = D.textureRayon();
    for (var i = 0; i < NR; i++) {
      var g = new T3.Group();
      var lueur = maille(geo, D.additif(0xffffff, { map: tex, opacity: 0, side: T3.DoubleSide }));
      var coeur = maille(geo, D.additif(0xffffff, { map: tex, opacity: 0, side: T3.DoubleSide }), 0, 0.004, 0);
      lueur.renderOrder = 7; coeur.renderOrder = 8;
      g.add(lueur); g.add(coeur); g.visible = false; R.scene.add(g);
      RAYONS.push({ g: g, lueur: lueur, coeur: coeur, t: 9, L: 1 });
    }
  }
  function poserRayon(x0, z0, x1, z1, couleur) {
    var dx = x1 - x0, dz = z1 - z0, L = Math.sqrt(dx * dx + dz * dz);
    if (L < 0.05) return;
    var r = RAYONS[rayonSuivant]; rayonSuivant = (rayonSuivant + 1) % NR;
    r.g.position.set((x0 + x1) / 2, HAUT_ARME, (z0 + z1) / 2);
    r.g.rotation.y = Math.atan2(dx, dz);
    r.L = L; r.t = 0; r.g.visible = true;
    r.lueur.material.color.setHex(couleur);
    r.coeur.material.color.setHex(A.melange(couleur, 0xffffff, 0.65));
  }
  function majRayons(dt) {
    if (window.JEL_APERCU) dt = 0;                   // image du jeu : le tir du moment reste dessiné
    RAYONS.forEach(function (r) {
      if (!r.g.visible) return;
      r.t += dt;
      var f = r.t / 0.28;
      if (f >= 1) { r.g.visible = false; return; }
      var a = 1 - f * f;
      r.lueur.scale.set(0.5 * (1 + f * 0.6), 1, r.L); r.lueur.material.opacity = 0.75 * a;
      r.coeur.scale.set(0.12 * (1 - f * 0.5), 1, r.L); r.coeur.material.opacity = a;
    });
  }
  // Tir du joueur a : morceaux vus [[x0, y0, x1, y1], …] (millièmes) ; depuisArme : le tireur est vu (éclair
  // au canon) ; impactVu : l'impact est vu (étincelles).
  S.rayon = function (e, a, morceaux, depuisArme, impactVu) {
    var couleur = F.couleur(e, a), p = G.joueurs[a], gx = e.gx[a], gy = e.gy[a], l = Math.sqrt(gx * gx + gy * gy) || 1;
    var ux = gx / l, uz = gy / l;
    for (var i = 0; i < morceaux.length; i++) {
      var m = morceaux[i], x0 = m[0] * K, z0 = m[1] * K, x1 = m[2] * K, z1 = m[3] * K;
      // Le premier morceau d'un tireur vu part du canon (devant lui), pas du milieu du corps.
      if (i === 0 && depuisArme && Math.abs(x0 - e.px[a] * K) < 0.01 && Math.abs(z0 - e.py[a] * K) < 0.01) {
        var lg = Math.sqrt((x1 - x0) * (x1 - x0) + (z1 - z0) * (z1 - z0)), av = Math.min(0.62, lg * 0.9);
        x0 += ux * av; z0 += uz * av;
      }
      poserRayon(x0, z0, x1, z1, couleur);
    }
    if (depuisArme) {
      p.recul = performance.now() / 1000;
      emettre(e.px[a] * K + ux * 0.65, HAUT_ARME, e.py[a] * K + uz * 0.65, A.melange(couleur, 0xffffff, 0.5), 5, 0.9, 0.18, 0);
    }
    var fin = morceaux[morceaux.length - 1];
    if (impactVu && fin) {
      var ix = fin[2] * K, iz = fin[3] * K;
      emettre(ix - ux * 0.05, HAUT_ARME, iz - uz * 0.05, couleur, 9, 1.4, 0.35, 5);
      emettre(ix - ux * 0.05, HAUT_ARME, iz - uz * 0.05, 0xffffff, 4, 1.0, 0.25, 5);
    }
  };
  // Le joueur a est touché par b (appelé seulement si on le voit) : son gilet clignote puis s'éteint, des
  // étoiles tournent, une colonne de lumière l'emporte hors de l'arène.
  S.touche = function (e, a, b) {
    var p = G.joueurs[a], maintenant = performance.now() / 1000;
    p.sortie = maintenant; p.px = e.px[a] * K; p.pz = e.py[a] * K;
    var c = F.couleur(e, a);
    emettre(p.px, 1.2, p.pz, c, 18, 1.6, 0.6, 4);
    emettre(p.px, 1.2, p.pz, 0xfff3a8, 10, 1.3, 0.5, 3);
    onde(p.px, p.pz, c, 1.3);
    onde(p.px, p.pz, F.couleur(e, b), 0.8);
  };
  var DUREE_SORTIE = 1.45;
  function enSortie(p, maintenant) { return p.sortie >= 0 && maintenant - p.sortie < DUREE_SORTIE; }

  // --- Vision limitée : la toile du masque ------------------------------------------------------------------
  // Deux toiles carrées couvrant [−C, C]² : « memoire » (vert, tout ce qu'on a vu dans la manche) et « masque »
  // (mémoire + rouge : ce qu'on voit en ce moment), envoyée telle quelle à la carte graphique (filtre linéaire,
  // sans mipmaps, sans conversion de couleurs). Repeinte quand le tick ou les yeux changent, jamais à chaque image.
  var MQ = { cle: '', cleMem: '', w: 0, C: 12, n: 0, cos: null, sin: null };
  function construireMasque() {
    var t = A.qualite > 1 ? 256 : A.qualite > 0 ? 192 : 128;
    MQ.taille = t;
    MQ.cv = document.createElement('canvas'); MQ.cv.width = MQ.cv.height = t;
    MQ.mem = document.createElement('canvas'); MQ.mem.width = MQ.mem.height = t;
    MQ.cx = MQ.cv.getContext('2d'); MQ.mx = MQ.mem.getContext('2d');
    MQ.tex = new T3.CanvasTexture(MQ.cv);
    MQ.tex.generateMipmaps = false; MQ.tex.minFilter = MQ.tex.magFilter = 1006; MQ.tex.flipY = false;   // 1006 : LinearFilter
    D.BRUME.uMasque.value = MQ.tex;
    MQ.cx.fillStyle = '#000'; MQ.cx.fillRect(0, 0, t, t);
    rayons(A.qualite > 1 ? 720 : A.qualite > 0 ? 480 : 360);
  }
  function rayons(n) {
    MQ.n = n; MQ.cos = new Float32Array(n); MQ.sin = new Float32Array(n);
    for (var i = 0; i < n; i++) { MQ.cos[i] = Math.cos(i * 2 * PI / n); MQ.sin[i] = Math.sin(i * 2 * PI / n); }
  }
  // Distance (m) jusqu'où le rayon (ox, oz) → (dx, dz) éclaire : jusqu'à la première cloison, et un peu dedans
  // (jusqu'à sa sortie, 55 cm au plus) pour éclairer son dessus ; à peine dans l'enceinte.
  function lancer(Gr, ox, oz, dx, dz) {
    var N = Gr.N, NF = Gr.NF, mur = Gr.mur;
    var X = (ox + N + 0.25) * 2, Z = (oz + N + 0.25) * 2, ix = Math.floor(X), iz = Math.floor(Z);
    var sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, adx = Math.abs(dx) || 1e-9, adz = Math.abs(dz) || 1e-9;
    var tdx = 0.5 / adx, tdz = 0.5 / adz;
    var tmx = (sx > 0 ? ix + 1 - X : X - ix) * tdx, tmz = (sz > 0 ? iz + 1 - Z : Z - iz) * tdz;
    var t = 0, dans = -1;
    for (var g = 0; g < 400; g++) {
      if (tmx < tmz) { t = tmx; ix += sx; tmx += tdx; } else { t = tmz; iz += sz; tmz += tdz; }
      var bord = ix <= 0 || iz <= 0 || ix >= NF - 1 || iz >= NF - 1, plein = bord || mur[iz * NF + ix] === 1;
      if (dans < 0) {
        if (plein) { if (bord) return t + 0.04; dans = t; }
      } else if (!plein) return Math.min(t - 0.03, dans + 0.55);
      else if (bord || t - dans > 0.55) return dans + 0.55;
    }
    return t;
  }
  function peindreMasque(e, yeux) {
    var t = MQ.taille, C = MQ.C, sc = t / (2 * C), Gr = O.grille(e), n = MQ.n;
    var cleMem = e.man + ':' + e.ca + ':' + e.N + ':' + (yeux.length ? e.eq[yeux[0]] : -1);
    if (cleMem !== MQ.cleMem) { MQ.cleMem = cleMem; MQ.mx.setTransform(1, 0, 0, 1, 0, 0); MQ.mx.clearRect(0, 0, t, t); }
    var chemins = [];
    for (var k = 0; k < yeux.length; k++) {
      var c = yeux[k], ox = e.px[c] * K, oz = e.py[c] * K, ch = new Path2D();
      for (var i = 0; i < n; i++) {
        var d = lancer(Gr, ox, oz, MQ.cos[i], MQ.sin[i]), x = ox + MQ.cos[i] * d, z = oz + MQ.sin[i] * d;
        if (i) ch.lineTo(x, z); else ch.moveTo(x, z);
      }
      ch.closePath();
      chemins.push(ch);
    }
    var mx = MQ.mx, cx = MQ.cx;
    mx.setTransform(sc, 0, 0, sc, C * sc, C * sc); mx.fillStyle = '#00ff00';
    chemins.forEach(function (ch) { mx.fill(ch); });
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalCompositeOperation = 'source-over';
    cx.fillStyle = '#000'; cx.fillRect(0, 0, t, t);
    cx.drawImage(MQ.mem, 0, 0);
    cx.setTransform(sc, 0, 0, sc, C * sc, C * sc); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = '#ff0000';
    chemins.forEach(function (ch) { cx.fill(ch); });
    cx.globalCompositeOperation = 'source-over'; cx.setTransform(1, 0, 0, 1, 0, 0);
    MQ.tex.needsUpdate = true;
  }
  // Force de l'ombre : 1 pendant que l'on cherche, 0 (lumières rallumées) quand on voit tout.
  function majMasque(e, moi, dt, sans) {
    var u = D.BRUME.uCadre.value;
    MQ.C = e.N + 0.6;
    u[0] = -MQ.C; u[1] = -MQ.C; u[2] = 1 / (2 * MQ.C);
    var tout = sans || V.tout(e, moi), cible = tout ? 0 : 1;
    if (MQ.cleW !== e.man + ':' + e.ph && e.ph === 0) MQ.w = cible;      // début de manche : tout de suite
    MQ.cleW = e.man + ':' + e.ph;
    MQ.w += (cible - MQ.w) * Math.min(1, dt * (cible ? 6 : 2.2));
    if (Math.abs(MQ.w - cible) < 0.004) MQ.w = cible;
    u[3] = MQ.w;
    if (tout) return;
    var yeux = V.yeux(e, moi), cle = e.k + ':' + e.man + ':' + yeux.join(',');
    if (cle === MQ.cle) return;
    MQ.cle = cle;
    peindreMasque(e, yeux);
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, vp: 0, fx: 0, fz: 0, pret: false, decale: 0, x: 0, z: 0, dd: 30 };
  var PPM_MIN = 30;                                  // un joueur doit faire au moins une vingtaine de pixels de large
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
  function pixelsParMetre(cible, u) {
    var cam = R.camera, px = -u[1], pz = u[0];
    v3.set(cible[0], 0, cible[1]).project(cam); var x0 = v3.x;
    v3.set(cible[0] + px, 0, cible[1] + pz).project(cam);
    return Math.abs(v3.x - x0) * R.l / 2;
  }
  function cadrer(e, u) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    // Téléphone tenu droit : l'arène se cadre entre les scores (en haut) et la croix des flèches (en bas).
    var fl = portrait && F.manette && F.manette.basFleches ? F.manette.basFleches() : 0;
    var cle = e.N + ':' + l + ':' + h + ':' + u[0] + ':' + u[1] + ':' + fl;
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.16 : 1.03;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? Math.max(30, fl + 8) : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = e.N - 0.05, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 1.1, j * H]); }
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
    cadre.dTout = d; cadre.tz = tz; cadre.elev = elev; cadre.decale = 0;
    cadre.dSuivi = d * ppm / PPM_MIN;
    if (cadre.suivi) {
      cadre.vu = l / 2 / PPM_MIN;                   // demi-largeur vue (m)
      cadre.vp = (h - (portrait ? hautPx + basPx : 0)) / 2 / (PPM_MIN * Math.sin(elev));
      if (portrait) cadre.decale = (basPx - hautPx) / 2 / (PPM_MIN * Math.sin(elev));
    }
  }
  var secousse = { f: 0 };
  // Qui la caméra suit : le joueur en jeu, sinon un coéquipier en jeu ; personne (−1) : toute l'arène.
  function suivi(e, moi) {
    if (moi >= 0 && moi < e.nc && e.vi[moi] && e.ph <= 1) return moi;
    if (moi < 0 || e.ph > 1) return -1;
    var l = V.yeux(e, moi);
    return l.length ? l[0] : -1;
  }
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, el = cadre.elev, tx, tz, d;
    if (orbite !== undefined) {
      var dd = cadre.dTout * 0.95, hz = Math.cos(el * 0.9) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0; cadre.pret = false;
      return;
    }
    var qui = cadre.suivi ? suivi(e, moi) : -1;
    if (qui >= 0) {
      var p = G.joueurs[qui], fx = p.px, fz = p.pz;
      var px = -u[1], pz = u[0], bord = e.N + 0.9;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      var limL = Math.max(0, bord - cadre.vu * 0.85), limP = Math.max(limL, bord - cadre.vp * 0.85);
      a = borne(a, -limP, limP); b = borne(b, -limL, limL);
      tx = a * u[0] + b * px + u[0] * cadre.decale; tz = a * u[1] + b * pz + u[1] * cadre.decale; d = cadre.dSuivi;
    } else { tx = u[0] * cadre.tz; tz = u[1] * cadre.tz; d = cadre.dTout; }
    if (!cadre.pret) { cadre.x = tx; cadre.z = tz; cadre.dd = d; cadre.pret = true; }
    var f = Math.min(1, (dt || 0.016) * 4.5), fd = Math.min(1, (dt || 0.016) * 2.2);
    cadre.x += (tx - cadre.x) * f; cadre.z += (tz - cadre.z) * f; cadre.dd += (d - cadre.dd) * fd;
    tx = cadre.x; tz = cadre.z; d = cadre.dd;
    cam.position.set(tx + u[0] * Math.cos(el) * d, Math.sin(el) * d, tz + u[1] * Math.cos(el) * d);
    cam.lookAt(tx, 0, tz);
    cadre.cx = tx; cadre.cz = tz;
    if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  // Côté de la caméra (vers le bas de l'écran) pour le joueur moi : celui des quatre côtés de l'arène le plus
  // proche de sa place de départ (toujours un axe : la flèche « haut » reste droite).
  S.cote = function (e, moi) {
    var s = moi >= 0 && e.sd && e.sd[moi] >= 0 ? e.sd[moi] : 0;
    var p = O.caseDepart(e, s), ax = Math.abs(p[0]), ay = Math.abs(p[1]);
    if (ay >= ax) return [0, p[1] < 0 ? -1 : 1];
    return [p[0] < 0 ? -1 : 1, 0];
  };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  // Position à l'écran d'un joueur, seulement s'il est dessiné (jamais celle d'un joueur caché).
  S.ecranCoureur = function (e, c) { var p = G.joueurs[c]; if (!p || !p.g.visible) return null; return ecran(p.px, 2.0, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, seulement pour un joueur en jeu qui est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.joueurs[c];
    if (!p || !p.g.visible || !e || !e.vi[c]) return null;
    return ecran(p.px, 2.2, p.pz);
  };

  // --- Joueurs ------------------------------------------------------------------------------------------
  function majJoueurs(e, prec, alpha, moi, maintenant, dt, toutVoir) {
    var sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.joueurs[c];
      var enJeu = c < e.nc && !!e.ac[c] && !!e.vi[c] && e.ph !== O.PH_CHOIX;
      var montre = enJeu && (toutVoir || c === moi || V.joueurVu(e, moi, c));
      var sortie = c < e.nc && !e.vi[c] && enSortie(p, maintenant);
      p.g.visible = montre || sortie;
      if (!p.g.visible) continue;
      var x = e.px[c], y = e.py[c];
      if (sortie) { x = p.px / K; y = p.pz / K; }
      else if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3 || !p.prete) { dist = 0; p.prete = true; }
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      // Il regarde là où son pistolet vise (la dernière direction de marche).
      var cible = (e.gx[c] || e.gy[c]) ? Math.atan2(e.gx[c], e.gy[c]) : p.cap;
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * 16);
      p.dir.rotation.y = p.cap;
      var couleur = F.couleur(e, c), s;
      if (sortie) {
        // Touché : le gilet clignote, s'éteint, les étoiles tournent, puis la colonne de lumière l'emporte.
        var q = maintenant - p.sortie;
        D.habiller(p, q < 0.3 && Math.floor(q * 20) % 2 ? 0xffffff : couleur, q >= 0.3);
        p.torse.rotation.set(0.25, 0, 0); p.tete.rotation.z = Math.sin(q * 9) * 0.2;
        p.brasG.rotation.set(-0.3, 0, 0.5); p.brasD.rotation.set(-0.3, 0, -0.5);
        p.jambeG.rotation.x = 0; p.jambeD.rotation.x = 0; p.corps.position.y = -0.75;
        p.etoiles.visible = q < 1.1; if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 1.85; }
        var col = q < 0.5 ? 0 : q < 0.9 ? (q - 0.5) / 0.4 : 1 - (q - 0.9) / (DUREE_SORTIE - 0.9);
        p.colonne.visible = col > 0; p.colonne.material.opacity = 0.75 * borne(col, 0, 1);
        var ech = q < 0.95 ? 1 : borne(1 - (q - 0.95) / (DUREE_SORTIE - 0.95), 0, 1);
        p.dir.scale.set(D.ECHELLE * (0.4 + 0.6 * ech), D.ECHELLE * (0.2 + 0.8 * ech) + (1 - ech) * 0.6, D.ECHELLE * (0.4 + 0.6 * ech));
        p.anneau.visible = false; p.visee.visible = false; p.lueur.material.opacity = 0.2 * ech;
        p.ombre.visible = sansOmbres; p.arme.position.z = 0.36;
        p.g.position.set(wx, 0, wz);
        continue;
      }
      p.sortie = -1;
      D.habiller(p, couleur, false);
      p.dir.scale.setScalar(D.ECHELLE);
      p.etoiles.visible = false; p.colonne.visible = false;
      var marche = Math.min(1, p.vitesse / 1.8);
      p.phase += dt * (4 + p.vitesse * 3.6);
      s = Math.sin(p.phase);
      p.torse.rotation.set(0.06 + 0.1 * marche, 0, 0);
      p.tete.rotation.z = 0;
      p.jambeG.rotation.x = s * 0.8 * marche; p.jambeD.rotation.x = -s * 0.8 * marche;
      // Les deux mains tiennent le pistolet devant la poitrine ; recul bref après un tir.
      var recul = p.recul ? borne(1 - (maintenant - p.recul) / 0.16, 0, 1) : 0;
      p.brasG.rotation.set(-1.25 + recul * 0.25 + s * 0.04 * marche, 0, 0.36); p.brasD.rotation.set(-1.25 + recul * 0.25 - s * 0.04 * marche, 0, -0.36);
      p.arme.position.z = 0.36 - recul * 0.07;
      p.corps.position.y = -0.75 + Math.abs(s) * 0.05 * marche;
      p.g.position.set(wx, 0, wz);
      // Bout du canon : il brille quand le pistolet est rechargé.
      var pret = e.ph === 1 && e.k + 1 >= e.rc[c];
      p.bout.material.opacity = pret ? 0.85 + 0.15 * Math.sin(maintenant * 8 + c) : 0.25;
      var estMoi = c === moi;
      p.anneau.visible = true;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : couleur);
      p.lueur.material.opacity = estMoi ? 0.5 : 0.36;
      p.visee.visible = estMoi && e.ph <= 1;
      p.visee.material.opacity = pret ? 0.5 : 0.18;
      p.visee.material.color.setHex(A.melange(couleur, 0xffffff, 0.4));
      p.ombre.visible = sansOmbres;
    }
  }

  // Bouton Tirer : grisé pendant la recharge, hors de la manche, ou une fois touché.
  var bouton = null;
  function majBouton(e, moi) {
    var b = bouton || (bouton = document.getElementById('act-tirer'));
    if (!b) return;
    var attente = moi < 0 || e.ph !== 1 || !e.vi[moi] || e.k + 1 < e.rc[moi];
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
  }

  // --- Arène de la manche ------------------------------------------------------------------------------------
  var AR = { cle: '', man: -1 };
  function suivreArene(e) {
    var cle = e.ca + ':' + e.N;
    if (cle !== AR.cle) { AR.cle = cle; choisirArene(e); cadre.cle = ''; cadre.pret = false; }
    if (AR.man !== e.man) { AR.man = e.man; G.joueurs.forEach(function (p) { p.sortie = -1; p.prete = false; }); }
  }
  function decor(e, maintenant, dt) {
    if (G.salle) G.salle.maj(maintenant);
    if (G.brume && G.brume.points.visible) G.brume.maj(maintenant, e.N - 0.4);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  // Toutes les arènes de la partie sont bâties ici (aucune forme ni matière créée pendant une manche).
  S.entrer = function (e) {
    AR.cle = ''; AR.man = -1; cadre.cle = ''; cadre.pret = false; MQ.cle = ''; MQ.cleMem = ''; MQ.cleW = '';
    if (!e) return;
    var l = e.mc && e.mc.length ? e.mc : [e.ca];
    for (var i = 0; i < l.length; i++) arene(l[i], e.N);
    arene(e.ca, e.N);
    suivreArene(e);
    A.prechauffer();
  };
  S.quitter = function () { D.BRUME.uCadre.value[3] = 0; MQ.w = 0; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreArene(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majJoueurs(e, prec, alpha, moi, maintenant, dt, false);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majMasque(e, moi, dt, false);
    majRayons(dt); majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
    majBouton(e, moi);
  };

  // --- Menus : une arène vivante derrière les écrans (quatre robots jouent, lumières allumées) -----------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11, ne: 0 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 60; k++) demo.s.avancer([]);
    demo.acc = 0; AR.cle = ''; cadre.cle = ''; demo.ne = demo.s.etat.ne;
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    suivreArene(e);
    // Rayons et sorties de la démonstration (tout est vu : lumières allumées).
    for (var i = 0; i < e.ev.length; i++) {
      var ev = e.ev[i];
      if (ev[0] <= demo.ne) continue;
      demo.ne = ev[0];
      if (ev[2] === O.EV.TIR) S.rayon(e, ev[3], [[e.px[ev[3]], e.py[ev[3]], ev[4], ev[5]]], true, true);
      else if (ev[2] === O.EV.TOUCHE) S.touche(e, ev[3], ev[4]);
    }
    majJoueurs(e, demo.s.prec, alpha, -1, maintenant, dt, true);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majMasque(e, -1, dt, true);
    majRayons(dt); majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : face-à-face dans un couloir de néons. Le héros, de dos et de trois
  // quarts, tire ; le rayon file vers un adversaire qui tire aussi ; un troisième joueur surgit d'un angle.
  // Lumières allumées (pas de vision limitée), brume, faisceaux des projecteurs.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'salles', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 5; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    AR.cle = ''; suivreArene(e);
    var Gr = O.grille(e), NF = Gr.NF;
    // Le plus long couloir libre (cases sûres) d'est en ouest, près du milieu.
    var mieux = null;
    for (var fy = 2; fy < NF - 2; fy++) {
      var deb = -1;
      for (var fx = 1; fx < NF; fx++) {
        var libre = fx < NF - 1 && Gr.sur[fy * NF + fx] && Gr.sur[(fy - 1) * NF + fx] && Gr.sur[(fy + 1) * NF + fx];
        if (libre && deb < 0) deb = fx;
        if (!libre && deb >= 0) {
          var lg = fx - deb, note = lg * 10 - Math.abs(fy - (NF >> 1)) * 2;
          if (lg >= 9 && (!mieux || note > mieux.note)) mieux = { note: note, a: deb, b: fx - 1, y: fy };
          deb = -1;
        }
      }
    }
    if (!mieux) mieux = { a: 4, b: 14, y: NF >> 1 };
    var c0 = O.centreCase(Gr, mieux.a + 1, mieux.y), c1 = O.centreCase(Gr, mieux.b - 1, mieux.y);
    var pos = [[c0[0], c0[1]], [c1[0], c1[1]], [Math.round((c0[0] + c1[0]) / 2), c0[1] + 1500], [c1[0] - 2600, c1[1] - 1200]];
    var dirs = [[1, 0], [-1, 0], [0, -1], [-1, 1]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0]; e.py[c] = pos[c][1]; e.gx[c] = dirs[c][0]; e.gy[c] = dirs[c][1]; e.vi[c] = 1; e.ac[c] = 1;
      e.rc[c] = 0;
    }
    e.ph = 1;
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.joueurs[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.gx[c] || 0, e.gy[c] || 1); p.prete = true;
      p.vitesse = c === 2 ? 1.6 : 0.4; p.phase = 1.2 + c * 0.9; p.sortie = -1;
    }
    majJoueurs(e, null, 0, -1, maintenant, 0.016, true);
    G.joueurs[0].recul = maintenant - 0.05;
    majJoueurs(e, null, 0, -1, maintenant, 0.016, true);
    // Les deux rayons du face-à-face, figés, et des étincelles au milieu.
    var x0 = e.px[0] * K, z0 = e.py[0] * K, x1 = e.px[1] * K, z1 = e.py[1] * K, mx = (x0 + x1) / 2;
    poserRayon(x0 + 0.62, z0 + 0.05, mx + 0.2, z0 + 0.05, F.couleur(e, 0));
    poserRayon(x1 - 0.62, z1 - 0.06, mx - 0.6, z1 - 0.06, F.couleur(e, 1));
    majRayons(0.05);
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 40; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.1 + hasard() * 0.55;
      q.x = mx + Math.cos(a) * r; q.z = z0 + Math.sin(a) * r * 0.6; q.y = HAUT_ARME + (hasard() - 0.5) * 0.7;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.6 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xfff3a8 : n % 2 ? F.couleur(e, 0) : F.couleur(e, 1)));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    D.BRUME.uCadre.value[3] = 0; MQ.w = 0;
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    // Derrière le héros, un peu de côté et au-dessus : on voit son dos, son pistolet, le rayon et l'adversaire.
    cam.position.set(x0 - 2.3, 2.55, z0 + 2.2);
    cam.lookAt(x0 + 2.2, 0.95, z0 - 0.15);
    cadre.cx = x0; cadre.cz = z0;
    if (G.brume) G.brume.maj(3, e.N - 0.4);
    decor(e, maintenant, 0.016);
    R.scene.fog.near = 26; R.scene.fog.far = 120;
  };
})();
