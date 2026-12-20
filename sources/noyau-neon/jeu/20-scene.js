/*
 * 20-scene (Noyau Néon) : la scène 3D (Three.js réduit, bloc fete-three).
 * Le toit d'un immeuble, la nuit, sous la pluie : sol mouillé où se reflètent les néons, parapet lumineux,
 * obstacles de la carte ; autour, la ville et ses enseignes (formes dans 18-decor, outils dans 15-atelier).
 * Les coureurs masqués portent la couleur de leur équipe sur la visière, les bandes et les semelles ; le
 * porteur tient le noyau devant lui, un faisceau de lumière monte de ses mains vers le ciel.
 *
 * Caméra : du côté du départ du joueur (son départ est en bas de l'écran), en plongée. Elle montre tout le
 * toit quand il tient assez grand à l'écran ; sinon (grand toit sur un téléphone tenu droit), elle suit le
 * joueur sans tourner, et une flèche au bord de l'écran montre le noyau quand il est hors de vue.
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

  // Direction (sur le toit) de la place de départ s : la caméra de ce joueur est de ce côté.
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
    R.scene.background = new T3.Color(0x07060f);
    R.scene.fog = new T3.Fog(new T3.Color(0x150b26), 28, 150);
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
  // Appareil lent : la pluie et la vapeur d'abord, les ombres au prochain moment calme, puis la finesse.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; if (G.pluie) G.pluie.groupe.visible = false; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, ville, lumières ---------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0x8a90e0, 0x1c1028, 1.35); sc.add(G.hemi);
    // Lune froide (elle porte les ombres) et contre-jour rose des enseignes.
    G.lune = new T3.DirectionalLight(0xb4c2ff, 1.6); G.lune.position.set(-0.45, 1, 0.35); sc.add(G.lune);
    A.soleil(G.lune, 11.5);
    G.rose = new T3.DirectionalLight(0xff5fd8, 0.75); G.rose.position.set(0.6, 0.45, -0.7); sc.add(G.rose);
    G.ciel = A.ciel(0x04041a, 0x2b1248, 0x0b0616, 330); sc.add(G.ciel);
    G.ville = D.ville(10.4); sc.add(G.ville.groupe);
    G.toits = {}; G.toit = null;
    G.coureurs = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.coureur(); G.coureurs.push(p); sc.add(p.g); }
    G.noyau = D.noyau(); sc.add(G.noyau.g);
    G.socle = D.socle(); sc.add(G.socle.g);
    G.zone = D.zone(); sc.add(G.zone.g); sc.add(G.zone.annonce);
    construireParticules();
    construireOndes();
    if (A.qualite > 0) { G.pluie = D.pluie(A.qualite > 1 ? 520 : 260, 15); sc.add(G.pluie.groupe); }
  }

  // Le toit (sol, parapet, obstacles) d'une carte et d'une taille : bâti une fois, gardé ensuite.
  function choisirToit(e) {
    var nom = O.CARTES[e.ca], cle = e.ca + ':' + e.HS;
    if (G.toit) G.toit.groupe.visible = false;
    if (!G.toits[cle]) { G.toits[cle] = D.toit(e, nom); R.scene.add(G.toits[cle].groupe); A.prechauffer(); }
    G.toit = G.toits[cle]; G.toit.groupe.visible = true;
  }

  // --- Particules (étincelles) et ondes au sol ------------------------------------------------------------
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

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 30;                                  // un coureur doit faire au moins 20 pixels de large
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
    var cle = e.HS + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.1 : 0.95;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = e.HS * K + 0.35, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 0.7, j * H]); }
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
      cadre.vp = h / 2 / (PPM_MIN * Math.sin(elev)); // demi-profondeur vue au sol (m), plus courte en paysage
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
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur (un spectateur suit le noyau), sans sortir du toit plus qu'il ne faut.
      var cible = moi >= 0 && e.ac[moi] ? G.coureurs[moi] : null, fx, fz;
      if (cible) { fx = cible.px; fz = cible.pz; } else { fx = G.noyau.g.position.x; fz = G.noyau.g.position.z; }
      // Bornes séparées sur le côté (axe p) et en profondeur (axe u) : un téléphone couché voit loin sur les
      // côtés mais peu en profondeur ; une seule borne, tirée de la largeur, laissait sa place de départ hors de l'écran.
      // En profondeur, on suit au moins autant que sur le côté (téléphone droit : le joueur reste au-dessus des touches).
      var px = -u[1], pz = u[0], bord = e.HS * K + 1.6;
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
  S.ecranCoureur = function (e, c) { var p = G.coureurs[c]; return ecran(p.px, p.g.position.y + 2.05, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  S.ecranNoyau = function () { var g = G.noyau.g; return ecran(g.position.x, G.noyau.boule.position.y + 0.5, g.position.z); };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, là où le coureur est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.coureurs[c];
    if (!p || !p.g.visible) return null;
    return ecran(p.px, p.g.position.y + 2.3, p.pz);
  };

  // --- Coureurs ------------------------------------------------------------------------------------------
  function majCoureurs(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.coureurs[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      var culbute = e.cu[c] > k, charge = e.ch[c] > k && !culbute, porteur = e.nq === c;
      var etourdi = !culbute && e.cr[c] > k && e.cr[c] === e.cu[c] + O.ETOURDI && k < e.cu[c] + 24;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      // Il regarde là où il veut aller ; pendant la culbute, il roule dans le sens où on l'a poussé.
      var cible = p.cap;
      if (culbute) { if (e.vx[c] || e.vy[c]) cible = Math.atan2(e.vx[c], e.vy[c]); }
      else if (e.dx[c] || e.dy[c]) cible = Math.atan2(e.dx[c], e.dy[c]);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * (culbute ? 30 : charge ? 25 : 12));
      p.dir.rotation.y = p.cap;
      var hy = 0;
      if (culbute) {
        // Culbute de dessin animé : un saut, un tour complet en avant, et il retombe sur ses pieds.
        var q = borne(1 - (e.cu[c] - kk) / O.CULBUTE, 0, 1);
        p.pivot.rotation.x = q * PI * 2;
        hy = Math.sin(q * PI) * 0.42;
        p.torse.rotation.x = 0.4; p.brasG.rotation.set(-2.6, 0, 0.4); p.brasD.rotation.set(-2.6, 0, -0.4);
        p.jambeG.rotation.x = -1.2; p.jambeD.rotation.x = -1.0;
        p.corps.position.y = -0.75;
      } else {
        p.pivot.rotation.x = 0;
        var marche = Math.min(1, p.vitesse / 2.3);
        p.phase += dt * (4 + p.vitesse * 3.4);
        var s = Math.sin(p.phase);
        if (charge) {
          // Coup d'épaule : penché en avant, l'épaule en avant, les bras serrés.
          p.torse.rotation.set(0.6, 0.35, 0);
          p.brasG.rotation.set(0.5, 0, 0.15); p.brasD.rotation.set(-0.9, 0, -0.5);
          p.jambeG.rotation.x = 0.9; p.jambeD.rotation.x = -0.7;
          p.corps.position.y = -0.75 + 0.05;
        } else {
          p.torse.rotation.set(0.1 + 0.16 * marche, 0, 0);
          p.jambeG.rotation.x = s * 0.85 * marche; p.jambeD.rotation.x = -s * 0.85 * marche;
          if (porteur) { p.brasG.rotation.set(-1.15, 0, 0.42); p.brasD.rotation.set(-1.15, 0, -0.42); }
          else { p.brasG.rotation.set(-s * 0.8 * marche, 0, 0.08); p.brasD.rotation.set(s * 0.8 * marche, 0, -0.08); }
          p.corps.position.y = -0.75 + Math.abs(s) * 0.06 * marche;
        }
      }
      p.tete.rotation.z = etourdi ? Math.sin(maintenant * 9 + c) * 0.25 : 0;
      p.g.position.set(wx, hy, wz);
      // Étoiles de la culbute, qui tournent encore un instant après.
      p.etoiles.visible = culbute || etourdi;
      if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 1.98 + (culbute ? 0.1 : 0); }
      // Traînée de la charge.
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - kk) / O.CHARGE_DUREE, 0, 1) + 0.15;
      // Bulle : il vient d'attraper le noyau, personne ne peut le lui prendre.
      var protege = porteur && e.im[c] > k;
      p.bulle.visible = protege;
      if (protege) { p.bulle.material.opacity = 0.1 + 0.08 * Math.sin(maintenant * 14); p.bulle.scale.setScalar(1 + 0.04 * Math.sin(maintenant * 9)); }
      var estMoi = c === moi;
      p.anneau.visible = !culbute;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.45 : 0.3;
      p.ombre.visible = sansOmbres;
      p.ombre.position.y = 0.006 - hy;
      // Pas dans les flaques : petites gerbes d'eau quand il court vite.
      if (!culbute && p.vitesse > 2.2 && Math.random() < dt * 9) emettre(wx, 0.05, wz, 0x9fb4ff, 1, 0.5, 0.35, 6);
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
    }
  }

  // --- Noyau ------------------------------------------------------------------------------------------------
  var NOY = { x: 0, z: 0, roule: 0, depuis: 0 };
  function majNoyau(e, prec, alpha, maintenant, dt) {
    var N = G.noyau, k = e.k, c = e.nq, x, z, y;
    var visible = e.ph !== O.PH_CHOIX;
    N.g.visible = visible;
    if (!visible) return;
    if (c >= 0 && e.ac[c]) {
      // Porté : devant la poitrine, dans les mains.
      var p = G.coureurs[c], cap = p.cap;
      x = p.px + Math.sin(cap) * 0.5; z = p.pz + Math.cos(cap) * 0.5; y = p.g.position.y + 1.15;
    } else {
      var nx = e.nx, ny = e.ny;
      if (prec && prec.man === e.man && prec.ph === e.ph && Math.abs(nx - prec.nx) < 1500 && Math.abs(ny - prec.ny) < 1500) { nx = prec.nx + (nx - prec.nx) * alpha; ny = prec.ny + (ny - prec.ny) * alpha; }
      x = nx * K; z = ny * K;
      // Sur son socle avant « Partez ! », sinon il roule au ras du sol.
      y = e.ns ? 0.62 + Math.sin(maintenant * 2.4) * 0.08 : 0.3;
      var dxn = x - NOY.x, dzn = z - NOY.z;
      NOY.roule += Math.sqrt(dxn * dxn + dzn * dzn) / 0.26;
    }
    NOY.x = x; NOY.z = z;
    N.g.position.set(x, 0, z);
    N.boule.position.y = y;
    N.boule.rotation.set(NOY.roule, NOY.roule * 0.3, 0);
    // Les anneaux tournent ; le halo regarde toujours la caméra.
    N.anneaux[0].rotation.z = maintenant * 2.3; N.anneaux[1].rotation.z = -maintenant * 1.7;
    N.halo.quaternion.copy(R.camera.quaternion);
    N.halo.quaternion.premultiply(tmp.quaternion.copy(N.boule.quaternion).invert());
    var attente = c < 0 && k < e.na;                  // il vient de tomber : personne ne peut encore le prendre
    var pulse = 0.85 + 0.15 * Math.sin(maintenant * 6);
    N.halo.material.opacity = attente ? 0.35 + 0.35 * (Math.sin(maintenant * 30) > 0 ? 1 : 0) : 0.8 * pulse;
    N.coque.material.opacity = 0.38 + 0.08 * Math.sin(maintenant * 8);
    N.faisceau.position.y = y - 0.2;
    N.faisceau.material.opacity = c >= 0 ? 0.42 : 0.3;
    N.sol.material.opacity = 0.55 * pulse;
    // Socle : allumé tant que le noyau y attend.
    G.socle.cercle.material.color.setHex(e.ns ? 0xffffff : 0x3b6f7a);
    G.socle.marque.material.opacity = e.ns ? 0.55 : 0.18;
  }
  S.flashNoyau = function (couleur) {
    var N = G.noyau;
    onde(N.g.position.x, N.g.position.z, couleur === undefined ? 0xffffff : couleur, 1.1);
    emettre(N.g.position.x, N.boule.position.y, N.g.position.z, 0xbff8ff, 14, 1.4, 0.5, 3);
  };

  // --- Zone de puissance ---------------------------------------------------------------------------------------
  var ZO = { zi: -2, depuis: 0 };
  function majZone(e, alpha, maintenant) {
    var Z = G.zone, k = e.k, kk = k + alpha, r = e.zr * K;
    if (e.ph !== 1 && e.ph !== 2) { Z.g.visible = false; Z.annonce.visible = false; return; }
    if (e.zi !== ZO.zi) { ZO.zi = e.zi; ZO.depuis = maintenant; }
    if (e.zi >= 0) {
      Z.g.visible = true;
      Z.g.position.set(e.zp[2 * e.zi] * K, 0, e.zp[2 * e.zi + 1] * K);
      var entree = Math.min(1, (maintenant - ZO.depuis) / 0.5), reste = e.zt - kk;
      var fin = reste < O.ZONE_ANNONCE ? 0.55 + 0.45 * (Math.sin(maintenant * 16) > 0 ? 1 : 0) : 1;
      var porte = e.nq >= 0 && O.dansZone(e, e.px[e.nq], e.py[e.nq]) ? 1.45 : 1;
      Z.disque.scale.set(r * (0.4 + 0.6 * entree), r * (0.4 + 0.6 * entree), 1);
      Z.rideau.scale.set(r, 0.2 + 0.8 * entree * (porte > 1 ? 1.25 : 1), r);
      Z.mat.uniforms.uT.value = maintenant;
      Z.mat.uniforms.uF.value = entree * fin * porte;
      Z.rideau.material.opacity = (porte > 1 ? 0.6 : 0.4) * entree * fin;
    } else Z.g.visible = false;
    if (e.zn >= 0) {
      Z.annonce.visible = true;
      Z.annonce.position.set(e.zp[2 * e.zn] * K, 0, e.zp[2 * e.zn + 1] * K);
      var f = borne(1 - (e.zt - kk) / O.ZONE_ANNONCE, 0, 1);
      Z.bague.scale.set(r, r, 1);
      Z.bague.material.opacity = 0.35 + 0.5 * (Math.sin(maintenant * 18) > 0 ? 1 : 0);
      var s = r * (1 + (1 - f) * 1.4);
      Z.cible.scale.set(s, s, 1);
      Z.cible.material.opacity = 0.3 + 0.5 * f;
    } else Z.annonce.visible = false;
  }

  // --- Flèche vers le noyau (caméra qui suit, noyau hors de vue) ------------------------------------------------
  var fleche = null;
  function majFleche(e, moi) {
    if (!fleche) {
      fleche = F.creer('div', 'fleche-noyau');
      fleche.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#fff"/><path d="M33 20 23 11v18z" fill="#bff8ff"/></svg>';
      var et = document.getElementById('etiquettes'); if (et) et.appendChild(fleche);
    }
    var montrer = false;
    if (cadre.suivi && e.ph === 1 && e.nq !== moi) {
      var N = G.noyau, s = ecran(N.g.position.x, N.boule.position.y, N.g.position.z), m = 26;
      var dehors = !s || s.x < m || s.x > R.l - m || s.y < 110 || s.y > R.h - m;
      if (dehors) {
        // Direction du noyau vue depuis le centre de l'écran (projetée même derrière la caméra).
        v3.set(N.g.position.x, 0, N.g.position.z).project(R.camera);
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

  // Bouton de la charge : grisé pendant la recharge, quand on porte le noyau, ou hors de la manche.
  var bouton = null;
  function majBouton(e, moi) {
    var b = bouton || (bouton = document.getElementById('act-charge'));
    if (!b) return;
    var k = e.k + 1;
    var attente = moi < 0 || e.ph !== 1 || e.nq === moi || e.cr[moi] > k || e.cu[moi] > k || e.ch[moi] > k;
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
    var porte = moi >= 0 && e.nq === moi;
    if (b.classList.contains('porteur') !== porte) b.classList.toggle('porteur', porte);
  }

  // --- Toit de la manche ------------------------------------------------------------------------------------
  var TT = { cle: '' };
  function suivreToit(e) {
    var cle = e.ca + ':' + e.HS;
    if (cle !== TT.cle) { TT.cle = cle; choisirToit(e); cadre.cle = ''; cadre.pret = false; }
  }
  function decor(e, maintenant, dt) {
    if (G.toit) G.toit.maj(maintenant);
    G.ville.maj(maintenant);
    if (G.pluie && G.pluie.groupe.visible) G.pluie.maj(dt, cadre.cx || 0, cadre.cz || 0, e.HS * K);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { TT.cle = ''; cadre.cle = ''; cadre.pret = false; ZO.zi = -2; if (e) suivreToit(e); };
  S.quitter = function () { if (fleche) fleche.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreToit(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majCoureurs(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majNoyau(e, prec, alpha, maintenant, dt);
    majZone(e, alpha, maintenant);
    majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
    majBouton(e, moi);
    majFleche(e, moi);
  };

  // --- Menus : un toit vivant derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 80; k++) demo.s.avancer([]);
    demo.acc = 0; TT.cle = ''; cadre.cle = ''; ZO.zi = -2;
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (fleche) fleche.style.display = 'none';
    suivreToit(e);
    majCoureurs(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majNoyau(e, demo.s.prec, alpha, maintenant, dt);
    majZone(e, alpha, maintenant);
    majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : le porteur file vers nous dans la zone de puissance, un coureur le
  // charge par derrière, un autre fait une culbute, un quatrième accourt ; derrière, les enseignes et la ville.
  // Toit des enseignes, vu le long de sa diagonale (aucun panneau entre la caméra et la scène).
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'enseignes', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 120; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    TT.cle = ''; suivreToit(e);
    // Places calculées dans le champ de la caméra (profondeur, décalage à droite) : héros à 3,6 m au milieu,
    // poursuivant derrière lui à gauche, culbute à droite, quatrième coureur au loin.
    var pos = [[2.75, 2.96], [0.95, 2.5], [2.75, 0.98], [-0.47, -0.75]];
    var dirs = [[68, 72], [97, 25], [0, 0], [65, 75]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.cu[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.im[c] = 0; e.vx[c] = 0; e.vy[c] = 0;
    }
    e.nq = 0; e.st[0] = 4;                       // capuche, veste violette
    e.ch[1] = e.k + 5;
    e.cu[2] = e.k + 9; e.vx[2] = 120; e.vy[2] = -120; e.cr[2] = e.cu[2] + O.ETOURDI;
    e.zi = 0; e.zp[0] = 2400; e.zp[1] = 2600; e.zn = -1; e.zt = e.k + 200;
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.coureurs[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = c === 3 ? 2.2 : 3; p.phase = 1.2 + c * 0.9;
    }
    majCoureurs(e, null, 0, -1, maintenant, 0.016);
    ZO.zi = 0; ZO.depuis = maintenant - 5;
    majZone(e, 0, maintenant);
    G.zone.rideau.visible = false;              // le rideau de la zone voilerait toute l'image
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 46 : 38; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(5.4, 1.35, 5.4);
    cam.lookAt(2.85, 1.25, 2.85);
    cadre.cx = 2; cadre.cz = 2;
    majNoyau(e, null, 0, maintenant, 0.016);
    // De près, le faisceau passerait devant le visage et le halo couvrirait le héros.
    G.noyau.faisceau.visible = false;
    G.noyau.halo.scale.setScalar(0.45); G.noyau.halo.material.opacity = 0.6;
    // Gerbe d'étincelles figée autour de celui qui culbute, et quelques gouttes sur le porteur.
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 46; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.25 + hasard() * 0.8;
      q.x = 2.75 + Math.cos(a) * r; q.z = 0.98 + Math.sin(a) * r * 0.7; q.y = 0.4 + hasard() * 1.5;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.7 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xfff3a8 : F.COULEURS[2]));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    if (G.pluie) G.pluie.maj(0.3, 2, 2, e.HS * K);
    decor(e, maintenant, 0.016);
    R.scene.fog.near = 22; R.scene.fog.far = 140;
  };
})();
