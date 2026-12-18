
  // ==========================================================================
  // ROBOTS. Un robot ne sait que ce que son personnage a vu : la mémoire (J.m : qui, où, quand, preuves,
  // soupçons) est tenue par la simulation pour TOUS les personnages, si bien qu'un robot qui remplace un
  // joueur parti hérite de sa situation. Le cerveau (J.b) ne sert qu'au robot.
  // cerveau(E, c, alea) -> liste d'ordres (les mêmes que ceux d'un joueur, validés de la même façon).
  // Niveau : E.R[R_NIVEAU] (1 facile, 2 moyen, 3 fort). Profil : J.b.f (0 prudent, 1 agressif, 2 suiveur).
  // ==========================================================================
  var B_RIEN = 0, B_FLANER = 2, B_CORPS = 3, B_CLOCHE = 4, B_CHASSE = 6, B_FUITE = 7, B_MIROIR = 8, B_OUTIL = 9, B_SIGNALE = 10;

  function cerveau(E, c, alea) {
    var J = E.j[c], b = J.b, niv = E.R[R_NIVEAU];
    if (!b.a) { var f = b.f; J.b = b = cerveauNeuf(); b.f = f; b.a = 1; b.bx = J.x; b.by = J.y; }
    if (E.ph === PH_REUNION) return cerveauReunion(E, c, alea, niv);
    if (E.ph !== PH_JEU) return [];
    var o = [];
    if (J.v !== V_VIVANT) return cerveauEsprit(E, c, alea, niv, o);
    // Coincé (porte fermée, coin de mur) : on change d'idée.
    if ((E.t + c) % 25 === 0) {
      if (J.ds >= 0 && dist2(J.x, J.y, b.bx, b.by) < 1600) { b.bl++; if (b.bl >= 2) { b.o = B_RIEN; b.c = -1; b.p = -1; b.bl = 0; o.push([O_ALLER, 1 + alea(64)]); return o; } } else b.bl = 0;
      b.bx = J.x; b.by = J.y;
    }
    if (E.R[R_MODE] === 1) return J.r === FARFADET ? cerveauChasseur(E, c, alea, niv, o) : cerveauCache(E, c, alea, niv, o);
    return J.r === FARFADET ? cerveauFarfadet(E, c, alea, niv, o) : cerveauApprenti(E, c, alea, niv, o);
  }

  // Aller à une case. Renvoie true si on y est.
  function aller(o, C, J, cell) {
    if (cell < 0) return false;
    if (J.v !== V_VIVANT) {
      if (dist2(J.x, J.y, (cell % C.W) * U + 128, ((cell / C.W) | 0) * U + 128) < 40000) return true;
    } else if (caseDe(C, J.x, J.y) === cell && dist2(J.x, J.y, (cell % C.W) * U + 128, ((cell / C.W) | 0) * U + 128) < 8100) return true;
    if (J.ds !== cell || J.d) o.push([O_VERS, cell]);
    return false;
  }
  function dureeRobot(g, niv, alea) { return ((TYPES[g].bot * (niv === 1 ? 120 : niv === 2 ? 110 : 95)) / 100 | 0) + alea(25); }

  // Poste de la prochaine tâche : le plus proche (parfois un autre, pour ne pas tous suivre le même chemin).
  function prochainPoste(E, c, alea, niv) {
    var J = E.j[c], C = carteDe(E), moi = caseDe(C, J.x, J.y), l = [], m = -1, md = 0;
    for (var k = 0; k < J.tl.length; k++) {
      var T = J.tl[k];
      if (T[2]) continue;
      var p = C.taches[T[0]].e[T[1]];
      l.push(p);
      var d = J.v === V_VIVANT ? champ(C, C.postes[p].cell)[moi] : 1;
      if (d >= 0 && (m < 0 || d < md)) { m = p; md = d; }
    }
    if (!l.length) return -1;
    if (alea(100) < (niv === 1 ? 50 : 25)) return l[alea(l.length)];
    return m;
  }
  // Un apprenti vivant est-il en vue de c ? (Celui que c voit le voit sans doute aussi.)
  function observe(E, c) {
    for (var x = 0; x < E.n; x++) if (x !== c && E.j[x].v === V_VIVANT && E.j[x].r === APPRENTI && voit(E, c, x)) return true;
    return false;
  }
  // Travail aux postes de sa liste (vrai pour un apprenti, semblant pour un farfadet). true : occupé.
  function travailler(E, c, alea, niv, o) {
    var J = E.j[c], b = J.b, C = carteDe(E);
    if (J.tc >= 0) {
      if (E.t - J.td >= b.w) {
        // Un farfadet (robots normaux et forts) ne « finit » pas une fausse tâche sous les yeux d'un apprenti (la barre des tâches ne bougerait pas,
        // et cela se remarque) : il fait durer, puis s'en va sans finir.
        var fin = 2;
        if (J.r === FARFADET && niv >= 2 && E.R[R_BARRE] === 0 && E.R[R_MODE] === 0 && observe(E, c)) { if (E.t - J.td < b.w + 30) return true; fin = 0; }
        o.push([O_TACHE, J.tc, fin]); b.fu = niv === 1 ? 25 + alea(40) : niv === 2 ? 20 + alea(40) : 10 + alea(30); b.lr = C.postes[J.tc].s; b.p = -1;
      }
      return true;
    }
    if (b.fu > 0) { b.fu--; return true; }
    if (b.p < 0 || tacheAuPoste(E, c, b.p) < 0) b.p = prochainPoste(E, c, alea, niv);
    if (b.p < 0) return false;
    if (aller(o, C, J, C.postes[b.p].cell)) {
      if (peutTache(E, c, b.p)) { o.push([O_TACHE, b.p, 1]); b.w = dureeRobot(C.postes[b.p].g, niv, alea); }
      else if ((E.t & 31) === 0) b.p = -1;
    }
    return true;
  }
  function flaner(E, c, alea, o) {
    var J = E.j[c], b = J.b, C = carteDe(E);
    if (b.o !== B_FLANER || b.c < 0) { b.o = B_FLANER; b.c = C.salles[1 + alea(C.salles.length - 1)].cell; b.fu = 20 + alea(60); }
    if (aller(o, C, J, b.c)) { if (b.fu-- <= 0) b.c = -1; }
  }
  function grenouilleEnVue(E, c) {
    for (var k = 0; k < E.co.length; k++) if (voitPoint(E, c, E.co[k].x, E.co[k].y)) return k;
    return -1;
  }
  // Une grenouille coasse : on l'entend à travers les murs, de près.
  function grenouilleEntendue(E, c) {
    var J = E.j[c];
    for (var k = 0; k < E.co.length; k++) if (aPortee(J, E.co[k].x, E.co[k].y, ENTEND)) return k;
    return -1;
  }
  function choisirLevier(E, c) {
    var J = E.j[c], b = J.b, C = carteDe(E), moi = caseDe(C, J.x, J.y), x;
    var tA = false, tB = false;
    for (x = 0; x < E.n; x++) if (x !== c) { if (E.j[x].te === C.levA) tA = true; if (E.j[x].te === C.levB) tB = true; }
    if (b.ch < 0) {
      var dA = champ(C, C.postes[C.levA].cell)[moi], dB = champ(C, C.postes[C.levB].cell)[moi];
      b.ch = abs(dA - dB) < 6 ? ((c & 1) ? C.levA : C.levB) : dA < dB ? C.levA : C.levB;
    }
    if (J.te < 0) {
      if (b.ch === C.levA && tA && !tB) b.ch = C.levB; else if (b.ch === C.levB && tB && !tA) b.ch = C.levA;
    }
    return b.ch;
  }

  // --- Apprenti ---------------------------------------------------------------
  function cerveauApprenti(E, c, alea, niv, o) {
    var J = E.j[c], b = J.b, C = carteDe(E), x, k;
    var coupable = -1;
    for (x = 0; x < E.n; x++) if (x !== c && J.m.tm[x] >= 2 && vivant(E, x)) coupable = x;
    // 1. Une grenouille en vue : on va la signaler.
    k = grenouilleEnVue(E, c);
    if (k >= 0) {
      if (b.o !== B_CORPS) {
        b.o = B_CORPS; b.q = niv === 1 ? 12 + alea(18) : niv === 2 ? 5 + alea(8) : 2 + alea(4);
        for (x = 0; x < E.n; x++) {
          if (x === c || !voit(E, c, x) || dist2(E.j[x].x, E.j[x].y, E.co[k].x, E.co[k].y) > 640000) continue;
          var ap = apparent(E, x);
          if (ap !== c && J.m.tm[ap] !== 1) J.m.su[ap] = borne(J.m.su[ap] + 32, -100, 200);
        }
      }
      if (J.tc >= 0) o.push([O_TACHE, J.tc, 0]);
      if (b.q > 0) { b.q--; return o; }
      if (corpsProche(E, c) >= 0) o.push([O_SIGNALER]); else aller(o, C, J, caseDe(C, E.co[k].x, E.co[k].y));
      return o;
    }
    if (b.o === B_CORPS) b.o = B_RIEN;
    // 1 bis. Un coassement tout près : aller voir.
    k = grenouilleEntendue(E, c);
    if (k >= 0 && E.sab.g !== S_CHAUDRON && (niv > 1 || ((E.t >> 6) + c) % 2 === 0)) {
      if (J.tc >= 0) { if (E.t - J.td >= b.w) o.push([O_TACHE, J.tc, 2]); return o; }
      aller(o, C, J, caseDe(C, E.co[k].x, E.co[k].y));
      return o;
    }
    // 2. Sabotage : réparer.
    var g = E.sab.g;
    if (g) {
      if (b.sn !== E.sab.n) { b.sn = E.sab.n; b.ch = -1; b.sa = g === S_CHAUDRON || alea(100) < (g === S_CHANDELLES ? 45 : 55) ? 1 : 0; }
      if (b.sa) {
        var poste = g === S_CHANDELLES ? C.candelabre : g === S_HIBOUX ? C.perchoir : choisirLevier(E, c);
        if (J.tc >= 0) o.push([O_TACHE, J.tc, 0]);
        if (J.te === poste) return o;
        if (posteReparation(E, c) === poste) o.push([O_REPARER, poste, 1]); else aller(o, C, J, C.postes[poste].cell);
        return o;
      }
    }
    // 3. On sait qui est le farfadet : la cloche.
    if ((coupable >= 0 && niv >= 2) || b.o === B_CLOCHE) {
      if (J.cl > 0 && C.cloche >= 0 && E.sab.g !== S_CHAUDRON) {
        if (J.tc >= 0) o.push([O_TACHE, J.tc, 0]);
        if (peutCloche(E, c)) o.push([O_CLOCHE]); else aller(o, C, J, C.postes[C.cloche].cell);
        return o;
      }
      b.o = B_RIEN;
    }
    // 4. Les outils d'information (de temps en temps, quand on flâne).
    if (b.o === B_OUTIL) {
      if (E.sab.g === S_HIBOUX || b.p < 0) { b.o = B_RIEN; b.p = -1; return o; }
      if (aller(o, C, J, C.postes[b.p].cell)) {
        if (b.p === C.registre) {
          b.o = E.co.length > 0 && J.cl > 0 ? B_CLOCHE : B_RIEN; b.p = -1;
        } else if (!J.ou) { o.push([O_OUTIL, G_TABLEAUX]); b.fu = 50 + alea(40); }
        else if (b.fu-- <= 0) { o.push([O_OUTIL, 0]); b.o = B_RIEN; b.p = -1; }
      }
      return o;
    }
    // 5. Les tâches, puis la promenade.
    if (travailler(E, c, alea, niv, o)) return o;
    if (niv >= 2 && b.o !== B_FLANER && alea(100) < 30) {
      b.p = alea(2) && C.tableaux >= 0 ? C.tableaux : C.registre;
      if (b.p >= 0) { b.o = B_OUTIL; return o; }
    }
    flaner(E, c, alea, o);
    return o;
  }

  // --- Farfadet ---------------------------------------------------------------
  // Nombre d'apprentis (parmi ceux que le farfadet voit) qui verraient le sort jeté sur t.
  function temoins(E, c, t, vus) {
    var n = 0, C = carteDe(E), J = E.j[c], T = E.j[t];
    for (var i = 0; i < vus.length; i++) {
      var w = vus[i];
      if (w === t) continue;
      var W = E.j[w], r = rayon(E, w);
      if ((dist2(W.x, W.y, J.x, J.y) <= r * r && ligneLibre(C, E, W.x, W.y, J.x, J.y)) || (dist2(W.x, W.y, T.x, T.y) <= r * r && ligneLibre(C, E, W.x, W.y, T.x, T.y))) n++;
    }
    return n;
  }
  // Un autre apprenti que la cible a-t-il été vu par c depuis moins de d ticks ? (S'il l'a vu, il a sans doute été vu.)
  var SEUL_ATTEND = 60, SEUL_SIGNALE = 20;
  function croiseDepuisPeu(E, c, cible, d) {
    var J = E.j[c];
    for (var x = 0; x < E.n; x++) if (x !== c && x !== cible && E.j[x].v === V_VIVANT && E.j[x].r === APPRENTI && E.t - J.m.vt[x] < d) return true;
    return false;
  }
  function saboter(E, c, alea, niv, o) {
    if (E.sab.rc > 0 || E.sab.g || (E.t + c * 7) % 10 !== 0) return;
    if (alea(100) >= (niv === 1 ? 3 : niv === 2 ? 6 : 9)) return;
    var J = E.j[c], C = carteDe(E), l = [S_CHANDELLES, S_CHANDELLES, S_CHANDELLES, S_HIBOUX, S_HIBOUX, S_PORTES, S_PORTES];
    if (E.t > 900) { l.push(S_CHAUDRON, S_CHAUDRON); if (avancement(E) > 60) l.push(S_CHAUDRON, S_CHAUDRON); }
    var g = l[alea(l.length)], salle = 0;
    if (g === S_PORTES) { salle = salleEn(C, J.x, J.y); if (salle < 1 || J.v !== V_VIVANT) salle = 1 + alea(C.salles.length - 1); }
    o.push([O_SABOTER, g, salle]);
  }
  function cerveauFarfadet(E, c, alea, niv, o) {
    var J = E.j[c], b = J.b, C = carteDe(E), x, k, vus = [];
    // Dans un miroir : passer de l'autre côté, sortir quand personne ne regarde.
    if (J.mi >= 0) {
      if (b.fu > 0) { b.fu--; return o; }
      var M = C.miroirs[J.mi];
      if (!b.q && M.liens.length) { b.q = 1; b.fu = 15 + alea(30); o.push([O_MIROIR, 2, M.liens[alea(M.liens.length)]]); return o; }
      var vu = false;
      // Il ne juge que d'après ceux qu'il voit lui-même depuis le miroir.
      for (x = 0; x < E.n; x++) if (E.j[x].r === APPRENTI && voit(E, c, x) && voitPoint(E, x, J.x, J.y)) vu = true;
      if (!vu || niv === 1 || b.bl++ > 80) { o.push([O_MIROIR, 0, 0]); b.o = B_RIEN; b.bl = 0; b.q = 0; b.fu = 10; }
      return o;
    }
    for (x = 0; x < E.n; x++) if (E.j[x].r === APPRENTI && voit(E, c, x)) vus.push(x);
    var fa = compte(E, FARFADET), ap = compte(E, APPRENTI);
    // Le sort : sur un apprenti isolé. Un farfadet hésite un peu une fois son sort prêt (plus longtemps
    // au niveau facile), sauf quand un seul sort suffit à gagner.
    var decisif = fa >= ap - 1;
    // Un farfadet resté seul (robots normaux et forts) n'a personne pour le couvrir : il attend qu'aucun autre apprenti ne l'ait
    // croisé depuis quelques secondes, et « trouve » plus souvent lui-même la grenouille.
    var seul = niv >= 2 && fa === 1;
    if (J.rc > 0) b.en = 0;
    else if (!b.en) b.en = E.t + (niv === 1 ? 100 + alea(200) : niv === 2 ? 30 + alea(90) : alea(60)) * (b.f === 1 ? 1 : 2) / 2 | 0;
    if (J.rc <= 0 && vus.length && (decisif || E.t >= b.en)) {
      var cible = -1, md = 0;
      for (k = 0; k < vus.length; k++) {
        var t = vus[k], n = temoins(E, c, t, vus);
        if (n > 0 && !decisif && !(niv === 1 && n === 1 && ((E.t >> 5) + c) % 3 === 0)) continue;
        if (seul && !decisif && croiseDepuisPeu(E, c, t, SEUL_ATTEND)) continue;
        var d = dist2(J.x, J.y, E.j[t].x, E.j[t].y);
        if (cible < 0 || d < md) { cible = t; md = d; }
      }
      if (cible >= 0) {
        if (J.tc >= 0) o.push([O_TACHE, J.tc, 0]);
        if (peutSort(E, c, cible)) {
          o.push([O_SORT, cible]);
          // Et après : se signaler soi-même, filer par un miroir, ou s'éloigner.
          var m = miroirLePlusProche(E, c);
          if (niv >= 2 && alea(100) < (b.f === 1 ? 28 : 8) + (seul ? SEUL_SIGNALE : 0)) { b.o = B_SIGNALE; b.q = 12 + alea(20); }
          else if (niv >= 2 && m >= 0 && peutMiroir(E, c) && alea(100) < 60) { b.o = B_MIROIR; b.p = m; b.fu = 100; }
          else { b.o = B_FUITE; b.c = C.salles[1 + alea(C.salles.length - 1)].cell; b.fu = 60 + alea(60); }
        } else aller(o, C, J, caseDe(C, E.j[cible].x, E.j[cible].y));
        return o;
      }
    }
    if (b.o === B_SIGNALE) {
      if (b.q-- > 0) return o;
      if (corpsProche(E, c) >= 0) { o.push([O_SIGNALER]); return o; }
      b.o = B_FUITE; b.c = C.salles[1 + alea(C.salles.length - 1)].cell; b.fu = 60;
    }
    if (b.o === B_MIROIR) {
      if (b.fu-- <= 0 || !peutMiroir(E, c)) b.o = B_RIEN;
      else {
        if (aller(o, C, J, C.miroirs[b.p].cell) || miroirProche(E, c) === b.p) { o.push([O_MIROIR, 1, b.p]); b.q = 0; b.fu = 15 + alea(25); b.bl = 0; }
        return o;
      }
    }
    if (b.o === B_FUITE) {
      if (b.fu-- <= 0 || aller(o, C, J, b.c)) b.o = B_RIEN;
      else return o;
    }
    // Une grenouille en vue : la signaler si des apprentis regardent (faire l'innocent).
    k = grenouilleEnVue(E, c);
    if (k >= 0 && vus.length && (niv >= 2 || alea(100) < 3)) {
      if (corpsProche(E, c) >= 0) o.push([O_SIGNALER]); else aller(o, C, J, caseDe(C, E.co[k].x, E.co[k].y));
      return o;
    }
    saboter(E, c, alea, niv, o);
    // Le chaudron déborde : faire semblant d'y courir.
    if (E.sab.g === S_CHAUDRON) {
      if (J.tc >= 0) o.push([O_TACHE, J.tc, 0]);
      aller(o, C, J, C.postes[(c & 1) ? C.levA : C.levB].cell);
      return o;
    }
    // Le sort est prêt : aller là où l'on a vu quelqu'un.
    if (b.o === B_CHASSE) {
      if (b.fu-- <= 0 || aller(o, C, J, b.c)) b.o = B_RIEN;
      else return o;
    }
    if (J.rc <= 20 && J.tc < 0 && alea(100) < (niv === 1 ? 2 : 5)) {
      var qui = -1, quand = -9999;
      for (x = 0; x < E.n; x++) if (vivant(E, x) && E.j[x].r === APPRENTI && J.m.vt[x] > quand && J.m.vs[x] > 0) { qui = x; quand = J.m.vt[x]; }
      if (qui >= 0) { b.o = B_CHASSE; b.c = C.salles[J.m.vs[qui]].cell; b.fu = 120; return o; }
    }
    // Sinon : faire semblant de travailler.
    if (travailler(E, c, alea, niv, o)) return o;
    flaner(E, c, alea, o);
    return o;
  }
  function miroirLePlusProche(E, c) {
    var J = E.j[c], C = carteDe(E), moi = caseDe(C, J.x, J.y), m = -1, md = 14;
    for (var k = 0; k < C.miroirs.length; k++) {
      var d = champ(C, C.miroirs[k].cell)[moi];
      if (d >= 0 && d < md) { m = k; md = d; }
    }
    return m;
  }

  // --- Esprit -----------------------------------------------------------------
  function cerveauEsprit(E, c, alea, niv, o) {
    var J = E.j[c];
    if (J.r === FARFADET) { if (E.R[R_MODE] === 0) saboter(E, c, alea, niv, o); return o; }
    travailler(E, c, alea, niv, o);
    return o;
  }

  // --- Cache-cache --------------------------------------------------------------
  function cerveauCache(E, c, alea, niv, o) {
    var J = E.j[c], b = J.b, C = carteDe(E), x, far = -1;
    for (x = 0; x < E.n; x++) if (E.j[x].r === FARFADET && vivant(E, x)) far = x;
    if (far >= 0 && voit(E, c, far) && (niv > 1 || ((E.t >> 4) + c) % 3 !== 0)) {
      // Fuir : la salle la plus loin du farfadet, pas trop loin de soi.
      if (b.o !== B_FUITE || b.fu-- <= 0) {
        var fF = champ(C, caseDe(C, E.j[far].x, E.j[far].y)), fM = champ(C, caseDe(C, J.x, J.y)), m = -1, ms = -9999;
        for (var s = 1; s < C.salles.length; s++) {
          var cell = C.salles[s].cell, sc = fF[cell] * 2 - fM[cell] * 3 + alea(6);
          if (fM[cell] >= fF[cell]) sc -= 60;
          if (fF[cell] < 7) sc -= 40;                      // jamais une salle où le chasseur arrive en trois pas
          if (sc > ms) { ms = sc; m = cell; }
        }
        b.o = B_FUITE; b.c = m; b.fu = 25;
      }
      if (J.tc >= 0) o.push([O_TACHE, J.tc, 0]);
      aller(o, C, J, b.c);
      return o;
    }
    if (b.o === B_FUITE) { if (b.fu-- > 0 && !aller(o, C, J, b.c)) return o; b.o = B_RIEN; }
    if (travailler(E, c, alea, niv, o)) return o;
    flaner(E, c, alea, o);
    return o;
  }
  function cerveauChasseur(E, c, alea, niv, o) {
    var J = E.j[c], b = J.b, C = carteDe(E), x, cible = -1, md = 0;
    if (E.gel > 0) return o;
    for (x = 0; x < E.n; x++) {
      if (E.j[x].r !== APPRENTI || !voit(E, c, x)) continue;
      var d = dist2(J.x, J.y, E.j[x].x, E.j[x].y);
      if (cible < 0 || d < md) { cible = x; md = d; }
    }
    if (cible >= 0) {
      if (peutSort(E, c, cible)) o.push([O_SORT, cible]);
      else aller(o, C, J, caseDe(C, E.j[cible].x, E.j[cible].y));
      b.o = B_CHASSE; b.c = caseDe(C, E.j[cible].x, E.j[cible].y); b.fu = 30;
      return o;
    }
    if (b.o === B_CHASSE && b.c >= 0) { if (b.fu-- > 0 && !aller(o, C, J, b.c)) return o; b.o = B_RIEN; b.c = -1; }
    // Patrouille : les postes de tâche de la carte (connus de tous ; niveaux 2 et 3), sinon une salle au hasard.
    if (b.o !== B_FLANER || b.c < 0) {
      var l = [];
      if (niv >= 2) for (var k = 0; k < C.postes.length; k++) if (C.postes[k].g < G_CLOCHE) l.push(C.postes[k].cell);
      b.o = B_FLANER; b.c = l.length && alea(100) < (niv === 3 ? 80 : 45) ? l[alea(l.length)] : C.salles[1 + alea(C.salles.length - 1)].cell; b.fu = niv === 1 ? 20 + alea(30) : 4 + alea(10);
    }
    if (aller(o, C, J, b.c)) { if (b.fu-- <= 0) b.c = -1; }
    return o;
  }

  // --- Réunion : parler, écouter, voter ---------------------------------------
  function meilleurSuspect(E, c) {
    var J = E.j[c], m = -1, ms = -999;
    for (var x = 0; x < E.n; x++) {
      if (x === c || !vivant(E, x) || J.m.tm[x] === 1) continue;
      if (J.m.su[x] > ms) { ms = J.m.su[x]; m = x; }
    }
    return m;
  }
  function prevoir(b, quand, f, p1, p2) {
    b.s.push([quand, f, p1 || 0, p2 || 0]);
    b.s.sort(function (u, v) { return u[0] - v[0]; });
  }
  function discours(E, c, alea, niv) {
    var J = E.j[c], b = J.b, re = E.reu, C = carteDe(E), x, t = 15 + alea(55);
    var dis = function (f, p1, p2) { prevoir(b, t, f, p1, p2); t += 22 + alea(45); };
    b.s = []; b.ch = -1;
    if (J.r === APPRENTI) {
      var coupable = -1;
      for (x = 0; x < E.n; x++) if (x !== c && J.m.tm[x] >= 2 && vivant(E, x)) coupable = x;
      if (re.par === c && re.co >= 0) dis(F_CORPS, re.sa);
      if (coupable >= 0) { dis(J.m.tm[coupable] === 3 ? F_ACCUSE_MIROIR : F_ACCUSE_SORT, coupable); dis(F_VOTE_POUR, coupable); return; }
      if (niv >= 2 || alea(2)) dis(F_J_ETAIS, J.sr);
      var s = meilleurSuspect(E, c);
      if (s >= 0 && J.m.su[s] >= 28) {
        if (re.co >= 0 && re.sa > 0 && J.m.vs[s] === re.sa && J.m.vt[s] >= re.t0 - 200) dis(F_J_AI_VU, s, re.sa);
        dis(F_SUSPECT, s);
      }
      for (x = 0; x < E.n; x++) if (x !== c && vivant(E, x) && J.m.tm[x] === 1 && alea(2)) { dis(F_INNOCENT, x); break; }
      for (x = 0; x < E.n; x++) if (x !== c && vivant(E, x) && J.m.vt[x] >= re.t0 - 40 && J.m.su[x] < 20 && alea(3) === 0) { dis(F_AVEC, x); break; }
      if (b.s.length <= 1 && alea(2)) dis(re.co >= 0 ? F_PERSONNE : F_PASSER);
      if (niv === 1 && b.s.length > 2) b.s.length = 2;
      return;
    }
    // Farfadet : un alibi, parfois un coupable tout trouvé.
    var app = [], complice = -1;
    for (x = 0; x < E.n; x++) if (x !== c && vivant(E, x)) { if (E.j[x].r === APPRENTI) app.push(x); else complice = x; }
    var ailleurs = J.sr;
    if (re.co >= 0 && J.sr === re.sa && re.par !== c) ailleurs = b.lr > 0 && b.lr !== re.sa ? b.lr : 1 + ((re.sa + alea(C.salles.length - 2)) % (C.salles.length - 1));
    if (re.par === c && re.co >= 0) { dis(F_CORPS, re.sa); if (alea(2)) dis(F_PERSONNE); }
    else dis(F_J_ETAIS, ailleurs);
    var envie = b.f === 1 ? 75 : b.f === 0 ? 30 : 15;
    if (niv === 1) envie >>= 1;
    if (app.length && alea(100) < envie) {
      var y = re.co >= 0 && niv >= 2 && re.par !== c && E.j[re.par].r === APPRENTI && vivant(E, re.par) && alea(100) < 40 ? re.par : app[alea(app.length)];
      if (re.co >= 0 && re.sa > 0 && alea(2)) dis(F_J_AI_VU, y, re.sa);
      dis(F_SUSPECT, y);
      b.ch = y;
    }
    if (complice >= 0 && alea(100) < 18) dis(F_AVEC, complice);
  }
  function reagir(E, c, alea, niv, d) {
    var J = E.j[c], b = J.b, re = E.reu, s = d[0], f = d[1], a = d[2];
    if (s === c || E.j[s].v !== V_VIVANT || re.ph !== RE_DEBAT) return;
    var t = re.t + 10 + alea(28);
    if ((f === F_ACCUSE_SORT || f === F_ACCUSE_MIROIR || f === F_SUSPECT || f === F_VOTE_POUR) && a === c) {
      if (!(b.km & (1 << s))) {
        b.km |= 1 << s;
        var ment = alea(3) > 0;
        prevoir(b, t, ment ? F_MENT : F_PAS_MOI, ment ? s : 0);
        if (J.r === FARFADET ? niv >= 2 : J.m.su[s] >= 40) prevoir(b, t + 20 + alea(20), F_SUSPECT, s);
      }
      return;
    }
    if (f === F_OU_ETAIS && a === c) { prevoir(b, t, F_J_ETAIS, J.r === FARFADET && J.sr === re.sa && re.co >= 0 && b.lr > 0 ? b.lr : J.sr); return; }
    if ((f === F_VOTE_POUR || f === F_ACCUSE_SORT || f === F_ACCUSE_MIROIR) && a !== c && !b.fu) {
      var daccord = J.r === FARFADET ? E.j[a].r === APPRENTI && alea(100) < 55 : (b.f === 2 && J.m.su[a] >= 15) || J.m.tm[a] >= 2;
      if (daccord) { b.fu = 1; prevoir(b, t, F_D_ACCORD, s); if (J.r === FARFADET) b.ch = a; }
      else if (J.r === FARFADET && E.j[a].r === FARFADET && niv <= 2 && alea(100) < 30) { b.fu = 1; prevoir(b, t, F_MENT, s); }
    }
  }
  function choisirVote(E, c, alea, niv) {
    var J = E.j[c], b = J.b, x, acc = accusations(E), m = -1, ms = -999;
    if (J.r === APPRENTI) {
      for (x = 0; x < E.n; x++) if (x !== c && vivant(E, x) && J.m.tm[x] >= 2) return x;
      for (x = 0; x < E.n; x++) {
        if (x === c || !vivant(E, x) || J.m.tm[x] === 1) continue;
        var s = J.m.su[x] + acc[x] * (b.f === 2 ? 10 : 5) + (niv === 1 ? alea(41) - 20 : niv === 2 ? alea(17) - 8 : 0);
        if (s > ms) { ms = s; m = x; }
      }
      var seuil = (b.f === 0 ? 40 : b.f === 1 ? 24 : 30) - (niv === 3 ? 4 : 0);
      // Urgence : au prochain sort les farfadets seront aussi nombreux ; il faut renvoyer quelqu'un.
      var viv = 0, reste = E.nf;
      for (x = 0; x < E.n; x++) { if (vivant(E, x)) viv++; else if (E.j[x].v === V_RENVOYE && E.j[x].r === FARFADET && E.R[R_REVELER]) reste--; }
      if (viv <= 2 * reste + 1 && (niv >= 2 || alea(2))) seuil = -200;
      return m >= 0 && ms >= seuil ? m : CAMPS;
    }
    var complice = -1, app = [];
    for (x = 0; x < E.n; x++) {
      if (x === c || !vivant(E, x)) continue;
      if (E.j[x].r === FARFADET) { complice = x; continue; }
      app.push(x);
      if (acc[x] > ms) { ms = acc[x]; m = x; }
    }
    if (complice >= 0 && acc[complice] >= 4 && niv === 3 && alea(2)) return complice;
    if (m >= 0 && ms >= 1 && alea(100) < 85) return m;
    if (b.ch >= 0 && vivant(E, b.ch) && alea(100) < 60) return b.ch;
    if (app.length && alea(100) < 25) return app[alea(app.length)];
    return CAMPS;
  }
  function cerveauReunion(E, c, alea, niv) {
    var re = E.reu, J = E.j[c], b = J.b, o = [];
    if (re.ph === RE_ANNONCE || re.ph === RE_VERDICT) return o;
    if (J.v !== V_VIVANT) {
      if (b.pl !== re.id) { b.pl = re.id; b.s = alea(3) === 0 ? [[40 + alea(200), G_BRAVO + alea(4), 0, 0]] : []; }
      if (re.ph === RE_DEBAT && b.s.length && re.t >= b.s[0][0] && J.np > 0) { var g = b.s.shift(); o.push([O_DIRE, g[1], 0, 0]); }
      return o;
    }
    if (b.pl !== re.id) {
      b.pl = re.id; b.li = 0; b.km = 0; b.fu = 0;
      discours(E, c, alea, niv);
      b.vt = 15 + alea(niv === 1 ? 110 : 75);
      b.q = 60 + alea(60);
    }
    while (b.li < re.dit.length) reagir(E, c, alea, niv, re.dit[b.li++]);
    if (re.ph === RE_DEBAT) {
      if (b.s.length && re.t >= b.s[0][0]) {
        var p = b.s.shift();
        if (J.np > 0) o.push([O_DIRE, p[1], p[2], p[3]]);
        if (!b.s.length && b.q < re.t + 25) b.q = re.t + 25 + alea(30);
      } else if (!b.s.length && !J.pr && re.t >= b.q) o.push([O_PRET]);
    } else if (re.ph === RE_VOTE && J.vo === -2 && re.t >= b.vt) o.push([O_VOTER, choisirVote(E, c, alea, niv)]);
    return o;
  }
