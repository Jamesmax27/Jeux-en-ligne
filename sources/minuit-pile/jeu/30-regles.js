/*
 * 30-regles (Minuit Pile) : ce que l'enveloppe commune demande au jeu. Trois boutons (Sauter, Se baisser,
 * Charger), croix à huit directions tournée selon la caméra, pseudos au-dessus des chats, trophées ou chats
 * debout de chaque équipe, entracte, sons et effets des évènements, conseils, étoiles et défis de la
 * carrière, bilan, images du jeu.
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
  function debout(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && e.eq[c] === t) n++; return n; }
  function deboutTous(e) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c]) n++; return n; }
  // Temps tenu par une équipe dans la manche (celui de son dernier chat sorti).
  function tenu(e, t) { var m = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t && e.sv[c] > m) m = e.sv[c]; return m; }
  function duree(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }
  // Le cadran a-t-il des aiguilles hautes ? des demi-tours ?
  function aHautes(ca) { return O.PROGRAMMES[ca].b.some(function (b) { return b[2]; }); }
  function aSens(ca) { return O.PROGRAMMES[ca].s.length > 0; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }
  function etincelles(x, y, h, couleur, n, force, duree, gravite) {
    F.scene.emettre(x / 1000, h, y / 1000, couleur, n, force, duree, gravite === undefined ? 5 : gravite);
  }
  // Ordre de geste : envoyé s'il est possible maintenant ou dans deux ticks (en ligne, un ordre part avec un
  // peu de retard ; s'il arrive trop tôt, la simulation l'ignore).
  function gestePossible(e, c, k) { return O.peutGeste(e, c, k) || O.peutGeste(e, c, k + 2); }
  var appuisTropTot = 0;

  // Icônes des boutons (dessinées, sans texte) : sauter par-dessus une barre, se baisser sous une barre,
  // coup d'épaule.
  var SAUTER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l6.5 7.2h-4.1v4.6H9.6V9.7H5.5z" fill="currentColor"/><rect x="2.5" y="17.5" width="19" height="3.6" rx="1.8" fill="currentColor"/></svg>';
  var BAISSER = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="2.9" width="19" height="3.6" rx="1.8" fill="currentColor"/><path d="M12 21.5l6.5-7.2h-4.1V9.7H9.6v4.6H5.5z" fill="currentColor"/></svg>';
  var CHARGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 7.5h6M.8 12h6.4M1.5 16.5h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10.2 4.2c4.3-.9 9.6 1.6 11.3 6.6.5 1.4-.4 2.7-1.8 2.7h-3.1l1.7 5.7c.2.8-.7 1.4-1.4.9l-6.2-4.6c-1.6-1.2-2.4-3.1-2.1-5.1z" fill="currentColor"/></svg>';

  F.regles = {
    // Sauter près du pouce (en bas à droite) ; Se baisser au-dessus (téléphone droit) ou à sa gauche.
    actions: [
      { id: 'sauter', cle: 'action.sauter', svg: SAUTER, touches: ['Space', 'KeyJ', 'Numpad0'] },
      { id: 'baisser', cle: 'action.baisser', svg: BAISSER, touches: ['KeyX', 'KeyC', 'KeyK'] },
      { id: 'charger', cle: 'action.charger', svg: CHARGER, touches: ['Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyL'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 76, base: 220, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 120, base: 220, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit). o.v : volume (1 par défaut).
    sons: {
      // Saut : un ressort qui monte. Baisse : un souffle qui descend.
      saut: function (o, x) { var v = (o && o.v) || 1; x.note('sine', 330, 760, 0.14, 0.12 * v); x.bruit(0.08, 0.03 * v, 'highpass', 2500, 5000); },
      baisse: function (o, x) { var v = (o && o.v) || 1; x.note('triangle', 520, 240, 0.14, 0.1 * v); x.bruit(0.12, 0.04 * v, 'lowpass', 1800, 400); },
      // Aiguille basse qui arrive sur moi : un « tac » grave de balancier. Haute : un sifflet clair.
      basse: function (o, x) { x.note('triangle', 196, 150, 0.1, 0.16); x.bruit(0.05, 0.07, 'lowpass', 900, 300); },
      haute: function (o, x) { x.note('sine', 1180, 1560, 0.11, 0.08); x.note('sine', 1560, 1560, 0.06, 0.04, 0.06); },
      // Aiguille franchie, et franchie au tout dernier moment.
      franchi: function (o, x) { x.bruit(0.16, 0.06, 'bandpass', 900, 2600); x.note('sine', 880, 1320, 0.08, 0.05); },
      pile: function (o, x) { x.note('sine', 1320, 1320, 0.22, 0.11); x.note('sine', 1980, 1980, 0.26, 0.08, 0.05); x.note('triangle', 2640, 2640, 0.18, 0.04, 0.1); },
      // Touché par une aiguille : un « bong » et un sifflet qui s'envole.
      touche: function (o, x) { x.note('square', 160, 90, 0.18, 0.1); x.bruit(0.15, 0.16, 'lowpass', 1200, 200); x.note('sine', 600, 1800, 0.45, 0.06, 0.08); },
      // Cloche de l'horloge (annonces) : partiels d'une cloche qui s'éteignent lentement.
      cloche: function (o, x) { [[1, 0.12], [2.0, 0.06], [2.76, 0.04], [5.4, 0.02]].forEach(function (p) { x.note('sine', 523 * p[0], 523 * p[0], 1.1, p[1]); }); },
      // Minuit : trois grands coups de cloche.
      minuit: function (o, x) {
        for (var i = 0; i < 3; i++) [[1, 0.16], [2.0, 0.07], [2.76, 0.05], [4.1, 0.03]].forEach(function (p) { x.note('sine', 262 * p[0], 262 * p[0], 1.4, p[1], i * 0.45); });
        x.bruit(0.4, 0.05, 'bandpass', 600, 300);
      },
      // Tic de l'horloge qui s'emballe après minuit.
      tic: function (o, x) { x.bruit(0.03, 0.09, 'highpass', 3500, 6000); x.note('square', 2400, 2400, 0.02, 0.02); },
      // Nouvelle aiguille posée : un « clac » métallique.
      aiguille: function (o, x) { x.note('square', 240, 120, 0.12, 0.06); x.bruit(0.16, 0.08, 'bandpass', 2400, 900); },
      // Demi-tour : un souffle qui s'arrête et repart.
      sens: function (o, x) { x.bruit(0.25, 0.08, 'bandpass', 2000, 500); x.bruit(0.25, 0.08, 'bandpass', 500, 2000, 0.25); },
      // Coup d'épaule : un souffle qui monte ; choc : un coup mat et une note qui tombe.
      charge: function (o, x) { x.bruit(0.24, 0.13, 'bandpass', 500, 2600); x.note('sawtooth', 130, 380, 0.16, 0.04); },
      choc: function (o, x) { x.bruit(0.18, 0.22, 'lowpass', 1100, 180); x.note('square', 170, 70, 0.16, 0.08); x.note('sine', 900, 1300, 0.12, 0.05, 0.12); },
    },

    // La caméra regarde le cadran depuis le côté du départ du joueur : « vers le haut de l'écran », c'est vers
    // le moyeu. On tourne donc la direction des flèches dans le repère de la simulation : droite de l'écran =
    // (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (e.ph !== 1 || !e.vi[moi]) return null;
      if (id === 'charger') {
        if (!(e.fl & O.F_CHARGE)) return null;
        return O.peutCharger(e, moi, k) || O.peutCharger(e, moi, k + 2) ? [5] : null;
      }
      if (id === 'baisser' && !(e.fl & O.F_HAUTE)) return null;
      if (id !== 'sauter' && id !== 'baisser') return null;
      if (gestePossible(e, moi, k)) return [id === 'sauter' ? 2 : 3];
      // Appuis répétés pendant un geste : un conseil, une fois.
      if (O.geste(e, moi, k) && ++appuisTropTot >= 3 && !vu('vite')) F.jeu.coach(T('conseil.vite'), 4200);
      return null;
    },

    // Haut de l'écran : en ligne, les trophées de chaque équipe ; en carrière, ses chats encore debout.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.nm > 1 ? e.pt[t] : debout(e, t);
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: (e.ph === 1 || e.ph === 2) && !debout(e, t) };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, n = e.fr[moi];
      // Les trophées de chaque équipe sont déjà dans les pastilles du haut : ici, ses aiguilles franchies.
      var note = !e.vi[moi] && e.ph === 1 ? T('hud.spectateur') : T('hud.franchies', { n: n });
      return { valeur: String(n), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: e.rb[t] >= 99 ? T('ent.debout', { total: e.pt[t] }) : T('ent.sorti', { t: duree(tenu(e, t)), total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.SAUT || type === EV.BAISSE) {
        var nom = type === EV.SAUT ? 'saut' : 'baisse';
        if (a === moi) F.jouerSon(nom); else sonLimite(nom, 180, { v: 0.4 });
      } else if (type === EV.FRANCHI) {
        var haute = !!e.gT[b];
        etincelles(e.px[a], e.py[a], haute ? 0.4 : 0.9, haute ? 0x45d6ff : 0xffb347, a === moi ? (c ? 12 : 5) : 2, 0.7, 0.35);
        if (a === moi) {
          if (c) { F.jouerSon('pile'); popSur(e, a, T('pop.pile'), 'gros'); F.vibrer(18); if (!vu('pileVu')) F.jeu.coach(T('conseil.pile'), 4200); }
          else { F.jouerSon('franchi'); if (!vu('sautVu')) F.jeu.coach(T('conseil.saut'), 4200); }
        }
      } else if (type === EV.SORTI) {
        // a : le chat touché ; b : l'aiguille ; c : 1 + celui qui l'a bousculé juste avant (0 : personne).
        var pousse = c - 1, coul = e.gT[b] ? 0x45d6ff : 0xffb347;
        etincelles(e.hx[a], e.hy[a], 0.8, 0xfff3a8, a === moi ? 18 : 10, 1.3, 0.55);
        S.onde(e.hx[a], e.hy[a], coul, 1.0);
        S.acclamer(1.6);
        if (a === moi) {
          F.jouerSon('touche'); F.vibrer(90); S.secouer(0.35);
          // Touché par la dernière aiguille de la manche : le tableau de fin de manche s'ouvre aussitôt et dit
          // tout ; ni annonce ni conseil par-dessous.
          if (e.ph !== 1) return;
          F.jeu.annonce(T('hud.touche'), { ms: 1700, petit: T(e.man + 1 < e.nm ? 'hud.touchePetitSuite' : 'hud.touchePetit') });
          if (pousse >= 0 && !vu('renverseSorti')) F.jeu.coach(T('conseil.renverse'), 4500);
          else if (e.gT[b] && !vu('hauteRatee')) F.jeu.coach(T('conseil.haute'), 4500);
          else F.jeu.coach(T(e.man + 1 < e.nm ? 'conseil.touche' : 'conseil.toucheFin'), 3500);
        } else {
          sonLimite('elimine', 200);
          popSur(e, a, T(pousse === moi ? 'pop.pousse' : 'pop.sorti'), pousse === moi ? 'gros' : '');
          if (pousse === moi && !vu('pousseVu')) F.jeu.coach(T('conseil.pousse'), 4200);
          var reste = deboutTous(e);
          if (e.ph !== 1) return;
          if (e.vi[moi] && e.eq[a] === e.eq[moi] && e.nt < e.n) F.jeu.annonce(T('hud.sortiAutre', { nom: F.nomCamp(e, a, moi) }), { ms: 1300 });
          else if (e.vi[moi] && reste > 1 && reste <= 3 && e.nc > 3) F.jeu.annonce(T('hud.reste', { n: reste }), { ms: 1300 });
        }
      } else if (type === EV.ANNONCE) {
        // a : 2 nouvelle aiguille (b), 3 demi-tour (b : anneau), 4 minuit.
        F.jouerSon('cloche'); S.cloche(0.8);
        if (a === 2) F.jeu.annonce(T(e.gT[b] ? 'hud.nouvelleHaute' : 'hud.nouvelle'), { ms: 1500 });
        else if (a === 3) F.jeu.annonce(T('hud.sensBientot'), { ms: 1500 });
        else if (a === 4) F.jeu.annonce(T('hud.minuitBientot'), { ms: 1600 });
      } else if (type === EV.AIGUILLE) {
        F.jouerSon('aiguille');
      } else if (type === EV.SENS) {
        F.jouerSon('sens'); S.secouer(0.12);
        F.jeu.annonce(T('hud.sens'), { ms: 1100 });
        if (!vu('sensVu')) F.jeu.coach(T('conseil.sens'), 4500);
      } else if (type === EV.MINUIT) {
        F.jouerSon('minuit'); S.cloche(1.4); S.secouer(0.25); F.vibrer(40);
        F.jeu.annonce(T('hud.minuit'), { ms: 1800, gros: true, petit: T('hud.minuitPetit') });
        if (!vu('minuitVu')) F.jeu.coach(T('conseil.minuit'), 4500);
      } else if (type === EV.VITESSE) {
        if (b === 1) sonLimite('tic', 300);
      } else if (type === EV.CHARGE) {
        etincelles(e.px[a], e.py[a], 0.6, F.couleur(e, a), a === moi ? 8 : 4, 0.7, 0.35);
        if (a === moi) { F.jouerSon('charge'); F.vibrer(14); }
        else sonLimite('charge', 160, { v: 0.6 });
      } else if (type === EV.CHOC) {
        etincelles(e.px[b], e.py[b], 1.0, 0xfff3a8, 12, 1.3, 0.5);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.12 : 0.32); }
        else sonLimite('choc', 140);
        if (a === moi) { popSur(e, b, T('pop.choc')); if (!vu('chargeFaite')) F.jeu.coach(T('conseil.chargeFaite'), 4200); }
        else if (b === moi && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 4500);
      } else if (type === EV.DOUBLE) {
        etincelles(e.px[a], e.py[a], 1.0, 0xfff3a8, 8, 1.1, 0.45); etincelles(e.px[b], e.py[b], 1.0, 0xfff3a8, 8, 1.1, 0.45);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else sonLimite('choc', 140);
      } else if (type === EV.DEBOUT) {
        if (a === moi && e.cr[moi] > e.k && !vu('etourdi')) F.jeu.coach(T('conseil.etourdi'), 3800);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('cloche');
        // Une manche peut finir en quelques secondes (joueur immobile en duel) : le conseil du départ ne reste
        // pas affiché au-dessus du tableau de fin de manche.
        F.montrer('coach', false); if (M) M.coachJusqua = 0;
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_HAUTE) && aHautes(e.ca) && !vu('aideHaute')) return T('aide.haute');
      if ((e.fl & O.F_SENS) && aSens(e.ca) && !vu('aideSens')) return T('aide.sens');
      if ((e.fl & O.F_CHARGE) && !vu('aideCharge')) return T('aide.charge');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis rangs de toutes les manches, puis
    // aiguilles franchies : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : e.rb[t] >= 99 ? T('bilan.debout') : T('bilan.tenu', { t: duree(tenu(e, t)) }),
          detail: T('bilan.franchies', { n: O.franchies(e, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.fr[moi] >= L.a ? 2 : 0) | (e.fp[moi] >= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.franchir', { n: L.a }), T('defi.pile', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if ((L.fl & O.F_HAUTE) && aHautes(L.ca)) l.push(T('info.hautes'));
      if ((L.fl & O.F_SENS) && aSens(L.ca)) l.push(T('info.sens'));
      if (L.fl & O.F_CHARGE) l.push(T('info.charge'));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      return [
        [T('st.franchies'), F.nombre(e.fr[moi])],
        [T('st.pile'), F.nombre(e.fp[moi])],
        [T('st.survie'), duree(e.sv[moi])],
        [T('st.charges'), F.nombre(e.nb[moi])],
        [T('st.renverses'), F.nombre(e.nh[moi])],
        [T('st.sortis'), F.nombre(e.no[moi])],
      ];
    },
    record: function (e, moi) { return e.fr[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/sim.mjs apercus) : plusieurs chats debout, une aiguille tout près de l'un d'eux.
    apercu: function (n) {
      var A = [null,
        { graine: 2, ticks: O.PREPARATION + 345, mode: 'chacun8' },
        { graine: 14, ticks: O.PREPARATION + 327, mode: 'equipes' },
        { graine: 11, ticks: O.PREPARATION + 329, mode: 'chacun8' }][n] || null;
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      if (A.mode) A.config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine);
      return { graine: A.graine, ticks: A.ticks, config: A.config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; M.ne = e.ne; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
