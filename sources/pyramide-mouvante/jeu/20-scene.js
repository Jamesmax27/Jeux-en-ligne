/*
 * 20-scene (Pyramide Mouvante) : la scène 3D (Three.js réduit, bloc fete-three).
 * La grande salle d'une pyramide, la nuit : le labyrinthe de grès et ses murs à frises, les murs mobiles de
 * granit rouge dont les rainures s'allument avant qu'ils coulissent, la dalle du soleil au centre, les trappes
 * des passages secrets, les scarabées d'or qui brillent ; autour, les parois inclinées, les braseros, les
 * obélisques et les statues (formes dans 18-decor, outils dans 15-atelier).
 *
 * Caméra : du côté du départ du joueur (son départ est en bas de l'écran), en plongée. Elle montre tout le
 * labyrinthe quand il tient assez grand à l'écran ; sinon (téléphone tenu droit), elle suit le joueur sans
 * tourner, et une flèche au bord de l'écran montre le scarabée le plus proche quand il est hors de vue.
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut. Tout ce qui se dessine pendant une manche est bâti d'avance : le labyrinthe de
 * la première manche à l'entrée (S.entrer), ceux des manches suivantes un peu à chaque image pendant qu'on
 * joue (quelques millisecondes au plus, voir avancerFile). Les programmes de dessin sont tous préparés au
 * chargement, sur le labyrinthe de la salle des menus ; au menu, les tracés des labyrinthes se font aussi
 * peu à peu (tracerAuMenu).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();
  var MOB_MAX = 32, FEUX_MAX = 64, POOL = O.POOL;

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // Direction (dans la salle) de la place de départ s : la caméra de ce joueur est de ce côté.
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
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 300);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x1e130c);
    R.scene.fog = new T3.Fog(new T3.Color(0x1e130c), 30, 120);
    construire();
    S.taille();
    // La salle des menus est bâtie tout de suite : ses programmes de dessin (ceux de tous les labyrinthes)
    // sont ainsi préparés avec le reste, et aucune partie n'en compile en entrant.
    nouvelleDemo(); suivreLab(demo.s.etat);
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
  // Appareil lent : la poussière en suspension et les chauves-souris d'abord, les ombres au prochain moment
  // calme, puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) { R.lent = 0; if (G.motes) G.motes.visible = false; if (G.chauves) G.chauves.visible = false; }
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Ce qui sert à toutes les manches ------------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xc8c0ec, 0x2c1a10, 0.9); sc.add(G.hemi);
    // Clair de lune qui tombe par le haut de la pyramide (il porte les ombres) et lueur chaude des braseros.
    G.lune = new T3.DirectionalLight(0xb4c6ff, 1.0); G.lune.position.set(-0.4, 1, 0.3); sc.add(G.lune);
    A.soleil(G.lune, 15.5);
    G.feu = new T3.DirectionalLight(0xff9448, 0.7); G.feu.position.set(0.6, 0.55, -0.6); sc.add(G.feu);
    G.labys = {}; G.lab = null;
    G.coureurs = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.coureur(); G.coureurs.push(p); sc.add(p.g); }
    construireScarabees();
    G.mob = D.mobiles(MOB_MAX); sc.add(G.mob.corps); sc.add(G.mob.lueur);
    for (var w = 0; w < MOB_MAX; w++) G.mob.lueur.setColorAt(w, coul.setHex(0x000000));
    G.dalle = D.dalle(); sc.add(G.dalle.g); G.dalle.halo.renderOrder = -1;
    G.trappes = [0, 1, 2, 3].map(function (t) { var tr = D.trappe(D.TRAPPES[t >> 1]); tr.halo.renderOrder = -1; sc.add(tr.g); tr.flash = -9; return tr; });
    G.feux = D.flammes(FEUX_MAX); sc.add(G.feux.flammes); sc.add(G.feux.halos);
    G.feux.liste = [];
    construireParticules();
    construireOndes();
    construirePoussiere();
    construireChauves();
  }

  // Le labyrinthe d'une carte et d'une taille : bâti une fois, gardé ensuite.
  function ranger(cle, lab, L) {
    lab.L = L; lab.groupe.visible = false; lab.halos.renderOrder = -1;
    R.scene.add(lab.groupe);
    G.labys[cle] = lab;
  }
  function assurerLab(ca, N) {
    var cle = ca + ':' + N;
    if (G.labys[cle]) return false;
    var L = O.labyrinthe(ca, N);
    ranger(cle, D.labyrinthe(L, O.CARTES[ca]), L);
    return true;
  }
  // Labyrinthes des manches suivantes : préparés un peu à chaque image (BUDGET_MS au plus), pendant qu'on joue.
  // Le tracé (simulation) se fait un essai à la fois, le dessin par étapes courtes. Une manche dont le
  // labyrinthe ne serait pas prêt le bâtit d'un coup (une manche dure bien plus que ce qu'il faut).
  var FILE = [], BUDGET_MS = 3, REPOS = 12, repos = 0;
  function preparer(ca, N) {
    var cle = ca + ':' + N;
    if (G.labys[cle]) return;
    for (var i = 0; i < FILE.length; i++) if (FILE[i].cle === cle) return;
    FILE.push({ cle: cle, ca: ca, N: N, trace: O.tracer(ca, N), L: null, chantier: null });
  }
  function avancerFile() {
    if (repos > 0) { repos--; return; }                   // premières images d'une partie : déjà chargées
    var t0 = performance.now();
    while (FILE.length) {
      var f = FILE[0];
      if (G.labys[f.cle]) FILE.shift();                    // bâti d'un coup entre-temps
      else if (!f.chantier) { if (f.trace.pas()) { f.L = O.labyrinthe(f.ca, f.N); f.chantier = D.chantierLab(f.L, O.CARTES[f.ca]); } }
      else if (f.chantier.etape()) { ranger(f.cle, f.chantier.resultat, f.L); FILE.shift(); }
      if (performance.now() - t0 >= BUDGET_MS) return;
    }
  }
  // Au menu, les tracés de tous les labyrinthes (données de la simulation, sans dessin) se font un essai à la
  // fois, 2 ms au plus par image : en entrant, la partie trouve le sien déjà tracé.
  var TRACES = null;
  function tracerAuMenu() {
    if (!TRACES) {
      TRACES = [];
      [2, 8, 4].forEach(function (np) { for (var ca = 0; ca < O.CARTES.length; ca++) TRACES.push(O.tracer(ca, O.taille(np))); });
    }
    var t0 = performance.now();
    while (TRACES.length) {
      if (TRACES[0].pas()) TRACES.shift();
      if (performance.now() - t0 >= 2) return;
    }
  }
  function choisirLab(e) {
    assurerLab(e.ca, e.N);
    if (G.lab) G.lab.groupe.visible = false;
    G.lab = G.labys[e.ca + ':' + e.N]; G.lab.groupe.visible = true;
    // Flammes de ce labyrinthe (torches, coupes de feu, braseros).
    G.feux.liste = G.lab.feux.slice(0, FEUX_MAX);
    G.feux.flammes.count = G.feux.halos.count = G.feux.liste.length;
    // Trappes des passages secrets à leur place (cachées si le niveau n'en a pas).
    var L = G.lab.L;
    G.trappes.forEach(function (tr, t) { var q = L.pas[t]; tr.g.position.set(q[0] * 2, 0, q[1] * 2); });
    G.mob.corps.count = G.mob.lueur.count = Math.min(L.M, MOB_MAX);
    R.scene.fog.near = e.N * 2.2 + 6; R.scene.fog.far = e.N * 6 + 70;
  }

  // --- Scarabées d'or : le corps, une lueur au sol, une étincelle qui scintille ----------------------------------
  function construireScarabees() {
    var mat = A.matiere(D.OR, { vertexColors: true, emissive: 0x6a3a00, bord: 0.9, teinteBord: 0xfff2b0 });
    G.sca = new T3.InstancedMesh(D.scarabee(), mat, POOL);
    var plat = new T3.PlaneGeometry(1, 1); plat.rotateX(-PI / 2);
    G.scaHalo = new T3.InstancedMesh(plat, D.additif(0xffffff, { map: A.halo() }), POOL);
    G.scaEtin = new T3.InstancedMesh(new T3.PlaneGeometry(1, 1), D.additif(0xffffff, { map: D.etincelle() }), POOL);
    [G.sca, G.scaHalo, G.scaEtin].forEach(function (m) {
      m.frustumCulled = false;
      for (var i = 0; i < POOL; i++) { tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, coul.setHex(0xffffff)); }
      R.scene.add(m);
    });
    G.scaHalo.renderOrder = -1;
  }
  function majScarabees(e, alpha, maintenant) {
    var kk = e.k + alpha, q = R.camera.quaternion, vis = e.ph !== O.PH_CHOIX;
    for (var s = 0; s < POOL; s++) {
      var v = vis ? e.sv[s] : 0;
      if (!v) {
        tmp.position.set(0, -50, 0); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0); tmp.updateMatrix();
        G.sca.setMatrixAt(s, tmp.matrix); G.scaHalo.setMatrixAt(s, tmp.matrix); G.scaEtin.setMatrixAt(s, tmp.matrix);
        continue;
      }
      var x, z, y, rot, taille = 1, hx, hz, force;
      if (v === 2) {
        // En vol : un arc de la place où il a été lâché à celle où il se posera ; sa lueur l'y attend déjà.
        var f = borne(1 - (e.so[s] - kk) / O.VOL, 0, 1);
        x = (e.sox[s] + (e.sx[s] - e.sox[s]) * f) * K; z = (e.soy[s] + (e.sy[s] - e.soy[s]) * f) * K;
        y = 0.3 + Math.sin(f * PI) * 1.5; rot = f * 14 + s; hx = e.sx[s] * K; hz = e.sy[s] * K; force = 0.25 + 0.5 * f;
      } else {
        x = e.sx[s] * K; z = e.sy[s] * K; hx = x; hz = z;
        var age = kk - e.so[s];
        // Il apparaît (ou se pose) avec un petit rebond.
        if (age < 10) taille = 0.3 + 0.7 * borne(age / 6, 0, 1) + 0.25 * Math.sin(borne(age / 10, 0, 1) * PI);
        y = 0.2 + 0.08 * Math.sin(maintenant * 3.2 + s * 1.7); rot = maintenant * 1.3 + s * 0.8; force = 1;
      }
      tmp.position.set(x, y, z); tmp.rotation.set(v === 2 ? rot * 0.7 : 0.12, rot, 0); tmp.scale.setScalar(taille); tmp.updateMatrix();
      G.sca.setMatrixAt(s, tmp.matrix);
      tmp.position.set(hx, 0.02, hz); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1.7 * (0.85 + 0.15 * Math.sin(maintenant * 4 + s))); tmp.updateMatrix();
      G.scaHalo.setMatrixAt(s, tmp.matrix);
      G.scaHalo.setColorAt(s, coul.setHex(0xffb436).multiplyScalar(0.55 * force));
      // Étincelle : chaque scarabée scintille à son rythme.
      var sc = Math.max(0, Math.sin(maintenant * (2.2 + (s % 5) * 0.37) + s * 2.3));
      tmp.position.set(x + 0.12, y + 0.32, z); tmp.quaternion.copy(q); tmp.scale.setScalar(0.2 + 0.75 * sc * sc); tmp.updateMatrix();
      tmp.rotation.set(0, 0, 0);
      G.scaEtin.setMatrixAt(s, tmp.matrix);
    }
    G.sca.instanceMatrix.needsUpdate = true; G.scaHalo.instanceMatrix.needsUpdate = true; G.scaEtin.instanceMatrix.needsUpdate = true;
    if (G.scaHalo.instanceColor) G.scaHalo.instanceColor.needsUpdate = true;
  }

  // --- Murs mobiles -----------------------------------------------------------------------------------------
  // Rainures éteintes au repos, qui battent quand le groupe est annoncé (une seconde avant qu'il coulisse),
  // pleinement allumées pendant qu'il glisse ; de la poussière tombe et monte de leur base.
  var MECA = new T3.Color(D.MECANISME);
  function majMurs(e, prec, alpha, L, maintenant, dt) {
    var n = Math.min(L.M, MOB_MAX), interp = prec && prec.wp && prec.man === e.man && prec.ph === e.ph && prec.wp.length === L.M;
    for (var w = 0; w < n; w++) {
      var p = e.wp[w];
      if (interp) p = prec.wp[w] + (p - prec.wp[w]) * alpha;
      var c = O.centreMobile(L, w, p), g = L.mg[w], x = c[0] * K, z = c[1] * K;
      var annonce = e.ph === 1 && e.ga === g, bouge = e.wp[w] !== e.gt[g], lum;
      if (annonce) { x += Math.sin(maintenant * 70 + w) * 0.012; z += Math.cos(maintenant * 63 + w) * 0.012; lum = 0.45 + 0.55 * (Math.sin(maintenant * 16) > 0 ? 1 : 0.35); }
      else lum = bouge ? 1 : 0.16;
      tmp.position.set(x, 0, z); tmp.rotation.set(0, L.mv[w] ? PI / 2 : 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix();
      G.mob.corps.setMatrixAt(w, tmp.matrix); G.mob.lueur.setMatrixAt(w, tmp.matrix);
      G.mob.lueur.setColorAt(w, coul.copy(MECA).multiplyScalar(lum));
      // Poussière : quelques grains à l'annonce, une traînée pendant qu'il glisse.
      if ((annonce || bouge) && dt > 0 && Math.random() < dt * (bouge ? 16 : 5)) {
        var bout = Math.random() < 0.5 ? -1.1 : 1.1, ex = L.mv[w] ? x : x + bout, ez = L.mv[w] ? z + bout : z;
        emettre(ex, annonce ? 1.2 : 0.1, ez, 0xd8be92, 1, annonce ? 0.25 : 0.55, annonce ? 0.9 : 0.7, annonce ? 2.5 : -0.4);
      }
    }
    G.mob.corps.instanceMatrix.needsUpdate = true; G.mob.lueur.instanceMatrix.needsUpdate = true;
    if (G.mob.lueur.instanceColor) G.mob.lueur.instanceColor.needsUpdate = true;
  }

  // --- Dalle du soleil et trappes -------------------------------------------------------------------------------
  var RAY = { n: -1 }, OR_VIF = new T3.Color(0xffd24a), OR_SOMBRE = new T3.Color(0x5a3c18);
  function majDalle(e, L, alpha, maintenant) {
    var Dl = G.dalle, on = !!(e.fl & O.F_DALLE) && L.G > 0 && e.ph !== O.PH_CHOIX;
    Dl.g.visible = on;
    if (!on) return;
    var kk = e.k + alpha, prete = kk >= e.dk, f = prete ? 1 : borne(1 - (e.dk - kk) / O.DALLE_RECHARGE, 0, 1);
    // Enfoncée d'un coup, elle remonte pendant sa recharge ; les rayons se rallument un à un.
    Dl.plaque.position.y = prete ? 0 : -0.075 + 0.05 * f;
    var n = Math.floor(f * 12);
    if (n !== RAY.n) {
      RAY.n = n;
      for (var i = 0; i < 12; i++) Dl.rayons.setColorAt(i, i < n || prete ? OR_VIF : OR_SOMBRE);
      if (Dl.rayons.instanceColor) Dl.rayons.instanceColor.needsUpdate = true;
    }
    var pouls = 0.5 + 0.5 * Math.sin(maintenant * 4);
    Dl.matDisque.emissive.setHex(prete ? A.melange(0x5a3400, 0xc08010, pouls) : 0x2a1800);
    Dl.halo.material.opacity = prete ? 0.3 + 0.25 * pouls : 0;
  }
  S.flashTrappe = function (t) { if (G.trappes[t]) G.trappes[t].flash = performance.now() / 1000; };
  function majTrappes(e, maintenant) {
    var on = !!(e.fl & O.F_PASSAGES) && e.ph !== O.PH_CHOIX;
    G.trappes.forEach(function (tr, t) {
      tr.g.visible = on;
      if (!on) return;
      var depuis = maintenant - tr.flash, flash = depuis < 0.6 ? 1 - depuis / 0.6 : 0;
      tr.halo.material.opacity = 0.3 + 0.15 * Math.sin(maintenant * 3 + t) + flash * 0.7;
      tr.halo.scale.setScalar(1 + flash * 0.6);
    });
  }

  // --- Flammes des torches et des braseros -------------------------------------------------------------------------
  function majFeux(maintenant) {
    var l = G.feux.liste, q = R.camera.quaternion;
    for (var i = 0; i < l.length; i++) {
      var f = l[i], vac = 0.85 + 0.12 * Math.sin(maintenant * 13 + i * 1.7) + 0.08 * Math.sin(maintenant * 29 + i * 0.9);
      tmp.position.set(f[0], f[1], f[2]); tmp.rotation.set(0, maintenant * 0.7 + i, Math.sin(maintenant * 7 + i) * 0.06);
      tmp.scale.set(f[3], f[3] * vac * 1.1, f[3]); tmp.updateMatrix();
      G.feux.flammes.setMatrixAt(i, tmp.matrix);
      tmp.position.set(f[0], f[1] + 0.22 * f[3], f[2]); tmp.quaternion.copy(q); tmp.scale.setScalar(1.5 * f[3] * vac); tmp.updateMatrix();
      tmp.rotation.set(0, 0, 0);
      G.feux.halos.setMatrixAt(i, tmp.matrix);
    }
    if (l.length) { G.feux.flammes.instanceMatrix.needsUpdate = true; G.feux.halos.instanceMatrix.needsUpdate = true; }
  }

  // --- Particules (poussière, éclats d'or) et ondes au sol ------------------------------------------------------------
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
      var m = new T3.Mesh(geo, D.additif(0xffffff, { opacity: 0 }));
      m.position.y = 0.03; m.rotation.x = -PI / 2; m.visible = false; R.scene.add(m);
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

  // --- Poussière en suspension (dans la lumière) et chauves-souris sous la voûte -----------------------------------------
  var NM = 150;
  function construirePoussiere() {
    var pos = [];
    for (var i = 0; i < NM; i++) pos.push((F.hash(i * 3 + 1) - 0.5) * 34, 0.3 + F.hash(i * 7 + 2) * 6, (F.hash(i * 11 + 5) - 0.5) * 34);
    var geo = new T3.BufferGeometry();
    var att = new T3.Float32BufferAttribute(pos, 3); att.setUsage(T3.DynamicDrawUsage);
    geo.setAttribute('position', att);
    G.motesBase = pos.slice();
    G.motes = new T3.Points(geo, new T3.PointsMaterial({ color: 0xffe0a8, size: 0.09, map: A.halo(), transparent: true, opacity: 0.75, depthWrite: false, blending: T3.AdditiveBlending }));
    G.motes.frustumCulled = false;
    G.motes.visible = A.qualite > 0;
    R.scene.add(G.motes);
  }
  function majPoussiere(maintenant) {
    if (!G.motes.visible) return;
    var a = G.motes.geometry.attributes.position, b = G.motesBase;
    for (var i = 0; i < NM; i++) {
      var t = maintenant * 0.12 + i;
      a.setXYZ(i, b[3 * i] + Math.sin(t * 0.9) * 0.8, b[3 * i + 1] + Math.sin(t * 0.6 + i) * 0.35, b[3 * i + 2] + Math.cos(t * 0.7) * 0.8);
    }
    a.needsUpdate = true;
  }
  var NC = 4;
  function construireChauves() {
    G.chauves = new T3.InstancedMesh(D.chauve(), new T3.MeshBasicMaterial({ color: 0x2a1c20 }), NC);
    G.chauves.frustumCulled = false;
    G.chauves.visible = A.qualite > 0;
    R.scene.add(G.chauves);
  }
  function majChauves(e, maintenant) {
    if (!G.chauves.visible) return;
    var r0 = (e ? e.N : 11) + 6;
    for (var i = 0; i < NC; i++) {
      var a = maintenant * (0.32 + i * 0.05) * (i & 1 ? -1 : 1) + i * 1.6, r = r0 + i * 0.8;
      tmp.position.set(Math.cos(a) * r, 6.5 + i * 0.7 + Math.sin(maintenant * 1.3 + i) * 0.4, Math.sin(a) * r);
      tmp.rotation.set(0, -a + (i & 1 ? PI : 0), 0);
      tmp.scale.set(0.6 + 0.4 * Math.abs(Math.sin(maintenant * 13 + i * 2)), 1, 1);
      tmp.updateMatrix();
      G.chauves.setMatrixAt(i, tmp.matrix);
    }
    G.chauves.instanceMatrix.needsUpdate = true;
  }

  // --- Caméra ------------------------------------------------------------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1, suivi: false, vu: 0, vp: 0, loin: 0, pres: 0, fx: 0, fz: 0, pret: false };
  var PPM_MIN = 30;                                  // un explorateur doit faire au moins 20 pixels de large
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
  // Où le rayon qui passe par la hauteur y de l'écran (de -1 à 1, au milieu) touche le sol, compté le long de u.
  var v3b = new T3.Vector3();
  function auSol(cam, y, u) {
    v3.set(0, y, 0.5).unproject(cam);
    v3b.copy(v3).sub(cam.position).normalize();
    if (v3b.y > -0.001) return -1000;
    var t = -cam.position.y / v3b.y;
    return (cam.position.x + v3b.x * t) * u[0] + (cam.position.z + v3b.z * t) * u[1];
  }
  function cadrer(e, u) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    var cle = e.N + ':' + l + ':' + h + ':' + u[0].toFixed(3) + ':' + u[1].toFixed(3);
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera;
    cam.fov = portrait ? 48 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    // Assez haut pour voir le fond des couloirs par-dessus les murs.
    var elev = portrait ? 1.16 : 1.02;
    var hautPx = portrait ? (l < 520 ? 118 : 104) : (h < 520 ? 52 : 100), basPx = portrait ? 30 : 14;
    var bornes = { x: 1 - 2 * 6 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var H = e.N + 0.25, pts = [];
    for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) if (i || j) { pts.push([i * H, 0, j * H]); pts.push([i * H, D.HAUT_BORD, j * H]); }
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
      // Profondeur vue au sol, de part et d'autre du point suivi : plus loin vers le haut de l'écran (perspective),
      // sans compter le haut (scores) ni le bas (croix et bouton) de l'écran.
      var cam2 = R.camera;
      cam2.position.set(u[0] * Math.cos(elev) * d, Math.sin(elev) * d, u[1] * Math.cos(elev) * d);
      cam2.lookAt(0, 0, 0); cam2.updateMatrixWorld();
      var margeH = portrait ? 150 : (h < 520 ? 60 : 110), margeB = portrait ? 190 : (h < 520 ? 80 : 100);
      cadre.loin = -auSol(cam2, 1 - 2 * margeH / h, u);
      cadre.pres = auSol(cam2, -1 + 2 * margeB / h, u);
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { f: 0 };
  function placerCamera(e, u, moi, dt, orbite) {
    cadrer(e, u);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tx, tz;
    if (orbite !== undefined) {
      var dd = d * 0.92, hz = Math.cos(el * 0.85) * dd;
      cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.85) * dd, Math.cos(orbite) * hz);
      cam.lookAt(0, 0, 0);
      cadre.cx = 0; cadre.cz = 0;
      return;
    }
    if (cadre.suivi) {
      // Le point suivi : le joueur (un spectateur suit le premier explorateur), sans sortir de la salle plus
      // qu'il ne faut. Bornes séparées sur le côté et en profondeur (un téléphone couché voit loin sur les côtés).
      var c = moi >= 0 && e.ac[moi] ? moi : 0, cible = G.coureurs[c], fx = cible.px, fz = cible.pz;
      var px = -u[1], pz = u[0], bord = e.N + 1.6;
      var a = fx * u[0] + fz * u[1], b = fx * px + fz * pz;
      // Sur le côté, symétrique ; en profondeur, on ne montre pas plus de dehors qu'il ne faut, ni vers le haut
      // de l'écran (on voit plus loin), ni vers le bas. Une salle moins profonde que la vue reste centrée.
      var limL = Math.max(0, bord - cadre.vu * 0.85), lo = cadre.loin - bord, hi = bord - cadre.pres;
      a = lo <= hi ? borne(a, lo, hi) : (lo + hi) / 2; b = borne(b, -limL, limL);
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
  // Étiquette du pseudo (52-noms) : au-dessus de la tête, là où l'explorateur est dessiné.
  S.positionEcran = function (e, c) {
    var p = G.coureurs[c];
    if (!p || !p.g.visible) return null;
    return ecran(p.px, p.g.position.y + 2.35, p.pz);
  };

  // --- Explorateurs ------------------------------------------------------------------------------------------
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
      var culbute = e.cu[c] > k, charge = e.ch[c] > k && !culbute;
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
        hy = Math.sin(q * PI) * 0.45;
        p.torse.rotation.x = 0.4; p.brasG.rotation.set(-2.6, 0, 0.4); p.brasD.rotation.set(-2.6, 0, -0.4);
        p.jambeG.rotation.x = -1.2; p.jambeD.rotation.x = -1.0;
        p.corps.position.y = -0.75;
      } else {
        p.pivot.rotation.x = 0;
        var marche = Math.min(1, p.vitesse / 2.3);
        p.phase += dt * (4 + p.vitesse * 3.4);
        var s = Math.sin(p.phase);
        if (charge) {
          // Ruée : penché en avant, l'épaule en avant, les bras serrés.
          p.torse.rotation.set(0.6, 0.35, 0);
          p.brasG.rotation.set(0.5, 0, 0.15); p.brasD.rotation.set(-0.9, 0, -0.5);
          p.jambeG.rotation.x = 0.9; p.jambeD.rotation.x = -0.7;
          p.corps.position.y = -0.75 + 0.05;
        } else {
          p.torse.rotation.set(0.1 + 0.16 * marche, 0, 0);
          p.jambeG.rotation.x = s * 0.85 * marche; p.jambeD.rotation.x = -s * 0.85 * marche;
          p.brasG.rotation.set(-s * 0.8 * marche, 0, 0.08); p.brasD.rotation.set(s * 0.8 * marche, 0, -0.08);
          p.corps.position.y = -0.75 + Math.abs(s) * 0.06 * marche;
        }
      }
      p.tete.rotation.z = etourdi ? Math.sin(maintenant * 9 + c) * 0.25 : 0;
      p.g.position.set(wx, hy, wz);
      // Bourse d'or sur le sac : elle grossit avec les scarabées qu'il porte.
      var n = e.sc[c];
      if (n !== p.sac) { p.sac = n; p.bourse.visible = n > 0; p.bourse.scale.setScalar(0.6 + Math.min(n, 24) * 0.04); }
      // Étoiles de la culbute, qui tournent encore un instant après.
      p.etoiles.visible = culbute || etourdi;
      if (p.etoiles.visible) { p.etoiles.rotation.y += dt * 7; p.etoiles.position.y = 1.98 + (culbute ? 0.1 : 0); }
      p.trainee.visible = charge;
      if (charge) p.matTrainee.opacity = 0.75 * borne((e.ch[c] - kk) / O.CHARGE_DUREE, 0, 1) + 0.15;
      var estMoi = c === moi;
      p.anneau.visible = !culbute;
      p.anneau.scale.setScalar(estMoi ? 1.08 + 0.08 * Math.sin(maintenant * 5) : 0.92);
      p.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      p.lueur.material.opacity = charge ? 0.75 : estMoi ? 0.45 : 0.3;
      p.ombre.visible = sansOmbres;
      p.ombre.position.y = 0.006 - hy;
      // Sable soulevé quand il court vite ou qu'il se rue.
      if (!culbute && p.vitesse > 2.2 && Math.random() < dt * 8) emettre(wx, 0.05, wz, 0xe8cfa0, 1, 0.45, 0.4, 3);
      if (charge && Math.random() < dt * 40) emettre(wx, 0.4, wz, F.couleur(e, c), 1, 0.4, 0.3, 2);
    }
  }

  // --- Flèche vers le scarabée le plus proche (caméra qui suit, aucun scarabée en vue) ------------------------------
  var fleche = null;
  function majFleche(e, moi) {
    if (!fleche) {
      fleche = F.creer('div', 'fleche-scarabee');
      fleche.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="9" fill="#ffc43a"/><path d="M33 20 23 11v18z" fill="#fff3c4"/></svg>';
      var et = document.getElementById('etiquettes'); if (et) et.appendChild(fleche);
    }
    var montrer = false;
    if (cadre.suivi && e.ph === 1 && moi >= 0 && e.ac[moi]) {
      var m = 26, vuUn = false, mieux = -1, dmin = 1e18;
      for (var s = 0; s < POOL; s++) {
        if (e.sv[s] !== 1) continue;
        var p = ecran(e.sx[s] * K, 0.3, e.sy[s] * K);
        if (p && p.x > m && p.x < R.l - m && p.y > 110 && p.y < R.h - m) { vuUn = true; break; }
        var dx = e.sx[s] - e.px[moi], dy = e.sy[s] - e.py[moi], d2 = dx * dx + dy * dy;
        if (d2 < dmin) { dmin = d2; mieux = s; }
      }
      if (!vuUn && mieux >= 0) {
        // Direction du scarabée vue depuis le centre de l'écran (projetée même derrière la caméra).
        v3.set(e.sx[mieux] * K, 0, e.sy[mieux] * K).project(R.camera);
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

  // Bouton de la ruée : caché tant que le niveau ne la permet pas ; grisé pendant la recharge, une culbute,
  // ou hors de la manche.
  var bouton = null;
  function majBouton(e, moi) {
    var b = bouton || (bouton = document.getElementById('act-charge'));
    if (!b) return;
    var k = e.k + 1, permis = !!(e.fl & O.F_CHARGE);
    var attente = moi < 0 || e.ph !== 1 || !permis || e.cr[moi] > k || e.cu[moi] > k || e.ch[moi] > k;
    if (b.classList.contains('attente') !== attente) b.classList.toggle('attente', attente);
    if (b.classList.contains('cache') === permis) b.classList.toggle('cache', !permis);
  }

  // --- Labyrinthe de la manche -----------------------------------------------------------------------------------
  var TT = { cle: '' };
  function suivreLab(e) {
    var cle = e.ca + ':' + e.N;
    if (cle !== TT.cle) { TT.cle = cle; choisirLab(e); cadre.cle = ''; cadre.pret = false; RAY.n = -1; }
  }
  function decor(e, alpha, maintenant, dt, prec) {
    var L = G.lab.L;
    majMurs(e, prec, alpha, L, maintenant, dt);
    majDalle(e, L, alpha, maintenant);
    majTrappes(e, maintenant);
    majScarabees(e, alpha, maintenant);
    majFeux(maintenant);
    majParticules(dt); majOndes(dt);
    majPoussiere(maintenant);
    majChauves(e, maintenant);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  // Le labyrinthe de la première manche est bâti ici ; ceux des manches suivantes, pendant qu'on joue.
  S.entrer = function (e) {
    TT.cle = ''; cadre.cle = ''; cadre.pret = false;
    if (!e) return;
    (e.mc && e.mc.length ? e.mc : [e.ca]).forEach(function (ca) { if (ca !== e.ca) preparer(ca, e.N); });
    repos = REPOS;
    suivreLab(e);
    // Un premier rendu tout de suite : le nouveau labyrinthe part vers la carte graphique pendant l'entrée,
    // pas pendant la première image de la partie (que l'écran de jeu, qui apparaît, alourdit déjà).
    S.rendre();
  };
  S.quitter = function () { if (fleche) fleche.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreLab(e);
    avancerFile();
    secousse.f = Math.max(0, secousse.f - dt * 1.4);
    majCoureurs(e, prec, alpha, moi, maintenant, dt);
    placerCamera(e, S.cote(e, moi), moi, dt);
    decor(e, alpha, maintenant, dt, prec);
    majBouton(e, moi);
    majFleche(e, moi);
  };

  // --- Menus : une salle vivante derrière les écrans (quatre robots jouent) ----------------------------------
  var demo = { s: null, acc: 0, angle: 0.6, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 80; k++) demo.s.avancer([]);
    demo.acc = 0; TT.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    tracerAuMenu();
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000, alpha = demo.acc / tickS;
    if (fleche) fleche.style.display = 'none';
    suivreLab(e);
    majCoureurs(e, demo.s.prec, alpha, -1, maintenant, dt);
    demo.angle += dt * 0.06;
    cadre.suivi = false;
    placerCamera(e, [0, 1], -1, dt, demo.angle);
    decor(e, alpha, maintenant, dt, demo.s.prec);
  };

  // --- Affiche (window.JEL_AFFICHE) : dans un couloir de la salle aux colonnes, un explorateur file vers nous,
  // la bourse pleine ; derrière lui, un autre culbute dans une pluie de scarabées d'or, un troisième se rue, un
  // mur mobile s'allume ; au fond, les braseros, les obélisques et la paroi de la pyramide.
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261220, { mode: 'chacun4', carte: 'colonnade', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 2; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000, c, i;
    TT.cle = ''; S.entrer(e);
    var pos = [[-0.35, 5.5], [0.45, 1.3], [1.55, 1.7], [-1.4, -2.6]];
    var dirs = [[10, 100], [0, 0], [-95, -20], [30, 95]];
    for (c = 0; c < 4; c++) {
      e.px[c] = pos[c][0] * 1000; e.py[c] = pos[c][1] * 1000; e.dx[c] = dirs[c][0]; e.dy[c] = dirs[c][1];
      e.cu[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.vx[c] = 0; e.vy[c] = 0; e.sc[c] = 2;
    }
    e.sc[0] = 16; e.st[0] = 0;                     // chapeau à large bord
    e.cu[1] = e.k + 9; e.vx[1] = -90; e.vy[1] = -110; e.cr[1] = e.cu[1] + O.ETOURDI;
    e.ch[2] = e.k + 5;
    // Scarabées : trois en vol au-dessus de celui qui culbute, d'autres posés dans le couloir.
    for (i = 0; i < POOL; i++) e.sv[i] = 0;
    var vol = [[0.45, 1.3, 1.0, 3.2, 3], [0.45, 1.3, -0.9, 2.4, 5], [0.45, 1.3, 0.2, 3.9, 7]];
    vol.forEach(function (v, j) { e.sv[j] = 2; e.sox[j] = v[0] * 1000; e.soy[j] = v[1] * 1000; e.sx[j] = v[2] * 1000; e.sy[j] = v[3] * 1000; e.so[j] = e.k + v[4]; });
    var sol = [[1.2, 3.4], [-1.1, 3.0], [2.4, -0.6], [-2.2, -0.3], [0.2, -1.4], [3.6, 2.2], [-3.4, 1.8], [0.22, 6.45], [0.32, 4.3]];
    sol.forEach(function (v, j) { var q = 3 + j; e.sv[q] = 1; e.sx[q] = v[0] * 1000; e.sy[q] = v[1] * 1000; e.so[q] = e.k - 40; });
    for (c = 0; c < O.CAMPS; c++) {
      var p = G.coureurs[c];
      p.px = e.px[c] * K; p.pz = e.py[c] * K; p.cap = Math.atan2(e.dx[c] || 1, e.dy[c] || 1);
      p.vitesse = 3; p.phase = 1.2 + c * 0.9;
    }
    majCoureurs(e, null, 0, -1, maintenant, 0.016);
    for (c = 0; c < 4; c++) G.coureurs[c].anneau.visible = false;
    // Un mur mobile annoncé, rainures allumées.
    if (G.lab.L.M) { e.ga = G.lab.L.mg[0]; }
    var cam = R.camera, l = R.l || 600, hh = R.h || 800;
    cam.fov = l < hh ? 50 : 40; cam.aspect = l / hh; cam.updateProjectionMatrix();
    cam.position.set(0.1, 1.55, 9.6);
    cam.lookAt(-0.1, 1.15, 1.5);
    cadre.cx = 0; cadre.cz = 2;
    decor(e, 0, maintenant, 0.016, null);
    for (var w = 0; w < G.lab.L.M; w++) G.mob.lueur.setColorAt(w, coul.copy(MECA).multiplyScalar(G.lab.L.mg[w] === e.ga ? 1 : 0.2));
    if (G.mob.lueur.instanceColor) G.mob.lueur.instanceColor.needsUpdate = true;
    // Gerbe d'éclats d'or figée autour de celui qui culbute.
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    for (var n = 0; n < 40; n++) {
      var q = P[n], a = hasard() * PI * 2, r = 0.25 + hasard() * 0.8;
      q.x = 0.45 + Math.cos(a) * r; q.z = 1.3 + Math.sin(a) * r * 0.7; q.y = 0.4 + hasard() * 1.6;
      q.vx = q.vy = q.vz = 0; q.g = 0; q.vie = q.max = 30; q.s = 0.7 + hasard() * 0.9;
      G.part.setColorAt(n, coul.setHex(n % 3 ? 0xfff3a8 : 0xffc43a));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    R.scene.fog.near = 16; R.scene.fog.far = 70;
  };
})();
