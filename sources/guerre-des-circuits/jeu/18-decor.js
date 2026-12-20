/*
 * 18-decor (Guerre des Circuits) : les formes de la scène 3D, fabriquées par le code (F.decor).
 *  - plateau(pl, carte) : la carte électronique d'une manche, dessinée d'un seul tenant par un programme de
 *    dessin (un seul passage, opaque) qui mêle l'image du circuit (fond, pistes de cuivre, socles, ombres des
 *    composants) et la couleur de chaque cellule (une image de G × G points, une par équipe), plus la bande
 *    du balayage de sécurité ; les composants posés dessus (résistances, condensateurs, barrettes de mémoire,
 *    ventilateur, dissipateurs, connecteurs, quartz, bobines, puces, piles) ;
 *  - drone()  : un drone à quatre hélices, anneau lumineux à la couleur de son équipe, pinceau au sol ;
 *  - puce()   : un processeur (boîtier noir, pattes dorées, cœur allumé à la couleur du pirate, anneaux) ;
 *  - eclair() : la surtension (un éclair qui flotte, colonne de lumière) ;
 *  - faisceau() : le mur de lumière du balayage de sécurité ;
 *  - environnement() : la carte qui continue au-delà du terrain, les grands composants dans le noir.
 * Repère : 1 = un mètre ; x et z au sol (z = y de la simulation), y vers le haut ; la carte est à y = 0.
 * Aucune lettre ni aucun chiffre dessinés (sérigraphie : traits et repères seulement).
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, A = F.atelier, O = F.O, PI = Math.PI;
  var D = F.decor = {};
  var hash = F.hash;

  function maille(geo, mat, x, y, z) { var m = new T3.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); return m; }
  function boite(l, h, p) { return new T3.BoxGeometry(l, h, p); }
  function cyl(r1, r2, h, s, ouvert) { return new T3.CylinderGeometry(r1, r2, h, s || 12, 1, !!ouvert); }
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { return A.matrice(x, y, z, rx, ry, rz, sx, sy, sz); }
  function additif(couleur, o) {
    return new T3.MeshBasicMaterial(Object.assign({ color: couleur, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }, o || {}));
  }
  D.additif = additif;

  // Teinte de chaque circuit : vernis de la carte (fond), lueur du bord, lumière des composants.
  var TEINTES = {
    carrefour: [0x0a1714, 0x3fe0c0], condensateurs: [0x0b1420, 0x5aa8ff], memoire: [0x0d1219, 0x9b8cff], ventilateur: [0x0a1612, 0x6dffb0],
    bus: [0x111018, 0xff7ae0], quartz: [0x0c1517, 0x8ff4ff], labyrinthe: [0x120f14, 0xffb36b], alimentation: [0x140d0d, 0xff6a5a],
  };
  D.teinte = function (nom) { return TEINTES[nom] || TEINTES.carrefour; };
  function rgb(h, a) { return 'rgba(' + ((h >> 16) & 255) + ',' + ((h >> 8) & 255) + ',' + (h & 255) + ',' + (a === undefined ? 1 : a) + ')'; }

  // --- Image du circuit ---------------------------------------------------------------------------------
  // Une cellule = q pixels. Fond vernis et grain, quadrillage très léger, petites pistes de décor (fines et
  // sombres : elles ne mènent nulle part), pistes de cuivre des processeurs (larges, couleur bronze : la
  // couleur du pirate y file), pastilles et trous, sérigraphie et ombre portée des composants, socles.
  function imageCircuit(pl, nom) {
    var G = pl.G, q = Math.max(16, Math.floor(1024 / G)), S = G * q, t = pl.t, te = D.teinte(nom);
    var cv = document.createElement('canvas'); cv.width = cv.height = S;
    var c = cv.getContext('2d'), i, j, n, k;
    var graine = O.CARTES.indexOf(nom) * 131 + G;
    function h(a) { return hash(graine * 7919 + a * 31 + 3); }
    c.fillStyle = rgb(te[0]); c.fillRect(0, 0, S, S);
    // Grain du vernis.
    for (k = 0; k < S * S / 90; k++) {
      var gx = h(k * 2) * S, gy = h(k * 2 + 1) * S, l = h(k + 77);
      c.fillStyle = l > 0.5 ? 'rgba(120,200,170,0.05)' : 'rgba(0,0,0,0.18)';
      c.fillRect(gx, gy, 1 + (l > 0.9 ? 1 : 0), 1);
    }
    // Quadrillage des cellules (très discret : on devine la grille où l'on peint).
    c.strokeStyle = 'rgba(140,210,190,0.07)'; c.lineWidth = 1;
    for (i = 0; i <= G; i++) { c.beginPath(); c.moveTo(i * q + 0.5, 0); c.lineTo(i * q + 0.5, S); c.stroke(); c.beginPath(); c.moveTo(0, i * q + 0.5); c.lineTo(S, i * q + 0.5); c.stroke(); }
    // Petites pistes de décor : segments à angle droit ou à 45°, fins et sombres, avec une pastille au bout.
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (k = 0; k < G * 3; k++) {
      var x = Math.floor(h(k * 5) * G), y = Math.floor(h(k * 5 + 1) * G);
      if (t[y * G + x] !== 0) continue;
      c.strokeStyle = 'rgba(160,120,70,0.32)'; c.lineWidth = Math.max(1.5, q * 0.1);
      c.beginPath(); c.moveTo((x + 0.5) * q, (y + 0.5) * q);
      var px = x + 0.5, py = y + 0.5;
      for (var s = 0; s < 3; s++) {
        var d = Math.floor(h(k * 5 + 2 + s) * 8), long = 1 + Math.floor(h(k * 9 + s) * 4);
        var dx = [1, -1, 0, 0, 1, 1, -1, -1][d], dy = [0, 0, 1, -1, 1, -1, 1, -1][d];
        px = Math.max(0.5, Math.min(G - 0.5, px + dx * long)); py = Math.max(0.5, Math.min(G - 0.5, py + dy * long));
        c.lineTo(px * q, py * q);
      }
      c.stroke();
      c.fillStyle = 'rgba(170,130,80,0.45)'; c.beginPath(); c.arc(px * q, py * q, q * 0.16, 0, PI * 2); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.6)'; c.beginPath(); c.arc(px * q, py * q, q * 0.07, 0, PI * 2); c.fill();
    }
    // Ombres et sérigraphie des composants (traits, aucun signe).
    for (n = 0; n < pl.ob.length; n += 6) {
      var cx = (pl.ob[n + 1] + pl.HS) / 400 * q, cy = (pl.ob[n + 2] + pl.HS) / 400 * q;
      c.save();
      c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = q * 1.6; c.shadowOffsetX = q * 0.25; c.shadowOffsetY = q * 0.45;
      c.fillStyle = 'rgba(0,0,0,0.7)';
      if (pl.ob[n] === 0) { var a = pl.ob[n + 3] / 400 * q, b = pl.ob[n + 4] / 400 * q; c.fillRect(cx - a, cy - b, 2 * a, 2 * b); c.restore(); c.strokeStyle = 'rgba(230,240,235,0.28)'; c.lineWidth = Math.max(1.5, q * 0.08); c.strokeRect(cx - a - q * 0.2, cy - b - q * 0.2, 2 * a + q * 0.4, 2 * b + q * 0.4); }
      else { var r = (pl.ob[n + 3] - 120) / 400 * q; c.beginPath(); c.arc(cx, cy, r, 0, PI * 2); c.fill(); c.restore(); c.strokeStyle = 'rgba(230,240,235,0.28)'; c.lineWidth = Math.max(1.5, q * 0.08); c.beginPath(); c.arc(cx, cy, r + q * 0.25, 0, PI * 2); c.stroke(); }
    }
    // Pistes de cuivre des processeurs : un large ruban de bronze (souvent deux cellules de large), bord
    // sombre et reflet plus clair au milieu. Chaque cellule n'est rentrée que du côté où le ruban s'arrête.
    var piste = new Uint8Array(G * G);
    pl.procs.forEach(function (pr) { pr.piste.forEach(function (m) { piste[m] = 1; }); });
    function ruban(m, couleur) {
      c.fillStyle = couleur;
      for (n = 0; n < G * G; n++) {
        if (!piste[n]) continue;
        var ii = n % G, jj = (n - ii) / G;
        var g = ii > 0 && piste[n - 1] ? 0 : m, d = ii + 1 < G && piste[n + 1] ? 0 : m;
        var h = jj > 0 && piste[n - G] ? 0 : m, b = jj + 1 < G && piste[n + G] ? 0 : m;
        c.fillRect(ii * q + g, jj * q + h, q - g - d, q - h - b);
      }
    }
    ruban(q * 0.04, '#24170b');
    ruban(q * 0.14, '#7d5631');
    ruban(q * 0.34, '#a7784a');
    // Socles des processeurs : cadre doré sombre sous le boîtier.
    pl.procs.forEach(function (pr) {
      var x = (pr.x + pl.HS) / 400 * q, y = (pr.y + pl.HS) / 400 * q, a = 2 * q;
      c.fillStyle = '#0a0907'; c.fillRect(x - a, y - a, 2 * a, 2 * a);
      c.strokeStyle = '#6b5426'; c.lineWidth = q * 0.18; c.strokeRect(x - a + q * 0.2, y - a + q * 0.2, 2 * a - q * 0.4, 2 * a - q * 0.4);
      for (k = 0; k < 8; k++) {
        var o = -a + q * 0.45 + k * (2 * a - q * 0.9) / 7;
        c.fillStyle = '#8a6a2c';
        c.fillRect(x + o - q * 0.06, y - a + q * 0.02, q * 0.12, q * 0.32); c.fillRect(x + o - q * 0.06, y + a - q * 0.34, q * 0.12, q * 0.32);
        c.fillRect(x - a + q * 0.02, y + o - q * 0.06, q * 0.32, q * 0.12); c.fillRect(x + a - q * 0.34, y + o - q * 0.06, q * 0.32, q * 0.12);
      }
    });
    // Trous de fixation aux quatre coins du terrain.
    [[2, 2], [G - 2, 2], [2, G - 2], [G - 2, G - 2]].forEach(function (p) {
      c.fillStyle = '#8c7a4a'; c.beginPath(); c.arc(p[0] * q, p[1] * q, q * 0.75, 0, PI * 2); c.fill();
      c.fillStyle = '#020303'; c.beginPath(); c.arc(p[0] * q, p[1] * q, q * 0.5, 0, PI * 2); c.fill();
    });
    var tex = new T3.CanvasTexture(cv);
    tex.colorSpace = T3.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  // --- Couleurs des cellules : une image de G × G points (une par cellule), recopiée sur la carte ----------
  // nette (cellules carrées) et une copie adoucie (la lueur qui déborde autour). Seules les cellules qui ont
  // changé depuis l'image précédente sont repeintes : l'état de la simulation suffit (menus, reprise, images
  // du jeu : rien ne dépend des évènements).
  function Proprietes(G) {
    var cv = document.createElement('canvas'); cv.width = cv.height = G;
    var c = cv.getContext('2d');
    var net = new T3.CanvasTexture(cv), doux = new T3.CanvasTexture(cv);
    net.colorSpace = doux.colorSpace = T3.SRGBColorSpace;
    net.magFilter = net.minFilter = 1003; net.generateMipmaps = false;        // 1003 : NearestFilter
    doux.magFilter = doux.minFilter = 1006; doux.generateMipmaps = false;     // 1006 : LinearFilter
    this.G = G; this.cv = cv; this.c = c; this.net = net; this.doux = doux;
    this.code = new Int16Array(G * G).fill(-1);
  }
  Proprietes.prototype.maj = function (e) {
    var G = this.G, g = e.g, code = this.code, c = this.c, change = false;
    if (!g || g.length !== G * G) return;
    for (var n = 0; n < G * G; n++) {
      var v = g[n], t = v > 0 ? (e.eq[v - 1] & 7) + 1 : 0;
      if (code[n] === t) continue;
      code[n] = t; change = true;
      var i = n % G, j = (n - i) / G;
      if (t) { c.fillStyle = F.css(F.couleurEquipe(t - 1)); c.fillRect(i, j, 1, 1); } else c.clearRect(i, j, 1, 1);
    }
    if (change) { this.net.needsUpdate = true; this.doux.needsUpdate = true; }
  };
  Proprietes.prototype.effacer = function () { this.code.fill(-1); };

  // Programme de dessin de la carte : circuit, cellules colorées (avec un joint sombre entre elles et un
  // reflet), lueur adoucie, pistes de cuivre plus vives sous une couleur, bande du balayage.
  var VERT = 'varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  var FRAG = [
    'uniform sampler2D uBase; uniform sampler2D uNet; uniform sampler2D uDoux;',
    'uniform float uG; uniform float uT; uniform vec4 uBande; uniform vec2 uBal; uniform float uLum;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec2 c = vec2(vUv.x, 1.0 - vUv.y) * uG;',
    '  vec2 f = fract(c);',
    '  vec3 base = texture2D(uBase, vUv).rgb * uLum;',
    '  vec4 p = texture2D(uNet, vUv);',
    '  vec4 d = texture2D(uDoux, vUv);',
    '  float cuivre = clamp((base.r - base.b) * 9.0, 0.0, 1.0);',
    '  vec3 col = base;',
    '  if (p.a > 0.5) {',
    '    vec2 b = min(f, 1.0 - f);',
    '    float bord = min(b.x, b.y);',
    '    float joint = smoothstep(0.03, 0.09, bord);',
    '    float bombe = 0.78 + 0.22 * smoothstep(0.08, 0.45, bord);',
    '    vec3 coul = p.rgb * bombe * (0.86 + 0.5 * cuivre) + base * 0.35;',
    '    col = mix(base * 0.5, coul, joint);',
    '  }',
    '  col += d.rgb * d.a * 0.22;',
    '  if (uBande.x >= 0.0) {',
    '    float a = uBande.x < 0.5 ? c.y : c.x;',
    '    float l = uBande.x < 0.5 ? c.x : c.y;',
    '    float dedans = step(uBande.y, a) * step(a, uBande.y + uBande.z);',
    '    float bordB = dedans * (1.0 - smoothstep(0.0, 0.18, min(a - uBande.y, uBande.y + uBande.z - a)));',
    '    if (uBal.x < 0.5) {',
    '      float clin = step(0.0, sin(uT * 19.0));',
    '      float rayure = step(0.5, fract((c.x + c.y) * 0.5 - uT * 1.5));',
    '      col = mix(col, vec3(1.0, 0.16, 0.22), dedans * (0.18 + 0.22 * clin) * (0.6 + 0.4 * rayure));',
    '      col += vec3(1.0, 0.3, 0.35) * bordB * (0.6 + 0.4 * clin);',
    '    } else {',
    '      float pos = uBande.w > 0.0 ? uBal.y * uG : uG - uBal.y * uG;',
    '      float derriere = uBande.w > 0.0 ? step(l, pos) : step(pos, l);',
    '      float raie = 1.0 - smoothstep(0.0, 0.9, abs(l - pos));',
    '      col = mix(col, col * 0.6 + vec3(0.05, 0.22, 0.28), dedans * derriere * 0.5);',
    '      col += vec3(0.75, 0.95, 1.0) * dedans * raie * 1.4;',
    '      col += vec3(0.4, 0.8, 1.0) * bordB * 0.5;',
    '    }',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '  #include <colorspace_fragment>',
    '}'].join('\n');

  // --- Composants ----------------------------------------------------------------------------------------
  // Chaque composant remplit l'empreinte donnée par la simulation (boîte : demi-côtés a et b ; rond : rayon r).
  // L : { mat: [[forme, matrice, teinte]], lum: [...], ventilos: [[x, y, z, r]] }.
  var COMPOSANTS = {
    // Résistance couchée : corps beige allongé aux bouts renflés, quatre anneaux de couleur, pattes argentées
    // qui plongent dans la carte. Sur une emprise presque carrée, elle est posée en diagonale (sinon trapue).
    resistance: function (L, x, z, a, b) {
      var carre = Math.max(a, b) < Math.min(a, b) * 1.6, ang = carre ? PI / 4 : (a > b ? 0 : PI / 2);
      var l = carre ? Math.sqrt(a * a + b * b) * 1.5 : Math.max(a, b) * 1.6, r = Math.min(a, b) * (carre ? 0.34 : 0.55);
      var ca = Math.cos(ang), sa = Math.sin(ang), y = r + 0.1;
      function la(o, yy, forme, teinte, ech) { L.mat.push([forme, M(x + o * ca, yy, z + o * sa, 0, -ang, PI / 2, 1, ech || 1, 1), teinte]); }
      la(0, y, cyl(r, r, l * 0.6, 18), 0xc9b48a);
      la(-l * 0.3, y, new T3.SphereGeometry(r * 1.14, 16, 10), 0xc9b48a, 0.7);
      la(l * 0.3, y, new T3.SphereGeometry(r * 1.14, 16, 10), 0xc9b48a, 0.7);
      [0x8a1c14, 0xd8381c, 0x2a2a2a, 0xd7a531].forEach(function (col, k) { la((k - 1.6) * l * 0.12 + (k === 3 ? l * 0.06 : 0), y, cyl(r * 1.05, r * 1.05, l * 0.05, 18), col); });
      la(0, y, cyl(r * 0.09, r * 0.09, l, 6), 0x9aa2a8);
      [-1, 1].forEach(function (s) { L.mat.push([cyl(r * 0.09, r * 0.09, y, 6), M(x + s * l * 0.5 * ca, y / 2, z + s * l * 0.5 * sa), 0x9aa2a8]); });
    },
    // Condensateur debout : boîtier cylindrique gainé de noir, bande grise, dessus argenté marqué de trois
    // entailles (l'évent).
    condensateur: function (L, x, z, r) {
      var h = r * 1.05 + 0.25;
      L.mat.push([cyl(r, r, h, 28), M(x, h / 2, z), function (px, py, pz) { var a = Math.atan2(pz - z, px - x); return a > 2.2 && a < 2.9 ? 0x8d949c : 0x24272d; }]);
      L.mat.push([cyl(r * 0.97, r, 0.06, 28), M(x, h + 0.03, z), 0xaab4c0]);
      for (var k = 0; k < 3; k++) {
        var a = k * PI * 2 / 3;
        L.mat.push([boite(r * 0.7, 0.03, r * 0.1), M(x + Math.cos(a) * r * 0.35, h + 0.07, z - Math.sin(a) * r * 0.35, 0, a, 0), 0x5d6670]);
      }
      L.mat.push([cyl(r * 1.04, r * 1.04, 0.08, 28), M(x, 0.04, z), 0x111216]);
    },
    // Barrette de mémoire debout : carte verte sombre, rangée de puces noires, contacts dorés en bas.
    barrette: function (L, x, z, a, b) {
      var long = a > b, l = Math.max(a, b) * 2, h = 1.25, ep = Math.min(a, b) * 0.5;
      var ry = long ? 0 : PI / 2;
      L.mat.push([boite(l, h, ep), M(x, h / 2 + 0.06, z, 0, ry, 0), 0x0f3a28]);
      L.mat.push([boite(l * 1.02, 0.12, ep * 2.4), M(x, 0.06, z, 0, ry, 0), 0x16161a]);
      var nb = Math.max(3, Math.round(l / 0.75));
      for (var k = 0; k < nb; k++) {
        var o = (k - (nb - 1) / 2) * l / nb;
        L.mat.push([boite(l / nb * 0.72, h * 0.42, ep * 1.7), M(x + (long ? o : 0), h * 0.62, z + (long ? 0 : o), 0, ry, 0), 0x121214]);
      }
      L.lum.push([boite(l * 0.96, 0.05, ep * 1.05), M(x, 0.2, z, 0, ry, 0), 0x8a6a2c]);
    },
    // Grand ventilateur : cadre carré noir, grille, moyeu ; les pales tournent (forme à part).
    ventilateur: function (L, x, z, r) {
      var h = 0.5;
      L.mat.push([boite(r * 2, h, r * 0.18), M(x, h / 2, z - r * 0.91), 0x17181c]);
      L.mat.push([boite(r * 2, h, r * 0.18), M(x, h / 2, z + r * 0.91), 0x17181c]);
      L.mat.push([boite(r * 0.18, h, r * 2), M(x - r * 0.91, h / 2, z), 0x17181c]);
      L.mat.push([boite(r * 0.18, h, r * 2), M(x + r * 0.91, h / 2, z), 0x17181c]);
      L.mat.push([new T3.TorusGeometry(r * 0.86, 0.05, 6, 40), M(x, h, z, PI / 2), 0x2a2c33]);
      L.mat.push([cyl(r * 0.22, r * 0.24, h * 0.9, 20), M(x, h * 0.45, z), 0x26272d]);
      for (var k = 0; k < 4; k++) L.mat.push([boite(r * 1.7, 0.04, 0.05), M(x, h + 0.03, z, 0, k * PI / 4, 0), 0x3a3c44]);
      L.lum.push([new T3.TorusGeometry(r * 0.82, 0.025, 6, 48), M(x, 0.08, z, PI / 2), 0x6dffb0]);
      L.ventilos.push([x, h * 0.62, z, r * 0.8]);
    },
    // Dissipateur : socle d'aluminium et ailettes.
    dissipateur: function (L, x, z, a, b) {
      L.mat.push([boite(a * 2, 0.14, b * 2), M(x, 0.07, z), 0x8d97a3]);
      var long = a > b, l = long ? a * 2 : b * 2, nb = Math.max(4, Math.round(l / 0.18));
      for (var k = 0; k < nb; k++) {
        var o = (k - (nb - 1) / 2) * l / nb;
        L.mat.push([boite(long ? 0.05 : a * 1.9, 0.75, long ? b * 1.9 : 0.05), M(x + (long ? o : 0), 0.5, z + (long ? 0 : o)), 0xa7b2bf]);
      }
    },
    // Connecteur : bloc de plastique noir, rangées de trous, broches dorées.
    connecteur: function (L, x, z, a, b) {
      L.mat.push([boite(a * 2, 0.55, b * 2), M(x, 0.275, z), 0x1b1c20]);
      var nx = Math.max(2, Math.round(a * 2 / 0.28)), nz = Math.max(2, Math.round(b * 2 / 0.28));
      for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) {
        var px = x - a + (i + 0.5) * a * 2 / nx, pz = z - b + (j + 0.5) * b * 2 / nz;
        L.mat.push([boite(0.07, 0.3, 0.07), M(px, 0.62, pz), 0xd0a443]);
      }
    },
    // Quartz : boîtier ovale argenté.
    quartz: function (L, x, z, a, b) {
      var long = a > b;
      L.mat.push([cyl(1, 1, 0.42, 24), M(x, 0.21, z, 0, 0, 0, long ? a : a * 0.95, 1, long ? b * 0.95 : b), 0xc3ccd6]);
      L.mat.push([cyl(1, 1, 0.04, 24), M(x, 0.44, z, 0, 0, 0, a * 0.8, 1, b * 0.8), 0xe0e6ee]);
    },
    // Bobine : tore de fil de cuivre enroulé sur un noyau sombre.
    bobine: function (L, x, z, r) {
      var R = r * 0.62, e = r * 0.34;
      L.mat.push([new T3.TorusGeometry(R, e, 14, 36), M(x, e, z, PI / 2), function (px, py, pz) { var a = Math.atan2(pz - z, px - x); return Math.sin(a * 46) > 0 ? 0xb86b2e : 0x8e4b1d; }]);
      L.mat.push([cyl(R - e * 0.6, R - e * 0.6, e * 1.4, 20), M(x, e * 0.7, z), 0x202126]);
    },
    // Puce : boîtier noir et pattes argentées.
    puce: function (L, x, z, a, b) {
      L.mat.push([boite(a * 1.8, 0.2, b * 1.8), M(x, 0.12, z), 0x141417]);
      L.mat.push([boite(a * 1.4, 0.02, b * 1.4), M(x, 0.23, z), 0x1f2024]);
      var long = a > b, l = long ? a * 2 : b * 2, nb = Math.max(2, Math.round(l / 0.24));
      for (var k = 0; k < nb; k++) {
        var o = (k - (nb - 1) / 2) * l * 0.86 / nb;
        if (long) { L.mat.push([boite(0.07, 0.06, b * 2.05), M(x + o, 0.05, z), 0xb9c1c9]); }
        else L.mat.push([boite(a * 2.05, 0.06, 0.07), M(x, 0.05, z + o), 0xb9c1c9]);
      }
    },
    // Pile : cylindre couché, gaine colorée, bout argenté.
    pile: function (L, x, z, a, b) {
      var long = a > b, l = Math.max(a, b) * 2, r = Math.min(a, b) * 0.95, rot = long ? [0, 0, PI / 2] : [PI / 2, 0, 0];
      L.mat.push([cyl(r, r, l * 0.86, 22), M(x, r, z, rot[0], rot[1], rot[2]), function (px, py, pz) { var u = long ? px - x : pz - z; return u > l * 0.25 ? 0x1f1f24 : 0x2d6a4a; }]);
      L.mat.push([cyl(r * 0.96, r * 0.96, l * 0.12, 22), M(x + (long ? -l * 0.47 : 0), r, z + (long ? 0 : -l * 0.47), rot[0], rot[1], rot[2]), 0xb7c0c8]);
      L.mat.push([cyl(r * 0.3, r * 0.3, l * 0.06, 12), M(x + (long ? l * 0.47 : 0), r, z + (long ? 0 : l * 0.47), rot[0], rot[1], rot[2]), 0xb7c0c8]);
    },
  };

  // --- Plateau d'une manche ------------------------------------------------------------------------------
  // pl : plateau de la simulation (O.plateau). Rend { groupe, mat (programme de la carte), props, maj(t) }.
  D.plateau = function (pl, nom) {
    var g = new T3.Group(), HS = pl.HS / 1000, te = D.teinte(nom);
    var props = new Proprietes(pl.G);
    var mat = new T3.ShaderMaterial({
      uniforms: {
        uBase: { value: imageCircuit(pl, nom) }, uNet: { value: props.net }, uDoux: { value: props.doux },
        uG: { value: pl.G }, uT: { value: 0 }, uBande: { value: [-1, 0, 0, 1] }, uBal: { value: new T3.Vector2(0, 0) }, uLum: { value: 1.25 },
      },
      vertexShader: VERT, fragmentShader: FRAG,
    });
    var sol = maille(new T3.PlaneGeometry(2 * HS, 2 * HS), mat);
    sol.rotation.x = -PI / 2;
    g.add(sol);
    // Bord du terrain : rail sombre, fine ligne de lumière à l'intérieur.
    var L = { mat: [], lum: [], ventilos: [] }, E = HS + 0.12, l = 2 * HS + 0.48;
    [[0, -E, l, 0.24], [0, E, l, 0.24], [-E, 0, 0.24, l], [E, 0, 0.24, l]].forEach(function (p) {
      L.mat.push([boite(p[2], 0.22, p[3]), M(p[0], 0.11, p[1]), 0x1b2126]);
    });
    var N = HS + 0.02;
    [[0, -N, 2 * HS, 0.04], [0, N, 2 * HS, 0.04], [-N, 0, 0.04, 2 * HS], [N, 0, 0.04, 2 * HS]].forEach(function (p) {
      L.lum.push([boite(p[2], 0.05, p[3]), M(p[0], 0.23, p[1]), A.melange(te[1], 0x000000, 0.35)]);
    });
    // Composants.
    for (var n = 0; n < pl.ob.length; n += 6) {
      var f = COMPOSANTS[O.OBJETS[pl.ob[n + 5]]], x = pl.ob[n + 1] / 1000, z = pl.ob[n + 2] / 1000;
      if (!f) continue;
      if (pl.ob[n] === 0) f(L, x, z, pl.ob[n + 3] / 1000, pl.ob[n + 4] / 1000);
      else f(L, x, z, (pl.ob[n + 3] - 120) / 1000);
    }
    var solide = maille(A.fusion(L.mat), A.matiere(0xffffff, { vertexColors: true, bord: 0.4, teinteBord: A.melange(te[1], 0xffffff, 0.5) }));
    g.add(solide);
    if (L.lum.length) g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    var ventilos = [];
    L.ventilos.forEach(function (v) {
      var pales = [];
      for (var k = 0; k < 7; k++) pales.push([boite(v[3] * 0.82, 0.03, v[3] * 0.32), M(Math.cos(k * PI * 2 / 7) * v[3] * 0.48, 0, Math.sin(k * PI * 2 / 7) * v[3] * 0.48, 0.32, -k * PI * 2 / 7, 0), 0x2f3138]);
      var m = maille(A.fusion(pales), A.matiere(0xffffff, { vertexColors: true, bord: 0.5 }), v[0], v[1], v[2]);
      g.add(m); ventilos.push(m);
    });
    return {
      groupe: g, mat: mat, props: props,
      maj: function (t) { for (var k = 0; k < ventilos.length; k++) ventilos[k].rotation.y = -t * 5.5; },
      liberer: function () {
        g.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
        mat.uniforms.uBase.value.dispose(); props.net.dispose(); props.doux.dispose(); mat.dispose();
      },
    };
  };

  // --- Autour du terrain : la carte continue dans le noir ------------------------------------------------
  // Une grande plaque (vernis, pistes et pastilles en carrelage), de grands composants posés au-delà du
  // terrain, des diodes qui clignotent. R : demi-côté du plus grand terrain.
  var texDehors = null;
  function textureDehors() {
    if (texDehors) return texDehors;
    texDehors = A.toile(512, function (c, n) {
      c.fillStyle = '#081210'; c.fillRect(0, 0, n, n);
      var k, d = n / 16;
      for (k = 0; k < 2600; k++) { c.fillStyle = hash(k * 3 + 1) > 0.5 ? 'rgba(90,160,140,0.06)' : 'rgba(0,0,0,0.25)'; c.fillRect(hash(k * 7) * n, hash(k * 11 + 5) * n, 2, 2); }
      c.lineCap = 'round'; c.lineJoin = 'round';
      for (k = 0; k < 46; k++) {
        var x = Math.floor(hash(k * 13 + 2) * 16) * d + d / 2, y = Math.floor(hash(k * 17 + 9) * 16) * d + d / 2;
        c.strokeStyle = hash(k + 300) > 0.7 ? 'rgba(190,140,80,0.55)' : 'rgba(150,110,65,0.35)'; c.lineWidth = hash(k + 900) > 0.6 ? 5 : 2.5;
        c.beginPath(); c.moveTo(x, y);
        for (var s = 0; s < 4; s++) {
          var dir = Math.floor(hash(k * 29 + s) * 8), lg = (1 + Math.floor(hash(k * 31 + s) * 4)) * d;
          x += [1, -1, 0, 0, 1, 1, -1, -1][dir] * lg; y += [0, 0, 1, -1, 1, -1, 1, -1][dir] * lg;
          c.lineTo(x, y);
        }
        c.stroke();
        c.fillStyle = 'rgba(200,160,90,0.7)'; c.beginPath(); c.arc(x, y, 5, 0, PI * 2); c.fill();
        c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, 2, 0, PI * 2); c.fill();
      }
    }, { repete: [14, 14] });
    texDehors.anisotropy = 4;
    return texDehors;
  }
  D.environnement = function (R) {
    var g = new T3.Group();
    var plaque = maille(new T3.PlaneGeometry(240, 240), new T3.MeshLambertMaterial({ map: textureDehors(), color: 0x9fb0b0 }));
    plaque.rotation.x = -PI / 2; plaque.position.y = -0.02; g.add(plaque);
    // Grands composants autour du terrain (jamais dessus) : rangées, à des distances variées.
    var L = { mat: [], lum: [], diodes: [] };
    for (var k = 0; k < 70; k++) {
      var a = hash(k * 19 + 4) * PI * 2, d = R + 3.5 + hash(k * 23 + 1) * 34, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(x) < R + 2.2 && Math.abs(z) < R + 2.2) continue;
      var genre = Math.floor(hash(k * 37 + 2) * 6), s = 1 + hash(k * 41 + 7) * 2.2;
      if (genre === 0) { var h = s * 1.8; L.mat.push([cyl(s * 0.8, s * 0.8, h, 22), M(x, h / 2, z), hash(k) > 0.5 ? 0x1c2f52 : 0x3a1d20]); L.mat.push([cyl(s * 0.78, s * 0.8, 0.08, 22), M(x, h + 0.04, z), 0x8b949e]); }
      else if (genre === 1) { L.mat.push([boite(s * 2.4, 0.4, s * 2.4), M(x, 0.2, z, 0, a, 0), 0x121316]); L.lum.push([boite(s * 0.8, 0.02, s * 0.8), M(x, 0.41, z, 0, a, 0), 0x2a3a3a]); }
      else if (genre === 2) { for (var f = 0; f < 7; f++) L.mat.push([boite(0.12, s * 1.2, s * 2), M(x + (f - 3) * s * 0.3, s * 0.6, z), 0x5d6670]); }
      else if (genre === 3) { L.mat.push([boite(s * 3.2, s * 1.4, 0.3), M(x, s * 0.7, z, 0, a, 0), 0x0d2e20]); }
      else if (genre === 4) { L.mat.push([new T3.TorusGeometry(s * 0.7, s * 0.35, 10, 24), M(x, s * 0.35, z, PI / 2), 0x7a4220]); }
      else { L.mat.push([cyl(s * 0.5, s * 0.5, s * 2.6, 16), M(x, s * 0.5, z, 0, a, PI / 2), 0x223a30]); }
      L.diodes.push([x + s * 0.6, 0.5 + hash(k * 5) * s, z + s * 0.6, [0xff3355, 0x33ff99, 0x3d8bff, 0xffc533][k % 4]]);
    }
    var solide = maille(A.fusion(L.mat), A.matiere(0xffffff, { vertexColors: true, bord: 0.25, teinteBord: 0x6fd0c0 }));
    g.add(solide);
    if (L.lum.length) g.add(maille(A.fusion(L.lum), new T3.MeshBasicMaterial({ vertexColors: true })));
    var diodes = new T3.InstancedMesh(new T3.SphereGeometry(0.09, 8, 6), new T3.MeshBasicMaterial({ color: 0xffffff }), L.diodes.length);
    L.diodes.forEach(function (p, i) { diodes.setMatrixAt(i, M(p[0], p[1], p[2])); diodes.setColorAt(i, new T3.Color(p[3])); });
    g.add(diodes);
    // Lueurs couchées sous les diodes (taches de lumière sur la plaque).
    var lr = L.diodes.map(function (p) { return [new T3.PlaneGeometry(1, 1), M(p[0], 0.01, p[2], -PI / 2, 0, 0, 1.6, 1.6, 1), A.melange(0x000000, p[3], 0.22)]; });
    var lueurs = maille(A.fusion(lr, { uv: true }), additif(0xffffff, { map: A.halo(), vertexColors: true }));
    g.add(lueurs);
    return {
      groupe: g,
      maj: function (t) {
        var c = new T3.Color();
        for (var i = 0; i < L.diodes.length; i++) {
          var allume = Math.sin(t * (1.3 + hash(i * 3) * 2.5) + i) > -0.3;
          diodes.setColorAt(i, c.setHex(allume ? L.diodes[i][3] : 0x111111));
        }
        if (diodes.instanceColor) diodes.instanceColor.needsUpdate = true;
      },
    };
  };

  // --- Drone -------------------------------------------------------------------------------------------
  // Moyeu et dôme, quatre bras, quatre hélices dans leur carénage ; anneau lumineux et diodes au bout des
  // bras à la couleur de l'équipe ; lueur au sol ; pinceau (cercle de la largeur de la trace) ; ombre.
  var texHelice = null;
  function textureHelice() {
    if (texHelice) return texHelice;
    texHelice = A.toile(128, function (c, n) {
      var m = n / 2;
      var gr = c.createRadialGradient(m, m, 0, m, m, m);
      gr.addColorStop(0, 'rgba(200,215,225,0.3)'); gr.addColorStop(0.9, 'rgba(160,175,190,0.16)'); gr.addColorStop(1, 'rgba(160,175,190,0)');
      c.fillStyle = gr; c.beginPath(); c.arc(m, m, m, 0, PI * 2); c.fill();
      for (var k = 0; k < 2; k++) {
        c.save(); c.translate(m, m); c.rotate(k * PI);
        var g2 = c.createLinearGradient(0, 0, m, 0);
        g2.addColorStop(0, 'rgba(230,240,245,0.85)'); g2.addColorStop(1, 'rgba(230,240,245,0.05)');
        c.fillStyle = g2; c.beginPath(); c.moveTo(0, -4); c.quadraticCurveTo(m * 0.6, -14, m * 0.95, -3); c.lineTo(m * 0.95, 5); c.quadraticCurveTo(m * 0.5, 8, 0, 5); c.fill();
        c.restore();
      }
    });
    texHelice.center.set(0.5, 0.5);
    return texHelice;
  }
  D.textureHelice = textureHelice;
  var geoDrone = null;
  function formesDrone() {
    if (geoDrone) return geoDrone;
    var corps = [], leds = [], helices = [];
    corps.push([cyl(0.13, 0.15, 0.07, 18), M(0, 0, 0), 0x2c3038]);
    corps.push([new T3.SphereGeometry(0.1, 16, 8, 0, PI * 2, 0, PI / 2), M(0, 0.03, 0, 0, 0, 0, 1, 0.75, 1), 0x3c424c]);
    corps.push([boite(0.08, 0.035, 0.05), M(0, -0.045, 0.1), 0x15171b]);
    corps.push([new T3.SphereGeometry(0.022, 10, 8), M(0, -0.045, 0.13), 0x0a0b0e]);
    leds.push([new T3.TorusGeometry(0.15, 0.014, 6, 32), M(0, 0, 0, PI / 2), 0xffffff]);
    for (var k = 0; k < 4; k++) {
      var a = PI / 4 + k * PI / 2, bx = Math.cos(a), bz = Math.sin(a);
      corps.push([boite(0.2, 0.03, 0.035), M(bx * 0.19, 0, bz * 0.19, 0, -a, 0), 0x22252c]);
      corps.push([cyl(0.035, 0.04, 0.07, 12), M(bx * 0.3, 0.01, bz * 0.3), 0x1b1d22]);
      corps.push([new T3.TorusGeometry(0.115, 0.012, 6, 28), M(bx * 0.3, 0.035, bz * 0.3, PI / 2), 0x3a3f48]);
      leds.push([new T3.SphereGeometry(0.022, 8, 6), M(bx * 0.42, 0.0, bz * 0.42), 0xffffff]);
      helices.push([new T3.CircleGeometry(0.108, 24), M(bx * 0.3, 0.05, bz * 0.3, -PI / 2), 0xffffff]);
    }
    geoDrone = { corps: A.fusion(corps), leds: A.fusion(leds), helices: A.fusion(helices, { uv: true }) };
    return geoDrone;
  }
  var matCorps = null;
  D.drone = function () {
    var f = formesDrone();
    if (!matCorps) matCorps = A.matiere(0xffffff, { vertexColors: true, bord: 0.55, teinteBord: 0xbfe8ff });
    var g = new T3.Group(), corps = new T3.Group();
    g.add(corps);
    var coque = maille(f.corps, matCorps); corps.add(coque);
    var leds = maille(f.leds, new T3.MeshBasicMaterial({ color: 0xffffff })); corps.add(leds);
    var helices = maille(f.helices, new T3.MeshBasicMaterial({ map: textureHelice(), transparent: true, depthWrite: false, side: T3.DoubleSide }));
    corps.add(helices);
    // Au sol : ombre, lueur, pinceau.
    var ombre = maille(new T3.PlaneGeometry(0.9, 0.9), new T3.MeshBasicMaterial({ map: A.halo(), color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false }));
    ombre.rotation.x = -PI / 2; ombre.position.y = 0.012; ombre.renderOrder = 1; g.add(ombre);
    var lueur = maille(new T3.PlaneGeometry(1, 1), additif(0xffffff, { map: A.halo(), opacity: 0.5 }));
    lueur.rotation.x = -PI / 2; lueur.position.y = 0.016; lueur.renderOrder = 2; g.add(lueur);
    var pinceau = maille(new T3.RingGeometry(0.9, 1, 56), additif(0xffffff, { opacity: 0.55, side: T3.DoubleSide }));
    pinceau.rotation.x = -PI / 2; pinceau.position.y = 0.02; pinceau.renderOrder = 3; g.add(pinceau);
    return { g: g, corps: corps, leds: leds, helices: helices, ombre: ombre, lueur: lueur, pinceau: pinceau, px: 0, pz: 0, cap: 0, inclX: 0, inclZ: 0, couleur: -1 };
  };

  // --- Processeur ---------------------------------------------------------------------------------------
  // Boîtier noir à pattes dorées posé sur son socle ; au centre, le cœur allumé (couleur du pirate, ou blanc
  // bleuté quand il est libre) ; anneaux au sol : le compte d'une seconde (blanc) et la recharge (couleur).
  var geoPuce = null;
  D.puce = function () {
    if (!geoPuce) {
      var l = [], s = 1.3;
      l.push([boite(s, 0.16, s), M(0, 0.1, 0), 0x16171a]);
      l.push([boite(s * 0.92, 0.03, s * 0.92), M(0, 0.195, 0), 0x202227]);
      l.push([boite(s * 0.5, 0.04, s * 0.5), M(0, 0.2, 0), 0xb08a3a]);
      for (var k = 0; k < 9; k++) {
        var o = (k - 4) * s * 0.105;
        l.push([boite(0.06, 0.05, 0.22), M(o, 0.04, s / 2 + 0.06), 0xc9a24a]); l.push([boite(0.06, 0.05, 0.22), M(o, 0.04, -s / 2 - 0.06), 0xc9a24a]);
        l.push([boite(0.22, 0.05, 0.06), M(s / 2 + 0.06, 0.04, o), 0xc9a24a]); l.push([boite(0.22, 0.05, 0.06), M(-s / 2 - 0.06, 0.04, o), 0xc9a24a]);
      }
      geoPuce = A.fusion(l);
    }
    var g = new T3.Group();
    g.add(maille(geoPuce, A.matiere(0xffffff, { vertexColors: true, bord: 0.35, teinteBord: 0xfff0c0 })));
    var coeur = maille(boite(0.42, 0.05, 0.42), new T3.MeshBasicMaterial({ color: 0xffffff }), 0, 0.225, 0); g.add(coeur);
    var halo = maille(new T3.PlaneGeometry(3.4, 3.4), additif(0xffffff, { map: A.halo(), opacity: 0.5 }));
    halo.rotation.x = -PI / 2; halo.position.y = 0.03; halo.renderOrder = 2; g.add(halo);
    var compte = maille(new T3.RingGeometry(0.98, 1.1, 48, 1, PI / 2, PI * 2), additif(0xffffff, { opacity: 0.95, side: T3.DoubleSide }));
    compte.rotation.x = -PI / 2; compte.position.y = 0.04; compte.renderOrder = 3; g.add(compte);
    var recharge = maille(new T3.RingGeometry(1.16, 1.24, 48, 1, PI / 2, PI * 2), additif(0xffffff, { opacity: 0.8, side: T3.DoubleSide }));
    recharge.rotation.x = -PI / 2; recharge.position.y = 0.04; recharge.renderOrder = 3; g.add(recharge);
    var colonne = maille(cyl(0.42, 0.6, 2.6, 20, true), additif(0xffffff, { map: textureColonne(), opacity: 0.3, side: T3.DoubleSide }));
    colonne.position.y = 1.3; colonne.renderOrder = 4; g.add(colonne);
    return { g: g, coeur: coeur, halo: halo, compte: compte, recharge: recharge, colonne: colonne };
  };
  // Montre une part f (0 à 1) d'un anneau (RingGeometry de 48 segments, une rangée).
  D.partAnneau = function (m, f) {
    var n = Math.max(0, Math.min(48, Math.round(f * 48)));
    m.geometry.setDrawRange(0, n * 6);
    m.visible = n > 0;
  };

  // --- Surtension : un éclair qui flotte ------------------------------------------------------------------
  D.eclair = function () {
    var g = new T3.Group(), haut = new T3.Group();
    g.add(haut);
    // L'éclair : une silhouette plate en zigzag (tournée vers la caméra par la scène), cœur presque blanc
    // devant une silhouette plus grande d'un bleu électrique.
    function silhouette(s, couleur, z) {
      // Haut : un parallélogramme penché ; bas : une pointe. Les deux se chevauchent au milieu.
      var p = [-0.08, 0.55, 0.24, 0.55, 0.06, 0.06, -0.08, 0.55, 0.06, 0.06, -0.24, 0.06, -0.10, 0.12, 0.28, 0.12, -0.18, -0.62];
      var v = [];
      for (var i = 0; i < p.length; i += 2) v.push(p[i] * s, p[i + 1] * s, z);
      var geo = new T3.BufferGeometry();
      geo.setAttribute('position', new T3.Float32BufferAttribute(v, 3));
      return maille(geo, new T3.MeshBasicMaterial({ color: couleur, side: T3.DoubleSide, transparent: true, depthWrite: false }));
    }
    var eclair = new T3.Group();
    eclair.add(silhouette(1.42, 0x1fb8ff, -0.01));
    eclair.add(silhouette(1.15, 0xf2ffff, 0.01));
    haut.add(eclair);
    var halo = maille(new T3.PlaneGeometry(1.9, 1.9), additif(0x8ff4ff, { map: A.halo(), opacity: 0.85 }));
    g.add(halo);                                   // tourné vers la caméra par la scène, à la hauteur de l'éclair
    var sol = maille(new T3.RingGeometry(0.5, 0.62, 40), additif(0x8ff4ff, { opacity: 0.7, side: T3.DoubleSide }));
    sol.rotation.x = -PI / 2; sol.position.y = 0.03; sol.renderOrder = 3; g.add(sol);
    var tache = maille(new T3.PlaneGeometry(2.2, 2.2), additif(0x5fd8ff, { map: A.halo(), opacity: 0.45 }));
    tache.rotation.x = -PI / 2; tache.position.y = 0.025; tache.renderOrder = 2; g.add(tache);
    var colonne = maille(cyl(0.14, 0.32, 2.4, 14, true), additif(0x8ff4ff, { map: textureColonne(), opacity: 0.45, side: T3.DoubleSide }));
    colonne.position.y = 1.2; g.add(colonne);
    return { g: g, haut: haut, eclair: eclair, halo: halo, sol: sol, tache: tache, colonne: colonne };
  };

  // --- Balayage de sécurité : mur de lumière qui parcourt la bande ----------------------------------------
  var texMur = null;
  function textureMur() {
    if (texMur) return texMur;
    texMur = A.toile(128, function (c, n) {
      var gr = c.createLinearGradient(0, n, 0, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, n, n);
      for (var k = 0; k < 9; k++) { c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, n * (0.1 + k * 0.1), n, 2); }
    });
    return texMur;
  }
  // Colonnes de lumière (puce prête, éclair) : vive au pied, effacée en haut.
  var texColonne = null;
  function textureColonne() {
    if (texColonne) return texColonne;
    texColonne = A.toile(64, function (c, n) {
      var gr = c.createLinearGradient(0, n, 0, 0);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = gr; c.fillRect(0, 0, n, n);
    });
    return texColonne;
  }
  D.faisceau = function () {
    var g = new T3.Group();
    var mur = maille(new T3.PlaneGeometry(1, 1), additif(0x9ff0ff, { map: textureMur(), opacity: 0.85, side: T3.DoubleSide }));
    mur.position.y = 0.5; mur.renderOrder = 5; g.add(mur);
    // Deux bornes de part et d'autre de la bande, au bord du terrain : elles clignotent pendant l'annonce.
    var bornes = [];
    for (var k = 0; k < 4; k++) {
      var b = new T3.Group();
      b.add(maille(boite(0.3, 0.5, 0.3), A.matiere(0x2a2e36, { bord: 0.3 }), 0, 0.25, 0));
      var lampe = maille(new T3.SphereGeometry(0.13, 12, 8), new T3.MeshBasicMaterial({ color: 0xff3344 }), 0, 0.58, 0);
      b.add(lampe); b.lampe = lampe;
      var halo = maille(new T3.PlaneGeometry(1.3, 1.3), additif(0xff3344, { map: A.halo(), opacity: 0.7 }), 0, 0.58, 0);
      b.add(halo); b.halo = halo;
      g.add(b); bornes.push(b);
    }
    return { g: g, mur: mur, bornes: bornes };
  };
})();
