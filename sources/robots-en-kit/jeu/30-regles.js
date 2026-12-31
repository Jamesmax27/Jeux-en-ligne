/*
 * 30-regles (Robots en Kit) : ce que l'enveloppe commune demande au jeu — boutons Prendre / Poser et Charger,
 * croix à huit directions tournée selon la caméra, pseudos au-dessus des mécaniciens, points de chaque équipe,
 * entracte, sons et effets des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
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
  // Étincelles là où se trouve un mécanicien de la simulation.
  function etincelles(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 0.9, e.py[c] / 1000, couleur, n, force, duree, 5);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }
  function popEtabli(e, t, texte, classe) {
    var p = F.scene.ecranEtabli(e, t);
    if (p) F.jeu.pop(p.x, p.y, texte, classe);
  }

  // Bouton Prendre / Poser : une pince qui tient un engrenage.
  var GESTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 1.5h7.6v4.2l2.6 3.4v5.6h-2.7v-4.6l-1.6-2H9.9l-1.6 2v4.6H5.6V9.1l2.6-3.4z" fill="currentColor"/><path d="M12 13.2l1 .1.4 1.2 1 .5 1.1-.6.8.8-.6 1.1.5 1 1.2.4v1.2l-1.2.4-.5 1 .6 1.1-.8.8-1.1-.6-1 .5-.4 1.2h-1.2l-.4-1.2-1-.5-1.1.6-.8-.8.6-1.1-.5-1-1.2-.4v-1.2l1.2-.4.5-1-.6-1.1.8-.8 1.1.6 1-.5.4-1.2z" fill="currentColor"/><circle cx="12" cy="18.9" r="1.4" fill="#fff"/></svg>';
  // Bouton de la charge : une épaule lancée et trois traits de vitesse.
  var CHARGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 7.5h6M.8 12h6.4M1.5 16.5h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10.2 4.2c4.3-.9 9.6 1.6 11.3 6.6.5 1.4-.4 2.7-1.8 2.7h-3.1l1.7 5.7c.2.8-.7 1.4-1.4.9l-6.2-4.6c-1.6-1.2-2.4-3.1-2.1-5.1z" fill="currentColor"/></svg>';

  F.regles = {
    // Prendre / Poser d'abord : le plus utilisé, tout à droite (écran couché) ou en bas (téléphone droit).
    actions: [
      { id: 'geste', cle: 'action.geste', svg: GESTE, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE'] },
      { id: 'charge', cle: 'action.charge', svg: CHARGE, touches: ['KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 84, base: 220, timbre: 'triangle' },
      jeu: { gamme: 'nuit', tempo: 128, base: 196, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Pièce prise dans un bac : un petit clic métallique.
      prendre: function (o, x) { x.note('square', 880, 660, 0.05, 0.05); x.bruit(0.06, 0.06, 'highpass', 3000, 6000); },
      // Pièce posée sur l'établi : un clac et une note claire.
      pose: function (o, x) { var h = (o && o.h) || 1; x.bruit(0.08, 0.12, 'bandpass', 1800, 900); x.note('triangle', 660 * h, 990 * h, 0.16, 0.08, 0.03); },
      // Commande terminée : le robot s'allume (arpège qui monte).
      reussi: function (o, x) { [523, 659, 784, 1047].forEach(function (f, i) { x.note('triangle', f, f, 0.16, 0.09, i * 0.08); }); x.bruit(0.4, 0.05, 'highpass', 4000, 9000, 0.25); },
      // Commande ratée : le robot s'effondre (bourdon qui descend, ferraille).
      rate: function (o, x) { x.note('sawtooth', 220, 70, 0.45, 0.08); x.bruit(0.35, 0.12, 'lowpass', 1600, 200, 0.05); },
      // Nouvelle commande montrée : deux tintements.
      commande: function (o, x) { x.note('sine', 1320, 1320, 0.12, 0.06); x.note('sine', 1760, 1760, 0.18, 0.06, 0.11); },
      // Pièce lâchée : un choc mat.
      lache: function (o, x) { x.bruit(0.12, 0.13, 'lowpass', 900, 200); x.note('square', 140, 90, 0.08, 0.05); },
      // Ruée d'épaule : un souffle qui monte.
      charge: function (o, x) { x.bruit(0.24, 0.13, 'bandpass', 500, 2600); x.note('sawtooth', 130, 380, 0.16, 0.04); },
      // Coup d'épaule qui renverse : un choc mat et une petite note qui tombe.
      choc: function (o, x) { x.bruit(0.18, 0.22, 'lowpass', 1100, 180); x.note('square', 170, 70, 0.16, 0.08); x.note('sine', 900, 1300, 0.12, 0.05, 0.12); },
    },

    // La caméra regarde l'atelier depuis le mur de l'établi du joueur : « vers le haut de l'écran », c'est vers
    // le milieu. On tourne la direction des flèches dans le repère de la simulation : droite de l'écran =
    // (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    // Prendre / Poser : à tout moment de la manche, sauf pendant une culbute ou une charge. Charger : les mains
    // vides, hors culbute, charge et recharge.
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (e.ph !== 1 || moi < 0) return null;
      if (e.cu[moi] > k || e.ch[moi] > k) return null;
      if (id === 'geste') return [3];
      if (id === 'charge') { if (e.pk[moi] >= 0 || e.cr[moi] > k) return null; return [2]; }
      return null;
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
      var t = e.eq[M.moi], n = e.ms[t];
      return { valeur: String(n), note: e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.marques', { n: n }) };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return -O.devantManche(e, a, b) || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          // À égalité de points, ce qui départage (bonnes pièces posées) est montré aux équipes concernées.
          var egal = l.some(function (u) { return u !== t && e.rb[u] === e.rb[t]; });
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: egal ? T('ent.detailEgal', { p: e.rb[t], j: e.mp[t], total: e.pt[t] }) : T('ent.detail', { p: e.rb[t], total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene, equipe = moi >= 0 ? e.eq[moi] : -1;
      if (type === EV.PREND) {
        // c : 0 dans un bac, 1 ramassée au sol, 2 échangée contre la sienne.
        etincelles(e, a, F.pieces.COULEURS[b], a === moi ? 7 : 3, 0.6, 0.35, 1.2);
        if (a === moi) {
          F.jouerSon('prendre'); F.vibrer(12);
          if (c === 2 && !vu('echangeVu')) F.jeu.coach(T('conseil.echange'), 4200);
          else if (!vu('prisVu')) F.jeu.coach(T('conseil.pris'), 4500);
        } else sonLimite('prendre', 120);
      } else if (type === EV.REPOSE) {
        if (a === moi) F.jouerSon('prendre', { h: 0.8 });
      } else if (type === EV.LACHE) {
        if (a === moi) { F.jouerSon('lache'); if (!vu('lacheVu')) F.jeu.coach(T('conseil.lache'), 4200); }
        else sonLimite('lache', 160);
      } else if (type === EV.POSE) {
        // c : équipe de l'établi.
        S.poseEtabli(e, c, F.pieces.COULEURS[b]);
        if (c === equipe) {
          F.jouerSon('pose', { h: 1 + 0.12 * e.bn[c] });
          if (a === moi) { F.vibrer(20); popSur(e, a, T('pop.juste')); if (!vu('poseVu')) F.jeu.coach(T('conseil.pose'), 4500); }
        } else sonLimite('pose', 200, { h: 0.8 });
      } else if (type === EV.REFUS) {
        if (a === moi) { F.jouerSon('bloque'); popSur(e, a, T('pop.deja')); if (!vu('refusVu')) F.jeu.coach(T('conseil.refus'), 4200); }
      } else if (type === EV.REUSSI) {
        // a : équipe, b : points, c : qui a posé la dernière pièce.
        S.robotFini(e, a);
        if (a === equipe) {
          F.jouerSon('reussi'); F.vibrer(45);
          popEtabli(e, a, T('pop.reussi', { n: b }), 'gros');
          if (!vu('reussiVu')) F.jeu.coach(T('conseil.reussi'), 4500);
        } else sonLimite('reussi', 400, {});
      } else if (type === EV.RATE) {
        S.robotRate(e, a);
        if (a === equipe) {
          F.jouerSon('rate'); F.vibrer(80); S.secouer(0.12);
          popEtabli(e, a, T('pop.rate'), 'gros');
          if (!vu('rateVu')) F.jeu.coach(T('conseil.rate'), 5200);
        } else sonLimite('rate', 400);
      } else if (type === EV.COMMANDE) {
        // a : équipe, b : numéro de la commande (la première arrive au « Partez ! »).
        if (a === equipe && b > 0) F.jouerSon('commande');
      } else if (type === EV.CHARGE) {
        etincelles(e, a, F.couleur(e, a), a === moi ? 8 : 4, 0.7, 0.35, 0.6);
        if (a === moi) { F.jouerSon('charge'); F.vibrer(14); }
        else sonLimite('charge', 160);
      } else if (type === EV.CHOC) {
        // Coup d'épaule : le mécanicien touché culbute ; c : la sorte de la pièce lâchée + 1 (0 : il n'en portait pas).
        etincelles(e, b, 0xfff3a8, 12, 1.3, 0.5, 1.0);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.12 : 0.32); }
        else sonLimite('choc', 140);
        if (a === moi) {
          popSur(e, b, T('pop.choc'), c ? 'gros' : '');
          if (c && !vu('tombeVu')) F.jeu.coach(T('conseil.tombe'), 4500);
          else if (!vu('chargeFaite')) F.jeu.coach(T('conseil.chargeFaite'), 4200);
        } else if (b === moi && c && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 4500);
      } else if (type === EV.DOUBLE) {
        etincelles(e, a, 0xfff3a8, 8, 1.1, 0.45, 1.0); etincelles(e, b, 0xfff3a8, 8, 1.1, 0.45, 1.0);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else sonLimite('choc', 140);
      } else if (type === EV.DEBOUT) {
        if (a === moi && e.cr[moi] > e.k && !vu('etourdi')) F.jeu.coach(T('conseil.etourdi'), 3800);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.DISPARU) {
        S.disparu(e, a, b);
        if (!vu('disparuVu') && moi >= 0) F.jeu.coach(T('conseil.disparu'), 4000);
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('manche');
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      if (!vu('aideCharge')) return T('aide.charge');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis points de toutes les manches, puis
    // pièces justes posées : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.marques', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('bilan.marques', { n: e.tt[t] }) : T('bilan.commandes', { n: e.nok[t] }) });
      }
      return r;
    },
    // Étoiles : victoire, commandes terminées par son équipe, pièces qu'on a fait tomber.
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.nok[e.eq[moi]] >= L.a ? 2 : 0) | ((L.p ? e.np[moi] >= L.p && !e.nmv[moi] : e.nf[moi] >= L.b) ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T(L.eq ? 'defi.commandesEquipe' : 'defi.commandes', { n: L.a }), L.p ? T('defi.sansFaute', { n: L.p }) : T('defi.tomber', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return [qui, T('carte.' + O.CARTES[L.ca]), T('info.duree', { d: F.duree(L.d * 1000) })].join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var t = e.eq[moi];
      return [[T('st.points'), F.nombre(e.tt[t] + (e.ph < 2 ? e.ms[t] : 0))], [T('st.commandes'), F.nombre(e.nok[t])], [T('st.justes'), F.nombre(e.np[moi])],
        [T('st.fausses'), F.nombre(e.nmv[moi])], [T('st.charges'), F.nombre(e.nb[moi])], [T('st.renverses'), F.nombre(e.nh[moi])],
        [T('st.tomber'), F.nombre(e.nf[moi])], [T('st.perdues'), F.nombre(e.nl[moi])]];
    },
    record: function (e, moi) { return e.tt[e.eq[moi]]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/sim.mjs apercus) : la commande encore montrée, des porteurs qui courent, un établi rempli.
    apercu: function (n) {
      var A = [null,
        { graine: 3, ticks: O.PREPARATION + 176, mode: 'chacun8' },
        { graine: 28, ticks: O.PREPARATION + 639, mode: 'equipes' },
        { graine: 9, ticks: O.PREPARATION + 393, mode: 'chacun8' }][n] || null;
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
