
  // ==========================================================================
  // OUTILS : lignes de vue, portée d'un geste, déplacement d'un voleur, équipement d'un lieu.
  // ==========================================================================

  // Le regard passe-t-il de (x0, y0) à (x1, y1), au même étage ? etat (facultatif) : une porte ouverte ne cache rien.
  // bas : la cible est accroupie et loin : un meuble bas ou un muret la cache.
  function voit(N, etat, e, x0, y0, x1, y1, bas) {
    var cx = Math.floor(x0), cy = Math.floor(y0), ex = Math.floor(x1), ey = Math.floor(y1);
    if (cx < 0 || cy < 0 || cx >= N.W || cy >= N.H || ex < 0 || ey < 0 || ex >= N.W || ey >= N.H) return false;
    var dx = x1 - x0, dy = y1 - y0;
    var sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    var tdx = dx !== 0 ? (dx > 0 ? 1 / dx : -1 / dx) : 1e30, tdy = dy !== 0 ? (dy > 0 ? 1 / dy : -1 / dy) : 1e30;
    var tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : 1e30;
    var tmy = dy !== 0 ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : 1e30;
    var garde = 0, d, code, p, o;
    while ((cx !== ex || cy !== ey) && garde++ < 240) {
      if (tmx < tmy) { d = sx > 0 ? 1 : 3; tmx += tdx; } else { d = sy > 0 ? 2 : 0; tmy += tdy; }
      code = areteCode(N, e, cx, cy, d);
      if (code === A_MUR || code === A_HAIE || code === A_MONTEE) return false;
      if (code === A_PORTE) { p = aretePorte(N, e, cx, cy, d); if (!N.portes[p].vitre && !(etat && (etat.po[p] & 1))) return false; }
      else if (code === A_BAS && bas) return false;
      cx += DX[d]; cy += DY[d];
      if (cx < 0 || cy < 0 || cx >= N.W || cy >= N.H) return false;
      if (cx !== ex || cy !== ey) {
        o = N.occ[e * N.n + cy * N.W + cx];
        if (o === O_HAUT) return false;
        if (o === O_BAS && bas) return false;
      }
    }
    return true;
  }

  // La main passe-t-elle de (x0, y0) à (x1, y1) ? Murs, vitres, grilles et portes fermées arrêtent ; un comptoir, non.
  function sansMur(N, e, x0, y0, x1, y1, etat) {
    var cx = Math.floor(x0), cy = Math.floor(y0), ex = Math.floor(x1), ey = Math.floor(y1);
    if (cx < 0 || cy < 0 || cx >= N.W || cy >= N.H || ex < 0 || ey < 0 || ex >= N.W || ey >= N.H) return false;
    var dx = x1 - x0, dy = y1 - y0;
    var sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    var tdx = dx !== 0 ? (dx > 0 ? 1 / dx : -1 / dx) : 1e30, tdy = dy !== 0 ? (dy > 0 ? 1 / dy : -1 / dy) : 1e30;
    var tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : 1e30;
    var tmy = dy !== 0 ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : 1e30;
    var garde = 0, d, code, p;
    while ((cx !== ex || cy !== ey) && garde++ < 40) {
      if (tmx < tmy) { d = sx > 0 ? 1 : 3; tmx += tdx; } else { d = sy > 0 ? 2 : 0; tmy += tdy; }
      code = areteCode(N, e, cx, cy, d);
      if (code === A_MUR || code === A_HAIE || code === A_MONTEE || code === A_VITRE || code === A_GRILLE || code === A_BORD) return false;
      if (code === A_PORTE || code === A_FEN) { p = aretePorte(N, e, cx, cy, d); if (!(etat && (etat.po[p] & 1))) return false; }
      cx += DX[d]; cy += DY[d];
    }
    return true;
  }

  // Un voleur passe-t-il de la case g vers d (portes et fenêtres : seulement ouvertes) ? Renvoie la case d'arrivée ou −1.
  function franchit(N, etat, g, d) {
    var n = N.n, W = N.W, e = (g / n) | 0, c = g - e * n, y = (c / W) | 0, x = c - y * W;
    var code = areteCode(N, e, x, y, d);
    if (code === A_PORTE || code === A_FEN) { if (!(etat.po[aretePorte(N, e, x, y, d)] & 1)) return -1; }
    return passage(N, g, d, 2);
  }

  // Déplacement d'un voleur de (x0, y0) à (x1, y1) depuis l'étage e : étage d'arrivée, ou −1 si un mur l'arrête.
  function trajetVoleur(N, etat, e, x0, y0, x1, y1) {
    var cx = Math.floor(x0), cy = Math.floor(y0), ex = Math.floor(x1), ey = Math.floor(y1);
    if (cx < 0 || cy < 0 || cx >= N.W || cy >= N.H || ex < 0 || ey < 0 || ex >= N.W || ey >= N.H) return -1;
    var dx = x1 - x0, dy = y1 - y0;
    var sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1;
    var tdx = dx !== 0 ? (dx > 0 ? 1 / dx : -1 / dx) : 1e30, tdy = dy !== 0 ? (dy > 0 ? 1 / dy : -1 / dy) : 1e30;
    var tmx = dx !== 0 ? (dx > 0 ? cx + 1 - x0 : x0 - cx) * tdx : 1e30;
    var tmy = dy !== 0 ? (dy > 0 ? cy + 1 - y0 : y0 - cy) * tdy : 1e30;
    var garde = 0, d, g = gDe(N, e, cx, cy), g2;
    var o0 = N.occ[g];
    if (o0 === O_VIDE || o0 === O_EAU) return -1;
    while ((cx !== ex || cy !== ey) && garde++ < 12) {
      if (tmx < tmy) { d = sx > 0 ? 1 : 3; tmx += tdx; } else { d = sy > 0 ? 2 : 0; tmy += tdy; }
      g2 = franchit(N, etat, g, d);
      if (g2 < 0) return -1;
      g = g2; cx += DX[d]; cy += DY[d];
    }
    if (cx !== ex || cy !== ey) return -1;
    return (g / N.n) | 0;
  }

  // Hauteur (m, au-dessus du sol de l'étage) d'un point : 0, sauf sur une rampe d'escalier.
  function hauteurEn(N, e, x, y) {
    var cx = Math.floor(x), cy = Math.floor(y);
    if (cx < 0 || cy < 0 || cx >= N.W || cy >= N.H) return 0;
    var g = gDe(N, e, cx, cy);
    if (N.occ[g] !== O_RAMPE) return 0;
    var S = N.escaliers[N.esc[g]], t;
    if (S.d === 1) t = (x - S.x) / S.len; else if (S.d === 3) t = (S.x + S.w - x) / S.len;
    else if (S.d === 2) t = (y - S.y) / S.len; else t = (S.y + S.h - y) / S.len;
    return HE * borne(t, 0, 1);
  }

  // Lumière d'une case (0 à 100) : lampes de la pièce si elles sont allumées et s'il y a du courant, sinon la pénombre.
  function lumiereCase(N, etat, g) {
    var k = N.piece[g];
    if (k < 0) return 0;
    var amb = N.amb[g];
    if (etat.cou > 0) return amb;
    var l = etat.pi[k], v = l === 2 ? N.lum[g] : l === 1 ? (N.lum[g] * 35 / 100) | 0 : 0;
    return v > amb ? v : amb;
  }

  // --- Équipement d'un lieu : extraction, rondes, caméras, lasers, habitants… -------------------
  function caseDePiece(N, id) {
    var k = N.parId[id];
    if (k === undefined) throw new Error(N.id + ' : pièce inconnue « ' + id + ' »');
    var P = N.pieces[k], mx = (P.x0 + P.x1 + 1) / 2, my = (P.y0 + P.y1 + 1) / 2, meilleur = -1, md = 1e9;
    for (var j = 0; j < P.cases.length; j++) {
      var c = P.cases[j], y = (c / N.W) | 0, x = c - y * N.W, g = P.e * N.n + c;
      if (N.occ[g] !== O_LIBRE) continue;
      var dd = dist2(x + 0.5, y + 0.5, mx, my) - (N.res[g] ? 2 : 0);
      if (dd < md) { md = dd; meilleur = g; }
    }
    if (meilleur < 0) N.problemes.push('pièce « ' + id + ' » sans case libre');
    return meilleur;
  }
  function pointDe(N, q) {
    // 'piece' ou [e, x, y] -> case libre (indice global)
    if (typeof q === 'string') return caseDePiece(N, q);
    return caseLibrePres(N, q[0], q[1] + 0.5, q[2] + 0.5);
  }
  function xyDe(N, g) { var c = g % N.n, y = (c / N.W) | 0; return [c - y * N.W + 0.5, y + 0.5, (g / N.n) | 0]; }

  function equiper(N, plan) {
    var i, j, X = plan.extraction;
    N.extraction = { e: X[0], x0: X[1], y0: X[2], x1: X[1] + X[3], y1: X[2] + X[4] };
    N.depart = [];
    for (i = 0; i < 4; i++) { var dp = plan.depart[i % plan.depart.length]; N.depart.push([dp[0] + 0.5, dp[1] + 0.5, X[0]]); }
    N.info = INFOS_LIEUX[plan.id];

    // rondes : suites de points de passage
    var Rs = plan.rondes || [];
    for (i = 0; i < Rs.length; i++) {
      var pts = [];
      for (j = 0; j < Rs[i].length; j++) { var g = pointDe(N, Rs[i][j]); if (g >= 0) pts.push(g); }
      if (pts.length >= 2) N.rondes.push(pts);
    }
    // postes fixes : [point, angle en degrés]
    N.postes = [];
    var Po = plan.postes || [];
    for (i = 0; i < Po.length; i++) { var gp = pointDe(N, Po[i][0]); if (gp >= 0) N.postes.push({ g: gp, a: (Po[i][1] || 0) * PI / 180 }); }

    // caméras : [pièce, coin ('NO', 'NE', 'SO', 'SE') ou [x, y], demi-balayage en degrés, contrat minimal]
    var Cs = plan.cameras || [];
    for (i = 0; i < Cs.length; i++) {
      var kp = N.parId[Cs[i][0]];
      if (kp === undefined) throw new Error(N.id + ' : caméra dans une pièce inconnue « ' + Cs[i][0] + ' »');
      var P = N.pieces[kp], coin = Cs[i][1], cx, cy;
      if (typeof coin === 'string') { cx = coin.charAt(1) === 'O' ? P.x0 : P.x1; cy = coin.charAt(0) === 'N' ? P.y0 : P.y1; }
      else { cx = coin[0]; cy = coin[1]; }
      var mx = (P.x0 + P.x1 + 1) / 2, my = (P.y0 + P.y1 + 1) / 2;
      var px = cx + 0.5 + (cx + 0.5 < mx ? -0.3 : 0.3), py = cy + 0.5 + (cy + 0.5 < my ? -0.3 : 0.3);
      N.cameras.push({ i: N.cameras.length, e: P.e, x: px, y: py, z: 2.5, a: F.atan2(my - py, mx - px), bal: (Cs[i][2] || 40) * PI / 180, piece: kp, niv: Cs[i][3] || 1, cx: cx, cy: cy });
    }
    // lasers : [étage, x1, y1, x2, y2, hauteur, motif (0 fixe, 1 clignote, 2 clignote à contretemps), groupe, contrat minimal]
    var Ls = plan.lasers || [];
    for (i = 0; i < Ls.length; i++) {
      var q = Ls[i];
      N.lasers.push({ i: i, e: q[0], x1: q[1], y1: q[2], x2: q[3], y2: q[4], h: q[5] || 1.25, motif: q[6] || 0, gr: q[7] || 0, niv: q[8] || 1 });
    }
    // habitants : [pièce du lit, [pièces de la promenade nocturne], contrat minimal]
    N.habitants = [];
    var Hs = plan.habitants || [], pris = {};
    for (i = 0; i < Hs.length; i++) {
      var kh = N.parId[Hs[i][0]], lit = -1;
      for (j = 0; j < N.lits.length; j++) if (!pris[N.lits[j]] && N.meubles[N.lits[j]].piece === kh) { lit = N.lits[j]; break; }
      if (lit < 0) { N.problemes.push('habitant : pas de lit libre dans « ' + Hs[i][0] + ' »'); continue; }
      pris[lit] = 1;
      var M = N.meubles[lit], trajet = [];
      for (j = 0; j < (Hs[i][1] || []).length; j++) { var gt = pointDe(N, Hs[i][1][j]); if (gt >= 0) trajet.push(gt); }
      var gl = accesDe(N, M.e, M.x, M.y);
      if (gl < 0) gl = caseLibrePres(N, M.e, M.x, M.y);
      N.habitants.push({ lit: lit, e: M.e, x: M.x, y: M.y, r: M.r, pied: gl, trajet: trajet, niv: Hs[i][2] || 1 });
    }
    // chien : pièce de son panier
    N.chien = null;
    if (plan.chien) {
      var kc = N.parId[plan.chien], panier = -1;
      var Rp = N.roles.panier || [];
      for (j = 0; j < Rp.length; j++) if (N.meubles[Rp[j]].piece === kc) panier = Rp[j];
      if (panier < 0) { var gc = caseDePiece(N, plan.chien), xy = xyDe(N, gc); panier = poserMeuble(N, 'panier_chien', xy[2], xy[0], xy[1], 2, kc, null).i; }
      N.chien = { m: panier, e: N.meubles[panier].e, x: N.meubles[panier].x, y: N.meubles[panier].y };
    }
    // grappins : [étage du bas, x, y, étage du haut, x, y]
    var Gs = plan.grappins || [];
    for (i = 0; i < Gs.length; i++) N.grappins.push({ i: i, e0: Gs[i][0], x0: Gs[i][1] + 0.5, y0: Gs[i][2] + 0.5, e1: Gs[i][3], x1: Gs[i][4] + 0.5, y1: Gs[i][5] + 0.5 });

    // objet rare : l'emplacement « R » d'un socle, ou le coffre marqué « rare » dans le plan
    N.rare = -1;
    for (i = 0; i < N.emps.length; i++) if (N.emps[i].g === 'R') N.rare = i;
    if (N.rare < 0) for (i = 0; i < N.conts.length; i++) if (N.conts[i].rare && N.conts[i].emps.length) { N.rare = N.conts[i].emps[0]; N.emps[N.rare].g = 'R'; }
    if (N.rare < 0) N.problemes.push('aucun emplacement pour l\'objet rare');

    // accès des meubles à rôle, des conteneurs, des cachettes et des interrupteurs
    for (i = 0; i < N.meubles.length; i++) { var Mi = N.meubles[i]; if (Mi.T.role || Mi.cont >= 0 || Mi.cach >= 0) Mi.acces = accesDe(N, Mi.e, Mi.x, Mi.y); }
    N.portesAlarme = [];
    for (i = 0; i < N.portes.length; i++) if (N.portes[i].genre === 'alarme') N.portesAlarme.push(i);
    N.claviers = N.roles.clavier || [];
  }

  // Contrôle d'un lieu bâti (outil et tests) : liste de problèmes, vide si tout va bien.
  function verifierLieu(N) {
    var pb = N.problemes.slice(), i, j;
    var d0 = N.depart[0], g0 = gDe(N, d0[2], Math.floor(d0[0]), Math.floor(d0[1]));
    for (i = 0; i < N.depart.length; i++) if (N.occ[gDe(N, N.depart[i][2], Math.floor(N.depart[i][0]), Math.floor(N.depart[i][1]))] !== O_LIBRE) pb.push('départ ' + i + ' sur une case occupée');
    var ch = champ(N, g0, 1), chG = N.rondes.length ? champ(N, N.rondes[0][0], 0) : null;
    // grappins : ce qu'on atteint par une corde compte aussi
    var atteint = new Uint8Array(N.n * N.E), q, change = true;
    for (q = 0; q < atteint.length; q++) if (ch[q] >= 0) atteint[q] = 1;
    while (change) {
      change = false;
      for (i = 0; i < N.grappins.length; i++) {
        var Gq = N.grappins[i], ga = gDe(N, Gq.e0, Math.floor(Gq.x0), Math.floor(Gq.y0)), gb = gDe(N, Gq.e1, Math.floor(Gq.x1), Math.floor(Gq.y1));
        if (atteint[ga] === atteint[gb]) continue;
        var ch2 = champ(N, atteint[ga] ? gb : ga, 1);
        for (q = 0; q < atteint.length; q++) if (ch2[q] >= 0 && !atteint[q]) atteint[q] = 1;
        change = true;
      }
    }
    ch = { length: atteint.length };
    for (q = 0; q < atteint.length; q++) ch[q] = atteint[q] ? 1 : -1;
    var X = N.extraction, gx = gDe(N, X.e, (X.x0 + X.x1) >> 1, (X.y0 + X.y1) >> 1);
    if (ch[caseLibrePres(N, X.e, (X.x0 + X.x1) / 2, (X.y0 + X.y1) / 2)] < 0) pb.push('extraction inatteignable (' + gx + ')');
    for (i = 0; i < N.pieces.length; i++) {
      var P = N.pieces[i];
      if (P.type === 'tremie' || P.type === 'mer' || P.type === 'piscine' || P.o.ferme) continue;
      var ok = false;
      for (j = 0; j < P.cases.length && !ok; j++) if (ch[P.e * N.n + P.cases[j]] >= 0) ok = true;
      if (!ok) pb.push('pièce « ' + P.id + ' » inatteignable');
    }
    var perdus = 0;
    for (i = 0; i < N.emps.length; i++) if (N.emps[i].acces < 0 || ch[N.emps[i].acces] < 0) perdus++;
    if (perdus > N.emps.length / 20) pb.push(perdus + ' emplacements sur ' + N.emps.length + ' inatteignables');
    if (N.rare >= 0 && (N.emps[N.rare].acces < 0 || ch[N.emps[N.rare].acces] < 0)) pb.push('objet rare inatteignable');
    for (i = 0; i < N.rondes.length; i++) { var chR = champ(N, N.rondes[i][0], 0); for (j = 0; j < N.rondes[i].length; j++) if (chR[N.rondes[i][j]] < 0) pb.push('ronde ' + i + ', point ' + j + ' : inatteignable pour un garde'); }
    void chG;
    if (!N.rondes.length && N.info && N.info.gardes[3] > 0) pb.push('des gardes, mais aucune ronde');
    for (i = 0; i < N.grappins.length; i++) {
      var G = N.grappins[i];
      if (N.occ[gDe(N, G.e0, Math.floor(G.x0), Math.floor(G.y0))] !== O_LIBRE || N.occ[gDe(N, G.e1, Math.floor(G.x1), Math.floor(G.y1))] !== O_LIBRE) pb.push('grappin ' + i + ' : case occupée');
    }
    return pb;
  }
