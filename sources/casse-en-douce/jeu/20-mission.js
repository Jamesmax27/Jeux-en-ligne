
  // ==========================================================================
  // MISSION : commandes, déplacement du joueur, actions, événements, interface.
  // ==========================================================================
  var moteur = null, partie = null, mission = null;
  var IN = { av: 0, lat: 0, course: false, dLacet: 0, dTangage: 0, action1: false, action2: false, manette: false };
  var touches = {}, verrouille = false;
  var RAYON = R.rayon, DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];

  function sensSouris() { return 0.0011 * (0.4 + P.op.sens * 0.12); }
  function sensDoigt() { return 0.0042 * (0.4 + P.op.sens * 0.12); }
  function modeSouris(oui) { document.body.classList.toggle('souris', oui); }

  // --- commandes : clavier et souris ---
  window.addEventListener('keydown', function (e) {
    if (e.repeat) { if (ecran === 'mission') e.preventDefault(); return; }
    SON.demarrer();
    touches[e.code] = true;
    if (ecran === 'mission') {
      modeSouris(true);
      var c = e.code;
      if (c === 'KeyE' || c === 'Space' || c === 'Enter') IN.action1 = true;
      else if (c === 'KeyF') IN.action2 = true;
      else if (c === 'KeyC' || c === 'ControlLeft') basculer('accroupi');
      else if (c === 'KeyL') basculer('lampe');
      else if (c === 'KeyG') poser();
      else if (c === 'KeyT') marquer();
      else if (c === 'Digit1') gadget(1); else if (c === 'Digit2') gadget(2); else if (c === 'Digit3') gadget(3);
      else if (c === 'Escape' || c === 'KeyP') ouvrirPause();
      if (c !== 'F5' && c !== 'F11' && c !== 'F12') e.preventDefault();
    } else if (ecran === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) fermerPause();
    else if (ecran === 'code' && e.key && e.key.length === 1) taperCode(e.key.toUpperCase());
    else if (ecran === 'code' && e.code === 'Backspace') { saisie = saisie.slice(0, -1); peindreSaisie(); }
  });
  window.addEventListener('keyup', function (e) { touches[e.code] = false; });
  window.addEventListener('blur', function () { touches = {}; });
  document.addEventListener('pointerlockchange', function () {
    verrouille = document.pointerLockElement === $('vue');
    if (!verrouille && ecran === 'mission' && mission && !mission.fini && document.body.classList.contains('souris') && mission.voulaitVerrou) ouvrirPause();
  });
  document.addEventListener('mousemove', function (e) {
    if (ecran !== 'mission' || !mission) return;
    if (verrouille) { IN.dLacet += e.movementX * sensSouris(); IN.dTangage -= e.movementY * sensSouris() * (P.op.inverse ? -1 : 1); }
  });
  function verrouiller() {
    if (verrouille || !mission) return;
    try {
      mission.voulaitVerrou = false;
      var p = $('vue').requestPointerLock();
      if (p && p.then) p.then(function () { if (mission) mission.voulaitVerrou = true; }).catch(function () { /* refusé : on regarde en glissant la souris */ });
      else setTimeout(function () { if (mission && document.pointerLockElement) mission.voulaitVerrou = true; }, 200);
    } catch (e) { /* pas de verrouillage du pointeur ici */ }
  }

  // --- commandes : doigts (et souris sans verrouillage) ---
  var doigtRegard = null, doigtManette = null, dernier = { x: 0, y: 0 };
  $('vue').addEventListener('pointerdown', function (e) {
    SON.demarrer();
    if (ecran !== 'mission') return;
    if (e.pointerType === 'mouse') {
      modeSouris(true);
      if (!verrouille) { verrouiller(); doigtRegard = e.pointerId; dernier.x = e.clientX; dernier.y = e.clientY; }
      else if (e.button === 0) IN.action1 = true; else if (e.button === 2) IN.action2 = true; else if (e.button === 1) marquer();
    } else { modeSouris(false); if (doigtRegard === null) { doigtRegard = e.pointerId; dernier.x = e.clientX; dernier.y = e.clientY; } }
    e.preventDefault();
  });
  window.addEventListener('pointermove', function (e) {
    if (e.pointerId === doigtRegard && !verrouille) {
      var s = e.pointerType === 'mouse' ? sensSouris() * 2.2 : sensDoigt();
      IN.dLacet += (e.clientX - dernier.x) * s; IN.dTangage -= (e.clientY - dernier.y) * s * (P.op.inverse ? -1 : 1);
      dernier.x = e.clientX; dernier.y = e.clientY;
    } else if (e.pointerId === doigtManette) bougerManette(e);
  });
  function finDoigt(e) {
    if (e.pointerId === doigtRegard) doigtRegard = null;
    if (e.pointerId === doigtManette) { doigtManette = null; IN.av = 0; IN.lat = 0; IN.manette = false; $('manche').style.transform = ''; }
  }
  window.addEventListener('pointerup', finDoigt);
  window.addEventListener('pointercancel', finDoigt);
  $('vue').addEventListener('contextmenu', function (e) { e.preventDefault(); });
  function bougerManette(e) {
    var r = $('manette').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, rayon = r.width / 2;
    var dx = (e.clientX - cx) / rayon, dy = (e.clientY - cy) / rayon, l = Math.sqrt(dx * dx + dy * dy);
    if (l > 1) { dx /= l; dy /= l; l = 1; }
    IN.lat = dx; IN.av = -dy; IN.manette = true; IN.courseManette = l > 0.93;
    $('manche').style.transform = 'translate(' + (dx * rayon * 0.55) + 'px,' + (dy * rayon * 0.55) + 'px)';
  }
  $('manette').addEventListener('pointerdown', function (e) { SON.demarrer(); modeSouris(false); doigtManette = e.pointerId; bougerManette(e); e.preventDefault(); });
  function bouton(id, f) { $(id).addEventListener('pointerdown', function (e) { SON.demarrer(); if (e.pointerType !== 'mouse') modeSouris(false); e.preventDefault(); e.stopPropagation(); f(); }); }
  bouton('tAction', function () { IN.action1 = true; });
  bouton('tAction2', function () { IN.action2 = true; });
  bouton('tAccroupi', function () { basculer('accroupi'); });
  bouton('tCourse', function () { basculer('course'); });
  bouton('tLampe', function () { basculer('lampe'); });
  bouton('tMarque', function () { marquer(); });
  bouton('g1', function () { gadget(1); }); bouton('g2', function () { gadget(2); }); bouton('g3', function () { gadget(3); });

  function basculer(quoi) {
    if (!mission) return;
    var J = mission.J;
    if (quoi === 'accroupi') { J.accroupi = !J.accroupi; if (J.accroupi) J.course = false; }
    else if (quoi === 'course') { J.course = !J.course; if (J.course) J.accroupi = false; }
    else if (quoi === 'lampe') { J.lampe = !J.lampe; SON.jouer('lumiere'); }
    $('tAccroupi').classList.toggle('actif', J.accroupi); $('tCourse').classList.toggle('actif', J.course); $('tLampe').classList.toggle('actif', J.lampe);
  }
  function poser() { if (mission && partie.etat && partie.etat.vo[mission.moi].po >= 0) partie.ordre([D.O.LACHER, 1]); }
  function marquer() {
    if (!mission || !partie.etat) return;
    var J = mission.J, c = pointVise(12);
    partie.ordre([D.O.MARQUER, Math.round(c[0] * 1000), Math.round(c[1] * 1000), J.e, 0]);
  }
  // Point du sol visé par le regard (à portée au plus, arrêté par les murs).
  function pointVise(portee) {
    var J = mission.J, N = mission.N, fx = Math.sin(J.lacet), fz = -Math.cos(J.lacet);
    var d = J.tangage < -0.05 ? Math.min(portee, J.hOeil / Math.tan(-J.tangage)) : portee, pas = 0.4, x = J.x, z = J.z, fait = 0;
    while (fait < d) { var nx = x + fx * pas, nz = z + fz * pas; if (!O.sansMur(N, J.e, x, z, nx, nz, partie.etat)) break; x = nx; z = nz; fait += pas; }
    return [x, z];
  }
  function gadget(n) {
    if (!mission || !partie.etat) return;
    var etat = partie.etat, v = etat.vo[mission.moi], J = mission.J, N = mission.N;
    if (v.st !== 0) return;
    if (n === 1) {
      if (v.rg < 7) return message(T('msg.rangDemande', { nom: T('rang.7') }), 'jaune');
      if (v.cd[0] > 0) return;
      // la caméra la plus proche de l'axe du regard
      var mi = -1, md = 0.6, fx = Math.sin(J.lacet), fz = -Math.cos(J.lacet);
      for (var i = 0; i < N.cameras.length; i++) {
        var C = N.cameras[i];
        if (C.e !== J.e || !etat.cm[i].on) continue;
        var dx = C.x - J.x, dz = C.y - J.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d > R.porteeBrouilleur || d < 0.01) continue;
        var dot = (dx * fx + dz * fz) / d;
        if (dot > md) { md = dot; mi = i; }
      }
      if (mi < 0) return message(T('msg.pasDeCamera'), 'jaune');
      partie.ordre([D.O.GADGET, 1, 0, 0, mi]);
    } else if (n === 2) {
      if (v.rg < 8) return message(T('msg.rangDemande', { nom: T('rang.8') }), 'jaune');
      if (v.cd[1] > 0) return;
      var c = pointVise(R.porteeLeurre - 1);
      partie.ordre([D.O.GADGET, 2, Math.round(c[0] * 1000), Math.round(c[1] * 1000), 0]);
    } else if (n === 3) {
      if (v.rg < 9) return message(T('msg.rangDemande', { nom: T('rang.9') }), 'jaune');
      if (v.cd[2] > 0) return;
      partie.ordre([D.O.GADGET, 3, 0, 0, 0]);
    }
  }

  // --- déplacement du joueur (son appareil le déplace ; la simulation refuse seulement l'impossible) ---
  function sommetPlein(N, etat, e, vx, vz) {
    var W = N.W, H = N.H, n = N.n;
    function f(cx, cz, d) { if (cx < 0 || cz < 0 || cx >= W || cz >= H) return false; var o = N.occ[e * n + cz * W + cx]; if (o === D.OCC.VIDE || o === D.OCC.EAU) return false; return O.franchit(N, etat, e * n + cz * W + cx, d) < 0; }
    return f(vx - 1, vz - 1, 1) || f(vx - 1, vz, 1) || f(vx - 1, vz - 1, 2) || f(vx, vz - 1, 2) || f(vx, vz - 1, 3) || f(vx, vz, 3) || f(vx - 1, vz, 0) || f(vx, vz, 0);
  }
  function resoudre(J, nx, nz) {
    var N = mission.N, etat = partie.etat, W = N.W, n = N.n, i, r = RAYON;
    // meubles
    var liste = mission.boites[J.e * n + Math.floor(J.z) * W + Math.floor(J.x)] || [];
    for (var passe = 0; passe < 2; passe++) for (i = 0; i < liste.length; i++) {
      var B = N.boites[liste[i]];
      if (B.h < 0.25) continue;
      var px = nx < B.x0 ? B.x0 : nx > B.x1 ? B.x1 : nx, pz = nz < B.y0 ? B.y0 : nz > B.y1 ? B.y1 : nz;
      var dx = nx - px, dz = nz - pz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      if (d2 > 1e-8) { var d = Math.sqrt(d2); nx = px + dx / d * r; nz = pz + dz / d * r; }
      else {
        // centre dans la boîte : on sort par le côté le plus proche
        var gx = nx - B.x0, dxr = B.x1 - nx, gz = nz - B.y0, dzr = B.y1 - nz, m = Math.min(gx, dxr, gz, dzr);
        if (m === gx) nx = B.x0 - r; else if (m === dxr) nx = B.x1 + r; else if (m === gz) nz = B.y0 - r; else nz = B.y1 + r;
      }
    }
    // arêtes de la case où l'on est
    var cx = Math.floor(J.x), cz = Math.floor(J.z), g = J.e * n + cz * W + cx;
    if (O.franchit(N, etat, g, 0) < 0 && nz < cz + r) nz = cz + r;
    if (O.franchit(N, etat, g, 2) < 0 && nz > cz + 1 - r) nz = cz + 1 - r;
    if (O.franchit(N, etat, g, 3) < 0 && nx < cx + r) nx = cx + r;
    if (O.franchit(N, etat, g, 1) < 0 && nx > cx + 1 - r) nx = cx + 1 - r;
    // bouts de mur aux quatre coins
    for (i = 0; i < 4; i++) {
      var vx = cx + (i & 1), vz = cz + (i >> 1), ddx = nx - vx, ddz = nz - vz, dd = ddx * ddx + ddz * ddz;
      if (dd >= r * r || dd < 1e-8 || !sommetPlein(N, etat, J.e, vx, vz)) continue;
      var dl = Math.sqrt(dd); nx = vx + ddx / dl * r; nz = vz + ddz / dl * r;
    }
    return [nx, nz];
  }
  function deplacer(J, dx, dz) {
    var N = mission.N, etat = partie.etat;
    var essais = [[dx, dz], [dx, 0], [0, dz]];
    for (var i = 0; i < essais.length; i++) {
      if (!essais[i][0] && !essais[i][1]) continue;
      var p = resoudre(J, J.x + essais[i][0], J.z + essais[i][1]);
      if (!(p[0] > 0.05 && p[1] > 0.05 && p[0] < N.W - 0.05 && p[1] < N.H - 0.05)) continue;
      var e2 = O.trajetVoleur(N, etat, J.e, J.x, J.z, p[0], p[1]);
      if (e2 < 0) continue;
      J.x = p[0]; J.z = p[1]; J.e = e2;
      return true;
    }
    return false;
  }

  function majJoueur(dt) {
    var J = mission.J, etat = partie.etat, v = etat.vo[mission.moi], N = mission.N;
    // regard
    J.lacet += IN.dLacet; J.tangage += IN.dTangage; IN.dLacet = 0; IN.dTangage = 0;
    if (J.tangage > 1.35) J.tangage = 1.35; else if (J.tangage < -1.35) J.tangage = -1.35;
    if (J.lacet > Math.PI) J.lacet -= 2 * Math.PI; else if (J.lacet < -Math.PI) J.lacet += 2 * Math.PI;
    // la simulation a déplacé le voleur (grappin, cachette, libération) : on la suit
    if (v.tp !== J.tp) { J.tp = v.tp; J.x = v.x; J.z = v.y; J.e = v.e; J.ecart = 0; }
    var actif = v.st === 0 && !mission.fini;
    var vitesse = 0;
    if (actif) {
      var av = IN.av, lat = IN.lat;
      if (!IN.manette) {
        av = (touches.KeyW || touches.ArrowUp ? 1 : 0) - (touches.KeyS || touches.ArrowDown ? 1 : 0);
        lat = (touches.KeyD || touches.ArrowRight ? 1 : 0) - (touches.KeyA || touches.ArrowLeft ? 1 : 0);
      }
      var l = Math.sqrt(av * av + lat * lat);
      if (l > 1) { av /= l; lat /= l; l = 1; }
      var porte = v.po >= 0, aide = false;
      if (porte) for (var c = 0; c < etat.vo.length; c++) { var w = etat.vo[c]; if (c !== mission.moi && w.st === 0 && !w.ab && w.po < 0 && w.e === J.e && (w.x - J.x) * (w.x - J.x) + (w.y - J.z) * (w.y - J.z) < 5) aide = true; }
      var court = (touches.ShiftLeft || touches.ShiftRight || J.course || (IN.manette && IN.courseManette)) && !J.accroupi && !(porte && !aide);
      var vmax = J.accroupi ? R.vAccroupi : court ? R.vCourse : R.vMarche;
      if (porte && !aide) vmax *= R.vPorte;
      if (v.ac && v.du > 12) vmax *= 0.5;
      J.court = court && l > 0.1;
      if (l > 0.05) {
        var fx = Math.sin(J.lacet), fz = -Math.cos(J.lacet), rx = Math.cos(J.lacet), rz = Math.sin(J.lacet);
        var dx = (fx * av + rx * lat) * vmax * dt, dz = (fz * av + rz * lat) * vmax * dt;
        if (deplacer(J, dx, dz)) vitesse = vmax * l;
      }
      // envoi de la position, dix fois par seconde au plus
      var drap = (J.accroupi ? 1 : 0) | (J.court ? 2 : 0) | (J.lampe ? 4 : 0);
      var a = J.lacet - Math.PI / 2, o = [D.O.BOUGER, Math.round(J.x * 1000), Math.round(J.z * 1000), J.e, Math.round((a < -Math.PI ? a + 2 * Math.PI : a) * 1000), drap];
      if (etat.t - J.tEnvoi >= 2 && (!J.dernier || o[1] !== J.dernier[1] || o[2] !== J.dernier[2] || o[3] !== J.dernier[3] || o[5] !== J.dernier[5] || Math.abs(o[4] - J.dernier[4]) > 60)) {
        if (partie.ordre(o)) { J.dernier = o; J.tEnvoi = etat.t; }
      }
      // la simulation n'a pas suivi (ordre refusé) : on revient où elle nous voit
      var ecart = (v.x - J.x) * (v.x - J.x) + (v.y - J.z) * (v.y - J.z);
      if (ecart > 6.25 || v.e !== J.e && ecart > 1) { J.ecart += dt; if (J.ecart > 0.9) { J.x = v.x; J.z = v.y; J.e = v.e; J.ecart = 0; } } else J.ecart = 0;
    } else if (v.st === 1 || v.st === 2) { J.x = v.x; J.z = v.y; J.e = v.e; }
    J.h = O.hauteurEn(N, J.e, J.x, J.z);
    // hauteur des yeux, balancement de la marche, bruit des pas
    var cibleOeil = v.st === 2 ? 0.95 : v.st === 1 ? (N.cachettes[v.ca] && N.cachettes[v.ca].type === 'placard' ? 1.35 : N.cachettes[v.ca] && N.cachettes[v.ca].type === 'buisson' ? 0.75 : 0.34) : J.accroupi ? 1.0 : 1.62;
    J.hOeil += (cibleOeil - J.hOeil) * Math.min(1, dt * 10);
    if (vitesse > 0.3) {
      J.bob += dt * vitesse * 2.1;
      J.tPas -= dt * vitesse;
      if (J.tPas <= 0) { J.tPas = 1.55; var g = J.e * N.n + Math.floor(J.z) * N.W + Math.floor(J.x); SON.jouer(J.accroupi ? 'pasDoux' : 'pas', { vol: J.accroupi ? 0.35 : J.court ? 0.9 : 0.55, ton: N.bs[g] > 11 ? 1.5 : N.bs[g] < 8 ? 0.6 : 1 }); }
    }
    J.vitesse = vitesse;
  }

  // --- ce que le joueur peut faire ici : la cible la plus en face de lui ---
  function nomObjet(etat, i) { return T('objet.' + D.CLES_OBJETS[etat.ot[i]]); }
  function chercherCible() {
    var J = mission.J, etat = partie.etat, N = mission.N, moi = mission.moi, v = etat.vo[moi];
    var fx = Math.sin(J.lacet), fz = -Math.cos(J.lacet), meilleur = null, ms = -1e9, i;
    if (v.st === 1) return { genre: 'cachette', i: v.ca, a1: [AC.CACHER, v.ca, T('act.sortirCachette')] };
    if (v.st !== 0) return null;
    function essayer(genre, i, x, z, bonus, a1, a2, extra) {
      var dx = x - J.x, dz = z - J.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d > R.portee + 0.4) return;
      var dot = d > 0.05 ? (dx * fx + dz * fz) / d : 1;
      if (dot < 0.25 && d > 0.75) return;
      var s = dot * 1.2 - d * 0.22 + bonus;
      if (s > ms) { ms = s; meilleur = { genre: genre, i: i, x: x, z: z, a1: a1, a2: a2 || null, extra: extra || null }; }
    }
    var cap = O.capaciteSac(v.rg);
    // objets
    for (i = 0; i < etat.ot.length; i++) {
      var st = etat.os[i];
      if (st !== 0 && st !== 3) continue;
      if (!O.aPortee(etat, N, v, AC.PRENDRE, i)) continue;
      var k = N.emps[etat.oe[i]];
      if (st === 0 && k.cont >= 0 && !(etat.ct[k.cont] & 1)) continue;
      var taille = O.tailleObjet(etat, i), val = O.valeurObjet(etat, i), nom = nomObjet(etat, i);
      var plein = taille >= 9 ? v.po >= 0 : v.pl + taille > cap;
      essayer('objet', i, O.POS[0], O.POS[1], 0.35, plein ? [0, 0, T(taille >= 9 ? 'act.mainsPrises' : (N.roles.canot ? 'act.sacPleinCanot' : 'act.sacPlein')), nom] : [AC.PRENDRE, i, T(taille >= 9 ? 'act.porter' : 'act.prendre', { nom: nom }), pieces(val) + (taille < 9 ? ' · ' + T('act.places', { n: taille }) : ' · ' + T('act.gros'))]);
    }
    // meubles : conteneurs, cachettes, boîtiers
    for (i = 0; i < N.conts.length; i++) {
      if (etat.ct[i] & 1) continue;
      var C = N.conts[i], M = N.meubles[C.m];
      if (M.e !== J.e || !O.aPortee(etat, N, v, AC.FOUILLER, i)) continue;
      var rare = M.T.role === 'rare';
      if (C.ge === 'tiroir') essayer('cont', i, O.POS[0], O.POS[1], 0.12, [AC.FOUILLER, i, T('act.fouiller'), T('meuble.' + M.t)]);
      else if (C.ge === 'vitrine') essayer('cont', i, O.POS[0], O.POS[1], 0.2, [AC.DECOUPER, i, T('act.decouper'), T('act.decouperAide')], rare ? null : [AC.FORCER, i, T('act.forcer'), '']);
      else if (C.ge === 'coffre') essayer('cont', i, O.POS[0], O.POS[1], 0.2, [AC.PERCER, i, T('act.coffre'), '']);
      else essayer('cont', i, O.POS[0], O.POS[1], 0.2, [AC.PERCER, i, T('act.casier'), '']);
    }
    if (v.po < 0) for (i = 0; i < N.cachettes.length; i++) {
      var K = N.cachettes[i];
      if (K.e !== J.e || !O.aPortee(etat, N, v, AC.CACHER, i)) continue;
      essayer('cachette', i, O.POS[0], O.POS[1], -0.25, [AC.CACHER, i, T('act.cacher'), T('cachette.' + K.type)]);
    }
    ['clavier', 'boitier_laser', 'boitier_camera', 'boitier_vitrine', 'moniteurs', 'disjoncteur'].forEach(function (role) {
      var L = N.roles[role] || [];
      for (var q = 0; q < L.length; q++) {
        var Mr = N.meubles[L[q]];
        if (Mr.e !== J.e || !O.aPortee(etat, N, v, AC.BOITIER, L[q])) continue;
        var utile = role === 'clavier' ? etat.sy & 1 : role === 'boitier_laser' ? etat.sy & 2 : role === 'boitier_vitrine' ? etat.sy & 8 : role === 'disjoncteur' ? etat.cou <= 0 : etat.sy & 4;
        if (utile) essayer('boitier', L[q], O.POS[0], O.POS[1], 0.3, [AC.BOITIER, L[q], T('act.' + role), '']);
      }
    });
    // portes et fenêtres
    for (i = 0; i < N.portes.length; i++) {
      var Pp = N.portes[i];
      if (Pp.e !== J.e) continue;
      var px = Pp.cote === 0 ? Pp.x + 0.5 : Pp.x, pz = Pp.cote === 0 ? Pp.y : Pp.y + 0.5, s = etat.po[i];
      if ((px - v.x) * (px - v.x) + (pz - v.y) * (pz - v.y) > R.portee * R.portee) continue;
      var fen = Pp.genre === 'fen';
      if (s & 1) essayer('porte', i, px, pz, -0.15, ['porte', i, T(fen ? 'act.fermerFenetre' : 'act.fermer'), '']);
      else if (!(s & 2)) essayer('porte', i, px, pz, 0.02, ['porte', i, T(fen ? 'act.ouvrirFenetre' : 'act.ouvrir'), Pp.genre === 'alarme' && (etat.sy & 1) ? T('act.porteAlarme') : '']);
      else if (Pp.genre === 'blindee') essayer('porte', i, px, pz, 0.1, (etat.cle & 2) ? [AC.CROCHETER, i, T('act.blindee'), ''] : [0, 0, T('act.codeManquant'), T('act.codeAide')]);
      else if (Pp.genre === 'badge') essayer('porte', i, px, pz, 0.1, [AC.CROCHETER, i, T((etat.cle & 1) ? 'act.badge' : 'act.crocheter'), (etat.cle & 1) ? '' : T('act.badgeAide')]);
      else essayer('porte', i, px, pz, 0.1, [AC.CROCHETER, i, T('act.crocheter'), Pp.genre === 'alarme' && (etat.sy & 1) ? T('act.porteAlarme') : '']);
    }
    for (i = 0; i < N.inters.length; i++) {
      var It = N.inters[i];
      if (It.e !== J.e || !O.aPortee(etat, N, v, AC.INTER, i)) continue;
      essayer('inter', i, It.x, It.y, -0.05, [AC.INTER, i, T(etat.pi[It.piece] ? 'act.eteindre' : 'act.allumer'), '']);
    }
    for (i = 0; i < N.grappins.length; i++) {
      if (!O.aPortee(etat, N, v, AC.GRAPPIN, i)) continue;
      var ok = v.rg >= 5 || etat.gr[i];
      essayer('grappin', i, O.POS[0], O.POS[1], 0.4, ok ? [AC.GRAPPIN, i, T(etat.gr[i] ? 'act.corde' : 'act.grappin'), ''] : [0, 0, T('act.grappinManque'), T('msg.rangDemande', { nom: T('rang.5') })]);
    }
    for (i = 0; i < etat.vo.length; i++) {
      if (i === moi || etat.vo[i].st !== 2 || etat.vo[i].e !== J.e) continue;
      if (O.aPortee(etat, N, v, AC.LIBERER, i)) essayer('libere', i, etat.vo[i].x, etat.vo[i].y, 0.8, [AC.LIBERER, i, T('act.liberer', { nom: nomJoueur(i, moi) }), '']);
    }
    // extraction : vider le sac, partir
    if (O.dansExtraction(N, v)) {
      var charge = v.pl > 0 || v.po >= 0;
      var ex = { genre: 'extraction', i: 0, x: J.x, z: J.z, a1: charge ? [AC.VIDER, 0, T(N.roles.canot ? 'act.viderCanot' : 'act.vider'), ''] : [AC.SORTIR, 0, T('act.partir'), T('act.partirAide')], a2: charge ? [AC.SORTIR, 0, T('act.partir'), ''] : null };
      if (!meilleur || ms < 0.9) meilleur = ex;
    }
    return meilleur;
  }
  function agir(a) {
    if (!a || !partie.etat) return;
    var v = partie.etat.vo[mission.moi];
    if (v.ac) { partie.ordre([D.O.ARRETER]); return; }          // une action en cours : la touche l'arrête
    if (a[0] === 0) { SON.jouer('refus'); return; }
    if (a[0] === 'porte') partie.ordre([D.O.PORTE, a[1]]);
    else partie.ordre([D.O.AGIR, a[0], a[1]]);
  }

  // --- événements de la simulation : sons et messages ---
  function entendre(nom, x, z, e, portee) {
    var J = mission.J, dx = x / 100 - J.x, dz = z / 100 - J.z, d = Math.sqrt(dx * dx + dz * dz);
    var vol = Math.max(0, 1 - d / (portee || 24)) * (e === J.e ? 1 : 0.4);
    if (vol < 0.03) return;
    SON.jouer(nom, { vol: vol, pan: d > 0.5 ? (dx * Math.cos(J.lacet) + dz * Math.sin(J.lacet)) / d : 0 });
  }
  function traiterEvenements() {
    var etat = partie.etat, moi = mission.moi, i, n = 0;
    for (i = 0; i < etat.ev.length; i++) {
      var ev = etat.ev[i];
      if (ev[0] < mission.evT) continue;
      if (ev[0] === mission.evT) { n++; if (n <= mission.evN) continue; }
      evenement(ev, etat, moi);
    }
    // nombre d'événements déjà traités au dernier tick vu
    var dernierT = etat.ev.length ? etat.ev[etat.ev.length - 1][0] : mission.evT, cpt = 0;
    for (i = 0; i < etat.ev.length; i++) if (etat.ev[i][0] === dernierT) cpt++;
    if (dernierT >= mission.evT) { mission.evT = dernierT; mission.evN = cpt; }
  }
  function evenement(ev, etat, moi) {
    var g = ev[1], a = ev[2], b = ev[3], c = ev[4], d = ev[5], N = mission.N, v = etat.vo[moi];
    if (g === EV.BRUIT) {
      var genre = Math.floor(d / 1000);
      var nom = genre === 2 ? 'porte' : genre === 3 ? 'vitre' : genre === 4 ? 'perce' : genre === 5 ? 'leurre' : genre === 6 ? 'chute' : genre === 7 ? 'cri' : genre === 8 ? 'aboi' : null;
      if (nom) entendre(nom, a, b, c, genre === 2 ? 14 : 30);
    } else if (g === EV.PORTE) { if (a >= 0 && b === 2 && c === moi) SON.jouer('ouvert'); }
    else if (g === EV.PRIS) {
      if (a === moi) { var cle = D.CLES_OBJETS[c], val = O.valeurObjet(etat, b); SON.jouer(D.OBJETS[cle][1] >= 9 ? 'gros' : 'prendre', { ton: Math.min(2, 0.8 + val / 2500) }); message('+ ' + T('objet.' + cle) + ' · ' + pieces(val), D.OBJETS[cle][4] === 'R' ? 'or' : '', 1700); if (D.OBJETS[cle][4] === 'R') { SON.jouer('etoile'); message(T('msg.rarePris'), 'or'); } }
      else if (D.OBJETS[D.CLES_OBJETS[c]][4] === 'R') message(T('msg.rareEquipe', { nom: nomJoueur(a, moi) }), 'or');
    } else if (g === EV.SOUPCON) { entendre('soupcon', c, d, mission.J.e, 30); if (b === moi) message(T('msg.soupcon'), 'jaune', 1800); }
    else if (g === EV.REPERE) { SON.jouer('repere'); message(b === moi ? T('msg.repere') : T('msg.repereEquipe', { nom: nomJoueur(b, moi) }), 'rouge'); }
    else if (g === EV.ALARME) { SON.jouer('alarme'); message(T('msg.alarme.' + a), 'rouge', 4200); message(T('msg.alarmeSuite', { n: R.compteARebours[etat.niv] }), 'rouge', 4200); }
    else if (g === EV.ATTRAPE) { SON.jouer('attrape'); message(a === moi ? T(etat.nj > 1 ? 'msg.attrapeMoiEquipe' : 'msg.attrapeMoi') : T('msg.attrapeEquipe', { nom: nomJoueur(a, moi) }), 'rouge', 4000); }
    else if (g === EV.LIBERE) { SON.jouer('libere'); message(a === moi ? T('msg.libereMoi') : T('msg.libere', { nom: nomJoueur(a, moi) }), 'vert'); }
    else if (g === EV.ABOI) { if (etat.t - (mission.tAboi || -999) > 200) { mission.tAboi = etat.t; message(T('msg.chien'), 'jaune'); } }
    else if (g === EV.CONTENEUR) { if (c === moi) { SON.jouer(b === AC.FORCER ? 'vitre' : b === AC.FOUILLER ? 'fouille' : 'ouvert'); var Ct = N.conts[a], vide = true; for (var q = 0; q < Ct.emps.length; q++) for (var z = 0; z < etat.oe.length; z++) if (etat.oe[z] === Ct.emps[q] && etat.os[z] === 0) vide = false; if (vide && Ct.ge !== 'vitrine') message(T('msg.vide'), '', 1200); } }
    else if (g === EV.REVEIL) { entendre('reveil', c, d, mission.J.e, 20); message(T(b ? 'msg.promenade' : 'msg.reveil'), 'jaune'); }
    else if (g === EV.CAMERA) { SON.jouer('camera'); message(b === moi ? T('msg.camera') : T('msg.cameraEquipe', { nom: nomJoueur(b, moi) }), 'jaune'); }
    else if (g === EV.LASER) { SON.jouer('laser'); }
    else if (g === EV.DEPOT) { SON.jouer('depot'); message(T(a === moi ? 'msg.depot' : 'msg.depotEquipe', { n: nb(b), nom: nomJoueur(a, moi) }), 'vert'); }
    else if (g === EV.SORTI) { if (a !== moi) message(T('msg.sorti', { nom: nomJoueur(a, moi) }), 'vert'); }
    else if (g === EV.GADGET) { entendre(b === 2 ? 'leurre' : 'gadget', c, d, mission.J.e, 30); }
    else if (g === EV.LUMIERE) { if (c === moi) SON.jouer('lumiere'); else if (c < 0 && N.piece[mission.J.e * N.n + Math.floor(mission.J.z) * N.W + Math.floor(mission.J.x)] === a) message(T('msg.lumiereGarde'), 'jaune'); }
    else if (g === EV.COURANT) { SON.jouer(a ? 'rallume' : 'courant'); message(T(a ? 'msg.courantRetabli' : 'msg.courantCoupe'), a ? 'jaune' : 'vert'); }
    else if (g === EV.BIP) { SON.jouer('bip'); message(T('msg.porteAlarme', { n: Math.round(R.delaiPorteAlarme / 20) }), 'rouge', 5000); }
    else if (g === EV.LACHE) { if (a === moi && !c) SON.jouer('gros'); }
    else if (g === EV.BOITIER) { SON.jouer('ouvert'); message(T('msg.boitier.' + N.meubles[a].T.role), 'vert'); }
    else if (g === EV.ANOMALIE) { entendre('soupcon', b, c, d, 26); message(T('msg.anomalie', { n: etat.mf, max: R.mefianceAlarme }), 'jaune'); }
    else if (g === EV.MARQUE) { if (a !== moi) SON.jouer('marque', { vol: 0.6 }); }
    else if (g === EV.CLE) { SON.jouer('cle'); message(T(b === 1 ? 'msg.badge' : 'msg.code'), 'or', 4000); }
    else if (g === EV.CRI) { message(T('msg.cri'), 'rouge'); }
    else if (g === EV.CACHE) { if (a === moi) SON.jouer('cache'); }
    else if (g === EV.REFUS) { if (a === moi) { SON.jouer('refus'); message(T(b === 1 ? 'msg.verrouillee' : b === 2 ? 'act.sacPlein' : b === 3 ? 'act.codeManquant' : 'act.grappinManque'), 'jaune', 1500); } }
    void v;
  }

  // --- interface de mission ---
  var tHud = 0;
  function majHud(dt) {
    var etat = partie.etat, moi = mission.moi, v = etat.vo[moi], N = mission.N, J = mission.J, i;
    // invite d'action (à chaque image : elle suit le regard)
    var cible = mission.cible, inv = $('invite');
    if (v.ac && v.du > 0) { inv.classList.remove('hidden'); inv.textContent = T('act.enCours'); }
    else if (cible && cible.a1) {
      inv.classList.remove('hidden');
      inv.textContent = '';
      var souris = document.body.classList.contains('souris');
      [cible.a1, cible.a2].forEach(function (a, k) {
        if (!a) return;
        var l = document.createElement('div');
        if (souris) { var kb = document.createElement('kbd'); kb.textContent = k ? 'F' : 'E'; l.appendChild(kb); }
        l.appendChild(document.createTextNode(a[2]));
        inv.appendChild(l);
        if (a[3]) { var sm = document.createElement('small'); sm.textContent = a[3]; inv.appendChild(sm); }
      });
    } else inv.classList.add('hidden');
    var ta = $('tAction');
    ta.textContent = v.ac ? T('tactile.stop') : cible && cible.a1 ? T('tactile.action') : '';
    ta.style.opacity = cible || v.ac ? 1 : 0.35;
    montrer('tAction2', !!(cible && cible.a2 && !v.ac));
    if (cible && cible.a2) $('tAction2').textContent = cible.genre === 'extraction' ? T('tactile.partir') : T('tactile.forcer');
    tHud -= dt;
    if (tHud > 0) return;
    tHud = 0.12;
    // alerte
    var al = $('alerte');
    if (etat.al === 2) { al.className = 'alarme'; al.textContent = T('hud.alarme', { t: temps(etat.cr / 20) }); }
    else if (etat.so > 0 || v.vu > R.seuilSoupcon || etat.dl >= 0) { al.className = 'soupcon'; al.textContent = etat.dl >= 0 ? T('hud.porte', { t: Math.ceil(etat.dl / 20) }) : T('hud.soupcon'); }
    else { al.className = ''; al.textContent = T('hud.calme'); }
    if (etat.dl >= 0 && etat.dl % 20 < 3) SON.jouer('compte', { vol: 0.5 });
    if (etat.al === 2 && etat.cr > 0 && etat.cr <= 200 && etat.cr % 20 < 3) SON.jouer('compte');
    // objectifs
    var porteV = 0, depose = etat.dep, rare = etat.ot.length && etat.oe[0] === N.rare ? etat.os[0] : -1, seuil = O.seuilButin(etat.lieu, etat.niv, etat.nj), total = etat.dep;
    for (i = 0; i < etat.ot.length; i++) if (etat.os[i] === 1 || etat.os[i] === 2) { var val = O.valeurObjet(etat, i); total += val; if (etat.ok[i] === moi) porteV += val; }
    var ob = $('objectifs');
    ob.textContent = '';
    function ligne(texte, classe) { var dl = document.createElement('div'); dl.textContent = texte; if (classe) dl.className = classe; ob.appendChild(dl); }
    ligne((depose >= seuil ? '★ ' : '☆ ') + T('hud.butin', { n: nb(depose), max: nb(seuil) }) + (total > depose ? ' (+' + nb(total - depose) + ')' : ''), depose >= seuil ? 'ok' : total >= seuil ? 'or' : '');
    ligne((etat.aj ? '✗ ' : '☆ ') + T('objectif.discret'), etat.aj ? 'ko' : '');
    ligne((rare >= 4 ? '★ ' : '☆ ') + T(rare === 1 || rare === 2 ? 'hud.rareSac' : rare >= 4 ? 'hud.rareOk' : 'hud.rare', { nom: T('objet.' + N.info.rare) }), rare >= 4 ? 'ok' : rare === 1 || rare === 2 ? 'or' : '');
    if (etat.mf > 0 && etat.ga.length) ligne(T('hud.mefiance', { n: etat.mf, max: R.mefianceAlarme }), etat.mf >= R.mefianceAlarme - 1 ? 'ko' : 'or');
    if (etat.kc >= 0 && !(etat.cle & 2)) ligne('☆ ' + T('hud.code')); else if (etat.kc >= 0) ligne('★ ' + T('hud.codeOk'), 'ok');
    if (etat.kb >= 0 && (etat.cle & 1)) ligne('★ ' + T('hud.badgeOk'), 'ok');
    // sac
    var sac = $('sac'), cap = O.capaciteSac(v.rg);
    sac.textContent = T('hud.sac', { n: v.pl, max: cap });
    var sm = document.createElement('small');
    sm.textContent = pieces(porteV) + (v.po >= 0 ? ' · ' + T('hud.porte2', { nom: nomObjet(etat, v.po) }) : '');
    sac.appendChild(sm);
    sac.classList.toggle('plein', v.pl >= cap);
    // jauges de bruit et de lumière
    $('jBruit').querySelector('b').style.width = Math.min(100, v.br * 11) + '%';
    $('jVue').querySelector('b').style.width = v.vi + '%';
    // équipe
    var eq = $('equipe');
    eq.textContent = '';
    if (etat.nj > 1) for (i = 0; i < etat.vo.length; i++) {
      var w = etat.vo[i];
      if (w.st === 4) continue;
      var de = document.createElement('div'), tc = window.CED_SCENE.TEINTES_JOUEURS[w.tn % 8];
      de.style.borderLeftColor = 'rgb(' + Math.round(tc[0] * 255) + ',' + Math.round(tc[1] * 255) + ',' + Math.round(tc[2] * 255) + ')';
      de.textContent = nomJoueur(i, moi) + ' · ' + (w.ab ? T('equipe.absent') : w.st === 2 ? T('equipe.attrape') : w.st === 3 ? T('equipe.sorti') : w.st === 1 ? T('equipe.cache') : T('hud.sac', { n: w.pl, max: O.capaciteSac(w.rg) }));
      eq.appendChild(de);
    }
    // capacités
    [[7, 0, 'g1'], [8, 1, 'g2'], [9, 2, 'g3']].forEach(function (q) {
      var b = $(q[2]);
      montrer(b, v.rg >= q[0]);
      b.classList.toggle('actif', v.rg >= q[0] && !v.cd[q[1]]);
      b.style.opacity = v.cd[q[1]] ? 0.45 : 1;
    });
    // voiles de l'écran
    montrer('cache', v.st === 1);
    if (v.st === 1) $('cache').className = N.cachettes[v.ca] && N.cachettes[v.ca].type === 'placard' ? 'placard' : '';
    $('rougeoie').style.boxShadow = 'inset 0 0 120px 30px rgba(255,40,60,' + (v.vu > 150 ? Math.min(0.55, v.vu / 1800) : 0) + ')';
    montrer('carte', P.op.carte);
    // aide des touches (ordinateur)
    if (!mission.touchesPosees) { mission.touchesPosees = true; $('touches').textContent = T(I.getLang() === 'fr' ? 'hud.touchesFr' : 'hud.touches'); }
  }
  function temps(s) { s = Math.max(0, Math.ceil(s)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }

  // Calque 2D : flèches des gardes qui te regardent, avancée d'une action, noms des coéquipiers, gardes à travers les murs (rang 10).
  var P3 = [0, 0, 0], P5b = [0, 0, 0, 0, 0];
  function dessinerCalque() {
    var cv = $('calque'), dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!mission || ecran !== 'mission') return;
    var etat = partie.etat, moi = mission.moi, v = etat.vo[moi], J = mission.J, cx = w / 2, cy = h / 2, i, N = mission.N, alpha = partie.alpha();
    // point de visée
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.arc(cx, cy, 2.2, 0, 6.3); g.fill();
    // avancée de l'action
    if (v.ac && v.du > 0) {
      g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(cx, cy, 30, 0, 6.3); g.stroke();
      g.strokeStyle = '#f4c542'; g.beginPath(); g.arc(cx, cy, 30, -1.57, -1.57 + 6.283 * Math.min(1, (v.pr + alpha) / v.du)); g.stroke();
    }
    // qui me regarde : un arc dans sa direction, qui se remplit
    function arc(x, z, niveau) {
      var a = Math.atan2(z - J.z, x - J.x) - (J.lacet - Math.PI / 2), r = Math.min(w, h) * 0.2, k = Math.min(1, niveau / 1000);
      g.lineWidth = 9; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.beginPath(); g.arc(cx, cy, r, a - 1.5708 - 0.34, a - 1.5708 + 0.34); g.stroke();
      g.strokeStyle = k > 0.38 ? (k >= 1 ? '#ff4d5e' : '#ff9f2e') : '#ffcf3f';
      g.beginPath(); g.arc(cx, cy, r, a - 1.5708 - 0.34 * k, a - 1.5708 + 0.34 * k); g.stroke();
    }
    for (i = 0; i < etat.ga.length; i++) { var G = etat.ga[i]; if (G.cb === moi && G.dt > 20 && (G.vt >= etat.t - 2 || G.m === D.G.POURSUITE)) arc(G.x, G.y, G.dt); }
    for (i = 0; i < etat.cm.length; i++) if (etat.cm[i].c === moi && etat.cm[i].d > 20) arc(N.cameras[i].x, N.cameras[i].y, etat.cm[i].d);
    for (i = 0; i < etat.ha.length; i++) if (etat.ha[i].cb === moi && etat.ha[i].dt > 20 && etat.ha[i].m !== 0) arc(etat.ha[i].x, etat.ha[i].y, etat.ha[i].dt);
    // coéquipiers : nom au-dessus de la tête
    g.font = '700 13px system-ui, sans-serif'; g.textAlign = 'center';
    for (i = 0; i < etat.vo.length; i++) {
      var q = etat.vo[i];
      if (i === moi || q.st === 4 || q.st === 3 || q.ab) continue;
      var pp = mission.scene.pos('vo', i, alpha, P5b);
      if (!pp) continue;
      moteur.projeter(pp[0], pp[2] * HE + pp[4] + (q.st === 2 ? 1.5 : 2.05), pp[1], P3);
      if (P3[2] <= 0.2) continue;
      var tcq = window.CED_SCENE.TEINTES_JOUEURS[q.tn % 8];
      g.fillStyle = 'rgb(' + Math.round(tcq[0] * 255) + ',' + Math.round(tcq[1] * 255) + ',' + Math.round(tcq[2] * 255) + ')';
      g.fillText(nomJoueur(i, moi) + (q.st === 2 ? ' — ' + T('equipe.attrape') : ''), P3[0], P3[1]);
    }
    // rang 10 : les gardes se voient à travers les murs
    if (v.rg >= 10) for (i = 0; i < etat.ga.length; i++) {
      var pg = mission.scene.pos('ga', i, alpha, P5b);
      if (!pg || pg[2] !== J.e) continue;
      moteur.projeter(pg[0], pg[2] * HE + 1.1, pg[1], P3);
      if (P3[2] <= 0.3) continue;
      var ray = Math.max(5, Math.min(60, 420 / P3[2]));
      g.strokeStyle = etat.ga[i].m === D.G.POURSUITE ? 'rgba(255,77,94,0.9)' : 'rgba(255,207,63,0.7)'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(P3[0], P3[1], ray * 0.45, ray, 0, 0, 6.3); g.stroke();
    }
  }

  // Plan du lieu autour du joueur (étage en cours), tourné comme le regard.
  var tCarte = 0;
  function dessinerCarte(dt) {
    tCarte -= dt;
    if (tCarte > 0 || !P.op.carte) return;
    tCarte = 0.08;
    var cv = $('carte'), g = cv.getContext('2d'), S = cv.width, N = mission.N, J = mission.J, etat = partie.etat, moi = mission.moi, A = D.A;
    var ech = S / 30, W = N.W, H = N.H, n = N.n, i;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 6.3); g.clip();
    g.translate(S / 2, S / 2); g.rotate(-J.lacet); g.scale(ech, ech); g.translate(-J.x, -J.z);
    var x0 = Math.max(0, Math.floor(J.x - 16)), x1 = Math.min(W - 1, Math.floor(J.x + 16)), z0 = Math.max(0, Math.floor(J.z - 16)), z1 = Math.min(H - 1, Math.floor(J.z + 16)), x, z;
    // sols
    for (z = z0; z <= z1; z++) for (x = x0; x <= x1; x++) {
      var k = N.piece[J.e * n + z * W + x];
      if (k < 0) continue;
      var Pc = N.pieces[k];
      g.fillStyle = Pc.type === 'tremie' || Pc.type === 'escalier' ? 'rgba(160,120,220,0.5)' : Pc.type === 'mer' || Pc.type === 'piscine' ? 'rgba(60,120,200,0.5)' : Pc.ext ? 'rgba(60,90,70,0.35)' : 'rgba(90,110,170,0.4)';
      g.fillRect(x, z, 1.02, 1.02);
    }
    var X = N.extraction;
    if (X.e === J.e) { g.fillStyle = 'rgba(61,220,132,0.55)'; g.fillRect(X.x0, X.y0, X.x1 - X.x0, X.y1 - X.y0); }
    // murs et portes
    g.lineWidth = 0.16; g.lineCap = 'round';
    for (var passe = 0; passe < 2; passe++) {
      g.beginPath();
      for (z = z0; z <= z1; z++) for (x = x0; x <= x1; x++) {
        var gi = J.e * n + z * W + x, cn = N.mN[gi], co = N.mO[gi];
        var mur = function (c) { return c === A.MUR || c === A.VITRE || c === A.HAIE || c === A.MONTEE || c === A.GRILLE || c === A.BAS || c === A.GARDE; };
        if (passe === 0) { if (mur(cn)) { g.moveTo(x, z); g.lineTo(x + 1, z); } if (mur(co)) { g.moveTo(x, z); g.lineTo(x, z + 1); } }
        else {
          if ((cn === A.PORTE || cn === A.FEN) && !(etat.po[N.pN[gi]] & 1)) { g.moveTo(x + 0.15, z); g.lineTo(x + 0.85, z); }
          if ((co === A.PORTE || co === A.FEN) && !(etat.po[N.pO[gi]] & 1)) { g.moveTo(x, z + 0.15); g.lineTo(x, z + 0.85); }
        }
      }
      g.strokeStyle = passe ? '#ffb347' : 'rgba(225,232,255,0.9)';
      g.stroke();
    }
    // marqueurs, coéquipiers, gardes vus
    for (i = 0; i < etat.mq.length; i++) if (etat.mq[i][3] === J.e) { g.fillStyle = '#fff'; g.beginPath(); g.arc(etat.mq[i][1] / 1000, etat.mq[i][2] / 1000, 0.7, 0, 6.3); g.fill(); }
    for (i = 0; i < etat.vo.length; i++) {
      var w = etat.vo[i];
      if (i === moi || w.st === 4 || w.st === 3 || w.ab || w.e !== J.e) continue;
      var tc = window.CED_SCENE.TEINTES_JOUEURS[w.tn % 8];
      g.fillStyle = 'rgb(' + Math.round(tc[0] * 255) + ',' + Math.round(tc[1] * 255) + ',' + Math.round(tc[2] * 255) + ')';
      g.beginPath(); g.arc(w.x, w.y, 0.75, 0, 6.3); g.fill();
    }
    var vMoi = etat.vo[moi];
    for (i = 0; i < etat.ga.length; i++) {
      var G = etat.ga[i];
      if (G.e !== J.e) continue;
      if (vMoi.rg < 10 && !O.voit(N, etat, J.e, J.x, J.z, G.x, G.y, false)) continue;
      g.fillStyle = G.m === D.G.POURSUITE ? '#ff4d5e' : G.m === D.G.RONDE || G.m === D.G.POSTE || G.m === D.G.RETOUR ? '#ffd27a' : '#ff9f2e';
      g.beginPath(); g.arc(G.x, G.y, 0.8, 0, 6.3); g.fill();
      g.strokeStyle = g.fillStyle; g.lineWidth = 0.25; g.beginPath(); g.moveTo(G.x, G.y); g.lineTo(G.x + Math.cos(G.a) * 2.2, G.y + Math.sin(G.a) * 2.2); g.stroke();
    }
    g.restore();
    // moi (au centre, vers le haut) et direction de l'extraction
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(S / 2, S / 2 - 11); g.lineTo(S / 2 + 8, S / 2 + 8); g.lineTo(S / 2 - 8, S / 2 + 8); g.closePath(); g.fill();
    var ex = (X.x0 + X.x1) / 2 - J.x, ez = (X.y0 + X.y1) / 2 - J.z, de = Math.sqrt(ex * ex + ez * ez);
    if (de > 13 || X.e !== J.e) {
      var ae = Math.atan2(ez, ex) - (J.lacet - Math.PI / 2) - Math.PI / 2, rr = S / 2 - 12;
      g.fillStyle = '#3ddc84'; g.beginPath(); g.arc(S / 2 + Math.cos(ae) * rr, S / 2 + Math.sin(ae) * rr, 8, 0, 6.3); g.fill();
    }
  }

  // --- conseils du début (une fois chacun) ---
  var ASTUCES = ['debut', 'accroupi', 'fouille', 'extraction', 'gros', 'chien', 'garde', 'cachette', 'lumiere', 'vitrine', 'laser', 'camera', 'code', 'porte'];
  function astuce(cle) {
    if (!mission || P.vus[cle] || mission.astuce || ASTUCES.indexOf(cle) < 0) return;
    mission.astuce = cle;
    P.vus[cle] = 1;
    $('astuceTexte').textContent = T('astuce.' + cle + (cle === 'debut' && !document.body.classList.contains('souris') ? 'Doigt' : ''));
    montrer('astuce', true);
    mission.tAstuce = 9;
  }
  function fermerAstuce() { if (mission) mission.astuce = null; montrer('astuce', false); sauver(); }
  $('astuceOk').addEventListener('click', fermerAstuce);
  function conseils(dt) {
    var etat = partie.etat, v = etat.vo[mission.moi], N = mission.N, J = mission.J, i;
    if (mission.astuce) { mission.tAstuce -= dt; if (mission.tAstuce <= 0) fermerAstuce(); return; }
    mission.tConseil = (mission.tConseil || 0) - dt;
    if (mission.tConseil > 0) return;
    mission.tConseil = 0.5;
    if (!P.vus.debut) return astuce('debut');
    var k = N.piece[J.e * N.n + Math.floor(J.z) * N.W + Math.floor(J.x)], dedans = k >= 0 && !N.pieces[k].ext;
    if (dedans && !P.vus.accroupi) return astuce('accroupi');
    if (dedans && !P.vus.fouille && etat.t > 500) return astuce('fouille');
    if (v.pl >= 3 && !P.vus.extraction) return astuce('extraction');
    if (v.po >= 0 && !P.vus.gros) return astuce('gros');
    if (etat.ch && !P.vus.chien && etat.ch.e === J.e && (etat.ch.x - J.x) * (etat.ch.x - J.x) + (etat.ch.y - J.z) * (etat.ch.y - J.z) < 64) return astuce('chien');
    if (etat.dl >= 0 && !P.vus.porte) return astuce('porte');
    if (etat.kc >= 0 && !P.vus.code && dedans) return astuce('code');
    for (i = 0; i < etat.ga.length; i++) if (etat.ga[i].e === J.e && (etat.ga[i].x - J.x) * (etat.ga[i].x - J.x) + (etat.ga[i].y - J.z) * (etat.ga[i].y - J.z) < 196 && O.voit(N, etat, J.e, J.x, J.z, etat.ga[i].x, etat.ga[i].y, false)) { if (!P.vus.garde) return astuce('garde'); if (!P.vus.cachette) return astuce('cachette'); }
    if (mission.cible && mission.cible.genre === 'cont' && N.conts[mission.cible.i].ge === 'vitrine' && !P.vus.vitrine) return astuce('vitrine');
    if (mission.cible && mission.cible.genre === 'inter' && !P.vus.lumiere) return astuce('lumiere');
    for (i = 0; i < N.lasers.length; i++) if (N.lasers[i].e === J.e && !P.vus.laser && Math.abs((N.lasers[i].x1 + N.lasers[i].x2) / 2 - J.x) + Math.abs((N.lasers[i].y1 + N.lasers[i].y2) / 2 - J.z) < 9) return astuce('laser');
    for (i = 0; i < N.cameras.length; i++) if (N.cameras[i].e === J.e && etat.cm[i].on && !P.vus.camera && Math.abs(N.cameras[i].x - J.x) + Math.abs(N.cameras[i].y - J.z) < 12) return astuce('camera');
  }
