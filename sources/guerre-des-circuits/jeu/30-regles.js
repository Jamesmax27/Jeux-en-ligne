/*
 * 30-regles (Guerre des Circuits) : ce que l'enveloppe commune demande au jeu — croix à huit directions
 * tournée selon la caméra (aucun bouton d'action), pseudos au-dessus des drones, points de chaque équipe et
 * barre des parts du circuit, entracte, sons et effets des évènements, conseils, étoiles et défis de la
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
  // Points affichés : la simulation ajoute chaque seconde la part du circuit en millièmes ; on montre un
  // point par centième du circuit tenu une seconde (100 points par seconde pour tout le circuit).
  function points(m) { return Math.floor(Math.max(0, m) / 10); }
  function part(e, cellules) { return e.P > 0 ? Math.floor(cellules * 100 / e.P) : 0; }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranDrone(e, c);
    if (p) F.jeu.pop(p.x, p.y - 10, texte, classe);
  }

  var popRepris = 0;                               // « Repris ! » au-dessus de mon drone : une fois toutes les 2,5 s

  // Barre des parts du circuit, en haut de l'écran (hud.html) : un segment par équipe, à sa couleur ; le
  // reste (cuivre nu) en sombre. Mise à jour au plus quatre fois par seconde.
  var barre = { el: null, cle: '', t: 0 };
  function peindreBarre(e, moi) {
    var el = barre.el || (barre.el = document.getElementById('parts'));
    if (!el) return;
    var t = performance.now();
    if (t - barre.t < 240) return;
    barre.t = t;
    var l = equipes(e), cle = '';
    var tm = e.eq[moi];
    // Mon équipe d'abord (à gauche), puis les autres dans leur ordre.
    l.sort(function (a, b) { return (a === tm ? -1 : 0) - (b === tm ? -1 : 0) || a - b; });
    var parts = l.map(function (u) { return e.P > 0 ? e.cn[u] * 1000 / e.P : 0; });
    cle = l.join(',') + ':' + parts.map(function (x) { return Math.round(x); }).join(',');
    if (cle === barre.cle) return;
    barre.cle = cle;
    while (el.children.length > l.length) el.removeChild(el.lastChild);
    while (el.children.length < l.length) el.appendChild(F.creer('i'));
    for (var i = 0; i < l.length; i++) {
      var s = el.children[i];
      s.style.width = (parts[i] / 10).toFixed(2) + '%';
      s.style.background = F.css(F.couleurEquipe(l[i]));
      s.className = l[i] === tm ? 'moi' : '';
    }
  }

  // Conseil « cette puce se recharge » : quand je me pose sur le socle d'une puce qui n'est pas prête.
  function suivreRecharge(e, moi) {
    if (e.ph !== 1 || !(e.fl & O.F_PROC) || P.vus.recharge) return;
    var pl = O.plateauDe(e), x = e.px[moi], y = e.py[moi];
    for (var p = 0; p < pl.procs.length; p++) {
      if (e.k < e.xr[p] && O.surSocle(pl.procs[p], x, y) && e.xc[p] !== moi) {
        if (!vu('recharge')) F.jeu.coach(T('conseil.recharge'), 4500);
        return;
      }
    }
  }

  F.regles = {
    actions: [],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 84, base: 196, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 140, base: 174.6, timbre: 'square' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Processeur piraté : une montée d'arpège numérique et un grésillement.
      pirate: function (o, x) {
        x.note('square', 440, 440, 0.07, 0.05); x.note('square', 660, 660, 0.07, 0.05, 0.07); x.note('square', 990, 990, 0.08, 0.05, 0.14);
        x.note('sine', 1320, 1980, 0.25, 0.07, 0.21); x.bruit(0.3, 0.04, 'highpass', 4000, 8000, 0.05);
      },
      // Posé sur une puce : un petit tic qui monte, la seconde commence.
      surProc: function (o, x) { x.note('triangle', 520, 780, 0.1, 0.06); },
      // Puce rechargée : une note claire.
      pret: function (o, x) { x.note('sine', 1040, 1040, 0.12, 0.04); x.note('sine', 1560, 1560, 0.16, 0.03, 0.08); },
      // Surtension ramassée : un éclair électrique.
      surt: function (o, x) { x.bruit(0.32, 0.16, 'bandpass', 1500, 6000); x.note('sawtooth', 90, 720, 0.3, 0.06); x.note('square', 1200, 1800, 0.18, 0.03, 0.12); },
      // Surtension finie : le courant retombe.
      surtFin: function (o, x) { x.note('sawtooth', 520, 120, 0.28, 0.04); },
      // Alarme du balayage : deux tons qui alternent.
      alarme: function (o, x) { for (var i = 0; i < 4; i++) x.note('square', i % 2 ? 660 : 880, i % 2 ? 660 : 880, 0.11, 0.045, i * 0.13); },
      // Passage du faisceau : un souffle qui balaie les aigus.
      faisceau: function (o, x) { x.bruit(1.1, 0.1, 'bandpass', 600, 5200); x.note('sine', 260, 520, 1.0, 0.04); },
      // Je reprends la couleur d'un adversaire : un bip vif.
      repris: function (o, x) { x.note('square', 880, 1320, 0.07, 0.035); },
    },

    // La caméra regarde le circuit depuis un de ses côtés (20-scene, S.cote) : « vers le haut de l'écran »,
    // c'est vers le côté opposé. On tourne donc la direction des flèches dans le repère de la simulation :
    // droite de l'écran = (uy, −ux), bas de l'écran = (ux, uy), u étant le côté de la caméra.
    ordreDirection: function (d, e, M) {
      var jx = d[0] || 0, jy = d[1] || 0;
      if (!jx && !jy) return [1, 0, 0];
      var u = F.scene.cote(e, M.moi);
      var wx = jx * u[1] + jy * u[0], wy = -jx * u[0] + jy * u[1];
      wx = Math.max(-100, Math.min(100, Math.round(wx))); wy = Math.max(-100, Math.min(100, Math.round(wy)));
      return [1, wx, wy];
    },

    // Haut de l'écran : points de chaque équipe dans la manche, et la barre des parts.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      if (e.ph === 0 || e.ph === 1) peindreBarre(e, M.moi);
      return equipes(e).map(function (t) {
        var n = e.ph === 0 || e.ph === 1 ? points(e.ms[t]) : points(e.rb[t]);
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: false };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi];
      suivreRecharge(e, moi);
      var cn = e.ph === 2 ? e.rc[t] : e.cn[t];
      return { valeur: String(points(e.ph === 2 ? e.rb[t] : e.ms[t])), note: T('hud.part', { p: part(e, cn) }) };
    },
    nouvelleManche: function () { barre.cle = ''; barre.t = 0; },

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
      var type = ev[2], a = ev[3], b = ev[4], moi = M.moi, S = F.scene, mt = e.eq[moi];
      if (type === EV.SUR_PROC) {
        if (a === moi) {
          F.jouerSon('surProc');
          if (!vu('surProc')) F.jeu.coach(T('conseil.surProc'), 4000);
        }
      } else if (type === EV.PIRATE) {
        S.pirate(e, b, F.couleur(e, a));
        if (a === moi) {
          F.jouerSon('pirate'); F.vibrer(40);
          popSur(e, a, T('pop.pirate'), 'gros');
          if (!vu('pirate')) F.jeu.coach(T('conseil.pirate'), 5000);
        } else sonLimite('apparu', 400);
      } else if (type === EV.PROC_PRET) {
        if (S.procVisible(e, a)) sonLimite('pret', 500);
      } else if (type === EV.SURT_LA) {
        sonLimite('apparu', 300);
      } else if (type === EV.SURT) {
        S.eclat(e, a);
        if (a === moi) {
          F.jouerSon('surt'); F.vibrer(30);
          popSur(e, a, T('pop.surt'), 'gros');
          if (!vu('surt')) F.jeu.coach(T('conseil.surt'), 4500);
        } else sonLimite('bonus', 300);
      } else if (type === EV.SURT_FIN) {
        if (a === moi) F.jouerSon('surtFin');
      } else if (type === EV.BAL_ANNONCE) {
        F.jouerSon('alarme');
        F.jeu.annonce(T('hud.balayage'), { ms: 1500 });
        if (!vu('bal')) F.jeu.coach(T('conseil.bal'), 4500);
      } else if (type === EV.BAL) {
        F.jouerSon('faisceau');
      } else if (type === EV.BAL_FIN) {
        if (a > 0 && !vu('efface')) F.jeu.coach(T('conseil.efface'), 4000);
      } else if (type === EV.RECOUVRE) {
        if (a === moi) {
          sonLimite('repris', 700);
          if (performance.now() - popRepris < 2500) return;
          popRepris = performance.now();
          popSur(e, a, T('pop.recouvre'));
          if (!vu('recouvre')) F.jeu.coach(T('conseil.recouvre'), 4500);
        } else if (b === mt && e.eq[a] !== mt) {
          if (!vu('recouvert')) F.jeu.coach(T('conseil.recouvert'), 4500);
        }
      } else if (type === EV.FIN_MANCHE) {
        F.jouerSon('manche');
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis la nouveauté du niveau.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if ((e.fl & O.F_PROC) && !vu('aideProc')) return T('aide.proc');
      if ((e.fl & O.F_SURT) && !vu('aideSurt')) return T('aide.surt');
      if ((e.fl & O.F_BAL) && !vu('aideBal')) return T('aide.bal');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis points de toutes les manches, puis
    // cases peintes : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.marques', { n: points(e.tt[t]) }),
          detail: e.nm > 1 ? T('bilan.marques', { n: points(e.tt[t]) }) : T('bilan.part', { p: part(e, e.rc[t]) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.mx[e.eq[moi]] >= L.a * 10 ? 2 : 0) | (e.nh[moi] >= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.part', { n: L.a }), T('defi.pirater', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca])];
      if (L.fl & O.F_SURT) l.push(T('info.surt'));
      if (L.fl & O.F_BAL) l.push(T('info.bal'));
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [[T('st.points'), F.nombre(points(e.sc[moi]))],
        [T('st.part'), T('st.pourcent', { p: Math.floor(e.mx[e.eq[moi]] / 10) })],
        [T('st.cellules'), F.nombre(e.pc[moi])],
        [T('st.recouvertes'), F.nombre(e.rv[moi])],
        [T('st.pirates'), F.nombre(e.nh[moi])]];
      if (e.fl & O.F_BAL) l.push([T('st.effacees'), F.nombre(e.bz[moi])]);
      else if (e.fl & O.F_SURT) l.push([T('st.surt'), F.nombre(e.ns[moi])]);
      else l.push([T('st.reseau'), F.nombre(e.pp[moi])]);
      return l;
    },
    record: function (e, moi) { return points(e.tt[e.eq[moi]]); },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/apercus.mjs) : circuit déjà très peint, une bande qui clignote ou un éclair proche.
    apercu: function (n) {
      var A = [null,
        { graine: 35, ticks: 864, mode: 'chacun8' },    // une bande clignote juste à côté de moi, en surtension
        { graine: 17, ticks: 883, mode: 'equipes' },    // je suis posé sur une puce, son anneau à moitié plein
        { graine: 32, ticks: 978, mode: 'chacun4' }][n] || null;   // le faisceau à mi-chemin de sa bande
      if (!A) A = { graine: 1, ticks: O.PREPARATION + 300, mode: 'chacun4' };
      if (A.mode) A.config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine);
      return { graine: A.graine, ticks: A.ticks, config: A.config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; }
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
      barre.cle = ''; barre.t = 0;
      if (M) peindreBarre(e, M.moi);
    },
  };
})();
