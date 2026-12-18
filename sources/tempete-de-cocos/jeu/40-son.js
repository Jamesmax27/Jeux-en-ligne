/*
 * 40-son : sons et musique, calculés par Web Audio (aucun fichier).
 * La musique de la partie est une chanson de marins calée sur le battement de la manche : les objets
 * arrivent sur les temps et les demi-temps, la musique aide à frapper en rythme.
 */
(function () {
  'use strict';
  var TC = window.TC;
  var A = null, maitre = null, gSfx = null, gMus = null, bruitBuf = null;
  var reglage = { son: true, musique: true };

  function ctx() {
    if (A) return A;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try { A = new C(); } catch (e) { A = null; return null; }
    maitre = A.createGain(); maitre.gain.value = 0.9; maitre.connect(A.destination);
    var comp = A.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(maitre);
    gSfx = A.createGain(); gSfx.connect(comp);
    gMus = A.createGain(); gMus.connect(comp);
    appliquer();
    var n = A.sampleRate, b = A.createBuffer(1, n, n), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    bruitBuf = b;
    return A;
  }
  function appliquer() { if (!A) return; gSfx.gain.value = reglage.son ? 0.7 : 0; gMus.gain.value = reglage.musique ? 0.26 : 0; }

  // --- Briques ---------------------------------------------------------------------------------------
  function osc(type, f, t, dur, vol, dest, f2, att) {
    var o = A.createOscillator(), g = A.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + (att || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || gSfx);
    o.start(t); o.stop(t + dur + 0.02);
    return o;
  }
  function bruit(t, dur, vol, type, f, q, dest, f2) {
    var s = A.createBufferSource(), fl = A.createBiquadFilter(), g = A.createGain();
    s.buffer = bruitBuf; s.loop = true;
    fl.type = type || 'lowpass'; fl.frequency.setValueAtTime(f || 1000, t); fl.Q.value = q || 1;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(dest || gSfx);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  var SONS = {
    clic: function (t) { osc('triangle', 900, t, 0.06, 0.25); },
    coup1: function (t, o) { bruit(t, 0.07, 0.7, 'bandpass', 1800, 2); osc('sine', 950, t, 0.12, 0.5); osc('sine', 1568 * (o.ton || 1), t + 0.01, 0.35, 0.22); osc('sine', 2093 * (o.ton || 1), t + 0.05, 0.4, 0.16); },
    coup2: function (t, o) { bruit(t, 0.06, 0.6, 'bandpass', 1400, 2); osc('sine', 800, t, 0.1, 0.45); osc('sine', 1318 * (o.ton || 1), t + 0.01, 0.25, 0.15); },
    coup3: function (t) { bruit(t, 0.05, 0.5, 'bandpass', 900, 2); osc('sine', 520, t, 0.09, 0.4); },
    vide: function (t) { bruit(t, 0.18, 0.25, 'bandpass', 600, 1.5, null, 2400); },
    rate: function (t) { osc('triangle', 330, t, 0.28, 0.3, null, 140); },
    plouf: function (t, o) { bruit(t, 0.35, 0.45 * (o.vol || 1), 'lowpass', 1800, 1, null, 250); osc('sine', 240, t, 0.15, 0.2 * (o.vol || 1), null, 90); },
    renvoi: function (t) { osc('square', 500, t, 0.16, 0.12, null, 1600); osc('sine', 700, t, 0.2, 0.2, null, 2100); },
    recu: function (t) { osc('square', 1400, t, 0.05, 0.08); osc('square', 1400, t + 0.08, 0.05, 0.08); },
    fievre: function (t) { [0, 4, 7, 12, 16].forEach(function (s, i) { osc('square', hz(74 + s), t + i * 0.07, 0.22, 0.12); osc('sine', hz(86 + s), t + i * 0.07, 0.3, 0.1); }); },
    canonPret: function (t) { [1, 2.76, 5.4].forEach(function (k, i) { osc('sine', 660 * k, t, 1.1 - i * 0.3, 0.22 / (i + 1)); }); },
    canonOuvert: function (t) { [1, 2.76].forEach(function (k, i) { osc('sine', 880 * k, t, 0.5, 0.2 / (i + 1)); osc('sine', 880 * k, t + 0.18, 0.5, 0.2 / (i + 1)); }); },
    canonTir: function (t) { bruit(t, 0.9, 0.95, 'lowpass', 900, 0.7, null, 80); osc('sine', 120, t, 0.6, 0.8, null, 35); },
    manche: function (t) { osc('sawtooth', hz(57), t, 0.5, 0.18, null, null, 0.05); osc('sawtooth', hz(62), t + 0.45, 0.8, 0.2, null, null, 0.05); osc('sine', hz(69), t + 0.45, 0.8, 0.12); },
    compte: function (t, o) { osc('square', o.fort ? 1320 : 880, t, o.fort ? 0.3 : 0.12, 0.13); },
    victoire: function (t) { [62, 66, 69, 74, 69, 74, 78].forEach(function (m, i) { osc('square', hz(m), t + i * 0.11, 0.3, 0.1); osc('triangle', hz(m - 12), t + i * 0.11, 0.3, 0.14); }); },
    defaite: function (t) { [69, 65, 62, 57].forEach(function (m, i) { osc('triangle', hz(m), t + i * 0.2, 0.4, 0.18); }); },
    egal: function (t) { [62, 67, 62, 67].forEach(function (m, i) { osc('triangle', hz(m), t + i * 0.16, 0.3, 0.15); }); },
    tonnerre: function (t) { bruit(t, 2.4, 0.55, 'lowpass', 400, 0.5, null, 60); bruit(t + 0.1, 1.2, 0.35, 'lowpass', 1200, 0.5, null, 100); },
    pieuvre: function (t) { var o = osc('sine', 300, t, 0.35, 0.3, null, 90); var l = A.createOscillator(), g = A.createGain(); l.frequency.value = 18; g.gain.value = 40; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + 0.4); },
    vague: function (t) { bruit(t, 1.6, 0.5, 'lowpass', 200, 0.7, null, 1400); },
    etoile: function (t, o) { osc('sine', hz(79 + (o.n || 0) * 4), t, 0.4, 0.2); osc('sine', hz(91 + (o.n || 0) * 4), t, 0.3, 0.08); },
    debloque: function (t) { [72, 76, 79, 84].forEach(function (m, i) { osc('sine', hz(m), t + i * 0.09, 0.5, 0.14); }); },
  };

  // --- Musique : chanson de marins (ré mineur), 4 mesures de 8 croches ----------------------------------
  var MEL = [69, 0, 69, 74, 72, 69, 65, 0, 67, 0, 64, 67, 72, 0, 67, 0, 69, 0, 69, 74, 72, 69, 74, 76, 77, 76, 74, 72, 69, 0, 74, 0];
  var BASSE = [38, 36, 38, 33];
  var ACCORDS = [[62, 65, 69], [60, 64, 67], [62, 65, 69], [57, 61, 64]];
  function note(pas, t, d, niveau) {
    var p = ((pas % 32) + 32) % 32, mes = Math.floor(p / 8), q = p % 8;
    var rac = BASSE[mes];
    // Basse « oum-pa » : fondamentale et quinte.
    if (q % 2 === 0) { var m = q % 4 === 0 ? rac : rac + 7; osc('triangle', hz(m), t, d * 1.6, 0.42, gMus); osc('sine', hz(m - 12), t, d * 1.4, 0.3, gMus); }
    // Accordéon sur les contretemps.
    if (q === 2 || q === 6) ACCORDS[mes].forEach(function (n) { osc('sawtooth', hz(n), t, d * 0.9, 0.05, gMus, null, 0.02); osc('square', hz(n + 0.08), t, d * 0.9, 0.025, gMus, null, 0.02); });
    // Percussions : grosse caisse sur les temps, tambourin sur les contretemps, maracas aux croches.
    if (q % 4 === 0) { osc('sine', 110, t, 0.18, 0.7, gMus, 45); }
    if (q === 2 || q === 6) bruit(t, 0.09, 0.22, 'highpass', 6000, 1, gMus);
    if (niveau >= 2 && q % 2 === 1) bruit(t, 0.04, 0.12, 'highpass', 8000, 1, gMus);
    // Air (dès la deuxième manche, ou en fièvre une octave plus haut).
    if (niveau >= 1 && MEL[p]) { var mm = MEL[p] + (niveau >= 3 ? 12 : 0); osc('square', hz(mm), t, d * 1.5, 0.06, gMus, null, 0.01); osc('triangle', hz(mm), t, d * 1.7, 0.12, gMus, null, 0.01); }
  }

  var mus = { nom: null, pas: 0, tAudio: 0, minuteur: 0, dPas: 0.27, niveau: 0 };
  function arreterMinuteur() { if (mus.minuteur) clearInterval(mus.minuteur); mus.minuteur = 0; }
  // Menus : tempo fixe, programmé par une minuterie.
  function bouclerTitre() {
    if (!A || mus.nom !== 'titre') return;
    var fin = A.currentTime + 0.3;
    if (mus.tAudio < A.currentTime) mus.tAudio = A.currentTime + 0.05;
    while (mus.tAudio < fin) { note(mus.pas, mus.tAudio, mus.dPas, mus.pas % 64 < 32 ? 1 : 2); mus.pas++; mus.tAudio += mus.dPas; }
  }

  TC.son = {
    demarrer: function () { var a = ctx(); if (a && a.state === 'suspended') a.resume(); },
    regler: function (r) { reglage.son = r.son !== false; reglage.musique = r.musique !== false; appliquer(); },
    jouer: function (nom, o) {
      if (!reglage.son || !A || A.state !== 'running' || !SONS[nom]) return;
      try { SONS[nom](A.currentTime + 0.005 + ((o && o.retard) || 0), o || {}); } catch (e) { /* rien */ }
    },
    // nom : 'titre' (menus), 'jeu' (calée sur la partie par cadence), null (silence).
    musique: function (nom) {
      if (mus.nom === nom) return;
      mus.nom = nom; arreterMinuteur();
      if (nom === 'titre') { mus.pas = 0; mus.tAudio = 0; mus.dPas = 0.27; mus.minuteur = setInterval(bouclerTitre, 90); bouclerTitre(); }
      if (nom === 'jeu') mus.pas = -1;
    },
    // Partie : g = heure de la partie (ms) affichée maintenant ; bat = battement (ms) ; origine = heure du
    // premier temps ; niveau = 0 calme … 3 fièvre ; jouer = faux pendant les pauses et entre les manches.
    cadence: function (g, bat, origine, niveau, jouer) {
      if (!A || mus.nom !== 'jeu' || A.state !== 'running') return;
      var demi = bat / 2;
      if (!jouer) { mus.pas = -1; return; }
      var courant = Math.ceil((g - origine) / demi);
      if (mus.pas < courant - 1 || mus.pas > courant + 8) mus.pas = courant;
      while (true) {
        var gp = origine + mus.pas * demi;
        if (gp > g + 220) break;
        if (gp >= g - 30) note(mus.pas, A.currentTime + Math.max(0, (gp - g) / 1000), demi / 1000, niveau);
        mus.pas++;
      }
    },
  };
})();
