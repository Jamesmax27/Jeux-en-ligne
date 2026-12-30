/*
 * 30-regles (Alerte Virus) : ce que l'enveloppe commune demande au jeu — bouton Charger (qui devient « Piège »
 * pour un farceur), croix à huit directions tournée selon la caméra, pseudos au-dessus des programmes,
 * équipes encore debout et trophées, entracte, sons et effets des évènements, conseils, étoiles et défis de la
 * carrière, bilan, images du jeu.
 * Le chrono du haut de l'écran est le compte à rebours du virus (e.tE de la simulation) : l'enveloppe le bipe
 * dans ses cinq dernières secondes.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM;

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function debouts(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.vi[c] && e.eq[c] === t) n++; return n; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  function secondes(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }
  function pieges(e) { return (e.fl & O.F_PIEGE) !== 0; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  function etincelles(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 0.9, e.py[c] / 1000, couleur, n, force, duree, 5);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }
  // Annonce un peu plus tard (au « Partez ! », l'enveloppe écrit le sien en même temps).
  function annonceApres(texte, o, ms) {
    var M = F.jeu.M;
    setTimeout(function () { if (F.jeu.M === M && M) alerte(texte, o); }, ms);
  }
  // Grande annonce rouge (« Tu as le virus ! », « Purge ! ») : la classe « gros » de l'enveloppe est faite pour
  // un mot court (« 3 », « Partez ! ») et déborde en phrase ; « alerte » garde la phrase dans l'écran.
  function alerte(texte, o) {
    F.jeu.annonce(texte, o);
    var a = document.getElementById('annonce');
    if (a) a.classList.add('alerte');
  }

  // Bouton de la charge : un programme lancé, trois traits de vitesse.
  var CHARGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.2 8h5.6M.6 12h5.8M1.2 16h5.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M14.6 3.2c3.7 0 6.6 3 6.6 6.6v4.6c0 .9-.5 1.6-1.3 2l-1.1.5.7 2.6c.2.7-.6 1.3-1.2.9l-3.6-2.5h-3.4c-1.7 0-3.1-1.4-3.1-3.1V9.8c0-3.6 2.9-6.6 6.4-6.6z" fill="currentColor"/><path d="M13.4 8.6h6" stroke="#0b1020" stroke-width="1.8" stroke-linecap="round"/></svg>';

  F.regles = {
    actions: [
      { id: 'charge', cle: 'action.charge', svg: CHARGE, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 76, base: 208, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 138, base: 185, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Ruée : un souffle électrique qui monte.
      charge: function (o, x) { x.bruit(0.2, 0.12, 'bandpass', 700, 3200); x.note('sawtooth', 160, 460, 0.15, 0.04); },
      // Bousculade : un choc mat, une petite note qui tombe, un grésillement.
      choc: function (o, x) { x.bruit(0.16, 0.2, 'lowpass', 1200, 200); x.note('square', 190, 80, 0.15, 0.08); x.note('sine', 1000, 1500, 0.1, 0.04, 0.1); },
      // Virus transmis : trois notes qui grésillent, très vite.
      virus: function (o, x) { x.note('square', 880, 1320, 0.05, 0.06); x.note('square', 1320, 660, 0.05, 0.06, 0.05); x.note('sawtooth', 990, 1980, 0.12, 0.05, 0.1); x.bruit(0.15, 0.05, 'highpass', 4000, 9000, 0.02); },
      // Purge : un programme qui se brise en pixels (craquement numérique qui descend).
      purge: function (o, x) {
        x.bruit(0.45, 0.16, 'bandpass', 3000, 300);
        for (var i = 0; i < 6; i++) x.note('square', 1400 - i * 190, 1300 - i * 190, 0.04, 0.05, i * 0.045);
        x.note('sine', 300, 70, 0.5, 0.1, 0.05);
      },
      // Anneau qui s'éteint : une machine qui s'arrête.
      eteint: function (o, x) { x.note('sawtooth', 240, 40, 0.7, 0.07); x.bruit(0.6, 0.06, 'lowpass', 900, 120); },
      // Alarme : deux tons.
      alarme: function (o, x) { x.note('square', 740, 740, 0.1, 0.05); x.note('square', 554, 554, 0.1, 0.05, 0.12); },
      // Piège posé : un petit « blip » de pixels.
      piege: function (o, x) { x.note('square', 1560, 1560, 0.04, 0.05); x.note('square', 1170, 1170, 0.05, 0.05, 0.05); x.bruit(0.08, 0.04, 'highpass', 5000); },
      // Pris dans un piège : une note qui se traîne.
      lent: function (o, x) { x.note('triangle', 600, 180, 0.45, 0.1); x.note('square', 300, 100, 0.35, 0.03, 0.05); },
    },

    // La caméra regarde la salle depuis le côté du départ du joueur : « vers le haut de l'écran », c'est vers
    // le centre. La direction des flèches est donc tournée dans le repère de la simulation (le programme, ou
    // le curseur d'un farceur).
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },
    // Debout : la charge (pas pendant une culbute, une charge ou la recharge). Purgé : le piège, s'il est prêt.
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id !== 'charge' || e.ph !== 1 || !e.ac[moi]) return null;
      if (e.vi[moi]) {
        if (e.cr[moi] > k || e.cu[moi] > k || e.ch[moi] > k) return null;
        return [2];
      }
      if (!pieges(e) || e.pr[moi] > k) return null;
      return [2];
    },

    // Haut de l'écran : chaque équipe ; en ligne, ses trophées, en carrière, ses programmes encore debout.
    // Une équipe toute purgée est grisée.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = debouts(e, t);
        return { couleur: F.couleurEquipe(t), texte: String(e.nm > 1 ? e.pt[t] : n), moi: t === moi, hors: (e.ph === 1 || e.ph === 2) && n === 0 };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi];
      var valeur = String(e.nm > 1 ? e.pt[t] : e.np[moi]), note;
      if (e.ph === 1 && e.iq === moi) note = T('hud.virus');
      else if (e.ph === 1 && e.ac[moi] && !e.vi[moi]) note = T(pieges(e) ? 'hud.farceur' : 'hud.spectateur');
      else note = e.nm > 1 ? T('hud.trophees', { n: e.pt[t] }) : T('hud.passes', { n: e.np[moi] });
      return { valeur: valeur, note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T(e.rb[t] === 99 ? 'ent.debout' : 'ent.purge', { total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.CHARGE) {
        etincelles(e, a, F.couleur(e, a), a === moi ? 8 : 4, 0.7, 0.35, 0.5);
        if (a === moi) { F.jouerSon('charge'); F.vibrer(14); }
        else sonLimite('charge', 160);
      } else if (type === EV.CHOC) {
        // Charge d'un programme sain : l'autre culbute (le virus ne passe pas).
        etincelles(e, b, 0xfff3a8, 12, 1.3, 0.5, 0.9);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.12 : 0.3); }
        else sonLimite('choc', 140);
        if (a === moi) {
          popSur(e, b, T('pop.choc'));
          if (e.iq === b && !vu('bousculeInfecte')) F.jeu.coach(T('conseil.bousculeInfecte'), 4500);
          else if (!vu('chocFait')) F.jeu.coach(T('conseil.choc'), 4200);
        } else if (b === moi && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 4000);
      } else if (type === EV.DOUBLE) {
        etincelles(e, a, 0xfff3a8, 8, 1.1, 0.45, 0.9); etincelles(e, b, 0xfff3a8, 8, 1.1, 0.45, 0.9);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else sonLimite('choc', 140);
      } else if (type === EV.VIRUS) {
        // a : le nouvel infecté ; b : qui le lui a passé (−1 : il est tombé sur lui) ; c : début d'un tour.
        if (b >= 0) S.transmettre(e, b, a);
        else etincelles(e, a, [0xff2a55, 0x2af0ff, 0xffffff], 14, 1.0, 0.6, 1.2);
        if (a === moi) {
          F.jouerSon('virus'); F.vibrer(b >= 0 ? 90 : 50); S.secouer(0.2);
          if (c && e.tq === 0) annonceApres(T('hud.toi'), { ms: 1300, petit: T('hud.toiPetit') }, 900);
          else alerte(T('hud.toi'), { ms: 1300, petit: T('hud.toiPetit') });
          if (!vu('infecteVu')) F.jeu.coach(T('conseil.infecte'), 5200);
        } else {
          sonLimite('virus', 150);
          if (b === moi) {
            popSur(e, a, T('pop.passe'), 'gros');
            F.vibrer(25);
            if (!vu('passeFaite')) F.jeu.coach(T('conseil.passe'), 5000);
          } else {
            popSur(e, a, T('pop.virus'), c ? 'gros' : '');
            if (c && e.tq > 0) F.jeu.annonce(T('hud.saute', { nom: F.nomCamp(e, a, moi) }), { ms: 1200, petit: T('hud.cours') });
          }
        }
      } else if (type === EV.PURGE) {
        // a : purgé (il devient farceur) ; b : programmes encore debout.
        S.eclater(e, a);
        F.jouerSon('purge');
        S.secouer(a === moi ? 0.45 : 0.18);
        if (a === moi) {
          F.vibrer(160);
          if (b > 1) alerte(T('hud.purge'), { ms: 1800, petit: T(pieges(e) ? 'hud.purgePiege' : 'hud.purgeRegarde') });
          if (pieges(e) && b > 1 && !vu('farceurVu')) F.jeu.coach(T('conseil.farceur'), 5500);
        } else {
          popSur(e, a, T('pop.purge'), 'gros');
          if (b > 1) F.jeu.annonce(T('hud.purgeAutre', { nom: F.nomCamp(e, a, moi) }), { ms: 1400, petit: T('hud.reste', { n: b }) });
        }
      } else if (type === EV.ANNEAU) {
        F.jouerSon('alarme');
        if (!vu('anneauVu')) F.jeu.coach(T('conseil.anneau'), 4500);
      } else if (type === EV.ETEINT) {
        F.jouerSon('eteint'); S.secouer(0.12);
      } else if (type === EV.DEBOUT) {
        if (a === moi && e.cr[moi] > e.k && !vu('etourdi')) F.jeu.coach(T('conseil.etourdi'), 3800);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.PIEGE) {
        // a : le farceur ; b : la place du piège.
        S.onde(e.gx[b], e.gy[b], F.couleurEquipe(e.gq[b]), 0.9);
        if (a === moi) { F.jouerSon('piege'); F.vibrer(12); if (!vu('piegeFait')) F.jeu.coach(T('conseil.piege'), 4200); }
        else sonLimite('piege', 300);
      } else if (type === EV.PIEGE_PRIS) {
        // a : le programme ralenti ; c : le farceur qui avait posé le piège.
        S.onde(e.px[a], e.py[a], 0x9fd8ff, 1.1);
        etincelles(e, a, [0x9fd8ff, 0xffffff, F.couleur(e, c)], 10, 0.8, 0.5, 0.5);
        if (a === moi) {
          F.jouerSon('lent'); F.vibrer(80);
          popSur(e, a, T('pop.lent'));
          if (!vu('lentVu')) F.jeu.coach(T('conseil.lent'), 4500);
        } else if (c === moi) { F.jouerSon('bonus'); popSur(e, a, T('pop.piege'), 'gros'); }
        else sonLimite('lent', 300);
      } else if (type === EV.BLOQUE) {
        // a : l'infecté ; b : celui qui vient de lui passer le virus (il ne peut pas le lui rendre tout de suite).
        if (a === moi) {
          F.jouerSon('bloque');
          popSur(e, b, T('pop.bloque'));
          if (!vu('bloqueVu')) F.jeu.coach(T('conseil.bloque'), 4500);
        } else if (b === moi) sonLimite('bloque', 300);
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis la nouveauté du niveau.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (pieges(e) && !vu('aidePiege')) return T('aide.piege');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis survie de toutes les manches, puis virus
    // transmis : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang, valeur: T('bilan.points', { n: e.pt[t] }), detail: T('bilan.passes', { n: O.passes(e, t) }) });
      }
      return r;
    },
    // Étoiles : victoire ; virus transmis au moins a fois ; victoire en le gardant b secondes au plus.
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.np[moi] >= L.a ? 2 : 0) | (gagne && Math.floor(e.ti[moi] / 20) <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.passer', { n: L.a }), T('defi.garder', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if (L.fl & O.F_PIEGE) l.push(T('info.pieges'));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.passes'), F.nombre(e.np[moi])], [T('st.infecte'), secondes(e.ti[moi])], [T('st.charges'), F.nombre(e.nb[moi])], [T('st.renverses'), F.nombre(e.nh[moi])]];
      if (pieges(e)) { l.push([T('st.pieges'), F.nombre(e.npg[moi])]); l.push([T('st.piegesPris'), F.nombre(e.npp[moi])]); }
      return l;
    },
    record: function (e, moi) { return e.np[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots : l'infecté fonce sur quelqu'un, la jauge bien entamée, d'autres s'enfuient ; un farceur au-dessus.
    apercu: function (n) {
      var A = [null,
        { graine: 66, ticks: 1580, mode: 'chacun4' },    // face-à-face final : deux culbutes, deux farceurs, un piège
        { graine: 78, ticks: 2225, mode: 'equipes' },    // j'ai le virus et je charge, entouré de cinq programmes
        { graine: 80, ticks: 1190, mode: 'chacun8' }][n] || null;   // salle rétrécie, j'ai le virus, cinq farceurs, trois pièges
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
