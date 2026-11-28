/*
 * Casse en Douce : du lieu bâti (simulation) aux maillages -> window.CED_MONDE
 *
 *   const monde = CED_MONDE.creer(moteur, N, JEL_SIM);
 *   monde.lots                un lot de géométrie fixe par pièce (murs, sol, plafond, meubles), plus façades et toits par étage
 *   monde.lumiereEn(etat, e, x, z, sortie)   lumière d'un point (pour ce qui bouge)
 *   monde.ombre(etat, e, x, z, sortie)       distances aux murs dans 128 directions (ombre d'une lumière mobile)
 *   monde.dessinerFixe(etat, vue)            pièces visibles ; vue : { e, x, z, t }
 *   monde.liberer()
 * Repère du rendu : x = x de la simulation, z = y de la simulation, y = hauteur.
 */
(function () {
  'use strict';
  var HC = 2.75;   // hauteur sous plafond
  var SOLS = {
    parquet: [1, 0.62, 0.44, 0.28], carrelage: [2, 0.8, 0.78, 0.74], moquette: [3, 0.42, 0.38, 0.5], beton: [4, 0.52, 0.52, 0.54], marbre: [5, 0.86, 0.84, 0.8],
    herbe: [6, 0.3, 0.5, 0.22], gravier: [7, 0.66, 0.62, 0.55], asphalte: [8, 0.24, 0.24, 0.27], dalles: [9, 0.62, 0.6, 0.57], terre: [4, 0.4, 0.32, 0.24],
    damier: [15, 0.9, 0.9, 0.87], metal: [16, 0.5, 0.53, 0.58], eau: [17, 0.1, 0.3, 0.4], tapis_rouge: [18, 0.52, 0.1, 0.13], toit: [19, 0.3, 0.3, 0.33],
    teck: [20, 0.62, 0.45, 0.28], lino: [24, 0.68, 0.72, 0.7], paves: [14, 0.52, 0.5, 0.47], vide: [0, 0.1, 0.1, 0.1],
  };
  var MURS = {
    platre: [24, 0.88, 0.86, 0.8], papier: [12, 0.78, 0.74, 0.62], lambris: [13, 0.56, 0.41, 0.28], brique: [11, 0.62, 0.3, 0.22], beton: [4, 0.62, 0.62, 0.62],
    pierre: [14, 0.66, 0.63, 0.58], carreaux: [21, 0.9, 0.93, 0.94], acier: [23, 0.62, 0.66, 0.7], boiserie: [13, 0.42, 0.28, 0.18], velours: [22, 0.46, 0.13, 0.17],
    coque: [24, 0.93, 0.94, 0.96], wagon: [25, 0.52, 0.38, 0.27], crepi: [4, 0.86, 0.8, 0.68],
  };
  var PAPIERS = [[0.78, 0.74, 0.62], [0.62, 0.72, 0.76], [0.74, 0.66, 0.7], [0.66, 0.74, 0.64], [0.8, 0.72, 0.6], [0.7, 0.7, 0.78]];
  var MOQUETTES = [[0.42, 0.38, 0.5], [0.36, 0.46, 0.5], [0.5, 0.36, 0.36], [0.4, 0.46, 0.38], [0.5, 0.46, 0.38]];

  function creer(moteur, N, sim) {
    var O = sim.outils, D = sim.donnees, A = D.A, OCC = D.OCC, HE = D.HE;
    var W = N.W, H = N.H, n = N.n, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    var MOD = window.CED_MODELES, h2 = MOD.h2;
    var facade = MURS[(N.plan && N.plan.facade) || 'crepi'];
    var toit = (N.plan && N.plan.toit) === 'tuile' ? [25, 0.52, 0.27, 0.2] : [19, 0.3, 0.3, 0.33];
    var volets = (N.plan && N.plan.volets) || null;
    var monde = { lots: [], N: N };

    function ext(k) { return k >= 0 && N.pieces[k].ext; }
    function compatible(p, k) { return p === k || (p >= 0 && k >= 0 && N.pieces[p].ext && N.pieces[k].ext); }
    // pénombre d'un point (0 à 100), sans traverser les murs
    function ambEn(e, k, x, z) {
      var gx = x - 0.5, gz = z - 0.5, x0 = Math.floor(gx), z0 = Math.floor(gz), fx = gx - x0, fz = gz - z0, s = 0, w = 0;
      for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) {
        var cx = x0 + i, cz = z0 + j;
        if (cx < 0 || cz < 0 || cx >= W || cz >= H) continue;
        var g = e * n + cz * W + cx, p = N.piece[g];
        if (!compatible(p, k)) continue;
        var ww = (i ? fx : 1 - fx) * (j ? fz : 1 - fz);
        s += ww * N.amb[g]; w += ww;
      }
      if (w > 0.001) return s / w;
      var cxx = Math.min(W - 1, Math.max(0, Math.floor(x))), czz = Math.min(H - 1, Math.max(0, Math.floor(z)));
      return N.amb[e * n + czz * W + cxx];
    }
    var occl = 1;
    function penombre(a, nx, ny, nz, dehors, L) {
      var lune = Math.min(a, 15) / 15, lamp = Math.max(0, a - 15) / 85;
      var hemi = 0.7 + 0.3 * ny;
      var dir = dehors ? Math.max(0, nx * -0.45 + ny * 0.5 + nz * -0.74) * 0.55 : 0;
      var b0 = ((dehors ? 0.03 + lune * 0.12 : 0.05 + lune * 0.3) * hemi + dir * lune * 0.42) * occl;
      L[0] = b0 * 0.55 + lamp * 1.25 * occl; L[1] = b0 * 0.7 + lamp * 1.05 * occl; L[2] = b0 * 1.0 + lamp * 0.7 * occl;
    }
    function lumiereFixe(k) {
      var P = N.pieces[k], y0 = P.e * HE, lums = P.lums.map(function (i) { return N.lumieres[i]; }).filter(function (l) { return !l.ext; });
      return function (x, y, z, nx, ny, nz, L) {
        penombre(ambEn(P.e, k, x, z), nx, ny, nz, P.ext, L);
        var r = 0, v = 0, b = 0;
        for (var i = 0; i < lums.length; i++) {
          var Lm = lums[i], dx = Lm.x - x, dy = y0 + Lm.z - y, dz = Lm.y - z, d2 = dx * dx + dy * dy + dz * dz, rr = Lm.r * 1.3;
          if (d2 >= rr * rr) continue;
          var d = Math.sqrt(d2), f = 1 - d2 / (rr * rr);
          f *= f;
          var nl = d > 0.001 ? (nx * dx + ny * dy + nz * dz) / d : 1;
          nl = nl > 0 ? nl * 0.72 + 0.28 : 0.28 * (1 + nl);
          var kk = Lm.i / 100 * 1.7 * f * nl * occl;
          r += kk; v += kk * 0.88; b += kk * 0.66;
        }
        L[3] = r; L[4] = v; L[5] = b;
      };
    }
    function lumiereDehors(e) {
      return function (x, y, z, nx, ny, nz, L) { penombre(13, nx, ny, nz, true, L); L[3] = L[4] = L[5] = 0; void e; };
    }

    var geos = [], geosExt = [];
    function geoDe(k) {
      if (!geos[k]) { geos[k] = moteur.geo(); geos[k].lumiere = lumiereFixe(k); }
      return geos[k];
    }
    function geoExt(e) {
      if (!geosExt[e]) { geosExt[e] = moteur.geo(); geosExt[e].lumiere = lumiereDehors(e); }
      return geosExt[e];
    }
    function teinteSol(P) {
      var s = SOLS[P.T.sol] || SOLS.beton;
      if (P.T.sol === 'moquette') { var m = MOQUETTES[Math.floor(h2(P.i * 0.731, 1) * MOQUETTES.length)]; return [s[0], m[0], m[1], m[2]]; }
      return s;
    }
    function teinteMur(P) {
      var s = MURS[P.T.mur] || MURS.platre;
      if (P.T.mur === 'papier') { var m = PAPIERS[Math.floor(h2(P.i * 0.417, 2) * PAPIERS.length)]; return [s[0], m[0], m[1], m[2]]; }
      return s;
    }

    // Face de mur vue depuis la case (x, z), côté d, de ya à yb (hauteurs absolues).
    function faceMur(g, x, z, d, ya, yb) {
      var x0, z0, x1, z1, nx = 0, nz = 0;
      if (d === 0) { x0 = x; z0 = z; x1 = x + 1; z1 = z; nz = 1; }
      else if (d === 2) { x0 = x + 1; z0 = z + 1; x1 = x; z1 = z + 1; nz = -1; }
      else if (d === 3) { x0 = x; z0 = z + 1; x1 = x; z1 = z; nx = 1; }
      else { x0 = x + 1; z0 = z; x1 = x + 1; z1 = z + 1; nx = -1; }
      var ym = ya + 1.1;
      if (yb - ya > 1.6 && ym < yb - 0.3) {
        occl = 0.82; var a = g.sommet(x0, ya, z0, nx, 0, nz), b = g.sommet(x1, ya, z1, nx, 0, nz);
        occl = 1; var c = g.sommet(x1, ym, z1, nx, 0, nz), dd = g.sommet(x0, ym, z0, nx, 0, nz);
        occl = 0.9; var e2 = g.sommet(x1, yb, z1, nx, 0, nz), f = g.sommet(x0, yb, z0, nx, 0, nz);
        occl = 1;
        g.tri(a, b, c); g.tri(a, c, dd); g.tri(dd, c, e2); g.tri(dd, e2, f);
      } else g.quad(x0, ya, z0, x1, ya, z1, x1, yb, z1, x0, yb, z0, nx, 0, nz);
    }
    // Milieu d'une arête (case, côté) et son axe.
    function milieuArete(x, z, d) {
      if (d === 0) return [x + 0.5, z, 0];
      if (d === 2) return [x + 0.5, z + 1, 0];
      if (d === 3) return [x, z + 0.5, 1];
      return [x + 1, z + 0.5, 1];
    }

    // --- 1. pièces : sols, plafonds, murs ---
    var e, x, z, d, k, g, i;
    for (e = 0; e < N.E; e++) {
      var y0 = e * HE;
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) {
        var gi = e * n + z * W + x;
        k = N.piece[gi];
        if (k < 0) continue;
        var P = N.pieces[k];
        g = geoDe(k);
        g.placer(0, 0, 0, 0); g.emissif(0);
        var sol = teinteSol(P), mur = P.ext ? facade : teinteMur(P), occ = N.occ[gi];
        var haut = P.ext || P.type === 'escalier' ? HE : HC;
        // sol
        if (P.type !== 'tremie' && occ !== OCC.RAMPE) {
          var ys = P.type === 'mer' || P.type === 'piscine' ? y0 - 0.3 : y0;
          g.couleur(sol[1], sol[2], sol[3]).matiere(sol[0]);
          g.quad(x, ys, z + 1, x + 1, ys, z + 1, x + 1, ys, z, x, ys, z, 0, 1, 0);
        }
        // plafond
        if (!P.ext && P.type !== 'escalier') {
          g.couleur(0.9, 0.89, 0.86).matiere(24);
          occl = 0.9;
          g.quad(x, y0 + HC, z, x + 1, y0 + HC, z, x + 1, y0 + HC, z + 1, x, y0 + HC, z + 1, 0, -1, 0);
          occl = 1;
        }
        // dalle sous un balcon ou une terrasse d'étage
        if (P.ext && e > N.sol && O.pieceEn(N, e - 1, x, z) < 0 || (P.ext && e > N.sol && ext(O.pieceEn(N, e - 1, x, z)))) {
          g.couleur(0.6, 0.6, 0.6).matiere(4);
          g.boite(x + 0.5, y0 - 0.12, z + 0.5, 1, 0.24, 1, 8 | 1 | 2 | 16 | 32);
        }
        // toit au-dessus d'une pièce sans rien dessus
        if (!P.ext && (e + 1 >= N.E || N.piece[(e + 1) * n + z * W + x] < 0)) {
          var gt = geoExt(e);
          gt.placer(0, 0, 0, 0); gt.couleur(toit[1], toit[2], toit[3]).matiere(toit[0]).emissif(0);
          gt.quad(x, y0 + HE + 0.12, z + 1, x + 1, y0 + HE + 0.12, z + 1, x + 1, y0 + HE + 0.12, z, x, y0 + HE + 0.12, z, 0, 1, 0);
          // rive du toit, là où il s'arrête
          for (var dr = 0; dr < 4; dr++) {
            var vx = x + DX[dr], vz = z + DY[dr], vk = vx < 0 || vz < 0 || vx >= W || vz >= H ? -1 : N.piece[e * n + vz * W + vx];
            if (vk >= 0 && !N.pieces[vk].ext && N.pieces[vk].type !== 'tremie') continue;
            gt.couleur(toit[1] * 0.7, toit[2] * 0.7, toit[3] * 0.7).matiere(0);
            if (dr === 0) gt.boite(x + 0.5, y0 + HE + 0.04, z - 0.14, 1.3, 0.2, 0.3); else if (dr === 2) gt.boite(x + 0.5, y0 + HE + 0.04, z + 1.14, 1.3, 0.2, 0.3);
            else if (dr === 3) gt.boite(x - 0.14, y0 + HE + 0.04, z + 0.5, 0.3, 0.2, 1.3); else gt.boite(x + 1.14, y0 + HE + 0.04, z + 0.5, 0.3, 0.2, 1.3);
          }
        }
        // murs
        for (d = 0; d < 4; d++) {
          var code = O.areteCode(N, e, x, z, d), v = O.pieceEn(N, e, x + DX[d], z + DY[d]);
          // coque : le flanc du bateau, du pont jusqu'à l'eau
          if (P.type !== 'mer' && v >= 0 && N.pieces[v].type === 'mer') { g.couleur(facade[1], facade[2], facade[3]).matiere(facade[0]); faceMur(g, x + DX[d], z + DY[d], (d + 2) & 3, y0 - 0.45, y0); }
          if (code === A.RIEN || code === A.BORD || code === A.HAIE || code === A.BAS || code === A.GARDE || code === A.GRILLE) continue;
          g.couleur(mur[1], mur[2], mur[3]).matiere(mur[0]);
          if (P.ext && !(v >= 0 && !N.pieces[v].ext)) continue;       // dehors : seulement la façade d'une pièce
          if (P.ext && e === N.sol && code !== A.PORTE) { g.couleur(facade[1] * 0.62, facade[2] * 0.6, facade[3] * 0.58).matiere(14); faceMur(g, x, z, d, y0, y0 + 0.55); g.couleur(mur[1], mur[2], mur[3]).matiere(mur[0]); if (code === A.MUR || code === A.MONTEE) faceMur(g, x, z, d, y0 + 0.55, y0 + haut); else { faceMur(g, x, z, d, y0 + 0.55, y0 + 0.9); faceMur(g, x, z, d, y0 + 2.1, y0 + haut); } }
          else if (code === A.MUR || code === A.MONTEE) faceMur(g, x, z, d, y0, y0 + haut);
          else if (code === A.VITRE || code === A.FEN) { faceMur(g, x, z, d, y0, y0 + 0.9); faceMur(g, x, z, d, y0 + 2.1, y0 + haut); }
          else if (code === A.PORTE) faceMur(g, x, z, d, y0 + 2.05, y0 + haut);
          // l'autre face, quand il n'y a rien derrière (façade d'un étage)
          if (!P.ext && v < 0 && e >= N.sol && x + DX[d] >= 0 && z + DY[d] >= 0 && x + DX[d] < W && z + DY[d] < H) {
            var gf = geoExt(e), od = (d + 2) & 3, fx = x + DX[d], fz = z + DY[d];
            gf.placer(0, 0, 0, 0); gf.couleur(facade[1], facade[2], facade[3]).matiere(facade[0]).emissif(0);
            if (code === A.MUR || code === A.MONTEE) faceMur(gf, fx, fz, od, y0, y0 + HE);
            else { faceMur(gf, fx, fz, od, y0, y0 + 0.9); faceMur(gf, fx, fz, od, y0 + 2.1, y0 + HE); }
          }
          // plinthe (dedans)
          if (!P.ext && (code === A.MUR || code === A.MONTEE || code === A.VITRE || code === A.FEN)) {
            var ma = milieuArete(x, z, d);
            g.couleur(mur[1] * 0.55, mur[2] * 0.55, mur[3] * 0.55).matiere(0);
            if (ma[2]) g.boite(ma[0] + (d === 3 ? 0.013 : -0.013), y0 + 0.05, ma[1], 0.024, 0.1, 1, 4 | (d === 3 ? 1 : 2));
            else g.boite(ma[0], y0 + 0.05, ma[1] + (d === 0 ? 0.013 : -0.013), 1, 0.1, 0.024, 4 | (d === 0 ? 16 : 32));
          }
        }
      }
    }

    // --- 2. éléments posés sur les arêtes : haies, murets, garde-corps, grilles, fenêtres, encadrements des portes ---
    function proprietaire(e2, x2, z2, d2) {
      var a = O.pieceEn(N, e2, x2, z2), b = O.pieceEn(N, e2, x2 + DX[d2], z2 + DY[d2]);
      if (a >= 0 && !N.pieces[a].ext) return a;
      if (b >= 0 && !N.pieces[b].ext) return b;
      return a >= 0 ? a : b;
    }
    for (e = 0; e < N.E; e++) {
      var yb = e * HE;
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) for (d = 0; d < 4; d += 3) {
        var c2 = d === 0 ? N.mN[e * n + z * W + x] : N.mO[e * n + z * W + x];
        if (!c2 || c2 === A.MUR || c2 === A.BORD || c2 === A.MONTEE) continue;
        k = proprietaire(e, x, z, d);
        if (k < 0) continue;
        g = geoDe(k);
        var m = milieuArete(x, z, d);
        g.placer(m[0], yb, m[1], m[2] ? Math.PI / 2 : 0); g.emissif(0);
        // repère : x le long de l'arête, z en travers
        if (c2 === A.HAIE) { g.couleur(0.13, 0.33, 0.14).matiere(26); g.boite(0, 0.95, 0, 1.02, 1.9, 0.55); g.couleur(0.16, 0.38, 0.16); g.boite(0, 1.92, 0, 1.02, 0.14, 0.4); }
        else if (c2 === A.BAS) { g.couleur(0.62, 0.6, 0.56).matiere(14); g.boite(0, 0.5, 0, 1.0, 1.0, 0.24); g.couleur(0.5, 0.48, 0.45).matiere(5); g.boite(0, 1.02, 0, 1.0, 0.05, 0.3); }
        else if (c2 === A.GARDE) {
          g.couleur(0.3, 0.3, 0.32).matiere(16);
          g.boite(0, 1.0, 0, 1.0, 0.05, 0.05); g.boite(0, 0.55, 0, 1.0, 0.03, 0.03); g.boite(-0.5, 0.5, 0, 0.05, 1.0, 0.05); g.boite(0, 0.5, 0, 0.03, 1.0, 0.03);
        } else if (c2 === A.GRILLE) {
          g.couleur(0.12, 0.12, 0.13).matiere(16);
          g.boite(0, 1.9, 0, 1.0, 0.05, 0.05); g.boite(0, 0.15, 0, 1.0, 0.05, 0.05);
          for (i = 0; i < 7; i++) g.boite(-0.43 + i * 0.143, 1.05, 0, 0.025, 2.0, 0.025);
        } else if (c2 === A.VITRE || c2 === A.FEN) {
          g.couleur(0.92, 0.92, 0.9).matiere(0);
          g.boite(0, 0.9, 0, 1.0, 0.06, 0.2); g.boite(0, 2.08, 0, 1.0, 0.06, 0.14); g.boite(-0.47, 1.5, 0, 0.06, 1.2, 0.14); g.boite(0.47, 1.5, 0, 0.06, 1.2, 0.14);
          if (volets && e >= N.sol) {
            // volets, du côté du dehors
            var ka = O.pieceEn(N, e, x, z), dehorsZ = (ka < 0 || N.pieces[ka].ext) ? 1 : -1;
            if (m[2]) dehorsZ = -dehorsZ;
            g.couleur(volets[0], volets[1], volets[2]).matiere(13);
            g.boite(-0.72, 1.5, dehorsZ * 0.06, 0.42, 1.24, 0.04); g.boite(0.72, 1.5, dehorsZ * 0.06, 0.42, 1.24, 0.04);
            g.couleur(0.92, 0.92, 0.9).matiere(0);
          }
          if (c2 === A.VITRE) {
            g.boite(0, 1.5, 0, 0.03, 1.14, 0.05); g.boite(0, 1.5, 0, 0.9, 0.03, 0.05);
            g.verre = true; g.couleur(0.2, 0.28, 0.36).matiere(0);
            g.quad(-0.45, 0.93, 0, 0.45, 0.93, 0, 0.45, 2.05, 0, -0.45, 2.05, 0, 0, 0, 1);
            g.verre = false;
          }
        } else if (c2 === A.PORTE) {
          var Pp = N.portes[d === 0 ? N.pN[e * n + z * W + x] : N.pO[e * n + z * W + x]];
          if (Pp.genre === 'grille') g.couleur(0.12, 0.12, 0.13).matiere(16); else if (Pp.genre === 'blindee') g.couleur(0.4, 0.42, 0.46).matiere(16); else g.couleur(0.36, 0.25, 0.16).matiere(10);
          g.boite(-0.47, 1.025, 0, 0.07, 2.05, 0.18); g.boite(0.47, 1.025, 0, 0.07, 2.05, 0.18); g.boite(0, 2.08, 0, 1.0, 0.07, 0.18);
        }
      }
    }

    // --- 3. poteaux au bout des murs (là où un mur s'arrête ou tourne) ---
    function plein(c) { return c === A.MUR || c === A.VITRE || c === A.PORTE || c === A.FEN || c === A.MONTEE; }
    for (e = 0; e < N.E; e++) for (z = 0; z <= H; z++) for (x = 0; x <= W; x++) {
      var up = z > 0 && x < W ? plein(N.mO[e * n + (z - 1) * W + x]) : false, dn = z < H && x < W ? plein(N.mO[e * n + z * W + x]) : false;
      var lf = x > 0 && z < H ? plein(N.mN[e * n + z * W + x - 1]) : false, rt = x < W && z < H ? plein(N.mN[e * n + z * W + x]) : false;
      var cnt = (up ? 1 : 0) + (dn ? 1 : 0) + (lf ? 1 : 0) + (rt ? 1 : 0);
      if (cnt !== 1) continue;                                       // seulement un bout de mur libre (ouverture)
      var cand = [[x, z], [x - 1, z], [x, z - 1], [x - 1, z - 1]], kd = -1, kext = -1;
      for (i = 0; i < 4; i++) { var kk = O.pieceEn(N, e, cand[i][0], cand[i][1]); if (kk >= 0) { if (!N.pieces[kk].ext && kd < 0) kd = kk; else if (N.pieces[kk].ext && kext < 0) kext = kk; } }
      if (kd >= 0) { g = geoDe(kd); g.placer(0, 0, 0, 0); g.couleur(0.84, 0.82, 0.78).matiere(24).emissif(0); g.boite(x, e * HE + HC / 2, z, 0.16, HC, 0.16, 1 | 2 | 16 | 32); }
      void kext;
    }

    // --- 4. escaliers ---
    for (i = 0; i < N.escaliers.length; i++) {
      var S = N.escaliers[i];
      g = geoDe(S.piece);
      var larg = (S.d === 0 || S.d === 2) ? S.w : S.h, marches = S.len * 3, mh = HE / marches;
      g.placer(S.x + S.w / 2, S.e * HE, S.y + S.h / 2, Math.atan2(-DX[S.d], DY[S.d])); g.emissif(0);
      for (var j = 0; j < marches; j++) {
        var zc = -S.len / 2 + (j + 0.5) / 3, hh = (j + 1) * mh;
        g.couleur(0.5, 0.36, 0.24).matiere(10); g.boite(0, hh - 0.02, zc, larg, 0.04, 1 / 3 + 0.02, 4 | 32);
        g.couleur(0.82, 0.8, 0.76).matiere(24); g.boite(0, hh / 2 - 0.02, zc, larg, hh - 0.04, 1 / 3, 32);
      }
      // rampes
      g.couleur(0.3, 0.22, 0.15).matiere(10);
      for (var cote = -1; cote <= 1; cote += 2) for (j = 0; j < S.len; j++) g.boite(cote * (larg / 2 - 0.05), (j + 0.5) / S.len * HE + 0.95, -S.len / 2 + j + 0.5, 0.05, 0.05, 1.08);
    }

    // --- 5. meubles, plafonniers, interrupteurs, caméras ---
    for (i = 0; i < N.meubles.length; i++) {
      var M = N.meubles[i];
      g = M.piece >= 0 ? geoDe(M.piece) : geoExt(M.e);
      var ym = M.e * HE + O.hauteurEn(N, M.e, M.x, M.y);
      var kl = Math.max(1, Math.ceil(M.T.l - 0.1));
      g.placer(M.x, ym, M.y, Math.atan2(-DX[M.r], DY[M.r]), M.T.mur ? 1 : Math.min(1, (kl - 0.05) / M.T.l)); g.emissif(0); g.matiere(0);
      MOD.meuble(g, M.t, M.T, h2(i * 0.6180339, 7));
    }
    for (i = 0; i < N.lumieres.length; i++) {
      var Lm = N.lumieres[i];
      if (!Lm.plafond) continue;
      g = geoDe(Lm.piece); g.placer(Lm.x, Lm.e * HE + HC, Lm.y, 0);
      g.couleur(0.8, 0.8, 0.8).matiere(16).emissif(0); g.cylindre(0, -0.05, 0, 0.2, 0.2, 0.05, 10, 2);
      g.couleur(1, 0.93, 0.75).matiere(200).emissif(1); g.cylindre(0, -0.1, 0, 0.14, 0.17, 0.06, 10, 2); g.emissif(0);
    }
    for (i = 0; i < N.inters.length; i++) {
      var I = N.inters[i];
      g = geoDe(I.piece); g.placer(I.x, I.e * HE + 1.2, I.y, 0); g.couleur(0.95, 0.95, 0.92).matiere(0).emissif(0.12); g.boite(0, 0, 0, 0.09, 0.09, 0.09); g.emissif(0);
    }
    for (i = 0; i < N.cameras.length; i++) {
      var C = N.cameras[i];
      g = geoDe(C.piece); g.placer(C.x, C.e * HE + C.z, C.y, 0); g.couleur(0.85, 0.85, 0.87).matiere(0).emissif(0);
      g.boite(0, 0.14, 0, 0.06, 0.2, 0.06); g.boule(0, 0, 0, 0.11, 0.11, 0.11, 8, 5);
    }
    for (i = 0; i < N.lasers.length; i++) {
      var La = N.lasers[i], kl = O.pieceEn(N, La.e, Math.floor((La.x1 + La.x2) / 2), Math.floor((La.y1 + La.y2) / 2));
      g = kl >= 0 ? geoDe(kl) : geoExt(La.e); g.placer(0, 0, 0, 0); g.couleur(0.15, 0.15, 0.17).matiere(16).emissif(0);
      g.boite(La.x1, La.e * HE + La.h, La.y1, 0.1, 0.12, 0.1); g.boite(La.x2, La.e * HE + La.h, La.y2, 0.1, 0.12, 0.1);
    }
    for (i = 0; i < N.grappins.length; i++) {
      var Gr = N.grappins[i], kg = O.pieceEn(N, Gr.e1, Math.floor(Gr.x1), Math.floor(Gr.y1));
      g = kg >= 0 ? geoDe(kg) : geoExt(Gr.e1); g.placer(Gr.x1, Gr.e1 * HE, Gr.y1, 0); g.couleur(0.7, 0.7, 0.75).matiere(16).emissif(0);
      g.boite(0, 1.0, 0, 0.12, 0.08, 0.12);
    }

    // --- alentours : le sol au-delà du plan et la silhouette de ce qui entoure le lieu ---
    (function () {
      var genre = (N.plan && N.plan.alentours) || 'ville', eS = N.sol, yS = eS * HE, B = 150, j, q;
      var ga = geoExt(eS); ga.placer(0, 0, 0, 0); ga.emissif(0);
      var sm = genre === 'mer' ? SOLS.eau : genre === 'campagne' ? SOLS.herbe : SOLS.asphalte, ya = genre === 'mer' ? yS - 0.3 : yS - 0.04;
      ga.couleur(sm[1], sm[2], sm[3]).matiere(sm[0]);
      function bande(x0, z0, x1, z1) { ga.quad(x0, ya, z1, x1, ya, z1, x1, ya, z0, x0, ya, z0, 0, 1, 0); }
      bande(-B, -B, W + B, 0); bande(-B, H, W + B, H + B); bande(-B, 0, 0, H); bande(W, 0, W + B, H);
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) if (N.piece[eS * n + z * W + x] < 0 && (eS === 0 || N.piece[(eS - 1) * n + z * W + x] < 0)) bande(x, z, x + 1, z + 1);
      // tour d'horizon : 4 côtés, à bonne distance du plan
      for (q = 0; q < 4; q++) {
        var long = (q & 1) ? H : W, pas = genre === 'ville' ? 15 : genre === 'campagne' ? 7 : 60;
        for (j = -3; j * pas < long + 45; j++) {
          var hz = h2(j * 1.37 + q * 9.1, N.W), hz2 = h2(j * 2.11 + q * 3.3, N.H), le = j * pas + hz * 5, rec = 16 + hz2 * 22;
          var px = q === 0 ? le : q === 2 ? le : q === 1 ? W + rec : -rec, pz = q === 0 ? -rec : q === 2 ? H + rec : le;
          if (genre === 'ville') {
            // immeubles sombres, quelques fenêtres encore allumées
            var lg = 9 + hz * 5, pf = 9 + hz2 * 6, ht = 8 + Math.floor(h2(j, q + 5) * 6) * 3, f, c, ton = 0.1 + hz2 * 0.08;
            if (q === 1) px += pf / 2; if (q === 3) px -= pf / 2; if (q === 0) pz -= pf / 2; if (q === 2) pz += pf / 2;
            ga.couleur(ton, ton * 1.05, ton * 1.25).matiere(4).emissif(0);
            ga.boite(px, yS + ht / 2, pz, (q & 1) ? pf : lg, ht, (q & 1) ? lg : pf, 55);
            for (f = 0; f * 3 + 3 < ht; f++) for (c = 0; c < 4; c++) {
              if (h2(j * 7.3 + f * 1.9 + c * 0.7, q + 11) > 0.2) continue;
              var dec = (c - 1.5) * lg / 4.4, chaud = h2(f + c, j) > 0.4;
              ga.couleur(chaud ? 1 : 0.6, chaud ? 0.8 : 0.78, chaud ? 0.45 : 1).matiere(0).emissif(0.75);
              if (q === 0) ga.boite(px + dec, yS + 1.8 + f * 3, pz + pf / 2 + 0.03, 1.1, 1.3, 0.06);
              else if (q === 2) ga.boite(px + dec, yS + 1.8 + f * 3, pz - pf / 2 - 0.03, 1.1, 1.3, 0.06);
              else if (q === 1) ga.boite(px - pf / 2 - 0.03, yS + 1.8 + f * 3, pz + dec, 0.06, 1.3, 1.1);
              else ga.boite(px + pf / 2 + 0.03, yS + 1.8 + f * 3, pz + dec, 0.06, 1.3, 1.1);
            }
            ga.emissif(0);
          } else if (genre === 'campagne') {
            // lisière : arbres et sapins
            ga.placer(px, yS, pz, hz * 6.28);
            MOD.meuble(ga, hz2 > 0.55 ? 'sapin' : 'arbre', { l: 1, p: 1, h: 6 + hz * 5 }, hz);
            ga.placer(0, 0, 0, 0); ga.emissif(0);
          } else {
            // au large : d'autres bateaux au mouillage, une côte avec ses lumières
            var loin = 55 + hz2 * 50;
            px = q === 0 || q === 2 ? le : q === 1 ? W + loin : -loin; pz = q === 0 ? -loin : q === 2 ? H + loin : le;
            if (q === 0) {
              ga.couleur(0.05, 0.07, 0.1).matiere(0).emissif(0); ga.boite(px, yS + 1.5 + hz * 3, -135, 64, 5 + hz * 6, 10, 55);
              for (c = 0; c < 7; c++) { ga.couleur(1, 0.82, 0.5).matiere(0).emissif(0.9); ga.boite(px - 28 + c * 9 + h2(c, j) * 5, yS + 0.6 + h2(c, j + 3) * 3.4, -129.9, 0.5, 0.5, 0.1); }
              ga.emissif(0);
            } else {
              ga.couleur(0.82, 0.84, 0.88).matiere(24).emissif(0); ga.boite(px, yS + 0.5, pz, (q & 1) ? 4 : 13, 1.6, (q & 1) ? 13 : 4, 55);
              ga.boite(px, yS + 2, pz, (q & 1) ? 3 : 6, 1.4, (q & 1) ? 6 : 3, 55);
              ga.couleur(1, 0.9, 0.6).matiere(0).emissif(0.9); ga.boite(px, yS + 3.6, pz, 0.25, 0.25, 0.25); ga.emissif(0);
            }
          }
        }
      }
      ga.placer(0, 0, 0, 0);
    })();

    // --- envoi à la carte graphique ---
    var sommets = 0;
    for (k = 0; k < N.pieces.length; k++) {
      if (!geos[k] || geos[k].vide()) continue;
      var lot = moteur.lot(geos[k]);
      sommets += lot.sommets;
      monde.lots.push({ k: k, e: N.pieces[k].e, ext: N.pieces[k].ext, lot: lot, lampe: 0, type: N.pieces[k].type });
    }
    for (e = 0; e < N.E; e++) {
      if (!geosExt[e] || geosExt[e].vide()) continue;
      var le = moteur.lot(geosExt[e]);
      sommets += le.sommets;
      monde.lots.push({ k: -1, e: e, ext: true, lot: le, lampe: 0, type: 'facade' });
    }
    monde.sommets = sommets;
    geos = null; geosExt = null;

    // Lumière d'un point, pour ce qui bouge : sortie [r, v, b] (0 à 2).
    var Lt = new Float32Array(6);
    monde.lumiereEn = function (etat, e2, x2, z2, s) {
      var cx = Math.min(W - 1, Math.max(0, Math.floor(x2))), cz = Math.min(H - 1, Math.max(0, Math.floor(z2))), gg = e2 * n + cz * W + cx, kk = N.piece[gg];
      occl = 1;
      penombre(N.amb[gg], 0, 0.6, 0, kk >= 0 && N.pieces[kk].ext, Lt);
      var lamp = 0;
      if (kk >= 0 && etat && etat.cou <= 0) { var st = etat.pi[kk]; lamp = N.lum[gg] / 100 * (st === 2 ? 1 : st === 1 ? 0.35 : 0) * 1.25; }
      s[0] = Lt[0] + lamp; s[1] = Lt[1] + lamp * 0.88; s[2] = Lt[2] + lamp * 0.66;
      return s;
    };

    // Distances aux murs (m) dans OMBRE_N directions autour de (x, z), étage e : ombre d'une lumière mobile.
    monde.ombre = function (etat, e2, x2, z2, s, portee) {
      var NB = moteur.OMBRE_N, maxi = portee || 20;
      for (var a = 0; a < NB; a++) {
        var ang = (a + 0.5) / NB * 6.2831853 - 3.1415927, dx = Math.cos(ang), dz = Math.sin(ang);
        var cx = Math.floor(x2), cz = Math.floor(z2);
        if (cx < 0 || cz < 0 || cx >= W || cz >= H) { s[a] = 0; continue; }
        var sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
        var tdx = dx !== 0 ? Math.abs(1 / dx) : 1e30, tdz = dz !== 0 ? Math.abs(1 / dz) : 1e30;
        var tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x2 : x2 - cx) * tdx : 1e30, tmz = dz !== 0 ? (dz > 0 ? cz + 1 - z2 : z2 - cz) * tdz : 1e30;
        var t = 0, dir, code, fini = false;
        while (t < maxi && !fini) {
          if (tmx < tmz) { t = tmx; tmx += tdx; dir = sx > 0 ? 1 : 3; } else { t = tmz; tmz += tdz; dir = sz > 0 ? 2 : 0; }
          code = O.areteCode(N, e2, cx, cz, dir);
          if (code === A.MUR || code === A.HAIE || code === A.MONTEE) fini = true;
          else if (code === A.PORTE) { var p = O.aretePorte(N, e2, cx, cz, dir); if (!N.portes[p].vitre && !(etat && (etat.po[p] & 1))) fini = true; }
          if (fini) break;
          cx += DX[dir]; cz += DY[dir];
          if (cx < 0 || cz < 0 || cx >= W || cz >= H) break;
          if (N.occ[e2 * n + cz * W + cx] === OCC.HAUT) { t += 0.3; break; }
        }
        s[a] = Math.min(t, maxi);
      }
      return s;
    };

    // Pièces fixes : celles de l'étage de la caméra, le dehors, et les étages voisins près d'un escalier ou vus du dehors.
    // La caméra est-elle dehors ? (on dessine alors l'intérieur de tous les étages, vu par les fenêtres)
    monde.situer = function (vue) {
      var kcam = O.pieceEn(N, vue.e, Math.floor(vue.x), Math.floor(vue.z));
      vue.dehors = kcam < 0 || N.pieces[kcam].ext;
      return vue;
    };
    monde.dessinerFixe = function (etat, vue) {
      var presEscalier = false, dehors = monde.situer(vue).dehors;
      for (var s = 0; s < N.escaliers.length; s++) { var Se = N.escaliers[s], dxs = vue.x - (Se.x + Se.w / 2), dzs = vue.z - (Se.y + Se.h / 2); if ((Se.e === vue.e || Se.e + 1 === vue.e) && dxs * dxs + dzs * dzs < 81) presEscalier = true; }
      var dessines = 0;
      for (var q = 0; q < monde.lots.length; q++) {
        var Lq = monde.lots[q], cible = 0;
        if (Lq.k >= 0 && etat && etat.cou <= 0) { var st = etat.pi[Lq.k]; cible = st === 2 ? 1 : st === 1 ? 0.35 : 0; }
        Lq.lampe += (cible - Lq.lampe) * Math.min(1, (vue.dt || 0.016) * 9);
        Lq.vu = false;
        if (!Lq.ext && Lq.e !== vue.e && !dehors && !(presEscalier && (Lq.e === vue.e + 1 || Lq.e === vue.e - 1))) continue;
        if (!Lq.ext && Lq.e < N.sol && vue.e >= N.sol && !presEscalier) continue;
        var mn = Lq.lot.min, mx = Lq.lot.max;
        var ddx = vue.x < mn[0] ? mn[0] - vue.x : vue.x > mx[0] ? vue.x - mx[0] : 0, ddz = vue.z < mn[2] ? mn[2] - vue.z : vue.z > mx[2] ? vue.z - mx[2] : 0;
        if (ddx * ddx + ddz * ddz > (Lq.ext ? 8100 : 2500)) continue;
        if (!moteur.visible(Lq.lot)) continue;
        Lq.vu = true;
        moteur.dessinerLot(Lq.lot, Lq.lampe);
        dessines++;
      }
      monde.dessines = dessines;
    };
    monde.dessinerVerre = function () { for (var q = 0; q < monde.lots.length; q++) if (monde.lots[q].vu) moteur.dessinerLotVerre(monde.lots[q].lot, monde.lots[q].lampe); };
    monde.liberer = function () { for (var q = 0; q < monde.lots.length; q++) moteur.liberer(monde.lots[q].lot); monde.lots = []; };
    return monde;
  }

  window.CED_MONDE = { creer: creer, HC: HC };
})();
