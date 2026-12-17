
  // --- Commandes : manettes tactiles, souris (pointeur verrouillé), clavier -------------------
  // Le jeu n'envoie que deux ordres : [1, direction sur 16 ou −1] et [2, x, y] (point visé).
  let partie = null;                     // window.JEL_TR.Partie en cours (solo, en ligne, démonstration)
  const CMD = {
    envoye: -2, tEnvoi: 0,               // dernier déplacement envoyé
    gauche: { id: null, x0: 0, y0: 0, sx: 0, sy: 0, flottant: false },
    droite: { id: null, x0: 0, y0: 0, sx: 0, sy: 0, yaw0: 0, k: 0 },
    camera: { id: null, x: 0 },
    touches: new Set(),
    espace: 0,                           // durée d'appui sur Espace (s), −1 : pas d'appui
    verrou: false,                       // pointeur verrouillé (souris)
    dist: 5,                             // distance visée à la souris (m)
    curseur: null,                       // point visé sous le curseur (sans verrou) : [x, y] en U
    vise: false,                         // une visée est en cours (manette droite, Espace)
    suivi: true,                         // la caméra se replace derrière la marche
  };

  function enJeu() {
    return JEUX.ecran === 'jeu' && !JEUX.pause && partie && (partie.mode === 'local' || partie.mode === 'en-ligne') && JEUX.contexte !== 'titre';
  }
  function moiDebout() {
    const e = partie && partie.etat;
    return !!(e && e.f && e.f[JEUX.camp] && e.f[JEUX.camp].v);
  }
  function envoyer(o) {
    if (!enJeu()) return false;
    try { return partie.ordre(o); } catch (err) { return false; }
  }

  // Direction sur 16 d'après un vecteur de l'écran (sx vers la droite, sy vers le bas), selon la caméra.
  function versMonde(sx, sy, yaw) {
    const fx = Math.cos(yaw), fz = Math.sin(yaw), rx = -Math.sin(yaw), rz = Math.cos(yaw);
    return [fx * -sy + rx * sx, fz * -sy + rz * sx];
  }
  function dir16(wx, wz) {
    let m = Math.round(Math.atan2(wz, wx) / (Math.PI / 8));
    return ((m % 16) + 16) % 16;
  }

  // Déplacement voulu (manette gauche ou clavier) : un ordre quand il change.
  function majDeplacement(dt) {
    const e = partie && partie.etat;
    if (!enJeu() || !e || !moiDebout()) { CMD.envoye = -2; return; }
    let sx = 0, sy = 0;
    const G = CMD.gauche;
    if (G.id !== null) { sx = G.sx; sy = G.sy; }
    else {
      const t = CMD.touches;
      if (t.has('KeyW') || t.has('ArrowUp') || t.has('KeyZ')) sy -= 1;
      if (t.has('KeyS') || t.has('ArrowDown')) sy += 1;
      if (t.has('KeyA') || t.has('ArrowLeft') || t.has('KeyQ')) sx -= 1;
      if (t.has('KeyD') || t.has('ArrowRight')) sx += 1;
    }
    const long = Math.hypot(sx, sy);
    let voulu = -1;
    if (long > 0.28) {
      const w = versMonde(sx / long, sy / long, CAM.yaw);
      voulu = dir16(w[0], w[1]);
      JEUX.tutoFait.bouge = true;
      // la caméra se replace doucement derrière la marche (pas en marchant de côté ni à reculons)
      if (CMD.suivi && !CMD.verrou && !CMD.vise && CMD.camera.id === null) {
        const cible = Math.atan2(w[1], w[0]), ecart = angleCourt(cible - CAM.yaw);
        if (Math.abs(ecart) < 1.25) CAM.yaw += ecart * Math.min(1, dt * 1.6 * Math.min(1, long));
      }
    }
    const f = e.f[JEUX.camp], maintenant = performance.now();
    if (voulu !== CMD.envoye || (voulu !== f.m && maintenant - CMD.tEnvoi > 250)) {
      if (envoyer([1, voulu])) { CMD.envoye = voulu; CMD.tEnvoi = maintenant; }
    }
  }

  // Adversaire debout le plus proche (visée automatique d'une petite tape sur la manette droite).
  function cibleProche(e, moi) {
    const f = e.f[moi];
    let best = null, bd = Infinity;
    for (let i = 0; i < e.n; i++) {
      if (i === moi || !e.f[i].v) continue;
      const d = (e.f[i].x - f.x) ** 2 + (e.f[i].y - f.y) ** 2;
      if (d < bd) { bd = d; best = e.f[i]; }
    }
    return best ? [best.x, best.y] : [f.x + O.cs(f.d) * 4 * U / 1024, f.y + O.sn(f.d) * 4 * U / 1024];
  }

  // Point visé à partir d'une direction (yaw) et d'une fraction de la portée (0 à 1).
  function pointVise(yaw, k) {
    const e = partie.etat, f = e.f[JEUX.camp];
    const pm = O.porteeMax(e), d = C.porteeMin + (pm - C.porteeMin) * clamp(k, 0, 1);
    return [f.x + Math.cos(yaw) * d, f.y + Math.sin(yaw) * d];
  }

  function lancer(x, y) {
    const e = partie && partie.etat;
    if (!e || !moiDebout() || !e.f[JEUX.camp].b || e.ph !== 1) return false;
    if (envoyer([2, Math.round(x), Math.round(y)])) { if (!JEUX.tutoFait.lance) JEUX.tutoFait.lanceA = e.t; JEUX.tutoFait.lance = true; return true; }
    return false;
  }

  // Visée en cours, recalculée à chaque image (manette droite, Espace, souris).
  function majVisee(dt) {
    VISEE.actif = false;
    const e = partie && partie.etat;
    if (!enJeu() || !e || !moiDebout()) { CMD.vise = false; return; }
    const D = CMD.droite;
    if (D.id !== null) {
      const long = Math.hypot(D.sx, D.sy);
      if (long < 0.18) {
        const p = cibleProche(e, JEUX.camp);
        VISEE.x = p[0]; VISEE.y = p[1];
      } else {
        const w = versMonde(D.sx / long, D.sy / long, D.yaw0);
        const yaw = Math.atan2(w[1], w[0]);
        const p = pointVise(yaw, (long - 0.18) / 0.82);
        VISEE.x = p[0]; VISEE.y = p[1];
        // la caméra se tourne doucement vers la visée
        CAM.yaw += angleCourt(yaw - CAM.yaw) * Math.min(1, dt * 2.2);
      }
      VISEE.actif = true; CMD.vise = true;
      return;
    }
    if (CMD.espace >= 0) {
      CMD.espace += dt;
      const p = pointVise(CAM.yaw, CMD.espace / 0.8);
      VISEE.x = p[0]; VISEE.y = p[1];
      VISEE.actif = true; CMD.vise = true;
      return;
    }
    CMD.vise = false;
    if (CMD.verrou) {
      const p = pointVise(CAM.yaw, (CMD.dist - C.porteeMin / U) / (O.porteeMax(e) / U - C.porteeMin / U));
      VISEE.x = p[0]; VISEE.y = p[1];
      VISEE.actif = true;
      return;
    }
    if (CMD.curseur && !JEUX.tactile) {
      VISEE.x = CMD.curseur[0]; VISEE.y = CMD.curseur[1];
      VISEE.actif = true;
    }
  }

  // Manettes tactiles ------------------------------------------------------------------
  function centre(el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2]; }
  function poserTete(el, sx, sy) {
    const tete = el.querySelector('.tete'), r = el.getBoundingClientRect().width / 2 * 0.62;
    tete.style.transform = 'translate(' + (sx * r) + 'px,' + (sy * r) + 'px)';
  }
  function majManette(M, el, x, y) {
    const r = el.getBoundingClientRect().width / 2;
    let sx = (x - M.x0) / r, sy = (y - M.y0) / r;
    const l = Math.hypot(sx, sy);
    if (l > 1) { sx /= l; sy /= l; }
    M.sx = sx; M.sy = sy;
    poserTete(el, sx, sy);
  }
  function debutGauche(t, flottant) {
    const el = $('manette-g'), G = CMD.gauche;
    G.id = t.identifier; G.flottant = flottant;
    if (flottant) {
      const r = el.getBoundingClientRect().width / 2;
      el.style.left = (t.clientX - r) + 'px'; el.style.top = (t.clientY - r) + 'px'; el.style.bottom = 'auto';
      G.x0 = t.clientX; G.y0 = t.clientY;
    } else { const c = centre(el); G.x0 = c[0]; G.y0 = c[1]; }
    majManette(G, el, t.clientX, t.clientY);
    el.classList.add('active');
  }
  function finGauche() {
    const el = $('manette-g'), G = CMD.gauche;
    G.id = null; G.sx = G.sy = 0;
    el.style.left = el.style.top = el.style.bottom = '';
    poserTete(el, 0, 0);
    el.classList.remove('active');
  }
  function debutDroite(t) {
    const el = $('manette-d'), D = CMD.droite, c = centre(el);
    if (!moiDebout()) return;
    D.id = t.identifier; D.x0 = c[0]; D.y0 = c[1]; D.yaw0 = CAM.yaw;
    majManette(D, el, t.clientX, t.clientY);
    el.classList.add('active');
    audioPret();
  }
  function finDroite(annule) {
    const el = $('manette-d'), D = CMD.droite;
    if (D.id === null) return;
    D.id = null;
    if (!annule && VISEE.actif) lancer(VISEE.x, VISEE.y);
    D.sx = D.sy = 0;
    poserTete(el, 0, 0);
    el.classList.remove('active');
  }

  function brancherTactile() {
    const g = $('manette-g'), d = $('manette-d'), z = $('zone-camera');
    const opt = { passive: false };
    g.addEventListener('touchstart', (ev) => { ev.preventDefault(); modeTactile(true); audioPret(); if (CMD.gauche.id === null) debutGauche(ev.changedTouches[0], false); }, opt);
    d.addEventListener('touchstart', (ev) => { ev.preventDefault(); modeTactile(true); if (CMD.droite.id === null) debutDroite(ev.changedTouches[0]); }, opt);
    z.addEventListener('touchstart', (ev) => {
      ev.preventDefault(); modeTactile(true); audioPret();
      for (const t of ev.changedTouches) {
        if (t.clientX < window.innerWidth * 0.45 && CMD.gauche.id === null) debutGauche(t, true);
        else if (CMD.camera.id === null) { CMD.camera.id = t.identifier; CMD.camera.x = t.clientX; }
      }
    }, opt);
    const bouge = (ev) => {
      for (const t of ev.changedTouches) {
        if (t.identifier === CMD.gauche.id) majManette(CMD.gauche, $('manette-g'), t.clientX, t.clientY);
        else if (t.identifier === CMD.droite.id) majManette(CMD.droite, $('manette-d'), t.clientX, t.clientY);
        else if (t.identifier === CMD.camera.id) {
          CAM.yaw += (t.clientX - CMD.camera.x) / Math.max(320, window.innerWidth) * 3.2;
          CMD.camera.x = t.clientX;
        }
      }
    };
    const fin = (ev) => {
      for (const t of ev.changedTouches) {
        if (t.identifier === CMD.gauche.id) finGauche();
        else if (t.identifier === CMD.droite.id) finDroite(ev.type === 'touchcancel');
        else if (t.identifier === CMD.camera.id) CMD.camera.id = null;
      }
    };
    for (const el of [g, d, z]) {
      el.addEventListener('touchmove', (ev) => { ev.preventDefault(); bouge(ev); }, opt);
      el.addEventListener('touchend', fin);
      el.addEventListener('touchcancel', fin);
    }
  }

  // Souris ------------------------------------------------------------------------------
  // Point du sol sous le curseur (sans verrou) : rayon de la caméra jusqu'au plan y = 0.
  function solSousCurseur(cx, cy) {
    const cam = R3.camera;
    if (!cam) return null;
    const v = new T.Vector3((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1, 0.5);
    try { v.unproject(cam); } catch (err) { return null; }
    const dx = v.x - cam.position.x, dy = v.y - cam.position.y, dz = v.z - cam.position.z;
    if (dy >= -1e-4) return null;
    const k = -cam.position.y / dy;
    return [(cam.position.x + dx * k) * U, (cam.position.z + dz * k) * U];
  }
  function demanderVerrou() {
    const c = $('zone-camera');
    if (!c.requestPointerLock || JEUX.tactile) return;
    try {
      const r = c.requestPointerLock();
      if (r && r.catch) r.catch(() => { CMD.verrou = false; });
    } catch (err) { CMD.verrou = false; }
  }
  function brancherSouris() {
    const z = $('zone-camera');
    z.addEventListener('mousedown', (ev) => {
      if (JEUX.tactile || ev.button !== 0) return;
      audioPret();
      if (!enJeu()) return;
      if (CMD.verrou) { if (VISEE.actif) lancer(VISEE.x, VISEE.y); return; }
      // premier clic : on verrouille le pointeur ; s'il est refusé, on vise au curseur
      if (CMD.curseur && moiDebout() && partie.etat.f[JEUX.camp].b) lancer(CMD.curseur[0], CMD.curseur[1]);
      demanderVerrou();
    });
    z.addEventListener('mousemove', (ev) => {
      if (JEUX.tactile) return;
      if (CMD.verrou) {
        CAM.yaw += ev.movementX * 0.0042;
        const e = partie && partie.etat;
        const max = e && e.g ? O.porteeMax(e) / U : 10;
        CMD.dist = clamp(CMD.dist - ev.movementY * 0.02, C.porteeMin / U, max);
      } else CMD.curseur = solSousCurseur(ev.clientX, ev.clientY);
    });
    z.addEventListener('mouseleave', () => { CMD.curseur = null; });
    z.addEventListener('wheel', (ev) => {
      if (!CMD.verrou) return;
      const e = partie && partie.etat, max = e && e.g ? O.porteeMax(e) / U : 10;
      CMD.dist = clamp(CMD.dist - Math.sign(ev.deltaY) * 0.5, C.porteeMin / U, max);
    }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      CMD.verrou = document.pointerLockElement === z;
      document.body.classList.toggle('verrou', CMD.verrou);
      majAideClavier();
    });
    document.addEventListener('pointerlockerror', () => { CMD.verrou = false; });
  }
  function libererVerrou() {
    if (document.pointerLockElement && document.exitPointerLock) { try { document.exitPointerLock(); } catch (err) { /* rien */ } }
  }

  // Clavier -----------------------------------------------------------------------------
  const TOUCHES_JEU = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyZ', 'KeyQ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  function brancherClavier() {
    window.addEventListener('keydown', (ev) => {
      if (ev.target && /^(INPUT|TEXTAREA)$/.test(ev.target.tagName)) return;
      if (JEUX.ecran === 'code') return;                // le pavé du code a son propre clavier
      const jeu = JEUX.ecran === 'jeu';
      if (ev.code === 'Escape' || ev.code === 'KeyP') {
        if (jeu && JEUX.contexte !== 'titre') { ev.preventDefault(); basculerPause(); }
        else if (ev.code === 'Escape' && JEUX.ecran === 'pause') { ev.preventDefault(); basculerPause(); }
        return;
      }
      if (ev.code === 'KeyM') { basculerSon(); return; }
      if (!jeu) return;
      if (TOUCHES_JEU.includes(ev.code)) { ev.preventDefault(); modeTactile(false); }
      audioPret();
      if (ev.code === 'Space') { if (!ev.repeat && CMD.espace < 0 && moiDebout()) CMD.espace = 0; return; }
      CMD.touches.add(ev.code);
    });
    window.addEventListener('keyup', (ev) => {
      if (ev.code === 'Space') {
        if (CMD.espace >= 0) { if (VISEE.actif && CMD.vise) lancer(VISEE.x, VISEE.y); CMD.espace = -1; }
        return;
      }
      CMD.touches.delete(ev.code);
    });
    window.addEventListener('blur', () => { CMD.touches.clear(); CMD.espace = -1; finGauche(); finDroite(true); CMD.camera.id = null; });
  }
  CMD.espace = -1;

  function majAideClavier() {
    const el = $('aide-clavier');
    if (el) el.textContent = tr(CMD.verrou ? 'aide.souris' : 'aide.clavier');
  }

  // Remise à zéro entre deux parties (rien ne reste enfoncé).
  function oublierCommandes() {
    CMD.touches.clear(); CMD.espace = -1; CMD.envoye = -2; CMD.vise = false;
    finGauche(); finDroite(true); CMD.camera.id = null; CMD.curseur = null;
    VISEE.actif = false;
  }

  // Manette droite : pleine quand on porte une bombe.
  function majManettes() {
    const e = partie && partie.etat, f = e && e.f && e.f[JEUX.camp];
    const plein = !!(f && f.v && f.b && e.ph === 1);
    const d = $('manette-d');
    if (d) d.classList.toggle('vide', !plein);
    if (!plein && CMD.droite.id !== null) finDroite(true);
  }

  // Mode d'entrée : manettes à l'écran (doigt) ou aide du clavier (souris et clavier).
  function modeTactile(oui) {
    oui = !!oui;
    if (oui && CMD.verrou) libererVerrou();
    JEUX.tactile = oui;
    document.body.classList.toggle('tactile', oui);
    document.body.classList.toggle('sans-tactile', !oui);
  }
