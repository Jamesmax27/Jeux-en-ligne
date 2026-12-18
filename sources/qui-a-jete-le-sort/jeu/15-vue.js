/*
 * 15-vue : CE QUE LE JOUEUR A LE DROIT DE SAVOIR.
 *
 * L'état de la simulation contient tout (les rôles, les positions de chacun, qui est un robot…). Le dessin,
 * l'interface et les sons ne le lisent jamais : ils ne lisent que QJS.vue(etat, moi), qui ne garde que ce que
 * le personnage « moi » voit, entend ou sait. « Rien à l'écran ne révèle le rôle d'un autre » se vérifie donc
 * ici, à un seul endroit (scripts/tester-qui-a-jete-le-sort.mjs : la vue d'un apprenti ne change pas quand on
 * échange en secret les rôles des autres).
 *
 * Ce fichier ne touche ni à la page ni au temps : il se charge aussi dans Node.
 */
(function () {
  'use strict';
  var QJS = window.QJS = window.QJS || {};
  var SIM = window.JEL_SIM, D = SIM.donnees, O = SIM.outils;
  var PH = D.PH, RE = D.RE, V = D.V, ROLE = D.ROLE, EV = D.EV, R = D.R, G = D.G, S = D.S, F = D.F, U = D.U;

  QJS.vue = function (E, moi) {
    var vue = { ph: E.ph, t: E.t, moi: moi, n: E.n, nf: E.nf, ca: E.ca, R: E.R.slice(), mode: E.R[R.MODE], ms: E.ms, pd: E.pd, reste: Math.max(0, D.T_MAX - E.t) };
    var Jm = E.j[moi];
    vue.style = { co: Jm.cq, ch: Jm.ch, fa: Jm.fa };
    if (E.ph === PH.PREP) return vue;

    var C = O.carteDe(E), fin = E.ph === PH.FIN, reunion = E.ph === PH.REUNION;
    var esprit = Jm.v !== V.VIVANT, farfadet = Jm.r === ROLE.FARFADET, cache = vue.mode === 1;
    var toutVoir = esprit || fin;
    var c, X, k;

    vue.esprit = esprit;
    vue.rayon = toutVoir ? 0 : O.rayon(E, moi);           // 0 : pas de brouillard
    vue.je = {
      r: Jm.r, sp: Jm.sp, v: Jm.v, x: Jm.x, y: Jm.y, d: Jm.d, ds: Jm.ds, rc: Jm.rc, cl: Jm.cl, tl: JSON.parse(JSON.stringify(Jm.tl)),
      tc: Jm.tc, td: Jm.td, te: Jm.te, mi: Jm.mi, mr: Jm.mr, pv: Jm.pv, ou: Jm.ou, np: Jm.np, vo: Jm.vo, pr: Jm.pr, ki: Jm.ki,
      co: Jm.co, ch: Jm.ch, fa: Jm.fa, sr: Jm.sr, deguise: Jm.ap >= 0 && Jm.at > 0 ? Jm.at : 0, vitesse: O.vitesseDe(E, Jm),
      salle: O.salleEn(C, Jm.x, Jm.y),
    };

    // --- Les personnages présents : ce qui est public (couleur, chapeau), et ce que je sais de leur sort et de leur rôle.
    vue.liste = [];
    for (c = 0; c < E.n; c++) {
      X = E.j[c];
      if (X.v === V.ABSENT) continue;
      var role = -1;
      if (c === moi || fin || farfadet || cache) role = X.r;
      else if (X.v === V.RENVOYE && E.R[R.REVELER]) role = X.r;
      vue.liste.push({
        c: c, co: X.co, ch: X.ch, fa: X.fa, moi: c === moi,
        sort: reunion || fin || esprit || cache || c === moi ? X.v : -1,      // −1 : je ne sais pas ce qu'il est devenu
        role: role,
        sp: c === moi || fin ? X.sp : 0,
        robot: fin ? (X.h0 ? 0 : 1) : -1,                                      // révélé seulement à la fin
      });
    }

    // --- Ceux que je vois en ce moment (sous l'apparence qu'ils ont).
    vue.persos = [];
    for (c = 0; c < E.n; c++) {
      X = E.j[c];
      if (X.v === V.ABSENT) continue;
      var vu = c === moi || toutVoir || O.voit(E, moi, c);
      if (!vu) continue;
      if (X.v !== V.VIVANT && !toutVoir && c !== moi) continue;
      if (X.mi >= 0 && c !== moi && !toutVoir) continue;
      var ap = E.j[O.apparent(E, c)];
      vue.persos.push({
        cle: c, co: ap.co, ch: ap.ch, fa: ap.fa, x: X.x, y: X.y, d: X.d, marche: X.d > 0 || X.ds >= 0,
        esprit: X.v !== V.VIVANT, moi: c === moi, cache: X.mi >= 0,
        occupe: X.tc >= 0 ? X.tc : X.te >= 0 ? X.te : -1,
        allie: c !== moi && farfadet && X.r === ROLE.FARFADET && !fin,
        chasseur: cache && X.r === ROLE.FARFADET,
      });
    }

    // --- Les grenouilles : celles que je vois ; celles que j'entends coasser sans les voir.
    vue.corps = []; vue.coas = [];
    for (k = 0; k < E.co.length; k++) {
      var B = E.co[k];
      if (toutVoir || O.voitPoint(E, moi, B.x, B.y)) vue.corps.push({ c: B.c, co: E.j[B.c].co, ch: E.j[B.c].ch, x: B.x, y: B.y });
      else if (!esprit) { var dx = B.x - Jm.x, dy = B.y - Jm.y; if (dx * dx + dy * dy <= D.ENTEND * D.ENTEND) vue.coas.push({ x: B.x, y: B.y }); }
    }

    // --- Ce que tout le monde sait.
    vue.pf = E.pf.slice();
    vue.sab = { g: E.sab.g, t: E.sab.t, p: E.sab.p, rc: farfadet ? E.sab.rc : -1 };
    vue.cd = E.cd;
    vue.barre = cache ? -1 : (E.R[R.BARRE] === 0 || fin || (E.R[R.BARRE] === 1 && reunion)) ? O.avancement(E) : -1;
    if (cache) vue.sablier = { sb: E.sb, sm: E.sm, ru: E.ru, gel: E.gel, restants: O.compte(E, ROLE.APPRENTI) };

    // --- Ce que je peux faire là où je suis.
    vue.actions = O.actions(E, moi);
    vue.sabotages = [];
    vue.portes = [];
    if (farfadet && !cache && E.ph === PH.JEU) {
      for (k = 1; k <= 3; k++) if (O.peutSaboter(E, moi, k, 0)) vue.sabotages.push(k);
      for (k = 1; k < C.salles.length; k++) if (O.peutSaboter(E, moi, S.PORTES, k)) vue.portes.push(k);
    }

    // --- Les outils d'information (il faut être devant, et que les hiboux messagers ne soient pas affolés).
    if (!esprit && E.ph === PH.JEU && E.sab.g !== S.HIBOUX && Jm.mi < 0) {
      if (C.plan >= 0 && O.pres(E, moi, C.postes[C.plan])) {
        vue.plan = [];
        for (k = 0; k < C.salles.length; k++) vue.plan.push(0);
        for (c = 0; c < E.n; c++) { X = E.j[c]; if (X.v === V.VIVANT && X.mi < 0) { var s = O.salleEn(C, X.x, X.y); if (s > 0) vue.plan[s]++; } }
        for (k = 0; k < E.co.length; k++) if (E.co[k].s > 0) vue.plan[E.co[k].s]++;
      }
      if (C.registre >= 0 && O.pres(E, moi, C.postes[C.registre])) {
        vue.registre = [];
        for (c = 0; c < E.n; c++) if (E.j[c].v !== V.ABSENT) vue.registre.push({ c: c, co: E.j[c].co, v: E.j[c].v });
      }
      if (Jm.ou === G.TABLEAUX) vue.tableaux = C.cameras.slice();
    }

    // --- La réunion.
    if (reunion && E.reu) {
      var re = E.reu, verdict = re.ph === RE.VERDICT, dit = [];
      for (k = 0; k < re.dit.length; k++) {
        var d = re.dit[k];
        if (E.j[d[0]].v !== V.VIVANT && d[1] >= F.G_BRAVO && !esprit) continue;      // les esprits ne se parlent qu'entre eux
        dit.push([d[0], d[1], d[2], d[3], d[4]]);
      }
      vue.reu = { id: re.id, ph: re.ph, t: re.t, par: re.par, co: re.co, sa: re.sa, dit: dit, res: verdict ? re.res : -2, eg: verdict ? re.eg : 0,
        vx: verdict ? re.vx.slice() : null, etats: [] };
      for (c = 0; c < E.n; c++) {
        X = E.j[c];
        if (X.v === V.ABSENT) continue;
        vue.reu.etats.push({ c: c, aVote: X.vo !== -2, pret: !!X.pr, cible: verdict && !E.R[R.ANONYME] ? X.vo : -2 });
      }
    }

    // --- La fin : tout est révélé.
    if (fin && E.fi) {
      vue.fin = { c: E.fi.c, r: E.fi.r, sc: E.sc.slice(), hi: JSON.parse(JSON.stringify(E.hi)), etoiles: O.etoiles(E, moi), gagne: E.fi.c === Jm.r,
        moi: { ki: Jm.ki, vf: Jm.vf, pt: Jm.pt, taches: Jm.tl.filter(function (x) { return x[2]; }).length, total: Jm.tl.length } };
    }

    // --- Les événements récents que je perçois (effets, sons, messages).
    vue.ev = [];
    for (k = 0; k < E.ev.length; k++) {
      var e = E.ev[k], t = e[1], a = e[2], b = e[3];
      switch (t) {
        case EV.SORT:
          if (cache || toutVoir || b === moi || a === moi) vue.ev.push(e.slice());
          else if (O.voitPoint(E, moi, E.j[b].x, E.j[b].y)) vue.ev.push([e[0], t, O.voit(E, moi, a) ? O.apparent(E, a) : -1, b, e[4]]);
          break;
        case EV.BOUCLIER:
          if (toutVoir || b === moi || a === moi || e[4] === moi || O.voit(E, moi, b)) vue.ev.push([e[0], t, a === moi || toutVoir || O.voit(E, moi, a) ? O.apparent(E, a) : -1, b, e[4] === moi || toutVoir ? e[4] : -1]);
          break;
        case EV.VISIBLE:
          if (a === moi || toutVoir || O.voit(E, moi, a)) vue.ev.push(e.slice());
          break;
        case EV.ETAPE: case EV.DEVIN: case EV.METAMORPHE: case EV.GARDE:
          if (a === moi) vue.ev.push(e.slice());
          break;
        case EV.MIROIR:
          if (a === moi || toutVoir || O.voitPoint(E, moi, E.j[a].x, E.j[a].y)) vue.ev.push([e[0], t, a === moi ? a : -1, b, 0, E.j[a].x, E.j[a].y]);
          break;
        case EV.DIT:
          if (E.reu && E.reu.dit[b] && (esprit || E.j[a].v === V.VIVANT || E.reu.dit[b][1] < F.G_BRAVO)) vue.ev.push(e.slice());
          break;
        default:
          vue.ev.push(e.slice());
      }
    }
    return vue;
  };
  QJS.U = U;
})();
