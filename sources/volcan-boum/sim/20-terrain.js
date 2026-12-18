
  // --- Terrain ------------------------------------------------------------------
  // Le sol = la forme de la carte, rognée par l'effondrement (e.er) et la marée (e.mt), moins les
  // cratères (e.c : [x, y, rayon, x, y, rayon, …]). Tout le reste en est déduit, à l'identique
  // sur chaque appareil (texture du sol, grille des robots).

  // Forme de la carte d'une manche, à l'échelle de l'île. po : angle des ponts (sur 64).
  function geometrie(e, alea) {
    var s = e.s, b = CARTES[e.ca];
    var g = { t: e.ca, ri: div(b.ri * s, 1024), ro: div(b.ro * s, 1024), ri2: 0, ro2: 0, pw: 0, po: 0 };
    if (e.ca === 2) {
      g.ri2 = div(b.ri2 * s, 1024); g.ro2 = div(b.ro2 * s, 1024); g.pw = div(b.pont * s, 1024); g.po = alea(16);
    }
    return g;
  }

  // Rayon extérieur de l'île (avant effondrement).
  function rayonIle(e) { return e.g.t === 2 ? e.g.ro2 : e.g.ro; }

  // Le point (x, y) est-il dans la forme de la carte, avec une marge m vers l'intérieur ?
  function surForme(e, x, y, m) {
    var g = e.g, er = e.er + m, d2 = x * x + y * y, a, b;
    if (g.t !== 2) {
      a = g.ri + er; b = g.ro - er - e.mt;
      return b > a && d2 >= a * a && d2 <= b * b;
    }
    a = g.ri + er; b = g.ro - er;
    if (b > a && d2 >= a * a && d2 <= b * b) return true;
    a = g.ri2 + er; b = g.ro2 - er - e.mt;
    if (b > a && d2 >= a * a && d2 <= b * b) return true;
    var hw = g.pw - er;                     // ponts : 4 bandes du petit anneau au grand
    if (hw <= 0) return false;
    var lmin = (g.ro - 128) * 1024, lmax = (g.ri2 + 128) * 1024, h = hw * 1024;
    for (var j = 0; j < 4; j++) {
      var dd = (g.po + j * 16) & 63, c = cs(dd), s = sn(dd);
      var le = x * c + y * s;
      if (le < lmin || le > lmax) continue;
      var tr = y * c - x * s;
      if (tr <= h && tr >= -h) return true;
    }
    return false;
  }

  // Le point est-il du sol (forme moins cratères), avec une marge m ?
  function sol(e, x, y, m) {
    if (!surForme(e, x, y, m)) return false;
    var c = e.c;
    for (var i = 0; i < c.length; i += 3) {
      var r = c[i + 2] + m, dx = x - c[i], dy = y - c[i + 1];
      if (dx * dx + dy * dy < r * r) return false;
    }
    return true;
  }

  // Cratères proches d'un point (rayon de recherche) : liste gardée dans un tampon de travail,
  // remplie à chaque appel (jamais d'un appel à l'autre). solProche les utilise seuls.
  var PROCHES = new Int32Array(2048), nProches = 0;
  function cratereProches(e, x, y, rayon) {
    var c = e.c;
    nProches = 0;
    for (var i = 0; i < c.length && nProches < PROCHES.length; i += 3) {
      var r = rayon + c[i + 2] + 512, dx = x - c[i], dy = y - c[i + 1];
      if (dx * dx + dy * dy < r * r) PROCHES[nProches++] = i;
    }
  }
  function solProche(e, x, y, m) {
    if (!surForme(e, x, y, m)) return false;
    var c = e.c;
    for (var k = 0; k < nProches; k++) {
      var i = PROCHES[k], r = c[i + 2] + m, dx = x - c[i], dy = y - c[i + 1];
      if (dx * dx + dy * dy < r * r) return false;
    }
    return true;
  }

  // Point de sol au hasard (marge m) : tiré dans le carré de l'île, gardé s'il est du sol.
  function pointAuHasard(e, alea, m) {
    var R = rayonIle(e);
    for (var n = 0; n < C.essaisPlace; n++) {
      var x = alea(2 * R + 1) - R, y = alea(2 * R + 1) - R;
      if (sol(e, x, y, m)) return [x, y];
    }
    return null;
  }

  // Effondrement : chaque bord recule de 0,5 m par seconde (× échelle) à partir du tick e.te.
  function erosion(e, t) { return t >= e.te ? div((t - e.te) * C.effondrementVitesse * e.s, 20 * 1024) : 0; }

  // Marée de lave (solo) : le bord extérieur recule de 2 m pendant 5 s, toutes les 20 s, après 3 s d'annonce.
  // Renvoie [recul en U, annonce en cours (0 ou 1)].
  function maree(e, t) {
    var M = C.maree;
    if (!e.ma || t < M.debut) return 0;
    var p = (t - M.debut) % M.periode;
    if (p < M.annonce || p >= M.annonce + M.duree) return 0;
    var q = p - M.annonce, v = Math.min(q, M.duree - q, M.montee);
    return div(M.recul * v, M.montee);
  }
  // Phase de la marée pour l'affichage et les robots : 0 calme, 1 annonce, 2 haute.
  function phaseMaree(e, t) {
    var M = C.maree;
    if (!e.ma || t < M.debut) return 0;
    var p = (t - M.debut) % M.periode;
    return p < M.annonce ? 1 : p < M.annonce + M.duree ? 2 : 0;
  }
