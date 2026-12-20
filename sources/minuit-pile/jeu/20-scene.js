/*
 * 20-scene (Minuit Pile) : la scène 3D (Three.js réduit, bloc fete-three).
 * Le cadran d'une horloge géante, en haut d'une tour, la nuit : le cadran éclairé par derrière, son rebord de
 * pierre et ses lanternes, le moyeu de laiton au milieu et ses couronnes dentées ; tout en bas, la ville
 * illuminée, et la lune. Les aiguilles balaient le cadran : basses (laiton, lueur orange au sol) à sauter,
 * hautes (bleues, bande pointillée au sol) à passer en se baissant. Les chats acrobates portent la couleur
 * de leur équipe sur leur maillot ; un chat touché s'envole jusqu'au rebord et regarde la suite assis.
 *
 * Caméra : du côté du départ du joueur (son départ en bas de l'écran), en plongée. Elle montre tout le cadran
 * quand il tient assez grand à l'écran ; sinon (grand cadran sur un téléphone tenu droit), elle suit le joueur.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut. Un angle t de la simulation (TOUR par tour) pointe vers (cos a, 0, sin a),
 * a = t × 2π / TOUR : une forme bâtie le long de +x se tourne de rotation.y = −a.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000, TOUR = O.TOUR, VERS_RAD = PI * 2 / O.TOUR;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  // Écart d'angle (unités de la simulation) ramené entre −TOUR/2 et TOUR/2.
  function ecartAngle(d) { d = d % TOUR; if (d > TOUR / 2) d -= TOUR; else if (d < -TOUR / 2) d += TOUR; return d; }

  // Direction (sur le cadran) de la place de départ s : la caméra de ce joueur est de ce côté.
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
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 520);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x070a1c);
    R.scene.fog = new T3.Fog(new T3.Color(0x161a3a), 34, 185);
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
  // Appareil lent : les ombres au prochain moment calme, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; G.rues.visible = A.qualite > 0; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, ville, lumières, moyeu, aiguilles, chats ------------------------------------------
  var G = S.G = {};
  var RD_MAX = O.rayonCadran(8) * K;
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0x9aa6f0, 0x241a3c, 1.3); sc.add(G.hemi);
    // Lune froide (elle porte les ombres) et lumière chaude des lanternes, de face.
    G.lune = new T3.DirectionalLight(0xc8d4ff, 1.45); G.lune.position.set(-0.45, 1, -0.6); sc.add(G.lune);
    A.soleil(G.lune, RD_MAX + 2.6);
    G.chaud = new T3.DirectionalLight(0xffb36a, 0.55); G.chaud.position.set(0.5, 0.55, 0.8); sc.add(G.chaud);
    G.ciel = A.ciel(0x03041a, 0x262a63, 0x0a0a1e, 330); sc.add(G.ciel);
    G.ville = D.ville(RD_MAX + 2.4); sc.add(G.ville.groupe);
    G.rues = G.ville.rues;
    // Le cadran : un disque dont la face change avec la carte ; le cercle doré de minuit sur son bord.
    G.disque = maille(new T3.CircleGeometry(1, 128).rotateX(-PI / 2), D.faceCadran('cadran'));
    G.disque.receiveShadow = true; sc.add(G.disque);
    G.minuit = maille(new T3.RingGeometry(0.955, 1.0, 128).rotateX(-PI / 2), D.additif(0xffd36a, { opacity: 0 }), 0, 0.012, 0);
    G.minuit.visible = false; sc.add(G.minuit);
    G.plateaux = {}; G.plateau = null; G.separations = {}; G.separation = null;
    G.moyeu = D.moyeu(O.MOYEU * K); sc.add(G.moyeu.g);
    G.aiguilles = []; for (var b = 0; b < O.CAMPS; b++) { var a = D.aiguille(); G.aiguilles.push(a); sc.add(a.g); }
    G.chats = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.chat(); G.chats.push(p); sc.add(p.g); }
    construireParticules();
    construireOndes();
  }

  // Le rebord, la tour et les roues dentées d'une taille de cadran : bâtis une fois, gardés ensuite. La face
  // du cadran : une matière par carte, faite à la première manche sur ce cadran (pendant le compte à rebours).
  function choisirCadran(e) {
    var nom = O.CARTES[e.ca], P = D.cadran(nom), rd = e.RD * K, cle = String(e.RD), neuf = false;
    if (G.plateau) G.plateau.groupe.visible = false;
    if (!G.plateaux[cle]) {
      var pl = D.plateau(rd);
      // Trois grandes roues dentées sous le rebord, qui dépassent un peu : le mécanisme de l'horloge.
      pl.roues = [];
      for (var i = 0; i < 3; i++) {
        var ro = D.engrenage(1.6 + i * 0.35, 14 + i * 3), an = 0.6 + i * 2.1, rr = rd + 1.7;
        ro.position.set(Math.cos(an) * rr, -1.1 - i * 0.25, Math.sin(an) * rr);
        pl.groupe.add(ro); pl.roues.push(ro);
      }
      G.plateaux[cle] = pl; R.scene.add(pl.groupe); neuf = true;
    }
    G.plateau = G.plateaux[cle]; G.plateau.groupe.visible = true;
    // Lanternes à la couleur du cadran.
    G.plateau.boules.material.color.setHex(A.melange(P.lum, 0xffffff, 0.45));
    G.plateau.halos.material.color.setHex(P.lum);
    G.plateau.taches.material.color.setHex(P.lum);
    // Séparation des deux anneaux (cadrans à deux anneaux).
    if (G.separation) G.separation.visible = false;
    G.separation = null;
    if (O.PROGRAMMES[e.ca].r.length > 1) {
      var rm = (O.MOYEU + ((e.RD - O.MOYEU) >> 1)) * K;
      if (!G.separations[cle]) { G.separations[cle] = D.separation(rm, rd); R.scene.add(G.separations[cle]); neuf = true; }
      G.separation = G.separations[cle]; G.separation.visible = true;
    }
    var mat = D.faceCadran(nom);
    if (G.disque.material !== mat) { G.disque.material = mat; neuf = true; }
    G.disque.scale.set(rd, 1, rd);
    G.minuit.scale.set(rd, 1, rd);
    if (neuf) A.prechauffer();
  }

  // --- Particules (étincelles, étoiles) et ondes au sol ------------------------------------------------------
  var NP = 220, P = [];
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
      m.rotation.x = -PI / 2; m.visible = false; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, z, couleur, taille, y) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, y || 0.03, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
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

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 30;                                  // un chat doit faire au moins une quinzaine de pixels de large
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
  // Pixels par mètre au point visé (largeur d'écran).
  function pixelsParMetre(cible, u) {
    var cam = R.camera, px = -u[1], pz = u[0];
    v3.set(cible[0], 0, cible[1]).project(cam); var x0 = v3.x;
    v3.set(cible[0] + px, 0, cible[1] + pz).project(cam);
    return Math.abs(v3.x - x0) * R.l / 2;
  }
  function cadrer(e, u) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = e.RD + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.1 : 0.98;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    // Tout le cadran et le rebord où s'assoient les chats touchés.
    var H = e.RD * K + 1.4, pts = [];
    for (var i = 0; i < 16; i++) { var a = i * PI / 8; pts.push([Math.cos(a) * H, 0, Math.sin(a) * H]); pts.push([Math.cos(a) * H, 1.3, Math.sin(a) * H]); }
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
    if (cadre.suivi) {
      d = d * ppm / PPM_MIN; tz = 0;
      cadre.vu = l / 2 / PPM_MIN;                   // demi-largeur vue (m)
      cadre.vp = h / 2 / (PPM_MIN * Math.sin(elev)); // demi-profondeur vue au sol (m)
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tx, tz;
    if (orbite !== undefined) {
      var dd = d * 0.95, hz = Math.cos(el * 0.9) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
    G.chaud.position.set(-0.85, 0.7, 0.35); G.chaud.intensity = 1.1;   // lanternes de notre côté : le visage du héros est éclairé
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur (un spectateur regarde le moyeu), sans sortir du cadran plus qu'il ne faut.
      var cible = moi >= 0 && e.ac[moi] && e.vi[moi] ? G.chats[moi] : null, fx = 0, fz = 0;
      if (cible) { fx = cible.px; fz = cible.pz; }
      var px = -u[1], pz = u[0], bord = e.RD * K + 1.6;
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
  S.ecranCoureur = function (e, c) { var p = G.chats[c]; return ecran(p.px, p.g.position.y + 2.05, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, là où le chat est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.chats[c];
    if (!p || !p.g.visible) return null;
    return ecran(p.px, p.g.position.y + (p.assis ? 1.75 : 2.3), p.pz);
  };

  // --- Aiguilles ---------------------------------------------------------------------------------------
  // Instant affiché (en ticks) : les positions vont de l'état précédent (k − 1) à l'état (k) ; l'instant
  // affiché est donc k − 1 + alpha.
  var VOL = 14;                                      // durée (ticks) du vol d'un chat touché jusqu'au rebord
  var ANG = [0, 0];                                  // angle affiché de chaque anneau (unités de la simulation)
  function angles(e, prec, alpha) {
    var ok = prec && prec.aA && prec.man === e.man && prec.ph === e.ph;
    for (var r = 0; r < 2; r++) {
      if (!ok) { ANG[r] = e.aA[r]; continue; }
      ANG[r] = prec.aA[r] + ecartAngle(e.aA[r] - prec.aA[r]) * alpha;
    }
  }
  // Instant (ticks après « Partez ! ») de la fin de la manche : celui qu'ont noté les chats encore debout.
  function relFin(e) { var m = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.sv[c] > m) m = e.sv[c]; return m; }
  // Angle de la simulation d'un point.
  function angleDe(x, y) { var a = Math.atan2(y, x) / VERS_RAD; return a < 0 ? a + TOUR : a; }
  // Nombre de ticks avant que l'aiguille b passe sur le point (x, y) (Infinity si l'anneau est arrêté).
  function ticksAvant(e, b, x, y) {
    var r = e.gR[b], v = e.aV[r];
    if (!v) return Infinity;
    var ab = (ANG[r] + e.gA[b]) % TOUR, am = angleDe(x, y), d = v > 0 ? am - ab : ab - am;
    d = ((d % TOUR) + TOUR) % TOUR;
    return d / Math.abs(v);
  }
  var armee = [0, 0, 0, 0, 0, 0, 0, 0];             // son d'approche déjà joué pour ce passage de l'aiguille b
  function majAiguilles(e, moi, maintenant, sons) {
    var rel = e.k - e.t0, vu = e.ph === 1 ? rel : e.ph === 0 ? 0 : relFin(e), monAnneau = -1;
    var jeu = e.ph >= 0 && e.ph <= 3 && e.ph !== O.PH_CHOIX;
    if (sons && moi >= 0 && e.ph === 1 && e.vi[moi]) monAnneau = O.anneauDe(e, e.px[moi], e.py[moi]);
    var rm = e.nr > 1 ? O.MOYEU + ((e.RD - O.MOYEU) >> 1) : e.RD;
    var clign = Math.sin(maintenant * 16) > 0 ? 1 : 0;
    for (var b = 0; b < O.CAMPS; b++) {
      var A_ = G.aiguilles[b];
      if (!jeu || b >= e.ng) { A_.g.visible = false; continue; }
      var r = e.gR[b], la = e.gX[b] <= vu, bientot = e.ph === 1 && !la && e.gX[b] - O.ANNONCE <= rel;
      A_.g.visible = la || bientot;
      if (!A_.g.visible) continue;
      var r0 = r ? rm * K : O.MOYEU * K - 0.06, r1 = r ? e.RD * K : rm * K;
      D.etirer(A_, r0, r1);
      A_.g.rotation.y = -(ANG[r] + e.gA[b]) * VERS_RAD;
      var haute = !!e.gT[b];
      A_.basse.visible = la && !haute; A_.haute.visible = la && haute;
      A_.fantome.visible = bientot;
      if (bientot) {
        // L'aiguille qui arrive : sa place exacte, transparente, à sa hauteur et de sa couleur, qui clignote.
        A_.fantome.position.y = haute ? D.H_HAUTE : D.H_BASSE;
        A_.matF.color.setHex(haute ? D.HAUTE.lueur : D.BASSE.lueur);
        A_.fSol.material.color.setHex(haute ? D.HAUTE.lueur : D.BASSE.lueur);
        A_.fSol.position.y = 0.02 - A_.fantome.position.y;
        A_.matF.opacity = 0.25 + 0.4 * clign; A_.fSol.material.opacity = 0.3 + 0.5 * clign;
      }
      if (!la) continue;
      // Lueur au sol qui bat un peu plus fort quand l'aiguille arrive sur moi.
      var t = monAnneau === r ? ticksAvant(e, b, e.px[moi], e.py[moi]) : Infinity;
      var proche = t < 12 ? 1 - t / 12 : 0;
      if (haute) { A_.tirets.material.opacity = 0.75 + 0.25 * proche; A_.halo.material.opacity = 0.2 + 0.3 * proche; }
      else A_.lueurB.material.opacity = 0.7 + 0.3 * proche;
      // Son d'approche (le mien seulement) : un coup grave pour une basse, un sifflet pour une haute.
      if (t <= 9 && !armee[b]) { armee[b] = 1; if (sons) sons(haute ? 'haute' : 'basse'); }
      else if (t > 14) armee[b] = 0;
    }
  }

  // --- Moyeu, flèches des demi-tours, minuit ------------------------------------------------------------
  var CL = { f: 0, t: 0 };
  S.cloche = function (f) { CL.f = Math.max(CL.f, f || 1); CL.t = 0; };
  function majMoyeu(e, maintenant, dt) {
    var M = G.moyeu, rel = e.k - e.t0;
    M.basse.rotation.y = -ANG[0] * VERS_RAD;
    M.haute.rotation.y = -ANG[0] * VERS_RAD * 1.6;
    // Cloche qui balance après une annonce.
    CL.t += dt; CL.f = Math.max(0, CL.f - dt * 0.7);
    M.cloche.rotation.z = Math.sin(CL.t * 9) * 0.35 * CL.f;
    M.halo.quaternion.copy(R.camera.quaternion);
    M.halo.material.opacity = 0.75 * CL.f;
    // Flèches des demi-tours : elles s'allument l'annonce faite, tournent dans le nouveau sens, puis s'éteignent.
    var rm = e.nr > 1 ? O.MOYEU + ((e.RD - O.MOYEU) >> 1) : e.RD;
    for (var r = 0; r < 2; r++) {
      var ch = M.chevrons[r], vis = false, sens = 1;
      if (e.ph === 1 && r < e.nr) {
        for (var i = 0; i < e.pg.length; i++) {
          var p = e.pg[i];
          if (p[1] !== 3 || p[2] !== r) continue;
          if (rel >= p[0] - O.ANNONCE && rel < p[0]) { vis = true; sens = -e.aS[r]; }
          else if (rel >= p[0] && rel < p[0] + 30) { vis = true; sens = e.aS[r]; }
        }
      }
      ch.visible = vis;
      if (!vis) continue;
      var rmil = r ? (rm + e.RD) / 2 : (O.MOYEU + rm) / 2, s = rmil * K / 0.8;
      ch.scale.set(sens > 0 ? s : -s, s, 1);
      ch.rotation.z = -sens * maintenant * 1.4;
      ch.material.opacity = 0.5 + 0.42 * (Math.sin(maintenant * 14) > 0 ? 1 : 0);
    }
    // Minuit : le bord du cadran s'allume (clignote juste avant, bat ensuite) ; la lune brille plus fort.
    var avant = e.ph === 1 && e.mn < 0 && rel >= e.dur - O.ANNONCE, apres = (e.ph === 1 || e.ph === 2) && e.mn >= 0;
    G.minuit.visible = avant || apres;
    if (avant) G.minuit.material.opacity = Math.sin(maintenant * 16) > 0 ? 0.8 : 0.15;
    else if (apres) G.minuit.material.opacity = 0.55 + 0.3 * Math.sin(maintenant * 7);
    G.ville.lune.children[0].material.opacity = apres ? 0.75 : 0.5;
  }

  // --- Chats ------------------------------------------------------------------------------------------------
  var ACC = { jusqua: 0 };
  S.acclamer = function (s) { ACC.jusqua = Math.max(ACC.jusqua, performance.now() / 1000 + (s || 1.6)); };
  function majChats(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k - 1 + alpha, sansOmbres = A.sansOmbres(), E = D.ECHELLE;
    var acclame = maintenant < ACC.jusqua;
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.chats[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var debout = !!e.vi[c], estMoi = c === moi;
      var x = e.px[c], y = e.py[c], hy = 0;
      var vol = !debout && e.ph >= 1 && e.hk[c] && kk - e.hk[c] < VOL ? borne((kk - e.hk[c]) / VOL, 0, 1) : -1;
      if (vol >= 0) {
        // Touché : il s'envole en tournoyant jusqu'à sa place sur le rebord.
        var f = vol * vol * (3 - 2 * vol);
        x = e.hx[c] + (e.px[c] - e.hx[c]) * f; y = e.hy[c] + (e.py[c] - e.hy[c]) * f;
        hy = 0.2 * f + Math.sin(vol * PI) * 2.4;
      } else if (debout && prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += ((debout ? v : 0) - p.vitesse) * Math.min(1, dt * 10);
      var culbute = debout && e.cu[c] > k, charge = debout && e.ch[c] > k && !culbute;
      var etourdi = debout && !culbute && e.cr[c] > k && k < e.cu[c] + 24 && e.cr[c] === e.cu[c] + O.ETOURDI;
      var g = debout && e.gk[c] ? kk - e.ga[c] : -1, saut = g >= 0 && g < O.GESTE && e.gk[c] === 1, baisse = g >= 0 && g < O.GESTE && e.gk[c] === 2;
      // Il regarde là où il veut aller ; pendant la culbute, il roule dans le sens où on l'a poussé ; assis
      // sur le rebord, il regarde le moyeu.
      var cible = p.cap;
      if (!debout) cible = Math.atan2(-wx, -wz);
      else if (culbute) { if (e.vx[c] || e.vy[c]) cible = Math.atan2(e.vx[c], e.vy[c]); }
      else if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * (culbute ? 30 : charge ? 25 : 12));
      p.dir.rotation.y = p.cap;
      p.assis = !debout && vol < 0;
      var aplati = 0;
      p.pivot.rotation.set(0, 0, 0);
      p.corps.position.y = -0.6;
      p.torse.rotation.set(0, 0, 0); p.tete.rotation.set(0, 0, 0);
      p.phase += dt * (4 + p.vitesse * 3.4);
      var s = Math.sin(p.phase), marche = Math.min(1, p.vitesse / 2.3);
      if (vol >= 0) {
        // En vol : roulé en boule qui tournoie.
        p.pivot.rotation.x = vol * PI * 3;
        p.torse.rotation.x = 0.6; p.brasG.rotation.set(-2.8, 0, -0.6); p.brasD.rotation.set(-2.8, 0, 0.6);
        p.jambeG.rotation.x = -1.4; p.jambeD.rotation.x = -1.2;
      } else if (p.assis) {
        // Assis sur le rebord, les pattes en avant ; il acclame quand un autre chat est touché.
        hy = 0.2 - 0.36;
        p.jambeG.rotation.x = -1.45; p.jambeD.rotation.x = -1.45;
        p.torse.rotation.x = -0.08;
        if (acclame) { var w = Math.sin(maintenant * 11 + c); p.brasG.rotation.set(-2.7 + w * 0.3, 0, -0.35); p.brasD.rotation.set(-2.7 - w * 0.3, 0, 0.35); hy += Math.abs(w) * 0.06; }
        else { var bal = Math.sin(maintenant * 1.6 + c * 1.3); p.brasG.rotation.set(-0.3, 0, -0.25 - bal * 0.05); p.brasD.rotation.set(-0.3, 0, 0.25 + bal * 0.05); p.tete.rotation.z = bal * 0.12; }
      } else if (culbute) {
        // Culbute de dessin animé : un saut, un tour complet en avant, et il retombe sur ses pattes.
        var q = borne(1 - (e.cu[c] - (k + alpha)) / O.CULBUTE, 0, 1);
        p.pivot.rotation.x = q * PI * 2;
        hy = Math.sin(q * PI) * 0.42;
        p.torse.rotation.x = 0.4; p.brasG.rotation.set(-2.6, 0, -0.4); p.brasD.rotation.set(-2.6, 0, 0.4);
        p.jambeG.rotation.x = -1.2; p.jambeD.rotation.x = -1.0;
      } else if (charge) {
        // Coup d'épaule : penché en avant, l'épaule en avant, les bras serrés.
        p.torse.rotation.set(0.6, 0.35, 0);
        p.brasG.rotation.set(0.5, 0, -0.15); p.brasD.rotation.set(-0.9, 0, 0.5);
        p.jambeG.rotation.x = 0.9; p.jambeD.rotation.x = -0.7;
        p.corps.position.y = -0.55;
      } else if (saut) {
        // Saut : bras en l'air, pattes repliées, au plus haut au milieu du geste (quand il est protégé).
        var fs = g / O.GESTE;
        hy = Math.sin(PI * fs) * 0.85;
        p.brasG.rotation.set(-2.5, 0, -0.5); p.brasD.rotation.set(-2.5, 0, 0.5);
        p.jambeG.rotation.x = -0.9 * Math.sin(PI * fs); p.jambeD.rotation.x = 0.6 * Math.sin(PI * fs);
        p.torse.rotation.x = -0.15;
      } else if (baisse) {
        // Baisse : il s'aplatit en boule, les oreilles couchées, le temps que l'aiguille haute passe.
        aplati = Math.min(1, g / 1.5, (O.GESTE - g) / 2);
        p.torse.rotation.x = 0.55 * aplati; p.tete.rotation.x = -0.35 * aplati;
        p.brasG.rotation.set(-0.9 * aplati, 0, -0.3); p.brasD.rotation.set(-0.9 * aplati, 0, 0.3);
        p.jambeG.rotation.x = s * 0.4 * marche; p.jambeD.rotation.x = -s * 0.4 * marche;
      } else {
        p.torse.rotation.set(0.08 + 0.16 * marche, 0, 0);
        p.jambeG.rotation.x = s * 0.85 * marche; p.jambeD.rotation.x = -s * 0.85 * marche;
        p.brasG.rotation.set(-s * 0.8 * marche, 0, -0.1); p.brasD.rotation.set(s * 0.8 * marche, 0, 0.1);
        p.corps.position.y = -0.6 + Math.abs(s) * 0.05 * marche;
      }
      p.dir.scale.set(E * (1 + 0.18 * aplati), E * (1 - 0.42 * aplati), E * (1 + 0.18 * aplati));
      if (etourdi) p.tete.rotation.z = Math.sin(maintenant * 9 + c) * 0.25;
      // Queue qui balance.
      var qb = Math.sin(maintenant * 2.2 + c * 1.7) * 0.25 + (saut ? 0.4 : 0);
      for (var i = 1; i < p.queue.length; i++) p.queue[i].rotation.z = qb * (0.5 + i * 0.25);
      p.g.position.set(wx, hy, wz);
      // Étoiles de la culbute, qui tournent encore un instant après.
      p.etoiles.visible = culbute || etourdi;
      if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 1.98 + (culbute ? 0.1 : 0); }
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - (k + alpha)) / O.CHARGE_DUREE, 0, 1) + 0.15;
      p.anneau.visible = debout && !culbute;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.anneau.position.y = 0.014 - hy;
      p.lueur.visible = debout;
      p.lueur.position.y = 0.012 - hy;
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.45 : 0.3;
      p.ombre.visible = sansOmbres && vol < 0;
      p.ombre.position.y = (p.assis ? 0.206 : 0.006) - hy;
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
    }
  }

  // Boutons : grisés quand le geste n'est pas possible ; éteints quand la règle n'existe pas encore.
  var boutons = null;
  function majBoutons(e, moi) {
    if (!boutons) boutons = { s: document.getElementById('act-sauter'), b: document.getElementById('act-baisser'), c: document.getElementById('act-charger') };
    var k = e.k + 1, ok = moi >= 0 && e.ph === 1;
    function etat(el, eteint, attente) {
      if (!el) return;
      if (el.classList.contains('eteint') !== eteint) el.classList.toggle('eteint', eteint);
      if (el.classList.contains('attente') !== attente) el.classList.toggle('attente', attente);
    }
    var geste = ok && O.peutGeste(e, moi, k);
    etat(boutons.s, false, !geste);
    etat(boutons.b, !(e.fl & O.F_HAUTE), !geste);
    etat(boutons.c, !(e.fl & O.F_CHARGE), !(ok && O.peutCharger(e, moi, k)));
  }

  // --- Cadran de la manche ---------------------------------------------------------------------------------
  var CC = { cle: '' };
  function suivreCadran(e) {
    var cle = e.ca + ':' + e.RD;
    if (cle !== CC.cle) { CC.cle = cle; choisirCadran(e); cadre.cle = ''; cadre.pret = false; armee.fill(0); }
  }
  function decor(e, maintenant, dt) {
    G.ville.maj(maintenant);
    if (G.plateau) {
      G.plateau.crown.rotation.y = maintenant * 0.05;
      G.plateau.roues.forEach(function (ro, i) { ro.rotation.y = maintenant * (i % 2 ? -0.18 : 0.14); });
      var lum = 0.5 + 0.06 * Math.sin(maintenant * 3.1);
      G.plateau.halos.material.opacity = lum;
    }
  }

  // --- Partie ------------------------------------------------------------------------------------------
  var dernierSon = 0;
  function son(nom) { var t = performance.now(); if (t - dernierSon < 120) return; dernierSon = t; F.jouerSon(nom); }
  S.entrer = function (e) { CC.cle = ''; cadre.cle = ''; cadre.pret = false; armee.fill(0); if (e) suivreCadran(e); };
  S.quitter = function () {};
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreCadran(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    angles(e, prec, alpha);
    majChats(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majAiguilles(e, moi, maintenant, son);
    majMoyeu(e, maintenant, dt);
    majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
    majBoutons(e, moi);
  };

  // --- Menus : un cadran vivant derrière les écrans (quatre robots jouent) ---------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 80; k++) demo.s.avancer([]);
    demo.acc = 0; CC.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    suivreCadran(e);
    angles(e, demo.s.prec, alpha);
    majChats(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majAiguilles(e, -1, maintenant, null);
    majMoyeu(e, maintenant, dt);
    majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : au clair de lune, vu à hauteur de chat, le héros saute par-dessus
  // l'aiguille de laiton qui passe en travers ; plus loin, un autre s'aplatit sous l'aiguille bleue, un troisième
  // culbute après un coup d'épaule ; à gauche, le moyeu et sa cloche ; au fond, le rebord, ses lanternes et la lune.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'cadran', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 40; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    CC.cle = ''; suivreCadran(e);
    var deg = function (d) { return Math.round(d / 360 * TOUR); };
    // Deux aiguilles sur l'anneau unique : la basse sous le héros, la haute au-dessus du deuxième chat.
    e.ng = 2; e.nr = 1; e.aA[0] = 0; e.aV[0] = 0;
    e.gR[0] = 0; e.gA[0] = deg(90); e.gT[0] = 0; e.gX[0] = 0;
    e.gR[1] = 0; e.gA[1] = deg(57); e.gT[1] = 1; e.gX[1] = 0;
    var pos = [[0, 4.25], [1.75, 2.75], [3.3, 5.5], [-6.2, -4.3]];
    var dirs = [[-90, 40], [-70, 70], [0, 0], [60, 80]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.cu[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.vx[c] = 0; e.vy[c] = 0; e.gk[c] = 0; e.vi[c] = 1; e.hk[c] = 0;
    }
    e.st[0] = 1 | (0 << 2) | (2 << 4);              // haut-de-forme, fourrure rousse, foulard
    e.st[1] = 2 | (1 << 2);                         // bandeau, fourrure grise
    e.st[2] = 3 | (3 << 2) | (1 << 4);              // nœud, fourrure crème, collier
    e.gk[0] = 1; e.ga[0] = e.k - 5;                 // en plein saut
    e.gk[1] = 2; e.ga[1] = e.k - 5;                 // aplati
    e.cu[2] = e.k + 9; e.vx[2] = 120; e.vy[2] = -120; e.cr[2] = e.cu[2] + O.ETOURDI;
    e.vi[3] = 0;                                    // le quatrième regarde depuis le rebord
    var rb = O.caseRebord(e, e.sd[3]); e.px[3] = rb[0]; e.py[3] = rb[1];
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.chats[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = c === 3 ? 0 : 1.6; p.phase = 1.2 + c * 0.9;
    }
    angles(e, null, 0);
    S.acclamer(30);
    majChats(e, null, 1, -1, maintenant, 0.016);
    majAiguilles(e, -1, maintenant, null);
    majMoyeu(e, maintenant, 0.016);
    S.cloche(0.6);
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(-4.3, 1.75, 4.5);
    cam.lookAt(0.2, 1.28, 3.75);
    cadre.cx = 0; cadre.cz = 0;
    // La lune, au-dessus du rebord, face à nous.
    G.ville.lune.position.set(195, 46, 14); G.ville.lune.lookAt(cam.position);
    // Étoiles de la culbute et poussière dorée autour du héros.
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 40; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.3 + hasard() * 0.9;
      q.x = (n % 2 ? 0 : 3.3) + Math.cos(a) * r * 0.7; q.z = (n % 2 ? 4.25 : 5.5) + Math.sin(a) * r; q.y = 0.2 + hasard() * 1.6;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.6 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xfff3a8 : 0xffb347));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    decor(e, maintenant, 0.016);
    R.scene.fog.near = 50; R.scene.fog.far = 220;
  };
})();
