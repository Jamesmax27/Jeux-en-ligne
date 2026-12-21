/*
 * 70-lecons (Faux Pas en Direct) : petites animations de la fiche d'un niveau (dessin 2D, sans texte).
 * L'écran géant (en haut ou à gauche) montre la suite flèche par flèche, ses pastilles en dessous ; ma croix
 * de cinq dalles (vue du dessus) porte mon candidat cerclé de blanc. La dalle visée s'allume juste avant le pas.
 *  croix    : trois flèches montrées, trois pas refaits, la suite est finie (étoile d'or).
 *  trappe   : un pas vers la mauvaise dalle : la trappe s'ouvre, le candidat tombe.
 *  rythme   : l'anneau autour de la dalle du centre se vide ; un pas le remplit ; trop tard : la trappe.
 *  dernier  : quatre candidats, les autres tombent un à un ; je suis le dernier debout (confettis).
 *  piege    : une flèche piège (rouge, rayée, bords en dents de scie) vers le haut : je fais le pas vers le bas.
 *  equipe   : je tombe, mais mon coéquipier tient bon : notre équipe gagne.
 *  vite     : cinq flèches très rapides, des pas serrés, un anneau plus court.
 *  morceaux : six flèches, retenues en deux morceaux de trois (deux accolades sous les pastilles).
 * F.lecons.jouer(canvas, n) → { arreter }.
 */
