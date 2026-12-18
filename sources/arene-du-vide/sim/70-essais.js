  // =============================================================================================
  // Ordres d'essai (robot de contrôle du site) : ce qu'enverrait l'appareil d'un vrai joueur, sans
  // toucher à l'état. Le corps avance de 0,3 s vers un point de navigation voisin (ordre BOUGER),
  // puis tire sur l'ennemi visible le plus proche, avec une visée imparfaite.
  // =============================================================================================

  var MV2 = [0, 0], VE = [0, 0, 0];
  function ordresEssai(etat, camp, alea, paisible) {
    var p = etat.p[camp];
    if (!p || p.v <= 0 || etat.res) return [];
    var A = areneDe(etat), nav = navDe(A), o = [], i;
    var c = { x: p.x, y: p.y, z: p.z, vx: p.vx, vy: p.vy, vz: p.vz, s: p.s, d2: p.d2, l: p.l, pd: 0, tc: 0, tp: p.tp };
    var dep = plusProche(A, nav, p.x, p.y, p.z, 4), but = -1;
    if (dep >= 0 && nav.P[dep].v.length) but = nav.P[dep].v[alea(nav.P[dep].v.length)];
    if (etat.ph !== 1) for (i = 0; i < 6; i++) {
      var mx = 0, mz = 0;
      if (but >= 0) { viser(c, nav.P[but].x, nav.P[but].z, MV2); mx = MV2[0]; mz = MV2[1]; }
      mouvoir(A, c, mx, mz, alea(60) === 0 ? 1 : 0, TICK, p.bo[B_VITESSE] > 0 ? R.vitesseBonus : 1);
    }
    // le joueur d'essai évite le vide (sinon les parties d'essai ne seraient que des chutes)
    if (c.y < A.vide + 2) { c.x = p.x; c.y = p.y; c.z = p.z; c.vx = 0; c.vy = 0; c.vz = 0; c.tp = p.tp; }
    o.push([O_BOUGER, Math.round(c.x * 100), Math.round(c.y * 100), Math.round(c.z * 100), Math.round(angleNorm(c.l) * 1000), Math.round(p.t * 1000),
      (c.s ? 1 : 0) | (c.d2 ? 2 : 0), c.tp, p.nv, Math.round(borne(c.vx, -90, 90) * 100), Math.round(borne(c.vy, -90, 90) * 100), Math.round(borne(c.vz, -90, 90) * 100)]);
    if (paisible || etat.ph === 1) return o;
    // cible : l'ennemi visible le plus proche
    var ox = c.x, oy = c.y + R.oeil, oz = c.z, best = -1, bd = INF;
    for (i = 0; i < etat.p.length; i++) {
      if (!ennemis(etat, camp, i) || etat.p[i].v <= 0) continue;
      var q = etat.p[i], d = dist2(ox, oy, oz, q.x, q.y + 1, q.z);
      if (d < bd && d < 80 * 80 && vueLibre(A, ox, oy, oz, q.x, q.y + 1, q.z)) { bd = d; best = i; }
    }
    if (best < 0) return o;
    var t = etat.p[best], l = lacetDe(t.x - ox, t.z - oz) + (alea(201) - 100) / 1000 * 0.6, ta = tangageDe(t.x - ox, t.y + 1 - oy, t.z - oz) + (alea(201) - 100) / 1000 * 0.4;
    if (p.r1 <= 0) {
      versDe(l, ta, VE);
      var mur = rayon(A, ox, oy, oz, VE[0], VE[1], VE[2], R.portee), h = rayonPilote(t.x, t.y, t.z, ox, oy, oz, VE[0], VE[1], VE[2], mur);
      var dist = h ? h[0] : mur, zone = h ? h[1] : 0;
      o.push([O_RAYON, h ? best : -1, zone, Math.round(ox * 100), Math.round(oy * 100), Math.round(oz * 100), Math.round(angleNorm(l) * 1000), Math.round(borne(ta, -1.5, 1.5) * 1000), Math.round(dist * 100), etat.k | 0]);
    } else if (p.r2 <= 0 && alea(3) === 0) {
      o.push([O_BOULE, Math.round(ox * 100), Math.round(oy * 100), Math.round(oz * 100), Math.round(angleNorm(l) * 1000), Math.round(borne(ta - 0.08, -1.5, 1.5) * 1000)]);
    }
    return o;
  }

  // Empreinte d'un début de partie (variété) : arène, positions et éliminations.
  function variete(etat) {
    var l = [etat.ar];
    for (var i = 0; i < etat.p.length; i++) { var p = etat.p[i]; l.push(Math.round(p.x * 10), Math.round(p.z * 10), p.k, p.d); }
    return l;
  }
