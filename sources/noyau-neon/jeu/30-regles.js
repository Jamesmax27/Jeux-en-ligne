/*
 * 30-regles (Noyau Néon) : ce que l'enveloppe commune demande au jeu — bouton de la charge, croix à huit
 * directions tournée selon la caméra, pseudos au-dessus des coureurs, points de chaque équipe, entracte,
 * sons et effets des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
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
  // Points affichés : la simulation compte un point par tick (20 par seconde) ; on montre un point par seconde.
  function points(ticks) { return Math.floor(Math.max(0, ticks) / 20); }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Étincelles là où se trouve un coureur de la simulation.
  function etincelles(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 0.9, e.py[c] / 1000, couleur, n, force, duree, 5);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }

  // Bouton de la charge : une épaule lancée et trois traits de vitesse.
  var CHARGE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1.5 7.5h6M.8 12h6.4M1.5 16.5h6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10.2 4.2c4.3-.9 9.6 1.6 11.3 6.6.5 1.4-.4 2.7-1.8 2.7h-3.1l1.7 5.7c.2.8-.7 1.4-1.4.9l-6.2-4.6c-1.6-1.2-2.4-3.1-2.1-5.1z" fill="currentColor"/></svg>';

  // Retour de mon point quand je porte le noyau dans la zone (pastille « ×2 » au moment où j'y entre).
  var dansZoneAvant = false;

  F.regles = {
    actions: [
      { id: 'charge', cle: 'action.charge', svg: CHARGE, touches: ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'] },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 80, base: 220, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 132, base: 196, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Ruée d'épaule : un souffle qui monte.
      charge: function (o, x) { x.bruit(0.24, 0.13, 'bandpass', 500, 2600); x.note('sawtooth', 130, 380, 0.16, 0.04); },
      // Coup d'épaule qui renverse : un choc mat et une petite note qui tombe.
      choc: function (o, x) { x.bruit(0.18, 0.22, 'lowpass', 1100, 180); x.note('square', 170, 70, 0.16, 0.08); x.note('sine', 900, 1300, 0.12, 0.05, 0.12); },
      // Noyau attrapé : une note claire qui monte et son écho.
      noyau: function (o, x) { x.note('sine', 620, 1240, 0.18, 0.11); x.note('triangle', 1240, 1240, 0.22, 0.06, 0.1); x.bruit(0.25, 0.04, 'highpass', 5000, 9000, 0.05); },
      // Zone qui s'allume : une nappe électrique.
      zone: function (o, x) { x.note('sawtooth', 110, 220, 0.55, 0.05); x.note('sine', 880, 880, 0.35, 0.05, 0.15); x.bruit(0.4, 0.05, 'bandpass', 3000, 1200); },
      // Annonce de la prochaine zone : deux bips courts.
      bip: function (o, x) { x.note('square', 1180, 1180, 0.06, 0.05); x.note('square', 1180, 1180, 0.06, 0.05, 0.12); },
    },

    // La caméra regarde le toit depuis le côté du départ du joueur : « vers le haut de l'écran », c'est vers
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
    // Charge : pas avec le noyau dans les bras, ni pendant une culbute, une charge ou la recharge.
    action: function (id, e, M) {
      var moi = M.moi, k = e.k + 1;
      if (id !== 'charge' || e.ph !== 1 || e.nq === moi) return null;
      if (e.cr[moi] > k || e.cu[moi] > k || e.ch[moi] > k) return null;
      return [2];
    },

    // Haut de l'écran : points de chaque équipe dans la manche (un point par seconde).
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.ph === 0 || e.ph === 1 ? points(e.ms[t]) : points(e.rb[t]);
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: false };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi], n = points(e.ms[t]);
      var porte = e.ph === 1 && e.nq === moi, zone = porte && e.zi >= 0 && O.dansZone(e, e.px[moi], e.py[moi]);
      if (zone && !dansZoneAvant) { popSur(e, moi, T('pop.double'), 'gros'); F.jouerSon('pop', { h: 3 }); }
      dansZoneAvant = zone;
      var note = porte ? T('hud.porteur') : e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.marques', { n: n });
      return { valeur: String(n), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T('ent.detail', { p: points(e.rb[t]), total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.CHARGE) {
        etincelles(e, a, F.couleur(e, a), a === moi ? 8 : 4, 0.7, 0.35, 0.6);
        if (a === moi) { F.jouerSon('charge'); F.vibrer(14); }
        else sonLimite('charge', 160);
      } else if (type === EV.CHOC) {
        // Coup d'épaule : le coureur touché fait une culbute ; s'il portait le noyau, il lui échappe.
        etincelles(e, b, 0xfff3a8, 12, 1.3, 0.5, 1.0);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.8);
        if (a === moi || b === moi) { F.jouerSon('choc'); F.vibrer(a === moi ? 30 : 70); S.secouer(a === moi ? 0.12 : 0.32); }
        else sonLimite('choc', 140);
        if (a === moi) {
          popSur(e, b, T('pop.choc'), c ? 'gros' : '');
          if (c && !vu('volFait')) F.jeu.coach(T('conseil.vol'), 4500);
          else if (!vu('chargeFaite')) F.jeu.coach(T('conseil.chargeFaite'), 3800);
        } else if (b === moi) {
          if (c && !vu('renverse')) F.jeu.coach(T('conseil.renverse'), 4500);
        }
      } else if (type === EV.DOUBLE) {
        etincelles(e, a, 0xfff3a8, 8, 1.1, 0.45, 1.0); etincelles(e, b, 0xfff3a8, 8, 1.1, 0.45, 1.0);
        if (a === moi || b === moi) {
          F.jouerSon('choc'); F.vibrer(60); S.secouer(0.25);
          popSur(e, a === moi ? b : a, T('pop.choc'));
          if (!vu('doubleVu')) F.jeu.coach(T('conseil.double'), 4500);
        } else sonLimite('choc', 140);
      } else if (type === EV.PRIS) {
        // b : qui l'avait lâché (−1 : sur son socle) ; c : 1 si on l'a volé à un adversaire.
        S.flashNoyau(F.couleur(e, a));
        if (a === moi) {
          F.jouerSon('noyau'); F.vibrer(35);
          popSur(e, a, T(c ? 'pop.vol' : 'pop.pris'), 'gros');
          if (!vu('prisFait')) F.jeu.coach(T('conseil.pris'), 5000);
          else if (!vu('bouclierVu')) F.jeu.coach(T('conseil.bouclier'), 4500);
        } else {
          sonLimite('apparu', 200);
          if (b === moi) sonLimite('elimine', 300);
        }
      } else if (type === EV.PASSE) {
        // Un coéquipier prend le noyau à son porteur, sans culbute.
        S.flashNoyau(F.couleur(e, a));
        if (a === moi || b === moi) { F.jouerSon('pop', { h: 2 }); F.vibrer(20); }
        if (a === moi) { popSur(e, a, T('pop.pris'), 'gros'); if (!vu('passeFaite')) F.jeu.coach(T('conseil.passe'), 4500); }
      } else if (type === EV.BOUCLIER) {
        // Charge sur un porteur qui vient d'attraper le noyau : elle ne fait rien.
        etincelles(e, b, 0xffffff, 6, 0.8, 0.3, 1.0);
        if (a === moi) {
          F.jouerSon('bloque');
          popSur(e, b, T('pop.bouclier'));
          if (!vu('bouclierVu')) F.jeu.coach(T('conseil.bouclier'), 4500);
        } else if (b === moi) sonLimite('bloque', 200);
      } else if (type === EV.ANNONCE) {
        F.jouerSon('bip');
        if (e.zi >= 0) F.jeu.annonce(T('hud.zoneBientot'), { ms: 1300 });
      } else if (type === EV.ZONE) {
        F.jouerSon('zone');
        F.jeu.annonce(T('hud.zone'), { ms: 1300 });
        S.onde(e.zp[2 * a], e.zp[2 * a + 1], 0xff2fd6, e.zr / 1000);
        if (!vu('zoneVue')) F.jeu.coach(T('conseil.zone'), 4800);
      } else if (type === EV.DEBOUT) {
        if (a === moi && e.cr[moi] > e.k && !vu('etourdi')) F.jeu.coach(T('conseil.etourdi'), 3800);
      } else if (type === EV.REBOND) {
        sonLimite('rebond', 120, { h: a > 200 ? 1.4 : 1 });
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('manche');
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_ZONE) && !vu('aideZone')) return T('aide.zone');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis points de toutes les manches, puis
    // noyaux attrapés : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.marques', { n: points(e.tt[t]) }),
          detail: e.nm > 1 ? T('bilan.marques', { n: points(e.tt[t]) }) : T('bilan.pris', { n: O.pris(e, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.ps[moi] >= L.a * 20 ? 2 : 0) | (e.npr[moi] >= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.garder', { n: L.a }), T('defi.attraper', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if (L.fl & O.F_ZONE) l.push(T('info.zone'));
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.points'), F.nombre(points(e.sc[moi]))], [T('st.garde'), secondes(e.ps[moi])]];
      if (e.fl & O.F_ZONE) l.push([T('st.zone'), secondes(e.pz[moi])]);
      l.push([T('st.pris'), F.nombre(e.npr[moi])]);
      l.push([T('st.vols'), F.nombre(e.nvo[moi])]);
      l.push([T('st.charges'), F.nombre(e.nb[moi])]);
      l.push([T('st.renverses'), F.nombre(e.nh[moi])]);
      return l;
    },
    record: function (e, moi) { return points(e.sc[moi]); },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots : un coureur porte le noyau près de la zone allumée, d'autres lancés vers lui, peu de coureurs collés.
    apercu: function (n) {
      var A = [null,
        { graine: 174, ticks: O.PREPARATION + 915, config: { niv: 16, camps: 8, ctl: [0, 1, 1, 1, 1, 1, 1, 1] } },
        { graine: 112, ticks: O.PREPARATION + 496, mode: 'equipes' },
        { graine: 68, ticks: O.PREPARATION + 523, mode: 'chacun8' }][n] || null;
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
