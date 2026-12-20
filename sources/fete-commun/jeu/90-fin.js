/*
 * 90-fin : démarrage — scène 3D, manette, menus ; affiche (window.JEL_AFFICHE) et images du jeu
 * (window.JEL_APERCU : la partie s'ouvre en plein jeu, puis se fige).
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, $ = F.$;
  window.JEL_NIVEAUX = O.NIVEAUX.length;

  // Images du jeu : une vraie partie jouée par des robots jusqu'au moment voulu, puis figée (aucun son,
  // rien d'écrit dans la sauvegarde). F.regles.apercu(n) → { config, ticks, graine }.
  function figer(n) {
    var a = F.regles.apercu(n), TR = F.TR, SIM = F.SIM;
    var cfg = JSON.parse(JSON.stringify(a.config));
    var moi = cfg.ctl[0];
    cfg.ctl = cfg.ctl.map(function (x) { return x || 2; });      // le joueur aussi est tenu par un robot
    var s = new TR.Simulation(SIM, a.graine, cfg);
    while (s.k() < a.ticks && !s.resultat) s.avancer([]);
    var snap = s.instantane();
    snap.etat.ctl[0] = moi;
    F.partie.local({ graine: a.graine, config: a.config, camp: 0, snap: snap });
    // Noms des robots tirés de la graine de l'image (la partie a été lancée hors des menus).
    if (F.noms) F.noms.figer(F.partie.etat, false, a.graine);
    F.partie.pause(true);
    F.aller('jeu');
    if (F.regles.apercuApres) F.regles.apercuApres(n, F.partie.etat);
  }

  function demarrer() {
    var ok = false;
    try { ok = F.scene.init(); } catch (e) { ok = false; }
    if (!ok) { F.aller('erreur'); return; }
    if (window.JEL_AFFICHE) {
      document.body.classList.add('affiche');
      document.querySelectorAll('.jel-langue').forEach(function (el) { el.style.display = 'none'; });
      F.scene.affiche();
      F.jeu.demarrer();
      return;
    }
    F.manette.init();
    F.menus.initialiser();
    F.jeu.demarrer();
    if (window.JEL_APERCU) { figer(window.JEL_APERCU | 0); return; }
    F.aller('titre');
    F.musique('titre');
  }
  F.figer = figer;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
