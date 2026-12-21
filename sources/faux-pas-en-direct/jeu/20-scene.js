/*
 * 20-scene (Faux Pas en Direct) : la scène 3D (Three.js réduit, bloc fete-three).
 * Un plateau de jeu télévisé, la nuit : au centre, l'écran géant (tambour à huit faces) suspendu ; autour,
 * les candidats debout sur leur croix de cinq dalles (trappes dessous) ; plus loin, les gradins et leur
 * public, le mur de lumières, la ceinture de projecteurs (un faisceau suit chaque candidat).
 *
 * Caméra : derrière ma croix, en plongée, tournée vers l'écran : la dalle « vers l'écran » est en haut de
 * l'image, ma droite à droite. Elle cadre ma croix au-dessus des flèches tactiles et la face de l'écran sous
 * les scores (recherche par dichotomie, comme les autres jeux de fête).
 *
 * Mes pas sont dessinés tout de suite (S.pasPredit, appelé par 30-regles à chaque appui envoyé) : le saut et
 * la dalle allumée n'attendent pas l'ordre ; ceux des autres viennent de l'état (e.pk, e.pd).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, HE = D.HAUT_ESTRADE, PAS = D.PAS_DALLE, EC = D.ECRAN;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coul2 = new T3.Color(), v3 = new T3.Vector3(), haut = new T3.Vector3(0, 1, 0);
  var HOP = 8;                                       // durée d'un saut aller-retour (ticks)

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function lisse(f) { f = borne(f, 0, 1); return f * f * (3 - 2 * f); }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(48, 1, 0.3, 260);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x0a0820);
    R.scene.fog = new T3.Fog(new T3.Color(0x1a1040), 34, 120);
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
  // Appareil lent : le public et les ombres d'abord (atelier), puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe -----------------------------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xc8ccff, 0x3a2850, 1.65); sc.add(G.hemi);
    // Grand projecteur de face (il porte les ombres) et contre-jour coloré des lumières de la salle.
    G.face = new T3.DirectionalLight(0xfff4e8, 1.7); G.face.position.set(0.3, 1, 0.45); sc.add(G.face);
    A.soleil(G.face, 9.5);
    G.contre = new T3.DirectionalLight(0xff6fd8, 0.8); G.contre.position.set(-0.5, 0.6, -0.7); sc.add(G.contre);
    G.ciel = A.ciel(0x05041a, 0x2a1450, 0x0d0820, 200); sc.add(G.ciel);
    G.salle = D.salle(); sc.add(G.salle.groupe);
    G.ecran = D.ecran(); sc.add(G.ecran.g);
    G.plateaux = {}; G.plateau = null;
    G.cand = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.candidat(); G.cand.push(p); sc.add(p.g); }
    construireDalles();
    construireAnneaux();
    construireFaisceaux();
    construireConfettis();
    construireParticules();
  }

  // Plateau d'une carte et d'un nombre de places : bâti une fois, gardé ensuite.
  function choisirPlateau(nom, np8) {
    var cle = nom + ':' + np8;
    if (G.plateau) G.plateau.groupe.visible = false;
    if (!G.plateaux[cle]) { G.plateaux[cle] = D.plateau(nom, np8); R.scene.add(G.plateaux[cle].groupe); A.prechauffer(); }
    G.plateau = G.plateaux[cle]; G.plateau.groupe.visible = true;
    var pal = G.plateau.pal;
    G.salle.teindre(pal);
    G.contre.color.setHex(pal[1]);
    R.scene.fog.color.setHex(A.melange(pal[4], 0x000000, 0.2));
    G.ciel.material.uniforms.uM.value.setHex(pal[4]);
  }

  // --- Dalles et trappes : quatre formes répétées (demi-dalles gauche et droite, avec ou sans flèche) ----------
  // Index : dalle de côté (place s, sens d) = s × 4 + d ; dalle du centre = s. Chaque demi-dalle tourne autour
  // de son bord extérieur (charnière) pour s'ouvrir vers le bas ; le trou dessous est une image posée au ras.
  function demiDalle(cote) {
    var l = D.DALLE / 2, geo = new T3.PlaneGeometry(l, D.DALLE);
    geo.rotateX(-PI / 2);
    var uv = geo.attributes.uv;
    for (var i = 0; i < uv.count; i++) uv.setX(i, cote < 0 ? uv.getX(i) * 0.5 : 0.5 + uv.getX(i) * 0.5);
    geo.translate(cote < 0 ? l / 2 : -l / 2, 0, 0);
    return geo;
  }
  function construireDalles() {
    var gG = demiDalle(-1), gD = demiDalle(1);
    function im(geo, tex, n) {
      var m = new T3.InstancedMesh(geo, new T3.MeshBasicMaterial({ map: tex }), n);
      m.frustumCulled = false; R.scene.add(m);
      for (var i = 0; i < n; i++) { m.setColorAt(i, coul.setHex(0x444444)); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }
      return m;
    }
    G.cG = im(gG, D.texDalle(true), 32); G.cD = im(gD, D.texDalle(true), 32);
    G.mG = im(gG, D.texDalle(false), 8); G.mD = im(gD, D.texDalle(false), 8);
    var trou = new T3.PlaneGeometry(D.DALLE * 0.98, D.DALLE * 0.98); trou.rotateX(-PI / 2);
    G.trous = new T3.InstancedMesh(trou, new T3.MeshBasicMaterial({ map: D.texTrou() }), 40);
    G.trous.frustumCulled = false; R.scene.add(G.trous);
  }
  // Anneau du temps, sur la dalle du centre : il se vide ; le pas suivant doit venir avant qu'il soit vide.
  function construireAnneaux() {
    G.anneaux = [];
    var geo = new T3.PlaneGeometry(1, 1); geo.rotateX(-PI / 2);
    for (var c = 0; c < O.CAMPS; c++) {
      var m = new T3.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uF: { value: 1 }, uC: { value: new T3.Color(0xffffff) }, uA: { value: 1 } },
        vertexShader: 'varying vec2 vU;\nvoid main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform float uF; uniform vec3 uC; uniform float uA;\nvarying vec2 vU;\nvoid main() {\n' +
          '  vec2 p = vU - 0.5; float r = length(p);\n  if (r > 0.5 || r < 0.38) discard;\n' +
          '  float a = atan(p.x, p.y) / 6.2831853; a = a < 0.0 ? a + 1.0 : a;\n' +
          '  float bord = smoothstep(0.38, 0.4, r) * (1.0 - smoothstep(0.48, 0.5, r));\n' +
          '  vec3 c = a < uF ? uC : vec3(0.12, 0.1, 0.2);\n  float al = a < uF ? 1.0 : 0.55;\n' +
          '  gl_FragColor = vec4(c, bord * al * uA);\n  #include <colorspace_fragment>\n}',
      });
      var a = maille(geo, m, 0, -50, 0); a.renderOrder = 12; a.scale.setScalar(1.05); a.visible = false;
      R.scene.add(a); G.anneaux.push(a);
    }
  }
  // Faisceaux des projecteurs : un par candidat (sa couleur), quatre qui balaient la salle.
  var NF = O.CAMPS + 4;
  function construireFaisceaux() {
    G.fais = new T3.InstancedMesh(new T3.ConeGeometry(1, 1, 28, 1, true), D.additif(0xffffff, { map: D.texFaisceau(), opacity: 0.32, side: T3.DoubleSide }), NF);
    G.fais.frustumCulled = false; G.fais.renderOrder = 3; R.scene.add(G.fais);
    for (var i = 0; i < NF; i++) G.fais.setColorAt(i, coul.setHex(0xffffff));
  }
  var qf = new T3.Quaternion();
  function poserFaisceau(i, sx, sy, sz, tx, ty, tz, rayon, couleur, force) {
    var dx = sx - tx, dy = sy - ty, dz = sz - tz, lg = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    v3.set(dx / lg, dy / lg, dz / lg); qf.setFromUnitVectors(haut, v3);
    tmp.position.set((sx + tx) / 2, (sy + ty) / 2, (sz + tz) / 2); tmp.quaternion.copy(qf);
    var r = force > 0 ? rayon : 0; tmp.scale.set(r, lg, r); tmp.updateMatrix();
    G.fais.setMatrixAt(i, tmp.matrix);
    G.fais.setColorAt(i, coul.setHex(couleur).multiplyScalar(borne(force, 0, 1.4)));
    tmp.quaternion.identity();
  }

  // --- Confettis et étincelles --------------------------------------------------------------------------
  var NC = A.qualite > 1 ? 320 : 200, CF = [];
  function construireConfettis() {
    G.conf = new T3.InstancedMesh(new T3.PlaneGeometry(0.16, 0.1), new T3.MeshBasicMaterial({ side: T3.DoubleSide }), NC);
    G.conf.frustumCulled = false; R.scene.add(G.conf);
    for (var i = 0; i < NC; i++) {
      CF.push({ vie: 0, x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, r: 0, s: 0 });
      tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.conf.setMatrixAt(i, tmp.matrix);
      G.conf.setColorAt(i, coul.setHex([0xffd84a, 0xff5fd2, 0x37e1ff, 0xffffff, 0x7dff7a, 0xff8a3d][i % 6]));
    }
  }
  var confSuivant = 0;
  function confettis(x, z, rayon, n, haut0) {
    for (var k = 0; k < n; k++) {
      var p = CF[confSuivant]; confSuivant = (confSuivant + 1) % NC;
      var a = Math.random() * PI * 2, r = Math.sqrt(Math.random()) * rayon;
      p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.y = (haut0 || 8.5) + Math.random() * 2;
      p.vx = (Math.random() - 0.5) * 1.2; p.vz = (Math.random() - 0.5) * 1.2; p.vy = -0.6 - Math.random() * 0.8;
      p.r = Math.random() * 6; p.s = 2 + Math.random() * 6; p.vie = 6 + Math.random() * 2;
    }
  }
  S.confettis = function (x, z, rayon, n) { confettis(x, z, rayon, n); };
  function majConfettis(dt) {
    var actif = false;
    for (var i = 0; i < NC; i++) {
      var p = CF[i];
      if (p.vie <= 0) continue;
      actif = true; p.vie -= dt;
      p.vy = Math.max(-1.6, p.vy - dt * 0.8); p.x += (p.vx + Math.sin(p.r * 0.7) * 0.5) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.s * dt;
      if (p.y < 0.03) { p.y = 0.03; p.vx = p.vz = 0; p.s = 0; }
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.r, p.r * 0.7, p.r * 0.3); tmp.scale.setScalar(p.vie > 0 ? Math.min(1, p.vie) : 0); tmp.updateMatrix();
      G.conf.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.conf.instanceMatrix.needsUpdate = true;
  }
  var NP = 200, P = [];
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
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.6 + Math.random() * 1.2);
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
      actif = true; p.vie -= dt;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < HE) { p.y = HE; p.vy = -p.vy * 0.3; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }

  // --- Places --------------------------------------------------------------------------------------------
  function np8De(e) { return e.np8 || 2; }
  function rayon(e) { return D.rayon(np8De(e)); }
  function place(e, c) { return D.place(np8De(e), e.sd[c] >= 0 ? e.sd[c] : c); }
  // Côté de la caméra (vers le bas de l'écran) pour le joueur moi.
  S.cote = function (e, moi) { return place(e, moi >= 0 ? moi : 0); };
  function dalleDe(e, c, d) { return D.dalle(np8De(e), e.sd[c] >= 0 ? e.sd[c] : c, d, rayon(e)); }
  S.dalle = function (e, c, d) { var q = dalleDe(e, c, d); return { x: q[0], z: q[1] }; };

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 14, tz: 8, ty: 1.5, elev: 0.5 };
  function projeteDans(d, tz, ty, elev, u, pts, bornes) {
    var cam = R.camera, cx = u[0] * (tz + Math.cos(elev) * d), cz = u[1] * (tz + Math.cos(elev) * d);
    cam.position.set(cx, ty + Math.sin(elev) * d, cz);
    cam.lookAt(u[0] * tz, ty, u[1] * tz);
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
  // Bornes (pixels) : sous les scores et la rangée de mes pastilles en haut, au-dessus des flèches tactiles.
  S.bornesPx = function () {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var fl = portrait && F.manette && F.manette.basFleches ? F.manette.basFleches() : 0;
    return { haut: portrait ? (l < 520 ? 150 : 136) : (h < 520 ? 70 : 128), bas: portrait ? Math.max(28, fl + 8) : 18, portrait: portrait };
  };
  function cadrer(e, u) {
    var l = R.l, h = R.h, b = S.bornesPx(), portrait = b.portrait;
    var cle = np8De(e) + ':' + l + ':' + h + ':' + b.bas + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 50 : 38; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 0.5 : 0.42;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * b.haut / h, bas: -1 + 2 * b.bas / h };
    // La caméra reste dans la salle, devant les gradins (sinon elle passe derrière le mur du fond et
    // l'image devient noire, ou le public des derniers rangs bouche le bas de l'écran) : sur un écran
    // étroit, on ouvre d'abord l'objectif, puis on regarde de plus haut.
    var HMAX = 17.4, FOVMAX = portrait ? 60 : 46;
    // Points à voir : ma croix entière (coins des dalles, tête du candidat) et la face de l'écran tournée vers moi.
    var Rr = rayon(e), ext = PAS + D.DALLE / 2, px = -u[1], pz = u[0], pts = [];
    [[ext, 0], [-ext, 0], [0, ext], [0, -ext], [D.DALLE / 2, ext], [-D.DALLE / 2, ext], [D.DALLE / 2, -ext], [-D.DALLE / 2, -ext]].forEach(function (q) {
      pts.push([u[0] * (Rr + q[1]) + px * q[0], HE, u[1] * (Rr + q[1]) + pz * q[0]]);
    });
    pts.push([u[0] * Rr, HE + 2.1, u[1] * Rr]);
    var yH = EC.y + EC.h / 2 + 0.3, demi = EC.l / 2;
    pts.push([u[0] * EC.a + px * demi, yH, u[1] * EC.a + pz * demi]); pts.push([u[0] * EC.a - px * demi, yH, u[1] * EC.a - pz * demi]);
    var ty = 1.6, tz, d;
    function chercher() {
      var lo, hi, it, mi;
      tz = Rr * 0.55; d = 14;
      for (var passe = 0; passe < 5; passe++) {
        lo = 3; hi = 80;
        for (it = 0; it < 26; it++) { mi = (lo + hi) / 2; if (projeteDans(mi, tz, ty, elev, u, pts, bornes).ok) hi = mi; else lo = mi; }
        d = hi;
        var r = projeteDans(d, tz, ty, elev, u, pts, bornes);
        var milieu = (bornes.haut + bornes.bas) / 2, ecart = (r.ymin + r.ymax) / 2 - milieu;
        tz -= ecart * d * 0.3;
      }
      // Dernière recherche, à la place retenue : tout doit tenir dans les bornes.
      lo = 3; hi = 80;
      for (it = 0; it < 26; it++) { mi = (lo + hi) / 2; if (projeteDans(mi, tz, ty, elev, u, pts, bornes).ok) hi = mi; else lo = mi; }
      d = hi;
      return tz + Math.cos(elev) * d;
    }
    for (var essai = 0; chercher() > HMAX && essai < 16; essai++) {
      if (cam.fov < FOVMAX) { cam.fov += 2; cam.updateProjectionMatrix(); }
      else if (elev < 0.86) elev += 0.04;
      else break;
    }
    cadre.d = d; cadre.tz = tz; cadre.ty = ty; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, dt, orbite) {
    var cam = R.camera;
    if (orbite !== undefined) {
      cam.fov = R.l < R.h * 0.9 ? 56 : 42; cam.aspect = R.l / R.h; cam.updateProjectionMatrix(); cadre.cle = '';
      var hz = R.l < R.h * 0.9 ? 14.5 : 13.5;
      cam.position.set(Math.sin(orbite) * hz, R.l < R.h * 0.9 ? 8.6 : 7.4, Math.cos(orbite) * hz);
      cam.lookAt(0, 2.8, 0);
      return;
    }
    cadrer(e, u);
    var d = cadre.d, el = cadre.elev, tz = cadre.tz;
    cam.position.set(u[0] * (tz + Math.cos(el) * d), cadre.ty + Math.sin(el) * d, u[1] * (tz + Math.cos(el) * d));
    cam.lookAt(u[0] * tz, cadre.ty, u[1] * tz);
    if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranCandidat = function (e, c) { var p = G.cand[c]; return ecran(p.g.position.x, p.g.position.y + 2.4, p.g.position.z); };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, là où le candidat est dessiné.
  // Un candidat caché par l'écran géant (de l'autre côté) n'a pas d'étiquette : elle se poserait sur les flèches.
  function derriereEcran(x, y, z) {
    var C = R.camera.position, dx = x - C.x, dy = y - C.y, dz = z - C.z, q = dx * dx + dz * dz;
    if (q < 1e-6) return false;
    var t = -(C.x * dx + C.z * dz) / q;
    if (t <= 0 || t >= 1) return false;
    var px = C.x + t * dx, pz = C.z + t * dz, py = C.y + t * dy;
    return px * px + pz * pz < 2.45 * 2.45 && py > EC.y - EC.h / 2 - 1.2 && py < EC.y + EC.h / 2 + 0.6;
  }
  S.positionEcran = function (e, c) {
    var p = G.cand[c];
    if (!p || !p.g.visible) return null;
    var x = p.g.position.x, y = p.g.position.y + 2.5, z = p.g.position.z;
    if (derriereEcran(x, y, z)) return null;
    return ecran(x, y, z);
  };

  // --- Mes pas, dessinés tout de suite ---------------------------------------------------------------------
  var predit = { t: -9, d: -1, k: -9 };
  S.pasPredit = function (d, e) { predit.t = performance.now() / 1000; predit.d = d; predit.k = e ? e.k : -9; };
  // Saut en cours du candidat c : [avancement 0..1, sens] ou null.
  function sautDe(e, c, kk, moi, maintenant) {
    if (c === moi && maintenant - predit.t < HOP * O.TICK / 1000) return [(maintenant - predit.t) / (HOP * O.TICK / 1000), predit.d];
    if (c === moi && maintenant - predit.t < 0.6) return null;          // mon pas prédit : l'état ne le rejoue pas
    var q = (kk - e.pk[c]) / HOP;
    if (e.pd[c] >= 0 && q >= 0 && q < 1 && e.pv[c]) return [q, e.pd[c]];
    return null;
  }

  // --- Candidats ------------------------------------------------------------------------------------------
  function majCandidats(e, alpha, moi, maintenant, dt) {
    var kk = e.k + alpha, np8 = np8De(e), Rr = rayon(e), sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.cand[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      if (vis && !e.vi[c] && e.ph >= 1 && kk - e.fk[c] > 14) vis = false;            // tombé : spectateur
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var u = place(e, c), fx = -u[0], fz = -u[1], x = u[0] * Rr, z = u[1] * Rr, y = HE;
      p.dir.rotation.y = Math.atan2(fx, fz);
      var regarde = e.ph === 1 && (e.et === 0 || e.et === 1);
      var s = sautDe(e, c, kk, moi, maintenant), hy = 0, bras = 0;
      if (s) {
        var q = s[0], aller = q < 0.5 ? lisse(q * 2) : 1 - lisse((q - 0.5) * 2), arc = Math.sin(((q * 2) % 1) * PI);
        var t2 = D.dalle(np8, e.sd[c] >= 0 ? e.sd[c] : c, s[1], Rr);
        x += (t2[0] - x) * aller; z += (t2[1] - z) * aller; hy = arc * 0.42; bras = 1;
      }
      // Chute : il glisse au-dessus de la trappe ouverte et s'enfonce, bras en l'air.
      var chute = !e.vi[c] && e.ph >= 1 ? kk - e.fk[c] : -1;
      if (chute >= 0) {
        if (e.fd[c] >= 0 && e.fd[c] < 4) { var t3 = D.dalle(np8, e.sd[c] >= 0 ? e.sd[c] : c, e.fd[c], Rr); x = t3[0]; z = t3[1]; }
        var f = borne((chute - 2) / 10, 0, 1);
        hy = chute < 2 ? 0.25 * chute : -f * f * 2.6; bras = 2;
      }
      var fini = e.ph === 1 && e.fi[c] && e.vi[c] && (e.et === 3 || e.et === 4);
      var gagnant = (e.ph >= 2 || (e.ph === 1 && e.dec)) && e.vi[c] && e.eq[c] === e.gt;
      if (!s && chute < 0 && (fini || gagnant)) { hy = Math.abs(Math.sin(maintenant * 7 + c)) * 0.18; bras = 2; }
      p.g.position.set(x, y, z);
      p.saut.position.y = hy + (s || chute >= 0 ? 0 : Math.sin(maintenant * 2.6 + c * 1.7) * 0.02);
      var ph = maintenant * 3 + c;
      if (bras === 2) { p.brasG.rotation.set(0, 0, -2.6 + Math.sin(ph * 3) * 0.25); p.brasD.rotation.set(0, 0, 2.6 - Math.sin(ph * 3) * 0.25); }
      else if (bras === 1) { p.brasG.rotation.set(0, 0, -1.2); p.brasD.rotation.set(0, 0, 1.2); }
      else { p.brasG.rotation.set(Math.sin(ph) * 0.08, 0, -0.18); p.brasD.rotation.set(-Math.sin(ph) * 0.08, 0, 0.18); }
      p.jambeG.rotation.x = s ? -0.5 : 0; p.jambeD.rotation.x = s ? 0.3 : 0;
      p.tete.rotation.x = regarde ? -0.32 : chute >= 0 ? 0.3 : 0;
      p.tete.rotation.z = chute >= 0 ? Math.sin(maintenant * 14) * 0.3 : 0;
      p.ombre.visible = sansOmbres && chute < 0;
      p.ombre.position.y = 0.006 - hy;
    }
  }

  // --- Dalles, trappes, anneaux ----------------------------------------------------------------------------
  var BLANC = 0xffffff;
  function majDalles(e, alpha, moi, maintenant) {
    var kk = e.k + alpha, np8 = np8De(e), Rr = rayon(e), cG = G.cG, cD = G.cD, mG = G.mG, mD = G.mD, nt = 0;
    var demi = D.DALLE / 2;
    for (var s = 0; s < 8; s++) {
      var c = -1;
      for (var x = 0; x < e.nc; x++) if (e.ac[x] && (e.sd[x] >= 0 ? e.sd[x] : x) === s && s < np8) c = x;
      for (var d = 0; d <= 4; d++) {
        var mL = d < 4 ? cG : mG, mR = d < 4 ? cD : mD, i = d < 4 ? s * 4 + d : s;
        if (c < 0) { cacher(mL, i); cacher(mR, i); cacherTrou(s * 5 + d); continue; }
        var q = d < 4 ? D.dalle(np8, s, d, Rr) : [D.place(np8, s)[0] * Rr, D.place(np8, s)[1] * Rr];
        // Orientation : la flèche de la dalle vers l'extérieur de la croix (vers l'écran pour la dalle 0).
        var u = D.place(np8, s), dirX, dirZ;
        if (d === 0 || d === 4) { dirX = -u[0]; dirZ = -u[1]; } else if (d === 2) { dirX = u[0]; dirZ = u[1]; }
        else if (d === 1) { dirX = u[1]; dirZ = -u[0]; } else { dirX = -u[1]; dirZ = u[0]; }
        var lacet = Math.atan2(-dirX, -dirZ), rx = Math.cos(lacet), rz = -Math.sin(lacet);
        // Trappe : ouverte sous le candidat tombé (vite), refermée au bout de deux secondes.
        var ouvert = 0;
        if (!e.vi[c] && e.ph >= 1 && (e.fd[c] === d)) {
          var tc = kk - e.fk[c];
          ouvert = tc < 0 ? 0 : tc < 3 ? tc / 3 : tc < 40 ? 1 : tc < 48 ? 1 - (tc - 40) / 8 : 0;
        }
        var angle = ouvert * PI * 0.47;
        tmp.rotation.order = 'YZX';
        tmp.position.set(q[0] - rx * demi, HE + 0.004, q[1] - rz * demi); tmp.rotation.set(0, lacet, -angle); tmp.scale.setScalar(1); tmp.updateMatrix(); mL.setMatrixAt(i, tmp.matrix);
        tmp.position.set(q[0] + rx * demi, HE + 0.004, q[1] + rz * demi); tmp.rotation.set(0, lacet, angle); tmp.updateMatrix(); mR.setMatrixAt(i, tmp.matrix);
        tmp.rotation.order = 'XYZ';
        if (ouvert > 0) { tmp.position.set(q[0], HE + 0.002, q[1]); tmp.rotation.set(0, lacet, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); G.trous.setMatrixAt(s * 5 + d, tmp.matrix); nt++; }
        else cacherTrou(s * 5 + d);
        // Couleur : celle de l'équipe ; la dalle visée s'allume ; tout s'éteint pour un candidat tombé.
        var base = F.couleur(e, c), f = c === moi ? 0.62 : 0.42, lum = 0;
        var sa = sautDe(e, c, kk, moi, maintenant);
        if (sa && sa[1] === d) lum = 1 - Math.abs(sa[0] - 0.5) * 1.4;
        var allume = e.ph === 1 && e.vi[c] && e.fi[c] && (e.et === 3 || e.et === 4);
        if (allume) f = 0.85 + 0.15 * Math.sin(maintenant * 8 + d);
        if (d === 4 && e.ph === 1 && e.et === 3 && e.vi[c] && !e.fi[c]) f += 0.18 * (0.5 + 0.5 * Math.sin(maintenant * 6));
        if (!e.vi[c] && e.ph >= 1) { coul.setHex(0x30303c); f = 1; lum = 0; } else coul.setHex(base);
        coul.multiplyScalar(f);
        if (lum > 0) coul.lerp(coul2.setHex(BLANC), borne(lum, 0, 1));
        if (ouvert > 0) coul.setHex(0xff5a4a).multiplyScalar(0.7);
        mL.setColorAt(i, coul); mR.setColorAt(i, coul);
      }
    }
    [cG, cD, mG, mD, G.trous].forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    function cacher(m, i) { tmp.position.set(0, -50, 0); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); }
    function cacherTrou(i) { cacher(G.trous, i); }
    return nt;
  }
  // Mon anneau (et celui des autres, plus discret) : temps qui reste pour le pas suivant. On le dessine contre
  // dl − délai d'entrée : un appui fait quand l'anneau n'est pas vide arrive encore à temps.
  function majAnneaux(e, alpha, moi, maintenant) {
    var kk = e.k + alpha, Rr = rayon(e), delai = (SIM.reglages && SIM.reglages.delaiEntree) || 2, R0 = O.RYTHMES[e.ry] || O.RYTHMES[1];
    for (var c = 0; c < O.CAMPS; c++) {
      var a = G.anneaux[c], voir = c < e.nc && e.ac[c] && e.ph === 1 && e.et === 3 && e.vi[c] && !e.fi[c];
      a.visible = voir;
      if (!voir) continue;
      var u = place(e, c), total = e.pr[c] === 0 ? e.W + R0.premier : e.W, dl = e.dl[c];
      // Mon pas prédit remet l'anneau à plein tout de suite (l'ordre arrive deux ticks plus tard).
      if (c === moi && predit.k >= 0 && maintenant - predit.t < 0.6 && predit.k + delai + e.W > dl) { dl = predit.k + delai + e.W; total = e.W; }
      var fr = borne((dl - delai - kk) / total, 0, 1);
      a.position.set(u[0] * Rr, HE + 0.03, u[1] * Rr);
      a.rotation.y = Math.atan2(-u[0], -u[1]) + PI;
      a.material.uniforms.uF.value = fr;
      a.material.uniforms.uC.value.setHex(fr > 0.5 ? 0xffffff : fr > 0.25 ? 0xffd84a : 0xff4a4a);
      a.material.uniforms.uA.value = c === moi ? 1 : 0.55;
      a.scale.setScalar(c === moi ? 1.36 : 1.2);
    }
  }

  // --- Écran géant ------------------------------------------------------------------------------------------
  var ANGLE_SENS = [0, -PI / 2, PI, PI / 2];
  var mFace = new T3.Matrix4();
  function majEcran(e, alpha, moi, maintenant) {
    var E = G.ecran, kk = e.k + alpha, k = e.k, np8 = np8De(e), pal = G.plateau ? G.plateau.pal : D.palette('plateau');
    var iF = e.ph === 1 ? O.flecheMontree(e, k) : -1, v = iF >= 0 ? e.sq[iF] : -1;
    var pop = iF >= 0 ? borne((kk - e.ts - iF * e.P) / 3, 0, 1) : 0;
    var taille = 1.45 * (0.7 + 0.3 * lisse(pop));
    var nPip = Math.min(D.NPIP, e.L || 0);
    // Joueur de chaque face (−1 : aucune place en face).
    for (var f = 0; f < 8; f++) {
      var face = E.faces[f], s = -1, c = -1;
      for (var q = 0; q < np8; q++) if (D.face(np8, q) === f) s = q;
      if (s >= 0) for (var x = 0; x < e.nc; x++) if (e.ac[x] && (e.sd[x] >= 0 ? e.sd[x] : x) === s) c = x;
      // Fond de la face.
      var fond;
      if (e.ph === 1 && e.et === 1) fond = A.melange(0x182060, pal[0], 0.25);
      else if (e.ph === 1 && e.et === 0) fond = A.melange(0x182060, pal[1], 0.35 + 0.25 * Math.sin(maintenant * 6));
      else if (e.ph === 1 && e.et === 3) fond = c >= 0 ? (!e.vi[c] ? 0x401018 : e.fi[c] ? A.melange(F.couleur(e, c), 0xffffff, 0.35) : A.melange(0x101830, F.couleur(e, c), 0.45)) : 0x14182c;
      else if (e.ph === 1 && e.et === 4) fond = A.melange(pal[0], 0xffffff, 0.5 + 0.5 * Math.sin(maintenant * 14));
      else if ((e.ph === 1 && e.et === 5) || e.ph >= 2) fond = e.gt >= 0 ? A.melange(F.couleurEquipe(e.gt), 0xffffff, 0.25 + 0.2 * Math.sin(maintenant * 5)) : 0x402040;
      else fond = A.melange(pal[0], pal[1], 0.5 + 0.5 * Math.sin(maintenant * 1.2 + f));
      E.fond.setColorAt(f, coul.setHex(fond));
      // Flèche du moment, tournée selon son sens (une flèche piège garde le sens montré : on fait l'inverse).
      var montre = v >= 0;
      tmp.position.set(0, 0.14, 0.03); tmp.rotation.set(0, 0, montre ? ANGLE_SENS[v & 3] : 0); tmp.scale.setScalar(montre ? taille : 0); tmp.updateMatrix();
      mFace.copy(face.matrixWorld).multiply(tmp.matrix);
      if (montre && v >= 4) { E.pieges.setMatrixAt(f, mFace); E.fleches.setMatrixAt(f, cache()); }
      else { E.fleches.setMatrixAt(f, montre ? mFace : cache()); E.pieges.setMatrixAt(f, cache()); }
      // Pastilles : la suite montrée (allumées une à une), puis le chemin fait par le candidat d'en face.
      var esp = Math.min(0.24, (EC.l - 0.24) / Math.max(1, nPip)), r = esp * 0.8;
      for (var j = 0; j < D.NPIP; j++) {
        var idx = f * D.NPIP + j;
        if (j >= nPip || e.ph !== 1 || e.et === 5) { E.pips.setMatrixAt(idx, cache()); E.pipFond.setMatrixAt(idx, cache()); continue; }
        tmp.position.set((j - (nPip - 1) / 2) * esp, -EC.h / 2 + 0.2, 0.04); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(r); tmp.updateMatrix();
        mFace.copy(face.matrixWorld).multiply(tmp.matrix); E.pipFond.setMatrixAt(idx, mFace);
        var on = 0.18, teinte = 0xffffff;
        if (e.et === 1) on = j < (iF >= 0 ? iF + 1 : Math.min(e.L, Math.trunc((k - e.ts) / Math.max(1, e.P)) + 1)) ? 1 : 0.18;
        else if (e.et === 0) on = 0.35;
        else if (e.et === 4) { on = 1; teinte = 0xffd84a; }
        else if (e.et === 3 && c >= 0) {
          var fait = Math.min(nPip, Math.round(e.pr[c] * nPip / Math.max(1, e.L)));
          if (e.fi[c]) { on = 1; teinte = 0xffd84a; }
          else if (!e.vi[c]) { on = 0.25; teinte = 0xff4a4a; }
          else if (j < fait) { on = 1; teinte = A.melange(F.couleur(e, c), 0xffffff, 0.35); }
          else if (j === fait) { on = 0.55 + 0.45 * Math.sin(maintenant * 9); }
        }
        tmp.scale.setScalar(r * (on > 0.5 ? 0.78 : 0.6)); tmp.updateMatrix();
        mFace.copy(face.matrixWorld).multiply(tmp.matrix); E.pips.setMatrixAt(idx, mFace);
        E.pips.setColorAt(idx, coul.setHex(teinte).multiplyScalar(on));
      }
    }
    [E.fond, E.fleches, E.pieges, E.pips, E.pipFond].forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  }
  var mCache = null;
  function cache() { if (!mCache) { tmp.position.set(0, -60, 0); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); mCache = tmp.matrix.clone(); } return mCache; }

  // --- Projecteurs ------------------------------------------------------------------------------------------
  var RP = 9.2, HP = 10.2;
  function majFaisceaux(e, alpha, maintenant, eclat) {
    var kk = e.k + alpha, Rr = rayon(e), pal = G.plateau ? G.plateau.pal : D.palette('plateau'), i = 0;
    var montre = e.ph === 1 && (e.et === 0 || e.et === 1);
    for (var c = 0; c < O.CAMPS; c++, i++) {
      if (c >= e.nc || !e.ac[c] || e.ph === O.PH_CHOIX) { poserFaisceau(i, 0, 0, 0, 0, -1, 0, 0, 0, 0); continue; }
      var u = place(e, c), a = Math.atan2(u[1], u[0]), sx = Math.cos(a + 0.12) * RP, sz = Math.sin(a + 0.12) * RP, coulF = F.couleur(e, c), force = montre ? 0.35 : 0.7;
      if (!e.vi[c] && e.ph >= 1) { var tc = kk - e.fk[c]; coulF = 0xff2a1a; force = tc < 20 ? 1.2 * (1 - tc / 20) : 0; }
      else if (e.ph === 1 && e.fi[c] && e.et === 3) force = 1.1;
      else if (e.gt >= 0 && e.eq[c] === e.gt && (e.dec || e.ph >= 2)) force = 1.2;
      poserFaisceau(i, sx, HP, sz, u[0] * Rr, 0, u[1] * Rr, 1.1, coulF, force * eclat);
    }
    // Quatre balayeurs aux couleurs du plateau.
    for (var b = 0; b < 4; b++, i++) {
      var ab = b * PI / 2 + PI / 4, sw = maintenant * 0.35 + b * 1.7;
      var tx = Math.cos(ab + Math.sin(sw) * 0.9) * (7 + 4 * Math.sin(sw * 0.7)), tz = Math.sin(ab + Math.sin(sw) * 0.9) * (7 + 4 * Math.sin(sw * 0.7));
      poserFaisceau(i, Math.cos(ab) * RP, HP + 0.2, Math.sin(ab) * RP, tx, 0, tz, 1.5, b & 1 ? pal[0] : pal[1], (montre ? 0.25 : 0.55) * eclat);
    }
    G.fais.instanceMatrix.needsUpdate = true; if (G.fais.instanceColor) G.fais.instanceColor.needsUpdate = true;
  }

  // --- Plateau de la manche -----------------------------------------------------------------------------------
  var PL = { cle: '' };
  function suivrePlateau(e) {
    var nom = O.CARTES[e.ca] || 'plateau', cle = nom + ':' + np8De(e);
    if (cle !== PL.cle) { PL.cle = cle; choisirPlateau(nom, np8De(e)); cadre.cle = ''; }
  }
  function decor(maintenant, dt) {
    G.part.visible = A.qualite > 0;                // qualité 0 (appareil lent) : pas d'étincelles
    if (G.plateau) G.plateau.maj(maintenant);
    G.salle.maj(maintenant);
    majConfettis(dt); majParticules(dt);
  }
  S.acclamer = function (f, s, couleur) { G.salle.foule.acclamer(f, s, couleur); };

  // --- Partie ------------------------------------------------------------------------------------------------
  // Les plateaux des manches à venir sont bâtis (et leurs programmes de dessin préparés) dès l'entrée dans la
  // partie : rien n'est créé au passage d'une manche à l'autre.
  function preparerPlateaux(e) {
    var np8 = np8De(e), neuf = false;
    for (var m = 0; m < (e.mc ? e.mc.length : 0); m++) {
      var nom = O.CARTES[e.mc[m]] || 'plateau', cle = nom + ':' + np8;
      if (G.plateaux[cle]) continue;
      G.plateaux[cle] = D.plateau(nom, np8); G.plateaux[cle].groupe.visible = false; R.scene.add(G.plateaux[cle].groupe);
      neuf = true;
    }
    if (neuf) A.prechauffer();
  }
  S.entrer = function (e) { PL.cle = ''; cadre.cle = ''; predit.t = -9; if (e) { preparerPlateaux(e); suivrePlateau(e); } };
  // Pendant qu'on refait la suite, le conseil passe en haut (classe fp-repro, style.css) : en bas, il cacherait ma croix.
  var repro = false;
  function marquerRepro(oui) { if (oui !== repro) { repro = oui; document.body.classList.toggle('fp-repro', oui); } }
  S.quitter = function () { marquerRepro(false); };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivrePlateau(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majCandidats(e, alpha, moi, maintenant, dt);
    majDalles(e, alpha, moi, maintenant);
    majAnneaux(e, alpha, moi, maintenant);
    majEcran(e, alpha, moi, maintenant);
    majFaisceaux(e, alpha, maintenant, 1);
    placerCamera(e, S.cote(e, moi), dt);
    decor(maintenant, dt);
    marquerRepro(e.ph === 1 && e.et >= 3);
  };

  // --- Menus : un plateau vivant derrière les écrans (huit robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.4, graine: 7 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun8', carte: carte, camps: 8, ctl: [2, 3, 2, 3, 2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 30; k++) demo.s.avancer([]);
    demo.acc = 0; PL.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    suivrePlateau(e);
    majCandidats(e, alpha, -1, maintenant, dt);
    majDalles(e, alpha, -1, maintenant);
    majAnneaux(e, alpha, -1, maintenant);
    majEcran(e, alpha, -1, maintenant);
    majFaisceaux(e, alpha, maintenant, 1);
    demo.angle += dt * 0.05;
    placerCamera(e, [0, 1], dt, demo.angle);
    decor(maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : un candidat saute sur une dalle allumée devant l'écran géant qui montre
  // une grande flèche ; derrière lui, un autre candidat tombe dans une trappe ; projecteurs et confettis.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun8', carte: 'plateau', camps: 8, ctl: [2, 2, 2, 2, 2, 2, 2, 2] });
    while (!(s.etat.ph === 1 && s.etat.et === 1 && O.flecheMontree(s.etat, s.etat.k) >= 0)) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000;
    e.sq[O.flecheMontree(e, e.k)] = 1; e.ts = e.k - O.flecheMontree(e, e.k) * e.P - 3;
    PL.cle = ''; suivrePlateau(e);
    // Le héros (camp 0) saute vers sa dalle de droite, comme le montre l'écran ; son voisin de droite dans sa trappe ouverte.
    e.st[0] = 6; e.pk[0] = e.k - 2; e.pd[0] = 1; e.pv[0] = 1;
    var voisin = 0;
    for (var x = 0; x < e.nc; x++) if (e.sd[x] === (e.sd[0] + 7) % 8) voisin = x;
    e.vi[voisin] = 0; e.fk[voisin] = e.k - 6; e.fd[voisin] = 0;
    majCandidats(e, 0, -1, maintenant, 0.016);
    majDalles(e, 0, -1, maintenant);
    majEcran(e, 0, -1, maintenant);
    majFaisceaux(e, 0, maintenant, 1.3);
    G.cand[0].brasG.rotation.set(0, 0, -2.5); G.cand[0].brasD.rotation.set(0, 0, 2.3);
    G.cand[0].saut.position.y = 0.5; G.cand[0].jambeG.rotation.x = -0.7; G.cand[0].jambeD.rotation.x = 0.4;
    var u = D.place(8, e.sd[0]), Rr = D.rayon(8), px = -u[1], pz = u[0];
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(u[0] * (Rr + 5.4) + px * 0.9, 5.2, u[1] * (Rr + 5.4) + pz * 0.9);
    cam.lookAt(u[0] * (Rr - 2.3) - px * 0.3, 2.6, u[1] * (Rr - 2.3) - pz * 0.3);
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < NC; n++) {
      var p = CF[n], a = hasard() * PI * 2, r = 0.5 + hasard() * 5.5;
      p.x = u[0] * (Rr - 3) + Math.cos(a) * r; p.z = u[1] * (Rr - 3) + Math.sin(a) * r; p.y = 0.8 + hasard() * 7;
      p.vx = p.vy = p.vz = 0; p.s = 0; p.r = hasard() * 6; p.vie = 30;
    }
    majConfettis(0.0001);
    decor(maintenant, 0.016);
  };
})();
