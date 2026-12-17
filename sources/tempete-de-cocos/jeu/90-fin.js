/*
 * 90-fin : démarrage du jeu. Écran titre, affiche (JEL_AFFICHE) et images du jeu (JEL_APERCU).
 */
(function () {
  'use strict';
  var TC = window.TC, O = TC.O, TR = TC.TR, SIM = TC.SIM, S = TC.scene, OI = O.O;

  // Nombre de niveaux de la carrière (lu par le robot du site).
  window.JEL_NIVEAUX = TC.NIV;

  // Une vraie partie entre robots, avancée jusqu'à un beau moment, puis reprise sur l'appareil et figée.
  //   cfg : configuration de la partie ; ok(e, T) : le moment cherché ; max : ticks au plus.
  function figer(cfg, graine, ok, max) {
    var s, k, snap = null, essai, g = graine, c;
    for (essai = 0; essai < 6 && !snap; essai++) {
      g = graine + essai * 131;
      var cf = JSON.parse(JSON.stringify(cfg));
      cf.ctl = cf.ctl.map(function () { return 3; });          // tout le monde en robot (fort) pendant la mise en place
      s = new TR.Simulation(SIM, g, cf);
      for (k = 0; k < max; k++) {
        s.avancer([]);
        if (s.etat.ph === 3) break;
        if (k % 2) continue;
        if (ok(s.etat, (s.etat.k + 1) * O.TICK)) { snap = s.instantane(); break; }
      }
    }
    if (!snap) return false;
    // Le marin 0 redevient le joueur ; les autres gardent la force prévue par la partie.
    for (c = 0; c < snap.etat.ctl.length; c++) snap.etat.ctl[c] = c === 0 ? 0 : (cfg.ctl[c] || 0);
    cfg.ctl[0] = 0;
    TC.partie.local({ graine: g, config: cfg, camp: 0, snap: snap });
    TC.partie.pause(true);
    if (TC.jeu.M) TC.jeu.M.aideFaite = true;
    TC.montrer('coach', false);
    return true;
  }
  // Des objets du marin 0 en vol, aux trois quarts de leur course au moins pour l'un d'eux.
  function enVol(e, T, n) {
    var m = 0, proche = false;
    for (var i = 0; i < e.ob.length; i++) {
      var o = e.ob[i];
      if (o[OI.C] !== 0 || o[OI.TD] > T || o[OI.TA] < T) continue;
      m++;
      var u = (T - o[OI.TD]) / Math.max(1, o[OI.TA] - o[OI.TD]);
      if (u > 0.45 && u < 0.8) proche = true;
    }
    return m >= n && proche;
  }
  function carriere(niv) { return { niv: niv, camps: O.CAMPS, ctl: [0, 1, 1, 1, 1, 1, 1, 1], st: [0, 1, 0] }; }

  // 1 = début (niveau 3 : les deux anneaux), 2 = milieu (4 contre 4, deuxième manche, fièvre),
  // 3 = avancé, sur ordinateur (la Grande Pieuvre, huit marins, tempête).
  function apercu(n) {
    if (n === 1) return figer(carriere(3), 2026, function (e, T) { return e.ph === 1 && T > e.t0 + 7000 && e.sc[0] >= 60 && enVol(e, T, 2); }, 1600);
    if (n === 2) return figer(carriere(11), 4104, function (e, T) { return e.ph === 1 && e.man === 1 && e.fe[0] > T + 2500 && T > e.t0 + 5000 && enVol(e, T, 2); }, 4000);
    return figer(carriere(20), 777, function (e, T) { return e.ph === 1 && e.man === 2 && T > e.t0 + 6000 && e.pv < e.pvm * 0.7 && enVol(e, T, 2); }, 6000);
  }

  // ------------------------------------------------------------------------------------------------
  // Affiche : au coucher du soleil, sur le galion, le héros vu par-dessus l'épaule, la rame levée vers une
  // noix de coco que lui lance la Grande Pieuvre, qui sort de la mer derrière. Sans anneaux ni interface.
  var HEROS = 0;                       // le joueur, au bout du galion : la Pieuvre devant lui, l'équipage en diagonale
  function affiche() {
    document.body.classList.add('affiche');
    TC.sansAnneaux = true;
    var cfg = TR.configMode(SIM, { mode: 'geant', carte: 'recif', niveau: 3 }, 1, 9);
    cfg.st = [0, 1, 0];
    var fait = figer(cfg, 9, function (e, T) {
      if (e.ph !== 1 || T < e.t0 + 4000) return false;
      for (var i = 0; i < e.ob.length; i++) {
        var o = e.ob[i];
        if (o[OI.C] === HEROS && o[OI.Z] === 0 && o[OI.TY] === 0 && o[OI.TA] - T > 260 && o[OI.TA] - T < 520) return true;
      }
      return false;
    }, 5000);
    if (!fait) return;
    S.decor(1, 0);
    S.camera('affiche', HEROS);
    S.caleCamera();
    // Rame levée en plein geste vers la noix de coco (pose tenue).
    (function poser() {
      requestAnimationFrame(poser);
      var po = S.P.postes[HEROS];
      if (po && po.m) po.m.frapper(0, TC.jeu.heureScene() * 1000 - 90);
      S.camera('affiche', HEROS);
    })();
  }

  // ------------------------------------------------------------------------------------------------
  // Démarrage
  // ------------------------------------------------------------------------------------------------
  if (!S.init()) { TC.aller('erreur'); return; }
  TC.objets.init();
  TC.menus.initialiser();
  TC.menuScene();
  TC.jeu.demarrer();
  if (window.JEL_AFFICHE) {
    TC.P.op.son = false; TC.P.op.musique = false; TC.reglerSon();
    try { affiche(); } catch (e) { setTimeout(function () { throw e; }, 0); }
    return;
  }
  TC.aller('titre');
  var n = window.JEL_APERCU | 0;
  if (n >= 1 && n <= 3) {
    TC.P.op.son = false; TC.P.op.musique = false; TC.reglerSon();
    var fait = false;
    try { fait = apercu(n); } catch (e) { fait = false; setTimeout(function () { throw e; }, 0); }
    if (fait) return;
  }
  TC.musique('titre');
})();
