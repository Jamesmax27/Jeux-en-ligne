  /* Comètes Rebondissantes — simulation, partie 3 : les robots gardiens.
     Un robot regarde les comètes qui viennent vers sa porte, calcule où chacune arrivera à hauteur de
     son bouclier (en prévoyant, s'il est fort, le rebond sur le mur voisin), choisit la plus pressée
     (la dorée d'abord) et glisse son bouclier jusque-là, avec une erreur qui dépend de sa force. Les
     plus forts visent : ils présentent un bout du bouclier pour renvoyer la comète vers la porte d'un
     adversaire, et chargent leur bouclier (renvoi puissant) juste avant le choc. Sa mémoire (e.rc,
     e.re, e.rk, e.rt, e.rf) est dans l'état : tous les appareils le font jouer pareil. */

  // Où la comète cm arrivera-t-elle à hauteur du bouclier du côté s ? [ticks, décalage] ou null.
  function arrivee(e, cm, a, F, k) {
    var g = geom(e);
    var z = profondeur(a, cm[C_X], cm[C_Y]), t = decalage(a, cm[C_X], cm[C_Y]);
    var vz = Math.trunc((cm[C_VX] * a[0] + cm[C_VY] * a[1]) / 1024), vt = Math.trunc((cm[C_VX] * a[2] + cm[C_VY] * a[3]) / 1024);
    if (vz <= 0) return null;
    var dz = g.DP - 122 - CR - z;
    if (dz < -CR) return null;                         // déjà derrière le bouclier
    var T = Math.max(0, Math.trunc(dz / vz)) + Math.max(0, cm[C_A] - k);
    if (T > F.vue) return null;
    var ta = t + vt * T;
    if (F.mur) {
      var M = g.MS - CR;
      for (var r = 0; r < 2; r++) { if (ta > M) ta = 2 * M - ta; else if (ta < -M) ta = -2 * M - ta; }
    }
    return [T, ta];
  }

  // Décalage du choc sur le bouclier pour renvoyer la comète vers la porte d'un adversaire.
  function viser(e, c, a, ta) {
    var g = geom(e), S = e.S, meilleur = 0, ecart = 1e12;
    var z = g.DP - 122 - CR, px = Math.trunc((a[0] * z + a[2] * ta) / 1024), py = Math.trunc((a[1] * z + a[3] * ta) / 1024);
    for (var q = -2; q <= 2; q++) {
      var off = Math.trunc(q * g.PW * 35 / 100), lat = Math.trunc(off * 1100 / (g.PW + CR));
      var dx = Math.trunc((-a[0] * 1024 + a[2] * lat) / 1024), dy = Math.trunc((-a[1] * 1024 + a[3] * lat) / 1024);
      var m = TR.racineEntiere(dx * dx + dy * dy) || 1;
      for (var u = 0; u < S; u++) {
        var d = e.qs[u];
        if (d < 0 || e.eq[d] === e.eq[c]) continue;
        var b = axes(S, u), wx = Math.trunc(b[0] * g.R / 1024) - px, wy = Math.trunc(b[1] * g.R / 1024) - py;
        if (dx * wx + dy * wy <= 0) continue;
        var cote = Math.abs(dx * wy - dy * wx) / m;
        if (cote < ecart) { ecart = cote; meilleur = off; }
      }
    }
    return meilleur;
  }

  function choisir(e, c, F, alea, k) {
    var g = geom(e), a = axes(e.S, e.sd[c]), lim = g.G - g.PW + 250;
    var choix = null, poids = 1e9;
    for (var i = 0; i < e.cm.length; i++) {
      var cm = e.cm[i], p = arrivee(e, cm, a, F, k);
      if (!p || p[1] > g.G + CR || p[1] < -g.G - CR) continue;
      var w = cm[C_G] ? Math.trunc(p[0] * 2 / 3) : p[0];
      if (w < poids) { poids = w; choix = [cm, p[0], p[1]]; }
    }
    if (!choix) {
      e.rc[c] = -1; e.rf[c] = 0;
      e.rt[c] = Math.trunc(e.rt[c] / 2);                // revient doucement vers le milieu de sa porte
      return;
    }
    var cm2 = choix[0];
    if (cm2[C_ID] !== e.rc[c]) {
      e.rc[c] = cm2[C_ID];
      e.re[c] = F.err ? alea(2 * F.err + 1) - F.err : 0;
      e.rf[c] = F.fort === 2 || (F.fort === 1 && (cm2[C_G] || alea(3) === 0)) ? 1 : 0;
    }
    var off = F.vise ? viser(e, c, a, choix[2]) : 0;
    e.rt[c] = borne(choix[2] + e.re[c] - off, -lim, lim);
  }

  function bot(e, c, niveau, alea) {
    var ordres = [];
    if (e.ph !== 1 || !e.ac[c]) {
      if (e.jx[c]) ordres.push([1, 0]);
      return ordres;
    }
    var k = tick(e), F = FORCES[e.fo[c] || FORCE_CTL[niveau] || 3], g = geom(e);
    if (k >= e.rk[c]) { e.rk[c] = k + F.d + alea(2); choisir(e, c, F, alea, k); }
    var d = e.rt[c] - e.pp[c], v = vitesseBouclier(e, c), jx = 0;
    if (d > 40 || d < -40) jx = borne(Math.trunc(d * 50 / Math.max(1, v)), -100, 100);
    if (jx !== e.jx[c]) ordres.push([1, jx]);
    // Renvoi puissant juste avant le choc.
    if (e.rf[c] && (e.fl & F_FORT) && k >= e.pr[c] && e.rc[c] >= 0) {
      for (var i = 0; i < e.cm.length; i++) {
        var cm = e.cm[i];
        if (cm[C_ID] !== e.rc[c]) continue;
        var p = arrivee(e, cm, axes(e.S, e.sd[c]), F, k);
        if (p && p[0] <= 3 && p[1] - e.pp[c] < g.PW + CR && e.pp[c] - p[1] < g.PW + CR) { ordres.push([2]); e.rf[c] = 0; }
        break;
      }
    }
    return ordres;
  }
