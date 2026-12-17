/*
 * 40-son : bruitages et musiques, fabriqués par Web Audio (aucun fichier). Le contexte audio n'est créé
 * qu'au premier geste du joueur (demarrer) ; sans Web Audio, le jeu reste muet sans erreur.
 *   RR.son = { demarrer(), jouer(nom, o), musique(nom | null), regler({ son, musique }) }
 */
(function () {
  'use strict';
  var RR = window.RR;
  var ac = null, maitre = null, busSon = null, busMus = null, tampon = null;
  var reglage = { son: true, musique: true };
  var dernier = {};
  var mus = { voulue: null, jouee: null, minuterie: 0, pas: 0, t: 0 };

  function pret() { return !!ac && ac.state === 'running'; }

  function demarrer() {
    try {
      if (!ac) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        ac = new C();
        maitre = ac.createGain(); maitre.gain.value = 0.85;
        var comp = ac.createDynamicsCompressor();
        comp.threshold.value = -14; comp.ratio.value = 4;
        maitre.connect(comp); comp.connect(ac.destination);
        busSon = ac.createGain(); busSon.gain.value = reglage.son ? 0.9 : 0; busSon.connect(maitre);
        busMus = ac.createGain(); busMus.gain.value = reglage.musique ? 0.26 : 0; busMus.connect(maitre);
        tampon = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
        var d = tampon.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (ac.state === 'suspended') ac.resume();
      suivreMusique();
    } catch (e) { /* muet */ }
  }

  // --- Briques ---------------------------------------------------------------------------------
  function env(g, t0, vol, att, dur) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }
  function osc(type, f0, f1, t0, dur, vol, dest) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    env(g, t0, vol, 0.006, dur);
    o.connect(g); g.connect(dest || busSon);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function bruit(t0, dur, vol, type, f0, f1, q, dest) {
    var s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = tampon;
    fl.type = type || 'lowpass';
    fl.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    fl.Q.value = q || 0.8;
    env(g, t0, vol, 0.004, dur);
    s.connect(fl); fl.connect(g); g.connect(dest || busSon);
    s.start(t0, Math.random() * 0.4); s.stop(t0 + dur + 0.03);
  }
  function note(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  // --- Bruitages ---------------------------------------------------------------------------------
  var SONS = {
    clic: function (t) { osc('square', 900, 650, t, 0.05, 0.08); },
    tir: function (t) { osc('square', 560, 190, t, 0.07, 0.07); bruit(t, 0.05, 0.08, 'highpass', 2500, 0, 0.7); },
    tirLoin: function (t) { osc('square', 480, 200, t, 0.06, 0.025); },
    touche: function (t) { osc('triangle', 760, 320, t, 0.08, 0.13); },
    aie: function (t) { osc('square', 320, 110, t, 0.16, 0.12); bruit(t, 0.12, 0.15, 'bandpass', 900, 400, 1.2); },
    choc: function (t) { bruit(t, 0.16, 0.32, 'lowpass', 700, 150, 0.8); osc('sine', 95, 45, t, 0.16, 0.28); },
    explosion: function (t) { bruit(t, 0.9, 0.5, 'lowpass', 2200, 70, 0.7); osc('sine', 130, 32, t, 0.6, 0.42); bruit(t + 0.05, 0.4, 0.18, 'highpass', 3000, 800, 0.6); },
    boum: function (t) { bruit(t, 0.55, 0.38, 'lowpass', 1600, 80, 0.7); osc('sine', 110, 40, t, 0.4, 0.3); },
    abattu: function (t) { [72, 76, 79, 84].forEach(function (n, i) { osc('square', note(n), 0, t + i * 0.07, 0.1, 0.07); }); },
    bonus: function (t) { [76, 81, 88].forEach(function (n, i) { osc('sine', note(n), 0, t + i * 0.06, 0.16, 0.16); osc('triangle', note(n + 12), 0, t + i * 0.06, 0.1, 0.05); }); },
    caisse: function (t) { osc('triangle', 300, 620, t, 0.16, 0.08); },
    roquette: function (t) { bruit(t, 0.55, 0.24, 'bandpass', 900, 260, 1.4); osc('sawtooth', 210, 80, t, 0.45, 0.06); },
    craque: function (t) { bruit(t, 0.07, 0.22, 'highpass', 3200, 0, 0.7); bruit(t + 0.09, 0.08, 0.2, 'highpass', 2600, 0, 0.7); },
    chute: function (t) { osc('sine', 1300, 280, t, 0.38, 0.09); },
    glace: function (t) { [1800, 2500, 1500, 2100].forEach(function (f, i) { osc('triangle', f, f * 0.9, t + i * 0.03, 0.14, 0.06); }); bruit(t, 0.12, 0.16, 'highpass', 4000, 0, 0.6); },
    grondement: function (t) { bruit(t, 1.0, 0.24, 'lowpass', 220, 110, 0.9); },
    tonnerre: function (t) { bruit(t, 0.12, 0.45, 'highpass', 1500, 0, 0.6); bruit(t, 1.5, 0.55, 'lowpass', 2600, 90, 0.7); osc('sine', 70, 35, t, 1.0, 0.3); },
    vent: function (t) { bruit(t, 1.1, 0.12, 'bandpass', 350, 900, 2.5); },
    rafale: function (t) { bruit(t, 1.8, 0.2, 'bandpass', 800, 300, 2); },
    bouillon: function (t) { for (var i = 0; i < 5; i++) osc('sine', 140 + Math.random() * 140, 280 + Math.random() * 200, t + i * 0.09, 0.07, 0.12); },
    jet: function (t) { bruit(t, 0.9, 0.3, 'bandpass', 1300, 380, 1.1); osc('sine', 90, 60, t, 0.5, 0.2); },
    go: function (t) { osc('square', note(84), 0, t, 0.28, 0.1); osc('square', note(91), 0, t, 0.28, 0.05); },
    bip: function (t) { osc('square', note(76), 0, t, 0.1, 0.09); },
    finManche: function (t) { [79, 74, 79].forEach(function (n, i) { osc('square', note(n), 0, t + i * 0.12, 0.14, 0.08); }); },
    victoire: function (t) { [72, 76, 79, 84, 79, 84].forEach(function (n, i) { osc('square', note(n), 0, t + i * 0.11, i === 5 ? 0.5 : 0.14, 0.09); osc('triangle', note(n - 12), 0, t + i * 0.11, 0.14, 0.08); }); },
    defaite: function (t) { [67, 64, 60, 55].forEach(function (n, i) { osc('triangle', note(n), 0, t + i * 0.18, i === 3 ? 0.6 : 0.2, 0.14); }); },
    reapparition: function (t) { osc('sine', 300, 950, t, 0.32, 0.13); osc('triangle', 600, 1900, t + 0.04, 0.26, 0.05); },
    surchauffe: function (t) { osc('sawtooth', 220, 70, t, 0.5, 0.07); bruit(t, 0.6, 0.12, 'highpass', 1800, 900, 0.6); },
    pop: function (t) { bruit(t, 0.05, 0.3, 'highpass', 1500, 0, 0.6); osc('sine', 950, 280, t, 0.07, 0.2); },
    anneau: function (t, o) { var n = 76 + Math.min(14, (o && o.n) || 0); osc('sine', note(n), 0, t, 0.3, 0.17); osc('sine', note(n + 7), 0, t + 0.05, 0.3, 0.09); },
    mine: function (t) { osc('square', 220, 0, t, 0.05, 0.07); osc('square', 165, 0, t + 0.07, 0.06, 0.07); },
    bouclier: function (t) { osc('sine', 1250, 1550, t, 0.16, 0.08); },
    etoile: function (t) { osc('sine', note(84), 0, t, 0.35, 0.15); osc('sine', note(91), 0, t + 0.06, 0.35, 0.08); },
  };
  var ECART = { tir: 0.09, tirLoin: 0.12, touche: 0.05, choc: 0.12, explosion: 0.08, boum: 0.06, bip: 0.2 };

  function jouer(nom, o) {
    if (!reglage.son || !pret() || !SONS[nom]) return;
    var t = ac.currentTime;
    if (dernier[nom] && t - dernier[nom] < (ECART[nom] || 0.04)) return;
    dernier[nom] = t;
    try { SONS[nom](t + 0.005, o); } catch (e) { /* muet */ }
  }

  // --- Musiques : petites boucles de dessin animé (basse, mélodie, rythme) --------------------------
  // Notes MIDI, 0 = silence ; une case = une croche.
  var MORCEAUX = {
    titre: {
      tempo: 112,
      basse: [48, 0, 48, 0, 55, 0, 55, 0, 57, 0, 57, 0, 53, 0, 55, 0],
      melodie: [72, 0, 76, 79, 0, 76, 74, 0, 72, 0, 69, 72, 0, 74, 76, 0, 77, 0, 76, 74, 0, 72, 69, 0, 67, 0, 69, 72, 0, 0, 0, 0],
      rythme: [1, 0, 2, 0, 1, 0, 2, 0],
    },
    jeu: {
      tempo: 138,
      basse: [45, 45, 0, 45, 48, 0, 50, 0, 43, 43, 0, 43, 47, 0, 50, 0],
      melodie: [69, 0, 72, 0, 74, 72, 0, 69, 76, 0, 74, 0, 72, 0, 69, 0, 67, 0, 71, 0, 74, 71, 0, 67, 74, 0, 72, 0, 71, 0, 0, 0],
      rythme: [1, 3, 2, 3, 1, 1, 2, 3],
    },
  };

  function planifier() {
    if (!pret() || !mus.jouee) return;
    var m = MORCEAUX[mus.jouee], croche = 60 / m.tempo / 2, horizon = ac.currentTime + 0.25;
    if (mus.t < ac.currentTime) mus.t = ac.currentTime + 0.05;
    while (mus.t < horizon) {
      var i = mus.pas, t = mus.t;
      var b = m.basse[i % m.basse.length];
      if (b) osc('triangle', note(b), 0, t, croche * 1.6, 0.5, busMus);
      var n = m.melodie[i % m.melodie.length];
      if (n) { osc('square', note(n), 0, t, croche * 0.9, 0.12, busMus); osc('sine', note(n + 12), 0, t, croche * 0.6, 0.06, busMus); }
      var r = m.rythme[i % m.rythme.length];
      if (r === 1) osc('sine', 120, 45, t, 0.14, 0.55, busMus);
      else if (r === 2) bruit(t, 0.11, 0.22, 'bandpass', 1800, 900, 0.9, busMus);
      else if (r === 3) bruit(t, 0.03, 0.1, 'highpass', 7000, 0, 0.7, busMus);
      mus.pas++;
      mus.t += croche;
    }
  }
  function suivreMusique() {
    var voulue = reglage.musique && mus.voulue && MORCEAUX[mus.voulue] ? mus.voulue : null;
    // Rien à changer : même morceau, déjà lancé (ou en attente du premier geste, sans contexte audio).
    if (voulue === mus.jouee && !!mus.minuterie === !!(voulue && ac)) return;
    mus.jouee = voulue;
    mus.pas = 0; mus.t = 0;
    clearInterval(mus.minuterie); mus.minuterie = 0;
    if (voulue && ac) mus.minuterie = setInterval(planifier, 60);
  }
  function musique(nom) { mus.voulue = nom || null; suivreMusique(); }

  function regler(r) {
    if (r.son !== undefined) reglage.son = !!r.son;
    if (r.musique !== undefined) reglage.musique = !!r.musique;
    try {
      if (busSon) busSon.gain.value = reglage.son ? 0.9 : 0;
      if (busMus) busMus.gain.value = reglage.musique ? 0.26 : 0;
    } catch (e) { /* rien */ }
    suivreMusique();
  }

  // La page se cache : silence (et la musique reprend au retour).
  document.addEventListener('visibilitychange', function () {
    try { if (!ac) return; if (document.hidden) ac.suspend(); else ac.resume(); } catch (e) { /* rien */ }
  });

  RR.son = { demarrer: demarrer, jouer: jouer, musique: musique, regler: regler };
})();
