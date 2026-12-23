  // =============================================================================================
  // Commandes : clavier et souris (pointeur verrouillé), tactile (manette à gauche, visée en glissant
  // à droite, boutons Rayon, Boule, Saut). Tout aboutit à ENTREE et au regard du pilote (MOI.l, MOI.t).
  // =============================================================================================
  // appui1, appui2 : moment du dernier appui sur un tir (un clic ou un toucher plus bref qu'une image n'est pas
  // perdu, et un appui juste avant la fin de la recharge part dès qu'elle est finie : APPUI_GARDE).
  const ENTREE = { touches: new Set(), tir1: false, tir2: false, saut: false, tir1Tactile: false, tir2Tactile: false, appui1: 0, appui2: 0 };
  const APPUI_GARDE = 160;   // ms
  function appuyer(n) { ENTREE['appui' + n] = performance.now(); }
  const MANETTE = { id: -1, x0: 0, y0: 0, dx: 0, dy: 0 };
  const REGARD = { id: -1, x: 0, y: 0 };
  // Regard du pilote du joueur (repère de la simulation) ; la partie le remplit à chaque apparition.
  const MOI = { l: 0, t: 0 };
  function enJeuEcran() { return IU.ecran === 'jeu'; }

  // --- Clavier ---------------------------------------------------------------------------------
  // codes physiques : ZQSD d'un clavier français = WASD d'un clavier anglais
  const CODES_JEU = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];
  function surTouche(e, bas) {
    const code = e.code;
    if (!enJeuEcran()) {
      if (bas && !e.repeat && code === 'Escape') toucheEchapMenu();
      return;
    }
    if (CODES_JEU.includes(code)) e.preventDefault();
    if (bas) ENTREE.touches.add(code); else ENTREE.touches.delete(code);
    if (code === 'Tab') { IU.tableau = bas; return; }
    if (!bas || e.repeat) return;
    if (code === 'Space') ENTREE.saut = true;
    else if (code === 'Escape' || code === 'KeyP') ouvrirPause();
    else if (code === 'KeyF' || code === 'KeyE') appuyer(2);
  }
  window.addEventListener('keydown', (e) => surTouche(e, true));
  window.addEventListener('keyup', (e) => surTouche(e, false));
  window.addEventListener('blur', relacherTout);
  function relacherTout() {
    ENTREE.touches.clear(); ENTREE.tir1 = false; ENTREE.tir2 = false; ENTREE.tir1Tactile = false; ENTREE.tir2Tactile = false;
    ENTREE.appui1 = 0; ENTREE.appui2 = 0;
    MANETTE.id = -1; MANETTE.dx = 0; MANETTE.dy = 0; REGARD.id = -1; IU.tableau = false;
    montrerEl('manette', false);
  }
  // Déplacement voulu : avance (−1..1) et côté (−1..1), touches ZQSD (WASD), flèches, manette.
  function deplacementVoulu() {
    const t = ENTREE.touches;
    let av = 0, co = 0;
    if (t.has('KeyW') || t.has('ArrowUp')) av += 1;
    if (t.has('KeyS') || t.has('ArrowDown')) av -= 1;
    if (t.has('KeyD') || t.has('ArrowRight')) co += 1;
    if (t.has('KeyA') || t.has('ArrowLeft')) co -= 1;
    av -= MANETTE.dy; co += MANETTE.dx;
    const l = Math.hypot(av, co);
    if (l > 1) { av /= l; co /= l; }
    return [av, co];
  }

  // --- Souris -----------------------------------------------------------------------------------
  function pointeurVerrouille() { return document.pointerLockElement === CANVAS; }
  function verrouillerPointeur() {
    if (TACTILE || pointeurVerrouille() || !CANVAS.requestPointerLock || window.JEL_APERCU) return;
    // mouvements bruts de la souris (sans l'accélération du système) quand le navigateur sait les donner
    const simple = () => { try { const q = CANVAS.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) { /* refusé : on vise en glissant */ } };
    try {
      const p = CANVAS.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(simple);
    } catch (e) { simple(); }
  }
  let sortieVoulue = false;
  function sortirPointeur() {
    if (!pointeurVerrouille()) return;
    sortieVoulue = true;
    try { document.exitPointerLock(); } catch (e) { /* rien */ }
  }
  document.addEventListener('pointerlockchange', () => {
    if (!pointeurVerrouille()) {
      ENTREE.tir1 = false; ENTREE.tir2 = false;
      // Échap libère le pointeur : c'est la pause.
      if (!sortieVoulue && enJeuEcran()) ouvrirPause();
    }
    sortieVoulue = false;
  });
  // Sensibilité : 3 crans (options), un peu plus forte au doigt.
  function tournerRegard(dx, dy, doigt) {
    const s = [0, 0.0014, 0.0022, 0.0034][P.op.sens] * (doigt ? 2.3 : 1);
    MOI.l = angleCourt(MOI.l + dx * s);
    MOI.t = borne(MOI.t - dy * s * (P.op.inverser ? -1 : 1), -1.5, 1.5);
  }
  CANVAS.addEventListener('mousedown', (e) => {
    if (TACTILE || !enJeuEcran()) return;
    demarrerSon();
    if (!pointeurVerrouille()) verrouillerPointeur();
    if (e.button === 0) { ENTREE.tir1 = true; appuyer(1); }
    if (e.button === 2) { ENTREE.tir2 = true; appuyer(2); }
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) ENTREE.tir1 = false; if (e.button === 2) ENTREE.tir2 = false; });
  window.addEventListener('mousemove', (e) => {
    if (TACTILE || !enJeuEcran()) return;
    if (pointeurVerrouille() || e.buttons) tournerRegard(e.movementX || 0, e.movementY || 0, false);
  });
  CANVAS.addEventListener('contextmenu', (e) => e.preventDefault());
  $('hud').addEventListener('contextmenu', (e) => e.preventDefault());

  // --- Tactile ----------------------------------------------------------------------------------
  const elManette = $('manette');
  function toucherZone(e, gauche) {
    if (!enJeuEcran()) return;
    demarrerSon();
    for (const p of e.changedTouches) {
      if (gauche && MANETTE.id < 0) {
        MANETTE.id = p.identifier; MANETTE.x0 = p.clientX; MANETTE.y0 = p.clientY; MANETTE.dx = 0; MANETTE.dy = 0;
        elManette.style.left = p.clientX + 'px'; elManette.style.top = p.clientY + 'px';
        elManette.firstElementChild.style.transform = '';
        montrerEl(elManette, true); montrerEl('aideTactile', false);
      } else if (!gauche && REGARD.id < 0) { REGARD.id = p.identifier; REGARD.x = p.clientX; REGARD.y = p.clientY; }
    }
    if (e.cancelable) e.preventDefault();
  }
  function bougerToucher(e) {
    if (!enJeuEcran()) return;
    for (const p of e.changedTouches) {
      if (p.identifier === MANETTE.id) {
        let dx = p.clientX - MANETTE.x0, dy = p.clientY - MANETTE.y0;
        const l = Math.hypot(dx, dy), max = 50;
        if (l > max) { dx = dx / l * max; dy = dy / l * max; }
        MANETTE.dx = dx / max; MANETTE.dy = dy / max;
        // zone morte, puis course franche dès la moitié
        const n = Math.hypot(MANETTE.dx, MANETTE.dy);
        if (n < 0.12) { MANETTE.dx = 0; MANETTE.dy = 0; } else if (n > 0.55) { MANETTE.dx /= n; MANETTE.dy /= n; }
        elManette.firstElementChild.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      } else if (p.identifier === REGARD.id) {
        tournerRegard(p.clientX - REGARD.x, p.clientY - REGARD.y, true);
        REGARD.x = p.clientX; REGARD.y = p.clientY;
      } else {
        // le doigt qui tient un bouton de tir peut aussi viser en glissant
        for (const b of BOUTONS_TIR) if (b.id === p.identifier) { tournerRegard(p.clientX - b.x, p.clientY - b.y, true); b.x = p.clientX; b.y = p.clientY; }
      }
    }
    if (e.cancelable) e.preventDefault();
  }
  function finToucher(e) {
    for (const p of e.changedTouches) {
      if (p.identifier === MANETTE.id) { MANETTE.id = -1; MANETTE.dx = 0; MANETTE.dy = 0; montrerEl(elManette, false); }
      if (p.identifier === REGARD.id) REGARD.id = -1;
      for (const b of BOUTONS_TIR) if (b.id === p.identifier) { b.id = -1; ENTREE[b.champ] = false; b.el.classList.remove('appuye'); }
    }
  }
  for (const [id, gauche] of [['zoneGauche', true], ['zoneDroite', false]]) {
    const z = $(id);
    z.addEventListener('touchstart', (e) => toucherZone(e, gauche), { passive: false });
    z.addEventListener('touchmove', bougerToucher, { passive: false });
    z.addEventListener('touchend', finToucher);
    z.addEventListener('touchcancel', finToucher);
  }
  // Boutons de tir : maintenus (tir répété), le même doigt vise en glissant.
  const BOUTONS_TIR = [{ el: $('bTir'), champ: 'tir1Tactile', n: 1, id: -1, x: 0, y: 0 }, { el: $('bTir2'), champ: 'tir2Tactile', n: 2, id: -1, x: 0, y: 0 }];
  for (const b of BOUTONS_TIR) {
    b.el.addEventListener('touchstart', (e) => {
      demarrerSon();
      const p = e.changedTouches[0];
      b.id = p.identifier; b.x = p.clientX; b.y = p.clientY; ENTREE[b.champ] = true; appuyer(b.n);
      b.el.classList.add('appuye');
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    b.el.addEventListener('touchmove', bougerToucher, { passive: false });
    b.el.addEventListener('touchend', finToucher);
    b.el.addEventListener('touchcancel', finToucher);
    // souris sur un écran tactile hybride
    b.el.addEventListener('mousedown', () => { ENTREE[b.champ] = true; appuyer(b.n); });
    b.el.addEventListener('mouseup', () => { ENTREE[b.champ] = false; });
    b.el.addEventListener('mouseleave', () => { ENTREE[b.champ] = false; });
  }
  const bSaut = $('bSaut');
  bSaut.addEventListener('touchstart', (e) => { demarrerSon(); ENTREE.saut = true; bSaut.classList.add('appuye'); if (e.cancelable) e.preventDefault(); }, { passive: false });
  bSaut.addEventListener('touchend', () => bSaut.classList.remove('appuye'));
  bSaut.addEventListener('touchcancel', () => bSaut.classList.remove('appuye'));
  bSaut.addEventListener('click', () => { if (!TACTILE) ENTREE.saut = true; });
  // Tir demandé : bouton tenu (tir répété à sa cadence), ou appui récent pas encore servi (effacé au tir).
  function tir1Demande() { return ENTREE.tir1 || ENTREE.tir1Tactile || performance.now() - ENTREE.appui1 < APPUI_GARDE; }
  function tir2Demande() { return ENTREE.tir2 || ENTREE.tir2Tactile || performance.now() - ENTREE.appui2 < APPUI_GARDE; }
  function preparerCommandes() {
    montrerEl('tactile', TACTILE);
    relacherTout();
  }
