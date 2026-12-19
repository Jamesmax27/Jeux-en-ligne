/*
 * 15-atelier : outils de dessin communs aux scènes 3D des jeux de fête (F.atelier).
 * - fusion() : plusieurs formes simples réunies en une seule, teintées sommet par sommet (un décor entier
 *   ou un personnage en un seul appel de dessin) ;
 * - matiere() : matière mate avec un liseré de lumière sur les bords (les formes rondes se détachent) ;
 * - rendu(), soleil() : ombres portées, coupées d'elles-mêmes sur un appareil lent (baisser(), rythme()),
 *   jamais en pleine manche (calme()) ;
 * - ciel() : voûte en dégradé ; toile() : image peinte par le code ; bruit(), relief() : hasard lissé ;
 * - foule() : des spectateurs par dizaines (deux formes répétées), qui sautillent et acclament.
 * Rien ici ne touche à la simulation : tout est de l'habillage, identique d'un appareil à l'autre ou non.
 */
(function () {
  'use strict';
  var F = window.FETE, T3 = F.T3, PI = Math.PI;
  var A = F.atelier = {};
  var tmp = new T3.Object3D(), coul = new T3.Color(), v3 = new T3.Vector3();

  // Qualité du dessin : 2 ordinateur, 1 téléphone ou tablette, 0 appareil lent (ni ombres ni foule animée).
  var tactile = false;
  try { tactile = window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (e) { tactile = false; }
  A.qualite = tactile || Math.min(window.innerWidth || 0, window.innerHeight || 0) < 500 ? 1 : 2;

  A.matrice = function (x, y, z, rx, ry, rz, sx, sy, sz) {
    tmp.position.set(x || 0, y || 0, z || 0); tmp.rotation.set(rx || 0, ry || 0, rz || 0);
    tmp.scale.set(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz);
    tmp.updateMatrix();
    return tmp.matrix.clone();
  };

  // Réunit des formes en une seule. liste : [forme, matrice ou null, teinte]. La teinte est un nombre
  // (0xrrggbb), ou une fonction (x, y, z, nx, ny, nz) → nombre appelée pour chaque sommet une fois placé
  // (dégradé de haut en bas, neige sur les faces tournées vers le ciel…). o.uv : garde les coordonnées d'image.
  A.fusion = function (liste, o) {
    var pos = [], nor = [], col = [], uv = [], idx = [], base = 0, avecUv = !!(o && o.uv);
    liste.forEach(function (x) {
      var g = x[0].clone();
      if (x[1]) g.applyMatrix4(x[1]);
      var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index, i, t = x[2];
      if (typeof t !== 'function') coul.setHex(t === undefined ? 0xffffff : t);
      for (i = 0; i < p.count; i++) {
        var px = p.getX(i), py = p.getY(i), pz = p.getZ(i), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
        if (typeof t === 'function') coul.setHex(t(px, py, pz, nx, ny, nz));
        pos.push(px, py, pz); nor.push(nx, ny, nz); col.push(coul.r, coul.g, coul.b);
        if (avecUv) uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      }
      if (ix) for (i = 0; i < ix.count; i++) idx.push(ix.getX(i) + base);
      else for (i = 0; i < p.count; i++) idx.push(i + base);
      base += p.count;
      g.dispose();
    });
    var r = new T3.BufferGeometry();
    r.setAttribute('position', new T3.Float32BufferAttribute(pos, 3));
    r.setAttribute('normal', new T3.Float32BufferAttribute(nor, 3));
    r.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
    if (avecUv) r.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2));
    r.setIndex(idx);
    return r;
  };
  // Mélange de deux teintes (nombres), f de 0 à 1.
  var cA = new T3.Color(), cB = new T3.Color();
  A.melange = function (a, b, f) { return cA.setHex(a).lerp(cB.setHex(b), f < 0 ? 0 : f > 1 ? 1 : f).getHex(); };

  // Hasard lissé : bruit(x, y) de 0 à 1, continu ; relief() en ajoute plusieurs tailles.
  function grain(a, b) { return F.hash((Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0); }
  A.bruit = function (x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var a = grain(xi, yi), b = grain(xi + 1, yi), c = grain(xi, yi + 1), d = grain(xi + 1, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  A.relief = function (x, y, tailles) {
    var s = 0, poids = 0, f = 1, p = 1;
    for (var i = 0; i < (tailles || 3); i++) { s += A.bruit(x * f + i * 17.3, y * f - i * 9.1) * p; poids += p; f *= 2.1; p *= 0.5; }
    return s / poids;
  };

  // Image peinte par le code. dessin(contexte, taille) ; o.repete : [nx, ny] (image posée en carrelage).
  A.toile = function (taille, dessin, o) {
    var cv = document.createElement('canvas'); cv.width = cv.height = taille;
    dessin(cv.getContext('2d'), taille);
    var t = new T3.CanvasTexture(cv);
    t.colorSpace = T3.SRGBColorSpace;
    if (o && o.repete) { t.wrapS = t.wrapT = 1000; t.repeat.set(o.repete[0], o.repete[1]); }   // 1000 : RepeatWrapping
    return t;
  };
  // Halo rond et doux (lanternes, lueurs, étincelles) : blanc au centre, transparent au bord.
  A.halo = function () {
    if (!A._halo) A._halo = A.toile(64, function (c, n) {
      var g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, n, n);
    });
    return A._halo;
  };

  // Matière mate. o.bord (0 à 1, 0.3 par défaut) : liseré clair sur les bords vus de biais ; o.teinteBord.
  // Les autres réglages vont tels quels à la matière (map, vertexColors, flatShading, emissive…).
  A.matiere = function (couleur, o) {
    o = Object.assign({}, o || {});
    var bord = o.bord === undefined ? 0.3 : o.bord, teinte = new T3.Color(o.teinteBord === undefined ? 0xffffff : o.teinteBord);
    delete o.bord; delete o.teinteBord;
    var m = new T3.MeshLambertMaterial(Object.assign({ color: couleur }, o));
    if (bord > 0) {
      m.onBeforeCompile = function (sh) {
        sh.uniforms.uBord = { value: bord }; sh.uniforms.uTeinteBord = { value: teinte };
        sh.fragmentShader = 'uniform float uBord;\nuniform vec3 uTeinteBord;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
          'float fBord = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n' +
          'outgoingLight += uTeinteBord * (uBord * fBord * fBord * fBord) * (0.3 + 0.7 * diffuseColor.rgb);\n#include <opaque_fragment>');
      };
      m.customProgramCacheKey = function () { return 'fete-bord'; };
    }
    return m;
  };
  A.lumiere = function (couleur, o) { return new T3.MeshBasicMaterial(Object.assign({ color: couleur }, o || {})); };

  // Ombres portées : à régler une fois sur le moteur de rendu, puis sur le soleil de la scène.
  A.rendu = function (renderer) {
    A._rendu = renderer;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = 1;                    // PCFShadowMap : bord adouci
  };
  // lum : DirectionalLight déjà orientée (sa position donne la direction) ; demi : demi-largeur du sol à couvrir.
  A.soleil = function (lum, demi, o) {
    o = o || {};
    var t = A.qualite > 1 ? 2048 : 1024, c = lum.shadow.camera, loin = o.distance || demi * 3;
    lum.position.normalize().multiplyScalar(loin);
    if (A._soleil !== lum) lum.castShadow = ombresVoulues();      // soleil déjà réglé : voir majOmbres()
    lum.shadow.mapSize.set(t, t);
    c.left = c.bottom = -demi; c.right = c.top = demi; c.near = 0.5; c.far = loin * 2 + demi; c.updateProjectionMatrix();
    lum.shadow.bias = -0.0006; lum.shadow.normalBias = o.normalBias === undefined ? 0.03 : o.normalBias;
    if (lum.shadow.map) { lum.shadow.map.dispose(); lum.shadow.map = null; }
    A._soleil = lum;
    majOmbres();
    return lum;
  };
  // Allumer ou couper les ombres portées change le programme de dessin de toutes les matières éclairées :
  // la carte graphique les recompile toutes d'un coup, et l'image gèle (0,2 s sur un ordinateur, une
  // seconde ou plus sur un téléphone). On ne le fait donc jamais pendant qu'on joue : la coupure décidée
  // en pleine manche attend un moment calme (menus, pause contre les robots, entracte, bilan), que
  // l'enveloppe signale à chaque image (calme()). Tout le reste des économies (foule, finesse de l'image)
  // s'applique tout de suite : rien n'y est recompilé.
  var calme = true, enAttente = false;
  function ombresVoulues() { return A.qualite > 0 && A.ombres; }
  function majOmbres() {
    var s = A._soleil;
    if (!s || s.castShadow === ombresVoulues()) { enAttente = false; return; }
    if (!calme) { enAttente = true; return; }
    enAttente = false;
    s.castShadow = ombresVoulues();
    A.prechauffer();
  }
  A.calme = function (oui) { calme = !!oui; if (calme && enAttente) majOmbres(); };
  // Prépare d'avance les programmes de dessin de toute la scène, objets cachés compris : appelé une fois la
  // scène bâtie, puis après chaque changement des ombres. Une forme qui n'apparaît qu'en pleine manche
  // (comète, bonus) n'est ainsi jamais compilée à ce moment-là, à condition que la scène en garde un
  // exemplaire caché (sinon ses programmes sont libérés quand la dernière disparaît).
  var prepa = { scene: null, camera: null };
  A.prechauffer = function (scene, camera) {
    if (scene) { prepa.scene = scene; prepa.camera = camera; }
    if (!A._rendu || !prepa.scene || !prepa.camera) return;
    try { A._rendu.compile(prepa.scene, prepa.camera); } catch (e) { /* tant pis : compilé au premier dessin */ }
  };
  // Les ombres portées sont-elles dessinées en ce moment ? (sinon : petites ombres rondes sous les personnages)
  A.sansOmbres = function () { return !(A._soleil && A._soleil.castShadow); };
  // Appareil lent : moins d'animations tout de suite, plus d'ombres portées au prochain moment calme
  // (true si quelque chose a été baissé).
  A.baisser = function () {
    if (A.qualite <= 0) return false;
    A.qualite = 0;
    majOmbres();
    return true;
  };

  // Appareil qui reste à 30 images par seconde (grand écran sur une carte graphique modeste, téléphone
  // moyen) : des images de 33 ms ne sont pas assez lentes pour S.lenteur (40 ms). Si plus de la moitié
  // des images dépassent 25 ms pendant 240 images de suite, on coupe les ombres portées, et elles seules
  // (la qualité ne change pas : foule et animaux restent animés). Appelé à chaque image par l'enveloppe.
  A.ombres = true;
  var rythme = { vues: 0, lentes: 0 };
  A.rythme = function (dtMs) {
    if (A.qualite < 1 || !A.ombres) return;
    rythme.vues++; if (dtMs > 25) rythme.lentes++;
    if (rythme.vues < 240) return;
    if (rythme.lentes > 120) { A.ombres = false; majOmbres(); }
    rythme.vues = rythme.lentes = 0;
  };

  // Voûte du ciel : dégradé du zénith (haut) à l'horizon, puis sous l'horizon (bas). Jamais dans la brume.
  A.ciel = function (haut, horizon, bas, rayon) {
    var m = new T3.ShaderMaterial({
      side: T3.BackSide, depthWrite: false, fog: false,
      uniforms: { uH: { value: new T3.Color(haut) }, uM: { value: new T3.Color(horizon) }, uB: { value: new T3.Color(bas === undefined ? horizon : bas) } },
      vertexShader: 'varying vec3 vP;\nvoid main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uH; uniform vec3 uM; uniform vec3 uB;\nvarying vec3 vP;\nvoid main() {\n  float h = normalize(vP).y;\n' +
        '  vec3 c = h > 0.0 ? mix(uM, uH, pow(h, 0.55)) : mix(uM, uB, pow(-h, 0.5));\n  gl_FragColor = vec4(c, 1.0);\n  #include <colorspace_fragment>\n}',
    });
    var d = new T3.Mesh(new T3.SphereGeometry(rayon || 300, 24, 12), m);
    d.frustumCulled = false; d.renderOrder = -10;
    return d;
  };

  // Foule : n spectateurs faits de deux formes répétées (le corps, teint sommet par sommet, et l'habit,
  // d'une couleur par spectateur). places : [{ x, y, z, cap, couleur, taille }].
  //   maj(t, dt)      à chaque image : petits sauts, chacun à son rythme ; plus haut pendant une acclamation
  //   acclamer(f, s)  f de 0 à 1, pendant s secondes ; couleur facultative : ceux de cette couleur sautent plus
  A.foule = function (geoCorps, geoHabit, places, o) {
    o = o || {};
    var n = places.length;
    var corps = new T3.InstancedMesh(geoCorps, o.matCorps || A.matiere(0xffffff, { vertexColors: true }), n);
    var habit = geoHabit ? new T3.InstancedMesh(geoHabit, o.matHabit || A.matiere(0xffffff), n) : null;
    var g = new T3.Group(); g.add(corps); if (habit) g.add(habit);
    corps.frustumCulled = false; if (habit) habit.frustumCulled = false;
    corps.castShadow = !!o.ombre; if (habit) habit.castShadow = false;
    corps.receiveShadow = false;
    var ardeur = 0, fin = 0, pour = -1, image = 0;
    function poser(t) {
      for (var i = 0; i < n; i++) {
        var p = places[i], h = F.hash(i * 13 + 7), h2 = F.hash(i * 29 + 3);
        var fort = ardeur * (pour < 0 || pour === p.couleur ? 1 : 0.35);
        var saut = Math.max(0, Math.sin(t * (5 + h * 3 + fort * 4) + h2 * 20));
        var y = saut * saut * ((o.saut || 0.1) * (0.35 + h * 0.4) + fort * (o.sautFort || 0.45));
        tmp.position.set(p.x, p.y + y, p.z);
        tmp.rotation.set(0, p.cap + Math.sin(t * 1.3 + h * 9) * 0.25, Math.sin(t * (3 + h * 2) + h2 * 7) * (0.06 + fort * 0.16));
        tmp.scale.setScalar(p.taille || 1);
        tmp.updateMatrix();
        corps.setMatrixAt(i, tmp.matrix); if (habit) habit.setMatrixAt(i, tmp.matrix);
      }
      corps.instanceMatrix.needsUpdate = true; if (habit) habit.instanceMatrix.needsUpdate = true;
    }
    function teindre(fn) {
      if (!habit) return;
      for (var i = 0; i < n; i++) { if (fn) places[i].couleur = fn(places[i], i); habit.setColorAt(i, coul.setHex(places[i].couleur === undefined ? 0xffffff : places[i].couleur)); }
      if (habit.instanceColor) habit.instanceColor.needsUpdate = true;
    }
    teindre(null);
    poser(0);
    return {
      groupe: g, n: n, teindre: teindre,
      maj: function (t) {
        if (ardeur > 0 && t > fin) { ardeur = Math.max(0, ardeur - 0.03); }
        image++;
        if (A.qualite <= 0 && image % 4) return;      // appareil lent : une image sur quatre
        poser(t);
      },
      acclamer: function (f, s, couleur, t) { ardeur = Math.max(ardeur, f); fin = (t || performance.now() / 1000) + (s || 1.2); pour = couleur === undefined ? -1 : couleur; },
    };
  };
  A.v3 = v3;
})();
