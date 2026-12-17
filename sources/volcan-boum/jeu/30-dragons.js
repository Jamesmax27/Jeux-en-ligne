
  // --- Dragonneaux (fabriqués par le code) ----------------------------------------------------
  // Modèle tourné vers +Z. Chaque place a sa couleur ET ses cornes, sa crête et sa queue :
  // on reconnaît un dragonneau même sans voir les couleurs.
  const DRAGONS = [];
  const GEO = {};
  function geos() {
    if (GEO.sphere) return GEO;
    GEO.sphere = new T.SphereGeometry(1, 18, 12);
    GEO.petite = new T.SphereGeometry(1, 10, 8);
    GEO.cone = new T.ConeGeometry(1, 1, 10);
    GEO.cyl = new T.CylinderGeometry(1, 1, 1, 10);
    // aile : un triangle épais
    const aile = new T.BufferGeometry();
    aile.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 0.7, 0.45, -0.25, 0.55, -0.05, -0.35, 0, 0, 0, 0.55, -0.05, -0.35, 0.7, 0.45, -0.25], 3));
    aile.computeVertexNormals();
    GEO.aile = aile;
    return GEO;
  }
  function eclaircir(hex, k) {
    const c = new T.Color(hex);
    c.r = c.r + (1 - c.r) * k; c.g = c.g + (1 - c.g) * k; c.b = c.b + (1 - c.b) * k;
    return c;
  }
  function assombrir(hex, k) { const c = new T.Color(hex); c.multiplyScalar(1 - k); return c; }
  function piece(geo, mat, x, y, z, sx, sy, sz) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    return m;
  }

  function creerDragon(i) {
    const G = geos(), coul = COULEURS[i];
    const corps = new T.MeshLambertMaterial({ color: coul });
    const ventre = new T.MeshLambertMaterial({ color: eclaircir(coul, 0.65) });
    const acc = new T.MeshLambertMaterial({ color: assombrir(coul, 0.45) });
    const corne = new T.MeshLambertMaterial({ color: '#fff1d6' });
    const blanc = new T.MeshBasicMaterial({ color: '#ffffff' });
    const noir = new T.MeshBasicMaterial({ color: '#120812' });
    const racine = new T.Group();
    const bas = new T.Group();            // tout ce qui suit le sautillement
    racine.add(bas);
    bas.add(piece(G.sphere, corps, 0, 0.55, 0, 0.43, 0.42, 0.48));
    bas.add(piece(G.sphere, ventre, 0, 0.5, 0.17, 0.33, 0.34, 0.3));
    const tete = new T.Group();
    tete.position.set(0, 1.0, 0.18);
    bas.add(tete);
    tete.add(piece(G.sphere, corps, 0, 0, 0, 0.32, 0.3, 0.31));
    tete.add(piece(G.sphere, corps, 0, -0.07, 0.25, 0.21, 0.16, 0.2));
    tete.add(piece(G.petite, noir, 0.07, -0.02, 0.44, 0.025));
    tete.add(piece(G.petite, noir, -0.07, -0.02, 0.44, 0.025));
    for (const s of [-1, 1]) {
      tete.add(piece(G.petite, blanc, s * 0.13, 0.08, 0.22, 0.1));
      tete.add(piece(G.petite, noir, s * 0.135, 0.09, 0.3, 0.05));
    }
    // cornes : 8 dessins
    const cornes = (x, y, z, r, h, rx, rz) => { const m = piece(G.cone, corne, x, y, z, r, h, r); m.rotation.set(rx || 0, 0, rz || 0); tete.add(m); };
    switch (i) {
      case 0: cornes(0.12, 0.3, -0.04, 0.06, 0.22, -0.2, -0.25); cornes(-0.12, 0.3, -0.04, 0.06, 0.22, -0.2, 0.25); break;
      case 1: cornes(0, 0.33, 0.08, 0.08, 0.36, 0.25); break;
      case 2: cornes(0.16, 0.24, -0.12, 0.07, 0.32, -1.1, -0.4); cornes(-0.16, 0.24, -0.12, 0.07, 0.32, -1.1, 0.4); break;
      case 3: cornes(0, 0.32, 0, 0.05, 0.18); cornes(0.11, 0.29, -0.05, 0.05, 0.16, 0, -0.3); cornes(-0.11, 0.29, -0.05, 0.05, 0.16, 0, 0.3); break;
      case 4: cornes(0.3, 0.12, -0.02, 0.06, 0.34, 0, -1.25); cornes(-0.3, 0.12, -0.02, 0.06, 0.34, 0, 1.25); break;
      case 5: { for (const s of [-1, 1]) { const o = piece(G.sphere, acc, s * 0.27, 0.16, -0.06, 0.06, 0.17, 0.12); o.rotation.z = s * -0.6; tete.add(o); } break; }
      case 6: for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.32; cornes(Math.sin(a) * 0.2, 0.27, Math.cos(a) * 0.04 - 0.08, 0.035, 0.12, 0, -a); } break;
      default: for (const s of [-1, 1]) { cornes(s * 0.13, 0.3, -0.05, 0.05, 0.3, -0.3, -s * 0.3); cornes(s * 0.22, 0.36, -0.03, 0.03, 0.14, 0, -s * 1.1); }
    }
    // crête : pointes, nageoires ou boules
    for (let k = 0; k < 4; k++) {
      const z = -0.1 - k * 0.14, y = 0.96 - k * 0.12;
      let m;
      if (i % 3 === 0) { m = piece(G.cone, acc, 0, y, z, 0.07, 0.2, 0.07); m.rotation.x = -0.5; }
      else if (i % 3 === 1) { m = piece(G.sphere, acc, 0, y, z, 0.03, 0.12, 0.09); }
      else m = piece(G.sphere, acc, 0, y + 0.02, z, 0.07);
      bas.add(m);
    }
    // ailes
    const ailes = [];
    for (const s of [-1, 1]) {
      const a = new T.Mesh(G.aile, acc);
      a.position.set(s * 0.18, 0.82, -0.2);
      a.scale.set(s, 1, 1);
      bas.add(a); ailes.push(a);
    }
    // queue (pointe différente selon la place)
    const queue = new T.Group();
    queue.position.set(0, 0.38, -0.38);
    bas.add(queue);
    const q1 = piece(G.cone, corps, 0, 0, -0.2, 0.17, 0.5, 0.17); q1.rotation.x = -Math.PI / 2 - 0.35; queue.add(q1);
    const bout = i % 2 ? piece(G.cone, acc, 0, -0.12, -0.5, 0.11, 0.18, 0.03) : piece(G.sphere, acc, 0, -0.12, -0.48, 0.08);
    queue.add(bout);
    // pattes et bras
    const pattes = [];
    for (const s of [-1, 1]) {
      const p = piece(G.sphere, acc, s * 0.2, 0.1, 0.06, 0.13, 0.1, 0.17);
      bas.add(p); pattes.push(p);
    }
    const bras = [];
    for (const s of [-1, 1]) {
      const b = piece(G.sphere, corps, s * 0.4, 0.62, 0.16, 0.1);
      bas.add(b); bras.push(b);
    }
    // bombe portée, au-dessus de la tête
    const portee = creerBombe(false);
    portee.position.set(0, 1.58, 0.1);
    portee.visible = false;
    bas.add(portee);
    // anneau au sol : ma place
    const anneau = new T.Mesh(new T.RingGeometry(0.55, 0.68, 32), new T.MeshBasicMaterial({ color: coul, transparent: true, opacity: 0.85, depthWrite: false }));
    anneau.rotation.x = -Math.PI / 2; anneau.position.y = 0.02;
    racine.add(anneau);
    racine.visible = false;
    R3.scene.add(racine);
    return { i, racine, bas, tete, ailes, queue, pattes, bras, portee, anneau, phase: Math.random() * 6, x: 0, z: 0, angle: 0, vu: false };
  }

  // Rochers des spectateurs : un par place, au bord de la lave, hors de l'île.
  const ROCHERS = [];
  function creerRochers() {
    const mat = new T.MeshLambertMaterial({ color: '#4a3446' });
    for (let i = 0; i < 8; i++) {
      const m = new T.Mesh(new T.CylinderGeometry(0.75, 1.1, 1.9, 7), mat);
      m.visible = false;
      R3.scene.add(m);
      ROCHERS.push(m);
    }
  }
  function placerRochers(e) {
    const R = O.rayonIle(e) / U + 4.5;
    for (let i = 0; i < 8; i++) {
      const a = (i / Math.max(e.n, 1)) * Math.PI * 2 + 0.3;
      ROCHERS[i].position.set(Math.cos(a) * R, -0.75, Math.sin(a) * R);
    }
  }

  function preparerDragons() {
    if (DRAGONS.length) return;
    for (let i = 0; i < 8; i++) DRAGONS.push(creerDragon(i));
    creerRochers();
  }

  // Pose et anime un dragonneau d'après la simulation. f : état interpolé { x, y, d, v, b, kt, m, tc }.
  function poserDragon(D, f, e, tRendu, dt, moi) {
    D.racine.visible = true;
    D.anneau.visible = !!moi && f.v;
    const rocher = ROCHERS[D.i];
    let x = f.x / U, z = f.y / U, y = 0;
    let angle = f.d / 64 * Math.PI * 2;
    const bouge = f.v && f.m >= 0 && f.kt === 0;
    D.phase += dt * (bouge ? 13 : 3);
    D.bas.position.y = bouge ? Math.abs(Math.sin(D.phase)) * 0.12 : Math.sin(D.phase) * 0.02;
    D.bas.rotation.x = f.kt > 0 ? -0.45 : 0;
    D.pattes[0].position.z = 0.06 + (bouge ? Math.sin(D.phase) * 0.14 : 0);
    D.pattes[1].position.z = 0.06 - (bouge ? Math.sin(D.phase) * 0.14 : 0);
    const flap = Math.sin(R3.temps * (bouge ? 16 : 5) + D.i) * (bouge ? 0.5 : 0.18);
    D.ailes[0].rotation.y = 0.3 + flap; D.ailes[1].rotation.y = -0.3 - flap;
    D.queue.rotation.y = Math.sin(R3.temps * 4 + D.i) * 0.35;
    D.portee.visible = f.b > 0;
    D.portee.scale.setScalar(f.b === 2 ? 1.45 : 1);
    D.portee.position.y = 1.58 + Math.sin(R3.temps * 6 + D.i) * 0.05;
    D.bras[0].position.y = D.bras[1].position.y = f.b > 0 ? 1.15 : 0.62;
    if (!f.v) {
      // chute : il s'enfonce dans la lave (1 s), puis s'assoit sur son rocher
      const depuis = (tRendu - f.tc) / 20;
      if (depuis < 1.1) {
        y = -depuis * 2.2; angle += depuis * 9;
        rocher.visible = false;
      } else {
        rocher.visible = true;
        x = rocher.position.x; z = rocher.position.z; y = 0.2;
        angle = Math.atan2(-z, -x);
        D.bas.position.y = Math.abs(Math.sin(R3.temps * 2 + D.i)) * 0.05;
      }
    } else rocher.visible = false;
    D.racine.position.set(x, y, z);
    D.racine.rotation.y = Math.PI / 2 - angle;
    D.x = x; D.z = z; D.angle = angle;
  }