(function () {
  'use strict';
  var F = window.FETE, D = F.decor;
  var PI = Math.PI;
  var DX = [0, 1, 0, -1, 0], DY = [-1, 0, 1, 0, 0];   // sens 0 haut, 1 droite, 2 bas, 3 gauche, 4 centre
  var ANGLE = [0, PI / 2, PI, -PI / 2];               // rotation de la flèche dessinée vers le haut

  function suite(t0, pasT, l) { var r = []; for (var i = 0; i < l.length; i++) r.push([t0 + i * pasT, t0 + i * pasT + pasT * 0.78, l[i]]); return r; }
  function pas(t0, pasT, l) { var r = []; for (var i = 0; i < l.length; i++) r.push([t0 + i * pasT, l[i]]); return r; }

  // croix : { c (couleur), moi, pas: [[t, sens]], chute: [t, dalle], fini: t } ; anneau : [[début, fin]] pour moi ;
  // evts : [t, 'etoile' | 'confetti' | 'eclat', croix, dalle].
  var SCRIPTS = {
    croix: {
      duree: 7.4, ecran: suite(0.4, 0.85, [0, 1, 3]),
      croix: [{ c: 0, moi: true, pas: pas(3.4, 0.8, [0, 1, 3]), fini: 5.0 }],
      evts: [[5.0, 'etoile', 0, 4]],
    },
    trappe: {
      duree: 7.0, ecran: suite(0.4, 0.9, [0, 3]),
      croix: [{ c: 0, moi: true, pas: [[2.9, 0], [3.8, 2]], chute: [3.8, 2] }],
      evts: [[3.8, 'eclat', 0, 2]],
    },
    rythme: {
      duree: 8.0, ecran: suite(0.3, 0.7, [0, 1, 2, 1]),
      croix: [{ c: 0, moi: true, pas: pas(3.9, 0.7, [0, 1, 2]), chute: [6.5, 4] }],
      anneau: [[3.2, 4.4], [3.9, 5.1], [4.6, 5.8], [5.3, 6.5]],
      evts: [[6.5, 'eclat', 0, 4]],
    },
    dernier: {
      duree: 7.6, ecran: suite(0.35, 0.8, [0, 1, 0]),
      croix: [
        { c: 0, moi: true, pas: pas(3.0, 0.7, [0, 1, 0]), fini: 4.5 },
        { c: 1, pas: [[3.1, 0]], chute: [3.8, 3] },
        { c: 3, pas: [[3.3, 2]], chute: [3.3, 2] },
        { c: 2, pas: [[3.2, 0], [3.9, 1]], chute: [4.6, 2] },
      ],
      evts: [[3.3, 'eclat', 2, 2], [3.8, 'eclat', 1, 3], [4.6, 'eclat', 3, 2], [5.0, 'confetti', 0, 4]],
    },
    piege: {
      duree: 7.6, ecran: [[0.4, 1.25, 0], [1.5, 2.6, 4]],
      croix: [{ c: 0, moi: true, pas: [[3.3, 0], [4.3, 2]], fini: 4.5 }],
      evts: [[4.3, 'etoile', 0, 2]],
      indice: [2.7, 4.3],
    },
    equipe: {
      duree: 7.8, ecran: suite(0.35, 0.8, [1, 0, 3]),
      croix: [
        { c: 0, moi: true, pas: [[3.0, 1]], chute: [3.7, 2] },
        { c: 0, pas: pas(3.1, 0.75, [1, 0, 3]), fini: 4.8 },
        { c: 1, pas: [[3.2, 1]], chute: [3.9, 1] },
        { c: 1, pas: [[3.3, 1], [4.0, 0]], chute: [4.6, 1] },
      ],
      evts: [[3.7, 'eclat', 0, 2], [3.9, 'eclat', 2, 1], [4.6, 'eclat', 3, 1], [5.0, 'confetti', 1, 4], [5.0, 'confetti', 0, 4]],
    },
    vite: {
      duree: 6.2, ecran: suite(0.3, 0.42, [0, 3, 1, 0, 2]),
      croix: [{ c: 0, moi: true, pas: pas(2.9, 0.42, [0, 3, 1, 0, 2]), fini: 4.75 }],
      anneau: [[2.55, 3.2], [2.9, 3.55], [3.32, 3.97], [3.74, 4.39], [4.16, 4.81]],
      evts: [[4.75, 'etoile', 0, 4]],
    },
    morceaux: {
      duree: 9.0, ecran: suite(0.3, 0.6, [0, 1, 0, 3, 2, 3]),
      croix: [{ c: 0, moi: true, pas: [[4.4, 0], [5.0, 1], [5.6, 0], [6.4, 3], [7.0, 2], [7.6, 3]], fini: 7.8 }],
      groupes: [[0, 3], [3, 6]],
      evts: [[7.8, 'etoile', 0, 4]],
    },
  };
  function lecon(n) {
    return ({ 1: 'croix', 2: 'trappe', 3: 'rythme', 4: 'dernier', 5: 'piege', 6: 'equipe', 7: 'dernier', 8: 'vite', 9: 'morceaux',
      10: 'piege', 11: 'equipe', 12: 'vite', 13: 'equipe', 14: 'dernier', 15: 'piege', 16: 'dernier', 17: 'equipe', 18: 'piege',
      19: 'equipe', 20: 'dernier' })[n] || 'croix';
  }

  function css(c, a) { return 'rgba(' + ((c >> 16) & 255) + ',' + ((c >> 8) & 255) + ',' + (c & 255) + ',' + (a === undefined ? 1 : a) + ')'; }
  function arrondi(c, x, y, l, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + l - r, y); c.quadraticCurveTo(x + l, y, x + l, y + r); c.lineTo(x + l, y + h - r);
    c.quadraticCurveTo(x + l, y + h, x + l - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function lisse(f) { f = f < 0 ? 0 : f > 1 ? 1 : f; return f * f * (3 - 2 * f); }

  // Flèche de l'écran (normale : blanche au halo bleu-vert ; piège : rouge et jaune rayée, dents de scie).
  function fleche(c, x, y, n, v, pop) {
    c.save();
    c.translate(x, y); c.rotate(ANGLE[v & 3]); c.scale(pop, pop); c.translate(-n / 2, -n / 2);
    if (v >= 4) {
      c.shadowColor = '#ff3a2a'; c.shadowBlur = n * 0.25;
      D.cheminPiege(c, n); c.fillStyle = '#ff2a2a'; c.fill(); c.shadowBlur = 0;
      c.save(); D.cheminPiege(c, n); c.clip();
      c.fillStyle = '#ffd400';
      for (var k = -n; k < n * 2; k += n * 0.16) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + n * 0.08, 0); c.lineTo(k + n * 0.08 - n, n); c.lineTo(k - n, n); c.closePath(); c.fill(); }
      c.restore();
      D.cheminPiege(c, n); c.lineWidth = n * 0.04; c.strokeStyle = '#1a0606'; c.stroke();
    } else {
      c.shadowColor = '#5ef0ff'; c.shadowBlur = n * 0.22;
      D.cheminFleche(c, n); c.fillStyle = '#e9feff'; c.fill(); c.shadowBlur = 0;
      c.lineWidth = n * 0.035; c.strokeStyle = '#33d9ff'; c.stroke();
    }
    c.restore();
  }

  // Décor : plateau de nuit, deux projecteurs, rangée de public en ombres.
  function fond(c, W, H, t) {
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120a2e'); g.addColorStop(0.62, '#1d1246'); g.addColorStop(1, '#0a0718');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    [[W * 0.12, '#ff5fd2', 0.5], [W * 0.88, '#37e1ff', 1.7]].forEach(function (p) {
      var a = Math.sin(t * 0.9 + p[2]) * 0.25;
      c.save(); c.translate(p[0], -10); c.rotate(a);
      var gg = c.createLinearGradient(0, 0, 0, H); gg.addColorStop(0, p[1]); gg.addColorStop(1, 'rgba(0,0,0,0)');
      c.globalAlpha = 0.22; c.fillStyle = gg; c.beginPath(); c.moveTo(-6, 0); c.lineTo(6, 0); c.lineTo(90, H + 20); c.lineTo(-90, H + 20); c.closePath(); c.fill();
      c.restore();
    });
    c.globalAlpha = 1;
    c.fillStyle = '#0b0820';
    for (var i = 0; i < 24; i++) {
      var x = (i + 0.5) * W / 24, h = 10 + Math.abs(Math.sin(t * 6 + i * 1.7)) * 3;
      c.beginPath(); c.arc(x, H - h, 9, 0, PI * 2); c.fill(); c.fillRect(x - 11, H - h, 22, h + 2);
    }
  }

  // Rang de la flèche montrée à l'instant t (−1 : aucune) ; nombre de flèches déjà montrées.
  function montree(sc, t) { for (var i = 0; i < sc.ecran.length; i++) if (t >= sc.ecran[i][0] && t < sc.ecran[i][1]) return i; return -1; }
  function dejaMontrees(sc, t) { var n = 0; for (var i = 0; i < sc.ecran.length; i++) if (t >= sc.ecran[i][0]) n++; return n; }
  function finMontre(sc) { return sc.ecran[sc.ecran.length - 1][1]; }
  function pasFaits(p, t) { var n = 0; for (var i = 0; i < (p.pas || []).length; i++) if (t >= p.pas[i][0] && !(p.chute && p.pas[i][0] >= p.chute[0] && p.pas[i][1] === p.chute[1])) n++; return n; }

  function ecran(c, E, sc, t) {
    // Cadre et rampes de lampes.
    arrondi(c, E.x - 8, E.y - 8, E.l + 16, E.h + 16, 16); c.fillStyle = '#2a2840'; c.fill();
    for (var k = 0; k < 9; k++) {
      var lx = E.x + (k + 0.5) * E.l / 9, on = (Math.floor(t * 4) + k) & 1;
      c.fillStyle = on ? '#fff3c0' : '#8a7a4a'; c.beginPath(); c.arc(lx, E.y - 4, 3, 0, PI * 2); c.fill(); c.beginPath(); c.arc(lx, E.y + E.h + 4, 3, 0, PI * 2); c.fill();
    }
    var i = montree(sc, t), apres = t >= finMontre(sc);
    var g = c.createRadialGradient(E.x + E.l / 2, E.y + E.h * 0.45, 0, E.x + E.l / 2, E.y + E.h / 2, E.l * 0.7);
    g.addColorStop(0, i >= 0 ? '#2a3c8a' : '#1b2458'); g.addColorStop(1, '#0c102c');
    arrondi(c, E.x, E.y, E.l, E.h, 10); c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(255,255,255,0.05)';
    for (var gx = E.x + 6; gx < E.x + E.l; gx += 8) for (var gy = E.y + 6; gy < E.y + E.h; gy += 8) c.fillRect(gx, gy, 2, 2);
    if (i >= 0) {
      var s = sc.ecran[i], pop = 0.7 + 0.3 * lisse((t - s[0]) / 0.15);
      fleche(c, E.x + E.l / 2, E.y + E.h * 0.44, Math.min(E.l, E.h) * 0.62, s[2], pop);
    }
    // Pastilles : allumées pendant la suite, puis mes pas faits (dans ma couleur).
    var L = sc.ecran.length, moi = sc.croix[0], faits = pasFaits(moi, t), n = dejaMontrees(sc, t);
    var esp = Math.min(22, (E.l - 30) / L), r = Math.min(7, esp * 0.36), y = E.y + E.h - 14;
    for (var j = 0; j < L; j++) {
      var x = E.x + E.l / 2 + (j - (L - 1) / 2) * esp, fill;
      if (!apres) fill = j < n ? '#ffffff' : 'rgba(255,255,255,0.2)';
      else if (moi.chute && t >= moi.chute[0]) fill = j < faits ? css(F.COULEURS[moi.c]) : 'rgba(255,80,80,0.45)';
      else if (moi.fini && t >= moi.fini) fill = '#ffd84a';
      else fill = j < faits ? css(F.COULEURS[moi.c]) : j === faits ? 'rgba(255,255,255,' + (0.5 + 0.4 * Math.sin(t * 9)).toFixed(2) + ')' : 'rgba(255,255,255,0.2)';
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(x, y, r + 2, 0, PI * 2); c.fill();
      c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, PI * 2); c.fill();
    }
    // Morceaux à retenir : une accolade sous chaque groupe de pastilles.
    (sc.groupes || []).forEach(function (gr, q) {
      if (dejaMontrees(sc, t) < gr[1] && !apres) return;
      var x0 = E.x + E.l / 2 + (gr[0] - (L - 1) / 2) * esp - r, x1 = E.x + E.l / 2 + (gr[1] - 1 - (L - 1) / 2) * esp + r, yb = y + r + 5;
      c.strokeStyle = q ? '#ff9ae6' : '#7ff6ff'; c.lineWidth = 2.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, yb - 3); c.lineTo(x0, yb); c.lineTo(x1, yb); c.lineTo(x1, yb - 3); c.moveTo((x0 + x1) / 2, yb); c.lineTo((x0 + x1) / 2, yb + 4); c.stroke();
    });
  }

  // Dalle vue du dessus : verre sombre, bord à la couleur du candidat, petite flèche vers l'extérieur.
  function dalle(c, x, y, s, d, couleur, etat) {
    var h = s * 0.46;
    if (etat === 'trou') {
      c.fillStyle = '#ff3a2a'; c.fillRect(x - h, y - h, 2 * h, 2 * h);
      for (var i = 1; i < 6; i++) { var m = h * (1 - i / 6.5), v = Math.round(120 * (1 - i / 5)); c.fillStyle = 'rgb(' + v + ',' + Math.round(v * 0.2) + ',' + Math.round(v * 0.25) + ')'; c.fillRect(x - m, y - m, 2 * m, 2 * m); }
      return;
    }
    arrondi(c, x - h, y - h, 2 * h, 2 * h, s * 0.1);
    c.fillStyle = etat === 'allume' ? '#ffffff' : etat === 'or' ? '#ffd84a' : etat === 'eteint' ? '#2c2c38' : css(couleur, 0.5);
    c.fill();
    c.lineWidth = Math.max(2, s * 0.06); c.strokeStyle = etat === 'vise' ? '#ffffff' : etat === 'eteint' ? '#555566' : css(couleur); c.stroke();
    if (etat === 'vise') { c.lineWidth = Math.max(2, s * 0.05); c.strokeStyle = 'rgba(255,255,255,0.6)'; arrondi(c, x - h - 4, y - h - 4, 2 * h + 8, 2 * h + 8, s * 0.14); c.stroke(); }
    c.fillStyle = etat === 'allume' || etat === 'or' ? 'rgba(20,20,40,0.6)' : 'rgba(255,255,255,0.75)';
    if (d < 4) { c.save(); c.translate(x, y); c.rotate(ANGLE[d]); c.translate(-s * 0.2, -s * 0.2); D.cheminFleche(c, s * 0.4); c.fill(); c.restore(); }
    else { c.beginPath(); c.arc(x, y, s * 0.07, 0, PI * 2); c.fill(); }
  }

  // Saut en cours : [avancement 0..1, sens] ou null.
  function saut(p, t) {
    for (var i = 0; i < (p.pas || []).length; i++) { var q = (t - p.pas[i][0]) / 0.45; if (q >= 0 && q < 1) return [q, p.pas[i][1]]; }
    return null;
  }
  function croix(c, cx, cy, s, p, t, sc) {
    var couleur = F.COULEURS[p.c], tombe = p.chute && t >= p.chute[0], fini = p.fini && t >= p.fini, k = s * 1.08;
    // Prochain pas (la dalle visée s'allume juste avant).
    var vise = -1;
    for (var i = 0; i < (p.pas || []).length; i++) if (t < p.pas[i][0] && t > p.pas[i][0] - 0.35 && !(p.chute && p.pas[i][0] >= p.chute[0])) { vise = p.pas[i][1]; break; }
    var sa = saut(p, t);
    for (var d = 4; d >= 0; d--) {
      var x = cx + DX[d] * k, y = cy + DY[d] * k, etat = '';
      if (tombe && p.chute[1] === d && t - p.chute[0] < 2.6) etat = 'trou';
      else if (tombe) etat = 'eteint';
      else if (fini) etat = 'or';
      else if (sa && sa[1] === d && sa[0] < 0.7) etat = 'allume';
      else if (vise === d) etat = 'vise';
      dalle(c, x, y, s, d, couleur, etat);
    }
    // Anneau du temps (moi), sur la dalle du centre.
    if (p.moi && sc.anneau && !tombe && !fini) {
      var seg = null;
      for (var a = 0; a < sc.anneau.length; a++) if (t >= sc.anneau[a][0]) seg = sc.anneau[a];
      if (seg) {
        var fr = Math.max(0, 1 - (t - seg[0]) / (seg[1] - seg[0]));
        c.lineWidth = s * 0.1; c.strokeStyle = 'rgba(30,25,50,0.8)'; c.beginPath(); c.arc(cx, cy, s * 0.38, 0, PI * 2); c.stroke();
        c.strokeStyle = fr > 0.5 ? '#ffffff' : fr > 0.25 ? '#ffd84a' : '#ff4a4a';
        c.beginPath(); c.arc(cx, cy, s * 0.38, -PI / 2, -PI / 2 + fr * PI * 2); c.stroke();
      }
    }
    // Le candidat (vu du dessus) : il saute vers la dalle et revient ; tombé, il rapetisse dans le trou.
    var px = cx, py = cy, taille = 1;
    if (sa && !tombe) {
      var q = sa[0], aller = q < 0.5 ? lisse(q * 2) : 1 - lisse((q - 0.5) * 2);
      px += DX[sa[1]] * k * aller; py += DY[sa[1]] * k * aller; taille = 1 + Math.sin(q * PI) * 0.25;
    }
    if (tombe) {
      var f = (t - p.chute[0]) / 0.9;
      if (f >= 1) return;
      px = cx + DX[p.chute[1]] * k; py = cy + DY[p.chute[1]] * k; taille = 1 - f;
    }
    var R = s * 0.26 * taille;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(px + 3, py + 4, R, 0, PI * 2); c.fill();
    c.fillStyle = css(couleur); c.beginPath(); c.arc(px, py, R, 0, PI * 2); c.fill();
    c.fillStyle = '#ffe2cc'; c.beginPath(); c.arc(px, py - R * 0.15, R * 0.55, 0, PI * 2); c.fill();
    if (p.moi) { c.lineWidth = 3; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(px, py, R + 4, 0, PI * 2); c.stroke(); }
    if (fini) {
      for (var b = 0; b < 2; b++) { var ab = t * 6 + b * PI; c.fillStyle = css(couleur); c.beginPath(); c.arc(px + Math.cos(ab) * R * 1.25, py - R * 0.8 + Math.sin(ab) * R * 0.3, R * 0.22, 0, PI * 2); c.fill(); }
    }
  }

  function etoile(c, x, y, r, couleur) {
    c.fillStyle = couleur; c.beginPath();
    for (var i = 0; i < 10; i++) { var a = -PI / 2 + i * PI / 5, rr = i & 1 ? r * 0.45 : r; c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  var TEINTES = ['#ffd84a', '#ff5fd2', '#37e1ff', '#ffffff', '#7dff7a', '#ff8a3d'];

  function dessiner(ctx, cv, sc, t) {
    var W = cv.width, H = cv.height, plusieurs = sc.croix.length > 1;
    fond(ctx, W, H, t);
    var E = plusieurs ? { x: W / 2 - 115, y: 18, l: 230, h: 112 } : { x: 34, y: 62, l: 260, h: 220 };
    ecran(ctx, E, sc, t);
    var s = plusieurs ? 40 : 74, places = [];
    sc.croix.forEach(function (p, i) {
      var x = plusieurs ? W * (0.125 + i * 0.25) : 466, y = plusieurs ? 268 : 182;
      places.push([x, y]);
      croix(ctx, x, y, s, p, t, sc);
    });
    // Indice de la flèche piège : la flèche montrée, petite, et la bonne dalle (le sens opposé) qui clignote.
    if (sc.indice && t >= sc.indice[0] && t < sc.indice[1]) {
      var pl = places[0], k = s * 1.08, on = Math.sin(t * 10) > 0;
      fleche(ctx, pl[0] + 1.75 * k, pl[1] - 1.25 * k, 44, 4, 1);
      ctx.strokeStyle = on ? '#ffd84a' : 'rgba(255,216,74,0.35)'; ctx.lineWidth = 4;
      arrondi(ctx, pl[0] - s * 0.55, pl[1] + k - s * 0.55, s * 1.1, s * 1.1, 10); ctx.stroke();
    }
    // Évènements : étoile d'or, éclat rouge de la trappe, confettis.
    sc.evts.forEach(function (ev) {
      var u = (t - ev[0]) / 1.2;
      if (u < 0 || u > 1) return;
      var pl = places[ev[2]], k = s * 1.08, x = pl[0] + DX[ev[3]] * k, y = pl[1] + DY[ev[3]] * k;
      if (ev[1] === 'etoile') etoile(ctx, x, y - s * (0.6 + u * 0.8), s * 0.36 * (1 - u * 0.3), 'rgba(255,207,58,' + (1 - u * 0.6).toFixed(2) + ')');
      else if (ev[1] === 'eclat') {
        ctx.strokeStyle = 'rgba(255,90,60,' + (1 - u).toFixed(2) + ')'; ctx.lineWidth = 3;
        for (var a = 0; a < 10; a++) { var ang = a * PI / 5 + 0.2, r0 = s * (0.35 + u * 0.5), r1 = r0 + s * 0.3; ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1); ctx.stroke(); }
      } else if (ev[1] === 'confetti') {
        for (var q = 0; q < 26; q++) {
          var cx = x + Math.sin(q * 7.1) * s * 1.6 + Math.sin(t * 3 + q) * 4, cy = y - s * 2.2 + u * s * 2.6 + Math.cos(q * 3.3) * s * 0.8;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 5 + q); ctx.fillStyle = TEINTES[q % TEINTES.length]; ctx.fillRect(-4, -2.5, 8, 5); ctx.restore();
        }
      }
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
