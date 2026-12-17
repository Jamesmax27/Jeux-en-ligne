/*
 * Casse en Douce : tout ce qui bouge ou change (portes, objets, personnages, caméras, lasers, lumières mobiles) -> window.CED_SCENE
 *
 *   const scene = CED_SCENE.creer(moteur, monde, N, JEL_SIM);
 *   scene.lumieres(etat, vue, o)        après moteur.debut et avant monde.dessinerFixe : lampes torches, ombres portées (portes et personnages compris)
 *   scene.dessiner(etat, vue, o)        après monde.dessinerFixe : battants, objets, personnages, vitres, voiles, halos
 *     vue : { e, x, z, y, h, t (secondes), dt, alpha (0 à 1 entre deux ticks), dehors }
 *     o   : { moi (camp non dessiné), cible ({ genre, i } : ce que le joueur vise), lampe (sa lampe est allumée), lacet, tangage, tout (modèles fabriqués sans attendre) }
 *   scene.pos(liste, i, alpha, sortie)  position interpolée [x, z, e, a, hauteur] d'un personnage ('vo', 'ga', 'ha')
 *   scene.oublier()                     nouvelle partie dans le même lieu ; scene.liberer() : fin
 *
 * Les modèles viennent de objets.js (butin), ouvrants.js (ce qui s'ouvre) et personnages.js ; un lot par modèle, fabriqué la première fois qu'on l'approche.
 */
