/*
 * 20-scene (Coups de Tonnerre) : la scène 3D (Three.js réduit, bloc fete-three).
 * Un gros nuage d'orage, la nuit, au-dessus d'une mer de nuages où brillent des éclairs ; la pluie tombe le
 * long du nuage. Les esprits du tonnerre portent la couleur de leur place ; ils tirent des boules
 * d'électricité qui grossissent pendant la charge. Le nuage se défait par morceaux : chaque morceau clignote
 * (orange) avant de se dissiper en brume. Un esprit tombé plonge dans le vide, puis un petit nuage le ramène
 * au bord : il regarde la fin de la manche.
 *
 * Caméra : du côté du départ du joueur (son départ est en bas de l'écran), en plongée. Elle montre tout le
 * nuage quand il tient assez grand à l'écran ; sinon (grand nuage sur un téléphone tenu droit), elle suit le
 * joueur sans tourner.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut. Aucune forme ni matière n'est créée pendant une manche : le nuage de la
 * première manche est bâti à l'entrée dans la partie, ceux des suivantes pendant l'entracte, tout le reste
 * au démarrage.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000, TICK = O.TICK;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coulA = new T3.Color(), v3 = new T3.Vector3();
  var ORANGE = new T3.Color(0xff9a2e), BLEU_ECLAIR = new T3.Color(0x6c62ff), EMISSIVE = new T3.Color(0x2a2358);

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lisse(x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }

  // Direction (sur le nuage) de la place de départ s : la caméra de ce joueur est de ce côté.
  function dirPlace(e, s) { var a = O.dirPlace(e.np8, s) * PI * 2 / 64; return [Math.cos(a), Math.sin(a)]; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 420);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x060518);
    R.scene.fog = new T3.Fog(new T3.Color(0x110d2c), 34, 170);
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
  // Appareil lent : la pluie d'abord, les ombres au prochain moment calme, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; if (G.pluie) G.pluie.groupe.visible = false; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, mer de nuages, lumières, esprits ------------------------------------------------
  var G = S.G = {};
  var NB = 24;                                     // boules en vol, au plus
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xa4abff, 0x24183e, 1.3); sc.add(G.hemi);
    // Lune froide (elle porte les ombres), contre-jour violet, et la lueur des éclairs (éteinte).
    G.lune = new T3.DirectionalLight(0xd2daff, 1.45); G.lune.position.set(-0.45, 1, 0.35); sc.add(G.lune);
    A.soleil(G.lune, 10.5);
    G.contre = new T3.DirectionalLight(0xa070ff, 0.55); G.contre.position.set(0.6, 0.35, -0.7); sc.add(G.contre);
    G.eclair = new T3.DirectionalLight(0xe6e8ff, 0); G.eclair.position.set(0.3, 1, -0.4); sc.add(G.eclair);
    G.ciel = A.ciel(0x03031a, 0x261c58, 0x0a0822, 330); sc.add(G.ciel);
    G.etoiles = D.ciel(); sc.add(G.etoiles.groupe);
    G.mer = D.mer(); sc.add(G.mer.groupe);
    G.nuages = {}; G.nuage = null;
    G.esprits = []; G.petits = [];
    for (var c = 0; c < O.CAMPS; c++) {
      var p = D.esprit(); G.esprits.push(p); sc.add(p.g);
      p.g.add(p.charge);                           // la boule en charge : dans le groupe non tourné (halo face caméra)
      var pn = D.petitNuage(); G.petits.push(pn); sc.add(pn);
    }
    G.boules = [];
    for (var i = 0; i < NB; i++) { var b = D.boule(); G.boules.push(b); sc.add(b.g); sc.add(b.sol); }
    construireParticules();
    construireOndes();
    construireBrume();
    if (A.qualite > 0) { G.pluie = D.pluie(A.qualite > 1 ? 560 : 280, 15); sc.add(G.pluie.groupe); }
  }

  // --- Nuages des manches : bâtis une fois par forme (carte et taille), gardés ensuite ----------------------
  function nuageDe(ca, H, sansPrechauffer) {
    var cle = ca + ':' + H;
    if (!G.nuages[cle]) {
      var n = D.nuage(ca, H);
      n.groupe.visible = false; R.scene.add(n.groupe);
      n.cadre = pointsCadre(n.f);
      G.nuages[cle] = n;
      if (!sansPrechauffer) A.prechauffer();
    }
    return G.nuages[cle];
  }
  // À l'entrée, seul le nuage de la première manche est bâti (suivreNuage). Ceux des manches suivantes
  // le sont pendant l'entracte : jamais sur ses premières images (le panneau arrive), un nuage par image,
  // puis le préchauffage à l'image d'après. Chaque morceau prend de 10 à 30 ms. Si l'entracte manque
  // (reprise en pleine partie), suivreNuage bâtit le nuage au besoin, comme avant.
  var PREP = { n: 0, chauffer: false };
  function preparerSuite(e) {
    if (e.ph !== 2) { PREP.n = 0; return; }
    if (++PREP.n < 20) return;
    if (PREP.chauffer) { PREP.chauffer = false; A.prechauffer(); return; }
    for (var i = 0; i < e.mc.length; i++) {
      if (!G.nuages[e.mc[i] + ':' + e.HC]) { nuageDe(e.mc[i], e.HC, true); PREP.chauffer = true; return; }
    }
  }
  var NU = { cle: '', hs: 0, man: -1 };
  function suivreNuage(e) {
    var cle = e.ca + ':' + e.HC;
    if (cle === NU.cle) return;
    NU.cle = cle;
    if (G.nuage) G.nuage.groupe.visible = false;
    G.nuage = nuageDe(e.ca, e.HC);
    G.nuage.groupe.visible = true;
    cadre.cle = ''; cadre.pret = false;
  }
  // Points à garder dans l'image : le bord du nuage dans 32 directions, au sol et à hauteur de tête.
  function pointsCadre(f) {
    var H = f.H, n = f.n, ext = [], i, j, b;
    for (b = 0; b < 32; b++) ext.push(0);
    for (j = -H; j <= H; j++) for (i = -H; i <= H; i++) {
      if (f.s[(j + H) * n + (i + H)] !== 1) continue;
      for (var cx = -1; cx <= 1; cx += 2) for (var cz = -1; cz <= 1; cz += 2) {
        var x = i + cx * 0.5, z = j + cz * 0.5, a = Math.atan2(z, x), d = Math.sqrt(x * x + z * z);
        b = Math.floor(((a / (2 * PI)) + 1) * 32) % 32;
        if (d > ext[b]) ext[b] = d;
      }
    }
    var pts = [];
    for (b = 0; b < 32; b++) {
      var r = Math.max(ext[b], ext[(b + 1) % 32], ext[(b + 31) % 32]) + 0.2, an = (b + 0.5) * 2 * PI / 32;
      pts.push([Math.cos(an) * r, 0, Math.sin(an) * r]); pts.push([Math.cos(an) * r, 1.3, Math.sin(an) * r]);
    }
    return { pts: pts, r: Math.max.apply(null, ext) };
  }

  // --- Particules (étincelles) et ondes ---------------------------------------------------------------------
  var NP = 260, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.05, 0), D.additif(0xffffff, { opacity: 1 }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.4 + Math.random() * 1.2);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 1.0; p.g = gravite === undefined ? 7 : gravite;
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
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }
  var NO = 12, ONDES = [];
  function construireOndes() {
    var geo = new T3.RingGeometry(0.86, 1, 40);
    for (var i = 0; i < NO; i++) {
      var m = maille(geo, D.additif(0xffffff, { opacity: 0 }), 0, 0.05, 0);
      m.rotation.x = -PI / 2; m.visible = false; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, z, couleur, taille, y) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, y === undefined ? 0.05 : y, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  S.onde = function (x, y, couleur, taille) { onde(x * K, y * K, couleur, taille); };
  function majOndes(dt) {
    ONDES.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / 0.5;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.3 + f * 1.6) * r.max);
      r.m.material.opacity = 0.9 * (1 - f);
    });
  }
  // Brume : bouffées de lumière douce, tournées vers la caméra (un morceau de nuage qui se dissipe).
  var NBR = 110, BR = [];
  function construireBrume() {
    G.brume = new T3.InstancedMesh(new T3.PlaneGeometry(1, 1), D.additif(0xffffff, { map: A.halo(), opacity: 1 }), NBR);
    G.brume.frustumCulled = false;
    for (var i = 0; i < NBR; i++) { BR.push({ vie: 0 }); tmp.position.set(0, -60, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.brume.setMatrixAt(i, tmp.matrix); G.brume.setColorAt(i, coul.setHex(0)); }
    R.scene.add(G.brume);
  }
  var brumeSuivante = 0;
  function bouffee(x, y, z, taille, couleur) {
    var i = brumeSuivante, b = BR[i]; brumeSuivante = (brumeSuivante + 1) % NBR;
    b.x = x + (Math.random() - 0.5) * 0.4; b.y = y; b.z = z + (Math.random() - 0.5) * 0.4; b.vy = -0.3 - Math.random() * 0.6;
    b.vie = b.max = 0.8 + Math.random() * 0.6; b.s0 = taille * 0.8; b.s1 = taille * (1.8 + Math.random());
    b.c = couleur === undefined ? 0xb9b0ff : couleur;
  }
  function majBrume(dt) {
    var actif = false;
    for (var i = 0; i < NBR; i++) {
      var b = BR[i];
      if (b.vie <= 0) continue;
      actif = true;
      b.vie -= dt; b.y += b.vy * dt;
      var f = 1 - Math.max(0, b.vie) / b.max;
      tmp.position.set(b.x, b.y, b.z); tmp.quaternion.copy(R.camera.quaternion);
      tmp.scale.setScalar(b.vie > 0 ? b.s0 + (b.s1 - b.s0) * f : 0); tmp.updateMatrix();
      G.brume.setMatrixAt(i, tmp.matrix);
      G.brume.setColorAt(i, coul.setHex(b.c).multiplyScalar(0.55 * (1 - f) * Math.min(1, f * 6)));
    }
    if (actif) { G.brume.instanceMatrix.needsUpdate = true; if (G.brume.instanceColor) G.brume.instanceColor.needsUpdate = true; }
    tmp.quaternion.set(0, 0, 0, 1);
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, vp: 0, fx: 0, fz: 0, pret: false, cx: 0, cz: 0 };
  var PPM_MIN = 30;                                  // un esprit doit faire au moins 24 pixels de large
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
    var l = R.l, h = R.h, portrait = l < h * 0.9, N = G.nuage;
    var cle = NU.cle + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle || !N) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.08 : 0.95;
    var hautPx = portrait ? (l < 520 ? 112 : 100) : (h < 520 ? 50 : 96), basPx = portrait ? 40 : 16;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var pts = N.cadre.pts, tz = 0, d = 30;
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
    if (cadre.suivi) {
      d = d * ppm / PPM_MIN; tz = 0;
      cadre.vu = l / 2 / PPM_MIN;
      cadre.vp = h / 2 / (PPM_MIN * Math.sin(elev));
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tx, tz;
    if (orbite !== undefined) {
      var dd = d * 0.95, hz = Math.cos(el * 0.82) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.82) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, -1, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur ; tombé, le milieu des esprits encore debout.
      var fx = 0, fz = 0;
      if (moi >= 0 && e.ac[moi] && !e.ou[moi]) { fx = G.esprits[moi].px; fz = G.esprits[moi].pz; }
      else { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && !e.ou[c]) { fx += G.esprits[c].px; fz += G.esprits[c].pz; n++; } if (n) { fx /= n; fz /= n; } }
      var px = -u[1], pz = u[0], bord = (G.nuage ? G.nuage.cadre.r : 6) + 0.6;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      var limL = Math.max(0, bord - cadre.vu * 0.85), limP = Math.max(limL, bord - cadre.vp * 0.85);
      a = borne(a, -limP, limP); b = borne(b, -limL, limL);
      fx = a * u[0] + b * px; fz = a * u[1] + b * pz;
      if (!cadre.pret) { cadre.fx = fx; cadre.fz = fz; cadre.pret = true; }
      var f = Math.min(1, (dt || 0.016) * 4.5);
      cadre.fx += (fx - cadre.fx) * f; cadre.fz += (fz - cadre.fz) * f;
      tx = cadre.fx; tz = cadre.fz;
    } else { tx = u[0] * cadre.tz; tz = u[1] * cadre.tz; cadre.pret = false; }
    cam.position.set(tx + u[0] * Math.cos(el) * d, Math.sin(el) * d, tz + u[1] * Math.cos(el) * d);
    cam.lookAt(tx, 0, tz);
    cadre.cx = tx; cadre.cz = tz;
    if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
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
  S.ecranCoureur = function (e, c) { var p = G.esprits[c]; return ecran(p.px, p.g.position.y + 1.55, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête ; rien pour un esprit tombé (il regarde la fin).
  S.positionEcran = function (e, c) {
    var p = G.esprits[c];
    if (!p || !p.g.visible || e.ou[c]) return null;
    return ecran(p.px, p.g.position.y + 1.75, p.pz);
  };

  // --- Esprits ---------------------------------------------------------------------------------------------
  // Place de spectateur d'un esprit tombé : au bord du nuage, du côté où il est tombé.
  function placeSpectateur(e, c, x, z) {
    var a = Math.atan2(z, x) + ((c % 3) - 1) * 0.12, r = (G.nuage ? G.nuage.cadre.r : 6) + 0.9;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }
  function majEsprits(e, prec, alpha, moi, t, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.esprits[c], pn = G.petits[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) { pn.visible = false; p.charge.visible = false; continue; }
      var couleur = F.couleur(e, c);
      D.habiller(p, couleur, e.st[c]);
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph && !e.ou[c]) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K, wy = 0;
      var tombe = !!e.ou[c] && e.ph >= 1;
      var estMoi = c === moi;
      // Clignement des yeux, de temps en temps.
      p.cligne -= dt;
      if (p.cligne < -3 - (c % 3)) p.cligne = 0.12;
      p.yeux.scale.y = p.cligne > 0 ? 0.15 : 1;
      if (tombe) {
        // Chute, puis retour sur un petit nuage au bord.
        var tc = Math.max(0, (kk - e.ou[c]) * TICK / 1000);
        var vx = e.vx[c] * K * 20, vz = e.vy[c] * K * 20, spot = placeSpectateur(e, c, wx, wz);
        if (tc < 0.85) {
          wx += vx * tc * 0.7; wz += vz * tc * 0.7; wy = -6.5 * tc * tc;
          p.corps.rotation.set(tc * 6, 0, Math.sin(tc * 20) * 0.4);
          pn.visible = false;
          p.dir.scale.setScalar(D.ECHELLE);
        } else {
          var f = lisse((tc - 0.85) / 1.3), bx = wx + vx * 0.6, bz = wz + vz * 0.6;
          wx = bx + (spot[0] - bx) * f; wz = bz + (spot[1] - bz) * f;
          wy = -4.7 + 4.4 * f + (f >= 1 ? Math.sin(t * 1.7 + c) * 0.07 : 0);
          p.corps.rotation.set(0, 0, f < 1 ? 0 : Math.sin(t * 2.2 + c) * 0.08);
          pn.visible = true; pn.position.set(wx, wy - 0.22, wz); pn.rotation.y = c;
          p.dir.scale.setScalar(D.ECHELLE * 0.85);
          // Il regarde vers le centre du nuage et agite les mains.
          var cible = Math.atan2(-wx, -wz), ec = cible - p.cap;
          while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
          p.cap += ec * Math.min(1, dt * 4);
          p.mainG.position.set(-0.32, 0.62 + Math.max(0, Math.sin(t * 6 + c)) * 0.22, 0.06); p.mainD.position.set(0.32, 0.62 + Math.max(0, Math.sin(t * 6 + c + 1.5)) * 0.22, 0.06);
        }
        p.dir.rotation.y = p.cap;
        p.corps.position.y = 0;
        p.g.position.set(wx, wy, wz);
        p.px = wx; p.pz = wz;
        p.anneau.visible = false; p.lueur.visible = false; p.ombre.visible = false; p.charge.visible = false;
        p.eclats.rotation.y += dt * 3;
        continue;
      }
      pn.visible = false;
      p.dir.scale.setScalar(D.ECHELLE);
      p.anneau.visible = true; p.lueur.visible = true;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      var emporte = k < e.em[c];
      var charge = e.ph === 1 && e.tn[c] > 0, q = charge ? Math.min(O.CHARGE_MAX, Math.max(0, kk - e.tn[c])) : 0;
      var tir = e.ph === 1 && !charge && e.cr[c] > k && (kk - (e.cr[c] - O.RECHARGE)) < 5;   // le coup vient de partir
      // Il regarde là où il tire (dernière direction de marche).
      var capVoulu = (e.dx[c] || e.dy[c]) ? Math.atan2(e.dx[c], e.dy[c]) : p.cap, ec2 = capVoulu - p.cap;
      while (ec2 > PI) ec2 -= 2 * PI; while (ec2 < -PI) ec2 += 2 * PI;
      p.cap += ec2 * Math.min(1, dt * 14);
      p.dir.rotation.y = p.cap;
      var marche = Math.min(1, p.vitesse / 2.2);
      p.phase += dt * (5 + p.vitesse * 3);
      var s = Math.sin(p.phase);
      var flotte = Math.sin(t * 3 + c * 1.3) * 0.035;
      if (emporte) {
        // Repoussé : il bascule et tourbillonne, les étincelles s'affolent.
        p.corps.rotation.set(-0.45, 0, Math.sin(t * 28 + c) * 0.35);
        p.corps.position.y = 0.06;
        p.mainG.position.set(-0.4, 0.78, 0); p.mainD.position.set(0.4, 0.78, 0);
        if (Math.random() < dt * 30) emettre(wx, 0.7, wz, 0xfff3a8, 1, 0.6, 0.3, 2);
      } else if (charge && kk >= e.tn[c]) {
        // Charge : penché en arrière, mains autour de la boule, tout le corps qui tremble de plus en plus.
        var tremble = (q / O.CHARGE_MAX) * 0.05;
        p.corps.rotation.set(-0.16 + Math.sin(t * 40) * tremble, 0, Math.sin(t * 47) * tremble);
        p.corps.position.y = flotte * 0.5 + Math.abs(s) * 0.04 * marche;
        var r = O.rayonBoule(q) * K / D.ECHELLE, avm = 0.62 / D.ECHELLE + r * 0.6;
        p.mainG.position.set(-r * 0.8 - 0.04, 0.52, avm - r * 0.35); p.mainD.position.set(r * 0.8 + 0.04, 0.52, avm - r * 0.35);
      } else if (tir) {
        // Le coup part : les mains en avant, le corps qui recule.
        p.corps.rotation.set(-0.3, 0, 0);
        p.corps.position.y = 0.03;
        p.mainG.position.set(-0.14, 0.56, 0.36); p.mainD.position.set(0.14, 0.56, 0.36);
      } else {
        p.corps.rotation.set(0.18 * marche, 0, s * 0.08 * marche);
        p.corps.position.y = 0.05 + flotte + Math.abs(s) * 0.1 * marche;
        p.mainG.position.set(-0.32, 0.48 + s * 0.06 * marche, 0.06 + s * 0.1 * marche); p.mainD.position.set(0.32, 0.48 - s * 0.06 * marche, 0.06 - s * 0.1 * marche);
      }
      p.g.position.set(wx, 0, wz);
      p.eclats.rotation.y += dt * (3 + (charge ? 9 : 0) + (emporte ? 16 : 0));
      // Boule en charge (dans le groupe non tourné : son halo regarde la caméra).
      var montre = charge && e.ph === 1;
      p.charge.visible = montre;
      if (montre) {
        var rq = kk >= e.tn[c] ? O.rayonBoule(q) * K : O.BR_MIN * K * 0.5;
        var av = 0.62 + rq * 0.6;
        p.charge.position.set(Math.sin(p.cap) * av, 0.66 + p.corps.position.y, Math.cos(p.cap) * av);
        p.charge.scale.setScalar(rq / 1.35 * (1 + Math.sin(t * 30) * 0.04));
        p.arcs[0].rotation.set(t * 9, t * 5, 0); p.arcs[1].rotation.set(PI / 2 + t * 7, 0, t * 11);
        p.halo.material.opacity = 0.65 + 0.3 * Math.sin(t * 22) * Math.sin(t * 13);
        if (Math.random() < dt * (10 + q)) emettre(wx + Math.sin(p.cap) * av, 0.66, wz + Math.cos(p.cap) * av, A.melange(couleur, 0xffffff, 0.5), 1, 0.7 + q * 0.04, 0.25, 0);
      }
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(t * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : couleur);
      p.lueur.material.opacity = charge ? 0.7 : estMoi ? 0.5 : 0.32;
      p.ombre.visible = sansOmbres;
      p.aura.material.opacity = 0.08 + (charge ? q / O.CHARGE_MAX * 0.12 : 0) + (emporte ? 0.1 : 0);
    }
  }
  // Halos tournés vers la caméra (après qu'elle a bougé).
  function face() {
    var qc = R.camera.quaternion;
    for (var c = 0; c < O.CAMPS; c++) if (G.esprits[c].charge.visible) G.esprits[c].halo.quaternion.copy(qc);
    for (var i = 0; i < NB; i++) if (G.boules[i].g.visible) G.boules[i].halo.quaternion.copy(qc);
  }

  // --- Boules en vol ------------------------------------------------------------------------------------------
  var EN_VOL = O.BV / 1024;
  function majBoules(e, alpha, t, dt) {
    var n = e.ph === 1 ? Math.min(NB, e.bx.length) : 0;
    for (var i = 0; i < NB; i++) {
      var b = G.boules[i];
      if (i >= n) { b.g.visible = false; b.sol.visible = false; continue; }
      // Entre le tick précédent et celui-ci (comme les esprits) : un tick de vol en arrière, rattrapé par alpha.
      var x = (e.bx[i] - e.bux[i] * EN_VOL * (1 - alpha)) * K, z = (e.by[i] - e.buy[i] * EN_VOL * (1 - alpha)) * K;
      var r = O.rayonBoule(e.bq[i]) * K, coulT = F.couleur(e, e.bc[i]);
      D.teindreBoule(b, coulT);
      b.g.visible = true;
      b.g.position.set(x, 0.66, z);
      b.g.scale.setScalar(r / 1.35 * (1 + Math.sin(t * 34 + i) * 0.05));
      b.arcs[0].rotation.set(t * 11 + i, t * 7, 0); b.arcs[1].rotation.set(t * 5, t * 13 + i, 0);
      var surNuage = O.sous(e, x * 1000, z * 1000);
      b.sol.visible = surNuage;
      if (surNuage) { b.sol.position.set(x, 0.04, z); b.sol.scale.setScalar(0.5 + r * 2); }
      if (Math.random() < dt * 40) emettre(x, 0.66, z, A.melange(coulT, 0xffffff, 0.4), 1, 0.35, 0.3, 0);
    }
  }

  // --- Nuage de la manche : morceaux présents, clignotants, partis ------------------------------------------
  function majNuage(e, alpha, t, flash) {
    var N = G.nuage;
    if (!N) return;
    var f = N.f, kk = e.k + alpha;
    // Morceau qui clignote : l'étape annoncée (CLIGNE ticks avant de se dissiper).
    var clig = e.ph === 1 && e.hs < e.ns && e.an === e.hs ? e.hs : -1;
    var reste = clig >= 0 ? borne((e.tr - kk) / O.CLIGNE, 0, 1) : 1;
    var on = clig >= 0 && Math.sin(t * (12 + (1 - reste) * 26)) > -0.1;
    for (var i = 0; i < N.ordre.length; i++) {
      var Gs = N.groupes[N.ordre[i]], st = D.etape(e, f, Gs.sid), la = e.hs <= st;
      if (la) { Gs.g.visible = true; Gs.g.scale.y = 1; Gs.g.position.y = 0; }
      else {
        var depuis = (kk - O.heure(e, st)) * TICK / 1000;
        if (e.ph === 1 && depuis >= 0 && depuis < 0.5) { var q = depuis / 0.5; Gs.g.visible = true; Gs.g.scale.y = 1 - q * 0.9; Gs.g.position.y = -q * 0.6; }
        else Gs.g.visible = false;
      }
      for (var j = 0; j < Gs.maillesBords.length; j++) {
        var m = Gs.maillesBords[j], autre = m.userData.autre;
        m.visible = autre < 0 || e.hs > D.etape(e, f, autre);
      }
      coul.copy(EMISSIVE);
      if (st === clig) {
        if (on) coul.lerp(ORANGE, 0.55 + 0.35 * (1 - reste));
        Gs.mat.color.setHex(on ? 0xffe2b0 : 0xffffff);
      } else if (Gs.mat.color.getHex() !== 0xffffff) Gs.mat.color.setHex(0xffffff);
      if (flash > 0) coul.add(coulA.copy(BLEU_ECLAIR).multiplyScalar(flash * 0.5));
      Gs.mat.emissive.copy(coul);
    }
    // Un morceau vient de partir : de la brume s'échappe de ses cases.
    if (NU.man !== e.man || e.ph !== 1) { NU.man = e.man; NU.hs = e.hs; }
    else if (e.hs > NU.hs) {
      if (e.hs - NU.hs === 1) dissiperBrume(e, NU.hs);
      NU.hs = e.hs;
    }
  }
  function dissiperBrume(e, etape) {
    var N = G.nuage, f = N.f, liste = [];
    N.ordre.forEach(function (sid) { var Gs = N.groupes[sid]; if (D.etape(e, f, sid) === etape) for (var i = 0; i < Gs.cases.length; i += 2) liste.push(Gs.cases[i], Gs.cases[i + 1]); });
    var n = liste.length / 2, pas = Math.max(1, Math.ceil(n / 40));
    for (var i = 0; i < n; i += pas) bouffee(liste[2 * i], 0.1, liste[2 * i + 1], 1.1);
  }

  // Bouton Tirer : anneau de charge (--charge, 0 à 1), grisé quand on ne peut pas tirer.
  var bouton = null, dernierCharge = -1;
  function majBouton(e, moi, alpha) {
    var b = bouton || (bouton = document.getElementById('act-tirer'));
    if (!b) return;
    var k = e.k, attente = moi < 0 || e.ph !== 1 || !e.ac[moi] || !!e.ou[moi];
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
    var q = !attente && e.tn[moi] ? borne((k + alpha - e.tn[moi]) / O.CHARGE_MAX, 0, 1) : 0;
    var recharge = !attente && !e.tn[moi] && e.cr[moi] > k;
    if (b.classList.contains('recharge') !== recharge) b.classList.toggle('recharge', recharge);
    var v = Math.round(q * 50) / 50;
    if (v !== dernierCharge) { dernierCharge = v; b.style.setProperty('--charge', String(v)); b.classList.toggle('charge', v > 0); }
  }

  // --- Décor ------------------------------------------------------------------------------------------------
  var etatCourant = null;
  function surNuage(x, z) { return !!etatCourant && O.sous(etatCourant, x * 1000, z * 1000); }
  var tonnerre = { dernier: -9 };
  function decor(e, t, dt, enJeu) {
    var flash = G.mer.maj(dt, t);
    G.eclair.intensity = flash * 1.4;
    G.hemi.intensity = 1.3 + flash * 0.5;
    // Le tonnerre roule un peu après l'éclair (en partie seulement).
    if (enJeu && flash > 0.95 && t - tonnerre.dernier > 2) { tonnerre.dernier = t; F.jouerSon('tonnerre', { retard: 0.4 + Math.random() * 1.2 }); }
    etatCourant = e;
    if (G.pluie && G.pluie.groupe.visible) G.pluie.maj(dt, cadre.cx || 0, cadre.cz || 0, G.nuage ? G.nuage.cadre.r : 6, surNuage);
    return flash;
  }
  S.eclair = function () { G.mer.eclairer(); };

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) {
    NU.cle = ''; NU.man = -1; cadre.cle = ''; cadre.pret = false; S.modeAffiche = false;
    PREP.n = 0; PREP.chauffer = false;
    if (e) suivreNuage(e);
  };
  S.quitter = function () { };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var t = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreNuage(e);
    preparerSuite(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majEsprits(e, prec, alpha, moi, t, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    var flash = decor(e, t, dt, true);
    majNuage(e, alpha, t, flash);
    majBoules(e, alpha, t, dt);
    face();
    majParticules(dt); majOndes(dt); majBrume(dt);
    majBouton(e, moi, alpha);
  };

  // --- Menus : un nuage vivant derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 60; k++) demo.s.avancer([]);
    demo.acc = 0; NU.cle = ''; NU.man = -1; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, t = performance.now() / 1000, alpha = demo.acc / tickS;
    suivreNuage(e);
    majEsprits(e, demo.s.prec, alpha, -1, t, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    var flash = decor(e, t, dt, false);
    majNuage(e, alpha, t, flash);
    majBoules(e, alpha, t, dt);
    face();
    majParticules(dt); majOndes(dt); majBrume(dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : un esprit charge une grosse boule au premier plan ; plus loin, un autre
  // est repoussé vers le bord qui clignote, un troisième tombe ; derrière, la lune, la mer de nuages, un éclair.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'lune', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 30; k++) s.avancer([]);
    var e = s.etat, t = 12.3, c;
    NU.cle = ''; suivreNuage(e);
    // Places choisies à la main (mètres) : le héros bleu de trois quarts, qui charge une grosse boule ; le
    // rouge, touché, part en arrière dans une gerbe d'étincelles ; le vert charge plus loin ; le jaune tombe.
    var pos = [[0.0, 2.2], [1.9, -1.2], [-1.6, -1.8], [0.6, -5.6]];
    var dirs = [[100, 45], [-100, 20], [100, 20], [-40, 90]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.em[c] = 0; e.tn[c] = 0; e.cr[c] = 0; e.ou[c] = 0; e.vx[c] = 0; e.vy[c] = 0;
    }
    e.ph = 1;
    e.hs = 1;                                      // l'anneau extérieur est déjà parti
    e.st[0] = 0; e.st[1] = 5; e.st[2] = 10; e.st[3] = 15;
    e.tn[0] = e.k - 17;                            // boule bien chargée
    e.em[1] = e.k + 8; e.vx[1] = 170; e.vy[1] = -40;  // repoussé vers le bord
    e.tn[2] = e.k - 12;
    e.ou[3] = e.k - 3; e.vx[3] = 60; e.vy[3] = -90;   // il tombe au loin
    // La boule verte qui vient de toucher le rouge.
    e.bx = [1450]; e.by = [-1100]; e.bux = [1010]; e.buy = [-170]; e.bq = [16]; e.bc = [2]; e.bt = [e.k + 10];
    e.an = e.hs; e.tr = e.k + 12;                  // le bord clignote
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.esprits[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = 0.4; p.phase = 1.2 + c * 0.9; p.cligne = -1;
    }
    majEsprits(e, null, 0, -1, t, 0.016);
    decor(e, t, 0.02, false);
    majNuage(e, 0, t, 0.5);
    majBoules(e, 1, t, 0.016);
    // Gerbe d'étincelles figée autour de l'esprit touché.
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 46; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.25 + hasard() * 0.8;
      q.x = 2.0 + Math.cos(a) * r; q.z = -1.2 + Math.sin(a) * r * 0.7; q.y = 0.3 + hasard() * 1.3;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.7 + hasard() * 1.1;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xfff3a8 : F.COULEURS[2]));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    if (G.pluie) G.pluie.maj(0.3, 0, 0, 6, surNuage);
    R.scene.fog.near = 30; R.scene.fog.far = 190;
    G.eclair.intensity = 0.7; G.hemi.intensity = 1.6;   // le nuage garde la lueur de l'éclair figé
    S.cadrerAffiche(0.6, 1.55, 4.9, 0.4, 0.7, -0.5);
  };
  // Caméra de l'affiche, puis la lune et un éclair placés dans le ciel qu'elle voit.
  S.cadrerAffiche = function (x, y, z, vx, vy, vz) {
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 52 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(x, y, z); cam.lookAt(vx, vy, vz); cam.updateMatrixWorld();
    var f = new T3.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
    var dx = -f.z, dz = f.x;                       // vers la droite de l'image
    var L = G.etoiles;
    L.lune.position.set(x + f.x * 150 - dx * 30, 42, z + f.z * 150 - dz * 30); L.lune.lookAt(cam.position);
    L.disque.position.set(x + f.x * 149 - dx * 29.8, 41.7, z + f.z * 149 - dz * 29.8); L.disque.lookAt(cam.position);
    G.mer.figer(x + f.x * 85 + dx * 26, 30, z + f.z * 85 + dz * 26, 2.2);
    face();
  };
})();
