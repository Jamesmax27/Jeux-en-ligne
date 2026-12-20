/*
 * 20-scene (Course aux Capsules) : la scène 3D (Three.js réduit, bloc fete-three).
 * Un long couloir de station spatiale en alerte, vu en plongée depuis l'arrière du joueur : l'arrivée est en
 * haut de l'écran. Lumière rouge qui pulse, gyrophares, vapeur ; les trous du sol montrent le vide et les
 * étoiles (formes dans 18-decor, outils dans 15-atelier). Les cadets portent la couleur de leur équipe aux
 * épaules, au col du casque, sur la poitrine et sous les semelles ; le joueur a l'anneau blanc.
 *
 * Caméra : elle suit le joueur le long du couloir, sans tourner. Son cadrage est calculé pour chaque forme
 * d'écran (cadrer) : tout le couloir en largeur à la hauteur du joueur, le joueur au-dessus des commandes, et
 * assez de couloir devant lui (au moins 11 m) sous le haut de l'écran. Téléphone couché : le couloir tient
 * entre la croix et les boutons. Un joueur arrivé regarde sa capsule partir, puis le premier coureur encore
 * en course.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, d vers l'arrivée) ; ici x = x / 1000,
 * z = −d / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();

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
    R.camera = new T3.PerspectiveCamera(50, 1, 0.5, 320);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x03040a);
    R.scene.fog = new T3.Fog(new T3.Color(0x07080f), 30, 90);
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
  // Appareil lent : vapeur et poussières d'abord (qualité 0), puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : lumières, étoiles sous la station, coureurs ---------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0x8d9cc4, 0x1c1410, 1.3); sc.add(G.hemi);
    G.lampe = new T3.DirectionalLight(0xe6edff, 1.45); G.lampe.position.set(-0.35, 1, 0.55); sc.add(G.lampe);
    // Lumière d'alerte : rouge, elle pulse sur toute la station.
    G.alarme = new T3.DirectionalLight(0xff3020, 0.6); G.alarme.position.set(0.4, 0.9, -0.3); sc.add(G.alarme);
    var etoiles = maille(D.planSol(220, 420, 26, 26), new T3.MeshBasicMaterial({ map: D.textureEtoiles(), fog: false }), 0, -34, -150);
    sc.add(etoiles); G.etoiles = etoiles;
    G.pistes = {}; G.piste = null;
    G.coureurs = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.cadet(); G.coureurs.push(p); sc.add(p.g); }
    construireParticules();
    construireOndes();
  }

  // Le couloir d'un parcours : bâti une fois, gardé ensuite.
  function choisirPiste(ca) {
    if (G.piste) G.piste.groupe.visible = false;
    if (!G.pistes[ca]) { G.pistes[ca] = D.piste(O.piste(ca)); R.scene.add(G.pistes[ca].groupe); A.prechauffer(); }
    G.piste = G.pistes[ca]; G.piste.groupe.visible = true;
  }

  // --- Particules (étincelles) et ondes au sol ------------------------------------------------------------
  var NP = 240, P = [];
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
      p.sol = y > -0.5;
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
      if (p.sol && p.y < 0.02) { p.y = 0.02; p.vy = -p.vy * 0.3; p.vx *= 0.6; p.vz *= 0.6; }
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
    r.m.position.set(x, y === undefined ? 0.03 : y, z); r.t = 0; r.max = taille || 1; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  // Coordonnées de la simulation (x, d).
  S.onde = function (x, d, couleur, taille) { onde(x * K, -d * K, couleur, taille); };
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
  // Réglages selon la forme de l'écran : champ (fov), plongée (el), hauteur des pieds du joueur à l'écran
  // (yP, de 0 en haut à 1 en bas), demi-largeur à montrer à sa hauteur (W, m) dans bx (de −1 à 1), et
  // mètres de couloir à voir devant lui (Av) sous le haut de l'écran (yHaut).
  var cadre = { cle: '', dc: 25, el: 1, lead: 5, z: 0, pret: false, ppm: 0, devant: 0 };
  function profil() {
    var l = R.l, h = R.h, tactile = document.body.classList.contains('tactile');
    if (l < h * 0.9) return { fov: 50, el: 57 * PI / 180, yP: 0.665, W: 6.05, bx: 1 - 2 * 14 / l, Av: 12, yHaut: 0.15 };
    if (tactile) {
      // Couché : le couloir entre la croix (à gauche) et les boutons (à droite).
      var marge = h <= 520 ? 176 : 214;
      return { fov: 46, el: (h <= 520 ? 44 : 48) * PI / 180, yP: h <= 520 ? 0.6 : 0.64, W: 6.05, bx: borne(1 - 2 * marge / l, 0.45, 0.92), Av: 11, yHaut: h <= 520 ? 0.18 : 0.14 };
    }
    return { fov: 42, el: 50 * PI / 180, yP: 0.68, W: 6.5, bx: 0.9, Av: 16, yHaut: 0.13 };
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
      // Le joueur (z = 0) à la hauteur yP : l'avance du point visé, par dichotomie.
      var lo = -dc, hi = dc;
      for (var i = 0; i < 32; i++) { var mi = (lo + hi) / 2; poser(dc, mi, p.el); if (yEcran(0, 0, 0) < p.yP) lo = mi; else hi = mi; }
      poser(dc, hi, p.el);
      return hi;
    }
    var lo = 3, hi = 160;
    for (var it = 0; it < 32; it++) {
      var mi = (lo + hi) / 2;
      placer(mi);
      var ok = xEcran(p.W, 0, 0) <= p.bx && yEcran(0, 0, -p.Av) >= p.yHaut;
      if (ok) hi = mi; else lo = mi;
    }
    cadre.dc = hi; cadre.el = p.el; cadre.lead = placer(hi);
    // Mesures (pour les essais) : pixels par mètre à la hauteur du joueur, mètres visibles devant lui.
    cadre.ppm = (xEcran(1, 0, 0) - xEcran(0, 0, 0)) * R.l / 2;
    var a = 0, b = 200;
    for (it = 0; it < 30; it++) { var m = (a + b) / 2; if (yEcran(0, 0, -m) >= p.yHaut) a = m; else b = m; }
    cadre.devant = a;
    R.scene.fog.near = cadre.dc * 0.9; R.scene.fog.far = cadre.dc + 70;
  }
  S.mesures = function () { cadrer(); return { dc: +cadre.dc.toFixed(2), ppm: +cadre.ppm.toFixed(1), devant: +cadre.devant.toFixed(1), lead: +cadre.lead.toFixed(2) }; };
  var secousse = { f: 0 };
  function placerCamera(zCible, dt, saut) {
    cadrer();
    if (!cadre.pret || saut) { cadre.z = zCible; cadre.pret = true; }
    var ec = zCible - cadre.z, f = Math.min(1, (dt || 0.016) * (Math.abs(ec) > 5 ? 9 : 6));
    cadre.z += ec * f;
    var cam = R.camera, el = cadre.el, dc = cadre.dc, z0 = cadre.z - cadre.lead;
    cam.position.set(0, Math.sin(el) * dc, z0 + Math.cos(el) * dc);
    cam.lookAt(0, 0, z0);
    if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranCoureur = function (e, c) { var p = G.coureurs[c]; return p && p.g.visible ? ecran(p.px, p.g.position.y + 2.0, p.pz) : null; };
  S.ecranPoint = function (x, d, h) { return ecran(x * K, h || 0.6, -d * K); };
  // Étiquette du pseudo (52-noms) : au-dessus du casque, là où le cadet est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.coureurs[c];
    if (!p || !p.g.visible || p.cache) return null;
    var q = ecran(p.px, p.g.position.y + 2.25, p.pz);
    // Un cadet loin devant passe sous la bande des places : son étiquette s'efface plutôt que de la couvrir.
    if (q && q.y < (R.h <= 520 ? 44 : 100)) return null;
    return q;
  };

  // --- Coureurs ------------------------------------------------------------------------------------------
  function majCoureurs(e, prec, alpha, moi, t, dt) {
    var k = e.k, kd = k - 1 + alpha, Pst = O.piste(e.ca), pist = G.piste;
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.coureurs[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.cache = false;
      if (!vis) { p.g.visible = false; continue; }
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var x = e.px[c], d = e.pd[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], d0 = prec.pd[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(d - d0) < 1500) { x = x0 + (x - x0) * alpha; d = d0 + (d - d0) * alpha; }
      }
      var wx = x * K, wz = -d * K, hy = 0, echelle = 1;
      var culbute = e.cu[c] > k, charge = e.ch[c] > k && !culbute, enAir = e.sf[c] > k && !culbute;
      var rate = e.rt[c] > 0, arrive = e.ar[c] > 0;
      p.combi.emissive.setHex(0x000000);
      // Arrivé : il glisse vers sa capsule et y entre.
      if (arrive && pist) {
        var ta = (kd - e.ar[c]) * O.TICK / 1000, cap = pist.capsules[borne((e.pl[c] || 1) - 1, 0, 7)];
        var f = lisse(ta / 0.7);
        wx += (cap.x - wx) * f; wz += (cap.z + 0.55 - wz) * f;
        if (ta > 0.72) { p.g.visible = false; p.cache = true; p.px = wx; p.pz = wz; continue; }
        echelle = 1 - 0.25 * f;
      }
      p.g.visible = true;
      var dx = wx - p.px, dz = wz - p.pz, dist = Math.sqrt(dx * dx + dz * dz);
      if (dist > 3) dist = 0;
      p.px = wx; p.pz = wz;
      var v = dt > 0 ? dist / dt : 0;
      p.vitesse += (v - p.vitesse) * Math.min(1, dt * 10);
      // Cap : là où il veut aller ; pendant une culbute, le sens où on l'a poussé ; arrivé, vers sa capsule.
      var cible = p.cap;
      if (arrive) { if (dist > 0.001) cible = Math.atan2(dx, dz); }
      else if (culbute) { if (e.vx[c] || e.vd[c]) cible = Math.atan2(e.vx[c], -e.vd[c]); }
      else if (e.dx[c] || e.dd[c]) cible = Math.atan2(e.dx[c], -e.dd[c]);
      var ec = cible - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * (culbute ? 30 : charge ? 25 : 12));
      p.dir.rotation.set(0, p.cap, 0);
      p.pivot.rotation.set(0, 0, 0);
      var gravite = !rate && O.sansGravite(Pst, e.px[c], e.pd[c]);
      if (rate) {
        // Raté : chute dans le vide (il tombe et rapetisse), ou décharge (étincelles, il clignote puis disparaît).
        var ft = (kd - (e.rt[c] - O.RATE)) * O.TICK / 1000;
        if (e.rs[c] === 1) {
          hy = -4.9 * ft * ft - 0.3 * ft;
          echelle = Math.max(0.05, 1 - ft * 0.7);
          p.pivot.rotation.x = ft * 4; p.pivot.rotation.z = ft * 2.2;
          if (ft > 1.05) { p.g.visible = false; p.cache = true; continue; }
        } else {
          var flash = Math.sin(ft * 60) > 0;
          p.combi.emissive.setHex(flash ? 0x3fa8ff : 0x000000);
          wx += (Math.random() - 0.5) * 0.06; wz += (Math.random() - 0.5) * 0.06;
          p.pivot.rotation.z = Math.sin(ft * 47) * 0.15;
          echelle = ft > 0.75 ? Math.max(0.02, 1 - (ft - 0.75) / 0.3) : 1;
          if (Math.random() < dt * 30) emettre(wx, 0.6 + Math.random() * 1.2, wz, Math.random() < 0.5 ? 0xbff0ff : 0x6fd0ff, 1, 1.2, 0.3, 2);
          if (ft > 1.05) { p.g.visible = false; p.cache = true; continue; }
        }
        poseChute(p, t, c);
      } else if (culbute) {
        // Culbute de dessin animé : un saut, un tour complet en avant, et il retombe sur ses pieds.
        var q = borne(1 - (e.cu[c] - kd) / O.CULBUTE, 0, 1);
        p.pivot.rotation.x = q * PI * 2;
        hy = Math.sin(q * PI) * 0.45;
        p.torse.rotation.set(0.4, 0, 0); p.brasG.rotation.set(-2.6, 0, 0.4); p.brasD.rotation.set(-2.6, 0, -0.4);
        p.jambeG.rotation.x = -1.2; p.jambeD.rotation.x = -1.0;
        p.corps.position.y = -0.72;
      } else if (enAir) {
        var duree = Math.max(1, e.sf[c] - e.sa[c]), qa = borne((kd - e.sa[c]) / duree, 0, 1);
        hy = Math.sin(qa * PI) * (duree > O.SAUT ? 1.45 : 1.0);
        p.torse.rotation.set(0.25, 0, 0);
        p.brasG.rotation.set(-2.3 + qa * 0.8, 0, 0.35); p.brasD.rotation.set(-2.0 + qa * 0.6, 0, -0.35);
        p.jambeG.rotation.x = -1.0 + qa * 0.5; p.jambeD.rotation.x = 0.35 - qa * 0.3;
        p.corps.position.y = -0.72;
      } else if (gravite && !arrive) {
        // Sans gravité : il flotte un peu au-dessus du sol et nage dans l'air.
        hy = 0.3 + Math.sin(t * 2.2 + c) * 0.12;
        p.phase += dt * 3;
        var sg = Math.sin(p.phase);
        p.torse.rotation.set(0.35, 0, 0);
        p.brasG.rotation.set(-1.4 + sg * 0.6, 0, 0.7); p.brasD.rotation.set(-1.4 - sg * 0.6, 0, -0.7);
        p.jambeG.rotation.x = 0.3 + sg * 0.4; p.jambeD.rotation.x = 0.3 - sg * 0.4;
        p.corps.position.y = -0.72;
      } else {
        var marche = Math.min(1, p.vitesse / 2.3);
        p.phase += dt * (4 + p.vitesse * 3.4);
        var s = Math.sin(p.phase);
        if (charge) {
          // Coup d'épaule : penché en avant, l'épaule en avant, les bras serrés.
          p.torse.rotation.set(0.6, 0.35, 0);
          p.brasG.rotation.set(0.5, 0, 0.15); p.brasD.rotation.set(-0.9, 0, -0.5);
          p.jambeG.rotation.x = 0.9; p.jambeD.rotation.x = -0.7;
          p.corps.position.y = -0.72 + 0.05;
        } else {
          p.torse.rotation.set(0.1 + 0.18 * marche, 0, 0);
          p.jambeG.rotation.x = s * 0.85 * marche; p.jambeD.rotation.x = -s * 0.85 * marche;
          p.brasG.rotation.set(-s * 0.8 * marche, 0, 0.1); p.brasD.rotation.set(s * 0.8 * marche, 0, -0.1);
          p.corps.position.y = -0.72 + Math.abs(s) * 0.06 * marche;
        }
      }
      p.tete.rotation.set(0, 0, 0);
      p.g.position.set(wx, hy, wz);
      p.g.scale.setScalar(echelle);
      // Étoiles de la culbute, traînées de la charge et du turbo, bulle de protection.
      p.etoiles.visible = culbute;
      if (culbute) { p.etoiles.rotation.y += dt * 7; }
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - kd) / O.CHARGE_DUREE, 0, 1) + 0.15;
      var turbo = !rate && e.tb[c] > k && !arrive;
      p.turbo.visible = turbo;
      if (turbo) p.turbo.material.opacity = 0.35 + 0.25 * Math.sin(t * 30 + c);
      var protege = !rate && e.pp[c] > k;
      p.protege.visible = protege;
      if (protege) { p.protege.material.opacity = 0.1 + 0.08 * Math.sin(t * 14); p.protege.scale.setScalar(1 + 0.04 * Math.sin(t * 9)); }
      var estMoi = c === moi;
      var auSol = !(rate && e.rs[c] === 1) && !arrive;
      p.anneau.visible = auSol && !culbute;
      p.anneau.position.y = 0.02 - hy;
      p.anneau.scale.setScalar(estMoi ? 1.1 + 0.08 * Math.sin(t * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.lueur.visible = auSol; p.lueur.position.y = 0.016 - hy;
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.5 : 0.32;
      p.ombre.visible = auSol; p.ombre.position.y = 0.012 - hy;
      p.ombre.scale.setScalar(1 / Math.max(0.3, 1 + hy * 0.25));
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
      if (turbo && Math.random() < dt * 25) emettre(wx, 0.1, wz, 0xffc21f, 1, 0.5, 0.3, 3);
    }
  }
  function poseChute(p, t, c) {
    p.torse.rotation.set(-0.3, 0, 0);
    p.brasG.rotation.set(-2.8 + Math.sin(t * 20 + c) * 0.4, 0, 0.6); p.brasD.rotation.set(-2.8 - Math.sin(t * 20 + c) * 0.4, 0, -0.6);
    p.jambeG.rotation.x = Math.sin(t * 18) * 0.6; p.jambeD.rotation.x = -Math.sin(t * 18) * 0.6;
    p.corps.position.y = -0.72;
  }

  // --- Capsules de la baie : chaque arrivé monte dans la sienne, l'écoutille se ferme, elle décolle --------
  function majCapsules(e, kd, t, dt) {
    var pist = G.piste; if (!pist) return;
    var qui = [-1, -1, -1, -1, -1, -1, -1, -1];
    for (var c = 0; c < e.nc; c++) {
      if (!e.ac[c] || !e.ar[c] || !e.pl[c]) continue;
      var i = borne(e.pl[c] - 1, 0, 7);
      if (qui[i] < 0 || e.ar[c] < e.ar[qui[i]]) qui[i] = c;
    }
    pist.capsules.forEach(function (cp, i) {
      var c2 = qui[i];
      if (c2 < 0 || e.ph === 0) {
        cp.corps.position.set(0, 0, 0); cp.corps.rotation.set(0, 0, 0); cp.corps.visible = true;
        cp.trappe.rotation.x = -1.7; cp.voyant.material.color.setHex(Math.sin(t * 3 + i) > -0.2 ? 0x5dff9a : 0x1f5a36); cp.flamme.visible = false; cp.lance = 0;
        return;
      }
      var ta = (kd - e.ar[c2]) * O.TICK / 1000;
      cp.trappe.rotation.x = -1.7 * (1 - lisse((ta - 0.72) / 0.22));
      cp.voyant.material.color.setHex(ta < 1.2 ? (Math.sin(t * 18) > 0 ? 0xffb020 : 0x3a2a00) : 0x222222);
      if (ta < 1.2) { cp.corps.position.set(0, 0, 0); cp.corps.rotation.set(0, 0, 0); cp.flamme.visible = false; cp.corps.visible = true; return; }
      var u = ta - 1.2;
      if (cp.lance !== e.ar[c2]) {
        cp.lance = e.ar[c2];
        onde(cp.x, cp.z, 0xffa040, 1.2);
        emettre(cp.x, 0.3, cp.z, 0xffc070, 18, 2.2, 0.6, 3);
        if (G.surDecollage) G.surDecollage(c2);
      }
      cp.corps.position.set(0, 0.3 * u + 3.2 * u * u, -1.6 * u * u);
      cp.corps.rotation.x = -0.35 * Math.min(1, u);
      cp.corps.visible = u < 4;
      cp.flamme.visible = cp.corps.visible;
      cp.flamme.scale.set(1, 0.8 + 0.4 * Math.random() + u * 0.4, 1);
      if (cp.corps.visible && Math.random() < dt * 30) emettre(cp.x, cp.corps.position.y + 0.4, cp.z + cp.corps.position.z, 0xffb060, 1, 0.8, 0.4, -1);
    });
  }

  // --- Rail de la course (à droite de l'écran) : un point par coureur, de bas (départ) en haut (arrivée) ----
  var RAIL = { el: null, points: [], sas: [], ca: -1, n: 0 };
  function majRail(e, moi) {
    var z = RAIL.el || (RAIL.el = document.getElementById('rail'));
    if (!z) return;
    var Pst = O.piste(e.ca), c, i;
    if (RAIL.ca !== e.ca) {
      RAIL.ca = e.ca;
      RAIL.sas.forEach(function (s) { if (s.parentNode) s.parentNode.removeChild(s); });
      RAIL.sas = [];
      for (i = 1; i < Pst.sas.length; i++) {
        var s = F.creer('i', 'rail-sas'); s.style.top = ((1 - Pst.sas[i] / Pst.long) * 100).toFixed(2) + '%';
        z.appendChild(s); RAIL.sas.push(s);
      }
    }
    for (i = 0; i < RAIL.sas.length; i++) {
      var fait = moi >= 0 && e.ss[moi] >= i + 1;
      if (RAIL.sas[i].fait !== fait) { RAIL.sas[i].fait = fait; RAIL.sas[i].className = 'rail-sas' + (fait ? ' fait' : ''); }
    }
    for (c = 0; c < O.CAMPS; c++) {
      var pt = RAIL.points[c];
      if (!pt) { pt = RAIL.points[c] = F.creer('b', 'rail-pt'); pt.f = -1; pt.cle = ''; z.appendChild(pt); }
      var vis = c < e.nc && !!e.ac[c];
      if (!vis) { if (pt.style.display !== 'none') pt.style.display = 'none'; continue; }
      if (pt.style.display === 'none') pt.style.display = '';
      var f = e.ar[c] ? 1 : borne(O.avancee(e, Pst, c) / Pst.long, 0, 1);
      if (Math.abs(f - pt.f) > 0.002) { pt.f = f; pt.style.top = ((1 - f) * 100).toFixed(2) + '%'; }
      var cle = F.couleur(e, c) + '|' + (c === moi);
      if (pt.cle !== cle) { pt.cle = cle; pt.style.background = F.css(F.couleur(e, c)); pt.className = 'rail-pt' + (c === moi ? ' moi' : ''); }
    }
  }

  // --- Boutons : grisés quand le saut ou la charge ne sont pas possibles --------------------------------------
  var boutons = { saut: null, charge: null };
  function majBoutons(e, moi) {
    var k = e.k + 1;
    var enJeu = moi >= 0 && e.ph === 1 && O.enCourse(e, moi);
    var bs = boutons.saut || (boutons.saut = document.getElementById('act-saut'));
    var bc = boutons.charge || (boutons.charge = document.getElementById('act-charge'));
    var occupe = !enJeu || e.cu[moi] > k || e.ch[moi] > k;
    var a1 = occupe || e.sf[moi] > k || e.sr[moi] > k, a2 = occupe || e.sf[moi] > k || e.cr[moi] > k;
    if (bs && bs.classList.contains('attente') !== a1) bs.classList.toggle('attente', a1);
    if (bc && bc.classList.contains('attente') !== a2) bc.classList.toggle('attente', a2);
  }
  // Saut demandé un peu trop tôt (encore en l'air) : gardé 0,16 s, puis envoyé dès qu'il est possible.
  var sautGarde = 0;
  S.garderSaut = function () { sautGarde = performance.now(); };
  function relancerSaut() {
    if (!sautGarde) return;
    if (performance.now() - sautGarde > 160) { sautGarde = 0; return; }
    if (!S.sautPossible || !S.sautPossible()) return;
    sautGarde = 0;
    F.jeu.action('saut');
  }

  // --- Suivi de la caméra ---------------------------------------------------------------------------------
  // Le point suivi : le joueur ; arrivé, sa capsule (2,6 s), puis le premier coureur encore en course.
  function zSuivi(e, moi, kd) {
    var pist = G.piste, c, meilleur = -1, a = -1e9;
    if (moi >= 0 && e.ac[moi]) {
      var p = G.coureurs[moi];
      // Raté : la caméra regarde la chute, puis file vers le sas où le coureur va réapparaître.
      if (!e.ar[moi]) {
        var vers = e.rt[moi] && (kd - (e.rt[moi] - O.RATE)) * O.TICK / 1000 > 0.7;
        return { z: vers ? -(O.piste(e.ca).sas[e.ss[moi]] + O.RETOUR) * K : p.pz, rapide: false };
      }
      if ((kd - e.ar[moi]) * O.TICK / 1000 < 2.6 && pist) return { z: pist.capsules[borne(e.pl[moi] - 1, 0, 7)].z + 1.2, rapide: false };
    }
    var Pst = O.piste(e.ca);
    for (c = 0; c < e.nc; c++) if (e.ac[c] && !e.ar[c]) { var av = O.avancee(e, Pst, c); if (av > a) { a = av; meilleur = c; } }
    if (meilleur >= 0) return { z: G.coureurs[meilleur].pz || -a * K, rapide: false };
    return { z: pist ? pist.capsules[0].z + 1.2 : 0, rapide: false };
  }

  // --- Ambiance : lumière d'alerte ------------------------------------------------------------------------
  function ambiance(t) {
    var s = Math.max(0, Math.sin(t * 3.2));
    G.alarme.intensity = 0.18 + 0.85 * s * s;
  }

  var PS = { ca: -1 };
  function suivrePiste(e) { if (e.ca !== PS.ca) { PS.ca = e.ca; choisirPiste(e.ca); cadre.pret = false; RAIL.ca = -1; } }
  function relDe(e, kd) { return kd - (e.ph === 0 ? e.tf : e.t0); }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { PS.ca = -1; cadre.cle = ''; cadre.pret = false; RAIL.ca = -1; if (e) suivrePiste(e); };
  S.quitter = function () { sautGarde = 0; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var t = performance.now() / 1000, moi = M ? M.moi : -1, kd = e.k - 1 + alpha;
    suivrePiste(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majCoureurs(e, prec, alpha, moi, t, dt);
    var zs = zSuivi(e, moi, kd);
    placerCamera(zs.z, dt, false);
    if (G.piste) G.piste.maj({ rel: relDe(e, kd), t: t, dt: dt, e: e, moi: moi, kk: kd });
    majCapsules(e, kd, t, dt);
    majParticules(dt); majOndes(dt);
    ambiance(t);
    majBoutons(e, moi);
    majRail(e, moi);
    relancerSaut();
  };

  // --- Menus : une course entre robots derrière les écrans -------------------------------------------------
  var demo = { s: null, acc: 0, graine: 7 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 40; k++) demo.s.avancer([]);
    demo.acc = 0; PS.ca = -1; cadre.pret = false;
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2 || (demo.s.etat.pa && demo.s.etat.k > demo.s.etat.pa + 60)) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, t = performance.now() / 1000, alpha = demo.acc / tickS, kd = e.k - 1 + alpha;
    suivrePiste(e);
    majCoureurs(e, demo.s.prec, alpha, -1, t, dt);
    placerCamera(zSuivi(e, -1, kd).z, dt, false);
    if (G.piste) G.piste.maj({ rel: relDe(e, kd), t: t, dt: dt, e: e, moi: -1, kk: kd });
    majCapsules(e, kd, t, dt);
    majParticules(dt); majOndes(dt);
    ambiance(t);
  };

  // --- Affiche (window.JEL_AFFICHE) --------------------------------------------------------------------------
  // Une course entre robots rejouée jusqu'au meilleur moment : la fin du couloir, un cadet au premier plan
  // et d'autres juste devant lui (un en l'air si possible), les capsules au fond. Caméra basse derrière lui.
  var AFFICHE = S.AFFICHE = { graine: 20261220, carte: 'pont' };   // S.AFFICHE : pour les essais de cadrage
  function simAffiche() {
    return new TR.Simulation(SIM, AFFICHE.graine, { mode: 'chacun8', carte: AFFICHE.carte, camps: 8, ctl: [3, 2, 3, 2, 3, 2, 3, 2] });
  }
  // Rien entre la caméra (5 à 6 m derrière le cadet) et lui : ni porte, ni arche de sas, ni caisse ou pylône
  // dans l'axe, et le cadet sur le sol (pas au bord d'un trou qu'on prendrait pour une chute).
  function vueDegagee(Pst, x, d) {
    var i, p;
    for (i = 1; i < Pst.sas.length; i++) if (Pst.sas[i] > d - 6500 && Pst.sas[i] < d + 800) return false;
    for (i = 0; i < Pst.pieces.length; i++) {
      p = Pst.pieces[i];
      if (p.d === undefined || p.b === undefined || p.d + p.b < d - 6500 || p.d - p.b > d + 600) continue;
      if (p.s === 'p') return false;
      if ((p.s === 'm' || p.s === 'o') && Math.abs(p.x - x) < (p.a || 0) + 1500) return false;
    }
    return true;
  }
  // Le fond du ciel de l'affiche : étoiles et une grosse planète, derrière les capsules.
  function fondAffiche(z) {
    if (!G.fondAffiche) {
      var g = new T3.Group();
      var ciel = maille(D.planSol(360, 220, 30, 30), new T3.MeshBasicMaterial({ map: D.textureEtoiles(), fog: false }), 0, 30, 0);
      ciel.rotation.x = PI / 2; g.add(ciel);
      var halo = maille(new T3.PlaneGeometry(110, 110), D.additif(0x7f8cff, { opacity: 0.5, map: A.halo() }), -46, 44, 18);
      g.add(halo);
      var planete = maille(new T3.SphereGeometry(27, 48, 32), new T3.MeshLambertMaterial({ color: 0x6a74d0, emissive: 0x141838, fog: false }), -46, 44, 20);
      g.add(planete);
      R.scene.add(g); G.fondAffiche = g;
    }
    G.fondAffiche.position.z = z;
  }
  S.affiche = function () {
    S.modeAffiche = true;
    var s = simAffiche(), e = s.etat, Pst = null, best = { sc: -1, k: 0, c: 0 }, k, c, o;
    for (k = 0; k < 3000; k++) {
      s.avancer([]); e = s.etat;
      if (e.ph !== 1) { if (e.ph > 1) break; continue; }
      Pst = Pst || O.piste(e.ca);
      var fini = false;
      for (c = 0; c < e.nc; c++) if (e.ar[c]) fini = true;
      if (fini) break;
      for (c = 0; c < e.nc; c++) {
        if (!O.enCourse(e, c)) continue;
        var reste = Pst.long - e.pd[c];
        if (reste < 14000 || reste > 36000 || !vueDegagee(Pst, e.px[c], e.pd[c])) continue;
        var n = 0, air = 0, cache = false;
        for (o = 0; o < e.nc; o++) {
          if (o === c || !O.enCourse(e, o)) continue;
          var dd = e.pd[o] - e.pd[c], dx = Math.abs(e.px[o] - e.px[c]);
          // Un coureur juste devant, dans l'axe, cacherait le héros ou serait caché par lui.
          if (dd > -4000 && dd < 3000 && dx < 1100) cache = true;
          if (dd > 1500 && dd < 10000 && dx < 4200 && dx >= 1100) { n++; if (O.enLAir(e, o, e.k)) air = 1; }
        }
        if (cache) continue;
        var sc2 = n + air * 1.5 + (O.enLAir(e, c, e.k) ? 1.2 : 0) + (e.tb[c] > e.k ? 0.4 : 0);
        if (sc2 > best.sc) best = { sc: sc2, k: e.k, c: c };
      }
    }
    s = simAffiche();
    while (s.etat.k < best.k) s.avancer([]);
    e = s.etat;
    var t = performance.now() / 1000;
    suivrePiste(e);
    // Les cadets se tournent peu à peu vers leur course : on laisse passer quelques images pour qu'ils
    // regardent bien vers les capsules.
    for (var i = 0; i < 12; i++) majCoureurs(e, null, 1, -1, t + i * 0.1, 0.1);
    if (G.piste) G.piste.maj({ rel: relDe(e, e.k), t: t, dt: 0.016, e: e, moi: -1, kk: e.k });
    majCapsules(e, e.k, t, 0.016);
    ambiance(0.5);
    // Caméra de trois quarts, du côté du milieu du couloir, un peu au-dessus des casques.
    var h = G.coureurs[best.c], cam = R.camera, V = AFFICHE.vue || [46, 2.7, 6.6, 0.9, -14, 0.8, 0.7];
    var cote = h.px > 0 ? -1 : 1;
    cadrer();
    cam.fov = V[0]; cam.aspect = R.l / R.h; cam.updateProjectionMatrix();
    cam.position.set(h.px + cote * V[5], V[1], h.pz + V[2]);
    cam.lookAt(h.px * V[6], V[3], h.pz + V[4]);
    cam.updateMatrixWorld();
    fondAffiche(G.piste ? G.piste.capsules[0].z - 95 : h.pz - 120);
    R.scene.fog.near = 14; R.scene.fog.far = 80;
    G.hemi.intensity = 2.0; G.lampe.intensity = 1.8;
    S.afficheInfo = best;
  };
})();
