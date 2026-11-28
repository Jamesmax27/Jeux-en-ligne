
  // ==========================================================================
  // SCÈNES POSÉES : images du jeu (window.JEL_APERCU = 1, 2, 3) et affiche (window.JEL_AFFICHE).
  // Chaque scène part d'une vraie mission (graine fixe), avancée de quelques ticks, puis place le voleur.
  // pose(etat, mission, N, O, D) peut modifier l'état : la partie est figée juste après.
  // ==========================================================================
  function placer(etat, m, x, y, e, lacetDeg, tangageDeg, accroupi) {
    var v = etat.vo[0];
    v.x = x; v.y = y; v.e = e; v.px = x; v.py = y; v.tp++; v.f = accroupi ? 1 : 0;
    m.J.lacet = lacetDeg * Math.PI / 180; m.J.tangage = (tangageDeg || 0) * Math.PI / 180; m.J.accroupi = !!accroupi; m.J.hOeil = accroupi ? 1.0 : 1.62;
  }
  function allumer(etat, N, ids, valeur) { ids.forEach(function (id) { var k = N.parId[id]; if (k !== undefined) etat.pi[k] = valeur === undefined ? 2 : valeur; }); }
  function remplirSac(etat, n) {
    var v = etat.vo[0], i;
    for (i = 1; i < etat.ot.length && v.sac.length < n; i++) {
      var taille = D.OBJETS[D.CLES_OBJETS[etat.ot[i]]][1];
      if (etat.os[i] !== 0 || taille >= 9 || v.pl + taille > 10) continue;
      etat.os[i] = 1; etat.ok[i] = 0; v.sac.push(i); v.pl += taille;
    }
  }
  window.CED_APERCUS = [
    { lieu: 'maison', contrat: 1, graine: 4242, ticks: 60, pose: function (etat, m, N) {
      allumer(etat, N, ['salon', 'salle_manger'], 2); allumer(etat, N, ['entree'], 1);
      placer(etat, m, 23.5, 18.5, 1, 60, -6, false);
      etat.vo[0].rg = 2; remplirSac(etat, 3);
    } },
    { lieu: 'maison', contrat: 2, graine: 777, ticks: 80, pose: function (etat, m, N) {
      allumer(etat, N, ['chambre_parents', 'palier'], 2);
      placer(etat, m, 27.5, 15.5, 2, 20, -10, true);
      etat.vo[0].rg = 4; remplirSac(etat, 5);
    } },
    { lieu: 'maison', contrat: 3, graine: 31337, ticks: 120, pose: function (etat, m, N) {
      allumer(etat, N, ['cuisine', 'salle_manger', 'salon'], 2);
      placer(etat, m, 21.5, 14.5, 1, 290, -8, false);
      etat.vo[0].rg = 6; remplirSac(etat, 6);
    } },
  ];
  window.CED_AFFICHE = {
    lieu: 'maison', graine: 99, ticks: 40,
    camera: { e: 1, x: 23.2, z: 20.6, h: 1.25, lacet: 0.35, tangage: 0.06, fov: 1.05 },
    pose: function (etat, m, N) {
      allumer(etat, N, ['salle_manger', 'salon', 'cuisine'], 2); allumer(etat, N, ['entree'], 1);
      var v = etat.vo[0];
      v.x = 24.0; v.y = 18.6; v.e = 1; v.a = 2.2; v.f = 1; v.pl = 8; v.tn = 0; v.tp++;
    },
  };
