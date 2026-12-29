// =============================================================================================
// Arène du Vide — musique de la cinématique d'ouverture : épopée spatiale en ré mineur, calculée.
// Ce fichier n'est pas dans le jeu. outils/cine-musique.mjs le charge dans Edge, calcule la musique une
// seule fois (OfflineAudioContext) et l'enregistre en MP3 dans musique/cinematique.mp3, que l'assembleur
// recopie dans le jeu (bloc av-musique) ; le jeu la joue d'un bloc pendant le film (jeu/86-cinematique.js).
// Calculée pendant le film, elle demandait environ 13 s de calcul pour 36 s de film sur un ordinateur
// portable : de quoi grésiller sur un petit téléphone, et le film suit l'horloge du son.
// Pour la retoucher : modifier ce fichier, puis
//   node sources/arene-du-vide/outils/cine-musique.mjs   (refait musique/cinematique.mp3)
//   node sources/arene-du-vide/assembler.mjs
// Écrite sur les images : 120 battements par minute, mesures de quatre temps commencées aux secondes
// impaires, si bien que l'arrivée dans le hall (13 s), le tir qui élimine (17 s) et la reprise (21 s)
// tombent sur un premier temps ; une mesure de deux temps (27-28 s) pose le titre (28 s) sur un premier
// temps. Pendant le ralenti (17,42 à 20,5 s), elle est assourdie (filtre fermé) ; les battements de cœur,
// le coup sourd et les bruits des fusées restent calculés par le jeu, au moment des images.
// Instruments : nappes de scies désaccordées, chœur à formants, cuivres à filtre, cordes piquées, cloches en
// modulation de fréquence, basses, percussions ; réverbération à convolution et écho. Chaque instrument a
// son canal (filtre, place gauche-droite, envois). Sortie : le fader de la musique (niveau), avant la
// sortie du film et le volume général du jeu.
// =============================================================================================
(function () {
  'use strict';
  let A = null, S = null, BRUIT = null, COURBE = null, graine = 1;
  // Hasard à graine (départ des bruits) : deux calculs donnent la même musique (aux arrondis près).
  const hasard = () => ((graine = (graine * 1103515245 + 12345) >>> 0) / 4294967296);

  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const NOTES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteMidi(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return 12 * (+m[3] + 1) + NOTES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
  const acc = (s) => s.trim().split(/\s+/).map(noteMidi);
  const RALENTI = [17.42, 20.5];
  // Phrase : « D4:1.5 A4:.5 -:1 » (note : durée en temps de 0,5 s, « - » silence), jouée par jouer(at, note, durée).
  function phrase(aj, debut, texte, jouer, temps) {
    let t = debut;
    const tp = temps || 0.5;
    for (const mot of texte.trim().split(/\s+/)) {
      const [n, d] = mot.split(':'), duree = (d === undefined ? 1 : +d) * tp;
      if (n !== '-') { const m = noteMidi(n); aj(t, (at) => jouer(at, m, duree)); }
      t += duree;
    }
    return t;
  }
  // Niveau de la musique, en décibels, à chaque moment du film (le fader d'un mixeur, après le compresseur
  // de la musique) : l'intro ressort, la musique se tient au niveau des tirs pendant le combat et passe
  // dessous pendant le ralenti, puis remonte pour le titre. Réglé par mesure sur le film (outils/cine-video.mjs).
  // [instant, décibels, constante de temps du fondu]
  const NIVEAUX = [[0, 7.1, 0], [5, -2.3, 0.02], [9, -4.1, 0.05], [13, -5.2, 0.02], [17.42, -5.5, 0.05], [20.5, -4.5, 0.1], [27, -1.1, 0.3]];
  const gainDb = (d) => Math.pow(10, d / 20);
  // Épopée spatiale (ré mineur) : l'espace en nappes, chœur et cloches ; cordes piquées et tambours qui
  // montent jusqu'au portail ; à l'arrivée, thème héroïque aux cuivres sur les tambours ; accord de la
  // dominante figé pendant le ralenti ; reprise plus ample ; titre en ré majeur.
  function partition(aj) {
    const Dm = acc('D3 A3 D4 F4'), Bb = acc('Bb2 F3 D4 F4'), Gm = acc('G2 D3 Bb3 D4'), A = acc('A2 E3 A3 C#4'), D = acc('D3 A3 D4 F#4');
    // L'intro (0 à 5 s) n'a ni nappe ni grave : cloches, chœur et fusées seuls, comme dans la version validée
    // le 24 décembre 2026 (une nappe et un grave de ré y étaient écrits, mais le jeu ne les jouait pas : ils
    // tombaient avant le début de l'horloge du son). Ils sont retirés plutôt qu'ajoutés sans avoir été entendus.
    // nappes : [début, fin, accord, attaque, extinction, volume]
    for (const [d, f, c, at0, rel, v] of [
      [5, 9, Bb, 1.2, 0.8, 0.9], [9, 11, Gm, 0.4, 0.5, 1], [11, 12.7, A, 0.3, 0.12, 1.1],
      [13, 15, Dm, 0.04, 0.4, 1], [15, 17, Bb, 0.04, 0.3, 1], [17, 21, A, 0.03, 0.6, 1.1], [21, 23, Dm, 0.05, 0.4, 1.1], [23, 25, Bb, 0.05, 0.4, 1.1],
      [25, 27, Gm, 0.05, 0.4, 1.2], [27, 27.75, A, 0.05, 0.08, 1.2], [28, 31, D, 0.03, 1, 1.3], [31, 33, Bb, 0.6, 1, 1.1], [33, 34.5, D, 0.6, 1.8, 1.1],
    ]) aj(d, (at) => nappe(at, c, f - d, 0.011 * v, at0, rel));
    // grave tenu
    for (const [d, f, n, v] of [[5, 9, 'Bb1', 0.8], [9, 11, 'G1', 0.9], [11, 12.7, 'A1', 1], [13, 15, 'D2', 1], [15, 17, 'Bb1', 1], [17, 20.5, 'A1', 1],
      [21, 23, 'D2', 1], [23, 25, 'Bb1', 1], [25, 27, 'G1', 1], [27, 27.75, 'A1', 1], [28, 31, 'D2', 1.1], [31, 33, 'Bb1', 1], [33, 34.5, 'D2', 1]]) {
      aj(d, (at) => grave(at, noteMidi(n), f - d, 0.16 * v, 0.05, d >= 31 ? 2 : 0.3));
    }
    // chœur
    for (const [d, f, c, at0, v] of [[2.5, 8, 'A3 D4 F4', 2, 0.6], [8, 9, 'Bb3 D4 F4', 0.3, 0.8], [9, 11, 'Bb3 D4 G4', 0.4, 0.9], [11, 12.7, 'A3 C#4 E4', 0.3, 1.1],
      [13, 17, 'A3 D4 F4', 0.2, 0.7], [17, 20.7, 'A3 C#4 E4', 0.05, 1], [21, 27, 'A3 D4 F4', 0.3, 0.8], [27, 27.75, 'A3 C#4 E4', 0.05, 1],
      [28, 31, 'A3 D4 F#4', 0.05, 1.2], [31, 33, 'Bb3 D4 F4', 0.5, 1], [33, 34.5, 'A3 D4 F#4', 0.5, 1]]) {
      aj(d, (at) => choeur(at, acc(c), f - d, 0.05 * v, at0, d >= 31 ? 2 : 0.5));
    }
    // cloches dans l'espace : la tête du thème, lente
    phrase(aj, 1.25, 'D5:.75 A5:.75 D6:2 C6:1 A5:1.5 -:1.5 F5:.75 Bb5:.75 D6:2 C6:1 Bb5:1 A5:2', (at, m, d) => cloche(at, m, Math.max(2.2, d * 2.5), 0.07), 0.5);
    // dévoilement de la station
    aj(8, (at) => { braam(at, noteMidi('D2'), 1.3, 0.14); taiko(at, 0.7, true); crash(at, 0.12); });
    // cordes piquées : croches puis doubles croches, de plus en plus fort jusqu'au portail
    for (let t = 5; t < 9; t += 0.25) { const k = Math.round((t - 5) / 0.25) % 8; aj(t, (at) => cordes(at, acc('D3 D3 F3 D3 A3 D3 F3 D3')[k], 0.012 + (t - 5) * 0.002)); }
    const motif = (c) => acc(c);
    const ost = (t0, t1, c, v0, v1) => { const n = motif(c); for (let t = t0; t < t1 - 0.01; t += 0.125) { const k = Math.round((t - t0) / 0.125) % 8; aj(t, (at) => cordes(at, n[k], v0 + (v1 - v0) * (t - t0) / (t1 - t0))); } };
    ost(9, 11, 'G3 G3 Bb3 G3 D4 G3 Bb3 G3', 0.02, 0.026); ost(11, 12.7, 'A3 A3 C#4 A3 E4 A3 C#4 A3', 0.026, 0.034);
    ost(13, 15, 'D4 D4 F4 D4 A4 D4 F4 D4', 0.026, 0.026); ost(15, 17, 'D4 D4 F4 D4 Bb4 D4 F4 D4', 0.026, 0.03);
    ost(21, 23, 'D4 D4 F4 D4 A4 D4 F4 D4', 0.028, 0.028); ost(23, 25, 'D4 D4 F4 D4 Bb4 D4 F4 D4', 0.028, 0.03); ost(25, 27, 'D4 D4 G4 D4 Bb4 D4 G4 D4', 0.03, 0.034);
    ost(27, 27.75, 'E4 A4 C#5 E5 A4 C#5', 0.034, 0.04);
    for (const [t0, t1] of [[13, 17], [21, 27]]) ost(t0, t1, 'D3 D3 D3 D3 D3 D3 D3 D3', 0.012, 0.014);
    // tambours : la montée vers le portail, puis le silence d'un instant avant l'arrivée
    for (const [t, v, g] of [[9, 0.6, 1], [10, 0.45, 0], [11, 0.65, 1], [11.5, 0.45, 0], [12, 0.55, 1], [12.25, 0.45, 0], [12.5, 0.6, 0], [12.625, 0.55, 0]]) aj(t, (at) => taiko(at, v, !!g));
    for (let t = 12, i = 0; t < 12.7; t += 0.0625, i++) aj(t, (at) => tom(at, 170 - i * 6, 0.18 + i * 0.02));
    aj(11.62, (at) => inverse(at, 1.1, 0.16));
    aj(11.5, (at) => montee(at, 1.22, 0.6));
    // rythme de combat (une mesure de quatre temps) : grosse frappe aux temps 1 et 3, caisse au temps 3
    const rythme = (b, fin) => {
      for (const [o, v, g] of [[0, 0.75, 1], [0.75, 0.4, 0], [1, 0.6, 1], [1.25, 0.35, 0], [1.75, 0.4, 0]]) aj(b + o, (at) => taiko(at, v, !!g));
      aj(b + 1, (at) => frappe(at, 0.32));
      if (fin) for (let i = 0; i < 4; i++) aj(b + 1.5 + i * 0.125, (at) => tom(at, 150 - i * 12, 0.22 + i * 0.03));
      for (let i = 0; i < 8; i++) aj(b + i * 0.25 + 0.125, (at) => charley(at, 0.025, false));
    };
    rythme(13, false); rythme(15, true); rythme(21, false); rythme(23, true); rythme(25, false);
    aj(13, (at) => { braam(at, noteMidi('D2'), 0.9, 0.12); crash(at, 0.16); });
    aj(21, (at) => { crash(at, 0.14); taiko(at, 0.8, true); });
    // le thème aux cuivres
    const cuiv = (v, oct) => (at, m, d) => { cuivre(at, m, d, v); if (oct) cuivre(at, m - 12, d, v * 0.55); };
    phrase(aj, 13, 'D4:.75 A4:.25 D5:2 C5:.5 A4:.5 Bb4:1.5 A4:.5 G4:1 F4:.5 G4:.5', cuiv(0.05, false));
    aj(17, (at) => { for (const m of acc('A3 C#4 E4 A4')) cuivre(at, m, 0.5, 0.045); braam(at, noteMidi('A1'), 0.45, 0.13); taiko(at, 0.9, true); crash(at, 0.18); });
    // le ralenti : le souffle à l'envers ramène le combat, roulement de caisse
    aj(19.62, (at) => inverse(at, 1.13, 0.2));
    for (let t = 20.25, i = 0; t < 21; t += 0.0625, i++) aj(t, (at) => frappe(at, 0.06 + i * 0.017));
    phrase(aj, 21, 'D4:.75 A4:.25 D5:2 C5:.5 D5:.5 F5:1.5 E5:.5 D5:1 C5:.5 Bb4:.5 Bb4:1.5 C5:.5 D5:1 E5:.5 F5:.5 E5:.5 A5:1', cuiv(0.05, true));
    // la caméra s'élève : roulement, montée, puis coupure juste avant le titre
    for (let t = 25, i = 0; t < 27.75; t += (t < 26 ? 0.25 : 0.125), i++) aj(t, (at) => frappe(at, 0.08 + i * 0.012));
    aj(25.75, (at) => montee(at, 2, 0.8));
    for (let i = 0; i < 6; i++) aj(27 + i * 0.125, (at) => taiko(at, 0.4 + i * 0.07, i % 2 === 0));
    // le titre : ré majeur
    aj(28, (at) => { for (const m of acc('D3 A3 D4 F#4 A4 D5')) cuivre(at, m, 2.6, 0.04); braam(at, noteMidi('D2'), 2.6, 0.15); taiko(at, 1, true); crash(at, 0.22); });
    aj(30, (at) => taiko(at, 0.45, true));
    aj(31, (at) => { for (const m of acc('Bb3 D4 F4 Bb4')) cuivre(at, m, 1.8, 0.022); taiko(at, 0.5, true); });
    aj(33, (at) => { for (const m of acc('D4 F#4 A4 D5')) cuivre(at, m, 1.6, 0.026); taiko(at, 0.6, true); crash(at, 0.1); });
    phrase(aj, 29, 'D5:1 A5:1 D6:3', (at, m, d) => cloche(at, m, 3, 0.06));
    phrase(aj, 33, 'A5:1 D6:1 F#6:4', (at, m, d) => cloche(at, m, 3, 0.055));
  }


  // --- Branchements ----------------------------------------------------------------------------------
  // Réponse de la réverbération : bruit stéréo qui s'éteint en s'assourdissant (salle immense), sans
  // premières réflexions.
  function reponseSalle(a, duree, canaux) {
    const n = Math.floor(a.sampleRate * duree), b = a.createBuffer(canaux, n, a.sampleRate), pre = Math.floor(a.sampleRate * 0.02);
    const k = Math.exp(Math.log(0.001) / (n - pre));
    for (let c = 0; c < canaux; c++) {
      const d = b.getChannelData(c);
      let s = 9876 + c * 4321, f = 0, e = 1;
      for (let i = pre; i < n; i++) {
        s = (s * 1103515245 + 12345) >>> 0;
        const x = (s / 4294967296) * 2 - 1, u = (i - pre) / (n - pre);
        f += (x - f) * (0.85 - 0.7 * u);
        d[i] = f * e; e *= k;
      }
    }
    return b;
  }
  function courbeSaturee() {
    if (COURBE) return COURBE;
    const c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; c[i] = Math.tanh(x * 3) / Math.tanh(3); }
    return (COURBE = c);
  }
  // Canaux : [filtre, fréquence, résonance, place, réverbération, écho, saturé]
  const CANAUX = {
    nappe: ['lowpass', 2200, 0.6, 0, 0.55, 0], nappeG: ['lowpass', 2200, 0.6, -0.6, 0.55, 0], nappeD: ['lowpass', 2200, 0.6, 0.6, 0.55, 0],
    grave: ['lowpass', 220, 0.6, 0, 0, 0], choeurG: ['choeur', 0, 0, -0.35, 0.9, 0], choeurD: ['choeur', 0, 0, 0.35, 0.9, 0],
    cuivre: [null, 0, 0, 0.05, 0.4, 0], cordesG: ['lowpass', 3000, 0.5, -0.45, 0.35, 0], cordesD: ['lowpass', 3000, 0.5, 0.45, 0.35, 0],
    cloche: [null, 0, 0, 0.15, 0.85, 0.45], braam: ['lowpass', 2600, 0.6, 0, 0.45, 0, 1],
    percu: [null, 0, 0, 0, 0.32, 0], tom: [null, 0, 0, 0.25, 0.3, 0], frappe: [null, 0, 0, 0, 0.6, 0],
    charley: ['highpass', 6500, 0.7, 0.3, 0.12, 0], crash: [null, 0, 0, -0.2, 0.45, 0],
  };
  const FORMANTS = [[730, 1, 8], [1090, 0.55, 10], [2440, 0.22, 12]];
  function canal(nom) {
    if (S.canaux[nom]) return S.canaux[nom];
    const a = A, o = CANAUX[nom], entree = a.createGain();
    let n = entree;
    if (o[6]) { const w = a.createWaveShaper(); w.curve = courbeSaturee(); w.oversample = '2x'; n.connect(w); n = w; }
    if (o[0] === 'choeur') {
      const somme = a.createGain();
      for (const [f, v, q] of FORMANTS) { const b = a.createBiquadFilter(), gv = a.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; gv.gain.value = v * 4; n.connect(b); b.connect(gv); gv.connect(somme); }
      n = somme;
    } else if (o[0]) {
      const f = a.createBiquadFilter(); f.type = o[0]; f.frequency.value = o[1]; f.Q.value = o[2]; n.connect(f); n = f;
    }
    if (o[3] && a.createStereoPanner) { const p = a.createStereoPanner(); p.pan.value = o[3]; n.connect(p); n = p; }
    n.connect(S.mus);
    if (o[4]) { const e = a.createGain(); e.gain.value = o[4]; n.connect(e); e.connect(S.rev); }
    if (o[5]) { const e = a.createGain(); e.gain.value = o[5]; n.connect(e); e.connect(S.envoi); }
    return (S.canaux[nom] = entree);
  }
  function son1(type, f, at, env, vol, dest, o) {
    const a = A, s = a.createOscillator(), g = a.createGain(), fin = at + env[0] + env[1] + env[2];
    s.type = type; s.frequency.value = f;
    if (o) {
      if (o.det) s.detune.value = o.det;
      if (o.vib) S.vib.connect(s.detune);
      if (o.de) { s.frequency.setValueAtTime(o.de, at); s.frequency.exponentialRampToValueAtTime(f, at + (o.glisse || 0.06)); }
    }
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + env[0]);
    g.gain.setValueAtTime(vol, at + env[0] + env[1]); g.gain.exponentialRampToValueAtTime(0.0001, fin);
    s.connect(g); g.connect(dest);
    s.start(at); s.stop(fin + 0.05);
    return s;
  }
  function bruitLong(at, duree, vol, type, f0, f1, q, dest, monte) {
    const a = A, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = BRUIT; s.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f0, at); fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + duree); fl.Q.value = q;
    if (monte) { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + duree * 0.92); g.gain.exponentialRampToValueAtTime(0.0001, at + duree + 0.08); }
    else { g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + duree); }
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(at, hasard() * 0.5); s.stop(at + duree + 0.1);
    return g;
  }
  function souffle(at, env, vol, type, f0, f1, q, dest) {
    const a = A, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain(), fin = at + env[0] + env[1] + env[2];
    s.buffer = BRUIT; s.loop = true;
    fl.type = type; fl.frequency.setValueAtTime(f0, at); if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(f1, fin); fl.Q.value = q;
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + Math.max(0.002, env[0]));
    g.gain.setValueAtTime(vol, at + Math.max(0.002, env[0]) + env[1]); g.gain.exponentialRampToValueAtTime(0.0001, fin);
    s.connect(fl); fl.connect(g); g.connect(dest);
    s.start(at, hasard() * 0.5); s.stop(fin + 0.05);
  }
  function nappe(at, notes, duree, vol, att, rel) {
    const ten = Math.max(0.02, duree - att);
    for (const m of notes) {
      son1('sawtooth', hz(m), at, [att, ten, rel], vol, canal('nappeG'), { det: -11 });
      son1('sawtooth', hz(m), at, [att, ten, rel], vol, canal('nappeD'), { det: 10 });
      son1('triangle', hz(m), at, [att, ten, rel], vol * 0.9, canal('nappe'));
    }
  }
  function grave(at, m, duree, vol, att, rel) {
    son1('sine', hz(m), at, [att, Math.max(0.02, duree - att), rel], vol, canal('grave'));
    son1('triangle', hz(m + 12), at, [att, Math.max(0.02, duree - att), rel], vol * 0.35, canal('grave'));
  }
  function choeur(at, notes, duree, vol, att, rel) {
    const ten = Math.max(0.02, duree - att);
    for (const m of notes) {
      son1('sawtooth', hz(m), at, [att, ten, rel], vol, canal('choeurG'), { det: -7, vib: 1 });
      son1('sawtooth', hz(m), at, [att, ten, rel], vol, canal('choeurD'), { det: 8, vib: 1 });
    }
  }
  function cuivre(at, m, duree, vol) {
    const a = A, f = a.createBiquadFilter(), g = a.createGain(), fin = at + Math.max(0.26, duree) + 0.35;
    f.type = 'lowpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(240, at); f.frequency.exponentialRampToValueAtTime(2700, at + 0.07); f.frequency.exponentialRampToValueAtTime(1350, at + 0.45);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.03); g.gain.linearRampToValueAtTime(vol * 0.78, at + 0.25);
    g.gain.setValueAtTime(vol * 0.78, at + Math.max(0.26, duree)); g.gain.exponentialRampToValueAtTime(0.0001, fin);
    f.connect(g); g.connect(canal('cuivre'));
    for (const d of [-8, 0, 8]) {
      const s = a.createOscillator();
      s.type = 'sawtooth'; s.frequency.value = hz(m);
      s.detune.setValueAtTime(d - 35, at); s.detune.linearRampToValueAtTime(d, at + 0.06);
      S.vib.connect(s.detune);
      s.connect(f); s.start(at); s.stop(fin + 0.05);
    }
  }
  function cordes(at, m, vol) {
    son1('sawtooth', hz(m), at, [0.004, 0.02, 0.13], vol, canal('cordesG'), { det: -9 });
    son1('sawtooth', hz(m), at, [0.004, 0.02, 0.13], vol, canal('cordesD'), { det: 9 });
  }
  function cloche(at, m, duree, vol) {
    const a = A, f = hz(m), c = a.createOscillator(), mo = a.createOscillator(), mg = a.createGain(), g = a.createGain();
    c.frequency.value = f; mo.frequency.value = f * 3.5;
    mg.gain.setValueAtTime(f * 2, at); mg.gain.exponentialRampToValueAtTime(f * 0.04, at + duree * 0.6);
    mo.connect(mg); mg.connect(c.frequency);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + duree);
    c.connect(g); g.connect(canal('cloche'));
    c.start(at); mo.start(at); c.stop(at + duree + 0.05); mo.stop(at + duree + 0.05);
  }
  function braam(at, m, duree, vol) {
    const a = A, f = a.createBiquadFilter(), g = a.createGain(), fin = at + duree + 1.3;
    f.type = 'lowpass'; f.Q.value = 2.4;
    f.frequency.setValueAtTime(150, at); f.frequency.exponentialRampToValueAtTime(1500, at + 0.32); f.frequency.exponentialRampToValueAtTime(380, at + duree + 0.6);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.05); g.gain.setValueAtTime(vol, at + duree); g.gain.exponentialRampToValueAtTime(0.0001, fin);
    f.connect(g); g.connect(canal('braam'));
    for (const [k, d] of [[0, -14], [0, 7], [12, -5], [12, 12], [-12, 0]]) { const s = a.createOscillator(); s.type = 'sawtooth'; s.frequency.value = hz(m + k); s.detune.value = d; s.connect(f); s.start(at); s.stop(fin + 0.05); }
    son1('sine', hz(m - 12), at, [0.04, duree, 1.2], vol * 2.4, canal('grave'));
  }
  function taiko(at, vol, gros) {
    const a = A, s = a.createOscillator(), g = a.createGain(), f0 = gros ? 62 : 96, fin = at + (gros ? 1.3 : 0.75);
    s.frequency.setValueAtTime(f0 * 1.7, at); s.frequency.exponentialRampToValueAtTime(f0, at + 0.035); s.frequency.exponentialRampToValueAtTime(f0 * 0.62, fin);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, fin);
    s.connect(g); g.connect(canal('percu')); s.start(at); s.stop(fin + 0.05);
    souffle(at, [0.002, 0, 0.14], vol * 0.45, 'lowpass', 1100, 300, 0.8, canal('percu'));
  }
  function tom(at, f0, vol) {
    const a = A, s = a.createOscillator(), g = a.createGain();
    s.frequency.setValueAtTime(f0 * 1.5, at); s.frequency.exponentialRampToValueAtTime(f0, at + 0.03); s.frequency.exponentialRampToValueAtTime(f0 * 0.7, at + 0.42);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.42);
    s.connect(g); g.connect(canal('tom')); s.start(at); s.stop(at + 0.47);
    souffle(at, [0.002, 0, 0.07], vol * 0.3, 'bandpass', f0 * 5, f0 * 3, 1, canal('tom'));
  }
  function frappe(at, vol) {
    souffle(at, [0.002, 0.04, 0.22], vol, 'bandpass', 2000, 1400, 0.6, canal('frappe'));
    son1('triangle', 180, at, [0.002, 0.01, 0.1], vol * 0.7, canal('frappe'));
  }
  function charley(at, vol, ouvert) { souffle(at, [0.001, 0, ouvert ? 0.2 : 0.035], vol, 'highpass', 8200, 8200, 0.7, canal('charley')); }
  function crash(at, vol) {
    souffle(at, [0.002, 0, 2.6], vol, 'highpass', 5200, 3600, 0.5, canal('crash'));
    souffle(at, [0.002, 0, 1.1], vol * 0.6, 'bandpass', 9000, 7000, 1.2, canal('crash'));
  }
  function inverse(at, duree, vol) { souffle(at, [duree, 0, 0.025], vol, 'highpass', 1400, 7000, 0.6, canal('crash')); }
  function montee(at, duree, fort) {
    bruitLong(at, duree, 0.16 * fort, 'bandpass', 300, 7000, 2.2, canal('crash'), true);
    const a = A, o = a.createOscillator(), g = a.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(110, at); o.frequency.exponentialRampToValueAtTime(880, at + duree);
    g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.03 * fort, at + duree * 0.95); g.gain.exponentialRampToValueAtTime(0.0001, at + duree + 0.05);
    o.connect(g); g.connect(canal('crash')); o.start(at); o.stop(at + duree + 0.1);
  }

  // --- Chaîne de la musique et calcul ----------------------------------------------------------------
  // canaux → mus → filtre (fermé pendant le ralenti) → colle (compresseur doux) → niveau (fader) → dest ;
  // la réverbération et l'écho rentrent avant le filtre ; vibrato commun des cuivres et du chœur.
  function chaine(dest) {
    const a = A, g = (v) => { const n = a.createGain(); n.gain.value = v; return n; };
    const mus = g(1), niveau = g(gainDb(NIVEAUX[0][1])), rev = g(1), envoi = g(1);
    const filtre = a.createBiquadFilter(), colle = a.createDynamicsCompressor();
    filtre.type = 'lowpass'; filtre.frequency.value = 18000; filtre.Q.value = 0.7;
    colle.threshold.value = -14; colle.knee.value = 10; colle.ratio.value = 3; colle.attack.value = 0.01; colle.release.value = 0.25;
    mus.connect(filtre); filtre.connect(colle); colle.connect(niveau); niveau.connect(dest);
    // réverbération à convolution (salle de 3,4 s, stéréo)
    const conv = a.createConvolver(), retourRev = g(0.5);
    conv.buffer = reponseSalle(a, 3.4, 2); rev.connect(conv); conv.connect(retourRev); retourRev.connect(filtre);
    // écho en croche pointée, assourdi à chaque retour, renvoyé aussi dans la réverbération
    const retard = a.createDelay(1), retour = g(0.34), lp = a.createBiquadFilter(), versRev = g(0.3);
    retard.delayTime.value = 0.375; lp.type = 'lowpass'; lp.frequency.value = 3000;
    envoi.connect(retard); retard.connect(lp); lp.connect(retour); retour.connect(retard); lp.connect(filtre); lp.connect(versRev); versRev.connect(rev);
    const vib = a.createOscillator(), vibG = g(9);
    vib.frequency.value = 5.2; vib.connect(vibG); vib.start(0); vib.stop(60);
    return { filtre, mus, niveau, rev, envoi, vib: vibG, canaux: {} };
  }
  // Calcule toute la musique sur le contexte a (un OfflineAudioContext), à partir de 0 s, vers dest.
  window.AV_MUSIQUE_CINE = function (a, dest) {
    A = a; COURBE = null; graine = 20261225;
    // bruit blanc d'une seconde, fabriqué comme celui du jeu (jeu/10-son.js)
    const n = a.sampleRate;
    BRUIT = a.createBuffer(1, n, n);
    const d = BRUIT.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
    S = chaine(dest);
    const L = [];
    const aj = (t, f) => L.push([t, f]);
    partition(aj);
    // ralenti : le filtre se ferme, puis se rouvre juste avant la reprise
    aj(RALENTI[0], (at) => { const f = S.filtre.frequency; f.cancelScheduledValues(at); f.setTargetAtTime(360, at, 0.07); });
    aj(RALENTI[1] - 0.1, (at) => { const f = S.filtre.frequency; f.cancelScheduledValues(at); f.setTargetAtTime(18000, at, 0.12); });
    for (const [t, db, tau] of NIVEAUX) if (t > 0) aj(t, (at) => S.niveau.gain.setTargetAtTime(gainDb(db), at, tau));
    L.sort((x, y) => x[0] - y[0]);
    for (const [t, f] of L) f(t);
  };
})();
