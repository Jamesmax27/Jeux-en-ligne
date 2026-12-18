/*
 * Casse en Douce : du lieu bâti (simulation) aux maillages -> window.CED_MONDE
 *
 *   const monde = CED_MONDE.creer(moteur, N, JEL_SIM);
 *   monde.lots                un ou deux lots de géométrie fixe par pièce (murs, sol, plafond, meubles ; luminaires à part), plus façades et toits par étage
 *   monde.eclairement(etat, e, x, z) -> { amb, lampes, lampe, tl, niv }   lumière d'un point, pour les objets mobiles (moteur.maille)
 *   monde.lumiereEn(etat, e, x, z, sortie)   la même en une seule couleur (formes simples, vitres)
 *   monde.ombre(etat, e, x, z, sortie)       distances aux murs dans 128 directions (ombre d'une lumière mobile)
 *   monde.dessinerFixe(etat, vue)            pièces visibles ; vue : { e, x, z, t }
 *   monde.lotsPres(vue, rayon)               lots proches (ombres des lampes torches)
 *   monde.liberer()
 * Repère du rendu : x = x de la simulation, z = y de la simulation, y = hauteur.
 *
 * Tout le décor ajouté ici (moulures, rideaux, tuyaux, prises…) est dessiné seulement : il ne change ni les murs, ni les passages, ni le butin.
 */
