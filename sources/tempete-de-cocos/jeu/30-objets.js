/*
 * 30-objets : les objets qui volent (noix de coco, ananas, poissons volants, bouteilles, boulets), leurs
 * trajectoires, les anneaux de frappe du joueur, les traînées des renvois et les effets (étincelles,
 * éclaboussures, encre de la Pieuvre).
 *
 * Un objet de la simulation est un horaire [id, marin, zone, type, départ, arrivée, envoyeur, échelle, …] :
 * sa position se calcule d'après l'heure d'affichage. Un objet manqué continue sa course et tombe à
 * la mer ; un objet frappé s'envole (ou part chez l'adversaire : c'est alors un nouvel objet).
 */
(function () {
  'use strict';
  var TC = window.TC, T3 = TC.T3, S = TC.scene, O = TC.O, OI = O.O;
  var lambert = S.lambert, basique = S.basique, maille = S.maille, PI = Math.PI;
  var HAUT = new T3.Vector3(0, 1, 0);
  var COUL_ZONE = [0xff9f1c, 0x39c6f4];
  var groupe = null;

  // --- Modèles ------------------------------------------------------------------------------------
  var G = { boule: new T3.SphereGeometry(1, 14, 10), cone: new T3.ConeGeometry(1, 1, 8), cyl: new T3.CylinderGeometry(1, 1, 1, 12), boite: new T3.BoxGeometry(1, 1, 1) };
  function m(geo, mat, x, y, z, sx, sy, sz) { var r = maille(geo, mat, x, y, z); r.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); return r; }
  var MAT = {
    coco: lambert(0x6b3f1d), cocoN: lambert(0x2a170a), ananas: lambert(0xf3b12c), feuille: lambert(0x3fae4a), poisson: lambert(0x3aa8e8), ventre: lambert(0xe9f6ff),
    aile: lambert(0x9fdcff, { side: T3.DoubleSide }), verre: lambert(0x45b06e, { transparent: true, opacity: 0.85 }), bouchon: lambert(0xa8743a), papier: lambert(0xfff1cc),
    boulet: lambert(0x2b2b30), meche: basique(0xffb02e), noir: basique(0x101010),
  };
  function modele(type) {
    var g = new T3.Group();
    if (type === 0) {
      g.add(m(G.boule, MAT.coco, 0, 0, 0, 0.34));
      [[0.1, 0.22, 0.22], [-0.12, 0.2, 0.23], [0, 0.05, 0.31]].forEach(function (q) { g.add(m(G.boule, MAT.cocoN, q[0], q[1], q[2], 0.06)); });
    } else if (type === 1) {
      g.add(m(G.boule, MAT.ananas, 0, 0, 0, 0.28, 0.4, 0.28));
      for (var k = 0; k < 5; k++) { var f = m(G.cone, MAT.feuille, Math.cos(k * 1.26) * 0.07, 0.5, Math.sin(k * 1.26) * 0.07, 0.07, 0.38, 0.07); f.rotation.set(Math.sin(k * 1.26) * 0.4, 0, -Math.cos(k * 1.26) * 0.4); g.add(f); }
    } else if (type === 2) {
      var corps = m(G.boule, MAT.poisson, 0, 0, 0, 0.16, 0.15, 0.46); g.add(corps);
      g.add(m(G.boule, MAT.ventre, 0, -0.05, 0.02, 0.12, 0.09, 0.38));
      var q = m(G.cone, MAT.poisson, 0, 0, -0.5, 0.14, 0.24, 0.05); q.rotation.x = -PI / 2; g.add(q);
      var a1 = m(G.boite, MAT.aile, 0.28, 0.04, 0.05, 0.5, 0.02, 0.26), a2 = m(G.boite, MAT.aile, -0.28, 0.04, 0.05, 0.5, 0.02, 0.26);
      g.add(a1); g.add(a2); g.userData.ailes = [a1, a2];
      g.add(m(G.boule, MAT.noir, 0.1, 0.05, 0.33, 0.035)); g.add(m(G.boule, MAT.noir, -0.1, 0.05, 0.33, 0.035));
      g.userData.oriente = true;
    } else if (type === 3) {
      g.add(m(G.cyl, MAT.verre, 0, 0, 0, 0.15, 0.42, 0.15));
      g.add(m(G.cyl, MAT.verre, 0, 0.29, 0, 0.065, 0.18, 0.065));
      g.add(m(G.cyl, MAT.bouchon, 0, 0.41, 0, 0.07, 0.08, 0.07));
      var p = m(G.cyl, MAT.papier, 0, -0.02, 0, 0.07, 0.3, 0.07); p.rotation.z = 0.2; g.add(p);
    } else {
      g.add(m(G.boule, MAT.boulet, 0, 0, 0, 0.32));
      g.add(m(G.boule, MAT.meche, 0, 0.34, 0, 0.07));
    }
    g.userData.type = type;
    return g;
  }
  var reserve = [[], [], [], [], []];
  function prendre(type) { var g = reserve[type].pop() || modele(type); g.visible = true; groupe.add(g); return g; }
  function rendre(g) { groupe.remove(g); reserve[g.userData.type].push(g); }

  // --- Trajectoires ---------------------------------------------------------------------------------
  var _o = new T3.Vector3(), _c = new T3.Vector3(), _l = new T3.Vector3(), _t = new T3.Vector3();
  // Anneau de frappe du marin c (hauteur zone), houle comprise.
  function anneau(c, zone, out) {
    var po = S.P.postes[c];
    if (!po) return out.set(0, 2, 0);
    return out.copy(po.H[zone]).addScaledVector(HAUT, S.houle(c));
  }
  TC.anneau = anneau;
  // Origine de l'objet (calculée une fois, à sa première apparition).
  function origine(d, out) {
    var src = d.src;
    if (src >= 0 && src < O.CAMPS && S.P.postes[src]) {
      if (d.type === 4) { var b = S.P.postes[src].b, cn = b.userData.canon; return cn ? cn.localToWorld(_l.set(0, 0.6, 0.9)) && out.copy(_l) : anneau(src, d.zone, out); }
      return anneau(src, d.zone, out);
    }
    return S.origine([d.id, d.c, d.zone], out, d.td / 1000);
  }
  // Position de l'objet à l'heure t (ms). Renvoie u (0 au départ, 1 à l'anneau, > 1 après).
  function position(d, t, out) {
    var u = (t - d.td) / Math.max(1, d.ta - d.td);
    // Vent : l'objet arrive à l'heure, mais accélère et ralentit, et dérive de côté.
    var vu = u;
    if (d.vt && u > 0 && u < 1) vu = u + 0.045 * d.vt * d.sens * Math.sin(2 * PI * u);
    anneau(d.c, d.zone, _c);
    out.copy(d.p0).lerp(_c, vu);
    out.y += d.arc * 4 * vu * (1 - vu);
    if (d.vt && u > 0 && u < 1) {
      _t.subVectors(_c, d.p0); _l.crossVectors(_t, HAUT).normalize();
      out.addScaledVector(_l, Math.sin(PI * u) * 1.2 * d.vt * d.sens);
    }
    return u;
  }

  // Objets affichés : id → { d (données), g (modèle), frappe, chute }.
  var vus = {};
  var touches = {};                       // id frappé (évènement ou coup prédit) : ne plus le dessiner
  function donnees(o) {
    var d = { id: o[OI.ID], c: o[OI.C], zone: o[OI.Z], type: o[OI.TY], td: o[OI.TD], ta: o[OI.TA], src: o[OI.SRC], ech: o[OI.ECH], vt: o[OI.VT],
      sens: TC.hash(o[OI.ID] * 13) < 0.5 ? -1 : 1, p0: new T3.Vector3() };
    origine(d, d.p0);
    d.arc = d.src >= 0 ? (d.type === 4 ? 4.5 : 2.6) : S.P.md === 3 ? (d.zone ? 1.2 : 2.2) : d.zone ? 1.4 + TC.hash(d.id) * 0.6 : 3.2 + TC.hash(d.id) * 1.4;
    d.tourne = 4 + TC.hash(d.id * 5) * 6;
    return d;
  }

  // --- Anneaux du joueur --------------------------------------------------------------------------
  var A = { fixes: [], approche: [], flash: [0, 0], flashC: [0xffffff, 0xffffff], moi: -1 };
  function creerAnneaux() {
    var geoF = new T3.RingGeometry(0.5, 0.62, 40), geoA = new T3.RingGeometry(0.52, 0.6, 40);
    for (var z = 0; z < 2; z++) {
      var f = new T3.Mesh(geoF, basique(COUL_ZONE[z], { transparent: true, opacity: 0.55, depthWrite: false, side: T3.DoubleSide, fog: false }));
      f.renderOrder = 5; groupe.add(f); A.fixes.push(f);
      var centre = new T3.Mesh(new T3.CircleGeometry(0.5, 32), basique(0xffffff, { transparent: true, opacity: 0.08, depthWrite: false, side: T3.DoubleSide, fog: false }));
      f.add(centre);
    }
    for (var i = 0; i < 10; i++) {
      var a = new T3.Mesh(geoA, basique(0xffffff, { transparent: true, opacity: 0, depthWrite: false, side: T3.DoubleSide, fog: false }));
      a.renderOrder = 6; a.visible = false; groupe.add(a); A.approche.push(a);
    }
  }
  TC.flashAnneau = function (zone, q) { A.flash[zone] = 1; A.flashC[zone] = q === 1 ? 0xffe35a : q === 2 ? 0x8ef0a8 : q === 3 ? 0x9fd8ff : 0xff5468; };

  // --- Traînées des renvois -------------------------------------------------------------------------
  var NTR = 10, MAXTR = 12, trainees = null;
  function creerTrainees() {
    trainees = new T3.InstancedMesh(new T3.SphereGeometry(1, 8, 6), basique(0xffffff, { transparent: true, opacity: 0.7, blending: T3.AdditiveBlending, depthWrite: false }), NTR * MAXTR);
    trainees.frustumCulled = false;
    var col = new T3.Color(1, 1, 1);
    for (var i = 0; i < NTR * MAXTR; i++) trainees.setColorAt(i, col);
    groupe.add(trainees);
  }

  // --- Particules ------------------------------------------------------------------------------------
  function systeme(n, additif, taille) {
    var geo = new T3.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) p[i * 3 + 1] = -999;
    geo.setAttribute('position', new T3.BufferAttribute(p, 3).setUsage(T3.DynamicDrawUsage));
    geo.setAttribute('color', new T3.BufferAttribute(c, 3).setUsage(T3.DynamicDrawUsage));
    var opt = { size: taille, vertexColors: true, transparent: true, depthWrite: false, map: rond() };
    if (additif) opt.blending = T3.AdditiveBlending;      // sinon, fusion ordinaire (le Three réduit n'exporte pas NormalBlending)
    var mat = new T3.PointsMaterial(opt);
    var pts = new T3.Points(geo, mat); pts.frustumCulled = false;
    groupe.add(pts);
    return { pts: pts, n: n, v: new Float32Array(n * 3), vie: new Float32Array(n), vie0: new Float32Array(n), base: new Float32Array(n * 3), suivant: 0, grav: additif ? 4 : 14, add: !!additif };
  }
  var texRond = null;
  function rond() {
    if (texRond) return texRond;
    var c = document.createElement('canvas'); c.width = c.height = 32;
    var g = c.getContext('2d'), d = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.5, 'rgba(255,255,255,0.8)'); d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d; g.fillRect(0, 0, 32, 32);
    texRond = new T3.CanvasTexture(c);
    return texRond;
  }
  var lum = null, mat2 = null, _col = new T3.Color();
  function emettre(sy, pos, hex, n, vit, haut, vie) {
    _col.setHex(hex);
    for (var k = 0; k < n; k++) {
      var i = sy.suivant; sy.suivant = (sy.suivant + 1) % sy.n;
      var a = Math.random() * 2 * PI, b = Math.random() * 2 - 1, r = Math.sqrt(1 - b * b), s = vit * (0.4 + Math.random() * 0.6);
      sy.pts.geometry.attributes.position.array.set([pos.x, pos.y, pos.z], i * 3);
      sy.v[i * 3] = Math.cos(a) * r * s; sy.v[i * 3 + 1] = Math.abs(b) * s * 0.6 + haut; sy.v[i * 3 + 2] = Math.sin(a) * r * s;
      sy.vie[i] = sy.vie0[i] = vie * (0.6 + Math.random() * 0.5);
      sy.base[i * 3] = _col.r; sy.base[i * 3 + 1] = _col.g; sy.base[i * 3 + 2] = _col.b;
    }
  }
  function majSysteme(sy, dt) {
    var p = sy.pts.geometry.attributes.position.array, c = sy.pts.geometry.attributes.color.array;
    for (var i = 0; i < sy.n; i++) {
      if (sy.vie[i] <= 0) { if (p[i * 3 + 1] > -900) p[i * 3 + 1] = -999; continue; }
      sy.vie[i] -= dt;
      sy.v[i * 3 + 1] -= sy.grav * dt;
      p[i * 3] += sy.v[i * 3] * dt; p[i * 3 + 1] += sy.v[i * 3 + 1] * dt; p[i * 3 + 2] += sy.v[i * 3 + 2] * dt;
      var f = Math.max(0, sy.vie[i] / sy.vie0[i]);
      c[i * 3] = sy.base[i * 3] * f; c[i * 3 + 1] = sy.base[i * 3 + 1] * f; c[i * 3 + 2] = sy.base[i * 3 + 2] * f;
      if (!sy.add) { c[i * 3] = sy.base[i * 3]; c[i * 3 + 1] = sy.base[i * 3 + 1]; c[i * 3 + 2] = sy.base[i * 3 + 2]; if (f < 0.05) p[i * 3 + 1] = -999; }
    }
    sy.pts.geometry.attributes.position.needsUpdate = true;
    sy.pts.geometry.attributes.color.needsUpdate = true;
  }
  TC.effets = {
    etincelles: function (pos, hex, n) { emettre(lum, pos, hex || 0xffe35a, n || 18, 5, 1.5, 0.6); },
    eclabousser: function (pos, n) { emettre(mat2, pos, 0xe8f6ff, n || 16, 2.6, 4.5, 0.9); },
    encre: function (pos) { emettre(mat2, pos, 0x3a1450, 26, 3.5, 2, 1.1); emettre(lum, pos, 0xff8fd6, 14, 4, 2, 0.6); },
    fumee: function (pos) { emettre(mat2, pos, 0xd8d8d8, 22, 2.2, 1.5, 1.2); emettre(lum, pos, 0xffa040, 14, 4, 1, 0.35); },
  };

  // Objets frappés qui s'envolent (cosmétiques) : { g, p, v, vie, vers (Pieuvre) }.
  var envoles = [];
  function envoler(d, pos, versPieuvre) {
    var g = prendre(d.type);
    var po = S.P.postes[d.c], f = po ? po.f : HAUT;
    var e = { g: g, p: pos.clone(), v: new T3.Vector3(), vie: 1.3, vers: versPieuvre ? new T3.Vector3(0, 3 + (S.pieuvre ? 0 : 0), 0) : null, t: 0, ech: d.ech };
    if (versPieuvre) e.depart = pos.clone();
    else e.v.copy(f).multiplyScalar(9 + Math.random() * 4).addScaledVector(HAUT, 7 + Math.random() * 3).addScaledVector(po ? po.r : HAUT, (Math.random() - 0.5) * 6);
    envoles.push(e);
  }

  // --- Mise à jour ---------------------------------------------------------------------------------
  var _p = new T3.Vector3(), _q = new T3.Vector3();
  TC.objets = {
    init: function () {
      groupe = new T3.Group(); S.R.scene.add(groupe);
      creerAnneaux(); creerTrainees();
      lum = systeme(500, true, 0.32); mat2 = systeme(500, false, 0.28);
    },
    vider: function () {
      Object.keys(vus).forEach(function (k) { if (vus[k].g) rendre(vus[k].g); });
      vus = {}; touches = {};
      envoles.forEach(function (e) { rendre(e.g); }); envoles = [];
      A.approche.forEach(function (a) { a.visible = false; });
      A.fixes.forEach(function (a) { a.visible = false; });
      trainees.count = 0;
    },
    // Objet frappé : on ne le dessine plus. mode : 'envol' (il s'envole), 'pieuvre' (il part vers la
    // Pieuvre), 'rien' (il disparaît : renvoi, qui devient un nouvel objet, ou coup prédit du joueur).
    frappe: function (id, mode) {
      if (touches[id]) return;
      touches[id] = true;
      var v = vus[id];
      if (!v || !v.g) return;
      if (mode !== 'rien') envoler(v.d, v.g.position, mode === 'pieuvre');
      rendre(v.g); v.g = null;
    },
    // Coup du joueur confirmé : l'objet (déjà caché) s'envole depuis l'anneau.
    envolDepuis: function (id, mode) {
      var v = vus[id];
      if (!v) return;
      envoler(v.d, anneau(v.d.c, v.d.zone, _p).clone(), mode === 'pieuvre');
    },
    // Un coup prédit puis refusé par la simulation : l'objet réapparaît.
    rendreObjet: function (id) { delete touches[id]; },
    estTouche: function (id) { return !!touches[id]; },
    donnee: function (id) { return vus[id] ? vus[id].d : null; },
    // e : état ; t : heure d'affichage (ms) ; moi : mon camp (−1 : aucun anneau) ; dt : s ; tm : heure de la scène (s).
    maj: function (e, t, moi, dt, tm) {
      var ob = e ? e.ob : [], present = {}, i, k, d, v, u;
      for (i = 0; i < ob.length; i++) {
        var o = ob[i], id = o[OI.ID];
        present[id] = true;
        if (!vus[id]) vus[id] = { d: donnees(o), g: null };
      }
      var app = 0, ntr = 0, mat4 = trainees, am = TC.sansAnneaux ? -1 : moi;      // affiche : aucun anneau
      Object.keys(vus).forEach(function (cle) {
        v = vus[cle]; d = v.d;
        if (touches[d.id] && !present[d.id] && !v.g) { if (t > d.ta + 3000) delete vus[cle]; return; }
        if (touches[d.id]) { if (v.g) { rendre(v.g); v.g = null; } return; }
        if (t < d.td - 10) { if (v.g) { rendre(v.g); v.g = null; } if (!present[d.id]) delete vus[cle]; return; }
        u = position(d, t, _p);
        // Objet manqué : il file et tombe à la mer.
        if (_p.y < -0.6 || u > 2.2) {
          if (v.g) { TC.effets.eclabousser(_p.set(_p.x, 0.1, _p.z), 14); rendre(v.g); v.g = null; if (d.c === moi && !d.splash) { d.splash = 1; TC.jouerSon('plouf', { vol: 0.5 }); } }
          if (!present[d.id]) delete vus[cle];
          return;
        }
        if (!v.g) v.g = prendre(d.type);
        var g = v.g;
        g.position.copy(_p);
        var ech = 1 + d.ech * 0.12;
        g.scale.setScalar(ech * (d.c === moi ? 1.05 : 0.9));
        if (g.userData.oriente) {
          position(d, t + 30, _q); g.lookAt(_q);
          var ailes = g.userData.ailes, bat = Math.sin(tm * 30 + d.id) * 0.6;
          ailes[0].rotation.z = bat; ailes[1].rotation.z = -bat;
        } else { g.rotation.x = tm * d.tourne; g.rotation.y = tm * d.tourne * 0.7; }
        // Traînée des renvois et des boulets (couleur de l'envoyeur).
        if ((d.src >= 0 || d.ech > 0) && ntr < MAXTR && u > 0 && u < 1.1) {
          var col = d.src >= 0 && d.src < 8 ? TC.COULEURS[d.src] : 0xffc93c;
          for (k = 0; k < NTR; k++) {
            position(d, t - (k + 1) * 28, _q);
            var s = (0.18 - k * 0.014) * (1 + d.ech * 0.25);
            _m4.makeScale(s, s, s); _m4.setPosition(_q);
            mat4.setMatrixAt(ntr * NTR + k, _m4);
            mat4.setColorAt(ntr * NTR + k, _col.setHex(col));
          }
          ntr++;
        }
        // Anneau d'approche (mes objets seulement).
        if (d.c === am && app < A.approche.length && u > 0 && t < d.ta + 160) {
          var a = A.approche[app++], reste = d.ta - t;
          anneau(moi, d.zone, a.position);
          a.quaternion.copy(S.R.camera.quaternion);
          var sc = 1 + 2.2 * Math.max(0, Math.min(1, reste / 1100));
          a.scale.setScalar(sc * (1 + d.ech * 0.05));
          a.material.color.setHex(Math.abs(reste) <= O.FENETRE[1] ? 0xffffff : COUL_ZONE[d.zone]);
          a.material.opacity = Math.max(0, Math.min(0.95, 1.3 - reste / 1300)) * (reste < -60 ? 0.4 : 1);
          a.visible = true;
        }
      });
      for (i = app; i < A.approche.length; i++) A.approche[i].visible = false;
      trainees.count = ntr * NTR;
      if (ntr) { trainees.instanceMatrix.needsUpdate = true; if (trainees.instanceColor) trainees.instanceColor.needsUpdate = true; }
      // Anneaux fixes du joueur : battent avec la musique, s'illuminent au coup.
      for (var z = 0; z < 2; z++) {
        var f = A.fixes[z];
        f.visible = am >= 0 && !!S.P.postes[moi] && e && e.ph === 1;
        if (!f.visible) continue;
        anneau(moi, z, f.position);
        f.quaternion.copy(S.R.camera.quaternion);
        A.flash[z] = Math.max(0, A.flash[z] - dt * 3.5);
        f.material.color.setHex(A.flash[z] > 0.05 ? A.flashC[z] : COUL_ZONE[z]);
        f.material.opacity = 0.45 + A.flash[z] * 0.5;
        f.scale.setScalar(1 + A.flash[z] * 0.35 + (TC.battement ? TC.battement() * 0.06 : 0));
      }
      // Envolés.
      for (i = envoles.length - 1; i >= 0; i--) {
        var en = envoles[i];
        en.t += dt; en.vie -= dt;
        if (en.vers) {
          var x = Math.min(1, en.t / 0.55);
          en.g.position.copy(en.depart).lerp(en.vers, x); en.g.position.y += Math.sin(x * PI) * 3;
          if (x >= 1) { TC.effets.encre(en.vers); if (S.pieuvre) S.pieuvre.coup = 1; TC.jouerSon('pieuvre'); en.vie = 0; }
        } else {
          en.v.y -= 16 * dt;
          en.g.position.addScaledVector(en.v, dt);
          if (en.g.position.y < 0 && en.v.y < 0) { TC.effets.eclabousser(en.g.position, 8); en.vie = 0; }
        }
        en.g.rotation.x += dt * 12; en.g.rotation.z += dt * 9;
        if (en.vie <= 0) { rendre(en.g); envoles.splice(i, 1); }
      }
      majSysteme(lum, dt); majSysteme(mat2, dt);
    },
  };
  var _m4 = new T3.Matrix4();
})();
