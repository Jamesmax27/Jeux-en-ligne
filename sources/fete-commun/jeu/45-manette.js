/*
 * 45-manette : la manette du joueur.
 *  - Au doigt (ou à la souris) : on pose le doigt n'importe où sur l'écran de jeu, une manette apparaît
 *    sous lui ; on glisse dans la direction voulue. Direction arrondie à 32 directions, pleine vitesse
 *    dès qu'on sort de la petite zone morte (les petits enfants n'ont pas à doser).
 *  - Au clavier : flèches, ZQSD ou WASD ; Espace ou Entrée pour l'action du jeu (saut, renvoi puissant…).
 *    On lit la place de la touche (e.code) : AZERTY, QWERTY et QWERTZ se jouent pareil. Jamais Maj, Ctrl
 *    ni Alt : cinq appuis sur Maj ouvrent les « touches rémanentes » de Windows, qui prennent le clavier.
 *  - Boutons d'action (F.regles.actions) à droite de l'écran.
 *  - Le jeu vit dans un cadre : s'il perd le clavier (clic ailleurs, autre fenêtre), il le reprend au
 *    « Partez ! » et au premier clic sur le jeu, et le dit au joueur qui jouait au clavier.
 * F.manette.direction() → [jx, jy] (entiers de −100 à 100, longueur 100 ou 0), lue à chaque image.
 */
