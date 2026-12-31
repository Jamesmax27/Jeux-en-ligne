/*
 * 30-regles (Cristaux à la Chaîne) : ce que l'enveloppe commune demande au jeu — bouton du coup d'épaule,
 * croix à huit directions tournée selon la caméra, pseudos au-dessus des mineurs, points de chaque équipe,
 * entracte, sons et effets des évènements (cristal pris, roche piège, bousculade), conseils, étoiles et défis
 * de la carrière, bilan, images du jeu.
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
  function niveau(e) { return e.niv ? O.NIVEAUX[e.niv - 1] : null; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Éclats là où se trouve un mineur de la simulation.
  function eclats(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 0.9, e.py[c] / 1000, couleur, n, force, duree, 5);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranMineur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }

  // Bouton du coup d'épaule : une épaule lancée et trois traits de vitesse.
  var CHARGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 7.5h6M.8 12h6.4M1.5 16.5h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10.2 4.2c4.3-.9 9.6 1.6 11.3 6.6.5 1.4-.4 2.7-1.8 2.7h-3.1l1.7 5.7c.2.8-.7 1.4-1.4.9l-6.2-4.6c-1.6-1.2-2.4-3.1-2.1-5.1z" fill="currentColor"/></svg>';

  // Couleur des éclats d'un cristal pris, selon sa taille.
  function couleurCristal(t) { return F.decor.COULEURS_CRISTAL[t] || 0xffffff; }

  F.regles = {
    actions: [
      { id: 'charge', cle: 'action.charge', svg: CHARGE, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 76, base: 196, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 128, base: 174.6, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Coup d'épaule : un souffle qui monte.
      charge: function (o, x) { x.bruit(0.24, 0.13, 'bandpass', 500, 2600); x.note('sawtooth', 130, 380, 0.16, 0.04); },
      // Bousculade qui renverse : un choc mat et une petite note qui tombe.
      choc: function (o, x) { x.bruit(0.18, 0.22, 'lowpass', 1100, 180); x.note('square', 170, 70, 0.16, 0.08); x.note('sine', 900, 1300, 0.12, 0.05, 0.12); },
      // Cristal attrapé : un tintement clair, plus aigu et plus riche quand le cristal est gros.
      cristal: function (o, x) {
        var t = (o && o.t) || 1, f = [0, 1320, 990, 740][t];
        x.note('sine', f, f * 1.5, 0.12, 0.11);
        x.note('triangle', f * 2, f * 2, 0.18, 0.05, 0.06);
        if (t >= 2) x.note('sine', f * 1.5, f * 2, 0.2, 0.07, 0.12);
        if (t >= 3) { x.note('sine', f * 3, f * 3, 0.3, 0.04, 0.2); x.bruit(0.3, 0.03, 'highpass', 6000, 9000, 0.05); }
      },
      // Roche piège : un craquement d'étincelles et une note qui s'effondre.
      piege: function (o, x) { x.bruit(0.32, 0.2, 'highpass', 1800, 4500); x.bruit(0.22, 0.16, 'lowpass', 600, 120); x.note('sawtooth', 300, 90, 0.3, 0.07); },
      // Une roche piège part dans un wagonnet : un petit crépitement.
      crepite: function (o, x) { x.bruit(0.12, 0.04, 'highpass', 3000, 6000); x.bruit(0.08, 0.03, 'highpass', 2500, 5000, 0.09); },
      // Un wagonnet part : un roulement sourd.
      wagon: function (o, x) { x.bruit(0.4, 0.035, 'lowpass', 260, 90); },
    },

    // La caméra regarde la mine depuis le côté où les wagonnets du joueur arrivent du haut de l'écran.
    // On tourne donc la direction des flèches dans le repère de la simulation : droite de l'écran = (uy, −ux),
    // bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    // Coup d'épaule : seulement quand il est en jeu, debout, hors de la recharge.
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id !== 'charge' || e.ph !== 1 || !(e.fl & O.F_CHARGE)) return null;
      if (e.cr[moi] > k || e.cu[moi] > k || e.et[moi] > k || e.ch[moi] > k) return null;
      return [2];
    },

    // Haut de l'écran : points de chaque équipe dans la manche.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.ph === 0 || e.ph === 1 ? e.ms[t] : e.rb[t];
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: false };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], L = niveau(e), note;
      if (L) note = T('hud.objectif', { n: e.pm[moi], a: L.a });
      else if (e.nm > 1) note = T('hud.trophees', { n: e.pt[t] });
      else note = T('hud.toi', { n: e.pm[moi] });
      return { valeur: String(e.ms[t]), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rp[b] - e.rp[a] || e.rb[b] - e.rb[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T('ent.detail', { p: e.rb[t], total: e.pt[t] }),
            valeur: T('ent.trophees', { n: e.rp[t] }), moi: t === moi };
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
        // Coup d'épaule : le mineur touché fait une culbute.
        eclats(e, b, 0xeaf6ff, 12, 1.3, 0.5, 1.0);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.12 : 0.32); }
        else sonLimite('choc', 140);
        if (a === moi) {
          popSur(e, b, T('pop.choc'));
          if (!vu('chargeFaite')) F.jeu.coach(T('conseil.chargeFaite'), 3800);
        } else if (b === moi && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 4500);
      } else if (type === EV.DOUBLE) {
        eclats(e, a, 0xeaf6ff, 8, 1.1, 0.45, 1.0); eclats(e, b, 0xeaf6ff, 8, 1.1, 0.45, 1.0);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else sonLimite('choc', 140);
      } else if (type === EV.PRIS) {
        // a : qui le prend ; b : taille du cristal (1 à 3) ; c : voie × 16 + wagonnet.
        S.prise(e, a, b, c);
        if (a === moi) {
          F.jouerSon('cristal', { t: b }); F.vibrer(b === 3 ? 30 : 12);
          popSur(e, a, T('pop.plus', { n: O.VALEUR[b] }), b === 3 ? 'gros' : '');
          if (b === 3 && !vu('grosPris')) F.jeu.coach(T('conseil.gros'), 4200);
          else if (!vu('prisFait')) F.jeu.coach(T('conseil.pris'), 4200);
        } else sonLimite('apparu', 220);
      } else if (type === EV.PIEGE) {
        // a : qui touche la roche ; b : points perdus ; c : voie × 16 + wagonnet.
        S.piege(e, a, c);
        if (a === moi) {
          F.jouerSon('piege'); F.vibrer(80); S.secouer(0.3);
          popSur(e, a, b > 0 ? T('pop.moins', { n: b }) : T('pop.aie'), 'gros');
          if (!vu('piegeTouche')) F.jeu.coach(T('conseil.piege'), 4800);
        } else sonLimite('piege', 300);
      } else if (type === EV.DEPART) {
        // a : ce que porte le wagonnet ; une roche piège crépite en partant.
        if (a === O.PIEGE) sonLimite('crepite', 450);
        else sonLimite('wagon', 900);
      } else if (type === EV.DEBOUT) {
        if (a === moi && e.cr[moi] > e.k && !vu('etourdi')) F.jeu.coach(T('conseil.etourdi'), 3800);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_PIEGE) && !vu('aidePiege')) return T('aide.piege');
      if ((e.fl & O.F_CHARGE) && !vu('aideCharge')) return T('aide.charge');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis points de toutes les manches, puis gros
    // cristaux, puis le moins de roches pièges : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.trophees', { n: e.pt[t] }) : T('bilan.points', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('bilan.points', { n: e.tt[t] }) : T('bilan.cristaux', { n: O.somme(e, e.nk, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      var troisieme = L.b !== undefined ? e.np[moi] <= L.b : e.ng[moi] >= L.g;
      return (gagne ? 1 : 0) | (e.sc[moi] >= L.a ? 2 : 0) | (troisieme ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.points', { n: L.a }),
        L.b !== undefined ? T('defi.roches', { n: L.b }) : T('defi.gros', { n: L.g })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = L.n === 2 ? T('info.duel') : T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if (L.fl & O.F_PIEGE) l.push(T('info.pieges'));
      if (L.fl & O.F_CHARGE) l.push(T('info.charge'));
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.points'), F.nombre(e.sc[moi])], [T('st.cristaux'), F.nombre(e.nk[moi])], [T('st.gros'), F.nombre(e.ng[moi])]];
      if (e.fl & O.F_PIEGE) l.push([T('st.roches'), F.nombre(e.np[moi])]);
      if (e.fl & O.F_CHARGE) { l.push([T('st.charges'), F.nombre(e.nb[moi])]); l.push([T('st.renverses'), F.nombre(e.nh[moi])]); }
      return l;
    },
    record: function (e, moi) { return e.sc[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés par outils/sim.mjs apercus :
    // le plus de cristaux en route près du joueur, avec une roche piège.
    apercu: function (n) {
      var A = [null,
        { graine: 10, ticks: 611, config: { niv: 3, camps: 2, ctl: [0, 1] } },
        { graine: 1, ticks: 591, config: { mode: 'chacun8', camps: 8, ctl: [0, 2, 2, 2, 2, 2, 2, 2], carte: 'trieuse' } },
        { graine: 5, ticks: 886, config: { mode: 'equipes', camps: 8, ctl: [0, 2, 2, 2, 2, 2, 2, 2], carte: 'entonnoirs' } }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, config: TR.configMode(SIM, { mode: 'chacun4', niveau: 2 }, 1, 1) };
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
