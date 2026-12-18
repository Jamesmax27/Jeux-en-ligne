
  // --- Scène 3D : ciel de nuit, caldeira, lac de lave, île ----------------------------------
  // 1 unité Three.js = 1 m. La simulation donne (x, y) en 1/256 m : x → X, y → Z.
  const T = window.THREE;
  const R3 = { ok: false, renderer: null, scene: null, camera: null, pixelRatio: 1, qualite: 2, temps: 0 };

  function creerScene() {
    const canvas = $('vue');
    try {
      R3.renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!(window.JEL_AFFICHE || window.JEL_APERCU) });
    } catch (e) { R3.renderer = null; }
    if (!R3.renderer) return false;
    const petit = Math.min(window.innerWidth, window.innerHeight) < 500;
    R3.qualite = petit ? 1 : 2;
    R3.pixelRatio = Math.min(window.devicePixelRatio || 1, petit ? 1.75 : 2);
    R3.renderer.setPixelRatio(R3.pixelRatio);
    R3.renderer.outputColorSpace = T.SRGBColorSpace;
    R3.scene = new T.Scene();
    R3.scene.background = new T.Color('#140a22');
    R3.scene.fog = new T.Fog('#2a0f22', 38, 150);
    R3.camera = new T.PerspectiveCamera(60, 1, 0.1, 500);
    R3.ciel = new T.HemisphereLight('#8a7bd0', '#ff5a1e', 1.05);
    R3.scene.add(R3.ciel);
    R3.lune = new T.DirectionalLight('#ffe2c8', 1.15);
    R3.lune.position.set(-30, 60, -20);
    R3.scene.add(R3.lune);
    creerCiel();
    creerLave();
    creerCaldeira();
    creerSol();
    creerCendres();
    R3.ok = true;
    redimensionner();
    return true;
  }

  // Petite tache ronde et douce : étoiles, cendres et étincelles (sans elle, des carrés).
  function textureRonde() {
    if (R3.rond) return R3.rond;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    R3.rond = new T.CanvasTexture(c);
    return R3.rond;
  }

  function redimensionner() {
    if (!R3.renderer) return;
    const w = window.innerWidth, h = window.innerHeight;
    R3.renderer.setPixelRatio(R3.pixelRatio);
    R3.renderer.setSize(w, h, false);
    R3.camera.aspect = w / h;
    R3.camera.fov = w < h ? 70 : 58;           // portrait : plus de terrain en largeur
    R3.camera.updateProjectionMatrix();
    const cq = $('calque');
    cq.width = Math.round(w * Math.min(2, window.devicePixelRatio || 1));
    cq.height = Math.round(h * Math.min(2, window.devicePixelRatio || 1));
  }

  // Ciel : dégradé de nuit rougi par le volcan, étoiles.
  function creerCiel() {
    const geo = new T.SphereGeometry(420, 32, 16);
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 haut = vec3(0.03,0.02,0.09); vec3 milieu = vec3(0.16,0.05,0.16); vec3 bas = vec3(0.55,0.16,0.08); vec3 c = h > 0.0 ? mix(milieu, haut, smoothstep(0.0,0.55,h)) : mix(milieu, bas, smoothstep(0.0,0.12,-h)); gl_FragColor = vec4(c,1.0); }',
    });
    R3.scene.add(new T.Mesh(geo, mat));
    const n = 700, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, h = 0.15 + Math.random() * 0.85, r = 380;
      pos[i * 3] = Math.cos(a) * r * Math.sqrt(1 - h * h); pos[i * 3 + 1] = h * r; pos[i * 3 + 2] = Math.sin(a) * r * Math.sqrt(1 - h * h);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    R3.scene.add(new T.Points(g, new T.PointsMaterial({ color: '#fff3e6', size: 2.2, sizeAttenuation: true, fog: false, map: textureRonde(), transparent: true, depthWrite: false })));
  }

  // Lac de lave animé (sous l'île, jusqu'aux falaises de la caldeira).
  function creerLave() {
    const geo = new T.CircleGeometry(160, 64);
    geo.rotateX(-Math.PI / 2);
    R3.lave = new T.ShaderMaterial({
      uniforms: { temps: { value: 0 } },
      vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: [
        'uniform float temps; varying vec2 vW;',
        'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }',
        'float b(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }',
        'void main(){',
        '  vec2 p = vW * 0.22; float t = temps * 0.12;',
        '  float n = b(p + vec2(t, -t*0.7)) * 0.55 + b(p*2.3 - vec2(t*1.3, t)) * 0.3 + b(p*5.0 + t) * 0.15;',
        '  float veine = smoothstep(0.45, 0.62, n);',
        '  vec3 c = mix(vec3(0.42,0.04,0.02), vec3(1.0,0.36,0.05), veine);',
        '  c = mix(c, vec3(1.0,0.86,0.35), smoothstep(0.7, 0.86, n));',
        '  float d = length(vW); c *= mix(1.0, 0.35, smoothstep(40.0, 150.0, d));',
        '  gl_FragColor = vec4(c, 1.0);',
        '}',
      ].join('\n'),
    });
    const m = new T.Mesh(geo, R3.lave);
    m.position.y = -1.6;
    R3.scene.add(m);
  }

  // Falaises de la caldeira, au loin tout autour (rochers déchiquetés, pied rougeoyant).
  function creerCaldeira() {
    const seg = 96, geo = new T.CylinderGeometry(78, 92, 40, seg, 6, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const bruit = Math.sin(a * 7) * 3 + Math.sin(a * 17 + 1.3) * 1.6 + Math.sin(a * 37 + 0.4) * 0.8;
      const k = 1 + (bruit * 0.012) * (y > 0 ? 1.4 : 0.7);
      p.setXYZ(i, x * k, y + (y > 0 ? bruit * 1.6 + Math.sin(a * 3) * 6 : 0), z * k);
    }
    geo.computeVertexNormals();
    const couleurs = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), braise = clamp(1 - (y + 20) / 14, 0, 1);
      couleurs[i * 3] = 0.16 + braise * 0.8; couleurs[i * 3 + 1] = 0.09 + braise * 0.22; couleurs[i * 3 + 2] = 0.14;
    }
    geo.setAttribute('color', new T.BufferAttribute(couleurs, 3));
    const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.BackSide }));
    m.position.y = 16;
    R3.scene.add(m);
    // quelques rochers et cheminées dans la lave, entre l'île et les falaises
    const roche = new T.MeshLambertMaterial({ color: '#3a2a3a' });
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2 + Math.random() * 0.2, r = 46 + Math.random() * 26;
      const g = new T.ConeGeometry(1.5 + Math.random() * 3, 3 + Math.random() * 8, 6);
      const c = new T.Mesh(g, roche);
      c.position.set(Math.cos(a) * r, -1, Math.sin(a) * r);
      c.rotation.y = Math.random() * 3;
      R3.scene.add(c);
    }
  }

  // Cendres qui tombent et braises qui montent (autour de la caméra).
  function creerCendres() {
    const n = R3.qualite > 1 ? 500 : 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - 0.5) * 60; pos[i * 3 + 1] = Math.random() * 22; pos[i * 3 + 2] = (Math.random() - 0.5) * 60; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.attributes.position.setUsage(T.DynamicDrawUsage);
    R3.cendres = new T.Points(g, new T.PointsMaterial({ color: '#ffb070', size: 0.12, map: textureRonde(), transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
    R3.cendres.frustumCulled = false;
    R3.scene.add(R3.cendres);
  }
  function animerCendres(dt, cx, cz) {
    const p = R3.cendres.geometry.attributes.position, a = p.array;
    for (let i = 0; i < p.count; i++) {
      let x = a[i * 3], y = a[i * 3 + 1], z = a[i * 3 + 2];
      y += (i & 1 ? 0.9 : -0.5) * dt; x += Math.sin(R3.temps * 0.7 + i) * 0.3 * dt;
      if (y > 22) y = 0; if (y < 0) y = 22;
      if (x - cx > 30) x -= 60; if (x - cx < -30) x += 60;
      if (z - cz > 30) z -= 60; if (z - cz < -30) z += 60;
      a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
    }
    p.needsUpdate = true;
  }

  // --- Le sol de l'île : une texture redessinée quand il change ---------------------------
  // Plan du dessus + 3 couches plus sombres en dessous (épaisseur de la falaise), même découpe.
  const SOL = { taille: 1024, cote: 40, canvas: null, ctx: null, tex: null, plans: [], motif: null, sig: '', nc: 0, r: -1 };
  function creerSol() {
    SOL.taille = R3.qualite > 1 ? 1024 : 768;
    SOL.canvas = document.createElement('canvas');
    SOL.canvas.width = SOL.canvas.height = SOL.taille;
    SOL.ctx = SOL.canvas.getContext('2d');
    SOL.tex = new T.CanvasTexture(SOL.canvas);
    SOL.tex.colorSpace = T.SRGBColorSpace;
    SOL.tex.anisotropy = 4;
    SOL.motif = motifRoche();
    const teintes = ['#ffffff', '#8a6d80', '#5e4152', '#3d2532'];
    for (let k = 0; k < 4; k++) {
      const geo = new T.PlaneGeometry(1, 1);
      geo.rotateX(-Math.PI / 2);
      const mat = new T.MeshLambertMaterial({ map: SOL.tex, alphaTest: 0.5, color: teintes[k], emissive: k ? '#3a0c00' : '#000000', emissiveIntensity: k ? 0.6 : 0 });
      const m = new T.Mesh(geo, mat);
      m.position.y = -k * 0.22;
      R3.scene.add(m);
      SOL.plans.push(m);
    }
  }
  // Roche volcanique : pierre sombre, taches, fissures (dessin fait une fois).
  function motifRoche() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#5b4752'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = 70 + Math.random() * 50 | 0;
      x.fillStyle = `rgba(${v + 18},${v - 6},${v + 4},${0.25 + Math.random() * 0.35})`;
      const r = 1 + Math.random() * 6;
      x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, r, 0, Math.PI * 2); x.fill();
    }
    x.strokeStyle = 'rgba(30,14,24,0.55)'; x.lineWidth = 1.4;
    for (let i = 0; i < 26; i++) {
      let px = Math.random() * 256, py = Math.random() * 256;
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 5; k++) { px += (Math.random() - 0.5) * 40; py += (Math.random() - 0.5) * 40; x.lineTo(px, py); }
      x.stroke();
    }
    return x.createPattern(c, 'repeat');
  }

  // Redessine le sol si la forme a changé (cratères, effondrement, marée, nouvelle manche).
  function majSol(e) {
    const sig = e.r + ':' + e.ca + ':' + e.er + ':' + e.mt + ':' + e.c.length + ':' + (e.g ? e.g.po : 0) + ':' + e.s;
    if (sig === SOL.sig) return;
    SOL.sig = sig;
    const R = O.rayonIle(e) / U + 2.5;
    if (SOL.cote !== 2 * R) {
      SOL.cote = 2 * R;
      for (const m of SOL.plans) m.scale.set(SOL.cote, 1, SOL.cote);
    }
    const x = SOL.ctx, N = SOL.taille, k = N / SOL.cote;             // pixels par mètre
    const P = (v) => (v / U + SOL.cote / 2) * k;                     // coordonnée de la simulation → pixel
    const g = e.g, er = e.er, mt = e.mt;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'source-over';
    x.clearRect(0, 0, N, N);
    // forme de la carte
    x.beginPath();
    const anneau = (ri, ro) => {
      if (ro <= ri) return;
      x.moveTo(P(ro), P(0)); x.arc(P(0), P(0), ro / U * k, 0, Math.PI * 2, false);
      x.moveTo(P(ri), P(0)); x.arc(P(0), P(0), ri / U * k, 0, Math.PI * 2, true);
    };
    if (g.t !== 2) anneau(g.ri + er, g.ro - er - mt);
    else { anneau(g.ri + er, g.ro - er); anneau(g.ri2 + er, g.ro2 - er - mt); }
    x.fillStyle = SOL.motif;
    x.fill('evenodd');
    if (g.t === 2 && g.pw - er > 0) {
      const hw = (g.pw - er) / U * k, l0 = (g.ro - 128) / U * k, l1 = (g.ri2 + 128) / U * k;
      for (let j = 0; j < 4; j++) {
        const a = ((g.po + j * 16) & 63) / 64 * Math.PI * 2;
        x.save(); x.translate(P(0), P(0)); x.rotate(a);
        x.fillStyle = SOL.motif; x.fillRect(l0, -hw, l1 - l0, 2 * hw);
        x.fillStyle = 'rgba(40,20,30,0.35)'; for (let q = l0; q < l1; q += k * 0.5) x.fillRect(q, -hw, k * 0.06, 2 * hw);
        x.restore();
      }
    }
    // bords rougeoyants (seulement sur le sol)
    x.globalCompositeOperation = 'source-atop';
    x.lineWidth = k * 0.5;
    x.strokeStyle = 'rgba(255,110,30,0.75)';
    x.shadowColor = 'rgba(255,90,20,0.9)'; x.shadowBlur = k * 0.6;
    x.beginPath();
    const cercle = (r) => { if (r > 0) { x.moveTo(P(r), P(0)); x.arc(P(0), P(0), r / U * k, 0, Math.PI * 2); } };
    if (g.t !== 2) { cercle(g.ri + er); cercle(g.ro - er - mt); } else { cercle(g.ri + er); cercle(g.ro - er); cercle(g.ri2 + er); cercle(g.ro2 - er - mt); }
    x.stroke();
    x.shadowBlur = 0;
    // cratères : trous, puis un liseré de braise tout autour
    const c = e.c;
    x.globalCompositeOperation = 'destination-out';
    x.fillStyle = '#000';
    x.beginPath();
    for (let i = 0; i < c.length; i += 3) { x.moveTo(P(c[i]) + c[i + 2] / U * k, P(c[i + 1])); x.arc(P(c[i]), P(c[i + 1]), c[i + 2] / U * k, 0, Math.PI * 2); }
    x.fill();
    x.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < c.length; i += 3) {
      const cx = P(c[i]), cy = P(c[i + 1]), r = c[i + 2] / U * k;
      const gr = x.createRadialGradient(cx, cy, r, cx, cy, r + k * 0.9);
      gr.addColorStop(0, 'rgba(255,120,30,0.85)'); gr.addColorStop(0.35, 'rgba(120,30,10,0.55)'); gr.addColorStop(1, 'rgba(40,10,10,0)');
      x.fillStyle = gr;
      x.beginPath(); x.arc(cx, cy, r + k * 0.9, 0, Math.PI * 2); x.fill();
    }
    x.globalCompositeOperation = 'source-over';
    SOL.tex.needsUpdate = true;
  }
