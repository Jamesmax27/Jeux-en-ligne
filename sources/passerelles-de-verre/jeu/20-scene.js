/*
 * 20-scene (Passerelles de Verre) : la scène 3D (Three.js réduit, bloc fete-three).
 * La nuit, une passerelle de dalles de verre entre le toit de deux tours, la ville illuminée tout en bas. Vue en
 * plongée depuis l'arrière du joueur : l'arrivée est en haut de l'écran. Pendant que le chemin est montré, la
 * caméra recule pour montrer toute la passerelle ; puis elle suit le joueur, sans tourner. Formes dans
 * 18-decor, outils dans 15-atelier.
 *
 * Le dessin place lui-même chaque funambule entre deux ticks (la simulation fournit exporter et importer :
 * pas d'état précédent) : sauts d'une dalle, chute dans le filet, rebond jusqu'au départ, arrivée.
 * Toutes les formes et matières sont faites au démarrage (les huit passerelles comprises) : rien n'est créé
 * pendant une manche.
 *
 * Repère : la dalle (x, y) de la simulation est en ((x − cx) × PAS, 0, −y × PAS) ; y vers le haut.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, O = F.O, TR = F.TR, SIM = F.SIM, A = F.atelier, D = F.decor;
  var S = F.scene = {};
  var R = S.R = { renderer: null, camera: null, scene: null, pr: 1, lent: 0, l: 0, h: 0 };
  var PI = Math.PI, PAS = D.PAS, FILET_Y = D.FILET_Y, BORD = D.BORD;
  var tmp = new T3.Object3D(), coul = new T3.Color(), coul2 = new T3.Color(), v3 = new T3.Vector3();
  var OR = 0xfff0b8;                 // lumière du chemin montré (et du rappel)

  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lisse(f) { f = borne(f, 0, 1); return f * f * (3 - 2 * f); }
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }

  // --- Rendu ----------------------------------------------------------------------------------------
  S.init = function () {
    var cv = document.getElementById('scene');
    try {
      R.renderer = new T3.WebGLRenderer({ canvas: cv, antialias: (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' });
    } catch (e) { R.renderer = null; return false; }
    if (!R.renderer || !R.renderer.getContext()) return false;
    A.rendu(R.renderer);
    R.pr = Math.min(window.devicePixelRatio || 1, 2);
    R.camera = new T3.PerspectiveCamera(50, 1, 0.3, 1200);
    R.scene = new T3.Scene();
    R.scene.background = new T3.Color(0x060a1e);
    R.scene.fog = new T3.Fog(new T3.Color(0x1a1a3c), 70, 380);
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
    cadres.cle = '';
  };
  // Appareil lent : voitures, public et lanternes d'abord (qualité 0), puis la finesse de l'image.
  S.lenteur = function (dtMs) {
    if (dtMs > 40) R.lent++; else if (R.lent > 0) R.lent -= 0.25;
    if (R.lent <= 90) return;
    if (A.baisser()) R.lent = 0;
    else if (R.pr > 1) { R.pr = Math.max(1, R.pr - 0.5); R.lent = 0; S.taille(); }
  };
  S.rendre = function () { if (R.renderer) R.renderer.render(R.scene, R.camera); };

  // --- Monde fixe ------------------------------------------------------------------------------------
  var G = S.G = {};
  function construire() {
    var sc = R.scene;
    G.hemi = new T3.HemisphereLight(0x8c9ee0, 0x3a2448, 1.35); sc.add(G.hemi);
    G.lune = new T3.DirectionalLight(0xd0daff, 1.25); G.lune.position.set(-0.45, 1, 0.35); sc.add(G.lune);
    G.ville = new T3.DirectionalLight(0xffb07a, 0.55); G.ville.position.set(0.3, -0.6, -0.4); sc.add(G.ville);
    G.ciel = D.ciel(); sc.add(G.ciel.groupe);
    G.cite = D.ville(); sc.add(G.cite.groupe);
    G.depart = D.toitDepart(); G.depart.groupe.position.z = BORD; sc.add(G.depart.groupe);
    G.arrivee = D.toitArrivee(); sc.add(G.arrivee.groupe);
    G.halosToits = halos(G.depart.halos.map(function (h) { return [h[0], h[1], h[2] + BORD, h[3], h[4]]; }));
    sc.add(G.halosToits);
    G.halosArrivee = halos(G.arrivee.halos); G.arrivee.groupe.add(G.halosArrivee);
    // Les huit passerelles, bâties tout de suite (une seule visible).
    G.passerelles = O.PASSERELLES.map(function (P, ip) {
      var pa = D.passerelle(P, ip);
      if (pa.halos.length) pa.groupe.add(halos(pa.halos));
      pa.groupe.visible = false; sc.add(pa.groupe);
      return pa;
    });
    G.passerelle = null; G.ca = -1;
    // Lanternes flottantes (la passerelle des lanternes).
    var fl = G.passerelles[1].flottants;
    G.flottants = new T3.InstancedMesh(D.lanterne(), new T3.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }), fl.length);
    fl.forEach(function (f, i) { G.flottants.setColorAt(i, coul.setHex(f.c)); });
    G.flottants.frustumCulled = false; G.flottants.visible = false; sc.add(G.flottants);
    G.halosFlottants = pointsHalos(fl.length, 2.4); G.halosFlottants.visible = false; sc.add(G.halosFlottants);
    fl.forEach(function (f, i) { coul.setHex(f.c); G.halosFlottants.geometry.attributes.color.setXYZ(i, coul.r, coul.g, coul.b); });
    // Dalles de verre, leur lumière, le filet.
    var dl = D.dalles(O.NG);
    G.dalles = dl.dalles; G.lueurs = dl.lueurs; sc.add(G.dalles); sc.add(G.lueurs);
    G.vis = []; G.cassee = [];
    for (var q = 0; q < O.NG; q++) { G.vis.push(-1); G.cassee.push(false); G.dalles.setMatrixAt(q, cache()); G.lueurs.setMatrixAt(q, cache()); G.lueurs.setColorAt(q, coul.setHex(0xffffff)); }
    G.filet = D.filet(); sc.add(G.filet.mesh);
    // Funambules, et ce qui les accompagne (anneaux, lueurs, ombres, lanternes du balancier).
    G.f = []; for (var c = 0; c < O.CAMPS; c++) { var p = D.funambule(); G.f.push(p); sc.add(p.g); }
    var ann = new T3.RingGeometry(0.42, 0.56, 36); ann.rotateX(-PI / 2);
    G.anneaux = new T3.InstancedMesh(ann, D.additif(0xffffff, { opacity: 0.95 }), O.CAMPS);
    var lu = new T3.CircleGeometry(0.62, 28); lu.rotateX(-PI / 2);
    G.lueursF = new T3.InstancedMesh(lu, D.additif(0xffffff, { map: A.halo(), opacity: 0.8 }), O.CAMPS);
    var om = new T3.CircleGeometry(0.4, 22); om.rotateX(-PI / 2);
    G.ombres = new T3.InstancedMesh(om, new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false, map: A.halo() }), O.CAMPS);
    G.lanternes = new T3.InstancedMesh(D.lanterne(), new T3.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }), O.CAMPS * 2);
    G.halosLanternes = pointsHalos(O.CAMPS * 2, 1.3);
    [G.anneaux, G.lueursF, G.ombres, G.lanternes].forEach(function (m, i) {
      m.frustumCulled = false; m.renderOrder = 4 + i; sc.add(m);
      for (var j = 0; j < m.count; j++) { m.setMatrixAt(j, cache()); m.setColorAt(j, coul.setHex(0xffffff)); }
    });
    G.lanternes.scale.setScalar(1);
    sc.add(G.halosLanternes);
    construireParticules();
    construireOndes();
  }
  function cache() { tmp.position.set(0, -500, 0); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0); tmp.updateMatrix(); return tmp.matrix; }
  // Halos fixes : [x, y, z, taille, couleur] (une seule taille par groupe : la plus grande de la liste).
  function halos(liste) {
    var n = liste.length, pts = pointsHalos(n, liste.reduce(function (m, h) { return Math.max(m, h[3]); }, 1));
    var pos = pts.geometry.attributes.position, col = pts.geometry.attributes.color;
    liste.forEach(function (h, i) { pos.setXYZ(i, h[0], h[1], h[2]); coul.setHex(h[4]); col.setXYZ(i, coul.r, coul.g, coul.b); });
    return pts;
  }
  function pointsHalos(n, taille) {
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T3.DynamicDrawUsage));
    g.setAttribute('color', new T3.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T3.DynamicDrawUsage));
    var p = new T3.Points(g, new T3.PointsMaterial({ size: taille, vertexColors: true, map: A.halo(), transparent: true, depthWrite: false, blending: T3.AdditiveBlending, opacity: 0.85 }));
    p.frustumCulled = false; p.renderOrder = 8;
    return p;
  }

  // --- Passerelle de la manche ------------------------------------------------------------------------
  function choisirPasserelle(e) {
    var ca = e.ca;
    if (G.ca === ca && G.passerelle) return;
    if (G.passerelle) G.passerelle.groupe.visible = false;
    G.ca = ca; G.passerelle = G.passerelles[ca]; G.passerelle.groupe.visible = true;
    var P = O.PASSERELLES[ca];
    G.arrivee.groupe.position.z = zFinDe(P.L);
    G.filet.poser(G.passerelle.x0, G.passerelle.x1, G.passerelle.z0, G.passerelle.z1);
    G.filet.mat.uniforms.uCol.value.setHex(ca === 7 ? 0xffcf6a : ca === 1 ? 0xffb066 : 0x5fe2ff);
    G.flottants.visible = G.halosFlottants.visible = O.CARTES[ca] === 'lanternes';
    for (var q = 0; q < O.NG; q++) { G.vis[q] = -1; G.cassee[q] = false; }
    cadres.cle = ''; cam.pret = false;
  }
  function zFinDe(L) { return -(L - 1) * PAS - BORD; }
  function xCase(e, q) { return (q % e.W - e.cx) * PAS; }
  function zCase(e, q) { return -((q / e.W) | 0) * PAS; }
  // Place d'attente sur le toit de départ (coéquipiers côte à côte).
  function placeDepart(e, c, o) { o.x = (e.sd[c] - (e.n - 1) / 2) * 0.74; o.z = BORD + 1.55; return o; }
  // Place sur le toit d'arrivée, selon l'ordre d'arrivée (au milieu d'abord).
  var RANGS_ARRIVEE = [0, -1, 1, -2, 2, -3, 3, -4];
  function placeArrivee(e, c, o) {
    var r = 0;
    for (var b = 0; b < e.nc; b++) if (b !== c && e.ac[b] && e.ar[b] && (e.ar[b] < e.ar[c] || (e.ar[b] === e.ar[c] && b < c))) r++;
    o.x = RANGS_ARRIVEE[r & 7] * 0.9; o.z = zFinDe(e.L) - 1.8;
    return o;
  }
  // Bord d'arrivée, au bout de la dernière dalle du chemin.
  function bordArrivee(e, o) { var q = e.ch[e.lp - 1]; o.x = xCase(e, q); o.z = zFinDe(e.L) - 0.6; return o; }
  // Position de la place i du chemin (−1 : le toit de départ ; lp : l'arrivée).
  function lieu(e, c, i, o) {
    if (i < 0) return placeDepart(e, c, o);
    if (i >= e.lp) return placeArrivee(e, c, o);
    o.x = xCase(e, e.ch[i]); o.z = zCase(e, e.ch[i]); return o;
  }
  // Où mène le saut d'un funambule qui part de la place i dans la direction d (d'après la grille seule).
  function destination(e, c, i, d, o) {
    if (i < 0) { o.x = xCase(e, e.ch[0]); o.z = 0; o.genre = 1; return o; }
    var q = e.ch[i], x = q % e.W, y = (q / e.W) | 0, nx = x + O.DX[d], ny = y + O.DY[d];
    if (ny < 0) { placeDepart(e, c, o); o.genre = 2; return o; }
    if (ny >= e.L) { bordArrivee(e, o); o.genre = 3; return o; }
    o.x = (nx - e.cx) * PAS; o.z = -ny * PAS; o.genre = 0; return o;
  }
  // D'où vient un funambule qui vient d'atterrir à la place i par un saut dans la direction d.
  function provenance(e, c, i, d, o) {
    if (i < 0) { o.x = xCase(e, e.ch[0]); o.z = 0; return o; }
    if (i >= e.lp) { o.x = xCase(e, e.ch[e.lp - 1]); o.z = zCase(e, e.ch[e.lp - 1]); return o; }
    var q = e.ch[i], x = q % e.W - O.DX[d], y = ((q / e.W) | 0) - O.DY[d];
    if (y < 0) return placeDepart(e, c, o);
    o.x = (x - e.cx) * PAS; o.z = -y * PAS; return o;
  }

  // --- Particules : éclats de verre, étincelles, confettis ---------------------------------------------------
  var NP = 260, P = [], NC = 180, PC = [];
  function construireParticules() {
    G.eclats = new T3.InstancedMesh(D.eclat(), D.additif(0xffffff, { opacity: 1, side: T3.DoubleSide }), NP);
    G.confettis = new T3.InstancedMesh(D.confetti(), new T3.MeshBasicMaterial({ color: 0xffffff, side: T3.DoubleSide }), NC);
    [G.eclats, G.confettis].forEach(function (m, j) {
      m.frustumCulled = false; m.renderOrder = 9;
      var n = j ? NC : NP, l = j ? PC : P;
      for (var i = 0; i < n; i++) { l.push({ vie: 0 }); m.setMatrixAt(i, cache()); m.setColorAt(i, coul.setHex(0xffffff)); }
      R.scene.add(m);
    });
  }
  var prochaine = [0, 0];
  function emettre(x, y, z, couleur, n, force, duree, gravite, confetti) {
    var m = confetti ? G.confettis : G.eclats, l = confetti ? PC : P, N = confetti ? NC : NP, j = confetti ? 1 : 0;
    if (A.qualite <= 0) n = Math.ceil(n / 2);
    for (var k = 0; k < n; k++) {
      var i = prochaine[j], p = l[i]; prochaine[j] = (prochaine[j] + 1) % N;
      var a = Math.random() * PI * 2, v = force * (0.35 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * v; p.vz = Math.sin(a) * v; p.vy = force * (0.4 + Math.random() * 1.1);
      p.vie = p.max = duree * (0.6 + Math.random() * 0.6); p.s = 0.6 + Math.random() * 0.9; p.g = gravite === undefined ? 7 : gravite;
      p.rx = Math.random() * 6; p.ry = Math.random() * 6; p.wr = 4 + Math.random() * 8;
      m.setColorAt(i, coul.setHex(Array.isArray(couleur) ? couleur[k % couleur.length] : couleur));
    }
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  S.emettre = emettre;
  function majParticules(dt) {
    [[G.eclats, P, NP], [G.confettis, PC, NC]].forEach(function (z, j) {
      var m = z[0], l = z[1], actif = false;
      for (var i = 0; i < z[2]; i++) {
        var p = l[i];
        if (p.vie <= 0) continue;
        actif = true;
        p.vie -= dt;
        p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (j) { p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; if (p.vy < -1.6) p.vy = -1.6; }
        var s = p.vie > 0 ? p.s * Math.min(1, p.vie / (p.max * 0.35)) : 0;
        tmp.position.set(p.x, p.y, p.z); tmp.rotation.set(p.rx + p.vie * p.wr, p.ry + p.vie * p.wr * 0.7, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
        m.setMatrixAt(i, tmp.matrix);
      }
      if (actif) m.instanceMatrix.needsUpdate = true;
    });
  }
  var NO = 12, ONDES = [];
  function construireOndes() {
    var geo = new T3.RingGeometry(0.86, 1, 40);
    for (var i = 0; i < NO; i++) {
      var m = maille(geo, D.additif(0xffffff, { opacity: 0 }), 0, 0.03, 0);
      m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 7; R.scene.add(m);
      ONDES.push({ m: m, t: 9, max: 1, d: 0.55 });
    }
  }
  var ondeSuivante = 0;
  function onde(x, y, z, couleur, taille, duree) {
    var r = ONDES[ondeSuivante]; ondeSuivante = (ondeSuivante + 1) % NO;
    r.m.position.set(x, y, z); r.t = 0; r.max = taille || 1; r.d = duree || 0.55; r.m.visible = true; r.m.material.color.setHex(couleur === undefined ? 0xffffff : couleur);
  }
  function majOndes(dt) {
    ONDES.forEach(function (r) {
      if (!r.m.visible) return;
      r.t += dt;
      var f = r.t / r.d;
      if (f >= 1) { r.m.visible = false; return; }
      r.m.scale.setScalar((0.3 + f * 1.6) * r.max);
      r.m.material.opacity = 0.9 * (1 - f);
    });
  }

  // --- Dalles : verre, trous, lumières ----------------------------------------------------------------
  // Une dalle piège cassée disparaît quand le funambule y pose le pied (et pas un tick plus tôt) : éclats,
  // onde. Une dalle déjà cassée au moment où on la voit (reprise) disparaît sans bruit.
  function majDalles(e, kd, t) {
    var P = O.PASSERELLES[e.ca], n = e.W * e.L, change = false, q, c;
    for (q = 0; q < O.NG; q++) {
      var existe = q < n && P.masque[q] === 1, v = existe ? 1 : 0;
      if (existe && e.g[q] === -3) {
        if (!G.cassee[q]) {
          var attend = false, qui = -1;
          for (c = 0; c < e.nc; c++) {
            if (!e.ac[c] || !e.tb[c] || e.tc[c] !== q) continue;
            var pose = e.tb[c] - O.CHUTE;
            if (kd < pose) attend = true; else if (kd - pose < 4) qui = c;
          }
          if (!attend) {
            G.cassee[q] = true;
            if (qui >= 0 && e.ph === 1) casser(e, q, qui);
          }
        }
        if (G.cassee[q]) v = 0;
      } else G.cassee[q] = false;
      if (G.vis[q] === v) continue;
      G.vis[q] = v; change = true;
      if (v) { tmp.position.set(xCase(e, q), 0, zCase(e, q)); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); G.dalles.setMatrixAt(q, tmp.matrix); }
      else G.dalles.setMatrixAt(q, cache());
    }
    if (change) G.dalles.instanceMatrix.needsUpdate = true;
    // Lumières : le chemin montré, le rappel, la fin de manche ; la dalle foulée à la couleur du funambule.
    var i, kr = Math.round(kd), or = 0;
    if (e.ph === 0) {
      var k0 = e.tf - e.vu, rel0 = kd - k0;
      G.montre = { k0: k0, seg: Math.max(16, e.vu * 0.35), rel: rel0 };
    } else G.montre = null;
    var rel = kd - e.t0;
    if (e.ph === 1 && rel < 5) or = 1 - rel / 5;
    else if (e.ph === 1 && e.rp && rel >= O.RAPPEL) { var w = rel % O.RAPPEL; if (w < O.RAPPEL_DUREE) or = Math.pow(Math.sin(PI * w / O.RAPPEL_DUREE), 0.6); }
    else if (e.ph === 2 || e.ph === 3) or = 0.32 + 0.06 * Math.sin(t * 2);
    for (q = 0; q < O.NG; q++) { if (G.allume[q]) { G.allume[q] = 0; G.lueurs.setMatrixAt(q, cache()); } }
    for (i = 0; i < e.lp; i++) {
      q = e.ch[i];
      var f = or;
      if (G.montre) {
        var m = G.montre, debut = i * m.seg / Math.max(1, e.lp);
        f = m.rel < debut ? 0 : Math.min(1, (m.rel - debut) / 3) * (0.82 + 0.18 * Math.sin(t * 5 - i * 0.5));
      }
      coul.setHex(OR).multiplyScalar(f);
      if (e.li[i] > kd && e.ph === 1) {
        var g = (e.li[i] - kd) / O.ALLUME;
        coul2.setHex(F.couleur(e, e.lc[i])).lerp(coul.setHex(0xffffff), 0.25).multiplyScalar(0.25 + 0.85 * g);
        coul.setHex(OR).multiplyScalar(f).add(coul2);
      }
      if (coul.r + coul.g + coul.b < 0.02) continue;
      tmp.position.set(xCase(e, q), 0.045, zCase(e, q)); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix();
      G.lueurs.setMatrixAt(q, tmp.matrix); G.lueurs.setColorAt(q, coul); G.allume[q] = 1;
    }
    G.lueurs.instanceMatrix.needsUpdate = true;
    if (G.lueurs.instanceColor) G.lueurs.instanceColor.needsUpdate = true;
    // Le verre luit un peu plus quand le chemin est montré.
    G.dalles.material.emissive.setHex(e.ph === 0 ? 0x34588a : 0x2a4a72);
  }
  G.allume = [];
  for (var qq = 0; qq < 112; qq++) G.allume.push(0);
  // Une dalle piège casse sous le funambule c.
  function casser(e, q, c) {
    var x = xCase(e, q), z = zCase(e, q);
    emettre(x, 0, z, [0xcfeeff, 0x9fd8ff, 0xffffff, 0x7fc8ff], 22, 2.4, 0.9, 9);
    emettre(x, 0.1, z, F.couleur(e, c), 6, 1.4, 0.5, 4);
    onde(x, 0.05, z, 0xbfe6ff, 1.1);
    if (c === moiCourant) secouer(0.12);
  }

  // --- Funambules --------------------------------------------------------------------------------------
  var o1 = {}, o2 = {}, moiCourant = -1;
  function arc(p, a, b, q, haut) {
    q = borne(q, 0, 1);
    p.x = a.x + (b.x - a.x) * q; p.z = a.z + (b.z - a.z) * q; p.y = Math.sin(q * PI) * haut;
    return q;
  }
  function capVers(a, b, defaut) { var dx = b.x - a.x, dz = b.z - a.z; return dx * dx + dz * dz > 0.01 ? Math.atan2(dx, dz) : defaut; }
  // Les funambules qui attendent sur la même dalle s'écartent un peu.
  var groupes = [];
  function majFunambules(e, kd, moi, t, dt) {
    var c, p, i;
    for (i = 0; i < O.NG + 1; i++) groupes[i] = 0;
    for (c = 0; c < e.nc; c++) if (e.ac[c] && !e.ar[c] && !e.tb[c] && !e.sf[c] && e.pi[c] >= 0) groupes[e.pi[c]]++;
    var rang = [];
    for (i = 0; i < O.NG + 1; i++) rang[i] = 0;
    for (c = 0; c < O.CAMPS; c++) {
      p = G.f[c];
      var vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      if (!vis) { p.g.visible = false; p.vu = false; continue; }
      D.habiller(p, F.couleur(e, c), e.st[c]);
      var pi = e.pi[c], cap = PI, haut = 0, flip = 0, ecrase = 1, penche = 0, balance = Math.sin(t * 1.7 + p.phase) * 0.09, surFilet = false, fete = false;
      var seul = false;
      if (e.tb[c] && e.ph >= 1) {
        // Chute : fin du saut vers la dalle piège, chute dans le filet, rebond jusqu'au toit de départ.
        var pose = e.tb[c] - O.CHUTE, cx2 = xCase(e, e.tc[c]), cz2 = zCase(e, e.tc[c]);
        lieu(e, c, pi, o1); o2.x = cx2; o2.z = cz2;
        if (kd < pose) {
          var qa = arc(p, o1, o2, (kd - (pose - O.SAUT)) / O.SAUT, pi < 0 ? 0.9 : 0.55);
          cap = capVers(o1, o2, PI); ecrase = qa < 0.15 ? 0.88 : 1.05; penche = 0.2;
        } else if (kd < pose + O.FILET) {
          var u = (kd - pose) / O.FILET;
          p.x = cx2; p.z = cz2; p.y = FILET_Y * u * u;
          cap = p.cap; balance = Math.sin(t * 22 + c) * 0.5; penche = -0.3;
        } else {
          var v = borne((kd - pose - O.FILET) / (O.CHUTE - O.FILET), 0, 1);
          placeDepart(e, c, o1);
          var lv = lisse(v);
          p.x = cx2 + (o1.x - cx2) * lv; p.z = cz2 + (o1.z - cz2) * lv;
          p.y = FILET_Y * (1 - v) + 4.4 * v * (1 - v) * 4 * 0.6;
          if (v < 0.08) p.y -= G.filet.creux(cx2, cz2, t) * (1 - v / 0.08);
          cap = 0; flip = v * PI * 2; surFilet = v < 0.1;
        }
        // Filet : le funambule y tombe (le filet se creuse, une onde lumineuse).
        if (kd >= pose + O.FILET && p.filet !== e.tb[c]) {
          p.filet = e.tb[c];
          G.filet.impact(cx2, cz2, t, 1.1);
          onde(cx2, FILET_Y + 0.05, cz2, F.couleur(e, c), 1.6, 0.7);
          emettre(cx2, FILET_Y + 0.2, cz2, [0x9ff4ff, 0xffffff, F.couleur(e, c)], 10, 2.2, 0.6, 6);
        }
      } else if (e.ar[c] && e.ph >= 1) {
        // Arrivée : fin du saut vers le bord, puis quelques pas jusqu'à sa place sur le toit, et la fête.
        var fin = e.ar[c];
        if (kd < fin) {
          lieu(e, c, e.lp - 1, o1); bordArrivee(e, o2);
          arc(p, o1, o2, (kd - (fin - O.SAUT)) / O.SAUT, 0.7); cap = PI; ecrase = 1.05; penche = 0.2;
        } else {
          bordArrivee(e, o1); placeArrivee(e, c, o2);
          var w2 = borne((kd - fin) / 14, 0, 1);
          p.x = o1.x + (o2.x - o1.x) * lisse(w2); p.z = o1.z + (o2.z - o1.z) * lisse(w2);
          p.y = w2 < 1 ? Math.abs(Math.sin(w2 * PI * 3)) * 0.08 : Math.max(0, Math.sin(t * 7 + p.phase)) * 0.28;
          cap = w2 < 1 ? capVers(o1, o2, PI) : 0; fete = w2 >= 1;
          if (p.arrivee !== fin) {
            p.arrivee = fin;
            if (e.ph === 1 && kd - fin < 4) {
              emettre(o1.x, 1.2, o1.z, F.COULEURS, 26, 3, 1.4, 2.4, true);
              onde(o1.x, 0.05, o1.z, F.couleur(e, c), 1.4);
              G.arrivee.foule.acclamer(1, 1.6, undefined, t);
            }
          }
        }
      } else if (e.sf[c] && e.ph === 1) {
        // Saut en cours.
        lieu(e, c, pi, o1); destination(e, c, pi, e.jd[c], o2);
        var qs = arc(p, o1, o2, (kd - e.sa[c]) / O.SAUT, o2.genre === 1 || o2.genre === 2 ? 0.9 : o2.genre === 3 ? 0.7 : 0.55);
        cap = capVers(o1, o2, PI); ecrase = qs < 0.15 ? 0.86 : 1.06; penche = 0.2;
      } else if (e.sa[c] && kd < e.sa[c] + O.SAUT && e.ph === 1) {
        // Atterrissage tout juste fait (le dessin a un tick de retard).
        provenance(e, c, pi, e.jd[c], o1); lieu(e, c, pi, o2);
        arc(p, o1, o2, (kd - e.sa[c]) / O.SAUT, pi < 0 || (pi === 0 && e.jd[c] === O.HAUT) ? 0.9 : 0.55);
        cap = capVers(o1, o2, PI); ecrase = 1.04; penche = 0.2;
      } else {
        // Sur place : sur sa dalle (écarté des autres qui y attendent) ou au départ.
        lieu(e, c, pi, o1);
        p.x = o1.x; p.z = o1.z; p.y = 0; seul = true;
        cap = pi < 0 ? PI : p.capFixe;
        var dep = e.sa[c] ? kd - (e.sa[c] + O.SAUT) : 99;
        if (dep >= 0 && dep < 3) ecrase = 0.86 + dep * 0.045;
        if (pi >= 0 && groupes[pi] > 1) {
          var j = rang[pi]++, a = j * 2 * PI / groupes[pi] + PI / 4;
          o2.x = Math.cos(a) * 0.3; o2.z = Math.sin(a) * 0.3;
        } else { o2.x = 0; o2.z = 0; }
        p.ox += (o2.x - p.ox) * Math.min(1, dt * 10); p.oz += (o2.z - p.oz) * Math.min(1, dt * 10);
      }
      if (!seul) { p.ox *= Math.max(0, 1 - dt * 8); p.oz *= Math.max(0, 1 - dt * 8); }
      if (cap === undefined) cap = PI;
      // Le cap tourne doucement (et reste quand le funambule s'arrête).
      var ec = cap - p.cap;
      while (ec > PI) ec -= 2 * PI; while (ec < -PI) ec += 2 * PI;
      p.cap += ec * Math.min(1, dt * 14);
      if (!seul) p.capFixe = cap;
      var x = p.x + p.ox, z = p.z + p.oz;
      p.g.visible = true; p.vu = true;
      p.g.position.set(x, p.y, z);
      p.dir.rotation.set(0, p.cap, 0);
      p.pivot.rotation.set(penche + flip, 0, balance * 0.35);
      p.buste.rotation.set(fete ? -0.25 : 0, 0, balance * (fete ? 0.2 : 1));
      p.buste.position.y = fete ? 0.46 + 0.06 * Math.sin(t * 7 + p.phase) : 0.46;
      p.cou.rotation.set(0, 0, -balance * 0.6);
      p.corps.scale.set(1 + (1 - ecrase) * 0.6, ecrase, 1 + (1 - ecrase) * 0.6);
      p.surFilet = surFilet || (e.tb[c] && kd >= e.tb[c] - O.CHUTE);
      p.estMoi = c === moi;
    }
    // Anneau, lueur, ombre, lanternes du balancier.
    for (c = 0; c < O.CAMPS; c++) {
      p = G.f[c];
      if (!p.vu) {
        G.anneaux.setMatrixAt(c, cache()); G.lueursF.setMatrixAt(c, cache()); G.ombres.setMatrixAt(c, cache());
        G.lanternes.setMatrixAt(c * 2, cache()); G.lanternes.setMatrixAt(c * 2 + 1, cache());
        G.halosLanternes.geometry.attributes.position.setXYZ(c * 2, 0, -500, 0); G.halosLanternes.geometry.attributes.position.setXYZ(c * 2 + 1, 0, -500, 0);
        continue;
      }
      var sol = p.surFilet ? null : 0;
      var x2 = p.g.position.x, z2 = p.g.position.z, h = p.g.position.y;
      var col = F.couleur(e, c);
      if (sol === null || h < -0.5) { G.anneaux.setMatrixAt(c, cache()); G.ombres.setMatrixAt(c, cache()); G.lueursF.setMatrixAt(c, cache()); }
      else {
        var s = p.estMoi ? 1.12 + 0.08 * Math.sin(t * 5) : 0.9;
        tmp.position.set(x2, 0.03, z2); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(s); tmp.updateMatrix();
        G.anneaux.setMatrixAt(c, tmp.matrix); G.anneaux.setColorAt(c, coul.setHex(p.estMoi ? 0xffffff : col));
        tmp.scale.setScalar(p.estMoi ? 1.05 : 0.85); tmp.position.y = 0.025; tmp.updateMatrix();
        G.lueursF.setMatrixAt(c, tmp.matrix); G.lueursF.setColorAt(c, coul.setHex(col).multiplyScalar(p.estMoi ? 0.75 : 0.5));
        tmp.position.y = 0.035; tmp.scale.setScalar(1 / Math.max(0.4, 1 + h * 0.6)); tmp.updateMatrix();
        G.ombres.setMatrixAt(c, tmp.matrix);
      }
      p.g.updateMatrixWorld(true);
      coul.setHex(col).lerp(coul2.setHex(0xffffff), 0.35);
      for (var b = 0; b < 2; b++) {
        p.bouts[b].getWorldPosition(v3);
        tmp.position.copy(v3); tmp.position.y -= 0.08; tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(0.42); tmp.updateMatrix();
        G.lanternes.setMatrixAt(c * 2 + b, tmp.matrix); G.lanternes.setColorAt(c * 2 + b, coul);
        G.halosLanternes.geometry.attributes.position.setXYZ(c * 2 + b, v3.x, v3.y - 0.08, v3.z);
        G.halosLanternes.geometry.attributes.color.setXYZ(c * 2 + b, coul.r * 0.7, coul.g * 0.7, coul.b * 0.7);
      }
    }
    [G.anneaux, G.lueursF, G.ombres, G.lanternes].forEach(function (m) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
    G.halosLanternes.geometry.attributes.position.needsUpdate = true; G.halosLanternes.geometry.attributes.color.needsUpdate = true;
  }

  // --- Caméra --------------------------------------------------------------------------------------------
  // Deux cadrages, calculés pour chaque forme d'écran et chaque passerelle :
  //  - vue d'ensemble (chemin montré, fin de manche, joueur arrivé) : toute la passerelle, du toit de départ
  //    au toit d'arrivée, entre les places en haut et la croix en bas ;
  //  - poursuite (pendant la traversée) : toute la largeur à la hauteur du joueur, le joueur au-dessus de la
  //    croix, et assez de passerelle devant lui.
  // La caméra glisse de l'un à l'autre (position et point visé lissés).
  var cadres = { cle: '', ens: null, pour: null };
  var cam = { pret: false, pos: new T3.Vector3(), vise: new T3.Vector3(), posC: new T3.Vector3(), viseC: new T3.Vector3() };
  function tactile() { return document.body.classList.contains('tactile'); }
  function poser(dc, z, el, x) {
    var c = R.camera;
    c.position.set(x || 0, Math.sin(el) * dc, z + Math.cos(el) * dc);
    c.lookAt(x || 0, 0, z);
    c.updateMatrixWorld();
  }
  function yEcran(x, y, z) { v3.set(x, y, z).project(R.camera); return (1 - v3.y) / 2; }
  function xEcran(x, y, z) { v3.set(x, y, z).project(R.camera); return v3.x; }
  function cadrer(e) {
    var bf = F.manette ? F.manette.basFleches() : 0;
    var cle = R.l + ':' + R.h + ':' + (tactile() ? 1 : 0) + ':' + bf + ':' + e.ca;
    if (cadres.cle === cle) return;
    cadres.cle = cle;
    var l = R.l, h = R.h, portrait = l < h * 0.9, bas = h <= 520, Wd = e.W * PAS / 2 + 0.75, pr;
    if (portrait) pr = { fov: 50, el: 60 * PI / 180, yP: borne(bf ? (h - bf - 36) / h : 0.66, 0.5, 0.7), bx: 1 - 2 * 12 / l, Av: 11, yHaut: (bas ? 50 : 108) / h, elE: 64 * PI / 180 };
    else if (tactile()) { var marge = bas ? 176 : 214; pr = { fov: 46, el: (bas ? 46 : 50) * PI / 180, yP: bas ? 0.62 : 0.66, bx: borne(1 - 2 * marge / l, 0.4, 0.92), Av: 10, yHaut: (bas ? 46 : 96) / h, elE: 58 * PI / 180 }; }
    else pr = { fov: 42, el: 52 * PI / 180, yP: 0.7, bx: 0.88, Av: 15, yHaut: (bas ? 50 : 104) / h, elE: 56 * PI / 180 };
    // Vue d'ensemble (chemin montré) : le compte à rebours et « Retiens le chemin ! » sont en haut sur un
    // téléphone droit, le second en bas au milieu sur un écran couché.
    var yBas = portrait ? (bf ? 1 - (bf + 12) / h : 0.93) : 1 - 66 / h, ensHaut = portrait ? (bas ? 50 : 190) / h : (bas ? 96 : 150) / h;
    var c = R.camera;
    c.fov = pr.fov; c.aspect = l / h; c.updateProjectionMatrix();
    // Poursuite : à la distance dc, le point visé est placé pour que le joueur (z = 0) soit à la hauteur yP.
    function placer(dc, el, z0, y) {
      var lo = z0 - dc * 2, hi = z0 + dc * 2;
      for (var i = 0; i < 34; i++) { var mi = (lo + hi) / 2; poser(dc, mi, el); if (yEcran(0, 0, z0) < y) hi = mi; else lo = mi; }
      poser(dc, lo, el);
      return lo;
    }
    var lo = 3, hi = 200, it, mi;
    for (it = 0; it < 30; it++) {
      mi = (lo + hi) / 2; placer(mi, pr.el, 0, pr.yP);
      if (xEcran(Wd, 0, 0) <= pr.bx && yEcran(0, 0, -pr.Av) >= pr.yHaut) hi = mi; else lo = mi;
    }
    cadres.pour = { dc: hi, el: pr.el, lead: placer(hi, pr.el, 0, pr.yP) };
    // Vue d'ensemble : le toit de départ (places d'attente) en bas, le toit d'arrivée en haut.
    var zD = BORD + 2.6, zA = zFinDe(e.L) - 2.6;
    lo = 3; hi = 300;
    for (it = 0; it < 30; it++) {
      mi = (lo + hi) / 2; placer(mi, pr.elE, zD, yBas);
      if (xEcran(Wd + 0.6, 0, zD) <= pr.bx && yEcran(0, 0, zA) >= ensHaut) hi = mi; else lo = mi;
    }
    cadres.ens = { dc: hi, el: pr.elE, vise: placer(hi, pr.elE, zD, yBas) };
  }
  var secousse = { f: 0 };
  function secouer(f) { secousse.f = Math.max(secousse.f, f); }
  S.secouer = secouer;
  // ens : vue d'ensemble ; sinon, z suivi (joueur ou funambule le plus avancé).
  function placerCamera(e, ens, zSuivi, dt, menu, t) {
    cadrer(e);
    var el, dc, zv;
    if (ens) { el = cadres.ens.el; dc = cadres.ens.dc; zv = cadres.ens.vise; }
    else { el = cadres.pour.el; dc = cadres.pour.dc; zv = zSuivi + cadres.pour.lead; }
    var dx = menu ? Math.sin(t * 0.13) * 4.5 : 0;
    cam.posC.set(dx, Math.sin(el) * dc, zv + Math.cos(el) * dc);
    cam.viseC.set(dx * 0.3, 0, zv);
    if (!cam.pret) { cam.pos.copy(cam.posC); cam.vise.copy(cam.viseC); cam.pret = true; }
    var f = Math.min(1, (dt || 0.016) * (ens ? 2.6 : 5));
    cam.pos.lerp(cam.posC, f); cam.vise.lerp(cam.viseC, f);
    var c = R.camera;
    c.position.copy(cam.pos);
    if (secousse.f > 0) { c.position.x += (Math.random() - 0.5) * secousse.f; c.position.y += (Math.random() - 0.5) * secousse.f; }
    c.lookAt(cam.vise);
    c.updateMatrixWorld();
    G.ciel.groupe.position.copy(c.position);
  }
  function ecran(x, y, z) {
    v3.set(x, y, z).project(R.camera);
    if (v3.z > 1) return null;
    return { x: (v3.x + 1) / 2 * R.l, y: (1 - v3.y) / 2 * R.h };
  }
  S.ecran = ecran;
  S.ecranCoureur = function (e, c) { var p = G.f[c]; return p && p.vu ? ecran(p.g.position.x, p.g.position.y + 1.5, p.g.position.z) : null; };
  S.ecranCase = function (e, q) { return ecran(xCase(e, q), 0.2, zCase(e, q)); };
  // Étiquette du pseudo (52-noms) : au-dessus du chapeau.
  S.positionEcran = function (e, c) {
    var p = G.f[c];
    if (!p || !p.vu) return null;
    // Pendant que le chemin est montré, tout le monde attend sur le toit : la pile des pseudos cacherait les
    // premières dalles du chemin. Seule l'étiquette « Toi » reste.
    if (e.ph === 0 && c !== moiCourant) return null;
    var q = ecran(p.g.position.x, p.g.position.y + 1.62, p.g.position.z);
    if (q && q.y < (R.h <= 520 ? 44 : 100)) return null;
    // Funambule sorti de l'écran par le bas ou sur un côté : pas de bout d'étiquette au bord de l'écran.
    if (q && (q.y > R.h - 4 || q.x < -20 || q.x > R.l + 20)) return null;
    return q;
  };

  // --- Interface : rail de la traversée, jauge du rappel -----------------------------------------------------
  var RAIL = { el: null, points: [] };
  function majRail(e, moi) {
    var z = RAIL.el || (RAIL.el = document.getElementById('rail'));
    if (!z) return;
    for (var c = 0; c < O.CAMPS; c++) {
      var pt = RAIL.points[c];
      if (!pt) { pt = RAIL.points[c] = F.creer('b', 'rail-pt'); pt.f = -1; pt.cle = ''; z.appendChild(pt); }
      var vis = c < e.nc && !!e.ac[c] && e.ph !== O.PH_CHOIX;
      if (!vis) { if (pt.style.display !== 'none') pt.style.display = 'none'; continue; }
      if (pt.style.display === 'none') pt.style.display = '';
      var f = e.ar[c] ? 1 : e.lp ? borne((e.pi[c] + 1) / (e.lp + 1), 0, 1) : 0;
      if (Math.abs(f - pt.f) > 0.002) { pt.f = f; pt.style.top = ((1 - f) * 100).toFixed(2) + '%'; }
      var cle = F.couleur(e, c) + '|' + (c === moi) + '|' + (e.tb[c] ? 1 : 0);
      if (pt.cle !== cle) { pt.cle = cle; pt.style.background = F.css(F.couleur(e, c)); pt.className = 'rail-pt' + (c === moi ? ' moi' : '') + (e.tb[c] ? ' chute' : ''); }
    }
  }
  var JAUGE = { el: null, arc: null, etat: '', f: -1 };
  function majJauge(e, moi, kd) {
    var j = JAUGE.el || (JAUGE.el = document.getElementById('rappel'));
    if (!j) return;
    if (!JAUGE.arc) JAUGE.arc = j.querySelector('.arc');
    var montre = !!e.rp && e.ph === 1 && moi >= 0 && !!e.ac[moi] && !e.ar[moi];
    var etat = !montre ? 'cache' : O.rappelActif(e, Math.round(kd)) ? 'vif' : '';
    if (JAUGE.etat !== etat) { JAUGE.etat = etat; j.className = etat; }
    if (!montre) return;
    var rel = kd - e.t0, f = borne((rel % O.RAPPEL) / O.RAPPEL, 0, 1);
    if (Math.abs(f - JAUGE.f) > 0.004 && JAUGE.arc) { JAUGE.f = f; JAUGE.arc.style.strokeDashoffset = (100.5 * (1 - f)).toFixed(1); }
  }
  // Pendant que le chemin est montré, le compte à rebours monte en haut de l'écran (classe pdv-memoire).
  var memoire = false;
  function majMemoire(oui) { if (memoire !== oui) { memoire = oui; document.body.classList.toggle('pdv-memoire', oui); } }

  // --- Ambiance : lanternes, lune, ville, public ------------------------------------------------------------
  function ambiance(e, t, dt) {
    G.ciel.maj(t, R.camera);
    G.cite.maj(t, dt);
    G.filet.maj(t);
    G.arrivee.foule.maj(t);
    if (G.flottants.visible) {
      var fl = G.passerelles[1].flottants, pos = G.halosFlottants.geometry.attributes.position;
      fl.forEach(function (f, i) {
        var y = f.y + Math.sin(t * 0.8 + f.ph) * 0.25, x = f.x + Math.sin(t * 0.5 + f.ph * 2) * 0.15;
        tmp.position.set(x, y, f.z); tmp.rotation.set(0, t * 0.3 + f.ph, Math.sin(t * 0.9 + f.ph) * 0.12); tmp.scale.setScalar(1); tmp.updateMatrix();
        G.flottants.setMatrixAt(i, tmp.matrix); pos.setXYZ(i, x, y, f.z);
      });
      G.flottants.instanceMatrix.needsUpdate = true; pos.needsUpdate = true;
    }
    // Les ampoules de l'arche clignotent en vague.
    var amp = G.arrivee.ampoules;
    if (A.qualite > 0 || ((t * 20) | 0) % 4 === 0) {
      for (var i = 0; i < G.arrivee.nAmp; i++) {
        var f2 = 0.6 + 0.4 * Math.max(0, Math.sin(t * 4 - i * 0.45));
        amp.setColorAt(i, coul.setHex([0xffe2a0, 0xff9a7a, 0x8fe6ff, 0xffd36a, 0xffb0e0, 0xb0ffd0][i % 6]).multiplyScalar(f2));
      }
      if (amp.instanceColor) amp.instanceColor.needsUpdate = true;
    }
  }

  // --- Partie --------------------------------------------------------------------------------------------
  function zSuivi(e, moi, kd) {
    var c, meilleur = -1, a = -2;
    if (moi >= 0 && e.ac[moi] && G.f[moi].vu) return Math.min(BORD + 1.5, Math.max(G.f[moi].g.position.z, zFinDe(e.L) + 2));
    for (c = 0; c < e.nc; c++) if (e.ac[c] && !e.ar[c] && e.pi[c] > a) { a = e.pi[c]; meilleur = c; }
    if (meilleur >= 0 && G.f[meilleur].vu) return Math.max(G.f[meilleur].g.position.z, zFinDe(e.L) + 2);
    return 0;
  }
  function vueEnsemble(e, moi) {
    if (e.ph !== 1) return true;
    if (moi >= 0 && e.ac[moi] && e.ar[moi]) return true;
    return false;
  }
  S.entrer = function (e, M) { G.ca = -1; cadres.cle = ''; cam.pret = false; if (e) choisirPasserelle(e); };
  S.quitter = function () { majMemoire(false); };
  S.dessiner = function (e, prec, alpha, M, dt) {
    var t = performance.now() / 1000, moi = M ? M.moi : -1, kd = e.k - 1 + alpha;
    moiCourant = moi;
    choisirPasserelle(e);
    secousse.f = Math.max(0, secousse.f - dt * 1.2);
    majFunambules(e, kd, moi, t, dt);
    majDalles(e, kd, t);
    placerCamera(e, vueEnsemble(e, moi), zSuivi(e, moi, kd), dt, false, t);
    majParticules(dt); majOndes(dt);
    ambiance(e, t, dt);
    majRail(e, moi);
    majJauge(e, moi, kd);
    majMemoire(F.ecran === 'jeu' && e.ph === 0);
  };

  // --- Menus : une traversée entre robots derrière les écrans --------------------------------------------------
  var demo = { s: null, acc: 0, graine: 11 };
  function nouvelleDemo() {
    demo.graine = (demo.graine * 1103515245 + 12345) >>> 0;
    var carte = O.CARTES[demo.graine % O.CARTES.length];
    demo.s = new TR.Simulation(SIM, demo.graine || 1, { mode: 'chacun4', carte: carte, camps: 4, ctl: [2, 3, 2, 5] });
    for (var k = 0; k < 40; k++) demo.s.avancer([]);
    demo.acc = 0; G.ca = -1; cam.pret = false;
  }
  S.menu = function (dt) {
    if (S.modeAffiche) return;                     // affiche : image figée
    majMemoire(false);
    if (!demo.s || demo.s.etat.ph >= 2) nouvelleDemo();
    var tickS = O.TICK / 1000;
    demo.acc += Math.min(dt, 0.1);
    while (demo.acc >= tickS) { demo.acc -= tickS; demo.s.avancer([]); }
    var e = demo.s.etat, t = performance.now() / 1000, alpha = demo.acc / tickS, kd = e.k - 1 + alpha;
    moiCourant = -1;
    choisirPasserelle(e);
    majFunambules(e, kd, -1, t, dt);
    majDalles(e, kd, t);
    placerCamera(e, e.ph !== 1, zSuivi(e, -1, kd), dt, true, t);
    majParticules(dt); majOndes(dt);
    ambiance(e, t, dt);
  };

  // --- Affiche (window.JEL_AFFICHE) --------------------------------------------------------------------------
  // Une traversée entre robots rejouée jusqu'au meilleur moment : un funambule en plein saut au premier plan,
  // d'autres sur les dalles devant lui, une dalle allumée, le toit d'arrivée et la ville au fond. Caméra basse,
  // de trois quarts, un peu derrière lui.
  var AFFICHE = S.AFFICHE = { graine: 20261220, carte: 'lanternes' };
  function simAffiche() {
    return new TR.Simulation(SIM, AFFICHE.graine, { mode: 'chacun8', carte: AFFICHE.carte, camps: 8, ctl: [3, 2, 3, 2, 3, 2, 3, 2] });
  }
  S.affiche = function () {
    S.modeAffiche = true;
    var s = simAffiche(), e, best = { sc: -1, k: 0, c: 0 }, k, c, o;
    for (k = 0; k < 2400; k++) {
      s.avancer([]); e = s.etat;
      if (e.ph !== 1) { if (e.ph > 1) break; continue; }
      if (e.pa) break;
      for (c = 0; c < e.nc; c++) {
        if (!e.sf[c] || e.tb[c] || e.pi[c] < 2 || e.pi[c] > e.lp - 5) continue;
        if (e.k - e.sa[c] !== 3) continue;
        var n = 0, lum = 0;
        for (o = 0; o < e.nc; o++) {
          if (o === c || !e.ac[o] || e.ar[o] || e.tb[o]) continue;
          var d = e.pi[o] - e.pi[c];
          if (d >= 1 && d <= 6) n++;
        }
        for (var i = 0; i < e.lp; i++) if (e.li[i] > e.k) lum++;
        var chute = 0;
        for (o = 0; o < e.nc; o++) if (e.tb[o] && e.k >= e.tb[o] - O.CHUTE + O.FILET && e.k < e.tb[o] - 10) chute = 1;
        var sc = Math.min(n, 4) + Math.min(lum, 3) * 0.5 + chute * 1.5;
        if (sc > best.sc) best = { sc: sc, k: e.k, c: c };
      }
    }
    s = simAffiche();
    while (s.etat.k < best.k) s.avancer([]);
    e = s.etat;
    var t = performance.now() / 1000;
    moiCourant = -1;
    choisirPasserelle(e);
    for (var j = 0; j < 14; j++) majFunambules(e, e.k - 0.4, -1, t + j * 0.1, 0.1);
    majDalles(e, e.k - 0.4, t);
    ambiance(e, t, 0.016);
    var h = G.f[best.c], c2 = R.camera, V = AFFICHE.vue || [50, 2.1, 4.4, 0.7, -7, 1.5];
    cadrer(e);
    c2.fov = V[0]; c2.aspect = R.l / R.h; c2.updateProjectionMatrix();
    var cote = h.g.position.x > 0 ? -1 : 1;
    c2.position.set(h.g.position.x + cote * V[5], h.g.position.y + V[1], h.g.position.z + V[2]);
    c2.lookAt(h.g.position.x - cote * 0.4, V[3], h.g.position.z + V[4]);
    c2.updateMatrixWorld();
    G.ciel.groupe.position.copy(c2.position);
    G.hemi.intensity = 2.3; G.lune.intensity = 1.8;
    R.scene.fog.near = 90; R.scene.fog.far = 420;
    S.afficheInfo = best;
  };
})();
