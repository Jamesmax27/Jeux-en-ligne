  /* Coups de Tonnerre — simulation, partie 2 : la partie.
     Repère : centre du nuage en (0, 0), x vers la droite, y vers le bas, en millièmes de mètre. La case (i, j)
     couvre [i·1000 − 500, i·1000 + 500[ × [j·1000 − 500, j·1000 + 500[. Pendant pas() et ordre(), le tick en
     cours de calcul vaut e.k + 1 (le moteur pose e.k après le pas). */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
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

  // --- Le nuage --------------------------------------------------------------------------------------
  function anneau(x, y) { var d = x * x + y * y, r = 0; while (d > r * r + r) r++; return r; }
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  // Morceau du cœur (anneau 1) : 0 à 3, d'après le quart de tour qui ramène la case en x ≥ 1, y ≥ 0.
  function morceau(x, y) { for (var q = 0; q < 4; q++) { if (x >= 1 && y >= 0) return q; var t = x; x = y; y = -t; } return 0; }
  // Forme d'un nuage : ne dépend que de la carte et de sa demi-taille ; calculée une fois et gardée hors de
  // l'état (comme une table) sous la clé « carte:demi-taille ».
  var FORMES = {}, DERNIERE = null;
  function forme(ca, H) {
    var cle = ca + ':' + H, f = FORMES[cle];
    if (f) return f;
    var n = 2 * H + 1, s = new Uint8Array(n * n), r = new Uint8Array(n * n), p = new Int8Array(n * n), RM = 2, ob = [];
    for (var j = -H; j <= H; j++) for (var i = -H; i <= H; i++) {
      var id = (j + H) * n + (i + H), ai = abs(i), aj = abs(j), a = ai > aj ? ai : aj, b = ai > aj ? aj : ai, rr = anneau(i, j);
      r[id] = rr; p[id] = rr === 1 ? morceau(i, j) : -1;
      if ((i === 0 && j === 0) || dansForme(ca, H, a, b, rr)) { s[id] = 1; if (rr > RM) RM = rr; }
    }
    var pq = pierres(ca, H);
    if (pq) for (var q = 0; q < 4; q++) { var t = tourner(pq[0], pq[1], q); ob.push(t[0] * CASE, t[1] * CASE, OBR, anneau(t[0], t[1])); }
    return (FORMES[cle] = { ca: ca, H: H, n: n, s: s, r: r, p: p, RM: RM, ob: ob });
  }
  function formeDe(e) { return DERNIERE && DERNIERE.ca === e.ca && DERNIERE.H === e.HC ? DERNIERE : (DERNIERE = forme(e.ca, e.HC)); }

  // Étape de la dissipation qui emporte la case id : les anneaux de RM à 2, puis les 4 morceaux du cœur
  // (dans l'ordre tiré pour la manche), puis le centre.
  function etapeCase(e, f, id) {
    var r = f.r[id];
    if (r >= 2) return f.RM - r;
    if (r === 1) return e.nr + e.po[f.p[id]];
    return e.nr + 4;
  }
  function caseDe(v) { return Math.floor((v + (CASE >> 1)) / CASE); }
  // La case (i, j) porte-t-elle encore, après « hs » étapes dissipées ?
  function solideA(e, f, i, j, hs) {
    var H = f.H;
    if (i < -H || i > H || j < -H || j > H) return false;
    var id = (j + H) * f.n + (i + H);
    return f.s[id] === 1 && hs <= etapeCase(e, f, id);
  }
  // Le point (x, y) est-il sur le nuage ?
  function sous(e, x, y) { return solideA(e, formeDe(e), caseDe(x), caseDe(y), e.hs); }
  // Une pierre de foudre tient-elle encore (elle part avec son anneau) ?
  function pierreLa(e, f, i) { return e.hs <= f.RM - f.ob[i + 3]; }

  // Pousse le cercle (x, y, r) hors des pierres. Résultat dans SORTIE.
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0 };
  function sortir(e, x, y, r) {
    var f = formeDe(e), ob = f.ob, nx = 0, ny = 0;
    for (var i = 0; i < ob.length; i += 4) {
      if (!pierreLa(e, f, i)) continue;
      var dx = x - ob[i], dy = y - ob[i + 1], rr = r + ob[i + 2], d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      var d = TR.racineEntiere(d2);
      if (d < 1) { dx = 0; dy = 1; d = 1; }
      nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d);
      x = ob[i] + Math.trunc(dx * rr / d) + (nx > 0 ? 1 : nx < 0 ? -1 : 0); y = ob[i + 1] + Math.trunc(dy * rr / d) + (ny > 0 ? 1 : ny < 0 ? -1 : 0);
    }
    SORTIE.x = x; SORTIE.y = y; SORTIE.nx = nx; SORTIE.ny = ny;
    return SORTIE;
  }
  function coller(e, c) {
    var s = sortir(e, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (s.nx || s.ny) {
      var vn = Math.trunc((e.vx[c] * s.nx + e.vy[c] * s.ny) / 1024);
      if (vn < 0) { e.vx[c] -= Math.trunc(vn * s.nx / 1024); e.vy[c] -= Math.trunc(vn * s.ny / 1024); }
    }
  }

  // Heure (tick absolu) de l'étape i de la dissipation.
  function heure(e, i) {
    var D = e.dur, nr = e.nr;
    if (i < nr) return e.t0 + (nr === 1 ? D - DERNIER_ANNEAU : PREMIER + Math.trunc(i * (D - DERNIER_ANNEAU - PREMIER) / (nr - 1)));
    if (i < nr + 4) return e.t0 + D - MORCEAU * (4 - (i - nr));
    return e.t0 + D;
  }

  // Place de départ s (sur np8) : sur un cercle autour du centre, en face du centre. Indice de direction
  // (table du moteur, 64 pas) : la caméra de cette place est de ce côté. À 8, les places sont tournées d'un
  // seizième de tour : les huit sont alors équivalentes sur un nuage qui a les huit symétries du carré.
  function dirPlace(np, s) { return 16 + s * (64 / (np === 2 ? 2 : np === 8 ? 8 : 4)) + (np === 8 ? 4 : 0); }
  function pointPlace(e, s, r) { var i = dirPlace(e.np8, s); return [Math.trunc(TR.cosinus(i) * r / 1024), Math.trunc(TR.sinus(i) * r / 1024)]; }
  // Le point (x, y) est-il un bon départ (nuage tout autour, aucune pierre tout près) ?
  function bonDepart(e, x, y) {
    if (!sous(e, x, y) || !sous(e, x - 600, y - 600) || !sous(e, x + 600, y - 600) || !sous(e, x - 600, y + 600) || !sous(e, x + 600, y + 600)) return false;
    var f = formeDe(e), ob = f.ob, m = PR + OBR + 300;
    for (var i = 0; i < ob.length; i += 4) { var dx = x - ob[i], dy = y - ob[i + 1]; if (dx * dx + dy * dy < m * m) return false; }
    return true;
  }
  // Rayon de départ : le plus grand de 55 à 72 % de la demi-taille où toutes les places sont de bons départs ;
  // sinon le plus petit de 72 à 85 % (archipel : on part de la couronne extérieure) ; sinon plus près du centre.
  function departsBons(e, r) {
    for (var s = 0; s < e.np8; s++) { var p = pointPlace(e, s, r); if (!bonDepart(e, p[0], p[1])) return false; }
    return true;
  }
  function rayonDepart(e) {
    var HS = e.HC * CASE + (CASE >> 1), haut = Math.trunc(DEPART * HS / 1000), r;
    for (r = haut; r >= Math.trunc(HS * 55 / 100); r -= 250) if (departsBons(e, r)) return r;
    for (r = haut + 250; r <= Math.trunc(HS * 85 / 100); r += 250) if (departsBons(e, r)) return r;
    for (r = Math.trunc(HS * 55 / 100) - 250; r >= 1000; r -= 250) if (departsBons(e, r)) return r;
    return 1500;
  }

  // --- Esprits -------------------------------------------------------------------------------------
  function debout(e, c) { return !!e.ac[c] && !e.ou[c]; }
  function emporte(e, c, k) { return k < e.em[c]; }
  // Vitesse : celle d'un joueur (moins pour un robot faible) ; lente tant que l'on tient le bouton de tir.
  // Le joueur de la carrière (esprit 0) va à la vitesse d'un joueur, même quand un robot le remplace (mesures).
  function vitesseMax(e, c) {
    var v = VMAX, f = forceDe(e, c);
    if (f && !(e.niv && c === 0)) v = Math.trunc(v * FORCES[f].v / 100);
    if (e.tn[c]) v = Math.trunc(v * LENT / 100);
    return v;
  }
  function bouger(e, c, k) {
    if (emporte(e, c, k)) { e.vx[c] = Math.trunc(e.vx[c] * FROTTE / 16); e.vy[c] = Math.trunc(e.vy[c] * FROTTE / 16); }
    else {
      var vm = vitesseMax(e, c), cx = Math.trunc(e.jx[c] * vm / 100), cy = Math.trunc(e.jy[c] * vm / 100);
      e.vx[c] += Math.trunc((cx - e.vx[c]) * INERTIE / 16);
      e.vy[c] += Math.trunc((cy - e.vy[c]) * INERTIE / 16);
      if (!e.jx[c] && !e.jy[c] && abs(e.vx[c]) < 6 && abs(e.vy[c]) < 6) { e.vx[c] = 0; e.vy[c] = 0; }
    }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }

  // Bousculade molle entre esprits debout ; un esprit emporté qui en heurte un autre lui passe le crédit
  // de sa poussée (celui qui a tiré est crédité si l'autre tombe).
  function chocs(e, k) {
    var R2 = 4 * PR * PR;
    for (var a = 0; a < e.nc; a++) {
      if (!debout(e, a)) continue;
      for (var b = a + 1; b < e.nc; b++) {
        if (!debout(e, b)) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= R2) continue;
        var d = TR.racineEntiere(d2), nx, ny, rec;
        if (d < 1) { nx = 0; ny = 1024; rec = PR; }
        else { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); rec = (2 * PR - d + 1) >> 1; }
        e.px[a] -= Math.trunc(nx * rec / 1024); e.py[a] -= Math.trunc(ny * rec / 1024);
        e.px[b] += Math.trunc(nx * rec / 1024); e.py[b] += Math.trunc(ny * rec / 1024);
        var rv = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (rv >= 0) continue;
        var J = Math.trunc(-rv / 2);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
        if (-rv > 120) {
          evenement(e, EV_BOUSCULE, a, b, 0);
          if (emporte(e, a, k) && e.pq[a] >= 0 && e.eq[e.pq[a]] !== e.eq[b]) { e.pq[b] = e.pq[a]; e.pk[b] = k; }
          else if (emporte(e, b, k) && e.pq[b] >= 0 && e.eq[e.pq[b]] !== e.eq[a]) { e.pq[a] = e.pq[b]; e.pk[a] = k; }
        }
      }
    }
  }

  // --- Tirs ----------------------------------------------------------------------------------------
  function rayonBoule(q) { return BR_MIN + Math.trunc((BR_MAX - BR_MIN) * q / CHARGE_MAX); }
  // L'esprit c tire droit devant lui une boule de charge q.
  function tirer(e, c, q, k) {
    var dx = e.dx[c], dy = e.dy[c], l = TR.racineEntiere(dx * dx + dy * dy) || 1, ux = Math.trunc(dx * 1024 / l), uy = Math.trunc(dy * 1024 / l);
    e.bx.push(e.px[c] + Math.trunc(ux * (PR - 100) / 1024)); e.by.push(e.py[c] + Math.trunc(uy * (PR - 100) / 1024));
    e.bux.push(ux); e.buy.push(uy); e.bq.push(q); e.bc.push(c); e.bt.push(k + B_VIE);
    e.cr[c] = k + RECHARGE; e.tn[c] = 0; e.tl[c] = 0; e.nti[c]++;
    evenement(e, EV_TIR, c, q, 0);
  }
  // Appui sur le bouton : la charge commence (après la recharge, si le tir précédent est trop proche).
  function appuyer(e, c, k) {
    if (e.ph !== 1 || !debout(e, c) || e.tn[c]) return;
    e.tn[c] = k > e.cr[c] ? k : e.cr[c]; e.tl[c] = 0;
    evenement(e, EV_CHARGE, c, 0, 0);
  }
  // Bouton lâché : la boule part (ou dès la fin de la recharge, si elle n'est pas finie).
  function lacher(e, c, k) {
    if (!e.tn[c]) return;
    if (k >= e.tn[c]) tirer(e, c, k - e.tn[c] < CHARGE_MAX ? k - e.tn[c] : CHARGE_MAX, k);
    else e.tl[c] = 1;
  }
  // La boule pleine part toute seule ; une boule lâchée pendant la recharge part dès qu'elle est finie.
  function charges(e, k) {
    for (var c = 0; c < e.nc; c++) {
      if (!debout(e, c) || !e.tn[c] || k < e.tn[c]) continue;
      if (e.tl[c]) tirer(e, c, 0, k);
      else if (k - e.tn[c] >= CHARGE_MAX) tirer(e, c, CHARGE_MAX, k);
    }
  }
  // a touche b d'une boule de charge q, lancée dans la direction u (× 1024). La poussée croît comme le carré de
  // la charge : un tir rapide gêne, une boule pleine envoie loin.
  function toucher(e, a, b, ux, uy, q, k) {
    var imp = IMP_MIN + Math.trunc((IMP_MAX - IMP_MIN) * q * q / (CHARGE_MAX * CHARGE_MAX));
    e.vx[b] += Math.trunc(ux * imp / 1024); e.vy[b] += Math.trunc(uy * imp / 1024);
    var l = TR.racineEntiere(e.vx[b] * e.vx[b] + e.vy[b] * e.vy[b]);
    if (l > VCAP) { e.vx[b] = Math.trunc(e.vx[b] * VCAP / l); e.vy[b] = Math.trunc(e.vy[b] * VCAP / l); }
    var fin = k + EMP_MIN + Math.trunc((EMP_MAX - EMP_MIN) * q / CHARGE_MAX);
    if (fin > e.em[b]) e.em[b] = fin;
    e.pq[b] = a; e.pk[b] = k; e.nto[b]++; e.nre[a]++;
    evenement(e, EV_TOUCHE, a, b, q);
  }
  function oterBoule(e, i) { e.bx.splice(i, 1); e.by.splice(i, 1); e.bux.splice(i, 1); e.buy.splice(i, 1); e.bq.splice(i, 1); e.bc.splice(i, 1); e.bt.splice(i, 1); }
  // Les boules volent en deux sous-pas par tick ; elles passent au-dessus du vide et au travers du tireur, de
  // ses coéquipiers et des autres boules ; une pierre les brise ; le premier adversaire qu'elles touchent est repoussé.
  function voler(e, k) {
    var f = formeDe(e), ob = f.ob;
    for (var i = e.bx.length - 1; i >= 0; i--) {
      var a = e.bc[i], q = e.bq[i], br = rayonBoule(q), fini = false;
      for (var s = 0; s < 2 && !fini; s++) {
        e.bx[i] += Math.trunc(e.bux[i] * BV / 2048); e.by[i] += Math.trunc(e.buy[i] * BV / 2048);
        var x = e.bx[i], y = e.by[i], j;
        for (j = 0; j < ob.length; j += 4) {
          if (!pierreLa(e, f, j)) continue;
          var ox = x - ob[j], oy = y - ob[j + 1], rr = ob[j + 2] + (br >> 1);
          if (ox * ox + oy * oy < rr * rr) { evenement(e, EV_ARRET, x, y, q); fini = true; break; }
        }
        if (fini) break;
        var cible = -1, mieux = (br + PR) * (br + PR);
        for (var b = 0; b < e.nc; b++) {
          if (b === a || !debout(e, b) || e.eq[b] === e.eq[a]) continue;
          var dx = e.px[b] - x, dy = e.py[b] - y, d2 = dx * dx + dy * dy;
          if (d2 < mieux) { mieux = d2; cible = b; }
        }
        if (cible >= 0) { toucher(e, a, cible, e.bux[i], e.buy[i], q, k); fini = true; }
      }
      if (fini || k >= e.bt[i]) oterBoule(e, i);
    }
  }

  // --- Chutes et manches ---------------------------------------------------------------------------
  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function equipeDebout(e, t) { for (var c = 0; c < e.nc; c++) if (debout(e, c) && e.eq[c] === t) return true; return false; }
  function equipesDebout(e) { var n = 0; for (var t = 0; t < e.nt; t++) if (equipeDebout(e, t)) n++; return n; }

  // c tombe du nuage : il sort de la manche. Le dernier adversaire qui l'a touché depuis moins de 3 s l'a poussé.
  function tomber(e, c, k) {
    var qui = e.pq[c] >= 0 && k - e.pk[c] <= CREDIT && e.eq[e.pq[c]] !== e.eq[c] ? e.pq[c] : -1;
    e.ou[c] = k; e.tn[c] = 0; e.tl[c] = 0;
    if (qui >= 0) { e.npo[qui]++; e.ms[e.eq[qui]]++; }
    if (!equipeDebout(e, e.eq[c])) e.te[e.eq[c]] = k;
    evenement(e, EV_CHUTE, c, qui, 0);
  }

  function preparerManche(e, k) {
    var c, al = TR.aleaDe(e);
    e.ca = e.mc[e.man];
    var f = formeDe(e);
    e.nr = f.RM - 1; e.ns = e.nr + 5; e.hs = 0; e.an = -1; e.tr = 0;
    // Ordre des quatre morceaux du cœur, tiré pour la manche.
    var l = [0, 1, 2, 3];
    for (var i = 0; i < 4; i++) { var r = al(4 - i); e.po[l[r]] = i; l.splice(r, 1); }
    e.bx = []; e.by = []; e.bux = []; e.buy = []; e.bq = []; e.bc = []; e.bt = [];
    e.rd = rayonDepart(e);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.em[c] = 0; e.tn[c] = 0; e.tl[c] = 0; e.cr[c] = 0; e.ou[c] = 0;
      e.pq[c] = -1; e.pk[c] = 0;
      e.rk[c] = 0; e.rc[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0; e.rq[c] = 0; e.rs[c] = 0; e.rlx[c] = 0; e.rly[c] = 0;
      if (!e.ac[c]) continue;
      var p = pointPlace(e, e.sd[c], e.rd);
      e.px[c] = p[0]; e.py[c] = p[1]; e.rex[c] = p[0]; e.rey[c] = p[1]; e.rwx[c] = p[0]; e.rwy[c] = p[1];
      // Regarde vers le centre.
      var d = TR.racineEntiere(p[0] * p[0] + p[1] * p[1]) || 1;
      e.dx[c] = -Math.trunc(p[0] * 100 / d); e.dy[c] = -Math.trunc(p[1] * 100 / d);
    }
    for (var t = 0; t < CAMPS; t++) { e.te[t] = 0; e.ms[t] = 0; }
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur; e.tr = heure(e, 0);
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  // Le nuage se défait : chaque étape clignote CLIGNE ticks, puis ses cases se dissipent.
  function dissiper(e, k) {
    if (e.hs >= e.ns) return;
    if (e.an !== e.hs && k >= e.tr - CLIGNE) { e.an = e.hs; evenement(e, EV_ANNONCE, e.hs, 0, 0); }
    if (k >= e.tr) {
      evenement(e, EV_DISSIPE, e.hs, 0, 0);
      e.hs++;
      if (e.hs < e.ns) e.tr = heure(e, e.hs);
    }
  }

  // Fin d'une manche : RANG_POINTS trophées par équipe tombée avant la sienne (tombées au même tick : même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? (e.te[t] ? e.te[t] - e.t0 : k - e.t0 + 1) : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && e.rb[u] < e.rb[t]) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.rb[t];
    }
    e.bx = []; e.by = []; e.bux = []; e.buy = []; e.bq = []; e.bc = []; e.bt = [];
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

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
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; };
    var np8 = n <= 2 ? 2 : n <= 4 ? 4 : 8;
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, HC: demiTaille(n), dof: np8 === 8 ? 4 : 0,
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0, rd: 0,
      nr: 0, ns: 0, hs: 0, an: -1, tr: 0, po: [0, 1, 2, 3],
      bx: [], by: [], bux: [], buy: [], bq: [], bc: [], bt: [],
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), jx: z8(0), jy: z8(0), dx: z8(0), dy: z8(0),
      em: z8(0), tn: z8(0), tl: z8(0), cr: z8(0), ou: z8(0), pq: z8(-1), pk: z8(0),
      te: z8(0), ms: z8(0), pt: z8(0), tt: z8(0), rp: z8(0), rb: z8(0),
      nti: z8(0), nre: z8(0), nto: z8(0), npo: z8(0),
      rk: z8(0), rc: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0), rq: z8(0), rs: z8(0), rlx: z8(0), rly: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Nuages des manches : la carrière impose le sien ; en ligne, trois nuages différents.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (l'esprit 0 est le joueur ; config.f0 : force du robot qui le remplace,
    // pour les mesures).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    if (niv) e.fo[0] = entier(config.f0, 1, FORCES.length - 1, 0);
    // Allure des esprits : au hasard ; celle du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2 || o[0] === 3) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) {
      e.jx[camp] = o[1]; e.jy[camp] = o[2];
      if ((o[1] || o[2]) && !e.ou[camp]) { e.dx[camp] = o[1]; e.dy[camp] = o[2]; }
    } else if (o[0] === 2) appuyer(e, camp, k);
    else if (o[0] === 3) lacher(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      dissiper(e, k);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) bouger(e, c, k);
      chocs(e, k);
      for (c = 0; c < e.nc; c++) if (debout(e, c)) coller(e, c);
      charges(e, k);
      voler(e, k);
      for (c = 0; c < e.nc; c++) if (debout(e, c) && !sous(e, e.px[c], e.py[c])) tomber(e, c, k);
      // Fin : une seule équipe sur le nuage (ou plus personne) ; en carrière, aussi dès que l'équipe du joueur est tombée.
      if (equipesDebout(e) <= 1 || (e.niv && !equipeDebout(e, e.eq[0]))) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Esprits poussés dans le vide par une équipe (toutes manches) : départage les égalités.
  function poussees(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.npo[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis temps passé sur le nuage, puis esprits poussés) : 1, 0 ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    var a = poussees(e, t), b = poussees(e, u);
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
