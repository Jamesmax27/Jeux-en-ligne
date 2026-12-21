/*
 * 20-scene (Grand Prix des Lucioles) : la scène 3D (Three.js réduit, bloc fete-three).
 * Un circuit tracé la nuit dans un jardin, au ras de l'herbe, vu en plongée. Les lucioles éclairent la piste ;
 * les bolides (formes dans 18-decor) portent la couleur de leur équipe, le joueur a l'anneau blanc.
 *
 * Caméra : elle suit le joueur sans jamais tourner (le haut de l'écran reste le haut du jardin), un peu en
 * avance dans le sens où il roule. Son cadrage est calculé pour chaque forme d'écran (cadrer) : une largeur
 * de jardin donnée à la hauteur du joueur, le joueur au milieu, au-dessus de la croix sur un téléphone.
 * Hors d'une course (menus) : une course entre robots, la caméra suit le premier.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas de l'écran) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut. Cap : hd sur 4096 (0 vers la droite, 1024 vers le bas de l'écran).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, fond: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000, TOUR = PI * 2 / 4096;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function ecartAngle(a, b) { var d = b - a; while (d > PI) d -= 2 * PI; while (d < -PI) d += 2 * PI; return d; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(50, 1, 0.5, 260);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x060a18);
    R.scene.fog = new T3.Fog(new T3.Color(0x0a1228), 30, 90);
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
  // Appareil lent : moins de lucioles et d'animations d'abord (qualité 0), puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (R.fond > 0) { R.fond--; return; }          // image ralentie par un chantier ou un envoi : pas l'appareil
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; majNombreLucioles(); }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : lumières, bolides, effets ------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    // La nuit : un ciel bleu (hémisphère), la lune, et une lumière chaude venue des lucioles.
    G.hemi = new T3.HemisphereLight(0xa4b6ff, 0x2a3424, 1.5); sc.add(G.hemi);
    G.lune = new T3.DirectionalLight(0xd8e0ff, 1.15); G.lune.position.set(-0.45, 1, -0.35); sc.add(G.lune);
    G.chaud = new T3.DirectionalLight(0xffd9a0, 0.45); G.chaud.position.set(0.5, 0.7, 0.8); sc.add(G.chaud);
    G.circuits = {}; G.chantiers = {}; G.obstacles = {}; G.circuit = null; G.obs = null;
    G.bolides = []; for (var c = 0; c < O.CAMPS; c++) { var b = D.bolide(); G.bolides.push(b); sc.add(b.g); }
    construireParticules();
    construireOndes();
    construireLucioles();
  }

  // Circuit et obstacles : bâtis une fois, gardés ensuite. Un circuit se bâtit par un chantier (F.decor.chantier)
  // qui peut avancer par petits morceaux entre deux images : à l'entrée dans une partie, seul le circuit de la
  // première manche est bâti d'un coup ; ceux des manches suivantes le sont pendant la préparation et l'entracte,
  // jamais pendant une course (file, travailler) ; un circuit encore inachevé quand sa manche commence est fini
  // sur-le-champ.
  function batir(ca, limite) {
    if (G.circuits[ca]) return true;
    var ch = G.chantiers[ca] || (G.chantiers[ca] = D.chantier(ca));
    R.fond = 2;
    if (!ch.avancer(limite)) return false;
    delete G.chantiers[ca];
    var c = G.circuits[ca] = ch.resultat; c.groupe.visible = false; R.scene.add(c.groupe);
    return true;
  }
  function circuit(ca) { batir(ca, Infinity); return G.circuits[ca]; }
  var file = [], aEnvoyer = [];                   // circuits à bâtir en arrière-plan, puis à envoyer : [ca, om]
  function travailler(ms) {
    if (!file.length || !batir(file[0][0], performance.now() + ms)) return;
    obstacles(file[0][0], file[0][1]);
    aEnvoyer.push(file.shift());                  // l'envoi, à l'image suivante
  }
  // Premier envoi d'un circuit bâti en arrière-plan à la carte graphique (formes, programmes de dessin), dans
  // une image à part, hors course : toute la scène est dessinée dans un seul pixel, ce circuit et ses obstacles
  // montrés le temps de ce dessin. Sinon, ce travail tomberait sur la première image de sa manche.
  var envoyes = {};
  function envoyer(ca, om) {
    var c = G.circuits[ca], o = G.obstacles[ca * 32 + om], r = R.renderer, gs = [], vus = [], tous = [];
    if (!c || !r || (envoyes[ca] && (!o || o.envoye))) return;
    gs.push(c.groupe); if (o) gs.push(o.groupe);
    R.fond = 2;
    gs.forEach(function (g) { vus.push(g.visible); g.visible = true; g.traverse(function (x) { tous.push([x, x.frustumCulled]); x.frustumCulled = false; }); });
    r.setScissorTest(true); r.setScissor(0, 0, 1, 1);
    try { r.render(R.scene, R.camera); } catch (er) { /* tant pis : envoyé au premier dessin */ }
    r.setScissorTest(false);
    gs.forEach(function (g, i) { g.visible = vus[i]; });
    tous.forEach(function (x) { x[0].frustumCulled = x[1]; });
    envoyes[ca] = true; if (o) o.envoye = true;
  }
  // Travail de fond d'une image hors course : un envoi, ou quelques millisecondes de chantier.
  function arrierePlan(ms) {
    if (aEnvoyer.length) { var x = aEnvoyer.shift(); envoyer(x[0], x[1]); }
    else if (file.length) travailler(ms);
  }
  // Met les entrées nouveaux en tête de liste (file ou aEnvoyer), sans doublon.
  function devant(liste, nouveaux) {
    var reste = liste.filter(function (x) { return !nouveaux.some(function (y) { return y[0] === x[0] && y[1] === x[1]; }); });
    liste.length = 0;
    Array.prototype.push.apply(liste, nouveaux.concat(reste));
  }
  function obstacles(ca, om) {
    var cle = ca * 32 + om;
    if (!G.obstacles[cle]) { G.obstacles[cle] = D.obstacles(O.piste(ca, om)); G.obstacles[cle].groupe.visible = false; R.scene.add(G.obstacles[cle].groupe); }
    return G.obstacles[cle];
  }
  function choisir(ca, om) {
    var c = circuit(ca), o = obstacles(ca, om);
    envoyes[ca] = true; o.envoye = true;          // dessinés dès cette image
    if (G.circuit && G.circuit !== c) G.circuit.groupe.visible = false;
    if (G.obs && G.obs !== o) G.obs.groupe.visible = false;
    G.circuit = c; G.obs = o; c.groupe.visible = true; o.groupe.visible = true;
  }

  // --- Particules (étincelles, gouttelettes) et ondes au sol ---------------------------------------------
  var NP = 260, Pa = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.07, 0), D.additif(0xffffff, { opacity: 1 }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { Pa.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = Pa[i]; prochaine = (prochaine + 1) % NP;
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
      var p = Pa[i];
      if (p.vie <= 0) continue;
      actif = true;
      p.vie -= dt;
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.04) { p.y = 0.04; p.vy = -p.vy * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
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
      var m = maille(geo, D.additif(0xffffff, { opacity: 0 }), 0, 0.08, 0);
      m.rotation.x = -PI / 2; m.visible = false; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, z, couleur, taille) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, 0.08, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  function majOndes(dt) {
    for (var i = 0; i < NO; i++) {
      var r = ONDES[i];
      if (!r.m.visible) continue;
      r.t += dt;
      var f = r.t / 0.55;
      if (f >= 1) { r.m.visible = false; continue; }
      r.m.scale.setScalar((0.4 + f * 1.8) * r.max);
      r.m.material.opacity = 0.9 * (1 - f);
    }
  }

  // --- Lucioles qui volent au-dessus du jardin (points lumineux autour de la caméra) -----------------------
  var NL = 300, LU = { n: 0, pos: null, col: null, base: [] };
  function construireLucioles() {
    var geo = new T3.BufferGeometry(), pos = new Float32Array(NL * 3), col = new Float32Array(NL * 3);
    for (var i = 0; i < NL; i++) LU.base.push({ x: (F.hash(i * 3 + 1) - 0.5) * 60, z: (F.hash(i * 5 + 2) - 0.5) * 60, y: 0.6 + F.hash(i * 7 + 3) * 5,
      w: 1.5 + F.hash(i * 11) * 3, ph: F.hash(i * 13) * 6.28, jaune: F.hash(i * 17) });
    geo.setAttribute('position', new T3.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T3.BufferAttribute(col, 3));
    LU.pos = pos; LU.col = col; LU.geo = geo;
    G.lucioles = new T3.Points(geo, new T3.PointsMaterial({ size: 0.55, map: A.halo(), vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, sizeAttenuation: true }));
    G.lucioles.frustumCulled = false;
    R.scene.add(G.lucioles);
    majNombreLucioles();
  }
  function majNombreLucioles() { LU.n = [70, 170, 300][A.qualite] || 70; if (LU.geo) LU.geo.setDrawRange(0, LU.n); }
  function majLucioles(t, cx, cz) {
    for (var i = 0; i < LU.n; i++) {
      var b = LU.base[i], x = b.x + Math.sin(t * 0.3 + b.ph) * 2, z = b.z + Math.cos(t * 0.23 + b.ph * 1.3) * 2;
      x = cx + ((x - cx) % 60 + 90) % 60 - 30; z = cz + ((z - cz) % 60 + 90) % 60 - 30;
      LU.pos[i * 3] = x; LU.pos[i * 3 + 1] = b.y + Math.sin(t * 0.8 + b.ph) * 0.4; LU.pos[i * 3 + 2] = z;
      var a = 0.35 + 0.65 * Math.max(0, Math.sin(t * b.w + b.ph));
      LU.col[i * 3] = a * (0.85 + 0.15 * b.jaune); LU.col[i * 3 + 1] = a; LU.col[i * 3 + 2] = a * (0.35 + 0.3 * b.jaune);
    }
    LU.geo.attributes.position.needsUpdate = true; LU.geo.attributes.color.needsUpdate = true;
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  // Réglages selon la forme de l'écran : champ (fov), plongée (el), hauteur du point suivi à l'écran (yP, de
  // 0 en haut à 1 en bas), demi-largeur de jardin à montrer à sa hauteur (W, m) dans bx (de −1 à 1).
  var cadre = { cle: '', dc: 25, el: 1, lead: 5, pret: false, x: 0, z: 0, ax: 0, az: 0, ppm: 0, haut: 10, bas: 6 };
  function profil() {
    var l = R.l, h = R.h, tactile = document.body.classList.contains('tactile');
    if (l < h * 0.9) return { fov: 52, el: 58 * PI / 180, yP: 0.5, W: 8.4, bx: 1 - 2 * 10 / l };
    if (tactile) return { fov: 46, el: (h <= 520 ? 48 : 52) * PI / 180, yP: 0.52, W: h <= 520 ? 12.5 : 13.5, bx: 0.94 };
    return { fov: 42, el: 52 * PI / 180, yP: 0.52, W: 15, bx: 0.94 };
  }
  function poser(dc, lead, el) {
    var cam = R.camera;
    cam.position.set(0, Math.sin(el) * dc, -lead + Math.cos(el) * dc);
    cam.lookAt(0, 0, -lead);
    cam.updateMatrixWorld();
  }
  function yEcran(x, y, z) { v3.set(x, y, z).project(R.camera); return (1 - v3.y) / 2; }
  function xEcran(x, y, z) { v3.set(x, y, z).project(R.camera); return v3.x; }
  function cadrer() {
    var cle = R.l + ':' + R.h + ':' + (document.body.classList.contains('tactile') ? 1 : 0);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var p = profil(), cam = R.camera;
    cam.fov = p.fov; cam.aspect = R.l / R.h; cam.updateProjectionMatrix();
    function placer(dc) {
      var lo = -dc, hi = dc;
      for (var i = 0; i < 32; i++) { var mi = (lo + hi) / 2; poser(dc, mi, p.el); if (yEcran(0, 0, 0) < p.yP) lo = mi; else hi = mi; }
      poser(dc, hi, p.el);
      return hi;
    }
    var lo = 3, hi = 160;
    for (var it = 0; it < 32; it++) {
      var mi = (lo + hi) / 2;
      placer(mi);
      if (xEcran(p.W, 0, 0) <= p.bx) hi = mi; else lo = mi;
    }
    cadre.dc = hi; cadre.el = p.el; cadre.lead = placer(hi);
    // Mesures : pixels par mètre au point suivi, mètres de jardin visibles au-dessus et au-dessous de lui.
    cadre.ppm = (xEcran(1, 0, 0) - xEcran(0, 0, 0)) * R.l / 2;
    var a = 0, b = 200, m;
    for (it = 0; it < 30; it++) { m = (a + b) / 2; if (yEcran(0, 0, -m) >= 0.12) a = m; else b = m; }
    cadre.haut = a;
    var basEcran = document.body.classList.contains('tactile') && R.l < R.h * 0.9 ? 0.74 : 0.9;
    a = 0; b = 200;
    for (it = 0; it < 30; it++) { m = (a + b) / 2; if (yEcran(0, 0, m) <= basEcran) a = m; else b = m; }
    cadre.bas = a;
    cadre.W = p.W;
    R.scene.fog.near = cadre.dc * 0.95; R.scene.fog.far = cadre.dc + 60;
  }
  S.mesures = function () { cadrer(); return { dc: +cadre.dc.toFixed(2), ppm: +cadre.ppm.toFixed(1), haut: +cadre.haut.toFixed(1), bas: +cadre.bas.toFixed(1), W: cadre.W }; };
  var secousse = { f: 0 };
  // Le point suivi (x, z) et sa vitesse (m/s) : la caméra prend un peu d'avance dans le sens de la course.
  function placerCamera(x, z, vx, vz, dt, saut) {
    cadrer();
    var avX = borne(vx * 0.5, -cadre.W * 0.42, cadre.W * 0.42), avZ = borne(vz * 0.5, -cadre.haut * 0.3, cadre.bas * 0.45);
    if (!cadre.pret || saut) { cadre.x = x; cadre.z = z; cadre.ax = avX; cadre.az = avZ; cadre.pret = true; }
    var f = Math.min(1, (dt || 0.016) * 2.2);
    cadre.ax += (avX - cadre.ax) * f; cadre.az += (avZ - cadre.az) * f;
    var ex = x - cadre.x, ez = z - cadre.z;
    if (ex * ex + ez * ez > 400) { cadre.x = x; cadre.z = z; }
    else { var g = Math.min(1, (dt || 0.016) * 10); cadre.x += ex * g; cadre.z += ez * g; }
    var qx = cadre.x + cadre.ax, qz = cadre.z + cadre.az;
    var cam = R.camera, el = cadre.el, dc = cadre.dc, z0 = qz - cadre.lead;
    cam.position.set(qx, Math.sin(el) * dc, z0 + Math.cos(el) * dc);
    cam.lookAt(qx, 0, z0);
    if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranBolide = function (e, c) { var b = G.bolides[c]; return b && b.g.visible ? ecran(b.px, 1.7, b.pz) : null; };
  // Étiquette du pseudo (52-noms) : au-dessus du pilote ; effacée sous la bande des places.
  S.positionEcran = function (e, c) {
    var b = G.bolides[c];
    if (!b || !b.g.visible) return null;
    var q = ecran(b.px, 2.0, b.pz);
    if (q && q.y < hautLibre()) return null;
    // Bolide caché sous le conseil (en bas à gauche sur un ordinateur) : pas d'étiquette posée sur le conseil.
    if (q && coachR && q.x > coachR.left - 40 && q.x < coachR.right + 40 && q.y > coachR.top - 12 && q.y < coachR.bottom + 40) return null;
    return q;
  };
  // Haut de l'écran où une étiquette se lit : sous la barre du haut, et sous le conseil quand il est en haut.
  var coachVu = -1, coachBas = 0, coachR = null;
  function hautLibre() {
    var h = R.h <= 520 ? 44 : 100, M = F.jeu && F.jeu.M;
    if (!M || !M.coachJusqua) { coachR = null; return h; }
    if (M.coachJusqua !== coachVu) {
      coachVu = M.coachJusqua;
      var el = document.getElementById('coach'), r = el ? el.getBoundingClientRect() : null;
      coachR = r && r.height ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null;
      coachBas = r && r.height && r.top < R.h * 0.3 ? r.bottom + 4 : 0;
    }
    return Math.max(h, coachBas);
  }

  // --- Bolides ------------------------------------------------------------------------------------------
  function majBolides(e, prec, alpha, moi, t, dt) {
    var k = e.k, kd = k - 1 + alpha, vmax = O.VMAX;
    var interp = prec && prec.px && prec.man === e.man && prec.ca === e.ca;
    for (var c = 0; c < O.CAMPS; c++) {
      var b = G.bolides[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      if (!vis) { b.g.visible = false; continue; }
      D.habiller(b, F.couleur(e, c), e.st[c]);
      var x = e.px[c], y = e.py[c], hd = e.hd[c];
      if (interp) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 2500 && Math.abs(y - y0) < 2500) {
          x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha;
          var dh = ((hd - prec.hd[c] + 2048) % 4096 + 4096) % 4096 - 2048;
          hd = prec.hd[c] + dh * alpha;
        }
      }
      var wx = x * K, wz = y * K, cap = hd * TOUR;
      var dx = wx - b.px, dz = wz - b.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3 || !b.g.visible) { dist = 0; b.cap = cap; b.virage = 0; }
      b.px = wx; b.pz = wz;
      b.g.visible = true;
      var v = Math.sqrt(e.vx[c] * e.vx[c] + e.vy[c] * e.vy[c]);
      b.vitesse = v;
      // Virage : le bolide penche vers l'extérieur, un peu.
      var dCap = ecartAngle(b.cap, cap);
      b.virage += ((dt > 0 ? dCap / dt : 0) - b.virage) * Math.min(1, dt * 8);
      b.cap = cap;
      var culbute = e.cu[c] > k, arrive = e.ar[c] > 0, turbo = e.tb[c] > k && !arrive && !culbute;
      b.dir.rotation.set(0, -cap, 0);
      var hy = 0, flip = 0;
      if (culbute) {
        // Culbute de dessin animé : un bond, un tour complet en avant, et il retombe sur ses roues.
        var q = borne(1 - (e.cu[c] - kd) / O.CULBUTE, 0, 1);
        flip = -q * PI * 2; hy = Math.sin(q * PI) * 1.1;
      }
      var bosse = e.br[c] && !culbute ? Math.abs(Math.sin(t * 34 + c)) * 0.07 : 0;
      var glisse = e.fl[c] && !culbute ? Math.sin(t * 13 + c) * 0.12 : 0;
      b.caisse.position.y = 0.3 + hy + bosse;
      b.caisse.rotation.set(borne(-b.virage * 0.07, -0.22, 0.22) + glisse * 0.5, glisse, flip, 'YXZ');
      b.pilote.rotation.z = turbo ? -0.15 : 0;
      // Étoiles de la culbute, traînée du turbo, faisceau des phares.
      b.etoiles.visible = culbute;
      if (culbute) { b.etoiles.rotation.y += dt * 7; b.etoiles.position.y = 1.55 + hy; }
      b.turbo.visible = turbo;
      if (turbo) { b.turbo.material.opacity = 0.5 + 0.3 * Math.sin(t * 30 + c); b.turbo.scale.set(1 + 0.25 * Math.sin(t * 23 + c), 1, 1); }
      b.faisceau.material.opacity = culbute ? 0 : 0.18 + 0.2 * Math.min(1, v / vmax);
      var estMoi = c === moi;
      b.anneau.visible = !culbute;
      b.anneau.scale.setScalar(estMoi ? 1.05 + 0.07 * Math.sin(t * 5) : 0.86);
      b.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      b.anneau.material.opacity = estMoi ? 0.95 : arrive ? 0.3 : 0.6;
      b.lueur.material.opacity = estMoi ? 0.55 : 0.32;
      b.ombre.scale.set(1.15 / (1 + hy * 0.4), 0.85 / (1 + hy * 0.4), 1);
      b.ombre.material.opacity = 0.5 / (1 + hy);
      b.g.position.set(wx, 0, wz);
      // Effets : étincelles dorées du turbo, gouttelettes dans une flaque, copeaux sur une brindille.
      if (turbo && Math.random() < dt * 28) emettre(wx - Math.cos(cap) * 0.8, 0.25, wz - Math.sin(cap) * 0.8, 0xffc21f, 1, 0.6, 0.35, 3);
      if (e.fl[c] && v > 60 && Math.random() < dt * 22) emettre(wx, 0.15, wz, 0x9fdcff, 1, 1.1, 0.4, 8);
      if (e.br[c] && v > 60 && Math.random() < dt * 16) emettre(wx, 0.2, wz, 0xc89a68, 1, 0.9, 0.35, 8);
    }
  }

  // --- Rail de la course (à droite de l'écran) : un point par bolide, du départ (en bas) à l'arrivée (en haut) --
  var RAIL = { el: null, points: [] };
  function majRail(e, moi) {
    var z = RAIL.el || (RAIL.el = document.getElementById('rail'));
    if (!z) return;
    var Pst = O.piste(e.ca, e.om), tot = O.TOURS * Pst.L;
    for (var c = 0; c < O.CAMPS; c++) {
      var pt = RAIL.points[c];
      if (!pt) { pt = RAIL.points[c] = F.creer('b', 'rail-pt'); pt.f = -1; pt.cle = ''; z.appendChild(pt); }
      var vis = c < e.nc && !!e.ac[c];
      if (!vis) { if (pt.style.display !== 'none') pt.style.display = 'none'; continue; }
      if (pt.style.display === 'none') pt.style.display = '';
      var f = e.ar[c] ? 1 : borne(e.pr[c] / tot, 0, 1);
      if (Math.abs(f - pt.f) > 0.002) { pt.f = f; pt.style.top = ((1 - f) * 100).toFixed(2) + '%'; }
      var cle = F.couleur(e, c) + '|' + (c === moi);
      if (pt.cle !== cle) { pt.cle = cle; pt.style.background = F.css(F.couleur(e, c)); pt.className = 'rail-pt' + (c === moi ? ' moi' : ''); }
    }
  }

  // --- Suivi de la caméra : le joueur, sinon le premier bolide en course ---------------------------------------
  function suivi(e, moi) {
    var c = -1, best = -1e12;
    if (moi >= 0 && moi < e.nc && e.ac[moi]) c = moi;
    else for (var i = 0; i < e.nc; i++) if (e.ac[i] && e.pr[i] + (e.ar[i] ? 1e9 - e.ar[i] * 1000 : 0) > best) { best = e.pr[i] + (e.ar[i] ? 1e9 - e.ar[i] * 1000 : 0); c = i; }
    if (c < 0) return null;
    var b = G.bolides[c];
    return { x: b.px, z: b.pz, vx: e.vx[c] * 20 * K, vz: e.vy[c] * 20 * K };
  }

  var PS = { cle: -1, repos: 0 };
  function suivrePiste(e) {
    var cle = e.ca * 32 + e.om;
    if (cle !== PS.cle) { PS.cle = cle; choisir(e.ca, e.om); cadre.pret = false; }
  }
  function relDe(e, kd) { return kd - (e.ph === 0 ? e.tf : e.t0); }
  function animer(e, kd, t, dt) {
    if (G.circuit) G.circuit.maj({ t: t, el: cadre.el, qualite: A.qualite });
    if (G.obs) G.obs.maj({ rel: e.ph === 1 ? relDe(e, kd) : -100, t: t, dt: dt });
    majParticules(dt); majOndes(dt);
    majLucioles(t, R.camera.position.x, cadre.z || 0);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) {
    PS.cle = -1; cadre.cle = ''; cadre.pret = false;
    if (e) {
      // Le circuit de la première manche maintenant ; les autres de la partie, peu à peu hors des courses
      // (rien pendant la première demi-seconde : la première image du jeu a déjà fort à faire).
      suivrePiste(e);
      var aBatir = [], aEnv = [];
      (e.mc || []).forEach(function (ca) {
        var o = G.obstacles[ca * 32 + e.om];
        if (!G.circuits[ca] || !o) aBatir.push([ca, e.om]);
        else if (!envoyes[ca] || !o.envoye) aEnv.push([ca, e.om]);
      });
      // Ils passent devant ceux d'une partie quittée avant la fin, gardés derrière pour plus tard.
      devant(file, aBatir); devant(aEnvoyer, aEnv);
      PS.repos = performance.now() + 500;
      A.prechauffer();
    }
  };
  S.quitter = function () {};
  S.dessiner = function (e, prec, alpha, M, dt) {
    var t = performance.now() / 1000, moi = M ? M.moi : -1, kd = e.k - 1 + alpha;
    if (e.ph !== 1 && performance.now() > PS.repos) arrierePlan(6);
    suivrePiste(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majBolides(e, prec, alpha, moi, t, dt);
    var s = suivi(e, moi);
    if (s) placerCamera(s.x, s.z, e.ph === 1 ? s.vx : 0, e.ph === 1 ? s.vz : 0, dt, false);
    animer(e, kd, t, dt);
    majRail(e, moi);
  };

  // Effets demandés par 30-regles (coordonnées de la simulation pour onde).
  S.etincelles = function (e, c, couleur, n, force, duree, h, gravite) {
    var b = G.bolides[c]; if (!b) return;
    emettre(b.px, h === undefined ? 0.5 : h + 0.3, b.pz, couleur, n, force, duree, gravite);
  };
  S.onde = function (px, py, couleur, taille) { onde(px * K, py * K, couleur, taille); };
  S.plouf = function (e, i) {
    var g = O.piste(e.ca, e.om).gouttes[i]; if (!g) return;
    emettre(g.x * K, 0.3, g.y * K, 0xbfeaff, 16, 2.0, 0.55, 9);
    onde(g.x * K, g.y * K, 0x9fdcff, 1.4);
  };
  S.tampon = function (e, a, b, force) {
    var A1 = G.bolides[a], B1 = G.bolides[b]; if (!A1 || !B1) return;
    var x = (A1.px + B1.px) / 2, z = (A1.pz + B1.pz) / 2;
    emettre(x, 0.5, z, force > 260 ? 0xfff3a8 : 0xffffff, force > 260 ? 10 : 6, 1.2, 0.35, 6);
    onde(x, z, 0xfff3a8, force > 260 ? 0.9 : 0.6);
  };

  // --- Menus : une course entre robots derrière les écrans -------------------------------------------------
  // Le circuit de la démo suivante se bâtit peu à peu pendant la démo en cours ; s'il n'est pas prêt quand elle
  // finit, elle reste figée sur son arrivée (quelques images) en attendant. Seule la toute première démo (au
  // chargement de la page) bâtit son circuit d'un coup.
  var demo = { s: null, acc: 0, graine: 7 };
  function graineSuivante() { return (Math.imul(demo.graine, 1103515245) + 12345) >>> 0; }
  function circuitDemo(g) { return g % O.CARTES.length; }
  function nouvelleDemo() {
    var g = graineSuivante();
    if (G.circuit && !batir(circuitDemo(g), performance.now() + 6)) return false;
    demo.graine = g;
    var carte = O.CARTES[circuitDemo(g)];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 60; k++) demo.s.avancer([]);
    demo.acc = 0; PS.cle = -1; cadre.pret = false;
    return true;
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    var finie = !demo.s || demo.s.etat.ph >= 2 || (demo.s.etat.pa && demo.s.etat.k > demo.s.etat.pa + 60);
    if (finie && !nouvelleDemo()) { if (demo.s) dessinerDemo(0, dt); return; }
    var cs = circuitDemo(graineSuivante());
    if (file.length || aEnvoyer.length) arrierePlan(4);           // circuits d'une partie quittée avant la fin
    else if (!G.circuits[cs]) batir(cs, performance.now() + 4);
    else if (!envoyes[cs]) envoyer(cs, -1);
    dessinerDemo(dt, dt);
  };
  // avance : temps de simulation à jouer (0 : démo figée, la scène reste animée).
  function dessinerDemo(avance, dt) {
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(avance, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, t = performance.now() / 1000, alpha = demo.acc / tickS, kd = e.k - 1 + alpha;
    suivrePiste(e);
    majBolides(e, demo.s.prec, alpha, -1, t, dt);
    var s = suivi(e, -1);
    if (s) placerCamera(s.x, s.z, s.vx, s.vz, dt, false);
    animer(e, kd, t, dt);
  }

  // --- Affiche (window.JEL_AFFICHE) --------------------------------------------------------------------------
  // Une course entre robots rejouée jusqu'au meilleur moment : un bolide au premier plan, d'autres juste devant
  // lui, dans la lumière des lucioles ; caméra basse derrière lui, le ciel de nuit et la lune au fond.
  var AFFICHE = S.AFFICHE = { graine: 20261220, carte: 'champignons' };
  function simAffiche() {
    return new TR.Simulation(SIM, AFFICHE.graine, { mode: 'chacun8', carte: AFFICHE.carte, camps: 8, ctl: [3, 2, 3, 2, 3, 2, 3, 2] });
  }
  function fondAffiche() {
    if (G.fond) return;
    var g = new T3.Group();
    g.add(A.ciel(0x0a1030, 0x2a3a78, 0x101830, 200));
    var lune = maille(new T3.SphereGeometry(7, 32, 20), new T3.MeshBasicMaterial({ color: 0xfff4d8, fog: false }), 0, 0, 0);
    var halo = maille(new T3.PlaneGeometry(60, 60), D.additif(0xbfd0ff, { opacity: 0.55, map: A.halo(), fog: false }), 0, 0, -2);
    var lg = new T3.Group(); lg.add(halo); lg.add(lune); g.add(lg); G.luneAffiche = lg;
    R.scene.add(g); G.fond = g;
  }
  S.affiche = function () {
    S.modeAffiche = true;
    var s = simAffiche(), e = s.etat, Pst = null, best = { sc: -1, k: 0, c: 0 }, k, c, o;
    for (k = 0; k < 2400; k++) {
      s.avancer([]); e = s.etat;
      if (e.ph !== 1) { if (e.ph > 1) break; continue; }
      if (e.pa) break;
      if (e.k - e.t0 < 120) continue;
      Pst = Pst || O.piste(e.ca, e.om);
      for (c = 0; c < e.nc; c++) {
        if (!O.enCourse(e, c) || e.cu[c] > e.k) continue;
        var hx = Math.cos(e.hd[c] * TOUR), hz = Math.sin(e.hd[c] * TOUR), n = 0, cache = false;
        for (o = 0; o < e.nc; o++) {
          if (o === c) continue;
          var dx = (e.px[o] - e.px[c]) * K, dz = (e.py[o] - e.py[c]) * K, av = dx * hx + dz * hz, la = Math.abs(-dx * hz + dz * hx);
          if (av > -1.5 && av < 3 && la < 1.3) cache = true;
          if (av > 2.5 && av < 11 && la < 4) n++;
        }
        if (cache) continue;
        var sc2 = n + (e.tb[c] > e.k ? 0.8 : 0) + (Math.abs(e.dl[c]) < 1200 ? 0.5 : 0);
        if (sc2 > best.sc) best = { sc: sc2, k: e.k, c: c };
      }
    }
    s = simAffiche();
    while (s.etat.k < best.k) s.avancer([]);
    e = s.etat;
    var t = 3.2;
    suivrePiste(e);
    fondAffiche();
    majBolides(e, null, 1, best.c, t, 0.016);
    for (var i = 0; i < 3; i++) majBolides(e, null, 1, best.c, t, 0.016);
    var h = G.bolides[best.c], cam = R.camera, cap = e.hd[best.c] * TOUR, hx2 = Math.cos(cap), hz2 = Math.sin(cap);
    var V = AFFICHE.vue || [50, 3.4, 6.2, 1.1, 9, 0.2];
    cadrer();
    cam.fov = V[0]; cam.aspect = R.l / R.h; cam.updateProjectionMatrix();
    cam.position.set(h.px - hx2 * V[2] - hz2 * V[3], V[1], h.pz - hz2 * V[2] + hx2 * V[3]);
    cam.lookAt(h.px + hx2 * V[4], V[5], h.pz + hz2 * V[4]);
    cam.updateMatrixWorld();
    G.luneAffiche.position.set(h.px + hx2 * 150 - hz2 * 30, 48, h.pz + hz2 * 150 + hx2 * 30);
    G.luneAffiche.lookAt(cam.position);
    G.fond.position.set(cam.position.x, 0, cam.position.z);
    R.scene.fog.near = 16; R.scene.fog.far = 95;
    G.hemi.intensity = 2.1; G.lune.intensity = 1.5; G.chaud.intensity = 0.8;
    animer(e, e.k, t, 0.016);
    majLucioles(t, h.px + hx2 * 8, h.pz + hz2 * 8);
    S.afficheInfo = best;
  };
})();
