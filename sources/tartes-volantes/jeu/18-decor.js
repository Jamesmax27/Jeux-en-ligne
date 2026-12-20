/*
 * 18-decor (Tartes Volantes) : les formes de la scène (F.decor), dessinées avec l'atelier commun.
 * - cuisine(e) : le carrelage de la manche, le comptoir qui borde la cuisine (placards, plan de travail) et les
 *   meubles de la carte (îlots, tables, jarres, fourneaux, éviers, chariots, caisses, sacs, fours, gâteaux) ;
 * - salle(H) : autour du comptoir, le parquet, les gradins des commis qui encouragent (aux couleurs des
 *   équipes), le mur bas aux étagères et casseroles pendues, les guirlandes, le jardin et le ciel ;
 * - marmiton() : le petit cuisinier rond d'un joueur (veste blanche, tablier et foulard de son équipe, tour de
 *   toques sur la tête, poêle dans la main droite) ;
 * - machine(sorte) : les machines à pâtisserie posées sur le comptoir (bras-cuillère à tartes, tourniquet à
 *   tomates, canon à petits pois), avec leur lampe d'alerte ;
 * - tarte(), tomate(), pois(), tache() : les projectiles et les éclaboussures au sol.
 * Tout est de l'habillage : la simulation ne connaît rien de ce fichier.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI, hash = F.hash;
  var D = F.decor = {};
  var M = A.matrice, mel = A.melange, K = 1 / 1000;
  var SPHERE = new T3.SphereGeometry(1, 20, 14), BOULE = new T3.SphereGeometry(1, 10, 7), RONDE = new T3.SphereGeometry(1, 8, 5), MIETTE = new T3.SphereGeometry(1, 5, 3);
  var BOITE = new T3.BoxGeometry(1, 1, 1), CYL = new T3.CylinderGeometry(1, 1, 1, 18), CYL8 = new T3.CylinderGeometry(1, 1, 1, 8);
  var CONE = new T3.ConeGeometry(1, 1, 10), TORE = new T3.TorusGeometry(1, 0.22, 8, 20);
  var DEMI = new T3.SphereGeometry(1, 18, 8, 0, PI * 2, 0, PI / 2);
  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function pose(B, m) { return B.clone().multiply(m); }
  D.COMPTOIR = 1.5;          // profondeur du comptoir qui borde la cuisine (m)
  D.PLAN = 0.98;             // hauteur du plan de travail du comptoir

  // --- Couleurs des huit cuisines ----------------------------------------------------------------------
  // sol : deux carreaux et le joint ; placard : façades du comptoir ; plan : plan de travail ; mur : murs de la
  // salle ; vif : détails (guirlandes, boutons).
  var PALETTES = [
    { sol: ['#fff3dc', '#f7c2ac', '#ead8c2'], placard: 0x8fd6c0, plan: 0xeec795, mur: 0xffe2bd, vif: 0xff8f6b },
    { sol: ['#ffffff', '#bfe2f6', '#d6e4ee'], placard: 0xff9f8a, plan: 0xf4f1ec, mur: 0xdaf1ff, vif: 0x4fa6e8 },
    { sol: ['#fff3a6', '#ffffff', '#ebe0b4'], placard: 0x7fb6f0, plan: 0xd9a46a, mur: 0xfff4c8, vif: 0xff6f91 },
    { sol: ['#d6f2bb', '#ffffff', '#c9dcb8'], placard: 0xf7a8c8, plan: 0xf0d9b0, mur: 0xe9f8da, vif: 0x46c27a },
    { sol: ['#f2e4c8', '#ffffff', '#ddd0b4'], placard: 0xb9a6f0, plan: 0xe2c39a, mur: 0xf7eddb, vif: 0x9b7be6 },
    { sol: ['#ffd3b3', '#fff6ea', '#ecc6aa'], placard: 0x6cc7c2, plan: 0xe7b98a, mur: 0xffe7d3, vif: 0xff9d3c },
    { sol: ['#e8daff', '#ffffff', '#d8cdec'], placard: 0xffd166, plan: 0xf2efe8, mur: 0xf0e7ff, vif: 0xb06bff },
    { sol: ['#ffb7b0', '#ffffff', '#ecc9c4'], placard: 0xfff0c8, plan: 0xdcae78, mur: 0xffe9e2, vif: 0xff5a5f },
  ];
  D.PALETTES = PALETTES;
  var FANIONS = [0xff5a5f, 0xffc145, 0x4cd07d, 0x3d8bff, 0xb06bff, 0xff8fc7, 0x2fd3c4, 0xff9233];
  var BOIS = 0xc98f5a, BOIS_C = 0xe2b27c, METAL = 0xc9d3de, OR = 0xf2c14e, CREME = 0xfffaf0, FRAISE = 0xff6f8a, CHOCO = 0x8a5a3c;

  // --- Carrelage ----------------------------------------------------------------------------------------
  // Deux carreaux sur deux par image, joints clairs, petit reflet sur chaque carreau.
  function carrelage(p) {
    return A.toile(256, function (c, n) {
      var h = n / 2;
      for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
        c.fillStyle = p.sol[(i + j) % 2]; c.fillRect(i * h, j * h, h, h);
        var g = c.createLinearGradient(i * h, j * h, i * h + h, j * h + h);
        g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.04)');
        c.fillStyle = g; c.fillRect(i * h, j * h, h, h);
      }
      c.strokeStyle = p.sol[2]; c.lineWidth = 5;
      c.strokeRect(0, 0, n, n); c.beginPath(); c.moveTo(h, 0); c.lineTo(h, n); c.moveTo(0, h); c.lineTo(n, h); c.stroke();
    }, { repete: [1, 1] });
  }
  // Parquet de la salle : lames claires.
  function parquet() {
    return A.toile(256, function (c, n) {
      var l = n / 8;
      for (var i = 0; i < 8; i++) {
        c.fillStyle = ['#e9c08f', '#e2b47f', '#edc797', '#dcae7a'][i % 4]; c.fillRect(0, i * l, n, l);
        c.fillStyle = 'rgba(120,70,30,0.25)'; c.fillRect(0, i * l, n, 2);
        var x = hash(i * 7 + 3) * n; c.fillRect(x, i * l, 2, l);
      }
    }, { repete: [1, 1] });
  }

  // --- Meubles de la cuisine --------------------------------------------------------------------------
  // Chaque meuble est décrit dans son repère : centre au sol, devant vers +z, largeur l (x), profondeur p (z).
  // Il ajoute ses formes aux listes L.l (lisses) et L.f (à facettes), posées par la matrice B.
  function ajoute(L, B, geo, m, teinte, facettes) { (facettes ? L.f : L.l).push([geo, pose(B, m), teinte]); }
  function placardBoite(L, B, l, p, h, P) {
    ajoute(L, B, BOITE, M(0, 0.05, 0, 0, 0, 0, l - 0.06, 0.1, p - 0.06), 0x7d5a44, true);
    ajoute(L, B, BOITE, M(0, 0.1 + (h - 0.16) / 2, 0, 0, 0, 0, l, h - 0.16, p), P.placard, true);
    ajoute(L, B, BOITE, M(0, h - 0.04, 0, 0, 0, 0, l + 0.08, 0.08, p + 0.08), P.plan, true);
  }
  function portes(L, B, l, p, h, P, deux) {
    var n = Math.max(1, Math.round(l / 0.85)), w = l / n, clair = mel(P.placard, 0xffffff, 0.35);
    for (var s = 0; s < (deux ? 2 : 1); s++) {
      var z = s ? -p / 2 - 0.012 : p / 2 + 0.012;
      for (var i = 0; i < n; i++) {
        var x = -l / 2 + w * (i + 0.5);
        ajoute(L, B, BOITE, M(x, 0.13 + (h - 0.3) / 2, z, 0, 0, 0, w - 0.08, h - 0.36, 0.025), clair, true);
        ajoute(L, B, BOULE, M(x + (i % 2 ? -1 : 1) * (w / 2 - 0.12), h - 0.32, z * 1.02, 0, 0, 0, 0.035), OR);
      }
    }
  }
  function fruit(L, B, x, y, z, r, couleur) {
    ajoute(L, B, BOULE, M(x, y + r * 0.9, z, 0, 0, 0, r), couleur);
    ajoute(L, B, CYL8, M(x, y + r * 1.85, z, 0.2, 0, 0.2, 0.012, r * 0.35, 0.012), 0x6b4a2e);
  }
  function petitGateau(L, B, x, y, z, s, glacage) {
    ajoute(L, B, new T3.CylinderGeometry(0.75, 0.55, 1, 12), M(x, y + 0.06 * s, z, 0, 0, 0, 0.12 * s, 0.12 * s, 0.12 * s), function (px, py, pz) { return Math.floor(Math.atan2(pz - z, px - x) * 4) % 2 ? 0xf6a6c0 : 0xffffff; });
    ajoute(L, B, BOULE, M(x, y + 0.14 * s, z, 0, 0, 0, 0.1 * s, 0.075 * s, 0.1 * s), glacage);
    ajoute(L, B, BOULE, M(x, y + 0.23 * s, z, 0, 0, 0, 0.032 * s), 0xe8283c);
  }
  var MEUBLES = {
    // Îlot de cuisine : placards des deux côtés, planche à découper, carottes, miche, saladier.
    comptoir: function (L, B, l, p, P, h0) {
      var h = 1.05; placardBoite(L, B, l, p, h, P); portes(L, B, l, p, h, P, true);
      ajoute(L, B, BOITE, M(-l * 0.22, h + 0.025, 0, 0, 0.2, 0, 0.55, 0.05, 0.35), BOIS_C, true);
      for (var i = 0; i < 3; i++) ajoute(L, B, CONE, M(-l * 0.22 - 0.12 + i * 0.12, h + 0.08, 0.02, PI / 2, 0.3 * i, 0, 0.035, 0.28, 0.035), 0xff8a2a);
      ajoute(L, B, BOULE, M(l * 0.18, h + 0.1, -p * 0.1, 0, h0 * 6, 0, 0.22, 0.12, 0.14), 0xd99a52);
      ajoute(L, B, DEMI, M(l * 0.36, h + 0.13, p * 0.05, PI, 0, 0, 0.2, 0.15, 0.2), 0x7fc8f0);
      fruit(L, B, l * 0.33, h + 0.04, 0.02, 0.07, 0xff4f4f); fruit(L, B, l * 0.4, h + 0.04, 0.08, 0.07, 0xffc23d);
    },
    // Table ronde : nappe à carreaux, gâteaux et théière.
    table: function (L, B, r, P, h0) {
      var h = 1.0, c = P.vif;
      ajoute(L, B, new T3.CylinderGeometry(1, 1.07, 1, 28, 2), M(0, h / 2, 0, 0, 0, 0, r, h, r), function (px, py, pz) {
        var a = Math.atan2(pz, px), q = (Math.floor(a * 6) + Math.floor(py * 7)) % 2;
        return q ? 0xffffff : mel(c, 0xffffff, 0.15);
      });
      ajoute(L, B, CYL, M(0, h + 0.01, 0, 0, 0, 0, r * 1.02, 0.02, r * 1.02), 0xffffff);
      petitGateau(L, B, r * 0.4, h, r * 0.1, 1.1, 0xffffff); petitGateau(L, B, -r * 0.3, h, r * 0.35, 1, 0xffd7e6);
      ajoute(L, B, SPHERE, M(-r * 0.15, h + 0.16, -r * 0.35, 0, 0, 0, 0.17, 0.15, 0.17), 0x8fd6c0);
      ajoute(L, B, CONE, M(-r * 0.15 + 0.2, h + 0.2, -r * 0.35, 0, 0, -1.0, 0.04, 0.2, 0.04), 0x8fd6c0);
      ajoute(L, B, BOULE, M(-r * 0.15, h + 0.33, -r * 0.35, 0, 0, 0, 0.05), OR);
    },
    // Îlot rond : tiroirs, plateau de marbre, grand saladier de pâte et fouet.
    ilot: function (L, B, r, P, h0) {
      var h = 1.05;
      ajoute(L, B, CYL, M(0, 0.05, 0, 0, 0, 0, r * 0.92, 0.1, r * 0.92), 0x7d5a44);
      ajoute(L, B, CYL, M(0, 0.1 + (h - 0.16) / 2, 0, 0, 0, 0, r * 0.97, h - 0.16, r * 0.97), function (px, py, pz) { return Math.floor(Math.atan2(pz, px) * 8 / PI + 16) % 2 ? P.placard : mel(P.placard, 0xffffff, 0.3); });
      ajoute(L, B, CYL, M(0, h - 0.04, 0, 0, 0, 0, r * 1.04, 0.08, r * 1.04), P.plan);
      ajoute(L, B, DEMI, M(0, h + 0.3, 0, PI, 0, 0, r * 0.42, 0.3, r * 0.42), 0xf6f2e8);
      ajoute(L, B, CYL, M(0, h + 0.27, 0, 0, 0, 0, r * 0.38, 0.03, r * 0.38), 0xffe3a0);
      ajoute(L, B, CYL8, M(r * 0.1, h + 0.5, 0, 0, 0, 0.5, 0.025, 0.5, 0.025), METAL);
      for (var i = 0; i < 3; i++) ajoute(L, B, new T3.TorusGeometry(0.08, 0.008, 4, 14), M(r * 0.05 - 0.04, h + 0.33, 0, 0, i * PI / 3, 0.5, 1, 1.5, 1), METAL);
      fruit(L, B, -r * 0.55, h, r * 0.35, 0.08, 0xff4f4f); fruit(L, B, -r * 0.42, h, r * 0.55, 0.08, 0xffc23d);
    },
    // Jarre de confiture géante : étiquette sans écriture, couvercle en tissu à carreaux et ficelle.
    jarre: function (L, B, r, P, h0) {
      var h = 1.35, conf = [0xff5d7a, 0xffa23a, 0x9b5de5, 0xff7f50][Math.floor(h0 * 4) % 4];
      ajoute(L, B, CYL, M(0, h * 0.46, 0, 0, 0, 0, r * 0.95, h * 0.92, r * 0.95), function (px, py) { return py > h * 0.3 && py < h * 0.58 ? 0xfff6e0 : mel(conf, 0xffffff, py > h * 0.75 ? 0.35 : 0.08); });
      ajoute(L, B, SPHERE, M(0, h * 0.92, 0, 0, 0, 0, r * 0.95, h * 0.07, r * 0.95), mel(conf, 0xffffff, 0.3));
      ajoute(L, B, new T3.CylinderGeometry(1, 1.15, 1, 16), M(0, h + 0.02, 0, 0, 0, 0, r * 1.05, 0.12, r * 1.05), function (px, py, pz) { return (Math.floor((px + 9) * 9) + Math.floor((pz + 9) * 9)) % 2 ? 0xffffff : 0xff5a5f; });
      ajoute(L, B, new T3.TorusGeometry(1, 0.03, 6, 24), M(0, h - 0.05, 0, PI / 2, 0, 0, r * 0.98, r * 0.98, 1), 0xd9a46a);
      ajoute(L, B, SPHERE, M(-r * 0.4, h * 0.65, r * 0.75, 0, 0, 0, r * 0.12, h * 0.12, 0.04), 0xffffff);
    },
    // Fourneau : plaques et casseroles dessus, porte du four à hublot, boutons.
    fourneau: function (L, B, l, p, P, h0) {
      var h = 1.08;
      ajoute(L, B, BOITE, M(0, 0.05, 0, 0, 0, 0, l - 0.06, 0.1, p - 0.06), 0x5a4a44, true);
      ajoute(L, B, BOITE, M(0, 0.1 + (h - 0.16) / 2, 0, 0, 0, 0, l, h - 0.16, p), 0xfff1d6, true);
      ajoute(L, B, BOITE, M(0, h - 0.04, 0, 0, 0, 0, l + 0.06, 0.08, p + 0.06), 0x55606e, true);
      var n = l > 1.2 ? 2 : 1;
      for (var i = 0; i < n; i++) for (var j = 0; j < 2; j++) {
        var x = (n === 2 ? (i ? 0.25 : -0.25) * l : 0) + (j ? 0.2 : -0.2) * Math.min(l, 0.9), z = (j ? 0.15 : -0.15) * p;
        ajoute(L, B, new T3.TorusGeometry(0.13, 0.025, 6, 18), M(x, h + 0.01, z, PI / 2, 0, 0), 0x2f3440);
        if ((i + j) % 2 === 0) {
          var cc = [0xe0965a, 0x7fb6f0, 0xff7f7f][(i + Math.floor(h0 * 3)) % 3];
          ajoute(L, B, CYL, M(x, h + 0.14, z, 0, 0, 0, 0.17, 0.26, 0.17), cc);
          ajoute(L, B, DEMI, M(x, h + 0.27, z, 0, 0, 0, 0.17, 0.05, 0.17), mel(cc, 0xffffff, 0.3));
          ajoute(L, B, BOULE, M(x, h + 0.33, z, 0, 0, 0, 0.035), 0x2f3440);
        } else ajoute(L, B, BOULE, M(x, h + 0.1, z, 0, 0, 0, 0.12, 0.08, 0.12), 0xffd166);
      }
      for (var s = 0; s < 2; s++) {
        var zf = s ? -p / 2 - 0.02 : p / 2 + 0.02;
        ajoute(L, B, BOITE, M(0, h * 0.42, zf, 0, 0, 0, l * 0.7, h * 0.5, 0.03), 0xffe2b0, true);
        ajoute(L, B, CYL, M(0, h * 0.42, zf * 1.02, PI / 2, 0, 0, 0.17, 0.02, 0.17), 0xffa040);
        ajoute(L, B, CYL8, M(0, h * 0.72, zf * 1.04, 0, 0, PI / 2, 0.025, l * 0.5, 0.025), METAL);
        for (var k = 0; k < 4; k++) ajoute(L, B, BOULE, M(-l * 0.33 + k * l * 0.22, h * 0.85, zf * 1.05, 0, 0, 0, 0.045), 0xff5a5f);
      }
    },
    // Évier : bac, robinet, mousse et assiettes.
    evier: function (L, B, l, p, P, h0) {
      var h = 1.05; placardBoite(L, B, l, p, h, P); portes(L, B, l, p, h, P, true);
      var bl = Math.min(l, p) * 0.7, bp = Math.max(l, p) * 0.45, lx = l >= p ? bp : bl, pz = l >= p ? bl : bp;
      ajoute(L, B, BOITE, M(0, h + 0.005, 0, 0, 0, 0, lx, 0.02, pz), 0x5a7fa0, true);
      for (var i = 0; i < 9; i++) ajoute(L, B, BOULE, M((hash(i * 3 + h0 * 99) - 0.5) * lx * 0.8, h + 0.04 + hash(i * 5) * 0.06, (hash(i * 7 + 1) - 0.5) * pz * 0.8, 0, 0, 0, 0.05 + hash(i) * 0.05), 0xffffff);
      ajoute(L, B, CYL8, M(0, h + 0.18, -pz / 2 - 0.08, 0, 0, 0, 0.03, 0.36, 0.03), METAL);
      ajoute(L, B, new T3.TorusGeometry(0.1, 0.03, 6, 12, PI), M(0, h + 0.36, -pz / 2 + 0.02, 0, PI / 2, 0), METAL);
      for (var j = 0; j < 4; j++) ajoute(L, B, CYL, M(l >= p ? l * 0.38 : 0, h + 0.02 + j * 0.025, l >= p ? 0 : p * 0.38, 0, 0, 0, 0.16, 0.02, 0.16), j % 2 ? 0xffffff : 0xdff3ff);
    },
    // Chariot : montants de métal, deux plateaux, roues, petits gâteaux et pile d'assiettes.
    chariot: function (L, B, l, p, P, h0) {
      var h = 1.12;
      for (var i = 0; i < 4; i++) {
        var x = (i & 1 ? 0.5 : -0.5) * (l - 0.1), z = (i & 2 ? 0.5 : -0.5) * (p - 0.1);
        ajoute(L, B, CYL8, M(x, h / 2 + 0.06, z, 0, 0, 0, 0.03, h - 0.1, 0.03), METAL);
        ajoute(L, B, CYL, M(x, 0.07, z, 0, 0, PI / 2, 0.07, 0.05, 0.07), 0x4a4e5a);
      }
      ajoute(L, B, BOITE, M(0, 0.35, 0, 0, 0, 0, l, 0.05, p), P.vif, true);
      ajoute(L, B, BOITE, M(0, h - 0.02, 0, 0, 0, 0, l + 0.04, 0.05, p + 0.04), mel(P.vif, 0xffffff, 0.2), true);
      ajoute(L, B, new T3.TorusGeometry(0.1, 0.025, 6, 12, PI), M(l >= p ? l / 2 + 0.05 : 0, h + 0.05, l >= p ? 0 : p / 2 + 0.05, 0, l >= p ? PI / 2 : 0, 0), METAL);
      var n = Math.max(2, Math.round(Math.max(l, p) / 0.3));
      for (var k = 0; k < n; k++) {
        var f = (k + 0.5) / n - 0.5;
        petitGateau(L, B, l >= p ? f * l * 0.85 : 0.08 * (k % 2 ? 1 : -1), h + 0.01, l >= p ? 0.08 * (k % 2 ? 1 : -1) : f * p * 0.85, 0.9, [0xffffff, 0xffd7e6, 0xfff2a8, 0xd2f5e3][k % 4]);
      }
      for (var j = 0; j < 5; j++) ajoute(L, B, CYL, M(0, 0.4 + j * 0.03, 0, 0, 0, 0, 0.18, 0.025, 0.18), j % 2 ? 0xffffff : 0xffe7f0);
    },
    // Caisses de fruits empilées.
    caisses: function (L, B, l, p, P, h0) {
      var nx = Math.max(1, Math.round(l / 0.55)), nz = Math.max(1, Math.round(p / 0.55)), w = l / nx, d = p / nz;
      var latte = function (px, py) { return Math.floor(py * 9) % 2 ? 0xd9a46a : 0xc98f5a; };
      var fruits = [0xff9f1c, 0xff4f4f, 0xffd23d, 0x7bd84f];
      for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
        var x = -l / 2 + w * (i + 0.5), z = -p / 2 + d * (j + 0.5), hh = (i + j) % 2 ? 0.72 : 0.48;
        ajoute(L, B, BOITE, M(x, hh / 2, z, 0, 0, 0, w - 0.04, hh, d - 0.04), latte, true);
        var fc = fruits[(i * 3 + j + Math.floor(h0 * 4)) % 4];
        for (var k = 0; k < 4; k++) ajoute(L, B, BOULE, M(x + (k & 1 ? 0.1 : -0.1) * w * 1.4, hh + 0.08, z + (k & 2 ? 0.1 : -0.1) * d * 1.4, 0, 0, 0, Math.min(w, d) * 0.2), fc);
        if ((i + j) % 2 === 0) ajoute(L, B, BOITE, M(x, hh + 0.2, z, 0, 0.3, 0, w * 0.7, 0.4, d * 0.7), latte, true);
      }
    },
    // Sacs de farine en tas, rayure bleue, liés en haut.
    sacs: function (L, B, r, P, h0) {
      var toile = function (px, py, pz) { return Math.abs(Math.sin(py * 7)) < 0.18 ? 0x6fa8dc : 0xf2e6cf; };
      var n = Math.max(5, Math.round(r * 9));
      for (var i = 0; i < n; i++) {
        var a = i / n * PI * 2, x = Math.cos(a) * r * 0.62, z = Math.sin(a) * r * 0.62;
        ajoute(L, B, SPHERE, M(x, 0.36, z, 0, -a, 0.12, 0.26, 0.38, 0.2), toile);
        ajoute(L, B, CONE, M(x * 1.02, 0.8, z * 1.02, 0, 0, 0, 0.07, 0.14, 0.07), 0xf2e6cf);
      }
      ajoute(L, B, SPHERE, M(0, 0.62, 0, 0, h0 * 5, 0, r * 0.55, 0.5, r * 0.55), toile);
      ajoute(L, B, CONE, M(0, 1.15, 0, 0, 0, 0, 0.09, 0.16, 0.09), 0xf2e6cf);
      ajoute(L, B, BOULE, M(r * 0.25, 1.05, r * 0.1, 0, 0, 0, 0.12, 0.05, 0.12), 0xffffff);
    },
    // Four à pain : dôme de briques, gueule qui rougeoie, cheminée, pains sur une pelle.
    four: function (L, B, l, p, P, h0) {
      var brique = function (px, py, pz) { return A.bruit(px * 6 + 3, py * 6 + pz * 6) > 0.62 ? 0xd9784a : 0xe8936a; };
      ajoute(L, B, BOITE, M(0, 0.25, 0, 0, 0, 0, l, 0.5, p), 0xcfc2b0, true);
      ajoute(L, B, DEMI, M(0, 0.5, 0, 0, 0, 0, l * 0.48, 1.05, p * 0.5), brique);
      for (var s = 0; s < 2; s++) {
        var zf = s ? -p * 0.47 : p * 0.47;
        ajoute(L, B, new T3.CylinderGeometry(1, 1, 1, 16, 1, false, 0, PI), M(0, 0.52, zf, PI / 2, 0, PI / 2, 0.32, 0.06, 0.32), 0xff7a1a);
        ajoute(L, B, new T3.TorusGeometry(0.34, 0.05, 6, 14, PI), M(0, 0.52, zf * 1.02, 0, 0, 0), 0xb8603a);
        ajoute(L, B, BOITE, M(0, 0.5, zf * 1.06, 0, 0, 0, 0.18, 0.04, 0.7), BOIS, true);
        for (var k = 0; k < 2; k++) ajoute(L, B, BOULE, M((k - 0.5) * 0.12, 0.56, zf * 1.06 + (s ? -1 : 1) * (0.2 + k * 0.18), 0, 0.5, 0, 0.09, 0.06, 0.14), 0xd99a52);
      }
      ajoute(L, B, CYL, M(l * 0.22, 1.5, 0, 0, 0, 0, 0.11, 0.6, 0.11), 0xb8603a);
      ajoute(L, B, BOULE, M(l * 0.22, 1.88, 0, 0, 0, 0, 0.13, 0.08, 0.13), 0xf2e6cf);
    },
    // Gâteau géant à étages : crème, coulures, cerises et bougies.
    gateau: function (L, B, r, P, h0) {
      var etages = [[1, 0.5, 0xffc2d4], [0.74, 0.42, CREME], [0.48, 0.36, 0xffe08a]], y = 0;
      etages.forEach(function (et, n) {
        var rr = r * et[0], hh = et[1], c = et[2], y0 = y;
        ajoute(L, B, CYL, M(0, y + hh / 2, 0, 0, 0, 0, rr, hh, rr), function (px, py, pz) {
          var a = Math.atan2(pz, px), coule = (py - y0) / hh > 0.72 - 0.25 * Math.max(0, Math.sin(a * 7 + n));
          return coule ? 0xffffff : n === 2 ? 0xffd23d : mel(c, n ? 0xffffff : FRAISE, n ? 0 : 0.15);
        });
        var nb = Math.max(6, Math.round(rr * 12));
        for (var i = 0; i < nb; i++) {
          var a = i / nb * PI * 2;
          ajoute(L, B, BOULE, M(Math.cos(a) * rr * 0.92, y + hh + 0.02, Math.sin(a) * rr * 0.92, 0, 0, 0, 0.07, 0.06, 0.07), 0xffffff);
          if (i % 2 === 0) ajoute(L, B, BOULE, M(Math.cos(a) * rr * 0.92, y + hh + 0.09, Math.sin(a) * rr * 0.92, 0, 0, 0, 0.045), 0xe8283c);
        }
        y += hh;
      });
      for (var b = 0; b < 3; b++) {
        var ab = b * 2.1 + h0;
        ajoute(L, B, CYL8, M(Math.cos(ab) * r * 0.2, y + 0.13, Math.sin(ab) * r * 0.2, 0, 0, 0, 0.025, 0.26, 0.025), function (px, py) { return Math.floor(py * 30) % 2 ? 0xffffff : 0x6fa8dc; });
        ajoute(L, B, CONE, M(Math.cos(ab) * r * 0.2, y + 0.31, Math.sin(ab) * r * 0.2, 0, 0, 0, 0.025, 0.07, 0.025), 0xffc23d);
      }
    },
  };

  // Comptoir qui borde la cuisine (vu du dessus : un moulin à quatre ailes, chacune couvre un côté et un coin).
  function comptoirDuBord(L, H, P) {
    var C = D.COMPTOIR, h = D.PLAN, len = 2 * H + C;
    for (var q = 0; q < 4; q++) {
      var B = M(0, 0, 0, 0, -q * PI / 2, 0);
      var cx = -C / 2, cz = -H - C / 2;
      ajoute(L, B, BOITE, M(cx, 0.06, cz + 0.04, 0, 0, 0, len, 0.12, C - 0.08), 0x7d5a44, true);
      ajoute(L, B, BOITE, M(cx, 0.12 + (h - 0.2) / 2, cz, 0, 0, 0, len, h - 0.2, C), P.placard, true);
      ajoute(L, B, BOITE, M(cx, h - 0.04, cz + 0.03, 0, 0, 0, len, 0.08, C + 0.06), P.plan, true);
      // Façades des placards, tournées vers le carrelage.
      var n = Math.max(2, Math.round(2 * H / 0.9)), w = 2 * H / n, clair = mel(P.placard, 0xffffff, 0.32);
      for (var i = 0; i < n; i++) {
        var x = -H + w * (i + 0.5);
        ajoute(L, B, BOITE, M(x, 0.16 + (h - 0.36) / 2, -H + 0.015, 0, 0, 0, w - 0.08, h - 0.42, 0.03), clair, true);
        ajoute(L, B, BOULE, M(x + (i % 2 ? -1 : 1) * (w / 2 - 0.13), h - 0.3, -H + 0.04, 0, 0, 0, 0.04), OR);
      }
      // Le dos du comptoir, côté salle.
      ajoute(L, B, BOITE, M(cx, 0.12 + (h - 0.2) / 2, -H - C - 0.01, 0, 0, 0, len, h - 0.3, 0.03), mel(P.placard, 0x000000, 0.08), true);
    }
  }

  // La cuisine d'une manche : carrelage, comptoir, meubles. e.ob : [sorte, x, y, a, b, objet] × n (millièmes).
  D.cuisine = function (e, ca) {
    var H = e.HS * K, P = PALETTES[ca % PALETTES.length], g = new T3.Group(), L = { l: [], f: [] };
    var tex = carrelage(P), n = Math.max(2, Math.round(H / 0.9));
    tex.repeat.set(n, n);
    var sol = new T3.Mesh(new T3.PlaneGeometry(2 * H, 2 * H), A.matiere(0xffffff, { map: tex, bord: 0 }));
    sol.rotation.x = -PI / 2; sol.receiveShadow = true; g.add(sol);
    comptoirDuBord(L, H, P);
    var ob = e.ob;
    for (var i = 0; i < ob.length; i += 6) {
      var x = ob[i + 1] * K, z = ob[i + 2] * K, a = ob[i + 3] * K, b = ob[i + 4] * K, nom = O.OBJETS[ob[i + 5]], h0 = hash(i * 13 + ca * 7 + 1);
      var f = MEUBLES[nom];
      if (!f) continue;
      if (ob[i] === 1) { f(L, M(x, 0, z, 0, h0 * PI * 2, 0), a, P, h0); continue; }
      // Boîte : le devant regarde vers le centre de la cuisine (le côté de la boîte le plus tourné vers lui).
      var ry, l, p;
      if (Math.abs(x) * b > Math.abs(z) * a) { ry = x > 0 ? -PI / 2 : PI / 2; l = 2 * b; p = 2 * a; }
      else { ry = z > 0 ? PI : 0; l = 2 * a; p = 2 * b; }
      f(L, M(x, 0, z, 0, ry, 0), l, p, P, h0);
    }
    var lisse = maille(A.fusion(L.l), A.matiere(0xffffff, { vertexColors: true, bord: 0.22 }));
    var facettes = maille(A.fusion(L.f), A.matiere(0xffffff, { vertexColors: true, bord: 0.12 }));
    lisse.castShadow = facettes.castShadow = true; lisse.receiveShadow = facettes.receiveShadow = true;
    g.add(lisse); g.add(facettes);
    return { groupe: g, palette: P };
  };

  // --- La salle autour du comptoir ---------------------------------------------------------------------
  // Commis de la foule : petit cuisinier rond, bras levés ; le foulard et le tablier prennent la couleur de
  // son équipe.
  D.commis = function () {
    var veste = 0xfbfbf7;
    var corps = A.fusion([
      [RONDE, M(0, 0.34, 0, 0, 0, 0, 0.27, 0.32, 0.25), veste],
      [RONDE, M(0, 0.72, 0, 0, 0, 0, 0.19, 0.18, 0.18), 0xffd7b5],
      [MIETTE, M(-0.065, 0.75, 0.16, 0, 0, 0, 0.028, 0.032, 0.02), 0x2a2a33],
      [MIETTE, M(0.065, 0.75, 0.16, 0, 0, 0, 0.028, 0.032, 0.02), 0x2a2a33],
      [MIETTE, M(0, 0.9, 0, 0, 0, 0, 0.17, 0.05, 0.17), 0xffffff],
      [RONDE, M(0, 1.0, 0, 0, 0, 0, 0.18, 0.12, 0.18), 0xffffff],
      [MIETTE, M(-0.29, 0.6, 0, 0, 0, 0.6, 0.06, 0.18, 0.06), veste],
      [MIETTE, M(0.29, 0.6, 0, 0, 0, -0.6, 0.06, 0.18, 0.06), veste],
      [MIETTE, M(-0.36, 0.76, 0, 0, 0, 0, 0.055, 0.055, 0.055), 0xffd7b5],
      [MIETTE, M(0.36, 0.76, 0, 0, 0, 0, 0.055, 0.055, 0.055), 0xffd7b5],
    ]);
    var habit = A.fusion([
      [new T3.TorusGeometry(0.15, 0.045, 4, 9), M(0, 0.56, 0.01, PI / 2, 0, 0), 0xffffff],
      [new T3.SphereGeometry(1, 6, 4, -0.9, 1.8, PI * 0.45, PI * 0.42), M(0, 0.34, 0, 0, 0, 0, 0.285, 0.34, 0.265), 0xffffff],
    ]);
    return { corps: corps, habit: habit };
  };

  // Hauteur du sol de la salle à la distance d du bord du comptoir (gradins de trois marches).
  var MARCHE = 0.3, GRADIN = 0.8, PIED = 0.7;
  function hauteurSalle(d) { if (d < PIED) return 0; return Math.min(3, Math.floor((d - PIED) / GRADIN) + 1) * MARCHE; }
  D.hauteurSalle = hauteurSalle;

  // La salle d'une cuisine de demi-côté H (m) : parquet, gradins, foule, mur bas à étagères, jardin, ciel.
  //   maj(t), acclamer(f, s, couleur, t), teindre(fn) : comme la rive de la banquise.
  D.salle = function (H) {
    var g = new T3.Group(), B0 = H + D.COMPTOIR, L = { l: [], f: [] }, q, i, k;
    var FOND = B0 + PIED + 3 * GRADIN;                // derrière les gradins : le mur bas
    var tex = parquet(), n = Math.round(FOND);
    tex.repeat.set(n, n);
    var plancher = new T3.Mesh(new T3.PlaneGeometry(2 * FOND, 2 * FOND), A.matiere(0xffffff, { map: tex, bord: 0 }));
    plancher.rotation.x = -PI / 2; plancher.position.y = -0.005; plancher.receiveShadow = true; g.add(plancher);
    var gradin = [0xffd9a8, 0xffc98a, 0xffe7c4];
    for (q = 0; q < 4; q++) {
      var Bq = M(0, 0, 0, 0, -q * PI / 2, 0);
      // Gradins : trois marches, en moulin comme le comptoir.
      for (k = 0; k < 3; k++) {
        var r0 = B0 + PIED + k * GRADIN, hh = (k + 1) * MARCHE, len = 2 * r0 + GRADIN;
        L.f.push([BOITE, pose(Bq, M(-GRADIN / 2, hh / 2, -r0 - GRADIN / 2, 0, 0, 0, len, hh, GRADIN)), gradin[k]]);
        L.f.push([BOITE, pose(Bq, M(-GRADIN / 2, hh - 0.015, -r0 - 0.04, 0, 0, 0, len, 0.03, 0.08)), 0xffffff]);
      }
      // Mur bas : carreaux blancs, frise, étagères, bocaux, casseroles pendues.
      var lm = 2 * FOND + 0.5, hm = 3.4;
      L.f.push([BOITE, pose(Bq, M(-0.25, hm / 2, -FOND - 0.25, 0, 0, 0, lm, hm, 0.5)), function (x, y) { return y > 2.7 ? 0xffe2bd : Math.floor(y * 4) % 2 ? 0xffffff : 0xf3f3ee; }]);
      L.f.push([BOITE, pose(Bq, M(-0.25, 2.75, -FOND + 0.02, 0, 0, 0, lm, 0.16, 0.04)), 0xff8f6b]);
      L.f.push([BOITE, pose(Bq, M(-0.25, hm + 0.05, -FOND - 0.25, 0, 0, 0, lm + 0.2, 0.1, 0.7)), 0xc98f5a]);
      for (var et = 0; et < 2; et++) {
        var ye = 1.6 + et * 0.75;
        L.f.push([BOITE, pose(Bq, M(-0.25, ye, -FOND + 0.15, 0, 0, 0, lm - 1.0, 0.06, 0.32)), BOIS_C]);
        var nb = Math.floor((lm - 1.4) / 0.55);
        for (i = 0; i < nb; i++) {
          var xb = -lm / 2 + 0.6 + i * 0.55 + hash(i * 3 + et * 17 + q * 51) * 0.15, h0 = hash(i * 11 + et * 5 + q * 29), zb = -FOND + 0.15;
          if (h0 < 0.45) {
            var cb = [0xff6f8a, 0xffa23a, 0x7bd84f, 0x9b5de5, 0xffd23d][Math.floor(h0 * 11) % 5], hb = 0.24 + h0 * 0.3;
            L.l.push([CYL8, pose(Bq, M(xb, ye + 0.03 + hb / 2, zb, 0, 0, 0, 0.12, hb, 0.12)), function (x, y) { return mel(cb, 0xffffff, 0.12); }]);
            L.l.push([CYL8, pose(Bq, M(xb, ye + 0.06 + hb, zb, 0, 0, 0, 0.13, 0.05, 0.13)), [0xff5a5f, 0xffffff, 0x4fa6e8][i % 3]]);
          } else if (h0 < 0.7) {
            L.l.push([BOULE, pose(Bq, M(xb, ye + 0.2, zb, 0, 0, 0, 0.17, 0.17, 0.15)), [0xffffff, 0x8fd6c0, 0xffc2d4][i % 3]]);
          } else if (h0 < 0.85) {
            for (k = 0; k < 4; k++) L.l.push([CYL8, pose(Bq, M(xb, ye + 0.05 + k * 0.035, zb, 0, 0, 0, 0.19, 0.03, 0.19)), k % 2 ? 0xffffff : 0xdff3ff]);
          }
        }
      }
      // Casseroles et ustensiles pendus sous la frise.
      var np = Math.floor(lm / 1.3);
      for (i = 0; i < np; i++) {
        var xp = -lm / 2 + 0.9 + i * 1.3, hp = hash(i * 19 + q * 7), zp = -FOND + 0.12;
        L.f.push([CYL8, pose(Bq, M(xp, 2.55, zp, 0, 0, 0, 0.012, 0.3, 0.012)), 0x8a8f99]);
        if (hp < 0.5) {
          var rc = 0.15 + hp * 0.2;
          L.l.push([CYL, pose(Bq, M(xp, 2.3 - rc, zp, PI / 2, 0, 0, rc, 0.06, rc)), hp < 0.25 ? 0xe0965a : 0x55606e]);
          L.l.push([CYL8, pose(Bq, M(xp, 2.37, zp, 0, 0, 0, 0.025, 0.18, 0.025)), BOIS]);
        } else {
          L.l.push([CYL8, pose(Bq, M(xp, 2.12, zp, 0, 0, 0, 0.025, 0.42, 0.025)), BOIS]);
          L.l.push([BOULE, pose(Bq, M(xp, 1.86, zp, 0, 0, 0, 0.09, 0.13, 0.04)), hp < 0.75 ? BOIS_C : METAL]);
        }
      }
    }
    // Guirlandes de fanions au-dessus des gradins.
    var hm2 = 4.3;
    for (q = 0; q < 4; q++) {
      var Bg = M(0, 0, 0, 0, -q * PI / 2, 0), x0 = -(FOND - 0.3), x1 = FOND - 0.3, NF = Math.round((x1 - x0) / 0.55);
      for (k = 0; k <= NF; k++) {
        var f = k / NF, fx = x0 + (x1 - x0) * f, fy = hm2 - 0.7 * Math.sin(f * PI), fz = -FOND + 0.3;
        L.f.push([new T3.ConeGeometry(0.17, 0.34, 3), pose(Bg, M(fx, fy - 0.17, fz, 0, 0, PI, 1, 1, 0.12)), FANIONS[(k + q * 3) % FANIONS.length]]);
      }
    }
    // Dehors : pelouse, arbres ronds, haies, collines.
    var dehors = [];
    for (i = 0; i < 70; i++) {
      var a = i / 70 * PI * 2 + hash(i * 5) * 0.06, rr = FOND + 3 + hash(i * 13) * 14, xd = Math.cos(a) * rr * 1.08, zd = Math.sin(a) * rr * 1.08, h1 = hash(i * 7 + 2);
      var tronc = 0x9a6b44, feuille = [0x58c46a, 0x7bd84f, 0x46ab72, 0x9be06a][i % 4], s = 1.4 + h1 * 1.6;
      dehors.push([CYL8, M(xd, s * 0.9, zd, 0, 0, 0, 0.18 * s, 1.8 * s, 0.18 * s), tronc]);
      dehors.push([RONDE, M(xd, s * 2.1, zd, 0, h1 * 6, 0, 1.0 * s, 0.9 * s, 1.0 * s), feuille]);
      dehors.push([RONDE, M(xd + 0.5 * s, s * 2.5, zd, 0, 0, 0, 0.7 * s), mel(feuille, 0xffffff, 0.12)]);
      if (h1 < 0.3) for (k = 0; k < 4; k++) dehors.push([RONDE, M(xd + Math.cos(k * 1.6) * s * 0.8, s * 2.2 + (k % 2) * 0.4, zd + Math.sin(k * 1.6) * s * 0.8, 0, 0, 0, 0.14 * s), [0xff5a5f, 0xffc23d][k % 2]]);
    }
    for (i = 0; i < 16; i++) {
      var ac = i / 16 * PI * 2 + hash(i * 3) * 0.3, rc2 = FOND + 34 + hash(i * 9) * 16, sc = 10 + hash(i * 4) * 9;
      dehors.push([RONDE, M(Math.cos(ac) * rc2, -sc * 0.35, Math.sin(ac) * rc2, 0, 0, 0, sc * 1.6, sc, sc * 1.6), mel(0x8fd89a, 0xbfe9c6, hash(i * 2))]);
    }
    var pelouse = new T3.Mesh(new T3.PlaneGeometry(400, 400), A.matiere(0x8fd68a, { bord: 0 }));
    pelouse.rotation.x = -PI / 2; pelouse.position.y = -0.03; pelouse.receiveShadow = true; g.add(pelouse);
    var lisse = maille(A.fusion(L.l), A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }));
    var facettes = maille(A.fusion(L.f), A.matiere(0xffffff, { vertexColors: true, bord: 0.08 }));
    var loin = maille(A.fusion(dehors), A.matiere(0xffffff, { vertexColors: true, bord: 0.25, teinteBord: 0xfffbe0 }));
    facettes.receiveShadow = lisse.receiveShadow = true; facettes.castShadow = A.qualite > 1;   // bocaux et casseroles : sans ombre portée
    g.add(lisse); g.add(facettes); g.add(loin);

    // Les commis, sur les marches (deux rangées sur téléphone), tournés vers la cuisine.
    var places = [], rangs = A.qualite > 1 ? 3 : 2, pas = A.qualite > 1 ? 0.72 : 0.86, num = 0;
    for (q = 0; q < 4; q++) for (k = 0; k < rangs; k++) {
      var rk = B0 + PIED + k * GRADIN + 0.4, nbp = Math.floor(2 * rk / pas - 0.6);
      for (i = 0; i < nbp; i++) {
        num++;
        if (hash(num * 19 + 4) < 0.08) continue;
        var u = -rk + pas * (0.5 + (k % 2) * 0.3) + i * pas, v = -rk + (hash(num * 3) - 0.5) * 0.15;
        var c = Math.cos(-q * PI / 2), s2 = Math.sin(-q * PI / 2), px = u * c + v * s2, pz = -u * s2 + v * c;
        places.push({ x: px, y: (k + 1) * MARCHE, z: pz, cap: -q * PI / 2, angle: Math.atan2(pz, px), couleur: 0xffffff, taille: 0.85 + hash(num) * 0.25 });
      }
    }
    var cm = D.commis();
    var foule = A.foule(cm.corps, cm.habit, places, { matCorps: A.matiere(0xffffff, { vertexColors: true, bord: 0.3 }), matHabit: A.matiere(0xffffff, { vertexColors: true, bord: 0.2 }), ombre: false, saut: 0.12 });
    g.add(foule.groupe);
    return {
      groupe: g, fond: FOND, spectateurs: places.length,
      maj: function (t) { foule.maj(t); },
      acclamer: function (f, s, couleur, t) { foule.acclamer(f, s, couleur, t); },
      teindre: function (fn) { foule.teindre(fn); },
    };
  };

  // --- Marmiton d'un joueur ----------------------------------------------------------------------------
  var PEAUX = [0xffd9bb, 0xe9b98f, 0xbf8157, 0x8a5636];
  var CHEVEUX = [0x6b3f22, 0xf2c14e, 0x2a2228, 0xd9612e];
  var SOULIERS = [0xff5a5f, 0x3d8bff, 0x46c27a, 0xb06bff];
  var formes = null;
  function fabriquer() {
    var veste = 0xfbfbf7, noir = 0x1d1d26;
    var carreaux = function (x, y, z) { return (Math.floor((x + 5) * 22) + Math.floor((y + 5) * 22) + Math.floor((z + 5) * 22)) % 2 ? 0x3a3f4d : 0xf2f2f2; };
    // Tabliers : uni, rayé, à pois, à carreaux (le blanc et le gris sont teints par la couleur de l'équipe).
    function tablier(motif) {
      return A.fusion([[new T3.SphereGeometry(1, 18, 10, -0.95, 1.9, PI * 0.42, PI * 0.46), M(0, 0.46, 0, 0, 0, 0, 0.375, 0.4, 0.345), function (x, y, z) {
        if (motif === 1) return Math.floor(y * 18) % 2 ? 0xffffff : 0xc9c9c9;
        if (motif === 2) { var u = x * 14, v = y * 14, du = u - Math.round(u), dv = v - Math.round(v); return du * du + dv * dv < 0.08 ? 0xffffff : 0xd0d0d0; }
        if (motif === 3) return (Math.floor((x + 5) * 12) + Math.floor((y + 5) * 12)) % 2 ? 0xffffff : 0xcfcfcf;
        return 0xffffff;
      }], [BOITE, M(0, 0.66, 0.31, -0.25, 0, 0, 0.22, 0.12, 0.02), 0xffffff]]);
    }
    formes = {
      corps: A.fusion([
        [SPHERE, M(0, 0.46, 0, 0, 0, 0, 0.36, 0.38, 0.33), veste],
        [BOULE, M(-0.08, 0.42, 0.3, 0, 0, 0, 0.026), 0xd9c7a0], [BOULE, M(0.08, 0.42, 0.3, 0, 0, 0, 0.026), 0xd9c7a0],
        [BOULE, M(-0.08, 0.54, 0.3, 0, 0, 0, 0.026), 0xd9c7a0], [BOULE, M(0.08, 0.54, 0.3, 0, 0, 0, 0.026), 0xd9c7a0],
        [CYL8, M(-0.12, 0.12, 0, 0, 0, 0, 0.09, 0.18, 0.09), carreaux], [CYL8, M(0.12, 0.12, 0, 0, 0, 0, 0.09, 0.18, 0.09), carreaux],
      ]),
      tabliers: [tablier(0), tablier(1), tablier(2), tablier(3)],
      foulard: A.fusion([[new T3.TorusGeometry(0.15, 0.05, 8, 20), M(0, 0.8, 0.01, PI / 2, 0, 0), 0xffffff], [BOULE, M(0.04, 0.76, 0.17, 0, 0, 0.4, 0.06, 0.07, 0.04), 0xffffff], [BOULE, M(-0.03, 0.72, 0.18, 0, 0, -0.3, 0.04, 0.07, 0.03), 0xffffff]]),
      soulier: A.fusion([[BOULE, M(0, 0.04, 0.03, 0, 0, 0, 0.1, 0.065, 0.15)]]),
      tete: A.fusion([[SPHERE, M(0, 0, 0, 0, 0, 0, 0.27, 0.25, 0.25)], [BOULE, M(-0.26, -0.01, 0, 0, 0, 0, 0.06, 0.075, 0.05)], [BOULE, M(0.26, -0.01, 0, 0, 0, 0, 0.06, 0.075, 0.05)],
        [BOULE, M(0, -0.01, 0.245, 0, 0, 0, 0.045, 0.04, 0.035)]]),
      visage: A.fusion([
        [BOULE, M(-0.09, 0.045, 0.215, 0, 0, 0, 0.038, 0.048, 0.03), noir], [BOULE, M(0.09, 0.045, 0.215, 0, 0, 0, 0.038, 0.048, 0.03), noir],
        [BOULE, M(-0.078, 0.065, 0.24, 0, 0, 0, 0.013, 0.013, 0.01), 0xffffff], [BOULE, M(0.102, 0.065, 0.24, 0, 0, 0, 0.013, 0.013, 0.01), 0xffffff],
        [BOULE, M(-0.155, -0.035, 0.19, 0, 0, 0, 0.045, 0.03, 0.02), 0xff9db2], [BOULE, M(0.155, -0.035, 0.19, 0, 0, 0, 0.045, 0.03, 0.02), 0xff9db2],
        [new T3.TorusGeometry(0.055, 0.013, 6, 12, PI), M(0, -0.06, 0.228, PI, 0, 0, 1, 1, 0.6), 0x8a2f2f],
      ]),
      cheveux: A.fusion([[BOULE, M(-0.2, 0.12, -0.05, 0, 0, 0.5, 0.09, 0.07, 0.12)], [BOULE, M(0.2, 0.12, -0.05, 0, 0, -0.5, 0.09, 0.07, 0.12)], [BOULE, M(0, 0.1, -0.2, 0, 0, 0, 0.16, 0.09, 0.07)]]),
      bandeau: A.fusion([[CYL, M(0, 0.2, 0, 0, 0, 0, 0.215, 0.12, 0.215)]]),
      // Une toque : un pouf plissé (le haut de la tour s'arrondit davantage).
      toque: A.fusion([[SPHERE, M(0, 0, 0, 0, 0, 0, 0.255, 0.115, 0.255), function (x, y, z) { return Math.floor((Math.atan2(z, x) + PI) * 7 / PI) % 2 ? 0xffffff : 0xeef0f4; }]]),
      manche: A.fusion([[SPHERE, M(0, -0.13, 0, 0, 0, 0, 0.095, 0.2, 0.095)]]),
      main: A.fusion([[BOULE, M(0, -0.31, 0, 0, 0, 0, 0.075)]]),
      // La poêle, tenue par le manche (main à l'origine) ; le fond regarde vers +y quand le bras pend.
      poele: A.fusion([
        [CYL8, M(0, -0.14, 0, 0, 0, 0, 0.028, 0.3, 0.028), BOIS],
        [CYL, M(0, -0.48, 0, PI / 2, 0, 0, 0.21, 0.045, 0.21), 0x4a4e5a],
        [CYL, M(0, -0.48, -0.026, PI / 2, 0, 0, 0.18, 0.012, 0.18), 0x6b7080],
        [new T3.TorusGeometry(0.21, 0.022, 6, 22), M(0, -0.48, -0.02, 0, 0, 0), 0x3a3e48],
      ]),
      etoile: new T3.IcosahedronGeometry(0.06, 0),
      // Barbouillé : crème (blanc), tomate (rouge et pépins), petits pois.
      creme: A.fusion([[RONDE, M(0, 0.05, 0.22, 0, 0, 0, 0.2, 0.17, 0.08)], [RONDE, M(-0.13, -0.08, 0.17, 0, 0, 0, 0.1, 0.13, 0.06)], [RONDE, M(0.15, -0.1, 0.16, 0, 0, 0, 0.08, 0.15, 0.05)],
        [RONDE, M(0.02, -0.45, 0.33, 0, 0, 0, 0.22, 0.14, 0.06)], [RONDE, M(-0.12, -0.6, 0.3, 0, 0, 0, 0.07, 0.12, 0.05)]]),
      tomate: A.fusion([[RONDE, M(0.04, 0.02, 0.23, 0, 0, 0, 0.17, 0.14, 0.06), 0xe8283c], [RONDE, M(-0.14, -0.1, 0.18, 0, 0, 0, 0.07, 0.12, 0.05), 0xff4f4f],
        [RONDE, M(0.08, -0.42, 0.33, 0, 0, 0, 0.18, 0.12, 0.06), 0xe8283c], [RONDE, M(0, 0.03, 0.29, 0, 0, 0, 0.02, 0.03, 0.01), 0xfff2a8], [RONDE, M(0.07, -0.02, 0.28, 0, 0, 0, 0.02, 0.03, 0.01), 0xfff2a8]]),
      pois: (function () { var l = []; for (var i = 0; i < 12; i++) { var a = i * 2.4, r = 0.07 + (i % 4) * 0.05; l.push([BOULE, M(Math.cos(a) * r, Math.sin(a) * r * 0.8 + (i < 6 ? 0.02 : -0.45), 0.25 + (i < 6 ? 0 : 0.08), 0, 0, 0, 0.04), 0x5fc23a]); } return A.fusion(l); })(),
    };
    formes.matVeste = A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: 0xfff4dc });
    formes.matDetail = A.matiere(0xffffff, { vertexColors: true, bord: 0.2 });
    formes.matBarbouille = A.matiere(0xffffff, { vertexColors: true, bord: 0.4 });
    formes.matCreme = A.matiere(0xfffdf5, { bord: 0.45 });
    formes.jaune = new T3.MeshBasicMaterial({ color: 0xffe14d });
  }

  // Un marmiton : g (posé au sol) → corps (tourne vers où il va) → tete, brasG, brasD (la poêle au bout).
  D.marmiton = function () {
    if (!formes) fabriquer();
    var g = new T3.Group(), corps = new T3.Group(), tete = new T3.Group();
    g.add(corps);
    var peau = A.matiere(PEAUX[0], { bord: 0.3, teinteBord: 0xfff0e0 }), equipe = A.matiere(0x3d8bff, { vertexColors: true, bord: 0.3 });
    var cheveux = A.matiere(CHEVEUX[0], { bord: 0.2 }), soulier = A.matiere(SOULIERS[0], { bord: 0.3 });
    function mettre(parent, geo, mat, ombre) { var m = new T3.Mesh(geo, mat); m.castShadow = !!ombre; parent.add(m); return m; }
    mettre(corps, formes.corps, formes.matVeste, true);
    var tabliers = formes.tabliers.map(function (t) { return mettre(corps, t, equipe); });
    mettre(corps, formes.foulard, equipe);
    var pieds = [mettre(corps, formes.soulier, soulier, true), mettre(corps, formes.soulier, soulier, true)];
    pieds[0].position.x = -0.13; pieds[1].position.x = 0.13;
    corps.add(tete); tete.position.y = 0.98;
    mettre(tete, formes.tete, peau, true); mettre(tete, formes.visage, formes.matDetail); mettre(tete, formes.cheveux, cheveux);
    mettre(tete, formes.bandeau, formes.matCreme, true);
    var toques = [];
    for (var i = 0; i < 3; i++) { var tq = mettre(tete, formes.toque, formes.matDetail, true); tq.position.y = 0.33 + i * 0.165; tq.scale.setScalar(1 - i * 0.06); toques.push(tq); }
    var bras = [new T3.Group(), new T3.Group()];
    bras[0].position.set(-0.34, 0.66, 0); bras[1].position.set(0.34, 0.66, 0);
    bras.forEach(function (b) { mettre(b, formes.manche, formes.matCreme, true); mettre(b, formes.main, peau); corps.add(b); });
    var poele = new T3.Group(); poele.position.y = -0.31; bras[1].add(poele);
    mettre(poele, formes.poele, formes.matDetail, true);
    var etoiles = new T3.Group(); etoiles.position.y = 1.62;
    for (var s = 0; s < 3; s++) etoiles.add(maille(formes.etoile, formes.jaune, Math.cos(s * 2.1) * 0.3, 0, Math.sin(s * 2.1) * 0.3));
    etoiles.visible = false; corps.add(etoiles);
    // Barbouillé : sur la tête (crème, tomate ou pois) ; le corps est couvert par le dessous de la même forme.
    var taches = [mettre(tete, formes.creme, formes.matCreme), mettre(tete, formes.tomate, formes.matBarbouille), mettre(tete, formes.pois, formes.matBarbouille)];
    taches.forEach(function (t) { t.visible = false; });
    var ombre = maille(new T3.CircleGeometry(0.42, 18), new T3.MeshBasicMaterial({ color: 0x5a3a2a, transparent: true, opacity: 0.25, depthWrite: false }), 0, 0.006, 0);
    ombre.rotation.x = -PI / 2; g.add(ombre);
    var anneau = maille(new T3.RingGeometry(0.47, 0.6, 30), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.012, 0);
    anneau.rotation.x = -PI / 2; anneau.renderOrder = 2; g.add(anneau);
    // Petite flèche devant le marmiton du joueur : le côté où il renverra avec sa poêle.
    var chevron = maille(new T3.CircleGeometry(0.16, 3), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.014, 0.82);
    chevron.rotation.set(-PI / 2, 0, -PI / 2); chevron.renderOrder = 2; corps.add(chevron);
    // Trace blanche du coup de poêle, du dessus de la tête vers l'avant.
    var souffle = maille(new T3.TorusGeometry(0.78, 0.06, 4, 22, PI * 0.85), new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }), 0.34, 0.66, 0);
    souffle.rotation.y = PI / 2; souffle.renderOrder = 5; souffle.visible = false; corps.add(souffle);
    g.scale.setScalar(1.08);
    g.visible = false;
    return { g: g, corps: corps, tete: tete, bras: bras, poele: poele, toques: toques, tabliers: tabliers, pieds: pieds, etoiles: etoiles, taches: taches,
      peau: peau, equipe: equipe, cheveux: cheveux, soulier: soulier, ombre: ombre, anneau: anneau, chevron: chevron, souffle: souffle,
      phase: 0, cap: 0, px: 0, pz: 0, vitesse: 0, tenue: -1, vi: -1, depuis: 0, nt: 3, coup: -9, bord: null };
  };
  // Tenue d'un marmiton : st (0 à 63) choisit le tablier, la peau, les cheveux et les souliers.
  D.habiller = function (p, couleur, st) {
    p.equipe.color.setHex(couleur);
    if (st === p.tenue) return;
    p.tenue = st;
    p.tabliers.forEach(function (t, i) { t.visible = i === (st & 3); });
    p.peau.color.setHex(PEAUX[(st >> 2) & 3]);
    p.cheveux.color.setHex(CHEVEUX[(st >> 4) & 3]);
    p.soulier.color.setHex(SOULIERS[(st >> 3) & 3]);
  };
  // Toque seule (celle qui s'envole quand on en perd une).
  D.toque = function () { if (!formes) fabriquer(); var m = new T3.Mesh(formes.toque, formes.matDetail); m.castShadow = true; m.visible = false; return m; };

  // --- Machines à pâtisserie -----------------------------------------------------------------------------
  // g : posé sur le plan de travail ; tete : tourne vers la cible ; bras (tarte), tambour (tomate), tubes (pois) :
  // les pièces qui bougent ; lampe : s'allume pendant l'alerte (matière propre à chaque machine).
  var TEINTES = [[0xffc2d4, 0xff8fb0], [0xff6b6b, 0xffffff], [0x8ee06a, 0x4fb84a]];   // tarte, tomate, pois
  D.machine = function (sorte) {
    var g = new T3.Group(), tete = new T3.Group(), c = TEINTES[sorte], fixe = [], mobile = [];
    g.add(tete);
    var rivet = 0xf2c14e;
    fixe.push([CYL, M(0, 0.1, 0, 0, 0, 0, 0.42, 0.2, 0.42), 0x8a8f99], [CYL, M(0, 0.22, 0, 0, 0, 0, 0.36, 0.06, 0.36), c[0]]);
    var mat = A.matiere(0xffffff, { vertexColors: true, bord: 0.3 });
    var piece = null, charge = null;
    if (sorte === 0) {
      // Bras-cuillère : un socle à ressort, une grande cuillère de bois qui bascule, une tarte dans le creux.
      mobile.push([BOITE, M(0, 0.45, 0, 0, 0, 0, 0.5, 0.4, 0.6), function (x, y) { return y > 0.55 ? c[1] : c[0]; }]);
      for (var k = 0; k < 4; k++) mobile.push([BOULE, M((k & 1 ? 0.26 : -0.26), 0.35 + (k & 2 ? 0.18 : 0), 0.31, 0, 0, 0, 0.03), rivet]);
      mobile.push([new T3.TorusGeometry(0.12, 0.035, 6, 14), M(0, 0.68, 0.22, 0, PI / 2, 0), 0x8a8f99]);
      // Au repos, la cuillère est couchée vers l'arrière, la tarte dans son creux ; au tir, elle bascule
      // par-dessus la machine (rotation autour de l'axe x, pivot à l'avant).
      piece = new T3.Group(); piece.position.set(0, 0.7, 0.22);
      var cuillere = A.fusion([[CYL8, M(0, 0, -0.45, PI / 2, 0, 0, 0.045, 0.95, 0.045), BOIS], [DEMI, M(0, 0.02, -0.98, PI, 0, 0, 0.27, 0.13, 0.27), BOIS_C],
        [new T3.TorusGeometry(0.27, 0.03, 6, 18), M(0, 0.02, -0.98, PI / 2, 0, 0), BOIS]]);
      piece.add(maille(cuillere, mat)); piece.children[0].castShadow = true;
      charge = new T3.Mesh(D.tarte(), mat); charge.position.set(0, 0.07, -0.98); charge.scale.setScalar(0.85); piece.add(charge);
    } else if (sorte === 1) {
      // Tourniquet : un tambour rayé qui tourne, un bec verseur, un entonnoir plein de tomates.
      piece = new T3.Group(); piece.position.y = 0.5;
      var tambour = A.fusion([[CYL, M(0, 0, 0, 0, 0, 0, 0.3, 0.5, 0.3), function (x, y, z) { return Math.floor((Math.atan2(z, x) + PI) * 4 / PI) % 2 ? c[0] : c[1]; }],
        [CYL, M(0, 0.27, 0, 0, 0, 0, 0.32, 0.05, 0.32), 0xfff1d6], [CYL, M(0, -0.27, 0, 0, 0, 0, 0.32, 0.05, 0.32), 0xfff1d6]]);
      piece.add(maille(tambour, mat)); piece.children[0].castShadow = true;
      mobile.push([CYL, M(0, 0.5, 0.42, PI / 2, 0, 0, 0.12, 0.42, 0.12), 0xfff1d6], [new T3.TorusGeometry(0.12, 0.04, 6, 14), M(0, 0.5, 0.63, 0, 0, 0), c[0]]);
      mobile.push([new T3.CylinderGeometry(0.34, 0.12, 0.3, 14, 1, true), M(0, 0.93, -0.05, 0, 0, 0), 0xfff1d6]);
      for (var t = 0; t < 5; t++) mobile.push([BOULE, M(Math.cos(t * 1.3) * 0.15, 1.08, -0.05 + Math.sin(t * 1.3) * 0.15, 0, 0, 0, 0.11), 0xe8283c]);
    } else {
      // Canon à petits pois : corps vert, cinq tubes en éventail, trémie de pois.
      mobile.push([SPHERE, M(0, 0.5, -0.05, 0, 0, 0, 0.34, 0.3, 0.38), function (x, y) { return y > 0.62 ? c[0] : c[1]; }]);
      mobile.push([new T3.CylinderGeometry(0.3, 0.14, 0.32, 14, 1, true), M(0, 0.9, -0.12, 0, 0, 0), 0xffe08a]);
      for (var b = 0; b < 7; b++) mobile.push([BOULE, M(Math.cos(b * 0.9) * 0.16, 1.04, -0.12 + Math.sin(b * 0.9) * 0.16, 0, 0, 0, 0.08), 0x6fd14a]);
      piece = new T3.Group(); piece.position.set(0, 0.5, 0.18);
      var tubes = [];
      for (var p = 0; p < 5; p++) {
        var a = (p - 2) * 0.3;
        tubes.push([CYL8, M(Math.sin(a) * 0.22, 0, Math.cos(a) * 0.22, PI / 2, a, 0, 0.065, 0.42, 0.065), 0xfff1d6]);
        tubes.push([new T3.TorusGeometry(0.065, 0.02, 6, 10), M(Math.sin(a) * 0.43, 0, Math.cos(a) * 0.43, 0, a, 0), c[1]]);
      }
      piece.add(maille(A.fusion(tubes), mat)); piece.children[0].castShadow = true;
    }
    var mf = maille(A.fusion(fixe), mat); mf.castShadow = true; g.add(mf);
    var mm = maille(A.fusion(mobile), mat); mm.castShadow = true; tete.add(mm);
    if (piece) tete.add(piece);
    // Lampe d'alerte : une ampoule ronde sur une petite tige, au sommet.
    var tige = maille(CYL8, A.matiere(0x8a8f99, { bord: 0.1 }), 0, 1.25, -0.28); tige.scale.set(0.025, 0.3, 0.025); tete.add(tige);
    var lampe = maille(SPHERE, new T3.MeshLambertMaterial({ color: 0xfff6d8, emissive: 0x000000 }), 0, 1.44, -0.28); lampe.scale.setScalar(0.12); tete.add(lampe);
    var halo = maille(new T3.PlaneGeometry(1.4, 1.4), new T3.MeshBasicMaterial({ color: 0xffc233, map: A.halo(), transparent: true, opacity: 0, depthWrite: false }), 0, 1.44, -0.28);
    halo.renderOrder = 6; tete.add(halo);
    return { g: g, tete: tete, piece: piece, charge: sorte === 0 ? charge : null, lampe: lampe, halo: halo, sorte: sorte, cap: 0 };
  };

  // --- Projectiles -------------------------------------------------------------------------------------
  // Tarte à la crème : fond de pâte doré, dôme de crème, une cerise (dessinée à plat, vers +y).
  D.tarte = function () {
    return A.fusion([
      [new T3.CylinderGeometry(0.27, 0.22, 0.1, 18), M(0, 0, 0), function (x, y, z) { return Math.floor((Math.atan2(z, x) + PI) * 9 / PI) % 2 ? 0xe9a95a : 0xd99a52; }],
      [DEMI, M(0, 0.04, 0, 0, 0, 0, 0.24, 0.13, 0.24), CREME],
      [BOULE, M(0.06, 0.08, 0.1, 0, 0, 0, 0.07, 0.04, 0.07), 0xffffff], [BOULE, M(-0.1, 0.07, -0.04, 0, 0, 0, 0.07, 0.04, 0.07), 0xffffff],
      [BOULE, M(0, 0.2, 0, 0, 0, 0, 0.055), 0xe8283c],
    ]);
  };
  D.tomate = function () {
    return A.fusion([
      [SPHERE, M(0, 0, 0, 0, 0, 0, 0.17, 0.15, 0.17), 0xe8283c],
      [BOULE, M(-0.05, 0.06, 0.1, 0, 0, 0, 0.05, 0.03, 0.04), 0xff8a8a],
      [CONE, M(0, 0.16, 0, 0, 0, 0, 0.1, 0.05, 0.1), 0x3fae3f], [CYL8, M(0, 0.2, 0, 0, 0, 0, 0.015, 0.06, 0.015), 0x3fae3f],
    ]);
  };
  D.pois = function () { return A.fusion([[SPHERE, M(0, 0, 0, 0, 0, 0, 0.085), 0x6fd14a], [BOULE, M(-0.03, 0.03, 0.05, 0, 0, 0, 0.025), 0xc8f5a0]]); };
  // Éclaboussure au sol : une flaque ronde aux bords en gouttes (blanche, teinte par instance).
  D.tache = function () {
    return A.toile(128, function (c, n) {
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(n / 2, n / 2, n * 0.27, 0, PI * 2); c.fill();
      for (var i = 0; i < 9; i++) {
        var a = i / 9 * PI * 2 + hash(i) * 0.4, d = n * (0.25 + hash(i + 3) * 0.12), r = n * (0.05 + hash(i + 7) * 0.06);
        c.beginPath(); c.arc(n / 2 + Math.cos(a) * d, n / 2 + Math.sin(a) * d, r, 0, PI * 2); c.fill();
        c.beginPath(); c.arc(n / 2 + Math.cos(a) * d * 1.5, n / 2 + Math.sin(a) * d * 1.5, r * 0.45, 0, PI * 2); c.fill();
      }
      var g = c.createRadialGradient(n * 0.42, n * 0.42, 0, n / 2, n / 2, n * 0.3);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
      c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, n, n);
    });
  };
  // Flèches d'alerte au sol : chevrons qui défilent (tomate et pois), cible (tarte).
  D.chevrons = function () {
    var t = A.toile(64, function (c, n) {
      c.clearRect(0, 0, n, n);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(n * 0.3, 0, n * 0.4, n);
      c.fillStyle = 'rgba(255,255,255,1)';
      c.beginPath(); c.moveTo(n * 0.15, n * 0.75); c.lineTo(n * 0.5, n * 0.3); c.lineTo(n * 0.85, n * 0.75); c.lineTo(n * 0.68, n * 0.75); c.lineTo(n * 0.5, n * 0.52); c.lineTo(n * 0.32, n * 0.75); c.closePath(); c.fill();
    });
    t.wrapS = t.wrapT = 1000;
    return t;
  };
  D.cible = function () {
    return A.toile(128, function (c, n) {
      c.strokeStyle = '#ffffff'; c.lineWidth = n * 0.07;
      c.beginPath(); c.arc(n / 2, n / 2, n * 0.44, 0, PI * 2); c.stroke();
      c.lineWidth = n * 0.04; c.setLineDash([n * 0.08, n * 0.06]);
      c.beginPath(); c.arc(n / 2, n / 2, n * 0.3, 0, PI * 2); c.stroke();
      c.setLineDash([]);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(n / 2, n / 2, n * 0.42, 0, PI * 2); c.fill();
    });
  };
})();
