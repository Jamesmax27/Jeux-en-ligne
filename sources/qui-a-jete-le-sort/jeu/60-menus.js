/*
 * 60-menus : écran titre, parcours des missions, leçon, partie libre et réglages, partie en ligne (rapide,
 * privée par code), garde-robe, options, pause, bilan de fin de partie.
 */
(function () {
  'use strict';
  var QJS = window.QJS, D = QJS.D, O = QJS.O, T = QJS.T, $ = QJS.$, montrer = QJS.montrer, creer = QJS.creer, vider = QJS.vider, P = QJS.P;
  var TR = QJS.TR, SIM = QJS.SIM, JEL_SAVE = window.JEL_SAVE, JEU = QJS.JEU, R = D.R, ROLE = D.ROLE, V = D.V;
  var MISSIONS = D.MISSIONS;
  var partie = null;
  var ctx = { genre: '', mission: 0 };          // la partie en cours ou la dernière jouée
  // hote : j'ai ouvert ce salon (mes réglages passent d'abord) ; retour : on se retrouve dans le même salon après une partie ;
  // attente : arrivé pendant une partie, j'attends les autres ; derniers : réglages de la partie précédente du salon.
  var recherche = { salon: null, creer: false, retour: false, hote: false, attente: false, derniers: null, auto: 0, minuterie: 0, n: 1 };
  var DEPART_AUTO_MS = 30000;
  var saisie = '', codeRefuse = null;
  var leconN = 1, leconAnim = null, gardeAnim = 0;
  var libMode = 'libre', libRole = -1;

  function clic(id, f) { $(id).addEventListener('click', function () { QJS.demarrerSon(); QJS.jouerSon('clic'); f(); }); }
  function ouvrirCarriere() {
    if (QJS.carriere) return;
    QJS.charger(JEL_SAVE.existe(JEU) ? JEL_SAVE.load(JEU) : { qjs: { op: P.op } });
    QJS.carriere = true;
  }
  function reglagesLibres() { return O.reglagesSurs(P.lib); }

  // ------------------------------------------------------------------------------------------------
  // Lancer une partie
  // ------------------------------------------------------------------------------------------------
  function configLocale(niveau, graine) { return TR.configMode(SIM, { mode: 'partie', niveau: niveau }, 1, graine); }
  function lancerMission(n) {
    var graine = QJS.graineNeuve(), cfg = configLocale(MISSIONS[n].nv, graine);
    cfg.mission = n;
    ctx = { genre: 'mission', mission: n };
    partie.local({ graine: graine, config: cfg, camp: 0 });
  }
  function lancerLibre() {
    var graine = QJS.graineNeuve(), r = reglagesLibres(), cfg = configLocale(r[R.NIVEAU], graine);
    cfg.r = r; cfg.role = libRole;
    ctx = { genre: 'libre', mission: 0 };
    partie.local({ graine: graine, config: cfg, camp: 0 });
  }
  // creer : j'ouvre un salon privé ; code : je rejoins ce salon ; ni l'un ni l'autre : partie rapide.
  // Entre deux parties d'un salon, le départ se fait tout seul 30 s après le retour du deuxième joueur.
  function arreterDepartAuto() { if (recherche.minuterie) clearInterval(recherche.minuterie); recherche.minuterie = 0; recherche.auto = 0; }
  function suivreDepartAuto() {
    if (QJS.ecran !== 'salon' || !recherche.retour || recherche.n < 2) { arreterDepartAuto(); return; }      // plus personne avec moi : le compte repartira de 30 s
    if (!recherche.auto) recherche.auto = Date.now() + DEPART_AUTO_MS;
    var s = Math.ceil((recherche.auto - Date.now()) / 1000);
    if (s <= 0) { arreterDepartAuto(); partie.lancer(); return; }
    $('trCompte').textContent = T('tr.compte', { n: s });
    if (!recherche.minuterie) recherche.minuterie = setInterval(suivreDepartAuto, 500);
  }
  function lancerRecherche(creerSalon, code, retour, attente) {
    arreterDepartAuto();
    if (!retour) { recherche.hote = !!creerSalon; recherche.derniers = null; }      // nouveau salon : on repart de zéro
    recherche.creer = !!creerSalon;
    recherche.salon = creerSalon ? (code || TR.codeSalon()) : code || null;
    recherche.retour = !!retour;
    recherche.attente = !!attente;
    recherche.n = 1;
    var graine = QJS.graineNeuve(), prive = !!recherche.salon, hote = prive && recherche.hote;
    var choix = { mode: 'partie' };
    if (prive) { choix.salon = recherche.salon; if (creerSalon) choix.creer = 1; }
    // Réglages du salon : ceux de l'hôte d'abord (rang 2) ; sans lui, ceux de la partie précédente (rang 1, les mêmes chez tous).
    var r = hote ? reglagesLibres() : (prive && recherche.derniers) || O.reglagesDefaut();
    var cfg = configLocale(r[R.NIVEAU], graine);
    cfg.r = r;
    ctx = { genre: 'ligne', mission: 0, salon: recherche.salon, creer: !!creerSalon, reglages: hote || (prive && recherche.derniers) ? r : null, rang: hote ? 2 : 1 };
    QJS.aller('salon');
    $('salonTitre').textContent = T(prive ? (hote ? 'tr.salonCree' : 'tr.salonRejoint') : 'tr.recherche');
    montrer('trCode', prive); montrer('trCodeAide', hote); montrer('trReglages', hote);
    $('trCode').textContent = recherche.salon || '';
    peindreSieges(1);
    $('trCompte').textContent = attente ? T('tr.attenteFin') : '';
    montrer('trLancer', false);
    partie.chercher({ config: choix, repli: { graine: graine, config: cfg, camp: 0 } });
  }
  function peindreSieges(n) {
    $('trJoueurs').textContent = T('tr.joueurs', { n: n });
    var z = $('trSieges'); vider(z);
    for (var i = 0; i < D.CAMPS; i++) z.appendChild(creer('i', i < n ? 'pris' : ''));
  }
  function quitterPartie() {
    arreterDepartAuto();
    if (QJS.jeu.M && QJS.jeu.M.reglagesVus && ctx && ctx.salon) recherche.derniers = QJS.jeu.M.reglagesVus.slice();
    try { partie.quitter(); } catch (e) { /* déjà arrêtée */ }
    QJS.jeu.quitter();
    montrer('reseau', false); $('reseau').classList.add('cache');
    QJS.musique('titre');
  }

  // ------------------------------------------------------------------------------------------------
  // Événements du moteur temps réel
  // ------------------------------------------------------------------------------------------------
  function surEvenement(e) {
    if (e.type === 'recherche') {
      var n = e.n || 1;
      recherche.n = n;
      peindreSieges(n);
      $('trCompte').textContent = !recherche.salon ? T('tr.compte', { n: Math.ceil((e.reste || 0) / 1000) }) : recherche.attente && n < 2 ? T('tr.attenteFin') : T('tr.attenteSalon');
      montrer('trLancer', n >= 2);
      $('trLancer').textContent = T('tr.lancer', { n: n });
      suivreDepartAuto();
    } else if (e.type === 'connexion') { arreterDepartAuto(); $('trCompte').textContent = T('tr.connexion'); montrer('trLancer', false); }
    else if (e.type === 'debut') {
      var enLigne = e.mode !== 'local';
      arreterDepartAuto();
      QJS.jeu.entrer({ genre: ctx.genre, mission: ctx.mission, enLigne: enLigne, reglages: ctx.reglages || null, rang: ctx.rang || 1 });
      if (ctx.genre === 'ligne' && !enLigne) QJS.toast(T('tr.personne'), 'or', 5000);
      if (ctx.genre === 'ligne' && enLigne) P.stats.enLigne++;
    } else if (e.type === 'salon') {
      if (e.raison === 'pris' && recherche.creer) { if (recherche.retour) lancerRecherche(false, recherche.salon, true); else lancerRecherche(true, null); }
      else if (e.raison === 'inconnu' && recherche.retour) lancerRecherche(true, recherche.salon, true);      // on se retrouve : le premier revenu rouvre le salon
      else { QJS.aller('code'); codeRefuse = recherche.salon; saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = T('tr.codeInconnu'); montrer('trAttendre', true); }
    } else if (e.type === 'reseau') {
      var b = $('reseau');
      if (e.ok) { b.classList.add('cache'); montrer(b, false); }
      else { $('reseauTexte').textContent = T(e.qui === 'moi' ? (e.fin ? 'reseau.fin' : 'reseau.moi') : 'reseau.autre'); b.classList.remove('cache'); montrer(b, true); }
    } else if (e.type === 'info') {
      if (e.code === 'coupe') { QJS.toast(T('reseau.coupe'), 'or', 5000); if (QJS.jeu.M) QJS.jeu.M.info.enLigne = false; }
      else if (e.code === 'reconnecte') { QJS.toast(T('reseau.retour'), 'vert'); $('reseau').classList.add('cache'); montrer('reseau', false); if (QJS.jeu.M) QJS.jeu.M.info.enLigne = true; }
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Parcours et leçon
  // ------------------------------------------------------------------------------------------------
  function genreMission(Mi) { return Mi.m === 1 ? (Mi.r === 1 ? 'chasseur' : 'cache') : Mi.r === 1 ? 'farfadet' : Mi.r === 0 ? 'apprenti' : 'surprise'; }
  function etoilesTexte(el, bits) {
    vider(el);
    for (var i = 0; i < 3; i++) { var s = creer(bits & (1 << i) ? 'span' : 'i', '', '★'); el.appendChild(s); }
  }
  function peindreParcours() {
    $('parEtoiles').textContent = T('parcours.etoiles', { n: QJS.etoilesTotal(), max: QJS.etoilesMax() });
    $('parXp').textContent = T('parcours.xp', { n: P.xp });
    var gr = $('parGrille'); vider(gr);
    for (var n = 1; n < MISSIONS.length; n++) (function (n) {
      var Mi = MISSIONS[n], ferme = n > P.mission, genre = genreMission(Mi);
      var b = creer('button', 'mission' + (ferme ? ' fermee' : '') + (n === P.mission ? ' prochaine' : '') + (Mi.m === 1 ? ' cachecache' : Mi.r === 1 ? ' farfadet' : ''));
      b.appendChild(creer('span', 'num', String(n)));
      b.appendChild(creer('span', 'quoi', ferme ? T('parcours.fermee') : T('genre.' + genre)));
      var et = creer('span', 'et'); etoilesTexte(et, P.et[n] || 0); b.appendChild(et);
      b.setAttribute('aria-label', T('parcours.mission', { n: n }) + (ferme ? ' — ' + T('parcours.fermee') : ''));
      if (ferme) b.disabled = true;
      b.addEventListener('click', function () { QJS.demarrerSon(); QJS.jouerSon('clic'); ouvrirLecon(n); });
      gr.appendChild(b);
    })(n);
  }
  function arreterLecon() { if (leconAnim) { try { leconAnim.arreter(); } catch (e) { /* rien */ } leconAnim = null; } }
  function ouvrirLecon(n) {
    leconN = n;
    var Mi = MISSIONS[n], genre = genreMission(Mi);
    $('leconTitre').textContent = T('parcours.mission', { n: n });
    var ro = $('leconRole'); vider(ro);
    ro.appendChild(creer('span', '', T('genre.' + genre) + (Mi.s ? ' · ' + T('role.nom.' + ['', 'devin', 'gardien', 'metamorphe'][Mi.s]) : '')));
    ro.appendChild(creer('small', '', ' — ' + T('carte.' + Mi.c) + ' · ' + T('lecon.effectif', { n: Mi.n, f: Mi.f })));
    $('leconTexte').textContent = T(Mi.tut ? 'lecon.' + Mi.tut : 'lecon.sans.' + genre);
    var ul = $('leconDefis'); vider(ul);
    for (var i = 1; i <= 3; i++) ul.appendChild(creer('li', (P.et[n] || 0) & (1 << (i - 1)) ? 'fait' : '', T('defi.' + genre + '.' + i)));
    QJS.aller('lecon');
    arreterLecon();
    var cv = $('leconScene');
    try { if (QJS.lecons && QJS.lecons.jouer) leconAnim = QJS.lecons.jouer(cv, Mi.tut || 'sans.' + genre, { mission: Mi, genre: genre }); } catch (e) { leconAnim = null; }
    if (!leconAnim) {
      // Sans leçon animée : le plan de l'académie où se joue la mission.
      try { var g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); QJS.carte.plan(g, cv.width, cv.height, O.carte(Mi.c), { t: 0 }); } catch (e2) { /* rien */ }
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Réglages (partie libre, salon privé)
  // ------------------------------------------------------------------------------------------------
  var PAS = { vitesse: 25, visionA: 25, visionF: 25, debat: 15, vote: 5 };
  function texteReglage(id, v) {
    switch (id) {
      case 'carte': return T('carte.' + v);
      case 'mode': return T('regl.mode.' + v);
      case 'farfadets': return v ? String(v) : T('regl.auto');
      case 'niveau': return T('regl.niveau.' + v);
      case 'vitesse': case 'visionA': case 'visionF': return v + ' %';
      case 'recharge': return v ? T('regl.secondes', { n: v }) : T('regl.auto');
      case 'debat': case 'vote': return T('regl.secondes', { n: v });
      case 'barre': return T('regl.barre.' + v);
      default: return String(v);
    }
  }
  function peindreLibre() {
    var Rg = reglagesLibres(), gr = $('libGrille');
    // Le choix des farfadets suit la règle de la simulation : jamais assez pour gagner au premier sort
    // (4 ou 5 personnages : 1 ; 6 ou 7 : 2 au plus ; 8 : 3 au plus). Le réglage affiché est donc celui qui sera joué.
    var plafondF = Math.max(1, (Rg[R.PERSOS] - 2) >> 1);
    if (Rg[R.FARFADETS] > plafondF) Rg[R.FARFADETS] = plafondF;
    P.lib = Rg;
    vider(gr);
    var salon = libMode === 'salon';
    $('libTitre').textContent = T(salon ? 'tr.reglages' : 'libre.titre');
    $('libGoTexte').textContent = T(salon ? 'libre.ok' : 'libre.go');
    var ligne = function (nom, valeur, moins, plus) {
      var d = creer('div', 'regl');
      d.appendChild(creer('span', 'nom', nom));
      var bm = creer('button', '', '−'); bm.setAttribute('aria-label', nom + ' −'); bm.addEventListener('click', function () { QJS.jouerSon('clic'); moins(); peindreLibre(); });
      var bp = creer('button', '', '+'); bp.setAttribute('aria-label', nom + ' +'); bp.addEventListener('click', function () { QJS.jouerSon('clic'); plus(); peindreLibre(); });
      d.appendChild(bm); d.appendChild(creer('span', 'val', valeur)); d.appendChild(bp);
      gr.appendChild(d);
    };
    var bascule = function (nom, oui, f) {
      var d = creer('div', 'regl');
      d.appendChild(creer('span', 'nom', nom));
      var b = creer('button', 'bascule' + (oui ? ' oui' : ''), T(oui ? 'regl.oui' : 'regl.non'));
      b.setAttribute('aria-label', nom);
      b.addEventListener('click', function () { QJS.jouerSon('clic'); f(); peindreLibre(); });
      d.appendChild(b); gr.appendChild(d);
    };
    if (!salon) ligne(T('regl.role'), T('regl.role.' + (libRole + 1)), function () { libRole = libRole <= -1 ? 1 : libRole - 1; }, function () { libRole = libRole >= 1 ? -1 : libRole + 1; });
    D.REG.forEach(function (reg, i) {
      var id = reg[0], min = reg[1], max = id === 'farfadets' ? plafondF : reg[2], v = Rg[i], pas = PAS[id] || 1;
      if (id === 'sabotages') {
        [1, 2, 3, 4].forEach(function (k) { bascule(T('sab.' + k + '.nom'), !!(v & (1 << (k - 1))), function () { Rg[i] = v ^ (1 << (k - 1)); }); });
        return;
      }
      if (max - min === 1 && id !== 'mode' && id !== 'farfadets') { bascule(T('regl.' + id), v === 1, function () { Rg[i] = v ? 0 : 1; }); return; }
      var change = function (sens) {
        var nv = v + sens * pas;
        if (id === 'recharge') nv = sens > 0 ? (v === 0 ? 10 : v + 5) : (v <= 10 ? 0 : v - 5);
        Rg[i] = nv > max ? min : nv < min ? max : nv;
      };
      ligne(T('regl.' + id), texteReglage(id, v), function () { change(-1); }, function () { change(1); });
    });
  }

  // ------------------------------------------------------------------------------------------------
  // Code de salon
  // ------------------------------------------------------------------------------------------------
  function peindreSaisie() { $('trSaisie').textContent = (saisie + '····').slice(0, 4); }
  function taperCode(c) {
    if (TR.ALPHABET_SALON.indexOf(c) < 0 || saisie.length >= 4) return;
    QJS.demarrerSon(); QJS.jouerSon('clic');
    saisie += c; peindreSaisie(); $('trCodeMessage').textContent = ''; montrer('trAttendre', false);
    if (saisie.length === 4) { var code = saisie; saisie = ''; lancerRecherche(false, code); }
  }
  TR.ALPHABET_SALON.split('').forEach(function (c) {
    var b = creer('button', '', c);
    b.setAttribute('data-touche', c);
    b.addEventListener('click', function () { taperCode(c); });
    $('trPave').appendChild(b);
  });

  // ------------------------------------------------------------------------------------------------
  // Garde-robe
  // ------------------------------------------------------------------------------------------------
  function vignette(dessiner) {
    var c = creer('canvas'), r = Math.min(2, window.devicePixelRatio || 1);
    c.width = c.height = Math.round(72 * r);
    try { var g = c.getContext('2d'); g.scale(r, r); dessiner(g); } catch (e) { /* dessin absent */ }
    return c;
  }
  function peindreGarde() {
    var dz = QJS.dessin || {}, coApercu = P.co < 8 ? P.co : 4;
    var suivant = QJS.prochainSeuil(), prec = 0;
    ['ch', 'fa'].forEach(function (gq) { QJS.SEUILS[gq].forEach(function (s) { if (s <= P.xp && s > prec) prec = s; }); });
    $('gardeXp').style.width = (suivant ? Math.min(100, ((P.xp - prec) * 100) / Math.max(1, suivant - prec)) : 100) + '%';
    $('gardeXpTexte').textContent = suivant ? T('garde.xp', { n: P.xp, m: suivant }) : T('garde.xpTout', { n: P.xp });
    var zc = $('gardeCouleurs'); vider(zc);
    for (var c = 0; c <= 8; c++) (function (c) {
      var b = creer('button', 'objet' + (P.co === c ? ' choisi' : ''));
      b.setAttribute('aria-label', c < 8 ? QJS.nomCouleur(c) : T('garde.hasard'));
      if (c < 8) b.appendChild(vignette(function (g) { dz.embleme(g, 36, 36, 26, c, {}); }));
      else { b.textContent = '?'; b.style.fontSize = '30px'; b.style.fontWeight = '900'; b.style.color = '#1b1230'; }
      b.addEventListener('click', function () { QJS.jouerSon('clic'); P.co = c; QJS.sauver(); peindreGarde(); });
      zc.appendChild(b);
    })(c);
    var grille = function (zone, genre, n, debut) {
      vider(zone);
      for (var i = debut; i < n; i++) (function (i) {
        var ouvert = QJS.objetOuvert(genre, i), choisi = P[genre] === i;
        var b = creer('button', 'objet' + (choisi ? ' choisi' : '') + (ouvert ? '' : ' ferme'));
        b.setAttribute('aria-label', T(genre === 'ch' ? 'chapeau.' + i : 'familier.' + i));
        b.appendChild(vignette(function (g) {
          if (genre === 'ch') dz.perso(g, 36, 92, 100, { couleur: coApercu, chapeau: i, familier: 0, dir: 1, pas: 0, t: 0 });
          else if (i > 0) dz.perso(g, 20, 66, 62, { couleur: coApercu, chapeau: P.ch, familier: i, dir: 1, pas: 0, t: 0 });
        }));
        if (genre === 'fa' && i === 0) { b.appendChild(creer('span', 'xp', T('garde.aucun'))); }
        if (!ouvert) b.appendChild(creer('span', 'xp', T('garde.seuil', { n: QJS.SEUILS[genre][i] })));
        b.addEventListener('click', function () {
          if (!ouvert) { QJS.jouerSon('faux'); return; }
          QJS.jouerSon('clic'); P[genre] = i; QJS.sauver(); peindreGarde();
        });
        zone.appendChild(b);
      })(i);
    };
    grille($('gardeChapeaux'), 'ch', D.NB_CHAPEAUX, 0);
    grille($('gardeFamiliers'), 'fa', D.NB_FAMILIERS + 1, 0);
  }
  function animerGarde() {
    cancelAnimationFrame(gardeAnim);
    var cv = $('gardeApercu'), g = cv.getContext('2d'), t0 = performance.now();
    var image = function () {
      if (QJS.ecran !== 'garde') return;
      gardeAnim = requestAnimationFrame(image);
      var t = (performance.now() - t0) / 1000;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
      try { QJS.dessin.perso(g, cv.width / 2, cv.height * 0.9, cv.height * 0.72, { couleur: P.co < 8 ? P.co : Math.floor(t / 1.2) % 8, chapeau: P.ch, familier: P.fa, dir: 1, pas: 0, t: t, ombre: true }); } catch (e) { /* dessin absent */ }
    };
    image();
  }

  // ------------------------------------------------------------------------------------------------
  // Options et pause
  // ------------------------------------------------------------------------------------------------
  function peindreOptions() {
    var poser = function (id, cle, oui) { var b = $(id), s = b.querySelector('.txt'); if (!s) { s = creer('span', 'txt'); b.appendChild(s); } s.textContent = T(cle) + QJS.deuxPoints() + T(oui ? 'regl.oui' : 'regl.non'); };
    poser('optSon', 'options.son', P.op.son); poser('optMusique', 'options.musique', P.op.musique); poser('optVibre', 'options.vibre', P.op.vibre);
    poser('pauseSon', 'options.son', P.op.son); poser('pauseMusique', 'options.musique', P.op.musique);
    $('optSon').setAttribute('data-icone', P.op.son ? 'son' : 'muet'); $('pauseSon').setAttribute('data-icone', P.op.son ? 'son' : 'muet');
    QJS.poserIcones($('options')); QJS.poserIcones($('pause'));
    QJS.reglerSon();
  }
  var retourOptions = 'titre';
  function ouvrirPause() {
    var M = QJS.jeu.M;
    if (!M || QJS.ecran !== 'jeu') return;
    QJS.jeu.fermerPanneau();
    var enLigne = !!M.info.enLigne;
    if (!enLigne) { try { partie.pause(true); } catch (e) { /* rien */ } }
    $('pauseNote').textContent = enLigne ? T('pause.enLigne') : '';
    peindreOptions();
    QJS.aller('pause');
  }
  function fermerPause() {
    try { partie.pause(false); } catch (e) { /* rien */ }
    QJS.aller('jeu');
  }

  // ------------------------------------------------------------------------------------------------
  // Bilan de fin de partie : tout est révélé
  // ------------------------------------------------------------------------------------------------
  function duree(t) { var s = Math.floor(t / 10); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function bilan(v, info) {
    if (!v || !v.fin) return;
    var f = v.fin, moi = v.moi, n = info.genre === 'mission' ? info.mission : 0, gagne = !!f.gagne, k;
    var coDe = {}; v.liste.forEach(function (x) { coDe[x.c] = x.co; });
    var qui = function (c) { return QJS.etiquette(coDe[c] || 0); };
    var ti = $('bilanTitre');
    ti.textContent = T(gagne ? 'bilan.victoire' : 'bilan.defaite'); ti.className = gagne ? 'gagne' : 'perdu';
    $('bilanCamp').textContent = T('fin.camp.' + f.c) + ' ' + T('fin.r' + f.r);

    // Étoiles de la mission, expérience, cadeaux
    var bits = 0, nouvelles = 0, xp0 = P.xp;
    if (n) {
      for (k = 0; k < 3; k++) if (f.etoiles[k]) bits |= 1 << k;
      nouvelles = QJS.bits(bits & ~(P.et[n] || 0));
      P.et[n] = (P.et[n] || 0) | bits;
      if (gagne && n === P.mission) P.mission = Math.min(n + 1, QJS.MISSIONS + 1);
      etoilesTexte($('bilanEtoiles'), bits);
      if (bits) setTimeout(function () { QJS.jouerSon('etoile'); }, 900);
    }
    montrer('bilanEtoiles', !!n);
    var gain = Math.max(10, f.sc[moi] | 0) + nouvelles * 15;
    P.xp += gain;
    P.stats.parties++; if (gagne) P.stats.gagnees++;
    var cadeaux = QJS.debloques(xp0, P.xp);
    QJS.sauver();
    var suivant = QJS.prochainSeuil(), prec = 0;
    ['ch', 'fa'].forEach(function (gq) { QJS.SEUILS[gq].forEach(function (s) { if (s <= P.xp && s > prec) prec = s; }); });
    $('bilanXp').style.width = '0%';
    setTimeout(function () { $('bilanXp').style.width = (suivant ? Math.min(100, ((P.xp - prec) * 100) / Math.max(1, suivant - prec)) : 100) + '%'; }, 60);
    $('bilanXpTexte').textContent = suivant ? T('garde.xp', { n: P.xp, m: suivant }) : T('garde.xpTout', { n: P.xp });
    var moiFar = v.je && v.je.r === ROLE.FARFADET;
    $('bilanGain').textContent = T('bilan.gain', { n: gain }) + ' · ' + (moiFar ? T(v.mode === 1 ? 'bilan.detailC' : 'bilan.detailF', { s: f.moi.ki }) : v.mode === 1 ? T('bilan.detailT', { t: f.moi.taches, m: f.moi.total }) : T('bilan.detail', { t: f.moi.taches, m: f.moi.total, v: f.moi.vf }));
    var zc = $('bilanCadeaux'); vider(zc);
    cadeaux.forEach(function (c) {
      var d = creer('span', 'pilule'); d.style.color = '#fff';
      d.appendChild(document.createTextNode('🎁 ' + T(c[0] === 'ch' ? 'bilan.chapeau' : 'bilan.familier') + ' ' + T((c[0] === 'ch' ? 'chapeau.' : 'familier.') + c[1])));
      zc.appendChild(d);
    });
    if (cadeaux.length) setTimeout(function () { QJS.jouerSon('debloque'); }, 900);

    // Qui était qui
    var auteur = {};
    f.hi.forEach(function (h) { if (h[1] === 1) auteur[h[3]] = h[2]; });
    var zl = $('bilanListe'); vider(zl);
    v.liste.forEach(function (x) {
      var fi = creer('div', 'fiche' + (x.role === ROLE.FARFADET ? ' farfadet' : '') + (x.moi ? ' moi' : ''));
      fi.appendChild(QJS.pastille(x.co, 34, { gris: x.sort !== V.VIVANT }));
      var t = creer('div', 'txt'), nomRole = x.role === ROLE.FARFADET ? (v.mode === 1 ? 'role.chasseur' : x.sp === ROLE.METAMORPHE ? 'role.nom.metamorphe' : 'role.farfadet') : x.sp === ROLE.DEVIN ? 'role.nom.devin' : x.sp === ROLE.GARDIEN ? 'role.nom.gardien' : 'role.apprenti';
      t.appendChild(creer('b', '', QJS.nomCouleur(x.co) + (x.moi ? ' ' + T('reu.toi') : '') + ' · ' + T(nomRole)));
      var sort = creer('span');
      if (x.sort === V.VIVANT) sort.textContent = T('bilan.sauf');
      else if (x.sort === V.RENVOYE) sort.textContent = T('bilan.renvoye');
      else if (auteur[x.c] !== undefined) sort.appendChild(QJS.composer(T(v.mode === 1 ? 'bilan.attrapePar' : 'bilan.grenouillePar'), { a: qui(auteur[x.c]) }));
      else sort.textContent = T('bilan.grenouille');
      t.appendChild(sort);
      if (info.genre === 'ligne') t.appendChild(creer('small', '', ' · ' + T(x.robot ? 'bilan.robot' : 'bilan.joueur')));
      fi.appendChild(t);
      fi.appendChild(creer('span', 'pts', String(f.sc[x.c] | 0)));
      zl.appendChild(fi);
    });
    // Ce qui s'est passé
    var zh = $('bilanHistoire'); vider(zh);
    f.hi.forEach(function (h) {
      var li = creer('li'), type = h[1];
      li.appendChild(creer('b', '', duree(h[0]) + '  '));
      if (type === 1) li.appendChild(QJS.composer(T(v.mode === 1 ? 'histoire.attrape' : 'histoire.sort'), { a: qui(h[2]), b: qui(h[3]) }));
      else if (type === 2) li.appendChild(QJS.composer(T(h[3] >= 0 ? 'histoire.signale' : 'histoire.cloche'), { a: qui(h[2]), b: h[3] >= 0 ? qui(h[3]) : '' }));
      else if (type === 3) li.appendChild(QJS.composer(T('histoire.renvoi'), { a: qui(h[2]), n: h[3] }));
      else li.appendChild(document.createTextNode(T('histoire.personne')));
      zh.appendChild(li);
    });
    if (!f.hi.length) zh.appendChild(creer('li', '', T('histoire.rien')));

    // Boutons
    $('bilanRejouerTexte').textContent = T(info.genre === 'ligne' ? (ctx.salon ? 'bilan.ensemble' : 'bilan.rejouerLigne') : 'bilan.rejouer');
    var suite = n && gagne && n < QJS.MISSIONS;
    montrer('bilanSuite', !!n);
    $('bilanSuiteTexte').textContent = T(suite ? 'bilan.suivante' : 'bilan.missions');
    bilan.suite = suite ? n + 1 : 0;

    QJS.jeu.fermerPanneau(true);
    QJS.aller('bilan');
    $('bilan').scrollTop = 0;
    QJS.jouerSon(gagne ? 'victoire' : 'defaite');
    QJS.musique('fin');
    // Suivi du site : fin de partie, puis « jeu terminé » quand les 24 missions ont été gagnées.
    var niveau = n || Math.min(P.mission, QJS.MISSIONS);
    if (window.FMG) window.FMG.reportEnd({ completed: gagne, level: niveau });
    if (n && gagne && QJS.toutFait()) { if (window.FMG) window.FMG.reportComplete({ stars: QJS.etoilesTotal(), maxStars: QJS.etoilesMax() }); }
  }

  // ------------------------------------------------------------------------------------------------
  // Boutons
  // ------------------------------------------------------------------------------------------------
  function nouvelleCarriere() {
    QJS.charger({ qjs: { op: P.op, co: P.co } });
    QJS.carriere = true;
    QJS.sauver();
  }
  clic('bJouer', function () {
    JEL_SAVE.reprise({
      jeu: JEU,
      onContinuer: function (d) { QJS.charger(d); QJS.carriere = true; peindreOptions(); peindreParcours(); QJS.aller('parcours'); },
      onNouvelle: function () { nouvelleCarriere(); ouvrirLecon(1); },
      // Sauvegarde effacée : on reste à l'écran titre, sans rien réécrire avant le prochain « Jouer ».
      onEffacer: function () { QJS.carriere = false; QJS.charger({ qjs: { op: P.op } }); QJS.aller('titre'); },
    });
  });
  clic('bEnLigne', function () { ouvrirCarriere(); QJS.aller('ligne'); });
  clic('bLibre', function () { ouvrirCarriere(); libMode = 'libre'; peindreLibre(); QJS.aller('libre'); });
  clic('bGarde', function () { ouvrirCarriere(); peindreGarde(); QJS.aller('garde'); animerGarde(); });
  clic('bOptions', function () { retourOptions = 'titre'; peindreOptions(); QJS.aller('options'); });
  clic('parRetour', function () { QJS.sauver(); QJS.aller('titre'); });
  clic('leconRetour', function () { if (P.mission > 1 || QJS.etoilesTotal() > 0) { peindreParcours(); QJS.aller('parcours'); } else QJS.aller('titre'); });
  clic('leconGo', function () { lancerMission(leconN); });
  clic('libRetour', function () { QJS.sauver(); QJS.aller(libMode === 'salon' ? 'salon' : 'titre'); });
  clic('libDefaut', function () { P.lib = O.reglagesDefaut(); libRole = -1; peindreLibre(); });
  clic('libGo', function () {
    QJS.sauver();
    if (libMode === 'salon') { ctx.reglages = reglagesLibres(); QJS.aller('salon'); } else lancerLibre();
  });
  clic('trRetour', function () { QJS.aller('titre'); });
  document.querySelectorAll('[data-tr="rapide"]').forEach(function (b) { b.addEventListener('click', function () { QJS.demarrerSon(); lancerRecherche(false, null); }); });
  document.querySelectorAll('[data-tr="creer"]').forEach(function (b) { b.addEventListener('click', function () { QJS.demarrerSon(); lancerRecherche(true, null); }); });
  document.querySelectorAll('[data-tr="rejoindre"]').forEach(function (b) { b.addEventListener('click', function () { QJS.demarrerSon(); saisie = ''; peindreSaisie(); $('trCodeMessage').textContent = ''; montrer('trAttendre', false); QJS.aller('code'); }); });
  document.querySelectorAll('[data-tr="robot"]').forEach(function (b) { b.addEventListener('click', function () { QJS.demarrerSon(); partie.jouerRobot(); }); });
  clic('trLancer', function () { partie.lancer(); });
  clic('trAnnuler', function () { arreterDepartAuto(); try { partie.quitter(); } catch (e) { /* rien */ } QJS.aller('ligne'); });
  // Code refusé : la partie de mes amis est peut-être en cours. J'ouvre le salon à leur place et je les y attends.
  clic('trAttendre', function () { var c = codeRefuse; codeRefuse = null; montrer('trAttendre', false); if (c) lancerRecherche(true, c, true, true); });
  clic('trReglages', function () { libMode = 'salon'; peindreLibre(); QJS.aller('libre'); });
  clic('trEffacer', function () { saisie = saisie.slice(0, -1); peindreSaisie(); });
  clic('trCodeRetour', function () { QJS.aller('ligne'); });
  clic('gardeRetour', function () { QJS.sauver(); QJS.aller('titre'); });
  clic('optRetour', function () { QJS.sauver(); QJS.aller(retourOptions); });
  clic('optSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('optMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('optVibre', function () { P.op.vibre = !P.op.vibre; peindreOptions(); QJS.vibrer(80); });
  clic('pauseSon', function () { P.op.son = !P.op.son; peindreOptions(); });
  clic('pauseMusique', function () { P.op.musique = !P.op.musique; peindreOptions(); });
  clic('b-reprendre', fermerPause);
  clic('b-aide', function () { fermerPause(); QJS.jeu.annonceRole(true); });
  clic('b-accueil', function () {
    var genre = ctx.genre;
    quitterPartie(); QJS.sauver();
    if (genre === 'mission') { peindreParcours(); QJS.aller('parcours'); } else QJS.aller('titre');
  });
  clic('bilanRetour', function () { quitterPartie(); QJS.aller('titre'); });
  clic('bilanSuite', function () {
    quitterPartie();
    if (bilan.suite) ouvrirLecon(bilan.suite); else { peindreParcours(); QJS.aller('parcours'); }
  });
  clic('bilanRejouer', function () {
    var c = ctx;
    quitterPartie();
    if (c.genre === 'mission') lancerMission(c.mission);
    else if (c.genre === 'libre') lancerLibre();
    else if (c.salon) lancerRecherche(false, c.salon, true);
    else lancerRecherche(false, null);
  });

  // Clavier dans les menus : Entrée ou Espace lancent la mission de la leçon ; Échap referme la pause.
  QJS.surTouche = function (e) {
    if (QJS.ecran === 'lecon' && (e.code === 'Enter' || e.code === 'Space')) { QJS.demarrerSon(); lancerMission(leconN); return true; }
    if (QJS.ecran === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) { fermerPause(); return true; }
    return false;
  };
  QJS.surEcran = function (nom) {
    if (nom !== 'lecon') arreterLecon();
    if (nom === 'titre' || nom === 'parcours' || nom === 'ligne') QJS.musique('titre');
  };

  // La page se cache : pause (partie sur l'appareil), sauvegarde de la progression.
  document.addEventListener('visibilitychange', function () { if (document.hidden && QJS.ecran === 'jeu' && QJS.jeu.M && !QJS.jeu.M.info.enLigne && !window.JEL_APERCU) ouvrirPause(); });
  JEL_SAVE.surFermeture(function () { if (QJS.carriere) QJS.sauver(); });

  QJS.menus = {
    pause: ouvrirPause, bilan: bilan, peindreOptions: peindreOptions, lancerMission: lancerMission,
    initialiser: function () {
      partie = QJS.partie = window.JEL_TR.creer({ sim: SIM, surEvenement: surEvenement });
      if (JEL_SAVE.existe(JEU)) QJS.charger(JEL_SAVE.load(JEU));
      JEL_SAVE.boutonEffacer({ jeu: JEU, conteneur: $('optEffacer'), apres: function () { QJS.carriere = false; QJS.charger({ qjs: { op: P.op } }); QJS.aller('titre'); } });
      QJS.poserIcones(document);
      peindreOptions();
      return partie;
    },
  };
})();
