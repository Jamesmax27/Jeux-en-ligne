  // =============================================================================================
  // Sons, tous fabriqués ici (Web Audio) : rayon, boule, rebond, explosion, coup au but, élimination,
  // sauts, tremplin, portail, bonus, annonces, compte à rebours. Rien n'est chargé.
  // =============================================================================================
  const AUDIO = { ctx: null, maitre: null, bruit: null, derniers: {} };
  function demarrerSon() {
    if (window.JEL_APERCU || window.JEL_AFFICHE) return;
    if (AUDIO.ctx) { if (AUDIO.ctx.state === 'suspended') AUDIO.ctx.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try {
      AUDIO.ctx = new C();
      AUDIO.maitre = AUDIO.ctx.createGain();
      AUDIO.maitre.gain.value = P.op.son ? 0.55 : 0;
      const comp = AUDIO.ctx.createDynamicsCompressor();
      AUDIO.maitre.connect(comp); comp.connect(AUDIO.ctx.destination);
      const n = AUDIO.ctx.sampleRate;
      AUDIO.bruit = AUDIO.ctx.createBuffer(1, n, n);
      const d = AUDIO.bruit.getChannelData(0);
      let s = 12345;
      for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
    } catch (e) { AUDIO.ctx = null; }
  }
  function reglerSon() { if (AUDIO.maitre) AUDIO.maitre.gain.value = P.op.son ? 0.55 : 0; }

  // Petits outils : oscillateur avec enveloppe, bruit filtré.
  function osc(type, f0, f1, t0, duree, vol, dest) {
    const a = AUDIO.ctx, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + duree);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    o.connect(g); g.connect(dest || AUDIO.maitre);
    o.start(t0); o.stop(t0 + duree + 0.02);
  }
  function bruit(t0, duree, vol, filtre, f0, f1, q, dest) {
    const a = AUDIO.ctx, s = a.createBufferSource(), fl = a.createBiquadFilter(), g = a.createGain();
    s.buffer = AUDIO.bruit; fl.type = filtre; fl.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) fl.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + duree);
    fl.Q.value = q || 0.8;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duree);
    s.connect(fl); fl.connect(g); g.connect(dest || AUDIO.maitre);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + duree + 0.02);
  }
  // Volume selon la distance à la caméra (sons du monde).
  function volDistance(x, y, z) {
    if (x === undefined) return 1;
    const d = Math.hypot(x - CAM.x, y - CAM.y, z - CAM.z);
    return borne(1.15 - d / 45, 0, 1);
  }

  function jouerSon(nom, x, y, z, k) {
    const a = AUDIO.ctx;
    if (!a || !P.op.son || window.JEL_APERCU || window.JEL_AFFICHE) return;
    const v = volDistance(x, y, z);
    if (v <= 0.02) return;
    const t = a.currentTime;
    // pas plus d'un même son toutes les 30 ms
    if (AUDIO.derniers[nom] && t - AUDIO.derniers[nom] < 0.03) return;
    AUDIO.derniers[nom] = t;
    switch (nom) {
      case 'clic': osc('triangle', 900, 1300, t, 0.05, 0.12); break;
      case 'rayon':
        osc('sawtooth', 2400, 340, t, 0.22, 0.22 * v); osc('square', 1200, 160, t, 0.18, 0.08 * v);
        bruit(t, 0.12, 0.18 * v, 'highpass', 3000, 1200, 1); break;
      case 'rayonLoin': osc('sawtooth', 1800, 300, t, 0.18, 0.14 * v); break;
      case 'boule': osc('sine', 180, 520, t, 0.25, 0.35 * v); osc('triangle', 90, 260, t, 0.3, 0.18 * v); bruit(t, 0.2, 0.08 * v, 'bandpass', 600, 1800, 2); break;
      case 'rebond': osc('sine', 760, 1040, t, 0.08, 0.18 * v); break;
      case 'explosion':
        bruit(t, 0.7, 0.55 * v, 'lowpass', 2400, 120, 0.7); osc('sine', 120, 38, t, 0.6, 0.5 * v);
        bruit(t, 0.25, 0.25 * v, 'bandpass', 1600, 400, 1.5); break;
      case 'touche': osc('square', 1850, 1850, t, 0.05, 0.12); osc('sine', 2800, 2600, t + 0.01, 0.05, 0.08); break;
      case 'tete': osc('square', 2400, 2400, t, 0.05, 0.14); osc('sine', 3600, 3300, t + 0.04, 0.12, 0.12); break;
      case 'aie': bruit(t, 0.16, 0.3, 'lowpass', 900, 300, 0.8); osc('sine', 140, 80, t, 0.18, 0.3); break;
      case 'protege': osc('sine', 1400, 900, t, 0.12, 0.12); break;
      case 'elim': osc('sawtooth', 220, 880, t, 0.16, 0.18); osc('square', 660, 1320, t + 0.08, 0.14, 0.12); osc('sine', 1760, 1760, t + 0.16, 0.18, 0.1); break;
      case 'mort': osc('sawtooth', 300, 50, t, 0.8, 0.3); bruit(t, 0.6, 0.25, 'lowpass', 1200, 100, 0.6); break;
      case 'desintegration': bruit(t, 0.5, 0.3 * v, 'bandpass', 3000, 300, 1.2); osc('triangle', 900, 120, t, 0.45, 0.15 * v); break;
      case 'saut': osc('sine', 260, 420, t, 0.09, 0.12 * v); bruit(t, 0.08, 0.06 * v, 'highpass', 2000, 2000, 0.6); break;
      case 'double': osc('sine', 380, 760, t, 0.12, 0.14 * v); bruit(t, 0.12, 0.08 * v, 'bandpass', 2500, 5000, 1); break;
      case 'atterrir': bruit(t, 0.09, 0.12 * v, 'lowpass', 600, 200, 0.7); break;
      case 'tremplin': osc('sine', 140, 900, t, 0.35, 0.3 * v); osc('triangle', 280, 1800, t, 0.3, 0.12 * v); break;
      case 'portail': osc('sine', 600, 2400, t, 0.3, 0.2 * v); osc('sine', 2400, 600, t + 0.12, 0.3, 0.14 * v); bruit(t, 0.4, 0.08 * v, 'bandpass', 4000, 800, 3); break;
      case 'objet': osc('triangle', 660, 660, t, 0.08, 0.16); osc('triangle', 990, 990, t + 0.07, 0.12, 0.16); break;
      case 'bonus': [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, t + i * 0.06, 0.16, 0.16)); break;
      case 'apparition': osc('sine', 200, 1200, t, 0.4, 0.14 * v); bruit(t, 0.35, 0.06 * v, 'bandpass', 1500, 6000, 4); break;
      case 'bip': osc('square', 880, 880, t, 0.09, 0.14); break;
      case 'go': osc('square', 1320, 1320, t, 0.3, 0.18); osc('sawtooth', 660, 660, t, 0.3, 0.08); break;
      case 'annonce': osc('sawtooth', 110, 110, t, 0.5, 0.12); osc('square', 220, 330, t, 0.35, 0.1); osc('sine', 880, 1320, t + 0.05, 0.4, 0.1); break;
      case 'drapeau': [392, 523, 659].forEach((f, i) => osc('sawtooth', f, f, t + i * 0.09, 0.2, 0.12)); break;
      case 'zone': osc('triangle', 440, 880, t, 0.3, 0.16); osc('sine', 1320, 1320, t + 0.15, 0.25, 0.1); break;
      case 'alerte': osc('square', 520, 380, t, 0.25, 0.14); osc('square', 520, 380, t + 0.3, 0.25, 0.14); break;
      case 'victoire': [523, 659, 784, 1047, 1319].forEach((f, i) => osc('sawtooth', f, f, t + i * 0.11, 0.3, 0.11)); break;
      case 'defaite': [392, 330, 262, 196].forEach((f, i) => osc('triangle', f, f, t + i * 0.16, 0.34, 0.14)); break;
      case 'etoile': osc('sine', 1568, 2093, t, 0.25, 0.15); break;
      case 'vide': osc('sine', 600, 60, t, 1.1, 0.25); break;
    }
  }
