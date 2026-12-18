/*
 * Casse en Douce : sons et musique (Web Audio, aucun fichier) -> window.CED_SON
 *
 *   CED_SON.demarrer()                 à la première action du joueur (aucun son avant)
 *   CED_SON.regler({ son, musique })   coupe ou remet les sons, la musique
 *   CED_SON.jouer(nom, o)              o : { vol (0 à 1), pan (−1 à 1), ton (multiplicateur de hauteur) }
 *   CED_SON.ambiance({ dehors, tension (0 calme, 1 soupçon, 2 alarme), actif })
 *   CED_SON.silence()                  arrête musique et ambiance (menus, pause)
 */
(function () {
  'use strict';
  var ctx = null, maitre = null, busSon = null, busMus = null, bruitBuf = null;
  var reglages = { son: true, musique: true };
  var amb = { dehors: true, tension: 0, actif: false }, horloge = 0, pasSeq = 0, tSuiv = 0, tGrillon = 0, tSirene = 0;

  function demarrer() {
    if (ctx) { if (ctx.state === 'suspended') { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      maitre = ctx.createGain(); maitre.gain.value = 0.9; maitre.connect(ctx.destination);
      busSon = ctx.createGain(); busSon.connect(maitre);
      busMus = ctx.createGain(); busMus.connect(maitre);
      var n = ctx.sampleRate, d;
      bruitBuf = ctx.createBuffer(1, n, n); d = bruitBuf.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      regler(reglages);
      horloge = setInterval(sequenceur, 90);
    } catch (e) { ctx = null; }
  }
  function regler(r) {
    if (r.son !== undefined) reglages.son = !!r.son;
    if (r.musique !== undefined) reglages.musique = !!r.musique;
    if (!ctx) return;
    busSon.gain.value = reglages.son ? 1 : 0;
    busMus.gain.value = reglages.musique && reglages.son ? 0.55 : 0;
  }
  function sortie(vol, pan, bus) {
    var g = ctx.createGain();
    g.gain.value = vol;
    if (pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(bus || busSon); }
    else g.connect(bus || busSon);
    return g;
  }
  // note : oscillateur avec enveloppe
  function note(type, f0, f1, t0, duree, vol, dest, attaque) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + duree);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (attaque || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    o.connect(g); g.connect(dest);
    o.start(t0); o.stop(t0 + duree + 0.03);
  }
  // souffle : bruit filtré avec enveloppe
  function souffle(t0, duree, vol, type, f0, f1, q, dest) {
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = bruitBuf; s.loop = true;
    f.type = type; f.frequency.setValueAtTime(f0, t0); f.Q.value = q || 0.8;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + duree);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + duree + 0.03);
  }

  var SONS = {
    clic: function (t, d) { note('triangle', 660, 880, t, 0.06, 0.25, d); },
    pas: function (t, d, o) { souffle(t, 0.07, 0.3, 'lowpass', 500 * (o.ton || 1), 180, 1, d); note('sine', 90, 60, t, 0.05, 0.25, d); },
    pasDoux: function (t, d, o) { souffle(t, 0.06, 0.12, 'lowpass', 320 * (o.ton || 1), 140, 1, d); },
    porte: function (t, d) { note('sawtooth', 140, 90, t, 0.22, 0.08, d, 0.05); souffle(t + 0.02, 0.2, 0.12, 'bandpass', 900, 500, 3, d); note('sine', 70, 50, t + 0.24, 0.08, 0.3, d); },
    refus: function (t, d) { note('square', 150, 140, t, 0.05, 0.14, d); note('square', 120, 110, t + 0.1, 0.07, 0.14, d); },
    crochet: function (t, d) { for (var i = 0; i < 3; i++) note('square', 1800 + i * 400, 1200, t + i * 0.07, 0.03, 0.07, d); },
    fouille: function (t, d) { souffle(t, 0.16, 0.16, 'bandpass', 1800, 900, 1.2, d); souffle(t + 0.14, 0.12, 0.12, 'bandpass', 1300, 2200, 1.2, d); },
    prendre: function (t, d, o) { var f = 520 * (o.ton || 1); note('triangle', f, f * 1.5, t, 0.09, 0.3, d); note('sine', f * 2, f * 3, t + 0.05, 0.12, 0.2, d); },
    gros: function (t, d) { note('sine', 110, 55, t, 0.18, 0.5, d); souffle(t, 0.12, 0.2, 'lowpass', 400, 120, 1, d); },
    chute: function (t, d) { note('sine', 150, 40, t, 0.3, 0.7, d); souffle(t, 0.25, 0.5, 'lowpass', 900, 150, 0.8, d); note('square', 80, 50, t + 0.05, 0.2, 0.2, d); },
    depot: function (t, d) { note('sine', 1320, 1320, t, 0.3, 0.3, d); note('sine', 1760, 1760, t + 0.09, 0.4, 0.3, d); souffle(t, 0.05, 0.2, 'highpass', 5000, 0, 1, d); },
    soupcon: function (t, d) { note('triangle', 392, 392, t, 0.16, 0.3, d); note('triangle', 523, 554, t + 0.17, 0.3, 0.3, d); },
    repere: function (t, d) { note('sawtooth', 220, 233, t, 0.5, 0.3, d, 0.02); note('sawtooth', 311, 330, t, 0.5, 0.26, d, 0.02); note('square', 880, 440, t, 0.25, 0.14, d); },
    attrape: function (t, d) { [392, 330, 262, 196].forEach(function (f, i) { note('square', f, f * 0.97, t + i * 0.14, 0.16, 0.2, d); }); },
    libere: function (t, d) { [262, 330, 392, 523].forEach(function (f, i) { note('triangle', f, f, t + i * 0.08, 0.14, 0.26, d); }); },
    aboi: function (t, d) { for (var i = 0; i < 2; i++) { note('sawtooth', 420, 250, t + i * 0.2, 0.11, 0.4, d, 0.01); souffle(t + i * 0.2, 0.1, 0.3, 'bandpass', 900, 500, 2, d); } },
    vitre: function (t, d) { souffle(t, 0.5, 0.7, 'highpass', 2500, 6000, 0.7, d); for (var i = 0; i < 7; i++) note('sine', 2000 + Math.random() * 4000, 1500, t + 0.05 + i * 0.05, 0.1, 0.12, d); },
    coupe: function (t, d) { note('sine', 3200, 3600, t, 0.25, 0.05, d, 0.05); souffle(t, 0.25, 0.04, 'highpass', 6000, 0, 2, d); },
    perce: function (t, d) { note('sawtooth', 90, 110, t, 0.3, 0.1, d, 0.05); souffle(t, 0.3, 0.07, 'bandpass', 2400, 2000, 4, d); },
    ouvert: function (t, d) { note('sine', 180, 90, t, 0.14, 0.45, d); note('square', 900, 700, t, 0.04, 0.1, d); },
    laser: function (t, d) { note('sawtooth', 1800, 200, t, 0.3, 0.3, d); note('square', 2400, 2400, t, 0.3, 0.1, d); },
    camera: function (t, d) { note('square', 1500, 1500, t, 0.07, 0.2, d); note('square', 1500, 1500, t + 0.12, 0.07, 0.2, d); note('square', 2000, 2000, t + 0.24, 0.12, 0.2, d); },
    bip: function (t, d) { note('square', 1200, 1200, t, 0.08, 0.16, d); },
    courant: function (t, d) { note('sawtooth', 400, 40, t, 0.6, 0.3, d, 0.02); souffle(t, 0.4, 0.2, 'lowpass', 2000, 100, 1, d); },
    rallume: function (t, d) { note('sawtooth', 60, 300, t, 0.3, 0.2, d, 0.05); note('sine', 1000, 1000, t + 0.28, 0.1, 0.15, d); },
    gadget: function (t, d) { note('sine', 500, 1500, t, 0.18, 0.25, d); note('sine', 1500, 700, t + 0.16, 0.2, 0.16, d); },
    leurre: function (t, d) { for (var i = 0; i < 4; i++) note('square', 880, 660, t + i * 0.16, 0.09, 0.3, d); },
    marque: function (t, d) { note('sine', 1320, 1320, t, 0.12, 0.25, d); note('sine', 1760, 1760, t + 0.1, 0.2, 0.2, d); },
    lumiere: function (t, d) { note('square', 2000, 800, t, 0.03, 0.15, d); },
    cache: function (t, d) { souffle(t, 0.2, 0.2, 'lowpass', 900, 300, 1, d); },
    cri: function (t, d) { note('sawtooth', 500, 1100, t, 0.5, 0.3, d, 0.05); note('sawtooth', 520, 1150, t + 0.02, 0.5, 0.2, d, 0.05); },
    reveil: function (t, d) { note('triangle', 300, 420, t, 0.25, 0.18, d, 0.05); },
    alarme: function (t, d) { note('square', 880, 880, t, 0.25, 0.3, d); note('square', 660, 660, t + 0.25, 0.25, 0.3, d); },
    etoile: function (t, d, o) { var f = 880 * (o.ton || 1); note('sine', f, f, t, 0.5, 0.3, d); note('sine', f * 1.5, f * 1.5, t + 0.06, 0.5, 0.2, d); note('sine', f * 2, f * 2, t + 0.12, 0.6, 0.14, d); },
    reussi: function (t, d) { [392, 523, 659, 784, 1047].forEach(function (f, i) { note('triangle', f, f, t + i * 0.11, 0.3, 0.3, d); note('sine', f * 2, f * 2, t + i * 0.11, 0.25, 0.12, d); }); },
    rate: function (t, d) { [392, 370, 349, 262].forEach(function (f, i) { note('sawtooth', f, f * 0.96, t + i * 0.22, 0.26, 0.16, d, 0.03); }); },
    achat: function (t, d) { [523, 659, 784, 1047, 1319].forEach(function (f, i) { note('square', f, f, t + i * 0.07, 0.12, 0.14, d); }); },
    cle: function (t, d) { note('sine', 1568, 1568, t, 0.2, 0.25, d); note('sine', 2093, 2093, t + 0.12, 0.35, 0.25, d); },
    compte: function (t, d) { note('square', 440, 440, t, 0.06, 0.12, d); },
  };

  function jouer(nom, o) {
    if (!ctx || !reglages.son || !SONS[nom]) return;
    o = o || {};
    try { SONS[nom](ctx.currentTime + 0.005, sortie(o.vol === undefined ? 1 : o.vol, o.pan || 0), o); } catch (e) { /* un son manqué ne casse rien */ }
  }

  // Musique : basse pincée, charleston discret ; plus dense au soupçon, pressée à l'alarme. Ambiance : grillons dehors, sirène à l'alarme.
  var BASSE = [0, -1, 3, -1, 0, -1, 7, 5, 0, -1, 3, -1, 8, 7, 5, 3];
  var MELODIE = [12, -1, -1, 15, -1, 12, -1, -1, 10, -1, -1, 12, -1, 7, -1, -1];
  function freq(demi) { return 110 * Math.pow(2, demi / 12); }
  function sequenceur() {
    if (!ctx || ctx.state !== 'running') return;
    var t = ctx.currentTime;
    if (!amb.actif) { tSuiv = t + 0.1; return; }
    var pas16 = amb.tension === 2 ? 0.115 : amb.tension === 1 ? 0.15 : 0.17;
    if (tSuiv < t) tSuiv = t + 0.05;
    while (tSuiv < t + 0.25) {
      var i = pasSeq % 16, d = sortie(1, 0, busMus);
      if (BASSE[i] >= 0) { note('triangle', freq(BASSE[i] - 12), freq(BASSE[i] - 12) * 0.98, tSuiv, 0.22, 0.34, d); note('sine', freq(BASSE[i]), freq(BASSE[i]), tSuiv, 0.1, 0.1, d); }
      if (i % 4 === 2) souffle(tSuiv, 0.03, 0.05, 'highpass', 7000, 0, 1, d);
      if (amb.tension >= 1 && i % 2 === 0) souffle(tSuiv, 0.02, 0.04, 'highpass', 9000, 0, 1, d);
      if (amb.tension >= 1 && MELODIE[i] >= 0) note('square', freq(MELODIE[i]), freq(MELODIE[i]), tSuiv, 0.14, 0.035, d);
      if (amb.tension === 2) { if (i % 4 === 0) { note('sine', 120, 45, tSuiv, 0.14, 0.5, d); } if (i % 8 === 4) souffle(tSuiv, 0.1, 0.22, 'bandpass', 1800, 900, 1, d); }
      tSuiv += pas16; pasSeq++;
    }
    if (amb.dehors && amb.tension < 2 && t > tGrillon) {
      tGrillon = t + 1.2 + Math.random() * 2.5;
      var g = sortie(0.05, Math.random() * 1.6 - 0.8);
      for (var k = 0; k < 4; k++) note('sine', 4300, 4300, t + k * 0.07, 0.04, 0.5, g, 0.01);
    }
    if (amb.tension === 2 && t > tSirene) {
      tSirene = t + 1.0;
      var gs = sortie(0.1, 0);
      note('sawtooth', 620, 880, t, 0.5, 0.5, gs, 0.05); note('sawtooth', 880, 620, t + 0.5, 0.5, 0.5, gs, 0.05);
    }
  }
  function ambiance(a) { amb.dehors = !!a.dehors; amb.tension = a.tension || 0; amb.actif = a.actif !== false; }
  function silence() { amb.actif = false; }

  window.CED_SON = { demarrer: demarrer, regler: regler, jouer: jouer, ambiance: ambiance, silence: silence, pret: function () { return !!ctx; } };
})();
