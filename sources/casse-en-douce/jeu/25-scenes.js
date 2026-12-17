
  // ==========================================================================
  // SCÈNES POSÉES : images du jeu (window.JEL_APERCU = 1, 2, 3) et affiche (window.JEL_AFFICHE).
  // Chaque scène part d'une vraie mission (graine fixe), avancée de quelques ticks, puis place le voleur.
  // pose(etat, mission, N, O, D) peut modifier l'état : la partie est figée juste après.
  // Angles : lacet en degrés, 0 = vers le nord (y décroissant), 90 = vers l'est ; angle « a » de la simulation en radians (0 = est, π/2 = sud).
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
  // Un garde posé dans le champ : il fait sa ronde, lampe à la main.
  function poserGarde(etat, n, x, y, e, a) {
    var G = etat.ga[n];
    if (!G) return;
    G.x = x; G.y = y; G.e = e; G.a = a; G.m = 0; G.at = 0; G.dt = 0;
  }
  window.CED_APERCUS = [
    // 1 (téléphone) : le pavillon, premier contrat. Le salon, la famille dort à l'étage.
    { lieu: 'maison', contrat: 1, graine: 4242, ticks: 60, pose: function (etat, m, N) {
      allumer(etat, N, ['salon', 'salle_manger'], 2); allumer(etat, N, ['entree'], 1);
      placer(etat, m, 26.7, 10.9, 1, 140, -10, false);
      etat.vo[0].rg = 2; remplirSac(etat, 3);
    } },
    // 2 (téléphone) : le musée, la grande galerie, ses socles et ses lasers ; un garde passe au fond.
    { lieu: 'musee', contrat: 2, graine: 777, ticks: 80, pose: function (etat, m, N) {
      allumer(etat, N, ['grande_galerie', 'galerie_antique', 'galerie_peinture'], 2); allumer(etat, N, ['hall'], 1);
      placer(etat, m, 32.6, 24.6, 1, 36, 0, false);
      poserGarde(etat, 0, 35.2, 20.6, 1, 0.3);
      etat.vo[0].rg = 5; remplirSac(etat, 4);
    } },
    // 3 (ordinateur) : la banque, contrat « Légende ». Le grand hall, ses guichets et son lustre ; un garde traverse.
    { lieu: 'banque', contrat: 3, graine: 31337, ticks: 120, pose: function (etat, m, N) {
      allumer(etat, N, ['hall', 'guichets'], 2);
      placer(etat, m, 27, 34, 1, 0, -2, true);
      poserGarde(etat, 0, 29.6, 26.6, 1, 2.6);
      etat.vo[0].rg = 8; remplirSac(etat, 7);
    } },
    // 4 à 6 : scènes de mise au point des autres lieux (le site ne demande que les trois premières).
    { lieu: 'villa', contrat: 2, graine: 11, ticks: 60, pose: function (etat, m, N) {
      placer(etat, m, 31.5, 45.5, 1, 0, 2, false);
      etat.vo[0].rg = 4; remplirSac(etat, 2);
    } },
    { lieu: 'yacht', contrat: 1, graine: 12, ticks: 60, pose: function (etat, m, N) {
      placer(etat, m, 15.0, 60.5, 1, 0, 4, false);
      etat.vo[0].rg = 6; remplirSac(etat, 3);
    } },
    { lieu: 'bijouterie', contrat: 1, graine: 13, ticks: 60, pose: function (etat, m, N) {
      allumer(etat, N, ['passage'], 2);
      placer(etat, m, 2.5, 39.5, 1, 40, 0, false);
      etat.vo[0].rg = 3; remplirSac(etat, 2);
    } },
  ];
  // L'affiche : la salle des joyaux du musée. Le voleur, accroupi au bord des lasers, sac sur le dos, face à la couronne ;
  // au fond, un garde entre, lampe à la main.
  window.CED_AFFICHE = {
    lieu: 'musee', graine: 99, ticks: 40,
    camera: { e: 2, x: 37.3, z: 12.9, h: 1.65, lacet: 3.578, tangage: -0.22, fov: 1.0 },
    pose: function (etat, m, N) {
      allumer(etat, N, ['salle_joyaux'], 2); allumer(etat, N, ['couloir_etage'], 1);
      var v = etat.vo[0];
      v.x = 36.45; v.y = 14.25; v.e = 2; v.a = 1.855; v.f = 1; v.pl = 8; v.tn = 0; v.rg = 6; v.px = v.x; v.py = v.y; v.tp++;
      poserGarde(etat, 0, 36.2, 19.4, 2, -2.75);
      if (etat.ga[1]) poserGarde(etat, 1, 12.5, 40.5, 1, 0);
    },
  };
