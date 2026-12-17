  /* Tempête de cocos — simulation, partie 2 : la partie.
     Chaque objet est un horaire (td : départ, ta : arrivée à l'anneau, en ms de partie) : la simulation
     le crée, le juge et le retire ; le dessin calcule sa trajectoire d'après l'heure.
     L'heure de l'état après le tick k vaut k × 50 ms. */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function absolu(x) { return x < 0 ? -x : x; }
  function heure(e) { return (e.k + 1) * TICK; }          // heure à la fin du tick en cours
  function bits(x) { var n = 0; while (x) { n += x & 1; x >>= 1; } return n; }

  // Hasard propre à une « partition » (suite d'objets partagée par des marins de même rang) :
  // mulberry32 sur e.pa[p], indépendant du jeu des joueurs (mêmes objets pour les adversaires de même rang).
  function tirerP(e, p) {
    var a = ((e.pa[p] >>> 0) + 0x6D2B79F5) >>> 0;
    e.pa[p] = a;
    var t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  // Suite d'objets d'un marin : adversaires de même rang = même suite.
  function partition(e, c) {
    if (e.md === 0) return c >> 1;
    if (e.md === 1) return 0;
    if (e.md === 2) return c >> 2;
    return c & 3;
  }

  // Force d'un robot (1 à 6), 0 pour un vrai joueur.
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 4;
  }

  function evenement(e, T, type, a, b, c, d, f, g, h) {
    e.ne++;
    var l = [e.ne, T, type];
    for (var i = 3; i < arguments.length; i++) l.push(arguments[i]);
    e.ev.push(l);
  }

  // Un objet du marin c arrive-t-il à moins de « ecart » ms de ta ?
  function occupe(e, c, ta, ecart) {
    for (var i = 0; i < e.ob.length; i++) { var o = e.ob[i]; if (o[O_C] === c && absolu(o[O_TA] - ta) < ecart) return true; }
    return false;
  }

  function creer(e, alea, c, zone, type, td, ta, src, ech, vt) {
    var o = [e.ni++, c, zone, type, td, ta, src, ech, alea(201) + alea(201) + alea(201) - 300, alea(100), vt];
    e.ob.push(o);
    return o;
  }

  function retirer(e, o) { var i = e.ob.lastIndexOf(o); if (i >= 0) e.ob.splice(i, 1); }

  function mancheType(e) { return e.ma[e.man] | 0; }
  function vitesse(e) { return Math.trunc(e.vi * VITESSE_MANCHE[mancheType(e)] / 100); }
  function tempete(e) { return mancheType(e) === 2 ? 2 : 1; }

  // Totaux des équipes (marins présents seulement).
  function totaux(e) {
    var t = [0, 0, 0, 0, 0, 0, 0, 0];
    for (var c = 0; c < CAMPS; c++) if (e.ac[c]) t[e.eq[c]] += e.sc[c];
    return t;
  }
  function equipePresente(e, t) { for (var c = 0; c < CAMPS; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membres(e, t) { var n = 0; for (var c = 0; c < CAMPS; c++) if (e.ac[c] && e.eq[c] === t) n++; return n; }

  // Précision d'un marin (0 à 100) : Parfait 100, Bien 60, Juste 30, manqué 0.
  function note(e, c) {
    var n = e.np[c] + e.nb[c] + e.nj[c] + e.nr[c];
    return n ? Math.trunc((100 * e.np[c] + 60 * e.nb[c] + 30 * e.nj[c]) / n) : 0;
  }

  // Cible d'un renvoi parfait du marin c (−1 : aucune ; géant : la Pieuvre, sans objet).
  function cibleRenvoi(e, c) {
    var meilleur = -1, t, x;
    if (e.md === 3) return -1;
    if (e.md === 0) {
      t = c ^ 1;
      if (e.ac[t] && e.eq[t] !== e.eq[c]) return t;
      for (x = 0; x < CAMPS; x++) if (e.ac[x] && e.eq[x] !== e.eq[c] && (meilleur < 0 || charge(e, x) < charge(e, meilleur))) meilleur = x;
      return meilleur;
    }
    if (e.md === 1) {
      // Chacun pour soi : chez le meneur (ou chez le deuxième si l'on mène).
      for (x = 0; x < CAMPS; x++) if (x !== c && e.ac[x] && (meilleur < 0 || e.sc[x] > e.sc[meilleur])) meilleur = x;
      return meilleur;
    }
    // Duos : chez l'équipe adverse en tête.
    var tot = totaux(e), eq = -1;
    for (t = 0; t < 4; t++) if (t !== e.eq[c] && equipePresente(e, t) && (eq < 0 || tot[t] > tot[eq])) eq = t;
    if (eq < 0) return -1;
    var rang = c >> 2, a = eq + 4 * rang, b = eq + 4 * (1 - rang);
    return e.ac[a] ? a : e.ac[b] ? b : -1;
  }
  function charge(e, c) { var n = 0; for (var i = 0; i < e.ob.length; i++) if (e.ob[i][O_C] === c) n++; return n; }

  // Place un objet envoyé (renvoi, boulet) chez le marin cible, sans chevaucher ses autres objets.
  // L'objet envoyé remplace les objets de la tempête prévus autour de lui et pas encore partis (le marin
  // visé n'en reçoit pas plus) ; il cède la place à ceux déjà en vol et aux autres envois.
  function envoyer(e, alea, T, src, cible, zone, type, ech, decalage) {
    var ta = T + decalage + Math.trunc((type === 4 ? VOL[4] : VOL_RENVOI) * vitesse(e) / 100), i, j, o;
    for (i = 0; i <= 8 && bloque(e, cible, ta, T); i++) ta += 100;
    if (i > 8 || ta > e.tE + 400) return null;
    for (j = e.ob.length - 1; j >= 0; j--) {
      o = e.ob[j];
      if (o[O_C] === cible && o[O_SRC] < 0 && o[O_TD] > T && absolu(o[O_TA] - ta) < ECART_REMPLACE) e.ob.splice(j, 1);
    }
    var vt = mancheType(e) === 1 ? 1 + alea(3) : 0;
    return creer(e, alea, cible, zone, type, T + decalage, ta, src, ech, vt);
  }
  function bloque(e, c, ta, T) {
    for (var i = 0; i < e.ob.length; i++) {
      var o = e.ob[i];
      if (o[O_C] === c && (o[O_SRC] >= 0 || o[O_TD] <= T) && absolu(o[O_TA] - ta) < ECART_OBJETS) return true;
    }
    return false;
  }

  // Valeur d'un coup.
  function valeur(e, o, q, c, T) {
    var mult = o[O_TY] === 4 && o[O_ECH] === 0 ? 3 : 1 + o[O_ECH];
    return POINTS[q] * mult * (e.fe[c] > T ? 2 : 1) * tempete(e);
  }

  function marquer(e, c, pts) { e.sc[c] += pts; e.pm[e.man * CAMPS + c] += pts; }

  function finirFievre(e, c, T) { if (e.fe[c]) { e.fe[c] = 0; evenement(e, T, EV_FIEVRE, c, 0); } }

  // Coup réussi de qualité q sur l'objet o (geste à la hauteur de l'objet).
  function toucher(e, alea, o, q, T) {
    var c = o[O_C];
    retirer(e, o);
    var pts = valeur(e, o, q, c, T);
    marquer(e, c, pts);
    if (q === 1) e.np[c]++; else if (q === 2) e.nb[c]++; else e.nj[c]++;
    // Série et fièvre.
    if (q === 1) {
      e.se[c]++;
      if (e.se[c] > e.mx[c]) e.mx[c] = e.se[c];
      if ((e.fl & F_FIEVRE) && e.se[c] >= FIEVRE_SERIE && e.fe[c] <= T) { e.fe[c] = T + FIEVRE_MS; e.se[c] = 0; e.nf[c]++; evenement(e, T, EV_FIEVRE, c, 1); }
    } else e.se[c] = 0;
    // Jauge du canon de l'équipe.
    if (e.fl & F_CANON) {
      var t = e.eq[c];
      if (!e.cw[t]) {
        e.jg[t] = Math.min(e.jm[t], e.jg[t] + (q === 1 ? 2 : q === 2 ? 1 : 0));
        if (e.jg[t] >= e.jm[t] && !e.cr[t]) e.cr[t] = T;
      }
    }
    // Grande Pieuvre : chaque coup l'affaiblit, un renvoi parfait encore plus.
    var cible = -1, nouveau = 0;
    if (e.md === 3) {
      var dg = DEGATS[q] + (q === 1 && (e.fl & F_RENVOI) ? 2 : 0);
      if (e.fe[c] > T) dg *= 2;
      e.pv = Math.max(0, e.pv - dg);
      if (q === 1 && (e.fl & F_RENVOI)) { cible = CAMPS; e.nv[c]++; }
    } else if (q === 1 && (e.fl & F_RENVOI)) {
      cible = cibleRenvoi(e, c);
      if (cible >= 0) {
        var type = o[O_TY] === 4 ? (o[O_Z] ? 2 : 0) : o[O_TY];
        var r = envoyer(e, alea, T, c, cible, o[O_Z], type, Math.min(3, o[O_ECH] + 1), 0);
        if (r) { nouveau = r[O_ID]; e.nv[c]++; } else cible = -1;
      }
    }
    evenement(e, T, EV_COUP, c, o[O_ID], q, o[O_Z], pts, cible, nouveau);
  }

  // Objet manqué : la série tombe, la fièvre s'arrête ; un renvoi manqué rapporte à son envoyeur.
  function rater(e, o, T) {
    var c = o[O_C], src = o[O_SRC], pts = 0;
    retirer(e, o);
    e.nr[c]++;
    e.se[c] = 0;
    finirFievre(e, c, T);
    if (e.md === 3) e.co = Math.max(0, e.co - 1);
    if (src >= 0 && src < CAMPS && e.ac[src]) {
      pts = MANQUE_ENVOYEUR * (o[O_TY] === 4 && o[O_ECH] === 0 ? 3 : 1 + o[O_ECH]) * tempete(e);
      marquer(e, src, pts);
    }
    evenement(e, T, EV_RATE, c, o[O_ID], src, pts);
  }

  // Objet ouvert de ce marin, à cette hauteur, le plus proche de l'heure tG (déjà en vue à cette heure).
  // Renvoie { o, q, d } ou null (frappe dans le vide). Sert aussi à l'appareil, pour prédire le coup.
  function juger(e, c, zone, tG) {
    var best = null, bd = 0;
    for (var i = 0; i < e.ob.length; i++) {
      var o = e.ob[i];
      if (o[O_C] !== c || o[O_Z] !== zone || o[O_TD] > tG) continue;
      var d = absolu(tG - o[O_TA]);
      if (!best || d < bd) { best = o; bd = d; }
    }
    if (!best || bd > FENETRE[3]) return null;
    return { o: best, q: bd <= FENETRE[1] ? 1 : bd <= FENETRE[2] ? 2 : 3, d: tG - best[O_TA] };
  }

  // --- Canon d'équipe --------------------------------------------------------------
  function canonPret(e, t) { return (e.fl & F_CANON) && e.jm[t] > 0 && e.jg[t] >= e.jm[t]; }

  function appuyerCanon(e, alea, c, T) {
    var t = e.eq[c];
    if (!canonPret(e, t) || (e.cb[t] & (1 << c))) return;
    if (!e.cw[t]) { e.cw[t] = T + CANON_FENETRE; evenement(e, T, EV_CANON_OUVERT, t, c); }
    e.cb[t] |= 1 << c;
    var tous = true;
    for (var x = 0; x < CAMPS; x++) if (e.ac[x] && e.eq[x] === t && !(e.cb[t] & (1 << x))) tous = false;
    if (tous || e.md === 1) tirerCanon(e, alea, t, T);
  }

  function tirerCanon(e, alea, t, T) {
    var qui = e.cb[t], n = bits(qui), x, i;
    e.jg[t] = 0; e.cw[t] = 0; e.cb[t] = 0; e.cr[t] = 0;
    for (x = 0; x < CAMPS; x++) if (qui & (1 << x)) { marquer(e, x, CANON_PRIME * n * tempete(e)); e.nc[x]++; }
    if (e.md === 3) {
      e.pv = Math.max(0, e.pv - BOULET_DEGATS * n);
      evenement(e, T, EV_CANON_TIR, t, n, qui);
      return;
    }
    // Boulets : chez les adversaires (chacun pour soi : 2 boulets chez le meneur).
    var nb = e.md === 1 ? 2 : n, envoyes = 0, tireurs = [];
    for (x = 0; x < CAMPS; x++) if (qui & (1 << x)) tireurs.push(x);
    for (i = 0; i < nb; i++) {
      var src = tireurs[i % tireurs.length], cible = cibleRenvoi(e, src);
      if (e.md === 0 || e.md === 2) {
        // Équipes : chaque tireur vise son vis-à-vis ; sinon un adversaire au hasard.
        if (cible < 0 || e.eq[cible] === t) {
          var l = [];
          for (x = 0; x < CAMPS; x++) if (e.ac[x] && e.eq[x] !== t) l.push(x);
          cible = l.length ? l[alea(l.length)] : -1;
        }
      }
      if (cible < 0) continue;
      if (envoyer(e, alea, T, src, cible, i & 1, 4, 0, 200 + i * 350)) envoyes++;
    }
    evenement(e, T, EV_CANON_TIR, t, envoyes, qui);
  }

  // --- Manches ---------------------------------------------------------------------
  function debutManche(e, T) {
    e.ph = 1; e.t0 = T; e.tE = T + e.dur;
    for (var p = 0; p < 4; p++) e.pn[p] = T + 1800;
    for (var c = 0; c < CAMPS; c++) { e.fe[c] = 0; e.se[c] = 0; e.bl[c] = 0; }
    for (var t = 0; t < CAMPS; t++) { e.cw[t] = 0; e.cb[t] = 0; }
    e.vg = (e.fl & F_VAGUE) && e.md === 3 ? T + 9000 : 0;
    evenement(e, T, EV_MANCHE, e.man, 1);
  }

  function finManche(e, T) {
    e.ob = [];
    for (var c = 0; c < CAMPS; c++) { e.fe[c] = 0; e.se[c] = 0; }
    for (var t = 0; t < CAMPS; t++) { e.cw[t] = 0; e.cb[t] = 0; }
    evenement(e, T, EV_MANCHE, e.man, 2);
    if (e.man + 1 < e.nm) { e.ph = 2; e.t0 = T; e.tf = T + ENTRACTE; }
    else terminer(e, T, 0);
  }

  function terminer(e, T, raison) {
    e.ph = 3; e.rs = raison; e.ob = [];
    evenement(e, T, EV_FIN, raison);
  }

  // Objets de la tempête (ou de la Pieuvre), prévus jusqu'à HORIZON d'avance.
  function planifier(e, alea, T) {
    var mt = mancheType(e), bat = Math.trunc(e.bt * BATTEMENT_MANCHE[mt] / 100), vit = vitesse(e);
    for (var p = 0; p < 4; p++) {
      if (!e.pu[p]) continue;
      while (e.pn[p] <= T + HORIZON && e.pn[p] <= e.tE - 300) {
        var ta = e.pn[p], r = tirerP(e, p);
        var zone = e.zo === 1 ? 0 : e.zo === 2 ? 1 : r & 1;
        var r2 = (r >>> 4) % 3, type;
        if (zone === 0) type = (e.ty & 1) && (e.ty & 2) ? (r2 === 0 ? 1 : 0) : (e.ty & 2) ? 1 : 0;
        else type = (e.ty & 4) && (e.ty & 8) ? (r2 === 0 ? 3 : 2) : (e.ty & 8) ? 3 : 2;
        var d = Math.trunc(VOL[type] * vit / 100);
        var vt = mt === 1 ? 1 + ((r >>> 8) % 3) : 0;
        for (var c = 0; c < CAMPS; c++) if (e.ac[c] && partition(e, c) === p && !occupe(e, c, ta, 250)) creer(e, alea, c, zone, type, ta - d, ta, -1, 0, vt);
        e.pn[p] += Math.trunc(bat * ECARTS[(r >>> 12) % ECARTS.length] / 2);
      }
    }
    // Attaque « vague » de la Grande Pieuvre : trois poissons au ras du pont pour chacun.
    if (e.vg && T >= e.vg && T + 2400 <= e.tE) {
      e.vg = T + VAGUE_MS;
      for (var x = 0; x < CAMPS; x++) {
        if (!e.ac[x]) continue;
        for (var i = 0; i < 3; i++) {
          var ta2 = T + 1600 + i * 380;
          if (!occupe(e, x, ta2, 250)) creer(e, alea, x, 1, 2, ta2 - Math.trunc(VOL[2] * vit / 100), ta2, -1, 0, 0);
        }
      }
      evenement(e, T, EV_VAGUE);
    }
  }

  // Robots : le geste de chaque objet est tiré à sa création (écart normal o[O_ER] / 100 et oubli
  // o[O_OU] %), appliqué avec la force du marin au moment du coup.
  function robots(e, alea, T) {
    // À rebours : un objet retiré ne décale que ceux déjà vus ; un renvoi créé (ajouté à la fin) attend le tick suivant.
    for (var i = e.ob.length - 1; i >= 0; i--) {
      var o = e.ob[i];
      if (!o) continue;
      var c = o[O_C];
      if (!e.ac[c]) { retirer(e, o); continue; }
      var f = forceDe(e, c);
      if (!f) { if (T >= o[O_TA] + OUVERT) rater(e, o, T); continue; }
      var F = FORCES[f], err = Math.trunc(o[O_ER] * F[0] / 100);
      if (o[O_OU] < F[1] || err > FENETRE[3] || err < -FENETRE[3]) { if (T >= o[O_TA] + FENETRE[3]) rater(e, o, T); }
      else if (T >= o[O_TA] + err) {
        var d = absolu(err);
        toucher(e, alea, o, d <= FENETRE[1] ? 1 : d <= FENETRE[2] ? 2 : 3, T);
      }
    }
    // Canon : un robot ouvre la fenêtre après un délai, ou rejoint celle d'un coéquipier.
    if (!(e.fl & F_CANON)) return;
    for (var c2 = 0; c2 < CAMPS; c2++) {
      if (!e.ac[c2]) continue;
      var f2 = forceDe(e, c2), t = e.eq[c2];
      if (!f2 || !canonPret(e, t) || (e.cb[t] & (1 << c2))) continue;
      var F2 = FORCES[f2];
      if (!e.cw[t] ? T >= e.cr[t] + F2[2] : T >= e.cw[t] - CANON_FENETRE + F2[3]) appuyerCanon(e, alea, c2, T);
    }
  }

  // --- Contrat jel-sim -------------------------------------------------------------

  function depart(graine, config) {
    config = config || {};
    var niv = entier(config.niv, 1, NIVEAUX.length, 0);
    var L = niv ? NIVEAUX[niv - 1] : EN_LIGNE;
    var mo, actifs = [], c;
    if (niv) { mo = MODES.indexOf(L.m); actifs = L.n.slice(); }
    else {
      mo = MODES.indexOf(config.mode);
      // Sans mode (essais du robot de contrôle : { ctl: [a, b] }) : face à face entre les marins donnés.
      var n = mo >= 0 ? EQUIPES[MODES[mo]].length : Array.isArray(config.ctl) ? Math.max(2, Math.min(CAMPS, config.ctl.length)) : 2;
      if (mo < 0) mo = 0;
      for (c = 0; c < n; c++) actifs.push(c);
    }
    var md = FAMILLE[MODES[mo]];
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, md: md, rs: 0,
      de: niv ? (L.fl & F_NUIT ? 2 : niv % 3 === 0 ? 1 : 0) : Math.max(0, CARTES.indexOf(config.carte)),
      ac: [0, 0, 0, 0, 0, 0, 0, 0], eq: EQUIPE_FAMILLE[md].slice(), fo: [0, 0, 0, 0, 0, 0, 0, 0], st: [0, 0, 0, 0, 0, 0, 0, 0],
      ma: L.ma.slice(), nm: L.ma.length, dur: L.d * 1000, bt: L.b, vi: L.v, zo: L.zo, ty: L.ty, fl: L.fl,
      ph: 0, man: 0, t0: 0, tf: PREPARATION, tE: 0,
      sc: [0, 0, 0, 0, 0, 0, 0, 0], pm: [],
      se: [0, 0, 0, 0, 0, 0, 0, 0], fe: [0, 0, 0, 0, 0, 0, 0, 0], bl: [0, 0, 0, 0, 0, 0, 0, 0], dg: [-9999, -9999, -9999, -9999, -9999, -9999, -9999, -9999],
      mx: [0, 0, 0, 0, 0, 0, 0, 0], np: [0, 0, 0, 0, 0, 0, 0, 0], nb: [0, 0, 0, 0, 0, 0, 0, 0], nj: [0, 0, 0, 0, 0, 0, 0, 0],
      nr: [0, 0, 0, 0, 0, 0, 0, 0], nv: [0, 0, 0, 0, 0, 0, 0, 0], nf: [0, 0, 0, 0, 0, 0, 0, 0], nc: [0, 0, 0, 0, 0, 0, 0, 0],
      jg: [0, 0, 0, 0, 0, 0, 0, 0], jm: [0, 0, 0, 0, 0, 0, 0, 0], cw: [0, 0, 0, 0, 0, 0, 0, 0], cb: [0, 0, 0, 0, 0, 0, 0, 0], cr: [0, 0, 0, 0, 0, 0, 0, 0],
      pv: 0, pvm: 0, co: 0, com: 0,
      pa: [0, 0, 0, 0], pn: [0, 0, 0, 0], pu: [0, 0, 0, 0], vg: 0,
      ob: [], ni: 1, ev: [], ne: 0,
    };
    for (c = 0; c < CAMPS * 3; c++) e.pm.push(0);
    var alea = TR.aleaDe(e);
    for (c = 0; c < actifs.length; c++) e.ac[actifs[c]] = 1;
    for (c = 0; c < CAMPS; c++) if (e.ac[c]) e.pu[partition(e, c)] = 1;
    for (var p = 0; p < 4; p++) e.pa[p] = (alea(0x40000000) * 4 + p) >>> 0;
    // Forces des robots de la carrière (le marin 0 est le joueur).
    if (niv) for (c = 1; c < CAMPS; c++) if (e.ac[c]) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : (L.fo || 3);
    var f0 = entier(config.f0, 1, FORCES.length - 1, 0);
    if (f0) e.fo[0] = f0;
    // Tenues : espèces toutes différentes, chapeau et rame au hasard ; celle du joueur d'après config.st.
    var especes = [0, 1, 2, 3, 4, 5, 6, 7];
    for (c = 7; c > 0; c--) { var j = alea(c + 1), x = especes[c]; especes[c] = especes[j]; especes[j] = x; }
    for (c = 0; c < CAMPS; c++) e.st[c] = especes[c] + 16 * alea(CHAPEAUX) + 256 * alea(RAMES);
    if (Array.isArray(config.st) && config.st.length === 3) {
      var s = [entier(config.st[0], 0, ESPECES - 1, 0), entier(config.st[1], 0, CHAPEAUX - 1, 0), entier(config.st[2], 0, RAMES - 1, 0)];
      for (c = 1; c < CAMPS; c++) if ((e.st[c] & 15) === s[0]) e.st[c] = (e.st[c] & ~15) | (e.st[0] & 15);
      e.st[0] = s[0] + 16 * s[1] + 256 * s[2];
    }
    // Canon : jauge de 40 par marin de l'équipe.
    for (var t = 0; t < CAMPS; t++) e.jm[t] = CANON_PAR_MARIN * membres(e, t);
    // Grande Pieuvre : ses forces valent pv % de 3 dégâts par objet attendu (Parfait : 5, Bien : 2) ;
    // la coque supporte 20 % d'objets manqués. Objets attendus par marin : durée / écart moyen (9/7 battement).
    if (md === 3) {
      var nAc = actifs.length, attendus = 0;
      for (var m = 0; m < e.nm; m++) attendus += Math.trunc(L.d * 1000 * 7 / (Math.trunc(L.b * BATTEMENT_MANCHE[e.ma[m]] / 100) * 9));
      e.pvm = e.pv = Math.trunc((L.pv || 75) * nAc * attendus * 3 / 100);
      e.com = e.co = 10 + Math.trunc(nAc * attendus / 5);
    }
    return e;
  }

  function valide(e, camp, o) {
    if (!e.ac[camp]) return false;
    if (o[0] === 1) {
      if (o.length !== 4 || e.ph !== 1 || (o[1] !== 0 && o[1] !== 1) || o[2] < 0 || o[3] < 0 || o[3] >= TICK) return false;
      var T = heure(e), tG = o[2] * TICK + o[3];
      return tG >= T - PASSE && tG <= T + FUTUR && tG >= e.dg[camp] + ECART_GESTE;
    }
    if (o[0] === 2) return o.length === 1 && e.ph === 1 && canonPret(e, e.eq[camp]) && !(e.cb[e.eq[camp]] & (1 << camp));
    if (o[0] === 3) return o.length === 4 && o[1] >= 0 && o[1] < ESPECES && o[2] >= 0 && o[2] < CHAPEAUX && o[3] >= 0 && o[3] < RAMES;
    return false;
  }

  function ordre(e, camp, o) {
    var T = heure(e), alea = TR.aleaDe(e);
    if (o[0] === 1) {
      var tG = o[2] * TICK + o[3], zone = o[1];
      e.dg[camp] = tG;
      if (tG < e.bl[camp]) return;
      var j = juger(e, camp, zone, tG);
      if (j) toucher(e, alea, j.o, j.q, T);
      else { e.se[camp] = 0; e.bl[camp] = tG + BLOCAGE; evenement(e, T, EV_VIDE, camp, zone); }
    } else if (o[0] === 2) appuyerCanon(e, alea, camp, T);
    else if (o[0] === 3) e.st[camp] = o[1] + 16 * o[2] + 256 * o[3];
  }

  function pas(e, alea) {
    var T = heure(e), c, t;
    if (e.ph === 0) { if (T >= e.tf) debutManche(e, T); }
    else if (e.ph === 2) { if (T >= e.tf) { e.man++; debutManche(e, T); } }
    else if (e.ph === 1) {
      planifier(e, alea, T);
      robots(e, alea, T);
      for (t = 0; t < CAMPS; t++) if (e.cw[t] && T >= e.cw[t]) tirerCanon(e, alea, t, T);
      for (c = 0; c < CAMPS; c++) if (e.fe[c] && e.fe[c] <= T) finirFievre(e, c, T);
      if (e.md === 3 && e.pv <= 0) terminer(e, T, 1);
      else if (e.md === 3 && e.co <= 0) terminer(e, T, 2);
      else if (T >= e.tE + FIN_MANCHE) finManche(e, T);
    }
    // Les évènements des 3 dernières secondes suffisent au dessin.
    while (e.ev.length && e.ev[0][1] < T - 3000) e.ev.shift();
  }

  function fin(e) {
    if (e.ph !== 3) return null;
    var tot = totaux(e), gagnant = -1, egal = false, t;
    if (e.md === 3) gagnant = e.rs === 1 ? 0 : -1;
    else {
      for (t = 0; t < CAMPS; t++) {
        if (!equipePresente(e, t)) continue;
        if (gagnant < 0 || tot[t] > tot[gagnant]) { gagnant = t; egal = false; }
        else if (tot[t] === tot[gagnant]) egal = true;
      }
      if (egal) gagnant = -1;
    }
    // Un score par camp de la partie (mode court : 2 ou 4), un total par équipe.
    var nc = e.ctl ? e.ctl.length : CAMPS, ne = 0;
    for (t = 0; t < nc; t++) if (e.eq[t] + 1 > ne) ne = e.eq[t] + 1;
    return { gagnant: gagnant, scores: e.sc.slice(0, nc), equipes: tot.slice(0, ne), raison: ['temps', 'fuite', 'coque'][e.rs] || 'temps' };
  }

  // Ordres d'essai du robot de contrôle (un joueur plausible), sans modifier l'état.
  function ordresEssai(e, camp, alea) {
    if (e.ph !== 1 || !e.ac[camp]) return [];
    var T = heure(e), l = [], dernier = e.dg[camp], objets = [];
    for (var i = 0; i < e.ob.length; i++) { var o = e.ob[i]; if (o[O_C] === camp && o[O_TA] >= T && o[O_TA] < T + 400) objets.push(o); }
    objets.sort(function (a, b) { return a[O_TA] - b[O_TA]; });
    for (var j = 0; j < objets.length; j++) {
      var tG = objets[j][O_TA] + alea(161) - 80;
      if (tG < dernier + ECART_GESTE + 10 || tG < T) continue;
      l.push([1, alea(12) === 0 ? 1 - objets[j][O_Z] : objets[j][O_Z], Math.floor(tG / TICK), tG % TICK]);
      dernier = tG;
    }
    if (canonPret(e, e.eq[camp]) && !(e.cb[e.eq[camp]] & (1 << camp)) && alea(3) === 0) l.push([2]);
    return l;
  }

  window.JEL_SIM = {
    camps: CAMPS,
    periodeBot: 10,
    reglages: { tickMs: TICK, delaiEntree: 1 },
    cartes: CARTES,
    modes: { duel: { equipes: EQUIPES.duel }, equipes: { equipes: EQUIPES.equipes }, deux: { equipes: EQUIPES.deux }, chacun: { equipes: EQUIPES.chacun }, duos: { equipes: EQUIPES.duos }, geant: { equipes: EQUIPES.geant } },
    depart: depart,
    valide: valide,
    ordre: ordre,
    pas: pas,
    bot: function () { return []; },        // les robots jouent dans le pas (geste tiré à la création de l'objet)
    fin: fin,
    // Instantané : l'état est un objet JSON simple (pas de copie de l'état précédent à chaque tick).
    exporter: function (e) { return JSON.parse(JSON.stringify(e)); },
    importer: function (d) { return d; },
    essais: {
      ordres: function (e, camp, alea) { return ordresEssai(e, camp, alea); },
      variete: function (e) { return e.ob.slice(0, 16).map(function (o) { return [o[O_C], o[O_Z], o[O_TY], o[O_TA]]; }); },
    },
    // Pour l'appareil (dessin, prédiction du coup, carrière) : rien de ceci n'est appelé par le moteur.
    outils: {
      TICK: TICK, CAMPS: CAMPS, MODES: MODES, FAMILLE: FAMILLE, CARTES: CARTES, EQUIPES: EQUIPES, NIVEAUX: NIVEAUX, EN_LIGNE: EN_LIGNE, FORCES: FORCES,
      FENETRE: FENETRE, OUVERT: OUVERT, VOL: VOL, ESPECES: ESPECES, CHAPEAUX: CHAPEAUX, RAMES: RAMES,
      F_RENVOI: F_RENVOI, F_FIEVRE: F_FIEVRE, F_CANON: F_CANON, F_VAGUE: F_VAGUE, F_NUIT: F_NUIT,
      FIEVRE_SERIE: FIEVRE_SERIE, FIEVRE_MS: FIEVRE_MS, CANON_FENETRE: CANON_FENETRE, ECART_GESTE: ECART_GESTE, BLOCAGE: BLOCAGE, PASSE: PASSE, FUTUR: FUTUR,
      POINTS: POINTS, PREPARATION: PREPARATION, ENTRACTE: ENTRACTE, FIN_MANCHE: FIN_MANCHE, BATTEMENT_MANCHE: BATTEMENT_MANCHE, VITESSE_MANCHE: VITESSE_MANCHE,
      EQUIPE_FAMILLE: EQUIPE_FAMILLE, VOL_RENVOI: VOL_RENVOI,
      O: { ID: O_ID, C: O_C, Z: O_Z, TY: O_TY, TD: O_TD, TA: O_TA, SRC: O_SRC, ECH: O_ECH, VT: O_VT },
      EV: { COUP: EV_COUP, RATE: EV_RATE, VIDE: EV_VIDE, FIEVRE: EV_FIEVRE, CANON_OUVERT: EV_CANON_OUVERT, CANON_TIR: EV_CANON_TIR, MANCHE: EV_MANCHE, VAGUE: EV_VAGUE, FIN: EV_FIN },
      juger: juger, totaux: totaux, note: note, canonPret: canonPret, membres: membres, forceDe: forceDe,
      partition: partition, cibleRenvoi: cibleRenvoi, mancheType: mancheType, valeur: valeur, tempete: tempete,
    },
  };
})();