(function () {
  'use strict';
  var F = window.FETE, $ = F.$;
  var doigt = null;                 // { id, x0, y0, x, y }
  var touches = {};
  var dirClavier = [0, 0];
  var ZONE_MORTE = 12, RAYON = 56;
  var socle = null, bouton = null;

  var HAUT = { ArrowUp: 1, KeyW: 1, KeyZ: 1 }, BAS = { ArrowDown: 1, KeyS: 1 }, GAUCHE = { ArrowLeft: 1, KeyA: 1, KeyQ: 1 }, DROITE = { ArrowRight: 1, KeyD: 1 };
  // Touche sans « code » (vieux navigateur, clavier virtuel, télécommande) : on se rabat sur ce qu'elle écrit.
  var PAR_LETTRE = { arrowup: 'ArrowUp', up: 'ArrowUp', arrowdown: 'ArrowDown', down: 'ArrowDown', arrowleft: 'ArrowLeft', left: 'ArrowLeft',
    arrowright: 'ArrowRight', right: 'ArrowRight', z: 'KeyZ', w: 'KeyW', q: 'KeyQ', a: 'KeyA', s: 'KeyS', d: 'KeyD', e: 'KeyE', f: 'KeyF', x: 'KeyX',
    ' ': 'Space', spacebar: 'Space', enter: 'Enter' };
  function codeDe(e) {
    if (e.code && e.code !== 'Unidentified') return e.code;
    return PAR_LETTRE[String(e.key || '').toLowerCase()] || '';
  }
  var auClavier = 0;                // heure du dernier appui sur une touche du jeu (0 : jamais)
  var clavierPerdu = false;

  // Le clavier revient au jeu : on quitte le bouton encore actif et on reprend le cadre.
  function reprendre() {
    try { var a = document.activeElement; if (a && a !== document.body && a.blur && !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) a.blur(); } catch (e) { /* rien */ }
    try { if (!document.hasFocus()) window.focus(); } catch (e) { /* rien */ }
  }
  function direPerte() {
    // Seulement à qui jouait au clavier (dans la dernière minute), en pleine partie.
    if (F.ecran !== 'jeu' || !auClavier || performance.now() - auClavier > 60000) return;
    try { if (document.hasFocus()) return; } catch (e) { return; }
    clavierPerdu = true;
    F.montrer('clavier', true);
  }
  function direRetour() {
    if (!clavierPerdu) return;
    clavierPerdu = false;
    F.montrer('clavier', false);
  }

  function quantifier(dx, dy) {
    var l = Math.sqrt(dx * dx + dy * dy);
    if (l < ZONE_MORTE) return [0, 0];
    var pasA = Math.PI * 2 / 32, a = Math.round(Math.atan2(dy, dx) / pasA) * pasA;
    return [Math.round(Math.cos(a) * 100), Math.round(Math.sin(a) * 100)];
  }
  function majClavier() {
    var x = 0, y = 0;
    Object.keys(touches).forEach(function (k) {
      if (!touches[k]) return;
      if (HAUT[k]) y -= 1; if (BAS[k]) y += 1; if (GAUCHE[k]) x -= 1; if (DROITE[k]) x += 1;
    });
    x = Math.max(-1, Math.min(1, x)); y = Math.max(-1, Math.min(1, y));
    dirClavier = x && y ? [x * 71, y * 71] : [x * 100, y * 100];
  }
  function peindre() {
    if (!socle) return;
    var vis = !!doigt;
    socle.style.display = vis ? 'block' : 'none';
    if (!vis) return;
    socle.style.left = doigt.x0 + 'px'; socle.style.top = doigt.y0 + 'px';
    var dx = doigt.x - doigt.x0, dy = doigt.y - doigt.y0, l = Math.sqrt(dx * dx + dy * dy);
    if (l > RAYON) { dx = dx * RAYON / l; dy = dy * RAYON / l; }
    bouton.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }

  function init() {
    var zone = $('zoneJeu');
    socle = $('manette'); bouton = socle ? socle.querySelector('i') : null;
    zone.addEventListener('pointerdown', function (e) {
      if (doigt) return;
      F.demarrerSon();
      reprendre();
      doigt = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      try { zone.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
      peindre();
      e.preventDefault();
    });
    zone.addEventListener('pointermove', function (e) {
      if (!doigt || e.pointerId !== doigt.id) return;
      doigt.x = e.clientX; doigt.y = e.clientY;
      // La manette suit le doigt qui va trop loin : on peut changer de direction sans revenir au centre.
      var dx = doigt.x - doigt.x0, dy = doigt.y - doigt.y0, l = Math.sqrt(dx * dx + dy * dy);
      if (l > RAYON * 1.6) { doigt.x0 = doigt.x - dx * RAYON * 1.6 / l; doigt.y0 = doigt.y - dy * RAYON * 1.6 / l; }
      peindre();
    });
    function lacher(e) { if (doigt && e.pointerId === doigt.id) { doigt = null; peindre(); } }
    zone.addEventListener('pointerup', lacher);
    zone.addEventListener('pointercancel', lacher);
    zone.addEventListener('lostpointercapture', lacher);
    // Boutons d'action du jeu.
    var actions = (F.regles && F.regles.actions) || [];
    var conteneur = $('actions');
    actions.forEach(function (a) {
      var b = F.creer('button', 'action');
      b.id = 'act-' + a.id;
      b.setAttribute('data-i18n-aria', a.cle);
      if (a.svg) b.innerHTML = a.svg;
      var s = F.creer('span'); s.setAttribute('data-i18n', a.cle); b.appendChild(s);
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); F.demarrerSon(); reprendre(); b.classList.add('appui'); if (F.jeu) F.jeu.action(a.id); });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { b.addEventListener(n, function () { b.classList.remove('appui'); }); });
      conteneur.appendChild(b);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (F.ecran !== 'jeu') return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;       // raccourcis du navigateur : on n'y touche pas
    var code = codeDe(e);
    if (HAUT[code] || BAS[code] || GAUCHE[code] || DROITE[code]) { touches[code] = true; auClavier = performance.now(); majClavier(); e.preventDefault(); return; }
    var actions = (F.regles && F.regles.actions) || [];
    for (var i = 0; i < actions.length; i++) {
      if ((actions[i].touches || []).indexOf(code) >= 0) {
        auClavier = performance.now();
        if (!e.repeat && F.jeu) F.jeu.action(actions[i].id);
        var b = $('act-' + actions[i].id); if (b) b.classList.add('appui');
        e.preventDefault(); return;
      }
    }
  });
  document.addEventListener('keyup', function (e) {
    var code = codeDe(e);
    if (touches[code]) { touches[code] = false; majClavier(); }
    var actions = (F.regles && F.regles.actions) || [];
    for (var i = 0; i < actions.length; i++) if ((actions[i].touches || []).indexOf(code) >= 0) { var b = $('act-' + actions[i].id); if (b) b.classList.remove('appui'); }
  });
  // Le cadre perd le clavier : plus aucune touche n'est « enfoncée » (son relâchement ne nous parviendrait pas).
  window.addEventListener('blur', function () { touches = {}; majClavier(); doigt = null; peindre(); setTimeout(direPerte, 400); });
  window.addEventListener('focus', direRetour);

  F.manette = {
    init: init,
    direction: function () {
      if (doigt) return quantifier(doigt.x - doigt.x0, doigt.y - doigt.y0);
      return dirClavier.slice();
    },
    actif: function () { return !!doigt || dirClavier[0] !== 0 || dirClavier[1] !== 0; },
    lacher: function () { doigt = null; touches = {}; majClavier(); peindre(); },
    reprendre: function () { reprendre(); direRetour(); },
  };
})();
