  // =============================================================================================
  // Carte de navigation des robots : points de passage posés sur les dessus des solides, reliés par
  // des liens vérifiés en faisant vraiment courir un corps avec la même physique (marche, chute, saut,
  // double saut, tremplin, portail). Bâtie une fois par arène, hors de l'état (cache), au premier besoin.
  // =============================================================================================

  var L_MARCHE = 0, L_CHUTE = 1, L_SAUT = 2, L_DOUBLE = 3, L_TREMPLIN = 4, L_PORTAIL = 5, L_ASCENSEUR = 6;
  // manœuvre d'un lien qui mène à un point spécial (1 tremplin, 2 portail, 3 pied d'un ascenseur)
  function lienSpecial(sp) { return sp === 1 ? L_TREMPLIN : sp === 2 ? L_PORTAIL : L_ASCENSEUR; }

  // Corps d'essai (jamais dans l'état).
  function corpsEssai(x, y, z) { return { x: x, y: y, z: z, vx: 0, vy: 0, vz: 0, s: 1, d2: 0, l: 0, pd: 0, tc: 0, tp: 0 }; }

  // Pilote un corps vers (bx, bz) pendant un pas : direction horizontale, avec ralenti à l'arrivée en l'air.
  function viser(c, bx, bz, out) {
    var dx = bx - c.x, dz = bz - c.z, d = F.sqrt(dx * dx + dz * dz);
    if (d < 0.05) { out[0] = 0; out[1] = 0; return d; }
    var k = 1;
    // en l'air près du but : on freine pour ne pas dépasser (contre-poussée)
    if (!c.s && d < 1.2) {
      var vproj = (c.vx * dx + c.vz * dz) / d;
      if (vproj > d * 4) k = -0.6;
    }
    out[0] = dx / d * k; out[1] = dz / d * k;
    return d;
  }

  // Essai d'un lien : départ du point a, but b, manœuvre m. Renvoie la durée (s) ou −1.
  var DIR = [0, 0];
  function essaiLien(A, a, b, m) {
    var c = corpsEssai(a.x, a.y, a.z), t = 0, max = m === L_MARCHE ? 2.2 : 3.2, sautFait = false;
    var cible = b.special ? 1.2 : 0.55;
    for (var i = 0; i < 70 && t < max; i++) {
      var d = viser(c, b.x, b.z, DIR);
      var saut = 0;
      if ((m === L_SAUT || m === L_DOUBLE) && !sautFait && c.s) { saut = 1; sautFait = true; }
      else if (m === L_DOUBLE && !c.s && !c.d2 && c.vy < 1.5) saut = 1;
      // corps posé, coincé contre un mur, sans saut à venir : le pas suivant redonnerait exactement le même
      // état (la physique ne dépend que de lui et de la direction visée) ; l'essai ne réussira jamais.
      // Arrêt aussitôt : même carte qu'en allant jusqu'au bout, un quart de calcul en moins dans les arènes fermées.
      var px = c.x, py = c.y, pz = c.z, pvx = c.vx, pvz = c.vz, coince = c.s && !saut && c.vy === 0;
      var ev = mouvoir(A, c, DIR[0], DIR[1], saut, TICK, 1);
      t += TICK;
      if (ev & 3) {
        // tremplin ou portail : réussi seulement si c'était le but
        if (b.special && dist2h(c.x, c.z, b.x, b.z) < 4 * 4) return t;
        if (b.special && (ev & 2)) return t;
        return -1;
      }
      if (ev & 32) return b.special === 3 && dist2h(c.x, c.z, b.x, b.z) < 4 * 4 ? t : -1;   // pris par un ascenseur
      if (A.dangers.length && dangerEn(A, c.x, c.y, c.z) >= 0) return -1;                    // jamais par la lave
      if (c.y < b.y - 1.2 && c.s) return -1;                 // tombé plus bas que le but
      if (c.y < A.vide) return -1;
      if (!b.special && c.s && d < cible && abs(c.y - b.y) < 0.4) return t;
      if (m === L_MARCHE && !c.s && c.y < a.y - 0.8 && c.y < b.y - 0.8) return -1;   // la marche ne doit pas tomber
      if (coince && ev === 0 && c.s && c.vy === 0 && c.x === px && c.y === py && c.z === pz && c.vx === pvx && c.vz === pvz && ((m !== L_SAUT && m !== L_DOUBLE) || sautFait)) return -1;
    }
    return -1;
  }

  // Où se pose un corps lancé par un tremplin, ou sorti d'un portail : point de navigation le plus proche
  // (ou le tremplin, le portail où il retombe : tremplins en chaîne).
  function arrivee(A, nav, c, pads, teles, ascs) {
    for (var i = 0; i < 120; i++) {
      var ax = c.x, ay = c.y, az = c.z;                    // avant le pas (un portail replace le corps)
      var ev = mouvoir(A, c, 0, 0, 0, TICK, 1);
      if (ev & 35 && i > 2) {
        var L = ev & 1 ? A.pads : ev & 2 ? A.teles : A.asc, ids = ev & 1 ? pads : ev & 2 ? teles : ascs, best = -1, bd = INF;
        var tp = !(ev & 1) && (ev & 2), qx = tp ? ax : c.x, qy = tp ? ay : c.y, qz = tp ? az : c.z;
        for (var j = 0; j < L.length; j++) { var dd = dist2h(qx, qz, L[j].x, L[j].z) + (qy - L[j].y) * (qy - L[j].y); if (dd < bd) { bd = dd; best = j; } }
        return best >= 0 && ids ? ids[best] : -1;
      }
      if (c.y < A.vide) return -1;
      if (A.dangers.length && dangerEn(A, c.x, c.y, c.z) >= 0) return -1;
      if (c.s && i > 0) break;
    }
    if (!c.s) return -1;
    return plusProche(A, nav, c.x, c.y, c.z, 2.2);
  }

  // Point de navigation le plus proche de (x, y, z) dans un rayon (sol au même niveau à 1,6 m près).
  // sansPortail : jamais l'entrée d'un portail (un but posé dessus téléporterait le robot à l'arrivée)
  function plusProche(A, nav, x, y, z, rmax, sansPortail) {
    var best = -1, bd = rmax * rmax, H = nav.H, T = nav.T;
    var cx = Math.floor((x - nav.o) / T), cz = Math.floor((z - nav.o) / T);
    var rc = Math.ceil(rmax / T);
    for (var j = cz - rc; j <= cz + rc; j++) for (var i = cx - rc; i <= cx + rc; i++) {
      if (i < 0 || j < 0 || i >= nav.n || j >= nav.n) continue;
      var L = H[j * nav.n + i];
      for (var q = 0; q < L.length; q++) {
        var p = nav.P[L[q]];
        if (sansPortail && p.special === 2) continue;
        var dy = p.y - y;
        if (dy > 1.0 || dy < -1.8) continue;
        var d = dist2h(x, z, p.x, p.z) + dy * dy * 0.5;
        if (d < bd) { bd = d; best = L[q]; }
      }
    }
    return best;
  }

  // force : sans fusion avec un point voisin (point miroir d'un point qui vient d'être posé)
  function ajouterPoint(nav, x, y, z, special, force) {
    var T = nav.T, cx = Math.floor((x - nav.o) / T), cz = Math.floor((z - nav.o) / T);
    if (cx < 0 || cz < 0 || cx >= nav.n || cz >= nav.n) return -1;
    var L = nav.H[cz * nav.n + cx];
    if (!special && !force) for (var q = 0; q < L.length; q++) {
      var p = nav.P[L[q]];
      if (dist2h(x, z, p.x, p.z) < 0.9 * 0.9 && abs(p.y - y) < 0.6) return L[q];
    }
    var id = nav.P.length;
    nav.P.push({ x: x, y: y, z: z, special: special || 0, v: [], m: [], c: [] });
    L.push(id);
    return id;
  }

  function lier(nav, a, b, m, t) {
    var P = nav.P[a];
    for (var i = 0; i < P.v.length; i++) if (P.v[i] === b) { if (t < P.c[i]) { P.c[i] = t; P.m[i] = m; } return; }
    P.v.push(b); P.m.push(m); P.c.push(t);
  }

  function horsNav(A, x, y, z) {
    for (var i = 0; i < A.hn.length; i++) { var h = A.hn[i]; if (x >= h[0] && x <= h[2] && z >= h[1] && z <= h[3] && y >= h[4]) return true; }
    return false;
  }

  // Un pilote peut-il se tenir là (dessus d'un solide, rien au-dessus, hors des zones exclues) ?
  function pointPose(A, x, y, z) {
    if (solSous(A, x, y + 0.05, z, 0.1, 0.6) > y + 0.01) return false;     // recouvert par autre chose
    if (A.dangers.length && dangerEn(A, x, y, z, R.rayon + 0.3) >= 0) return false;   // lave, acide, plasma
    if (dansColonne(A, x, y, z)) return false;                                         // gaine d'un ascenseur
    return libre(A, x, y + 0.02, z) && !horsNav(A, x, y, z);
  }
  function dansColonne(A, x, y, z) {
    for (var i = 0; i < A.asc.length; i++) {
      var a = A.asc[i], r = a.r + R.rayon + 0.3;
      if (dist2h(x, z, a.x, a.z) < r * r && y >= a.y - 0.4 && y < a.h + 0.7) return true;
    }
    return false;
  }

  // Carte des robots de chaque arène, bâtie une fois par appareil (et par Durable Object en partie relayée).
  // On la bâtit d'un coup (navDe) ou par morceaux (navPreparer, quelques points à la fois) : même ordre de
  // calcul, même carte au bit près. Le jeu en prépare un peu à chaque image dans les menus, pour qu'aucune
  // grande arène ne fige l'écran au début d'une démonstration ou d'un match.
  var NAVS = {}, NAVS_EN_COURS = {};
  function navDe(A) {
    if (!NAVS[A.id]) navPreparer(A, INF);
    return NAVS[A.id];
  }
  function navPrete(A) { return !!NAVS[A.id]; }
  // Avance la carte de A d'au plus `pas` points (étape 3, la plus longue) ; vrai quand elle est finie.
  function navPreparer(A, pas) {
    if (NAVS[A.id]) return true;
    var w = NAVS_EN_COURS[A.id];
    if (!w) w = NAVS_EN_COURS[A.id] = navCommencer(A);
    var fin = w.i + pas < w.N ? w.i + pas : w.N;
    for (; w.i < fin; w.i++) navLiensDe(A, w.nav, w.i, w.voisins);
    if (w.i < w.N) return false;
    navFinir(A, w);
    delete NAVS_EN_COURS[A.id];
    return true;
  }
  // Étapes 1 et 2 : les points.
  function navCommencer(A) {
    var b = A.borne + 12, T = 4, n = Math.ceil(2 * b / T), i;
    var nav = { o: -b, T: T, n: n, H: [], P: [] };
    for (i = 0; i < n * n; i++) nav.H.push([]);
    // 1. Points sur les dessus des solides (tous les 2,2 m environ, à 0,5 m des bords).
    for (i = 0; i < A.S.length; i++) {
      var s = A.S[i], w = s.x1 - s.x0, p = s.z1 - s.z0;
      if (w < 0.85 || p < 0.85) continue;
      var nx = Math.max(1, Math.round((w - 1) / 2.2) + 1), nz = Math.max(1, Math.round((p - 1) / 2.2) + 1);
      for (var a = 0; a < nx; a++) for (var c = 0; c < nz; c++) {
        var x = nx === 1 ? (s.x0 + s.x1) / 2 : s.x0 + 0.5 + (w - 1) * a / (nx - 1);
        var z = nz === 1 ? (s.z0 + s.z1) / 2 : s.z0 + 0.5 + (p - 1) * c / (nz - 1);
        var y = hautSous(s, x - R.rayon, x + R.rayon, z - R.rayon, z + R.rayon);
        if (!pointPose(A, x, y, z)) continue;
        var avant = nav.P.length;
        // les arènes sont symétriques par leur centre : le miroir d'un nouveau point est posé aussitôt, pour
        // que la carte soit la même des deux côtés (sinon la fusion des points voisins dépend de l'ordre)
        if (ajouterPoint(nav, x, y, z, 0) === avant && dist2h(x, z, -x, -z) >= 0.9 * 0.9 && pointPose(A, -x, y, -z)) ajouterPoint(nav, -x, y, -z, 0, true);
      }
    }
    // 2. Tremplins et portails : un point spécial à leur centre.
    var pads = [], teles = [];
    for (i = 0; i < A.pads.length; i++) pads.push(ajouterPoint(nav, A.pads[i].x, A.pads[i].y, A.pads[i].z, 1));
    for (i = 0; i < A.teles.length; i++) teles.push(ajouterPoint(nav, A.teles[i].x, A.teles[i].y, A.teles[i].z, 2));
    var ascs = [];
    for (i = 0; i < A.asc.length; i++) ascs.push(ajouterPoint(nav, A.asc[i].x, A.asc[i].y, A.asc[i].z, 3));
    return { nav: nav, pads: pads, teles: teles, ascs: ascs, N: nav.P.length, i: 0, voisins: [] };
  }
  // 3. Liens de marche et de chute, puis de saut depuis les points de bord : ceux du point i.
  function navLiensDe(A, nav, i, voisins) {
    var P = nav.P[i], T = nav.T, n = nav.n, j;
    if (P.special) return;
    var g = graviteEn(A, P.x, P.y + 0.9, P.z), portee = g < 1 ? 13 : 6.5, haut = g < 1 ? 7 : 2.3;
    voisins.length = 0;
    var cx0 = Math.floor((P.x - portee - nav.o) / T), cx1 = Math.floor((P.x + portee - nav.o) / T);
    var cz0 = Math.floor((P.z - portee - nav.o) / T), cz1 = Math.floor((P.z + portee - nav.o) / T);
    for (j = Math.max(0, cz0); j <= Math.min(n - 1, cz1); j++) for (var k = Math.max(0, cx0); k <= Math.min(n - 1, cx1); k++) {
      var L = nav.H[j * n + k];
      for (var q = 0; q < L.length; q++) if (L[q] !== i) voisins.push(L[q]);
    }
    voisins.sort(function (u, v) { return u - v; });
    var marches = 0;
    for (q = 0; q < voisins.length; q++) {
      var B = nav.P[voisins[q]], dh = dist2h(P.x, P.z, B.x, B.z), dy = B.y - P.y;
      if (dh < 3.4 * 3.4 && dy < 0.7 && dy > -0.7) {
        var t = essaiLien(A, P, B, L_MARCHE);
        if (t > 0) { lier(nav, i, voisins[q], B.special ? lienSpecial(B.special) : L_MARCHE, t); marches++; continue; }
      }
    }
    var bord = marches < 6;
    for (q = 0; q < voisins.length; q++) {
      B = nav.P[voisins[q]]; dh = dist2h(P.x, P.z, B.x, B.z); dy = B.y - P.y;
      if (dejaLie(P, voisins[q])) continue;
      if (B.special && dh < 2.6 * 2.6 && dy < 1.0 && dy > -2.5) {
        t = essaiLien(A, P, B, L_MARCHE);
        if (t > 0) { lier(nav, i, voisins[q], lienSpecial(B.special), t); continue; }
        t = essaiLien(A, P, B, L_SAUT);
        if (t > 0) { lier(nav, i, voisins[q], lienSpecial(B.special), t + 0.2); continue; }
        continue;
      }
      if (B.special || !bord || dh > portee * portee || dy > haut || dy < -10) continue;
      if (dy < -0.9 && dh < 5 * 5) {
        t = essaiLien(A, P, B, L_CHUTE);
        if (t > 0) { lier(nav, i, voisins[q], L_CHUTE, t); continue; }
      }
      if (dy < 1.2) {
        t = essaiLien(A, P, B, L_SAUT);
        if (t > 0) { lier(nav, i, voisins[q], L_SAUT, t + 0.15); continue; }
      }
      t = essaiLien(A, P, B, L_DOUBLE);
      if (t > 0) lier(nav, i, voisins[q], L_DOUBLE, t + 0.3);
    }
  }
  // Étapes 4 et 5 : sorties des tremplins, des portails et des ascenseurs, tas de la recherche de chemin.
  function navFinir(A, w) {
    var nav = w.nav, pads = w.pads, teles = w.teles, ascs = w.ascs, i, j;
    // 4. Sorties des tremplins et des portails.
    for (i = 0; i < pads.length; i++) {
      if (pads[i] < 0) continue;
      var pd = A.pads[i], cc = corpsEssai(pd.x, pd.y, pd.z);
      cc.vx = pd.vx; cc.vy = pd.vy; cc.vz = pd.vz; cc.s = 0; cc.pd = 0.6; cc.y += 0.05;
      var arr = arrivee(A, nav, cc, pads, teles, ascs);
      if (arr >= 0) lier(nav, pads[i], arr, L_TREMPLIN, pd.T + 0.2);
    }
    for (i = 0; i < teles.length; i++) {
      if (teles[i] < 0) continue;
      var tl = A.teles[i], ct = corpsEssai(tl.dx, tl.dy, tl.dz);
      ct.vx = F.sin(tl.dl) * 4; ct.vz = -F.cos(tl.dl) * 4; ct.s = 0; ct.tc = 0.6;
      var arr2 = arrivee(A, nav, ct, pads, teles, ascs);
      if (arr2 < 0) arr2 = plusProche(A, nav, tl.dx, tl.dy, tl.dz, 3);
      if (arr2 >= 0) lier(nav, teles[i], arr2, L_PORTAIL, 0.4);
    }
    // montée de chaque ascenseur jusqu'à sa sortie, puis là où le pilote retombe
    for (i = 0; i < ascs.length; i++) {
      if (ascs[i] < 0) continue;
      var as = A.asc[i], ca = corpsEssai(as.x, as.y, as.z), ta = 0, sorti = false;
      for (j = 0; j < 200 && !sorti; j++) {
        var eva = mouvoir(A, ca, 0, 0, 0, TICK, 1);
        ta += TICK;
        if (eva & 64) sorti = true;
        if (ca.y < A.vide) break;
      }
      if (!sorti) continue;
      var arr3 = arrivee(A, nav, ca, pads, teles, ascs);
      if (arr3 >= 0 && arr3 !== ascs[i]) lier(nav, ascs[i], arr3, L_ASCENSEUR, ta + 0.6);
    }
    nav.pads = pads; nav.teles = teles; nav.ascs = ascs;
    // 5. Tas de la recherche de chemin (réutilisés).
    nav.g = new Float64Array(nav.P.length);
    nav.f = new Float64Array(nav.P.length);
    nav.de = new Int32Array(nav.P.length);
    nav.vu = new Int32Array(nav.P.length);
    nav.tour = 0;
    nav.tas = [];
    NAVS[A.id] = nav;
  }
  function dejaLie(P, b) { for (var i = 0; i < P.v.length; i++) if (P.v[i] === b) return true; return false; }

  // Recherche de chemin (A*) : liste des points de a à b (a exclu), au plus 64 ; [] si a = b ; null si impossible.
  function chemin(nav, a, b, sansPortail) {
    if (a < 0 || b < 0) return null;
    if (a === b) return [];
    var P = nav.P, g = nav.g, f = nav.f, de = nav.de, vu = nav.vu, tas = nav.tas;
    if (++nav.tour > 2000000000) { nav.tour = 1; vu.fill(0); }
    var tour = nav.tour, B = P[b], V = R.vitesse;
    tas.length = 0;
    g[a] = 0; f[a] = F.sqrt(dist2(P[a].x, P[a].y, P[a].z, B.x, B.y, B.z)) / (V * 1.6); de[a] = -1; vu[a] = tour;
    tasPousser(tas, f, a);
    var fermes = 0;
    while (tas.length) {
      var u = tasTirer(tas, f);
      if (u === b) break;
      if (vu[u] === -tour) continue;
      vu[u] = -tour;
      if (++fermes > 4000) return null;
      var Pu = P[u];
      for (var i = 0; i < Pu.v.length; i++) {
        if (sansPortail && Pu.m[i] === L_PORTAIL) continue;
        var w = Pu.v[i], ng = g[u] + Pu.c[i];
        if (vu[w] === -tour) continue;
        if (vu[w] !== tour || ng < g[w]) {
          vu[w] = tour; g[w] = ng; de[w] = u;
          var Pw = P[w];
          f[w] = ng + F.sqrt(dist2(Pw.x, Pw.y, Pw.z, B.x, B.y, B.z)) / (V * 1.6);
          tasPousser(tas, f, w);
        }
      }
    }
    if (vu[b] !== tour && vu[b] !== -tour) return null;
    var l = [], x = b;
    while (x !== a && x >= 0 && l.length < 400) { l.push(x); x = de[x]; }
    l.reverse();
    return l.length > 64 ? l.slice(0, 64) : l;
  }
  // Tas binaire de nombres (clé f[x]) ; à égalité, le plus petit numéro d'abord (même ordre partout).
  function plusPetit(f, a, b) { return f[a] < f[b] || (f[a] === f[b] && a < b); }
  function tasPousser(t, f, x) {
    t.push(x);
    var i = t.length - 1;
    while (i > 0) { var p = (i - 1) >> 1; if (!plusPetit(f, t[i], t[p])) break; var w = t[i]; t[i] = t[p]; t[p] = w; i = p; }
  }
  function tasTirer(t, f) {
    var r = t[0], d = t.pop();
    if (t.length) {
      t[0] = d;
      var i = 0, n = t.length;
      for (;;) {
        var l = 2 * i + 1, m = i;
        if (l < n && plusPetit(f, t[l], t[m])) m = l;
        if (l + 1 < n && plusPetit(f, t[l + 1], t[m])) m = l + 1;
        if (m === i) break;
        var w = t[i]; t[i] = t[m]; t[m] = w; i = m;
      }
    }
    return r;
  }

  // Manœuvre du lien a → b (ou −1).
  function manoeuvre(nav, a, b) {
    if (a < 0) return L_MARCHE;
    var P = nav.P[a];
    for (var i = 0; i < P.v.length; i++) if (P.v[i] === b) return P.m[i];
    return -1;
  }
