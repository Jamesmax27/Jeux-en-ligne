/*
 * 30-regles (Cache-Cache Laser) : ce que l'enveloppe commune demande au jeu — bouton Tirer, croix à huit
 * directions tournée selon la caméra, pseudos au-dessus des joueurs, touches de chaque équipe, entracte,
 * sons et effets des évènements (seulement ce que le joueur voit : F.vue), conseils, étoiles et défis de la
 * carrière, bilan, images du jeu.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM, V = F.vue;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  function touchesEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.th[c]; return n; }
  function coequipierEnJeu(e, moi) { for (var c = 0; c < e.nc; c++) if (c !== moi && e.ac[c] && e.vi[c] && e.eq[c] === e.eq[moi]) return true; return false; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Petit texte au-dessus d'un joueur, seulement s'il est dessiné (jamais au-dessus d'un joueur caché).
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    // (Jamais collé au bord du haut : un joueur touché tout en haut de l'écran garderait un texte coupé.)
    if (p) F.jeu.pop(p.x, Math.max(p.y - 12, 56), texte, classe);
  }

  // Bouton Tirer : un pistolet rond de jeu et trois traits de lumière.
  var TIRER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.2 10.4c0-2.9 2.3-5.2 5.2-5.2h5.1c1.8 0 3.2 1.4 3.2 3.2v.3h2.4c.9 0 1.6.7 1.6 1.6s-.7 1.6-1.6 1.6h-2.4v.4c0 1.8-1.4 3.2-3.2 3.2h-1.3l-1.3 4.4c-.2.6-.7 1-1.3 1H6.5c-.8 0-1.4-.8-1.2-1.6l1-4.2c-2.4-.5-4.1-2.6-4.1-5z" fill="currentColor"/><circle cx="8" cy="10.3" r="1.9" fill="#fff" opacity=".85"/><path d="M21 6.4l1.8-1.4M21.6 10.1h2M21 13.8l1.8 1.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  // Ce que le joueur a déjà remarqué pendant la partie (rien de tout ceci n'entre dans la simulation).
  var suivi = { vus: 0, man: -1, nv: 0, chrono: -1, pret: true };

  F.regles = {
    // Nouvelle partie à l'écran : on oublie ce qui a été remarqué dans la précédente.
    entrer: function () { suivi = { vus: 0, man: -1, nv: 0, chrono: -1, pret: true }; },
    actions: [
      { id: 'tirer', cle: 'action.tirer', svg: TIRER, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 84, base: 196, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 126, base: 174, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Mon tir : un « piou » de lumière qui descend, et un souffle bref.
      tir: function (o, x) { x.note('square', 1650, 330, 0.17, 0.08); x.note('sine', 2600, 700, 0.12, 0.05); x.bruit(0.08, 0.05, 'highpass', 4000, 9000); },
      // Tir d'un autre, vu de loin : le même, plus doux.
      tirLoin: function (o, x) { x.note('square', 1300, 300, 0.13, 0.035); x.note('sine', 2000, 600, 0.1, 0.02); },
      // J'ai touché : trois notes claires qui montent.
      touche: function (o, x) { x.note('sine', 880, 1320, 0.12, 0.12); x.note('triangle', 1320, 1760, 0.14, 0.1, 0.08); x.note('sine', 1760, 2640, 0.2, 0.07, 0.16); },
      // On m'a touché : le gilet s'éteint dans un bourdonnement qui descend.
      sorti: function (o, x) { x.note('sawtooth', 620, 90, 0.55, 0.08); x.note('square', 310, 60, 0.45, 0.04, 0.05); x.bruit(0.4, 0.08, 'lowpass', 1600, 200); },
      // Un autre joueur touché, sous mes yeux.
      toucheLoin: function (o, x) { x.note('triangle', 760, 380, 0.22, 0.06); x.bruit(0.15, 0.04, 'bandpass', 2400, 900); },
      // Un adversaire entre dans mon champ de vue : deux bips aigus.
      alerte: function (o, x) { x.note('square', 1480, 1480, 0.05, 0.045); x.note('square', 1980, 1980, 0.07, 0.04, 0.07); },
      // Pistolet rechargé : un petit déclic.
      pret: function (o, x) { x.note('sine', 2200, 2600, 0.04, 0.03); },
    },

    // La caméra regarde l'arène depuis le côté du départ du joueur (un des quatre côtés) : « vers le haut de
    // l'écran », c'est vers le centre. On tourne la direction des flèches dans le repère de la simulation :
    // droite de l'écran = (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra. Le côté étant
    // l'un des quatre axes, une flèche « haut » reste un axe (jamais une diagonale).
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    // Tirer : en jeu, pendant la manche, pistolet rechargé.
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id !== 'tirer' || e.ph !== 1 || !e.vi[moi] || k < e.rc[moi]) return null;
      return [2];
    },

    // Haut de l'écran : touches de chaque équipe dans la manche ; une équipe sortie est barrée.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        return { couleur: F.couleurEquipe(t), texte: String(e.ms[t]), moi: t === moi, hors: (e.ph === 1 || e.ph === 2) && !O.equipeEnJeu(e, t) };
      });
    },
    // Mon score : mes touches de la manche. On en profite pour suivre ce que je viens de remarquer.
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], k = e.k;
      if (suivi.man !== e.man || e.ph !== 1) { suivi.vus = 0; suivi.man = e.man; suivi.nv = e.nv[moi]; suivi.pret = true; }
      if (e.ph === 1 && e.vi[moi]) {
        // Un adversaire apparaît : deux bips, et le conseil la première fois.
        var m = V.tout(e, moi) ? 0 : e.vu[t];
        if (m & ~suivi.vus) { sonLimite('alerte', 450); if (!vu('premierVu')) F.jeu.coach(T('conseil.vu'), 4200); }
        suivi.vus = m;
        // Un tir raté : le conseil la première fois.
        if (e.nv[moi] > suivi.nv && !vu('premierRate')) F.jeu.coach(T('conseil.rate'), 4200);
        suivi.nv = e.nv[moi];
        // Pistolet rechargé : déclic (seulement après un tir).
        var pret = k + 1 >= e.rc[moi];
        if (pret && !suivi.pret && e.ns[moi]) { F.jouerSon('pret'); if (e.ns[moi] === 1 && !vu('rechargeVue')) F.jeu.coach(T('conseil.recharge'), 3600); }
        suivi.pret = pret;
      }
      // Dix dernières secondes, plusieurs équipes encore en jeu.
      if (e.ph === 1 && e.tE - k <= 200 && e.tE - k > 0 && suivi.chrono !== e.t0) {
        suivi.chrono = e.t0;
        F.jeu.annonce(T('hud.chrono'), { ms: 1500 });
        if (!vu('chronoVu')) F.jeu.coach(T('conseil.chrono'), 4500);
      }
      var note = !e.vi[moi] && (e.ph === 1 || e.ph === 2) ? T('hud.hors') : e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.marques', { n: e.tc[moi] });
      return { valeur: String(e.tc[moi]), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          var detail = T('ent.detail', { t: e.ms[t], total: e.pt[t] });
          if (e.rb[t] >= 1000) detail = T('ent.enJeu') + ' · ' + detail;
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi), detail: detail, valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.TIR) {
        // a tire ; le rayon s'arrête en (b, c). On ne dessine que ses morceaux vus ; un tir de mon équipe
        // part toujours de l'arme.
        var equipe = a === moi || e.eq[a] === e.eq[moi];
        var morceaux = equipe || V.tout(e, moi) ? [[e.px[a], e.py[a], b, c]] : V.segmentVu(e, moi, e.px[a], e.py[a], b, c);
        var depuisArme = equipe || V.joueurVu(e, moi, a) || V.tout(e, moi);
        if (morceaux.length) S.rayon(e, a, morceaux, depuisArme, equipe || V.pointVu(e, moi, b, c));
        if (a === moi) { F.jouerSon('tir'); F.vibrer(12); }
        else if (morceaux.length) sonLimite('tirLoin', 80);
      } else if (type === EV.TOUCHE) {
        // a touché par b ; c joueurs encore en jeu. Effet seulement si je le vois (ou si c'est mon équipe).
        var vuIci = a === moi || b === moi || e.eq[a] === e.eq[moi] || V.pointVu(e, moi, e.px[a], e.py[a]);
        if (vuIci) { S.touche(e, a, b); popSur(e, a, T('pop.touche'), a === moi ? '' : 'gros'); }
        if (a === moi) {
          F.jouerSon('sorti'); F.vibrer(140); S.secouer(0.3);
          F.jeu.coach(T(coequipierEnJeu(e, moi) ? 'conseil.sortiEquipe' : 'conseil.sorti'), 4200);
        } else if (b === moi) {
          F.jouerSon('touche'); F.vibrer(30); S.secouer(0.1);
          // (Pas de conseil si je suis sorti au même instant : celui de ma sortie reste affiché.)
          if (e.vi[moi] && !vu('toucheFait')) F.jeu.coach(T('conseil.touche'), 3800);
        } else if (vuIci) sonLimite('toucheLoin', 150);
        if (vuIci && e.eq[b] === e.eq[moi] && b !== moi && !vu('coequipierTouche')) F.jeu.coach(T('conseil.coequipier'), 3800);
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis l'équipe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T(e.nt < e.n ? 'aide.equipe' : 'aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis touches : la règle de la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.touches', { n: touchesEquipe(e, t) }),
          detail: e.nm > 1 ? T('bilan.touches', { n: touchesEquipe(e, t) }) : '' });
      }
      return r;
    },
    // Étoiles : victoire ; assez d'adversaires touchés ; avoir tiré en ratant peu.
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.th[moi] >= L.a ? 2 : 0) | (e.ns[moi] > 0 && e.nv[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.touches', { n: L.a }), T('defi.rates', { n: L.b })];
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
      var l = [[T('st.touches'), F.nombre(e.th[moi])], [T('st.tirs'), F.nombre(e.ns[moi])]];
      if (e.ns[moi]) l.push([T('st.precision'), F.nombre(Math.round(e.th[moi] * 100 / e.ns[moi])) + ' %']);
      l.push([T('st.sorties'), F.nombre(e.nk[moi])]);
      return l;
    },
    record: function (e, moi) { return e.th[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur, vues par le camp 0. Instants trouvés en
    // fouillant des parties entre robots (outils/sim.mjs apercus).
    apercu: function (n) {
      // Tick juste après un tir de l'équipe du camp 0 vers un adversaire en vue (sim.mjs apercus <mode>) :
      // 1 : partie à 4, bastions, 2e manche, il tire à 3,6 m ; 2 : quatre contre quatre, croix, 2e manche,
      // il tire, quatre adversaires en vue ; 3 : partie à 8, salles, 3e manche, il tire à 5 m, 7 en jeu.
      var A = [null,
        { graine: 25, ticks: 486, mode: 'chacun4' },
        { graine: 6, ticks: 562, mode: 'equipes' },
        { graine: 18, ticks: 1508, mode: 'chacun8' }][n] || null;
      if (!A) A = { graine: 25, ticks: 486, mode: 'chacun4' };
      if (A.mode) A.config = TR.configMode(SIM, { mode: A.mode, niveau: 2, carte: A.carte }, 1, A.graine);
      return { graine: A.graine, ticks: A.ticks, config: A.config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      // Le tir du moment (et sa touche), vus par le camp 0 avec les règles de la partie : rayon, éclair, effet.
      // Les conseils de première fois sont comptés comme déjà lus (rien par-dessus l'image).
      ['premierVu', 'toucheFait', 'coequipierTouche'].forEach(vu);
      if (M) for (var i = 0; i < e.ev.length; i++) if (e.ev[i][1] >= e.k - 2) { try { F.regles.evenement(e.ev[i], e, M); } catch (er) { /* rien */ } }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
