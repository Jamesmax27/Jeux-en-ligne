  // =============================================================================================
  // Robots : ils pensent et bougent dans pas() (bot() ne renvoie rien) avec la même physique que les
  // joueurs. Ils voient par lancer de rayons, visent avec une erreur qui dépend du niveau, réagissent
  // plus ou moins vite, choisissent le rayon ou la boule, font des pas de côté et des sauts, ramassent
  // les bonus et suivent l'objectif de la règle (drapeau, zones).
  // =============================================================================================

  var NIV = [null,
    // facile
    { reaction: 13, tour: 0.12, bruit: 0.085, voit: 55, saute: 0.012, esquive: 0.25, boule: 0.2, avance: 0, tete: 0 },
    // moyen
    { reaction: 7, tour: 0.2, bruit: 0.042, voit: 75, saute: 0.035, esquive: 0.6, boule: 0.35, avance: 0.6, tete: 0.1 },
    // difficile
    { reaction: 3, tour: 0.32, bruit: 0.02, voit: 95, saute: 0.06, esquive: 0.9, boule: 0.45, avance: 1, tete: 0.25 }
  ];

  // débutant : adversaires des premiers défis (DEFIS[].doux), jamais en ligne ni en partie libre
  var NIV_DEBUTANT = { reaction: 18, tour: 0.1, bruit: 0.12, voit: 45, saute: 0.008, esquive: 0.15, boule: 0.15, avance: 0, tete: 0 };
  function profilRobot(etat, c, niv) {
    if (niv === 1 && etat.df && DEFIS[etat.df - 1].doux && etat.eq[c] !== etat.eq[0]) return NIV_DEBUTANT;
    return NIV[niv] || NIV[2];
  }

  function nouvelleIA() {
    return { c: -1, r: 0, vu: 999, lx: 0, ly: 0, lz: 0, ch: [], pi: 0, but: -1, rc: 0, bl: 0, px: 0, pz: 0, es: 1, et: 0, ex: 0, ey: 0, ec: 0, mo: 0, sj: 0, vol: 0, pr: -1, ro: 0 };
  }

  var VR = [0, 0, 0];
  var MV = [0, 0];

  function pasRobots(etat, A, alea) {
    var n = etat.p.length, nav = null, sens = (etat.k | 0) & 1;
    // ordre alterné d'un tick à l'autre : le robot qui joue après les autres voit leurs nouvelles positions
    for (var r = 0; r < n; r++) {
      var c = sens ? n - 1 - r : r;
      var niv = etat.ctl[c];
      if (niv === 0) continue;
      var p = etat.p[c];
      if (p.v <= 0) continue;
      if (!p.ia) p.ia = nouvelleIA();
      if (!nav) nav = navDe(A);
      var N = profilRobot(etat, c, niv), ia = p.ia, k = etat.k | 0;
      if (ia.r > 0) ia.r--;
      if (ia.vu < 999) ia.vu++;
      if (k % 3 === 0) percevoir(etat, A, c, N, alea);
      // bruit de visée renouvelé
      if (--ia.ec <= 0) {
        ia.ec = 8 + alea(10);
        var cible = ia.c >= 0 ? etat.p[ia.c] : null, vitesseCible = cible ? F.sqrt(cible.vx * cible.vx + cible.vz * cible.vz) : 0;
        var amp = N.bruit * (1 + vitesseCible / 12);
        ia.ex = (alea(2001) - 1000) / 1000 * amp;
        ia.ey = (alea(2001) - 1000) / 1000 * amp * 0.7;
      }
      viserEtTirer(etat, A, c, N, alea);
      deplacer(etat, A, nav, c, N, alea);
    }
  }

  // --- Perception --------------------------------------------------------------------------
  function percevoir(etat, A, c, N, alea) {
    var p = etat.p[c], ia = p.ia, ex = p.x, ey = p.y + R.oeil, ez = p.z, best = -1, bd = INF;
    for (var j = 0; j < etat.p.length; j++) {
      if (!ennemis(etat, c, j)) continue;
      var q = etat.p[j];
      if (q.v <= 0) continue;
      var portee = q.bo[B_INVISIBLE] > 0 ? R.robotVoitInvisible : N.voit, d2 = dist2(ex, ey, ez, q.x, q.y + 1.1, q.z);
      if (d2 > portee * portee) continue;
      // ce qu'il voit : devant lui (cône large), ou tout près, ou celui qui vient de le toucher
      var dl = abs(angleNorm(lacetDe(q.x - p.x, q.z - p.z) - p.l));
      if (dl > 1.6 && d2 > 6 * 6 && !(p.dt === j && (etat.k | 0) - p.dk < 30)) continue;
      if (!vueLibreP(A, etat.po, ex, ey, ez, q.x, q.y + 1.1, q.z)) continue;
      var score = d2 + (j === ia.c ? -60 : 0) + (q.dra >= 0 ? -400 : 0);
      if (score < bd) { bd = score; best = j; }
    }
    if (best >= 0) {
      if (best !== ia.c || ia.vu > 20) ia.r = N.reaction + alea(4);
      ia.c = best; ia.vu = 0;
      var t = etat.p[best];
      ia.lx = t.x; ia.ly = t.y; ia.lz = t.z;
    } else if (ia.vu > 6) {
      ia.c = -1;
      // touché sans voir : il se tourne vers le tireur
      if (p.dt >= 0 && (etat.k | 0) - p.dk < 20 && etat.p[p.dt].v > 0) {
        var a = etat.p[p.dt];
        ia.lx = a.x; ia.ly = a.y; ia.lz = a.z; ia.vu = 0;
      }
    }
  }

  // --- Visée et tir ------------------------------------------------------------------------
  function viserEtTirer(etat, A, c, N, alea) {
    var p = etat.p[c], ia = p.ia, ox = p.x, oy = p.y + R.oeil, oz = p.z;
    var cible = ia.c >= 0 && ia.vu === 0 ? etat.p[ia.c] : null;
    var veutL, veutT;
    if (cible && cible.v > 0) {
      var d = F.sqrt(dist2(ox, oy, oz, cible.x, cible.y + 1.0, cible.z));
      var avance = d / R.bouleVitesse * N.avance;
      var tx = cible.x + cible.vx * avance * 0.25, ty = cible.y + (alea(100) < N.tete * 100 ? 1.55 : 1.0), tz = cible.z + cible.vz * avance * 0.25;
      veutL = lacetDe(tx - ox, tz - oz) + ia.ex;
      veutT = tangageDe(tx - ox, ty - oy, tz - oz) + ia.ey;
      p.l = tournerVers(p.l, veutL, N.tour);
      p.t = tournerVers(p.t, borne(veutT, -1.5, 1.5), N.tour * 0.8);
      if (ia.r > 0 || etat.ph === 1) return;
      var ecart = abs(angleNorm(p.l - veutL)) + abs(p.t - veutT);
      if (ecart > 0.18) return;
      // boule : de près, ou sur une cible plus basse (éclats) ; sinon rayon
      var prendBoule = p.r2 <= 0 && (d < 11 || cible.y < p.y - 1.5) && alea(1000) < N.boule * 1000;
      if (prendBoule) {
        // la boule vise les pieds de la cible, en avance sur sa course
        var tb = d / R.bouleVitesse * N.avance;
        var bx = cible.x + cible.vx * tb, by = cible.y + 0.3, bz = cible.z + cible.vz * tb;
        p.r2 = R.bouleRecharge; p.pr = 0;
        lancerBoule(etat, A, c, ox, oy, oz, lacetDe(bx - ox, bz - oz) + ia.ex, tangageDe(bx - ox, by - oy, bz - oz) + ia.ey);
      } else if (p.r1 <= 0) tirerRayonRobot(etat, A, c);
    } else {
      // pas de cible : il regarde où il va (ou vers le dernier endroit où il a vu un ennemi)
      if (ia.vu < 60) { veutL = lacetDe(ia.lx - ox, ia.lz - oz); veutT = 0; }
      else { var v2 = p.vx * p.vx + p.vz * p.vz; veutL = v2 > 1 ? lacetDe(p.vx, p.vz) : p.l; veutT = 0; }
      p.l = tournerVers(p.l, veutL, N.tour * 0.7);
      p.t = tournerVers(p.t, veutT, N.tour * 0.5);
    }
  }

  // Le rayon d'un robot part vraiment dans la direction où il vise : il touche s'il vise juste.
  function tirerRayonRobot(etat, A, c) {
    var p = etat.p[c], ox = p.x, oy = p.y + R.oeil, oz = p.z;
    p.r1 = R.rayonRecharge; p.pr = 0;
    versDe(p.l, p.t, VR);
    var mur = rayonPortes(A, etat.po, ox, oy, oz, VR[0], VR[1], VR[2], rayon(A, ox, oy, oz, VR[0], VR[1], VR[2], R.portee)), best = mur, qui = -1, zone = 0;
    for (var j = 0; j < etat.p.length; j++) {
      if (j === c || !ennemis(etat, c, j)) continue;
      var q = etat.p[j];
      if (q.v <= 0) continue;
      var h = rayonPilote(q.x, q.y, q.z, ox, oy, oz, VR[0], VR[1], VR[2], best);
      if (h && h[0] < best) { best = h[0]; qui = j; zone = h[1]; }
    }
    if (qui >= 0) etat.cp.push([c, qui, zone ? R.rayonTete : R.rayonDegats, 1, zone]);
    sortie('rayon', c, ox, oy, oz, ox + VR[0] * best, oy + VR[1] * best, oz + VR[2] * best);
  }

  // --- But du moment -------------------------------------------------------------------------
  // Renvoie un point de navigation (ou −1) selon la règle, la santé, les bonus et ce qu'il sait.
  function choisirBut(etat, A, nav, c, alea) {
    var p = etat.p[c], ia = p.ia, e = etat.eq[c], i, best = -1, bd = INF, ob, d;
    // porteur du drapeau : à la base
    if (etat.rg === RG_DRAP && p.dra >= 0) return plusProche(A, nav, A.drap[e & 1].x, A.drap[e & 1].y, A.drap[e & 1].z, 4, true);
    // blessé : soins
    if (p.v < 55) for (i = 0; i < A.obj.length; i++) {
      ob = A.obj[i];
      if (etat.o[i] > 0 || (ob.t !== 'sante' && ob.t !== 'mega')) continue;
      d = dist2(p.x, p.y, p.z, ob.x, ob.y, ob.z);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0 && bd < 30 * 30) return plusProche(A, nav, A.obj[best].x, A.obj[best].y, A.obj[best].z, 3, true);
    if (etat.rg === RG_DRAP) {
      // rôle : un seul défenseur par équipe (le 2e de l'équipe), les autres attaquent
      var rang = 0;
      for (i = 0; i < c; i++) if (etat.eq[i] === e) rang++;
      ia.ro = rang === 1 ? 1 : 0;
      var mien = etat.dr[e & 1], sien = etat.dr[1 - (e & 1)], bse = A.drap[e & 1];
      // notre drapeau enlevé : le défenseur (et deux attaquants sur trois) poursuit le porteur ou va le rendre
      if (mien.e !== 0 && (ia.ro === 1 || alea(3) !== 0)) return plusProche(A, nav, mien.x, mien.y, mien.z, 4, true);
      // leur drapeau porté par un des nôtres : on l'escorte vers notre base
      if (sien.e === 1 && ia.ro === 0) {
        var por = etat.p[sien.c];
        if (por && por.v > 0) return plusProche(A, nav, por.x + (alea(7) - 3), por.y, por.z + (alea(7) - 3), 4, true);
      }
      if (ia.ro === 0 || sien.e === 2) return plusProche(A, nav, sien.x, sien.y, sien.z, 4, true);
      // défenseur : autour de sa base
      return plusProche(A, nav, bse.x + (alea(13) - 6), bse.y, bse.z + (alea(13) - 6), 4, true);
    }
    if (etat.rg === RG_ZONE) {
      var zb = -1;
      bd = INF;
      for (i = 0; i < etat.zn.length; i++) {
        if (etat.zn[i].e === e) continue;
        var Z = A.zones[i];
        d = dist2(p.x, p.y, p.z, Z.x, Z.y, Z.z) + ((c + i) % etat.zn.length) * 120;
        if (d < bd) { bd = d; zb = i; }
      }
      if (zb < 0) zb = (c + ((etat.k | 0) >> 9)) % etat.zn.length;
      var Zb = A.zones[zb], rz = Zb.r * 0.6, rr = Zb.r > 4 ? Zb.r : 4;
      var pz = plusProche(A, nav, Zb.x + (alea(21) - 10) / 10 * rz, Zb.y, Zb.z + (alea(21) - 10) / 10 * rz, rr, true);
      return pz >= 0 ? pz : plusProche(A, nav, Zb.x, Zb.y, Zb.z, rr + 1, true);
    }
    // éliminations : le dernier ennemi aperçu, un bonus, ou un point au hasard
    if (ia.vu < 100) return plusProche(A, nav, ia.lx, ia.ly, ia.lz, 4, true);
    if (alea(2) === 0) {
      var dispo = [];
      for (i = 0; i < A.obj.length; i++) if (etat.o[i] === 0 && (etat.bn || A.obj[i].t === 'sante' || A.obj[i].t === 'mega' || A.obj[i].t === 'armure')) dispo.push(i);
      if (dispo.length) { ob = A.obj[dispo[alea(dispo.length)]]; return plusProche(A, nav, ob.x, ob.y, ob.z, 3, true); }
    }
    var ap = A.app[alea(A.app.length)];
    return plusProche(A, nav, ap.x, ap.y, ap.z, 3, true);
  }

  // --- Déplacement ---------------------------------------------------------------------------
  // Y a-t-il du sol devant (x, z) ? (ne pas tomber dans le vide pendant un combat)
  function solDevant(A, p, mx, mz) {
    var x = p.x + mx * 1.3, z = p.z + mz * 1.3, y = solSous(A, x, p.y + 0.6, z, 3.5, 0.2, 0.15);
    if (y <= -INF) return false;
    return !(A.dangers.length && dangerEn(A, x, y, z) >= 0);                // ni vide ni lave
  }

  // A-t-il une mission qui passe avant le duel ? porteur du drapeau, attaquant ou poursuivant, robot qui va
  // prendre une zone (sur une zone qu'il tient déjà, il se bat).
  function mission(etat, c) {
    var p = etat.p[c], ia = p.ia, e = etat.eq[c] & 1;
    if (etat.rg === RG_DRAP) {
      if (p.dra >= 0) return true;
      var mien = etat.dr[e], sien = etat.dr[1 - e];
      if (mien.e !== 0) return (c & 1) === 0;          // la moitié des robots poursuit sans s'arrêter
      return ia.ro === 0 && sien.e !== 1;
    }
    if (etat.rg === RG_ZONE) {
      var A = areneDe(etat);
      for (var i = 0; i < etat.zn.length; i++) {
        var Z = A.zones[i];
        if (dist2h(p.x, p.z, Z.x, Z.z) < Z.r * Z.r && p.y > Z.y - 1.5 && p.y < Z.y + 3) return false;
      }
      return (c & 1) === 0;
    }
    return false;
  }

  function poursuite(etat, c) {
    if (etat.rg !== RG_DRAP) return false;
    var e = etat.eq[c] & 1;
    return etat.dr[e].e === 1 || etat.dr[1 - e].e === 1;
  }

  function deplacer(etat, A, nav, c, N, alea) {
    var p = etat.p[c], ia = p.ia, k = etat.k | 0, mx = 0, mz = 0, saut = 0;
    var vit = p.bo[B_VITESSE] > 0 ? R.vitesseBonus : 1;
    var combat = ia.c >= 0 && ia.vu === 0 && etat.p[ia.c].v > 0 && etat.ph !== 1;
    var cible = combat ? etat.p[ia.c] : null, dC = combat ? F.sqrt(dist2h(p.x, p.z, cible.x, cible.z)) : 0;
    if (ia.vol) {
      // lancé par un tremplin : on se laisse porter
      if (p.s) ia.vol = 0;
    } else if (combat && dC < 24 && !mission(etat, c)) {
      // combat : pas de côté, distance gardée, sauts
      if (--ia.et <= 0) { ia.et = 10 + alea(30); if (alea(1000) < N.esquive * 1000) ia.es = -ia.es; }
      var ux = (cible.x - p.x) / (dC || 1), uz = (cible.z - p.z) / (dC || 1);
      var loin = dC > 14 ? 0.7 : dC < 7 ? -0.6 : 0;
      mx = -uz * ia.es + ux * loin; mz = ux * ia.es + uz * loin;
      var nm = F.sqrt(mx * mx + mz * mz);
      if (nm > 0.01) { mx /= nm; mz /= nm; }
      if (!solDevant(A, p, mx, mz)) {
        ia.es = -ia.es; mx = -uz * ia.es; mz = ux * ia.es;
        if (!solDevant(A, p, mx, mz)) { mx = 0; mz = 0; }
      }
      if (p.s && alea(1000) < N.saute * 1000) saut = 1;
      else if (!p.s && !p.d2 && p.vy < 0 && alea(1000) < N.saute * 300) saut = 1;
      ia.ch = []; ia.pi = 0;
    } else {
      // suivre le chemin vers le but
      --ia.rc;
      if ((ia.pi >= ia.ch.length && ia.rc < 45) || ia.rc <= 0) {
        var dep = plusProche(A, nav, p.x, p.y, p.z, 3);
        if (ia.pi >= ia.ch.length || ia.but < 0 || alea(4) === 0) ia.but = choisirBut(etat, A, nav, c, alea);
        var sp = p.dra >= 0;                                     // porteur : chemin sans portail
        var ch = dep >= 0 && ia.but >= 0 ? chemin(nav, dep, ia.but, sp) : null;
        if (!ch || !ch.length) { ia.but = choisirBut(etat, A, nav, c, alea); ch = dep >= 0 && ia.but >= 0 ? chemin(nav, dep, ia.but, sp) : null; }
        ia.ch = ch || []; ia.pi = 0; ia.pr = dep; ia.sj = 0;
        // sans chemin (point isolé, en l'air) : nouvel essai dans 0,5 s ; sinon dans 2,5 à 4 s
        ia.rc = ia.ch.length ? (poursuite(etat, c) ? 14 + alea(8) : 50 + alea(30)) : 55;
        ia.mo = ia.ch.length ? manoeuvre(nav, dep, ia.ch[0]) : 0;
        if (ia.mo < 0) ia.mo = 0;
        // sans chemin : quelques pas vers le centre de l'arène, pour sortir d'un recoin
        if (!ia.ch.length) { ia.lx = 0; ia.lz = 0; }
      }
      if (ia.pi < ia.ch.length) {
        var P = nav.P[ia.ch[ia.pi]];
        var d = viser(p, P.x, P.z, MV);
        mx = MV[0]; mz = MV[1];
        if ((ia.mo === L_SAUT || ia.mo === L_DOUBLE) && !ia.sj && p.s) { saut = 1; ia.sj = 1; }
        else if (ia.mo === L_DOUBLE && !p.s && !p.d2 && p.vy < 1.5) saut = 1;
        // en mission sous le feu (porteur, attaquant) : il zigzague et saute sans quitter son chemin
        if (combat && dC < 24 && !ia.vol && ia.mo !== L_SAUT && ia.mo !== L_DOUBLE && ia.mo !== L_TREMPLIN && !P.special) {
          if (--ia.et <= 0) { ia.et = 8 + alea(16); ia.es = -ia.es; }
          var zx = mx - mz * ia.es * 0.6, zz = mz + mx * ia.es * 0.6, zn = F.sqrt(zx * zx + zz * zz);
          if (zn > 0.01) { zx /= zn; zz /= zn; if (solDevant(A, p, zx, zz)) { mx = zx; mz = zz; } }
          if (!saut && p.s && abs(P.y - p.y) < 0.5 && alea(1000) < N.saute * 600) saut = 1;
        }
        var atteint = d < (P.special ? 1.0 : 0.75) && p.y > P.y - 1.2 && p.y < P.y + 1.6;
        if (atteint) {
          ia.pr = ia.ch[ia.pi]; ia.pi++; ia.sj = 0;
          ia.mo = ia.pi < ia.ch.length ? manoeuvre(nav, ia.pr, ia.ch[ia.pi]) : 0;
          if (ia.mo < 0) { ia.rc = 0; ia.mo = 0; }
        }
      }
    }
    var ax = p.x, ay = p.y, az = p.z;
    var ev = mouvoir(A, p, mx, mz, saut, TICK, vit);
    // le drapeau ne passe pas les portails : il tombe à l'entrée
    if ((ev & 2) && p.dra >= 0) {
      var nx = p.x, ny = p.y, nz = p.z;
      p.x = ax; p.y = ay; p.z = az; lacherDrapeau(etat, A, c, false); p.x = nx; p.y = ny; p.z = nz;
    }
    if (ev & 33) { ia.vol = 1; ia.rc = 0; ia.pi = ia.ch.length; }      // tremplin, ascenseur : il se laisse porter
    if (ev & 2) { ia.rc = 0; ia.pi = ia.ch.length; sortie('portail', c, p.x, p.y, p.z); }
    if (ev & 12) sortie('saut', c, ev & 8 ? 2 : 1);
    // coincé ? (moins de 0,8 m en 1,5 s hors combat)
    if ((k + c) % 30 === 0) {
      if (!combat && !ia.vol && dist2h(p.x, p.z, ia.px, ia.pz) < 0.8 * 0.8) {
        ia.bl++;
        if (ia.bl >= 2) { ia.rc = 0; if (p.s) { p.vy = R.saut; p.s = 0; } }
        if (ia.bl >= 4) { ia.but = -1; ia.bl = 0; }
      } else ia.bl = 0;
      ia.px = p.x; ia.pz = p.z;
    }
  }
