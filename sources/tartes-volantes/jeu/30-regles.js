/*
 * 30-regles (Tartes Volantes) : ce que l'enveloppe commune demande au jeu — bouton de la poêle, croix à huit
 * directions tournée selon la caméra, pseudos au-dessus des marmitons, toques de chaque équipe, entracte,
 * sons et effets des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM;
  var SORTES = ['tarte', 'tomate', 'pois', 'tarte'];
  var TEINTES = [0xfff6e6, 0xe8283c, 0x6fd14a, 0xfff6e6];

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  // Toques des marmitons encore debout d'une équipe.
  function toques(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (O.debout(e, c) && e.eq[c] === t) n += e.to[c]; return n; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Gouttes là où se trouve un marmiton de la simulation.
  function gouttes(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 1.2, e.py[c] / 1000, couleur, n, force, duree, 6);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranMarmiton(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }

  // Bouton de la poêle : une poêle ronde, son manche, et deux traits du coup.
  var POELE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9.2" cy="13.6" r="7.1" fill="currentColor"/><path d="M14.6 8.6 21.6 2.9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/><path d="M2.4 5.2c1.3-1.6 3.1-2.6 5.2-2.9M5 7.4c.7-.9 1.7-1.5 2.8-1.7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  F.regles = {
    actions: [
      { id: 'poele', cle: 'action.poele', svg: POELE, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'majeure', tempo: 104, base: 261.63, timbre: 'triangle' },
      jeu: { gamme: 'majeure', tempo: 140, base: 293.66, timbre: 'square' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Éclaboussure : un « splatch » mou.
      splat: function (o, x) { x.bruit(0.22, 0.24, 'lowpass', 2200, 260); x.note('sine', 240, 80, 0.16, 0.07); },
      // Poêle qui renvoie : un « bong » métallique qui sonne.
      poele: function (o, x) { x.bruit(0.05, 0.12, 'highpass', 2500, 6000); x.note('triangle', 1320, 1290, 0.42, 0.08); x.note('sine', 2650, 2600, 0.3, 0.035, 0.01); x.note('square', 660, 640, 0.08, 0.035); },
      // Coup de poêle dans le vide : un souffle.
      souffle: function (o, x) { x.bruit(0.15, 0.07, 'bandpass', 500, 2600); },
      // Bras-cuillère qui lance une tarte : « boïng ».
      catapulte: function (o, x) { x.note('sine', 170, 520, 0.2, 0.06); x.bruit(0.1, 0.05, 'bandpass', 900, 1800); },
      // Tourniquet à tomates : un « plop ».
      tomate: function (o, x) { x.note('square', 240, 110, 0.07, 0.045); x.bruit(0.07, 0.07, 'lowpass', 1400, 400); },
      // Canon à petits pois : une rafale de petits « pip ».
      pois: function (o, x) { for (var i = 0; i < 5; i++) x.note('sine', 980 + i * 70, 620, 0.04, 0.035, i * 0.028); },
      // Une machine me vise : deux bips.
      alerte: function (o, x) { x.note('square', 1040, 1040, 0.05, 0.035); x.note('square', 1240, 1240, 0.06, 0.035, 0.1); },
      // Une toque qui s'envole.
      toque: function (o, x) { x.note('triangle', 700, 320, 0.26, 0.06); },
    },

    // La caméra regarde la cuisine depuis le côté du départ du joueur : « vers le haut de l'écran », c'est vers
    // le centre. On tourne donc la direction des flèches dans le repère de la simulation : droite de
    // l'écran = (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    // Poêle : pendant la manche, debout, recharge finie.
    action: function (id, e, M) {
      var moi = M.moi;
      if (id !== 'poele' || e.ph !== 1 || !O.debout(e, moi) || e.pr[moi] > e.k + 1) return null;
      return [2];
    },

    // Haut de l'écran : toques de chaque équipe (à la fin de la manche : celles qu'elle a gardées).
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.ph === 0 || e.ph === 1 ? toques(e, t) : e.rb[t];
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: e.ph === 1 && e.bt[t] <= 0 };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], n = O.debout(e, moi) || e.ph !== 1 ? e.to[moi] : 0;
      var note = e.ph === 1 && !O.debout(e, moi) ? T('hud.sorti') : e.nm > 1 ? T('hud.toques', { n: n }) + ' · ' + T('hud.points', { n: e.pt[t] }) : T('hud.toques', { n: n });
      return { valeur: String(n), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rp[b] - e.rp[a] || e.rb[b] - e.rb[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T('ent.detail', { t: e.rb[t], total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.ALLUME) {
        // a : machine, b : sorte, c : marmiton visé.
        if (c === moi) {
          sonLimite('alerte', 300);
          if (!vu('vise.' + b)) F.jeu.coach(T('conseil.' + SORTES[b]), 5200);
        }
      } else if (type === EV.TIR) {
        sonLimite(['catapulte', 'tomate', 'pois'][b], 110);
        S.emettre(e.mx[a] / 1000, 1.9, e.my[a] / 1000, 0xffffff, 4, 0.6, 0.4, 1);
      } else if (type === EV.RENVOI) {
        // a : celui qui renvoie, b : sorte, c : l'adversaire visé (−1 : personne dans l'axe).
        gouttes(e, a, 0xfff3a8, a === moi ? 12 : 7, 1.1, 0.4, 1.5);
        S.rond(e.px[a], e.py[a], 0xffffff, 1);
        if (a === moi) {
          F.jouerSon('poele'); F.vibrer(25);
          popSur(e, a, T('pop.renvoi'), 'gros');
          if (!vu('renvoiFait')) F.jeu.coach(T('conseil.renvoi'), 4800);
        } else {
          sonLimite('poele', 120);
          if (c === moi && !vu('renvoiSubi')) F.jeu.coach(T('conseil.renvoiSubi'), 4800);
        }
      } else if (type === EV.TOUCHE) {
        // a : touché, b : celui qui l'a renvoyé (−1 : une machine), c : sorte.
        gouttes(e, a, TEINTES[c], 16, 1.4, 0.55, 1.3);
        S.rond(e.px[a], e.py[a], F.couleur(e, a), 0.9);
        if (a === moi) {
          F.jouerSon('splat'); F.vibrer(80); S.secouer(0.3);
          if (e.to[a] > 0) { F.jouerSon('toque'); if (!vu('touche')) F.jeu.coach(T('conseil.touche'), 4800); }
        } else { sonLimite('splat', 110); if (e.to[a] > 0) sonLimite('toque', 160); }
        if (b === moi) {
          popSur(e, a, T('pop.touche'), 'gros'); F.jouerSon('pop', { h: 3 });
          if (!vu('credit')) F.jeu.coach(T('conseil.credit'), 4800);
        }
      } else if (type === EV.ELIMINE) {
        // a : marmiton sans toque, b : celui qui l'a renvoyé (−1 : une machine).
        S.acclamer(0.75, 1.4, b >= 0 ? F.couleur(e, b) : undefined);
        if (a === moi) {
          F.jouerSon('elimine'); F.vibrer(120);
          F.jeu.annonce(T('hud.sorti'), { ms: 1600 });
          if (!vu('sorti')) F.jeu.coach(T('conseil.sorti'), 5200);
        } else {
          sonLimite('elimine', 300);
          if (b === moi) popSur(e, a, T('pop.sorti'), 'gros');
        }
      } else if (type === EV.ECRASE) {
        // a, b : où ; c : sorte + 8 × endroit (0 carrelage, 1 meuble, 2 comptoir du bord).
        S.eclabousser(e, a, b, c & 7, c >> 3);
        sonLimite('splat', 120);
      } else if (type === EV.POELE) {
        if (a === moi) F.jouerSon('souffle');
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.BORD) {
        S.acclamer(0.5, 1.0, F.couleur(e, a));
        if (a === moi) F.jouerSon('saut');
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('manche');
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_POIS) && !vu('aidePois')) return T('aide.pois');
      if ((e.fl & O.F_TOMATE) && !vu('aideTomate')) return T('aide.tomate');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis toques gardées, puis temps passé avec
    // ses toques, puis toques prises par des renvois : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.toques', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('bilan.toques', { n: e.tt[t] }) : T('bilan.prises', { n: O.prises(e, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.to[moi] >= L.a ? 2 : 0) | (e.nr[moi] >= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.toques', { n: L.a }), T('defi.renvois', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if (L.fl === O.F_TARTE) l.push(T('info.tartes'));
      else if (L.fl !== O.F_TOUT) l.push(T('info.tartesTomates'));
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      return [
        [T('st.toques'), F.nombre(e.to[moi])],
        [T('st.renvois'), F.nombre(e.nr[moi])],
        [T('st.prises'), F.nombre(e.nh[moi])],
        [T('st.perdues'), F.nombre(e.nk[moi])],
        [T('st.poeles'), F.nombre(e.np[moi])],
      ];
    },
    record: function (e, moi) { return e.nr[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/sim.mjs apercus) : projectiles en vol, machines allumées, marmitons bien répartis.
    apercu: function (n) {
      var A = [null,
        { graine: 34, ticks: O.PREPARATION + 490, config: { niv: 5, camps: 4, ctl: [0, 1, 1, 1] } },
        { graine: 25, ticks: O.PREPARATION + 310, mode: 'equipes' },
        { graine: 28, ticks: O.PREPARATION + 184, mode: 'chacun8' }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      if (A.mode) A.config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine);
      return { graine: A.graine, ticks: A.ticks, config: A.config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
