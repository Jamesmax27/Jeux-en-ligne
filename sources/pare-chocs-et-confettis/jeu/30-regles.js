/*
 * 30-regles (Pare-Chocs et Confettis) : ce que l'enveloppe commune demande au jeu — bouton Tirer (grisé sans
 * canon), croix à huit directions tournée selon la caméra, pseudos au-dessus des pilotes, touches de chaque
 * équipe, entracte, sons et effets des évènements, conseils, étoiles et défis de la carrière, bilan, images.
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
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranAuto(e, c);
    if (p) F.jeu.pop(p.x, p.y - 10, texte, classe);
  }
  // Direction du cap h (1 024 pas par tour) : [cos, sin], pour les effets seulement.
  function dir(h) { var a = h * Math.PI * 2 / 1024; return [Math.cos(a), Math.sin(a)]; }

  // Bouton Tirer : un canon à confettis (un cornet évasé) et sa gerbe de papiers.
  var CANON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.6 15.8 13.4 7.6l3 3.9-9.9 9.3c-1 .9-2.5.8-3.4-.2l-.8-1c-.8-1-.7-2.5.3-3.4z" fill="currentColor"/><path d="m12.6 6.9 4.7 6.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><rect x="17.3" y="2.2" width="2.6" height="1.6" rx=".5" transform="rotate(25 18.6 3)" fill="currentColor"/><rect x="20.4" y="6.6" width="2.6" height="1.6" rx=".5" transform="rotate(-30 21.7 7.4)" fill="currentColor"/><circle cx="15.4" cy="4.2" r="1.05" fill="currentColor"/><circle cx="21.6" cy="11.6" r="1.05" fill="currentColor"/><rect x="18.6" y="9.1" width="2.2" height="1.4" rx=".4" transform="rotate(50 19.7 9.8)" fill="currentColor"/></svg>';

  F.regles = {
    actions: [
      { id: 'tirer', cle: 'action.tirer', svg: CANON, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 84, base: 233, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 138, base: 208, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Coup de canon à confettis : un « pop » sourd puis le froissement des papiers.
      canon: function (o, x) { x.note('sine', 240, 90, 0.12, 0.2); x.bruit(0.08, 0.16, 'lowpass', 900, 300); x.bruit(0.35, 0.07, 'highpass', 4200, 7000, 0.04); },
      // Une auto touchée : grosse gerbe de confettis, petite trompette qui tombe.
      touche: function (o, x) { x.bruit(0.5, 0.12, 'highpass', 3500, 8000); x.note('square', 660, 330, 0.22, 0.07, 0.03); x.note('triangle', 990, 1320, 0.16, 0.08); },
      // On m'a touché : la même gerbe, et un sifflet qui tourne.
      aie: function (o, x) { x.bruit(0.5, 0.12, 'highpass', 3500, 8000); for (var i = 0; i < 4; i++) x.note('sine', 900 - i * 90, 700 - i * 90, 0.12, 0.06, i * 0.11); },
      // Boule arrêtée par un bouclier : un « bong » de verre.
      pare: function (o, x) { x.note('sine', 1480, 1480, 0.3, 0.1); x.note('sine', 2220, 2100, 0.22, 0.05, 0.02); x.bruit(0.08, 0.06, 'highpass', 6000); },
      // Canon ramassé : un déclic et une note qui monte.
      chargement: function (o, x) { x.note('square', 330, 330, 0.04, 0.08); x.note('square', 440, 440, 0.04, 0.08, 0.06); x.note('triangle', 660, 1320, 0.2, 0.12, 0.12); },
      // Bouclier ramassé : une nappe claire.
      bulle: function (o, x) { x.note('sine', 520, 1040, 0.35, 0.1); x.note('sine', 1040, 1560, 0.3, 0.06, 0.1); },
      // Pare-chocs contre pare-chocs : un choc de caoutchouc.
      bump: function (o, x) { var h = (o && o.h) || 1; x.bruit(0.12, 0.16 * h, 'lowpass', 600, 180); x.note('sine', 150, 90, 0.1, 0.12 * h); },
      // Contre le bord en caoutchouc.
      boudin: function (o, x) { x.note('sine', 210, 120, 0.12, 0.1); x.bruit(0.08, 0.06, 'lowpass', 500, 200); },
      // Boule qui éclate contre un obstacle.
      eclate: function (o, x) { x.bruit(0.18, 0.07, 'highpass', 3000, 6000); x.note('sine', 600, 400, 0.06, 0.05); },
      // Bonus qui apparaissent : un carillon de manège.
      carillon: function (o, x) { [1047, 1319, 1568].forEach(function (f, i) { x.note('triangle', f, 0, 0.16, 0.05, i * 0.07); }); },
      // Bouclier qui s'éteint.
      fin: function (o, x) { x.note('sine', 880, 440, 0.18, 0.05); },
    },

    // La caméra regarde la piste depuis le côté du départ du joueur, sans tourner : « vers le haut de
    // l'écran », c'est vers le centre. On tourne donc la direction des flèches dans le repère de la
    // simulation : droite de l'écran = (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    // Tir : seulement avec un canon chargé, hors d'un tourbillon (la simulation vérifie encore la recharge).
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id !== 'tirer' || e.ph !== 1 || moi < 0) return null;
      if (O.tourbillon(e, moi, k)) return null;
      if (!e.mu[moi]) {
        if (!vu('sansCanon')) F.jeu.coach(T('conseil.sansCanon'), 4200);
        return null;
      }
      return [2];
    },

    // Haut de l'écran : touches de chaque équipe dans la manche.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.ph === 0 || e.ph === 1 ? e.ms[t] : e.rb[t];
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: false };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], n = e.ms[t], note;
      if (e.ph === 1 && e.mu[moi] > 0) note = T('hud.tirs', { n: e.mu[moi] });
      else if (e.ph === 1 && e.bc[moi]) note = T('hud.bouclier');
      else note = e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.touches', { n: n });
      return { valeur: String(n), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rp[b] - e.rp[a] || e.rb[b] - e.rb[a] || a - b; });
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
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene, u;
      if (type === EV.TIR) {
        // Coup de canon : l'auto recule, une bouffée de papiers sort de la bouche du canon.
        u = dir(e.hd[a]);
        S.recul(a);
        S.confettis(e.px[a] + u[0] * 700, e.py[a] + u[1] * 700, a === moi ? 12 : 7, 1.3, u[0] * 0.9, u[1] * 0.9, 0.7, 0.85);
        if (a === moi) { F.jouerSon('canon'); F.vibrer(16); }
        else sonLimite('canon', 120, {});
      } else if (type === EV.TOUCHE) {
        // a : l'auto touchée, b : le tireur. Gerbe de confettis, l'auto part en tourbillon.
        S.confettis(e.px[a], e.py[a], 46, 2.8, 0, 0, 2.0, 0.9);
        S.onde(e.px[a], e.py[a], F.couleur(e, b), 1.4);
        S.choc(a, 1);
        S.acclamer(0.9, 0.7, F.couleur(e, b));
        if (b === moi) {
          F.jouerSon('touche'); F.vibrer(30); sonLimite('foule', 600, { f: 0.7 });
          popSur(e, a, T('pop.touche'), 'gros');
          if (!vu('toucheFaite')) F.jeu.coach(T('conseil.toucheFaite'), 4600);
        } else if (a === moi) {
          F.jouerSon('aie'); F.vibrer(80); S.secouer(0.3);
          if (!vu('touche')) F.jeu.coach(T('conseil.touche'), 5200);
        } else sonLimite('touche', 160);
      } else if (type === EV.PARE) {
        // a : l'auto au bouclier, b : le tireur. La bulle arrête la boule et s'éteint.
        S.etincelles(e.px[a], e.py[a], 0xbffcff, 18, 2.2, 0.55, 0.8);
        S.onde(e.px[a], e.py[a], 0x8ff6ff, 1.1);
        if (a === moi || b === moi) F.jouerSon('pare'); else sonLimite('pare', 200);
        if (b === moi) { popSur(e, a, T('pop.pare')); if (!vu('pareVu')) F.jeu.coach(T('conseil.pare'), 4500); }
        else if (a === moi) { popSur(e, a, T('pop.sauve'), 'gros'); if (!vu('sauveVu')) F.jeu.coach(T('conseil.sauve'), 4500); }
      } else if (type === EV.ECLATE) {
        // La boule s'arrête : contre un obstacle (1), contre le bord (2) ou au bout de sa course (0).
        S.confettis(a, b, c ? 14 : 8, c ? 1.6 : 0.9, 0, 0, 1.1, 0.66);
        if (c) sonLimite('eclate', 110);
      } else if (type === EV.APPARU) {
        sonLimite('carillon', 600);
        if (!vu('bonusVu')) F.jeu.coach(T('conseil.bonus'), 4800);
      } else if (type === EV.PRIS) {
        // a : qui, b : sorte, c : place du bonus.
        S.bonusPris(e, c, b);
        if (a === moi) {
          F.vibrer(25);
          if (b === O.BONUS_CANON) {
            F.jouerSon('chargement'); popSur(e, a, T('pop.canon', { n: O.TIRS }), 'gros');
            if (!vu('canonPris')) F.jeu.coach(T('conseil.canon', { n: O.TIRS }), 5200);
          } else {
            F.jouerSon('bulle'); popSur(e, a, T('pop.bouclier'), 'gros');
            if (!vu('bouclierPris')) F.jeu.coach(T('conseil.bouclier'), 5200);
          }
        } else sonLimite('pop', 150, { h: 2 });
      } else if (type === EV.CHOC) {
        // Pare-chocs contre pare-chocs : les deux autos rebondissent, sans point pour personne.
        var f = Math.min(1, c / 260);
        S.choc(a, 0.4 + 0.6 * f); S.choc(b, 0.4 + 0.6 * f);
        S.etincelles((e.px[a] + e.px[b]) / 2, (e.py[a] + e.py[b]) / 2, 0xfff1b8, 4 + Math.round(6 * f), 1.4, 0.35, 0.4);
        if (a === moi || b === moi) {
          F.jouerSon('bump', { h: 0.6 + 0.6 * f }); F.vibrer(18); S.secouer(0.1 * f);
          if (!vu('chocVu')) F.jeu.coach(T('conseil.choc'), 4200);
        } else sonLimite('bump', 140, { h: 0.6 });
      } else if (type === EV.MUR) {
        S.choc(a, Math.min(1, b / 200));
        if (a === moi) sonLimite('boudin', 160); else sonLimite('boudin', 300);
      } else if (type === EV.RETOUR) {
        if (a === moi && !vu('protegeVu')) F.jeu.coach(T('conseil.protege'), 4200);
      } else if (type === EV.FIN_BOUCLIER) {
        if (a === moi) F.jouerSon('fin');
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('manche');
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_BOUCLIER) && !vu('aideBouclier')) return T('aide.bouclier');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis touches de toutes les manches, puis
    // fois touchée, puis bonus pris : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.touches', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('bilan.touches', { n: e.tt[t] }) : T('bilan.touche', { n: e.th[t] }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.nk[moi] >= L.a ? 2 : 0) | (e.nh[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.touches', { n: L.a }), T('defi.touche', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if (L.fl & O.F_BOUCLIER) l.push(T('info.bouclier'));
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.touches'), F.nombre(e.nk[moi])], [T('st.touche'), F.nombre(e.nh[moi])],
        [T('st.tirs'), F.nombre(e.nf[moi])], [T('st.bonus'), F.nombre(e.nb[moi])]];
      if (e.fl & O.F_BOUCLIER) l.push([T('st.pares'), F.nombre(e.npa[moi])]);
      return l;
    },
    record: function (e, moi) { return e.nk[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/sim.mjs apercus) : des boules en vol, une auto en tourbillon, des bonus à prendre.
    apercu: function (n) {
      var A = [null,
        { graine: 21, ticks: 701, mode: 'chacun4', carte: 'stands' },
        { graine: 19, ticks: 734, mode: 'duos', carte: 'kiosque' },
        { graine: 8, ticks: 607, mode: 'equipes', carte: 'piste' }][n] || { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4', carte: 'piste' };
      return { graine: A.graine, ticks: A.ticks, config: TR.configMode(SIM, { mode: A.mode, carte: A.carte, niveau: 2 }, 1, A.graine) };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
