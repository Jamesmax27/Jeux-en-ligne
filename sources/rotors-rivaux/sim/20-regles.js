
  // ==========================================================================
  // RÈGLES : départ, ordres, un tick, fin de manche, fin de partie.
  //
  // ÉTAT (tout entier) :
  //   a  hasard (moteur)          k, ctl  tenus par le moteur
  //   n  nombre d'hélicos         mi  numéro de mission (0 : partie à plusieurs)
  //   ph phase (PH_*)             t   ticks restants de la phase
  //   m  manche (0…)              M   nombre de manches        ar  arène de chaque manche
  //   tk tick propre (événements) dz  dangers spontanés (0 : seulement ceux qu'on déclenche)
  //   h  hélicos : x, y, vx, vy (1/16 px), d direction voulue (0 : manette lâchée, 1 à 64), f force (0 à 4),
  //      ti tir tenu, fa nez (1 droite, −1 gauche), pv, pvm, mt (ticks avant de réapparaître ; 0 : en vol),
  //      inv bouclier de réapparition, ch chauffe, sc surchauffe, cd recharge, rc repos après un choc,
  //      rq recharge des roquettes, bo bonus en réserve (B_ROQUETTE, B_MINE), bn charges, tt tir triple,
  //      sh bouclier (points), st sa durée, tu turbo, da dernier tireur, dt son tick, ki / mo / dg abattus,
  //      chutes et dégâts de la manche, K / Mo / Dg de la partie, P points, roc chocs contre la roche,
  //      eq équipe, ta 1 pour un chef, ok 0 quand il ne revient plus, vi vies (−1 : sans limite), b robot
  //   p  projectiles {i (numéro), x, y, vx, vy, v (vie), c (camp), t (P_*)}   id  dernier numéro donné
  //   mn mines {x, y, c, a (armement), v (vie)}          cx caisses {s (emplacement), b (bonus)}   cxt délai
  //   z  dangers                  ob  objectif de mission     ev  événements [tk, type, a, b, c]
  //   rm gagnant de chaque manche (−1 : égalité)          ok  issue d'une mission (0 en cours, 1 réussie, −1 ratée)
  //   et étoiles d'une mission    tf  ticks joués dans la manche
  // ==========================================================================

  var TILT = 6;                      // le tir suit la manette jusqu'à 6 directions (34°) de l'horizontale
  var R_CHEF = 22;
  function contourDe(r) {
    var l = [];
    for (var q = 0; q < 8; q++) l.push([Math.trunc(TR.cosinus(q * 8) * r / 1024), Math.trunc(TR.sinus(q * 8) * r / 1024)]);
    return l;
  }
  var CONTOUR = contourDe(R_ROCHE), CONTOUR_CHEF = contourDe(R_CHEF);

  function evt(e, type, a, b, c) { e.ev.push([e.tk, type, a | 0, b | 0, c | 0]); }

  function nouvelHelico(eq, chef) {
    return { x: 0, y: 0, vx: 0, vy: 0, d: 0, f: 0, ti: 0, fa: 1, pv: chef ? PV_CHEF : PV, pvm: chef ? PV_CHEF : PV,
      mt: 0, inv: 0, ch: 0, sc: 0, cd: 0, rc: 0, rq: 0, bo: 0, bn: 0, tt: 0, sh: 0, st: 0, tu: 0, da: -1, dt: 0,
      ki: 0, mo: 0, dg: 0, K: 0, Mo: 0, Dg: 0, P: 0, roc: 0, eq: eq, ta: chef ? 1 : 0, ok: 1, vi: -1, b: null };
  }

  function missionDe(cfg) {
    var i = cfg && cfg.mission;
    return Number.isInteger(i) && i >= 1 && i <= MISSIONS.length ? MISSIONS[i - 1] : null;
  }

  function depart(graine, config) {
    var cfg = config || {}, mi = missionDe(cfg), n, i;
    if (mi) n = 1 + mi.rob.length;
    else n = borne((Number.isInteger(cfg.camps) ? cfg.camps : 0) || (Array.isArray(cfg.ctl) ? cfg.ctl.length : 0) || CAMPS, 2, CAMPS);
    var e = { a: graine >>> 0, n: n, mi: mi ? cfg.mission : 0, ph: PH_INTRO, t: T_INTRO, m: 0, M: mi ? 1 : MANCHES, ar: [],
      tk: 0, dz: mi ? mi.dz : 1, h: [], p: [], mn: [], cx: [], cxt: CAISSE_PREMIERE, z: null, ob: null, ev: [], rm: [], ok: 0, et: 0, tf: 0, id: 0 };
    var alea = TR.aleaDe(e);
    // Arènes des manches : celle choisie (ou tirée), puis une de chacun des deux autres environnements.
    if (mi) e.ar.push(mi.ar);
    else {
      var a0 = CARTES.indexOf(cfg.carte);
      if (a0 < 0) a0 = alea(NB_ARENES);
      e.ar.push(a0);
      var autres = [];
      for (var env = 0; env < 3; env++) if (env !== ARENES[a0].env) autres.push(env);
      if (alea(2)) autres.reverse();
      for (i = 0; i < autres.length && e.ar.length < e.M; i++) {
        var choix = [];
        for (var j = 0; j < NB_ARENES; j++) if (ARENES[j].env === autres[i]) choix.push(j);
        e.ar.push(choix[alea(choix.length)]);
      }
    }
    var mode = !mi && SIM.modes && SIM.modes[cfg.mode] ? SIM.modes[cfg.mode] : null;
    for (i = 0; i < n; i++) {
      var eq = i;
      if (mode && Number.isInteger(mode.equipes[i])) eq = mode.equipes[i];
      if (mi && mi.eq === 'contre') eq = i ? 1 : 0;
      e.h.push(nouvelHelico(eq, !!(mi && mi.chef && i === 1)));
    }
    if (mi && mi.vies) e.h[0].vi = mi.vies;
    if (mi && mi.chef) { e.h[1].bo = B_ROQUETTE; e.h[1].bn = 9999; }
    placerManche(e, alea);
    return e;
  }

  // Place les hélicos et remet l'arène à neuf pour la manche e.m.
  function placerManche(e, alea) {
    var A = arene(e.ar[e.m]), mi = e.mi ? MISSIONS[e.mi - 1] : null, i;
    e.ph = PH_INTRO; e.t = T_INTRO; e.tf = 0;
    e.p = []; e.mn = []; e.cx = []; e.cxt = CAISSE_PREMIERE;
    for (i = 0; i < e.n; i++) {
      var h = e.h[i], s = A.departs[i % A.departs.length];
      if (!h.ok && !h.ta) h.ok = 1;
      h.x = s[0] * F; h.y = s[1] * F; h.vx = 0; h.vy = 0; h.fa = s[0] * 2 < A.W ? 1 : -1;
      h.pv = h.pvm; h.mt = 0; h.inv = 0; h.ch = 0; h.sc = 0; h.cd = 0; h.rc = 0; h.rq = 0; h.tt = 0; h.sh = 0; h.st = 0; h.tu = 0;
      if (!h.ta) { h.bo = 0; h.bn = 0; }
      h.da = -1; h.dt = 0; h.ki = 0; h.mo = 0; h.dg = 0; h.b = null;
    }
    // Dangers
    var z = { st: [], el: { ph: 0, t: ECLAIR_DELAI + alea(ECLAIR_ALEA), x: 0, y0: 0, y1: 0 }, ra: { ph: 0, t: RAFALE_DELAI + alea(RAFALE_ALEA), s: 1 }, ge: [] };
    for (i = 0; i < A.stal.length; i++) z.st.push({ e: 0, y: (A.stal[i][1] + 40) * F, vy: 0, pv: STAL_PV, t: 0, c: -1 });
    for (i = 0; i < A.events.length; i++) z.ge.push({ ph: 0, t: GEYSER_DELAI + alea(GEYSER_ALEA), m: 0 });
    e.z = z;
    // Objectif d'une mission
    e.ob = null;
    if (mi && mi.ob === OB_ANNEAUX) {
      var l = [], px = A.departs[0][0], py = A.departs[0][1];
      for (i = 0; i < mi.n; i++) { var r = pointLibre(A, alea, px, py, 260, 720); l.push(r); px = r[0]; py = r[1]; }
      e.ob = { t: OB_ANNEAUX, l: l, i: 0, n: 0 };
    } else if (mi && mi.ob === OB_BALLONS) {
      e.ob = { t: OB_BALLONS, l: [], i: 0, n: 0 };
      for (i = 0; i < BALLONS_MAX; i++) e.ob.l.push(pointLibre(A, alea, A.departs[0][0], A.departs[0][1], 200, 99999));
    } else if (mi) e.ob = { t: mi.ob, l: [], i: 0, n: 0 };
  }

  // Un point libre (centre d'une case de navigation entourée d'air, joignable) à une distance de dmin à dmax
  // de (px, py) ; à défaut, le plus proche de cette fourchette.
  function pointLibre(A, alea, px, py, dmin, dmax) {
    var L = A.libres, best = null, be = -1;
    for (var essai = 0; essai < 24; essai++) {
      var c = centreNav(A, L[alea(L.length)]), d = TR.racineEntiere(dist2(px, py, c[0], c[1]));
      var ecart = d < dmin ? dmin - d : d > dmax ? d - dmax : 0;
      if (!ecart) return c;
      if (best === null || ecart < be) { best = c; be = ecart; }
    }
    return best;
  }

  // --- Ordres ---------------------------------------------------------------------------------------
  function valide(e, c, o) {
    if (!(c >= 0 && c < e.n)) return false;
    if (o[0] === O_PILOTER) return o[1] >= 0 && o[1] <= 64 && o[2] >= 0 && o[2] <= 4;
    if (o[0] === O_TIRER) return o[1] === 0 || o[1] === 1;
    if (o[0] === O_BONUS) return true;
    return false;
  }

  function ordre(e, c, o) {
    var h = e.h[c];
    if (o[0] === O_PILOTER) { h.d = o[1]; h.f = o[1] ? o[2] : 0; }
    else if (o[0] === O_TIRER) h.ti = o[1];
    else if (o[0] === O_BONUS && e.ph === PH_JEU) utiliserBonus(e, c);
  }

  // Direction du tir (0 à 63) : horizontale du côté du nez, inclinée vers la manette (TILT au plus).
  function angleTir(h) {
    var base = h.fa > 0 ? 0 : 32;
    if (!h.d) return base;
    var ec = ((h.d - 1 - base + 96) % 64) - 32;
    return (base + borne(ec, -TILT, TILT) + 64) % 64;
  }

  function lancer(e, c, a, v, vie, type) {
    var h = e.h[c], co = TR.cosinus(a), si = TR.sinus(a), r = h.ta ? 28 : 18;
    e.p.push({ i: ++e.id, x: h.x + Math.trunc(co * r * F / 1024), y: h.y + Math.trunc(si * r * F / 1024),
      vx: Math.trunc(co * v / 1024) + Math.trunc(h.vx / 2), vy: Math.trunc(si * v / 1024) + Math.trunc(h.vy / 2), v: vie, c: c, t: type });
  }

  function tirer(e, c) {
    var h = e.h[c], a = angleTir(h);
    lancer(e, c, a, V_BALLE, VIE_BALLE, P_BALLE);
    if (h.tt) { lancer(e, c, (a + 61) % 64, V_BALLE, VIE_BALLE, P_BALLE); lancer(e, c, (a + 3) % 64, V_BALLE, VIE_BALLE, P_BALLE); }
    h.cd = CADENCE; h.inv = 0;
    h.ch += h.ta ? CHAUFFE_TIR >> 1 : CHAUFFE_TIR;
    if (h.ch >= CHAUFFE_MAX) { h.sc = SURCHAUFFE; evt(e, EV_SURCHAUFFE, c, 0, 0); }
  }

  function utiliserBonus(e, c) {
    var h = e.h[c];
    if (!h.ok || h.mt || !h.bn) return;
    if (h.bo === B_ROQUETTE) {
      if (h.rq) return;
      lancer(e, c, angleTir(h), V_ROQUETTE, VIE_ROQUETTE, P_ROQUETTE);
      h.rq = h.ta ? 50 : 10; h.inv = 0;
      evt(e, EV_TIR, c, 1, 0);
    } else if (h.bo === B_MINE) {
      var siennes = 0, plus = -1;
      for (var i = 0; i < e.mn.length; i++) if (e.mn[i].c === c) { siennes++; if (plus < 0) plus = i; }
      if (siennes >= MINES_MAX) e.mn.splice(plus, 1);
      e.mn.push({ x: h.x, y: h.y + 6 * F, c: c, a: ARME_MINE, v: VIE_MINE });
      evt(e, EV_MINE_POSEE, c, Math.floor(h.x / F), Math.floor(h.y / F));
    } else return;
    if (--h.bn <= 0) { h.bn = 0; h.bo = 0; }
  }

  // --- Dégâts ---------------------------------------------------------------------------------------
  function ennemis(e, a, b) { return a !== b && e.h[a].eq !== e.h[b].eq; }
  function enVol(h) { return h.ok && !h.mt; }

  function blesser(e, c, deg, src, cause) {
    var h = e.h[c];
    if (!enVol(h) || e.ph !== PH_JEU) return;
    if (h.inv) { evt(e, EV_BOUCLIER, c, src, 0); return; }
    if (h.sh) {
      var pris = deg < h.sh ? deg : h.sh;
      h.sh -= pris; deg -= pris;
      if (!h.sh) h.st = 0;
      evt(e, EV_BOUCLIER, c, src, pris);
      if (!deg) return;
    }
    h.pv -= deg;
    if (src >= 0 && src !== c) { e.h[src].dg += deg; e.h[src].Dg += deg; h.da = src; h.dt = e.tk; }
    evt(e, EV_TOUCHE, c, src, deg);
    if (h.pv <= 0) abattre(e, c, src, cause);
  }

  function abattre(e, c, src, cause) {
    var h = e.h[c];
    if (src < 0 && h.da >= 0 && e.tk - h.dt <= CREDIT) src = h.da;
    if (src === c) src = -1;
    h.pv = 0; h.mt = MORT; h.mo++; h.Mo++;
    h.vx = 0; h.vy = 0; h.tt = 0; h.sh = 0; h.st = 0; h.tu = 0; h.da = -1; h.ch = 0; h.sc = 0;
    if (!h.ta) { h.bo = 0; h.bn = 0; }
    if (src >= 0 && ennemis(e, src, c)) { var t = e.h[src]; t.ki++; t.K++; t.P++; }
    evt(e, EV_ABATTU, c, src, cause);
    if (h.ta) { h.ok = 0; h.mt = 0; }
    if (h.vi > 0 && h.mo >= h.vi) { h.ok = 0; h.mt = 0; }
  }

  function exploser(e, x, y, r, deg, src, cause) {
    var px = Math.floor(x / F), py = Math.floor(y / F), r2 = r * r, i;
    evt(e, EV_EXPLOSION, px, py, r);
    for (i = 0; i < e.n; i++) {
      var h = e.h[i];
      if (!enVol(h) || (src >= 0 && !ennemis(e, src, i))) continue;
      if (dist2(px, py, Math.floor(h.x / F), Math.floor(h.y / F)) < r2) blesser(e, i, deg, src, cause);
    }
    var A = arene(e.ar[e.m]);
    for (i = 0; i < e.z.st.length; i++) {
      var s = e.z.st[i];
      if (s.e === 0 && dist2(px, py, A.stal[i][0], A.stal[i][1] + 20) < r2) decrocher(e, i, src);
    }
    if (src === 0 && e.ob && e.ob.t === OB_BALLONS) {
      for (i = 0; i < e.ob.l.length; i++) if (dist2(px, py, e.ob.l[i][0], e.ob.l[i][1]) < r2) eclaterBallon(e, i);
    }
  }

  // --- Un tick ----------------------------------------------------------------------------------------
  function pas(e, alea) {
    e.tk++;
    while (e.ev.length && e.ev[0][0] < e.tk - 40) e.ev.shift();
    if (e.ph === PH_FIN) return;
    if (e.ph === PH_INTRO) {
      if (--e.t <= 0) { e.ph = PH_JEU; e.t = dureeManche(e); evt(e, EV_GO, e.m, 0, 0); }
      return;
    }
    if (e.ph === PH_ENTRE) {
      if (--e.t <= 0) { e.m++; placerManche(e, alea); evt(e, EV_MANCHE, e.m, 0, 0); }
      return;
    }
    var A = arene(e.ar[e.m]), c;
    for (c = 0; c < e.n; c++) avancerHelico(e, A, c);
    avancerProjectiles(e, A);
    avancerMines(e);
    if (!e.mi || MISSIONS[e.mi - 1].cx) avancerCaisses(e, A, alea);
    avancerDangers(e, A, alea);
    if (e.ob) avancerMission(e, A, alea);
    e.t--; e.tf++;
    if (e.mi) verifierMission(e);
    else if (e.t <= 0) terminerManche(e);
  }

  function dureeManche(e) { return e.mi ? MISSIONS[e.mi - 1].du * SEC : T_MANCHE; }

  function contact(A, x, y, chef) {
    var px = Math.floor(x / F), py = Math.floor(y / F), l = chef ? CONTOUR_CHEF : CONTOUR;
    for (var i = 0; i < 8; i++) if (roche(A, px + l[i][0], py + l[i][1])) return true;
    return false;
  }

  function avancerHelico(e, A, c) {
    var h = e.h[c];
    if (!h.ok) return;
    if (h.mt) { if (--h.mt === 0) reapparaitre(e, A, c); return; }
    if (h.inv) h.inv--;
    if (h.cd) h.cd--;
    if (h.rc) h.rc--;
    if (h.rq) h.rq--;
    if (h.tt) h.tt--;
    if (h.tu) h.tu--;
    if (h.sc) h.sc--;
    if (h.st && --h.st === 0) h.sh = 0;
    h.ch = h.ch > 2 ? h.ch - 2 : 0;
    // Poussée, gravité, vent, courants chauds
    var acc = h.ta ? 18 : h.tu ? ACC * 3 >> 1 : ACC, vmax = h.ta ? 9 * F : h.tu ? VMAX * 3 >> 1 : VMAX, z = e.z, i;
    if (h.f && h.d) {
      h.vx += Math.trunc(TR.cosinus(h.d - 1) * acc * h.f / 4096);
      h.vy += Math.trunc(TR.sinus(h.d - 1) * acc * h.f / 4096);
    } else h.vy += GRAVITE;
    var px = Math.floor(h.x / F), py = Math.floor(h.y / F);
    if (z.ra.ph === 2) h.vx += z.ra.s * RAFALE_FORCE;
    for (i = 0; i < A.courants.length; i++) if (px >= A.courants[i][0] && px < A.courants[i][1]) h.vy -= COURANT;
    for (i = 0; i < z.ge.length; i++) if (z.ge[i].ph === 2 && abs(px - A.events[i][0]) < GEYSER_LARGE && py < A.events[i][1] && py > A.events[i][1] - GEYSER_HAUT) h.vy -= 22;
    h.vx = borne(Math.trunc(h.vx * 7 / 8), -vmax, vmax);
    h.vy = borne(Math.trunc(h.vy * 7 / 8), -vmax, vmax);
    // Déplacement par petits pas, chaque axe à part : rebond sur la roche.
    var vx = h.vx, vy = h.vy, n = 1 + Math.trunc((abs(vx) > abs(vy) ? abs(vx) : abs(vy)) / (6 * F)), bx = 0, by = 0;
    for (i = 0; i < n; i++) {
      var dx = Math.trunc(vx * (i + 1) / n) - Math.trunc(vx * i / n), dy = Math.trunc(vy * (i + 1) / n) - Math.trunc(vy * i / n);
      if (!bx && dx) { if (contact(A, h.x + dx, h.y, h.ta)) bx = 1; else h.x += dx; }
      if (!by && dy) { if (contact(A, h.x, h.y + dy, h.ta)) by = 1; else h.y += dy; }
    }
    if (bx) h.vx = -Math.trunc(vx / 2);
    if (by) h.vy = -Math.trunc(vy / 2);
    if (bx || by) {
      var choc = bx && by ? (abs(vx) > abs(vy) ? abs(vx) : abs(vy)) : bx ? abs(vx) : abs(vy);
      if (choc >= CHOC_MIN && !h.rc) {
        h.rc = ROCHE_REPOS; h.roc++;
        evt(e, EV_ROCHE, c, Math.floor(h.x / F), Math.floor(h.y / F));
        blesser(e, c, DEG_ROCHE, -1, C_ROCHE);
        if (!enVol(h)) return;
      }
    }
    if (h.d) { var co = TR.cosinus(h.d - 1); if (co >= 300) h.fa = 1; else if (co <= -300) h.fa = -1; }
    if (h.ti && !h.cd && !h.sc) tirer(e, c);
  }

  // Réapparition au départ le plus éloigné des adversaires en vol.
  function reapparaitre(e, A, c) {
    var h = e.h[c], best = 0, bd = -1;
    for (var i = 0; i < A.departs.length; i++) {
      var s = A.departs[i], md = 100000000;
      for (var o = 0; o < e.n; o++) {
        var g = e.h[o];
        if (o === c || !enVol(g) || !ennemis(e, o, c)) continue;
        var d = dist2(s[0], s[1], Math.floor(g.x / F), Math.floor(g.y / F));
        if (d < md) md = d;
      }
      if (md > bd) { bd = md; best = i; }
    }
    var p = A.departs[best];
    h.x = p[0] * F; h.y = p[1] * F; h.vx = 0; h.vy = 0; h.fa = p[0] * 2 < A.W ? 1 : -1;
    h.pv = h.pvm; h.inv = INVULNERABLE; h.cd = 0; h.rc = 0; h.rq = 0;
    evt(e, EV_REAPPARITION, c, 0, 0);
  }

  function avancerProjectiles(e, A) {
    var garde = [], z = e.z;
    for (var k = 0; k < e.p.length; k++) {
      var p = e.p[k], n = 1 + Math.trunc((abs(p.vx) > abs(p.vy) ? abs(p.vx) : abs(p.vy)) / (8 * F)), fin = 0, i, j;
      var r = p.t === P_ROQUETTE ? 4 : 0;
      for (i = 0; i < n && !fin; i++) {
        p.x += Math.trunc(p.vx * (i + 1) / n) - Math.trunc(p.vx * i / n);
        p.y += Math.trunc(p.vy * (i + 1) / n) - Math.trunc(p.vy * i / n);
        var px = Math.floor(p.x / F), py = Math.floor(p.y / F);
        if (roche(A, px, py)) { fin = 1; break; }
        for (j = 0; j < e.n && !fin; j++) {
          var h = e.h[j];
          if (!enVol(h) || !ennemis(e, p.c, j)) continue;
          var rt = (h.ta ? R_TOUCHE_CHEF : R_TOUCHE) + r;
          if (dist2(px, py, Math.floor(h.x / F), Math.floor(h.y / F)) < rt * rt) {
            fin = 1;
            if (p.t === P_BALLE) blesser(e, j, DEG_BALLE, p.c, C_TIR);
            else blesser(e, j, DEG_ROQUETTE, p.c, C_ROQUETTE);
          }
        }
        for (j = 0; j < z.st.length && !fin; j++) {
          var s = z.st[j], sx = A.stal[j][0], sy = A.stal[j][1];
          if (s.e === 0 && abs(px - sx) < 11 && py >= sy && py <= sy + 44) {
            fin = 1;
            if (--s.pv <= 0) decrocher(e, j, p.c);
          }
        }
        for (j = 0; j < e.mn.length && !fin; j++) {
          var m = e.mn[j];
          if (ennemis(e, p.c, m.c) && dist2(px, py, Math.floor(m.x / F), Math.floor(m.y / F)) < 196) { fin = 1; e.mn.splice(j, 1); exploser(e, m.x, m.y, R_MINE, DEG_MINE, m.c, C_MINE); }
        }
        if (!fin && p.c === 0 && e.ob && e.ob.t === OB_BALLONS) {
          for (j = 0; j < e.ob.l.length && !fin; j++) {
            var bl = e.ob.l[j];
            if (dist2(px, py, bl[0], bl[1]) < (R_BALLON + 4) * (R_BALLON + 4)) { fin = 1; eclaterBallon(e, j); }
          }
        }
      }
      if (!fin && --p.v > 0) { garde.push(p); continue; }
      if (p.t === P_ROQUETTE) exploser(e, p.x, p.y, R_SOUFFLE, DEG_SOUFFLE, p.c, C_ROQUETTE);
    }
    e.p = garde;
  }

  function avancerMines(e) {
    var garde = [];
    for (var k = 0; k < e.mn.length; k++) {
      var m = e.mn[k], boum = 0;
      if (m.a) m.a--;
      else {
        for (var j = 0; j < e.n; j++) {
          var h = e.h[j];
          if (enVol(h) && !h.inv && ennemis(e, m.c, j) && dist2(Math.floor(m.x / F), Math.floor(m.y / F), Math.floor(h.x / F), Math.floor(h.y / F)) < R_DECLENCHE * R_DECLENCHE) { boum = 1; break; }
        }
      }
      if (boum || --m.v <= 0) { exploser(e, m.x, m.y, R_MINE, boum ? DEG_MINE : 0, m.c, C_MINE); continue; }
      garde.push(m);
    }
    e.mn = garde;
  }

  function tirerBonus(alea) {
    var r = alea(100);
    for (var b = 1; b <= NB_BONUS; b++) { if (r < POIDS_BONUS[b]) return b; r -= POIDS_BONUS[b]; }
    return B_TRIPLE;
  }

  function avancerCaisses(e, A, alea) {
    var i, j;
    if (e.cx.length < CAISSES_MAX && --e.cxt <= 0) {
      var libres = [];
      for (i = 0; i < A.caisses.length; i++) {
        var pris = 0;
        for (j = 0; j < e.cx.length; j++) if (e.cx[j].s === i) pris = 1;
        if (!pris) libres.push(i);
      }
      if (libres.length) {
        var s = libres[alea(libres.length)], b = tirerBonus(alea);
        e.cx.push({ s: s, b: b });
        evt(e, EV_CAISSE, s, b, 0);
      }
      e.cxt = CAISSE_DELAI;
    }
    for (i = 0; i < e.cx.length; i++) {
      var p = A.caisses[e.cx[i].s];
      for (j = 0; j < e.n; j++) {
        var h = e.h[j];
        if (!enVol(h) || h.ta || dist2(p[0], p[1], Math.floor(h.x / F), Math.floor(h.y / F)) >= R_CAISSE * R_CAISSE) continue;
        prendreBonus(e, j, e.cx[i].b);
        e.cx.splice(i, 1); i--;
        break;
      }
    }
  }

  function prendreBonus(e, c, b) {
    var h = e.h[c];
    if (b === B_ROQUETTE) { h.bo = B_ROQUETTE; h.bn = 3; }
    else if (b === B_MINE) { h.bo = B_MINE; h.bn = 2; }
    else if (b === B_TRIPLE) h.tt = T_TRIPLE;
    else if (b === B_BOUCLIER) { h.sh = BOUCLIER; h.st = T_BOUCLIER; }
    else if (b === B_TURBO) { h.tu = T_TURBO; if (h.pv < h.pvm) h.pv++; }
    evt(e, EV_BONUS, c, b, 0);
  }

  // --- Dangers --------------------------------------------------------------------------------------
  function decrocher(e, i, src) {
    var s = e.z.st[i];
    if (s.e !== 0) return;
    if (!s.t) s.t = 1;
    s.c = src;
  }

  function avancerDangers(e, A, alea) {
    var z = e.z, i, j, h;
    // Stalactites : elles tremblent quand un hélico passe dessous (ou quand on les touche), puis tombent.
    for (i = 0; i < z.st.length; i++) {
      var s = z.st[i], sx = A.stal[i][0], sy = A.stal[i][1];
      if (s.e === 0) {
        if (s.t) { if (--s.t === 0) { s.e = 1; s.vy = 0; evt(e, EV_STAL_CHUTE, i, 0, 0); } continue; }
        if (!e.dz) continue;
        for (j = 0; j < e.n; j++) {
          h = e.h[j];
          var hx = Math.floor(h.x / F), hy = Math.floor(h.y / F);
          if (enVol(h) && abs(hx - sx) < 26 && hy > sy && hy < sy + 300) { s.t = 16; s.c = -1; evt(e, EV_STAL_CHUTE, i, 1, 0); break; }
        }
      } else if (s.e === 1) {
        s.vy = s.vy + STAL_ACC < STAL_VMAX ? s.vy + STAL_ACC : STAL_VMAX;
        s.y += s.vy;
        var ty = Math.floor(s.y / F), bris = roche(A, sx, ty);
        for (j = 0; j < e.n && !bris; j++) {
          h = e.h[j];
          if (enVol(h) && abs(Math.floor(h.x / F) - sx) < 18 && abs(Math.floor(h.y / F) - ty + 16) < 26 && (s.c < 0 || s.c === j || ennemis(e, s.c, j))) {
            blesser(e, j, STAL_DEG, s.c === j ? -1 : s.c, C_STALACTITE); bris = 1;
          }
        }
        if (bris) { s.e = 2; s.t = STAL_REPOUSSE; evt(e, EV_STAL_BRIS, i, sx, ty); }
      } else if (--s.t <= 0) { s.e = 0; s.t = 0; s.y = (sy + 40) * F; s.pv = STAL_PV; s.c = -1; }
    }
    if (!e.dz) return;
    if (A.env === ENV_ORAGE) {
      // Éclair : une colonne annoncée près d'un hélico, qui frappe du plafond jusqu'à la première roche.
      var el = z.el;
      if (el.ph === 0) {
        if (--el.t <= 0) {
          var vivants = [];
          for (j = 0; j < e.n; j++) if (enVol(e.h[j])) vivants.push(j);
          var cible = vivants.length ? e.h[vivants[alea(vivants.length)]] : null;
          el.x = borne((cible ? Math.floor(cible.x / F) : A.W >> 1) + alea(161) - 80, 80, A.W - 80);
          var y = 0;
          while (y < A.H && roche(A, el.x, y)) y += 8;
          el.y0 = y;
          while (y < A.H && !roche(A, el.x, y)) y += 8;
          el.y1 = y;
          el.ph = 1; el.t = ECLAIR_ALERTE;
          evt(e, EV_ECLAIR_ALERTE, el.x, el.y0, el.y1);
        }
      } else if (el.ph === 1) {
        if (--el.t <= 0) {
          el.ph = 2; el.t = ECLAIR_DUREE;
          evt(e, EV_ECLAIR, el.x, el.y0, el.y1);
          for (j = 0; j < e.n; j++) {
            h = e.h[j];
            var ey = Math.floor(h.y / F);
            if (enVol(h) && abs(Math.floor(h.x / F) - el.x) < ECLAIR_LARGE && ey > el.y0 && ey < el.y1) blesser(e, j, ECLAIR_DEG, -1, C_ECLAIR);
          }
        }
      } else if (--el.t <= 0) { el.ph = 0; el.t = ECLAIR_DELAI + alea(ECLAIR_ALEA); }
      // Rafale : vent de côté pendant 4 s, annoncé.
      var ra = z.ra;
      if (--ra.t <= 0) {
        if (ra.ph === 0) { ra.ph = 1; ra.t = RAFALE_ALERTE; ra.s = alea(2) ? 1 : -1; evt(e, EV_RAFALE_ALERTE, ra.s, 0, 0); }
        else if (ra.ph === 1) { ra.ph = 2; ra.t = RAFALE_DUREE; evt(e, EV_RAFALE, ra.s, 0, 0); }
        else { ra.ph = 0; ra.t = RAFALE_DELAI + alea(RAFALE_ALEA); }
      }
    }
    if (A.env === ENV_VOLCAN) {
      for (i = 0; i < z.ge.length; i++) {
        var g = z.ge[i], gx = A.events[i][0], gy = A.events[i][1];
        if (--g.t > 0) {
          if (g.ph !== 2) continue;
        } else if (g.ph === 0) { g.ph = 1; g.t = GEYSER_ALERTE; evt(e, EV_GEYSER_ALERTE, i, 0, 0); continue; }
        else if (g.ph === 1) { g.ph = 2; g.t = GEYSER_DUREE; g.m = 0; evt(e, EV_GEYSER, i, 0, 0); }
        else { g.ph = 0; g.t = GEYSER_DELAI + alea(GEYSER_ALEA); continue; }
        for (j = 0; j < e.n; j++) {
          h = e.h[j];
          var gyh = Math.floor(h.y / F);
          if (enVol(h) && !(g.m & (1 << j)) && abs(Math.floor(h.x / F) - gx) < GEYSER_LARGE && gyh < gy && gyh > gy - GEYSER_HAUT) {
            g.m |= 1 << j;
            blesser(e, j, GEYSER_DEG, -1, C_GEYSER);
          }
        }
      }
    }
  }

  // --- Missions -------------------------------------------------------------------------------------
  function eclaterBallon(e, i) {
    var ob = e.ob, A = arene(e.ar[e.m]), h = e.h[0];
    evt(e, EV_BALLON, ob.l[i][0], ob.l[i][1], 0);
    ob.n++;
    // Le suivant apparaît loin du joueur (hasard tiré de la position : le pas n'a pas d'alea ici).
    var al = TR.aleaDe({ a: (e.a ^ Math.imul(ob.n, 2654435761)) >>> 0 });
    ob.l[i] = pointLibre(A, al, Math.floor(h.x / F), Math.floor(h.y / F), 260, 99999);
  }

  function avancerMission(e, A) {
    var ob = e.ob, h = e.h[0];
    if (ob.t === OB_ANNEAUX && enVol(h) && ob.i < ob.l.length) {
      var r = ob.l[ob.i];
      if (dist2(Math.floor(h.x / F), Math.floor(h.y / F), r[0], r[1]) < R_ANNEAU * R_ANNEAU) { ob.i++; evt(e, EV_ANNEAU, ob.i, r[0], r[1]); }
    }
    if (ob.t === OB_BALLONS && enVol(h)) {
      // Un ballon éclate aussi quand on le touche.
      for (var i = 0; i < ob.l.length; i++) {
        if (dist2(Math.floor(h.x / F), Math.floor(h.y / F), ob.l[i][0], ob.l[i][1]) < (R_BALLON + 12) * (R_BALLON + 12)) eclaterBallon(e, i);
      }
    }
  }

  function verifierMission(e) {
    var mi = MISSIONS[e.mi - 1], h = e.h[0], ok = 0, i;
    if (mi.ob === OB_ANNEAUX && e.ob.i >= e.ob.l.length) ok = 1;
    else if (mi.ob === OB_BALLONS && e.ob.n >= mi.n) ok = 1;
    else if (mi.ob === OB_ABATTRE && h.K >= mi.n) ok = 1;
    else if (mi.ob === OB_CHEF && !e.h[1].ok) ok = 1;
    if (!ok && !h.ok) ok = -1;                            // plus de vies
    if (!ok && e.t <= 0) {
      if (mi.ob === OB_SURVIE) ok = 1;
      else if (mi.ob === OB_MANCHE) {
        // Finir à la place n au plus (une égalité compte contre le joueur).
        var place = 1;
        for (i = 1; i < e.n; i++) if (e.h[i].P >= h.P) place++;
        ok = place <= mi.n ? 1 : -1;
      } else ok = -1;
    }
    if (!ok) return;
    e.ok = ok;
    e.et = ok > 0 ? 1 + (defiReussi(e, mi.e2) ? 1 : 0) + (defiReussi(e, mi.e3) ? 1 : 0) : 0;
    e.rm.push(ok > 0 ? 0 : -1);
    e.ph = PH_FIN;
    evt(e, EV_FIN, ok, e.et, 0);
  }

  // Défi d'une étoile : [type, valeur].
  function defiReussi(e, d) {
    if (!d) return false;
    var h = e.h[0], v = d[1];
    if (d[0] === 'tps') return e.tf <= v * SEC;
    if (d[0] === 'chu') return h.Mo <= v;
    if (d[0] === 'aba') return h.K >= v;
    if (d[0] === 'roc') return h.roc <= v;
    if (d[0] === 'pv') return h.pv >= v;
    return false;
  }

  // --- Fin d'une manche, fin de partie -------------------------------------------------------------
  // a passe-t-il devant b ? (manche : abattus, moins de chutes, dégâts)
  function devantManche(a, b) {
    if (a.ki !== b.ki) return a.ki > b.ki;
    if (a.mo !== b.mo) return a.mo < b.mo;
    return a.dg > b.dg;
  }
  function egauxManche(a, b) { return a.ki === b.ki && a.mo === b.mo && a.dg === b.dg; }

  function terminerManche(e) {
    var best = -1, egal = 0;
    for (var c = 0; c < e.n; c++) {
      var h = e.h[c];
      if (best < 0 || devantManche(h, e.h[best])) { best = c; egal = 0; }
      else if (egauxManche(h, e.h[best])) egal = 1;
    }
    if (best >= 0 && !egal) e.h[best].P += BONUS_MANCHE;
    e.rm.push(egal ? -1 : best);
    evt(e, EV_FIN_MANCHE, egal ? -1 : best, e.m, 0);
    if (e.m + 1 < e.M) { e.ph = PH_ENTRE; e.t = T_ENTRE; }
    else { e.ph = PH_FIN; evt(e, EV_FIN, 0, 0, 0); }
  }

  // Classement final (camps, du premier au dernier) : points, abattus, moins de chutes, dégâts.
  function devant(a, b) {
    if (a.P !== b.P) return a.P > b.P;
    if (a.K !== b.K) return a.K > b.K;
    if (a.Mo !== b.Mo) return a.Mo < b.Mo;
    return a.Dg > b.Dg;
  }
  function egaux(a, b) { return a.P === b.P && a.K === b.K && a.Mo === b.Mo && a.Dg === b.Dg; }
  function classement(e) {
    var l = [];
    for (var c = 0; c < e.n; c++) l.push(c);
    l.sort(function (x, y) { return devant(e.h[x], e.h[y]) ? -1 : devant(e.h[y], e.h[x]) ? 1 : x - y; });
    return l;
  }

  function fin(e) {
    if (e.ph !== PH_FIN) return null;
    var n = Math.max(e.n, Array.isArray(e.ctl) ? e.ctl.length : 0), scores = [], c;
    for (c = 0; c < n; c++) scores.push(c < e.n ? e.h[c].P : 0);
    if (e.mi) return { gagnant: e.ok > 0 ? 0 : e.n > 1 ? 1 : -1, scores: scores, mission: e.mi, reussi: e.ok > 0, etoiles: e.et, raison: e.ok > 0 ? 'mission' : 'echec' };
    // Points par équipe (une équipe par camp dans les modes actuels).
    var eqs = [], tot = {}, i;
    for (c = 0; c < e.n; c++) {
      var q = e.h[c].eq;
      if (!tot[q]) { tot[q] = { P: 0, K: 0, Mo: 0, Dg: 0 }; eqs.push(q); }
      tot[q].P += e.h[c].P; tot[q].K += e.h[c].K; tot[q].Mo += e.h[c].Mo; tot[q].Dg += e.h[c].Dg;
    }
    var best = eqs[0], egal = 0;
    for (i = 1; i < eqs.length; i++) {
      if (devant(tot[eqs[i]], tot[best])) { best = eqs[i]; egal = 0; }
      else if (egaux(tot[eqs[i]], tot[best])) egal = 1;
    }
    return { gagnant: egal ? -1 : best, scores: scores, raison: 'temps', classement: classement(e) };
  }
