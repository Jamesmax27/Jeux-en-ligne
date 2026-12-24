  // =============================================================================================
  // Démonstration derrière les menus : huit robots s'affrontent pour de vrai (la simulation du jeu, sur
  // l'appareil, sans réseau ni son). La caméra suit un pilote de dos et passe à un autre toutes les 9 s, ou
  // à celui qui l'a éliminé. Un match fini, un autre commence dans une autre arène.
  // Rien de tout cela pour l'affiche, les images du jeu ni la vue fixe du mode test.
  // =============================================================================================
  const DEMO = { s: null, ar: null, A: null, acc: 0, prec: [], aff: [], suivi: -1, depuis: 0, attente: 0, prochain: -1, n: 0, coupe: true, cam: { x: 0, y: 0, z: 0 } };
  function demoPossible() { return !!M && !window.JEL_AFFICHE && !window.JEL_APERCU && !VUE.fixe; }

  // Seulement dans une arène dont la carte des robots est prête (jeu/84-cartes.js) : la bâtir d'un coup
  // figerait l'écran plusieurs secondes sur un téléphone lent. Aucune encore : faux, le fond tourne seul.
  function demarrerDemo() {
    const pretes = O.NOMS_ARENES.filter(cartePrete);
    if (!pretes.length) return false;
    const graine = (Math.random() * 0x7fffffff) >>> 0;
    const arene = pretes[(graine + DEMO.n++) % pretes.length];
    const config = TR.configMode(SIM, { mode: 'cps8', carte: arene, niveau: 3 }, 0, graine);
    for (let c = 0; c < config.ctl.length; c++) config.ctl[c] = c % 3 === 2 ? 2 : 3;
    const s = new TR.Simulation(SIM, graine, config);
    // le compte à rebours passe sans être montré
    for (let i = 0; i < 200 && s.etat.ph < 2 && !s.resultat; i++) s.avancer([]);
    O.sorties();
    const avant = DEMO.ar;
    DEMO.s = s; DEMO.A = O.areneDe(s.etat); DEMO.ar = construireArene(O.NOMS_ARENES[s.etat.ar]);
    if (avant !== DEMO.ar) oublierArene(avant);
    DEMO.acc = 0; DEMO.suivi = -1; DEMO.depuis = 0; DEMO.attente = 0; DEMO.prochain = -1; DEMO.coupe = true;
    DEMO.prec = s.etat.p.map((p) => ({ x: p.x, y: p.y, z: p.z, l: p.l, nv: p.nv }));
    DEMO.aff = s.etat.p.map(() => ({ marche: 0, vit: 0, x: 0, z: 0 }));
    if (M) M.vider();
    return true;
  }

  // Ticks de la démonstration (3 au plus par image) et leurs effets.
  function avancerDemo(dt) {
    if (!demoPossible()) return;
    if (!DEMO.s && !demarrerDemo()) return;
    const s = DEMO.s;
    DEMO.acc += Math.min(dt, 0.1);
    let n = 0;
    while (DEMO.acc >= TICK && n < 3) {
      DEMO.acc -= TICK; n++;
      const e = s.etat;
      for (let c = 0; c < e.p.length; c++) { const p = e.p[c], q = DEMO.prec[c]; q.x = p.x; q.y = p.y; q.z = p.z; q.l = p.l; q.nv = p.nv; }
      s.avancer([]);
      effetsDemo(s.etat);
      if (s.resultat) { DEMO.s = null; return; }
    }
    if (DEMO.acc > TICK) DEMO.acc = TICK * 0.99;
    for (let i = LUMS.length - 1; i >= 0; i--) { LUMS[i].age += dt; if (LUMS[i].age > LUMS[i].vie) LUMS.splice(i, 1); }
    DEMO.depuis += dt;
    if (DEMO.attente > 0) DEMO.attente -= dt;
  }
  function effetsDemo(e) {
    for (const s of O.sorties()) {
      switch (s.type) {
        case 'rayon': traceurRayon(s.b, s.c - 0.3, s.d, s.e, s.f, s.g, couleurPilote(e, s.a), false); impact(s.e, s.f, s.g, false); break;
        case 'explosion': explosionVue(s.b, s.c, s.d, couleurPilote(e, s.a)); break;
        case 'rebond': if (M) for (let i = 0; i < 4; i++) M.particule(s.a, s.b, -s.c, (Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3, 0.25, 0.08, 0.01, 1, 0.5, 0.9, 1, 3, 1); break;
        case 'apparition': apparitionVue(s.b, s.c, s.d, couleurPilote(e, s.a)); break;
        case 'portail': eclatPortail(s.b, s.c, s.d); break;
        case 'elim': {
          const v = s.a, q = DEMO.prec[v];
          if (q) desintegrer(q.x, q.y, q.z, couleurPilote(e, v));
          if (v === DEMO.suivi) { DEMO.attente = 1.6; DEMO.prochain = s.b >= 0 && s.b !== v ? s.b : -1; }
          break;
        }
      }
    }
    CAM.secousse = 0;
  }

  // Pilote suivi : celui qui vient d'éliminer le précédent, sinon un pilote en vie au hasard.
  function choisirSuivi(e) {
    let c = DEMO.prochain;
    if (!(c >= 0 && e.p[c] && e.p[c].v > 0)) {
      const vivants = [];
      for (let i = 0; i < e.p.length; i++) if (e.p[i].v > 0 && i !== DEMO.suivi) vivants.push(i);
      if (!vivants.length) return;
      c = vivants[(Math.random() * vivants.length) | 0];
    }
    DEMO.suivi = c; DEMO.depuis = 0; DEMO.prochain = -1; DEMO.coupe = true;
  }

  const PD = [0, 0, 0, 0];     // position affichée d'un pilote : x, y, z, lacet
  function poseDemo(e, c, a) {
    const p = e.p[c], q = DEMO.prec[c] && DEMO.prec[c].nv === p.nv ? DEMO.prec[c] : p;
    PD[0] = lerp(q.x, p.x, a); PD[1] = lerp(q.y, p.y, a); PD[2] = lerp(q.z, p.z, a); PD[3] = q.l + angleCourt(p.l - q.l) * a;
    return PD;
  }

  function dessinerDemo(t, dt) {
    if (!demoPossible()) return false;
    if (!DEMO.s && !demarrerDemo()) return false;
    const s = DEMO.s, e = s.etat, ar = DEMO.ar, A = DEMO.A, a = borne(DEMO.acc / TICK, 0, 1);
    if (VUE.posee !== ar) { poserAmbiance(ar); VUE.posee = ar; }
    if (DEMO.suivi < 0 || (DEMO.attente <= 0 && (e.p[DEMO.suivi].v <= 0 || DEMO.depuis > 9))) choisirSuivi(e);
    // caméra de dos, 3,4 m derrière et 0,8 m au-dessus de la tête, ramenée devant les murs
    if (DEMO.suivi >= 0) {
      const P = poseDemo(e, DEMO.suivi, a), hx = P[0], hy = P[1] + 1.55, hz = P[2];
      const sl = Math.sin(P[3]), cl = Math.cos(P[3]);
      let vx = -sl * 3.4, vy = 0.8, vz = cl * 3.4;
      const lg = Math.hypot(vx, vy, vz), d = O.rayon(A, hx, hy, hz, vx / lg, vy / lg, vz / lg, lg + 0.4);
      if (d < lg + 0.3) { const k = Math.max(0.15, (d - 0.3) / lg); vx *= k; vy *= k; vz *= k; }
      const C = DEMO.cam, k = DEMO.coupe ? 1 : 1 - Math.exp(-dt * 6);
      C.x += (hx + vx - C.x) * k; C.y += (hy + vy - C.y) * k; C.z += (hz + vz - C.z) * k;
      DEMO.coupe = false;
      // regard : un peu devant le pilote
      const bx = hx + sl * 4 - C.x, by = hy - 0.3 - C.y, bz = hz - cl * 4 - C.z;
      CAM.x = C.x; CAM.y = C.y; CAM.z = C.z;
      CAM.l = O.lacetDe(bx, bz); CAM.t = Math.atan2(by, Math.hypot(bx, bz));
    }
    CAM.fov = fovVertical();
    M.debut({ x: CAM.x, y: CAM.y, z: -CAM.z, lacet: CAM.l, tangage: CAM.t, fov: CAM.fov, temps: t, secousse: 0 });
    dessinerArene(ar, e, t, null, -1);
    // pilotes
    for (let c = 0; c < e.p.length; c++) {
      const p = e.p[c];
      if (p.v <= 0) continue;
      const P = poseDemo(e, c, a), f = DEMO.aff[c];
      const v = Math.hypot(P[0] - f.x, P[2] - f.z) / Math.max(dt, 1e-3);
      f.x = P[0]; f.z = P[2];
      f.vit += (Math.min(v, 20) - f.vit) * Math.min(1, dt * 10);
      if (p.s) f.marche += f.vit * dt * 1.9;
      let eclat = 0;
      if (p.pr > 0) eclat = 0.35 + 0.25 * Math.sin(t * 20);
      else if (p.bo[O.B_BOUCLIER] > 0) eclat = 0.18 + 0.1 * Math.sin(t * 6);
      const te = p.bo[O.B_DEGATS] > 0 ? 0.35 + 0.25 * Math.sin(t * 9) : 0;
      M.poser(modelePilote(couleurPilote(e, c)), P[0], P[1], -P[2], P[3], 1, 1 + te, 1 - te * 0.6, 1 + te * 0.4, eclat, f.marche, p.s ? borne(f.vit / R.vitesse, 0, 1) : 0.25, te, p.bo[O.B_INVISIBLE] > 0 ? 0.3 : 1);
    }
    // boules d'énergie et bonus
    for (const b of e.b) {
      const k = a * TICK, col = couleurPilote(e, b.c);
      M.poser(modeleBoule(col), b.x + b.vx * k, b.y + b.vy * k, -(b.z + b.vz * k), t * 4, b.f > 1 ? 1.35 : 1);
    }
    for (let i = 0; i < A.obj.length; i++) {
      const ob = A.obj[i];
      if (e.o[i] > 0) continue;
      if (!e.bn && ob.t !== 'sante' && ob.t !== 'mega' && ob.t !== 'armure') continue;
      M.poser(modeleObjet(ob.t), ob.x, ob.y + 0.85 + Math.sin(t * 2.4 + i) * 0.1, -ob.z, t * 1.6 + i, 1);
    }
    // lumières : éclairs passagers, puis les lampes les plus proches
    let n = 0;
    for (let i = LUMS.length - 1; i >= 0 && n < 4; i--, n++) {
      const L = LUMS[i], k = 1 - L.age / L.vie;
      M.lumiere(L.x, L.y, -L.z, L.r * k, L.v * k, L.b * k, L.portee);
    }
    const proches = ar.lampes.slice().sort((p, q) => (Math.hypot(p.x - CAM.x, p.y - CAM.y, p.z - CAM.z) - p.p) - (Math.hypot(q.x - CAM.x, q.y - CAM.y, q.z - CAM.z) - q.p));
    for (let i = 0; i < proches.length && n < 6; i++, n++) { const L = proches[i]; M.lumiere(L.x, L.y, -L.z, L.r, L.v, L.b, L.p); }
    M.fin();
    return true;
  }
