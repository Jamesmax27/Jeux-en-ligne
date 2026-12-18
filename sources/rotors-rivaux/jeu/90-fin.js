/*
 * 90-fin : démarrage du jeu. Écran titre, affiche (JEL_AFFICHE) et images du jeu (JEL_APERCU).
 */
(function () {
  'use strict';
  var RR = window.RR, D = RR.D, O = RR.O, TR = RR.TR, SIM = RR.SIM, F = D.F;

  // Nombre de missions du jeu seul (lu par le robot du site).
  window.JEL_NIVEAUX = RR.MISSIONS;

  // ------------------------------------------------------------------------------------------------
  // Images du jeu : une vraie partie entre robots, avancée jusqu'à un beau moment, puis figée.
  //   1 = grottes de glace, chacun pour soi à 8 (téléphone) ; 2 = îles dans l'orage, mission des
  //   ballons (téléphone) ; 3 = forge du volcan, le chef d'escadrille (ordinateur).
  // ------------------------------------------------------------------------------------------------
  var SCENES = [null,
    { mode: 'melee', carte: 'givre', graine: 2026, max: 1400, vue: [300, 520] },
    { mission: 12, graine: 812, max: 1600, vue: [300, 520] },
    { mission: 20, graine: 4242, max: 2200, vue: [470, 260] }];

  function enVue(e, c, vue) {
    var h = e.h[c], moi = e.h[0];
    return h.ok && !h.mt && Math.abs(h.x - moi.x) / F < vue[0] && Math.abs(h.y - moi.y) / F < vue[1];
  }
  function bonMoment(n, e, sc, strict) {
    var moi = e.h[0];
    if (e.ph !== D.PH_JEU || !moi.ok || moi.mt || moi.inv || e.tf < (strict ? 220 : 120) || e.t < 200) return false;
    if (strict && moi.pv < moi.pvm * 0.6) return false;
    var proches = 0;
    for (var c = 1; c < e.n; c++) if (enVue(e, c, sc.vue)) proches++;
    if (n === 1) return proches >= (strict ? 2 : 1) && e.p.length >= (strict ? 4 : 1) && (!strict || moi.K >= 1);
    if (n === 2) return proches >= 1 && e.ob && e.ob.n >= (strict ? 4 : 2) && e.p.length >= 1;
    return enVue(e, 1, sc.vue) && e.p.length >= (strict ? 3 : 1) && (!strict || e.h[1].pv < e.h[1].pvm);
  }

  function apercu(n) {
    var sc = SCENES[n], essai, s, k, snap = null, secours = null, graine = sc.graine, cfg = null;
    for (essai = 0; essai < 8 && !snap; essai++) {
      graine = sc.graine + essai * 101;
      if (sc.mission) cfg = O.configMission(sc.mission);
      else cfg = TR.configMode(SIM, { mode: sc.mode, carte: sc.carte, niveau: 2 }, 1, graine);
      cfg.ctl = cfg.ctl.map(function (v, i) { return i === 0 ? 3 : v; });   // le joueur aussi en robot pendant la mise en place
      s = new TR.Simulation(SIM, graine, cfg);
      for (k = 0; k < sc.max; k++) {
        s.avancer([]);
        if (s.etat.ph === D.PH_FIN) break;
        if (k % 2) continue;
        if (bonMoment(n, s.etat, sc, true)) { snap = s.instantane(); break; }
        if (!secours && bonMoment(n, s.etat, sc, false)) secours = { snap: s.instantane(), graine: graine, cfg: JSON.parse(JSON.stringify(cfg)) };
      }
    }
    if (!snap && secours) { snap = secours.snap; graine = secours.graine; cfg = secours.cfg; }
    if (!snap) return false;
    // Le camp 0 redevient le joueur ; les places vides d'une mission (camp sans hélico) restent humaines.
    var ctl0 = sc.mission ? O.configMission(sc.mission).ctl : TR.configMode(SIM, { mode: sc.mode, carte: sc.carte, niveau: 2 }, 1, graine).ctl;
    snap.etat.ctl = ctl0.slice();
    cfg.ctl = ctl0.slice();
    RR.partie.local({ graine: graine, config: cfg, camp: 0, snap: snap });
    RR.partie.pause(true);
    RR.jeu.forcer();
    return true;
  }

  // ------------------------------------------------------------------------------------------------
  // Démarrage
  // ------------------------------------------------------------------------------------------------
  if (window.JEL_AFFICHE) { RR.affiche(); return; }
  RR.menus.initialiser();
  RR.jeu.demarrer();
  RR.aller('titre');
  var n = window.JEL_APERCU | 0;
  if (n >= 1 && n <= 3) {
    RR.P.op.son = false; RR.P.op.musique = false; RR.reglerSon();
    var fait = false;
    try { fait = apercu(n); } catch (e) { fait = false; setTimeout(function () { throw e; }, 0); }
    if (fait) return;
  }
  RR.musique('titre');
  try { document.getElementById('bJouer').focus({ preventScroll: true }); } catch (e) { /* rien */ }
})();
