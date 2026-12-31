/*
 * 30-regles (Grand Prix des Lucioles) : ce que l'enveloppe commune demande au jeu — croix à huit directions
 * (la flèche tenue donne la direction où le bolide tourne, à l'écran : la caméra ne tourne jamais), aucun
 * bouton d'action, pseudos au-dessus des bolides, places en direct puis trophées, entracte, sons et effets
 * des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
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
  function secondes(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }
  // Places en direct : les arrivés dans l'ordre d'arrivée, puis les autres selon leur avancée (tours et
  // distance depuis la ligne), à égalité le plus petit numéro (la même règle que la fin de manche).
  function placesDirect(e) {
    var l = [], c;
    for (c = 0; c < e.nc; c++) if (e.ac[c]) l.push(c);
    l.sort(function (a, b) {
      var ra = e.ar[a] ? e.pl[a] : 99, rb = e.ar[b] ? e.pl[b] : 99;
      if (ra !== rb) return ra - rb;
      return e.pr[b] - e.pr[a] || a - b;
    });
    return l;
  }
  F.placesDirect = placesDirect;

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranBolide ? F.scene.ecranBolide(e, c) : null;
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }
  // Le bolide c est-il près du mien (on n'entend pas ce qui se passe à l'autre bout du jardin) ?
  function proche(e, c, moi) {
    if (moi < 0) return false;
    var dx = e.px[c] - e.px[moi], dy = e.py[c] - e.py[moi];
    return dx * dx + dy * dy < 16000 * 16000;
  }

  var annonces = { man: -1, fin: false, tour: false };

  F.regles = {
    actions: [],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 84, base: 220, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 152, base: 196, timbre: 'square' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Coup contre un caillou : un « bonk » de bois creux.
      bonk: function (o, x) { x.note('square', 260, 110, 0.12, 0.12); x.bruit(0.08, 0.1, 'lowpass', 900, 200); },
      // Tamponnage : un « pof » de caoutchouc.
      tampon: function (o, x) { x.note('triangle', 330, 180, 0.1, 0.12); x.bruit(0.06, 0.06, 'bandpass', 1400, 600); },
      // Frottement contre le bord : un crissement court.
      frotte: function (o, x) { x.bruit(0.14, 0.07, 'bandpass', 2200, 1200); },
      // Flaque : un glissement mouillé.
      glisse: function (o, x) { x.bruit(0.35, 0.08, 'bandpass', 900, 2600); x.note('sine', 520, 380, 0.3, 0.04); },
      // Goutte qui grossit : une petite note qui monte (seulement près du joueur).
      goutte: function (o, x) { x.note('sine', 900, 1500, 0.12, 0.05); },
      // Tour bouclé : deux notes claires.
      tour: function (o, x) { x.note('triangle', 988, 988, 0.08, 0.1); x.note('triangle', 1319, 1319, 0.14, 0.09, 0.08); },
      // Debout après la culbute : un petit ressort.
      debout: function (o, x) { x.note('sine', 300, 700, 0.12, 0.08); },
    },

    // La caméra ne tourne jamais : la flèche tenue est la direction voulue à l'écran (droite, bas…), sans
    // flèche le bolide file tout droit.
    ordreDirection: function (d) {
      var jx = Math.round(d[0] || 0), jy = Math.round(d[1] || 0);
      if (!jx && !jy) return [1, 0, 0];
      return [1, Math.max(-100, Math.min(100, jx)), Math.max(-100, Math.min(100, jy))];
    },
    action: function () { return null; },

    // Haut de l'écran : pendant la course, un rond par bolide dans l'ordre de la course (sa place dessus) ;
    // avant et entre les manches d'une partie en ligne, les trophées de chaque équipe.
    scores: function (e, M) {
      var moi = M.moi;
      if (e.ph === 1 || e.nm === 1) {
        return placesDirect(e).map(function (c, i) {
          return { couleur: F.couleur(e, c), texte: String(i + 1), moi: c === moi, hors: e.cu[c] > e.k };
        });
      }
      var me = e.eq[moi];
      return equipes(e).map(function (t) { return { couleur: F.couleurEquipe(t), texte: String(e.pt[t]), moi: t === me, hors: false }; });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], l = placesDirect(e), place = l.indexOf(moi) + 1;
      if (e.ph === 1) conseilsDeRoute(e, moi);
      if (e.ph === 1 && annonces.man !== e.man) { annonces.man = e.man; annonces.fin = false; annonces.tour = false; }
      // Cinq dernières secondes après le premier arrivé.
      if (e.ph === 1 && e.pa && !e.ar[moi] && !annonces.fin && e.tE - e.k <= 100 && e.tE - e.k > 0) {
        annonces.fin = true;
        F.jeu.annonce(T('hud.fin'), { ms: 1600 });
      }
      if (e.ph === 1 || e.nm === 1) {
        var note;
        if (e.ar[moi]) note = T('hud.arrive');
        else note = T('hud.sur', { n: l.length }) + ' · ' + T('hud.tour', { t: Math.max(1, Math.min(O.TOURS, e.to[moi] + 1)), m: O.TOURS });
        return { valeur: String(Math.max(1, place)), note: note };
      }
      return { valeur: String(e.pt[t]), note: T('hud.trophees', { n: e.pt[t] }) };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi], seul = e.nt === e.n;
      l.sort(function (a, b) { return e.rb[a] - e.rb[b] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T(seul ? 'ent.detail' : 'ent.detailEquipe', { p: e.rb[t], total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.TURBO) {
        S.etincelles(e, a, 0xffd23a, a === moi ? 12 : 5, 0.9, 0.35, 0.2, 4);
        if (a === moi) {
          F.jouerSon('turbo'); F.vibrer(16);
          popSur(e, a, T('pop.turbo'));
          if (!vu('turboVu')) F.jeu.coach(T('conseil.turbo'), 3500);
        } else if (proche(e, a, moi)) sonLimite('turbo', 300);
      } else if (type === EV.CAILLOU) {
        // Caillou : arrêt net, petites étoiles de dessin animé.
        S.etincelles(e, a, 0xfff3a8, a === moi ? 12 : 6, 1.1, 0.45, 0.8);
        S.onde(e.px[a], e.py[a], 0xfff3a8, 0.7);
        if (a === moi) {
          F.jouerSon('bonk'); F.vibrer(70); S.secouer(0.3);
          popSur(e, a, T('pop.choc'), 'gros');
          if (!vu('caillouVu')) F.jeu.coach(T('conseil.caillou'), 4000);
        } else if (proche(e, a, moi)) sonLimite('bonk', 160);
      } else if (type === EV.GOUTTE) {
        // Sous la goutte : culbute (étoiles), le bolide se relève 1,1 s plus tard.
        S.etincelles(e, a, 0xa8e8ff, a === moi ? 14 : 6, 1.3, 0.5, 0.6, 5);
        if (a === moi) {
          F.vibrer(90); S.secouer(0.35);
          popSur(e, a, T('pop.plouf'), 'gros');
          if (!vu('goutteVu')) F.jeu.coach(T('conseil.goutte'), 4500);
        }
      } else if (type === EV.PLOUF) {
        // La goutte a tombe (b bolides touchés) : éclaboussure, quel que soit le nombre de bolides dessous.
        S.plouf(e, a);
        var g = O.piste(e.ca, e.om).gouttes[a];
        if (g && moi >= 0) {
          var dx = g.x - e.px[moi], dy = g.y - e.py[moi];
          if (dx * dx + dy * dy < 14000 * 14000) sonLimite('plouf', 200);
        }
      } else if (type === EV.TAMPON) {
        // Deux bolides se tamponnent : étincelles entre eux.
        S.tampon(e, a, b, c);
        if (a === moi || b === moi) {
          F.jouerSon('tampon'); F.vibrer(c > 260 ? 45 : 25); if (c > 260) S.secouer(0.18);
          popSur(e, a === moi ? b : a, T('pop.tampon'));
          if (!vu('tamponVu')) F.jeu.coach(T('conseil.tampon'), 3500);
        } else if (proche(e, a, moi)) sonLimite('tampon', 160);
      } else if (type === EV.MUR) {
        S.etincelles(e, a, 0xffe0a0, a === moi ? 8 : 3, 0.7, 0.3, 0.3, 6);
        if (a === moi) {
          F.jouerSon('frotte'); F.vibrer(40); S.secouer(0.15);
          if (!vu('murVu')) F.jeu.coach(T('conseil.mur'), 3800);
        }
      } else if (type === EV.GLISSE) {
        if (a === moi) {
          F.jouerSon('glisse');
          popSur(e, a, T('pop.glisse'));
          if (!vu('flaqueVu')) F.jeu.coach(T('conseil.flaque'), 4000);
        }
      } else if (type === EV.BRINDILLE) {
        if (a === moi) {
          F.jouerSon('craque'); F.vibrer(20);
          if (!vu('brindilleVu')) F.jeu.coach(T('conseil.brindille'), 3800);
        } else if (proche(e, a, moi)) sonLimite('craque', 250);
      } else if (type === EV.TOUR) {
        // b : le tour qui commence (2 : le dernier).
        if (a === moi) {
          F.jouerSon('tour'); F.vibrer(15);
          S.onde(e.px[a], e.py[a], 0xffffff, 1.2);
          if (b >= O.TOURS) { F.jeu.annonce(T('hud.dernierTour'), { ms: 1400 }); if (!vu('tourVu')) F.jeu.coach(T('conseil.tour'), 3000); }
        }
      } else if (type === EV.DEBOUT) {
        if (a === moi) F.jouerSon('debout');
      } else if (type === EV.ARRIVEE) {
        // b : place d'arrivée. Le premier arrivé lance les 10 dernières secondes.
        S.etincelles(e, a, F.couleur(e, a), a === moi ? 18 : 7, 1.3, 0.6, 1.0);
        S.onde(e.px[a], e.py[a], F.couleur(e, a), 1.4);
        if (a === moi) {
          F.jouerSon(b === 1 ? 'dore' : 'marque'); F.vibrer(40);
          F.jeu.annonce(b === 1 ? T('hud.moiPremier') : T('hud.arrive'), { ms: b === 1 ? 1800 : 1400 });
        } else {
          sonLimite('pop', 120, { h: Math.max(0, 6 - b) });
          if (b === 1 && moi >= 0 && !e.ar[moi]) {
            F.jeu.annonce(T('hud.premier'), { ms: 1800 });
            if (!vu('premierVu')) F.jeu.coach(T('conseil.premier'), 4000);
          }
        }
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis l'équipe ou les tamponnages.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      if (e.n > 2 && !vu('aideTampon')) return T('aide.tampon');
      return T('aide.jeu');
    },
    nouvelleManche: function () { annonces.fin = false; annonces.tour = false; },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis places additionnées, puis chocs : la
    // même règle que la simulation).
    classement: function (e) {
      var l = equipes(e), seul = e.nt === e.n;
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i], c = membre(e, t);
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        var valeur, detail;
        if (e.nm > 1) {
          valeur = T('bilan.points', { n: e.pt[t] });
          detail = T(seul ? 'bilan.place' : 'bilan.places', { n: e.tt[t] });
        } else if (seul) {
          valeur = T('bilan.place', { n: e.pl[c] });
          detail = e.ar[c] ? T('bilan.temps', { t: secondes(e.ar[c] - e.t0) }) : T('bilan.pasArrive');
        } else {
          valeur = T('bilan.places', { n: e.tt[t] });
          detail = T('bilan.chocs', { n: O.chocsEquipe(e, t) });
        }
        r.push({ t: t, rang: rang, valeur: valeur, detail: detail });
      }
      return r;
    },
    // Étoiles : victoire ; arrivé en a secondes au plus ; arrivé avec b chocs au plus.
    etoiles: function (e, moi, L, gagne) {
      var ar = e.ar[moi];
      return (gagne ? 1 : 0) | (ar > 0 && ar - e.t0 <= L.a * 20 ? 2 : 0) | (ar > 0 && e.no[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.temps', { n: L.a }), L.b ? T('defi.chocs', { n: L.b }) : T('defi.sansChoc')];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return [qui, T('carte.' + O.CARTES[L.ca]), T('info.longueur', { n: Math.round(O.trace(L.ca).L / 1000) })].join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [];
      if (e.nm > 1) l.push([T('st.victoires'), F.nombre(e.nv[moi])]);
      else {
        l.push([T('st.place'), F.nombre(e.pl[moi] || 0)]);
        l.push([T('st.temps'), e.ar[moi] ? secondes(e.ar[moi] - e.t0) : '–']);
      }
      l.push([T('st.tour'), e.bt[moi] ? secondes(e.bt[moi]) : '–']);
      l.push([T('st.chocs'), F.nombre(e.nch[moi])]);
      l.push([T('st.turbos'), F.nombre(e.nu[moi])]);
      l.push([T('st.tampons'), F.nombre(e.ntp[moi])]);
      return l.slice(0, 6);
    },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Moments trouvés en rejouant des courses entre
    // robots (outils/sim.mjs apercus) : le joueur au milieu d'un peloton, près d'un obstacle.
    apercu: function (n) {
      var A = [null,
        { graine: 1, ticks: 171, niv: 8 },
        { graine: 2, ticks: 311, mode: 'equipes', carte: 'mare' },
        { graine: 1, ticks: 578, mode: 'chacun8', carte: 'grandtour' }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      var config;
      if (A.niv) { var L = O.NIVEAUX[A.niv - 1]; config = { niv: A.niv, camps: L.n, ctl: [0, 1, 2, 1, 2, 1, 2, 1].slice(0, L.n) }; }
      else { config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine); if (A.carte) config.carte = A.carte; }
      return { graine: A.graine, ticks: A.ticks, config: config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; M.ne = e.ne; }
      annonces.man = e.man; annonces.fin = true; annonces.tour = true;
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };

  // Conseils de route : à l'approche d'une sorte d'obstacle jamais vue, une fois pour toutes.
  var SORTES = [['turbos', 'route.turbo', 'routeTurbo'], ['brindilles', 'route.brindille', 'routeBrindille'], ['cailloux', 'route.caillou', 'routeCaillou'],
    ['flaques', 'route.flaque', 'routeFlaque'], ['gouttes', 'route.goutte', 'routeGoutte']];
  var routeT = 0;
  function conseilsDeRoute(e, moi) {
    var t = performance.now();
    if (t - routeT < 400 || moi < 0 || !O.enCourse(e, moi) || e.to[moi] < 0) return;
    routeT = t;
    var M = F.jeu.M;
    if (M && M.coachJusqua && t < M.coachJusqua) return;            // un conseil à la fois
    var Pst = O.piste(e.ca, e.om), s = e.ss[moi];
    for (var i = 0; i < SORTES.length; i++) {
      var q = SORTES[i], l = Pst[q[0]];
      if (P.vus[q[2]] || !l.length) continue;
      for (var j = 0; j < l.length; j++) {
        var ec = O.ecartS(Pst, l[j].s, s);
        if (ec > 4000 && ec < 16000) { P.vus[q[2]] = 1; F.jeu.coach(T(q[1]), 4200); return; }
      }
    }
  }
})();
