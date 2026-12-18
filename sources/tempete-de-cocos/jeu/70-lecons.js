/*
 * 70-lecons : leçon animée de chaque niveau, dessinée en 2D dans le canvas de la fiche (640 × 360).
 * Un marin frappe ce qui arrive dans ses anneaux (orange en haut, bleu en bas) ; les touches s'allument au
 * bon moment ; la nouveauté du niveau est mise en scène (renvoi, fièvre, canon, Grande Pieuvre, vent,
 * tempête, nuit, vague, adversaires). Aucun texte dessiné hors des petits mots traduits du jeu (« Parfait ! »).
 */
(function () {
  'use strict';
  var TC = window.TC, O = TC.O, T = TC.T;

  // Nouveauté mise en avant à chaque niveau (1 à 20).
  var THEMES = [null, 'haut', 'bas', 'deux', 'chacun', 'renvoi', 'fievre', 'vent', 'canon', 'duos', 'geant',
    'equipes', 'tempete', 'chacun', 'nuit', 'tempete', 'vague', 'equipes', 'chacun', 'nuit', 'geant'];
  var W = 640, H = 360, PERIODE = 950, VOL = 1150, DEBUT = 1300, OBJETS = 9;
  var ANNEAU = [{ x: 468, y: 138 }, { x: 476, y: 204 }];
  var COUL_ANNEAU = ['#ff9f1c', '#39c6f4'];

  function jouer(canvas, n) {
    var g = canvas.getContext('2d');
    var L = O.NIVEAUX[n - 1], th = THEMES[n] || 'deux', md = O.FAMILLE[L.m];
    var nuit = !!(L.fl & O.F_NUIT) || th === 'nuit', tempete = th === 'tempete', vent = th === 'vent';
    var zones = L.zo === 1 ? [0] : L.zo === 2 ? [1] : [0, 1];
    var t0 = performance.now(), fini = false;
    var etoiles = [];
    for (var i = 0; i < 60; i++) etoiles.push([TC.hash(i * 7 + 1) * W, TC.hash(i * 13 + 5) * 140, TC.hash(i * 3 + 9)]);
    // Suite des objets : zone, type, heure d'arrivée.
    var suite = [];
    for (i = 0; i < OBJETS; i++) {
      var z = zones.length === 1 ? zones[0] : (i % 3 === 2 ? 1 - (i % 2) : i % 2);
      var ty = z === 0 ? ((L.ty & 2) && i % 4 === 3 ? 1 : 0) : ((L.ty & 8) && i % 4 === 2 ? 3 : 2);
      if (th === 'haut') ty = 0; if (th === 'bas') ty = 2;
      suite.push({ z: z, ty: ty, ta: DEBUT + i * PERIODE });
    }
    var CYCLE = DEBUT + OBJETS * PERIODE + 1400;

    function image(maintenant) {
      if (fini) return;
      requestAnimationFrame(image);
      var t = (maintenant - t0) % CYCLE, ts = (maintenant - t0) / 1000;
      try { dessiner(t, ts); } catch (e) { fini = true; setTimeout(function () { throw e; }, 0); }
    }

    function dessiner(t, ts) {
      var coups = 0, dernierCoup = -1e9, zoneCoup = 0;
      for (var k = 0; k < suite.length; k++) if (suite[k].ta <= t) { coups++; dernierCoup = suite[k].ta; zoneCoup = suite[k].z; }
      var fievre = th === 'fievre' && coups >= 5;
      var jauge = th === 'canon' ? Math.min(1, coups / 5) : 0;
      var tir = th === 'canon' && coups >= 5 ? t - (suite[4].ta + 700) : -1;
      var vague = th === 'vague' ? ((t % 4200) / 4200) : -1;
      var houle = Math.sin(ts * 1.6) * 3 + (vague >= 0 ? Math.max(0, Math.sin(vague * Math.PI)) * Math.max(0, 1 - Math.abs(vague * W - 520) / 140) * -14 : 0);

      ciel(ts);
      mer(ts, vague);
      ile(ts);
      // Décor selon le mode : adversaires, voisins, Grande Pieuvre.
      if (md === 3 || th === 'geant') pieuvre(ts, t, dernierCoup);
      else if (md === 1 || th === 'chacun') { barque(120, 250, '#e8453c', 3, ts, 0.7); barque(270, 272, '#3cbf5a', 2, ts + 1.3, 0.75); barque(380, 160, '#f2c230', 4, ts + 2.1, 0.5); }
      else if (md === 2 || th === 'duos') { chaloupe(130, 255, '#e8453c', ts); chaloupe(300, 262, '#3cbf5a', ts + 1); chaloupe(360, 168, '#f2c230', ts + 2); }
      else navireEnnemi(ts, t, tir);

      // Mon navire et mes coéquipiers.
      monBateau(houle, ts);
      if (md === 0 && L.n.length > 2) { marin(612, 222 + houle, 0.62, 1, ts * 4.1, -1, 0, false); }
      if (md === 2 || th === 'duos') marin(600, 224 + houle, 0.66, 2, ts * 3.7, -1, 0, false);
      var swing = t - dernierCoup;
      marin(540, 226 + houle, 1, 0, ts, swing < 260 ? swing : -1, zoneCoup, fievre);
      if (nuit) lanterne(598, 168 + houle, ts);

      // Anneaux et objets.
      for (var a = 0; a < 2; a++) if (zones.indexOf(a) >= 0) anneau(a, t);
      for (k = 0; k < suite.length; k++) objet(suite[k], t, k);
      if (th === 'canon') canon(t, tir, jauge, houle);
      if (vent) ventLignes(ts);
      if (tempete) pluie(ts, t);

      // Touches à l'écran, bulles.
      touches(t, zones);
      for (k = 0; k < suite.length; k++) bulle(suite[k], t, fievre && k >= 5);
      if (fievre) { g.save(); g.font = '900 26px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffdf4a'; g.strokeStyle = '#7a1d00'; g.lineWidth = 5; var s = T('hud.fievre'); g.strokeText(s, 540, 46); g.fillText(s, 540, 46); g.restore(); }
      if (md === 3 || th === 'geant') jaugePieuvre(coups);
    }

    // --- Décor ----------------------------------------------------------------------------------
    function ciel(ts) {
      var gr = g.createLinearGradient(0, 0, 0, 160);
      if (nuit) { gr.addColorStop(0, '#0b1636'); gr.addColorStop(1, '#2b3f74'); }
      else if (tempete) { gr.addColorStop(0, '#3b4656'); gr.addColorStop(1, '#7d8b99'); }
      else if (n % 3 === 0) { gr.addColorStop(0, '#ff9a5c'); gr.addColorStop(1, '#ffd59a'); }
      else { gr.addColorStop(0, '#4fb3ff'); gr.addColorStop(1, '#bfe9ff'); }
      g.fillStyle = gr; g.fillRect(0, 0, W, 160);
      if (nuit) {
        etoiles.forEach(function (s) { g.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(ts * 1.3 + s[2] * 9)); g.fillStyle = '#fff'; g.fillRect(s[0], s[1], 2, 2); });
        g.globalAlpha = 1; g.fillStyle = '#fff6d6'; g.beginPath(); g.arc(560, 46, 20, 0, 7); g.fill();
        g.fillStyle = '#2b3f74'; g.beginPath(); g.arc(570, 40, 18, 0, 7); g.fill();
      } else if (!tempete) {
        g.fillStyle = n % 3 === 0 ? '#ffef9f' : '#fff3a6'; g.beginPath(); g.arc(560, 50, 24, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,.85)';
        for (var c = 0; c < 3; c++) { var x = ((ts * 12 + c * 230) % (W + 160)) - 80, y = 30 + c * 22; nuage(x, y); }
      } else { g.fillStyle = 'rgba(60,66,80,.9)'; for (var c2 = 0; c2 < 4; c2++) nuage(((ts * 30 + c2 * 190) % (W + 160)) - 80, 22 + (c2 % 2) * 20); }
    }
    function nuage(x, y) { g.beginPath(); g.arc(x, y, 16, 0, 7); g.arc(x + 18, y - 6, 20, 0, 7); g.arc(x + 40, y, 15, 0, 7); g.fill(); }
    function mer(ts, vague) {
      var gr = g.createLinearGradient(0, 150, 0, H);
      gr.addColorStop(0, nuit ? '#1b3d6e' : tempete ? '#335266' : '#2aa6d6'); gr.addColorStop(1, nuit ? '#0b1f3d' : tempete ? '#1c3242' : '#0f5f96');
      g.fillStyle = gr; g.fillRect(0, 150, W, H - 150);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2;
      for (var r = 0; r < 6; r++) {
        var y = 170 + r * 32; g.beginPath();
        for (var x = 0; x <= W; x += 20) { var yy = y + Math.sin(x * 0.03 + ts * 2 + r) * 3; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
        g.stroke();
      }
      if (vague >= 0) {
        var vx = vague * (W + 300) - 150;
        g.fillStyle = 'rgba(25,120,190,.9)'; g.beginPath(); g.moveTo(vx - 140, 300); g.quadraticCurveTo(vx - 40, 300, vx, 200); g.quadraticCurveTo(vx + 30, 190, vx + 50, 215); g.quadraticCurveTo(vx + 90, 300, vx + 170, 300); g.closePath(); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(vx + 10, 205, 12, 0, 7); g.arc(vx + 30, 200, 9, 0, 7); g.fill();
      }
    }
    function ile(ts) {
      g.fillStyle = '#f2d79a'; g.beginPath(); g.ellipse(230, 158, 70, 12, 0, 0, 7); g.fill();
      g.strokeStyle = '#7a4a22'; g.lineWidth = 7; g.beginPath(); g.moveTo(236, 155); g.quadraticCurveTo(222, 120, 232, 92); g.stroke();
      g.fillStyle = '#2f9e44';
      for (var f = 0; f < 5; f++) { var a = -2.6 + f * 0.55 + Math.sin(ts * 1.5 + f) * 0.06; g.beginPath(); g.ellipse(232 + Math.cos(a) * 22, 92 + Math.sin(a) * 10, 24, 7, a, 0, 7); g.fill(); }
      g.fillStyle = '#6b3e1c'; g.beginPath(); g.arc(226, 98, 5, 0, 7); g.arc(238, 99, 5, 0, 7); g.fill();
    }
    function navireEnnemi(ts, t, tir) {
      var y = 228 + Math.sin(ts * 1.5 + 1) * 3;
      g.fillStyle = '#7a4a22'; g.beginPath(); g.moveTo(30, y); g.lineTo(220, y); g.lineTo(200, y + 34); g.lineTo(46, y + 34); g.closePath(); g.fill();
      g.fillStyle = '#e8453c'; g.fillRect(40, y + 6, 172, 6);
      g.strokeStyle = '#5a3416'; g.lineWidth = 5; g.beginPath(); g.moveTo(60, y); g.lineTo(60, y - 90); g.stroke();
      g.fillStyle = '#fff6e0'; g.beginPath(); g.moveTo(64, y - 86); g.lineTo(110, y - 60); g.lineTo(64, y - 30); g.closePath(); g.fill();
      for (var c = 0; c < Math.min(4, L.n.length / 2 + 1); c++) marin(100 + c * 34, y - 2, 0.55, 1 + c, ts * (3 + c), (ts * 1000 + c * 400) % 1100 < 220 ? (ts * 1000 + c * 400) % 1100 : -1, c & 1, false, true);
      if (tir > 0 && tir < 900) { var u = tir / 900; g.fillStyle = '#222'; g.beginPath(); g.arc(470 - u * 330, 236 - Math.sin(u * Math.PI) * 60, 7, 0, 7); g.fill(); }
      if (tir >= 900 && tir < 1400) { var r = (tir - 900) / 500; g.fillStyle = 'rgba(255,255,255,' + (1 - r) + ')'; g.beginPath(); g.arc(140, y - 10, 20 + r * 30, 0, 7); g.fill(); }
    }
    function barque(x, y, coul, esp, ts, s) {
      y += Math.sin(ts * 1.7) * 3;
      g.fillStyle = '#8b5a2b'; g.beginPath(); g.moveTo(x - 40 * s, y); g.lineTo(x + 40 * s, y); g.lineTo(x + 30 * s, y + 18 * s); g.lineTo(x - 30 * s, y + 18 * s); g.closePath(); g.fill();
      g.fillStyle = coul; g.fillRect(x - 36 * s, y + 2 * s, 72 * s, 4 * s);
      var sw = (ts * 1000) % 1300; marin(x, y - 1, 0.55 * s / 0.7, esp, ts * 3, sw < 230 ? sw : -1, Math.floor(ts / 1.3) & 1, false, true);
    }
    function chaloupe(x, y, coul, ts) {
      y += Math.sin(ts * 1.7) * 3;
      g.fillStyle = '#9b6a3b'; g.beginPath(); g.moveTo(x - 46, y); g.lineTo(x + 46, y); g.lineTo(x + 34, y + 20); g.lineTo(x - 34, y + 20); g.closePath(); g.fill();
      g.fillStyle = coul; g.fillRect(x - 42, y + 3, 84, 4);
      for (var c = 0; c < 2; c++) { var sw = (ts * 1000 + c * 500) % 1200; marin(x - 16 + c * 32, y - 1, 0.5, 3 + c, ts * 3 + c, sw < 230 ? sw : -1, c, false, true); }
    }
    function pieuvre(ts, t, dernierCoup) {
      var x = 210, y = 208 + Math.sin(ts * 1.2) * 4, choc = Math.max(0, 1 - (t - dernierCoup) / 300);
      g.fillStyle = '#9b4fd0';
      for (var b = 0; b < 6; b++) {
        var a = Math.PI * (0.15 + b * 0.14), lev = Math.sin(ts * 2 + b) * 0.3;
        g.strokeStyle = '#8a3fc0'; g.lineWidth = 14 - b * 0.5; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x, y + 20);
        g.quadraticCurveTo(x - Math.cos(a) * 90, y + 50 - lev * 40, x - Math.cos(a) * 130 + 60, y - 30 - Math.sin(a + lev) * 40);
        g.stroke();
      }
      g.fillStyle = '#a95fe0'; g.beginPath(); g.ellipse(x, y - 10 + choc * 4, 62 - choc * 4, 56 + choc * 3, 0, 0, 7); g.fill();
      g.fillStyle = '#c58af0'; for (var s = 0; s < 5; s++) { g.beginPath(); g.arc(x - 30 + s * 15, y - 40 + (s % 2) * 10, 5, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 20, y - 14, 13, 15, 0, 0, 7); g.ellipse(x + 20, y - 14, 13, 15, 0, 0, 7); g.fill();
      g.fillStyle = '#1a1030'; g.beginPath(); g.arc(x - 16 + choc * 3, y - 12, 6, 0, 7); g.arc(x + 24 + choc * 3, y - 12, 6, 0, 7); g.fill();
      g.strokeStyle = '#4a1d70'; g.lineWidth = 3; g.beginPath(); g.arc(x + 2, y + 10, 12, 0.2, Math.PI - 0.2); g.stroke();
    }
    function jaugePieuvre(coups) {
      var v = Math.max(0.1, 1 - coups / 10);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(120, 14, 200, 16);
      g.fillStyle = '#b05fe6'; g.fillRect(122, 16, 196 * v, 12);
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(120, 14, 200, 16);
    }
    function monBateau(houle, ts) {
      var y = 228 + houle;
      g.fillStyle = '#8b5a2b'; g.beginPath(); g.moveTo(440, y); g.lineTo(640, y); g.lineTo(640, y + 40); g.lineTo(462, y + 40); g.closePath(); g.fill();
      g.fillStyle = md === 2 ? '#2f8be6' : '#2f8be6'; g.fillRect(450, y + 8, 190, 7);
      g.fillStyle = '#6b4220'; g.fillRect(440, y - 6, 200, 6);
    }
    function lanterne(x, y, ts) {
      var gr = g.createRadialGradient(x, y, 2, x, y, 40); gr.addColorStop(0, 'rgba(255,210,90,.9)'); gr.addColorStop(1, 'rgba(255,210,90,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 40, 0, 7); g.fill();
      g.fillStyle = '#ffcf4a'; g.fillRect(x - 5, y - 7, 10, 14);
    }

    // --- Marin : corps rayé, tête d'animal, bandana, rame ------------------------------------------
    var COULEUR_ESP = ['#f0a04b', '#b98552', '#7a5230', '#e9e4dc', '#8f8f99', '#f4a6b8', '#e8742c', '#6cc04a'];
    function marin(x, y, s, esp, ts, swing, zone, fievre, petit) {
      g.save(); g.translate(x, y); g.scale(s, s);
      if (fievre) { var gr = g.createRadialGradient(0, -40, 10, 0, -40, 70); gr.addColorStop(0, 'rgba(255,200,40,.7)'); gr.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, -40, 70, 0, 7); g.fill(); }
      var c = COULEUR_ESP[esp & 7];
      g.fillStyle = '#2b3a55'; g.fillRect(-12, -22, 10, 22); g.fillRect(2, -22, 10, 22);
      g.fillStyle = '#fff'; g.fillRect(-16, -54, 32, 34);
      g.fillStyle = '#2f6fd0'; for (var r = 0; r < 4; r++) g.fillRect(-16, -50 + r * 9, 32, 4);
      // Rame : au repos tenue devant ; pendant le geste, balayée vers l'anneau visé.
      var ang = -0.4;
      if (swing >= 0) { var u = Math.min(1, swing / 140); ang = zone === 0 ? -0.4 - 1.7 * Math.sin(u * Math.PI * 0.5) : -0.4 - 0.5 * Math.sin(u * Math.PI * 0.5); if (swing > 140) ang += (swing - 140) / 120 * 0.6; }
      g.save(); g.translate(-12, -46); g.rotate(ang - Math.PI / 2 + 0.0);
      g.fillStyle = '#c98b4a'; g.fillRect(-3, -4, 6, 56); g.fillStyle = '#e2a85e'; g.beginPath(); g.ellipse(0, 58, 9, 16, 0, 0, 7); g.fill();
      g.restore();
      g.fillStyle = c; g.beginPath(); g.arc(0, -70, 17, 0, 7); g.fill();
      // Oreilles selon l'espèce.
      var e = esp & 7;
      if (e === 0 || e === 6) { g.beginPath(); g.moveTo(-14, -78); g.lineTo(-10, -96); g.lineTo(-2, -84); g.moveTo(14, -78); g.lineTo(10, -96); g.lineTo(2, -84); g.fill(); }
      else if (e === 3) { g.beginPath(); g.ellipse(-7, -96, 5, 14, -0.1, 0, 7); g.ellipse(7, -96, 5, 14, 0.1, 0, 7); g.fill(); }
      else if (e === 1) { g.beginPath(); g.ellipse(-16, -70, 6, 12, 0.3, 0, 7); g.ellipse(16, -70, 6, 12, -0.3, 0, 7); g.fill(); }
      else if (e !== 7) { g.beginPath(); g.arc(-13, -84, 6, 0, 7); g.arc(13, -84, 6, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -64, 9, 7, 0, 0, 7); g.fill();
      g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(-6, -73, 2.6, 0, 7); g.arc(6, -73, 2.6, 0, 7); g.arc(0, -66, 2.6, 0, 7); g.fill();
      if (!petit) { g.fillStyle = '#e8453c'; g.beginPath(); g.ellipse(0, -84, 16, 6, 0, Math.PI, 0); g.fill(); }
      g.restore();
    }

    // --- Anneaux, objets, bulles -------------------------------------------------------------------
    function anneau(z, t) {
      var p = ANNEAU[z], prochain = null;
      for (var k = 0; k < suite.length; k++) if (suite[k].z === z && suite[k].ta > t - 80) { prochain = suite[k]; break; }
      var bat = prochain ? Math.max(0, 1 - Math.abs(t - prochain.ta) / 160) : 0;
      g.lineWidth = 5 + bat * 3; g.strokeStyle = COUL_ANNEAU[z];
      g.beginPath(); g.arc(p.x, p.y, 22, 0, 7); g.stroke();
      if (prochain && prochain.ta - t < 650 && prochain.ta >= t) {
        var r = 22 + 46 * (prochain.ta - t) / 650;
        g.globalAlpha = 0.85; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); g.globalAlpha = 1;
      }
    }
    function source(o, k) {
      if (md === 3 || th === 'geant') return { x: 150 + (k % 3) * 40, y: 150 + (k % 2) * 30, h: 90 };
      if (o.z === 0) return { x: 232, y: 96, h: 110 };
      return { x: 300 + (k % 3) * 30, y: 300, h: 80 };
    }
    function objet(o, t, k) {
      var depart = o.ta - VOL, s = source(o, k), p = ANNEAU[o.z], x, y, rot = 0, alpha = 1;
      if (t < depart) return;
      if (t <= o.ta) {
        var u = (t - depart) / VOL;
        x = s.x + (p.x - s.x) * u + (vent ? Math.sin(u * Math.PI * 2) * 18 : 0);
        y = s.y + (p.y - s.y) * u - s.h * 4 * u * (1 - u);
        rot = u * 6;
      } else {
        var v = (t - o.ta) / 600;
        if (v > 1) return;
        if (th === 'renvoi' && o.z === 0 && md !== 3) { x = p.x - v * 300; y = p.y - Math.sin(v * Math.PI) * 80 + v * 60; }
        else if (md === 3 || th === 'geant') { x = p.x - v * 250; y = p.y - Math.sin(v * Math.PI) * 50 + v * 70; }
        else { x = p.x + v * 140; y = p.y - v * 160; alpha = 1 - v; }
        rot = 6 + v * 10;
      }
      g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rot);
      dessinObjet(o.ty);
      g.restore();
    }
    function dessinObjet(ty) {
      if (ty === 0) { g.fillStyle = '#6b3e1c'; g.beginPath(); g.arc(0, 0, 11, 0, 7); g.fill(); g.fillStyle = '#3a2410'; g.beginPath(); g.arc(-3, -3, 2, 0, 7); g.arc(3, -3, 2, 0, 7); g.arc(0, 3, 2, 0, 7); g.fill(); }
      else if (ty === 1) { g.fillStyle = '#f2b632'; g.beginPath(); g.ellipse(0, 2, 9, 12, 0, 0, 7); g.fill(); g.fillStyle = '#3cbf5a'; g.beginPath(); g.moveTo(-6, -8); g.lineTo(0, -20); g.lineTo(6, -8); g.fill(); }
      else if (ty === 2) { g.fillStyle = '#39c6f4'; g.beginPath(); g.ellipse(0, 0, 14, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(12, 0); g.lineTo(22, -7); g.lineTo(22, 7); g.fill(); g.fillStyle = '#10202e'; g.beginPath(); g.arc(-7, -1, 2, 0, 7); g.fill(); }
      else { g.fillStyle = 'rgba(120,220,170,.85)'; g.fillRect(-6, -12, 12, 22); g.fillRect(-3, -18, 6, 6); g.fillStyle = '#c9a36a'; g.fillRect(-3, -21, 6, 4); g.fillStyle = '#fff6d0'; g.fillRect(-4, -6, 8, 8); }
    }
    function bulle(o, t, double) {
      var d = t - o.ta;
      if (d < 0 || d > 700) return;
      var p = ANNEAU[o.z], y = p.y - 34 - d * 0.05;
      g.save(); g.globalAlpha = 1 - d / 700; g.textAlign = 'center';
      g.font = '900 22px sans-serif'; g.lineWidth = 5; g.strokeStyle = '#10202e'; g.fillStyle = '#ffe35a';
      var s = T('q.1'); g.strokeText(s, p.x - 60, y); g.fillText(s, p.x - 60, y);
      g.font = '900 18px sans-serif'; g.fillStyle = '#fff'; var pts = '+' + TC.nombre(double ? 20 : 10);
      g.strokeText(pts, p.x - 60, y + 22); g.fillText(pts, p.x - 60, y + 22);
      g.restore();
    }
    // Les deux touches de l'écran (moitié gauche : en haut, moitié droite : en bas) s'allument au bon moment.
    function touches(t, zones) {
      for (var z = 0; z < 2; z++) {
        var x = z === 0 ? 12 : 330, actif = 0;
        for (var k = 0; k < suite.length; k++) if (suite[k].z === z) { var d = t - suite[k].ta; if (d >= -40 && d < 200) actif = 1 - Math.max(0, d) / 200; }
        var dispo = zones.indexOf(z) >= 0;
        g.globalAlpha = dispo ? 1 : 0.35;
        g.fillStyle = actif ? (z === 0 ? '#ffb347' : '#7fd8ff') : 'rgba(255,248,228,.82)';
        rond(x, 304, 298, 46, 14); g.fill();
        g.lineWidth = 3; g.strokeStyle = '#10202e'; rond(x, 304, 298, 46, 14); g.stroke();
        g.save(); g.translate(x + 40, 327); g.scale(0.9, 0.9); dessinObjet(z === 0 ? 0 : 2); g.restore();
        // Flèche (haut ou bas) et doigt qui touche.
        g.fillStyle = '#10202e'; g.beginPath();
        if (z === 0) { g.moveTo(x + 150, 314); g.lineTo(x + 162, 298); g.lineTo(x + 174, 314); } else { g.moveTo(x + 150, 314); g.lineTo(x + 162, 330); g.lineTo(x + 174, 314); }
        g.fill();
        if (actif) { g.globalAlpha = actif; g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 236, 327, 14 + (1 - actif) * 14, 0, 7); g.fill(); }
        g.globalAlpha = 1;
      }
    }
    function rond(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function canon(t, tir, jauge, houle) {
      var x = 500, y = 216 + houle;
      g.fillStyle = '#2b2b2b'; g.save(); g.translate(x, y); g.rotate(-0.2); g.fillRect(-28, -7, 34, 14); g.restore();
      g.fillStyle = '#8b5a2b'; g.beginPath(); g.arc(x, y + 6, 8, 0, 7); g.fill();
      // Jauge du canon autour d'un bouton rond, qui bat quand elle est pleine.
      var bx = 320, by = 270, pulse = jauge >= 1 && tir < 0 ? 1 + Math.sin(t / 80) * 0.08 : 1;
      g.fillStyle = 'rgba(255,248,228,.9)'; g.beginPath(); g.arc(bx, by, 22 * pulse, 0, 7); g.fill();
      g.strokeStyle = '#ffc93c'; g.lineWidth = 6; g.beginPath(); g.arc(bx, by, 22 * pulse, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * jauge); g.stroke();
      g.fillStyle = '#2b2b2b'; g.fillRect(bx - 12, by - 4, 20, 8);
      if (tir >= 0 && tir < 500) { var r = tir / 500; g.fillStyle = 'rgba(230,230,230,' + (1 - r) + ')'; g.beginPath(); g.arc(x - 34, y - 8, 12 + r * 26, 0, 7); g.fill(); g.fillStyle = 'rgba(255,170,40,' + (1 - r) + ')'; g.beginPath(); g.arc(x - 34, y - 8, 8, 0, 7); g.fill(); }
    }
    function ventLignes(ts) {
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
      for (var i = 0; i < 7; i++) { var x = ((ts * 260 + i * 140) % (W + 200)) - 100, y = 40 + (i * 37) % 200; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 8, x + 70, y); g.stroke(); }
    }
    function pluie(ts, t) {
      g.strokeStyle = 'rgba(200,220,255,.55)'; g.lineWidth = 1.5; g.beginPath();
      for (var i = 0; i < 70; i++) { var x = (i * 97 + ts * 400) % W, y = (i * 53 + ts * 700) % H; g.moveTo(x, y); g.lineTo(x - 6, y + 14); }
      g.stroke();
      var ec = t % 3100; if (ec < 120) { g.fillStyle = 'rgba(255,255,255,' + (0.5 - ec / 240) + ')'; g.fillRect(0, 0, W, H); }
    }

    requestAnimationFrame(image);
    return { arreter: function () { fini = true; } };
  }

  TC.lecons = { jouer: jouer, THEMES: THEMES };
})();
