/*
 * 30-regles (Pyramide Mouvante) : ce que l'enveloppe commune demande au jeu — bouton Charger, croix à huit
 * directions tournée selon la caméra, pseudos au-dessus des explorateurs, scarabées de chaque équipe,
 * entracte, sons et effets des évènements (murs qui grondent puis coulissent, dalle, passages secrets),
 * conseils, étoiles et défis de la carrière, bilan, images du jeu.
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
  // Scarabées d'une équipe pendant la manche (ceux de ses explorateurs s'additionnent), puis à sa fin.
  function tenus(e, t) { return e.ph === 0 || e.ph === 1 ? O.scarabeesEquipe(e, t) : e.rb[t]; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Éclats là où se trouve un explorateur de la simulation.
  function eclats(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 0.9, e.py[c] / 1000, couleur, n, force, duree, 5);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }

  // Bouton Charger : une épaule lancée et trois traits de vitesse.
  var CHARGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 7.5h6M.8 12h6.4M1.5 16.5h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10.2 4.2c4.3-.9 9.6 1.6 11.3 6.6.5 1.4-.4 2.7-1.8 2.7h-3.1l1.7 5.7c.2.8-.7 1.4-1.4.9l-6.2-4.6c-1.6-1.2-2.4-3.1-2.1-5.1z" fill="currentColor"/></svg>';

  F.regles = {
    actions: [
      { id: 'charge', cle: 'action.charge', svg: CHARGE, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    manetteRonde: false,
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 76, base: 196, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 120, base: 175, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Ruée : un souffle qui monte.
      charge: function (o, x) { x.bruit(0.24, 0.13, 'bandpass', 500, 2600); x.note('sawtooth', 130, 380, 0.16, 0.04); },
      // Bousculade qui fait culbuter : un choc mat, puis des pièces qui tintent en tombant.
      choc: function (o, x) {
        x.bruit(0.18, 0.22, 'lowpass', 1100, 180); x.note('square', 170, 70, 0.16, 0.08);
        for (var i = 0; i < 3; i++) x.note('triangle', 1900 - i * 260, 1700 - i * 260, 0.09, 0.06, 0.1 + i * 0.07);
      },
      // Scarabée ramassé : une note claire, un peu plus haute à chaque scarabée porté (o.n).
      scarabee: function (o, x) {
        var h = Math.pow(1.03, Math.min(12, (o && o.n) || 0));
        x.note('sine', 990 * h, 1480 * h, 0.12, 0.1); x.note('triangle', 1980 * h, 1980 * h, 0.14, 0.04, 0.06);
      },
      // Grondement : les murs mobiles vont coulisser.
      gronde: function (o, x) { x.bruit(0.9, 0.16, 'lowpass', 220, 90); x.note('sawtooth', 52, 44, 0.9, 0.05); },
      // Les murs glissent : pierre qui frotte.
      glisse: function (o, x) { x.bruit(0.7, 0.12, 'bandpass', 380, 160); x.bruit(0.5, 0.05, 'highpass', 2400, 1200, 0.1); },
      // Dalle du soleil : un coup de gong et tout le labyrinthe qui gronde.
      dalle: function (o, x) {
        x.note('sine', 110, 104, 1.4, 0.16); x.note('sine', 277, 270, 1.0, 0.07); x.note('triangle', 554, 540, 0.7, 0.04);
        x.bruit(1.1, 0.14, 'lowpass', 300, 80, 0.15);
      },
      // La dalle est remontée.
      prete: function (o, x) { x.note('sine', 784, 784, 0.12, 0.05); x.note('sine', 1175, 1175, 0.18, 0.05, 0.1); },
      // Passage secret : un souffle d'air qui tourne.
      trappe: function (o, x) { x.bruit(0.45, 0.14, 'bandpass', 600, 2400); x.note('sine', 300, 900, 0.3, 0.06); x.note('sine', 900, 450, 0.25, 0.05, 0.22); },
      // Scarabée qui retombe au sol.
      tinte: function (o, x) { x.note('triangle', 2200, 2000, 0.06, 0.04); },
    },

    // La caméra regarde la salle depuis le côté du départ du joueur : « vers le haut de l'écran », c'est vers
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
    // Charger : pas avant que le niveau la permette, ni pendant une culbute, une ruée ou la recharge.
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id !== 'charge' || e.ph !== 1 || !(e.fl & O.F_CHARGE)) return null;
      if (e.cr[moi] > k || e.cu[moi] > k || e.ch[moi] > k) return null;
      return [2];
    },

    // Haut de l'écran : scarabées de chaque équipe.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        return { couleur: F.couleurEquipe(t), texte: String(tenus(e, t)), moi: t === moi, hors: false };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], n = tenus(e, t), note;
      if (e.nt < e.n) note = T('hud.surToi', { n: e.sc[moi] });
      else if (e.nm > 1) note = T('hud.points', { n: e.pt[t] });
      else note = T('hud.scarabees');
      return { valeur: String(n), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T('ent.detail', { p: e.rb[t], total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.CHARGE) {
        eclats(e, a, F.couleur(e, a), a === moi ? 8 : 4, 0.7, 0.35, 0.6);
        if (a === moi) { F.jouerSon('charge'); F.vibrer(14); }
        else sonLimite('charge', 160);
      } else if (type === EV.CHOC) {
        // Bousculé : il culbute et lâche ses scarabées (c : combien), qui s'éparpillent autour de lui.
        eclats(e, b, 0xfff3a8, 12, 1.3, 0.5, 1.0);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.12 : 0.32); }
        else sonLimite('choc', 140);
        if (a === moi) {
          popSur(e, b, c ? T('pop.lache', { n: c }) : T('pop.choc'), c ? 'gros' : '');
          if (c && !vu('volFait')) F.jeu.coach(T('conseil.vol'), 4500);
          else if (!vu('chargeFaite')) F.jeu.coach(T('conseil.chargeFaite'), 3800);
        } else if (b === moi) {
          if (c) popSur(e, b, T('pop.lache', { n: c }), 'gros');
          if (c && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 4500);
        }
      } else if (type === EV.DOUBLE) {
        eclats(e, a, 0xfff3a8, 8, 1.1, 0.45, 1.0); eclats(e, b, 0xfff3a8, 8, 1.1, 0.45, 1.0);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else sonLimite('choc', 140);
      } else if (type === EV.PRIS) {
        // a : qui ramasse, b : place du scarabée, c : ses scarabées après.
        S.emettre(e.sx[b] / 1000, 0.35, e.sy[b] / 1000, 0xffd24a, a === moi ? 7 : 3, 0.9, 0.4, 4);
        if (a === moi) {
          F.jouerSon('scarabee', { n: c }); F.vibrer(12);
          popSur(e, a, T('pop.plus'), 'gros');
          if (!vu('prisFait')) F.jeu.coach(T('conseil.pris'), 4500);
        } else sonLimite('tinte', 90);
      } else if (type === EV.APPARU) {
        sonLimite('apparu', 400);
      } else if (type === EV.POSE) {
        sonLimite('tinte', 60);
      } else if (type === EV.ANNONCE) {
        // Un groupe de murs va coulisser dans une seconde : grondement, poussière, rainures qui battent.
        F.jouerSon('gronde'); S.secouer(0.05);
        if (!vu('mursVus')) F.jeu.coach(T('conseil.murs'), 4800);
      } else if (type === EV.GLISSE) {
        F.jouerSon('glisse'); S.secouer(a < 0 ? 0.2 : 0.07);
      } else if (type === EV.DALLE) {
        F.jouerSon('dalle'); F.vibrer(40); S.secouer(0.28);
        S.onde(0, 0, 0xffd24a, 3.2);
        S.emettre(0, 0.3, 0, 0xffd24a, 16, 1.6, 0.6, 3);
        F.jeu.annonce(T('hud.toutBouge'), { ms: 1300 });
        if (a === moi && !vu('dalleFaite')) F.jeu.coach(T('conseil.dalle'), 4800);
      } else if (type === EV.DALLE_PRETE) {
        sonLimite('prete', 500);
      } else if (type === EV.PASSAGE) {
        // a : qui passe, b : trappe d'entrée, c : trappe de sortie.
        S.flashTrappe(b); S.flashTrappe(c);
        var L = O.lab(e), q = L.pas[c];
        S.onde(q[0] * O.CELLULE, q[1] * O.CELLULE, 0xd27bff, 1.0);
        if (a === moi) { F.jouerSon('trappe'); F.vibrer(18); if (!vu('passageFait')) F.jeu.coach(T('conseil.passage'), 4500); }
        else sonLimite('trappe', 300);
      } else if (type === EV.DEBOUT) {
        if (a === moi && e.cr[moi] > e.k && !vu('etourdi')) F.jeu.coach(T('conseil.etourdi'), 3800);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('manche');
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_PASSAGES) && !vu('aidePassages')) return T('aide.passages');
      if ((e.fl & O.F_DALLE) && !vu('aideDalle')) return T('aide.dalle');
      if ((e.fl & O.F_MURS) && !vu('aideMurs')) return T('aide.murs');
      if ((e.fl & O.F_CHARGE) && !vu('aideCharge')) return T('aide.charge');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (points des manches, puis scarabées, puis scarabées
    // ramassés : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.scarabees', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('bilan.scarabees', { n: e.tt[t] }) : T('bilan.ramasses', { n: O.ramasses(e, t) }) });
      }
      return r;
    },
    // Étoiles : la victoire ; a scarabées ramassés ; b adversaires bousculés (au niveau 1, sans la ruée :
    // gagner avec m scarabées d'avance).
    etoiles: function (e, moi, L, gagne) {
      var trois;
      if (L.m) {
        var t = e.eq[moi], second = 0;
        for (var u = 0; u < e.nt; u++) if (u !== t && e.tt[u] > second) second = e.tt[u];
        trois = gagne && e.tt[t] - second >= L.m;
      } else trois = e.nh[moi] >= L.b;
      return (gagne ? 1 : 0) | (e.pkt[moi] >= L.a ? 2 : 0) | (trois ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.ramasser', { n: L.a }),
        L.m ? T('defi.avance', { n: L.m }) : T('defi.bousculer', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = L.n === 2 ? T('info.duel') : T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.scarabees'), F.nombre(e.tt[e.eq[moi]])], [T('st.ramasses'), F.nombre(e.pkt[moi])]];
      if (e.fl & O.F_CHARGE) {
        l.push([T('st.charges'), F.nombre(e.nb[moi])]);
        l.push([T('st.bouscules'), F.nombre(e.nh[moi])]);
        l.push([T('st.lache'), F.nombre(e.nl[moi])]);
      }
      if (e.fl & O.F_DALLE) l.push([T('st.dalle'), F.nombre(e.nd[moi])]);
      if (e.fl & O.F_PASSAGES) l.push([T('st.passages'), F.nombre(e.np[moi])]);
      return l;
    },
    record: function (e, moi) { return e.pkt[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés par « outils/sim.mjs apercus » :
    // beaucoup de scarabées au sol, le joueur en porte, un groupe de murs annoncé.
    apercu: function (n) {
      var A = [null,
        { graine: 3, ticks: 0, niv: 4 },
        { graine: 5, ticks: 0, niv: 9 },
        { graine: 7, ticks: 0, niv: 16 }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      var config;
      if (A.niv) { var L = O.NIVEAUX[A.niv - 1]; config = { niv: A.niv, camps: L.n, ctl: L.eq ? L.eq.map(function (x, c) { return c ? 1 : 3; }) : Array.apply(null, Array(L.n)).map(function (x, c) { return c ? 1 : 3; }) }; }
      else config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine);
      return { graine: A.graine, ticks: A.ticks, config: config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