(function () {
  'use strict';
  var PI = Math.PI;

  function creer(moteur, monde, N, sim) {
    var O = sim.outils, D = sim.donnees, HE = D.HE, mat = moteur.mat, K = window.CED_MODELES.K, h2 = K.h2, OBJ = window.CED_OBJETS, OUV = window.CED_OUVRANTS, gens = window.CED_PERSONNAGES.creer(moteur);
    var DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
    var m4 = new Float32Array(16), L = [0, 0, 0], P5 = [0, 0, 0, 0, 0];
    var S = {}, i0;
    var animPortes = [], animConts = [], avant = { t: -1, vo: [], ga: [], ha: [] }, cour = { t: -1, vo: [], ga: [], ha: [] };
    var ombres = []; for (i0 = 0; i0 < 6; i0++) ombres.push(new Float32Array(moteur.OMBRE_N));
    var lampeDe = [], lots = {}, budget = 0, patient = true, decors = null, garnis = {}, graine = 0, GARNIS = { socle: 1, socle_bas: 1, vitrine_table: 1, vitrine_haute: 1, vitrine_murale: 1 };

    // ---------------------------------------------------------------- modèles, fabriqués à la demande (quelques-uns par image)
    function lot(cle, f) {
      var q = lots[cle];
      if (q !== undefined) return q;
      if (patient && budget <= 0) return null;
      var t0 = performance.now(), g = moteur.geo(); g.placer(0, 0, 0, 0); f(g); g.emissif(0);
      if (g.pile.length) { if (window.console) console.error('modèle « ' + cle + ' » : repère non refermé'); g.pile.length = 0; g.loc = null; }
      q = lots[cle] = g.vide() ? false : moteur.lot(g); budget -= Math.max(1, performance.now() - t0);
      return q;
    }
    S.lots = lots;
    function lotObjet(cle, v, n) { return lot('o|' + cle + '|' + v, function (g) { OBJ.dessiner(g, cle, (v + 0.5) / n); }); }
    function lotMural(cle, v, n) { return lot('m|' + cle + '|' + v, function (g) { OBJ.mur(g, cle, (v + 0.5) / n); }); }

    // ---------------------------------------------------------------- positions
    function copier(etat, B) {
      B.t = etat.t;
      ['vo', 'ga', 'ha'].forEach(function (cle) {
        var src = etat[cle], dst = B[cle];
        dst.length = src.length;
        for (var i = 0; i < src.length; i++) { var o = dst[i] || (dst[i] = [0, 0, 0, 0, 0]); o[0] = src[i].x; o[1] = src[i].y; o[2] = src[i].e; o[3] = src[i].a; o[4] = src[i].tp || 0; }
      });
    }
    S.pos = function (cle, i, alpha, s) {
      var a = avant[cle][i], c = cour[cle][i];
      if (!c) return null;
      if (!a || a[2] !== c[2] || a[4] !== c[4] || Math.abs(a[0] - c[0]) + Math.abs(a[1] - c[1]) > 3) a = c;
      s[0] = a[0] + (c[0] - a[0]) * alpha; s[1] = a[1] + (c[1] - a[1]) * alpha; s[2] = c[2];
      var da = c[3] - a[3];
      while (da > PI) da -= 2 * PI;
      while (da < -PI) da += 2 * PI;
      s[3] = a[3] + da * alpha;
      s[4] = O.hauteurEn(N, s[2], s[0], s[1]);
      return s;
    };
    S.suivre = function (etat) {
      if (etat.t === cour.t) return;
      if (etat.t === cour.t + 1) { var tmp = avant; avant = cour; cour = tmp; copier(etat, cour); }
      else { copier(etat, cour); copier(etat, avant); }
    };
    function pieceEn(e, x, z) { var cx = Math.floor(x), cz = Math.floor(z); return cx < 0 || cz < 0 || cx >= N.W || cz >= N.H ? -1 : N.piece[e * N.n + cz * N.W + cx]; }
    var vueC = null;
    function loin(e, x, z, portee) { if (e !== vueC.e && !vueC.dehors && Math.abs(e - vueC.e) > 1) return true; var dx = x - vueC.x, dz = z - vueC.z; return dx * dx + dz * dz > portee * portee; }
    function cache(e, x, z) { return !monde.vue(pieceEn(e, x, z)); }
    // éclairement recopié (monde.eclairement réutilise le même objet)
    function lum(etat, e, x, z, plus) { var E = monde.eclairement(etat, e, x, z); return { amb: [E.amb[0], E.amb[1], E.amb[2]], lampes: E.lampes, tl: E.tl, niv: E.niv, lampe: E.lampe, plus: plus || 0 }; }
    function dessin(l, m, etat, e, x, z, plus) { if (!l) return; var E = monde.eclairement(etat, e, x, z); E.plus = plus || 0; moteur.maille(l, m, E); }
    function poser(x, y, z, lacet, dx, dy, dz, tang, ex) { var c = Math.cos(lacet), s = Math.sin(lacet); mat.trs(m4, x + dx * c + dz * s, y + dy, z - dx * s + dz * c, lacet, ex || 1, 1, 1, tang || 0); return m4; }

    // ---------------------------------------------------------------- portes et fenêtres qui s'ouvrent
    var portes = N.portes.map(function (P, i) {
      var th0 = P.cote === 0 ? 0 : PI / 2, droite = P.paire >= 0 && P.paire < i; // seconde porte d'une paire : charnière de l'autre côté
      var st = OUV.style(N, P), v = Math.floor(h2(P.paire >= 0 ? Math.min(i, P.paire) : i, 4) * 4), a = N.pieces[P.a], b = N.pieces[P.b], boise = !!((a && a.T.mur === 'boiserie') || (b && b.T.mur === 'boiserie'));
      return { mx: P.cote === 0 ? P.x + 0.5 : P.x, mz: P.cote === 0 ? P.y : P.y + 0.5, th0: th0, droite: droite, sens: P.paire >= 0 ? 1 : (i % 2 ? 1 : -1), st: st, m: new Float32Array(16), lacet: 0, vu: false, cle: 'p|' + st + '|' + (P.genre === 'alarme' ? 'a' : P.verrou ? 'v' : '') + '|' + v + (boise ? 'b' : ''), h: (v + 0.5) / 4, boise: boise };
    });
    function battre(etat, dt) {
      for (var i = 0; i < portes.length; i++) {
        var P = N.portes[i], Q = portes[i], ouverte = etat.po[i] & 1;
        if (animPortes[i] === undefined) animPortes[i] = ouverte;
        animPortes[i] += (ouverte - animPortes[i]) * Math.min(1, dt * 7);
        Q.vu = !loin(P.e, Q.mx, Q.mz, 45) && (monde.vue(P.a) || monde.vue(P.b)) && (P.e === vueC.e || vueC.dehors || Math.abs(P.e - vueC.e) < 2);
        if (!Q.vu) continue;
        var ang = Q.th0 + (Q.droite ? PI : 0) + animPortes[i] * 1.52 * (Q.droite ? -Q.sens : Q.sens), s = Q.droite ? 1 : -1;
        Q.lacet = -ang; mat.trs(Q.m, Q.mx + Math.cos(Q.th0) * 0.43 * s, P.e * HE, Q.mz + Math.sin(Q.th0) * 0.43 * s, -ang, 1, 1, 1);
      }
    }
    monde.battant = function (p) { return animPortes[p] || 0; };
    var pv = new Float32Array(12);
    function vitre(m, x0, y0, x1, y1, z, Lu, eclat) { // rectangle du plan local z, en coordonnées du monde
      var q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      for (var i = 0; i < 4; i++) { pv[i * 3] = m[0] * q[i][0] + m[4] * q[i][1] + m[8] * z + m[12]; pv[i * 3 + 1] = m[1] * q[i][0] + m[5] * q[i][1] + m[9] * z + m[13]; pv[i * 3 + 2] = m[2] * q[i][0] + m[6] * q[i][1] + m[10] * z + m[14]; }
      moteur.vitre(pv, [m[8], m[9], m[10]], Lu, eclat || 0);
    }

    // ---------------------------------------------------------------- lampes torches et personnages
    function personnes(etat, vue, o, sansGarde, sansVoleur) {
      var i, t = vue.t, alpha = vue.alpha === undefined ? 1 : vue.alpha;
      gens.debut();
      for (i = 0; i < etat.vo.length; i++) {
        var v = etat.vo[i];
        if (i === o.moi || v.st === 1 || v.st === 3 || v.st === 4 || v.ab) continue;
        var p = S.pos('vo', i, alpha, P5);
        if (!p || loin(p[2], p[0], p[1], 45) || cache(p[2], p[0], p[1])) continue;
        var E = lum(etat, p[2], p[0], p[1]); E.amb[0] += 0.02; E.amb[1] += 0.02; E.amb[2] += 0.025;
        gens.corps(p[0], p[2] * HE + p[4], p[1], p[3], { type: 'voleur', v: i, teinte: TEINTES_JOUEURS[v.tn % TEINTES_JOUEURS.length], marche: t * (v.lu === 3 ? 13 : 8) + i, vit: v.lu > 0 ? (v.lu === 3 ? 1 : 0.6) : 0, accroupi: (v.f & 1) ? 1 : 0, porte: v.po >= 0, attrape: v.st === 2, sac: Math.min(1, v.pl / 10), torche: !!(v.f & 4) && v.po < 0 && v.st === 0, t: t, sans: sansVoleur[i] }, E);
        if (v.inv > 0) moteur.halo(p[0], p[2] * HE + p[4] + 1, p[1], 1.2, 0.5, 0.8, 1, 0.25);
        if (v.st === 2) moteur.halo(p[0], p[2] * HE + p[4] + 1.9, p[1], 0.35, 1, 0.25, 0.2, 0.5 + 0.3 * Math.sin(t * 6));
      }
      for (i = 0; i < etat.ga.length; i++) {
        var G = etat.ga[i], pg = S.pos('ga', i, alpha, P5);
        if (!pg || loin(pg[2], pg[0], pg[1], 50) || cache(pg[2], pg[0], pg[1])) continue;
        var Eg = lum(etat, pg[2], pg[0], pg[1]); Eg.amb[0] += 0.04; Eg.amb[1] += 0.04; Eg.amb[2] += 0.05;
        var fixe = G.m === D.G.POSTE || G.m === D.G.CURIEUX || G.m === D.G.MENOTTE || (G.m === D.G.RONDE && G.at > 0), court = G.m === D.G.POURSUITE, yg = pg[2] * HE + pg[4];
        gens.corps(pg[0], yg, pg[1], pg[3], { type: 'garde', v: i, marche: t * (court ? 14 : 7) + i * 2, vit: fixe ? 0 : court ? 1 : 0.6, torche: true, t: t + i, sans: sansGarde[i] }, Eg);
        // humeur au-dessus de la tête : jaune (il cherche), rouge (il poursuit)
        if (court) moteur.halo(pg[0], yg + 2.1, pg[1], 0.34, 1, 0.15, 0.1, 0.75 + 0.25 * Math.sin(t * 12));
        else if (G.m === D.G.CURIEUX || G.m === D.G.ENQUETE || G.m === D.G.FOUILLE || G.dt > 150) moteur.halo(pg[0], yg + 2.1, pg[1], 0.28, 1, 0.8, 0.15, 0.5 + 0.2 * Math.sin(t * 6));
        // faisceau de sa lampe (voile léger)
        var ca = Math.cos(pg[3]), sa = Math.sin(pg[3]), x0 = pg[0] + ca * 0.5, z0 = pg[1] + sa * 0.5, y0 = yg + 1.25, po = 5.5, ou = 0.4;
        moteur.voile([x0, y0, z0, x0 + Math.cos(pg[3] - ou) * po, yg + 0.2, z0 + Math.sin(pg[3] - ou) * po, x0 + Math.cos(pg[3] + ou) * po, yg + 0.2, z0 + Math.sin(pg[3] + ou) * po], 1, 0.92, 0.7, 0.03);
      }
      for (i = 0; i < etat.ha.length; i++) {
        var Hh = etat.ha[i], Hb = N.habitants[Hh.i];
        if (Hh.m === 0 || Hh.m === 1) {
          if (loin(Hb.e, Hb.x, Hb.y, 30) || cache(Hb.e, Hb.x, Hb.y)) continue;
          var Mb = N.meubles[Hb.lit], Eh = lum(etat, Hb.e, Hb.x, Hb.y), rl = Mb.r, dec = Mb.T.p / 2 - 0.84, cot = Mb.T.l > 1.3 ? 0.24 * Mb.T.l * (i % 2 ? 1 : -1) : 0;
          var xl = Mb.x - DX[rl] * dec - DY[rl] * cot, zl = Mb.y - DY[rl] * dec + DX[rl] * cot, yl = Hb.e * HE + Mb.T.h + 0.028, plaid = [[0.5, 0.62, 0.78], [0.78, 0.56, 0.56], [0.6, 0.7, 0.56], [0.74, 0.66, 0.5]][i % 4], al = Math.atan2(DY[rl], DX[rl]);
          if (Hh.m === 0) { gens.dormeur(xl, yl, zl, al, { v: i, t: t + i * 1.7, teinte: plaid }, Eh); if (Math.sin(t * 1.3 + i) > 0.2) moteur.halo(xl - DX[rl] * 0.5, yl + 0.5 + (t * 0.3 + i) % 0.5, zl - DY[rl] * 0.5, 0.12, 0.7, 0.8, 1, 0.22); }
          else { gens.reveille(xl, yl, zl, al, { v: i, t: t, teinte: plaid }, Eh); moteur.halo(xl, yl + 1.25, zl, 0.3, 1, 0.8, 0.15, 0.6); }
        } else {
          var ph = S.pos('ha', i, alpha, P5);
          if (!ph || loin(ph[2], ph[0], ph[1], 40) || cache(ph[2], ph[0], ph[1])) continue;
          var Ep = lum(etat, ph[2], ph[0], ph[1]), yh = ph[2] * HE + ph[4], abri = Hh.m === 5; Ep.amb[0] += 0.03; Ep.amb[1] += 0.03; Ep.amb[2] += 0.035;
          gens.corps(ph[0], yh, ph[1], ph[3], { type: 'habitant', v: i, marche: t * (Hh.m === 3 ? 13 : 6), vit: abri || (Hh.at > 0 && Hh.m !== 3) ? 0 : Hh.m === 3 && Hh.at > 0 ? 0 : 0.6, panique: Hh.m === 3 && Hh.at > 0, accroupi: abri ? 1 : 0, t: t + i }, Ep);
          if (Hh.m === 3) moteur.halo(ph[0], yh + 2.1, ph[1], 0.34, 1, 0.15, 0.1, 0.8);
          else if (Hh.dt > 100) moteur.halo(ph[0], yh + 2.1, ph[1], 0.28, 1, 0.8, 0.15, 0.6);
        }
      }
      var C = etat.ch;
      if (C && !loin(C.e, C.x, C.y, 30) && !cache(C.e, C.x, C.y)) {
        var Ec = lum(etat, C.e, C.x, C.y);
        gens.chien(C.x, C.e * HE + (C.m === 1 ? 0.02 : 0.12), C.y, C.a, C.m === 1, t, Ec);
        if (C.m === 1) moteur.halo(C.x, C.e * HE + 1.2, C.y, 0.3, 1, 0.3, 0.1, 0.5 + 0.4 * Math.sin(t * 14));
        else if (C.ev > 30) moteur.halo(C.x, C.e * HE + 0.9, C.y, 0.22, 1, 0.8, 0.15, C.ev / 160);
      }
    }
    // dans une pièce éclairée, une lampe torche se voit à peine : l'œil s'est fait à la lumière
    function torche(etat, e, x, z) { return 1 - 0.68 * monde.eclairement(etat, e, x, z).lampe; }
    S.lumieres = function (etat, vue, o) {
      S.suivre(etat); vueC = vue; patient = !o.tout; budget = 5;
      if (vue.dehors === undefined) monde.situer(vue);
      var i, n = 0, liste = [], sansGarde = {}, sansVoleur = {}, alpha = vue.alpha === undefined ? 1 : vue.alpha;
      if (o.lampe) { // lampe tenue un peu à droite et plus bas que l'œil : les ombres se détachent des objets
        var cl = Math.cos(o.lacet), sl = Math.sin(o.lacet), cp = Math.cos(o.tangage), sp = Math.sin(o.tangage), lx = vue.x + cl * 0.14, lz = vue.z + sl * 0.14;
        if (pieceEn(vue.e, lx, lz) !== pieceEn(vue.e, vue.x, vue.z)) { lx = vue.x; lz = vue.z; }
        monde.ombre(etat, vue.e, lx, lz, ombres[n], 16); var f0 = torche(etat, vue.e, lx, lz);
        moteur.lumiere(lx, vue.y - 0.16, lz, sl * cp - cl * 0.02, sp + 0.03, -cl * cp - sl * 0.02, 0.8, 16, 1.5 * f0, 1.4 * f0, 1.15 * f0, ombres[n], vue.e * HE + vue.h);
        n++;
      }
      for (i = 0; i < etat.ga.length; i++) {
        var G = etat.ga[i];
        if (G.e !== vue.e && !vue.dehors) continue;
        var d2 = (G.x - vue.x) * (G.x - vue.x) + (G.y - vue.z) * (G.y - vue.z);
        if (d2 < 1600) liste.push([d2, i, 0]);
      }
      for (i = 0; i < etat.vo.length; i++) {
        var v = etat.vo[i];
        if (i === o.moi || v.st !== 0 || v.ab || !(v.f & 4) || v.e !== vue.e) continue;
        liste.push([(v.x - vue.x) * (v.x - vue.x) + (v.y - vue.z) * (v.y - vue.z), i, 1]);
      }
      liste.sort(function (a, b) { return a[0] - b[0]; });
      for (i = 0; i < liste.length && n < moteur.lumMax; i++) {
        var p = S.pos(liste[i][2] ? 'vo' : 'ga', liste[i][1], alpha, P5);
        if (!p) continue;
        var ca = Math.cos(p[3]), sa = Math.sin(p[3]), sol = p[2] * HE + p[4], f1 = torche(etat, p[2], p[0], p[1]);
        monde.ombre(etat, p[2], p[0] + ca * 0.3, p[1] + sa * 0.3, ombres[n], 12);
        if (liste[i][2]) { moteur.lumiere(p[0] + ca * 0.45, sol + 1.2, p[1] + sa * 0.45, ca * 0.98, -0.15, sa * 0.98, 0.8, 14, 1.3 * f1, 1.2 * f1, f1, ombres[n], sol); sansVoleur[liste[i][1]] = n; }
        else { moteur.lumiere(p[0] + ca * 0.45, sol + 1.25, p[1] + sa * 0.45, ca * 0.97, -0.22, sa * 0.97, 0.84, 12, 1.5 * f1, 1.35 * f1, f1, ombres[n], sol); sansGarde[liste[i][1]] = n; }
        n++;
      }
      // caméras proches : une lueur rouge sur le sol
      if (etat.sy & 4 && etat.cou <= 0) for (i = 0; i < N.cameras.length && n < moteur.lumMax; i++) {
        var C = N.cameras[i], Kc = etat.cm[i];
        if (!Kc.on || Kc.br > etat.t || C.e !== vue.e) continue;
        if ((C.x - vue.x) * (C.x - vue.x) + (C.y - vue.z) * (C.y - vue.z) > 400) continue;
        var ac = O.angleCamera(C, etat.t + alpha);
        moteur.lumiere(C.x, C.e * HE + C.z, C.y, Math.cos(ac) * 0.8, -0.6, Math.sin(ac) * 0.8, 0.86, 13, Kc.d > 0 ? 1.6 : 0.9, Kc.d > 0 ? 0.5 : 0.1, 0.08, null, C.e * HE);
        n++;
      }
      battre(etat, vue.dt || 0.016);
      personnes(etat, vue, o, sansGarde, sansVoleur);
      if (moteur.niveau === 2 && n) {
        var mailles = gens.liste.slice();
        for (i = 0; i < portes.length; i++) if (portes[i].vu && lots[portes[i].cle] && !loin(N.portes[i].e, portes[i].mx, portes[i].mz, 14)) mailles.push({ lot: lots[portes[i].cle], m: portes[i].m, sans: -1 });
        moteur.ombresMobiles(monde.lotsPres(vue, 12), mailles);
      }
    };

    // Main gantée et avant-bras, vus de mes yeux : s = -1 à gauche, 1 à droite ; l'objet est du côté de -s ; +z vers moi.
    function gant(g, s) {
      var K = window.CED_MODELES.K, m = K.m, i; K.ton(g, [0.15, 0.15, 0.17], m.cuir); g.coussin(s * 0.012, -0.02, 0.01, 0.036, 0.1, 0.095, 0.6, 10);
      for (i = 0; i < 4; i++) { var y = 0.02 - i * 0.024; g.tube([[s * 0.014, y, -0.03], [s * 0.016, y + 0.002, -0.066], [s * 0.004, y + 0.002, -0.092], [-s * 0.02, y, -0.1]], [0.0125, 0.012, 0.011, 0.0085], 8); }
      g.tube([[s * 0.01, 0.015, 0.035], [s * 0.004, 0.045, 0.01], [-s * 0.016, 0.06, -0.02]], [0.0135, 0.0125, 0.0095], 8);
      K.ton(g, [0.92, 0.74, 0.16], m.tissu); g.tube([[s * 0.02, -0.052, 0.06], [s * 0.026, -0.066, 0.076]], 0.037, 14); K.ton(g, [0.13, 0.13, 0.15], m.tissu); g.tube([[s * 0.024, -0.06, 0.068], [s * 0.05, -0.16, 0.17], [s * 0.09, -0.34, 0.36]], [0.034, 0.041, 0.05], 14);
    }

    // ---------------------------------------------------------------- décor des murs et butin
    // Cadres sans valeur : emplacements « M » restés vides au tirage de la partie ; un lot par pièce.
    // Socles et vitrines vides : housses, plantes, présentoirs nus ; un lot par coin de pièce.
    function preparerDecors(etat) {
      var pris = {}, i, musee = D.LIEUX[etat.lieu] === 'musee'; decors = {}; garnis = {}; graine = h2((etat.a % 9973) / 9973, 5);
      for (i = 0; i < etat.oe.length; i++) pris[etat.oe[i]] = 1;
      for (i = 0; i < N.emps.length; i++) if (N.emps[i].g === 'M' && !pris[i] && N.meubles[N.emps[i].m].T.mur) { var k = N.meubles[N.emps[i].m].piece; (decors[k] = decors[k] || []).push(i); }
      for (i = 0; i < N.emps.length; i++) {
        var E = N.emps[i], Mg = N.meubles[E.m], cg;
        if (pris[i] || !GARNIS[Mg.t] || (E.g !== 'S' && E.g !== 'G' && E.g !== 'V')) continue;
        cg = Mg.piece + '|' + Math.floor(E.x / 7) + '|' + Math.floor(E.y / 7) + '|' + E.e; (garnis[cg] = garnis[cg] || { l: [], musee: musee }).l.push(i);
      }
    }
    function dessinerDecors(etat) {
      for (var k in decors) {
        var l = decors[k], E0 = N.emps[l[0]];
        if (!monde.vue(+k) || loin(E0.e, E0.x, E0.y, 40)) continue;
        var q = lot('d|' + k, function (g) { l.forEach(function (i) { var E = N.emps[i], M = N.meubles[E.m], r = M.r; g.placer(M.x - DX[r] * (M.T.p / 2 - 0.006), E.e * HE + E.z, M.y - DY[r] * (M.T.p / 2 - 0.006), Math.atan2(-DX[r], DY[r])); OBJ.decor(g, h2(i, 1)); }); });
        if (!q) continue;
        var M0 = N.meubles[E0.m]; mat.trs(m4, 0, 0, 0, 0, 1, 1, 1); dessin(q, m4, etat, E0.e, E0.x + DX[M0.r] * 0.4, E0.y + DY[M0.r] * 0.4);
      }
    }
    function dessinerGarnis(etat) {
      Object.keys(garnis).forEach(function (k) {
        var L = garnis[k], E0 = N.emps[L.l[0]];
        if (loin(E0.e, E0.x, E0.y, 32) || cache(E0.e, E0.x, E0.y)) return;
        var q = lot('g|' + k, function (g) { L.l.forEach(function (i) { var E = N.emps[i], r = N.meubles[E.m].r; g.placer(E.x, E.e * HE + E.z + O.hauteurEn(N, E.e, E.x, E.y), E.y, Math.atan2(DX[r], DY[r])); OBJ.garniture(g, E.g, h2(i * 0.37 + graine, 3), L.musee); }); });
        if (q) { var r0 = N.meubles[E0.m].r; mat.trs(m4, 0, 0, 0, 0, 1, 1, 1); dessin(q, m4, etat, E0.e, E0.x + DX[r0] * 0.05, E0.y + DY[r0] * 0.05, 0.02); }
      });
    }
    function dessinerButin(etat, vue, o) {
      var i, k, t = vue.t, alpha = vue.alpha === undefined ? 1 : vue.alpha, cible = o.cible;
      for (i = 0; i < etat.ot.length; i++) {
        var st = etat.os[i], cle = D.CLES_OBJETS[etat.ot[i]], nv = OBJ.variantes(cle), va = Math.floor(h2(i * 0.73 + graine, 9) * nv) % nv, x, y, z, e, lac, emp = null, M = null, mural = false, main = false, ex, ez;
        if (st === 0) {
          emp = N.emps[etat.oe[i]]; M = N.meubles[emp.m];
          if (emp.cont >= 0 && emp.g === 'C' && !(etat.ct[emp.cont] & 1)) continue;
          if (loin(emp.e, emp.x, emp.y, 30) || cache(emp.e, emp.x, emp.y)) continue;
          e = emp.e; var r = M.r, hz = h2(i, 9) - 0.5; lac = Math.atan2(DX[r], DY[r]); x = emp.x; z = emp.y; y = e * HE + emp.z + O.hauteurEn(N, e, x, z);
          if (emp.g === 'M' && OBJ.MURAUX[cle] && M.T.mur) { mural = true; x = M.x - DX[r] * (M.T.p / 2 - 0.006); z = M.y - DY[r] * (M.T.p / 2 - 0.006); ex = M.x + DX[r] * 0.4; ez = M.y + DY[r] * 0.4; }
          else if (emp.g === 'M') { var pch = -0.06; y = e * HE + emp.z - (OBJ.TAILLE[cle] ? OBJ.TAILLE[cle][1] / 2 : 0.2); x = M.x + DX[r] * pch; z = M.y + DY[r] * pch; ex = x + DX[r] * 0.5; ez = z + DY[r] * 0.5; }
          else if (emp.g === 'C') { // trouvé en fouillant : dans le tiroir, sur la tablette, dans la caissette…
            var lat = (emp.x - M.x) * DY[r] - (emp.y - M.y) * DX[r], q3 = OUV.trouvaille(M.t, M.T, lat), kx = monde.ex[emp.m] || 1;
            x = M.x + DY[r] * q3[0] * kx + DX[r] * q3[2]; z = M.y - DX[r] * q3[0] * kx + DY[r] * q3[2]; y = e * HE + q3[1] + O.hauteurEn(N, e, M.x, M.y); lac += hz * 0.8; ex = x; ez = z;
          } else { lac += hz * (emp.g === 'V' || emp.g === 'R' ? 0.35 : 0.8); ex = x + DX[r] * 0.05; ez = z + DY[r] * 0.05; }
        } else if (st === 3) {
          var sl = null;
          for (k = 0; k < etat.sol.length; k++) if (etat.sol[k][0] === i) sl = etat.sol[k];
          if (!sl) continue;
          x = ex = sl[1]; z = ez = sl[2]; e = sl[3];
          if (loin(e, x, z, 30) || cache(e, x, z)) continue;
          y = e * HE + O.hauteurEn(N, e, x, z); lac = h2(i, 9) * 6.28;
        } else if (st === 2) {
          var pr = etat.ok[i];
          if (pr === o.moi) { main = true; e = vue.e; lac = -o.lacet; }
          else {
            var pp = S.pos('vo', pr, alpha, P5);
            if (!pp || loin(pp[2], pp[0], pp[1], 30) || cache(pp[2], pp[0], pp[1])) continue;
            e = pp[2]; x = ex = pp[0] + Math.cos(pp[3]) * 0.5; z = ez = pp[1] + Math.sin(pp[3]) * 0.5; y = e * HE + pp[4] + 0.78; lac = PI / 2 - pp[3];
          }
        } else continue;
        var L0 = mural ? lotMural(cle, va, nv) : lotObjet(cle, va, nv);
        if (!L0) continue;
        if (main) { // dans mes bras : on en voit le haut, en bas de l'image
          var fx = Math.sin(o.lacet), fz = -Math.cos(o.lacet), dist = 0.55 + L0.max[2] * 0.8; x = vue.x + fx * dist; z = vue.z + fz * dist; y = vue.y - (dist - L0.max[2] * 0.5) * Math.tan((o.fov || 1.12) / 2) * 0.52 - L0.max[1] + Math.sin(t * 7) * 0.008; ex = vue.x; ez = vue.z;
        } else if (st === 2) y -= Math.max(0, L0.max[1] - 0.9) * 0.5;
        var visee = cible && cible.genre === 'objet' && cible.i === i;
        mat.trs(m4, x, y, z, lac, 1, 1, 1); dessin(L0, m4, etat, e, ex, ez, visee ? 0.3 : 0.02);
        if (st === 3) moteur.tache(x, y + 0.002, z, Math.min(0.7, L0.max[0] * 1.3), Math.min(0.7, L0.max[2] * 1.3), lac, 0.45);
        if (main) { // mes deux mains gantées tiennent l'objet
          var lm = Math.min(L0.max[0] + 0.012, 0.36), zm = L0.max[0] > 0.35 ? L0.max[2] + 0.03 : L0.max[2] * 0.45, hm = y + L0.max[1] - Math.min(0.14, L0.max[1] * 0.3);
          for (k = -1; k <= 1; k += 2) { var Lm = lot('gant|' + k, function (g) { gant(g, k); }); if (!Lm) continue; mat.trs(m4, x - fz * lm * k - fx * zm, hm, z + fx * lm * k - fz * zm, lac, 1, 1, 1); dessin(Lm, m4, etat, e, ex, ez, 0.02); }
          continue;
        }
        // scintillement : on repère le butin dans la pénombre
        var dx = x - vue.x, dz = z - vue.z;
        if (dx * dx + dz * dz < 200) {
          var rare = D.OBJETS[cle][4] === 'R', pu = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7), hy = mural ? 0 : Math.min(0.5, L0.max[1] * 0.75);
          moteur.halo(x, y + hy, z, rare ? 0.5 : 0.2, 1, rare ? 0.6 : 0.85, rare ? 1 : 0.45, (visee ? 0.4 : 0.1) + pu * (rare ? 0.26 : 0.1));
        }
      }
    }

    // ---------------------------------------------------------------- meubles qui s'ouvrent, coffres, vitrines
    function dessinerMeubles(etat, vue, o) {
      var cible = o.cible, dt = vue.dt || 0.016, k;
      for (var i = 0; i < N.conts.length; i++) {
        var Ct = N.conts[i], M = N.meubles[Ct.m], T = M.T, ouvert = etat.ct[i] & 1;
        if (animConts[i] === undefined) animConts[i] = ouvert;
        animConts[i] += (ouvert - animConts[i]) * Math.min(1, dt * 5);
        if (loin(M.e, M.x, M.y, 28) || cache(M.e, M.x, M.y)) continue;
        var fx = DX[M.r], fz = DY[M.r], y0 = M.e * HE + O.hauteurEn(N, M.e, M.x, M.y), lac = Math.atan2(fx, fz), an = animConts[i], vise = cible && cible.genre === 'cont' && cible.i === i, kx = monde.ex[Ct.m] || 1, ex = M.x + fx * (T.p / 2 + 0.35), ez = M.y + fz * (T.p / 2 + 0.35), df = OUV.meuble[M.t];
        if (Ct.ge === 'vitrine') {
          var V = K.VERRE[M.t]; if (!V) continue;
          var lx = T.l / 2 - V[2], lz = T.p / 2 - V[2], ec = vise ? 0.5 : 0, lu = monde.lumiereEn(etat, M.e, ex, ez, L);
          mat.trs(m4, M.x, y0, M.y, lac, kx, 1, 1);
          if (an < 0.5) vitre(m4, -lx, V[0], lx, V[1], lz, lu, ec); // face avant : celle qu'on découpe
          if (M.t !== 'vitrine_murale') vitre(m4, lx, V[0], -lx, V[1], -lz, lu, ec);
          mat.trs(m4, M.x, y0, M.y, lac + PI / 2, 1, 1, kx); vitre(m4, -lz, V[0], lz, V[1], lx, lu, ec); vitre(m4, lz, V[0], -lz, V[1], -lx, lu, ec);
          if (M.t === 'vitrine_table' || M.t === 'socle_rare') { var c = Math.cos(lac), s = Math.sin(lac), yh = y0 + V[1]; [[-lx, lz], [lx, lz], [lx, -lz], [-lx, -lz]].forEach(function (q, j) { pv[j * 3] = M.x + q[0] * kx * c + q[1] * s; pv[j * 3 + 1] = yh; pv[j * 3 + 2] = M.y - q[0] * kx * s + q[1] * c; }); moteur.vitre(pv, [0, 1, 0], lu, ec); }
          if (vise) moteur.halo(M.x + fx * T.p / 2, y0 + (V[0] + V[1]) / 2, M.y + fz * T.p / 2, 0.45, 1, 0.9, 0.5, 0.14);
          continue;
        }
        if (!df) continue;
        var C = { h: h2(Ct.m * 0.6180339, 7), s: h2(M.piece + 1, 23), t: M.piece >= 0 ? N.pieces[M.piece].type : 'dehors', fin: 1 }, plus = vise ? 0.12 : 0;
        if (df.t === 'coffre') { // sa porte est toujours dessinée ici : fermée ou ouverte
          var Lp = lot('c|' + Ct.m, function (g) { OUV.porteMeuble(g, M.t, T, C); });
          poser(M.x, y0, M.y, lac, df.charniere[0] * kx, 0, T.p / 2 + df.charniere[1]); mat.trs(m4, m4[12], m4[13], m4[14], lac + an * 1.95, kx, 1, 1); dessin(Lp, m4, etat, M.e, ex, ez, plus);
        } else if (an > 0.015 && df.t !== 'assise') {
          var Lo = lot('c|' + Ct.m, function (g) { OUV.ouvert(g, M.t, T, C); }), gl = df.t === 'porte' || df.t === 'cases' ? 0 : (an - 1) * (df.p ? df.p - 0.02 : 0.62);
          poser(M.x, y0, M.y, lac, 0, 0, gl, 0, kx); dessin(Lo, m4, etat, M.e, ex, ez, plus);
          if (df.t === 'porte') {
            var Lv = lot('v|' + Ct.m, function (g) { OUV.porteMeuble(g, M.t, T, C); }), zf = T.p / 2 - (df.z || 0) + 0.004;
            if (df.bas) { poser(M.x, y0, M.y, lac, 0, df.y0, zf, 1.35 * an, kx); }
            else { poser(M.x, y0, M.y, lac, df.x1 * kx, 0, zf); mat.trs(m4, m4[12], m4[13], m4[14], lac + an * 1.9, kx, 1, 1); }
            dessin(Lv, m4, etat, M.e, ex, ez, plus);
          }
        }
        if (vise) moteur.halo(M.x + fx * T.p / 2, y0 + Math.min(T.h, 1.2) * 0.7, M.y + fz * T.p / 2, 0.5, 1, 0.9, 0.5, 0.18);
      }
      void k;
    }

    function dessinerPortes(etat, vue, o) {
      var cible = o.cible;
      for (var i = 0; i < portes.length; i++) {
        var Q = portes[i], P = N.portes[i];
        if (!Q.vu) continue;
        var nx = P.cote === 0 ? 0 : 1, nz = P.cote === 0 ? 1 : 0, cote = (vue.x - Q.mx) * nx + (vue.z - Q.mz) * nz > 0 ? 0.4 : -0.4, ex = Q.mx + nx * cote, ez = Q.mz + nz * cote, vise = cible && cible.genre === 'porte' && cible.i === i;
        dessin(lot(Q.cle, function (g) { OUV.battant(g, Q.st, { genre: P.genre, verrou: P.verrou, bois: Q.boise }, Q.h); }), Q.m, etat, P.e, ex, ez, vise ? 0.14 : 0);
        var V = OUV.VERRE[Q.st]; if (V) vitre(Q.m, V[0], V[1], V[2], V[3], 0, monde.lumiereEn(etat, P.e, ex, ez, L), vise ? 0.35 : 0);
        var Y = OUV.voyant(Q.st, P);
        if (Y && !loin(P.e, Q.mx, Q.mz, 22)) { // diode : rouge, verrouillée ; verte, ouverte
          var ferme = etat.po[i] & 2, a = Q.m;
          for (var s = -1; s <= 1; s += 2) {
            var px = a[0] * Y[0] + a[8] * Y[2] * s + a[12], py = a[13] + Y[1], pz = a[2] * Y[0] + a[10] * Y[2] * s + a[14];
            mat.trs(m4, px, py, pz, Q.lacet, 0.012, 0.012, 0.006); moteur.boite(m4, ferme ? 1 : 0.1, ferme ? 0.08 : 0.9, 0.1, 0.2, 0.2, 0.2, 1, 0);
            if ((vue.x - px) * (px - Q.mx) + (vue.z - pz) * (pz - Q.mz) > 0 || animOuverte(i)) moteur.halo(px, py, pz, 0.075, ferme ? 1 : 0.15, ferme ? 0.12 : 1, 0.15, 0.5);
          }
        }
      }
    }
    function animOuverte(i) { return animPortes[i] > 0.3; }

    function segment(ax, ay, az, bx, by, bz, r, c) { // corde entre deux points
      var dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, ux = dx / l, uy = dy / l, uz = dz / l, vx = Math.abs(uy) < 0.9 ? -uz : 1, vy = 0, vz = Math.abs(uy) < 0.9 ? ux : 0, n = Math.sqrt(vx * vx + vz * vz) || 1; vx /= n; vz /= n;
      if (Math.abs(uy) >= 0.9) { var p = vx * ux; vx -= p * ux; vy -= p * uy; vz -= p * uz; n = Math.sqrt(vx * vx + vy * vy + vz * vz); vx /= n; vy /= n; vz /= n; }
      var wx = vy * uz - vz * uy, wy = vz * ux - vx * uz, wz = vx * uy - vy * ux;
      m4[0] = vx * r; m4[1] = vy * r; m4[2] = vz * r; m4[3] = 0; m4[4] = dx; m4[5] = dy; m4[6] = dz; m4[7] = 0; m4[8] = -wx * r; m4[9] = -wy * r; m4[10] = -wz * r; m4[11] = 0; m4[12] = (ax + bx) / 2; m4[13] = (ay + by) / 2; m4[14] = (az + bz) / 2; m4[15] = 1;
      moteur.cylindre(m4, c[0], c[1], c[2], L[0] + 0.05, L[1] + 0.05, L[2] + 0.05, 0, 0);
    }

    S.dessiner = function (etat, vue, o) {
      var i, k, t = vue.t, alpha = vue.alpha === undefined ? 1 : vue.alpha, q;
      S.suivre(etat); vueC = vue;
      for (i = 0; i < monde.lots.length; i++) if (monde.lots[i].k >= 0) lampeDe[monde.lots[i].k] = monde.lots[i].lampe;
      if (!decors) preparerDecors(etat);
      dessinerPortes(etat, vue, o); dessinerDecors(etat); dessinerGarnis(etat); dessinerButin(etat, vue, o); dessinerMeubles(etat, vue, o);
      for (i = 0; i < gens.liste.length; i++) { q = gens.liste[i]; moteur.maille(q.lot, q.m, q.o); }

      // --- caméras ---
      for (i = 0; i < N.cameras.length; i++) {
        var C = N.cameras[i], Kc = etat.cm[i];
        if (!Kc.on || loin(C.e, C.x, C.y, 35) || cache(C.e, C.x, C.y)) continue;
        var active = (etat.sy & 4) && etat.cou <= 0 && Kc.br <= etat.t, yc = C.e * HE + C.z, ac = active ? O.angleCamera(C, etat.t + alpha) : C.a || 0, alerte = Kc.d > 0;
        mat.trs(m4, C.x, yc + 0.05, C.y, PI / 2 - ac, 1, 1, 1, active ? 0.42 : 0.95);
        dessin(lot('camera', OUV.camera), m4, etat, C.e, C.x, C.y, 0.04);
        if (!active) continue;
        moteur.halo(C.x + Math.cos(ac) * 0.17, yc - 0.06, C.y + Math.sin(ac) * 0.17, 0.12, 1, alerte ? 0.5 : 0.1, 0.08, 0.85);
        var rc = 9, o1 = ac - 0.46, o2 = ac + 0.46, ys = C.e * HE + 0.05;
        moteur.voile([C.x, yc, C.y, C.x + Math.cos(o1) * rc, ys, C.y + Math.sin(o1) * rc, C.x + Math.cos(o2) * rc, ys, C.y + Math.sin(o2) * rc], 1, alerte ? 0.45 : 0.12, 0.1, alerte ? 0.08 : 0.035);
      }
      // --- lasers ---
      for (i = 0; i < N.lasers.length; i++) {
        var La = N.lasers[i];
        if (loin(La.e, (La.x1 + La.x2) / 2, (La.y1 + La.y2) / 2, 30) || !O.laserActif(etat, La) || cache(La.e, (La.x1 + La.x2) / 2, (La.y1 + La.y2) / 2)) continue;
        var yl = La.e * HE + La.h;
        [[0.006, 1, 0.55, 0.5, 0.9], [0.03, 1, 0.05, 0.06, 0.28]].forEach(function (w) { // cœur clair et lueur
          var ep = w[0], nx = -(La.y2 - La.y1), nz = La.x2 - La.x1, nl = Math.sqrt(nx * nx + nz * nz) || 1; nx = nx / nl * ep; nz = nz / nl * ep;
          moteur.voile([La.x1, yl - ep, La.y1, La.x2, yl - ep, La.y2, La.x2, yl + ep, La.y2, La.x1, yl - ep, La.y1, La.x2, yl + ep, La.y2, La.x1, yl + ep, La.y1], w[1], w[2], w[3], w[4]);
          moteur.voile([La.x1 - nx, yl, La.y1 - nz, La.x2 - nx, yl, La.y2 - nz, La.x2 + nx, yl, La.y2 + nz, La.x1 - nx, yl, La.y1 - nz, La.x2 + nx, yl, La.y2 + nz, La.x1 + nx, yl, La.y1 + nz], w[1], w[2], w[3], w[4]);
        });
        moteur.halo(La.x1, yl, La.y1, 0.14, 1, 0.1, 0.1, 0.7); moteur.halo(La.x2, yl, La.y2, 0.14, 1, 0.1, 0.1, 0.7);
      }
      // --- extraction : colonne de lumière verte ---
      var X = N.extraction, exx = (X.x0 + X.x1) / 2, exz = (X.y0 + X.y1) / 2, ey = X.e * HE;
      if (!loin(X.e, exx, exz, 70) && !cache(X.e, exx, exz)) {
        var pu = 0.5 + 0.5 * Math.sin(t * 2.2), demi = 0.9;
        for (k = 0; k < 8; k++) {
          var a0 = k * PI / 4 + t * 0.4, a1 = a0 + PI / 4, ax = exx + Math.cos(a0) * demi, az = exz + Math.sin(a0) * demi, bx = exx + Math.cos(a1) * demi, bz = exz + Math.sin(a1) * demi;
          moteur.voile([ax, ey + 0.05, az, bx, ey + 0.05, bz, bx, ey + 2.4, bz, ax, ey + 0.05, az, bx, ey + 2.4, bz, ax, ey + 2.4, az], 0.2, 1, 0.45, 0.022 + pu * 0.014);
          moteur.voile([ax, ey + 0.04, az, bx, ey + 0.04, bz, bx, ey + 0.16, bz, ax, ey + 0.04, az, bx, ey + 0.16, bz, ax, ey + 0.16, az], 0.2, 1, 0.45, 0.14 + pu * 0.08);
        }
        moteur.halo(exx, ey + 2.8, exz, 0.6, 0.2, 1, 0.45, 0.35 + pu * 0.2);
      }
      // --- grappins : lueur des points d'accroche, corde posée ---
      for (i = 0; i < N.grappins.length; i++) {
        var Gr = N.grappins[i];
        if (!loin(Gr.e0, Gr.x0, Gr.y0, 30)) moteur.halo(Gr.x0, Gr.e0 * HE + 1.0, Gr.y0, 0.3, 0.3, 0.7, 1, 0.3 + 0.2 * Math.sin(t * 3));
        if (!loin(Gr.e1, Gr.x1, Gr.y1, 30)) moteur.halo(Gr.x1, Gr.e1 * HE + 1.0, Gr.y1, 0.3, 0.3, 0.7, 1, 0.3 + 0.2 * Math.sin(t * 3));
        if (etat.gr[i]) { monde.lumiereEn(etat, Gr.e0, Gr.x0, Gr.y0, L); segment(Gr.x0, Gr.e0 * HE + 0.1, Gr.y0, Gr.x1, Gr.e1 * HE + 0.9, Gr.y1, 0.03, [0.72, 0.6, 0.4]); }
      }
      // --- marqueurs des joueurs ---
      for (i = 0; i < etat.mq.length; i++) {
        var Mq = etat.mq[i], mxq = Mq[1] / 1000, mzq = Mq[2] / 1000, cq = TEINTES_JOUEURS[etat.vo[Mq[0]] ? etat.vo[Mq[0]].tn % TEINTES_JOUEURS.length : 0];
        if (loin(Mq[3], mxq, mzq, 60)) continue;
        var yq = Mq[3] * HE, w2 = 0.05;
        moteur.voile([mxq - w2, yq, mzq, mxq + w2, yq, mzq, mxq + w2, yq + 2.4, mzq, mxq - w2, yq, mzq, mxq + w2, yq + 2.4, mzq, mxq - w2, yq + 2.4, mzq, mxq, yq, mzq - w2, mxq, yq, mzq + w2, mxq, yq + 2.4, mzq + w2, mxq, yq, mzq - w2, mxq, yq + 2.4, mzq + w2, mxq, yq + 2.4, mzq - w2], cq[0], cq[1], cq[2], 0.4);
        moteur.halo(mxq, yq + 2.5, mzq, 0.4, cq[0], cq[1], cq[2], 0.7 + 0.3 * Math.sin(t * 8));
      }
      // --- lueur des lampes allumées ---
      var nbH = 0;
      for (i = 0; i < N.lumieres.length && nbH < 60; i++) {
        var Lm = N.lumieres[i];
        if (Lm.ext) { if (!loin(Lm.e, Lm.x, Lm.y, 60)) { moteur.halo(Lm.x, Lm.e * HE + Lm.z, Lm.y, Lm.z > 2 ? 0.8 : 0.3, 1, 0.9, 0.6, 0.26); nbH++; } continue; }
        var la = lampeDe[Lm.piece] || 0;
        if (la < 0.03 || Lm.e !== vue.e || loin(Lm.e, Lm.x, Lm.y, 24) || !monde.vue(Lm.piece)) continue;
        moteur.halo(Lm.x, Lm.e * HE + Lm.z - 0.05, Lm.y, 0.5, 1, 0.9, 0.65, 0.16 * la);
        nbH++;
      }
    };
    S.oublier = function () { for (var c in lots) if (c.charAt(0) === 'd') { if (lots[c]) moteur.liberer(lots[c]); delete lots[c]; } decors = null; animPortes = []; animConts = []; cour.t = -1; avant.t = -1; };
    S.liberer = function () { for (var c in lots) if (lots[c]) moteur.liberer(lots[c]); lots = S.lots = {}; gens.liberer(); monde.battant = null; };
    return S;
  }
  var TEINTES_JOUEURS = [[0.95, 0.75, 0.15], [0.2, 0.75, 0.95], [0.95, 0.35, 0.55], [0.45, 0.9, 0.4], [0.75, 0.5, 0.95], [0.95, 0.5, 0.2], [0.9, 0.9, 0.9], [0.3, 0.85, 0.75]];

  window.CED_SCENE = { creer: creer, TEINTES_JOUEURS: TEINTES_JOUEURS };
})();
