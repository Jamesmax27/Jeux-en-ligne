
  // ==========================================================================
  // BÂTISSEUR : du plan d'un lieu (PLANS[id]) au lieu bâti N, gardé en cache.
  // Entiers et quatre opérations seulement : le même lieu, à la case près, partout.
  //
  // N = {
  //   id, W, H, E, n (cases d'un étage), sol (indice du rez-de-chaussée),
  //   piece[g]  pièce de la case (−1 : rien), occ[g] occupation (O_…), esc[g] escalier (−1 : aucun),
  //   mN[g], mO[g]  code de l'arête nord et ouest ; pN[g], pO[g]  porte de cette arête (−1 : aucune),
  //   lum[g] lumière des lampes de la pièce (0 à 100), amb[g] lumière sans lampe (lune, fenêtres), bs[g] bruit du sol × 10,
  //   pieces[], portes[], escaliers[], meubles[], emps[] (emplacements d'objets), conts[] (conteneurs),
  //   cachettes[], lumieres[], inters[] (interrupteurs), cameras[], lasers[], rondes[], lits[], roles{},
  //   extraction {e, x0, y0, x1, y1}, depart [[x, y, e]…], grappins[], boites[] (obstacles des voleurs)
  // }
  // ==========================================================================
  var BATIS = {};

  function lieuBati(id) {
    if (!BATIS[id]) {
      if (!PLANS[id]) throw new Error('lieu inconnu : ' + id);
      BATIS[id] = batir(PLANS[id]);
    }
    return BATIS[id];
  }

  function gDe(N, e, x, y) { return e * N.n + y * N.W + x; }
  function areteCode(N, e, x, y, d) {
    if (d === 0) return N.mN[e * N.n + y * N.W + x];
    if (d === 3) return N.mO[e * N.n + y * N.W + x];
    if (d === 2) return y + 1 < N.H ? N.mN[e * N.n + (y + 1) * N.W + x] : A_MUR;
    return x + 1 < N.W ? N.mO[e * N.n + y * N.W + x + 1] : A_MUR;
  }
  function aretePorte(N, e, x, y, d) {
    if (d === 0) return N.pN[e * N.n + y * N.W + x];
    if (d === 3) return N.pO[e * N.n + y * N.W + x];
    if (d === 2) return y + 1 < N.H ? N.pN[e * N.n + (y + 1) * N.W + x] : -1;
    return x + 1 < N.W ? N.pO[e * N.n + y * N.W + x + 1] : -1;
  }
  function poserArete(N, e, x, y, d, code, porte) {
    var g;
    if (d === 0) { g = gDe(N, e, x, y); N.mN[g] = code; N.pN[g] = porte === undefined ? -1 : porte; }
    else if (d === 3) { g = gDe(N, e, x, y); N.mO[g] = code; N.pO[g] = porte === undefined ? -1 : porte; }
    else if (d === 2) { if (y + 1 < N.H) { g = gDe(N, e, x, y + 1); N.mN[g] = code; N.pN[g] = porte === undefined ? -1 : porte; } }
    else if (x + 1 < N.W) { g = gDe(N, e, x + 1, y); N.mO[g] = code; N.pO[g] = porte === undefined ? -1 : porte; }
  }
  function pieceEn(N, e, x, y) { return x < 0 || y < 0 || x >= N.W || y >= N.H ? -1 : N.piece[gDe(N, e, x, y)]; }

  var CODES_CLOS = { haie: A_HAIE, mur: A_MUR, grille: A_GRILLE, muret: A_BAS, garde: A_GARDE };
  var A_BORD = 10;                     // limite du lieu : on ne passe pas, on voit à travers, rien n'est dessiné
  var COTES = { N: 0, E: 1, S: 2, O: 3 };

  // Arête entre deux pièces voisines (a ou b = −1 : rien).
  function areteEntre(N, a, b, e) {
    if (a === b) return A_RIEN;
    var A = a >= 0 ? N.pieces[a] : null, B = b >= 0 ? N.pieces[b] : null;
    if (!A || !B) {
      var X = A || B;
      if (X.type === 'mer' || X.type === 'piscine') return A_RIEN;
      if (X.ext) {
        // un enclos garde sa clôture aussi au bord du plan
        var ex = X.o.dans ? N.parId[X.o.dans] : (X.o.clos ? X.i : -1);
        if (ex !== undefined && ex >= 0 && N.pieces[ex].o.clos) return CODES_CLOS[N.pieces[ex].o.clos] || A_HAIE;
        return e > N.sol ? A_GARDE : A_BORD;
      }
      return A_MUR;
    }
    if (A.ext && B.ext) {
      if (A.type === 'mer' || B.type === 'mer') return A.type === B.type ? A_RIEN : A_GARDE;      // bastingage
      if (A.type === 'piscine' || B.type === 'piscine') return A_RIEN;
      // enclos : une pièce « clos » et celles qui se disent « dans » elle ne sont pas séparées entre elles
      var ea = A.o.dans ? N.parId[A.o.dans] : (A.o.clos ? a : -1), eb = B.o.dans ? N.parId[B.o.dans] : (B.o.clos ? b : -1);
      if (ea === undefined) ea = -1;
      if (eb === undefined) eb = -1;
      if (ea >= 0 && ea === eb) return A_RIEN;
      var clos = ea >= 0 ? N.pieces[ea].o.clos : (eb >= 0 ? N.pieces[eb].o.clos : null);
      return clos ? (CODES_CLOS[clos] || A_HAIE) : A_RIEN;
    }
    return A_MUR;
  }

  function batir(plan) {
    var W = plan.W, H = plan.H, E = plan.etages.length, n = W * H, total = n * E;
    var N = {
      id: plan.id, plan: plan, W: W, H: H, E: E, n: n, sol: plan.sol || 0,
      piece: new Int16Array(total), occ: new Uint8Array(total), esc: new Int16Array(total),
      mN: new Uint8Array(total), mO: new Uint8Array(total), pN: new Int16Array(total), pO: new Int16Array(total),
      lum: new Uint8Array(total), amb: new Uint8Array(total), bs: new Uint8Array(total), res: new Uint8Array(total),
      pieces: [], portes: [], escaliers: [], meubles: [], emps: [], conts: [], cachettes: [], lumieres: [], inters: [],
      cameras: [], lasers: [], rondes: [], lits: [], roles: {}, grappins: [], boites: [], fenetres: [], champs: {}, ordreChamps: [],
      problemes: [],
    };
    var i, e, x, y, g;
    for (i = 0; i < total; i++) { N.piece[i] = -1; N.esc[i] = -1; N.pN[i] = -1; N.pO[i] = -1; }

    // 1. Pièces (un rectangle posé plus tard recouvre les précédents).
    var parId = {};
    N.parId = parId;
    function pieceDe(id, type, et, o) {
      var k = parId[id];
      if (k === undefined) {
        if (!TYPES[type]) throw new Error(plan.id + ' : type de pièce inconnu « ' + type + ' » (' + id + ')');
        k = N.pieces.length;
        parId[id] = k;
        N.pieces.push({ i: k, id: id, type: type, e: et, T: TYPES[type], ext: !!TYPES[type].ext, o: o || {}, cases: [], x0: 1e9, y0: 1e9, x1: -1, y1: -1, lampe: 0, inter: -1, lums: [] });
      } else if (N.pieces[k].e !== et) throw new Error(plan.id + ' : la pièce « ' + id + ' » est sur deux étages');
      else if (o) { var P0 = N.pieces[k]; Object.keys(o).forEach(function (c) { P0.o[c] = o[c]; }); }
      return k;
    }
    function peindre(k, et, x0, y0, w, h) {
      for (var yy = y0; yy < y0 + h; yy++) for (var xx = x0; xx < x0 + w; xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) throw new Error(plan.id + ' : la pièce « ' + N.pieces[k].id + ' » sort du plan');
        N.piece[gDe(N, et, xx, yy)] = k;
      }
    }
    for (e = 0; e < E; e++) {
      var Ps = plan.etages[e].pieces || [];
      for (i = 0; i < Ps.length; i++) peindre(pieceDe(Ps[i][0], Ps[i][1], e, Ps[i][6]), e, Ps[i][2], Ps[i][3], Ps[i][4], Ps[i][5]);
    }

    // 2. Escaliers : rampe à l'étage e, trémie (vide) à l'étage e + 1.
    var Es = plan.escaliers || [];
    for (i = 0; i < Es.length; i++) {
      var S = { i: i, e: Es[i][0], x: Es[i][1], y: Es[i][2], w: Es[i][3], h: Es[i][4], d: Es[i][5] };
      S.len = (S.d === 0 || S.d === 2) ? S.h : S.w;
      S.piece = pieceDe('esc' + i, 'escalier', S.e);
      S.tremie = pieceDe('tre' + i, 'tremie', S.e + 1);
      peindre(S.piece, S.e, S.x, S.y, S.w, S.h);
      peindre(S.tremie, S.e + 1, S.x, S.y, S.w, S.h);
      for (y = S.y; y < S.y + S.h; y++) for (x = S.x; x < S.x + S.w; x++) { N.esc[gDe(N, S.e, x, y)] = i; N.esc[gDe(N, S.e + 1, x, y)] = i; }
      N.escaliers.push(S);
    }

    // Cases de chaque pièce, occupation de départ, bruit du sol.
    for (g = 0; g < total; g++) {
      var k = N.piece[g];
      if (k < 0) { N.occ[g] = O_VIDE; continue; }
      var Pk = N.pieces[k], c = g - Pk.e * n, cy = (c / W) | 0, cx = c - cy * W;
      Pk.cases.push(c);
      if (cx < Pk.x0) Pk.x0 = cx; if (cy < Pk.y0) Pk.y0 = cy; if (cx > Pk.x1) Pk.x1 = cx; if (cy > Pk.y1) Pk.y1 = cy;
      N.bs[g] = Math.round(Pk.T.bs * 10);
      if (Pk.type === 'mer' || Pk.type === 'piscine') N.occ[g] = O_EAU;
      else if (Pk.type === 'tremie') N.occ[g] = O_VIDE;
      else if (Pk.type === 'escalier') N.occ[g] = O_RAMPE;
    }
    for (i = 0; i < N.pieces.length; i++) {
      var Pi = N.pieces[i];
      if (!Pi.cases.length) N.problemes.push('pièce « ' + Pi.id + ' » entièrement recouverte');
      Pi.lampe = Pi.o.l !== undefined ? Pi.o.l : (plan.eclairage && plan.eclairage[Pi.id] !== undefined ? plan.eclairage[Pi.id] : Pi.T.lum[1]);
    }

    // 3. Arêtes : un mur entre deux pièces différentes.
    for (e = 0; e < E; e++) for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      g = gDe(N, e, x, y);
      N.mN[g] = areteEntre(N, N.piece[g], pieceEn(N, e, x, y - 1), e);
      N.mO[g] = areteEntre(N, N.piece[g], pieceEn(N, e, x - 1, y), e);
    }
    // Bords est et sud du plan : pris en compte par areteCode (mur), mais une pièce de dehors y garde sa limite.
    // Escaliers : pied ouvert, haut = montée ; trémie : garde-corps côté pièce d'arrivée, ouverte en haut.
    for (i = 0; i < N.escaliers.length; i++) {
      var Se = N.escaliers[i], d = Se.d, inv = (d + 2) & 3, xa, ya;
      var hote = -1;
      for (y = Se.y; y < Se.y + Se.h; y++) for (x = Se.x; x < Se.x + Se.w; x++) {
        // bord du rectangle dans chaque direction
        for (var dd = 0; dd < 4; dd++) {
          xa = x + DX[dd]; ya = y + DY[dd];
          if (xa >= Se.x && xa < Se.x + Se.w && ya >= Se.y && ya < Se.y + Se.h) continue;
          if (dd === inv) { if (pieceEn(N, Se.e, xa, ya) >= 0) poserArete(N, Se.e, x, y, dd, A_RIEN); }
          else if (dd === d) {
            poserArete(N, Se.e, x, y, dd, A_MONTEE);
            poserArete(N, Se.e + 1, x, y, dd, A_RIEN);
            if (hote < 0) hote = pieceEn(N, Se.e + 1, xa, ya);
            if (pieceEn(N, Se.e + 1, xa, ya) < 0) N.problemes.push('escalier ' + i + ' : aucune pièce en haut');
          }
        }
      }
      Se.hote = hote;
      for (y = Se.y; y < Se.y + Se.h; y++) for (x = Se.x; x < Se.x + Se.w; x++) for (var d2 = 0; d2 < 4; d2++) {
        xa = x + DX[d2]; ya = y + DY[d2];
        if (xa >= Se.x && xa < Se.x + Se.w && ya >= Se.y && ya < Se.y + Se.h) continue;
        if (d2 !== d && pieceEn(N, Se.e + 1, xa, ya) === hote && hote >= 0) poserArete(N, Se.e + 1, x, y, d2, A_GARDE);
      }
    }

    // 4. Liens : portes et ouvertures sur le mur commun de deux pièces.
    function segments(a, b) {
      // arêtes entre les pièces a et b, groupées en segments droits
      var A = N.pieces[a], et = A.e, aretes = [], j;
      for (j = 0; j < A.cases.length; j++) {
        var c0 = A.cases[j], yy = (c0 / W) | 0, xx = c0 - yy * W;
        for (var q = 0; q < 4; q++) if (pieceEn(N, et, xx + DX[q], yy + DY[q]) === b) {
          // forme canonique : arête nord ou ouest d'une case
          if (q === 0) aretes.push([0, yy, xx, xx, yy, 0]);
          else if (q === 2) aretes.push([0, yy + 1, xx, xx, yy + 1, 0]);
          else if (q === 3) aretes.push([1, xx, yy, xx, yy, 3]);
          else aretes.push([1, xx + 1, yy, xx + 1, yy, 3]);
        }
      }
      aretes.sort(function (p, r) { return p[0] - r[0] || p[1] - r[1] || p[2] - r[2]; });
      var segs = [], cur = null;
      for (j = 0; j < aretes.length; j++) {
        var ar = aretes[j];
        if (cur && cur.o === ar[0] && cur.l === ar[1] && cur.fin + 1 === ar[2]) { cur.fin = ar[2]; cur.a.push(ar); }
        else { cur = { o: ar[0], l: ar[1], deb: ar[2], fin: ar[2], a: [ar] }; segs.push(cur); }
      }
      return segs;
    }
    function nouvellePorte(et, ar, genre, a, b, o) {
      var P = { i: N.portes.length, e: et, x: ar[3], y: ar[4], cote: ar[5], genre: genre, a: a, b: b, paire: -1,
        verrou: genre === 'verrou' || genre === 'badge' || genre === 'blindee' || genre === 'alarme' || (o && o.verrou) ? 1 : 0,
        ouverte: o && o.ouverte ? 1 : 0, vitre: genre === 'vitree' || genre === 'grille' || genre === 'fen' ? 1 : 0 };
      N.portes.push(P);
      poserArete(N, et, P.x, P.y, P.cote, genre === 'fen' ? A_FEN : A_PORTE, P.i);
      return P;
    }
    for (e = 0; e < E; e++) {
      var Ls = plan.etages[e].liens || [];
      for (i = 0; i < Ls.length; i++) {
        var L = Ls[i], a = parId[L[0]], b = parId[L[1]], genre = L[2] || 'porte', o = L[3] || {};
        if (a === undefined || b === undefined) throw new Error(plan.id + ' : lien entre pièces inconnues (' + L[0] + ', ' + L[1] + ')');
        var segs = segments(a, b);
        if (!segs.length) { N.problemes.push('lien ' + L[0] + ' — ' + L[1] + ' : les pièces ne se touchent pas'); continue; }
        var seg = segs[0], j;
        if (o.seg !== undefined) seg = segs[Math.min(o.seg, segs.length - 1)];
        else for (j = 1; j < segs.length; j++) if (segs[j].a.length > seg.a.length) seg = segs[j];
        var len = seg.a.length, pos = o.pos !== undefined ? borne(o.pos, 0, len - 1) : ((len - 1) / 2) | 0;
        if (genre === 'tout') { for (j = 0; j < segs.length; j++) segs[j].a.forEach(function (ar) { poserArete(N, e, ar[3], ar[4], ar[5], A_RIEN); }); }
        else if (genre === 'large') { for (j = 0; j < len; j++) if (len <= 2 || (j > 0 && j < len - 1)) poserArete(N, e, seg.a[j][3], seg.a[j][4], seg.a[j][5], A_RIEN); }
        else if (genre === 'ouverte') { var nb = o.n || 1; for (j = 0; j < nb && pos + j < len; j++) poserArete(N, e, seg.a[pos + j][3], seg.a[pos + j][4], seg.a[pos + j][5], A_RIEN); }
        else if (genre === 'double' || genre === 'portail') {
          var g1 = genre === 'portail' ? 'grille' : 'porte';
          var p1 = nouvellePorte(e, seg.a[pos], o.genre || g1, a, b, o);
          if (pos + 1 < len) { var p2 = nouvellePorte(e, seg.a[pos + 1], o.genre || g1, a, b, o); p1.paire = p2.i; p2.paire = p1.i; }
        }
        else nouvellePorte(e, seg.a[pos], genre, a, b, o);
      }
    }

    // 5. Fenêtres : voulues par le type de pièce (posées toutes seules sur les murs de façade), ou écrites dans le plan.
    function facades(k, cote) {
      // arêtes de mur de la pièce k qui donnent sur le dehors (ou sur rien), côté donné ou tous
      var Pk2 = N.pieces[k], liste = [], j;
      for (j = 0; j < Pk2.cases.length; j++) {
        var c0 = Pk2.cases[j], yy = (c0 / W) | 0, xx = c0 - yy * W;
        for (var q = 0; q < 4; q++) {
          if (cote !== undefined && q !== cote) continue;
          var v = pieceEn(N, Pk2.e, xx + DX[q], yy + DY[q]);
          if (v === k || areteCode(N, Pk2.e, xx, yy, q) !== A_MUR) continue;
          if (v >= 0 && !N.pieces[v].ext) continue;
          if (v < 0 && Pk2.e < N.sol) continue;          // sous-sol : la terre
          liste.push([q, (q === 0 || q === 2) ? yy : xx, (q === 0 || q === 2) ? xx : yy, xx, yy]);
        }
      }
      liste.sort(function (p, r) { return p[0] - r[0] || p[1] - r[1] || p[2] - r[2]; });
      return liste;
    }
    function poserFenetre(k, ar, genre) {
      var et = N.pieces[k].e;
      if (genre === 'fixe' || !genre) { poserArete(N, et, ar[3], ar[4], ar[0], A_VITRE); N.fenetres.push({ e: et, x: ar[3], y: ar[4], d: ar[0], porte: -1 }); return; }
      // forme canonique nord / ouest
      var px = ar[3], py = ar[4], pc = ar[0];
      if (pc === 2) { py += 1; pc = 0; } else if (pc === 1) { px += 1; pc = 3; }
      var P = nouvellePorte(et, [0, 0, 0, px, py, pc], 'fen', k, pieceEn(N, et, ar[3] + DX[ar[0]], ar[4] + DY[ar[0]]), { verrou: genre === 'verrou', ouverte: genre === 'ouverte' });
      N.fenetres.push({ e: et, x: ar[3], y: ar[4], d: ar[0], porte: P.i });
    }
    for (e = 0; e < E; e++) {
      var Fs = plan.etages[e].fenetres || [];
      for (i = 0; i < Fs.length; i++) {
        var kf = parId[Fs[i][0]];
        if (kf === undefined) throw new Error(plan.id + ' : fenêtre d\'une pièce inconnue (' + Fs[i][0] + ')');
        var lf = facades(kf, COTES[Fs[i][1]]);
        if (!lf.length) { N.problemes.push('fenêtre ' + Fs[i][0] + ' ' + Fs[i][1] + ' : pas de façade de ce côté'); continue; }
        poserFenetre(kf, lf[borne(Fs[i][2] === undefined ? (lf.length >> 1) : Fs[i][2], 0, lf.length - 1)], Fs[i][3] || 'fixe');
      }
    }
    for (i = 0; i < N.pieces.length; i++) {
      var Pf = N.pieces[i], veut = Pf.o.fen !== undefined ? Pf.o.fen : Pf.T.fen;
      if (Pf.ext || !veut) continue;
      var lf2 = facades(i), h2 = Hasard(graineDe(plan.id + '/f/' + Pf.id)), poses = 0, essais = 0;
      while (poses < veut && lf2.length && essais < 40) {
        essais++;
        var q2 = h2(lf2.length), ar2 = lf2[q2];
        // pas deux fenêtres côte à côte, pas dans un coin
        var voisine = false;
        for (var z = 0; z < N.fenetres.length; z++) { var fz = N.fenetres[z]; if (fz.e === Pf.e && fz.d === ar2[0] && Math.abs(fz.x - ar2[3]) + Math.abs(fz.y - ar2[4]) <= 1) voisine = true; }
        if (voisine) continue;
        poserFenetre(i, ar2, 'fixe');
        poses++;
      }
    }

    meubler(N, plan);
    eclairer(N, plan);
    equiper(N, plan);
    return N;
  }

  // --- Passages --------------------------------------------------------------
  // Case atteinte depuis la case g en allant vers d, portes supposées franchissables (−1 : on ne passe pas).
  // mode 0 : garde (portes, jamais les fenêtres ni les portes blindées) ; 1 : voleur (portes et fenêtres) ;
  // 2 : comme 1, en traversant aussi les meubles (contrôle d'un déplacement : l'appareil gère les meubles).
  function passage(N, g, d, mode) {
    var n = N.n, W = N.W, e = (g / n) | 0, c = g - e * n, y = (c / W) | 0, x = c - y * W;
    var code = areteCode(N, e, x, y, d);
    var nx = x + DX[d], ny = y + DY[d];
    if (nx < 0 || ny < 0 || nx >= W || ny >= N.H) return -1;
    if (code === A_MONTEE) {
      var s = N.esc[g];
      if (s < 0 || N.escaliers[s].d !== d || e + 1 >= N.E) return -1;
      var gh = gDe(N, e + 1, nx, ny), oh = N.occ[gh];
      return oh === O_LIBRE || (mode === 2 && (oh === O_BAS || oh === O_HAUT)) ? gh : -1;
    }
    if (code !== A_RIEN) {
      if (code === A_PORTE) { if (mode === 0) { var P = N.portes[aretePorte(N, e, x, y, d)]; if (P.genre === 'blindee') return -1; } }
      else if (code === A_FEN) { if (mode === 0) return -1; }
      else return -1;
    }
    var g2 = gDe(N, e, nx, ny), o = N.occ[g2];
    if (o === O_LIBRE) return g2;
    if (o === O_RAMPE) {
      if (N.esc[g] === N.esc[g2] && N.occ[g] === O_RAMPE) return g2;
      return N.escaliers[N.esc[g2]].d === d ? g2 : -1;
    }
    if (o === O_VIDE && N.esc[g2] >= 0 && e > 0) {
      var S = N.escaliers[N.esc[g2]];
      return S.e === e - 1 && d === ((S.d + 2) & 3) ? gDe(N, e - 1, nx, ny) : -1;
    }
    if (mode === 2 && (o === O_BAS || o === O_HAUT)) return g2;
    return -1;
  }

  // Distances (en cases) de toutes les cases à la case cible, pour les gardes (mode 0) ou les voleurs (mode 1).
  // Gardé en cache : ne dépend que du lieu et de la cible.
  function champ(N, cible, mode) {
    var cle = cible * 2 + (mode ? 1 : 0);
    var ch = N.champs[cle];
    if (ch) return ch;
    var total = N.n * N.E;
    ch = new Int16Array(total);
    for (var i = 0; i < total; i++) ch[i] = -1;
    var file = new Int32Array(total), tete = 0, queue = 0;
    ch[cible] = 0; file[queue++] = cible;
    while (tete < queue) {
      var g = file[tete++], dg = ch[g];
      for (var d = 0; d < 4; d++) {
        var g2 = passage(N, g, d, mode ? 1 : 0);
        if (g2 >= 0 && ch[g2] < 0) { ch[g2] = dg + 1; file[queue++] = g2; }
      }
    }
    N.champs[cle] = ch;
    N.ordreChamps.push(cle);
    if (N.ordreChamps.length > 48) delete N.champs[N.ordreChamps.shift()];
    return ch;
  }

  // Case libre la plus proche d'un point (même étage), en spirale ; −1 s'il n'y en a pas à moins de 6 cases.
  function caseLibrePres(N, e, x, y) {
    var cx = borne(Math.floor(x), 0, N.W - 1), cy = borne(Math.floor(y), 0, N.H - 1), meilleur = -1, md = 1e9;
    for (var r = 0; r <= 6 && meilleur < 0; r++) {
      for (var yy = cy - r; yy <= cy + r; yy++) for (var xx = cx - r; xx <= cx + r; xx++) {
        if (xx < 0 || yy < 0 || xx >= N.W || yy >= N.H) continue;
        if (Math.max(Math.abs(xx - cx), Math.abs(yy - cy)) !== r) continue;
        var g = gDe(N, e, xx, yy);
        if (N.occ[g] !== O_LIBRE) continue;
        var dd = (xx + 0.5 - x) * (xx + 0.5 - x) + (yy + 0.5 - y) * (yy + 0.5 - y);
        if (dd < md) { md = dd; meilleur = g; }
      }
    }
    return meilleur;
  }
