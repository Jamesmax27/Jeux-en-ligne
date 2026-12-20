/*
 * 40-son : sons et musique fabriqués par Web Audio (aucun fichier). Le jeu choisit son ambiance dans
 * F.regles.musique ({ gamme, tempo, timbre }) ; les bruitages sont communs aux jeux. Un jeu peut en ajouter
 * ou en remplacer dans F.regles.sons : { nom: function (o, outils) } (outils.note, outils.bruit : ceux d'ici).
 * Le son ne démarre qu'après un geste du joueur (règle des navigateurs).
 */
(function () {
  'use strict';
  var F = window.FETE;
  var ctx = null, maitre = null, busSon = null, busMus = null, reglage = { son: true, musique: true };
  var musiqueVoulue = null, musiqueEnCours = null, minuterie = 0, pas = 0, prochain = 0;

  function demarrer() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    maitre = ctx.createGain(); maitre.gain.value = 0.8; maitre.connect(ctx.destination);
    busSon = ctx.createGain(); busSon.connect(maitre);
    busMus = ctx.createGain(); busMus.gain.value = 0.32; busMus.connect(maitre);
    regler(reglage);
    if (musiqueVoulue) lancerMusique(musiqueVoulue);
  }
  function regler(r) {
    reglage = { son: r.son !== false, musique: r.musique !== false };
    if (!ctx) return;
    busSon.gain.setTargetAtTime(reglage.son ? 1 : 0, ctx.currentTime, 0.02);
    busMus.gain.setTargetAtTime(reglage.musique ? 0.32 : 0, ctx.currentTime, 0.05);
  }

  // Une note : forme d'onde, fréquence de départ et d'arrivée, durée, volume, retard.
  function note(type, f0, f1, duree, vol, retard, bus) {
    if (!ctx) return;
    var t = ctx.currentTime + (retard || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + duree);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, duree / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    o.connect(g); g.connect(bus || busSon);
    o.start(t); o.stop(t + duree + 0.05);
  }
  var bruitTampon = null;
  function bruit(duree, vol, filtre, f0, f1, retard) {
    if (!ctx) return;
    if (!bruitTampon) {
      bruitTampon = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = bruitTampon.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var t = ctx.currentTime + (retard || 0);
    var s = ctx.createBufferSource(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
    s.buffer = bruitTampon; fl.type = filtre || 'bandpass';
    fl.frequency.setValueAtTime(f0 || 1200, t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + duree);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + duree);
    s.connect(fl); fl.connect(g); g.connect(busSon);
    s.start(t); s.stop(t + duree + 0.05);
  }

  var SONS = {
    clic: function () { note('triangle', 660, 880, 0.07, 0.18); },
    compte: function () { note('square', 520, 520, 0.12, 0.12); },
    go: function () { note('square', 780, 780, 0.1, 0.14); note('square', 1040, 1040, 0.22, 0.14, 0.1); },
    pop: function (o) { var h = 1 + ((o && o.h) || 0) * 0.08; note('sine', 700 * h, 1100 * h, 0.07, 0.1); },
    boucle: function (o) {
      var n = Math.min(8, 3 + Math.floor(((o && o.n) || 4) / 6));
      for (var i = 0; i < n; i++) note('triangle', 523 * Math.pow(1.122, i), 0, 0.16, 0.16, i * 0.05);
      bruit(0.4, 0.05, 'highpass', 4000, 8000, 0.05);
    },
    bonus: function () { note('sine', 660, 990, 0.12, 0.16); note('sine', 990, 1480, 0.18, 0.14, 0.08); note('triangle', 1480, 1980, 0.2, 0.08, 0.16); },
    apparu: function () { note('sine', 1320, 1760, 0.1, 0.06); note('sine', 1760, 1760, 0.12, 0.05, 0.08); },
    bloque: function () { note('square', 180, 120, 0.09, 0.07); },
    pelle: function () { bruit(0.12, 0.12, 'lowpass', 900, 300); note('triangle', 300, 200, 0.08, 0.08); },
    arrose: function () { bruit(0.5, 0.12, 'bandpass', 2500, 900); note('sine', 880, 1320, 0.25, 0.06, 0.1); },
    turbo: function () { note('sawtooth', 300, 900, 0.3, 0.07); },
    rebond: function (o) { var h = (o && o.h) || 1; note('triangle', 420 * h, 640 * h, 0.08, 0.16); bruit(0.05, 0.06, 'highpass', 3000); },
    fort: function () { note('square', 300, 900, 0.12, 0.12); bruit(0.15, 0.1, 'bandpass', 2000, 4000); },
    but: function () { note('sawtooth', 600, 200, 0.35, 0.1); bruit(0.3, 0.12, 'lowpass', 1800, 300); },
    marque: function () { note('triangle', 784, 784, 0.1, 0.14); note('triangle', 1047, 1047, 0.18, 0.14, 0.09); },
    dore: function () { for (var i = 0; i < 5; i++) note('sine', 988 * Math.pow(1.19, i), 0, 0.14, 0.1, i * 0.06); },
    saut: function () { note('sine', 320, 760, 0.16, 0.14); },
    pousse: function () { bruit(0.12, 0.12, 'lowpass', 700, 250); note('triangle', 220, 160, 0.1, 0.1); },
    craque: function () { bruit(0.18, 0.1, 'highpass', 2500, 5000); note('square', 1400, 900, 0.05, 0.03); },
    // Foule qui acclame : souffle qui monte et quelques cris (o.f : force).
    foule: function (o) {
      var f = (o && o.f) || 1;
      bruit(0.8 * f, 0.055 * f, 'bandpass', 650, 1500); bruit(0.55 * f, 0.04 * f, 'bandpass', 1700, 2600, 0.07);
      for (var i = 0; i < 4; i++) note('sine', 560 + i * 140, 860 + i * 170, 0.15, 0.03 * f, 0.03 + i * 0.07);
    },
    plouf: function () { bruit(0.6, 0.18, 'lowpass', 1600, 200); note('sine', 500, 150, 0.35, 0.12); },
    gel: function () { note('sine', 1760, 2640, 0.2, 0.05); note('sine', 2640, 2640, 0.2, 0.04, 0.08); },
    elimine: function () { note('triangle', 520, 260, 0.4, 0.12); },
    manche: function () { [523, 659, 784].forEach(function (f, i) { note('triangle', f, 0, 0.18, 0.14, i * 0.09); }); },
    victoire: function () { [523, 659, 784, 1047, 1319].forEach(function (f, i) { note('triangle', f, 0, 0.26, 0.16, i * 0.12); note('sine', f * 2, 0, 0.2, 0.05, i * 0.12); }); },
    defaite: function () { [392, 349, 311, 262].forEach(function (f, i) { note('triangle', f, 0, 0.3, 0.13, i * 0.16); }); },
    egal: function () { [523, 523, 659].forEach(function (f, i) { note('triangle', f, 0, 0.22, 0.13, i * 0.14); }); },
    etoile: function (o) { var n = (o && o.n) || 1; for (var i = 0; i < n; i++) { note('sine', 1175 + i * 300, 1760 + i * 300, 0.25, 0.14, i * 0.35); } },
  };

  var OUTILS = { note: note, bruit: bruit };

  // --- Musique : petite boucle joyeuse sur une gamme pentatonique ----------------------------------
  // nuit : mineure, sixte bémol (jeux sombres de 10 ans et plus).
  var GAMMES = { majeure: [0, 2, 4, 7, 9, 12, 14, 16], douce: [0, 3, 5, 7, 10, 12, 15, 17], nuit: [0, 2, 3, 7, 8, 12, 14, 15] };
  function lancerMusique(nom) {
    musiqueEnCours = nom;
    clearInterval(minuterie); minuterie = 0;
    if (!ctx || !nom) return;
    var r = (F.regles && F.regles.musique) || {};
    var m = (r[nom]) || r.jeu || { gamme: 'majeure', tempo: 112, base: 261.6, timbre: 'triangle' };
    var gamme = GAMMES[m.gamme] || GAMMES.majeure, croche = 60 / (m.tempo || 112) / 2;
    prochain = ctx.currentTime + 0.1; pas = 0;
    // Mélodie tirée d'une graine fixe (la même à chaque fois), basse sur les temps forts.
    var graine = 7 + nom.length * 13, mel = [];
    for (var i = 0; i < 32; i++) { graine = (graine * 1103515245 + 12345) & 0x7fffffff; mel.push(graine % 9 < 2 ? -1 : gamme[graine % gamme.length]); }
    var basses = [0, 0, -5, -3];
    minuterie = setInterval(function () {
      if (!ctx) return;
      while (prochain < ctx.currentTime + 0.25) {
        var p = pas % 32, mesure = Math.floor(pas / 8) % 4;
        var f = m.base || 261.6;
        if (mel[p] >= 0 && (p % 2 === 0 || mel[p] !== mel[p - 1])) note(m.timbre || 'triangle', f * Math.pow(2, mel[p] / 12), 0, croche * 0.9, 0.07, prochain - ctx.currentTime, busMus);
        if (p % 4 === 0) note('sine', f / 2 * Math.pow(2, basses[mesure] / 12), 0, croche * 2.6, 0.12, prochain - ctx.currentTime, busMus);
        if (p % 2 === 1 && m.legere !== false) note('sine', 3200, 3000, 0.03, 0.012, prochain - ctx.currentTime, busMus);
        prochain += croche; pas++;
      }
    }, 90);
  }

  F.son = {
    demarrer: demarrer,
    regler: regler,
    jouer: function (nom, o) {
      if (!ctx || !reglage.son) return;
      var propres = F.regles && F.regles.sons, s = (propres && propres[nom]) || SONS[nom];
      if (s) s(o, OUTILS);
    },
    musique: function (nom) {
      musiqueVoulue = nom;
      if (nom === musiqueEnCours) return;
      lancerMusique(nom);
    },
  };
  // On coupe la musique quand la page est cachée (onglet changé, téléphone en veille).
  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else ctx.resume();
  });
})();
