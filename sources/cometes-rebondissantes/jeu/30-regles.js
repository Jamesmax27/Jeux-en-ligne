/*
 * 30-regles (Comètes Rebondissantes) : ce que l'enveloppe commune demande au jeu — bouton du renvoi
 * puissant, tableau des scores, entracte, sons et effets des évènements, conseils, étoiles et défis de
 * la carrière, bilan, images du jeu.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Étincelles là où se trouve une comète (si elle est encore à l'écran).
  function etincelles(id, couleur, n, force, duree) {
    var p = F.scene.cometeMonde(id);
    if (p) F.scene.emettre(p[0], p[1], p[2], couleur, n, force, duree, 0);
  }

  var ECLAIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2 4.5 13.5h6l-1.5 8.5 10-12.5h-6.2z" fill="currentColor"/></svg>';

  F.regles = {
    pseudos: true,                    // pseudos du profil et prénoms des robots (enveloppe, 52-noms)
    fleches: 'gauche-droite',         // flèches à l'écran (écran tactile), en bas à gauche
    actions: [{ id: 'fort', cle: 'action.fort', svg: ECLAIR, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE'] }],
    musique: {
      titre: { gamme: 'douce', tempo: 96, base: 261.63, timbre: 'triangle' },
      jeu: { gamme: 'majeure', tempo: 138, base: 293.66, timbre: 'square' },
    },

    // Le bouclier glisse le long de sa porte : gauche et droite de l'écran (la caméra est derrière lui).
    ordreDirection: function (d) {
      // Un doigt penché de moins de 45° donne la pleine vitesse ; par pas de 10 : inutile d'envoyer
      // chaque petite variation.
      var v = Math.max(-100, Math.min(100, Math.round((d[0] || 0) * 1.42 / 10) * 10));
      return [1, v];
    },
    action: function (id, e, M) {
      if (id !== 'fort' || !(e.fl & O.F_FORT) || e.ph !== 1) return null;
      if (e.pr[M.moi] > e.k + 1) return null;                 // encore en recharge
      return [2];
    },

    // Haut de l'écran : points de chaque équipe dans cette manche.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) { return { couleur: F.couleurEquipe(t), texte: String(e.bt[t]), moi: t === moi }; });
    },
    monScore: function (e, M) {
      var t = e.eq[M.moi];
      return { valeur: String(e.bt[t]), note: e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.score') };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi), detail: e.nm > 1 ? T('ent.detail', { b: e.rb[t], total: e.pt[t] }) : '',
            valeur: e.nm > 1 ? T('ent.points', { n: e.rp[t] }) : T('ent.score', { n: e.rb[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene, p, w;
      if (type === EV.RENVOI) {
        S.choc(a);
        etincelles(b, F.couleur(e, a), a === moi ? 10 : 5, 1.6, 0.45);
        if (a === moi) { F.jouerSon('rebond', { h: 1.15 }); F.vibrer(15); }
        else sonLimite('rebond', 110, { h: 0.9 });
      } else if (type === EV.FORT) {
        S.choc(a);
        etincelles(b, 0xfff38a, a === moi ? 26 : 12, 2.6, 0.6);
        if (a === moi) {
          F.jouerSon('fort'); F.vibrer(45); S.secouer(0.18);
          p = S.ecranRobot(e, a);
          if (p) F.jeu.pop(p.x, p.y - 30, T('pop.fort'), 'gros');
          if (!vu('fortFait')) F.jeu.coach(T('conseil.fortFait'), 4500);
        } else sonLimite('fort', 160);
      } else if (type === EV.BUT) {
        w = S.pointPorte(e, a);
        var coul = b >= 0 ? F.couleur(e, b) : 0xbfe9ff;
        S.emettre(w[0], 0.8, w[1], coul, b >= 0 ? 18 + c * 8 : 8, 2.4, 0.9, 0.4);
        if (b >= 0 && c > 0) S.acclamer(c >= 3 ? 1 : 0.7, c >= 3 ? 2.2 : 1.3, coul);
        p = S.ecranPorte(e, a);
        if (b === moi) {
          F.jouerSon(c >= 3 ? 'dore' : 'marque'); F.vibrer(35);
          if (p) F.jeu.pop(p.x, p.y, '+' + c, 'gros');
          if (!vu('premierBut')) F.jeu.coach(T('conseil.marque'), 4000);
        } else if (a === moi) {
          F.jouerSon('but'); F.vibrer(90); S.secouer(0.45);
          if (b < 0 && !vu('butPropre')) F.jeu.coach(T('conseil.propre'), 4500);
          else if (b >= 0 && !vu('encaisse')) F.jeu.coach(T('conseil.encaisse'), 4500);
        } else if (b >= 0 && e.eq[b] === e.eq[moi]) {
          F.jouerSon('marque'); if (p) F.jeu.pop(p.x, p.y, '+' + c);
        } else sonLimite('but', 160);
      } else if (type === EV.APPARU) {
        if (b) {
          F.jouerSon('dore');
          if (!vu('doreeVue')) F.jeu.coach(T('conseil.doree'), 4500);
        } else sonLimite('apparu', 260);
      } else if (type === EV.OBSTACLE) {
        etincelles(a, 0xd9e3ff, 4, 1.2, 0.35);
        sonLimite('rebond', 120, { h: 0.7 });
      } else if (type === EV.MUR) {
        etincelles(a, 0xbfe9ff, 3, 1, 0.3);
        sonLimite('rebond', 120, { h: 0.6 });
      } else if (type === EV.PORTAIL) {
        etincelles(a, 0xb48cff, 14, 1.8, 0.5);
        sonLimite('turbo', 200);
      } else if (type === EV.ELAN) {
        if (a === moi) sonLimite('clic', 80);
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if ((e.fl & O.F_FORT) && !vu('aideFort')) return T('aide.fort');
      if ((e.fl & O.F_DOREE) && !vu('aideDoree')) return T('aide.doree');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (points des manches, puis points marqués, puis
    // le moins de comètes laissées entrer : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('ent.score', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('ent.score', { n: e.tt[t] }) : T('bilan.encaisses', { n: O.encaissees(e, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.pb[moi] >= L.a ? 2 : 0) | (e.en[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.points', { n: L.a }), T('defi.encaisse', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return qui + ' · ' + T('arene.' + O.ARENES[L.ar]) + ' · ' + F.duree(L.d * 1000);
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.points'), F.nombre(e.pb[moi])], [T('st.buts'), F.nombre(e.nb[moi])], [T('st.renvois'), F.nombre(e.nr[moi])]];
      if (e.fl & O.F_FORT) l.push([T('st.puissants'), F.nombre(e.nf[moi])]);
      if ((e.fl & O.F_DOREE) && e.ng[moi]) l.push([T('st.dorees'), F.nombre(e.ng[moi])]);
      l.push([T('st.encaisses'), F.nombre(e.en[moi])]);
      return l;
    },
    record: function (e, moi) { return e.pb[moi] | 0; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur.
    apercu: function (n) {
      var graine = [0, 20261217, 4411, 90127][n] || 1;
      if (n === 1) return { graine: graine, ticks: O.PREPARATION + 430, config: { niv: 12, camps: 4, ctl: [0, 1, 1, 1] } };
      var mode = n === 2 ? 'chacun8' : 'equipes';
      return { graine: graine, ticks: O.PREPARATION + (n === 2 ? 640 : 760), config: TR.configMode(SIM, { mode: mode, niveau: 2 }, 1, graine) };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
