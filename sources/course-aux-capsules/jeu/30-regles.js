/*
 * 30-regles (Course aux Capsules) : ce que l'enveloppe commune demande au jeu — boutons Sauter et Charger,
 * croix à huit directions (le haut de l'écran, c'est vers les capsules), pseudos au-dessus des coureurs,
 * places en direct puis trophées, entracte, sons et effets des évènements, conseils, étoiles et défis de la
 * carrière, bilan, images du jeu.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM;
  var K = 1 / 1000;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  function secondes(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }

  // Places en direct : les arrivés dans l'ordre d'arrivée, puis les autres selon leur avancée (un coureur
  // tombé compte depuis son sas), à égalité le plus petit numéro.
  function placesDirect(e) {
    var Pst = O.piste(e.ca), l = [], c;
    for (c = 0; c < e.nc; c++) if (e.ac[c]) l.push(c);
    l.sort(function (a, b) {
      var ra = e.ar[a] ? e.pl[a] : 99, rb = e.ar[b] ? e.pl[b] : 99;
      if (ra !== rb) return ra - rb;
      return O.avancee(e, Pst, b) - O.avancee(e, Pst, a) || a - b;
    });
    return l;
  }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Étincelles là où se trouve un coureur de la simulation (repère de la scène : z = −d).
  function etincelles(e, c, couleur, n, force, duree, h, g) {
    F.scene.emettre(e.px[c] * K, h || 0.9, -e.pd[c] * K, couleur, n, force, duree, g === undefined ? 5 : g);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }
  // Le coureur est-il près de l'écran (évite d'entendre ce qui se passe à l'autre bout du couloir) ?
  function proche(e, c, moi) { return moi >= 0 && Math.abs(e.pd[c] - e.pd[moi]) < 14000; }

  // Saut possible tout de suite ? (mêmes conditions que la simulation : en course, au sol, saut reposé,
  // ni culbute ni charge.)
  function peutSauter(e, moi, k) {
    return e.ph === 1 && O.enCourse(e, moi) && k >= e.sf[moi] && k >= e.sr[moi] && k >= e.cu[moi] && k >= e.ch[moi];
  }
  function peutCharger(e, moi, k) {
    return e.ph === 1 && O.enCourse(e, moi) && k >= e.sf[moi] && k >= e.cr[moi] && k >= e.cu[moi] && k >= e.ch[moi];
  }
  // Saut demandé trop tôt (encore en l'air, juste après l'atterrissage) : la scène le relance dès que possible.
  F.scene.sautPossible = function () {
    var M = F.jeu.M, pa = F.partie;
    return !!(M && pa && pa.etat && peutSauter(pa.etat, M.moi, pa.etat.k + 1));
  };

  // Boutons : Sauter (un arc au-dessus d'un fossé) et Charger (deux chevrons et un éclat).
  var SAUT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 20.5h6.5M16 20.5h6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M5 17C6.5 8.5 15 6 19.2 13.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M20.8 9.6l-.9 6.2-5.6-2.6z" fill="currentColor"/><circle cx="5" cy="17.6" r="2.2" fill="currentColor"/></svg>';
  var CHARGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 5.5l6.5 6.5-6.5 6.5M9 5.5l6.5 6.5L9 18.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M18.2 6.8l1.1 3 3-.6-2 2.5 2 2.6-3-.6-1.1 3-1-3" fill="currentColor"/></svg>';

  var annonces = { man: -1, fin: false };

  F.regles = {
    actions: [
      { id: 'saut', cle: 'action.saut', svg: SAUT, touches: ['Space'] },
      { id: 'charge', cle: 'action.charge', svg: CHARGE, touches: ['Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    manetteRonde: false,
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 76, base: 196, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 144, base: 174.6, timbre: 'square' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Coup d'épaule : un souffle qui monte.
      charge: function (o, x) { x.bruit(0.2, 0.12, 'bandpass', 600, 2800); x.note('sawtooth', 150, 420, 0.14, 0.04); },
      // Culbute : un choc mat de combinaison et une petite note qui tombe.
      choc: function (o, x) { x.bruit(0.16, 0.2, 'lowpass', 1200, 200); x.note('square', 190, 80, 0.15, 0.07); },
      // Chute dans le vide : un sifflement qui descend longtemps.
      chute: function (o, x) { x.note('sine', 900, 120, 0.9, 0.1); x.bruit(0.7, 0.05, 'bandpass', 1800, 300, 0.1); },
      // Rayon ou plaque : une décharge électrique qui grésille.
      zap: function (o, x) { x.bruit(0.32, 0.14, 'highpass', 3500, 6000); x.note('sawtooth', 60, 55, 0.3, 0.08); x.note('square', 1600, 900, 0.08, 0.04, 0.05); },
      // Sas franchi : deux notes claires.
      sas: function (o, x) { x.note('triangle', 880, 880, 0.08, 0.09); x.note('triangle', 1320, 1320, 0.12, 0.08, 0.07); },
      // Retour au sas : une nappe qui remonte (le coureur réapparaît).
      retour: function (o, x) { x.note('sine', 220, 660, 0.35, 0.08); x.bruit(0.3, 0.04, 'bandpass', 900, 3200); },
      // Capsule qui décolle : un grondement et un sifflement.
      capsule: function (o, x) { x.bruit(1.1, 0.16, 'lowpass', 300, 1400); x.note('sawtooth', 70, 220, 1.0, 0.05); x.note('sine', 600, 1500, 0.8, 0.03, 0.2); },
      // Atterrissage : un petit bruit sourd.
      atterrit: function (o, x) { x.bruit(0.06, 0.08, 'lowpass', 500, 150); },
    },

    // La caméra regarde le couloir depuis l'arrière : le haut de l'écran, c'est vers l'arrivée (d croissant).
    ordreDirection: function (d) {
      var jx = Math.round(d[0] || 0), jy = Math.round(d[1] || 0);
      if (!jx && !jy) return [1, 0, 0];
      return [1, Math.max(-100, Math.min(100, jx)), Math.max(-100, Math.min(100, -jy))];
    },
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id === 'saut') {
        if (peutSauter(e, moi, k)) return [3];
        if (e.ph === 1 && O.enCourse(e, moi) && F.scene.garderSaut) F.scene.garderSaut();
        return null;
      }
      if (id === 'charge') return peutCharger(e, moi, k) ? [2] : null;
      return null;
    },

    // Haut de l'écran : pendant la course, un rond par coureur, dans l'ordre de la course (place dessus) ;
    // avant et entre les manches d'une partie en ligne, les trophées de chaque équipe.
    scores: function (e, M) {
      var moi = M.moi;
      if (e.ph === 1 || e.nm === 1) {
        return placesDirect(e).map(function (c, i) {
          return { couleur: F.couleur(e, c), texte: String(i + 1), moi: c === moi, hors: !!e.rt[c] };
        });
      }
      var me = e.eq[moi];
      return equipes(e).map(function (t) { return { couleur: F.couleurEquipe(t), texte: String(e.pt[t]), moi: t === me, hors: false }; });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], l = placesDirect(e), place = l.indexOf(moi) + 1;
      if (e.ph === 1) conseilsDeRoute(e, moi);
      if (e.ph === 1 && annonces.man !== e.man) { annonces.man = e.man; annonces.fin = false; }
      if (e.ph === 1 && !e.pa && !annonces.fin && e.tE - e.k <= 300 && e.tE - e.k > 0) {
        annonces.fin = true;
        F.jeu.annonce(T('hud.fin'), { ms: 1600, petit: true });
      }
      if (e.ph === 1 || e.nm === 1) {
        var note = e.ar[moi] ? T('hud.abord') : T('hud.sur', { n: l.length });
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
      if (type === EV.SAUT) {
        if (a === moi) { F.jouerSon('saut'); }
        else if (proche(e, a, moi)) sonLimite('saut', 220, { h: 0.6 });
      } else if (type === EV.ATTERRIT) {
        if (a === moi || proche(e, a, moi)) etincelles(e, a, 0xb8c0d0, a === moi ? 5 : 2, 0.4, 0.3, 0.1, 6);
        if (a === moi) F.jouerSon('atterrit');
      } else if (type === EV.CHARGE) {
        etincelles(e, a, F.couleur(e, a), a === moi ? 8 : 4, 0.7, 0.35, 0.6);
        if (a === moi) { F.jouerSon('charge'); F.vibrer(14); }
        else if (proche(e, a, moi)) sonLimite('charge', 160);
      } else if (type === EV.CHOC) {
        // Coup d'épaule : b fait la culbute (gag de dessin animé : étoiles, et il se relève).
        etincelles(e, b, 0xfff3a8, 12, 1.3, 0.5, 1.0);
        S.onde(e.px[b], e.pd[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.1 : 0.3); }
        else if (proche(e, a, moi)) sonLimite('choc', 140);
        if (a === moi) { popSur(e, b, T('pop.choc'), 'gros'); if (!vu('chargeFaite')) F.jeu.coach(T('conseil.chargeFaite'), 3800); }
        else if (b === moi && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 3800);
      } else if (type === EV.DOUBLE) {
        etincelles(e, a, 0xfff3a8, 8, 1.1, 0.45, 1.0); etincelles(e, b, 0xfff3a8, 8, 1.1, 0.45, 1.0);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else if (proche(e, a, moi)) sonLimite('choc', 140);
      } else if (type === EV.PROTEGE) {
        // Charge sur un coureur qui revient de son sas : elle rebondit.
        etincelles(e, b, 0xffffff, 6, 0.8, 0.3, 1.0);
        if (a === moi) {
          F.jouerSon('bloque');
          popSur(e, b, T('pop.protege'));
          if (!vu('protegeVu')) F.jeu.coach(T('conseil.protege'), 4500);
        } else if (b === moi) sonLimite('bloque', 200);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.RATE) {
        // b : 1 le vide, 2 un rayon, 3 une plaque ; c − 1 : celui qui l'a poussé (0 : personne).
        var pousseur = c - 1;
        if (b === 1) etincelles(e, a, 0x9fb4ff, a === moi ? 6 : 3, 0.5, 0.5, 0.4, 2);
        else etincelles(e, a, 0x8fe0ff, a === moi ? 18 : 8, 1.6, 0.45, 1.0, 3);
        if (a === moi) {
          F.jouerSon(b === 1 ? 'chute' : 'zap'); F.vibrer(b === 1 ? 90 : 60); S.secouer(b === 1 ? 0.2 : 0.35);
          popSur(e, a, T('pop.rate'), 'gros');
          if (b === 1 && pousseur >= 0 && pousseur !== moi) { if (!vu('pousseVu')) F.jeu.coach(T('conseil.pousse'), 4500); }
          else if (b === 1) { if (!vu('videVu')) F.jeu.coach(T('conseil.vide'), 5000); }
          else if (b === 2) { if (!vu('rayonVu')) F.jeu.coach(T('conseil.rayon'), 4500); }
          else if (!vu('plaqueVu')) F.jeu.coach(T('conseil.plaque'), 4500);
        } else {
          if (proche(e, a, moi)) sonLimite(b === 1 ? 'chute' : 'zap', 300);
          if (pousseur === moi) { popSur(e, a, T('pop.choc'), 'gros'); F.vibrer(20); }
        }
      } else if (type === EV.RETOUR) {
        S.onde(e.px[a], e.pd[a], 0x5dff9a, 1.1);
        etincelles(e, a, 0x9dffc8, a === moi ? 14 : 6, 0.9, 0.5, 1.0, -1);
        if (a === moi) { F.jouerSon('retour'); if (b > 0 && !vu('sasVu')) F.jeu.coach(T('conseil.sas'), 4000); }
      } else if (type === EV.SAS) {
        if (a === moi) {
          F.jouerSon('sas'); F.vibrer(12);
          popSur(e, a, T('pop.sas'));
          S.onde(e.px[a], O.piste(e.ca).sas[b], 0x5dff9a, 1.4);
          if (!vu('sasVu')) F.jeu.coach(T('conseil.sas'), 4000);
        }
      } else if (type === EV.TURBO) {
        etincelles(e, a, 0xffd23a, a === moi ? 10 : 4, 0.8, 0.35, 0.2, 4);
        if (a === moi) {
          F.jouerSon('turbo'); F.vibrer(16);
          popSur(e, a, T('pop.turbo'));
          if (!vu('turboVu')) F.jeu.coach(T('conseil.turbo'), 3500);
        }
      } else if (type === EV.ARRIVEE) {
        // b : place d'arrivée. Le premier arrivé lance les 15 dernières secondes.
        etincelles(e, a, F.couleur(e, a), a === moi ? 16 : 6, 1.2, 0.6, 1.0);
        if (a === moi) {
          F.jouerSon(b === 1 ? 'dore' : 'marque'); F.vibrer(40);
          if (b === 1) F.jeu.annonce(T('hud.moiPremier'), { ms: 1800 });
          else F.jeu.annonce(T('hud.abord'), { ms: 1400 });
        } else {
          sonLimite('pop', 120, { h: Math.max(0, 6 - b) });
          if (b === 1 && moi >= 0 && !e.ar[moi]) {
            F.jeu.annonce(T('hud.premier'), { ms: 1800, petit: true });
            if (!vu('premierVu')) F.jeu.coach(T('conseil.premier'), 4000);
          }
        }
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis l'équipe ou la charge.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      if (!vu('aideCharge')) return T('aide.charge');
      return T('aide.jeu');
    },
    nouvelleManche: function () { annonces.fin = false; },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis places additionnées, puis ratés :
    // la même règle que la simulation).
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
          detail = T('bilan.rates', { n: O.ratesEquipe(e, t) });
        }
        r.push({ t: t, rang: rang, valeur: valeur, detail: detail });
      }
      return r;
    },
    // Étoiles : victoire ; à bord en a secondes au plus ; à bord avec b ratés au plus.
    etoiles: function (e, moi, L, gagne) {
      var ar = e.ar[moi];
      return (gagne ? 1 : 0) | (ar > 0 && ar - e.t0 <= L.a * 20 ? 2 : 0) | (ar > 0 && e.nrt[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.temps', { n: L.a }), L.b ? T('defi.rates', { n: L.b }) : T('defi.sansRate')];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return [qui, T('carte.' + O.CARTES[L.ca]), T('info.longueur', { n: Math.round(O.piste(L.ca).long / 1000) })].join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [];
      if (e.nm > 1) l.push([T('st.victoires'), F.nombre(e.nv[moi])]);
      else {
        l.push([T('st.place'), F.nombre(e.pl[moi] || 0)]);
        l.push([T('st.temps'), e.ar[moi] ? secondes(e.ar[moi] - e.t0) : '–']);
      }
      l.push([T('st.rates'), F.nombre(e.nrt[moi])]);
      l.push([T('st.sauts'), F.nombre(e.ns[moi])]);
      if (e.nm > 1) l.push([T('st.turbos'), F.nombre(e.nu[moi])]);
      l.push([T('st.renverses'), F.nombre(e.nh[moi])]);
      l.push([T('st.pousses'), F.nombre(e.nf[moi])]);
      return l;
    },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties
    // entre robots (outils/essais.mjs apercus) : le joueur au milieu d'un peloton devant un danger.
    apercu: function (n) {
      // Moments trouvés en rejouant des courses entre robots : le joueur 3e ou 4e, au milieu d'un peloton,
      // devant un danger (portes blindées au début de la carrière, labo en équipes, rayons du pont à huit).
      var L6 = O.NIVEAUX[5];
      var A = [null,
        { graine: 2, ticks: 217, config: { niv: 6, camps: L6.n, ctl: [0, 1, 2, 1, 2, 1, 2, 1].slice(0, L6.n) } },
        { graine: 18, ticks: 340, mode: 'equipes', carte: 'labo' },
        { graine: 7, ticks: 460, mode: 'chacun8', carte: 'pont' }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      if (A.mode) { A.config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine); if (A.carte) A.config.carte = A.carte; }
      return { graine: A.graine, ticks: A.ticks, config: A.config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; M.ne = e.ne; }
      annonces.man = e.man; annonces.fin = true;
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };

  // Capsule qui décolle (dessin de la scène) : grondement, plus fort pour la mienne.
  F.scene.G.surDecollage = function (c) {
    var M = F.jeu.M;
    if (M && c === M.moi) F.jouerSon('capsule'); else sonLimite('capsule', 900);
  };

  // Conseils de route : à l'approche d'une nouveauté du parcours, une fois pour toutes.
  var CONSEILS = { p: 'conseil.porte', g: 'conseil.gravite', v: 'conseil.vent', c: 'conseil.conduit', e: 'aide.danger', r: 'aide.danger', o: 'aide.danger' };
  var VUS = { p: 'porteVue', g: 'graviteVue', v: 'ventVu', c: 'conduitVu', e: 'dangerVu', r: 'dangerVu', o: 'dangerVu' };
  var routeT = 0;
  function conseilsDeRoute(e, moi) {
    var t = performance.now();
    if (t - routeT < 400 || !O.enCourse(e, moi)) return;
    routeT = t;
    var M = F.jeu.M;
    if (M && M.coachJusqua && t < M.coachJusqua) return;            // un conseil à la fois
    var Pst = O.piste(e.ca), d = e.pd[moi], l = Pst.pieces;
    for (var i = 0; i < l.length; i++) {
      var p = l[i], cle = CONSEILS[p.s];
      if (!cle || P.vus[VUS[p.s]]) continue;
      var ec = p.d - p.b - d;
      if (ec > 0 && ec < 9000) { P.vus[VUS[p.s]] = 1; F.jeu.coach(T(cle), 4500); return; }
    }
  }
})();
