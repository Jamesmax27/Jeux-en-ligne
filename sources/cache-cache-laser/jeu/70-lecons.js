/*
 * 70-lecons (Cache-Cache Laser) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Le sol sombre de l'arène, des cloisons au néon ; mon joueur porte un anneau blanc ; chaque joueur
 * est un casque clair sur un gilet de sa couleur, pistolet en avant.
 *  tirer    : je marche, je me tourne vers l'autre et je tire droit devant : touché, il s'en va.
 *  vue      : l'arène est dans le noir sauf ce que je vois ; l'autre apparaît quand je passe la porte.
 *  dernier  : trois joueurs ; le rouge touche le jaune, je touche le rouge : je reste le dernier.
 *  aide     : l'autre n'est pas tout à fait en face : mon rayon le touche quand même.
 *  chrono   : le temps file ; à la fin, celui qui a touché le plus gagne.
 *  equipe   : je vois ce que voit mon coéquipier ; mon rayon le traverse et touche le rouge.
 *  recharge : un tir raté, le pistolet se recharge (cercle qui se remplit), puis le bon tir.
 *  coin     : j'approche d'un coin dans le noir ; l'autre surgit, je tire le premier.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, PI = Math.PI;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3;
  var BORD = 4.0;                                   // demi-côté de l'arène dessinée

  // joueurs : { c, moi, cles: [[t, x, y]], vise: [[t0, t1, angle]] } ; tirs : [t, joueur, x1, y1] ;
  // sorties : [t, joueur] ; murs : [[x0, y0, x1, y1]] ; noir : vision limitée (yeux : mon équipe) ;
  // chrono : [t0, t1] ; marques : [t, joueur] (une touche comptée) ; etoile : [t, joueur] ; cone : joueur.
  var SCRIPTS = {
    tirer: {
      duree: 6.0,
      murs: [[-0.25, -2.4, 0.25, -0.9], [-0.25, 0.9, 0.25, 2.4]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.6], [1.4, -2.6, 0.2], [2.2, -1.7, 0.0], [6.0, -1.7, 0.0]] },
        { c: ROUGE, cles: [[0, 2.6, -2.6], [1.6, 2.3, -1.0], [2.5, 2.0, 0.05], [6.0, 2.0, 0.05]] },
      ],
      tirs: [[2.8, 0, 2.0, 0.0]],
      sorties: [[2.9, 1]],
    },
    vue: {
      duree: 7.2, noir: true,
      murs: [[-4, -0.25, 1.1, 0.25], [-1.6, -4, -1.1, -1.4], [2.6, 1.2, 4, 1.7]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.4], [2.0, 1.6, 2.2], [3.4, 2.0, 0.6], [4.2, 2.0, -1.0], [4.9, 1.6, -1.6], [7.2, 1.6, -1.6]] },
        { c: ROUGE, cles: [[0, -2.8, -2.6], [2.4, -0.6, -2.4], [4.0, -0.2, -1.6], [7.2, -0.2, -1.6]] },
      ],
      tirs: [[5.4, 0, -0.2, -1.65]],
      sorties: [[5.5, 1]],
    },
    dernier: {
      duree: 7.2,
      murs: [[-1.8, -1.8, -1.0, -1.0], [1.0, 1.0, 1.8, 1.8], [1.0, -1.8, 1.8, -1.0], [-1.8, 1.0, -1.0, 1.8]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.8, 2.8], [2.0, -2.8, 0.3], [3.2, -2.2, 0.0], [7.2, -2.2, 0.0]] },
        { c: ROUGE, cles: [[0, 2.8, -2.8], [1.2, 0.2, -2.6], [1.6, 0.2, -2.4], [3.0, 0.2, -0.6], [3.6, 0.3, 0.0], [7.2, 0.3, 0.0]], vise: [[1.6, 2.0, PI / 2]] },
        { c: JAUNE, cles: [[0, 2.8, 2.8], [1.8, 0.25, 1.6], [7.2, 0.25, 1.6]] },
      ],
      tirs: [[1.8, 1, 0.2, 1.6], [4.4, 0, 0.3, 0.0]],
      sorties: [[1.9, 2], [4.5, 1]],
      etoile: [5.6, 0],
    },
    aide: {
      duree: 5.6,
      murs: [[-0.6, -3.2, 0.6, -2.6], [-0.6, 2.6, 0.6, 3.2]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -3.0, 1.2], [1.4, -1.8, 0.0], [5.6, -1.8, 0.0]] },
        { c: ROUGE, cles: [[0, 3.0, -1.6], [1.8, 1.9, -0.42], [5.6, 1.9, -0.42]] },
      ],
      cone: 0,
      tirs: [[2.6, 0, 1.9, 0.0]],
      sorties: [[2.7, 1]],
    },
    chrono: {
      duree: 7.0,
      murs: [[-0.3, -0.3, 0.3, 0.3], [-2.6, -2.6, -2.0, -2.0], [2.0, 2.0, 2.6, 2.6]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.8, 1.0], [1.0, -1.6, 1.0], [7.0, -1.6, 1.0]] },
        { c: ROUGE, cles: [[0, 2.8, -1.0], [2.0, 1.4, -2.6], [3.6, -0.8, -2.6], [5.0, 2.6, -2.0], [7.0, 2.6, -1.0]] },
        { c: JAUNE, cles: [[0, 2.8, 2.8], [1.2, 1.2, 1.0], [7.0, 1.2, 1.0]] },
      ],
      tirs: [[1.6, 0, 1.2, 1.0]],
      sorties: [[1.7, 2]],
      marques: [[1.7, 0]],
      chrono: [0, 5.6],
      etoile: [5.7, 0],
    },
    equipe: {
      duree: 7.0, noir: true,
      murs: [[-4, -0.25, -0.4, 0.25], [0.4, -0.25, 4, 0.25], [-0.25, 1.6, 0.25, 4]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.6, 2.6], [1.6, -2.6, 1.0], [2.2, -2.3, 1.0], [7.0, -2.3, 1.0]], vise: [[2.2, 7.0, 0]] },
        { c: BLEU, cles: [[0, 0.0, 2.6], [1.4, -0.9, 1.0], [7.0, -0.9, 1.0]], vise: [[1.4, 7.0, -PI / 2]] },
        { c: ROUGE, cles: [[0, 2.8, -2.8], [2.4, 0.0, -1.6], [3.4, 1.6, 0.95], [7.0, 1.6, 0.95]] },
        { c: ROUGE, cles: [[0, -2.8, -2.8], [7.0, -2.0, -2.2]] },
      ],
      tirs: [[4.2, 0, 1.6, 1.0]],
      sorties: [[4.3, 2]],
    },
    recharge: {
      duree: 7.0,
      murs: [[0.8, -2.2, 1.4, -0.7], [0.8, 0.7, 1.4, 2.2]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.8, 2.4], [1.2, -2.0, 0.0], [7.0, -2.0, 0.0]], vise: [[1.2, 7.0, 0]] },
        { c: ROUGE, cles: [[0, 2.8, -2.8], [1.4, 2.2, -0.4], [1.8, 2.2, 0.0], [2.2, 2.2, 0.9], [3.6, 2.6, 2.2], [4.6, 2.2, 0.6], [5.0, 2.2, 0.0], [7.0, 2.2, 0.0]] },
      ],
      tirs: [[2.3, 0, 0.8, 0.0], [5.2, 0, 2.2, 0.0]],
      recharges: [[2.3, 3.0, 0], [5.2, 5.9, 0]],
      sorties: [[5.3, 1]],
    },
    coin: {
      duree: 6.8, noir: true,
      murs: [[-4, -0.25, 0.6, 0.25], [0.35, -4, 0.85, -0.25], [2.2, 1.5, 4, 2.0]],
      joueurs: [
        { c: BLEU, moi: true, cles: [[0, -2.8, 2.6], [1.8, -1.0, 1.0], [3.6, 1.4, 0.9], [4.2, 1.5, 0.5], [6.8, 1.5, 0.5]], vise: [[4.2, 6.8, -PI / 2]] },
        { c: ROUGE, cles: [[0, 2.8, -2.8], [2.6, 1.8, -2.4], [4.4, 1.5, -1.3], [6.8, 1.5, -1.3]] },
      ],
      tirs: [[4.7, 0, 1.5, -1.3]],
      sorties: [[4.8, 1]],
    },
  };

  function lecon(n) {
    var parNiveau = { 1: 'tirer', 2: 'vue', 3: 'dernier', 4: 'aide', 5: 'chrono', 6: 'equipe', 7: 'recharge', 8: 'coin' };
    if (parNiveau[n]) return parNiveau[n];
    var L = O.NIVEAUX[n - 1];
    if (L && L.eq) return 'equipe';
    return ['coin', 'dernier', 'vue', 'recharge'][n % 4];
  }

  // Position à l'instant t (en douceur entre deux clés).
  function position(cles, t) {
    if (t <= cles[0][0]) return [cles[0][1], cles[0][2]];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) { var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]); f = f * f * (3 - 2 * f); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    }
    var z = cles[cles.length - 1];
    return [z[1], z[2]];
  }
  // Où regarde un joueur : là où il marche (s'il s'arrête, là où il allait), sauf visée imposée.
  function cap(p, t) {
    if (p.vise) for (var i = 0; i < p.vise.length; i++) if (t >= p.vise[i][0] && t < p.vise[i][1]) return p.vise[i][2];
    var cles = p.cles, q = position(cles, t), d = position(cles, t + 0.08), dx = d[0] - q[0], dy = d[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) {
      for (var r = 0.1; r < 4; r += 0.1) { var av = position(cles, t - r); dx = q[0] - av[0]; dy = q[1] - av[1]; if (Math.abs(dx) + Math.abs(dy) > 0.002) break; }
    }
    return Math.abs(dx) + Math.abs(dy) < 0.002 ? -PI / 2 : Math.atan2(dy, dx);
  }

  var VIF = [];
  function rgb(i) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push(((h >> 16) & 255) + ',' + ((h >> 8) & 255) + ',' + (h & 255)); });
    return VIF[i];
  }
  function css(i, a) { return 'rgba(' + rgb(i) + ',' + (a === undefined ? 1 : a) + ')'; }
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -PI / 2 + k * PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function losange(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.6, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.6, y); ctx.closePath(); ctx.fill();
  }
  function halo(ctx, x, y, r, teinte, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + teinte + ',' + a + ')'); g.addColorStop(1, 'rgba(' + teinte + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fill();
  }

  // --- Lignes de vue (arène de la leçon : murs rectangulaires) -------------------------------------------
  // Distance jusqu'au premier mur sur le rayon (ox, oy) → (dx, dy), ou jusqu'au bord.
  function jusquAuMur(murs, ox, oy, dx, dy) {
    var best = 20;
    for (var i = 0; i < murs.length; i++) {
      var m = murs[i], t0 = -1e9, t1 = 1e9, ok = true;
      var lim = [[ox, dx, m[0], m[2]], [oy, dy, m[1], m[3]]];
      for (var k = 0; k < 2 && ok; k++) {
        var o = lim[k][0], d = lim[k][1], a = lim[k][2], b = lim[k][3];
        if (Math.abs(d) < 1e-9) { if (o < a || o > b) ok = false; continue; }
        var ta = (a - o) / d, tb = (b - o) / d;
        if (ta > tb) { var x = ta; ta = tb; tb = x; }
        if (ta > t0) t0 = ta; if (tb < t1) t1 = tb;
        if (t0 > t1) ok = false;
      }
      if (ok && t1 > 0 && t0 > 0 && t0 < best) best = t0;
    }
    // Bord de l'arène.
    var bx = dx > 0 ? (BORD - ox) / dx : dx < 0 ? (-BORD - ox) / dx : 1e9, by = dy > 0 ? (BORD - oy) / dy : dy < 0 ? (-BORD - oy) / dy : 1e9;
    return Math.min(best, bx, by);
  }
  function seVoient(murs, a, b) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
    if (l < 0.01) return true;
    return jusquAuMur(murs, a[0], a[1], dx / l, dy / l) >= l - 0.02;
  }

  // --- Dessins -------------------------------------------------------------------------------------------
  function joueur(ctx, s, X, Y, p, t, sortie, recharge) {
    var q = position(p.cles, t), a = cap(p, t), x = X(q[0]), y = Y(q[1]), r = s * 0.3;
    var ech = 1, blanc = false, eteint = false;
    if (sortie >= 0) {
      var u = t - sortie;
      blanc = u < 0.3 && Math.floor(u * 20) % 2 === 1; eteint = u >= 0.3;
      ech = u < 0.9 ? 1 : Math.max(0, 1 - (u - 0.9) / 0.5);
      // Colonne de lumière qui l'emporte.
      var col = u < 0.5 ? 0 : u < 0.9 ? (u - 0.5) / 0.4 : Math.max(0, 1 - (u - 0.9) / 0.6);
      if (col > 0) halo(ctx, x, y, r * 3.2, rgb(p.c), 0.75 * col);
      if (u < 1.1) for (var e = 0; e < 4; e++) { var an = t * 6 + e * PI / 2; etoile(ctx, x + Math.cos(an) * r * 1.5, y + Math.sin(an) * r * 1.5, r * 0.32, '#fff3a8'); }
      if (ech <= 0) return { x: x, y: y, a: a, r: r };
    }
    // Lueur du gilet au sol.
    if (!eteint) halo(ctx, x, y, r * 2.4, rgb(p.c), 0.3);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(ech, ech);
    // Ombre, épaules (gilet), capteurs.
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.ellipse(r * 0.08, r * 0.1, r * 1.0, r * 1.05, 0, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3f5e'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r * 1.0, 0, 0, PI * 2); ctx.fill();
    var neon = blanc ? '#ffffff' : eteint ? 'rgba(90,94,120,1)' : css(p.c);
    ctx.strokeStyle = neon; ctx.lineWidth = Math.max(2.5, s * 0.06);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r * 1.0, 0, 0, PI * 2); ctx.stroke();
    ctx.fillStyle = neon; ctx.beginPath(); ctx.arc(0, -r * 0.8, r * 0.17, 0, PI * 2); ctx.arc(0, r * 0.8, r * 0.17, 0, PI * 2); ctx.fill();
    // Bras et pistolet rond devant, bout lumineux.
    ctx.fillStyle = '#3a3f5e'; ctx.fillRect(r * 0.2, -r * 0.55, r * 0.6, r * 0.22); ctx.fillRect(r * 0.2, r * 0.33, r * 0.6, r * 0.22);
    ctx.fillStyle = eteint ? '#8a8fa8' : 'rgba(' + rgb(p.c) + ',0.55)';
    ctx.beginPath(); ctx.arc(r * 0.86, 0, r * 0.3, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ecff'; ctx.beginPath(); ctx.arc(r * 0.86, 0, r * 0.22, 0, PI * 2); ctx.fill();
    ctx.fillRect(r * 0.9, -r * 0.09, r * 0.45, r * 0.18);
    var pret = recharge < 0;
    ctx.fillStyle = pret && !eteint ? '#ffffff' : 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.arc(r * 1.38, 0, r * 0.12, 0, PI * 2); ctx.fill();
    // Casque clair et visière sombre bordée de néon (aucun visage).
    ctx.fillStyle = '#e6e9f8'; ctx.beginPath(); ctx.arc(-r * 0.05, 0, r * 0.5, 0, PI * 2); ctx.fill();
    ctx.fillStyle = '#0c0f24'; ctx.beginPath(); ctx.arc(-r * 0.05, 0, r * 0.5, -0.95, 0.95); ctx.lineTo(r * 0.12, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = neon; ctx.lineWidth = Math.max(1.5, s * 0.03); ctx.beginPath(); ctx.arc(-r * 0.05, 0, r * 0.5, -0.95, 0.95); ctx.stroke();
    ctx.restore();
    // Recharge : un cercle qui se remplit autour de moi.
    if (recharge >= 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r * 1.9, -PI / 2, -PI / 2 + recharge * PI * 2); ctx.stroke();
    }
    if (p.moi && sortie < 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.55 + Math.sin(t * 5) * 2, 0, PI * 2); ctx.stroke(); }
    return { x: x, y: y, a: a, r: r };
  }

  function dessiner(ctx, cv, sc, t, nuit) {
    var W = cv.width, H = cv.height, s = Math.min(W, H) / 2 / 4.6, cx = W / 2, cy = H / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Le fond de la salle, quelques points fluo, puis le sol de l'arène (dalles sombres, taches de peinture).
    ctx.fillStyle = '#07051a'; ctx.fillRect(0, 0, W, H);
    var x0 = X(-BORD), y0 = Y(-BORD), L = BORD * 2 * s;
    ctx.fillStyle = '#1c1b33'; ctx.fillRect(x0, y0, L, L);
    ctx.strokeStyle = 'rgba(130,120,200,0.14)'; ctx.lineWidth = 1;
    for (var g = -BORD + 1; g < BORD; g += 1) {
      ctx.beginPath(); ctx.moveTo(X(g), y0); ctx.lineTo(X(g), y0 + L); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, Y(g)); ctx.lineTo(x0 + L, Y(g)); ctx.stroke();
    }
    var TACHES = ['255,59,212', '139,255,58', '46,242,255', '255,240,74'];
    for (var b = 0; b < 18; b++) {
      ctx.fillStyle = 'rgba(' + TACHES[b % 4] + ',0.45)';
      ctx.beginPath(); ctx.arc(X(Math.sin(b * 12.9) * 3.6), Y(Math.cos(b * 7.3) * 3.6), 1.5 + (b % 3), 0, PI * 2); ctx.fill();
    }
    // Enceinte et cloisons au néon.
    ctx.strokeStyle = '#2d2a52'; ctx.lineWidth = s * 0.22; ctx.strokeRect(x0, y0, L, L);
    ctx.strokeStyle = 'rgba(176,91,255,0.9)'; ctx.lineWidth = 2; ctx.strokeRect(x0 + s * 0.06, y0 + s * 0.06, L - s * 0.12, L - s * 0.12);
    sc.murs.forEach(function (m, i) {
      var mx = X(m[0]), my = Y(m[1]), mw = (m[2] - m[0]) * s, mh = (m[3] - m[1]) * s;
      ctx.fillStyle = '#0c0b1a'; ctx.fillRect(mx + s * 0.06, my + s * 0.08, mw, mh);
      ctx.fillStyle = '#383270'; ctx.fillRect(mx, my, mw, mh);
      ctx.strokeStyle = i % 2 ? 'rgba(255,59,212,0.95)' : 'rgba(46,242,255,0.95)'; ctx.lineWidth = 2.5;
      ctx.strokeRect(mx + 1.5, my + 1.5, mw - 3, mh - 3);
    });
    // Où en est chaque joueur.
    var sorties = {}, i;
    (sc.sorties || []).forEach(function (so) { if (t >= so[0]) sorties[so[1]] = so[0]; });
    var recharges = {};
    (sc.recharges || []).forEach(function (rc) { if (t >= rc[0] && t < rc[1]) recharges[rc[2]] = (t - rc[0]) / (rc[1] - rc[0]); });
    // Les yeux (moi et mon équipe, encore en jeu) et ce qu'ils voient.
    var moiC = sc.joueurs[0].c, yeux = [], pos = [];
    sc.joueurs.forEach(function (p, k) {
      pos.push(position(p.cles, t));
      if (p.c === moiC && !(sorties[k] !== undefined)) yeux.push(k);
    });
    function vu(k) {
      if (!sc.noir || sc.joueurs[k].c === moiC) return true;
      for (var e = 0; e < yeux.length; e++) if (seVoient(sc.murs, pos[yeux[e]], pos[k])) return true;
      return false;
    }
    // Cône de la visée assistée (leçon « aide »).
    if (sc.cone !== undefined) {
      var pc = sc.joueurs[sc.cone], qc = position(pc.cles, t), ac = cap(pc, t);
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.moveTo(X(qc[0]), Y(qc[1]));
      ctx.arc(X(qc[0]), Y(qc[1]), s * 6, ac - 0.16, ac + 0.16); ctx.closePath(); ctx.fill();
    }
    // Joueurs (un joueur caché n'est pas dessiné ; un joueur sorti fait son effet puis s'en va).
    var places = [];
    sc.joueurs.forEach(function (p, k) {
      var so = sorties[k] !== undefined ? sorties[k] : -1;
      if (so < 0 && !vu(k)) { places.push(null); return; }
      places.push(joueur(ctx, s, X, Y, p, t, so, recharges[k] === undefined ? -1 : recharges[k]));
    });
    // Rayons : du canon, droit devant, pendant un court instant.
    (sc.tirs || []).forEach(function (tr) {
      var u = (t - tr[0]) / 0.35;
      if (u < 0 || u > 1) return;
      var p = sc.joueurs[tr[1]], q = position(p.cles, tr[0]), a = cap(p, tr[0]), r = s * 0.3;
      var xa = X(q[0]) + Math.cos(a) * r * 1.4, ya = Y(q[1]) + Math.sin(a) * r * 1.4, xb = X(tr[2]), yb = Y(tr[3]);
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = css(p.c, 0.55 * (1 - u)); ctx.lineWidth = s * 0.22 * (1 + u * 0.4);
      ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = Math.max(2, s * 0.06);
      ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke();
      ctx.restore();
      halo(ctx, xb, yb, s * 0.5, '255,243,168', 0.8 * (1 - u));
    });
    // Touches comptées (petits losanges au-dessus du joueur) et étoile de la victoire.
    (sc.marques || []).forEach(function (mq) {
      var pl = places[mq[1]];
      if (t >= mq[0] && pl) losange(ctx, pl.x, pl.y - s * 0.75, s * 0.13, '#8ff4ff');
    });
    if (sc.etoile && t >= sc.etoile[0] && places[sc.etoile[1]]) {
      var ue = Math.min(1, (t - sc.etoile[0]) / 0.4), pe = places[sc.etoile[1]];
      etoile(ctx, pe.x, pe.y - s * (0.7 + ue * 0.5), s * 0.34 * ue, '#ffcf3a');
    }
    // Vision limitée : tout est sombre sauf ce que voient mes yeux.
    if (sc.noir) {
      var nc = nuit.getContext('2d');
      if (nuit.width !== W || nuit.height !== H) { nuit.width = W; nuit.height = H; }
      nc.globalCompositeOperation = 'source-over'; nc.clearRect(0, 0, W, H);
      nc.fillStyle = 'rgba(5,4,16,0.82)'; nc.fillRect(0, 0, W, H);
      nc.globalCompositeOperation = 'destination-out'; nc.fillStyle = '#000';
      yeux.forEach(function (k) {
        var o = pos[k]; nc.beginPath();
        for (var a = 0; a < 180; a++) {
          var an = a * PI / 90, dx = Math.cos(an), dy = Math.sin(an), d = jusquAuMur(sc.murs, o[0], o[1], dx, dy) + 0.12;
          if (a) nc.lineTo(X(o[0] + dx * d), Y(o[1] + dy * d)); else nc.moveTo(X(o[0] + dx * d), Y(o[1] + dy * d));
        }
        nc.closePath(); nc.fill();
      });
      nc.globalCompositeOperation = 'source-over';
      ctx.drawImage(nuit, 0, 0);
    }
    // Chrono : un cercle qui se vide en haut à droite.
    if (sc.chrono) {
      var f = Math.max(0, Math.min(1, (t - sc.chrono[0]) / (sc.chrono[1] - sc.chrono[0]))), rx = W - s * 0.75, ry = s * 0.75, rr = s * 0.45;
      ctx.fillStyle = 'rgba(10,8,24,0.85)'; ctx.beginPath(); ctx.arc(rx, ry, rr * 1.2, 0, PI * 2); ctx.fill();
      ctx.fillStyle = f >= 1 ? '#ff4f6e' : '#8ff4ff'; ctx.beginPath(); ctx.moveTo(rx, ry); ctx.arc(rx, ry, rr, -PI / 2 + f * PI * 2, PI * 1.5); ctx.closePath(); ctx.fill();
    }
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = SCRIPTS[lecon(n)], ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false, nuit = document.createElement('canvas');
      function image() {
        if (fini) return;
        dessiner(ctx, cv, sc, ((performance.now() - t0) / 1000) % sc.duree, nuit);
        id = requestAnimationFrame(image);
      }
      image();
      return { arreter: function () { fini = true; cancelAnimationFrame(id); } };
    },
  };
})();
