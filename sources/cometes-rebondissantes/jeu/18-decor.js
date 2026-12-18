/*
 * 18-decor (Comètes Rebondissantes) : les formes de la scène (F.decor), dessinées avec l'atelier commun.
 * - ciel() : voûte de l'espace, étoiles de deux tailles, nébuleuses peintes ;
 * - planete(), lune() : la géante violette à anneaux sous la station, ses lunes à cratères ;
 * - pont(sp) : le pont de la station, peint (dalles, cercles lumineux, zone de chaque porte) ;
 * - coque(Sc, Rw) : la station autour et sous le pont (jupe, terrasse, réacteur, bras, nacelles des
 *   spectateurs, panneaux solaires, antennes) et ses spectateurs, de petits robots aux couleurs des équipes ;
 * - enceinte(sp) : les murs, les portes et leurs hangars, les lampes, les rideaux d'énergie ;
 * - robot() : le petit robot gardien et son bouclier d'énergie ;
 * - asteroide(), pilier(), astre(), portail() : les obstacles de l'arène.
 * Tout est de l'habillage : la simulation ne connaît rien de ce fichier.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, PI = Math.PI, hash = F.hash;
  var D = F.decor = {};
  var M = A.matrice, mel = A.melange;
  var SPHERE = new T3.SphereGeometry(1, 20, 14), BOULE = new T3.SphereGeometry(1, 10, 7), RONDE = new T3.SphereGeometry(1, 8, 5);
  var CONE = new T3.ConeGeometry(1, 1, 12), BOITE = new T3.BoxGeometry(1, 1, 1), CYL = new T3.CylinderGeometry(1, 1, 1, 14), CYL6 = new T3.CylinderGeometry(1, 1, 1, 6);
  var PLAN = new T3.PlaneGeometry(1, 1);
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function pose(B, m) { return B.clone().multiply(m); }
  function additif(couleur, o) { return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {})); }
  function hexa(c, a) { return 'rgba(' + (c >> 16 & 255) + ',' + (c >> 8 & 255) + ',' + (c & 255) + ',' + a + ')'; }
  // Métal de la station : du plus clair au plus sombre.
  var CLAIR = 0xdfe6f5, METAL = 0x97a3c6, MOYEN = 0x66739f, SOMBRE = 0x3d4874, NUIT = 0x262d54, ORANGE = 0xf5a43a, CYAN = 0x8feaff;

  // Lueurs rondes (lampes) : un seul objet pour toutes celles d'une même taille. pts : [x, y, z, teinte].
  function lueurs(pts, taille) {
    var pos = [], col = [], c = new T3.Color();
    pts.forEach(function (p) { pos.push(p[0], p[1], p[2]); c.setHex(p[3]); col.push(c.r, c.g, c.b); });
    var geo = new T3.BufferGeometry();
    geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    var m = new T3.Points(geo, new T3.PointsMaterial({ map: A.halo(), size: taille, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    m.frustumCulled = false; m.renderOrder = 4;
    return m;
  }

  // --- Ciel -------------------------------------------------------------------------------------------
  function nebuleuse(teintes, graine) {
    return A.toile(256, function (c, n) {
      c.globalCompositeOperation = 'lighter';
      for (var i = 0; i < 22; i++) {
        var h = hash(graine + i * 7), h2 = hash(graine + i * 13 + 1), h3 = hash(graine + i * 29 + 2);
        var a = h * PI * 2, d = Math.pow(h2, 0.7) * n * 0.3, x = n / 2 + Math.cos(a) * d, y = n / 2 + Math.sin(a) * d * 0.62, r = n * (0.1 + h3 * 0.2);
        var g = c.createRadialGradient(x, y, 0, x, y, r), t = teintes[i % teintes.length];
        g.addColorStop(0, hexa(t, 0.2)); g.addColorStop(0.5, hexa(t, 0.07)); g.addColorStop(1, hexa(t, 0));
        c.fillStyle = g; c.fillRect(0, 0, n, n);
      }
    });
  }
  D.ciel = function () {
    var g = new T3.Group(), i;
    g.add(A.ciel(0x05061c, 0x1d1350, 0x080d30, 420));
    // Nébuleuses : sous la station (là où regarde la caméra de la partie) et sur l'horizon (affiche).
    var nb = [
      [0.55, -0.75, -0.4, 300, [0x7a3cff, 0x2f6bff, 0xff4fb0], 3], [-0.7, -0.6, 0.35, 260, [0x23c4d8, 0x3a57ff, 0x8a4dff], 11],
      [0.1, -0.5, 0.86, 280, [0xff5f8a, 0x8a4dff, 0x2f6bff], 23], [-0.3, -0.85, -0.5, 240, [0x2f6bff, 0x23c4d8], 37],
      [0.9, -0.12, 0.4, 260, [0x8a4dff, 0xff4fb0], 41], [-0.85, -0.05, -0.5, 280, [0x23c4d8, 0x7a3cff], 53], [0.2, 0.05, -0.98, 300, [0xff5f8a, 0x7a3cff, 0x2f6bff], 67],
    ];
    nb.forEach(function (q) {
      var d = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2]), R = 380;
      var m = maille(PLAN, additif(0xffffff, { map: nebuleuse(q[4], q[5]), opacity: 0.85, fog: false, side: T3.DoubleSide }), q[0] / d * R, q[1] / d * R, q[2] / d * R);
      m.scale.set(q[3] * 1.5, q[3], 1); m.lookAt(0, 0, 0); m.rotateZ(hash(q[5]) * PI); m.renderOrder = -9; m.frustumCulled = false;
      g.add(m);
    });
    // Étoiles : une poussière fine et quelques étoiles plus grosses, teintées.
    function semis(n, graine, taille, carte) {
      var pos = [], col = [];
      for (i = 0; i < n; i++) {
        var u = hash(graine + i * 3 + 1) * 2 - 1, th = hash(graine + i * 3 + 2) * PI * 2, r = 400, q = Math.sqrt(1 - u * u);
        pos.push(Math.cos(th) * q * r, u * r, Math.sin(th) * q * r);
        var b = 0.45 + hash(graine + i * 11) * 0.55, t = hash(graine + i * 13);
        col.push(b * (t < 0.25 ? 1 : 0.82), b * (t < 0.25 ? 0.86 : t > 0.75 ? 0.9 : 0.95), b * (t > 0.75 ? 1 : t < 0.25 ? 0.72 : 0.95));
      }
      var ge = new T3.BufferGeometry();
      ge.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
      ge.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
      var o = { size: taille, sizeAttenuation: false, vertexColors: true, fog: false };
      if (carte) { o.map = A.halo(); o.transparent = true; o.depthWrite = false; o.blending = T3.AdditiveBlending; }
      var p = new T3.Points(ge, new T3.PointsMaterial(o));
      p.frustumCulled = false; p.renderOrder = -8;
      return p;
    }
    var fines = semis(A.qualite > 0 ? 1500 : 700, 5, 1.7, false), grosses = semis(150, 9001, 9, true);
    g.add(fines); g.add(grosses);
    return { groupe: g, maj: function (dt) { fines.rotation.y += dt * 0.004; grosses.rotation.y += dt * 0.004; } };
  };

  // --- Astres -----------------------------------------------------------------------------------------
  // Géante gazeuse : bandes tourmentées peintes point par point (le bord gauche rejoint le bord droit).
  function bandes(palette, graine, n) {
    return A.toile(n, function (c) {
      var img = c.createImageData(n, n), d = img.data, col = new T3.Color(), x, y;
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        var u = x / n * PI * 2, v = y / n;
        var t = A.relief(Math.cos(u) * 1.3 + graine + v * 2.5, Math.sin(u) * 1.3 + v * 9, 3) - 0.5;
        var b = (v * 7 + t * 2.2 + A.bruit(v * 23 + graine, 0.5) * 0.6) % palette.length;
        if (b < 0) b += palette.length;
        var i0 = Math.floor(b), f = b - i0; f = f * f * (3 - 2 * f);
        col.setHex(mel(palette[i0], palette[(i0 + 1) % palette.length], f));
        var o = (y * n + x) * 4;
        d[o] = col.r * 255; d[o + 1] = col.g * 255; d[o + 2] = col.b * 255; d[o + 3] = 255;
      }
      c.putImageData(img, 0, 0);
    });
  }
  function anneaux(teinte, graine) {
    return A.toile(256, function (c, n) {
      var m = n / 2;
      for (var r = m; r > m * 0.5; r -= 1) {
        var f = (r - m * 0.5) / (m * 0.5), a = (0.25 + 0.6 * A.bruit(r * 0.21 + graine, 3)) * Math.sin(f * PI) * (A.bruit(r * 0.07, graine) > 0.25 ? 1 : 0.15);
        c.strokeStyle = hexa(mel(teinte, 0xffffff, A.bruit(r * 0.13, 7 + graine) * 0.6), a.toFixed(3)); c.lineWidth = 1.6;
        c.beginPath(); c.arc(m, m, r, 0, PI * 2); c.stroke();
      }
    });
  }
  D.planete = function (rayon) {
    var g = new T3.Group();
    var tex = bandes([0x4a3bb8, 0x7d68e6, 0xb79cff, 0x6a54d6, 0x3a2f9c, 0x9a7df2, 0xd9b8ff, 0x5a48c8], 3, A.qualite > 0 ? 256 : 128);
    var corps = maille(new T3.SphereGeometry(rayon, 48, 32), A.matiere(0xffffff, { map: tex, bord: 0.9, teinteBord: 0xc7b6ff, emissive: 0x150d36 }));
    var penche = new T3.Group(); penche.rotation.set(1.0, 0, 0.35); penche.add(corps); g.add(penche);
    var halo = maille(PLAN, additif(0x8f78ff, { map: A.halo(), opacity: 0.55, fog: false })); halo.scale.setScalar(rayon * 3.1); halo.renderOrder = -7;
    g.add(halo);
    var an = maille(new T3.RingGeometry(rayon * 1.3, rayon * 2.3, 96), new T3.MeshBasicMaterial({ map: anneaux(0xcdbdff, 2), transparent: true, opacity: 0.85, depthWrite: false, side: T3.DoubleSide, fog: false }));
    an.rotation.x = -PI / 2; an.renderOrder = -6;
    penche.add(an);
    return { g: g, corps: corps, halo: halo };
  };
  // Roche à facettes, cabossée, avec des cratères : astéroïdes de l'arène et lunes.
  function roche(graine, detail, clair, sombre, creux) {
    var g = new T3.IcosahedronGeometry(1, detail), p = g.attributes.position, col = [], c = new T3.Color(), i, k, cr = [];
    for (k = 0; k < creux; k++) {
      var u = hash(graine * 31 + k * 7) * 2 - 1, th = hash(graine * 17 + k * 11) * PI * 2, q = Math.sqrt(1 - u * u);
      cr.push([Math.cos(th) * q, u, Math.sin(th) * q, 0.28 + hash(graine + k * 3) * 0.3]);
    }
    for (i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      var b = 0.5 * A.relief(x * 1.5 + graine, y * 1.5 + graine * 0.3, 3) + 0.5 * A.relief(z * 1.5 - graine, (x + y) * 1.1 + graine * 2, 3);
      var f = 0.78 + 0.44 * b, ton = b;
      for (k = 0; k < cr.length; k++) {
        var dx = x - cr[k][0], dy = y - cr[k][1], dz = z - cr[k][2], dd = Math.sqrt(dx * dx + dy * dy + dz * dz) / cr[k][3];
        if (dd < 1) { f -= 0.13 * (1 - dd * dd); ton -= 0.45 * (1 - dd); } else if (dd < 1.25) { f += 0.03; ton += 0.25; }
      }
      p.setXYZ(i, x * f, y * f, z * f);
      c.setHex(mel(sombre, clair, ton * 1.2 - 0.1)); col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }
  var cache = {};
  // Formes, images et matières communes à plusieurs objets : fabriquées une fois, jamais libérées.
  function garde(cle, fabrique) {
    if (!cache[cle]) { cache[cle] = fabrique(); if (cache[cle].isMaterial) cache[cle].userData.commun = true; }
    return cache[cle];
  }
  function matRoche() { return garde('matRoche', function () { return A.matiere(0xffffff, { vertexColors: true, flatShading: true, bord: 0.25, teinteBord: 0xb9c6ff }); }); }
  D.lune = function (rayon, graine) {
    var m = maille(garde('lune' + graine, function () { return roche(graine, 3, 0xe4e1dc, 0x7d7a86, 9); }), matRoche());
    m.scale.setScalar(rayon);
    return m;
  };

  // --- Pont -------------------------------------------------------------------------------------------
  // sp : { Sc, Rw, Rv, G2, DP, cotes: [{ ox, oz, porte, couleur }] }. Repère de la peinture : celui du monde.
  function peindrePont(c, n, sp) {
    var Rt = sp.Rv + 0.4, U = n / (2 * Rt), m = n / 2, i, k, e = n / 1024;
    var g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, '#3d4f95'); g.addColorStop(0.5, '#2c3873'); g.addColorStop(1, '#1b2150');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
    // Dalles : chacune d'un ton un peu différent, joints en creux, rivets aux coins.
    var pas = 1.5 * U, N = Math.ceil(m / pas) + 1;
    for (i = -N; i < N; i++) for (k = -N; k < N; k++) {
      var h = hash(i * 131 + k * 17 + 5), x0 = m + i * pas, y0 = m + k * pas;
      c.fillStyle = h < 0.5 ? 'rgba(170,195,255,' + (h * 0.13).toFixed(3) + ')' : 'rgba(4,6,30,' + ((h - 0.5) * 0.3).toFixed(3) + ')';
      c.fillRect(x0, y0, pas, pas);
      var h2 = hash(i * 57 + k * 211 + 9);
      if (h2 < 0.07) {                                    // grille d'aération
        c.fillStyle = 'rgba(6,8,30,0.55)';
        for (var q = 0; q < 4; q++) c.fillRect(x0 + pas * 0.22, y0 + pas * (0.26 + q * 0.14), pas * 0.56, pas * 0.06);
      } else if (h2 < 0.12) {                             // trappe
        c.strokeStyle = 'rgba(170,195,255,0.28)'; c.lineWidth = 2 * e; c.strokeRect(x0 + pas * 0.2, y0 + pas * 0.2, pas * 0.6, pas * 0.6);
        c.fillStyle = 'rgba(245,164,58,0.55)'; c.fillRect(x0 + pas * 0.44, y0 + pas * 0.24, pas * 0.12, pas * 0.05);
      }
    }
    for (i = -N; i <= N; i++) {
      var p0 = m + i * pas;
      c.fillStyle = 'rgba(6,8,32,0.6)'; c.fillRect(p0 - 1.5 * e, 0, 3 * e, n); c.fillRect(0, p0 - 1.5 * e, n, 3 * e);
      c.fillStyle = 'rgba(160,185,255,0.16)'; c.fillRect(p0 + 1.5 * e, 0, 1.5 * e, n); c.fillRect(0, p0 + 1.5 * e, n, 1.5 * e);
    }
    c.fillStyle = 'rgba(190,210,255,0.3)';
    for (i = -N; i <= N; i++) for (k = -N; k <= N; k++) { c.beginPath(); c.arc(m + i * pas + 5 * e, m + k * pas + 5 * e, 1.8 * e, 0, PI * 2); c.fill(); }
    // Cercles lumineux et rayons vers chaque côté.
    function cercle(r, ep, couleur, lueur, tirets) {
      c.save(); c.strokeStyle = couleur; c.lineWidth = ep * U; c.shadowColor = 'rgba(120,225,255,0.9)'; c.shadowBlur = lueur * e;
      if (tirets) c.setLineDash([tirets * U, tirets * U * 0.7]);
      c.beginPath(); c.arc(m, m, r * U, 0, PI * 2); c.stroke(); c.restore();
    }
    sp.cotes.forEach(function (a) {
      c.save(); c.strokeStyle = 'rgba(150,225,255,0.3)'; c.lineWidth = 0.05 * U; c.setLineDash([0.35 * U, 0.3 * U]);
      c.beginPath(); c.moveTo(m + a.ox * 2.9 * U, m + a.oz * 2.9 * U); c.lineTo(m + a.ox * (sp.DP - 1.7) * U, m + a.oz * (sp.DP - 1.7) * U); c.stroke(); c.restore();
    });
    cercle(sp.Rw * 0.52, 0.05, 'rgba(150,225,255,0.3)', 6, 0.4);
    cercle(sp.Rw * 0.76, 0.035, 'rgba(150,225,255,0.2)', 0, 0);
    // Aire d'apparition des comètes, au centre.
    c.fillStyle = 'rgba(10,14,44,0.6)'; c.beginPath(); c.arc(m, m, 2.05 * U, 0, PI * 2); c.fill();
    cercle(2.05, 0.11, 'rgba(160,235,255,0.9)', 18, 0);
    cercle(2.6, 0.04, 'rgba(160,235,255,0.45)', 8, 0);
    cercle(1.45, 0.03, 'rgba(160,235,255,0.35)', 0, 0.2);
    c.save(); c.fillStyle = 'rgba(185,240,255,0.85)'; c.shadowColor = 'rgba(120,225,255,1)'; c.shadowBlur = 22 * e; c.beginPath();
    for (k = 0; k < 16; k++) { var rr = (k & 1 ? 0.36 : k & 2 ? 0.8 : 1.2) * U, an = k * PI / 8 - PI / 2; c[k ? 'lineTo' : 'moveTo'](m + Math.cos(an) * rr, m + Math.sin(an) * rr); }
    c.closePath(); c.fill(); c.restore();
    // Devant chaque porte : la zone du gardien, ses chevrons, la bande rayée du seuil, le rail du bouclier.
    sp.cotes.forEach(function (a) {
      if (a.porte < 0) return;
      c.save(); c.translate(m, m); c.transform(a.oz * U, -a.ox * U, a.ox * U, a.oz * U, 0, 0);       // x : le long de la porte, y : vers l'extérieur
      var G2 = sp.G2, d0 = sp.DP - 1.35, d1 = sp.Rw;
      c.fillStyle = 'rgba(200,220,255,0.07)'; c.fillRect(-G2, d0, G2 * 2, d1 - d0);
      c.strokeStyle = 'rgba(225,238,255,0.55)'; c.lineWidth = 0.07; c.strokeRect(-G2, d0, G2 * 2, d1 - d0);
      c.strokeStyle = 'rgba(225,238,255,0.5)'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(-G2, sp.DP); c.lineTo(G2, sp.DP); c.stroke();
      c.save(); c.beginPath(); c.rect(-G2, d1 - 0.48, G2 * 2, 0.36); c.clip();
      c.fillStyle = 'rgba(245,164,58,0.75)';
      for (var s = -G2 - 1; s < G2 + 1; s += 0.5) { c.beginPath(); c.moveTo(s, d1 - 0.48); c.lineTo(s + 0.25, d1 - 0.48); c.lineTo(s + 0.6, d1 - 0.12); c.lineTo(s + 0.35, d1 - 0.12); c.closePath(); c.fill(); }
      c.restore();
      [0.34, 0.24, 0.14].forEach(function (al, j) {
        var d = d0 - 0.55 - j * 0.62; c.strokeStyle = 'rgba(225,238,255,' + al + ')'; c.lineWidth = 0.11; c.lineJoin = 'miter';
        c.beginPath(); c.moveTo(-0.62, d); c.lineTo(0, d + 0.36); c.lineTo(0.62, d); c.stroke();
      });
      c.restore();
    });
    // Pied des murs : ombre, puis un filet clair ; bords assombris.
    function polygone(r) { c.beginPath(); for (k = 0; k < sp.Sc; k++) { var an = PI / 2 + PI / sp.Sc + k * 2 * PI / sp.Sc; c[k ? 'lineTo' : 'moveTo'](m + Math.cos(an) * r * U, m + Math.sin(an) * r * U); } c.closePath(); }
    c.strokeStyle = 'rgba(4,6,26,0.5)'; c.lineWidth = 1.1 * U; polygone(sp.Rv); c.stroke();
    c.strokeStyle = 'rgba(150,225,255,0.4)'; c.lineWidth = 0.045 * U; polygone(sp.Rv - 0.75); c.stroke();
    var v = c.createRadialGradient(m, m, m * 0.45, m, m, m);
    v.addColorStop(0, 'rgba(4,6,24,0)'); v.addColorStop(1, 'rgba(4,6,24,0.42)');
    c.fillStyle = v; c.fillRect(0, 0, n, n);
  }
  function formePont(Sc, r) {
    var pos = [0, 0, 0], nor = [0, 1, 0], uv = [0.5, 0.5], idx = [], k;
    for (k = 0; k < Sc; k++) {
      var a = PI / 2 + PI / Sc + k * 2 * PI / Sc, x = Math.cos(a) * r, z = Math.sin(a) * r;
      pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(0.5 + x / (2 * r), 0.5 + z / (2 * r));
    }
    for (k = 0; k < Sc; k++) idx.push(0, 1 + ((k + 1) % Sc), 1 + k);
    var g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
  }
  D.pont = function (sp) {
    var tex = A.toile(A.qualite > 1 ? 1024 : 512, function (c, n) { peindrePont(c, n, sp); });
    tex.flipY = false; tex.anisotropy = 4;
    var m = maille(formePont(sp.Sc, sp.Rv + 0.4), new T3.MeshLambertMaterial({ color: 0xffffff, map: tex }));
    m.receiveShadow = true;
    return m;
  };

  // --- Coque : la station autour et sous le pont ------------------------------------------------------
  // Petit robot spectateur : la tête ronde et sa visière, le corps ; l'habit (collerette, antenne, fanions)
  // prend la couleur de son équipe.
  D.spectateur = function () {
    var blanc = 0xf2f5fc, gris = 0xa9b4d0, visiere = 0x1a2346, yeux = 0x9ff3ff;
    var corps = A.fusion([
      [RONDE, M(0, 0.36, 0, 0, 0, 0, 0.2, 0.19, 0.2), blanc],
      [RONDE, M(0, 0.375, 0.085, 0, 0, 0, 0.15, 0.1, 0.13), visiere],
      [RONDE, M(-0.06, 0.385, 0.2, 0, 0, 0, 0.03, 0.04, 0.02), yeux],
      [RONDE, M(0.06, 0.385, 0.2, 0, 0, 0, 0.03, 0.04, 0.02), yeux],
      [CYL6, M(0, 0.12, 0, 0, 0, 0, 0.13, 0.16, 0.13), gris],
      [RONDE, M(0, 0.03, 0, 0, 0, 0, 0.16, 0.05, 0.16), 0x5b678f],
    ]);
    var habit = A.fusion([
      [new T3.TorusGeometry(0.15, 0.04, 5, 10), M(0, 0.2, 0, PI / 2, 0, 0), 0xffffff],
      [CYL6, M(0, 0.6, 0, 0, 0, 0, 0.012, 0.12, 0.012), 0xdddddd],
      [RONDE, M(0, 0.68, 0, 0, 0, 0, 0.05, 0.05, 0.05), 0xffffff],
      [BOITE, M(-0.27, 0.42, 0, 0, 0, 0.5, 0.05, 0.2, 0.05), 0xffffff],
      [BOITE, M(0.27, 0.42, 0, 0, 0, -0.5, 0.05, 0.2, 0.05), 0xffffff],
      [BOITE, M(-0.36, 0.56, 0, 0, 0, 0.5, 0.16, 0.11, 0.02), 0xffffff],
      [BOITE, M(0.36, 0.56, 0, 0, 0, -0.5, 0.16, 0.11, 0.02), 0xffffff],
    ]);
    return { corps: corps, habit: habit };
  };
  // Panneau solaire : cadre et cellules bleues, posé à plat (grand côté le long de z).
  function panneau(L, B) {
    L.f.push([BOITE, pose(B, M(0, 0, 0, 0, 0, 0, 2.5, 0.07, 5.3)), NUIT]);
    for (var i = 0; i < 2; i++) for (var k = 0; k < 5; k++) {
      L.f.push([BOITE, pose(B, M(-0.6 + i * 1.2, 0.05, -2.08 + k * 1.04, 0, 0, 0, 1.08, 0.04, 0.94)), (i + k) & 1 ? 0x2456c8 : 0x2f6fe6]);
      L.lum.push([BOITE, pose(B, M(-0.6 + i * 1.2, 0.075, -2.08 + k * 1.04, 0, 0, 0, 0.9, 0.005, 0.03)), 0x6fa8ff]);
    }
  }
  D.coque = function (Sc, Rw) {
    var g = new T3.Group(), Rv = Rw / Math.cos(PI / Sc), tour = -PI / Sc, L = { l: [], f: [], lum: [] }, lampes = [], places = [], i, k;
    function degrade(haut, bas, y0, y1) { return function (x, y) { return mel(bas, haut, (y - y0) / (y1 - y0)); }; }
    // Jupe sous le pont, terrasse où reposent les hangars, ventre et réacteur.
    L.f.push([new T3.CylinderGeometry(Rv + 0.42, Rv + 0.75, 0.5, Sc, 1, false, tour), M(0, -0.27, 0), degrade(METAL, SOMBRE, -0.52, -0.02)]);
    var Rt = (Rw + 2.75) / Math.cos(PI / Sc);
    L.f.push([new T3.CylinderGeometry(Rt, Rt - 0.25, 0.3, Sc, 1, false, tour), M(0, -0.64, 0), degrade(MOYEN, NUIT, -0.8, -0.5)]);
    L.f.push([new T3.CylinderGeometry(Rt - 0.6, Rv * 0.62, 1.7, Sc, 1, false, tour), M(0, -1.64, 0), degrade(SOMBRE, NUIT, -2.5, -0.8)]);
    L.l.push([new T3.TorusGeometry(Rv * 0.66, 0.55, 8, Sc * 6), M(0, -2.5, 0, PI / 2, 0, 0), MOYEN]);
    L.f.push([new T3.CylinderGeometry(Rv * 0.5, Rv * 0.22, 2.6, Sc * 2, 1, false, tour), M(0, -3.8, 0), degrade(SOMBRE, NUIT, -5.1, -2.5)]);
    L.l.push([CYL, M(0, -5.6, 0, 0, 0, 0, 1.7, 1.2, 1.7), MOYEN]);
    L.l.push([new T3.TorusGeometry(1.75, 0.2, 6, 20), M(0, -6.1, 0, PI / 2, 0, 0), CLAIR]);
    // Hublots de la jupe, bandes orange de la terrasse.
    for (i = 0; i < Sc; i++) {
      var as = PI / 2 + i * 2 * PI / Sc, ox = Math.cos(as), oz = Math.sin(as), B = M(ox * (Rw + 0.62), 0, oz * (Rw + 0.62), 0, Math.atan2(ox, oz), 0);
      var demi = Rw * Math.tan(PI / Sc), nh = Sc > 4 ? 5 : 9;
      for (k = 0; k < nh; k++) L.lum.push([BOITE, pose(B, M((k - (nh - 1) / 2) * demi * 1.7 / nh, -0.27, 0, 0, 0, 0, 0.5, 0.13, 0.06)), (i + k) % 4 ? 0xbdefff : 0xffe2a6]);
      L.f.push([BOITE, pose(B, M(0, -0.46, 1.95, 0, 0, 0, demi * 1.5, 0.06, 0.16)), ORANGE]);
      // Réservoirs et caisses sous la terrasse.
      L.l.push([CYL, pose(B, M(-demi * 0.5, -1.25, 0.9, 0, 0, PI / 2, 0.42, 1.9, 0.42)), CLAIR]);
      L.l.push([CYL, pose(B, M(demi * 0.5, -1.25, 0.9, 0, 0, PI / 2, 0.42, 1.9, 0.42)), 0xe9c98c]);
    }
    // À chaque angle : un bras, une nacelle de spectateurs, un panneau solaire ; une antenne un angle sur deux.
    var rangs = Sc > 4 ? 2 : 3, parRang = Sc > 4 ? 4 : 6, Rn = Sc > 4 ? 1.55 : 2.35, Dn = Rv + (Sc > 4 ? 1.95 : 1.7);
    for (i = 0; i < Sc; i++) {
      var av = PI / 2 + PI / Sc + i * 2 * PI / Sc, ux = Math.cos(av), uz = Math.sin(av);
      var Bn = M(ux * Dn, 0, uz * Dn, 0, Math.atan2(ux, uz), 0);                         // z : vers l'extérieur
      L.f.push([BOITE, pose(Bn, M(0, -0.5, -0.6, 0, 0, 0, 0.9, 0.3, Rn * 2 + 1.2)), SOMBRE]);
      L.f.push([new T3.CylinderGeometry(Rn, Rn - 0.3, 0.3, 10), pose(Bn, M(0, -0.28, 0)), degrade(METAL, SOMBRE, -0.43, -0.13)]);
      L.l.push([new T3.TorusGeometry(Rn - 0.03, 0.06, 5, 20, PI), pose(Bn, M(0, 0.25, 0, PI / 2, 0, 0)), CLAIR]);     // garde-corps, côté extérieur
      for (k = 0; k < 5; k++) { var ag = k / 4 * PI; L.f.push([CYL6, pose(Bn, M(Math.cos(ag) * (Rn - 0.03), 0.06, Math.sin(ag) * (Rn - 0.03), 0, 0, 0, 0.035, 0.4, 0.035)), METAL]); }
      for (k = 0; k < rangs; k++) {
        var zr = -Rn * 0.45 + k * 0.62, yr = -0.13 + k * 0.24, lr = parRang * 0.5 + 0.2;
        if (k) L.f.push([BOITE, pose(Bn, M(0, yr - 0.12, zr + 0.05, 0, 0, 0, lr, 0.24, 0.6)), k & 1 ? MOYEN : METAL]);
        for (var q = 0; q < parRang; q++) {
          if (hash(i * 53 + k * 11 + q * 3) < 0.08) continue;
          var v = new T3.Vector3((q - (parRang - 1) / 2) * 0.5, yr, zr).applyMatrix4(Bn);
          places.push({ x: v.x, y: v.y, z: v.z, cap: Math.atan2(-v.x, -v.z), angle: Math.atan2(v.z, v.x), couleur: 0xffffff, taille: 0.88 + hash(i * 7 + k * 5 + q) * 0.24 });
        }
      }
      lampes.push([ux * (Dn + Rn), 0.36, uz * (Dn + Rn), i & 1 ? 0xffd27a : 0x9fe8ff]);
      L.lum.push([RONDE, pose(Bn, M(0, 0.33, Rn, 0, 0, 0, 0.07)), 0xffffff]);
      // Panneau solaire au bout d'une perche, un peu plus bas que le pont.
      L.f.push([BOITE, pose(Bn, M(0, -0.75, Rn + 1.5, 0, 0, 0, 0.16, 0.16, 3.2)), METAL]);
      panneau(L, pose(Bn, M(0, -0.9, Rn + 5.6, 0.12, 0, 0)));
      if (i & 1) {
        L.f.push([CYL6, pose(Bn, M(1.25, -0.2, Rn + 2.4, 0, 0, 0, 0.05, 1.3, 0.05)), CLAIR]);
        L.l.push([new T3.SphereGeometry(0.62, 12, 6, 0, PI * 2, 0, PI * 0.42), pose(Bn, M(1.25, 0.55, Rn + 2.4, PI + 0.6, 0, 0)), CLAIR]);
        lampes.push(new T3.Vector3(1.25, 0.62, Rn + 2.4).applyMatrix4(Bn).toArray().concat([0xff5a5a]));
      }
    }
    var lisse = maille(A.fusion(L.l), A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0xb9c6ff }));
    var facettes = maille(A.fusion(L.f), A.matiere(0xffffff, { vertexColors: true, flatShading: true, bord: 0.12, teinteBord: 0xb9c6ff }));
    facettes.receiveShadow = true;
    g.add(lisse); g.add(facettes);
    g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    g.add(lueurs(lampes, 3.4));
    // Tuyère du réacteur.
    var tuyere = maille(new T3.ConeGeometry(1.5, 4.2, 16, 1, true), additif(0x7fe3ff, { opacity: 0.5, side: T3.DoubleSide }), 0, -8.2, 0); tuyere.rotation.x = PI;
    g.add(tuyere);
    g.add(lueurs([[0, -6.6, 0, 0x9fe8ff]], 16));
    // Les spectateurs dans leurs nacelles.
    var sp = D.spectateur();
    var foule = A.foule(sp.corps, sp.habit, places, { matCorps: A.matiere(0xffffff, { vertexColors: true, bord: 0.35 }), matHabit: A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }), saut: 0.07, sautFort: 0.3 });
    g.add(foule.groupe);
    return {
      groupe: g, spectateurs: places.length, teindre: foule.teindre, acclamer: foule.acclamer,
      maj: function (t) { foule.maj(t); tuyere.scale.set(1 + 0.06 * Math.sin(t * 23), 1 + 0.12 * Math.sin(t * 17), 1 + 0.06 * Math.sin(t * 23)); },
    };
  };

  // --- Enceinte : murs, portes et hangars, lampes, rideaux d'énergie ----------------------------------
  D.enceinte = function (sp) {
    var g = new T3.Group(), L = { l: [], f: [], lum: [], rid: [], sol: [] }, lampes = [], grandes = [], demi = sp.Rw * Math.tan(PI / sp.Sc), i;
    var rideau = garde('texRideau', function () {
      return A.toile(64, function (c, n) {
        var gr = c.createLinearGradient(0, 0, 0, n);
        gr.addColorStop(0, 'rgba(255,255,255,0.1)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
        c.fillStyle = gr; c.fillRect(0, 0, n, n);
        c.fillStyle = 'rgba(255,255,255,0.35)'; for (var y = 0; y < n; y += 6) c.fillRect(0, y, n, 1.5);
      });
    });
    sp.cotes.forEach(function (a, s) {
      var B = M(a.ox * sp.Rw, 0, a.oz * sp.Rw, 0, Math.atan2(a.ox, a.oz), 0), G2 = sp.G2;      // x : le long du côté, z : vers l'extérieur
      var morceaux = a.porte >= 0 ? [[-demi - 0.2, -G2], [G2, demi + 0.2]] : [[-demi - 0.2, demi + 0.2]];
      morceaux.forEach(function (q) {
        var lg = q[1] - q[0], mi = (q[0] + q[1]) / 2, n = Math.max(1, Math.round(lg / 1.25)), k;
        L.f.push([BOITE, pose(B, M(mi, 0.07, 0.24, 0, 0, 0, lg, 0.14, 0.6)), SOMBRE]);                 // socle
        L.f.push([BOITE, pose(B, M(mi, 0.36, 0.18, 0, 0, 0, lg, 0.5, 0.36)), METAL]);                  // mur
        L.f.push([BOITE, pose(B, M(mi, 0.66, 0.18, 0, 0, 0, lg, 0.1, 0.46)), CLAIR]);                  // couronnement
        L.lum.push([BOITE, pose(B, M(mi, 0.715, 0.18, 0, 0, 0, lg - 0.1, 0.02, 0.12)), CYAN]);         // filet lumineux
        for (k = 0; k < n; k++) {                                                                      // panneaux en creux, côté arène
          var xp = q[0] + (k + 0.5) * lg / n;
          L.f.push([BOITE, pose(B, M(xp, 0.36, 0.005, 0, 0, 0, lg / n - 0.22, 0.3, 0.03)), (k + s) & 1 ? MOYEN : 0x7582ad]);
          L.lum.push([BOITE, pose(B, M(xp, 0.2, -0.012, 0, 0, 0, lg / n - 0.5, 0.025, 0.01)), (k + s) % 3 ? 0x6fd9ff : ORANGE]);
        }
        for (k = 0; k <= n; k++) L.f.push([BOITE, pose(B, M(q[0] + k * lg / n, 0.4, 0.3, 0, 0, 0, 0.12, 0.66, 0.34)), SOMBRE]);   // contreforts, dehors
      });
      if (a.porte < 0) return;
      var t = a.couleur, fonce = mel(t, 0x0a0c24, 0.55), l2 = G2 * 2;
      // Hangar du gardien : plateforme à sa couleur, mur du fond, ailes, arche lumineuse.
      L.f.push([BOITE, pose(B, M(0, -0.09, 1.0, 0, 0, 0, l2 + 0.9, 0.18, 2.0)), NUIT]);
      L.f.push([BOITE, pose(B, M(0, 0.01, 0.98, 0, 0, 0, l2 - 0.1, 0.03, 1.66)), fonce]);
      for (i = -1; i <= 1; i += 2) L.f.push([BOITE, pose(B, M(i * (G2 * 0.5), 0.03, 0.98, 0, 0, 0, 0.08, 0.012, 1.5)), mel(t, 0x0a0c24, 0.25)]);
      L.f.push([BOITE, pose(B, M(0, 0.45, 1.9, 0, 0, 0, l2 + 0.9, 0.9, 0.24)), SOMBRE]);
      L.f.push([BOITE, pose(B, M(0, 0.93, 1.9, 0, 0, 0, l2 + 1.0, 0.1, 0.34)), CLAIR]);
      var np = Math.max(3, Math.round(l2 / 1.3));
      for (i = 0; i < np; i++) L.f.push([BOITE, pose(B, M((i + 0.5 - np / 2) * l2 / np, 0.42, 1.775, 0, 0, 0, l2 / np - 0.2, 0.5, 0.03)), i & 1 ? MOYEN : NUIT]);
      L.lum.push([BOITE, pose(B, M(0, 0.82, 1.77, 0, 0, 0, l2 * 0.72, 0.07, 0.03)), t]);
      L.lum.push([BOITE, pose(B, M(0, 0.2, 1.77, 0, 0, 0, l2 * 0.5, 0.035, 0.03)), mel(t, 0xffffff, 0.5)]);
      for (i = -1; i <= 1; i += 2) {
        L.f.push([BOITE, pose(B, M(i * (G2 + 0.36), 0.32, 1.05, 0, 0, 0, 0.18, 0.64, 1.9)), SOMBRE]);
        L.f.push([BOITE, pose(B, M(i * (G2 + 0.36), 0.67, 1.05, 0, 0, 0, 0.26, 0.07, 1.96)), CLAIR]);
        L.lum.push([BOITE, pose(B, M(i * (G2 + 0.26), 0.4, 1.1, 0, 0, 0, 0.02, 0.06, 1.3)), t]);
        // Poteau de la porte (un obstacle rond dans la simulation) et sa lampe.
        L.l.push([CYL, pose(B, M(i * G2, 0.45, 0, 0, 0, 0, 0.26, 0.9, 0.26)), CLAIR]);
        L.l.push([CYL, pose(B, M(i * G2, 0.08, 0, 0, 0, 0, 0.34, 0.16, 0.34)), SOMBRE]);
        L.l.push([CYL, pose(B, M(i * G2, 0.62, 0, 0, 0, 0, 0.275, 0.07, 0.275)), fonce]);
        L.lum.push([BOULE, pose(B, M(i * G2, 0.96, 0, 0, 0, 0, 0.2)), mel(t, 0xffffff, 0.2)]);
        grandes.push(new T3.Vector3(i * G2, 0.98, 0).applyMatrix4(B).toArray().concat([t]));
      }
      L.lum.push([BOITE, pose(B, M(0, 0.02, 0, 0, 0, 0, l2, 0.03, 0.1)), t]);                              // seuil
      L.rid.push([PLAN, pose(B, M(0, 0.4, 0.03, 0, 0, 0, l2, 0.8, 1)), t]);                                // rideau d'énergie
      L.sol.push([PLAN, pose(B, M(0, 0.012, -1.5, -PI / 2, 0, 0, l2 + 2.4, 4.2, 1)), t]);                  // lueur de la porte sur le pont
    });
    // Bornes lumineuses aux angles.
    for (i = 0; i < sp.Sc; i++) {
      var av = PI / 2 + PI / sp.Sc + i * 2 * PI / sp.Sc, x = Math.cos(av) * (sp.Rv + 0.12), z = Math.sin(av) * (sp.Rv + 0.12);
      L.l.push([CYL, M(x, 0.45, z, 0, 0, 0, 0.3, 0.9, 0.3), MOYEN]);
      L.l.push([CYL, M(x, 0.93, z, 0, 0, 0, 0.36, 0.08, 0.36), CLAIR]);
      L.lum.push([BOULE, M(x, 1.05, z, 0, 0, 0, 0.15), 0xd8f6ff]);
      lampes.push([x, 1.08, z, 0x9fe8ff]);
    }
    var lisse = maille(A.fusion(L.l), A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0xb9c6ff }));
    var facettes = maille(A.fusion(L.f), A.matiere(0xffffff, { vertexColors: true, flatShading: true, bord: 0.1, teinteBord: 0xb9c6ff }));
    lisse.castShadow = facettes.castShadow = A.qualite > 1; lisse.receiveShadow = facettes.receiveShadow = true;
    g.add(lisse); g.add(facettes);
    var lum = maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })); g.add(lum);
    var geos = [lisse.geometry, facettes.geometry, lum.geometry], mats = [lisse.material, facettes.material, lum.material], rid = null;
    if (L.rid.length) {
      rid = maille(A.fusion(L.rid, { uv: true }), additif(0xffffff, { map: rideau, vertexColors: true, opacity: 0.3, side: T3.DoubleSide })); rid.renderOrder = 3;
      var sol = maille(A.fusion(L.sol, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true, opacity: 0.34 })); sol.renderOrder = 1;
      g.add(rid); g.add(sol);
      geos.push(rid.geometry, sol.geometry); mats.push(rid.material, sol.material);
    }
    var p1 = lueurs(lampes, 2.3), p2 = lueurs(grandes, 3.2);
    g.add(p1); g.add(p2); geos.push(p1.geometry, p2.geometry); mats.push(p1.material, p2.material);
    return {
      groupe: g,
      maj: function (t) { if (rid) rid.material.opacity = 0.26 + 0.07 * Math.sin(t * 3.1); },
      liberer: function () { geos.forEach(function (x) { x.dispose(); }); mats.forEach(function (x) { x.dispose(); }); },
    };
  };

  // --- Obstacles de l'arène ---------------------------------------------------------------------------
  D.asteroide = function (n) {
    var geo = garde('aste' + (n % 3), function () { return roche(11 + (n % 3) * 7, 2, n % 3 === 1 ? 0xb49b86 : 0xa8a2ae, n % 3 === 1 ? 0x57463c : 0x4d4a5c, 5); });
    var m = maille(geo, matRoche()); m.castShadow = true;
    return m;
  };
  D.caillou = function (n) {
    var m = maille(garde('caillou', function () { return roche(5, 0, 0xa8a2ae, 0x4d4a5c, 0); }), matRoche());
    m.castShadow = true;
    return m;
  };
  // Petit astre au milieu de l'arène : boule à bandes sur son socle, anneau pour les plus gros.
  D.astre = function (r, sorte) {
    var g = new T3.Group();
    var tex = garde('astre' + sorte, function () { return bandes(sorte ? [0x1f9f95, 0x59e0cf, 0xb8fff0, 0x2fbfae, 0x157a80] : [0xd96a2c, 0xffa55c, 0xffd9a0, 0xf08238, 0xb84e1f, 0xffc27e], 17 + sorte * 5, 128); });
    var corps = maille(SPHERE, A.matiere(0xffffff, { map: tex, bord: 0.7, teinteBord: sorte ? 0xc8fff5 : 0xffe9c4, emissive: sorte ? 0x06302c : 0x3a1803 }));
    corps.scale.setScalar(r * 0.98); corps.castShadow = true; g.add(corps);
    if (r > 1.1) {
      var an = maille(garde('geoAnneau', function () { return new T3.RingGeometry(1.25, 1.8, 48); }), garde('matAnneau', function () {
        return new T3.MeshBasicMaterial({ map: anneaux(0xffe3b0, 9), transparent: true, opacity: 0.9, depthWrite: false, side: T3.DoubleSide });
      }));
      an.scale.setScalar(r); an.rotation.x = -PI / 2 + 0.35; g.add(an);
    }
    var socle = maille(garde('geoSocle', function () {
      return A.fusion([[CYL, M(0, 0.06, 0, 0, 0, 0, 1, 0.12, 1), SOMBRE], [CYL, M(0, 0.16, 0, 0, 0, 0, 0.78, 0.1, 0.78), METAL], [new T3.TorusGeometry(0.62, 0.07, 6, 20), M(0, 0.22, 0, PI / 2, 0, 0), CLAIR]]);
    }), garde('matMetal', function () { return A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0xb9c6ff }); }));
    socle.scale.set(r * 0.62, 1, r * 0.62); socle.position.y = -r * 0.75; socle.receiveShadow = true; g.add(socle);
    var rayon = maille(garde('geoRayon', function () { return new T3.CylinderGeometry(0.5, 0.36, 1, 16, 1, true); }), additif(sorte ? 0x59e0cf : 0xffb05c, { opacity: 0.22, side: T3.DoubleSide }));
    rayon.scale.set(r, r * 0.5, r); rayon.position.y = -r * 0.5; g.add(rayon);
    return { g: g, corps: corps };
  };
  D.pilier = function (r) {
    var g = new T3.Group();
    var geo = garde('pilier', function () {
      return A.fusion([
        [CYL, M(0, 0.07, 0, 0, 0, 0, 1.28, 0.14, 1.28), SOMBRE], [CYL, M(0, 0.2, 0, 0, 0, 0, 1.12, 0.12, 1.12), METAL],
        [CYL, M(0, 0.62, 0, 0, 0, 0, 0.94, 0.76, 0.94), CLAIR], [CYL, M(0, 0.45, 0, 0, 0, 0, 1.0, 0.06, 1.0), ORANGE],
        [CYL, M(0, 0.8, 0, 0, 0, 0, 1.0, 0.06, 1.0), MOYEN], [CYL, M(0, 1.04, 0, 0, 0, 0, 1.08, 0.1, 1.08), METAL],
      ]);
    });
    var fut = maille(geo, garde('matMetal', function () { return A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0xb9c6ff }); }));
    fut.scale.set(r, 1, r); fut.castShadow = true; fut.receiveShadow = true; g.add(fut);
    var lampe = maille(BOULE, garde('matLampe', function () { return new T3.MeshBasicMaterial({ color: 0xbff4ff }); }), 0, 1.1, 0); lampe.scale.set(r * 0.72, r * 0.42, r * 0.72); g.add(lampe);
    return g;
  };
  // Portail : anneau à segments, tourbillon, colonne de lumière.
  function tourbillon() {
    return garde('texTourbillon', function () {
      return A.toile(128, function (c, n) {
        var m = n / 2, gr = c.createRadialGradient(m, m, 3, m, m, m);
        gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = gr; c.fillRect(0, 0, n, n);
        c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineCap = 'round';
        for (var b = 0; b < 4; b++) {
          c.beginPath();
          for (var i = 0; i <= 44; i++) { var r = 5 + i * 1.3, a = b * PI / 2 + i * 0.15; c[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); }
          c.lineWidth = 4; c.stroke();
        }
      });
    });
  }
  D.portail = function (rp, couleur) {
    var g = new T3.Group();
    var geo = garde('portail', function () {
      var l = [[new T3.TorusGeometry(1, 0.13, 8, 36), M(0, 0.06, 0, PI / 2, 0, 0), 0xffffff]];
      for (var i = 0; i < 8; i++) { var a = i * PI / 4; l.push([BOITE, M(Math.cos(a) * 1.02, 0.08, Math.sin(a) * 1.02, 0, -a, 0, 0.3, 0.22, 0.34), 0x9aa0b8]); }
      return A.fusion(l);
    });
    var anneau = maille(geo, new T3.MeshLambertMaterial({ color: couleur, emissive: couleur, emissiveIntensity: 0.55, vertexColors: true }));
    anneau.scale.setScalar(rp); g.add(anneau);
    var tour = maille(garde('geoDisque', function () { return new T3.CircleGeometry(1, 32); }), additif(couleur, { map: tourbillon(), opacity: 0.9 }), 0, 0.05, 0);
    tour.rotation.x = -PI / 2; tour.scale.setScalar(rp * 0.96); g.add(tour);
    var colonne = maille(garde('geoColonne', function () { return new T3.CylinderGeometry(0.9, 0.9, 1, 20, 1, true); }), additif(couleur, { map: garde('texColonne', function () {
      return A.toile(32, function (c, n) { var gr = c.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.9)'); c.fillStyle = gr; c.fillRect(0, 0, n, n); });
    }), opacity: 0.3, side: T3.DoubleSide }), 0, 0.6, 0);
    colonne.scale.set(rp, 1.2, rp); g.add(colonne);
    return { g: g, tour: tour, colonne: colonne };
  };

  // --- Petit robot gardien -----------------------------------------------------------------------------
  var formes = null;
  function fabriquer() {
    var blanc = 0xffffff, gris = 0xc3cbdd, fonce = 0x7f8aa8, visiere = 0x141c3c;
    var corps = A.fusion([
      [SPHERE, M(0, 0, 0, 0, 0, 0, 0.34, 0.315, 0.34), function (x, y) { return y < -0.12 ? gris : blanc; }],
      [new T3.SphereGeometry(0.31, 18, 10, PI * 0.12, PI * 0.76, PI * 0.27, PI * 0.36), M(0, 0.03, 0.045), visiere],
      [CYL, M(-0.335, 0.0, 0, 0, 0, PI / 2, 0.095, 0.07, 0.095), gris], [CYL, M(0.335, 0.0, 0, 0, 0, PI / 2, 0.095, 0.07, 0.095), gris],
      [CYL, M(0, -0.31, 0, 0, 0, 0, 0.2, 0.1, 0.2), fonce], [CONE, M(0, -0.4, 0, 0, 0, 0, 0.14, 0.14, 0.14), 0x5d6788],
      // Sac à réaction dans le dos (c'est lui que voit le joueur, derrière son robot).
      [BOITE, M(0, -0.02, -0.3, 0, 0, 0, 0.3, 0.27, 0.16), gris], [BOITE, M(0, 0.0, -0.385, 0, 0, 0, 0.22, 0.17, 0.03), fonce],
      [CYL, M(-0.09, -0.19, -0.31, 0, 0, 0, 0.045, 0.1, 0.045), fonce], [CYL, M(0.09, -0.19, -0.31, 0, 0, 0, 0.045, 0.1, 0.045), fonce],
      // Bras tendus vers le bouclier, mains rondes.
      [CYL, M(-0.33, -0.1, 0.2, PI / 2 - 0.15, 0, 0.12, 0.04, 0.22, 0.04), fonce], [CYL, M(0.33, -0.1, 0.2, PI / 2 - 0.15, 0, -0.12, 0.04, 0.22, 0.04), fonce],
      [BOULE, M(-0.36, -0.09, 0.32, 0, 0, 0, 0.08), blanc], [BOULE, M(0.36, -0.09, 0.32, 0, 0, 0, 0.08), blanc],
      // Reflet de la visière.
      [RONDE, M(-0.13, 0.13, 0.285, 0, 0, 0.6, 0.06, 0.02, 0.012), 0xdfe9ff],
    ]);
    var equipe = A.fusion([
      [new T3.TorusGeometry(0.335, 0.055, 8, 26), M(0, -0.1, 0, PI / 2, 0, 0), blanc],
      [CYL, M(-0.385, 0, 0, 0, 0, PI / 2, 0.065, 0.035, 0.065), blanc], [CYL, M(0.385, 0, 0, 0, 0, PI / 2, 0.065, 0.035, 0.065), blanc],
      [BOITE, M(0, 0.0, -0.403, 0, 0, 0, 0.15, 0.1, 0.012), blanc],
      [new T3.TorusGeometry(0.318, 0.04, 6, 18, PI * 0.72), M(0, 0.0, 0, 0, PI / 2, 0.14 * PI), blanc],
    ]);
    var yeux = A.fusion([[BOULE, M(-0.105, 0, 0, 0, 0, 0, 0.052, 0.07, 0.03), blanc], [BOULE, M(0.105, 0, 0, 0, 0, 0, 0.052, 0.07, 0.03), blanc]]);
    var coiffes = [
      A.fusion([[CYL6, M(0, 0.4, 0, 0, 0, 0, 0.018, 0.22, 0.018), 0x99a2bb], [BOULE, M(0, 0.53, 0, 0, 0, 0, 0.065), blanc]]),
      A.fusion([[CONE, M(-0.2, 0.33, 0, 0, 0, 0.5, 0.085, 0.2, 0.085), blanc], [CONE, M(0.2, 0.33, 0, 0, 0, -0.5, 0.085, 0.2, 0.085), blanc]]),
      A.fusion([[CYL6, M(0, 0.36, 0, 0, 0, 0, 0.022, 0.12, 0.022), 0x99a2bb]]),
      A.fusion([[BOULE, M(0, 0.32, -0.13, 0, 0, 0, 0.04, 0.07, 0.07), blanc], [BOULE, M(0, 0.35, 0, 0, 0, 0, 0.04, 0.09, 0.08), blanc], [BOULE, M(0, 0.32, 0.13, 0, 0, 0, 0.04, 0.07, 0.07), blanc]]),
    ];
    var helice = A.fusion([[BOITE, M(0, 0, 0, 0, 0, 0, 0.44, 0.016, 0.065), blanc], [BOITE, M(0, 0, 0, 0, PI / 2, 0, 0.44, 0.016, 0.065), blanc]]);
    // Bouclier : la lame (large de 1, étirée à la largeur de la simulation), ses deux liserés, un émetteur.
    var lame = new T3.BoxGeometry(1, 0.36, 0.42);
    var liseres = A.fusion([[BOITE, M(0, 0.185, 0, 0, 0, 0, 0.97, 0.03, 0.1), blanc], [BOITE, M(0, 0, 0.212, 0, 0, 0, 0.97, 0.07, 0.02), blanc], [BOITE, M(0, 0, -0.212, 0, 0, 0, 0.97, 0.07, 0.02), blanc]]);
    var emetteur = A.fusion([
      [CYL, M(0, 0, 0, 0, 0, 0, 0.12, 0.56, 0.12), 0xdfe6f5], [CYL, M(0, 0.26, 0, 0, 0, 0, 0.15, 0.08, 0.15), 0x66739f], [CYL, M(0, -0.26, 0, 0, 0, 0, 0.15, 0.08, 0.15), 0x66739f],
      [CYL, M(0, -0.42, 0, 0, 0, 0, 0.05, 0.26, 0.05), 0x66739f],
    ]);
    var texLame = A.toile(128, function (c, n) {
      var gr = c.createLinearGradient(0, 0, 0, n);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#d6d6d6'); gr.addColorStop(0.5, '#b4b4b4'); gr.addColorStop(0.75, '#d6d6d6'); gr.addColorStop(1, '#ffffff');
      c.fillStyle = gr; c.fillRect(0, 0, n, n);
      c.strokeStyle = 'rgba(255,255,255,0.75)'; c.lineWidth = 3;
      for (var x = -n; x < n * 2; x += 16) { c.beginPath(); c.moveTo(x, n * 0.18); c.lineTo(x + n * 0.32, n * 0.5); c.lineTo(x, n * 0.82); c.stroke(); }
    });
    var texSol = A.toile(64, function (c, n) {
      var gr = c.createLinearGradient(0, 0, 0, n);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.72, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, n, n);
      var gx = c.createLinearGradient(0, 0, n, 0);
      gx.addColorStop(0, 'rgba(0,0,0,1)'); gx.addColorStop(0.12, 'rgba(0,0,0,0)'); gx.addColorStop(0.88, 'rgba(0,0,0,0)'); gx.addColorStop(1, 'rgba(0,0,0,1)');
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = gx; c.fillRect(0, 0, n, n);
    });
    return { corps: corps, equipe: equipe, yeux: yeux, coiffes: coiffes, helice: helice, lame: lame, liseres: liseres, emetteur: emetteur, texLame: texLame, texSol: texSol,
      matMetal: A.matiere(0xffffff, { vertexColors: true, bord: 0.3, teinteBord: 0xb9c6ff }) };
  }
  D.robot = function () {
    if (!formes) formes = fabriquer();
    var f = formes, g = new T3.Group(), corps = new T3.Group(); g.add(corps);
    var mat = A.matiere(0xffffff, { vertexColors: true, bord: 0.45, teinteBord: 0xcfe0ff });
    var equipe = A.matiere(0x3d8bff, { bord: 0.35 });
    var oeil = new T3.MeshBasicMaterial({ color: 0x8ff6ff });
    function ajoute(parent, geo, m, ombre) { var x = new T3.Mesh(geo, m); x.castShadow = !!ombre; parent.add(x); return x; }
    ajoute(corps, f.corps, mat, true); ajoute(corps, f.equipe, equipe, false);
    var yeux = ajoute(corps, f.yeux, oeil, false); yeux.position.set(0, 0.06, 0.318);
    var coiffes = f.coiffes.map(function (geo) { return ajoute(corps, geo, equipe, false); });
    var helice = ajoute(corps, f.helice, equipe, false); helice.position.y = 0.43;
    var flamme = maille(CONE, additif(0xffb347, { opacity: 0.9 }), 0, -0.6, 0); flamme.scale.set(0.09, 0.34, 0.09); flamme.rotation.x = PI; corps.add(flamme);
    var feu = maille(PLAN, additif(0xffa23a, { map: A.halo(), opacity: 0.7 }), 0, 0.2, 0); feu.rotation.x = -PI / 2; feu.scale.setScalar(0.9); g.add(feu);
    // Bouclier d'énergie, devant le robot.
    var bouclier = new T3.Group();
    var lame = ajoute(bouclier, f.lame, new T3.MeshBasicMaterial({ color: 0x3d8bff, map: f.texLame, transparent: true, opacity: 0.92, depthWrite: false }), false);
    var lisere = ajoute(bouclier, f.liseres, new T3.MeshBasicMaterial({ color: 0xffffff }), false);
    var halo = ajoute(bouclier, BOITE, additif(0x3d8bff, { opacity: 0 }), false); halo.scale.set(1.08, 0.9, 0.8);
    var solB = ajoute(bouclier, PLAN, additif(0x3d8bff, { map: f.texSol, opacity: 0.5 }), false); solB.rotation.x = -PI / 2; solB.position.set(0, -0.52, 0.34);
    var emG = ajoute(bouclier, f.emetteur, f.matMetal, true), emD = ajoute(bouclier, f.emetteur, f.matMetal, true);
    var ombre = maille(new T3.CircleGeometry(0.44, 18), new T3.MeshBasicMaterial({ color: 0x05081a, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0.02, 0); ombre.rotation.x = -PI / 2;
    var anneau = maille(new T3.RingGeometry(0.54, 0.66, 28), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }), 0, 0.03, 0); anneau.rotation.x = -PI / 2;
    g.add(ombre); g.add(anneau); g.add(bouclier);
    corps.scale.setScalar(1.42);
    g.visible = false;
    var large = 0;
    return { g: g, corps: corps, mat: mat, equipe: equipe, oeil: oeil, yeux: yeux, coiffes: coiffes, helice: helice, flamme: flamme, feu: feu,
      bouclier: bouclier, lame: lame, lisere: lisere, halo: halo, solB: solB, anneau: anneau, ombre: ombre, tenue: -1, pp: 0, choc: -9, px: 0, pz: 0, hp: [],
      // Largeur du bouclier (celle de la simulation) : la lame s'étire, les émetteurs restent ronds.
      largeur: function (W) {
        if (W === large) return;
        large = W;
        lame.scale.x = W; lisere.scale.x = W; halo.scale.x = W * 1.08; solB.scale.set(W * 1.12, 1.5, 1);
        emG.position.set(-W / 2 - 0.08, 0, 0); emD.position.set(W / 2 + 0.08, 0, 0);
      } };
  };
})();
