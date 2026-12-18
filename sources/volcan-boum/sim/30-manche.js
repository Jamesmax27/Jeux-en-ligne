
  // --- Départ d'une partie et d'une manche ---------------------------------------
  // État (entiers seulement) :
  //   a hasard, sd graine, n combattants, so niveau solo (0 : match en ligne), mx manches, r manche,
  //   ca carte, s échelle (×1024), eu début de l'éruption (0 : aucune), gb grosses bombes, ma marée,
  //   da dalles, gr cratères de départ, mo robots ralentis ;
  //   ph phase (0 compte à rebours, 1 jeu, 2 classement entre deux manches, 3 fin), tp ticks restants
  //   de la phase, t temps de jeu de la manche, te début de l'effondrement, er effondrement (U),
  //   mt marée (U), h0 la manche a commencé avec un vrai joueur ;
  //   g forme de l'île, f combattants, bs bombes au sol, bv bombes en vol, c cratères, dl dalles,
  //   ni numéro de la prochaine bombe, pa prochaine apparition, pe prochaine bombe du volcan.
  // Combattant : x, y, d direction (64), m déplacement voulu (−1 ou 0 à 15), b bombe portée (0, 1
  //   normale, 2 grosse), cd délai de ramassage, tp tick du ramassage, kx ky kt recul, v debout,
  //   rg rang de la manche (0 : encore debout), rd rang de la manche précédente, p points,
  //   vm manches gagnées, so souffles d'adversaires subis dans la manche, sm dans le match,
  //   ln lancers, lh adversaires touchés, el adversaires tombés après son souffle, lk lt dernier
  //   lanceur qui l'a touché et quand, tc tick de la chute.
  function depart(graine, config) {
    config = config || {};
    var ctl = Array.isArray(config.ctl) ? config.ctl : [];
    var n = Number.isInteger(config.camps) ? config.camps : ctl.length;
    n = borne(n | 0, 2, 8);
    var so = Number.isInteger(config.so) && config.so >= 1 && config.so <= NIVEAUX.length ? config.so : 0;
    var e = {
      a: graine >>> 0, sd: graine >>> 0, n: n, so: so, mx: so ? 1 : C.manches, r: 0,
      ca: 0, s: C.echelle[n], eu: 0, gb: 0, ma: 0, da: 0, gr: 0, mo: 0,
      ph: 0, tp: 0, t: 0, te: C.effondrement, er: 0, mt: 0, h0: 0,
      g: null, f: [], bs: [], bv: [], c: [], dl: [], ni: 1, pa: 0, pe: 0
    };
    var alea = aleaDe(e);
    if (so) {
      var N = NIVEAUX[so - 1];
      e.ca = N.ca; e.eu = N.eu || 0; e.gb = N.gb ? 1 : 0; e.ma = N.ma ? 1 : 0; e.da = N.da ? 1 : 0;
      e.gr = N.gr ? 1 : 0; e.mo = N.mou || 0;
    } else {
      var k = NOMS_CARTES.indexOf(config.carte);
      e.ca = k >= 0 ? k : 0;
      e.eu = C.eruptionDebut; e.gb = 1;
    }
    for (var i = 0; i < n; i++) {
      e.f.push({ x: 0, y: 0, d: 0, m: -1, b: 0, cd: 0, tp: 0, kx: 0, ky: 0, kt: 0, v: 1, rg: 0, rd: 0,
        p: 0, vm: 0, so: 0, sm: 0, ln: 0, lh: 0, el: 0, lk: -1, lt: 0, tc: 0 });
    }
    nouvelleManche(e, alea);
    return e;
  }

  // Intervalles qui suivent le nombre de combattants (une grande île a plus de bombes).
  function nPlus(e) { return e.n > 4 ? e.n : 4; }
  function intervalleApparition(e) { return div(C.apparition * 4, nPlus(e)); }
  function maxAuSol(e) { return div(C.auSol * nPlus(e), 4); }

  function nouvelleManche(e, alea) {
    e.r++; e.ph = 0; e.tp = C.decompte; e.t = 0;
    e.te = C.effondrement; e.er = 0; e.mt = 0; e.h0 = 0;
    e.g = geometrie(e, alea);
    e.c = []; e.bs = []; e.bv = []; e.dl = [];
    e.pa = intervalleApparition(e); e.pe = e.eu;
    var g = e.g, n = e.n, o = alea(64);
    var rr = g.t === 2 ? div(g.ri2 + g.ro2, 2) : div(g.ri + g.ro, 2);
    var departs = [];
    for (var i = 0; i < n; i++) {
      var f = e.f[i], a = (o + div(i * 64, n)) & 63;
      f.x = div(rr * cs(a), 1024); f.y = div(rr * sn(a), 1024); f.d = (a + 32) & 63;
      f.m = -1; f.b = 0; f.cd = 0; f.tp = 0; f.kx = 0; f.ky = 0; f.kt = 0; f.v = 1; f.rg = 0; f.so = 0;
      f.lk = -1; f.lt = 0; f.tc = 0;
      departs.push(f.x, f.y);
      // une bombe à mi-chemin entre ce combattant et le suivant
      var ab = (o + div((2 * i + 1) * 64, 2 * n)) & 63;
      e.bs.push({ i: e.ni++, x: div(rr * cs(ab), 1024), y: div(rr * sn(ab), 1024), g: 0 });
    }
    // Gruyère : des cratères déjà creusés, loin des places de départ
    if (e.gr) {
      for (var k = 0; k < C.gruyere; k++) {
        var p = pointLoin(e, alea, 0, departs, 768 + C.cratereGros);
        if (p) e.c.push(p[0], p[1], C.cratere + alea(C.cratereGros - C.cratere + 1));
      }
      for (var j = e.bs.length - 1; j >= 0; j--) if (!sol(e, e.bs[j].x, e.bs[j].y, 64)) e.bs.splice(j, 1);
    }
    // Dalles fissurées : elles s'effondrent 1,5 s après le premier passage
    if (e.da) {
      for (var q = 0; q < C.dalles.nombre; q++) {
        var d = pointLoin(e, alea, C.dalles.rayon, departs, 640);
        if (d) e.dl.push(d[0], d[1], 0);
      }
    }
  }

  // Point de sol au hasard, à une distance « loin » au moins de chaque point de la liste [x, y, …].
  function pointLoin(e, alea, m, points, loin) {
    for (var n = 0; n < C.essaisPlace; n++) {
      var p = pointAuHasard(e, alea, m);
      if (!p) continue;
      var ok = true;
      for (var i = 0; i < points.length; i += 2) if (dist2(p[0], p[1], points[i], points[i + 1]) < loin * loin) { ok = false; break; }
      if (ok) return p;
    }
    return null;
  }
