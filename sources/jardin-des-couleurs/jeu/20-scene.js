/*
 * 20-scene (Jardin des Couleurs) : la scène 3D (Three.js réduit, bloc fete-three).
 * Le jardin est une grille de carrés de culture : terre en sillons, ou massif fleuri à la couleur d'une
 * équipe ; autour, une palissade blanche, puis la pelouse, la cabane, la serre, le potager et les arbres
 * (formes : 18-decor.js ; lumière, ombres et matières : l'atelier commun). Les jardiniers marchent sur
 * la grille (positions de la simulation lissées entre deux ticks). Caméra fixe en plongée, qui cadre
 * tout le jardin selon l'écran.
 *
 * Repère : y vers le haut ; la case (i, j) a son centre en x = i − W/2 + 0,5, z = j − W/2 + 0,5 ;
 * j grandit vers la caméra (le bas de l'écran), comme la manette (jy > 0 : vers le bas).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var U = O.U, DC = O.D, PI = Math.PI, M = A.matrice;
  var MAXW = 22, MAXC = MAXW * MAXW;
  var HORIZON = 0xd9f2ff, NIVEAU = 0.085;           // NIVEAU : hauteur du dessus des carrés de culture
  var tmp = new T3.Object3D(), coul = new T3.Color(), blanc = new T3.Color(0xffffff), v3 = new T3.Vector3();

  function basique(c, o) { return new T3.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function rebond(t) { t = Math.max(0, Math.min(1, t)); var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  var hash = F.hash;

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(48, 1, 0.3, 700);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(HORIZON);
    R.scene.fog = new T3.Fog(new T3.Color(HORIZON), 80, 260);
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
  // Appareil lent : d'abord plus d'ombres portées ni d'animaux, puis une image moins fine (jamais sous 1).
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Construction du monde fixe --------------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xffffff, 0x8fbf6a, 1.35); sc.add(G.hemi);
    // Soleil de fin de matinée, devant à gauche : les ombres tombent vers la droite.
    G.soleil = new T3.DirectionalLight(0xfff1d2, 2.0); G.soleil.position.set(-0.55, 1, 0.3); sc.add(G.soleil);
    A.soleil(G.soleil, 18);
    G.contre = new T3.DirectionalLight(0xcfe3ff, 0.3); G.contre.position.set(0.5, 0.4, -0.6); sc.add(G.contre);
    G.ciel = A.ciel(0x3f97e6, HORIZON, HORIZON, 320); sc.add(G.ciel);
    G.ciel.renderOrder = 2;      // le ciel en dernier, pour la même raison que la pelouse lointaine (18-decor.js)
    G.pelouse = D.pelouse(); sc.add(G.pelouse);
    // Sable des allées, sous les carrés de culture (on le voit entre deux carrés).
    G.sol = maille(new T3.PlaneGeometry(1, 1), A.matiere(0xe3cd9f, { bord: 0 }), 0, 0.006, 0);
    G.sol.rotation.x = -PI / 2; G.sol.receiveShadow = true; sc.add(G.sol);

    G.mat = {
      fixe: A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }),
      eau: new T3.MeshLambertMaterial({ color: 0x58bdf0, map: D.texEau(), emissive: 0x0d3c66 }),
    };
    function instances(geo, mat, ombre) {
      var m = new T3.InstancedMesh(geo, mat, MAXC);
      m.frustumCulled = false; m.receiveShadow = true; m.castShadow = !!ombre; m.count = 0; sc.add(m);
      return m;
    }
    // Carrés de culture : terre nue (deux tons en damier) ou massif (couleur de l'équipe, par case).
    G.terres = instances(D.terre(), A.matiere(0xffffff, { vertexColors: true, bord: 0 }));
    G.lits = instances(D.lit(), A.matiere(0xffffff, { vertexColors: true, bord: 0.12 }));
    // Fleurs : un bouquet par case ; les pétales prennent la couleur de l'équipe, le reste est fixe.
    var bouquet = D.bouquet();
    G.petales = instances(bouquet.petales, D.matVent(0xffffff, { vertexColors: true, side: T3.DoubleSide, bord: 0.3 }));   // sans ombre portée : trop cher pour ce qu'on y gagne
    G.verts = instances(bouquet.verts, D.matVent(0xffffff, { vertexColors: true, bord: 0.15 }));

    G.obstacles = new T3.Group(); sc.add(G.obstacles);
    G.cloture = new T3.Group(); sc.add(G.cloture);
    G.alentours = null;
    G.jardiniers = []; for (var c = 0; c < O.CAMPS; c++) { var j = D.jardinier(); G.jardiniers.push(j); sc.add(j.g); }
    G.bonus = new T3.Group(); sc.add(G.bonus);
    // Un bonus caché reste toujours dans la scène : ses matières gardent leurs programmes de dessin, et le
    // premier bonus d'une manche ne fait pas geler l'image le temps de les compiler.
    var garde = D.bonus(1); garde.g.visible = false; sc.add(garde.g);
    construireParticules();
  }

  function habiller(j, couleur, st) {
    j.habit.color.setHex(couleur);
    j.anneau.material.color.setHex(couleur);
    if (st !== j.tenue) {
      j.tenue = st;
      j.chapeaux.forEach(function (h, i) { h.visible = i === (st & 3); });
      j.peau.color.setHex(D.PEAUX[(st >> 2) & 3]);
      j.cheveux.color.setHex(D.CHEVEUX[(st >> 4) & 3]);
    }
  }

  // --- Particules (pétales qui s'envolent, gouttes, étincelles) ----------------------------------------
  var NP = 160, P = [];
  function construireParticules() {
    var geo = new T3.IcosahedronGeometry(0.075, 0); geo.scale(1, 0.4, 0.75);
    G.part = new T3.InstancedMesh(geo, basique(0xffffff), NP);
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
    tmp.rotation.set(0, 0, 0);
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }

  // --- Le jardin d'une manche -------------------------------------------------------------------------
  var J = { cle: '', W: 0, vu: [], depuis: [], anim: [], vagueT: -9, vagueC: 0 };
  function cx(i, W) { return i - W / 2 + 0.5; }
  function px(v, W) { return v / U - W / 2; }

  function vider(gr) {
    while (gr.children.length) { var m = gr.children[0]; gr.remove(m); if (m.geometry) m.geometry.dispose(); }
  }
  // Eau : un carré par case, réunis en une seule forme (les reflets continuent d'une case à l'autre).
  function geoEau(cases) {
    var pos = [], nor = [], uv = [], idx = [];
    cases.forEach(function (q, n) {
      var x = q[0], z = q[1], b = n * 4;
      pos.push(x - 0.5, 0, z - 0.5, x + 0.5, 0, z - 0.5, x - 0.5, 0, z + 0.5, x + 0.5, 0, z + 0.5);
      nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0);
      uv.push((x - 0.5) * 0.4, (z - 0.5) * 0.4, (x + 0.5) * 0.4, (z - 0.5) * 0.4, (x - 0.5) * 0.4, (z + 0.5) * 0.4, (x + 0.5) * 0.4, (z + 0.5) * 0.4);
      idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    });
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  // Ce qui occupe des cases (rochers, mares, haies, pommiers, kiosque) : une seule forme pour tout le jardin.
  function batir(e) {
    var W = e.W, g = e.g, d = e.d, i, j, t, L = [], mares = [], kiosque = [];
    vider(G.obstacles);
    function eauEn(a, b) { return a >= 0 && b >= 0 && a < W && b < W && g[b * W + a] < 0 && d[b * W + a] === DC.EAU; }
    for (j = 0; j < W; j++) for (i = 0; i < W; i++) {
      t = j * W + i;
      if (g[t] >= 0) continue;
      var x = cx(i, W), z = cx(j, W), h = hash(t * 7 + e.jd * 131 + 3);
      if (d[t] === DC.ROCHER) L.push([D.rocher(), M(x, NIVEAU, z, 0, Math.floor(h * 4) * PI / 2 + h, 0, 0.95 + h * 0.2)]);
      else if (d[t] === DC.HAIE) L.push([D.haie(), M(x, 0, z, 0, Math.floor(h * 4) * PI / 2, 0, 1, 1 + h * 0.12, 1)]);
      else if (d[t] === DC.ARBRE) L.push([D.pommier(), M(x, NIVEAU, z, 0, h * 6, 0, 0.9 + h * 0.2)]);
      else if (d[t] === DC.KIOSQUE) kiosque.push([x, z]);
      else if (d[t] === DC.EAU) {
        mares.push([x, z]);
        if (!eauEn(i, j + 1)) L.push([D.berge(), M(x, 0, z, 0, 0, 0)]);
        if (!eauEn(i + 1, j)) L.push([D.berge(), M(x, 0, z, 0, PI / 2, 0)]);
        if (!eauEn(i, j - 1)) L.push([D.berge(), M(x, 0, z, 0, PI, 0)]);
        if (!eauEn(i - 1, j)) L.push([D.berge(), M(x, 0, z, 0, -PI / 2, 0)]);
        if (h < 0.45) L.push([D.nenuphar(), M(x + (h - 0.22) * 0.9, 0.05, z + (hash(t + 5) - 0.5) * 0.4, 0, h * 20, 0, 1.25)]);
      }
    }
    if (kiosque.length) {
      var kx = 0, kz = 0; kiosque.forEach(function (q) { kx += q[0]; kz += q[1]; }); kx /= kiosque.length; kz /= kiosque.length;
      L.push([D.kiosque(), M(kx, 0, kz)]);
    }
    if (L.length) {
      var formes = maille(D.assembler(L), G.mat.fixe);
      formes.castShadow = true; formes.receiveShadow = true; G.obstacles.add(formes);
    }
    if (mares.length) { var mare = maille(geoEau(mares), G.mat.eau, 0, 0.045, 0); mare.receiveShadow = true; G.obstacles.add(mare); }
    if (J.W !== W) {
      J.W = W;
      G.sol.scale.set(W + 1.1, W + 1.1, 1);
      vider(G.cloture);
      var cl = maille(D.cloture(W), G.mat.fixe); cl.castShadow = true; cl.receiveShadow = true; G.cloture.add(cl);
      if (G.alentours) { R.scene.remove(G.alentours.groupe); G.alentours.liberer(); }
      G.alentours = D.alentours(W); R.scene.add(G.alentours.groupe);
      A.soleil(G.soleil, W / 2 + 7.5);
    }
  }

  // Un carré de culture : terre nue, massif à la couleur de l'équipe, pierre sous un obstacle, rien sous l'eau.
  function poserDalle(e, t, saut) {
    var W = e.W, i = t % W, j = (t - i) / W, v = e.g[t];
    var massif = v > 0 || (v < 0 && e.d[t] !== DC.EAU), s;
    tmp.position.set(cx(i, W), 0, cx(j, W)); tmp.rotation.set(0, 0, 0);
    tmp.scale.setScalar(v === 0 ? 1 : 0.0001); tmp.updateMatrix(); G.terres.setMatrixAt(t, tmp.matrix);
    s = massif ? 1 : 0.0001;
    tmp.scale.set(s, s * (saut === undefined ? 1 : saut), s); tmp.updateMatrix(); G.lits.setMatrixAt(t, tmp.matrix);
    if (v === 0) G.terres.setColorAt(t, coul.setHex((i + j) & 1 ? 0xffffff : 0xe6d8c6));
    else if (v > 0) G.lits.setColorAt(t, coul.setHex(F.couleur(e, v - 1)).lerp(blanc, 0.1));
    else G.lits.setColorAt(t, coul.setHex(0xd9d1bf));           // dalle de pierre claire : jamais prise pour un massif
  }
  // Bouquet d'une case, à la taille s (0 : caché).
  function poserFleurs(e, t, s) {
    var W = e.W, i = t % W, j = (t - i) / W, h = hash(t * 3 + 11);
    var sc = s > 0 ? s * (0.92 + 0.16 * h) : 0.0001;
    tmp.position.set(cx(i, W), NIVEAU - 0.01, cx(j, W)); tmp.rotation.set(0, Math.floor(h * 4) * PI / 2 + (hash(t + 7) - 0.5) * 0.6, 0);
    tmp.scale.set(sc, sc, sc); tmp.updateMatrix();
    G.petales.setMatrixAt(t, tmp.matrix); G.verts.setMatrixAt(t, tmp.matrix);
    tmp.rotation.set(0, 0, 0);
  }
  function teindreFleurs(e, t, v) {
    G.petales.setColorAt(t, coul.setHex(v > 0 ? F.couleur(e, v - 1) : 0xffffff).lerp(blanc, 0.5));
  }
  function aJour(m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

  // Nouvelle manche (ou nouvelle partie) : tout le jardin est repeint.
  function nouveauJardin(e, maintenant) {
    batir(e);
    var N = e.W * e.H;
    G.terres.count = N; G.lits.count = N; G.petales.count = N; G.verts.count = N;
    J.vu = []; J.depuis = []; J.anim = [];
    for (var t = 0; t < N; t++) {
      var v = e.g[t];
      J.vu.push(v); J.depuis.push(maintenant - 1);
      poserDalle(e, t); teindreFleurs(e, t, v); poserFleurs(e, t, v > 0 ? 1 : 0);
    }
    aJour(G.terres); aJour(G.lits); aJour(G.petales); aJour(G.verts);
    cadre.cle = '';
  }
  // Une case a changé : carré repeint, fleurs qui poussent (en vague depuis le centre d'une boucle).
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
    if (J.anim.length) {
      for (var a = J.anim.length - 1; a >= 0; a--) {
        var u = J.anim[a], x = (maintenant - J.depuis[u]) / 0.42;
        var s = J.vu[u] > 0 ? (x <= 0 ? 0 : rebond(x)) : 0;
        poserFleurs(e, u, s);
        if (J.vu[u] > 0) poserDalle(e, u, x <= 0 ? 0.7 : 0.7 + 0.3 * rebond(x));
        if (x >= 1) J.anim.splice(a, 1);
      }
      change = true;
    }
    if (change) { aJour(G.terres); aJour(G.lits); aJour(G.petales); aJour(G.verts); }
  }
  S.vague = function (centre) { J.vagueT = performance.now() / 1000; J.vagueC = centre; };

  // --- Caméra : cadre tout le jardin dans la place libre de l'écran -----------------------------------
  // Téléphone tenu droit, en partie : le jardin remplit la hauteur libre (entre le haut de l'écran et les
  // flèches), plus large que l'écran ; la caméra glisse de côté pour garder le joueur au milieu, jamais
  // plus loin que le bord du jardin (cadre.max : glissement permis de chaque côté, en mètres).
  var cadre = { cle: '', d: 30, tz: 0, elev: 0.95, max: 0 };
  var suivi = { x: 0, pret: false };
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
  function cadrer(W, suivre) {
    var l = R.l, h = R.h, portrait = l < h * 0.9, large = !!suivre && portrait;
    var fl = large && F.manette && F.manette.basFleches ? F.manette.basFleches() : 0;
    var cle = W + ':' + l + ':' + h + ':' + large + ':' + fl;
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 46 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.17 : 0.95;
    var hautPx = portrait ? (l < 520 ? 104 : 90) : (h < 520 ? 52 : 80), basPx = portrait ? Math.max(26, fl + 10) : 14;
    // Cadrage « large » : seule la hauteur compte (le jardin peut déborder à gauche et à droite).
    var bornes = { x: large ? 99 : 1 - 2 * 8 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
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
    // Demi-largeur vue au point visé ; ce qui dépasse du jardin est le glissement permis.
    var demi = d * Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
    cadre.max = large ? Math.max(0, W / 2 + 0.6 - demi) : 0;
    if (cadre.max < 0.3) cadre.max = 0;
  }
  // suivre : { x (place du joueur, en mètres), dt } en partie ; rien dans les menus.
  function placerCamera(W, orbite, suivre) {
    cadrer(W, suivre);
    var cam = R.camera, d = cadre.d, el = cadre.elev;
    R.scene.fog.near = 80; R.scene.fog.far = 260;
    if (orbite === undefined) {
      var cible = suivre && cadre.max ? Math.max(-cadre.max, Math.min(cadre.max, suivre.x)) : 0;
      // Glissement doux ; d'un coup à l'arrivée dans un jardin (ou après un saut de plus de deux cases).
      if (!suivi.pret || Math.abs(cible - suivi.x) > 2.5) suivi.x = cible;
      else suivi.x += (cible - suivi.x) * Math.min(1, (suivre ? suivre.dt : 0) * 5);
      suivi.pret = true;
      cam.position.set(suivi.x, Math.sin(el) * d, cadre.tz + Math.cos(el) * d); cam.lookAt(suivi.x, 0, cadre.tz);
      return;
    }
    suivi.pret = false;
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
  S.ecranJardinier = function (e, c) { var j = G.jardiniers[c]; return ecran(j.px, 1.75, j.pz); };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, à la hauteur de « Toi ».
  S.positionEcran = function (e, c) { var j = G.jardiniers[c]; return j && j.g.visible ? ecran(j.px, 1.72, j.pz) : null; };

  // --- Bonus ------------------------------------------------------------------------------------------
  var bonusMeshes = {};
  function retirerBonus(id) {
    var m = bonusMeshes[id];
    G.bonus.remove(m.g); m.halo.material.dispose(); m.rayon.material.dispose();
    delete bonusMeshes[id];
  }
  function majBonus(e, maintenant) {
    var vus = {};
    for (var b = 0; b < e.bo.length; b++) {
      var x = e.bo[b], id = x[0], m = bonusMeshes[id];
      vus[id] = 1;
      if (!m) { m = bonusMeshes[id] = D.bonus(x[1]); m.ne = maintenant; G.bonus.add(m.g); var i = x[2] % e.W, j = (x[2] - i) / e.W; m.g.position.set(cx(i, e.W), NIVEAU + 0.02, cx(j, e.W)); }
      var age = maintenant - m.ne, reste = (x[3] - e.k) * O.TICK / 1000;
      m.porte.position.y = 0.52 + Math.sin(maintenant * 3 + id) * 0.08;
      m.porte.rotation.y = maintenant * 1.6 + id;
      var s = rebond(age / 0.4);
      m.porte.scale.setScalar(Math.max(0.001, s));
      m.halo.material.opacity = 0.5 + 0.25 * Math.sin(maintenant * 5);
      m.rayon.visible = A.qualite > 0;
      m.rayon.material.opacity = 0.4 + 0.15 * Math.sin(maintenant * 3 + id);
      m.g.visible = reste > 2 || Math.floor(maintenant * 6) % 2 === 0;
    }
    Object.keys(bonusMeshes).forEach(function (id) { if (!vus[id]) retirerBonus(id); });
  }
  function viderBonus() { Object.keys(bonusMeshes).forEach(retirerBonus); }

  // --- Jardiniers à l'écran ----------------------------------------------------------------------------
  function majJardiniers(e, prec, alpha, moi, maintenant, dt) {
    var W = e.W, k = e.k, sansOmbres = A.sansOmbres();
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
      j.g.position.set(wx, NIVEAU, wz);
      j.corps.rotation.y = j.cap;
      var marche = Math.min(1, j.vitesse / 2.5);
      j.phase += dt * (6 + j.vitesse * 3.2);
      var sw = Math.sin(j.phase) * 0.6 * marche;
      var pelle = e.pe[c] > k, turbo = e.tu[c] > k;
      j.jambeG.rotation.x = sw; j.jambeD.rotation.x = -sw;
      j.brasG.rotation.x = -sw * 0.9;
      j.brasD.rotation.x = pelle ? -0.55 + sw * 0.25 : -0.25 + sw * 0.35;      // le bras qui porte l'outil bouge peu
      j.corps.position.y = Math.abs(Math.sin(j.phase)) * 0.05 * marche + (1 - marche) * Math.sin(maintenant * 2 + c) * 0.01;
      j.corps.rotation.x = marche * 0.08;
      j.pelle.visible = pelle;
      j.arrosoir.visible = !pelle;
      j.ombre.visible = sansOmbres;
      var estMoi = c === moi;
      var pulse = estMoi ? 1.12 + 0.1 * Math.sin(maintenant * 5) : 0.95;
      j.anneau.scale.setScalar(pulse);
      j.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      j.anneau.material.opacity = estMoi ? 1 : 0.85;
      if (turbo && marche > 0.3 && Math.random() < dt * 22) emettre(wx, 0.3, wz, 0xfff36a, 1, 0.9, 0.5);
      if (pelle && Math.random() < dt * 6) emettre(wx, 0.7, wz, 0xdde5ec, 1, 0.6, 0.4);
      // Gouttes qui tombent de l'arrosoir pendant la marche.
      if (!pelle && !sansOmbres && marche > 0.3 && Math.random() < dt * 5) emettre(wx + Math.sin(j.cap) * 0.45 + Math.cos(j.cap) * 0.28, 0.42, wz + Math.cos(j.cap) * 0.45 - Math.sin(j.cap) * 0.28, 0xa9dcff, 1, 0.35, 0.32);
    }
  }

  // Étiquette « Toi » au-dessus de son jardinier.
  var etiq = null;
  function majEtiquette(e, moi) {
    if (!etiq) { etiq = F.creer('div', 'etiq3d moi'); document.getElementById('etiquettes').appendChild(etiq); }
    if (moi === null || moi === undefined || moi < 0 || !e.ac[moi]) { etiq.style.display = 'none'; return; }
    etiq.textContent = F.T('nom.toi');
    var j = G.jardiniers[moi], p = ecran(j.px, 1.72, j.pz);
    if (!p) { etiq.style.display = 'none'; return; }
    // Avec les pseudos (52-noms), « Toi » est déjà écrit avec les noms des autres : celle-ci se cache.
    etiq.style.display = F.noms && F.noms.actif() ? 'none' : 'block';
    etiq.style.left = p.x + 'px'; etiq.style.top = p.y + 'px';
    var milieu = ecran(j.px, 0.9, j.pz);
    if (milieu) majCote(milieu.y);
  }
  // Téléphone tenu droit : le jardin remplit l'écran, et le panneau des bonus et les conseils le recouvrent
  // en partie. Ils se mettent du côté où n'est pas mon jardinier (classe moi-bas : en haut, sous les scores ;
  // style.css). Entre 41 et 47 % de la hauteur, aucun des deux côtés ne le cache : on n'y change rien, et
  // jamais deux fois en moins d'une seconde.
  var cote = { bas: false, depuis: -9 };
  function majCote(y) {
    var h = R.h || 1, bas = cote.bas, t = performance.now() / 1000;
    if (!bas && y > h * 0.47) bas = true;
    else if (bas && y < h * 0.41) bas = false;
    if (bas === cote.bas || t - cote.depuis < 1) return;
    cote.bas = bas; cote.depuis = t;
    document.body.classList.toggle('moi-bas', bas);
  }
  function oublierCote() { cote.bas = false; cote.depuis = -9; document.body.classList.remove('moi-bas'); }

  // Pendant le choix des équipes (en ligne), rien n'est refait à chaque échange : le jardin est refait une
  // seule fois à la fin du choix, aux couleurs et aux places des équipes choisies.
  function cleJardin(e) { return e.man + ':' + e.jd + ':' + e.W + ':' + e.ma.join(',') + ':' + (e.ph === O.PH_CHOIX ? 'choix' : e.eq.slice(0, e.nc).join(',')); }
  function suivreJardin(e, maintenant) {
    var cle = cleJardin(e);
    if (cle !== J.cle) { J.cle = cle; viderBonus(); nouveauJardin(e, maintenant); }
    else majCases(e, maintenant);
  }

  // Ce qui bouge tout seul : le vent dans les fleurs, l'eau, les moulinets, les papillons, les oiseaux.
  function vivre(maintenant, dt) {
    D.temps.value = maintenant % 3600;
    var tex = G.mat.eau.map;
    tex.offset.set(maintenant * 0.035 % 1, maintenant * 0.022 % 1);
    G.mat.eau.emissive.setHex(0x0d3c66).multiplyScalar(0.8 + 0.35 * Math.sin(maintenant * 1.7));
    if (G.alentours) G.alentours.maj(maintenant, dt);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { J.cle = ''; cadre.cle = ''; suivi.pret = false; if (e) suivreJardin(e, performance.now() / 1000); };
  S.quitter = function () { if (etiq) etiq.style.display = 'none'; oublierCote(); };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000;
    suivreJardin(e, maintenant);
    // La caméra suit mon jardinier (sa place dessinée à l'image d'avant ; sinon celle de la simulation).
    var moi = M ? M.moi : -1, j = moi >= 0 ? G.jardiniers[moi] : null;
    var mx = j && j.g.visible ? j.px : moi >= 0 && e.x ? px(e.x[moi], e.W) : 0;
    placerCamera(e.W, undefined, { x: mx, dt: dt });
    majJardiniers(e, prec, alpha, moi, maintenant, dt);
    majBonus(e, maintenant);
    majParticules(dt);
    vivre(maintenant, dt);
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
    if (cote.bas) oublierCote();
    suivreJardin(e, maintenant);
    demo.angle += dt * 0.06;
    placerCamera(e.W, Math.sin(demo.angle) * 0.5);
    majJardiniers(e, demo.s.prec, demo.acc / tickS, -1, maintenant, dt);
    majBonus(e, maintenant);
    majParticules(dt);
    vivre(maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : un jardinier en grand au milieu des fleurs --------------------------
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261217, { mode: 'chacun8', camps: 8, ctl: [2, 3, 3, 2, 3, 2, 3, 2] });   // les huit couleurs
    for (var k = 0; k < O.PREPARATION + 1150; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, W = e.W, c;
    // Le héros marche dans ses propres fleurs : les massifs sous ses pieds prennent sa couleur (et les siens,
    // celle du jardinier qui les avait plantés). L'état de cette partie ne sert qu'à l'affiche.
    var sous = e.g[Math.floor(W - 3.5) * W + Math.floor(W / 2 - 1.2)];
    if (sous > 1) for (k = 0; k < e.g.length; k++) e.g[k] = e.g[k] === sous ? 1 : e.g[k] === 1 ? sous : e.g[k];
    J.cle = '';
    suivreJardin(e, maintenant - 5);
    for (c = 0; c < O.CAMPS; c++) G.jardiniers[c].px = px(e.x[c], W), G.jardiniers[c].pz = px(e.y[c], W);
    majJardiniers(e, null, 1, -1, maintenant, 0.016);
    vivre(7.3, 0);
    // Le héros : le jardinier 0, de face, en pleine course, arrosoir en main, près du bord du jardin
    // (derrière lui : les massifs de toutes les couleurs, la palissade, la cabane, la serre, les arbres).
    var j = G.jardiniers[0], hx = -1.2, hz = W / 2 - 3.5;
    j.px = hx; j.pz = hz; j.g.position.set(hx, NIVEAU, hz);
    j.cap = 0.42; j.corps.rotation.y = 0.42; j.phase = 1.2;
    j.jambeG.rotation.x = 0.6; j.jambeD.rotation.x = -0.6; j.brasG.rotation.x = -0.55; j.brasD.rotation.x = -0.5; j.corps.position.y = 0.05;
    j.anneau.visible = false;
    j.chapeaux.forEach(function (h, i) { h.visible = i === 0; });
    // Les autres jardiniers : en marche, placés pour l'image (aucun devant le héros ni derrière son chapeau).
    var places = [[-3.4, -5.5, 0.5], [-0.1, -6.5, -0.4], [-6, -10.5, 0.9], [-0.4, -11.5, -0.2], [-7.6, -15.5, 0.3], [-1.35, -16.5, -0.6], [-5.5, -8.5, 1.2]];
    for (c = 1; c < O.CAMPS; c++) {
      var a = G.jardiniers[c], p = places[c - 1];
      a.px = hx + p[0]; a.pz = hz + p[1]; a.g.position.set(a.px, NIVEAU, a.pz);
      a.cap = p[2]; a.corps.rotation.y = a.cap; a.jambeG.rotation.x = 0.5; a.jambeD.rotation.x = -0.5; a.brasG.rotation.x = -0.45; a.anneau.visible = false;
    }
    // Un bonus en vue, des pétales qui volent.
    var b = D.bonus(O.B_ARROSOIR); b.g.position.set(hx + 0.4, NIVEAU + 0.02, hz - 3.1); b.porte.position.y = 0.55; b.porte.rotation.y = 0.8; G.bonus.add(b.g);
    // Pétales autour du héros, jamais entre lui et l'objectif (même affiche à chaque fois).
    var graine = 12345, n = 0;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    while (n < 26) {
      var ang = hasard() * Math.PI * 2, r = 0.9 + hasard() * 1.6, dx = Math.cos(ang) * r, dz = Math.sin(ang) * r;
      if (dx * 0.35 + dz * 0.94 > -0.1) continue;          // côté de l'objectif : on écarte
      emettre(hx + dx, 0.5 + hasard() * 1.5, hz + dz, F.couleur(e, n & 7), 1, 0.01, 30);
      n++;
    }
    majParticules(0.001);
    // Deux nuages dans le coin de ciel que l'on voit.
    var nu = G.alentours.nuages; nu.rotation.y = 0;
    nu.children[0].position.set(hx - 13, 13.5, hz - 90); nu.children[0].rotation.y = 0.2; nu.children[0].scale.setScalar(2.1);
    nu.children[1].position.set(hx - 42, 17, hz - 84); nu.children[1].rotation.y = 0.5; nu.children[1].scale.setScalar(2.6);
    var cam = R.camera, l = R.l || 600, h = R.h || 800;
    cam.fov = l < h ? 42 : 34; cam.aspect = l / h; cam.updateProjectionMatrix();
    cam.position.set(hx + 0.95, 1.7, hz + 3.5);
    cam.lookAt(hx - 0.1, 1.02, hz);
    R.scene.fog.near = 45; R.scene.fog.far = 230;
  };
})();
