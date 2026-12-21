/*
 * 19-vue (Cache-Cache Laser) : ce que l'écran a le droit de montrer (F.vue). Une seule règle pour tout ce
 * qui pourrait trahir un joueur caché : dessin des joueurs, étiquettes des pseudos, petits textes, sons,
 * morceaux de rayon, éclats.
 *  - Les « yeux » du joueur : lui-même s'il est encore en jeu, et ses coéquipiers encore en jeu (la vue est
 *    partagée dans une équipe). Sans aucun œil (chacun pour soi une fois touché, équipe entière sortie), il
 *    voit toute l'arène ; à la fin d'une manche (entracte, bilan), les lumières se rallument pour tous.
 *  - Un adversaire est montré si la simulation dit que l'équipe du joueur le voit (e.vu, le même calcul que
 *    celui des robots) ; un coéquipier en jeu est toujours montré.
 *  - Un point de l'arène est vu si un des yeux le voit (même ligne de vue que la simulation, O.voit).
 * Chaque appareil connaît toute la partie (choix accepté) : on ne cache qu'à l'affichage.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O;
  var V = F.vue = {};
  var YEUX = [];

  // Les camps dont le joueur partage la vue (lui compris s'il est en jeu). Tableau réutilisé.
  V.yeux = function (e, moi) {
    YEUX.length = 0;
    if (!e || moi < 0) return YEUX;
    for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && e.eq[c] === e.eq[moi]) YEUX.push(c);
    return YEUX;
  };
  // Tout voir : menus (aucun joueur), choix des équipes, fin de manche, ou plus aucun œil.
  V.tout = function (e, moi) {
    if (!e || moi < 0 || moi >= e.nc) return true;
    if (e.ph === 2 || e.ph === 3 || e.ph === O.PH_CHOIX) return true;
    return V.yeux(e, moi).length === 0;
  };
  // Le joueur c (encore en jeu) est-il montré au joueur moi ?
  V.joueurVu = function (e, moi, c) {
    if (!e.ac[c] || !e.vi[c]) return false;
    if (V.tout(e, moi)) return true;
    if (e.eq[c] === e.eq[moi]) return true;
    return ((e.vu[e.eq[moi]] >> c) & 1) === 1;
  };
  // Le point (x, y) de l'arène (millièmes de mètre) est-il vu ?
  V.pointVu = function (e, moi, x, y) {
    if (V.tout(e, moi)) return true;
    var G = O.grille(e), l = V.yeux(e, moi);
    x = Math.round(x); y = Math.round(y);
    for (var i = 0; i < l.length; i++) if (O.voit(G, e.px[l[i]], e.py[l[i]], x, y)) return true;
    return false;
  };
  // Morceaux vus du segment (x0, y0) → (x1, y1) : [[xa, ya, xb, yb], …] (échantillons tous les 25 cm).
  V.segmentVu = function (e, moi, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy), n = Math.max(1, Math.ceil(l / 250));
    var r = [], debut = -1, tout = V.tout(e, moi);
    for (var i = 0; i <= n; i++) {
      var f = i / n, x = x0 + dx * f, y = y0 + dy * f, ok = tout || V.pointVu(e, moi, x, y);
      if (ok && debut < 0) debut = i;
      if ((!ok || i === n) && debut >= 0) {
        var fin = ok ? i : i - 1;
        if (fin > debut) r.push([x0 + dx * debut / n, y0 + dy * debut / n, x0 + dx * fin / n, y0 + dy * fin / n]);
        debut = -1;
      }
    }
    return r;
  };
})();
