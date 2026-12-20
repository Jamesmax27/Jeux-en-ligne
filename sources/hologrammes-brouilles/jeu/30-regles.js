/*
 * 30-regles (Hologrammes Brouillés) : ce que l'enveloppe commune demande au jeu — toucher direct des
 * morceaux (pas de croix ni de manette ronde : le doigt va droit au morceau), bouton Tourner, curseur du
 * clavier, sons et annonces des évènements, entracte, étoiles et défis de la carrière, bilan, images du jeu.
 *
 * Gestes (doigt ou souris) :
 *  - toucher un morceau le choisit ; toucher un autre morceau les échange ; retoucher le morceau choisi le
 *    lâche ; toucher hors de la grille aussi ;
 *  - glisser un morceau sur un autre les échange ;
 *  - Tourner (bouton, touche R ou molette sur un morceau) : un quart de tour au morceau choisi, sinon au
 *    dernier morceau touché ; un morceau qui devient juste est lâché tout seul.
 * Clavier : flèches (ou ZQSD, WASD) pour le curseur, Espace ou Entrée pour choisir et échanger, R pour tourner.
 * Les ordres partent par le moteur (F.partie.ordre) ; la scène les montre tout de suite (S.ordreEnvoye).
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM, S = F.scene;
  var V = S.V;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  function secondes(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }
  function holo(e) { return T('holo.' + O.HOLOS[e.ho]); }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }

  // --- Gestes ------------------------------------------------------------------------------------------
  function etat() { return F.partie && F.partie.etat; }
  // Peut-on jouer un coup ? Manche en cours, image pas encore reconstituée, écran de jeu, pas en pause.
  function jouable(e, M) {
    return !!(e && M && F.ecran === 'jeu' && e.ph === 1 && !e.fi[e.eq[M.moi]] && !(F.partie.enPause && F.partie.mode === 'local'));
  }
  function envoyer(o) {
    var pa = F.partie;
    if (!pa) return false;
    var ok = pa.ordre(o);
    if (ok) S.ordreEnvoye(o);
    return ok;
  }
  function choisir(i) { V.sel = i; envoyer([1, i]); if (i >= 0) F.jouerSon('choisir'); }
  function echanger(a, b) {
    if (a === b) return;
    V.sel = -1; V.der = b;
    if (envoyer([2, a, b])) { F.jouerSon('echange'); F.vibrer(12); }
  }
  // Le quart de tour qui va être joué rend-il le morceau de la case i juste ?
  function devientJuste(i) { return S.vueG[i] === i && ((S.vueR[i] + 1) & 3) === 0; }
  function cibleTour() { return V.sel >= 0 ? V.sel : V.clavier ? V.cur : V.der; }
  // Prépare un quart de tour (renvoie l'ordre, ou null) ; lâche le morceau s'il devient juste.
  function preparerTour(e, i) {
    if (!(e.fl & O.F_TOURNE) || i < 0 || i >= e.N) return null;
    if (V.sel === i && devientJuste(i)) { V.sel = -1; envoyer([1, -1]); }
    V.der = i;
    F.jouerSon('tourne');
    return [3, i];
  }

  var appui = null;                     // doigt posé : { id, i, x0, y0, avant, bouge }
  function toucher(genre, x, y, id) {
    var e = etat(), M = F.jeu.M;
    if (genre === 'bas') {
      V.clavier = false;
      if (appui || !jouable(e, M)) return;
      var i = S.caseSous(x, y, e);
      if (i < 0) { if (V.sel >= 0) choisir(-1); return; }
      appui = { id: id, i: i, x0: x, y0: y, avant: V.sel, bouge: false };
      if (V.sel < 0) choisir(i);
      V.der = i;
    } else if (genre === 'glisse') {
      if (!appui || appui.id !== id) return;
      if (!appui.bouge && Math.abs(x - appui.x0) + Math.abs(y - appui.y0) > 16) appui.bouge = true;
      if (appui.bouge) V.glisse = { i: appui.i, x: x, y: y, bouge: true };
    } else if (genre === 'haut') {
      if (!appui || appui.id !== id) return;
      var a = appui; appui = null; V.glisse = null;
      if (!jouable(e, M)) return;
      var j = S.caseSous(x, y, e);
      if (a.bouge) {
        if (j >= 0 && j !== a.i) echanger(a.i, j);
        else if (V.sel !== a.i) choisir(a.i);
        return;
      }
      if (a.avant < 0) return;                         // choisi dès le doigt posé
      if (a.avant === a.i) { choisir(-1); return; }
      echanger(a.avant, a.i);
    }
  }

  // Curseur du clavier : un pas au premier appui, puis toutes les 120 ms après 300 ms.
  var K = { dir: '', t: 0 };
  function bougerCurseur(e, dir) {
    var G = e.G, x = V.cur % G, y = Math.floor(V.cur / G);
    if (!V.clavier) { V.clavier = true; if (V.sel >= 0) V.cur = V.sel; else if (V.der >= 0) V.cur = V.der; return; }
    if (dir === 'g') x = Math.max(0, x - 1); else if (dir === 'd') x = Math.min(G - 1, x + 1);
    else if (dir === 'h') y = Math.max(0, y - 1); else if (dir === 'b') y = Math.min(G - 1, y + 1);
    V.cur = y * G + x;
    F.jouerSon('clic');
  }

  // Bouton Tourner : une flèche qui fait le tour d'un carré.
  var TOURNER = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="1.6" fill="none" stroke="currentColor" stroke-width="2" opacity=".55"/><path d="M4.2 12a7.8 7.8 0 0 1 13.7-5.1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M19.6 3.2l-.9 5.1-5-1.2z" fill="currentColor"/><path d="M19.8 12a7.8 7.8 0 0 1-13.7 5.1" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M4.4 20.8l.9-5.1 5 1.2z" fill="currentColor"/></svg>';

  F.regles = {
    actions: [
      { id: 'tourner', cle: 'action.tourner', svg: TOURNER, touches: ['KeyR'] },
      // Choisir et échanger au clavier (bouton caché : au doigt, on touche le morceau).
      { id: 'choisir', cle: 'action.choisir', touches: ['Space', 'Enter', 'NumpadEnter'] },
    ],
    manetteRonde: false,
    pseudos: true,
    toucher: toucher,
    musique: {
      titre: { gamme: 'nuit', tempo: 72, base: 207, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 104, base: 233, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Morceau choisi : un petit tintement qui monte.
      choisir: function (o, x) { x.note('sine', 980, 1320, 0.07, 0.045); },
      // Échange : un souffle et une glissade.
      echange: function (o, x) { x.bruit(0.18, 0.08, 'bandpass', 700, 2600); x.note('triangle', 420, 700, 0.13, 0.045); },
      // Quart de tour : un déclic sec.
      tourne: function (o, x) { x.note('square', 1500, 1100, 0.04, 0.03); x.bruit(0.05, 0.05, 'highpass', 4000, 7000); },
      // Morceau juste : une note claire, plus haute à mesure que l'image se remplit.
      place: function (o, x) { var f = 620 + 560 * ((o && o.h) || 0); x.note('sine', f, f, 0.16, 0.075); x.note('triangle', f * 1.5, f * 1.5, 0.2, 0.045, 0.07); },
      // Morceau juste dérangé : une note qui tombe.
      defait: function (o, x) { x.note('sine', 330, 190, 0.2, 0.06); },
      // Presque fini : deux bips.
      presque: function (o, x) { x.note('square', 1320, 1320, 0.06, 0.035); x.note('square', 1760, 1760, 0.08, 0.035, 0.1); },
      // Image reconstituée : une montée et une gerbe d'aigus.
      image: function (o, x) { x.note('sawtooth', 220, 880, 0.45, 0.05); x.note('sine', 1320, 1760, 0.5, 0.07, 0.18); x.bruit(0.6, 0.05, 'highpass', 3000, 9000, 0.1); },
      // Une autre équipe a fini : deux notes qui descendent.
      autre: function (o, x) { x.note('triangle', 520, 260, 0.3, 0.06); x.note('triangle', 390, 196, 0.35, 0.05, 0.12); },
    },

    // Flèches du clavier : le curseur (jamais d'ordre envoyé ici : la simulation n'en a pas besoin).
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0, maint = performance.now();
      var dir = !jx && !jy ? '' : Math.abs(jx) >= Math.abs(jy) ? (jx > 0 ? 'd' : 'g') : (jy > 0 ? 'b' : 'h');
      if (!dir || e.ph !== 1) { K.dir = ''; return null; }
      if (dir !== K.dir) { K.dir = dir; K.t = maint + 300; bougerCurseur(e, dir); }
      else if (maint >= K.t) { K.t = maint + 120; bougerCurseur(e, dir); }
      return null;
    },
    action: function (id, e, M) {
      if (!jouable(e, M)) return null;
      if (id === 'tourner') return preparerTour(e, cibleTour());
      if (id !== 'choisir') return null;
      if (!V.clavier) { V.clavier = true; V.cur = V.sel >= 0 ? V.sel : V.der >= 0 ? V.der : V.cur; }
      var i = V.cur;
      if (V.sel < 0) { V.sel = i; V.der = i; F.jouerSon('choisir'); return [1, i]; }
      if (V.sel === i) { V.sel = -1; return [1, -1]; }
      var a = V.sel;
      V.sel = -1; V.der = i;
      F.jouerSon('echange'); F.vibrer(12);
      return [2, a, i];
    },
    // Molette sur un morceau : un quart de tour (ordinateur).
    roue: function (x, y) {
      var e = etat(), M = F.jeu.M;
      if (!jouable(e, M)) return false;
      var i = S.caseSous(x, y, e);
      if (i < 0) return false;
      var o = preparerTour(e, i);
      if (o) envoyer(o);
      return true;
    },

    // Haut de l'écran : rien de plus (l'avancée de chacun est dans le panneau, à côté de la grille).
    scores: function () { return []; },
    monScore: function (e, M) {
      var t = e.eq[M.moi];
      return { valeur: e.ok[t] + '/' + e.N, note: e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.places') };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        // Le titre dit qui a rallumé l'image (la manche s'arrête aussitôt), ou que le temps est écoulé.
        titre: e.fi[moi] ? T('hud.image') : l.some(function (t) { return e.fi[t]; }) ? T('hud.imageAutre', { nom: nomDe(e, l[0], M.moi) }) : T('ent.temps'),
        lignes: l.map(function (t) {
          var d = e.fi[t] ? T('ent.image', { d: secondes(e.tc[t]) }) : T('ent.morceaux', { n: e.ok[t], max: e.N });
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi), detail: d + ' · ' + T('ent.total', { n: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], moi = M.moi, t = e.eq[moi];
      if (type === EV.ECHANGE || type === EV.TOURNE) {
        if (a === moi) S.confirmer(type === EV.ECHANGE ? 2 : 3);
        else if (e.eq[a] === t) sonLimite(type === EV.ECHANGE ? 'echange' : 'tourne', 150);
      } else if (type === EV.PLACE) {
        if (e.eq[a] !== t) return;
        S.flash(b);
        sonLimite('place', 60, { h: e.ok[t] / e.N });
        if (a === moi) {
          F.vibrer(18);
          if (!vu('placeVu')) F.jeu.coach(T('conseil.place'), 4200);
        }
      } else if (type === EV.DEFAIT) {
        if (e.eq[a] !== t) return;
        sonLimite('defait', 120);
        if (a === moi && !vu('defaitVu')) F.jeu.coach(T('conseil.defait'), 4200);
      } else if (type === EV.PRESQUE) {
        if (a === t) { F.jouerSon('presque'); F.jeu.annonce(T('hud.presque'), { ms: 1300 }); }
        else { sonLimite('presque', 400); F.jeu.coach(T('hud.presqueAutre', { nom: nomDe(e, a, moi) }), 2600); }
      } else if (type === EV.FINI) {
        // Pas d'annonce : la manche s'arrête aussitôt et l'entracte dit qui a fini.
        if (a === t) { F.jouerSon('image'); F.vibrer(80); } else F.jouerSon('autre');
      }
    },

    // Compte à rebours : l'image se montre entière, à mémoriser.
    nouvelleManche: function (e) {
      V.sel = -1; appui = null; K.dir = '';
      F.jeu.coach(T('conseil.modele', { nom: holo(e) }), 2600);
    },
    entrer: function () { appui = null; K.dir = ''; },
    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_TOURNE) && !vu('aideTourne')) return T('aide.tourne');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T((e.fl & O.F_TOURNE) ? 'aide.rappel' : 'aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis rangs, puis images reconstituées).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        var image = e.fi[t] ? T('bilan.image', { d: secondes(e.tc[t]) }) : T('bilan.morceaux', { n: e.ok[t], max: e.N });
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : image,
          detail: e.nm > 1 ? T('bilan.images', { n: e.nf[t] }) : T('bilan.coups', { n: e.cp[t] }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      var t = e.eq[moi], fini = !!e.fi[t];
      return (gagne ? 1 : 0) | (fini && e.tc[t] <= L.a * 20 ? 2 : 0) | (fini && e.cp[t] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.vite', { d: F.duree(L.a * 1000) }), T(L.eq ? 'defi.coupsEquipe' : 'defi.coups', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('info.grille', { n: L.g })];
      if (L.fl & O.F_TOURNE) l.push(T('info.tourne'));
      l.push(T('holo.' + O.HOLOS[L.ho]));
      l.push(F.duree(L.d * 1000));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var t = e.eq[moi];
      var l = [[T('st.places'), F.nombre(e.npl[moi])], [T('st.echanges'), F.nombre(e.nsw[moi])]];
      if (e.fl & O.F_TOURNE) l.push([T('st.tours'), F.nombre(e.nro[moi])]);
      l.push([T('st.coups'), F.nombre(e.cpt[moi])]);
      l.push([T('st.defaits'), F.nombre(e.nde[moi])]);
      if (e.nm > 1) l.push([T('st.images'), F.nombre(e.nf[t])]);
      else if (e.fi[t]) l.push([T('st.temps'), secondes(e.tc[t])]);
      return l;
    },
    // Record : morceaux mis en place dans une partie.
    record: function (e, moi) { return e.npl[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Parties entre robots arrêtées en pleine manche,
    // grilles à moitié faites.
    apercu: function (n) {
      var A = [null,
        { graine: 31, ticks: O.PREPARATION + 380, config: { niv: 9, camps: 8, ctl: [0, 1, 1, 1, 1, 1, 1, 1] } },
        { graine: 52, ticks: O.PREPARATION + 330, mode: 'equipes' },
        { graine: 64, ticks: O.PREPARATION + 1150, config: { niv: 20, camps: 8, ctl: [0, 1, 1, 1, 1, 1, 1, 1] } }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      if (A.mode) A.config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine);
      return { graine: A.graine, ticks: A.ticks, config: A.config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) {
        M.aideFaite = true; M.ph = e.ph; M.man = e.man; V.sel = e.se[M.moi];
        // Un morceau soulevé montre le geste : le premier qui n'est pas à sa place.
        if (V.sel < 0) { var t = e.eq[M.moi], o = t * O.CASES_MAX; for (var i = 0; i < e.N; i++) if (e.g[o + i] !== i) { V.sel = i; break; } }
      }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
