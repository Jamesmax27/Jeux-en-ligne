/*
 * 30-regles (Coups de Tonnerre) : ce que l'enveloppe commune demande au jeu — bouton Tirer (tenu pour
 * charger, la boule part au relâchement), croix à huit directions tournée selon la caméra, pseudos au-dessus
 * des esprits, poussés de chaque équipe, entracte, sons et effets des évènements, conseils, étoiles et défis
 * de la carrière, bilan, images du jeu.
 *
 * Relâchement du bouton : l'enveloppe ne transmet que l'appui (F.jeu.action('tirer')). Le jeu écoute lui-même
 * le relâchement (doigt ou souris levés ou sortis du bouton, touche relâchée, fenêtre qui perd le clavier) et
 * envoie alors l'action 'tirerLache' (ordre [3]). Un bouton encore tenu au « Partez ! » renvoie l'appui.
 */
(function () {
  'use strict';
  var F = window.FETE, O = F.O, T = F.T, EV = O.EV, P = F.P, TR = F.TR, SIM = F.SIM;
  var TOUCHES = ['Space', 'Enter', 'NumpadEnter', 'KeyE', 'KeyF', 'KeyX'];

  function ntDe(L) { if (!L.eq) return L.n; var m = 0; L.eq.forEach(function (t) { if (t + 1 > m) m = t + 1; }); return m; }
  function presente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }
  function membre(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return c; return -1; }
  function nomDe(e, t, moi) { return e.nt === e.n ? F.nomCamp(e, membre(e, t), moi) : F.nomEquipe(e, t); }
  function vu(cle) { if (P.vus[cle]) return true; P.vus[cle] = 1; return false; }
  function equipes(e) { var l = []; for (var t = 0; t < e.nt; t++) if (presente(e, t)) l.push(t); return l; }
  function secondes(ticks) { return F.duree(Math.max(0, ticks) * O.TICK); }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  // Étincelles là où se trouve un esprit de la simulation.
  function etincelles(e, c, couleur, n, force, duree, h) {
    F.scene.emettre(e.px[c] / 1000, h || 0.8, e.py[c] / 1000, couleur, n, force, duree, 4);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 12, texte, classe);
  }

  // --- Bouton tenu : doigts ou souris posés sur le bouton, touches enfoncées --------------------------------
  var tenus = { doigts: {}, touches: {} }, ecoute = false;
  function tenu() {
    var k;
    for (k in tenus.doigts) if (tenus.doigts[k]) return true;
    for (k in tenus.touches) if (tenus.touches[k]) return true;
    return false;
  }
  function lacher() { if (!tenu() && F.jeu && F.jeu.M) F.jeu.action('tirerLache'); }
  function ecouter() {
    if (ecoute) return;
    var b = document.getElementById('act-tirer');
    if (!b) return;
    ecoute = true;
    b.addEventListener('pointerdown', function (ev) { tenus.doigts[ev.pointerId] = 1; });
    function lever(ev) { if (tenus.doigts[ev.pointerId]) { delete tenus.doigts[ev.pointerId]; lacher(); } }
    window.addEventListener('pointerup', lever, true);
    window.addEventListener('pointercancel', lever, true);
    b.addEventListener('pointerleave', lever);
    document.addEventListener('keydown', function (ev) {
      if (ev.ctrlKey || ev.altKey || ev.metaKey || TOUCHES.indexOf(ev.code) < 0) return;
      tenus.touches[ev.code] = 1;
    });
    document.addEventListener('keyup', function (ev) {
      if (!tenus.touches[ev.code]) return;
      delete tenus.touches[ev.code]; lacher();
    });
    window.addEventListener('blur', function () {
      var avant = tenu();
      tenus.doigts = {}; tenus.touches = {};
      if (avant) lacher();
    });
  }

  // Bouton Tirer : une boule d'électricité traversée d'un éclair.
  var TIRER = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.6" fill="none" stroke="currentColor" stroke-width="1.7" opacity=".55"/><path d="M13.7 3.4 6.6 13.3h4.7l-1.4 7.4 7.3-10.2h-4.8z" fill="currentColor"/></svg>';

  F.regles = {
    actions: [
      { id: 'tirer', cle: 'action.tirer', svg: TIRER, touches: TOUCHES },
    ],
    fleches: 'croix8',
    commandes: 'doigt',              // écran tactile : au doigt ou aux flèches, au choix du joueur (doigt au départ)
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 74, base: 196, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 126, base: 174.6, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Boule qui part : plus grave et plus longue quand elle est chargée.
      tir: function (o, x) {
        var f = Math.min(1, ((o && o.q) || 0) / O.CHARGE_MAX);
        x.note('sawtooth', 980 - f * 560, 240 - f * 120, 0.12 + f * 0.2, 0.05 + f * 0.04);
        x.bruit(0.1 + f * 0.28, 0.07 + f * 0.08, 'bandpass', 3200 - f * 1900, 900);
      },
      // La charge commence : un bourdonnement qui monte.
      charge: function (o, x) { x.note('sine', 170, 540, 0.7, 0.035); x.note('square', 85, 270, 0.7, 0.012); x.bruit(0.6, 0.025, 'bandpass', 700, 2600); },
      // Boule qui touche : un grésillement et une note qui retombe.
      touche: function (o, x) {
        var f = Math.min(1, ((o && o.q) || 0) / O.CHARGE_MAX);
        x.bruit(0.14 + f * 0.12, 0.16 + f * 0.08, 'highpass', 2600, 6500);
        x.note('square', 1500 - f * 500, 260, 0.12 + f * 0.1, 0.05 + f * 0.03);
      },
      // Un esprit tombe du nuage : un sifflement qui descend.
      chute: function (o, x) { x.note('sine', 920, 150, 0.75, 0.07); x.bruit(0.6, 0.04, 'lowpass', 1400, 220); },
      // Le bord se prépare à partir : grondement sourd.
      gronde: function (o, x) { x.bruit(0.9, 0.12, 'lowpass', 280, 80); x.note('sine', 58, 44, 0.85, 0.07); },
      // Un morceau du nuage se dissipe : un souffle.
      dissipe: function (o, x) { x.bruit(0.75, 0.08, 'bandpass', 1500, 380); },
      // Boule brisée sur une pierre de foudre.
      arret: function (o, x) { x.bruit(0.14, 0.12, 'bandpass', 2400, 900); x.note('triangle', 700, 350, 0.1, 0.05); },
      // Tonnerre au loin, un peu après l'éclair.
      tonnerre: function (o, x) { var r = (o && o.retard) || 0; x.bruit(1.7, 0.09, 'lowpass', 420, 60, r); x.bruit(0.35, 0.06, 'lowpass', 900, 200, r); },
    },

    // La caméra regarde le nuage depuis le côté du départ du joueur : « vers le haut de l'écran », c'est vers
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
    // Tirer : appui (la charge commence) puis relâchement (la boule part). Rien n'est filtré par la recharge :
    // la simulation fait attendre la charge.
    action: function (id, e, M) {
      if (e.ph !== 1) return null;
      if (id === 'tirer') return O.debout(e, M.moi) ? [2] : null;
      if (id === 'tirerLache') return [3];
      return null;
    },
    entrer: function () { ecouter(); },

    // Haut de l'écran : esprits poussés dans le vide par chaque équipe pendant la manche ; une équipe tombée
    // est grisée.
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        return { couleur: F.couleurEquipe(t), texte: String(e.ms[t]), moi: t === moi, hors: e.ph === 1 && !O.equipeDebout(e, t) };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi];
      var note = e.ph === 1 && e.ou[moi] ? T('hud.tombe') : e.nm > 1 ? T('hud.points', { n: e.pt[t] }) : T('hud.pousses', { n: e.npo[moi] });
      return { valeur: String(e.npo[moi]), note: note };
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
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.CHARGE) {
        if (a === moi) { F.jouerSon('charge'); F.vibrer(10); }
      } else if (type === EV.TIR) {
        // a : tireur, b : charge.
        S.onde(e.px[a], e.py[a], F.couleur(e, a), 0.5 + b / O.CHARGE_MAX * 0.7);
        if (a === moi) {
          F.jouerSon('tir', { q: b }); F.vibrer(b >= O.CHARGE_MAX ? 30 : 14);
          if (b < 6 && !P.vus.tirFait) { P.vus.tirFait = 1; F.jeu.coach(T('conseil.tir'), 4500); }
        } else sonLimite('tir', 110, { q: b });
      } else if (type === EV.TOUCHE) {
        // a : tireur, b : esprit touché, c : charge de la boule.
        var f = c / O.CHARGE_MAX;
        etincelles(e, b, F.couleur(e, a), 8 + Math.round(f * 14), 0.9 + f * 1.1, 0.45, 0.8);
        S.onde(e.px[b], e.py[b], F.couleur(e, a), 0.7 + f * 0.9);
        if (a === moi || b === moi) {
          F.jouerSon('touche', { q: c }); F.vibrer(a === moi ? 20 : 50 + Math.round(f * 60));
          S.secouer(a === moi ? 0.06 + f * 0.1 : 0.15 + f * 0.3);
        } else sonLimite('touche', 120, { q: c });
        if (a === moi) {
          popSur(e, b, T('pop.zap'), f > 0.7 ? 'gros' : '');
          if (!vu('toucheFaite')) F.jeu.coach(T('conseil.touche'), 4500);
        } else if (b === moi && !vu('toucheMoi')) F.jeu.coach(T('conseil.toucheMoi'), 4500);
      } else if (type === EV.CHUTE) {
        // a : esprit qui tombe, b : adversaire crédité (−1 : personne).
        etincelles(e, a, F.couleur(e, a), 10, 1.0, 0.6, 0.4);
        if (a === moi) {
          F.jouerSon('chute'); F.vibrer(120); sonLimite('elimine', 300);
          // Seulement si la manche continue sans lui (sinon l'entracte arrive aussitôt et couvrirait le conseil) ;
          // « tu reviens à la manche suivante » seulement s'il y en a une.
          if (e.ph === 1 && O.equipesDebout(e) >= 2) {
            if (e.nm > 1) { if (!vu('tombe')) F.jeu.coach(T('conseil.tombe'), 5000); }
            else if (!vu('tombeFin')) F.jeu.coach(T('conseil.tombeFin'), 5000);
          }
        } else sonLimite('chute', 180);
        if (b === moi) {
          F.jouerSon('pop', { h: 3 }); popSur(e, a, T('pop.dehors'), 'gros');
          if (!vu('pousseFait')) F.jeu.coach(T('conseil.pousse'), 4500);
        }
      } else if (type === EV.ANNONCE) {
        F.jouerSon('gronde');
        F.jeu.annonce(T(a < e.nr ? 'hud.bord' : 'hud.coeur'), { ms: 1500 });
        if (!vu('bordVu')) F.jeu.coach(T('conseil.bord'), 4800);
      } else if (type === EV.DISSIPE) {
        sonLimite('dissipe', 300);
        S.secouer(0.05);
      } else if (type === EV.ARRET) {
        // a, b : où la boule s'est brisée ; c : sa charge.
        S.emettre(a / 1000, 0.66, b / 1000, 0x8ff4ff, 6 + Math.round(c / 4), 0.8, 0.35, 3);
        sonLimite('arret', 120);
      } else if (type === EV.BOUSCULE) {
        if (a === moi || b === moi) sonLimite('pousse', 260);
      } else if (type === EV.MANCHE) {
        // Bouton tenu pendant le compte à rebours : la charge commence au « Partez ! ».
        if (tenu() && F.jeu) F.jeu.action('tirer');
      } else if (type === EV.FIN_MANCHE) {
        // L'entracte s'ouvre au milieu de l'écran : le conseil en cours ne doit pas passer dessous.
        F.montrer('coach', false);
      }
    },

    // Conseil au premier « Partez ! » : la nouveauté du niveau, sinon le principe.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (O.CARTES[e.ca] === 'piliers' && !vu('aidePierres')) return T('aide.pierres');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      if (!vu('aideBord')) return T('aide.bord');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis temps sur le nuage, puis esprits
    // poussés : la même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.tenu', { d: secondes(e.tt[t]) }),
          detail: e.nm > 1 ? T('bilan.tenu', { d: secondes(e.tt[t]) }) : T('bilan.pousses', { n: O.poussees(e, t) }) });
      }
      return r;
    },
    // 1re étoile : gagner ; 2e : pousser assez d'adversaires (victoire ou non) ; 3e : gagner en étant peu touché.
    etoiles: function (e, moi, L, gagne) {
      return (gagne ? 1 : 0) | (e.npo[moi] >= L.a ? 2 : 0) | (gagne && e.nto[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.pousser', { n: L.a }), T('defi.touche', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = L.n === 2 ? T('info.duel') : T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      return [qui, T('carte.' + O.CARTES[L.ca]), T('info.duree', { d: F.duree(L.d * 1000) })].join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      return [
        [T('st.pousses'), F.nombre(e.npo[moi])],
        [T('st.tirs'), F.nombre(e.nti[moi])],
        [T('st.reussis'), F.nombre(e.nre[moi])],
        [T('st.touche'), F.nombre(e.nto[moi])],
        [T('st.tenu'), secondes(e.tt[e.eq[moi]])],
      ];
    },
    record: function (e, moi) { return e.npo[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/sim.mjs apercus) : plusieurs boules en vol, le bord qui clignote, le joueur qui charge.
    apercu: function (n) {
      var A = [null,
        { graine: 4, ticks: 189, mode: 'chacun8' },
        { graine: 3, ticks: 182, mode: 'equipes' },
        { graine: 2, ticks: 188, mode: 'chacun4' }][n] || null;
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
