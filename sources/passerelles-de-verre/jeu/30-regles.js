/*
 * 30-regles (Passerelles de Verre) : ce que l'enveloppe commune demande au jeu — croix à quatre directions et
 * aucun bouton (un appui, un saut d'une dalle), pseudos au-dessus des funambules, places en direct puis
 * trophées, entracte, sons et effets des évènements, conseils, étoiles et défis de la carrière, bilan, images
 * du jeu.
 *
 * Un appui = un saut : la direction tenue n'est jamais renvoyée (ordreDirection rend toujours null). C'est
 * l'écran qui repère le début d'un appui (le « front », axe par axe : flèche du haut tenue et flèche de droite
 * tapée, c'est un saut à droite) et envoie lui-même l'ordre [2, direction] ; les robots envoient le même.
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

  // Place en direct de chaque funambule : les arrivés selon leur ordre d'arrivée, puis les autres selon la
  // dalle la plus avancée de la manche (atteinte le plus tôt) ; à égalité, la même place (jamais départagée
  // par le numéro du funambule).
  function placeDe(e, c) {
    var pl = 1;
    for (var b = 0; b < e.nc; b++) if (b !== c && e.ac[b] && O.devantSurPasserelle(e, b, c)) pl++;
    return pl;
  }
  function placesDirect(e) {
    var l = [], c;
    for (c = 0; c < e.nc; c++) if (e.ac[c]) l.push({ c: c, pl: placeDe(e, c) });
    l.sort(function (a, b) { return a.pl - b.pl || a.c - b.c; });
    return l;
  }

  var dernierSon = {};
  function sonLimite(nom, ms, o) {
    var t = performance.now();
    if (dernierSon[nom] && t - dernierSon[nom] < ms) return;
    dernierSon[nom] = t;
    F.jouerSon(nom, o);
  }
  function popSur(e, c, texte, classe) {
    var p = F.scene.ecranCoureur(e, c);
    if (p) F.jeu.pop(p.x, p.y - 8, texte, classe);
  }
  // Le funambule est-il près du mien (on n'entend pas tout ce qui se passe à l'autre bout de la passerelle) ?
  function proche(e, c, moi) { return moi >= 0 && Math.abs(e.pi[c] - e.pi[moi]) <= 5; }

  // --- Un appui, un saut ----------------------------------------------------------------------------
  var K = { sx: 0, sy: 0, t: 0, attente: null, ph: -1 };
  function signe(v) { return v >= 50 ? 1 : v <= -50 ? -1 : 0; }
  // Direction d'une flèche tenue (deux à la fois : la plus appuyée).
  function dirTenue(sx, sy, d) {
    if (sx && sy) return Math.abs(d[1] || 0) >= Math.abs(d[0] || 0) ? (sy < 0 ? O.HAUT : O.BAS) : (sx > 0 ? O.DROITE : O.GAUCHE);
    return sy ? (sy < 0 ? O.HAUT : O.BAS) : sx ? (sx > 0 ? O.DROITE : O.GAUCHE) : 0;
  }
  function jouable(e, M) {
    return !!(e && M && F.ecran === 'jeu' && e.ph === 1 && !(F.partie.enPause && F.partie.mode === 'local'));
  }
  // Le joueur peut-il sauter (en jeu, ni arrivé, ni en train de tomber) ? Un saut demandé en l'air est gardé
  // par la simulation (un seul).
  function enPiste(e, moi) { return moi >= 0 && !!e.ac[moi] && !e.ar[moi] && !e.tb[moi]; }
  function envoyer(d) {
    var pa = F.partie;
    return !!(pa && pa.ordre([2, d]));
  }

  // Sons et effets, une fois par conseil (P.vus).
  var annonces = { man: -1, fin: false };

  F.regles = {
    actions: [],
    fleches: 'croix',
    manetteRonde: false,
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 72, base: 220, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 108, base: 196, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Le pied se pose sur le verre : un tintement clair.
      pas: function (o, x) { var h = 1 + ((o && o.h) || 0) * 0.06; x.note('sine', 1320 * h, 1290 * h, 0.09, 0.07); x.note('triangle', 1980 * h, 1950 * h, 0.06, 0.025, 0.012); },
      // La dalle piège casse : verre qui éclate, quelques éclats qui tintent.
      crac: function (o, x) {
        x.bruit(0.32, 0.2, 'highpass', 2400, 7000); x.note('triangle', 2300, 900, 0.22, 0.06);
        x.note('sine', 3300, 3100, 0.08, 0.04, 0.07); x.note('sine', 2900, 2800, 0.07, 0.035, 0.14); x.note('sine', 3700, 3600, 0.06, 0.03, 0.21);
      },
      // La chute : un sifflement qui descend.
      chute: function (o, x) { x.note('sine', 980, 300, 0.5, 0.06); },
      // Le filet : un rebond élastique.
      boing: function (o, x) { x.note('sine', 130, 440, 0.42, 0.14); x.note('triangle', 260, 760, 0.32, 0.05, 0.04); },
      // Retour au départ : une petite montée.
      retour: function (o, x) { x.note('sine', 392, 784, 0.22, 0.06); x.note('sine', 588, 1176, 0.18, 0.03, 0.05); },
      // Le rappel : trois notes cristallines qui montent.
      rappel: function (o, x) { x.note('sine', 1046, 1046, 0.22, 0.05); x.note('sine', 1318, 1318, 0.22, 0.05, 0.08); x.note('sine', 1568, 1568, 0.3, 0.05, 0.16); },
      // Le chemin s'allume avant la manche : une cascade douce.
      montre: function (o, x) { [784, 988, 1175, 1568, 1976].forEach(function (f, i) { x.note('sine', f, f, 0.35, 0.035, i * 0.07); }); },
      // Saut refusé (le vide, un trou) : un petit « non ».
      non: function (o, x) { x.note('square', 220, 180, 0.08, 0.04); x.note('square', 180, 150, 0.09, 0.035, 0.09); },
    },

    entrer: function () { K.sx = 0; K.sy = 0; K.t = 0; K.attente = null; K.ph = -1; },

    // La caméra regarde la passerelle depuis le départ : le haut de l'écran, c'est vers l'arrivée.
    ordreDirection: function (d, e, M) {
      var maint = performance.now(), sx = signe(d[0] || 0), sy = signe(d[1] || 0);
      var suivi = K.t && maint - K.t <= 600, front = 0;
      // Première image après le « Partez ! » (début de chaque manche ; une pause ne compte pas).
      var go = !!e && e.ph === 1 && K.ph !== 1;
      K.ph = e ? e.ph : -1;
      if (suivi) {
        var fx = sx !== 0 && sx !== K.sx, fy = sy !== 0 && sy !== K.sy;
        if (fx && fy) front = Math.abs(d[1] || 0) >= Math.abs(d[0] || 0) ? (sy < 0 ? O.HAUT : O.BAS) : (sx > 0 ? O.DROITE : O.GAUCHE);
        else if (fy) front = sy < 0 ? O.HAUT : O.BAS;
        else if (fx) front = sx > 0 ? O.DROITE : O.GAUCHE;
      }
      K.sx = sx; K.sy = sy; K.t = maint;
      var moi = M ? M.moi : -1;
      if (go) {
        // Au « Partez ! », un seul saut : la flèche encore tenue (même depuis le compte à rebours ou
        // l'entracte), sinon un appui fait dans les 400 ms d'avant. Ensuite, plus rien tant qu'on ne relâche pas.
        var dGo = front || dirTenue(sx, sy, d) || (K.attente && maint - K.attente.t < 400 ? K.attente.d : 0);
        K.attente = null;
        if (dGo && jouable(e, M) && enPiste(e, moi)) envoyer(dGo);
      } else if (front) {
        if (jouable(e, M) && enPiste(e, moi)) envoyer(front);
        // Appui juste avant le « Partez ! » : gardé un instant, puis envoyé.
        else if (e.ph === 0) K.attente = { d: front, t: maint };
      }
      return null;
    },

    // Haut de l'écran : pendant la manche, un rond par funambule (sa place dessus) ; avant et entre les manches
    // d'une partie en ligne, les trophées de chaque équipe.
    scores: function (e, M) {
      var moi = M.moi;
      if (e.ph === 1 || e.nm === 1) {
        return placesDirect(e).map(function (x) {
          return { couleur: F.couleur(e, x.c), texte: String(x.pl), moi: x.c === moi, hors: !!e.tb[x.c] };
        });
      }
      var me = e.eq[moi];
      return equipes(e).map(function (t) { return { couleur: F.couleurEquipe(t), texte: String(e.pt[t]), moi: t === me, hors: false }; });
    },
    monScore: function (e, M) {
      var moi = M.moi, t = e.eq[moi];
      if (e.ph === 1 && annonces.man !== e.man) { annonces.man = e.man; annonces.fin = false; }
      if (e.ph === 1 && !e.pa && !annonces.fin && e.tE - e.k <= 200 && e.tE - e.k > 0) {
        annonces.fin = true;
        if (!e.ar[moi]) F.jeu.annonce(T('hud.fin'), { ms: 1600 });
      }
      if (e.ph === 1 || e.nm === 1) {
        var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c]) n++;
        return { valeur: String(placeDe(e, moi)), note: e.ar[moi] ? T('hud.arrive') : T('hud.sur', { n: n }) };
      }
      return { valeur: String(e.pt[t]), note: T('hud.trophees', { n: e.pt[t] }) };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi], seul = e.nt === e.n;
      l.sort(function (a, b) { return e.rb[a] - e.rb[b] || e.rp2[b] - e.rp2[a] || a - b; });
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi),
            detail: T(seul ? 'ent.detail' : 'ent.detailEquipe', { p: e.rb[t], total: e.pt[t] }),
            valeur: T('ent.points', { n: e.rp2[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.POSE) {
        if (a === moi) F.jouerSon('pas', { h: Math.min(6, b >> 2) });
        else if (proche(e, a, moi)) sonLimite('pas', 120, { h: 2 });
        // Quelqu'un ouvre la voie devant moi : sa dalle s'allume (une fois, le conseil).
        if (a !== moi && c && moi >= 0 && e.ac[moi] && !e.ar[moi] && b > e.pi[moi] && b - e.pi[moi] <= 4 && !P.vus.allumeVu) {
          var Mj = F.jeu.M;
          if (!(Mj && Mj.coachJusqua && performance.now() < Mj.coachJusqua)) { P.vus.allumeVu = 1; F.jeu.coach(T('conseil.allume'), 4500); }
        }
      } else if (type === EV.CASSE) {
        // c : 1 la dalle casse, 0 on passe par un trou déjà fait (la dalle a cassé sous un autre pendant le saut).
        if (a === moi) {
          F.jouerSon(c ? 'crac' : 'chute'); if (c) setTimeout(function () { F.jouerSon('chute'); }, 120);
          F.vibrer(60);
          if (c) popSur(e, a, T('pop.crac'), 'gros');
          if (!vu('chuteVue')) F.jeu.coach(T('conseil.chute'), 5000);
        } else if (proche(e, a, moi) || moi < 0) sonLimite('crac', 160, { h: 1 });
        else sonLimite('crac', 300, { h: 0 });
      } else if (type === EV.FILET) {
        if (a === moi) { F.jouerSon('boing'); F.vibrer(30); popSur(e, a, T('pop.boing')); }
        else sonLimite('boing', 260);
      } else if (type === EV.RETOUR) {
        if (a === moi) { F.jouerSon('retour'); if (!vu('retourVu')) F.jeu.coach(T('conseil.retour'), 4000); }
      } else if (type === EV.REFUS) {
        if (a === moi) {
          sonLimite('non', 180);
          F.vibrer(15);
          var cle = c === 2 ? 'trou' : e.pi[moi] < 0 ? 'balcon' : 'vide';
          if (!vu(cle + 'Vu')) F.jeu.coach(T('conseil.' + cle), 3500);
        }
      } else if (type === EV.RAPPEL) {
        if (moi >= 0 && e.ac[moi] && !e.ar[moi]) {
          F.jouerSon('rappel');
          // Petit mot au-dessus du funambule : une annonce au milieu cacherait le chemin rallumé.
          popSur(e, moi, T('hud.rappel'));
          if (!vu('rappelVu')) F.jeu.coach(T('conseil.rappel'), 4000);
        } else sonLimite('rappel', 500, { h: 0 });
      } else if (type === EV.ARRIVEE) {
        if (a === moi) {
          F.jouerSon(b === 1 ? 'dore' : 'marque'); F.vibrer(40);
          F.jeu.annonce(T(b === 1 ? 'hud.moiPremier' : 'hud.arrive'), { ms: 1800 });
        } else {
          sonLimite('foule', 400, { h: 0 });
          if (b === 1 && moi >= 0 && e.ac[moi] && !e.ar[moi]) {
            annonces.fin = true;
            // La première fois, le conseil le dit (un seul message à la fois) ; ensuite, l'annonce.
            if (!vu('premierVu')) F.jeu.coach(T('conseil.premier'), 4000);
            else F.jeu.annonce(T('hud.premier'), { ms: 1800 });
          }
        }
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis l'équipe, puis le rappel.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      if (e.rp && !vu('aideRappel')) return T('aide.rappel');
      return T('aide.jeu');
    },
    // Avant chaque manche : le chemin s'allume (bannière « Retiens le chemin ! » de la scène).
    nouvelleManche: function (e) {
      annonces.fin = false; K.attente = null;
      setTimeout(function () { if (F.ecran === 'jeu') F.jouerSon('montre'); }, 150);
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis places additionnées, puis chutes :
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
          // Somme des places des trois manches (« Places : 18 », jamais « Place : 18 » à huit funambules).
          detail = T('bilan.places', { n: e.tt[t] });
        } else if (seul) {
          valeur = T('bilan.place', { n: e.pl[c] });
          detail = e.ar[c] ? T('bilan.temps', { t: secondes(e.ar[c] - e.t0) }) : T('bilan.avance', { n: Math.max(0, e.mx[c] + 1), max: e.lp });
        } else {
          valeur = T('bilan.places', { n: e.tt[t] });
          detail = T('bilan.chutes', { n: O.chutesEquipe(e, t) });
        }
        r.push({ t: t, rang: rang, valeur: valeur, detail: detail });
      }
      return r;
    },
    // Étoiles : victoire ; arrivé en a secondes au plus ; arrivé avec b chutes au plus.
    etoiles: function (e, moi, L, gagne) {
      var ar = e.ar[moi];
      return (gagne ? 1 : 0) | (ar > 0 && ar - e.t0 <= L.a * 20 ? 2 : 0) | (ar > 0 && e.nrt[moi] <= L.b ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.temps', { n: L.a }), L.b ? T('defi.chutes', { n: L.b }) : T('defi.sansChute')];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui, l;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      l = [qui, T('carte.' + O.CARTES[L.ca]), T('info.vu', { n: F.nombre(Math.round(L.vu / 10) / 2) })];
      if (!L.rp) l.push(T('info.sansRappel'));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      var l = [];
      if (e.nm > 1) l.push([T('st.victoires'), F.nombre(e.nv[moi])]);
      else {
        l.push([T('st.place'), F.nombre(e.pl[moi] || 0)]);
        l.push([T('st.temps'), e.ar[moi] ? secondes(e.ar[moi] - e.t0) : '–']);
      }
      l.push([T('st.chutes'), F.nombre(e.nrt[moi])]);
      l.push([T('st.sauts'), F.nombre(e.ns[moi])]);
      l.push([T('st.ouvertes'), F.nombre(e.no[moi])]);
      l.push([T('st.cassees'), F.nombre(e.nk[moi])]);
      return l;
    },
    record: function (e, moi) { return e.no[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Moments trouvés en rejouant des traversées
    // entre robots (outils/sim.mjs apercus) : le joueur au milieu de la passerelle, d'autres autour, des trous.
    apercu: function (n) {
      var A = [null,
        { graine: 7, ticks: 704, mode: 'chacun8', carte: 'lanternes' },
        { graine: 18, ticks: 610, mode: 'chacun4', carte: 'losange' },
        { graine: 26, ticks: 690, mode: 'duos', carte: 'jumelles' }][n] || null;
      if (!A) A = { graine: 1, ticks: 300, mode: 'chacun4' };
      var config = TR.configMode(SIM, { mode: A.mode, niveau: 2 }, 1, A.graine);
      if (A.carte) config.carte = A.carte;
      return { graine: A.graine, ticks: A.ticks, config: config };
    },
    apercuApres: function (n, e) {
      var M = F.jeu.M;
      if (M) { M.aideFaite = true; M.ph = e.ph; M.man = e.man; M.ne = e.ne; }
      annonces.man = e.man; annonces.fin = true;
      F.$('annonce').textContent = '';
      F.montrer('coach', false);
    },
  };
})();
