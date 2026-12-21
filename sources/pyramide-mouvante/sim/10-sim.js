  /* Pyramide Mouvante — simulation, partie 2 : la partie.
     Repère : centre de la pyramide en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre. Le
     labyrinthe a N × N cases (N impair) de CELLULE unités : la case (u, v), u et v de −h à h (h = (N − 1) / 2),
     a pour centre (u × CELLULE, v × CELLULE). Les murs sont sur les bords des cases. On les repère en
     « demi-cases » (a, b) : une case est en (2u, 2v), le bord entre deux cases voisines a une coordonnée
     impaire et l'autre paire, un coin de case a les deux impaires. Pendant pas() et ordre(), le tick en cours
     de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }

  function evenement(e, type, a, b, c) {
    e.ne++;
    e.ev.push([e.ne, tick(e), type, a | 0, b | 0, c | 0]);
  }

  // Force d'un robot (1 à 5), 0 pour un vrai joueur.
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] | 0 : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 3;
  }

  // --- Le labyrinthe -------------------------------------------------------------------------------
  // Tout ce qui ne dépend que du labyrinthe et de sa taille (murs fixes, murs mobiles et leur chemin, colonnes,
  // trappes, départs, places des scarabées) est calculé une fois et gardé hors de l'état sous la clé
  // « labyrinthe:taille », comme une table : deux parties différentes dans la même mémoire ne se mélangent pas.
  // La place des murs mobiles, elle, est dans l'état (e.wp).
  var LABYS = {}, SEUIL_UTILE = 5;
  // Groupes de murs mobiles voulus : 2 dans le petit labyrinthe du duel (il n'y a pas la place pour 3).
  function groupesVoulus(ca, N) { return N <= 9 ? Math.min(2, FORMES[ca].mobiles) : FORMES[ca].mobiles; }
  // Hasard du tracé (fixé par la graine du labyrinthe : le même partout, jamais celui de la partie).
  function hasardTrace(s) {
    s = s >>> 0;
    return function (n) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return n > 1 ? (s >>> 8) % n : 0; };
  }
  // Les huit symétries du carré, en demi-cases : échange de a et b, puis changements de signe.
  function image(g, a, b) { if (g & 4) { var t = a; a = b; b = t; } return [g & 1 ? -a : a, g & 2 ? -b : b]; }
  function depuisBord(x, h) { return x >= 100 ? h - (x - 100) : x; }
  // Quart de tour (x, y) → (−y, x), r fois.
  function tourner(x, y, r) { for (var i = 0; i < (r & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }

  // Le labyrinthe est tracé plusieurs fois (le hasard du tracé change à chaque essai) : on garde le tracé qui a
  // tous ses groupes de murs mobiles et dont les murs mobiles comptent le plus (raccourci le plus long qu'ils
  // ouvrent ou ferment). Toujours le même résultat, partout.
  // tracer() fait un essai à chaque appel de pas() (le dessin prépare ainsi les labyrinthes des manches
  // suivantes par petits morceaux, pendant qu'on joue) ; labyrinthe() les fait tous d'un coup. Même résultat.
  function tracer(ca, N) {
    var cle = ca + ':' + N, mieux = null, note = -1, essai = 0;
    return {
      // Un essai de plus ; true quand le labyrinthe est rangé dans LABYS.
      pas: function () {
        if (LABYS[cle]) return true;
        var L = batir(ca, N, essai), petit = 99, somme = 0;
        for (var g = 0; g < L.utile.length; g++) { petit = Math.min(petit, L.utile[g]); somme += Math.min(L.utile[g], 12); }
        if (!L.utile.length) petit = 0;
        var n = L.G * 10000 + Math.min(petit, 12) * 100 + somme;
        if (n > note) { note = n; mieux = L; }
        essai++;
        if ((L.G >= groupesVoulus(ca, N) && petit >= SEUIL_UTILE) || essai >= 30) { LABYS[cle] = mieux; return true; }
        return false;
      },
    };
  }
  function labyrinthe(ca, N) {
    var cle = ca + ':' + N;
    if (LABYS[cle]) return LABYS[cle];
    var t = tracer(ca, N);
    while (!t.pas()) { /* essai suivant */ }
    return LABYS[cle];
  }
  function batir(ca, N, essai) {
    var def = FORMES[ca], h = (N - 1) >> 1, D = 2 * N + 1, DD = D * D, NC = N * N;
    var alea = hasardTrace(def.g * 7919 + N * 104729 + 12345 + essai * 7777);
    var m = [], i, j, a, b, g, u, v, t, im;
    function id(x, y) { return (y + N) * D + (x + N); }
    function dans(x, y) { return x >= -N && x <= N && y >= -N && y <= N; }
    function ci(x, y) { return (y + h) * N + (x + h); }
    // Bord intérieur (entre deux cases) ?
    function interieur(x, y) { return !!((x ^ y) & 1) && ((x & 1) ? x > -N && x < N && y >= -N && y <= N : y > -N && y < N && x >= -N && x <= N); }
    // Les deux cases de part et d'autre d'un bord intérieur.
    function deux(x, y) { return (x & 1) ? [ci((x - 1) >> 1, y >> 1), ci((x + 1) >> 1, y >> 1)] : [ci(x >> 1, (y - 1) >> 1), ci(x >> 1, (y + 1) >> 1)]; }
    for (i = 0; i < DD; i++) m.push(0);
    // Au départ, tous les bords sont des murs (le pourtour compris).
    for (b = -N; b <= N; b++) for (a = -N; a <= N; a++) if ((a ^ b) & 1) m[id(a, b)] = 1;
    var par = [];
    for (i = 0; i < NC; i++) par.push(i);
    function racine(x) { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }
    // Ouvre un bord et ses images par les huit symétries.
    function ouvrir(x, y) {
      for (var q = 0; q < 8; q++) {
        var p = image(q, x, y), s = deux(p[0], p[1]);
        m[id(p[0], p[1])] = 0;
        var r0 = racine(s[0]), r1 = racine(s[1]);
        if (r0 !== r1) par[r1] = r0;
      }
    }
    // Salles.
    var salles = [];
    for (i = 0; i < def.salles.length; i++) {
      var R = def.salles[i], u0 = depuisBord(R[0], h), v0 = depuisBord(R[1], h), u1 = depuisBord(R[2], h), v1 = depuisBord(R[3], h);
      if (u0 > u1) { t = u0; u0 = u1; u1 = t; }
      if (v0 > v1) { t = v0; v0 = v1; v1 = t; }
      salles.push(u0, v0, u1, v1);
      for (v = v0; v <= v1; v++) for (u = u0; u <= u1; u++) {
        if (u < u1) ouvrir(2 * u + 1, 2 * v);
        if (v < v1) ouvrir(2 * u, 2 * v + 1);
      }
    }
    // Murs mobiles, choisis avant le tracé. Un mur mobile glisse dans son alignement, de son bord de départ
    // au bord voisin, en passant par un coin : posé sur l'un, il ouvre l'autre. Chaque groupe est fait des huit
    // images d'un même mur (le labyrinthe reste symétrique), et ne croise aucun autre mur mobile. Le tracé
    // (arbre couvrant) se fait ensuite sans jamais compter sur un bord que parcourt un mur mobile : quelle que
    // soit leur place (même arrêtés à mi-chemin, ou tous à la fois), tout endroit reste relié à tout endroit,
    // et personne n'est jamais enfermé.
    // Nombre de cases reliées à la première quand seuls les bords « bloque » sont fermés (et le pourtour).
    var VU = [], FV = [];
    function relieesSans(bloque) {
      for (var x = 0; x < NC; x++) VU[x] = 0;
      var tete = 0, queue = 0;
      VU[0] = 1; FV[queue++] = 0;
      while (tete < queue) {
        var w = FV[tete++], wu = w % N - h, wv = ((w - (w % N)) / N) - h;
        for (var d = 0; d < 4; d++) {
          var du = d === 0 ? 1 : d === 1 ? -1 : 0, dv = d === 2 ? 1 : d === 3 ? -1 : 0, nu = wu + du, nv = wv + dv;
          if (nu < -h || nu > h || nv < -h || nv > h || bloque[id(2 * wu + du, 2 * wv + dv)]) continue;
          var n2 = ci(nu, nv);
          if (!VU[n2]) { VU[n2] = 1; FV[queue++] = n2; }
        }
      }
      return queue;
    }
    var mob = [], pris = {}, mobile = {}, groupes = 0, cand = [];
    for (b = -N; b <= N; b++) for (a = -N; a <= N; a++) {
      if (!interieur(a, b) || !m[id(a, b)]) continue;
      cand.push([a, b, 1]); cand.push([a, b, -1]);
    }
    for (i = cand.length - 1; i > 0; i--) { j = alea(i + 1); t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
    for (i = 0; i < cand.length && groupes < groupesVoulus(ca, N); i++) {
      a = cand[i][0]; b = cand[i][1]; var sg = cand[i][2];
      if (pris[id(a, b)]) continue;
      var e1, pp, q1, q2;
      if (a & 1) { e1 = [a, b + 2 * sg]; pp = [a, b + sg]; q1 = [a - 1, b + sg]; q2 = [a + 1, b + sg]; }
      else { e1 = [a + 2 * sg, b]; pp = [a + sg, b]; q1 = [a + sg, b - 1]; q2 = [a + sg, b + 1]; }
      if (!interieur(e1[0], e1[1]) || !m[id(e1[0], e1[1])] || !interieur(q1[0], q1[1]) || !interieur(q2[0], q2[1])) continue;
      // Les huit images : aucune ne doit en toucher une autre, ni un mur mobile déjà gardé (rôles : 1 bord
      // parcouru, 2 coin traversé, 3 bord qui reste ouvert au coin).
      var paires = [], vus = {}, ok = true, roles = {};
      for (g = 0; g < 8 && ok; g++) {
        var x0 = image(g, a, b), x1 = image(g, e1[0], e1[1]), xp = image(g, pp[0], pp[1]), r1 = image(g, q1[0], q1[1]), r2 = image(g, q2[0], q2[1]);
        var k1 = id(x0[0], x0[1]), k2 = id(x1[0], x1[1]), kp = id(xp[0], xp[1]), kr1 = id(r1[0], r1[1]), kr2 = id(r2[0], r2[1]);
        if (vus[k1 + ':' + k2]) continue;
        vus[k1 + ':' + k2] = 1;
        var liste = [[k1, 1], [k2, 1], [kp, 2], [kr1, 3], [kr2, 3]];
        for (j = 0; j < liste.length && ok; j++) {
          var kk = liste[j][0], ro = liste[j][1];
          if (ro < 3 && (pris[kk] || roles[kk])) ok = false;
          else if (ro === 3 && (pris[kk] === 1 || roles[kk] === 1 || roles[kk] === 2)) ok = false;
        }
        if (!ok) break;
        for (j = 0; j < liste.length; j++) if (!roles[liste[j][0]] || liste[j][1] < 3) roles[liste[j][0]] = liste[j][1];
        paires.push([x0[0], x0[1], x1[0], x1[1]]);
      }
      if (!ok || paires.length !== 8) continue;
      // Sans tous les bords des murs mobiles (ceux-ci compris), le quadrillage doit rester d'un seul tenant :
      // le tracé pourra alors tout relier sans eux.
      var essai = {};
      Object.keys(mobile).forEach(function (km) { essai[km] = 1; });
      for (j = 0; j < paires.length; j++) { essai[id(paires[j][0], paires[j][1])] = 1; essai[id(paires[j][2], paires[j][3])] = 1; }
      if (relieesSans(essai) !== NC) continue;
      Object.keys(roles).forEach(function (kr) { if (!pris[kr] || roles[kr] < pris[kr]) pris[kr] = roles[kr]; });
      for (j = 0; j < paires.length; j++) {
        mob.push(paires[j][0], paires[j][1], paires[j][2], paires[j][3], groupes);
        mobile[id(paires[j][0], paires[j][1])] = 1; mobile[id(paires[j][2], paires[j][3])] = 1;
      }
      groupes++;
    }
    // Arbre couvrant (Kruskal) sur les bords pris huit par huit, dans un ordre tiré au hasard du tracé, sans
    // les bords des murs mobiles.
    var reps = [];
    for (b = -N; b <= N; b++) for (a = -N; a <= N; a++) {
      if (!interieur(a, b) || mobile[id(a, b)]) continue;
      var k0 = id(a, b), mini = k0;
      for (g = 1; g < 8; g++) { im = image(g, a, b); if (id(im[0], im[1]) < mini) mini = id(im[0], im[1]); }
      if (mini === k0) reps.push([a, b]);
    }
    for (i = reps.length - 1; i > 0; i--) { j = alea(i + 1); t = reps[i]; reps[i] = reps[j]; reps[j] = t; }
    for (i = 0; i < reps.length; i++) {
      a = reps[i][0]; b = reps[i][1];
      if (!m[id(a, b)]) continue;
      var relie = false;
      for (g = 0; g < 8 && !relie; g++) { im = image(g, a, b); var s2 = deux(im[0], im[1]); if (racine(s2[0]) !== racine(s2[1])) relie = true; }
      if (relie) ouvrir(a, b);
    }
    // Tresse : des culs-de-sac s'ouvrent (boucles), selon la carte (un bord de mur mobile compte comme un mur).
    function murs(x, y) { return m[id(2 * x + 1, 2 * y)] + m[id(2 * x - 1, 2 * y)] + m[id(2 * x, 2 * y + 1)] + m[id(2 * x, 2 * y - 1)]; }
    var fond = [];
    for (v = 0; v <= h; v++) for (u = v; u <= h; u++) if (u || v) fond.push([u, v]);
    for (var tour = 0; tour < 2; tour++) {
      for (i = fond.length - 1; i > 0; i--) { j = alea(i + 1); t = fond[i]; fond[i] = fond[j]; fond[j] = t; }
      for (i = 0; i < fond.length; i++) {
        u = fond[i][0]; v = fond[i][1];
        if (murs(u, v) !== 3 || alea(100) >= def.tresse) continue;
        var l = [];
        var cotes4 = [[2 * u + 1, 2 * v], [2 * u - 1, 2 * v], [2 * u, 2 * v + 1], [2 * u, 2 * v - 1]];
        for (j = 0; j < 4; j++) if (interieur(cotes4[j][0], cotes4[j][1]) && m[id(cotes4[j][0], cotes4[j][1])] && !mobile[id(cotes4[j][0], cotes4[j][1])]) l.push(cotes4[j]);
        if (l.length) { var c4 = l[alea(l.length)]; ouvrir(c4[0], c4[1]); }
      }
    }
    // Colonnes : à chaque coin intérieur des salles dont les quatre bords sont ouverts (jamais au chemin d'un
    // mur mobile : ses bords comptent encore comme des murs ici).
    var cols = [], colonneEn = {};
    function dansSalle(x, y) {
      for (var s = 0; s < salles.length; s += 4) {
        for (var q = 0; q < 8; q++) {
          var p0 = image(q, 2 * salles[s], 2 * salles[s + 1]), p1 = image(q, 2 * salles[s + 2], 2 * salles[s + 3]);
          var xa = Math.min(p0[0], p1[0]), xb = Math.max(p0[0], p1[0]), ya = Math.min(p0[1], p1[1]), yb = Math.max(p0[1], p1[1]);
          if (x > xa && x < xb && y > ya && y < yb) return true;
        }
      }
      return false;
    }
    if (def.colonnes) {
      for (b = -N + 2; b <= N - 2; b += 2) for (a = -N + 2; a <= N - 2; a += 2) {
        if (m[id(a + 1, b)] || m[id(a - 1, b)] || m[id(a, b + 1)] || m[id(a, b - 1)] || pris[id(a, b)] || !dansSalle(a, b)) continue;
        cols.push(a, b); colonneEn[id(a, b)] = 1;
      }
    }
    // Les bords des murs mobiles ne sont pas des murs fixes : c'est le mur mobile qui les ferme.
    Object.keys(mobile).forEach(function (km) { m[km] = 0; });
    // Trappes des passages secrets : deux paires, chaque trappe reliée à celle d'en face.
    var dp = depuisBord(def.passages[1], h);
    var pas = def.passages[0] === 'axe' ? [[dp, 0], [-dp, 0], [0, dp], [0, -dp]] : [[dp, dp], [-dp, -dp], [-dp, dp], [dp, -dp]];
    // Départs : tous se déduisent l'un de l'autre par une symétrie du carré.
    var kd = h - 1, dep;
    if (N <= 9) dep = [[kd, kd], [-kd, -kd]];
    else if (N <= 11) dep = [[kd, kd], [-kd, kd], [-kd, -kd], [kd, -kd]];
    else {
      dep = [];
      for (var r = 0; r < 4; r++) { dep.push(tourner(kd, kd - 2, r)); dep.push(tourner(kd - 2, kd, r)); }
    }
    var interdit = {};
    for (i = 0; i < pas.length; i++) interdit[ci(pas[i][0], pas[i][1])] = 1;
    // Raccourci que donne chaque groupe : détour (en cases) entre les deux cases d'un de ses bords quand tous
    // les murs mobiles ferment tout (pour les essais et l'outil d'équilibre).
    var DI = [], FI = [], utile = [];
    function largeur(depuis) {
      for (var x = 0; x < NC; x++) DI[x] = -1;
      var tete = 0, queue = 0;
      DI[depuis] = 0; FI[queue++] = depuis;
      while (tete < queue) {
        var w = FI[tete++], wu = w % N - h, wv = ((w - (w % N)) / N) - h;
        var vois = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var d = 0; d < 4; d++) {
          var nu = wu + vois[d][0], nv = wv + vois[d][1];
          if (nu < -h || nu > h || nv < -h || nv > h) continue;
          var bord = id(2 * wu + vois[d][0], 2 * wv + vois[d][1]);
          if (m[bord] || mobile[bord]) continue;
          var n2 = ci(nu, nv);
          if (DI[n2] < 0) { DI[n2] = DI[w] + 1; FI[queue++] = n2; }
        }
      }
      return queue;
    }
    for (i = 0; i < mob.length; i += 40) {
      var s0 = deux(mob[i], mob[i + 1]), s1 = deux(mob[i + 2], mob[i + 3]);
      largeur(s0[0]); var u0 = DI[s0[1]];
      largeur(s1[0]);
      utile.push(Math.min(u0, DI[s1[1]]));
    }
    // Places des scarabées : les cases d'un huitième du labyrinthe (avec leurs images), sauf le centre (la
    // dalle), les trappes et les départs.
    var sp = [], depCase = {};
    for (i = 0; i < dep.length; i++) depCase[ci(dep[i][0], dep[i][1])] = 1;
    for (v = 0; v <= h; v++) for (u = v; u <= h; u++) {
      if (!u && !v) continue;
      var orb = [], vu = {}, mauvais = false;
      for (g = 0; g < 8; g++) {
        im = image(g, 2 * u, 2 * v);
        var cc = ci(im[0] >> 1, im[1] >> 1);
        if (interdit[cc] || depCase[cc]) mauvais = true;
        if (vu[cc]) continue;
        vu[cc] = 1;
        orb.push((im[0] >> 1) * CELLULE, (im[1] >> 1) * CELLULE);
      }
      if (!mauvais) sp.push(orb);
    }
    // Tables de recherche : le mur mobile dont un bord est la place de départ (de) ou d'arrivée (vers).
    var M = mob.length / 5, de = [], vers = [], mx0 = [], my0 = [], mx1 = [], my1 = [], mg = [], mv = [];
    for (i = 0; i < DD; i++) { de.push(-1); vers.push(-1); }
    for (i = 0; i < M; i++) {
      var o = i * 5;
      de[id(mob[o], mob[o + 1])] = i; vers[id(mob[o + 2], mob[o + 3])] = i;
      mx0.push(mob[o] * (CELLULE >> 1)); my0.push(mob[o + 1] * (CELLULE >> 1));
      mx1.push(mob[o + 2] * (CELLULE >> 1)); my1.push(mob[o + 3] * (CELLULE >> 1));
      mg.push(mob[o + 4]); mv.push(mob[o] & 1 ? 1 : 0);
    }
    var pasCase = [];
    for (i = 0; i < NC; i++) pasCase.push(-1);
    for (i = 0; i < pas.length; i++) pasCase[ci(pas[i][0], pas[i][1])] = i;
    var L = {
      ca: ca, N: N, h: h, D: D, HS: N * (CELLULE >> 1), m: m, mob: mob, M: M, G: groupes, mg: mg, mv: mv,
      mx0: mx0, my0: my0, mx1: mx1, my1: my1, de: de, vers: vers, utile: utile, cols: cols, pas: pas, pasCase: pasCase, dep: dep, sp: sp, salles: salles,
    };
    return L;
  }
  function lab(e) { return labyrinthe(e.ca, e.N); }
  function idBord(L, a, b) { return (b + L.N) * L.D + (a + L.N); }
  function caseDe(L, x) { var u = Math.floor((x + (CELLULE >> 1)) / CELLULE); return u < -L.h ? -L.h : u > L.h ? L.h : u; }
  function indiceCase(L, u, v) { return (v + L.h) * L.N + (u + L.h); }

  // Place d'un mur mobile (0 : sur son bord de départ, 1 000 : sur son bord d'arrivée).
  function centreMobile(L, w, p) { return [L.mx0[w] + Math.trunc((L.mx1[w] - L.mx0[w]) * p / 1000), L.my0[w] + Math.trunc((L.my1[w] - L.my0[w]) * p / 1000)]; }
  // Le bord (a, b) est-il fermé par un mur mobile à la place p ?
  function bordFerme(e, L, n) {
    if (L.m[n]) return true;
    var w = L.de[n];
    if (w >= 0 && e.wp[w] < 800) return true;
    w = L.vers[n];
    return w >= 0 && e.wp[w] > 200;
  }

  // --- Corps contre les murs ---------------------------------------------------------------------
  // Pousse le cercle (x, y, r) hors des murs (fixes et mobiles) et des colonnes. Résultat dans SORTIE : x, y,
  // et la normale du dernier contact (× 1024 ; 0, 0 sans contact). Deux passes : dans un coin rentrant, la
  // première poussée peut en faire toucher un second.
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function boite(cx, cy, hx, hy, r) {
    var x = SORTIE.x, y = SORTIE.y;
    var bx = borne(x, cx - hx, cx + hx), by = borne(y, cy - hy, cy + hy), dx = x - bx, dy = y - by;
    if (!dx && !dy) {
      // Le centre est dans la boîte : on sort par le côté le plus proche.
      var gx = hx - abs(x - cx), gy = hy - abs(y - cy);
      if (gx <= gy) { SORTIE.nx = x >= cx ? 1024 : -1024; SORTIE.ny = 0; SORTIE.x = cx + (SORTIE.nx > 0 ? hx + r : -hx - r); }
      else { SORTIE.ny = y >= cy ? 1024 : -1024; SORTIE.nx = 0; SORTIE.y = cy + (SORTIE.ny > 0 ? hy + r : -hy - r); }
      return;
    }
    var d2 = dx * dx + dy * dy;
    if (d2 >= r * r) return;
    var d = TR.racineEntiere(d2) || 1, nx = Math.trunc(dx * 1024 / d), ny = Math.trunc(dy * 1024 / d);
    SORTIE.nx = nx; SORTIE.ny = ny;
    SORTIE.x = bx + Math.trunc(dx * r / d) + (nx > 0 ? 1 : nx < 0 ? -1 : 0);
    SORTIE.y = by + Math.trunc(dy * r / d) + (ny > 0 ? 1 : ny < 0 ? -1 : 0);
  }
  function boiteBord(L, a, b, r) {
    if (a & 1) boite(a * (CELLULE >> 1), b * (CELLULE >> 1), MT, (CELLULE >> 1) + MT, r);
    else boite(a * (CELLULE >> 1), b * (CELLULE >> 1), (CELLULE >> 1) + MT, MT, r);
  }
  function boiteMobile(e, L, w, r) {
    var c = centreMobile(L, w, e.wp[w]);
    if (L.mv[w]) boite(c[0], c[1], MT, (CELLULE >> 1) + MT, r);
    else boite(c[0], c[1], (CELLULE >> 1) + MT, MT, r);
  }
  function sortir(e, L, x, y, r) {
    SORTIE.x = x; SORTIE.y = y; SORTIE.nx = 0; SORTIE.ny = 0;
    var N = L.N, i;
    for (var passe = 0; passe < 2; passe++) {
      var u = caseDe(L, SORTIE.x), v = caseDe(L, SORTIE.y);
      // Les murs fixes qui touchent les quatre coins de la case.
      for (var sx = -1; sx <= 1; sx += 2) for (var sy = -1; sy <= 1; sy += 2) {
        var pa = 2 * u + sx, pb = 2 * v + sy;
        if (pb - 1 >= -N && L.m[idBord(L, pa, pb - 1)]) boiteBord(L, pa, pb - 1, r);
        if (pb + 1 <= N && L.m[idBord(L, pa, pb + 1)]) boiteBord(L, pa, pb + 1, r);
        if (pa - 1 >= -N && L.m[idBord(L, pa - 1, pb)]) boiteBord(L, pa - 1, pb, r);
        if (pa + 1 <= N && L.m[idBord(L, pa + 1, pb)]) boiteBord(L, pa + 1, pb, r);
      }
      for (i = 0; i < L.M; i++) boiteMobile(e, L, i, r);
      for (i = 0; i < L.cols.length; i += 2) {
        var cx = L.cols[i] * (CELLULE >> 1), cy = L.cols[i + 1] * (CELLULE >> 1), dx = SORTIE.x - cx, dy = SORTIE.y - cy, rr = r + COLONNE_R, d2 = dx * dx + dy * dy;
        if (d2 >= rr * rr) continue;
        var d = TR.racineEntiere(d2) || 1;
        SORTIE.nx = Math.trunc(dx * 1024 / d); SORTIE.ny = Math.trunc(dy * 1024 / d);
        SORTIE.x = cx + Math.trunc(dx * rr / d) + (dx > 0 ? 1 : -1); SORTIE.y = cy + Math.trunc(dy * rr / d) + (dy > 0 ? 1 : -1);
      }
    }
    var H = L.HS - MT - r;
    if (SORTIE.x > H) { SORTIE.x = H; SORTIE.nx = -1024; } else if (SORTIE.x < -H) { SORTIE.x = -H; SORTIE.nx = 1024; }
    if (SORTIE.y > H) { SORTIE.y = H; SORTIE.ny = -1024; } else if (SORTIE.y < -H) { SORTIE.y = -H; SORTIE.ny = 1024; }
    return SORTIE;
  }
  // Le cercle (x, y, r) touche-t-il un mur ou une colonne ?
  function dansMur(e, L, x, y, r) {
    var s = sortir(e, L, x, y, r);
    return s.x !== x || s.y !== y;
  }
  // Peut-on aller tout droit de (x0, y0) à (x1, y1) sans toucher de mur (un cercle de rayon r) ?
  function vue(e, L, x0, y0, x1, y1, r) {
    var dx = x1 - x0, dy = y1 - y0, n = Math.trunc(TR.racineEntiere(dx * dx + dy * dy) / 250) + 1;
    for (var s = 1; s <= n; s++) if (dansMur(e, L, x0 + Math.trunc(dx * s / n), y0 + Math.trunc(dy * s / n), r)) return false;
    return true;
  }
  // Un explorateur contre les murs : il glisse le long, sans rebondir.
  function coller(e, L, c) {
    var s = sortir(e, L, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (s.nx || s.ny) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vy[c] * s.ny) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vy[c] -= Math.trunc(vn * s.ny / 1024); }
    }
  }

  // Départ de la place s (sur np8 places).
  function caseDepart(e, s) { var d = lab(e).dep[s % lab(e).dep.length]; return [d[0] * CELLULE, d[1] * CELLULE]; }
  // Quart de la pyramide où part la place s, et côté de la caméra (indice de direction, table du moteur à
  // 64 pas) : toujours dans l'axe des murs, le départ du joueur en bas de son écran.
  function quartPlace(np, s) { return np === 2 ? 2 * (s & 1) : np === 4 ? s & 3 : (s >> 1) & 3; }
  function dirPlace(np, s) { return (16 + 16 * quartPlace(np, s)) & 63; }

  // --- Corps : déplacement, charge et culbute ------------------------------------------------------
  function enCharge(e, c, k) { return k < e.ch[c]; }
  function enCulbute(e, c, k) { return k < e.cu[c]; }
  // Vitesse : un robot va moins vite selon sa force ; en carrière, l'explorateur 0 (la place du joueur)
  // va toujours à la vitesse d'un vrai joueur, même tenu par un robot (mesures de la difficulté).
  function vitesseMax(e, c) {
    var v = VMAX, f = forceDe(e, c);
    if (f && !(e.niv && c === 0)) v = Math.trunc(v * FORCES[f].v / 100);
    return v;
  }
  function bouger(e, c, k) {
    if (enCulbute(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * 13 / 16); e.vy[c] = Math.trunc(e.vy[c] * 13 / 16); }
    else if (!enCharge(e, c, k)) {
      var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
      e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
      e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
      if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 6 && abs(e.vy[c]) < 6) { e.vx[c] = 0; e.vy[c] = 0; }
    }
    // Jamais plus vite que la ruée, sur chaque axe (un explorateur ne traverse jamais un mur : voir chocs).
    e.vx[c] = borne(e.vx[c], -CHARGE_VIT, CHARGE_VIT); e.vy[c] = borne(e.vy[c], -CHARGE_VIT, CHARGE_VIT);
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }
  // Direction voulue (× 100) : celle de la croix, sinon celle où il regarde.
  function directionVoulue(e, c) {
    var dx = e.jx[c] || e.jy[c] ? e.jx[c] : e.dx[c], dy = e.jx[c] || e.jy[c] ? e.jy[c] : e.dy[c];
    if (!dx && !dy) dy = -100;
    return [dx, dy];
  }
  function lancerCharge(e, c, k) {
    var d = directionVoulue(e, c), l = TR.racineEntiere(d[0] * d[0] + d[1] * d[1]) || 1;
    e.vx[c] = Math.trunc(d[0] * CHARGE_VIT / l); e.vy[c] = Math.trunc(d[1] * CHARGE_VIT / l);
    e.dx[c] = Math.trunc(d[0] * 100 / l); e.dy[c] = Math.trunc(d[1] * 100 / l);
    e.ch[c] = k + CHARGE_DUREE; e.cr[c] = k + CHARGE_RECHARGE;
  }
  // Bousculé : b culbute dans le sens de la charge de a (u : direction × 1024).
  function culbuter(e, b, ux, uy, k) {
    e.cu[b] = k + CULBUTE; e.ch[b] = k; e.cr[b] = k + CULBUTE + ETOURDI;
    e.vx[b] = Math.trunc(ux * CULBUTE_VIT / 1024); e.vy[b] = Math.trunc(uy * CULBUTE_VIT / 1024);
  }

  // --- Scarabées -------------------------------------------------------------------------------------
  // Places de l'état : sv (0 libre, 1 posé, 2 en vol), sx, sy (où il est, ou se posera), sox, soy (d'où il a
  // été lâché), so (tick où il se pose).
  function placeLibre(e) { for (var s = 0; s < POOL; s++) if (!e.sv[s]) return s; return -1; }
  function auSol(e) { var n = 0; for (var s = 0; s < POOL; s++) if (e.sv[s]) n++; return n; }
  // Une volée : les huit images (ou quatre) d'une case tirée au hasard, loin des explorateurs.
  function apparaitre(e, L, alea, k) {
    for (var essai = 0; essai < 8; essai++) {
      var orb = L.sp[alea(L.sp.length)], n = orb.length >> 1, ok = true, i, s, c;
      if (POOL - auSol(e) < n + 16) return;
      for (i = 0; i < orb.length && ok; i += 2) {
        for (s = 0; s < POOL && ok; s++) if (e.sv[s] && abs(e.sx[s] - orb[i]) < 900 && abs(e.sy[s] - orb[i + 1]) < 900) ok = false;
        for (c = 0; c < e.nc && ok; c++) {
          if (!e.ac[c]) continue;
          var dx = e.px[c] - orb[i], dy = e.py[c] - orb[i + 1];
          if (dx * dx + dy * dy < LOIN * LOIN) ok = false;
        }
      }
      if (!ok) continue;
      var premiere = -1;
      for (i = 0; i < orb.length; i += 2) {
        s = placeLibre(e);
        if (premiere < 0) premiere = s;
        e.sv[s] = 1; e.sx[s] = orb[i]; e.sy[s] = orb[i + 1]; e.sox[s] = orb[i]; e.soy[s] = orb[i + 1]; e.so[s] = k;
      }
      evenement(e, EV_APPARU, premiere, n, 0);
      return;
    }
  }
  // Décalages des scarabées lâchés dans une même case (jamais plus de 55 cm du centre : loin des murs).
  var DECALAGES = [[0, 0], [420, -300], [-420, 300], [300, 420], [-300, -420], [450, 250], [-450, -250]];
  // c, bousculé, lâche ses scarabées (3 au plus) : ils volent vers sa case et les cases voisines où l'on peut
  // passer à cet instant (jamais à travers un mur, jamais sur une trappe ouverte), et ne se ramassent qu'une
  // fois posés.
  function lacher(e, L, c, k, alea) {
    var d = Math.min(LACHE, e.sc[c]);
    if (!d) return 0;
    var u = caseDe(L, e.px[c]), v = caseDe(L, e.py[c]), cases = [], trappes = !!(e.fl & F_PASSAGES), i;
    if (!trappes || L.pasCase[indiceCase(L, u, v)] < 0) cases.push([u, v, 0]);
    var VOIS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (i = 0; i < 4; i++) {
      var nu = u + VOIS[i][0], nv = v + VOIS[i][1];
      if (nu < -L.h || nu > L.h || nv < -L.h || nv > L.h) continue;
      if (trappes && L.pasCase[indiceCase(L, nu, nv)] >= 0) continue;
      if (!bordFerme(e, L, idBord(L, 2 * u + VOIS[i][0], 2 * v + VOIS[i][1]))) cases.push([nu, nv, 1]);
    }
    if (!cases.length) cases.push([u, v, 0]);
    var r0 = alea(cases.length), r1 = alea(DECALAGES.length), lache = 0;
    for (i = 0; i < d; i++) {
      var s = placeLibre(e);
      if (s < 0) break;
      var q = cases[(r0 + i) % cases.length], dc = DECALAGES[(r1 + 3 * i) % DECALAGES.length];
      e.sv[s] = 2; e.sox[s] = e.px[c]; e.soy[s] = e.py[c];
      e.sx[s] = q[0] * CELLULE + (q[2] ? dc[0] >> 1 : dc[0]); e.sy[s] = q[1] * CELLULE + (q[2] ? dc[1] >> 1 : dc[1]);
      e.so[s] = k + VOL;
      lache++;
    }
    e.sc[c] -= lache; e.nl[c] += lache;
    return lache;
  }
  function scarabees(e, L, k, alea) {
    var s, i;
    for (s = 0; s < POOL; s++) if (e.sv[s] === 2 && k >= e.so[s]) { e.sv[s] = 1; evenement(e, EV_POSE, s, 0, 0); }
    // On ramasse en passant dessus ; l'ordre des camps tourne à chaque tick (aucun numéro avantagé).
    for (i = 0; i < e.nc; i++) {
      var c = (i + k) % e.nc;
      if (!e.ac[c] || enCulbute(e, c, k)) continue;
      for (s = 0; s < POOL; s++) {
        if (e.sv[s] !== 1) continue;
        var dx = e.px[c] - e.sx[s], dy = e.py[c] - e.sy[s];
        if (dx * dx + dy * dy >= PRISE * PRISE) continue;
        e.sv[s] = 0; e.sc[c]++; e.pk[c]++; e.pkt[c]++;
        evenement(e, EV_PRIS, c, s, e.sc[c]);
      }
    }
    if (k >= e.sn) {
      e.sn = k + APPARITION - (APPARITION_ALEA >> 1) + alea(APPARITION_ALEA);
      if (auSol(e) < scarabeesMax(e.np8)) apparaitre(e, L, alea, k);
    }
  }

  // --- Murs mobiles, dalle, passages -------------------------------------------------------------------
  // Les murs d'un groupe vont vers la place que leur donne le groupe (e.gt) ; un mur qui toucherait un
  // explorateur attend sur place qu'il s'en aille, puis repart (il rattrape son groupe).
  function avancerMurs(e, L, k) {
    var arrive = false;
    for (var w = 0; w < L.M; w++) {
      var T = e.gt[L.mg[w]], p = e.wp[w];
      if (p === T) continue;
      var q = p < T ? Math.min(T, p + GLISSE_PAS) : Math.max(T, p - GLISSE_PAS), c0 = centreMobile(L, w, q), bloque = false;
      var hx = L.mv[w] ? MT : (CELLULE >> 1) + MT, hy = L.mv[w] ? (CELLULE >> 1) + MT : MT, r = PR + 20;
      for (var c = 0; c < e.nc && !bloque; c++) {
        if (!e.ac[c]) continue;
        var dx = e.px[c] - borne(e.px[c], c0[0] - hx, c0[0] + hx), dy = e.py[c] - borne(e.py[c], c0[1] - hy, c0[1] + hy);
        if (dx * dx + dy * dy < r * r) bloque = true;
      }
      if (bloque) continue;
      e.wp[w] = q;
      if (q === T) arrive = true;
    }
    if (arrive) e.gv++;
  }
  // Coulissements programmés : un groupe toutes les 6 s environ, annoncé 1 s avant.
  function programme(e, L, alea, k) {
    if (!(e.fl & F_MURS) || !L.G) return;
    if (e.ga < 0 && k >= e.gk - GLISSE_ANNONCE) {
      var g = e.gl < 0 || L.G < 2 ? alea(L.G) : (e.gl + 1 + alea(L.G - 1)) % L.G;
      e.ga = g;
      evenement(e, EV_ANNONCE, g, 0, 0);
    }
    if (e.ga >= 0 && k >= e.gk) {
      e.gt[e.ga] = 1000 - e.gt[e.ga]; e.gl = e.ga; e.ga = -1; e.gv++;
      e.gk = k + GLISSE_PERIODE - (GLISSE_ALEA >> 1) + alea(GLISSE_ALEA);
      evenement(e, EV_GLISSE, e.gl, 0, 0);
    }
  }
  // La dalle du centre : marcher dessus (y entrer) quand elle est levée fait coulisser tous les murs mobiles ;
  // elle s'enfonce, puis remonte DALLE_RECHARGE ticks plus tard. Le prochain coulissement programmé repart à
  // 6 s (celui qui était annoncé n'a pas lieu).
  function surDalle(e, c) { return abs(e.px[c]) <= DALLE_R && abs(e.py[c]) <= DALLE_R; }
  function dalle(e, L, k) {
    if (e.dk && k === e.dk) evenement(e, EV_DALLE_PRETE, 0, 0, 0);
    for (var i = 0; i < e.nc; i++) {
      var c = (i + k) % e.nc;
      if (!e.ac[c]) continue;
      var sur = surDalle(e, c) ? 1 : 0;
      if (sur && !e.dz[c] && k >= e.dk && L.G) {
        for (var g = 0; g < L.G; g++) e.gt[g] = 1000 - e.gt[g];
        e.gv++; e.dk = k + DALLE_RECHARGE; e.nd[c]++;
        if (e.ga >= 0) e.ga = -1;
        e.gk = k + GLISSE_PERIODE;
        evenement(e, EV_DALLE, c, 0, 0);
        evenement(e, EV_GLISSE, -1, 0, 0);
      }
      e.dz[c] = sur;
    }
  }
  // Passages secrets : entrer sur une trappe fait ressortir sur celle d'en face ; on ne repart pas dans l'autre
  // sens avant d'avoir quitté la trappe de sortie. Pas pendant une culbute.
  function trappeSous(L, x, y) {
    for (var t = 0; t < L.pas.length; t++) if (abs(x - L.pas[t][0] * CELLULE) <= PASSAGE_R && abs(y - L.pas[t][1] * CELLULE) <= PASSAGE_R) return t;
    return -1;
  }
  function passages(e, L, k) {
    for (var c = 0; c < e.nc; c++) {
      if (!e.ac[c]) continue;
      var t = trappeSous(L, e.px[c], e.py[c]);
      if (t < 0) { e.pz[c] = -1; continue; }
      if (e.pz[c] === t || enCulbute(e, c, k)) continue;
      var u = t ^ 1;
      e.px[c] = L.pas[u][0] * CELLULE; e.py[c] = L.pas[u][1] * CELLULE; e.pz[c] = u; e.np[c]++;
      evenement(e, EV_PASSAGE, c, t, u);
    }
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c, g, s;
    e.ca = e.mc[e.man];
    var L = lab(e), alea = TR.aleaDe(e);
    // Place de départ de chaque groupe de murs mobiles : tirée au hasard (les huit murs d'un groupe ensemble).
    e.gt = []; e.wp = [];
    for (g = 0; g < L.G; g++) e.gt.push(alea(2) * 1000);
    for (var w = 0; w < L.M; w++) e.wp.push(e.gt[L.mg[w]]);
    e.ga = -1; e.gk = 0; e.gl = -1; e.dk = 0; e.sn = 0; e.gv++;
    for (s = 0; s < POOL; s++) { e.sv[s] = 0; e.sx[s] = 0; e.sy[s] = 0; e.sox[s] = 0; e.soy[s] = 0; e.so[s] = 0; }
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.ch[c] = 0; e.cr[c] = 0; e.cu[c] = 0;
      e.sc[c] = 0; e.pk[c] = 0; e.nh[c] = 0; e.nl[c] = 0; e.pz[c] = -1; e.dz[c] = 0; e.np[c] = 0; e.nd[c] = 0;
      e.rk[c] = 0; e.rc[c] = 0; e.rq[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0; e.rs[c] = 0; e.rsx[c] = 0; e.rsy[c] = 0; e.rg[c] = -1;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      // Regarde vers le centre, dans l'axe des murs.
      if (abs(p[0]) >= abs(p[1])) { e.dx[c] = p[0] > 0 ? -100 : 100; e.dy[c] = 0; } else { e.dx[c] = 0; e.dy[c] = p[1] > 0 ? -100 : 100; }
    }
    for (var t = 0; t < CAMPS; t++) e.ms[t] = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k, alea) {
    var L = lab(e);
    e.ph = 1; e.t0 = k; e.tE = k + e.dur;
    e.gk = k + GLISSE_PREMIER; e.sn = k + APPARITION;
    apparaitre(e, L, alea, k); apparaitre(e, L, alea, k);
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  // Scarabées d'une équipe (ceux de ses explorateurs s'additionnent).
  function scarabeesEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.sc[c]; return n; }

  // Fin d'une manche : RANG_POINTS trophées par équipe qui a moins de scarabées (à égalité, le même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.ms[t] = equipePresente(e, t) ? scarabeesEquipe(e, t) : 0; e.rb[t] = e.ms[t]; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // --- Explorateurs -------------------------------------------------------------------------------------
  // a, en pleine charge, touche b (jamais un coéquipier : cibleTouchee les laisse passer).
  function toucher(e, L, a, b, k, alea) {
    var l = TR.racineEntiere(e.vx[a] * e.vx[a] + e.vy[a] * e.vy[a]) || 1, ux = Math.trunc(e.vx[a] * 1024 / l), uy = Math.trunc(e.vy[a] * 1024 / l);
    e.ch[a] = k; e.vx[a] = Math.trunc(e.vx[a] / 4); e.vy[a] = Math.trunc(e.vy[a] / 4);
    if (enCharge(e, b, k) && e.rcible === a) {
      // Deux charges de face : les deux culbutent, et chacun lâche ses scarabées.
      culbuter(e, a, -ux, -uy, k); culbuter(e, b, ux, uy, k);
      e.nh[a]++; e.nh[b]++;
      var la = lacher(e, L, a, k, alea), lb = lacher(e, L, b, k, alea);
      evenement(e, EV_DOUBLE, a, b, la + lb);
      return;
    }
    culbuter(e, b, ux, uy, k);
    e.nh[a]++;
    evenement(e, EV_CHOC, a, b, lacher(e, L, b, k, alea));
  }

  // L'adversaire le plus proche que la charge de a touche à ce tick (−1 : aucun). Les coéquipiers ne
  // l'arrêtent pas : jamais d'effet sur eux.
  function cibleTouchee(e, a, k) {
    var cible = -1, mieux = (2 * PR + TOUCHE) * (2 * PR + TOUCHE);
    for (var b = 0; b < e.nc; b++) {
      if (b === a || !e.ac[b] || enCulbute(e, b, k) || e.eq[b] === e.eq[a]) continue;
      var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
      if (d2 < mieux) { mieux = d2; cible = b; }
    }
    return cible;
  }

  function chocs(e, L, k, alea) {
    var a, b;
    // Les charges d'abord ; une charge touche au plus un explorateur. L'ordre des camps tourne à chaque tick.
    for (var i = 0; i < e.nc; i++) {
      a = (i + k) % e.nc;
      if (!e.ac[a] || !enCharge(e, a, k) || enCulbute(e, a, k)) continue;
      var cible = cibleTouchee(e, a, k);
      if (cible < 0) continue;
      e.rcible = enCharge(e, cible, k) ? cibleTouchee(e, cible, k) : -1;
      toucher(e, L, a, cible, k, alea);
    }
    e.rcible = -1;
    // Puis on écarte ceux qui se chevauchent (bousculade molle, sans culbute). L'écart d'un tick est borné à
    // ECART par explorateur : avec la ruée, un explorateur ne se déplace jamais de plus de 48 cm en un tick, si
    // bien qu'aucune poussée ne le fait passer de l'autre côté d'un mur (il faudrait 108 cm).
    var R2 = 4 * PR * PR;
    for (a = 0; a < e.nc; a++) { SX[a] = 0; SY[a] = 0; }
    for (a = 0; a < e.nc; a++) {
      if (!e.ac[a]) continue;
      for (b = a + 1; b < e.nc; b++) {
        if (!e.ac[b]) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;
        // Une charge traverse un coéquipier sans le pousser (jamais d'effet sur lui).
        if (e.eq[a] === e.eq[b] && (enCharge(e, a, k) || enCharge(e, b, k))) continue;
        var d = TR.racineEntiere(d2), nx, ny, rec;
        if (d < 1) { nx = a & 1 ? 1024 : 0; ny = a & 1 ? 0 : 1024; rec = PR; }
        else { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); rec = (2 * PR - d + 1) >> 1; }
        SX[a] -= Math.trunc(nx * rec / 1024); SY[a] -= Math.trunc(ny * rec / 1024);
        SX[b] += Math.trunc(nx * rec / 1024); SY[b] += Math.trunc(ny * rec / 1024);
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (rv >= 0) continue;
        var J = Math.trunc(-rv / 2);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
        if (-rv > 120) evenement(e, EV_BOUSCULE, a, b, 0);
      }
    }
    for (a = 0; a < e.nc; a++) { e.px[a] += borne(SX[a], -ECART, ECART); e.py[a] += borne(SY[a], -ECART, ECART); }
  }
  // Tables de calcul (hors de l'état : remises à zéro à chaque usage).
  var SX = [0, 0, 0, 0, 0, 0, 0, 0], SY = [0, 0, 0, 0, 0, 0, 0, 0], ECART = 100;

  // Places de départ : coéquipiers côte à côte (par équipe, puis par numéro).
  function placer(e) {
    var ordre = [], c;
    for (c = 0; c < e.n; c++) ordre.push(c);
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    for (var i = 0; i < e.n; i++) e.sd[ordre[i]] = i;
  }

  // --- Choix des équipes en ligne (bloc identique dans les trois jeux de fête : tester-jeux-de-fete le vérifie) ---
  // En ligne, dans un mode d'équipes (4 contre 4, 4 équipes de 2), avec au moins CHOIX_JOUEURS vrais joueurs
  // et au moins un robot, la partie commence par un court choix (phase PH_CHOIX, CHOIX ticks au plus) :
  // chaque joueur peut prendre la place d'un robot d'une autre équipe ([ORDRE_EQUIPE, équipe]) ou se dire
  // prêt ([ORDRE_PRET]). Quand tous les vrais joueurs sont prêts, ou au bout du temps, les places sont
  // refaites (placer) et la première manche se prépare. À 2 joueurs, pas de choix : les équipes (EQUIPES)
  // les mettent déjà ensemble. Les camps ne changent jamais (le moteur sait qui tient quel camp) : seules
  // les équipes (e.eq) s'échangent, entre un joueur et un robot, jamais entre deux joueurs.
  var PH_CHOIX = 4, CHOIX = 200, CHOIX_JOUEURS = 3, ORDRE_EQUIPE = 9, ORDRE_PRET = 10;
  function humain(e, c) { return !!e.ac[c] && !!e.ctl && e.ctl[c] === 0; }
  // Au départ (config.ctl : 0 pour un vrai joueur) : faut-il un choix ? Sans ctl, jamais.
  function choixAuDepart(e, config) {
    e.chx = [0, 0, 0, 0, 0, 0, 0, 0];
    if (e.niv || e.nt >= e.n || !Array.isArray(config.ctl)) return;
    var h = 0;
    for (var c = 0; c < e.nc; c++) if (config.ctl[c] === 0) h++;
    if (h >= CHOIX_JOUEURS && h < e.nc) { e.ph = PH_CHOIX; e.tf = CHOIX; }
  }
  // Le robot de l'équipe t qui cède sa place (le plus haut numéro), ou −1 si elle n'a que de vrais joueurs.
  function robotDEquipe(e, t) {
    for (var c = e.nc - 1; c >= 0; c--) if (e.ac[c] && e.eq[c] === t && !humain(e, c)) return c;
    return -1;
  }
  function choisirEquipe(e, camp, t) {
    if (e.ph !== PH_CHOIX || !humain(e, camp) || e.eq[camp] === t) return;
    var r = robotDEquipe(e, t);
    if (r < 0) return;
    e.eq[r] = e.eq[camp]; e.eq[camp] = t; e.chx[camp] = 0;
  }
  function direPret(e, camp) { if (e.ph === PH_CHOIX && humain(e, camp)) e.chx[camp] = 1; }
  function ordreChoixValide(e, o) {
    if (o[0] === ORDRE_EQUIPE) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < e.nt;
    return o.length === 1;
  }
  // Un pas de la phase de choix : fin quand tous les vrais joueurs sont prêts (un joueur parti est un robot).
  function pasChoix(e, k) {
    var h = 0, p = 0;
    for (var c = 0; c < e.nc; c++) if (humain(e, c)) { h++; if (e.chx[c]) p++; }
    if (k >= e.tf || p >= h) { placer(e); preparerManche(e, k); }
  }
  // --- Fin du choix des équipes ---

  // --- Contrat jel-sim -------------------------------------------------------------------------------
  function depart(graine, config) {
    config = config || {};
    var niv = entier(config.niv, 1, NIVEAUX.length, 0), L = niv ? NIVEAUX[niv - 1] : null;
    var mo = MODES.indexOf(config.mode), eqs, c, i;
    if (niv) eqs = L.eq ? L.eq.slice() : (function () { var l = []; for (var x = 0; x < L.n; x++) l.push(x); return l; })();
    else if (mo >= 0) eqs = EQUIPES[MODES[mo]].slice();
    else {
      // Sans mode (essais du robot de contrôle : { ctl: [a, b] }) : chacun pour soi entre les camps donnés.
      var n0 = entier(config.camps, 2, CAMPS, 0) || (Array.isArray(config.ctl) ? Math.max(2, Math.min(CAMPS, config.ctl.length)) : 2);
      eqs = []; for (c = 0; c < n0; c++) eqs.push(c);
    }
    var n = eqs.length, nt = 0;
    for (c = 0; c < n; c++) if (eqs[c] + 1 > nt) nt = eqs[c] + 1;
    var z = function (v, l) { var t = []; for (var x = 0; x < l; x++) t.push(v); return t; };
    var z8 = function (v) { return z(v, 8); };
    var np8 = n <= 2 ? 2 : n <= 4 ? 4 : 8;
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, N: taille(np8),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_TOUT,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, rcible: -1,
      wp: [], gt: [], ga: -1, gk: 0, gl: -1, gv: 0, dk: 0, sn: 0,
      sv: z(0, POOL), sx: z(0, POOL), sy: z(0, POOL), sox: z(0, POOL), soy: z(0, POOL), so: z(0, POOL),
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      ch: z8(0), cr: z8(0), cu: z8(0),
      sc: z8(0), pk: z8(0), nh: z8(0), nl: z8(0), pz: z8(-1), dz: z8(0), np: z8(0), nd: z8(0), pkt: z8(0), nb: z8(0),
      ms: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      rk: z8(0), rc: z8(0), rq: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0), rs: z8(0), rsx: z8(0), rsy: z8(0), rg: z8(-1),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Labyrinthes des manches : la carrière impose le sien ; en ligne, trois labyrinthes différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (l'explorateur 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Tenue des explorateurs : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function charger(e, c, k) {
    if (e.ph !== 1 || !(e.fl & F_CHARGE) || k < e.cr[c] || enCulbute(e, c, k) || enCharge(e, c, k)) return;
    lancerCharge(e, c, k);
    e.nb[c]++;
    evenement(e, EV_CHARGE, c, 0, 0);
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && !enCharge(e, camp, k) && !enCulbute(e, camp, k)) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) charger(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k, alea); }
    else if (e.ph === 1) {
      var L = lab(e);
      programme(e, L, alea, k);
      // Les murs d'abord (une charge ne touche jamais à travers un mur), puis les coups et les écarts, puis
      // les murs encore (un écart pousse un peu).
      for (c = 0; c < e.nc; c++) if (e.ac[c]) { bouger(e, c, k); coller(e, L, c); }
      chocs(e, L, k, alea);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) coller(e, L, c);
      avancerMurs(e, L, k);
      if (e.fl & F_PASSAGES) passages(e, L, k);
      if (e.fl & F_DALLE) dalle(e, L, k);
      scarabees(e, L, k, alea);
      for (c = 0; c < e.nc; c++) if (e.ac[c] && e.cu[c] === k) evenement(e, EV_DEBOUT, c, 0, 0);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Scarabées ramassés par une équipe (toutes manches) : départage les égalités.
  function ramasses(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.pkt[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis scarabées de toutes les manches, puis scarabées
  // ramassés) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = ramasses(e, t), b = ramasses(e, u);
    return a === b ? 0 : a > b ? 1 : -1;
  }

  function fin(e) {
    if (e.ph !== 3) return null;
    var gagnant = -1, egal = false;
    for (var t = 0; t < e.nt; t++) {
      if (!equipePresente(e, t)) continue;
      var d = gagnant < 0 ? 1 : devant(e, t, gagnant);
      if (d > 0) { gagnant = t; egal = false; } else if (d === 0) egal = true;
    }
    if (egal) gagnant = -1;
    var scores = [];
    for (var c = 0; c < e.nc; c++) scores.push(e.pt[e.eq[c]]);
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'temps' };
  }
