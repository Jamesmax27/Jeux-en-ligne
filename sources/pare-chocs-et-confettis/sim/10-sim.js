
  /* Pare-Chocs et Confettis — simulation, partie 2 : la piste, les autos, les confettis, les manches. */

  function entier(x, min, max, defaut) { return Number.isInteger(x) && x >= min && x <= max ? x : defaut; }
  function tick(e) { return (e.k | 0) + 1; }
  function borne(v, a, b) { return v < a ? a : v > b ? b : v; }
  function abs(v) { return v < 0 ? -v : v; }

  function evenement(e, type, a, b, c) {
    e.ne++;
    e.ev.push([e.ne, tick(e), type, a | 0, b | 0, c | 0]);
  }

  // Force d'un robot (1 à 5), 0 pour un vrai joueur.
  function forceDe(e, c) {
    var ctl = e.ctl ? e.ctl[c] | 0 : 0;
    if (!ctl) return 0;
    return e.fo[c] || FORCE_CTL[ctl] || 3;
  }
  // Vitesse de croisière de c. Dans la carrière, l'auto 0 (celle du joueur) va toujours à pleine vitesse,
  // même conduite par un robot (mesure de la difficulté).
  function vitesseMax(e, c) {
    var f = e.niv && c === 0 ? 0 : forceDe(e, c);
    return f ? Math.trunc(VMAX * FORCES[f].v / 100) : VMAX;
  }

  // --- Caps ----------------------------------------------------------------------------------------
  // Un cap h (0 à 1 023, 1 024e de tour) : direction × 1024, entre deux directions de la table du moteur.
  var VEC = { x: 0, y: 0 };
  function vecteur(h) {
    var i = (h >> 4) & 63, f = h & 15, j = (i + 1) & 63;
    VEC.x = Math.trunc((TR.cosinus(i) * (16 - f) + TR.cosinus(j) * f) / 16);
    VEC.y = Math.trunc((TR.sinus(i) * (16 - f) + TR.sinus(j) * f) / 16);
    return VEC;
  }
  // Cap le plus proche de la direction (x, y), à 1/64 de tour près (flèches, robots) ; −1 sans direction.
  function capVers(x, y) {
    if (!x && !y) return -1;
    var mieux = 0, md = 0;
    for (var i = 0; i < 64; i++) {
      var p = x * TR.cosinus(i) + y * TR.sinus(i);
      if (i === 0 || p > md) { md = p; mieux = i; }
    }
    return mieux << 4;
  }
  // Le même, au 1 024e de tour près (rebonds).
  function capFin(x, y) {
    var h0 = capVers(x, y);
    if (h0 < 0) return 0;
    var mieux = h0, md = -1e15;
    for (var s = -8; s <= 8; s++) {
      var h = (h0 + s) & 1023, V = vecteur(h), p = x * V.x + y * V.y;
      if (p > md) { md = p; mieux = h; }
    }
    return mieux;
  }

  // --- La piste ------------------------------------------------------------------------------------
  // Obstacles en unités, à plat : [sorte, x, y, a, b, objet] par obstacle (sorte 0 : îlot de demi-côtés a et b ;
  // 1 : cylindre de rayon a ; objet : indice dans OBJETS, pour la scène). Places de bonus : e.bp (x, y par place :
  // 0 à 3 sur les axes, 4 à 7 sur les diagonales, chacune un quart de tour après la précédente).
  function tourner(x, y, q) { for (var i = 0; i < (q & 3); i++) { var t = x; x = -y; y = t; } return [x, y]; }
  function batirPiste(e) {
    var def = FORMES[e.ca], H = e.HS, ob = [], bp = [], i, q;
    for (i = 0; i < def.length; i++) {
      var f = def[i];
      for (q = 0; q < 4; q++) {
        if (!f[1] && !f[2] && q) continue;
        var p = tourner(f[1], f[2], q), a = f[3], b = f[4];
        if (f[0] === 'b' && (q & 1)) { a = f[4]; b = f[3]; }
        ob.push(f[0] === 'b' ? 0 : 1, Math.trunc(p[0] * H / 1000), Math.trunc(p[1] * H / 1000), Math.trunc(a * H / 1000), Math.trunc(b * H / 1000), OBJETS.indexOf(f[5]));
      }
    }
    e.ob = ob;
    var rA = Math.trunc(BONUS[e.ca][0] * H / 1000), rB = Math.trunc(BONUS[e.ca][1] * H / 1000) * 724 / 1024;
    rB = Math.trunc(rB);
    for (q = 0; q < 4; q++) { var a0 = tourner(0, rA, q); bp.push(a0[0], a0[1]); }
    for (q = 0; q < 4; q++) { var b0 = tourner(rB, rB, q); bp.push(b0[0], b0[1]); }
    e.bp = bp;
  }

  // Le cercle (x, y, r) est-il sur la piste, sans toucher d'obstacle ?
  function libre(e, x, y, r) {
    var H = e.HS - r;
    if (x < -H || x > H || y < -H || y > H) return false;
    return sansObstacle(e, x, y, r);
  }
  // Le cercle (x, y, r) ne touche-t-il aucun obstacle (la bordure n'est pas comptée) ?
  function sansObstacle(e, x, y, r) {
    var ob = e.ob;
    for (var i = 0; i < ob.length; i += 6) {
      var dx, dy, rr;
      if (ob[i] === 0) { dx = x - borne(x, ob[i + 1] - ob[i + 3], ob[i + 1] + ob[i + 3]); dy = y - borne(y, ob[i + 2] - ob[i + 4], ob[i + 2] + ob[i + 4]); rr = r; }
      else { dx = x - ob[i + 1]; dy = y - ob[i + 2]; rr = r + ob[i + 3]; }
      if (dx * dx + dy * dy < rr * rr) return false;
    }
    return true;
  }

  // Place de départ de la place s (sur np8) : sur un cercle autour du centre, face au centre.
  // Indice de direction (table du moteur, 64 pas) : la caméra de cette place est de ce côté.
  function dirPlace(np, s) { return 16 + s * (64 / (np === 2 ? 2 : np === 8 ? 8 : 4)); }
  function caseDepart(e, s) {
    var i = dirPlace(e.np8, s), r = Math.trunc(DEPART * e.HS / 1000);
    return [Math.trunc(TR.cosinus(i) * r / 1024), Math.trunc(TR.sinus(i) * r / 1024)];
  }

  // --- Les autos : conduite, bordures, chocs ---------------------------------------------------------
  // Pousse le cercle (x, y, r) hors des obstacles et dans la piste. Résultat dans SORTIE : x, y, normale du
  // dernier contact (× 1024 ; 0, 0 sans contact), o : 1 si ce contact est un obstacle, 0 la bordure.
  var SORTIE = { x: 0, y: 0, nx: 0, ny: 0, o: 0 };
  function sortir(e, x, y, r) {
    var ob = e.ob, nx = 0, ny = 0, o = 0, H = e.HS - r;
    for (var i = 0; i < ob.length; i += 6) {
      var ox = ob[i + 1], oy = ob[i + 2], dx, dy, rr, bx = 0, by = 0;
      if (ob[i] === 0) {
        bx = borne(x, ox - ob[i + 3], ox + ob[i + 3]); by = borne(y, oy - ob[i + 4], oy + ob[i + 4]);
        dx = x - bx; dy = y - by; rr = r;
        if (!dx && !dy) {
          // Le centre est dans l'îlot : on sort par le côté le plus proche.
          var gx = ob[i + 3] - abs(x - ox), gy = ob[i + 4] - abs(y - oy);
          if (gx <= gy) { nx = x >= ox ? 1024 : -1024; ny = 0; x = ox + (nx > 0 ? ob[i + 3] + r : -ob[i + 3] - r); }
          else { ny = y >= oy ? 1024 : -1024; nx = 0; y = oy + (ny > 0 ? ob[i + 4] + r : -ob[i + 4] - r); }
          o = 1;
          continue;
        }
      } else { bx = ox; by = oy; dx = x - ox; dy = y - oy; rr = r + ob[i + 3]; }
      var d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      var d = TR.racineEntiere(d2) || 1;
      nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); o = 1;
      x = bx + Math.trunc(dx * rr / d) + (nx > 0 ? 1 : nx < 0 ? -1 : 0); y = by + Math.trunc(dy * rr / d) + (ny > 0 ? 1 : ny < 0 ? -1 : 0);
    }
    if (x > H) { x = H; nx = -1024; ny = 0; o = 0; } else if (x < -H) { x = -H; nx = 1024; ny = 0; o = 0; }
    if (y > H) { y = H; ny = -1024; nx = 0; o = 0; } else if (y < -H) { y = -H; ny = 1024; nx = 0; o = 0; }
    SORTIE.x = x; SORTIE.y = y; SORTIE.nx = nx; SORTIE.ny = ny; SORTIE.o = o;
    return SORTIE;
  }

  function tourbillon(e, c, k) { return k < e.ko[c]; }
  function protegee(e, c, k) { return k < e.pr[c]; }

  // Le cap tourne vers le cap voulu (e.cg, −1 : tout droit), au plus de TOURNE par tick. Rend l'écart restant.
  function braquer(e, c) {
    var h = e.hd[c], cg = e.cg[c];
    if (cg < 0) return 0;
    var d = (cg - h) & 1023;
    if (d > 512) d -= 1024;
    if (d >= -TOURNE && d <= TOURNE) { e.hd[c] = cg; return d; }
    e.hd[c] = (h + (d > 0 ? TOURNE : -TOURNE)) & 1023;
    return d;
  }
  // L'auto avance toute seule dans le sens de son cap (en tourbillon : elle tourne sur elle-même et s'arrête).
  function conduire(e, c, k) {
    if (tourbillon(e, c, k)) {
      e.hd[c] = (e.hd[c] + 37) & 1023;
      e.vx[c] = Math.trunc(e.vx[c] * 13 / 16); e.vy[c] = Math.trunc(e.vy[c] * 13 / 16);
    } else {
      var d = braquer(e, c), vm = vitesseMax(e, c);
      if (d > VIRAGE_SERRE || d < -VIRAGE_SERRE) vm = Math.trunc(vm * VIRAGE_PCT / 100);
      var V = vecteur(e.hd[c]), tx = Math.trunc(V.x * vm / 1024), ty = Math.trunc(V.y * vm / 1024);
      e.vx[c] += Math.trunc((tx - e.vx[c]) * ADHERENCE / 16);
      e.vy[c] += Math.trunc((ty - e.vy[c]) * ADHERENCE / 16);
    }
    e.px[c] += e.vx[c]; e.py[c] += e.vy[c];
  }
  // Contre la bordure de caoutchouc ou un obstacle : l'auto rebondit (vitesse et cap renvoyés).
  function rebondir(e, c, k) {
    var s = sortir(e, e.px[c], e.py[c], PR);
    e.px[c] = s.x; e.py[c] = s.y;
    if (!s.nx && !s.ny) return;
    var nx = s.nx, ny = s.ny, o = s.o;
    var vn = Math.trunc((e.vx[c] * nx + e.vy[c] * ny) / 1024);
    if (vn < 0) {
      e.vx[c] -= Math.trunc(vn * (100 + REBOND) * nx / 102400);
      e.vy[c] -= Math.trunc(vn * (100 + REBOND) * ny / 102400);
      if (-vn > 50) evenement(e, EV_MUR, c, -vn, o);
    }
    if (tourbillon(e, c, k)) return;
    var V = vecteur(e.hd[c]), dn = Math.trunc((V.x * nx + V.y * ny) / 1024);
    if (dn < 0) e.hd[c] = capFin(V.x - Math.trunc(2 * dn * nx / 1024), V.y - Math.trunc(2 * dn * ny / 1024));
  }

  // Deux autos qui se touchent se repoussent (chacune la moitié du chevauchement) et rebondissent ; aucun
  // point. L'ordre des paires tourne à chaque tick : aucune place n'est avantagée.
  function chocs(e, k) {
    var n = e.nc, R = 2 * PR;
    for (var i = 0; i < n; i++) {
      var a = (i + k) % n;
      if (!e.ac[a]) continue;
      for (var j = i + 1; j < n; j++) {
        var b = (j + k) % n;
        if (!e.ac[b]) continue;
        var dx = e.px[b] - e.px[a], dy = e.py[b] - e.py[a], d2 = dx * dx + dy * dy;
        if (d2 >= R * R) continue;
        var d = TR.racineEntiere(d2), nx = 1024, ny = 0;
        if (d) { nx = Math.trunc(dx * 1024 / d); ny = Math.trunc(dy * 1024 / d); }
        var rec = Math.trunc((R - d) / 2) + 1;
        e.px[a] -= Math.trunc(nx * rec / 1024); e.py[a] -= Math.trunc(ny * rec / 1024);
        e.px[b] += Math.trunc(nx * rec / 1024); e.py[b] += Math.trunc(ny * rec / 1024);
        var vrel = Math.trunc(((e.vx[b] - e.vx[a]) * nx + (e.vy[b] - e.vy[a]) * ny) / 1024);
        if (vrel >= 0) continue;
        var apres = Math.max(Math.trunc(-vrel * 80 / 100), CHOC_MIN), J = Math.trunc((apres - vrel) / 2);
        e.vx[a] -= Math.trunc(J * nx / 1024); e.vy[a] -= Math.trunc(J * ny / 1024);
        e.vx[b] += Math.trunc(J * nx / 1024); e.vy[b] += Math.trunc(J * ny / 1024);
        if (-vrel > 40) evenement(e, EV_CHOC, a, b, -vrel);
      }
    }
  }

  // --- Le canon à confettis ------------------------------------------------------------------------
  // Une boule : numéro (qi), position (qx, qy), vitesse (qvx, qvy : tout droit), tireur (qo), tick du tir (q0).
  function viderBoules(e) { e.qi = []; e.qx = []; e.qy = []; e.qvx = []; e.qvy = []; e.qo = []; e.q0 = []; }
  function retirer(e, i) {
    e.qi.splice(i, 1); e.qx.splice(i, 1); e.qy.splice(i, 1); e.qvx.splice(i, 1); e.qvy.splice(i, 1); e.qo.splice(i, 1); e.q0.splice(i, 1);
  }
  // Peut-on toucher b (adversaire de c, ni en tourbillon, ni protégée) ?
  function touchable(e, c, b, k) { return b !== c && !!e.ac[b] && e.eq[b] !== e.eq[c] && !tourbillon(e, b, k) && !protegee(e, b, k); }

  // Aide à la visée : l'auto touchable la plus dans l'axe du cap de c, à moins de 13° et de 9 m (−1 : aucune).
  // Direction du tir dans VISEE (× 1024) : le cap, ou vers l'endroit où la cible sera quand la boule arrivera.
  var VISEE = { x: 0, y: 0 };
  function viser(e, c, k) {
    var V = vecteur(e.hd[c]), ux = V.x, uy = V.y, x = e.px[c], y = e.py[c], qui = -1, mco = 0, md = 0;
    VISEE.x = ux; VISEE.y = uy;
    for (var b = 0; b < e.nc; b++) {
      if (!touchable(e, c, b, k)) continue;
      var dx = e.px[b] - x, dy = e.py[b] - y, d = TR.racineEntiere(dx * dx + dy * dy) || 1;
      if (d > AIDE_PORTEE) continue;
      var co = Math.trunc((dx * ux + dy * uy) / d);
      if (co < AIDE_COS) continue;
      if (qui < 0 || co > mco || (co === mco && d < md)) { qui = b; mco = co; md = d; }
    }
    if (qui < 0) return -1;
    var t = Math.trunc(md * AIDE_AVANCE / QV / 100);
    var ax = e.px[qui] + e.vx[qui] * t - x, ay = e.py[qui] + e.vy[qui] * t - y, la = TR.racineEntiere(ax * ax + ay * ay) || 1;
    var bx = Math.trunc(ax * 1024 / la), by = Math.trunc(ay * 1024 / la);
    if (Math.trunc((bx * ux + by * uy) / 1024) < 962) {
      // L'endroit prévu sort trop du cap : droit sur elle.
      ax = e.px[qui] - x; ay = e.py[qui] - y; la = TR.racineEntiere(ax * ax + ay * ay) || 1;
      bx = Math.trunc(ax * 1024 / la); by = Math.trunc(ay * 1024 / la);
    }
    VISEE.x = bx; VISEE.y = by;
    return qui;
  }
  function peutTirer(e, c, k) { return e.ph === 1 && !!e.ac[c] && !tourbillon(e, c, k) && e.mu[c] > 0 && k >= e.rt[c] && e.qi.length < QMAX; }
  function tirer(e, c, k) {
    if (!peutTirer(e, c, k)) return;
    var cible = viser(e, c, k), ux = VISEE.x, uy = VISEE.y, dep = PR + QR + 40, id = e.nqi++;
    e.qi.push(id); e.qx.push(e.px[c] + Math.trunc(ux * dep / 1024)); e.qy.push(e.py[c] + Math.trunc(uy * dep / 1024));
    e.qvx.push(Math.trunc(ux * QV / 1024)); e.qvy.push(Math.trunc(uy * QV / 1024)); e.qo.push(c); e.q0.push(k);
    e.mu[c]--; e.rt[c] = k + RECHARGE; e.pr[c] = 0; e.nf[c]++;
    // Le canon recule un peu.
    e.vx[c] -= Math.trunc(ux * 30 / 1024); e.vy[c] -= Math.trunc(uy * 30 / 1024);
    evenement(e, EV_TIR, c, id, cible);
  }
  // La boule du tireur o arrive sur c : bouclier (il s'éteint), sinon tourbillon et un point pour o.
  function recevoir(e, c, o, k, vx, vy) {
    if (e.bc[c]) {
      e.bc[c] = 0; e.npa[c]++;
      e.vx[c] += Math.trunc(vx / 6); e.vy[c] += Math.trunc(vy / 6);
      evenement(e, EV_PARE, c, o, 0);
      return;
    }
    e.ko[c] = k + TOURNIS; e.pr[c] = k + TOURNIS + PROTECTION;
    if (VIDE_CANON) e.mu[c] = 0;
    e.vx[c] += Math.trunc(vx / 3); e.vy[c] += Math.trunc(vy / 3);
    e.nh[c]++; e.mh[e.eq[c]]++;
    e.nk[o]++; e.ms[e.eq[o]]++; e.mk[e.eq[o]] = k;
    evenement(e, EV_TOUCHE, c, o, 0);
  }
  // L'auto que la boule i, arrivée en (x, y) depuis (xp, yp), touche (la première sur sa route ; −1 : aucune).
  function contact(e, i, x, y, xp, yp, k) {
    var o = e.qo[i], qui = -1, md = 0, R = PR + QR;
    for (var c = 0; c < e.nc; c++) {
      if (!touchable(e, o, c, k)) continue;
      var dx = x - e.px[c], dy = y - e.py[c];
      if (dx * dx + dy * dy >= R * R) continue;
      var ax = xp - e.px[c], ay = yp - e.py[c], d2 = ax * ax + ay * ay;
      if (qui < 0 || d2 < md) { qui = c; md = d2; }
    }
    return qui;
  }
  function voler(e, k) {
    var bord = e.HS - QR;
    for (var i = 0; i < e.qi.length; i++) {
      var vx = e.qvx[i], vy = e.qvy[i], x0 = e.qx[i], y0 = e.qy[i];
      var l = TR.racineEntiere(vx * vx + vy * vy), n = Math.max(1, Math.trunc((l + SOUS_PAS - 1) / SOUS_PAS));
      var xp = x0, yp = y0, fin = false, x = x0, y = y0;
      for (var j = 1; j <= n; j++) {
        x = x0 + Math.trunc(vx * j / n); y = y0 + Math.trunc(vy * j / n);
        var c = contact(e, i, x, y, xp, yp, k);
        if (c >= 0) { recevoir(e, c, e.qo[i], k, vx, vy); fin = true; break; }
        if (!sansObstacle(e, x, y, QR)) { evenement(e, EV_ECLATE, x, y, 1); fin = true; break; }
        if (abs(x) > bord || abs(y) > bord) { evenement(e, EV_ECLATE, borne(x, -bord, bord), borne(y, -bord, bord), 2); fin = true; break; }
        xp = x; yp = y;
      }
      if (!fin && k - e.q0[i] >= QVIE) { evenement(e, EV_ECLATE, x, y, 0); fin = true; }
      if (fin) { retirer(e, i); i--; } else { e.qx[i] = x; e.qy[i] = y; }
    }
  }

  // --- Les bonus -------------------------------------------------------------------------------------
  // Huit places (e.bp) ; par place : sorte (bk, 0 : vide), tick où l'on peut le prendre (ba), tick où il
  // s'éteint (bv). Une vague tous les VAGUES[np8][0] ticks : à 8, les huit places ; à 4, les quatre places des
  // axes puis celles des diagonales ; à 2, deux places opposées (axes, diagonales, puis l'autre paire).
  // Une vague sur trois apporte des boucliers (si le niveau en a). Une place encore occupée reste telle quelle.
  function placesVague(e) {
    var w = e.vw;
    if (e.np8 === 8) return 255;
    if (e.np8 === 4) return w & 1 ? 0xf0 : 0x0f;
    var paire = (w >> 1) & 1, jeu = w & 1;      // 0, 2 puis 1, 3 ; axes puis diagonales
    return (jeu ? 0x50 : 0x05) << paire;
  }
  function vagues(e, k) {
    for (var s = 0; s < 8; s++) if (e.bk[s] && k >= e.bv[s]) { e.bk[s] = 0; evenement(e, EV_ETEINT, s, 0, 0); }
    if (k < e.vt) return;
    var sorte = (e.fl & F_BOUCLIER) && e.vw % 3 === 2 ? BONUS_BOUCLIER : BONUS_CANON, m = placesVague(e), mis = 0;
    for (s = 0; s < 8; s++) {
      if (!((m >> s) & 1) || e.bk[s]) continue;
      e.bk[s] = sorte; e.ba[s] = k + ANNONCE; e.bv[s] = k + ANNONCE + VIE_BONUS; mis |= 1 << s;
    }
    if (mis) evenement(e, EV_APPARU, mis, sorte, 0);
    e.vw++; e.vt = k + VAGUES[e.np8][0];
  }
  // Une auto prend un bonus en passant dessus, si elle n'en porte aucun (ni tir, ni bouclier) ; plusieurs à
  // portée : la plus proche du centre du bonus.
  function mainsLibres(e, c) { return !e.mu[c] && !e.bc[c]; }
  function ramasser(e, k) {
    for (var s = 0; s < 8; s++) {
      if (!e.bk[s] || k < e.ba[s]) continue;
      var x = e.bp[2 * s], y = e.bp[2 * s + 1], qui = -1, md = 0;
      for (var i = 0; i < e.nc; i++) {
        var c = (i + k) % e.nc;
        if (!e.ac[c] || tourbillon(e, c, k) || !mainsLibres(e, c)) continue;
        var dx = e.px[c] - x, dy = e.py[c] - y, d2 = dx * dx + dy * dy;
        if (d2 < PRISE * PRISE && (qui < 0 || d2 < md)) { qui = c; md = d2; }
      }
      if (qui < 0) continue;
      var sorte = e.bk[s];
      if (sorte === BONUS_CANON) { e.mu[qui] = TIRS; e.rt[qui] = k; } else e.bc[qui] = k + BOUCLIER;
      e.bk[s] = 0; e.nb[qui]++;
      evenement(e, EV_PRIS, qui, sorte, s);
    }
  }
  function etats(e, k) {
    for (var c = 0; c < e.nc; c++) {
      if (!e.ac[c]) continue;
      if (e.ko[c] === k) {
        // Fin du tourbillon : l'auto repart d'un coup, à pleine vitesse dans le sens de son cap.
        var V = vecteur(e.hd[c]), vm = vitesseMax(e, c);
        e.vx[c] = Math.trunc(V.x * vm / 1024); e.vy[c] = Math.trunc(V.y * vm / 1024);
        evenement(e, EV_RETOUR, c, 0, 0);
      }
      if (e.bc[c] && k >= e.bc[c]) { e.bc[c] = 0; evenement(e, EV_FIN_BOUCLIER, c, 0, 0); }
    }
  }

  // --- Manches -------------------------------------------------------------------------------------
  function preparerManche(e, k) {
    var c, t;
    e.ca = e.mc[e.man];
    batirPiste(e);
    for (c = 0; c < CAMPS; c++) {
      e.vx[c] = 0; e.vy[c] = 0; e.jx[c] = 0; e.jy[c] = 0; e.cg[c] = -1;
      e.ko[c] = 0; e.pr[c] = 0; e.mu[c] = 0; e.rt[c] = 0; e.bc[c] = 0;
      e.rk[c] = 0; e.rc[c] = -1; e.rex[c] = 0; e.rey[c] = 0; e.rwx[c] = 0; e.rwy[c] = 0;
      if (!e.ac[c]) continue;
      var p = caseDepart(e, e.sd[c]);
      e.px[c] = p[0]; e.py[c] = p[1];
      e.hd[c] = ((dirPlace(e.np8, e.sd[c]) + 32) & 63) << 4;      // face au centre
    }
    for (t = 0; t < CAMPS; t++) { e.ms[t] = 0; e.mk[t] = 0; e.mh[t] = 0; }
    for (var s = 0; s < 8; s++) { e.bk[s] = 0; e.ba[s] = 0; e.bv[s] = 0; }
    viderBoules(e);
    e.vw = 0; e.vt = 1e9;
    e.ph = 0; e.tf = k + PREPARATION; e.tE = 0;
  }

  function commencerManche(e, k) {
    e.ph = 1; e.t0 = k; e.tE = k + e.dur; e.vt = k + VAGUE_PREMIERE;
    evenement(e, EV_MANCHE, e.man, 0, 0);
  }

  function equipePresente(e, t) { for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) return true; return false; }

  // L'équipe t finit-elle la manche devant u ? Le plus de touches ; à égalité, celle qui a atteint ce nombre
  // la première ; puis celle qui a été touchée le moins souvent : 1, 0 (égalité) ou −1.
  function devantManche(e, t, u) {
    if (e.ms[t] !== e.ms[u]) return e.ms[t] > e.ms[u] ? 1 : -1;
    if (e.ms[t] && e.mk[t] !== e.mk[u]) return e.mk[t] < e.mk[u] ? 1 : -1;
    if (e.mh[t] !== e.mh[u]) return e.mh[t] < e.mh[u] ? 1 : -1;
    return 0;
  }
  // Fin d'une manche : RANG_POINTS trophées par équipe devancée (à égalité, le même rang).
  function finirManche(e, k) {
    var t, u;
    for (t = 0; t < CAMPS; t++) { e.rp[t] = 0; e.rb[t] = equipePresente(e, t) ? e.ms[t] : 0; }
    for (t = 0; t < CAMPS; t++) {
      if (!equipePresente(e, t)) continue;
      for (u = 0; u < CAMPS; u++) if (u !== t && equipePresente(e, u) && devantManche(e, t, u) > 0) e.rp[t]++;
      e.rp[t] *= RANG_POINTS;
      e.pt[t] += e.rp[t]; e.tt[t] += e.ms[t]; e.th[t] += e.mh[t];
    }
    viderBoules(e);
    evenement(e, EV_FIN_MANCHE, e.man, 0, 0);
    e.ph = 2;
    e.tf = k + (e.man + 1 < e.nm ? ENTRACTE : FIN_PARTIE + 30);
  }

  // Places de départ : coéquipiers côte à côte (par équipe, puis par numéro).
  function placer(e) {
    var ordre = [], c;
    for (c = 0; c < e.n; c++) ordre.push(c);
    ordre.sort(function (x, y) { return e.eq[x] - e.eq[y] || x - y; });
    for (var i = 0; i < e.n; i++) e.sd[ordre[i]] = i;
  }

  // --- Choix des équipes en ligne (bloc identique dans les trois jeux de fête : tester-jeux-de-fete le vérifie) ---
  // En ligne, dans un mode d'équipes (4 contre 4, 4 équipes de 2), avec au moins CHOIX_JOUEURS vrais joueurs
  // et au moins un robot, la partie commence par un court choix (phase PH_CHOIX, CHOIX ticks au plus) :
  // chaque joueur peut prendre la place d'un robot d'une autre équipe ([ORDRE_EQUIPE, équipe]) ou se dire
  // prêt ([ORDRE_PRET]). Quand tous les vrais joueurs sont prêts, ou au bout du temps, les places sont
  // refaites (placer) et la première manche se prépare. À 2 joueurs, pas de choix : les équipes (EQUIPES)
  // les mettent déjà ensemble. Les camps ne changent jamais (le moteur sait qui tient quel camp) : seules
  // les équipes (e.eq) s'échangent, entre un joueur et un robot, jamais entre deux joueurs.
  var PH_CHOIX = 4, CHOIX = 200, CHOIX_JOUEURS = 3, ORDRE_EQUIPE = 9, ORDRE_PRET = 10;
  function humain(e, c) { return !!e.ac[c] && !!e.ctl && e.ctl[c] === 0; }
  // Au départ (config.ctl : 0 pour un vrai joueur) : faut-il un choix ? Sans ctl, jamais.
  function choixAuDepart(e, config) {
    e.chx = [0, 0, 0, 0, 0, 0, 0, 0];
    if (e.niv || e.nt >= e.n || !Array.isArray(config.ctl)) return;
    var h = 0;
    for (var c = 0; c < e.nc; c++) if (config.ctl[c] === 0) h++;
    if (h >= CHOIX_JOUEURS && h < e.nc) { e.ph = PH_CHOIX; e.tf = CHOIX; }
  }
  // Le robot de l'équipe t qui cède sa place (le plus haut numéro), ou −1 si elle n'a que de vrais joueurs.
  function robotDEquipe(e, t) {
    for (var c = e.nc - 1; c >= 0; c--) if (e.ac[c] && e.eq[c] === t && !humain(e, c)) return c;
    return -1;
  }
  function choisirEquipe(e, camp, t) {
    if (e.ph !== PH_CHOIX || !humain(e, camp) || e.eq[camp] === t) return;
    var r = robotDEquipe(e, t);
    if (r < 0) return;
    e.eq[r] = e.eq[camp]; e.eq[camp] = t; e.chx[camp] = 0;
  }
  function direPret(e, camp) { if (e.ph === PH_CHOIX && humain(e, camp)) e.chx[camp] = 1; }
  function ordreChoixValide(e, o) {
    if (o[0] === ORDRE_EQUIPE) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < e.nt;
    return o.length === 1;
  }
  // Un pas de la phase de choix : fin quand tous les vrais joueurs sont prêts (un joueur parti est un robot).
  function pasChoix(e, k) {
    var h = 0, p = 0;
    for (var c = 0; c < e.nc; c++) if (humain(e, c)) { h++; if (e.chx[c]) p++; }
    if (k >= e.tf || p >= h) { placer(e); preparerManche(e, k); }
  }
  // --- Fin du choix des équipes ---

  // --- Contrat jel-sim -------------------------------------------------------------------------------
  function depart(graine, config) {
    config = config || {};
    var niv = entier(config.niv, 1, NIVEAUX.length, 0), L = niv ? NIVEAUX[niv - 1] : null;
    var mo = MODES.indexOf(config.mode), eqs, c, i;
    if (niv) eqs = L.eq ? L.eq.slice() : (function () { var l = []; for (var x = 0; x < L.n; x++) l.push(x); return l; })();
    else if (mo >= 0) eqs = EQUIPES[MODES[mo]].slice();
    else {
      // Sans mode (essais du robot de contrôle : { ctl: [a, b] }) : chacun pour soi entre les camps donnés.
      var n0 = entier(config.camps, 2, CAMPS, 0) || (Array.isArray(config.ctl) ? Math.max(2, Math.min(CAMPS, config.ctl.length)) : 2);
      eqs = []; for (c = 0; c < n0; c++) eqs.push(c);
    }
    var n = eqs.length, nt = 0;
    for (c = 0; c < n; c++) if (eqs[c] + 1 > nt) nt = eqs[c] + 1;
    var z8 = function (v) { return [v, v, v, v, v, v, v, v]; };
    var np8 = n <= 2 ? 2 : n <= 4 ? 4 : 8;
    var e = {
      a: (graine >>> 0) || 0x2545F491,
      niv: niv, mo: mo, n: n, nc: n, nt: nt, np8: np8, HS: demiCote(n),
      ac: z8(0), eq: z8(0), fo: z8(0), st: z8(0), sd: z8(-1),
      fl: niv ? L.fl : F_BOUCLIER,
      dur: niv ? L.d * 20 : DUREE_EN_LIGNE,
      nm: niv ? 1 : MANCHES_EN_LIGNE, man: 0, mc: [], ca: 0,
      ph: 0, tf: 0, t0: 0, tE: 0,
      ob: [], bp: [],
      px: z8(0), py: z8(0), vx: z8(0), vy: z8(0), hd: z8(0), cg: z8(-1), jx: z8(0), jy: z8(0),
      ko: z8(0), pr: z8(0), mu: z8(0), rt: z8(0), bc: z8(0),
      bk: z8(0), ba: z8(0), bv: z8(0), vw: 0, vt: 0,
      qi: [], qx: [], qy: [], qvx: [], qvy: [], qo: [], q0: [], nqi: 1,
      ms: z8(0), mk: z8(0), mh: z8(0), pt: z8(0), tt: z8(0), th: z8(0), rp: z8(0), rb: z8(0),
      nk: z8(0), nh: z8(0), nb: z8(0), nf: z8(0), npa: z8(0),
      rk: z8(0), rc: z8(-1), rex: z8(0), rey: z8(0), rwx: z8(0), rwy: z8(0),
      ev: [], ne: 0,
    };
    var alea = TR.aleaDe(e);
    for (c = 0; c < n; c++) { e.ac[c] = 1; e.eq[c] = eqs[c]; }
    placer(e);
    // Pistes des manches : la carrière impose la sienne ; en ligne, trois pistes différentes.
    if (niv) e.mc.push(L.ca);
    else {
      var l = [0, 1, 2, 3, 4, 5, 6, 7], choisi = CARTES.indexOf(config.carte);
      if (choisi >= 0) { e.mc.push(choisi); l.splice(choisi, 1); }
      while (e.mc.length < e.nm) { var r = alea(l.length); e.mc.push(l[r]); l.splice(r, 1); }
    }
    // Forces des robots de la carrière (l'auto 0 est le joueur).
    if (niv) for (c = 1, i = 0; c < n; c++) e.fo[c] = e.eq[c] === e.eq[0] ? (L.fa || 3) : L.fos ? L.fos[i++] : L.fo;
    // Pilote et peinture de chaque auto : au hasard ; ceux du joueur d'après config.st.
    for (c = 0; c < CAMPS; c++) e.st[c] = alea(64);
    if (Number.isInteger(config.st) && config.st >= 0 && config.st < 64) e.st[0] = config.st;
    preparerManche(e, 0);
    choixAuDepart(e, config);
    return e;
  }

  function valide(e, camp, o) {
    if (!(camp >= 0 && camp < e.nc && e.ac[camp])) return false;
    if (o[0] === 1) return o.length === 3 && Number.isInteger(o[1]) && Number.isInteger(o[2]) && o[1] >= -100 && o[1] <= 100 && o[2] >= -100 && o[2] <= 100;
    if (o[0] === 2) return o.length === 1;
    if (o[0] === 4) return o.length === 2 && Number.isInteger(o[1]) && o[1] >= 0 && o[1] < 64;
    if (o[0] === ORDRE_EQUIPE || o[0] === ORDRE_PRET) return ordreChoixValide(e, o);
    return false;
  }

  function ordre(e, camp, o) {
    var k = tick(e);
    if (o[0] === 1) { e.jx[camp] = o[1]; e.jy[camp] = o[2]; e.cg[camp] = capVers(o[1], o[2]); }
    else if (o[0] === 2) tirer(e, camp, k);
    else if (o[0] === 4) e.st[camp] = o[1];
    else if (o[0] === ORDRE_EQUIPE) choisirEquipe(e, camp, o[1]);
    else if (o[0] === ORDRE_PRET) direPret(e, camp);
  }

  function pas(e, alea) {
    var k = tick(e), c;
    if (e.ph === PH_CHOIX) pasChoix(e, k);
    else if (e.ph === 0) { if (k >= e.tf) commencerManche(e, k); }
    else if (e.ph === 1) {
      vagues(e, k);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) conduire(e, c, k);
      chocs(e, k);
      for (c = 0; c < e.nc; c++) if (e.ac[c]) rebondir(e, c, k);
      voler(e, k);
      ramasser(e, k);
      etats(e, k);
      if (k >= e.tE) finirManche(e, k);
    } else if (e.ph === 2) {
      if (k >= e.tf) { if (e.man + 1 < e.nm) { e.man++; preparerManche(e, k); } else e.ph = 3; }
    }
    while (e.ev.length && e.ev[0][1] < k - 60) e.ev.shift();
  }

  // Bonus pris par une équipe (toutes manches) : dernier départage.
  function pris(e, t) { var n = 0; for (var c = 0; c < e.nc; c++) if (e.ac[c] && e.eq[c] === t) n += e.nb[c]; return n; }
  // L'équipe t passe-t-elle devant u ? (trophées, puis touches de toutes les manches, puis fois touchée, puis
  // bonus pris) : 1, 0 (égalité) ou −1.
  function devant(e, t, u) {
    if (e.pt[t] !== e.pt[u]) return e.pt[t] > e.pt[u] ? 1 : -1;
    if (e.tt[t] !== e.tt[u]) return e.tt[t] > e.tt[u] ? 1 : -1;
    if (e.th[t] !== e.th[u]) return e.th[t] < e.th[u] ? 1 : -1;
    var a = pris(e, t), b = pris(e, u);
    return a === b ? 0 : a > b ? 1 : -1;
  }

  function fin(e) {
    if (e.ph !== 3) return null;
    var gagnant = -1, egal = false;
    for (var t = 0; t < e.nt; t++) {
      if (!equipePresente(e, t)) continue;
      var d = gagnant < 0 ? 1 : devant(e, t, gagnant);
      if (d > 0) { gagnant = t; egal = false; } else if (d === 0) egal = true;
    }
    if (egal) gagnant = -1;
    var scores = [];
    for (var c = 0; c < e.nc; c++) scores.push(e.pt[e.eq[c]]);
    return { gagnant: gagnant, scores: scores, equipes: e.pt.slice(0, e.nt), raison: 'temps' };
  }
