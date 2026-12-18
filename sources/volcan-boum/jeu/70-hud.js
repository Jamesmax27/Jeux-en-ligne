
  // --- Interface en jeu : vignettes, temps, petite carte, flèches de danger, noms, annonces -----
  const HUD = { sig: '', vign: [], etiq: [], annonceFin: 0, consigne: '', ph: -1, r: -1, cartePos: 0 };

  function majVignettes(e) {
    const z = $('joueurs');
    let sig = e.n + '|' + JEUX.camp + '|' + JEUX.contexte;
    for (let i = 0; i < e.n; i++) sig += '|' + nomDe(i, e) + ':' + e.f[i].p + ':' + e.f[i].v + ':' + (e.ctl ? e.ctl[i] : 0);
    if (sig === HUD.sig) return;
    HUD.sig = sig;
    z.textContent = '';
    z.style.gridTemplateColumns = '';
    if (e.n <= 4) z.style.gridTemplateColumns = 'repeat(' + e.n + ', minmax(0, 150px))';
    for (let i = 0; i < e.n; i++) {
      const f = e.f[i], d = document.createElement('div');
      d.className = 'vign' + (i === JEUX.camp && JEUX.contexte !== 'titre' ? ' moi' : '') + (f.v ? '' : ' tombe');
      // pastille et points l'un sur l'autre : le pseudo garde presque toute la largeur de la vignette
      const cote = document.createElement('span'); cote.className = 'cote';
      cote.appendChild(pastille(COULEURS[i]));
      if (e.mx > 1) { const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = nombre(f.p); cote.appendChild(sc); }
      d.appendChild(cote);
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = nomDe(i, e);
      d.appendChild(nm);
      z.appendChild(d);
    }
    if (!ajusterNoms(z)) HUD.sig = '';          // vignettes pas encore affichées : on remesure à l'image suivante
    placerCarte();
  }
  // Pseudo trop long pour sa vignette : police réduite jusqu'à 8 px, coupé seulement entre deux mots,
  // sur deux lignes au plus ; en dernier recours (mot très long), coupé dans le mot plutôt que caché.
  function ajusterNoms(z) {
    if (!z.clientWidth) return false;
    for (const nm of z.querySelectorAll('.nm')) {
      nm.style.fontSize = ''; nm.style.overflowWrap = '';
      let px = parseFloat(getComputedStyle(nm).fontSize) || 11;
      const deborde = () => nm.scrollWidth > nm.clientWidth + 0.5 || nm.scrollHeight > px * 2.2 + 2;
      while (px > 8 && deborde()) { px -= 0.5; nm.style.fontSize = px + 'px'; }
      if (deborde()) nm.style.overflowWrap = 'anywhere';
    }
    return true;
  }
  function placerCarte() {
    const b = $('barre'), c = $('carte'), r = $('reseau');
    if (!b) return;
    const bas = Math.round(b.getBoundingClientRect().bottom + 8);
    if (c) c.style.top = bas + 'px';
    if (r) r.style.top = bas + 'px';             // bandeau de réseau sous les vignettes, jamais dessus
  }

  function majInfos(e) {
    const ma = $('info-manche'), tm = $('info-temps');
    if (JEUX.contexte === 'solo') ma.textContent = tr('hud.niveau', { n: nombre(JEUX.niveau) });
    else ma.textContent = tr('hud.manche', { r: nombre(e.r), mx: nombre(e.mx) });
    if (e.ph >= 2) return;                       // manche finie : le chrono reste sur sa dernière valeur
    let reste = e.ph === 1 ? e.te - e.t : e.te;
    if (reste < 0) reste = 0;
    const s = Math.ceil(reste * 50 / 1000);
    tm.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    tm.classList.toggle('chaud', e.ph === 1 && reste <= 200);
  }

  // Petite carte : l'île vue de dessus, tournée comme la caméra (devant = en haut).
  function majCarte(e, moi) {
    const cv = $('carte'), x = cv.getContext('2d'), W = cv.width, R = O.rayonIle(e) / U + 1.5;
    const k = (W / 2 - 6) / R;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, W, W);
    x.save();
    x.beginPath(); x.arc(W / 2, W / 2, W / 2 - 2, 0, Math.PI * 2); x.clip();
    x.fillStyle = 'rgba(120,30,10,0.55)'; x.fillRect(0, 0, W, W);
    // repère : centre de l'île au milieu, rotation pour que la caméra regarde vers le haut
    x.translate(W / 2, W / 2);
    x.rotate(-Math.PI / 2 - CAM.yaw);
    x.scale(k, k);
    const g = e.g, er = e.er / U, mt = e.mt / U;
    x.fillStyle = '#8a7080';
    x.beginPath();
    const anneau = (ri, ro) => { if (ro <= ri) return; x.moveTo(ro, 0); x.arc(0, 0, ro, 0, Math.PI * 2, false); x.moveTo(ri, 0); x.arc(0, 0, ri, 0, Math.PI * 2, true); };
    if (g.t !== 2) anneau(g.ri / U + er, g.ro / U - er - mt);
    else { anneau(g.ri / U + er, g.ro / U - er); anneau(g.ri2 / U + er, g.ro2 / U - er - mt); }
    x.fill('evenodd');
    if (g.t === 2 && g.pw - e.er > 0) {
      const hw = (g.pw - e.er) / U, l0 = (g.ro - 128) / U, l1 = (g.ri2 + 128) / U;
      for (let j = 0; j < 4; j++) { x.save(); x.rotate(((g.po + j * 16) & 63) / 64 * Math.PI * 2); x.fillRect(l0, -hw, l1 - l0, 2 * hw); x.restore(); }
    }
    // cratères
    x.globalCompositeOperation = 'destination-out';
    x.beginPath();
    for (let i = 0; i < e.c.length; i += 3) { x.moveTo(e.c[i] / U + e.c[i + 2] / U, e.c[i + 1] / U); x.arc(e.c[i] / U, e.c[i + 1] / U, e.c[i + 2] / U, 0, Math.PI * 2); }
    x.fill();
    x.globalCompositeOperation = 'destination-over';
    x.fillStyle = 'rgba(150,40,12,0.8)';
    x.fillRect(-R * 2, -R * 2, R * 4, R * 4);
    x.globalCompositeOperation = 'source-over';
    // bombes au sol
    for (const b of e.bs) { x.fillStyle = b.g ? '#ffb347' : '#2a1a2a'; x.beginPath(); x.arc(b.x / U, b.y / U, b.g ? 0.75 : 0.55, 0, Math.PI * 2); x.fill(); x.lineWidth = 0.25; x.strokeStyle = '#ffd27a'; x.stroke(); }
    // marqueurs
    for (const b of e.bv) {
      x.strokeStyle = b.o >= 0 ? COULEURS[b.o] : COULEUR_VOLCAN; x.lineWidth = 0.5;
      x.beginPath(); x.arc(b.x / U, b.y / U, (b.g === 1 ? C.cratereGros : C.cratere) / U, 0, Math.PI * 2); x.stroke();
    }
    // dragonneaux
    for (let i = 0; i < e.n; i++) {
      const f = e.f[i];
      if (!f.v) continue;
      x.fillStyle = COULEURS[i];
      x.beginPath(); x.arc(f.x / U, f.y / U, i === moi ? 1.05 : 0.8, 0, Math.PI * 2); x.fill();
      if (i === moi) { x.lineWidth = 0.35; x.strokeStyle = '#fff'; x.stroke(); }
    }
    x.restore();
  }

  // Flèches au bord de l'écran : les marqueurs qui menacent et qu'on ne voit pas (derrière soi).
  const V3 = { a: null };
  function majCalque(e, moi, tRendu) {
    const cv = $('calque'), x = cv.getContext('2d'), W = cv.width, H = cv.height, s = W / window.innerWidth;
    x.clearRect(0, 0, W, H);
    const f = moi >= 0 && e.f[moi];
    if (!f || !f.v || e.ph !== 1 || JEUX.contexte === 'titre') return;
    if (!V3.a) V3.a = new T.Vector3();
    const v = V3.a, cam = R3.camera, mx = W / 2, my = H / 2;
    for (const b of e.bv) {
      const rs = (b.g === 1 ? C.souffleGros : C.souffle) + 256;
      const d2 = (b.x - f.x) ** 2 + (b.y - f.y) ** 2;
      if (d2 > rs * rs) continue;
      v.set(b.x / U, 0, b.y / U).project(cam);
      const derriere = v.z > 1;
      if (!derriere && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.92) continue;
      let px = v.x, py = -v.y;
      if (derriere) { px = -px; py = -py; }
      const a = Math.atan2(py * H, px * W);
      const bord = 46 * s, rx = W / 2 - bord, ry = H / 2 - bord - 60 * s;
      const kk = Math.min(Math.abs(rx / Math.cos(a)), Math.abs(ry / Math.sin(a)));
      const cx = mx + Math.cos(a) * kk, cy = my + Math.sin(a) * kk;
      const p = clamp((tRendu - b.k0) / (b.ke - b.k0), 0, 1), coul = b.o >= 0 ? COULEURS[b.o] : COULEUR_VOLCAN;
      x.save();
      x.translate(cx, cy); x.rotate(a);
      const L = 34 * s;
      x.beginPath(); x.moveTo(L * 0.7, 0); x.lineTo(-L * 0.5, -L * 0.55); x.lineTo(-L * 0.2, 0); x.lineTo(-L * 0.5, L * 0.55); x.closePath();
      x.fillStyle = 'rgba(18,10,31,0.75)'; x.fill();
      x.lineWidth = 3 * s; x.strokeStyle = coul; x.stroke();
      x.save(); x.clip();
      x.fillStyle = coul; x.globalAlpha = 0.85;
      x.fillRect(-L * 0.5, -L, (L * 1.2) * p, 2 * L);
      x.restore();
      x.restore();
    }
  }

  // Noms au-dessus des dragonneaux (les autres que moi, pas trop loin).
  function majEtiquettes(e, moi) {
    const z = $('etiquettes');
    if (!V3.b) V3.b = new T.Vector3();
    const v = V3.b, W = window.innerWidth, H = window.innerHeight;
    let k = 0;
    if (JEUX.contexte !== 'titre' && JEUX.ecran === 'jeu') {
      for (let i = 0; i < e.n; i++) {
        if (i === moi || !e.f[i].v) continue;
        const D = DRAGONS[i];
        const dist = Math.hypot(D.x - R3.camera.position.x, D.z - R3.camera.position.z);
        if (dist > 26) continue;
        v.set(D.x, 2.15, D.z).project(R3.camera);
        if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue;
        let el = HUD.etiq[k];
        if (!el) { el = document.createElement('div'); el.className = 'etiq'; z.appendChild(el); HUD.etiq.push(el); }
        const nom = nomDe(i, e);
        if (el.textContent !== nom) el.textContent = nom;
        el.style.color = COULEURS[i];
        el.style.left = ((v.x + 1) / 2 * W) + 'px';
        el.style.top = ((1 - v.y) / 2 * H) + 'px';
        el.style.opacity = dist > 18 ? String(1 - (dist - 18) / 8) : '1';
        el.style.display = '';
        k++;
      }
    }
    for (let j = k; j < HUD.etiq.length; j++) HUD.etiq[j].style.display = 'none';
  }

  // Annonces au centre de l'écran.
  function annoncer(texte, petit, duree) {
    const a = $('annonce');
    a.textContent = texte;
    a.classList.toggle('petit', !!petit);
    a.classList.remove('vide');
    HUD.annonceFin = performance.now() + (duree || 1400);
  }
  function majAnnonce() {
    if (HUD.annonceFin && performance.now() > HUD.annonceFin) { $('annonce').classList.add('vide'); HUD.annonceFin = 0; }
  }

  // Tutoriel du niveau 1 : une consigne à la fois, jusqu'à ce qu'elle soit faite.
  function majConsigne(e) {
    let cle = '';
    if (JEUX.tuto && JEUX.contexte === 'solo' && e.ph === 1 && e.f[JEUX.camp].v) {
      const T2 = JEUX.tutoFait, suffixe = JEUX.tactile ? '.doigt' : '.clavier';
      if (!T2.bouge) cle = 'tuto.bouge' + suffixe;
      else if (!T2.ramasse) cle = 'tuto.ramasse';
      else if (!T2.lance) cle = 'tuto.lance' + suffixe;
      else if (e.t < 900 && T2.lanceA && e.t - T2.lanceA < 120) cle = 'tuto.bravo';
    }
    if (cle === HUD.consigne) return;
    HUD.consigne = cle;
    const c = $('consigne');
    c.classList.toggle('cache', !cle);
    if (cle) c.textContent = tr(cle);
  }

  // Sons et effets des événements de la simulation (liste « sorties », vidée ici).
  function distanceA(xs, ys) {
    const c = R3.camera.position;
    return Math.hypot(xs / U - c.x, ys / U - c.z);
  }
  function traiterSorties(e, moi, avecSons) {
    const S = O.sorties;
    const sons = !!avecSons && JEUX.contexte !== 'titre';
    for (let k = 0; k < S.length; k++) {
      const s = S[k], type = s[0];
      switch (type) {
        case 'partez':
          if (sons) { annoncer(tr('annonce.partez')); SON.partez(); }
          break;
        case 'manche':
          if (sons && e.mx > 1) annoncer(tr('annonce.manche', { r: nombre(s[1]), mx: nombre(e.mx) }), true, 1600);
          break;
        case 'annonceEffondrement':
          if (sons) { annoncer(tr('annonce.effondrementBientot'), true, 2000); SON.grondement(); }
          break;
        case 'effondrement':
          if (sons) { annoncer(tr(s[1] ? 'annonce.effondrementVite' : 'annonce.effondrement'), true, 1800); SON.grondement(); }
          CAM.secousse = Math.max(CAM.secousse, 0.25);
          break;
        case 'annonceMaree':
          if (sons) { annoncer(tr('annonce.maree'), true, 1600); SON.grondement(); }
          break;
        case 'annonceEruption':
          if (sons) { annoncer(tr('annonce.eruption'), true, 2000); SON.grondement(); }
          CAM.secousse = Math.max(CAM.secousse, 0.3);
          break;
        case 'volcan':
          jaillir(0, 0.5, 0, 26, 8, '#ff7a1a', 2.2);
          if (sons) SON.siffle(1.2);
          break;
        case 'ramasse': {
          const D = DRAGONS[s[1]];
          if (D) jaillir(D.x, 1.6, D.z, 10, 2.5, '#ffe066', 1);
          if (s[1] === moi && sons) { SON.ramasse(); JEUX.tutoFait.ramasse = true; }
          break;
        }
        case 'fumerolle':
          jaillir(s[1] / U, 0.2, s[2] / U, 14, 1.6, '#c9a0b0', 1.4);
          if (sons && distanceA(s[1], s[2]) < 12) SON.fumerolle();
          break;
        case 'lance':
          if (sons && (s[1] === moi || distanceA(e.f[s[1]].x, e.f[s[1]].y) < 16)) SON.lance();
          break;
        case 'boum': {
          const xb = s[1] / U, zb = s[2] / U;
          explosion(xb, zb, s[3] === 1, s[4] < 0);
          const d = distanceA(s[1], s[2]);
          if (sons) SON.boum(s[3] === 1, d > 14);
          CAM.secousse = Math.max(CAM.secousse, clamp(0.55 - d * 0.04, 0, 0.5) * (s[3] === 1 ? 1.3 : 1));
          break;
        }
        case 'souffle':
          if (s[1] === moi) { CAM.secousse = Math.max(CAM.secousse, 0.45); if (sons) SON.souffle(); }
          break;
        case 'fissure':
          jaillir(s[1] / U, 0.1, s[2] / U, 8, 1.5, '#ffb05a', 0.7);
          if (sons) SON.fissure();
          break;
        case 'dalle':
          jaillir(s[1] / U, 0.1, s[2] / U, 30, 4, '#ff5a1a', 1);
          if (sons && distanceA(s[1], s[2]) < 16) SON.plouf();
          break;
        case 'perdue':
          jaillir(s[1] / U, -0.4, s[2] / U, 10, 2.5, '#ff6a1a', 1.2);
          break;
        case 'chute': {
          const f = e.f[s[1]];
          jaillir(f.x / U, -0.6, f.y / U, 36, 5, '#ff6a1a', 1.6);
          if (sons) SON.plouf();
          if (s[1] === moi && sons) annoncer(tr('annonce.tombe'), true, 1800);
          break;
        }
        default: break;
      }
    }
    S.length = 0;
  }
