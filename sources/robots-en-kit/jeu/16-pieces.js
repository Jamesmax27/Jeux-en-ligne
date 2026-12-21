/*
 * 16-pieces (Robots en Kit) : les dix sortes de pièces, dessinées en 2D (images de la commande, voyant de
 * l'établi, leçons animées). Chaque sorte a sa forme ET sa couleur, reprises par la scène 3D (18-decor) :
 *   roue orange, bras bleu, tête blanche, antenne rouge, ressort vert pomme, hélice cyan, chenille violette,
 *   œil rose, engrenage jaune, pile verte.
 * Une pièce est une liste de formes simples, dessinées dans un carré de 48 × 48 :
 *   ['c', x, y, r, couleur]                 disque
 *   ['e', x, y, rx, ry, angle, couleur]     ellipse tournée (degrés)
 *   ['r', x, y, l, h, arrondi, couleur]     rectangle aux coins arrondis
 *   ['g', x, y, rExt, rInt, dents, couleur] roue dentée
 *   ['p', chemin, couleur]                  tracé SVG (aussi lu par Path2D)
 * Aucune lettre ni aucun chiffre : la pile porte un éclair.
 * F.pieces = { COULEURS, svg(s, classe), dessiner(ctx, s, x, y, taille) }.
 */
(function () {
  'use strict';
  var F = window.FETE;
  var COULEURS = [0xff8a2a, 0x3d8bff, 0xf2f4f8, 0xff4f5e, 0xb6f03a, 0x39d5ff, 0xa463f2, 0xff6fcf, 0xffc533, 0x2fbf71];
  function css(h) { return '#' + ('00000' + h.toString(16)).slice(-6); }
  var C = COULEURS.map(css);
  var GRIS = '#c9ced8', FONCE = '#24283a';

  var FORMES = [
    // Roue : pneu, jante sombre, moyeu.
    [['c', 24, 24, 20, C[0]], ['c', 24, 24, 12, '#5a2f0e'], ['c', 24, 24, 9, '#ffb36b'], ['c', 24, 24, 4, '#5a2f0e'],
      ['r', 22, 3, 4, 5, 1.5, '#5a2f0e'], ['r', 22, 40, 4, 5, 1.5, '#5a2f0e'], ['r', 3, 22, 5, 4, 1.5, '#5a2f0e'], ['r', 40, 22, 5, 4, 1.5, '#5a2f0e']],
    // Bras : épaule, bras plié, pince à deux doigts.
    [['c', 10, 37, 7, '#1c4fa8'], ['r', 6, 32, 24, 10, 5, C[1]], ['r', 24, 12, 10, 28, 5, C[1]], ['c', 29, 37, 6, '#1c4fa8'],
      ['p', 'M23 13 L19 3 L24 2 L28 11 Z', GRIS], ['p', 'M35 13 L39 3 L34 2 L30 11 Z', GRIS]],
    // Tête : boîte arrondie, deux yeux ronds, grille, boulons d'oreilles.
    [['r', 3, 19, 6, 12, 3, GRIS], ['r', 39, 19, 6, 12, 3, GRIS], ['r', 8, 10, 32, 30, 8, C[2]],
      ['c', 18, 23, 5, FONCE], ['c', 30, 23, 5, FONCE], ['c', 19.5, 21.5, 1.6, '#7fd8ff'], ['c', 31.5, 21.5, 1.6, '#7fd8ff'], ['r', 16, 32, 16, 4, 2, '#8d95a8']],
    // Antenne : socle, tige, boule.
    [['r', 12, 38, 24, 7, 3.5, C[3]], ['r', 21.5, 14, 5, 26, 2.5, GRIS], ['c', 24, 11, 8, C[3]], ['c', 21.5, 8.5, 2.5, '#ffc2c8']],
    // Ressort : spires empilées.
    [['e', 24, 8, 14, 4.5, -8, C[4]], ['e', 24, 16, 14, 4.5, -8, C[4]], ['e', 24, 24, 14, 4.5, -8, C[4]], ['e', 24, 32, 14, 4.5, -8, C[4]], ['e', 24, 40, 14, 4.5, -8, C[4]]],
    // Hélice : trois pales autour du moyeu.
    [['e', 24, 12.5, 6, 12, 0, C[5]], ['e', 14, 29.75, 6, 12, 120, C[5]], ['e', 34, 29.75, 6, 12, 240, C[5]], ['c', 24, 24, 6.5, '#17607a'], ['c', 24, 24, 2.5, GRIS]],
    // Chenille : bande arrondie, trois galets, crampons.
    [['r', 3, 13, 42, 22, 11, C[6]], ['r', 8, 18, 32, 12, 6, '#3d2266'], ['c', 14, 24, 4.5, GRIS], ['c', 24, 24, 4.5, GRIS], ['c', 34, 24, 4.5, GRIS],
      ['r', 13, 10, 4, 4, 1, C[6]], ['r', 22, 10, 4, 4, 1, C[6]], ['r', 31, 10, 4, 4, 1, C[6]], ['r', 13, 34, 4, 4, 1, C[6]], ['r', 22, 34, 4, 4, 1, C[6]], ['r', 31, 34, 4, 4, 1, C[6]]],
    // Œil : globe rose, blanc, pupille, reflet.
    [['c', 24, 24, 20, C[7]], ['c', 24, 24, 13, '#ffffff'], ['c', 26, 24, 7, '#1a1030'], ['c', 23, 21, 2.6, '#ffffff']],
    // Engrenage : roue dentée percée.
    [['g', 24, 24, 21, 15, 8, C[8]], ['c', 24, 24, 7, '#6b4a00'], ['c', 24, 24, 3, C[8]]],
    // Pile : corps, borne, éclair.
    [['r', 20, 4, 8, 6, 2, GRIS], ['r', 12, 9, 24, 36, 5, C[9]], ['r', 12, 9, 24, 7, 4, '#1e8a50'], ['p', 'M27 19 L18 31 H24 L21 41 L31 27 H25 Z', '#f2ffe0']],
  ];

  // Tracé d'une roue dentée (dents trapézoïdales).
  function cheminRoue(x, y, re, ri, n) {
    var d = '', pas = Math.PI * 2 / n;
    for (var i = 0; i < n; i++) {
      var a = i * pas;
      var pts = [[a - pas * 0.32, ri], [a - pas * 0.18, re], [a + pas * 0.18, re], [a + pas * 0.32, ri], [a + pas * 0.5, ri]];
      pts.forEach(function (p, j) { d += (i === 0 && j === 0 ? 'M' : 'L') + (x + Math.cos(p[0]) * p[1]).toFixed(2) + ' ' + (y + Math.sin(p[0]) * p[1]).toFixed(2) + ' '; });
    }
    return d + 'Z';
  }
  var CONTOUR = 'rgba(8,10,20,0.85)';

  function svg(s, classe) {
    var l = FORMES[s] || [], h = '<svg class="' + (classe || 'piece') + '" viewBox="-2 -2 52 52" aria-hidden="true">';
    l.forEach(function (f) {
      var a = ' stroke="' + CONTOUR + '" stroke-width="1.6" stroke-linejoin="round"';
      if (f[0] === 'c') h += '<circle cx="' + f[1] + '" cy="' + f[2] + '" r="' + f[3] + '" fill="' + f[4] + '"' + a + '/>';
      else if (f[0] === 'e') h += '<ellipse cx="' + f[1] + '" cy="' + f[2] + '" rx="' + f[3] + '" ry="' + f[4] + '" transform="rotate(' + f[5] + ' ' + f[1] + ' ' + f[2] + ')" fill="' + f[6] + '"' + a + '/>';
      else if (f[0] === 'r') h += '<rect x="' + f[1] + '" y="' + f[2] + '" width="' + f[3] + '" height="' + f[4] + '" rx="' + f[5] + '" fill="' + f[6] + '"' + a + '/>';
      else if (f[0] === 'g') h += '<path d="' + cheminRoue(f[1], f[2], f[3], f[4], f[5]) + '" fill="' + f[6] + '"' + a + '/>';
      else if (f[0] === 'p') h += '<path d="' + f[1] + '" fill="' + f[2] + '"' + a + '/>';
    });
    return h + '</svg>';
  }

  // Dessin sur un canevas 2D : la pièce s centrée en (x, y), de côté taille.
  function dessiner(ctx, s, x, y, taille) {
    var l = FORMES[s] || [], k = taille / 48;
    ctx.save(); ctx.translate(x - taille / 2, y - taille / 2); ctx.scale(k, k);
    ctx.lineWidth = 1.6; ctx.strokeStyle = CONTOUR; ctx.lineJoin = 'round';
    l.forEach(function (f) {
      ctx.beginPath();
      var p = null;
      if (f[0] === 'c') { ctx.arc(f[1], f[2], f[3], 0, Math.PI * 2); ctx.fillStyle = f[4]; }
      else if (f[0] === 'e') { ctx.ellipse(f[1], f[2], f[3], f[4], f[5] * Math.PI / 180, 0, Math.PI * 2); ctx.fillStyle = f[6]; }
      else if (f[0] === 'r') { arrondi(ctx, f[1], f[2], f[3], f[4], f[5]); ctx.fillStyle = f[6]; }
      else if (f[0] === 'g') { p = new Path2D(cheminRoue(f[1], f[2], f[3], f[4], f[5])); ctx.fillStyle = f[6]; }
      else if (f[0] === 'p') { p = new Path2D(f[1]); ctx.fillStyle = f[2]; }
      if (p) { ctx.fill(p); ctx.stroke(p); } else { ctx.fill(); ctx.stroke(); }
    });
    ctx.restore();
  }
  function arrondi(ctx, x, y, l, h, r) {
    r = Math.min(r, l / 2, h / 2);
    ctx.moveTo(x + r, y); ctx.lineTo(x + l - r, y); ctx.arcTo(x + l, y, x + l, y + r, r); ctx.lineTo(x + l, y + h - r); ctx.arcTo(x + l, y + h, x + l - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r); ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
  }

  F.pieces = { COULEURS: COULEURS, CSS: C, svg: svg, dessiner: dessiner };
})();
