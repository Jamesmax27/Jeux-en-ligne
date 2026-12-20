/*
 * 20-scene (Alerte Virus) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une salle de serveurs, la nuit : un plancher de dalles aux joints lumineux qui flotte au-dessus d'un puits,
 * des meubles (baies, colonnes de refroidissement, pupitres…), et tout autour, en contrebas, des rangées de baies
 * qui clignotent (formes dans 18-decor, outils dans 15-atelier). Les programmes portent la couleur de leur
 * équipe ; l'infecté grésille, sa jauge se vide au-dessus de sa tête. À chaque purge, l'anneau extérieur du
 * plancher clignote en rouge puis tombe dans le puits.
 *
 * Caméra : du côté du départ du joueur (son départ est en bas de l'écran), en plongée. Elle montre toute la
 * salle quand elle tient assez grand à l'écran, et se rapproche en douceur quand la salle rétrécit ; sinon
 * (grande salle sur un téléphone tenu droit), elle suit le joueur, et une flèche au bord de l'écran montre
 * l'infecté quand il est hors de vue.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();
  var hash = F.hash;

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }

  // Direction (sur le plancher) de la place de départ s : la caméra de ce joueur est de ce côté.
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
    R.scene.background = new T3.Color(0x04050b);
    R.scene.fog = new T3.Fog(new T3.Color(0x070a18), 30, 150);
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
    cadre.cle = ''; cadre.saut = true;
  };
  // Appareil lent : les animations du décor d'abord, les ombres au prochain moment calme, puis la finesse.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : lumières, grande salle --------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0x7d8cff, 0x0b0d18, 1.35); sc.add(G.hemi);
    // Lumière froide du plafond (elle porte les ombres) et contre-jour bleu-vert des baies.
    G.plafond = new T3.DirectionalLight(0xd4ddff, 1.55); G.plafond.position.set(0.35, 1, 0.5); sc.add(G.plafond);
    A.soleil(G.plafond, 11.5);
    G.accent = new T3.DirectionalLight(0x2ef2ff, 0.55); G.accent.position.set(-0.6, 0.4, -0.7); sc.add(G.accent);
    G.ciel = A.ciel(0x05060f, 0x0b1026, 0x020308, 330); sc.add(G.ciel);
    G.hall = D.hall(10.4); sc.add(G.hall.groupe);
    G.salles = {}; G.salle = null;
    G.progs = []; G.curseurs = [];
    for (var c = 0; c < O.CAMPS; c++) {
      var p = D.programme(); G.progs.push(p); sc.add(p.g);
      var q = D.curseur(); G.curseurs.push(q); sc.add(q.g);
    }
    G.pieges = [];
    for (var i = 0; i < O.PIEGE_MAX; i++) { var t = D.piege(); G.pieges.push(t); sc.add(t.m); }
    G.bord = D.bord(); sc.add(G.bord.g);
    construireParticules();
    construireOndes();
  }

  // La salle (plancher, meubles) d'une carte et d'une taille : bâtie une fois, gardée ensuite.
  function choisirSalle(e) {
    var nom = O.CARTES[e.ca], cle = e.ca + ':' + e.HT0;
    if (G.salle) G.salle.groupe.visible = false;
    if (!G.salles[cle]) { G.salles[cle] = D.salle(e, nom); R.scene.add(G.salles[cle].groupe); A.prechauffer(); }
    G.salle = G.salles[cle]; G.salle.groupe.visible = true;
    G.bord.mat.color.setHex(G.salle.P[0]); G.bord.halo.color.setHex(G.salle.P[0]);
  }

  // --- Particules (pixels) et ondes au sol ----------------------------------------------------------------
  var NP = 260, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.BoxGeometry(0.085, 0.085, 0.085), new T3.MeshBasicMaterial({ color: 0xffffff }), NP);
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
      G.part.setColorAt(i, coul.setHex(Array.isArray(couleur) ? couleur[k % couleur.length] : couleur));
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
      if (p.y < 0.04 && Math.abs(p.x) < sol && Math.abs(p.z) < sol) { p.y = 0.04; p.vy = -p.vy * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.4)) : 0;
      // Des pixels : ils restent droits (pas de rotation), comme sur un écran.
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }
  var sol = 10;                                      // demi-côté du plancher encore là (rebond des pixels)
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
  // Purge : le programme se brise en pixels de sa couleur, de blanc et des couleurs du virus.
  S.eclater = function (e, c) {
    var p = G.progs[c], x = p.px, z = p.pz, col = F.couleur(e, c);
    emettre(x, 0.6, z, [col, 0xffffff, D.VIRUS_A, col, D.VIRUS_B], 46, 2.2, 1.1, 6);
    emettre(x, 1.0, z, [0xffffff, col], 18, 3.2, 0.7, 3);
    onde(x, z, D.ALERTE, 1.8);
    onde(x, z, 0xffffff, 1.1);
  };
  // Virus transmis : un éclair entre les deux programmes.
  S.transmettre = function (e, a, b) {
    var pb = G.progs[b];
    emettre(pb.px, 0.9, pb.pz, [D.VIRUS_A, 0xffffff, D.VIRUS_B], 16, 1.4, 0.5, 3);
    onde(pb.px, pb.pz, D.VIRUS_A, 1.0);
  };

  // --- Caméra ------------------------------------------------------------------------------------------
  // cadre : visée voulue pour la taille de salle en cours ; vue : visée suivie en douceur (la salle rétrécit,
  // la caméra s'approche sans saut).
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, fx: 0, fz: 0, pret: false, saut: true };
  var vue = { d: 30, tz: 0 };
  var PPM_MIN = 34;                                  // un programme doit faire au moins 24 pixels de large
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
    var cle = e.HT + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.1 : 0.95;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = e.HT + 0.3, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 1.0, j * H]); }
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
    var suivi = ppm < PPM_MIN;
    if (suivi) {
      d = d * ppm / PPM_MIN; tz = 0;
      cadre.vu = l / 2 / PPM_MIN;
      cadre.vp = h / 2 / (PPM_MIN * Math.sin(elev));
    }
    if (suivi !== cadre.suivi) cadre.saut = true;     // passage de la salle entière au suivi : pas de glissé
    cadre.suivi = suivi;
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
    if (cadre.saut) { vue.d = d; vue.tz = tz; cadre.saut = false; }
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, el = cadre.elev, tx, tz;
    var f = Math.min(1, (dt || 0.016) * 2.2);
    vue.d += (cadre.d - vue.d) * f; vue.tz += (cadre.tz - vue.tz) * f;
    var d = vue.d;
    if (orbite !== undefined) {
      var dd = d * 0.95, hz = Math.cos(el * 0.9) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : mon programme, ou mon curseur quand je suis farceur (sinon l'infecté).
      var fx, fz;
      if (moi >= 0 && e.ac[moi] && e.vi[moi]) { fx = G.progs[moi].px; fz = G.progs[moi].pz; }
      else if (moi >= 0 && e.ac[moi] && e.ph === 1) { fx = G.curseurs[moi].x; fz = G.curseurs[moi].z; }
      else if (e.iq >= 0) { fx = G.progs[e.iq].px; fz = G.progs[e.iq].pz; }
      else { fx = 0; fz = 0; }
      // Le cadre ne montre guère plus d'un mètre au-delà du bord : une salle rétrécie qui tient dans la largeur
      // de l'écran reste au milieu au lieu de glisser avec le joueur.
      var px = -u[1], pz = u[0], bord = e.HS * K + 0.6;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      var limL = Math.max(0, bord - cadre.vu * 0.92), limP = Math.max(limL, bord - cadre.vp * 0.9);
      a = borne(a, -limP, limP); b = borne(b, -limL, limL);
      fx = a * u[0] + b * px; fz = a * u[1] + b * pz;
      if (!cadre.pret) { cadre.fx = fx; cadre.fz = fz; cadre.pret = true; }
      var g = Math.min(1, (dt || 0.016) * 4.5);
      cadre.fx += (fx - cadre.fx) * g; cadre.fz += (fz - cadre.fz) * g;
      tx = cadre.fx; tz = cadre.fz;
    } else { tx = u[0] * vue.tz; tz = u[1] * vue.tz; cadre.pret = false; }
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
  // Point de l'écran au-dessus d'un programme (ou de son curseur, s'il est farceur).
  S.ecranCoureur = function (e, c) {
    if (e.vi[c]) { var p = G.progs[c]; return ecran(p.px, p.g.position.y + 1.25, p.pz); }
    var q = G.curseurs[c]; return ecran(q.x, 2.1, q.z);
  };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Étiquette du pseudo (52-noms) : au-dessus du programme (plus haut sur l'infecté : sa jauge), ou du curseur.
  S.positionEcran = function (e, c) {
    if (e.vi[c]) {
      var p = G.progs[c];
      if (!p || !p.g.visible) return null;
      return ecran(p.px, p.g.position.y + (e.iq === c && e.ph === 1 ? 2.18 : 1.22), p.pz);
    }
    var q = G.curseurs[c];
    if (!q || !q.g.visible) return null;
    return ecran(q.x, 2.25, q.z);
  };

  // --- Plancher : anneaux qui clignotent, puis tombent --------------------------------------------------
  var ROUGE = new T3.Color(D.ALERTE), NEON = new T3.Color(), BLANC = new T3.Color(0xffffff);
  function majSalle(e, prec, alpha, maintenant) {
    var Sa = G.salle, k = e.k, HS = e.HS, r;
    if (!Sa) return;
    if (prec && prec.man === e.man && prec.ph === e.ph && typeof prec.HS === 'number' && Math.abs(prec.HS - e.HS) < 1000) HS = prec.HS + (e.HS - prec.HS) * alpha;
    sol = HS * K;
    NEON.setHex(Sa.P[0]);
    // L'anneau condamné clignote pendant la première seconde de la pause ; dans les trois dernières secondes
    // du compte à rebours, l'anneau extérieur rougit (il partira à la prochaine purge).
    var clign = e.ph === 1 && e.pz > 0 && k < e.pz - (O.PAUSE - O.CLIGNE);
    var avert = e.ph === 1 && !e.pz && e.iq >= 0 && e.tE - k <= 60 && e.HT > O.DEMI_MIN;
    var allume = Math.sin(maintenant * 26) > 0;
    for (r = 1; r <= Sa.HT0; r++) {
      var a = Sa.anneaux[r], bord = r * 1000, mj = a.joints;
      if (bord <= HS + 1) {
        if (a.etat !== 'la') { a.etat = 'la'; a.g.visible = true; a.g.position.y = 0; }
        if (r === e.HT + 1 && clign) { mj.color.copy(allume ? ROUGE : BLANC); mj.opacity = allume ? 1 : 0.25; }
        else if (avert && r === e.HT) { var f = 0.5 + 0.5 * Math.sin(maintenant * 12); mj.color.copy(NEON).lerp(ROUGE, f); mj.opacity = 0.55 + 0.35 * f; }
        else { mj.color.copy(NEON); mj.opacity = 0.5 + 0.06 * Math.sin(maintenant * 1.7 + r * 0.6); }
      } else {
        var chute = (bord - HS) / 1000;
        if (chute >= 1) { if (a.etat !== 'parti') { a.etat = 'parti'; a.g.visible = false; } continue; }
        if (a.etat !== 'tombe') {
          a.etat = 'tombe'; a.g.visible = true;
          // Des pixels rouges jaillissent tout le long de l'anneau qui part.
          for (var n = 0; n < 16; n++) {
            var t = Math.random() * 4, s = (Math.random() * 2 - 1) * (r - 0.5), q = r - 0.5;
            var x = t < 1 ? s : t < 2 ? q : t < 3 ? s : -q, z = t < 1 ? -q : t < 2 ? s : t < 3 ? q : s;
            emettre(x, 0.1, z, [D.ALERTE, 0xffffff, Sa.P[0]], 2, 1.4, 0.7, 5);
          }
        }
        a.g.position.y = -chute * chute * 7;
        mj.color.copy(ROUGE); mj.opacity = 0.9 * (1 - chute);
      }
    }
    // Bord lumineux, là où la salle s'arrête ; rouge quand elle va rétrécir.
    G.bord.placer(HS * K);
    if (clign || (e.ph === 1 && e.pz > 0)) { G.bord.mat.color.copy(allume ? ROUGE : BLANC); G.bord.halo.color.copy(ROUGE); G.bord.halo.opacity = 0.5; }
    else if (avert) { var f2 = 0.5 + 0.5 * Math.sin(maintenant * 12); G.bord.mat.color.copy(NEON).lerp(ROUGE, f2); G.bord.halo.color.copy(NEON).lerp(ROUGE, f2); G.bord.halo.opacity = 0.35 + 0.2 * f2; }
    else { G.bord.mat.color.copy(NEON); G.bord.halo.color.copy(NEON); G.bord.halo.opacity = 0.3; }
    Sa.maj(maintenant, R.camera);
  }

  // --- Programmes -----------------------------------------------------------------------------------------
  function majProgrammes(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres(), total = O.compteDuTour(e);
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.progs[c], vis = c < e.nc && !!e.ac[c] && !!e.vi[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c));
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      var culbute = e.cu[c] > k, charge = e.ch[c] > k && !culbute, lent = e.lt[c] > k && e.ph === 1;
      var etourdi = !culbute && e.cr[c] > k && e.cr[c] === e.cu[c] + O.ETOURDI && k < e.cu[c] + 24;
      // Pris dans un piège : l'image saccade (le programme « rame »), un pas tous les 0,12 s.
      if (lent) {
        if (maintenant - p.figeT > 0.12) { p.figeT = maintenant; p.figeX = wx; p.figeZ = wz; }
        wx = p.figeX; wz = p.figeZ;
      } else p.figeT = 0;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      var cible = p.cap;
      if (culbute) { if (e.vx[c] || e.vy[c]) cible = Math.atan2(e.vx[c], e.vy[c]); }
      else if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * (culbute ? 30 : charge ? 25 : 12));
      p.dir.rotation.y = p.cap;
      var hy = 0, infecte = e.iq === c && e.ph === 1;
      if (culbute) {
        // Culbute de dessin animé : un saut, un tour complet, et il retombe sur son coussin.
        var q = borne(1 - (e.cu[c] - kk) / O.CULBUTE, 0, 1);
        p.pivot.rotation.x = q * PI * 2;
        hy = Math.sin(q * PI) * 0.5;
        p.brasG.rotation.set(-2.4, 0, 0.5); p.brasD.rotation.set(-2.4, 0, -0.5);
        p.corps.position.y = -0.45;
      } else {
        p.pivot.rotation.x = 0;
        var marche = Math.min(1, p.vitesse / 2.4);
        p.phase += dt * (3 + p.vitesse * 2.6);
        var s = Math.sin(p.phase);
        if (charge) {
          // Ruée : penché en avant, les bras en arrière.
          p.pivot.rotation.x = 0.45;
          p.brasG.rotation.set(0.9, 0, 0.35); p.brasD.rotation.set(0.9, 0, -0.35);
          p.corps.position.y = -0.45 + 0.04;
        } else {
          p.pivot.rotation.x = 0.16 * marche;
          p.brasG.rotation.set(-s * 0.6 * marche + (infecte ? -0.9 : 0), 0, 0.12 + (infecte ? 0.3 : 0));
          p.brasD.rotation.set(s * 0.6 * marche + (infecte ? -0.9 : 0), 0, -0.12 - (infecte ? 0.3 : 0));
          // Il flotte : petit balancement de haut en bas.
          p.corps.position.y = -0.45 + 0.035 * Math.sin(maintenant * 3.2 + c) + Math.abs(s) * 0.025 * marche;
        }
      }
      p.tete.rotation.z = etourdi ? Math.sin(maintenant * 9 + c) * 0.25 : 0;
      p.g.position.set(wx, hy, wz);
      p.coussin.scale.setScalar(1 + 0.08 * Math.sin(maintenant * 7 + c));
      // Étoiles de la culbute.
      p.etoiles.visible = culbute || etourdi;
      if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 1.18 + (culbute ? 0.1 : 0); }
      // Traînée de la charge.
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - kk) / O.CHARGE_DUREE, 0, 1) + 0.15;
      // Virus : coques décalées qui grésillent, pixels qui tournent, jauge du compte à rebours.
      p.virus.visible = infecte;
      if (infecte) {
        var reste = Math.max(0, e.tE - kk), fr = borne(reste / Math.max(1, total), 0, 1), presse = reste < 60;
        var J = p.jauge.material.uniforms;
        J.uF.value = fr;
        J.uC.value.setHex(fr > 0.5 ? A.melange(0xfff3a8, 0xffb02e, (1 - fr) * 2) : A.melange(0xffb02e, D.ALERTE, (0.5 - fr) * 2));
        J.uA.value = presse && Math.sin(maintenant * 22) < 0 ? 0.45 : 1;
        p.jauge.quaternion.copy(R.camera.quaternion);
        p.jauge.position.y = 1.6 + (culbute ? -hy : 0);
        var force = 0.03 + (1 - fr) * 0.07;
        p.coqueA.position.set((Math.random() - 0.5) * force * 2, (Math.random() - 0.5) * force, (Math.random() - 0.5) * force);
        p.coqueB.position.set(-p.coqueA.position.x, -p.coqueA.position.y, -p.coqueA.position.z);
        p.coqueA.material.opacity = 0.32 + Math.random() * 0.3; p.coqueB.material.opacity = 0.25 + Math.random() * 0.25;
        p.coqueA.rotation.y = p.coqueB.rotation.y = p.cap;
        for (var i = 0; i < 12; i++) {
          var an = maintenant * (2.2 + (i % 3) * 0.7) + i * 0.52, rr = 0.5 + 0.08 * Math.sin(maintenant * 5 + i);
          tmp.position.set(Math.cos(an) * rr, 0.25 + (i % 4) * 0.22 + 0.05 * Math.sin(maintenant * 7 + i), Math.sin(an) * rr);
          tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(Math.random() < 0.1 ? 0 : 1); tmp.updateMatrix();
          p.pixels.setMatrixAt(i, tmp.matrix);
        }
        p.pixels.instanceMatrix.needsUpdate = true;
        p.alerte.material.opacity = 0.3 + 0.28 * (0.5 + 0.5 * Math.sin(maintenant * (6 + 16 * (1 - fr))));
        if (presse) p.corps.position.x = (Math.random() - 0.5) * 0.05; else p.corps.position.x = 0;
      } else p.corps.position.x = 0;
      // Ralenti par un piège.
      p.lent.visible = lent;
      if (lent) { p.lent.rotation.y = maintenant * 1.4; p.matLent.color.setHex(0x9fd8ff); }
      var estMoi = c === moi;
      p.anneau.visible = !culbute;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.9);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.45 : 0.3;
      p.ombre.visible = sansOmbres;
      p.ombre.position.y = 0.006 - hy;
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
    }
  }

  // --- Farceurs : curseurs et pièges ----------------------------------------------------------------------
  function majFarceurs(e, prec, alpha, moi, maintenant) {
    var k = e.k, kk = k + alpha, pieges = (e.fl & O.F_PIEGE) !== 0, c;
    for (c = 0; c < O.CAMPS; c++) {
      var q = G.curseurs[c], vis = c < e.nc && !!e.ac[c] && !e.vi[c] && e.ph === 1;
      q.g.visible = vis;
      if (!vis) continue;
      D.habillerCurseur(q, F.couleur(e, c));
      var x = e.ux[c], y = e.uy[c];
      if (prec && prec.ux && prec.man === e.man && !prec.vi[c] && prec.ph === e.ph) { x = prec.ux[c] + (x - prec.ux[c]) * alpha; y = prec.uy[c] + (y - prec.uy[c]) * alpha; }
      q.x = x * K; q.z = y * K;
      q.g.position.set(q.x, 0, q.z);
      q.drone.position.y = 1.7 + 0.08 * Math.sin(maintenant * 3 + c);
      q.drone.rotation.y = maintenant * 2.4 + c;
      var estMoi = c === moi;
      q.drone.scale.setScalar(estMoi ? 1.2 : 0.9);
      q.cadre.visible = estMoi;
      var pret = pieges && kk >= e.pr[c];
      q.reticule.visible = pieges;
      if (pieges) {
        var U = q.reticule.material.uniforms;
        U.uF.value = pret ? 1 : borne(1 - (e.pr[c] - kk) / O.PIEGE_RECHARGE, 0, 1);
        U.uA.value = (estMoi ? 1 : 0.6) * (pret ? 0.85 + 0.15 * Math.sin(maintenant * 6) : 0.55);
      }
      q.faisceau.material.opacity = estMoi ? 0.55 : 0.3;
      q.halo.material.opacity = estMoi ? 0.7 : 0.45;
    }
    for (var i = 0; i < O.PIEGE_MAX; i++) {
      var t = G.pieges[i], vivant = e.ph === 1 && e.gf[i] > k;
      t.m.visible = vivant;
      if (!vivant) continue;
      t.m.position.set(e.gx[i] * K, 0.022, e.gy[i] * K);
      var u = t.mat.uniforms, age = (kk - (e.gf[i] - O.PIEGE_VIE)) * O.TICK / 1000, fin = (e.gf[i] - kk) * O.TICK / 1000;
      u.uC.value.setHex(F.couleurEquipe(e.gq[i]));
      u.uT.value = maintenant; u.uG.value = i * 7.3;
      u.uA.value = Math.min(1, age / 0.3) * (fin < 2 && Math.sin(maintenant * 16) < 0 ? 0.35 : 1);
      t.m.scale.setScalar(0.6 + 0.4 * Math.min(1, age / 0.25));
    }
  }

  // --- Flèche vers l'infecté (caméra qui suit, infecté hors de vue) --------------------------------------------
  var fleche = null;
  function majFleche(e, moi) {
    if (!fleche) {
      fleche = F.creer('div', 'fleche-virus');
      fleche.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#ff3b30"/><circle cx="20" cy="20" r="4" fill="#fff"/><path d="M33 20 23 11v18z" fill="#ff8a7a"/></svg>';
      var et = document.getElementById('etiquettes'); if (et) et.appendChild(fleche);
    }
    var montrer = false;
    if (cadre.suivi && e.ph === 1 && e.iq >= 0 && e.iq !== moi) {
      var p = G.progs[e.iq], s = ecran(p.px, 0.6, p.pz), m = 26;
      var dehors = !s || s.x < m || s.x > R.l - m || s.y < 110 || s.y > R.h - m;
      if (dehors) {
        v3.set(p.px, 0, p.pz).project(R.camera);
        var vx = v3.x, vy = -v3.y; if (v3.z > 1) { vx = -vx; vy = -vy; }
        var l = Math.sqrt(vx * vx + vy * vy) || 1, ux = vx / l, uy = vy / l;
        var cx = R.l / 2, cy = R.h / 2 + 20, ax = (R.l / 2 - 34) / Math.max(0.001, Math.abs(ux)), ay = (R.h / 2 - 90) / Math.max(0.001, Math.abs(uy));
        var t = Math.min(ax, ay);
        fleche.style.transform = 'translate(' + Math.round(cx + ux * t) + 'px,' + Math.round(cy + uy * t) + 'px) translate(-50%,-50%) rotate(' + Math.atan2(uy, ux).toFixed(3) + 'rad)';
        montrer = true;
      }
    }
    if (fleche.style.display !== (montrer ? 'block' : 'none')) fleche.style.display = montrer ? 'block' : 'none';
  }

  // Bouton d'action : « Charger » tant que je suis debout (grisé pendant la recharge ou une culbute), « Piège »
  // quand je suis farceur (grisé tant que le piège se recharge). Rouge quand je porte le virus.
  var bouton = null, etatBouton = '';
  var SVG_PIEGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="5" height="5" rx="1" fill="currentColor"/><rect x="10" y="3" width="5" height="5" rx="1" fill="currentColor" opacity=".55"/><rect x="16" y="9" width="5" height="5" rx="1" fill="currentColor"/><rect x="3" y="10" width="5" height="5" rx="1" fill="currentColor" opacity=".55"/><rect x="10" y="16" width="5" height="5" rx="1" fill="currentColor"/><rect x="16" y="16" width="5" height="5" rx="1" fill="currentColor" opacity=".55"/><circle cx="12.5" cy="12" r="2.2" fill="currentColor"/></svg>';
  function majBouton(e, moi) {
    var b = bouton || (bouton = document.getElementById('act-charge'));
    if (!b || moi < 0) return;
    // Farceur : seulement quand les pièges sont permis (carrière à partir du niveau 4, toujours en ligne) ; sinon le
    // bouton reste « Charger », grisé.
    var k = e.k + 1, farceur = !!e.ac[moi] && !e.vi[moi] && e.ph === 1 && !!(e.fl & O.F_PIEGE);
    var genre = farceur ? 'piege' : 'charge';
    if (genre !== etatBouton) {
      etatBouton = genre;
      var span = b.querySelector('span'), cle = farceur ? 'action.piege' : 'action.charge';
      var svg = b.querySelector('svg');
      if (!b.svgCharge && svg) b.svgCharge = svg.outerHTML;
      if (svg) svg.outerHTML = farceur ? SVG_PIEGE : (b.svgCharge || '');
      if (span) { span.setAttribute('data-i18n', cle); span.textContent = F.T(cle); }
      b.setAttribute('data-i18n-aria', cle); b.setAttribute('aria-label', F.T(cle));
      b.classList.toggle('farceur', farceur);
    }
    var attente = farceur ? e.pr[moi] > k : (e.ph !== 1 || !e.vi[moi] || e.cr[moi] > k || e.cu[moi] > k || e.ch[moi] > k);
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
    var virus = e.ph === 1 && e.iq === moi;
    if (b.classList.contains('virus') !== virus) b.classList.toggle('virus', virus);
  }

  // --- Salle de la manche ----------------------------------------------------------------------------------
  var TT = { cle: '' };
  function suivreSalle(e) {
    var cle = e.ca + ':' + e.HT0;
    if (cle !== TT.cle) { TT.cle = cle; choisirSalle(e); cadre.cle = ''; cadre.saut = true; cadre.pret = false; }
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { TT.cle = ''; cadre.cle = ''; cadre.saut = true; cadre.pret = false; etatBouton = ''; if (e) suivreSalle(e); };
  S.quitter = function () { if (fleche) fleche.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreSalle(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majSalle(e, prec, alpha, maintenant);
    majProgrammes(e, prec, alpha, moi, maintenant, dt);
    majFarceurs(e, prec, alpha, moi, maintenant);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majParticules(dt); majOndes(dt);
    G.hall.maj(maintenant, dt);
    majBouton(e, moi);
    majFleche(e, moi);
  };

  // --- Menus : une salle vivante derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 30; k++) demo.s.avancer([]);
    demo.acc = 0; TT.cle = ''; cadre.cle = ''; cadre.saut = true;
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (fleche) fleche.style.display = 'none';
    suivreSalle(e);
    majSalle(e, demo.s.prec, alpha, maintenant);
    majProgrammes(e, demo.s.prec, alpha, -1, maintenant, dt);
    majFarceurs(e, demo.s.prec, alpha, -1, maintenant);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majParticules(dt); majOndes(dt);
    G.hall.maj(maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : l'infecté fonce vers nous, sa jauge presque vide au-dessus de lui ; un
  // programme culbute à côté, un autre file ; au-dessus, le curseur d'un farceur vise un piège ; derrière, un
  // anneau du plancher rougit et les baies clignotent.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun8', carte: 'ouvert', camps: 8, ctl: [2, 3, 3, 2, 2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 40; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    TT.cle = ''; suivreSalle(e);
    // Places (m) : héros au milieu de l'image, un culbuteur à droite, un fuyard à gauche, un quatrième au loin.
    // Toute la scène est décalée de (ox, oz) : les bornes du plateau ouvert restent hors du regard.
    var ox = -2.2, oz = -0.3;
    var pos = [[1.6, 1.7], [3.3, 0.6], [-0.4, 0.3], [0.8, -2.6], [-2.6, -1.6], [3.8, -2.8]].map(function (q) { return [q[0] + ox, q[1] + oz]; });
    var dirs = [[70, 72], [0, 0], [-90, -40], [-40, 90], [60, 70], [-70, 60]];
    for (c = 0; c < 8; c++) { e.vi[c] = c < 6 ? 1 : 0; e.cu[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.lt[c] = 0; e.vx[c] = 0; e.vy[c] = 0; }
    for (c = 0; c < 6; c++) { e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1]; }
    e.ph = 1; e.iq = 0; e.tE = e.k + 50; e.tq = 1; e.pz = 0;
    e.ch[0] = e.k + 5;
    e.cu[1] = e.k + 9; e.vx[1] = 120; e.vy[1] = -120; e.cr[1] = e.cu[1] + O.ETOURDI;
    // Deux farceurs : un curseur au-dessus de la scène, un piège qui grésille au sol.
    e.ux[6] = (2.2 + ox) * 1000; e.uy[6] = (-0.6 + oz) * 1000; e.pr[6] = e.k + 200;
    e.ux[7] = (-3.2 + ox) * 1000; e.uy[7] = (-3.4 + oz) * 1000; e.pr[7] = e.k;
    for (var i = 0; i < O.PIEGE_MAX; i++) e.gf[i] = 0;
    e.gx[0] = (-1.5 + ox) * 1000; e.gy[0] = (2.2 + oz) * 1000; e.gf[0] = e.k + 160; e.gq[0] = e.eq[6]; e.gp[0] = 6;
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.progs[c];
      if (c < 6) { p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1); }
      p.vitesse = c === 2 ? 2.6 : 1.8; p.phase = 1.2 + c * 0.9;
    }
    majSalle(e, null, 0, maintenant);
    majProgrammes(e, null, 0, -1, maintenant, 0.016);
    majFarceurs(e, null, 0, -1, maintenant);
    // L'anneau extérieur rougit : la salle va rétrécir.
    var Sa = G.salle, ext = Sa.anneaux[Sa.HT0];
    ext.joints.color.setHex(D.ALERTE); ext.joints.opacity = 0.95;
    G.bord.mat.color.setHex(D.ALERTE); G.bord.halo.color.setHex(D.ALERTE); G.bord.halo.opacity = 0.5;
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(4.5 + ox, 2.6, 6.1 + oz);
    cam.lookAt(1.7 + ox, 0.8, 0.6 + oz);
    cadre.cx = 1; cadre.cz = 1;
    // Le héros tout près : jauge plus grosse et presque vide ; pixels figés autour du culbuteur.
    var hero = G.progs[0];
    hero.jauge.material.uniforms.uF.value = 0.22; hero.jauge.material.uniforms.uA.value = 1;
    hero.jauge.material.uniforms.uC.value.setHex(A.melange(0xffb02e, D.ALERTE, 0.85));
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 40; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.25 + hasard() * 0.8;
      q.x = 3.3 + ox + Math.cos(a) * r; q.z = 0.6 + oz + Math.sin(a) * r * 0.7; q.y = 0.3 + hasard() * 1.3;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.7 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xfff3a8 : F.COULEURS[1]));
    }
    for (n = 40; n < 80; n++) {
      var q2 = P[n], a2 = hasard() * PI * 2, r2 = 0.3 + hasard() * 0.6;
      q2.x = 1.6 + ox + Math.cos(a2) * r2; q2.z = 1.7 + oz + Math.sin(a2) * r2; q2.y = 0.3 + hasard() * 1.2;
      q2.vx = q2.vy = q2.vz = 0; q2.g = 0; q2.vie = q2.max = 30; q2.s = 0.5 + hasard() * 0.7;
      G.part.setColorAt(n, coul.setHex([D.VIRUS_A, 0xffffff, D.VIRUS_B][n % 3]));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    G.hall.maj(maintenant, 0.016);
    Sa.maj(maintenant, cam);
    // Affiche : la salle plus éclairée qu'en partie (une jaquette trop sombre ne donne pas envie de cliquer),
    // brume bleutée qui éclaircit le fond sans le noyer.
    G.hemi.intensity = 3.1; G.plafond.intensity = 2.6; G.accent.intensity = 1.2;
    R.scene.background.setHex(0x16214a);
    R.scene.fog.color.setHex(0x1c2858); R.scene.fog.near = 10; R.scene.fog.far = 62;
  };
})();
