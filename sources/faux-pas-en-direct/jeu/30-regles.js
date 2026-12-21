/*
 * 30-regles (Faux Pas en Direct) : ce que l'enveloppe commune demande au jeu — croix de quatre flèches,
 * pas d'un appui, pseudos au-dessus des candidats, tours réussis de chaque équipe, entracte, sons et effets
 * des évènements, conseils, étoiles et défis de la carrière, bilan, images du jeu.
 *
 * Un appui = un pas. La manette de l'enveloppe envoie une direction tenue (elle la rappelle tant qu'on la
 * tient) : ici, ordreDirection ne renvoie jamais rien. Le jeu écoute lui-même l'appui d'une touche (jamais la
 * répétition d'une touche tenue) et le doigt posé sur une flèche, et envoie un ordre [2, sens] à chaque appui :
 * deux appuis rapides font deux pas, une touche tenue n'en fait qu'un. Les robots envoient le même ordre.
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
    var p = F.scene.ecranCandidat(e, c);
    if (p) F.jeu.pop(p.x, p.y - 10, texte, classe);
  }
  function auPied(e, c) { var u = F.scene.cote(e, c), R = F.decor.rayon(e.np8 || 2); return [u[0] * R, u[1] * R]; }

  // --- Un appui = un pas -----------------------------------------------------------------------------------
  // Sens : 0 vers l'écran géant (haut de l'écran), 1 droite, 2 bas, 3 gauche (la caméra est derrière moi).
  var SENS_TOUCHE = { ArrowUp: 0, KeyW: 0, KeyZ: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3, KeyQ: 3 };
  var SENS_LETTRE = { arrowup: 0, up: 0, z: 0, w: 0, arrowright: 1, right: 1, d: 1, arrowdown: 2, down: 2, s: 2, arrowleft: 3, left: 3, a: 3, q: 3 };
  function sensTouche(ev) {
    if (ev.code && ev.code !== 'Unidentified' && SENS_TOUCHE[ev.code] !== undefined) return SENS_TOUCHE[ev.code];
    var l = SENS_LETTRE[String(ev.key || '').toLowerCase()];
    return l === undefined ? -1 : l;
  }
  // Peut-on faire un pas maintenant ? (pendant que la suite se refait, debout, la suite pas encore finie)
  function peutMarcher() {
    var pa = F.partie, M = F.jeu && F.jeu.M;
    if (!pa || !pa.etat || !M || F.ecran !== 'jeu') return null;
    if (pa.enPause && pa.mode === 'local') return null;
    var e = pa.etat, moi = M.moi;
    if (e.ph !== 1 || e.et !== 3 || !e.vi[moi] || e.fi[moi]) return null;
    return e;
  }
  function marcher(d) {
    var e = peutMarcher();
    if (!e) return false;
    var ok = F.partie.ordre([2, d]);
    if (ok) { F.scene.pasPredit(d, e); F.jouerSon('pas', { d: d }); F.vibrer(8); }
    return ok;
  }
  F.marcher = marcher;                       // pour les essais dans le navigateur
  var branche = false;
  function brancher() {
    if (branche) return;
    branche = true;
    document.addEventListener('keydown', function (ev) {
      if (F.ecran !== 'jeu' || ev.repeat || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      var d = sensTouche(ev);
      if (d >= 0) marcher(d);
    });
    // Doigt posé sur une flèche à l'écran (écoute avant celle de l'enveloppe, qui arrête l'évènement).
    document.addEventListener('pointerdown', function (ev) {
      var z = ev.target && ev.target.closest ? ev.target.closest('#fleches') : null;
      if (!z || F.ecran !== 'jeu') return;
      var r = z.getBoundingClientRect(), dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
      if (dx * dx + dy * dy < r.width * r.width * 0.015) return;         // milieu de la croix : rien
      marcher(Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 3 : 1) : (dy < 0 ? 0 : 2));
    }, true);
  }

  // Tours réussis par le meilleur de l'équipe dans la manche.
  function toursEquipe(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t && e.tr[c] > n) n = e.tr[c]; return n; }
  function justesManche(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.pj[c]; return n; }

  F.regles = {
    actions: [],
    fleches: 'croix',
    manetteRonde: false,
    pseudos: true,
    musique: {
      titre: { gamme: 'nuit', tempo: 88, base: 220, timbre: 'sine' },
      jeu: { gamme: 'nuit', tempo: 116, base: 196, timbre: 'triangle' },
    },
    // Bruitages propres au jeu (outils de 40-son : note, bruit).
    sons: {
      // Une flèche s'allume sur l'écran géant : un bip dont la hauteur dit le sens.
      fleche: function (o, x) { var f = [880, 740, 523, 622][(o && o.d) | 0] || 740; x.note('square', f, f, 0.11, 0.05); x.note('sine', f * 2, f * 2, 0.09, 0.025, 0.01); },
      // Flèche piège : un bourdonnement qui descend, bien différent.
      piege: function (o, x) { x.note('sawtooth', 330, 220, 0.2, 0.06); x.note('square', 165, 150, 0.22, 0.04); },
      // Un pas sur une dalle : un petit choc de verre.
      pas: function (o, x) { var h = 1 + ((o && o.d) | 0) * 0.07; x.note('triangle', 520 * h, 780 * h, 0.06, 0.08); x.bruit(0.04, 0.05, 'highpass', 4000); },
      // Piège déjoué : deux notes qui montent.
      dejoue: function (o, x) { x.note('triangle', 660, 660, 0.08, 0.08); x.note('triangle', 990, 990, 0.12, 0.08, 0.08); },
      // Suite finie : un petit arpège joyeux.
      fini: function (o, x) { x.note('sine', 523, 523, 0.09, 0.08); x.note('sine', 659, 659, 0.09, 0.08, 0.08); x.note('sine', 784, 784, 0.16, 0.08, 0.16); },
      // La trappe s'ouvre : un déclic, puis une glissade vers le bas.
      trappe: function (o, x) { x.bruit(0.08, 0.16, 'bandpass', 1800, 900); x.note('sine', 700, 90, 0.55, 0.09, 0.05); x.note('triangle', 350, 60, 0.5, 0.05, 0.08); },
      // Nouveau tour : un jingle de plateau.
      tour: function (o, x) { x.note('triangle', 392, 392, 0.1, 0.06); x.note('triangle', 523, 523, 0.1, 0.06, 0.1); x.note('triangle', 659, 659, 0.18, 0.06, 0.2); },
      // À vous : un coup de gong clair.
      avous: function (o, x) { x.note('sine', 988, 988, 0.25, 0.08); x.note('sine', 1976, 1976, 0.12, 0.03); },
    },

    // Rien n'est envoyé pour une direction tenue : chaque appui envoie son pas (brancher).
    ordreDirection: function () { return null; },
    entrer: function () { brancher(); },

    // Haut de l'écran : tours réussis par chaque équipe dans la manche (grisée quand elle est tombée).
    scores: function (e, M) {
      var moi = e.eq[M.moi];
      return equipes(e).map(function (t) {
        var n = e.ph >= 2 && e.nm > 1 ? e.pt[t] : toursEquipe(e, t);
        return { couleur: F.couleurEquipe(t), texte: String(n), moi: t === moi, hors: e.ph === 1 && !O.equipeEnJeu(e, t) };
      });
    },
    monScore: function (e, M) {
      var moi = M.moi, n = e.tr[moi], note;
      if (e.ph === 1 && !e.vi[moi]) note = T('hud.spectateur');
      else if (e.ph === 1 && e.et === 3 && e.fi[moi]) note = T('hud.attends');
      else note = T('hud.tours', { n: n });
      return { valeur: String(n), note: note };
    },

    entracte: function (e, M) {
      var l = equipes(e), moi = e.eq[M.moi];
      l.sort(function (a, b) { return e.rb[b] - e.rb[a] || e.rp[b] - e.rp[a] || a - b; });
      F.montrer('coach', false);                  // un conseil de la fin de manche ne passe pas sous le tableau
      return {
        titre: e.man + 1 < e.nm ? T('ent.titre', { n: e.man + 1 }) : T('ent.dernier'),
        lignes: l.map(function (t) {
          var detail = T('bilan.tours', { n: toursEquipe(e, t) }) + ' · ' + T('bilan.pas', { n: justesManche(e, t) });
          if (O.equipeEnJeu(e, t)) detail += ' · ' + T('ent.enJeu');
          return { couleur: F.couleurEquipe(t), nom: nomDe(e, t, M.moi), detail: detail, valeur: T('ent.points', { n: e.rp[t] }), moi: t === moi };
        }),
        suite: e.man + 1 < e.nm ? '' : T('ent.fin'),
      };
    },

    evenement: function (ev, e, M) {
      var type = ev[2], a = ev[3], b = ev[4], c = ev[5], moi = M.moi, S = F.scene;
      if (type === EV.TOUR) {
        F.jouerSon('tour');
        F.jeu.annonce(T('hud.tour', { n: a, l: b }), { ms: 1300, petit: T('hud.regardez') });
        S.acclamer(0.25, 0.8);
      } else if (type === EV.FLECHE) {
        if (b >= 4) {
          F.jouerSon('piege'); S.secouer(0.05);
          if (e.vi[moi] && !vu('piegeVu')) F.jeu.coach(T('aide.piege'), 4500);
        } else F.jouerSon('fleche', { d: b & 3 });
      } else if (type === EV.AVOUS) {
        F.jouerSon('avous');
        if (e.vi[moi]) {
          F.jeu.annonce(T('hud.avous'), { gros: true, ms: 800 });
          if (!vu('avousVu')) F.jeu.coach(T('conseil.avous'), 4500);
          else if (!vu('rythmeVu')) F.jeu.coach(T('conseil.rythme'), 4500);
        }
      } else if (type === EV.PAS) {
        if (a === moi) {
          if (c === 2) { F.jouerSon('dejoue'); popSur(e, a, T('pop.piege'), 'gros'); if (!vu('dejoueVu')) F.jeu.coach(T('conseil.piegeDejoue'), 4000); }
        } else sonLimite('pas', 110, { d: b });
        var q = S.dalle(e, a, b);
        S.emettre(q.x, 0.7, q.z, c === 2 ? 0xffd84a : F.couleur(e, a), a === moi ? 6 : 3, 0.6, 0.35, 5);
      } else if (type === EV.FINI) {
        var p = auPied(e, a);
        if (a === moi) {
          F.jouerSon('fini'); F.vibrer(25);
          popSur(e, a, T(b ? 'pop.premier' : 'pop.juste'), 'gros');
          S.confettis(p[0], p[1], 1.4, 30);
          if (!vu('finiVu')) F.jeu.coach(T('conseil.fini'), 4000);
        } else { sonLimite('pop', 120, { h: 2 }); S.confettis(p[0], p[1], 1, 8); }
        S.acclamer(0.5, 0.9, F.couleur(e, a));
      } else if (type === EV.TRAPPE) {
        var pp = S.dalle(e, a, b);
        S.emettre(pp.x, 0.7, pp.z, 0xff4a3a, a === moi ? 14 : 8, 1.1, 0.5, 6);
        sonLimite('trappe', 90);
        sonLimite('foule', 400);
        S.acclamer(0.8, 1.1);
        if (a === moi) {
          F.vibrer(120); S.secouer(0.35);
          F.jeu.annonce(T('hud.tombe'), { gros: true, ms: 1500 });
          popSur(e, a, T('pop.oups'), 'gros');
          F.jeu.coach(T(c === 3 ? 'conseil.trappePiege' : c === 2 ? 'conseil.trappeTard' : 'conseil.trappeFaux'), 4500);
        }
      } else if (type === EV.BRAVO) {
        sonLimite('foule', 400);
        S.acclamer(0.7, 1.2);
        if (e.vi[moi]) F.jeu.annonce(T('hud.bravo'), { ms: 900 });
      } else if (type === EV.GAGNE) {
        F.jouerSon('foule');
        S.acclamer(1, 3, a >= 0 ? F.couleurEquipe(a) : undefined);
        if (a >= 0) {
          F.jeu.annonce(T('hud.gagne', { nom: nomDe(e, a, moi) }), { ms: 2200 });
          for (var x = 0; x < e.nc; x++) if (e.ac[x] && e.eq[x] === a && e.vi[x]) { var w = auPied(e, x); S.confettis(w[0], w[1], 2.2, 60); }
          if (e.eq[moi] === a) F.jouerSon('fini');
        } else F.jeu.annonce(T('hud.personne'), { ms: 2000 });
      } else if (type === EV.SEUL) {
        F.jeu.coach(T('conseil.seul'), 5000);
      } else if (type === EV.DERNIER) {
        F.jeu.annonce(T('hud.dernier'), { ms: 1400 });
        if (!vu('dernierVu')) F.jeu.coach(T('conseil.dernier'), 3500);
      }
    },

    // Conseil au premier « Partez ! » : le principe, puis la nouveauté de la partie.
    aide: function (e) {
      if (!P.vus.aideJeu) { P.vus.aideJeu = 1; return T('aide.jeu'); }
      if (e.pg && !vu('aidePiege')) return T('aide.piege');
      if (e.nt < e.n && !vu('aideEquipe')) return T('aide.equipe');
      return T('aide.jeu');
    },

    // Bilan : équipes de la meilleure à la moins bonne (trophées, puis tours réussis, puis pas justes : la
    // même règle que la simulation).
    classement: function (e) {
      var l = equipes(e);
      l.sort(function (a, b) { return -O.devant(e, a, b) || a - b; });
      var r = [], rang = 0;
      for (var i = 0; i < l.length; i++) {
        var t = l[i];
        if (i === 0 || O.devant(e, l[i - 1], t) !== 0) rang = i + 1;
        r.push({ t: t, rang: rang,
          valeur: e.nm > 1 ? T('bilan.points', { n: e.pt[t] }) : T('bilan.tours', { n: e.tt[t] }),
          detail: e.nm > 1 ? T('bilan.tours', { n: e.tt[t] }) : T('bilan.pas', { n: O.justes(e, t) }) });
      }
      return r;
    },
    etoiles: function (e, moi, L, gagne) {
      var troisieme = L.pg ? e.npg[moi] >= L.b : e.npr[moi] >= L.b;
      return (gagne ? 1 : 0) | (e.ntr[moi] >= L.a ? 2 : 0) | (troisieme ? 4 : 0);
    },
    defis: function (L) {
      return [T(L.eq ? 'defi.gagnerEquipe' : 'defi.gagner'), T('defi.tours', { n: L.a }),
        L.pg ? T('defi.pieges', { n: L.b }) : T('defi.premier', { n: L.b })];
    },
    infoNiveau: function (L) {
      var nt = ntDe(L), qui;
      if (!L.eq) qui = T('info.chacun', { n: L.n });
      else if (nt === 2) qui = T('info.contre', { n: L.n / 2 });
      else qui = T('info.duos', { t: nt, n: L.n / nt });
      var l = [qui, T('carte.' + O.CARTES[L.ca]), T('info.rythme.' + L.ry)];
      if (L.pg) l.push(T('info.pieges'));
      l.push(T('info.duree', { d: F.duree(L.d * 1000) }));
      return l.join(' · ');
    },
    texteNiveau: function (L, n) { return T('lecon.n' + n); },
    stats: function (e, moi) {
      function st(cle, n) { return [T(cle, { n: n }), F.nombre(n)]; }
      var l = [st('st.tours', e.ntr[moi]), st('st.pas', e.npj[moi])];
      if (e.pg) l.push(st('st.pieges', e.npg[moi]));
      l.push(st('st.premier', e.npr[moi]));
      l.push(st('st.chutes', e.nch[moi]));
      return l;
    },
    record: function (e, moi) { return e.ntr[moi]; },

    // Images du jeu : 1 et 2 sur téléphone, 3 sur ordinateur. Instants trouvés en fouillant des parties entre
    // robots (outils/sim.mjs apercus) : 1 une flèche piège à l'écran géant, à huit, 2 le tambour montre une
    // flèche piège, en duos, le joueur debout sur sa croix entre ses voisins, 3 tour avancé à huit, une trappe s'ouvre.
    apercu: function (n) {
      var A = [null,
        { graine: 1, ticks: 534, mode: 'chacun8', carte: 'lasers' },
        { graine: 1, ticks: 537, mode: 'duos', carte: 'cabaret' },
        { graine: 2, ticks: 817, mode: 'chacun8', carte: 'fontaines' }][n] || { graine: 1, ticks: 534, mode: 'chacun8', carte: 'lasers' };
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
