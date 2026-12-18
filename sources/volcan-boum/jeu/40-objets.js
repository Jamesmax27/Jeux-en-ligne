
  // --- Bombes, marqueurs, explosions, particules ----------------------------------------------
  let MAT_BOMBE = null;
  function creerBombe(grosse) {
    if (!MAT_BOMBE) {
      MAT_BOMBE = {
        corps: new T.MeshLambertMaterial({ color: '#241a26', emissive: '#3a0800', emissiveIntensity: 0.6 }),
        bande: new T.MeshBasicMaterial({ color: '#ff7a1a' }),
        meche: new T.MeshLambertMaterial({ color: '#c9b28a' }),
        etincelle: new T.MeshBasicMaterial({ color: '#ffe066' }),
      };
    }
    const G = geos(), g = new T.Group();
    g.add(piece(G.sphere, MAT_BOMBE.corps, 0, 0, 0, 0.24));
    const bande = piece(G.cyl, MAT_BOMBE.bande, 0, 0, 0, 0.245, 0.05, 0.245);
    g.add(bande);
    if (grosse) { const b2 = piece(G.cyl, MAT_BOMBE.bande, 0, 0.1, 0, 0.215, 0.04, 0.215); g.add(b2); }
    const m = piece(G.cyl, MAT_BOMBE.meche, 0.06, 0.26, 0, 0.025, 0.14, 0.025); m.rotation.z = -0.4; g.add(m);
    const e = piece(G.petite, MAT_BOMBE.etincelle, 0.1, 0.34, 0, 0.06); g.add(e);
    g.userData.etincelle = e;
    return g;
  }

  // Réserves d'objets réutilisés (jamais créés pendant la partie, sauf au-delà de la réserve).
  const BOMBES_SOL = [], BOMBES_VOL = [], MARQUEURS = [], ECLATS = [], DALLES = [];
  function prendre(liste, k, fabrique) {
    while (liste.length <= k) liste.push(fabrique());
    return liste[k];
  }
  function cacherDepuis(liste, k) { for (let i = k; i < liste.length; i++) liste[i].visible = false; }

  function fabriqueBombeSol() { const g = new T.Group(); const n = creerBombe(false), gr = creerBombe(true); gr.scale.setScalar(1.4); g.add(n, gr); g.userData = { n, gr }; R3.scene.add(g); return g; }
  function fabriqueBombeVol() { const g = new T.Group(); const n = creerBombe(false), gr = creerBombe(true); gr.scale.setScalar(1.4); const v = creerBombe(false); v.scale.setScalar(1.25); g.add(n, gr, v); g.userData = { n, gr, v }; R3.scene.add(g); return g; }
  // Marqueur d'impact : un anneau de la taille du cratère, un disque qui se remplit, un halo.
  function fabriqueMarqueur() {
    const g = new T.Group();
    const anneau = new T.Mesh(new T.RingGeometry(0.9, 1, 48), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95, depthWrite: false, side: T.DoubleSide }));
    const disque = new T.Mesh(new T.CircleGeometry(1, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.38, depthWrite: false, side: T.DoubleSide }));
    const zebre = new T.Mesh(new T.RingGeometry(0.72, 0.84, 24, 1, 0, Math.PI * 2), new T.MeshBasicMaterial({ color: '#1a0c0c', transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide }));
    for (const m of [anneau, disque, zebre]) { m.rotation.x = -Math.PI / 2; g.add(m); }
    anneau.position.y = 0.06; disque.position.y = 0.05; zebre.position.y = 0.055;
    g.userData = { anneau, disque, zebre };
    R3.scene.add(g);
    return g;
  }
  function fabriqueEclat() {
    const g = new T.Group();
    const boule = new T.Mesh(GEO.sphere || geos().sphere, new T.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending }));
    const onde = new T.Mesh(new T.RingGeometry(0.85, 1, 48), new T.MeshBasicMaterial({ color: '#ffb060', transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }));
    onde.rotation.x = -Math.PI / 2; onde.position.y = 0.15;
    g.add(boule, onde);
    g.userData = { boule, onde, t: 99, r: 1, fort: false };
    g.visible = false;
    R3.scene.add(g);
    return g;
  }
  function fabriqueDalle() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d');
    x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.lineCap = 'round';
    for (let k = 0; k < 7; k++) {
      const a = k / 7 * Math.PI * 2 + 0.3;
      x.beginPath(); x.moveTo(64, 64);
      let px = 64, py = 64;
      for (let s = 0; s < 4; s++) { px += Math.cos(a + (Math.random() - 0.5)) * 15; py += Math.sin(a + (Math.random() - 0.5)) * 15; x.lineTo(px, py); }
      x.stroke();
    }
    x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.stroke();
    const tex = new T.CanvasTexture(c);
    const m = new T.Mesh(new T.CircleGeometry(1, 32), new T.MeshBasicMaterial({ map: tex, color: '#ffb05a', transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04;
    R3.scene.add(m);
    return m;
  }

  // Particules : un seul nuage de points, mis à jour sur l'appareil (étincelles, éclaboussures, fumée).
  const PART = { n: 900, pos: null, col: null, vit: null, vie: null, points: null, k: 0 };
  function creerParticules() {
    PART.n = R3.qualite > 1 ? 1400 : 800;
    PART.pos = new Float32Array(PART.n * 3); PART.col = new Float32Array(PART.n * 3);
    PART.vit = new Float32Array(PART.n * 3); PART.vie = new Float32Array(PART.n);
    for (let i = 0; i < PART.n; i++) PART.pos[i * 3 + 1] = -50;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(PART.pos, 3));
    g.setAttribute('color', new T.BufferAttribute(PART.col, 3));
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    g.attributes.color.setUsage(T.DynamicDrawUsage);
    PART.points = new T.Points(g, new T.PointsMaterial({ size: 0.34, vertexColors: true, map: textureRonde(), transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    PART.points.frustumCulled = false;
    R3.scene.add(PART.points);
  }
  function jaillir(x, y, z, n, force, couleur, haut) {
    if (!PART.points) return;
    const c = new T.Color(couleur);
    for (let k = 0; k < n; k++) {
      const i = PART.k; PART.k = (PART.k + 1) % PART.n;
      const a = Math.random() * Math.PI * 2, v = force * (0.3 + Math.random() * 0.7);
      PART.pos[i * 3] = x; PART.pos[i * 3 + 1] = y; PART.pos[i * 3 + 2] = z;
      PART.vit[i * 3] = Math.cos(a) * v; PART.vit[i * 3 + 1] = (haut || 1) * force * (0.5 + Math.random()); PART.vit[i * 3 + 2] = Math.sin(a) * v;
      PART.vie[i] = 0.6 + Math.random() * 0.8;
      PART.col[i * 3] = c.r; PART.col[i * 3 + 1] = c.g; PART.col[i * 3 + 2] = c.b;
    }
  }
  function animerParticules(dt) {
    if (!PART.points) return;
    for (let i = 0; i < PART.n; i++) {
      if (PART.vie[i] <= 0) continue;
      PART.vie[i] -= dt;
      if (PART.vie[i] <= 0) { PART.pos[i * 3 + 1] = -50; continue; }
      PART.vit[i * 3 + 1] -= 9 * dt;
      PART.pos[i * 3] += PART.vit[i * 3] * dt; PART.pos[i * 3 + 1] += PART.vit[i * 3 + 1] * dt; PART.pos[i * 3 + 2] += PART.vit[i * 3 + 2] * dt;
      const f = Math.min(1, PART.vie[i] * 1.5);
      PART.col[i * 3] *= 0.985; PART.col[i * 3 + 1] *= 0.97; PART.col[i * 3 + 2] *= 0.96;
      if (PART.pos[i * 3 + 1] < -1.5) PART.vie[i] = 0;
      if (f < 0.05) PART.vie[i] = 0;
    }
    PART.points.geometry.attributes.position.needsUpdate = true;
    PART.points.geometry.attributes.color.needsUpdate = true;
  }

  let iEclat = 0;
  function explosion(x, z, grosse, volcan) {
    const g = prendre(ECLATS, iEclat, fabriqueEclat);
    iEclat = (iEclat + 1) % 10;
    g.position.set(x, 0, z);
    g.userData.t = 0; g.userData.r = (grosse ? C.souffleGros : C.souffle) / U; g.userData.fort = grosse;
    g.userData.boule.material.color.set(volcan ? '#ffb347' : '#ffd27a');
    g.visible = true;
    jaillir(x, 0.3, z, grosse ? 70 : 46, grosse ? 9 : 7, '#ffb347', 1.2);
    jaillir(x, 0.2, z, 24, 4, '#ff4a1a', 0.8);
    jaillir(x, 0.1, z, 18, 2.5, '#7a5a6a', 0.6);
  }
  function animerEclats(dt) {
    for (const g of ECLATS) {
      if (!g.visible) continue;
      const u = g.userData;
      u.t += dt;
      const k = u.t / 0.45;
      if (k >= 1) { g.visible = false; continue; }
      u.boule.scale.setScalar(0.4 + k * (u.fort ? 2.6 : 2));
      u.boule.position.y = 0.5 + k * 0.6;
      u.boule.material.opacity = 1 - k;
      u.onde.scale.setScalar(0.3 + k * u.r);
      u.onde.material.opacity = 0.85 * (1 - k);
    }
  }
