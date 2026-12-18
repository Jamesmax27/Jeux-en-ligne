
  // ==========================================================================
  // LA PARTIE : état, ordres des voleurs, actions à durée, butin, alerte, fin de mission.
  //
  // ÉTAT (tout ce qui bouge ; le lieu bâti est hors de l'état)
  //   lieu, niv (contrat 1 à 3), nj (joueurs au départ), t (tick)
  //   vo[camp]  voleurs : x, y, e, a, f (1 accroupi, 2 course, 4 lampe), st (0 actif, 1 caché, 2 attrapé, 3 sorti, 4 place vide),
  //             ab (absent : joueur parti), rg, tn, eq, sac[], pl, po (gros objet porté), ac, ci, pr, du (action, cible, avancée, durée),
  //             ca (cachette), inv, cd[3], vi (visibilité 0-100), br (bruit, m), vu (jauge du garde qui le voit le mieux), ap (butin mis à l'abri), tp (sauts de position)
  //   ga[] gardes, ha[] habitants, ch chien, cm[] caméras (65-pnj.js)
  //   ot[], oe[], os[], ok[]  objets : type, emplacement d'origine, état (0 en place, 1 dans un sac, 2 porté, 3 au sol, 4 déposé, 5 sorti), détail (camp, ou rang dans sol[])
  //   sol[]  objets au sol : [objet, x, y, e]
  //   ct[]  conteneurs (0 fermé, 1 ouvert, 3 forcé), po[] portes (1 ouverte, 2 verrouillée, 4 crochetée, 8 ouverte par un voleur, 16 remarquée), pt[] fermeture prévue,
  //   pi[]  lampes des pièces, sy  systèmes armés (1 alarme de la porte, 2 lasers, 4 caméras, 8 vitrines), cou coupure de courant (ticks),
  //   al (0 calme, 2 alarme), so (soupçon : nombre de gardes qui cherchent), cr (compte à rebours), mf (méfiance), aj (alarme déclenchée un jour), dl (délai de la porte),
  //   cle (1 badge trouvé, 2 code trouvé), kb, kc (conteneurs du badge et du code), gr[] (cordes posées), dep (valeur déposée),
  //   ev[] événements récents [t, genre, a, b, c, d], mq[] marqueurs, bz[] bruits du tick, fi (résultat)
  // ==========================================================================
  var O_BOUGER = 1, O_AGIR = 2, O_ARRETER = 3, O_PORTE = 4, O_LACHER = 5, O_GADGET = 6, O_MARQUER = 7, O_EQUIPER = 8;
  var AC_PRENDRE = 1, AC_FOUILLER = 2, AC_DECOUPER = 3, AC_FORCER = 4, AC_PERCER = 5, AC_CROCHETER = 6, AC_LIBERER = 7, AC_VIDER = 8,
    AC_SORTIR = 9, AC_GRAPPIN = 10, AC_BOITIER = 11, AC_INTER = 12, AC_CACHER = 13, AC_POSER = 14;
  var EV_BRUIT = 1, EV_PORTE = 2, EV_PRIS = 3, EV_SOUPCON = 4, EV_REPERE = 5, EV_ALARME = 6, EV_ATTRAPE = 7, EV_LIBERE = 8, EV_ABOI = 9,
    EV_CONTENEUR = 10, EV_REVEIL = 11, EV_CAMERA = 12, EV_LASER = 13, EV_DEPOT = 14, EV_SORTI = 15, EV_GADGET = 16, EV_LUMIERE = 17,
    EV_COURANT = 18, EV_BIP = 19, EV_LACHE = 20, EV_BOITIER = 21, EV_ANOMALIE = 22, EV_MARQUE = 23, EV_CLE = 24, EV_CRI = 25, EV_CACHE = 26, EV_REFUS = 27;
  var MULT = [0, 1, 1.5, 2.2];

  function lieuDe(etat) { return lieuBati(LIEUX[etat.lieu]); }
  function evenement(etat, genre, a, b, c, d) {
    etat.ev.push([etat.t, genre, a | 0, b | 0, c | 0, d | 0]);
    if (etat.ev.length > 28) etat.ev.shift();
  }
  // Bruit du tick : entendu par les gardes, les habitants et le chien (65-pnj.js).
  function bruit(etat, x, y, e, rayon, genre, camp) {
    etat.bz.push([x, y, e, rayon, genre, camp]);
    evenement(etat, EV_BRUIT, x * 100, y * 100, e, rayon * 10 + genre * 1000);
  }
  function valeurObjet(etat, i) { return Math.round(OBJETS[CLES_OBJETS[etat.ot[i]]][0] * MULT[etat.niv] / 10) * 10; }
  function tailleObjet(etat, i) { return OBJETS[CLES_OBJETS[etat.ot[i]]][1]; }
  function capaciteSac(rg) { return RANGS[borne(rg, 1, 10)][1]; }
  function seuilButin(lieu, niv, nj) { return Math.round(INFOS_LIEUX[LIEUX[lieu]].seuil * MULT[niv] * (1 + 0.6 * (nj - 1)) / 100) * 100; }
  function dansExtraction(N, v) { var X = N.extraction; return v.e === X.e && v.x >= X.x0 && v.x <= X.x1 && v.y >= X.y0 && v.y <= X.y1; }

  // --- Départ -----------------------------------------------------------------
  function depart(graine, config) {
    config = config || {};
    var lieu = LIEUX.indexOf(config.carte);
    if (lieu < 0 || !PLANS[LIEUX[lieu]]) lieu = 0;
    var niv = config.niveau >= 1 && config.niveau <= 3 ? config.niveau | 0 : 1;
    var N = lieuBati(LIEUX[lieu]);
    var ctl = Array.isArray(config.ctl) ? config.ctl : [0];
    var camps = Math.max(2, Math.min(4, config.camps || ctl.length || 4)), nj = 0, c, i;
    for (c = 0; c < camps; c++) if (!ctl[c]) nj++;
    if (nj < 1) nj = 1;
    var etat = {
      a: graine >>> 0, lieu: lieu, niv: niv, nj: nj, t: 0,
      vo: [], ga: [], ha: [], ch: null, cm: [],
      ot: [], oe: [], os: [], ok: [], on: [], sol: [],
      ct: [], po: [], pt: [], pi: [], sy: 0, cou: 0,
      al: 0, so: 0, cr: 0, mf: 0, aj: 0, dl: -1, cv: 0, vide: 0,
      cle: 0, kb: -1, kc: -1, gr: [], dep: 0,
      ev: [], mq: [], bz: [], fi: null,
    };
    var alea = TR.aleaDe(etat);
    for (c = 0; c < camps; c++) {
      var d = N.depart[c];
      etat.vo.push({ x: d[0], y: d[1], e: d[2], a: -DEMI_PI, f: 0, st: ctl[c] ? 4 : 0, ab: ctl[c] ? 1 : 0, rg: 1, tn: c, eq: 0, sac: [], pl: 0, po: -1,
        ac: 0, ci: 0, pr: 0, du: 0, ca: -1, inv: 0, cd: [0, 0, 0], vi: 0, br: 0, vu: 0, ap: 0, tp: 0, tm: 0, v2: 0, px: d[0], py: d[1], su: 0, lu: 0 });
    }
    // portes, conteneurs, lampes
    for (i = 0; i < N.portes.length; i++) { etat.po.push((N.portes[i].ouverte ? 1 : 0) | (N.portes[i].verrou ? 2 : 0)); etat.pt.push(0); }
    for (i = 0; i < N.conts.length; i++) etat.ct.push(0);
    for (i = 0; i < N.pieces.length; i++) etat.pi.push(N.pieces[i].lampe);
    for (i = 0; i < N.grappins.length; i++) etat.gr.push(0);
    etat.sy = (N.portesAlarme.length && N.claviers.length ? 1 : 0) | (N.lasers.length ? 2 : 0) | (N.cameras.length ? 4 : 0) | ((N.roles.boitier_vitrine || []).length ? 8 : 0);

    // butin : l'objet rare, puis des objets tirés au hasard dans les emplacements du lieu
    var info = N.info, table = info.butin, poidsTotal = 0;
    for (i = 0; i < table.length; i++) poidsTotal += table[i][1];
    function poser(cle, emp) { etat.ot.push(NUM_OBJET[cle]); etat.oe.push(emp); etat.os.push(0); etat.ok.push(0); etat.on.push(0); }
    if (N.rare >= 0) poser(info.rare, N.rare);
    var plein = 36 + 9 * (nj - 1) + 3 * niv;
    for (i = 0; i < N.emps.length && etat.ot.length < 100 + 12 * nj; i++) {
      var k = N.emps[i];
      if (i === N.rare || k.acces < 0 || k.g === 'R') continue;
      if (alea(100) >= (k.g === 'C' ? plein - 8 : plein)) continue;
      var cle = null, essai;
      if (k.ob) { cle = k.ob[alea(k.ob.length)]; if (OBJETS[cle][4].indexOf(k.g) < 0 && k.g !== 'T') cle = null; }
      for (essai = 0; essai < 6 && !cle; essai++) {
        var tir = alea(poidsTotal), j = 0;
        while (j < table.length - 1 && tir >= table[j][1]) { tir -= table[j][1]; j++; }
        if (OBJETS[table[j][0]][4].indexOf(k.g) >= 0) cle = table[j][0];
      }
      if (cle) poser(cle, i);
    }
    // badge et code (portes à badge, porte blindée) : cachés dans un des meubles prévus par le plan
    var Kb = [], Kc = [];
    for (i = 0; i < N.conts.length; i++) { var mo = N.meubles[N.conts[i].m].o; if (mo.badge) Kb.push(i); if (mo.code) Kc.push(i); }
    if (Kb.length) etat.kb = Kb[alea(Kb.length)];
    if (Kc.length) etat.kc = Kc[alea(Kc.length)];

    departPnj(N, etat, alea);
    return etat;
  }

  // --- Ordres -----------------------------------------------------------------
  function valide(etat, camp, o) {
    var v = etat.vo[camp];
    if (!v || etat.fi || v.st === 4) return false;
    var t = o[0];
    if (t === O_BOUGER) {
      if (o.length !== 6 || v.st !== 0) return false;
      var N = lieuDe(etat), x = o[1] / 1000, y = o[2] / 1000, e = o[3];
      if (!(e >= 0 && e < N.E) || !(x > 0 && y > 0 && x < N.W && y < N.H)) return false;
      var dt = etat.t - v.tm;
      if (dt > 20) dt = 20; else if (dt < 1) dt = 1;
      var maxi = R.vCourse * 1.2 * TICK * (dt + 1.5) + 0.3, dx = x - v.x, dy = y - v.y;
      if (dx * dx + dy * dy > maxi * maxi) return false;
      return trajetVoleur(N, etat, v.e, v.x, v.y, x, y) === e;
    }
    if (t === O_AGIR) return o.length === 3 && o[1] >= 1 && o[1] <= 14 && o[2] >= 0 && (v.st === 0 || (v.st === 1 && o[1] === AC_CACHER));
    if (t === O_ARRETER) return o.length === 1 && (v.st === 0 || v.st === 1);
    if (t === O_PORTE) return o.length === 2 && v.st === 0 && o[1] >= 0 && o[1] < etat.po.length;
    if (t === O_LACHER) return o.length === 2 && v.st === 0 && v.po >= 0;
    if (t === O_GADGET) return o.length === 5 && v.st === 0 && o[1] >= 1 && o[1] <= 3;
    if (t === O_MARQUER) return o.length === 5 && o[3] >= 0 && o[4] >= 0 && o[4] <= 4;
    if (t === O_EQUIPER) return o.length === 3 && !v.eq && o[1] >= 1 && o[1] <= 10 && o[2] >= 0 && o[2] <= 15;
    return false;
  }

  function ordre(etat, camp, o) {
    var v = etat.vo[camp], N = lieuDe(etat), t = o[0], i;
    if (t === O_BOUGER) {
      var x = o[1] / 1000, y = o[2] / 1000, dtk = etat.t - v.tm;
      if (dtk < 1) dtk = 1;
      v.v2 = ((x - v.x) * (x - v.x) + (y - v.y) * (y - v.y)) / (dtk * dtk);
      v.x = x; v.y = y; v.e = o[3]; v.a = angleNorm(o[4] / 1000); v.f = o[5] & 7; v.tm = etat.t;
      return;
    }
    if (t === O_AGIR) { commencer(etat, N, camp, o[1], o[2]); return; }
    if (t === O_ARRETER) {
      if (v.st === 1) sortirCachette(etat, N, v);
      v.ac = 0; v.pr = 0;
      return;
    }
    if (t === O_PORTE) {
      i = o[1];
      var P = N.portes[i], px = P.cote === 0 ? P.x + 0.5 : P.x, py = P.cote === 0 ? P.y : P.y + 0.5;
      if (P.e !== v.e || dist2(v.x, v.y, px, py) > R.portee * R.portee) return;
      if ((etat.po[i] & 2) && !(etat.po[i] & 1)) { evenement(etat, EV_REFUS, camp, 1, i, 0); return; }
      basculerPorte(etat, N, i, camp);
      if (P.paire >= 0 && ((etat.po[P.paire] ^ etat.po[i]) & 1) && !(etat.po[P.paire] & 2)) basculerPorte(etat, N, P.paire, camp);
      return;
    }
    if (t === O_LACHER) {
      if (o[1]) { v.ac = AC_POSER; v.ci = 0; v.pr = 0; v.du = 30; }
      else lacher(etat, v, camp, true);
      return;
    }
    if (t === O_GADGET) {
      var n = o[1];
      if (n === 1 && v.rg >= RG_BROUILLEUR && !v.cd[0]) {
        i = o[4];
        var C = N.cameras[i];
        if (!C || C.e !== v.e || dist2(v.x, v.y, C.x, C.y) > R.porteeBrouilleur * R.porteeBrouilleur) return;
        etat.cm[i].br = etat.t + R.brouilleur; etat.cm[i].d = 0;
        v.cd[0] = R.rechargeBrouilleur;
        evenement(etat, EV_GADGET, camp, 1, C.x * 100, C.y * 100);
      } else if (n === 2 && v.rg >= RG_LEURRE && !v.cd[1]) {
        var lx = o[2] / 1000, ly = o[3] / 1000;
        if (!(lx > 0 && ly > 0 && lx < N.W && ly < N.H) || dist2(v.x, v.y, lx, ly) > R.porteeLeurre * R.porteeLeurre) return;
        v.cd[1] = R.rechargeLeurre;
        bruit(etat, lx, ly, v.e, R.bLeurre, 5, camp);
        evenement(etat, EV_GADGET, camp, 2, lx * 100, ly * 100);
      } else if (n === 3 && v.rg >= RG_FANTOME && !v.cd[2]) {
        v.inv = R.invisible; v.cd[2] = R.rechargeInvisible;
        evenement(etat, EV_GADGET, camp, 3, v.x * 100, v.y * 100);
      }
      return;
    }
    if (t === O_MARQUER) {
      for (i = etat.mq.length - 1; i >= 0; i--) if (etat.mq[i][0] === camp) etat.mq.splice(i, 1);
      etat.mq.push([camp, o[1], o[2], o[3], o[4], etat.t]);
      if (etat.mq.length > 6) etat.mq.shift();
      evenement(etat, EV_MARQUE, camp, o[1] / 10, o[2] / 10, o[3]);
      return;
    }
    if (t === O_EQUIPER) { v.rg = o[1]; v.tn = o[2]; v.eq = 1; }
  }

  function basculerPorte(etat, N, i, camp) {
    var P = N.portes[i], ouverte = etat.po[i] & 1;
    etat.po[i] = (etat.po[i] ^ 1) | (camp >= 0 ? 8 : 0);
    etat.pt[i] = 0;
    var px = P.cote === 0 ? P.x + 0.5 : P.x, py = P.cote === 0 ? P.y : P.y + 0.5;
    evenement(etat, EV_PORTE, i, ouverte ? 0 : 1, camp, 0);
    if (camp >= 0) {
      var v = etat.vo[camp];
      bruit(etat, px, py, P.e, (v.f & 2) ? R.bPorte * 2 : R.bPorte, 2, camp);
      // porte d'entrée sous alarme : un délai pour la neutraliser au clavier
      if (!ouverte && P.genre === 'alarme' && (etat.sy & 1) && etat.cou <= 0 && etat.dl < 0 && etat.al < 2) { etat.dl = R.delaiPorteAlarme; evenement(etat, EV_BIP, i, 0, 0, 0); }
    }
  }

  // Position (x, y, e) de la cible d'une action, dans POS ; false si la cible n'existe pas.
  var POS = [0, 0, 0];
  function cibleAction(etat, N, v, genre, ci) {
    var k, M, i;
    if (genre === AC_PRENDRE) {
      if (ci >= etat.ot.length) return false;
      if (etat.os[ci] === 0) { k = N.emps[etat.oe[ci]]; POS[0] = k.x; POS[1] = k.y; POS[2] = k.e; return true; }
      if (etat.os[ci] === 3) { for (i = 0; i < etat.sol.length; i++) if (etat.sol[i][0] === ci) { POS[0] = etat.sol[i][1]; POS[1] = etat.sol[i][2]; POS[2] = etat.sol[i][3]; return true; } }
      return false;
    }
    if (genre === AC_FOUILLER || genre === AC_DECOUPER || genre === AC_FORCER || genre === AC_PERCER) {
      if (ci >= N.conts.length) return false;
      M = N.meubles[N.conts[ci].m];
      POS[0] = borne(v.x, M.x0, M.x1); POS[1] = borne(v.y, M.y0, M.y1); POS[2] = M.e;
      return true;
    }
    if (genre === AC_CROCHETER) {
      if (ci >= N.portes.length) return false;
      var P = N.portes[ci];
      POS[0] = P.cote === 0 ? P.x + 0.5 : P.x; POS[1] = P.cote === 0 ? P.y : P.y + 0.5; POS[2] = P.e;
      return true;
    }
    if (genre === AC_LIBERER) {
      var w = etat.vo[ci];
      if (!w || w.st !== 2) return false;
      POS[0] = w.x; POS[1] = w.y; POS[2] = w.e;
      return true;
    }
    if (genre === AC_GRAPPIN) {
      var G = N.grappins[ci];
      if (!G) return false;
      if (v.e === G.e0 && dist2(v.x, v.y, G.x0, G.y0) < dist2(v.x, v.y, G.x1, G.y1) + (v.e === G.e1 ? 0 : 1e6)) { POS[0] = G.x0; POS[1] = G.y0; POS[2] = G.e0; }
      else { POS[0] = G.x1; POS[1] = G.y1; POS[2] = G.e1; }
      return true;
    }
    if (genre === AC_BOITIER || genre === AC_CACHER) {
      M = genre === AC_CACHER ? (N.cachettes[ci] ? N.meubles[N.cachettes[ci].m] : null) : N.meubles[ci];
      if (!M) return false;
      POS[0] = borne(v.x, M.x0, M.x1); POS[1] = borne(v.y, M.y0, M.y1); POS[2] = M.e;
      return true;
    }
    if (genre === AC_INTER) {
      var I = N.inters[ci];
      if (!I) return false;
      POS[0] = I.x; POS[1] = I.y; POS[2] = I.e;
      return true;
    }
    POS[0] = v.x; POS[1] = v.y; POS[2] = v.e;      // vider, sortir, poser : sur place
    return true;
  }
  function aPortee(etat, N, v, genre, ci) {
    if (!cibleAction(etat, N, v, genre, ci)) return false;
    if (POS[2] !== v.e) return false;
    var p = genre === AC_GRAPPIN ? 1.7 : R.portee;
    if (dist2(v.x, v.y, POS[0], POS[1]) > p * p) return false;
    if (genre === AC_CROCHETER || genre === AC_GRAPPIN) return true;
    return sansMur(N, v.e, v.x, v.y, POS[0], POS[1], etat);
  }

  // Début d'une action : durée selon le genre et le rang ; rien ne se passe si elle est impossible.
  function commencer(etat, N, camp, genre, ci) {
    var v = etat.vo[camp], du = 0, C, M, role;
    if (v.st === 1) { if (genre === AC_CACHER) sortirCachette(etat, N, v); return; }
    if (!aPortee(etat, N, v, genre, ci)) return;
    if (genre === AC_PRENDRE) {
      var k = N.emps[etat.oe[ci]];
      if (etat.os[ci] === 0 && k.cont >= 0 && !etat.ct[k.cont]) return;
      var taille = tailleObjet(etat, ci);
      if (taille >= 9) { if (v.po >= 0) return; }
      else if (v.pl + taille > capaciteSac(v.rg)) { evenement(etat, EV_REFUS, camp, 2, ci, 0); return; }
      du = OBJETS[CLES_OBJETS[etat.ot[ci]]][2];
    } else if (genre === AC_FOUILLER) {
      C = N.conts[ci];
      if (C.ge !== 'tiroir' || etat.ct[ci]) return;
      du = R.tFouille;
    } else if (genre === AC_DECOUPER || genre === AC_FORCER) {
      C = N.conts[ci];
      if (C.ge !== 'vitrine' || etat.ct[ci]) return;
      var rare = N.meubles[C.m].T.role === 'rare';
      if (genre === AC_FORCER && rare) return;
      du = genre === AC_FORCER ? R.tVitrineForce : (rare ? R.tVitrineDecoupe * 2 : R.tVitrineDecoupe);
    } else if (genre === AC_PERCER) {
      C = N.conts[ci];
      if (etat.ct[ci]) return;
      if (C.ge === 'coffre') du = v.rg >= RG_COFFRE ? R.tCoffre >> 1 : R.tCoffre;
      else if (C.ge === 'casier') du = v.rg >= RG_CROCHET ? R.tCasier >> 1 : R.tCasier;
      else return;
    } else if (genre === AC_CROCHETER) {
      var P = N.portes[ci];
      if (!(etat.po[ci] & 2) || (etat.po[ci] & 1)) return;
      if (P.genre === 'blindee') {
        if (!(etat.cle & 2)) { evenement(etat, EV_REFUS, camp, 3, ci, 0); return; }
        du = (R.tCoffre * 3) >> 1;
        if (v.rg >= RG_COFFRE) du >>= 1;
      } else if (P.genre === 'badge') du = (etat.cle & 1) ? 10 : (v.rg >= RG_CROCHET ? R.tCrochet : R.tCrochet * 2);
      else du = v.rg >= RG_CROCHET ? R.tCrochet >> 1 : R.tCrochet;
    } else if (genre === AC_LIBERER) {
      if (ci === camp) return;
      du = R.tLiberer;
    } else if (genre === AC_VIDER) {
      if (!dansExtraction(N, v) || (!v.pl && v.po < 0)) return;
      du = R.tVider;
    } else if (genre === AC_SORTIR) {
      if (!dansExtraction(N, v)) return;
      du = R.tSortir;
    } else if (genre === AC_GRAPPIN) {
      if (v.rg < RG_GRAPPIN && !etat.gr[ci]) { evenement(etat, EV_REFUS, camp, 4, ci, 0); return; }
      du = R.tGrappin;
    } else if (genre === AC_BOITIER) {
      role = N.meubles[ci].T.role;
      if (role === 'clavier') { if (!(etat.sy & 1)) return; du = R.tClavier; }
      else if (role === 'boitier_laser') { if (!(etat.sy & 2)) return; du = R.tBoitier; }
      else if (role === 'boitier_camera' || role === 'moniteurs') { if (!(etat.sy & 4)) return; du = R.tBoitier; }
      else if (role === 'boitier_vitrine') { if (!(etat.sy & 8)) return; du = R.tBoitier; }
      else if (role === 'disjoncteur') { if (etat.cou > 0) return; du = R.tDisjoncteur; }
      else return;
    } else if (genre === AC_INTER) du = R.tInterrupteur;
    else if (genre === AC_CACHER) {
      for (var c = 0; c < etat.vo.length; c++) if (etat.vo[c].st === 1 && etat.vo[c].ca === ci) return;
      if (v.po >= 0) return;
      du = R.tCacher;
    } else if (genre === AC_POSER) { if (v.po < 0) return; du = 30; }
    else return;
    v.ac = genre; v.ci = ci; v.pr = 0; v.du = du;
  }

  // Fin d'une action.
  function terminer(etat, N, camp, alea) {
    var v = etat.vo[camp], genre = v.ac, ci = v.ci, i, C, M;
    v.ac = 0; v.pr = 0;
    if (genre === AC_PRENDRE) {
      if (etat.os[ci] !== 0 && etat.os[ci] !== 3) return;
      if (etat.os[ci] === 3) for (i = 0; i < etat.sol.length; i++) if (etat.sol[i][0] === ci) { etat.sol.splice(i, 1); break; }
      var taille = tailleObjet(etat, ci);
      if (taille >= 9) { if (v.po >= 0) return; etat.os[ci] = 2; etat.ok[ci] = camp; v.po = ci; }
      else { if (v.pl + taille > capaciteSac(v.rg)) return; etat.os[ci] = 1; etat.ok[ci] = camp; v.sac.push(ci); v.pl += taille; }
      evenement(etat, EV_PRIS, camp, ci, etat.ot[ci], 0);
    } else if (genre === AC_FOUILLER || genre === AC_DECOUPER || genre === AC_FORCER || genre === AC_PERCER) {
      if (etat.ct[ci]) return;
      C = N.conts[ci]; M = N.meubles[C.m];
      etat.ct[ci] = genre === AC_FORCER ? 3 : 1;
      evenement(etat, EV_CONTENEUR, ci, genre, camp, 0);
      if (genre === AC_FORCER) {
        bruit(etat, M.x, M.y, M.e, R.bVitrine, 3, camp);
        if ((etat.sy & 8) && etat.cou <= 0) alarme(etat, N, 4, M.x, M.y, M.e);
      } else if (genre === AC_PERCER) bruit(etat, M.x, M.y, M.e, R.bCoffre, 4, camp);
      // le badge ou le code, s'il est caché là
      if (ci === etat.kb && !(etat.cle & 1)) { etat.cle |= 1; evenement(etat, EV_CLE, camp, 1, 0, 0); }
      if (ci === etat.kc && !(etat.cle & 2)) { etat.cle |= 2; evenement(etat, EV_CLE, camp, 2, 0, 0); }
    } else if (genre === AC_CROCHETER) {
      etat.po[ci] = (etat.po[ci] & ~2) | 4;
      evenement(etat, EV_PORTE, ci, 2, camp, 0);
      basculerPorte(etat, N, ci, camp);
      var P = N.portes[ci];
      if (P.paire >= 0) { etat.po[P.paire] = (etat.po[P.paire] & ~2) | 4; if (!(etat.po[P.paire] & 1)) basculerPorte(etat, N, P.paire, camp); }
    } else if (genre === AC_LIBERER) {
      var w = etat.vo[ci];
      if (w && w.st === 2) { w.st = 0; w.tp++; evenement(etat, EV_LIBERE, ci, camp, 0, 0); }
    } else if (genre === AC_VIDER) {
      if (!dansExtraction(N, v)) return;
      var total = 0;
      for (i = 0; i < v.sac.length; i++) { etat.os[v.sac[i]] = 4; total += valeurObjet(etat, v.sac[i]); }
      if (v.po >= 0) { etat.os[v.po] = 4; total += valeurObjet(etat, v.po); v.po = -1; }
      v.sac = []; v.pl = 0; v.ap += total; etat.dep += total;
      evenement(etat, EV_DEPOT, camp, total, 0, 0);
    } else if (genre === AC_SORTIR) {
      if (!dansExtraction(N, v)) return;
      var somme = 0;
      for (i = 0; i < v.sac.length; i++) { etat.os[v.sac[i]] = 5; somme += valeurObjet(etat, v.sac[i]); }
      if (v.po >= 0) { etat.os[v.po] = 5; somme += valeurObjet(etat, v.po); v.po = -1; }
      v.sac = []; v.pl = 0; v.ap += somme; etat.dep += somme;
      v.st = 3;
      evenement(etat, EV_SORTI, camp, somme, 0, 0);
    } else if (genre === AC_GRAPPIN) {
      var G = N.grappins[ci];
      if (!G) return;
      etat.gr[ci] = 1;
      if (v.e === G.e0 && dist2(v.x, v.y, G.x0, G.y0) < 4) { v.x = G.x1; v.y = G.y1; v.e = G.e1; }
      else { v.x = G.x0; v.y = G.y0; v.e = G.e0; }
      v.px = v.x; v.py = v.y; v.tp++; v.v2 = 0;
      evenement(etat, EV_GADGET, camp, 4, v.x * 100, v.y * 100);
    } else if (genre === AC_BOITIER) {
      var role = N.meubles[ci].T.role;
      M = N.meubles[ci];
      if (role === 'clavier') { etat.sy &= ~1; etat.dl = -1; }
      else if (role === 'boitier_laser') etat.sy &= ~2;
      else if (role === 'boitier_camera' || role === 'moniteurs') etat.sy &= ~4;
      else if (role === 'boitier_vitrine') etat.sy &= ~8;
      else if (role === 'disjoncteur') { etat.cou = etat.ga.length ? R.coupure : R.coupure * 2; etat.mf += etat.ga.length ? 1 : 0; evenement(etat, EV_COURANT, 0, camp, 0, 0); couper(etat, N); }
      evenement(etat, EV_BOITIER, ci, camp, 0, 0);
    } else if (genre === AC_INTER) {
      var I = N.inters[ci], avant = etat.pi[I.piece];
      etat.pi[I.piece] = avant ? 0 : 2;
      evenement(etat, EV_LUMIERE, I.piece, etat.pi[I.piece], camp, 0);
    } else if (genre === AC_CACHER) {
      for (var c = 0; c < etat.vo.length; c++) if (etat.vo[c].st === 1 && etat.vo[c].ca === ci) return;
      var K = N.cachettes[ci];
      // un garde qui le regardait à ce moment-là sait où il est
      v.su = 0;
      for (i = 0; i < etat.ga.length; i++) if (etat.ga[i].cb === camp && etat.ga[i].dt >= 260 && etat.ga[i].vt === etat.t - 1) v.su = i + 1;
      v.st = 1; v.ca = ci; v.x = K.x; v.y = K.y; v.px = v.x; v.py = v.y; v.tp++; v.v2 = 0;
      evenement(etat, EV_CACHE, camp, ci, 1, 0);
    } else if (genre === AC_POSER) lacher(etat, v, camp, false);
  }

  function sortirCachette(etat, N, v) {
    if (v.st !== 1) return;
    var K = N.cachettes[v.ca], M = N.meubles[K.m];
    var g = M.acces >= 0 ? M.acces : caseLibrePres(N, K.e, K.x, K.y);
    if (g >= 0) { var c = g % N.n, y = (c / N.W) | 0; v.x = c - y * N.W + 0.5; v.y = y + 0.5; }
    v.st = 0; v.ca = -1; v.su = 0; v.px = v.x; v.py = v.y; v.tp++; v.tm = etat.t;
    evenement(etat, EV_CACHE, etat.vo.indexOf(v), 0, 0, 0);
  }

  // Le gros objet porté tombe (bruit) ou est posé (silence).
  function lacher(etat, v, camp, bruyant) {
    if (v.po < 0) return;
    var i = v.po;
    v.po = -1;
    etat.os[i] = 3; etat.ok[i] = 0;
    etat.sol.push([i, v.x, v.y, v.e]);
    evenement(etat, EV_LACHE, camp, i, bruyant ? 1 : 0, 0);
    if (bruyant) bruit(etat, v.x, v.y, v.e, R.bLacher, 6, camp);
  }

  // Alarme générale : compte à rebours avant la police. cause : 1 garde, 2 caméra, 3 laser, 4 vitrine, 5 porte, 6 habitant, 7 méfiance.
  function alarme(etat, N, cause, x, y, e) {
    if (etat.al >= 2) return;
    etat.al = 2; etat.aj = 1;
    etat.cr = R.compteARebours[etat.niv] * 20;
    etat.dl = -1;
    evenement(etat, EV_ALARME, cause, x * 100, y * 100, e);
    alerterGardes(etat, N, x, y, e);
  }

  // --- Un tick ----------------------------------------------------------------
  function pas(etat, alea) {
    if (etat.fi) return;
    var N = lieuDe(etat), c, v, i, presents = 0;
    etat.t++;
    // voleurs : présence, actions, capacités, bruit et visibilité
    for (c = 0; c < etat.vo.length; c++) {
      v = etat.vo[c];
      var absent = etat.ctl && etat.ctl[c] ? 1 : 0;
      if (v.st === 4) { if (!absent) { v.st = 0; v.tm = etat.t; v.tp++; } else continue; }   // une place vide prise en route
      if (absent !== v.ab) { v.ab = absent; if (absent) { v.ac = 0; if (v.po >= 0) lacher(etat, v, c, false); } else { v.tm = etat.t; v.tp++; } }
      if (!v.ab && (v.st === 0 || v.st === 1)) presents++;
      if (v.inv > 0) v.inv--;
      if (v.cd[0] > 0) v.cd[0]--;
      if (v.cd[1] > 0) v.cd[1]--;
      if (v.cd[2] > 0) v.cd[2]--;
      v.vu = 0;
      if (v.st !== 0 || v.ab) { v.br = 0; v.vi = 0; v.ac = 0; v.px = v.x; v.py = v.y; continue; }
      if (etat.t - v.tm > 3) v.v2 = 0;
      if (v.ac) {
        if (!aPortee(etat, N, v, v.ac, v.ci)) { v.ac = 0; v.pr = 0; }
        else if (++v.pr >= v.du) terminer(etat, N, c, alea);
        else if (v.ac === AC_PERCER && v.pr % 40 === 0) bruit(etat, v.x, v.y, v.e, R.bCoffre, 4, c);
        else if (v.ac === AC_CROCHETER && v.pr % 40 === 20) bruit(etat, v.x, v.y, v.e, R.bCrochet, 4, c);
      }
      if (v.st !== 0) { v.br = 0; v.vi = 0; continue; }
      // allure réelle (d'après le déplacement), bruit des pas
      var cx = Math.floor(v.x), cy = Math.floor(v.y), g = gDe(N, v.e, cx, cy);
      var lim1 = R.vAccroupi * TICK * 1.35, lim2 = R.vMarche * TICK * 1.25, allure;
      if (v.v2 < 0.0001) allure = 0; else if (v.v2 <= lim1 * lim1) allure = (v.f & 1) ? 1 : 2; else if (v.v2 <= lim2 * lim2) allure = 2; else allure = 3;
      v.lu = allure;
      var fs = N.bs[g] / 10;
      v.br = allure === 3 ? (v.rg >= RG_RODEUR ? R.bCourseRodeur : R.bCourse) * fs : allure === 2 ? R.bMarche * fs : 0;
      if (v.po >= 0 && allure >= 2) v.br += 1.5;
      // visibilité : lumière de la case, posture, mouvement
      var L = lumiereCase(N, etat, g);
      if (v.f & 4) L = Math.max(L, 70);
      var pm = ((v.f & 1) ? 0.55 : 1) * (allure === 0 ? 0.6 : allure === 1 ? 0.8 : allure === 2 ? 1 : 1.4);
      v.vi = v.inv > 0 ? 0 : borne(Math.round(L * pm), 0, 100);
    }
    // portes : fermeture de celles qu'un garde a ouvertes ; délai de la porte d'entrée ; courant
    for (i = 0; i < etat.pt.length; i++) if (etat.pt[i] && etat.t >= etat.pt[i]) { etat.pt[i] = 0; if (etat.po[i] & 1) { etat.po[i] &= ~1; evenement(etat, EV_PORTE, i, 0, -1, 0); } }
    if (etat.dl >= 0) {
      if (!(etat.sy & 1) || etat.cou > 0) etat.dl = -1;
      else if (--etat.dl <= 0) { etat.dl = -1; var Pa = N.portes[N.portesAlarme[0]]; alarme(etat, N, 5, Pa.x + 0.5, Pa.y + 0.5, Pa.e); }
    }
    if (etat.cou > 0 && --etat.cou === 0) evenement(etat, EV_COURANT, 1, -1, 0, 0);
    for (i = etat.mq.length - 1; i >= 0; i--) if (etat.t - etat.mq[i][5] > 300) etat.mq.splice(i, 1);

    pasPnj(N, etat, alea);
    etat.bz = [];

    // alerte
    if (etat.al < 2 && etat.mf >= R.mefianceAlarme && etat.ga.length) alarme(etat, N, 7, N.depart[0][0], N.depart[0][1], N.depart[0][2]);
    if (etat.al === 2 && etat.cr > 0 && --etat.cr === 0) {
      // la police arrive : ceux qui sont encore dedans sont pris
      for (c = 0; c < etat.vo.length; c++) { v = etat.vo[c]; if (v.st === 0 || v.st === 1) { if (v.po >= 0) lacher(etat, v, c, false); v.st = 2; v.ac = 0; evenement(etat, EV_ATTRAPE, c, -1, 0, 0); } }
    }
    for (c = 0; c < etat.vo.length; c++) { v = etat.vo[c]; v.px = v.x; v.py = v.y; }

    // fin de mission
    var actifs = 0, sortis = 0, pris = 0, la = 0;
    for (c = 0; c < etat.vo.length; c++) {
      v = etat.vo[c];
      if (v.st === 4) continue;
      if (v.st === 3) sortis++;
      else if (v.st === 2) pris++;
      else if (!v.ab) actifs++;
      if (!v.ab) la++;
    }
    if (!la) { if (++etat.vide >= R.abandon) finir(etat, N, sortis > 0, 'abandon'); return; }
    etat.vide = 0;
    if (etat.nj === 1 && pris && !sortis) { finir(etat, N, false, etat.cr === 0 && etat.al === 2 ? 'police' : 'attrape'); return; }
    if (!actifs) finir(etat, N, sortis > 0, sortis > 0 ? 'sortie' : (etat.al === 2 && etat.cr === 0 ? 'police' : 'attrape'));
  }

  function finir(etat, N, reussi, raison) {
    var total = 0, rare = false, objets = 0, i, c, scores = [], equipes = [], apports = [];
    if (reussi) for (i = 0; i < etat.ot.length; i++) if (etat.os[i] === 4 || etat.os[i] === 5) { total += valeurObjet(etat, i); objets++; if (etat.oe[i] === N.rare && i === 0) rare = true; }
    var part = Math.floor(total / etat.nj);
    for (c = 0; c < etat.vo.length; c++) { scores.push(etat.vo[c].st === 4 ? 0 : part); equipes.push(0); apports.push(etat.vo[c].ap); }
    var seuil = seuilButin(etat.lieu, etat.niv, etat.nj);
    var etoiles = reussi ? ((total >= seuil ? 1 : 0) | (etat.aj ? 0 : 2) | (rare ? 4 : 0)) : 0;
    etat.fi = { gagnant: -1, scores: scores, equipes: equipes, raison: raison, reussi: reussi ? 1 : 0, butin: total, part: part, seuil: seuil,
      etoiles: etoiles, rare: rare ? 1 : 0, alarme: etat.aj, objets: objets, duree: etat.t, apports: apports, joueurs: etat.nj, lieu: etat.lieu, niv: etat.niv };
  }

  function fin(etat) { return etat.fi; }
