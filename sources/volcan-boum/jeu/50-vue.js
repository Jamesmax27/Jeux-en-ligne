
  // --- Dessin d'un état de la partie (entre deux ticks : position intermédiaire) ----------------
  const CAM = { yaw: 0, x: 0, z: 0, secousse: 0, orbite: 0, cible: null, vise: false, mode: 'jeu', haut: 0, recul: 0, pose: null };
  const VISEE = { actif: false, x: 0, y: 0, mesh: null, points: [] };

  function creerVisee() {
    const g = new T.Group();
    const a = new T.Mesh(new T.RingGeometry(0.85, 1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
    a.rotation.x = -Math.PI / 2; a.position.y = 0.07;
    const croix = new T.Mesh(new T.RingGeometry(0.05, 0.16, 16), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false, side: T.DoubleSide }));
    croix.rotation.x = -Math.PI / 2; croix.position.y = 0.07;
    g.add(a, croix);
    g.visible = false;
    R3.scene.add(g);
    VISEE.mesh = g;
    VISEE.anneau = a;
    const mat = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
    for (let k = 0; k < 12; k++) { const p = new T.Mesh(geos().petite, mat); p.scale.setScalar(0.07); p.visible = false; R3.scene.add(p); VISEE.points.push(p); }
    // marée : bande du bord qui va être noyée
    const maree = new T.Mesh(new T.RingGeometry(0.9, 1, 96), new T.MeshBasicMaterial({ color: '#ff3d2e', transparent: true, opacity: 0.4, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    maree.rotation.x = -Math.PI / 2; maree.position.y = 0.06; maree.visible = false;
    R3.scene.add(maree);
    R3.maree = maree;
  }

  // Position d'un combattant entre l'état précédent et l'état courant.
  function fighterVu(e, p, i, a) {
    const f = e.f[i];
    if (!p || !p.f || p.r !== e.r || p.ph !== e.ph || !p.f[i] || p.f[i].v !== f.v) return f;
    const q = p.f[i];
    if (Math.abs(f.x - q.x) > 600 || Math.abs(f.y - q.y) > 600) return f;
    return { x: q.x + (f.x - q.x) * a, y: q.y + (f.y - q.y) * a, d: f.d, v: f.v, b: f.b, kt: f.kt, m: f.m, tc: f.tc };
  }

  function rayonCratere(b) { return (b.g === 1 ? C.cratereGros : C.cratere) / U; }

  // Horloge du dessin, en ticks de la manche : elle continue entre deux manches (e.t s'y arrête)
  // et après la fin d'une partie sur l'appareil (tPlus : ticks écoulés depuis), pour finir les chutes.
  const HORLOGE = { k1: 0, t1: 0 };
  function tempsRendu(e, alpha, tPlus) {
    if (e.ph === 0) return 0;
    if (e.ph === 1) { HORLOGE.k1 = e.k; HORLOGE.t1 = e.t; return e.t - 1 + alpha + (tPlus || 0); }
    return HORLOGE.t1 + (e.k - HORLOGE.k1) - 1 + alpha + (tPlus || 0);
  }

  function dessinerEtat(e, prec, alpha, moi, dt, tPlus) {
    if (!e || !e.f) return;
    preparerDragons();
    if (!VISEE.mesh) creerVisee();
    if (!PART.points) creerParticules();
    if (CAM.r !== e.r || CAM.n !== e.n) { CAM.r = e.r; CAM.n = e.n; placerRochers(e); }
    majSol(e);
    const tRendu = tempsRendu(e, alpha, tPlus);
    HORLOGE.rendu = tRendu;
    // dragonneaux
    for (let i = 0; i < 8; i++) {
      const D = DRAGONS[i];
      if (i >= e.n) { D.racine.visible = false; ROCHERS[i].visible = false; continue; }
      poserDragon(D, fighterVu(e, prec, i, alpha), e, tRendu, dt, i === moi);
    }
    // bombes au sol
    let k = 0;
    for (const b of e.bs) {
      const g = prendre(BOMBES_SOL, k++, fabriqueBombeSol);
      g.visible = true;
      g.userData.n.visible = !b.g; g.userData.gr.visible = !!b.g;
      g.position.set(b.x / U, 0.24 + Math.sin(R3.temps * 3 + b.i) * 0.03, b.y / U);
      g.rotation.y = R3.temps * 0.8 + b.i;
      const et = b.g ? g.userData.gr.userData.etincelle : g.userData.n.userData.etincelle;
      et.scale.setScalar(0.05 + Math.abs(Math.sin(R3.temps * 18 + b.i)) * 0.05);
    }
    cacherDepuis(BOMBES_SOL, k);
    // bombes en vol et leurs marqueurs
    k = 0;
    for (const b of e.bv) {
      const m = prendre(MARQUEURS, k, fabriqueMarqueur), v = prendre(BOMBES_VOL, k, fabriqueBombeVol);
      k++;
      const duree = b.ke - b.k0, p = clamp((tRendu - b.k0) / duree, 0, 1), r = rayonCratere(b);
      const coul = b.o >= 0 ? COULEURS[b.o] : COULEUR_VOLCAN;
      m.visible = true;
      m.position.set(b.x / U, 0, b.y / U);
      m.scale.set(r, 1, r);
      const U2 = m.userData;
      U2.anneau.material.color.set(coul);
      U2.disque.material.color.set(coul);
      U2.disque.scale.setScalar(Math.max(0.02, p));
      U2.disque.material.opacity = 0.25 + p * 0.35;
      U2.anneau.material.opacity = p > 0.75 ? 0.6 + 0.4 * Math.abs(Math.sin(R3.temps * 30)) : 0.95;
      U2.zebre.visible = b.o < 0;
      U2.zebre.rotation.z = R3.temps * 2;
      // la bombe suit une cloche
      const x0 = b.x0 / U, z0 = b.y0 / U, x1 = b.x / U, z1 = b.y / U;
      const dist = Math.hypot(x1 - x0, z1 - z0), h = b.o < 0 ? 10 + dist * 0.25 : 2.2 + dist * 0.2, y0 = b.o < 0 ? -1.5 : 1.6;
      v.visible = true;
      v.userData.n.visible = b.g === 0; v.userData.gr.visible = b.g === 1; v.userData.v.visible = b.g === 2;
      v.position.set(lerp(x0, x1, p), y0 * (1 - p) + 4 * h * p * (1 - p) + 0.24 * p, lerp(z0, z1, p));
      v.rotation.x = p * 9; v.rotation.z = p * 5;
    }
    cacherDepuis(MARQUEURS, k); cacherDepuis(BOMBES_VOL, k);
    // dalles fissurées
    k = 0;
    for (let j = 0; j < e.dl.length; j += 3) {
      const d = prendre(DALLES, k++, fabriqueDalle);
      d.visible = true;
      d.position.set(e.dl[j] / U, 0.04, e.dl[j + 1] / U);
      d.scale.setScalar(C.dalles.rayon / U);
      const s = e.dl[j + 2];
      if (s > 0) { const reste = (s - tRendu) / C.dalles.delai; d.material.color.set('#ff3d2e'); d.material.opacity = 0.6 + 0.4 * Math.abs(Math.sin(R3.temps * (10 + (1 - reste) * 30))); }
      else { d.material.color.set('#ffb05a'); d.material.opacity = 0.45; }
    }
    cacherDepuis(DALLES, k);
    // marée qui s'annonce
    const pm = O.phaseMaree(e, e.t);
    if (R3.maree) {
      R3.maree.visible = pm === 1;
      if (pm === 1) {
        const ro = O.rayonIle(e) - e.er, ri = ro - C.maree.recul;
        R3.maree.scale.set(ro / U, ro / U, 1);
        R3.maree.geometry.dispose();
        R3.maree.geometry = new T.RingGeometry(ri / ro, 1, 96);
        R3.maree.material.opacity = 0.25 + 0.25 * Math.abs(Math.sin(R3.temps * 6));
      }
    }
  }

  // Visée affichée (marqueur fantôme et pointillés de la trajectoire) : sur cet appareil seulement.
  function dessinerVisee(e, moi) {
    const f = e && e.f && e.f[moi];
    const actif = VISEE.actif && f && f.v && e.ph === 1;
    VISEE.mesh.visible = !!actif;
    for (const p of VISEE.points) p.visible = !!actif;
    if (!actif) return;
    const D = DRAGONS[moi];
    const p = O.pointDeLancer(e, f, Math.round(VISEE.x), Math.round(VISEE.y));
    const x1 = p[0] / U, z1 = p[1] / U, r = (f.b === 2 ? C.cratereGros : C.cratere) / U;
    VISEE.mesh.position.set(x1, 0, z1);
    VISEE.mesh.scale.set(r, 1, r);
    VISEE.anneau.material.color.set(f.b ? COULEURS[moi] : '#9a8aa8');
    const x0 = D.x, z0 = D.z, dist = Math.hypot(x1 - x0, z1 - z0), h = 2.2 + dist * 0.2;
    VISEE.points.forEach((pt, k) => {
      const q = (k + 1) / (VISEE.points.length + 1);
      pt.position.set(lerp(x0, x1, q), 1.6 * (1 - q) + 4 * h * q * (1 - q), lerp(z0, z1, q));
      pt.material.opacity = f.b ? 0.8 : 0.3;
    });
  }

  // --- Caméra -----------------------------------------------------------------------------
  function placerCamera(e, moi, dt) {
    const cam = R3.camera, portrait = window.innerWidth < window.innerHeight;
    const D = moi >= 0 && e && e.f && moi < e.n ? DRAGONS[moi] : null;
    const debout = D && e.f[moi].v;
    let px, py, pz, lx, ly, lz;
    if (CAM.pose) {
      ({ px, py, pz, lx, ly, lz } = CAM.pose);
    } else if (debout && CAM.mode === 'jeu') {
      const recul = portrait ? 5.8 : 5.0, haut = portrait ? 3.7 : 3.1;
      CAM.x = lerp(CAM.x, D.x, Math.min(1, dt * 12)); CAM.z = lerp(CAM.z, D.z, Math.min(1, dt * 12));
      const fx = Math.cos(CAM.yaw), fz = Math.sin(CAM.yaw);
      px = CAM.x - fx * recul; py = haut; pz = CAM.z - fz * recul;
      lx = CAM.x + fx * 3.4; ly = 0.4; lz = CAM.z + fz * 3.4;
    } else {
      // vue d'ensemble : on tourne lentement autour de l'île
      const R = e && e.g ? O.rayonIle(e) / U : 16;
      CAM.orbite += dt * 0.08;
      const rr = R * (portrait ? 1.55 : 1.2), hh = R * (portrait ? 1.35 : 0.95);
      px = Math.cos(CAM.orbite) * rr; py = hh; pz = Math.sin(CAM.orbite) * rr;
      lx = 0; ly = -1; lz = 0;
      CAM.yaw = Math.atan2(-pz, -px);
      if (D) { CAM.x = D.x; CAM.z = D.z; }
    }
    if (CAM.secousse > 0) {
      const s = CAM.secousse;
      px += (Math.random() - 0.5) * s; py += (Math.random() - 0.5) * s; pz += (Math.random() - 0.5) * s;
      CAM.secousse = Math.max(0, CAM.secousse - dt * 1.6);
    }
    cam.position.set(px, py, pz);
    cam.lookAt(lx, ly, lz);
    animerCendres(dt, px, pz);
  }
