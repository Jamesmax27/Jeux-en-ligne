/*
 * 28-affiche : l'affiche du jeu (window.JEL_AFFICHE), d'où le site tire la jaquette. Une scène composée,
 * sans texte ni interface : au cœur du volcan, l'hélico rouge, en grand, tire sur un hélico bleu touché ;
 * un geyser de lave éclaire la grotte, d'autres rivaux arrivent au loin.
 * Dessinée dans un cadre de 600 × 800 qui couvre l'écran.
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D, OB = RR.objets, TAU = Math.PI * 2;

  function roche(g, motif, ENVP, pts, lueur) {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    }
    g.closePath();
    g.save();
    g.fillStyle = motif || ENVP.roche; g.fill();
    g.fillStyle = 'rgba(20,8,8,.25)'; g.fill();
    g.lineWidth = 9; g.strokeStyle = ENVP.liseré; g.globalAlpha = 0.55; g.stroke();
    g.globalAlpha = 1; g.lineWidth = 4; g.strokeStyle = ENVP.trait; g.stroke();
    if (lueur) {
      g.clip();
      lueur.forEach(function (l) {
        g.beginPath(); g.moveTo(l[0], l[1]);
        for (var k = 2; k < l.length; k += 2) g.lineTo(l[k], l[k + 1]);
        g.lineWidth = 7; g.strokeStyle = 'rgba(255,120,30,.55)'; g.stroke();
        g.lineWidth = 2.5; g.strokeStyle = '#ffd36e'; g.stroke();
      });
    }
    g.restore();
  }

  function dessiner(g, w, h, t, ar) {
    var s = Math.max(w / 600, h / 800), ox = (w - 600 * s) / 2, oy = (h - 800 * s) / 2, ENVP = RR.ENV[2];
    // Fond : ciel du volcan, lointains, braises.
    RR.arene.fond(g, 2, 900 + t * 6, 700, w, h, s, t, ar.A);
    g.save();
    g.translate(ox, oy); g.scale(s, s);
    // Grande lueur de lave derrière la scène (la source de lumière).
    var lu = g.createRadialGradient(430, 520, 20, 430, 520, 520);
    lu.addColorStop(0, 'rgba(255,214,120,.95)'); lu.addColorStop(0.25, 'rgba(255,150,50,.65)'); lu.addColorStop(0.6, 'rgba(220,70,30,.25)'); lu.addColorStop(1, 'rgba(120,20,10,0)');
    g.fillStyle = lu; g.fillRect(0, 0, 600, 800);
    // Arrière-plan : parois lointaines, plus pâles.
    g.globalAlpha = 0.55;
    roche(g, ar.motif, ENVP, [[-40, 300], [60, 240], [120, 330], [90, 470], [-40, 520]], null);
    roche(g, ar.motif, ENVP, [[640, 160], [540, 190], [500, 300], [560, 380], [640, 390]], null);
    g.globalAlpha = 1;
    // Rival lointain (vert), dans la brume.
    g.save(); g.globalAlpha = 0.7;
    g.translate(120, 210); g.scale(1.5, 1.5);
    OB.helico(g, 0, 0, { co: RR.COULEURS[3], fa: 1, incl: 0.12, t: t, ph: 2 });
    g.restore();
    // Geyser de lave qui jaillit à gauche.
    var avance = 0.55 + Math.sin(t * 2.2) * 0.1;
    g.save(); g.translate(150, 760); g.scale(1.35, 1.35);
    OB.geyser(g, 0, 0, 2, t, avance);
    g.restore();
    // Rival bleu, touché, en haut à droite.
    var bx = 470, by = 200 + Math.sin(t * 2.6) * 6;
    g.save(); g.translate(bx, by); g.scale(2.7, 2.7);
    OB.helico(g, 0, 0, { co: RR.COULEURS[1], fa: -1, incl: -0.22, t: t, ph: 1, flash: 0.35 + Math.sin(t * 20) * 0.25 });
    g.restore();
    // Rafale de balles de l'hélico rouge vers le bleu.
    // Bouche du canon : (24, 4.5) du dessin, incliné de −0,34 rad, × 5,4.
    var hx = 250, hy = 440 + Math.sin(t * 2) * 5, mx = hx + 130, my = hy - 20;
    var dx = bx - 30 - mx, dy = by + 12 - my, L = Math.hypot(dx, dy);
    for (var i = 0; i < 5; i++) {
      var k = ((t * 2.4 + i / 5) % 1), x = mx + 40 * dx / L + dx * k * 0.85, y = my + 40 * dy / L + dy * k * 0.85;
      g.save(); g.translate(x, y); g.scale(2.2, 2.2);
      OB.balle(g, 0, 0, dx / L, dy / L, RR.COULEURS[0]);
      g.restore();
    }
    // Étincelles sur le bleu (effets du jeu).
    RR.effets.dessiner(g, -100, -100, 700, 900);
    // Le héros : l'hélico rouge, en grand, cabré vers sa cible.
    g.save(); g.translate(hx, hy); g.scale(5.4, 5.4);
    // contour clair (lumière de la lave derrière)
    g.shadowColor = 'rgba(255,200,110,.9)'; g.shadowBlur = 6;
    OB.helico(g, 0, 0, { co: RR.COULEURS[0], fa: 1, incl: -0.34, t: t, ph: 0 });
    g.restore();
    // Éclair du canon.
    var fl = 0.6 + Math.sin(t * 40) * 0.4;
    var mg = g.createRadialGradient(mx, my, 2, mx, my, 46 * fl);
    mg.addColorStop(0, 'rgba(255,255,230,1)'); mg.addColorStop(0.4, 'rgba(255,220,120,.8)'); mg.addColorStop(1, 'rgba(255,160,40,0)');
    g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 46 * fl, 0, TAU); g.fill();
    // Premier plan : rocher et stalactite coupés par les bords, fissures de lave.
    roche(g, ar.motif, ENVP, [[-60, 590], [80, 610], [200, 690], [330, 700], [470, 650], [660, 620], [660, 860], [-60, 860]],
      [[120, 680, 160, 720, 150, 780], [420, 670, 460, 720, 520, 760], [560, 650, 600, 690]]);
    roche(g, ar.motif, ENVP, [[380, -40], [470, 30], [530, 60], [560, 120], [600, 90], [660, 40], [660, -40]], null);
    // Bas plus sombre (bandeau du titre posé par le site).
    var bas = g.createLinearGradient(0, 600, 0, 800);
    bas.addColorStop(0, 'rgba(15,8,8,0)'); bas.addColorStop(1, 'rgba(15,8,8,.55)');
    g.fillStyle = bas; g.fillRect(0, 600, 600, 200);
    g.restore();
  }

  RR.affiche = function () {
    document.body.classList.add('affiche');
    try { document.querySelectorAll('.jel-langue').forEach(function (el) { el.style.display = 'none'; }); } catch (e) { /* rien */ }
    var cv = RR.$('monde'), g = cv.getContext('2d'), t0 = performance.now(), dernier = t0, prochaine = 0;
    var ar = RR.arene.batir(D.CARTES.indexOf('cratere'));
    function image(maintenant) {
      requestAnimationFrame(image);
      var w = window.innerWidth, h = window.innerHeight, r = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
      var t = 1.2 + ((maintenant || t0) - t0) / 1000, dt = Math.min(0.1, ((maintenant || t0) - dernier) / 1000);
      dernier = maintenant || t0;
      if (t > prochaine) {
        prochaine = t + 0.18;
        RR.effets.etincelles(430, 205, 9, '#ffe9a0', -1, 0.3);
        if (Math.random() < 0.3) RR.effets.fumee(440, 215, true);
      }
      RR.effets.avancer(dt);
      g.setTransform(r, 0, 0, r, 0, 0);
      dessiner(g, w, h, t, ar);
    }
    RR.effets.explosion(455, 230, 0.7, null);
    requestAnimationFrame(image);
  };
})();
