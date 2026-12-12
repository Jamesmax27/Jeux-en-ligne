/*
 * 25-carte : dessin du monde vu de dessus (sols, murs, portes, postes, miroirs, personnages, ombre du regard)
 * et du plan de l'académie. Ne lit que la carte (fixe) et la scène que lui donne 50-partie (tirée de QJS.vue).
 */
(function () {
  'use strict';
  var QJS = window.QJS, D = QJS.D, O = QJS.O, U = D.U, G = D.G;

  // Sols par salle : [clair, sombre, motif] ; motif : 0 dalles, 1 parquet, 2 herbe, 3 tapis, 4 pierre brute.
  var SOLS = {
    couloir: ['#5b5488', '#544d80', 0], hall: ['#8a6fb0', '#8166a8', 0], observatoire: ['#3f4f8f', '#394885', 0], cave: ['#5d5a66', '#55525e', 4],
    bibliotheque: ['#a9794f', '#9f7049', 1], voliere: ['#7d8f6a', '#748662', 4], potions: ['#5f8f7f', '#588777', 0], serre: ['#6fae5e', '#67a457', 2],
    dortoir: ['#9c5f7c', '#935875', 3], reserve: ['#8b7355', '#826b4e', 1], musique: ['#b0845a', '#a67b53', 1], infirmerie: ['#9fb7c9', '#96aec0', 0],
    cour: ['#79b06a', '#70a662', 2], atelier: ['#8f8073', '#86786b', 4],
  };
  var MUR = '#2c2350', MUR_HAUT = '#41357a', MUR_FACE = '#6a5aa8', MUR_FACE2 = '#5e4f9a', VIDE = '#0e0a20', TRAIT = '#1b1230';
  // Décor accroché aux murs du haut de chaque salle (meubles de 20-dessin).
  var DECORS = {
    hall: ['bougie', 'statue', 'bougie', 'banc'], observatoire: ['telescope', 'etagere', 'bougie'], cave: ['tonneau', 'caisse', 'tonneau', 'bougie'],
    bibliotheque: ['etagere', 'etagere', 'bougie', 'etagere'], voliere: ['caisse', 'plante', 'bougie'], potions: ['etagere', 'armoire', 'bougie', 'tonneau'],
    serre: ['plante', 'plante', 'fontaine', 'plante'], dortoir: ['lit', 'armoire', 'lit', 'bougie'], reserve: ['caisse', 'tonneau', 'armoire', 'caisse'],
    musique: ['harpe', 'bougie', 'banc', 'coussin'], infirmerie: ['lit', 'armoire', 'bougie', 'lit'], cour: ['plante', 'statue', 'banc', 'plante'],
    atelier: ['enclume', 'etagere', 'caisse', 'bougie'],
  };

  // Ce qui ne change pas d'une image à l'autre, calculé une fois par carte.
  var PREP = {};
  function preparer(C, id) {
    if (PREP[id]) return PREP[id];
    var W = C.W, H = C.H, x, y, k;
    var P = { mur: new Uint8Array(W * H), decors: [], tapis: [] };
    var sol = function (xx, yy) { return xx >= 0 && yy >= 0 && xx < W && yy < H && C.sol[yy * W + xx] === 1; };
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (sol(x, y)) continue;
      var pres = false;
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) if (sol(x + dx, y + dy)) pres = true;
      if (pres) P.mur[y * W + x] = sol(x, y + 1) ? 2 : 1;                 // 2 : on voit la face du mur (du sol juste en dessous)
    }
    var pris = {};
    for (k = 0; k < C.postes.length; k++) pris[C.postes[k].cell] = 1;
    for (k = 0; k < C.miroirs.length; k++) pris[C.miroirs[k].cell] = 1;
    for (k = 1; k < C.salles.length; k++) {
      var s = C.salles[k], liste = DECORS[s.id] || ['bougie'], n = 0;
      for (x = s.x + 1; x < s.x + s.w - 1; x += 2) {
        var c = (s.y - 1) * W + x;
        if (s.y < 1 || P.mur[c] !== 2 || pris[s.y * W + x]) continue;
        P.decors.push({ x: x, y: s.y - 1, nom: liste[n % liste.length] });
        n++;
      }
      if (s.id !== 'hall' && s.w >= 6 && s.h >= 6 && SOLS[s.id] && SOLS[s.id][2] !== 2) P.tapis.push({ x: s.x + s.w / 2, y: s.y + s.h / 2, w: Math.min(4, s.w - 3), h: Math.min(3, s.h - 3), k: k });
    }
    PREP[id] = P;
    return P;
  }

  var masque = null, masqueCtx = null;
  function sur(f) { try { f(); } catch (e) { /* un dessin raté ne doit jamais arrêter la partie */ } }

  // scene : { C, id (indice de carte), cx, cy (centre de la vue, en 1/256 de case), s (pixels par case), t (secondes),
  //   oeil: { x, y }, rayon (0 : pas d'ombre), pf (portes fermées), sprites: [...], actifs: { poste: 1 }, faits: {},
  //   miroirsActifs, eteint (chandelles soufflées), effets: [{ nom, x, y, p }], cameras: [salles] ou null, cible: { x, y } ou null }
  function dessiner(g, w, h, sc) {
    var C = sc.C, P = preparer(C, sc.id), W = C.W, H = C.H, s = sc.s, t = sc.t, dz = QJS.dessin;
    var ox = Math.round(w / 2 - (sc.cx / U) * s), oy = Math.round(h / 2 - (sc.cy / U) * s);
    var x0 = Math.max(0, Math.floor(-ox / s) - 1), y0 = Math.max(0, Math.floor(-oy / s) - 1);
    var x1 = Math.min(W - 1, Math.ceil((w - ox) / s) + 1), y1 = Math.min(H - 1, Math.ceil((h - oy) / s) + 1);
    var x, y, k, c;
    g.fillStyle = VIDE; g.fillRect(0, 0, w, h);

    // 1. Sols et murs.
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      c = y * W + x;
      var px = ox + x * s, py = oy + y * s;
      if (C.sol[c] === 1) {
        var sa = C.sa[c], id = sa > 0 ? C.salles[sa].id : 'couloir', S = SOLS[id] || SOLS.couloir, porte = C.pc[c] > 0;
        g.fillStyle = porte ? '#6d5a3a' : ((x + y) & 1) ? S[0] : S[1];
        g.fillRect(px, py, s + 1, s + 1);
        if (!porte) {
          g.strokeStyle = 'rgba(27,18,48,0.16)'; g.lineWidth = 1;
          if (S[2] === 1) { g.beginPath(); g.moveTo(px, py + s * 0.5); g.lineTo(px + s, py + s * 0.5); g.moveTo(px + s * (((x * 7 + y * 3) % 5) / 5 + 0.1), py); g.lineTo(px + s * (((x * 7 + y * 3) % 5) / 5 + 0.1), py + s * 0.5); g.stroke(); }
          else if (S[2] === 2) { g.fillStyle = 'rgba(255,255,255,0.10)'; var q = (x * 13 + y * 7) % 4; g.fillRect(px + s * (0.2 + q * 0.15), py + s * (0.3 + ((q * 5) % 3) * 0.2), s * 0.08, s * 0.16); g.fillRect(px + s * (0.6 - q * 0.1), py + s * 0.7, s * 0.08, s * 0.14); }
          else if (S[2] === 4) { g.beginPath(); g.moveTo(px + s * 0.2, py + s * (0.3 + ((x + y * 3) % 3) * 0.15)); g.lineTo(px + s * 0.5, py + s * 0.45); g.stroke(); }
          else if (S[2] === 0) { g.strokeRect(px + 0.5, py + 0.5, s, s); }
        }
      } else if (P.mur[c]) {
        g.fillStyle = MUR_HAUT; g.fillRect(px, py, s + 1, s + 1);
        if (P.mur[c] === 2) {
          g.fillStyle = ((x & 1) ? MUR_FACE : MUR_FACE2); g.fillRect(px, py + s * 0.42, s + 1, s * 0.58 + 1);
          g.fillStyle = 'rgba(27,18,48,0.25)'; g.fillRect(px, py + s * 0.92, s + 1, s * 0.08 + 1);
          g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(px, py + s * 0.42, s + 1, s * 0.05);
        } else { g.fillStyle = MUR; g.fillRect(px + s * 0.1, py + s * 0.1, s * 0.8 + 1, s * 0.8 + 1); }
      }
    }
    // 2. Tapis, table de réunion, décor des murs.
    for (k = 0; k < P.tapis.length; k++) {
      var tp = P.tapis[k];
      (function (tp) {
        var fait = false;
        sur(function () { if (dz && dz.meuble) { g.save(); g.globalAlpha = 0.82; dz.meuble(g, ox + tp.x * s, oy + tp.y * s, (Math.min(tp.w, tp.h * 1.4) * s * 100) / 88, 'tapis', { t: t }); g.restore(); fait = true; } });
        if (!fait) sur(function () { g.save(); g.translate(ox + tp.x * s, oy + tp.y * s); g.fillStyle = 'rgba(138,47,79,0.6)'; g.strokeStyle = 'rgba(255,210,122,0.6)'; g.lineWidth = Math.max(2, s * 0.06); arrondi(g, -tp.w * s / 2, -tp.h * s / 2, tp.w * s, tp.h * s, s * 0.3); g.fill(); g.stroke(); g.restore(); });
      })(tp);
    }
    if (C.table) {
      var tx = ox + (C.table.x + 0.5) * s, ty = oy + (C.table.y + 0.5) * s;
      g.save(); g.fillStyle = 'rgba(27,18,48,0.3)'; g.beginPath(); g.ellipse(tx, ty + s * 0.12, s * 1.25, s * 0.95, 0, 0, 6.2832); g.fill();
      g.fillStyle = '#b98a4e'; g.strokeStyle = TRAIT; g.lineWidth = Math.max(2, s * 0.06); g.beginPath(); g.ellipse(tx, ty, s * 1.2, s * 0.9, 0, 0, 6.2832); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,210,122,0.6)'; g.lineWidth = Math.max(1.5, s * 0.04); g.beginPath(); g.ellipse(tx, ty, s * 0.8, s * 0.58, 0, 0, 6.2832); g.stroke(); g.restore();
    }
    if (dz && dz.meuble) for (k = 0; k < P.decors.length; k++) {
      var dc = P.decors[k];
      if (dc.x < x0 || dc.x > x1 || dc.y < y0 || dc.y > y1) continue;
      (function (dc) { sur(function () { dz.meuble(g, ox + (dc.x + 0.5) * s, oy + (dc.y + 0.72) * s, s * 0.9, dc.nom, { t: t }); }); })(dc);
    }
    // 3. Portes fermées par un sort.
    for (k = 1; k < C.salles.length; k++) {
      if (!(sc.pf[k] > 0)) continue;
      var pc = C.salles[k].portes;
      for (var i = 0; i < pc.length; i++) {
        var cx = pc[i] % W, cy = (pc[i] / W) | 0;
        if (cx < x0 || cx > x1 || cy < y0 || cy > y1) continue;
        (function (cx, cy) { if (dz && dz.porte) sur(function () { dz.porte(g, ox + cx * s, oy + cy * s, s, s, { t: t }); }); else { g.fillStyle = '#3fbf6f'; g.fillRect(ox + cx * s, oy + cy * s, s, s); } })(cx, cy);
      }
    }
    // 4. Objets et personnages, du fond vers l'avant.
    var l = [];
    for (k = 0; k < C.postes.length; k++) {
      var Po = C.postes[k];
      if (Po.x < x0 - 1 || Po.x > x1 + 1 || Po.y < y0 - 1 || Po.y > y1 + 1) continue;
      l.push({ y: Po.py - 40, type: 0, k: k });
    }
    for (k = 0; k < C.miroirs.length; k++) l.push({ y: C.miroirs[k].py - 40, type: 1, k: k });
    for (k = 0; k < sc.sprites.length; k++) l.push({ y: sc.sprites[k].y, type: 2, sp: sc.sprites[k] });
    l.sort(function (a, b) { return a.y - b.y; });
    for (k = 0; k < l.length; k++) {
      var e = l[k];
      if (e.type === 0) dessinerPoste(g, sc, C.postes[e.k], e.k, ox, oy);
      else if (e.type === 1) {
        var M = C.miroirs[e.k];
        (function (M) { if (dz && dz.miroir) sur(function () { dz.miroir(g, ox + (M.px / U) * s, oy + (M.py / U) * s, s, { t: t, actif: !!sc.miroirsActifs }); }); else { g.fillStyle = '#cfe8ff'; g.fillRect(ox + (M.px / U) * s - s * 0.25, oy + (M.py / U) * s - s * 0.6, s * 0.5, s * 0.8); } })(M);
      } else dessinerSprite(g, sc, e.sp, ox, oy);
    }
    // 5. Effets.
    if (dz && dz.effet) for (k = 0; k < sc.effets.length; k++) {
      (function (ef) { sur(function () { dz.effet(g, ef.nom, ox + (ef.x / U) * s, oy + (ef.y / U) * s, s * 1.4, ef.p, { t: t }); }); })(sc.effets[k]);
    }
    // 6. Là où l'on va (toucher le sol).
    if (sc.cible) {
      g.save(); g.strokeStyle = 'rgba(255,210,122,0.85)'; g.lineWidth = Math.max(2, s * 0.05);
      var rr = s * (0.22 + 0.05 * Math.sin(t * 6));
      g.beginPath(); g.arc(ox + (sc.cible.x / U) * s, oy + (sc.cible.y / U) * s, rr, 0, 6.2832); g.stroke(); g.restore();
    }
    // 7. L'ombre : ce que le regard n'atteint pas.
    if (sc.rayon > 0) ombre(g, w, h, sc, ox, oy, x0, y0, x1, y1);
    return { ox: ox, oy: oy };
  }

  function arrondi(g, x, y, w, h, r) {
    g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
  }

  function dessinerPoste(g, sc, Po, k, ox, oy) {
    var s = sc.s, dz = QJS.dessin, x = ox + (Po.px / U) * s, y = oy + (Po.py / U) * s;
    var o = { t: sc.t, actif: !!sc.actifs[k], fait: !!sc.faits[k], eteint: Po.g === G.CANDELABRE && sc.eteint };
    if (dz && dz.poste) sur(function () { dz.poste(g, x, y, s, Po.g, o); });
    else { g.fillStyle = o.actif ? '#ffd27a' : '#8d7bc9'; g.fillRect(x - s * 0.3, y - s * 0.3, s * 0.6, s * 0.6); }
  }

  function dessinerSprite(g, sc, sp, ox, oy) {
    var s = sc.s, dz = QJS.dessin, x = ox + (sp.x / U) * s, y = oy + (sp.y / U) * s + s * 0.28, hh = s * 1.3;
    g.save();
    if (sp.alpha !== undefined && sp.alpha < 1) g.globalAlpha = sp.alpha;
    // Marques au sol : moi, un complice, le chasseur.
    if (sp.anneau) {
      g.strokeStyle = sp.anneau; g.lineWidth = Math.max(2, s * 0.06);
      g.beginPath(); g.ellipse(x, y - s * 0.02, s * 0.36, s * 0.16, 0, 0, 6.2832); g.stroke();
    }
    if (sp.type === 'corps') {
      if (dz && dz.grenouille) sur(function () { dz.grenouille(g, x, y, s * 0.75, { couleur: sp.co, chapeau: sp.ch, t: sc.t + sp.co }); });
      else { g.fillStyle = '#3fbf6f'; g.beginPath(); g.arc(x, y - s * 0.2, s * 0.25, 0, 6.2832); g.fill(); }
    } else if (dz && dz.perso) {
      sur(function () { dz.perso(g, x, y, hh, { couleur: sp.co, chapeau: sp.ch, familier: sp.fa, dir: sp.dir || 1, pas: sp.pas || 0, t: sc.t + sp.co * 0.7, esprit: !!sp.esprit, geste: sp.geste || 0 }); });
    } else {
      g.fillStyle = ['#e5484d', '#3b82f6', '#3fbf6f', '#f5c518', '#9b5de5', '#f28c28', '#22c7c7', '#f472b6'][sp.co] || '#fff';
      g.beginPath(); g.arc(x, y - s * 0.4, s * 0.3, 0, 6.2832); g.fill();
    }
    if (sp.bulle) {
      // Petit signe au-dessus de la tête (occupé à une tâche).
      g.fillStyle = 'rgba(243,230,196,0.95)'; g.strokeStyle = TRAIT; g.lineWidth = 2;
      var by = y - hh - s * 0.1 + Math.sin(sc.t * 5 + sp.co) * 2;
      g.beginPath(); g.arc(x - s * 0.14, by, s * 0.05, 0, 6.2832); g.arc(x, by, s * 0.05, 0, 6.2832); g.arc(x + s * 0.14, by, s * 0.05, 0, 6.2832); g.fill();
    }
    g.restore();
  }

  // Ombre du regard : une petite image (2 pixels par case) agrandie en douceur.
  function ombre(g, w, h, sc, ox, oy, x0, y0, x1, y1) {
    var C = sc.C, W = C.W, s = sc.s, nx = x1 - x0 + 1, ny = y1 - y0 + 1, x, y;
    if (!masque) { masque = document.createElement('canvas'); masqueCtx = masque.getContext('2d'); }
    if (masque.width !== nx * 2 || masque.height !== ny * 2) { masque.width = nx * 2; masque.height = ny * 2; }
    var img = masqueCtx.createImageData(nx * 2, ny * 2), d = img.data, r = sc.rayon, r2 = r * r, ex = sc.oeil.x, ey = sc.oeil.y;
    var faux = { pf: sc.pf }, clair = new Uint8Array(nx * ny);
    var cam = sc.cameras;
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) {
      var c = y * W + x;
      if (C.sol[c] !== 1) continue;
      var px = x * U + 128, py = y * U + 128, dd = (px - ex) * (px - ex) + (py - ey) * (py - ey), v = 0;
      if (dd <= r2 && O.ligneLibre(C, faux, ex, ey, px, py)) { var dist = Math.sqrt(dd); v = dist > r - U ? Math.max(40, Math.round(255 * (r - dist) / U)) : 255; }
      if (!v && cam && C.sa[c] > 0 && cam.indexOf(C.sa[c]) >= 0) v = 200;       // tableaux-espions
      clair[(y - y0) * nx + (x - x0)] = v;
    }
    for (y = 0; y < ny; y++) for (x = 0; x < nx; x++) {
      var v2 = clair[y * nx + x];
      if (!v2 && C.sol[(y + y0) * W + x + x0] !== 1) {
        // Un mur est éclairé si un sol voisin l'est.
        for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
          var xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < nx && yy < ny && clair[yy * nx + xx] > v2) v2 = clair[yy * nx + xx];
        }
      }
      var a = Math.round(215 * (1 - v2 / 255));
      for (var j = 0; j < 4; j++) { var o = ((y * 2 + (j >> 1)) * nx * 2 + x * 2 + (j & 1)) * 4; d[o] = 8; d[o + 1] = 5; d[o + 2] = 22; d[o + 3] = a; }
    }
    masqueCtx.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(masque, ox + x0 * s, oy + y0 * s, nx * s, ny * s);
    g.restore();
  }

  // Plan de l'académie (bouton « Plan », outil du plan, choix d'une porte à fermer).
  // o : { moi: { x, y }, taches: [postes], alertes: [postes], comptes: [par salle] ou null, portes: [salles] ou null, miroirs: bool, t }
  // Renvoie de quoi placer les noms des salles : { e (pixels par case), ox, oy }.
  function plan(g, w, h, C, o) {
    var e = Math.min(w / C.W, h / C.H), ox = (w - C.W * e) / 2, oy = (h - C.H * e) / 2, k, x, y, t = o.t || 0;
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(14,10,32,0.9)'; arrondi(g, 0, 0, w, h, 14); g.fill();
    for (y = 0; y < C.H; y++) for (x = 0; x < C.W; x++) {
      var c = y * C.W + x;
      if (C.sol[c] !== 1) continue;
      var sa = C.sa[c], id = sa > 0 ? C.salles[sa].id : 'couloir';
      g.fillStyle = C.pc[c] > 0 ? '#c9a45a' : (SOLS[id] || SOLS.couloir)[0];
      if (o.portes && sa > 0 && o.portes.indexOf(sa) >= 0 && C.pc[c] === 0) g.fillStyle = '#4fd08a';
      g.fillRect(ox + x * e, oy + y * e, e + 0.6, e + 0.6);
    }
    var point = function (px, py, r, coul, contour) { g.beginPath(); g.arc(ox + (px / U) * e, oy + (py / U) * e, r, 0, 6.2832); g.fillStyle = coul; g.fill(); if (contour) { g.strokeStyle = contour; g.lineWidth = 2; g.stroke(); } };
    if (o.miroirs) for (k = 0; k < C.miroirs.length; k++) point(C.miroirs[k].px, C.miroirs[k].py, Math.max(3, e * 0.5), '#cfe8ff', '#1b1230');
    if (C.cloche >= 0) point(C.postes[C.cloche].px, C.postes[C.cloche].py, Math.max(3, e * 0.5), '#ffd27a', '#1b1230');
    for (k = 0; k < (o.taches || []).length; k++) { var Pt = C.postes[o.taches[k]]; point(Pt.px, Pt.py, Math.max(4, e * 0.7) + Math.sin(t * 5 + k) * 1.2, '#ffe14d', '#1b1230'); }
    for (k = 0; k < (o.alertes || []).length; k++) { var Pa = C.postes[o.alertes[k]]; point(Pa.px, Pa.py, Math.max(5, e * 0.9) + Math.sin(t * 9) * 2, '#ff5a5f', '#fff'); }
    if (o.comptes) for (k = 1; k < C.salles.length; k++) {
      var n = o.comptes[k], S = C.salles[k];
      for (var i = 0; i < n; i++) {
        var gx = ox + (S.x + S.w / 2 + (i - (n - 1) / 2) * 1.5) * e, gy = oy + (S.y + S.h * 0.68) * e;
        g.beginPath(); g.arc(gx, gy, Math.max(3.5, e * 0.6), 0, 6.2832); g.fillStyle = '#f3e6c4'; g.fill(); g.strokeStyle = '#1b1230'; g.lineWidth = 2; g.stroke();
      }
    }
    if (o.moi) { point(o.moi.x, o.moi.y, Math.max(4, e * 0.7), '#ffffff', '#1b1230'); g.beginPath(); g.arc(ox + (o.moi.x / U) * e, oy + (o.moi.y / U) * e, Math.max(7, e * 1.2) + Math.sin(t * 4) * 1.5, 0, 6.2832); g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 1.5; g.stroke(); }
    return { e: e, ox: ox, oy: oy };
  }

  QJS.carte = { dessiner: dessiner, plan: plan, SOLS: SOLS };
})();
