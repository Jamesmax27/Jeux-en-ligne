/*
 * 25-marins : les marins (8 espèces d'animaux, 6 chapeaux, 5 rames) et leurs gestes.
 * Un marin regarde vers +z local, pieds en y = 0. Sa rame tourne autour des épaules :
 * repos au-dessus de l'épaule droite, frappe haute vers l'anneau du haut (à gauche), frappe basse
 * vers l'anneau du bas (à droite).
 */
(function () {
  'use strict';
  var TC = window.TC, T3 = TC.T3, S = TC.scene;
  var lambert = S.lambert, basique = S.basique, maille = S.maille, PI = Math.PI;
  var Y = new T3.Vector3(0, 1, 0);

  // Espèces : couleur, museau, oreilles, nez.
  var ESPECES = [
    { c: 0xf2a44e, m: 0xfff1dc, o: 'pointues', n: 0xff8fa0, oi: 0xffb3c0 },            // chat
    { c: 0xc8925c, m: 0xf3d6ae, o: 'tombantes', n: 0x2a1c14, oc: 0x6e4325 },          // chien
    { c: 0x7c4b2b, m: 0xcaa27a, o: 'rondes', n: 0x1d140e },                            // ours
    { c: 0xefebe6, m: 0xffffff, o: 'longues', n: 0xff8fa0, oi: 0xffb3c0 },            // lapin
    { c: 0x8b9199, m: 0xf2f2f2, o: 'rondes', n: 0x1d1d22, masque: 0x2b2d33 },         // raton laveur
    { c: 0xf6a8ba, m: 0xf18aa3, o: 'cochon', n: 0xd45c7c, groin: 1 },                  // cochon
    { c: 0xe8702a, m: 0xfff3e6, o: 'renard', n: 0x1d140e, oi: 0x2a1c14 },             // renard
    { c: 0x5cc85a, m: 0xb8ee9c, o: 'aucune', n: 0x2e7d32, grenouille: 1 },            // grenouille
  ];
  var RAMES = [
    { manche: 0x6e4520, pale: 0xc88d52 },
    { manche: 0x2b3a2c, pale: 0x3fbf5a },
    { manche: 0xf2f2f2, pale: 0xe8453c, raye: 0xffffff },
    { manche: 0x8a3a2a, pale: 0xff7a6a, corail: 0xffb0a0 },
    { manche: 0xb8862a, pale: 0xffc93c, or: 1 },
  ];
  TC.ESPECES_DESSIN = ESPECES;

  var cacheMat = {};
  function mat(c) { return cacheMat[c] || (cacheMat[c] = lambert(c)); }
  var cacheTex = {};
  function mariniere(c) {
    if (cacheTex[c]) return cacheTex[c];
    var cv = document.createElement('canvas'); cv.width = 16; cv.height = 32;
    var x = cv.getContext('2d');
    x.fillStyle = TC.css(c); x.fillRect(0, 0, 16, 32);
    x.fillStyle = '#ffffff'; for (var i = 2; i < 32; i += 8) x.fillRect(0, i, 16, 3);
    var t = new T3.CanvasTexture(cv); t.colorSpace = T3.SRGBColorSpace;
    return (cacheTex[c] = new T3.MeshLambertMaterial({ map: t }));
  }
  var G = {
    jambe: new T3.CylinderGeometry(0.11, 0.1, 0.46, 8), botte: new T3.BoxGeometry(0.2, 0.14, 0.3),
    torse: new T3.CylinderGeometry(0.29, 0.36, 0.64, 14), ceinture: new T3.CylinderGeometry(0.37, 0.37, 0.1, 14),
    tete: new T3.SphereGeometry(0.37, 18, 14), boule: new T3.SphereGeometry(1, 12, 10), cone: new T3.ConeGeometry(1, 1, 10),
    bras: new T3.CylinderGeometry(0.08, 0.075, 1, 7), main: new T3.SphereGeometry(0.1, 8, 6),
    manche: new T3.CylinderGeometry(0.045, 0.045, 1.25, 7), pale: new T3.BoxGeometry(0.3, 0.6, 0.07),
    halo: new T3.TorusGeometry(0.62, 0.07, 8, 28),
  };
  var noir = basique(0x15151a), blanc = basique(0xffffff);

  function oreilles(tete, e) {
    var c = mat(e.c), m;
    if (e.o === 'pointues' || e.o === 'renard' || e.o === 'cochon') {
      [-1, 1].forEach(function (s) {
        m = new T3.Mesh(G.cone, c); m.scale.set(0.13, e.o === 'renard' ? 0.34 : 0.24, 0.09);
        m.position.set(s * 0.21, 0.33, -0.02); m.rotation.z = -s * 0.32;
        if (e.o === 'cochon') { m.rotation.x = 0.5; m.position.y = 0.3; }
        tete.add(m);
        if (e.oi) { var i = new T3.Mesh(G.cone, mat(e.oi)); i.scale.set(0.08, e.o === 'renard' ? 0.2 : 0.15, 0.05); i.position.set(s * 0.21, e.o === 'renard' ? 0.38 : 0.32, 0.02); i.rotation.z = -s * 0.32; tete.add(i); }
      });
    } else if (e.o === 'tombantes') {
      [-1, 1].forEach(function (s) { m = new T3.Mesh(G.boule, mat(e.oc)); m.scale.set(0.1, 0.24, 0.16); m.position.set(s * 0.36, 0.0, -0.02); m.rotation.z = s * 0.25; tete.add(m); });
    } else if (e.o === 'rondes') {
      [-1, 1].forEach(function (s) { m = new T3.Mesh(G.boule, c); m.scale.set(0.12, 0.12, 0.07); m.position.set(s * 0.25, 0.3, -0.03); tete.add(m); });
    } else if (e.o === 'longues') {
      [-1, 1].forEach(function (s) {
        m = new T3.Mesh(G.boule, c); m.scale.set(0.09, 0.34, 0.06); m.position.set(s * 0.14, 0.58, -0.04); m.rotation.z = -s * 0.15; tete.add(m);
        var i = new T3.Mesh(G.boule, mat(e.oi)); i.scale.set(0.05, 0.26, 0.03); i.position.set(s * 0.14, 0.58, 0.0); i.rotation.z = -s * 0.15; tete.add(i);
      });
    }
  }
  function visage(tete, e) {
    var m;
    if (e.grenouille) {
      [-1, 1].forEach(function (s) {
        var b = maille(G.boule, mat(e.c), s * 0.17, 0.3, 0.12); b.scale.setScalar(0.15); tete.add(b);
        var o = maille(G.boule, blanc, s * 0.17, 0.33, 0.22); o.scale.setScalar(0.1); tete.add(o);
        var p = maille(G.boule, noir, s * 0.17, 0.34, 0.3); p.scale.setScalar(0.05); tete.add(p);
      });
      m = maille(new T3.TorusGeometry(0.16, 0.025, 6, 12, PI), noir, 0, 0.0, 0.33); m.rotation.z = PI; tete.add(m);
      return;
    }
    m = maille(G.boule, mat(e.m), 0, -0.07, 0.26); m.scale.set(0.2, 0.15, 0.15); tete.add(m);
    if (e.groin) { m = maille(new T3.CylinderGeometry(0.11, 0.12, 0.1, 12), mat(e.m), 0, -0.04, 0.38); m.rotation.x = PI / 2; tete.add(m);
      [-1, 1].forEach(function (s) { var q = maille(G.boule, mat(e.n), s * 0.045, -0.04, 0.435); q.scale.setScalar(0.025); tete.add(q); }); }
    else { m = maille(G.boule, mat(e.n), 0, -0.01, 0.4); m.scale.set(0.055, 0.045, 0.045); tete.add(m); }
    if (e.masque) { m = maille(G.boule, mat(e.masque), 0, 0.08, 0.2); m.scale.set(0.34, 0.1, 0.2); tete.add(m); }
    [-1, 1].forEach(function (s) {
      var o = maille(G.boule, blanc, s * 0.13, 0.08, 0.31); o.scale.set(0.075, 0.09, 0.05); tete.add(o);
      var p = maille(G.boule, noir, s * 0.13, 0.08, 0.345); p.scale.set(0.045, 0.055, 0.03); tete.add(p);
    });
  }

  // Chapeaux : 0 bandana, 1 tricorne, 2 chapeau de paille, 3 bonnet, 4 bicorne, 5 couronne de coquillages.
  function chapeau(tete, i, couleur) {
    var g = new T3.Group(), m;
    g.position.y = 0.26;
    if (i === 0) {
      m = maille(G.boule, mat(0xd8333a), 0, 0.04, -0.02); m.scale.set(0.39, 0.2, 0.39); g.add(m);
      [[0.14, 0.12, 0.2], [-0.16, 0.1, 0.18], [0.02, 0.2, 0.05], [-0.05, 0.08, -0.32]].forEach(function (q) { var p = maille(G.boule, blanc, q[0], q[1], q[2]); p.scale.setScalar(0.035); g.add(p); });
      m = maille(G.boule, mat(0xd8333a), 0, -0.02, -0.38); m.scale.set(0.09, 0.07, 0.08); g.add(m);
      m = maille(G.cone, mat(0xd8333a), 0.05, -0.15, -0.42); m.scale.set(0.07, 0.22, 0.04); m.rotation.z = 0.4; g.add(m);
    } else if (i === 1) {
      m = maille(new T3.CylinderGeometry(0.55, 0.55, 0.08, 3), mat(0x1d1d24), 0, 0.06, 0); m.rotation.y = PI / 6; g.add(m);
      m = maille(new T3.CylinderGeometry(0.25, 0.3, 0.26, 12), mat(0x1d1d24), 0, 0.18, 0); g.add(m);
      m = maille(new T3.CylinderGeometry(0.56, 0.56, 0.03, 3), mat(0xffc93c), 0, 0.1, 0); m.rotation.y = PI / 6; g.add(m);
    } else if (i === 2) {
      g.add(maille(new T3.CylinderGeometry(0.62, 0.64, 0.04, 20), mat(0xf3d27a), 0, 0.06, 0));
      g.add(maille(new T3.CylinderGeometry(0.27, 0.31, 0.26, 16), mat(0xf3d27a), 0, 0.18, 0));
      g.add(maille(new T3.CylinderGeometry(0.315, 0.315, 0.07, 16), mat(0xd8333a), 0, 0.1, 0));
    } else if (i === 3) {
      g.add(maille(new T3.CylinderGeometry(0.36, 0.37, 0.12, 16), mat(0xffffff), 0, 0.04, 0));
      m = maille(G.cone, mat(0xe8453c), 0, 0.3, -0.04); m.scale.set(0.34, 0.46, 0.34); m.rotation.x = -0.2; g.add(m);
      m = maille(G.boule, blanc, 0, 0.53, -0.12); m.scale.setScalar(0.1); g.add(m);
    } else if (i === 4) {
      m = maille(new T3.CylinderGeometry(0.42, 0.42, 0.16, 18, 1, false, 0, PI), mat(0x1d1d24), 0, 0.06, 0); m.rotation.set(PI / 2, PI / 2, 0); g.add(m);
      m = maille(G.boule, mat(0xffc93c), 0, 0.2, 0.09); m.scale.set(0.09, 0.09, 0.03); g.add(m);
      m = maille(G.boule, mat(couleur), 0, 0.2, 0.11); m.scale.set(0.05, 0.05, 0.02); g.add(m);
    } else {
      m = maille(new T3.TorusGeometry(0.3, 0.05, 8, 20), mat(0xffd2a0), 0, 0.06, 0); m.rotation.x = PI / 2; g.add(m);
      for (var k = 0; k < 6; k++) {
        var a = k * PI / 3;
        m = maille(G.cone, mat(k % 2 ? 0xff9ab0 : 0xfff0d8), Math.sin(a) * 0.3, 0.17, Math.cos(a) * 0.3); m.scale.set(0.08, 0.2, 0.05); m.rotation.y = a; g.add(m);
        m = maille(G.boule, blanc, Math.sin(a + 0.5) * 0.31, 0.08, Math.cos(a + 0.5) * 0.31); m.scale.setScalar(0.035); g.add(m);
      }
    }
    tete.add(g);
  }

  // Rame (le long de +y, les mains vers y = 0,3).
  function rame(i) {
    var d = RAMES[i] || RAMES[0], g = new T3.Group(), m;
    var mm = d.or ? lambert(d.manche, { emissive: 0x4a3000 }) : mat(d.manche), mp = d.or ? lambert(d.pale, { emissive: 0x5a3c00 }) : mat(d.pale);
    m = new T3.Mesh(G.manche, mm); m.position.y = 0.62; g.add(m);
    m = new T3.Mesh(G.pale, mp); m.position.y = 1.45; g.add(m);
    if (d.raye) for (var k = 0; k < 3; k++) { var r = maille(geoBande, mat(d.raye), 0, 1.25 + k * 0.18, 0); g.add(r); }
    if (d.corail) [[0.12, 1.6], [-0.1, 1.38], [0.05, 1.72]].forEach(function (q) { var b = maille(G.boule, mat(d.corail), q[0], q[1], 0.05); b.scale.setScalar(0.06); g.add(b); });
    g.userData.pale = m;
    return g;
  }
  var geoBande = new T3.BoxGeometry(0.31, 0.06, 0.075);

  // Directions de la rame (depuis les épaules) : repos, armé, contact et accompagnement des deux frappes.
  function dir(x, y, z) { return new T3.Vector3(x, y, z).normalize(); }
  var D_REPOS = dir(0.45, 0.85, -0.3);
  var FRAPPES = [
    [dir(0.25, 0.9, -0.45), dir(-0.55, 0.65, 0.55), dir(-0.85, 0.15, 0.1)],     // haut : vers l'anneau en haut à gauche
    [dir(0.7, 0.55, -0.45), dir(0.62, -0.3, 0.72), dir(0.05, -0.55, 0.8)],       // bas : vers l'anneau en bas à droite
  ];
  var _qa = new T3.Quaternion(), _qb = new T3.Quaternion(), _d = new T3.Vector3(), _a = new T3.Vector3(), _b = new T3.Vector3(), _m = new T3.Vector3();
  function qDe(v, out) { return out.setFromUnitVectors(Y, v); }
  // Direction de la rame à l'instant u (ms depuis le début de la frappe).
  function directionFrappe(zone, u, out) {
    var k = FRAPPES[zone], a, b, x;
    if (u < 60) { a = D_REPOS; b = k[0]; x = u / 60; }
    else if (u < 140) { a = k[0]; b = k[1]; x = (u - 60) / 80; }
    else if (u < 230) { a = k[1]; b = k[2]; x = (u - 140) / 90; }
    else if (u < 480) { a = k[2]; b = D_REPOS; x = (u - 230) / 250; }
    else { return out.copy(D_REPOS); }
    x = x * x * (3 - 2 * x);
    qDe(a, _qa); qDe(b, _qb); _qa.slerp(_qb, x);
    return out.copy(Y).applyQuaternion(_qa);
  }
  TC.FRAPPE_CONTACT = 140;          // la rame passe dans l'anneau 140 ms après le début du geste

  // Place un cylindre (unité) entre deux points.
  function entre(m, a, b) {
    _m.subVectors(b, a); var l = _m.length();
    m.position.copy(a).addScaledVector(_m, 0.5);
    m.quaternion.setFromUnitVectors(Y, _m.divideScalar(l || 1));
    m.scale.set(1, l, 1);
  }

  var EPAULES = new T3.Vector3(0, 1.08, 0.02), EG = new T3.Vector3(-0.32, 1.06, 0), ED = new T3.Vector3(0.32, 1.06, 0);
  TC.marins = {
    ESPECES: ESPECES, RAMES: RAMES,
    // st : espèce + 16 × chapeau + 256 × rame ; couleur : couleur du camp (marinière).
    creer: function (st, couleur) {
      var es = st & 15, ch = (st >> 4) & 15, ra = (st >> 8) & 15, e = ESPECES[es] || ESPECES[0];
      var g = new T3.Group(), corps = new T3.Group();
      g.add(corps);
      var pant = mat(0x2b3550);
      [-1, 1].forEach(function (s) {
        corps.add(maille(G.jambe, pant, s * 0.13, 0.24, 0));
        corps.add(maille(G.botte, mat(0x1d1712), s * 0.13, 0.06, 0.04));
      });
      var torse = maille(G.torse, mariniere(couleur), 0, 0.78, 0); corps.add(torse);
      corps.add(maille(G.ceinture, mat(0x4a2c16), 0, 0.52, 0));
      corps.add(maille(new T3.BoxGeometry(0.13, 0.11, 0.05), mat(0xffc93c), 0, 0.52, 0.36));
      if (e.grenouille) { var v = maille(G.boule, mat(e.m), 0, 0.8, 0.22); v.scale.set(0.2, 0.22, 0.12); corps.add(v); }
      var tete = new T3.Group(); tete.position.set(0, 1.42, 0); corps.add(tete);
      var crane = new T3.Mesh(G.tete, mat(e.c)); crane.scale.set(1.06, 1, 1); tete.add(crane);
      oreilles(tete, e); visage(tete, e); chapeau(tete, ch, couleur);
      // Bras et rame.
      var bg = new T3.Mesh(G.bras, mariniere(couleur)), bd = new T3.Mesh(G.bras, mariniere(couleur));
      var mg = new T3.Mesh(G.main, mat(e.c)), md = new T3.Mesh(G.main, mat(e.c));
      corps.add(bg); corps.add(bd); corps.add(mg); corps.add(md);
      var r = rame(ra); r.position.copy(EPAULES); corps.add(r);
      // Halo de la fièvre (or, sous les pieds).
      var halo = new T3.Mesh(G.halo, basique(0xffc93c, { transparent: true, opacity: 0.8, blending: T3.AdditiveBlending, depthWrite: false }));
      halo.rotation.x = PI / 2; halo.position.y = 0.06; halo.visible = false; g.add(halo);
      var m = {
        groupe: g, st: st, tete: tete, rame: r, zone: 0, debut: -1e9, joie: 0, triste: 0, fievre: false, secoue: -1e9, phase: Math.random() * 6,
        // Geste de frappe (zone 0 haut, 1 bas), commencé maintenant (horloge de la scène, en ms).
        frapper: function (zone, maintenant) { this.zone = zone; this.debut = maintenant - 20; },
        rater: function (maintenant) { this.secoue = maintenant; },
        maj: function (maintenant, t) {
          var u = maintenant - this.debut;
          directionFrappe(this.zone, u < 0 ? 999 : u, _d);
          if (this.joie > 0) _d.copy(dir(0.15, 1, 0.1));
          r.quaternion.setFromUnitVectors(Y, _d);
          // Mains sur le manche, bras depuis les épaules.
          _a.copy(EPAULES).addScaledVector(_d, 0.32); _b.copy(EPAULES).addScaledVector(_d, 0.5);
          mg.position.copy(_a); md.position.copy(_b);
          entre(bg, EG, _a); entre(bd, ED, _b);
          // Torse qui tourne avec le geste, petit balancement au repos, saut de joie.
          var tor = u < 480 ? Math.sin(Math.min(1, u / 230) * PI) * (this.zone ? 0.25 : -0.4) : 0;
          corps.rotation.y = tor;
          var y = Math.sin(t * 2.2 + this.phase) * 0.015;
          if (this.joie > 0) y += Math.abs(Math.sin(t * 7 + this.phase)) * 0.28;
          corps.position.y = y;
          var sec = maintenant - this.secoue;
          tete.rotation.z = sec < 450 ? Math.sin(sec / 450 * PI * 4) * 0.25 * (1 - sec / 450) : 0;
          tete.rotation.x = this.triste > 0 ? 0.35 : 0;
          halo.visible = this.fievre;
          if (this.fievre) { halo.rotation.z = t * 3; halo.scale.setScalar(1 + Math.sin(t * 8) * 0.08); }
        },
      };
      m.maj(0, 0);
      return m;
    },
    directionFrappe: directionFrappe,
  };
})();
