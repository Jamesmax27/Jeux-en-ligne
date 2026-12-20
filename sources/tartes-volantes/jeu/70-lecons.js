/*
 * 70-lecons (Tartes Volantes) : petites animations de la fiche d'un niveau (dessin 2D vu du dessus, sans
 * texte). Une cuisine carrelée bordée d'un comptoir où sont posées les machines ; mon marmiton porte un
 * anneau blanc, ses toques sont les petits ronds blancs au-dessus de lui.
 *  tarte  : une cible rose s'allume sous moi, je m'écarte ; la tarte suivante, je la renvoie d'un coup de
 *           poêle sur le marmiton rouge.
 *  tomate : une bande rouge montre où file la tomate ; je sors de la bande, puis je renvoie la suivante.
 *  pois   : un éventail vert ; je me cache derrière l'îlot, les petits pois s'y écrasent.
 *  equipe : je renvoie une tomate : elle traverse mon coéquipier sans rien lui faire et touche un rouge.
 *  sorti  : le rouge perd sa dernière toque, il est sonné, puis il saute sur le comptoir et encourage.
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var BLEU = 0, ROUGE = 1, VERT = 2, JAUNE = 3, OR = 8;
  var BORD = 4, COMPTOIR = 5;            // la cuisine va de −4 à 4, le comptoir jusqu'à 5

  // machines : [x, y, sorte, [allumée de t0 à t1]…, direction visée [dx, dy]] ;
  // alertes : { s: sorte, t: [t0, t1], de: [x, y], a: [x, y] } (tarte : cible en a) ;
  // projectiles : { s, cles: [[t, x, y]], cloche: [t0, t1] (tarte en vol), plate: t (devient une assiette) } ;
  // taches : [t, x, y, sorte] ; meubles : [x, y, largeur, hauteur] ;
  // marmitons : { c, moi, cles, poele: [[t0, t1]], touche: [[t, sorte]], toques: [[t, n]], sonne: [t0, t1],
  //   bord: t (saute sur le comptoir) } ; evts : [t, 'etoile', x, y].
  var SCRIPTS = {
    tarte: {
      duree: 7.4,
      machines: [[0, -4.5, 0, [[0.2, 1.0]], [0, 1]], [-2.6, -4.5, 0, [[3.0, 3.8]], [0.45, 1]]],
      alertes: [{ s: 0, t: [0.2, 1.0], a: [0.4, 1.4] }, { s: 0, t: [3.0, 3.8], a: [2.0, 1.6] }],
      projectiles: [
        { s: 0, cles: [[1.0, 0, -4.4], [2.3, 0.4, 1.4]], cloche: [1.0, 2.3] },
        { s: 0, cles: [[3.8, -2.6, -4.4], [4.9, 2.0, 1.6], [5.6, -2.1, -1.2]], cloche: [3.8, 4.9], plate: 4.9 },
      ],
      taches: [[2.3, 0.4, 1.4, 0], [5.6, -2.1, -1.2, 0]],
      meubles: [[0.2, -1.9, 1.6, 0.9]],
      marmitons: [
        { c: BLEU, moi: true, cles: [[0, 0.4, 1.4], [1.2, 0.4, 1.4], [1.9, 2.0, 1.6], [7.4, 2.0, 1.6]], poele: [[4.6, 5.1]] },
        { c: ROUGE, cles: [[0, -2.6, 0.4], [2.6, -2.3, -0.4], [4.4, -2.1, -1.2], [7.4, -2.1, -1.2]], touche: [[5.6, 0]], toques: [[5.6, 2]] },
      ],
      evts: [[2.4, 'etoile', 2.0, 1.6], [5.6, 'etoile', -2.1, -1.2]],
    },
    tomate: {
      duree: 7.0,
      machines: [[4.5, 0.2, 1, [[0.2, 0.9]], [-1, 0]], [4.5, 1.6, 1, [[2.9, 3.6]], [-1, 0]]],
      alertes: [{ s: 1, t: [0.2, 0.9], de: [4.5, 0.2], a: [-4, 0.2] }, { s: 1, t: [2.9, 3.6], de: [4.5, 1.6], a: [-4, 1.6] }],
      projectiles: [
        { s: 1, cles: [[0.9, 4.4, 0.2], [2.0, -4.0, 0.2]] },
        { s: 1, cles: [[3.6, 4.4, 1.6], [4.0, 1.4, 1.6], [4.7, -2.0, -1.4]] },
      ],
      taches: [[2.0, -4.2, 0.2, 1], [4.7, -2.0, -1.4, 1]],
      meubles: [[-1.0, 3.0, 1.2, 0.8]],
      marmitons: [
        { c: BLEU, moi: true, cles: [[0, 1.0, 0.2], [0.4, 1.0, 0.2], [0.9, 1.0, 1.6], [7.0, 1.0, 1.6]], poele: [[3.75, 4.2]] },
        { c: ROUGE, cles: [[0, -2.6, -2.4], [3.0, -2.0, -1.4], [7.0, -2.0, -1.4]], touche: [[4.7, 1]], toques: [[4.7, 2]] },
      ],
      evts: [[1.4, 'etoile', 1.0, 1.6], [4.7, 'etoile', -2.0, -1.4]],
    },
    pois: {
      duree: 6.4,
      machines: [[0, -4.5, 2, [[0.4, 1.1]], [0, 1]]],
      alertes: [{ s: 2, t: [0.4, 1.1], de: [0, -4.5], a: [0.1, 1.6] }],
      projectiles: [
        { s: 2, cles: [[1.1, 0, -4.4], [1.8, 0, -0.35]] },
        { s: 2, cles: [[1.1, 0, -4.4], [1.85, -1.27, -0.35]] },
        { s: 2, cles: [[1.1, 0, -4.4], [1.85, 1.27, -0.35]] },
        { s: 2, cles: [[1.1, 0, -4.4], [2.2, -3.5, 0.9]] },
        { s: 2, cles: [[1.1, 0, -4.4], [2.3, 4.0, 1.5]] },
      ],
      taches: [[1.8, 0, -0.35, 2], [1.85, -1.27, -0.35, 2], [1.85, 1.27, -0.35, 2], [2.3, 4.0, 1.5, 2]],
      meubles: [[0, 0.2, 3.0, 1.0]],
      marmitons: [
        { c: BLEU, moi: true, cles: [[0, 2.4, 0.9], [0.5, 2.4, 0.9], [1.0, 0.1, 1.5], [6.4, 0.1, 1.5]] },
        { c: ROUGE, cles: [[0, -3.0, 2.6], [1.6, -3.5, 0.9], [6.4, -3.5, 0.9]], touche: [[2.2, 2]], toques: [[2.2, 2]] },
      ],
      evts: [[2.0, 'etoile', 0.1, 1.5]],
    },
    equipe: {
      duree: 7.0,
      machines: [[-4.5, 1.8, 1, [[0.5, 1.2]], [1, 0]]],
      alertes: [{ s: 1, t: [0.5, 1.2], de: [-4.5, 1.8], a: [4, 1.8] }],
      projectiles: [{ s: 1, cles: [[1.2, -4.4, 1.8], [1.75, 0.1, 1.8], [2.9, -2.2, -2.2]] }],
      taches: [[2.9, -2.2, -2.2, 1]],
      meubles: [[2.0, -0.6, 1.0, 1.4]],
      marmitons: [
        { c: BLEU, moi: true, cles: [[0, 0.6, 2.2], [1.0, 0.5, 1.8], [7.0, 0.5, 1.8]], poele: [[1.6, 2.0]] },
        { c: BLEU, cles: [[0, -0.2, 0.8], [1.4, -0.8, 0.35], [7.0, -0.8, 0.35]] },
        { c: ROUGE, cles: [[0, -2.8, -1.4], [2.0, -2.2, -2.2], [7.0, -2.2, -2.2]], touche: [[2.9, 1]], toques: [[2.9, 2]] },
        { c: ROUGE, cles: [[0, 3.0, -2.4], [3.0, 3.1, -1.8], [7.0, 2.6, -2.6]] },
      ],
      evts: [[2.9, 'etoile', -2.2, -2.2]],
    },
    sorti: {
      duree: 7.6,
      machines: [[4.5, -1.0, 0, [[0.3, 0.9]], [-1, 0.8]]],
      alertes: [{ s: 0, t: [0.3, 0.9], a: [1.5, 1.5] }],
      projectiles: [{ s: 0, cles: [[0.9, 4.4, -1.0], [1.9, 1.5, 1.5], [2.6, -1.5, -1.0]], cloche: [0.9, 1.9], plate: 1.9 }],
      taches: [[2.6, -1.5, -1.0, 0]],
      meubles: [[-1.6, 2.2, 1.0, 1.0]],
      marmitons: [
        { c: BLEU, moi: true, cles: [[0, 1.7, 2.2], [0.8, 1.5, 1.5], [7.6, 1.5, 1.5]], poele: [[1.6, 2.1]] },
        { c: ROUGE, cles: [[0, -2.2, -0.4], [2.0, -1.5, -1.0], [3.7, -1.5, -1.0], [4.4, -1.5, -4.5], [7.6, -1.5, -4.5]], touche: [[2.6, 0]], toques: [[0, 1], [2.6, 0]], sonne: [2.6, 3.7], bord: 3.7 },
        { c: JAUNE, cles: [[0, 2.6, -2.6], [3.4, 2.2, -1.9], [7.6, 2.8, -2.4]] },
      ],
      evts: [[2.6, 'etoile', -1.5, -1.0], [4.6, 'etoile', -1.5, -4.5]],
    },
  };

  function lecon(n) {
    if (n === 1) return 'tarte';
    if (n === 2) return 'tomate';
    if (n === 3) return 'sorti';
    if (n === 4) return 'pois';
    var L = O.NIVEAUX[n - 1];
    if (L.eq) return 'equipe';
    return ['sorti', 'pois', 'tomate', 'tarte'][n % 4];
  }

  // Position à l'instant t (en douceur entre deux clés ; lin : sans adoucir, pour les projectiles).
  function position(cles, t, lin) {
    if (t <= cles[0][0]) return [cles[0][1], cles[0][2]];
    for (var i = 0; i + 1 < cles.length; i++) {
      var a = cles[i], b = cles[i + 1];
      if (t <= b[0]) { var f = (t - a[0]) / Math.max(0.001, b[0] - a[0]); if (!lin) f = f * f * (3 - 2 * f); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
    }
    var z = cles[cles.length - 1];
    return [z[1], z[2]];
  }
  function dans(l, t) { if (!l) return -1; for (var i = 0; i < l.length; i++) if (t >= l[i][0] && t < l[i][1]) return (t - l[i][0]) / (l[i][1] - l[i][0]); return -1; }
  function valeurA(l, t, defaut) { var v = defaut; if (l) l.forEach(function (x) { if (t >= x[0]) v = x[1]; }); return v; }

  var VIF = [];
  function css(i, a) {
    if (!VIF.length) F.COULEURS.forEach(function (h) { VIF.push([(h >> 16) & 255, (h >> 8) & 255, h & 255]); });
    var c = i === OR ? [255, 207, 58] : VIF[i];
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a === undefined ? 1 : a) + ')';
  }
  var ALERTE = ['255,92,147', '255,59,48', '54,184,47'];
  function etoile(ctx, x, y, r, couleur) {
    ctx.fillStyle = couleur; ctx.beginPath();
    for (var k = 0; k < 10; k++) {
      var a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
      if (k) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }
  function rondArrondi(ctx, x, y, l, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + l - r, y); ctx.quadraticCurveTo(x + l, y, x + l, y + r);
    ctx.lineTo(x + l, y + h - r); ctx.quadraticCurveTo(x + l, y + h, x + l - r, y + h); ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function disque(ctx, x, y, r, couleur) { ctx.fillStyle = couleur; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }

  // Tarte vue du dessus : crème, bord doré, cerise.
  function tarte(ctx, x, y, r, tourne) {
    disque(ctx, x, y, r, '#e9a95a');
    disque(ctx, x, y, r * 0.8, '#fff6e6');
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.28, 0, Math.PI * 2); ctx.fill();
    disque(ctx, x + Math.cos(tourne) * r * 0.2, y + Math.sin(tourne) * r * 0.2, r * 0.2, '#e8283c');
  }
  function projectile(ctx, s, x, y, r, t) {
    if (s === 1) { disque(ctx, x, y, r * 0.62, '#e8283c'); disque(ctx, x - r * 0.18, y - r * 0.2, r * 0.18, '#ff9a9a'); disque(ctx, x, y - r * 0.05, r * 0.14, '#3fae3f'); }
    else if (s === 2) { disque(ctx, x, y, r * 0.3, '#5fc23a'); disque(ctx, x - r * 0.08, y - r * 0.1, r * 0.1, '#c8f5a0'); }
    else tarte(ctx, x, y, r * 0.75, t * 6);
  }
  function eclaboussure(ctx, x, y, r, s, a) {
    var c = s === 1 ? '232,40,60' : s === 2 ? '95,194,58' : '255,246,230';
    ctx.fillStyle = 'rgba(' + c + ',' + a.toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    for (var k = 0; k < 7; k++) { var an = k * 0.9 + 0.4, d = r * (1.05 + (k % 3) * 0.18); ctx.beginPath(); ctx.arc(x + Math.cos(an) * d, y + Math.sin(an) * d, r * (0.22 + (k % 2) * 0.12), 0, Math.PI * 2); ctx.fill(); }
  }

  function marmiton(ctx, s, X, Y, p, t) {
    var q = position(p.cles, t), dir = position(p.cles, t + 0.08), dx = dir[0] - q[0], dy = dir[1] - q[1];
    if (Math.abs(dx) + Math.abs(dy) < 0.002) { var av = position(p.cles, t - 0.08); dx = q[0] - av[0]; dy = q[1] - av[1]; }
    var cap = Math.abs(dx) + Math.abs(dy) < 0.002 ? -Math.PI / 2 : Math.atan2(dy, dx);
    var bord = p.bord !== undefined && t >= p.bord, h = 0;
    if (bord) { var u = Math.min(1, (t - p.bord) / 0.7); h = Math.sin(u * Math.PI) * 0.5 + (u >= 1 ? Math.abs(Math.sin(t * 7)) * 0.12 : 0); cap = Math.PI / 2; }
    var sonne = dans(p.sonne ? [p.sonne] : null, t), poele = dans(p.poele, t);
    var x = X(q[0]), y = Y(q[1]), r = s * 0.5, nt = valeurA(p.toques, t, 3);
    // Ombre.
    ctx.fillStyle = 'rgba(90,60,40,0.25)';
    ctx.beginPath(); ctx.ellipse(x + s * 0.06, y + s * 0.08, r, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    y -= h * s;
    // Corps : veste blanche, tablier de l'équipe devant.
    ctx.save(); ctx.translate(x, y); ctx.rotate(cap);
    disque(ctx, 0, 0, r, '#fbfbf7');
    ctx.fillStyle = css(p.c); ctx.beginPath(); ctx.arc(0, 0, r, -1.0, 1.0); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, r * 0.98, -1.0, 1.0); ctx.lineTo(0, 0); ctx.fill();
    // Poêle : dans la main droite, ou levée devant pendant le coup.
    var py = r * 0.95;
    if (poele >= 0 && !bord) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.9 * (1 - poele)).toFixed(2) + ')'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, r * 1.75, -0.9, 0.9); ctx.stroke();
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = Math.max(2, s * 0.06); ctx.beginPath(); ctx.moveTo(r * 0.5, r * 0.4); ctx.lineTo(r * 1.05, r * 0.15); ctx.stroke();
      disque(ctx, r * 1.45, 0, r * 0.55, '#4a4e5a'); disque(ctx, r * 1.45, 0, r * 0.4, '#6b7080');
    } else if (!bord) {
      ctx.strokeStyle = '#6b4a2e'; ctx.lineWidth = Math.max(2, s * 0.05); ctx.beginPath(); ctx.moveTo(r * 0.1, py); ctx.lineTo(r * 0.55, py * 1.25); ctx.stroke();
      disque(ctx, r * 0.85, py * 1.45, r * 0.38, '#4a4e5a');
    }
    // Tête et toque.
    disque(ctx, r * 0.1, 0, r * 0.55, '#ffd9bb');
    if (nt > 0) { disque(ctx, r * 0.05, 0, r * 0.45, '#ffffff'); ctx.strokeStyle = '#d9dde6'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(r * 0.05, 0, r * 0.45, 0, Math.PI * 2); ctx.stroke(); }
    ctx.restore();
    // Barbouillé : crème, tomate ou petits pois sur lui.
    var touche = null; if (p.touche) p.touche.forEach(function (k) { if (t >= k[0] && t < k[0] + 1.8) touche = k; });
    if (touche) eclaboussure(ctx, x + r * 0.1, y - r * 0.1, r * 0.45, touche[1], 0.95);
    // Toques : petits ronds blancs au-dessus de lui.
    for (var i = 0; i < nt; i++) { disque(ctx, x + (i - (nt - 1) / 2) * r * 0.62, y - r * 1.55, r * 0.24, '#ffffff'); ctx.strokeStyle = 'rgba(80,60,50,0.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x + (i - (nt - 1) / 2) * r * 0.62, y - r * 1.55, r * 0.24, 0, Math.PI * 2); ctx.stroke(); }
    if (sonne >= 0) for (var e = 0; e < 3; e++) { var an = t * 5 + e * 2.1; etoile(ctx, x + Math.cos(an) * r * 1.2, y + Math.sin(an) * r * 1.2, r * 0.28, '#ffe14d'); }
    if (bord && t - p.bord > 0.7) { ctx.strokeStyle = css(p.c, 0.8); ctx.lineWidth = 2.5; for (var b = 0; b < 2; b++) { ctx.beginPath(); ctx.arc(x, y, r * (1.3 + b * 0.35 + (t * 1.5 % 0.35)), Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); } }
    if (p.moi) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * 1.45 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke(); }
  }

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, Hh = cv.height, s = Math.min(W, Hh) / 2 / (COMPTOIR + 0.15), cx = W / 2, cy = Hh / 2;
    function X(x) { return cx + x * s; }
    function Y(y) { return cy + y * s; }
    // Fond, comptoir, carrelage.
    ctx.fillStyle = '#f3e2c8'; ctx.fillRect(0, 0, W, Hh);
    ctx.fillStyle = '#8fd6c0'; rondArrondi(ctx, X(-COMPTOIR), Y(-COMPTOIR), 2 * COMPTOIR * s, 2 * COMPTOIR * s, s * 0.3); ctx.fill();
    ctx.fillStyle = '#eec795'; rondArrondi(ctx, X(-COMPTOIR + 0.08), Y(-COMPTOIR + 0.08), (2 * COMPTOIR - 0.16) * s, (2 * COMPTOIR - 0.16) * s, s * 0.25); ctx.fill();
    for (var i = -BORD; i < BORD; i++) for (var j = -BORD; j < BORD; j++) {
      ctx.fillStyle = (i + j) & 1 ? '#f7c2ac' : '#fff3dc';
      ctx.fillRect(X(i), Y(j), s + 0.5, s + 0.5);
    }
    ctx.strokeStyle = 'rgba(120,80,50,0.25)'; ctx.lineWidth = 2; ctx.strokeRect(X(-BORD), Y(-BORD), 2 * BORD * s, 2 * BORD * s);
    // Meubles.
    (sc.meubles || []).forEach(function (m) {
      ctx.fillStyle = 'rgba(90,60,40,0.25)'; rondArrondi(ctx, X(m[0] - m[2] / 2) + s * 0.08, Y(m[1] - m[3] / 2) + s * 0.1, m[2] * s, m[3] * s, s * 0.18); ctx.fill();
      ctx.fillStyle = '#ff9f8a'; rondArrondi(ctx, X(m[0] - m[2] / 2), Y(m[1] - m[3] / 2), m[2] * s, m[3] * s, s * 0.18); ctx.fill();
      ctx.fillStyle = '#f4f1ec'; rondArrondi(ctx, X(m[0] - m[2] / 2) + s * 0.08, Y(m[1] - m[3] / 2) + s * 0.08, m[2] * s - s * 0.16, m[3] * s - s * 0.16, s * 0.14); ctx.fill();
    });
    // Éclaboussures au sol.
    (sc.taches || []).forEach(function (k) { if (t >= k[0]) eclaboussure(ctx, X(k[1]), Y(k[2]), s * (k[3] === 2 ? 0.12 : 0.35) * Math.min(1, (t - k[0]) / 0.15), k[3], 0.9); });
    // Alertes au sol.
    sc.alertes.forEach(function (al) {
      if (t < al.t[0] || t >= al.t[1]) return;
      var f = (t - al.t[0]) / (al.t[1] - al.t[0]), clign = f > 0.6 && Math.sin(t * 30) < 0 ? 0.5 : 1;
      if (al.s === 0) {
        var R = s * 0.85 * (1.5 - 0.5 * f);
        ctx.strokeStyle = 'rgba(' + ALERTE[0] + ',' + (0.9 * clign).toFixed(2) + ')'; ctx.lineWidth = Math.max(3, s * 0.1);
        ctx.beginPath(); ctx.arc(X(al.a[0]), Y(al.a[1]), R, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(' + ALERTE[0] + ',' + (0.25 * clign).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(X(al.a[0]), Y(al.a[1]), R, 0, Math.PI * 2); ctx.fill();
        return;
      }
      var dx = al.a[0] - al.de[0], dy = al.a[1] - al.de[1], l = Math.sqrt(dx * dx + dy * dy); dx /= l; dy /= l;
      var nb = al.s === 2 ? 5 : 1, larg = al.s === 2 ? 0.3 : 0.5;
      for (var p = 0; p < nb; p++) {
        var an = (p - (nb - 1) / 2) * 0.295, co = Math.cos(an), si = Math.sin(an), rx = dx * co - dy * si, ry = dx * si + dy * co;
        ctx.save(); ctx.translate(X(al.de[0]), Y(al.de[1])); ctx.rotate(Math.atan2(ry, rx));
        ctx.fillStyle = 'rgba(' + ALERTE[al.s] + ',' + (0.45 * clign).toFixed(2) + ')';
        var long = 9 * s * Math.min(1, 0.3 + f * 1.4);
        ctx.fillRect(0, -larg / 2 * s, long, larg * s);
        ctx.fillStyle = 'rgba(255,255,255,' + (0.7 * clign).toFixed(2) + ')';
        for (var c = (t * 2.4 % 0.9) * s; c < long; c += 0.9 * s) { ctx.beginPath(); ctx.moveTo(c + larg * 0.35 * s, 0); ctx.lineTo(c, -larg * 0.32 * s); ctx.lineTo(c, larg * 0.32 * s); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
    });
    // Machines sur le comptoir.
    sc.machines.forEach(function (m) {
      var x = X(m[0]), y = Y(m[1]), allumee = dans(m[3], t) >= 0, couleur = ['#ffc2d4', '#ff6b6b', '#8ee06a'][m[2]];
      disque(ctx, x, y, s * 0.55, '#8a8f99'); disque(ctx, x, y, s * 0.45, couleur);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(m[4][1], m[4][0]));
      ctx.fillStyle = '#fff1d6'; ctx.fillRect(s * 0.12, -s * 0.13, s * 0.58, s * 0.26);
      ctx.restore();
      var on = allumee && Math.sin(t * 26) > -0.2;
      if (on) { var g = ctx.createRadialGradient(x, y, 0, x, y, s * 0.8); g.addColorStop(0, 'rgba(255,194,51,0.85)'); g.addColorStop(1, 'rgba(255,194,51,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, s * 0.8, 0, Math.PI * 2); ctx.fill(); }
      disque(ctx, x, y, s * 0.17, on ? '#ffb000' : '#fff6d8');
    });
    // Marmitons, puis projectiles par-dessus.
    sc.marmitons.forEach(function (p) { marmiton(ctx, s, X, Y, p, t); });
    sc.projectiles.forEach(function (pr) {
      var t0 = pr.cles[0][0], t1 = pr.cles[pr.cles.length - 1][0];
      if (t < t0 || t >= t1) return;
      var q = position(pr.cles, t, true), h = 0, cl = dans(pr.cloche ? [pr.cloche] : null, t);
      if (cl >= 0) {
        h = Math.sin(cl * Math.PI) * 1.6;
        var fin = position(pr.cles, pr.cloche[1], true);
        ctx.fillStyle = 'rgba(90,60,40,' + (0.15 + 0.3 * cl).toFixed(2) + ')'; ctx.beginPath(); ctx.arc(X(fin[0]), Y(fin[1]), s * (0.15 + 0.35 * cl), 0, Math.PI * 2); ctx.fill();
      }
      var assiette = pr.plate !== undefined && t >= pr.plate;
      var r = s * (pr.s === 0 ? 0.72 : 0.66) * (1 + h * 0.25);
      if (assiette) {
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2;
        var av = position(pr.cles, t - 0.12, true); ctx.beginPath(); ctx.moveTo(X(av[0]), Y(av[1])); ctx.lineTo(X(q[0]), Y(q[1])); ctx.stroke();
      }
      projectile(ctx, pr.s, X(q[0]), Y(q[1]) - h * s, r, t);
    });
    // Étoiles qui montent : esquive, renvoi qui touche, marmiton qui encourage.
    sc.evts.forEach(function (ev) {
      if (t < ev[0] || t > ev[0] + 1.2) return;
      var u = (t - ev[0]) / 1.2;
      etoile(ctx, X(ev[2]), Y(ev[3]) - s * (0.6 + u * 0.8), s * 0.3 * (1 - u * 0.3), css(OR, 1 - u * 0.6));
    });
  }

  F.lecons = {
    jouer: function (cv, n) {
      var sc = SCRIPTS[lecon(n)], ctx = cv.getContext('2d'), t0 = performance.now(), id = 0, fini = false;
      function image() {
        if (fini) return;
        dessiner(ctx, cv, sc, ((performance.now() - t0) / 1000) % sc.duree);
        id = requestAnimationFrame(image);
      }
      image();
      return { arreter: function () { fini = true; cancelAnimationFrame(id); } };
    },
  };
})();
