// Course aux Capsules : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// Les premiers essais préparent une course où tous les coureurs sont de vrais joueurs immobiles, sans fin de
// manche, posent un coureur devant un obstacle choisi, puis font avancer le temps avec de vrais ordres. Les
// derniers font courir des robots : parcours symétriques, départs, robots jamais coincés, équité, forces,
// carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;
  const CA = (nom) => O.CARTES.indexOf(nom);

  // Une course en pleine manche, sans chrono : tous les coureurs sont de vrais joueurs immobiles, sur leur
  // ligne de départ. Les évènements sont gardés au fur et à mesure (la simulation ne garde que les derniers).
  function course(mode, carte, graine = 4242) {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, graine, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    s.etat.tE = 1e9;
    return suivi(s);
  }
  function suivi(s) {
    let vu = s.etat.ne;
    const evs = [];
    return {
      s, e: s.etat, evs, P: O.piste(s.etat.ca),
      pas(ordres = []) {
        s.avancer(ordres);
        for (const v of s.etat.ev) if (v[0] > vu) evs.push(v);
        vu = s.etat.ne;
      },
      attendre(n, ordres = []) { this.pas(ordres); for (let i = 1; i < n; i++) this.pas(); },
      de(type, a) { return evs.filter((v) => v[2] === type && (a === undefined || v[3] === a)); },
      // Prochain tick calculé, compté depuis « Partez ! ».
      rel() { return s.etat.k + 1 - s.etat.t0; },
      tick() { return s.etat.k + 1; },
    };
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  // Pose le coureur c en (x, d), immobile, sans charge, saut, culbute ni protection ; son dernier sas est celui
  // d'avant d.
  function placer(T, c, x, d) {
    const e = T.e;
    e.px[c] = x; e.pd[c] = d; e.vx[c] = 0; e.vd[c] = 0; e.jx[c] = 0; e.jd[c] = 0; e.dx[c] = 0; e.dd[c] = 100;
    e.ch[c] = 0; e.cs[c] = 0; e.cr[c] = 0; e.cu[c] = 0; e.sf[c] = 0; e.sr[c] = 0; e.rt[c] = 0; e.pp[c] = 0; e.tb[c] = 0;
    e.pq[c] = -1; e.pk[c] = 0;
    let s = 0;
    while (s + 1 < T.P.sas.length && T.P.sas[s + 1] <= d) s++;
    e.ss[c] = s; e.sx[c] = x;
  }
  // Première pièce du parcours qui répond au filtre.
  const trouver = (P, f) => P.pieces.find(f);

  // Saut : un fossé franchi d'un bond, sans raté ; atterrissage annoncé.
  {
    const T = course('duel', 'hangar'), e = T.e, f = trouver(T.P, (p) => p.s === 't' && p.a === O.HW);
    placer(T, 0, 0, f.d - f.b - 3000);
    T.pas([o(0, 1, 0, 100)]);
    for (let i = 0; i < 60 && e.pd[0] < f.d - f.b - 260; i++) T.pas();
    T.pas([o(0, 3)]);
    T.attendre(O.SAUT + 1);
    T.pas([o(0, 1, 0, 0)]);
    if (T.de(EV.SAUT, 0).length !== 1) probleme('saut', `${T.de(EV.SAUT, 0).length} saut(s) annoncé(s)`);
    else if (T.de(EV.RATE, 0).length) probleme('saut', 'le coureur tombe dans le fossé malgré le saut');
    else if (e.pd[0] < f.d + f.b + 300) probleme('saut', `le coureur n'a pas franchi le fossé (d = ${e.pd[0]}, bord ${f.d + f.b})`);
    else if (!T.de(EV.ATTERRIT, 0).length) probleme('saut', 'atterrissage non annoncé');
    else ok(`saut : un fossé de ${(2 * f.b / 1000).toFixed(1)} m franchi d'un bond de ${O.SAUT * 50} ms`);
  }

  // Chute dans le vide : raté de RATE ticks, puis retour au dernier sas franchi, protégé PROTEGE ticks.
  {
    const T = course('duel', 'hangar'), e = T.e;
    placer(T, 0, 0, T.P.sas[1] - 300);
    T.pas([o(0, 1, 0, 100)]);
    for (let i = 0; i < 120 && !T.de(EV.RATE, 0).length; i++) T.pas();
    const rate = T.de(EV.RATE, 0)[0], sas = T.de(EV.SAS, 0)[0];
    T.pas([o(0, 1, 0, 0)]);
    for (let i = 0; i < O.RATE + 4 && !T.de(EV.RETOUR, 0).length; i++) T.pas();
    const retour = T.de(EV.RETOUR, 0)[0];
    if (!sas || sas[4] !== 1) probleme('chute', `sas 1 non annoncé (${JSON.stringify(sas)})`);
    else if (!rate || rate[4] !== 1 || rate[5] !== 0) probleme('chute', `raté attendu dans le fossé (${JSON.stringify(rate)})`);
    else if (e.nrt[0] !== 1) probleme('chute', `ratés comptés : ${e.nrt[0]}`);
    else if (!retour || retour[1] - rate[1] !== O.RATE || retour[4] !== 1) probleme('chute', `retour ${JSON.stringify(retour)} après le raté du tick ${rate[1]}`);
    else if (e.pd[0] !== T.P.sas[1] + O.RETOUR || O.videSous(T.P, e.px[0], e.pd[0])) probleme('chute', `retour en (${e.px[0]}, ${e.pd[0]}), sas en ${T.P.sas[1]}`);
    else if (e.pp[0] - retour[1] !== O.PROTEGE) probleme('chute', `protection de ${e.pp[0] - retour[1]} ticks`);
    else ok(`chute : raté de ${(O.RATE / 20).toFixed(1)} s, retour au dernier sas franchi, protégé ${(O.PROTEGE / 20).toFixed(1)} s`);
  }

  // Rayon qui balaie le couloir : il fait rater un coureur immobile ; un saut au bon moment passe dessous.
  {
    const T = course('duel', 'labo'), e = T.e, r = trouver(T.P, (p) => p.s === 'r');
    while (Math.abs(O.rayonD(r, T.rel()) - r.d) < 2500) T.pas();
    placer(T, 0, 0, r.d);
    for (let i = 0; i < r.per + 4 && !T.de(EV.RATE, 0).length; i++) T.pas();
    const touche = T.de(EV.RATE, 0)[0];
    const U = course('duel', 'labo');
    while (Math.abs(O.rayonD(r, U.rel()) - r.d) < 2500) U.pas();
    placer(U, 0, 0, r.d);
    let saute = false;
    for (let i = 0; i < r.per && !saute; i++) {
      const dist = Math.abs(O.rayonD(r, U.rel()) - r.d), apres = Math.abs(O.rayonD(r, U.rel() + 1) - r.d);
      if (dist >= 450 && dist <= 800 && apres < dist) { U.pas([o(0, 3)]); saute = true; } else U.pas();
    }
    U.attendre(16);
    if (!touche || touche[4] !== 2) probleme('rayon', `coureur immobile non touché (${JSON.stringify(touche)})`);
    else if (!saute || U.de(EV.RATE, 0).length) probleme('rayon', `saut au passage du rayon : ${saute ? 'touché quand même' : 'jamais tenté'}`);
    else ok(`rayon balayant : il fait rater un coureur immobile ; un saut au bon moment passe dessous (aller-retour en ${(r.per / 20).toFixed(1)} s)`);
  }

  // Pylône : ses deux bras de rayon tournent et font rater qui reste dans leur cercle.
  {
    const T = course('duel', 'reacteur'), e = T.e, p = trouver(T.P, (q) => q.s === 'o' && q.x > 0);
    while (Math.abs(O.angle(p, T.rel()) - 1024) > 60) T.pas();
    placer(T, 0, p.x + 1800, p.d);
    for (let i = 0; i < 100 && !T.de(EV.RATE, 0).length; i++) T.pas();
    const touche = T.de(EV.RATE, 0)[0];
    const q = trouver(T.P, (m) => m.s === 'o' && m.x === -p.x && m.d === p.d);
    if (!touche || touche[4] !== 2) probleme('pylône', `coureur dans le cercle des bras non touché (${JSON.stringify(touche)})`);
    else if (!q || q.w !== -p.w || q.a0 !== (2048 - p.a0 + 4096) % 4096) probleme('pylône', 'le pylône d\'en face ne tourne pas en miroir');
    else ok(`pylônes : les bras font rater qui reste dans leur cercle (un tour en ${(4096 / p.w / 20).toFixed(1)} s, en miroir de chaque côté)`);
  }

  // Plaque électrifiée : elle grésille AVERT ticks, puis s'allume et fait rater qui est dessus.
  {
    const T = course('duel', 'portes'), e = T.e, p = trouver(T.P, (q) => q.s === 'e' && q.a === O.HW);
    while (((T.rel() + p.ph) % p.per + p.per) % p.per !== p.act + 4) T.pas();
    placer(T, 0, 0, p.d);
    for (let i = 0; i < p.per && !T.de(EV.RATE, 0).length; i++) T.pas();
    const touche = T.de(EV.RATE, 0)[0], rel = touche ? touche[1] - e.t0 : -1;
    if (!touche || touche[4] !== 3) probleme('plaque', `coureur sur la plaque non touché (${JSON.stringify(touche)})`);
    else if (!O.plaqueActive(p, rel) || O.plaqueActive(p, rel - 1)) probleme('plaque', `raté au tick ${rel}, hors de l'allumage`);
    else if (!O.plaqueAlerte(p, rel - 1) || !O.plaqueAlerte(p, rel - O.AVERT) || O.plaqueAlerte(p, rel - O.AVERT - 1)) probleme('plaque', 'la plaque ne grésille pas juste avant de s\'allumer');
    else ok(`plaques : elles grésillent ${O.AVERT * 50} ms puis s'allument ${(p.act / 20).toFixed(1)} s toutes les ${(p.per / 20).toFixed(1)} s ; qui est dessus rate`);
  }

  // Porte blindée : fermée, elle arrête ; ouverte, on passe.
  {
    const T = course('duel', 'portes'), e = T.e, p = trouver(T.P, (q) => q.s === 'p' && q.x === 0);
    while (((T.rel() + p.ph) % p.per + p.per) % p.per !== p.ouv + 1) T.pas();
    placer(T, 0, 0, p.d - p.b - 1500);
    T.pas([o(0, 1, 0, 100)]);
    T.attendre(20);
    const bloque = e.pd[0], ferme = !O.porteOuverte(p, T.rel() - 1);
    let passe = -1;
    for (let i = 0; i < 60 && passe < 0; i++) { T.pas(); if (e.pd[0] > p.d + p.b + O.PR) passe = i; }
    if (!ferme || bloque > p.d - p.b - O.PR + 5 || bloque < p.d - p.b - O.PR - 200) probleme('porte', `porte fermée : coureur en d = ${bloque} (porte en ${p.d - p.b})`);
    else if (passe < 0) probleme('porte', 'le coureur ne passe pas la porte ouverte');
    else ok(`portes blindées : fermées, elles arrêtent ; ouvertes (${(p.ouv / 20).toFixed(1)} s sur ${(p.per / 20).toFixed(1)}), on passe`);
  }

  // Zone sans gravité : au-dessus du trou, on flotte sans tomber ; on y glisse plus lentement et les sauts
  // durent plus longtemps.
  {
    const T = course('duel', 'soute'), e = T.e, g = trouver(T.P, (q) => q.s === 'g');
    const trou = trouver(T.P, (q) => q.s === 't' && q.d === g.d);
    placer(T, 0, -1200, trou.d - 1000);
    T.attendre(30);
    const tombe = T.de(EV.RATE, 0).length;
    T.pas([o(0, 3)]);
    const duree = e.sf[0] - T.de(EV.SAUT, 0)[0][1];
    T.attendre(O.SAUT_G + 6, [o(0, 1, 0, 100)]);
    let vmax = 0;
    for (let i = 0; i < 30; i++) { T.pas(); if (e.vd[0] > vmax) vmax = e.vd[0]; }
    if (!O.sansGravite(T.P, -1200, trou.d - 1000) || Math.abs(-1200 - trou.x) >= trou.a || Math.abs(1000) >= trou.b) probleme('apesanteur', 'point d\'essai mal choisi');
    else if (tombe || T.de(EV.RATE, 0).length) probleme('apesanteur', 'le coureur tombe dans la zone sans gravité');
    else if (duree !== O.SAUT_G) probleme('apesanteur', `saut de ${duree} ticks (${O.SAUT_G} attendus)`);
    else if (vmax > Math.trunc(O.VMAX * 80 / 100)) probleme('apesanteur', `vitesse ${vmax} sans gravité`);
    else ok(`apesanteur : on flotte au-dessus du trou sans tomber, on glisse à 80 % de sa vitesse, sauts de ${(O.SAUT_G / 20).toFixed(1)} s`);
  }

  // Ventilateurs : par rafales, ils poussent vers le vide du milieu, des deux côtés en miroir.
  {
    const T = course('duel', 'ventilation'), e = T.e, v = trouver(T.P, (q) => q.s === 'v' && q.x > 0);
    while (((T.rel() + v.ph) % v.per + v.per) % v.per !== 0) T.pas();
    placer(T, 0, 4000, v.d); placer(T, 1, -4000, v.d);
    T.attendre(6);
    const pousse = 4000 - e.px[0], miroir = e.px[0] + e.px[1];
    const U = course('duel', 'ventilation'), f = U.e;
    while (((U.rel() + v.ph) % v.per + v.per) % v.per !== v.act) U.pas();
    placer(U, 0, 4000, v.d);
    U.attendre(6);
    if (pousse < 150 || v.fx >= 0) probleme('ventilateurs', `poussée de ${pousse} en 6 ticks`);
    else if (Math.abs(miroir) > 2) probleme('ventilateurs', `poussées différentes à droite et à gauche (${e.px[0]}, ${e.px[1]})`);
    else if (f.px[0] !== 4000) probleme('ventilateurs', `un ventilateur à l'arrêt pousse (x = ${f.px[0]})`);
    else ok(`ventilateurs : par rafales de ${(v.act / 20).toFixed(1)} s, ils poussent vers le vide du milieu (${pousse} unités en 6 ticks), en miroir`);
  }

  // Dalle turbo : 160 % de la vitesse pendant TURBO ticks.
  {
    const T = course('duel', 'hangar'), e = T.e, u = trouver(T.P, (q) => q.s === 'u' && q.x === 0);
    placer(T, 0, 0, u.d - u.b - 1500);
    T.pas([o(0, 1, 0, 100)]);
    for (let i = 0; i < 40 && !T.de(EV.TURBO, 0).length; i++) T.pas();
    let vmax = 0;
    for (let i = 0; i < 14; i++) { T.pas(); if (e.vd[0] > vmax) vmax = e.vd[0]; }
    T.pas([o(0, 1, 0, 0)]);
    if (T.de(EV.TURBO, 0).length !== 1) probleme('turbo', `${T.de(EV.TURBO, 0).length} turbo(s) annoncé(s)`);
    else if (vmax < O.VMAX * 140 / 100) probleme('turbo', `vitesse ${vmax} sur la dalle (${O.VMAX} sans)`);
    else ok(`dalles turbo : ${vmax * 20 / 1000} m/s au lieu de ${O.VMAX * 20 / 1000} pendant ${(O.TURBO / 20).toFixed(1)} s après la dalle`);
  }

  // Charge : ruée de CHARGE_DUREE ticks, essoufflement, puis recharge de CHARGE_RECHARGE ticks.
  {
    const T = course('duel', 'hangar'), e = T.e;
    placer(T, 0, -3000, 2000);
    T.pas([o(0, 1, 100, 0), o(0, 2)]);
    const k0 = e.k, v1 = e.vx[0], duree = e.ch[0] - k0;
    T.attendre(O.CHARGE_DUREE);
    const souffle = O.vitesseMax(e, 0, e.k + 1, false);
    T.attendre(4, [o(0, 2)]);
    const tropTot = e.nb[0];
    while (e.k + 1 < k0 + O.CHARGE_RECHARGE) T.pas();
    T.pas([o(0, 2)]);
    if (duree !== O.CHARGE_DUREE || v1 < 400) probleme('charge', `ruée de ${duree} ticks à ${v1}`);
    else if (souffle !== Math.trunc(O.VMAX * 55 / 100)) probleme('charge', `vitesse de ${souffle} juste après la ruée (essoufflement attendu)`);
    else if (tropTot !== 1) probleme('charge', 'une deuxième charge part avant la recharge');
    else if (e.nb[0] !== 2 || T.de(EV.CHARGE, 0).length !== 2) probleme('charge', 'la charge ne revient pas après la recharge');
    else ok(`charge : ruée de ${O.CHARGE_DUREE * 50} ms, souffle court, recharge de ${O.CHARGE_RECHARGE / 20} s`);
  }

  // Coup d'épaule : culbute d'une seconde dans le sens de la charge, puis on se relève.
  {
    const T = course('duel', 'hangar'), e = T.e;
    placer(T, 0, -1000, 2000); placer(T, 1, 0, 2000);
    T.pas([o(0, 1, 100, 0), o(0, 2)]);
    for (let i = 0; i < 5 && !T.de(EV.CHOC).length; i++) T.pas();
    const choc = T.de(EV.CHOC)[0], k0 = choc ? choc[1] : 0, vx = e.vx[1];
    T.attendre(O.CULBUTE + 2);
    const debout = T.de(EV.DEBOUT, 1)[0];
    if (!choc || choc[3] !== 0 || choc[4] !== 1) probleme('coup d\'épaule', `choc ${JSON.stringify(choc)}`);
    else if (e.cu[1] - k0 !== O.CULBUTE || vx <= 0) probleme('coup d\'épaule', `culbute de ${e.cu[1] - k0} ticks, vitesse ${vx}`);
    else if (!debout || debout[1] !== k0 + O.CULBUTE) probleme('coup d\'épaule', `relevé ${JSON.stringify(debout)}`);
    else if (e.nh[0] !== 1) probleme('coup d\'épaule', `coups comptés : ${e.nh[0]}`);
    else ok(`coup d'épaule : culbute de ${O.CULBUTE / 20} s dans le sens de la charge, puis on se relève`);
  }

  // Deux charges de face : les deux culbutent. Un coureur qui vient de repartir du sas est protégé.
  {
    const T = course('duel', 'hangar'), e = T.e;
    placer(T, 0, -1000, 2000); placer(T, 1, 1000, 2000);
    T.pas([o(0, 1, 100, 0), o(0, 2), o(1, 1, -100, 0), o(1, 2)]);
    T.attendre(4);
    const double = T.de(EV.DOUBLE)[0];
    const U = course('duel', 'hangar'), f = U.e;
    placer(U, 0, -1000, 2000); placer(U, 1, 0, 2000);
    f.pp[1] = U.tick() + 40;
    U.pas([o(0, 1, 100, 0), o(0, 1, 0, 0), o(0, 2)]);
    U.attendre(4);
    if (!double || !O.enCulbute(e, 0, e.k) || !O.enCulbute(e, 1, e.k)) probleme('charges de face', `les deux ne culbutent pas (${JSON.stringify(double)})`);
    else if (!U.de(EV.PROTEGE).length || O.enCulbute(f, 1, f.k) || f.vx[0] >= 0) probleme('protection', 'la charge ne rebondit pas sur un coureur protégé');
    else ok('charges de face : les deux culbutent ; un coureur qui repart du sas est protégé (la charge rebondit)');
  }

  // Bousculé dans le vide : le raté compte pour celui qui a poussé.
  {
    const T = course('duel', 'hangar'), e = T.e, f = trouver(T.P, (p) => p.s === 't' && p.a === O.HW);
    placer(T, 1, 0, f.d - f.b - 250); placer(T, 0, 0, f.d - f.b - 1150);
    T.pas([o(0, 1, 0, 100), o(0, 1, 0, 0), o(0, 2)]);
    for (let i = 0; i < 20 && !T.de(EV.RATE, 1).length; i++) T.pas();
    const rate = T.de(EV.RATE, 1)[0];
    if (!T.de(EV.CHOC).length) probleme('poussée', 'pas de choc');
    else if (!rate || rate[4] !== 1 || rate[5] !== 1) probleme('poussée', `raté ${JSON.stringify(rate)} (pousseur 0 attendu)`);
    else if (e.nf[0] !== 1 || T.de(EV.RATE, 0).length) probleme('poussée', `chutes provoquées : ${e.nf[0]}`);
    else ok('poussée : un coureur bousculé dans le vide est compté pour celui qui l\'a poussé');
  }

  // Arrivée : places dans l'ordre ; la manche finit 15 s après le premier, ou 1,5 s après le dernier.
  {
    const T = course('duel', 'hangar'), e = T.e;
    placer(T, 0, 0, T.P.long - 700);
    T.pas([o(0, 1, 0, 100)]);
    for (let i = 0; i < 20 && !T.de(EV.ARRIVEE).length; i++) T.pas();
    const a1 = T.de(EV.ARRIVEE)[0];
    while (e.ph === 1 && e.k < a1[1] + O.APRES_PREMIER + 5) T.pas();
    const fin1 = T.de(EV.FIN_MANCHE)[0];
    const U = course('duel', 'hangar'), f = U.e;
    placer(U, 0, 0, U.P.long - 700); placer(U, 1, 2500, U.P.long - 1700);
    U.pas([o(0, 1, 0, 100), o(1, 1, 0, 100)]);
    for (let i = 0; i < 40 && U.de(EV.ARRIVEE).length < 2; i++) U.pas();
    const [b1, b2] = U.de(EV.ARRIVEE);
    while (f.ph === 1 && f.k < b2[1] + O.APRES_PREMIER) U.pas();
    const fin2 = U.de(EV.FIN_MANCHE)[0];
    if (!a1 || a1[3] !== 0 || a1[4] !== 1) probleme('arrivée', `arrivée ${JSON.stringify(a1)}`);
    else if (!fin1 || fin1[1] !== a1[1] + O.APRES_PREMIER) probleme('arrivée', `fin de manche au tick ${fin1 && fin1[1]}, premier arrivé au tick ${a1[1]}`);
    else if (!b1 || !b2 || b1[3] !== 0 || b1[4] !== 1 || b2[3] !== 1 || b2[4] !== 2) probleme('arrivée', `places ${JSON.stringify([b1, b2])}`);
    else if (!fin2 || fin2[1] !== b2[1] + 30) probleme('arrivée', `tous arrivés : fin au tick ${fin2 && fin2[1]} (dernier au tick ${b2[1]})`);
    else if (f.rp[f.eq[0]] !== O.RANG_POINTS || f.rp[f.eq[1]] !== 0 || f.pt[f.eq[0]] !== O.RANG_POINTS) probleme('arrivée', `trophées ${f.rp.slice(0, 2)}`);
    else ok(`arrivée : places dans l'ordre, fin ${O.APRES_PREMIER / 20} s après le premier ou 1,5 s après le dernier, ${O.RANG_POINTS} trophées par équipe battue`);
  }

  // En équipes, les places des coéquipiers s'additionnent (les coureurs non arrivés sont rangés par avancée).
  {
    const T = course('equipes', 'hangar'), e = T.e;
    const ordre = [0, 1, 2, 4, 5, 6, 7, 3];  // du premier au dernier
    ordre.forEach((c, i) => placer(T, c, -5000 + c * 1400, 5200 - i * 500));
    e.tE = T.tick();
    T.pas();
    const places = e.pl.slice(0, 8).join(',');
    if (places !== '1,2,3,8,4,5,6,7') probleme('équipes', `places ${places}`);
    else if (e.rb[0] !== 14 || e.rb[1] !== 22) probleme('équipes', `sommes des places ${e.rb[0]} et ${e.rb[1]}`);
    else if (e.rp[0] !== O.RANG_POINTS || e.rp[1] !== 0) probleme('équipes', `trophées ${e.rp[0]} et ${e.rp[1]}`);
    else ok('équipes : les places des coéquipiers s\'additionnent, la plus petite somme gagne la manche');
  }

  // Parcours : les deux moitiés du couloir identiques (sol, vide, murs, gravité, turbo ; obstacles qui bougent
  // en miroir) ; huit couloirs de départ libres et symétriques.
  {
    const defauts = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const P = O.piste(ca), nom = O.CARTES[ca];
      let ecart = null;
      for (let d = O.FOND_D; d < P.fin && !ecart; d += 230) {
        for (let x = 115; x < O.HW && !ecart; x += 230) {
          if (O.videSous(P, x, d) !== O.videSous(P, -x, d)) ecart = `vide en (±${x}, ${d})`;
          else if (O.solideFixe(P, x, d, O.PR) !== O.solideFixe(P, -x, d, O.PR)) ecart = `mur en (±${x}, ${d})`;
          else if (O.sansGravite(P, x, d) !== O.sansGravite(P, -x, d)) ecart = `gravité en (±${x}, ${d})`;
        }
      }
      for (const p of P.pieces) {
        if (ecart || !p.x) continue;
        const q = P.pieces.find((m) => m.s === p.s && m.x === -p.x && m.d === p.d && m.a === p.a && m.b === p.b);
        if (!q) ecart = `pièce ${p.s} en (${p.x}, ${p.d}) sans miroir`;
        else if (['p', 'e', 'v'].includes(p.s) && (q.per !== p.per || q.ph !== p.ph || (q.ouv || q.act) !== (p.ouv || p.act))) ecart = `rythme de la pièce ${p.s} en (${p.x}, ${p.d})`;
        else if (p.s === 'v' && q.fx !== -p.fx) ecart = `ventilateur en (${p.x}, ${p.d})`;
        else if (p.s === 'o' && (q.w !== -p.w || q.a0 !== (2048 - p.a0 + 4096) % 4096)) ecart = `pylône en (${p.x}, ${p.d})`;
      }
      if (ecart) defauts.push(`${nom} : ${ecart}`);
      for (const n of [2, 4, 8]) {
        for (let i = 0; i < n; i++) {
          const x = -O.HW + Math.trunc((2 * i + 1) * O.HW / n), y = -O.HW + Math.trunc((2 * (n - 1 - i) + 1) * O.HW / n);
          if (x !== -y) defauts.push(`${nom} : couloirs de départ à ${n} non symétriques`);
          if (O.videSous(P, x, O.DEPART_D, -O.PR) || O.solideFixe(P, x, O.DEPART_D, O.PR + 40)) defauts.push(`${nom} : départ ${i + 1} sur ${n} coincé`);
        }
      }
      if (P.sas.length < 4) defauts.push(`${nom} : ${P.sas.length - 1} sas seulement`);
    }
    if (defauts.length) probleme('parcours', defauts.join(' ; '));
    else ok(`parcours : ${O.CARTES.length} parcours symétriques (sol, vide, murs, gravité, obstacles qui bougent en miroir), départs libres et symétriques, longueur ${O.CARTES.map((c, i) => Math.round(O.piste(i).long / 1000)).join(', ')} m`);
  }

  // Départs équitables : un robot très fort seul met à peu près le même temps depuis chacun des huit couloirs
  // (temps médian de 5 courses : un raté de temps en temps ne compte pas).
  {
    const defauts = [];
    let pire = 0;
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      const med = [];
      for (let i = 0; i < 8; i++) {
        const ts = [];
        for (let g = 0; g < 5; g++) {
          const s = new TR.Simulation(sim, 7000 + ca * 100 + i * 10 + g, { mode: 'duel', carte: O.CARTES[ca], camps: 2, ctl: [3, 0] }), e = s.etat;
          const x = -O.HW + Math.trunc((2 * i + 1) * O.HW / 8);
          e.px[0] = x; e.sx[0] = x; e.px[1] = -O.HW + O.PR + 20; e.pd[1] = O.FOND_D + O.PR + 20;
          while (e.ph !== 1) s.avancer([]);
          e.tE = 1e9;
          while (!e.ar[0] && e.k - e.t0 < 3000) s.avancer([]);
          if (!e.ar[0]) defauts.push(`${O.CARTES[ca]}, couloir ${i + 1} : jamais arrivé`);
          ts.push(e.ar[0] ? e.ar[0] - e.t0 : 3000);
        }
        med.push(ts.sort((a, b) => a - b)[2]);
      }
      const ecart = Math.max(...med) / Math.min(...med) - 1;
      if (ecart > pire) pire = ecart;
      if (ecart > 0.10) defauts.push(`${O.CARTES[ca]} : temps médian par couloir ${med.map((v) => (v / 20).toFixed(1)).join(', ')} s`);
    }
    if (defauts.length) probleme('départs', defauts.join(' ; '));
    else ok(`départs : depuis chacun des huit couloirs, un robot très fort met le même temps à ${Math.round(pire * 100)} % près`);
  }

  // Robots jamais coincés : sur chaque parcours, à huit, tous les robots finissent par arriver (la fin de
  // manche est repoussée tant qu'il en reste) ; durée de la manche en ligne.
  {
    const defauts = [], premiers = [], derniers = [];
    for (let ca = 0; ca < O.CARTES.length; ca++) {
      for (const ctl of [1, 2, 3]) {
        const s = new TR.Simulation(sim, 900 + ca * 7 + ctl, { mode: 'chacun8', carte: O.CARTES[ca], camps: 8, ctl: new Array(8).fill(ctl) }), e = s.etat;
        while (e.ph !== 1) s.avancer([]);
        const t0 = e.t0;
        while (e.ph === 1 && e.k - t0 < 4000) {
          s.avancer([]);
          let reste = 0;
          for (let c = 0; c < 8; c++) if (!e.ar[c]) reste++;
          if (reste && e.ph === 1) e.tE = 1e9;
        }
        const bloques = [];
        for (let c = 0; c < 8; c++) if (!e.ar[c]) bloques.push(`${c} en d = ${e.pd[c]}`);
        if (bloques.length) defauts.push(`${O.CARTES[ca]}, niveau ${ctl} : ${bloques.join(', ')}`);
        else if (ctl === 2) {
          const ar = e.ar.slice(0, 8).map((v) => v - t0);
          premiers.push(Math.min(...ar)); derniers.push(Math.max(...ar));
        }
      }
    }
    const s = (l) => `${(Math.min(...l) / 20).toFixed(0)} à ${(Math.max(...l) / 20).toFixed(0)} s`;
    if (defauts.length) probleme('robots coincés', defauts.join(' ; '));
    else if (Math.min(...premiers) < 25 * 20 || Math.max(...premiers) > 60 * 20) probleme('durée', `premier arrivé (robots moyens) : ${s(premiers)}`);
    else ok(`robots : jamais coincés (8 parcours × 3 niveaux, tous arrivent) ; robots moyens à huit : premier arrivé en ${s(premiers)}, dernier en ${s(derniers)}`);
  }

  // Conduits : raccourcis risqués que certains robots prennent, d'autres non.
  {
    let dedans = 0, autour = 0;
    for (const carte of ['reacteur', 'ventilation', 'pont']) {
      const P = O.piste(CA(carte)), cs = P.pieces.filter((p) => p.s === 'c');
      for (let g = 0; g < 2; g++) {
        const s = new TR.Simulation(sim, 50 + g, { mode: 'chacun8', carte, camps: 8, ctl: new Array(8).fill(2) }), e = s.etat;
        const vu = new Array(8).fill(0);
        while (!s.resultat && e.man === 0 && s.k() < 4000) {
          s.avancer([]);
          if (e.ph !== 1) continue;
          for (let c = 0; c < 8; c++) for (const p of cs) if (Math.abs(e.px[c] - p.x) < p.a && Math.abs(e.pd[c] - p.d) < p.b - 800) vu[c] = 1;
        }
        for (let c = 0; c < 8; c++) if (vu[c]) dedans++; else autour++;
      }
    }
    if (!dedans || !autour) probleme('conduits', `${dedans} passages par les conduits, ${autour} par les côtés`);
    else ok(`conduits : raccourcis pris par ${dedans} robots moyens sur ${dedans + autour}, les autres contournent`);
  }

  // Robots : jamais d'exception (le moteur les avalerait : le robot resterait planté), ordres valides.
  {
    const defauts = [];
    for (const [mode, n] of [['chacun8', 8], ['duos', 8], ['duel', 2]]) {
      const s = new TR.Simulation(sim, 77, { mode, camps: n, ctl: new Array(n).fill(3) }), e = s.etat;
      while (!s.resultat && s.k() < 12000 && defauts.length < 3) {
        s.avancer([]);
        if (e.k % 5) continue;
        for (let c = 0; c < n; c++) {
          const copie = structuredClone(e);
          try {
            const l = sim.bot(copie, c, 3, TR.aleaDe(copie)) || [];
            if (l.length > 8) defauts.push(`${mode} : ${l.length} ordres`);
            for (const x of l) if (!sim.valide(copie, c, x)) defauts.push(`${mode} : ordre refusé ${JSON.stringify(x)}`);
          } catch (err) { defauts.push(`${mode} : ${err.message}`); }
        }
      }
    }
    if (defauts.length) probleme('robots', defauts.slice(0, 3).join(' ; '));
    else ok('robots : aucune exception, ordres toujours valides');
  }

  // Équité : entre robots de même force, chaque équipe gagne à son tour.
  for (const [mode, parties] of [['duel', 40], ['chacun4', 40], ['chacun8', 40], ['equipes', 40]]) {
    const n = sim.modes[mode].equipes.length, gains = [];
    let nuls = 0;
    for (let g = 1; g <= parties; g++) {
      const s = new TR.Simulation(sim, g * 104729, { mode, camps: n, ctl: new Array(n).fill(2) });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      const r = s.resultat.gagnant;
      if (r < 0) nuls++; else gains[r] = (gains[r] || 0) + 1;
    }
    const nt = Math.max(...sim.modes[mode].equipes) + 1, juste = (parties - nuls) / nt;
    const liste = Array.from({ length: nt }, (_, t) => gains[t] || 0), max = Math.max(...liste);
    if (max > juste * 2.2) probleme(`équité (${mode})`, `victoires ${liste.join(', ')} sur ${parties}`);
    else ok(`équité (${mode}) : victoires ${liste.join(', ')} sur ${parties} (nuls ${nuls})`);
  }

  // Robots : les forts battent les faibles.
  for (const [a, b, min] of [[3, 1, 54], [3, 2, 45], [2, 1, 45]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('robots', `le robot ${nom[a]} ne gagne que ${g} duels sur 60 contre le ${nom[b]}`);
    else ok(`robots : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 60`);
  }

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort).
  {
    const durs = [], essais = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      let gagnes = 0, g = 0;
      while (g < 20 && !gagnes) {
        g++;
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
      }
      essais.push(g);
      if (!gagnes) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok(`carrière : chaque niveau est gagné par le robot le plus fort (essais : ${essais.join(' ')})`);
  }
}
