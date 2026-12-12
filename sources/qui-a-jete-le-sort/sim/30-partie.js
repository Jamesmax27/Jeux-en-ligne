
  // ==========================================================================
  // ORDRES : valide(etat, camp, ordre) puis ordre(etat, camp, ordre). Les robots passent par les mêmes.
  // ==========================================================================
  function valide(E, c, o) {
    if (!Array.isArray(o) || !o.length || !Number.isInteger(c) || c < 0 || c >= CAMPS) return false;
    for (var i = 0; i < o.length; i++) if (!Number.isInteger(o[i])) return false;
    var J = E.j[c], t = o[0], n = o.length;
    if (E.ph === PH_FIN) return false;
    if (E.ph === PH_PREP) {
      if (t === O_STYLE) return n === 4 && o[1] >= 0 && o[1] <= 8 && o[2] >= 0 && o[2] < NB_CHAPEAUX && o[3] >= 0 && o[3] <= NB_FAMILIERS;
      if (t === O_REGLER) return n === 2 + REG.length && o[1] >= 0 && o[1] <= 2 && E.rg < 9;
      return false;
    }
    if (!present(E, c)) return false;
    var C = carteDe(E);
    if (E.ph === PH_REUNION) {
      var re = E.reu;
      if (t === O_DIRE) {
        if (n !== 4 || J.np <= 0 || (re.ph !== RE_DEBAT && re.ph !== RE_VOTE)) return false;
        var F = FAMILLES[o[1]];
        if (!F || (o[1] >= G_BRAVO) !== (J.v !== V_VIVANT)) return false;
        return choixValide(E, C, F[0], o[2], c) && choixValide(E, C, F[1], o[3], c);
      }
      if (t === O_VOTER) return n === 2 && re.ph === RE_VOTE && J.v === V_VIVANT && J.vo === -2 && (o[1] === CAMPS || (vivant(E, o[1])));
      if (t === O_PRET) return n === 1 && re.ph === RE_DEBAT && J.v === V_VIVANT && !J.pr;
      return false;
    }
    switch (t) {
      case O_ALLER: return n === 2 && o[1] >= 0 && o[1] <= 64;
      case O_VERS: return n === 2 && o[1] >= 0 && o[1] < C.n && C.sol[o[1]] === 1;
      case O_TACHE:
        if (n !== 3) return false;
        if (o[2] === 1) return J.tc < 0 && J.te < 0 && peutTache(E, c, o[1]);
        if (o[2] === 0) return J.tc >= 0 && J.tc === o[1];
        return o[2] === 2 && J.tc >= 0 && J.tc === o[1] && E.t - J.td >= TYPES[C.postes[o[1]].g].min;
      case O_SORT: return n === 2 && peutSort(E, c, o[1]);
      case O_SIGNALER: return n === 1 && corpsProche(E, c) >= 0;
      case O_CLOCHE: return n === 1 && peutCloche(E, c);
      case O_SABOTER: return n === 3 && peutSaboter(E, c, o[1], o[2]);
      case O_REPARER:
        if (n !== 3) return false;
        if (o[2] === 1) return o[1] >= 0 && posteReparation(E, c) === o[1];
        return o[2] === 0 && J.te >= 0 && J.te === o[1];
      case O_MIROIR:
        if (n !== 3) return false;
        if (o[1] === 1) return J.mi < 0 && peutMiroir(E, c) && o[2] >= 0 && miroirProche(E, c) === o[2];
        if (o[1] === 2) return J.mi >= 0 && C.miroirs[J.mi].liens.indexOf(o[2]) >= 0;
        return o[1] === 0 && o[2] === 0 && J.mi >= 0;
      case O_POUVOIR: return n === 2 && peutPouvoir(E, c, o[1]);
      case O_OUTIL:
        if (n !== 2) return false;
        return o[1] === 0 || (o[1] === G_TABLEAUX && J.v === V_VIVANT && J.mi < 0 && C.tableaux >= 0 && pres(E, c, C.postes[C.tableaux]));
    }
    return false;
  }
  // Un choix de phrase est-il permis ? genre : 0 rien, 1 couleur (un personnage de la partie, pas soi), 2 salle, 3 tâche.
  function choixValide(E, C, genre, v, c) {
    if (genre === 0) return v === 0;
    if (genre === 1) return v !== c && present(E, v);
    if (genre === 2) return v >= 0 && v < C.salles.length;
    return v >= 1 && v < TYPES.length;
  }

  function ordre(E, c, o) {
    var J = E.j[c], C = E.ca >= 0 ? carteDe(E) : null, a, k, x, X;
    switch (o[0]) {
      case O_STYLE: J.cq = o[1]; J.ch = o[2]; J.fa = o[3]; break;
      case O_REGLER:
        if (o[1] > E.rg || (o[1] === E.rg && c < E.rq)) { E.R = reglagesSurs(o.slice(2)); E.rg = o[1]; E.rq = c; }
        break;
      case O_ALLER:
        J.d = o[1]; J.ds = -1;
        if (o[1]) { J.tc = -1; J.te = -1; J.ou = 0; }
        break;
      case O_VERS: J.ds = o[1]; J.d = 0; break;
      case O_TACHE:
        if (o[2] === 1) { J.tc = o[1]; J.td = E.t; J.d = 0; J.ds = -1; J.ou = 0; } else if (o[2] === 0) J.tc = -1; else finirTache(E, c, o[1]);
        break;
      case O_SORT: sort(E, c, o[1]); break;
      case O_SIGNALER:
        k = corpsProche(E, c);
        reunion(E, c, E.co[k].c, E.co[k].s, E.t - E.co[k].t);
        break;
      case O_CLOCHE: J.cl--; reunion(E, c, -1, 0, 9999); break;
      case O_DIRE: dire(E, c, o[1], o[2], o[3]); break;
      case O_VOTER: J.vo = o[1] === CAMPS ? -1 : o[1]; evenement(E, EV_VOTE, c); break;
      case O_PRET: J.pr = 1; break;
      case O_SABOTER:
        E.sab.n++;
        if (o[1] === S_PORTES) { E.pf[o[2]] = 100; E.sab.rc = 150; evenement(E, EV_PORTES, o[2]); break; }
        E.sab.g = o[1]; E.sab.p = 0; E.sab.t = o[1] === S_CHAUDRON ? 450 : 0;
        evenement(E, EV_SABOTAGE, o[1]);
        break;
      case O_REPARER:
        if (o[2] === 1) { J.te = o[1]; J.d = 0; J.ds = -1; J.tc = -1; J.ou = 0; } else J.te = -1;
        break;
      case O_MIROIR:
        if (o[1] === 1) {
          vuAuMiroir(E, c);
          J.mi = o[2]; J.x = C.miroirs[o[2]].px; J.y = C.miroirs[o[2]].py; J.d = 0; J.ds = -1; J.tc = -1; J.te = -1; J.ou = 0;
        } else if (o[1] === 2) {
          J.mi = o[2]; J.x = C.miroirs[o[2]].px; J.y = C.miroirs[o[2]].py;
        } else {
          J.mi = -1; J.mr = 30;
          vuAuMiroir(E, c);
        }
        evenement(E, EV_MIROIR, c, o[1]);
        break;
      case O_POUVOIR:
        x = o[1]; X = E.j[x];
        if (J.sp === SP_GARDIEN) { X.bo = 150; X.bg = c; J.pv = 300; evenement(E, EV_GARDE, c, x); }
        else { J.ap = x; J.at = 120; J.pv = 350; evenement(E, EV_METAMORPHE, c, x); }
        break;
      case O_OUTIL: J.ou = o[1]; if (o[1]) { J.d = 0; J.ds = -1; } break;
    }
  }

  // Ceux qui voient c entrer dans un miroir ou en sortir savent que c'est un farfadet.
  function vuAuMiroir(E, c) {
    var ap = apparent(E, c);
    for (var a = 0; a < E.n; a++) if (a !== ap && voit(E, a, c) && E.j[a].m.tm[ap] !== 2) E.j[a].m.tm[ap] = 3;
  }

  function finirTache(E, c, p) {
    var J = E.j[c], C = carteDe(E), k = tacheAuPoste(E, c, p), a;
    J.tc = -1;
    if (k < 0) return;
    var T = J.tl[k];
    T[1]++;
    if (T[1] >= C.taches[T[0]].e.length) T[2] = 1;
    var vraie = J.r === APPRENTI;
    if (vraie) {
      E.tf++; J.pt += 10;
      if (E.R[R_MODE] === 1) E.sb -= 30;
      evenement(E, EV_ETAPE, c, p, T[2]);
      if (VISIBLES.indexOf(C.postes[p].g) >= 0 && J.v === V_VIVANT) {
        evenement(E, EV_VISIBLE, c, p);
        for (a = 0; a < E.n; a++) if (voit(E, a, c)) E.j[a].m.tm[c] = 1;
      }
    }
    if (J.v !== V_VIVANT) return;
    // Ceux qui regardent : la barre a bougé (vraie tâche) ou non (on a fait semblant).
    if (E.R[R_BARRE] === 0 && E.R[R_MODE] === 0) {
      var ap = apparent(E, c);
      for (a = 0; a < E.n; a++) if (a !== ap && voit(E, a, c)) E.j[a].m.su[ap] = borne(E.j[a].m.su[ap] + (vraie ? -6 : 7), -100, 200);
    }
  }

  function sort(E, c, x) {
    var J = E.j[c], X = E.j[x], C = carteDe(E), R = E.R, a, ap = apparent(E, c);
    var salle = salleEn(C, X.x, X.y), recharge = R[R_RECHARGE] * 10;
    // Témoins : ils savent (ils accuseront celui dont le farfadet a l'air).
    for (a = 0; a < E.n; a++) if (a !== x && a !== ap && E.j[a].r === APPRENTI && voit(E, a, c)) E.j[a].m.tm[ap] = 2;
    J.rc = recharge;
    // Les farfadets puisent à la même magie : un sort jeté fait aussi attendre les autres farfadets.
    if (R[R_MODE] === 0) for (a = 0; a < E.n; a++) if (a !== c && E.j[a].r === FARFADET && E.j[a].rc < ((recharge * PARTAGE) / 100 | 0)) E.j[a].rc = (recharge * PARTAGE) / 100 | 0;
    if (X.bo > 0) {
      X.bo = 0;
      if (X.bg >= 0) E.j[X.bg].pt += 30;
      evenement(E, EV_BOUCLIER, c, x, X.bg);
      X.m.tm[ap] = 2;
      return;
    }
    X.v = V_GRENOUILLE; X.mt = E.t; X.tu = c; X.tc = -1; X.te = -1; X.d = 0; X.ds = -1; X.ou = 0; X.bo = 0;
    J.ki++; J.pt += 40;
    if (R[R_MODE] === 0) E.co.push({ c: x, x: X.x, y: X.y, t: E.t, s: salle });
    histoire(E, 1, c, x);
    evenement(E, EV_SORT, c, x, salle);
    for (a = 0; a < E.n; a++) if (E.j[a].sp === SP_DEVIN && E.j[a].v === V_VIVANT) { E.j[a].b.dr = salle; E.j[a].b.dt = E.t; evenement(E, EV_DEVIN, a, salle); }
  }

  // ==========================================================================
  // RÉUNION
  // ==========================================================================
  function reunion(E, par, corps, salle, age) {
    var C = carteDe(E), c, o, J, viv = 0, esp = 0;
    E.ph = PH_REUNION;
    E.reu = { id: ++E.nr, ph: RE_ANNONCE, t: 0, t0: E.t, par: par, co: corps, sa: salle, fr: corps >= 0 && age < 120 ? 1 : 0, dit: [], res: -2, eg: 0, vx: remplir(CAMPS + 1, 0) };
    // Ce que chacun retient du moment : qui il a vu près de la grenouille, qui était ailleurs avec lui.
    if (corps >= 0) {
      for (c = 0; c < E.n; c++) {
        J = E.j[c];
        if (J.v !== V_VIVANT) continue;
        for (o = 0; o < E.n; o++) {
          if (o === c || o === par || !vivant(E, o) || J.m.tm[o] === 1) continue;
          if (salle > 0 && J.m.vt[o] >= E.t - 150 && J.m.vs[o] === salle) J.m.su[o] = borne(J.m.su[o] + 22, -100, 200);
          else if (E.reu.fr && J.m.vt[o] >= E.t - 60) J.m.su[o] = borne(J.m.su[o] - 12, -100, 200);
          // « La dernière fois que j'ai vu la victime, il était avec elle. »
          if (J.m.vt[corps] >= E.t - 400 && abs(J.m.vt[o] - J.m.vt[corps]) <= 30 && J.m.vs[o] === J.m.vs[corps]) J.m.su[o] = borne(J.m.su[o] + 26, -100, 200);
        }
        // Le devin : le sort a été jeté dans une salle qu'il connaît.
        if (J.sp === SP_DEVIN && J.b.dt >= E.t - 600) {
          for (o = 0; o < E.n; o++) if (o !== c && vivant(E, o) && abs(J.m.vt[o] - J.b.dt) < 60 && J.m.vs[o] === J.b.dr && J.b.dr > 0) J.m.su[o] = borne(J.m.su[o] + 30, -100, 200);
        }
      }
    }
    for (c = 0; c < E.n; c++) {
      J = E.j[c];
      if (J.v === V_ABSENT) continue;
      J.sr = salleEn(C, J.x, J.y);
      J.tc = -1; J.te = -1; J.ou = 0; J.d = 0; J.ds = -1; J.mi = -1; J.ap = -1; J.at = 0; J.vo = -2; J.pr = 0; J.np = PHRASES_MAX;
      J.b.pl = -1; J.b.s = []; J.b.li = 0; J.b.fu = 0;
      var p = J.v === V_VIVANT ? placeTable(C, c, E.n, false) : placeTable(C, c, E.n, true);
      J.x = p[0]; J.y = p[1];
      if (J.v === V_VIVANT) viv++; else esp++;
    }
    E.co = [];
    for (c = 0; c < E.pf.length; c++) E.pf[c] = 0;
    if (E.sab.g === S_CHAUDRON) { E.sab.g = 0; E.sab.rc = 200; E.sab.p = 0; }
    histoire(E, 2, par, corps);
    evenement(E, EV_REUNION, par, corps, salle);
  }

  // Une phrase du débat : inscrite au journal de la réunion, et entendue par tous (mémoire des soupçons).
  function dire(E, s, f, a, b) {
    var re = E.reu, S = E.j[s], l, L, m;
    S.np--;
    if (re.dit.length < 90) re.dit.push([s, f, a, b, re.t]);
    evenement(E, EV_DIT, s, re.dit.length - 1);
    if (S.v !== V_VIVANT) return;
    var plus = function (qui, x, v) { if (qui !== x) E.j[qui].m.su[x] = borne(E.j[qui].m.su[x] + v, -100, 200); };
    for (l = 0; l < E.n; l++) {
      L = E.j[l];
      if (l === s || L.v !== V_VIVANT) continue;
      m = L.m;
      var foi = m.tm[s] === 1 ? 2 : m.su[s] >= 40 || m.tm[s] >= 2 ? 0 : 1;
      switch (f) {
        case F_ACCUSE_SORT: case F_ACCUSE_MIROIR:
          if (l === a) plus(l, s, 60);
          else if (m.tm[a] === 1) plus(l, s, 40);
          else plus(l, a, foi === 2 ? 55 : foi === 1 ? 32 : 8);
          break;
        case F_SUSPECT: case F_VOTE_POUR:
          if (l === a) plus(l, s, 10); else if (m.tm[a] !== 1) plus(l, a, foi === 2 ? 15 : foi === 1 ? 8 : 0);
          break;
        case F_INNOCENT:
          if (l !== a) plus(l, a, foi === 2 ? -18 : foi === 1 ? -8 : 0);
          break;
        case F_AVEC:
          if (l === a) plus(l, s, m.vt[s] >= re.t0 - 100 ? -8 : 35);
          else plus(l, a, foi === 2 ? -10 : foi === 1 ? -4 : 0);
          break;
        case F_J_ETAIS:
          if (m.vt[s] >= re.t0 - 50 && m.vs[s] > 0 && a > 0) plus(l, s, m.vs[s] === a ? -6 : 30);
          break;
        case F_J_AI_VU:
          if (l === a) plus(l, s, L.sr === b ? 0 : 30);
          else if (m.vt[a] >= re.t0 - 50 && m.vs[a] > 0 && m.vs[a] !== b) plus(l, s, 15);
          else if (re.co >= 0 && b === re.sa && m.tm[a] !== 1) plus(l, a, foi === 2 ? 12 : foi === 1 ? 6 : 0);
          break;
        case F_MENT: plus(l, a, foi === 2 ? 6 : foi === 1 ? 3 : 0); break;
        case F_SUIVAIT: plus(l, a, foi === 2 ? 10 : foi === 1 ? 5 : 0); break;
      }
    }
  }

  // Nombre d'accusations publiques contre chacun pendant la réunion en cours.
  function accusations(E) {
    var n = remplir(CAMPS, 0), d = E.reu.dit;
    for (var i = 0; i < d.length; i++) {
      var f = d[i][1];
      if (E.j[d[i][0]].v !== V_VIVANT) continue;
      if (f === F_ACCUSE_SORT || f === F_ACCUSE_MIROIR) n[d[i][2]] += 2;
      else if (f === F_SUSPECT || f === F_VOTE_POUR || f === F_SUIVAIT) n[d[i][2]]++;
    }
    return n;
  }

  function depouiller(E) {
    var re = E.reu, c, J, voix = remplir(CAMPS + 1, 0), max = 0, qui = -1, egal = 0;
    for (c = 0; c < E.n; c++) {
      J = E.j[c];
      if (J.v !== V_VIVANT) continue;
      if (J.vo >= 0) voix[J.vo]++; else if (J.vo === -1) voix[CAMPS]++;
    }
    for (c = 0; c < CAMPS; c++) { if (voix[c] > max) { max = voix[c]; qui = c; egal = 0; } else if (voix[c] === max && max > 0) egal = 1; }
    if (egal || max === 0 || voix[CAMPS] >= max) qui = -1;
    re.res = qui; re.eg = egal && max > 0 && voix[CAMPS] < max ? 1 : 0; re.vx = voix;
    if (qui >= 0) {
      var X = E.j[qui], d = re.dit, i, l;
      X.v = V_RENVOYE; X.mt = E.t;
      histoire(E, 3, qui, max);
      for (c = 0; c < E.n; c++) if (E.j[c].v === V_VIVANT && E.j[c].vo === qui && X.r === FARFADET && E.j[c].r === APPRENTI) { E.j[c].pt += 30; E.j[c].vf++; }
      // Le rôle révélé apprend quelque chose sur ceux qui ont poussé au renvoi.
      if (E.R[R_REVELER]) {
        var pousse = remplir(CAMPS, 0);
        for (i = 0; i < d.length; i++) if (d[i][2] === qui && (d[i][1] === F_ACCUSE_SORT || d[i][1] === F_ACCUSE_MIROIR || d[i][1] === F_SUSPECT || d[i][1] === F_VOTE_POUR)) pousse[d[i][0]] = 1;
        for (l = 0; l < E.n; l++) {
          if (E.j[l].v !== V_VIVANT) continue;
          for (c = 0; c < E.n; c++) if (pousse[c] && c !== l) E.j[l].m.su[c] = borne(E.j[l].m.su[c] + (X.r === FARFADET ? -25 : 14), -100, 200);
        }
      }
    } else histoire(E, 4, voix[CAMPS], egal);
    evenement(E, EV_VERDICT, qui, re.eg);
  }

  function pasReunion(E) {
    var re = E.reu, R = E.R, c, J, tous;
    re.t++;
    if (re.ph === RE_ANNONCE) { if (re.t >= 30) { re.ph = RE_DEBAT; re.t = 0; } return; }
    if (re.ph === RE_DEBAT) {
      tous = re.t >= 40;
      for (c = 0; c < E.n && tous; c++) if (E.j[c].v === V_VIVANT && !E.j[c].pr) tous = false;
      if (tous || re.t >= R[R_DEBAT] * 10) { re.ph = RE_VOTE; re.t = 0; }
      return;
    }
    if (re.ph === RE_VOTE) {
      tous = re.t >= 10;
      for (c = 0; c < E.n && tous; c++) if (E.j[c].v === V_VIVANT && E.j[c].vo === -2) tous = false;
      if (tous || re.t >= R[R_VOTE] * 10) { depouiller(E); re.ph = RE_VERDICT; re.t = 0; }
      return;
    }
    if (re.t >= (re.res >= 0 ? 70 : 45)) {
      // Les soupçons s'estompent d'une réunion à l'autre.
      for (c = 0; c < E.n; c++) { J = E.j[c]; for (var o = 0; o < CAMPS; o++) J.m.su[o] = ((J.m.su[o] * 3) / 4) | 0; }
      if (verifierFin(E)) return;
      E.ph = PH_JEU;
      E.reu = null;
      for (c = 0; c < E.n; c++) { J = E.j[c]; if (J.r === FARFADET) J.rc = R[R_RECHARGE] * 10; J.b.o = 0; J.b.c = -1; J.b.w = 0; }
      E.cd = 200;
      if (E.sab.rc < 150) E.sab.rc = 150;
      evenement(E, EV_JEU);
    }
  }

  // ==========================================================================
  // FIN DE PARTIE. Camp gagnant : 0 apprentis, 1 farfadets.
  // Raisons : 1 farfadets renvoyés, 2 farfadets aussi nombreux, 3 tâches finies, 4 chaudron, 5 sablier (cache-cache),
  // 6 tous attrapés (cache-cache), 7 temps écoulé (aux points).
  // ==========================================================================
  function finir(E, camp, raison) {
    E.ph = PH_FIN;
    E.fi = { c: camp, r: raison };
    for (var c = 0; c < CAMPS; c++) {
      var J = E.j[c];
      E.sc[c] = J.v === V_ABSENT || c >= E.n ? 0 : J.pt + (J.r === camp ? 100 : 20) + (J.v === V_VIVANT ? 30 : 0);
      J.d = 0; J.ds = -1;
    }
    evenement(E, EV_FIN, camp, raison);
  }
  function verifierFin(E) {
    if (E.ph === PH_FIN) return true;
    var f = compte(E, FARFADET), a = compte(E, APPRENTI);
    if (E.R[R_MODE] === 1) {
      if (a === 0) finir(E, FARFADET, 6); else if (E.sb <= 0) finir(E, APPRENTI, 5);
    } else if (f === 0) finir(E, APPRENTI, 1);
    else if (f >= a) finir(E, FARFADET, 2);
    else if (E.tt > 0 && E.tf >= E.tt) finir(E, APPRENTI, 3);
    return E.ph === PH_FIN;
  }

  // ==========================================================================
  // PAS : un tick de 100 ms
  // ==========================================================================
  function bouger(E, C, J, v) {
    var dir = J.d;
    if (J.ds >= 0) {
      if (J.v !== V_VIVANT) {
        var tx = (J.ds % C.W) * U + 128, ty = ((J.ds / C.W) | 0) * U + 128;
        dir = dist2(J.x, J.y, tx, ty) <= v * v ? 0 : dirVers(tx - J.x, ty - J.y);
      } else dir = versCase(C, E, J.x, J.y, J.ds);
      if (!dir) J.ds = -1;
    }
    if (!dir) return;
    var dx = ((TR.cosinus(dir - 1) * v) / 1024) | 0, dy = ((TR.sinus(dir - 1) * v) / 1024) | 0;
    if (J.v !== V_VIVANT) {
      J.x = borne(J.x + dx, U, (C.W - 1) * U); J.y = borne(J.y + dy, U, (C.H - 1) * U);
      return;
    }
    var ici = caseDe(C, J.x, J.y), hx = (dx / 2) | 0, hy = (dy / 2) | 0;
    for (var s = 0; s < 2; s++) {
      if (hx && tient(C, E, J.x + hx, J.y, ici)) J.x += hx;
      if (hy && tient(C, E, J.x, J.y + hy, ici)) J.y += hy;
    }
  }

  // Vitesse d'un personnage (1/256 de case par tick) : les esprits vont plus vite ; en cache-cache, le chasseur accélère à la ruée.
  function vitesseDe(E, J) {
    var v0 = (VITESSE * E.R[R_VITESSE] / 100) | 0;
    if (J.v !== V_VIVANT) return ((v0 * 5) / 4) | 0;
    return E.R[R_MODE] === 1 && J.r === FARFADET && E.ru ? ((v0 * 125) / 100) | 0 : v0;
  }

  function reparer(E) {
    var g = E.sab.g;
    E.sab.g = 0; E.sab.p = 0; E.sab.t = 0; E.sab.rc = 250;
    for (var c = 0; c < E.n; c++) if (E.j[c].te >= 0) { E.j[c].te = -1; E.j[c].pt += 15; }
    evenement(E, EV_REPARE, g);
  }

  function pasJeu(E) {
    var C = carteDe(E), R = E.R, c, J, a, b, k;
    if (E.cd > 0) E.cd--;
    if (E.sab.rc > 0 && !E.sab.g) E.sab.rc--;
    if (E.gel > 0) E.gel--;
    for (k = 1; k < C.salles.length; k++) if (E.pf[k] > 0) E.pf[k]--;
    for (c = 0; c < E.n; c++) {
      J = E.j[c];
      if (J.v === V_ABSENT) continue;
      if (J.rc > 0 && J.mi < 0) J.rc--;
      if (J.pv > 0) J.pv--;
      if (J.mr > 0) J.mr--;
      if (J.bo > 0) J.bo--;
      if (J.at > 0) { J.at--; if (!J.at) J.ap = -1; }
      if (J.mi >= 0 || J.tc >= 0 || J.te >= 0) {
        // On reste au poste ; s'en éloigner (poussé par rien, mais une porte, une réunion…) annule.
        if (J.tc >= 0 && J.v === V_VIVANT && !aPortee(J, C.postes[J.tc].px, C.postes[J.tc].py, PORTEE + 60)) J.tc = -1;
        continue;
      }
      if (E.gel > 0 && J.r === FARFADET && R[R_MODE] === 1) continue;
      bouger(E, C, J, vitesseDe(E, J));
      if (J.ou && !pres(E, c, C.postes[C.tableaux])) J.ou = 0;
    }
    // Ce que chacun voit (mémoire : qui, où, quand).
    for (a = 0; a < E.n; a++) {
      var A = E.j[a];
      if (A.v !== V_VIVANT || A.mi >= 0) continue;
      for (b = 0; b < E.n; b++) {
        if (!voit(E, a, b)) continue;
        var ap = apparent(E, b);
        if (ap === a) continue;
        A.m.vt[ap] = E.t; A.m.vs[ap] = salleEn(C, E.j[b].x, E.j[b].y);
      }
    }
    // Sabotage en cours : réparations (rester au poste), compte à rebours du chaudron.
    var g = E.sab.g;
    if (g) {
      var tA = 0, tB = 0, t1 = 0, poste = g === S_CHANDELLES ? C.candelabre : C.perchoir;
      for (c = 0; c < E.n; c++) {
        J = E.j[c];
        if (J.te < 0) continue;
        if (J.v !== V_VIVANT || !pres(E, c, C.postes[J.te])) { J.te = -1; continue; }
        if (J.te === C.levA) tA++; else if (J.te === C.levB) tB++;
        if (J.te === poste) t1++;
      }
      if (g === S_CHAUDRON) {
        if (tA && tB) E.sab.p++; else E.sab.p = 0;
        if (E.sab.p >= 10) reparer(E);
        else if (--E.sab.t <= 0) { finir(E, FARFADET, 4); return; }
      } else {
        E.sab.p += t1;
        if (E.sab.p >= 30) reparer(E);
      }
    } else {
      for (c = 0; c < E.n; c++) E.j[c].te = -1;
    }
    if (R[R_MODE] === 1) {
      E.sb--;
      if (!E.ru && E.sb < (E.sm >> 2)) { E.ru = 1; evenement(E, EV_RUEE); }
    }
    if (verifierFin(E)) return;
    if (E.t >= T_MAX) {
      // Arrêt aux points : part des tâches faites contre part des apprentis transformés ou renvoyés.
      var app = 0, hors = 0;
      for (c = 0; c < E.n; c++) if (E.j[c].r === APPRENTI) { app++; if (E.j[c].v !== V_VIVANT) hors++; }
      finir(E, app && (hors * 100) / app > avancement(E) ? FARFADET : APPRENTI, 7);
    }
  }

  function pas(E, alea) {
    // Les événements restent lisibles une seconde (l'interface peut sauter des ticks).
    while (E.ev.length && E.ev[0][0] < E.t - 10) E.ev.shift();
    if (E.ph === PH_PREP) {
      if (E.t >= E.pd) tirage(E, alea);
      E.t++;
      return;
    }
    if (E.ph === PH_FIN) { E.t++; return; }
    // Les robots : mêmes ordres que les joueurs, validés de la même façon.
    for (var c = 0; c < E.n; c++) {
      if (E.ctl[c] === 0 || E.j[c].v === V_ABSENT) { E.j[c].b.a = 0; continue; }
      var l = cerveau(E, c, alea);
      for (var i = 0; i < l.length && E.ph !== PH_FIN; i++) if (valide(E, c, l[i])) ordre(E, c, l[i]);
    }
    if (E.ph === PH_REUNION) pasReunion(E);
    else if (E.ph === PH_JEU) pasJeu(E);
    E.t++;
  }

  function fin(E) {
    if (E.ph !== PH_FIN || !E.fi) return null;
    return { gagnant: -1, camp: E.fi.c, raison: 'r' + E.fi.r, scores: E.sc.slice(0, E.ctl ? E.ctl.length : CAMPS) };
  }
