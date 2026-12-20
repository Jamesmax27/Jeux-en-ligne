// Tartes Volantes : règles du jeu vérifiées sur la simulation (appelé par scripts/tester-jeux-de-fete.mjs).
// La plupart des essais préparent une cuisine où tous les marmitons sont de vrais joueurs immobiles, sans
// machine qui s'allume ni fin de manche, placent les marmitons et lancent les projectiles à la main, puis
// font avancer le temps (avec de vrais ordres : courir, lever la poêle). Les derniers font jouer des robots :
// cuisines, déplacements, équité, forces, carrière.
export default async function essais({ TR, sim, ok, probleme }) {
  const O = sim.outils, EV = O.EV;

  // Une cuisine en pleine manche, sans machine allumée ni chrono ; les marmitons rangés dans les coins.
  function cuisine(mode, carte = 'salle') {
    const n = sim.modes[mode].equipes.length;
    const s = new TR.Simulation(sim, 4242, { mode, carte, camps: n, ctl: new Array(n).fill(0) });
    while (s.etat.ph !== 1) s.avancer([]);
    const e = s.etat;
    e.tE = 1e9; e.vt = 1e9;
    for (let m = 0; m < e.ma.length; m++) e.ma[m] = 0;
    for (let c = 0; c < e.nc; c++) placer(e, c, ...coin(e, c));
    return s;
  }
  // Un coin libre pour le marmiton c (sur un cercle à 85 % du demi-côté, chacun le sien).
  function coin(e, c) {
    for (let i = 0; i < 64; i++) {
      const d = (8 + c * 8 + i) % 64, r = Math.trunc(e.HS * 85 / 100);
      const x = Math.trunc(TR.cosinus(d) * r / 1024), y = Math.trunc(TR.sinus(d) * r / 1024);
      if (O.libre(e, x, y, O.PR + 50)) return [x, y];
    }
    return [0, 0];
  }
  function placer(e, c, x, y) { e.px[c] = x; e.py[c] = y; e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; }
  function regarder(e, c, dx, dy) { e.dx[c] = dx; e.dy[c] = dy; }
  // Un projectile en ligne droite lancé à la main (o : renvoyeur, −1 : une machine).
  function lancer(e, sorte, x, y, vx, vy, o = -1) {
    e.qi.push(e.nqi++); e.qk.push(sorte); e.qx.push(x); e.qy.push(y); e.qvx.push(vx); e.qvy.push(vy); e.qo.push(o); e.qn.push(o >= 0 ? 1 : 0);
    e.q0.push(tick(e)); e.q1.push(0); e.qsx.push(x); e.qsy.push(y); e.qtx.push(x); e.qty.push(y);
  }
  // Une tarte en cloche qui tombe en (x, y) dans t ticks.
  function lancerTarte(e, x, y, t) {
    e.qi.push(e.nqi++); e.qk.push(O.TARTE); e.qx.push(x); e.qy.push(y - 6000); e.qvx.push(0); e.qvy.push(0); e.qo.push(-1); e.qn.push(0);
    e.q0.push(tick(e)); e.q1.push(tick(e) + t); e.qsx.push(x); e.qsy.push(y - 6000); e.qtx.push(x); e.qty.push(y);
  }
  let seq = 0;
  const o = (camp, ...ordre) => [camp, ++seq, ...ordre];
  function attendre(s, n, ordres = []) { s.avancer(ordres); for (let i = 1; i < n; i++) s.avancer([]); }
  function jusqua(s, cond, max = 200) { for (let i = 0; i < max && !cond(); i++) s.avancer([]); return cond(); }
  const evenements = (e, type) => e.ev.filter((v) => v[2] === type);
  const tick = (e) => e.k + 1;
  const POELE = [2];
  // Une seule machine s'allume (sur le marmiton 0, le 1 étant déjà visé), puis tire.
  function unTir(s) {
    const e = s.etat;
    e.cy = 2; e.vt = tick(e);
    jusqua(s, () => evenements(e, EV.ALLUME).length > 0, 20);
    e.vt = 1e9;
    jusqua(s, () => evenements(e, EV.TIR).length > 0, 30);
  }

  // Toque perdue : un projectile reçu fait tomber une toque, puis le marmiton est à l'abri ABRI ticks (un
  // projectile le traverse) ; ensuite il peut de nouveau être touché.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0);
    lancer(e, O.TOMATE, -3000, 0, O.TOMATE_VIT, 0);
    jusqua(s, () => e.to[0] < 3, 20);
    const touche = evenements(e, EV.TOUCHE)[0], k1 = touche ? touche[1] : -1, abri = e.im[0] - k1;
    attendre(s, 3);
    lancer(e, O.TOMATE, e.px[0] - 3000, e.py[0], O.TOMATE_VIT, 0);
    attendre(s, 12);
    const traverse = e.to[0];
    jusqua(s, () => tick(e) >= e.im[0], 60);
    lancer(e, O.TOMATE, e.px[0] - 3000, e.py[0], O.TOMATE_VIT, 0);
    jusqua(s, () => e.to[0] < 2, 20);
    if (!touche || touche[3] !== 0 || touche[4] !== -1 || touche[5] !== O.TOMATE) probleme('toque', `touche ${JSON.stringify(touche)}`);
    else if (abri !== O.ABRI) probleme('toque', `à l'abri ${abri} ticks (${O.ABRI} attendus)`);
    else if (traverse !== 2) probleme('toque', `touché pendant qu'il était à l'abri (toques ${traverse})`);
    else if (e.to[0] !== 1) probleme('toque', `pas touché après l'abri (toques ${e.to[0]})`);
    else ok(`toque : un projectile fait tomber une toque, puis ${O.ABRI / 20} s à l'abri (on le traverse), puis de nouveau touché`);
  }

  // Un projectile rapide ne traverse jamais un marmiton (petits bonds) : touché dès que les cercles se touchent.
  {
    const rates = [];
    for (const v of [O.TOMATE_VIT, 720]) {
      for (const dec of [0, 250, 400, 400 + O.TOMATE_R - 30]) {
        for (const depart of [-3000, -3131, -3333, -3557]) {
          const s = cuisine('duel'), e = s.etat;
          placer(e, 0, 0, 0);
          lancer(e, O.TOMATE, depart, dec, v, 0);
          attendre(s, 12);
          if (e.to[0] !== 2) rates.push(`vitesse ${v}, décalage ${dec}, départ ${depart}`);
        }
      }
    }
    if (rates.length) probleme('petits bonds', `projectile passé au travers : ${rates.join(' ; ')}`);
    else ok('petits bonds : un projectile rapide touche toujours le marmiton qu\'il effleure, jamais il ne le traverse');
  }

  // Sans toque : sonné KO ticks, puis au bord (spectateur), où plus rien ne le touche ; la dernière équipe
  // debout gagne la manche FIN_DELAI ticks plus tard.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0); placer(e, 1, 0, -4000);
    e.to[0] = 1;
    lancer(e, O.TOMATE, -3000, 0, O.TOMATE_VIT, 0);
    jusqua(s, () => e.to[0] === 0, 20);
    const elim = evenements(e, EV.ELIMINE)[0], k1 = elim ? elim[1] : -1;
    const sonne = e.vi[0] === O.V_KO, equipe = e.bt[e.eq[0]];
    jusqua(s, () => e.vi[0] === O.V_BORD, 60);
    const kb = tick(e) - 1;
    const x = e.px[0], y = e.py[0];
    lancer(e, O.TOMATE, x - 3000, y, O.TOMATE_VIT, 0);
    jusqua(s, () => e.ph !== 1, 120);
    const fin = tick(e) - 1;
    if (!elim || elim[3] !== 0 || !sonne || equipe !== 0) probleme('élimination', `élimination ${JSON.stringify(elim)}, sonné ${sonne}, équipe ${equipe}`);
    else if (kb - k1 !== O.KO) probleme('élimination', `au bord ${kb - k1} ticks après (${O.KO} attendus)`);
    else if (evenements(e, EV.TOUCHE).length > 1) probleme('élimination', 'un spectateur a encore été touché');
    else if (fin - k1 !== O.FIN_DELAI) probleme('élimination', `manche finie ${fin - k1} ticks après la dernière élimination (${O.FIN_DELAI} attendus)`);
    else if (e.rp[e.eq[1]] !== O.RANG_POINTS || e.rp[e.eq[0]] !== 0) probleme('élimination', `trophées ${e.rp.slice(0, 2)}`);
    else ok(`élimination : sans toque, sonné ${O.KO / 20} s puis au bord, intouchable ; le dernier debout gagne la manche ${O.FIN_DELAI / 20} s plus tard`);
  }

  // Au chrono : le plus de toques passe devant ; à toques égales, l'équipe éliminée le plus tard, puis celle qui
  // a gardé ses toques le plus longtemps ; égalité parfaite : même rang.
  {
    const s = cuisine('chacun4'), e = s.etat;
    e.to[0] = 3; e.to[1] = 2; e.to[2] = 2; e.to[3] = 1;
    e.tg[0] = 100; e.tg[1] = 50; e.tg[2] = 60; e.tg[3] = 10;
    e.tE = tick(e);
    s.avancer([]);
    const rp1 = e.rp.slice(0, 4).join(',');
    const s2 = cuisine('chacun4'), e2 = s2.etat;
    e2.to[0] = 1; e2.to[1] = 1;
    for (const c of [3, 2]) {
      placer(e2, c, 0, c === 3 ? 0 : 2000); e2.to[c] = 1;
      lancer(e2, O.TOMATE, -3000, e2.py[c], O.TOMATE_VIT, 0);
      jusqua(s2, () => e2.to[c] === 0, 20);
      attendre(s2, 5);
    }
    e2.tg[0] = 500; e2.tg[1] = 500;
    e2.tE = tick(e2);
    s2.avancer([]);
    const rp2 = e2.rp.slice(0, 4).join(',');
    if (rp1 !== '6,2,4,0') probleme('chrono', `toques 3, 2, 2, 1 : trophées ${rp1} (6, 2, 4, 0 attendus)`);
    else if (rp2 !== '4,4,2,0') probleme('chrono', `égalité parfaite et éliminés l'un après l'autre : trophées ${rp2} (4, 4, 2, 0 attendus)`);
    else ok('chrono : le plus de toques devant, puis l\'éliminé le plus tard, puis le temps passé avec ses toques ; égalité parfaite au même rang');
  }

  // Annonce : une machine s'allume ANNONCE ticks avant de tirer, déjà tournée vers le point visé (là où sera la
  // cible si elle continue de courir), jamais tout près d'elle ; elle tire sur ce point quoi qu'il arrive.
  {
    const defauts = [];
    for (const [sorte, fl] of [[O.TOMATE, O.F_TOMATE], [O.POIS, O.F_POIS], [O.TARTE, O.F_TARTE]]) {
      const s = cuisine('duel', 'comptoirs'), e = s.etat;
      placer(e, 0, -2000, 0); placer(e, 1, 4000, 4000);
      e.fl = fl; e.cy = 2; e.vt = tick(e);
      attendre(s, 1, [o(0, 1, 100, 0)]);
      jusqua(s, () => evenements(e, EV.ALLUME).length > 0, 20);
      const al = evenements(e, EV.ALLUME)[0];
      if (!al) { defauts.push(`sorte ${sorte} : aucune machine allumée`); continue; }
      const m = al[3], vise = [e.mtx[m], e.mty[m]], ici = [e.px[0], e.py[0]];
      const dist = Math.hypot(e.mx[m] - e.px[0], e.my[m] - e.py[0]);
      e.vt = 1e9;
      jusqua(s, () => evenements(e, EV.TIR).length > 0, 30);
      const tir = evenements(e, EV.TIR)[0];
      if (al[4] !== sorte || al[5] !== 0 || e.mk[m] !== sorte) defauts.push(`sorte ${sorte} : allumage ${JSON.stringify(al)}`);
      else if (!tir || tir[3] !== m || tir[1] - al[1] !== O.ANNONCE) defauts.push(`sorte ${sorte} : tir ${JSON.stringify(tir)} après l'allumage ${al[1]}`);
      else if (!(vise[0] > ici[0] + 300)) defauts.push(`sorte ${sorte} : point visé ${vise} pas devant le marmiton qui court (${ici})`);
      else if (dist < O.TIR_MIN) defauts.push(`sorte ${sorte} : machine à ${Math.round(dist)} de sa cible`);
    }
    if (defauts.length) probleme('annonce', defauts.join(' ; '));
    else ok(`annonce : chaque machine s'allume ${O.ANNONCE * 50} ms avant de tirer, vise devant un marmiton qui court, jamais à moins de ${O.TIR_MIN / 1000} m`);
  }

  // Tarte en cloche : vol de TARTE_MIN à TARTE_MAX ticks, chute au point visé ; elle éclabousse qui a le centre à
  // moins de TARTE_RAYON, pas plus loin ; elle passe par-dessus les meubles mais s'écrase si elle tombe dessus.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0); placer(e, 1, O.TARTE_RAYON + 60, 0);
    e.fl = O.F_TARTE;
    unTir(s);
    const i = e.qk.indexOf(O.TARTE), vol = i >= 0 ? e.q1[i] - e.q0[i] : -1, chute = i >= 0 ? [e.qtx[i], e.qty[i]] : null;
    jusqua(s, () => e.qi.length === 0, 60);
    // Jarre de la grande salle : un marmiton à côté, à moins de TARTE_RAYON du point de chute.
    const s2 = cuisine('duel', 'salle'), e2 = s2.etat;
    const bx = e2.ob[1], by = e2.ob[2];
    placer(e2, 0, bx, by + e2.ob[3] + O.PR + 20);
    lancerTarte(e2, bx, by, 20);
    attendre(s2, 22);
    const ecrase = evenements(e2, EV.ECRASE).find((v) => v[5] === O.TARTE + 8);
    if (vol < 16 || vol > 36) probleme('tarte', `vol de ${vol} ticks`);
    else if (!chute || chute[0] !== 0 || chute[1] !== 0) probleme('tarte', `chute en ${chute} (marmiton immobile en 0, 0)`);
    else if (e.to[0] !== 2 || e.to[1] !== 3) probleme('tarte', `toques après la chute : ${e.to[0]} et ${e.to[1]}`);
    else if (e2.ob[3] + O.PR + 20 >= O.TARTE_RAYON) probleme('tarte', 'essai mal préparé (marmiton trop loin de la jarre)');
    else if (!ecrase || e2.to[0] !== 3) probleme('tarte', `tarte tombée sur un meuble : ${JSON.stringify(ecrase)}, toques ${e2.to[0]}`);
    else ok(`tarte : vol de ${(vol / 20).toFixed(1)} s, chute au point visé, éclabousse à ${O.TARTE_RAYON / 1000} m et pas plus loin, s'écrase sur un meuble`);
  }

  // Tomates et petits pois s'écrasent sur les meubles : on s'abrite derrière.
  {
    const s = cuisine('duel', 'fourneaux'), e = s.etat;
    const bx = e.ob[1], by = e.ob[2], bb = e.ob[4];
    placer(e, 0, bx, by + bb + O.PR + 100);
    lancer(e, O.TOMATE, bx, 0, 0, O.TOMATE_VIT);
    lancer(e, O.POIS, bx + 120, 0, 0, O.POIS_VIT);
    attendre(s, 20);
    const ecrases = evenements(e, EV.ECRASE).filter((v) => v[5] === O.TOMATE + 8 || v[5] === O.POIS + 8).length;
    if (ecrases !== 2 || e.to[0] !== 3) probleme('abri derrière un meuble', `${ecrases} écrasés sur le meuble, toques ${e.to[0]}`);
    else ok('abri derrière un meuble : tomates et petits pois s\'écrasent sur les meubles');
  }

  // Petits pois : un éventail de POIS_NB pois, le pois du milieu droit sur le point visé.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0);
    e.fl = O.F_POIS;
    unTir(s);
    const tir = evenements(e, EV.TIR)[0], m = tir ? tir[3] : -1;
    const angles = [];
    for (let i = 0; i < e.qi.length; i++) if (e.qk[i] === O.POIS) angles.push(Math.atan2(e.qvy[i], e.qvx[i]));
    angles.sort((a, b) => a - b);
    const vise = m >= 0 ? Math.atan2(e.mty[m] - e.my[m], e.mtx[m] - e.mx[m]) : 0;
    const ecart = angles.length ? (angles[angles.length - 1] - angles[0]) * 64 / (2 * Math.PI) : 0;
    const milieu = angles.length === O.POIS_NB ? angles[(O.POIS_NB - 1) >> 1] : 99;
    if (angles.length !== O.POIS_NB) probleme('petits pois', `${angles.length} pois`);
    else if (Math.abs(ecart - (O.POIS_NB - 1) * O.POIS_ECART) > 0.6) probleme('petits pois', `éventail de ${ecart.toFixed(1)} directions sur 64`);
    else if (Math.abs(milieu - vise) > 0.03) probleme('petits pois', 'le pois du milieu ne va pas au point visé');
    else ok(`petits pois : éventail de ${O.POIS_NB} pois sur ${Math.round(ecart * 360 / 64)}°, celui du milieu au point visé`);
  }

  // Poêle : levée POELE ticks (celui de l'appui compris), recharge de POELE_RECHARGE ticks comptée depuis l'appui.
  {
    const s = cuisine('duel'), e = s.etat;
    attendre(s, 1, [o(0, ...POELE)]);
    const k0 = e.pk[0], leve = [];
    for (let k = k0 - 1; k <= k0 + O.POELE; k++) leve.push(O.poeleLevee(e, 0, k) ? 1 : 0);
    attendre(s, 3, [o(0, ...POELE)]);
    const tropTot = e.np[0];
    jusqua(s, () => tick(e) >= k0 + O.POELE_RECHARGE, 80);
    attendre(s, 1, [o(0, ...POELE)]);
    if (leve.join('') !== '0' + '1'.repeat(O.POELE) + '0') probleme('poêle', `levée : ${leve.join('')}`);
    else if (tropTot !== 1) probleme('poêle', 'levée de nouveau avant la recharge');
    else if (e.np[0] !== 2 || e.pk[0] !== k0 + O.POELE_RECHARGE) probleme('poêle', `après la recharge : ${e.np[0]} appuis, levée au tick ${e.pk[0] - k0}`);
    else ok(`poêle : levée ${O.POELE * 50} ms, de nouveau prête ${O.POELE_RECHARGE / 20} s après l'appui`);
  }

  // Renvoi : la poêle levée renvoie le projectile vers l'adversaire le plus proche dans l'axe du regard (pas vers
  // un plus proche placé derrière) ; s'il le touche, la toque est comptée pour le renvoyeur.
  {
    const s = cuisine('chacun4'), e = s.etat;
    placer(e, 0, 0, 0); regarder(e, 0, 100, 0);
    placer(e, 1, 5000, 300); placer(e, 2, -1500, -1500); placer(e, 3, 400, 5000);
    lancer(e, O.TOMATE, 0, -3000, 0, O.TOMATE_VIT);
    attendre(s, 1, [o(0, ...POELE)]);
    jusqua(s, () => evenements(e, EV.RENVOI).length > 0, 10);
    const r = evenements(e, EV.RENVOI)[0], i = e.qi.length - 1;
    const v = i >= 0 ? Math.hypot(e.qvx[i], e.qvy[i]) : 0;
    jusqua(s, () => evenements(e, EV.TOUCHE).length > 0, 30);
    const t = evenements(e, EV.TOUCHE)[0];
    if (!r || r[3] !== 0 || r[5] !== 1) probleme('renvoi', `renvoi ${JSON.stringify(r)} (vers le marmiton 1 attendu)`);
    else if (e.to[0] !== 3 || e.nr[0] !== 1) probleme('renvoi', `renvoyeur : toques ${e.to[0]}, renvois ${e.nr[0]}`);
    else if (Math.abs(v - 560) > 6) probleme('renvoi', `vitesse du renvoi ${Math.round(v)}`);
    else if (!t || t[3] !== 1 || t[4] !== 0 || e.nh[0] !== 1 || e.to[1] !== 2) probleme('renvoi', `touche ${JSON.stringify(t)}, toques prises ${e.nh[0]}`);
    else ok('renvoi : la poêle renvoie vers l\'adversaire le plus proche devant soi, la toque est comptée pour le renvoyeur');
  }

  // Renvoi sans adversaire à moins de 60° : celui à moins de 120°, sinon tout droit dans l'axe du regard.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0); regarder(e, 0, 100, 0); placer(e, 1, -1500, 3000);
    lancer(e, O.TOMATE, 0, -3000, 0, O.TOMATE_VIT);
    attendre(s, 1, [o(0, ...POELE)]);
    jusqua(s, () => evenements(e, EV.RENVOI).length > 0, 10);
    const r1 = evenements(e, EV.RENVOI)[0];
    const s2 = cuisine('duel'), e2 = s2.etat;
    placer(e2, 0, 0, 0); regarder(e2, 0, 100, 0); placer(e2, 1, -3000, 300);
    lancer(e2, O.TOMATE, 0, -3000, 0, O.TOMATE_VIT);
    attendre(s2, 1, [o(0, ...POELE)]);
    jusqua(s2, () => evenements(e2, EV.RENVOI).length > 0, 10);
    const r2 = evenements(e2, EV.RENVOI)[0], i = e2.qi.length - 1;
    if (!r1 || r1[5] !== 1) probleme('renvoi de côté', `adversaire à 117° : ${JSON.stringify(r1)}`);
    else if (!r2 || r2[5] !== -1 || i < 0 || e2.qvx[i] <= 0 || e2.qvy[i] !== 0) probleme('renvoi de côté', `adversaire derrière : ${JSON.stringify(r2)}`);
    else ok('renvoi de côté : un adversaire à moins de 120° est visé, sinon le projectile part tout droit devant');
  }

  // Coéquipiers : un renvoi ne vise jamais un coéquipier et le traverse sans le toucher.
  {
    const s = cuisine('equipes'), e = s.etat;
    const ami = e.eq.findIndex((t, c) => c > 0 && t === e.eq[0]), adv = e.eq.findIndex((t) => t !== e.eq[0]);
    placer(e, 0, 0, 0); regarder(e, 0, 100, 0);
    placer(e, ami, 1800, 0); placer(e, adv, 5000, 0);
    lancer(e, O.TOMATE, 0, -3000, 0, O.TOMATE_VIT);
    attendre(s, 1, [o(0, ...POELE)]);
    jusqua(s, () => evenements(e, EV.TOUCHE).length > 0, 40);
    const r = evenements(e, EV.RENVOI)[0], t = evenements(e, EV.TOUCHE)[0];
    if (!r || r[5] !== adv) probleme('coéquipiers', `renvoi ${JSON.stringify(r)} (vers ${adv} attendu)`);
    else if (e.to[ami] !== 3) probleme('coéquipiers', 'un coéquipier a été touché par le renvoi');
    else if (!t || t[3] !== adv || t[4] !== 0) probleme('coéquipiers', `touche ${JSON.stringify(t)}`);
    else ok('coéquipiers : un renvoi ne vise jamais un coéquipier et le traverse sans le toucher');
  }

  // Ping-pong : l'adversaire relève sa poêle à son tour ; le projectile revient, un peu plus vite.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0); regarder(e, 0, 100, 0);
    placer(e, 1, 5000, 0); regarder(e, 1, -100, 0);
    lancer(e, O.TOMATE, 0, -3000, 0, O.TOMATE_VIT);
    attendre(s, 1, [o(0, ...POELE)]);
    jusqua(s, () => e.qi.length && e.qo[0] === 0 && e.qx[0] > 5000 - 2400, 30);
    attendre(s, 1, [o(1, ...POELE)]);
    jusqua(s, () => evenements(e, EV.RENVOI).length > 1, 10);
    const v = e.qi.length ? Math.hypot(e.qvx[0], e.qvy[0]) : 0, qn = e.qi.length ? e.qn[0] : 0, retour = e.qi.length ? e.qvx[0] : 0;
    jusqua(s, () => evenements(e, EV.TOUCHE).length > 0, 30);
    const t = evenements(e, EV.TOUCHE)[0];
    if (evenements(e, EV.RENVOI).length !== 2 || qn !== 2 || retour >= 0) probleme('ping-pong', `${evenements(e, EV.RENVOI).length} renvois, qn ${qn}`);
    else if (Math.abs(v - 600) > 6) probleme('ping-pong', `vitesse du deuxième renvoi ${Math.round(v)} (600 attendu)`);
    else if (!t || t[3] !== 0 || t[4] !== 1) probleme('ping-pong', `touche ${JSON.stringify(t)}`);
    else ok('ping-pong : un renvoi se renvoie, un peu plus vite à chaque fois, et la toque va au dernier renvoyeur');
  }

  // Une tarte qui tombe sur une poêle levée repart à plat, tout droit.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, 0, 0); regarder(e, 0, 100, 0); placer(e, 1, 5000, 0);
    lancerTarte(e, 300, 200, 4);
    attendre(s, 1, [o(0, ...POELE)]);
    jusqua(s, () => evenements(e, EV.RENVOI).length > 0, 10);
    const r = evenements(e, EV.RENVOI)[0];
    if (!r || r[4] !== O.PLATE || e.qk[0] !== O.PLATE || e.to[0] !== 3) probleme('tarte renvoyée', `${JSON.stringify(r)}, sorte ${e.qk[0]}, toques ${e.to[0]}`);
    else ok('tarte renvoyée : une tarte qui tombe sur une poêle levée repart à plat, tout droit');
  }

  // Bousculade molle : deux marmitons qui se croisent s'écartent, sans perdre de toque.
  {
    const s = cuisine('duel'), e = s.etat;
    placer(e, 0, -1500, 0); placer(e, 1, 1500, 0);
    attendre(s, 1, [o(0, 1, 100, 0), o(1, 1, -100, 0)]);
    attendre(s, 20);
    const d = Math.hypot(e.px[1] - e.px[0], e.py[1] - e.py[0]);
    if (d < 2 * O.PR - 30) probleme('bousculade', `marmitons à ${Math.round(d)} l'un de l'autre`);
    else if (!evenements(e, EV.BOUSCULE).length) probleme('bousculade', 'aucun choc');
    else if (e.to[0] !== 3 || e.to[1] !== 3) probleme('bousculade', 'toque perdue en se bousculant');
    else ok('bousculade : deux marmitons qui se croisent se poussent un peu, sans perdre de toque');
  }

  // Cadence : les machines tirent de plus en plus souvent pendant la manche.
  {
    let debut = 0, fin = 0;
    for (let g = 1; g <= 4; g++) {
      const s = new TR.Simulation(sim, 77 + g, { mode: 'chacun4', camps: 4, ctl: [0, 0, 0, 0] }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      const t0 = e.t0, vus = new Set();
      for (const c of [0, 1, 2, 3]) e.to[c] = 1e6;
      while (e.ph === 1) {
        s.avancer([]);
        for (const v of evenements(e, EV.ALLUME)) {
          if (vus.has(v[0])) continue;
          vus.add(v[0]);
          if (v[1] - t0 < 200) debut++; else if (v[1] - t0 >= e.dur - 200) fin++;
        }
      }
    }
    if (fin < debut * 1.5) probleme('cadence', `${debut} tirs pendant les 10 premières secondes, ${fin} pendant les 10 dernières`);
    else ok(`cadence : ${debut} tirs pendant les 10 premières secondes, ${fin} pendant les 10 dernières (4 manches)`);
  }

  // Cuisines : à 2, 4 et 8, les meubles et les machines sont les mêmes vus de chaque place ; les places de
  // départ sont libres et à égale distance du milieu ; la cuisine est d'un seul tenant.
  {
    const faux = [];
    for (const [mode, n] of [['duel', 2], ['chacun4', 4], ['chacun8', 8]]) {
      for (const carte of O.CARTES) {
        const s = new TR.Simulation(sim, 5, { mode, carte, camps: n, ctl: new Array(n).fill(0) }), e = s.etat;
        const nom = `${carte} à ${n}`;
        // Symétrie d'un quart de tour (meubles et machines).
        const cle = (x, y, a, b) => `${x},${y},${a},${b}`;
        const meubles = new Set();
        for (let i = 0; i < e.ob.length; i += 6) meubles.add(e.ob[i] === 0 ? cle(e.ob[i + 1], e.ob[i + 2], e.ob[i + 3], e.ob[i + 4]) : cle(e.ob[i + 1], e.ob[i + 2], e.ob[i + 3], -1));
        for (let i = 0; i < e.ob.length; i += 6) {
          const tourne = e.ob[i] === 0 ? cle(-e.ob[i + 2], e.ob[i + 1], e.ob[i + 4], e.ob[i + 3]) : cle(-e.ob[i + 2], e.ob[i + 1], e.ob[i + 3], -1);
          if (!meubles.has(tourne)) { faux.push(`${nom} : meuble ${i / 6} sans son jumeau tourné`); break; }
        }
        const machines = new Set(e.mx.map((x, m) => `${x},${e.my[m]},${e.mk[m]}`));
        if (e.mx.some((x, m) => !machines.has(`${-e.my[m]},${x},${e.mk[m]}`))) faux.push(`${nom} : machines pas symétriques`);
        // Départs libres, à égale distance du milieu.
        const dists = [];
        for (let c = 0; c < n; c++) {
          if (!O.libre(e, e.px[c], e.py[c], O.PR + 150)) faux.push(`${nom} : départ ${c} pas libre`);
          dists.push(Math.hypot(e.px[c], e.py[c]));
        }
        if (Math.max(...dists) - Math.min(...dists) > 30) faux.push(`${nom} : départs à des distances différentes du milieu`);
        // D'un seul tenant : grille de 250, cases où tient un marmiton, parcourue depuis le départ 0.
        const P = 250, N = Math.floor((2 * e.HS) / P), libreG = [], vu = new Uint8Array(N * N);
        const cx = (i) => -e.HS + P / 2 + i * P;
        let total = 0;
        for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const l = O.libre(e, cx(i), cx(j), O.PR); libreG.push(l); if (l) total++; }
        const caseDe = (x) => Math.max(0, Math.min(N - 1, Math.floor((x + e.HS) / P)));
        let depart = caseDe(e.px[0]) + caseDe(e.py[0]) * N;
        if (!libreG[depart]) { for (let i = 0; i < N * N; i++) if (libreG[i]) { depart = i; break; } }
        const file = [depart];
        vu[depart] = 1;
        let atteint = 0;
        while (file.length) {
          const q = file.pop();
          atteint++;
          const i = q % N, j = (q - i) / N;
          // Huit voisins (en diagonale, le milieu du pas doit être libre aussi).
          for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
            const a = i + di, b = j + dj, r = a + b * N;
            if (a < 0 || b < 0 || a >= N || b >= N || vu[r] || !libreG[r]) continue;
            if (di && dj && !O.libre(e, cx(i) + di * P / 2, cx(j) + dj * P / 2, O.PR)) continue;
            vu[r] = 1; file.push(r);
          }
        }
        if (atteint < total) faux.push(`${nom} : ${total - atteint} cases sur ${total} isolées`);
        for (let c = 1; c < n; c++) if (!vu[caseDe(e.px[c]) + caseDe(e.py[c]) * N]) faux.push(`${nom} : départ ${c} isolé`);
      }
    }
    if (faux.length) probleme('cuisines', faux.slice(0, 8).join(' ; ') + (faux.length > 8 ? ` (et ${faux.length - 8} autres)` : ''));
    else ok(`cuisines : ${O.CARTES.length} cuisines à 2, 4 et 8, meubles et machines identiques vus de chaque place, départs libres et à égale distance du milieu, d'un seul tenant`);
  }

  // Robots : ils esquivent (un robot moyen perd moins de toques qu'un marmiton immobile) et ne restent pas coincés
  // contre un meuble ou un bord.
  {
    let immobile = 0, robots = 0, coinces = 0, fenetres = 0;
    for (const carte of O.CARTES) {
      const s = new TR.Simulation(sim, 900 + carte.length, { mode: 'chacun8', carte, camps: 8, ctl: [0, 2, 2, 2, 2, 2, 2, 2] }), e = s.etat;
      while (e.ph !== 1) s.avancer([]);
      const trace = [];
      while (e.ph === 1) {
        s.avancer([]);
        trace.push(e.px.slice(), e.py.slice(), e.jx.slice(), e.jy.slice());
        e.to[0] = 3;       // le marmiton immobile reste en jeu (on compte ses toques perdues)
      }
      immobile += e.nk[0];
      for (let c = 1; c < 8; c++) robots += e.nk[c] / 7;
      // Fenêtres de 40 ticks où un robot debout veut courir mais n'avance presque pas.
      const T = trace.length / 4;
      for (let c = 1; c < 8; c++) {
        for (let t = 0; t + 40 < T; t += 20) {
          const a = t * 4, b = (t + 40) * 4;
          if (!(trace[a + 2][c] || trace[a + 3][c]) || !(trace[b + 2][c] || trace[b + 3][c])) continue;
          fenetres++;
          if (Math.hypot(trace[b][c] - trace[a][c], trace[b + 1][c] - trace[a + 1][c]) < 150) coinces++;
        }
      }
    }
    if (robots >= immobile * 0.6) probleme('robots', `un robot perd ${robots.toFixed(1)} toques, un marmiton immobile ${immobile} (8 manches)`);
    else if (coinces > fenetres * 0.03) probleme('robots', `coincés ${coinces} fois sur ${fenetres}`);
    else ok(`robots : un robot moyen perd ${robots.toFixed(1)} toques en 8 manches, un marmiton immobile ${immobile} ; coincés ${coinces} fois sur ${fenetres}`);
  }

  // Équité : entre robots de même force, chaque place gagne à son tour ; peu d'égalités.
  for (const [mode, parties] of [['duel', 60], ['chacun4', 80], ['chacun8', 80], ['equipes', 60]]) {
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
    else if (nuls > parties / 10) probleme(`équité (${mode})`, `${nuls} égalités sur ${parties}`);
    else ok(`équité (${mode}) : victoires ${liste.join(', ')} sur ${parties} (égalités ${nuls})`);
  }

  // Robots : les forts battent les faibles.
  for (const [a, b, min] of [[3, 1, 54], [3, 2, 42], [2, 1, 45]]) {
    let g = 0;
    for (let i = 1; i <= 30; i++) for (const sens of [0, 1]) {
      const s = new TR.Simulation(sim, (i * 2654435761) >>> 0, { ligne: 1, ctl: sens ? [b, a] : [a, b] });
      while (!s.resultat && s.k() < 30000) s.avancer([]);
      if (s.resultat.gagnant === (sens ? 1 : 0)) g++;
    }
    const nom = ['', 'facile', 'moyen', 'difficile'];
    if (g < min) probleme('forces', `le robot ${nom[a]} ne gagne que ${g} duels sur 60 contre le ${nom[b]}`);
    else ok(`forces : le ${nom[a]} bat le ${nom[b]} ${g} fois sur 60`);
  }

  // Carrière : chaque niveau peut être gagné (le joueur remplacé par le robot le plus fort).
  {
    const durs = [];
    for (let niv = 1; niv <= O.NIVEAUX.length; niv++) {
      const L = O.NIVEAUX[niv - 1];
      let gagnes = 0;
      for (let g = 1; g <= 20 && !gagnes; g++) {
        const ctl = Array.from({ length: L.n }, (_, c) => (c === 0 ? 3 : 1));
        const s = new TR.Simulation(sim, g * 7919 + niv, { niv, camps: L.n, ctl });
        while (!s.resultat && s.k() < 30000) s.avancer([]);
        if (s.resultat && s.resultat.gagnant === s.etat.eq[0]) gagnes++;
      }
      if (!gagnes) durs.push(niv);
    }
    if (durs.length) probleme('carrière', `niveaux jamais gagnés par le robot le plus fort sur 20 parties : ${durs.join(', ')}`);
    else ok('carrière : chaque niveau est gagné par le robot le plus fort (20 essais au plus)');
  }
}
