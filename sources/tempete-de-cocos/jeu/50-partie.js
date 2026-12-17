/*
 * 50-partie : la partie à l'écran. Horloge d'affichage lissée, gestes du joueur (toucher, clavier), coup
 * prédit tout de suite puis confirmé par la simulation, évènements (coups, ratés, fièvre, canon, manches),
 * interface (scores, chrono, série, canon, Grande Pieuvre), étiquettes des marins, entracte.
 */
(function () {
  'use strict';
  var TC = window.TC, O = TC.O, S = TC.scene, T = TC.T, $ = TC.$, montrer = TC.montrer, creer = TC.creer, vider = TC.vider, P = TC.P;
  var EV = O.EV, OI = O.O, TICK = O.TICK, FEN = O.FENETRE;
  var M = null;                 // la partie dessinée
  var tScene = 0, tFrame = 0;
  function partie() { return TC.partie; }

  // ------------------------------------------------------------------------------------------------
  // Entrée dans une partie (évènement « debut » du moteur)
  // ------------------------------------------------------------------------------------------------
  function entrer(info) {
    var pa = partie(), e = pa.etat;
    if (!e) return;
    // Même partie qui continue (coupure du réseau : elle se poursuit sur l'appareil) : rien à rebâtir.
    if (M && M.etat0 === e && info.suite) { M.info.enLigne = info.enLigne; return; }
    M = {
      info: info, moi: pa.camp, tA: null, ne: e.ne, etat0: e, dg: -1e9, bl: -1e9, predits: {},
      ph: -1, man: -1, txt: {}, compte: -1, fe: false, finVue: false, pv: e.pv, co: e.co, scores: null, etiq: [],
      canonVu: false, serieVue: 0, coachJusqua: 0, fini: false, aideVue: {},
    };
    TC.jeu.M = M;
    TC.objets.vider();
    S.construire(e);
    S.decor(e.de, O.mancheType(e));
    S.camera('jeu', M.moi);
    S.pieuvre.plongee = 0; S.pieuvre.rire = 0;
    preparerHud(e);
    TC.aller('jeu');
    TC.musique('jeu');
    if (info.enLigne) partie().ordre([3, P.st[0], P.st[1], P.st[2]]);
  }

  function quitter() {
    M = null; TC.jeu.M = null;
    TC.objets.vider();
    vider($('etiquettes')); vider($('popups'));
    montrer('entracte', false); montrer('coach', false);
    S.tJeu = undefined;
    TC.menuScene();
  }

  // ------------------------------------------------------------------------------------------------
  // Gestes
  // ------------------------------------------------------------------------------------------------
  // Objet visé par un geste (comme la simulation), sans ceux déjà frappés à l'écran.
  function juger(e, c, zone, tG) {
    var best = null, bd = 0;
    for (var i = 0; i < e.ob.length; i++) {
      var o = e.ob[i];
      if (o[OI.C] !== c || o[OI.Z] !== zone || o[OI.TD] > tG || TC.objets.estTouche(o[OI.ID])) continue;
      var d = Math.abs(tG - o[OI.TA]);
      if (!best || d < bd) { best = o; bd = d; }
    }
    if (!best || bd > FEN[3]) return null;
    return { o: best, q: bd <= FEN[1] ? 1 : bd <= FEN[2] ? 2 : 3 };
  }
  function geste(zone, ts) {
    if (!M || TC.ecran !== 'jeu') return;
    var pa = partie(), e = pa.etat;
    var bouton = $(zone ? 'bBas' : 'bHaut');
    bouton.classList.add('appui'); setTimeout(function () { bouton.classList.remove('appui'); }, 90);
    var po = S.P.postes[M.moi];
    if (!e || e.ph !== 1 || !e.ac[M.moi] || pa.mode === 'fin' || e.ph === 3) { if (po && po.m) po.m.frapper(zone, tScene * 1000); return; }
    var avance = Math.max(0, Math.min(80, (ts || performance.now()) - tFrame));
    var tG = Math.max(0, Math.floor(M.tA + avance));
    if (tG < M.dg + O.ECART_GESTE) return;          // trop rapproché : la simulation l'ignorerait
    M.dg = tG;
    if (po && po.m) po.m.frapper(zone, tScene * 1000 - 100);
    if (tG < M.bl) { TC.jouerSon('vide'); popup(zone, T('q.bloque'), 'rate'); return; }
    var j = juger(e, M.moi, zone, tG);
    if (j) {
      var id = j.o[OI.ID];
      M.predits[id] = j.q;
      TC.objets.frappe(id, 'rien');
      qualite(zone, j.q);
    } else {
      M.bl = tG + O.BLOCAGE;
      TC.jouerSon('vide');
      popup(zone, T('q.vide'), 'rate');
      TC.flashAnneau(zone, 0);
    }
    pa.ordre([1, zone, Math.floor(tG / TICK), tG % TICK]);
    if (M.coach && M.coach.geste) masquerCoach();
  }
  function qualite(zone, q) {
    popup(zone, T('q.' + q), 'p' + q);
    TC.flashAnneau(zone, q);
    TC.jouerSon('coup' + q, { ton: 1 + Math.min(4, (partie().etat.se[M.moi] || 0)) * 0.03 });
    TC.vibrer(q === 1 ? 18 : 10);
    var po = S.P.postes[M.moi];
    if (po) TC.effets.etincelles(TC.anneau(M.moi, zone, _v), q === 1 ? 0xffe35a : q === 2 ? 0x8ef0a8 : 0x9fd8ff, q === 1 ? 24 : 12);
  }
  function canon() {
    if (!M || TC.ecran !== 'jeu') return;
    var e = partie().etat;
    if (!e || !O.canonPret(e, e.eq[M.moi]) || (e.cb[e.eq[M.moi]] & (1 << M.moi))) return;
    partie().ordre([2]);
    $('bCanon').classList.add('appuye');
    TC.jouerSon('clic');
  }
  var _v = new TC.T3.Vector3();

  var zf = $('zoneFrappe');
  zf.addEventListener('pointerdown', function (ev) {
    ev.preventDefault();
    TC.demarrerSon();
    var l = window.innerWidth || 1;
    geste(ev.clientX < l / 2 ? 0 : 1, ev.timeStamp);
  });
  zf.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });
  $('bCanon').addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); TC.demarrerSon(); canon(); });
  $('b-pause').addEventListener('click', function () { TC.demarrerSon(); TC.jouerSon('clic'); if (TC.menus) TC.menus.pause(); });
  var HAUTS = { ArrowUp: 1, ArrowLeft: 1, KeyW: 1, KeyA: 1, KeyQ: 1, KeyI: 1, KeyF: 1 }, BAS = { ArrowDown: 1, ArrowRight: 1, KeyS: 1, KeyD: 1, KeyK: 1, KeyJ: 1, KeyL: 1 };
  window.addEventListener('keydown', function (ev) {
    var c = ev.code;
    if (TC.ecran === 'jeu' && (HAUTS[c] || BAS[c] || c === 'Space')) ev.preventDefault();
    if (ev.repeat) return;
    if (TC.surTouche && TC.surTouche(ev)) { ev.preventDefault(); return; }
    if (TC.ecran !== 'jeu' || !M) return;
    TC.demarrerSon();
    if (HAUTS[c]) geste(0, ev.timeStamp);
    else if (BAS[c]) geste(1, ev.timeStamp);
    else if (c === 'Space' || c === 'KeyC' || c === 'Enter') canon();
    else if (c === 'Escape' || c === 'KeyP') { if (TC.menus) TC.menus.pause(); }
  });

  // ------------------------------------------------------------------------------------------------
  // Bulles, annonces, conseils
  // ------------------------------------------------------------------------------------------------
  function popup(zone, texte, classe, decal) {
    if (!M) return;
    var p = S.versEcran(TC.anneau(M.moi, zone, _v));
    var el = creer('div', 'pop ' + classe, texte);
    el.style.left = Math.max(50, Math.min((window.innerWidth || 360) - 50, p.x + (zone ? 18 : -18))) + 'px';
    el.style.top = (p.y - 46 + (decal || 0)) + 'px';
    $('popups').appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 950);
  }
  var annonceFin = 0;
  function annoncer(texte, sous, ms) {
    var a = $('annonce'); vider(a);
    a.appendChild(document.createTextNode(texte));
    if (sous) a.appendChild(creer('small', '', sous));
    a.classList.toggle('gros', /^[0-9]$/.test(texte));      // compte à rebours : chiffre en grand
    a.style.opacity = 1; montrer(a, true);
    annonceFin = performance.now() + (ms || 1600);
  }
  function coach(texte, ms, geste) {
    var c = $('coach'); c.textContent = texte; montrer(c, true);
    if (M) { M.coach = { geste: geste }; M.coachJusqua = performance.now() + (ms || 5000); }
  }
  function masquerCoach() { montrer('coach', false); if (M) M.coach = null; }

  // ------------------------------------------------------------------------------------------------
  // Interface
  // ------------------------------------------------------------------------------------------------
  function ecrire(id, texte) { if (!M) return; if (M.txt[id] !== texte) { M.txt[id] = texte; $(id).textContent = texte; } }
  function preparerHud(e) {
    vider($('popups')); vider($('etiquettes'));
    montrer('hudPieuvre', e.md === 3);
    montrer('hudScores', e.md !== 3);
    montrer('bCanon', !!(e.fl & O.F_CANON));
    var b = $('bCanon');
    if (!b.querySelector('.anneau')) b.insertBefore(creer('span', 'anneau'), b.firstChild);
    b.classList.remove('pret', 'ouvert', 'appuye');
    vider($('canonQui'));
    montrer('entracte', false); montrer('coach', false); montrer('annonce', false);
    $('reseau').classList.add('cache'); montrer('reseau', false);
    // Étiquettes des autres marins.
    var et = $('etiquettes');
    M.etiq = [];
    for (var c = 0; c < O.CAMPS; c++) {
      if (!e.ac[c] || c === M.moi) { M.etiq[c] = null; continue; }
      var d = creer('div', 'etiq3d');
      d.style.color = TC.css(TC.COULEURS[c]);
      et.appendChild(d); M.etiq[c] = d;
    }
    $('hudSerie').querySelector('.serie').textContent = '';
    montrer($('hudSerie').querySelector('.fievre'), false);
    M.scores = null;
  }
  function majScores(e) {
    var z = $('hudScores'), cle, l = [], c, t;
    if (e.md === 3) return;
    var tot = O.totaux(e), eqMoi = e.eq[M.moi];
    if (e.md === 0 || e.md === 2) {
      var vus = [];
      for (c = 0; c < O.CAMPS; c++) if (e.ac[c] && vus.indexOf(e.eq[c]) < 0) vus.push(e.eq[c]);
      vus.sort();
      vus.forEach(function (x) { l.push({ coul: TC.COULEURS[x], txt: TC.nombre(tot[x]), moi: x === eqMoi, nom: TC.nomEquipe(e.md, x) }); });
    } else {
      var ordre = [];
      for (c = 0; c < O.CAMPS; c++) if (e.ac[c]) ordre.push(c);
      ordre.sort(function (a, b) { return e.sc[b] - e.sc[a] || a - b; });
      var rang = ordre.indexOf(M.moi);
      ordre.slice(0, 3).forEach(function (x, i) { l.push({ coul: TC.COULEURS[x], txt: (i + 1) + '. ' + TC.nombre(e.sc[x]), moi: x === M.moi }); });
      if (rang >= 3) l.push({ coul: TC.COULEURS[M.moi], txt: (rang + 1) + '. ' + TC.nombre(e.sc[M.moi]), moi: true });
    }
    cle = JSON.stringify(l);
    if (cle === M.scores) return;
    M.scores = cle;
    vider(z);
    l.forEach(function (x) {
      var d = creer('div', 'score-eq' + (x.moi ? ' moi' : ''));
      d.style.background = TC.css(x.coul);
      if (x.nom) d.appendChild(creer('small', '', x.nom));
      d.appendChild(document.createTextNode(x.txt));
      z.appendChild(d);
    });
  }
  function majHud(e, t) {
    var moi = M.moi;
    var b = $('hudMoi').querySelector('b'), sc = TC.nombre(e.sc[moi]);
    if (b.textContent !== sc) b.textContent = sc;
    ecrire('hudManche', e.nm > 1 ? T('hud.manche', { n: Math.min(e.man + 1, e.nm), max: e.nm }) : T('hud.mancheUnique'));
    var ch = $('hudChrono');
    if (e.ph === 1) { var reste = e.tE - t; ecrire('hudChrono', TC.duree(Math.max(0, reste))); ch.classList.toggle('urgent', reste < 10000); }
    else if (e.ph === 0) ecrire('hudChrono', TC.duree(e.dur));
    else ecrire('hudChrono', '');
    majScores(e);
    if (e.md === 3) {
      var jp = $('jPieuvre').querySelector('i'), jc = $('jCoque').querySelector('i');
      var wp = Math.round(100 * e.pv / Math.max(1, e.pvm)) + '%', wc = Math.round(100 * e.co / Math.max(1, e.com)) + '%';
      if (jp.style.width !== wp) jp.style.width = wp;
      if (jc.style.width !== wc) jc.style.width = wc;
    }
    // Série et fièvre.
    var fievre = e.fe[moi] > t, s = e.se[moi];
    var st = fievre ? '' : (e.fl & O.F_FIEVRE) && s >= 2 ? T('hud.serieFievre', { n: s, max: O.FIEVRE_SERIE }) : s >= 3 ? T('hud.serie', { n: s }) : '';
    var se = $('hudSerie').querySelector('.serie'); if (se.textContent !== st) se.textContent = st;
    montrer($('hudSerie').querySelector('.fievre'), fievre);
    // Canon d'équipe.
    if (e.fl & O.F_CANON) {
      var eq = e.eq[moi], bc = $('bCanon'), pret = O.canonPret(e, eq), ouvert = e.cw[eq] > 0, appuye = !!(e.cb[eq] & (1 << moi));
      bc.disabled = !pret || appuye || e.ph !== 1;
      bc.classList.toggle('pret', pret && !ouvert && !appuye);
      bc.classList.toggle('ouvert', ouvert && !appuye);
      bc.classList.toggle('appuye', appuye);
      var pc = Math.round(100 * e.jg[eq] / Math.max(1, e.jm[eq]));
      var an = bc.querySelector('.anneau'), bg = 'conic-gradient(#ffc93c ' + pc + '%, rgba(255,255,255,.18) 0)';
      if (an && M.anneauBg !== bg) { M.anneauBg = bg; an.style.background = bg; an.style.webkitMask = an.style.mask = 'radial-gradient(circle, transparent 62%, #000 64%)'; }
      // Qui a déjà appuyé (fenêtre ouverte).
      var qui = $('canonQui'), cleQ = ouvert ? e.cb[eq] + '/' + eq : '';
      if (M.canonQui !== cleQ) {
        M.canonQui = cleQ; vider(qui);
        if (ouvert && e.md !== 1) for (var c = 0; c < O.CAMPS; c++) if (e.ac[c] && e.eq[c] === eq) qui.appendChild(creer('i', e.cb[eq] & (1 << c) ? 'ok' : ''));
      }
    }
    // Conseils qui s'effacent.
    if (M.coachJusqua && performance.now() > M.coachJusqua) { M.coachJusqua = 0; masquerCoach(); }
  }
  // Étiquettes au-dessus des marins (nom, et score en chacun pour soi).
  function majEtiquettes(e) {
    var enLigne = M.info.enLigne;
    for (var c = 0; c < O.CAMPS; c++) {
      var d = M.etiq[c], po = S.P.postes[c];
      if (!d || !po) continue;
      _v.copy(po.S).y += 2.45 + S.houle(c);
      var p = S.versEcran(_v);
      if (!p.vis || p.x < -40 || p.x > (window.innerWidth || 0) + 40) { if (d.style.display !== 'none') d.style.display = 'none'; continue; }
      d.style.display = '';
      d.style.transform = 'translate(' + Math.round(p.x) + 'px,' + Math.round(p.y) + 'px) translate(-50%,-100%)';
      var txt = TC.nomMarin(e, c, M.moi, enLigne) + (e.md === 1 ? ' · ' + TC.nombre(e.sc[c]) : '');
      if (d.textContent !== txt) d.textContent = txt;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // Évènements de la simulation
  // ------------------------------------------------------------------------------------------------
  function marin(c) { var po = S.P.postes[c]; return po ? po.m : null; }
  function evenements(e) {
    var l = e.ev, i;
    if (!l.length) return;
    // Partie reprise d'un instantané (numéros revenus en arrière) : on repart du dernier.
    if (e.ne < M.ne) M.ne = e.ne;
    for (i = 0; i < l.length; i++) {
      var v = l[i];
      if (v[0] <= M.ne) continue;
      M.ne = v[0];
      try { evenement(e, v); } catch (err) { setTimeout(function () { throw err; }, 0); }
    }
  }
  function evenement(e, v) {
    var type = v[2], c, moi = M.moi, m;
    if (type === EV.COUP) {
      c = v[3]; var id = v[4], q = v[5], zone = v[6], pts = v[7], cible = v[8];
      if (c === moi) {
        if (M.predits[id] === undefined) { TC.objets.frappe(id, 'rien'); qualite(zone, q); }
        delete M.predits[id];
        popup(zone, '+' + TC.nombre(pts), 'pts', 30);
        if (cible === 8) TC.objets.envolDepuis(id, 'pieuvre');
        else if (cible < 0) TC.objets.envolDepuis(id, 'envol');
        else { TC.jouerSon('renvoi'); if (!M.aideVue.renvoi) { M.aideVue.renvoi = 1; } }
      } else {
        TC.objets.frappe(id, cible === 8 ? 'pieuvre' : cible >= 0 ? 'rien' : 'envol');
        m = marin(c); if (m) m.frapper(zone, tScene * 1000 - TC.FRAPPE_CONTACT);
        if (cible === moi) { TC.jouerSon('recu'); popup(zone, T('q.recu'), 'p3', -30); }
      }
      if (e.md === 3 && S.pieuvre) S.pieuvre.coup = Math.max(S.pieuvre.coup, q === 1 ? 0.8 : 0.4);
    } else if (type === EV.RATE) {
      c = v[3];
      if (c === moi) {
        if (M.predits[v[4]] !== undefined) { delete M.predits[v[4]]; TC.objets.rendreObjet(v[4]); }
        var d = TC.objets.donnee(v[4]);
        popup(d ? d.zone : 0, T('q.rate'), 'rate');
        TC.jouerSon('rate');
        m = marin(c); if (m) m.rater(tScene * 1000);
        if (d) TC.flashAnneau(d.zone, 0);
      }
      if (v[5] === moi && v[6] > 0) popup(0, '+' + TC.nombre(v[6]), 'pts', -60);
      if (e.md === 3) S.secouer(0.15);
    } else if (type === EV.VIDE) {
      if (v[3] !== moi) { m = marin(v[3]); if (m) m.frapper(v[4], tScene * 1000 - TC.FRAPPE_CONTACT); }
    } else if (type === EV.FIEVRE) {
      c = v[3]; m = marin(c);
      if (m) m.fievre = v[4] === 1;
      if (c === moi && v[4] === 1) {
        annoncer(T('ann.fievre'), T('ann.fievreSous'), 1400); TC.jouerSon('fievre'); TC.vibrer(60);
        if (!P.vus.fievre) { P.vus.fievre = 1; coach(T('coach.fievre'), 5000); }
      }
    } else if (type === EV.CANON_OUVERT) {
      if (v[3] === e.eq[moi] && e.md !== 1) {
        TC.jouerSon('canonOuvert');
        if (!(e.cb[v[3]] & (1 << moi))) coach(T('coach.canonOuvert'), 3000);
      }
    } else if (type === EV.CANON_TIR) {
      var t = v[3], qui = v[5];
      TC.jouerSon('canonTir');
      for (c = 0; c < O.CAMPS; c++) {
        if (!(qui & (1 << c)) || !S.P.postes[c]) continue;
        var cn = S.P.postes[c].b.userData.canon;
        if (cn) TC.effets.fumee(cn.localToWorld(_v.set(0, 0.6, 1.1)));
      }
      S.secouer(t === e.eq[moi] ? 0.25 : 0.12);
      if (e.md === 3 && S.pieuvre) { S.pieuvre.coup = 1; TC.effets.encre(_v.set(0, 3.5, 1.5)); }
      if (t === e.eq[moi]) annoncer(T('ann.feu'), '', 900);
      M.canonQui = null;
    } else if (type === EV.MANCHE) {
      if (v[4] === 1) {
        var mt = O.mancheType(e);
        S.decor(e.de, mt);
        TC.jouerSon('manche');
        annoncer(e.nm > 1 ? T('ann.manche', { n: v[3] + 1 }) : T('ann.go'), T('meteo.' + mt), 1800);
        montrer('entracte', false);
      } else annoncer(T('ann.finManche'), '', 1500);
    } else if (type === EV.VAGUE) {
      annoncer(T('ann.vague'), '', 1400); TC.jouerSon('vague'); S.secouer(0.3);
    } else if (type === EV.FIN) {
      if (e.md === 3) { if (e.rs === 1) S.pieuvre.plongee = 0.001; else S.pieuvre.rire = 1; }
    }
  }

  // Entracte entre deux manches : classement provisoire.
  function majEntracte(e, t) {
    var vis = e.ph === 2;
    montrer('entracte', vis);
    if (!vis) { M.entracteFait = false; return; }
    ecrire('entSuite', T('ent.suite', { n: Math.max(1, Math.ceil((e.tf - t) / 1000)) }));
    if (M.entracteFait) return;
    M.entracteFait = true;
    $('entTitre').textContent = T('ent.titre', { n: e.man + 1 });
    TC.peindreClassement(e, M.moi, M.info.enLigne, $('entEquipes'), $('entListe'));
  }

  // Compte à rebours avant la première manche.
  function majPreparation(e, t) {
    if (e.ph !== 0) return;
    var s = Math.ceil((e.tf - t) / 1000);
    if (s !== M.compte && s >= 1 && s <= 3) { M.compte = s; annoncer(String(s), '', 800); TC.jouerSon('compte'); }
    if (!M.aideFaite) { M.aideFaite = true; conseilDepart(e); }
  }
  function conseilDepart(e) {
    var n = M.info.niv;
    if (n === 1) coach(T('coach.haut'), 7000, true);
    else if (n === 2) coach(T('coach.bas'), 7000, true);
    else if (n === 3) coach(T('coach.deux'), 6000, true);
    else if (n && (e.fl & O.F_RENVOI) && !P.vus.renvoi) { P.vus.renvoi = 1; coach(T('coach.renvoi'), 6000); }
    else if (n && (e.fl & O.F_CANON) && !P.vus.canon) { P.vus.canon = 1; coach(T('coach.canon'), 6000); }
    else if (e.md === 3 && !P.vus.geant) { P.vus.geant = 1; coach(T('coach.geant'), 6000); }
    else if (!P.vus.touches && !('ontouchstart' in window)) { P.vus.touches = 1; coach(T('coach.clavier'), 5000); }
  }

  // ------------------------------------------------------------------------------------------------
  // Boucle
  // ------------------------------------------------------------------------------------------------
  TC.battement = function () {
    if (!M || !M.bat) return 0;
    var x = ((M.tA - M.origine) % M.bat + M.bat) % M.bat;
    return Math.max(0, 1 - x / 160);
  };
  var dernier = 0;
  function boucle(ts) {
    requestAnimationFrame(boucle);
    var dt = Math.min(0.1, (ts - dernier) / 1000 || 0);
    S.lenteur(ts - dernier);
    dernier = ts; tFrame = ts;
    tScene += dt;
    S.taille();
    if (annonceFin && performance.now() > annonceFin) { annonceFin = 0; $('annonce').style.opacity = 0; }
    var pa = partie(), e = pa && pa.etat;
    try {
      if (M && e && TC.ecran !== 'titre') image(pa, e, dt);
      else { S.tJeu = undefined; TC.objets.maj(null, 0, -1, dt, tScene); majMenu(dt); }
      S.maj(dt, tScene);
      S.rendre();
    } catch (err) {
      if (!boucle.erreur) { boucle.erreur = true; setTimeout(function () { throw err; }, 0); }
    }
  }
  function image(pa, e, dt) {
    // Horloge d'affichage : suit l'heure de la simulation, sans à-coups.
    var cible = (e.k + (pa.alpha ? pa.alpha() : 1)) * TICK;
    if (M.tA === null || Math.abs(M.tA - cible) > 250 || pa.enPause || pa.mode === 'fin' || pa.mode === 'arret') M.tA = cible;
    else {
      var ecart = cible - M.tA;
      M.tA += dt * 1000 * (1 + Math.max(-0.1, Math.min(0.1, ecart / 300)));
      if (M.tA > cible + 120) M.tA = cible + 120;
    }
    var t = M.tA;
    S.tJeu = t / 1000;
    evenements(e);
    var mt = O.mancheType(e);
    M.bat = Math.trunc(e.bt * O.BATTEMENT_MANCHE[mt] / 100);
    M.origine = e.t0 + 1800;
    var niveau = mt + (e.fe[M.moi] > t ? 1 : 0);
    if (TC.son) TC.son.cadence(t, M.bat, M.origine, Math.min(3, niveau), e.ph === 1 && !pa.enPause && TC.ecran === 'jeu');
    // Marins : gestes, joie à la fin.
    var fin = e.ph === 3, res = pa.resultat;
    for (var c = 0; c < O.CAMPS; c++) {
      var po = S.P.postes[c];
      if (!po || !po.m) continue;
      if (e.st[c] !== po.m.st) S.habiller(c, e.st[c]);
      var m = po.m;
      m.fievre = e.fe[c] > t;
      if (fin && res) {
        var gagne = e.md === 3 ? res.gagnant === 0 : res.gagnant === e.eq[c];
        m.joie = gagne ? 1 : 0; m.triste = gagne || res.gagnant < 0 ? 0 : 1;
      } else { m.joie = 0; m.triste = 0; }
      m.maj(tScene * 1000, tScene);
    }
    if (e.md === 3 && S.pieuvre.plongee > 0) S.pieuvre.plongee = Math.min(1, S.pieuvre.plongee + dt / 2.5);
    TC.objets.maj(e, t, M.moi, dt, tScene);
    if (TC.ecran === 'jeu' || TC.ecran === 'pause') {
      majHud(e, t);
      majEtiquettes(e);
      majEntracte(e, t);
      majPreparation(e, t);
    }
  }

  // Décor des menus : une partie d'exemple entre deux navires, la caméra tourne autour de l'île.
  var etatMenu = null;
  TC.menuScene = function () {
    try { etatMenu = TC.SIM.depart(7, { mode: 'equipes' }); } catch (err) { etatMenu = null; }
    if (etatMenu) { S.construire(etatMenu); S.decor(0, 0); }
    S.camera(TC.ecran === 'vestiaire' ? 'vestiaire' : 'menu');
  };
  function majMenu(dt) {
    if (!etatMenu) return;
    for (var c = 0; c < O.CAMPS; c++) { var po = S.P.postes[c]; if (po && po.m) po.m.maj(tScene * 1000, tScene); }
    if (S.M.essaiM) S.M.essaiM.maj(tScene * 1000, tScene);
    // De temps en temps, un marin frappe dans le vide (la scène vit).
    if (Math.random() < dt * 1.2) { var k = Math.floor(Math.random() * 8), p2 = S.P.postes[k]; if (p2 && p2.m) p2.m.frapper(Math.random() < 0.5 ? 0 : 1, tScene * 1000); }
  }

  // Classement d'une partie (entracte et bilan) : équipes puis marins.
  TC.peindreClassement = function (e, moi, enLigne, zEq, zListe) {
    vider(zEq); vider(zListe);
    var tot = O.totaux(e), c;
    if (e.md === 0 || e.md === 2) {
      var vus = [];
      for (c = 0; c < O.CAMPS; c++) if (e.ac[c] && vus.indexOf(e.eq[c]) < 0) vus.push(e.eq[c]);
      vus.sort().forEach(function (x) {
        var d = creer('div', '', TC.nomEquipe(e.md, x) + ' · ' + TC.nombre(tot[x]));
        d.style.background = TC.css(TC.COULEURS[x]);
        zEq.appendChild(d);
      });
    } else if (e.md === 3) {
      var d2 = creer('div', '', T('hud.pieuvre') + ' · ' + Math.round(100 * e.pv / Math.max(1, e.pvm)) + ' %');
      d2.style.background = '#a94fd0'; zEq.appendChild(d2);
    }
    var ordre = [];
    for (c = 0; c < O.CAMPS; c++) if (e.ac[c]) ordre.push(c);
    ordre.sort(function (a, b) { return e.sc[b] - e.sc[a] || a - b; });
    ordre.forEach(function (x, i) {
      var l = creer('div', 'ligne' + (x === moi ? ' moi' : ''));
      var pa = creer('span', 'pastille'); pa.style.background = TC.css(TC.COULEURS[x]); l.appendChild(pa);
      l.appendChild(creer('span', 'nom', (i + 1) + '. ' + TC.nomMarin(e, x, moi, enLigne)));
      l.appendChild(creer('small', '', T('bilan.precision', { n: O.note(e, x) })));
      l.appendChild(creer('span', 'pts', TC.nombre(e.sc[x])));
      zListe.appendChild(l);
    });
  };

  TC.jeu = {
    M: null, entrer: entrer, quitter: quitter, coach: coach, annoncer: annoncer,
    demarrer: function () { S.taille(); requestAnimationFrame(boucle); },
    reprise: function () { if (M) { M.tA = null; M.ne = partie().etat ? partie().etat.ne : 0; M.predits = {}; TC.objets.vider(); } },
    heure: function () { return M ? M.tA : 0; },
    heureScene: function () { return tScene; },
  };
})();
