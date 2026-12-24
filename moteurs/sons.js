/*
 * JEL_SON : bruitages, boucles et musiques fabriqués par le navigateur, sans aucun fichier.
 * Mode d'emploi : docs/boucle/moteurs.md. Ce bloc est posé et tenu à jour par scripts/moteurs-jeu.mjs :
 * ne pas le modifier dans un jeu.
 */
(function () {
  'use strict';
  var J = window.JEL_SON = {}, PI = Math.PI;
  var ctx = null, sortie, busSon, busMus, filtreMus, echo, salle, tampons = {}, voixActives = 0;
  var reglage = { son: true, musique: true, volume: 1 };
  var pistes = {}, cuits = {}, enCours = null, minuterie = 0, boucles = [], derniers = {}, decale = 0;

  // --- Mise en route --------------------------------------------------------------------------------
  function tampon(nom, duree, fn) {
    if (tampons[nom]) return tampons[nom];
    var sr = ctx.sampleRate, n = Math.floor(sr * duree), b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0);
    fn(d, sr, n);
    return (tampons[nom] = b);
  }
  function preparer(c) {
    ctx = c; tampons = {}; cuits = {}; pistes = {}; voixActives = 0;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
    sortie = ctx.createGain(); sortie.connect(comp); comp.connect(ctx.destination);
    busSon = ctx.createGain(); busSon.connect(sortie);
    filtreMus = ctx.createBiquadFilter(); filtreMus.type = 'lowpass'; filtreMus.frequency.value = Math.min(18000, ctx.sampleRate / 2);
    busMus = ctx.createGain(); busMus.connect(filtreMus); filtreMus.connect(sortie);
    // Salle : réverbération courte, calculée une fois.
    salle = ctx.createConvolver();
    var sr = ctx.sampleRate, n = Math.floor(sr * 1.5), ir = ctx.createBuffer(2, n, sr);
    for (var k = 0; k < 2; k++) { var d = ir.getChannelData(k), lp = 0; for (var i = 0; i < n; i++) { var q = i / n; lp += ((Math.random() * 2 - 1) - lp) * (0.75 - q * 0.6); d[i] = lp * Math.pow(1 - q, 3.2); } }
    salle.buffer = ir;
    var gs = ctx.createGain(); gs.gain.value = 0.5; salle.connect(gs); gs.connect(sortie);
    echo = ctx.createDelay(1); echo.delayTime.value = 0.27;
    var retour = ctx.createGain(), fe = ctx.createBiquadFilter(), ge = ctx.createGain();
    retour.gain.value = 0.34; fe.type = 'lowpass'; fe.frequency.value = 2600; ge.gain.value = 0.4;
    echo.connect(fe); fe.connect(retour); retour.connect(echo); fe.connect(ge); ge.connect(filtreMus);
    // Pistes de la musique : volume, place à gauche ou à droite, part de salle et d'écho. Une note n'y ajoute que deux nœuds.
    [['nappe', 0, 0.15, 0], ['arpG', -0.35, 0, 0.12], ['arpD', 0.35, 0, 0.12], ['basse', 0, 0, 0], ['air', 0, 0.22, 0.15], ['air2', 0.25, 0.3, 0], ['bat', 0, 0.04, 0]].forEach(function (p) {
      var g = pistes[p[0]] = ctx.createGain(), f = g, s, e; if (p[1] && ctx.createStereoPanner) { f = ctx.createStereoPanner(); f.pan.value = p[1]; g.connect(f); }
      f.connect(busMus); if (p[2]) { s = ctx.createGain(); s.gain.value = p[2]; g.connect(s); s.connect(salle); } if (p[3]) { e = g.echo = ctx.createGain(); e.gain.value = p[3]; g.connect(e); e.connect(echo); }
    });
    appliquer(true);
  }
  function appliquer(sec) {
    if (!ctx) return;
    var t = ctx.currentTime, q = sec ? 0.001 : 0.04;
    busSon.gain.setTargetAtTime(reglage.son ? 0.9 : 0, t, q);
    busMus.gain.setTargetAtTime(reglage.musique ? 0.5 : 0, t, q);
    sortie.gain.setTargetAtTime(reglage.volume, t, q);
  }
  // Les navigateurs n'autorisent le son qu'après un geste : on écoute le premier, le jeu n'a rien à faire.
  function demarrer() {
    if (window.JEL_ESSAI) return;
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { preparer(new AC()); } catch (e) { ctx = null; return; }
    if (enCours) lancer();
    boucles.forEach(function (b) { b.naitre(); });
  }
  J.demarrer = demarrer;
  ['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(function (e) { window.addEventListener(e, demarrer, { capture: true, passive: true }); });
  document.addEventListener('visibilitychange', function () { if (ctx && ctx.suspend) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });
  J.regler = function (o) { for (var k in o) if (k in reglage) reglage[k] = k === 'volume' ? Math.max(0, Math.min(1.4, +o[k] || 0)) : !!o[k]; appliquer(); return J; };
  J.reglage = function () { return { son: reglage.son, musique: reglage.musique, volume: reglage.volume }; };
  J.couper = function (oui) { return J.regler({ son: !oui, musique: !oui }); };
  // Musique étouffée, pour un écran de pause ou un moment sous l'eau.
  J.feutrer = function (oui) { if (ctx) filtreMus.frequency.setTargetAtTime(oui ? 480 : 18000, ctx.currentTime, 0.12); return J; };
  // La musique baisse un instant pour laisser passer un son important.
  function effacer(force, duree) { if (!ctx || !reglage.musique) return; var t = ctx.currentTime, g = busMus.gain; g.setTargetAtTime(0.5 * (1 - force), t, 0.02); g.setTargetAtTime(0.5, t + duree, 0.25); }

  // --- Briques : note, bruit, échantillon calculé -----------------------------------------------------
  function gainPour(o, t, d) {
    var g = ctx.createGain(), a = Math.min(o.a === undefined ? 0.006 : o.a, d * 0.8), v = Math.max(0.0002, o.v === undefined ? 0.2 : o.v), tenue = o.tenue || 0;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (tenue) g.gain.setValueAtTime(v, t + a + (d - a) * tenue);
    g.gain.exponentialRampToValueAtTime(v * 0.02, t + d); g.gain.linearRampToValueAtTime(0, t + d + 0.02);
    var fin = g;
    if (o.coupe) { var f = ctx.createBiquadFilter(); f.type = o.filtre || 'lowpass'; f.Q.value = o.q || 0.8; f.frequency.setValueAtTime(o.coupe, t); if (o.coupe2) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.coupe2), t + d * (o.vite || 1)); g.connect(f); fin = f; }
    if (o.pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); fin.connect(p); fin = p; }
    fin.connect(o.bus || busSon);
    if (o.salle) { var s = ctx.createGain(); s.gain.value = o.salle; fin.connect(s); s.connect(salle); }
    if (o.echo) { var e = ctx.createGain(); e.gain.value = o.echo; fin.connect(e); e.connect(echo); }
    return g;
  }
  function suivre(src, t, d) { voixActives++; src.onended = function () { voixActives--; }; src.start(t); src.stop(t + d + 0.03); }
  function quand(o) { return o.abs === undefined ? ctx.currentTime + decale + (o.t || 0) : o.abs; }
  function apres(t, nom, o) { var g = decale; decale += t; S[nom](o); decale = g; }
  // note({ f, f2, d, v, type, a, t: retard, coupe, coupe2, vib, pan, salle, echo })
  function note(o) {
    if (!ctx || voixActives > 90) return;
    var t = quand(o), d = o.d || 0.2, s = ctx.createOscillator();
    s.type = o.type || 'triangle'; s.frequency.setValueAtTime(o.f, t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(16, o.f2), t + d * (o.vite || 1));
    if (o.desaccord) s.detune.value = o.desaccord;
    if (o.vib) { var l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vibF || 6; lg.gain.value = o.f * o.vib; l.connect(lg); lg.connect(s.frequency); l.start(t); l.stop(t + d); }
    s.connect(gainPour(o, t, d)); suivre(s, t, d);
  }
  // bruit({ d, v, filtre: 'lowpass|highpass|bandpass', coupe, coupe2, q })
  function bruit(o) {
    if (!ctx || voixActives > 90) return;
    var t = quand(o), d = o.d || 0.2, s = ctx.createBufferSource();
    s.buffer = tampon('souffle', 1.5, function (b, sr, n) { for (var i = 0; i < n; i++) b[i] = Math.random() * 2 - 1; });
    s.loop = true; s.playbackRate.value = o.grain || 1;
    if (!o.coupe) { o.coupe = 1500; o.filtre = o.filtre || 'bandpass'; }
    s.connect(gainPour(o, t, d)); s.start(t, Math.random() * 1.2); voixActives++; s.onended = function () { voixActives--; }; s.stop(t + d + 0.03);
  }
  function joue(b, o, base) {
    if (!ctx || voixActives > 90) return;
    var t = quand(o), r = base ? o.f / base : (o.h || 1), d = Math.min(o.d || 9, b.duration / r), s = ctx.createBufferSource();
    s.buffer = b; s.playbackRate.value = r; s.connect(gainPour(o, t, d)); suivre(s, t, d);
  }
  // Instruments : cordes pincées, marimba, cloche (échantillons calculés une seule fois), puis voix d'oscillateurs.
  var CORDES = {
    pince: function () { return tampon('pince', 1.6, function (b, sr, n) { var p = Math.round(sr / 220), l = [], i, x, q = 0; for (i = 0; i < p; i++) { q += ((Math.random() * 2 - 1) - q) * 0.62; l.push(q); } for (i = 0; i < n; i++) { x = l[i % p]; b[i] = x * 1.5; l[i % p] = (x + l[(i + 1) % p]) * 0.4985; } }); },
    marimba: function () { return tampon('marimba', 0.9, function (b, sr, n) { for (var i = 0; i < n; i++) { var t = i / sr, w = 2 * PI * 440 * t; b[i] = (Math.sin(w) * Math.exp(-t * 7) + Math.sin(w * 3.93) * 0.28 * Math.exp(-t * 26) + Math.sin(w * 9.2) * 0.1 * Math.exp(-t * 60)) * 0.8 * Math.min(1, i / 60); } }); },
    cloche: function () { return tampon('cloche', 2, function (b, sr, n) { for (var i = 0; i < n; i++) { var t = i / sr, w = 2 * PI * 880 * t; b[i] = Math.sin(w + Math.sin(w * 3.5) * 1.1 * Math.exp(-t * 5)) * Math.exp(-t * 3.1) * 0.62 * Math.min(1, i / 40); } }); },
  };
  var INSTR = {
    pince: function (o) { joue(CORDES.pince(), o, 220); },
    marimba: function (o) { joue(CORDES.marimba(), o, 440); },
    cloche: function (o) { joue(CORDES.cloche(), o, 880); },
    basse: function (o) { note(m(o, { type: 'triangle', a: 0.01, v: o.v * 0.9, tenue: 0.45 })); note(m(o, { type: 'sawtooth', a: 0.01, v: o.v * 0.5, coupe: 1500, coupe2: 380, tenue: 0.25 })); },
    plomb: function (o) { note(m(o, { type: 'square', a: 0.012, v: o.v * 0.42, coupe: 2600, coupe2: 1500, vib: 0.005, tenue: 0.55 })); note(m(o, { type: 'triangle', a: 0.012, v: o.v * 0.6, tenue: 0.55, desaccord: 5 })); },
    flute: function (o) { note(m(o, { type: 'sine', a: 0.05, v: o.v * 0.95, vib: 0.008, vibF: 5, tenue: 0.6 })); note(m(o, { type: 'sine', f: o.f * 2, a: 0.06, v: o.v * 0.18, tenue: 0.5 })); },
    cuivre: function (o) { note(m(o, { type: 'sawtooth', a: 0.03, v: o.v * 0.5, coupe: 700, coupe2: 2400, vite: 0.25, tenue: 0.6 })); note(m(o, { type: 'sawtooth', a: 0.035, v: o.v * 0.4, coupe: 700, coupe2: 2000, desaccord: 9, tenue: 0.6 })); },
    orgue: function (o) { [1, 2, 3, 4].forEach(function (k, i) { note(m(o, { type: 'sine', f: o.f * k, a: 0.02, v: o.v * [0.6, 0.35, 0.18, 0.12][i], tenue: 0.8 })); }); },
    nappe: function (o) { note(m(o, { type: 'sawtooth', a: Math.min(0.5, o.d * 0.3), v: o.v * 0.4, coupe: 900, desaccord: -7, tenue: 0.65 })); note(m(o, { type: 'sawtooth', a: Math.min(0.6, o.d * 0.35), v: o.v * 0.4, coupe: 700, desaccord: 7, tenue: 0.65 })); },
  };
  function m(a, b) { var r = {}, k; for (k in a) r[k] = a[k]; for (k in b) r[k] = b[k]; return r; }
  var BATTERIE = {
    grosse: function (o) { note(m(o, { type: 'sine', f: 150, f2: 44, d: 0.26, vite: 0.35, v: o.v, a: 0.002 })); bruit(m(o, { d: 0.02, v: o.v * 0.25, filtre: 'highpass', coupe: 2500 })); },
    caisse: function (o) { bruit(m(o, { d: 0.17, v: o.v * 0.5, filtre: 'highpass', coupe: 1500 })); note(m(o, { type: 'triangle', f: 210, f2: 150, d: 0.1, v: o.v * 0.5, a: 0.002 })); },
    clap: function (o) { for (var i = 0; i < 3; i++) bruit(m(o, { abs: o.abs + i * 0.011, d: i === 2 ? 0.16 : 0.02, v: o.v * 0.5, filtre: 'bandpass', coupe: 1700, q: 1.2 })); },
    charley: function (o) { bruit(m(o, { d: 0.045, v: o.v * 0.28, filtre: 'highpass', coupe: 7500 })); },
    ouvert: function (o) { bruit(m(o, { d: 0.22, v: o.v * 0.24, filtre: 'highpass', coupe: 6500 })); },
    oeuf: function (o) { bruit(m(o, { d: 0.07, a: 0.025, v: o.v * 0.24, filtre: 'bandpass', coupe: 5200, q: 0.9 })); },
    tom: function (o) { note(m(o, { type: 'sine', f: 180, f2: 85, d: 0.32, v: o.v * 0.8, a: 0.002 })); },
    bois: function (o) { note(m(o, { type: 'sine', f: 980, f2: 900, d: 0.06, v: o.v * 0.4, a: 0.001 })); },
    coeur: function (o) { note(m(o, { type: 'sine', f: 62, f2: 38, d: 0.24, v: o.v * 1.1, a: 0.008 })); note(m(o, { abs: o.abs + 0.2, type: 'sine', f: 54, f2: 34, d: 0.26, v: o.v * 0.8, a: 0.008 })); },
  };

  // --- Bruitages ------------------------------------------------------------------------------------
  // Chacun reçoit h (hauteur, 1 = normale) et v (volume, 1 = normal).
  function suite(liste, pas, inst, o, v, extra) { liste.forEach(function (n, i) { INSTR[inst](m({ f: 261.63 * Math.pow(2, n / 12) * o.h, d: 0.5, v: v * o.v, t: i * pas, salle: 0.25 }, extra || {})); }); }
  var S = J.SONS = {
    clic: function (o) { INSTR.marimba({ f: 880 * o.h, d: 0.12, v: 0.22 * o.v }); },
    valider: function (o) { INSTR.marimba({ f: 659 * o.h, d: 0.2, v: 0.26 * o.v }); INSTR.marimba({ f: 988 * o.h, d: 0.3, v: 0.28 * o.v, t: 0.07, salle: 0.2 }); },
    retour: function (o) { INSTR.marimba({ f: 659 * o.h, d: 0.2, v: 0.22 * o.v }); INSTR.marimba({ f: 440 * o.h, d: 0.25, v: 0.22 * o.v, t: 0.07 }); },
    pop: function (o) { note({ type: 'sine', f: 420 * o.h, f2: 980 * o.h, d: 0.08, v: 0.26 * o.v, a: 0.003 }); bruit({ d: 0.02, v: 0.08 * o.v, filtre: 'highpass', coupe: 3000 }); },
    piece: function (o) { INSTR.cloche({ f: 988 * o.h, d: 0.12, v: 0.2 * o.v }); INSTR.cloche({ f: 1319 * o.h, d: 0.5, v: 0.24 * o.v, t: 0.07, salle: 0.15 }); },
    gemme: function (o) { [0, 7, 12, 19].forEach(function (n, i) { INSTR.cloche({ f: 1047 * o.h * Math.pow(2, n / 12), d: 0.6, v: 0.13 * o.v, t: i * 0.045, salle: 0.35 }); }); },
    etoile: function (o) { [0, 4, 7, 12].forEach(function (n, i) { INSTR.cloche({ f: 784 * o.h * Math.pow(2, n / 12), d: 0.9, v: 0.2 * o.v, t: i * 0.06, salle: 0.4 }); }); bruit({ d: 0.5, v: 0.03 * o.v, filtre: 'highpass', coupe: 5000, coupe2: 11000 }); },
    // combo : monte d'un degré à chaque coup réussi d'affilée (n = 0, 1, 2…).
    combo: function (o) { var g = [0, 2, 4, 7, 9], n = Math.min(14, o.n || 0), d = g[n % 5] + 12 * Math.floor(n / 5); INSTR.marimba({ f: 523 * Math.pow(2, d / 12), d: 0.35, v: 0.3 * o.v, salle: 0.15 }); INSTR.cloche({ f: 1046 * Math.pow(2, d / 12), d: 0.4, v: (0.05 + n * 0.008) * o.v }); },
    bonus: function (o) { [0, 5, 9, 12, 17].forEach(function (n, i) { INSTR.marimba({ f: 587 * o.h * Math.pow(2, n / 12), d: 0.4, v: 0.24 * o.v, t: i * 0.05, salle: 0.3 }); }); },
    soin: function (o) { [0, 4, 7, 11, 14].forEach(function (n, i) { INSTR.flute({ f: 523 * o.h * Math.pow(2, n / 12), d: 0.5, v: 0.08 * o.v, t: i * 0.06, salle: 0.4 }); }); },
    niveau: function (o) { suite([0, 4, 7, 12, 16], 0.07, 'plomb', o, 0.2, { d: 0.35 }); },
    victoire: function (o) { effacer(0.75, 1.9); suite([0, 0, 0, 5, 9, 12], 0.12, 'cuivre', o, 0.26, { d: 0.5 }); [5, 9, 12, 17].forEach(function (n) { INSTR.cuivre({ f: 261.63 * Math.pow(2, n / 12) * o.h, d: 1.3, v: 0.15 * o.v, t: 0.86, salle: 0.4 }); }); [17, 21, 24, 29, 33, 36].forEach(function (n, i) { INSTR.cloche({ f: 261.63 * Math.pow(2, n / 12) * o.h, d: 1, v: 0.1 * o.v, t: 0.9 + i * 0.07, salle: 0.5 }); }); BATTERIE.grosse({ abs: ctx.currentTime + decale + 0.86, v: 0.5 * o.v }); BATTERIE.ouvert({ abs: ctx.currentTime + decale + 0.86, v: 0.8 * o.v, d: 0.6 }); },
    defaite: function (o) { effacer(0.75, 1.6); [7, 6, 5, 4].forEach(function (n, i) { INSTR.cuivre({ f: 196 * Math.pow(2, n / 12) * o.h, d: i === 3 ? 1.1 : 0.32, v: 0.24 * o.v, t: i * 0.3, vib: 0.02, salle: 0.3 }); }); },
    rate: function (o) { note({ type: 'triangle', f: 330 * o.h, f2: 190 * o.h, d: 0.26, v: 0.26 * o.v }); note({ type: 'square', f: 165 * o.h, f2: 95 * o.h, d: 0.26, v: 0.07 * o.v, coupe: 900 }); },
    erreur: function (o) { note({ type: 'square', f: 150 * o.h, d: 0.1, v: 0.12 * o.v, coupe: 1100 }); note({ type: 'square', f: 142 * o.h, d: 0.16, v: 0.12 * o.v, coupe: 1000, t: 0.12 }); },
    compte: function (o) { INSTR.marimba({ f: 523 * o.h, d: 0.3, v: 0.32 * o.v }); BATTERIE.bois({ abs: ctx.currentTime + decale, v: 0.4 * o.v }); },
    partez: function (o) { [0, 4, 7, 12].forEach(function (n) { INSTR.plomb({ f: 523 * o.h * Math.pow(2, n / 12), d: 0.5, v: 0.15 * o.v, salle: 0.3 }); }); BATTERIE.grosse({ abs: ctx.currentTime + decale, v: 0.5 * o.v }); },
    tic: function (o) { BATTERIE.bois({ abs: ctx.currentTime + decale, v: 0.5 * o.v }); },
    alerte: function (o) { for (var i = 0; i < 2; i++) { note({ type: 'square', f: 880 * o.h, d: 0.11, v: 0.13 * o.v, coupe: 2600, t: i * 0.26 }); note({ type: 'square', f: 660 * o.h, d: 0.11, v: 0.13 * o.v, coupe: 2600, t: i * 0.26 + 0.12 }); } },
    // Mouvements
    saut: function (o) { note({ type: 'sine', f: 260 * o.h, f2: 640 * o.h, d: 0.17, v: 0.28 * o.v, a: 0.004 }); note({ type: 'triangle', f: 520 * o.h, f2: 1280 * o.h, d: 0.13, v: 0.06 * o.v }); },
    doubleSaut: function (o) { S.saut({ h: o.h * 1.35, v: o.v }); bruit({ d: 0.18, v: 0.08 * o.v, filtre: 'bandpass', coupe: 1500, coupe2: 4200 }); },
    atterrit: function (o) { note({ type: 'sine', f: 150 * o.h, f2: 60, d: 0.13, v: 0.34 * o.v, a: 0.002 }); bruit({ d: 0.09, v: 0.12 * o.v, filtre: 'lowpass', coupe: 1200, coupe2: 300 }); },
    pas: function (o) { bruit({ d: 0.05, v: 0.1 * o.v, filtre: 'bandpass', coupe: (700 + Math.random() * 500) * o.h, q: 1.4 }); note({ type: 'sine', f: 120 * o.h, f2: 70, d: 0.05, v: 0.12 * o.v, a: 0.002 }); },
    glisse: function (o) { bruit({ d: 0.35, v: 0.3 * o.v, filtre: 'bandpass', coupe: 2600 * o.h, coupe2: 900 * o.h, q: 1.1, a: 0.03 }); },
    ressort: function (o) { note({ type: 'triangle', f: 190 * o.h, f2: 760 * o.h, d: 0.3, v: 0.26 * o.v, vib: 0.09, vibF: 26 }); },
    lance: function (o) { bruit({ d: 0.24, v: 0.5 * o.v, filtre: 'bandpass', coupe: 700 * o.h, coupe2: 2600 * o.h, q: 1.6, a: 0.05 }); },
    tire: function (o) { note({ type: 'triangle', f: 120 * o.h, f2: 210 * o.h, d: 0.22, v: 0.12 * o.v, coupe: 900 }); for (var i = 0; i < 4; i++) bruit({ d: 0.02, v: 0.05 * o.v, filtre: 'bandpass', coupe: 1900, q: 3, t: i * 0.05 }); },
    turbo: function (o) { note({ type: 'sawtooth', f: 130 * o.h, f2: 620 * o.h, d: 0.55, v: 0.14 * o.v, coupe: 600, coupe2: 3600 }); bruit({ d: 0.6, v: 0.16 * o.v, filtre: 'bandpass', coupe: 600, coupe2: 3400, q: 0.8, a: 0.08 }); },
    // Chocs et matières
    coup: function (o) { note({ type: 'sine', f: 190 * o.h, f2: 52, d: 0.16, v: 0.5 * o.v, a: 0.001 }); bruit({ d: 0.07, v: 0.24 * o.v, filtre: 'lowpass', coupe: 2600, coupe2: 500 }); },
    rebond: function (o) { note({ type: 'sine', f: 330 * o.h, f2: 520 * o.h, d: 0.1, v: 0.28 * o.v, a: 0.002 }); note({ type: 'triangle', f: 165 * o.h, d: 0.07, v: 0.16 * o.v, a: 0.002 }); },
    bois: function (o) { [410, 690, 1130].forEach(function (f, i) { note({ type: 'sine', f: f * o.h, d: 0.1 - i * 0.02, v: [0.26, 0.14, 0.08][i] * o.v, a: 0.001 }); }); bruit({ d: 0.03, v: 0.14 * o.v, filtre: 'bandpass', coupe: 1800 * o.h }); },
    pierre: function (o) { bruit({ d: 0.16, v: 0.3 * o.v, filtre: 'lowpass', coupe: 1500 * o.h, coupe2: 260 }); note({ type: 'triangle', f: 130 * o.h, f2: 70, d: 0.1, v: 0.22 * o.v, a: 0.001 }); for (var i = 0; i < 3; i++) bruit({ d: 0.04, v: 0.08 * o.v, filtre: 'bandpass', coupe: 1100 + Math.random() * 1500, q: 3, t: 0.06 + Math.random() * 0.16 }); },
    metal: function (o) { [523, 1387, 2213, 3301].forEach(function (f, i) { note({ type: 'sine', f: f * o.h, d: 0.5 - i * 0.09, v: [0.16, 0.1, 0.07, 0.04][i] * o.v, a: 0.001, salle: 0.2 }); }); bruit({ d: 0.03, v: 0.16 * o.v, filtre: 'highpass', coupe: 3500 }); },
    verre: function (o) { bruit({ d: 0.1, v: 0.22 * o.v, filtre: 'highpass', coupe: 4200 }); for (var i = 0; i < 9; i++) note({ type: 'sine', f: (2100 + Math.random() * 4200) * o.h, d: 0.09 + Math.random() * 0.2, v: 0.045 * o.v, a: 0.001, t: Math.random() * 0.22, pan: Math.random() * 1.2 - 0.6, salle: 0.2 }); },
    craque: function (o) { for (var i = 0; i < 6; i++) bruit({ d: 0.025, v: 0.2 * o.v, filtre: 'bandpass', coupe: (900 + Math.random() * 2400) * o.h, q: 2.4, t: i * 0.022 + Math.random() * 0.02 }); note({ type: 'triangle', f: 210 * o.h, f2: 110, d: 0.1, v: 0.16 * o.v, a: 0.001 }); },
    casse: function (o) { S.craque(o); bruit({ d: 0.4, v: 0.24 * o.v, filtre: 'lowpass', coupe: 3200, coupe2: 300 }); S.coup({ h: 0.8 * o.h, v: 0.8 * o.v }); for (var i = 0; i < 6; i++) note({ type: 'triangle', f: 320 + Math.random() * 700, d: 0.05, v: 0.06 * o.v, a: 0.001, t: 0.1 + Math.random() * 0.35 }); },
    explosion: function (o) { effacer(0.45, 0.35); bruit({ d: 1.1, v: 0.62 * o.v, filtre: 'lowpass', coupe: 3200, coupe2: 90, vite: 0.7, a: 0.002, salle: 0.35 }); note({ type: 'sine', f: 120 * o.h, f2: 28, d: 0.7, v: 0.62 * o.v, a: 0.002 }); bruit({ d: 0.06, v: 0.3 * o.v, filtre: 'highpass', coupe: 2200 }); for (var i = 0; i < 6; i++) bruit({ d: 0.05, v: 0.07 * o.v, filtre: 'bandpass', coupe: 800 + Math.random() * 1800, q: 3, t: 0.2 + Math.random() * 0.6 }); },
    degat: function (o) { note({ type: 'sawtooth', f: 330 * o.h, f2: 90 * o.h, d: 0.2, v: 0.2 * o.v, coupe: 1800, coupe2: 400 }); bruit({ d: 0.12, v: 0.2 * o.v, filtre: 'bandpass', coupe: 1300, coupe2: 500 }); },
    ecrase: function (o) { note({ type: 'sine', f: 380 * o.h, f2: 80, d: 0.16, v: 0.34 * o.v, a: 0.002 }); bruit({ d: 0.16, v: 0.24 * o.v, filtre: 'lowpass', coupe: 1700, coupe2: 380, q: 5 }); },
    // Armes, outils et magie
    tir: function (o) { note({ type: 'square', f: 760 * o.h, f2: 170 * o.h, d: 0.11, v: 0.13 * o.v, coupe: 3200 }); bruit({ d: 0.06, v: 0.16 * o.v, filtre: 'highpass', coupe: 1800 }); },
    laser: function (o) { note({ type: 'sawtooth', f: 1700 * o.h, f2: 240 * o.h, d: 0.2, v: 0.13 * o.v, coupe: 4200, coupe2: 900 }); note({ type: 'sine', f: 2200 * o.h, f2: 300 * o.h, d: 0.17, v: 0.12 * o.v }); },
    canon: function (o) { S.coup({ h: 0.6 * o.h, v: 1.1 * o.v }); bruit({ d: 0.45, v: 0.36 * o.v, filtre: 'lowpass', coupe: 1900, coupe2: 120, salle: 0.25 }); },
    recharge: function (o) { S.bois({ h: 1.7 * o.h, v: 0.6 * o.v }); bruit({ d: 0.03, v: 0.14 * o.v, filtre: 'highpass', coupe: 3000, t: 0.12 }); note({ type: 'square', f: 240 * o.h, d: 0.03, v: 0.09 * o.v, t: 0.12, coupe: 2000 }); },
    magie: function (o) { for (var i = 0; i < 8; i++) INSTR.cloche({ f: 700 * o.h * Math.pow(2, [0, 3, 7, 10, 12, 15, 19, 22][i] / 12), d: 0.6, v: 0.1 * o.v, t: i * 0.035, pan: Math.sin(i * 2) * 0.6, salle: 0.5 }); bruit({ d: 0.6, v: 0.05 * o.v, filtre: 'highpass', coupe: 3500, coupe2: 9000, a: 0.1 }); },
    teleporte: function (o) { note({ type: 'sine', f: 220 * o.h, f2: 1760 * o.h, d: 0.35, v: 0.2 * o.v, vib: 0.06, vibF: 22, salle: 0.35 }); note({ type: 'sine', f: 1760 * o.h, f2: 330 * o.h, d: 0.4, v: 0.13 * o.v, t: 0.12, salle: 0.35 }); },
    // Eau, feu, vent
    goutte: function (o) { note({ type: 'sine', f: 620 * o.h, f2: 1500 * o.h, d: 0.07, v: 0.24 * o.v, a: 0.002, salle: 0.35 }); },
    bulle: function (o) { for (var i = 0; i < 4; i++) note({ type: 'sine', f: (330 + Math.random() * 260) * o.h, f2: (800 + Math.random() * 400) * o.h, d: 0.07, v: 0.14 * o.v, t: i * 0.06 + Math.random() * 0.02 }); },
    plouf: function (o) { bruit({ d: 0.55, v: 0.36 * o.v, filtre: 'lowpass', coupe: 2600 * o.h, coupe2: 240, salle: 0.15 }); note({ type: 'sine', f: 420 * o.h, f2: 110, d: 0.25, v: 0.3 * o.v }); for (var i = 0; i < 4; i++) apres(0.15 + Math.random() * 0.4, 'goutte', { h: 0.7 + Math.random() * 0.7, v: 0.3 * o.v }); },
    feu: function (o) { bruit({ d: 0.6, v: 0.4 * o.v, filtre: 'bandpass', coupe: 480 * o.h, coupe2: 1500 * o.h, q: 0.7, a: 0.08 }); },
    souffle: function (o) { bruit({ d: 0.8, v: 0.5 * o.v, filtre: 'bandpass', coupe: 500 * o.h, coupe2: 1300 * o.h, q: 1.3, a: 0.25 }); },
    // Portes, machines, objets
    porte: function (o) { bruit({ d: 0.3, v: 0.1 * o.v, filtre: 'bandpass', coupe: 620 * o.h, coupe2: 900 * o.h, q: 7, a: 0.05 }); note({ type: 'sine', f: 95, f2: 55, d: 0.16, v: 0.4 * o.v, t: 0.26, a: 0.002 }); },
    engrenage: function (o) { for (var i = 0; i < 4; i++) apres(i * 0.09, 'recharge', { h: o.h * (1 + (i % 2) * 0.15), v: 0.5 * o.v }); note({ type: 'sawtooth', f: 80 * o.h, d: 0.3, v: 0.08 * o.v, coupe: 700 }); },
    construit: function (o) { S.bois(o); note({ type: 'sine', f: 95, f2: 50, d: 0.18, v: 0.4 * o.v, a: 0.002, t: 0.02 }); INSTR.marimba({ f: 784 * o.h, d: 0.35, v: 0.18 * o.v, t: 0.09, salle: 0.2 }); },
    pose: function (o) { note({ type: 'sine', f: 240 * o.h, f2: 130 * o.h, d: 0.07, v: 0.3 * o.v, a: 0.001 }); bruit({ d: 0.03, v: 0.1 * o.v, filtre: 'bandpass', coupe: 1400 }); },
    caisse: function (o) { bruit({ d: 0.06, v: 0.12 * o.v, filtre: 'highpass', coupe: 4000 }); S.piece({ h: 1.15 * o.h, v: o.v }); INSTR.cloche({ f: 2093 * o.h, d: 0.5, v: 0.12 * o.v, t: 0.15 }); },
    cloche: function (o) { INSTR.cloche({ f: 523 * o.h, d: 2, v: 0.32 * o.v, salle: 0.4 }); },
    sirene: function (o) { note({ type: 'triangle', f: 520 * o.h, f2: 900 * o.h, d: 0.5, v: 0.18 * o.v, a: 0.05, tenue: 0.8 }); note({ type: 'triangle', f: 900 * o.h, f2: 520 * o.h, d: 0.5, v: 0.18 * o.v, a: 0.05, tenue: 0.8, t: 0.5 }); },
    klaxon: function (o) { [392, 494].forEach(function (f) { note({ type: 'sawtooth', f: f * o.h, d: 0.28, v: 0.13 * o.v, coupe: 1900, tenue: 0.85 }); }); },
    foule: function (o) { bruit({ d: 1.5, v: 0.32 * o.v, filtre: 'bandpass', coupe: 700, coupe2: 1500, q: 0.8, a: 0.3 }); for (var i = 0; i < 8; i++) note({ type: 'triangle', f: 420 + Math.random() * 420, f2: 620 + Math.random() * 500, d: 0.3, v: 0.03 * o.v, a: 0.06, t: 0.1 + Math.random() * 0.8, pan: Math.random() * 1.6 - 0.8 }); },
    // Peur
    coeur: function (o) { BATTERIE.coeur({ abs: ctx.currentTime + decale, v: 0.8 * o.v }); },
    grogne: function (o) { note({ type: 'sawtooth', f: 78 * o.h, f2: 52 * o.h, d: 0.9, v: 0.34 * o.v, coupe: 520, coupe2: 240, vib: 0.14, vibF: 24, a: 0.1, tenue: 0.4, salle: 0.3 }); bruit({ d: 0.8, v: 0.12 * o.v, filtre: 'bandpass', coupe: 360 * o.h, q: 1.6, a: 0.12 }); },
    murmure: function (o) { for (var i = 0; i < 7; i++) bruit({ d: 0.1 + Math.random() * 0.12, v: 0.34 * o.v, filtre: 'bandpass', coupe: (1300 + Math.random() * 2600) * o.h, q: 5, a: 0.04, t: i * 0.13, pan: Math.sin(i) * 0.9, salle: 0.5 }); },
    frisson: function (o) { [466, 494, 523, 554].forEach(function (f, i) { note({ type: 'sawtooth', f: f * o.h, f2: f * 1.5 * o.h, d: 1.1, v: 0.065 * o.v, coupe: 2600, vib: 0.02, vibF: 9, a: 0.02 + i * 0.01, tenue: 0.3, salle: 0.6 }); }); },
    surgit: function (o) { effacer(0.8, 0.9); S.frisson({ h: 1.2 * o.h, v: 1.7 * o.v }); S.coup({ h: 0.5, v: 1.3 * o.v }); BATTERIE.ouvert({ abs: ctx.currentTime + decale, v: 1.2 * o.v }); },
    grince: function (o) { note({ type: 'sawtooth', f: 310 * o.h, f2: 460 * o.h, d: 0.8, v: 0.42 * o.v, coupe: 1800, filtre: 'bandpass', q: 6, vib: 0.05, vibF: 13, a: 0.15, tenue: 0.4, salle: 0.4 }); },
  };
  // Petits cris d'un personnage, accordés aux humeurs des ateliers 2D et 3D (h : 0.6 gros monstre, 1.6 souris).
  var CRIS = { joie: [[1, 1.35], [1.25, 1.7]], calme: [[1, 1.08]], surprise: [[1, 1.9]], peur: [[1.6, 1.4], [1.7, 1.45], [1.8, 1.5]], colere: [[0.75, 0.6], [0.7, 0.5]], triste: [[1.1, 0.8], [0.9, 0.62]], effort: [[0.8, 1]], dort: [[0.5, 0.42]], ko: [[1.5, 0.45]] };
  J.voix = function (humeur, o) {
    if (!pret('voix' + humeur, 0.08)) return J;
    o = o || {}; var h = 330 * (o.h || 1), v = 0.26 * (o.v === undefined ? 1 : o.v);
    (CRIS[humeur] || CRIS.calme).forEach(function (c, i) { var d = humeur === 'dort' ? 0.6 : humeur === 'ko' ? 0.45 : 0.13; note({ type: 'sawtooth', f: h * c[0] * (0.97 + Math.random() * 0.06), f2: h * c[1], d: d, v: v * 0.55, coupe: 900 * (o.h || 1) + 300, coupe2: 1900 * (o.h || 1), q: 3, t: i * 0.13, a: 0.015, vib: 0.02, vibF: 14, pan: o.pan }); note({ type: 'sine', f: h * c[0], f2: h * c[1], d: d, v: v * 0.7, t: i * 0.13, a: 0.015, pan: o.pan }); });
    return J;
  };
  function pret(nom, ecart) { if (!ctx || !reglage.son) return false; var t = ctx.currentTime; if (derniers[nom] !== undefined && t - derniers[nom] < ecart && t >= derniers[nom]) return false; derniers[nom] = t; return true; }
  // jouer('piece'), jouer('coup', { h: 0.8, v: 0.6 }), jouer('combo', { n: 3 })
  J.jouer = function (nom, o) {
    var s = S[nom]; if (!s) { if (window.console && !J['_' + nom]) { J['_' + nom] = 1; console.warn('JEL_SON : son inconnu « ' + nom + ' »'); } return J; }
    if (!pret(nom, 0.03)) return J;
    o = o || {}; s({ h: (o.h || 1) * (nom === 'combo' || nom === 'victoire' ? 1 : 0.98 + Math.random() * 0.04), v: o.v === undefined ? 1 : o.v, n: o.n });
    return J;
  };
  // Un bruitage propre au jeu : ajouter('miaou', function (o, outils) { outils.note({ f: 700 * o.h, … }); })
  J.ajouter = function (nom, fn) { S[nom] = function (o) { fn(o, { note: note, bruit: bruit, instrument: INSTR }); }; return J; };

  // --- Boucles : moteur, vent… dont on règle la hauteur et le volume pendant la partie -------------------
  var BOUCLES = {
    moteur: function (b) { b.osc('sawtooth', 62, 0.32, 520); b.osc('square', 31, 0.2, 300); b.osc('sawtooth', 93.5, 0.1, 800); },
    electrique: function (b) { b.osc('triangle', 220, 0.2, 1800); b.osc('sawtooth', 442, 0.05, 2400); },
    helice: function (b) { b.osc('sawtooth', 44, 0.26, 420); b.souffle(700, 0.7, 0.16); b.trembler(17, 0.6); },
    roule: function (b) { b.souffle(240, 0.8, 0.5); b.osc('sine', 48, 0.2, 200); },
    glisse: function (b) { b.souffle(2300, 0.7, 0.22); b.souffle(700, 0.8, 0.12); },
    vent: function (b) { b.souffle(520, 1.4, 0.4); b.trembler(0.23, 0.45); },
    pluie: function (b) { b.souffle(5200, 0.4, 0.13); b.souffle(1500, 0.5, 0.08); },
    feu: function (b) { b.souffle(380, 0.6, 0.34); b.trembler(7, 0.4); },
    eau: function (b) { b.souffle(900, 0.7, 0.22); b.trembler(0.5, 0.35); },
    laser: function (b) { b.osc('sawtooth', 330, 0.13, 2600); b.osc('sine', 660, 0.12, 6000); b.trembler(24, 0.3); },
    menace: function (b) { b.osc('sawtooth', 41, 0.3, 240); b.osc('sawtooth', 43.4, 0.3, 220); b.souffle(210, 3, 0.2); },
    alarme: function (b) { b.osc('square', 620, 0.09, 1900); b.trembler(3.2, 0.95); },
  };
  J.boucle = function (nom, o) {
    o = o || {}; var etat = { h: o.h || 1, v: o.v === undefined ? 1 : o.v }, vif = null, mort = false;
    var B = {
      naitre: function () {
        if (vif || mort || !ctx || !BOUCLES[nom]) return;
        var g = ctx.createGain(), tr = ctx.createGain(), srcs = []; g.gain.value = 0.0001; tr.connect(g); g.connect(busSon); vif = { g: g, s: srcs };
        BOUCLES[nom]({
          osc: function (type, f, v, coupe) { var s = ctx.createOscillator(), q = ctx.createGain(), fl = ctx.createBiquadFilter(); s.type = type; s.frequency.value = f * etat.h; q.gain.value = v; fl.type = 'lowpass'; fl.frequency.value = coupe * etat.h; s.connect(q); q.connect(fl); fl.connect(tr); s.start(); srcs.push({ s: s, p: s.frequency, f: f, c: fl.frequency, fc: coupe }); },
          souffle: function (f, q, v) { bruit({ v: 0, d: 0.01 }); var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g2 = ctx.createGain(); s.buffer = tampons.souffle; s.loop = true; fl.type = 'bandpass'; fl.frequency.value = f * etat.h; fl.Q.value = q; g2.gain.value = v; s.connect(fl); fl.connect(g2); g2.connect(tr); s.start(); srcs.push({ s: s, c: fl.frequency, fc: f }); },
          trembler: function (f, force) { var l = ctx.createOscillator(), q = ctx.createGain(); l.frequency.value = f; q.gain.value = force / 2; tr.gain.value = 1 - force / 2; l.connect(q); q.connect(tr.gain); l.start(); srcs.push({ s: l }); },
        });
        B.regler({});
      },
      // regler({ h, v }) : à appeler autant qu'on veut (à chaque image par exemple).
      regler: function (r) {
        if (r.h !== undefined) etat.h = Math.max(0.05, r.h); if (r.v !== undefined) etat.v = Math.max(0, r.v);
        if (vif) { var t = ctx.currentTime; vif.g.gain.setTargetAtTime(etat.v * 0.6 + 0.0001, t, 0.06); vif.s.forEach(function (x) { if (x.p) x.p.setTargetAtTime(x.f * etat.h, t, 0.05); if (x.c) x.c.setTargetAtTime(Math.min(16000, x.fc * etat.h), t, 0.05); }); }
        return B;
      },
      arreter: function () { if (mort) return; mort = true; boucles.splice(boucles.indexOf(B), 1); if (vif) { var v = vif, t = ctx.currentTime; v.g.gain.setTargetAtTime(0.0001, t, 0.06); v.s.forEach(function (x) { try { x.s.stop(t + 0.5); } catch (e) { /* déjà arrêtée */ } }); vif = null; } },
    };
    if (window.JEL_ESSAI) return B;
    boucles.push(B); B.naitre(); return B;
  };

  // --- Musique : accords, basse, batterie et une mélodie propre au jeu (graine) ---------------------------
  var GAMMES = { majeur: [0, 2, 4, 5, 7, 9, 11], mineur: [0, 2, 3, 5, 7, 8, 10], dorien: [0, 2, 3, 5, 7, 9, 10], lydien: [0, 2, 4, 6, 7, 9, 11], mixolydien: [0, 2, 4, 5, 7, 9, 10], harmonique: [0, 2, 3, 5, 7, 8, 11], phrygien: [0, 1, 3, 5, 7, 8, 10] };
  // ac, bc : accords des parties A et B (degrés, un par mesure). bat : 16 pas par mesure (x fort, o doux).
  var STYLES = J.STYLES = {
    joyeux: { tempo: 124, base: 60, gamme: 'majeur', ac: [0, 4, 5, 3], bc: [3, 4, 2, 5], mel: 'marimba', arp: 'pince', basse: 'sautee', nappe: 0.4, swing: 0.12, bat: { grosse: 'x.......x.......', caisse: '....x.......x...', oeuf: 'x.o.x.o.x.o.x.o.' } },
    aventure: { tempo: 112, base: 57, gamme: 'dorien', ac: [0, 3, 6, 0], bc: [5, 6, 0, 4], mel: 'flute', arp: 'pince', basse: 'marche', nappe: 0.7, bat: { grosse: 'x.....x.x.......', tom: '....x.......x.o.', oeuf: 'x.x.x.x.x.x.x.x.' } },
    epique: { tempo: 104, base: 50, gamme: 'mineur', ac: [0, 5, 2, 6], bc: [3, 0, 5, 4], mel: 'cuivre', arp: 'nappe', basse: 'galop', nappe: 1, bat: { grosse: 'x..x..x.x..x..x.', tom: 'x.......x.....o.', caisse: '....x.......x...' } },
    course: { tempo: 146, base: 52, gamme: 'mixolydien', ac: [0, 6, 3, 0], bc: [5, 3, 6, 4], mel: 'plomb', arp: 'plomb', basse: 'galop', nappe: 0.35, bat: { grosse: 'x...x...x...x...', caisse: '....x.......x...', charley: 'x.x.x.x.x.x.x.x.', ouvert: '..............x.' } },
    combat: { tempo: 138, base: 50, gamme: 'harmonique', ac: [0, 0, 5, 4], bc: [3, 0, 5, 4], mel: 'cuivre', arp: 'plomb', basse: 'galop', nappe: 0.6, bat: { grosse: 'x..x..x.x..x....', caisse: '....x.......x..o', charley: 'x.x.x.x.x.x.x.x.' } },
    neon: { tempo: 118, base: 57, gamme: 'mineur', ac: [0, 5, 2, 6], bc: [3, 5, 6, 0], mel: 'plomb', arp: 'plomb', basse: 'octaves', nappe: 0.9, echo: 0.5, bat: { grosse: 'x...x...x...x...', clap: '....x.......x...', charley: '..x...x...x...x.' } },
    fete: { tempo: 128, base: 55, gamme: 'majeur', ac: [0, 3, 4, 3], bc: [5, 3, 0, 4], mel: 'cuivre', arp: 'marimba', basse: 'sautee', nappe: 0.3, bat: { grosse: 'x...x...x...x...', clap: '....x.......x...', charley: '..x...x...x...x.', bois: 'x..x..x...x.x...' } },
    malice: { tempo: 116, base: 57, gamme: 'harmonique', ac: [0, 0, 3, 4], bc: [5, 3, 1, 4], mel: 'pince', arp: 'marimba', basse: 'marche', nappe: 0.15, swing: 0.2, bat: { bois: 'x..x..x...x.x...', oeuf: '..x...x...x...x.', grosse: 'x.......x.......' } },
    calme: { tempo: 84, base: 60, gamme: 'lydien', ac: [0, 4, 1, 3], bc: [5, 3, 0, 4], mel: 'cloche', arp: 'pince', basse: 'tenue', nappe: 0.9, echo: 0.35, bat: { oeuf: '....o.......o...' } },
    nature: { tempo: 98, base: 62, gamme: 'majeur', ac: [0, 5, 3, 4], bc: [3, 4, 5, 0], mel: 'flute', arp: 'pince', basse: 'tenue', nappe: 0.5, bat: { bois: '......x.......x.', oeuf: 'x...o...x...o...' } },
    espace: { tempo: 92, base: 53, gamme: 'lydien', ac: [0, 1, 5, 4], bc: [3, 1, 0, 4], mel: 'cloche', arp: 'plomb', basse: 'tenue', nappe: 1.1, echo: 0.6, bat: { grosse: 'x.........x.....', charley: '....o.......o...' } },
    ocean: { tempo: 90, base: 58, gamme: 'lydien', ac: [0, 3, 5, 1], bc: [3, 0, 1, 4], mel: 'marimba', arp: 'cloche', basse: 'tenue', nappe: 1, echo: 0.45, bat: { oeuf: 'o...x...o...x...' } },
    mystere: { tempo: 88, base: 52, gamme: 'harmonique', ac: [0, 5, 3, 4], bc: [1, 0, 5, 4], mel: 'cloche', arp: 'pince', basse: 'marche', nappe: 0.9, echo: 0.4, bat: { bois: '......x...x.....', grosse: 'x...............' } },
    horreur: { tempo: 66, base: 45, gamme: 'phrygien', ac: [0, 1, 0, 4], bc: [0, 5, 1, 0], mel: 'cloche', arp: null, basse: 'bourdon', nappe: 0.9, rare: true, echo: 0.5, bat: { coeur: 'x...............' } },
    traque: { tempo: 126, base: 45, gamme: 'phrygien', ac: [0, 0, 1, 0], bc: [5, 4, 1, 0], mel: 'nappe', arp: 'pince', basse: 'galop', nappe: 0.6, rare: true, bat: { grosse: 'x...x...x...x...', tom: '..x...x...x..xx.', charley: 'o.o.o.o.o.o.o.o.' } },
  };
  function hasard(g) { return function () { g = (g + 0x6D2B79F5) | 0; var t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hz(note_) { return 440 * Math.pow(2, (note_ - 69) / 12); }
  function degre(gamme, n) { var g = GAMMES[gamme]; return g[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7); }
  var RYTHMES = [[0, 3, 4, 6], [0, 2, 3, 4, 6], [0, 2, 4, 5, 6], [0, 1, 2, 4], [0, 3, 6], [0, 2, 4, 6, 7], [0, 4, 6]], CALMES = [[0, 4], [0, 3], [0, 6], [2, 4], [0]];
  // Un motif d'une mesure : sa cadence et ses degrés (comptés depuis la fondamentale de l'accord) restent les
  // mêmes quand il revient sur un autre accord. C'est ce retour qui fait qu'on retient l'air.
  function motif(al, rare, final) {
    var r = (rare ? CALMES : RYTHMES)[Math.floor(al() * (rare ? CALMES : RYTHMES).length)], temps = [0, 2, 4], d = temps[Math.floor(al() * 3)], sens = al() < 0.5 ? -1 : 1, out = [];
    if (final) r = [0, 2, 4];
    r.forEach(function (s, i) {
      if (i) { var fort = s % 4 === 0; if (al() < 0.3) sens = -sens; d += sens * (al() < 0.75 ? 1 : 2); d = Math.max(-2, Math.min(7, d)); if (fort) d = [0, 0, 2, 2, 4, 4, 4, 7, 7][Math.max(0, Math.min(8, d + 1))]; }
      if (final && i === r.length - 1) d = al() < 0.7 ? 0 : 7;
      out.push({ s: s, l: (i + 1 < r.length ? r[i + 1] : 8) - s, d: d });
    });
    return out;
  }
  function composer(nom, o) {
    var st = m(STYLES[nom] || STYLES.joyeux, o || {}), g = 7, i; for (i = 0; i < nom.length; i++) g = (g * 31 + nom.charCodeAt(i)) | 0;
    var al = hasard(g ^ Math.imul((o && o.graine) || 1, 2654435761)), a = motif(al, st.rare), b = motif(al, st.rare), c = motif(al, st.rare), d = motif(al, st.rare), f = motif(al, st.rare, true), e = motif(al, st.rare);
    // Forme : introduction (4), A (8), B (8), A (8) ; puis on recommence à A.
    var A = [a, b, a, c, a, b, d, f], B = [d, e, d, c, e, d, b, f];
    st.mesures = [];
    for (i = 0; i < 4; i++) st.mesures.push({ ac: st.ac[i], m: null, intro: i });
    [[A, st.ac, 0], [B, st.bc, 1], [A, st.ac, 2]].forEach(function (p) { p[0].forEach(function (mo, k) { st.mesures.push({ ac: p[1][k % 4], m: mo, partie: p[2], fin: k === 7 }); }); });
    // Chaque mesure commence près de la note précédente : l'air se chante, sans grand saut.
    var haut = st.base < 56 ? 24 : 12, prec = st.base + haut + 7;
    st.mesures.forEach(function (me) {
      if (!me.m) return;
      var ac = me.ac > 4 ? me.ac - 7 : me.ac, mieux = 0, ecart = 999;
      [-7, 0, 7].forEach(function (x) { var l = me.m.map(function (n) { return st.base + haut + degre(st.gamme, ac + n.d + x); }), e = Math.abs(l[0] - prec) + Math.max(0, 66 - Math.min.apply(0, l)) * 1.5 + Math.max(0, Math.max.apply(0, l) - 88) * 1.5; if (e < ecart) { ecart = e; mieux = x; } });
      me.dec = ac + mieux; prec = st.base + haut + degre(st.gamme, me.dec + me.m[me.m.length - 1].d);
    });
    st.nom = nom; st.graine = (o && o.graine) || 1; st.intensite = o && o.intensite !== undefined ? o.intensite : 0.8;
    return st;
  }
  // Pour ne pas fatiguer un petit téléphone, chaque instrument de la musique est calculé une fois, à part, puis
  // rejoué comme un enregistrement. Ceux qui tiennent la note bouclent sur leur deuxième seconde (fréquences entières).
  var RECETTES = {
    pince: { f: 220 }, marimba: { f: 440 }, cloche: { f: 880 },
    nappe: { f: 220, tient: 1, d: 2, a: 0.4, fn: function (n) { n('sawtooth', 219, 0.4, 900); n('sawtooth', 221, 0.4, 750); n('triangle', 110, 0.18, 900); } },
    flute: { f: 440, tient: 1, d: 2, a: 0.05, fn: function (n) { n('sine', 440, 0.95, 0, 0, 0.008, 5); n('sine', 880, 0.18, 0, 0, 0.006, 5); n('sine', 1320, 0.05); } },
    plomb: { f: 440, tient: 1, d: 2, a: 0.012, fn: function (n) { n('square', 440, 0.42, 2600, 0, 0.005, 6); n('triangle', 441, 0.6); } },
    cuivre: { f: 440, tient: 1, d: 2, a: 0.03, fn: function (n) { n('sawtooth', 440, 0.5, 700, 2400, 0.004, 5); n('sawtooth', 442, 0.4, 700, 2000); } },
    orgue: { f: 440, tient: 1, d: 2, a: 0.02, fn: function (n) { n('sine', 440, 0.6); n('sine', 880, 0.35); n('sine', 1320, 0.18); n('sine', 1760, 0.12); } },
    basse: { f: 80, d: 1.8, a: 0.01, fn: function () { note({ abs: 0, type: 'triangle', f: 80, a: 0.004, d: 1.75, v: 0.9, tenue: 0.3 }); note({ abs: 0, type: 'sawtooth', f: 80, a: 0.004, d: 1.75, v: 0.5, coupe: 1600, coupe2: 300, vite: 0.35, tenue: 0.2 }); } },
  };
  Object.keys(BATTERIE).forEach(function (k) { RECETTES[k] = { d: k === 'coeur' ? 0.6 : 0.4, bat: 1, fn: function () { BATTERIE[k]({ abs: 0, v: 1 }); } }; });
  function cuire(cle, fini) {
    if (CORDES[cle]) { cuits[cle] = CORDES[cle](); fini(); return; }
    if (cuits[cle]) { fini(); return; }
    var r = RECETTES[cle], OC = window.OfflineAudioContext || window.webkitOfflineAudioContext, oc, garde = [ctx, busSon, voixActives];
    try { oc = new OC(1, Math.ceil(r.d * 24000), 24000); } catch (e) { oc = new OC(1, Math.ceil(r.d * 44100), 44100); }
    ctx = oc; busSon = oc.destination;
    r.fn(function (type, f, v, coupe, coupe2, vib, vibF) {
      var s = oc.createOscillator(), g = oc.createGain(), fl; s.type = type; s.frequency.value = f; g.gain.value = v;
      if (vib) { var l = oc.createOscillator(), lg = oc.createGain(); l.frequency.value = vibF; lg.gain.value = f * vib; l.connect(lg); lg.connect(s.frequency); l.start(0); }
      s.connect(g); if (coupe) { fl = oc.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(coupe, 0); if (coupe2) fl.frequency.exponentialRampToValueAtTime(coupe2, 0.14); g.connect(fl); g = fl; } g.connect(oc.destination); s.start(0);
    });
    ctx = garde[0]; busSon = garde[1]; voixActives = garde[2];
    var ma = cuits;
    oc.oncomplete = function (e) { ma[cle] = e.renderedBuffer; fini(); };
    var p = oc.startRendering(); if (p && p.catch) p.catch(function () { fini(); });
  }
  function cuireTout(st, fini) {
    var l = [st.arp, st.mel, 'nappe', 'basse', 'cloche', 'tom', 'charley'].concat(Object.keys(st.bat)).filter(function (x, i, t) { return x && t.indexOf(x) === i; }), reste = l.length;
    l.forEach(function (x) { cuire(x, function () { if (--reste === 0) fini(); }); });
  }
  // Une note de la musique : l'échantillon, son enveloppe, sa piste.
  function frappe(cle, piste, t, v, f, d) {
    var b = cuits[cle], r = RECETTES[cle]; if (!b || voixActives > 80) return;
    var s = ctx.createBufferSource(), g = ctx.createGain(), k = r.f ? f / r.f : 1, a = Math.min(r.a || 0.002, (d || 1) * 0.4), l;
    s.buffer = b; s.playbackRate.value = k;
    if (r.tient) { s.loop = true; s.loopStart = 1; s.loopEnd = 2; } else d = Math.min(d || 9, b.duration / k - 0.01);
    l = Math.min(r.tient ? (cle === 'nappe' ? 0.5 : 0.09) : 0.05, d * 0.45);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v * (r.tient ? 0.85 : 1), Math.max(t + a, t + d - l)); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(g); g.connect(pistes[piste]); suivre(s, t, d);
  }
  // Joue une double croche (pas) à l'instant t.
  function jouerPas(st, pas, t) {
    var n = st.mesures.length, im = Math.floor(pas / 16), q = im < n ? im : 4 + (im - 4) % (n - 4), me = st.mesures[q], s = pas % 16, dc = 60 / st.tempo / 4, I = st.intensite, k;
    if (s % 2 === 1 && st.swing) t += dc * st.swing * 2;
    var base = st.base, tr = function (d) { return hz(base + degre(st.gamme, d)); }, ac = me.ac, bas = ac > 3 ? ac - 7 : ac;
    if (s === 0 && st.nappe) [0, 2, 4].forEach(function (x) { frappe('nappe', 'nappe', t, 0.075 * st.nappe, tr(ac + x) * (st.base < 50 ? 2 : 1), dc * 18); });
    if (st.arp && I >= 0.2 && s % 2 === 0) {
      var ordre = [0, 2, 4, 7, 4, 2, 4, 2], f = tr(ac + ordre[(s / 2 + (me.partie === 1 ? 3 : 0)) % 8]) * (st.arp === 'nappe' ? 1 : 2), va = st.arp === 'plomb' ? 0.055 : st.arp === 'nappe' ? 0.06 : 0.13;
      frappe(st.arp, s % 4 ? 'arpD' : 'arpG', t, va * (s % 8 === 0 ? 1.15 : 0.85), st.base > 58 && st.arp !== 'cloche' ? f / 2 : f, st.arp === 'nappe' ? dc * 2.4 : st.arp === 'plomb' ? dc * 1.8 : dc * 5);
    }
    if (I >= 0.35) {
      var fb = tr(bas) / 2, vb = 0.135; while (fb > 120) fb /= 2; while (fb < 48) fb *= 2;
      var bb = function (fq, d, v) { frappe('basse', 'basse', t, v || vb, fq, d * dc); };
      if (st.basse === 'tenue') { if (s === 0) bb(fb, 10); if (s === 10) bb(fb * 1.498, 5, vb * 0.7); }
      else if (st.basse === 'bourdon') { if (s === 0) { bb(fb, 15.5); frappe('nappe', 'basse', t, 0.12, fb * 1.007, dc * 16); } }
      else if (st.basse === 'marche') { if (s % 4 === 0) bb([fb, fb * 1.498, fb * 2, fb * 1.498][s / 4], 3.4); }
      else if (st.basse === 'sautee') { if (s % 8 === 0) bb(fb, 3); if (s % 8 === 6) bb(fb * 2, 1.4, vb * 0.75); if (s === 4 || s === 12) bb(fb * 1.498, 1.6, vb * 0.85); }
      else if (st.basse === 'galop') { if (s % 4 !== 1) bb(s % 16 === 14 ? fb * 1.498 : fb, 1.5, s % 4 === 0 ? vb : vb * 0.72); }
      else if (st.basse === 'octaves') { if (s % 2 === 0) bb(s % 4 === 0 ? fb : fb * 2, 1.7, vb * 0.9); }
    }
    if (me.m && I >= 0.45 && s % 2 === 0) for (k = 0; k < me.m.length; k++) if (me.m[k].s * 2 === s) {
      var nt = me.m[k], fm = tr(me.dec + nt.d) * (st.base < 56 ? 4 : 2), forte = { marimba: 0.34, pince: 0.36, cloche: 0.24, flute: 0.24, cuivre: 0.24, plomb: 0.24, nappe: 0.36, orgue: 0.18 }[st.mel];
      frappe(st.mel, 'air', t, forte, fm, Math.max(0.16, nt.l * 2 * dc * (me.fin ? 1.1 : 0.94)) + (st.mel === 'marimba' || st.mel === 'cloche' || st.mel === 'pince' ? 0.35 : 0));
      // Deuxième voix à la tierce au retour de A, quand la partie s'anime.
      if (me.partie === 2 && I >= 0.75) frappe(st.mel === 'cuivre' ? 'cuivre' : 'cloche', 'air2', t, forte * 0.35, tr(me.dec + nt.d + 2) * (st.base < 56 ? 4 : 2) / (fm < 700 ? 1 : 2), 0.4);
    }
    if (I >= 0.55 && !(me.intro < 2)) for (k in st.bat) { var ch = st.bat[k].charAt(s); if (ch === 'x' || ch === 'o') frappe(k, 'bat', t, (ch === 'x' ? 0.42 : 0.24) * (0.75 + I * 0.3)); }
    if (I >= 0.55 && me.fin && s >= 12 && st.bat.caisse) frappe(s === 15 ? 'caisse' : 'tom', 'bat', t, 0.26);
    if (I >= 0.9 && s % 4 === 2) frappe('charley', 'bat', t, 0.4);
  }
  function lancer() {
    clearInterval(minuterie); minuterie = 0; if (!ctx || !enCours) return;
    var st = enCours, prochain = 0; st.pas = 0;
    echo.delayTime.value = Math.min(0.9, 60 / st.tempo * 0.75); ['arpG', 'arpD', 'air'].forEach(function (p) { pistes[p].echo.gain.value = st.echo || 0.13; });
    function avance() { if (!reglage.musique || ctx.state !== 'running') { if (prochain < ctx.currentTime + 0.1) prochain = ctx.currentTime + 0.1; return; } if (prochain < ctx.currentTime - 0.3) prochain = ctx.currentTime + 0.05; while (prochain < ctx.currentTime + 0.32) { jouerPas(st, st.pas++, prochain); prochain += 60 / st.tempo / 4; } }
    cuireTout(st, function () { if (enCours !== st) return; clearInterval(minuterie); prochain = ctx.currentTime + 0.1; avance(); minuterie = setInterval(avance, 90); });
  }
  // musique('course', { graine: 12, tempo, intensite: 0..1 }) ; musique(null) arrête. Rappeler la même ne la relance pas.
  J.musique = function (nom, o) {
    if (!nom) { enCours = null; clearInterval(minuterie); minuterie = 0; return J; }
    if (enCours && enCours.nom === nom && (!o || !o.graine || o.graine === enCours.graine)) { if (o && o.intensite !== undefined) enCours.intensite = o.intensite; return J; }
    if (window.JEL_ESSAI) return J;
    enCours = composer(nom, o); lancer(); return J;
  };
  // La partie s'anime ou se calme : 0.3 nappe et basse, 0.5 avec l'air, 0.8 normal, 1 tout.
  J.intensite = function (v) { if (enCours) enCours.intensite = Math.max(0, Math.min(1, v)); return J; };
  // Pour les tests : tout calculer dans un contexte hors ligne.
  J._essai = function (c, quoi, nom, o, duree) {
    preparer(c); derniers = {}; decale = 0; return new Promise(function (fini) {
    if (quoi !== 'mus') { decale = 0.3; if (quoi === 'son') J.jouer(nom, o); else J.voix(nom, o); decale = 0; fini(); } else {
      var st = composer(nom, o), dc = 60 / st.tempo / 4, p = 0, tranche = function (fin) { for (; p * dc < fin; p++) jouerPas(st, p, 0.05 + p * dc); };
      cuireTout(st, function () { tranche(0.5);
      for (var q = 0.25; q < duree - 0.3; q += 0.25) (function (x) { c.suspend(x).then(function () { tranche(x + 0.5); c.resume(); }); })(q);
        fini(); });
    } });
  };
  J._composer = composer;
})();
