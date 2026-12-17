/*
 * 22-objets : dessin des hélicos, des tirs, des mines, des caisses, des dangers (stalactites, éclairs,
 * geysers, courants chauds) et des objectifs des missions (anneaux, ballons). Coordonnées du monde (px).
 * Aucun texte n'est dessiné.
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D;
  var TRAIT = '#121826', TAU = Math.PI * 2;

  // --- Hélico (vue de côté, dessin animé) --------------------------------------------------------
  //   o : { co (palette), fa (1 : nez à droite, −1 : à gauche), incl (rad), t (s), chef, inv, sh, tu, flash (0 à 1), alpha }
  function helico(g, x, y, o) {
    var co = o.co, s = o.chef ? 1.7 : 1, fa = o.fa < 0 ? -1 : 1, t = o.t || 0;
    g.save();
    g.translate(x, y);
    g.rotate(o.incl || 0);
    g.scale(fa * s, s);
    if (o.alpha !== undefined) g.globalAlpha = o.alpha;
    g.lineJoin = 'round'; g.lineCap = 'round';
    // Flamme du turbo
    if (o.tu) {
      var fl = 10 + Math.sin(t * 40) * 4;
      g.beginPath(); g.moveTo(-36, -4); g.lineTo(-36 - fl * 1.6, -2); g.lineTo(-36, 0); g.closePath();
      g.fillStyle = 'rgba(255,170,40,.9)'; g.fill();
      g.beginPath(); g.moveTo(-36, -3); g.lineTo(-36 - fl, -2); g.lineTo(-36, -1); g.closePath();
      g.fillStyle = '#fff6c0'; g.fill();
    }
    // Patins
    g.lineWidth = 2.6; g.strokeStyle = TRAIT;
    g.beginPath(); g.moveTo(-7, 9); g.lineTo(-10, 16); g.moveTo(7, 9); g.lineTo(9, 16);
    g.moveTo(-18, 16); g.lineTo(15, 16); g.quadraticCurveTo(20, 16, 21, 12); g.stroke();
    // Queue
    g.beginPath(); g.moveTo(-8, -6); g.lineTo(-36, -7); g.lineTo(-37, -1); g.lineTo(-8, 4); g.closePath();
    g.fillStyle = co.f; g.fill(); g.lineWidth = 2.2; g.stroke();
    g.beginPath(); g.moveTo(-31, -6); g.lineTo(-38, -17); g.lineTo(-42, -16); g.lineTo(-38, -3); g.closePath();
    g.fillStyle = co.c; g.fill(); g.stroke();
    // Rotor de queue
    var ar = t * 38 + (o.ph || 0);
    g.beginPath(); g.arc(-38, -8, 7, 0, TAU); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill();
    g.beginPath(); g.moveTo(-38 + Math.cos(ar) * 7, -8 + Math.sin(ar) * 7); g.lineTo(-38 - Math.cos(ar) * 7, -8 - Math.sin(ar) * 7);
    g.lineWidth = 2; g.strokeStyle = '#2a2f3a'; g.stroke();
    // Corps
    var gr = g.createLinearGradient(0, -12, 0, 12);
    gr.addColorStop(0, co.l); gr.addColorStop(0.45, co.c); gr.addColorStop(1, co.f);
    g.beginPath(); g.ellipse(0, 0, 18, 12, 0, 0, TAU);
    g.fillStyle = gr; g.fill();
    // Bande et cocarde
    g.save(); g.clip();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-20, 2, 40, 3.5);
    g.restore();
    g.beginPath(); g.arc(-6, 1, 4, 0, TAU); g.fillStyle = '#fff4dc'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = co.f; g.stroke();
    g.beginPath(); g.ellipse(0, 0, 18, 12, 0, 0, TAU); g.lineWidth = 2.6; g.strokeStyle = TRAIT; g.stroke();
    // Blindage du chef
    if (o.chef) {
      g.fillStyle = '#3a414d'; g.strokeStyle = TRAIT; g.lineWidth = 1.8;
      g.beginPath(); g.rect(-15, -6, 9, 10); g.fill(); g.stroke();
      g.fillStyle = '#e0383d'; g.beginPath(); g.moveTo(-10.5, -4); g.lineTo(-8, 1); g.lineTo(-13, 1); g.closePath(); g.fill();
      g.fillStyle = '#9aa3b2';
      [-13, -8].forEach(function (rx) { g.beginPath(); g.arc(rx, -4.5, 0.9, 0, TAU); g.fill(); g.beginPath(); g.arc(rx, 2.5, 0.9, 0, TAU); g.fill(); });
      // Lance-roquettes sous le ventre
      g.fillStyle = '#2b313c'; g.beginPath(); g.rect(-6, 9, 18, 4.5); g.fill(); g.stroke();
      g.fillStyle = '#e0383d'; g.beginPath(); g.arc(12, 11.2, 2.2, 0, TAU); g.fill();
    }
    // Verrière et pilote
    g.save();
    g.beginPath(); g.ellipse(0, 0, 18, 12, 0, 0, TAU); g.clip();
    g.beginPath(); g.ellipse(10, -3.5, 10, 8.5, 0, 0, TAU);
    g.fillStyle = '#bfefff'; g.fill();
    g.beginPath(); g.arc(6.5, -2.5, 4.4, 0, TAU); g.fillStyle = co.f; g.fill();
    g.beginPath(); g.ellipse(8.4, -3, 2.6, 1.6, 0, 0, TAU); g.fillStyle = '#20283a'; g.fill();
    g.beginPath(); g.ellipse(12, -7.5, 4.5, 1.8, -0.3, 0, TAU); g.fillStyle = 'rgba(255,255,255,.85)'; g.fill();
    g.restore();
    g.beginPath(); g.ellipse(10, -3.5, 10, 8.5, 0, Math.PI * 1.08, Math.PI * 1.98); g.lineWidth = 1.8; g.strokeStyle = TRAIT; g.stroke();
    // Canon
    g.fillStyle = '#2b313c'; g.beginPath(); g.rect(15, 3, 9, 3); g.fill();
    // Mât et rotor principal
    g.fillStyle = '#3a3f4a'; g.fillRect(-1.6, -17, 3.2, 6);
    g.beginPath(); g.ellipse(0, -17.5, 29, 3.4, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.2)'; g.fill();
    var ph = t * 26 + (o.ph || 0), l1 = Math.cos(ph) * 29, l2 = Math.cos(ph + Math.PI / 2) * 29;
    g.lineWidth = 3; g.strokeStyle = '#262b36';
    g.beginPath(); g.moveTo(-l1, -17.5); g.lineTo(l1, -17.5); g.moveTo(-l2, -17.5); g.lineTo(l2, -17.5); g.stroke();
    g.beginPath(); g.arc(0, -17.5, 2.6, 0, TAU); g.fillStyle = '#5c6372'; g.fill();
    // Coup reçu : éclair blanc
    if (o.flash > 0) {
      g.beginPath(); g.ellipse(0, 0, 19, 13, 0, 0, TAU);
      g.fillStyle = 'rgba(255,255,255,' + Math.min(0.85, o.flash) + ')'; g.fill();
    }
    g.restore();
    // Bouclier (bonus) et bouclier de réapparition
    if (o.sh || o.inv) {
      var R = 27 * s;
      g.save();
      g.beginPath(); g.arc(x, y - 2, R, 0, TAU);
      g.fillStyle = o.sh ? 'rgba(120,200,255,.16)' : 'rgba(255,244,220,.12)'; g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = o.sh ? 'rgba(160,225,255,' + (0.6 + Math.sin(t * 8) * 0.25) + ')' : 'rgba(255,244,220,' + (0.35 + Math.sin(t * 14) * 0.3) + ')';
      g.stroke();
      g.restore();
    }
  }

  // Petit repère au-dessus de son propre hélico, et barre de vie des autres (sans texte).
  function repere(g, x, y, moi, pv, co, chef) {
    var h = chef ? 44 : 30;
    if (moi) {
      g.beginPath(); g.moveTo(x - 7, y - h - 12); g.lineTo(x + 7, y - h - 12); g.lineTo(x, y - h - 3); g.closePath();
      g.fillStyle = '#fff4dc'; g.fill(); g.lineWidth = 2; g.strokeStyle = TRAIT; g.stroke();
      return;
    }
    if (pv >= 1) return;
    var w = chef ? 56 : 30;
    g.fillStyle = 'rgba(11,18,32,.75)'; g.fillRect(x - w / 2 - 1.5, y - h - 7.5, w + 3, 6);
    g.fillStyle = pv > 0.35 ? co.c : '#ff4d4d'; g.fillRect(x - w / 2, y - h - 6, w * Math.max(0, pv), 3);
  }

  // --- Tirs ------------------------------------------------------------------------------------
  function balle(g, x, y, vx, vy, co) {
    var n = Math.hypot(vx, vy) || 1, l = 22, ex = x - vx / n * l, ey = y - vy / n * l;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(x, y);
    g.lineWidth = 6; g.strokeStyle = co.c; g.globalAlpha = 0.55; g.stroke();
    g.globalAlpha = 1; g.lineWidth = 2.6; g.strokeStyle = '#fffbe0'; g.stroke();
  }
  function roquette(g, x, y, vx, vy, t) {
    var a = Math.atan2(vy, vx);
    g.save(); g.translate(x, y); g.rotate(a);
    var fl = 8 + Math.sin(t * 50) * 3;
    g.beginPath(); g.moveTo(-8, -3); g.lineTo(-8 - fl * 1.5, 0); g.lineTo(-8, 3); g.closePath(); g.fillStyle = 'rgba(255,150,40,.95)'; g.fill();
    g.beginPath(); g.moveTo(-8, -1.5); g.lineTo(-8 - fl * 0.8, 0); g.lineTo(-8, 1.5); g.closePath(); g.fillStyle = '#fff3b0'; g.fill();
    g.fillStyle = '#d9dee8'; g.strokeStyle = TRAIT; g.lineWidth = 1.5;
    g.beginPath(); g.rect(-8, -3, 14, 6); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(6, -3); g.lineTo(11, 0); g.lineTo(6, 3); g.closePath(); g.fillStyle = '#e0383d'; g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-8, -3); g.lineTo(-11, -6); g.lineTo(-5, -3); g.moveTo(-8, 3); g.lineTo(-11, 6); g.lineTo(-5, 3); g.stroke();
    g.restore();
  }

  // --- Mines et caisses ----------------------------------------------------------------------------
  function mine(g, x, y, co, armee, t) {
    g.lineWidth = 2; g.strokeStyle = TRAIT;
    for (var k = 0; k < 6; k++) { var a = k / 6 * TAU + 0.3; g.beginPath(); g.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6); g.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); g.stroke(); }
    g.beginPath(); g.arc(x, y, 7.5, 0, TAU); g.fillStyle = '#2b313c'; g.fill(); g.stroke();
    var on = armee ? Math.sin(t * 12) > 0 : Math.sin(t * 4) > 0.6;
    g.beginPath(); g.arc(x, y - 1, 3, 0, TAU); g.fillStyle = on ? (armee ? '#ff4d4d' : co.c) : '#555c6a'; g.fill();
    if (armee && on) { g.beginPath(); g.arc(x, y - 1, 7, 0, TAU); g.fillStyle = 'rgba(255,77,77,.25)'; g.fill(); }
  }
  // Pictogramme d'un bonus (B_*), centré, taille t.
  function iconeBonus(g, b, x, y, t) {
    g.save(); g.translate(x, y); g.scale(t / 24, t / 24);
    g.lineJoin = 'round'; g.lineCap = 'round'; g.lineWidth = 2.6; g.strokeStyle = TRAIT;
    if (b === D.B_ROQUETTE) {
      g.rotate(-0.6);
      g.beginPath(); g.rect(-9, -3.5, 14, 7); g.fillStyle = '#e8ecf3'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(5, -3.5); g.lineTo(11, 0); g.lineTo(5, 3.5); g.closePath(); g.fillStyle = '#e0383d'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-9, -3.5); g.lineTo(-12, -7); g.moveTo(-9, 3.5); g.lineTo(-12, 7); g.stroke();
    } else if (b === D.B_MINE) {
      for (var k = 0; k < 6; k++) { var a = k / 6 * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); g.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); g.stroke(); }
      g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fillStyle = '#3a414d'; g.fill(); g.stroke();
      g.beginPath(); g.arc(0, -1, 2.4, 0, TAU); g.fillStyle = '#ff4d4d'; g.fill();
    } else if (b === D.B_TRIPLE) {
      g.strokeStyle = '#ffc93c'; g.lineWidth = 3.2;
      g.beginPath(); g.moveTo(-9, 0); g.lineTo(9, 0); g.moveTo(-9, 0); g.lineTo(8, -7); g.moveTo(-9, 0); g.lineTo(8, 7); g.stroke();
      g.fillStyle = '#ffc93c'; [[9, 0], [8, -7], [8, 7]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 2.4, 0, TAU); g.fill(); });
    } else if (b === D.B_BOUCLIER) {
      g.beginPath(); g.moveTo(0, -10); g.lineTo(8, -7); g.lineTo(8, -1); g.quadraticCurveTo(8, 7, 0, 10); g.quadraticCurveTo(-8, 7, -8, -1); g.lineTo(-8, -7); g.closePath();
      g.fillStyle = '#7cc8ff'; g.fill(); g.stroke();
      g.beginPath(); g.moveTo(-3, -5); g.lineTo(-3, 3); g.strokeStyle = 'rgba(255,255,255,.8)'; g.stroke();
    } else if (b === D.B_TURBO) {
      g.beginPath(); g.moveTo(2, -11); g.lineTo(-6, 1); g.lineTo(0, 1); g.lineTo(-2, 11); g.lineTo(7, -2); g.lineTo(1, -2); g.closePath();
      g.fillStyle = '#ffd23f'; g.fill(); g.stroke();
    }
    g.restore();
  }
  function caisse(g, x, y, b, t, apparition) {
    var dy = Math.sin(t * 2.4 + x * 0.01) * 4, e = apparition < 1 ? 0.4 + apparition * 0.6 : 1;
    g.save(); g.translate(x, y + dy); g.scale(e, e);
    var gl = g.createRadialGradient(0, 0, 4, 0, 0, 30);
    gl.addColorStop(0, 'rgba(255,240,170,.5)'); gl.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = gl; g.beginPath(); g.arc(0, 0, 30, 0, TAU); g.fill();
    g.beginPath(); g.arc(0, 0, 18, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
    g.lineWidth = 2.5; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke();
    g.beginPath(); g.arc(-6, -7, 4, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
    iconeBonus(g, b, 0, 0, 24);
    g.restore();
  }

  // --- Dangers ------------------------------------------------------------------------------------
  function stalactite(g, x, yHaut, yPointe, tremble, t) {
    var dx = tremble ? Math.sin(t * 70) * 2.2 : 0, l = yPointe - yHaut;
    if (l < 2) return;
    g.beginPath(); g.moveTo(x - 12 + dx, yHaut); g.lineTo(x + dx, yPointe); g.lineTo(x + 12 + dx, yHaut); g.closePath();
    var gr = g.createLinearGradient(x - 12, 0, x + 12, 0);
    gr.addColorStop(0, '#a8d8f5'); gr.addColorStop(0.5, '#eefaff'); gr.addColorStop(1, '#7fb6dc');
    g.fillStyle = gr; g.fill(); g.lineWidth = 2; g.strokeStyle = '#1d3350'; g.stroke();
    g.beginPath(); g.moveTo(x - 3 + dx, yHaut + 4); g.lineTo(x + dx, yHaut + l * 0.7); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.stroke();
  }
  // Éclair : annonce (colonne qui palpite) puis la foudre (ligne brisée).
  function eclair(g, x, y0, y1, ph, t, k) {
    var L = D.ECLAIR_LARGE;
    if (ph === 1) {
      var a = 0.12 + 0.12 * Math.sin(t * 22);
      g.fillStyle = 'rgba(200,220,255,' + a + ')'; g.fillRect(x - L, y0, L * 2, y1 - y0);
      g.strokeStyle = 'rgba(230,240,255,' + (a + 0.25) + ')'; g.lineWidth = 2; g.setLineDash([10, 12]);
      g.beginPath(); g.moveTo(x - L, y0); g.lineTo(x - L, y1); g.moveTo(x + L, y0); g.lineTo(x + L, y1); g.stroke();
      g.setLineDash([]);
      return;
    }
    if (ph !== 2) return;
    var pts = [[x, y0]], y = y0, s = (k * 2654435761) >>> 0;
    while (y < y1) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; y += 22 + (s % 26); pts.push([x + ((s >>> 8) % 34) - 17, Math.min(y, y1)]); }
    [[16, 'rgba(150,180,255,.35)'], [7, 'rgba(220,235,255,.85)'], [2.5, '#ffffff']].forEach(function (c) {
      g.lineWidth = c[0]; g.strokeStyle = c[1]; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke();
    });
  }
  // Évent de geyser : 0 calme, 1 annonce (bouillonne), 2 jet de lave.
  function geyser(g, x, ySol, ph, t, avance) {
    var L = D.GEYSER_LARGE, H = D.GEYSER_HAUT;
    g.beginPath(); g.ellipse(x, ySol - 2, 22, 7, 0, 0, TAU);
    g.fillStyle = '#1a0d0b'; g.fill();
    g.beginPath(); g.ellipse(x, ySol - 2, 15, 4.5, 0, 0, TAU);
    g.fillStyle = ph ? 'rgba(255,170,60,' + (0.7 + Math.sin(t * 18) * 0.3) + ')' : 'rgba(255,110,40,.55)'; g.fill();
    if (ph === 1) {
      for (var b = 0; b < 4; b++) {
        var by = ySol - 6 - ((t * 60 + b * 13) % 40);
        g.beginPath(); g.arc(x + Math.sin(b * 2 + t * 6) * 9, by, 3 + b % 2, 0, TAU); g.fillStyle = 'rgba(255,150,40,.8)'; g.fill();
      }
    } else if (ph === 2) {
      var h = H * Math.min(1, avance * 3), gr = g.createLinearGradient(0, ySol, 0, ySol - h);
      gr.addColorStop(0, 'rgba(255,230,140,.95)'); gr.addColorStop(0.4, 'rgba(255,140,30,.85)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(x - L * 0.6, ySol);
      for (var y = 0; y <= h; y += 20) g.lineTo(x - L * (0.6 + 0.4 * y / h) + Math.sin(t * 20 + y * 0.08) * 6, ySol - y);
      for (var y2 = h; y2 >= 0; y2 -= 20) g.lineTo(x + L * (0.6 + 0.4 * y2 / h) + Math.sin(t * 17 + y2 * 0.07) * 6, ySol - y2);
      g.closePath(); g.fill();
    }
  }
  // Courant chaud : colonne d'air qui soulève (de x1 à x2, sur toute la hauteur visible).
  function courant(g, x1, x2, yA, yB, t) {
    var gr = g.createLinearGradient(x1, 0, x2, 0);
    gr.addColorStop(0, 'rgba(255,140,60,0)'); gr.addColorStop(0.5, 'rgba(255,140,60,.12)'); gr.addColorStop(1, 'rgba(255,140,60,0)');
    g.fillStyle = gr; g.fillRect(x1, yA, x2 - x1, yB - yA);
    g.strokeStyle = 'rgba(255,200,140,.3)'; g.lineWidth = 3; g.lineCap = 'round';
    var pas = 90, dec = (t * 70) % pas;
    for (var y = Math.floor(yA / pas) * pas - dec + pas; y < yB; y += pas) {
      for (var x = x1 + 30; x < x2 - 20; x += 48) {
        g.beginPath(); g.moveTo(x - 9, y + 7); g.lineTo(x, y - 2); g.lineTo(x + 9, y + 7); g.stroke();
      }
    }
  }

  // --- Objectifs des missions ------------------------------------------------------------------
  function anneau(g, x, y, t, actif) {
    var R = D.R_ANNEAU;
    g.save();
    g.globalAlpha = actif ? 1 : 0.35;
    g.lineWidth = actif ? 8 : 5;
    g.beginPath(); g.arc(x, y, R, 0, TAU);
    g.strokeStyle = '#8a5a00'; g.stroke();
    g.lineWidth = actif ? 5 : 3;
    g.strokeStyle = actif ? 'hsl(' + (45 + Math.sin(t * 4) * 8) + ',100%,60%)' : '#ffc93c'; g.stroke();
    if (actif) {
      g.beginPath(); g.arc(x, y, R + 8 + Math.sin(t * 5) * 3, 0, TAU);
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,220,120,.5)'; g.stroke();
      for (var k = 0; k < 4; k++) {
        var a = t * 2 + k * Math.PI / 2;
        g.beginPath(); g.arc(x + Math.cos(a) * R, y + Math.sin(a) * R, 2.5, 0, TAU); g.fillStyle = '#fffbe0'; g.fill();
      }
    }
    g.restore();
  }
  var TEINTES_BALLON = ['#ff5a6e', '#ffb02e', '#4ecb71', '#4aa8ff', '#b46bff', '#ff7ac8'];
  function ballon(g, x, y, i, t) {
    var dy = Math.sin(t * 2 + i * 1.7) * 5, R = D.R_BALLON, c = TEINTES_BALLON[i % TEINTES_BALLON.length];
    y += dy;
    g.beginPath(); g.moveTo(x, y + R); g.quadraticCurveTo(x + 6, y + R + 12, x - 2, y + R + 26);
    g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.7)'; g.stroke();
    g.beginPath(); g.ellipse(x, y, R * 0.86, R, 0, 0, TAU);
    g.fillStyle = c; g.fill(); g.lineWidth = 2.2; g.strokeStyle = TRAIT; g.stroke();
    g.beginPath(); g.moveTo(x - 3, y + R - 1); g.lineTo(x + 3, y + R - 1); g.lineTo(x, y + R + 4); g.closePath(); g.fillStyle = c; g.fill(); g.stroke();
    g.beginPath(); g.ellipse(x - R * 0.32, y - R * 0.38, R * 0.22, R * 0.32, -0.4, 0, TAU); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
  }

  RR.objets = {
    helico: helico, repere: repere, balle: balle, roquette: roquette, mine: mine, caisse: caisse, iconeBonus: iconeBonus,
    stalactite: stalactite, eclair: eclair, geyser: geyser, courant: courant, anneau: anneau, ballon: ballon, TEINTES_BALLON: TEINTES_BALLON,
  };
})();
