/*
 * 20-scene (Comètes Rebondissantes) : la scène 3D (Three.js réduit, bloc fete-three).
 * Une station spatiale en forme de polygone (4 ou 8 côtés) flotte au-dessus d'une planète ; chaque
 * porte est gardée par un petit robot qui tient un bouclier d'énergie ; les comètes laissent une traînée
 * à la couleur du dernier robot qui les a touchées. Les formes (station, ciel, robots, obstacles) sont
 * dans 18-decor.js ; ici : le rendu, la caméra, et ce qui bouge d'après la simulation. Caméra fixe en plongée, derrière la porte du joueur :
 * sa porte est toujours en bas de l'écran (dans les menus, la caméra tourne lentement).
 *
 * Repère : la simulation compte en millièmes (x vers la droite, y vers le bas) ; ici x = x / 1000,
 * z = y / 1000, y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, C = O.C, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, K = 1 / 1000;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coul2 = new T3.Color(), v3 = new T3.Vector3();
  var hash = F.hash;

  function lambert(c, o) { return new T3.MeshLambertMaterial(Object.assign({ color: c }, o || {})); }
  function basique(c, o) { return new T3.MeshBasicMaterial(Object.assign({ color: c }, o || {})); }
  function lueur(c, op) { return basique(c, { transparent: true, opacity: op === undefined ? 0.6 : op, depthWrite: false, blending: T3.AdditiveBlending }); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function rebond(t) { t = Math.max(0, Math.min(1, t)); var c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function vider(gr) { while (gr.children.length) gr.remove(gr.children[0]); }

  // Repère d'un côté dans la scène : normale sortante (ox, oz) et tangente (tx, tz).
  function axe(Sc, s) { var a = O.axes(Sc, s); return { ox: a[0] / 1024, oz: a[1] / 1024, tx: a[2] / 1024, tz: a[3] / 1024 }; }
  function pointCote(a, z, t) { return [a.ox * z + a.tx * t, a.oz * z + a.tz * t]; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(46, 1, 0.3, 600);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x05061c);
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
  // Appareil lent : on coupe d'abord les ombres, puis on réduit la finesse de l'image (jamais sous 1).
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe : ciel, planète, lumières ----------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0xc4d2ff, 0x33295e, 1.0); sc.add(G.hemi);
    G.soleil = new T3.DirectionalLight(0xfff1dd, 2.7); G.soleil.position.set(0.78, 1, 0.4); sc.add(G.soleil);
    A.soleil(G.soleil, 17);
    G.contre = new T3.DirectionalLight(0x9a86ff, 0.75); G.contre.position.set(-0.6, 0.35, -0.5); sc.add(G.contre);
    G.ciel = D.ciel(); sc.add(G.ciel.groupe);
    // Géante violette à anneaux sous la station, et deux lunes.
    G.planete = D.planete(46); G.planete.g.position.set(-30, -78, -70); sc.add(G.planete.g);
    G.lune = D.lune(6, 1); G.lune.position.set(70, 30, -120); sc.add(G.lune);
    G.lune2 = D.lune(3.4, 2); G.lune2.position.set(46, -40, 34); sc.add(G.lune2);

    G.station = new T3.Group(); sc.add(G.station);
    G.obstacles = new T3.Group(); sc.add(G.obstacles);
    G.coques = {}; G.coque = null; G.ponts = {}; G.pont = null; G.enceinte = null;
    G.robots = []; for (var c = 0; c < O.CAMPS; c++) { var ro = D.robot(); G.robots.push(ro); sc.add(ro.g); }
    G.cometes = new T3.Group(); sc.add(G.cometes);
    // Une comète cachée reste toujours dans la scène : ses matières gardent leurs programmes de dessin, et la
    // première comète d'une manche ne fait pas geler l'image le temps de les compiler.
    var garde = modeleComete(); garde.g.visible = garde.sol.visible = garde.ruban.visible = false;
    construireParticules();
  }

  // --- Petit robot gardien ------------------------------------------------------------------------------
  var TEINTES = [0xf4f7fd, 0xfff0d2, 0xdcf7ec, 0xf1e3ff];
  var YEUX = [0x8ff6ff, 0xfff38a, 0xb6ff9e, 0xffb3e0];
  function habiller(ro, couleur, st) {
    ro.equipe.color.setHex(couleur);
    ro.equipe.emissive.setHex(couleur).multiplyScalar(0.25);
    ro.lame.material.color.setHex(couleur);
    ro.halo.material.color.setHex(couleur);
    ro.solB.material.color.setHex(couleur);
    if (st !== ro.tenue) {
      ro.tenue = st;
      ro.coiffes.forEach(function (h, i) { h.visible = i === (st & 3); });
      ro.helice.visible = (st & 3) === 2;
      ro.mat.color.setHex(TEINTES[(st >> 2) & 3]);
      ro.oeil.color.setHex(YEUX[(st >> 4) & 3]);
    }
  }

  // --- Particules (étincelles) ---------------------------------------------------------------------------------
  var NP = 220, P = [];
  function construireParticules() {
    G.part = new T3.InstancedMesh(new T3.IcosahedronGeometry(0.07, 0), basique(0xffffff, { transparent: true, opacity: 0.95, depthWrite: false, blending: T3.AdditiveBlending }), NP);
    G.part.frustumCulled = false;
    for (var i = 0; i < NP; i++) { P.push({ vie: 0 }); tmp.position.set(0, -50, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); G.part.setMatrixAt(i, tmp.matrix); G.part.setColorAt(i, coul.setHex(0xffffff)); }
    R.scene.add(G.part);
  }
  var prochaine = 0;
  function emettre(x, y, z, couleur, n, force, duree, gravite) {
    for (var k = 0; k < n; k++) {
      var i = prochaine, p = P[i]; prochaine = (prochaine + 1) % NP;
      var a = Math.random() * PI * 2, v = force * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.3 + Math.random() * 0.9);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 0.9; p.g = gravite === undefined ? 3 : gravite;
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
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; }
      var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.5)) : 0;
      tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.vie * 7, p.vie * 5, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
      G.part.setMatrixAt(i, tmp.matrix);
    }
    if (actif) G.part.instanceMatrix.needsUpdate = true;
  }

  // --- La station d'une manche ---------------------------------------------------------------------------
  var ST = { cle: '', Sc: 0, portails: [], lunes: [], fixes: [] };
  var COULEURS_PORTAILS = [0x5ff3ff, 0xff7af0, 0xb6ff5c, 0xffb347];
  function viderObstacles() {
    G.obstacles.traverse(function (m) { if (m.material && !m.material.userData.commun) m.material.dispose(); });
    vider(G.obstacles);
  }
  function batir(e) {
    var g = O.geom(e), Sc = e.S, Rw = g.R * K, Rv = Rw / Math.cos(PI / Sc), s, i, m;
    viderObstacles();
    ST.Sc = Sc; ST.portails = []; ST.lunes = []; ST.fixes = [];
    var sp = { Sc: Sc, Rw: Rw, Rv: Rv, G2: g.G * K, DP: g.DP * K, cotes: [] }, masque = '';
    for (s = 0; s < Sc; s++) {
      var a = axe(Sc, s), c = e.qs[s];
      sp.cotes.push({ ox: a.ox, oz: a.oz, porte: c, couleur: c >= 0 ? F.couleur(e, c) : 0 });
      masque += c >= 0 ? '1' : '0';
    }
    // La coque (avec ses spectateurs) ne dépend que du nombre de côtés ; le pont, des portes ouvertes ;
    // l'enceinte (murs, hangars aux couleurs des gardiens) est rebâtie à chaque manche.
    if (G.coque) G.coque.groupe.visible = false;
    if (!G.coques[Sc]) { G.coques[Sc] = D.coque(Sc, Rw); G.station.add(G.coques[Sc].groupe); }
    G.coque = G.coques[Sc]; G.coque.groupe.visible = true;
    if (G.pont) G.pont.visible = false;
    var clePont = Sc + ':' + masque;
    if (!G.ponts[clePont]) { G.ponts[clePont] = D.pont(sp); G.station.add(G.ponts[clePont]); }
    G.pont = G.ponts[clePont]; G.pont.visible = true;
    if (G.enceinte) { G.station.remove(G.enceinte.groupe); G.enceinte.liberer(); }
    G.enceinte = D.enceinte(sp); G.station.add(G.enceinte.groupe);
    // Chaque spectateur porte les couleurs du gardien dont la porte est la plus proche de sa nacelle.
    G.coque.teindre(function (p) {
      var mieux = -9, couleur = 0xffffff, ux = Math.cos(p.angle), uz = Math.sin(p.angle);
      sp.cotes.forEach(function (q) { if (q.porte < 0) return; var d = q.ox * ux + q.oz * uz; if (d > mieux) { mieux = d; couleur = q.couleur; } });
      return couleur;
    });
    // Obstacles de l'arène.
    var nLune = 0;
    for (i = 0; i < e.ob.length; i++) {
      var o = e.ob[i], x = o[0] * K, z = o[1] * K, r = o[2] * K, hh = hash(i * 17 + e.ar * 5 + 3);
      if (o[3] === O.O.POTEAU) continue;
      if (o[3] === O.O.ASTEROIDE) {
        m = D.asteroide(i + e.ar); m.position.set(x, r * 0.8, z);
        m.scale.set(r, r * 0.86, r * 0.96); m.rotation.set(hh * 4, hh * 9, hh * 2); G.obstacles.add(m);
        ST.fixes.push({ m: m, v: 0.3 + hh * 0.4 });
        var cai = D.caillou(); cai.position.set(x + r * 0.95, 0.12, z - r * 0.4); cai.scale.setScalar(r * 0.2); cai.rotation.set(hh * 7, hh * 3, 0); G.obstacles.add(cai);
      } else if (o[3] === O.O.PLANETE) {
        var pl = D.astre(r, e.ar === 5 ? 1 : 0); pl.g.position.set(x, r * 0.75, z);
        G.obstacles.add(pl.g); ST.fixes.push({ m: pl.corps, v: 0.25 });
      } else if (o[3] === O.O.PILIER) {
        var pi = D.pilier(r); pi.position.set(x, 0, z); G.obstacles.add(pi);
      } else if (o[3] === O.O.LUNE) {
        var lu = D.lune(r * 0.98, 3); lu.position.set(x, 0.62, z); lu.castShadow = true; G.obstacles.add(lu);
        ST.lunes.push({ m: lu, i: i, n: nLune++ });
      }
    }
    // Portails : la même couleur pour les deux portails d'une paire.
    var moitie = e.po.length >> 1;
    for (i = 0; i < e.po.length; i++) {
      var q2 = e.po[i], po = D.portail(O.PORTAIL * K, COULEURS_PORTAILS[i % moitie % 4]);
      po.g.position.set(q2[0] * K, 0.04, q2[1] * K);
      G.obstacles.add(po.g); ST.portails.push({ tour: po.tour, colonne: po.colonne, sens: i < moitie ? 1 : -1, g: po.g });
    }
  }
  // Pendant le choix des équipes (en ligne), la station n'est pas refaite à chaque échange (une station
  // refaite coûte une image longue) : une seule fois à la fin du choix, aux portes et couleurs choisies.
  function cleStation(e) { return e.man + ':' + e.ar + ':' + e.S + ':' + (e.ph === O.PH_CHOIX ? 'choix' : e.qs.join(',') + ':' + e.eq.join(',')); }
  function suivreStation(e) { var cle = cleStation(e); if (cle !== ST.cle) { ST.cle = cle; batir(e); viderCometes(); } }
  function animerStation(e, maintenant, dt) {
    ST.fixes.forEach(function (f) { f.m.rotation.y += dt * f.v; });
    ST.portails.forEach(function (p, i) { p.tour.rotation.z += dt * 2.4 * p.sens; p.colonne.material.opacity = 0.24 + 0.1 * Math.sin(maintenant * 4 + i); });
    ST.lunes.forEach(function (l) {
      var o = e.ob[l.i];
      if (!o) return;
      l.m.position.x = o[0] * K; l.m.position.z = o[1] * K; l.m.rotation.y += dt * 0.6;
    });
    if (G.coque) G.coque.maj(maintenant);
    if (G.enceinte) G.enceinte.maj(maintenant);
    G.ciel.maj(dt);
    G.planete.corps.rotation.y += dt * 0.012;
    G.planete.halo.quaternion.copy(R.camera.quaternion);
    G.lune.rotation.y += dt * 0.05; G.lune2.rotation.y += dt * 0.08;
  }
  // Les spectateurs acclament : f de 0 à 1, s secondes ; couleur : ceux de cette équipe sautent plus haut.
  S.acclamer = function (f, s, couleur) { if (G.coque) G.coque.acclamer(f, s, couleur); };

  // --- Horloge du dessin ----------------------------------------------------------------------------------
  // La simulation avance par ticks de 50 ms, qui n'arrivent jamais tout à fait à l'heure (minuterie du
  // navigateur, réseau). Dessiner « entre le tick d'avant et le dernier tick » fige alors l'image un
  // instant puis la fait sauter : les comètes semblent en retard. Le dessin suit donc sa propre horloge,
  // qui avance au rythme des images et se recale en douceur sur la simulation ; chaque comète et chaque
  // bouclier garde ses dernières positions, lues à l'heure de cette horloge (un tick en retard se
  // prolonge sur sa lancée, un tick au plus).
  var H = { rt: 0, k: -1, man: -1, tk: 0, sim: null };
  function horlogeDessin(e, alpha, dt, sim) {
    var tickS = O.TICK / 1000, cible = e.k - 1 + alpha, maintenant = performance.now() / 1000;
    if (e.k !== H.k) { H.k = e.k; H.tk = maintenant; }
    if (H.sim !== sim || H.man !== e.man || Math.abs(cible - H.rt) > 3) { H.rt = cible; H.man = e.man; H.sim = sim; return H.rt; }
    if (maintenant - H.tk > 0.2) H.rt += (cible - H.rt) * Math.min(1, dt * 10);        // simulation arrêtée (pause) : on se pose
    else { H.rt += dt / tickS; H.rt += (cible - H.rt) * Math.min(1, dt * 5); if (H.rt > e.k + 1) H.rt = e.k + 1; }
    return H.rt;
  }
  // Positions récentes d'un objet : [tick, a, b]. pa, pb : sa position au tick d'avant, si on la connaît.
  function noter(h, k, a, b, pa, pb) {
    var n = h.length;
    if (n && (h[n - 1][0] > k || k - h[n - 1][0] > 4)) { h.length = 0; n = 0; }
    if (n && h[n - 1][0] === k) return;
    if (pa !== null && pa !== undefined && (!n || h[n - 1][0] < k - 1)) h.push([k - 1, pa, pb]);
    h.push([k, a, b]);
    while (h.length > 6) h.shift();
  }
  // Position à l'heure rt (dans lu[0], lu[1]). saut : au-delà de cet écart entre deux ticks, l'objet a été
  // déplacé d'un coup (portail) : on ne glisse pas de l'un à l'autre.
  var lu = [0, 0];
  function lire(h, rt, saut) {
    var n = h.length, i;
    if (n === 1 || rt <= h[0][0]) { lu[0] = h[0][1]; lu[1] = h[0][2]; return lu; }
    for (i = n - 1; i > 1; i--) if (rt >= h[i - 1][0]) break;
    var a = h[i - 1], b = h[i], f = (rt - a[0]) / (b[0] - a[0]), dx = b[1] - a[1], dy = b[2] - a[2];
    if (saut && dx * dx + dy * dy > saut * saut) { var q = f < 1 ? a : b; lu[0] = q[1]; lu[1] = q[2]; return lu; }
    if (f > 2) f = 2;
    lu[0] = a[1] + dx * f; lu[1] = a[2] + dy * f;
    return lu;
  }

  // --- Caméra : derrière la porte du joueur, cadre toute la station --------------------------------------
  var cadre = { cle: '', d: 30, tz: 0, elev: 1 };
  // Points à garder à l'écran : les angles de la station (bornes lumineuses) et, sur chaque côté, le mur ou
  // le hangar du gardien. La station carrée y gagne : ses coins ne sont pas sur les bords de l'écran.
  function contour(e) {
    var g = O.geom(e), Sc = e.S, Rw = g.R * K, Rv = Rw / Math.cos(PI / Sc), pts = [], s, k;
    for (k = 0; k < Sc; k++) { var an = PI / 2 + PI / Sc + k * 2 * PI / Sc; pts.push([Math.cos(an) * (Rv + 0.4), 0, Math.sin(an) * (Rv + 0.4)], [Math.cos(an) * (Rv + 0.2), 1.1, Math.sin(an) * (Rv + 0.2)]); }
    for (s = 0; s < Sc; s++) {
      var a = axe(Sc, s), porte = e.qs[s] >= 0, z = Rw + (porte ? 2.1 : 0.45), t = porte ? g.G * K + 0.5 : g.MS * K, h = porte ? 1.0 : 0.75;
      [-1, 1].forEach(function (c) { var p = pointCote(a, z, c * t); pts.push([p[0], 0, p[1]], [p[0], h, p[1]]); });
    }
    return pts;
  }
  function projeteDans(d, tz, elev, a, pts, bornes) {
    var cam = R.camera;
    cam.position.set(a.ox * (tz + Math.cos(elev) * d), Math.sin(elev) * d, a.oz * (tz + Math.cos(elev) * d));
    cam.lookAt(a.ox * tz, 0, a.oz * tz);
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
  function cadrer(e, a) {
    var l = R.l, h = R.h, portrait = l < h * 0.9;
    // Téléphone tenu droit : la station se cadre au-dessus des flèches à l'écran (et du bouton « fort »).
    var fl = portrait && F.manette && F.manette.basFleches ? F.manette.basFleches() : 0;
    var cle = e.S + ':' + e.qs.join('') + ':' + l + ':' + h + ':' + a.ox.toFixed(3) + ':' + a.oz.toFixed(3) + ':' + fl;
    if (cadre.cle === cle) return;
    cadre.cle = cle;
    var cam = R.camera, pts = contour(e);
    cam.fov = portrait ? 46 : 40; cam.aspect = l / h; cam.updateProjectionMatrix();
    var elev = portrait ? 1.2 : 0.98;
    var hautPx = portrait ? (l < 520 ? 104 : 90) : (h < 520 ? 52 : 80), basPx = portrait ? Math.max(30, fl + 8) : 16;
    var bornes = { x: 1 - 2 * 4 / l, haut: 1 - 2 * hautPx / h, bas: -1 + 2 * basPx / h };
    var tz = 0, d = 30;
    for (var passe = 0; passe < 4; passe++) {
      var lo = 4, hi = 300;
      for (var it = 0; it < 28; it++) { var mi = (lo + hi) / 2; if (projeteDans(mi, tz, elev, a, pts, bornes).ok) hi = mi; else lo = mi; }
      d = hi;
      var r = projeteDans(d, tz, elev, a, pts, bornes);
      var milieu = (bornes.haut + bornes.bas) / 2, ecart = (r.ymin + r.ymax) / 2 - milieu;
      tz -= ecart * d * 0.32;
    }
    cadre.d = d; cadre.tz = tz; cadre.elev = elev;
  }
  var secousse = { t: 0, f: 0 };
  function placerCamera(e, a, orbite) {
    cadrer(e, a);
    var cam = R.camera, d = cadre.d, el = cadre.elev, tz = cadre.tz;
    if (orbite === undefined) {
      cam.position.set(a.ox * (tz + Math.cos(el) * d), Math.sin(el) * d, a.oz * (tz + Math.cos(el) * d));
      cam.lookAt(a.ox * tz, 0, a.oz * tz);
      if (secousse.f > 0) { cam.position.x += (Math.random() - 0.5) * secousse.f; cam.position.y += (Math.random() - 0.5) * secousse.f; }
      return;
    }
    var dd = d * 0.92, hz = Math.cos(el * 0.9) * dd;
    cam.position.set(Math.sin(orbite) * hz, Math.sin(el * 0.9) * dd, Math.cos(orbite) * hz);
    cam.lookAt(0, -0.5, 0);
  }
  S.secouer = function (f) { secousse.f = Math.max(secousse.f, f); };
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranRobot = function (e, c) { var ro = G.robots[c]; return ecran(ro.px, 1.2, ro.pz); };
  // Étiquette du pseudo (52-noms) : derrière le robot, sur sa porte, comme « Toi » (au-dessus, elle cacherait
  // le bouclier). Le point donné est le bas de l'étiquette.
  S.positionEcran = function (e, c) {
    var ro = G.robots[c];
    if (!ro || !ro.g.visible || e.sd[c] < 0) return null;
    var a = axe(e.S, e.sd[c]), p = ecran(ro.px + a.ox * 0.75, 0, ro.pz + a.oz * 0.75);
    return p ? { x: p.x, y: p.y + 20 } : null;
  };
  S.ecranPoint = function (x, y, h) { return ecran(x * K, h || 0.6, y * K); };
  S.ecranPorte = function (e, c) { var g = O.geom(e), a = axe(e.S, e.sd[c]), p = pointCote(a, g.R * K, 0); return ecran(p[0], 1.1, p[1]); };
  S.pointPorte = function (e, c) { var g = O.geom(e), a = axe(e.S, e.sd[c]), p = pointCote(a, g.R * K + 0.2, 0); return p; };

  // --- Mon bouclier répond tout de suite ------------------------------------------------------------------
  // Un ordre met un peu de temps à jouer dans la simulation : deux ticks contre les robots, plus le réseau
  // en ligne. Le bouclier du joueur est donc dessiné un peu en avance, là où la simulation le mettra quand
  // elle aura joué les ordres déjà envoyés. Ce délai est mesuré pendant la partie (d'un ordre envoyé à son
  // premier effet à l'écran), et l'avance ne dépasse jamais AVANCE_MAX : le bouclier dessiné recouvre
  // toujours celui de la simulation, qui seule décide des rebonds (310 par tick, demi-largeur 1200).
  var AVANCE_MAX = 150, DELAI_LOCAL = 90;
  var AV = { hist: [], delai: 0, attente: null, cle: '', mode: '' };
  S.ordreEnvoye = function (o, t) {
    if (o[0] !== 1) return;
    var h = AV.hist, v = o[1];
    if (h.length && h[h.length - 1][1] === v) return;             // simple rappel de la même direction
    h.push([t, v]);
    while (h.length > 2 && h[1][0] < t - 2000) h.shift();
    AV.attente = { v: v, t: t, k: -1 };
  };
  // Somme des directions envoyées pendant les d dernières millisecondes (en « ms × centièmes de vitesse »).
  function envoyePendant(maintenant, d) {
    var h = AV.hist, s = 0, fin = maintenant;
    for (var i = h.length - 1; i >= 0 && fin > maintenant - d; i--) {
      var debut = Math.max(h[i][0], maintenant - d);
      if (debut < fin) s += h[i][1] * (fin - debut);
      fin = h[i][0];
    }
    return s;
  }
  function avance(e, moi, rt, pp) {
    var pa = F.partie, cle = e.man + ':' + moi;
    if (cle !== AV.cle) { AV.cle = cle; AV.hist = []; AV.attente = null; }
    if (e.ph !== 1 || !pa || (pa.mode !== 'local' && pa.mode !== 'en-ligne') || pa.enPause || !e.ctl || e.ctl[moi] !== 0) return pp;
    var maintenant = performance.now();
    if (AV.mode !== pa.mode) { AV.mode = pa.mode; AV.delai = pa.mode === 'local' ? DELAI_LOCAL : AVANCE_MAX; }
    // Délai mesuré : l'ordre attendu est arrivé dans la simulation (tick k), puis à l'écran (rt ≥ k − 1).
    var at = AV.attente;
    if (at) {
      if (at.k < 0 && e.jx[moi] === at.v) at.k = e.k;
      if (at.k >= 0 && rt >= at.k - 1) {
        var mesure = Math.max(20, Math.min(1000, maintenant - at.t));
        AV.delai = AV.delai * 0.7 + mesure * 0.3;
        AV.attente = null;
      } else if (maintenant - at.t > 1500) AV.attente = null;
    }
    var g = O.geom(e), lim = g.G - g.PW + 250, d = Math.min(AV.delai, AVANCE_MAX);
    var p = pp + g.PS * envoyePendant(maintenant, d) / (100 * O.TICK);
    return Math.max(-lim, Math.min(lim, p));
  }

  // --- Robots à l'écran ------------------------------------------------------------------------------------
  function majRobots(e, prec, rt, moi, maintenant, dt) {
    var g = O.geom(e), k = e.k;
    for (var c = 0; c < O.CAMPS; c++) {
      var ro = G.robots[c], vis = c < e.nc && !!e.ac[c] && e.sd[c] >= 0;
      ro.g.visible = vis;
      if (!vis) continue;
      habiller(ro, F.couleur(e, c), e.st[c]);
      var a = axe(e.S, e.sd[c]), pp = e.pp[c];
      if (rt !== null) { noter(ro.hp, e.k, pp, 0, prec && prec.pp && prec.man === e.man && prec.S === e.S ? prec.pp[c] : null, 0); pp = lire(ro.hp, rt, 0)[0]; }
      if (c === moi && rt !== null) pp = avance(e, moi, rt, pp);
      var t = pp * K, zb = g.DP * K;
      var pr = pointCote(a, zb + 0.8, t), pb = pointCote(a, zb - 0.02, t);
      ro.px = pr[0]; ro.pz = pr[1];
      var mouv = (pp - ro.pp) / Math.max(dt, 0.001) * K;
      ro.pp = pp;
      ro.g.position.set(pr[0], 0, pr[1]);
      ro.g.rotation.y = Math.atan2(-a.ox, -a.oz);
      ro.corps.position.y = 0.72 + Math.sin(maintenant * 3 + c * 1.3) * 0.05;
      ro.corps.rotation.z = Math.max(-0.35, Math.min(0.35, -mouv * 0.05));
      // Bouclier : devant le robot, à la largeur de la simulation.
      ro.bouclier.position.set(0, 0.55, 0.82);
      ro.largeur(g.PW * 2 * K);
      var charge = e.pw[c] > k, pret = (e.fl & O.F_FORT) && e.pr[c] <= k;
      var choc = maintenant - ro.choc, pulse = choc < 0.25 ? 1 + 0.35 * (1 - choc / 0.25) : 1;
      ro.lame.material.opacity = charge ? 0.95 : 0.74 + 0.08 * Math.sin(maintenant * 4 + c);
      ro.halo.material.opacity = charge ? 0.55 + 0.2 * Math.sin(maintenant * 40) : (choc < 0.25 ? 0.4 * (1 - choc / 0.25) : 0);
      ro.lisere.material.color.setHex(charge ? 0xfff38a : pret ? 0xffffff : 0xbfc8e6);
      ro.bouclier.scale.y = pulse * (charge ? 1.25 : 1);
      var pousse = 0.8 + 0.35 * Math.sin(maintenant * 30 + c) + Math.min(1.2, Math.abs(mouv) * 0.25);
      ro.flamme.scale.y = 0.34 * pousse;
      ro.feu.material.opacity = 0.35 + 0.25 * pousse;
      if (ro.helice.visible) ro.helice.rotation.y += dt * 18;
      // Il cligne des yeux de temps en temps.
      ro.yeux.scale.y = (maintenant * 0.31 + c * 0.37) % 1 < 0.03 ? 0.15 : 1;
      var estMoi = c === moi;
      ro.anneau.material.color.setHex(estMoi ? 0xffffff : F.couleur(e, c));
      ro.anneau.scale.setScalar(estMoi ? 1.12 + 0.1 * Math.sin(maintenant * 5) : 0.95);
      ro.anneau.material.opacity = estMoi ? 1 : 0.7;
      if (charge && Math.random() < dt * 30) emettre(pb[0] + (Math.random() - 0.5) * g.PW * 2 * K, 0.55, pb[1], 0xfff38a, 1, 0.6, 0.35, 0);
    }
  }
  S.choc = function (c) { G.robots[c].choc = performance.now() / 1000; };

  // --- Comètes à l'écran -------------------------------------------------------------------------------------
  // Une comète : un noyau de glace à facettes qui tourne, une lueur à la couleur du dernier robot qui l'a
  // touchée, une étoile de lumière, un reflet sur le pont et une queue en ruban qui s'effile.
  var cometes = {};
  var BLANC_GLACE = 0xbfe9ff, OR = 0xffcf3a, LG_RUBAN = 26;
  var OC = null;
  // Goutte : ronde devant (z = 0), effilée derrière (jusqu'à z = -1).
  function goutte() {
    var g = new T3.SphereGeometry(1, 14, 10), p = g.attributes.position;
    for (var i = 0; i < p.count; i++) {
      var z = p.getZ(i);
      if (z < 0) { var f = 1 + z; p.setXYZ(i, p.getX(i) * (0.25 + 0.75 * f), p.getY(i) * (0.25 + 0.75 * f), z * 3.2); }
    }
    return g;
  }
  function outilsComete() {
    if (OC) return OC;
    var g = new T3.IcosahedronGeometry(1, 1), p = g.attributes.position, i;
    for (i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var f = 0.8 + 0.4 * hash((Math.round(x * 40) * 7 + Math.round(y * 40) * 131 + Math.round(z * 40) * 1999) | 0);
      p.setXYZ(i, x * f, y * f, z * f);
    }
    g.computeVertexNormals();
    var idx = [];
    for (i = 0; i < LG_RUBAN - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    OC = {
      noyau: g, plan: new T3.PlaneGeometry(1, 1), idx: idx, goutte: goutte(),
      ruban: basique(0xffffff, { vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide }),
      // Étoile à quatre branches, fine, pour l'éclat.
      eclat: A.toile(128, function (c, n) {
        var m = n / 2, gr = c.createRadialGradient(m, m, 0, m, m, m);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, n, n);
        c.fillStyle = 'rgba(255,255,255,0.95)';
        for (var b = 0; b < 4; b++) {
          c.save(); c.translate(m, m); c.rotate(b * PI / 2);
          c.beginPath(); c.moveTo(0, -n * 0.035); c.quadraticCurveTo(n * 0.12, 0, m * 0.98, 0); c.quadraticCurveTo(n * 0.12, 0, 0, n * 0.035); c.closePath(); c.fill();
          c.restore();
        }
      }),
    };
    return OC;
  }
  function couleurComete(e, cm) {
    if (cm[C.G]) return OR;
    if (cm[C.L] < 0) return BLANC_GLACE;
    return F.couleur(e, cm[C.L]);
  }
  function modeleComete() {
    var o = outilsComete(), g = new T3.Group();
    var noyau = maille(o.noyau, lambert(0xffffff, { flatShading: true, emissive: 0xbfe9ff, emissiveIntensity: 0.75 })); noyau.scale.setScalar(0.3);
    var halo = maille(o.plan, basique(0xbfe9ff, { map: A.halo(), transparent: true, opacity: 0.9, depthWrite: false, blending: T3.AdditiveBlending })); halo.scale.setScalar(1.7);
    var eclat = maille(o.plan, basique(0xffffff, { map: o.eclat, transparent: true, opacity: 0.85, depthWrite: false, blending: T3.AdditiveBlending })); eclat.scale.setScalar(1.5);
    g.add(noyau); g.add(halo); g.add(eclat);
    // Chevelure : une goutte de lumière qui s'étire derrière le noyau, dans le sens de la course.
    var chevelure = maille(o.goutte, basique(0xbfe9ff, { transparent: true, opacity: 0.5, depthWrite: false, blending: T3.AdditiveBlending }));
    g.add(chevelure);
    // Reflet sur le pont, sous la comète.
    var sol = maille(o.plan, basique(0xbfe9ff, { map: A.halo(), transparent: true, opacity: 0.4, depthWrite: false, blending: T3.AdditiveBlending }));
    sol.rotation.x = -PI / 2; sol.scale.setScalar(1.9);
    var geo = new T3.BufferGeometry(), pos = new Float32Array(LG_RUBAN * 6), col = new Float32Array(LG_RUBAN * 6);
    var aPos = new T3.BufferAttribute(pos, 3), aCol = new T3.BufferAttribute(col, 3);
    aPos.setUsage(T3.DynamicDrawUsage); aCol.setUsage(T3.DynamicDrawUsage);
    geo.setAttribute('position', aPos); geo.setAttribute('color', aCol); geo.setIndex(o.idx); geo.setDrawRange(0, 0);
    var ruban = new T3.Mesh(geo, o.ruban); ruban.frustumCulled = false;
    G.cometes.add(g); G.cometes.add(sol); G.cometes.add(ruban);
    return { g: g, noyau: noyau, halo: halo, eclat: eclat, chevelure: chevelure, sol: sol, ruban: ruban, pos: pos, col: col, trace: [], h: [], ne: performance.now() / 1000, x: 0, z: 0, tour: hash(Math.floor(performance.now())) * 6 };
  }
  function oterComete(m) {
    G.cometes.remove(m.g); G.cometes.remove(m.sol); G.cometes.remove(m.ruban);
    m.ruban.geometry.dispose(); m.chevelure.material.dispose(); m.noyau.material.dispose(); m.halo.material.dispose(); m.eclat.material.dispose(); m.sol.material.dispose();
  }
  function viderCometes() { Object.keys(cometes).forEach(function (id) { oterComete(cometes[id]); delete cometes[id]; }); }
  // Queue en ruban : de la comète (tete) le long de ses positions récentes, large devant, effilée derrière.
  function tracerRuban(m, tx, ty, tz, couleur, lg, largeur) {
    var t = m.trace, n = Math.min(lg, t.length + 1), pos = m.pos, col = m.col, i;
    if (n < 2) { m.ruban.geometry.setDrawRange(0, 0); return; }
    coul.setHex(couleur);
    for (i = 0; i < n; i++) {
      var px = i ? t[i - 1][0] : tx, pz = i ? t[i - 1][1] : tz, py = i ? t[i - 1][2] : ty;
      var ax = i > 1 ? t[i - 2][0] : tx, az = i > 1 ? t[i - 2][1] : tz, bx = i < n - 1 ? t[i][0] : px, bz = i < n - 1 ? t[i][1] : pz;
      if (i === 0) { ax = tx; az = tz; }
      var dx = ax - bx, dz = az - bz, d = Math.sqrt(dx * dx + dz * dz) || 1, f = 1 - i / (lg - 1), w = largeur * (0.25 + 0.75 * f) * f;
      var nx = -dz / d * w, nz = dx / d * w, o = i * 6;
      pos[o] = px + nx; pos[o + 1] = py; pos[o + 2] = pz + nz; pos[o + 3] = px - nx; pos[o + 4] = py; pos[o + 5] = pz - nz;
      // Blanche près du noyau, à la couleur du robot ensuite, éteinte au bout.
      var blanc = Math.max(0, 1 - i / 4) * 0.55, e2 = f * f * 0.95;
      var r = (coul.r + (1 - coul.r) * blanc) * e2, v = (coul.g + (1 - coul.g) * blanc) * e2, b = (coul.b + (1 - coul.b) * blanc) * e2;
      col[o] = col[o + 3] = r; col[o + 1] = col[o + 4] = v; col[o + 2] = col[o + 5] = b;
    }
    m.ruban.geometry.attributes.position.needsUpdate = true; m.ruban.geometry.attributes.color.needsUpdate = true;
    m.ruban.geometry.setDrawRange(0, (n - 1) * 6);
  }
  function majCometes(e, prec, rt, maintenant, dt) {
    var vus = {}, avant = {}, k = e.k, cam = R.camera;
    if (prec && prec.cm && prec.man === e.man) prec.cm.forEach(function (cm) { avant[cm[C.ID]] = cm; });
    for (var i = 0; i < e.cm.length; i++) {
      var cm = e.cm[i], id = cm[C.ID], m = cometes[id];
      vus[id] = 1;
      if (!m) { m = cometes[id] = modeleComete(); }
      var p0 = avant[id];
      noter(m.h, k, cm[C.X] * K, cm[C.Y] * K, p0 ? p0[C.X] * K : null, p0 ? p0[C.Y] * K : null);
      var pl = lire(m.h, rt, 1.6), wx = pl[0], wz = pl[1];
      var couleur = couleurComete(e, cm), fort = !!cm[C.F], dor = !!cm[C.G];
      var attente = k < cm[C.A], age = maintenant - m.ne;
      var s = attente ? rebond(Math.min(1, age / 0.6)) : 1;
      var hauteur = 0.45 + (attente ? 0.25 * Math.sin(maintenant * 6) : 0);
      m.g.position.set(wx, hauteur, wz);
      var pulse = 1 + 0.1 * Math.sin(maintenant * (dor ? 14 : 8) + id);
      m.noyau.scale.setScalar(0.3 * s * (dor ? 1.15 : 1));
      m.noyau.rotation.set(maintenant * 2.1 + m.tour, maintenant * 3.3 + m.tour, 0);
      m.noyau.material.color.setHex(dor ? 0xffe9a0 : 0xffffff);
      m.noyau.material.emissive.setHex(couleur).lerp(coul2.setHex(0xffffff), dor ? 0.25 : 0.45);
      m.halo.material.color.setHex(couleur); m.sol.material.color.setHex(couleur);
      // La chevelure suit la vitesse de la comète (elle disparaît pendant l'apparition).
      m.chevelure.visible = !attente;
      m.chevelure.material.color.setHex(couleur);
      m.chevelure.rotation.y = Math.atan2(cm[C.VX], cm[C.VY]);
      m.chevelure.scale.set(0.4, 0.36, (fort ? 0.62 : 0.4) * (0.9 + 0.1 * Math.sin(maintenant * 23 + id)) * (dor ? 1.15 : 1));
      m.halo.quaternion.copy(cam.quaternion); m.eclat.quaternion.copy(cam.quaternion);
      m.eclat.rotateZ(maintenant * (dor ? 1.6 : 0.7) + m.tour);
      m.halo.scale.setScalar(1.7 * s * pulse * (fort ? 1.35 : 1) * (dor ? 1.2 : 1));
      m.eclat.scale.setScalar((dor ? 2.3 : fort ? 2.0 : 1.35) * s * (0.85 + 0.15 * Math.sin(maintenant * 11 + id)));
      m.eclat.material.color.setHex(dor ? 0xfff0b0 : 0xffffff);
      m.sol.position.set(wx, 0.03, wz); m.sol.scale.setScalar(1.9 * s * (fort ? 1.3 : 1));
      // Queue : positions récentes (pas pendant l'apparition).
      if (!attente) {
        var dernier = m.trace[0], lg = fort ? LG_RUBAN : dor ? 22 : 18;
        if (dernier && (wx - dernier[0]) * (wx - dernier[0]) + (wz - dernier[1]) * (wz - dernier[1]) > 9) m.trace = [];
        else if (!dernier || (wx - dernier[0]) * (wx - dernier[0]) + (wz - dernier[1]) * (wz - dernier[1]) > 0.012) m.trace.unshift([wx, wz, hauteur]);
        if (m.trace.length > lg) m.trace.length = lg;
        tracerRuban(m, wx, hauteur, wz, couleur, lg, fort ? 0.36 : dor ? 0.32 : 0.27);
        if (Math.random() < dt * (dor ? 28 : fort ? 40 : 9)) emettre(wx, hauteur, wz, dor ? 0xffe680 : fort ? 0xfff3c0 : couleur, 1, fort ? 0.9 : 0.45, dor ? 0.5 : 0.35, dor ? 0.5 : 0);
      } else { m.trace = []; m.ruban.geometry.setDrawRange(0, 0); }
    }
    Object.keys(cometes).forEach(function (id) { if (!vus[id]) { oterComete(cometes[id]); delete cometes[id]; } });
  }
  S.cometeEcran = function (e, id) { var m = cometes[id]; return m ? ecran(m.g.position.x, m.g.position.y + 0.5, m.g.position.z) : null; };
  S.cometeMonde = function (id) { var m = cometes[id]; return m ? [m.g.position.x, m.g.position.y, m.g.position.z] : null; };

  // Étiquette « Toi » derrière son robot, sur sa porte : au-dessus, elle cacherait le bouclier.
  var etiq = null, hautEtiq = 0;
  function majEtiquette(e, moi) {
    if (!etiq) { etiq = F.creer('div', 'etiq3d moi'); document.getElementById('etiquettes').appendChild(etiq); }
    if (moi === null || moi === undefined || moi < 0 || !e.ac[moi] || e.sd[moi] < 0) { etiq.style.display = 'none'; return; }
    if (etiq.textContent !== F.T('nom.toi')) { etiq.textContent = F.T('nom.toi'); hautEtiq = 0; }
    var ro = G.robots[moi], a = axe(e.S, e.sd[moi]), p = ecran(ro.px + a.ox * 0.75, 0, ro.pz + a.oz * 0.75);
    if (!p) { etiq.style.display = 'none'; return; }
    // Avec les pseudos (52-noms), « Toi » est déjà écrit avec les noms des autres : celle-ci se cache.
    etiq.style.display = F.noms && F.noms.actif() ? 'none' : 'block';
    if (!hautEtiq) hautEtiq = etiq.offsetHeight || 20;
    etiq.style.left = p.x + 'px'; etiq.style.top = (p.y + hautEtiq) + 'px';
  }

  // Bouton du renvoi puissant : caché si le niveau ne l'a pas, grisé pendant la recharge.
  var boutonFort = null;
  function majBouton(e, moi) {
    if (!boutonFort) boutonFort = document.getElementById('act-fort');
    if (!boutonFort) return;
    var permis = !!(e.fl & O.F_FORT);
    if (boutonFort.style.display !== (permis ? '' : 'none')) boutonFort.style.display = permis ? '' : 'none';
    var attente = permis && moi >= 0 && e.pr[moi] > e.k;
    if (boutonFort.classList.contains('attente') !== attente) boutonFort.classList.toggle('attente', attente);
  }

  // --- Partie ------------------------------------------------------------------------------------------
  var MOI = { a: null };
  S.entrer = function (e, M) { ST.cle = ''; cadre.cle = ''; if (e) suivreStation(e); };
  S.quitter = function () { if (etiq) etiq.style.display = 'none'; };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var maintenant = performance.now() / 1000, moi = M ? M.moi : -1;
    suivreStation(e);
    var a = axe(e.S, moi >= 0 && e.sd[moi] >= 0 ? e.sd[moi] : 0);
    secousse.f = Math.max(0, secousse.f - dt * 1.2);
    placerCamera(e, a);
    animerStation(e, maintenant, dt);
    var rt = horlogeDessin(e, alpha, dt, 'partie');
    majRobots(e, prec, rt, moi, maintenant, dt);
    majCometes(e, prec, rt, maintenant, dt);
    majParticules(dt);
    majEtiquette(e, moi);
    majBouton(e, moi);
    MOI.a = a;
  };

  // --- Menus : une station vivante derrière les écrans (quatre robots jouent) --------------------------------
  var demo = { s: null, acc: 0, angle: 0.3, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var cartes = O.ARENES, carte = cartes[demo.graine % cartes.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 3] });
    for (var k = 0; k < O.PREPARATION + 80; k++) demo.s.avancer([]);
    demo.acc = 0; ST.cle = ''; cadre.cle = '';
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, maintenant = performance.now() / 1000;
    if (etiq) etiq.style.display = 'none';
    suivreStation(e);
    demo.angle += dt * 0.07;
    placerCamera(e, axe(e.S, 0), demo.angle);
    animerStation(e, maintenant, dt);
    var rt = horlogeDessin(e, demo.acc / tickS, dt, demo.s);
    majRobots(e, demo.s.prec, rt, -1, maintenant, dt);
    majCometes(e, demo.s.prec, rt, maintenant, dt);
    majParticules(dt);
  };

  // --- Affiche (window.JEL_AFFICHE) : un petit robot renvoie une comète dorée, en gros plan ------------------
  S.affiche = function () {
    S.modeAffiche = true;
    var s = new TR.Simulation(SIM, 20261217, { mode: 'chacun4', carte: 'asteroides', camps: 4, ctl: [2, 3, 3, 2] });
    for (var k = 0; k < O.PREPARATION + 300; k++) s.avancer([]);
    var e = s.etat, maintenant = performance.now() / 1000;
    ST.cle = ''; suivreStation(e);
    e.pp[0] = 0;                                  // le héros au milieu de sa porte
    majRobots(e, null, null, -1, maintenant, 0.016);
    viderCometes();
    var g = O.geom(e), a = axe(e.S, e.sd[0]), ro = G.robots[0];
    // Le héros : le robot 0, bouclier chargé, qui frappe une comète dorée.
    ro.coiffes.forEach(function (h, i) { h.visible = i === 0; }); ro.helice.visible = false;
    ro.mat.color.setHex(TEINTES[0]);
    ro.lame.material.opacity = 0.9; ro.halo.material.opacity = 0.16; ro.lisere.material.color.setHex(0xffffff);
    ro.bouclier.scale.y = 1.1; ro.bouclier.position.y = 0.42; ro.corps.rotation.z = -0.18; ro.corps.position.y = 0.78;
    ro.anneau.visible = false; ro.solB.visible = false; ro.ombre.visible = true;
    var D = g.DP * K;
    var pc = pointCote(a, D - 0.5, g.PW * K * 0.55);
    var cm = modeleComete(); cometes.affiche = cm;
    cm.g.position.set(pc[0], 0.85, pc[1]);
    cm.noyau.material.color.setHex(0xffe9a0); cm.noyau.material.emissive.setHex(0xffd94d); cm.noyau.scale.setScalar(0.27); cm.noyau.rotation.set(0.6, 0.9, 0);
    cm.halo.material.color.setHex(OR); cm.sol.material.color.setHex(OR); cm.eclat.material.color.setHex(0xfff0b0);
    cm.chevelure.visible = false;
    cm.halo.scale.setScalar(1.5); cm.eclat.scale.setScalar(2.2); cm.sol.position.set(pc[0], 0.03, pc[1]); cm.sol.scale.setScalar(1.6);

    // Queue dorée : la comète arrivait du centre, de biais ; elle vient de toucher le bouclier.
    for (var q = 1; q < 22; q++) { var pt = pointCote(a, D - 0.5 - q * 0.24, g.PW * K * 0.55 + q * 0.13); cm.trace.push([pt[0], pt[1], 0.85 - q * 0.012]); }
    tracerRuban(cm, pc[0], 0.85, pc[1], OR, 22, 0.3);
    var graine = 4242;
    function hasard() { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff; }
    var choc = pointCote(a, D - 0.3, g.PW * K * 0.5);
    for (var i = 0; i < 34; i++) {
      var p = P[i], an = hasard() * PI * 2, r = 0.2 + hasard() * 1.0;
      p.x = choc[0] + Math.cos(an) * r * 0.7; p.z = choc[1] + Math.sin(an) * r * 0.5; p.y = 0.45 + hasard() * 0.9;
      p.vx = p.vy = p.vz = 0; p.g = 0; p.vie = p.max = 30; p.s = 0.14 + hasard() * 0.3;
      G.part.setColorAt(i, coul.setHex(i % 3 ? 0xffd75a : 0xfff6cf));
    }
    if (G.part.instanceColor) G.part.instanceColor.needsUpdate = true;
    majParticules(0.0001);
    var cam = R.camera, l = R.l || 600, h = R.h || 800;
    cam.fov = l < h ? 44 : 36; cam.aspect = l / h; cam.updateProjectionMatrix();
    // Caméra basse, de trois quarts, côté centre de la station : le robot fait face, sa porte derrière lui,
    // et la grande planète violette au fond.
    var oeil = pointCote(a, D - 3.9, -2.5), vise = pointCote(a, D + 0.2, 0.42);
    cam.position.set(oeil[0], 2.5, oeil[1]);
    cam.lookAt(vise[0], 0.95, vise[1]);
    // La géante à anneaux, plus loin et plus petite que dans la partie : on la voit entière derrière le robot.
    var loin = pointCote(a, D + 150, 132);
    G.planete.g.position.set(loin[0], -30, loin[1]); G.planete.g.scale.setScalar(0.62);
    G.planete.halo.quaternion.copy(cam.quaternion);
    cm.halo.quaternion.copy(cam.quaternion); cm.eclat.quaternion.copy(cam.quaternion); cm.eclat.rotateZ(0.4);
  };
})();
