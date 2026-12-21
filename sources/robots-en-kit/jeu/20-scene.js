/*
 * 20-scene (Robots en Kit) : la scène 3D (Three.js réduit, bloc fete-three).
 * Un atelier de robots, la nuit : sol de béton, étagères et leurs bacs de pièces, établis des équipes où un
 * robot prend forme à chaque pièce posée ; autour, le grand hangar (formes dans 18-decor, outils dans 15-atelier).
 * Les mécaniciens portent la salopette de leur équipe ; celui qui tient une pièce la porte devant lui.
 *
 * Caméra : du côté de l'établi du joueur (son établi est en bas de l'écran), en plongée. Elle montre tout
 * l'atelier quand il tient assez grand à l'écran ; sinon (téléphone tenu droit), elle suit le joueur sans
 * tourner, et une flèche au bord de l'écran montre son établi quand il porte une pièce et que l'établi est hors de vue.
 *
 * Interface propre au jeu (hud.html) : la carte de la commande, en grand au milieu de l'écran pendant les
 * 4 secondes où elle est montrée ; ensuite, la plaque de l'établi (combien de pièces manquent, jamais lesquelles).
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor, T = F.T;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }

  // Côté de la caméra d'une place (0 à 7) : le mur de son établi.
  function dirPlace(p) { var a = O.COTE_PLACE[p & 7] * PI * 2 / 64; return [Math.cos(a), Math.sin(a)]; }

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
    R.scene.background = new T3.Color(0x0a0b18);
    R.scene.fog = new T3.Fog(new T3.Color(0x161433), 34, 140);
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
  // Appareil lent : les étincelles des soudeurs et les animations du hangar d'abord, les ombres au prochain
  // moment calme, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, hangar, lumières ---------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xa8b4ff, 0x2a2440, 1.55); sc.add(G.hemi);
    // Lune froide par les verrières (elle porte les ombres) et lumière chaude des lampes d'atelier.
    G.lune = new T3.DirectionalLight(0xc4d0ff, 1.45); G.lune.position.set(-0.4, 1, 0.3); sc.add(G.lune);
    A.soleil(G.lune, 9.8);
    G.chaud = new T3.DirectionalLight(0xffc890, 0.75); G.chaud.position.set(0.55, 0.7, -0.5); sc.add(G.chaud);
    G.ciel = A.ciel(0x05061c, 0x2a1d55, 0x0b0a16, 330); sc.add(G.ciel);
    G.hangar = D.hangar(O.HS * K); sc.add(G.hangar.groupe);
    G.ateliers = {}; G.atelier = null;
    G.mecanos = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.mecano(); G.mecanos.push(p); sc.add(p.g); }
    construireSol();
    construireCible();
    construireParticules();
    construireOndes();
    construireSoudures();
  }

  // L'atelier (sol, étagères, établis, obstacles) d'une carte et de ses équipes : bâti une fois, gardé ensuite.
  function choisirAtelier(e) {
    var At = O.carte(e), cle = At.cle;
    if (G.atelier) G.atelier.groupe.visible = false;
    if (!G.ateliers[cle]) {
      var a = D.atelier(e, At, O.CARTES[e.ca]);
      // Couleurs des instances données tout de suite : la forme est compilée une fois pour toutes.
      var i;
      for (i = 0; i < a.lampes.count; i++) { a.lampes.setColorAt(i, coul.setHex(0x30364a)); D.placer(a.lampes, i, 0, -9, 0, 0, 0, 0, 0); }
      a.etapes.forEach(function (im) { for (var j = 0; j < im.count; j++) { im.setColorAt(j, coul.setHex(0xffffff)); D.placer(im, j, 0, -9, 0, 0, 0, 0, 0); } });
      a.feux.forEach(function (im) { for (var j = 0; j < im.count; j++) { im.setColorAt(j, coul.setHex(0xffffff)); D.placer(im, j, 0, -9, 0, 0, 0, 0, 0); } });
      a.At = At;
      G.ateliers[cle] = a; R.scene.add(a.groupe); A.prechauffer();
    }
    G.atelier = G.ateliers[cle]; G.atelier.groupe.visible = true;
    BANCS.length = 0;
    for (var t = 0; t < 8; t++) BANCS.push({ n: 0, change: -9, fini: -9, rate: -9, avant: 0, flash: -9, saut: 0 });
  }

  // --- Pièces au sol ----------------------------------------------------------------------------------------
  var SOL = [];
  function construireSol() {
    var geoAnneau = new T3.RingGeometry(0.34, 0.46, 28);
    for (var i = 0; i < O.NSOL; i++) {
      var g = new T3.Group();
      var m = new T3.Mesh(D.geoPiece(0), D.matPiece()); m.castShadow = true; g.add(m);
      var a = maille(geoAnneau, D.additif(0xffffff, { opacity: 0.6 }), 0, 0.02, 0); a.rotation.x = -PI / 2; g.add(a);
      var h = maille(new T3.PlaneGeometry(1.3, 1.3), D.additif(0xffffff, { map: A.halo(), opacity: 0.5 }), 0, 0.015, 0); h.rotation.x = -PI / 2; g.add(h);
      g.visible = false; R.scene.add(g);
      SOL.push({ g: g, m: m, anneau: a, halo: h, sorte: -1, x: 0, z: 0, roule: 0, rot: (i * 1.7) % (PI * 2) });
    }
  }
  function majSol(e, prec, alpha, maintenant) {
    var k = e.k, kk = k + alpha, C = F.pieces.COULEURS;
    for (var i = 0; i < O.NSOL; i++) {
      var q = SOL[i], s = e.sk[i];
      q.g.visible = s >= 0 && e.ph !== O.PH_CHOIX;
      if (!q.g.visible) { q.sorte = -1; continue; }
      if (s !== q.sorte) {
        q.sorte = s; q.m.geometry = D.geoPiece(s);
        q.anneau.material.color.setHex(C[s]); q.halo.material.color.setHex(C[s]);
      }
      var x = e.sx[i], y = e.sy[i];
      if (prec && prec.sk && prec.sk[i] === s && prec.man === e.man && Math.abs(x - prec.sx[i]) < 1500 && Math.abs(y - prec.sy[i]) < 1500) {
        x = prec.sx[i] + (x - prec.sx[i]) * alpha; y = prec.sy[i] + (y - prec.sy[i]) * alpha;
      }
      var wx = x * K, wz = y * K, dx = wx - q.x, dz = wz - q.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 2) q.roule += d / 0.22;
      q.x = wx; q.z = wz;
      // Elle vient de tomber : elle rebondit un peu, et personne ne peut encore la prendre (anneau qui clignote).
      var attente = k < e.sa[i], depuis = O.SOL_DUREE - (e.sf[i] - kk);
      var saut = depuis < 12 ? Math.abs(Math.sin(depuis / 12 * PI * 1.5)) * 0.4 * (1 - depuis / 12) : 0;
      q.g.position.set(wx, 0, wz);
      q.m.position.y = 0.26 + saut + Math.sin(maintenant * 2.2 + i) * 0.03;
      q.m.rotation.set(-0.35 + q.roule * 0.3, q.rot + maintenant * 0.6, 0);
      q.m.scale.setScalar(1.1);
      // Bientôt disparue : elle clignote (3 dernières secondes).
      var reste = e.sf[i] - kk;
      q.m.visible = reste > 60 || Math.sin(maintenant * (reste > 25 ? 12 : 22)) > -0.2;
      q.anneau.material.opacity = attente ? (Math.sin(maintenant * 26) > 0 ? 0.9 : 0.25) : 0.55 + 0.2 * Math.sin(maintenant * 4 + i);
      q.anneau.scale.setScalar(1 + 0.08 * Math.sin(maintenant * 4 + i));
    }
  }
  S.disparu = function (e, slot, sorte) {
    var q = SOL[slot];
    if (!q) return;
    emettre(q.x, 0.3, q.z, 0xc8cde0, 10, 0.7, 0.55, -0.6);
    emettre(q.x, 0.3, q.z, F.pieces.COULEURS[sorte] || 0xffffff, 5, 0.9, 0.4, 3);
  };

  // --- Cible du geste (Prendre / Poser) : un anneau autour de ce que le bouton ferait ---------------------------
  function construireCible() {
    G.cible = maille(new T3.RingGeometry(0.88, 1, 48), D.additif(0xffffff, { opacity: 0.8 }), 0, 0.03, 0);
    G.cible.rotation.x = -PI / 2; G.cible.visible = false; G.cible.renderOrder = 2;
    R.scene.add(G.cible);
  }
  function majCible(e, moi, maintenant, g) {
    var C = G.cible, At = G.atelier && G.atelier.At;
    C.visible = false;
    if (!At || moi < 0 || e.ph !== 1 || !g || !g[0] || e.cu[moi] > e.k) return;
    var x, y, z, r, couleur = 0xffffff;
    if (g[0] === 1) {
      var b = At.bt, i = g[1] * 7;
      x = b[i] * K; z = b[i + 1] * K; y = G.atelier.ETABLI_H + 0.03; r = Math.max(b[i + 2], b[i + 3]) * K + 0.25; couleur = F.couleurEquipe(g[1]);
    } else if (g[0] === 2 || g[0] === 5) {
      var kb = At.kb, j = g[1] * 5;
      x = kb[j] * K; z = kb[j + 1] * K; y = G.atelier.H + 0.34; r = Math.max(kb[j + 2], kb[j + 3]) * K + 0.12; couleur = F.pieces.COULEURS[kb[j + 4]];
    } else if (g[0] === 4) {
      var q = SOL[g[1]]; x = q.x; z = q.z; y = 0.03; r = 0.6; couleur = F.pieces.COULEURS[e.sk[g[1]]];
    } else return;
    C.visible = true;
    C.position.set(x, y, z);
    C.scale.setScalar(r * (1 + 0.06 * Math.sin(maintenant * 7)));
    C.material.color.setHex(A.melange(couleur, 0xffffff, 0.35));
    C.material.opacity = 0.65 + 0.25 * Math.sin(maintenant * 7);
  }

  // --- Particules (étincelles, confettis, fumée) et ondes au sol ----------------------------------------------
  var NP = 260, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.05, 0), D.additif(0xffffff, { opacity: 1 }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  // gravite négative : la particule monte (fumée).
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.6 + Math.random() * 1.2);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 1.0; p.g = gravite === undefined ? 7 : gravite;
      if (p.g < 0) { p.vy = force * 0.4; p.s *= 2.2; }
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
      if (p.g < 0) { p.vx *= 0.96; p.vz *= 0.96; }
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

  // --- Soudeurs du hangar : éclairs blancs et gerbes d'étincelles sur les robots géants ---------------------------
  var SOUD = [];
  function construireSoudures() {
    var geo = new T3.PlaneGeometry(2.2, 2.2);
    G.hangar.soudures.forEach(function (s) {
      var m = maille(geo, D.additif(0xfff0c8, { map: A.halo(), opacity: 0 }), s[0], s[1], s[2]);
      R.scene.add(m);
      SOUD.push({ m: m, x: s[0], y: s[1], z: s[2], prochain: s[3] * 0.7, jusqua: 0 });
    });
  }
  function majSoudures(maintenant) {
    for (var i = 0; i < SOUD.length; i++) {
      var s = SOUD[i];
      if (maintenant > s.prochain) { s.jusqua = maintenant + 0.6 + Math.random() * 1.4; s.prochain = s.jusqua + 0.8 + Math.random() * 2.5; }
      var actif = maintenant < s.jusqua;
      s.m.material.opacity = actif ? 0.45 + 0.5 * Math.random() : 0;
      s.m.quaternion.copy(R.camera.quaternion);
      if (actif && A.qualite > 0 && Math.random() < 0.5) emettre(s.x, s.y, s.z, Math.random() < 0.5 ? 0xffd27a : 0xffffff, 1, 1.1, 0.45, 9);
    }
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 30;                                  // un mécanicien doit faire au moins une vingtaine de pixels de large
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
    var cle = l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.1 : 0.95;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = O.HS * K + 0.35, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, 0.9, j * H]); }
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
      var dd = d * 0.92, hz = Math.cos(el * 0.9) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur, sans sortir de l'atelier plus qu'il ne faut. Bornes séparées sur le côté
      // (axe p) et en profondeur (axe u) ; en profondeur, on suit au moins autant que sur le côté.
      var cible = moi >= 0 && e.ac[moi] ? G.mecanos[moi] : null, fx = cible ? cible.px : 0, fz = cible ? cible.pz : 0;
      var px = -u[1], pz = u[0], bord = O.HS * K + 1.4;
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
  // Côté de la caméra (vers le bas de l'écran) pour le joueur moi : le mur de l'établi de son équipe.
  S.cote = function (e, moi) { return dirPlace(moi >= 0 && e.ac[moi] ? e.tp[e.eq[moi]] : 0); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranCoureur = function (e, c) { var p = G.mecanos[c]; return ecran(p.px, p.g.position.y + 2.2, p.pz); };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  // Au-dessus du robot de l'établi d'une équipe.
  S.ecranEtabli = function (e, t) {
    var b = G.atelier && G.atelier.bancs[t];
    return b ? ecran(b.x, b.y + 1.5, b.z) : null;
  };
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, là où le mécanicien est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.mecanos[c];
    if (!p || !p.g.visible) return null;
    var q = ecran(p.px, p.g.position.y + 2.45, p.pz);
    // Mécanicien hors de l'écran : pas d'étiquette ; près d'un bord : l'étiquette reste entière dans l'écran.
    if (!q || q.x < -20 || q.x > R.l + 20 || q.y < 0 || q.y > R.h) return null;
    q.x = Math.max(58, Math.min(R.l - 58, q.x));
    return q;
  };

  // --- Mécaniciens -----------------------------------------------------------------------------------------
  function majMecanos(e, prec, alpha, moi, maintenant, dt) {
    var k = e.k, kk = k + alpha, sansOmbres = A.sansOmbres();
    for (var c = 0; c < O.CAMPS; c++) {
      var p = G.mecanos[c], vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      p.g.visible = vis;
      if (!vis) continue;
      D.habiller(p, F.couleur(e, c), e.st[c]);
      D.porter(p, e.ph === 1 || e.ph === 2 ? e.pk[c] : -1);
      var x = e.px[c], y = e.py[c];
      if (prec && prec.px && prec.man === e.man && prec.ph === e.ph) {
        var x0 = prec.px[c], y0 = prec.py[c];
        if (Math.abs(x - x0) < 1500 && Math.abs(y - y0) < 1500) { x = x0 + (x - x0) * alpha; y = y0 + (y - y0) * alpha; }
      }
      var wx = x * K, wz = y * K;
      var culbute = e.cu[c] > k, charge = e.ch[c] > k && !culbute, porteur = e.pk[c] >= 0;
      var etourdi = !culbute && e.cr[c] > k && e.cr[c] === e.cu[c] + O.ETOURDI && k < e.cu[c] + 24;
      var geste = !culbute && !charge && e.gk[c] > k ? borne((e.gk[c] - kk) / O.GESTE, 0, 1) : 0;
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
        p.torse.rotation.set(0.4, 0, 0); p.brasG.rotation.set(-2.6, 0, 0.4); p.brasD.rotation.set(-2.6, 0, -0.4);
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
          p.torse.rotation.set(0.1 + 0.16 * marche + geste * 0.45, 0, 0);
          p.jambeG.rotation.x = s * 0.85 * marche; p.jambeD.rotation.x = -s * 0.85 * marche;
          if (geste > 0) {
            // Le geste : les deux bras tendus en avant, vers le bac, l'établi ou la pièce.
            var t = Math.sin(geste * PI);
            p.brasG.rotation.set(-0.9 - 0.7 * t, 0, 0.25); p.brasD.rotation.set(-0.9 - 0.7 * t, 0, -0.25);
          } else if (porteur) { p.brasG.rotation.set(-1.15, 0, 0.42); p.brasD.rotation.set(-1.15, 0, -0.42); }
          else { p.brasG.rotation.set(-s * 0.8 * marche, 0, 0.08); p.brasD.rotation.set(s * 0.8 * marche, 0, -0.08); }
          p.corps.position.y = -0.75 + Math.abs(s) * 0.06 * marche;
        }
      }
      // La pièce portée balance un peu au rythme des pas.
      if (porteur) { p.porte.rotation.set(-0.55 + Math.sin(p.phase) * 0.08, maintenant * 0.8, 0); p.porte.position.y = 1.08 + (culbute ? 0 : Math.abs(Math.sin(p.phase)) * 0.04); }
      p.tete.rotation.z = etourdi ? Math.sin(maintenant * 9 + c) * 0.25 : 0;
      p.g.position.set(wx, hy, wz);
      // Étoiles de la culbute, qui tournent encore un instant après.
      p.etoiles.visible = culbute || etourdi;
      if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 2.25 + (culbute ? 0.1 : 0); }
      // Traînée de la charge.
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - kk) / O.CHARGE_DUREE, 0, 1) + 0.15;
      var estMoi = c === moi;
      p.anneau.visible = !culbute;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.45 : 0.3;
      p.ombre.visible = sansOmbres;
      p.ombre.position.y = 0.006 - hy;
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
    }
  }

  // --- Établis : voyants et robots en construction ----------------------------------------------------------
  var BANCS = [];
  var NOIR = 0x30364a;
  function majEtablis(e, maintenant, dt) {
    var a = G.atelier;
    if (!a) return;
    var nb = a.bancs.length, t, i;
    for (t = 0; t < nb; t++) {
      var b = a.bancs[t], B = BANCS[t], present = t < e.nt && O.equipePresente(e, t);
      var cn = present && (e.ph === 1 || e.ph === 2) ? e.cn[t] : 0, bn = present && e.ph >= 1 ? e.bn[t] : 0;
      var dFini = maintenant - B.fini, dRate = maintenant - B.rate;
      var fete = dFini < 1.6, chute = dRate < 1.3 && !fete;
      // Étapes visibles : en proportion des pièces posées (le robot entier quand la commande est complète).
      var n = cn > 0 ? Math.round(bn * 6 / cn) : 0;
      if (n !== B.n) { if (n > B.n) B.change = maintenant; B.n = n; }
      var vues = fete ? 6 : chute ? B.avant : n;
      // Le robot : debout sur l'établi ; il saute et tourne quand il s'allume, il s'effondre quand c'est raté.
      var ry = b.cap, y = b.y, rx = 0, ech = 1.35;
      if (fete) { y += Math.abs(Math.sin(dFini * 9)) * 0.3 * (1 - dFini / 1.6); ry += dFini * 9 * (1 - dFini / 1.6); }
      if (chute) { var f = Math.min(1, dRate / 0.5); rx = f * 1.2; y -= f * 0.25; }
      for (i = 0; i < 6; i++) {
        var im = a.etapes[i], pop = i === vues - 1 && !fete && !chute ? Math.max(0, 1 - (maintenant - B.change) / 0.3) : 0;
        var s = i < vues ? ech * (1 + pop * 0.35) : 0;
        D.placer(im, t, b.x, i < vues ? y : -9, b.z, rx, ry, 0, s, s, s);
      }
      // Lumières : la poitrine avec le corps, les yeux avec la tête (couleur de l'équipe ; blanches à la fête,
      // éteintes quand il tombe).
      var lum = fete ? (Math.sin(dFini * 30) > 0 ? 0xffffff : b.coul) : chute ? 0x2a2e3a : b.coul;
      for (i = 0; i < 2; i++) {
        var on = vues > (i === 0 ? 1 : 4), sf = on ? ech : 0;
        D.placer(a.feux[i], t, b.x, on ? y : -9, b.z, rx, ry, 0, sf, sf, sf);
        a.feux[i].setColorAt(t, coul.setHex(lum));
      }
      // Voyants : un par pièce de la commande, allumés pour celles qui sont posées.
      var p = a.voyants[t];
      for (i = 0; i < 6; i++) {
        var j = t * 6 + i, visible = i < cn || (fete && i < B.cnAvant) || (chute && i < B.cnAvant), c;
        if (fete) c = Math.sin(dFini * 24 + i) > 0 ? 0xffffff : b.coul;
        else if (chute) c = Math.sin(dRate * 20) > 0 ? 0xff4f5e : 0x5a1018;
        else c = i < bn ? b.coul : NOIR;
        var gros = !fete && !chute && i === bn - 1 ? 1 + Math.max(0, 1 - (maintenant - B.change) / 0.3) * 0.6 : 1;
        D.placer(a.lampes, j, p[i][0], visible ? p[i][1] : -9, p[i][2], 0, 0, 0, gros);
        a.lampes.setColorAt(j, coul.setHex(c));
      }
      if (!fete && !chute) B.cnAvant = cn;
    }
    a.etapes.forEach(function (im) { im.instanceMatrix.needsUpdate = true; });
    a.feux.forEach(function (im) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; });
    a.lampes.instanceMatrix.needsUpdate = true; if (a.lampes.instanceColor) a.lampes.instanceColor.needsUpdate = true;
  }
  S.poseEtabli = function (e, t, couleur) {
    var b = G.atelier && G.atelier.bancs[t];
    if (!b) return;
    emettre(b.x, b.y + 0.5, b.z, couleur, 9, 0.9, 0.45, 6);
    emettre(b.x, b.y + 0.5, b.z, 0xfff3a8, 4, 0.7, 0.35, 6);
    onde(b.x, b.z, couleur, 0.9, b.y + 0.02);
  };
  S.robotFini = function (e, t) {
    var b = G.atelier && G.atelier.bancs[t], B = BANCS[t];
    if (!b || !B) return;
    B.fini = performance.now() / 1000;
    var C = F.pieces.COULEURS;
    for (var i = 0; i < 4; i++) emettre(b.x, b.y + 1.2, b.z, C[(i * 3 + t) % 10], 7, 2.0, 0.9, 6);
    emettre(b.x, b.y + 1.2, b.z, 0xffffff, 8, 1.6, 0.6, 5);
    onde(b.x, b.z, b.coul, 1.6, 0.04);
  };
  S.robotRate = function (e, t) {
    var b = G.atelier && G.atelier.bancs[t], B = BANCS[t];
    if (!b || !B) return;
    B.rate = performance.now() / 1000; B.avant = Math.max(1, B.n);
    emettre(b.x, b.y + 0.6, b.z, 0x8d93a8, 12, 0.6, 0.9, -0.8);
    emettre(b.x, b.y + 0.6, b.z, 0xff6a3a, 6, 1.0, 0.35, 6);
    onde(b.x, b.z, 0xff4f5e, 1.2, 0.04);
  };

  // --- Flèche vers son établi (caméra qui suit, pièce dans les mains, établi hors de vue) -----------------------
  var fleche = null;
  function majFleche(e, moi) {
    if (!fleche) {
      fleche = F.creer('div', 'fleche-etabli');
      fleche.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="9" y="13" width="15" height="14" rx="3" fill="#fff"/><path d="M33 20 24 11v18z" fill="#ffe17f"/></svg>';
      var et = document.getElementById('etiquettes'); if (et) et.appendChild(fleche);
    }
    var montrer = false, b = G.atelier && moi >= 0 ? G.atelier.bancs[e.eq[moi]] : null;
    if (b && cadre.suivi && e.ph === 1 && e.pk[moi] >= 0) {
      var s = ecran(b.x, b.y, b.z), m = 26;
      var dehors = !s || s.x < m || s.x > R.l - m || s.y < 110 || s.y > R.h - m;
      if (dehors) {
        v3.set(b.x, 0, b.z).project(R.camera);
        var vx = v3.x, vy = -v3.y; if (v3.z > 1) { vx = -vx; vy = -vy; }
        var l = Math.sqrt(vx * vx + vy * vy) || 1, ux = vx / l, uy = vy / l;
        var cx = R.l / 2, cy = R.h / 2 + 20, ax = (R.l / 2 - 34) / Math.max(0.001, Math.abs(ux)), ay = (R.h / 2 - 90) / Math.max(0.001, Math.abs(uy));
        var t = Math.min(ax, ay);
        fleche.style.transform = 'translate(' + Math.round(cx + ux * t) + 'px,' + Math.round(cy + uy * t) + 'px) translate(-50%,-50%) rotate(' + Math.atan2(uy, ux).toFixed(3) + 'rad)';
        fleche.style.color = '#' + ('00000' + F.couleurEquipe(e.eq[moi]).toString(16)).slice(-6);
        montrer = true;
      }
    }
    if (fleche.style.display !== (montrer ? 'block' : 'none')) fleche.style.display = montrer ? 'block' : 'none';
  }

  // --- Boutons : Prendre / Poser (son texte dit ce qu'il ferait) et Charger ------------------------------------
  var BT = { geste: null, texte: null, charge: null, cle: '' };
  var CLES_GESTE = ['geste.prendre', 'geste.poser', 'geste.echanger', 'geste.lacher', 'geste.ramasser', 'geste.prendre', 'geste.reposer'];
  function majBoutons(e, moi, g) {
    if (!BT.geste) {
      BT.geste = document.getElementById('act-geste'); BT.charge = document.getElementById('act-charge');
      BT.texte = BT.geste ? BT.geste.querySelector('span') : null;
      if (BT.texte) BT.texte.removeAttribute('data-i18n');
    }
    var k = e.k + 1, gele = moi < 0 || e.ph !== 1 || e.cu[moi] > k || e.ch[moi] > k;
    if (BT.charge) {
      var attente = gele || e.pk[moi] >= 0 || e.cr[moi] > k;
      if (BT.charge.classList.contains('attente') !== attente) BT.charge.classList.toggle('attente', attente);
    }
    if (BT.geste) {
      var kind = g ? g[0] : 0, cle;
      if (kind === 2) cle = O.carte(e).kb[g[1] * 5 + 4] === e.pk[moi] ? CLES_GESTE[6] : CLES_GESTE[2];
      else cle = CLES_GESTE[kind] || CLES_GESTE[0];
      var att = gele || !kind;
      if (BT.geste.classList.contains('attente') !== att) BT.geste.classList.toggle('attente', att);
      var porte = moi >= 0 && e.pk[moi] >= 0;
      if (BT.geste.classList.contains('porteur') !== porte) BT.geste.classList.toggle('porteur', porte);
      if (cle !== BT.cle && BT.texte) { BT.cle = cle; BT.texte.textContent = T(cle); }
    }
  }

  // --- Carte de la commande et plaque de l'établi (interface) ---------------------------------------------------
  var HUD = { cmd: null, titre: null, pieces: null, barre: null, etabli: null, main: null, voy: null, txt: null, cleCmd: '', cleEtabli: '', vuCmd: false, vuEtabli: false };
  function majHud(e, moi, alpha) {
    if (!HUD.cmd) {
      HUD.cmd = document.getElementById('commande'); HUD.titre = document.getElementById('cmdTitre'); HUD.pieces = document.getElementById('cmdPieces');
      HUD.barre = document.querySelector('#cmdBarre i'); HUD.etabli = document.getElementById('etabli'); HUD.main = document.getElementById('etabliMain');
      HUD.voy = document.getElementById('etabliVoyants'); HUD.txt = document.getElementById('etabliTexte');
      if (!HUD.cmd || !HUD.etabli) return;
    }
    var t = moi >= 0 && e.ac[moi] ? e.eq[moi] : -1, k = e.k + alpha;
    var montre = t >= 0 && O.montree(e, t, e.k);
    if (montre !== HUD.vuCmd) { HUD.vuCmd = montre; HUD.cmd.classList.toggle('hidden', !montre); }
    if (montre) {
      var cle = e.man + ':' + e.ci[t] + ':' + t;
      if (cle !== HUD.cleCmd) {
        HUD.cleCmd = cle;
        HUD.titre.textContent = T(e.ci[t] === 0 ? 'hud.commande' : 'hud.nouvelle');
        var h = '';
        for (var i = 0; i < e.cn[t]; i++) {
          var s = e.cc[t * 6 + i];
          h += '<span class="cmd-piece" style="--c:' + F.pieces.CSS[s] + ';animation-delay:' + (i * 0.09).toFixed(2) + 's">' + F.pieces.svg(s, 'piece') + '</span>';
        }
        HUD.pieces.innerHTML = h;
        HUD.pieces.setAttribute('aria-label', (function () { var l = []; for (var j = 0; j < e.cn[t]; j++) l.push(T('piece.' + O.PIECES[e.cc[t * 6 + j]])); return l.join(', '); })());
        HUD.cmd.dataset.n = String(e.cn[t]);
      }
      if (HUD.barre) HUD.barre.style.transform = 'scaleX(' + borne(1 - (k - e.cv[t]) / O.AFFICHE, 0, 1).toFixed(3) + ')';
    }
    var plaque = t >= 0 && e.ph === 1 && !montre;
    if (plaque !== HUD.vuEtabli) { HUD.vuEtabli = plaque; HUD.etabli.classList.toggle('hidden', !plaque); PL.n = 0; }
    if (plaque) {
      var pk = e.pk[moi], cn = e.cn[t], bn = e.bn[t], c2 = pk + ':' + cn + ':' + bn + ':' + t;
      if (c2 !== HUD.cleEtabli) {
        HUD.cleEtabli = c2;
        HUD.main.innerHTML = pk >= 0 ? F.pieces.svg(pk, 'piece') : '<svg class="piece vide" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 30V17a3 3 0 0 1 6 0v8V12a3 3 0 0 1 6 0v13-11a3 3 0 0 1 6 0v12-7a3 3 0 0 1 6 0v12c0 7-5 13-12 13h-2c-5 0-8-2-11-6l-5-7a3 3 0 0 1 5-3z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>';
        HUD.main.title = pk >= 0 ? T('hud.porte') : T('hud.rien');
        HUD.main.classList.toggle('vide', pk < 0);
        var v = '';
        for (var j = 0; j < cn; j++) v += '<i class="' + (j < bn ? 'on' : '') + '"></i>';
        HUD.voy.innerHTML = v;
        HUD.etabli.style.setProperty('--equipe', '#' + ('00000' + F.couleurEquipe(t).toString(16)).slice(-6));
        HUD.txt.textContent = T('hud.manque', { n: Math.max(0, cn - bn) });
      }
    }
  }
  // Plaque de l'établi : sous mon établi à l'écran (côté caméra, contre le mur), pour ne cacher ni les autres
  // établis ni les mécaniciens ; gardée entière dans l'écran, sous les scores du haut et hors des boutons (établi
  // hors de l'écran : elle reste au bord, de son côté). Mesures de l'interface reprises deux fois par seconde.
  var PL = { n: 0, w: 0, h: 0, haut: 0, boutons: [] };
  function mesurerPlaque() {
    var r = HUD.etabli.getBoundingClientRect(), haut = 0, boutons = [];
    PL.w = r.width; PL.h = r.height;
    ['.hudHaut', '#hudScores'].forEach(function (q) {
      var el = document.querySelector(q), b = el ? el.getBoundingClientRect() : null;
      if (b && b.height > 0) haut = Math.max(haut, b.bottom);
    });
    ['fleches', 'actions'].forEach(function (id) {
      var el = document.getElementById(id), b = el ? el.getBoundingClientRect() : null;
      if (b && b.width > 0 && b.height > 0) boutons.push(b);
    });
    PL.haut = haut; PL.boutons = boutons;
  }
  function placerPlaque(e, moi) {
    if (!HUD.vuEtabli || !HUD.etabli) { PL.n = 0; return; }
    var b = G.atelier && moi >= 0 && e.ac[moi] ? G.atelier.bancs[e.eq[moi]] : null;
    if (!b) return;
    if (PL.n-- <= 0 || !PL.w) { PL.n = 30; mesurerPlaque(); }
    var w = PL.w, h = PL.h, m = 8;
    // Derrière l'établi (côté mur) : son bord arrière, au sol.
    var prof = (b.longX ? b.eb : b.ea) + 0.3, s = ecran(b.x - b.nx * prof, 0, b.z - b.nz * prof);
    var x = s ? s.x - w / 2 : (R.l - w) / 2, y = s ? s.y + 4 : R.h;
    var yMin = PL.haut + 6, yMax = R.h - h - m;
    x = Math.max(m, Math.min(R.l - w - m, x));
    y = Math.max(yMin, Math.min(yMax, y));
    // Hors des boutons : au-dessus de celui qu'elle toucherait.
    for (var i = 0; i < PL.boutons.length; i++) {
      var r = PL.boutons[i];
      if (x < r.right + 6 && x + w > r.left - 6 && y + h > r.top - 6 && y < r.bottom + 6) y = Math.max(yMin, r.top - h - 6);
    }
    var tr = 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)';
    if (HUD.etabli.style.transform !== tr) HUD.etabli.style.transform = tr;
  }
  function cacherHud() {
    if (HUD.cmd) { HUD.cmd.classList.add('hidden'); HUD.vuCmd = false; }
    if (HUD.etabli) { HUD.etabli.classList.add('hidden'); HUD.vuEtabli = false; }
    HUD.cleCmd = ''; HUD.cleEtabli = '';
  }

  // --- Atelier de la manche ------------------------------------------------------------------------------------
  var TT = { cle: '' };
  function suivreAtelier(e) {
    var cle = O.carte(e).cle;
    if (cle !== TT.cle) { TT.cle = cle; choisirAtelier(e); cadre.cle = ''; cadre.pret = false; }
  }
  function decor(e, maintenant, dt) {
    if (G.atelier) G.atelier.maj(maintenant);
    G.hangar.maj(maintenant);
    majSoudures(maintenant);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  S.entrer = function (e) { TT.cle = ''; cadre.cle = ''; cadre.pret = false; cacherHud(); BT.cle = ''; if (e) suivreAtelier(e); };
  S.quitter = function () { if (fleche) fleche.style.display = 'none'; cacherHud(); };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreAtelier(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majMecanos(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    majSol(e, prec, alpha, maintenant);
    majEtablis(e, maintenant, dt);
    var g = moi >= 0 && e.ac[moi] && e.ph === 1 ? O.geste(e, moi, e.k + 1) : null;
    majCible(e, moi, maintenant, g);
    majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
    majBoutons(e, moi, g);
    majHud(e, moi, alpha);
    placerPlaque(e, moi);
    majFleche(e, moi);
  };

  // --- Menus : un atelier vivant derrière les écrans (quatre robots jouent) ------------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 160; k++) demo.s.avancer([]);
    demo.acc = 0; TT.cle = ''; cadre.cle = '';
  }
  var demoEv = 0;
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    if (!demo.s || demo.s.etat.ph >= 2) { nouvelleDemo(); demoEv = demo.s.etat.ne; }
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (fleche) fleche.style.display = 'none';
    cacherHud();
    suivreAtelier(e);
    // Effets des évènements de la démonstration (robots qui s'allument, pièces posées).
    for (var i = 0; i < e.ev.length; i++) {
      var ev = e.ev[i];
      if (ev[0] <= demoEv) continue;
      demoEv = ev[0];
      if (ev[2] === O.EV.REUSSI) S.robotFini(e, ev[3]);
      else if (ev[2] === O.EV.RATE) S.robotRate(e, ev[3]);
      else if (ev[2] === O.EV.POSE) S.poseEtabli(e, ev[5], F.pieces.COULEURS[ev[4]]);
      else if (ev[2] === O.EV.DISPARU) S.disparu(e, ev[3], ev[4]);
    }
    majMecanos(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    majSol(e, demo.s.prec, alpha, maintenant);
    majEtablis(e, maintenant, dt);
    G.cible.visible = false;
    majParticules(dt); majOndes(dt);
    decor(e, maintenant, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : un mécanicien court vers nous une roue dans les bras ; derrière lui, un
  // autre en bouscule un troisième dont la pièce s'envole ; au fond, un robot s'allume sur son établi dans une
  // gerbe de confettis, et le hangar de nuit avec ses robots géants.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'allees', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 200; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c;
    TT.cle = ''; suivreAtelier(e);
    // Le héros montre son engrenage devant son établi, où le robot fini s'allume ; à côté, un coup d'épaule fait
    // culbuter un mécanicien qui lâche son bras de robot, un autre file avec une roue.
    var pos = [[6500, 2500], [4600, 1700], [4750, 2400], [4300, 4300]];
    var dirs = [[95, -35], [22, 97], [0, 0], [100, -30]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0]; e.py[c] = pos[c][1]; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.cu[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.gk[c] = 0; e.vx[c] = 0; e.vy[c] = 0; e.pk[c] = -1;
    }
    e.pk[0] = 8; e.st[0] = 1 | (3 << 2) | (1 << 4);     // engrenage dans les bras, casque de chantier
    e.pk[3] = 0;
    e.ch[1] = e.k + 5;
    e.cu[2] = e.k + 9; e.vx[2] = 30; e.vy[2] = 120; e.cr[2] = e.cu[2] + O.ETOURDI;
    for (var i = 0; i < O.NSOL; i++) e.sk[i] = -1;
    e.sk[0] = 1; e.sx[0] = 4400; e.sy[0] = 2800; e.sa[0] = 0; e.sf[0] = e.k + 300;
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.mecanos[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = 3.2; p.phase = [1.1, 0.4, 2.0, 2.6][c];
    }
    majMecanos(e, null, 0, -1, maintenant, 0.016);
    // Les établis : celui du héros vient de finir son robot, les autres sont en chantier.
    for (c = 0; c < e.nt; c++) { e.cn[c] = 5; e.bn[c] = [5, 2, 3, 1][c] || 0; }
    majEtablis(e, maintenant, 0.016);
    var B = BANCS[0]; if (B) B.fini = maintenant - 0.35;
    majEtablis(e, maintenant, 0.016);
    majSol(e, null, 0, maintenant);
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 48 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(10.6, 3.5, 0.9);
    cam.lookAt(6.3, 1.2, 3.0);
    cadre.cx = 6; cadre.cz = 2.5;
    // Étincelles figées autour de celui qui culbute, confettis au-dessus du robot qui s'allume.
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    var C = F.pieces.COULEURS, b = G.atelier.bancs[0];
    for (var n = 0; n < 130; n++) {
      var q = P[n], a = hasard() * PI * 2, r;
      if (n < 36) { r = 0.2 + hasard() * 0.6; q.x = 4.75 + Math.cos(a) * r * 0.7; q.z = 2.3 + Math.sin(a) * r; q.y = 0.5 + hasard() * 1.3; }
      else if (b) { r = 0.25 + hasard() * 1.0; q.x = b.x - 0.15 + Math.cos(a) * r * 0.6; q.z = b.z + Math.sin(a) * r; q.y = b.y + 0.7 + hasard() * 1.2; }
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = n < 36 ? 0.6 + hasard() * 0.8 : 0.45 + hasard() * 0.5;
      G.part.setColorAt(n, coul.setHex(n < 36 ? (n % 3 ? 0xfff3a8 : 0xffffff) : C[n % 10]));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    decor(e, maintenant, 0.016);
    for (i = 0; i < SOUD.length; i++) SOUD[i].m.material.opacity = 0.8;
    // Une affiche plus lumineuse que la partie : ciel de l'atelier un peu plus clair, brume repoussée.
    G.hemi.intensity = 2.1; G.chaud.intensity = 1.0;
    R.scene.fog.near = 30; R.scene.fog.far = 150;
  };
})();
