/*
 * Casse en Douce : le jeu (menus, repaire, salon en ligne, mission, interface, sauvegarde).
 * Fichiers de jeu/ recopiés à la suite dans le bloc ced-jeu par sources/casse-en-douce/assembler.mjs.
 *
 * La simulation (bloc jel-sim) décide de tout ; ici on lit son état, on dessine, et on envoie des ordres
 * par le moteur temps réel du site (JEL_TR) : seul sur l'appareil, ou en ligne à 2, 3 ou 4.
 */
(function () {
  'use strict';
  var JEU = 'casse-en-douce';
  var I = window.JEL_I18N, SIM = window.JEL_SIM, TR = window.JEL_TR, SAVE = window.JEL_SAVE, SON = window.CED_SON;
  var D = SIM.donnees, O = SIM.outils, HE = D.HE, R = D.R, AC = D.AC, EV = D.EV;
  function T(cle, v) { return I.t(cle, v); }
  function $(id) { return document.getElementById(id); }
  function montrer(id, oui) { var el = typeof id === 'string' ? $(id) : id; if (el) el.classList.toggle('hidden', !oui); }
  function nb(x) { return I.nombre(Math.round(x)); }
  function pieces(x) { return T('commun.pieces', { n: nb(x) }); }
  var LIEUX = SIM.cartes.slice();                 // lieux jouables, dans l'ordre du repaire
  var TOUS = D.LIEUX;                             // tous les identifiants (indice = etat.lieu)
  var ECRANS = ['titre', 'repaire', 'ligne', 'salon', 'code', 'brief', 'pause', 'options', 'bilan', 'chargement'];
  var ecran = '';

  // --- progression (gardée par JEL_SAVE : niveau = rang, score = argent) ------------------------
  var P = {
    rang: 1, argent: 0, et: {}, fait: {},
    stats: { missions: 0, reussies: 0, butin: 0, objets: 0, attrape: 0, alarmes: 0, record: 0, parfaits: 0 },
    op: { son: true, musique: true, qualite: 1, sens: 5, inverse: false, carte: true },
    vus: {}, lieu: LIEUX[0], contrat: 1, tenue: Math.floor(Math.random() * 8),
  };
  function chargerProgression(d) {
    d = d || {};
    var c = d.ced || {};
    P.rang = Math.max(1, Math.min(10, (c.rang || d.niveau || 1) | 0));
    P.argent = Math.max(0, (c.argent !== undefined ? c.argent : d.score || 0) | 0);
    P.et = c.et || {}; P.fait = c.fait || {};
    Object.keys(P.stats).forEach(function (k) { if (c.stats && c.stats[k] !== undefined) P.stats[k] = c.stats[k] | 0; });
    Object.keys(P.op).forEach(function (k) { if (c.op && c.op[k] !== undefined) P.op[k] = c.op[k]; });
    P.vus = c.vus || {};
    if (c.lieu && LIEUX.indexOf(c.lieu) >= 0) P.lieu = c.lieu;
    if (c.contrat >= 1 && c.contrat <= 3) P.contrat = c.contrat | 0;
    if (c.tenue !== undefined) P.tenue = c.tenue | 0;
    if (!lieuOuvert(P.lieu)) P.lieu = LIEUX[0];
    if (!contratOuvert(P.lieu, P.contrat)) P.contrat = 1;
  }
  var carriere = false;     // vrai une fois « Jouer » touché : on peut alors écrire la sauvegarde
  function sauver() {
    if (!carriere) return;
    try { window.JEL_SAVE.save(JEU, { niveau: P.rang, score: P.argent, options: { son: P.op.son }, ced: { rang: P.rang, argent: P.argent, et: P.et, fait: P.fait, stats: P.stats, op: P.op, vus: P.vus, lieu: P.lieu, contrat: P.contrat, tenue: P.tenue } }); } catch (e) { /* sans stockage : la partie continue */ }
  }
  function bits(x) { x = x | 0; return (x & 1) + ((x >> 1) & 1) + ((x >> 2) & 1); }
  function etoilesDe(lieu, contrat) { return (P.et[lieu] || [0, 0, 0])[contrat - 1] | 0; }
  function etoilesTotal() { var s = 0; LIEUX.forEach(function (l) { for (var c = 1; c <= 3; c++) s += bits(etoilesDe(l, c)); }); return s; }
  function etoilesMax() { return LIEUX.length * 9; }
  function lieuOuvert(lieu) { return P.rang >= D.INFOS_LIEUX[lieu].rang; }
  function contratFait(lieu, contrat) { return !!((P.fait[lieu] | 0) & (1 << (contrat - 1))); }
  function contratOuvert(lieu, contrat) { return contrat === 1 || contratFait(lieu, contrat - 1); }
  function toutFait() { return LIEUX.every(function (l) { return contratFait(l, 1) && contratFait(l, 2) && contratFait(l, 3); }); }
  function prixRang(r) { return D.RANGS[r][0]; }
  function nomJoueur(camp, moi) { return camp === moi ? T('commun.toi') : T('commun.joueur', { n: camp + 1 }); }

  // --- écrans ---------------------------------------------------------------------------------
  function aller(nom) {
    ecran = nom;
    ECRANS.forEach(function (e) { montrer(e, e === nom); });
    var enMission = nom === 'mission';
    montrer('hud', enMission || (mission && (nom === 'pause' || nom === 'options')));
    montrer('tactile', enMission);
    if (nom !== 'mission' && document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { /* rien */ } }
    if (nom === 'titre' || nom === 'repaire' || nom === 'ligne' || nom === 'salon' || nom === 'code' || nom === 'bilan') SON.silence();
  }
  function texteSon() { $('bSon').textContent = P.op.son ? T('titre.sonOui') : T('titre.sonNon'); }

  // --- repaire ----------------------------------------------------------------------------------
  var onglet = 'Casses';
  function etoilesTexte(b) { return (b & 1 ? '★' : '☆') + (b & 2 ? '★' : '☆') + (b & 4 ? '★' : '☆'); }
  function peindreRepaire() {
    $('repRang').textContent = T('repaire.rang', { n: P.rang, nom: T('rang.' + P.rang) });
    $('repArgent').textContent = pieces(P.argent) + ' · ' + T('repaire.etoiles', { n: etoilesTotal(), max: etoilesMax() });
    ['Casses', 'Rangs', 'Carnet'].forEach(function (o) { $('ong' + o).classList.toggle('actif', o === onglet); montrer('page' + o, o === onglet); });
    // lieux
    var boite = $('repLieux');
    boite.textContent = '';
    LIEUX.forEach(function (lieu) {
      var info = D.INFOS_LIEUX[lieu], ouvert = lieuOuvert(lieu), b = document.createElement('button');
      b.className = 'lieu' + (lieu === P.lieu ? ' choisi' : '') + (ouvert ? '' : ' ferme');
      var nom = document.createElement('span'); nom.className = 'nom'; nom.textContent = T('lieu.' + lieu);
      var inf = document.createElement('span'); inf.className = 'info'; inf.textContent = ouvert ? T('lieu.' + lieu + '.court') : T('repaire.rangDemande', { n: info.rang, nom: T('rang.' + info.rang) });
      var et = document.createElement('span'); et.className = 'etoiles';
      et.textContent = ouvert ? etoilesTexte(etoilesDe(lieu, 1)) + ' ' + etoilesTexte(etoilesDe(lieu, 2)) + ' ' + etoilesTexte(etoilesDe(lieu, 3)) : '🔒';
      b.appendChild(nom); b.appendChild(inf); b.appendChild(et);
      b.addEventListener('click', function () { SON.jouer('clic'); if (ouvert) { P.lieu = lieu; if (!contratOuvert(lieu, P.contrat)) P.contrat = 1; } else message(T('repaire.rangDemande', { n: info.rang, nom: T('rang.' + info.rang) })); peindreRepaire(); });
      boite.appendChild(b);
    });
    // détail du lieu choisi
    $('repNom').textContent = T('lieu.' + P.lieu);
    $('repTexte').textContent = T('lieu.' + P.lieu + '.texte');
    var ct = $('repContrats');
    ct.textContent = '';
    for (var c = 1; c <= 3; c++) (function (c) {
      var b = document.createElement('button'), ouvert = contratOuvert(P.lieu, c);
      b.className = c === P.contrat ? 'actif' : '';
      b.disabled = !ouvert;
      b.textContent = T('contrat.' + c);
      var s = document.createElement('small'); s.textContent = ouvert ? etoilesTexte(etoilesDe(P.lieu, c)) : '🔒';
      b.appendChild(s);
      b.addEventListener('click', function () { SON.jouer('clic'); P.contrat = c; peindreRepaire(); });
      ct.appendChild(b);
    })(c);
    peindreObjectifs($('repObjectifs'), P.lieu, P.contrat, 1, etoilesDe(P.lieu, P.contrat));
    // rangs
    var rg = $('repRangs');
    rg.textContent = '';
    for (var r = 1; r <= 10; r++) (function (r) {
      var l = document.createElement('div');
      l.className = 'ligne-rang' + (r <= P.rang ? ' acquis' : r === P.rang + 1 ? ' suivant' : '');
      var num = document.createElement('div'); num.className = 'num'; num.textContent = r;
      var tx = document.createElement('div'); tx.className = 'texte';
      var b = document.createElement('b'); b.textContent = T('rang.' + r);
      var sp = document.createElement('span'); sp.textContent = T('rang.' + r + '.texte');
      tx.appendChild(b); tx.appendChild(sp);
      l.appendChild(num); l.appendChild(tx);
      if (r <= P.rang) { var ok = document.createElement('div'); ok.className = 'prix'; ok.textContent = '✔'; l.appendChild(ok); }
      else if (r === P.rang + 1) {
        var bt = document.createElement('button'); bt.className = 'btn petit principal'; bt.textContent = T('repaire.acheter', { prix: nb(prixRang(r)) });
        bt.disabled = P.argent < prixRang(r);
        bt.addEventListener('click', function () {
          if (P.argent < prixRang(r)) return;
          P.argent -= prixRang(r); P.rang = r; SON.jouer('achat'); sauver();
          message(T('repaire.nouveauRang', { nom: T('rang.' + r) }), 'or');
          LIEUX.forEach(function (lieu) { if (D.INFOS_LIEUX[lieu].rang === r) message(T('repaire.nouveauLieu', { nom: T('lieu.' + lieu) }), 'vert'); });
          peindreRepaire();
        });
        l.appendChild(bt);
      } else { var px = document.createElement('div'); px.className = 'prix'; px.textContent = nb(prixRang(r)); l.appendChild(px); }
      rg.appendChild(l);
    })(r);
    // carnet
    var cn = $('repCarnet'), S = P.stats;
    cn.textContent = '';
    [['carnet.missions', nb(S.missions)], ['carnet.reussies', nb(S.reussies)], ['carnet.butin', pieces(S.butin)], ['carnet.objets', nb(S.objets)], ['carnet.record', pieces(S.record)],
      ['carnet.parfaits', nb(S.parfaits)], ['carnet.alarmes', nb(S.alarmes)], ['carnet.attrape', nb(S.attrape)], ['carnet.etoiles', etoilesTotal() + ' / ' + etoilesMax()]].forEach(function (q) {
      var a = document.createElement('span'); a.textContent = T(q[0]);
      var b = document.createElement('span'); b.textContent = q[1];
      cn.appendChild(a); cn.appendChild(b);
    });
  }
  function peindreObjectifs(ul, lieu, contrat, joueurs, acquis) {
    ul.textContent = '';
    var seuil = O.seuilButin(TOUS.indexOf(lieu), contrat, joueurs);
    [T('objectif.butin', { n: nb(seuil) }), T('objectif.discret'), T('objectif.rare', { nom: T('objet.' + D.INFOS_LIEUX[lieu].rare) })].forEach(function (texte, i) {
      var li = document.createElement('li');
      li.textContent = texte;
      if (acquis & (1 << i)) li.className = 'fait';
      ul.appendChild(li);
    });
  }

  // --- messages courts ---------------------------------------------------------------------------
  function message(texte, couleur, duree) {
    var boite = $('messages');
    if (ecran !== 'mission') {
      // hors mission : la boîte des messages vit dans l'interface de mission ; on l'affiche seule un instant
      montrer('hud', true);
      ['alerte', 'objectifs', 'equipe', 'carte', 'sac', 'jauges', 'touches', 'b-pause', 'vignette', 'rougeoie'].forEach(function (id) { $(id).style.visibility = 'hidden'; });
      setTimeout(function () { if (ecran !== 'mission' && !$('messages').children.length) montrer('hud', !!mission && (ecran === 'pause' || ecran === 'options')); }, (duree || 2600) + 400);
    }
    while (boite.children.length >= 4) boite.removeChild(boite.firstChild);
    var d = document.createElement('div');
    d.className = 'message' + (couleur ? ' ' + couleur : '');
    d.textContent = texte;
    boite.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, duree || 2600);
  }
  function hudVisible() { ['alerte', 'objectifs', 'equipe', 'carte', 'sac', 'jauges', 'touches', 'b-pause', 'vignette', 'rougeoie'].forEach(function (id) { $(id).style.visibility = ''; }); }

  // --- options ----------------------------------------------------------------------------------
  var retourOptions = 'titre';
  function peindreOptions() {
    $('optSon').textContent = P.op.son ? T('opt.oui') : T('opt.non');
    $('optMusique').textContent = P.op.musique ? T('opt.oui') : T('opt.non');
    $('optQualite').textContent = T('opt.qualite.' + P.op.qualite);
    $('optSens').textContent = String(P.op.sens);
    $('optInverse').textContent = P.op.inverse ? T('opt.oui') : T('opt.non');
    $('optCarte').textContent = P.op.carte ? T('opt.oui') : T('opt.non');
    SON.regler({ son: P.op.son, musique: P.op.musique });
    texteSon();
    appliquerQualite();
  }
