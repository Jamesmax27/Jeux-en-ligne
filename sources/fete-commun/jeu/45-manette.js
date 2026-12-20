/*
 * 45-manette : la manette du joueur.
 *  - Au doigt (ou à la souris) : on pose le doigt n'importe où sur l'écran de jeu, une manette apparaît
 *    sous lui ; on glisse dans la direction voulue. Direction arrondie à 32 directions, pleine vitesse
 *    dès qu'on sort de la petite zone morte (les petits enfants n'ont pas à doser).
 *    Plusieurs doigts peuvent être posés (main qui tient le téléphone, paume, doigt qui tape à côté du
 *    bouton) : dirige le dernier doigt posé si celui qui dirigeait était immobile, ou le doigt qui glisse
 *    franchement (PRISE). Un doigt immobile ne prend jamais la main à un doigt qui dirige.
 *  - Au clavier : flèches, ZQSD ou WASD ; Espace ou Entrée pour l'action du jeu (saut, renvoi puissant…).
 *    Deux touches opposées tenues ensemble : la dernière appuyée l'emporte. Un doigt ou une souris
 *    immobiles n'empêchent pas le clavier de diriger.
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
  var doigts = [];                  // doigts posés sur l'écran de jeu : { id, x0, y0, x, y }
  var doigt = null;                 // celui qui dirige (un de doigts[])
  var touches = {};                 // touche → numéro de son appui (0 : relâchée)
  var appuis = 0;
  var dirClavier = [0, 0];
  var ZONE_MORTE = 12, RAYON = 56;
  var PRISE = 30;                   // un doigt posé qui ne dirige pas prend la main en glissant de PRISE pixels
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
  // Sur chaque axe, la touche tenue appuyée en dernier l'emporte (gauche tenue puis droite : droite).
  function majClavier() {
    var g = 0, d = 0, h = 0, b = 0;
    Object.keys(touches).forEach(function (k) {
      var n = touches[k];
      if (!n) return;
      if (HAUT[k]) h = Math.max(h, n); if (BAS[k]) b = Math.max(b, n);
      if (GAUCHE[k]) g = Math.max(g, n); if (DROITE[k]) d = Math.max(d, n);
    });
    var x = d > g ? 1 : g > d ? -1 : 0, y = b > h ? 1 : h > b ? -1 : 0;
    dirClavier = x && y ? [x * 71, y * 71] : [x * 100, y * 100];
  }
  function ecart(p, r) { var dx = p.x - p.x0, dy = p.y - p.y0; return dx * dx + dy * dy >= r * r; }
  function penche(p) { return ecart(p, ZONE_MORTE); }
  function trouver(id) { for (var i = 0; i < doigts.length; i++) if (doigts[i].id === id) return doigts[i]; return null; }
  // Un doigt se lève (ou est perdu) : s'il dirigeait, le dernier doigt encore posé prend la main, la
  // manette replacée sous lui (s'il avait un peu glissé, le joueur ne part pas tout seul).
  function retirer(id) {
    var p = trouver(id);
    if (!p) return;
    doigts.splice(doigts.indexOf(p), 1);
    if (doigt === p) {
      doigt = doigts.length ? doigts[doigts.length - 1] : null;
      if (doigt) { doigt.x0 = doigt.x; doigt.y0 = doigt.y; }
    }
    peindre();
  }
  function toutLacher() { doigts = []; doigt = null; peindre(); }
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
      if (e.pointerType === 'mouse' && e.button !== 0) return;          // clic droit : menu du navigateur
      F.demarrerSon();
      reprendre();
      retirer(e.pointerId);                                             // même doigt resté noté : on repart
      var p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      doigts.push(p);
      // Le nouveau doigt dirige, sauf si un autre doigt est déjà en train de diriger.
      if (!doigt || !penche(doigt)) doigt = p;
      try { zone.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
      peindre();
      e.preventDefault();
    });
    zone.addEventListener('pointermove', function (e) {
      var p = trouver(e.pointerId);
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      // La manette suit le doigt qui va trop loin : on peut changer de direction sans revenir au centre.
      var dx = p.x - p.x0, dy = p.y - p.y0, l = Math.sqrt(dx * dx + dy * dy);
      if (l > RAYON * 1.6) { p.x0 = p.x - dx * RAYON * 1.6 / l; p.y0 = p.y - dy * RAYON * 1.6 / l; }
      // Un doigt qui glisse franchement prend la main (celui qui dirigeait est peut-être resté posé).
      if (p !== doigt && ecart(p, PRISE)) doigt = p;
      if (p === doigt) peindre();
    });
    function lacher(e) { retirer(e.pointerId); }
    zone.addEventListener('pointerup', lacher);
    zone.addEventListener('pointercancel', lacher);
    zone.addEventListener('lostpointercapture', lacher);
    // Filet : un doigt levé dont l'écran de jeu n'a pas eu la nouvelle (capture refusée) est oublié quand même.
    window.addEventListener('pointerup', lacher, true);
    window.addEventListener('pointercancel', lacher, true);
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
    if (HAUT[code] || BAS[code] || GAUCHE[code] || DROITE[code]) {
      if (!touches[code]) touches[code] = ++appuis;       // une touche tenue (répétition) garde son rang
      auClavier = performance.now(); majClavier(); e.preventDefault(); return;
    }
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
    if (touches[code]) { touches[code] = 0; majClavier(); }
    var actions = (F.regles && F.regles.actions) || [];
    for (var i = 0; i < actions.length; i++) if ((actions[i].touches || []).indexOf(code) >= 0) { var b = $('act-' + actions[i].id); if (b) b.classList.remove('appui'); }
  });
  // Le cadre perd le clavier : plus aucune touche n'est « enfoncée » (son relâchement ne nous parviendrait pas).
  window.addEventListener('blur', function () { touches = {}; majClavier(); toutLacher(); setTimeout(direPerte, 400); });
  window.addEventListener('focus', direRetour);

  F.manette = {
    init: init,
    // Le doigt qui dirige, s'il est penché ; sinon le clavier (un doigt ou une souris immobiles ne le bloquent pas).
    direction: function () {
      if (doigt) { var q = quantifier(doigt.x - doigt.x0, doigt.y - doigt.y0); if (q[0] || q[1]) return q; }
      return dirClavier.slice();
    },
    actif: function () { return !!doigt || dirClavier[0] !== 0 || dirClavier[1] !== 0; },
    lacher: function () { toutLacher(); touches = {}; majClavier(); },
    reprendre: function () { reprendre(); direRetour(); },
  };
})();
