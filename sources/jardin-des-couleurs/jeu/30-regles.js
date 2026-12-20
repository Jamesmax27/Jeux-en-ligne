/*
 * 30-regles (Jardin des Couleurs) : ce que l'enveloppe commune demande au jeu — tableau des scores,
 * entracte, sons et effets des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM;
  var NIVEAUX = O.NIVEAUX;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function seuils(L) { var juste = 100 / ntDe(L); return [Math.round(juste * 1.25), Math.round(juste * 1.5)]; }
  function jouables(e) { var n = 0; for (var i = 0; i < e.g.length; i++) if (e.g[i] >= 0) n++; return Math.max(1, n); }
  function part(e, t) { return Math.round(100 * O.comptes(e)[t] / jouables(e)); }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function caseMonde(e, t) { var i = t % e.W, j = (t - i) / e.W; return [i - e.W / 2 + 0.5, j - e.W / 2 + 0.5]; }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }

  var legendeFin = 0;
  var dernierSon = {};
  function sonLimite(nom, ms) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom);
  }

  F.regles = {
    pseudos: true,                    // pseudos du profil et prénoms des robots (enveloppe, 52-noms)
    actions: [],
    fleches: 'croix',                 // flèches à l'écran (écran tactile) : haut, bas, gauche, droite
    musique: {
      titre: { gamme: 'majeure', tempo: 100, base: 293.66, timbre: 'triangle' },
      jeu: { gamme: 'majeure', tempo: 132, base: 329.63, timbre: 'triangle' },
    },

    // Haut de l'écran : fleurs de chaque équipe dans cette manche.
    scores: function (e, M) {
      var cnt = O.comptes(e), l = [], moi = e.eq[M.moi];
      for (var t = 0; t < e.nt; t++) {
        if (!presente(e, t)) continue;
        l.push({ couleur: F.couleurEquipe(t), texte: String(cnt[t]), moi: t === moi });
      }
      return l;
    },
    monScore: function (e, M) {
      var t = e.eq[M.moi];
      return { valeur: String(O.comptes(e)[t]), note: e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.fleurs') };
    },

    entracte: function (e, M) {
      var l = [], moi = e.eq[M.moi];
      for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t);
      l.sort(function (a, b) { return e.rc[b] - e.rc[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi), detail: e.nm > 1 ? T('ent.detail', { f: e.rc[t], total: e.pt[t] }) : '',
            valeur: e.nm > 1 ? T('ent.points', { n: e.rp[t] }) : T('ent.fleurs', { n: e.rc[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene, p, w;
      if (type === EV.BOUCLE) {
        S.vague(c);
        w = caseMonde(e, c);
        S.emettre(w[0], 0.5, w[1], F.couleur(e, a), Math.min(40, 8 + b), 2.2, 1.1);
        p = S.ecranCase(e, c);
        if (a === moi) {
          F.jouerSon('boucle'); F.vibrer(40);
          if (p) F.jeu.pop(p.x, p.y, T('pop.boucle', { n: b }), 'gros');
          if (!vu('boucleFaite')) F.jeu.coach(T('conseil.boucleFaite'), 4500);
        } else if (e.eq[a] === e.eq[moi]) { F.jouerSon('pop'); if (p) F.jeu.pop(p.x, p.y, '+' + b); }
        else sonLimite('pop', 200);
      } else if (type === EV.BONUS) {
        w = caseMonde(e, c);
        S.emettre(w[0], 0.6, w[1], b === O.B_ARROSOIR ? 0x7cc8ff : b === O.B_TURBO ? 0xfff36a : 0xdde5ec, 16, 2, 0.8);
        if (a === moi) {
          F.jouerSon(b === O.B_TURBO ? 'turbo' : 'bonus'); F.vibrer(30);
          p = S.ecranJardinier(e, a);
          if (p) F.jeu.pop(p.x, p.y, T('bonus.' + b), 'gros');
          if (b === O.B_PELLE && !vu('pelle')) F.jeu.coach(T('conseil.pelle'), 4500);
          if (b === O.B_ARROSOIR && !vu('arrosoir')) F.jeu.coach(T('conseil.arrosoir'), 4500);
          if (b === O.B_TURBO && !vu('turbo')) F.jeu.coach(T('conseil.turbo'), 4500);
        } else sonLimite('pop', 200);
      } else if (type === EV.APPARU) {
        sonLimite('apparu', 300);
      } else if (type === EV.PELLE) {
        w = caseMonde(e, b);
        S.emettre(w[0], 0.4, w[1], 0x8f603b, 4, 1.4, 0.5);
        if (a === moi) sonLimite('pelle', 150);
      } else if (type === EV.ARROSE) {
        w = caseMonde(e, c);
        S.emettre(w[0], 0.8, w[1], 0x7cc8ff, 24, 2.4, 0.9);
        if (a === moi) { F.jouerSon('arrose'); p = S.ecranCase(e, c); if (p && b) F.jeu.pop(p.x, p.y, '+' + b, 'gros'); }
      } else if (type === EV.PLEIN) {
        F.jeu.annonce(T('hud.plein'), { ms: 1500 });
        F.jouerSon('boucle');
      } else if (type === EV.BLOQUE) {
        if (a === moi) {
          sonLimite('bloque', 400); F.vibrer(20);
          if (!vu('bloque')) F.jeu.coach(T('conseil.bloque'), 4500);
        }
      }
    },

    // Compte à rebours de la première manche : le panneau des trois bonus (image et effet de chacun),
    // encore là pendant les premières secondes de jeu. Caché ensuite, et dans les niveaux sans bonus.
    nouvelleManche: function (e) {
      var l = F.$('legende');
      if (!l) return;
      clearTimeout(legendeFin);
      var oui = !!(e.fl & O.F_BONUS) && e.man === 0 && !window.JEL_APERCU;
      F.montrer(l, oui); document.body.classList.toggle('legende', oui);
      if (oui) legendeFin = setTimeout(function () { F.montrer(l, false); document.body.classList.remove('legende'); }, (O.PREPARATION * O.TICK) + 6000);
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if ((e.fl & O.F_BOUCLE) && !vu('aideBoucle')) return T('aide.boucle');
      if ((e.fl & O.F_BONUS) && !vu('aideBonus')) return T('aide.bonus');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (points des manches, puis fleurs).
    classement: function (e) {
      var l = [];
      for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t);
      l.sort(function (a, b) { return e.pt[b] - e.pt[a] || e.tt[b] - e.tt[a] || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || e.pt[t] !== e.pt[l[i - 1]] || e.tt[t] !== e.tt[l[i - 1]]) rang = i + 1;
        r.push({ t: t, rang: rang, valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('ent.fleurs', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('ent.fleurs', { n: e.tt[t] }) : part(e, t) + ' %' });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      var s = seuils(L), q = part(e, e.eq[moi]);
      return (gagne ? 1 : 0) | (q >= s[0] ? 2 : 0) | (q >= s[1] ? 4 : 0);
    },
    defis: function (L) {
      var s = seuils(L), cle = L.eq ? 'defi.partEquipe' : 'defi.part';
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T(cle, { n: s[0] }), T(cle, { n: s[1] })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return qui + ' · ' + T('jardin.' + O.JARDINS[L.j]) + ' · ' + F.duree(L.d * 1000);
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.fleurs'), F.nombre(e.np[moi])]];
      if (e.fl & O.F_BOUCLE) { l.push([T('st.boucles'), F.nombre(e.nl[moi])]); l.push([T('st.grande'), F.nombre(e.mx[moi])]); }
      if (e.fl & O.F_BONUS) l.push([T('st.bonus'), F.nombre(e.nr[moi])]);
      if (e.nv[moi]) l.push([T('st.volees'), F.nombre(e.nv[moi])]);
      l.push([T(e.nt < e.n ? 'st.partEquipe' : 'st.part'), part(e, e.eq[moi]) + ' %']);
      return l;
    },
    record: function (e, moi) { return e.np[moi] | 0; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur.
    apercu: function (n) {
      var graine = [0, 20261217, 7310, 99173][n] || 1;
      if (n === 1) return { graine: graine, ticks: O.PREPARATION + 240, config: { niv: 9, camps: 4, ctl: [0, 1, 1, 1] } };
      var mode = n === 2 ? 'chacun8' : 'equipes';
      return { graine: graine, ticks: O.PREPARATION + (n === 2 ? 330 : 310), config: TR.configMode(SIM, { mode: mode, niveau: 2 }, 1, graine) };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
