/*
 * 55-equipes : choix des équipes d'une partie en ligne (phase O.PH_CHOIX de la simulation : mode d'équipes,
 * au moins 3 vrais joueurs et un robot ; sinon les premiers arrivés sont déjà ensemble).
 * Une carte par équipe : sa couleur, une étiquette par place (« Toi », le pseudo ou « Joueur », « Libre »). Une place
 * libre est tenue par un robot, mais on ne dit pas quel personnage : seulement combien de places sont
 * libres dans chaque équipe. Toucher une équipe (ou les touches 1 à 4) y prend une place libre ;
 * « Valider » (ou Entrée) dit qu'on est prêt : le choix s'arrête dès que tous les vrais joueurs ont validé,
 * au plus tard au bout de O.CHOIX ticks (10 s).
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, $ = F.$, creer = F.creer, vider = F.vider;
  var cle = '';

  function etat() { var pa = F.partie; return pa && pa.etat && pa.etat.ph === O.PH_CHOIX ? pa.etat : null; }
  function moi() { return F.jeu && F.jeu.M ? F.jeu.M.moi : -1; }
  function libres(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t && !O.humain(e, c)) n++; return n; }

  function choisir(t) {
    var e = etat(), m = moi();
    if (!e || m < 0 || t < 0 || t >= e.nt || e.eq[m] === t || O.robotDEquipe(e, t) < 0) return;
    F.jouerSon('clic');
    F.partie.ordre([O.ORDRE_EQUIPE, t]);
  }
  function valider() {
    var e = etat(), m = moi();
    if (!e || m < 0 || e.chx[m]) return;
    F.jouerSon('clic');
    F.partie.ordre([O.ORDRE_PRET]);
  }

  // Un autre vrai joueur : son pseudo si le jeu montre les pseudos (52-noms.js), sinon « Joueur ».
  function nomJoueur(c) { return (F.noms && F.noms.nom(c)) || T('nom.joueur'); }

  function carte(e, t, m) {
    var mien = e.eq[m] === t, l = libres(e, t), j = 0, c;
    var b = creer('button', 'equipe-choix' + (mien ? ' mien' : ''));
    b.style.setProperty('--teinte', F.css(F.couleurEquipe(t)));
    var tete = creer('span', 'tete');
    tete.appendChild(creer('b', '', F.nomEquipe(e, t)));
    tete.appendChild(creer('kbd', '', String(t + 1)));
    b.appendChild(tete);
    // Places : toi d'abord, puis les autres joueurs (coche s'ils ont validé), puis les places libres.
    var places = creer('span', 'places');
    if (mien) places.appendChild(creer('span', 'place moi', T('nom.toi') + (e.chx[m] ? ' ✓' : '')));
    for (c = 0; c < e.nc; c++) {
      if (!e.ac[c] || e.eq[c] !== t || !O.humain(e, c)) continue;
      j++;
      if (c !== m) places.appendChild(creer('span', 'place joueur', nomJoueur(c) + (e.chx[c] ? ' ✓' : '')));
    }
    for (c = 0; c < l; c++) places.appendChild(creer('span', 'place libre', T('choix.libre')));
    b.appendChild(places);
    b.appendChild(creer('span', 'etat', mien ? T('choix.tonEquipe') : l ? T('choix.rejoindre') : T('choix.complete')));
    b.setAttribute('aria-label', F.nomEquipe(e, t) + '. ' + T('choix.resume', { j: j, l: l }));
    b.disabled = mien || !l;
    b.addEventListener('click', function () { choisir(t); });
    return b;
  }

  function peindre(e) {
    var m = moi();
    if (m < 0) return;
    var s = Math.max(0, Math.ceil((e.tf - e.k) * O.TICK / 1000)), suite = T('choix.depart', { n: s });
    if ($('choixSuite').textContent !== suite) $('choixSuite').textContent = suite;
    // On ne refait les cartes que si quelque chose a changé (équipes, validations, joueur parti).
    var k = [m, e.nt, e.eq.slice(0, e.nc).join(','), e.chx.join(','), (e.ctl || []).join(',')].join('|');
    if (k === cle) return;
    cle = k;
    var z = $('choixEquipes');
    vider(z);
    z.classList.toggle('deux', e.nt <= 2);
    for (var t = 0; t < e.nt; t++) z.appendChild(carte(e, t, m));
    var ok = !!e.chx[m], b = $('bChoixPret');
    b.disabled = ok;
    b.textContent = T(ok ? 'choix.valide' : 'choix.valider');
    $('choixAttente').textContent = ok ? T('choix.attente') : '';
    $('choixClavier').textContent = T('choix.clavier', { n: e.nt });
  }

  $('bChoixPret').addEventListener('click', function () { F.demarrerSon(); valider(); });
  document.addEventListener('keydown', function (ev) {
    if (F.ecran !== 'jeu' || !etat() || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    var n = /^(Digit|Numpad)([1-8])$/.exec(ev.code || '');
    if (n) { ev.preventDefault(); choisir(+n[2] - 1); return; }
    if (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space') { ev.preventDefault(); if (!ev.repeat) valider(); }
  });

  F.equipes = {
    montrer: function (oui) { cle = ''; F.montrer('choix', oui); },
    peindre: peindre,
  };
})();
