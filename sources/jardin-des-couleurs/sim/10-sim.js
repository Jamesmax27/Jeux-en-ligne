  /* Jardin des Couleurs — simulation, partie 2 : la partie.
     Le jardin est une grille ; chaque case vaut −1 (obstacle), 0 (terre nue) ou c + 1 (fleurs du
     jardinier c). Un jardinier marche librement (positions en millièmes de case) ; la case sous ses
     pieds fleurit à sa couleur ; les fleurs d'une autre équipe l'arrêtent. Pendant pas() et ordre(),
     le tick en cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function bas(v) { return Math.floor(v / U); }        // case qui contient la coordonnée v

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

  // --- Le jardin ----------------------------------------------------------------------------------
  // Pose un obstacle et ses trois images par quart de tour (le jardin reste le même pour tous).
  function poser(e, i, j, deco) {
    var W = e.W, p = [[i, j], [W - 1 - j, i], [W - 1 - i, W - 1 - j], [j, W - 1 - i]];
    for (var q = 0; q < 4; q++) {
      var a = p[q][0], b = p[q][1];
      if (a < 0 || b < 0 || a >= W || b >= W) continue;
      e.g[b * W + a] = -1; e.d[b * W + a] = deco;
    }
  }

  // Places de départ : orbite « axes » (ouest, nord, est, sud) et orbite « diagonales ».
  function placesDepart(W, n) {
    var a = Math.max(2, Math.floor(W * 16 / 100)), b = Math.max(2, Math.floor(W * 21 / 100)), h = W >> 1;
    function rot(p) { return [W - 1 - p[1], p[0]]; }
    var ax = [[a, h - 1]], dg = [[b, b]];
    for (var q = 0; q < 3; q++) { ax.push(rot(ax[q])); dg.push(rot(dg[q])); }
    if (n <= 2) return [ax[0], ax[2]];
    if (n <= 4) return ax.slice(0, n);
    var tour = [ax[0], dg[0], ax[1], dg[1], ax[2], dg[2], ax[3], dg[3]];
    return tour.slice(0, n);
  }

  function batirJardin(e, id, W) {
    var i, j, h = W >> 1, n = W * W;
    e.W = W; e.H = W; e.jd = id;
    e.g = []; e.d = [];
    for (i = 0; i < n; i++) { e.g.push(0); e.d.push(0); }
    if (id === 0) {                                     // prairie : un bosquet au centre
      poser(e, h - 1, h - 1, D_ARBRE);
    } else if (id === 1) {                              // mare au centre
      var r = Math.max(2, Math.floor(W / 6));
      for (j = 0; j < h; j++) for (i = 0; i < h; i++) {
        var dx = W - 1 - 2 * i, dy = W - 1 - 2 * j;
        if (dx * dx + dy * dy <= 4 * r * r) poser(e, i, j, D_EAU);
      }
    } else if (id === 2) {                              // rocaille
      var p = Math.floor(W * 34 / 100);
      poser(e, p, p, D_ROCHER); poser(e, p + 1, p, D_ROCHER); poser(e, p, p + 1, D_ROCHER);
      poser(e, 1, 1, D_ROCHER);
      poser(e, h - 2, Math.floor(W * 12 / 100), D_ROCHER);
    } else if (id === 3) {                              // haies en équerre
      var q = Math.floor(W * 27 / 100), L = Math.max(2, Math.floor(W * 17 / 100));
      for (i = 0; i <= L; i++) { poser(e, q + i, q, D_HAIE); poser(e, q, q + i, D_HAIE); }
    } else if (id === 4) {                              // ruisseaux en moulinet, avec un pont sur chaque bras
      var deb = Math.floor(W * 24 / 100);
      for (i = deb; i < h; i++) if (i !== h - 3) poser(e, i, h - 1, D_EAU);
    } else if (id === 5) {                              // kiosque et quatre arbres
      poser(e, h - 1, h - 1, D_KIOSQUE);
      var t = Math.floor(W * 27 / 100);
      poser(e, t, t, D_ARBRE);
    } else if (id === 6) {                              // jardin à la française : quatre massifs bordés de buis
      var o = Math.floor(W * 26 / 100), s = Math.max(3, Math.floor(W / 5));
      for (i = 0; i <= s; i++) {
        var milieu = i === (s >> 1) || i === ((s + 1) >> 1);
        poser(e, o + i, o, D_HAIE); poser(e, o, o + i, D_HAIE);
        if (!milieu) { poser(e, o + i, o + s, D_HAIE); poser(e, o + s, o + i, D_HAIE); }
      }
    } else if (id === 7) {                              // îlots : quatre petites mares et un arbre
      var m = Math.floor(W * 30 / 100);
      poser(e, m, m, D_EAU); poser(e, m + 1, m, D_EAU); poser(e, m, m + 1, D_EAU); poser(e, m + 1, m + 1, D_EAU);
      poser(e, h - 1, h - 1, D_ARBRE);
    }
  }

  // Une manche : jardin, places de départ, carré de fleurs de 3 × 3 sous chaque jardinier.
  function preparerManche(e, k) {
    var W = e.tj, c, i, j, s;
    batirJardin(e, e.ma[e.man], W);
    var places = placesDepart(W, e.n), ordre = [];
    for (c = 0; c < e.nc; c++) if (e.ac[c]) ordre.push(c);
    // Coéquipiers côte à côte : places attribuées par équipe, puis par numéro.
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    // On dégage d'abord les abords de chaque place, puis on plante.
    for (s = 0; s < ordre.length; s++) {
      var pi = places[s][0], pj = places[s][1];
      for (j = pj - 1; j <= pj + 1; j++) for (i = pi - 1; i <= pi + 1; i++) if (i >= 0 && j >= 0 && i < W && j < W) { e.g[j * W + i] = 0; e.d[j * W + i] = 0; }
    }
    for (s = 0; s < ordre.length; s++) {
      c = ordre[s];
      var ci = places[s][0], cj = places[s][1];
      for (j = cj - 1; j <= cj + 1; j++) for (i = ci - 1; i <= ci + 1; i++) if (i >= 0 && j >= 0 && i < W && j < W) e.g[j * W + i] = c + 1;
      e.x[c] = ci * U + (U >> 1); e.y[c] = cj * U + (U >> 1);
      e.tu[c] = 0; e.pe[c] = 0; e.rk[c] = 0; e.rn[c] = -1; e.rg[c] = -1; e.rb[c] = 0; e.rx[c] = -1; e.ry[c] = -1;
    }
    e.bo = []; e.nb = 0; e.pl = 0;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.tE = k + e.dur; e.nb = k + (BONUS_PERIODE >> 1);
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  // Nombre de cases fleuries de chaque équipe.
  function comptes(e) {
    var t = [0, 0, 0, 0, 0, 0, 0, 0], g = e.g;
    for (var i = 0; i < g.length; i++) if (g[i] > 0) t[e.eq[g[i] - 1]]++;
    return t;
  }
  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  function finirManche(e, k) {
    var cnt = comptes(e), t, u, c;
    for (c = 0; c < e.nc; c++) if (e.ac[c]) { var n = 0; for (var i = 0; i < e.g.length; i++) if (e.g[i] === c + 1) n++; e.fc[c] += n; }
    for (t = 0; t < CAMPS; t++) {
      e.rc[t] = cnt[t]; e.rp[t] = 0;
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && cnt[u] < cnt[t]) e.rp[t]++;
      e.pt[t] += e.rp[t]; e.tt[t] += cnt[t];
    }
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
    e.bo = [];
  }

  // --- Déplacements --------------------------------------------------------------------------------
  // Case (i, j) infranchissable pour le jardinier c ?
  function bloquee(e, c, i, j, k) {
    if (i < 0 || j < 0 || i >= e.W || j >= e.H) return true;
    var v = e.g[j * e.W + i];
    if (v < 0) return true;
    if (v === 0 || e.eq[v - 1] === e.eq[c]) return false;
    return !(e.pe[c] > k);
  }

  // Avance d'un pas sur un axe ; seules les cases où entre le bord avant comptent (on peut toujours
  // s'éloigner d'une case devenue infranchissable sous soi).
  function glisserX(e, c, x, y, vx, k) {
    var x1 = x + vx, r0 = bas(y - DEMI), r1 = bas(y + DEMI), col, r;
    if (vx > 0) {
      var a0 = bas(x + DEMI), a1 = bas(x1 + DEMI);
      for (col = a0 + 1; col <= a1; col++) for (r = r0; r <= r1; r++) if (bloquee(e, c, col, r, k)) return col * U - DEMI - 1;
    } else {
      var b0 = bas(x - DEMI), b1 = bas(x1 - DEMI);
      for (col = b0 - 1; col >= b1; col--) for (r = r0; r <= r1; r++) if (bloquee(e, c, col, r, k)) return (col + 1) * U + DEMI;
    }
    return x1;
  }
  function glisserY(e, c, x, y, vy, k) {
    var y1 = y + vy, c0 = bas(x - DEMI), c1 = bas(x + DEMI), lig, q;
    if (vy > 0) {
      var a0 = bas(y + DEMI), a1 = bas(y1 + DEMI);
      for (lig = a0 + 1; lig <= a1; lig++) for (q = c0; q <= c1; q++) if (bloquee(e, c, q, lig, k)) return lig * U - DEMI - 1;
    } else {
      var b0 = bas(y - DEMI), b1 = bas(y1 - DEMI);
      for (lig = b0 - 1; lig >= b1; lig--) for (q = c0; q <= c1; q++) if (bloquee(e, c, q, lig, k)) return (lig + 1) * U + DEMI;
    }
    return y1;
  }

  function vitesseDe(e, c, k) {
    var f = forceDe(e, c), v = f ? Math.trunc(VITESSE * FORCES[f].v / 100) : VITESSE;
    return e.tu[c] > k ? Math.trunc(v * TURBO_PCT / 100) : v;
  }

  function deplacer(e, alea, c, k) {
    var v = vitesseDe(e, c, k), jx = e.jx[c], jy = e.jy[c];
    if (!jx && !jy) { cueillir(e, alea, c, k); return; }
    var vx = Math.trunc(v * jx / 100), vy = Math.trunc(v * jy / 100);
    var x0 = e.x[c], y0 = e.y[c];
    if (vx) e.x[c] = glisserX(e, c, e.x[c], e.y[c], vx, k);
    if (vy) e.y[c] = glisserY(e, c, e.x[c], e.y[c], vy, k);
    // Il bute contre les fleurs d'un autre : un évènement (son, petit rebond) au plus toutes les 0,6 s.
    if (((vx && e.x[c] === x0) || (vy && e.y[c] === y0)) && k >= e.bu[c]) {
      var tx = bas(e.x[c] + (vx > 0 ? DEMI + 2 : vx < 0 ? -DEMI - 2 : 0)), ty = bas(e.y[c] + (vy > 0 ? DEMI + 2 : vy < 0 ? -DEMI - 2 : 0));
      if (tx >= 0 && ty >= 0 && tx < e.W && ty < e.H && e.g[ty * e.W + tx] > 0) { e.bu[c] = k + 12; evenement(e, EV_BLOQUE, c, ty * e.W + tx, 0); }
    }
    cueillir(e, alea, c, k);
  }

  // La case sous les pieds fleurit ; bonus ramassé.
  function cueillir(e, alea, c, k) {
    var i = bas(e.x[c]), j = bas(e.y[c]), t = j * e.W + i, v = e.g[t], nouvelle = false;
    if (v === 0) { e.g[t] = c + 1; e.np[c]++; nouvelle = true; }
    else if (v > 0 && e.eq[v - 1] !== e.eq[c] && e.pe[c] > k) { e.g[t] = c + 1; e.np[c]++; e.nv[c]++; nouvelle = true; evenement(e, EV_PELLE, c, t, 0); }
    if (nouvelle && (e.fl & F_BOUCLE)) boucle(e, c, t);
    for (var b = e.bo.length - 1; b >= 0; b--) if (e.bo[b][2] === t) ramasser(e, alea, c, e.bo.splice(b, 1)[0], k);
  }

  function ramasser(e, alea, c, bonus, k) {
    var type = bonus[1], t = bonus[2];
    e.nr[c]++;
    evenement(e, EV_BONUS, c, type, t);
    if (type === B_TURBO) e.tu[c] = k + TURBO;
    else if (type === B_PELLE) e.pe[c] = k + PELLE;
    else if (type === B_ARROSOIR) {
      var ci = t % e.W, cj = (t - ci) / e.W, n = 0;
      for (var j = cj - ARROSOIR; j <= cj + ARROSOIR; j++) for (var i = ci - ARROSOIR; i <= ci + ARROSOIR; i++) {
        if (i < 0 || j < 0 || i >= e.W || j >= e.H) continue;
        if (e.g[j * e.W + i] === 0) { e.g[j * e.W + i] = c + 1; n++; }
      }
      e.np[c] += n;
      evenement(e, EV_ARROSE, c, n, t);
      if (n && (e.fl & F_BOUCLE)) boucle(e, c, t);
    }
  }

  // --- Boucle fermée -------------------------------------------------------------------------------
  // Toute zone qui ne touche plus le bord du jardin et qui est entourée par les fleurs de l'équipe
  // fleurit à la couleur de celui qui l'a fermée — sauf si un jardinier d'une autre équipe s'y trouve.
  function sienne(e, t, v) { return v > 0 && e.eq[v - 1] === t; }
  function boucle(e, c, t0) {
    var W = e.W, H = e.H, N = W * H, t = e.eq[c], g = e.g, i, j;
    // Il faut au moins deux cases de l'équipe autour de la nouvelle case pour fermer quelque chose.
    var ci = t0 % W, cj = (t0 - ci) / W, autour = 0;
    for (j = cj - 1; j <= cj + 1; j++) for (i = ci - 1; i <= ci + 1; i++) {
      if ((i !== ci || j !== cj) && i >= 0 && j >= 0 && i < W && j < H && sienne(e, t, g[j * W + i])) autour++;
    }
    if (autour < 2) return;
    var etiquette = [], file = [], ennemi = [];
    for (i = 0; i < N; i++) { etiquette.push(-1); ennemi.push(0); }
    for (var d = 0; d < e.nc; d++) if (e.ac[d] && e.eq[d] !== t) ennemi[bas(e.y[d]) * W + bas(e.x[d])] = 1;
    var total = 0, sx = 0, sy = 0, nz = 0, zone = 0;
    for (var s = 0; s < N; s++) {
      if (etiquette[s] >= 0 || sienne(e, t, g[s])) continue;
      // Une zone (4-voisinage) de cases qui ne sont pas à l'équipe.
      file.length = 0; file.push(s); etiquette[s] = zone;
      var bord = false, occupee = false;
      for (var f = 0; f < file.length; f++) {
        var u = file[f], ui = u % W, uj = (u - ui) / W;
        if (ui === 0 || uj === 0 || ui === W - 1 || uj === H - 1) bord = true;
        if (ennemi[u]) occupee = true;
        if (ui > 0) voisin(u - 1); if (ui < W - 1) voisin(u + 1);
        if (uj > 0) voisin(u - W); if (uj < H - 1) voisin(u + W);
      }
      if (!bord && !occupee) {
        for (f = 0; f < file.length; f++) {
          var w = file[f];
          if (g[w] >= 0) { g[w] = c + 1; total++; sx += w % W; sy += (w - w % W) / W; }
        }
        if (file.length) nz++;
      }
      zone++;
    }
    function voisin(v) { if (etiquette[v] < 0 && !sienne(e, t, g[v])) { etiquette[v] = zone; file.push(v); } }
    if (total) {
      e.np[c] += total; e.nl[c]++;
      if (total > e.mx[c]) e.mx[c] = total;
      evenement(e, EV_BOUCLE, c, total, Math.trunc(sy / total) * W + Math.trunc(sx / total));
    }
  }

  // --- Jardin plein ----------------------------------------------------------------------------------
  // Reste-t-il de la terre nue qu'un jardinier peut encore atteindre ? Chacun marche sur la terre nue et
  // sur les fleurs de son équipe (sur toutes les fleurs tant qu'il tient la pelle). Une poche de terre
  // que plus personne ne peut rejoindre ne fait pas durer la manche.
  function terreLibre(e, k) {
    var W = e.W, H = e.H, g = e.g, N = W * H, vu = [], file = [], i, nus = 0;
    for (i = 0; i < N; i++) if (g[i] === 0) nus++;
    if (!nus) return false;
    for (var c = 0; c < e.nc; c++) {
      if (!e.ac[c]) continue;
      var pelle = e.pe[c] > k, t = e.eq[c], s = bas(e.y[c]) * W + bas(e.x[c]);
      for (i = 0; i < N; i++) vu[i] = 0;
      file.length = 0; file.push(s); vu[s] = 1;
      for (var f = 0; f < file.length; f++) {
        var u = file[f], ui = u % W, uj = (u - ui) / W;
        if (g[u] === 0) return true;
        if (ui > 0) voisin(u - 1); if (ui < W - 1) voisin(u + 1);
        if (uj > 0) voisin(u - W); if (uj < H - 1) voisin(u + W);
      }
    }
    function voisin(v) {
      if (vu[v] || g[v] < 0) return;
      if (g[v] === 0 || pelle || e.eq[g[v] - 1] === t) { vu[v] = 1; file.push(v); }
    }
    return false;
  }

  // --- Bonus ---------------------------------------------------------------------------------------
  function gererBonus(e, alea, k) {
    var b, i;
    for (b = e.bo.length - 1; b >= 0; b--) if (e.bo[b][3] <= k) e.bo.splice(b, 1);
    if (!(e.fl & F_BONUS) || k < e.nb) return;
    var max = e.n <= 2 ? 1 : e.n <= 4 ? 2 : 3;
    e.nb = k + BONUS_PERIODE + alea(41) - 20;
    if (e.bo.length >= max || k > e.tE - 60 || e.pl) return;
    var cand = [], repli = [], W = e.W, nus = 0;
    for (i = 0; i < e.g.length; i++) {
      if (e.g[i] < 0) continue;
      if (e.g[i] === 0) nus++;
      var ii = i % W, jj = (i - ii) / W, loin = true;
      for (var c = 0; c < e.nc && loin; c++) if (e.ac[c]) { var dx = bas(e.x[c]) - ii, dy = bas(e.y[c]) - jj; if (dx > -2 && dx < 2 && dy > -2 && dy < 2) loin = false; }
      for (b = 0; b < e.bo.length && loin; b++) if (e.bo[b][2] === i) loin = false;
      if (!loin) continue;
      if (e.g[i] === 0) cand.push(i); else repli.push(i);
    }
    var l = cand.length ? cand : repli;
    if (!l.length) return;
    var tirage = alea(POIDS_BONUS[1] + POIDS_BONUS[2] + POIDS_BONUS[3]), type = 1;
    while (tirage >= POIDS_BONUS[type]) { tirage -= POIDS_BONUS[type]; type++; }
    // Presque plus de terre nue : l'arrosoir ne ferait rien fleurir, on donne les graines turbo ou la pelle.
    if (type === B_ARROSOIR && nus < ARROSOIR_MIN) type = alea(2) ? B_PELLE : B_TURBO;
    var tuile = l[alea(l.length)];
    e.bo.push([e.ni++, type, tuile, k + BONUS_VIE]);
    evenement(e, EV_APPARU, type, tuile, 0);
  }

  // Places de départ : preparerManche les donne par équipe (coéquipiers côte à côte), rien à garder.
  function placer(e) { /* rien */ }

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
    var mo = MODES.indexOf(config.mode), eqs, c;
    if (niv) eqs = L.eq ? L.eq.slice() : (function () { var l = []; for (var x = 0; x < L.n; x++) l.push(x); return l; })();
    else if (mo >= 0) eqs = EQUIPES[MODES[mo]].slice();
    else {
      // Sans mode (essais du robot de contrôle : { ctl: [a, b] }) : chacun pour soi entre les camps donnés.
      var n0 = entier(config.camps, 2, CAMPS, 0) || (Array.isArray(config.ctl) ? Math.max(2, Math.min(CAMPS, config.ctl.length)) : 2);
      eqs = []; for (c = 0; c < n0; c++) eqs.push(c);
    }
    var n = eqs.length, nt = 0;
    for (c = 0; c < n; c++) if (eqs[c] + 1 > nt) nt = eqs[c] + 1;
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt,
      ac: [0, 0, 0, 0, 0, 0, 0, 0], eq: [0, 0, 0, 0, 0, 0, 0, 0], fo: [0, 0, 0, 0, 0, 0, 0, 0], st: [0, 0, 0, 0, 0, 0, 0, 0],
      fl: niv ? L.fl : F_BOUCLE | F_BONUS,
      tj: niv ? L.t : n <= 2 ? 14 : n <= 4 ? 18 : 22,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, ma: [],
      ph: 0, tf: 0, tE: 0,
      W: 0, H: 0, jd: 0, g: [], d: [],
      x: [0, 0, 0, 0, 0, 0, 0, 0], y: [0, 0, 0, 0, 0, 0, 0, 0], jx: [0, 0, 0, 0, 0, 0, 0, 0], jy: [0, 0, 0, 0, 0, 0, 0, 0],
      tu: [0, 0, 0, 0, 0, 0, 0, 0], pe: [0, 0, 0, 0, 0, 0, 0, 0], bu: [0, 0, 0, 0, 0, 0, 0, 0],
      bo: [], nb: 0, ni: 1, pl: 0,
      pt: [0, 0, 0, 0, 0, 0, 0, 0], tt: [0, 0, 0, 0, 0, 0, 0, 0], rc: [0, 0, 0, 0, 0, 0, 0, 0], rp: [0, 0, 0, 0, 0, 0, 0, 0],
      fc: [0, 0, 0, 0, 0, 0, 0, 0], np: [0, 0, 0, 0, 0, 0, 0, 0], nl: [0, 0, 0, 0, 0, 0, 0, 0], nr: [0, 0, 0, 0, 0, 0, 0, 0],
      nv: [0, 0, 0, 0, 0, 0, 0, 0], mx: [0, 0, 0, 0, 0, 0, 0, 0],
      rk: [0, 0, 0, 0, 0, 0, 0, 0], rn: [-1, -1, -1, -1, -1, -1, -1, -1], rg: [-1, -1, -1, -1, -1, -1, -1, -1],
      rb: [0, 0, 0, 0, 0, 0, 0, 0], rx: [-1, -1, -1, -1, -1, -1, -1, -1], ry: [-1, -1, -1, -1, -1, -1, -1, -1],
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    // Jardins des manches : la carrière impose le sien ; en ligne, trois jardins différents tirés au sort.
    if (niv) e.ma.push(L.j);
    else {
      // Le jardin de la première manche est la « carte » de la partie (choisie, ou tirée par le serveur).
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = JARDINS.indexOf(config.carte);
      if (choisi >= 0) { e.ma.push(choisi); l.splice(choisi, 1); }
      while (e.ma.length < e.nm) { var r = alea(l.length); e.ma.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (le jardinier 0 est le joueur).
    if (niv) for (c = 1; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fo;
    // Tenues : chapeau et arrosoir au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) {
      return o.length === 3 && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100 && o[1] * o[1] + o[2] * o[2] <= 10100;
    }
    if (o[0] === 2) return o.length === 2 && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    if (o[0] === 1) { e.jx[camp] = o[1]; e.jy[camp] = o[2]; }
    else if (o[0] === 2) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e);
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      var n = e.nc, debut = k % n;
      for (var s = 0; s < n; s++) { var c = (debut + s) % n; if (e.ac[c]) deplacer(e, alea, c, k); }
      gererBonus(e, alea, k);
      // Tout le jardin est fleuri (ou plus personne ne peut atteindre la terre qui reste) : inutile d'attendre.
      if (!e.pl && k % 10 === 0 && k + PLEIN_DELAI < e.tE && !terreLibre(e, k)) { e.pl = 1; e.tE = k + PLEIN_DELAI; evenement(e, EV_PLEIN, e.man, 0, 0); }
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  function fin(e) {
    if (e.ph !== 3) return null;
    var gagnant = -1, egal = false;
    for (var t = 0; t < e.nt; t++) {
      if (!equipePresente(e, t)) continue;
      if (gagnant < 0 || e.pt[t] > e.pt[gagnant] || (e.pt[t] === e.pt[gagnant] && e.tt[t] > e.tt[gagnant])) { gagnant = t; egal = false; }
      else if (e.pt[t] === e.pt[gagnant] && e.tt[t] === e.tt[gagnant]) egal = true;
    }
    if (egal) gagnant = -1;
    var scores = [];
    for (var c = 0; c < e.nc; c++) scores.push(e.pt[e.eq[c]]);
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'temps' };
  }
