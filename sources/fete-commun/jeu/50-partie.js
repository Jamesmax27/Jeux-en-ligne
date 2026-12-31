/*
 * 50-partie : la partie à l'écran — boucle d'images, ordres du joueur, évènements de la simulation,
 * compte à rebours, chrono, tableau des scores, entracte entre deux manches, messages.
 * Le jeu fournit F.regles (ordres, évènements, scores, entracte) et F.scene (dessin 3D).
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, $ = F.$, montrer = F.montrer, creer = F.creer, vider = F.vider;
  var TICK = O.TICK;
  var M = null;                       // partie à l'écran
  var avant = 0;
  // Ordres de direction : trois d'affilée au plus, puis un toutes les 110 ms (9 par seconde en moyenne,
  // la limite du relais) — une touche tapée puis relâchée part donc tout de suite, sans attendre.
  var ENVOI_MS = 110, ENVOI_RAFALE = 3;
  // Une direction tenue est renvoyée de temps en temps : un ordre perdu (réseau coupé un instant) ou
  // effacé par la simulation (nouvelle manche) ne laisse jamais le joueur immobile, touche enfoncée.
  var RAPPEL_MS = 400, RAPPEL_ARRET_MS = 1500;

  function partie() { return F.partie; }

  function entrer(info) {
    var pa = partie(), e = pa.etat;
    M = {
      info: info, moi: pa.camp, ne: e ? e.ne : 0, man: -1, ph: -1, dirEnvoyee: '', tEnvoi: 0, jetons: ENVOI_RAFALE, tJeton: 0, attente: null,
      annonceJusqua: 0, coachJusqua: 0, compte: -1, scores: [], debut: performance.now(), aideFaite: false,
    };
    F.jeu.M = M;
    F.manette.lacher();
    try { F.scene.entrer(e, M); } catch (er) { /* dessin */ }
    vider($('popups'));
    montrer('entracte', false); montrer('coach', false);
    $('annonce').textContent = '';
    peindreMoi(e);
    F.aller('jeu');
    F.musique('jeu');
    if (F.regles.entrer) F.regles.entrer(e, M);
  }

  function quitter() {
    M = null; F.jeu.M = null;
    F.manette.lacher();
    try { F.scene.quitter(); } catch (er) { /* rien */ }
    F.noms.vider();
    montrer('entracte', false); montrer('coach', false); montrer('choix', false);
  }

  // --- Messages ------------------------------------------------------------------------------------
  function annonce(texte, o) {
    o = o || {};
    var a = $('annonce');
    vider(a);
    a.appendChild(document.createTextNode(texte));
    if (o.petit) a.appendChild(creer('small', '', o.petit));
    a.className = o.gros ? 'gros' : '';
    a.style.opacity = 1;
    if (M) M.annonceJusqua = performance.now() + (o.ms || 1400);
  }
  function coach(texte, ms) {
    var c = $('coach');
    c.textContent = texte;
    montrer(c, true);
    if (M) M.coachJusqua = performance.now() + (ms || 4000);
  }
  // Petit texte qui monte au-dessus d'un point de l'écran (points marqués, bonus…).
  function pop(x, y, texte, classe) {
    if (x === null || y === null) return;
    var p = creer('div', 'pop ' + (classe || ''), texte);
    p.style.left = x + 'px'; p.style.top = y + 'px';
    $('popups').appendChild(p);
    setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 950);
  }

  // --- Ordres --------------------------------------------------------------------------------------
  function envoyer(o) {
    var pa = partie();
    if (!pa || !o) return false;
    var parti = pa.ordre(o);
    // La scène peut dessiner le joueur un peu en avance d'après ses ordres (Comètes : son bouclier).
    if (parti && F.scene.ordreEnvoye) { try { F.scene.ordreEnvoye(o, performance.now()); } catch (er) { /* dessin */ } }
    return parti;
  }
  function suivreManette(e, maintenant) {
    if (!M || e.ph === 3 || e.ph === O.PH_CHOIX) return;   // choix des équipes : on ne dirige pas
    var d = F.manette.direction();
    var o = F.regles.ordreDirection ? F.regles.ordreDirection(d, e, M) : [1, d[0], d[1]];
    if (!o) return;
    // Jetons d'envoi : un de plus toutes les ENVOI_MS, ENVOI_RAFALE au plus.
    if (maintenant - M.tJeton >= ENVOI_MS) {
      M.jetons = Math.min(ENVOI_RAFALE, M.jetons + Math.floor((maintenant - M.tJeton) / ENVOI_MS));
      M.tJeton = maintenant;
    }
    var cle = o.join(','), arret = true;
    for (var i = 1; i < o.length; i++) if (o[i]) arret = false;
    if (cle === M.dirEnvoyee && maintenant - M.tEnvoi < (arret ? RAPPEL_ARRET_MS : RAPPEL_MS)) return;
    if (M.jetons <= 0) return;                             // on renverra à la prochaine image libre
    if (envoyer(o)) { M.dirEnvoyee = cle; M.tEnvoi = maintenant; M.jetons--; }
  }
  function action(id) {
    var pa = partie();
    if (!M || !pa || !pa.etat || F.ecran !== 'jeu' || pa.etat.ph === O.PH_CHOIX) return;
    var o = F.regles.action ? F.regles.action(id, pa.etat, M) : null;
    if (o) envoyer(o);
  }

  // --- Tableau des scores (haut de l'écran) --------------------------------------------------------
  function peindreMoi(e) {
    if (!M || !e) return;
    var c = F.couleur(e, M.moi);
    $('hudMoiPastille').style.background = F.css(c);
  }
  function peindreScores(e) {
    var l = F.regles.scores(e, M), z = $('hudScores');
    while (z.children.length > l.length) z.removeChild(z.lastChild);
    while (z.children.length < l.length) { var d = creer('div', 'score-eq'); d.appendChild(creer('b')); z.appendChild(d); }
    for (var i = 0; i < l.length; i++) {
      var s = l[i], el = z.children[i];
      el.style.background = F.css(s.couleur);
      el.className = 'score-eq' + (s.moi ? ' moi' : '') + (s.hors ? ' hors' : '');
      var b = el.firstChild; if (b.textContent !== s.texte) b.textContent = s.texte;
    }
    var m = F.regles.monScore(e, M);
    if ($('hudMoiValeur').textContent !== m.valeur) $('hudMoiValeur').textContent = m.valeur;
    if ($('hudMoiNote').textContent !== m.note) $('hudMoiNote').textContent = m.note;
  }

  // --- Entracte ------------------------------------------------------------------------------------
  function peindreEntracte(e) {
    var r = F.regles.entracte(e, M);
    $('entTitre').textContent = r.titre;
    var z = $('entListe'); vider(z);
    r.lignes.forEach(function (x) {
      var l = creer('div', 'ligne' + (x.moi ? ' moi' : ''));
      var p = creer('span', 'pastille'); p.style.background = F.css(x.couleur); l.appendChild(p);
      l.appendChild(creer('span', 'nom', x.nom));
      if (x.detail) l.appendChild(creer('small', '', x.detail));
      l.appendChild(creer('span', 'pts', x.valeur));
      z.appendChild(l);
    });
    $('entSuite').textContent = r.suite || '';
    montrer('entracte', true);
    // Un doigt posé sur la carte pendant l'entracte dirige dès le « Partez ! » : la carte laisse passer les
    // touchers, sauf trop longue pour l'écran (il la fait alors défiler).
    var carte = $('entracte').querySelector('.carte');
    carte.classList.toggle('longue', carte.scrollHeight > carte.clientHeight + 1);
  }

  // --- Phases --------------------------------------------------------------------------------------
  function suivrePhases(e, maintenant) {
    var k = e.k;
    if (e.ph !== M.ph || e.man !== M.man) {
      var ancienne = M.ph;
      M.ph = e.ph; M.man = e.man;
      M.dirEnvoyee = '';                                   // la simulation repart de zéro : direction à renvoyer
      if (e.ph === 1) F.manette.reprendre();               // le clavier revient au jeu au « Partez ! »
      // Choix des équipes (en ligne) : la carte des équipes ; à la fin, la couleur du joueur a pu changer.
      F.equipes.montrer(e.ph === O.PH_CHOIX);
      if (ancienne === O.PH_CHOIX) peindreMoi(e);
      if (e.ph === 0) { montrer('entracte', false); M.compte = -1; if (F.regles.nouvelleManche) F.regles.nouvelleManche(e, M); }
      if (e.ph === 1) {
        annonce(T('hud.go'), { gros: true, ms: 900 });
        F.jouerSon('go');
        if (!M.aideFaite && F.regles.aide) { M.aideFaite = true; var a = F.regles.aide(e, M); if (a) coach(a, 5000); }
      }
      if (e.ph === 2 && ancienne === 1) { F.jouerSon('manche'); peindreEntracte(e); }
      if (e.ph === 3) montrer('entracte', false);
    }
    if (e.ph === O.PH_CHOIX) {
      F.equipes.peindre(e);
      peindreMoi(e);
      $('hudChrono').textContent = F.duree(e.dur * TICK);
    } else if (e.ph === 0) {
      var reste = Math.ceil((e.tf - k) * TICK / 1000);
      if (reste !== M.compte && reste > 0) {
        M.compte = reste;
        var titre = e.nm > 1 ? T('hud.manche', { n: e.man + 1, max: e.nm }) : '';
        annonce(String(reste), { gros: true, ms: 1100, petit: titre });
        F.jouerSon('compte');
      }
      $('hudChrono').textContent = F.duree(e.dur * TICK);
    } else if (e.ph === 1) {
      var ms = Math.max(0, (e.tE - k) * TICK);
      var txt = F.duree(ms);
      if ($('hudChrono').textContent !== txt) {
        $('hudChrono').textContent = txt;
        if (ms <= 5000 && ms > 0) F.jouerSon('compte');
      }
      $('hudChrono').classList.toggle('urgent', ms <= 10000);
    } else if (e.ph === 2) {
      var s = Math.max(0, Math.ceil((e.tf - k) * TICK / 1000));
      var suite = e.man + 1 < e.nm ? T('ent.suite', { n: s }) : '';
      if ($('entSuite').textContent !== suite && e.man + 1 < e.nm) $('entSuite').textContent = suite;
    }
    $('hudManche').textContent = e.nm > 1 ? T('hud.manche', { n: e.man + 1, max: e.nm }) : (M.info.niv ? T('car.niveau', { n: M.info.niv }) : '');
    if (M.annonceJusqua && maintenant > M.annonceJusqua) { $('annonce').style.opacity = 0; M.annonceJusqua = 0; }
    if (M.coachJusqua && maintenant > M.coachJusqua) { montrer('coach', false); M.coachJusqua = 0; }
  }

  function suivreEvenements(e) {
    var l = e.ev;
    for (var i = 0; i < l.length; i++) {
      if (l[i][0] <= M.ne) continue;
      M.ne = l[i][0];
      try { F.regles.evenement(l[i], e, M); } catch (er) { /* un effet raté n'arrête rien */ }
    }
  }

  // --- Boucle d'images -----------------------------------------------------------------------------
  // Fenêtre « Continuer / Nouvelle partie / Effacer » ouverte (save.js) : le décor du menu reste affiché tel quel,
  // sans être redessiné. Sur un appareil lent, il retardait les touchers : « Effacer » en demande deux en 3 s.
  var fenetres = document.getElementsByTagName('jel-sauvegarde'), refaire = true;
  function boucle(ts) {
    requestAnimationFrame(boucle);
    var dt = avant ? Math.min(0.1, (ts - avant) / 1000) : 0.016;
    avant = ts;
    if (fenetres.length && !refaire) return;
    refaire = false;
    F.scene.lenteur(dt * 1000);
    F.atelier.rythme(dt * 1000);
    var pa = partie();
    var enJeu = M && pa && pa.etat && (F.ecran === 'jeu' || F.ecran === 'pause');
    // Moment calme (ni compte à rebours, ni manche en cours) : l'atelier peut y changer les ombres.
    F.atelier.calme(!enJeu || pa.etat.ph >= 2 || (pa.enPause && pa.mode === 'local'));
    if (!enJeu) { try { F.scene.menu(dt); } catch (er) { /* rien */ } F.scene.rendre(); return; }
    var e = pa.etat, maintenant = performance.now();
    // La pause n'arrête que la partie contre les robots (en ligne, elle continue : on dirige toujours).
    if (F.ecran === 'jeu' && !(pa.enPause && pa.mode === 'local')) suivreManette(e, maintenant);
    suivreEvenements(e);
    suivrePhases(e, maintenant);
    peindreScores(e);
    var alpha = pa.enPause && pa.mode === 'local' ? 1 : pa.alpha ? pa.alpha() : 1;
    F.scene.dessiner(e, pa.prec, alpha, M, dt);
    F.noms.peindre(e, M);
    F.scene.rendre();
  }

  F.jeu = {
    M: null,
    entrer: entrer,
    quitter: quitter,
    action: action,
    annonce: annonce,
    coach: coach,
    pop: pop,
    demarrer: function () { F.scene.taille(); requestAnimationFrame(boucle); },
    reprise: function () { if (M && partie().etat) { M.ne = partie().etat.ne; M.dirEnvoyee = ''; } },
  };
  window.addEventListener('resize', function () { F.scene.taille(); refaire = true; });
})();
