/*
 * 24-effets : petites particules du rendu (explosions, fumée, étincelles, débris, éclats de glace,
 * confettis, ondes). Purement visuel : rien ici ne touche la simulation. Coordonnées du monde (px).
 */
(function () {
  'use strict';
  var RR = window.RR, TAU = Math.PI * 2, MAX = 420;
  var liste = [];
  function hasard(a, b) { return a + Math.random() * (b - a); }

  function ajouter(p) {
    p.m = p.v;
    if (liste.length >= MAX) liste.splice(0, liste.length - MAX + 1);
    liste.push(p);
    return p;
  }

  function explosion(x, y, taille, co) {
    taille = taille || 1;
    ajouter({ t: 'flash', x: x, y: y, r: 70 * taille, v: 0.18 });
    ajouter({ t: 'onde', x: x, y: y, r: 10, vr: 260 * taille, v: 0.35, c: 'rgba(255,230,160,' });
    for (var i = 0; i < 14 * taille; i++) {
      var a = Math.random() * TAU, s = hasard(40, 190) * taille;
      ajouter({ t: 'feu', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, r: hasard(8, 18) * taille, v: hasard(0.35, 0.7), gr: -60 });
    }
    for (var j = 0; j < 8 * taille; j++) {
      var b = Math.random() * TAU, u = hasard(20, 80);
      ajouter({ t: 'fumee', x: x + Math.cos(b) * 10, y: y + Math.sin(b) * 10, vx: Math.cos(b) * u, vy: Math.sin(b) * u - 40, r: hasard(10, 20) * taille, v: hasard(0.8, 1.5), gr: -30 });
    }
    etincelles(x, y, 12 * taille, '#ffe9a0');
    if (co) for (var k = 0; k < 7; k++) {
      var d = Math.random() * TAU, w = hasard(80, 260);
      ajouter({ t: 'debris', x: x, y: y, vx: Math.cos(d) * w, vy: Math.sin(d) * w - 120, r: hasard(3, 7), v: hasard(1, 1.8), gr: 520, rot: Math.random() * TAU, vrot: hasard(-12, 12), c: k % 3 ? co.c : '#3a3f4a' });
    }
    if (co) ajouter({ t: 'pale', x: x, y: y - 14, vx: hasard(-90, 90), vy: -220, r: 26, v: 1.6, gr: 480, rot: 0, vrot: hasard(14, 22) });
  }
  function etincelles(x, y, n, couleur, ax, ay) {
    for (var i = 0; i < n; i++) {
      var a = ax !== undefined ? Math.atan2(ay, ax) + hasard(-1.1, 1.1) : Math.random() * TAU, s = hasard(90, 320);
      ajouter({ t: 'etincelle', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 1.6, v: hasard(0.15, 0.4), gr: 400, c: couleur || '#ffe9a0' });
    }
  }
  function poussiere(x, y, couleur) {
    for (var i = 0; i < 7; i++) {
      var a = Math.random() * TAU, s = hasard(20, 80);
      ajouter({ t: 'fumee', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: hasard(5, 10), v: hasard(0.4, 0.8), gr: 0, c: couleur || 'rgba(200,190,180,' });
    }
  }
  function fumee(x, y, sombre) {
    ajouter({ t: 'fumee', x: x + hasard(-4, 4), y: y, vx: hasard(-15, 15), vy: hasard(-50, -25), r: hasard(5, 9), v: hasard(0.6, 1.1), gr: -10, c: sombre ? 'rgba(60,60,70,' : 'rgba(210,210,220,' });
  }
  function eclats(x, y, couleur) {
    for (var i = 0; i < 12; i++) {
      var a = -Math.PI / 2 + hasard(-1.4, 1.4), s = hasard(60, 220);
      ajouter({ t: 'eclat', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: hasard(3, 7), v: hasard(0.6, 1.1), gr: 600, rot: Math.random() * TAU, vrot: hasard(-15, 15), c: couleur || '#dff4ff' });
    }
  }
  function confettis(x, y) {
    var c = ['#ff5a6e', '#ffc93c', '#4ecb71', '#4aa8ff', '#b46bff', '#fff4dc'];
    for (var i = 0; i < 22; i++) {
      var a = Math.random() * TAU, s = hasard(60, 220);
      ajouter({ t: 'confetti', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, r: hasard(3, 5), v: hasard(0.8, 1.4), gr: 260, rot: Math.random() * TAU, vrot: hasard(-14, 14), c: c[i % c.length] });
    }
  }
  function onde(x, y, r, couleur) { ajouter({ t: 'onde', x: x, y: y, r: r || 10, vr: 180, v: 0.4, c: couleur || 'rgba(255,240,180,' }); }
  function flamme(x, y, vx, vy) {
    ajouter({ t: 'feu', x: x, y: y, vx: vx + hasard(-20, 20), vy: vy + hasard(-20, 20), r: hasard(3, 6), v: hasard(0.15, 0.3), gr: 0 });
    ajouter({ t: 'fumee', x: x, y: y, vx: hasard(-10, 10), vy: hasard(-20, 0), r: hasard(4, 7), v: hasard(0.5, 0.9), gr: -15, c: 'rgba(200,200,210,' });
  }

  function avancer(dt) {
    var garde = [];
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i];
      p.v -= dt;
      if (p.v <= 0) continue;
      if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.gr || 0) * dt; p.vx *= 1 - Math.min(1, dt * (p.t === 'fumee' ? 1.6 : 0.6)); }
      if (p.vrot) p.rot += p.vrot * dt;
      if (p.t === 'onde') p.r += p.vr * dt;
      garde.push(p);
    }
    liste = garde;
  }

  function dessiner(g, x0, y0, x1, y1) {
    for (var i = 0; i < liste.length; i++) {
      var p = liste[i], f = p.v / p.m;
      if (p.x < x0 - 80 || p.x > x1 + 80 || p.y < y0 - 80 || p.y > y1 + 80) continue;
      if (p.t === 'feu') {
        var r = p.r * (0.5 + f * 0.7);
        g.fillStyle = f > 0.65 ? '#fff3b0' : f > 0.4 ? '#ffb02e' : f > 0.2 ? '#ff6a1a' : 'rgba(120,40,20,.7)';
        g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
      } else if (p.t === 'fumee') {
        g.fillStyle = (p.c || 'rgba(90,90,100,') + (f * 0.55).toFixed(3) + ')';
        g.beginPath(); g.arc(p.x, p.y, p.r * (1.8 - f), 0, TAU); g.fill();
      } else if (p.t === 'etincelle') {
        g.strokeStyle = p.c; g.lineWidth = 2; g.globalAlpha = Math.min(1, f * 1.5);
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke();
        g.globalAlpha = 1;
      } else if (p.t === 'debris' || p.t === 'confetti') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, f * 2);
        g.fillStyle = p.c; g.fillRect(-p.r, -p.r * (p.t === 'confetti' ? 0.5 : 0.7), p.r * 2, p.r * (p.t === 'confetti' ? 1 : 1.4));
        g.restore();
      } else if (p.t === 'eclat') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, f * 2);
        g.beginPath(); g.moveTo(-p.r, 0); g.lineTo(0, -p.r * 0.5); g.lineTo(p.r, 0); g.lineTo(0, p.r * 0.5); g.closePath();
        g.fillStyle = p.c; g.fill(); g.restore();
      } else if (p.t === 'pale') {
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = Math.min(1, f * 2);
        g.strokeStyle = '#262b36'; g.lineWidth = 3; g.lineCap = 'round';
        g.beginPath(); g.moveTo(-p.r, 0); g.lineTo(p.r, 0); g.stroke(); g.restore();
      } else if (p.t === 'onde') {
        g.strokeStyle = p.c + (f * 0.8).toFixed(3) + ')'; g.lineWidth = 3 + f * 4;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.stroke();
      } else if (p.t === 'flash') {
        var gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        gr.addColorStop(0, 'rgba(255,250,220,' + (f * 0.9).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,200,120,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
      }
    }
  }

  RR.effets = {
    explosion: explosion, etincelles: etincelles, poussiere: poussiere, fumee: fumee, eclats: eclats, confettis: confettis, onde: onde, flamme: flamme,
    avancer: avancer, dessiner: dessiner, vider: function () { liste = []; }, nombre: function () { return liste.length; },
  };
})();
