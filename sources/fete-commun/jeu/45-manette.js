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
 *  - Flèches à l'écran (F.regles.fleches : 'croix', 'croix8' ou 'gauche-droite'), sur un écran tactile
 *    seulement : un doigt posé sur les flèches dirige comme les touches du clavier, et peut glisser d'une
 *    flèche à l'autre sans se lever. Il ne passe jamais par l'écran de jeu : la manette au doigt ne le voit
 *    pas, et les flèches l'emportent sur elle. Le reste de l'écran garde la manette au doigt.
 *    'croix8' : la même croix, mais un doigt posé entre deux flèches va en diagonale (8 directions).
 *  - F.regles.manetteRonde === false : pas de manette au doigt sur l'écran de jeu (flèches et boutons
 *    seulement). Un toucher de l'écran de jeu va alors à F.regles.toucher(genre, x, y, id), s'il existe
 *    (genre 'bas', 'glisse' ou 'haut' ; x et y en pixels de la fenêtre) : puzzle, curseur…
 *  - F.regles.commandes ('doigt' ou 'fleches') : sur un écran tactile, le joueur choisit entre la manette au
 *    doigt et les flèches à l'écran, l'une ou l'autre, jamais les deux. La valeur est le choix de départ du
 *    jeu ; celui du joueur est gardé dans sa sauvegarde (F.P.op.fleches). On change par le bouton du haut
 *    (#b-commande, à côté de la pause), par la pause ou par les options. Sur un ordinateur, rien de tout cela
 *    ne se montre et rien ne change : clavier seul. Tant que le joueur n'a jamais glissé le doigt, le geste
 *    est montré en bas à gauche (#geste).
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
  var BANDE_POUCE = 196;            // au doigt, place laissée au pouce en bas de l'écran : celle que prenait la croix
  var PRISE = 30;                   // un doigt posé qui ne dirige pas prend la main en glissant de PRISE pixels
  var socle = null, bouton = null;
  var fleches = null, genreFleches = '';   // flèches à l'écran (élément, 'croix', 'croix8' ou 'gauche-droite')
  var doigtFleches = null, dirFleches = [0, 0];
  var FLECHE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l8 9h-5v7H9v-7H4z" fill="currentColor" stroke="#1d2433" stroke-width="1.6" stroke-linejoin="round"/></svg>';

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
  function toutLacher() { doigts = []; doigt = null; peindre(); lacherFleches(); }

  // --- Flèches à l'écran ---------------------------------------------------------------------------
  // Direction d'après la place du doigt par rapport au centre des flèches (il peut en sortir en glissant).
  function directionFleches(x, y) {
    var r = fleches.getBoundingClientRect(), dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
    if (genreFleches === 'gauche-droite') return Math.abs(dx) < r.width * 0.05 ? [0, 0] : [dx < 0 ? -100 : 100, 0];
    if (dx * dx + dy * dy < r.width * r.width * 0.02) return [0, 0];          // milieu de la croix : arrêt
    if (genreFleches === 'croix8') {
      // Huit secteurs de 45° : entre deux flèches, la diagonale (comme deux touches du clavier).
      var s = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
      return [[100, 0], [71, 71], [0, 100], [-71, 71], [-100, 0], [-71, -71], [0, -100], [71, -71]][(s + 8) % 8];
    }
    return Math.abs(dx) >= Math.abs(dy) ? [dx < 0 ? -100 : 100, 0] : [0, dy < 0 ? -100 : 100];
  }
  function peindreFleches() {
    if (!fleches) return;
    var d = dirFleches;
    fleches.querySelectorAll('.fl').forEach(function (b) {
      var s = b.getAttribute('data-dir');
      b.classList.toggle('appui', (s === 'gauche' && d[0] < 0) || (s === 'droite' && d[0] > 0) || (s === 'haut' && d[1] < 0) || (s === 'bas' && d[1] > 0));
    });
  }
  function lacherFleches() { doigtFleches = null; dirFleches = [0, 0]; peindreFleches(); }
  function creerFleches(genre) {
    genreFleches = genre;
    fleches = F.creer('div', genre === 'croix8' ? 'croix croix8' : genre);
    fleches.id = 'fleches';
    document.body.classList.add('fl-' + genre);       // pour placer le reste de l'écran (gabarit)
    (genre === 'croix' || genre === 'croix8' ? ['haut', 'gauche', 'droite', 'bas'] : ['gauche', 'droite']).forEach(function (s) {
      var b = F.creer('span', 'fl ' + s);
      b.setAttribute('data-dir', s);
      b.innerHTML = FLECHE;
      fleches.appendChild(b);
    });
    fleches.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      F.demarrerSon();
      reprendre();
      doigtFleches = e.pointerId;
      dirFleches = directionFleches(e.clientX, e.clientY);
      try { fleches.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
      peindreFleches();
    });
    fleches.addEventListener('pointermove', function (e) {
      if (e.pointerId !== doigtFleches) return;
      var d = directionFleches(e.clientX, e.clientY);
      if (d[0] !== dirFleches[0] || d[1] !== dirFleches[1]) { dirFleches = d; peindreFleches(); }
    });
    function lever(e) { if (e.pointerId === doigtFleches) lacherFleches(); }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { fleches.addEventListener(n, lever); });
    window.addEventListener('pointerup', lever, true);
    window.addEventListener('pointercancel', lever, true);
    fleches.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    $('hud').appendChild(fleches);
  }
  // Écran tactile : les flèches se montrent (au chargement si l'écran l'est, sinon au premier toucher).
  function tactile() { document.body.classList.add('tactile'); }

  // --- Doigt ou flèches : le choix du joueur (F.regles.commandes) ------------------------------------
  function choix() { return !!(F.regles && F.regles.commandes); }
  function auDoigt() {
    if (choix()) return !F.P.op.fleches && document.body.classList.contains('tactile');
    return !(F.regles && F.regles.manetteRonde === false);
  }
  // Pose le réglage à l'écran. Un doigt encore posé est lâché : il ne dirige pas avec l'ancienne commande.
  function reglerCommandes() {
    if (!choix()) return;
    var fl = !!F.P.op.fleches, cl = document.body.classList, b = $('b-commande');
    toutLacher();
    cl.add('choix-cmd');
    cl.toggle('cmd-doigt', !fl);
    if (genreFleches) cl.toggle('fl-' + genreFleches, fl);
    if (b) { var cle = fl ? 'cmd.versDoigt' : 'cmd.versFleches'; b.setAttribute('data-i18n-aria', cle); b.setAttribute('aria-label', F.T(cle)); }
    majGeste();
  }
  // Le geste est montré tant que le joueur n'a jamais dirigé au doigt dans ce jeu.
  function majGeste() { document.body.classList.toggle('geste', choix() && !F.P.op.fleches && !F.P.vus.doigt && !window.JEL_APERCU); }
  function gesteFait() { if (!choix() || F.P.vus.doigt) return; F.P.vus.doigt = 1; majGeste(); }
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

  // Manette ronde coupée (F.regles.manetteRonde === false) : le toucher de l'écran de jeu va au jeu.
  var toucherJeu = null;
  function versJeu(genre, e) {
    if (!toucherJeu) return;
    try { toucherJeu(genre, e.clientX, e.clientY, e.pointerId); } catch (er) { /* un geste raté n'arrête rien */ }
  }
  function init() {
    var zone = $('zoneJeu');
    socle = $('manette'); bouton = socle ? socle.querySelector('i') : null;
    toucherJeu = (F.regles && F.regles.toucher) || null;
    var tenus = {};                                                     // doigts confiés au jeu (pas de manette)
    zone.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;          // clic droit : menu du navigateur
      F.demarrerSon();
      reprendre();
      if (!auDoigt()) {                                                 // relu à chaque toucher : le joueur peut changer
        tenus[e.pointerId] = 1;
        try { zone.setPointerCapture(e.pointerId); } catch (er) { /* rien */ }
        versJeu('bas', e);
        e.preventDefault();
        return;
      }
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
      if (tenus[e.pointerId]) { versJeu('glisse', e); return; }
      var p = trouver(e.pointerId);
      if (!p) return;
      p.x = e.clientX; p.y = e.clientY;
      // La manette suit le doigt qui va trop loin : on peut changer de direction sans revenir au centre.
      var dx = p.x - p.x0, dy = p.y - p.y0, l = Math.sqrt(dx * dx + dy * dy);
      if (l > RAYON * 1.6) { p.x0 = p.x - dx * RAYON * 1.6 / l; p.y0 = p.y - dy * RAYON * 1.6 / l; }
      // Un doigt qui glisse franchement prend la main (celui qui dirigeait est peut-être resté posé).
      if (p !== doigt && ecart(p, PRISE)) doigt = p;
      if (p === doigt) { peindre(); if (penche(p)) gesteFait(); }
    });
    function lacher(e) { retirer(e.pointerId); }
    function lever(e) {
      if (tenus[e.pointerId]) { delete tenus[e.pointerId]; versJeu('haut', e); return; }
      retirer(e.pointerId);
    }
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { zone.addEventListener(n, lever); });
    // Filet : un doigt levé dont l'écran de jeu n'a pas eu la nouvelle (capture refusée) est oublié quand même.
    window.addEventListener('pointerup', lacher, true);
    window.addEventListener('pointercancel', lacher, true);
    if (F.regles && F.regles.fleches) creerFleches(F.regles.fleches);
    // Choix de départ du jeu, avant que la sauvegarde ne donne celui du joueur (F.charger).
    if (choix()) { F.P.op.fleches = F.regles.commandes === 'fleches'; reglerCommandes(); }
    try { if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) tactile(); } catch (er) { /* rien */ }
    document.addEventListener('pointerdown', function (e) { if (e.pointerType === 'touch') tactile(); }, true);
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
    // Les flèches à l'écran tenues, puis le doigt qui dirige, s'il est penché ; sinon le clavier (un doigt
    // ou une souris immobiles ne le bloquent pas).
    direction: function () {
      if (doigtFleches !== null && (dirFleches[0] || dirFleches[1])) return dirFleches.slice();
      if (doigt) { var q = quantifier(doigt.x - doigt.x0, doigt.y - doigt.y0); if (q[0] || q[1]) return q; }
      return dirClavier.slice();
    },
    actif: function () { return !!doigt || doigtFleches !== null || dirClavier[0] !== 0 || dirClavier[1] !== 0; },
    // Hauteur (px) que les flèches prennent en bas de l'écran, pour que la scène se cadre au-dessus (0 sans flèches).
    // Dans un jeu à choix joué au doigt, la même bande reste au pouce : la scène ne glisse pas dessous.
    basFleches: function () {
      if (!fleches || !document.body.classList.contains('tactile')) return 0;
      if (choix() && auDoigt()) return BANDE_POUCE;
      var r = fleches.getBoundingClientRect();
      return r.height ? Math.max(0, window.innerHeight - r.top) : 0;
    },
    lacher: function () { toutLacher(); touches = {}; majClavier(); },
    choix: choix,                          // ce jeu laisse-t-il choisir entre le doigt et les flèches ?
    auDoigt: auDoigt,                      // le toucher de l'écran de jeu dirige-t-il, en ce moment ?
    reglerCommandes: reglerCommandes,
    reprendre: function () { reprendre(); direRetour(); },
  };
})();
