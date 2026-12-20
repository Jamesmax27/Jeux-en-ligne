/*
 * 30-regles (Banquise en Miettes) : ce que l'enveloppe commune demande au jeu — boutons du saut et de la
 * glissade, manette tournée selon la caméra, tableau des pingouins encore sur la glace, entracte, sons et
 * effets des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, V = O.V, P = F.P, TR = F.TR, SIM = F.SIM;
  var K = 1 / 1000;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  function surLaGlace(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] === V.GLACE && (t === undefined || e.eq[c] === t)) n++; return n; }
  function secondes(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Petits flocons là où se trouve un pingouin de la simulation.
  function neige(e, c, couleur, n, force, duree) {
    F.scene.emettre(e.px[c] * K, 0.25, e.py[c] * K, couleur, n, force, duree, 6);
  }

  var SAUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 19.5c2.5-7 14.5-7 17 0" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M12 2.5 7.2 7.6h3.3v5.4h3V7.6h3.3z" fill="currentColor"/></svg>';
  var GLISSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 8.5h7M1.5 12h9M2.5 15.5h7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M12.5 5.5 22 12l-9.5 6.5z" fill="currentColor"/></svg>';

  F.regles = {
    pseudos: true,                    // pseudos du profil et prénoms des robots (enveloppe, 52-noms)
    actions: [
      { id: 'saut', cle: 'action.saut', svg: SAUT, touches: ['Space'] },
      { id: 'glisse', cle: 'action.glisse', svg: GLISSE, touches: ['Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    musique: {
      titre: { gamme: 'douce', tempo: 88, base: 329.63, timbre: 'sine' },
      jeu: { gamme: 'majeure', tempo: 126, base: 349.23, timbre: 'triangle' },
    },

    // La caméra regarde la banquise depuis le côté du joueur : « vers le haut de l'écran », c'est vers le
    // centre de la banquise. On tourne donc la direction du doigt (ou des flèches) dans le repère de la
    // simulation : droite de l'écran = (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    action: function (id, e, M) {
      var moi = M.moi;
      if (e.ph !== 1 || e.vi[moi] !== V.GLACE || e.sa[moi] > e.k + 1) return null;
      if (id === 'saut') {
        if (!(e.fl & O.F_SAUT) || e.sr[moi] > e.k + 1) return null;
        return [2];
      }
      if (id === 'glisse') {
        if (!(e.fl & O.F_GLISSE) || e.gr[moi] > e.k + 1) return null;
        return [3];
      }
      return null;
    },

    // Haut de l'écran : pingouins de chaque équipe encore sur la glace (grisé : toute l'équipe à l'eau).
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.ph === 0 || e.ph === 1 ? surLaGlace(e, t) : e.bt[t];
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: e.ph === 1 && n <= 0 };
      });
    },
    monScore: function (e, M) {
      var t = e.eq[M.moi];
      return { valeur: String(surLaGlace(e)), note: e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.glace') };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T('ent.detail', { d: secondes(e.rb[t]), total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene, p;
      if (type === EV.SAUT) {
        neige(e, a, 0xffffff, a === moi ? 8 : 4, 0.8, 0.45);
        if (a === moi) { F.jouerSon('saut'); F.vibrer(12); }
        else sonLimite('saut', 160);
      } else if (type === EV.ATTERRI) {
        neige(e, a, 0xffffff, b ? 10 : 5, b ? 1.1 : 0.7, 0.5);
        if (a === moi && b) {
          F.jouerSon('pop', { h: 2 });
          p = S.ecranPingouin(e, a);
          if (p) F.jeu.pop(p.x, p.y - 20, T('pop.saut'), 'gros');
          if (!vu('sautFait')) F.jeu.coach(T('conseil.sautFait'), 4200);
        }
      } else if (type === EV.GLISSE) {
        neige(e, a, 0xdff4ff, a === moi ? 12 : 6, 1.2, 0.5);
        if (a === moi) { F.jouerSon('turbo'); F.vibrer(18); }
        else sonLimite('turbo', 220);
      } else if (type === EV.POUSSE) {
        if (c) {
          // Glissade qui touche : le pingouin poussé part en tournant.
          neige(e, b, 0xffffff, 10, 1.5, 0.5);
          if (a === moi || b === moi) { F.jouerSon('pousse'); F.vibrer(a === moi ? 30 : 60); S.secouer(a === moi ? 0.12 : 0.3); }
          else sonLimite('pousse', 140);
          if (a === moi) { p = S.ecranPingouin(e, b); if (p) F.jeu.pop(p.x, p.y - 20, T('pop.pousse')); }
          if (b === moi && !vu('pousseSubi')) F.jeu.coach(T('conseil.pousse'), 4500);
        } else if (a === moi || b === moi) sonLimite('pousse', 200);
      } else if (type === EV.PLOUF) {
        // La foule acclame (les supporters de celui qui a poussé sautent plus haut).
        S.plouf(e.fx[a] * K, e.fy[a] * K, a === moi || b === moi, b >= 0 ? F.couleur(e, b) : undefined);
        sonLimite('foule', 700, { f: a === moi || b === moi ? 1 : 0.6 });
        if (a === moi) {
          F.jouerSon('plouf'); F.vibrer(120); S.secouer(0.35);
          // Jeu en équipe et un coéquipier tient encore : la manche n'est pas perdue.
          if (e.nt < e.n && e.bt[e.eq[moi]] > 0) { if (!vu('encourage')) F.jeu.coach(T('conseil.equipe'), 4500); }
          else if (!vu('ploufFait')) F.jeu.coach(T('conseil.plouf'), 5000);
        } else if (b === moi) {
          F.jouerSon('plouf'); F.jouerSon('pop', { h: 3 }); F.vibrer(40);
          p = S.ecranPoint(e.fx[a], e.fy[a], 0.9);
          if (p) F.jeu.pop(p.x, p.y, '+1', 'gros');
          if (!vu('premierPlouf')) F.jeu.coach(T('conseil.credit'), 4500);
        } else sonLimite('plouf', 120);
      } else if (type === EV.VAGUE) {
        sonLimite('craque', 280);
        if (!vu('premiereVague')) F.jeu.coach(T('conseil.fissure'), 4500);
      } else if (type === EV.COULE) {
        sonLimite('bloque', 300);
      } else if (type === EV.GEL) {
        sonLimite('gel', 320);
        if (!vu('premierGel')) F.jeu.coach(T('conseil.gel'), 4000);
      } else if (type === EV.FONTE) {
        if (a === 0) {
          F.jeu.annonce(T('hud.fonte'), { gros: true, ms: 1600 });
          F.jouerSon('turbo'); F.jouerSon('craque'); S.secouer(0.25);
          if (!vu('fonteVue')) F.jeu.coach(T('conseil.fonte'), 5000);
        } else sonLimite('craque', 260);
      } else if (type === EV.FIN_MANCHE) {
        S.acclamer(1, 3.5); F.jouerSon('foule', { f: 1.3 });
      } else if (type === EV.RIVE) {
        if (a === moi) sonLimite('clic', 200);
      } else if (type === EV.POISSON) {
        F.jouerSon('apparu');
        F.jeu.annonce(T('hud.poisson'), { ms: 1300 });
        if (!vu('poissonVu')) F.jeu.coach(T('conseil.poisson'), 4500);
      } else if (type === EV.PRIS) {
        S.poissonPris(e, a);
        S.acclamer(a === moi ? 1 : 0.7, 1.4, F.couleur(e, a));
        sonLimite('foule', 700, { f: a === moi ? 1 : 0.6 });
        if (a === moi) {
          F.jouerSon('dore'); F.vibrer(40);
          p = S.ecranPoisson();
          if (p) F.jeu.pop(p.x, p.y, e.nm > 1 ? '+1' : T('pop.poisson'), 'gros');
          if (!vu('poissonPris')) F.jeu.coach(T(e.nm > 1 ? 'conseil.poissonPris' : 'conseil.poissonSeul'), 4500);
        } else sonLimite('bonus', 200);
      } else if (type === EV.PARTI) {
        S.poissonParti();
        sonLimite('plouf', 300);
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if ((e.fl & O.F_GLISSE) && !vu('aideGlisse')) return T('aide.glisse');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (points des manches, puis temps passé sur la
    // glace, puis pingouins poussés à l'eau : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.tenu', { d: secondes(e.tt[t]) }),
          detail: e.nm > 1 ? T('bilan.tenu', { d: secondes(e.tt[t]) }) : T('bilan.pousses', { n: O.pousses(e, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.np[moi] >= L.a ? 2 : 0) | (e.ns[moi] >= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.pousser', { n: L.a }), T('defi.sauter', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return qui + ' · ' + T('carte.' + O.CARTES[L.ca]) + ' · ' + T('info.fonte', { d: F.duree(L.d * 1000) });
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.tenu'), secondes(e.tt[e.eq[moi]])], [T('st.pousses'), F.nombre(e.np[moi])]];
      if (e.fl & O.F_SAUT) l.push([T('st.sauts'), F.nombre(e.ns[moi])]);
      if (e.fl & O.F_GLISSE) l.push([T('st.glissades'), F.nombre(e.ng[moi])]);
      if (e.fl & O.F_POISSON) l.push([T('st.poissons'), F.nombre(e.fi[moi])]);
      l.push([T('st.ploufs'), F.nombre(e.nq[moi])]);
      return l;
    },
    record: function (e, moi) { return e.np[moi] | 0; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Graines et instants choisis pour que les huit
    // pingouins soient encore sur la glace, entre trous d'eau et glaçons fissurés, un poisson doré posé sur la glace (mon
    // pingouin n'est pas en l'air).
    apercu: function (n) {
      var A = [null,
        { graine: 7, ticks: 229, config: { niv: 9, camps: 8, ctl: [0, 1, 1, 1, 1, 1, 1, 1] } },
        { graine: 40, ticks: 224, mode: 'equipes' },
        { graine: 3, ticks: 225, mode: 'duos' }][n] || null;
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
