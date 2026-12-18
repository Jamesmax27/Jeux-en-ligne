
  // --- Sons (Web Audio, fabriqués à la volée : aucun fichier) ---------------------------------
  const AUDIO = { ctx: null, maitre: null, bruit: null, grondement: null };
  function audioPret() {
    if (AUDIO.ctx || window.JEL_APERCU || window.JEL_AFFICHE) { if (AUDIO.ctx && AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      AUDIO.ctx = new AC();
      AUDIO.maitre = AUDIO.ctx.createGain();
      AUDIO.maitre.gain.value = muet ? 0 : 0.8;
      AUDIO.maitre.connect(AUDIO.ctx.destination);
      const n = AUDIO.ctx.sampleRate;
      const b = AUDIO.ctx.createBuffer(1, n, n), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      AUDIO.bruit = b;
    } catch (e) { AUDIO.ctx = null; }
  }
  function majSon() {
    if (AUDIO.maitre) AUDIO.maitre.gain.value = muet ? 0 : 0.8;
    for (const b of document.querySelectorAll('.bouton-son')) {
      b.innerHTML = muet
        ? '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8q3 4 0 8M18.5 5.5q5 6.5 0 13" stroke="currentColor" stroke-width="2" fill="none"/></svg>';
      b.setAttribute('aria-pressed', muet ? 'true' : 'false');
    }
  }
  function basculerSon() { muet = !muet; majSon(); enregistrer(); if (!muet) SON.clic(); }

  // Une note simple : type d'onde, fréquence de départ et d'arrivée, durée, volume.
  function note(type, f0, f1, duree, vol, retard) {
    const A = AUDIO.ctx;
    if (!A || muet) return;
    const t0 = A.currentTime + (retard || 0);
    const o = A.createOscillator(), g = A.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + duree);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    o.connect(g); g.connect(AUDIO.maitre);
    o.start(t0); o.stop(t0 + duree + 0.05);
  }
  // Un souffle de bruit filtré (explosion, plouf, vent).
  function souffleBruit(filtre, f0, f1, duree, vol, retard) {
    const A = AUDIO.ctx;
    if (!A || muet || !AUDIO.bruit) return;
    const t0 = A.currentTime + (retard || 0);
    const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
    s.buffer = AUDIO.bruit;
    f.type = filtre; f.frequency.setValueAtTime(f0, t0); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + duree);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    s.connect(f); f.connect(g); g.connect(AUDIO.maitre);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + duree + 0.05);
  }

  const SON = {
    clic() { note('triangle', 660, 880, 0.07, 0.12); },
    ramasse() { note('square', 520, 1040, 0.09, 0.09); note('triangle', 1040, 1400, 0.08, 0.08, 0.06); },
    lance() { souffleBruit('bandpass', 900, 2600, 0.22, 0.25); note('triangle', 300, 600, 0.14, 0.08); },
    siffle(duree) { note('sine', 1500, 600, duree, 0.05); },
    boum(fort, loin) {
      const v = (fort ? 1 : 0.75) * (loin ? 0.35 : 1);
      souffleBruit('lowpass', 2400, 120, fort ? 0.9 : 0.65, 0.9 * v);
      note('sine', fort ? 110 : 140, 38, fort ? 0.7 : 0.5, 0.7 * v);
    },
    souffle() { souffleBruit('bandpass', 400, 1200, 0.25, 0.25); },
    plouf() { souffleBruit('lowpass', 1600, 200, 0.5, 0.5); note('sine', 420, 140, 0.35, 0.25); note('sine', 260, 520, 0.2, 0.15, 0.25); },
    grondement() { souffleBruit('lowpass', 180, 60, 2.2, 0.7); note('sawtooth', 48, 36, 2, 0.12); },
    fissure() { souffleBruit('highpass', 3000, 1400, 0.18, 0.2); note('square', 180, 90, 0.12, 0.06); },
    tic() { note('square', 880, 880, 0.08, 0.1); },
    partez() { note('square', 660, 660, 0.12, 0.12); note('square', 990, 990, 0.3, 0.13, 0.12); },
    victoire() { [523, 659, 784, 1047].forEach((f, i) => note('triangle', f, f, 0.28, 0.16, i * 0.12)); },
    defaite() { [392, 330, 262].forEach((f, i) => note('triangle', f, f * 0.98, 0.3, 0.13, i * 0.16)); },
    fumerolle() { souffleBruit('bandpass', 700, 300, 0.4, 0.07); },
    arrive() { note('triangle', 784, 1175, 0.16, 0.12); },
  };
