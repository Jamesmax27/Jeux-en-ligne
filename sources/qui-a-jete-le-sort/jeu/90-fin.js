/*
 * 90-fin : démarrage du jeu. Écran titre, affiche (JEL_AFFICHE) et images du jeu (JEL_APERCU).
 */
(function () {
  'use strict';
  var QJS = window.QJS, D = QJS.D, O = QJS.O, TR = QJS.TR, SIM = QJS.SIM, $ = QJS.$;
  var PH = D.PH, RE = D.RE, S = D.S, R = D.R;

  // Nombre de missions du parcours (lu par le robot du site).
  window.JEL_NIVEAUX = QJS.MISSIONS;

  // ------------------------------------------------------------------------------------------------
  // Affiche : une scène composée, sans interface ni texte (le robot en tire la jaquette).
  // ------------------------------------------------------------------------------------------------
  function affiche() {
    document.body.classList.add('affiche');
    var cv = $('monde'), g = cv.getContext('2d'), t0 = performance.now();
    function image() {
      requestAnimationFrame(image);
      var w = window.innerWidth, h = window.innerHeight, r = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
      g.setTransform(r, 0, 0, r, 0, 0);
      QJS.dessin.affiche(g, w, h, 1.4 + (performance.now() - t0) / 1000);
    }
    image();
  }

  // ------------------------------------------------------------------------------------------------
  // Images du jeu : une vraie partie entre robots, avancée jusqu'à un beau moment, puis figée.
  //   1 = dans la tour, apprenti, des camarades en vue ; 2 = réunion dans l'aile des élèves, en plein
  //   débat ; 3 = grand château, farfadet, pendant un mauvais tour (écran d'ordinateur).
  // ------------------------------------------------------------------------------------------------
  var SCENES = [null,
    { carte: 0, persos: 6, role: 0, graine: 2026, max: 1500 },
    { carte: 1, persos: 7, role: 0, graine: 4104, max: 4000 },
    { carte: 2, persos: 8, role: 1, graine: 777, max: 3000 }];

  function reglagesScene(sc) {
    var r = O.reglagesDefaut();
    r[R.CARTE] = sc.carte; r[R.PERSOS] = sc.persos; r[R.NIVEAU] = 2;
    return O.reglagesSurs(r);
  }
  function enVue(v) { var n = 0; v.persos.forEach(function (p) { if (!p.moi && !p.esprit && !p.cache) n++; }); return n; }
  function bonMoment(n, v) {
    if (!v.je || v.esprit) return false;
    if (n === 2) return v.ph === PH.REUNION && v.reu && v.reu.ph === RE.DEBAT && v.reu.dit.length >= 4;
    if (v.ph !== PH.JEU || v.je.mi >= 0) return false;
    if (n === 1) return v.t >= 150 && enVue(v) >= 2 && v.je.tc < 0;
    return v.t >= 200 && v.sab.g === S.CHAUDRON && enVue(v) >= 1;
  }
  function assezBien(n, v) { return v.je && !v.esprit && v.ph === PH.JEU && v.t >= 200 && enVue(v) >= 1; }

  function apercu(n) {
    var sc = SCENES[n], essai, s, k, v, snap = null, secours = null, graine = sc.graine, cfg;
    for (essai = 0; essai < 8 && !snap; essai++) {
      graine = sc.graine + essai * 101;
      cfg = TR.configMode(SIM, { mode: 'partie', niveau: 2 }, 1, graine);
      cfg.r = reglagesScene(sc); cfg.role = sc.role;
      cfg.ctl = cfg.ctl.map(function () { return 2; });          // tout le monde en robot pendant la mise en place
      s = new TR.Simulation(SIM, graine, cfg);
      for (k = 0; k < sc.max; k++) {
        s.avancer([]);
        if (s.etat.ph === PH.FIN) break;
        if (k % 3) continue;
        v = QJS.vue(s.etat, 0);
        if (bonMoment(n, v)) { snap = s.instantane(); break; }
        if (!secours && n !== 2 && assezBien(n, v)) secours = { snap: s.instantane(), graine: graine, cfg: cfg };
      }
    }
    if (!snap && secours) { snap = secours.snap; graine = secours.graine; cfg = secours.cfg; }
    if (!snap) return false;
    snap.etat.ctl[0] = 0;
    cfg.ctl[0] = 0;
    QJS.partie.local({ graine: graine, config: cfg, camp: 0, snap: snap });
    QJS.partie.pause(true);
    if (QJS.jeu.M) { QJS.jeu.M.aVuRole = true; QJS.jeu.M.restePrevenu = true; }
    QJS.jeu.forcer();
    return true;
  }

  // ------------------------------------------------------------------------------------------------
  // Démarrage
  // ------------------------------------------------------------------------------------------------
  if (window.JEL_AFFICHE) { affiche(); return; }
  QJS.menus.initialiser();
  QJS.jeu.demarrer();
  QJS.aller('titre');
  var n = window.JEL_APERCU | 0;
  if (n >= 1 && n <= 3) {
    QJS.P.op.son = false; QJS.P.op.musique = false; QJS.reglerSon();
    var fait = false;
    try { fait = apercu(n); } catch (e) { fait = false; setTimeout(function () { throw e; }, 0); }
    if (fait) return;
  }
  QJS.musique('titre');
})();