(function () {
  'use strict';
  var HC = 2.75;   // hauteur sous plafond
  var m = window.CED_MATIERES.N;
  var SOLS = {
    parquet: [m.parquet, 0.62, 0.44, 0.28], carrelage: [m.carrelage, 0.8, 0.78, 0.74], moquette: [m.moquette, 0.42, 0.38, 0.5], beton: [m.beton, 0.52, 0.52, 0.54], marbre: [m.marbre_dalles, 0.86, 0.84, 0.8],
    herbe: [m.herbe, 0.3, 0.5, 0.22], gravier: [m.gravier, 0.66, 0.62, 0.55], asphalte: [m.asphalte, 0.3, 0.3, 0.33], dalles: [m.dalles, 0.66, 0.64, 0.6], terre: [m.beton, 0.4, 0.32, 0.24],
    damier: [m.damier, 0.92, 0.91, 0.88], metal: [m.acier, 0.5, 0.53, 0.58], eau: [m.eau, 0.1, 0.3, 0.4], tapis_rouge: [m.tapis_rouge, 0.52, 0.1, 0.13], toit: [m.gravier, 0.5, 0.5, 0.5],
    teck: [m.teck, 0.66, 0.48, 0.3], lino: [m.granit, 0.62, 0.66, 0.64], paves: [m.pierre, 0.52, 0.5, 0.47], vide: [0, 0.1, 0.1, 0.1],
  };
  var MURS = {
    platre: [m.platre, 0.88, 0.86, 0.8], papier: [m.papier, 0.78, 0.74, 0.62], lambris: [m.lambris, 0.56, 0.41, 0.28], brique: [m.brique, 0.62, 0.3, 0.22], beton: [m.beton, 0.62, 0.62, 0.62],
    pierre: [m.pierre, 0.74, 0.7, 0.62], carreaux: [m.carreaux, 0.9, 0.93, 0.94], acier: [m.acier, 0.62, 0.66, 0.7], boiserie: [m.bois, 0.46, 0.3, 0.19], velours: [m.velours, 0.5, 0.14, 0.18],
    coque: [m.laque, 0.9, 0.9, 0.88], wagon: [m.lambris, 0.52, 0.38, 0.27], crepi: [m.platre, 0.9, 0.84, 0.72],
  };
  var PAPIERS = [[0.78, 0.74, 0.62], [0.62, 0.72, 0.76], [0.74, 0.66, 0.7], [0.66, 0.74, 0.64], [0.8, 0.72, 0.6], [0.7, 0.7, 0.78]];
  var MOQUETTES = [[0.42, 0.38, 0.5], [0.36, 0.46, 0.5], [0.5, 0.36, 0.36], [0.4, 0.46, 0.38], [0.5, 0.46, 0.38]];
  var RIDEAUX = [[0.5, 0.16, 0.16], [0.22, 0.32, 0.44], [0.62, 0.56, 0.42], [0.26, 0.38, 0.3], [0.56, 0.46, 0.52], [0.7, 0.68, 0.62]];
  // teinte des lampes : chaude, douce, neutre, froide
  var CHAUD = [1.0, 0.80, 0.54], DOUX = [1.0, 0.87, 0.68], NEUTRE = [1.0, 0.94, 0.84], FROID = [0.9, 0.96, 1.0];
  // style de chaque type de pièce : luminaire, plafond, rideaux, teinte, public (issue de secours, extincteur)
  var STYLE = {
    salon: ['lustre', 'moulure', 1, CHAUD], salle_manger: ['lustre', 'moulure', 1, CHAUD], cuisine: ['suspension', '', 2, NEUTRE], bureau: ['abatjour', 'moulure', 1, CHAUD], chambre: ['abatjour', 'moulure', 1, CHAUD], chambre_enfant: ['boule', '', 1, DOUX], chambre_amis: ['abatjour', 'moulure', 1, CHAUD],
    entree: ['lanterne', 'moulure', 0, CHAUD], couloir: ['plafonnier', 'moulure', 0, DOUX], palier: ['lanterne', 'moulure', 1, CHAUD], escalier: ['lanterne', '', 0, CHAUD], dressing: ['plafonnier', 'moulure', 0, DOUX], sdb: ['plafonnier', '', 0, NEUTRE], wc: ['plafonnier', '', 0, NEUTRE],
    garage: ['neon', 'tuyaux', 0, FROID], buanderie: ['neon', 'tuyaux', 0, NEUTRE], cave: ['ampoule', 'poutres', 0, CHAUD], cave_vin: ['ampoule', 'poutres', 0, CHAUD], atelier: ['cloche', 'tuyaux', 0, NEUTRE], local_tech: ['neon', 'tuyaux', 0, FROID], cabanon: ['ampoule', 'poutres', 0, CHAUD], grenier: ['ampoule', 'poutres', 0, CHAUD],
    salle_jeux: ['suspension', 'moulure', 1, CHAUD], bibliotheque: ['lustre', 'caissons', 1, CHAUD], veranda: ['lanterne', '', 0, DOUX],
    grand_salon: ['grandlustre', 'caissons', 1, CHAUD], galerie_privee: ['spots', 'caissons', 0, DOUX], suite: ['lustre', 'moulure', 1, CHAUD], salle_sport: ['dalle', 'faux', 0, NEUTRE], cuisine_pro: ['dalle', 'faux', 0, NEUTRE],
    hall_musee: ['grandlustre', 'caissons', 0, DOUX, 1], galerie_peinture: ['spots', 'caissons', 0, DOUX, 1], galerie_antique: ['spots', 'caissons', 0, DOUX, 1], galerie_sculpture: ['spots', 'caissons', 0, DOUX, 1], galerie_nature: ['spots', 'moulure', 0, DOUX, 1], salle_joyaux: ['spots', 'caissons', 0, DOUX, 1],
    boutique_musee: ['suspension', 'moulure', 0, NEUTRE, 1], cafeteria: ['suspension', 'moulure', 0, DOUX, 1], vestiaire: ['dalle', 'faux', 0, NEUTRE, 1], reserve: ['cloche', 'tuyaux', 0, NEUTRE, 1], atelier_restauration: ['dalle', 'faux', 0, NEUTRE, 1], securite: ['dalle', 'faux', 0, FROID, 1], bureau_direction: ['lustre', 'caissons', 1, CHAUD], sanitaires: ['dalle', 'faux', 0, NEUTRE, 1],
    hall_banque: ['grandlustre', 'caissons', 0, DOUX, 1], guichets: ['dalle', 'faux', 0, NEUTRE, 1], bureau_conseiller: ['dalle', 'faux', 2, NEUTRE], salle_reunion: ['suspension', 'faux', 2, NEUTRE], archives: ['neon', 'tuyaux', 0, FROID, 1], sas: ['dalle', 'acier', 0, FROID], salle_coffres: ['dalle', 'acier', 0, FROID], coffres_clients: ['dalle', 'acier', 0, FROID], salle_comptage: ['dalle', 'faux', 0, FROID], plateau: ['dalle', 'faux', 2, NEUTRE, 1], repos: ['dalle', 'faux', 2, NEUTRE, 1],
    passage: ['lanterne', 'caissons', 0, CHAUD, 1], boutique_bijoux: ['spots', 'moulure', 0, DOUX], atelier_joaillier: ['cloche', 'moulure', 0, NEUTRE], arriere_boutique: ['neon', 'tuyaux', 0, NEUTRE], antiquaire: ['lustre', 'poutres', 0, CHAUD], horloger: ['lanterne', 'moulure', 0, CHAUD], salle_forte: ['dalle', 'acier', 0, FROID],
    salon_yacht: ['spots', 'moulure', 2, CHAUD], cabine: ['hublot', 'moulure', 0, CHAUD], suite_yacht: ['spots', 'moulure', 1, CHAUD], passerelle: ['hublot', 'moulure', 0, DOUX], cuisine_bord: ['dalle', 'acier', 0, NEUTRE], salle_machines: ['hublot', 'tuyaux', 0, NEUTRE], coursive: ['hublot', 'moulure', 0, CHAUD], cale: ['hublot', 'tuyaux', 0, NEUTRE], salle_manger_yacht: ['lustre', 'moulure', 1, CHAUD],
  };
  var DEFAUT = ['plafonnier', '', 0, DOUX];
  // moulures : [avancée, hauteur] de bas en haut
  var PLINTHE = [[0.02, 0], [0.02, 0.085], [0.012, 0.1], [0, 0.115]], PLINTHE_M = [[0.03, 0], [0.03, 0.16], [0.012, 0.185], [0, 0.2]];
  var CORNICHE = [[0, -0.15], [0.022, -0.135], [0.03, -0.085], [0.085, -0.022], [0.1, 0]], CIMAISE = [[0, 0], [0.026, 0.012], [0.03, 0.04], [0.012, 0.06], [0, 0.066]];

  function creer(moteur, N, sim) {
    var O = sim.outils, D = sim.donnees, A = D.A, OCC = D.OCC, HE = D.HE;
    var W = N.W, H = N.H, n = N.n, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    var MOD = window.CED_MODELES, h2 = MOD.h2, t00 = performance.now();
    var facade = MURS[(N.plan && N.plan.facade) || 'crepi'], tuiles = (N.plan && N.plan.toit) === 'tuile';
    var toit = tuiles ? [m.tuile, 0.62, 0.32, 0.22] : [m.toit, 0.36, 0.36, 0.38];
    var volets = (N.plan && N.plan.volets) || null, genreAlentours = (N.plan && N.plan.alentours) || 'ville';
    var monde = { lots: [], N: N, temps: {}, poids: {} }, cuit = moteur.peutCuire, FIN = moteur.niveau === 2 ? 1 : 0;

    function ext(k) { return k >= 0 && N.pieces[k].ext; }
    function style(P) { return STYLE[P.type] || DEFAUT; }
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
    // couleur de la pénombre. Cuite : la lune et les réverbères viennent de la carte de lumière, avec leurs ombres.
    function penombre(a, nx, ny, nz, dehors, L, cuite) {
      var lune = Math.min(a, 15) / 15, lamp = cuite ? 0 : Math.max(0, a - 15) / 85;
      var b0 = dehors ? 0.045 + lune * 0.12 : 0.062 + lune * 0.17;
      if (!cuite) b0 += dehors ? Math.max(0, nx * -0.45 + ny * 0.5 + nz * -0.74) * 0.23 * lune : lune * 0.1;
      L[0] = b0 * 0.60 + lamp * 1.25; L[1] = b0 * 0.74 + lamp * 1.0; L[2] = b0 * 1.0 + lamp * 0.62;
    }
    function lumiereFixe(k) {
      var P = N.pieces[k], y0 = P.e * HE, lums = cuit ? [] : P.lums.map(function (i) { return N.lumieres[i]; }).filter(function (l) { return !l.ext; });
      return function (x, y, z, nx, ny, nz, L) {
        penombre(ambEn(P.e, k, x, z), nx, ny, nz, P.ext, L, cuit);
        var r = 0;
        for (var i = 0; i < lums.length; i++) {
          var Lm = lums[i], dx = Lm.x - x, dy = y0 + Lm.z - y, dz = Lm.y - z, d2 = dx * dx + dy * dy + dz * dz, rr = Lm.r * 1.3;
          if (d2 >= rr * rr) continue;
          var d = Math.sqrt(d2), f = 1 - d2 / (rr * rr), nl = d > 0.001 ? (nx * dx + ny * dy + nz * dz) / d : 1;
          r += Lm.i / 100 * 1.7 * f * f * (nl > 0 ? nl * 0.72 + 0.28 : 0.28 * (1 + nl));
        }
        L[3] = r;
      };
    }
    function lumiereDehors() { return function (x, y, z, nx, ny, nz, L) { penombre(13, nx, ny, nz, true, L, cuit); L[3] = 0; }; }

    // géométries : pièce (porte ombre), luminaires de la pièce (sans ombre), dehors par étage
    var geos = [], geosLum = [], geosExt = [];
    function geoDe(k) { if (!geos[k]) { geos[k] = moteur.geo(); geos[k].lumiere = lumiereFixe(k); } return geos[k]; }
    function geoLum(k) { if (!geosLum[k]) { geosLum[k] = moteur.geo(); geosLum[k].lumiere = lumiereFixe(k); } return geosLum[k]; }
    function geoExt(e) { if (!geosExt[e]) { geosExt[e] = moteur.geo(); geosExt[e].lumiere = lumiereDehors(); } return geosExt[e]; }

    // --- carte de lumière : une case par face de mur, de sol ou de plafond ---
    var LW = 2048, rangs = {}, basCarte = 0, facesDe = {}, nFaces = 0;
    function allouer(w, h) {
      var r = rangs[h];
      if (!r || r.x + w > LW) { r = rangs[h] = { x: 0, y: basCarte }; basCarte += h; }
      var q = [r.x, r.y]; r.x += w;
      return q;
    }
    var T_SOL = FIN ? 14 : 8, T_PLAF = FIN ? 5 : 4, T_MUR = FIN ? 8 : 5, T_HAUT = FIN ? 7.5 : 4.5, T_DEHORS = FIN ? 9 : 6;
    // Face éclairée : origine, deux côtés (vecteurs), normale. cle : pièce, ou « x » + étage pour les façades. bord : 1 2 4 8 (début et fin de u, de v) touche une autre paroi.
    function face(g, cle, ox, oy, oz, ux, uy, uz, vx, vy, vz, nx, ny, nz, tu, tv, bord, haut) {
      var i0 = g.n;
      g.quad(ox, oy, oz, ox + ux, oy + uy, oz + uz, ox + ux + vx, oy + uy + vy, oz + uz + vz, ox + vx, oy + vy, oz + vz, nx, ny, nz);
      if (!cuit) return;
      var q = allouer(tu, tv), ax = q[0], ay = q[1];
      g.caseLumiere(i0, ax + 0.5, ay + 0.5, 1); g.caseLumiere(i0 + 1, ax + tu - 0.5, ay + 0.5, 1); g.caseLumiere(i0 + 2, ax + tu - 0.5, ay + tv - 0.5, 1); g.caseLumiere(i0 + 3, ax + 0.5, ay + tv - 0.5, 1);
      // points d'essai un peu en retrait des bords : la lumière ne filtre pas par les angles
      var F = facesDe[cle] || (facesDe[cle] = []), a = 0.5 / (tu - 1) * 0.94 - 0.03, b = 0.5 / (tv - 1) * 0.94 - 0.03;
      [[-a, -b, 0, 0], [1 + a, -b, tu, 0], [1 + a, 1 + b, tu, tv], [-a, -b, 0, 0], [1 + a, 1 + b, tu, tv], [-a, 1 + b, 0, tv]].forEach(function (c) {
        F.push(ox + ux * c[0] + vx * c[1], oy + uy * c[0] + vy * c[1], oz + uz * c[0] + vz * c[1], nx, ny, nz, 1, (ax + c[2]) * 8, (ay + c[3]) * 8, bord, c[0], c[1] * haut, haut, 0);
      });
      nFaces++;
    }
    function teinteSol(P) {
      var s = SOLS[P.T.sol] || SOLS.beton, h = h2(P.i * 0.731, 1);
      if (P.T.sol === 'moquette') { var q = MOQUETTES[Math.floor(h * MOQUETTES.length)]; return [s[0], q[0], q[1], q[2]]; }
      if (P.T.sol === 'parquet' && (P.T.mur === 'boiserie' || P.T.mur === 'velours' || (h > 0.62 && P.T.mur === 'papier'))) return [m.chevron, s[1], s[2], s[3]];
      return s;
    }
    function teinteMur(P) {
      var s = MURS[P.T.mur] || MURS.platre;
      if (P.T.mur === 'papier') { var h = h2(P.i * 0.417, 2), q = PAPIERS[Math.floor(h * PAPIERS.length)]; return [/^chambre/.test(P.type) || h > 0.7 ? m.papier_fleuri : s[0], q[0], q[1], q[2]]; }
      if (P.T.mur === 'platre') { var v = h2(P.i * 0.317, 5); return [s[0], s[1] - v * 0.05, s[2] - v * 0.03, s[3] - (1 - v) * 0.06]; }
      return s;
    }
    function mur(code) { return code === A.MUR || code === A.VITRE || code === A.FEN || code === A.MONTEE; }
    function plein(c) { return c === A.MUR || c === A.VITRE || c === A.PORTE || c === A.FEN || c === A.MONTEE; }

    // Face de mur vue depuis la case (x, z), côté d, de ya à yb (hauteurs absolues).
    function faceMur(g, cle, x, z, d, ya, yb, bv) {
      var tv = Math.max(3, Math.round((yb - ya) * T_HAUT)), haut = yb - ya, e2 = Math.floor((ya + 0.01) / HE);
      function c(q) { return plein(O.areteCode(N, e2, x, z, q)); }
      // murs sans épaisseur : chaque face avance de 4 mm, ce qui est accroché de l'autre côté reste caché
      var r = 0.004;
      if (d === 0) face(g, cle, x, ya, z + r, 1, 0, 0, 0, haut, 0, 0, 0, 1, T_MUR, tv, (c(3) ? 1 : 0) | (c(1) ? 2 : 0) | (bv || 0), haut);
      else if (d === 2) face(g, cle, x + 1, ya, z + 1 - r, -1, 0, 0, 0, haut, 0, 0, 0, -1, T_MUR, tv, (c(1) ? 1 : 0) | (c(3) ? 2 : 0) | (bv || 0), haut);
      else if (d === 3) face(g, cle, x + r, ya, z + 1, 0, 0, -1, 0, haut, 0, 1, 0, 0, T_MUR, tv, (c(2) ? 1 : 0) | (c(0) ? 2 : 0) | (bv || 0), haut);
      else face(g, cle, x + 1 - r, ya, z, 0, 0, 1, 0, haut, 0, -1, 0, 0, T_MUR, tv, (c(0) ? 1 : 0) | (c(2) ? 2 : 0) | (bv || 0), haut);
    }
    // Milieu d'une arête (case, côté) et son axe ; angle pour que le z local regarde la case.
    function milieuArete(x, z, d) { return d === 0 ? [x + 0.5, z, 0] : d === 2 ? [x + 0.5, z + 1, 0] : d === 3 ? [x, z + 0.5, 1] : [x + 1, z + 0.5, 1]; }
    var ANGLE = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
    function couleurMur(g, c, k) { k = k || 1; g.couleur(c[1] * k, c[2] * k, c[3] * k).matiere(c[0]); }

    // Habillage d'un mur intérieur (1 m de large), repère : x le long du mur, z vers la pièce.
    function habiller(g, P, code, y0, hs) {
      var t = P.T.mur, S = style(P), min = t === 'acier' || t === 'beton' || t === 'brique', fen = code === A.VITRE || code === A.FEN;
      if (t === 'pierre' && P.type !== 'cave' && P.type !== 'cave_vin') { g.couleur(0.5, 0.46, 0.42).matiere(m.marbre); g.moulure(PLINTHE_M, -0.5, 0.5, 0, 0); g.couleur(0.8, 0.77, 0.7).matiere(m.marbre); if (!fen) g.moulure(CIMAISE, -0.5, 0.5, 2.1, 0); }
      else if (!min) { if (t === 'boiserie' || t === 'lambris' || t === 'wagon') g.couleur(0.36, 0.23, 0.14).matiere(m.bois); else if (t === 'carreaux') g.couleur(0.4, 0.5, 0.56).matiere(m.laque); else g.couleur(0.9, 0.89, 0.85).matiere(0); g.moulure(PLINTHE, -0.5, 0.5, 0, 0); }
      else if (t !== 'acier') { g.couleur(0.34, 0.34, 0.36).matiere(0); g.moulure(PLINTHE, -0.5, 0.5, 0, 0); }
      if (t === 'papier') {
        // soubassement à panneaux, cimaise
        g.couleur(0.88, 0.87, 0.82).matiere(0); g.boite(0, 0.49, 0.008, 1, 0.76, 0.016, 16 | 4);
        g.couleur(0.84, 0.83, 0.78); cadre(g, 0, 0.49, 0.016, 0.8, 0.56, 0.035, 0.014);
        g.couleur(0.92, 0.91, 0.87); g.moulure(CIMAISE, -0.5, 0.5, 0.84, 0.004);
      } else if (t === 'boiserie') {
        g.couleur(0.5, 0.33, 0.21).matiere(m.bois); cadre(g, 0, 0.49, 0, 0.8, 0.6, 0.05, 0.026); g.moulure(CIMAISE, -0.5, 0.5, 0.85, 0.002);
        if (!fen) { cadre(g, 0, 1.68, 0, 0.8, 1.34, 0.05, 0.026); }
      } else if (t === 'velours') { g.couleur(0.36, 0.22, 0.13).matiere(m.bois); g.boite(0, 0.46, 0.008, 1, 0.7, 0.016, 16 | 4); cadre(g, 0, 0.46, 0.016, 0.8, 0.5, 0.04, 0.02); g.couleur(0.8, 0.64, 0.3).matiere(m.metal_poli); g.moulure(CIMAISE, -0.5, 0.5, 0.81, 0.004); if (!fen) g.boite(0, 2.34, 0.012, 1, 0.022, 0.024, 16 | 4 | 8); }
      else if (t === 'carreaux') { g.couleur(0.3, 0.46, 0.56).matiere(m.laque); if (!fen) g.boite(0, 1.62, 0.005, 1, 0.07, 0.01, 16 | 4 | 8); }
      else if (t === 'platre' && S[4]) { g.couleur(0.56, 0.6, 0.64).matiere(0); if (!fen) g.boite(0, 1.0, 0.009, 1, 0.12, 0.018, 16 | 4 | 8); }
      else if (t === 'coque') { g.couleur(0.5, 0.33, 0.2).matiere(m.bois); g.boite(0, 0.46, 0.008, 1, 0.68, 0.016, 16 | 4); g.couleur(0.82, 0.68, 0.36).matiere(m.metal_poli); g.boite(0, 0.82, 0.014, 1, 0.02, 0.026, 16 | 4 | 8); }
      if (S[1] === 'moulure' || S[1] === 'caissons') { if (t === 'boiserie') g.couleur(0.42, 0.27, 0.17).matiere(m.bois); else g.couleur(0.95, 0.94, 0.9).matiere(0); g.moulure(CORNICHE, -0.5, 0.5, hs, 0); }
    }
    // cadre de moulure en relief (largeur l, hauteur h, section s, saillie p)
    function cadre(g, cx, cy, z, l, h, s, p) {
      var b = g.bis; g.bis = Math.min(p * 0.45, s * 0.3);
      g.boite(cx, cy + h / 2 - s / 2, z + p / 2, l, s, p); g.boite(cx, cy - h / 2 + s / 2, z + p / 2, l, s, p); g.boite(cx - l / 2 + s / 2, cy, z + p / 2, s, h - s * 2, p); g.boite(cx + l / 2 - s / 2, cy, z + p / 2, s, h - s * 2, p);
      g.bis = b;
    }

    // --- 1. pièces : sols, plafonds, murs ---
    var e, x, z, d, k, g, i, j;
    // trémie à ciel ouvert (escalier de pont du yacht) : ni plafond, ni toit
    var aciel = N.pieces.map(function (P) {
      return P.type === 'tremie' && P.cases.every(function (c) { var cx = (c % n) % W, cz = Math.floor((c % n) / W); return [0, 1, 2, 3].every(function (q) { var v = O.pieceEn(N, P.e, cx + DX[q], cz + DY[q]); return v < 0 || N.pieces[v] === P || N.pieces[v].ext; }); });
    });
    for (e = 0; e < N.E; e++) {
      var y0 = e * HE;
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) {
        var gi = e * n + z * W + x;
        k = N.piece[gi];
        if (k < 0) continue;
        var P = N.pieces[k], S0 = style(P);
        g = geoDe(k);
        g.placer(0, 0, 0, 0); g.emissif(0);
        var sol = teinteSol(P), mu = P.ext ? facade : teinteMur(P), occ = N.occ[gi];
        var hs = P.ext || P.type === 'escalier' ? HE : HC, cotes = [0, 1, 2, 3].map(function (q) { return O.areteCode(N, e, x, z, q); });
        // sol
        if (P.type !== 'tremie' && occ !== OCC.RAMPE) {
          var mouille = P.type === 'mer' || P.type === 'piscine', ys = mouille ? y0 - 0.3 : y0;
          couleurMur(g, sol);
          if (mouille) g.quad(x, ys, z + 1, x + 1, ys, z + 1, x + 1, ys, z, x, ys, z, 0, 1, 0);
          else { var ts = P.ext ? T_DEHORS : T_SOL; face(g, k, x, ys, z + 1, 1, 0, 0, 0, 0, -1, 0, 1, 0, ts, ts, (plein(cotes[3]) ? 1 : 0) | (plein(cotes[1]) ? 2 : 0) | (plein(cotes[2]) ? 4 : 0) | (plein(cotes[0]) ? 8 : 0), 1); }
          // margelle de la piscine
          if (P.type === 'piscine') for (d = 0; d < 4; d++) { var kv = O.pieceEn(N, e, x + DX[d], z + DY[d]); if (kv >= 0 && N.pieces[kv].type !== 'piscine') { var mm = milieuArete(x, z, d); g.placer(mm[0], y0, mm[1], ANGLE[d]); g.couleur(0.8, 0.79, 0.75).matiere(m.dalles); g.boite(0, 0.0, 0.02, 1, 0.09, 0.3); g.couleur(0.5, 0.78, 0.84).matiere(m.carreaux); g.quad(-0.5, -0.32, 0.01, 0.5, -0.32, 0.01, 0.5, 0, 0.01, -0.5, 0, 0.01, 0, 0, 1); } }
          g.placer(0, 0, 0, 0);
        }
        // plafond
        if (!P.ext && P.type !== 'escalier' && !aciel[k]) {
          if (S0[1] === 'faux') g.couleur(0.9, 0.9, 0.88).matiere(m.faux_plafond); else if (S0[1] === 'acier') g.couleur(0.6, 0.63, 0.67).matiere(m.acier); else if (S0[1] === 'poutres') g.couleur(0.5, 0.37, 0.26).matiere(m.lambris); else if (S0[1] === 'tuyaux') g.couleur(0.6, 0.6, 0.6).matiere(m.beton); else g.couleur(0.92, 0.91, 0.88).matiere(m.platre);
          face(g, k, x, y0 + HC, z, 1, 0, 0, 0, 0, 1, 0, -1, 0, T_PLAF, T_PLAF, (plein(cotes[3]) ? 1 : 0) | (plein(cotes[1]) ? 2 : 0) | (plein(cotes[0]) ? 4 : 0) | (plein(cotes[2]) ? 8 : 0), 1);
          if (S0[1] === 'poutres' && x % 2 === 0) { g.couleur(0.36, 0.25, 0.16).matiere(m.bois); g.boite(x + 0.5, y0 + HC - 0.08, z + 0.5, 0.16, 0.16, 1.002, 1 | 2 | 8); }
          if (S0[1] === 'caissons') { g.couleur(0.86, 0.84, 0.78).matiere(P.T.mur === 'boiserie' ? m.bois : m.platre); if (P.T.mur === 'boiserie') g.couleur(0.46, 0.3, 0.19); if (x % 2 === 0) g.boite(x, y0 + HC - 0.05, z + 0.5, 0.14, 0.1, 1, 1 | 2 | 8); if (z % 2 === 0) g.boite(x + 0.5, y0 + HC - 0.05, z, 1, 0.1, 0.14, 8 | 16 | 32); }
        }
        // dalle sous un balcon ou une terrasse d'étage
        if (P.ext && e > N.sol && (O.pieceEn(N, e - 1, x, z) < 0 || ext(O.pieceEn(N, e - 1, x, z)))) {
          g.couleur(0.72, 0.7, 0.66).matiere(m.beton);
          g.boite(x + 0.5, y0 - 0.12, z + 0.5, 1, 0.24, 1, 8 | 1 | 2 | 16 | 32);
        }
        // murs
        for (d = 0; d < 4; d++) {
          var code = cotes[d], v = O.pieceEn(N, e, x + DX[d], z + DY[d]);
          g.placer(0, 0, 0, 0);
          // coque : le flanc du bateau, du pont jusqu'à l'eau
          if (P.type !== 'mer' && v >= 0 && N.pieces[v].type === 'mer') { couleurMur(g, facade); faceMur(g, k, x + DX[d], z + DY[d], (d + 2) & 3, y0 - 0.45, y0); g.couleur(0.16, 0.24, 0.4).matiere(m.laque); var mc = milieuArete(x, z, d); g.placer(mc[0], y0, mc[1], ANGLE[(d + 2) & 3]); g.boite(0, -0.1, 0.02, 1, 0.12, 0.05, 16 | 4 | 8); g.placer(0, 0, 0, 0); }
          if (code === A.RIEN || code === A.BORD || code === A.HAIE || code === A.BAS || code === A.GARDE || code === A.GRILLE) continue;
          if (P.ext && !(v >= 0 && !N.pieces[v].ext)) continue;       // dehors : seulement la façade d'une pièce
          couleurMur(g, mu);
          var ouv = code === A.VITRE || code === A.FEN, pierre = P.ext && e === N.sol && code !== A.PORTE && genreAlentours !== 'mer', base = y0;
          if (pierre) { g.couleur(0.56, 0.53, 0.48).matiere(m.pierre); faceMur(g, k, x, z, d, y0, y0 + 0.55, 4); couleurMur(g, mu); base = y0 + 0.55; }
          if (code === A.PORTE) faceMur(g, k, x, z, d, y0 + 2.05, y0 + hs, 8);
          else if (ouv) { faceMur(g, k, x, z, d, base, y0 + 0.9, base === y0 ? 4 : 0); faceMur(g, k, x, z, d, y0 + 2.1, y0 + hs, 8); }
          else faceMur(g, k, x, z, d, base, y0 + hs, (base === y0 ? 4 : 0) | (P.ext ? 0 : 8));
          if (pierre) { var mp = milieuArete(x, z, d); g.placer(mp[0], y0, mp[1], ANGLE[d]); g.couleur(0.62, 0.59, 0.53).matiere(m.pierre); g.boite(0, 0.56, 0.03, 1, 0.07, 0.06, 4 | 8 | 16); }
          // l'autre face, quand il n'y a rien derrière (façade d'un étage)
          if (!P.ext && v < 0 && e >= N.sol && x + DX[d] >= 0 && z + DY[d] >= 0 && x + DX[d] < W && z + DY[d] < H) {
            var gf = geoExt(e), od = (d + 2) & 3, fx = x + DX[d], fz = z + DY[d];
            gf.placer(0, 0, 0, 0); couleurMur(gf, facade); gf.emissif(0);
            if (ouv) { faceMur(gf, 'x' + e, fx, fz, od, y0, y0 + 0.9); faceMur(gf, 'x' + e, fx, fz, od, y0 + 2.1, y0 + HE); } else faceMur(gf, 'x' + e, fx, fz, od, y0, y0 + HE);
          }
          if (!P.ext && mur(code)) { var ma = milieuArete(x, z, d); g.placer(ma[0], y0, ma[1], ANGLE[d]); habiller(g, P, code, y0, hs); }
          else if (!P.ext && code === A.PORTE) { var mb = milieuArete(x, z, d); g.placer(mb[0], y0, mb[1], ANGLE[d]); if (S0[1] === 'moulure' || S0[1] === 'caissons') { if (P.T.mur === 'boiserie') g.couleur(0.42, 0.27, 0.17).matiere(m.bois); else g.couleur(0.95, 0.94, 0.9).matiere(0); g.moulure(CORNICHE, -0.5, 0.5, hs, 0); } }
        }
      }
    }

    // --- 2. toits : à pans pour les tuiles, en terrasse avec acrotère sinon ---
    for (e = 0; e < N.E; e++) {
      var couvert = new Uint8Array(W * H), dist = new Float32Array((W + 1) * (H + 1)).fill(99), y1 = (e + 1) * HE, nb = 0;
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) { k = N.piece[e * n + z * W + x]; if (k >= 0 && !N.pieces[k].ext && !aciel[k] && (e + 1 >= N.E || N.piece[(e + 1) * n + z * W + x] < 0)) { couvert[z * W + x] = 1; nb++; } }
      if (!nb) continue;
      var haute = function (cx, cz) { return cx >= 0 && cz >= 0 && cx < W && cz < H && (couvert[cz * W + cx] || (e + 1 < N.E && N.piece[(e + 1) * n + cz * W + cx] >= 0 && !N.pieces[N.piece[(e + 1) * n + cz * W + cx]].ext)); };
      for (z = 0; z <= H; z++) for (x = 0; x <= W; x++) if (!(haute(x, z) && haute(x - 1, z) && haute(x, z - 1) && haute(x - 1, z - 1))) dist[z * (W + 1) + x] = 0;
      for (j = 0; j < 4; j++) for (z = 0; z <= H; z++) for (x = 0; x <= W; x++) { var q0 = z * (W + 1) + x; if (x) dist[q0] = Math.min(dist[q0], dist[q0 - 1] + 1); if (z) dist[q0] = Math.min(dist[q0], dist[q0 - W - 1] + 1); }
      for (z = H; z >= 0; z--) for (x = W; x >= 0; x--) { var q1 = z * (W + 1) + x; if (x < W) dist[q1] = Math.min(dist[q1], dist[q1 + 1] + 1); if (z < H) dist[q1] = Math.min(dist[q1], dist[q1 + W + 1] + 1); }
      var ht = function (cx, cz) { return tuiles ? y1 + 0.1 + Math.min(6, dist[cz * (W + 1) + cx]) * 0.42 : y1 + 0.12; };
      g = geoExt(e); g.placer(0, 0, 0, 0); g.emissif(0);
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) {
        if (!couvert[z * W + x]) continue;
        g.placer(0, 0, 0, 0);
        var ha = ht(x, z + 1), hb = ht(x + 1, z + 1), hc = ht(x + 1, z), hd = ht(x, z), dxn = (ha + hd - hb - hc) / 2, dzn = (hd + hc - ha - hb) / 2, nl = Math.hypot(dxn, 1, dzn);
        g.couleur(toit[1], toit[2], toit[3]).matiere(toit[0]);
        // tuiles : rangs parallèles à l'égout
        var long = Math.abs(dxn) > Math.abs(dzn), uv = long ? [z + 1, x, z + 1, x + 1, z, x + 1, z, x] : [x, z + 1, x + 1, z + 1, x + 1, z, x, z];
        if (long && dxn > 0) for (i = 1; i < 8; i += 2) uv[i] = -uv[i];
        if (!long && dzn > 0) for (i = 1; i < 8; i += 2) uv[i] = -uv[i];
        g.quad(x, ha, z + 1, x + 1, hb, z + 1, x + 1, hc, z, x, hd, z, dxn / nl, 1 / nl, dzn / nl, uv);
        // rive, gouttière ou acrotère, là où le toit s'arrête
        for (d = 0; d < 4; d++) {
          var vx = x + DX[d], vz = z + DY[d]; if (haute(vx, vz)) continue;
          var mr = milieuArete(x, z, d); g.placer(mr[0], y1, mr[1], ANGLE[(d + 2) & 3]);
          if (tuiles) { g.couleur(0.88, 0.86, 0.8).matiere(0); g.boite(0, 0.03, 0.17, 1.02, 0.05, 0.36); g.couleur(toit[1], toit[2], toit[3]).matiere(toit[0]); g.quad(-0.5, 0.1, 0, 0.5, 0.1, 0, 0.5, 0.1, 0, -0.5, 0.1, 0, 0, 1, 0); g.quad(-0.5, 0.0, 0.36, 0.5, 0.0, 0.36, 0.5, 0.1, 0, -0.5, 0.1, 0, 0, 0.94, 0.34, [0, 0.3, 1, 0.3, 1, 0, 0, 0]); g.couleur(0.42, 0.44, 0.46).matiere(m.metal); g.tube([[-0.5, 0.0, 0.41], [0.5, 0.0, 0.41]], 0.055, 8, { bouts: false }); }
          else { g.couleur(facade[1] * 0.96, facade[2] * 0.96, facade[3] * 0.96).matiere(facade[0]); g.boite(0, 0.22, 0.02, 1.0, 0.5, 0.22, 1 | 2 | 4 | 16 | 32 | 8); g.couleur(0.6, 0.58, 0.54).matiere(m.beton); g.boite(0, 0.49, 0.02, 1.02, 0.07, 0.34); g.couleur(0.7, 0.67, 0.6).matiere(m.beton); g.boite(0, -0.16, 0.07, 1.0, 0.12, 0.14); }
        }
      }
      // cheminée de la maison, caissons de ventilation des toits plats
      var bx = -1, bz = -1, bd = 0;
      for (z = 1; z < H - 1; z++) for (x = 1; x < W - 1; x++) if (couvert[z * W + x] && dist[z * (W + 1) + x] > bd && dist[z * (W + 1) + x] < 90) { bd = dist[z * (W + 1) + x]; bx = x; bz = z; }
      if (bx > 0 && bd >= 2) {
        if (tuiles) { g.placer(bx - 1.6, ht(bx, bz) - 0.4, bz, 0); g.couleur(0.62, 0.32, 0.24).matiere(m.brique); g.boite(0, 0.7, 0, 0.8, 1.6, 0.6); g.couleur(0.6, 0.58, 0.54).matiere(m.beton); g.boite(0, 1.52, 0, 0.94, 0.1, 0.74); g.couleur(0.6, 0.34, 0.24).matiere(0); g.cylindre(-0.2, 1.56, 0, 0.11, 0.1, 0.34, 10, 0); g.cylindre(0.2, 1.56, 0, 0.11, 0.1, 0.28, 10, 0); }
        else for (j = 0; j < 4; j++) { var rx = bx + (h2(j, e + 3) - 0.5) * 8, rz = bz + (h2(j, e + 9) - 0.5) * 6; if (!couvert[Math.floor(rz) * W + Math.floor(rx)]) continue; g.placer(rx, y1 + 0.12, rz, 0); g.couleur(0.66, 0.68, 0.7).matiere(m.metal); g.boite(0, 0.45, 0, 1.4, 0.8, 0.9); g.couleur(0.2, 0.21, 0.23).matiere(0); g.cylindre(0, 0.85, 0, 0.32, 0.32, 0.05, 14, 1); }
      }
    }

    // --- 3. éléments posés sur les arêtes : haies, murets, garde-corps, grilles, fenêtres, encadrements des portes ---
    function proprietaire(e2, x2, z2, d2) {
      var a = O.pieceEn(N, e2, x2, z2), b = O.pieceEn(N, e2, x2 + DX[d2], z2 + DY[d2]);
      if (a >= 0 && !N.pieces[a].ext) return a;
      if (b >= 0 && !N.pieces[b].ext) return b;
      return a >= 0 ? a : b;
    }
    // haie de buis taillée : cœur sombre et bouquets de feuilles serrés sur les deux faces et le dessus
    function haie(g, hz) {
      var i, j, k = 0, e = 0.25, cols = FIN ? 5 : 3, rgs = FIN ? 8 : 5;
      if (!FIN) e = 0.36;
      g.couleur(0.09, 0.21, 0.08).matiere(m.feuillage); g.boite(0, 0.91, 0, 1.0, 1.82, 0.4, 63, 0.02);
      function carte(x, y, z, dz) {
        var b = 0.7 + h2(hz, ++k) * 0.42, a = (h2(hz, k + 70) - 0.5) * 1.5, c = Math.cos(a) * e, s = Math.sin(a) * e, d = 0.04 + h2(hz, k + 140) * 0.06;
        g.couleur(0.8 * b, 0.95 * b, 0.72 * b);
        if (!dz) window.CED_MODELES.K.carteFeuilles(g, 'buis', [x, y, z], [c, d, s], [-s, -d, c], [0.1, 0.98, 0.1]);
        else window.CED_MODELES.K.carteFeuilles(g, 'buis', [x, y, z], [c, s, d * dz], [-s, c, -d * dz], [0, 0.3, 0.95 * dz]);
      }
      for (i = 0; i < cols; i++) for (j = 0; j < rgs; j++) { var q = (i + 0.5 + (j % 2 ? 0.22 : -0.22)) / cols - 0.5, y = (j + 0.5) / rgs * 1.84; carte(q, y, 0.215 + h2(hz, k + 9) * 0.05, 1); carte(q, y, -0.215 - h2(hz, k + 19) * 0.05, -1); }
      for (i = 0; i < cols; i++) for (j = -1; j <= 1; j++) carte((i + 0.5) / cols - 0.5, 1.83 + h2(hz, k + 29) * 0.05, j * 0.14, 0);
    }
    monde.haie = haie; monde.ex = {}; // largeur réelle des meubles qui s'ouvrent (resserrés dans une niche étroite)
    function rideau(g, sens, c, haut, bas) {
      g.couleur(c[0], c[1], c[2]).matiere(m.tissu);
      g.nappe(function (u, v) { var ouv = 0.2 + 0.06 * Math.sin(v * 3.1), px = sens * (0.5 - (1 - u) * ouv); return [px, haut + (bas - haut) * (1 - v), 0.11 + Math.sin(u * 21 + sens) * 0.028 * (0.6 + 0.4 * (1 - v)) + 0.01]; }, 12, 3, { double: 1, lu: 0.5, lv: haut - bas });
    }
    for (e = 0; e < N.E; e++) {
      var yb = e * HE;
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) for (d = 0; d < 4; d += 3) {
        var c2 = d === 0 ? N.mN[e * n + z * W + x] : N.mO[e * n + z * W + x];
        if (!c2 || c2 === A.BORD || c2 === A.MONTEE) continue;
        k = proprietaire(e, x, z, d);
        if (k < 0) continue;
        if (c2 === A.MUR) { // mur d'enceinte : dehors des deux côtés
          if (!ext(k) || !ext(O.pieceEn(N, e, x, z)) || !ext(O.pieceEn(N, e, x + DX[d], z + DY[d]))) continue;
          g = geoDe(k); g.placer(milieuArete(x, z, d)[0], e * HE, milieuArete(x, z, d)[1], d === 3 ? Math.PI / 2 : 0); g.emissif(0); window.CED_FACADES.enceinte(g, h2(x * 3.1 + z * 7.7, e + d), facade, (d === 3 ? z : x) % 5 === 0); continue;
        }
        g = geoDe(k);
        var mi = milieuArete(x, z, d), hz = h2(x * 3.1 + z * 7.7, e + d);
        g.placer(mi[0], yb, mi[1], mi[2] ? Math.PI / 2 : 0); g.emissif(0);
        // repère : x le long de l'arête, z en travers ; côté du dehors : +1 ou −1
        var ka = O.pieceEn(N, e, x, z), sensD = (ka < 0 || N.pieces[ka].ext) ? 1 : -1; if (mi[2]) sensD = -sensD;
        if (c2 === A.HAIE) {
          haie(g, hz * 91);
        } else if (c2 === A.BAS) { g.couleur(0.66, 0.62, 0.55).matiere(m.pierre); g.boite(0, 0.5, 0, 1.0, 1.0, 0.24, 63, 0); g.couleur(0.56, 0.54, 0.5).matiere(m.beton); g.boite(0, 1.03, 0, 1.0, 0.07, 0.34); }
        else if (c2 === A.GARDE) {
          if (genreAlentours === 'mer') { g.couleur(0.8, 0.82, 0.85).matiere(m.metal); g.tube([[-0.5, 1.02, 0], [0.5, 1.02, 0]], 0.024, 8, { bouts: false }); for (i = 0; i < 3; i++) g.tube([[-0.5, 0.26 + i * 0.24, 0], [0.5, 0.26 + i * 0.24, 0]], 0.007, 5, { bouts: false }); g.cylindre(-0.45, 0, 0, 0.02, 0.018, 1.02, 8, 0); g.cylindre(-0.45, 0, 0, 0.05, 0.04, 0.03, 10, 1); }
          else { g.couleur(0.13, 0.13, 0.15).matiere(m.metal); g.boite(0, 1.0, 0, 1.0, 0.045, 0.06); g.boite(0, 0.14, 0, 1.0, 0.03, 0.03); g.boite(-0.475, 0.5, 0, 0.045, 1.0, 0.045); for (i = 0; i < 7; i++) g.boite(-0.43 + i * 0.143, 0.56, 0, 0.016, 0.84, 0.016, 1 | 2 | 16 | 32); if (N.pieces[k].type !== 'toit') for (i = 0; i < 3; i++) g.anneau(-0.286 + i * 0.286, 0.86, 0, 0.055, 0.008, 10, 3, 'z'); }
        } else if (c2 === A.GRILLE) {
          g.couleur(0.1, 0.1, 0.11).matiere(m.metal);
          g.boite(0, 1.84, 0, 1.0, 0.05, 0.04); g.boite(0, 0.15, 0, 1.0, 0.05, 0.04);
          for (i = 0; i < 7; i++) { g.cylindre(-0.43 + i * 0.143, 0.05, 0, 0.012, 0.012, 1.98, 6, 0); g.cylindre(-0.43 + i * 0.143, 2.03, 0, 0.026, 0.0, 0.14, 6, 0); }
        } else if (c2 === A.VITRE || c2 === A.FEN) {
          var Pf = N.pieces[k], St = style(Pf), bl = genreAlentours === 'mer' ? [0.82, 0.83, 0.85] : Pf.T.mur === 'boiserie' ? [0.5, 0.34, 0.22] : [0.93, 0.93, 0.9];
          g.couleur(bl[0], bl[1], bl[2]).matiere(Pf.T.mur === 'boiserie' ? m.bois : 0);
          // dormant, tablette intérieure, appui en pierre dehors, encadrements
          g.boite(0, 0.915, 0, 1.0, 0.05, 0.16); g.boite(0, 2.08, 0, 1.0, 0.07, 0.14); g.boite(-0.47, 1.5, 0, 0.06, 1.2, 0.14); g.boite(0.47, 1.5, 0, 0.06, 1.2, 0.14);
          g.boite(0, 0.95, -sensD * 0.09, 1.06, 0.03, 0.2);
          cadre(g, 0, 1.5, -sensD > 0 ? 0 : -0.022, 1.12, 1.34, 0.085, 0.022);
          if (e >= N.sol && genreAlentours !== 'mer') { g.couleur(0.78, 0.75, 0.68).matiere(m.pierre); g.boite(0, 0.88, sensD * 0.09, 1.12, 0.07, 0.2); g.boite(0, 2.17, sensD * 0.05, 1.12, 0.16, 0.1); }
          if (volets && e >= N.sol) for (i = -1; i <= 1; i += 2) { g.couleur(volets[0], volets[1], volets[2]).matiere(m.lambris); g.boite(i * 0.73, 1.5, sensD * 0.05, 0.42, 1.24, 0.04); g.couleur(volets[0] * 0.8, volets[1] * 0.8, volets[2] * 0.8).matiere(m.bois); g.boite(i * 0.73, 1.16, sensD * 0.078, 0.4, 0.07, 0.016); g.boite(i * 0.73, 1.84, sensD * 0.078, 0.4, 0.07, 0.016); }
          if (c2 === A.VITRE) {
            g.couleur(bl[0], bl[1], bl[2]).matiere(0); g.boite(0, 1.5, 0, 0.035, 1.14, 0.05); g.boite(0, 1.66, 0, 0.9, 0.03, 0.045);
            g.verre = true; g.couleur(0.2, 0.28, 0.36).matiere(0); g.quad(-0.45, 0.93, 0, 0.45, 0.93, 0, 0.45, 2.05, 0, -0.45, 2.05, 0, 0, 0, 1); g.verre = false;
          }
          // rideaux (1) ou store roulé (2), côté pièce ; radiateur sous la fenêtre si la place est libre
          if (!Pf.ext && St[2]) {
            g.bouger(0, 0, 0, 0, sensD > 0 ? Math.PI : 0, 0);
            if (St[2] === 1) { var cr = RIDEAUX[Math.floor(h2(Pf.i, 8) * RIDEAUX.length)]; rideau(g, -1, cr, 2.3, 0.7); rideau(g, 1, cr, 2.3, 0.7); g.couleur(0.72, 0.58, 0.3).matiere(m.metal_poli); g.tube([[-0.56, 2.32, 0.11], [0.56, 2.32, 0.11]], 0.013, 8); g.boule(-0.58, 2.32, 0.11, 0.028); g.boule(0.58, 2.32, 0.11, 0.028); }
            else { g.couleur(0.82, 0.8, 0.74).matiere(m.tissu); g.boite(0, 2.0, 0.085, 0.96, 0.26, 0.012); g.couleur(0.9, 0.9, 0.88).matiere(0); g.cylindre(0, 0, 0, 0, 0, 0.0001, 3, 0); g.tube([[-0.49, 2.15, 0.085], [0.49, 2.15, 0.085]], 0.03, 8); }
            var ix = sensD > 0 === !mi[2] ? x - (mi[2] ? 1 : 0) : x, iz = !mi[2] && sensD > 0 ? z - 1 : z; if (mi[2]) ix = sensD > 0 ? x : x - 1; else iz = sensD > 0 ? z - 1 : z;
            if (O.pieceEn(N, e, ix, iz) === k && N.occ[e * n + iz * W + ix] === OCC.LIBRE && e >= N.sol) { g.couleur(0.92, 0.92, 0.9).matiere(0); g.boite(0, 0.44, 0.07, 0.8, 0.5, 0.05, 63, 0.015); for (i = 0; i < 9; i++) g.boite(-0.34 + i * 0.085, 0.44, 0.1, 0.06, 0.5, 0.024, 63, 0.01); g.couleur(0.7, 0.56, 0.3).matiere(m.metal_poli); g.tube([[0.43, 0.02, 0.07], [0.43, 0.26, 0.07], [0.4, 0.26, 0.07]], 0.009, 6); }
            g.revenir();
          }
        } else if (c2 === A.PORTE) {
          var Pp = N.portes[d === 0 ? N.pN[e * n + z * W + x] : N.pO[e * n + z * W + x]];
          if (Pp.genre === 'fen') { g.couleur(0.93, 0.93, 0.9).matiere(0); g.boite(0, 0.46, 0, 0.001, 0.001, 0.001); }
          var cm = window.CED_OUVRANTS.cadre(N, Pp);
          for (i = -1; i <= 1; i += 2) { // chambranle mouluré : chaque face prend la lumière de sa pièce
            var kf = mi[2] ? O.pieceEn(N, e, i > 0 ? x - 1 : x, z) : O.pieceEn(N, e, x, i > 0 ? z : z - 1), gf = kf < 0 ? g : geoDe(kf);
            if (gf !== g) gf.placer(mi[0], yb, mi[1], mi[2] ? Math.PI / 2 : 0);
            gf.emissif(0).couleur(cm[1], cm[2], cm[3]).matiere(cm[0]); gf.bouger(0, 0, 0, 0, i > 0 ? 0 : Math.PI, 0);
            gf.boite(-0.465, 1.025, 0.0425, 0.07, 2.05, 0.085); gf.boite(0.465, 1.025, 0.0425, 0.07, 2.05, 0.085); gf.boite(0, 2.068, 0.0425, 1.0, 0.1, 0.085);
            gf.boite(-0.5, 1.06, 0.094, 0.1, 2.12, 0.026); gf.boite(0.5, 1.06, 0.094, 0.1, 2.12, 0.026); gf.boite(0, 2.13, 0.094, 1.1, 0.1, 0.026); gf.boite(0, 2.2, 0.1, 1.16, 0.045, 0.05);
            gf.revenir();
          }
          g.couleur(0.55, 0.5, 0.44).matiere(cm[0] === m.metal ? m.metal : m.marbre); g.boite(0, 0.006, 0, 0.88, 0.012, 0.2);
        }
      }
    }

    // --- 4. piliers au bout des murs (là où un mur s'arrête sur une ouverture) ---
    for (e = 0; e < N.E; e++) for (z = 0; z <= H; z++) for (x = 0; x <= W; x++) {
      var up = z > 0 && x < W ? plein(N.mO[e * n + (z - 1) * W + x]) : false, dn = z < H && x < W ? plein(N.mO[e * n + z * W + x]) : false;
      var lf = x > 0 && z < H ? plein(N.mN[e * n + z * W + x - 1]) : false, rt = x < W && z < H ? plein(N.mN[e * n + z * W + x]) : false;
      if ((up ? 1 : 0) + (dn ? 1 : 0) + (lf ? 1 : 0) + (rt ? 1 : 0) !== 1) continue;
      var cand = [[x, z], [x - 1, z], [x, z - 1], [x - 1, z - 1]], kd = -1;
      for (i = 0; i < 4; i++) { var kk = O.pieceEn(N, e, cand[i][0], cand[i][1]); if (kk >= 0 && !N.pieces[kk].ext) { kd = kk; break; } }
      if (kd < 0) continue;
      g = geoDe(kd); g.placer(x, e * HE, z, 0); g.emissif(0);
      var tm = N.pieces[kd].T.mur;
      if (tm === 'pierre' || tm === 'velours') { g.couleur(0.86, 0.83, 0.76).matiere(m.marbre); g.boite(0, 0.1, 0, 0.36, 0.2, 0.36); g.tour(0, 0.2, 0, [[0.16, 0], [0.165, 0.03], [0.13, 0.07], [0.13, 0.07], [0.12, 2.16], [0.12, 2.16], [0.15, 2.2], [0.14, 2.24], [0.17, 2.32]], 18); g.boite(0, HC - 0.11, 0, 0.36, 0.22, 0.36); }
      else { if (tm === 'boiserie' || tm === 'lambris') g.couleur(0.44, 0.29, 0.18).matiere(m.bois); else g.couleur(0.9, 0.89, 0.85).matiere(0); g.boite(0, HC / 2, 0, 0.17, HC, 0.17); g.boite(0, 0.08, 0, 0.21, 0.16, 0.21); g.boite(0, HC - 0.07, 0, 0.23, 0.14, 0.23); }
    }

    // --- 5. escaliers ---
    for (i = 0; i < N.escaliers.length; i++) {
      var Se = N.escaliers[i];
      g = geoDe(Se.piece);
      var larg = (Se.d === 0 || Se.d === 2) ? Se.w : Se.h, marches = Se.len * 4, mh = HE / marches, pm = 1 / 4, rustique = N.pieces[Se.piece].T.mur === 'beton' || N.pieces[Se.piece].T.mur === 'acier';
      g.placer(Se.x + Se.w / 2, Se.e * HE, Se.y + Se.h / 2, Math.atan2(-DX[Se.d], DY[Se.d])); g.emissif(0);
      for (j = 0; j < marches; j++) {
        var zc = -Se.len / 2 + (j + 0.5) * pm, hh = (j + 1) * mh;
        g.couleur(0.56, 0.4, 0.26).matiere(rustique ? m.beton : m.bois); g.boite(0, hh - 0.018, zc - 0.015, larg - 0.02, 0.036, pm + 0.03);
        g.couleur(0.9, 0.88, 0.83).matiere(m.platre); g.quad(larg / 2, hh - mh - 0.0, zc - pm / 2, -larg / 2, hh - mh, zc - pm / 2, -larg / 2, hh - 0.03, zc - pm / 2, larg / 2, hh - 0.03, zc - pm / 2, 0, 0, -1);
        for (var cq = -1; cq <= 1; cq += 2) { if (cq > 0) g.quad(larg / 2 - 0.01, 0, zc + pm / 2, larg / 2 - 0.01, 0, zc - pm / 2, larg / 2 - 0.01, hh, zc - pm / 2, larg / 2 - 0.01, hh, zc + pm / 2, 1, 0, 0); else g.quad(-larg / 2 + 0.01, 0, zc - pm / 2, -larg / 2 + 0.01, 0, zc + pm / 2, -larg / 2 + 0.01, hh, zc + pm / 2, -larg / 2 + 0.01, hh, zc - pm / 2, -1, 0, 0); }
        // tapis d'escalier et tringles
        if (!rustique) { g.couleur(0.46, 0.12, 0.14).matiere(m.moquette); g.boite(0, hh + 0.004, zc - 0.01, larg * 0.56, 0.01, pm + 0.02, 4 | 32 | 1 | 2); g.boite(0, hh - mh / 2, zc - pm / 2 - 0.012, larg * 0.56, mh - 0.03, 0.008, 32 | 1 | 2); g.couleur(0.8, 0.64, 0.3).matiere(m.metal_poli); g.tube([[-larg * 0.3, hh - mh + 0.014, zc - pm / 2 - 0.02], [larg * 0.3, hh - mh + 0.014, zc - pm / 2 - 0.02]], 0.006, 5); }
        // balustres
        for (var cote = -1; cote <= 1; cote += 2) { g.couleur(rustique ? 0.3 : 0.92, rustique ? 0.3 : 0.91, rustique ? 0.32 : 0.87).matiere(rustique ? m.metal : 0); if (rustique) { if (j % 2 === 0) g.cylindre(cote * (larg / 2 - 0.06), hh, zc, 0.014, 0.014, 0.92, 6, 0); } else g.tour(cote * (larg / 2 - 0.06), hh, zc, [[0.018, 0], [0.018, 0.1], [0.028, 0.14], [0.014, 0.2], [0.026, 0.46], [0.013, 0.74], [0.018, 0.78], [0.018, 0.9]], 8); }
      }
      g.couleur(0.38, 0.25, 0.16).matiere(rustique ? m.metal : m.bois);
      for (cote = -1; cote <= 1; cote += 2) { var xr = cote * (larg / 2 - 0.06); g.tube([[xr, mh + 0.93, -Se.len / 2], [xr, HE + 0.93, Se.len / 2]], 0.032, 8, { plat: 1.3 }); g.boite(xr, 0.6, -Se.len / 2 - 0.06, 0.1, 1.2, 0.1); g.boule(xr, 1.25, -Se.len / 2 - 0.06, 0.07); }
    }

    // --- 6. meubles ---
    // Rien ne traverse un mur : ce qui dépasse (feuilles, rabat de carton, dossier) est ramené devant la cloison de la pièce ;
    // dehors, les feuilles d'un arbre qui entreraient dans une pièce sont retirées.
    function raboter(g, n0, i0, M) {
      var f = g.f, v, t, cx = Math.floor(M.x), cz = Math.floor(M.y), lim = [1e9, 1e9, 1e9, 1e9];
      if (M.piece >= 0 && !N.pieces[M.piece].ext) {
        for (var d1 = 0; d1 < 4; d1++) for (var px = cx, pz = cz, q = 0; q < 4; q++) {
          var cd = O.areteCode(N, M.e, px, pz, d1);
          if (cd) { lim[d1] = (d1 === 0 ? pz : d1 === 1 ? px + 1 : d1 === 2 ? pz + 1 : px) + (d1 === 0 || d1 === 3 ? 0.062 : -0.062); break; }
          px += DX[d1]; pz += DY[d1]; if (px < 0 || pz < 0 || px >= W || pz >= H) break;
        }
        for (v = n0; v < g.n; v++) {
          var o = v * 10;
          if (lim[0] < 1e8 && f[o + 2] < lim[0]) f[o + 2] = lim[0]; if (lim[2] < 1e8 && f[o + 2] > lim[2]) f[o + 2] = lim[2];
          if (lim[3] < 1e8 && f[o] < lim[3]) f[o] = lim[3]; if (lim[1] < 1e8 && f[o] > lim[1]) f[o] = lim[1];
        }
      } else if (M.T.h > 1.4) {
        for (t = i0; t < g.idx.length; t += 3) for (v = 0; v < 3; v++) {
          var p = g.idx[t + v] * 10, ev = Math.max(M.e, Math.floor(f[p + 1] / HE)), kp = ev < N.E ? O.pieceEn(N, ev, Math.floor(f[p]), Math.floor(f[p + 2])) : -1;
          if (kp >= 0 && !N.pieces[kp].ext) { g.idx[t + 1] = g.idx[t + 2] = g.idx[t]; break; }
        }
      }
    }
    for (i = 0; i < N.meubles.length; i++) {
      var M = N.meubles[i];
      g = M.piece >= 0 ? (M.T.lu ? geoLum(M.piece) : geoDe(M.piece)) : geoExt(M.e);
      var ym = M.e * HE + O.hauteurEn(N, M.e, M.x, M.y);
      var kl = Math.max(1, Math.ceil(M.T.l - 0.1));
      g.placer(M.x, ym, M.y, Math.atan2(-DX[M.r], DY[M.r]), M.T.mur ? 1 : Math.min(1, (kl - 0.05) / M.T.l)); g.emissif(0); g.matiere(0); g.bis = -1; g.dr = 0;
      var n0 = g.n, i0 = g.idx.length;
      MOD.meuble(g, M.t, M.T, { h: h2(i * 0.6180339, 7), s: h2(M.piece + 1, 23), t: M.piece >= 0 ? N.pieces[M.piece].type : 'dehors', fin: FIN, creux: 1 });
      raboter(g, n0, i0, M); monde.poids[M.t] = (monde.poids[M.t] || 0) + g.n - n0;
      if (M.cont >= 0) monde.ex[i] = g.ex;
      if (g.pile.length) { if (window.console) console.error('modèle « ' + M.t + ' » : repère non refermé'); g.loc = null; g.pile.length = 0; }
    }

    // --- 6 bis. habillage : tapis, appliques, pilastres, radiateurs… (rendu/habillage.js) ---
    monde.habillage = window.CED_HABILLAGE.habiller({ N: N, O: O, D: D, geoDe: geoDe, geoLum: geoLum, style: style, fin: FIN });
    monde.facades = window.CED_FACADES.habiller({ N: N, O: O, D: D, geoExt: geoExt, geoDe: geoDe, fin: FIN }); // rendu/facades.js

    // --- 7. luminaires, interrupteurs, caméras, lasers, grappins ---
    for (i = 0; i < N.lumieres.length; i++) {
      var Lm = N.lumieres[i];
      if (!Lm.plafond) continue;
      g = geoLum(Lm.piece); g.placer(Lm.x, Lm.e * HE + HC, Lm.y, (Lm.x * 3 + Lm.y) % 2 ? Math.PI / 2 : 0); g.emissif(0);
      MOD.luminaire(g, style(N.pieces[Lm.piece])[0], h2(Lm.piece, 4), N.pieces[Lm.piece].type === 'escalier' ? HE - HC : 0);
    }
    for (i = 0; i < N.inters.length; i++) {
      var I = N.inters[i];
      g = geoDe(I.piece); g.placer(I.x + DX[I.d] * 0.045, I.e * HE + 1.2, I.y + DY[I.d] * 0.045, ANGLE[I.d]); // plaque, cadre, bascule et veilleuse orange
      g.couleur(0.95, 0.95, 0.92).matiere(0).emissif(0.06); g.boite(0, 0, -0.008, 0.1, 0.1, 0.022, 63, 0.006); g.couleur(0.86, 0.86, 0.83); g.boite(0, 0, 0.004, 0.064, 0.072, 0.003, 63, 0.001); g.couleur(0.97, 0.97, 0.95); g.bouger(0, 0, 0.007, 0.12); g.boite(0, 0, 0, 0.056, 0.064, 0.01, 63, 0.003); g.revenir(); g.couleur(1, 0.6, 0.2).emissif(0.95); g.boite(0, 0.034, 0.013, 0.012, 0.005, 0.002, 63); g.emissif(0);
    }
    for (i = 0; i < N.cameras.length; i++) {
      var C = N.cameras[i];
      g = geoDe(C.piece); g.placer(C.x, C.e * HE + C.z, C.y, 0); g.couleur(0.86, 0.87, 0.89).matiere(0); g.emissif(0);
      g.cylindre(0, 0.2, 0, 0.07, 0.07, 0.03, 14, 3); g.cylindre(0, 0.06, 0, 0.018, 0.018, 0.15, 8, 0);
    }
    for (i = 0; i < N.lasers.length; i++) {
      var La = N.lasers[i], kl2 = O.pieceEn(N, La.e, Math.floor((La.x1 + La.x2) / 2), Math.floor((La.y1 + La.y2) / 2));
      g = kl2 >= 0 ? geoDe(kl2) : geoExt(La.e); g.emissif(0);
      [[La.x1, La.y1], [La.x2, La.y2]].forEach(function (q) { g.placer(q[0], La.e * HE, q[1], 0); g.couleur(0.14, 0.14, 0.16).matiere(m.metal); g.cylindre(0, 0, 0, 0.07, 0.06, 0.02, 10, 1); g.cylindre(0, 0.02, 0, 0.018, 0.018, La.h, 8, 1); g.boite(0, La.h, 0, 0.09, 0.12, 0.09); g.couleur(1, 0.15, 0.1).matiere(0).emissif(0.8); g.boite(0, La.h, 0, 0.03, 0.03, 0.095, 16 | 32); g.boite(0, La.h, 0, 0.095, 0.03, 0.03, 1 | 2); g.emissif(0); });
    }
    for (i = 0; i < N.grappins.length; i++) {
      var Gr = N.grappins[i], kg = O.pieceEn(N, Gr.e1, Math.floor(Gr.x1), Math.floor(Gr.y1));
      g = kg >= 0 ? geoDe(kg) : geoExt(Gr.e1); g.placer(Gr.x1, Gr.e1 * HE, Gr.y1, 0); g.couleur(0.7, 0.7, 0.75).matiere(m.metal); g.emissif(0);
      g.boite(0, 1.0, 0, 0.12, 0.08, 0.12); g.anneau(0, 0.9, 0, 0.07, 0.014, 14, 6, 'z');
    }
    // petits détails des murs : prises, issues de secours, extincteurs, détecteurs, tuyaux
    for (i = 0; i < N.portes.length; i++) {
      var Po = N.portes[i], kA = Po.a, kB = Po.b;
      if (Po.genre === 'fen' || Po.genre === 'grille') continue;
      for (j = 0; j < 2; j++) {
        k = j ? kB : kA; var ot = j ? kA : kB;
        if (k === undefined || k < 0 || N.pieces[k].ext || !style(N.pieces[k])[4]) continue;
        if (!(ot >= 0 && (N.pieces[ot].ext || style(N.pieces[ot])[4]))) continue;
        // côté de la pièce k par rapport à l'arête
        var pcx = Po.x, pcz = Po.y, cotePiece = O.pieceEn(N, Po.e, pcx, pcz) === k ? Po.cote : (Po.cote + 2) & 3, mq = Po.cote === 0 ? [Po.x + 0.5, Po.y] : [Po.x, Po.y + 0.5];
        g = geoLum(k); g.placer(mq[0], Po.e * HE, mq[1], ANGLE[cotePiece]); g.emissif(0);
        g.couleur(0.9, 0.9, 0.88).matiere(0); g.boite(0, 2.42, 0.03, 0.44, 0.2, 0.05); g.image('sortie', 0, 2.42, 0.0565, 0.42, 0.175, { em: 0.42, mat: 100, miroir: i % 2 });
      }
    }
    monde.temps.geometrie = Math.round(performance.now() - t00); t00 = performance.now();

    // --- 8. alentours : le sol au-delà du plan et la silhouette de ce qui entoure le lieu ---
    (function () {
      var eS = N.sol, yS = eS * HE, B = 150, q, ga = geoExt(eS), ya = genreAlentours === 'mer' ? yS - 0.3 : yS - 0.04;
      ga.placer(0, 0, 0, 0); ga.emissif(0);
      couleurMur(ga, genreAlentours === 'mer' ? SOLS.eau : genreAlentours === 'campagne' ? SOLS.herbe : SOLS.asphalte);
      function bande(x0, z0, x1, z1) { ga.quad(x0, ya, z1, x1, ya, z1, x1, ya, z0, x0, ya, z0, 0, 1, 0); }
      bande(-B, -B, W + B, 0); bande(-B, H, W + B, H + B); bande(-B, 0, 0, H); bande(W, 0, W + B, H);
      for (z = 0; z < H; z++) for (x = 0; x < W; x++) if (N.piece[eS * n + z * W + x] < 0 && (eS === 0 || N.piece[(eS - 1) * n + z * W + x] < 0)) bande(x, z, x + 1, z + 1);
      for (q = 0; q < 4; q++) {
        var long = (q & 1) ? H : W, pas = genreAlentours === 'ville' ? 15 : genreAlentours === 'campagne' ? 5 : 60;
        for (j = -3; j * pas < long + 45; j++) {
          var hz = h2(j * 1.37 + q * 9.1, N.W), hz2 = h2(j * 2.11 + q * 3.3, N.H), le = j * pas + hz * 5, rec = 16 + hz2 * 22;
          var px = q === 0 || q === 2 ? le : q === 1 ? W + rec : -rec, pz = q === 0 ? -rec : q === 2 ? H + rec : le;
          if (genreAlentours === 'ville') {
            var lg = 9 + hz * 5, pf = 9 + hz2 * 6, ho = 8 + Math.floor(h2(j, q + 5) * 6) * 3, f, c, ton = 0.26 + hz2 * 0.2;
            if (q === 1) px += pf / 2; if (q === 3) px -= pf / 2; if (q === 0) pz -= pf / 2; if (q === 2) pz += pf / 2;
            ga.placer(px, yS, pz, ANGLE[(q + 0) & 3] * (q & 1 ? 1 : 1)); // z local : vers le lieu
            ga.couleur(ton, ton * 0.96, ton * 0.92).matiere(hz > 0.5 ? m.brique : m.beton); if (hz > 0.5) ga.couleur(ton * 1.3, ton * 0.8, ton * 0.66);
            ga.boite(0, ho / 2, -0.0, lg, ho, pf, 1 | 2 | 4 | 16 | 32, 0);
            ga.couleur(0.5, 0.48, 0.45).matiere(m.beton); ga.boite(0, ho + 0.1, 0, lg + 0.5, 0.35, pf + 0.5); ga.boite(0, 3.2, pf / 2, lg, 0.2, 0.3);
            for (f = 0; f * 3 + 3 <= ho; f++) for (c = 0; c < 4; c++) {
              var al2 = h2(j * 7.3 + f * 1.9 + c * 0.7, q + 11) <= 0.26, chaud = h2(f + c, j) > 0.4, xf = (c - 1.5) * lg / 4.4, yf = 1.8 + f * 3;
              ga.couleur(0.74, 0.71, 0.66).matiere(m.beton); ga.boite(xf, yf - 0.8, pf / 2 + 0.06, 1.5, 0.1, 0.16, 1 | 2 | 4 | 8 | 16);
              if (al2) ga.couleur(chaud ? 1 : 0.6, chaud ? 0.74 : 0.78, chaud ? 0.4 : 1).matiere(0).emissif(0.42); else ga.couleur(0.06, 0.08, 0.12).matiere(m.laque).emissif(0);
              ga.boite(xf, yf, pf / 2 + 0.02, 1.25, 1.5, 0.05, 16); ga.emissif(0);
              ga.couleur(0.8, 0.79, 0.75).matiere(0); ga.boite(xf, yf, pf / 2 + 0.05, 0.06, 1.5, 0.04, 1 | 2 | 16); ga.boite(xf, yf + 0.2, pf / 2 + 0.05, 1.25, 0.06, 0.04, 4 | 8 | 16);
            }
          } else if (genreAlentours === 'campagne') {
            ga.placer(px, yS, pz, hz * 6.28); MOD.meuble(ga, hz2 > 0.45 ? 'sapin' : 'arbre', { l: 1, p: 1, h: 6 + hz * 5 }, { h: hz, s: hz, t: 'dehors', fin: 0, loin: 1 }); ga.emissif(0);
          } else {
            var loin = 55 + hz2 * 50;
            px = q === 0 || q === 2 ? le : q === 1 ? W + loin : -loin; pz = q === 0 ? -loin : q === 2 ? H + loin : le;
            if (q === 0) {
              ga.placer(px, yS, -135, 0); ga.couleur(0.12, 0.14, 0.18).matiere(m.feuillage); ga.nappe(function (u, v) { return [(u - 0.5) * 66, (1 - Math.abs(v - 0.5) * 2) * (3 + 5 * Math.abs(Math.sin(u * 5 + j)) + hz * 4) - 0.4, (0.5 - v) * 16]; }, 14, 4);
              for (c = 0; c < 9; c++) { ga.couleur(1, 0.82, 0.5).matiere(0).emissif(0.5); ga.boite(-28 + c * 7 + h2(c, j) * 5, 0.6 + h2(c, j + 3) * 3.0, 6, 0.6, 0.6, 0.1, 16); }
              ga.emissif(0);
            } else {
              ga.placer(px, yS, pz, q & 1 ? Math.PI / 2 : 0); ga.couleur(0.86, 0.87, 0.9).matiere(m.laque); ga.profil([[-6.5, 0.9], [6, 0.9], [7.6, 1.4], [5.4, -0.5], [-6, -0.5]], 0, 0, 0, 3.4, 'z'); ga.boite(-0.6, 1.6, 0, 6, 1.3, 2.6); ga.boite(-1, 2.7, 0, 3.4, 1, 2.2); ga.couleur(0.05, 0.07, 0.1); ga.boite(-0.6, 1.7, 0, 6.05, 0.5, 2.65); ga.couleur(0.8, 0.8, 0.82); ga.cylindre(-1, 3.2, 0, 0.05, 0.03, 2, 5, 0);
              ga.couleur(1, 0.9, 0.6).matiere(0).emissif(0.9); ga.boule(-1, 5.3, 0, 0.16); ga.boite(0.4, 1.7, 0, 0.6, 0.3, 2.7, 16 | 32); ga.emissif(0);
            }
          }
        }
      }
      // touffes d'herbe au pied des murs et au hasard des pelouses
      if (genreAlentours !== 'mer') for (z = 0; z < H; z++) for (x = 0; x < W; x++) {
        k = N.piece[eS * n + z * W + x]; if (k < 0 || N.pieces[k].T.sol !== 'herbe') continue;
        var hh2 = h2(x * 1.7 + z * 3.9, 3); if (hh2 > (FIN ? 0.72 : 0.25)) continue;
        g = geoDe(k); g.emissif(0); g.matiere(0);
        for (c = 0; c < (FIN ? 4 : 2); c++) { var th = 0.7 + h2(x + c, z) * 0.6, tc = 1.15 + h2(z + c, x) * 0.35; g.placer(x + h2(x, z + c), yS, z + h2(z, x + c), hh2 * 20 + c * 1.6); g.couleur(0.62 * tc, 1.12 * tc, 0.42 * tc); MOD.K.carteFeuilles(g, 'herbe', [0, 0.085 * th, 0], [0.2 * th, 0, 0], [0.015, 0.09 * th, 0.02], [0, 1, 0]); }
      }
    })();

    // --- 9. cases de lumière des sommets de meubles, puis envoi à la carte graphique ---
    var tous = [], lignes = basCarte;
    function ranger(liste, clef, dehors, e2, type, lum) {
      var gg = liste; if (!gg || gg.vide()) return null;
      if (cuit) { var base = lignes * LW, nbv = gg.n; for (var q = 0; q < nbv; q++) if (gg.s[q * 40 + 15] < 64 || gg.c[q * 20 + 18] === 0 && gg.c[q * 20 + 19] === 0) gg.caseLumiere(q, (base + q) % LW + 0.5, Math.floor((base + q) / LW) + 0.5, 0); lignes += Math.ceil(nbv / LW); }
      var lot = moteur.lot(gg), P2 = clef >= 0 ? N.pieces[clef] : null;
      if (P2 && !P2.ext) {
        var Ls = P2.lums.map(function (w) { return N.lumieres[w]; }).filter(function (w) { return !w.ext; });
        lot.lampes = new Float32Array(Ls.length * 4); Ls.forEach(function (w, q2) { lot.lampes[q2 * 4] = w.x; lot.lampes[q2 * 4 + 1] = w.e * HE + (w.plafond ? 2.5 : w.z); lot.lampes[q2 * 4 + 2] = w.y; lot.lampes[q2 * 4 + 3] = w.i / 100; });
        lot.tl = style(P2)[3]; var som = 0, nbc = 0; for (var c3 = 0; c3 < n; c3++) if (N.piece[P2.e * n + c3] === clef) { som += N.lum[P2.e * n + c3]; nbc++; } lot.niv = nbc ? som / nbc / 100 : 0;
      }
      monde.sommets += lot.sommets; monde.triangles += lot.n / 3;
      tous.push(lot);
      monde.lots.push({ k: clef, e: e2, ext: dehors, lot: lot, lampe: 0, type: type, lum: !!lum });
      return lot;
    }
    monde.sommets = 0; monde.triangles = 0;
    // le drapeau des faces est posé par caseLumiere : les sommets de meubles ont 0
    var plan = { l: LW, h: 0, pieces: [], lots: tous, rue: genreAlentours !== 'campagne', min: [0, 0, 0], max: [W, (N.E + 0.8) * HE, H] }, parPiece = [];
    for (k = 0; k < N.pieces.length; k++) {
      var Pk = N.pieces[k], l1 = ranger(geos[k], k, Pk.ext, Pk.e, Pk.type), l2 = ranger(geosLum[k], k, Pk.ext, Pk.e, Pk.type, 1);
      if (l1 || l2) parPiece.push({ cle: k, lots: [l1, l2], opaques: [l1], P: Pk });
    }
    for (e = 0; e < N.E; e++) { var l3 = ranger(geosExt[e], -1, true, e, 'facade'); if (l3 || facesDe['x' + e]) parPiece.push({ cle: 'x' + e, lots: [l3], opaques: [l3], P: null }); }
    monde.temps.envoi = Math.round(performance.now() - t00); t00 = performance.now();
    if (cuit) {
      var total = 0; parPiece.forEach(function (q) { total += (facesDe[q.cle] || []).length; });
      plan.faces = new Float32Array(total); plan.h = lignes; var f0 = 0;
      parPiece.forEach(function (q) {
        var F = facesDe[q.cle] || [], dehors = !q.P || q.P.ext, lam = [], vir = [];
        plan.faces.set(F, f0 * 14);
        if (q.P) q.P.lums.forEach(function (w) { var w2 = N.lumieres[w]; if (!w2.ext) lam.push([w2.x, w2.e * HE + (w2.plafond ? 2.5 : w2.z), w2.y, w2.i / 100, 0]); });
        if (dehors) N.lumieres.forEach(function (w2) { if (!w2.ext) return; var mn = q.lots[0] ? q.lots[0].min : null, mx = q.lots[0] ? q.lots[0].max : null; if (!mn || w2.x < mn[0] - 8 || w2.x > mx[0] + 8 || w2.y < mn[2] - 8 || w2.y > mx[2] + 8 || (q.P && w2.e !== q.P.e)) return; lam.push([w2.x + (w2.z > 3 ? 0 : 0), w2.e * HE + w2.z - (w2.z > 3 ? 0.35 : 0), w2.y, w2.i / 100 * (w2.z < 1 ? 0.4 : 1.3), 1]); });
        if (!dehors && q.P.type !== 'tremie') {
          // lumières d'essai au plafond : elles mesurent les creux (dessous des tables, pied des armoires)
          var cases = []; for (var c4 = 0; c4 < n; c4++) if (N.piece[q.P.e * n + c4] === q.cle && N.occ[q.P.e * n + c4] !== OCC.HAUT) cases.push(c4);
          var nv = Math.min(FIN ? 14 : 8, Math.max(3, Math.round(cases.length / 5))), pasv = cases.length / nv;
          for (var c5 = 0; c5 < nv && cases.length; c5++) { var cc = cases[Math.floor((c5 + 0.5) * pasv)]; vir.push([cc % W + 0.5, q.P.e * HE + 2.35, Math.floor(cc / W) + 0.5]); }
        }
        plan.pieces.push({ lots: q.lots, opaques: q.opaques, f0: f0, fn: F.length / 14, lampes: lam, virtuelles: vir, dehors: dehors });
        f0 += F.length / 14;
      });
      monde.cuisson = plan.h <= 8190 ? moteur.cuire(plan) : null;
      monde.temps.cuisson = Math.round(performance.now() - t00); monde.faces = nFaces;
    }
    geos = null; geosLum = null; geosExt = null; facesDe = null; plan = null;

    // --- lumière d'un point : pénombre de la case, et lampes de la pièce ---
    var Lt = [0, 0, 0, 0], lotDe = {};
    monde.lots.forEach(function (q) { if (q.k >= 0 && !q.lum) lotDe[q.k] = q; });
    var E0 = { amb: [0, 0, 0], lampes: null, lampe: 0, tl: null, niv: 0 };
    monde.eclairement = function (etat, e2, x2, z2) {
      var cx = Math.min(W - 1, Math.max(0, Math.floor(x2))), cz = Math.min(H - 1, Math.max(0, Math.floor(z2))), gg = e2 * n + cz * W + cx, kk = N.piece[gg], dehors = kk < 0 || N.pieces[kk].ext;
      penombre(ambEn(e2, kk, x2, z2), 0, 0.6, 0, dehors, Lt, false);
      E0.amb[0] = Lt[0]; E0.amb[1] = Lt[1]; E0.amb[2] = Lt[2];
      var q = kk >= 0 ? lotDe[kk] : null;
      E0.lampes = q && !dehors ? q.lot.lampes : null; E0.tl = q ? q.lot.tl : null; E0.niv = q ? q.lot.niv : 0; E0.lampe = q ? q.lampe : 0;
      return E0;
    };
    monde.lumiereEn = function (etat, e2, x2, z2, s) {
      var cx = Math.min(W - 1, Math.max(0, Math.floor(x2))), cz = Math.min(H - 1, Math.max(0, Math.floor(z2))), gg = e2 * n + cz * W + cx, kk = N.piece[gg];
      penombre(N.amb[gg], 0, 0.6, 0, kk >= 0 && N.pieces[kk].ext, Lt, false);
      var lamp = 0;
      if (kk >= 0 && etat && etat.cou <= 0) { var st = etat.pi[kk]; lamp = N.lum[gg] / 100 * (st === 2 ? 1 : st === 1 ? 0.35 : 0) * 1.1; }
      s[0] = Lt[0] + lamp; s[1] = Lt[1] + lamp * 0.86; s[2] = Lt[2] + lamp * 0.64;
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

    // Pièces en vue : des rayons partent de la caméra et passent par les ouvertures (portes ouvertes, fenêtres). Le reste n'est pas dessiné.
    var vuA = new Float32Array(N.pieces.length).fill(-9), horloge = 0, voitTout = true;
    monde.vue = function (k) { return voitTout || k < 0 || horloge - vuA[k] < 0.35; };
    // rayons d'un étage, depuis (ox, oz) : nb directions sur ouvert radians. loin : étage vu du dehors ou d'en haut, on s'arrête à la première pièce.
    function rayons(etat, f, ox, oz, la, nb, ouvert, loin) {
      var k0 = O.pieceEn(N, f, Math.floor(ox), Math.floor(oz)), dessus = loin && k0 >= 0 && !N.pieces[k0].ext;
      if (k0 >= 0 && !dessus) vuA[k0] = horloge;
      for (var a = 0; a < nb; a++) {
        var ang = la + (a + 0.5 - nb / 2) / nb * ouvert + Math.sin(horloge * 37 + a) * 0.006, dx = Math.cos(ang), dz = Math.sin(ang), cx = Math.floor(ox), cz = Math.floor(oz), sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1, mur = !dessus;
        var tdx = Math.abs(dx) > 1e-9 ? Math.abs(1 / dx) : 1e30, tdz = Math.abs(dz) > 1e-9 ? Math.abs(1 / dz) : 1e30, tmx = tdx < 1e29 ? (dx > 0 ? cx + 1 - ox : ox - cx) * tdx : 1e30, tmz = tdz < 1e29 ? (dz > 0 ? cz + 1 - oz : oz - cz) * tdz : 1e30;
        for (var q = 0; q < 110; q++) {
          var dir; if (tmx < tmz) { tmx += tdx; dir = sx > 0 ? 1 : 3; } else { tmz += tdz; dir = sz > 0 ? 2 : 0; }
          if (mur) {
            var code = O.areteCode(N, f, cx, cz, dir);
            if (code === A.MONTEE || code === A.MUR && !(ext(O.pieceEn(N, f, cx, cz)) && ext(O.pieceEn(N, f, cx + DX[dir], cz + DY[dir])))) break; // par-dessus un mur d'enceinte, on voit les arbres
            if (code === A.PORTE) { var p = O.aretePorte(N, f, cx, cz, dir), genre = N.portes[p].genre; if (!N.portes[p].vitre && genre !== 'grille' && !(etat && (etat.po[p] & 1)) && !(monde.battant && monde.battant(p) > 0.02)) break; }
          }
          cx += DX[dir]; cz += DY[dir];
          if (cx < 0 || cz < 0 || cx >= W || cz >= H) break;
          var kk = N.piece[f * n + cz * W + cx], dedans = kk >= 0 && !N.pieces[kk].ext;
          if (!mur) { if (dedans) continue; mur = true; } // sous nos pieds : on ne voit rien avant la sortie du bâtiment
          if (kk >= 0) vuA[kk] = horloge;
          if (loin && dedans) break;
        }
      }
    }
    function regarder(etat, vue) {
      horloge += Math.min(0.1, vue.dt || 0.016);
      voitTout = vue.y > (vue.e + 1) * HE + 1 || vue.x < 0 || vue.z < 0 || vue.x >= W || vue.z >= H;
      if (voitTout) return;
      var dehors = vue.dehors, AV = moteur.avant(), la = Math.atan2(AV[2], AV[0]);
      rayons(etat, vue.e, vue.x, vue.z, la, 132, 2.5, false);
      if (dehors) for (var f = N.sol; f < N.E; f++) if (f !== vue.e) rayons(etat, f, vue.x, vue.z, la, 132, 2.5, true);
      // près d'un escalier : ce que l'on voit de l'étage voisin, depuis la trémie
      for (var s = 0; s < N.escaliers.length; s++) {
        var Se = N.escaliers[s], mx = Se.x + Se.w / 2, mz = Se.y + Se.h / 2, ex = vue.x - mx, ez = vue.z - mz;
        if (ex * ex + ez * ez > 81 || (Se.e !== vue.e && Se.e + 1 !== vue.e)) continue;
        rayons(etat, Se.e === vue.e ? Se.e + 1 : Se.e, mx, mz, 0, 64, 6.2832, false);
      }
    }

    // Pièces fixes : celles de l'étage de la caméra, le dehors, et les étages voisins près d'un escalier ou vus du dehors.
    // La caméra est-elle dehors ? (on dessine alors l'intérieur de tous les étages, vu par les fenêtres)
    monde.situer = function (vue) {
      var kcam = O.pieceEn(N, vue.e, Math.floor(vue.x), Math.floor(vue.z));
      vue.dehors = kcam < 0 || N.pieces[kcam].ext;
      return vue;
    };
    monde.dessinerFixe = function (etat, vue) {
      moteur.cuisson(monde.cuisson);
      var presEscalier = false, dehors = monde.situer(vue).dehors;
      for (var s = 0; s < N.escaliers.length; s++) { var Se = N.escaliers[s], dxs = vue.x - (Se.x + Se.w / 2), dzs = vue.z - (Se.y + Se.h / 2); if ((Se.e === vue.e || Se.e + 1 === vue.e) && dxs * dxs + dzs * dzs < 81) presEscalier = true; }
      regarder(etat, vue);
      var dessines = 0;
      for (var q = 0; q < monde.lots.length; q++) {
        var Lq = monde.lots[q], cible = 0;
        if (Lq.k >= 0 && etat && etat.cou <= 0) { var st = etat.pi[Lq.k]; cible = st === 2 ? 1 : st === 1 ? 0.35 : 0; }
        Lq.lampe += (cible - Lq.lampe) * Math.min(1, (vue.dt || 0.016) * 9);
        Lq.vu = false;
        if (Lq.k >= 0 && !monde.vue(Lq.k)) continue;
        if (!Lq.ext && Lq.e !== vue.e && !dehors && !(presEscalier && (Lq.e === vue.e + 1 || Lq.e === vue.e - 1))) continue;
        if (!Lq.ext && Lq.e < N.sol && vue.e >= N.sol && !presEscalier) continue;
        var mn = Lq.lot.min, mx = Lq.lot.max;
        var ddx = vue.x < mn[0] ? mn[0] - vue.x : vue.x > mx[0] ? vue.x - mx[0] : 0, ddz = vue.z < mn[2] ? mn[2] - vue.z : vue.z > mx[2] ? vue.z - mx[2] : 0;
        if (ddx * ddx + ddz * ddz > (Lq.ext ? 8100 : 2500)) continue;
        if (!moteur.visible(Lq.lot)) continue;
        Lq.vu = true;
        moteur.dessinerLot(Lq.lot, Lq.ext ? 1 : Lq.lampe);
        dessines++;
      }
      monde.dessines = dessines;
    };
    monde.dessinerVerre = function () { for (var q = 0; q < monde.lots.length; q++) if (monde.lots[q].vu) moteur.dessinerLotVerre(monde.lots[q].lot, monde.lots[q].lampe); };
    // lots opaques du même étage, près de la caméra : ils portent ombre dans la lumière des lampes torches
    monde.lotsPres = function (vue, rayon) {
      var s = [];
      for (var q = 0; q < monde.lots.length; q++) { var Lq = monde.lots[q], mn = Lq.lot.min, mx = Lq.lot.max; if (Lq.lum || (Lq.e !== vue.e && !(vue.dehors && Lq.e >= N.sol))) continue; var dx = Math.max(mn[0] - vue.x, vue.x - mx[0], 0), dz = Math.max(mn[2] - vue.z, vue.z - mx[2], 0); if (dx * dx + dz * dz < rayon * rayon) s.push(Lq.lot); }
      return s;
    };
    monde.liberer = function () { moteur.libererCuisson(monde.cuisson); monde.cuisson = null; for (var q = 0; q < monde.lots.length; q++) moteur.liberer(monde.lots[q].lot); monde.lots = []; };
    return monde;
  }

  window.CED_MONDE = { creer: creer, HC: HC };
})();
